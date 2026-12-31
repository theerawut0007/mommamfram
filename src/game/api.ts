import {
  clearAdminTokenFromSession,
  isAdminSessionValid,
  loadAdminSessionMeta,
  loadAdminTokenFromSession,
  saveAdminTokenToSession,
  type BanInfo,
} from '../shared/adminAuth';
import {
  clearPersistedAuthSession,
  loadPersistedAuthSession,
  savePersistedAuthSession,
} from '../shared/localMailbox';
import { DAILY_REWARDS, DailyRewardDef, ServerClockSnapshot } from '../shared/worldClock';
import { registerNeonBridgeTokens } from '../shared/neonBridge';
import {
  MaterialId,
  OreId,
  PlaceableKind,
  PlacedItem,
  ProductId,
  RoadsideSlot,
  SaveState,
  ZoneId,
} from './types';

export interface MailboxReward {
  coins?: number;
  diamonds?: number;
  exp?: number;
  level?: number;
  lures?: number;
  ores?: Partial<Record<OreId, number>>;
  products?: Partial<Record<ProductId, number>>;
  materials?: Partial<Record<MaterialId, number>>;
  placeables?: Partial<Record<PlaceableKind, number>>;
}

export interface MailboxMessage {
  id: string;
  fromName: string;
  title: string;
  body: string;
  rewards: MailboxReward;
  createdAtMs: number;
  claimedAtMs: number | null;
}

export interface AuthUserProfile {
  id: string;
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  role: 'player' | 'admin';
  isAdmin?: boolean;
  level: number;
  dailyStreak: number;
  lastDailyClaimKey: string | null;
  canClaimDaily: boolean;
  nextDailyRewardDay: number;
  pendingCoins?: number;
  mutedUntilMs?: number;
  unreadMailboxCount?: number;
}

export interface FriendEntry {
  id: string;
  username?: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  level: number;
  role?: 'player' | 'admin';
  isNpc?: boolean;
  online?: boolean;
  phoneNumber?: string;
  updatedAtMs: number;
}

export interface FriendRequestEntry {
  id: string;
  fromUserId: string;
  fromName: string;
  fromFarmName: string;
  fromCode: string;
  fromLevel: number;
  toUserId: string;
  toName: string;
  toFarmName: string;
  toCode: string;
  createdAtMs: number;
}

export interface FriendsOverview {
  friends: FriendEntry[];
  incoming: FriendRequestEntry[];
  outgoing: FriendRequestEntry[];
  blocked: FriendEntry[];
  maxFriends: number;
  maxOutgoingPending: number;
}

export interface GuestbookEntry {
  id: string;
  fromUserId: string;
  fromName: string;
  sticker: string;
  message: string;
  createdAtMs: number;
}

export interface FriendFarmSnapshot {
  userId: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  level: number;
  unlockedZones: ZoneId[];
  items: PlacedItem[];
  updatedAtMs: number;
  likesCount?: number;
  watersCount?: number;
  likedToday?: boolean;
  wateredToday?: boolean;
  roadside?: RoadsideSlot[];
  guestbook?: GuestbookEntry[];
}

export interface OnlinePlayer {
  userId: string;
  username: string;
  displayName: string;
  farmName: string;
  level: number;
  role: 'player' | 'admin';
  avatarColor: string;
  room: string;
  pos: { x: number; z: number };
  phoneNumber?: string;
  connectedAtMs: number;
}

export interface ChatMessage {
  id: string;
  room: string;
  fromUserId: string;
  username: string;
  displayName: string;
  role: 'player' | 'admin';
  sticker?: string;
  text: string;
  createdAtMs: number;
}

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerUsername: string;
  productId: ProductId;
  qty: number;
  price: number;
  createdAtMs: number;
  sold: boolean;
  buyerId?: string;
  buyerName?: string;
  soldAtMs?: number;
}

export interface ServerAnnouncement {
  id: string;
  message: string;
  byName: string;
  tone: 'info' | 'gold' | 'warn';
  displayMode?: 'banner' | 'popup';
  expiresAtMs?: number | null;
  createdAtMs: number;
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  isNpc: boolean;
  online: boolean;
  level: number;
  coins: number;
  ordersCompleted: number;
  harvests: number;
  likesCount: number;
}

export interface LeaderboardData {
  byLevel: LeaderboardEntry[];
  byCoins: LeaderboardEntry[];
  byOrders: LeaderboardEntry[];
  byLikes: LeaderboardEntry[];
}

export interface AdminStatus {
  envConfigured: boolean;
  hasClaimedPasscode: boolean;
  needsInitialSetup: boolean;
  isSignedIn: boolean;
  isAdminRole: boolean;
  adminUnlocked: boolean;
  adminEmail?: string | null;
  sessionExpiry?: number | null;
}

export interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  role: 'player' | 'admin';
  isAdmin?: boolean;
  banned: boolean;
  isBanned?: boolean;
  banReason: string;
  banExpiresAt?: number | null;
  mutedUntilMs: number;
  level: number;
  exp?: number;
  coins: number;
  diamonds: number;
  barnCapacity?: number;
  siloCapacity?: number;
  pendingCoins: number;
  friendsCount: number;
  likesCount: number;
  online: boolean;
  createdAtMs: number;
  lastSeenMs: number;
}

export interface AdminInventorySnapshot {
  userId?: string;
  username?: string;
  coins: number;
  pendingCoins: number;
  diamonds: number;
  lures: number;
  vouchers: number;
  inventory: Record<string, number>;
  materials: Record<string, number>;
  ores: Record<string, number>;
  fertilizers: Record<string, number>;
  storedDecor: Record<string, number>;
}

export interface AdminAuditEntry {
  id: string;
  actorUsername: string;
  action: string;
  target?: string;
  detail?: string;
  createdAtMs: number;
}

export interface AdminOverview {
  stats: {
    totalUsers: number;
    onlineUsers: number;
    activeConnections: number;
    bannedUsers: number;
    adminCount: number;
    activeMarketListings: number;
    totalChatMessages: number;
  };
  envPasscodeActive: boolean;
  announcement: ServerAnnouncement | null;
  users: AdminUserRow[];
  online: OnlinePlayer[];
  chat: ChatMessage[];
  market: MarketListing[];
  auditLogs: AdminAuditEntry[];
}

// Persist player sessionToken across page reloads until explicit logout.
// Admin portal bearer token mirrors sessionStorage while a valid PIN-portal session is active.
let sessionToken: string | null = loadPersistedAuthSession()?.sessionToken ?? null;
let adminToken: string | null = loadAdminTokenFromSession();

export function setSessionToken(token: string | null) {
  sessionToken = token;
  if (!token && !isAdminSessionValid(loadAdminSessionMeta())) {
    adminToken = null;
    clearAdminTokenFromSession();
  }
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
  saveAdminTokenToSession(token);
}

export function getAdminToken(): string | null {
  return adminToken;
}

registerNeonBridgeTokens(() => ({
  sessionToken,
  adminToken,
}));

const API_TIMEOUT_MS = 12_000;

export function isSessionExpiredError(res: {
  ok: false;
  status: number;
  error: string;
}): boolean {
  if (res.status === 0 || res.status === 401) return true;
  if (res.status === 403 && /หมดอายุ|expired/i.test(res.error || '')) return true;
  return false;
}

async function apiFetch<T>(
  path: string,
  opts: RequestInit = {}
): Promise<
  | { ok: true; data: T }
  | { ok: false; error: string; status: number; timedOut?: boolean; meta?: Record<string, unknown> }
> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timedOut = false;
  const timeoutId =
    controller && typeof window !== 'undefined'
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, API_TIMEOUT_MS)
      : null;
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((opts.headers as Record<string, string>) || {}),
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    if (adminToken) {
      headers['X-Admin-Token'] = adminToken;
    }
    const res = await fetch(path, {
      ...opts,
      credentials: 'same-origin',
      headers,
      signal: opts.signal ?? controller?.signal,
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
        meta: parsed,
      };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return {
      ok: false,
      error: timedOut
        ? 'การเชื่อมต่อเซิร์ฟเวอร์ใช้เวลานานเกินไป (ทำงานในโหมดเครื่องต่อได้)'
        : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้',
      status: 0,
      timedOut,
    };
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  }
}

export async function fetchServerTime() {
  return apiFetch<ServerClockSnapshot>('/api/time', { method: 'GET' });
}

export async function fetchMultiplayerPublicStatus() {
  return apiFetch<{
    onlineCount: number;
    announcement: ServerAnnouncement | null;
    activeMarketCount: number;
    totalPlayers: number;
  }>('/api/multiplayer/status', { method: 'GET' });
}

// --- AUTH (USERNAME + 6-DIGIT PIN) ---
export async function registerAccount(payload: {
  username: string;
  pin: string;
  displayName: string;
  farmName: string;
  initialFarmState?: SaveState;
}) {
  const res = await apiFetch<{ token: string; user: AuthUserProfile; recoveryCode: string }>(
    '/api/auth/register',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  if (res.ok) {
    setSessionToken(res.data.token);
    savePersistedAuthSession(res.data.user, res.data.token);
  }
  return res;
}

export async function loginAccount(payload: { username: string; pin: string }) {
  const res = await apiFetch<{
    token: string;
    user: AuthUserProfile;
    farmState: SaveState | null;
    adminToken?: string;
    sessionExpiry?: number | null;
  }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify(payload) }
  );
  if (res.ok) {
    setSessionToken(res.data.token);
    if (res.data.adminToken) {
      setAdminToken(res.data.adminToken);
    }
    savePersistedAuthSession(res.data.user, res.data.token);
  }
  return res;
}

export async function logoutAccount() {
  const res = await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  setSessionToken(null);
  clearPersistedAuthSession();
  return res;
}

export async function recoverAccountPin(payload: {
  username: string;
  recoveryCode: string;
  newPin: string;
}) {
  return apiFetch<{ ok: boolean; newRecoveryCode: string }>('/api/auth/recover', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchMe() {
  const res = await apiFetch<{
    user: AuthUserProfile;
    clock: ServerClockSnapshot;
    adminToken?: string;
    sessionExpiry?: number | null;
  }>('/api/me');
  if (res.ok && res.data.adminToken) {
    setAdminToken(res.data.adminToken);
  }
  return res;
}

export async function updateProfile(payload: { displayName?: string; farmName?: string }) {
  return apiFetch<{ user: AuthUserProfile }>('/api/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function claimPendingMarketEarnings() {
  return apiFetch<{ ok: boolean; coins: number; user: AuthUserProfile }>('/api/me/claim-earnings', {
    method: 'POST',
  });
}

export async function claimDailyLoginReward() {
  return apiFetch<{
    reward: DailyRewardDef;
    user: AuthUserProfile;
    clock: ServerClockSnapshot;
  }>('/api/daily/claim', { method: 'POST' });
}

export async function saveFarmToCloud(state: SaveState) {
  return apiFetch<{ ok: boolean; savedAtMs: number; level: number }>('/api/farm/save', {
    method: 'POST',
    body: JSON.stringify({ state }),
  });
}

export async function loadFarmFromCloud() {
  return apiFetch<{ state: SaveState | null; updatedAtMs: number }>('/api/farm/load');
}

// --- MULTIPLAYER: OVERVIEW, MARKET & LEADERBOARD ---
export async function fetchMultiplayerOverview() {
  return apiFetch<{
    onlineCount: number;
    players: OnlinePlayer[];
    chat: ChatMessage[];
    market: MarketListing[];
    announcement: ServerAnnouncement | null;
  }>('/api/multiplayer/overview');
}

export async function fetchLeaderboard() {
  return apiFetch<LeaderboardData>('/api/multiplayer/leaderboard');
}

export async function listGlobalMarketItem(payload: {
  productId: ProductId;
  qty: number;
  price: number;
}) {
  return apiFetch<{ ok: boolean; listing: MarketListing; market: MarketListing[] }>(
    '/api/multiplayer/market/list',
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function buyGlobalMarketItem(listingId: string) {
  return apiFetch<{
    ok: boolean;
    purchased: { id: string; productId: ProductId; qty: number; price: number; sellerName: string };
    market: MarketListing[];
  }>(`/api/multiplayer/market/${encodeURIComponent(listingId)}/buy`, { method: 'POST' });
}

export async function cancelGlobalMarketItem(listingId: string) {
  return apiFetch<{ ok: boolean; removed: MarketListing; market: MarketListing[] }>(
    `/api/multiplayer/market/${encodeURIComponent(listingId)}`,
    { method: 'DELETE' }
  );
}

// --- ADMIN PANEL API ---
export async function adminPinLogin(pin: string, email?: string) {
  const res = await apiFetch<{
    ok: true;
    adminToken: string;
    adminEmail: string;
    sessionExpiry: number;
  }>('/api/admin/pin-login', {
    method: 'POST',
    body: JSON.stringify(email ? { email, pin } : { pin }),
  });
  if (res.ok) setAdminToken(res.data.adminToken);
  return res;
}

export async function fetchAdminPinSession() {
  return apiFetch<{
    isAdminAuthenticated: boolean;
    adminEmail: string | null;
    sessionExpiry: number | null;
  }>('/api/admin/pin-session');
}

export async function adminPinLogout() {
  const res = await apiFetch<{ ok: boolean }>('/api/admin/pin-logout', { method: 'POST' });
  setAdminToken(null);
  return res;
}

export async function fetchAdminStatus() {
  return apiFetch<AdminStatus>('/api/admin/status');
}

export async function setupAdminPasscode(passcode: string) {
  const res = await apiFetch<{ ok: boolean; adminToken: string; user: AuthUserProfile }>(
    '/api/admin/setup',
    { method: 'POST', body: JSON.stringify({ passcode }) }
  );
  if (res.ok) setAdminToken(res.data.adminToken);
  return res;
}

export async function loginAdminPanel(passcode: string) {
  const res = await apiFetch<{ ok: boolean; adminToken: string; user: AuthUserProfile }>(
    '/api/admin/login',
    { method: 'POST', body: JSON.stringify({ passcode }) }
  );
  if (res.ok) setAdminToken(res.data.adminToken);
  return res;
}

export async function logoutAdminPanel() {
  const res = await apiFetch<{ ok: boolean }>('/api/admin/logout', { method: 'POST' });
  setAdminToken(null);
  return res;
}

export async function fetchAdminOverview() {
  return apiFetch<AdminOverview>('/api/admin/overview');
}

export async function postAdminAnnouncement(
  message: string,
  tone: 'info' | 'gold' | 'warn',
  opts?: { displayMode?: 'banner' | 'popup'; expiresAtMs?: number | null }
) {
  return apiFetch<{ ok: boolean; announcement: ServerAnnouncement | null }>(
    '/api/admin/announce',
    {
      method: 'POST',
      body: JSON.stringify({
        message,
        tone,
        displayMode: opts?.displayMode || 'banner',
        expiresAtMs: opts?.expiresAtMs ?? null,
      }),
    }
  );
}

export async function fetchAdminUserSnapshot(userId: string) {
  return apiFetch<{ snapshot: FriendFarmSnapshot }>(
    `/api/admin/users/${encodeURIComponent(userId)}/snapshot`
  );
}

export async function fetchAdminUserInventory(userId: string) {
  return apiFetch<AdminInventorySnapshot>(
    `/api/admin/users/${encodeURIComponent(userId)}/inventory`
  );
}

export async function performAdminUserAction(
  userId: string,
  payload: Record<string, unknown>
) {
  return apiFetch<{
    ok: boolean;
    ban?: BanInfo;
    revoked?: string[];
    inventorySnapshot?: AdminInventorySnapshot;
  }>(`/api/admin/users/${encodeURIComponent(userId)}/action`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminUser(userId: string) {
  return apiFetch<{
    ok: boolean;
    deletedUserId: string;
    username: string;
    affectedTables?: Record<string, number>;
  }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function adminDeleteChatMessage(msgId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/chat/${encodeURIComponent(msgId)}`, {
    method: 'DELETE',
  });
}

export async function adminDeleteMarketListing(listingId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/market/${encodeURIComponent(listingId)}`, {
    method: 'DELETE',
  });
}

export async function rotateAdminPasscode(newPasscode: string) {
  return apiFetch<{ ok: boolean }>('/api/admin/passcode', {
    method: 'POST',
    body: JSON.stringify({ newPasscode }),
  });
}

export async function sendAdminGift(payload: {
  targetUserId: string | 'all';
  title: string;
  body: string;
  rewards: MailboxReward;
  clientId?: string;
}) {
  return apiFetch<{ ok: boolean; sentCount: number; summary: string }>('/api/admin/gift', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// --- PLAYER MAILBOX ---
export async function fetchMailbox() {
  return apiFetch<{ messages: MailboxMessage[]; unreadCount: number }>('/api/mailbox');
}

export async function claimMailboxMessage(msgId: string) {
  return apiFetch<{
    ok: boolean;
    rewards: MailboxReward;
    messages: MailboxMessage[];
    unreadCount: number;
  }>(`/api/mailbox/${encodeURIComponent(msgId)}/claim`, { method: 'POST' });
}

export async function claimAllMailbox() {
  return apiFetch<{
    ok: boolean;
    rewards: MailboxReward;
    claimedCount: number;
    messages: MailboxMessage[];
    unreadCount: number;
  }>('/api/mailbox/claim-all', { method: 'POST' });
}

export async function deleteMailboxMessage(msgId: string) {
  return apiFetch<{ ok: boolean; messages: MailboxMessage[]; unreadCount: number }>(
    `/api/mailbox/${encodeURIComponent(msgId)}`,
    { method: 'DELETE' }
  );
}

// --- FRIENDS ---
export async function fetchFriendsOverview() {
  return apiFetch<FriendsOverview>('/api/friends');
}

export async function searchFriends(q: string) {
  return apiFetch<{ results: FriendEntry[] }>(`/api/friends/search?q=${encodeURIComponent(q)}`);
}

export async function sendFriendRequest(payload: { targetUserId?: string; friendCode?: string }) {
  return apiFetch<{ ok: boolean; autoAccepted?: boolean }>('/api/friends/request', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function respondFriendRequest(requestId: string, action: 'accept' | 'decline') {
  return apiFetch<{ ok: boolean }>('/api/friends/respond', {
    method: 'POST',
    body: JSON.stringify({ requestId, action }),
  });
}

export async function removeFriend(friendId: string) {
  return apiFetch<{ ok: boolean }>(`/api/friends/${encodeURIComponent(friendId)}`, {
    method: 'DELETE',
  });
}

export async function blockUser(targetId: string) {
  return apiFetch<{ ok: boolean }>('/api/friends/block', {
    method: 'POST',
    body: JSON.stringify({ targetId }),
  });
}

export async function unblockUser(targetId: string) {
  return apiFetch<{ ok: boolean }>(`/api/friends/block/${encodeURIComponent(targetId)}`, {
    method: 'DELETE',
  });
}

export async function fetchFriendFarmSnapshot(friendId: string) {
  return apiFetch<{ snapshot: FriendFarmSnapshot }>(
    `/api/friends/${encodeURIComponent(friendId)}/snapshot`
  );
}

export async function interactWithFriendFarm(friendId: string, action: 'like' | 'water') {
  return apiFetch<{
    ok: boolean;
    action: 'like' | 'water';
    coins: number;
    exp: number;
    likesCount: number;
    watersCount: number;
    likedToday: boolean;
    wateredToday: boolean;
  }>(`/api/friends/${encodeURIComponent(friendId)}/interact`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}

export async function buyFromFriendStand(friendId: string, slotId: string) {
  return apiFetch<{
    ok: boolean;
    purchased: { productId: ProductId; qty: number; price: number; slotId: string };
    roadside: RoadsideSlot[];
  }>(`/api/friends/${encodeURIComponent(friendId)}/stand/buy`, {
    method: 'POST',
    body: JSON.stringify({ slotId }),
  });
}

export async function postFriendGuestbook(friendId: string, sticker: string, message: string) {
  return apiFetch<{
    ok: boolean;
    entry: GuestbookEntry;
    guestbook: GuestbookEntry[];
  }>(`/api/friends/${encodeURIComponent(friendId)}/guestbook`, {
    method: 'POST',
    body: JSON.stringify({ sticker, message }),
  });
}

import type { GlobalEconomyConfig } from '../shared/economyConfig';

// --- ECONOMY CONFIG ---
export async function fetchEconomyConfig() {
  return apiFetch<{ config: GlobalEconomyConfig }>('/api/economy/config');
}

export async function updateEconomyConfig(config: Partial<GlobalEconomyConfig>) {
  return apiFetch<{ ok: boolean; config: GlobalEconomyConfig }>('/api/economy/config', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export { DAILY_REWARDS };
