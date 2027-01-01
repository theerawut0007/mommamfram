import {
  BalancedAnimalId,
  BalancedCropId,
  FARM_BALANCE_CONFIG,
  MutationTier,
  WeatherId,
  calculateCropHarvestStats,
  calculateGroupYield,
  getMutationLabelForAnyCrop,
  rollCropMutation,
} from '../shared/farmBalance';
import {
  DEFAULT_ECONOMY_CONFIG,
  DEFAULT_MYSTERY_BOX_RATES,
  GlobalEconomyConfig,
  getSpeedUpDiamondCost,
  sanitizeMysteryBoxRates,
} from '../shared/economyConfig';
import {
  getStudioPlaceableDef,
  isStudioPlaceableKind,
} from '../shared/studioAssets';
import {
  ANIMAL_DURATION_SEC,
  ANIMAL_EXP,
  ANIMAL_FEED_PRODUCT,
  ANIMAL_OUTPUT_PRODUCT,
  ACHIEVEMENT_DEFS,
  CROPS,
  DAILY_QUEST_DEFS,
  FERTILIZERS,
  GRID_H,
  GRID_W,
  MACHINE_MASTERY_TIERS,
  MATERIALS,
  ORDER_BOARD_SLOTS,
  ORDER_CUSTOMERS,
  PLACEABLES,
  PRODUCTS,
  RECIPES,
  ROAD_Z_MAX,
  ROAD_Z_MIN,
  SPECIAL_ZONES,
  ZONES,
} from './data';
import {
  CropId,
  FarmOrder,
  FertilizerId,
  LayoutJsonPayload,
  LevelUpInfo,
  MachineKind,
  MachineMasteryState,
  MaterialId,
  NpcVisitor,
  OreId,
  PlaceableKind,
  PlacedItem,
  ProductId,
  QuestMetric,
  RecipeDef,
  SaveState,
  SpecialZoneId,
  StorageType,
  TruckQueueState,
  ZoneDef,
  ZoneId,
} from './types';

export function getEffectiveEconomyConfig(state: SaveState): GlobalEconomyConfig {
  return state.economyConfig ?? DEFAULT_ECONOMY_CONFIG;
}

export function getRequiredMaterialForObstacle(kind: PlaceableKind): MaterialId | null {
  if (kind === 'bush' || kind === 'dead_bush') return 'axe';
  if (kind === 'tree_oak' || kind === 'tree_pine') return 'saw';
  if (kind === 'rock') return 'dynamite';
  if (kind === 'boulder') return 'tnt';
  if (kind === 'swamp') return 'shovel';
  return null;
}

export function clearObstacle(
  state: SaveState,
  item: PlacedItem
): { ok: boolean; tool?: MaterialId; rewardCoins?: number; exp?: number; leveledUp?: boolean; levelUpInfo?: LevelUpInfo; reason?: string } {
  const tool = getRequiredMaterialForObstacle(item.kind);
  if (!tool) return { ok: false, reason: 'not_obstacle' };
  const have = state.materials[tool] || 0;
  if (have <= 0) return { ok: false, reason: 'no_tool' };
  state.materials[tool] = have - 1;
  if (state.materials[tool] === 0) delete state.materials[tool];
  const idx = state.items.findIndex((i) => i.id === item.id);
  if (idx !== -1) state.items.splice(idx, 1);
  const cfg = getEffectiveEconomyConfig(state);
  const baseCoins =
    tool === 'tnt' ? 40 : tool === 'dynamite' ? 28 : tool === 'saw' ? 20 : tool === 'shovel' ? 16 : 12;
  const rewardCoins = Math.round(baseCoins * cfg.coinMultiplier);
  const baseExp = tool === 'tnt' ? 10 : tool === 'dynamite' ? 8 : tool === 'saw' ? 6 : tool === 'shovel' ? 5 : 4;
  state.coins += rewardCoins;
  state.stats.coinsEarned += rewardCoins;
  state.stats.obstaclesCleared = (state.stats.obstaclesCleared || 0) + 1;
  const lvl = addExp(state, baseExp);
  return { ok: true, tool, rewardCoins, exp: Math.round(baseExp * cfg.expMultiplier), leveledUp: lvl.leveledUp, levelUpInfo: lvl.levelUpInfo };
}

export const BARN_SILO_UPGRADE_MATERIALS: MaterialId[] = [
  'bolt', 'plank', 'tape',
  'nail', 'screw', 'wood_panel',
];

export const BONUS_DROP_POOL: MaterialId[] = [
  'nail', 'screw', 'wood_panel',
  'bolt', 'plank', 'tape',
  'land_deed', 'mallet', 'marker_stake',
  'axe', 'saw', 'dynamite', 'tnt', 'shovel', 'pickaxe',
];

export function rollBonusDrop(seedVal: number, dropRatePct = 10): MaterialId | null {
  const rate = Math.max(0, Math.min(100, dropRatePct));
  const r = Math.abs(seedVal) % 100;
  if (r < rate) {
    return BONUS_DROP_POOL[Math.abs(Math.floor(seedVal * 7 + 13)) % BONUS_DROP_POOL.length];
  }
  return null;
}

export function computeNextDropThreshold(baseActions = 20, seedVal?: number): number {
  const base = Math.max(3, Math.min(60, Math.round(baseActions || 20)));
  const span = Math.max(1, Math.round(base * 0.2));
  const rand = seedVal !== undefined ? (Math.abs(Math.sin(seedVal * 12.9898)) % 1) : Math.random();
  const offset = Math.round((rand * 2 - 1) * span);
  return Math.max(3, base + offset);
}

export function ensureMaterialDropTracker(state: SaveState, dayKey: string): NonNullable<SaveState['materialDropTracker']> {
  const cfg = getEffectiveEconomyConfig(state);
  const baseActions = cfg.actionsPerDrop ?? 20;
  if (!state.materialDropTracker || state.materialDropTracker.dayKey !== dayKey) {
    state.materialDropTracker = {
      dayKey,
      actionsCount: 0,
      dropsToday: 0,
      nextDropAtActions: computeNextDropThreshold(baseActions),
    };
  }
  if (!state.materialDropTracker.nextDropAtActions || state.materialDropTracker.nextDropAtActions < 3) {
    state.materialDropTracker.nextDropAtActions = computeNextDropThreshold(baseActions);
  }
  return state.materialDropTracker;
}

export function recordFarmingActionAndRollDrop(
  state: SaveState,
  dayKey: string,
  seedVal?: number
): {
  dropped: boolean;
  materialId?: MaterialId;
  dropsToday: number;
  dailyCap: number;
  actionsCount: number;
  nextDropAtActions: number;
  capReached: boolean;
  storageFull: boolean;
} {
  const cfg = getEffectiveEconomyConfig(state);
  const dailyCap = Math.max(10, Math.min(300, Math.round(cfg.dailyDropCap ?? 80)));
  const baseActions = Math.max(3, Math.min(60, Math.round(cfg.actionsPerDrop ?? 20)));
  const tracker = ensureMaterialDropTracker(state, dayKey);

  tracker.actionsCount += 1;
  if (tracker.dropsToday >= dailyCap) {
    return {
      dropped: false,
      dropsToday: tracker.dropsToday,
      dailyCap,
      actionsCount: tracker.actionsCount,
      nextDropAtActions: tracker.nextDropAtActions,
      capReached: true,
      storageFull: false,
    };
  }

  if (tracker.actionsCount >= tracker.nextDropAtActions) {
    // Weighted pick across the 6 Barn/Silo materials (slightly favoring whichever the player has fewest of)
    const ranked = BARN_SILO_UPGRADE_MATERIALS.map((id) => ({
      id,
      have: state.materials[id] || 0,
    }));
    const randVal = seedVal !== undefined ? Math.abs(Math.floor(seedVal)) : Math.floor(Math.random() * 10000);
    const chosen =
      randVal % 3 === 0
        ? ranked.sort((a, b) => a.have - b.have)[randVal % 3].id
        : BARN_SILO_UPGRADE_MATERIALS[randVal % BARN_SILO_UPGRADE_MATERIALS.length];

    const added = addMaterial(state, chosen, 1);
    tracker.actionsCount = 0;
    tracker.nextDropAtActions = computeNextDropThreshold(baseActions, seedVal);
    if (!added) {
      return {
        dropped: false,
        materialId: chosen,
        dropsToday: tracker.dropsToday,
        dailyCap,
        actionsCount: tracker.actionsCount,
        nextDropAtActions: tracker.nextDropAtActions,
        capReached: false,
        storageFull: true,
      };
    }
    tracker.dropsToday += 1;
    return {
      dropped: true,
      materialId: chosen,
      dropsToday: tracker.dropsToday,
      dailyCap,
      actionsCount: tracker.actionsCount,
      nextDropAtActions: tracker.nextDropAtActions,
      capReached: false,
      storageFull: false,
    };
  }

  return {
    dropped: false,
    dropsToday: tracker.dropsToday,
    dailyCap,
    actionsCount: tracker.actionsCount,
    nextDropAtActions: tracker.nextDropAtActions,
    capReached: false,
    storageFull: false,
  };
}

export function getNextMachineSlotCost(currentSlots: number): number {
  // 2->6, 3->9, 4->12, 5->15, 6->18, 7->21, 8->24
  return Math.max(6, currentSlots * 3);
}

export function unlockMachineSlot(
  state: SaveState,
  item: PlacedItem
): { ok: boolean; cost?: number; newSlots?: number; reason?: string } {
  const cur = item.maxSlots ?? 2;
  if (cur >= 9) return { ok: false, reason: 'maxed' };
  const cost = getNextMachineSlotCost(cur);
  if (state.diamonds < cost) return { ok: false, reason: 'no_diamonds' };
  state.diamonds -= cost;
  item.maxSlots = cur + 1;
  return { ok: true, cost, newSlots: cur + 1 };
}

// ============================================================
// MACHINE MASTERY (1–3 STARS)
// ============================================================

export interface MachineMasteryInfo {
  machine: MachineKind;
  producedCount: number;
  totalProdSec: number;
  stars: 0 | 1 | 2 | 3;
  nextTier: (typeof MACHINE_MASTERY_TIERS)[number] | null;
  progress: number; // 0..1 towards next tier (1 when maxed at 3 stars)
  coinBonusMult: number; // 1.1 at 1+ stars
  expBonusMult: number; // 1.15 at 2+ stars
  timeMult: number; // 0.85 at 3 stars
}

export function getMachineForProduct(productId: ProductId): MachineKind | null {
  const recipe = RECIPES.find((r) => r.output === productId);
  return recipe ? recipe.machine : null;
}

export function getMachineMasteryInfo(state: SaveState, machine: MachineKind): MachineMasteryInfo {
  const entry = state.machineMastery?.[machine];
  const producedCount = Math.max(0, Math.floor(entry?.producedCount || 0));
  const totalProdSec = Math.max(0, Number(entry?.totalProdSec) || 0);

  let stars: 0 | 1 | 2 | 3 = 0;
  for (const tier of MACHINE_MASTERY_TIERS) {
    if (producedCount >= tier.requiredProduced || totalProdSec >= tier.requiredProdSec) {
      stars = tier.stars;
    }
  }

  const nextTier = MACHINE_MASTERY_TIERS.find((t) => t.stars > stars) ?? null;
  let progress = 1;
  if (nextTier) {
    const prodRatio = Math.min(1, producedCount / Math.max(1, nextTier.requiredProduced));
    const secRatio = Math.min(1, totalProdSec / Math.max(1, nextTier.requiredProdSec));
    progress = Math.max(prodRatio, secRatio);
  }

  return {
    machine,
    producedCount,
    totalProdSec,
    stars,
    nextTier,
    progress,
    coinBonusMult: stars >= 1 ? 1.1 : 1,
    expBonusMult: stars >= 2 ? 1.15 : 1,
    timeMult: stars >= 3 ? 0.85 : 1,
  };
}

export function recordMachineMastery(
  state: SaveState,
  machine: MachineKind,
  qty: number,
  durationSec: number
): { prevStars: 0 | 1 | 2 | 3; newStars: 0 | 1 | 2 | 3; leveledUp: boolean } {
  const prevStars = getMachineMasteryInfo(state, machine).stars;
  if (!state.machineMastery) state.machineMastery = {};
  const prev: MachineMasteryState = state.machineMastery[machine] || {
    producedCount: 0,
    totalProdSec: 0,
  };
  state.machineMastery[machine] = {
    producedCount: prev.producedCount + Math.max(0, Math.floor(qty)),
    totalProdSec: prev.totalProdSec + Math.max(0, durationSec),
  };
  const newStars = getMachineMasteryInfo(state, machine).stars;
  return { prevStars, newStars, leveledUp: newStars > prevStars };
}

export function getEffectiveRecipeDuration(state: SaveState, recipe: RecipeDef): number {
  const info = getMachineMasteryInfo(state, recipe.machine);
  return Math.max(5, Math.round(recipe.durationSec * info.timeMult));
}

export function getProductMasteryCoinMultiplier(state: SaveState, productId: ProductId): number {
  const machine = getMachineForProduct(productId);
  if (!machine) return 1;
  return getMachineMasteryInfo(state, machine).coinBonusMult;
}

export function getOrderMasteryCoinBonus(state: SaveState, order: FarmOrder): number {
  let bonus = 0;
  for (const req of order.items) {
    const mult = getProductMasteryCoinMultiplier(state, req.productId);
    if (mult > 1) {
      const def = PRODUCTS[req.productId];
      if (def) {
        bonus += Math.max(1, Math.round(def.sellPrice * req.qty * (mult - 1)));
      }
    }
  }
  return bonus;
}

const NPC_PERSONAS: Array<{
  name: string;
  personality: 'generous' | 'balanced' | 'thrifty';
  shirtHex: string;
  hatHex: string;
  ribbonHex: string;
}> = [
  { name: 'น้องพริม', personality: 'generous', shirtHex: '#e66c8a', hatHex: '#f6d56f', ribbonHex: '#4b93d6' },
  { name: 'คุณลุงใจดี', personality: 'generous', shirtHex: '#4b93d6', hatHex: '#e8c166', ribbonHex: '#b83b2a' },
  { name: 'ป้านิด', personality: 'balanced', shirtHex: '#63a85c', hatHex: '#f1cc70', ribbonHex: '#d96b43' },
  { name: 'พี่ต้น', personality: 'thrifty', shirtHex: '#7d68c2', hatHex: '#deb559', ribbonHex: '#2f6a48' },
  { name: 'คุณตาสม', personality: 'balanced', shirtHex: '#d98a3f', hatHex: '#e6c87a', ribbonHex: '#5c3c24' },
  { name: 'ป้าบัว', personality: 'generous', shirtHex: '#48a6b0', hatHex: '#f4d987', ribbonHex: '#e0587a' },
  { name: 'น้องวิน', personality: 'thrifty', shirtHex: '#3f76b8', hatHex: '#eed072', ribbonHex: '#d9534f' },
];

export function getNpcFairPrice(productId: ProductId, qty: number): number {
  return Math.round(PRODUCTS[productId].sellPrice * qty * 1.45 + 6);
}

export function generateNpcVisitor(state: SaveState, seedNum: number): NpcVisitor {
  const s = Math.abs(Math.floor(seedNum));
  const persona = NPC_PERSONAS[s % NPC_PERSONAS.length];
  const owned = (Object.entries(state.inventory) as Array<[ProductId, number]>).filter(
    ([, qty]) => qty >= 1
  );
  const pick: [ProductId, number] =
    owned.length > 0
      ? owned[s % owned.length]
      : ['wheat', 2];
  const prod = pick[0];
  const qty = Math.min(Math.max(1, Math.min(3, pick[1])), 3);
  const baseMarket = PRODUCTS[prod].sellPrice * qty;
  const fair = getNpcFairPrice(prod, qty);

  // Alternate naturally between direct buy offers and price-check inquiries (~45% price_check)
  const inquiryMode = (s + Math.floor(Math.random() * 100)) % 100 < 45 ? 'price_check' : 'buy';

  const willingMult =
    persona.personality === 'generous'
      ? 1.85
      : persona.personality === 'balanced'
        ? 1.62
        : 1.42;
  const maxWillingPrice = Math.max(fair + 4, Math.round(baseMarket * willingMult + 8));

  const offerMult =
    persona.personality === 'generous'
      ? 1.52
      : persona.personality === 'balanced'
        ? 1.4
        : 1.28;
  const coinOffer = Math.max(8, Math.round(baseMarket * offerMult + 6));
  const prodName = PRODUCTS[prod].name;

  const askingText =
    inquiryMode === 'price_check'
      ? persona.personality === 'generous'
        ? `สวัสดีจ้า! ${prodName} ×${qty} ขายเท่าไหร่เอ่ย? อยากซื้อของสดๆ`
        : persona.personality === 'thrifty'
          ? `ขอถามราคาหน่อยครับ ${prodName} ×${qty} เท่าไหร่ดี?`
          : `แวะมาถามราคา ${prodName} ×${qty} จ้า ตั้งราคาได้เลยนะ`
      : persona.personality === 'generous'
        ? `ขอซื้อ ${prodName} ×${qty} ด่วนเลย ให้ราคาพิเศษ!`
        : persona.personality === 'thrifty'
          ? `มี ${prodName} ×${qty} ไหมครับ? ขอลดสักนิดได้ไหม`
          : `สนใจซื้อ ${prodName} ×${qty} จ้า ราคานี้โอเคไหม?`;

  return {
    id: `npc_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    name: persona.name,
    productId: prod,
    qty,
    coinOffer,
    expReward: 6 + qty * 2 + (inquiryMode === 'price_check' ? 3 : 0),
    arrivedAt: state.simTime,
    inquiryMode,
    personality: persona.personality,
    askingText,
    maxWillingPrice,
    counterOffer: null,
    haggled: false,
    shirtHex: persona.shirtHex,
    hatHex: persona.hatHex,
    ribbonHex: persona.ribbonHex,
  };
}

export function haggleNpcVisitor(
  state: SaveState,
  targetExtraPct = 0.18
): {
  ok: boolean;
  outcome: 'accepted' | 'counter' | 'walk_away';
  newOffer?: number;
  message: string;
} {
  const npc = state.npcVisitor;
  if (!npc) return { ok: false, outcome: 'walk_away', message: 'ไม่มีลูกค้าอยู่' };
  if (npc.haggled) {
    return { ok: false, outcome: 'accepted', message: 'ต่อรองไปแล้วหนึ่งครั้ง ขายหรือปฏิเสธได้เลย' };
  }
  npc.haggled = true;
  const desired = Math.round(npc.coinOffer * (1 + targetExtraPct));
  const ceiling = npc.maxWillingPrice ?? Math.round(npc.coinOffer * 1.15);

  if (desired <= ceiling) {
    npc.coinOffer = desired;
    npc.expReward += 3;
    npc.askingText = `ตกลงเลย! งั้นฉันซื้อที่ ${desired} เหรียญนะ`;
    return { ok: true, outcome: 'accepted', newOffer: desired, message: `${npc.name} ตกลงเพิ่มราคาเป็น ${desired} เหรียญ!` };
  }
  if (ceiling > npc.coinOffer) {
    npc.coinOffer = ceiling;
    npc.counterOffer = ceiling;
    npc.askingText = `สู้เต็มที่ได้แค่ ${ceiling} เหรียญนะ ขายไหมเอ่ย?`;
    return { ok: true, outcome: 'counter', newOffer: ceiling, message: `${npc.name} ต่อรองกลับที่ ${ceiling} เหรียญ` };
  }
  return { ok: false, outcome: 'walk_away', message: `${npc.name} บอกว่าแพงเกินไป ขอกลับก่อนนะ` };
}

export function quoteNpcPrice(
  state: SaveState,
  quotedPrice: number
): {
  outcome: 'deal' | 'counter' | 'too_high' | 'missing_item';
  coins?: number;
  exp?: number;
  counterPrice?: number;
  leveledUp?: boolean;
  message: string;
} {
  const npc = state.npcVisitor;
  if (!npc) return { outcome: 'too_high', message: 'ไม่มีลูกค้าอยู่' };
  const cleanPrice = Math.max(1, Math.round(quotedPrice));
  const ceiling = npc.maxWillingPrice ?? getNpcFairPrice(npc.productId, npc.qty) + 4;
  const have = state.inventory[npc.productId] || 0;

  if (cleanPrice <= ceiling) {
    if (have < npc.qty) {
      return { outcome: 'missing_item', message: 'สินค้าในคลังไม่พอขายให้ลูกค้า' };
    }
    const prevOffer = npc.coinOffer;
    npc.coinOffer = cleanPrice;
    const isGreatDeal = cleanPrice <= Math.round(getNpcFairPrice(npc.productId, npc.qty) * 0.96);
    if (isGreatDeal) npc.expReward += 5;
    const res = acceptNpcVisitor(state);
    if (res.ok && res.coins !== undefined) {
      return {
        outcome: 'deal',
        coins: res.coins,
        exp: res.exp,
        leveledUp: res.leveledUp,
        message: isGreatDeal
          ? `ราคาน่ารักมาก! รับ ${res.coins} เหรียญ + โบนัส XP`
          : `ตกลงซื้อที่ ${res.coins} เหรียญทันที!`,
      };
    }
    npc.coinOffer = prevOffer;
    return { outcome: 'missing_item', message: 'สินค้าในคลังไม่พอขายให้ลูกค้า' };
  }

  // If player asked moderately above ceiling (within +28%), AI counters cleanly instead of leaving
  if (cleanPrice <= Math.round(ceiling * 1.28) && !npc.haggled) {
    npc.haggled = true;
    npc.inquiryMode = 'buy';
    npc.coinOffer = ceiling;
    npc.counterOffer = ceiling;
    npc.askingText = `แหม แพงไปนิดนึงนะ ขอเป็น ${ceiling} เหรียญได้ไหม?`;
    return {
      outcome: 'counter',
      counterPrice: ceiling,
      message: `${npc.name} ขอต่อรองลงเหลือ ${ceiling} เหรียญ`,
    };
  }

  return {
    outcome: 'too_high',
    message: `${npc.name}: ราคา ${cleanPrice} สูงเกินงบไว้เดี๋ยวแวะมาใหม่นะ!`,
  };
}

export function acceptNpcVisitor(
  state: SaveState
): { ok: boolean; coins?: number; exp?: number; leveledUp?: boolean; reason?: string } {
  const npc = state.npcVisitor;
  if (!npc) return { ok: false, reason: 'no_npc' };
  if (!consumeProduct(state, npc.productId, npc.qty)) {
    return { ok: false, reason: 'missing_item' };
  }
  const cfg = getEffectiveEconomyConfig(state);
  const visCoinMult = cfg.visitorCoinMultiplier ?? 1;
  const visExpMult = cfg.visitorExpMultiplier ?? 1;
  const masteryMult = getProductMasteryCoinMultiplier(state, npc.productId);
  const coinsEarned = Math.round(npc.coinOffer * cfg.coinMultiplier * visCoinMult * masteryMult);
  state.coins += coinsEarned;
  state.stats.coinsEarned += coinsEarned;
  state.stats.npcTrades = (state.stats.npcTrades || 0) + 1;
  const baseExp = Math.max(5, Math.round((npc.expReward || 5) * visExpMult));
  const lvl = addExp(state, baseExp);
  state.npcVisitor = null;
  return { ok: true, coins: coinsEarned, exp: Math.round(baseExp * cfg.expMultiplier), leveledUp: lvl.leveledUp };
}

export function resolvePlaceableDef(kind: PlaceableKind | string): import('./types').PlaceableDef | undefined {
  if (kind in PLACEABLES) return PLACEABLES[kind as PlaceableKind];
  if (isStudioPlaceableKind(kind)) {
    const def = getStudioPlaceableDef(kind);
    if (!def) return undefined;
    return {
      kind: def.kind as PlaceableKind,
      name: def.name,
      nameEn: def.nameEn,
      shopTab: def.shopTab,
      width: def.width,
      depth: def.depth,
      cost: def.cost,
      currency: def.currency,
      unlockLevel: def.unlockLevel,
      rotatable: def.rotatable,
      storable: def.storable,
      accountBound: def.accountBound,
      desc: def.desc,
      color: def.color,
    };
  }
  return undefined;
}

export function getFootprint(kind: PlaceableKind, rotation: number): { w: number; d: number } {
  const def = resolvePlaceableDef(kind);
  const w = def?.width ?? 1;
  const d = def?.depth ?? 1;
  const rot = ((Math.round(rotation) % 4) + 4) % 4;
  if (rot % 2 === 1) {
    return { w: d, d: w };
  }
  return { w, d };
}

export function isRoadTile(z: number): boolean {
  return z >= ROAD_Z_MIN && z <= ROAD_Z_MAX;
}

export function getZoneAt(x: number, z: number): ZoneId | null {
  if (isRoadTile(z)) return null;
  for (const zone of ZONES) {
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      return zone.id;
    }
  }
  return null;
}

export function isTileUnlocked(x: number, z: number, unlockedZones: ZoneId[]): boolean {
  if (isRoadTile(z)) return false;
  const zoneId = getZoneAt(x, z);
  return zoneId !== null && unlockedZones.includes(zoneId);
}

export function areZonesAdjacent(a: ZoneDef, b: ZoneDef): boolean {
  const overlapX = a.minX <= b.maxX && a.maxX >= b.minX;
  const overlapZ = a.minZ <= b.maxZ && a.maxZ >= b.minZ;
  const touchX = a.maxX + 1 === b.minX || b.maxX + 1 === a.minX;
  const touchZ = a.maxZ + 1 === b.minZ || b.maxZ + 1 === a.minZ;
  return (touchX && overlapZ) || (touchZ && overlapX);
}

export function hasUnlockedMainRoadsideZone(state: Pick<SaveState, 'unlockedZones'>): boolean {
  return ZONES.some(
    (z) => (z.side ?? 'main') === 'main' && z.isRoadside && state.unlockedZones.includes(z.id)
  );
}

export interface ZoneEligibilityResult {
  eligible: boolean;
  reason?: 'not_found' | 'already_unlocked' | 'level_locked' | 'need_main_roadside' | 'not_adjacent';
  message?: string;
  messageEn?: string;
}

export function checkZoneUnlockEligibility(
  state: Pick<SaveState, 'level' | 'unlockedZones' | 'economyConfig'>,
  zoneId: ZoneId
): ZoneEligibilityResult {
  const def = ZONES.find((z) => z.id === zoneId);
  if (!def) {
    return { eligible: false, reason: 'not_found', message: 'ไม่พบโซนพื้นที่นี้', messageEn: 'Zone not found' };
  }
  if (state.unlockedZones.includes(zoneId)) {
    return { eligible: false, reason: 'already_unlocked', message: 'ปลดล็อกพื้นที่นี้แล้ว', messageEn: 'Zone already unlocked' };
  }
  if (state.economyConfig?.unlockAllAreasOverride) {
    return { eligible: true };
  }

  const side = def.side ?? 'main';
  if (side === 'across_road') {
    const mainRoadOk = hasUnlockedMainRoadsideZone(state) || state.level >= 22;
    if (!mainRoadOk) {
      return {
        eligible: false,
        reason: 'need_main_roadside',
        message: 'ต้องปลดล็อกพื้นที่ติดถนนฝั่งฟาร์มหลักก่อน (หรือถึงเลเวล 22)',
        messageEn: 'Unlock a roadside zone on the main farm first (or reach Level 22)',
      };
    }
    const adjacentUnlockedAcross = ZONES.some(
      (z) =>
        z.id !== def.id &&
        z.side === 'across_road' &&
        state.unlockedZones.includes(z.id) &&
        areZonesAdjacent(def, z)
    );
    if (!def.isRoadside && !adjacentUnlockedAcross) {
      return {
        eligible: false,
        reason: 'not_adjacent',
        message: 'ต้องปลดล็อกพื้นที่อีกฝั่งของถนนที่ติดกันก่อน',
        messageEn: 'Unlock an adjacent across-the-road zone first',
      };
    }
  } else {
    const adjacentUnlockedMain = ZONES.some(
      (z) =>
        z.id !== def.id &&
        (z.side ?? 'main') === 'main' &&
        state.unlockedZones.includes(z.id) &&
        areZonesAdjacent(def, z)
    );
    if (!adjacentUnlockedMain) {
      return {
        eligible: false,
        reason: 'not_adjacent',
        message: 'ต้องปลดล็อกพื้นที่ที่ติดกันก่อน',
        messageEn: 'Unlock an adjacent zone first',
      };
    }
  }

  if (state.level < def.unlockLevel) {
    return {
      eligible: false,
      reason: 'level_locked',
      message: `ต้องถึงเลเวล ${def.unlockLevel} เพื่อปลดล็อก ${def.name}`,
      messageEn: `Requires Level ${def.unlockLevel}`,
    };
  }

  return { eligible: true };
}

export function canPlaceItem(
  state: Pick<SaveState, 'items' | 'unlockedZones'>,
  kind: PlaceableKind,
  x: number,
  z: number,
  rotation: number,
  ignoreItemId?: string
): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(z)) return false;
  const { w, d } = getFootprint(kind, rotation);
  if (x < 0 || z < 0 || x + w > GRID_W || z + d > GRID_H) return false;

  // All covered tiles must be non-road and unlocked
  for (let dx = 0; dx < w; dx++) {
    for (let dz = 0; dz < d; dz++) {
      if (isRoadTile(z + dz)) return false;
      if (!isTileUnlocked(x + dx, z + dz, state.unlockedZones)) {
        return false;
      }
    }
  }

  // No overlap with other items
  for (const item of state.items) {
    if (ignoreItemId && item.id === ignoreItemId) continue;
    const other = getFootprint(item.kind, item.rotation);
    const overlapX = x < item.x + other.w && x + w > item.x;
    const overlapZ = z < item.z + other.d && z + d > item.z;
    if (overlapX && overlapZ) return false;
  }

  return true;
}

export function getFenceConnections(
  items: PlacedItem[],
  item: PlacedItem
): { n: boolean; e: boolean; s: boolean; w: boolean } {
  if (item.kind !== 'fence' && item.kind !== 'xmas_fence') return { n: false, e: false, s: false, w: false };
  let n = false;
  let e = false;
  let s = false;
  let w = false;
  for (const other of items) {
    if (other.id === item.id) continue;
    if (other.kind !== 'fence' && other.kind !== 'xmas_fence' && other.kind !== 'arch') continue;
    const fp = getFootprint(other.kind, other.rotation);
    for (let ox = other.x; ox < other.x + fp.w; ox++) {
      for (let oz = other.z; oz < other.z + fp.d; oz++) {
        if (ox === item.x && oz === item.z - 1) n = true;
        if (ox === item.x && oz === item.z + 1) s = true;
        if (ox === item.x + 1 && oz === item.z) e = true;
        if (ox === item.x - 1 && oz === item.z) w = true;
      }
    }
  }
  return { n, e, s, w };
}

export function expRequiredForLevel(level: number): number {
  return Math.floor(50 * Math.pow(Math.max(1, level), 1.85));
}

export function getLevelUnlocks(oldLevel: number, newLevel: number): string[] {
  const unlocks: string[] = [];
  for (const crop of Object.values(CROPS)) {
    if (crop.unlockLevel > oldLevel && crop.unlockLevel <= newLevel) {
      unlocks.push(`เมล็ด${crop.name}`);
    }
  }
  for (const def of Object.values(PLACEABLES)) {
    if (def.shopTab === 'landmark') continue;
    if (def.unlockLevel > oldLevel && def.unlockLevel <= newLevel) {
      unlocks.push(def.name);
    }
  }
  for (const z of ZONES) {
    if (z.unlockLevel > oldLevel && z.unlockLevel <= newLevel) {
      unlocks.push(`โซน${z.name}`);
    }
  }
  for (const sz of SPECIAL_ZONES) {
    if (sz.unlockLevel > oldLevel && sz.unlockLevel <= newLevel) {
      unlocks.push(`⭐ ${sz.name} (${sz.nameEn})`);
    }
  }
  return unlocks;
}

export function addExp(
  state: SaveState,
  amount: number
): { leveledUp: boolean; newLevel: number; levelUpInfo?: LevelUpInfo } {
  const cfg = getEffectiveEconomyConfig(state);
  const scaled = Math.max(0, Math.round(amount * cfg.expMultiplier));
  state.exp += scaled;
  const oldLevel = state.level;
  let leveledUp = false;
  let coinsReward = 0;
  let diamondsReward = 0;
  while (state.exp >= expRequiredForLevel(state.level)) {
    state.exp -= expRequiredForLevel(state.level);
    state.level += 1;
    const c = state.level * 50;
    // Reward +1 to +5 Diamonds scaling smoothly with level milestone
    const d = state.level % 5 === 0 ? 5 : Math.min(5, Math.max(1, 1 + Math.floor(state.level / 6)));
    coinsReward += c;
    diamondsReward += d;
    state.coins += c;
    state.diamonds = (state.diamonds || 0) + d;
    leveledUp = true;
  }
  return {
    leveledUp,
    newLevel: state.level,
    levelUpInfo: leveledUp
      ? {
          oldLevel,
          newLevel: state.level,
          coinsReward,
          diamondsReward,
          unlocks: getLevelUnlocks(oldLevel, state.level),
        }
      : undefined,
  };
}

export function ensureDailyQuestDay(state: SaveState, dayKey: string) {
  if (state.dailyQuestDayKey !== dayKey) {
    state.dailyQuestDayKey = dayKey;
    state.dailyQuestProgress = {};
    state.dailyQuestClaimed = [];
    state.dailyBonusClaimed = false;
  }
  if (!state.dailyQuestProgress) state.dailyQuestProgress = {};
  if (!state.dailyQuestClaimed) state.dailyQuestClaimed = [];
  if (!state.achievementsClaimed) state.achievementsClaimed = [];
}

export function claimDailyCompletionBonus(
  state: SaveState,
  dayKey: string
): { ok: boolean; coins?: number; diamonds?: number; exp?: number; levelUpInfo?: LevelUpInfo; reason?: string } {
  ensureDailyQuestDay(state, dayKey);
  if (state.dailyBonusClaimed) return { ok: false, reason: 'claimed' };
  const threshold = FARM_BALANCE_CONFIG.dailyQuests.completionBonusThreshold;
  if ((state.dailyQuestClaimed?.length || 0) < threshold) {
    return { ok: false, reason: 'incomplete' };
  }
  const reward = FARM_BALANCE_CONFIG.dailyQuests.completionBonusReward;
  state.dailyBonusClaimed = true;
  state.coins += reward.coins;
  state.diamonds = (state.diamonds || 0) + reward.diamonds;
  const lvl = addExp(state, reward.exp);
  return {
    ok: true,
    coins: reward.coins,
    diamonds: reward.diamonds,
    exp: reward.exp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function recordQuestMetric(state: SaveState, metric: QuestMetric, delta: number, dayKey?: string) {
  if (dayKey) ensureDailyQuestDay(state, dayKey);
  if (!state.dailyQuestProgress) state.dailyQuestProgress = {};
  state.dailyQuestProgress[metric] = (state.dailyQuestProgress[metric] || 0) + delta;
}

export function claimDailyQuest(
  state: SaveState,
  questId: string,
  dayKey: string
): { ok: boolean; coins?: number; diamonds?: number; exp?: number; levelUpInfo?: LevelUpInfo; reason?: string } {
  ensureDailyQuestDay(state, dayKey);
  const def = DAILY_QUEST_DEFS.find((q) => q.id === questId);
  if (!def) return { ok: false, reason: 'not_found' };
  if (state.dailyQuestClaimed!.includes(questId)) return { ok: false, reason: 'claimed' };
  const prog = state.dailyQuestProgress![def.metric] || 0;
  if (prog < def.target) return { ok: false, reason: 'incomplete' };

  state.dailyQuestClaimed!.push(questId);
  state.coins += def.coinReward;
  state.diamonds = (state.diamonds || 0) + def.diamondReward;
  const lvl = addExp(state, def.expReward);
  return {
    ok: true,
    coins: def.coinReward,
    diamonds: def.diamondReward,
    exp: def.expReward,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function claimAchievement(
  state: SaveState,
  achId: string
): { ok: boolean; coins?: number; diamonds?: number; exp?: number; levelUpInfo?: LevelUpInfo; reason?: string } {
  if (!state.achievementsClaimed) state.achievementsClaimed = [];
  const def = ACHIEVEMENT_DEFS.find((a) => a.id === achId);
  if (!def) return { ok: false, reason: 'not_found' };
  if (state.achievementsClaimed.includes(achId)) return { ok: false, reason: 'claimed' };
  const prog = state.stats[def.metric] || 0;
  if (prog < def.target) return { ok: false, reason: 'incomplete' };

  state.achievementsClaimed.push(achId);
  state.coins += def.coinReward;
  state.diamonds = (state.diamonds || 0) + def.diamondReward;
  const lvl = addExp(state, def.expReward);
  return {
    ok: true,
    coins: def.coinReward,
    diamonds: def.diamondReward,
    exp: def.expReward,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function harvestOrchardTree(
  state: SaveState,
  item: PlacedItem
): {
  ok: boolean;
  productId?: ProductId;
  qty?: number;
  exp?: number;
  leveledUp?: boolean;
  levelUpInfo?: LevelUpInfo;
  reason?: string;
} {
  const def = resolvePlaceableDef(item.kind);
  if (!def?.fruitProduct || !def.fruitDurationSec) return { ok: false, reason: 'not_orchard' };
  if (!item.orchard) item.orchard = { readyAt: state.simTime - 1, harvestCount: 0 };
  if (state.simTime < item.orchard.readyAt) return { ok: false, reason: 'growing' };
  const qty = 2;
  if (!addProduct(state, def.fruitProduct, qty)) {
    return { ok: false, reason: 'barn_full' };
  }
  item.orchard.readyAt = state.simTime + def.fruitDurationSec;
  item.orchard.harvestCount += 1;
  state.stats.fruitHarvests = (state.stats.fruitHarvests || 0) + 1;
  const expGain = def.fruitExp ?? 8;
  const lvl = addExp(state, expGain);
  return {
    ok: true,
    productId: def.fruitProduct,
    qty,
    exp: expGain,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function getStorageUsed(state: SaveState, storage: StorageType): number {
  let total = 0;
  if (storage === 'silo') {
    // ยุ้งฉาง (Silo): เก็บอุปกรณ์และชิ้นส่วนสำหรับอัปเกรดต่างๆ
    for (const qty of Object.values(state.materials || {})) {
      if (qty && qty > 0) total += qty;
    }
    return total;
  }
  // โรงนา (Barn): เก็บพืชผล ผลไม้ ผลผลิตสัตว์ และอาหารแปรรูปทั้งหมด
  for (const [id, qty] of Object.entries(state.inventory || {})) {
    if (PRODUCTS[id as ProductId] && qty && qty > 0) {
      total += qty;
    }
  }
  return total;
}

export function getStorageCapacity(state: SaveState, storage: StorageType): number {
  return storage === 'silo' ? state.siloCapacity : state.barnCapacity;
}

export function getUpgradeCost(currentCapacity: number, storage: StorageType = 'barn'): number {
  if (storage === 'silo') {
    return Math.round(50 + Math.max(0, currentCapacity - 30) * 3.0);
  }
  return Math.round(70 + Math.max(0, currentCapacity - 80) * 2.5);
}

export function getStoragePartsUpgradeSpec(
  storage: StorageType,
  tier = 0
): {
  gain: number;
  tier: number;
  requiredEach: number;
  parts: Partial<Record<MaterialId, number>>;
} {
  const safeTier = Math.max(0, Math.floor(tier));
  const requiredEach = safeTier + 1;
  if (storage === 'silo') {
    return {
      gain: 25,
      tier: safeTier,
      requiredEach,
      parts: { nail: requiredEach, screw: requiredEach, wood_panel: requiredEach },
    };
  }
  return {
    gain: 30,
    tier: safeTier,
    requiredEach,
    parts: { bolt: requiredEach, plank: requiredEach, tape: requiredEach },
  };
}

export function getStorageUpgradeTier(state: SaveState, storage: StorageType): number {
  return Math.max(0, Math.floor(storage === 'silo' ? state.siloUpgradeTier || 0 : state.barnUpgradeTier || 0));
}

export function getMissingMaterialsDiamondCost(
  state: SaveState,
  reqs: Partial<Record<MaterialId, number>>
): { missingCost: number; missingList: Array<{ id: MaterialId; missing: number; diamondCost: number }> } {
  let missingCost = 0;
  const missingList: Array<{ id: MaterialId; missing: number; diamondCost: number }> = [];
  for (const [mid, need] of Object.entries(reqs)) {
    if (!need || need <= 0) continue;
    const id = mid as MaterialId;
    const have = state.materials[id] || 0;
    if (have < need) {
      const missing = need - have;
      const unitCost = MATERIALS[id]?.diamondCost ?? 3;
      const cost = missing * unitCost;
      missingCost += cost;
      missingList.push({ id, missing, diamondCost: cost });
    }
  }
  return { missingCost, missingList };
}

export function canUpgradeStorageWithParts(state: SaveState, storage: StorageType): boolean {
  const spec = getStoragePartsUpgradeSpec(storage, getStorageUpgradeTier(state, storage));
  return Object.entries(spec.parts).every(
    ([mid, need]) => (state.materials[mid as MaterialId] || 0) >= (need || 0)
  );
}

export function upgradeStorageWithCoins(
  state: SaveState,
  storage: StorageType
): { ok: boolean; cost?: number; gain?: number; newCap?: number; reason?: string } {
  const current = getStorageCapacity(state, storage);
  const cost = getUpgradeCost(current, storage);
  if (state.coins < cost) return { ok: false, cost, reason: 'no_coins' };
  const gain = 20;
  state.coins -= cost;
  if (storage === 'silo') {
    state.siloCapacity += gain;
    return { ok: true, cost, gain, newCap: state.siloCapacity };
  }
  state.barnCapacity += gain;
  return { ok: true, cost, gain, newCap: state.barnCapacity };
}

export function upgradeStorageWithParts(
  state: SaveState,
  storage: StorageType,
  useDiamondsForMissing = false
): { ok: boolean; gain?: number; newCap?: number; newTier?: number; diamondsSpent?: number; reason?: string } {
  const curTier = getStorageUpgradeTier(state, storage);
  const spec = getStoragePartsUpgradeSpec(storage, curTier);
  const { missingCost } = getMissingMaterialsDiamondCost(state, spec.parts);
  if (missingCost > 0) {
    if (!useDiamondsForMissing) return { ok: false, reason: 'missing_parts' };
    if ((state.diamonds || 0) < missingCost) return { ok: false, reason: 'no_diamonds' };
    state.diamonds -= missingCost;
  }
  for (const [mid, need] of Object.entries(spec.parts)) {
    if (!need) continue;
    const have = state.materials[mid as MaterialId] || 0;
    const take = Math.min(have, need);
    const next = have - take;
    if (next <= 0) delete state.materials[mid as MaterialId];
    else state.materials[mid as MaterialId] = next;
  }
  const nextTier = curTier + 1;
  if (storage === 'silo') {
    state.siloCapacity += spec.gain;
    state.siloUpgradeTier = nextTier;
    return { ok: true, gain: spec.gain, newCap: state.siloCapacity, newTier: nextTier, diamondsSpent: missingCost };
  }
  state.barnCapacity += spec.gain;
  state.barnUpgradeTier = nextTier;
  return { ok: true, gain: spec.gain, newCap: state.barnCapacity, newTier: nextTier, diamondsSpent: missingCost };
}

export function addMaterial(
  state: SaveState,
  materialId: MaterialId,
  qty: number,
  allowOverflow = false
): boolean {
  if (qty <= 0) return false;
  if (!allowOverflow) {
    const used = getStorageUsed(state, 'silo');
    const cap = getStorageCapacity(state, 'silo');
    if (used + qty > cap) return false;
  }
  state.materials[materialId] = (state.materials[materialId] || 0) + qty;
  return true;
}

export function addProduct(state: SaveState, productId: ProductId, qty: number): boolean {
  const def = PRODUCTS[productId];
  if (!def || qty <= 0) return false;
  const used = getStorageUsed(state, 'barn');
  const cap = getStorageCapacity(state, 'barn');
  if (used + qty > cap) return false;
  state.inventory[productId] = (state.inventory[productId] || 0) + qty;
  return true;
}

export function consumeProduct(state: SaveState, productId: ProductId, qty: number): boolean {
  const have = state.inventory[productId] || 0;
  if (have < qty || qty < 0) return false;
  const next = have - qty;
  if (next === 0) delete state.inventory[productId];
  else state.inventory[productId] = next;
  return true;
}

export function getCropStage(
  plot: PlacedItem['plot'],
  simTime: number
): { stage: 0 | 1 | 2 | 3; progress: number; remaining: number } {
  if (!plot) return { stage: 0, progress: 0, remaining: 0 };
  const total = Math.max(1, plot.readyAt - plot.plantedAt);
  const elapsed = Math.max(0, simTime - plot.plantedAt);
  const progress = Math.min(1, elapsed / total);
  const remaining = Math.max(0, plot.readyAt - simTime);
  if (simTime >= plot.readyAt) return { stage: 3, progress: 1, remaining: 0 };
  if (progress >= 0.5) return { stage: 2, progress, remaining };
  return { stage: 1, progress, remaining };
}

export function plantCropOnPlot(
  state: SaveState,
  item: PlacedItem,
  cropId: CropId,
  weatherId: WeatherId = 'spring',
  rng: () => number = Math.random
): { ok: boolean; mutation?: MutationTier; reason?: string } {
  if (item.kind !== 'plot') return { ok: false, reason: 'not_plot' };
  if (item.plot) return { ok: false, reason: 'occupied' };
  const crop = CROPS[cropId];
  if (state.level < crop.unlockLevel) return { ok: false, reason: 'locked' };
  if (state.coins < crop.seedCost) return { ok: false, reason: 'no_coins' };

  state.coins -= crop.seedCost;

  // คำนวณเวลาโตและสุ่มสถานะกลายพันธุ์ตามสภาพอากาศจริง
  let growSeconds = crop.growSeconds;
  let mutation: MutationTier = 1;
  if (cropId in FARM_BALANCE_CONFIG.crops) {
    const bId = cropId as BalancedCropId;
    mutation = rollCropMutation(FARM_BALANCE_CONFIG, bId, weatherId, rng);
    growSeconds = calculateCropHarvestStats(FARM_BALANCE_CONFIG, bId, weatherId, mutation).actualGrowSeconds;
  } else {
    const weather = FARM_BALANCE_CONFIG.weathers[weatherId];
    growSeconds = Math.max(8, Math.round(crop.growSeconds * weather.growthTimeMultiplier));
    const rarityBase = crop.rarity === 'epic' ? 0.3 : crop.rarity === 'rare' ? 0.2 : 0.1;
    const chance = Math.min(0.85, rarityBase + weather.mutationChanceBonus);
    if (rng() < chance) {
      const r = rng();
      mutation = r < 0.6 ? 2 : r < 0.9 ? 3 : 4;
    }
  }

  item.plot = {
    cropId,
    plantedAt: state.simTime,
    readyAt: state.simTime + growSeconds,
    mutation,
  };
  return { ok: true, mutation };
}

export function buyFertilizer(
  state: SaveState,
  fertId: FertilizerId,
  qty = 1
): { ok: boolean; qty?: number; totalCost?: number; reason?: string } {
  const def = FERTILIZERS[fertId];
  const count = Math.max(1, Math.floor(qty));
  if (state.level < def.unlockLevel) return { ok: false, reason: 'locked' };
  const totalCost = def.cost * count;
  if (state.coins < totalCost) return { ok: false, reason: 'no_coins' };
  state.coins -= totalCost;
  if (!state.fertilizers) state.fertilizers = {};
  state.fertilizers[fertId] = (state.fertilizers[fertId] || 0) + count;
  return { ok: true, qty: count, totalCost };
}

export function applyFertilizerToPlot(
  state: SaveState,
  item: PlacedItem,
  fertId: FertilizerId,
  rng: () => number = Math.random
): { ok: boolean; instantReady?: boolean; upgradedMutation?: 1 | 2 | 3 | 4; savedSec?: number; reason?: string } {
  if (item.kind !== 'plot' || !item.plot) return { ok: false, reason: 'empty' };
  const remaining = Math.max(0, item.plot.readyAt - state.simTime);
  if (remaining <= 0) return { ok: false, reason: 'already_ready' };
  const owned = state.fertilizers?.[fertId] || 0;
  if (owned <= 0) return { ok: false, reason: 'no_stock' };

  const def = FERTILIZERS[fertId];
  state.fertilizers![fertId] = owned - 1;
  if (state.fertilizers![fertId] === 0) delete state.fertilizers![fertId];

  let savedSec = 0;
  if (def.speedCutPct >= 1) {
    savedSec = Math.ceil(remaining);
    item.plot.readyAt = state.simTime;
  } else {
    const cut = remaining * def.speedCutPct;
    savedSec = Math.ceil(cut);
    item.plot.readyAt = Math.max(state.simTime, item.plot.readyAt - cut);
  }
  item.plot.fertilized = fertId;

  let upgradedMutation: 1 | 2 | 3 | 4 | undefined;
  if (def.guaranteeMutation) {
    const cur = item.plot.mutation ?? 1;
    const roll = rng();
    const rolled: 2 | 3 | 4 = roll < 0.55 ? 2 : roll < 0.88 ? 3 : 4;
    item.plot.mutation = (rolled > cur ? rolled : Math.min(4, cur + 1)) as 2 | 3 | 4;
    upgradedMutation = item.plot.mutation;
  }

  return {
    ok: true,
    instantReady: item.plot.readyAt <= state.simTime,
    upgradedMutation,
    savedSec,
  };
}

export function applyFertilizerToAllPlots(
  state: SaveState,
  fertId: FertilizerId
): { ok: boolean; appliedCount: number; instantReadyCount: number; reason?: string } {
  const stock = state.fertilizers?.[fertId] || 0;
  if (stock <= 0) return { ok: false, appliedCount: 0, instantReadyCount: 0, reason: 'no_stock' };
  const growing = state.items.filter(
    (it) => it.kind === 'plot' && it.plot && state.simTime < it.plot.readyAt
  );
  if (growing.length === 0) return { ok: false, appliedCount: 0, instantReadyCount: 0, reason: 'no_growing' };

  let appliedCount = 0;
  let instantReadyCount = 0;
  for (const it of growing) {
    if ((state.fertilizers?.[fertId] || 0) <= 0) break;
    const res = applyFertilizerToPlot(state, it, fertId);
    if (res.ok) {
      appliedCount += 1;
      if (res.instantReady) instantReadyCount += 1;
    }
  }
  return { ok: appliedCount > 0, appliedCount, instantReadyCount };
}

export function harvestPlot(
  state: SaveState,
  item: PlacedItem,
  weatherId: WeatherId = 'spring'
): {
  ok: boolean;
  cropId?: CropId;
  qty?: number;
  exp?: number;
  mutation?: MutationTier;
  mutationLabel?: string;
  bonusCoins?: number;
  leveledUp?: boolean;
  levelUpInfo?: LevelUpInfo;
  bonusDrop?: MaterialId | null;
  reason?: string;
} {
  if (item.kind !== 'plot' || !item.plot) return { ok: false, reason: 'empty' };
  if (state.simTime < item.plot.readyAt) return { ok: false, reason: 'growing' };
  const crop = CROPS[item.plot.cropId];
  const mutation: MutationTier = item.plot.mutation ?? 1;
  const qty = 2; // Harvest 2 units per plot (feels rewarding like Hay Day!)
  if (!addProduct(state, crop.id, qty)) {
    return { ok: false, reason: 'barn_full' };
  }
  item.plot = null;
  state.stats.harvests += 1;
  if (crop.id === 'wheat') {
    state.stats.wheatHarvests = (state.stats.wheatHarvests || 0) + 1;
  }

  const cfg = getEffectiveEconomyConfig(state);
  let expGain = crop.exp;
  let bonusCoins = 0;
  if (crop.id in FARM_BALANCE_CONFIG.crops) {
    const stats = calculateCropHarvestStats(
      FARM_BALANCE_CONFIG,
      crop.id as BalancedCropId,
      weatherId,
      mutation
    );
    expGain = stats.exp;
    if (mutation > 1) {
      // ให้เหรียญส่วนต่างของสถานะกลายพันธุ์ x2..x4 ทันทีตอนเก็บเกี่ยว
      bonusCoins = Math.max(0, stats.sellPrice - crop.sellPrice);
    }
  } else {
    const weather = FARM_BALANCE_CONFIG.weathers[weatherId];
    expGain = Math.round(crop.exp * weather.expMultiplier * (1 + (mutation - 1) * 0.25));
    if (mutation > 1) {
      bonusCoins = Math.round(crop.sellPrice * (mutation - 1) * weather.coinBonusMult);
    }
  }

  if (mutation > 1) {
    state.stats.mutationsFound = (state.stats.mutationsFound || 0) + 1;
  }
  bonusCoins = Math.round(bonusCoins * cfg.coinMultiplier);
  if (bonusCoins > 0) {
    state.coins += bonusCoins;
    state.stats.coinsEarned += bonusCoins;
  }

  const lvl = addExp(state, expGain);
  let bonusDrop = rollBonusDrop(state.stats.harvests * 37 + Math.floor(Math.random() * 100), cfg.dropRatePct);
  if (bonusDrop && !addMaterial(state, bonusDrop, 1)) {
    bonusDrop = null;
  }
  return {
    ok: true,
    cropId: crop.id,
    qty,
    exp: Math.round(expGain * cfg.expMultiplier),
    mutation,
    mutationLabel: getMutationLabelForAnyCrop(crop.id, mutation),
    bonusCoins,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
    bonusDrop,
  };
}

export function feedAnimalsInPen(
  state: SaveState,
  item: PlacedItem,
  weatherId: WeatherId = 'spring'
): { ok: boolean; fedCount: number; reason?: string } {
  if (!item.animals || item.animals.length === 0) return { ok: false, fedCount: 0, reason: 'no_animals' };
  const kind = item.animals[0].kind;
  const feedId = ANIMAL_FEED_PRODUCT[kind];
  let fedCount = 0;

  // คำนวณรอบเวลาผลิตจริง (บ่อปลาใช้ fishCycleMultiplier จาก config โดยตรง)
  const duration =
    kind in FARM_BALANCE_CONFIG.animals
      ? calculateGroupYield(FARM_BALANCE_CONFIG, kind as BalancedAnimalId, weatherId, 1).cycleSeconds
      : ANIMAL_DURATION_SEC[kind];

  for (const a of item.animals) {
    if (!a.fed && !a.produced) {
      if ((state.inventory[feedId] || 0) <= 0) {
        if (fedCount === 0) return { ok: false, fedCount: 0, reason: 'no_feed' };
        break;
      }
      consumeProduct(state, feedId, 1);
      a.fed = true;
      a.readyAt = state.simTime + duration;
      fedCount += 1;
    }
  }
  return { ok: fedCount > 0, fedCount, reason: fedCount === 0 ? 'all_busy' : undefined };
}

export function collectAnimalProducts(
  state: SaveState,
  item: PlacedItem,
  weatherId: WeatherId = 'spring'
): {
  ok: boolean;
  productId?: ProductId;
  qty: number;
  exp: number;
  bonusDrop?: MaterialId | null;
  leveledUp: boolean;
  levelUpInfo?: LevelUpInfo;
  reason?: string;
} {
  if (!item.animals || item.animals.length === 0) return { ok: false, qty: 0, exp: 0, leveledUp: false };
  const kind = item.animals[0].kind;
  const prodId = ANIMAL_OUTPUT_PRODUCT[kind];
  let qty = 0;
  for (const a of item.animals) {
    if (a.produced) {
      if (!addProduct(state, prodId, 1)) {
        if (qty === 0) return { ok: false, qty: 0, exp: 0, leveledUp: false, reason: 'barn_full' };
        break;
      }
      a.produced = false;
      a.fed = false;
      a.readyAt = 0;
      qty += 1;
    }
  }
  if (qty === 0) return { ok: false, qty: 0, exp: 0, leveledUp: false, reason: 'none_ready' };

  if (kind === 'fish') {
    state.stats.fishCollected = (state.stats.fishCollected || 0) + qty;
  } else {
    state.stats.animalCollected = (state.stats.animalCollected || 0) + qty;
  }

  // ลุ้นดรอปของอัปเกรดคลัง/ขยายพื้นที่/เครื่องมือ เก็บเข้ายุ้งฉางตามความจุ (8–12% default, tunable)
  const cfg = getEffectiveEconomyConfig(state);
  let bonusDrop: MaterialId | null = null;
  const snowBonus = weatherId === 'snow' ? 4 : 0;
  bonusDrop = rollBonusDrop(Math.floor(Math.random() * 10000), cfg.dropRatePct + snowBonus);
  if (bonusDrop && !addMaterial(state, bonusDrop, 1)) {
    bonusDrop = null;
  }

  const expMult = FARM_BALANCE_CONFIG.weathers[weatherId].expMultiplier;
  const expGain = Math.round(qty * ANIMAL_EXP[kind] * expMult);
  const lvl = addExp(state, expGain);
  return {
    ok: true,
    productId: prodId,
    qty,
    exp: Math.round(expGain * cfg.expMultiplier),
    bonusDrop,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function startProduction(
  state: SaveState,
  item: PlacedItem,
  recipeId: string
): { ok: boolean; reason?: string } {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'no_recipe' };
  if (item.kind !== recipe.machine) return { ok: false, reason: 'wrong_machine' };
  if (state.level < recipe.unlockLevel) return { ok: false, reason: 'locked' };
  if (!item.queue) item.queue = [];
  const cap = item.maxSlots ?? 2;
  if (item.queue.length >= cap) return { ok: false, reason: 'queue_full' };

  // Check ingredients
  for (const [prodId, need] of Object.entries(recipe.inputs)) {
    if ((state.inventory[prodId as ProductId] || 0) < (need || 0)) {
      return { ok: false, reason: 'missing_inputs' };
    }
  }

  for (const [prodId, need] of Object.entries(recipe.inputs)) {
    if (need) consumeProduct(state, prodId as ProductId, need);
  }

  const lastEnd =
    item.queue.length > 0
      ? Math.max(state.simTime, item.queue[item.queue.length - 1].readyAt)
      : state.simTime;

  const effectiveDuration = getEffectiveRecipeDuration(state, recipe);
  item.queue.push({
    id: `job_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    recipeId: recipe.id,
    startedAt: lastEnd,
    readyAt: lastEnd + effectiveDuration,
  });
  return { ok: true };
}

export function collectReadyProduction(
  state: SaveState,
  item: PlacedItem
): {
  ok: boolean;
  collected: Array<{ productId: ProductId; qty: number }>;
  exp: number;
  bonusDrop?: MaterialId | null;
  leveledUp: boolean;
  levelUpInfo?: LevelUpInfo;
  masteryStars?: 0 | 1 | 2 | 3;
  masteryLeveledUp?: boolean;
  reason?: string;
} {
  if (!item.queue || item.queue.length === 0) {
    return { ok: false, collected: [], exp: 0, leveledUp: false, reason: 'empty' };
  }
  const collected: Array<{ productId: ProductId; qty: number }> = [];
  let totalExp = 0;
  let totalProdSec = 0;
  let totalQty = 0;
  const remaining = [];
  let barnFull = false;
  const machineKind = resolvePlaceableDef(item.kind)?.machineKind;
  const expBonusBefore = machineKind ? getMachineMasteryInfo(state, machineKind).expBonusMult : 1;

  for (const job of item.queue) {
    if (state.simTime >= job.readyAt && !barnFull) {
      const recipe = RECIPES.find((r) => r.id === job.recipeId);
      if (!recipe) continue;
      if (!addProduct(state, recipe.output, recipe.outputQty)) {
        barnFull = true;
        remaining.push(job);
        continue;
      }
      collected.push({ productId: recipe.output, qty: recipe.outputQty });
      totalExp += recipe.exp;
      totalQty += recipe.outputQty;
      totalProdSec += Math.max(0, recipe.durationSec);
      state.stats.itemsProduced += recipe.outputQty;
    } else {
      remaining.push(job);
    }
  }

  item.queue = remaining;
  if (collected.length === 0) {
    return {
      ok: false,
      collected: [],
      exp: 0,
      leveledUp: false,
      reason: barnFull ? 'barn_full' : 'working',
    };
  }
  let masteryStars: 0 | 1 | 2 | 3 = 0;
  let masteryLeveledUp = false;
  if (machineKind) {
    const mRes = recordMachineMastery(state, machineKind, totalQty, totalProdSec);
    masteryStars = mRes.newStars;
    masteryLeveledUp = mRes.leveledUp;
  }
  const scaledTotalExp = Math.round(totalExp * expBonusBefore);
  const cfg = getEffectiveEconomyConfig(state);
  let bonusDrop = rollBonusDrop(Math.floor(Math.random() * 10000), cfg.dropRatePct);
  if (bonusDrop && !addMaterial(state, bonusDrop, 1)) {
    bonusDrop = null;
  }
  const lvl = addExp(state, scaledTotalExp);
  return {
    ok: true,
    collected,
    exp: Math.round(scaledTotalExp * cfg.expMultiplier),
    bonusDrop,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
    masteryStars,
    masteryLeveledUp,
  };
}

export function advanceSimulation(state: SaveState, deltaSeconds: number): void {
  if (deltaSeconds <= 0) return;
  const cfg = getEffectiveEconomyConfig(state);
  const growthMult = Math.max(0.25, Math.min(20, cfg.growthSpeedMultiplier ?? 1));
  const prodMult = Math.max(0.25, Math.min(20, cfg.productionSpeedMultiplier ?? 1));
  const extraGrowth = deltaSeconds * (growthMult - 1);
  const extraProd = deltaSeconds * (prodMult - 1);

  state.simTime += deltaSeconds;

  for (const item of state.items) {
    if (extraGrowth !== 0) {
      if (item.plot && item.plot.readyAt > state.simTime) {
        item.plot.readyAt = Math.max(item.plot.plantedAt, item.plot.readyAt - extraGrowth);
      }
      if (item.orchard && item.orchard.readyAt > state.simTime) {
        item.orchard.readyAt = Math.max(0, item.orchard.readyAt - extraGrowth);
      }
    }
    if (item.animals) {
      for (const a of item.animals) {
        if (a.fed && !a.produced) {
          if (extraGrowth !== 0 && a.readyAt > state.simTime) {
            a.readyAt = Math.max(0, a.readyAt - extraGrowth);
          }
          if (state.simTime >= a.readyAt) {
            a.produced = true;
          }
        }
      }
    }
    if (extraProd !== 0 && item.queue && item.queue.length > 0) {
      for (const job of item.queue) {
        if (job.readyAt > state.simTime) {
          job.readyAt = Math.max(job.startedAt, job.readyAt - extraProd);
        }
      }
    }
  }

  // Check roadside sales completion
  for (const slot of state.roadside) {
    if ((slot.productId || slot.materialId) && !slot.sold && state.simTime >= slot.sellsAt) {
      slot.sold = true;
    }
  }
}

export function applyOfflineProgress(state: SaveState, nowMs: number): number {
  const elapsedMs = Math.max(0, nowMs - (state.savedAtMs || nowMs));
  // Cap offline catch-up to 4 hours so numbers stay reasonable
  const elapsedSec = Math.min(elapsedMs / 1000, 4 * 3600);
  if (elapsedSec > 1) {
    advanceSimulation(state, elapsedSec);
  }
  state.savedAtMs = nowMs;
  ensureOrderBoardSlots(state, nowMs);
  refreshExpiredOrderSlots(state, nowMs);
  syncTruckQueueStatus(state, nowMs);
  checkUncleAutoBuyRoadside(state, nowMs);
  return elapsedSec;
}

export function getOrderDiscardCooldownSec(level: number, fastTestMode = false): number {
  // Authentic Hay Day cooldown: 6 min at early levels (1–10), scaling up to 30 min at Level 25+
  let baseSec = 360;
  if (level <= 10) {
    baseSec = 360;
  } else if (level >= 25) {
    baseSec = 1800;
  } else {
    const t = (level - 10) / 15;
    baseSec = Math.round((360 + t * (1800 - 360)) / 60) * 60;
  }
  return fastTestMode ? Math.max(6, Math.round(baseSec / 10)) : baseSec;
}

export function getDiscardSkipDiamondCost(remainingSec: number, fastTestMode = false): number {
  const sec = Math.max(0, remainingSec);
  if (sec <= 0.1) return 0;
  const effectiveSec = fastTestMode ? sec * 10 : sec;
  if (effectiveSec <= 360) return 1;
  if (effectiveSec <= 900) return 2;
  return 3;
}

export function getTruckTripDurationMs(fastTestMode = false): number {
  return fastTestMode ? 1200 : 12000;
}

export function ensureTruckQueue(state: SaveState): NonNullable<SaveState['truckQueue']> {
  if (!state.truckQueue) {
    state.truckQueue = {
      departedAtMs: 0,
      returnsAtMs: 0,
      durationMs: getTruckTripDurationMs(Boolean(state.economyConfig?.fastTestMode)),
      pendingOrders: 0,
      stackedCoins: 0,
      stackedExp: 0,
      stackedMaterials: {},
      stackedVouchers: 0,
      readyToCollect: false,
    };
  }
  if (!state.truckQueue.stackedMaterials) state.truckQueue.stackedMaterials = {};
  return state.truckQueue;
}

export function syncTruckQueueStatus(state: SaveState, nowMs = Date.now()): boolean {
  const q = ensureTruckQueue(state);
  if (q.pendingOrders > 0 && !q.readyToCollect && nowMs >= q.returnsAtMs) {
    q.readyToCollect = true;
    return true;
  }
  return false;
}

export function canFulfillOrder(state: SaveState, order: FarmOrder): boolean {
  return order.items.every((req) => (state.inventory[req.productId] || 0) >= req.qty);
}

export function generateOrder(level: number, seedNum: number, slotIndex?: number): FarmOrder {
  const available: ProductId[] = ['wheat', 'corn', 'egg', 'milk', 'bread', 'apple', 'strawberry'];
  if (level >= 2) available.push('carrot', 'pumpkin', 'golden_wheat', 'fish', 'butter', 'cheese', 'cornbread', 'orange', 'apple_juice', 'orange_juice', 'grilled_corn');
  if (level >= 3) available.push('sugarcane', 'mushroom', 'truffle', 'wool', 'sugar_loaf', 'bacon', 'berry_juice', 'strawberry_cake', 'apple_pie', 'brown_sugar', 'syrup', 'honey_bread', 'berry_smoothie', 'glazed_cake', 'yarn', 'scarf', 'bacon_and_eggs', 'grilled_pumpkin');
  if (level >= 4) available.push('watermelon', 'crystal_melon', 'turkey_egg', 'sweater');

  const safeSeed = Math.abs(Math.floor(seedNum));
  const meta = ORDER_CUSTOMERS[safeSeed % ORDER_CUSTOMERS.length];
  const isSpecialRoll = (safeSeed * 17 + (slotIndex ?? 0) * 31) % 100 < 20;
  const specialType: FarmOrder['specialType'] = isSpecialRoll
    ? safeSeed % 2 === 0
      ? 'double_event'
      : 'jewelry_bar'
    : undefined;

  const itemCount =
    level >= 4 && safeSeed % 3 === 0 ? 3 : level >= 2 && safeSeed % 2 === 0 ? 2 : 1;
  const chosen: ProductId[] = [];
  const items: FarmOrder['items'] = [];

  for (let i = 0; i < itemCount; i++) {
    const idx = Math.abs(safeSeed * 7 + i * 5 + (slotIndex ?? 0) * 3) % available.length;
    let prod = available[idx];
    if (chosen.includes(prod)) prod = available[(idx + 1) % available.length];
    chosen.push(prod);
    const def = PRODUCTS[prod];
    const qty = def.category === 'crop' ? 2 + (Math.abs(safeSeed + i) % 3) : 1 + (Math.abs(safeSeed + i) % 2);
    items.push({ productId: prod, qty });
  }

  let baseVal = 0;
  for (const it of items) {
    baseVal += PRODUCTS[it.productId].sellPrice * it.qty;
  }

  const mult = specialType === 'double_event' ? 2 : specialType === 'jewelry_bar' ? 1.55 : 1;
  const bonusMaterial = isSpecialRoll
    ? BARN_SILO_UPGRADE_MATERIALS[(safeSeed + (slotIndex ?? 0)) % BARN_SILO_UPGRADE_MATERIALS.length]
    : undefined;
  const bonusVouchers = specialType === 'jewelry_bar' ? 1 : undefined;

  return {
    id: `ord_${Date.now()}_${slotIndex ?? 0}_${Math.floor(Math.random() * 99999)}`,
    slotIndex,
    customer: meta.customer,
    customerColor: meta.color,
    customerInitial: meta.initial,
    title:
      specialType === 'double_event'
        ? 'อีเวนต์เหรียญ & EXP ×2!'
        : specialType === 'jewelry_bar'
        ? 'ออเดอร์พิเศษพร้อมบัตรกำนัล!'
        : meta.title,
    items,
    coinReward: Math.round((baseVal * 1.35 + 12) * mult),
    expReward: Math.round((10 + baseVal * 0.25) * mult),
    isSpecial: isSpecialRoll,
    specialType,
    bonusMaterial,
    bonusVouchers,
    createdAtMs: Date.now(),
  };
}

export function ensureOrderBoardSlots(state: SaveState, nowMs = Date.now()): void {
  if (!Array.isArray(state.discardedOrderSlots)) state.discardedOrderSlots = [];
  if (!Array.isArray(state.orders)) state.orders = [];

  // Normalize missing slotIndex on existing orders
  const usedSlots = new Set<number>();
  for (const d of state.discardedOrderSlots) {
    if (d.slotIndex >= 0 && d.slotIndex < ORDER_BOARD_SLOTS) usedSlots.add(d.slotIndex);
  }
  for (let i = 0; i < state.orders.length; i++) {
    const ord = state.orders[i];
    if (typeof ord.slotIndex !== 'number' || ord.slotIndex < 0 || ord.slotIndex >= ORDER_BOARD_SLOTS || usedSlots.has(ord.slotIndex)) {
      let nextSlot = 0;
      while (usedSlots.has(nextSlot) && nextSlot < ORDER_BOARD_SLOTS) nextSlot++;
      ord.slotIndex = nextSlot;
    }
    if (!ord.customerColor || !ord.customerInitial) {
      const found = ORDER_CUSTOMERS.find((c) => c.customer === ord.customer) || ORDER_CUSTOMERS[i % ORDER_CUSTOMERS.length];
      ord.customerColor = ord.customerColor || found.color;
      ord.customerInitial = ord.customerInitial || found.initial;
    }
    usedSlots.add(ord.slotIndex);
  }

  for (let slot = 0; slot < ORDER_BOARD_SLOTS; slot++) {
    if (!usedSlots.has(slot)) {
      state.orders.push(
        generateOrder(state.level, state.stats.ordersCompleted + Math.floor(nowMs / 1000) + slot * 13, slot)
      );
      usedSlots.add(slot);
    }
  }
  state.orders.sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
}

export function refreshExpiredOrderSlots(state: SaveState, nowMs = Date.now()): number {
  if (!Array.isArray(state.discardedOrderSlots) || state.discardedOrderSlots.length === 0) return 0;
  const remaining: typeof state.discardedOrderSlots = [];
  let refreshed = 0;
  for (const d of state.discardedOrderSlots) {
    if (nowMs >= d.expiresAtMs) {
      state.orders.push(
        generateOrder(state.level, state.stats.ordersCompleted + Math.floor(nowMs / 100) + d.slotIndex * 19, d.slotIndex)
      );
      refreshed++;
    } else {
      remaining.push(d);
    }
  }
  if (refreshed > 0) {
    state.discardedOrderSlots = remaining;
    state.orders.sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
  }
  return refreshed;
}

export function discardOrderSlot(
  state: SaveState,
  orderId: string,
  nowMs = Date.now()
): { ok: boolean; slotIndex?: number; cooldownSec?: number; expiresAtMs?: number; reason?: string } {
  ensureOrderBoardSlots(state, nowMs);
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false, reason: 'not_found' };
  const order = state.orders[idx];
  const slotIndex = order.slotIndex ?? idx;
  const fastTest = Boolean(state.economyConfig?.fastTestMode);
  const cooldownSec = getOrderDiscardCooldownSec(state.level, fastTest);
  const expiresAtMs = nowMs + cooldownSec * 1000;

  state.orders.splice(idx, 1);
  if (!Array.isArray(state.discardedOrderSlots)) state.discardedOrderSlots = [];
  state.discardedOrderSlots = state.discardedOrderSlots.filter((d) => d.slotIndex !== slotIndex);
  state.discardedOrderSlots.push({ slotIndex, expiresAtMs, totalCooldownSec: cooldownSec });
  return { ok: true, slotIndex, cooldownSec, expiresAtMs };
}

export function skipDiscardedOrderSlot(
  state: SaveState,
  slotIndex: number,
  nowMs = Date.now()
): { ok: boolean; cost?: number; newOrder?: FarmOrder; reason?: string } {
  if (!Array.isArray(state.discardedOrderSlots)) return { ok: false, reason: 'not_found' };
  const dIdx = state.discardedOrderSlots.findIndex((d) => d.slotIndex === slotIndex);
  if (dIdx === -1) return { ok: false, reason: 'not_found' };
  const slot = state.discardedOrderSlots[dIdx];
  const remSec = Math.max(0, (slot.expiresAtMs - nowMs) / 1000);
  const cost = getDiscardSkipDiamondCost(remSec, Boolean(state.economyConfig?.fastTestMode));
  if ((state.diamonds || 0) < cost) return { ok: false, cost, reason: 'no_diamonds' };

  state.diamonds -= cost;
  state.discardedOrderSlots.splice(dIdx, 1);
  const newOrder = generateOrder(state.level, state.stats.ordersCompleted + Math.floor(nowMs / 10) + slotIndex * 23, slotIndex);
  state.orders.push(newOrder);
  state.orders.sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
  return { ok: true, cost, newOrder };
}

export function refreshAllOrdersNow(state: SaveState, nowMs = Date.now()): FarmOrder[] {
  state.discardedOrderSlots = [];
  const fresh: FarmOrder[] = [];
  for (let slot = 0; slot < ORDER_BOARD_SLOTS; slot++) {
    fresh.push(generateOrder(state.level, Math.floor(nowMs / 10) + slot * 37 + state.stats.ordersCompleted, slot));
  }
  state.orders = fresh;
  return fresh;
}

export function fulfillOrder(
  state: SaveState,
  orderId: string
): { ok: boolean; order?: FarmOrder; leveledUp?: boolean; reason?: string } {
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false, reason: 'not_found' };
  const order = state.orders[idx];
  if (!canFulfillOrder(state, order)) return { ok: false, reason: 'missing_items' };

  for (const req of order.items) {
    consumeProduct(state, req.productId, req.qty);
  }
  const cfg = getEffectiveEconomyConfig(state);
  const masteryBonus = getOrderMasteryCoinBonus(state, order);
  const coinReward = Math.round((order.coinReward + masteryBonus) * cfg.coinMultiplier * (cfg.truckCoinMultiplier ?? 1));
  const scaledExp = Math.round(order.expReward * (cfg.truckExpMultiplier ?? 1));
  state.coins += coinReward;
  state.stats.coinsEarned += coinReward;
  state.stats.ordersCompleted += 1;
  if (order.bonusMaterial) addMaterial(state, order.bonusMaterial, 1);
  if (order.bonusVouchers) state.vouchers = (state.vouchers || 0) + order.bonusVouchers;
  const lvl = addExp(state, scaledExp);

  // Instant replacement on that exact board slot (zero cooldown)
  state.orders[idx] = generateOrder(
    state.level,
    state.stats.ordersCompleted + Math.floor(state.simTime) + (order.slotIndex ?? idx) * 11,
    order.slotIndex ?? idx
  );
  return { ok: true, order: { ...order, coinReward }, leveledUp: lvl.leveledUp };
}

/**
 * Authentic Hay Day "Faster Trucks" queue:
 * - Deducts items & immediately pins a brand-new order slip with zero cooldown
 * - Stacks coins, EXP, bonus upgrade material & vouchers onto the returning truck
 * - Players can keep sending ready orders while the truck is away!
 */
export function sendTruckOrder(
  state: SaveState,
  orderId: string,
  nowMs = Date.now()
): {
  ok: boolean;
  order?: FarmOrder;
  newOrder?: FarmOrder;
  truckQueue?: TruckQueueState;
  startedNewTrip?: boolean;
  reason?: string;
} {
  ensureOrderBoardSlots(state, nowMs);
  syncTruckQueueStatus(state, nowMs);
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false, reason: 'not_found' };
  const order = state.orders[idx];
  if (!canFulfillOrder(state, order)) return { ok: false, reason: 'missing_items' };

  for (const req of order.items) {
    consumeProduct(state, req.productId, req.qty);
  }
  const cfg = getEffectiveEconomyConfig(state);
  const masteryBonus = getOrderMasteryCoinBonus(state, order);
  const coinReward = Math.round((order.coinReward + masteryBonus) * cfg.coinMultiplier * (cfg.truckCoinMultiplier ?? 1));
  const expReward = Math.round(order.expReward * cfg.expMultiplier * (cfg.truckExpMultiplier ?? 1));
  state.stats.ordersCompleted += 1;

  const q = ensureTruckQueue(state);
  const tripDurationMs = getTruckTripDurationMs(Boolean(cfg.fastTestMode));
  const wasIdleOrReady = q.pendingOrders === 0 || q.readyToCollect;

  if (wasIdleOrReady) {
    // Keep any uncollected stack while dispatching a new quick trip so rewards are never lost
    q.departedAtMs = nowMs;
    q.returnsAtMs = nowMs + tripDurationMs;
    q.durationMs = tripDurationMs;
    q.readyToCollect = false;
  }
  q.pendingOrders += 1;
  q.stackedCoins += coinReward;
  q.stackedExp += expReward;
  if (order.bonusMaterial) {
    q.stackedMaterials[order.bonusMaterial] = (q.stackedMaterials[order.bonusMaterial] || 0) + 1;
  }
  if (order.bonusVouchers) {
    q.stackedVouchers += order.bonusVouchers;
  }

  const slotIdx = order.slotIndex ?? idx;
  const newOrder = generateOrder(
    state.level,
    state.stats.ordersCompleted * 17 + Math.floor(nowMs / 100) + slotIdx * 29,
    slotIdx
  );
  state.orders[idx] = newOrder;
  return {
    ok: true,
    order: { ...order, coinReward, expReward },
    newOrder,
    truckQueue: q,
    startedNewTrip: wasIdleOrReady,
  };
}

export function collectTruckRewardStack(
  state: SaveState,
  nowMs = Date.now()
): {
  ok: boolean;
  coins?: number;
  exp?: number;
  materials?: Partial<Record<MaterialId, number>>;
  vouchers?: number;
  ordersCount?: number;
  leveledUp?: boolean;
  reason?: string;
} {
  syncTruckQueueStatus(state, nowMs);
  const q = ensureTruckQueue(state);
  if (q.pendingOrders <= 0) return { ok: false, reason: 'empty' };
  if (!q.readyToCollect && nowMs < q.returnsAtMs) return { ok: false, reason: 'truck_away' };

  const coins = q.stackedCoins;
  const exp = q.stackedExp;
  const vouchers = q.stackedVouchers;
  const materials = { ...q.stackedMaterials };
  const ordersCount = q.pendingOrders;

  state.coins += coins;
  state.stats.coinsEarned += coins;
  if (vouchers > 0) state.vouchers = (state.vouchers || 0) + vouchers;
  for (const [mid, qty] of Object.entries(materials)) {
    if (qty && qty > 0) {
      // Allow bonus reward materials to always fit so players never lose truck rewards
      state.materials[mid as MaterialId] = (state.materials[mid as MaterialId] || 0) + qty;
    }
  }
  // EXP was already scaled by coin/exp multiplier when stacked, so apply directly without double-multiplying
  const prevCfg = state.economyConfig;
  let leveledUp = false;
  if (exp > 0) {
    if (prevCfg) {
      state.economyConfig = { ...prevCfg, expMultiplier: 1 };
    }
    const lvl = addExp(state, exp);
    leveledUp = lvl.leveledUp;
    state.economyConfig = prevCfg;
  }

  q.pendingOrders = 0;
  q.stackedCoins = 0;
  q.stackedExp = 0;
  q.stackedMaterials = {};
  q.stackedVouchers = 0;
  q.readyToCollect = false;
  q.departedAtMs = 0;
  q.returnsAtMs = 0;

  return { ok: true, coins, exp, materials, vouchers, ordersCount, leveledUp };
}

export function exportLayoutJson(state: SaveState): string {
  const payload: LayoutJsonPayload = {
    format: 'sunnyvale_farm_layout_v1',
    exportedAt: new Date().toISOString(),
    items: state.items.map((it) => ({
      kind: it.kind,
      x: it.x,
      z: it.z,
      rotation: it.rotation,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateLayoutJson(
  raw: string,
  unlockedZones: ZoneId[]
): { ok: true; items: PlacedItem[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'รูปแบบ JSON ไม่ถูกต้อง' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'โครงสร้างข้อมูลไม่ถูกต้อง' };
  }
  const obj = parsed as Partial<LayoutJsonPayload>;
  if (!Array.isArray(obj.items) || obj.items.length === 0) {
    return { ok: false, error: 'ไม่พบรายการสิ่งปลูกสร้างในไฟล์ JSON' };
  }

  const nextItems: PlacedItem[] = [];
  const tempState = { items: nextItems, unlockedZones };

  for (let i = 0; i < obj.items.length; i++) {
    const entry = obj.items[i];
    if (!entry || typeof entry.kind !== 'string' || !resolvePlaceableDef(entry.kind)) {
      return { ok: false, error: `พบวัตถุที่ไม่รู้จักที่รายการ ${i + 1}` };
    }
    const kind = entry.kind as PlaceableKind;
    const x = Number(entry.x);
    const z = Number(entry.z);
    const rotation = ((Math.round(Number(entry.rotation) || 0) % 4) + 4) % 4;
    if (!canPlaceItem(tempState, kind, x, z, rotation)) {
      return { ok: false, error: `ตำแหน่งทับซ้อนหรืออยู่นอกเขตที่ปลดล็อก (${kind} @ ${x},${z})` };
    }
    const def = resolvePlaceableDef(kind)!;
    const placed: PlacedItem = {
      id: `imp_${kind}_${i}_${Math.floor(Math.random() * 1000)}`,
      kind,
      x,
      z,
      rotation,
    };
    if (kind === 'plot') placed.plot = null;
    if (def.machineKind) placed.queue = [];
    if (def.animalKind && def.maxAnimals) {
      placed.animals = Array.from({ length: def.maxAnimals }, (_, ai) => ({
        id: `imp_a_${i}_${ai}`,
        kind: def.animalKind!,
        fed: false,
        readyAt: 0,
        produced: false,
      }));
    }
    nextItems.push(placed);
  }
  return { ok: true, items: nextItems };
}

// ---------- SPECIAL ZONES, LAND EXPANSION, SPEED-UP, MINE, LAKE, TOWN, TOM & MYSTERY BOX ----------

export function isSpecialZoneUnlocked(state: SaveState, zoneId: SpecialZoneId): boolean {
  if (state.economyConfig?.unlockAllAreasOverride) return true;
  if (state.unlockedSpecialZones?.includes(zoneId)) return true;
  const def = SPECIAL_ZONES.find((z) => z.id === zoneId);
  if (!def) return false;
  return state.level >= def.unlockLevel;
}

function grantHiddenZoneDecor(state: SaveState, def: ZoneDef): PlaceableKind | null {
  if (!def.hiddenDecor) return null;
  const { kind, relX, relZ, rotation = 0 } = def.hiddenDecor;
  const id = `hidden_decor_${def.id}`;
  if (state.items.some((i) => i.id === id)) return null;
  const gx = Math.max(def.minX, Math.min(def.maxX, def.minX + relX));
  const gz = Math.max(def.minZ, Math.min(def.maxZ, def.minZ + relZ));
  const fp = getFootprint(kind, rotation);
  const clampedX = Math.max(def.minX, Math.min(def.maxX - fp.w + 1, gx));
  const clampedZ = Math.max(def.minZ, Math.min(def.maxZ - fp.d + 1, gz));
  const overlaps = state.items.some((other) => {
    const ofp = getFootprint(other.kind, other.rotation);
    return (
      clampedX < other.x + ofp.w &&
      clampedX + fp.w > other.x &&
      clampedZ < other.z + ofp.d &&
      clampedZ + fp.d > other.z
    );
  });
  if (overlaps) {
    state.storedDecor[kind] = (state.storedDecor[kind] || 0) + 1;
    return kind;
  }
  state.items.push({ id, kind, x: clampedX, z: clampedZ, rotation });
  return kind;
}

export function unlockZoneWithMaterials(
  state: SaveState,
  zoneId: ZoneId,
  useDiamondsForMissing = false
): {
  ok: boolean;
  diamondsSpent?: number;
  coinsSpent?: number;
  expEarned?: number;
  unlockedDecorKind?: PlaceableKind | null;
  leveledUp?: boolean;
  levelUpInfo?: LevelUpInfo;
  reason?: string;
} {
  const def = ZONES.find((z) => z.id === zoneId);
  if (!def) return { ok: false, reason: 'not_found' };
  const elig = checkZoneUnlockEligibility(state, zoneId);
  if (!elig.eligible) {
    return { ok: false, reason: elig.reason };
  }
  const coinCost = Math.max(0, Math.round(def.cost || 0));
  if (!state.economyConfig?.unlockAllAreasOverride && state.coins < coinCost) {
    return { ok: false, reason: 'no_coins' };
  }
  const rawReqs = def.materials || {};
  const discountPct = Math.max(0, Math.min(80, state.economyConfig?.landDiscountPct ?? 0));
  const reqs: Partial<Record<MaterialId, number>> = {};
  for (const [mid, need] of Object.entries(rawReqs)) {
    if (need && need > 0) {
      reqs[mid as MaterialId] = Math.max(1, Math.ceil(need * (1 - discountPct / 100)));
    }
  }
  const { missingCost } = getMissingMaterialsDiamondCost(state, reqs);
  if (missingCost > 0) {
    if (!useDiamondsForMissing) return { ok: false, reason: 'missing_parts' };
    if ((state.diamonds || 0) < missingCost) return { ok: false, reason: 'no_diamonds' };
    state.diamonds -= missingCost;
  }
  if (!state.economyConfig?.unlockAllAreasOverride && coinCost > 0) {
    state.coins -= coinCost;
  }
  for (const [mid, need] of Object.entries(reqs)) {
    if (!need) continue;
    const have = state.materials[mid as MaterialId] || 0;
    const take = Math.min(have, need);
    const next = have - take;
    if (next <= 0) delete state.materials[mid as MaterialId];
    else state.materials[mid as MaterialId] = next;
  }
  state.unlockedZones.push(zoneId);
  const unlockedDecorKind = grantHiddenZoneDecor(state, def);
  const expGain = Math.max(0, Math.round(def.expReward || 0));
  const lvl = expGain > 0 ? addExp(state, expGain) : { leveledUp: false, levelUpInfo: undefined };
  return {
    ok: true,
    diamondsSpent: missingCost,
    coinsSpent: state.economyConfig?.unlockAllAreasOverride ? 0 : coinCost,
    expEarned: expGain > 0 ? Math.round(expGain * getEffectiveEconomyConfig(state).expMultiplier) : 0,
    unlockedDecorKind,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function toggleZoneForAdmin(state: SaveState, zoneId: ZoneId, unlock: boolean): void {
  if (zoneId === 'starter') return;
  const def = ZONES.find((z) => z.id === zoneId);
  if (!def) return;
  if (unlock) {
    if (!state.unlockedZones.includes(zoneId)) {
      state.unlockedZones.push(zoneId);
    }
    grantHiddenZoneDecor(state, def);
  } else {
    state.unlockedZones = state.unlockedZones.filter((z) => z !== zoneId);
  }
}

export function unlockAllAreasForAdmin(state: SaveState): void {
  state.unlockedZones = ZONES.map((z) => z.id);
  for (const def of ZONES) {
    grantHiddenZoneDecor(state, def);
  }
  state.unlockedSpecialZones = SPECIAL_ZONES.map((z) => z.id);
}

export function speedUpPlot(
  state: SaveState,
  item: PlacedItem
): { ok: boolean; cost?: number; reason?: string } {
  if (item.kind !== 'plot' || !item.plot) return { ok: false, reason: 'empty' };
  const remaining = Math.max(0, item.plot.readyAt - state.simTime);
  if (remaining <= 0) return { ok: false, reason: 'already_ready' };
  const cost = getSpeedUpDiamondCost(remaining, getEffectiveEconomyConfig(state).speedUpDiscountPct);
  if ((state.diamonds || 0) < cost) return { ok: false, reason: 'no_diamonds' };
  state.diamonds -= cost;
  item.plot.readyAt = state.simTime;
  return { ok: true, cost };
}

export function speedUpPen(
  state: SaveState,
  item: PlacedItem
): { ok: boolean; cost?: number; count?: number; reason?: string } {
  if (!item.animals || item.animals.length === 0) return { ok: false, reason: 'no_animals' };
  const working = item.animals.filter((a) => a.fed && !a.produced && a.readyAt > state.simTime);
  if (working.length === 0) return { ok: false, reason: 'none_working' };
  const maxRem = Math.max(...working.map((a) => a.readyAt - state.simTime));
  const cost = getSpeedUpDiamondCost(maxRem, getEffectiveEconomyConfig(state).speedUpDiscountPct);
  if ((state.diamonds || 0) < cost) return { ok: false, reason: 'no_diamonds' };
  state.diamonds -= cost;
  for (const a of working) {
    a.readyAt = state.simTime;
    a.produced = true;
  }
  return { ok: true, cost, count: working.length };
}

export function speedUpMachineJob(
  state: SaveState,
  item: PlacedItem,
  jobId?: string
): { ok: boolean; cost?: number; reason?: string } {
  if (!item.queue || item.queue.length === 0) return { ok: false, reason: 'empty' };
  const idx = jobId ? item.queue.findIndex((j) => j.id === jobId) : item.queue.findIndex((j) => j.readyAt > state.simTime);
  if (idx === -1) return { ok: false, reason: 'none_working' };
  const job = item.queue[idx];
  const remaining = Math.max(0, job.readyAt - state.simTime);
  if (remaining <= 0) return { ok: false, reason: 'already_ready' };
  const cost = getSpeedUpDiamondCost(remaining, getEffectiveEconomyConfig(state).speedUpDiscountPct);
  if ((state.diamonds || 0) < cost) return { ok: false, reason: 'no_diamonds' };
  state.diamonds -= cost;
  const shift = remaining;
  job.readyAt = state.simTime;
  // Pull subsequent queued jobs forward cleanly
  for (let i = idx + 1; i < item.queue.length; i++) {
    item.queue[i].startedAt = Math.max(state.simTime, item.queue[i].startedAt - shift);
    item.queue[i].readyAt = Math.max(state.simTime, item.queue[i].readyAt - shift);
  }
  return { ok: true, cost };
}

export function getRoadsideMaxPrice(productId: ProductId, qty: number): number {
  const base = PRODUCTS[productId]?.sellPrice ?? 1;
  return Math.max(10, Math.round(base * qty * 3.6));
}

export function sellOnRoadsideCustom(
  state: SaveState,
  slotId: string,
  productId: ProductId,
  qty: number,
  customPrice: number,
  advertise: boolean,
  useDiamondForAd = false
): { ok: boolean; diamondsSpent?: number; sellsInSec?: number; reason?: string } {
  if (!isSpecialZoneUnlocked(state, 'roadside_shop')) return { ok: false, reason: 'level_locked' };
  const slot = state.roadside.find((s) => s.id === slotId);
  if (!slot || slot.productId) return { ok: false, reason: 'slot_busy' };
  const maxP = getRoadsideMaxPrice(productId, qty);
  const price = Math.max(1, Math.min(maxP, Math.round(customPrice)));
  if (!consumeProduct(state, productId, qty)) return { ok: false, reason: 'missing_item' };

  let diamondsSpent = 0;
  let willAd = false;
  const now = Date.now();
  const adCooldownMs = 5 * 60 * 1000;
  if (advertise) {
    const freeReady = now - (state.dailyDirtAdvertAtMs || 0) >= adCooldownMs;
    if (freeReady) {
      willAd = true;
      state.dailyDirtAdvertAtMs = now;
    } else if (useDiamondForAd) {
      if ((state.diamonds || 0) < 1) {
        addProduct(state, productId, qty);
        return { ok: false, reason: 'no_diamonds' };
      }
      state.diamonds -= 1;
      diamondsSpent = 1;
      willAd = true;
    }
  }

  // Higher prices sell slower unless advertised in Daily Dirt
  const base = Math.max(1, PRODUCTS[productId].sellPrice * qty);
  const ratio = price / base;
  const sellsInSec = Math.max(8, Math.round((willAd ? 12 : 28) * Math.min(2.2, Math.max(0.5, ratio * 0.7))));

  slot.productId = productId;
  slot.materialId = null;
  slot.qty = qty;
  slot.price = price;
  slot.listedAt = state.simTime;
  slot.listedAtMs = now;
  slot.sellsAt = state.simTime + sellsInSec;
  slot.sold = false;
  slot.buyerName = undefined;
  slot.advertised = willAd;
  return { ok: true, diamondsSpent, sellsInSec };
}

export function getNpcBuyerDelayMs(state: SaveState): number {
  const min = Math.max(1, Math.min(60, state.economyConfig?.npcBuyerDelayMin ?? 12));
  const fast = Boolean(state.economyConfig?.fastTestMode);
  return fast ? Math.max(10_000, Math.round((min * 60_000) / 10)) : min * 60_000;
}

/**
 * Reverse Roadside Shop Buyer: if a player leaves an item unsold for >= npcBuyerDelayMin,
 * Uncle Mhom-Maem ("ลุงมอมแมม") buys one stale listing so the stand never gets stuck.
 */
export function checkUncleAutoBuyRoadside(
  state: SaveState,
  nowMs = Date.now()
): { bought: boolean; slotId?: string; itemLabel?: string; price?: number } {
  const thresholdMs = getNpcBuyerDelayMs(state);
  const thresholdSec = thresholdMs / 1000;

  for (const slot of state.roadside) {
    if ((!slot.productId && !slot.materialId) || slot.sold) continue;
    const elapsedMs = slot.listedAtMs ? Math.max(0, nowMs - slot.listedAtMs) : -1;
    const elapsedSimSec = Math.max(0, state.simTime - (slot.listedAt || 0));
    if ((elapsedMs >= 0 && elapsedMs >= thresholdMs) || elapsedSimSec >= thresholdSec) {
      slot.sold = true;
      slot.buyerName = 'ลุงมอมแมม';
      const itemLabel = slot.productId
        ? `${PRODUCTS[slot.productId]?.name || slot.productId} ×${slot.qty}`
        : slot.materialId
          ? `${MATERIALS[slot.materialId]?.name || slot.materialId} ×${slot.qty}`
          : '';
      return { bought: true, slotId: slot.id, itemLabel, price: slot.price };
    }
  }
  return { bought: false };
}

export function mineExtract(
  state: SaveState,
  tool: 'shovel' | 'dynamite' | 'tnt' | 'pickaxe'
): {
  ok: boolean;
  ores?: Partial<Record<OreId, number>>;
  diamondsFound?: number;
  exp?: number;
  leveledUp?: boolean;
  levelUpInfo?: LevelUpInfo;
  reason?: string;
} {
  if (!isSpecialZoneUnlocked(state, 'mine')) return { ok: false, reason: 'level_locked' };
  const have = state.materials[tool] || 0;
  if (have <= 0) return { ok: false, reason: 'no_tool' };
  state.materials[tool] = have - 1;
  if (state.materials[tool] === 0) delete state.materials[tool];

  if (!state.ores) state.ores = {};
  const cfg = getEffectiveEconomyConfig(state);
  const rareMult = Math.max(0.25, Math.min(5, cfg.miningOreRareMult ?? 1));
  const pulls = tool === 'tnt' ? 3 : tool === 'pickaxe' ? 3 : tool === 'dynamite' ? 2 : 1;
  const baseWeights: Array<[OreId, number]> =
    tool === 'pickaxe'
      ? [['coal', 20], ['iron', 25], ['silver', 25], ['gold', 18], ['platinum', 12]]
      : tool === 'tnt'
        ? [['coal', 28], ['iron', 28], ['silver', 22], ['gold', 14], ['platinum', 8]]
        : [['coal', 38], ['iron', 32], ['silver', 18], ['gold', 9], ['platinum', 3]];
  const weights: Array<[OreId, number]> = baseWeights.map(([id, w]) => [
    id,
    id === 'silver' || id === 'gold' || id === 'platinum' ? w * rareMult : w,
  ]);

  const totalW = weights.reduce((a, b) => a + b[1], 0);
  const oresFound: Partial<Record<OreId, number>> = {};
  for (let i = 0; i < pulls; i++) {
    let roll = Math.random() * totalW;
    let picked: OreId = 'coal';
    for (const [id, w] of weights) {
      roll -= w;
      if (roll <= 0) {
        picked = id;
        break;
      }
    }
    oresFound[picked] = (oresFound[picked] || 0) + 1;
    state.ores[picked] = (state.ores[picked] || 0) + 1;
  }

  // Chance for free organic Diamonds from mining (configurable from Admin Panel)
  const baseDiamondChance = tool === 'pickaxe' ? 0.35 : tool === 'tnt' ? 0.28 : tool === 'dynamite' ? 0.18 : 0.1;
  const diamondChance =
    cfg.miningDiamondChancePct !== undefined
      ? Math.max(0, Math.min(1, cfg.miningDiamondChancePct / 100))
      : baseDiamondChance;
  const diamondsFound = Math.random() < diamondChance ? (Math.random() < 0.2 ? 2 : 1) : 0;
  if (diamondsFound > 0) state.diamonds = (state.diamonds || 0) + diamondsFound;

  state.stats.oreMined = (state.stats.oreMined || 0) + pulls;
  const baseExp = pulls * 4;
  const lvl = addExp(state, baseExp);
  return {
    ok: true,
    ores: oresFound,
    diamondsFound,
    exp: Math.round(baseExp * cfg.expMultiplier),
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function craftLure(state: SaveState): { ok: boolean; lures?: number; cost?: number; reason?: string } {
  if (!isSpecialZoneUnlocked(state, 'fishing_lake')) return { ok: false, reason: 'level_locked' };
  const cost = 25;
  if (state.coins < cost) return { ok: false, reason: 'no_coins' };
  state.coins -= cost;
  state.lures = (state.lures || 0) + 1;
  return { ok: true, lures: state.lures, cost };
}

export function fishAtLake(
  state: SaveState
): { ok: boolean; qty?: number; exp?: number; bonusDrop?: MaterialId | null; leveledUp?: boolean; levelUpInfo?: LevelUpInfo; reason?: string } {
  if (!isSpecialZoneUnlocked(state, 'fishing_lake')) return { ok: false, reason: 'level_locked' };
  if ((state.lures || 0) <= 0) return { ok: false, reason: 'no_lure' };
  if (!addProduct(state, 'fish', 2)) return { ok: false, reason: 'barn_full' };
  state.lures = (state.lures || 0) - 1;
  state.stats.fishCollected = (state.stats.fishCollected || 0) + 2;
  const cfg = getEffectiveEconomyConfig(state);
  const fishDropPct = cfg.fishingLootDropPct ?? cfg.dropRatePct;
  let bonusDrop = rollBonusDrop(Math.floor(Math.random() * 10000), fishDropPct);
  if (bonusDrop && !addMaterial(state, bonusDrop, 1)) bonusDrop = null;
  const lvl = addExp(state, 18);
  return {
    ok: true,
    qty: 2,
    exp: Math.round(18 * cfg.expMultiplier),
    bonusDrop,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function serveTownVisitor(
  state: SaveState,
  building: 'grocery' | 'diner'
): { ok: boolean; coins?: number; exp?: number; bonusDrop?: MaterialId | null; leveledUp?: boolean; levelUpInfo?: LevelUpInfo; reason?: string } {
  if (!isSpecialZoneUnlocked(state, 'town')) return { ok: false, reason: 'level_locked' };
  const needProd: ProductId = building === 'grocery' ? 'bread' : 'apple_juice';
  if (!consumeProduct(state, needProd, 1)) {
    return { ok: false, reason: `missing_${needProd}` };
  }
  const cfg = getEffectiveEconomyConfig(state);
  const baseCoins = building === 'grocery' ? 95 : 145;
  const coins = Math.round(baseCoins * cfg.coinMultiplier * (cfg.visitorCoinMultiplier ?? 1));
  const baseExp = Math.round((building === 'grocery' ? 28 : 42) * (cfg.visitorExpMultiplier ?? 1));
  state.coins += coins;
  state.stats.coinsEarned += coins;
  state.townVisitorsServed = (state.townVisitorsServed || 0) + 1;
  let bonusDrop = rollBonusDrop(Math.floor(Math.random() * 10000), Math.min(100, cfg.dropRatePct + 12));
  if (bonusDrop && !addMaterial(state, bonusDrop, 1)) bonusDrop = null;
  const lvl = addExp(state, baseExp);
  return {
    ok: true,
    coins,
    exp: Math.round(baseExp * cfg.expMultiplier),
    bonusDrop,
    leveledUp: lvl.leveledUp,
    levelUpInfo: lvl.levelUpInfo,
  };
}

export function hireTom(
  state: SaveState,
  mode: 'trial' | 'day',
  nowMs = Date.now()
): { ok: boolean; cost?: number; hiredUntilMs?: number; reason?: string } {
  const cost = mode === 'trial' ? 1 : 15;
  const durationMs = mode === 'trial' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  if ((state.diamonds || 0) < cost) return { ok: false, reason: 'no_diamonds' };
  state.diamonds -= cost;
  if (!state.tomHelper) state.tomHelper = { hiredUntilMs: 0, nextFetchAtMs: 0, pendingOffer: null };
  state.tomHelper.hiredUntilMs = Math.max(state.tomHelper.hiredUntilMs, nowMs) + durationMs;
  if (state.tomHelper.nextFetchAtMs > nowMs) state.tomHelper.nextFetchAtMs = nowMs;
  return { ok: true, cost, hiredUntilMs: state.tomHelper.hiredUntilMs };
}

export function fetchWithTom(
  state: SaveState,
  target: { materialId?: MaterialId; productId?: ProductId },
  nowMs = Date.now()
): { ok: boolean; reason?: string } {
  const tom = state.tomHelper;
  if (!tom || tom.hiredUntilMs <= nowMs) return { ok: false, reason: 'not_hired' };
  if (tom.nextFetchAtMs > nowMs) return { ok: false, reason: 'cooldown' };
  if (target.materialId) {
    const qty = 3;
    const coinCost = 75;
    tom.pendingOffer = { materialId: target.materialId, qty, coinCost, createdAtMs: nowMs };
  } else if (target.productId) {
    const qty = 4;
    const unit = PRODUCTS[target.productId]?.sellPrice ?? 10;
    // Discounted ~35% off market price
    const coinCost = Math.max(10, Math.round(unit * qty * 0.65));
    tom.pendingOffer = { productId: target.productId, qty, coinCost, createdAtMs: nowMs };
  } else {
    return { ok: false, reason: 'invalid_target' };
  }
  tom.nextFetchAtMs = nowMs + 2 * 60 * 60 * 1000; // 2h Hay Day cooldown
  return { ok: true };
}

export function acceptTomOffer(state: SaveState): { ok: boolean; reason?: string } {
  const offer = state.tomHelper?.pendingOffer;
  if (!offer) return { ok: false, reason: 'no_offer' };
  if (state.coins < offer.coinCost) return { ok: false, reason: 'no_coins' };
  if (offer.materialId) {
    if (!addMaterial(state, offer.materialId, offer.qty, true)) return { ok: false, reason: 'silo_full' };
  } else if (offer.productId) {
    if (!addProduct(state, offer.productId, offer.qty)) return { ok: false, reason: 'barn_full' };
  }
  state.coins -= offer.coinCost;
  state.tomHelper!.pendingOffer = null;
  return { ok: true };
}

export function dismissTomOffer(state: SaveState): void {
  if (state.tomHelper) state.tomHelper.pendingOffer = null;
}

export const MYSTERY_BOX_EXTRA_DIAMOND_COST = 5;

export function getLocalDayKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextLocalMidnightMs(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

export function getMysteryBoxDailyLimit(state: SaveState): number {
  const raw = state.economyConfig?.mysteryBoxDailyLimit ?? 3;
  return Math.max(1, Math.min(20, Math.round(raw)));
}

export function syncMysteryBoxQuota(state: SaveState, nowMs = Date.now()): NonNullable<SaveState['mysteryBoxQuota']> {
  const todayKey = getLocalDayKey(nowMs);
  const nextMidnightMs = getNextLocalMidnightMs(nowMs);
  let quota = state.mysteryBoxQuota;
  const storedDate = quota?.lastResetDate || quota?.dayKey || '';
  const validDateFormat = /^\d{4}-\d{2}-\d{2}$/.test(storedDate);
  const lastResetMs = quota && Number.isFinite(quota.lastResetAtMs) ? quota.lastResetAtMs : 0;
  const storedNextReset =
    quota && Number.isFinite(quota.mysteryBoxNextResetTime) ? quota.mysteryBoxNextResetTime! : 0;
  const futureTimestamp = lastResetMs > nowMs + 5 * 60 * 1000;
  const crossedNextReset = storedNextReset > 0 && nowMs >= storedNextReset;
  const crossed24h = lastResetMs > 0 ? nowMs - lastResetMs >= 24 * 60 * 60 * 1000 : true;

  if (!quota || !validDateFormat || storedDate !== todayKey || crossedNextReset || crossed24h || futureTimestamp) {
    quota = {
      dayKey: todayKey,
      lastResetDate: todayKey,
      openedToday: 0,
      lastResetAtMs: nowMs,
      mysteryBoxLastOpenedAt: quota?.mysteryBoxLastOpenedAt || 0,
      mysteryBoxNextResetTime: nextMidnightMs,
      extraPaidToday: 0,
    };
    state.mysteryBoxQuota = quota;
  } else {
    quota.dayKey = todayKey;
    quota.lastResetDate = todayKey;
    if (!Number.isFinite(quota.mysteryBoxNextResetTime) || (quota.mysteryBoxNextResetTime || 0) <= nowMs) {
      quota.mysteryBoxNextResetTime = nextMidnightMs;
    }
    if (!Number.isFinite(quota.mysteryBoxLastOpenedAt) || (quota.mysteryBoxLastOpenedAt || 0) < 0) {
      quota.mysteryBoxLastOpenedAt = 0;
    }
    if (!Number.isFinite(quota.openedToday) || quota.openedToday < 0) {
      quota.openedToday = 0;
    } else {
      quota.openedToday = Math.floor(quota.openedToday);
    }
    if (!Number.isFinite(quota.extraPaidToday) || (quota.extraPaidToday || 0) < 0) {
      quota.extraPaidToday = 0;
    }
  }
  return quota;
}

export function getMysteryBoxRemainingFree(state: SaveState, nowMs = Date.now()): {
  used: number;
  limit: number;
  remaining: number;
  resetsAtMs: number;
  lastOpenedAtMs: number;
  extraPaidToday: number;
  cooldownRemainingSec: number;
} {
  const q = syncMysteryBoxQuota(state, nowMs);
  const limit = getMysteryBoxDailyLimit(state);
  const used = Math.max(0, q.openedToday);
  const resetsAtMs =
    Number.isFinite(q.mysteryBoxNextResetTime) && (q.mysteryBoxNextResetTime || 0) > nowMs
      ? q.mysteryBoxNextResetTime!
      : getNextLocalMidnightMs(nowMs);
  const cooldownMin = Math.max(0, Math.min(1440, getEffectiveEconomyConfig(state).mysteryBoxCooldownMin ?? 0));
  const lastOpened = q.mysteryBoxLastOpenedAt || 0;
  const cooldownEndsAt = lastOpened > 0 && cooldownMin > 0 ? lastOpened + cooldownMin * 60_000 : 0;
  const cooldownRemainingSec = cooldownEndsAt > nowMs ? Math.ceil((cooldownEndsAt - nowMs) / 1000) : 0;
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    resetsAtMs,
    lastOpenedAtMs: lastOpened,
    extraPaidToday: q.extraPaidToday || 0,
    cooldownRemainingSec,
  };
}

export function resetMysteryBoxQuota(state: SaveState, nowMs = Date.now()): NonNullable<SaveState['mysteryBoxQuota']> {
  const todayKey = getLocalDayKey(nowMs);
  state.mysteryBoxQuota = {
    dayKey: todayKey,
    lastResetDate: todayKey,
    openedToday: 0,
    lastResetAtMs: nowMs,
    mysteryBoxLastOpenedAt: 0,
    mysteryBoxNextResetTime: getNextLocalMidnightMs(nowMs),
    extraPaidToday: 0,
  };
  return state.mysteryBoxQuota;
}

export interface MysteryBoxRewardResult {
  ok: boolean;
  reason?: 'daily_limit' | 'no_diamonds';
  diamonds: number;
  coins: number;
  vouchers: number;
  materialId?: MaterialId;
  paidExtra?: boolean;
  diamondsSpent?: number;
  rarity: 'common' | 'rare' | 'epic';
  usedToday: number;
  dailyLimit: number;
  remainingFree: number;
}

function rollMysteryBoxReward(state: SaveState): {
  diamonds: number;
  coins: number;
  vouchers: number;
  materialId?: MaterialId;
  rarity: 'common' | 'rare' | 'epic';
} {
  const rates = sanitizeMysteryBoxRates(getEffectiveEconomyConfig(state).mysteryBoxRates ?? DEFAULT_MYSTERY_BOX_RATES);
  const total = rates.diamonds + rates.vouchers + rates.upgradeParts + rates.expansionParts + rates.coins;
  const roll = Math.random() * total;
  let diamonds = 0;
  let coins = 0;
  let vouchers = 0;
  let materialId: MaterialId | undefined;
  let rarity: 'common' | 'rare' | 'epic' = 'common';

  const c1 = rates.diamonds;
  const c2 = c1 + rates.vouchers;
  const c3 = c2 + rates.upgradeParts;
  const c4 = c3 + rates.expansionParts;

  if (roll < c1) {
    // Rare Diamond drop!
    diamonds = Math.random() < 0.25 ? 5 : Math.random() < 0.55 ? 3 : 2;
    state.diamonds = (state.diamonds || 0) + diamonds;
    rarity = diamonds >= 5 ? 'epic' : 'rare';
  } else if (roll < c2) {
    // Vouchers reward
    vouchers = Math.random() < 0.25 ? 2 : 1;
    state.vouchers = (state.vouchers || 0) + vouchers;
    rarity = 'rare';
  } else if (roll < c3) {
    // Barn / Silo upgrade materials
    const upgradePool: MaterialId[] = ['nail', 'screw', 'wood_panel', 'bolt', 'plank', 'tape'];
    materialId = upgradePool[Math.floor(Math.random() * upgradePool.length)];
    addMaterial(state, materialId, 1, true);
    rarity = 'common';
  } else if (roll < c4) {
    // Land expansion materials (plus rare golden Expansion Permit scroll)
    if (Math.random() < 0.22) {
      materialId = 'expansion_permit';
      rarity = 'epic';
    } else {
      const expandPool: MaterialId[] = ['land_deed', 'mallet', 'marker_stake'];
      materialId = expandPool[Math.floor(Math.random() * expandPool.length)];
      rarity = 'rare';
    }
    addMaterial(state, materialId, 1, true);
  } else {
    // Coins reward scaled by level & global economy multiplier
    coins = Math.round((85 + state.level * 22) * getEffectiveEconomyConfig(state).coinMultiplier);
    state.coins += coins;
    state.stats.coinsEarned += coins;
    rarity = 'common';
  }
  return { diamonds, coins, vouchers, materialId, rarity };
}

export function openMysteryBoxWithQuota(
  state: SaveState,
  options?: { useDiamonds?: boolean; diamondCost?: number; nowMs?: number }
): MysteryBoxRewardResult {
  const nowMs = options?.nowMs ?? Date.now();
  const q = syncMysteryBoxQuota(state, nowMs);
  const limit = getMysteryBoxDailyLimit(state);
  const remainingBefore = Math.max(0, limit - q.openedToday);
  const useDiamonds = Boolean(options?.useDiamonds);
  const diamondCost = Math.max(1, Math.round(options?.diamondCost ?? MYSTERY_BOX_EXTRA_DIAMOND_COST));

  if (remainingBefore <= 0) {
    if (!useDiamonds) {
      return {
        ok: false,
        reason: 'daily_limit',
        diamonds: 0,
        coins: 0,
        vouchers: 0,
        rarity: 'common',
        usedToday: q.openedToday,
        dailyLimit: limit,
        remainingFree: 0,
      };
    }
    if ((state.diamonds || 0) < diamondCost) {
      return {
        ok: false,
        reason: 'no_diamonds',
        diamonds: 0,
        coins: 0,
        vouchers: 0,
        rarity: 'common',
        usedToday: q.openedToday,
        dailyLimit: limit,
        remainingFree: 0,
      };
    }
    state.diamonds -= diamondCost;
    q.extraPaidToday = (q.extraPaidToday || 0) + 1;
    q.mysteryBoxLastOpenedAt = nowMs;
    q.mysteryBoxNextResetTime = getNextLocalMidnightMs(nowMs);
    state.mysteryBoxesOpened = (state.mysteryBoxesOpened || 0) + 1;
    const reward = rollMysteryBoxReward(state);
    return {
      ok: true,
      ...reward,
      paidExtra: true,
      diamondsSpent: diamondCost,
      usedToday: q.openedToday,
      dailyLimit: limit,
      remainingFree: 0,
    };
  }

  q.openedToday += 1;
  q.mysteryBoxLastOpenedAt = nowMs;
  q.mysteryBoxNextResetTime = getNextLocalMidnightMs(nowMs);
  state.mysteryBoxesOpened = (state.mysteryBoxesOpened || 0) + 1;
  const reward = rollMysteryBoxReward(state);
  return {
    ok: true,
    ...reward,
    paidExtra: false,
    diamondsSpent: 0,
    usedToday: q.openedToday,
    dailyLimit: limit,
    remainingFree: Math.max(0, limit - q.openedToday),
  };
}

export function openMysteryToolbox(state: SaveState): {
  diamonds: number;
  coins: number;
  vouchers?: number;
  materialId?: MaterialId;
  rarity?: 'common' | 'rare' | 'epic';
} {
  const nowMs = Date.now();
  state.mysteryBoxesOpened = (state.mysteryBoxesOpened || 0) + 1;
  const q = syncMysteryBoxQuota(state, nowMs);
  q.openedToday += 1;
  q.mysteryBoxLastOpenedAt = nowMs;
  q.mysteryBoxNextResetTime = getNextLocalMidnightMs(nowMs);
  return rollMysteryBoxReward(state);
}

// ============================================================
// GOD-MODE ADMIN / GAME MASTER HELPERS
// ============================================================

export function adminInstantFinishAllTimers(
  state: SaveState,
  nowMs = Date.now()
): { crops: number; orchards: number; animals: number; machines: number; trucks: boolean; roadside: number } {
  let crops = 0;
  let orchards = 0;
  let animals = 0;
  let machines = 0;
  let trucks = false;
  let roadside = 0;

  for (const item of state.items) {
    if (item.plot && item.plot.readyAt > state.simTime) {
      item.plot.readyAt = state.simTime;
      crops += 1;
    }
    if (item.orchard && item.orchard.readyAt > state.simTime) {
      item.orchard.readyAt = state.simTime;
      orchards += 1;
    }
    if (item.animals) {
      for (const a of item.animals) {
        if (a.fed && (!a.produced || a.readyAt > state.simTime)) {
          a.readyAt = state.simTime;
          a.produced = true;
          animals += 1;
        }
      }
    }
    if (item.queue && item.queue.length > 0) {
      for (const job of item.queue) {
        if (job.readyAt > state.simTime) {
          job.readyAt = state.simTime;
          machines += 1;
        }
      }
    }
  }

  if (state.truckQueue && state.truckQueue.pendingOrders > 0 && !state.truckQueue.readyToCollect) {
    state.truckQueue.returnsAtMs = nowMs;
    state.truckQueue.readyToCollect = true;
    trucks = true;
  }

  if (state.discardedOrderSlots && state.discardedOrderSlots.length > 0) {
    state.discardedOrderSlots = [];
    ensureOrderBoardSlots(state, nowMs);
  }

  for (const slot of state.roadside) {
    if ((slot.productId || slot.materialId) && !slot.sold) {
      slot.sellsAt = state.simTime;
      slot.sold = true;
      roadside += 1;
    }
  }

  return { crops, orchards, animals, machines, trucks, roadside };
}

export function adminClearAllDebris(state: SaveState): number {
  const before = state.items.length;
  state.items = state.items.filter((it) => {
    const isClearable = getRequiredMaterialForObstacle(it.kind) !== null;
    if (!isClearable) return true;
    // Remove natural obstacles or clearable debris items
    return it.isObstacle === false ? true : false;
  });
  return before - state.items.length;
}

export function adminFillAllMachines(state: SaveState): number {
  let filled = 0;
  for (const item of state.items) {
    const def = resolvePlaceableDef(item.kind);
    if (!def?.machineKind) continue;
    const recipes = RECIPES.filter((r) => r.machine === def.machineKind);
    if (recipes.length === 0) continue;
    const maxSlots = item.maxSlots ?? 2;
    if (!item.queue) item.queue = [];
    while (item.queue.length < maxSlots) {
      const recipe = recipes[item.queue.length % recipes.length];
      item.queue.push({
        id: `gm_job_${Date.now()}_${filled}_${Math.random().toString(36).slice(2, 6)}`,
        recipeId: recipe.id,
        startedAt: state.simTime - recipe.durationSec,
        readyAt: state.simTime,
      });
      filled += 1;
    }
  }
  return filled;
}

export function adminInjectItem(
  state: SaveState,
  target: {
    kind: 'product' | 'material' | 'ore' | 'lure' | 'placeable';
    id: string;
    qty: number;
    storage?: 'auto' | 'barn' | 'silo' | 'decor';
  }
): { ok: boolean; msg: string } {
  const qty = Math.max(1, Math.min(9999, Math.round(target.qty) || 1));
  if (target.kind === 'lure') {
    state.lures = (state.lures || 0) + qty;
    return { ok: true, msg: `+${qty} Fishing Lures` };
  }
  if (target.kind === 'ore') {
    const oid = target.id as OreId;
    if (!state.ores) state.ores = {};
    state.ores[oid] = (state.ores[oid] || 0) + qty;
    return { ok: true, msg: `+${qty} ${oid}` };
  }
  if (target.kind === 'material') {
    const mid = target.id as MaterialId;
    if (!MATERIALS[mid]) return { ok: false, msg: `Unknown material: ${target.id}` };
    state.materials[mid] = (state.materials[mid] || 0) + qty;
    return { ok: true, msg: `+${qty} ${MATERIALS[mid].name}` };
  }
  if (target.kind === 'placeable') {
    const pk = target.id as PlaceableKind;
    const def = resolvePlaceableDef(pk);
    if (!def) return { ok: false, msg: `Unknown placeable: ${target.id}` };
    state.storedDecor[pk] = (state.storedDecor[pk] || 0) + qty;
    return { ok: true, msg: `+${qty} ${def.name}` };
  }
  const pid = target.id as ProductId;
  if (!PRODUCTS[pid]) return { ok: false, msg: `Unknown product: ${target.id}` };
  // Admin injection bypasses storage limits intentionally so GM can always spawn items
  state.inventory[pid] = (state.inventory[pid] || 0) + qty;
  return { ok: true, msg: `+${qty} ${PRODUCTS[pid].name}` };
}

export function validateAndNormalizeFullSaveState(
  raw: unknown
): { ok: true; state: SaveState } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'JSON ต้องเป็นออบเจ็กต์สถานะเกม (SaveState)' };
  }
  const s = raw as Partial<SaveState>;
  if (
    typeof s.level !== 'number' ||
    typeof s.coins !== 'number' ||
    !Array.isArray(s.items) ||
    !Array.isArray(s.unlockedZones)
  ) {
    return { ok: false, error: 'โครงสร้างไฟล์ไม่ถูกต้อง (ต้องมี level, coins, items, unlockedZones)' };
  }
  return {
    ok: true,
    state: {
      ...(s as SaveState),
      level: Math.max(1, Math.min(500, Math.round(s.level))),
      coins: Math.max(0, Math.round(s.coins)),
      diamonds: Math.max(0, Math.round(Number(s.diamonds) || 0)),
      exp: Math.max(0, Number(s.exp) || 0),
      barnCapacity: Math.max(25, Math.min(10000, Math.round(Number(s.barnCapacity) || 50))),
      siloCapacity: Math.max(25, Math.min(10000, Math.round(Number(s.siloCapacity) || 50))),
      savedAtMs: Date.now(),
    },
  };
}

