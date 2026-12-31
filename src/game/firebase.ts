import { isAccountBoundItem } from '../shared/mommandaySet';
import {
  User as FirebaseUser,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
  isSyntheticAuthEmail,
  isValidPin,
  isValidUsername,
  normalizeUsername,
  usernameToAuthEmail,
} from '../firebase/config';
import {
  ChatMessage,
  FriendFarmSnapshot,
  GuestbookEntry,
  LeaderboardData,
  LeaderboardEntry,
  MarketListing,
  OnlinePlayer,
  ServerAnnouncement,
} from './api';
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

export const BOOTSTRAPPED_ADMIN_EMAIL = 'let009559@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS: readonly string[] = [
  'let009559@gmail.com',
];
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

// ---------- Structured Error Handler ----------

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: isSyntheticAuthEmail(auth?.currentUser?.email) ? '[pin-account]' : auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: isSyntheticAuthEmail(provider.email) ? '[pin-account]' : provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ---------- Startup Connection Test ----------

let connectionTested = false;

export async function testFirebaseConnection(): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
      return false;
    }
    return true;
  }
}

void testFirebaseConnection();

// ---------- Types & Sanitizers ----------

export type MarketItemCategory = 'product' | 'material' | 'decor';

export interface FirebaseProfile {
  uid: string;
  email: string; // hidden from UI for synthetic PIN accounts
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

function clampStr(raw: string, maxLen: number, fallback: string): string {
  const cleaned = String(raw || '').replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeUsername(raw: string, uid: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 16);
  if (cleaned.length >= 3) return cleaned;
  const suffix = uid.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 6) || 'user';
  return `farm_${suffix}`.slice(0, 16);
}

function sanitizeFriendCode(raw: string, uid: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
  if (cleaned.length >= 4) return cleaned;
  const tail = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || '12345';
  return `SV-${tail}`;
}

function sanitizeDocId(raw: string): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
}

function sanitizeItemKey(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 40);
}

function sanitizeRoom(raw: string): string {
  const cleaned = String(raw || 'lobby')
    .replace(/[^a-zA-Z0-9_:-]/g, '')
    .slice(0, 64);
  return cleaned || 'lobby';
}

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (val && typeof val === 'object' && !(val instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

function capMapEntries<T>(obj: Record<string, T> | undefined, maxKeys: number): Record<string, T> {
  const out: Record<string, T> = {};
  if (!obj || typeof obj !== 'object') return out;
  const keys = Object.keys(obj).slice(0, maxKeys);
  for (const k of keys) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out;
}

function sanitizeOfferCounts(raw: Record<string, number> | undefined, maxKeys = 12): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= maxKeys) break;
    const key = sanitizeItemKey(k);
    const qty = Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
    if (key && qty > 0) {
      out[key] = qty;
      count += 1;
    }
  }
  return out;
}

function sanitizeTradeOffer(raw: Partial<TradeOffer> | undefined): TradeOffer {
  return {
    coins: Math.max(0, Math.min(100_000_000, Math.round(Number(raw?.coins) || 0))),
    products: sanitizeOfferCounts(raw?.products, 12),
    materials: sanitizeOfferCounts(raw?.materials, 6),
    decor: sanitizeOfferCounts(raw?.decor, 10),
  };
}

function tsToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function makeClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeDocId(`${prefix}_${Date.now()}_${rand}`);
}

function mapFirebaseAuthError(err: unknown, context: 'login' | 'register'): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code || '') : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'ยังไม่ได้เปิดใช้งาน Email/Password Sign-In ใน Firebase Console (เปิดได้ที่ Authentication > Sign-in method) หรือเลือกเล่นแบบผู้เยี่ยมชมชั่วคราว';
  }
  if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
    return 'ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว กรุณาเลือก Username อื่น';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-login-credentials'
  ) {
    return context === 'login'
      ? 'Username หรือรหัส PIN 6 หลักไม่ถูกต้อง'
      : 'ไม่สามารถสร้างบัญชีด้วยข้อมูลนี้ได้';
  }
  if (code === 'auth/too-many-requests') {
    return 'ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่';
  }
  if (code === 'auth/network-request-failed') {
    return 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ กรุณาตรวจสอบเครือข่าย';
  }
  if (code === 'auth/weak-password') {
    return 'รหัส PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น';
  }
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return 'สิทธิ์ฐานข้อมูล Firestore ยังไม่พร้อม กรุณาอัปเดต Security Rules ใน Firebase Console';
  }
  return context === 'login'
    ? 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
    : 'สร้างบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
}

function buildPrivateFarmDocPayload(uid: string, state: SaveState, isCreate: boolean) {
  const payload = {
    ownerId: uid,
    level: Math.max(1, Math.min(500, Math.round(state.level || 1))),
    exp: Math.max(0, Math.min(100_000_000, Math.round(state.exp || 0))),
    coins: Math.max(0, Math.min(1_000_000_000, Math.round(state.coins || 0))),
    diamonds: Math.max(0, Math.min(10_000_000, Math.round(state.diamonds || 0))),
    siloCapacity: Math.max(10, Math.min(50_000, Math.round(state.siloCapacity || 50))),
    barnCapacity: Math.max(10, Math.min(50_000, Math.round(state.barnCapacity || 50))),
    unlockedZones: (state.unlockedZones || ['starter']).slice(0, 20).map((z) => String(z)),
    inventory: capMapEntries(stripUndefinedDeep(state.inventory || {}), 120),
    materials: capMapEntries(stripUndefinedDeep(state.materials || {}), 60),
    storedDecor: capMapEntries(stripUndefinedDeep(state.storedDecor || {}), 150),
    items: stripUndefinedDeep((state.items || []).slice(0, 350)),
    roadside: stripUndefinedDeep((state.roadside || []).slice(0, 24)),
    stats: capMapEntries(stripUndefinedDeep(state.stats || {}), 40),
    dailyQuestDayKey: String(state.dailyQuestDayKey || '').slice(0, 20),
    dailyQuestProgress: capMapEntries(stripUndefinedDeep(state.dailyQuestProgress || {}), 20),
    dailyQuestClaimed: (state.dailyQuestClaimed || []).slice(0, 30).map((s) => String(s).slice(0, 40)),
    achievementsClaimed: (state.achievementsClaimed || []).slice(0, 40).map((s) => String(s).slice(0, 40)),
    petDogExpDayKey: String(state.petDogExpDayKey || '').slice(0, 20),
    petDogExpCount: Math.max(0, Math.min(50, Math.round(state.petDogExpCount || 0))),
    settings: stripUndefinedDeep(state.settings || {}),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) return payload;
  const { ownerId: _ignored, ...updateOnly } = payload;
  return updateOnly;
}

// ---------- Auth Subscription & Sign-In / Registration ----------

export function subscribeFirebaseAuth(cb: (user: FirebaseUser | null) => void): () => void {
  if (!isFirebaseConfigured || !auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function checkUsernameAvailability(rawUsername: string): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return true;
  const clean = normalizeUsername(rawUsername);
  if (!isValidUsername(clean)) return false;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    return !snap.exists();
  } catch {
    return true;
  }
}

export async function registerWithUsernamePin(params: {
  username: string;
  pin: string;
  displayName?: string;
  farmName?: string;
  rememberMe: boolean;
  initialFarmState: SaveState;
}): Promise<{ ok: true; user: FirebaseUser; profile: FirebaseProfile } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !auth || !db) {
    return { ok: false, error: 'ยังไม่ได้ตั้งค่า Firebase กรุณาใส่คีย์ใน src/firebase/config.ts หรือเล่นแบบผู้เยี่ยมชม' };
  }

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

  // Pre-check uniqueness before creating Auth user
  try {
    const existingSnap = await getDoc(doc(db, 'usernames', cleanUsername));
    if (existingSnap.exists()) {
      return { ok: false, error: 'ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว (Username already taken)' };
    }
  } catch {
    // proceed; transaction below still enforces uniqueness atomically
  }

  try {
    await setPersistence(auth, params.rememberMe ? browserLocalPersistence : browserSessionPersistence);
  } catch {
    // ignore persistence fallback
  }

  let createdUser: FirebaseUser | null = null;
  let releaseRegistration: () => void = () => {};
  pendingRegistrationPromise = new Promise<void>((resolve) => {
    releaseRegistration = resolve;
  });
  try {
    const email = usernameToAuthEmail(cleanUsername);
    const cred = await createUserWithEmailAndPassword(auth, email, cleanPin);
    createdUser = cred.user;
    const uid = sanitizeDocId(cred.user.uid);
    const friendCode = sanitizeFriendCode(`SV-${uid.slice(0, 5)}`, uid);
    const stats = params.initialFarmState.stats || ({} as SaveState['stats']);
    const level = Math.max(1, Math.min(500, Math.round(params.initialFarmState.level || 1)));
    const coins = Math.max(0, Math.min(1_000_000_000, Math.round(params.initialFarmState.coins || 0)));
    const ordersCompleted = Math.max(0, Math.min(10_000_000, Math.round(stats.ordersCompleted || 0)));
    const harvests = Math.max(0, Math.min(10_000_000, Math.round(stats.harvests || 0)));
    const zonesUnlocked = Math.max(1, Math.min(20, (params.initialFarmState.unlockedZones || ['starter']).length));
    const unlockedZones = (params.initialFarmState.unlockedZones || ['starter']).slice(0, 20).map((z) => String(z));
    const items = stripUndefinedDeep((params.initialFarmState.items || []).slice(0, 350));
    const roadside = stripUndefinedDeep((params.initialFarmState.roadside || []).slice(0, 24));

    await runTransaction(db, async (tx) => {
      const unameRef = doc(db, 'usernames', cleanUsername);
      const unameSnap = await tx.get(unameRef);
      if (unameSnap.exists()) {
        throw new Error('USERNAME_TAKEN');
      }
      tx.set(unameRef, {
        username: cleanUsername,
        uid,
        createdAt: serverTimestamp(),
      });
      tx.set(doc(db, 'users', uid), {
        uid,
        email,
        displayName: cleanDisplay,
        farmName: cleanFarm,
        username: cleanUsername,
        friendCode,
        role: 'player',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'publicProfiles', uid), {
        uid,
        username: cleanUsername,
        displayName: cleanDisplay,
        farmName: cleanFarm,
        friendCode,
        level,
        coins,
        ordersCompleted,
        harvests,
        zonesUnlocked,
        likesCount: 0,
        watersCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'farms', uid), buildPrivateFarmDocPayload(uid, params.initialFarmState, true));
      tx.set(doc(db, 'publicFarms', uid), {
        ownerId: uid,
        username: cleanUsername,
        displayName: cleanDisplay,
        farmName: cleanFarm,
        level,
        unlockedZones,
        items,
        roadside,
        likesCount: 0,
        watersCount: 0,
        updatedAt: serverTimestamp(),
      });
    });

    if (params.rememberMe) {
      saveRememberedAccount(cleanUsername, cleanDisplay, cleanFarm);
    } else {
      clearRememberedAccount();
    }

    const profile: FirebaseProfile = {
      uid,
      email,
      authMethod: 'pin',
      username: cleanUsername,
      displayName: cleanDisplay,
      farmName: cleanFarm,
      friendCode,
      role: 'player',
      isAdmin: false,
      createdAtMs: Date.now(),
      level,
      likesCount: 0,
      watersCount: 0,
      ordersCompleted,
      harvests,
      zonesUnlocked,
    };

    return { ok: true, user: cred.user, profile };
  } catch (err) {
    if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
      if (createdUser) {
        try {
          await deleteUser(createdUser);
        } catch {
          // ignore cleanup failure
        }
      }
      return { ok: false, error: 'ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว (Username already taken)' };
    }
    if (createdUser) {
      try {
        await deleteUser(createdUser);
      } catch {
        // ignore cleanup failure
      }
    }
    return { ok: false, error: mapFirebaseAuthError(err, 'register') };
  } finally {
    pendingRegistrationPromise = null;
    releaseRegistration();
  }
}

export async function loginWithUsernamePin(params: {
  username: string;
  pin: string;
  rememberMe: boolean;
  fallbackFarmState: SaveState;
}): Promise<
  | { ok: true; user: FirebaseUser; profile: FirebaseProfile; cloudState: Partial<SaveState> | null }
  | { ok: false; error: string }
> {
  if (!isFirebaseConfigured || !auth || !db) {
    return { ok: false, error: 'ยังไม่ได้ตั้งค่า Firebase กรุณาใส่คีย์ใน src/firebase/config.ts หรือเล่นแบบผู้เยี่ยมชม' };
  }

  const cleanUsername = normalizeUsername(params.username);
  const cleanPin = String(params.pin || '').trim();
  if (!isValidUsername(cleanUsername)) {
    return { ok: false, error: 'Username ต้องเป็นตัวอักษร a-z, ตัวเลข 0-9 หรือ _ ความยาว 3–16 ตัวอักษร' };
  }
  if (!isValidPin(cleanPin)) {
    return { ok: false, error: 'รหัส PIN ต้องเป็นตัวเลข 6 หลักเท่านั้น' };
  }

  try {
    await setPersistence(auth, params.rememberMe ? browserLocalPersistence : browserSessionPersistence);
  } catch {
    // ignore persistence fallback
  }

  try {
    const email = usernameToAuthEmail(cleanUsername);
    const cred = await signInWithEmailAndPassword(auth, email, cleanPin);
    const profile = await ensureFirebaseUserProfile(cred.user, params.fallbackFarmState, {
      username: cleanUsername,
    });
    const cloudState = await loadFarmFromFirebase(cred.user.uid).catch(() => null);

    if (params.rememberMe) {
      saveRememberedAccount(profile.username, profile.displayName, profile.farmName);
    } else {
      clearRememberedAccount();
    }

    return { ok: true, user: cred.user, profile, cloudState };
  } catch (err) {
    return { ok: false, error: mapFirebaseAuthError(err, 'login') };
  }
}

export async function signInWithFirebaseGoogle(): Promise<
  { ok: true; user: FirebaseUser } | { ok: false; error: string }
> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    return { ok: false, error: 'ยังไม่ได้ตั้งค่า Firebase' };
  }
  try {
    await setPersistence(auth, browserLocalPersistence);
    const cred = await signInWithPopup(auth, googleProvider);
    return { ok: true, user: cred.user };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-closed-by-user')) {
      return { ok: false, error: 'ยกเลิกการเข้าสู่ระบบด้วย Google' };
    }
    if (msg.includes('popup-blocked')) {
      return {
        ok: false,
        error: 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาใช้ระบบ Username + PIN 6 หลักแทน',
      };
    }
    return { ok: false, error: msg || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ' };
  }
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  const uid = auth.currentUser?.uid;
  if (uid) {
    try {
      await removeFirebasePresence(uid);
    } catch {
      // ignore cleanup error on logout
    }
  }
  await signOut(auth);
}

export async function checkFirebaseIsAdmin(user: FirebaseUser): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;
  const normalizedEmail = (user.email || '').trim().toLowerCase();
  if (user.emailVerified && normalizedEmail && BOOTSTRAPPED_ADMIN_EMAILS.includes(normalizedEmail)) return true;
  if (!user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ---------- Profile & Cloud Save ----------

// Coordinate concurrent auth triggers (onAuthStateChanged + login/signup handlers)
// so users/{uid} and publicProfiles/{uid} never collide on create vs update.
let pendingRegistrationPromise: Promise<void> | null = null;
const inFlightProfileEnsures = new Map<string, Promise<FirebaseProfile>>();

export async function ensureFirebaseUserProfile(
  user: FirebaseUser,
  farmState: SaveState,
  prefs?: { username?: string; displayName?: string; farmName?: string }
): Promise<FirebaseProfile> {
  if (pendingRegistrationPromise) {
    await pendingRegistrationPromise;
    if (!auth?.currentUser || auth.currentUser.uid !== user.uid) {
      throw new Error('AUTH_CANCELLED');
    }
  }

  const uid = sanitizeDocId(user.uid);
  const existing = inFlightProfileEnsures.get(uid);
  if (existing) return existing;

  const task = ensureFirebaseUserProfileInternal(user, uid, farmState, prefs).finally(() => {
    inFlightProfileEnsures.delete(uid);
  });
  inFlightProfileEnsures.set(uid, task);
  return task;
}

async function ensureFirebaseUserProfileInternal(
  user: FirebaseUser,
  uid: string,
  farmState: SaveState,
  prefs?: { username?: string; displayName?: string; farmName?: string }
): Promise<FirebaseProfile> {
  const userPath = `users/${uid}`;
  const pubPath = `publicProfiles/${uid}`;

  // Wait for Firebase Auth readiness and ensure a fresh ID token is attached before any Firestore read
  if (typeof auth?.authStateReady === 'function') {
    await auth.authStateReady().catch(() => {});
  }
  await user.getIdToken().catch(() => {});
  if (auth?.currentUser && auth.currentUser.uid !== uid) {
    throw new Error('AUTH_CANCELLED');
  }

  const isAdmin = await checkFirebaseIsAdmin(user);
  const isPinAccount = isSyntheticAuthEmail(user.email);

  const rawLocalPart = user.email?.split('@')[0] || '';
  const defaultUsername = sanitizeUsername(prefs?.username || rawLocalPart || user.uid.slice(0, 8), uid);
  const defaultDisplay = clampStr(
    prefs?.displayName || user.displayName || defaultUsername || 'ชาวสวน',
    40,
    'ชาวสวน'
  );
  const defaultFarm = clampStr(prefs?.farmName || `ฟาร์มของ ${defaultDisplay}`, 50, 'ฟาร์มสุขใจ');
  const defaultCode = sanitizeFriendCode(`SV-${uid.slice(0, 5)}`, uid);
  const authEmail = user.email || usernameToAuthEmail(defaultUsername);

  const stats = farmState.stats || ({} as SaveState['stats']);
  const level = Math.max(1, Math.min(500, Math.round(farmState.level || 1)));
  const coins = Math.max(0, Math.min(1_000_000_000, Math.round(farmState.coins || 0)));
  const ordersCompleted = Math.max(0, Math.min(10_000_000, Math.round(stats.ordersCompleted || 0)));
  const harvests = Math.max(0, Math.min(10_000_000, Math.round(stats.harvests || 0)));
  const zonesUnlocked = Math.max(1, Math.min(20, (farmState.unlockedZones || ['starter']).length));

  let lastOp: OperationType = OperationType.WRITE;
  let lastPath = userPath;

  try {
    const runProfileTx = () =>
      runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', uid);
        const pubRef = doc(db, 'publicProfiles', uid);

        lastOp = OperationType.GET;
        lastPath = userPath;
        const snap = await tx.get(userRef);

        lastPath = pubPath;
        const pubSnap = await tx.get(pubRef);

        let profile: FirebaseProfile;
      if (!snap.exists()) {
        const privatePayload = {
          uid,
          email: authEmail,
          displayName: defaultDisplay,
          farmName: defaultFarm,
          username: defaultUsername,
          friendCode: defaultCode,
          role: 'player' as const,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        lastOp = OperationType.CREATE;
        lastPath = userPath;
        tx.set(userRef, privatePayload);
        profile = {
          uid,
          email: authEmail,
          authMethod: isPinAccount ? 'pin' : 'google',
          username: defaultUsername,
          displayName: defaultDisplay,
          farmName: defaultFarm,
          friendCode: defaultCode,
          role: isAdmin ? 'admin' : 'player',
          isAdmin,
          createdAtMs: Date.now(),
          level,
          likesCount: 0,
          watersCount: 0,
          ordersCompleted,
          harvests,
          zonesUnlocked,
        };
      } else {
        const d = snap.data();
        profile = {
          uid,
          email: String(d.email || user.email || ''),
          authMethod: isPinAccount ? 'pin' : 'google',
          username: sanitizeUsername(String(d.username || defaultUsername), uid),
          displayName: clampStr(String(d.displayName || defaultDisplay), 40, defaultDisplay),
          farmName: clampStr(String(d.farmName || defaultFarm), 50, defaultFarm),
          friendCode: sanitizeFriendCode(String(d.friendCode || defaultCode), uid),
          role: isAdmin || d.role === 'admin' ? 'admin' : 'player',
          isAdmin: isAdmin || d.role === 'admin',
          createdAtMs: tsToMs(d.createdAt),
          level,
          likesCount: 0,
          watersCount: 0,
          ordersCompleted,
          harvests,
          zonesUnlocked,
        };
      }

      if (pubSnap.exists()) {
        const pd = pubSnap.data();
        profile.likesCount = Number(pd.likesCount) || 0;
        profile.watersCount = Number(pd.watersCount) || 0;
        profile.level = Math.max(level, Number(pd.level) || 1);
        profile.ordersCompleted = Math.max(ordersCompleted, Number(pd.ordersCompleted) || 0);
        profile.harvests = Math.max(harvests, Number(pd.harvests) || 0);
        profile.zonesUnlocked = Math.max(zonesUnlocked, Number(pd.zonesUnlocked) || 1);
        lastOp = OperationType.UPDATE;
        lastPath = pubPath;
        tx.update(pubRef, {
          username: profile.username,
          displayName: profile.displayName,
          farmName: profile.farmName,
          level,
          coins,
          ordersCompleted,
          harvests,
          zonesUnlocked,
          updatedAt: serverTimestamp(),
        });
      } else {
        lastOp = OperationType.CREATE;
        lastPath = pubPath;
        tx.set(pubRef, {
          uid,
          username: profile.username,
          displayName: profile.displayName,
          farmName: profile.farmName,
          friendCode: profile.friendCode,
          level,
          coins,
          ordersCompleted,
          harvests,
          zonesUnlocked,
          likesCount: 0,
          watersCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return profile;
    });

    try {
      return await runProfileTx();
    } catch (txErr) {
      const code = (txErr as { code?: string })?.code || '';
      const msg = txErr instanceof Error ? txErr.message : String(txErr);
      if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
        await user.getIdToken(true).catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 250));
        if (auth?.currentUser && auth.currentUser.uid !== uid) {
          throw new Error('AUTH_CANCELLED');
        }
        return await runProfileTx();
      }
      throw txErr;
    }
  } catch (error) {
    handleFirestoreError(error, lastOp, lastPath);
  }
}

export async function updateFirebaseProfileMeta(
  profile: FirebaseProfile,
  displayName: string,
  farmName: string
): Promise<FirebaseProfile> {
  const uid = sanitizeDocId(profile.uid);
  const nextDisplay = clampStr(displayName, 40, profile.displayName);
  const nextFarm = clampStr(farmName, 50, profile.farmName);
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: nextDisplay,
      farmName: nextFarm,
      username: profile.username,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'publicProfiles', uid), {
      username: profile.username,
      displayName: nextDisplay,
      farmName: nextFarm,
      updatedAt: serverTimestamp(),
    });
    const pubFarmSnap = await getDoc(doc(db, 'publicFarms', uid));
    if (pubFarmSnap.exists()) {
      await updateDoc(doc(db, 'publicFarms', uid), {
        displayName: nextDisplay,
        farmName: nextFarm,
        updatedAt: serverTimestamp(),
      });
    }
    if (loadRememberedAccount()?.username === profile.username) {
      saveRememberedAccount(profile.username, nextDisplay, nextFarm);
    }
    return { ...profile, displayName: nextDisplay, farmName: nextFarm };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveFarmToFirebase(profile: FirebaseProfile, state: SaveState): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const uid = sanitizeDocId(profile.uid);
  const items = stripUndefinedDeep((state.items || []).slice(0, 350));
  const roadside = stripUndefinedDeep((state.roadside || []).slice(0, 24));
  const unlockedZones = (state.unlockedZones || ['starter']).slice(0, 20).map((z) => String(z));
  const level = Math.max(1, Math.min(500, Math.round(state.level || 1)));
  const coins = Math.max(0, Math.min(1_000_000_000, Math.round(state.coins || 0)));
  const ordersCompleted = Math.max(0, Math.min(10_000_000, Math.round(state.stats?.ordersCompleted || 0)));
  const harvests = Math.max(0, Math.min(10_000_000, Math.round(state.stats?.harvests || 0)));
  const zonesUnlocked = Math.max(1, Math.min(20, unlockedZones.length));

  try {
    const farmRef = doc(db, 'farms', uid);
    const farmSnap = await getDoc(farmRef);
    if (farmSnap.exists()) {
      await updateDoc(farmRef, buildPrivateFarmDocPayload(uid, state, false));
    } else {
      await setDoc(farmRef, buildPrivateFarmDocPayload(uid, state, true));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `farms/${uid}`);
  }

  try {
    const pubFarmRef = doc(db, 'publicFarms', uid);
    const pubFarmSnap = await getDoc(pubFarmRef);
    if (pubFarmSnap.exists()) {
      await updateDoc(pubFarmRef, {
        username: profile.username,
        displayName: clampStr(profile.displayName, 40, 'ชาวสวน'),
        farmName: clampStr(profile.farmName, 50, 'ฟาร์มสุขใจ'),
        level,
        unlockedZones,
        items,
        roadside,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(pubFarmRef, {
        ownerId: uid,
        username: profile.username,
        displayName: clampStr(profile.displayName, 40, 'ชาวสวน'),
        farmName: clampStr(profile.farmName, 50, 'ฟาร์มสุขใจ'),
        level,
        unlockedZones,
        items,
        roadside,
        likesCount: 0,
        watersCount: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicFarms/${uid}`);
  }

  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      username: profile.username,
      displayName: clampStr(profile.displayName, 40, 'ชาวสวน'),
      farmName: clampStr(profile.farmName, 50, 'ฟาร์มสุขใจ'),
      level,
      coins,
      ordersCompleted,
      harvests,
      zonesUnlocked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function loadFarmFromFirebase(uid: string): Promise<Partial<SaveState> | null> {
  if (!isFirebaseConfigured || !db) return null;
  const cleanId = sanitizeDocId(uid);
  try {
    const snap = await getDoc(doc(db, 'farms', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    const out: Partial<SaveState> = {
      level: typeof d.level === 'number' ? d.level : 1,
      exp: typeof d.exp === 'number' ? d.exp : 0,
      coins: typeof d.coins === 'number' ? d.coins : 0,
      diamonds: typeof d.diamonds === 'number' ? d.diamonds : 0,
    };
    if (typeof d.siloCapacity === 'number') out.siloCapacity = d.siloCapacity;
    if (typeof d.barnCapacity === 'number') out.barnCapacity = d.barnCapacity;
    if (Array.isArray(d.unlockedZones)) out.unlockedZones = d.unlockedZones;
    if (d.inventory && typeof d.inventory === 'object') out.inventory = d.inventory;
    if (d.materials && typeof d.materials === 'object') out.materials = d.materials;
    if (d.storedDecor && typeof d.storedDecor === 'object') out.storedDecor = d.storedDecor;
    if (Array.isArray(d.items)) out.items = d.items;
    if (Array.isArray(d.roadside)) out.roadside = d.roadside;
    if (d.stats && typeof d.stats === 'object') out.stats = d.stats;
    if (typeof d.dailyQuestDayKey === 'string' && d.dailyQuestDayKey) out.dailyQuestDayKey = d.dailyQuestDayKey;
    if (d.dailyQuestProgress && typeof d.dailyQuestProgress === 'object') out.dailyQuestProgress = d.dailyQuestProgress;
    if (Array.isArray(d.dailyQuestClaimed)) out.dailyQuestClaimed = d.dailyQuestClaimed;
    if (Array.isArray(d.achievementsClaimed)) out.achievementsClaimed = d.achievementsClaimed;
    if (typeof d.petDogExpDayKey === 'string' && d.petDogExpDayKey) out.petDogExpDayKey = d.petDogExpDayKey;
    if (typeof d.petDogExpCount === 'number') out.petDogExpCount = d.petDogExpCount;
    if (d.settings && typeof d.settings === 'object') out.settings = d.settings;
    const updatedMs = tsToMs(d.updatedAt);
    if (updatedMs > 0) out.savedAtMs = updatedMs;
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `farms/${cleanId}`);
  }
}

export async function fetchFirebasePublicFarm(
  ownerId: string,
  viewerUid?: string,
  dayKey?: string
): Promise<FriendFarmSnapshot | null> {
  if (!isFirebaseConfigured || !db) return null;
  const cleanId = sanitizeDocId(ownerId);
  try {
    const snap = await getDoc(doc(db, 'publicFarms', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();

    let likedToday = false;
    let wateredToday = false;
    let guestbook: GuestbookEntry[] = [];
    if (viewerUid && dayKey && viewerUid !== cleanId) {
      const cleanViewer = sanitizeDocId(viewerUid);
      const cleanDay = sanitizeDocId(dayKey);
      const [likeSnap, waterSnap] = await Promise.all([
        getDoc(doc(db, 'publicFarms', cleanId, 'interactions', `${cleanViewer}_${cleanDay}_like`)).catch(() => null),
        getDoc(doc(db, 'publicFarms', cleanId, 'interactions', `${cleanViewer}_${cleanDay}_water`)).catch(() => null),
      ]);
      likedToday = Boolean(likeSnap?.exists());
      wateredToday = Boolean(waterSnap?.exists());
    }
    try {
      const gbSnap = await getDocs(
        query(
          collection(db, 'publicFarms', cleanId, 'guestbook'),
          where('createdAt', '>=', Timestamp.fromMillis(0)),
          orderBy('createdAt', 'desc'),
          limit(30)
        )
      );
      guestbook = gbSnap.docs.map((gs) => {
        const gd = gs.data();
        return {
          id: String(gd.id || gs.id),
          fromUserId: String(gd.fromUserId || ''),
          fromName: String(gd.fromName || 'ชาวสวน'),
          sticker: String(gd.sticker || 'heart'),
          message: String(gd.message || ''),
          createdAtMs: tsToMs(gd.createdAt),
        };
      });
    } catch {
      guestbook = [];
    }

    return {
      userId: cleanId,
      displayName: String(d.displayName || 'ชาวสวน'),
      farmName: String(d.farmName || 'ฟาร์มสุขใจ'),
      friendCode: sanitizeFriendCode(`SV-${cleanId.slice(0, 5)}`, cleanId),
      level: Number(d.level) || 1,
      unlockedZones: Array.isArray(d.unlockedZones) ? d.unlockedZones : ['starter'],
      items: Array.isArray(d.items) ? d.items : [],
      roadside: Array.isArray(d.roadside) ? d.roadside : [],
      likesCount: Number(d.likesCount) || 0,
      watersCount: Number(d.watersCount) || 0,
      likedToday,
      wateredToday,
      guestbook,
      updatedAtMs: tsToMs(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `publicFarms/${cleanId}`);
  }
}

export async function interactFirebaseFarm(
  targetOwnerId: string,
  action: 'like' | 'water',
  actorUid: string,
  dayKey: string
): Promise<
  | { ok: true; coins: number; exp: number; likesCount: number; watersCount: number }
  | { ok: false; error: string }
> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const targetId = sanitizeDocId(targetOwnerId);
  const viewerId = sanitizeDocId(actorUid);
  const cleanDay = sanitizeDocId(dayKey);
  if (targetId === viewerId) return { ok: false, error: 'ไม่สามารถกดให้ฟาร์มตัวเองได้' };

  const interId = `${viewerId}_${cleanDay}_${action}`;
  const rewardCoins = action === 'water' ? 30 : 20;
  const rewardExp = action === 'water' ? 12 : 8;

  try {
    const result = await runTransaction(db, async (tx) => {
      const farmRef = doc(db, 'publicFarms', targetId);
      const profRef = doc(db, 'publicProfiles', targetId);
      const interRef = doc(db, 'publicFarms', targetId, 'interactions', interId);

      const [farmSnap, profSnap, interSnap] = await Promise.all([
        tx.get(farmRef),
        tx.get(profRef),
        tx.get(interRef),
      ]);
      if (!farmSnap.exists()) throw new Error('FARM_NOT_FOUND');
      if (interSnap.exists()) throw new Error('ALREADY_TODAY');

      const curLikes = Number(farmSnap.data().likesCount) || 0;
      const curWaters = Number(farmSnap.data().watersCount) || 0;
      const nextLikes = action === 'like' ? curLikes + 1 : curLikes;
      const nextWaters = action === 'water' ? curWaters + 1 : curWaters;

      tx.set(interRef, {
        id: interId,
        actorUid: viewerId,
        targetUid: targetId,
        action,
        dayKey: cleanDay,
        createdAt: serverTimestamp(),
      });
      tx.update(farmRef, {
        likesCount: nextLikes,
        watersCount: nextWaters,
        updatedAt: serverTimestamp(),
      });
      if (profSnap.exists()) {
        tx.update(profRef, {
          likesCount: action === 'like' ? (Number(profSnap.data().likesCount) || 0) + 1 : Number(profSnap.data().likesCount) || 0,
          watersCount: action === 'water' ? (Number(profSnap.data().watersCount) || 0) + 1 : Number(profSnap.data().watersCount) || 0,
          updatedAt: serverTimestamp(),
        });
      }
      return { likesCount: nextLikes, watersCount: nextWaters };
    });

    return {
      ok: true,
      coins: rewardCoins,
      exp: rewardExp,
      likesCount: result.likesCount,
      watersCount: result.watersCount,
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_TODAY') {
      return { ok: false, error: action === 'like' ? 'คุณกดถูกใจฟาร์มนี้ไปแล้ววันนี้' : 'คุณช่วยรดน้ำฟาร์มนี้ไปแล้ววันนี้' };
    }
    if (err instanceof Error && err.message === 'FARM_NOT_FOUND') {
      return { ok: false, error: 'ไม่พบข้อมูลฟาร์มของผู้เล่นนี้' };
    }
    return { ok: false, error: 'ไม่สามารถบันทึกการช่วยเหลือได้ในขณะนี้' };
  }
}

// ---------- Online Presence (Live Sync) ----------

export async function upsertFirebasePresence(
  profile: FirebaseProfile,
  level: number,
  room = 'lobby',
  extras?: { likesCount?: number; ordersCompleted?: number; zonesUnlocked?: number }
): Promise<void> {
  if (!isFirebaseConfigured || !db || !auth) return;
  const uid = sanitizeDocId(profile.uid);
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const cleanRoom = sanitizeRoom(room);
  const cleanLevel = Math.max(1, Math.min(500, Math.round(level || 1)));
  const likesCount = Math.max(0, Math.round(extras?.likesCount ?? profile.likesCount ?? 0));
  const ordersCompleted = Math.max(0, Math.round(extras?.ordersCompleted ?? profile.ordersCompleted ?? 0));
  const zonesUnlocked = Math.max(1, Math.round(extras?.zonesUnlocked ?? profile.zonesUnlocked ?? 1));
  try {
    const ref = doc(db, 'onlinePresence', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        username: profile.username,
        displayName: clampStr(profile.displayName, 40, 'ชาวสวน'),
        farmName: clampStr(profile.farmName, 50, 'ฟาร์มสุขใจ'),
        level: cleanLevel,
        likesCount,
        ordersCompleted,
        zonesUnlocked,
        room: cleanRoom,
        lastActiveAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        username: profile.username,
        displayName: clampStr(profile.displayName, 40, 'ชาวสวน'),
        farmName: clampStr(profile.farmName, 50, 'ฟาร์มสุขใจ'),
        level: cleanLevel,
        likesCount,
        ordersCompleted,
        zonesUnlocked,
        room: cleanRoom,
        lastActiveAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `onlinePresence/${uid}`);
  }
}

export async function removeFirebasePresence(uid: string): Promise<void> {
  if (!isFirebaseConfigured || !db || !auth) return;
  const cleanId = sanitizeDocId(uid);
  if (!auth.currentUser || auth.currentUser.uid !== cleanId) return;
  try {
    await deleteDoc(doc(db, 'onlinePresence', cleanId));
  } catch {
    // ignore cleanup error on logout/unload
  }
}

export interface RichOnlinePlayer extends OnlinePlayer {
  likesCount: number;
  ordersCompleted: number;
  zonesUnlocked: number;
}

export function subscribeFirebasePresence(onChange: (players: RichOnlinePlayer[]) => void): () => void {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(
    collection(db, 'onlinePresence'),
    where('lastActiveAt', '>=', Timestamp.fromMillis(0)),
    orderBy('lastActiveAt', 'desc'),
    limit(50)
  );
  const AVATAR_COLORS = ['#2563eb', '#16a34a', '#d97706', '#7c3aed', '#e11d48', '#0891b2'];
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const players: RichOnlinePlayer[] = snap.docs
        .map((ds) => {
          const d = ds.data();
          const uid = String(d.uid || ds.id);
          const colorIdx = uid.charCodeAt(0) % AVATAR_COLORS.length;
          return {
            userId: uid,
            username: String(d.username || 'player'),
            displayName: String(d.displayName || 'ชาวสวน'),
            farmName: String(d.farmName || 'ฟาร์มสุขใจ'),
            level: Number(d.level) || 1,
            likesCount: Number(d.likesCount) || 0,
            ordersCompleted: Number(d.ordersCompleted) || 0,
            zonesUnlocked: Number(d.zonesUnlocked) || 1,
            role: 'player' as const,
            avatarColor: AVATAR_COLORS[colorIdx] || '#2563eb',
            room: String(d.room || 'lobby'),
            pos: { x: 0, z: 0 },
            connectedAtMs: tsToMs(d.lastActiveAt),
          };
        })
        // Keep players active in the last 10 minutes
        .filter((p) => now - p.connectedAtMs < 10 * 60_000);
      onChange(players);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'onlinePresence');
    }
  );
}

// ---------- Global Chat (Live Sync, Immutable) ----------

export function subscribeFirebaseChat(onChange: (messages: ChatMessage[]) => void): () => void {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(
    collection(db, 'globalChat'),
    where('createdAt', '>=', Timestamp.fromMillis(0)),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ChatMessage[] = snap.docs
        .map((ds) => {
          const d = ds.data();
          return {
            id: String(d.id || ds.id),
            room: 'global',
            fromUserId: String(d.authorId || ''),
            username: String(d.authorUsername || 'player'),
            displayName: String(d.authorName || 'ชาวสวน'),
            text: String(d.text || ''),
            role: d.isAdmin ? ('admin' as const) : ('player' as const),
            createdAtMs: tsToMs(d.createdAt),
          };
        })
        .reverse();
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'globalChat');
    }
  );
}

export async function sendFirebaseChat(profile: FirebaseProfile, rawText: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const text = clampStr(rawText, 240, '');
  if (!text) return;
  const id = makeClientId('msg');
  try {
    await setDoc(doc(db, 'globalChat', id), {
      id,
      authorId: sanitizeDocId(profile.uid),
      authorName: clampStr(profile.displayName, 40, 'ชาวสวน'),
      authorUsername: profile.username,
      text,
      isAdmin: Boolean(profile.isAdmin),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `globalChat/${id}`);
  }
}

export async function deleteFirebaseChat(msgId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const id = sanitizeDocId(msgId);
  try {
    await deleteDoc(doc(db, 'globalChat', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `globalChat/${id}`);
  }
}

// ---------- Real-Time P2P Direct Trading (Atomic Anti-Dupe Transaction) ----------

function applyOfferDeltaToFarmData(
  farmData: Record<string, unknown>,
  give: TradeOffer,
  receive: TradeOffer
): { ok: true; next: { coins: number; inventory: Record<string, number>; materials: Record<string, number>; storedDecor: Record<string, number> } } | { ok: false; error: string } {
  let coins = Math.max(0, Math.round(Number(farmData.coins) || 0));
  const inventory: Record<string, number> = { ...((farmData.inventory as Record<string, number>) || {}) };
  const materials: Record<string, number> = { ...((farmData.materials as Record<string, number>) || {}) };
  const storedDecor: Record<string, number> = { ...((farmData.storedDecor as Record<string, number>) || {}) };

  if (coins < give.coins) return { ok: false, error: 'เหรียญไม่พอสำหรับการแลกเปลี่ยน' };
  coins = coins - give.coins + receive.coins;

  for (const [k, qty] of Object.entries(give.products)) {
    if ((Number(inventory[k]) || 0) < qty) return { ok: false, error: `ผลผลิต ${k} ไม่พอ` };
    inventory[k] = (Number(inventory[k]) || 0) - qty;
  }
  for (const [k, qty] of Object.entries(receive.products)) {
    inventory[k] = (Number(inventory[k]) || 0) + qty;
  }

  for (const [k, qty] of Object.entries(give.materials)) {
    if ((Number(materials[k]) || 0) < qty) return { ok: false, error: `วัตถุดิบ ${k} ไม่พอ` };
    materials[k] = (Number(materials[k]) || 0) - qty;
  }
  for (const [k, qty] of Object.entries(receive.materials)) {
    materials[k] = (Number(materials[k]) || 0) + qty;
  }

  for (const [k, qty] of Object.entries(give.decor)) {
    if (isAccountBoundItem(k)) {
      return { ok: false, error: 'ของตกแต่งล็อกเฉพาะบัญชี (MOMMANDAY) ไม่สามารถแลกเปลี่ยนหรือขายได้' };
    }
    if ((Number(storedDecor[k]) || 0) < qty) return { ok: false, error: `ของตกแต่ง ${k} ไม่พอ` };
    storedDecor[k] = (Number(storedDecor[k]) || 0) - qty;
  }
  for (const [k, qty] of Object.entries(receive.decor)) {
    if (isAccountBoundItem(k)) {
      return { ok: false, error: 'ของตกแต่งล็อกเฉพาะบัญชี (MOMMANDAY) ไม่สามารถแลกเปลี่ยนหรือขายได้' };
    }
    storedDecor[k] = (Number(storedDecor[k]) || 0) + qty;
  }

  return { ok: true, next: { coins, inventory, materials, storedDecor } };
}

export function subscribeFirebaseTrades(uid: string, onChange: (trades: TradeDoc[]) => void): () => void {
  if (!isFirebaseConfigured || !db || !uid) return () => {};
  const cleanId = sanitizeDocId(uid);
  const q = query(
    collection(db, 'trades'),
    where('participants', 'array-contains', cleanId),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: TradeDoc[] = snap.docs
        .map((ds) => {
          const d = ds.data();
          const parts = Array.isArray(d.participants) ? d.participants : [String(d.fromUid || ''), String(d.toUid || '')];
          return {
            id: String(d.id || ds.id),
            participants: [String(parts[0] || ''), String(parts[1] || '')] as [string, string],
            fromUid: String(d.fromUid || ''),
            fromUsername: String(d.fromUsername || 'player'),
            fromName: String(d.fromName || 'ชาวสวน'),
            toUid: String(d.toUid || ''),
            toUsername: String(d.toUsername || 'player'),
            toName: String(d.toName || 'ชาวสวน'),
            fromOffer: sanitizeTradeOffer(d.fromOffer),
            toOffer: sanitizeTradeOffer(d.toOffer),
            fromAccepted: Boolean(d.fromAccepted),
            toAccepted: Boolean(d.toAccepted),
            status: d.status === 'completed' || d.status === 'cancelled' ? d.status : 'open',
            createdAtMs: tsToMs(d.createdAt),
            updatedAtMs: tsToMs(d.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'trades');
    }
  );
}

export async function createFirebaseTradeRequest(
  fromProfile: FirebaseProfile,
  target: { userId: string; username: string; displayName: string }
): Promise<{ ok: true; tradeId: string } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const fromUid = sanitizeDocId(fromProfile.uid);
  const toUid = sanitizeDocId(target.userId);
  if (fromUid === toUid) return { ok: false, error: 'ไม่สามารถส่งคำขอแลกเปลี่ยนให้ตัวเองได้' };
  const id = makeClientId('trd');
  try {
    await setDoc(doc(db, 'trades', id), {
      id,
      participants: [fromUid, toUid],
      fromUid,
      fromUsername: fromProfile.username,
      fromName: clampStr(fromProfile.displayName, 40, 'ชาวสวน'),
      toUid,
      toUsername: sanitizeUsername(target.username, toUid),
      toName: clampStr(target.displayName, 40, 'ชาวสวน'),
      fromOffer: emptyTradeOffer(),
      toOffer: emptyTradeOffer(),
      fromAccepted: false,
      toAccepted: false,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, tradeId: id };
  } catch {
    return { ok: false, error: 'ส่งคำขอแลกเปลี่ยนไม่สำเร็จ' };
  }
}

export async function updateFirebaseTradeOffer(
  tradeId: string,
  callerUid: string,
  side: 'from' | 'to',
  offer: TradeOffer
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const id = sanitizeDocId(tradeId);
  const safeOffer = sanitizeTradeOffer(offer);
  if (Object.keys(safeOffer.decor).some((k) => isAccountBoundItem(k))) {
    return { ok: false, error: 'ของตกแต่งล็อกเฉพาะบัญชี (MOMMANDAY) ไม่สามารถแลกเปลี่ยนหรือขายได้' };
  }
  try {
    const fieldKey = side === 'from' ? 'fromOffer' : 'toOffer';
    await updateDoc(doc(db, 'trades', id), {
      [fieldKey]: safeOffer,
      fromAccepted: false,
      toAccepted: false,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch {
    void callerUid;
    return { ok: false, error: 'อัปเดตข้อเสนอไม่สำเร็จ' };
  }
}

export async function setFirebaseTradeAccept(
  tradeId: string,
  side: 'from' | 'to',
  accepted: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const id = sanitizeDocId(tradeId);
  try {
    await updateDoc(doc(db, 'trades', id), {
      [side === 'from' ? 'fromAccepted' : 'toAccepted']: accepted,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'ไม่สามารถอัปเดตสถานะยืนยันได้' };
  }
}

export async function cancelFirebaseTrade(tradeId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const id = sanitizeDocId(tradeId);
  try {
    await updateDoc(doc(db, 'trades', id), {
      status: 'cancelled',
      fromAccepted: false,
      toAccepted: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `trades/${id}`);
  }
}

export async function executeFirebaseTrade(
  tradeId: string
): Promise<{ ok: true; myFarm: { coins: number; inventory: Partial<Record<ProductId, number>>; materials: Partial<Record<MaterialId, number>>; storedDecor: Partial<Record<PlaceableKind, number>> } } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนทำการแลกเปลี่ยน' };
  }
  const id = sanitizeDocId(tradeId);
  const myUid = auth.currentUser.uid;
  try {
    const updatedMine = await runTransaction(db, async (tx) => {
      const trRef = doc(db, 'trades', id);
      const trSnap = await tx.get(trRef);
      if (!trSnap.exists()) throw new Error('TRADE_NOT_FOUND');
      const tr = trSnap.data();
      if (tr.status !== 'open') throw new Error('TRADE_CLOSED');
      if (!tr.fromAccepted || !tr.toAccepted) throw new Error('NOT_BOTH_ACCEPTED');

      const fromUid = String(tr.fromUid);
      const toUid = String(tr.toUid);
      const fromOffer = sanitizeTradeOffer(tr.fromOffer);
      const toOffer = sanitizeTradeOffer(tr.toOffer);

      const fromFarmRef = doc(db, 'farms', fromUid);
      const toFarmRef = doc(db, 'farms', toUid);
      const [fromSnap, toSnap] = await Promise.all([tx.get(fromFarmRef), tx.get(toFarmRef)]);
      if (!fromSnap.exists() || !toSnap.exists()) throw new Error('FARM_MISSING');

      const fromRes = applyOfferDeltaToFarmData(fromSnap.data(), fromOffer, toOffer);
      if (!fromRes.ok) throw new Error(`FROM:${fromRes.error}`);
      const toRes = applyOfferDeltaToFarmData(toSnap.data(), toOffer, fromOffer);
      if (!toRes.ok) throw new Error(`TO:${toRes.error}`);

      tx.update(fromFarmRef, {
        ...fromRes.next,
        lastTradeId: id,
        updatedAt: serverTimestamp(),
      });
      tx.update(toFarmRef, {
        ...toRes.next,
        lastTradeId: id,
        updatedAt: serverTimestamp(),
      });
      tx.update(trRef, {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });

      return myUid === fromUid ? fromRes.next : toRes.next;
    });
    return {
      ok: true,
      myFarm: {
        coins: updatedMine.coins,
        inventory: updatedMine.inventory as Partial<Record<ProductId, number>>,
        materials: updatedMine.materials as Partial<Record<MaterialId, number>>,
        storedDecor: updatedMine.storedDecor as Partial<Record<PlaceableKind, number>>,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'TRADE_CLOSED') return { ok: false, error: 'การแลกเปลี่ยนนี้สิ้นสุดไปแล้ว' };
    if (msg === 'NOT_BOTH_ACCEPTED') return { ok: false, error: 'ต้องรอให้ผู้เล่นทั้งสองฝ่ายกดยืนยันครบก่อน' };
    if (msg === 'FARM_MISSING') return { ok: false, error: 'กำลังรอข้อมูลฟาร์มของคู่แลกเปลี่ยนซิงค์ขึ้นคลาวด์อัตโนมัติ กรุณาลองใหม่อีกครั้ง' };
    if (msg.startsWith('FROM:')) return { ok: false, error: `ฝ่ายผู้ส่งมีของไม่พอ: ${msg.slice(5)}` };
    if (msg.startsWith('TO:')) return { ok: false, error: `ฝ่ายผู้รับมีของไม่พอ: ${msg.slice(3)}` };
    return { ok: false, error: 'ดำเนินการแลกเปลี่ยนไม่สำเร็จ (ระบบกำลังซิงค์ข้อมูลฟาร์มอัตโนมัติ กรุณาลองใหม่อีกครั้ง)' };
  }
}

// ---------- Global Market (Atomic Offline-Safe Transaction + Payout Claims) ----------

export function subscribeFirebaseMarket(onChange: (listings: ExtendedMarketListing[]) => void): () => void {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(collection(db, 'globalMarket'), where('status', '==', 'active'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: ExtendedMarketListing[] = snap.docs
        .map((ds) => {
          const d = ds.data();
          const itemCategory: MarketItemCategory =
            d.itemCategory === 'material' || d.itemCategory === 'decor' ? d.itemCategory : 'product';
          const itemId = String(d.itemId || d.productId || 'wheat');
          return {
            id: String(d.id || ds.id),
            sellerId: String(d.sellerId || ''),
            sellerName: String(d.sellerName || 'ชาวสวน'),
            sellerUsername: String(d.sellerUsername || 'player'),
            itemCategory,
            itemId,
            productId: String(d.productId || itemId) as ProductId,
            qty: Number(d.qty) || 1,
            price: Number(d.price) || 1,
            sold: d.status === 'sold',
            buyerId: d.buyerId ? String(d.buyerId) : undefined,
            createdAtMs: tsToMs(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'globalMarket');
    }
  );
}

export async function listFirebaseMarketItem(
  profile: FirebaseProfile,
  itemCategory: MarketItemCategory,
  itemId: string,
  qty: number,
  price: number
): Promise<
  | { ok: true; updatedFarm: { inventory: Partial<Record<ProductId, number>>; materials: Partial<Record<MaterialId, number>>; storedDecor: Partial<Record<PlaceableKind, number>> } }
  | { ok: false; error: string }
> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const id = makeClientId('mkt');
  const sellerUid = sanitizeDocId(profile.uid);
  const safeItem = sanitizeItemKey(itemId);
  if (itemCategory === 'decor' && isAccountBoundItem(safeItem)) {
    return { ok: false, error: 'ของตกแต่งล็อกเฉพาะบัญชี (MOMMANDAY) ไม่สามารถลงขายในตลาดได้' };
  }
  const safeQty = Math.max(1, Math.min(999, Math.round(qty)));
  const safePrice = Math.max(1, Math.min(10_000_000, Math.round(price)));

  try {
    const updatedFarm = await runTransaction(db, async (tx) => {
      const farmRef = doc(db, 'farms', sellerUid);
      const farmSnap = await tx.get(farmRef);
      if (!farmSnap.exists()) throw new Error('FARM_MISSING');
      const fd = farmSnap.data();

      const inventory = { ...((fd.inventory as Record<string, number>) || {}) };
      const materials = { ...((fd.materials as Record<string, number>) || {}) };
      const storedDecor = { ...((fd.storedDecor as Record<string, number>) || {}) };

      if (itemCategory === 'product') {
        if ((Number(inventory[safeItem]) || 0) < safeQty) throw new Error('NOT_ENOUGH');
        inventory[safeItem] = (Number(inventory[safeItem]) || 0) - safeQty;
      } else if (itemCategory === 'material') {
        if ((Number(materials[safeItem]) || 0) < safeQty) throw new Error('NOT_ENOUGH');
        materials[safeItem] = (Number(materials[safeItem]) || 0) - safeQty;
      } else {
        if ((Number(storedDecor[safeItem]) || 0) < safeQty) throw new Error('NOT_ENOUGH');
        storedDecor[safeItem] = (Number(storedDecor[safeItem]) || 0) - safeQty;
      }

      tx.update(farmRef, {
        inventory,
        materials,
        storedDecor,
        updatedAt: serverTimestamp(),
      });
      tx.set(doc(db, 'globalMarket', id), {
        id,
        sellerId: sellerUid,
        sellerName: clampStr(profile.displayName, 40, 'ชาวสวน'),
        sellerUsername: profile.username,
        itemCategory,
        itemId: safeItem,
        productId: safeItem,
        qty: safeQty,
        price: safePrice,
        status: 'active',
        buyerId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return { inventory, materials, storedDecor };
    });

    return {
      ok: true,
      updatedFarm: {
        inventory: updatedFarm.inventory as Partial<Record<ProductId, number>>,
        materials: updatedFarm.materials as Partial<Record<MaterialId, number>>,
        storedDecor: updatedFarm.storedDecor as Partial<Record<PlaceableKind, number>>,
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_ENOUGH') {
      return { ok: false, error: 'จำนวนของในเซฟคลาวด์ไม่พอ (ระบบจะซิงค์ให้อัตโนมัติ ลองกดอีกครั้ง)' };
    }
    return { ok: false, error: 'ลงขายในตลาดโลกไม่สำเร็จ' };
  }
}

export async function buyFirebaseMarketItem(
  buyerProfile: FirebaseProfile,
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
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const id = sanitizeDocId(listingId);
  const buyerUid = sanitizeDocId(buyerProfile.uid);

  try {
    const updatedFarm = await runTransaction(db, async (tx) => {
      const mktRef = doc(db, 'globalMarket', id);
      const farmRef = doc(db, 'farms', buyerUid);
      const payoutRef = doc(db, 'marketPayouts', id);

      const [mktSnap, farmSnap] = await Promise.all([tx.get(mktRef), tx.get(farmRef)]);
      if (!mktSnap.exists()) throw new Error('NOT_FOUND');
      const m = mktSnap.data();
      if (m.status !== 'active') throw new Error('ALREADY_SOLD');
      if (String(m.sellerId) === buyerUid) throw new Error('OWN_LISTING');
      if (!farmSnap.exists()) throw new Error('FARM_MISSING');

      const price = Math.max(1, Math.round(Number(m.price) || 1));
      const qty = Math.max(1, Math.round(Number(m.qty) || 1));
      const itemCategory: MarketItemCategory =
        m.itemCategory === 'material' || m.itemCategory === 'decor' ? m.itemCategory : 'product';
      const itemId = sanitizeItemKey(String(m.itemId || m.productId || 'wheat'));

      const fd = farmSnap.data();
      const curCoins = Math.max(0, Math.round(Number(fd.coins) || 0));
      if (curCoins < price) throw new Error('NOT_ENOUGH_COINS');

      const inventory = { ...((fd.inventory as Record<string, number>) || {}) };
      const materials = { ...((fd.materials as Record<string, number>) || {}) };
      const storedDecor = { ...((fd.storedDecor as Record<string, number>) || {}) };

      if (itemCategory === 'product') {
        inventory[itemId] = (Number(inventory[itemId]) || 0) + qty;
      } else if (itemCategory === 'material') {
        materials[itemId] = (Number(materials[itemId]) || 0) + qty;
      } else {
        storedDecor[itemId] = (Number(storedDecor[itemId]) || 0) + qty;
      }
      const nextCoins = curCoins - price;

      tx.update(mktRef, {
        status: 'sold',
        buyerId: buyerUid,
        updatedAt: serverTimestamp(),
      });
      tx.update(farmRef, {
        coins: nextCoins,
        inventory,
        materials,
        storedDecor,
        updatedAt: serverTimestamp(),
      });
      tx.set(payoutRef, {
        listingId: id,
        sellerId: String(m.sellerId),
        buyerId: buyerUid,
        buyerName: clampStr(buyerProfile.displayName, 40, 'ชาวสวน'),
        itemCategory,
        itemId,
        qty,
        amount: price,
        claimed: false,
        createdAt: serverTimestamp(),
      });

      return { coins: nextCoins, inventory, materials, storedDecor };
    });

    return {
      ok: true,
      updatedFarm: {
        coins: updatedFarm.coins,
        inventory: updatedFarm.inventory as Partial<Record<ProductId, number>>,
        materials: updatedFarm.materials as Partial<Record<MaterialId, number>>,
        storedDecor: updatedFarm.storedDecor as Partial<Record<PlaceableKind, number>>,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === 'ALREADY_SOLD') return { ok: false, error: 'มีผู้เล่นอื่นซื้อสินค้านี้ไปแล้ว' };
    if (msg === 'NOT_ENOUGH_COINS') return { ok: false, error: 'เหรียญไม่พอซื้อสินค้านี้' };
    if (msg === 'OWN_LISTING') return { ok: false, error: 'ไม่สามารถซื้อสินค้าของตัวเองได้' };
    return { ok: false, error: 'ซื้อสินค้าไม่สำเร็จ กรุณาลองใหม่' };
  }
}

export async function cancelFirebaseMarketItem(
  sellerUid: string,
  listingId: string
): Promise<
  | { ok: true; updatedFarm: { inventory: Partial<Record<ProductId, number>>; materials: Partial<Record<MaterialId, number>>; storedDecor: Partial<Record<PlaceableKind, number>> } }
  | { ok: false; error: string }
> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const id = sanitizeDocId(listingId);
  const cleanUid = sanitizeDocId(sellerUid);
  try {
    const updatedFarm = await runTransaction(db, async (tx) => {
      const mktRef = doc(db, 'globalMarket', id);
      const farmRef = doc(db, 'farms', cleanUid);
      const [mktSnap, farmSnap] = await Promise.all([tx.get(mktRef), tx.get(farmRef)]);
      if (!mktSnap.exists() || !farmSnap.exists()) throw new Error('NOT_FOUND');
      const m = mktSnap.data();
      if (m.status !== 'active') throw new Error('CLOSED');
      if (String(m.sellerId) !== cleanUid) throw new Error('NOT_OWNER');

      const qty = Math.max(1, Math.round(Number(m.qty) || 1));
      const itemCategory: MarketItemCategory =
        m.itemCategory === 'material' || m.itemCategory === 'decor' ? m.itemCategory : 'product';
      const itemId = sanitizeItemKey(String(m.itemId || m.productId || 'wheat'));

      const fd = farmSnap.data();
      const inventory = { ...((fd.inventory as Record<string, number>) || {}) };
      const materials = { ...((fd.materials as Record<string, number>) || {}) };
      const storedDecor = { ...((fd.storedDecor as Record<string, number>) || {}) };

      if (itemCategory === 'product') {
        inventory[itemId] = (Number(inventory[itemId]) || 0) + qty;
      } else if (itemCategory === 'material') {
        materials[itemId] = (Number(materials[itemId]) || 0) + qty;
      } else {
        storedDecor[itemId] = (Number(storedDecor[itemId]) || 0) + qty;
      }

      tx.update(mktRef, { status: 'cancelled', updatedAt: serverTimestamp() });
      tx.update(farmRef, { inventory, materials, storedDecor, updatedAt: serverTimestamp() });
      return { inventory, materials, storedDecor };
    });
    return {
      ok: true,
      updatedFarm: {
        inventory: updatedFarm.inventory as Partial<Record<ProductId, number>>,
        materials: updatedFarm.materials as Partial<Record<MaterialId, number>>,
        storedDecor: updatedFarm.storedDecor as Partial<Record<PlaceableKind, number>>,
      },
    };
  } catch {
    return { ok: false, error: 'ยกเลิกการขายไม่สำเร็จ' };
  }
}

export async function deleteFirebaseMarketItem(listingId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const id = sanitizeDocId(listingId);
  try {
    await deleteDoc(doc(db, 'globalMarket', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `globalMarket/${id}`);
  }
}

export function subscribeFirebaseMarketPayouts(
  sellerUid: string,
  onChange: (payouts: MarketPayoutDoc[]) => void
): () => void {
  if (!isFirebaseConfigured || !db || !sellerUid) return () => {};
  const cleanId = sanitizeDocId(sellerUid);
  const q = query(
    collection(db, 'marketPayouts'),
    where('sellerId', '==', cleanId),
    where('claimed', '==', false),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: MarketPayoutDoc[] = snap.docs.map((ds) => {
        const d = ds.data();
        return {
          listingId: String(d.listingId || ds.id),
          sellerId: String(d.sellerId || ''),
          buyerId: String(d.buyerId || ''),
          buyerName: String(d.buyerName || 'ชาวสวน'),
          itemCategory:
            d.itemCategory === 'material' || d.itemCategory === 'decor' ? d.itemCategory : 'product',
          itemId: String(d.itemId || 'wheat'),
          qty: Number(d.qty) || 1,
          amount: Number(d.amount) || 0,
          claimed: Boolean(d.claimed),
          createdAtMs: tsToMs(d.createdAt),
        };
      });
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'marketPayouts');
    }
  );
}

export async function claimFirebaseMarketPayout(
  sellerUid: string,
  listingId: string
): Promise<{ ok: true; amount: number; nextCoins: number } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const cleanUid = sanitizeDocId(sellerUid);
  const cleanId = sanitizeDocId(listingId);
  try {
    const res = await runTransaction(db, async (tx) => {
      const pRef = doc(db, 'marketPayouts', cleanId);
      const fRef = doc(db, 'farms', cleanUid);
      const [pSnap, fSnap] = await Promise.all([tx.get(pRef), tx.get(fRef)]);
      if (!pSnap.exists() || !fSnap.exists()) throw new Error('NOT_FOUND');
      const p = pSnap.data();
      if (String(p.sellerId) !== cleanUid) throw new Error('NOT_OWNER');
      if (p.claimed) throw new Error('ALREADY_CLAIMED');

      const amount = Math.max(0, Math.round(Number(p.amount) || 0));
      const curCoins = Math.max(0, Math.round(Number(fSnap.data().coins) || 0));
      const nextCoins = curCoins + amount;

      tx.update(pRef, { claimed: true, claimedAt: serverTimestamp() });
      tx.update(fRef, { coins: nextCoins, updatedAt: serverTimestamp() });
      return { amount, nextCoins };
    });
    return { ok: true, ...res };
  } catch {
    return { ok: false, error: 'รับรายได้จากตลาดโลกไม่สำเร็จ' };
  }
}

// ---------- Live Leaderboard ----------

function mapLeaderboardSnap(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>,
  onlineIds: Set<string>
): LeaderboardData {
  const entries: LeaderboardEntry[] = docs.map((ds) => {
    const d = ds.data();
    const uid = String(d.uid || ds.id);
    return {
      userId: uid,
      username: String(d.username || 'player'),
      displayName: String(d.displayName || 'ชาวสวน'),
      farmName: String(d.farmName || 'ฟาร์มสุขใจ'),
      friendCode: String(d.friendCode || ''),
      isNpc: false,
      level: Number(d.level) || 1,
      coins: Number(d.coins) || 0,
      ordersCompleted: Number(d.ordersCompleted) || 0,
      harvests: Number(d.harvests) || 0,
      likesCount: Number(d.likesCount) || 0,
      online: onlineIds.has(uid),
    };
  });
  return {
    byLevel: [...entries].sort((a, b) => b.level - a.level || b.coins - a.coins),
    byCoins: [...entries].sort((a, b) => b.coins - a.coins),
    byOrders: [...entries].sort((a, b) => b.ordersCompleted - a.ordersCompleted),
    byLikes: [...entries].sort((a, b) => b.likesCount - a.likesCount),
  };
}

export async function fetchFirebaseLeaderboard(onlineIds: Set<string>): Promise<LeaderboardData> {
  if (!isFirebaseConfigured || !db) {
    return { byLevel: [], byCoins: [], byOrders: [], byLikes: [] };
  }
  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('level', '>=', 1),
      orderBy('level', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return mapLeaderboardSnap(snap.docs, onlineIds);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
  }
}

export function subscribeFirebaseLeaderboard(
  onlineIds: Set<string>,
  onChange: (data: LeaderboardData) => void
): () => void {
  if (!isFirebaseConfigured || !db) return () => {};
  const q = query(
    collection(db, 'publicProfiles'),
    where('level', '>=', 1),
    orderBy('level', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      onChange(mapLeaderboardSnap(snap.docs, onlineIds));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
    }
  );
}

// ---------- Live Announcements & Admin Audit Logs ----------

export function subscribeFirebaseAnnouncement(
  onChange: (announcement: ServerAnnouncement | null) => void
): () => void {
  if (!isFirebaseConfigured || !db) return () => {};
  return onSnapshot(
    doc(db, 'announcements', 'current'),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const d = snap.data();
      if (!d.active || !d.message) {
        onChange(null);
        return;
      }
      onChange({
        id: String(d.id || 'current'),
        message: String(d.message),
        byName: String(d.byName || 'Admin'),
        tone: d.tone === 'info' || d.tone === 'warn' ? d.tone : 'gold',
        createdAtMs: tsToMs(d.updatedAt || d.createdAt),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'announcements/current');
    }
  );
}

export async function publishFirebaseAnnouncement(
  profile: FirebaseProfile,
  message: string,
  tone: 'info' | 'gold' | 'warn',
  active: boolean
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const ref = doc(db, 'announcements', 'current');
  try {
    const snap = await getDoc(ref);
    const cleanMsg = clampStr(message, 240, '');
    if (snap.exists()) {
      await updateDoc(ref, {
        message: cleanMsg,
        byName: clampStr(profile.displayName, 40, 'Admin'),
        tone,
        active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: 'current',
        message: cleanMsg,
        byName: clampStr(profile.displayName, 40, 'Admin'),
        tone,
        active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logFirebaseAdminAction(
      profile,
      active ? 'announcement_publish' : 'announcement_clear',
      cleanMsg || 'cleared announcement'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'announcements/current');
  }
}

export async function logFirebaseAdminAction(
  profile: FirebaseProfile,
  action: string,
  detail: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const id = makeClientId('audit');
  try {
    await setDoc(doc(db, 'adminAuditLogs', id), {
      id,
      actorUid: sanitizeDocId(profile.uid),
      actorEmail: clampStr(profile.email, 200, 'admin'),
      action: clampStr(action, 64, 'action'),
      detail: clampStr(detail, 240, ''),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `adminAuditLogs/${id}`);
  }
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
  const a = sanitizeDocId(uidA);
  const b = sanitizeDocId(uidB);
  const sorted: [string, string] = a < b ? [a, b] : [b, a];
  return { pairId: `${sorted[0]}_${sorted[1]}`, members: sorted };
}

export function subscribeFirebaseFriends(
  uid: string,
  onChange: (links: FirebaseFriendLink[]) => void
): () => void {
  if (!isFirebaseConfigured || !db || !uid) return () => {};
  const cleanId = sanitizeDocId(uid);
  const q = query(
    collection(db, 'friendRequests'),
    where('members', 'array-contains', cleanId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FirebaseFriendLink[] = snap.docs
        .map((ds) => {
          const d = ds.data();
          const rawMembers = Array.isArray(d.members) ? d.members : [String(d.fromUid || ''), String(d.toUid || '')];
          const sortedMembers: [string, string] =
            String(rawMembers[0] || '') < String(rawMembers[1] || '')
              ? [String(rawMembers[0] || ''), String(rawMembers[1] || '')]
              : [String(rawMembers[1] || ''), String(rawMembers[0] || '')];
          return {
            pairId: String(d.id || ds.id),
            members: sortedMembers,
            fromUid: String(d.fromUid || ''),
            fromUsername: String(d.fromUsername || 'player'),
            fromName: String(d.fromName || 'ชาวสวน'),
            fromFarmName: String(d.fromFarmName || 'ฟาร์มสุขใจ'),
            fromCode: String(d.fromCode || ''),
            fromLevel: Number(d.fromLevel) || 1,
            toUid: String(d.toUid || ''),
            toUsername: String(d.toUsername || 'player'),
            toName: String(d.toName || 'ชาวสวน'),
            toFarmName: String(d.toFarmName || 'ฟาร์มสุขใจ'),
            toCode: String(d.toCode || ''),
            toLevel: Number(d.toLevel) || 1,
            status: d.status === 'accepted' ? ('accepted' as const) : ('pending' as const),
            createdAtMs: tsToMs(d.createdAt),
            updatedAtMs: tsToMs(d.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'friendRequests');
    }
  );
}

export function subscribeFirebaseBlocked(
  uid: string,
  onChange: (blocked: FirebaseBlockedUser[]) => void
): () => void {
  if (!isFirebaseConfigured || !db || !uid) return () => {};
  const cleanId = sanitizeDocId(uid);
  const q = query(collection(db, 'users', cleanId, 'blocked'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: FirebaseBlockedUser[] = snap.docs
        .map((ds) => {
          const d = ds.data();
          return {
            uid: String(d.uid || ds.id),
            username: String(d.username || 'player'),
            displayName: String(d.displayName || 'ชาวสวน'),
            farmName: String(d.farmName || 'ฟาร์มสุขใจ'),
            friendCode: String(d.friendCode || ''),
            createdAtMs: tsToMs(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${cleanId}/blocked`);
    }
  );
}

export async function searchFirebasePlayers(
  rawQuery: string,
  myUid: string,
  onlineIds: Set<string>,
  blockedIds: Set<string>
): Promise<FirebasePlayerCard[]> {
  if (!isFirebaseConfigured || !db) return [];
  const trimmed = String(rawQuery || '').trim();
  const cleanLower = trimmed.replace(/^@/, '').toLowerCase();
  const byUid = new Map<string, FirebasePlayerCard>();

  const ingest = (uidRaw: string, d: Record<string, unknown>) => {
    const uid = sanitizeDocId(uidRaw);
    if (!uid || uid === myUid || blockedIds.has(uid)) return;
    byUid.set(uid, {
      uid,
      username: sanitizeUsername(String(d.username || 'player'), uid),
      displayName: clampStr(String(d.displayName || 'ชาวสวน'), 40, 'ชาวสวน'),
      farmName: clampStr(String(d.farmName || 'ฟาร์มสุขใจ'), 50, 'ฟาร์มสุขใจ'),
      friendCode: sanitizeFriendCode(String(d.friendCode || `SV-${uid.slice(0, 5)}`), uid),
      level: Math.max(1, Number(d.level) || 1),
      likesCount: Math.max(0, Number(d.likesCount) || 0),
      ordersCompleted: Math.max(0, Number(d.ordersCompleted) || 0),
      online: onlineIds.has(uid),
    });
  };

  // Exact username lookup via /usernames/{username} so any player is searchable even past top-40
  if (isValidUsername(cleanLower)) {
    try {
      const uSnap = await getDoc(doc(db, 'usernames', cleanLower));
      if (uSnap.exists()) {
        const targetUid = sanitizeDocId(String(uSnap.data().uid || ''));
        if (targetUid && targetUid !== myUid && !blockedIds.has(targetUid)) {
          const pSnap = await getDoc(doc(db, 'publicProfiles', targetUid));
          if (pSnap.exists()) {
            ingest(targetUid, pSnap.data() as Record<string, unknown>);
          }
        }
      }
    } catch {
      // ignore exact lookup miss
    }
  }

  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('level', '>=', 1),
      orderBy('level', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    for (const ds of snap.docs) {
      ingest(ds.id, ds.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
  }

  const all = Array.from(byUid.values());
  const filtered = !cleanLower
    ? all
    : all.filter(
        (p) =>
          p.username.toLowerCase().includes(cleanLower) ||
          p.displayName.toLowerCase().includes(cleanLower) ||
          p.farmName.toLowerCase().includes(cleanLower) ||
          p.friendCode.toLowerCase().includes(cleanLower)
      );

  return filtered.sort((a, b) => Number(b.online) - Number(a.online) || b.level - a.level);
}

export async function sendFirebaseFriendRequest(
  fromProfile: FirebaseProfile,
  myLevel: number,
  target: { uid: string; username: string; displayName: string; farmName: string; friendCode: string; level: number },
  currentCounts: { friends: number; outgoing: number }
): Promise<{ ok: true; autoAccepted?: boolean } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const fromUid = sanitizeDocId(fromProfile.uid);
  const toUid = sanitizeDocId(target.uid);
  if (!fromUid || !toUid || fromUid === toUid) {
    return { ok: false, error: 'ไม่สามารถเพิ่มตัวเองเป็นเพื่อนได้' };
  }
  if (currentCounts.friends >= MAX_FIREBASE_FRIENDS) {
    return { ok: false, error: `รายชื่อเพื่อนเต็มแล้ว (${MAX_FIREBASE_FRIENDS}/${MAX_FIREBASE_FRIENDS})` };
  }
  if (currentCounts.outgoing >= MAX_FIREBASE_OUTGOING) {
    return { ok: false, error: `ส่งคำขอค้างได้สูงสุด ${MAX_FIREBASE_OUTGOING} คำขอ กรุณายกเลิกหรือรอตอบรับ` };
  }

  const { pairId, members } = makeFriendPairId(fromUid, toUid);
  const ref = doc(db, 'friendRequests', pairId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const ed = existingSnap.data();
      if (ed.status === 'accepted') {
        return { ok: false, error: 'ผู้เล่นนี้เป็นเพื่อนกับคุณอยู่แล้ว' };
      }
      if (String(ed.toUid) === fromUid) {
        await updateDoc(ref, {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });
        return { ok: true, autoAccepted: true };
      }
      return { ok: false, error: 'คุณส่งคำขอเป็นเพื่อนไปแล้ว รออีกฝ่ายตอบรับ' };
    }

    await setDoc(ref, {
      id: pairId,
      members,
      fromUid,
      fromUsername: sanitizeUsername(fromProfile.username, fromUid),
      fromName: clampStr(fromProfile.displayName, 40, 'ชาวสวน'),
      fromFarmName: clampStr(fromProfile.farmName, 50, 'ฟาร์มสุขใจ'),
      fromCode: sanitizeFriendCode(fromProfile.friendCode, fromUid),
      fromLevel: Math.max(1, Math.min(500, Math.round(myLevel || fromProfile.level || 1))),
      toUid,
      toUsername: sanitizeUsername(target.username, toUid),
      toName: clampStr(target.displayName, 40, 'ชาวสวน'),
      toFarmName: clampStr(target.farmName, 50, 'ฟาร์มสุขใจ'),
      toCode: sanitizeFriendCode(target.friendCode, toUid),
      toLevel: Math.max(1, Math.min(500, Math.round(target.level || 1))),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    console.error('sendFirebaseFriendRequest failed:', err);
    return { ok: false, error: 'ส่งคำขอเป็นเพื่อนไม่สำเร็จ กรุณาลองใหม่' };
  }
}

export async function respondFirebaseFriendRequest(
  pairId: string,
  action: 'accept' | 'decline',
  currentFriendCount: number
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const cleanId = sanitizeDocId(pairId);
  try {
    if (action === 'accept') {
      if (currentFriendCount >= MAX_FIREBASE_FRIENDS) {
        return { ok: false, error: `รายชื่อเพื่อนเต็มแล้ว (${MAX_FIREBASE_FRIENDS}/${MAX_FIREBASE_FRIENDS})` };
      }
      await updateDoc(doc(db, 'friendRequests', cleanId), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'friendRequests', cleanId));
    }
    return { ok: true };
  } catch {
    return { ok: false, error: action === 'accept' ? 'ยอมรับคำขอไม่สำเร็จ' : 'ปฏิเสธคำขอไม่สำเร็จ' };
  }
}

export async function removeFirebaseFriendLink(pairId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const cleanId = sanitizeDocId(pairId);
  try {
    await deleteDoc(doc(db, 'friendRequests', cleanId));
    return { ok: true };
  } catch {
    return { ok: false, error: 'ไม่สามารถลบหรือยกเลิกได้' };
  }
}

export async function blockFirebaseUser(
  myUid: string,
  target: { uid: string; username: string; displayName: string; farmName: string; friendCode: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const cleanMy = sanitizeDocId(myUid);
  const cleanTarget = sanitizeDocId(target.uid);
  if (!cleanMy || !cleanTarget || cleanMy === cleanTarget) {
    return { ok: false, error: 'ไม่สามารถบล็อกบัญชีตัวเองได้' };
  }
  const { pairId } = makeFriendPairId(cleanMy, cleanTarget);
  try {
    await setDoc(doc(db, 'users', cleanMy, 'blocked', cleanTarget), {
      uid: cleanTarget,
      username: sanitizeUsername(target.username, cleanTarget),
      displayName: clampStr(target.displayName, 40, 'ชาวสวน'),
      farmName: clampStr(target.farmName, 50, 'ฟาร์มสุขใจ'),
      friendCode: sanitizeFriendCode(target.friendCode, cleanTarget),
      createdAt: serverTimestamp(),
    });
    // Also remove any existing friendship or pending request between the two players
    try {
      await deleteDoc(doc(db, 'friendRequests', pairId));
    } catch {
      // ignore if none existed
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'ไม่สามารถบล็อกผู้เล่นนี้ได้' };
  }
}

export async function unblockFirebaseUser(
  myUid: string,
  blockedUid: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const cleanMy = sanitizeDocId(myUid);
  const cleanTarget = sanitizeDocId(blockedUid);
  try {
    await deleteDoc(doc(db, 'users', cleanMy, 'blocked', cleanTarget));
    return { ok: true };
  } catch {
    return { ok: false, error: 'ปลดบล็อกไม่สำเร็จ' };
  }
}

export async function postFirebaseGuestbookEntry(
  targetUid: string,
  profile: FirebaseProfile,
  sticker: string,
  rawMessage: string
): Promise<{ ok: true; guestbook: GuestbookEntry[] } | { ok: false; error: string }> {
  if (!isFirebaseConfigured || !db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  const cleanTarget = sanitizeDocId(targetUid);
  const cleanSticker = String(sticker || 'heart').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24) || 'heart';
  const message = clampStr(rawMessage, 120, '');
  if (!message) return { ok: false, error: 'กรุณาพิมพ์ข้อความทักทาย' };

  const entryId = makeClientId('gb');
  try {
    await setDoc(doc(db, 'publicFarms', cleanTarget, 'guestbook', entryId), {
      id: entryId,
      targetUid: cleanTarget,
      fromUserId: sanitizeDocId(profile.uid),
      fromUsername: sanitizeUsername(profile.username, profile.uid),
      fromName: clampStr(profile.displayName, 40, 'ชาวสวน'),
      sticker: cleanSticker,
      message,
      createdAt: serverTimestamp(),
    });
    const gbSnap = await getDocs(
      query(
        collection(db, 'publicFarms', cleanTarget, 'guestbook'),
        where('createdAt', '>=', Timestamp.fromMillis(0)),
        orderBy('createdAt', 'desc'),
        limit(30)
      )
    );
    const guestbook: GuestbookEntry[] = gbSnap.docs.map((gs) => {
      const gd = gs.data();
      return {
        id: String(gd.id || gs.id),
        fromUserId: String(gd.fromUserId || ''),
        fromName: String(gd.fromName || 'ชาวสวน'),
        sticker: String(gd.sticker || 'heart'),
        message: String(gd.message || ''),
        createdAtMs: tsToMs(gd.createdAt),
      };
    });
    return { ok: true, guestbook };
  } catch {
    return { ok: false, error: 'ฝากข้อความในสมุดเยี่ยมไม่สำเร็จ' };
  }
}

