import { useState, useEffect } from 'react';
import { useAuthStore, useUIStore } from '../state/store';
import { apiFetch } from '../lib/fetchGuard';

export default function Settings() {
  const { apiBase, apiKey, isHealthy, setApiBase, setApiKey } = useAuthStore();
  const { theme, toggleTheme } = useUIStore();
  const [tempApiBase, setTempApiBase] = useState(apiBase);
  const [tempApiKey, setTempApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [healthStatus, setHealthStatus] = useState<any>(null);
  const [githubUsername, setGithubUsername] = useState(localStorage.getItem('GITHUB_USERNAME') || '');

  useEffect(() => {
    checkHealth();
  }, []);

  const checkHealth = async () => {
    try {
      const health = await apiFetch<any>('/health');
      setHealthStatus(health);
    } catch (error) {
      console.error('Health check failed:', error);
      setHealthStatus(null);
    }
  };

  const handleSaveApiBase = () => {
    setApiBase(tempApiBase);
    checkHealth(); // Recheck health with new base
  };

  const handleSaveApiKey = () => {
    if (tempApiKey.trim()) {
      setApiKey(tempApiKey.trim());
      setTempApiKey('');
      checkHealth(); // Recheck health with new key
    }
  };

  const handleTestConnection = async () => {
    await checkHealth();
  };

  const handleSaveGithubUsername = () => {
    const username = githubUsername.trim();
    if (username) {
      localStorage.setItem('GITHUB_USERNAME', username);
      // You could also add a success message here
    } else {
      localStorage.removeItem('GITHUB_USERNAME');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Settings
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Configure your NoBull Proxy connection and preferences
        </p>
      </div>

      {/* Connection Settings */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Connection Settings
        </h2>

        <div className="space-y-6">
          {/* API Base URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Proxy Base URL
            </label>
            <div className="flex space-x-3">
              <input
                type="url"
                value={tempApiBase}
                onChange={(e) => setTempApiBase(e.target.value)}
                className="flex-1 p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="http://localhost:8787"
              />
              <button
                onClick={handleSaveApiBase}
                disabled={tempApiBase === apiBase}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-md"
              >
                Save
              </button>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              The base URL of your NoBull proxy server
            </p>
          </div>

          {/* API Key */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              API Key
            </label>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="flex-1 relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    readOnly
                    data-testid="current-api-key-display"
                    className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-600 text-gray-900 dark:text-white"
                    placeholder="No API key set"
                  />
                  <button
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    {showApiKey ? '👁️' : '🙈'}
                  </button>
                </div>
              </div>

              <div className="flex space-x-3">
                <input
                  type="password"
                  value={tempApiKey}
                  onChange={(e) => setTempApiKey(e.target.value)}
                  placeholder="Enter new API key..."
                  data-testid="new-api-key-input"
                  className="flex-1 p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <button
                  onClick={handleSaveApiKey}
                  disabled={!tempApiKey.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-md"
                >
                  Update
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Your NoBull API key for authentication
            </p>
          </div>

          {/* Connection Status */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Connection Status
              </label>
              <button
                onClick={handleTestConnection}
                className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300"
              >
                Test Connection
              </button>
            </div>

            <div className={`p-3 rounded-md border ${
              isHealthy 
                ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' 
                : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800'
            }`}>
              <div className={`flex items-center space-x-2 ${
                isHealthy ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
              }`}>
                <span>{isHealthy ? '✅' : '❌'}</span>
                <span className="font-medium">
                  {isHealthy ? 'CONNECTED' : 'DISCONNECTED'}
                </span>
              </div>

              {healthStatus && (
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400 space-y-1">
                  {healthStatus.version && (
                    <div>Version: {healthStatus.version}</div>
                  )}
                  {healthStatus.uptime && (
                    <div>Uptime: {Math.round(healthStatus.uptime / 1000)}s</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* GitHub Profile */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          GitHub Profile
        </h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            GitHub Username
          </label>
          
          <div className="flex items-center space-x-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-500 text-sm">github.com/</span>
              </div>
              <input
                type="text"
                value={githubUsername || ''}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="your-username"
                className="block w-full pl-20 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button
              onClick={handleSaveGithubUsername}
              disabled={!githubUsername?.trim() || githubUsername === localStorage.getItem('GITHUB_USERNAME')}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
            >
              Save
            </button>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
            Connect your GitHub profile to link commits and repositories with evidence validation
          </p>
        </div>
      </div>

      {/* Appearance Settings */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Appearance
        </h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            Theme
          </label>
          <div className="flex items-center space-x-4">
            <button
              onClick={toggleTheme}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md border transition-colors ${
                theme === 'light'
                  ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-200'
                  : 'bg-gray-50 border-gray-200 text-gray-700 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
              }`}
            >
              <span>☀️</span>
              <span>Light</span>
            </button>
            
            <button
              onClick={toggleTheme}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md border transition-colors ${
                theme === 'dark'
                  ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/20 dark:border-blue-800 dark:text-blue-200'
                  : 'bg-gray-50 border-gray-200 text-gray-700 dark:bg-gray-700 dark:border-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
              }`}
            >
              <span>🌙</span>
              <span>Dark</span>
            </button>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
            Choose your preferred color scheme
          </p>
        </div>
      </div>

      {/* About */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          About
        </h2>
        
        <div className="text-sm text-gray-600 dark:text-gray-400 space-y-2">
          <p>
            <strong>NoBull Proxy</strong> - An evidence-based LLM proxy that blocks unproven content with HTTP 412 responses.
          </p>
          <p>
            Features evidence validation, milestone tracking, and Gemify scoring for efficient, trustworthy AI interactions.
          </p>
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Powered by OpenAI GPT-4 and Anthropic Claude with real-time monitoring via Server-Sent Events.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}