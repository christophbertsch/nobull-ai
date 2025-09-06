-- NoBull AI Prompt Optimization Database Schema
-- Self-learning system for evidence-based prompt improvement

-- Core prompt performance tracking
CREATE TABLE IF NOT EXISTS prompt_experiments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    experiment_id TEXT UNIQUE NOT NULL,
    prompt_version TEXT NOT NULL,
    prompt_content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'active', -- active, paused, archived
    baseline_score REAL DEFAULT 0.0,
    optimization_target TEXT DEFAULT 'quality', -- quality, tokens, speed, evidence_score
    metadata TEXT -- JSON for additional config
);

-- Individual query performance tracking
CREATE TABLE IF NOT EXISTS query_performance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_id TEXT UNIQUE NOT NULL,
    experiment_id TEXT NOT NULL,
    user_session TEXT,
    
    -- Input
    original_query TEXT NOT NULL,
    processed_query TEXT,
    context_data TEXT, -- JSON
    
    -- Prompt details
    prompt_version TEXT NOT NULL,
    prompt_tokens INTEGER,
    
    -- Response details
    response_content TEXT,
    response_tokens INTEGER,
    response_time_ms INTEGER,
    
    -- Quality metrics
    evidence_score REAL DEFAULT 0.0, -- 0-100 evidence validation score
    confidence_score REAL DEFAULT 0.0, -- 0-100 confidence in response
    token_efficiency REAL DEFAULT 0.0, -- quality/tokens ratio
    user_satisfaction INTEGER, -- 1-5 rating if provided
    
    -- Evidence validation
    evidence_sources_count INTEGER DEFAULT 0,
    evidence_quality_avg REAL DEFAULT 0.0,
    fact_check_passed BOOLEAN DEFAULT false,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    responded_at TIMESTAMP,
    
    FOREIGN KEY (experiment_id) REFERENCES prompt_experiments(experiment_id)
);

-- A/B test comparisons
CREATE TABLE IF NOT EXISTS ab_test_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    test_id TEXT UNIQUE NOT NULL,
    query_group TEXT NOT NULL, -- similar queries grouped for testing
    
    -- Variants being tested
    variant_a_experiment_id TEXT NOT NULL,
    variant_b_experiment_id TEXT NOT NULL,
    
    -- Results comparison
    variant_a_avg_evidence_score REAL,
    variant_b_avg_evidence_score REAL,
    variant_a_avg_tokens REAL,
    variant_b_avg_tokens REAL,
    variant_a_avg_response_time REAL,
    variant_b_avg_response_time REAL,
    
    -- Statistical significance
    sample_size INTEGER,
    p_value REAL,
    confidence_interval REAL,
    winner TEXT, -- 'variant_a', 'variant_b', 'no_difference'
    
    -- Meta information
    test_duration_hours REAL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    
    FOREIGN KEY (variant_a_experiment_id) REFERENCES prompt_experiments(experiment_id),
    FOREIGN KEY (variant_b_experiment_id) REFERENCES prompt_experiments(experiment_id)
);

-- Failure analysis for prompt improvement
CREATE TABLE IF NOT EXISTS failure_patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pattern_id TEXT UNIQUE NOT NULL,
    
    -- Failure classification
    failure_type TEXT NOT NULL, -- 'low_evidence', 'high_tokens', 'poor_quality', 'timeout'
    query_pattern TEXT, -- regex or description of problematic queries
    frequency INTEGER DEFAULT 1,
    
    -- Impact metrics
    avg_evidence_score REAL,
    avg_token_waste REAL,
    user_complaints INTEGER DEFAULT 0,
    
    -- Root cause analysis
    root_cause TEXT,
    proposed_solution TEXT,
    
    -- Optimization attempts
    optimization_attempts INTEGER DEFAULT 0,
    last_optimization_attempt TIMESTAMP,
    resolution_status TEXT DEFAULT 'open', -- open, in_progress, resolved
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Optimization recommendations from AI
CREATE TABLE IF NOT EXISTS optimization_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    suggestion_id TEXT UNIQUE NOT NULL,
    
    -- Source analysis
    based_on_pattern_id TEXT,
    based_on_experiment_id TEXT,
    analysis_model TEXT NOT NULL, -- GPT-4, GPT-5, etc.
    
    -- Suggestion details
    current_prompt_version TEXT,
    suggested_prompt_content TEXT NOT NULL,
    improvement_reasoning TEXT,
    
    -- Predicted improvements
    predicted_evidence_score_gain REAL,
    predicted_token_savings REAL,
    predicted_quality_improvement REAL,
    confidence_in_prediction REAL, -- 0-1
    
    -- Implementation status
    status TEXT DEFAULT 'pending', -- pending, testing, approved, rejected, deployed
    test_results TEXT, -- JSON with actual vs predicted results
    deployed_at TIMESTAMP,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (based_on_pattern_id) REFERENCES failure_patterns(pattern_id),
    FOREIGN KEY (based_on_experiment_id) REFERENCES prompt_experiments(experiment_id)
);

-- Environmental impact tracking
CREATE TABLE IF NOT EXISTS environmental_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date DATE NOT NULL,
    
    -- Token usage
    total_queries INTEGER DEFAULT 0,
    total_prompt_tokens INTEGER DEFAULT 0,
    total_response_tokens INTEGER DEFAULT 0,
    
    -- Efficiency gains
    tokens_saved_by_optimization INTEGER DEFAULT 0,
    estimated_co2_saved_grams REAL DEFAULT 0.0, -- rough estimate
    
    -- Quality improvements
    avg_evidence_score REAL DEFAULT 0.0,
    evidence_score_improvement REAL DEFAULT 0.0,
    
    -- System performance
    avg_response_time_ms REAL DEFAULT 0.0,
    optimization_success_rate REAL DEFAULT 0.0,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(date)
);

-- User feedback and satisfaction
CREATE TABLE IF NOT EXISTS user_feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    feedback_id TEXT UNIQUE NOT NULL,
    
    -- Query reference
    query_id TEXT,
    user_session TEXT,
    experiment_id TEXT,
    
    -- Feedback details
    satisfaction_rating INTEGER, -- 1-5 scale
    evidence_quality_rating INTEGER, -- 1-5 scale
    response_helpfulness INTEGER, -- 1-5 scale
    
    -- Qualitative feedback
    feedback_text TEXT,
    improvement_suggestions TEXT,
    
    -- Metadata
    feedback_source TEXT DEFAULT 'user', -- user, automatic, system
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (query_id) REFERENCES query_performance(query_id),
    FOREIGN KEY (experiment_id) REFERENCES prompt_experiments(experiment_id)
);

-- Optimization history and versioning
CREATE TABLE IF NOT EXISTS optimization_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Version tracking
    from_prompt_version TEXT,
    to_prompt_version TEXT NOT NULL,
    optimization_type TEXT NOT NULL, -- 'manual', 'ai_suggested', 'ab_test_winner'
    
    -- Change details
    change_description TEXT,
    optimization_rationale TEXT,
    
    -- Performance impact
    before_avg_evidence_score REAL,
    after_avg_evidence_score REAL,
    before_avg_tokens REAL,
    after_avg_tokens REAL,
    
    -- Rollback info
    can_rollback BOOLEAN DEFAULT true,
    rollback_reason TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by TEXT DEFAULT 'system'
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_query_performance_experiment ON query_performance(experiment_id);
CREATE INDEX IF NOT EXISTS idx_query_performance_created ON query_performance(created_at);
CREATE INDEX IF NOT EXISTS idx_query_performance_evidence_score ON query_performance(evidence_score);
CREATE INDEX IF NOT EXISTS idx_ab_test_completed ON ab_test_results(completed_at);
CREATE INDEX IF NOT EXISTS idx_failure_patterns_type ON failure_patterns(failure_type);
CREATE INDEX IF NOT EXISTS idx_environmental_metrics_date ON environmental_metrics(date);
CREATE INDEX IF NOT EXISTS idx_user_feedback_query ON user_feedback(query_id);

-- Views for common analytics queries
CREATE VIEW IF NOT EXISTS optimization_dashboard AS
SELECT 
    pe.prompt_version,
    pe.status,
    COUNT(qp.id) as total_queries,
    AVG(qp.evidence_score) as avg_evidence_score,
    AVG(qp.token_efficiency) as avg_token_efficiency,
    AVG(qp.response_time_ms) as avg_response_time,
    SUM(qp.prompt_tokens + qp.response_tokens) as total_tokens
FROM prompt_experiments pe
LEFT JOIN query_performance qp ON pe.experiment_id = qp.experiment_id
WHERE pe.status = 'active'
GROUP BY pe.experiment_id, pe.prompt_version, pe.status;

CREATE VIEW IF NOT EXISTS daily_optimization_impact AS
SELECT 
    DATE(created_at) as date,
    COUNT(*) as queries_processed,
    AVG(evidence_score) as avg_evidence_score,
    SUM(prompt_tokens + response_tokens) as total_tokens,
    AVG(token_efficiency) as avg_token_efficiency
FROM query_performance 
GROUP BY DATE(created_at)
ORDER BY date DESC;