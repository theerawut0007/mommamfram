import type { AdminUserRow, AuthUserProfile, MailboxMessage, MailboxReward } from '../game/api';
import { ORE_IDS, PLACEABLES } from '../game/data';
import type { MaterialId, OreId, PlaceableKind, ProductId } from '../game/types';

const VALID_ORE_SET = new Set<string>(ORE_IDS);

export const AUTH_SESSION_STORAGE_KEY = 'sunnyvale_auth_session_v1';
export const GUEST_MODE_STORAGE_KEY = 'sunnyvale_guest_mode_v1';
export const REGISTERED_PLAYERS_STORAGE_KEY = 'sunnyvale_registered_players_v1';
export const GLOBAL_ADMIN_MAILS_STORAGE_KEY = 'globalAdminMails';
export const MAILBOX_UPDATED_EVENT = 'sunnyvale:mailbox-updated';

export const playerMailboxKey = (userId: string) => `playerMailbox_${sanitizeStorageKeyId(userId)}`;
export const claimedMailIdsKey = (userId: string) => `claimedMailIds_${sanitizeStorageKeyId(userId)}`;
export const deletedGlobalMailIdsKey = (userId: string) =>
  `deletedGlobalMailIds_${sanitizeStorageKeyId(userId)}`;

export function sanitizeStorageKeyId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned || 'local_player';
}

export interface PersistedAuthSession {
  currentUser: AuthUserProfile;
  isLoggedIn: true;
  role: 'player' | 'admin';
  sessionToken: string | null;
  savedAtMs: number;
}

export interface RegisteredPlayerRecord {
  id: string;
  username: string;
  displayName: string;
  farmName: string;
  level: number;
  role: 'player' | 'admin';
  friendCode?: string;
  lastSeenMs: number;
  source: 'active' | 'local' | 'firebase' | 'server';
}

export interface GlobalAdminMail {
  id: string;
  title: string;
  message: string;
  body: string;
  fromName: string;
  rewards: MailboxReward;
  timestamp: number;
  createdAtMs: number;
}

export interface LocalMailboxClaimResult {
  ok: boolean;
  error?: string;
  rewards: MailboxReward;
  claimedCount: number;
  messages: MailboxMessage[];
  unreadCount: number;
}

function safeGetStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function emitMailboxUpdated(targetUserId: string | 'all') {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(MAILBOX_UPDATED_EVENT, {
        detail: { targetUserId, atMs: Date.now() },
      })
    );
  } catch {
    // ignore event errors
  }
}

// ---------- Persistent Auth Session (localStorage) ----------

export function loadPersistedAuthSession(): PersistedAuthSession | null {
  const storage = safeGetStorage();
  if (!storage) return null;
  const parsed = safeParseJson<Partial<PersistedAuthSession> | null>(
    storage.getItem(AUTH_SESSION_STORAGE_KEY),
    null
  );
  if (!parsed || parsed.isLoggedIn !== true || !parsed.currentUser || !parsed.currentUser.id) {
    return null;
  }
  const isAdmin =
    Boolean(parsed.currentUser.isAdmin) ||
    parsed.role === 'admin' ||
    parsed.currentUser.role === 'admin';
  const role: 'player' | 'admin' = isAdmin ? 'admin' : 'player';
  return {
    currentUser: {
      ...parsed.currentUser,
      role,
      isAdmin,
    },
    isLoggedIn: true,
    role,
    sessionToken:
      typeof parsed.sessionToken === 'string' && parsed.sessionToken.trim().length > 0
        ? parsed.sessionToken.trim()
        : null,
    savedAtMs: typeof parsed.savedAtMs === 'number' ? parsed.savedAtMs : Date.now(),
  };
}

export function savePersistedAuthSession(
  user: AuthUserProfile,
  sessionToken: string | null
): void {
  const storage = safeGetStorage();
  if (!storage) return;
  const isAdmin = Boolean(user.isAdmin) || user.role === 'admin';
  const role: 'player' | 'admin' = isAdmin ? 'admin' : 'player';
  const payload: PersistedAuthSession = {
    currentUser: { ...user, role, isAdmin },
    isLoggedIn: true,
    role,
    sessionToken:
      typeof sessionToken === 'string' && sessionToken.trim().length > 0
        ? sessionToken.trim()
        : null,
    savedAtMs: Date.now(),
  };
  try {
    storage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
  upsertRegisteredPlayer({
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    farmName: user.farmName,
    level: user.level || 1,
    role,
    friendCode: user.friendCode,
    lastSeenMs: Date.now(),
    source: 'local',
  });
}

export function clearPersistedAuthSession(): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadPersistedGuestMode(): boolean {
  const storage = safeGetStorage();
  if (!storage) return false;
  try {
    return storage.getItem(GUEST_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function savePersistedGuestMode(enabled: boolean): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    if (enabled) {
      storage.setItem(GUEST_MODE_STORAGE_KEY, '1');
    } else {
      storage.removeItem(GUEST_MODE_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

// ---------- Registered Players Directory (localStorage) ----------

export function loadLocalRegisteredPlayersRaw(): RegisteredPlayerRecord[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  const parsed = safeParseJson<unknown>(storage.getItem(REGISTERED_PLAYERS_STORAGE_KEY), []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (item): item is RegisteredPlayerRecord =>
      Boolean(item) && typeof item === 'object' && typeof (item as RegisteredPlayerRecord).id === 'string'
  );
}

export function upsertRegisteredPlayer(record: RegisteredPlayerRecord): void {
  const storage = safeGetStorage();
  if (!storage || !record.id) return;
  const list = loadLocalRegisteredPlayersRaw();
  const idx = list.findIndex((p) => p.id === record.id);
  const clean: RegisteredPlayerRecord = {
    id: record.id,
    username: record.username || record.id,
    displayName: record.displayName || record.username || 'ชาวสวน',
    farmName: record.farmName || 'ฟาร์มสุขใจ',
    level: Math.max(1, Math.round(record.level || 1)),
    role: record.role === 'admin' ? 'admin' : 'player',
    friendCode: record.friendCode,
    lastSeenMs: record.lastSeenMs || Date.now(),
    source: record.source,
  };
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      ...clean,
      level: Math.max(clean.level, list[idx].level || 1),
    };
  } else {
    list.push(clean);
  }
  try {
    const sliced = list.slice(-200);
    storage.setItem(REGISTERED_PLAYERS_STORAGE_KEY, JSON.stringify(sliced));
    // Mirror into shared registeredUsers key for direct chat & trade feed payouts
    const existingUsersRaw = safeParseJson<unknown>(storage.getItem('registeredUsers'), []);
    const usersList = Array.isArray(existingUsersRaw) ? [...existingUsersRaw] : [];
    const uIdx = usersList.findIndex(
      (u) => u && typeof u === 'object' && (u as { id?: string }).id === clean.id
    );
    if (uIdx >= 0) {
      const prev = usersList[uIdx] as Record<string, unknown>;
      usersList[uIdx] = {
        ...prev,
        ...clean,
        level: Math.max(clean.level, Number(prev.level || 1)),
        earnedCoins: typeof prev.earnedCoins === 'number' ? prev.earnedCoins : 0,
      };
    } else {
      usersList.push({ ...clean, earnedCoins: 0 });
    }
    storage.setItem('registeredUsers', JSON.stringify(usersList.slice(-200)));
  } catch {
    // ignore storage errors
  }
}

export function getAllTargetPlayers(opts: {
  activePlayer?: {
    id: string;
    username: string;
    displayName: string;
    farmName: string;
    level: number;
    role: 'player' | 'admin';
    friendCode?: string;
  } | null;
  serverUsers?: AdminUserRow[];
}): RegisteredPlayerRecord[] {
  const map = new Map<string, RegisteredPlayerRecord>();

  for (const local of loadLocalRegisteredPlayersRaw()) {
    map.set(local.id, { ...local });
  }

  for (const su of opts.serverUsers || []) {
    const prev = map.get(su.id);
    map.set(su.id, {
      id: su.id,
      username: su.username,
      displayName: su.displayName,
      farmName: su.farmName,
      level: Math.max(1, Math.round(su.level || prev?.level || 1)),
      role: su.role === 'admin' ? 'admin' : 'player',
      friendCode: su.friendCode,
      lastSeenMs: Math.max(su.lastSeenMs || 0, prev?.lastSeenMs || 0),
      source: 'server',
    });
  }

  const active = opts.activePlayer;
  if (active && active.id) {
    const prev = map.get(active.id);
    map.set(active.id, {
      id: active.id,
      username: active.username || prev?.username || 'player',
      displayName: active.displayName || prev?.displayName || 'ชาวสวน',
      farmName: active.farmName || prev?.farmName || 'ฟาร์มสุขใจ',
      level: Math.max(1, Math.round(active.level || prev?.level || 1)),
      role: active.role === 'admin' ? 'admin' : prev?.role || 'player',
      friendCode: active.friendCode || prev?.friendCode,
      lastSeenMs: Date.now(),
      source: 'active',
    });
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.source === 'active' && b.source !== 'active') return -1;
    if (b.source === 'active' && a.source !== 'active') return 1;
    return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
  });
}

// ---------- Rewards Sanitization & Merging ----------

export function sanitizeRewards(raw: MailboxReward): MailboxReward {
  const out: MailboxReward = {};
  if (typeof raw.coins === 'number' && Number.isFinite(raw.coins) && raw.coins > 0) {
    out.coins = Math.round(raw.coins);
  }
  if (typeof raw.diamonds === 'number' && Number.isFinite(raw.diamonds) && raw.diamonds > 0) {
    out.diamonds = Math.round(raw.diamonds);
  }
  if (typeof raw.exp === 'number' && Number.isFinite(raw.exp) && raw.exp > 0) {
    out.exp = Math.round(raw.exp);
  }
  if (typeof raw.level === 'number' && Number.isFinite(raw.level) && raw.level > 0) {
    out.level = Math.round(raw.level);
  }
  if (typeof raw.lures === 'number' && Number.isFinite(raw.lures) && raw.lures > 0) {
    out.lures = Math.round(raw.lures);
  }
  if (raw.products) {
    const clean: Partial<Record<ProductId, number>> = {};
    for (const [k, v] of Object.entries(raw.products)) {
      const n = Math.round(Number(v) || 0);
      if (n > 0) clean[k as ProductId] = n;
    }
    if (Object.keys(clean).length > 0) out.products = clean;
  }
  if (raw.materials) {
    const clean: Partial<Record<MaterialId, number>> = {};
    for (const [k, v] of Object.entries(raw.materials)) {
      const n = Math.round(Number(v) || 0);
      if (n > 0) clean[k as MaterialId] = n;
    }
    if (Object.keys(clean).length > 0) out.materials = clean;
  }
  if (raw.ores) {
    const clean: Partial<Record<OreId, number>> = {};
    for (const [k, v] of Object.entries(raw.ores)) {
      const n = Math.round(Number(v) || 0);
      if (n > 0 && VALID_ORE_SET.has(k)) clean[k as OreId] = n;
    }
    if (Object.keys(clean).length > 0) out.ores = clean;
  }
  if (raw.placeables) {
    const clean: Partial<Record<PlaceableKind, number>> = {};
    for (const [k, v] of Object.entries(raw.placeables)) {
      const n = Math.round(Number(v) || 0);
      if (n > 0 && k in PLACEABLES) clean[k as PlaceableKind] = n;
    }
    if (Object.keys(clean).length > 0) out.placeables = clean;
  }
  return out;
}

export function hasAnyReward(rewards: MailboxReward): boolean {
  const clean = sanitizeRewards(rewards);
  return Boolean(
    clean.coins ||
      clean.diamonds ||
      clean.exp ||
      clean.level ||
      clean.lures ||
      clean.products ||
      clean.materials ||
      clean.ores ||
      clean.placeables
  );
}

export function mergeMailboxRewards(list: MailboxReward[]): MailboxReward {
  const merged: MailboxReward = {};
  for (const r of list) {
    if (r.coins && r.coins > 0) merged.coins = (merged.coins || 0) + Math.round(r.coins);
    if (r.diamonds && r.diamonds > 0) {
      merged.diamonds = (merged.diamonds || 0) + Math.round(r.diamonds);
    }
    if (r.exp && r.exp > 0) merged.exp = (merged.exp || 0) + Math.round(r.exp);
    if (r.level && r.level > (merged.level || 0)) merged.level = Math.round(r.level);
    if (r.lures && r.lures > 0) merged.lures = (merged.lures || 0) + Math.round(r.lures);
    if (r.products) {
      merged.products = merged.products || {};
      for (const [k, v] of Object.entries(r.products)) {
        const n = Math.round(Number(v) || 0);
        if (n > 0) merged.products[k as ProductId] = (merged.products[k as ProductId] || 0) + n;
      }
    }
    if (r.materials) {
      merged.materials = merged.materials || {};
      for (const [k, v] of Object.entries(r.materials)) {
        const n = Math.round(Number(v) || 0);
        if (n > 0) merged.materials[k as MaterialId] = (merged.materials[k as MaterialId] || 0) + n;
      }
    }
    if (r.ores) {
      merged.ores = merged.ores || {};
      for (const [k, v] of Object.entries(r.ores)) {
        const n = Math.round(Number(v) || 0);
        if (n > 0) merged.ores[k as OreId] = (merged.ores[k as OreId] || 0) + n;
      }
    }
    if (r.placeables) {
      merged.placeables = merged.placeables || {};
      for (const [k, v] of Object.entries(r.placeables)) {
        const n = Math.round(Number(v) || 0);
        if (n > 0) {
          merged.placeables[k as PlaceableKind] = (merged.placeables[k as PlaceableKind] || 0) + n;
        }
      }
    }
  }
  return merged;
}

// ---------- Personal & Global Admin Mail Storage ----------

function makeMailId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function loadPersonalMailbox(userId: string): MailboxMessage[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  const parsed = safeParseJson<unknown>(storage.getItem(playerMailboxKey(userId)), []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (m): m is MailboxMessage =>
        Boolean(m) && typeof m === 'object' && typeof (m as MailboxMessage).id === 'string'
    )
    .map((m) => ({
      ...m,
      rewards: sanitizeRewards(m.rewards || {}),
    }));
}

function savePersonalMailbox(userId: string, list: MailboxMessage[]): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(playerMailboxKey(userId), JSON.stringify(list.slice(-150)));
  } catch {
    // ignore storage errors
  }
}

export function loadGlobalAdminMails(): GlobalAdminMail[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  const parsed = safeParseJson<unknown>(storage.getItem(GLOBAL_ADMIN_MAILS_STORAGE_KEY), []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (m): m is GlobalAdminMail =>
        Boolean(m) && typeof m === 'object' && typeof (m as GlobalAdminMail).id === 'string'
    )
    .map((m) => ({
      ...m,
      rewards: sanitizeRewards(m.rewards || {}),
    }));
}

function saveGlobalAdminMails(list: GlobalAdminMail[]): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(GLOBAL_ADMIN_MAILS_STORAGE_KEY, JSON.stringify(list.slice(-100)));
  } catch {
    // ignore storage errors
  }
}

export function loadClaimedMailIds(userId: string): string[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  const parsed = safeParseJson<unknown>(storage.getItem(claimedMailIdsKey(userId)), []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((id): id is string => typeof id === 'string');
}

function saveClaimedMailIds(userId: string, ids: string[]): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(claimedMailIdsKey(userId), JSON.stringify(Array.from(new Set(ids)).slice(-500)));
  } catch {
    // ignore storage errors
  }
}

function loadDeletedGlobalMailIds(userId: string): string[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  const parsed = safeParseJson<unknown>(storage.getItem(deletedGlobalMailIdsKey(userId)), []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((id): id is string => typeof id === 'string');
}

function saveDeletedGlobalMailIds(userId: string, ids: string[]): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(
      deletedGlobalMailIdsKey(userId),
      JSON.stringify(Array.from(new Set(ids)).slice(-500))
    );
  } catch {
    // ignore storage errors
  }
}

export function sendLocalPersonalGift(
  targetUserId: string,
  payload: {
    id?: string;
    fromName?: string;
    title: string;
    message: string;
    rewards: MailboxReward;
  }
): { ok: boolean; mail?: MailboxMessage; error?: string } {
  const cleanRewards = sanitizeRewards(payload.rewards);
  if (!hasAnyReward(cleanRewards)) {
    return { ok: false, error: 'กรุณาเพิ่มไอเทมหรือเงินรางวัลอย่างน้อย 1 อย่าง' };
  }
  const mail: MailboxMessage = {
    id: payload.id && /^[a-zA-Z0-9_-]{4,80}$/.test(payload.id) ? payload.id : makeMailId('gift'),
    fromName: (payload.fromName || 'Admin').trim().slice(0, 60) || 'Admin',
    title: (payload.title || 'ของขวัญจากผู้ดูแลระบบ').trim().slice(0, 80) || 'ของขวัญจากผู้ดูแลระบบ',
    body: (payload.message || '').trim().slice(0, 400),
    rewards: cleanRewards,
    createdAtMs: Date.now(),
    claimedAtMs: null,
  };
  const existing = loadPersonalMailbox(targetUserId);
  savePersonalMailbox(targetUserId, [mail, ...existing]);
  emitMailboxUpdated(targetUserId);
  return { ok: true, mail };
}

export function sendLocalGlobalGift(payload: {
  id?: string;
  fromName?: string;
  title: string;
  message: string;
  rewards: MailboxReward;
}): { ok: boolean; mail?: GlobalAdminMail; error?: string } {
  const cleanRewards = sanitizeRewards(payload.rewards);
  if (!hasAnyReward(cleanRewards)) {
    return { ok: false, error: 'กรุณาเพิ่มไอเทมหรือเงินรางวัลอย่างน้อย 1 อย่าง' };
  }
  const now = Date.now();
  const mail: GlobalAdminMail = {
    id: payload.id && /^[a-zA-Z0-9_-]{4,80}$/.test(payload.id) ? payload.id : makeMailId('global'),
    fromName: (payload.fromName || 'Admin Broadcast').trim().slice(0, 60) || 'Admin Broadcast',
    title: (payload.title || 'ของขวัญทั่วเซิร์ฟเวอร์').trim().slice(0, 80) || 'ของขวัญทั่วเซิร์ฟเวอร์',
    message: (payload.message || '').trim().slice(0, 400),
    body: (payload.message || '').trim().slice(0, 400),
    rewards: cleanRewards,
    timestamp: now,
    createdAtMs: now,
  };
  const existing = loadGlobalAdminMails();
  saveGlobalAdminMails([mail, ...existing]);
  emitMailboxUpdated('all');
  return { ok: true, mail };
}

export function getMergedLocalMailbox(userId: string): {
  messages: MailboxMessage[];
  unreadCount: number;
} {
  const claimedSet = new Set(loadClaimedMailIds(userId));
  const deletedGlobalSet = new Set(loadDeletedGlobalMailIds(userId));
  const personal = loadPersonalMailbox(userId).map((m) => ({
    ...m,
    claimedAtMs: m.claimedAtMs ?? (claimedSet.has(m.id) ? m.createdAtMs || Date.now() : null),
  }));
  const seenIds = new Set(personal.map((m) => m.id));
  const globals: MailboxMessage[] = [];
  for (const g of loadGlobalAdminMails()) {
    if (seenIds.has(g.id) || deletedGlobalSet.has(g.id)) continue;
    globals.push({
      id: g.id,
      fromName: g.fromName || 'Admin Broadcast',
      title: g.title,
      body: g.message || g.body || '',
      rewards: g.rewards || {},
      createdAtMs: g.createdAtMs || g.timestamp || Date.now(),
      claimedAtMs: claimedSet.has(g.id) ? g.createdAtMs || Date.now() : null,
    });
  }
  const merged = [...personal, ...globals].sort((a, b) => b.createdAtMs - a.createdAtMs);
  const unreadCount = merged.filter((m) => m.claimedAtMs === null).length;
  return { messages: merged, unreadCount };
}

export function getLocalUnreadMailboxCount(userId: string): number {
  return getMergedLocalMailbox(userId).unreadCount;
}

export function claimLocalMailboxMessage(userId: string, msgId: string): LocalMailboxClaimResult {
  const before = getMergedLocalMailbox(userId);
  const target = before.messages.find((m) => m.id === msgId);
  if (!target) {
    return {
      ok: false,
      error: 'ไม่พบข้อความนี้ในกล่องจดหมาย',
      rewards: {},
      claimedCount: 0,
      ...before,
    };
  }
  const claimedIds = loadClaimedMailIds(userId);
  if (target.claimedAtMs !== null || claimedIds.includes(msgId)) {
    return {
      ok: false,
      error: 'รับของรางวัลฉบับนี้ไปแล้ว',
      rewards: {},
      claimedCount: 0,
      ...before,
    };
  }
  const now = Date.now();
  saveClaimedMailIds(userId, [...claimedIds, msgId]);
  const personal = loadPersonalMailbox(userId);
  const idx = personal.findIndex((m) => m.id === msgId);
  if (idx >= 0) {
    personal[idx] = { ...personal[idx], claimedAtMs: now };
    savePersonalMailbox(userId, personal);
  }
  const after = getMergedLocalMailbox(userId);
  emitMailboxUpdated(userId);
  return {
    ok: true,
    rewards: sanitizeRewards(target.rewards),
    claimedCount: 1,
    ...after,
  };
}

export function claimAllLocalMailboxMessages(userId: string): LocalMailboxClaimResult {
  const before = getMergedLocalMailbox(userId);
  const unclaimed = before.messages.filter((m) => m.claimedAtMs === null);
  if (unclaimed.length === 0) {
    return {
      ok: false,
      error: 'ไม่มีของขวัญค้างรับ',
      rewards: {},
      claimedCount: 0,
      ...before,
    };
  }
  const now = Date.now();
  const claimedSet = new Set(loadClaimedMailIds(userId));
  const unclaimedIds = new Set<string>();
  const rewardsList: MailboxReward[] = [];
  for (const m of unclaimed) {
    claimedSet.add(m.id);
    unclaimedIds.add(m.id);
    rewardsList.push(sanitizeRewards(m.rewards));
  }
  saveClaimedMailIds(userId, Array.from(claimedSet));
  const personal = loadPersonalMailbox(userId).map((m) =>
    unclaimedIds.has(m.id) ? { ...m, claimedAtMs: now } : m
  );
  savePersonalMailbox(userId, personal);
  const after = getMergedLocalMailbox(userId);
  emitMailboxUpdated(userId);
  return {
    ok: true,
    rewards: mergeMailboxRewards(rewardsList),
    claimedCount: unclaimed.length,
    ...after,
  };
}

export function deleteLocalMailboxMessage(
  userId: string,
  msgId: string
): { ok: boolean; error?: string; messages: MailboxMessage[]; unreadCount: number } {
  const before = getMergedLocalMailbox(userId);
  const target = before.messages.find((m) => m.id === msgId);
  if (!target) {
    return { ok: false, error: 'ไม่พบข้อความนี้', ...before };
  }
  if (target.claimedAtMs === null) {
    return { ok: false, error: 'กรุณารับของรางวัลก่อนลบข้อความ', ...before };
  }
  const personal = loadPersonalMailbox(userId);
  if (personal.some((m) => m.id === msgId)) {
    savePersonalMailbox(
      userId,
      personal.filter((m) => m.id !== msgId)
    );
  } else {
    const deleted = loadDeletedGlobalMailIds(userId);
    saveDeletedGlobalMailIds(userId, [...deleted, msgId]);
  }
  const after = getMergedLocalMailbox(userId);
  emitMailboxUpdated(userId);
  return { ok: true, ...after };
}

export function resolveActiveMailboxUserId(opts: {
  authUserId?: string | null;
  firebaseUid?: string | null;
  adminEmail?: string | null;
}): string {
  if (opts.authUserId && opts.authUserId.trim()) return opts.authUserId.trim();
  if (opts.firebaseUid && opts.firebaseUid.trim()) return opts.firebaseUid.trim();
  if (opts.adminEmail && opts.adminEmail.trim()) {
    return `admin_${sanitizeStorageKeyId(opts.adminEmail.toLowerCase())}`;
  }
  return 'local_player';
}
