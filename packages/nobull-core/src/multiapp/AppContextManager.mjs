/**
 * NoBull App Context Manager
 * 
 * Manages per-app contexts, database isolation, and session tracking
 * for the multi-app architecture.
 */

export class AppContextManager {
  constructor(database) {
    this.db = database;
    this.contexts = new Map(); // appId -> context data
    this.sessions = new Map(); // sessionId -> app context
    
    this.setupDatabase();
  }

  setupDatabase() {
    // Extend the database schema for multi-app support
    const multiAppTables = `
      -- Application Registry
      CREATE TABLE IF NOT EXISTS app_registry (
        app_id TEXT PRIMARY KEY,
        app_name TEXT NOT NULL,
        app_type TEXT NOT NULL,
        config_json TEXT,
        registered_at INTEGER DEFAULT (unixepoch()),
        last_seen INTEGER DEFAULT (unixepoch()),
        total_requests INTEGER DEFAULT 0,
        total_errors INTEGER DEFAULT 0,
        status TEXT DEFAULT 'active'
      );

      -- App-specific sessions
      CREATE TABLE IF NOT EXISTS app_sessions (
        session_id TEXT,
        app_id TEXT,
        user_identifier TEXT,
        created_at INTEGER DEFAULT (unixepoch()),
        last_activity INTEGER DEFAULT (unixepoch()),
        request_count INTEGER DEFAULT 0,
        metadata_json TEXT,
        PRIMARY KEY (session_id, app_id),
        FOREIGN KEY (app_id) REFERENCES app_registry(app_id)
      );

      -- App-specific query logs (extends connection_queries)
      CREATE TABLE IF NOT EXISTS app_queries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        app_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        request_id TEXT UNIQUE,
        user_identifier TEXT,
        prompt TEXT NOT NULL,
        response TEXT,
        model TEXT,
        tokens_used INTEGER,
        tokens_saved INTEGER,
        latency_ms INTEGER,
        evidence_score REAL,
        optimization_applied INTEGER DEFAULT 0,
        experiment_id TEXT,
        prompt_version TEXT DEFAULT 'default',
        success INTEGER DEFAULT 1,
        error_message TEXT,
        context_json TEXT,
        created_at INTEGER DEFAULT (unixepoch()),
        FOREIGN KEY (app_id) REFERENCES app_registry(app_id)
      );

      -- App-specific metrics and analytics
      CREATE TABLE IF NOT EXISTS app_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        app_id TEXT NOT NULL,
        metric_name TEXT NOT NULL,
        metric_value REAL NOT NULL,
        metric_unit TEXT,
        aggregation_period TEXT, -- 'hour', 'day', 'week'
        period_start INTEGER NOT NULL,
        metadata_json TEXT,
        created_at INTEGER DEFAULT (unixepoch()),
        FOREIGN KEY (app_id) REFERENCES app_registry(app_id)
      );

      -- Cross-app shared learning data
      CREATE TABLE IF NOT EXISTS shared_optimizations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        optimization_type TEXT NOT NULL, -- 'prompt', 'model', 'evidence'
        source_app_id TEXT,
        applicable_apps TEXT, -- JSON array of app_ids
        pattern_description TEXT,
        optimization_data TEXT, -- JSON
        confidence_score REAL,
        usage_count INTEGER DEFAULT 0,
        success_rate REAL DEFAULT 0.0,
        created_at INTEGER DEFAULT (unixepoch()),
        updated_at INTEGER DEFAULT (unixepoch())
      );

      -- App-specific rate limiting
      CREATE TABLE IF NOT EXISTS app_rate_limits (
        app_id TEXT,
        time_window INTEGER, -- minute timestamp
        request_count INTEGER DEFAULT 0,
        PRIMARY KEY (app_id, time_window),
        FOREIGN KEY (app_id) REFERENCES app_registry(app_id)
      );

      -- Create indexes for performance
      CREATE INDEX IF NOT EXISTS idx_app_queries_app_session 
        ON app_queries(app_id, session_id);
      CREATE INDEX IF NOT EXISTS idx_app_queries_created_at 
        ON app_queries(created_at);
      CREATE INDEX IF NOT EXISTS idx_app_metrics_app_period 
        ON app_metrics(app_id, aggregation_period, period_start);
      CREATE INDEX IF NOT EXISTS idx_app_rate_limits_window 
        ON app_rate_limits(time_window);
    `;

    this.db.exec(multiAppTables);
  }

  /**
   * Register an application in the database
   */
  registerApp(appInfo) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO app_registry 
      (app_id, app_name, app_type, config_json, registered_at, last_seen)
      VALUES (?, ?, ?, ?, unixepoch(), unixepoch())
    `);

    stmt.run(
      appInfo.appId,
      appInfo.appName,
      appInfo.appType,
      JSON.stringify(appInfo.config)
    );

    // Initialize context
    this.contexts.set(appInfo.appId, {
      appInfo,
      sessions: new Map(),
      metrics: {
        requests: 0,
        errors: 0,
        avgLatency: 0,
        lastActivity: new Date()
      }
    });

    console.log(`📱 Registered app: ${appInfo.appName} (${appInfo.appId})`);
  }

  /**
   * Create or update a session for an app
   */
  createSession(appId, sessionId, userIdentifier, metadata = {}) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO app_sessions 
      (session_id, app_id, user_identifier, created_at, last_activity, metadata_json)
      VALUES (?, ?, ?, unixepoch(), unixepoch(), ?)
    `);

    stmt.run(sessionId, appId, userIdentifier, JSON.stringify(metadata));

    // Update in-memory session tracking
    this.sessions.set(sessionId, { appId, userIdentifier, metadata });

    const context = this.contexts.get(appId);
    if (context) {
      context.sessions.set(sessionId, {
        userIdentifier,
        createdAt: new Date(),
        lastActivity: new Date(),
        requestCount: 0,
        metadata
      });
    }
  }

  /**
   * Log a query for a specific app
   */
  logAppQuery(appId, queryData) {
    const stmt = this.db.prepare(`
      INSERT INTO app_queries 
      (app_id, session_id, request_id, user_identifier, prompt, response, 
       model, tokens_used, tokens_saved, latency_ms, evidence_score, 
       optimization_applied, experiment_id, prompt_version, success, 
       error_message, context_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, unixepoch())
    `);

    stmt.run(
      appId,
      queryData.sessionId,
      queryData.requestId,
      queryData.userIdentifier,
      queryData.prompt,
      queryData.response || null,
      queryData.model || null,
      queryData.tokensUsed || 0,
      queryData.tokensSaved || 0,
      queryData.latencyMs || 0,
      queryData.evidenceScore || null,
      queryData.optimizationApplied ? 1 : 0,
      queryData.experimentId || null,
      queryData.promptVersion || 'default',
      queryData.success ? 1 : 0,
      queryData.errorMessage || null,
      JSON.stringify(queryData.context || {})
    );

    // Update context metrics
    this.updateAppMetrics(appId, queryData);
    this.updateActivity(appId, queryData.sessionId);
  }

  /**
   * Update app metrics
   */
  updateAppMetrics(appId, queryData) {
    const context = this.contexts.get(appId);
    if (context) {
      context.metrics.requests++;
      context.metrics.lastActivity = new Date();
      
      if (!queryData.success) {
        context.metrics.errors++;
      }
      
      if (queryData.latencyMs) {
        const currentAvg = context.metrics.avgLatency;
        const count = context.metrics.requests;
        context.metrics.avgLatency = ((currentAvg * (count - 1)) + queryData.latencyMs) / count;
      }
    }

    // Also log to app_metrics table for historical analysis
    this.recordMetric(appId, 'request_count', 1, 'count', 'hour');
    if (queryData.latencyMs) {
      this.recordMetric(appId, 'latency_ms', queryData.latencyMs, 'milliseconds', 'hour');
    }
    if (queryData.tokensUsed) {
      this.recordMetric(appId, 'tokens_used', queryData.tokensUsed, 'tokens', 'hour');
    }
    if (queryData.tokensSaved) {
      this.recordMetric(appId, 'tokens_saved', queryData.tokensSaved, 'tokens', 'hour');
    }
  }

  /**
   * Record a metric for an app
   */
  recordMetric(appId, metricName, value, unit, period = 'hour') {
    const stmt = this.db.prepare(`
      INSERT INTO app_metrics 
      (app_id, metric_name, metric_value, metric_unit, aggregation_period, period_start)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    let periodStart;
    const now = new Date();
    switch (period) {
      case 'hour':
        periodStart = Math.floor(now.getTime() / (1000 * 60 * 60)) * (1000 * 60 * 60) / 1000;
        break;
      case 'day':
        periodStart = Math.floor(now.getTime() / (1000 * 60 * 60 * 24)) * (1000 * 60 * 60 * 24) / 1000;
        break;
      default:
        periodStart = Math.floor(now.getTime() / 1000);
    }

    stmt.run(appId, metricName, value, unit, period, periodStart);
  }

  /**
   * Update session activity
   */
  updateActivity(appId, sessionId) {
    // Update database
    const stmt = this.db.prepare(`
      UPDATE app_sessions 
      SET last_activity = unixepoch(), request_count = request_count + 1
      WHERE session_id = ? AND app_id = ?
    `);
    stmt.run(sessionId, appId);

    // Update context
    const context = this.contexts.get(appId);
    if (context?.sessions.has(sessionId)) {
      const session = context.sessions.get(sessionId);
      session.lastActivity = new Date();
      session.requestCount++;
    }
  }

  /**
   * Check rate limits for an app
   */
  checkRateLimit(appId, limit) {
    const currentMinute = Math.floor(Date.now() / (1000 * 60));
    
    // Get current count for this minute
    const stmt = this.db.prepare(`
      SELECT request_count FROM app_rate_limits 
      WHERE app_id = ? AND time_window = ?
    `);
    const row = stmt.get(appId, currentMinute);
    const currentCount = row ? row.request_count : 0;

    if (currentCount >= limit) {
      return { allowed: false, remaining: 0, resetTime: (currentMinute + 1) * 60 * 1000 };
    }

    // Increment counter
    const updateStmt = this.db.prepare(`
      INSERT OR REPLACE INTO app_rate_limits (app_id, time_window, request_count)
      VALUES (?, ?, COALESCE((SELECT request_count FROM app_rate_limits WHERE app_id = ? AND time_window = ?), 0) + 1)
    `);
    updateStmt.run(appId, currentMinute, appId, currentMinute);

    return { 
      allowed: true, 
      remaining: limit - currentCount - 1, 
      resetTime: (currentMinute + 1) * 60 * 1000 
    };
  }

  /**
   * Get context for an app
   */
  getAppContext(appId) {
    return this.contexts.get(appId) || null;
  }

  /**
   * Get session info
   */
  getSessionInfo(sessionId) {
    return this.sessions.get(sessionId) || null;
  }

  /**
   * Get app analytics
   */
  getAppAnalytics(appId, timeRange = '24h') {
    let timeFilter = '';
    const hoursBack = timeRange === '24h' ? 24 : (timeRange === '7d' ? 168 : 1);
    const cutoffTime = Math.floor((Date.now() - (hoursBack * 60 * 60 * 1000)) / 1000);

    const queries = this.db.prepare(`
      SELECT 
        COUNT(*) as total_requests,
        AVG(latency_ms) as avg_latency,
        SUM(tokens_used) as total_tokens_used,
        SUM(tokens_saved) as total_tokens_saved,
        AVG(evidence_score) as avg_evidence_score,
        SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as error_count
      FROM app_queries 
      WHERE app_id = ? AND created_at >= ?
    `).get(appId, cutoffTime);

    const recentQueries = this.db.prepare(`
      SELECT prompt, response, latency_ms, evidence_score, created_at
      FROM app_queries 
      WHERE app_id = ? AND created_at >= ?
      ORDER BY created_at DESC
      LIMIT 10
    `).all(appId, cutoffTime);

    const context = this.getAppContext(appId);

    return {
      appId,
      timeRange,
      stats: queries || {},
      recentQueries,
      liveMetrics: context?.metrics || {},
      sessionCount: context?.sessions.size || 0
    };
  }

  /**
   * Get cross-app analytics
   */
  getCrossAppAnalytics(timeRange = '24h') {
    const hoursBack = timeRange === '24h' ? 24 : (timeRange === '7d' ? 168 : 1);
    const cutoffTime = Math.floor((Date.now() - (hoursBack * 60 * 60 * 1000)) / 1000);

    const appStats = this.db.prepare(`
      SELECT 
        ar.app_id,
        ar.app_name,
        ar.app_type,
        COUNT(aq.id) as request_count,
        AVG(aq.latency_ms) as avg_latency,
        SUM(aq.tokens_used) as total_tokens,
        AVG(aq.evidence_score) as avg_evidence_score
      FROM app_registry ar
      LEFT JOIN app_queries aq ON ar.app_id = aq.app_id AND aq.created_at >= ?
      GROUP BY ar.app_id, ar.app_name, ar.app_type
      ORDER BY request_count DESC
    `).all(cutoffTime);

    const totalStats = this.db.prepare(`
      SELECT 
        COUNT(*) as total_requests,
        COUNT(DISTINCT app_id) as active_apps,
        SUM(tokens_used) as total_tokens_used,
        SUM(tokens_saved) as total_tokens_saved,
        AVG(evidence_score) as avg_evidence_score
      FROM app_queries
      WHERE created_at >= ?
    `).get(cutoffTime);

    return {
      timeRange,
      totalStats: totalStats || {},
      appStats,
      liveContexts: Object.fromEntries(
        Array.from(this.contexts.entries()).map(([appId, context]) => [
          appId, 
          {
            sessions: context.sessions.size,
            metrics: context.metrics
          }
        ])
      )
    };
  }

  /**
   * Clean up old sessions and metrics
   */
  cleanup() {
    const oneDayAgo = Math.floor((Date.now() - (24 * 60 * 60 * 1000)) / 1000);
    const oneWeekAgo = Math.floor((Date.now() - (7 * 24 * 60 * 60 * 1000)) / 1000);

    // Remove old rate limit data
    this.db.prepare(`DELETE FROM app_rate_limits WHERE time_window < ?`).run(oneDayAgo);
    
    // Remove old session data for inactive sessions
    this.db.prepare(`
      DELETE FROM app_sessions 
      WHERE last_activity < ?
    `).run(oneWeekAgo);

    // Clean up in-memory sessions
    for (const [sessionId, sessionInfo] of this.sessions) {
      const context = this.contexts.get(sessionInfo.appId);
      if (context?.sessions.has(sessionId)) {
        const session = context.sessions.get(sessionId);
        if (Date.now() - session.lastActivity.getTime() > 24 * 60 * 60 * 1000) {
          this.sessions.delete(sessionId);
          context.sessions.delete(sessionId);
        }
      }
    }

    console.log('🧹 Cleaned up old app sessions and rate limit data');
  }
}

export default AppContextManager;