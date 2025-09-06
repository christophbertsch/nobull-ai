CREATE TABLE IF NOT EXISTS milestone (
  id INTEGER PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  desc TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending|proposed|approved|locked|running|blocked|warning
  approved_at INTEGER,
  approver TEXT
);

CREATE TABLE IF NOT EXISTS truth (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  milestone_id INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  claim TEXT NOT NULL,
  evidence_json TEXT NOT NULL,
  artifact_hash TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(milestone_id) REFERENCES milestone(id)
);

CREATE TABLE IF NOT EXISTS artifact (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  truth_id INTEGER NOT NULL,
  path TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(truth_id) REFERENCES truth(id)
);

CREATE TABLE IF NOT EXISTS lineage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  milestone_id INTEGER NOT NULL,
  from_version INTEGER NOT NULL,
  to_version INTEGER,
  reason TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(milestone_id) REFERENCES milestone(id)
);

-- metrics per response
CREATE TABLE IF NOT EXISTS metric_event (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  route TEXT NOT NULL,                  -- '/proxy/respond', '/sot/propose', etc.
  github_username TEXT,                 -- GitHub username of the user
  user_prompt TEXT,                     -- The actual question asked
  ai_response TEXT,                     -- The actual AI response
  tok_baseline INTEGER NOT NULL,
  tok_used INTEGER NOT NULL,
  saved_tokens INTEGER NOT NULL,
  proven_claims INTEGER NOT NULL,
  total_claims INTEGER NOT NULL,
  blocked_412 INTEGER NOT NULL,         -- 0/1
  latency_ms INTEGER NOT NULL,
  referenced_locked_truths INTEGER NOT NULL,
  needed_locked_truths INTEGER NOT NULL,
  gemify REAL NOT NULL
);

-- running aggregates (fast UI)
CREATE TABLE IF NOT EXISTS metric_summary (
  id INTEGER PRIMARY KEY CHECK (id=1),
  total_requests INTEGER NOT NULL,
  total_blocked INTEGER NOT NULL,
  total_tokens INTEGER NOT NULL,
  total_saved_tokens INTEGER NOT NULL,
  gemify_avg REAL NOT NULL
);
INSERT OR IGNORE INTO metric_summary VALUES (1,0,0,0,0,0.0);

-- Connection types configuration
CREATE TABLE IF NOT EXISTS connection_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,        -- 'chrome', 'safari', 'claude', 'openai', etc.
  category TEXT NOT NULL,           -- 'browser', 'aiapp', 'llmapi'
  display_name TEXT NOT NULL,       -- 'Google Chrome', 'Safari', 'Claude Desktop'
  icon TEXT,                        -- emoji or icon identifier
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- User connection preferences and status
CREATE TABLE IF NOT EXISTS user_connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,            -- GitHub username or session ID
  connection_type_id INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,  -- 0/1 boolean
  status TEXT NOT NULL DEFAULT 'disconnected', -- 'connected', 'disconnected', 'error'
  config_json TEXT,                -- JSON configuration for this connection
  last_used_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY(connection_type_id) REFERENCES connection_types(id),
  UNIQUE(user_id, connection_type_id)
);

-- Connection-specific query logging
CREATE TABLE IF NOT EXISTS connection_queries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_connection_id INTEGER NOT NULL,
  session_id TEXT,                  -- Session identifier
  question TEXT NOT NULL,           -- User's question
  answer TEXT,                      -- AI response
  connection_type TEXT NOT NULL,    -- 'browser', 'aiapp', 'llmapi' for quick filtering
  connection_name TEXT NOT NULL,    -- 'chrome', 'claude', 'openai', etc.
  tokens_used INTEGER,
  tokens_saved INTEGER,
  latency_ms INTEGER,
  evidence_score REAL,
  success INTEGER NOT NULL DEFAULT 1, -- 0/1 boolean
  error_message TEXT,
  metadata_json TEXT,               -- Additional context/metadata
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY(user_connection_id) REFERENCES user_connections(id)
);

-- Projects management
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,            -- GitHub username
  name TEXT NOT NULL,
  description TEXT,
  github_repo TEXT,                 -- Repository URL or name
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'paused', 'completed'
  total_questions INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Project-specific queries
CREATE TABLE IF NOT EXISTS project_queries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  connection_query_id INTEGER NOT NULL,
  context_tags TEXT,                -- JSON array of context tags
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY(project_id) REFERENCES projects(id),
  FOREIGN KEY(connection_query_id) REFERENCES connection_queries(id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_connection_queries_user_connection ON connection_queries(user_connection_id);
CREATE INDEX IF NOT EXISTS idx_connection_queries_type ON connection_queries(connection_type);
CREATE INDEX IF NOT EXISTS idx_connection_queries_created_at ON connection_queries(created_at);
CREATE INDEX IF NOT EXISTS idx_user_connections_user_id ON user_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);