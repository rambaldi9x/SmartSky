const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export function getStoredSession() {
  try {
    const raw = localStorage.getItem('smartsky_session');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem('smartsky_session', JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem('smartsky_session');
}

export async function apiFetch(path, options = {}) {
  const session = getStoredSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (res.status === 401 && path !== '/auth/login') {
    clearSession();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `HTTP ${res.status}`);
  }
  return data;
}
