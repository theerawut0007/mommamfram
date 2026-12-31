import fs from 'fs';
import path from 'path';
import { Pool, type PoolConfig } from 'pg';

export const ALLOWED_STORE_KEYS = new Set<string>([
  'globalEconomy',
  'liveEvents',
  'studioAssets',
  'studioPlacements',
  'globalSocialFeed',
  'npcConfig',
]);

export interface NeonPoolOptions {
  connectionString: string;
  max?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
}

/**
 * Normalizes a PostgreSQL connection string for Neon / Render.com.
 * - Detects local hosts so local Docker Postgres works without TLS.
 * - Enables standard TLS verification for remote Neon hosts unless sslmode=disable.
 */
export function buildNeonPoolConfig(rawUrl: string, overrides?: Partial<PoolConfig>): PoolConfig {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('DATABASE_URL is empty');
  }

  let isLocal = false;
  let sslDisabled = false;
  let normalizedUrl = trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
    if (sslMode === 'disable') {
      sslDisabled = true;
    } else if (
      !parsed.searchParams.has('uselibpqcompat') &&
      (sslMode === 'require' || sslMode === 'prefer' || sslMode === 'verify-ca')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
      normalizedUrl = parsed.toString();
    }
  } catch {
    // Let pg parse or fail cleanly on connect
  }

  const useSsl = !isLocal && !sslDisabled && process.env.PGSSLMODE !== 'disable';

  return {
    connectionString: normalizedUrl,
    ssl: useSsl ? { rejectUnauthorized: true } : false,
    max: overrides?.max ?? 10,
    idleTimeoutMillis: overrides?.idleTimeoutMillis ?? 30_000,
    connectionTimeoutMillis: overrides?.connectionTimeoutMillis ?? 10_000,
    ...overrides,
  };
}

export function getDatabaseUrl(): string {
  return (process.env.DATABASE_URL || '').trim();
}

export function isNeonConfigured(): boolean {
  const url = getDatabaseUrl();
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

export function isValidStoreKey(key: string): boolean {
  return ALLOWED_STORE_KEYS.has(key);
}

/**
 * Minimal embedded DDL mirroring src/db/schema.sql so bundled server.js works
 * cleanly on Render.com even if src/db/schema.sql is not copied next to dist.
 */
export const NEON_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  display_name TEXT NOT NULL,
  farm_name TEXT NOT NULL,
  friend_code TEXT NOT NULL,
  password_hash TEXT NOT NULL DEFAULT '',
  recovery_hash TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'player',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT,
  ban_expires_at BIGINT,
  muted_until_ms BIGINT,
  pending_coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  daily_streak INTEGER NOT NULL DEFAULT 0,
  last_daily_claim_key TEXT,
  friends JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked JSONB NOT NULL DEFAULT '[]'::jsonb,
  farm_state JSONB,
  mailbox JSONB NOT NULL DEFAULT '[]'::jsonb,
  likes_count INTEGER NOT NULL DEFAULT 0,
  waters_count INTEGER NOT NULL DEFAULT 0,
  liked_by_day JSONB NOT NULL DEFAULT '{}'::jsonb,
  watered_by_day JSONB NOT NULL DEFAULT '{}'::jsonb,
  guestbook JSONB NOT NULL DEFAULT '[]'::jsonb,
  npc_stand JSONB,
  npc_stand_day_key TEXT,
  npc_stand_bucket INTEGER,
  is_npc BOOLEAN NOT NULL DEFAULT FALSE,
  phone_number TEXT,
  updated_at_ms BIGINT NOT NULL,
  created_at_ms BIGINT NOT NULL,
  last_seen_ms BIGINT
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE users SET is_admin = TRUE WHERE role = 'admin' AND is_admin = FALSE;
UPDATE users SET role = 'admin' WHERE is_admin = TRUE AND role <> 'admin';
CREATE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_users_friend_code ON users (UPPER(friend_code));
CREATE INDEX IF NOT EXISTS idx_users_level ON users (level DESC);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone_number);
CREATE INDEX IF NOT EXISTS idx_users_is_admin ON users (is_admin) WHERE is_admin = TRUE;

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  created_at_ms BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_friend_requests_from ON friend_requests (from_user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_to ON friend_requests (to_user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  room TEXT NOT NULL DEFAULT 'global',
  from_user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player',
  sticker TEXT,
  text TEXT NOT NULL,
  created_at_ms BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_time ON chat_messages (room, created_at_ms DESC);

CREATE TABLE IF NOT EXISTS direct_messages (
  id TEXT PRIMARY KEY,
  client_msg_id TEXT,
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  receiver_id TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  text TEXT NOT NULL,
  sticker_id TEXT,
  invite JSONB,
  created_at_ms BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  is_read BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_dm_conversation_time ON direct_messages (conversation_id, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_dm_receiver_read ON direct_messages (receiver_id, is_read);

CREATE TABLE IF NOT EXISTS market_listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  seller_username TEXT NOT NULL,
  item_category TEXT NOT NULL DEFAULT 'product',
  item_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  price INTEGER NOT NULL,
  created_at_ms BIGINT NOT NULL,
  sold BOOLEAN NOT NULL DEFAULT FALSE,
  buyer_id TEXT,
  buyer_name TEXT,
  sold_at_ms BIGINT
);
CREATE INDEX IF NOT EXISTS idx_market_active_time ON market_listings (sold, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_market_seller ON market_listings (seller_id);

CREATE TABLE IF NOT EXISTS market_payouts (
  listing_id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  buyer_id TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  item_category TEXT NOT NULL DEFAULT 'product',
  item_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  claimed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at_ms BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payouts_seller ON market_payouts (seller_id, claimed);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  from_uid TEXT NOT NULL,
  from_username TEXT NOT NULL,
  from_name TEXT NOT NULL,
  to_uid TEXT NOT NULL,
  to_username TEXT NOT NULL,
  to_name TEXT NOT NULL,
  from_offer JSONB NOT NULL DEFAULT '{"coins":0,"products":{},"materials":{},"decor":{}}'::jsonb,
  to_offer JSONB NOT NULL DEFAULT '{"coins":0,"products":{},"materials":{},"decor":{}}'::jsonb,
  from_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  to_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open',
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trades_from ON trades (from_uid, updated_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_trades_to ON trades (to_uid, updated_at_ms DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_username TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at_ms BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON audit_logs (created_at_ms DESC);

CREATE TABLE IF NOT EXISTS server_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at_ms BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_server_sessions_user ON server_sessions (user_id);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at_ms BIGINT NOT NULL,
  admin_email TEXT,
  via_pin_portal BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions (user_id);

CREATE TABLE IF NOT EXISTS server_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS bank_accounts (
  user_id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at_ms BIGINT NOT NULL
);
`;

export interface NeonStoredUserRow {
  id: string;
  username: string;
  email?: string;
  displayName: string;
  farmName: string;
  friendCode: string;
  passwordHash: string;
  recoveryHash: string;
  role: 'player' | 'admin';
  isAdmin?: boolean;
  banned?: boolean;
  banReason?: string;
  banExpiresAt?: number | null;
  mutedUntilMs?: number;
  pendingCoins?: number;
  level: number;
  dailyStreak: number;
  lastDailyClaimKey: string | null;
  friends: string[];
  blocked: string[];
  farmState: Record<string, unknown> | null;
  mailbox?: unknown[];
  likesCount?: number;
  watersCount?: number;
  likedByDay?: Record<string, string[]>;
  wateredByDay?: Record<string, string[]>;
  guestbook?: unknown[];
  npcStand?: unknown[];
  npcStandDayKey?: string;
  npcStandBucket?: number;
  updatedAtMs: number;
  createdAtMs: number;
  lastSeenMs?: number;
  isNpc?: boolean;
  phoneNumber?: string;
}

export interface NeonFriendRequestRow {
  id: string;
  fromUserId: string;
  toUserId: string;
  createdAtMs: number;
}

export interface NeonChatRow {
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

export interface NeonDirectMessageRow {
  id: string;
  clientMsgId?: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  text: string;
  stickerId?: string;
  invite?: Record<string, unknown>;
  createdAtMs: number;
  status: 'sent' | 'delivered' | 'read';
  isRead: boolean;
}

export interface NeonMarketRow {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerUsername: string;
  itemCategory?: 'product' | 'material' | 'decor';
  itemId?: string;
  productId: string;
  qty: number;
  price: number;
  createdAtMs: number;
  sold: boolean;
  buyerId?: string;
  buyerName?: string;
  soldAtMs?: number;
}

export interface NeonMarketPayoutRow {
  listingId: string;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  itemCategory: 'product' | 'material' | 'decor';
  itemId: string;
  qty: number;
  amount: number;
  claimed: boolean;
  createdAtMs: number;
}

export interface NeonTradeOffer {
  coins: number;
  products: Record<string, number>;
  materials: Record<string, number>;
  decor: Record<string, number>;
}

export interface NeonTradeRow {
  id: string;
  participants: [string, string];
  fromUid: string;
  fromUsername: string;
  fromName: string;
  toUid: string;
  toUsername: string;
  toName: string;
  fromOffer: NeonTradeOffer;
  toOffer: NeonTradeOffer;
  fromAccepted: boolean;
  toAccepted: boolean;
  status: 'open' | 'completed' | 'cancelled';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface NeonAuditRow {
  id: string;
  actorUsername: string;
  action: string;
  target?: string;
  detail?: string;
  createdAtMs: number;
}

export interface NeonSessionRecord {
  userId: string;
  expiresAtMs: number;
}

export interface NeonAdminSessionRecord {
  userId: string;
  expiresAtMs: number;
  adminEmail?: string;
  viaPinPortal?: boolean;
}

export interface NeonHydratedDb {
  users: NeonStoredUserRow[];
  requests: NeonFriendRequestRow[];
  chat: NeonChatRow[];
  directMessages: NeonDirectMessageRow[];
  market: NeonMarketRow[];
  marketPayouts: NeonMarketPayoutRow[];
  trades: NeonTradeRow[];
  auditLogs: NeonAuditRow[];
  announcement: Record<string, unknown> | null;
  economyConfig: Record<string, unknown> | null;
  adminConfig: {
    passcodeHash: string | null;
    claimedByUserId: string | null;
    claimedAtMs: number | null;
  } | null;
  sessions: Record<string, NeonSessionRecord>;
  adminSessions: Record<string, NeonAdminSessionRecord>;
}

function toNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function toOptNum(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function toNullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toJsonObj(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

function toJsonArr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

export function mapDbRowToUser(r: Record<string, unknown>): NeonStoredUserRow {
  const isAdmin = Boolean(r.is_admin) || r.role === 'admin';
  return {
    id: String(r.id),
    username: String(r.username),
    email: typeof r.email === 'string' ? r.email : undefined,
    displayName: String(r.display_name || r.username),
    farmName: String(r.farm_name || 'ฟาร์มสุขใจ'),
    friendCode: String(r.friend_code || ''),
    passwordHash: String(r.password_hash || ''),
    recoveryHash: String(r.recovery_hash || ''),
    role: isAdmin ? 'admin' : 'player',
    isAdmin,
    banned: Boolean(r.banned),
    banReason: typeof r.ban_reason === 'string' ? r.ban_reason : undefined,
    banExpiresAt: toNullableNum(r.ban_expires_at),
    mutedUntilMs: toOptNum(r.muted_until_ms),
    pendingCoins: Math.max(0, Math.round(toNum(r.pending_coins, 0))),
    level: Math.max(1, Math.round(toNum(r.level, 1))),
    dailyStreak: Math.max(0, Math.round(toNum(r.daily_streak, 0))),
    lastDailyClaimKey: typeof r.last_daily_claim_key === 'string' ? r.last_daily_claim_key : null,
    friends: toJsonArr<string>(r.friends),
    blocked: toJsonArr<string>(r.blocked),
    farmState: toJsonObj(r.farm_state),
    mailbox: toJsonArr<unknown>(r.mailbox),
    likesCount: Math.max(0, Math.round(toNum(r.likes_count, 0))),
    watersCount: Math.max(0, Math.round(toNum(r.waters_count, 0))),
    likedByDay: (toJsonObj(r.liked_by_day) as Record<string, string[]>) || {},
    wateredByDay: (toJsonObj(r.watered_by_day) as Record<string, string[]>) || {},
    guestbook: toJsonArr<unknown>(r.guestbook),
    npcStand: Array.isArray(r.npc_stand) ? r.npc_stand : undefined,
    npcStandDayKey: typeof r.npc_stand_day_key === 'string' ? r.npc_stand_day_key : undefined,
    npcStandBucket: toOptNum(r.npc_stand_bucket),
    updatedAtMs: toNum(r.updated_at_ms, Date.now()),
    createdAtMs: toNum(r.created_at_ms, Date.now()),
    lastSeenMs: toOptNum(r.last_seen_ms),
    isNpc: Boolean(r.is_npc),
    phoneNumber: typeof r.phone_number === 'string' ? r.phone_number : undefined,
  };
}

export function mapDbRowToMarket(r: Record<string, unknown>): NeonMarketRow {
  const rawCat = String(r.item_category || 'product');
  const itemCategory: 'product' | 'material' | 'decor' =
    rawCat === 'material' || rawCat === 'decor' ? rawCat : 'product';
  const productId = String(r.product_id || r.item_id || '');
  return {
    id: String(r.id),
    sellerId: String(r.seller_id),
    sellerName: String(r.seller_name || ''),
    sellerUsername: String(r.seller_username || ''),
    itemCategory,
    itemId: String(r.item_id || productId),
    productId,
    qty: Math.max(1, Math.round(toNum(r.qty, 1))),
    price: Math.max(0, Math.round(toNum(r.price, 0))),
    createdAtMs: toNum(r.created_at_ms, Date.now()),
    sold: Boolean(r.sold),
    buyerId: typeof r.buyer_id === 'string' ? r.buyer_id : undefined,
    buyerName: typeof r.buyer_name === 'string' ? r.buyer_name : undefined,
    soldAtMs: toOptNum(r.sold_at_ms),
  };
}

export function mapDbRowToPayout(r: Record<string, unknown>): NeonMarketPayoutRow {
  const rawCat = String(r.item_category || 'product');
  const itemCategory: 'product' | 'material' | 'decor' =
    rawCat === 'material' || rawCat === 'decor' ? rawCat : 'product';
  return {
    listingId: String(r.listing_id),
    sellerId: String(r.seller_id),
    buyerId: String(r.buyer_id),
    buyerName: String(r.buyer_name || ''),
    itemCategory,
    itemId: String(r.item_id || ''),
    qty: Math.max(1, Math.round(toNum(r.qty, 1))),
    amount: Math.max(0, Math.round(toNum(r.amount, 0))),
    claimed: Boolean(r.claimed),
    createdAtMs: toNum(r.created_at_ms, Date.now()),
  };
}

function emptyOffer(): NeonTradeOffer {
  return { coins: 0, products: {}, materials: {}, decor: {} };
}

export function mapDbRowToTrade(r: Record<string, unknown>): NeonTradeRow {
  const fromUid = String(r.from_uid);
  const toUid = String(r.to_uid);
  const statusRaw = String(r.status || 'open');
  const status: 'open' | 'completed' | 'cancelled' =
    statusRaw === 'completed' || statusRaw === 'cancelled' ? statusRaw : 'open';
  const fromOfferObj = toJsonObj(r.from_offer);
  const toOfferObj = toJsonObj(r.to_offer);
  return {
    id: String(r.id),
    participants: [fromUid, toUid],
    fromUid,
    fromUsername: String(r.from_username || ''),
    fromName: String(r.from_name || ''),
    toUid,
    toUsername: String(r.to_username || ''),
    toName: String(r.to_name || ''),
    fromOffer: fromOfferObj ? (fromOfferObj as unknown as NeonTradeOffer) : emptyOffer(),
    toOffer: toOfferObj ? (toOfferObj as unknown as NeonTradeOffer) : emptyOffer(),
    fromAccepted: Boolean(r.from_accepted),
    toAccepted: Boolean(r.to_accepted),
    status,
    createdAtMs: toNum(r.created_at_ms, Date.now()),
    updatedAtMs: toNum(r.updated_at_ms, Date.now()),
  };
}

let pool: Pool | null = null;
let schemaReady = false;
let lastPersistPromise: Promise<void> = Promise.resolve();
let persistQueued = false;
let pendingSnapshotFn: (() => NeonHydratedDb) | null = null;
let lastPersistErrorAt = 0;

export function getNeonPool(): Pool | null {
  if (!isNeonConfigured()) return null;
  if (!pool) {
    pool = new Pool(buildNeonPoolConfig(getDatabaseUrl()));
    pool.on('error', (err) => {
      console.error('[Neon DB] Idle client error:', err.message);
    });
  }
  return pool;
}

export async function initNeonSchema(): Promise<boolean> {
  const p = getNeonPool();
  if (!p) return false;
  if (schemaReady) return true;
  try {
    // Prefer external schema.sql in dev when readable, otherwise use embedded SQL.
    let sqlText = NEON_SCHEMA_SQL;
    const schemaPath = path.resolve(process.cwd(), 'src', 'db', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      sqlText = fs.readFileSync(schemaPath, 'utf8');
    }
    await p.query(sqlText);
    schemaReady = true;
    return true;
  } catch (err) {
    console.error('[Neon DB] Schema initialization failed:', err instanceof Error ? err.message : String(err));
    throw new Error('Failed to initialize Neon database schema', { cause: err });
  }
}

export async function pingNeon(): Promise<boolean> {
  const p = getNeonPool();
  if (!p) return false;
  try {
    await p.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function loadHydratedDbFromNeon(): Promise<NeonHydratedDb | null> {
  const p = getNeonPool();
  if (!p) return null;
  await initNeonSchema();
  const now = Date.now();
  try {
    const [
      usersRes,
      reqRes,
      chatRes,
      dmRes,
      marketRes,
      payoutRes,
      tradeRes,
      auditRes,
      cfgRes,
      sessRes,
      adminSessRes,
    ] = await Promise.all([
      p.query('SELECT * FROM users ORDER BY created_at_ms ASC'),
      p.query('SELECT * FROM friend_requests ORDER BY created_at_ms ASC'),
      p.query('SELECT * FROM chat_messages ORDER BY created_at_ms ASC'),
      p.query('SELECT * FROM direct_messages ORDER BY created_at_ms ASC'),
      p.query('SELECT * FROM market_listings ORDER BY created_at_ms DESC LIMIT 200'),
      p.query('SELECT * FROM market_payouts ORDER BY created_at_ms DESC LIMIT 300'),
      p.query('SELECT * FROM trades ORDER BY updated_at_ms DESC LIMIT 200'),
      p.query('SELECT * FROM audit_logs ORDER BY created_at_ms DESC LIMIT 150'),
      p.query("SELECT key, value FROM server_config WHERE key IN ('announcement', 'economyConfig', 'adminConfig')"),
      p.query('SELECT token_hash, user_id, expires_at_ms FROM server_sessions WHERE expires_at_ms > $1', [now]),
      p.query('SELECT token_hash, user_id, expires_at_ms, admin_email, via_pin_portal FROM admin_sessions WHERE expires_at_ms > $1', [now]),
    ]);

    const cfgMap = new Map<string, unknown>();
    for (const row of cfgRes.rows) {
      cfgMap.set(String(row.key), row.value);
    }

    const sessions: Record<string, NeonSessionRecord> = {};
    for (const r of sessRes.rows) {
      sessions[String(r.token_hash)] = {
        userId: String(r.user_id),
        expiresAtMs: toNum(r.expires_at_ms, now),
      };
    }

    const adminSessions: Record<string, NeonAdminSessionRecord> = {};
    for (const r of adminSessRes.rows) {
      adminSessions[String(r.token_hash)] = {
        userId: String(r.user_id),
        expiresAtMs: toNum(r.expires_at_ms, now),
        adminEmail: typeof r.admin_email === 'string' ? r.admin_email : undefined,
        viaPinPortal: Boolean(r.via_pin_portal),
      };
    }

    const adminCfgRaw = toJsonObj(cfgMap.get('adminConfig'));
    const adminConfig = adminCfgRaw
      ? {
          passcodeHash: typeof adminCfgRaw.passcodeHash === 'string' ? adminCfgRaw.passcodeHash : null,
          claimedByUserId: typeof adminCfgRaw.claimedByUserId === 'string' ? adminCfgRaw.claimedByUserId : null,
          claimedAtMs: toNullableNum(adminCfgRaw.claimedAtMs),
        }
      : null;

    return {
      users: usersRes.rows.map((r) => mapDbRowToUser(r as Record<string, unknown>)),
      requests: reqRes.rows.map((r) => ({
        id: String(r.id),
        fromUserId: String(r.from_user_id),
        toUserId: String(r.to_user_id),
        createdAtMs: toNum(r.created_at_ms, now),
      })),
      chat: chatRes.rows.map((r) => ({
        id: String(r.id),
        room: String(r.room || 'global'),
        fromUserId: String(r.from_user_id),
        username: String(r.username || ''),
        displayName: String(r.display_name || ''),
        role: r.role === 'admin' ? 'admin' : 'player',
        sticker: typeof r.sticker === 'string' ? r.sticker : undefined,
        text: String(r.text || ''),
        createdAtMs: toNum(r.created_at_ms, now),
      })),
      directMessages: dmRes.rows.map((r) => ({
        id: String(r.id),
        clientMsgId: typeof r.client_msg_id === 'string' ? r.client_msg_id : undefined,
        conversationId: String(r.conversation_id),
        senderId: String(r.sender_id),
        senderName: String(r.sender_name || ''),
        receiverId: String(r.receiver_id),
        receiverName: String(r.receiver_name || ''),
        text: String(r.text || ''),
        stickerId: typeof r.sticker_id === 'string' ? r.sticker_id : undefined,
        invite: toJsonObj(r.invite) || undefined,
        createdAtMs: toNum(r.created_at_ms, now),
        status: r.status === 'read' ? 'read' : r.status === 'delivered' ? 'delivered' : 'sent',
        isRead: Boolean(r.is_read),
      })),
      market: marketRes.rows.map((r) => mapDbRowToMarket(r as Record<string, unknown>)),
      marketPayouts: payoutRes.rows.map((r) => mapDbRowToPayout(r as Record<string, unknown>)),
      trades: tradeRes.rows.map((r) => mapDbRowToTrade(r as Record<string, unknown>)),
      auditLogs: auditRes.rows
        .map((r) => ({
          id: String(r.id),
          actorUsername: String(r.actor_username || ''),
          action: String(r.action || ''),
          target: typeof r.target === 'string' ? r.target : undefined,
          detail: typeof r.detail === 'string' ? r.detail : undefined,
          createdAtMs: toNum(r.created_at_ms, now),
        }))
        .reverse(),
      announcement: toJsonObj(cfgMap.get('announcement')),
      economyConfig: toJsonObj(cfgMap.get('economyConfig')),
      adminConfig,
      sessions,
      adminSessions,
    };
  } catch (err) {
    console.error('[Neon DB] Failed loading initial state:', err instanceof Error ? err.message : String(err));
    throw new Error('Failed to load state from Neon database', { cause: err });
  }
}

export async function writeFullSnapshotToNeon(snapshot: NeonHydratedDb): Promise<void> {
  const p = getNeonPool();
  if (!p) return;
  const client = await p.connect();
  try {
    await client.query('BEGIN');

    // Upsert users
    const userIds: string[] = [];
    for (const u of snapshot.users) {
      userIds.push(u.id);
      const userIsAdmin = Boolean(u.isAdmin || u.role === 'admin');
      await client.query(
        `INSERT INTO users (
          id, username, email, display_name, farm_name, friend_code,
          password_hash, recovery_hash, role, is_admin, banned, ban_reason, ban_expires_at,
          muted_until_ms, pending_coins, level, daily_streak, last_daily_claim_key,
          friends, blocked, farm_state, mailbox, likes_count, waters_count,
          liked_by_day, watered_by_day, guestbook, npc_stand, npc_stand_day_key,
          npc_stand_bucket, is_npc, phone_number, updated_at_ms, created_at_ms, last_seen_ms
        ) VALUES (
          $1,$2,$3,$4,$5,$6,
          $7,$8,$9,$10,$11,$12,$13,
          $14,$15,$16,$17,$18,
          $19::jsonb,$20::jsonb,$21::jsonb,$22::jsonb,$23,$24,
          $25::jsonb,$26::jsonb,$27::jsonb,$28::jsonb,$29,
          $30,$31,$32,$33,$34,$35
        )
        ON CONFLICT (id) DO UPDATE SET
          username = EXCLUDED.username,
          email = EXCLUDED.email,
          display_name = EXCLUDED.display_name,
          farm_name = EXCLUDED.farm_name,
          friend_code = EXCLUDED.friend_code,
          password_hash = EXCLUDED.password_hash,
          recovery_hash = EXCLUDED.recovery_hash,
          role = EXCLUDED.role,
          is_admin = EXCLUDED.is_admin,
          banned = EXCLUDED.banned,
          ban_reason = EXCLUDED.ban_reason,
          ban_expires_at = EXCLUDED.ban_expires_at,
          muted_until_ms = EXCLUDED.muted_until_ms,
          pending_coins = EXCLUDED.pending_coins,
          level = EXCLUDED.level,
          daily_streak = EXCLUDED.daily_streak,
          last_daily_claim_key = EXCLUDED.last_daily_claim_key,
          friends = EXCLUDED.friends,
          blocked = EXCLUDED.blocked,
          farm_state = EXCLUDED.farm_state,
          mailbox = EXCLUDED.mailbox,
          likes_count = EXCLUDED.likes_count,
          waters_count = EXCLUDED.waters_count,
          liked_by_day = EXCLUDED.liked_by_day,
          watered_by_day = EXCLUDED.watered_by_day,
          guestbook = EXCLUDED.guestbook,
          npc_stand = EXCLUDED.npc_stand,
          npc_stand_day_key = EXCLUDED.npc_stand_day_key,
          npc_stand_bucket = EXCLUDED.npc_stand_bucket,
          is_npc = EXCLUDED.is_npc,
          phone_number = EXCLUDED.phone_number,
          updated_at_ms = EXCLUDED.updated_at_ms,
          last_seen_ms = EXCLUDED.last_seen_ms`,
        [
          u.id,
          u.username,
          u.email ?? null,
          u.displayName,
          u.farmName,
          u.friendCode,
          u.passwordHash || '',
          u.recoveryHash || '',
          userIsAdmin ? 'admin' : 'player',
          userIsAdmin,
          Boolean(u.banned),
          u.banReason ?? null,
          u.banExpiresAt ?? null,
          u.mutedUntilMs ?? null,
          Math.max(0, Math.round(u.pendingCoins || 0)),
          Math.max(1, Math.round(u.level || 1)),
          Math.max(0, Math.round(u.dailyStreak || 0)),
          u.lastDailyClaimKey ?? null,
          JSON.stringify(u.friends || []),
          JSON.stringify(u.blocked || []),
          u.farmState ? JSON.stringify(u.farmState) : null,
          JSON.stringify(u.mailbox || []),
          Math.max(0, Math.round(u.likesCount || 0)),
          Math.max(0, Math.round(u.watersCount || 0)),
          JSON.stringify(u.likedByDay || {}),
          JSON.stringify(u.wateredByDay || {}),
          JSON.stringify(u.guestbook || []),
          u.npcStand ? JSON.stringify(u.npcStand) : null,
          u.npcStandDayKey ?? null,
          u.npcStandBucket ?? null,
          Boolean(u.isNpc),
          u.phoneNumber ?? null,
          Math.round(u.updatedAtMs || Date.now()),
          Math.round(u.createdAtMs || Date.now()),
          u.lastSeenMs ? Math.round(u.lastSeenMs) : null,
        ]
      );
    }
    if (userIds.length > 0) {
      await client.query('DELETE FROM users WHERE NOT (id = ANY($1::text[]))', [userIds]);
    }

    // Replace friend_requests cleanly
    await client.query('DELETE FROM friend_requests');
    for (const r of snapshot.requests) {
      await client.query(
        'INSERT INTO friend_requests (id, from_user_id, to_user_id, created_at_ms) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING',
        [r.id, r.fromUserId, r.toUserId, Math.round(r.createdAtMs || Date.now())]
      );
    }

    // Replace chat_messages (bounded)
    await client.query('DELETE FROM chat_messages');
    for (const m of snapshot.chat.slice(-120)) {
      await client.query(
        `INSERT INTO chat_messages (id, room, from_user_id, username, display_name, role, sticker, text, created_at_ms)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO NOTHING`,
        [m.id, m.room, m.fromUserId, m.username, m.displayName, m.role, m.sticker ?? null, m.text, Math.round(m.createdAtMs)]
      );
    }

    // Replace direct_messages (bounded)
    await client.query('DELETE FROM direct_messages');
    for (const d of snapshot.directMessages.slice(-1000)) {
      await client.query(
        `INSERT INTO direct_messages (id, client_msg_id, conversation_id, sender_id, sender_name, receiver_id, receiver_name, text, sticker_id, invite, created_at_ms, status, is_read)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13)
         ON CONFLICT (id) DO NOTHING`,
        [
          d.id,
          d.clientMsgId ?? null,
          d.conversationId,
          d.senderId,
          d.senderName,
          d.receiverId,
          d.receiverName,
          d.text,
          d.stickerId ?? null,
          d.invite ? JSON.stringify(d.invite) : null,
          Math.round(d.createdAtMs),
          d.status,
          Boolean(d.isRead),
        ]
      );
    }

    // Upsert market_listings
    const marketIds: string[] = [];
    for (const l of snapshot.market.slice(-200)) {
      marketIds.push(l.id);
      const cat = l.itemCategory || 'product';
      const itemId = l.itemId || l.productId;
      await client.query(
        `INSERT INTO market_listings (id, seller_id, seller_name, seller_username, item_category, item_id, product_id, qty, price, created_at_ms, sold, buyer_id, buyer_name, sold_at_ms)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO UPDATE SET
           sold = EXCLUDED.sold,
           buyer_id = EXCLUDED.buyer_id,
           buyer_name = EXCLUDED.buyer_name,
           sold_at_ms = EXCLUDED.sold_at_ms`,
        [
          l.id,
          l.sellerId,
          l.sellerName,
          l.sellerUsername,
          cat,
          itemId,
          l.productId || itemId,
          Math.round(l.qty),
          Math.round(l.price),
          Math.round(l.createdAtMs),
          Boolean(l.sold),
          l.buyerId ?? null,
          l.buyerName ?? null,
          l.soldAtMs ? Math.round(l.soldAtMs) : null,
        ]
      );
    }
    if (marketIds.length > 0) {
      await client.query('DELETE FROM market_listings WHERE NOT (id = ANY($1::text[]))', [marketIds]);
    } else {
      await client.query('DELETE FROM market_listings');
    }

    // Upsert market_payouts
    for (const pay of snapshot.marketPayouts.slice(-300)) {
      await client.query(
        `INSERT INTO market_payouts (listing_id, seller_id, buyer_id, buyer_name, item_category, item_id, qty, amount, claimed, created_at_ms)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (listing_id) DO UPDATE SET claimed = EXCLUDED.claimed`,
        [
          pay.listingId,
          pay.sellerId,
          pay.buyerId,
          pay.buyerName,
          pay.itemCategory,
          pay.itemId,
          Math.round(pay.qty),
          Math.round(pay.amount),
          Boolean(pay.claimed),
          Math.round(pay.createdAtMs),
        ]
      );
    }

    // Upsert trades
    for (const tr of snapshot.trades.slice(-200)) {
      await client.query(
        `INSERT INTO trades (id, from_uid, from_username, from_name, to_uid, to_username, to_name, from_offer, to_offer, from_accepted, to_accepted, status, created_at_ms, updated_at_ms)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO UPDATE SET
           from_offer = EXCLUDED.from_offer,
           to_offer = EXCLUDED.to_offer,
           from_accepted = EXCLUDED.from_accepted,
           to_accepted = EXCLUDED.to_accepted,
           status = EXCLUDED.status,
           updated_at_ms = EXCLUDED.updated_at_ms`,
        [
          tr.id,
          tr.fromUid,
          tr.fromUsername,
          tr.fromName,
          tr.toUid,
          tr.toUsername,
          tr.toName,
          JSON.stringify(tr.fromOffer),
          JSON.stringify(tr.toOffer),
          Boolean(tr.fromAccepted),
          Boolean(tr.toAccepted),
          tr.status,
          Math.round(tr.createdAtMs),
          Math.round(tr.updatedAtMs),
        ]
      );
    }

    // Replace audit_logs (bounded)
    await client.query('DELETE FROM audit_logs');
    for (const a of snapshot.auditLogs.slice(-150)) {
      await client.query(
        `INSERT INTO audit_logs (id, actor_username, action, target, detail, created_at_ms)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO NOTHING`,
        [a.id, a.actorUsername, a.action, a.target ?? null, a.detail ?? null, Math.round(a.createdAtMs)]
      );
    }

    // Sync sessions (only active)
    await client.query('DELETE FROM server_sessions');
    for (const [tokenHash, rec] of Object.entries(snapshot.sessions)) {
      await client.query(
        'INSERT INTO server_sessions (token_hash, user_id, expires_at_ms) VALUES ($1,$2,$3) ON CONFLICT (token_hash) DO NOTHING',
        [tokenHash, rec.userId, Math.round(rec.expiresAtMs)]
      );
    }

    await client.query('DELETE FROM admin_sessions');
    for (const [tokenHash, rec] of Object.entries(snapshot.adminSessions)) {
      await client.query(
        'INSERT INTO admin_sessions (token_hash, user_id, expires_at_ms, admin_email, via_pin_portal) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (token_hash) DO NOTHING',
        [tokenHash, rec.userId, Math.round(rec.expiresAtMs), rec.adminEmail ?? null, Boolean(rec.viaPinPortal)]
      );
    }

    // Sync server_config entries
    const nowCfg = Date.now();
    if (snapshot.announcement) {
      await client.query(
        `INSERT INTO server_config (key, value, updated_at_ms) VALUES ('announcement', $1::jsonb, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at_ms = EXCLUDED.updated_at_ms`,
        [JSON.stringify(snapshot.announcement), nowCfg]
      );
    } else {
      await client.query("DELETE FROM server_config WHERE key = 'announcement'");
    }
    if (snapshot.economyConfig) {
      await client.query(
        `INSERT INTO server_config (key, value, updated_at_ms) VALUES ('economyConfig', $1::jsonb, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at_ms = EXCLUDED.updated_at_ms`,
        [JSON.stringify(snapshot.economyConfig), nowCfg]
      );
    }
    if (snapshot.adminConfig) {
      await client.query(
        `INSERT INTO server_config (key, value, updated_at_ms) VALUES ('adminConfig', $1::jsonb, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at_ms = EXCLUDED.updated_at_ms`,
        [JSON.stringify(snapshot.adminConfig), nowCfg]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw new Error('Failed to persist snapshot to Neon database', { cause: err });
  } finally {
    client.release();
  }
}

/**
 * Serialized background persistence scheduler so rapid mutations coalesce into
 * single atomic PostgreSQL transactions without racing each other.
 */
export function scheduleNeonPersist(snapshotProvider: () => NeonHydratedDb): void {
  if (!isNeonConfigured()) return;
  pendingSnapshotFn = snapshotProvider;
  if (persistQueued) return;
  persistQueued = true;

  lastPersistPromise = lastPersistPromise
    .then(async () => {
      // Brief coalesce window to batch bursts of mutations cleanly
      await new Promise((resolve) => setTimeout(resolve, 120));
      persistQueued = false;
      const fn = pendingSnapshotFn;
      pendingSnapshotFn = null;
      if (!fn) return;
      await writeFullSnapshotToNeon(fn());
    })
    .catch((err) => {
      persistQueued = false;
      const now = Date.now();
      if (now - lastPersistErrorAt > 15_000) {
        lastPersistErrorAt = now;
        console.error('[Neon DB] Persist error:', err instanceof Error ? err.message : String(err));
      }
    });
}

export async function flushNeonPersist(): Promise<void> {
  if (!isNeonConfigured()) return;
  if (pendingSnapshotFn) {
    const fn = pendingSnapshotFn;
    pendingSnapshotFn = null;
    persistQueued = false;
    await writeFullSnapshotToNeon(fn());
  }
  await lastPersistPromise;
}

export async function getServerConfigValue<T = unknown>(key: string): Promise<T | null> {
  const p = getNeonPool();
  if (!p) return null;
  try {
    const res = await p.query('SELECT value FROM server_config WHERE key = $1', [key]);
    if (!res.rows.length) return null;
    return res.rows[0].value as T;
  } catch (err) {
    console.error('[Neon DB] Config read error:', err instanceof Error ? err.message : String(err));
    throw new Error('Database read error', { cause: err });
  }
}

export async function setServerConfigValue(key: string, value: unknown): Promise<void> {
  const p = getNeonPool();
  if (!p) return;
  try {
    await p.query(
      `INSERT INTO server_config (key, value, updated_at_ms) VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at_ms = EXCLUDED.updated_at_ms`,
      [key, JSON.stringify(value), Date.now()]
    );
  } catch (err) {
    console.error('[Neon DB] Config write error:', err instanceof Error ? err.message : String(err));
    throw new Error('Database write error', { cause: err });
  }
}

export async function getBankAccountFromNeon<T = unknown>(userId: string): Promise<T | null> {
  const p = getNeonPool();
  if (!p) return null;
  try {
    const res = await p.query('SELECT data FROM bank_accounts WHERE user_id = $1', [userId]);
    if (!res.rows.length) return null;
    return res.rows[0].data as T;
  } catch (err) {
    console.error('[Neon DB] Bank read error:', err instanceof Error ? err.message : String(err));
    throw new Error('Database read error', { cause: err });
  }
}

export async function setBankAccountInNeon(userId: string, data: unknown): Promise<void> {
  const p = getNeonPool();
  if (!p) return;
  try {
    await p.query(
      `INSERT INTO bank_accounts (user_id, data, updated_at_ms) VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at_ms = EXCLUDED.updated_at_ms`,
      [userId, JSON.stringify(data), Date.now()]
    );
  } catch (err) {
    console.error('[Neon DB] Bank write error:', err instanceof Error ? err.message : String(err));
    throw new Error('Database write error', { cause: err });
  }
}

export type NeonUserFlagResult =
  | { status: 'found'; isAdmin: boolean; role: 'player' | 'admin' }
  | { status: 'missing' }
  | { status: 'error' };

export function isDirectDeletePruneCandidate(
  user: { isNpc?: boolean; createdAtMs?: number },
  nowMs = Date.now(),
  graceMs = 5_000
): boolean {
  if (user.isNpc) return false;
  const created = Number(user.createdAtMs || 0);
  if (created > 0 && nowMs - created < graceMs) return false;
  return true;
}

export async function checkUserInNeon(userId: string): Promise<NeonUserFlagResult> {
  const p = getNeonPool();
  if (!p) return { status: 'error' };
  try {
    const res = await p.query('SELECT is_admin, role FROM users WHERE id = $1 LIMIT 1', [userId]);
    if (!res.rows.length) return { status: 'missing' };
    const r = res.rows[0] as { is_admin?: boolean; role?: string };
    const isAdmin = Boolean(r.is_admin) || r.role === 'admin';
    return { status: 'found', isAdmin, role: isAdmin ? 'admin' : 'player' };
  } catch (err) {
    console.error('[Neon DB] User check error:', err instanceof Error ? err.message : String(err));
    return { status: 'error' };
  }
}

export async function fetchUserAdminFlagFromNeon(
  userId: string
): Promise<{ isAdmin: boolean; role: 'player' | 'admin' } | null> {
  const res = await checkUserInNeon(userId);
  return res.status === 'found' ? { isAdmin: res.isAdmin, role: res.role } : null;
}

export async function fetchExistingUserIdsFromNeon(): Promise<Set<string> | null> {
  const p = getNeonPool();
  if (!p) return null;
  try {
    const res = await p.query('SELECT id FROM users');
    const set = new Set<string>();
    for (const r of res.rows) {
      if (r && typeof r.id === 'string') set.add(r.id);
    }
    return set;
  } catch (err) {
    console.error('[Neon DB] User IDs read error:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function deleteUserCascadeFromNeon(
  userId: string
): Promise<{ deleted: boolean; affectedTables: Record<string, number> }> {
  const p = getNeonPool();
  if (!p) return { deleted: false, affectedTables: {} };
  const client = await p.connect();
  const affectedTables: Record<string, number> = {};
  try {
    await client.query('BEGIN');

    const cleanupQueries: Array<[string, string]> = [
      ['server_sessions', 'DELETE FROM server_sessions WHERE user_id = $1'],
      ['admin_sessions', 'DELETE FROM admin_sessions WHERE user_id = $1'],
      ['bank_accounts', 'DELETE FROM bank_accounts WHERE user_id = $1'],
      ['friend_requests', 'DELETE FROM friend_requests WHERE from_user_id = $1 OR to_user_id = $1'],
      ['direct_messages', 'DELETE FROM direct_messages WHERE sender_id = $1 OR receiver_id = $1'],
      ['chat_messages', 'DELETE FROM chat_messages WHERE from_user_id = $1'],
      ['market_payouts', 'DELETE FROM market_payouts WHERE seller_id = $1 OR buyer_id = $1'],
      ['market_listings', 'DELETE FROM market_listings WHERE seller_id = $1'],
      ['trades', 'DELETE FROM trades WHERE from_uid = $1 OR to_uid = $1'],
    ];

    for (const [table, sql] of cleanupQueries) {
      const r = await client.query(sql, [userId]);
      affectedTables[table] = r.rowCount ?? 0;
    }

    const friendsRes = await client.query(
      `UPDATE users
       SET friends = COALESCE((SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(friends) AS elem WHERE elem <> $1), '[]'::jsonb)
       WHERE friends ? $1`,
      [userId]
    );
    affectedTables.friends_refs = friendsRes.rowCount ?? 0;

    const blockedRes = await client.query(
      `UPDATE users
       SET blocked = COALESCE((SELECT jsonb_agg(elem) FROM jsonb_array_elements_text(blocked) AS elem WHERE elem <> $1), '[]'::jsonb)
       WHERE blocked ? $1`,
      [userId]
    );
    affectedTables.blocked_refs = blockedRes.rowCount ?? 0;

    const userDel = await client.query('DELETE FROM users WHERE id = $1', [userId]);
    affectedTables.users = userDel.rowCount ?? 0;

    await client.query('COMMIT');
    return { deleted: (userDel.rowCount ?? 0) > 0, affectedTables };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[Neon DB] Cascade user delete failed:', err instanceof Error ? err.message : String(err));
    throw new Error('Failed to delete user from Neon database', { cause: err });
  } finally {
    client.release();
  }
}

export async function setUserAdminFlagInNeon(userId: string, isAdmin: boolean): Promise<boolean> {
  const p = getNeonPool();
  if (!p) return false;
  try {
    const role = isAdmin ? 'admin' : 'player';
    const res = await p.query(
      'UPDATE users SET is_admin = $2, role = $3, updated_at_ms = $4 WHERE id = $1',
      [userId, Boolean(isAdmin), role, Date.now()]
    );
    return (res.rowCount ?? 0) > 0;
  } catch (err) {
    console.error('[Neon DB] Admin flag write error:', err instanceof Error ? err.message : String(err));
    return false;
  }
}

export async function closeNeonPool(): Promise<void> {
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
    schemaReady = false;
  }
}
