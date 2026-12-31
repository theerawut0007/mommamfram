import type { PhoneContact } from '../game/phoneSocial';

export const NPC_LUNG_ID = 'npc_lung_mommaem';
export const LUNG_PHONE_NUMBER = '099-000-0001';
export const LUNG_SHORT_DIAL = '1001';

export type CallDirection = 'incoming' | 'outgoing';
export type CallOutcome = 'answered' | 'missed' | 'declined' | 'unavailable';

export interface CallLogEntry {
  id: string;
  peerId: string;
  peerName: string;
  peerAvatar: string;
  peerPhone: string;
  direction: CallDirection;
  outcome: CallOutcome;
  durationSec: number;
  createdAtMs: number;
  isAi?: boolean;
}

export type DmDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read';

export interface DirectMessageItem {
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
  status: DmDeliveryStatus;
  isRead: boolean;
}

export const CALL_HISTORY_STORAGE_KEY = 'sunnyvale_call_history_v2';
export const LUNG_AI_CHAT_STORAGE_KEY = 'sunnyvale_lung_ai_chat_v1';
const MAX_CALL_HISTORY = 60;

/**
 * Legacy fake/demo contact IDs that must be completely purged from contacts, chats, and feed.
 */
export const REMOVED_DEMO_IDS = new Set<string>([
  'npc_maya',
  'npc_tom',
  'npc_somchai',
  'friend_fah',
  'friend_boss',
  'npc_neighbor_sunny',
  'npc_neighbor_sakura',
]);

export function isRemovedDemoId(id: string | undefined | null): boolean {
  if (!id) return false;
  return REMOVED_DEMO_IDS.has(String(id).trim());
}

/**
 * Deterministic 10-digit Thai-style mobile game phone number derived from userId.
 * Uncle Mhom-Maem always keeps his universal hotline 099-000-0001.
 */
export function derivePhoneNumber(userId: string): string {
  const clean = String(userId || '').trim();
  if (!clean) return '090-000-0000';
  if (clean === NPC_LUNG_ID) return LUNG_PHONE_NUMBER;
  // FNV-1a 32-bit hash for stable, well-distributed digits across server & client
  let h = 2166136261 >>> 0;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Prefix 091-098 (reserve 099 for universal NPC / system hotlines)
  const prefix = 91 + (h % 8);
  const partA = (Math.floor(h / 8) % 900) + 100; // 100..999
  let h2 = 5381 >>> 0;
  for (let i = clean.length - 1; i >= 0; i--) {
    h2 = (Math.imul(h2, 33) ^ clean.charCodeAt(i)) >>> 0;
  }
  const partB = (h2 % 9000) + 1000; // 1000..9999
  return `0${prefix}-${partA}-${partB}`;
}

export function normalizeDialDigits(raw: string): string {
  return String(raw || '').replace(/[^0-9*#]/g, '').slice(0, 16);
}

export function formatDialDisplay(raw: string): string {
  const digits = normalizeDialDigits(raw);
  if (digits.includes('*') || digits.includes('#')) return digits;
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  if (digits.length <= 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return digits;
}

export function isLungDialNumber(raw: string): boolean {
  const d = normalizeDialDigits(raw);
  return d === '0990000001' || d === '1001' || d === '100' || d === '990000001';
}

export function buildLungContact(lang: 'th' | 'en' = 'th', level = 45): PhoneContact {
  return {
    id: NPC_LUNG_ID,
    name: lang === 'en' ? 'Uncle Mhom-Maem' : 'ลุงมอมแมม',
    role:
      lang === 'en'
        ? `Universal AI Farmer · LV.${Math.max(1, level)}`
        : `บัญชี AI สากล · LV.${Math.max(1, level)}`,
    avatar: '🤠',
    kind: 'npc',
    online: true,
    frameColor: '#d97706',
    phoneNumber: LUNG_PHONE_NUMBER,
    isAi: true,
  };
}

export function findContactByDial(
  rawDial: string,
  contacts: PhoneContact[]
): PhoneContact | null {
  const digits = normalizeDialDigits(rawDial);
  if (!digits) return null;
  if (isLungDialNumber(digits)) {
    return contacts.find((c) => c.id === NPC_LUNG_ID) || buildLungContact('th');
  }
  // Exact phone match first
  const exact = contacts.find(
    (c) => normalizeDialDigits(c.phoneNumber || derivePhoneNumber(c.id)) === digits
  );
  if (exact) return exact;
  // Suffix match (>= 4 digits) for convenient short dialing
  if (digits.length >= 4) {
    const suffixMatches = contacts.filter((c) =>
      normalizeDialDigits(c.phoneNumber || derivePhoneNumber(c.id)).endsWith(digits)
    );
    if (suffixMatches.length === 1) return suffixMatches[0];
  }
  return null;
}

export function makeConversationId(userA: string, userB: string): string {
  return [String(userA || '').trim(), String(userB || '').trim()].sort().join('_');
}

/**
 * Friendly universal AI replies for Uncle Mhom-Maem (Hay Day Greg-style helper).
 */
export function getLungAiReply(
  userText: string,
  lang: 'th' | 'en' = 'th',
  opts?: { inviteType?: 'visit_farm' | 'buy_stand'; level?: number }
): string {
  const lower = String(userText || '').toLowerCase();

  if (opts?.inviteType === 'buy_stand') {
    return lang === 'en'
      ? 'Nice! I will swing by your roadside stand when I can. Keep your crates stocked! 🛒🤠'
      : 'ได้เลยหลาน! เดี๋ยวลุงแวะไปส่องแผงขายริมทางให้นะ วางของสดๆ ไว้ได้เลย 🛒🤠';
  }
  if (opts?.inviteType === 'visit_farm') {
    return lang === 'en'
      ? 'Thanks for the invite! My farm at 099-000-0001 is always open for a visit and daily goods. 🏡✨'
      : 'ขอบใจมากหลาน! ฟาร์มลุง (099-000-0001) เปิดต้อนรับเสมอ แวะมาซื้อของราคาดีได้ทุกวันนะ 🏡✨';
  }

  if (/สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|hello|hi\b|hey\b/.test(lower)) {
    return lang === 'en'
      ? 'Howdy, neighbor! Uncle Mhom-Maem here (AI). Ask me about crops, animals, market tips, or dial 1001 anytime!'
      : 'สวัสดีหลานเอ๊ย! ลุงมอมแมมเองจ้า (บัญชี AI สากล) มีเรื่องปลูกผัก เลี้ยงสัตว์ หรือแผงขายของ ถามลุงหรือโทร 1001 มาคุยได้ตลอดเลยนะ!';
  }
  if (/ซื้อ|ขาย|แผง|ตลาด|ราคา|เหรียญ|รวย|sell|buy|market|stand|coin|price/.test(lower)) {
    return lang === 'en'
      ? 'Tip from Uncle: Wheat and corn sell fast when priced fair, and bakery items earn great profit! Don’t forget to check my roadside stand too.'
      : 'เคล็ดลับจากลุง: ข้าวสาลีกับข้าวโพดออกไว ส่วนขนมปัง ชีส และของแปรรูปกำไรดีมาก แวะดูแผงลุงได้นะ มีของเปลี่ยนใหม่เรื่อยๆ จ้า 🪙';
  }
  if (/ฝน|อากาศ|หิมะ|ร้อน|ฤดู|weather|rain|snow|season/.test(lower)) {
    return lang === 'en'
      ? 'When it rains, crops stay happy and you even get a shot at bonus drops. Watch the weather icon at the top of your phone!'
      : 'ช่วงฝนตกหรือฤดูเปลี่ยน ผักจะสดชื่นแถมลุ้นไอเทมโบนัสได้ด้วยนะ ดูสภาพอากาศบนมุมจอมือถือได้เลย 🌦️';
  }
  if (/โรงนา|ยุ้งฉาง|เต็ม|อัปเกรด|barn|silo|full|upgrade|space/.test(lower)) {
    return lang === 'en'
      ? 'Running out of barn or silo space? Craft processed goods to condense items, or sell extra crops at your roadside stand while collecting upgrade tools!'
      : 'โรงนาหรือยุ้งฉางเต็ม ลองแปรรูปของในเครื่องจักร หรือระบายของลงแผงริมทางดูนะ เก็บสกรู ตะปู และไม้กระดานไว้ขยายคลังเรื่อยๆ 🏚️';
  }
  if (/โทร|สาย|เบอร์|คุย|call|phone|dial|number/.test(lower)) {
    return lang === 'en'
      ? 'My universal number is 099-000-0001 (or short dial 1001). You can also dial any real player’s number from the Keypad tab!'
      : 'เบอร์ลุงคือ 099-000-0001 (กดสั้นๆ 1001 ก็ติดเลย) ส่วนถ้าจะโทรคุยเสียงจริงกับเพื่อน กดเบอร์ผู้เล่นในแท็บแป้นกดได้เลยนะ 📞';
  }
  if (/สัตว์|วัว|ไก่|หมู|แกะ|หมา|แมว|animal|cow|chicken|pig|sheep|pet/.test(lower)) {
    return lang === 'en'
      ? 'Keep your chickens, cows, and sheep fed regularly so you always have eggs, milk, and wool for orders. Pet your dog for a little extra EXP!'
      : 'อย่าลืมให้อาหารไก่ วัว แกะ สม่ำเสมอนะ จะได้มีไข่ นม ขนแกะ ส่งออเดอร์ไม่ขาด ลูบหัวน้องหมาในฟาร์มได้ EXP เพิ่มด้วยจ้า 🐮';
  }
  if (/ช่วย|แนะ|มือใหม่|เริ่ม|เลเวล|help|tip|guide|level|new/.test(lower)) {
    return lang === 'en'
      ? `At LV.${opts?.level || 1}, focus on truck orders and daily quests for quick EXP & Coins. Come visit Uncle’s farm anytime for supplies!`
      : `ตอนนี้หลานอยู่ LV.${opts?.level || 1} แนะนำเน้นส่งออเดอร์รถและทำเควสต์รายวัน จะได้ EXP กับเหรียญไวมาก แวะมาฟาร์มลุงช่วยอุดหนุนของได้นะ 🌾`;
  }

  return lang === 'en'
    ? 'Got it, neighbor! Happy farming out there. Whenever you need supplies or a quick chat, Uncle Mhom-Maem is right here at 099-000-0001! 🌻'
    : 'รับทราบเลยหลาน! ขอให้ปลูกผักโตไว ขายดิบขายดีนะ ถ้าอยากคุยหรือแวะหาของ ทักลุงมอมแมมได้ที่เบอร์ 099-000-0001 เสมอเลย 🌻';
}

export function getLungVoiceGreeting(lang: 'th' | 'en' = 'th'): string {
  return lang === 'en'
    ? 'Hello! This is Uncle Mhom-Maem speaking. Hope your farm is sunny today! You can keep me on hold while you tend your crops.'
    : 'ฮัลโหล สวัสดีหลาน! ลุงมอมแมมรับสายแล้วจ้า วันนี้ฟาร์มเป็นยังไงบ้าง จะพับสายไปเก็บผักก่อนก็กดพักสายไว้ได้เลยนะ';
}

function callHistoryKey(userId: string): string {
  return `${CALL_HISTORY_STORAGE_KEY}_${String(userId || 'guest').trim()}`;
}

export function loadCallHistory(userId: string): CallLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(callHistoryKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CallLogEntry => {
        if (!item || typeof item !== 'object') return false;
        const c = item as CallLogEntry;
        return Boolean(c.id && c.peerId && !isRemovedDemoId(c.peerId));
      })
      .slice(0, MAX_CALL_HISTORY);
  } catch {
    return [];
  }
}

export function appendCallHistory(userId: string, entry: CallLogEntry): CallLogEntry[] {
  const prev = loadCallHistory(userId);
  const next = [entry, ...prev.filter((c) => c.id !== entry.id)].slice(0, MAX_CALL_HISTORY);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(callHistoryKey(userId), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function clearCallHistory(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(callHistoryKey(userId));
  } catch {
    // ignore storage errors
  }
}

export function loadLungChatMessages(userId: string): DirectMessageItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${LUNG_AI_CHAT_STORAGE_KEY}_${String(userId || 'guest').trim()}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is DirectMessageItem =>
          Boolean(m) && typeof m === 'object' && typeof (m as DirectMessageItem).id === 'string'
      )
      .slice(-120);
  } catch {
    return [];
  }
}

export function saveLungChatMessages(userId: string, messages: DirectMessageItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${LUNG_AI_CHAT_STORAGE_KEY}_${String(userId || 'guest').trim()}`,
      JSON.stringify(messages.slice(-120))
    );
  } catch {
    // ignore storage errors
  }
}

const SERVER_DM_CACHE_STORAGE_KEY = 'sunnyvale_server_dm_cache_v1';

export function loadCachedServerDms(userId: string): Record<string, DirectMessageItem[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${SERVER_DM_CACHE_STORAGE_KEY}_${String(userId || 'guest').trim()}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, DirectMessageItem[]> = {};
    for (const [peerId, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      out[peerId] = list
        .filter(
          (m): m is DirectMessageItem =>
            Boolean(m) && typeof m === 'object' && typeof (m as DirectMessageItem).id === 'string'
        )
        .slice(-100);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveCachedServerDms(
  userId: string,
  map: Record<string, DirectMessageItem[]>
): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed: Record<string, DirectMessageItem[]> = {};
    for (const [peerId, list] of Object.entries(map)) {
      if (Array.isArray(list) && list.length > 0) {
        trimmed[peerId] = list.slice(-100);
      }
    }
    window.localStorage.setItem(
      `${SERVER_DM_CACHE_STORAGE_KEY}_${String(userId || 'guest').trim()}`,
      JSON.stringify(trimmed)
    );
  } catch (err) {
    console.warn('[phoneSystem] Failed to cache server DMs:', err);
  }
}

export function formatClockHHMM(tsMs: number): string {
  const safeMs = Number.isFinite(tsMs) && tsMs > 0 ? tsMs : Date.now();
  const d = new Date(safeMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatMessageTimestamp(tsMs: number, isEn: boolean): string {
  const safeMs = Number.isFinite(tsMs) && tsMs > 0 ? tsMs : Date.now();
  const d = new Date(safeMs);
  const now = new Date();
  const hhmm = formatClockHHMM(safeMs);
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return hhmm;
  try {
    const datePart = d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
      month: 'short',
      day: 'numeric',
    });
    return `${datePart} ${hhmm}`;
  } catch {
    return `${d.getDate()}/${d.getMonth() + 1} ${hhmm}`;
  }
}
