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