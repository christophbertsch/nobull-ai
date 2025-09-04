import { useEffect, useState } from 'react';
import { useAuthStore } from '../state/store';
import { apiFetch } from '../lib/fetchGuard';

interface QAItem {
  id: number;
  timestamp: string;
  github_username: string | null;
  question_preview: string;
  answer_preview: string;
  status: 'blocked' | 'validated';
  gemify_score: number;
  tokens_saved: number;
  latency_ms: number;
  badge: string;
}

interface QAHistoryResponse {
  ok: boolean;
  qa_history: QAItem[];
}

export default function QAHistory() {
  const { apiKey } = useAuthStore();
  const [qaHistory, setQAHistory] = useState<QAItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!apiKey) return;

    const fetchQAHistory = async () => {
      try {
        setIsLoading(true);
        const response = await apiFetch<QAHistoryResponse>('/qa-history');
        if (response?.ok) {
          setQAHistory(response.qa_history);
        }
      } catch (error) {
        console.error('Failed to fetch Q&A history:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchQAHistory();
    const interval = setInterval(fetchQAHistory, 10000); // Update every 10 seconds
    return () => clearInterval(interval);
  }, [apiKey]);

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getStatusColor = (status: string) => {
    return status === 'validated' ? 'text-success' : 'text-error';
  };

  if (isLoading) {
    return (
      <div className="card card-subtle">
        <div className="card-header">
          <h4 className="card-title text-lg">Recent Q&A Activity</h4>
          <p className="card-description">Loading conversation history...</p>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="loading-skeleton h-16 rounded-lg"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">Recent Q&A Activity</h3>
        <p className="card-description">
          Live conversation logs with evidence validation
        </p>
      </div>

      <div className="space-y-4">
        {qaHistory.length === 0 ? (
          <div className="text-center py-8 text-neutral-500 dark:text-neutral-400">
            <div className="text-4xl mb-4 opacity-60">💬</div>
            <p className="text-base font-medium mb-2">No conversation history</p>
            <p className="text-sm">Submit prompts above to see real Q&A logs appear here with evidence validation</p>
          </div>
        ) : (
          qaHistory.map((qa) => (
            <div
              key={qa.id}
              className={`
                relative p-5 rounded-xl border transition-all duration-300 hover:shadow-md interactive
                ${qa.status === 'validated' 
                  ? 'bg-sage-light/40 border-accent-sage/25 hover:border-accent-sage/40' 
                  : 'bg-error/5 border-error/20 hover:border-error/35'
                }
              `}
            >
              {/* Header with badge and time */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{qa.badge}</span>
                  <span className="text-sm font-mono text-neutral-600 dark:text-neutral-400">
                    {formatTime(qa.timestamp)}
                  </span>
                  {qa.github_username && (
                    <span className="flex items-center gap-1 text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full text-gray-600 dark:text-gray-400">
                      <span>🐙</span>
                      <span>{qa.github_username}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className={`font-medium ${getStatusColor(qa.status)}`}>
                    {qa.status === 'validated' ? 'Validated' : 'Blocked'}
                  </span>
                  <span className="text-neutral-500">
                    {qa.gemify_score}% • {qa.latency_ms}ms
                  </span>
                </div>
              </div>

              {/* Q&A Content */}
              <div className="space-y-3">
                <div className="text-sm">
                  <div className="text-xs uppercase tracking-wider text-neutral-500 mb-1 font-medium">
                    Request
                  </div>
                  <div className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {qa.question_preview}
                  </div>
                </div>

                <div className="text-sm">
                  <div className="text-xs uppercase tracking-wider text-neutral-500 mb-1 font-medium">
                    Response
                  </div>
                  <div className={`leading-relaxed ${
                    qa.status === 'validated' 
                      ? 'text-neutral-700 dark:text-neutral-300' 
                      : 'text-error'
                  }`}>
                    {qa.answer_preview}
                  </div>
                </div>

                {qa.tokens_saved > 0 && (
                  <div className="flex items-center gap-2 text-xs text-success">
                    <span>⚡</span>
                    <span>Saved {qa.tokens_saved.toLocaleString()} tokens</span>
                  </div>
                )}
              </div>

              {/* Subtle geometric accent */}
              <div 
                className={`
                  absolute top-0 left-0 w-1 h-full rounded-l-lg
                  ${qa.status === 'validated' 
                    ? 'bg-gradient-to-b from-accent-sage to-success' 
                    : 'bg-error'
                  }
                `}
              />
            </div>
          ))
        )}
      </div>

      {qaHistory.length > 0 && (
        <div className="text-center mt-6">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            Showing {qaHistory.length} most recent interactions
          </div>
        </div>
      )}
    </div>
  );
}