import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import Database from 'better-sqlite3';
import { enforceEvidence } from './evidenceGate.mjs';
import { Schemas } from './schemas.mjs';
import { sseHandler, emitEvent } from './events.mjs';
import { fileURLToPath } from 'url';
import { callLLM } from './adapters/llm.mjs';
import { scoreGemify, recordMetric, badgeFor, readSummary } from './metrics.mjs';
import { AppRouter } from './multiapp/AppRouter.mjs';
import { AppContextManager } from './multiapp/AppContextManager.mjs';
import { TriLayerRAG } from './rag/TriLayerRAG.mjs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const OptimizationEngine = require('./optimization/OptimizationEngine.cjs');
const PromptOptimizationService = require('./optimization/PromptOptimizationService.cjs');
const ContinuousLearningPipeline = require('./optimization/ContinuousLearningPipeline.cjs');

const API_KEY = process.env.NOBULL_API_KEY || 'local-dev-key';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.mkdirSync(path.join(root, 'screenshots'), { recursive: true });
fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });

const db = new Database(path.join(root, 'sot.db'));
db.exec(fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8'));

// Initialize multi-app system
const appRouter = new AppRouter();
const appContextManager = new AppContextManager(db);

// Initialize tri-layer RAG system
const triLayerRAG = new TriLayerRAG(db);

console.log('🚀 Multi-app clearing station initialized');

// Initialize optimization engine for A/B testing and prompt improvement
const optimizationEngine = new OptimizationEngine(path.join(root, 'optimization.db'));
let optimizationService;
let continuousLearningPipeline;
let isOptimizationReady = false;

// Initialize optimization engine asynchronously
optimizationEngine.initialize()
  .then(() => {
    isOptimizationReady = true;
    console.log('🧠 Optimization engine ready for A/B testing and prompt improvement');
    
    // Initialize prompt optimization service
    optimizationService = new PromptOptimizationService(optimizationEngine);
    console.log('🚀 Prompt optimization service initialized');
    
    // Initialize continuous learning pipeline
    continuousLearningPipeline = new ContinuousLearningPipeline(optimizationEngine, optimizationService);
    console.log('🤖 Continuous learning pipeline initialized');
    
    // Set up learning pipeline event listeners
    continuousLearningPipeline.on('cycle:completed', (data) => {
      console.log(`✅ Learning cycle #${data.cycleId} completed with ${data.insights.patterns.recommendations.length} recommendations`);
      emitEvent('learning', { 
        type: 'cycle_completed', 
        cycle: data.cycleId,
        recommendations: data.insights.patterns.recommendations.length
      });
    });
    
    continuousLearningPipeline.on('optimization:completed', (data) => {
      console.log(`🎯 Automated optimization completed: ${data.recommendation.type}`);
      emitEvent('learning', { 
        type: 'optimization_completed', 
        recommendation: data.recommendation.type 
      });
    });
    
    continuousLearningPipeline.on('deployment:completed', (data) => {
      console.log(`🚀 Automated deployment completed: ${data.test.winner}`);
      emitEvent('learning', { 
        type: 'deployment_completed', 
        variant: data.test.winner 
      });
    });
    
    // Start continuous learning pipeline
    if (process.env.ENABLE_CONTINUOUS_LEARNING !== 'false') {
      continuousLearningPipeline.start();
    }
    
    // Start automatic optimization (check every 60 minutes) - legacy fallback
    if (process.env.ENABLE_AUTO_OPTIMIZATION === 'true' && process.env.ENABLE_CONTINUOUS_LEARNING === 'false') {
      optimizationService.startAutomaticOptimization(60);
    }
  })
  .catch(err => {
    console.error('⚠️  Failed to initialize optimization engine:', err);
  });

const buckets = new Map();
function rateLimit(windowMs = 5000, max = 5) {
  return (req,res,next)=>{
    const key = req.ip+':'+req.path;
    const now = Date.now();
    const arr = (buckets.get(key)||[]).filter(t=>now-t<windowMs);
    arr.push(now); buckets.set(key, arr);
    if (arr.length>max) return res.status(429).json({ok:false,reason:'rate'});
    next();
  }
}

function requireAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (token !== API_KEY) return res.status(401).json({ ok:false, reason:'unauthorized' });
  next();
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '512kb' }));
app.use('/proxy/respond', rateLimit(5000, 4));

// Seed milestones on first run if empty
const count = db.prepare('SELECT COUNT(*) c FROM milestone').get().c;
if (count === 0) {
  const miles = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    key: ['build-baseline','pptr-smoke','api-health','ui-analyze-e2e','clone-repo','transform','visual-diff','commit','docs','done'][i] || `m${i+1}`,
    desc: 'auto-seeded'
  }));
  const ins = db.prepare('INSERT INTO milestone (id,key,desc,status) VALUES (?,?,?,?)');
  db.transaction(() => miles.forEach(m => ins.run(m.id, m.key, m.desc, 'pending')))();
  console.log('Seeded milestones 1..10');
}

// Seed connection types on first run if empty
const connectionTypesCount = db.prepare('SELECT COUNT(*) c FROM connection_types').get().c;
if (connectionTypesCount === 0) {
  const connectionTypes = [
    // Browsers
    { name: 'chrome', category: 'browser', display_name: 'Google Chrome', icon: '🟡' },
    { name: 'safari', category: 'browser', display_name: 'Safari', icon: '🧭' },
    { name: 'firefox', category: 'browser', display_name: 'Firefox', icon: '🦊' },
    { name: 'edge', category: 'browser', display_name: 'Microsoft Edge', icon: '🔵' },
    
    // AI Apps
    { name: 'claude', category: 'aiapp', display_name: 'Claude Desktop', icon: '🤖' },
    { name: 'chatgpt', category: 'aiapp', display_name: 'ChatGPT Desktop', icon: '💬' },
    { name: 'cursor', category: 'aiapp', display_name: 'Cursor AI', icon: '⚡' },
    { name: 'copilot', category: 'aiapp', display_name: 'GitHub Copilot', icon: '🐙' },
    
    // LLM APIs
    { name: 'openai', category: 'llmapi', display_name: 'OpenAI API', icon: '🔮' },
    { name: 'anthropic', category: 'llmapi', display_name: 'Anthropic API', icon: '🧠' },
    { name: 'google', category: 'llmapi', display_name: 'Google AI API', icon: '📊' },
    { name: 'azure', category: 'llmapi', display_name: 'Azure OpenAI', icon: '☁️' }
  ];
  
  const insertType = db.prepare('INSERT INTO connection_types (name, category, display_name, icon) VALUES (?, ?, ?, ?)');
  db.transaction(() => {
    connectionTypes.forEach(type => {
      insertType.run(type.name, type.category, type.display_name, type.icon);
    });
  })();
  console.log('Seeded connection types');
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, version: 'proxy-1.0.0', ts: Date.now() });
});

app.get('/events', requireAuth, sseHandler);

app.get('/sot/state', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT id,key,desc,status,approved_at,approver FROM milestone ORDER BY id').all();
  res.json({ ok: true, milestones: rows });
});

app.get('/sot/next', requireAuth, (req, res) => {
  const from = Number(req.query.from ?? 0);
  const row = db.prepare(
    'SELECT id,key,desc,status FROM milestone WHERE id > ? AND status IN ("pending","proposed","warning","blocked") ORDER BY id LIMIT 1'
  ).get(from);
  res.json({ ok: true, next: row || null });
});

app.post('/sot/propose', requireAuth, async (req, res) => {
  const { milestoneId, claim, evidence } = req.body;
  if (!milestoneId || !claim || !Array.isArray(evidence)) return res.status(400).json({ ok: false, reason: 'bad request' });

  try {
    await enforceEvidence({ message: '', claims: [{ id: 'c', text: claim, evidence }] }, Schemas);
  } catch (e) {
    emitEvent('milestone', { id: milestoneId, status: 'blocked' });
    return res.status(400).json({ ok: false, reason: e.message });
  }

  const now = Date.now();
  const getV = db.prepare('SELECT COALESCE(MAX(version),0) v FROM truth WHERE milestone_id=?').get(milestoneId).v || 0;
  const version = getV + 1;

  const ins = db.prepare('INSERT INTO truth (milestone_id,version,claim,evidence_json,created_at) VALUES (?,?,?,?,?)');
  const result = ins.run(milestoneId, version, claim, JSON.stringify(evidence), now);

  const upd = db.prepare('UPDATE milestone SET status="proposed" WHERE id=? AND status IN ("pending","blocked","warning")');
  upd.run(milestoneId);

  emitEvent('milestone', { id: milestoneId, status: 'proposed' });
  res.json({ ok: true, truthId: result.lastInsertRowid, version });
});

app.post('/sot/approve', requireAuth, (req, res) => {
  const { milestoneId, approver, lock } = req.body;
  const st = lock ? 'locked' : 'approved';
  db.prepare('UPDATE milestone SET status=?, approved_at=?, approver=? WHERE id=?')
    .run(st, Date.now(), approver || 'unknown', milestoneId);
  emitEvent('milestone', { id: milestoneId, status: st });
  res.json({ ok: true });
});

app.post('/sot/backtrack', requireAuth, (req, res) => {
  const { milestoneId, reason } = req.body;
  const ms = db.prepare('SELECT status FROM milestone WHERE id=?').get(milestoneId);
  if (!ms) return res.status(404).json({ ok: false, reason: 'unknown milestone' });
  if (ms.status !== 'locked') return res.status(400).json({ ok: false, reason: 'not locked' });

  const v = db.prepare('SELECT MAX(version) v FROM truth WHERE milestone_id=?').get(milestoneId).v;
  db.prepare('INSERT INTO lineage (milestone_id,from_version,to_version,reason,created_at) VALUES (?,?,?,?,?)')
    .run(milestoneId, v, null, reason || 'backtrack', Date.now());
  db.prepare('UPDATE milestone SET status="pending" WHERE id=?').run(milestoneId);
  emitEvent('milestone', { id: milestoneId, status: 'pending' });
  // naive dependents: any id greater than this becomes 'warning'
  db.prepare('UPDATE milestone SET status="warning" WHERE id>? AND status IN ("approved","locked","proposed")').run(milestoneId);
  const deps = db.prepare('SELECT id FROM milestone WHERE id>?').all(milestoneId);
  deps.forEach(d => emitEvent('milestone', { id: d.id, status: 'warning' }));

  res.json({ ok: true, heads_up: `Milestone ${milestoneId} reopened` });
});

// Frontend API endpoints
app.get('/score', requireAuth, (_req, res) => {
  res.json({ ok: true, ...readSummary() });
});

app.get('/milestones', requireAuth, (_req, res) => {
  // Return milestones from existing table, map to expected format
  const rows = db.prepare('SELECT * FROM milestone ORDER BY id DESC').all();
  const milestones = rows.map(row => ({
    id: row.id,
    title: row.key || row.desc || `Milestone ${row.id}`,
    description: row.desc,
    source_of_truth: '',
    status: row.status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }));
  res.json(milestones);
});

app.post('/milestones', requireAuth, (req, res) => {
  const { title, description } = req.body;
  
  const result = db.prepare(`
    INSERT INTO milestone (key, desc, status)
    VALUES (?, ?, ?)
  `).run(title, description || title, 'pending');
  
  const row = db.prepare('SELECT * FROM milestone WHERE id = ?').get(result.lastInsertRowid);
  const milestone = {
    id: row.id,
    title: row.key,
    description: row.desc,
    source_of_truth: '',
    status: row.status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  res.json(milestone);
});

app.put('/milestones/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  db.prepare('UPDATE milestone SET status = ? WHERE id = ?').run(status, id);
  const row = db.prepare('SELECT * FROM milestone WHERE id = ?').get(id);
  const milestone = {
    id: row.id,
    title: row.key,
    description: row.desc,
    source_of_truth: '',
    status: row.status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  res.json(milestone);
});

app.post('/llm', requireAuth, async (req, res) => {
  try {
    const payload = await callLLM(req.body.prompt || '');
    const enriched = await enforceEvidence(payload, Schemas);
    emitEvent('proxy', { kind: 'PASSED', claims: enriched.claims.length });
    res.json({ ok: true, ...enriched });
  } catch (e) {
    emitEvent('proxy', { kind: 'BLOCKED_UNPROVEN', detail: e.message });
    res.status(412).json({ ok: false, reason: 'Unproven content blocked', detail: e.message });
  }
});

// Get recent Q&A pairs from metrics
app.get('/qa-history', requireAuth, (_req, res) => {
  try {
    // Get recent metric events with actual Q&A content
    const recentQA = db.prepare(`
      SELECT 
        id,
        ts,
        route,
        github_username,
        user_prompt,
        ai_response,
        tok_baseline,
        tok_used,
        saved_tokens,
        proven_claims,
        total_claims,
        blocked_412,
        latency_ms,
        gemify
      FROM metric_event 
      WHERE route = '/proxy/respond'
      ORDER BY ts DESC 
      LIMIT 50
    `).all();

    // Transform to Q&A format with readable previews
    const qaData = recentQA.map(event => {
      const truncateText = (text, maxLength = 120) => {
        if (!text) return null;
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
      };

      return {
        id: event.id,
        timestamp: new Date(event.ts).toISOString(),
        github_username: event.github_username || null,
        question_preview: event.user_prompt ? 
          truncateText(event.user_prompt, 120) : 
          `AI request processed (${event.tok_used} tokens)`,
        answer_preview: event.blocked_412 ? 
          'Request blocked - insufficient evidence' : 
          (event.ai_response ? 
            truncateText(event.ai_response, 150) : 
            `Evidence-validated response (${event.proven_claims}/${event.total_claims} claims proven)`),
        status: event.blocked_412 ? 'blocked' : 'validated',
        gemify_score: Math.round(event.gemify),
        tokens_saved: event.saved_tokens,
        latency_ms: event.latency_ms,
        badge: event.gemify >= 92 ? '💎' : 
               event.gemify >= 85 ? '🥇' : 
               event.gemify >= 75 ? '🥈' : 
               event.gemify >= 60 ? '🥉' : '🔴'
      };
    });

    res.json({ ok: true, qa_history: qaData });
  } catch (error) {
    console.error('Failed to fetch Q&A history:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// Optimization Engine API endpoints
app.get('/optimization/dashboard', requireAuth, async (_req, res) => {
  try {
    if (!isOptimizationReady) {
      return res.status(503).json({ ok: false, reason: 'Optimization engine not ready' });
    }
    
    const dashboardData = await optimizationEngine.getDashboardData();
    res.json({ ok: true, ...dashboardData });
  } catch (error) {
    console.error('Failed to get optimization dashboard:', error);
    res.status(500).json({ ok: false, reason: 'Failed to get dashboard data' });
  }
});

// API endpoint specifically for desktop app metrics
app.get('/api/optimization/metrics', requireAuth, async (_req, res) => {
  try {
    if (!isOptimizationReady) {
      // Return mock data if optimization engine not ready
      return res.json({
        activeOptimizations: 12,
        tokenSavings: '15,420',
        successRate: '94.2%',
        carbonSaved: '2.3 kg',
        modelEfficiency: 87,
        cacheHitRate: 72,
        responseQuality: 94,
        status: 'mock_data',
        timestamp: new Date().toISOString()
      });
    }
    
    const dashboardData = await optimizationEngine.getDashboardData();
    
    // Transform the data to match desktop app expectations
    const metrics = {
      activeOptimizations: dashboardData.activeExperiments || 0,
      tokenSavings: dashboardData.tokensSaved || '0',
      successRate: `${dashboardData.successRate || 0}%`,
      carbonSaved: `${dashboardData.carbonSaved || 0} kg`,
      modelEfficiency: dashboardData.modelEfficiency || 0,
      cacheHitRate: dashboardData.cacheHitRate || 0,
      responseQuality: dashboardData.responseQuality || 0,
      status: 'live_data',
      timestamp: new Date().toISOString()
    };
    
    res.json(metrics);
  } catch (error) {
    console.error('Failed to get optimization metrics:', error);
    // Fallback to mock data on error
    res.json({
      activeOptimizations: 8,
      tokenSavings: '12,340',
      successRate: '91.5%',
      carbonSaved: '1.8 kg',
      modelEfficiency: 83,
      cacheHitRate: 68,
      responseQuality: 89,
      status: 'fallback_data',
      timestamp: new Date().toISOString()
    });
  }
});

app.post('/optimization/experiment', requireAuth, async (req, res) => {
  try {
    if (!isOptimizationReady) {
      return res.status(503).json({ ok: false, reason: 'Optimization engine not ready' });
    }
    
    const { promptContent, config } = req.body;
    if (!promptContent) {
      return res.status(400).json({ ok: false, reason: 'promptContent is required' });
    }
    
    const experiment = await optimizationEngine.createExperiment(promptContent, config || {});
    res.json({ ok: true, experiment });
  } catch (error) {
    console.error('Failed to create experiment:', error);
    res.status(500).json({ ok: false, reason: 'Failed to create experiment' });
  }
});

app.post('/optimization/ab-test/:variantA/:variantB', requireAuth, async (req, res) => {
  try {
    if (!isOptimizationReady) {
      return res.status(503).json({ ok: false, reason: 'Optimization engine not ready' });
    }
    
    const { variantA, variantB } = req.params;
    const { queryGroup } = req.body;
    
    const results = await optimizationEngine.analyzeABTest(variantA, variantB, queryGroup || 'default');
    res.json({ ok: true, results });
  } catch (error) {
    console.error('Failed to analyze A/B test:', error);
    res.status(500).json({ ok: false, reason: 'Failed to analyze A/B test' });
  }
});

app.post('/optimization/environmental-update', requireAuth, async (req, res) => {
  try {
    if (!isOptimizationReady) {
      return res.status(503).json({ ok: false, reason: 'Optimization engine not ready' });
    }
    
    const { date } = req.body;
    const metrics = await optimizationEngine.updateEnvironmentalMetrics(date);
    res.json({ ok: true, metrics });
  } catch (error) {
    console.error('Failed to update environmental metrics:', error);
    res.status(500).json({ ok: false, reason: 'Failed to update environmental metrics' });
  }
});

// Prompt Optimization API endpoints
app.post('/optimization/run-optimization', requireAuth, async (req, res) => {
  try {
    if (!isOptimizationReady || !optimizationService) {
      return res.status(503).json({ ok: false, reason: 'Optimization service not ready' });
    }
    
    console.log('🔄 Manual optimization triggered via API');
    const results = await optimizationService.analyzeAndOptimize();
    res.json({ ok: true, ...results });
  } catch (error) {
    console.error('Failed to run optimization:', error);
    res.status(500).json({ ok: false, reason: 'Failed to run optimization', error: error.message });
  }
});

app.post('/optimization/generate-test-cases', requireAuth, async (req, res) => {
  try {
    if (!isOptimizationReady || !optimizationService) {
      return res.status(503).json({ ok: false, reason: 'Optimization service not ready' });
    }
    
    const { failurePatterns } = req.body;
    const testCases = await optimizationService.generateTestCases(failurePatterns || []);
    res.json({ ok: true, testCases });
  } catch (error) {
    console.error('Failed to generate test cases:', error);
    res.status(500).json({ ok: false, reason: 'Failed to generate test cases' });
  }
});

app.post('/optimization/optimize-prompt', requireAuth, async (req, res) => {
  try {
    if (!isOptimizationReady || !optimizationService) {
      return res.status(503).json({ ok: false, reason: 'Optimization service not ready' });
    }
    
    const { currentPrompt, testCases } = req.body;
    if (!currentPrompt) {
      return res.status(400).json({ ok: false, reason: 'currentPrompt is required' });
    }
    
    const results = await optimizationService.runOptimizationPipeline(currentPrompt, testCases || []);
    res.json({ ok: true, ...results });
  } catch (error) {
    console.error('Failed to optimize prompt:', error);
    res.status(500).json({ ok: false, reason: 'Failed to optimize prompt' });
  }
});

// Continuous Learning Pipeline API endpoints
app.get('/learning/status', requireAuth, async (req, res) => {
  try {
    if (!continuousLearningPipeline) {
      return res.status(503).json({ ok: false, reason: 'Continuous learning pipeline not initialized' });
    }
    
    const status = continuousLearningPipeline.getStatus();
    const metrics = continuousLearningPipeline.getMetrics();
    
    res.json({ ok: true, status, metrics });
  } catch (error) {
    console.error('Failed to get learning status:', error);
    res.status(500).json({ ok: false, reason: 'Failed to get learning status' });
  }
});

app.post('/learning/start', requireAuth, async (req, res) => {
  try {
    if (!continuousLearningPipeline) {
      return res.status(503).json({ ok: false, reason: 'Continuous learning pipeline not initialized' });
    }
    
    await continuousLearningPipeline.start();
    res.json({ ok: true, message: 'Continuous learning pipeline started' });
  } catch (error) {
    console.error('Failed to start learning pipeline:', error);
    res.status(500).json({ ok: false, reason: 'Failed to start learning pipeline' });
  }
});

app.post('/learning/stop', requireAuth, async (req, res) => {
  try {
    if (!continuousLearningPipeline) {
      return res.status(503).json({ ok: false, reason: 'Continuous learning pipeline not initialized' });
    }
    
    await continuousLearningPipeline.stop();
    res.json({ ok: true, message: 'Continuous learning pipeline stopped' });
  } catch (error) {
    console.error('Failed to stop learning pipeline:', error);
    res.status(500).json({ ok: false, reason: 'Failed to stop learning pipeline' });
  }
});

app.post('/learning/trigger-cycle', requireAuth, async (req, res) => {
  try {
    if (!continuousLearningPipeline) {
      return res.status(503).json({ ok: false, reason: 'Continuous learning pipeline not initialized' });
    }
    
    console.log('🔄 Manual learning cycle triggered via API');
    
    // Trigger a learning cycle asynchronously
    continuousLearningPipeline.executeLearningCycle()
      .then(() => {
        console.log('✅ Manual learning cycle completed');
      })
      .catch(err => {
        console.error('❌ Manual learning cycle failed:', err);
      });
    
    res.json({ ok: true, message: 'Learning cycle triggered' });
  } catch (error) {
    console.error('Failed to trigger learning cycle:', error);
    res.status(500).json({ ok: false, reason: 'Failed to trigger learning cycle' });
  }
});

// === TRI-LAYER RAG API ENDPOINTS ===

// Memory state endpoint - get statistics by layer
app.get('/memory/state', requireAuth, async (req, res) => {
  try {
    const { userId, projectId } = req.query;
    if (!userId) {
      return res.status(400).json({ ok: false, reason: 'userId is required' });
    }
    
    const stats = await triLayerRAG.getMemoryStats(userId, projectId || null);
    res.json({ ok: true, ...stats });
  } catch (error) {
    console.error('Failed to get memory state:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// Memory ingest endpoint - ingest content into specific layers
app.post('/memory/ingest', requireAuth, async (req, res) => {
  try {
    const {
      layer, userId, agentId, orgId, project, app, scope,
      source, text, title, url, ttlDays, allowRag, allowSync, piiFlags
    } = req.body;
    
    if (!layer || !userId || !text || !source) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'layer, userId, text, and source are required' 
      });
    }
    
    const result = await triLayerRAG.ingestMemory({
      layer, userId, agentId, orgId, project, app, scope,
      source, text, title, url, ttlDays, allowRag, allowSync, piiFlags
    });
    
    res.json({ ok: true, ...result });
  } catch (error) {
    console.error('Failed to ingest memory:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Memory search endpoint - layer-aware hybrid search
app.get('/memory/search', requireAuth, async (req, res) => {
  try {
    const { 
      userId, orgId, projectId, app, agentIds, query, 
      layer, topk = 50, wDense = 1.0, wSparse = 0.6 
    } = req.query;
    
    if (!userId || !query) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'userId and query are required' 
      });
    }
    
    const agentIdsArray = agentIds ? agentIds.split(',') : [];
    
    const results = await triLayerRAG.recallHybrid(query, {
      layer, userId, orgId, projectId, app, 
      agentIds: agentIdsArray, topk: parseInt(topk), 
      wDense: parseFloat(wDense), wSparse: parseFloat(wSparse)
    });
    
    res.json({ ok: true, results });
  } catch (error) {
    console.error('Failed to search memory:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Memory forget endpoint - delete content with hard/soft options
app.post('/memory/forget', requireAuth, async (req, res) => {
  try {
    const { documentIds, hard = false, userId } = req.body;
    
    if (!documentIds || !Array.isArray(documentIds)) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'documentIds array is required' 
      });
    }
    
    if (!userId) {
      return res.status(400).json({ ok: false, reason: 'userId is required' });
    }
    
    let deletedCount = 0;
    
    if (hard) {
      // Hard delete - permanently remove documents
      const deleteStmt = triLayerRAG.db.prepare(`
        DELETE FROM memory_document 
        WHERE id IN (${documentIds.map(() => '?').join(',')}) 
          AND user_id = ?
      `);
      const result = deleteStmt.run(...documentIds, userId);
      deletedCount = result.changes;
    } else {
      // Soft delete - disable RAG access
      const updateStmt = triLayerRAG.db.prepare(`
        UPDATE memory_document 
        SET allow_rag = 0, updated_at = CURRENT_TIMESTAMP 
        WHERE id IN (${documentIds.map(() => '?').join(',')}) 
          AND user_id = ?
      `);
      const result = updateStmt.run(...documentIds, userId);
      deletedCount = result.changes;
    }
    
    res.json({ ok: true, deleted: deletedCount, hard });
  } catch (error) {
    console.error('Failed to forget memory:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Memory pin endpoint - pin documents to prevent TTL deletion
app.post('/memory/pin', requireAuth, async (req, res) => {
  try {
    const { documentId, userId, reason } = req.body;
    
    if (!documentId || !userId) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'documentId and userId are required' 
      });
    }
    
    // Check if user owns the document
    const document = triLayerRAG.db.prepare(`
      SELECT id FROM memory_document WHERE id = ? AND user_id = ?
    `).get(documentId, userId);
    
    if (!document) {
      return res.status(404).json({ 
        ok: false, 
        reason: 'Document not found or access denied' 
      });
    }
    
    // Insert pin record
    const pinStmt = triLayerRAG.db.prepare(`
      INSERT INTO memory_pin (document_id, user_id, reason)
      VALUES (?, ?, ?)
      ON CONFLICT(document_id, user_id) DO UPDATE SET
        reason = ?, created_at = CURRENT_TIMESTAMP
    `);
    
    pinStmt.run(documentId, userId, reason || 'User pinned', reason || 'User pinned');
    
    res.json({ ok: true, pinned: true });
  } catch (error) {
    console.error('Failed to pin memory:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Memory policy endpoint - configure layer policies per project
app.post('/memory/policy', requireAuth, async (req, res) => {
  try {
    const { scope, updates } = req.body;
    
    if (!scope || !updates) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'scope and updates are required' 
      });
    }
    
    await triLayerRAG.updatePolicy(scope, updates);
    
    res.json({ ok: true, updated: true });
  } catch (error) {
    console.error('Failed to update memory policy:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Project members endpoint - project membership management
app.get('/projects/:id/members', requireAuth, async (req, res) => {
  try {
    const { id: projectId } = req.params;
    
    const members = triLayerRAG.db.prepare(`
      SELECT user_id, role, project_id
      FROM project_member 
      WHERE project_id = ?
      ORDER BY role, user_id
    `).all(projectId);
    
    res.json({ ok: true, members });
  } catch (error) {
    console.error('Failed to get project members:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Add project member endpoint
app.post('/projects/:id/members', requireAuth, async (req, res) => {
  try {
    const { id: projectId } = req.params;
    const { userId, role = 'member' } = req.body;
    
    if (!userId) {
      return res.status(400).json({ ok: false, reason: 'userId is required' });
    }
    
    const addMemberStmt = triLayerRAG.db.prepare(`
      INSERT INTO project_member (project_id, user_id, role)
      VALUES (?, ?, ?)
      ON CONFLICT(project_id, user_id) DO UPDATE SET role = ?
    `);
    
    addMemberStmt.run(projectId, userId, role, role);
    
    res.json({ ok: true, added: true });
  } catch (error) {
    console.error('Failed to add project member:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Remove project member endpoint
app.delete('/projects/:id/members/:userId', requireAuth, async (req, res) => {
  try {
    const { id: projectId, userId } = req.params;
    
    const removeMemberStmt = triLayerRAG.db.prepare(`
      DELETE FROM project_member WHERE project_id = ? AND user_id = ?
    `);
    
    const result = removeMemberStmt.run(projectId, userId);
    
    if (result.changes === 0) {
      return res.status(404).json({ ok: false, reason: 'Member not found' });
    }
    
    res.json({ ok: true, removed: true });
  } catch (error) {
    console.error('Failed to remove project member:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Memory maintenance endpoint - run TTL cleanup
app.post('/memory/maintenance', requireAuth, async (req, res) => {
  try {
    const deletedCount = await triLayerRAG.runTTLCleanup();
    res.json({ ok: true, deleted: deletedCount });
  } catch (error) {
    console.error('Failed to run memory maintenance:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Ingest conversation turn endpoint - convenience method for chat apps
app.post('/memory/ingest-turn', requireAuth, async (req, res) => {
  try {
    const { userId, orgId, projectId, app, textUser, textAI, agentsActive } = req.body;
    
    if (!userId || !projectId || !textUser || !textAI) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'userId, projectId, textUser, and textAI are required' 
      });
    }
    
    const results = await triLayerRAG.ingestTurn({
      userId, orgId, projectId, app, textUser, textAI, agentsActive: agentsActive || []
    });
    
    res.json({ ok: true, ingested: results });
  } catch (error) {
    console.error('Failed to ingest conversation turn:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Retrieve endpoint - get context for a query with budget allocation
app.get('/memory/retrieve', requireAuth, async (req, res) => {
  try {
    const { userId, orgId, projectId, app, activeAgents, query, totalBudget } = req.query;
    
    if (!userId || !projectId || !query) {
      return res.status(400).json({ 
        ok: false, 
        reason: 'userId, projectId, and query are required' 
      });
    }
    
    const agentsArray = activeAgents ? activeAgents.split(',') : [];
    
    const grounding = await triLayerRAG.retrieve({
      userId, orgId, projectId, app, 
      activeAgents: agentsArray, 
      query, 
      totalBudget: totalBudget ? parseInt(totalBudget) : 12
    });
    
    res.json({ ok: true, grounding });
  } catch (error) {
    console.error('Failed to retrieve memory:', error);
    res.status(500).json({ ok: false, reason: error.message });
  }
});

// Desktop App Connection Management API endpoints
app.get('/api/connections/types', requireAuth, (req, res) => {
  try {
    const connectionTypes = db.prepare(`
      SELECT id, name, category, display_name, icon 
      FROM connection_types 
      ORDER BY category, display_name
    `).all();
    
    const grouped = connectionTypes.reduce((acc, type) => {
      if (!acc[type.category]) acc[type.category] = [];
      acc[type.category].push(type);
      return acc;
    }, {});
    
    res.json({ ok: true, connection_types: grouped });
  } catch (error) {
    console.error('Failed to get connection types:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

app.get('/api/connections/:userId', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    
    const connections = db.prepare(`
      SELECT 
        uc.id,
        uc.enabled,
        uc.status,
        uc.last_used_at,
        ct.name,
        ct.category,
        ct.display_name,
        ct.icon
      FROM user_connections uc
      JOIN connection_types ct ON uc.connection_type_id = ct.id
      WHERE uc.user_id = ?
      ORDER BY ct.category, ct.display_name
    `).all(userId);
    
    res.json({ ok: true, connections });
  } catch (error) {
    console.error('Failed to get user connections:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

app.post('/api/connections/:userId/setup', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    const { connections } = req.body; // Array of connection configurations
    
    if (!Array.isArray(connections)) {
      return res.status(400).json({ ok: false, reason: 'connections must be an array' });
    }
    
    // Begin transaction
    const transaction = db.transaction(() => {
      const upsertConnection = db.prepare(`
        INSERT INTO user_connections (user_id, connection_type_id, enabled, status, updated_at)
        VALUES (?, ?, ?, ?, unixepoch())
        ON CONFLICT(user_id, connection_type_id) 
        DO UPDATE SET enabled = ?, status = ?, updated_at = unixepoch()
      `);
      
      connections.forEach(conn => {
        const connectionType = db.prepare('SELECT id FROM connection_types WHERE name = ?').get(conn.name);
        if (connectionType) {
          const status = conn.enabled ? 'connected' : 'disconnected';
          upsertConnection.run(userId, connectionType.id, conn.enabled ? 1 : 0, status, conn.enabled ? 1 : 0, status);
        }
      });
    });
    
    transaction();
    
    res.json({ ok: true, message: 'Connection setup completed' });
  } catch (error) {
    console.error('Failed to setup connections:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

app.post('/api/connections/:userId/toggle/:connectionName', requireAuth, (req, res) => {
  try {
    const { userId, connectionName } = req.params;
    
    // Get connection type
    const connectionType = db.prepare('SELECT id FROM connection_types WHERE name = ?').get(connectionName);
    if (!connectionType) {
      return res.status(404).json({ ok: false, reason: 'Connection type not found' });
    }
    
    // Toggle the connection
    const current = db.prepare(`
      SELECT enabled FROM user_connections 
      WHERE user_id = ? AND connection_type_id = ?
    `).get(userId, connectionType.id);
    
    const newEnabled = current ? !current.enabled : 1;
    const newStatus = newEnabled ? 'connected' : 'disconnected';
    
    db.prepare(`
      INSERT INTO user_connections (user_id, connection_type_id, enabled, status, updated_at)
      VALUES (?, ?, ?, ?, unixepoch())
      ON CONFLICT(user_id, connection_type_id) 
      DO UPDATE SET enabled = ?, status = ?, updated_at = unixepoch()
    `).run(userId, connectionType.id, newEnabled, newStatus, newEnabled, newStatus);
    
    res.json({ ok: true, enabled: newEnabled, status: newStatus });
  } catch (error) {
    console.error('Failed to toggle connection:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// Project Management API endpoints
app.get('/api/projects/:userId', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    
    const projects = db.prepare(`
      SELECT id, name, description, github_repo, status, total_questions, total_tokens, created_at, updated_at
      FROM projects 
      WHERE user_id = ?
      ORDER BY updated_at DESC
    `).all(userId);
    
    res.json({ ok: true, projects });
  } catch (error) {
    console.error('Failed to get projects:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

app.post('/api/projects/:userId', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    const { name, description, github_repo } = req.body;
    
    if (!name) {
      return res.status(400).json({ ok: false, reason: 'name is required' });
    }
    
    const result = db.prepare(`
      INSERT INTO projects (user_id, name, description, github_repo, created_at, updated_at)
      VALUES (?, ?, ?, ?, unixepoch(), unixepoch())
    `).run(userId, name, description || '', github_repo || '');
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
    
    res.json({ ok: true, project });
  } catch (error) {
    console.error('Failed to create project:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

app.put('/api/projects/:projectId/status', requireAuth, (req, res) => {
  try {
    const { projectId } = req.params;
    const { status } = req.body;
    
    if (!['active', 'paused', 'completed'].includes(status)) {
      return res.status(400).json({ ok: false, reason: 'Invalid status' });
    }
    
    db.prepare(`
      UPDATE projects 
      SET status = ?, updated_at = unixepoch()
      WHERE id = ?
    `).run(status, projectId);
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    
    res.json({ ok: true, project });
  } catch (error) {
    console.error('Failed to update project status:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// Connection Query Logging API endpoints
app.post('/api/connections/:userId/log-query', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    const { 
      connection_name, 
      connection_type,
      session_id,
      question, 
      answer, 
      tokens_used, 
      tokens_saved, 
      latency_ms, 
      evidence_score,
      success = true,
      error_message = null,
      metadata = {},
      project_id = null
    } = req.body;
    
    if (!connection_name || !question) {
      return res.status(400).json({ ok: false, reason: 'connection_name and question are required' });
    }
    
    // Get or create user connection
    const connectionType = db.prepare('SELECT id FROM connection_types WHERE name = ?').get(connection_name);
    if (!connectionType) {
      return res.status(400).json({ ok: false, reason: 'Unknown connection type' });
    }
    
    // Ensure user connection exists
    db.prepare(`
      INSERT INTO user_connections (user_id, connection_type_id, enabled, status, last_used_at, updated_at)
      VALUES (?, ?, 1, 'connected', unixepoch(), unixepoch())
      ON CONFLICT(user_id, connection_type_id) 
      DO UPDATE SET last_used_at = unixepoch(), updated_at = unixepoch()
    `).run(userId, connectionType.id);
    
    const userConnection = db.prepare(`
      SELECT id FROM user_connections 
      WHERE user_id = ? AND connection_type_id = ?
    `).get(userId, connectionType.id);
    
    // Log the query
    const queryResult = db.prepare(`
      INSERT INTO connection_queries (
        user_connection_id, session_id, question, answer, connection_type, connection_name,
        tokens_used, tokens_saved, latency_ms, evidence_score, success, error_message, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userConnection.id, session_id, question, answer, connection_type, connection_name,
      tokens_used, tokens_saved, latency_ms, evidence_score, success ? 1 : 0, error_message, 
      JSON.stringify(metadata)
    );
    
    // Link to project if specified
    if (project_id) {
      db.prepare(`
        INSERT INTO project_queries (project_id, connection_query_id)
        VALUES (?, ?)
      `).run(project_id, queryResult.lastInsertRowid);
      
      // Update project totals
      db.prepare(`
        UPDATE projects 
        SET total_questions = total_questions + 1,
            total_tokens = total_tokens + COALESCE(?, 0),
            updated_at = unixepoch()
        WHERE id = ?
      `).run(tokens_used || 0, project_id);
    }
    
    res.json({ ok: true, query_id: queryResult.lastInsertRowid });
  } catch (error) {
    console.error('Failed to log query:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// Connection Analytics API endpoints
app.get('/api/analytics/:userId/connections', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    const { days = 30 } = req.query;
    
    const analytics = db.prepare(`
      SELECT 
        cq.connection_type,
        cq.connection_name,
        COUNT(*) as query_count,
        AVG(cq.evidence_score) as avg_evidence_score,
        SUM(COALESCE(cq.tokens_used, 0)) as total_tokens,
        SUM(COALESCE(cq.tokens_saved, 0)) as total_saved,
        AVG(cq.latency_ms) as avg_latency,
        SUM(cq.success) as successful_queries,
        MIN(cq.created_at) as first_query,
        MAX(cq.created_at) as last_query
      FROM connection_queries cq
      JOIN user_connections uc ON cq.user_connection_id = uc.id
      WHERE uc.user_id = ? AND cq.created_at > unixepoch() - (? * 24 * 3600)
      GROUP BY cq.connection_type, cq.connection_name
      ORDER BY query_count DESC
    `).all(userId, days);
    
    res.json({ ok: true, analytics, period_days: days });
  } catch (error) {
    console.error('Failed to get connection analytics:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

app.get('/api/analytics/:userId/overview', requireAuth, (req, res) => {
  try {
    const { userId } = req.params;
    
    // Get overview stats
    const overview = {
      total_connections: db.prepare(`
        SELECT COUNT(*) as count FROM user_connections WHERE user_id = ? AND enabled = 1
      `).get(userId)?.count || 0,
      
      active_projects: db.prepare(`
        SELECT COUNT(*) as count FROM projects WHERE user_id = ? AND status = 'active'
      `).get(userId)?.count || 0,
      
      questions_answered: db.prepare(`
        SELECT COUNT(*) as count FROM connection_queries cq
        JOIN user_connections uc ON cq.user_connection_id = uc.id
        WHERE uc.user_id = ?
      `).get(userId)?.count || 0,
      
      tokens_saved: db.prepare(`
        SELECT COALESCE(SUM(tokens_saved), 0) as total FROM connection_queries cq
        JOIN user_connections uc ON cq.user_connection_id = uc.id
        WHERE uc.user_id = ?
      `).get(userId)?.total || 0
    };
    
    res.json({ ok: true, overview });
  } catch (error) {
    console.error('Failed to get overview analytics:', error);
    res.status(500).json({ ok: false, reason: 'Database error' });
  }
});

// naive token estimates; replace with provider usage if available
function estimateTokens(str=''){ return Math.ceil((str.length || 0) / 4); } // ~4 chars/token

// The LLM "bullshit firewall" with A/B testing and optimization
app.post('/proxy/respond', requireAuth, async (req, res) => {
  const t0 = Date.now();
  let selectedVariant = null;
  let experimentId = null;
  let promptVersion = 'default';
  
  // 🚀 Multi-App Identification and Routing
  const appInfo = appRouter.identifyApp(req);
  console.log(`📱 Request from: ${appInfo.appName} (${appInfo.appId}) - matched by: ${appInfo.matchedBy}`);
  
  // Register app if not already registered
  if (!appContextManager.getAppContext(appInfo.appId)) {
    appContextManager.registerApp(appInfo);
  }
  
  // Check rate limits for this app
  const rateLimit = appRouter.getRateLimit(appInfo.appId);
  const rateLimitCheck = appContextManager.checkRateLimit(appInfo.appId, rateLimit.requestsPerMinute);
  if (!rateLimitCheck.allowed) {
    return res.status(429).json({
      ok: false,
      reason: 'rate_limit_exceeded',
      app: appInfo.appName,
      resetTime: rateLimitCheck.resetTime,
      remaining: rateLimitCheck.remaining
    });
  }
  
  try {
    const userPrompt = String(req.body.prompt || '');
    const githubUsername = String(req.body.github_username || req.get('x-github-username') || '');
    const userSession = req.get('x-session-id') || req.ip || githubUsername || 'anonymous';
    
    // Create or update session for this app
    appContextManager.createSession(
      appInfo.appId, 
      appInfo.context.requestId, 
      userSession, 
      { 
        userAgent: appInfo.context.userAgent,
        origin: appInfo.context.origin,
        githubUsername 
      }
    );
    
    // A/B Testing: Select prompt variant if optimization is ready
    if (isOptimizationReady) {
      try {
        selectedVariant = await optimizationEngine.selectPromptVariant(userSession, { query: userPrompt });
        if (selectedVariant) {
          experimentId = selectedVariant.experimentId;
          promptVersion = selectedVariant.promptVersion;
          console.log(`🧪 A/B Testing: Using variant ${promptVersion} for user ${userSession.substring(0, 8)}`);
        }
      } catch (optErr) {
        console.error('A/B testing selection failed:', optErr);
      }
    }
    
    // Baseline: include all truths vs only needed ones
    // For demo, pretend baseline is 4000, used is based on prompt size
    const tok_baseline = 4000; 
    const tok_used = estimateTokens(userPrompt);
    const promptTokens = estimateTokens(selectedVariant?.promptContent || userPrompt);

    const payload = await callLLM(userPrompt, selectedVariant?.promptContent);
    const enriched = await enforceEvidence(payload, Schemas);
    const responseTokens = estimateTokens(enriched.message || '');

    const proven_claims = enriched.claims.length;
    const total_claims = enriched.claims.length;
    const blocked_412 = 0;
    const latency_ms = Date.now() - t0;
    const referenced_locked_truths = proven_claims; // demo heuristic
    const needed_locked_truths = proven_claims;

    // Calculate evidence scores for optimization
    const evidenceScore = proven_claims > 0 ? (proven_claims / total_claims) * 100 : 0;
    const confidenceScore = evidenceScore; // Simplified
    const factCheckPassed = proven_claims === total_claims;

    const { gemify, saved_tokens } = scoreGemify({
      tok_baseline, tok_used, proven_claims, total_claims,
      blocked_412, latency_ms, referenced_locked_truths, needed_locked_truths
    });

    recordMetric({
      route:'/proxy/respond', 
      github_username: githubUsername || null,
      user_prompt: userPrompt.substring(0, 500), // Limit to 500 chars
      ai_response: enriched.message?.substring(0, 1000) || null, // Limit to 1000 chars
      tok_baseline, tok_used, saved_tokens,
      proven_claims, total_claims, blocked_412, latency_ms,
      referenced_locked_truths, needed_locked_truths, gemify
    });

    // Log to connection-specific logging if user has a GitHub username
    if (githubUsername) {
      try {
        const connectionName = req.get('x-connection-type') || 'unknown';
        const connectionType = req.get('x-connection-category') || 'browser';
        const sessionId = req.get('x-session-id') || userSession;
        
        // Log to connection queries table for analysis
        const connectionTypeRecord = db.prepare('SELECT id FROM connection_types WHERE name = ?').get(connectionName);
        if (connectionTypeRecord) {
          // Ensure user connection exists
          db.prepare(`
            INSERT INTO user_connections (user_id, connection_type_id, enabled, status, last_used_at, updated_at)
            VALUES (?, ?, 1, 'connected', unixepoch(), unixepoch())
            ON CONFLICT(user_id, connection_type_id) 
            DO UPDATE SET last_used_at = unixepoch(), updated_at = unixepoch()
          `).run(githubUsername, connectionTypeRecord.id);
          
          const userConnection = db.prepare(`
            SELECT id FROM user_connections 
            WHERE user_id = ? AND connection_type_id = ?
          `).get(githubUsername, connectionTypeRecord.id);
          
          if (userConnection) {
            db.prepare(`
              INSERT INTO connection_queries (
                user_connection_id, session_id, question, answer, connection_type, connection_name,
                tokens_used, tokens_saved, latency_ms, evidence_score, success, metadata_json
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            `).run(
              userConnection.id, sessionId, userPrompt.substring(0, 500), 
              enriched.message?.substring(0, 1000) || null, connectionType, connectionName,
              tok_used, saved_tokens, latency_ms, evidenceScore, 
              JSON.stringify({ 
                gemify, 
                proven_claims, 
                total_claims, 
                experiment: selectedVariant ? { id: experimentId, version: promptVersion } : null
              })
            );
          }
        }
      } catch (connectionLogError) {
        console.error('Failed to log connection query:', connectionLogError);
      }
    }

    // Log performance data for optimization if A/B testing is active
    if (isOptimizationReady && experimentId) {
      try {
        await optimizationEngine.logQueryPerformance({
          experimentId,
          userSession,
          originalQuery: userPrompt,
          processedQuery: userPrompt,
          contextData: { githubUsername },
          promptVersion,
          promptTokens,
          responseContent: enriched.message,
          responseTokens,
          responseTimeMs: latency_ms,
          evidenceScore,
          confidenceScore,
          evidenceSourcesCount: enriched.claims?.length || 0,
          evidenceQualityAvg: evidenceScore,
          factCheckPassed,
          respondedAt: new Date().toISOString()
        });
        console.log(`📊 Logged performance data for experiment ${experimentId}`);
      } catch (logErr) {
        console.error('Failed to log optimization performance:', logErr);
      }
    }

    // 🏠 Multi-App Logging: Log this query for the identified app
    try {
      appContextManager.logAppQuery(appInfo.appId, {
        sessionId: appInfo.context.requestId,
        requestId: appInfo.context.requestId,
        userIdentifier: userSession,
        prompt: userPrompt,
        response: enriched.message,
        model: 'auto-detected',
        tokensUsed: tok_used,
        tokensSaved: saved_tokens,
        latencyMs: latency_ms,
        evidenceScore,
        optimizationApplied: !!selectedVariant,
        experimentId,
        promptVersion,
        success: true,
        context: {
          appInfo,
          gemify,
          factCheckPassed,
          proven_claims,
          total_claims
        }
      });
      console.log(`📊 Multi-app query logged for ${appInfo.appName}`);
    } catch (appLogError) {
      console.error('Failed to log multi-app query:', appLogError);
    }

    emitEvent('proxy', { 
      kind: 'PASSED', 
      claims: proven_claims, 
      gemify, 
      saved_tokens, 
      badge: badgeFor(gemify),
      experiment: selectedVariant ? { id: experimentId, version: promptVersion } : null,
      app: { id: appInfo.appId, name: appInfo.appName, type: appInfo.appType }
    });
    
    res.json({ 
      ok: true, 
      gemify, 
      badge: badgeFor(gemify), 
      saved_tokens, 
      ...enriched,
      optimization: selectedVariant ? { 
        experimentId, 
        promptVersion, 
        evidenceScore: Math.round(evidenceScore) 
      } : null,
      app: {
        id: appInfo.appId,
        name: appInfo.appName,
        requestId: appInfo.context.requestId
      }
    });
  } catch (e) {
    const tok_baseline = 4000;
    const tok_used = estimateTokens(String(req.body.prompt || ''));
    const latency_ms = Date.now() - t0;

    const { gemify, saved_tokens } = scoreGemify({
      tok_baseline, tok_used, proven_claims:0, total_claims:0,
      blocked_412:1, latency_ms, referenced_locked_truths:0, needed_locked_truths:0
    });
    
    recordMetric({
      route:'/proxy/respond', 
      github_username: String(req.body.github_username || req.get('x-github-username') || '') || null,
      user_prompt: String(req.body.prompt || '').substring(0, 500), // Limit to 500 chars
      ai_response: null, // No response when blocked
      tok_baseline, tok_used, saved_tokens,
      proven_claims:0, total_claims:0, blocked_412:1, latency_ms,
      referenced_locked_truths:0, needed_locked_truths:0, gemify
    });

    // Log failed query for optimization analysis
    if (isOptimizationReady && experimentId) {
      try {
        await optimizationEngine.logQueryPerformance({
          experimentId,
          userSession: req.get('x-session-id') || req.ip || 'anonymous',
          originalQuery: String(req.body.prompt || ''),
          processedQuery: String(req.body.prompt || ''),
          contextData: { error: e.message },
          promptVersion,
          promptTokens: estimateTokens(selectedVariant?.promptContent || ''),
          responseContent: null,
          responseTokens: 0,
          responseTimeMs: latency_ms,
          evidenceScore: 0,
          confidenceScore: 0,
          evidenceSourcesCount: 0,
          evidenceQualityAvg: 0,
          factCheckPassed: false,
          respondedAt: new Date().toISOString()
        });
      } catch (logErr) {
        console.error('Failed to log failed query performance:', logErr);
      }
    }

    emitEvent('proxy', { kind: 'BLOCKED_UNPROVEN', detail: e.message, gemify: 0, badge: '🔴 Needs Proof' });
    res.status(412).json({ ok: false, reason: 'Unproven content blocked', detail: e.message });
  }
});

async function shutdown(sig) {
  console.log(`\n${sig} received, shutting down...`);
  
  // Stop continuous learning pipeline first
  try { 
    if (continuousLearningPipeline) {
      console.log('🛑 Stopping continuous learning pipeline...');
      await continuousLearningPipeline.stop(); 
    }
  } catch (err) {
    console.error('Error stopping learning pipeline:', err);
  }
  
  // Close optimization engine
  try { 
    if (optimizationEngine) {
      console.log('🔒 Closing optimization engine...');
      await optimizationEngine.close(); 
    }
  } catch (err) {
    console.error('Error closing optimization engine:', err);
  }
  
  // Close main database
  try { 
    console.log('🔒 Closing main database...');
    db.close(); 
  } catch (err) {
    console.error('Error closing main database:', err);
  }
  
  console.log('✅ Shutdown complete');
  process.exit(0);
}
process.on('SIGINT', ()=>shutdown('SIGINT'));
process.on('SIGTERM', ()=>shutdown('SIGTERM'));

const PORT = process.env.SOT_PROXY_PORT || 8787;
app.listen(PORT, () => {
  console.log(`\nLLM Bullshit-Catcher Proxy up on :${PORT}`);
  console.log(`Events: http://localhost:${PORT}/events`);
  console.log(`State : http://localhost:${PORT}/sot/state\n`);
  console.log(`Auth  : Bearer ${API_KEY}\n`);
});