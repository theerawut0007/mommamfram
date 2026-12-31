import { getAdminToken, getSessionToken } from './api';

export type NeonStoreKey =
  | 'globalEconomy'
  | 'liveEvents'
  | 'studioAssets'
  | 'studioPlacements'
  | 'globalSocialFeed'
  | 'npcConfig';

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getSessionToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const adminToken = getAdminToken();
  if (adminToken) headers['X-Admin-Token'] = adminToken;
  return headers;
}

export async function loadNeonStoreValue<T = unknown>(key: NeonStoreKey): Promise<T | null> {
  try {
    const res = await fetch(`/api/store/${encodeURIComponent(key)}`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { value?: T | null };
    return (data.value ?? null) as T | null;
  } catch {
    return null;
  }
}

export async function saveNeonStoreValue(key: NeonStoreKey, value: unknown): Promise<boolean> {
  try {
    const res = await fetch(`/api/store/${encodeURIComponent(key)}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: authHeaders(),
      body: JSON.stringify({ value }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadNeonBankAccount<T = unknown>(): Promise<T | null> {
  if (!getSessionToken()) return null;
  try {
    const res = await fetch('/api/bank', {
      method: 'GET',
      credentials: 'same-origin',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: T | null };
    return (data.data ?? null) as T | null;
  } catch {
    return null;
  }
}

export async function saveNeonBankAccount(data: unknown): Promise<boolean> {
  if (!getSessionToken()) return false;
  try {
    const res = await fetch('/api/bank', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: authHeaders(),
      body: JSON.stringify({ data }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function checkNeonHealth(): Promise<{ ok: boolean; database: string }> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (!res.ok) return { ok: false, database: 'unreachable' };
    const data = (await res.json()) as { ok?: boolean; database?: string };
    return { ok: Boolean(data.ok), database: String(data.database || 'unknown') };
  } catch {
    return { ok: false, database: 'unreachable' };
  }
}
