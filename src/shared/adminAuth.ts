export const ADMIN_PIN_LENGTH = 6;
export const ADMIN_VERIFICATION_PIN = '040749';
export const ADMIN_MAX_FAILED_ATTEMPTS = 3;
export const ADMIN_LOCKOUT_MS = 60_000;
export const ADMIN_SESSION_STORAGE_KEY = 'sunnyvale_admin_session_v1';
export const ADMIN_TOKEN_STORAGE_KEY = 'sunnyvale_admin_token_v1';
export const ADMIN_AUTH_FLAG_KEY = 'isAdminAuthenticated';
export const ADMIN_LOCKOUT_STORAGE_KEY = 'sunnyvale_admin_lockout_v1';

export interface AdminSessionMeta {
  isAdminAuthenticated: boolean;
  role?: 'admin' | 'player';
  adminEmail: string | null;
  sessionExpiry: number | null;
}

export interface AdminLockoutState {
  failedAttempts: number;
  lockedUntilMs: number;
}

export const EMPTY_ADMIN_SESSION: AdminSessionMeta = {
  isAdminAuthenticated: false,
  role: 'player',
  adminEmail: null,
  sessionExpiry: null,
};

export function normalizeAdminEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidAdminEmail(raw: string): boolean {
  const email = normalizeAdminEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

export function normalizeThaiDigits(raw: string): string {
  return String(raw ?? '').replace(/[\u0E50-\u0E59]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x0e50)
  );
}

export function normalizeAdminPin(raw: string): string {
  return normalizeThaiDigits(raw).replace(/\D/g, '');
}

export function sanitizeAdminPin(raw: string): string {
  return normalizeThaiDigits(raw).replace(/\D/g, '').slice(0, ADMIN_PIN_LENGTH);
}

export function isValidAdminPin(raw: string): boolean {
  return /^\d{6}$/.test(normalizeAdminPin(raw));
}

export function verifyAdminPinExact(
  raw: string,
  expected: string = ADMIN_VERIFICATION_PIN
): boolean {
  const normalizedInput = normalizeAdminPin(raw);
  return (
    normalizedInput.length === ADMIN_PIN_LENGTH &&
    /^\d{6}$/.test(normalizedInput) &&
    normalizedInput === expected
  );
}

export function getLockoutRemainingSec(lockedUntilMs: number, nowMs: number = Date.now()): number {
  if (!Number.isFinite(lockedUntilMs) || lockedUntilMs <= nowMs) return 0;
  return Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
}

export function applyFailedAttempt(
  prev: AdminLockoutState,
  nowMs: number = Date.now()
): AdminLockoutState {
  if (prev.lockedUntilMs > nowMs) {
    return prev;
  }
  const baseFailures = prev.lockedUntilMs > 0 && prev.lockedUntilMs <= nowMs ? 0 : prev.failedAttempts;
  const nextFailures = baseFailures + 1;
  if (nextFailures >= ADMIN_MAX_FAILED_ATTEMPTS) {
    return {
      failedAttempts: nextFailures,
      lockedUntilMs: nowMs + ADMIN_LOCKOUT_MS,
    };
  }
  return {
    failedAttempts: nextFailures,
    lockedUntilMs: 0,
  };
}

export function isAdminSessionValid(
  meta: AdminSessionMeta | null | undefined,
  nowMs: number = Date.now()
): meta is { isAdminAuthenticated: true; role?: 'admin'; adminEmail: string; sessionExpiry: number | null } {
  if (!meta) return false;
  const expiryValid =
    meta.sessionExpiry === null ||
    (typeof meta.sessionExpiry === 'number' && Number.isFinite(meta.sessionExpiry) && meta.sessionExpiry > nowMs);
  return (
    meta.isAdminAuthenticated === true &&
    meta.role !== 'player' &&
    typeof meta.adminEmail === 'string' &&
    meta.adminEmail.length > 0 &&
    expiryValid
  );
}

function readAdminStorageItem(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromLocal = window.localStorage.getItem(key);
    if (fromLocal !== null) return fromLocal;
    const fromSession = window.sessionStorage.getItem(key);
    if (fromSession !== null) {
      window.localStorage.setItem(key, fromSession);
      return fromSession;
    }
    return null;
  } catch {
    return null;
  }
}

function removeAdminStorageItem(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function loadAdminSessionMeta(nowMs: number = Date.now()): AdminSessionMeta {
  if (typeof window === 'undefined') return { ...EMPTY_ADMIN_SESSION };
  try {
    const raw = readAdminStorageItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return { ...EMPTY_ADMIN_SESSION };
    const parsed = JSON.parse(raw) as Partial<AdminSessionMeta>;
    const candidate: AdminSessionMeta = {
      isAdminAuthenticated: Boolean(parsed.isAdminAuthenticated),
      role: parsed.role === 'player' ? 'player' : parsed.isAdminAuthenticated ? 'admin' : 'player',
      adminEmail: typeof parsed.adminEmail === 'string' ? parsed.adminEmail : null,
      sessionExpiry: typeof parsed.sessionExpiry === 'number' ? parsed.sessionExpiry : null,
    };
    if (!isAdminSessionValid(candidate, nowMs)) {
      clearAdminSessionMeta();
      return { ...EMPTY_ADMIN_SESSION };
    }
    return {
      ...candidate,
      role: 'admin',
    };
  } catch {
    return { ...EMPTY_ADMIN_SESSION };
  }
}

export function saveAdminSessionMeta(meta: AdminSessionMeta): void {
  if (typeof window === 'undefined') return;
  try {
    if (!isAdminSessionValid(meta)) {
      clearAdminSessionMeta();
      return;
    }
    const serialized = JSON.stringify({
      isAdminAuthenticated: true,
      role: 'admin',
      adminEmail: meta.adminEmail,
      sessionExpiry: meta.sessionExpiry,
    });
    window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, serialized);
    window.localStorage.setItem(ADMIN_AUTH_FLAG_KEY, 'true');
  } catch {
    // ignore storage errors
  }
}

export function clearAdminSessionMeta(): void {
  if (typeof window === 'undefined') return;
  removeAdminStorageItem(ADMIN_SESSION_STORAGE_KEY);
  removeAdminStorageItem(ADMIN_TOKEN_STORAGE_KEY);
  removeAdminStorageItem(ADMIN_AUTH_FLAG_KEY);
}

export function clearStaleAdminPinCache(): void {
  if (typeof window === 'undefined') return;
  const keepKeys = new Set([
    ADMIN_SESSION_STORAGE_KEY,
    ADMIN_TOKEN_STORAGE_KEY,
    ADMIN_AUTH_FLAG_KEY,
    ADMIN_LOCKOUT_STORAGE_KEY,
    ADMIN_PANEL_STATE_KEY,
    ADMIN_LOCAL_AUDIT_KEY,
  ]);
  const stalePattern = /admin.*(pin|otp|2fa|passcode|verify)|(pin|otp|2fa|passcode).*admin/i;
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (!key || keepKeys.has(key)) continue;
        if (stalePattern.test(key)) {
          toRemove.push(key);
        }
      }
      for (const key of toRemove) {
        store.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  }
}

export function loadAdminTokenFromSession(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const meta = loadAdminSessionMeta();
    if (!isAdminSessionValid(meta)) {
      removeAdminStorageItem(ADMIN_TOKEN_STORAGE_KEY);
      return null;
    }
    const token = readAdminStorageItem(ADMIN_TOKEN_STORAGE_KEY);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

export function saveAdminTokenToSession(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!token || !token.trim()) {
      removeAdminStorageItem(ADMIN_TOKEN_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token.trim());
  } catch {
    // ignore storage errors
  }
}

export function clearAdminTokenFromSession(): void {
  if (typeof window === 'undefined') return;
  removeAdminStorageItem(ADMIN_TOKEN_STORAGE_KEY);
}

export function loadAdminLockout(nowMs: number = Date.now()): AdminLockoutState {
  if (typeof window === 'undefined') return { failedAttempts: 0, lockedUntilMs: 0 };
  try {
    const raw = window.sessionStorage.getItem(ADMIN_LOCKOUT_STORAGE_KEY);
    if (!raw) return { failedAttempts: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<AdminLockoutState>;
    const lockedUntilMs = typeof parsed.lockedUntilMs === 'number' ? parsed.lockedUntilMs : 0;
    const failedAttempts = typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0;
    if (lockedUntilMs > 0 && lockedUntilMs <= nowMs) {
      window.sessionStorage.removeItem(ADMIN_LOCKOUT_STORAGE_KEY);
      return { failedAttempts: 0, lockedUntilMs: 0 };
    }
    return { failedAttempts: Math.max(0, failedAttempts), lockedUntilMs };
  } catch {
    return { failedAttempts: 0, lockedUntilMs: 0 };
  }
}

export function saveAdminLockout(state: AdminLockoutState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.failedAttempts <= 0 && state.lockedUntilMs <= 0) {
      window.sessionStorage.removeItem(ADMIN_LOCKOUT_STORAGE_KEY);
      return;
    }
    window.sessionStorage.setItem(ADMIN_LOCKOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

// ---------- Admin Panel UI Persistence (survives refresh inside Admin Panel) ----------

export const ADMIN_PANEL_STATE_KEY = 'sunnyvale_admin_panel_state_v1';
export const ADMIN_LOCAL_AUDIT_KEY = 'sunnyvale_admin_local_audit_v1';
export const MAX_LOCAL_AUDIT_LOGS = 120;

export interface AdminPanelPersistedState {
  open: boolean;
  tab: string;
}

export function loadAdminPanelState(): AdminPanelPersistedState {
  if (typeof window === 'undefined') return { open: false, tab: 'players' };
  try {
    const raw = readAdminStorageItem(ADMIN_PANEL_STATE_KEY);
    if (!raw) return { open: false, tab: 'players' };
    const parsed = JSON.parse(raw) as Partial<AdminPanelPersistedState>;
    const validTabs = ['players', 'spawner', 'economy', 'events', 'world', 'social', 'studio', 'audit'];
    return {
      open: Boolean(parsed.open),
      tab: typeof parsed.tab === 'string' && validTabs.includes(parsed.tab) ? parsed.tab : 'players',
    };
  } catch {
    return { open: false, tab: 'players' };
  }
}

export function saveAdminPanelState(state: AdminPanelPersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ADMIN_PANEL_STATE_KEY,
      JSON.stringify({
        open: Boolean(state.open),
        tab: state.tab || 'players',
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearAdminPanelState(): void {
  if (typeof window === 'undefined') return;
  removeAdminStorageItem(ADMIN_PANEL_STATE_KEY);
}

export interface LocalAdminAuditEntry {
  id: string;
  actorUsername: string;
  action: string;
  target?: string;
  detail?: string;
  createdAtMs: number;
}

export function loadLocalAdminAuditLogs(): LocalAdminAuditEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ADMIN_LOCAL_AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (e): e is LocalAdminAuditEntry =>
          Boolean(e) &&
          typeof e.id === 'string' &&
          typeof e.action === 'string' &&
          typeof e.createdAtMs === 'number'
      )
      .slice(0, MAX_LOCAL_AUDIT_LOGS);
  } catch {
    return [];
  }
}

export function appendLocalAdminAuditLog(entry: {
  actorUsername: string;
  action: string;
  target?: string;
  detail?: string;
  createdAtMs?: number;
}): LocalAdminAuditEntry {
  const created: LocalAdminAuditEntry = {
    id: `loc_aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    actorUsername: entry.actorUsername || 'admin',
    action: entry.action,
    target: entry.target,
    detail: entry.detail,
    createdAtMs: entry.createdAtMs ?? Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      const next = [created, ...loadLocalAdminAuditLogs()].slice(0, MAX_LOCAL_AUDIT_LOGS);
      window.localStorage.setItem(ADMIN_LOCAL_AUDIT_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return created;
}

// ---------- Ban / Suspension Duration Helpers ----------

export type BanDurationKey = '1h' | '24h' | '7d' | 'permanent';

export interface BanInfo {
  isBanned: boolean;
  banReason: string;
  banExpiresAt: number | null; // null = permanent
}

export const BAN_DURATION_MS: Record<Exclude<BanDurationKey, 'permanent'>, number> = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

export function computeBanExpiresAt(
  duration: BanDurationKey,
  nowMs: number = Date.now()
): number | null {
  if (duration === 'permanent') return null;
  const delta = BAN_DURATION_MS[duration];
  return Number.isFinite(delta) ? nowMs + delta : null;
}

export function isBanActive(
  banned: boolean | undefined,
  banExpiresAt: number | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!banned) return false;
  if (typeof banExpiresAt === 'number' && Number.isFinite(banExpiresAt) && banExpiresAt > 0) {
    return banExpiresAt > nowMs;
  }
  return true;
}

export function formatBanRemaining(
  banExpiresAt: number | null | undefined,
  nowMs: number = Date.now(),
  lang: 'th' | 'en' = 'th'
): string {
  const en = lang === 'en';
  if (banExpiresAt === null || banExpiresAt === undefined || !Number.isFinite(banExpiresAt) || banExpiresAt <= 0) {
    return en ? 'Permanent' : 'ถาวร';
  }
  const diffMs = banExpiresAt - nowMs;
  if (diffMs <= 0) {
    return en ? 'Expired' : 'หมดอายุแล้ว';
  }
  const totalSec = Math.ceil(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (days > 0) {
    return en ? `${days}d ${hours}h` : `${days} วัน ${hours} ชม.`;
  }
  if (hours > 0) {
    return en ? `${hours}h ${minutes}m` : `${hours} ชม. ${minutes} นาที`;
  }
  if (minutes > 0) {
    return en ? `${minutes}m ${seconds}s` : `${minutes} นาที ${seconds} วิ.`;
  }
  return en ? `${seconds}s` : `${seconds} วินาที`;
}

export function clampNonNegativeInt(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

export function applyClawbackAmount(current: number, deduct: number): number {
  const cur = clampNonNegativeInt(current);
  const sub = clampNonNegativeInt(deduct);
  return Math.max(0, cur - sub);
}

// ---------- Local-First Ban List Persistence (localStorage) ----------

export const ADMIN_LOCAL_BAN_LIST_KEY = 'sunnyvale_admin_ban_list_v1';

export interface LocalBanRecord {
  userId: string;
  isBanned: boolean;
  banReason: string;
  banExpiresAt: number | null;
  mutedUntilMs?: number;
  updatedAtMs: number;
}

export function loadLocalBanList(): Record<string, LocalBanRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ADMIN_LOCAL_BAN_LIST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, LocalBanRecord> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Partial<LocalBanRecord>;
      out[key] = {
        userId: typeof rec.userId === 'string' ? rec.userId : key,
        isBanned: Boolean(rec.isBanned),
        banReason: typeof rec.banReason === 'string' ? rec.banReason : '',
        banExpiresAt: typeof rec.banExpiresAt === 'number' ? rec.banExpiresAt : null,
        mutedUntilMs: typeof rec.mutedUntilMs === 'number' ? rec.mutedUntilMs : 0,
        updatedAtMs: typeof rec.updatedAtMs === 'number' ? rec.updatedAtMs : Date.now(),
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalBanList(map: Record<string, LocalBanRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_LOCAL_BAN_LIST_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function setLocalPlayerBan(
  userId: string,
  patch: Partial<Omit<LocalBanRecord, 'userId' | 'updatedAtMs'>>
): Record<string, LocalBanRecord> {
  const current = loadLocalBanList();
  const prev = current[userId];
  const next: LocalBanRecord = {
    userId,
    isBanned: patch.isBanned !== undefined ? Boolean(patch.isBanned) : Boolean(prev?.isBanned),
    banReason: patch.banReason !== undefined ? String(patch.banReason) : prev?.banReason || '',
    banExpiresAt: patch.banExpiresAt !== undefined ? patch.banExpiresAt : (prev?.banExpiresAt ?? null),
    mutedUntilMs: patch.mutedUntilMs !== undefined ? patch.mutedUntilMs : (prev?.mutedUntilMs ?? 0),
    updatedAtMs: Date.now(),
  };
  const updated = { ...current, [userId]: next };
  saveLocalBanList(updated);
  return updated;
}

export function clearLocalPlayerBan(userId: string): Record<string, LocalBanRecord> {
  return setLocalPlayerBan(userId, { isBanned: false, banReason: '', banExpiresAt: null });
}
