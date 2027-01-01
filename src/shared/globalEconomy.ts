import { CROPS, MATERIALS, PRODUCTS } from '../game/data';
import { MATERIAL_EN } from '../game/i18n';
import type { MaterialId, ProductId } from '../game/types';
import { scheduleNeonStorePush } from './neonBridge';

export const GLOBAL_ECONOMY_STORAGE_KEY = 'farmGame_globalEconomy';
export const GLOBAL_ECONOMY_UPDATED_EVENT = 'sunnyvale:economy-updated';

export const ECONOMY_CYCLE_MS = 3 * 60 * 1000; // 3 minutes per global market tick
export const MIN_PRICE_MULTIPLIER = 0.6; // -40% crash floor
export const MAX_PRICE_MULTIPLIER = 1.8; // +80% surge ceiling
export const MIN_FLASH_MULTIPLIER = 1.5;
export const MAX_FLASH_MULTIPLIER = 2.5;
export const PRICE_HISTORY_LIMIT = 12;

export type MarketRegime = 'boom' | 'normal' | 'recession';
export type EconomyItemKind = 'product' | 'material';
export type EconomyCategory = 'crop' | 'animal_product' | 'processed' | 'tool';

export interface EconomyItemState {
  id: string;
  kind: EconomyItemKind;
  category: EconomyCategory;
  nameTh: string;
  nameEn: string;
  color: string;
  basePrice: number;
  multiplier: number; // strictly clamped [0.60, 1.80]
  prevMultiplier: number;
  changePct: number; // integer percentage vs base price (-40 to +80)
  deltaPct: number; // integer delta vs previous cycle
  livePrice: number;
  history: number[]; // last 12 multipliers
  locked?: boolean;
}

export interface FlashBulkOrder {
  id: string;
  buyerNameTh: string;
  buyerNameEn: string;
  itemId: string;
  itemKind: EconomyItemKind;
  itemNameTh: string;
  itemNameEn: string;
  color: string;
  quantity: number;
  multiplier: number; // strictly clamped [1.5, 2.5]
  rewardType: 'coins' | 'diamonds';
  rewardAmount: number;
  createdAtMs: number;
  expiresAtMs: number;
  fulfilledByUserIds: string[];
}

export interface GlobalEconomyState {
  version: 1;
  cycleIndex: number;
  regime: MarketRegime;
  headlineTh: string;
  headlineEn: string;
  lastUpdatedMs: number;
  nextUpdateMs: number;
  savingsRatePct: number; // per-cycle compound interest rate (%) for Coins/Diamonds vault
  loanRatePct: number; // base loan interest rate (%)
  transferFeePct: number; // dynamic wire transfer fee (%)
  items: Record<string, EconomyItemState>;
  flashOrders: FlashBulkOrder[];
}

interface CatalogSeed {
  id: string;
  kind: EconomyItemKind;
  category: EconomyCategory;
  nameTh: string;
  nameEn: string;
  color: string;
  basePrice: number;
}

const FLASH_BUYERS: Array<{ th: string; en: string }> = [
  { th: 'สมาคมพ่อค้าเมืองท่า', en: 'Harbor Traders Guild' },
  { th: 'เชฟใหญ่ภัตตาคารหลวง', en: 'Royal Kitchen Chef' },
  { th: 'ขบวนคาราวานต่างแดน', en: 'Overseas Caravan' },
  { th: 'ห้างสรรพสินค้าซันนี่', en: 'Sunny Grand Emporium' },
  { th: 'โรงแรมหรูริมทะเล', en: 'Seaside Resort Hotel' },
  { th: 'กองเรือสินค้าด่วน', en: 'Express Cargo Fleet' },
];

const REGIME_HEADLINES: Record<MarketRegime, { th: string; en: string }> = {
  boom: {
    th: 'ตลาดคึกคัก! อุปสงค์พุ่งสูง ดอกเบี้ยเงินฝากขึ้นตาม',
    en: 'Market Boom! Demand surges & savings rates climb',
  },
  normal: {
    th: 'เศรษฐกิจโลกสมดุล ราคาสินค้าปรับตัวตามฤดูกาล',
    en: 'Steady Market. Balanced global prices & moderate rates',
  },
  recession: {
    th: 'ตลาดชะลอตัว สินค้าหลายรายการราคาดิ่ง เหมาะแก่การช้อนซื้อ',
    en: 'Market Downturn! Steep drops across key commodities',
  },
};

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function emitEconomyUpdated(state: GlobalEconomyState) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(GLOBAL_ECONOMY_UPDATED_EVENT, {
        detail: { cycleIndex: state.cycleIndex, lastUpdatedMs: state.lastUpdatedMs },
      })
    );
  } catch {
    // ignore dispatch errors
  }
}

export function clampPriceMultiplier(value: number): number {
  const clamped = Math.max(MIN_PRICE_MULTIPLIER, Math.min(MAX_PRICE_MULTIPLIER, value));
  return Math.round(clamped * 1000) / 1000;
}

export function clampFlashMultiplier(value: number): number {
  const clamped = Math.max(MIN_FLASH_MULTIPLIER, Math.min(MAX_FLASH_MULTIPLIER, value));
  return Math.round(clamped * 100) / 100;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildProductEnglishName(id: string, fallback: string): string {
  const crop = CROPS[id as keyof typeof CROPS];
  if (crop?.enName) return crop.enName;
  const known: Record<string, string> = {
    egg: 'Fresh Egg',
    milk: 'Fresh Milk',
    bacon: 'Bacon',
    wool: 'Wool',
    turkey_egg: 'Turkey Egg',
    fish: 'Fresh Fish',
    feed_chicken: 'Chicken Feed',
    feed_cow: 'Cow Feed',
    feed_pig: 'Pig Feed',
    feed_sheep: 'Sheep Feed',
    feed_turkey: 'Turkey Feed',
    feed_fish: 'Fish Feed',
    bread: 'Bread',
    cornbread: 'Cornbread',
    sugar_loaf: 'Sugar Loaf',
    butter: 'Butter',
    cheese: 'Cheese',
    apple: 'Apple',
    orange: 'Orange',
    strawberry: 'Strawberry',
    apple_juice: 'Apple Juice',
    orange_juice: 'Orange Juice',
    berry_juice: 'Berry Juice',
    strawberry_cake: 'Strawberry Cake',
    apple_pie: 'Apple Pie',
    brown_sugar: 'Brown Sugar',
    syrup: 'Syrup',
    honey_bread: 'Syrup Bread',
    berry_smoothie: 'Berry Smoothie',
    glazed_cake: 'Glazed Cake',
    yarn: 'Wool Yarn',
    scarf: 'Wool Scarf',
    sweater: 'Cozy Sweater',
    bacon_and_eggs: 'Bacon & Eggs',
    grilled_corn: 'Grilled Corn',
    grilled_pumpkin: 'Grilled Pumpkin',
  };
  return known[id] || fallback;
}

function getEconomyCatalog(): CatalogSeed[] {
  const list: CatalogSeed[] = [];
  for (const prod of Object.values(PRODUCTS)) {
    list.push({
      id: prod.id,
      kind: 'product',
      category: prod.category,
      nameTh: prod.name,
      nameEn: buildProductEnglishName(prod.id, prod.name),
      color: prod.color,
      basePrice: Math.max(1, prod.sellPrice),
    });
  }
  for (const mat of Object.values(MATERIALS)) {
    const en = MATERIAL_EN[mat.id]?.name || mat.nameEn || mat.name;
    list.push({
      id: mat.id,
      kind: 'material',
      category: 'tool',
      nameTh: mat.name,
      nameEn: en,
      color: mat.color,
      basePrice: Math.max(40, mat.diamondCost * 45),
    });
  }
  return list;
}

function pickRegime(rng: () => number): MarketRegime {
  const r = rng();
  if (r < 0.28) return 'boom';
  if (r < 0.56) return 'recession';
  return 'normal';
}

function computeRatesForRegime(regime: MarketRegime, rng: () => number) {
  if (regime === 'boom') {
    return {
      savingsRatePct: round2(4.0 + rng() * 2.5), // 4.0% - 6.5%
      loanRatePct: round2(9.5 + rng() * 4.5), // 9.5% - 14.0%
      transferFeePct: round2(2.0 + rng() * 1.5), // 2.0% - 3.5%
    };
  }
  if (regime === 'recession') {
    return {
      savingsRatePct: round2(1.8 + rng() * 1.4), // 1.8% - 3.2%
      loanRatePct: round2(5.5 + rng() * 2.5), // 5.5% - 8.0%
      transferFeePct: round2(1.0 + rng() * 0.8), // 1.0% - 1.8%
    };
  }
  return {
    savingsRatePct: round2(2.5 + rng() * 1.5), // 2.5% - 4.0%
    loanRatePct: round2(7.0 + rng() * 3.0), // 7.0% - 10.0%
    transferFeePct: round2(1.2 + rng() * 1.0), // 1.2% - 2.2%
  };
}

function computeNextMultiplier(
  prevMult: number,
  regime: MarketRegime,
  category: EconomyCategory,
  rng: () => number
): number {
  const bias = regime === 'boom' ? 0.14 : regime === 'recession' ? -0.14 : 0;
  // Slightly mean-revert toward 1.0 while allowing dramatic swings within [-40%, +80%]
  const revert = (1.0 - prevMult) * 0.25;
  const volScale = category === 'tool' ? 0.42 : category === 'processed' ? 0.48 : 0.56;
  const shock = (rng() * 2 - 1) * volScale;
  // Occasional flash spike or crash event
  const eventRoll = rng();
  const extraShock =
    eventRoll > 0.9 ? 0.32 + rng() * 0.28 : eventRoll < 0.08 ? -(0.24 + rng() * 0.18) : 0;
  return clampPriceMultiplier(prevMult + revert + bias + shock + extraShock);
}

export function generateFlashBulkOrders(
  items: Record<string, EconomyItemState>,
  cycleIndex: number,
  nowMs: number,
  rng: () => number = Math.random
): FlashBulkOrder[] {
  const allItems = Object.values(items);
  if (allItems.length === 0) return [];
  const orders: FlashBulkOrder[] = [];
  const usedIds = new Set<string>();
  const targetCount = Math.min(3, allItems.length);

  for (let i = 0; i < targetCount; i++) {
    let pick = allItems[Math.floor(rng() * allItems.length)];
    let guard = 0;
    while (usedIds.has(pick.id) && guard < 12) {
      pick = allItems[Math.floor(rng() * allItems.length)];
      guard += 1;
    }
    usedIds.add(pick.id);

    const buyer = FLASH_BUYERS[Math.floor(rng() * FLASH_BUYERS.length)];
    const quantity =
      pick.kind === 'material'
        ? Math.max(2, Math.min(8, Math.round(2 + rng() * 5)))
        : pick.category === 'crop'
          ? Math.max(8, Math.min(30, Math.round(8 + rng() * 22)))
          : Math.max(4, Math.min(16, Math.round(4 + rng() * 12)));

    const multiplier = clampFlashMultiplier(MIN_FLASH_MULTIPLIER + rng() * (MAX_FLASH_MULTIPLIER - MIN_FLASH_MULTIPLIER));
    const rewardType: 'coins' | 'diamonds' = rng() < 0.35 ? 'diamonds' : 'coins';
    const baseTotal = pick.basePrice * quantity;
    const rewardAmount =
      rewardType === 'coins'
        ? Math.max(50, Math.round(baseTotal * multiplier))
        : Math.max(2, Math.min(35, Math.round(((baseTotal * multiplier) / 140) + 1)));

    const ttlMs = ECONOMY_CYCLE_MS + Math.round(rng() * ECONOMY_CYCLE_MS * 0.5);
    orders.push({
      id: `flash_${cycleIndex}_${i}_${pick.id}`,
      buyerNameTh: buyer.th,
      buyerNameEn: buyer.en,
      itemId: pick.id,
      itemKind: pick.kind,
      itemNameTh: pick.nameTh,
      itemNameEn: pick.nameEn,
      color: pick.color,
      quantity,
      multiplier,
      rewardType,
      rewardAmount,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + ttlMs,
      fulfilledByUserIds: [],
    });
  }

  return orders;
}

export function createInitialGlobalEconomy(
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): GlobalEconomyState {
  const regime = pickRegime(rng);
  const rates = computeRatesForRegime(regime, rng);
  const catalog = getEconomyCatalog();
  const items: Record<string, EconomyItemState> = {};

  for (const seed of catalog) {
    const history: number[] = [];
    let cur = 1.0;
    for (let h = 0; h < 6; h++) {
      cur = computeNextMultiplier(cur, regime, seed.category, rng);
      history.push(cur);
    }
    const prev = history[history.length - 2] ?? 1.0;
    const mult = history[history.length - 1] ?? 1.0;
    items[seed.id] = {
      id: seed.id,
      kind: seed.kind,
      category: seed.category,
      nameTh: seed.nameTh,
      nameEn: seed.nameEn,
      color: seed.color,
      basePrice: seed.basePrice,
      multiplier: mult,
      prevMultiplier: prev,
      changePct: Math.round((mult - 1) * 100),
      deltaPct: Math.round((mult - prev) * 100),
      livePrice: Math.max(1, Math.round(seed.basePrice * mult)),
      history,
    };
  }

  const state: GlobalEconomyState = {
    version: 1,
    cycleIndex: 1,
    regime,
    headlineTh: REGIME_HEADLINES[regime].th,
    headlineEn: REGIME_HEADLINES[regime].en,
    lastUpdatedMs: nowMs,
    nextUpdateMs: nowMs + ECONOMY_CYCLE_MS,
    savingsRatePct: rates.savingsRatePct,
    loanRatePct: rates.loanRatePct,
    transferFeePct: rates.transferFeePct,
    items,
    flashOrders: generateFlashBulkOrders(items, 1, nowMs, rng),
  };

  return state;
}

export function advanceEconomyCycle(
  prev: GlobalEconomyState,
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): GlobalEconomyState {
  const nextCycle = prev.cycleIndex + 1;
  const regime = pickRegime(rng);
  const rates = computeRatesForRegime(regime, rng);
  const catalog = getEconomyCatalog();
  const nextItems: Record<string, EconomyItemState> = {};

  for (const seed of catalog) {
    const old = prev.items[seed.id];
    const oldMult = old ? old.multiplier : 1.0;
    const isLocked = Boolean(old?.locked);
    const mult = isLocked
      ? clampPriceMultiplier(oldMult)
      : computeNextMultiplier(oldMult, regime, seed.category, rng);
    const baseHistory = old?.history ? [...old.history] : [oldMult];
    const history = [...baseHistory, mult].slice(-PRICE_HISTORY_LIMIT);

    nextItems[seed.id] = {
      id: seed.id,
      kind: seed.kind,
      category: seed.category,
      nameTh: seed.nameTh,
      nameEn: seed.nameEn,
      color: seed.color,
      basePrice: seed.basePrice,
      multiplier: mult,
      prevMultiplier: oldMult,
      changePct: Math.round((mult - 1) * 100),
      deltaPct: Math.round((mult - oldMult) * 100),
      livePrice: Math.max(1, Math.round(seed.basePrice * mult)),
      history,
      locked: isLocked,
    };
  }

  return {
    version: 1,
    cycleIndex: nextCycle,
    regime,
    headlineTh: REGIME_HEADLINES[regime].th,
    headlineEn: REGIME_HEADLINES[regime].en,
    lastUpdatedMs: nowMs,
    nextUpdateMs: nowMs + ECONOMY_CYCLE_MS,
    savingsRatePct: rates.savingsRatePct,
    loanRatePct: rates.loanRatePct,
    transferFeePct: rates.transferFeePct,
    items: nextItems,
    flashOrders: generateFlashBulkOrders(nextItems, nextCycle, nowMs, rng),
  };
}

export function saveGlobalEconomy(state: GlobalEconomyState): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(GLOBAL_ECONOMY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
  emitEconomyUpdated(state);
  scheduleNeonStorePush('globalEconomy', state);
}

export function loadGlobalEconomy(nowMs: number = Date.now()): GlobalEconomyState {
  const storage = safeStorage();
  if (!storage) return createInitialGlobalEconomy(nowMs);
  const raw = storage.getItem(GLOBAL_ECONOMY_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as GlobalEconomyState;
      if (parsed && parsed.version === 1 && parsed.items && typeof parsed.nextUpdateMs === 'number') {
        // Ensure any newly added catalog items exist
        let dirty = false;
        const catalog = getEconomyCatalog();
        for (const seed of catalog) {
          if (!parsed.items[seed.id]) {
            parsed.items[seed.id] = {
              id: seed.id,
              kind: seed.kind,
              category: seed.category,
              nameTh: seed.nameTh,
              nameEn: seed.nameEn,
              color: seed.color,
              basePrice: seed.basePrice,
              multiplier: 1,
              prevMultiplier: 1,
              changePct: 0,
              deltaPct: 0,
              livePrice: seed.basePrice,
              history: [1],
            };
            dirty = true;
          }
        }
        if (dirty) saveGlobalEconomy(parsed);
        return parsed;
      }
    } catch {
      // fall through to seed fresh
    }
  }
  const initial = createInitialGlobalEconomy(nowMs);
  saveGlobalEconomy(initial);
  return initial;
}

export function tickGlobalEconomyIfDue(nowMs: number = Date.now()): {
  state: GlobalEconomyState;
  updated: boolean;
} {
  let state = loadGlobalEconomy(nowMs);
  if (nowMs >= state.nextUpdateMs) {
    state = advanceEconomyCycle(state, nowMs);
    saveGlobalEconomy(state);
    return { state, updated: true };
  }
  // Rotate expired flash orders if all expired
  const hasActive = (state.flashOrders || []).some((o) => o.expiresAtMs > nowMs);
  if (!hasActive) {
    state = {
      ...state,
      flashOrders: generateFlashBulkOrders(state.items, state.cycleIndex, nowMs),
    };
    saveGlobalEconomy(state);
    return { state, updated: true };
  }
  return { state, updated: false };
}

export function forceNextEconomyCycle(nowMs: number = Date.now()): GlobalEconomyState {
  const cur = loadGlobalEconomy(nowMs);
  const next = advanceEconomyCycle(cur, nowMs);
  saveGlobalEconomy(next);
  return next;
}

export function adminForceMarketRegime(
  regime: MarketRegime,
  nowMs: number = Date.now()
): GlobalEconomyState {
  const cur = loadGlobalEconomy(nowMs);
  const rates = computeRatesForRegime(regime, () => 0.5);
  const nextItems: Record<string, EconomyItemState> = {};
  for (const [id, item] of Object.entries(cur.items)) {
    const mult = item.locked
      ? item.multiplier
      : regime === 'boom'
        ? clampPriceMultiplier(1.35 + Math.random() * 0.45)
        : regime === 'recession'
          ? clampPriceMultiplier(0.6 + Math.random() * 0.25)
          : clampPriceMultiplier(0.92 + Math.random() * 0.16);
    nextItems[id] = {
      ...item,
      prevMultiplier: item.multiplier,
      multiplier: mult,
      changePct: Math.round((mult - 1) * 100),
      deltaPct: Math.round((mult - item.multiplier) * 100),
      livePrice: Math.max(1, Math.round(item.basePrice * mult)),
      history: [...item.history, mult].slice(-PRICE_HISTORY_LIMIT),
    };
  }
  const next: GlobalEconomyState = {
    ...cur,
    cycleIndex: cur.cycleIndex + 1,
    regime,
    headlineTh: REGIME_HEADLINES[regime].th,
    headlineEn: REGIME_HEADLINES[regime].en,
    lastUpdatedMs: nowMs,
    nextUpdateMs: nowMs + ECONOMY_CYCLE_MS,
    savingsRatePct: rates.savingsRatePct,
    loanRatePct: rates.loanRatePct,
    transferFeePct: rates.transferFeePct,
    items: nextItems,
    flashOrders: generateFlashBulkOrders(nextItems, cur.cycleIndex + 1, nowMs),
  };
  saveGlobalEconomy(next);
  return next;
}

export function adminSetItemPriceOverride(
  itemId: string,
  multiplier: number,
  locked: boolean
): GlobalEconomyState {
  const cur = loadGlobalEconomy();
  const target = cur.items[itemId];
  if (!target) return cur;
  const mult = clampPriceMultiplier(multiplier);
  const nextItem: EconomyItemState = {
    ...target,
    prevMultiplier: target.multiplier,
    multiplier: mult,
    changePct: Math.round((mult - 1) * 100),
    deltaPct: Math.round((mult - target.multiplier) * 100),
    livePrice: Math.max(1, Math.round(target.basePrice * mult)),
    history: [...target.history, mult].slice(-PRICE_HISTORY_LIMIT),
    locked,
  };
  const next: GlobalEconomyState = {
    ...cur,
    items: { ...cur.items, [itemId]: nextItem },
  };
  saveGlobalEconomy(next);
  return next;
}

export function adminUpdateBankRates(patch: {
  savingsRatePct?: number;
  loanRatePct?: number;
  transferFeePct?: number;
}): GlobalEconomyState {
  const cur = loadGlobalEconomy();
  const next: GlobalEconomyState = {
    ...cur,
    savingsRatePct:
      typeof patch.savingsRatePct === 'number'
        ? Math.max(0.5, Math.min(25, round2(patch.savingsRatePct)))
        : cur.savingsRatePct,
    loanRatePct:
      typeof patch.loanRatePct === 'number'
        ? Math.max(1, Math.min(30, round2(patch.loanRatePct)))
        : cur.loanRatePct,
    transferFeePct:
      typeof patch.transferFeePct === 'number'
        ? Math.max(0, Math.min(15, round2(patch.transferFeePct)))
        : cur.transferFeePct,
  };
  saveGlobalEconomy(next);
  return next;
}

export function getLiveItemPrice(
  itemId: ProductId | MaterialId | string,
  eco?: GlobalEconomyState
): number {
  const state = eco || loadGlobalEconomy();
  const entry = state.items[itemId];
  if (entry) return entry.livePrice;
  const prod = PRODUCTS[itemId as ProductId];
  if (prod) return prod.sellPrice;
  const mat = MATERIALS[itemId as MaterialId];
  if (mat) return Math.max(40, mat.diamondCost * 45);
  return 10;
}

export function markFlashOrderFulfilled(
  orderId: string,
  userId: string,
  nowMs: number = Date.now()
): { ok: true; order: FlashBulkOrder; state: GlobalEconomyState } | { ok: false; errorTh: string; errorEn: string } {
  const cleanUser = String(userId || '').trim();
  const state = loadGlobalEconomy(nowMs);
  const target = state.flashOrders.find((o) => o.id === orderId);
  if (!target) {
    return { ok: false, errorTh: 'ไม่พบคำสั่งซื้อเหมาด่วนนี้', errorEn: 'Flash order not found' };
  }
  if (target.expiresAtMs <= nowMs) {
    return { ok: false, errorTh: 'คำสั่งซื้อเหมาด่วนหมดเวลาแล้ว', errorEn: 'Flash order has expired' };
  }
  if (target.fulfilledByUserIds.includes(cleanUser)) {
    return { ok: false, errorTh: 'คุณส่งคำสั่งซื้อนี้ไปแล้ว', errorEn: 'You already fulfilled this order' };
  }
  const updatedOrder: FlashBulkOrder = {
    ...target,
    fulfilledByUserIds: [...target.fulfilledByUserIds, cleanUser],
  };
  const nextState: GlobalEconomyState = {
    ...state,
    flashOrders: state.flashOrders.map((o) => (o.id === orderId ? updatedOrder : o)),
  };
  saveGlobalEconomy(nextState);
  return { ok: true, order: updatedOrder, state: nextState };
}

export function subscribeGlobalEconomy(onChange: (state: GlobalEconomyState) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handleStorage = (e: StorageEvent) => {
    if (e.key === GLOBAL_ECONOMY_STORAGE_KEY) {
      onChange(loadGlobalEconomy());
    }
  };
  const handleCustom = () => {
    onChange(loadGlobalEconomy());
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(GLOBAL_ECONOMY_UPDATED_EVENT, handleCustom);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(GLOBAL_ECONOMY_UPDATED_EVENT, handleCustom);
  };
}
