/**
 * Lightweight browser-safe bridge syncing all shared client stores with
 * the Express + Neon PostgreSQL backend (/api/store/:key and /api/bank).
 * Purely no-ops inside Node.js unit tests where window/fetch/session are absent.
 */

const STORE_STORAGE_KEYS = {
  globalEconomy: 'farmGame_globalEconomy',
  liveEvents: 'farmGame_liveEvents_v1',
  studioAssets: 'sunnyvale_studio_assets_v1',
  studioPlacements: 'sunnyvale_studio_placements_v1',
  globalSocialFeed: 'farmGame_globalSocialFeed',
} as const;

const BANK_STORAGE_KEY = 'farmGame_globalBank_v1';

const ADMIN_WRITE_KEYS = new Set<NeonBridgeStoreKey>([
  'globalEconomy',
  'liveEvents',
  'studioAssets',
]);

export type NeonBridgeStoreKey = keyof typeof STORE_STORAGE_KEYS;

type TokenProvider = () => { sessionToken: string | null; adminToken: string | null };

let tokenProvider: TokenProvider | null = null;
let hydratingDepth = 0;
const storeTimers = new Map<string, ReturnType<typeof setTimeout>>();
let bankTimer: ReturnType<typeof setTimeout> | null = null;

export function registerNeonBridgeTokens(provider: TokenProvider): void {
  tokenProvider = provider;
}

function getTokens(): { sessionToken: string | null; adminToken: string | null } {
  if (tokenProvider) return tokenProvider();
  return { sessionToken: null, adminToken: null };
}

function buildHeaders(includeAdmin: boolean): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const { sessionToken, adminToken } = getTokens();
  if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  if (includeAdmin && adminToken) headers['X-Admin-Token'] = adminToken;
  return headers;
}

export function isHydratingFromNeon(): boolean {
  return hydratingDepth > 0;
}

export function scheduleNeonStorePush(key: NeonBridgeStoreKey, value: unknown): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  if (hydratingDepth > 0) return;

  const { sessionToken, adminToken } = getTokens();
  // Admin-only keys should only push when an admin token is active; player keys require a session token.
  if (ADMIN_WRITE_KEYS.has(key)) {
    if (!adminToken) return;
  } else if (!sessionToken && !adminToken) {
    return;
  }

  const prev = storeTimers.get(key);
  if (prev) clearTimeout(prev);

  const timer = setTimeout(() => {
    storeTimers.delete(key);
    fetch(`/api/store/${encodeURIComponent(key)}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: buildHeaders(true),
      body: JSON.stringify({ value }),
    }).catch(() => {
      // ignore transient network errors; next mutation will re-sync
    });
  }, 350);
  storeTimers.set(key, timer);
}

export function scheduleNeonBankPush(account: unknown): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  if (hydratingDepth > 0) return;

  const { sessionToken } = getTokens();
  if (!sessionToken) return;

  if (bankTimer) clearTimeout(bankTimer);
  bankTimer = setTimeout(() => {
    bankTimer = null;
    fetch('/api/bank', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: buildHeaders(false),
      body: JSON.stringify({ data: account }),
    }).catch(() => {
      // ignore transient network errors
    });
  }, 350);
}

function dispatchSafe(eventName: string, key?: string) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(eventName));
    if (key) {
      window.dispatchEvent(new CustomEvent(eventName, { detail: { key } }));
    }
  } catch {
    // ignore
  }
}

export async function hydrateAllSharedStoresFromNeon(userId?: string | null): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;

  const keys = Object.keys(STORE_STORAGE_KEYS) as NeonBridgeStoreKey[];
  hydratingDepth += 1;
  try {
    const results = await Promise.allSettled(
      keys.map(async (k) => {
        const res = await fetch(`/api/store/${encodeURIComponent(k)}`, {
          method: 'GET',
          credentials: 'same-origin',
          headers: buildHeaders(false),
        });
        if (!res.ok) return null;
        const json = (await res.json()) as { value?: unknown };
        return { key: k, value: json.value ?? null };
      })
    );

    const ls = window.localStorage;
    for (const r of results) {
      if (r.status !== 'fulfilled' || !r.value || r.value.value === null) continue;
      const { key, value } = r.value;
      try {
        ls.setItem(STORE_STORAGE_KEYS[key], JSON.stringify(value));
      } catch {
        // ignore quota errors
      }
      if (key === 'globalEconomy') dispatchSafe('sunnyvale:economy-updated');
      if (key === 'liveEvents') dispatchSafe('sunnyvale:live-events-updated');
      if (key === 'studioAssets') dispatchSafe('sunnyvale:studio-assets-updated');
      if (key === 'globalSocialFeed') dispatchSafe('sunnyvale:global-feed-updated');
    }

    // Hydrate player's bank account from Neon when authenticated
    const { sessionToken } = getTokens();
    if (sessionToken && userId) {
      const bankRes = await fetch('/api/bank', {
        method: 'GET',
        credentials: 'same-origin',
        headers: buildHeaders(false),
      });
      if (bankRes.ok) {
        const json = (await bankRes.json()) as { data?: unknown };
        if (json.data && typeof json.data === 'object') {
          try {
            const raw = ls.getItem(BANK_STORAGE_KEY);
            const parsed = raw ? (JSON.parse(raw) as { version?: number; accounts?: Record<string, unknown> }) : {};
            const accounts = parsed && typeof parsed.accounts === 'object' && parsed.accounts ? parsed.accounts : {};
            accounts[userId] = json.data;
            ls.setItem(BANK_STORAGE_KEY, JSON.stringify({ version: 1, accounts }));
            dispatchSafe('sunnyvale:bank-updated');
          } catch {
            // ignore
          }
        }
      }
    }
  } finally {
    hydratingDepth = Math.max(0, hydratingDepth - 1);
  }
}
