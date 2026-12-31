// Shared Economy Tuning Config (client + server)
// Global multipliers, drop rates & world overrides controlled by Admin Dashboard

export type WorldTimeOverride = 'auto' | 'morning' | 'noon' | 'golden' | 'night';
export type WorldWeatherOverride = 'auto' | 'clear' | 'rain' | 'snow' | 'spring' | 'heat';

export interface MysteryBoxRates {
  diamonds: number;
  vouchers: number;
  upgradeParts: number;
  expansionParts: number;
  coins: number;
}

export interface GlobalEconomyConfig {
  /** Global EXP reward multiplier (e.g., 1 = normal, 2 = Double EXP event) */
  expMultiplier: number;
  /** Global Coin reward multiplier for harvests, orders, NPC trades, etc. */
  coinMultiplier: number;
  /** Crop / orchard / animal growth speed multiplier (1 = normal, 5 = fast, up to 20) */
  growthSpeedMultiplier?: number;
  /** Machine crafting / production speed multiplier (1 = normal, 5 = fast, up to 20) */
  productionSpeedMultiplier?: number;
  /** Truck order EXP multiplier */
  truckExpMultiplier?: number;
  /** Truck order Coin multiplier */
  truckCoinMultiplier?: number;
  /** Boat / harbor order EXP multiplier */
  boatExpMultiplier?: number;
  /** Boat / harbor order Coin multiplier */
  boatCoinMultiplier?: number;
  /** Farm & Town Visitor EXP multiplier */
  visitorExpMultiplier?: number;
  /** Farm & Town Visitor Coin multiplier */
  visitorCoinMultiplier?: number;
  /** Rare bonus drop probability in percent (default 10%, classic Hay Day 8–12%) */
  dropRatePct: number;
  /** Fishing lake bonus loot probability in percent (0–100) */
  fishingLootDropPct?: number;
  /** Mining rare ore weight multiplier (0.25–5) */
  miningOreRareMult?: number;
  /** Mining organic diamond drop chance in percent (0–100) */
  miningDiamondChancePct?: number;
  /** Diamond instant speed-up discount in percent (0–80%) */
  speedUpDiscountPct: number;
  /** Land expansion material & diamond discount in percent (0–80%) driven by live events */
  landDiscountPct?: number;
  /** Global override to temporarily unlock all land chunks & special zones (for testing/events) */
  unlockAllAreasOverride?: boolean;
  /** Admin Fast Testing Mode: speeds up order discard & truck delivery timers by 10x */
  fastTestMode?: boolean;
  /** Average active farming actions between guaranteed Barn/Silo upgrade material drops (default 20) */
  actionsPerDrop?: number;
  /** Daily Barn/Silo upgrade material drop cap (default 80, matching Hay Day) */
  dailyDropCap?: number;
  /** Daily free Red Mystery Box opening limit per player (default 3, matching Hay Day) */
  mysteryBoxDailyLimit?: number;
  /** Cooldown in minutes between free Red Mystery Box openings (0 = no cooldown) */
  mysteryBoxCooldownMin?: number;
  /** Red Mystery Box reward drop weights/percentages (normalized during roll) */
  mysteryBoxRates?: MysteryBoxRates;
  /** Minutes before Uncle Mhom-Maem automatically buys an unsold item from player's Roadside Shop (default 12) */
  npcBuyerDelayMin?: number;
  /** Environment override for Day/Night cycle */
  worldTimeOverride?: WorldTimeOverride;
  /** Freeze visual day/night lighting progression */
  worldTimeFrozen?: boolean;
  /** Override active weather visual & growth effect */
  worldWeatherOverride?: WorldWeatherOverride;
  /** Last updated timestamp (ms) */
  updatedAtMs?: number;
}

export const GLOBAL_ECONOMY_STORAGE_KEY = 'sunnyvale_global_economy_config_v1';

export const DEFAULT_MYSTERY_BOX_RATES: MysteryBoxRates = {
  diamonds: 14,
  vouchers: 14,
  upgradeParts: 36,
  expansionParts: 16,
  coins: 20,
};

export const DEFAULT_ECONOMY_CONFIG: GlobalEconomyConfig = {
  expMultiplier: 1,
  coinMultiplier: 1,
  growthSpeedMultiplier: 1,
  productionSpeedMultiplier: 1,
  truckExpMultiplier: 1,
  truckCoinMultiplier: 1,
  boatExpMultiplier: 1,
  boatCoinMultiplier: 1,
  visitorExpMultiplier: 1,
  visitorCoinMultiplier: 1,
  dropRatePct: 10,
  fishingLootDropPct: 15,
  miningOreRareMult: 1,
  miningDiamondChancePct: 20,
  speedUpDiscountPct: 0,
  landDiscountPct: 0,
  unlockAllAreasOverride: false,
  fastTestMode: false,
  actionsPerDrop: 20,
  dailyDropCap: 80,
  mysteryBoxDailyLimit: 3,
  mysteryBoxCooldownMin: 0,
  mysteryBoxRates: { ...DEFAULT_MYSTERY_BOX_RATES },
  npcBuyerDelayMin: 12,
  worldTimeOverride: 'auto',
  worldTimeFrozen: false,
  worldWeatherOverride: 'auto',
  updatedAtMs: 0,
};

export function sanitizeMysteryBoxRates(raw: unknown): MysteryBoxRates {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MYSTERY_BOX_RATES };
  const obj = raw as Record<string, unknown>;
  const clampPct = (v: unknown, fb: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.round(Math.max(0, Math.min(100, n)));
  };
  const out: MysteryBoxRates = {
    diamonds: clampPct(obj.diamonds, DEFAULT_MYSTERY_BOX_RATES.diamonds),
    vouchers: clampPct(obj.vouchers, DEFAULT_MYSTERY_BOX_RATES.vouchers),
    upgradeParts: clampPct(obj.upgradeParts, DEFAULT_MYSTERY_BOX_RATES.upgradeParts),
    expansionParts: clampPct(obj.expansionParts, DEFAULT_MYSTERY_BOX_RATES.expansionParts),
    coins: clampPct(obj.coins, DEFAULT_MYSTERY_BOX_RATES.coins),
  };
  const sum = out.diamonds + out.vouchers + out.upgradeParts + out.expansionParts + out.coins;
  if (sum <= 0) return { ...DEFAULT_MYSTERY_BOX_RATES };
  return out;
}

export function sanitizeEconomyConfig(raw: unknown): GlobalEconomyConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ECONOMY_CONFIG, mysteryBoxRates: { ...DEFAULT_MYSTERY_BOX_RATES } };
  const obj = raw as Record<string, unknown>;
  const clamp = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };
  const validTimes: WorldTimeOverride[] = ['auto', 'morning', 'noon', 'golden', 'night'];
  const validWeathers: WorldWeatherOverride[] = ['auto', 'clear', 'rain', 'snow', 'spring', 'heat'];
  const timeOv = validTimes.includes(obj.worldTimeOverride as WorldTimeOverride)
    ? (obj.worldTimeOverride as WorldTimeOverride)
    : 'auto';
  const weatherOv = validWeathers.includes(obj.worldWeatherOverride as WorldWeatherOverride)
    ? (obj.worldWeatherOverride as WorldWeatherOverride)
    : 'auto';

  return {
    expMultiplier: Math.round(clamp(obj.expMultiplier, DEFAULT_ECONOMY_CONFIG.expMultiplier, 0.25, 10) * 100) / 100,
    coinMultiplier: Math.round(clamp(obj.coinMultiplier, DEFAULT_ECONOMY_CONFIG.coinMultiplier, 0.25, 10) * 100) / 100,
    growthSpeedMultiplier: Math.round(clamp(obj.growthSpeedMultiplier, 1, 0.25, 20) * 100) / 100,
    productionSpeedMultiplier: Math.round(clamp(obj.productionSpeedMultiplier, 1, 0.25, 20) * 100) / 100,
    truckExpMultiplier: Math.round(clamp(obj.truckExpMultiplier, 1, 0.25, 10) * 100) / 100,
    truckCoinMultiplier: Math.round(clamp(obj.truckCoinMultiplier, 1, 0.25, 10) * 100) / 100,
    boatExpMultiplier: Math.round(clamp(obj.boatExpMultiplier, 1, 0.25, 10) * 100) / 100,
    boatCoinMultiplier: Math.round(clamp(obj.boatCoinMultiplier, 1, 0.25, 10) * 100) / 100,
    visitorExpMultiplier: Math.round(clamp(obj.visitorExpMultiplier, 1, 0.25, 10) * 100) / 100,
    visitorCoinMultiplier: Math.round(clamp(obj.visitorCoinMultiplier, 1, 0.25, 10) * 100) / 100,
    dropRatePct: Math.round(clamp(obj.dropRatePct, DEFAULT_ECONOMY_CONFIG.dropRatePct, 0, 100)),
    fishingLootDropPct: Math.round(clamp(obj.fishingLootDropPct, 15, 0, 100)),
    miningOreRareMult: Math.round(clamp(obj.miningOreRareMult, 1, 0.25, 5) * 100) / 100,
    miningDiamondChancePct: Math.round(clamp(obj.miningDiamondChancePct, 20, 0, 100)),
    speedUpDiscountPct: Math.round(clamp(obj.speedUpDiscountPct, DEFAULT_ECONOMY_CONFIG.speedUpDiscountPct, 0, 80)),
    landDiscountPct: Math.round(clamp(obj.landDiscountPct, 0, 0, 80)),
    unlockAllAreasOverride: Boolean(obj.unlockAllAreasOverride),
    fastTestMode: Boolean(obj.fastTestMode),
    actionsPerDrop: Math.round(clamp(obj.actionsPerDrop, DEFAULT_ECONOMY_CONFIG.actionsPerDrop ?? 20, 3, 60)),
    dailyDropCap: Math.round(clamp(obj.dailyDropCap, DEFAULT_ECONOMY_CONFIG.dailyDropCap ?? 80, 10, 300)),
    mysteryBoxDailyLimit: Math.round(clamp(obj.mysteryBoxDailyLimit, DEFAULT_ECONOMY_CONFIG.mysteryBoxDailyLimit ?? 3, 1, 20)),
    mysteryBoxCooldownMin: Math.round(clamp(obj.mysteryBoxCooldownMin, 0, 0, 1440)),
    mysteryBoxRates: sanitizeMysteryBoxRates(obj.mysteryBoxRates),
    npcBuyerDelayMin: Math.round(clamp(obj.npcBuyerDelayMin, DEFAULT_ECONOMY_CONFIG.npcBuyerDelayMin ?? 12, 1, 60)),
    worldTimeOverride: timeOv,
    worldTimeFrozen: Boolean(obj.worldTimeFrozen),
    worldWeatherOverride: weatherOv,
    updatedAtMs: Number.isFinite(Number(obj.updatedAtMs)) ? Number(obj.updatedAtMs) : Date.now(),
  };
}

export function loadGlobalEconomyConfig(): GlobalEconomyConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GLOBAL_ECONOMY_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeEconomyConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveGlobalEconomyConfig(cfg: GlobalEconomyConfig): GlobalEconomyConfig {
  const clean = sanitizeEconomyConfig({ ...cfg, updatedAtMs: Date.now() });
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GLOBAL_ECONOMY_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore quota errors
    }
  }
  return clean;
}

/**
 * Classic Hay Day-inspired Speed-Up Diamond cost scaling smoothly with remaining seconds.
 * 0s -> 0, <=30s -> 1, <=5m -> 1..4, <=1h -> 4..12, etc.
 */
export function getSpeedUpDiamondCost(remainingSec: number, discountPct = 0): number {
  const sec = Math.max(0, Number(remainingSec) || 0);
  if (sec <= 0.1) return 0;
  let base = 1;
  if (sec <= 60) {
    base = 1;
  } else if (sec <= 300) {
    base = Math.ceil(sec / 90);
  } else if (sec <= 1800) {
    base = 3 + Math.ceil((sec - 300) / 360);
  } else if (sec <= 7200) {
    base = 8 + Math.ceil((sec - 1800) / 900);
  } else {
    base = 14 + Math.ceil((sec - 7200) / 1800);
  }
  const disc = Math.max(0, Math.min(80, discountPct || 0));
  const finalCost = Math.ceil(base * (1 - disc / 100));
  return Math.max(1, finalCost);
}

