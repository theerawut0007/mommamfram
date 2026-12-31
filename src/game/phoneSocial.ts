import { PlaceableKind, ProductId, SaveState } from './types';
import {
  buildLungContact,
  getLungAiReply,
  isRemovedDemoId,
} from '../shared/phoneSystem';

export type CallContactKind = 'npc' | 'friend';

export interface PhoneContact {
  id: string;
  name: string;
  role: string;
  avatar: string;
  kind: CallContactKind;
  online: boolean;
  frameColor: string;
  phoneNumber?: string;
  isAi?: boolean;
}

export interface ChatStickerDef {
  id: string;
  label: string;
  emoji: string;
  bg: string;
}

export const FARM_STICKERS: ChatStickerDef[] = [
  { id: 'harvest', label: 'เก็บเกี่ยว!', emoji: '🌾', bg: '#fef3c7' },
  { id: 'cow_hi', label: 'สวัสดี!', emoji: '🐮', bg: '#e0f2fe' },
  { id: 'love_farm', label: 'ฟาร์มน่ารัก', emoji: '💖', bg: '#ffe4e6' },
  { id: 'rich', label: 'รวยๆ เฮงๆ', emoji: '🪙', bg: '#fef9c3' },
  { id: 'barn_full', label: 'โรงนาเต็ม', emoji: '🏚️', bg: '#ffedd5' },
  { id: 'party', label: 'ปาร์ตี้ฟาร์ม', emoji: '🎉', bg: '#f3e8ff' },
];

export interface MessengerMessage {
  id: string;
  senderId: 'me' | string;
  text: string;
  stickerId?: string;
  invite?: {
    type: 'visit_farm' | 'buy_stand';
    farmName: string;
    level: number;
  };
  createdAtMs: number;
}

export interface MessengerThread {
  contactId: string;
  unread: number;
  messages: MessengerMessage[];
}

export interface FeedComment {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAtMs: number;
}

export interface FeedPollOption {
  id: string;
  label: string;
  votes: number;
}

export type SocialPostKind = 'photo' | 'market' | 'poll';

export interface SocialPost {
  id: string;
  kind: SocialPostKind;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorLevel: number;
  createdAtMs: number;
  caption: string;
  likedByMe: boolean;
  likeCount: number;
  comments: FeedComment[];
  pinned?: boolean;
  isAdminOfficial?: boolean;
  // Photo post fields
  imageDataUrl?: string;
  // Market listing post fields
  market?: {
    productId: ProductId;
    qty: number;
    price: number;
    sold: boolean;
    buyerName?: string;
  };
  // Poll post fields
  poll?: {
    question: string;
    options: FeedPollOption[];
    votedOptionId: string | null;
  };
}

export type AvatarFrameId = 'wood' | 'meadow' | 'gold' | 'crystal' | 'royal';

export interface AvatarFrameDef {
  id: AvatarFrameId;
  labelTh: string;
  labelEn: string;
  unlockLevel: number;
  ringClass: string;
  badgeBg: string;
}

export const AVATAR_OPTIONS = ['🧑‍🌾', '👩‍🌾', '👨‍🌾', '🐮', '🐥', '🐱', '🐕', '🌻', '🍓', '🏡'];

export const TITLE_OPTIONS = [
  { id: 'starter', th: 'ชาวไร่มือใหม่', en: 'Starter Farmer', unlockLevel: 1 },
  { id: 'sprout', th: 'นักปลูกผักแห่งหุบเขา', en: 'Valley Sprouter', unlockLevel: 3 },
  { id: 'trader', th: 'พ่อค้าฟาร์มดาวรุ่ง', en: 'Rising Trader', unlockLevel: 5 },
  { id: 'artisan', th: 'ยอดนักแปรรูป', en: 'Master Artisan', unlockLevel: 8 },
  { id: 'tycoon', th: 'มหาเศรษฐีฟาร์มสุขใจ', en: 'Sunnyvale Tycoon', unlockLevel: 12 },
];

export const AVATAR_FRAMES: AvatarFrameDef[] = [
  {
    id: 'wood',
    labelTh: 'กรอบไม้ฟาร์ม',
    labelEn: 'Farm Wood',
    unlockLevel: 1,
    ringClass: 'ring-4 ring-[#8c5a2b] border-2 border-[#f4d7a1]',
    badgeBg: '#8c5a2b',
  },
  {
    id: 'meadow',
    labelTh: 'กรอบทุ่งหญ้า',
    labelEn: 'Meadow Leaf',
    unlockLevel: 3,
    ringClass: 'ring-4 ring-[#4ea832] border-2 border-[#d9f99d]',
    badgeBg: '#3f8a27',
  },
  {
    id: 'gold',
    labelTh: 'กรอบรวงทอง',
    labelEn: 'Golden Wheat',
    unlockLevel: 6,
    ringClass: 'ring-4 ring-[#f59e0b] border-2 border-[#fef08a]',
    badgeBg: '#d97706',
  },
  {
    id: 'crystal',
    labelTh: 'กรอบคริสตัลฟ้า',
    labelEn: 'Sky Crystal',
    unlockLevel: 10,
    ringClass: 'ring-4 ring-[#0ea5e9] border-2 border-[#bae6fd]',
    badgeBg: '#0284c7',
  },
  {
    id: 'royal',
    labelTh: 'กรอบเพชรราชัน',
    labelEn: 'Royal Diamond',
    unlockLevel: 15,
    ringClass: 'ring-4 ring-[#9333ea] border-2 border-[#fde047]',
    badgeBg: '#7e22ce',
  },
];

export interface PlayerPhoneProfile {
  avatar: string;
  frameId: AvatarFrameId;
  titleId: string;
}

export type BugCategory = '3d_glitch' | 'inventory_currency' | 'ui_bug' | 'player_report';
export type BugStatus = 'open' | 'in_progress' | 'resolved';

export interface BugReply {
  id: string;
  author: string;
  text: string;
  createdAtMs: number;
}

export interface BugReport {
  id: string;
  category: BugCategory;
  description: string;
  reporterName: string;
  status: BugStatus;
  createdAtMs: number;
  stateSnapshot?: string;
  replies: BugReply[];
}

export type ErrorLogSeverity = 'error' | 'warn' | 'storage';

export interface DebugErrorLog {
  id: string;
  severity: ErrorLogSeverity;
  message: string;
  stack?: string;
  source: string;
  createdAtMs: number;
  stateSnapshot?: string;
}

export const DEFAULT_CONTACTS: PhoneContact[] = [buildLungContact('th')];

const PHONE_MESSENGER_KEY = 'sunnyvale_phone_messenger_v1';
const PHONE_FEED_KEY = 'sunnyvale_phone_feed_v1';
const PHONE_PROFILE_KEY = 'sunnyvale_phone_profile_v1';
const PHONE_BUGS_KEY = 'sunnyvale_phone_bugs_v1';
const DEBUG_LOGS_KEY = 'sunnyvale_debug_logs_v1';

const MAX_DEBUG_LOGS = 80;
const MAX_FEED_POSTS = 40;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (err) {
    recordDebugLog('storage', `Failed to read ${key}`, err instanceof Error ? err.stack : String(err), 'localStorage');
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    recordDebugLog('storage', `Failed to save ${key}`, err instanceof Error ? err.stack : String(err), 'localStorage');
    return false;
  }
}

export function loadPhoneProfile(): PlayerPhoneProfile {
  return safeReadJson<PlayerPhoneProfile>(PHONE_PROFILE_KEY, {
    avatar: '🧑‍🌾',
    frameId: 'wood',
    titleId: 'starter',
  });
}

export function savePhoneProfile(profile: PlayerPhoneProfile) {
  safeWriteJson(PHONE_PROFILE_KEY, profile);
}

export function loadMessengerThreads(): MessengerThread[] {
  const raw = safeReadJson<MessengerThread[]>(PHONE_MESSENGER_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((t) => t && typeof t.contactId === 'string' && !isRemovedDemoId(t.contactId));
}

export function saveMessengerThreads(threads: MessengerThread[]) {
  safeWriteJson(PHONE_MESSENGER_KEY, threads);
}

const REMOVED_SEED_POST_IDS = new Set(['post_seed_poll', 'post_seed_market']);

export function loadSocialFeed(): SocialPost[] {
  const raw = safeReadJson<SocialPost[]>(PHONE_FEED_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p) => p && !REMOVED_SEED_POST_IDS.has(p.id) && !isRemovedDemoId(p.authorId))
    .map((p) => ({
      ...p,
      comments: Array.isArray(p.comments)
        ? p.comments.filter((c) => c && !isRemovedDemoId(c.authorId))
        : [],
    }));
}

export function saveSocialFeed(posts: SocialPost[]) {
  const trimmed = posts.slice(0, MAX_FEED_POSTS);
  if (!safeWriteJson(PHONE_FEED_KEY, trimmed)) {
    // If quota hit due to large photos, strip oldest photo images and retry
    const slim = trimmed.map((p, i) => (i > 4 && p.imageDataUrl ? { ...p, imageDataUrl: undefined } : p));
    safeWriteJson(PHONE_FEED_KEY, slim);
  }
}

export function loadBugReports(): BugReport[] {
  return safeReadJson<BugReport[]>(PHONE_BUGS_KEY, []);
}

export function saveBugReports(reports: BugReport[]) {
  safeWriteJson(PHONE_BUGS_KEY, reports.slice(0, 60));
}

export function loadDebugLogs(): DebugErrorLog[] {
  return safeReadJson<DebugErrorLog[]>(DEBUG_LOGS_KEY, []);
}

export function clearDebugLogs() {
  try {
    window.localStorage.removeItem(DEBUG_LOGS_KEY);
  } catch {
    // ignore
  }
}

let snapshotGetter: (() => string | undefined) | null = null;
const logListeners = new Set<(logs: DebugErrorLog[]) => void>();
let inLogger = false;
let errorHooksInstalled = false;

export function registerStateSnapshotGetter(fn: () => string | undefined) {
  snapshotGetter = fn;
}

export function subscribeDebugLogs(listener: (logs: DebugErrorLog[]) => void): () => void {
  logListeners.add(listener);
  return () => {
    logListeners.delete(listener);
  };
}

export function buildCompactStateSnapshot(state: SaveState): string {
  const storedCount = Object.values(state.storedDecor || {}).reduce((s, n) => s + (n || 0), 0);
  const compact = {
    level: state.level,
    exp: Math.round(state.exp),
    coins: Math.round(state.coins),
    diamonds: state.diamonds ?? 0,
    barnCapacity: state.barnCapacity,
    siloCapacity: state.siloCapacity,
    itemsCount: state.items.length,
    storedDecorTotal: storedCount,
    unlockedZones: state.unlockedZones,
    inventory: state.inventory,
    materials: state.materials,
    stats: state.stats,
    settings: state.settings,
    simTime: Math.round(state.simTime),
    savedAtMs: state.savedAtMs,
  };
  return JSON.stringify(compact, null, 2);
}

export function recordDebugLog(
  severity: ErrorLogSeverity,
  message: string,
  stack?: string,
  source = 'runtime'
): DebugErrorLog | null {
  if (inLogger) return null;
  inLogger = true;
  try {
    const entry: DebugErrorLog = {
      id: `err_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      severity,
      message: message.slice(0, 500),
      stack: stack ? stack.slice(0, 1500) : undefined,
      source,
      createdAtMs: Date.now(),
      stateSnapshot: snapshotGetter ? snapshotGetter() : undefined,
    };
    const existingRaw = (() => {
      try {
        const r = window.localStorage.getItem(DEBUG_LOGS_KEY);
        return r ? (JSON.parse(r) as DebugErrorLog[]) : [];
      } catch {
        return [];
      }
    })();
    const next = [entry, ...existingRaw].slice(0, MAX_DEBUG_LOGS);
    try {
      window.localStorage.setItem(DEBUG_LOGS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors inside error logger
    }
    logListeners.forEach((cb) => cb(next));
    return entry;
  } finally {
    inLogger = false;
  }
}

export function installGlobalErrorLogger() {
  if (errorHooksInstalled || typeof window === 'undefined') return;
  errorHooksInstalled = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || event.error?.message || 'Unknown runtime error';
    const stack = event.error?.stack || `${event.filename || ''}:${event.lineno || 0}:${event.colno || 0}`;
    recordDebugLog('error', msg, stack, 'window.error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.message : String(reason ?? 'Unhandled promise rejection');
    const stack = reason instanceof Error ? reason.stack : undefined;
    recordDebugLog('error', msg, stack, 'unhandledrejection');
  });

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    origConsoleError(...args);
    const first = args
      .map((a) => {
        if (a instanceof Error) return a.message;
        if (typeof a === 'object' && a !== null) {
          try {
            return JSON.stringify(a);
          } catch {
            return String(a);
          }
        }
        return String(a);
      })
      .join(' ');
    // Filter out benign HMR dev-client noise in preview containers without hiding real multiplayer WebSocket errors
    if (/\bhmr\b|@vite|vite\/client|\[vite\]/i.test(first)) return;
    const errObj = args.find((a): a is Error => a instanceof Error);
    recordDebugLog('error', first, errObj?.stack, 'console.error');
  };
}

export function getNpcAutoReply(_contactId: string, userText: string): string {
  return getLungAiReply(userText, 'th');
}

export function calculateFarmValue(state: SaveState): number {
  const coinsPart = Math.round(state.coins);
  const invPart = Object.values(state.inventory || {}).reduce((s, n) => s + (n || 0) * 8, 0);
  const itemsPart = state.items.length * 45;
  const decorPart = Object.values(state.storedDecor || {}).reduce((s, n) => s + (n || 0) * 30, 0);
  const zonePart = Math.max(0, state.unlockedZones.length - 1) * 500;
  return coinsPart + invPart + itemsPart + decorPart + zonePart;
}

export function getBugCategoryLabel(cat: BugCategory, isEn: boolean): string {
  switch (cat) {
    case '3d_glitch':
      return isEn ? '3D Glitch' : 'บั๊กภาพ 3D';
    case 'inventory_currency':
      return isEn ? 'Inventory / Coins' : 'คลังของ / เหรียญ';
    case 'ui_bug':
      return isEn ? 'UI Bug' : 'บั๊กหน้าจอ / UI';
    case 'player_report':
      return isEn ? 'Player Report' : 'รายงานผู้เล่น';
  }
}

export function getBugStatusLabel(status: BugStatus, isEn: boolean): string {
  switch (status) {
    case 'open':
      return isEn ? 'Open' : 'รอดำเนินการ';
    case 'in_progress':
      return isEn ? 'In Progress' : 'กำลังตรวจสอบ';
    case 'resolved':
      return isEn ? 'Resolved' : 'แก้ไขแล้ว';
  }
}

export function formatRelativeTime(tsMs: number, isEn: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
  if (diffSec < 60) return isEn ? 'just now' : 'เมื่อสักครู่';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return isEn ? `${min}m ago` : `${min} นาทีที่แล้ว`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return isEn ? `${hr}h ago` : `${hr} ชม.ที่แล้ว`;
  const d = Math.floor(hr / 24);
  return isEn ? `${d}d ago` : `${d} วันที่แล้ว`;
}

export type { PlaceableKind };
