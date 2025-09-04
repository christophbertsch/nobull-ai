import { useEffect } from 'react';
import { useScoreStore, useAuthStore } from '../state/store';
import { apiFetch } from '../lib/fetchGuard';
import type { ScoreResponse } from '../lib/types';

export default function ScoreBar() {
  const { score, setScore } = useScoreStore();
  const { apiKey } = useAuthStore();

  useEffect(() => {
    if (!apiKey) return; // Don't fetch without API key

    const fetchScore = async () => {
      try {
        const scoreData = await apiFetch<ScoreResponse>('/score');
        if (scoreData) {
          setScore(scoreData);
        }
      } catch (error) {
        // Silent fail - API errors are expected during development
      }
    };

    fetchScore();
    const interval = setInterval(fetchScore, 5000); // Update every 5 seconds
    return () => clearInterval(interval);
  }, [setScore, apiKey]);

  if (!score) {
    return (
      <div className="flex items-center gap-4">
        <div className="loading-skeleton w-20 h-6 rounded"></div>
        <div className="loading-skeleton w-16 h-6 rounded"></div>
      </div>
    );
  }

  const efficiency = score.total_tokens > 0 
    ? Math.round((score.total_saved_tokens / score.total_tokens) * 100) 
    : 0;

  const getBadge = (gemifyAvg: number) => {
    if (gemifyAvg >= 92) return { emoji: '💎', name: 'Diamond', color: 'text-blue-600' };
    if (gemifyAvg >= 85) return { emoji: '🥇', name: 'Gold', color: 'text-yellow-600' };
    if (gemifyAvg >= 75) return { emoji: '🥈', name: 'Silver', color: 'text-gray-600' };
    if (gemifyAvg >= 60) return { emoji: '🥉', name: 'Bronze', color: 'text-orange-600' };
    return { emoji: '🔴', name: 'Needs Proof', color: 'text-red-600' };
  };

  const badge = getBadge(score.gemify_avg);

  return (
    <div className="score-display">
      {/* Primary Metric */}
      <div className="flex items-center gap-3 px-4 py-2 bg-white/40 dark:bg-black/20 backdrop-blur-sm rounded-lg border border-neutral-200/50 dark:border-neutral-600/50">
        <div className="flex items-center gap-2">
          <span className="text-2xl animate-pulse">{badge.emoji}</span>
          <div className="text-center">
            <div className={`text-lg font-bold ${badge.color}`}>
              {Math.round(score.gemify_avg)}
            </div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400 -mt-1">
              Gemify
            </div>
          </div>
        </div>
        
        <div className="w-px h-8 bg-neutral-300 dark:bg-neutral-600"></div>
        
        <div className="flex items-center gap-4 text-sm">
          <div className="text-center">
            <div className="font-semibold text-success">
              +{score.total_saved_tokens.toLocaleString()}
            </div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400 -mt-1">
              Tokens ({efficiency}%)
            </div>
          </div>
          
          <div className="text-center">
            <div className="font-semibold text-neutral-700 dark:text-neutral-300">
              {score.total_requests}
            </div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400 -mt-1">
              Requests
            </div>
          </div>
          
          {score.total_blocked > 0 && (
            <div className="text-center">
              <div className="font-semibold text-error">
                {score.total_blocked}
              </div>
              <div className="text-xs text-neutral-600 dark:text-neutral-400 -mt-1">
                Blocked
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}