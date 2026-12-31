import { PRODUCTS } from '../game/data';
import type { PhoneContact, SocialPost } from '../game/phoneSocial';
import type { ProductId } from '../game/types';
import {
  REGISTERED_PLAYERS_STORAGE_KEY,
  RegisteredPlayerRecord,
  sendLocalPersonalGift,
} from './localMailbox';
import {
  NPC_LUNG_ID,
  buildLungContact,
  derivePhoneNumber,
  isRemovedDemoId,
} from './phoneSystem';
import { scheduleNeonStorePush } from './neonBridge';

export const DIRECT_MESSAGES_STORAGE_KEY = 'farmGame_directMessages';
export const GLOBAL_SOCIAL_FEED_STORAGE_KEY = 'farmGame_globalSocialFeed';
export const REGISTERED_USERS_STORAGE_KEY = 'registeredUsers';
export const DIRECT_MESSAGES_UPDATED_EVENT = 'sunnyvale:dm-updated';
export const GLOBAL_FEED_UPDATED_EVENT = 'sunnyvale:feed-updated';
export const REGISTERED_USERS_UPDATED_EVENT = 'sunnyvale:users-updated';

const LEGACY_PHONE_FEED_KEY = 'sunnyvale_phone_feed_v1';
const MAX_DIRECT_MESSAGES = 500;
const MAX_GLOBAL_FEED_POSTS = 60;

export interface DirectMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  text: string;
  timestamp: number;
  isRead: boolean;
  stickerId?: string;
  invite?: {
    type: 'visit_farm' | 'buy_stand';
    farmName: string;
    level: number;
  };
}

export interface GlobalTradeMeta {
  postId: string;
  sellerId: string;
  sellerName: string;
  itemId: ProductId;
  itemName: string;
  quantity: number;
  priceCoins: number;
  status: 'available' | 'sold';
  createdAt: number;
  buyerId?: string;
  buyerName?: string;
  soldAt?: number;
}

export type GlobalSocialPost = SocialPost &
  Partial<GlobalTradeMeta> & {
    likedByUserIds?: string[];
  };

export interface RegisteredUserEntry {
  id: string;
  username: string;
  displayName: string;
  farmName: string;
  level: number;
  role: 'player' | 'admin';
  friendCode?: string;
  coins?: number;
  earnedCoins?: number;
  lastSeenMs: number;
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

function emitEvent(name: string, detail?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  } catch {
    // ignore dispatch errors
  }
}

// ---------- Deterministic Conversation ID ----------

export function makeConversationId(userA: string, userB: string): string {
  return [String(userA || '').trim(), String(userB || '').trim()].sort().join('_');
}

// ---------- Registered Users Directory (registeredUsers + sunnyvale_registered_players_v1) ----------

export function loadRegisteredUsers(): RegisteredUserEntry[] {
  const storage = safeGetStorage();
  if (!storage) return [];

  const map = new Map<string, RegisteredUserEntry>();
  const sources = [
    safeParseJson<unknown>(storage.getItem(REGISTERED_PLAYERS_STORAGE_KEY), []),
    safeParseJson<unknown>(storage.getItem(REGISTERED_USERS_STORAGE_KEY), []),
  ];

  for (const rawList of sources) {
    if (!Array.isArray(rawList)) continue;
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<RegisteredUserEntry & RegisteredPlayerRecord>;
      const id = String(rec.id || '').trim();
      if (!id) continue;
      const prev = map.get(id);
      map.set(id, {
        id,
        username: String(rec.username || prev?.username || id),
        displayName: String(rec.displayName || prev?.displayName || rec.username || 'ชาวสวน'),
        farmName: String(rec.farmName || prev?.farmName || 'ฟาร์มสุขใจ'),
        level: Math.max(1, Math.round(Number(rec.level || prev?.level || 1))),
        role: rec.role === 'admin' || prev?.role === 'admin' ? 'admin' : 'player',
        friendCode: rec.friendCode || prev?.friendCode,
        coins: typeof rec.coins === 'number' ? rec.coins : prev?.coins,
        earnedCoins: Math.max(0, Number(rec.earnedCoins ?? prev?.earnedCoins ?? 0)),
        lastSeenMs: Math.max(Number(rec.lastSeenMs || 0), Number(prev?.lastSeenMs || 0)),
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.lastSeenMs - a.lastSeenMs);
}

export function upsertRegisteredUser(entry: RegisteredUserEntry): void {
  const storage = safeGetStorage();
  if (!storage || !entry.id) return;
  const list = loadRegisteredUsers();
  const idx = list.findIndex((u) => u.id === entry.id);
  const next: RegisteredUserEntry = {
    ...entry,
    level: Math.max(1, Math.round(entry.level || 1)),
    earnedCoins: Math.max(0, Math.round(entry.earnedCoins ?? (idx >= 0 ? list[idx].earnedCoins || 0 : 0))),
    lastSeenMs: entry.lastSeenMs || Date.now(),
  };
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      ...next,
      level: Math.max(next.level, list[idx].level),
      earnedCoins: Math.max(next.earnedCoins || 0, list[idx].earnedCoins || 0),
    };
  } else {
    list.push(next);
  }
  const trimmed = list.slice(-200);
  try {
    storage.setItem(REGISTERED_USERS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
  emitEvent(REGISTERED_USERS_UPDATED_EVENT, { userId: entry.id });
}

export function creditSellerInRegisteredUsers(params: {
  sellerId: string;
  sellerName: string;
  amount: number;
  itemName: string;
  quantity: number;
  buyerName: string;
}): void {
  const storage = safeGetStorage();
  if (!storage) return;
  const cleanSellerId = String(params.sellerId || '').trim();
  const cleanAmount = Math.max(0, Math.round(params.amount || 0));
  if (!cleanSellerId || cleanAmount <= 0 || cleanSellerId.startsWith('npc_')) return;

  const list = loadRegisteredUsers();
  const idx = list.findIndex((u) => u.id === cleanSellerId);
  if (idx >= 0) {
    const prev = list[idx];
    list[idx] = {
      ...prev,
      coins: typeof prev.coins === 'number' ? prev.coins + cleanAmount : cleanAmount,
      earnedCoins: (prev.earnedCoins || 0) + cleanAmount,
      lastSeenMs: prev.lastSeenMs || Date.now(),
    };
  } else {
    list.push({
      id: cleanSellerId,
      username: cleanSellerId,
      displayName: params.sellerName || 'ชาวสวน',
      farmName: 'ฟาร์มสุขใจ',
      level: 1,
      role: 'player',
      coins: cleanAmount,
      earnedCoins: cleanAmount,
      lastSeenMs: Date.now(),
    });
  }
  try {
    storage.setItem(REGISTERED_USERS_STORAGE_KEY, JSON.stringify(list.slice(-200)));
  } catch {
    // ignore quota errors
  }

  // Deliver earned coins into seller's persistent mailbox so their live farm save stays safe
  sendLocalPersonalGift(cleanSellerId, {
    fromName: 'ตลาดฟีดฟาร์ม',
    title: `ขาย ${params.itemName} ×${params.quantity} สำเร็จ!`,
    message: `${params.buyerName} ซื้อสินค้าของคุณจากฟีดโซเชียลแล้ว รับเหรียญ +${cleanAmount.toLocaleString()} ได้เลย`,
    rewards: { coins: cleanAmount },
  });

  emitEvent(REGISTERED_USERS_UPDATED_EVENT, { sellerId: cleanSellerId, amount: cleanAmount });
}

export function buildChatRecipients(opts: {
  currentUserId: string;
  baseContacts: PhoneContact[];
  extraFriends?: Array<{
    id: string;
    name: string;
    level?: number;
    online?: boolean;
    avatar?: string;
    phoneNumber?: string;
    isAi?: boolean;
  }>;
}): PhoneContact[] {
  const map = new Map<string, PhoneContact>();
  const myId = String(opts.currentUserId || '').trim();

  // 1. Registered real player accounts first (excluding current user and removed demo IDs)
  for (const u of loadRegisteredUsers()) {
    if (!u.id || u.id === myId || isRemovedDemoId(u.id)) continue;
    const isRecent = Date.now() - (u.lastSeenMs || 0) < 5 * 60 * 1000;
    map.set(u.id, {
      id: u.id,
      name: `${u.displayName}${u.username && u.username !== u.displayName ? ` (@${u.username})` : ''}`,
      role: `ผู้เล่น · LV.${u.level}`,
      avatar: u.role === 'admin' ? '🛡️' : '🧑‍🌾',
      kind: 'friend',
      online: isRecent,
      frameColor: u.role === 'admin' ? '#f59e0b' : '#22c55e',
      phoneNumber: derivePhoneNumber(u.id),
    });
  }

  // 2. Extra friends / online players
  for (const f of opts.extraFriends || []) {
    if (!f.id || f.id === myId || isRemovedDemoId(f.id) || map.has(f.id)) continue;
    map.set(f.id, {
      id: f.id,
      name: f.name,
      role: f.isAi
        ? `บัญชี AI สากล${f.level ? ` · LV.${f.level}` : ''}`
        : `เพื่อนออนไลน์${f.level ? ` · LV.${f.level}` : ''}`,
      avatar: f.avatar || (f.id === NPC_LUNG_ID ? '🤠' : '🧑‍🌾'),
      kind: f.id === NPC_LUNG_ID ? 'npc' : 'friend',
      online: Boolean(f.online),
      frameColor: f.id === NPC_LUNG_ID ? '#d97706' : '#ec4899',
      phoneNumber: f.phoneNumber || derivePhoneNumber(f.id),
      isAi: f.isAi || f.id === NPC_LUNG_ID,
    });
  }

  // 3. Base contacts (filtered to remove demo IDs), excluding self
  for (const c of opts.baseContacts) {
    if (!c.id || c.id === myId || isRemovedDemoId(c.id) || map.has(c.id)) continue;
    map.set(c.id, {
      ...c,
      phoneNumber: c.phoneNumber || derivePhoneNumber(c.id),
      isAi: c.isAi || c.id === NPC_LUNG_ID,
    });
  }

  // 4. Always keep universal AI account Uncle Mhom-Maem present once
  if (!map.has(NPC_LUNG_ID) && myId !== NPC_LUNG_ID) {
    map.set(NPC_LUNG_ID, buildLungContact('th'));
  }

  return Array.from(map.values());
}

// ---------- Direct Player-to-Player Chat (farmGame_directMessages) ----------

export function loadDirectMessages(): DirectMessageRecord[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  const parsed = safeParseJson<unknown>(storage.getItem(DIRECT_MESSAGES_STORAGE_KEY), []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (m): m is DirectMessageRecord =>
        Boolean(m) &&
        typeof m === 'object' &&
        typeof (m as DirectMessageRecord).id === 'string' &&
        typeof (m as DirectMessageRecord).conversationId === 'string' &&
        !isRemovedDemoId((m as DirectMessageRecord).senderId) &&
        !isRemovedDemoId((m as DirectMessageRecord).receiverId)
    )
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function saveDirectMessages(messages: DirectMessageRecord[]): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(
      DIRECT_MESSAGES_STORAGE_KEY,
      JSON.stringify(messages.slice(-MAX_DIRECT_MESSAGES))
    );
  } catch (err) {
    console.warn('[localSocial] Failed to save direct messages:', err);
  }
  emitEvent(DIRECT_MESSAGES_UPDATED_EVENT, { count: messages.length });
}

export function sendDirectMessage(payload: {
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  text: string;
  stickerId?: string;
  invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
}): DirectMessageRecord | null {
  const now = Date.now();
  const senderId = String(payload.senderId || 'local_player').trim();
  const receiverId = String(payload.receiverId || '').trim();
  const cleanText = String(payload.text || '').trim();
  if (!receiverId || (!cleanText && !payload.stickerId && !payload.invite)) {
    return null;
  }
  const conversationId = makeConversationId(senderId, receiverId);
  const existing = loadDirectMessages();
  const recentDup = [...existing]
    .reverse()
    .find(
      (m) =>
        m.conversationId === conversationId &&
        m.senderId === senderId &&
        m.receiverId === receiverId &&
        m.text === cleanText &&
        (m.stickerId || '') === (payload.stickerId || '') &&
        (m.invite?.type || '') === (payload.invite?.type || '') &&
        now - m.timestamp < 800
    );
  if (recentDup) {
    return recentDup;
  }
  const record: DirectMessageRecord = {
    id: `dm_${now}_${Math.random().toString(36).slice(2, 7)}`,
    conversationId,
    senderId,
    senderName: (payload.senderName || 'ชาวสวน').trim().slice(0, 60),
    receiverId,
    receiverName: (payload.receiverName || 'ผู้เล่น').trim().slice(0, 60),
    text: cleanText,
    timestamp: now,
    isRead: false,
    ...(payload.stickerId ? { stickerId: payload.stickerId } : {}),
    ...(payload.invite ? { invite: payload.invite } : {}),
  };
  saveDirectMessages([...existing, record]);
  return record;
}

export function getConversationMessages(userA: string, userB: string): DirectMessageRecord[] {
  const convId = makeConversationId(userA, userB);
  return loadDirectMessages().filter((m) => m.conversationId === convId);
}

export function markConversationRead(currentUserId: string, otherUserId: string): DirectMessageRecord[] {
  const myId = String(currentUserId || '').trim();
  const convId = makeConversationId(myId, otherUserId);
  const all = loadDirectMessages();
  let changed = false;
  const next = all.map((m) => {
    if (m.conversationId === convId && m.receiverId === myId && !m.isRead) {
      changed = true;
      return { ...m, isRead: true };
    }
    return m;
  });
  if (changed) {
    saveDirectMessages(next);
  }
  return next;
}

export function getUnreadDirectCounts(currentUserId: string): {
  total: number;
  byPeer: Record<string, number>;
} {
  const myId = String(currentUserId || '').trim();
  const byPeer: Record<string, number> = {};
  let total = 0;
  for (const m of loadDirectMessages()) {
    if (m.receiverId === myId && !m.isRead) {
      total += 1;
      byPeer[m.senderId] = (byPeer[m.senderId] || 0) + 1;
    }
  }
  return { total, byPeer };
}

// ---------- Global Social Trade Feed (farmGame_globalSocialFeed) ----------

const REMOVED_SEED_POST_IDS = new Set(['post_seed_poll', 'post_seed_market']);

function isRemovedPost(p: GlobalSocialPost): boolean {
  return (
    REMOVED_SEED_POST_IDS.has(p.id) ||
    REMOVED_SEED_POST_IDS.has(p.postId || '') ||
    isRemovedDemoId(p.authorId) ||
    isRemovedDemoId(p.sellerId)
  );
}

function seedDefaultGlobalPosts(): GlobalSocialPost[] {
  return [];
}

export function normalizeGlobalPost(raw: GlobalSocialPost): GlobalSocialPost {
  const createdAt = Number(raw.createdAt ?? raw.createdAtMs ?? Date.now());
  const postId = String(raw.postId || raw.id || `post_${createdAt}`);
  if (raw.kind === 'market' || raw.market || raw.itemId) {
    const itemId = (raw.itemId || raw.market?.productId || 'wheat') as ProductId;
    const itemName = raw.itemName || PRODUCTS[itemId]?.name || itemId;
    const quantity = Math.max(1, Math.round(Number(raw.quantity ?? raw.market?.qty ?? 1)));
    const priceCoins = Math.max(1, Math.round(Number(raw.priceCoins ?? raw.market?.price ?? 1)));
    const isSold = raw.status === 'sold' || Boolean(raw.market?.sold);
    const sellerId = String(raw.sellerId || raw.authorId || 'unknown');
    const sellerName = String(raw.sellerName || raw.authorName || 'ชาวสวน');
    return {
      ...raw,
      id: postId,
      postId,
      kind: 'market',
      authorId: sellerId,
      authorName: sellerName,
      sellerId,
      sellerName,
      itemId,
      itemName,
      quantity,
      priceCoins,
      status: isSold ? 'sold' : 'available',
      createdAt,
      createdAtMs: createdAt,
      market: {
        productId: itemId,
        qty: quantity,
        price: priceCoins,
        sold: isSold,
        buyerName: raw.buyerName || raw.market?.buyerName,
      },
    };
  }
  return {
    ...raw,
    id: postId,
    postId,
    createdAt,
    createdAtMs: createdAt,
  };
}

export function sortGlobalFeedPosts(posts: GlobalSocialPost[]): GlobalSocialPost[] {
  return [...posts].sort(
    (a, b) =>
      Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
      Number(b.createdAt ?? b.createdAtMs ?? 0) - Number(a.createdAt ?? a.createdAtMs ?? 0)
  );
}

export function loadGlobalSocialFeed(): GlobalSocialPost[] {
  const storage = safeGetStorage();
  if (!storage) return seedDefaultGlobalPosts();
  const cleanList = (arr: unknown[]): GlobalSocialPost[] =>
    arr
      .filter((p): p is GlobalSocialPost => Boolean(p) && typeof p === 'object')
      .map(normalizeGlobalPost)
      .filter((p) => !isRemovedPost(p))
      .map((p) => ({
        ...p,
        comments: Array.isArray(p.comments)
          ? p.comments.filter((c) => c && !isRemovedDemoId(c.authorId))
          : [],
      }));

  const raw = storage.getItem(GLOBAL_SOCIAL_FEED_STORAGE_KEY);
  if (raw) {
    const parsed = safeParseJson<unknown>(raw, []);
    if (Array.isArray(parsed)) {
      const normalized = cleanList(parsed);
      return sortGlobalFeedPosts(normalized);
    }
  }
  // One-time migration from legacy per-phone feed if present
  const legacy = safeParseJson<unknown>(storage.getItem(LEGACY_PHONE_FEED_KEY), null);
  const initial = Array.isArray(legacy) && legacy.length > 0 ? cleanList(legacy) : seedDefaultGlobalPosts();
  saveGlobalSocialFeed(initial);
  return sortGlobalFeedPosts(initial);
}

export function saveGlobalSocialFeed(posts: GlobalSocialPost[]): void {
  const storage = safeGetStorage();
  if (!storage) return;
  const trimmed = sortGlobalFeedPosts(posts.map(normalizeGlobalPost)).slice(0, MAX_GLOBAL_FEED_POSTS);
  try {
    storage.setItem(GLOBAL_SOCIAL_FEED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    const slim = trimmed.map((p, i) =>
      i > 4 && p.imageDataUrl ? { ...p, imageDataUrl: undefined } : p
    );
    try {
      storage.setItem(GLOBAL_SOCIAL_FEED_STORAGE_KEY, JSON.stringify(slim));
    } catch (err) {
      console.warn('[localSocial] Failed to save global social feed:', err);
    }
  }
  emitEvent(GLOBAL_FEED_UPDATED_EVENT, { count: trimmed.length });
  scheduleNeonStorePush('globalSocialFeed', trimmed);
}

export function prependGlobalSocialPost(post: GlobalSocialPost): GlobalSocialPost[] {
  const current = loadGlobalSocialFeed();
  const normalized = normalizeGlobalPost(post);
  const next = sortGlobalFeedPosts([normalized, ...current.filter((p) => p.id !== normalized.id)]);
  saveGlobalSocialFeed(next);
  return next;
}

export function updateGlobalSocialFeed(
  updater: (posts: GlobalSocialPost[]) => GlobalSocialPost[]
): GlobalSocialPost[] {
  const current = loadGlobalSocialFeed();
  const next = sortGlobalFeedPosts(updater(current));
  saveGlobalSocialFeed(next);
  return next;
}

export function toggleGlobalPostLike(postId: string, userId: string): GlobalSocialPost[] {
  const cleanUser = String(userId || 'local_player').trim();
  return updateGlobalSocialFeed((prev) =>
    prev.map((p) => {
      if (p.id !== postId && p.postId !== postId) return p;
      const existing = Array.isArray(p.likedByUserIds) ? p.likedByUserIds : [];
      const already = existing.includes(cleanUser);
      const nextIds = already ? existing.filter((id) => id !== cleanUser) : [...existing, cleanUser];
      const delta = already ? -1 : 1;
      return {
        ...p,
        likedByUserIds: nextIds,
        likedByMe: !already,
        likeCount: Math.max(0, (p.likeCount || 0) + delta),
      };
    })
  );
}

export function createGlobalTradeListing(params: {
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  sellerLevel: number;
  itemId: ProductId;
  quantity: number;
  priceCoins: number;
  caption?: string;
}): { post: GlobalSocialPost; feed: GlobalSocialPost[] } {
  const now = Date.now();
  const postId = `post_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const itemName = PRODUCTS[params.itemId]?.name || params.itemId;
  const quantity = Math.max(1, Math.round(params.quantity));
  const priceCoins = Math.max(1, Math.round(params.priceCoins));
  const post: GlobalSocialPost = {
    id: postId,
    postId,
    kind: 'market',
    authorId: params.sellerId,
    authorName: params.sellerName,
    authorAvatar: params.sellerAvatar,
    authorLevel: Math.max(1, params.sellerLevel),
    sellerId: params.sellerId,
    sellerName: params.sellerName,
    itemId: params.itemId,
    itemName,
    quantity,
    priceCoins,
    status: 'available',
    createdAt: now,
    createdAtMs: now,
    caption: (params.caption || '').trim() || `เปิดขาย ${itemName} ×${quantity} สดๆ จากฟาร์ม!`,
    likedByMe: false,
    likeCount: 0,
    comments: [],
    market: {
      productId: params.itemId,
      qty: quantity,
      price: priceCoins,
      sold: false,
    },
  };
  const feed = prependGlobalSocialPost(post);
  return { post, feed };
}

export function completeGlobalTradePurchase(params: {
  postId: string;
  buyerId: string;
  buyerName: string;
}):
  | { ok: true; post: GlobalSocialPost; feed: GlobalSocialPost[] }
  | { ok: false; error: string; feed: GlobalSocialPost[] } {
  const fresh = loadGlobalSocialFeed();
  const target = fresh.find((p) => p.id === params.postId || p.postId === params.postId);
  if (!target || target.kind !== 'market') {
    return { ok: false, error: 'ไม่พบโพสต์ขายของรายการนี้', feed: fresh };
  }
  const sellerId = target.sellerId || target.authorId;
  if (sellerId === params.buyerId) {
    return { ok: false, error: 'ไม่สามารถซื้อสินค้าของตัวเองได้', feed: fresh };
  }
  if (target.status === 'sold' || target.market?.sold) {
    return { ok: false, error: 'รายการนี้ถูกซื้อไปแล้ว', feed: fresh };
  }
  const soldAt = Date.now();
  const updatedPost: GlobalSocialPost = normalizeGlobalPost({
    ...target,
    status: 'sold',
    buyerId: params.buyerId,
    buyerName: params.buyerName,
    soldAt,
    market: {
      productId: (target.itemId || target.market?.productId || 'wheat') as ProductId,
      qty: target.quantity ?? target.market?.qty ?? 1,
      price: target.priceCoins ?? target.market?.price ?? 1,
      sold: true,
      buyerName: params.buyerName,
    },
  });
  const nextFeed = fresh.map((p) => (p.id === target.id ? updatedPost : p));
  saveGlobalSocialFeed(nextFeed);

  creditSellerInRegisteredUsers({
    sellerId,
    sellerName: updatedPost.sellerName || updatedPost.authorName,
    amount: updatedPost.priceCoins || updatedPost.market?.price || 0,
    itemName: updatedPost.itemName || PRODUCTS[updatedPost.itemId || 'wheat']?.name || 'สินค้า',
    quantity: updatedPost.quantity || updatedPost.market?.qty || 1,
    buyerName: params.buyerName,
  });

  return { ok: true, post: updatedPost, feed: nextFeed };
}
