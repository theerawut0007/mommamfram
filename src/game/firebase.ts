import { isAccountBoundItem } from '../shared/mommandaySet';
import {
  AuthUserProfile,
  ChatMessage,
  FriendFarmSnapshot,
  GuestbookEntry,
  LeaderboardData,
  MarketListing,
  OnlinePlayer,
  ServerAnnouncement,
  adminDeleteChatMessage,
  adminDeleteMarketListing,
  blockUser,
  fetchFriendsOverview,
  fetchLeaderboard,
  fetchMe,
  fetchMultiplayerOverview,
  fetchMultiplayerPublicStatus,
  getAdminToken,
  getSessionToken,
  interactWithFriendFarm,
  loadFarmFromCloud,
  loginAccount,
  logoutAccount,
  postAdminAnnouncement,
  postFriendGuestbook,
  registerAccount,
  removeFriend,
  respondFriendRequest,
  saveFarmToCloud,
  searchFriends,
  sendFriendRequest,
  setSessionToken,
  unblockUser,
  updateProfile,
} from './api';
import {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
  isValidPin,
  isValidUsername,
  normalizeUsername,
} from '../firebase/config';
import {
  clearPersistedAuthSession,
  loadPersistedAuthSession,
  savePersistedAuthSession,
} from '../shared/localMailbox';
import { MaterialId, PlaceableKind, ProductId, SaveState } from './types';

export {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
  isValidPin,
  isValidUsername,
  normalizeUsername,
};

/**
 * Lightweight user shape replacing Firebase Auth's User object.
 * All authentication and data persistence now run against Neon PostgreSQL via /api/*.
 */
export interface NeonAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'let009559@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS: readonly string[] = ['let009559@gmail.com'];
const REMEMBERED_ACCOUNT_KEY = 'sunnyvale_remembered_account_v1';

// ---------- Remembered Account Helpers (Username ONLY — never stores PIN!) ----------

export interface RememberedAccount {
  username: string;
  displayName?: string;
  farmName?: string;
  rememberedAtMs: number;
}

export function loadRememberedAccount(): RememberedAccount | null {
  try {
    const raw = window.localStorage.getItem(REMEMBERED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedAccount>;
    if (!parsed || typeof parsed.username !== 'string') return null;
    const clean = normalizeUsername(parsed.username);
    if (!isValidUsername(clean)) return null;
    return {
      username: clean,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.slice(0, 40) : undefined,
      farmName: typeof parsed.farmName === 'string' ? parsed.farmName.slice(0, 50) : undefined,
      rememberedAtMs: typeof parsed.rememberedAtMs === 'number' ? parsed.rememberedAtMs : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveRememberedAccount(username: string, displayName?: string, farmName?: string): void {
  const clean = normalizeUsername(username);
  if (!isValidUsername(clean)) return;
  try {
    const payload: RememberedAccount = {
      username: clean,
      displayName: displayName ? clampStr(displayName, 40, clean) : undefined,
      farmName: farmName ? clampStr(farmName, 50, 'ฟาร์มสุขใจ') : undefined,
      rememberedAtMs: Date.now(),
    };
    window.localStorage.setItem(REMEMBERED_ACCOUNT_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function clearRememberedAccount(): void {
  try {
    window.localStorage.removeItem(REMEMBERED_ACCOUNT_KEY);
  } catch {
    // ignore
  }
}

// ---------- Structured Compatibility Error Types ----------

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{ providerId?: string | null; email?: string | null }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  console.error('Neon API Error:', operationType, path, error);
  throw error instanceof Error ? error : new Error(String(error));
}

export async function testFirebaseConnection(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------- Internal Auth / Fetch Helpers ----------

function clampStr(raw: string, maxLen: number, fallback: string): string {
  const cleaned = String(raw || '').replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function makeAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getSessionToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const adminToken = getAdminToken();
  if (adminToken) headers['X-Admin-Token'] = adminToken;
  return headers;
}

async function neonJson<T>(
  url: string,
  opts: RequestInit = {}
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const res = await fetch(url, {
      ...opts,
      credentials: 'same-origin',
      headers: {
        ...makeAuthHeaders(),
        ...((opts.headers as Record<string, string>) || {}),
      },
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = {};
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: typeof parsed.error === 'string' ? parsed.error : `เกิดข้อผิดพลาด (${res.status})`,
        status: res.status,
      };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Neon ได้', status: 0 };
  }
}

// Event bus so same-tab mutations immediately refresh subscribers
const authListeners = new Set<(user: NeonAuthUser | null) => void>();
let currentAuthUser: NeonAuthUser | null = null;
let currentProfileCache: FirebaseProfile | null = null;
const refreshBus = new EventTarget();

function emitRefresh(topic: string) {
  refreshBus.dispatchEvent(new Event(topic));
}

function emitAuth(user: NeonAuthUser | null) {
  currentAuthUser = user;
  for (const cb of authListeners) {
    try {
      cb(user);
    } catch {
      // ignore listener errors
    }
  }
}

function authProfileToFirebaseProfile(user: AuthUserProfile, farmState?: SaveState): FirebaseProfile {
  const stats = farmState?.stats;
  return {
    uid: user.id,
    email: `${user.username}@game.local`,
    authMethod: 'pin',
    username: user.username,
    displayName: user.displayName,
    farmName: user.farmName,
    friendCode: user.friendCode,
    role: user.role === 'admin' ? 'admin' : 'player',
    isAdmin: user.role === 'admin',
    createdAtMs: Date.now(),
    level: Math.max(user.level || 1, farmState?.level || 1),
    likesCount: 0,
    watersCount: 0,
    ordersCompleted: stats?.ordersCompleted || 0,
    harvests: stats?.harvests || 0,
    zonesUnlocked: (farmState?.unlockedZones || ['starter']).length,
  };
}

function authProfileToNeonUser(user: AuthUserProfile): NeonAuthUser {
  return {
    uid: user.id,
    email: `${user.username}@game.local`,
    displayName: user.displayName,
    emailVerified: true,
  };
}

function createPoller(topic: string, intervalMs: number, run: () => Promise<void> | void): () => void {
  let active = true;
  const invoke = () => {
    if (!active) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    Promise.resolve(run()).catch(() => {});
  };
  invoke();
  const timer = typeof window !== 'undefined' ? window.setInterval(invoke, intervalMs) : 0;
  const onBus = () => invoke();
  refreshBus.addEventListener(topic, onBus);
  return () => {
    active = false;
    if (timer) window.clearInterval(timer);
    refreshBus.removeEventListener(topic, onBus);
  };
}

// ---------- Types & Sanitizers ----------

export type MarketItemCategory = 'product' | 'material' | 'decor';

export interface FirebaseProfile {
  uid: string;
  email: string;
  authMethod: 'pin' | 'google';
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  role: 'player' | 'admin';
  isAdmin: boolean;
  createdAtMs: number;
  level: number;
  likesCount: number;
  watersCount: number;
  ordersCompleted: number;
  harvests: number;
  zonesUnlocked: number;
}

export interface TradeOffer {
  coins: number;
  products: Record<string, number>;
  materials: Record<string, number>;
  decor: Record<string, number>;
}

export interface TradeDoc {
  id: string;
  participants: [string, string];
  fromUid: string;
  fromUsername: string;
  fromName: string;
  toUid: string;
  toUsername: string;
  toName: string;
  fromOffer: TradeOffer;
  toOffer: TradeOffer;
  fromAccepted: boolean;
  toAccepted: boolean;
  status: 'open' | 'completed' | 'cancelled';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MarketPayoutDoc {
  listingId: string;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  itemCategory: MarketItemCategory;
  itemId: string;
  qty: number;
  amount: number;
  claimed: boolean;
  createdAtMs: number;
}

export interface ExtendedMarketListing extends MarketListing {
  itemCategory: MarketItemCategory;
  itemId: string;
}

export function emptyTradeOffer(): TradeOffer {
  return { coins: 0, products: {}, materials: {}, decor: {} };
}

// ---------- Auth Subscription & Sign-In / Registration (Neon API) ----------

export function subscribeFirebaseAuth(cb: (user: NeonAuthUser | null) => void): () => void {
  authListeners.add(cb);

  // Hydrate remembered session token against Neon backend once on subscribe
  const saved = loadPersistedAuthSession();
  if (saved?.sessionToken) {
    setSessionToken(saved.sessionToken);
    fetchMe()
      .then((res) => {
        if (res.ok && res.data?.user) {
          currentProfileCache = authProfileToFirebaseProfile(res.data.user);
          savePersistedAuthSession(res.data.user, saved.sessionToken!);
          const u = authProfileToNeonUser(res.data.user);
          currentAuthUser = u;
          cb(u);
        } else {
          currentProfileCache = null;
          currentAuthUser = null;
          cb(null);
        }
      })
      .catch(() => {
        cb(currentAuthUser);
      });
  } else {
    cb(currentAuthUser);
  }

  return () => {
    authListeners.delete(cb);
  };
}

export async function checkUsernameAvailability(rawUsername: string): Promise<boolean> {
  const clean = normalizeUsername(rawUsername);
  if (!isValidUsername(clean)) return false;
  const res = await neonJson<{ available: boolean }>(
    `/api/auth/check-username?u=${encodeURIComponent(clean)}`
  );
  return res.ok ? Boolean(res.data.available) : true;
}

export async function registerWithUsernamePin(params: {
  username: string;
  pin: string;
  displayName?: string;
  farmName?: string;
  rememberMe: boolean;
  initialFarmState: SaveState;
}): Promise<{ ok: true; user: NeonAuthUser; profile: FirebaseProfile } | { ok: false; error: string }> {
  const cleanUsername = normalizeUsername(params.username);
  const cleanPin = String(params.pin || '').trim();
  if (!isValidUsername(cleanUsername)) {
    return { ok: false, error: 'Username ต้องเป็นตัวอักษร a-z, ตัวเลข 0-9 หรือ _ ความยาว 3–16 ตัวอักษร' };
  }
  if (!isValidPin(cleanPin)) {
    return { ok: false, error: 'รหัส PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น (เช่น 123456)' };
  }

  const cleanDisplay = clampStr(params.displayName || cleanUsername, 40, cleanUsername);
  const cleanFarm = clampStr(params.farmName || `ฟาร์มของ ${cleanDisplay}`, 50, 'ฟาร์มสุขใจ');

  const res = await registerAccount({
    username: cleanUsername,
    pin: cleanPin,
    displayName: cleanDisplay,
    farmName: cleanFarm,
    initialFarmState: params.initialFarmState,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  if (params.rememberMe) {
    saveRememberedAccount(cleanUsername, res.data.user.displayName, res.data.user.farmName);
  } else {
    clearRememberedAccount();
  }

  const profile = authProfileToFirebaseProfile(res.data.user, params.initialFarmState);
  const user = authProfileToNeonUser(res.data.user);
  currentProfileCache = profile;
  emitAuth(user);
  emitRefresh('presence');
  emitRefresh('friends');
  return { ok: true, user, profile };
}

export async function loginWithUsernamePin(params: {
  username: string;
  pin: string;
  rememberMe: boolean;
  fallbackFarmState: SaveState;
}): Promise<
  | { ok: true; user: NeonAuthUser; profile: FirebaseProfile; cloudState: Partial<SaveState> | null }
  | { ok: false; error: string }
> {
  const cleanUsername = normalizeUsername(params.username);
  const cleanPin = String(params.pin || '').trim();
  if (!isValidUsername(cleanUsername)) {
    return { ok: false, error: 'Username ต้องเป็นตัวอักษร a-z, ตัวเลข 0-9 หรือ _ ความยาว 3–16 ตัวอักษร' };
  }
  if (!isValidPin(cleanPin)) {
    return { ok: false, error: 'รหัส PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น' };
  }

  const res = await loginAccount({ username: cleanUsername, pin: cleanPin });
  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  if (params.rememberMe) {
    saveRememberedAccount(res.data.user.username, res.data.user.displayName, res.data.user.farmName);
  } else {
    clearRememberedAccount();
  }

  const profile = authProfileToFirebaseProfile(res.data.user, res.data.farmState || params.fallbackFarmState);
  const user = authProfileToNeonUser(res.data.user);
  currentProfileCache = profile;
  emitAuth(user);
  emitRefresh('presence');
  emitRefresh('friends');
  emitRefresh('payouts');
  emitRefresh('trades');
  return { ok: true, user, profile, cloudState: res.data.farmState || null };
}

export async function signInWithFirebaseGoogle(): Promise<
  { ok: true; user: NeonAuthUser } | { ok: false; error: string }
> {
  return {
    ok: false,
    error: 'ระบบเปลี่ยนมาใช้ฐานข้อมูล Neon PostgreSQL แล้ว กรุณาเข้าสู่ระบบด้วย Username และรหัส PIN 6 หลัก',
  };
}

export async function signOutFirebase(): Promise<void> {
  try {
    await logoutAccount();
  } catch {
    setSessionToken(null);
    clearPersistedAuthSession();
  }
  currentProfileCache = null;
  emitAuth(null);
}

export async function checkFirebaseIsAdmin(user: NeonAuthUser | null): Promise<boolean> {
  if (!user) return false;
  return Boolean(currentProfileCache?.isAdmin || currentProfileCache?.role === 'admin');
}

// ---------- Profile & Cloud Save (Neon PostgreSQL) ----------

export async function ensureFirebaseUserProfile(
  user: NeonAuthUser,
  farmState: SaveState,
  prefs?: { username?: string; displayName?: string; farmName?: string }
): Promise<FirebaseProfile> {
  if (currentProfileCache && currentProfileCache.uid === user.uid) {
    return {
      ...currentProfileCache,
      level: Math.max(currentProfileCache.level, farmState.level || 1),
      ordersCompleted: Math.max(currentProfileCache.ordersCompleted, farmState.stats?.ordersCompleted || 0),
      harvests: Math.max(currentProfileCache.harvests, farmState.stats?.harvests || 0),
      zonesUnlocked: Math.max(currentProfileCache.zonesUnlocked, (farmState.unlockedZones || ['starter']).length),
    };
  }
  const me = await fetchMe();
  if (me.ok && me.data?.user) {
    const profile = authProfileToFirebaseProfile(me.data.user, farmState);
    currentProfileCache = profile;
    return profile;
  }
  return {
    uid: user.uid,
    email: user.email || `${prefs?.username || 'player'}@game.local`,
    authMethod: 'pin',
    username: prefs?.username || 'player',
    displayName: prefs?.displayName || user.displayName || 'ชาวสวน',
    farmName: prefs?.farmName || 'ฟาร์มสุขใจ',
    friendCode: 'SV-0000',
    role: 'player',
    isAdmin: false,
    createdAtMs: Date.now(),
    level: farmState.level || 1,
    likesCount: 0,
    watersCount: 0,
    ordersCompleted: farmState.stats?.ordersCompleted || 0,
    harvests: farmState.stats?.harvests || 0,
    zonesUnlocked: (farmState.unlockedZones || ['starter']).length,
  };
}

export async function updateFirebaseProfileMeta(
  profile: FirebaseProfile,
  displayName: string,
  farmName: string
): Promise<FirebaseProfile> {
  const nextDisplay = clampStr(displayName, 40, profile.displayName);
  const nextFarm = clampStr(farmName, 50, profile.farmName);
  const res = await updateProfile({ displayName: nextDisplay, farmName: nextFarm });
  if (res.ok && res.data?.user) {
    const next = { ...profile, displayName: res.data.user.displayName, farmName: res.data.user.farmName };
    currentProfileCache = next;
    if (loadRememberedAccount()?.username === profile.username) {
      saveRememberedAccount(profile.username, next.displayName, next.farmName);
    }
    return next;
  }
  return { ...profile, displayName: nextDisplay, farmName: nextFarm };
}

export async function saveFarmToFirebase(_profile: FirebaseProfile, state: SaveState): Promise<void> {
  if (!getSessionToken()) return;
  const res = await saveFarmToCloud(state);
  if (!res.ok) {
    throw new Error(res.error);
  }
}

export async function loadFarmFromFirebase(_uid: string): Promise<Partial<SaveState> | null> {
  if (!getSessionToken()) return null;
  const res = await loadFarmFromCloud();
  if (!res.ok || !res.data?.state) return null;
  return res.data.state;
}

export async function fetchFirebasePublicFarm(
  ownerId: string,
  _viewerUid?: string,
  _dayKey?: string
): Promise<FriendFarmSnapshot | null> {
  const res = await neonJson<{ snapshot: FriendFarmSnapshot }>(
    `/api/public/farms/${encodeURIComponent(ownerId)}`
  );
  if (!res.ok || !res.data?.snapshot) return null;
  return res.data.snapshot;
}

export async function interactFirebaseFarm(
  targetOwnerId: string,
  action: 'like' | 'water',
  _actorUid: string,
  _dayKey: string
): Promise<
  | { ok: true; coins: number; exp: number; likesCount: number; watersCount: number }
  | { ok: false; error: string }
> {
  const res = await interactWithFriendFarm(targetOwnerId, action);
  if (!res.ok) return { ok: false, error: res.error };
  return {
    ok: true,
    coins: res.data.coins,
    exp: res.data.exp,
    likesCount: res.data.likesCount,
    watersCount: res.data.watersCount,
  };
}

// ---------- Online Presence (Live Sync via Express + Neon) ----------

export async function upsertFirebasePresence(
  _profile: FirebaseProfile,
  _level: number,
  _room = 'lobby',
  _extras?: { likesCount?: number; ordersCompleted?: number; zonesUnlocked?: number }
): Promise<void> {
  // Handled automatically by authenticated WebSocket connection in server.ts
}

export async function removeFirebasePresence(_uid: string): Promise<void> {
  // Handled automatically on WebSocket disconnect
}

export interface RichOnlinePlayer extends OnlinePlayer {
  likesCount?: number;
  ordersCompleted?: number;
  zonesUnlocked?: number;
}

export function subscribeFirebasePresence(onChange: (players: RichOnlinePlayer[]) => void): () => void {
  return createPoller('presence', 12_000, async () => {
    if (!getSessionToken()) {
      onChange([]);
      return;
    }
    const res = await fetchMultiplayerOverview();
    if (res.ok && Array.isArray(res.data?.players)) {
      onChange(res.data.players as RichOnlinePlayer[]);
    }
  });
}

// ---------- Global Chat ----------

export function subscribeFirebaseChat(onChange: (messages: ChatMessage[]) => void): () => void {
  return createPoller('chat', 8_000, async () => {
    if (!getSessionToken()) {
      onChange([]);
      return;
    }
    const res = await fetchMultiplayerOverview();
    if (res.ok && Array.isArray(res.data?.chat)) {
      onChange(res.data.chat);
    }
  });
}

export async function sendFirebaseChat(_profile: FirebaseProfile, rawText: string): Promise<void> {
  const text = clampStr(rawText, 240, '');
  if (!text) return;
  const res = await neonJson<{ ok: boolean }>('/api/chat/send', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  if (res.ok) emitRefresh('chat');
}

export async function deleteFirebaseChat(msgId: string): Promise<void> {
  const res = await adminDeleteChatMessage(msgId);
  if (res.ok) emitRefresh('chat');
}

// ---------- Live Player-to-Player Trades (Neon PostgreSQL) ----------

export function subscribeFirebaseTrades(uid: string, onChange: (trades: TradeDoc[]) => void): () => void {
  if (!uid) return () => {};
  return createPoller('trades', 6_000, async () => {
    if (!getSessionToken()) {
      onChange([]);
      return;
    }
    const res = await neonJson<{ trades: TradeDoc[] }>('/api/trades');
    if (res.ok && Array.isArray(res.data?.trades)) {
      onChange(res.data.trades);
    }
  });
}

export async function createFirebaseTradeRequest(
  _fromProfile: FirebaseProfile,
  target: { userId: string; username: string; displayName: string }
): Promise<{ ok: true; tradeId: string } | { ok: false; error: string }> {
  const res = await neonJson<{ ok: true; tradeId: string }>('/api/trades', {
    method: 'POST',
    body: JSON.stringify({ toUid: target.userId }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('trades');
  return { ok: true, tradeId: res.data.tradeId };
}

export async function updateFirebaseTradeOffer(
  tradeId: string,
  _callerUid: string,
  _side: 'from' | 'to',
  offer: TradeOffer
): Promise<{ ok: boolean; error?: string }> {
  if (Object.keys(offer.decor || {}).some((k) => isAccountBoundItem(k))) {
    return { ok: false, error: 'ของตกแต่งล็อกเฉพาะบัญชี (MOMMANDAY) ไม่สามารถแลกเปลี่ยนหรือขายได้' };
  }
  const res = await neonJson<{ ok: boolean }>(`/api/trades/${encodeURIComponent(tradeId)}/offer`, {
    method: 'PATCH',
    body: JSON.stringify({ offer }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('trades');
  return { ok: true };
}

export async function setFirebaseTradeAccept(
  tradeId: string,
  _side: 'from' | 'to',
  accepted: boolean
): Promise<{ ok: boolean; error?: string }> {
  const res = await neonJson<{ ok: boolean }>(`/api/trades/${encodeURIComponent(tradeId)}/accept`, {
    method: 'POST',
    body: JSON.stringify({ accept: accepted }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('trades');
  return { ok: true };
}

export async function cancelFirebaseTrade(tradeId: string): Promise<void> {
  await neonJson(`/api/trades/${encodeURIComponent(tradeId)}/cancel`, { method: 'POST' });
  emitRefresh('trades');
}

export async function executeFirebaseTrade(
  tradeId: string
): Promise<
  | {
      ok: true;
      myFarm: {
        coins: number;
        inventory: Partial<Record<ProductId, number>>;
        materials: Partial<Record<MaterialId, number>>;
        storedDecor: Partial<Record<PlaceableKind, number>>;
      };
    }
  | { ok: false; error: string }
> {
  const res = await neonJson<{ ok: true }>(`/api/trades/${encodeURIComponent(tradeId)}/execute`, {
    method: 'POST',
  });
  if (!res.ok) return { ok: false, error: res.error };
  const farmRes = await loadFarmFromCloud();
  emitRefresh('trades');
  const fs = farmRes.ok ? farmRes.data.state : null;
  return {
    ok: true,
    myFarm: {
      coins: Number(fs?.coins || 0),
      inventory: (fs?.inventory || {}) as Partial<Record<ProductId, number>>,
      materials: (fs?.materials || {}) as Partial<Record<MaterialId, number>>,
      storedDecor: (fs?.storedDecor || {}) as Partial<Record<PlaceableKind, number>>,
    },
  };
}

// ---------- Global Market (Extended: product | material | decor) + Payouts ----------

export function subscribeFirebaseMarket(onChange: (listings: ExtendedMarketListing[]) => void): () => void {
  return createPoller('market', 8_000, async () => {
    const res = await neonJson<{ listings: ExtendedMarketListing[] }>('/api/market/ext');
    if (res.ok && Array.isArray(res.data?.listings)) {
      onChange(res.data.listings);
    }
  });
}

export async function listFirebaseMarketItem(
  _profile: FirebaseProfile,
  itemCategory: MarketItemCategory,
  itemId: string,
  qty: number,
  price: number
): Promise<
  | {
      ok: true;
      updatedFarm: {
        inventory: Partial<Record<ProductId, number>>;
        materials: Partial<Record<MaterialId, number>>;
        storedDecor: Partial<Record<PlaceableKind, number>>;
      };
    }
  | { ok: false; error: string }
> {
  if (itemCategory === 'decor' && isAccountBoundItem(itemId)) {
    return { ok: false, error: 'ของตกแต่งล็อกเฉพาะบัญชี (MOMMANDAY) ไม่สามารถลงขายในตลาดได้' };
  }
  const res = await neonJson<{ ok: true }>('/api/market/ext/list', {
    method: 'POST',
    body: JSON.stringify({ itemCategory, itemId, qty, price }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('market');
  const farmRes = await loadFarmFromCloud();
  const fs = farmRes.ok ? farmRes.data.state : null;
  return {
    ok: true,
    updatedFarm: {
      inventory: (fs?.inventory || {}) as Partial<Record<ProductId, number>>,
      materials: (fs?.materials || {}) as Partial<Record<MaterialId, number>>,
      storedDecor: (fs?.storedDecor || {}) as Partial<Record<PlaceableKind, number>>,
    },
  };
}

export async function buyFirebaseMarketItem(
  _buyerProfile: FirebaseProfile,
  listingId: string
): Promise<
  | {
      ok: true;
      updatedFarm: {
        coins: number;
        inventory: Partial<Record<ProductId, number>>;
        materials: Partial<Record<MaterialId, number>>;
        storedDecor: Partial<Record<PlaceableKind, number>>;
      };
    }
  | { ok: false; error: string }
> {
  const res = await neonJson<{ ok: true; payout: MarketPayoutDoc }>(
    `/api/market/ext/${encodeURIComponent(listingId)}/buy`,
    { method: 'POST' }
  );
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('market');
  emitRefresh('payouts');
  const farmRes = await loadFarmFromCloud();
  const fs = farmRes.ok ? farmRes.data.state : null;
  return {
    ok: true,
    updatedFarm: {
      coins: Number(fs?.coins || 0),
      inventory: (fs?.inventory || {}) as Partial<Record<ProductId, number>>,
      materials: (fs?.materials || {}) as Partial<Record<MaterialId, number>>,
      storedDecor: (fs?.storedDecor || {}) as Partial<Record<PlaceableKind, number>>,
    },
  };
}

export async function cancelFirebaseMarketItem(
  _sellerUid: string,
  listingId: string
): Promise<
  | {
      ok: true;
      updatedFarm: {
        inventory: Partial<Record<ProductId, number>>;
        materials: Partial<Record<MaterialId, number>>;
        storedDecor: Partial<Record<PlaceableKind, number>>;
      };
    }
  | { ok: false; error: string }
> {
  const res = await neonJson<{ ok: true }>(
    `/api/market/ext/${encodeURIComponent(listingId)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('market');
  const farmRes = await loadFarmFromCloud();
  const fs = farmRes.ok ? farmRes.data.state : null;
  return {
    ok: true,
    updatedFarm: {
      inventory: (fs?.inventory || {}) as Partial<Record<ProductId, number>>,
      materials: (fs?.materials || {}) as Partial<Record<MaterialId, number>>,
      storedDecor: (fs?.storedDecor || {}) as Partial<Record<PlaceableKind, number>>,
    },
  };
}

export async function deleteFirebaseMarketItem(listingId: string): Promise<void> {
  await adminDeleteMarketListing(listingId);
  emitRefresh('market');
}

export function subscribeFirebaseMarketPayouts(
  sellerUid: string,
  onChange: (payouts: MarketPayoutDoc[]) => void
): () => void {
  if (!sellerUid) return () => {};
  return createPoller('payouts', 10_000, async () => {
    if (!getSessionToken()) {
      onChange([]);
      return;
    }
    const res = await neonJson<{ payouts: MarketPayoutDoc[] }>('/api/market/payouts');
    if (res.ok && Array.isArray(res.data?.payouts)) {
      onChange(res.data.payouts);
    }
  });
}

export async function claimFirebaseMarketPayout(
  _sellerUid: string,
  listingId: string
): Promise<{ ok: true; amount: number; nextCoins: number } | { ok: false; error: string }> {
  const res = await neonJson<{ ok: true; amount: number }>(
    `/api/market/payouts/${encodeURIComponent(listingId)}/claim`,
    { method: 'POST' }
  );
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('payouts');
  const farmRes = await loadFarmFromCloud();
  const curCoins = farmRes.ok && farmRes.data.state ? Number(farmRes.data.state.coins || 0) : 0;
  return { ok: true, amount: res.data.amount, nextCoins: curCoins + res.data.amount };
}

// ---------- Leaderboard ----------

export async function fetchFirebaseLeaderboard(_onlineIds: Set<string>): Promise<LeaderboardData> {
  const res = await fetchLeaderboard();
  if (!res.ok) return { byLevel: [], byCoins: [], byOrders: [], byLikes: [] };
  return res.data;
}

export function subscribeFirebaseLeaderboard(
  onlineIds: Set<string>,
  onChange: (data: LeaderboardData) => void
): () => void {
  return createPoller('leaderboard', 15_000, async () => {
    const data = await fetchFirebaseLeaderboard(onlineIds);
    onChange(data);
  });
}

// ---------- Announcements & Admin Audit Logs ----------

export function subscribeFirebaseAnnouncement(
  onChange: (announcement: ServerAnnouncement | null) => void
): () => void {
  return createPoller('announcement', 20_000, async () => {
    const res = await fetchMultiplayerPublicStatus();
    if (res.ok) {
      onChange(res.data.announcement || null);
    }
  });
}

export async function publishFirebaseAnnouncement(
  _profile: FirebaseProfile,
  message: string,
  tone: 'info' | 'gold' | 'warn',
  active: boolean
): Promise<void> {
  await postAdminAnnouncement(active ? message : '', tone);
  emitRefresh('announcement');
}

export async function logFirebaseAdminAction(
  _profile: FirebaseProfile,
  action: string,
  detail: string
): Promise<void> {
  await neonJson('/api/admin/audit', {
    method: 'POST',
    body: JSON.stringify({ action, detail }),
  });
}

// ---------- Friends, Requests, Player Search, Blocked Users & Guestbook ----------

export const MAX_FIREBASE_FRIENDS = 50;
export const MAX_FIREBASE_OUTGOING = 10;

export interface FirebaseFriendLink {
  pairId: string;
  members: [string, string];
  fromUid: string;
  fromUsername: string;
  fromName: string;
  fromFarmName: string;
  fromCode: string;
  fromLevel: number;
  toUid: string;
  toUsername: string;
  toName: string;
  toFarmName: string;
  toCode: string;
  toLevel: number;
  status: 'pending' | 'accepted';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FirebaseBlockedUser {
  uid: string;
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  createdAtMs: number;
}

export interface FirebasePlayerCard {
  uid: string;
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  level: number;
  likesCount: number;
  ordersCompleted: number;
  online: boolean;
}

export function makeFriendPairId(uidA: string, uidB: string): { pairId: string; members: [string, string] } {
  const sorted: [string, string] = uidA < uidB ? [uidA, uidB] : [uidB, uidA];
  return { pairId: `${sorted[0]}_${sorted[1]}`, members: sorted };
}

export function subscribeFirebaseFriends(
  uid: string,
  onChange: (links: FirebaseFriendLink[]) => void
): () => void {
  if (!uid) return () => {};
  return createPoller('friends', 10_000, async () => {
    if (!getSessionToken()) {
      onChange([]);
      return;
    }
    const res = await fetchFriendsOverview();
    if (!res.ok) return;
    const links: FirebaseFriendLink[] = [];
    for (const f of res.data.friends) {
      const { pairId, members } = makeFriendPairId(uid, f.id);
      links.push({
        pairId,
        members,
        fromUid: uid,
        fromUsername: currentProfileCache?.username || 'me',
        fromName: currentProfileCache?.displayName || 'ฉัน',
        fromFarmName: currentProfileCache?.farmName || 'ฟาร์มสุขใจ',
        fromCode: currentProfileCache?.friendCode || '',
        fromLevel: currentProfileCache?.level || 1,
        toUid: f.id,
        toUsername: f.username || f.id,
        toName: f.displayName,
        toFarmName: f.farmName,
        toCode: f.friendCode,
        toLevel: f.level,
        status: 'accepted',
        createdAtMs: f.updatedAtMs || Date.now(),
        updatedAtMs: f.updatedAtMs || Date.now(),
      });
    }
    for (const r of res.data.incoming) {
      links.push({
        pairId: r.id,
        members: [r.fromUserId, r.toUserId].sort() as [string, string],
        fromUid: r.fromUserId,
        fromUsername: r.fromName,
        fromName: r.fromName,
        fromFarmName: r.fromFarmName,
        fromCode: r.fromCode,
        fromLevel: r.fromLevel,
        toUid: r.toUserId,
        toUsername: r.toName,
        toName: r.toName,
        toFarmName: r.toFarmName,
        toCode: r.toCode,
        toLevel: 1,
        status: 'pending',
        createdAtMs: r.createdAtMs,
        updatedAtMs: r.createdAtMs,
      });
    }
    for (const r of res.data.outgoing) {
      links.push({
        pairId: r.id,
        members: [r.fromUserId, r.toUserId].sort() as [string, string],
        fromUid: r.fromUserId,
        fromUsername: r.fromName,
        fromName: r.fromName,
        fromFarmName: r.fromFarmName,
        fromCode: r.fromCode,
        fromLevel: r.fromLevel,
        toUid: r.toUserId,
        toUsername: r.toName,
        toName: r.toName,
        toFarmName: r.toFarmName,
        toCode: r.toCode,
        toLevel: 1,
        status: 'pending',
        createdAtMs: r.createdAtMs,
        updatedAtMs: r.createdAtMs,
      });
    }
    onChange(links);
  });
}

export function subscribeFirebaseBlocked(
  uid: string,
  onChange: (blocked: FirebaseBlockedUser[]) => void
): () => void {
  if (!uid) return () => {};
  return createPoller('friends', 12_000, async () => {
    if (!getSessionToken()) {
      onChange([]);
      return;
    }
    const res = await fetchFriendsOverview();
    if (!res.ok) return;
    onChange(
      res.data.blocked.map((b) => ({
        uid: b.id,
        username: b.username || b.id,
        displayName: b.displayName,
        farmName: b.farmName,
        friendCode: b.friendCode,
        createdAtMs: b.updatedAtMs || Date.now(),
      }))
    );
  });
}

export async function searchFirebasePlayers(
  rawQuery: string,
  myUid: string,
  onlineIds: Set<string>,
  blockedIds: Set<string>
): Promise<FirebasePlayerCard[]> {
  if (!getSessionToken()) return [];
  const res = await searchFriends(rawQuery);
  if (!res.ok || !Array.isArray(res.data?.results)) return [];
  return res.data.results
    .filter((p) => p.id !== myUid && !blockedIds.has(p.id))
    .map((p) => ({
      uid: p.id,
      username: p.username || p.id,
      displayName: p.displayName,
      farmName: p.farmName,
      friendCode: p.friendCode,
      level: p.level,
      likesCount: 0,
      ordersCompleted: 0,
      online: Boolean(p.online || onlineIds.has(p.id)),
    }));
}

export async function sendFirebaseFriendRequest(
  _fromProfile: FirebaseProfile,
  _myLevel: number,
  target: { uid: string; username: string; displayName: string; farmName: string; friendCode: string; level: number },
  _currentCounts: { friends: number; outgoing: number }
): Promise<{ ok: true; autoAccepted?: boolean } | { ok: false; error: string }> {
  const res = await sendFriendRequest({ targetUserId: target.uid, friendCode: target.friendCode });
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('friends');
  return { ok: true, autoAccepted: res.data.autoAccepted };
}

export async function respondFirebaseFriendRequest(
  pairId: string,
  action: 'accept' | 'decline',
  _currentFriendCount: number
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await respondFriendRequest(pairId, action);
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('friends');
  return { ok: true };
}

export async function removeFirebaseFriendLink(pairId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  // pairId may be either a friend userId or "uidA_uidB"
  let targetId = pairId;
  if (currentAuthUser && pairId.includes('_')) {
    const parts = pairId.split('_');
    const other = parts.find((p) => p !== currentAuthUser!.uid);
    if (other) targetId = other;
  }
  const res = await removeFriend(targetId);
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('friends');
  return { ok: true };
}

export async function blockFirebaseUser(
  _myUid: string,
  target: { uid: string; username: string; displayName: string; farmName: string; friendCode: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await blockUser(target.uid);
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('friends');
  return { ok: true };
}

export async function unblockFirebaseUser(
  _myUid: string,
  blockedUid: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await unblockUser(blockedUid);
  if (!res.ok) return { ok: false, error: res.error };
  emitRefresh('friends');
  return { ok: true };
}

export async function postFirebaseGuestbookEntry(
  targetUid: string,
  _profile: FirebaseProfile,
  sticker: string,
  rawMessage: string
): Promise<{ ok: true; guestbook: GuestbookEntry[] } | { ok: false; error: string }> {
  const res = await postFriendGuestbook(targetUid, sticker, rawMessage);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, guestbook: res.data.guestbook };
}
