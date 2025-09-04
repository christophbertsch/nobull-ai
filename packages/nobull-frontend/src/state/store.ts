import { create } from 'zustand';
import type { SSEEvent, Milestone, ScoreResponse, Claim } from '../lib/types';

interface AuthState {
  apiBase: string;
  apiKey: string;
  isHealthy: boolean;
  setApiBase: (base: string) => void;
  setApiKey: (key: string) => void;
  setHealthy: (healthy: boolean) => void;
}

interface UIState {
  banner412: {
    visible: boolean;
    message: string;
  };
  setBanner412: (visible: boolean, message?: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

interface EventsState {
  events: SSEEvent[];
  addEvent: (event: SSEEvent) => void;
  clearEvents: () => void;
}

interface ScoreState {
  score: ScoreResponse | null;
  setScore: (score: ScoreResponse) => void;
}

interface MilestonesState {
  milestones: Milestone[];
  setMilestones: (milestones: Milestone[]) => void;
  updateMilestone: (id: number, updates: Partial<Milestone>) => void;
}

interface ProxyState {
  lastResponse: {
    message?: string;
    claims?: Claim[];
    gemify?: number;
    badge?: string;
    saved_tokens?: number;
  } | null;
  setLastResponse: (response: any) => void;
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  apiBase: localStorage.getItem('VITE_PROXY_BASE') || import.meta.env.VITE_PROXY_BASE || 'http://localhost:8787',
  apiKey: localStorage.getItem('NOBULL_API_KEY') || '',
  isHealthy: false,
  setApiBase: (base) => {
    localStorage.setItem('VITE_PROXY_BASE', base);
    set({ apiBase: base });
  },
  setApiKey: (key) => {
    localStorage.setItem('NOBULL_API_KEY', key);
    set({ apiKey: key });
  },
  setHealthy: (healthy) => set({ isHealthy: healthy }),
}));

export const useUIStore = create<UIState>((set, get) => ({
  banner412: { visible: false, message: '' },
  setBanner412: (visible, message = '') => set({ banner412: { visible, message } }),
  theme: (localStorage.getItem('theme') as 'light' | 'dark') || 'light',
  toggleTheme: () => {
    const newTheme = get().theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', newTheme);
    set({ theme: newTheme });
  },
}));

export const useEventsStore = create<EventsState>((set, get) => ({
  events: [],
  addEvent: (event) => {
    const events = get().events;
    const newEvents = [event, ...events].slice(0, 20); // Keep last 20 events
    set({ events: newEvents });
  },
  clearEvents: () => set({ events: [] }),
}));

export const useScoreStore = create<ScoreState>((set) => ({
  score: null,
  setScore: (score) => set({ score }),
}));

export const useMilestonesStore = create<MilestonesState>((set, get) => ({
  milestones: [],
  setMilestones: (milestones) => set({ milestones }),
  updateMilestone: (id, updates) => {
    const milestones = get().milestones.map((m) =>
      m.id === id ? { ...m, ...updates } : m
    );
    set({ milestones });
  },
}));

export const useProxyStore = create<ProxyState>((set) => ({
  lastResponse: null,
  setLastResponse: (response) => set({ lastResponse: response }),
  isLoading: false,
  setLoading: (loading) => set({ isLoading: loading }),
}));