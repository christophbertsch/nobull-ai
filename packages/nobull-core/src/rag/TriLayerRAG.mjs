/**
 * NoBull AI Tri-Layer RAG Engine
 * MyRAG (user) | ProjectRAG (project) | AgentRAG (agent)
 * Evidence-validated, access-controlled memory
 */

import { createHash } from 'crypto';
import { v4 as uuid } from 'uuid';

export class TriLayerRAG {
  constructor(db) {
    this.db = db;
    this.initializeSchema();
  }

  async initializeSchema() {
    // Load and execute the memory-rag.sql schema
    const fs = await import('fs');
    const path = await import('path');
    const { fileURLToPath } = await import('url');
    
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const schemaPath = path.join(__dirname, '../database/memory-rag.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    this.db.exec(schema);
    console.log('🧠 Tri-Layer RAG schema initialized');
  }

  // === INGESTION ===
  
  async ingestMemory({ 
    layer, userId, agentId, orgId, project, app, scope, 
    source, text, title, url, ttlDays = 180, 
    allowRag = true, allowSync = false, piiFlags = []
  }) {
    if (!['user', 'project', 'agent'].includes(layer)) {
      throw new Error('Invalid layer: must be user, project, or agent');
    }
    
    if (layer === 'agent' && !agentId) {
      throw new Error('agentId required for agent layer');
    }
    
    if (layer === 'project' && project) {
      await this.checkProjectAccess(userId, project);
    }

    const docId = uuid();
    const docSha = this.hashContent(text);
    const chunks = await this.chunkText(text);
    
    // Insert document
    const docStmt = this.db.prepare(`
      INSERT INTO memory_document (
        id, layer, user_id, agent_id, org_id, project, app, scope,
        source, title, url, doc_sha256, total_chunks,
        allow_rag, allow_sync, ttl_days, pii_flags
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    docStmt.run(
      docId, layer, userId, agentId, orgId, project, app, scope,
      source, title, url, docSha, chunks.length,
      allowRag ? 1 : 0, allowSync ? 1 : 0, ttlDays, JSON.stringify(piiFlags)
    );

    // Insert chunks
    const chunkStmt = this.db.prepare(`
      INSERT INTO memory_chunk (id, document_id, text, chunk_index, chunk_sha256, tokens)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const chunkId = uuid();
      const chunkSha = this.hashContent(chunk.text);
      
      chunkStmt.run(chunkId, docId, chunk.text, i, chunkSha, chunk.tokens);
    }

    console.log(`📝 Ingested ${layer} memory: ${chunks.length} chunks for ${userId}${agentId ? `/${agentId}` : ''}`);
    return { documentId: docId, chunks: chunks.length };
  }

  async ingestTurn({ userId, orgId, projectId, app, textUser, textAI, agentsActive = [] }) {
    const text = `User:\n${textUser}\n\nAssistant:\n${textAI}`;
    const results = [];

    // MyRAG
    const myragPolicy = await this.getPolicy(`project:${projectId}`, 'myrag');
    if (myragPolicy.enabled) {
      const result = await this.ingestMemory({
        layer: 'user', userId, orgId, project: projectId, app,
        scope: `project:${projectId}`, source: 'chat', text,
        ttlDays: myragPolicy.ttl, allowRag: true, allowSync: false
      });
      results.push({ layer: 'user', ...result });
    }

    // ProjectRAG
    const projectragPolicy = await this.getPolicy(`project:${projectId}`, 'projectrag');
    if (projectragPolicy.enabled && await this.isMember(userId, projectId)) {
      const result = await this.ingestMemory({
        layer: 'project', userId, orgId, project: projectId, app,
        scope: `project:${projectId}`, source: 'chat', text,
        ttlDays: projectragPolicy.ttl, allowRag: true, allowSync: false
      });
      results.push({ layer: 'project', ...result });
    }

    // AgentRAG
    const agentragPolicy = await this.getPolicy(`project:${projectId}`, 'agentrag');
    if (agentragPolicy.enabled && agentsActive.length > 0) {
      for (const agentId of agentsActive.filter(a => agentragPolicy.allowedAgents.includes(a))) {
        const result = await this.ingestMemory({
          layer: 'agent', agentId, userId, orgId, project: projectId, app,
          scope: `project:${projectId}`, source: 'chat', text,
          ttlDays: 180, allowRag: true, allowSync: false
        });
        results.push({ layer: 'agent', agentId, ...result });
      }
    }

    return results;
  }

  // === RETRIEVAL ===

  async recallHybrid(query, { 
    layer, userId, orgId, projectId, app, agentIds = [], 
    topk = 50, wDense = 1.0, wSparse = 0.6 
  }) {
    // FTS (sparse) retrieval
    const ftsResults = this.searchFTS(query, { 
      layer, userId, orgId, projectId, app, agentIds, limit: topk 
    });

    // Dense retrieval (if embeddings available)
    const denseResults = await this.searchDense(query, { 
      layer, userId, orgId, projectId, app, agentIds, limit: topk 
    });

    // Hybrid scoring and ranking
    return this.combineResults(ftsResults, denseResults, { wDense, wSparse, projectId });
  }

  searchFTS(query, { layer, userId, orgId, projectId, app, agentIds, limit }) {
    let sql = `
      SELECT 
        f.chunk_id, f.document_id, f.text, f.layer, f.agent_id, f.user_id, 
        f.project, f.scope, f.source, f.created_at,
        c.chunk_sha256, d.doc_sha256,
        bm25(memory_fts) AS score_sparse
      FROM memory_fts f
      JOIN memory_chunk c ON f.chunk_id = c.id
      JOIN memory_document d ON f.document_id = d.id
      WHERE memory_fts MATCH ?
        AND d.allow_rag = 1
        AND f.user_id = ?
    `;

    const params = [query, userId];

    if (layer) {
      sql += ' AND f.layer = ?';
      params.push(layer);
    }

    if (projectId) {
      sql += ' AND (f.project = ? OR f.scope = ?)';
      params.push(projectId, `project:${projectId}`);
    }

    if (orgId) {
      sql += ' AND (f.org_id = ? OR f.org_id IS NULL)';
      params.push(orgId);
    }

    if (agentIds.length > 0) {
      const placeholders = agentIds.map(() => '?').join(',');
      sql += ` AND (f.agent_id IN (${placeholders}) OR f.layer != 'agent')`;
      params.push(...agentIds);
    }

    sql += ' ORDER BY score_sparse LIMIT ?';
    params.push(limit);

    return this.db.prepare(sql).all(...params);
  }

  async searchDense(query, { layer, userId, orgId, projectId, app, agentIds, limit }) {
    // TODO: Implement dense vector search when embeddings are available
    // For now, return empty array - will be combined with sparse results
    return [];
  }

  combineResults(sparseResults, denseResults, { wDense, wSparse, projectId }) {
    const combined = new Map();

    // Add sparse results
    sparseResults.forEach(result => {
      let score = wSparse * (1 / (1 + Math.abs(result.score_sparse)));
      
      // Recency boost
      const daysSince = (Date.now() - new Date(result.created_at).getTime()) / (1000 * 60 * 60 * 24);
      score += 0.1 * Math.log1p(daysSince) ** -1;

      // Scope exact match boost
      if (result.scope === `project:${projectId}`) {
        score += 0.15;
      }

      combined.set(result.chunk_id, { ...result, combined_score: score });
    });

    // TODO: Add dense results when available

    return Array.from(combined.values())
      .sort((a, b) => b.combined_score - a.combined_score);
  }

  async retrieve({ userId, orgId, projectId, app, activeAgents = [], query, totalBudget = 12 }) {
    const agentMax = activeAgents.length > 0 ? 6 : 0;
    const projectMax = 4;
    const userMin = 2;

    const results = {};

    // AgentRAG retrieval
    if (agentMax > 0) {
      results.agent = await this.recallHybrid(query, {
        layer: 'agent', userId, orgId, projectId, app, agentIds: activeAgents, topk: 50
      });
    }

    // ProjectRAG retrieval
    if (await this.isMember(userId, projectId)) {
      results.project = await this.recallHybrid(query, {
        layer: 'project', userId, orgId, projectId, app, topk: 80
      });
    }

    // MyRAG retrieval
    results.user = await this.recallHybrid(query, {
      layer: 'user', userId, orgId, projectId, app, topk: 80
    });

    // Apply budget allocation
    return this.sliceBudget(results, { agentMax, projectMax, userMin, total: totalBudget });
  }

  sliceBudget(results, { agentMax, projectMax, userMin, total }) {
    const grounding = [];
    let remaining = total;

    // Agent snippets first (highest priority)
    if (results.agent && agentMax > 0) {
      const agentSnips = results.agent.slice(0, Math.min(agentMax, remaining));
      grounding.push(...agentSnips.map(s => ({ ...s, budget_source: 'agent' })));
      remaining -= agentSnips.length;
    }

    // Project snippets
    if (results.project && projectMax > 0 && remaining > 0) {
      const projSnips = results.project.slice(0, Math.min(projectMax, remaining));
      grounding.push(...projSnips.map(s => ({ ...s, budget_source: 'project' })));
      remaining -= projSnips.length;
    }

    // User snippets (ensure minimum)
    if (results.user && remaining > 0) {
      const userNeeded = Math.max(userMin, remaining);
      const userSnips = results.user.slice(0, Math.min(userNeeded, remaining));
      grounding.push(...userSnips.map(s => ({ ...s, budget_source: 'user' })));
    }

    return grounding;
  }

  // === ACCESS CONTROL ===

  async checkProjectAccess(userId, projectId) {
    const result = this.db.prepare(`
      SELECT 1 FROM project_member WHERE project_id = ? AND user_id = ?
    `).get(projectId, userId);

    if (!result) {
      throw new Error(`Access denied: user ${userId} not member of project ${projectId}`);
    }
  }

  async isMember(userId, projectId) {
    const result = this.db.prepare(`
      SELECT 1 FROM project_member WHERE project_id = ? AND user_id = ?
    `).get(projectId, userId);

    return !!result;
  }

  // === POLICY MANAGEMENT ===

  async getPolicy(scope, layer) {
    const policy = this.db.prepare(`
      SELECT * FROM memory_policy WHERE scope = ?
    `).get(scope) || this.db.prepare(`
      SELECT * FROM memory_policy WHERE scope = 'global'
    `).get();

    if (!policy) {
      throw new Error('No memory policy found');
    }

    switch (layer) {
      case 'myrag':
        return {
          enabled: !!policy.myrag_enabled,
          ttl: policy.myrag_ttl_days || 180,
          autoPinMode: policy.myrag_auto_pin || 'none'
        };
      case 'projectrag':
        return {
          enabled: !!policy.projectrag_enabled,
          ttl: policy.projectrag_ttl_days || 180,
          indexArtifacts: !!policy.projectrag_index_artifacts,
          shareLevel: policy.projectrag_share_level || 'off'
        };
      case 'agentrag':
        return {
          enabled: !!policy.agentrag_enabled,
          allowedAgents: JSON.parse(policy.agentrag_allowed_agents || '[]')
        };
      default:
        throw new Error(`Unknown policy layer: ${layer}`);
    }
  }

  async updatePolicy(scope, updates) {
    const fields = [];
    const values = [];

    Object.entries(updates).forEach(([key, value]) => {
      if (key.includes('_')) {
        fields.push(`${key} = ?`);
        values.push(typeof value === 'object' ? JSON.stringify(value) : value);
      }
    });

    if (fields.length === 0) return;

    const sql = `
      INSERT INTO memory_policy (scope, ${Object.keys(updates).join(', ')}, updated_at)
      VALUES (?, ${values.map(() => '?').join(', ')}, CURRENT_TIMESTAMP)
      ON CONFLICT(scope) DO UPDATE SET
        ${fields.join(', ')},
        updated_at = CURRENT_TIMESTAMP
    `;

    this.db.prepare(sql).run(scope, ...values);
  }

  // === MAINTENANCE ===

  async runTTLCleanup() {
    const deleted = this.db.prepare(`
      DELETE FROM memory_document
      WHERE allow_rag = 1
        AND (julianday('now') - julianday(created_at)) > COALESCE(ttl_days, 1e9)
        AND id NOT IN (SELECT document_id FROM memory_pin)
    `).run();

    this.db.prepare('VACUUM').run();
    console.log(`🗑️ TTL cleanup: removed ${deleted.changes} expired documents`);
    return deleted.changes;
  }

  async getMemoryStats(userId, projectId) {
    const stats = this.db.prepare(`
      SELECT 
        layer,
        COUNT(DISTINCT d.id) as documents,
        COUNT(c.id) as chunks,
        SUM(CASE WHEN d.allow_rag = 1 THEN 1 ELSE 0 END) as rag_enabled
      FROM memory_document d
      LEFT JOIN memory_chunk c ON d.id = c.document_id
      WHERE d.user_id = ? AND (d.project = ? OR ? IS NULL)
      GROUP BY layer
    `).all(userId, projectId, projectId);

    return {
      layers: stats,
      totals: {
        documents: stats.reduce((sum, s) => sum + s.documents, 0),
        chunks: stats.reduce((sum, s) => sum + s.chunks, 0)
      }
    };
  }

  // === UTILITIES ===

  hashContent(text) {
    return createHash('sha256').update(text, 'utf8').digest('hex');
  }

  async chunkText(text, maxTokens = 500) {
    // Simple chunking by sentences/paragraphs
    // TODO: Replace with proper tokenizer and semantic chunking
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const chunks = [];
    let currentChunk = '';
    let currentTokens = 0;

    for (const sentence of sentences) {
      const tokens = Math.ceil(sentence.length / 4); // rough token estimate
      
      if (currentTokens + tokens > maxTokens && currentChunk) {
        chunks.push({ text: currentChunk.trim(), tokens: currentTokens });
        currentChunk = sentence;
        currentTokens = tokens;
      } else {
        currentChunk += (currentChunk ? '. ' : '') + sentence;
        currentTokens += tokens;
      }
    }

    if (currentChunk) {
      chunks.push({ text: currentChunk.trim(), tokens: currentTokens });
    }

    return chunks.length > 0 ? chunks : [{ text, tokens: Math.ceil(text.length / 4) }];
  }
}