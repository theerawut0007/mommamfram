import type { GlobalEconomyConfig } from './economyConfig';
import { scheduleNeonStorePush } from './neonBridge';

export const LIVE_EVENTS_STORAGE_KEY = 'farmGame_liveEvents_v1';
export const LIVE_EVENTS_UPDATED_EVENT = 'sunnyvale:live-events-updated';

export type LiveEventPreset =
  | 'double_exp'
  | 'double_growth'
  | 'double_mystery_box'
  | 'land_discount'
  | 'custom';

export interface LiveServerEvent {
  id: string;
  preset: LiveEventPreset;
  titleTh: string;
  titleEn: string;
  descriptionTh: string;
  descriptionEn: string;
  expMultiplier: number;
  growthSpeedMultiplier: number;
  mysteryBoxQuotaMultiplier: number;
  landDiscountPct: number; // 0..80
  startAtMs: number;
  endAtMs: number;
  active: boolean;
  createdAtMs: number;
}

export interface EventPresetTemplate {
  preset: LiveEventPreset;
  titleTh: string;
  titleEn: string;
  descriptionTh: string;
  descriptionEn: string;
  expMultiplier: number;
  growthSpeedMultiplier: number;
  mysteryBoxQuotaMultiplier: number;
  landDiscountPct: number;
}

export const EVENT_PRESETS: EventPresetTemplate[] = [
  {
    preset: 'double_exp',
    titleTh: 'อีเวนต์ EXP คูณ 2!',
    titleEn: '2x EXP Event!',
    descriptionTh: 'รับค่าประสบการณ์ ×2 จากทุกกิจกรรมในฟาร์ม',
    descriptionEn: 'Earn double EXP from all farming actions',
    expMultiplier: 2,
    growthSpeedMultiplier: 1,
    mysteryBoxQuotaMultiplier: 1,
    landDiscountPct: 0,
  },
  {
    preset: 'double_growth',
    titleTh: 'พืชโตไวคูณ 2!',
    titleEn: '2x Crop Growth Speed!',
    descriptionTh: 'พืชผักและผลผลิตโตไวขึ้น 2 เท่าทั้งเซิร์ฟเวอร์',
    descriptionEn: 'Crops, trees, and animals grow twice as fast',
    expMultiplier: 1,
    growthSpeedMultiplier: 2,
    mysteryBoxQuotaMultiplier: 1,
    landDiscountPct: 0,
  },
  {
    preset: 'double_mystery_box',
    titleTh: 'โควตากล่องแดงคูณ 2!',
    titleEn: 'Double Mystery Box Quota!',
    descriptionTh: 'เปิดกล่องเครื่องมือลึกลับสีแดงฟรีได้ 2 เท่าต่อวัน',
    descriptionEn: 'Open twice as many free Red Mystery Boxes daily',
    expMultiplier: 1,
    growthSpeedMultiplier: 1,
    mysteryBoxQuotaMultiplier: 2,
    landDiscountPct: 0,
  },
  {
    preset: 'land_discount',
    titleTh: 'ลดราคาขยายพื้นที่ 50%!',
    titleEn: 'Land Expansion Discount 50%!',
    descriptionTh: 'ลดจำนวนชิ้นส่วนและเพชรขยายพื้นที่ฟาร์มครึ่งราคา',
    descriptionEn: '50% off materials & Diamonds to unlock farm zones',
    expMultiplier: 1,
    growthSpeedMultiplier: 1,
    mysteryBoxQuotaMultiplier: 1,
    landDiscountPct: 50,
  },
];

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function emitEventsUpdated() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(LIVE_EVENTS_UPDATED_EVENT));
  } catch {
    // ignore dispatch errors
  }
}

export function loadLiveEvents(): LiveServerEvent[] {
  const storage = safeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(LIVE_EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is LiveServerEvent => Boolean(e) && typeof e === 'object' && typeof (e as LiveServerEvent).id === 'string')
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

export function saveLiveEvents(events: LiveServerEvent[]): void {
  const storage = safeStorage();
  if (!storage) return;
  const trimmed = events.slice(0, 40);
  try {
    storage.setItem(LIVE_EVENTS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
  emitEventsUpdated();
  scheduleNeonStorePush('liveEvents', trimmed);
}

export function createLiveEvent(input: {
  preset: LiveEventPreset;
  titleTh: string;
  titleEn: string;
  descriptionTh?: string;
  descriptionEn?: string;
  expMultiplier?: number;
  growthSpeedMultiplier?: number;
  mysteryBoxQuotaMultiplier?: number;
  landDiscountPct?: number;
  startAtMs?: number;
  endAtMs: number;
  active?: boolean;
}): LiveServerEvent {
  const now = Date.now();
  const ev: LiveServerEvent = {
    id: `ev_${now}_${Math.random().toString(36).slice(2, 6)}`,
    preset: input.preset,
    titleTh: input.titleTh.trim() || 'กิจกรรมพิเศษ',
    titleEn: input.titleEn.trim() || 'Special Event',
    descriptionTh: (input.descriptionTh || '').trim(),
    descriptionEn: (input.descriptionEn || '').trim(),
    expMultiplier: Math.max(1, Math.min(10, Number(input.expMultiplier ?? 1))),
    growthSpeedMultiplier: Math.max(1, Math.min(10, Number(input.growthSpeedMultiplier ?? 1))),
    mysteryBoxQuotaMultiplier: Math.max(1, Math.min(5, Number(input.mysteryBoxQuotaMultiplier ?? 1))),
    landDiscountPct: Math.max(0, Math.min(80, Math.round(Number(input.landDiscountPct ?? 0)))),
    startAtMs: input.startAtMs ?? now,
    endAtMs: Math.max((input.startAtMs ?? now) + 60_000, input.endAtMs),
    active: input.active !== false,
    createdAtMs: now,
  };
  saveLiveEvents([ev, ...loadLiveEvents()]);
  return ev;
}

export function toggleLiveEventActive(eventId: string, active: boolean): LiveServerEvent[] {
  const next = loadLiveEvents().map((e) => (e.id === eventId ? { ...e, active } : e));
  saveLiveEvents(next);
  return next;
}

export function deleteLiveEvent(eventId: string): LiveServerEvent[] {
  const next = loadLiveEvents().filter((e) => e.id !== eventId);
  saveLiveEvents(next);
  return next;
}

export function getActiveLiveEvents(nowMs: number = Date.now()): LiveServerEvent[] {
  return loadLiveEvents().filter(
    (e) => e.active && nowMs >= e.startAtMs && nowMs <= e.endAtMs
  );
}

/**
 * Merges active live server events on top of the base GlobalEconomyConfig
 * so buffs apply automatically across harvests, orders, mystery boxes, and land expansion.
 */
export function computeMergedEventConfig(
  baseConfig: GlobalEconomyConfig,
  nowMs: number = Date.now()
): GlobalEconomyConfig {
  const active = getActiveLiveEvents(nowMs);
  if (active.length === 0) return baseConfig;

  let expMult = baseConfig.expMultiplier || 1;
  let growthMult = baseConfig.growthSpeedMultiplier ?? 1;
  let boxQuotaMult = 1;
  let landDiscountPct = baseConfig.landDiscountPct ?? 0;

  for (const ev of active) {
    expMult = Math.max(expMult, expMult * ev.expMultiplier);
    growthMult = Math.max(growthMult, growthMult * ev.growthSpeedMultiplier);
    boxQuotaMult = Math.max(boxQuotaMult, ev.mysteryBoxQuotaMultiplier);
    landDiscountPct = Math.max(landDiscountPct, ev.landDiscountPct);
  }

  return {
    ...baseConfig,
    expMultiplier: Math.min(10, Math.round(expMult * 100) / 100),
    growthSpeedMultiplier: Math.min(20, Math.round(growthMult * 100) / 100),
    mysteryBoxDailyLimit: Math.min(
      30,
      Math.round((baseConfig.mysteryBoxDailyLimit ?? 3) * boxQuotaMult)
    ),
    landDiscountPct: Math.min(80, Math.round(landDiscountPct)),
  };
}

export function subscribeLiveEvents(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === LIVE_EVENTS_STORAGE_KEY) onChange();
  };
  const onEvt = () => onChange();
  window.addEventListener('storage', onStorage);
  window.addEventListener(LIVE_EVENTS_UPDATED_EVENT, onEvt);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(LIVE_EVENTS_UPDATED_EVENT, onEvt);
  };
}
