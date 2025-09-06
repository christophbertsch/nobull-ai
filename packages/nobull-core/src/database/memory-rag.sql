-- NoBull AI Tri-Layer RAG System
-- MyRAG (user) | ProjectRAG (project) | AgentRAG (agent)
-- Safe, access-controlled, evidence-validated memory

-- === Tenancy & ACL ===
CREATE TABLE IF NOT EXISTS org (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project (
  id TEXT PRIMARY KEY,         -- project key / repo slug
  org_id TEXT REFERENCES org(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_member (
  project_id TEXT NOT NULL REFERENCES project(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',   -- 'owner' | 'member' | 'viewer'
  PRIMARY KEY (project_id, user_id)
);

-- === Memory Documents (tri-layer) ===
CREATE TABLE IF NOT EXISTS memory_document (
  id TEXT PRIMARY KEY,
  layer TEXT NOT NULL CHECK (layer IN ('user', 'project', 'agent')),
  
  -- Layer-specific ownership
  user_id TEXT NOT NULL,                 -- always set (who ingested)
  agent_id TEXT,                         -- only for layer='agent'
  org_id TEXT REFERENCES org(id),        -- nullable for personal
  project TEXT,                          -- project key (for scoping)
  app TEXT,                              -- app context
  scope TEXT,                            -- 'global' | 'project:<id>' | custom
  
  -- Content & metadata
  source TEXT NOT NULL,                  -- 'chat' | 'artifact' | 'sot' | 'note' | 'pack'
  title TEXT,
  url TEXT,
  doc_sha256 TEXT NOT NULL,              -- evidence hash
  total_chunks INTEGER DEFAULT 1,
  
  -- Privacy & lifecycle
  allow_rag INTEGER DEFAULT 1,           -- can be used for retrieval
  allow_sync INTEGER DEFAULT 0,          -- can sync to other nodes
  ttl_days INTEGER DEFAULT 180,          -- time to live
  pii_flags TEXT,                        -- JSON array of PII types detected
  tenant_key TEXT,                       -- optional encryption key reference
  
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- === Memory Chunks (vectorized snippets) ===
CREATE TABLE IF NOT EXISTS memory_chunk (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES memory_document(id) ON DELETE CASCADE,
  
  -- Chunk content
  text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,          -- position in document
  chunk_sha256 TEXT NOT NULL,            -- evidence hash for this chunk
  
  -- Vector embeddings (JSON arrays)
  embedding_dense TEXT,                  -- [0.1, -0.2, ...] OpenAI/etc embedding
  embedding_sparse TEXT,                 -- {42: 0.8, 156: 0.3, ...} sparse vector
  
  -- Metadata
  tokens INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- === Memory Pinning (prevent TTL deletion) ===
CREATE TABLE IF NOT EXISTS memory_pin (
  document_id TEXT NOT NULL REFERENCES memory_document(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (document_id, user_id)
);

-- === Memory Policy (per-project/global settings) ===
CREATE TABLE IF NOT EXISTS memory_policy (
  scope TEXT PRIMARY KEY,                -- 'global' | 'project:<id>'
  
  -- MyRAG settings
  myrag_enabled INTEGER DEFAULT 1,
  myrag_ttl_days INTEGER DEFAULT 180,
  myrag_auto_pin TEXT DEFAULT 'none',    -- 'none' | 'artifacts' | 'all'
  
  -- ProjectRAG settings  
  projectrag_enabled INTEGER DEFAULT 0,
  projectrag_ttl_days INTEGER DEFAULT 180,
  projectrag_index_artifacts INTEGER DEFAULT 1,
  projectrag_share_level TEXT DEFAULT 'off', -- 'off' | 'metrics' | 'redacted' | 'full'
  
  -- AgentRAG settings
  agentrag_enabled INTEGER DEFAULT 0,
  agentrag_allowed_agents TEXT,           -- JSON array of allowed agent IDs
  
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- === Full-text search (FTS5 with layer support) ===
CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(
  text,
  layer, agent_id, user_id, project, org_id, app, scope, source,
  chunk_id UNINDEXED, document_id UNINDEXED, created_at UNINDEXED,
  content='', tokenize='porter'
);

-- === Indexes for performance ===
CREATE INDEX IF NOT EXISTS idx_memory_document_layer ON memory_document(layer);
CREATE INDEX IF NOT EXISTS idx_memory_document_user_project ON memory_document(user_id, project);
CREATE INDEX IF NOT EXISTS idx_memory_document_org ON memory_document(org_id);
CREATE INDEX IF NOT EXISTS idx_memory_document_agent ON memory_document(agent_id);
CREATE INDEX IF NOT EXISTS idx_memory_document_created ON memory_document(created_at);
CREATE INDEX IF NOT EXISTS idx_memory_document_ttl ON memory_document(ttl_days, created_at);

CREATE INDEX IF NOT EXISTS idx_memory_chunk_document ON memory_chunk(document_id);
CREATE INDEX IF NOT EXISTS idx_memory_chunk_sha ON memory_chunk(chunk_sha256);
CREATE INDEX IF NOT EXISTS idx_memory_chunk_created ON memory_chunk(created_at);

CREATE INDEX IF NOT EXISTS idx_project_member_user ON project_member(user_id);
CREATE INDEX IF NOT EXISTS idx_project_member_project ON project_member(project_id);

-- === Views for common queries ===
CREATE VIEW IF NOT EXISTS memory_stats AS
SELECT 
  layer,
  user_id,
  project,
  org_id,
  COUNT(DISTINCT d.id) as total_documents,
  COUNT(c.id) as total_chunks,
  SUM(CASE WHEN d.allow_rag = 1 THEN 1 ELSE 0 END) as rag_enabled_docs,
  AVG(d.total_chunks) as avg_chunks_per_doc,
  MIN(d.created_at) as oldest_doc,
  MAX(d.created_at) as newest_doc
FROM memory_document d
LEFT JOIN memory_chunk c ON d.id = c.document_id
GROUP BY layer, user_id, project, org_id;

CREATE VIEW IF NOT EXISTS memory_layer_summary AS
SELECT 
  layer,
  COUNT(DISTINCT id) as documents,
  COUNT(DISTINCT user_id) as users,
  COUNT(DISTINCT project) as projects,
  SUM(total_chunks) as total_chunks,
  AVG(total_chunks) as avg_chunks_per_doc
FROM memory_document
WHERE allow_rag = 1
GROUP BY layer;

-- === Triggers for FTS sync ===
CREATE TRIGGER IF NOT EXISTS memory_fts_insert AFTER INSERT ON memory_chunk
BEGIN
  INSERT INTO memory_fts(
    text, layer, agent_id, user_id, project, org_id, app, scope, source,
    chunk_id, document_id, created_at
  )
  SELECT 
    NEW.text, d.layer, d.agent_id, d.user_id, d.project, d.org_id, d.app, d.scope, d.source,
    NEW.id, NEW.document_id, NEW.created_at
  FROM memory_document d
  WHERE d.id = NEW.document_id;
END;

CREATE TRIGGER IF NOT EXISTS memory_fts_delete AFTER DELETE ON memory_chunk
BEGIN
  DELETE FROM memory_fts WHERE chunk_id = OLD.id;
END;

-- === Default policies ===
INSERT OR IGNORE INTO memory_policy (scope, myrag_enabled, projectrag_enabled, agentrag_enabled)
VALUES ('global', 1, 0, 0);

-- === Sample data (for testing) ===
INSERT OR IGNORE INTO org (id, name) VALUES ('demo-org', 'Demo Organization');
INSERT OR IGNORE INTO project (id, org_id, name) VALUES ('demo-project', 'demo-org', 'Demo Project');
INSERT OR IGNORE INTO project_member (project_id, user_id, role) VALUES ('demo-project', 'demo-user', 'owner');