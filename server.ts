import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import {
  checkUserInNeon,
  closeNeonPool,
  deleteUserCascadeFromNeon,
  fetchExistingUserIdsFromNeon,
  fetchUserAdminFlagFromNeon,
  flushNeonPersist,
  getBankAccountFromNeon,
  getServerConfigValue,
  initNeonSchema,
  isDirectDeletePruneCandidate,
  isNeonConfigured,
  isValidStoreKey,
  loadHydratedDbFromNeon,
  pingNeon,
  scheduleNeonPersist,
  setBankAccountInNeon,
  setServerConfigValue,
  setUserAdminFlagInNeon,
  type NeonHydratedDb,
  type NeonMarketPayoutRow,
  type NeonTradeOffer,
  type NeonTradeRow,
} from './src/db/neon.ts';
import { DAILY_REWARDS, WEATHER_CYCLE_SEC, computeWorldClock } from './src/shared/worldClock.ts';
import {
  MATERIALS,
  ORE_IDS,
  PLACEABLES,
  PRODUCTS,
  createInitialItems,
  createInitialSaveState,
  isEventPlaceable,
  isEventProduct,
} from './src/game/data.ts';
import {
  DEFAULT_ECONOMY_CONFIG,
  sanitizeEconomyConfig,
  type GlobalEconomyConfig,
} from './src/shared/economyConfig.ts';
import type {
  MaterialId,
  OreId,
  PlaceableKind,
  PlacedItem,
  ProductId,
  RoadsideSlot,
  SaveState,
  ZoneId,
} from './src/game/types.ts';
import {
  LUNG_PHONE_NUMBER,
  NPC_LUNG_ID,
  derivePhoneNumber,
  makeConversationId,
} from './src/shared/phoneSystem.ts';
import {
  ADMIN_VERIFICATION_PIN,
  applyClawbackAmount,
  clampNonNegativeInt,
  computeBanExpiresAt,
  isBanActive,
  normalizeAdminPin,
  type BanDurationKey,
  type BanInfo,
} from './src/shared/adminAuth.ts';

const MAX_MAILBOX_MESSAGES = 100;
const MAX_DIRECT_MESSAGES = 1000;

const PORT = Number(process.env.PORT || 3000);
const MAX_FRIENDS = 50;
const MAX_OUTGOING_PENDING = 10;
const MAX_INCOMING_PENDING = 20;
const TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const ADMIN_TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const SESSION_RENEW_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;
const ALLOWED_STICKERS = new Set(['heart', 'sun', 'flower', 'star', 'gift']);
const MAX_GLOBAL_CHAT = 80;
const MAX_ROOM_CHAT = 40;
const MAX_MARKET_LISTINGS = 100;
const MAX_AUDIT_LOGS = 150;

const ALLOWED_KINDS = new Set<string>(Object.keys(PLACEABLES));
const ALLOWED_ORES = new Set<string>(ORE_IDS);

const AVATAR_COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316'];

export interface GuestbookEntry {
  id: string;
  fromUserId: string;
  fromName: string;
  sticker: string;
  message: string;
  createdAtMs: number;
}

export interface ChatMessage {
  id: string;
  room: string; // 'global' | 'farm:<ownerId>'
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
  itemCategory?: 'product' | 'material' | 'decor';
  itemId?: string;
  productId: ProductId;
  qty: number;
  price: number;
  createdAtMs: number;
  sold: boolean;
  buyerId?: string;
  buyerName?: string;
  soldAtMs?: number;
}

export interface AdminAuditEntry {
  id: string;
  actorUsername: string;
  action: string;
  target?: string;
  detail?: string;
  createdAtMs: number;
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

export interface MailboxReward {
  coins?: number;
  diamonds?: number;
  exp?: number;
  level?: number;
  lures?: number;
  products?: Partial<Record<ProductId, number>>;
  materials?: Partial<Record<MaterialId, number>>;
  ores?: Partial<Record<OreId, number>>;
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

interface StoredUser {
  id: string;
  username: string; // lowercase unique handle (no email required)
  email?: string; // legacy optional field kept only for seamless migration
  displayName: string;
  farmName: string;
  friendCode: string;
  passwordHash: string; // scrypt hash of 6-digit PIN (or legacy password)
  recoveryHash: string; // scrypt hash of 8-char recovery code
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
  farmState: SaveState | null;
  mailbox?: MailboxMessage[];
  likesCount?: number;
  watersCount?: number;
  likedByDay?: Record<string, string[]>;
  wateredByDay?: Record<string, string[]>;
  guestbook?: GuestbookEntry[];
  npcStand?: RoadsideSlot[];
  npcStandDayKey?: string;
  npcStandBucket?: number;
  updatedAtMs: number;
  createdAtMs: number;
  lastSeenMs?: number;
  isNpc?: boolean;
  phoneNumber?: string;
}

export interface ServerDirectMessage {
  id: string;
  clientMsgId?: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  text: string;
  stickerId?: string;
  invite?: {
    type: 'visit_farm' | 'buy_stand';
    farmName: string;
    level: number;
  };
  createdAtMs: number;
  status: 'sent' | 'delivered' | 'read';
  isRead: boolean;
}

interface ServerCallState {
  callId: string;
  callerId: string;
  callerName: string;
  callerPhone: string;
  callerAvatar: string;
  calleeId: string;
  calleeName: string;
  calleePhone: string;
  status: 'ringing' | 'active';
  heldByUserId: string | null;
  createdAtMs: number;
  acceptedAtMs: number | null;
  ringTimeout: ReturnType<typeof setTimeout> | null;
}

interface StoredFriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  createdAtMs: number;
}

interface PersistedDb {
  version: number;
  users: StoredUser[];
  requests: StoredFriendRequest[];
  chat: ChatMessage[];
  directMessages?: ServerDirectMessage[];
  market: MarketListing[];
  marketPayouts?: NeonMarketPayoutRow[];
  trades?: NeonTradeRow[];
  auditLogs: AdminAuditEntry[];
  announcement: ServerAnnouncement | null;
  economyConfig: GlobalEconomyConfig;
  adminConfig: {
    passcodeHash: string | null;
    claimedByUserId: string | null;
    claimedAtMs: number | null;
  };
  sessions?: Record<string, SessionRecord>;
  adminSessions?: Record<string, AdminSessionRecord>;
}

interface SessionRecord {
  userId: string;
  expiresAtMs: number;
}

interface AdminSessionRecord {
  userId: string;
  expiresAtMs: number;
  adminEmail?: string;
  viaPinPortal?: boolean;
}

interface ConnectedClient {
  ws: WebSocket;
  connId: string;
  userId: string;
  username: string;
  displayName: string;
  farmName: string;
  level: number;
  role: 'player' | 'admin';
  avatarColor: string;
  phoneNumber: string;
  room: string; // 'lobby' | 'farm:<ownerId>'
  pos: { x: number; z: number };
  connectedAtMs: number;
  lastChatMs: number;
  lastDmMs: number;
  lastMoveMs: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'farm-server-store.json');
if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path');
}

// Persistent session maps keyed strictly by SHA-256 hash of bearer tokens (hydrated from store)
const sessions = new Map<string, SessionRecord>();
const adminSessions = new Map<string, AdminSessionRecord>();
// Server-side Email + 6-digit PIN Admin Portal lockout tracker (3 strikes -> 60s lockout)
const adminPinLockouts = new Map<string, { failedAttempts: number; lockedUntilMs: number }>();
// Simple rate limiter keyed by bucket (ip+action)
const rateBuckets = new Map<string, { count: number; resetAtMs: number }>();
// Connected real-time WebSocket clients
const liveClients = new Map<string, ConnectedClient>();
// Active server-tracked voice calls & reconnect grace timers
const activeCalls = new Map<string, ServerCallState>();
const callDisconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();

function checkRateLimit(key: string, maxAttempts: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAtMs <= now) {
    rateBuckets.set(key, { count: 1, resetAtMs: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAtMs - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim().slice(0, 64);
  return (req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function hashSecret(raw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(raw: string, stored: string): boolean {
  if (!stored || !raw) return false;
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(raw, salt, 32);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function isValidUsername(u: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(u);
}

function isValidPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/[<>]/g, '').slice(0, maxLen);
}

function genFriendCode(existing: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = 'SV-';
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `SV-${crypto.randomInt(1000, 9999)}`;
}

function genRecoveryCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[crypto.randomInt(chars.length)];
  }
  return out;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function isAdminPasscodeConfigured(): boolean {
  return getEnvAdminPasscode().length > 0 || !!db.adminConfig.passcodeHash;
}

function verifyAdminPasscode(raw: string): boolean {
  const cleanedPin = normalizeAdminPin(raw);
  if (cleanedPin === ADMIN_VERIFICATION_PIN) {
    return true;
  }
  const envPass = getEnvAdminPasscode();
  if (envPass.length > 0) {
    // Timing-safe comparison for env-configured admin passcode
    const a = Buffer.from(crypto.createHash('sha256').update(raw).digest());
    const b = Buffer.from(crypto.createHash('sha256').update(envPass).digest());
    return crypto.timingSafeEqual(a, b);
  }
  if (!db.adminConfig.passcodeHash) return false;
  return verifySecret(raw, db.adminConfig.passcodeHash);
}

// Authorized Admin Portal whitelist (sole active admin email + exact 6-digit PIN "040749").
// Expected PIN is strictly the 6-character string "040749" (leading zero preserved).
const DEFAULT_ADMIN_PORTAL_EMAILS = ['let009559@gmail.com'];
const DEFAULT_ADMIN_PORTAL_PIN = ADMIN_VERIFICATION_PIN;
const ADMIN_PIN_MAX_ATTEMPTS = 3;
const ADMIN_PIN_LOCKOUT_MS = 60_000;

function getAuthorizedAdminEntries(): Array<{ email: string; expectedPin: string }> {
  const envEmail = (process.env.ADMIN_PORTAL_EMAIL || '').trim().toLowerCase();
  const envPin = normalizeAdminPin(process.env.ADMIN_PORTAL_PIN || '');
  if (envEmail && /^\d{6}$/.test(envPin)) {
    return [{ email: envEmail, expectedPin: envPin }];
  }
  return DEFAULT_ADMIN_PORTAL_EMAILS.map((email) => ({
    email,
    expectedPin: DEFAULT_ADMIN_PORTAL_PIN,
  }));
}

function verifyAdminPortalCredentials(emailRaw: string, pinRaw: string): { ok: boolean; email: string } {
  const email = (emailRaw || DEFAULT_ADMIN_PORTAL_EMAILS[0]).trim().toLowerCase();
  const normalizedPin = normalizeAdminPin(pinRaw);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !/^\d{6}$/.test(normalizedPin)) {
    return { ok: false, email };
  }
  const entries = getAuthorizedAdminEntries();
  let matched = false;
  for (const entry of entries) {
    const emailBufA = Buffer.from(crypto.createHash('sha256').update(email).digest());
    const emailBufB = Buffer.from(crypto.createHash('sha256').update(entry.email).digest());
    const emailOk = crypto.timingSafeEqual(emailBufA, emailBufB);
    const pinBufA = Buffer.from(normalizedPin, 'utf8');
    const pinBufB = Buffer.from(entry.expectedPin, 'utf8');
    const pinOk =
      pinBufA.length === pinBufB.length && crypto.timingSafeEqual(pinBufA, pinBufB);
    if (emailOk && pinOk) {
      matched = true;
    }
  }
  return { ok: matched, email };
}

function makePinPortalPrincipal(adminEmail: string): StoredUser {
  const now = Date.now();
  return {
    id: `pin_admin:${hashToken(adminEmail).slice(0, 12)}`,
    username: adminEmail,
    email: adminEmail,
    displayName: adminEmail,
    farmName: 'Admin Portal',
    friendCode: 'ADMIN',
    passwordHash: '',
    recoveryHash: '',
    role: 'admin',
    level: 1,
    dailyStreak: 0,
    lastDailyClaimKey: null,
    friends: [],
    blocked: [],
    farmState: null,
    updatedAtMs: now,
    createdAtMs: now,
  };
}

function buildLungMommaemStand(bucket: number): RoadsideSlot[] {
  const sellable = (Object.keys(PRODUCTS) as ProductId[]).filter(
    (pid) => !isEventProduct(pid) && PRODUCTS[pid].sellPrice > 0
  );
  // Deterministic shuffle per 20-minute weather bucket
  let seed = ((bucket ^ 0x5f3759df) >>> 0) || 1;
  const nextRand = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 0x85ebca6b) >>> 0;
    seed = (seed + 0x9e3779b9) >>> 0;
    return seed / 0x100000000;
  };
  const pool = [...sellable];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, 6);
  return chosen.map((pid, idx) => {
    const def = PRODUCTS[pid];
    const qty = def.category === 'crop' ? 3 : def.category === 'animal_product' ? 2 : 1;
    const price = Math.max(5, Math.round(def.sellPrice * qty * 0.95));
    return {
      id: `npc_lung_${bucket}_${idx}`,
      productId: pid,
      qty,
      price,
      listedAt: 0,
      sellsAt: 0,
      sold: false,
    };
  });
}

function buildNpcStand(variant: 'sunny' | 'sakura' | 'lung', bucket = 0): RoadsideSlot[] {
  if (variant === 'lung') {
    return buildLungMommaemStand(bucket);
  }
  if (variant === 'sunny') {
    return [
      { id: 'npc_s1', productId: 'apple', qty: 3, price: 36, listedAt: 0, sellsAt: 0, sold: false },
      { id: 'npc_s2', productId: 'apple_juice', qty: 1, price: 42, listedAt: 0, sellsAt: 0, sold: false },
      { id: 'npc_s3', productId: 'egg', qty: 2, price: 30, listedAt: 0, sellsAt: 0, sold: false },
      { id: 'npc_s4', productId: 'bread', qty: 1, price: 24, listedAt: 0, sellsAt: 0, sold: false },
    ];
  }
  return [
    { id: 'npc_b1', productId: 'strawberry', qty: 3, price: 32, listedAt: 0, sellsAt: 0, sold: false },
    { id: 'npc_b2', productId: 'strawberry_cake', qty: 1, price: 85, listedAt: 0, sellsAt: 0, sold: false },
    { id: 'npc_b3', productId: 'berry_juice', qty: 1, price: 60, listedAt: 0, sellsAt: 0, sold: false },
    { id: 'npc_b4', productId: 'orange', qty: 2, price: 38, listedAt: 0, sellsAt: 0, sold: false },
  ];
}

function buildShowcaseFarmItems(variant: 'sunny' | 'sakura' | 'lung'): PlacedItem[] {
  const base = createInitialItems(100);
  if (variant === 'lung') {
    base.push(
      { id: 'lm_fountain', kind: 'fountain', x: 10, z: 10, rotation: 0 },
      { id: 'lm_apple_1', kind: 'apple_tree', x: 5, z: 12, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: 'lm_orange_1', kind: 'orange_tree', x: 6, z: 13, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: 'lm_berry_1', kind: 'strawberry_bush', x: 15, z: 9, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: 'lm_dairy', kind: 'dairy', x: 13, z: 8, rotation: 0, queue: [], maxSlots: 3 },
      { id: 'lm_juice', kind: 'juice_press', x: 16, z: 6, rotation: 0, queue: [], maxSlots: 3 },
      { id: 'lm_cake', kind: 'cake_oven', x: 16, z: 11, rotation: 0, queue: [], maxSlots: 3 },
      { id: 'lm_sheep', kind: 'pen_sheep', x: 13, z: 12, rotation: 0 },
      { id: 'lm_dog', kind: 'pet_dog', x: 9, z: 12, rotation: 0 },
      { id: 'lm_rooster', kind: 'golden_rooster', x: 8, z: 8, rotation: 0 }
    );
  } else if (variant === 'sunny') {
    base.push(
      { id: 'sc_fountain', kind: 'fountain', x: 10, z: 10, rotation: 0 },
      { id: 'sc_rooster', kind: 'golden_rooster', x: 8, z: 8, rotation: 0 },
      { id: 'sc_sakura_1', kind: 'sakura_tree', x: 5, z: 13, rotation: 0 },
      { id: 'sc_orange_1', kind: 'orange_tree', x: 6, z: 12, rotation: 0, orchard: { readyAt: 0, harvestCount: 1 } },
      { id: 'sc_dairy', kind: 'dairy', x: 13, z: 8, rotation: 0, queue: [], maxSlots: 3 },
      { id: 'sc_juice', kind: 'juice_press', x: 16, z: 6, rotation: 0, queue: [], maxSlots: 3 },
      { id: 'sc_cat', kind: 'pet_cat', x: 8, z: 11, rotation: 0 },
      { id: 'sc_pig', kind: 'pen_pig', x: 13, z: 11, rotation: 0 }
    );
  } else {
    base.push(
      { id: 'bk_gazebo', kind: 'gazebo', x: 10, z: 10, rotation: 0 },
      { id: 'bk_sakura_1', kind: 'sakura_tree', x: 5, z: 13, rotation: 0 },
      { id: 'bk_sakura_2', kind: 'sakura_tree', x: 14, z: 7, rotation: 0 },
      { id: 'bk_sakura_3', kind: 'sakura_tree', x: 7, z: 13, rotation: 0 },
      { id: 'bk_berry_1', kind: 'strawberry_bush', x: 15, z: 9, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: 'bk_cake', kind: 'cake_oven', x: 16, z: 6, rotation: 0, queue: [], maxSlots: 3 },
      { id: 'bk_cat', kind: 'pet_cat', x: 9, z: 12, rotation: 0 },
      { id: 'bk_fountain', kind: 'fountain', x: 8, z: 8, rotation: 0 }
    );
  }
  const occupied = new Set<string>();
  const clean: PlacedItem[] = [];
  for (const it of [...base].reverse()) {
    // Strictly exclude any event placeables from NPC farms
    if (isEventPlaceable(it.kind)) continue;
    const key = `${it.x},${it.z}`;
    if (occupied.has(key)) continue;
    occupied.add(key);
    clean.push(it);
  }
  return clean;
}

function getCurrentStandBucket(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1000 / WEATHER_CYCLE_SEC);
}

function createNpcNeighbors(): StoredUser[] {
  const now = Date.now();
  const bucket = getCurrentStandBucket(now);
  return [
    {
      id: NPC_LUNG_ID,
      username: 'lung_mommaem',
      displayName: 'ลุงมอมแมม',
      farmName: 'ฟาร์มลุงมอมแมม',
      friendCode: 'NPC-LUNG',
      passwordHash: '',
      recoveryHash: '',
      role: 'player',
      level: 15,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [],
      blocked: [],
      farmState: {
        version: 1,
        savedAtMs: now,
        simTime: 100,
        coins: 9999,
        diamonds: 0,
        exp: 0,
        level: 15,
        siloCapacity: 120,
        barnCapacity: 120,
        unlockedZones: ['starter', 'east_meadow', 'west_glade'],
        inventory: {},
        materials: {},
        storedDecor: {},
        items: buildShowcaseFarmItems('lung'),
        orders: [],
        roadside: [],
        npcVisitor: null,
        stats: { harvests: 0, ordersCompleted: 0, itemsProduced: 0, coinsEarned: 0, npcTrades: 0 },
        settings: {
          dayNightEnabled: true,
          timeOfDay: 0.36,
          timeSpeed: 1,
          muted: false,
          musicEnabled: false,
          showGrid: false,
          freeRotate: false,
        },
      },
      npcStand: buildNpcStand('lung', bucket),
      npcStandBucket: bucket,
      guestbook: [
        {
          id: 'gb_welcome_lung',
          fromUserId: NPC_LUNG_ID,
          fromName: 'ลุงมอมแมม',
          sticker: 'sun',
          message: 'ยินดีต้อนรับหลานๆ! แวะมาอุดหนุนของสดที่แผงลุงได้ตลอด สินค้าเปลี่ยนใหม่ทุก 20 นาทีนะ (ไม่ขายของกิจกรรมจ้า)',
          createdAtMs: now - 1800_000,
        },
      ],
      updatedAtMs: now,
      createdAtMs: now,
      isNpc: true,
    },
    {
      id: 'npc_neighbor_sunny',
      username: 'npc_sunny',
      displayName: 'ลุงซันนี่ (ตัวอย่าง)',
      farmName: 'ไร่แดดทอง Sunnyvale',
      friendCode: 'SV-SUN1',
      passwordHash: '',
      recoveryHash: '',
      role: 'player',
      level: 8,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [],
      blocked: [],
      farmState: {
        version: 1,
        savedAtMs: now,
        simTime: 100,
        coins: 1200,
        diamonds: 40,
        exp: 10,
        level: 8,
        siloCapacity: 80,
        barnCapacity: 80,
        unlockedZones: ['starter', 'east_meadow'],
        inventory: {},
        materials: {},
        storedDecor: {},
        items: buildShowcaseFarmItems('sunny'),
        orders: [],
        roadside: [],
        npcVisitor: null,
        stats: { harvests: 0, ordersCompleted: 0, itemsProduced: 0, coinsEarned: 0, npcTrades: 0 },
        settings: {
          dayNightEnabled: true,
          timeOfDay: 0.36,
          timeSpeed: 1,
          muted: false,
          musicEnabled: false,
          showGrid: false,
          freeRotate: false,
        },
      },
      npcStand: buildNpcStand('sunny'),
      updatedAtMs: now,
      createdAtMs: now,
      isNpc: true,
    },
    {
      id: 'npc_neighbor_sakura',
      username: 'npc_sakura',
      displayName: 'น้องซากุระ (ตัวอย่าง)',
      farmName: 'สวนดอกไม้เบอรี่',
      friendCode: 'SV-BERR',
      passwordHash: '',
      recoveryHash: '',
      role: 'player',
      level: 12,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [],
      blocked: [],
      farmState: {
        version: 1,
        savedAtMs: now,
        simTime: 100,
        coins: 2400,
        diamonds: 85,
        exp: 20,
        level: 12,
        siloCapacity: 100,
        barnCapacity: 100,
        unlockedZones: ['starter', 'east_meadow', 'west_glade'],
        inventory: {},
        materials: {},
        storedDecor: {},
        items: buildShowcaseFarmItems('sakura'),
        orders: [],
        roadside: [],
        npcVisitor: null,
        stats: { harvests: 0, ordersCompleted: 0, itemsProduced: 0, coinsEarned: 0, npcTrades: 0 },
        settings: {
          dayNightEnabled: true,
          timeOfDay: 0.36,
          timeSpeed: 1,
          muted: false,
          musicEnabled: false,
          showGrid: false,
          freeRotate: false,
        },
      },
      npcStand: buildNpcStand('sakura'),
      updatedAtMs: now,
      createdAtMs: now,
      isNpc: true,
    },
  ];
}

function ensureLungMommaemFriend(user: StoredUser): boolean {
  if (user.isNpc) return false;
  if (!Array.isArray(user.friends)) user.friends = [];
  if (!Array.isArray(user.blocked)) user.blocked = [];
  user.blocked = user.blocked.filter((id) => id !== NPC_LUNG_ID);
  if (!user.friends.includes(NPC_LUNG_ID)) {
    user.friends.unshift(NPC_LUNG_ID);
    return true;
  }
  return false;
}

function deriveLegacyUsername(u: Partial<StoredUser>, used: Set<string>): string {
  const raw =
    u.username ||
    (u.email ? u.email.split('@')[0] : '') ||
    (u.friendCode || 'farmer');
  let base = raw.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  if (base.length < 3) base = `farmer_${base}`;
  base = base.slice(0, 16);
  let candidate = base;
  let i = 1;
  while (used.has(candidate)) {
    candidate = `${base.slice(0, 15)}${i}`;
    i += 1;
  }
  used.add(candidate);
  return candidate;
}

function loadDb(): PersistedDb {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedDb>;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.requests)) {
        const usedUsernames = new Set<string>();
        for (const u of parsed.users) {
          u.username = deriveLegacyUsername(u, usedUsernames);
          if (u.role !== 'admin' && u.role !== 'player') u.role = 'player';
        }
        const ids = new Set(parsed.users.map((u) => u.id));
        for (const npc of createNpcNeighbors()) {
          if (!ids.has(npc.id)) {
            parsed.users.push(npc);
          } else {
            const existing = parsed.users.find((u) => u.id === npc.id);
            if (existing) {
              if (!existing.farmState) existing.farmState = npc.farmState;
              else existing.farmState.items = npc.farmState!.items;
              if (!existing.npcStand) {
                const variant =
                  npc.id === NPC_LUNG_ID
                    ? 'lung'
                    : npc.id === 'npc_neighbor_sunny'
                      ? 'sunny'
                      : 'sakura';
                existing.npcStand = buildNpcStand(variant, getCurrentStandBucket());
              }
              if (npc.id === NPC_LUNG_ID) {
                existing.displayName = 'ลุงมอมแมม';
                existing.farmName = 'ฟาร์มลุงมอมแมม';
                existing.friendCode = 'NPC-LUNG';
                existing.username = 'lung_mommaem';
                existing.isNpc = true;
              }
              if (!existing.guestbook || existing.guestbook.length === 0) {
                existing.guestbook = [
                  {
                    id: `gb_welcome_${npc.id}`,
                    fromUserId: npc.id,
                    fromName: npc.displayName,
                    sticker: 'sun',
                    message:
                      npc.id === NPC_LUNG_ID
                        ? 'ยินดีต้อนรับหลานๆ! แวะมาอุดหนุนของสดที่แผงลุงได้ตลอด สินค้าเปลี่ยนใหม่ทุก 20 นาทีนะ (ไม่ขายของกิจกรรมจ้า)'
                        : 'ยินดีต้อนรับสู่ฟาร์มตัวอย่าง! แวะชิมผลไม้และแวะซื้อของที่แผงได้เลยนะ',
                    createdAtMs: Date.now() - 3600_000,
                  },
                ];
              }
            }
          }
        }
        // Guarantee every non-NPC player is automatically friends with ลุงมอมแมม
        for (const u of parsed.users) {
          ensureLungMommaemFriend(u);
        }
        const nowHydrate = Date.now();
        if (parsed.sessions && typeof parsed.sessions === 'object') {
          for (const [tokenHash, rec] of Object.entries(parsed.sessions)) {
            if (
              tokenHash &&
              rec &&
              typeof rec.userId === 'string' &&
              typeof rec.expiresAtMs === 'number' &&
              rec.expiresAtMs > nowHydrate
            ) {
              sessions.set(tokenHash, { userId: rec.userId, expiresAtMs: rec.expiresAtMs });
            }
          }
        }
        if (parsed.adminSessions && typeof parsed.adminSessions === 'object') {
          for (const [tokenHash, rec] of Object.entries(parsed.adminSessions)) {
            if (
              tokenHash &&
              rec &&
              typeof rec.userId === 'string' &&
              typeof rec.expiresAtMs === 'number' &&
              rec.expiresAtMs > nowHydrate
            ) {
              adminSessions.set(tokenHash, {
                userId: rec.userId,
                expiresAtMs: rec.expiresAtMs,
                adminEmail: typeof rec.adminEmail === 'string' ? rec.adminEmail : undefined,
                viaPinPortal: Boolean(rec.viaPinPortal),
              });
            }
          }
        }
        return {
          version: 2,
          users: parsed.users,
          requests: parsed.requests,
          chat: Array.isArray(parsed.chat) ? parsed.chat.slice(-MAX_GLOBAL_CHAT) : [],
          directMessages: Array.isArray(parsed.directMessages)
            ? parsed.directMessages.slice(-MAX_DIRECT_MESSAGES)
            : [],
          market: Array.isArray(parsed.market) ? parsed.market.slice(-MAX_MARKET_LISTINGS) : [],
          marketPayouts: Array.isArray(parsed.marketPayouts) ? parsed.marketPayouts.slice(-300) : [],
          trades: Array.isArray(parsed.trades) ? parsed.trades.slice(-200) : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(-MAX_AUDIT_LOGS) : [],
          announcement: parsed.announcement || null,
          economyConfig: sanitizeEconomyConfig(parsed.economyConfig),
          adminConfig: parsed.adminConfig || {
            passcodeHash: null,
            claimedByUserId: null,
            claimedAtMs: null,
          },
        };
      }
    }
  } catch (err) {
    console.warn('Could not load store file, initializing fresh store:', err);
  }
  return {
    version: 2,
    users: createNpcNeighbors(),
    requests: [],
    chat: [
      {
        id: 'chat_welcome_1',
        room: 'global',
        fromUserId: 'system',
        username: 'system',
        displayName: 'Sunnyvale Server',
        role: 'admin',
        sticker: 'sun',
        text: 'ยินดีต้อนรับสู่ระบบออนไลน์ Sunnyvale Farm 3D! พูดคุย แลกเปลี่ยนสินค้า และเยี่ยมชมฟาร์มเพื่อนได้แบบเรียลไทม์',
        createdAtMs: Date.now(),
      },
    ],
    directMessages: [],
    market: [],
    marketPayouts: [],
    trades: [],
    auditLogs: [],
    announcement: null,
    economyConfig: { ...DEFAULT_ECONOMY_CONFIG },
    adminConfig: {
      passcodeHash: null,
      claimedByUserId: null,
      claimedAtMs: null,
    },
  };
}

let db: PersistedDb = loadDb();
let dbBackendMode: 'neon' | 'memory' = 'memory';

function ensureDbCollections() {
  if (!Array.isArray(db.marketPayouts)) db.marketPayouts = [];
  if (!Array.isArray(db.trades)) db.trades = [];
  if (!Array.isArray(db.directMessages)) db.directMessages = [];
}

function buildNeonSnapshot(): NeonHydratedDb {
  ensureDbCollections();
  const nowSave = Date.now();
  const persistedSessions: Record<string, SessionRecord> = {};
  for (const [tokenHash, rec] of sessions.entries()) {
    if (rec.expiresAtMs > nowSave) {
      persistedSessions[tokenHash] = rec;
    } else {
      sessions.delete(tokenHash);
    }
  }
  const persistedAdminSessions: Record<string, AdminSessionRecord> = {};
  for (const [tokenHash, rec] of adminSessions.entries()) {
    if (rec.expiresAtMs > nowSave) {
      persistedAdminSessions[tokenHash] = rec;
    } else {
      adminSessions.delete(tokenHash);
    }
  }
  return {
    users: db.users as unknown as NeonHydratedDb['users'],
    requests: db.requests,
    chat: db.chat,
    directMessages: (db.directMessages || []) as unknown as NeonHydratedDb['directMessages'],
    market: db.market as unknown as NeonHydratedDb['market'],
    marketPayouts: db.marketPayouts || [],
    trades: db.trades || [],
    auditLogs: db.auditLogs,
    announcement: db.announcement as unknown as Record<string, unknown> | null,
    economyConfig: db.economyConfig as unknown as Record<string, unknown>,
    adminConfig: db.adminConfig,
    sessions: persistedSessions,
    adminSessions: persistedAdminSessions,
  };
}

function ensureNpcNeighborsPresent() {
  const ids = new Set(db.users.map((u) => u.id));
  for (const npc of createNpcNeighbors()) {
    if (!ids.has(npc.id)) {
      db.users.push(npc);
    } else {
      const existing = db.users.find((u) => u.id === npc.id);
      if (existing) {
        if (!existing.farmState) existing.farmState = npc.farmState;
        if (!existing.npcStand) {
          const variant =
            npc.id === NPC_LUNG_ID
              ? 'lung'
              : npc.id === 'npc_neighbor_sunny'
                ? 'sunny'
                : 'sakura';
          existing.npcStand = buildNpcStand(variant, getCurrentStandBucket());
        }
        if (npc.id === NPC_LUNG_ID) {
          existing.displayName = 'ลุงมอมแมม';
          existing.farmName = 'ฟาร์มลุงมอมแมม';
          existing.friendCode = 'NPC-LUNG';
          existing.username = 'lung_mommaem';
          existing.isNpc = true;
        }
      }
    }
  }
  for (const u of db.users) {
    ensureLungMommaemFriend(u);
  }
}

async function hydrateFromNeonIfConfigured() {
  if (!isNeonConfigured()) {
    dbBackendMode = 'memory';
    console.warn(
      '[Neon DB] DATABASE_URL is not configured. Running in temporary in-memory mode (set DATABASE_URL for persistent Neon PostgreSQL storage).'
    );
    return;
  }
  await initNeonSchema();
  const hydrated = await loadHydratedDbFromNeon();
  if (!hydrated) return;

  dbBackendMode = 'neon';
  sessions.clear();
  for (const [th, rec] of Object.entries(hydrated.sessions)) {
    sessions.set(th, rec);
  }
  adminSessions.clear();
  for (const [th, rec] of Object.entries(hydrated.adminSessions)) {
    adminSessions.set(th, rec);
  }

  db = {
    version: 2,
    users: (hydrated.users as unknown as StoredUser[]) || [],
    requests: hydrated.requests || [],
    chat:
      hydrated.chat.length > 0
        ? hydrated.chat
        : [
            {
              id: 'chat_welcome_1',
              room: 'global',
              fromUserId: 'system',
              username: 'system',
              displayName: 'Sunnyvale Server',
              role: 'admin',
              sticker: 'sun',
              text: 'ยินดีต้อนรับสู่ระบบออนไลน์ Sunnyvale Farm 3D! ข้อมูลทั้งหมดจัดเก็บอย่างปลอดภัยบน Neon PostgreSQL',
              createdAtMs: Date.now(),
            },
          ],
    directMessages: (hydrated.directMessages as unknown as ServerDirectMessage[]) || [],
    market: (hydrated.market as unknown as MarketListing[]) || [],
    marketPayouts: hydrated.marketPayouts || [],
    trades: hydrated.trades || [],
    auditLogs: hydrated.auditLogs || [],
    announcement: (hydrated.announcement as unknown as ServerAnnouncement | null) || null,
    economyConfig: sanitizeEconomyConfig(hydrated.economyConfig),
    adminConfig: hydrated.adminConfig || {
      passcodeHash: null,
      claimedByUserId: null,
      claimedAtMs: null,
    },
  };

  ensureNpcNeighborsPresent();
  // Persist initial NPC seeds if DB was brand new
  if (hydrated.users.length === 0) {
    scheduleNeonPersist(buildNeonSnapshot);
  }
  console.log(`[Neon DB] Connected & hydrated (${db.users.length} accounts, ${db.market.length} market listings).`);
}

function saveDb() {
  if (dbBackendMode === 'neon' && isNeonConfigured()) {
    scheduleNeonPersist(buildNeonSnapshot);
    return;
  }
  // When DATABASE_URL is not configured (e.g. local preview before Render deploy), keep state in memory only.
  // Never silently write to data/farm-server-store.json in production.
  const nowSave = Date.now();
  for (const [tokenHash, rec] of sessions.entries()) {
    if (rec.expiresAtMs <= nowSave) sessions.delete(tokenHash);
  }
  for (const [tokenHash, rec] of adminSessions.entries()) {
    if (rec.expiresAtMs <= nowSave) adminSessions.delete(tokenHash);
  }
}

function logAudit(actorUsername: string, action: string, target?: string, detail?: string) {
  db.auditLogs.push({
    id: `aud_${crypto.randomUUID()}`,
    actorUsername,
    action,
    target,
    detail: detail ? sanitizeText(detail, 180) : undefined,
    createdAtMs: Date.now(),
  });
  if (db.auditLogs.length > MAX_AUDIT_LOGS) {
    db.auditLogs = db.auditLogs.slice(-MAX_AUDIT_LOGS);
  }
}

function pickAvatarColor(userId: string): string {
  let sum = 0;
  for (let i = 0; i < userId.length; i++) sum += userId.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function isUserAdmin(user: { role?: string; isAdmin?: boolean } | null | undefined): boolean {
  return Boolean(user && (user.isAdmin || user.role === 'admin'));
}

function purgeUserFromMemory(userId: string): StoredUser | null {
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  const removed = db.users.splice(idx, 1)[0];

  for (const u of db.users) {
    if (Array.isArray(u.friends) && u.friends.includes(userId)) {
      u.friends = u.friends.filter((id) => id !== userId);
    }
    if (Array.isArray(u.blocked) && u.blocked.includes(userId)) {
      u.blocked = u.blocked.filter((id) => id !== userId);
    }
    if (u.likedByDay && typeof u.likedByDay === 'object') {
      for (const dayKey of Object.keys(u.likedByDay)) {
        if (Array.isArray(u.likedByDay[dayKey])) {
          u.likedByDay[dayKey] = u.likedByDay[dayKey].filter((id) => id !== userId);
        }
      }
    }
    if (u.wateredByDay && typeof u.wateredByDay === 'object') {
      for (const dayKey of Object.keys(u.wateredByDay)) {
        if (Array.isArray(u.wateredByDay[dayKey])) {
          u.wateredByDay[dayKey] = u.wateredByDay[dayKey].filter((id) => id !== userId);
        }
      }
    }
  }

  db.requests = (db.requests || []).filter(
    (r) => r.fromUserId !== userId && r.toUserId !== userId
  );
  db.chat = (db.chat || []).filter((m) => m.fromUserId !== userId);
  db.directMessages = (db.directMessages || []).filter(
    (d) => d.senderId !== userId && d.receiverId !== userId
  );
  db.market = (db.market || []).filter((m) => m.sellerId !== userId);
  db.marketPayouts = (db.marketPayouts || []).filter(
    (p) => p.sellerId !== userId && p.buyerId !== userId
  );
  db.trades = (db.trades || []).filter(
    (t) => t.fromUid !== userId && t.toUid !== userId
  );

  revokeUserSessions(userId);
  disconnectUser(userId, 'บัญชีนี้ถูกลบออกจากระบบโดยผู้ดูแล');
  return removed;
}

async function syncUserAdminFromDb(user: StoredUser): Promise<boolean | null> {
  if (!isNeonConfigured()) {
    const admin = isUserAdmin(user);
    user.isAdmin = admin;
    user.role = admin ? 'admin' : 'player';
    return admin;
  }
  const dbRes = await checkUserInNeon(user.id);
  if (dbRes.status === 'missing' && isDirectDeletePruneCandidate(user)) {
    purgeUserFromMemory(user.id);
    return null;
  }
  if (dbRes.status !== 'found') {
    const admin = isUserAdmin(user);
    user.isAdmin = admin;
    user.role = admin ? 'admin' : 'player';
    return admin;
  }
  const prevAdmin = isUserAdmin(user);
  user.isAdmin = dbRes.isAdmin;
  user.role = dbRes.role;
  if (prevAdmin !== dbRes.isAdmin) {
    for (const c of liveClients.values()) {
      if (c.userId === user.id) c.role = dbRes.role;
    }
    if (!dbRes.isAdmin) {
      for (const [th, s] of adminSessions.entries()) {
        if (s.userId === user.id && !s.viaPinPortal) adminSessions.delete(th);
      }
    }
  }
  return dbRes.isAdmin;
}

function getUnreadMailboxCount(user: StoredUser): number {
  if (!Array.isArray(user.mailbox)) return 0;
  return user.mailbox.filter((m) => m.claimedAtMs === null).length;
}

function toPublicProfile(user: StoredUser, clock = computeWorldClock(Date.now())) {
  const admin = isUserAdmin(user);
  const canClaimDaily = user.lastDailyClaimKey !== clock.dayKey;
  const nextDailyRewardDay = canClaimDaily
    ? (user.dailyStreak % DAILY_REWARDS.length) + 1
    : ((Math.max(1, user.dailyStreak) - 1) % DAILY_REWARDS.length) + 1;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    farmName: user.farmName,
    friendCode: user.friendCode,
    role: admin ? 'admin' : 'player',
    isAdmin: admin,
    level: user.level,
    dailyStreak: user.dailyStreak,
    lastDailyClaimKey: user.lastDailyClaimKey,
    canClaimDaily,
    nextDailyRewardDay,
    pendingCoins: user.pendingCoins || 0,
    mutedUntilMs: user.mutedUntilMs || 0,
    unreadMailboxCount: getUnreadMailboxCount(user),
  };
}

function toFriendEntry(user: StoredUser) {
  const online = Array.from(liveClients.values()).some((c) => c.userId === user.id);
  const admin = isUserAdmin(user);
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    farmName: user.farmName,
    friendCode: user.friendCode,
    level: user.level,
    role: admin ? 'admin' : 'player',
    isAdmin: admin,
    isNpc: !!user.isNpc,
    online,
    updatedAtMs: user.updatedAtMs,
  };
}

function sanitizeFarmState(raw: unknown): SaveState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as SaveState;
  if (!Array.isArray(s.items) || s.items.length > 400) return null;
  const safeItems: PlacedItem[] = [];
  for (const it of s.items) {
    if (!it || typeof it !== 'object') continue;
    if (typeof it.kind !== 'string' || !ALLOWED_KINDS.has(it.kind)) continue;
    const x = Math.max(0, Math.min(19, Math.round(Number(it.x) || 0)));
    const z = Math.max(0, Math.min(19, Math.round(Number(it.z) || 0)));
    const rotation = ((Math.round(Number(it.rotation) || 0) % 4) + 4) % 4;
    safeItems.push({
      id: sanitizeText(it.id, 64) || `it_${safeItems.length}`,
      kind: it.kind,
      x,
      z,
      rotation,
      plot: it.plot || null,
      orchard: it.orchard || null,
      animals: Array.isArray(it.animals) ? it.animals.slice(0, 4) : undefined,
      queue: Array.isArray(it.queue) ? it.queue.slice(0, 9) : undefined,
      maxSlots: Math.max(2, Math.min(9, Math.round(Number(it.maxSlots) || 2))),
      isObstacle: !!it.isObstacle,
    });
  }
  const allowedZones = new Set<ZoneId>([
    'starter',
    'east_meadow',
    'west_glade',
    'north_orchard',
    'south_pasture',
  ]);
  const unlockedZones = Array.isArray(s.unlockedZones)
    ? Array.from(new Set(s.unlockedZones.filter((z) => allowedZones.has(z))))
    : (['starter'] as ZoneId[]);
  if (!unlockedZones.includes('starter')) unlockedZones.unshift('starter');

  return {
    ...s,
    savedAtMs: Date.now(),
    coins: Math.max(0, Math.min(1_000_000_000, Math.round(Number(s.coins) || 0))),
    diamonds: Math.max(0, Math.min(10_000_000, Math.round(Number(s.diamonds) || 0))),
    level: Math.max(1, Math.min(500, Math.round(Number(s.level) || 1))),
    exp: Math.max(0, Math.min(100_000_000, Math.round(Number(s.exp) || 0))),
    siloCapacity: Math.max(20, Math.min(50_000, Math.round(Number(s.siloCapacity) || 40))),
    barnCapacity: Math.max(20, Math.min(50_000, Math.round(Number(s.barnCapacity) || 40))),
    unlockedZones,
    items: safeItems,
  };
}

function getActiveAnnouncement(): ServerAnnouncement | null {
  if (!db.announcement) return null;
  if (db.announcement.expiresAtMs && db.announcement.expiresAtMs <= Date.now()) {
    return null;
  }
  return db.announcement;
}

function pruneOldDayKeys(record: Record<string, string[]>, currentDayKey: string) {
  const keys = Object.keys(record).sort();
  while (keys.length > 3) {
    const oldest = keys.shift();
    if (oldest && oldest !== currentDayKey) {
      delete record[oldest];
    }
  }
}

function getPresenceList() {
  const byUser = new Map<string, {
    userId: string;
    username: string;
    displayName: string;
    farmName: string;
    level: number;
    role: 'player' | 'admin';
    avatarColor: string;
    phoneNumber: string;
    room: string;
    pos: { x: number; z: number };
    connectedAtMs: number;
  }>();
  for (const c of liveClients.values()) {
    byUser.set(c.userId, {
      userId: c.userId,
      username: c.username,
      displayName: c.displayName,
      farmName: c.farmName,
      level: c.level,
      role: c.role,
      avatarColor: c.avatarColor,
      phoneNumber: c.phoneNumber,
      room: c.room,
      pos: c.pos,
      connectedAtMs: c.connectedAtMs,
    });
  }
  return Array.from(byUser.values());
}

function isUserOnline(userId: string): boolean {
  for (const c of liveClients.values()) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

function countUserSockets(userId: string): number {
  let count = 0;
  for (const c of liveClients.values()) {
    if (c.userId === userId) count += 1;
  }
  return count;
}

function findUserActiveCall(userId: string): ServerCallState | null {
  for (const call of activeCalls.values()) {
    if (call.callerId === userId || call.calleeId === userId) {
      return call;
    }
  }
  return null;
}

function clearCallTimer(call: ServerCallState) {
  if (call.ringTimeout) {
    clearTimeout(call.ringTimeout);
    call.ringTimeout = null;
  }
}

function terminateServerCall(callId: string, reason: 'ended' | 'declined' | 'missed' | 'disconnected' | 'busy') {
  const call = activeCalls.get(callId);
  if (!call) return;
  clearCallTimer(call);
  activeCalls.delete(callId);
  const payload = {
    type: 'call:ended',
    callId: call.callId,
    reason,
    durationSec: call.acceptedAtMs ? Math.max(0, Math.floor((Date.now() - call.acceptedAtMs) / 1000)) : 0,
  };
  notifyUser(call.callerId, payload);
  notifyUser(call.calleeId, payload);
}

function getDmSummaryForUser(userId: string): {
  dmUnreadByPeer: Record<string, number>;
  dmLastByPeer: Record<string, ServerDirectMessage>;
} {
  const list = Array.isArray(db.directMessages) ? db.directMessages : [];
  const dmUnreadByPeer: Record<string, number> = {};
  const dmLastByPeer: Record<string, ServerDirectMessage> = {};
  for (const m of list) {
    if (m.senderId !== userId && m.receiverId !== userId) continue;
    const peerId = m.senderId === userId ? m.receiverId : m.senderId;
    const prev = dmLastByPeer[peerId];
    if (!prev || m.createdAtMs >= prev.createdAtMs) {
      dmLastByPeer[peerId] = m;
    }
    if (m.receiverId === userId && !m.isRead) {
      dmUnreadByPeer[peerId] = (dmUnreadByPeer[peerId] || 0) + 1;
    }
  }
  return { dmUnreadByPeer, dmLastByPeer };
}

function findUserByIdOrPhone(targetId?: string, dialNumber?: string): StoredUser | undefined {
  if (targetId) {
    const byId = db.users.find((u) => u.id === targetId && !u.banned);
    if (byId) return byId;
  }
  if (dialNumber) {
    const digits = String(dialNumber).replace(/[^0-9]/g, '');
    if (digits === '0990000001' || digits === '1001' || digits === '100') {
      return db.users.find((u) => u.id === NPC_LUNG_ID);
    }
    return db.users.find((u) => {
      if (u.banned || u.isNpc) return false;
      const phone = (u.phoneNumber || derivePhoneNumber(u.id)).replace(/[^0-9]/g, '');
      return phone === digits;
    });
  }
  return undefined;
}

function wsSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastAll(payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function broadcastRoom(room: string, payload: unknown, exceptConnId?: string) {
  const raw = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (exceptConnId && c.connId === exceptConnId) continue;
    if (c.room === room && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function notifyUser(userId: string, payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}

function syncUserBanExpiry(user: StoredUser, nowMs: number = Date.now()): boolean {
  if (!user.banned) return false;
  if (!isBanActive(user.banned, user.banExpiresAt, nowMs)) {
    user.banned = false;
    user.banReason = undefined;
    user.banExpiresAt = null;
    user.updatedAtMs = nowMs;
    logAudit('system', 'user.unban_auto', user.username, 'Ban duration expired automatically');
    saveDb();
    return false;
  }
  return true;
}

function getUserBanInfo(user: StoredUser): BanInfo {
  const active = syncUserBanExpiry(user);
  return {
    isBanned: active,
    banReason: active ? user.banReason || 'ละเมิดกติกาชุมชน' : '',
    banExpiresAt: active && typeof user.banExpiresAt === 'number' && user.banExpiresAt > 0 ? user.banExpiresAt : null,
  };
}

function buildLiveSyncPayload(user: StoredUser) {
  const fsObj = user.farmState;
  if (!fsObj) return null;
  return {
    level: fsObj.level,
    exp: fsObj.exp,
    coins: Math.max(0, Math.round(fsObj.coins || 0)),
    diamonds: Math.max(0, Math.round(fsObj.diamonds || 0)),
    barnCapacity: fsObj.barnCapacity,
    siloCapacity: fsObj.siloCapacity,
    lures: Math.max(0, Math.round(fsObj.lures || 0)),
    vouchers: Math.max(0, Math.round(fsObj.vouchers || 0)),
    inventory: fsObj.inventory || {},
    materials: fsObj.materials || {},
    ores: fsObj.ores || {},
    fertilizers: fsObj.fertilizers || {},
    storedDecor: fsObj.storedDecor || {},
  };
}

function disconnectUser(
  userId: string,
  reason: string,
  extra?: { suspended?: boolean; ban?: BanInfo }
) {
  // Immediately terminate any active voice call and cancel reconnect timers
  const pendingTimer = callDisconnectTimers.get(userId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    callDisconnectTimers.delete(userId);
  }
  const activeCall = findUserActiveCall(userId);
  if (activeCall) {
    terminateServerCall(activeCall.callId, 'disconnected');
  }

  for (const [connId, c] of liveClients.entries()) {
    if (c.userId === userId) {
      wsSend(c.ws, {
        type: 'system:kicked',
        reason,
        ...(extra?.suspended ? { suspended: true, ban: extra.ban } : {}),
      });
      try {
        c.ws.close(4003, reason);
      } catch {
        // ignore close error
      }
      liveClients.delete(connId);
    }
  }
  broadcastAll({ type: 'presence:snapshot', players: getPresenceList(), onlineCount: getPresenceList().length });
}

function revokeUserSessions(userId: string) {
  for (const [th, s] of sessions.entries()) {
    if (s.userId === userId) sessions.delete(th);
  }
  for (const [th, s] of adminSessions.entries()) {
    if (s.userId === userId) adminSessions.delete(th);
  }
}

function getActiveMarketListings() {
  return db.market.filter((m) => !m.sold).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authTokenHash?: string;
  adminTokenHash?: string;
}

function lookupSessionUser(req: Request): { user: StoredUser; tokenHash: string; suspendedBan?: BanInfo } | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token || token.length < 16) return null;
  const th = hashToken(token);
  const now = Date.now();
  const sess = sessions.get(th);
  if (!sess || sess.expiresAtMs < now) {
    if (sess) {
      sessions.delete(th);
      saveDb();
    }
    return null;
  }
  const user = db.users.find((u) => u.id === sess.userId && !u.isNpc);
  if (!user) return null;
  if (sess.expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
    sess.expiresAtMs = now + TOKEN_TTL_MS;
    saveDb();
  }
  const banInfo = getUserBanInfo(user);
  if (banInfo.isBanned) {
    return { user, tokenHash: th, suspendedBan: banInfo };
  }
  return { user, tokenHash: th };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const found = lookupSessionUser(req);
  if (!found) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบด้วย Username และ PIN 6 หลักก่อนใช้งาน' });
    return;
  }
  if (found.suspendedBan?.isBanned) {
    res.status(403).json({
      error: found.suspendedBan.banReason
        ? `บัญชีนี้ถูกระงับ: ${found.suspendedBan.banReason}`
        : 'บัญชีนี้ถูกระงับโดยผู้ดูแลระบบ',
      code: 'ACCOUNT_SUSPENDED',
      ban: found.suspendedBan,
    });
    return;
  }
  req.authUser = found.user;
  req.authTokenHash = found.tokenHash;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const adminTokenHeader = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
  if (!adminTokenHeader || adminTokenHeader.length < 16) {
    res.status(403).json({ error: 'กรุณายืนยันรหัส Admin Panel ก่อนดำเนินการ' });
    return;
  }
  const ath = hashToken(adminTokenHeader);
  const now = Date.now();
  const aSess = adminSessions.get(ath);
  if (!aSess || aSess.expiresAtMs < now) {
    if (aSess) {
      adminSessions.delete(ath);
      saveDb();
    }
    res.status(403).json({ error: 'เซสชัน Admin หมดอายุ กรุณายืนยันรหัสใหม่อีกครั้ง' });
    return;
  }
  if (aSess.expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
    aSess.expiresAtMs = now + ADMIN_TOKEN_TTL_MS;
    saveDb();
  }
  const found = lookupSessionUser(req);
  if (aSess.viaPinPortal && aSess.adminEmail) {
    req.authUser = found?.user ?? makePinPortalPrincipal(aSess.adminEmail);
    req.authTokenHash = found?.tokenHash;
    req.adminTokenHash = ath;
    next();
    return;
  }
  if (!found) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน Admin Panel' });
    return;
  }
  if (aSess.userId !== found.user.id) {
    adminSessions.delete(ath);
    res.status(403).json({ error: 'เซสชัน Admin หมดอายุ กรุณายืนยันรหัสใหม่อีกครั้ง' });
    return;
  }
  if (!isUserAdmin(found.user)) {
    res.status(403).json({ error: 'บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ' });
    return;
  }
  req.authUser = found.user;
  req.authTokenHash = found.tokenHash;
  req.adminTokenHash = ath;
  next();
}

function issueSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(hashToken(token), { userId, expiresAtMs: Date.now() + TOKEN_TTL_MS });
  saveDb();
  return token;
}

function issueAdminSession(userId: string, opts?: { adminEmail?: string; viaPinPortal?: boolean }): { token: string; expiresAtMs: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAtMs = Date.now() + ADMIN_TOKEN_TTL_MS;
  adminSessions.set(hashToken(token), {
    userId,
    expiresAtMs,
    adminEmail: opts?.adminEmail,
    viaPinPortal: opts?.viaPinPortal,
  });
  saveDb();
  return { token, expiresAtMs };
}

async function startServer() {
  await hydrateFromNeonIfConfigured();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Render.com Health Check Endpoint (does not expose credentials or internal details)
  app.get('/api/health', async (_req, res) => {
    const neonActive = dbBackendMode === 'neon' && isNeonConfigured();
    const dbOk = neonActive ? await pingNeon() : true;
    res.status(dbOk ? 200 : 503).json({
      ok: dbOk,
      database: neonActive ? 'neon' : 'memory-preview',
      timestamp: Date.now(),
    });
  });

  // Authoritative Server Time, 5-min Phase & 20-min Weather
  app.get('/api/time', (_req, res) => {
    res.json(computeWorldClock(Date.now()));
  });

  // Public username availability check (used during registration)
  app.get('/api/auth/check-username', (req, res) => {
    const raw = typeof req.query.u === 'string' ? req.query.u : '';
    const u = sanitizeText(raw, 20).toLowerCase();
    if (!isValidUsername(u)) {
      res.json({ available: false, reason: 'invalid' });
      return;
    }
    const taken = db.users.some((x) => x.username.toLowerCase() === u);
    res.json({ available: !taken });
  });

  // Public multiplayer summary (safe metadata only)
  app.get('/api/multiplayer/status', (_req, res) => {
    res.json({
      onlineCount: getPresenceList().length,
      announcement: getActiveAnnouncement(),
      activeMarketCount: db.market.filter((m) => !m.sold).length,
      totalPlayers: db.users.filter((u) => !u.isNpc).length,
    });
  });

  // --- EXTENDED MARKET (product | material | decor) + PAYOUTS ---
  app.get('/api/market/ext', (_req, res) => {
    res.json({
      listings: getActiveMarketListings().map((m) => ({
        ...m,
        itemCategory: m.itemCategory || 'product',
        itemId: m.itemId || m.productId,
      })),
    });
  });

  app.post('/api/market/ext/list', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const rawCat = String(req.body?.itemCategory || 'product');
    const itemCategory: 'product' | 'material' | 'decor' =
      rawCat === 'material' || rawCat === 'decor' ? rawCat : 'product';
    const itemId = sanitizeText(req.body?.itemId || req.body?.productId, 48).toLowerCase();
    const qty = Math.max(1, Math.min(999, Math.round(Number(req.body?.qty) || 1)));
    const price = Math.max(1, Math.min(100_000_000, Math.round(Number(req.body?.price) || 1)));
    if (!itemId) {
      res.status(400).json({ error: 'ระบุไอเท็มไม่ถูกต้อง' });
      return;
    }
    const myActive = db.market.filter((m) => !m.sold && m.sellerId === me.id).length;
    if (myActive >= 12) {
      res.status(400).json({ error: 'ลงขายในตลาดได้สูงสุด 12 รายการพร้อมกัน' });
      return;
    }
    const listing: MarketListing = {
      id: `mkt_${crypto.randomUUID()}`,
      sellerId: me.id,
      sellerName: me.displayName,
      sellerUsername: me.username,
      itemCategory,
      itemId,
      productId: itemId as ProductId,
      qty,
      price,
      createdAtMs: Date.now(),
      sold: false,
    };
    db.market.unshift(listing);
    if (db.market.length > MAX_MARKET_LISTINGS) {
      db.market = db.market.slice(0, MAX_MARKET_LISTINGS);
    }
    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings() });
    res.json({ ok: true, id: listing.id, listing });
  });

  app.post('/api/market/ext/:listingId/buy', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const listingId = sanitizeText(req.params.listingId, 80);
    const listing = db.market.find((m) => m.id === listingId);
    if (!listing || listing.sold) {
      res.status(404).json({ error: 'รายการนี้ขายออกไปแล้วหรือไม่พบรายการ' });
      return;
    }
    if (listing.sellerId === me.id) {
      res.status(400).json({ error: 'ไม่สามารถซื้อสินค้าของตัวเองได้' });
      return;
    }
    const now = Date.now();
    listing.sold = true;
    listing.buyerId = me.id;
    listing.buyerName = me.displayName;
    listing.soldAtMs = now;

    ensureDbCollections();
    const payout: NeonMarketPayoutRow = {
      listingId: listing.id,
      sellerId: listing.sellerId,
      buyerId: me.id,
      buyerName: me.displayName,
      itemCategory: listing.itemCategory || 'product',
      itemId: listing.itemId || listing.productId,
      qty: listing.qty,
      amount: listing.price,
      claimed: false,
      createdAtMs: now,
    };
    db.marketPayouts!.unshift(payout);
    if (db.marketPayouts!.length > 300) {
      db.marketPayouts = db.marketPayouts!.slice(0, 300);
    }
    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings() });
    notifyUser(listing.sellerId, {
      tone: 'gold',
      text: `${me.displayName} ซื้อของในตลาดโลกของคุณ (+${listing.price} เหรียญ รอรับรายได้)`,
    });
    res.json({ ok: true, payout });
  });

  app.delete('/api/market/ext/:listingId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const listingId = sanitizeText(req.params.listingId, 80);
    const idx = db.market.findIndex((m) => m.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบรายการ' });
      return;
    }
    const listing = db.market[idx];
    if (listing.sellerId !== me.id && me.role !== 'admin') {
      res.status(403).json({ error: 'ไม่มีสิทธิ์ยกเลิกรายการนี้' });
      return;
    }
    db.market.splice(idx, 1);
    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings() });
    res.json({ ok: true, removed: listing });
  });

  app.get('/api/market/payouts', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const payouts = db.marketPayouts!.filter((p) => p.sellerId === me.id && !p.claimed);
    res.json({ payouts });
  });

  app.post('/api/market/payouts/:listingId/claim', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const listingId = sanitizeText(req.params.listingId, 80);
    const payout = db.marketPayouts!.find((p) => p.listingId === listingId && p.sellerId === me.id);
    if (!payout) {
      res.status(404).json({ error: 'ไม่พบรายการรายได้' });
      return;
    }
    if (payout.claimed) {
      res.status(400).json({ error: 'รับรายได้นี้ไปแล้ว' });
      return;
    }
    payout.claimed = true;
    saveDb();
    res.json({ ok: true, amount: payout.amount });
  });

  // --- PLAYER-TO-PLAYER TRADES (stored in Neon PostgreSQL) ---
  function sanitizeTradeOfferInput(raw: unknown): NeonTradeOffer {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const cleanMap = (m: unknown, maxKeys: number): Record<string, number> => {
      const out: Record<string, number> = {};
      if (!m || typeof m !== 'object') return out;
      let count = 0;
      for (const [k, v] of Object.entries(m as Record<string, unknown>)) {
        if (count >= maxKeys) break;
        const key = sanitizeText(k, 40).toLowerCase().replace(/[^a-z0-9_]/g, '');
        const qty = Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
        if (key && qty > 0) {
          out[key] = qty;
          count += 1;
        }
      }
      return out;
    };
    return {
      coins: Math.max(0, Math.min(100_000_000, Math.round(Number(obj.coins) || 0))),
      products: cleanMap(obj.products, 12),
      materials: cleanMap(obj.materials, 6),
      decor: cleanMap(obj.decor, 10),
    };
  }

  app.get('/api/trades', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const list = db.trades!
      .filter((tr) => tr.fromUid === me.id || tr.toUid === me.id)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 40);
    res.json({ trades: list });
  });

  app.post('/api/trades', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const toUid = sanitizeText(req.body?.toUid, 80);
    const target = db.users.find((u) => u.id === toUid && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นปลายทาง' });
      return;
    }
    if (target.id === me.id) {
      res.status(400).json({ error: 'ไม่สามารถแลกของกับตัวเองได้' });
      return;
    }
    const now = Date.now();
    const trade: NeonTradeRow = {
      id: `tr_${crypto.randomUUID()}`,
      participants: [me.id, target.id],
      fromUid: me.id,
      fromUsername: me.username,
      fromName: me.displayName,
      toUid: target.id,
      toUsername: target.username,
      toName: target.displayName,
      fromOffer: { coins: 0, products: {}, materials: {}, decor: {} },
      toOffer: { coins: 0, products: {}, materials: {}, decor: {} },
      fromAccepted: false,
      toAccepted: false,
      status: 'open',
      createdAtMs: now,
      updatedAtMs: now,
    };
    db.trades!.unshift(trade);
    if (db.trades!.length > 200) db.trades = db.trades!.slice(0, 200);
    saveDb();
    notifyUser(target.id, { tone: 'gold', text: `${me.displayName} ส่งคำขอแลกของกับคุณ` });
    res.json({ ok: true, tradeId: trade.id, trade });
  });

  app.patch('/api/trades/:tradeId/offer', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const trade = db.trades!.find((t) => t.id === sanitizeText(req.params.tradeId, 80));
    if (!trade || trade.status !== 'open') {
      res.status(404).json({ error: 'ไม่พบการแลกเปลี่ยนที่เปิดอยู่' });
      return;
    }
    if (trade.fromUid !== me.id && trade.toUid !== me.id) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์แก้ไขข้อเสนอนี้' });
      return;
    }
    const offer = sanitizeTradeOfferInput(req.body?.offer);
    if (trade.fromUid === me.id) {
      trade.fromOffer = offer;
    } else {
      trade.toOffer = offer;
    }
    trade.fromAccepted = false;
    trade.toAccepted = false;
    trade.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, trade });
  });

  app.post('/api/trades/:tradeId/accept', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const trade = db.trades!.find((t) => t.id === sanitizeText(req.params.tradeId, 80));
    if (!trade || trade.status !== 'open') {
      res.status(404).json({ error: 'ไม่พบการแลกเปลี่ยนที่เปิดอยู่' });
      return;
    }
    if (trade.fromUid !== me.id && trade.toUid !== me.id) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์ยืนยันรายการนี้' });
      return;
    }
    const accept = Boolean(req.body?.accept);
    if (trade.fromUid === me.id) trade.fromAccepted = accept;
    else trade.toAccepted = accept;
    trade.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, trade });
  });

  app.post('/api/trades/:tradeId/cancel', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const trade = db.trades!.find((t) => t.id === sanitizeText(req.params.tradeId, 80));
    if (!trade) {
      res.status(404).json({ error: 'ไม่พบรายการแลกเปลี่ยน' });
      return;
    }
    if (trade.fromUid !== me.id && trade.toUid !== me.id) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์ยกเลิกรายการนี้' });
      return;
    }
    trade.status = 'cancelled';
    trade.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, trade });
  });

  app.post('/api/trades/:tradeId/execute', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    ensureDbCollections();
    const trade = db.trades!.find((t) => t.id === sanitizeText(req.params.tradeId, 80));
    if (!trade || trade.status !== 'open') {
      res.status(404).json({ error: 'ไม่พบการแลกเปลี่ยนที่เปิดอยู่' });
      return;
    }
    if (trade.fromUid !== me.id && trade.toUid !== me.id) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์ยืนยันรายการนี้' });
      return;
    }
    if (!trade.fromAccepted || !trade.toAccepted) {
      res.status(400).json({ error: 'ทั้งสองฝ่ายต้องกดยืนยันข้อเสนอก่อน' });
      return;
    }
    const fromUser = db.users.find((u) => u.id === trade.fromUid);
    const toUser = db.users.find((u) => u.id === trade.toUid);
    if (!fromUser?.farmState || !toUser?.farmState) {
      res.status(400).json({ error: 'ไม่พบข้อมูลคลังสินค้าของคู่แลกเปลี่ยน' });
      return;
    }

    const verifyAndSwapMap = (
      src: Record<string, number>,
      dst: Record<string, number>,
      offer: Record<string, number>
    ) => {
      for (const [k, qty] of Object.entries(offer)) {
        if (qty > 0 && (Number(src[k]) || 0) < qty) return false;
      }
      return true;
    };
    const applySwapMap = (
      src: Record<string, number>,
      dst: Record<string, number>,
      offer: Record<string, number>
    ) => {
      for (const [k, qty] of Object.entries(offer)) {
        if (qty <= 0) continue;
        src[k] = Math.max(0, (Number(src[k]) || 0) - qty);
        dst[k] = (Number(dst[k]) || 0) + qty;
      }
    };

    const fsA = fromUser.farmState;
    const fsB = toUser.farmState;
    if ((fsA.coins || 0) < trade.fromOffer.coins || (fsB.coins || 0) < trade.toOffer.coins) {
      res.status(400).json({ error: 'เหรียญของคู่แลกเปลี่ยนไม่เพียงพอ' });
      return;
    }
    const invA = (fsA.inventory || {}) as Record<string, number>;
    const invB = (fsB.inventory || {}) as Record<string, number>;
    const matA = (fsA.materials || {}) as Record<string, number>;
    const matB = (fsB.materials || {}) as Record<string, number>;
    const decA = (fsA.storedDecor || {}) as Record<string, number>;
    const decB = (fsB.storedDecor || {}) as Record<string, number>;

    if (
      !verifyAndSwapMap(invA, invB, trade.fromOffer.products) ||
      !verifyAndSwapMap(invB, invA, trade.toOffer.products) ||
      !verifyAndSwapMap(matA, matB, trade.fromOffer.materials) ||
      !verifyAndSwapMap(matB, matA, trade.toOffer.materials) ||
      !verifyAndSwapMap(decA, decB, trade.fromOffer.decor) ||
      !verifyAndSwapMap(decB, decA, trade.toOffer.decor)
    ) {
      res.status(400).json({ error: 'ไอเท็มของคู่แลกเปลี่ยนไม่เพียงพอ' });
      return;
    }

    fsA.coins = Math.max(0, (fsA.coins || 0) - trade.fromOffer.coins + trade.toOffer.coins);
    fsB.coins = Math.max(0, (fsB.coins || 0) - trade.toOffer.coins + trade.fromOffer.coins);
    applySwapMap(invA, invB, trade.fromOffer.products);
    applySwapMap(invB, invA, trade.toOffer.products);
    applySwapMap(matA, matB, trade.fromOffer.materials);
    applySwapMap(matB, matA, trade.toOffer.materials);
    applySwapMap(decA, decB, trade.fromOffer.decor);
    applySwapMap(decB, decA, trade.toOffer.decor);

    fsA.inventory = invA;
    fsB.inventory = invB;
    fsA.materials = matA;
    fsB.materials = matB;
    fsA.storedDecor = decA;
    fsB.storedDecor = decB;
    fromUser.updatedAtMs = Date.now();
    toUser.updatedAtMs = Date.now();
    trade.status = 'completed';
    trade.updatedAtMs = Date.now();
    saveDb();

    notifyUser(fromUser.id, { tone: 'ok', text: 'แลกเปลี่ยนของสำเร็จ!', syncState: buildLiveSyncPayload(fromUser) || undefined });
    notifyUser(toUser.id, { tone: 'ok', text: 'แลกเปลี่ยนของสำเร็จ!', syncState: buildLiveSyncPayload(toUser) || undefined });
    res.json({ ok: true, trade });
  });

  // --- HTTP GLOBAL CHAT FALLBACK (stored in Neon chat_messages) ---
  app.post('/api/chat/send', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const text = sanitizeText(req.body?.text, 240);
    if (!text) {
      res.status(400).json({ error: 'กรุณาพิมพ์ข้อความ' });
      return;
    }
    if ((me.mutedUntilMs || 0) > Date.now()) {
      res.status(403).json({ error: 'บัญชีนี้ถูกปิดแชทชั่วคราว' });
      return;
    }
    const msg: ChatMessage = {
      id: `chat_${crypto.randomUUID()}`,
      room: 'global',
      fromUserId: me.id,
      username: me.username,
      displayName: me.displayName,
      role: me.role,
      text,
      createdAtMs: Date.now(),
    };
    db.chat.push(msg);
    if (db.chat.length > MAX_GLOBAL_CHAT) {
      db.chat = db.chat.slice(-MAX_GLOBAL_CHAT);
    }
    saveDb();
    broadcastAll({ type: 'chat:message', message: msg });
    res.json({ ok: true, message: msg });
  });

  // --- ADMIN AUDIT LOG APPEND ---
  app.post('/api/admin/audit', requireAdmin, (req: AuthedRequest, res) => {
    const action = sanitizeText(req.body?.action, 80);
    if (!action) {
      res.status(400).json({ error: 'Missing action' });
      return;
    }
    const target = req.body?.target ? sanitizeText(req.body.target, 80) : undefined;
    const detail = req.body?.detail ? sanitizeText(req.body.detail, 240) : undefined;
    logAudit(req.authUser?.username || 'admin', action, target, detail);
    saveDb();
    res.json({ ok: true });
  });

  // --- SHARED NEON KV CONFIG STORE (globalEconomy, liveEvents, studioAssets, etc.) ---
  const inMemoryKvStore = new Map<string, unknown>();
  const ADMIN_ONLY_WRITE_KEYS = new Set(['globalEconomy', 'liveEvents', 'studioAssets', 'npcConfig']);

  app.get('/api/store/:key', async (req, res) => {
    const key = String(req.params.key || '');
    if (!isValidStoreKey(key)) {
      res.status(400).json({ error: 'Invalid store key' });
      return;
    }
    try {
      if (dbBackendMode === 'neon' && isNeonConfigured()) {
        const value = await getServerConfigValue(key);
        res.json({ key, value });
        return;
      }
      res.json({ key, value: inMemoryKvStore.get(key) ?? null });
    } catch {
      res.status(500).json({ error: 'ไม่สามารถอ่านข้อมูลจากฐานข้อมูลได้' });
    }
  });

  app.put('/api/store/:key', async (req: AuthedRequest, res) => {
    const key = String(req.params.key || '');
    if (!isValidStoreKey(key)) {
      res.status(400).json({ error: 'Invalid store key' });
      return;
    }
    const middleware = ADMIN_ONLY_WRITE_KEYS.has(key) ? requireAdmin : requireAuth;
    middleware(req, res, async () => {
      try {
        const value = req.body?.value ?? null;
        if (dbBackendMode === 'neon' && isNeonConfigured()) {
          await setServerConfigValue(key, value);
        } else {
          inMemoryKvStore.set(key, value);
        }
        res.json({ ok: true, key });
      } catch {
        res.status(500).json({ error: 'ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้' });
      }
    });
  });

  // --- PER-USER BANK ACCOUNT (stored in Neon bank_accounts) ---
  const inMemoryBankStore = new Map<string, unknown>();

  app.get('/api/bank', requireAuth, async (req: AuthedRequest, res) => {
    const me = req.authUser!;
    try {
      if (dbBackendMode === 'neon' && isNeonConfigured()) {
        const data = await getBankAccountFromNeon(me.id);
        res.json({ data });
        return;
      }
      res.json({ data: inMemoryBankStore.get(me.id) ?? null });
    } catch {
      res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลธนาคารได้' });
    }
  });

  app.put('/api/bank', requireAuth, async (req: AuthedRequest, res) => {
    const me = req.authUser!;
    try {
      const data = req.body?.data ?? null;
      if (dbBackendMode === 'neon' && isNeonConfigured()) {
        await setBankAccountInNeon(me.id, data);
      } else {
        inMemoryBankStore.set(me.id, data);
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'ไม่สามารถบันทึกข้อมูลธนาคารได้' });
    }
  });

  // --- PUBLIC FARM SNAPSHOT (any player visiting from Leaderboard or Global Market) ---
  app.get('/api/public/farms/:userId', (req, res) => {
    const targetId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบข้อมูลฟาร์ม' });
      return;
    }
    const viewer = lookupSessionUser(req)?.user;
    const dayKey = computeWorldClock(Date.now()).dayKey;
    const likedToday = viewer ? Boolean(target.likedByDay?.[dayKey]?.includes(viewer.id)) : false;
    const wateredToday = viewer ? Boolean(target.wateredByDay?.[dayKey]?.includes(viewer.id)) : false;
    res.json({
      snapshot: {
        userId: target.id,
        displayName: target.displayName,
        farmName: target.farmName,
        friendCode: target.friendCode,
        level: target.level || 1,
        unlockedZones: target.farmState?.unlockedZones || ['starter'],
        items: target.farmState?.items || [],
        roadside: target.isNpc ? target.npcStand || [] : target.farmState?.roadside || [],
        likesCount: target.likesCount || 0,
        watersCount: target.watersCount || 0,
        likedToday,
        wateredToday,
        guestbook: (target.guestbook || []).slice(-30).reverse(),
        updatedAtMs: target.updatedAtMs || Date.now(),
      },
    });
  });

  // --- AUTH (USERNAME + 6-DIGIT PIN, NO EMAIL REQUIRED) ---
  app.post('/api/auth/register', (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`reg:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      res.status(429).json({ error: `ลองสมัครถี่เกินไป กรุณารอ ${rl.retryAfterSec} วินาที` });
      return;
    }

    const username = sanitizeText(req.body?.username, 20).toLowerCase();
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const displayName = sanitizeText(req.body?.displayName, 32) || username;
    const farmName = sanitizeText(req.body?.farmName, 40) || `ฟาร์มของ ${displayName}`;

    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'Username ต้องเป็น a-z, 0-9 หรือ _ ความยาว 3–20 ตัวอักษร' });
      return;
    }
    if (!isValidPin(pin)) {
      res.status(400).json({ error: 'รหัส PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น' });
      return;
    }
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'Username นี้มีผู้ใช้งานแล้ว กรุณาเลือกชื่ออื่น' });
      return;
    }

    const codes = new Set(db.users.map((u) => u.friendCode));
    const recoveryCode = genRecoveryCode();
    const now = Date.now();
    const initialFarm = sanitizeFarmState(req.body?.initialFarmState);

    const newUser: StoredUser = {
      id: `u_${crypto.randomUUID()}`,
      username,
      displayName,
      farmName,
      friendCode: genFriendCode(codes),
      passwordHash: hashSecret(pin),
      recoveryHash: hashSecret(recoveryCode),
      role: 'player',
      isAdmin: false,
      level: initialFarm?.level ?? 1,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [NPC_LUNG_ID],
      blocked: [],
      farmState: initialFarm,
      mailbox: [
        {
          id: `mail_welcome_${crypto.randomUUID()}`,
          fromName: 'ลุงมอมแมม',
          title: 'ของขวัญต้อนรับเพื่อนบ้านใหม่!',
          body: 'ยินดีต้อนรับสู่ Sunnyvale Farm 3D! ลุงเป็นเพื่อนบ้านกับหลานแล้วนะ แวะมาเยี่ยมฟาร์มลุงได้ทุกเวลา',
          rewards: { coins: 100, diamonds: 2 },
          createdAtMs: now,
          claimedAtMs: null,
        },
      ],
      pendingCoins: 0,
      updatedAtMs: now,
      createdAtMs: now,
      lastSeenMs: now,
    };

    db.users.push(newUser);
    saveDb();

    const token = issueSession(newUser.id);
    res.status(201).json({
      token,
      user: toPublicProfile(newUser),
      recoveryCode,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const ip = getClientIp(req);
    const username = sanitizeText(req.body?.username, 20).toLowerCase();
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';

    const rl = checkRateLimit(`login:${ip}:${username}`, 6, 60_000);
    if (!rl.allowed) {
      res.status(429).json({ error: `ใส่รหัสผิดหลายครั้ง กรุณารอ ${rl.retryAfterSec} วินาที` });
      return;
    }

    if (!isValidUsername(username) || !isValidPin(pin)) {
      res.status(400).json({ error: 'กรุณากรอก Username และรหัส PIN ตัวเลข 6 หลัก' });
      return;
    }

    const user = db.users.find((u) => !u.isNpc && u.username === username);
    if (!user || !verifySecret(pin, user.passwordHash)) {
      res.status(401).json({ error: 'Username หรือรหัส PIN 6 หลักไม่ถูกต้อง' });
      return;
    }
    const banInfo = getUserBanInfo(user);
    if (banInfo.isBanned) {
      res.status(403).json({
        error: banInfo.banReason ? `บัญชีนี้ถูกระงับ: ${banInfo.banReason}` : 'บัญชีนี้ถูกระงับโดยผู้ดูแลระบบ',
        code: 'ACCOUNT_SUSPENDED',
        ban: banInfo,
      });
      return;
    }

    const adminGranted = await syncUserAdminFromDb(user);
    if (adminGranted === null) {
      res.status(401).json({ error: 'บัญชีนี้ถูกลบออกจากฐานข้อมูลแล้ว' });
      return;
    }
    user.lastSeenMs = Date.now();
    saveDb();
    const token = issueSession(user.id);
    const issuedAdmin = adminGranted ? issueAdminSession(user.id) : null;
    res.json({
      token,
      user: toPublicProfile(user),
      farmState: user.farmState,
      ...(issuedAdmin ? { adminToken: issuedAdmin.token, sessionExpiry: issuedAdmin.expiresAtMs } : {}),
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authTokenHash) {
      sessions.delete(req.authTokenHash);
      saveDb();
    }
    if (req.authUser) disconnectUser(req.authUser.id, 'ออกจากระบบ');
    res.json({ ok: true });
  });

  app.post('/api/auth/recover', (req, res) => {
    const ip = getClientIp(req);
    const username = sanitizeText(req.body?.username, 20).toLowerCase();
    const recoveryCode = sanitizeText(req.body?.recoveryCode, 20).toUpperCase();
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';

    const rl = checkRateLimit(`rec:${ip}:${username}`, 6, 60_000);
    if (!rl.allowed) {
      res.status(429).json({ error: `ลองกู้คืนถี่เกินไป กรุณารอ ${rl.retryAfterSec} วินาที` });
      return;
    }

    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'รูปแบบ Username ไม่ถูกต้อง' });
      return;
    }
    if (!isValidPin(newPin)) {
      res.status(400).json({ error: 'รหัส PIN ใหม่ต้องเป็นตัวเลข 6 หลักเท่านั้น' });
      return;
    }
    const user = db.users.find((u) => !u.isNpc && u.username === username);
    if (!user || !verifySecret(recoveryCode, user.recoveryHash)) {
      res.status(401).json({ error: 'Username หรือรหัสกู้คืนไม่ถูกต้อง' });
      return;
    }
    const freshCode = genRecoveryCode();
    user.passwordHash = hashSecret(newPin);
    user.recoveryHash = hashSecret(freshCode);
    user.updatedAtMs = Date.now();
    revokeUserSessions(user.id);
    saveDb();

    res.json({ ok: true, newRecoveryCode: freshCode });
  });

  app.get('/api/me', requireAuth, async (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const adminGranted = await syncUserAdminFromDb(me);
    if (adminGranted === null) {
      res.status(401).json({ error: 'บัญชีนี้ถูกลบออกจากฐานข้อมูลแล้ว', code: 'ACCOUNT_DELETED' });
      return;
    }
    const clock = computeWorldClock(Date.now());
    let issuedAdmin: { token: string; expiresAtMs: number } | null = null;
    if (adminGranted) {
      const athHeader = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
      const existing = athHeader.length >= 16 ? adminSessions.get(hashToken(athHeader)) : undefined;
      if (!existing || existing.expiresAtMs < Date.now() || (!existing.viaPinPortal && existing.userId !== me.id)) {
        issuedAdmin = issueAdminSession(me.id);
      }
    }
    res.json({
      user: toPublicProfile(me, clock),
      clock,
      ...(issuedAdmin ? { adminToken: issuedAdmin.token, sessionExpiry: issuedAdmin.expiresAtMs } : {}),
    });
  });

  app.patch('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    if (req.body?.displayName !== undefined) {
      const name = sanitizeText(req.body.displayName, 32);
      if (name.length >= 2) user.displayName = name;
    }
    if (req.body?.farmName !== undefined) {
      const fn = sanitizeText(req.body.farmName, 40);
      if (fn.length >= 2) user.farmName = fn;
    }
    user.updatedAtMs = Date.now();
    saveDb();
    // Refresh live presence metadata
    for (const c of liveClients.values()) {
      if (c.userId === user.id) {
        c.displayName = user.displayName;
        c.farmName = user.farmName;
      }
    }
    broadcastAll({ type: 'presence:snapshot', players: getPresenceList(), onlineCount: getPresenceList().length });
    res.json({ user: toPublicProfile(user) });
  });

  // Claim pending coins earned from offline/online Global Market sales
  app.post('/api/me/claim-earnings', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const amount = Math.max(0, Math.round(user.pendingCoins || 0));
    if (amount <= 0) {
      res.status(400).json({ error: 'ยังไม่มียอดรายได้ค้างรับจากตลาดโลก' });
      return;
    }
    user.pendingCoins = 0;
    user.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, coins: amount, user: toPublicProfile(user) });
  });

  // --- DAILY LOGIN (SERVER ANTI-CHEAT) ---
  app.post('/api/daily/claim', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const clock = computeWorldClock(Date.now());
    if (user.lastDailyClaimKey === clock.dayKey) {
      res.status(409).json({ error: 'วันนี้คุณรับรางวัลล็อกอินรายวันไปแล้ว กรุณากลับมาพรุ่งนี้' });
      return;
    }
    const yesterday = computeWorldClock(Date.now() - 24 * 60 * 60 * 1000).dayKey;
    user.dailyStreak = user.lastDailyClaimKey === yesterday ? user.dailyStreak + 1 : 1;
    user.lastDailyClaimKey = clock.dayKey;
    user.updatedAtMs = Date.now();
    const dayIndex = (user.dailyStreak - 1) % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[dayIndex];
    saveDb();

    res.json({
      reward,
      user: toPublicProfile(user, clock),
      clock,
    });
  });

  // --- FARM CLOUD SAVE / LOAD ---
  app.post('/api/farm/save', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const clean = sanitizeFarmState(req.body?.state);
    if (!clean) {
      res.status(400).json({ error: 'ข้อมูลฟาร์มไม่ถูกต้อง' });
      return;
    }
    user.farmState = clean;
    user.level = clean.level;
    user.updatedAtMs = Date.now();
    user.lastSeenMs = Date.now();
    saveDb();
    for (const c of liveClients.values()) {
      if (c.userId === user.id) c.level = user.level;
    }
    res.json({ ok: true, savedAtMs: user.updatedAtMs, level: user.level });
  });

  app.get('/api/farm/load', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    res.json({ state: user.farmState, updatedAtMs: user.updatedAtMs });
  });

  // --- MULTIPLAYER: PRESENCE, CHAT, MARKET & LEADERBOARD ---
  app.get('/api/multiplayer/overview', requireAuth, (_req, res) => {
    const players = getPresenceList();
    res.json({
      onlineCount: players.length,
      players,
      chat: db.chat.filter((m) => m.room === 'global').slice(-50),
      market: getActiveMarketListings().slice(0, 50),
      announcement: getActiveAnnouncement(),
    });
  });

  app.get('/api/multiplayer/leaderboard', (_req, res) => {
    const realUsers = db.users
      .filter((u) => !u.banned)
      .map((u) => ({
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        farmName: u.farmName,
        friendCode: u.friendCode,
        isNpc: !!u.isNpc,
        online: Array.from(liveClients.values()).some((c) => c.userId === u.id),
        level: u.level,
        coins: u.farmState?.coins ?? 0,
        ordersCompleted: u.farmState?.stats?.ordersCompleted ?? 0,
        harvests: u.farmState?.stats?.harvests ?? 0,
        likesCount: u.likesCount ?? 0,
      }));
    res.json({
      byLevel: [...realUsers].sort((a, b) => b.level - a.level || b.coins - a.coins).slice(0, 20),
      byCoins: [...realUsers].sort((a, b) => b.coins - a.coins || b.level - a.level).slice(0, 20),
      byOrders: [...realUsers].sort((a, b) => b.ordersCompleted - a.ordersCompleted || b.level - a.level).slice(0, 20),
      byLikes: [...realUsers].sort((a, b) => b.likesCount - a.likesCount || b.level - a.level).slice(0, 20),
    });
  });

  app.post('/api/multiplayer/market/list', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const productId = sanitizeText(req.body?.productId, 40) as ProductId;
    const qty = Math.round(Number(req.body?.qty) || 0);
    const price = Math.round(Number(req.body?.price) || 0);

    if (!(productId in PRODUCTS)) {
      res.status(400).json({ error: 'ไม่พบสินค้าชนิดนี้' });
      return;
    }
    if (qty < 1 || qty > 20) {
      res.status(400).json({ error: 'จำนวนต้องอยู่ระหว่าง 1–20 ชิ้น' });
      return;
    }
    const baseVal = PRODUCTS[productId].sellPrice * qty;
    const minPrice = Math.max(1, Math.round(baseVal * 0.5));
    const maxPrice = Math.max(10, Math.round(baseVal * 4));
    if (price < minPrice || price > maxPrice) {
      res.status(400).json({ error: `ราคาต้องอยู่ระหว่าง ${minPrice}–${maxPrice} เหรียญ` });
      return;
    }
    const myActive = db.market.filter((m) => m.sellerId === me.id && !m.sold).length;
    if (myActive >= 8) {
      res.status(400).json({ error: 'ลงขายในตลาดโลกได้สูงสุด 8 รายการพร้อมกัน' });
      return;
    }

    const listing: MarketListing = {
      id: `mkt_${crypto.randomUUID()}`,
      sellerId: me.id,
      sellerName: me.displayName,
      sellerUsername: me.username,
      productId,
      qty,
      price,
      createdAtMs: Date.now(),
      sold: false,
    };
    db.market.push(listing);
    if (db.market.length > MAX_MARKET_LISTINGS) {
      const active = db.market.filter((m) => !m.sold);
      const soldRecent = db.market.filter((m) => m.sold).slice(-20);
      db.market = [...soldRecent, ...active];
    }
    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings().slice(0, 50) });
    res.status(201).json({ ok: true, listing, market: getActiveMarketListings().slice(0, 50) });
  });

  app.post('/api/multiplayer/market/:listingId/buy', requireAuth, (req: AuthedRequest, res) => {
    const buyer = req.authUser!;
    const listingId = sanitizeText(req.params.listingId, 80);
    const listing = db.market.find((m) => m.id === listingId);
    if (!listing || listing.sold) {
      res.status(409).json({ error: 'สินค้านี้ถูกซื้อไปแล้วหรือไม่พบรายการ' });
      return;
    }
    if (listing.sellerId === buyer.id) {
      res.status(400).json({ error: 'ไม่สามารถซื้อสินค้าของตัวเองได้' });
      return;
    }

    listing.sold = true;
    listing.buyerId = buyer.id;
    listing.buyerName = buyer.displayName;
    listing.soldAtMs = Date.now();

    const seller = db.users.find((u) => u.id === listing.sellerId);
    if (seller) {
      seller.pendingCoins = (seller.pendingCoins || 0) + listing.price;
      notifyUser(seller.id, {
        type: 'notify:event',
        tone: 'gold',
        text: `${buyer.displayName} ซื้อ ${PRODUCTS[listing.productId].name} ×${listing.qty} จากตลาดโลก (+${listing.price} เหรียญ)`,
        pendingCoins: seller.pendingCoins,
      });
    }

    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings().slice(0, 50) });
    res.json({
      ok: true,
      purchased: {
        id: listing.id,
        productId: listing.productId,
        qty: listing.qty,
        price: listing.price,
        sellerName: listing.sellerName,
      },
      market: getActiveMarketListings().slice(0, 50),
    });
  });

  app.delete('/api/multiplayer/market/:listingId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const listingId = sanitizeText(req.params.listingId, 80);
    const idx = db.market.findIndex((m) => m.id === listingId && !m.sold);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบรายการขายนี้' });
      return;
    }
    if (db.market[idx].sellerId !== me.id) {
      res.status(403).json({ error: 'คุณลบได้เฉพาะรายการของตัวเองเท่านั้น' });
      return;
    }
    const removed = db.market.splice(idx, 1)[0];
    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings().slice(0, 50) });
    res.json({ ok: true, removed, market: getActiveMarketListings().slice(0, 50) });
  });

  // --- ADMIN PORTAL (SINGLE-STEP 6-DIGIT PIN "040749" + 3-STRIKE 60S LOCKOUT) ---
  app.post('/api/admin/pin-login', (req, res) => {
    const ip = getClientIp(req);
    const providedEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const emailRaw = providedEmail || DEFAULT_ADMIN_PORTAL_EMAILS[0];
    const pinRaw = typeof req.body?.pin === 'string' ? normalizeAdminPin(req.body.pin) : '';
    const lockoutKey = `${ip}:${emailRaw}`;
    const now = Date.now();
    const existingLock = adminPinLockouts.get(lockoutKey);

    if (existingLock && existingLock.lockedUntilMs > now) {
      const remainingSec = Math.max(1, Math.ceil((existingLock.lockedUntilMs - now) / 1000));
      res.status(429).json({
        error: `กรอกผิดครบ 3 ครั้ง ถูกล็อกชั่วคราว กรุณารอ ${remainingSec} วินาที`,
        code: 'LOCKED',
        lockedUntilMs: existingLock.lockedUntilMs,
        remainingSec,
        attemptsRemaining: 0,
      });
      return;
    }

    if (existingLock && existingLock.lockedUntilMs > 0 && existingLock.lockedUntilMs <= now) {
      adminPinLockouts.delete(lockoutKey);
    }

    if (!/^\d{6}$/.test(pinRaw)) {
      res.status(400).json({ error: 'กรุณากรอกรหัส PIN ตัวเลข 6 หลักเท่านั้น' });
      return;
    }

    const result = verifyAdminPortalCredentials(emailRaw, pinRaw);
    if (!result.ok) {
      const prevFailures = adminPinLockouts.get(lockoutKey)?.failedAttempts ?? 0;
      const nextFailures = prevFailures + 1;
      if (nextFailures >= ADMIN_PIN_MAX_ATTEMPTS) {
        const lockedUntilMs = now + ADMIN_PIN_LOCKOUT_MS;
        adminPinLockouts.set(lockoutKey, { failedAttempts: nextFailures, lockedUntilMs });
        logAudit(emailRaw, 'admin.pin_lockout', ip, 'กรอก PIN แอดมินผิด 3 ครั้ง (ล็อก 60 วินาที)');
        saveDb();
        res.status(429).json({
          error: 'กรอกผิดครบ 3 ครั้ง ระบบล็อกหน้าเข้าสู่ระบบ 60 วินาที',
          code: 'LOCKED',
          lockedUntilMs,
          remainingSec: 60,
          attemptsRemaining: 0,
        });
        return;
      }
      adminPinLockouts.set(lockoutKey, { failedAttempts: nextFailures, lockedUntilMs: 0 });
      const attemptsRemaining = Math.max(0, ADMIN_PIN_MAX_ATTEMPTS - nextFailures);
      logAudit(emailRaw, 'admin.pin_failed', ip, `กรอก PIN แอดมินไม่ถูกต้อง (เหลือ ${attemptsRemaining} ครั้ง)`);
      saveDb();
      res.status(403).json({
        error: `รหัส PIN 6 หลักไม่ถูกต้อง (เหลือโอกาส ${attemptsRemaining} ครั้ง)`,
        code: 'INVALID_CREDENTIALS',
        attemptsRemaining,
        failedAttempts: nextFailures,
      });
      return;
    }

    adminPinLockouts.delete(lockoutKey);
    const issued = issueAdminSession(`pin_admin:${result.email}`, {
      adminEmail: result.email,
      viaPinPortal: true,
    });
    logAudit(result.email, 'admin.pin_login', ip, 'เข้าสู่ระบบ Admin Portal แบบขั้นตอนเดียวสำเร็จ');
    saveDb();
    res.json({
      ok: true,
      adminToken: issued.token,
      adminEmail: result.email,
      sessionExpiry: issued.expiresAtMs,
    });
  });

  app.get('/api/admin/pin-session', (req, res) => {
    const athHeader = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
    if (athHeader.length < 16) {
      res.json({ isAdminAuthenticated: false, adminEmail: null, sessionExpiry: null });
      return;
    }
    const ath = hashToken(athHeader);
    const aSess = adminSessions.get(ath);
    if (!aSess || aSess.expiresAtMs < Date.now() || !aSess.viaPinPortal || !aSess.adminEmail) {
      if (aSess && aSess.expiresAtMs < Date.now()) adminSessions.delete(ath);
      res.json({ isAdminAuthenticated: false, adminEmail: null, sessionExpiry: null });
      return;
    }
    res.json({
      isAdminAuthenticated: true,
      adminEmail: aSess.adminEmail,
      sessionExpiry: aSess.expiresAtMs,
    });
  });

  app.post('/api/admin/pin-logout', (req, res) => {
    const athHeader = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
    if (athHeader.length >= 16) {
      const ath = hashToken(athHeader);
      const aSess = adminSessions.get(ath);
      if (aSess?.adminEmail) {
        logAudit(aSess.adminEmail, 'admin.pin_logout', getClientIp(req), 'ออกจากระบบ Admin Portal');
      }
      adminSessions.delete(ath);
      saveDb();
    }
    res.json({ ok: true });
  });

  // --- ADMIN PANEL PROTECTION (ENV OR ONE-TIME CLAIM + RBAC + RATE LIMIT) ---
  app.get('/api/admin/status', async (req, res) => {
    const found = lookupSessionUser(req);
    const syncedFlag = found ? await syncUserAdminFromDb(found.user) : false;
    const isDbAdmin = syncedFlag === true;
    const effectiveFound = syncedFlag === null ? null : found;
    const envConfigured = getEnvAdminPasscode().length > 0;
    const hasClaimedPasscode = !!db.adminConfig.passcodeHash;
    let adminUnlocked = false;
    let adminEmail: string | null = null;
    let sessionExpiry: number | null = null;
    const athHeader = typeof req.headers['x-admin-token'] === 'string' ? req.headers['x-admin-token'].trim() : '';
    if (athHeader.length >= 16) {
      const now = Date.now();
      const aSess = adminSessions.get(hashToken(athHeader));
      if (aSess && aSess.expiresAtMs >= now) {
        if (aSess.expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
          aSess.expiresAtMs = now + ADMIN_TOKEN_TTL_MS;
          saveDb();
        }
        if (aSess.viaPinPortal && aSess.adminEmail) {
          adminUnlocked = true;
          adminEmail = aSess.adminEmail;
          sessionExpiry = aSess.expiresAtMs;
        } else if (effectiveFound && aSess.userId === effectiveFound.user.id && isDbAdmin) {
          adminUnlocked = true;
          sessionExpiry = aSess.expiresAtMs;
        }
      }
    }
    res.json({
      envConfigured,
      hasClaimedPasscode,
      needsInitialSetup: !envConfigured && !hasClaimedPasscode,
      isSignedIn: !!effectiveFound || adminUnlocked,
      isAdminRole: isDbAdmin || adminUnlocked,
      adminUnlocked,
      adminEmail,
      sessionExpiry,
    });
  });

  // One-time claim flow if ADMIN_PASSCODE env var is unset and no admin passcode has been claimed yet
  app.post('/api/admin/setup', requireAuth, (req: AuthedRequest, res) => {
    if (getEnvAdminPasscode().length > 0 || db.adminConfig.passcodeHash) {
      res.status(409).json({ error: 'ระบบป้องกันแอดมินถูกตั้งค่าเรียบร้อยแล้ว' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 64) {
      res.status(400).json({ error: 'รหัส Admin Panel ต้องมีอย่างน้อย 6 ตัวอักษร' });
      return;
    }
    const me = req.authUser!;
    db.adminConfig = {
      passcodeHash: hashSecret(passcode),
      claimedByUserId: me.id,
      claimedAtMs: Date.now(),
    };
    me.role = 'admin';
    me.isAdmin = true;
    logAudit(me.username, 'admin.setup', me.username, 'ตั้งค่ารหัส Admin Panel ครั้งแรกและรับสิทธิ์แอดมินถาวร');
    saveDb();
    void setUserAdminFlagInNeon(me.id, true);

    const issued = issueAdminSession(me.id);
    for (const c of liveClients.values()) {
      if (c.userId === me.id) c.role = 'admin';
    }
    res.status(201).json({
      ok: true,
      adminToken: issued.token,
      sessionExpiry: issued.expiresAtMs,
      user: toPublicProfile(me),
    });
  });

  // Unlock Admin Panel with verified passcode (always required for elevated adminToken)
  app.post('/api/admin/login', requireAuth, (req: AuthedRequest, res) => {
    const ip = getClientIp(req);
    const me = req.authUser!;
    const rl = checkRateLimit(`adminlogin:${ip}:${me.id}`, 5, 120_000);
    if (!rl.allowed) {
      res.status(429).json({ error: `กรอกรหัส Admin ผิดเกินกำหนด กรุณารอ ${rl.retryAfterSec} วินาที` });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const isExactAdminPin = normalizeAdminPin(passcode) === ADMIN_VERIFICATION_PIN;
    if (!isExactAdminPin && !isAdminPasscodeConfigured()) {
      res.status(400).json({ error: 'ยังไม่ได้ตั้งค่ารหัส Admin Panel' });
      return;
    }
    if (!verifyAdminPasscode(passcode)) {
      logAudit(me.username, 'admin.login_failed', ip, 'กรอกรหัสผ่าน Admin Panel ไม่ถูกต้อง');
      saveDb();
      res.status(403).json({ error: 'รหัสผ่าน Admin Panel ไม่ถูกต้อง' });
      return;
    }
    // Knowing the configured server passcode promotes this authenticated account to permanent admin
    if (!isUserAdmin(me)) {
      me.role = 'admin';
      me.isAdmin = true;
      void setUserAdminFlagInNeon(me.id, true);
      for (const c of liveClients.values()) {
        if (c.userId === me.id) c.role = 'admin';
      }
    }
    logAudit(me.username, 'admin.login', me.username, 'ยืนยันตัวตนเข้าสู่ Admin Panel สำเร็จ');
    saveDb();
    const issued = issueAdminSession(me.id);
    res.json({ ok: true, adminToken: issued.token, sessionExpiry: issued.expiresAtMs, user: toPublicProfile(me) });
  });

  app.post('/api/admin/logout', requireAdmin, (req: AuthedRequest, res) => {
    if (req.adminTokenHash) {
      adminSessions.delete(req.adminTokenHash);
      saveDb();
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    // Sync accounts deleted directly inside Neon SQL Console so they vanish immediately
    if (isNeonConfigured()) {
      const dbIds = await fetchExistingUserIdsFromNeon();
      if (dbIds && dbIds.size > 0) {
        const nowSync = Date.now();
        const missingIds = db.users
          .filter((u) => isDirectDeletePruneCandidate(u, nowSync) && !dbIds.has(u.id))
          .map((u) => u.id);
        for (const mid of missingIds) {
          purgeUserFromMemory(mid);
        }
      }
    }
    const online = getPresenceList();
    const users = db.users
      .filter((u) => !u.isNpc)
      .map((u) => {
        const banInfo = getUserBanInfo(u);
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          farmName: u.farmName,
          friendCode: u.friendCode,
          role: isUserAdmin(u) ? 'admin' : 'player',
          isAdmin: isUserAdmin(u),
          banned: banInfo.isBanned,
          isBanned: banInfo.isBanned,
          banReason: banInfo.banReason,
          banExpiresAt: banInfo.banExpiresAt,
          mutedUntilMs: u.mutedUntilMs || 0,
          level: u.level,
          exp: u.farmState?.exp ?? 0,
          coins: u.farmState?.coins ?? 0,
          diamonds: u.farmState?.diamonds ?? 0,
          barnCapacity: u.farmState?.barnCapacity ?? 80,
          siloCapacity: u.farmState?.siloCapacity ?? 50,
          pendingCoins: u.pendingCoins ?? 0,
          friendsCount: u.friends.length,
          likesCount: u.likesCount ?? 0,
          online: online.some((o) => o.userId === u.id),
          createdAtMs: u.createdAtMs,
          lastSeenMs: u.lastSeenMs ?? u.updatedAtMs,
        };
      })
      .sort((a, b) => Number(b.online) - Number(a.online) || b.lastSeenMs - a.lastSeenMs);

    const activeAnn = getActiveAnnouncement();

    res.json({
      stats: {
        totalUsers: users.length,
        onlineUsers: online.length,
        activeConnections: liveClients.size,
        bannedUsers: users.filter((u) => u.banned).length,
        adminCount: users.filter((u) => u.role === 'admin').length,
        activeMarketListings: db.market.filter((m) => !m.sold).length,
        totalChatMessages: db.chat.length,
      },
      envPasscodeActive: getEnvAdminPasscode().length > 0,
      announcement: activeAnn,
      users,
      online,
      chat: [...db.chat].slice(-60).reverse(),
      market: getActiveMarketListings().slice(0, 60),
      auditLogs: [...db.auditLogs].slice(-120).reverse(),
    });
  });

  app.get('/api/admin/users/:userId/snapshot', requireAdmin, (req: AuthedRequest, res) => {
    const userId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === userId && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นนี้' });
      return;
    }
    const items = target.farmState?.items ?? createInitialItems();
    const unlockedZones: ZoneId[] = target.farmState?.unlockedZones ?? ['starter'];
    res.json({
      snapshot: {
        userId: target.id,
        displayName: target.displayName,
        farmName: target.farmName,
        friendCode: target.friendCode,
        level: target.level,
        unlockedZones,
        items,
        updatedAtMs: target.updatedAtMs,
        likesCount: target.likesCount ?? 0,
        watersCount: target.watersCount ?? 0,
        roadside: target.farmState?.roadside ?? [],
        guestbook: target.guestbook ?? [],
      },
    });
  });

  app.post('/api/admin/announce', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const message = sanitizeText(req.body?.message, 220);
    const tone = req.body?.tone === 'warn' || req.body?.tone === 'gold' ? req.body.tone : 'info';
    const displayMode = req.body?.displayMode === 'popup' ? 'popup' : 'banner';
    const rawExp = req.body?.expiresAtMs;
    const expiresAtMs =
      rawExp && Number.isFinite(Number(rawExp)) && Number(rawExp) > Date.now()
        ? Number(rawExp)
        : null;
    if (!message) {
      db.announcement = null;
      logAudit(admin.username, 'admin.announce_clear');
      saveDb();
      broadcastAll({ type: 'admin:announce', announcement: null });
      res.json({ ok: true, announcement: null });
      return;
    }
    const ann: ServerAnnouncement = {
      id: `ann_${crypto.randomUUID()}`,
      message,
      byName: admin.displayName,
      tone,
      displayMode,
      expiresAtMs,
      createdAtMs: Date.now(),
    };
    db.announcement = ann;
    logAudit(admin.username, 'admin.announce', undefined, `${displayMode}: ${message}`);
    saveDb();
    broadcastAll({ type: 'admin:announce', announcement: ann });
    res.json({ ok: true, announcement: ann });
  });

  app.get('/api/economy/config', (_req, res) => {
    res.json({ config: sanitizeEconomyConfig(db.economyConfig) });
  });

  app.post('/api/economy/config', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const nextConfig = sanitizeEconomyConfig({
      ...sanitizeEconomyConfig(db.economyConfig),
      ...(req.body && typeof req.body === 'object' ? req.body : {}),
    });
    db.economyConfig = nextConfig;
    logAudit(
      admin.username,
      'admin.economy_config',
      undefined,
      `EXP×${nextConfig.expMultiplier} Coin×${nextConfig.coinMultiplier} Drop=${nextConfig.dropRatePct}% Disc=${nextConfig.speedUpDiscountPct}% UnlockAll=${nextConfig.unlockAllAreasOverride}`
    );
    saveDb();
    broadcastAll({ type: 'economy:config', config: nextConfig });
    res.json({ ok: true, config: nextConfig });
  });

  app.get('/api/admin/users/:userId/inventory', requireAdmin, (req: AuthedRequest, res) => {
    const userId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === userId && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นนี้' });
      return;
    }
    const fsObj = target.farmState || createInitialSaveState();
    res.json({
      userId: target.id,
      username: target.username,
      coins: Math.max(0, Math.round(fsObj.coins || 0)),
      pendingCoins: Math.max(0, Math.round(target.pendingCoins || 0)),
      diamonds: Math.max(0, Math.round(fsObj.diamonds || 0)),
      lures: Math.max(0, Math.round(fsObj.lures || 0)),
      vouchers: Math.max(0, Math.round(fsObj.vouchers || 0)),
      inventory: fsObj.inventory || {},
      materials: fsObj.materials || {},
      ores: fsObj.ores || {},
      fertilizers: fsObj.fertilizers || {},
      storedDecor: fsObj.storedDecor || {},
    });
  });

  app.post('/api/admin/users/:userId/action', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const userId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === userId && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นนี้' });
      return;
    }
    const action = sanitizeText(req.body?.action, 40);
    let responseExtra: Record<string, unknown> = {};

    if (action === 'ban') {
      if (target.id === admin.id) {
        res.status(400).json({ error: 'ไม่สามารถแบนตัวเองได้' });
        return;
      }
      const durationRaw = typeof req.body?.duration === 'string' ? req.body.duration : 'permanent';
      const validDuration: BanDurationKey =
        durationRaw === '1h' || durationRaw === '24h' || durationRaw === '7d' || durationRaw === 'permanent'
          ? durationRaw
          : 'permanent';
      const explicitExpires =
        typeof req.body?.banExpiresAt === 'number' && Number.isFinite(req.body.banExpiresAt) && req.body.banExpiresAt > Date.now()
          ? Math.round(req.body.banExpiresAt)
          : req.body?.banExpiresAt === null
            ? null
            : computeBanExpiresAt(validDuration, Date.now());
      target.banned = true;
      target.banReason = sanitizeText(req.body?.reason, 160) || 'ละเมิดกติกาชุมชน';
      target.banExpiresAt = explicitExpires;
      const banInfo: BanInfo = {
        isBanned: true,
        banReason: target.banReason,
        banExpiresAt: target.banExpiresAt,
      };
      revokeUserSessions(target.id);
      disconnectUser(target.id, `บัญชีถูกระงับ: ${target.banReason}`, { suspended: true, ban: banInfo });
      logAudit(
        admin.username,
        'user.ban',
        target.username,
        `${target.banReason} (${explicitExpires ? `until ${new Date(explicitExpires).toISOString()}` : 'permanent'})`
      );
      responseExtra = { ban: banInfo };
    } else if (action === 'unban') {
      target.banned = false;
      target.banReason = undefined;
      target.banExpiresAt = null;
      logAudit(admin.username, 'user.unban', target.username, 'Account suspension lifted');
      responseExtra = { ban: { isBanned: false, banReason: '', banExpiresAt: null } };
    } else if (action === 'mute') {
      const minutes = Math.max(1, Math.min(1440, Math.round(Number(req.body?.minutes) || 10)));
      target.mutedUntilMs = Date.now() + minutes * 60_000;
      notifyUser(target.id, {
        type: 'notify:event',
        tone: 'warn',
        text: `คุณถูกปิดแชทชั่วคราวเป็นเวลา ${minutes} นาที`,
      });
      logAudit(admin.username, 'user.mute', target.username, `${minutes} นาที`);
    } else if (action === 'unmute') {
      target.mutedUntilMs = 0;
      logAudit(admin.username, 'user.unmute', target.username);
    } else if (action === 'kick') {
      disconnectUser(target.id, 'ถูกเตะออกจากเซิร์ฟเวอร์โดยผู้ดูแล');
      logAudit(admin.username, 'user.kick', target.username);
    } else if (action === 'role') {
      if (target.id === admin.id) {
        res.status(400).json({ error: 'ไม่สามารถลดสิทธิ์ตัวเองได้' });
        return;
      }
      const nextRole = req.body?.role === 'admin' ? 'admin' : 'player';
      const nextIsAdmin = nextRole === 'admin';
      target.role = nextRole;
      target.isAdmin = nextIsAdmin;
      void setUserAdminFlagInNeon(target.id, nextIsAdmin);
      if (!nextIsAdmin) {
        for (const [th, s] of adminSessions.entries()) {
          if (s.userId === target.id && !s.viaPinPortal) adminSessions.delete(th);
        }
      }
      for (const c of liveClients.values()) {
        if (c.userId === target.id) c.role = nextRole;
      }
      logAudit(
        admin.username,
        'user.role',
        target.username,
        nextIsAdmin ? 'admin (permanent is_admin=true)' : 'player (is_admin=false)'
      );
    } else if (action === 'grant') {
      if (!target.farmState) target.farmState = createInitialSaveState();
      const coins = Math.max(-100_000, Math.min(1_000_000, Math.round(Number(req.body?.coins) || 0)));
      const diamonds = Math.max(-10_000, Math.min(100_000, Math.round(Number(req.body?.diamonds) || 0)));
      const level = req.body?.level !== undefined ? Math.max(1, Math.min(500, Math.round(Number(req.body.level) || target.level))) : null;
      if (coins > 0) {
        target.pendingCoins = (target.pendingCoins || 0) + coins;
      } else if (coins < 0) {
        target.farmState.coins = applyClawbackAmount(target.farmState.coins || 0, Math.abs(coins));
      }
      target.farmState.diamonds = Math.max(0, (target.farmState.diamonds || 0) + diamonds);
      if (level !== null) {
        target.farmState.level = level;
        target.level = level;
      }
      notifyUser(target.id, {
        type: 'notify:event',
        tone: coins < 0 || diamonds < 0 ? 'warn' : 'gold',
        text: `ผู้ดูแลระบบปรับข้อมูลบัญชีของคุณ: ${coins ? `${coins > 0 ? '+' : ''}${coins} เหรียญ ` : ''}${diamonds ? `${diamonds > 0 ? '+' : ''}${diamonds} เพชร` : ''}`.trim(),
        pendingCoins: target.pendingCoins || 0,
        grantDiamonds: diamonds,
        grantLevel: level,
        syncState: buildLiveSyncPayload(target),
      });
      logAudit(admin.username, 'user.grant', target.username, `coins=${coins}, diamonds=${diamonds}, level=${level ?? '-'}`);
    } else if (action === 'revoke') {
      if (!target.farmState) target.farmState = createInitialSaveState();
      const fsObj = target.farmState;
      const details: string[] = [];

      const coinsDeduct = clampNonNegativeInt(req.body?.coins);
      const diamondsDeduct = clampNonNegativeInt(req.body?.diamonds);
      const luresDeduct = clampNonNegativeInt(req.body?.lures);
      const vouchersDeduct = clampNonNegativeInt(req.body?.vouchers);

      if (coinsDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.coins || 0));
        const afterFarm = applyClawbackAmount(before, coinsDeduct);
        const remaining = Math.max(0, coinsDeduct - (before - afterFarm));
        fsObj.coins = afterFarm;
        if (remaining > 0) {
          target.pendingCoins = applyClawbackAmount(target.pendingCoins || 0, remaining);
        }
        details.push(`coins -${before - afterFarm}`);
      }
      if (diamondsDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.diamonds || 0));
        fsObj.diamonds = applyClawbackAmount(before, diamondsDeduct);
        details.push(`diamonds -${before - fsObj.diamonds}`);
      }
      if (luresDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.lures || 0));
        fsObj.lures = applyClawbackAmount(before, luresDeduct);
        details.push(`lures -${before - fsObj.lures}`);
      }
      if (vouchersDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.vouchers || 0));
        fsObj.vouchers = applyClawbackAmount(before, vouchersDeduct);
        details.push(`vouchers -${before - fsObj.vouchers}`);
      }

      const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket : '';
      const itemId = sanitizeText(req.body?.itemId, 60);
      const removeAll = Boolean(req.body?.removeAll);
      const itemQty = clampNonNegativeInt(req.body?.qty);

      if (itemId && ['inventory', 'materials', 'ores', 'fertilizers', 'storedDecor'].includes(bucket)) {
        const bucketKey = bucket as 'inventory' | 'materials' | 'ores' | 'fertilizers' | 'storedDecor';
        const mapObj = ((fsObj as unknown as Record<string, Record<string, number> | undefined>)[bucketKey] ||= {});
        const before = clampNonNegativeInt(mapObj[itemId]);
        const nextQty = removeAll ? 0 : applyClawbackAmount(before, itemQty || 1);
        if (nextQty <= 0) {
          delete mapObj[itemId];
        } else {
          mapObj[itemId] = nextQty;
        }
        details.push(`${bucketKey}.${itemId} ${before}->${nextQty}`);
      }

      if (details.length === 0) {
        res.status(400).json({ error: 'กรุณาระบุสกุลเงินหรือไอเทมที่ต้องการดึงคืน' });
        return;
      }

      const syncPayload = buildLiveSyncPayload(target);
      notifyUser(target.id, {
        type: 'notify:event',
        tone: 'warn',
        text: `ผู้ดูแลระบบปรับปรุงยอดไอเทม/สกุลเงินของคุณ (${details.join(', ')})`,
        pendingCoins: target.pendingCoins || 0,
        syncState: syncPayload,
      });
      logAudit(admin.username, 'user.revoke', target.username, details.join(', '));
      responseExtra = {
        revoked: details,
        inventorySnapshot: {
          coins: Math.max(0, Math.round(fsObj.coins || 0)),
          pendingCoins: Math.max(0, Math.round(target.pendingCoins || 0)),
          diamonds: Math.max(0, Math.round(fsObj.diamonds || 0)),
          lures: Math.max(0, Math.round(fsObj.lures || 0)),
          vouchers: Math.max(0, Math.round(fsObj.vouchers || 0)),
          inventory: fsObj.inventory || {},
          materials: fsObj.materials || {},
          ores: fsObj.ores || {},
          fertilizers: fsObj.fertilizers || {},
          storedDecor: fsObj.storedDecor || {},
        },
      };
    } else if (action === 'reset_pin') {
      const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';
      if (!isValidPin(newPin)) {
        res.status(400).json({ error: 'PIN ใหม่ต้องเป็นตัวเลข 6 หลักเท่านั้น' });
        return;
      }
      target.passwordHash = hashSecret(newPin);
      revokeUserSessions(target.id);
      disconnectUser(target.id, 'รหัส PIN ถูกรีเซ็ตโดยผู้ดูแล กรุณาเข้าสู่ระบบใหม่');
      logAudit(admin.username, 'user.reset_pin', target.username, 'รีเซ็ต PIN 6 หลัก');
    } else if (action === 'edit_account') {
      if (!target.farmState) {
        target.farmState = createInitialSaveState();
      }
      const fsObj = target.farmState;
      const clampInt = (v: unknown, min: number, max: number) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return undefined;
        return Math.max(min, Math.min(max, Math.round(n)));
      };
      const nextLv = clampInt(req.body?.level, 1, 500);
      const nextExp = clampInt(req.body?.exp, 0, 100_000_000);
      const nextCoins = clampInt(req.body?.coins, 0, 1_000_000_000);
      const nextDiamonds = clampInt(req.body?.diamonds, 0, 10_000_000);
      const nextBarn = clampInt(req.body?.barnCapacity, 25, 10_000);
      const nextSilo = clampInt(req.body?.siloCapacity, 25, 10_000);
      if (nextLv !== undefined) {
        fsObj.level = nextLv;
        target.level = nextLv;
      }
      if (nextExp !== undefined) fsObj.exp = nextExp;
      if (nextCoins !== undefined) fsObj.coins = nextCoins;
      if (nextDiamonds !== undefined) fsObj.diamonds = nextDiamonds;
      if (nextBarn !== undefined) fsObj.barnCapacity = nextBarn;
      if (nextSilo !== undefined) fsObj.siloCapacity = nextSilo;
      notifyUser(target.id, {
        type: 'notify:event',
        tone: 'gold',
        text: 'ผู้ดูแลระบบอัปเดตข้อมูลบัญชีของคุณแล้ว',
        syncState: buildLiveSyncPayload(target),
      });
      logAudit(
        admin.username,
        'user.edit_account',
        target.username,
        `LV=${fsObj.level} EXP=${fsObj.exp} C=${fsObj.coins} D=${fsObj.diamonds} B=${fsObj.barnCapacity} S=${fsObj.siloCapacity}`
      );
    } else if (action === 'wipe_farm') {
      target.farmState = createInitialSaveState();
      target.level = 1;
      target.pendingCoins = 0;
      notifyUser(target.id, {
        type: 'notify:event',
        tone: 'warn',
        text: 'ฟาร์มของคุณถูกรีเซ็ตเป็นเลเวล 1 โดยผู้ดูแลระบบ',
        fullState: target.farmState,
      });
      logAudit(admin.username, 'user.wipe_farm', target.username, 'Reset farm to Level 1');
    } else {
      res.status(400).json({ error: 'ไม่รองรับคำสั่งนี้' });
      return;
    }

    target.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, ...responseExtra });
  });

  app.delete('/api/admin/users/:userId', requireAdmin, async (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const userId = sanitizeText(req.params.userId, 80);
    if (!userId) {
      res.status(400).json({ error: 'ไม่พบรหัสบัญชีที่ต้องการลบ' });
      return;
    }
    const target = db.users.find((u) => u.id === userId);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นนี้ในระบบ' });
      return;
    }
    if (target.isNpc || target.id === NPC_LUNG_ID) {
      res.status(400).json({ error: 'ไม่สามารถลบบัญชี NPC ของระบบได้' });
      return;
    }
    if (target.id === admin.id) {
      res.status(400).json({ error: 'ไม่สามารถลบบัญชีของตัวเองได้' });
      return;
    }

    let affectedTables: Record<string, number> = {};
    if (isNeonConfigured()) {
      try {
        const delRes = await deleteUserCascadeFromNeon(target.id);
        affectedTables = delRes.affectedTables;
      } catch {
        res.status(500).json({ error: 'ลบข้อมูลจากฐานข้อมูล Neon ไม่สำเร็จ' });
        return;
      }
    }

    const removed = purgeUserFromMemory(target.id);
    const removedUsername = removed?.username || target.username;
    logAudit(
      admin.username,
      'user.delete',
      removedUsername,
      `permanently deleted account (${target.id}) and related database records`
    );
    saveDb();
    res.json({
      ok: true,
      deletedUserId: target.id,
      username: removedUsername,
      affectedTables,
    });
  });

  app.delete('/api/admin/chat/:msgId', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const msgId = sanitizeText(req.params.msgId, 80);
    const idx = db.chat.findIndex((m) => m.id === msgId);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบข้อความนี้' });
      return;
    }
    const removed = db.chat.splice(idx, 1)[0];
    logAudit(admin.username, 'chat.delete', removed.username, removed.text.slice(0, 60));
    saveDb();
    broadcastAll({ type: 'chat:deleted', msgId });
    res.json({ ok: true });
  });

  app.delete('/api/admin/market/:listingId', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const listingId = sanitizeText(req.params.listingId, 80);
    const idx = db.market.findIndex((m) => m.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบรายการตลาดนี้' });
      return;
    }
    const removed = db.market.splice(idx, 1)[0];
    logAudit(admin.username, 'market.delete', removed.sellerUsername, `${removed.productId} x${removed.qty}`);
    saveDb();
    broadcastAll({ type: 'market:updated', market: getActiveMarketListings().slice(0, 50) });
    res.json({ ok: true });
  });

  app.post('/api/admin/passcode', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    if (getEnvAdminPasscode().length > 0) {
      res.status(400).json({ error: 'รหัส Admin ถูกควบคุมผ่าน ADMIN_PASSCODE ใน Environment' });
      return;
    }
    const nextPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    if (nextPasscode.length < 6 || nextPasscode.length > 64) {
      res.status(400).json({ error: 'รหัสผ่าน Admin ใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
      return;
    }
    db.adminConfig.passcodeHash = hashSecret(nextPasscode);
    logAudit(admin.username, 'admin.passcode_rotated');
    saveDb();
    res.json({ ok: true });
  });

  // --- ADMIN GIFT-ANYTHING -> PLAYER MAILBOX ---
  function sanitizeMailboxReward(raw: unknown): MailboxReward | null {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const out: MailboxReward = {};
    let hasAnything = false;

    const coins = Math.max(0, Math.min(100_000_000, Math.round(Number(r.coins) || 0)));
    if (coins > 0) {
      out.coins = coins;
      hasAnything = true;
    }
    const diamonds = Math.max(0, Math.min(100_000, Math.round(Number(r.diamonds) || 0)));
    if (diamonds > 0) {
      out.diamonds = diamonds;
      hasAnything = true;
    }
    const exp = Math.max(0, Math.min(10_000_000, Math.round(Number(r.exp) || 0)));
    if (exp > 0) {
      out.exp = exp;
      hasAnything = true;
    }
    if (r.level !== undefined && r.level !== null && r.level !== '') {
      const level = Math.max(1, Math.min(500, Math.round(Number(r.level) || 0)));
      if (level >= 1) {
        out.level = level;
        hasAnything = true;
      }
    }
    const lures = Math.max(0, Math.min(9999, Math.round(Number(r.lures) || 0)));
    if (lures > 0) {
      out.lures = lures;
      hasAnything = true;
    }

    if (r.products && typeof r.products === 'object') {
      const cleanProducts: Partial<Record<ProductId, number>> = {};
      for (const [k, v] of Object.entries(r.products as Record<string, unknown>)) {
        if (!(k in PRODUCTS)) continue;
        const qty = Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanProducts[k as ProductId] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanProducts).length > 0) out.products = cleanProducts;
    }

    if (r.materials && typeof r.materials === 'object') {
      const cleanMaterials: Partial<Record<MaterialId, number>> = {};
      for (const [k, v] of Object.entries(r.materials as Record<string, unknown>)) {
        if (!(k in MATERIALS)) continue;
        const qty = Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanMaterials[k as MaterialId] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanMaterials).length > 0) out.materials = cleanMaterials;
    }

    if (r.ores && typeof r.ores === 'object') {
      const cleanOres: Partial<Record<OreId, number>> = {};
      for (const [k, v] of Object.entries(r.ores as Record<string, unknown>)) {
        if (!ALLOWED_ORES.has(k)) continue;
        const qty = Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanOres[k as OreId] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanOres).length > 0) out.ores = cleanOres;
    }

    if (r.placeables && typeof r.placeables === 'object') {
      const cleanPlaceables: Partial<Record<PlaceableKind, number>> = {};
      for (const [k, v] of Object.entries(r.placeables as Record<string, unknown>)) {
        if (!(k in PLACEABLES)) continue;
        const qty = Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanPlaceables[k as PlaceableKind] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanPlaceables).length > 0) out.placeables = cleanPlaceables;
    }

    return hasAnything ? out : null;
  }

  function appendMailboxMessage(user: StoredUser, msg: MailboxMessage) {
    if (!Array.isArray(user.mailbox)) user.mailbox = [];
    user.mailbox.unshift(msg);
    if (user.mailbox.length > MAX_MAILBOX_MESSAGES) {
      // Prefer dropping oldest already-claimed messages first
      while (user.mailbox.length > MAX_MAILBOX_MESSAGES) {
        const claimedIdx = [...user.mailbox].reverse().findIndex((m) => m.claimedAtMs !== null);
        if (claimedIdx !== -1) {
          user.mailbox.splice(user.mailbox.length - 1 - claimedIdx, 1);
        } else {
          user.mailbox.pop();
        }
      }
    }
  }

  app.post('/api/admin/gift', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.authUser!;
    const targetUserId = sanitizeText(req.body?.targetUserId, 80);
    const title = sanitizeText(req.body?.title, 80) || 'ของขวัญจากผู้ดูแลระบบ';
    const body = sanitizeText(req.body?.body, 280) || 'ขอบคุณที่ร่วมสนุกใน Sunnyvale Farm 3D!';
    const rewards = sanitizeMailboxReward(req.body?.rewards);

    if (!rewards) {
      res.status(400).json({ error: 'กรุณาเลือกรางวัลหรือไอเทมอย่างน้อย 1 อย่าง' });
      return;
    }

    const targets =
      targetUserId === 'all'
        ? db.users.filter((u) => !u.isNpc)
        : db.users.filter((u) => !u.isNpc && u.id === targetUserId);

    if (targets.length === 0) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นเป้าหมาย' });
      return;
    }

    const rawClientId = typeof req.body?.clientId === 'string' ? req.body.clientId.trim() : '';
    const sharedMsgId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawClientId) ? rawClientId : null;
    const now = Date.now();
    for (const u of targets) {
      const msgId = sharedMsgId || `mail_${crypto.randomUUID()}`;
      if (Array.isArray(u.mailbox) && u.mailbox.some((m) => m.id === msgId)) {
        continue;
      }
      const msg: MailboxMessage = {
        id: msgId,
        fromName: admin.displayName || 'Admin',
        title,
        body,
        rewards,
        createdAtMs: now,
        claimedAtMs: null,
      };
      appendMailboxMessage(u, msg);
      u.updatedAtMs = now;
      notifyUser(u.id, {
        type: 'notify:event',
        tone: 'gold',
        text: `คุณได้รับพัสดุใหม่ในกล่องข้อความ: ${title}`,
        refreshMailbox: true,
        unreadMailboxCount: getUnreadMailboxCount(u),
      });
    }

    const summary = [
      rewards.coins ? `${rewards.coins} เหรียญ` : '',
      rewards.diamonds ? `${rewards.diamonds} เพชร` : '',
      rewards.exp ? `${rewards.exp} EXP` : '',
      rewards.level ? `LV.${rewards.level}` : '',
      rewards.lures ? `เหยื่อตกปลา ${rewards.lures}` : '',
      rewards.products ? `สินค้า ${Object.keys(rewards.products).length} ชนิด` : '',
      rewards.materials ? `วัสดุ ${Object.keys(rewards.materials).length} ชนิด` : '',
      rewards.ores ? `แร่ ${Object.keys(rewards.ores).length} ชนิด` : '',
      rewards.placeables ? `ของตกแต่ง/สิ่งปลูกสร้าง ${Object.keys(rewards.placeables).length} ชนิด` : '',
    ]
      .filter(Boolean)
      .join(', ');

    logAudit(
      admin.username,
      targetUserId === 'all' ? 'admin.gift_all' : 'admin.gift',
      targetUserId === 'all' ? `all(${targets.length})` : targets[0].username,
      `${title} [${summary}]`
    );
    saveDb();
    res.json({ ok: true, sentCount: targets.length, summary });
  });

  // --- PLAYER MAILBOX (INBOX FOR ADMIN GIFTS) ---
  function mergeRewards(base: MailboxReward, add: MailboxReward): MailboxReward {
    const out: MailboxReward = {
      coins: (base.coins || 0) + (add.coins || 0),
      diamonds: (base.diamonds || 0) + (add.diamonds || 0),
      exp: (base.exp || 0) + (add.exp || 0),
      level: Math.max(base.level || 0, add.level || 0) || undefined,
      lures: (base.lures || 0) + (add.lures || 0),
      products: { ...(base.products || {}) },
      materials: { ...(base.materials || {}) },
      ores: { ...(base.ores || {}) },
      placeables: { ...(base.placeables || {}) },
    };
    if (add.products) {
      for (const [k, v] of Object.entries(add.products)) {
        const pid = k as ProductId;
        out.products![pid] = (out.products![pid] || 0) + (v || 0);
      }
    }
    if (add.materials) {
      for (const [k, v] of Object.entries(add.materials)) {
        const mid = k as MaterialId;
        out.materials![mid] = (out.materials![mid] || 0) + (v || 0);
      }
    }
    if (add.ores) {
      for (const [k, v] of Object.entries(add.ores)) {
        const oid = k as OreId;
        out.ores![oid] = (out.ores![oid] || 0) + (v || 0);
      }
    }
    if (add.placeables) {
      for (const [k, v] of Object.entries(add.placeables)) {
        const pk = k as PlaceableKind;
        out.placeables![pk] = (out.placeables![pk] || 0) + (v || 0);
      }
    }
    if (Object.keys(out.products!).length === 0) delete out.products;
    if (Object.keys(out.materials!).length === 0) delete out.materials;
    if (Object.keys(out.ores!).length === 0) delete out.ores;
    if (Object.keys(out.placeables!).length === 0) delete out.placeables;
    if (!out.coins) delete out.coins;
    if (!out.diamonds) delete out.diamonds;
    if (!out.exp) delete out.exp;
    if (!out.lures) delete out.lures;
    return out;
  }

  app.get('/api/mailbox', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const messages = Array.isArray(me.mailbox) ? me.mailbox : [];
    res.json({
      messages,
      unreadCount: getUnreadMailboxCount(me),
    });
  });

  app.post('/api/mailbox/:msgId/claim', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const msgId = sanitizeText(req.params.msgId, 80);
    if (!Array.isArray(me.mailbox)) me.mailbox = [];
    const msg = me.mailbox.find((m) => m.id === msgId);
    if (!msg) {
      res.status(404).json({ error: 'ไม่พบข้อความนี้' });
      return;
    }
    if (msg.claimedAtMs !== null) {
      res.status(409).json({ error: 'คุณได้รับของขวัญจากข้อความนี้ไปแล้ว' });
      return;
    }
    msg.claimedAtMs = Date.now();
    me.updatedAtMs = Date.now();
    saveDb();
    res.json({
      ok: true,
      rewards: msg.rewards,
      messages: me.mailbox,
      unreadCount: getUnreadMailboxCount(me),
    });
  });

  app.post('/api/mailbox/claim-all', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    if (!Array.isArray(me.mailbox)) me.mailbox = [];
    const unclaimed = me.mailbox.filter((m) => m.claimedAtMs === null);
    if (unclaimed.length === 0) {
      res.status(409).json({ error: 'ไม่มีของขวัญค้างรับในกล่องข้อความ' });
      return;
    }
    const now = Date.now();
    let merged: MailboxReward = {};
    for (const m of unclaimed) {
      m.claimedAtMs = now;
      merged = mergeRewards(merged, m.rewards);
    }
    me.updatedAtMs = now;
    saveDb();
    res.json({
      ok: true,
      rewards: merged,
      claimedCount: unclaimed.length,
      messages: me.mailbox,
      unreadCount: 0,
    });
  });

  app.delete('/api/mailbox/:msgId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const msgId = sanitizeText(req.params.msgId, 80);
    if (!Array.isArray(me.mailbox)) me.mailbox = [];
    const idx = me.mailbox.findIndex((m) => m.id === msgId);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบข้อความนี้' });
      return;
    }
    if (me.mailbox[idx].claimedAtMs === null) {
      res.status(400).json({ error: 'กรุณากดรับของขวัญก่อนลบข้อความ' });
      return;
    }
    me.mailbox.splice(idx, 1);
    me.updatedAtMs = Date.now();
    saveDb();
    res.json({
      ok: true,
      messages: me.mailbox,
      unreadCount: getUnreadMailboxCount(me),
    });
  });

  // --- FRIENDS (MAX 50), REQUESTS, BLOCK & SNAPSHOT VISITING ---
  app.get('/api/friends', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    if (ensureLungMommaemFriend(me)) saveDb();
    const byId = new Map(db.users.map((u) => [u.id, u]));

    const friends = me.friends
      .map((id) => byId.get(id))
      .filter((u): u is StoredUser => !!u)
      .sort((a, b) => (a.id === NPC_LUNG_ID ? -1 : b.id === NPC_LUNG_ID ? 1 : 0))
      .map(toFriendEntry);

    const blocked = me.blocked
      .map((id) => byId.get(id))
      .filter((u): u is StoredUser => !!u)
      .map(toFriendEntry);

    const incoming = db.requests
      .filter((r) => r.toUserId === me.id)
      .map((r) => {
        const from = byId.get(r.fromUserId);
        if (!from) return null;
        return {
          id: r.id,
          fromUserId: from.id,
          fromName: from.displayName,
          fromFarmName: from.farmName,
          fromCode: from.friendCode,
          fromLevel: from.level,
          toUserId: me.id,
          toName: me.displayName,
          toFarmName: me.farmName,
          toCode: me.friendCode,
          createdAtMs: r.createdAtMs,
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x);

    const outgoing = db.requests
      .filter((r) => r.fromUserId === me.id)
      .map((r) => {
        const to = byId.get(r.toUserId);
        if (!to) return null;
        return {
          id: r.id,
          fromUserId: me.id,
          fromName: me.displayName,
          fromFarmName: me.farmName,
          fromCode: me.friendCode,
          fromLevel: me.level,
          toUserId: to.id,
          toName: to.displayName,
          toFarmName: to.farmName,
          toCode: to.friendCode,
          createdAtMs: r.createdAtMs,
        };
      })
      .filter((x): x is NonNullable<typeof x> => !!x);

    res.json({
      friends,
      incoming,
      outgoing,
      blocked,
      maxFriends: MAX_FRIENDS,
      maxOutgoingPending: MAX_OUTGOING_PENDING,
    });
  });

  app.get('/api/friends/search', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const q = sanitizeText(req.query.q, 40).toLowerCase();
    const results = db.users
      .filter((u) => {
        if (u.id === me.id || u.banned) return false;
        if (me.blocked.includes(u.id) || u.blocked.includes(me.id)) return false;
        if (!q) return true;
        return (
          u.username.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.farmName.toLowerCase().includes(q) ||
          u.friendCode.toLowerCase().includes(q)
        );
      })
      .slice(0, 20)
      .map(toFriendEntry);
    res.json({ results });
  });

  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const targetUserId = sanitizeText(req.body?.targetUserId, 80);
    const friendCode = sanitizeText(req.body?.friendCode, 16).toUpperCase();

    const target = db.users.find((u) =>
      targetUserId ? u.id === targetUserId : u.friendCode === friendCode
    );
    if (!target || target.banned) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นหรือรหัสเพื่อนนี้' });
      return;
    }
    if (target.id === me.id) {
      res.status(400).json({ error: 'ไม่สามารถเพิ่มตัวเองเป็นเพื่อนได้' });
      return;
    }
    if (me.blocked.includes(target.id) || target.blocked.includes(me.id)) {
      res.status(403).json({ error: 'ไม่สามารถส่งคำขอไปยังผู้เล่นนี้ได้' });
      return;
    }
    if (me.friends.includes(target.id)) {
      res.status(409).json({ error: 'เป็นเพื่อนกันอยู่แล้ว' });
      return;
    }
    if (me.friends.length >= MAX_FRIENDS) {
      res.status(400).json({ error: `รายชื่อเพื่อนของคุณเต็มแล้ว (สูงสุด ${MAX_FRIENDS} คน)` });
      return;
    }
    if (!target.isNpc && target.friends.length >= MAX_FRIENDS) {
      res.status(400).json({ error: 'รายชื่อเพื่อนของอีกฝ่ายเต็มแล้ว' });
      return;
    }

    if (target.isNpc) {
      me.friends.push(target.id);
      saveDb();
      res.json({ ok: true, autoAccepted: true });
      return;
    }

    const outgoingCount = db.requests.filter((r) => r.fromUserId === me.id).length;
    if (outgoingCount >= MAX_OUTGOING_PENDING) {
      res.status(400).json({ error: `คำขอค้างส่งได้สูงสุด ${MAX_OUTGOING_PENDING} รายการ` });
      return;
    }
    const incomingCount = db.requests.filter((r) => r.toUserId === target.id).length;
    if (incomingCount >= MAX_INCOMING_PENDING) {
      res.status(400).json({ error: 'กล่องคำขอของอีกฝ่ายเต็มชั่วคราว' });
      return;
    }
    if (db.requests.some((r) => r.fromUserId === me.id && r.toUserId === target.id)) {
      res.status(409).json({ error: 'ส่งคำขอเป็นเพื่อนไปแล้ว' });
      return;
    }

    const revIdx = db.requests.findIndex((r) => r.fromUserId === target.id && r.toUserId === me.id);
    if (revIdx !== -1) {
      db.requests.splice(revIdx, 1);
      me.friends.push(target.id);
      target.friends.push(me.id);
      saveDb();
      notifyUser(target.id, { type: 'notify:event', tone: 'gold', text: `${me.displayName} เป็นเพื่อนกับคุณแล้ว!` });
      res.json({ ok: true, autoAccepted: true });
      return;
    }

    db.requests.push({
      id: `fr_${crypto.randomUUID()}`,
      fromUserId: me.id,
      toUserId: target.id,
      createdAtMs: Date.now(),
    });
    saveDb();
    notifyUser(target.id, {
      type: 'notify:event',
      tone: 'ok',
      text: `${me.displayName} ส่งคำขอเป็นเพื่อนถึงคุณ`,
      refreshFriends: true,
    });
    res.json({ ok: true });
  });

  app.post('/api/friends/respond', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const requestId = sanitizeText(req.body?.requestId, 80);
    const action = req.body?.action;
    if (action !== 'accept' && action !== 'decline') {
      res.status(400).json({ error: 'คำสั่งไม่ถูกต้อง (ต้องเป็น accept หรือ decline)' });
      return;
    }
    const idx = db.requests.findIndex((r) => r.id === requestId && r.toUserId === me.id);
    if (idx === -1) {
      res.status(404).json({ error: 'ไม่พบคำขอเป็นเพื่อนนี้' });
      return;
    }
    const reqObj = db.requests[idx];
    if (action === 'decline') {
      db.requests.splice(idx, 1);
      saveDb();
      res.json({ ok: true });
      return;
    }
    const sender = db.users.find((u) => u.id === reqObj.fromUserId);
    if (!sender) {
      db.requests.splice(idx, 1);
      saveDb();
      res.status(404).json({ error: 'ไม่พบบัญชีผู้ส่งคำขอ' });
      return;
    }
    if (me.friends.length >= MAX_FRIENDS || sender.friends.length >= MAX_FRIENDS) {
      res.status(400).json({ error: `รายชื่อเพื่อนเต็ม (สูงสุด ${MAX_FRIENDS} คน)` });
      return;
    }
    db.requests.splice(idx, 1);
    if (!me.friends.includes(sender.id)) me.friends.push(sender.id);
    if (!sender.friends.includes(me.id)) sender.friends.push(me.id);
    saveDb();
    notifyUser(sender.id, { type: 'notify:event', tone: 'gold', text: `${me.displayName} ยอมรับคำขอเป็นเพื่อนของคุณแล้ว!` });
    res.json({ ok: true });
  });

  app.delete('/api/friends/:friendId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const friendId = sanitizeText(req.params.friendId, 80);
    if (friendId === NPC_LUNG_ID) {
      res.status(400).json({ error: 'ลุงมอมแมมเป็นเพื่อนบ้านประจำหมู่บ้าน ไม่สามารถลบได้' });
      return;
    }
    me.friends = me.friends.filter((id) => id !== friendId);
    const other = db.users.find((u) => u.id === friendId);
    if (other && !other.isNpc) {
      other.friends = other.friends.filter((id) => id !== me.id);
    }
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/friends/block', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const targetId = sanitizeText(req.body?.targetId, 80);
    if (!targetId || targetId === me.id) {
      res.status(400).json({ error: 'ไม่สามารถบล็อกบัญชีนี้ได้' });
      return;
    }
    if (targetId === NPC_LUNG_ID) {
      res.status(400).json({ error: 'ไม่สามารถบล็อกลุงมอมแมมได้' });
      return;
    }
    const target = db.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบผู้เล่นนี้' });
      return;
    }
    if (!me.blocked.includes(targetId)) me.blocked.push(targetId);
    me.friends = me.friends.filter((id) => id !== targetId);
    if (!target.isNpc) target.friends = target.friends.filter((id) => id !== me.id);
    db.requests = db.requests.filter(
      (r) =>
        !(r.fromUserId === me.id && r.toUserId === targetId) &&
        !(r.fromUserId === targetId && r.toUserId === me.id)
    );
    saveDb();
    res.json({ ok: true });
  });

  app.delete('/api/friends/block/:targetId', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const targetId = sanitizeText(req.params.targetId, 80);
    me.blocked = me.blocked.filter((id) => id !== targetId);
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/friends/:friendId/snapshot', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const friendId = sanitizeText(req.params.friendId, 80);
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.banned) {
      res.status(404).json({ error: 'ไม่พบฟาร์มของเพื่อนนี้' });
      return;
    }
    // Allow visiting friends, NPC showcases, or online public farms
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline) {
      res.status(403).json({ error: 'ต้องเป็นเพื่อนกันก่อนหรือผู้เล่นต้องออนไลน์จึงจะเยี่ยมชมได้' });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: 'ไม่สามารถเยี่ยมชมฟาร์มนี้ได้' });
      return;
    }
    const clock = computeWorldClock(Date.now());
    const bucket = getCurrentStandBucket(clock.serverNowMs);
    if (friend.isNpc) {
      if (friend.id === NPC_LUNG_ID) {
        if (!friend.npcStand || friend.npcStandBucket !== bucket) {
          friend.npcStand = buildNpcStand('lung', bucket);
          friend.npcStandBucket = bucket;
          saveDb();
        }
      } else if (!friend.npcStand || friend.npcStandDayKey !== clock.dayKey) {
        friend.npcStand = buildNpcStand(friend.id === 'npc_neighbor_sunny' ? 'sunny' : 'sakura');
        friend.npcStandDayKey = clock.dayKey;
        saveDb();
      }
    }
    const likedToday = !!(friend.likedByDay?.[clock.dayKey]?.includes(me.id));
    const wateredToday = !!(friend.wateredByDay?.[clock.dayKey]?.includes(me.id));
    const roadside = friend.isNpc
      ? friend.npcStand || []
      : (friend.farmState?.roadside || []).filter((s) => s.productId && !s.sold);

    res.json({
      snapshot: {
        userId: friend.id,
        displayName: friend.displayName,
        farmName: friend.farmName,
        friendCode: friend.friendCode,
        level: friend.level,
        unlockedZones: friend.farmState?.unlockedZones || ['starter'],
        items: friend.farmState?.items || createInitialItems(100),
        updatedAtMs: friend.updatedAtMs,
        likesCount: friend.likesCount || 0,
        watersCount: friend.watersCount || 0,
        likedToday,
        wateredToday,
        roadside,
        guestbook: (friend.guestbook || []).slice(-30).reverse(),
      },
    });
  });

  app.post('/api/friends/:friendId/interact', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const friendId = sanitizeText(req.params.friendId, 80);
    const action = req.body?.action;
    if (action !== 'like' && action !== 'water') {
      res.status(400).json({ error: 'คำสั่งไม่ถูกต้อง' });
      return;
    }
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.id === me.id || friend.banned) {
      res.status(404).json({ error: 'ไม่พบฟาร์มของเพื่อนนี้' });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline) {
      res.status(403).json({ error: 'ต้องเป็นเพื่อนกันก่อนจึงจะช่วยเหลือได้' });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: 'ไม่สามารถโต้ตอบกับฟาร์มนี้ได้' });
      return;
    }
    const clock = computeWorldClock(Date.now());
    if (action === 'like') {
      if (!friend.likedByDay) friend.likedByDay = {};
      const list = friend.likedByDay[clock.dayKey] || [];
      if (list.includes(me.id)) {
        res.status(409).json({ error: 'วันนี้คุณกดถูกใจฟาร์มนี้ไปแล้ว' });
        return;
      }
      list.push(me.id);
      friend.likedByDay[clock.dayKey] = list;
      pruneOldDayKeys(friend.likedByDay, clock.dayKey);
      friend.likesCount = (friend.likesCount || 0) + 1;
      saveDb();
      notifyUser(friend.id, { type: 'notify:event', tone: 'gold', text: `${me.displayName} กดถูกใจฟาร์มของคุณ!` });
      res.json({
        ok: true,
        action: 'like',
        coins: 20,
        exp: 10,
        likesCount: friend.likesCount,
        watersCount: friend.watersCount || 0,
        likedToday: true,
        wateredToday: !!(friend.wateredByDay?.[clock.dayKey]?.includes(me.id)),
      });
      return;
    }
    if (!friend.wateredByDay) friend.wateredByDay = {};
    const list = friend.wateredByDay[clock.dayKey] || [];
    if (list.includes(me.id)) {
      res.status(409).json({ error: 'วันนี้คุณรดน้ำช่วยฟาร์มนี้ไปแล้ว' });
      return;
    }
    list.push(me.id);
    friend.wateredByDay[clock.dayKey] = list;
    pruneOldDayKeys(friend.wateredByDay, clock.dayKey);
    friend.watersCount = (friend.watersCount || 0) + 1;
    saveDb();
    notifyUser(friend.id, { type: 'notify:event', tone: 'ok', text: `${me.displayName} ช่วยรดน้ำฟาร์มของคุณ!` });
    res.json({
      ok: true,
      action: 'water',
      coins: 35,
      exp: 16,
      likesCount: friend.likesCount || 0,
      watersCount: friend.watersCount,
      likedToday: !!(friend.likedByDay?.[clock.dayKey]?.includes(me.id)),
      wateredToday: true,
    });
  });

  app.post('/api/friends/:friendId/stand/buy', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const friendId = sanitizeText(req.params.friendId, 80);
    const slotId = sanitizeText(req.body?.slotId, 64);
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.id === me.id || friend.banned) {
      res.status(404).json({ error: 'ไม่พบแผงขายของเพื่อน' });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline) {
      res.status(403).json({ error: 'ต้องเป็นเพื่อนกันก่อนจึงจะซื้อสินค้าได้' });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: 'ไม่สามารถซื้อสินค้าจากฟาร์มนี้ได้' });
      return;
    }
    const clock = computeWorldClock(Date.now());
    const bucket = getCurrentStandBucket(clock.serverNowMs);
    if (friend.isNpc) {
      if (friend.id === NPC_LUNG_ID) {
        if (!friend.npcStand || friend.npcStandBucket !== bucket) {
          friend.npcStand = buildNpcStand('lung', bucket);
          friend.npcStandBucket = bucket;
        }
      } else if (!friend.npcStand || friend.npcStandDayKey !== clock.dayKey) {
        friend.npcStand = buildNpcStand(friend.id === 'npc_neighbor_sunny' ? 'sunny' : 'sakura');
        friend.npcStandDayKey = clock.dayKey;
      }
    }
    const list = friend.isNpc ? friend.npcStand || [] : friend.farmState?.roadside || [];
    const slot = list.find((s) => s.id === slotId && s.productId && !s.sold);
    if (!slot || !slot.productId) {
      res.status(409).json({ error: 'สินค้านี้ถูกขายไปแล้วหรือไม่พร้อมขาย' });
      return;
    }
    const purchased = { productId: slot.productId, qty: slot.qty, price: slot.price, slotId: slot.id };
    slot.sold = true;
    if (!friend.isNpc) {
      friend.pendingCoins = (friend.pendingCoins || 0) + purchased.price;
      notifyUser(friend.id, {
        type: 'notify:event',
        tone: 'gold',
        text: `${me.displayName} ซื้อ ${PRODUCTS[purchased.productId].name} จากแผงริมทาง (+${purchased.price} เหรียญ)`,
        pendingCoins: friend.pendingCoins,
      });
    }
    saveDb();
    res.json({
      ok: true,
      purchased,
      roadside: friend.isNpc ? friend.npcStand || [] : (friend.farmState?.roadside || []).filter((s) => s.productId && !s.sold),
    });
  });

  app.post('/api/friends/:friendId/guestbook', requireAuth, (req: AuthedRequest, res) => {
    const me = req.authUser!;
    const friendId = sanitizeText(req.params.friendId, 80);
    const sticker = ALLOWED_STICKERS.has(req.body?.sticker) ? String(req.body.sticker) : 'heart';
    const message = sanitizeText(req.body?.message, 120);
    if (!message) {
      res.status(400).json({ error: 'กรุณาพิมพ์ข้อความทักทายสั้นๆ' });
      return;
    }
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.banned) {
      res.status(404).json({ error: 'ไม่พบฟาร์มของเพื่อนนี้' });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline && friend.id !== me.id) {
      res.status(403).json({ error: 'ต้องเป็นเพื่อนกันก่อนจึงจะฝากข้อความได้' });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: 'ไม่สามารถฝากข้อความที่ฟาร์มนี้ได้' });
      return;
    }
    if (!friend.guestbook) friend.guestbook = [];
    const entry: GuestbookEntry = {
      id: `gb_${crypto.randomUUID()}`,
      fromUserId: me.id,
      fromName: me.displayName,
      sticker,
      message,
      createdAtMs: Date.now(),
    };
    friend.guestbook.push(entry);
    if (friend.guestbook.length > 40) {
      friend.guestbook = friend.guestbook.slice(-40);
    }
    saveDb();
    if (friend.id !== me.id) {
      notifyUser(friend.id, { type: 'notify:event', tone: 'ok', text: `${me.displayName} ฝากข้อความไว้ในสมุดเยี่ยมฟาร์ม` });
    }
    res.status(201).json({
      ok: true,
      entry,
      guestbook: [...friend.guestbook].slice(-30).reverse(),
    });
  });

  // --- REAL-TIME WEBSOCKET SERVER (/ws) ---
  wss.on('connection', (ws: WebSocket) => {
    let client: ConnectedClient | null = null;
    const connId = crypto.randomUUID();

    // Require auth within 10s, else close socket
    const authTimer = setTimeout(() => {
      if (!client && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'Auth timeout');
      }
    }, 10_000);

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        return;
      }
      const type = msg?.type;

      // Authenticate socket using bearer session token
      if (type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token.trim() : '';
        const sess = token.length >= 16 ? sessions.get(hashToken(token)) : null;
        if (!sess || sess.expiresAtMs < Date.now()) {
          wsSend(ws, { type: 'auth:error', error: 'เซสชันหมดอายุหรือไม่ถูกต้อง' });
          ws.close(4001, 'Unauthorized');
          return;
        }
        const user = db.users.find((u) => u.id === sess.userId && !u.isNpc);
        if (!user) {
          wsSend(ws, { type: 'auth:error', error: 'บัญชีไม่สามารถเชื่อมต่อได้' });
          ws.close(4003, 'Forbidden');
          return;
        }
        const banInfo = getUserBanInfo(user);
        if (banInfo.isBanned) {
          wsSend(ws, {
            type: 'auth:error',
            code: 'ACCOUNT_SUSPENDED',
            error: banInfo.banReason ? `บัญชีนี้ถูกระงับ: ${banInfo.banReason}` : 'บัญชีนี้ถูกระงับโดยผู้ดูแลระบบ',
            ban: banInfo,
          });
          ws.close(4003, 'Forbidden');
          return;
        }
        clearTimeout(authTimer);
        user.lastSeenMs = Date.now();
        const userPhone = user.isNpc ? LUNG_PHONE_NUMBER : user.phoneNumber || derivePhoneNumber(user.id);
        user.phoneNumber = userPhone;

        // Cancel any pending disconnect grace timer for this user so calls survive reconnects
        const pendingTimer = callDisconnectTimers.get(user.id);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          callDisconnectTimers.delete(user.id);
        }

        client = {
          ws,
          connId,
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          farmName: user.farmName,
          level: user.level,
          role: user.role || 'player',
          avatarColor: pickAvatarColor(user.id),
          phoneNumber: userPhone,
          room: 'lobby',
          pos: { x: 10, z: 12 },
          connectedAtMs: Date.now(),
          lastChatMs: 0,
          lastDmMs: 0,
          lastMoveMs: 0,
        };
        liveClients.set(connId, client);

        const players = getPresenceList();
        const dmSummary = getDmSummaryForUser(user.id);
        const existingCall = findUserActiveCall(user.id);
        wsSend(ws, {
          type: 'init',
          selfUserId: user.id,
          selfPhoneNumber: userPhone,
          onlineCount: players.length,
          players,
          chat: db.chat.filter((m) => m.room === 'global').slice(-50),
          market: getActiveMarketListings().slice(0, 50),
          announcement: getActiveAnnouncement(),
          pendingCoins: user.pendingCoins || 0,
          unreadMailboxCount: getUnreadMailboxCount(user),
          dmUnreadByPeer: dmSummary.dmUnreadByPeer,
          dmLastByPeer: dmSummary.dmLastByPeer,
          activeCall: existingCall
            ? {
                callId: existingCall.callId,
                callerId: existingCall.callerId,
                callerName: existingCall.callerName,
                callerPhone: existingCall.callerPhone,
                callerAvatar: existingCall.callerAvatar,
                calleeId: existingCall.calleeId,
                calleeName: existingCall.calleeName,
                calleePhone: existingCall.calleePhone,
                status: existingCall.status,
                heldByUserId: existingCall.heldByUserId,
                acceptedAtMs: existingCall.acceptedAtMs,
              }
            : null,
        });
        broadcastAll({ type: 'presence:snapshot', players, onlineCount: players.length });
        return;
      }

      if (!client) {
        wsSend(ws, { type: 'error', error: 'กรุณาเข้าสู่ระบบก่อน' });
        return;
      }

      const me = db.users.find((u) => u.id === client!.userId && !u.isNpc);
      if (!me || me.banned) {
        disconnectUser(client.userId, 'บัญชีถูกระงับ');
        return;
      }

      if (type === 'ping') {
        wsSend(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'room:join') {
        const nextRoomRaw = sanitizeText(msg.room, 80);
        const nextRoom = nextRoomRaw.startsWith('farm:') ? nextRoomRaw : 'lobby';
        client.room = nextRoom;
        client.pos = { x: 10, z: 12 };
        broadcastAll({ type: 'presence:snapshot', players: getPresenceList(), onlineCount: getPresenceList().length });
        return;
      }

      if (type === 'presence:move') {
        const now = Date.now();
        if (now - client.lastMoveMs < 80) return;
        client.lastMoveMs = now;
        const x = Math.max(0, Math.min(19, Number(msg.x) || 10));
        const z = Math.max(0, Math.min(19, Number(msg.z) || 12));
        client.pos = { x, z };
        broadcastRoom(
          client.room,
          { type: 'presence:move', userId: client.userId, displayName: client.displayName, room: client.room, x, z, avatarColor: client.avatarColor },
          client.connId
        );
        return;
      }

      if (type === 'chat:send') {
        const now = Date.now();
        if (me.mutedUntilMs && me.mutedUntilMs > now) {
          const leftMin = Math.ceil((me.mutedUntilMs - now) / 60_000);
          wsSend(ws, { type: 'chat:error', error: `คุณถูกปิดแชทอีกประมาณ ${leftMin} นาที` });
          return;
        }
        if (now - client.lastChatMs < 750) {
          wsSend(ws, { type: 'chat:error', error: 'กรุณาส่งข้อความช้าลงเล็กน้อย' });
          return;
        }
        const text = sanitizeText(msg.text, 200);
        if (!text) return;
        const sticker = typeof msg.sticker === 'string' && ALLOWED_STICKERS.has(msg.sticker) ? msg.sticker : undefined;
        const room = 'global';
        client.lastChatMs = now;

        const entry: ChatMessage = {
          id: `cm_${crypto.randomUUID()}`,
          room,
          fromUserId: me.id,
          username: me.username,
          displayName: me.displayName,
          role: me.role || 'player',
          sticker,
          text,
          createdAtMs: now,
        };
        db.chat.push(entry);
        if (db.chat.length > MAX_GLOBAL_CHAT + MAX_ROOM_CHAT) {
          db.chat = db.chat.slice(-MAX_GLOBAL_CHAT);
        }
        saveDb();
        broadcastAll({ type: 'chat:message', message: entry });
        return;
      }

      // --- 1:1 REAL-TIME DIRECT MESSAGES (DM) ---
      if (type === 'dm:history') {
        const peerId = sanitizeText(msg.peerId, 80);
        if (!peerId) return;
        const convId = makeConversationId(me.id, peerId);
        const list = (Array.isArray(db.directMessages) ? db.directMessages : [])
          .filter((m) => m.conversationId === convId)
          .slice(-80);
        wsSend(ws, { type: 'dm:history', peerId, conversationId: convId, messages: list });
        return;
      }

      if (type === 'dm:send') {
        const now = Date.now();
        if (me.mutedUntilMs && me.mutedUntilMs > now) {
          const leftMin = Math.ceil((me.mutedUntilMs - now) / 60_000);
          wsSend(ws, { type: 'dm:error', error: `คุณถูกปิดแชทอีกประมาณ ${leftMin} นาที` });
          return;
        }
        if (now - client.lastDmMs < 250) {
          wsSend(ws, { type: 'dm:error', error: 'กรุณาส่งข้อความช้าลงเล็กน้อย' });
          return;
        }
        const toUserId = sanitizeText(msg.toUserId, 80);
        const text = sanitizeText(msg.text, 400);
        const stickerId = typeof msg.stickerId === 'string' ? sanitizeText(msg.stickerId, 32) : undefined;
        const clientMsgId = typeof msg.clientMsgId === 'string' ? sanitizeText(msg.clientMsgId, 64) : undefined;
        let invite: ServerDirectMessage['invite'];
        if (msg.invite && typeof msg.invite === 'object') {
          const rawInv = msg.invite as { type?: unknown; farmName?: unknown; level?: unknown };
          if (rawInv.type === 'visit_farm' || rawInv.type === 'buy_stand') {
            invite = {
              type: rawInv.type,
              farmName: sanitizeText(rawInv.farmName, 60) || me.farmName,
              level: Math.max(1, Math.min(999, Number(rawInv.level) || me.level || 1)),
            };
          }
        }
        if (!toUserId || toUserId === me.id || toUserId === NPC_LUNG_ID) return;
        if (!text && !stickerId && !invite) return;

        const target = db.users.find((u) => u.id === toUserId && !u.isNpc && !u.banned);
        if (!target) {
          wsSend(ws, { type: 'dm:error', error: 'ไม่พบผู้เล่นปลายทาง' });
          return;
        }
        if ((target.blocked || []).includes(me.id) || (me.blocked || []).includes(target.id)) {
          wsSend(ws, { type: 'dm:error', error: 'ไม่สามารถส่งข้อความถึงผู้เล่นนี้ได้' });
          return;
        }

        if (!Array.isArray(db.directMessages)) db.directMessages = [];
        // Idempotency guard for retried client messages
        if (clientMsgId) {
          const existing = db.directMessages.find(
            (m) => m.senderId === me.id && m.clientMsgId === clientMsgId
          );
          if (existing) {
            wsSend(ws, { type: 'dm:message', message: existing });
            return;
          }
        }

        client.lastDmMs = now;
        const peerOnline = isUserOnline(target.id);
        const entry: ServerDirectMessage = {
          id: `dm_${crypto.randomUUID()}`,
          ...(clientMsgId ? { clientMsgId } : {}),
          conversationId: makeConversationId(me.id, target.id),
          senderId: me.id,
          senderName: me.displayName,
          receiverId: target.id,
          receiverName: target.displayName,
          text,
          ...(stickerId ? { stickerId } : {}),
          ...(invite ? { invite } : {}),
          createdAtMs: now,
          status: peerOnline ? 'delivered' : 'sent',
          isRead: false,
        };
        db.directMessages.push(entry);
        if (db.directMessages.length > MAX_DIRECT_MESSAGES) {
          db.directMessages = db.directMessages.slice(-MAX_DIRECT_MESSAGES);
        }
        saveDb();
        notifyUser(me.id, { type: 'dm:message', message: entry });
        notifyUser(target.id, { type: 'dm:message', message: entry });
        return;
      }

      if (type === 'dm:read') {
        const peerId = sanitizeText(msg.peerId, 80);
        if (!peerId) return;
        const convId = makeConversationId(me.id, peerId);
        let changed = false;
        const readAtMs = Date.now();
        if (Array.isArray(db.directMessages)) {
          for (const m of db.directMessages) {
            if (m.conversationId === convId && m.receiverId === me.id && !m.isRead) {
              m.isRead = true;
              m.status = 'read';
              changed = true;
            }
          }
        }
        if (changed) {
          saveDb();
          notifyUser(peerId, { type: 'dm:read', byUserId: me.id, peerId: me.id, conversationId: convId, readAtMs });
        }
        return;
      }

      if (type === 'dm:typing') {
        const toUserId = sanitizeText(msg.toUserId, 80);
        const isTyping = Boolean(msg.isTyping);
        if (!toUserId || toUserId === me.id || toUserId === NPC_LUNG_ID) return;
        notifyUser(toUserId, { type: 'dm:typing', fromUserId: me.id, isTyping });
        return;
      }

      // --- REAL-TIME PLAYER-TO-PLAYER CALL SIGNALING + WEBRTC RELAY ---
      if (type === 'call:invite') {
        const targetId = sanitizeText(msg.toUserId, 80);
        const dialNumber = sanitizeText(msg.dialNumber, 24);
        const target = findUserByIdOrPhone(targetId || undefined, dialNumber || undefined);
        if (!target) {
          wsSend(ws, { type: 'call:unavailable', reason: 'not_found', message: 'ไม่พบหมายเลขปลายทาง' });
          return;
        }
        if (target.id === me.id) {
          wsSend(ws, { type: 'call:unavailable', reason: 'self', message: 'ไม่สามารถโทรหาเบอร์ตัวเองได้' });
          return;
        }
        if (target.id === NPC_LUNG_ID) {
          // Universal AI Uncle Mhom-Maem is handled locally as AI voice
          wsSend(ws, { type: 'call:unavailable', reason: 'ai_local', message: 'กำลังเชื่อมต่อสายลุงมอมแมม (AI)' });
          return;
        }
        if ((target.blocked || []).includes(me.id) || (me.blocked || []).includes(target.id)) {
          wsSend(ws, { type: 'call:unavailable', reason: 'blocked', message: 'ไม่สามารถติดต่อปลายทางได้' });
          return;
        }
        if (!isUserOnline(target.id)) {
          wsSend(ws, {
            type: 'call:unavailable',
            reason: 'offline',
            targetId: target.id,
            targetName: target.displayName,
            targetPhone: target.phoneNumber || derivePhoneNumber(target.id),
            message: `${target.displayName} ออฟไลน์อยู่`,
          });
          return;
        }
        if (findUserActiveCall(me.id)) {
          wsSend(ws, { type: 'call:unavailable', reason: 'caller_busy', message: 'คุณกำลังอยู่ในสายอื่น' });
          return;
        }
        if (findUserActiveCall(target.id)) {
          wsSend(ws, {
            type: 'call:unavailable',
            reason: 'busy',
            targetId: target.id,
            targetName: target.displayName,
            message: `${target.displayName} กำลังติดสายอื่น`,
          });
          return;
        }

        const callId = `call_${crypto.randomUUID()}`;
        const callerPhone = me.phoneNumber || derivePhoneNumber(me.id);
        const calleePhone = target.phoneNumber || derivePhoneNumber(target.id);
        const call: ServerCallState = {
          callId,
          callerId: me.id,
          callerName: me.displayName,
          callerPhone,
          callerAvatar: me.role === 'admin' ? '🛡️' : '🧑‍🌾',
          calleeId: target.id,
          calleeName: target.displayName,
          calleePhone,
          status: 'ringing',
          heldByUserId: null,
          createdAtMs: Date.now(),
          acceptedAtMs: null,
          ringTimeout: setTimeout(() => {
            const current = activeCalls.get(callId);
            if (current && current.status === 'ringing') {
              terminateServerCall(callId, 'missed');
            }
          }, 35_000),
        };
        activeCalls.set(callId, call);

        notifyUser(me.id, {
          type: 'call:ringing',
          callId,
          peerId: target.id,
          peerName: target.displayName,
          peerPhone: calleePhone,
          peerAvatar: target.role === 'admin' ? '🛡️' : '🧑‍🌾',
        });
        notifyUser(target.id, {
          type: 'call:incoming',
          callId,
          callerId: me.id,
          callerName: me.displayName,
          callerPhone,
          callerAvatar: call.callerAvatar,
        });
        return;
      }

      if (type === 'call:accept') {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || call.calleeId !== me.id || call.status !== 'ringing') return;
        clearCallTimer(call);
        call.status = 'active';
        call.acceptedAtMs = Date.now();
        notifyUser(call.callerId, { type: 'call:accepted', callId, byUserId: me.id, acceptedAtMs: call.acceptedAtMs });
        notifyUser(call.calleeId, { type: 'call:accepted', callId, byUserId: me.id, acceptedAtMs: call.acceptedAtMs });
        return;
      }

      if (type === 'call:reject') {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || (call.calleeId !== me.id && call.callerId !== me.id)) return;
        terminateServerCall(callId, call.calleeId === me.id ? 'declined' : 'ended');
        return;
      }

      if (type === 'call:hold') {
        const callId = sanitizeText(msg.callId, 80);
        const held = Boolean(msg.held);
        const call = activeCalls.get(callId);
        if (!call || call.status !== 'active' || (call.callerId !== me.id && call.calleeId !== me.id)) return;
        if (held) {
          call.heldByUserId = me.id;
        } else if (call.heldByUserId === me.id || !call.heldByUserId) {
          call.heldByUserId = null;
        }
        const payload = {
          type: 'call:hold',
          callId,
          held: Boolean(call.heldByUserId),
          heldByUserId: call.heldByUserId,
          byUserId: me.id,
        };
        notifyUser(call.callerId, payload);
        notifyUser(call.calleeId, payload);
        return;
      }

      if (type === 'call:end') {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || (call.callerId !== me.id && call.calleeId !== me.id)) return;
        terminateServerCall(callId, 'ended');
        return;
      }

      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || (call.callerId !== me.id && call.calleeId !== me.id)) return;
        const peerId = call.callerId === me.id ? call.calleeId : call.callerId;
        notifyUser(peerId, {
          type,
          callId,
          fromUserId: me.id,
          sdp: type !== 'rtc:ice' ? msg.sdp : undefined,
          candidate: type === 'rtc:ice' ? msg.candidate : undefined,
        });
        return;
      }
    });

    ws.on('close', () => {
      clearTimeout(authTimer);
      if (client) {
        const disconnectedUserId = client.userId;
        liveClients.delete(connId);
        broadcastAll({ type: 'presence:snapshot', players: getPresenceList(), onlineCount: getPresenceList().length });
        // Only terminate an active call if the user has zero sockets after a 10s reconnect grace period
        if (countUserSockets(disconnectedUserId) === 0 && findUserActiveCall(disconnectedUserId)) {
          const prevTimer = callDisconnectTimers.get(disconnectedUserId);
          if (prevTimer) clearTimeout(prevTimer);
          const timer = setTimeout(() => {
            callDisconnectTimers.delete(disconnectedUserId);
            if (countUserSockets(disconnectedUserId) === 0) {
              const call = findUserActiveCall(disconnectedUserId);
              if (call) terminateServerCall(call.callId, 'disconnected');
            }
          }, 10_000);
          callDisconnectTimers.set(disconnectedUserId, timer);
        }
      }
    });

    ws.on('error', () => {
      clearTimeout(authTimer);
      liveClients.delete(connId);
    });
  });

  // Vite dev middleware or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/ws') return next();
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Sunnyvale Farm 3D server + WebSocket listening on http://localhost:${PORT} [db=${dbBackendMode}]`
    );
  });

  const handleShutdown = async () => {
    try {
      await flushNeonPersist();
    } catch {
      // ignore flush errors during shutdown
    }
    await closeNeonPool();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGTERM', () => void handleShutdown());
  process.once('SIGINT', () => void handleShutdown());
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
