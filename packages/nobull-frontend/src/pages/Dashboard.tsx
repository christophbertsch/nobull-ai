import { useState } from 'react';
import { useProxyStore } from '../state/store';
import { apiFetch } from '../lib/fetchGuard';
import EvidenceList from '../components/EvidenceList';
import QAHistory from '../components/QAHistory';

export default function Dashboard() {
  const { lastResponse, isLoading, setLoading, setLastResponse } = useProxyStore();
  const [prompt, setPrompt] = useState('');
  const [model, setModel] = useState('openai');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    setLoading(true);
    try {
      const response = await apiFetch<any>('/llm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim(), model }),
      });

      if (response) {
        setLastResponse(response);
      }
    } catch (error) {
      console.error('Failed to send prompt:', error);
    } finally {
      setLoading(false);
    }
  };

  const getBadge = (gemifyScore?: number) => {
    if (!gemifyScore) return { emoji: '❓', name: 'Unknown', color: 'text-gray-600' };
    
    if (gemifyScore >= 92) return { emoji: '💎', name: 'Diamond', color: 'text-blue-600' };
    if (gemifyScore >= 85) return { emoji: '🥇', name: 'Gold', color: 'text-yellow-600' };
    if (gemifyScore >= 75) return { emoji: '🥈', name: 'Silver', color: 'text-gray-600' };
    if (gemifyScore >= 60) return { emoji: '🥉', name: 'Bronze', color: 'text-orange-600' };
    return { emoji: '🔴', name: 'Needs Proof', color: 'text-red-600' };
  };

  const badge = getBadge(lastResponse?.gemify);

  return (
    <div className="grid gap-8">
      {/* Header Section */}
      <section className="text-center mb-8">
        <h1 className="mb-4">Evidence-Based AI Console</h1>
        <p className="text-lg text-center max-w-2xl mx-auto">
          Transform AI interactions through rigorous evidence validation and intelligent proof systems.
        </p>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Prompt Interface */}
        <div className="xl:col-span-2 space-y-8">
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">AI Interaction</h3>
              <p className="card-description">
                Submit prompts through our evidence-validated proxy system
              </p>
            </div>
            
            <form onSubmit={handleSubmit} className="grid gap-6">
              <div className="form-group">
                <label className="form-label" htmlFor="model-select">
                  Language Model Provider
                </label>
                <select
                  id="model-select"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="form-input"
                >
                  <option value="openai">OpenAI GPT-4</option>
                  <option value="anthropic">Anthropic Claude</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prompt-input">
                  Prompt Content
                </label>
                <textarea
                  id="prompt-input"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your query or request here. The system will validate all claims with evidence..."
                  rows={6}
                  className="form-input resize-none"
                  disabled={isLoading}
                />
              </div>

              <button
                type="submit"
                disabled={!prompt.trim() || isLoading}
                className="btn btn-primary btn-lg w-full"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    <span>Validating Evidence...</span>
                  </>
                ) : (
                  <>
                    <span>🔍</span>
                    <span>Submit for Validation</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
        
        {/* Sidebar: Q&A Activity & Performance */}
        <div className="space-y-6">
          {/* Recent Q&A Activity - Primary Focus */}
          <QAHistory />
          
          {/* Current Score - Compact */}
          {lastResponse && (
            <div className="card card-subtle">
              <div className="flex items-center justify-between mb-4">
                <h4 className="card-title text-lg">Latest Score</h4>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{badge.emoji}</span>
                  <div className="text-right">
                    <div className={`text-lg font-bold ${badge.color.replace('text-', 'text-')}`}>
                      {lastResponse.gemify ? Math.round(lastResponse.gemify) : '?'}%
                    </div>
                    <div className="text-xs text-neutral-500">{badge.name}</div>
                  </div>
                </div>
              </div>
              
              {lastResponse.saved_tokens && (
                <div className="text-center p-3 bg-sage-light/30 dark:bg-sage-dark/30 rounded-lg">
                  <div className="text-xs text-neutral-600 dark:text-neutral-400">Token Efficiency</div>
                  <div className="text-lg font-semibold text-success">
                    +{lastResponse.saved_tokens.toLocaleString()}
                  </div>
                </div>
              )}
            </div>
          )}
          
          {/* Evidence Scoring Guide - Compact */}
          <div className="card card-subtle">
            <div className="card-header">
              <h4 className="card-title text-base">Scoring Tiers</h4>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { emoji: '💎', name: 'Diamond', range: '92%+' },
                { emoji: '🥇', name: 'Gold', range: '85%+' },
                { emoji: '🥈', name: 'Silver', range: '75%+' },
                { emoji: '🥉', name: 'Bronze', range: '60%+' }
              ].map((tier) => (
                <div key={tier.name} className="flex items-center gap-2 p-2 bg-neutral-50 dark:bg-neutral-800/20 rounded-md">
                  <span className="text-sm">{tier.emoji}</span>
                  <div>
                    <div className="font-medium">{tier.name}</div>
                    <div className="text-neutral-500">{tier.range}</div>
                  </div>
                </div>
              ))}
              <div className="col-span-2 flex items-center gap-2 p-2 bg-error/10 dark:bg-error/5 rounded-md">
                <span className="text-sm">🔴</span>
                <div>
                  <div className="font-medium">Blocked (&lt;60%)</div>
                  <div className="text-neutral-500">Insufficient evidence</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Response Section */}
      {lastResponse && (
        <section className="mt-8">
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Validated Response</h3>
              <p className="card-description">
                Evidence-backed content with {lastResponse.gemify ? Math.round(lastResponse.gemify) : 0}% validation score
              </p>
            </div>

            {/* AI Response */}
            {lastResponse.message && (
              <div className="mb-6">
                <div className="p-6 bg-sage-light/60 dark:bg-sage-dark/60 rounded-xl border border-accent-sage/20 dark:border-accent-sage/15">
                  <div className="prose prose-lg max-w-none text-neutral-800 dark:text-neutral-200 font-serif">
                    <div className="whitespace-pre-wrap leading-relaxed text-base">
                      {lastResponse.message}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Evidence Documentation */}
            {lastResponse.claims && lastResponse.claims.length > 0 && (
              <div className="border-t border-neutral-200 dark:border-neutral-600 pt-6">
                <h4 className="text-lg font-semibold mb-4 text-neutral-800 dark:text-neutral-200">
                  Evidence Documentation
                </h4>
                <EvidenceList claims={lastResponse.claims} />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Welcome State */}
      {!lastResponse && !isLoading && (
        <section className="mt-8">
          <div className="card text-center">
            <div className="space-y-6">
              <div className="text-6xl opacity-60">🔍</div>
              <div>
                <h3 className="text-2xl font-semibold mb-3">Evidence-Based AI Validation</h3>
                <p className="text-lg text-neutral-600 dark:text-neutral-400 max-w-lg mx-auto">
                  Submit prompts above to receive AI responses validated through our comprehensive evidence system. 
                  Unproven content is automatically blocked.
                </p>
              </div>
              
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto text-sm">
                <div className="flex flex-col items-center gap-2 p-4 bg-sage-light/60 dark:bg-sage-dark/60 rounded-xl text-center">
                  <span className="text-2xl">🛡️</span>
                  <div>
                    <div className="font-medium text-sm">Evidence Validation</div>
                    <div className="text-neutral-600 dark:text-neutral-400 text-xs mt-1">Automatic fact-checking</div>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2 p-4 bg-sage-light/60 dark:bg-sage-dark/60 rounded-xl text-center">
                  <span className="text-2xl">⚡</span>
                  <div>
                    <div className="font-medium text-sm">Token Optimization</div>
                    <div className="text-neutral-600 dark:text-neutral-400 text-xs mt-1">Efficiency tracking</div>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2 p-4 bg-sage-light/60 dark:bg-sage-dark/60 rounded-xl text-center">
                  <span className="text-2xl">🎯</span>
                  <div>
                    <div className="font-medium text-sm">Quality Scoring</div>
                    <div className="text-neutral-600 dark:text-neutral-400 text-xs mt-1">Gemify performance</div>
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2 p-4 bg-sage-light/60 dark:bg-sage-dark/60 rounded-xl text-center">
                  <span className="text-2xl">📊</span>
                  <div>
                    <div className="font-medium text-sm">Real-time Analytics</div>
                    <div className="text-neutral-600 dark:text-neutral-400 text-xs mt-1">Live monitoring</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}