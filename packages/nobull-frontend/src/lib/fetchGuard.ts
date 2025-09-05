export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  const base = localStorage.getItem('VITE_PROXY_BASE') || import.meta.env.VITE_PROXY_BASE || 'http://localhost:8787';
  const key = localStorage.getItem('NOBULL_API_KEY') || 'local-dev-key';
  const githubUsername = localStorage.getItem('GITHUB_USERNAME') || '';
  
  const headers: Record<string, string> = {
    'authorization': `Bearer ${key}`,
    'content-type': 'application/json',
    ...(init.headers as Record<string, string> || {}),
  };

  if (githubUsername) {
    headers['x-github-username'] = githubUsername;
  }

  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers,
    });

    if (res.status === 412) {
      const e = await res.json().catch(() => ({ reason: 'Unproven content', detail: '' }));
      window.dispatchEvent(new CustomEvent('nobull-412', { 
        detail: e.detail || e.reason 
      }));
      return null;
    }

    if (!res.ok) {
      throw new Error(`${res.status} ${res.statusText}`);
    }

    return res.json() as Promise<T>;
  } catch (error) {
    console.error('API fetch error:', error);
    throw error;
  }
}

export function getApiBase(): string {
  return localStorage.getItem('VITE_PROXY_BASE') || import.meta.env.VITE_PROXY_BASE || 'http://localhost:8787';
}

export function getApiKey(): string {
  return localStorage.getItem('NOBULL_API_KEY') || 'local-dev-key';
}

export function setApiKey(key: string): void {
  localStorage.setItem('NOBULL_API_KEY', key);
}

export function setApiBase(base: string): void {
  localStorage.setItem('VITE_PROXY_BASE', base);
}