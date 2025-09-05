import { useEffect, useState, useMemo, useCallback } from 'react';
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

// Constants for better maintainability
const REFRESH_INTERVAL_MS = 10_000;
const MAX_MESSAGE_WIDTH = '75%';
const LOADING_SKELETON_COUNT = 3;

export default function QAHistory() {
  const { apiKey } = useAuthStore();
  const [qaHistory, setQAHistory] = useState<QAItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!apiKey) return;

    const fetchQAHistory = useCallback(async () => {
      try {
        setError(null);
        const response = await apiFetch<QAHistoryResponse>('/qa-history');
        if (response?.ok && response.qa_history) {
          // Create sorted copy without mutating original array
          const sortedHistory = [...response.qa_history].reverse();
          setQAHistory(sortedHistory);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch Q&A history';
        setError(errorMessage);
        console.error('Failed to fetch Q&A history:', err);
      } finally {
        setIsLoading(false);
      }
    }, []);

    fetchQAHistory();
    const interval = setInterval(fetchQAHistory, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [apiKey]);

  // Memoize time formatting to avoid repeated calculations
  const formatTime = useCallback((timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit'
    });
  }, []);

  // Memoize message styling to reduce re-calculations
  const getMessageStyles = useMemo(() => ({
    userMessage: 'bg-blue-500 text-white rounded-2xl rounded-br-md px-4 py-3 shadow-sm',
    userAvatar: 'w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0',
    aiAvatar: 'w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0',
    validatedMessage: 'bg-white dark:bg-gray-800 border-green-200 dark:border-green-800',
    blockedMessage: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
  }), []);

  // Loading state with better UX
  if (isLoading && qaHistory.length === 0) {
    return (
      <div className="card card-subtle">
        <div className="card-header">
          <h4 className="card-title text-lg">💬 Conversation History</h4>
          <p className="card-description">Loading chat messages...</p>
        </div>
        <div className="space-y-3">
          {Array.from({ length: LOADING_SKELETON_COUNT }, (_, i) => (
            <div key={i} className="loading-skeleton h-16 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  // Error state with retry option
  if (error && qaHistory.length === 0) {
    return (
      <div className="card card-subtle">
        <div className="card-header">
          <h4 className="card-title text-lg">💬 Conversation History</h4>
          <p className="card-description text-red-600 dark:text-red-400">{error}</p>
        </div>
        <div className="text-center py-8">
          <button 
            onClick={() => window.location.reload()}
            className="btn btn-secondary btn-sm"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">💬 Conversation History</h3>
        <p className="card-description">
          Chat-style view of your evidence-validated conversations
        </p>
      </div>

      <div className="max-h-96 overflow-y-auto border rounded-lg bg-gray-50 dark:bg-gray-900/20">
        {qaHistory.length === 0 ? (
          <div className="text-center py-12 text-neutral-500 dark:text-neutral-400">
            <div className="text-4xl mb-4 opacity-60">💭</div>
            <p className="text-base font-medium mb-2">Start a conversation</p>
            <p className="text-sm">Your messages will appear here as a natural chat flow</p>
          </div>
        ) : (
          <div className="p-4 space-y-4">
            {qaHistory.map((qa) => (
              <div key={qa.id} className="conversation-pair">
                {/* User Message */}
                <div className="flex justify-end mb-3">
                  <div className="flex items-end gap-3" style={{ maxWidth: MAX_MESSAGE_WIDTH }}>
                    <div className={getMessageStyles.userMessage}>
                      <div className="text-sm leading-relaxed">
                        {qa.question_preview}
                      </div>
                      <div className="flex items-center gap-2 mt-2 text-xs text-blue-100">
                        <span>{formatTime(qa.timestamp)}</span>
                        {qa.github_username && (
                          <span className="flex items-center gap-1 bg-blue-400/30 px-2 py-1 rounded-full">
                            <span>🐙</span>
                            <span>{qa.github_username}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={getMessageStyles.userAvatar}>
                      U
                    </div>
                  </div>
                </div>

                {/* AI Response */}
                <div className="flex justify-start mb-6">
                  <div className="flex items-end gap-3" style={{ maxWidth: MAX_MESSAGE_WIDTH }}>
                    <div className={getMessageStyles.aiAvatar}>
                      AI
                    </div>
                    <div className={`ai-message rounded-2xl rounded-bl-md px-4 py-3 shadow-sm border ${
                      qa.status === 'validated' 
                        ? getMessageStyles.validatedMessage
                        : getMessageStyles.blockedMessage
                    }`}>
                      <div className="text-sm leading-relaxed text-gray-800 dark:text-gray-200 mb-2">
                        {qa.answer_preview}
                      </div>
                      <div className="flex items-center justify-between text-xs border-t pt-2 mt-2 border-gray-100 dark:border-gray-700">
                        <div className="flex items-center gap-2">
                          <span className={`font-medium flex items-center gap-1 ${
                            qa.status === 'validated' ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'
                          }`}>
                            <span>{qa.badge}</span>
                            <span>{qa.status === 'validated' ? 'Verified' : 'Blocked'}</span>
                          </span>
                          <span className="text-gray-500">
                            {qa.gemify_score}% • {qa.latency_ms}ms
                          </span>
                        </div>
                        {qa.tokens_saved > 0 && (
                          <span className="text-green-600 dark:text-green-400 font-medium">
                            ⚡ {qa.tokens_saved.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {qaHistory.length > 0 && (
        <div className="text-center mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            {qaHistory.length} messages • Updates every {REFRESH_INTERVAL_MS / 1000}s
            {error && (
              <span className="text-red-500 ml-2">• Connection issue</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}