import { useEffect, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuthStore, useUIStore } from '../state/store';
import { apiFetch } from '../lib/fetchGuard';
import type { HealthResponse } from '../lib/types';
import ScoreBar from './ScoreBar';
import RedBanner from './RedBanner';
import EventStream from './EventStream';

export default function AppShell() {
  const { apiKey, isHealthy, setHealthy } = useAuthStore();
  const { theme, toggleTheme, setBanner412 } = useUIStore();
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');
  const location = useLocation();

  useEffect(() => {
    // Check if API key is set
    if (!apiKey) {
      setShowApiKeyModal(true);
    }

    // Handle 412 events
    const handle412 = (ev: any) => {
      setBanner412(true, ev.detail);
    };

    window.addEventListener('nobull-412', handle412);
    return () => window.removeEventListener('nobull-412', handle412);
  }, [apiKey, setBanner412]);

  useEffect(() => {
    // Check health every 30 seconds
    const checkHealth = async () => {
      try {
        const health = await apiFetch<HealthResponse>('/health');
        setHealthy(!!health?.ok);
      } catch {
        setHealthy(false);
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, [setHealthy]);

  useEffect(() => {
    // Apply theme
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const handleSaveApiKey = () => {
    useAuthStore.getState().setApiKey(tempApiKey);
    setShowApiKeyModal(false);
    setTempApiKey('');
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="header-content">
          {/* Left: Brand + status */}
          <div className="header-left">
            <Link to="/" className="brand">
              NoBull AI
            </Link>
            <div className={`status-indicator ${isHealthy ? 'online' : 'offline'}`}>
              <div className="status-dot"></div>
              {isHealthy ? 'Online' : 'Offline'}
            </div>
          </div>

          {/* Center: Score Bar */}
          <div className="header-center">
            <ScoreBar />
          </div>

          {/* Right: Navigation and controls */}
          <div className="header-right">
            <nav className="nav-menu">
              <Link 
                to="/" 
                className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}
              >
                Dashboard
              </Link>
              <Link 
                to="/milestones" 
                className={`nav-link ${location.pathname === '/milestones' ? 'active' : ''}`}
              >
                Milestones
              </Link>
              <Link 
                to="/settings" 
                className={`nav-link ${location.pathname === '/settings' ? 'active' : ''}`}
              >
                Settings
              </Link>
            </nav>
            
            <button
              onClick={toggleTheme}
              className="theme-toggle"
              title="Toggle theme"
              aria-label="Toggle dark mode"
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
            
            <button
              onClick={() => setShowApiKeyModal(true)}
              className="btn btn-ghost btn-sm"
              title="Update API Key"
            >
              <span>🔑</span>
              <span>API Key</span>
            </button>
          </div>
        </div>
      </header>

      {/* Red Banner for 412 errors */}
      <RedBanner />

      {/* Main Content */}
      <main className="main-content">
        <Outlet />
      </main>

      {/* Event Stream */}
      <EventStream />

      {/* API Key Modal */}
      {showApiKeyModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">
                Authentication
              </h2>
              <p className="modal-description">
                Enter your NoBull API key to connect with the evidence-based proxy server.
              </p>
            </div>
            
            <div className="form-group">
              <label className="form-label" htmlFor="api-key-input">
                API Key
              </label>
              <input
                id="api-key-input"
                type="password"
                data-testid="api-key-modal-input"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="pa52e4d41b7c8ff589ff697fc97f1c7c657831bd3e510cdcf51ba23556fca22b3"
                className="form-input"
                autoFocus
              />
            </div>
            
            <div className="flex justify-between gap-4">
              {apiKey && (
                <button
                  onClick={() => setShowApiKeyModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
              )}
              <button
                data-testid="api-key-modal-save-button"
                onClick={handleSaveApiKey}
                disabled={!tempApiKey.trim()}
                className="btn btn-primary"
              >
                Authenticate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}