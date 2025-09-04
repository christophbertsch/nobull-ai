export interface Milestone {
  id: number;
  title: string;
  description?: string;
  source_of_truth?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  created_at: string;
  updated_at: string;
}

export interface Evidence {
  type: 'artifact' | 'http' | 'citation';
  path?: string;
  url?: string;
  minBytes?: number;
  maxAgeSec?: number;
  expectStatus?: number;
  schemaName?: string;
  mustContain?: string[];
  quote?: string;
  bytes?: number;
  sha256?: string;
}

export interface Claim {
  statement: string;
  evidence?: {
    type: 'artifact' | 'http' | 'citation';
    path?: string;
    url?: string;
    source?: string;
    description?: string;
  };
}

export interface ProxyResponse {
  ok: boolean;
  message?: string;
  claims?: Claim[];
  gemify?: number;
  badge?: string;
  saved_tokens?: number;
  reason?: string;
  detail?: string;
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  ts: number;
}

export interface ScoreResponse {
  ok: boolean;
  total_requests: number;
  total_blocked: number;
  total_tokens: number;
  total_saved_tokens: number;
  gemify_avg: number;
}

export interface MilestonesResponse {
  ok: boolean;
  milestones: Milestone[];
}

export interface SSEEvent {
  type: 'milestone' | 'proxy';
  data: {
    id?: number;
    status?: string;
    kind?: 'PASSED' | 'BLOCKED_UNPROVEN';
    detail?: string;
    gemify?: number;
    badge?: string;
    claims?: number;
  };
  timestamp: number;
}