import { FriendFarmSnapshot, GuestbookEntry, MailboxReward } from './api';
import { MATERIALS, PRODUCTS, createInitialSaveState, isEventPlaceable } from './data';
import { adminInjectItem } from './rules';
import { CropId, MaterialId, PlaceableKind, PlacedItem, ProductId, RoadsideSlot, SaveState, ZoneId } from './types';

export const NPC_LUNG_ID = 'npc_lung_mommaem';
export const NPC_LUNG_CODE = 'SV-LUNG';
export const NPC_LUNG_USERNAME = 'lung_mommaem';
export const NPC_LUNG_MIN_LEVEL = 45;
export const NPC_LUNG_MAX_LEVEL = 99;
export const NPC_LUNG_LEVEL = NPC_LUNG_MIN_LEVEL; // Default starting level
export const NPC_UNCLE_DATA_KEY = 'npcUncleMommamData';
export const UNCLE_SHOP_STORAGE_KEY = 'sunnyvale_npc_lung_shop_v1';
export const UNCLE_SOCIAL_STORAGE_KEY = 'sunnyvale_npc_lung_social_v1';
export const UNCLE_PROGRESS_STORAGE_KEY = 'sunnyvale_npc_lung_progress_v1';
export const UNCLE_SHOP_REFRESH_MS = 30 * 60 * 1000; // 30 minutes
export const UNCLE_GROWTH_INTERVAL_MS = 30 * 60 * 1000; // +1 level every 30 minutes up to LV.99

const ALL_NPC_ZONES: ZoneId[] = [
  'starter',
  'east_meadow',
  'west_glade',
  'north_orchard',
  'south_pasture',
];

export interface UncleShopState {
  lastRefreshedAtMs: number;
  nextRefreshAtMs: number;
  slots: RoadsideSlot[];
}

export interface UncleProgressState {
  level: number;
  lastGrowthAtMs: number;
}

interface UncleSocialState {
  dayKey: string;
  likesCount: number;
  watersCount: number;
  likedToday: boolean;
  wateredToday: boolean;
  guestbook: GuestbookEntry[];
}

export function getNpcDisplayName(lang: 'th' | 'en'): string {
  return lang === 'en' ? 'Uncle Mhom-Maem' : 'ลุงมอมแมม';
}

export function getNpcFarmName(lang: 'th' | 'en'): string {
  return lang === 'en' ? "Uncle Mhom-Maem's Farm" : 'ฟาร์มลุงมอมแมม';
}

function getLocalDayKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function saveUncleProgress(prog: UncleProgressState) {
  try {
    localStorage.setItem(UNCLE_PROGRESS_STORAGE_KEY, JSON.stringify(prog));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeUncleGrowth(
  prog: UncleProgressState | null | undefined,
  nowMs = Date.now()
): UncleProgressState {
  if (!prog || !Number.isFinite(prog.level) || !Number.isFinite(prog.lastGrowthAtMs)) {
    return { level: NPC_LUNG_MIN_LEVEL, lastGrowthAtMs: nowMs };
  }
  const baseLevel = Math.max(NPC_LUNG_MIN_LEVEL, Math.min(NPC_LUNG_MAX_LEVEL, Math.floor(prog.level)));
  if (baseLevel >= NPC_LUNG_MAX_LEVEL) {
    return { level: NPC_LUNG_MAX_LEVEL, lastGrowthAtMs: nowMs };
  }
  // Protect against future timestamp tampering
  if (prog.lastGrowthAtMs > nowMs + 60_000) {
    return { level: baseLevel, lastGrowthAtMs: nowMs };
  }
  const elapsed = Math.max(0, nowMs - prog.lastGrowthAtMs);
  const gained = Math.floor(elapsed / UNCLE_GROWTH_INTERVAL_MS);
  if (gained <= 0) {
    return { level: baseLevel, lastGrowthAtMs: prog.lastGrowthAtMs };
  }
  const nextLevel = Math.min(NPC_LUNG_MAX_LEVEL, baseLevel + gained);
  const advancedMs =
    nextLevel >= NPC_LUNG_MAX_LEVEL
      ? nowMs
      : prog.lastGrowthAtMs + gained * UNCLE_GROWTH_INTERVAL_MS;
  return { level: nextLevel, lastGrowthAtMs: advancedMs };
}

export function loadOrGrowUncleProgress(nowMs = Date.now()): UncleProgressState {
  let rawProg: UncleProgressState | null = null;
  try {
    const raw = localStorage.getItem(UNCLE_PROGRESS_STORAGE_KEY);
    if (raw) rawProg = JSON.parse(raw) as UncleProgressState;
  } catch {
    rawProg = null;
  }
  const next = computeUncleGrowth(rawProg, nowMs);
  if (!rawProg || next.level !== rawProg.level || next.lastGrowthAtMs !== rawProg.lastGrowthAtMs) {
    saveUncleProgress(next);
  }
  return next;
}

export function getUncleCurrentLevel(nowMs = Date.now()): number {
  return loadOrGrowUncleProgress(nowMs).level;
}

export function levelUpUncleFarmForAdmin(delta = 5, nowMs = Date.now()): UncleProgressState {
  const cur = loadOrGrowUncleProgress(nowMs);
  const next: UncleProgressState = {
    level: Math.max(NPC_LUNG_MIN_LEVEL, Math.min(NPC_LUNG_MAX_LEVEL, cur.level + Math.round(delta))),
    lastGrowthAtMs: nowMs,
  };
  saveUncleProgress(next);
  return next;
}

function buildCropPlot(id: string, x: number, z: number, cropId: CropId): PlacedItem {
  return {
    id,
    kind: 'plot',
    x,
    z,
    rotation: 0,
    plot: {
      cropId,
      plantedAt: 0,
      readyAt: 0, // Mature & lush for visiting
    },
  };
}

/**
 * Handcrafted pre-built 3D farm for Uncle Mhom-Maem that autonomously expands & upgrades
 * from LV.45 all the way to LV.99! Never includes seasonal/event-only items.
 */
export function buildUncleMhomMaemFarmLayout(level = NPC_LUNG_MIN_LEVEL): {
  items: PlacedItem[];
  unlockedZones: ZoneId[];
} {
  const lv = Math.max(NPC_LUNG_MIN_LEVEL, Math.min(NPC_LUNG_MAX_LEVEL, Math.floor(level)));
  const items: PlacedItem[] = [
    // Iconic core farm landmarks
    { id: 'lung_barn', kind: 'barn', x: 5, z: 3, rotation: 0 },
    { id: 'lung_silo', kind: 'silo', x: 2, z: 3, rotation: 0 },
    { id: 'lung_windmill', kind: 'windmill', x: 1, z: 6, rotation: 0 },
    { id: 'lung_shed', kind: 'decor_shed', x: 8, z: 3, rotation: 0 },

    // Core crop patches (wheat, corn, carrot, pumpkin)
    buildCropPlot('lung_p1', 4, 7, 'wheat'),
    buildCropPlot('lung_p2', 5, 7, 'wheat'),
    buildCropPlot('lung_p3', 6, 7, 'wheat'),
    buildCropPlot('lung_p4', 4, 8, 'corn'),
    buildCropPlot('lung_p5', 5, 8, 'corn'),
    buildCropPlot('lung_p6', 6, 8, 'corn'),
    buildCropPlot('lung_p7', 4, 9, 'carrot'),
    buildCropPlot('lung_p8', 5, 9, 'carrot'),
    buildCropPlot('lung_p9', 6, 9, 'pumpkin'),

    // Core productive machines
    { id: 'lung_feedmill', kind: 'feed_mill', x: 8, z: 6, rotation: 0 },
    { id: 'lung_bakery', kind: 'bakery', x: 10, z: 6, rotation: 0 },
    { id: 'lung_dairy', kind: 'dairy', x: 8, z: 8, rotation: 0 },

    // Core livestock pens with happy animals
    {
      id: 'lung_coop',
      kind: 'coop_chicken',
      x: 1,
      z: 9,
      rotation: 0,
      animals: [
        { id: 'lc1', kind: 'chicken', fed: true, readyAt: 0, produced: true },
        { id: 'lc2', kind: 'chicken', fed: true, readyAt: 0, produced: false },
        { id: 'lc3', kind: 'chicken', fed: true, readyAt: 0, produced: true },
      ],
    },
    {
      id: 'lung_cow',
      kind: 'pen_cow',
      x: 1,
      z: 12,
      rotation: 0,
      animals: [
        { id: 'lw1', kind: 'cow', fed: true, readyAt: 0, produced: true },
        { id: 'lw2', kind: 'cow', fed: true, readyAt: 0, produced: false },
      ],
    },

    // Core orchard
    { id: 'lung_app1', kind: 'apple_tree', x: 12, z: 3, rotation: 0, orchard: { readyAt: 0, harvestCount: 0 } },
    { id: 'lung_org1', kind: 'orange_tree', x: 12, z: 5, rotation: 0, orchard: { readyAt: 0, harvestCount: 0 } },

    // Cozy decor, paths, fountain, lanterns & pets
    { id: 'lung_fountain', kind: 'fountain', x: 12, z: 9, rotation: 0 },
    { id: 'lung_fl3', kind: 'flower_bed', x: 7, z: 10, rotation: 0 },
    { id: 'lung_ln1', kind: 'lantern', x: 7, z: 6, rotation: 0 },
    { id: 'lung_ln2', kind: 'lantern', x: 7, z: 11, rotation: 0 },
    { id: 'lung_dog', kind: 'pet_shiba', x: 7, z: 5, rotation: 0 },
    { id: 'lung_cat', kind: 'pet_persian', x: 11, z: 4, rotation: 0 },
    { id: 'lung_path1', kind: 'path_stone', x: 7, z: 7, rotation: 0 },
    { id: 'lung_path2', kind: 'path_stone', x: 7, z: 8, rotation: 0 },
    { id: 'lung_path3', kind: 'path_stone', x: 7, z: 9, rotation: 0 },
  ];

  // Progressive growth milestones up to LV.99
  const unlockedZones: ZoneId[] = ['starter', 'east_meadow'];
  if (lv >= 50) {
    unlockedZones.push('west_glade');
    items.push(
      buildCropPlot('lung_p10', 4, 10, 'sugarcane'),
      buildCropPlot('lung_p11', 5, 10, 'sugarcane'),
      buildCropPlot('lung_p12', 6, 10, 'watermelon'),
      { id: 'lung_juice', kind: 'juice_press', x: 10, z: 8, rotation: 0 },
      { id: 'lung_str1', kind: 'strawberry_bush', x: 13, z: 5, rotation: 0, orchard: { readyAt: 0, harvestCount: 0 } },
      {
        id: 'lung_pig',
        kind: 'pen_pig',
        x: 5,
        z: 12,
        rotation: 0,
        animals: [
          { id: 'lp1', kind: 'pig', fed: true, readyAt: 0, produced: false },
          { id: 'lp2', kind: 'pig', fed: true, readyAt: 0, produced: true },
        ],
      }
    );
  }
  if (lv >= 60) {
    unlockedZones.push('north_orchard');
    items.push(
      { id: 'lung_app2', kind: 'apple_tree', x: 13, z: 3, rotation: 0, orchard: { readyAt: 0, harvestCount: 0 } },
      { id: 'lung_fl1', kind: 'flower_bed', x: 11, z: 10, rotation: 0 },
      { id: 'lung_fl2', kind: 'flower_bed', x: 13, z: 10, rotation: 0 },
      { id: 'lung_oak1', kind: 'tree_oak', x: 14, z: 7, rotation: 0 },
      { id: 'lung_pine1', kind: 'tree_pine', x: 14, z: 11, rotation: 0 },
      {
        id: 'lung_sheep',
        kind: 'pen_sheep',
        x: 9,
        z: 12,
        rotation: 0,
        animals: [
          { id: 'ls1', kind: 'sheep', fed: true, readyAt: 0, produced: true },
          { id: 'ls2', kind: 'sheep', fed: true, readyAt: 0, produced: false },
        ],
      }
    );
  }
  if (lv >= 70) {
    unlockedZones.push('south_pasture');
    items.push(
      { id: 'lung_cake', kind: 'cake_oven', x: 10, z: 10, rotation: 0 },
      { id: 'lung_bench', kind: 'bench', x: 12, z: 11, rotation: 0 },
      { id: 'lung_ln3', kind: 'lantern', x: 11, z: 11, rotation: 0 },
      {
        id: 'lung_turkey',
        kind: 'pen_turkey',
        x: 1,
        z: 15,
        rotation: 0,
        animals: [
          { id: 'lt1', kind: 'turkey', fed: true, readyAt: 0, produced: true },
          { id: 'lt2', kind: 'turkey', fed: true, readyAt: 0, produced: false },
        ],
      }
    );
  }
  if (lv >= 80) {
    items.push(
      { id: 'lung_gazebo', kind: 'gazebo', x: 14, z: 4, rotation: 0 },
      { id: 'lung_sakura1', kind: 'sakura_tree', x: 14, z: 9, rotation: 0 },
      buildCropPlot('lung_p13', 4, 11, 'golden_wheat'),
      {
        id: 'lung_pond',
        kind: 'fish_pond',
        x: 5,
        z: 15,
        rotation: 0,
        animals: [
          { id: 'lf1', kind: 'fish', fed: true, readyAt: 0, produced: true },
        ],
      }
    );
  }
  if (lv >= 90) {
    items.push(
      buildCropPlot('lung_p14', 5, 11, 'crystal_melon'),
      buildCropPlot('lung_p15', 6, 11, 'truffle'),
      { id: 'lung_sakura2', kind: 'sakura_tree', x: 2, z: 1, rotation: 0 },
      { id: 'lung_app3', kind: 'apple_tree', x: 10, z: 2, rotation: 0, orchard: { readyAt: 0, harvestCount: 0 } }
    );
  }
  if (lv >= 99) {
    items.push(
      { id: 'lung_rooster_trophy', kind: 'golden_rooster', x: 13, z: 12, rotation: 0 },
      buildCropPlot('lung_p16', 4, 6, 'golden_wheat'),
      buildCropPlot('lung_p17', 5, 6, 'golden_wheat'),
      buildCropPlot('lung_p18', 6, 6, 'crystal_melon')
    );
  }

  return {
    items: items.filter((it) => !isEventPlaceable(it.kind)),
    unlockedZones,
  };
}

const UNCLE_PRODUCT_POOL: Array<{ id: ProductId; minQty: number; maxQty: number; minLevel?: number }> = [
  { id: 'wheat', minQty: 5, maxQty: 10 },
  { id: 'corn', minQty: 4, maxQty: 8 },
  { id: 'carrot', minQty: 3, maxQty: 6 },
  { id: 'sugarcane', minQty: 3, maxQty: 5 },
  { id: 'egg', minQty: 2, maxQty: 5 },
  { id: 'milk', minQty: 2, maxQty: 4 },
  { id: 'bacon', minQty: 2, maxQty: 4 },
  { id: 'bread', minQty: 2, maxQty: 4 },
  { id: 'cornbread', minQty: 1, maxQty: 3 },
  { id: 'butter', minQty: 1, maxQty: 3 },
  { id: 'cheese', minQty: 1, maxQty: 2 },
  { id: 'apple', minQty: 2, maxQty: 5 },
  { id: 'orange', minQty: 2, maxQty: 4 },
  { id: 'strawberry', minQty: 2, maxQty: 4 },
  { id: 'apple_juice', minQty: 1, maxQty: 3, minLevel: 55 },
  { id: 'orange_juice', minQty: 1, maxQty: 3, minLevel: 60 },
  { id: 'wool', minQty: 2, maxQty: 4, minLevel: 60 },
  { id: 'strawberry_cake', minQty: 1, maxQty: 2, minLevel: 70 },
  { id: 'apple_pie', minQty: 1, maxQty: 2, minLevel: 75 },
  { id: 'turkey_egg', minQty: 1, maxQty: 3, minLevel: 75 },
  { id: 'fish', minQty: 2, maxQty: 4, minLevel: 80 },
];

const UNCLE_TOOL_POOL: Array<{ id: MaterialId; minLevel?: number }> = [
  { id: 'axe' },
  { id: 'saw' },
  { id: 'bolt' },
  { id: 'plank' },
  { id: 'tape' },
  { id: 'nail' },
  { id: 'screw' },
  { id: 'wood_panel' },
  { id: 'dynamite' },
  { id: 'land_deed', minLevel: 65 },
  { id: 'mallet', minLevel: 65 },
  { id: 'marker_stake', minLevel: 65 },
];

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateUncleRoadsideStock(nowMs = Date.now(), level = NPC_LUNG_MIN_LEVEL): RoadsideSlot[] {
  const slots: RoadsideSlot[] = [];
  const totalSlots = randInt(6, 8);
  const toolCount = Math.random() < 0.65 ? 2 : 1;
  const prodCount = totalSlots - toolCount;

  const eligibleProducts = UNCLE_PRODUCT_POOL.filter((p) => !p.minLevel || level >= p.minLevel);
  const eligibleTools = UNCLE_TOOL_POOL.filter((t) => !t.minLevel || level >= t.minLevel).map((t) => t.id);

  const chosenProducts = shuffle(eligibleProducts).slice(0, prodCount);
  const chosenTools = shuffle(eligibleTools).slice(0, toolCount);

  chosenProducts.forEach((entry, idx) => {
    const qty = randInt(entry.minQty, entry.maxQty);
    const discountPct = randInt(20, 35);
    const basePrice = PRODUCTS[entry.id].sellPrice * qty;
    const price = Math.max(1, Math.round(basePrice * (1 - discountPct / 100)));
    slots.push({
      id: `lung_slot_${nowMs}_p${idx}`,
      productId: entry.id,
      materialId: null,
      qty,
      price,
      listedAt: 0,
      listedAtMs: nowMs,
      sellsAt: 0,
      sold: false,
      discountPct,
    });
  });

  chosenTools.forEach((mid, idx) => {
    const def = MATERIALS[mid];
    const discountPct = randInt(25, 35);
    const normalCoinValue = Math.max(40, (def?.diamondCost || 4) * 32);
    const price = Math.max(15, Math.round(normalCoinValue * (1 - discountPct / 100)));
    slots.push({
      id: `lung_slot_${nowMs}_m${idx}`,
      productId: null,
      materialId: mid,
      qty: 1,
      price,
      listedAt: 0,
      listedAtMs: nowMs,
      sellsAt: 0,
      sold: false,
      discountPct,
    });
  });

  return slots;
}

function saveUncleShop(shop: UncleShopState) {
  try {
    localStorage.setItem(UNCLE_SHOP_STORAGE_KEY, JSON.stringify(shop));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOrRefreshUncleShop(nowMs = Date.now(), forceRefresh = false): UncleShopState {
  const level = getUncleCurrentLevel(nowMs);
  if (!forceRefresh) {
    try {
      const raw = localStorage.getItem(UNCLE_SHOP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UncleShopState;
        const valid =
          parsed &&
          Array.isArray(parsed.slots) &&
          parsed.slots.length >= 6 &&
          Number.isFinite(parsed.lastRefreshedAtMs) &&
          nowMs >= parsed.lastRefreshedAtMs &&
          nowMs - parsed.lastRefreshedAtMs < UNCLE_SHOP_REFRESH_MS;
        if (valid) {
          return {
            ...parsed,
            nextRefreshAtMs: parsed.lastRefreshedAtMs + UNCLE_SHOP_REFRESH_MS,
          };
        }
      }
    } catch {
      // Regenerate below
    }
  }
  const fresh: UncleShopState = {
    lastRefreshedAtMs: nowMs,
    nextRefreshAtMs: nowMs + UNCLE_SHOP_REFRESH_MS,
    slots: generateUncleRoadsideStock(nowMs, level),
  };
  saveUncleShop(fresh);
  return fresh;
}

export function forceRefreshUncleShop(nowMs = Date.now()): UncleShopState {
  return loadOrRefreshUncleShop(nowMs, true);
}

export function addUncleShopSlot(
  input: {
    productId?: ProductId | null;
    materialId?: MaterialId | null;
    qty: number;
    price: number;
    discountPct?: number;
  },
  nowMs = Date.now()
): UncleShopState {
  const shop = loadOrRefreshUncleShop(nowMs);
  const newSlot: RoadsideSlot = {
    id: `lung_custom_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    productId: input.materialId ? null : (input.productId || 'wheat'),
    materialId: input.materialId || null,
    qty: Math.max(1, Math.min(999, Math.round(input.qty) || 1)),
    price: Math.max(1, Math.min(100_000, Math.round(input.price) || 10)),
    listedAt: 0,
    listedAtMs: nowMs,
    sellsAt: 0,
    sold: false,
    discountPct: Math.max(0, Math.min(90, Math.round(input.discountPct ?? 0))),
  };
  const next: UncleShopState = {
    ...shop,
    slots: [newSlot, ...shop.slots],
  };
  saveUncleShop(next);
  return next;
}

export function updateUncleShopSlot(
  slotId: string,
  patch: Partial<Pick<RoadsideSlot, 'qty' | 'price' | 'sold' | 'discountPct'>>,
  nowMs = Date.now()
): UncleShopState {
  const shop = loadOrRefreshUncleShop(nowMs);
  const next: UncleShopState = {
    ...shop,
    slots: shop.slots.map((s) =>
      s.id === slotId
        ? {
            ...s,
            qty: patch.qty !== undefined ? Math.max(1, Math.min(999, Math.round(patch.qty) || 1)) : s.qty,
            price: patch.price !== undefined ? Math.max(1, Math.min(100_000, Math.round(patch.price) || 1)) : s.price,
            sold: patch.sold !== undefined ? Boolean(patch.sold) : s.sold,
            discountPct:
              patch.discountPct !== undefined
                ? Math.max(0, Math.min(90, Math.round(patch.discountPct) || 0))
                : s.discountPct,
          }
        : s
    ),
  };
  saveUncleShop(next);
  return next;
}

export function removeUncleShopSlot(slotId: string, nowMs = Date.now()): UncleShopState {
  const shop = loadOrRefreshUncleShop(nowMs);
  const next: UncleShopState = {
    ...shop,
    slots: shop.slots.filter((s) => s.id !== slotId),
  };
  saveUncleShop(next);
  return next;
}

export function buyUncleShopSlot(slotId: string, nowMs = Date.now()): {
  ok: boolean;
  error?: string;
  slot?: RoadsideSlot;
  slots: RoadsideSlot[];
} {
  const shop = loadOrRefreshUncleShop(nowMs);
  const target = shop.slots.find((s) => s.id === slotId);
  if (!target) {
    return { ok: false, error: 'ไม่พบสินค้านี้แล้ว (แผงอาจรีเฟรชใหม่)', slots: shop.slots };
  }
  if (target.sold) {
    return { ok: false, error: 'สินค้านี้ถูกซื้อไปแล้ว', slots: shop.slots };
  }
  target.sold = true;
  saveUncleShop(shop);
  return { ok: true, slot: { ...target }, slots: shop.slots };
}

function loadUncleSocial(nowMs = Date.now()): UncleSocialState {
  const today = getLocalDayKey(nowMs);
  try {
    const raw = localStorage.getItem(UNCLE_SOCIAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UncleSocialState;
      if (parsed && Array.isArray(parsed.guestbook)) {
        if (parsed.dayKey !== today) {
          parsed.dayKey = today;
          parsed.likedToday = false;
          parsed.wateredToday = false;
          saveUncleSocial(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // Fallback below
  }
  const init: UncleSocialState = {
    dayKey: today,
    likesCount: 128,
    watersCount: 74,
    likedToday: false,
    wateredToday: false,
    guestbook: [
      {
        id: 'lung_gb_welcome',
        fromUserId: NPC_LUNG_ID,
        fromName: 'ลุงมอมแมม',
        sticker: 'heart',
        message: 'ยินดีต้อนรับนะหลาน! แผงลุงสุ่มของลดราคาใหม่ทุก 30 นาที และฟาร์มลุงจะค่อยๆ โตไปจน LV.99 เลยนะ',
        createdAtMs: nowMs - 3600_000,
      },
    ],
  };
  saveUncleSocial(init);
  return init;
}

function saveUncleSocial(social: UncleSocialState) {
  try {
    localStorage.setItem(UNCLE_SOCIAL_STORAGE_KEY, JSON.stringify(social));
  } catch {
    // Ignore storage quota errors
  }
}

export function interactUncleFarmLocal(
  action: 'like' | 'water',
  nowMs = Date.now()
): { ok: boolean; error?: string; likesCount: number; watersCount: number; coins: number; exp: number } {
  const social = loadUncleSocial(nowMs);
  if (action === 'like') {
    if (social.likedToday) {
      return { ok: false, error: 'วันนี้ถูกใจฟาร์มลุงมอมแมมไปแล้ว', likesCount: social.likesCount, watersCount: social.watersCount, coins: 0, exp: 0 };
    }
    social.likedToday = true;
    social.likesCount += 1;
    saveUncleSocial(social);
    return { ok: true, likesCount: social.likesCount, watersCount: social.watersCount, coins: 25, exp: 15 };
  }
  if (social.wateredToday) {
    return { ok: false, error: 'วันนี้รดน้ำช่วยลุงมอมแมมไปแล้ว', likesCount: social.likesCount, watersCount: social.watersCount, coins: 0, exp: 0 };
  }
  social.wateredToday = true;
  social.watersCount += 1;
  saveUncleSocial(social);
  return { ok: true, likesCount: social.likesCount, watersCount: social.watersCount, coins: 35, exp: 20 };
}

export function postUncleGuestbookLocal(
  fromUserId: string,
  fromName: string,
  sticker: string,
  message: string,
  nowMs = Date.now()
): GuestbookEntry[] {
  const social = loadUncleSocial(nowMs);
  const entry: GuestbookEntry = {
    id: `gb_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    fromUserId,
    fromName,
    sticker,
    message: message.trim().slice(0, 120),
    createdAtMs: nowMs,
  };
  social.guestbook = [entry, ...social.guestbook].slice(0, 30);
  saveUncleSocial(social);
  return social.guestbook;
}

function cloneNpcState(s: SaveState): SaveState {
  return JSON.parse(JSON.stringify(s)) as SaveState;
}

function buildDefaultNpcUncleState(nowMs = Date.now()): SaveState {
  const base = createInitialSaveState();
  const progress = loadOrGrowUncleProgress(nowMs);
  const layout = buildUncleMhomMaemFarmLayout(progress.level);
  return {
    ...base,
    level: progress.level,
    exp: 0,
    coins: 250_000,
    diamonds: 5_000,
    barnCapacity: 500,
    siloCapacity: 500,
    unlockedZones: [...new Set([...layout.unlockedZones, ...ALL_NPC_ZONES])],
    items: layout.items.map((it) => ({ ...it })),
    savedAtMs: nowMs,
  };
}

function normalizeNpcState(raw: Partial<SaveState>, nowMs = Date.now()): SaveState {
  const base = createInitialSaveState();
  const progress = loadOrGrowUncleProgress(nowMs);
  const items = Array.isArray(raw.items) ? raw.items : buildUncleMhomMaemFarmLayout(progress.level).items;
  const zones = Array.isArray(raw.unlockedZones) && raw.unlockedZones.length > 0
    ? [...new Set([...raw.unlockedZones, ...ALL_NPC_ZONES])]
    : [...ALL_NPC_ZONES];
  return {
    ...base,
    ...raw,
    level: Math.max(1, Math.min(500, Math.floor(Number(raw.level) || progress.level))),
    exp: Math.max(0, Math.floor(Number(raw.exp) || 0)),
    coins: Math.max(0, Math.floor(Number(raw.coins ?? 250_000))),
    diamonds: Math.max(0, Math.floor(Number(raw.diamonds ?? 5_000))),
    barnCapacity: Math.max(50, Math.min(10_000, Math.floor(Number(raw.barnCapacity) || 500))),
    siloCapacity: Math.max(50, Math.min(10_000, Math.floor(Number(raw.siloCapacity) || 500))),
    lures: Math.max(0, Math.floor(Number(raw.lures) || 0)),
    vouchers: Math.max(0, Math.floor(Number(raw.vouchers) || 0)),
    inventory: raw.inventory && typeof raw.inventory === 'object' ? { ...raw.inventory } : {},
    materials: raw.materials && typeof raw.materials === 'object' ? { ...raw.materials } : {},
    ores: raw.ores && typeof raw.ores === 'object' ? { ...raw.ores } : {},
    fertilizers: raw.fertilizers && typeof raw.fertilizers === 'object' ? { ...raw.fertilizers } : {},
    storedDecor: raw.storedDecor && typeof raw.storedDecor === 'object' ? { ...raw.storedDecor } : {},
    unlockedZones: zones,
    items: items.map((it) => ({ ...it })),
    savedAtMs: typeof raw.savedAtMs === 'number' ? raw.savedAtMs : nowMs,
  };
}

export function hasSavedNpcUncleMommamData(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(NPC_UNCLE_DATA_KEY));
  } catch {
    return false;
  }
}

export function loadNpcUncleMommamData(nowMs = Date.now()): SaveState {
  if (typeof localStorage === 'undefined') return buildDefaultNpcUncleState(nowMs);
  try {
    const raw = localStorage.getItem(NPC_UNCLE_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      if (parsed && typeof parsed === 'object') {
        return normalizeNpcState(parsed, nowMs);
      }
    }
  } catch {
    // Initialize fresh default NPC state below
  }
  const initial = buildDefaultNpcUncleState(nowMs);
  saveNpcUncleMommamData(initial, nowMs);
  return initial;
}

export function saveNpcUncleMommamData(state: SaveState, nowMs = Date.now()): SaveState {
  const clean = normalizeNpcState({ ...state, savedAtMs: nowMs }, nowMs);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(NPC_UNCLE_DATA_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  // Keep NPC progress level in sync with the edited level
  const clampedLv = Math.max(NPC_LUNG_MIN_LEVEL, Math.min(NPC_LUNG_MAX_LEVEL, clean.level));
  saveUncleProgress({ level: clampedLv, lastGrowthAtMs: nowMs });
  return cloneNpcState(clean);
}

export function editNpcUncleMommamStats(patch: {
  level?: number;
  exp?: number;
  coins?: number;
  diamonds?: number;
  barnCapacity?: number;
  siloCapacity?: number;
}): SaveState {
  const cur = loadNpcUncleMommamData();
  if (typeof patch.level === 'number' && Number.isFinite(patch.level)) {
    cur.level = Math.max(1, Math.min(500, Math.round(patch.level)));
  }
  if (typeof patch.exp === 'number' && Number.isFinite(patch.exp)) {
    cur.exp = Math.max(0, Math.round(patch.exp));
  }
  if (typeof patch.coins === 'number' && Number.isFinite(patch.coins)) {
    cur.coins = Math.max(0, Math.round(patch.coins));
  }
  if (typeof patch.diamonds === 'number' && Number.isFinite(patch.diamonds)) {
    cur.diamonds = Math.max(0, Math.round(patch.diamonds));
  }
  if (typeof patch.barnCapacity === 'number' && Number.isFinite(patch.barnCapacity)) {
    cur.barnCapacity = Math.max(50, Math.min(10_000, Math.round(patch.barnCapacity)));
  }
  if (typeof patch.siloCapacity === 'number' && Number.isFinite(patch.siloCapacity)) {
    cur.siloCapacity = Math.max(50, Math.min(10_000, Math.round(patch.siloCapacity)));
  }
  return saveNpcUncleMommamData(cur);
}

export function grantNpcUncleMommamItem(target: {
  kind: 'product' | 'material' | 'ore' | 'lure' | 'placeable';
  id: string;
  qty: number;
  storage?: 'auto' | 'barn' | 'silo' | 'decor';
}): { ok: boolean; msg: string; state: SaveState } {
  const cur = loadNpcUncleMommamData();
  const res = adminInjectItem(cur, target);
  if (res.ok) {
    const saved = saveNpcUncleMommamData(cur);
    return { ok: true, msg: res.msg, state: saved };
  }
  return { ok: false, msg: res.msg, state: cur };
}

export function grantNpcUncleMommamRewards(rewards: MailboxReward): { ok: boolean; state: SaveState; summary: string } {
  const cur = loadNpcUncleMommamData();
  const parts: string[] = [];
  if (typeof rewards.coins === 'number' && rewards.coins > 0) {
    cur.coins += Math.floor(rewards.coins);
    parts.push(`+${Math.floor(rewards.coins).toLocaleString()} coins`);
  }
  if (typeof rewards.diamonds === 'number' && rewards.diamonds > 0) {
    cur.diamonds += Math.floor(rewards.diamonds);
    parts.push(`+${Math.floor(rewards.diamonds).toLocaleString()} diamonds`);
  }
  if (typeof rewards.exp === 'number' && rewards.exp > 0) {
    cur.exp += Math.floor(rewards.exp);
    parts.push(`+${Math.floor(rewards.exp).toLocaleString()} EXP`);
  }
  if (typeof rewards.level === 'number' && rewards.level > 0) {
    cur.level = Math.max(cur.level, Math.min(500, Math.floor(rewards.level)));
    parts.push(`LV.${cur.level}`);
  }
  if (typeof rewards.lures === 'number' && rewards.lures > 0) {
    cur.lures = (cur.lures || 0) + Math.floor(rewards.lures);
    parts.push(`+${Math.floor(rewards.lures)} lures`);
  }
  if (rewards.products) {
    for (const [k, v] of Object.entries(rewards.products)) {
      const q = Math.floor(Number(v) || 0);
      if (q > 0) {
        cur.inventory[k as ProductId] = (cur.inventory[k as ProductId] || 0) + q;
        parts.push(`${k} ×${q}`);
      }
    }
  }
  if (rewards.materials) {
    for (const [k, v] of Object.entries(rewards.materials)) {
      const q = Math.floor(Number(v) || 0);
      if (q > 0) {
        cur.materials[k as MaterialId] = (cur.materials[k as MaterialId] || 0) + q;
        parts.push(`${k} ×${q}`);
      }
    }
  }
  if (rewards.ores) {
    for (const [k, v] of Object.entries(rewards.ores)) {
      const q = Math.floor(Number(v) || 0);
      if (q > 0) {
        (cur.ores as Record<string, number>)[k] = ((cur.ores as Record<string, number>)[k] || 0) + q;
        parts.push(`${k} ×${q}`);
      }
    }
  }
  if (rewards.placeables) {
    for (const [k, v] of Object.entries(rewards.placeables)) {
      const q = Math.floor(Number(v) || 0);
      if (q > 0) {
        cur.storedDecor[k as PlaceableKind] = (cur.storedDecor[k as PlaceableKind] || 0) + q;
        parts.push(`${k} ×${q}`);
      }
    }
  }
  const saved = saveNpcUncleMommamData(cur);
  return { ok: true, state: saved, summary: parts.join(', ') || 'Updated' };
}

export function revokeNpcUncleMommam(opts: {
  coins?: number;
  diamonds?: number;
  lures?: number;
  vouchers?: number;
  bucket?: 'inventory' | 'materials' | 'ores' | 'fertilizers' | 'storedDecor';
  itemId?: string;
  qty?: number;
  removeAll?: boolean;
}): { ok: boolean; summary: string; state: SaveState } {
  const cur = loadNpcUncleMommamData();
  const parts: string[] = [];
  const subPos = (val: unknown) => Math.max(0, Math.floor(Number(val) || 0));

  const coinsDeduct = subPos(opts.coins);
  if (coinsDeduct > 0) {
    const before = Math.max(0, Math.round(cur.coins || 0));
    cur.coins = Math.max(0, before - coinsDeduct);
    parts.push(`coins -${before - cur.coins}`);
  }
  const diamondsDeduct = subPos(opts.diamonds);
  if (diamondsDeduct > 0) {
    const before = Math.max(0, Math.round(cur.diamonds || 0));
    cur.diamonds = Math.max(0, before - diamondsDeduct);
    parts.push(`diamonds -${before - cur.diamonds}`);
  }
  const luresDeduct = subPos(opts.lures);
  if (luresDeduct > 0) {
    const before = Math.max(0, Math.round(cur.lures || 0));
    cur.lures = Math.max(0, before - luresDeduct);
    parts.push(`lures -${before - cur.lures}`);
  }
  const vouchersDeduct = subPos(opts.vouchers);
  if (vouchersDeduct > 0) {
    const before = Math.max(0, Math.round(cur.vouchers || 0));
    cur.vouchers = Math.max(0, before - vouchersDeduct);
    parts.push(`vouchers -${before - cur.vouchers}`);
  }
  if (opts.bucket && opts.itemId) {
    const map = cur[opts.bucket] as Record<string, number>;
    if (map && typeof map[opts.itemId] === 'number' && map[opts.itemId] > 0) {
      const before = map[opts.itemId];
      const next = opts.removeAll ? 0 : Math.max(0, before - subPos(opts.qty));
      if (next <= 0) delete map[opts.itemId];
      else map[opts.itemId] = next;
      parts.push(`${opts.itemId} -${before - next}`);
    }
  }
  const saved = saveNpcUncleMommamData(cur);
  return { ok: true, summary: parts.join(', ') || 'No changes', state: saved };
}

export function getUncleFriendSnapshot(lang: 'th' | 'en' = 'th', nowMs = Date.now()): FriendFarmSnapshot {
  const saved = hasSavedNpcUncleMommamData() ? loadNpcUncleMommamData(nowMs) : null;
  const progress = loadOrGrowUncleProgress(nowMs);
  const layout = saved
    ? { unlockedZones: saved.unlockedZones, items: saved.items }
    : buildUncleMhomMaemFarmLayout(progress.level);
  const shop = loadOrRefreshUncleShop(nowMs);
  const social = loadUncleSocial(nowMs);
  return {
    userId: NPC_LUNG_ID,
    displayName: getNpcDisplayName(lang),
    farmName: getNpcFarmName(lang),
    friendCode: NPC_LUNG_CODE,
    level: saved ? saved.level : progress.level,
    unlockedZones: layout.unlockedZones,
    items: layout.items.map((it) => ({ ...it })),
    updatedAtMs: saved?.savedAtMs || nowMs,
    roadside: shop.slots,
    guestbook: social.guestbook,
    likesCount: social.likesCount,
    watersCount: social.watersCount,
    likedToday: social.likedToday,
    wateredToday: social.wateredToday,
  };
}
