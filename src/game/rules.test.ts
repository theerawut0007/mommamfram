import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_ARCH_HEIGHT,
  BRIDGE_CENTER_X,
  BRIDGE_SPAN_LEN,
  GRID_H,
  GRID_H_MAIN,
  GRID_W,
  ROAD_BASE_Y,
  ROAD_Z_MAX,
  ROAD_Z_MIN,
  ZONES,
  createInitialSaveState,
  getRoadDeckSlope,
  getRoadDeckY,
  PLACEABLES,
  PRODUCTS,
  RECIPES,
} from './data';
import {
  acceptNpcVisitor,
  addExp,
  addMaterial,
  addProduct,
  advanceSimulation,
  applyOfflineProgress,
  canPlaceItem,
  canUpgradeStorageWithParts,
  checkUncleAutoBuyRoadside,
  checkZoneUnlockEligibility,
  claimAchievement,
  claimDailyQuest,
  clearObstacle,
  collectAnimalProducts,
  collectReadyProduction,
  collectTruckRewardStack,
  discardOrderSlot,
  expRequiredForLevel,
  exportLayoutJson,
  feedAnimalsInPen,
  fetchWithTom,
  fulfillOrder,
  getCropStage,
  getDiscardSkipDiamondCost,
  getEffectiveRecipeDuration,
  getFenceConnections,
  getFootprint,
  getMachineMasteryInfo,
  getNextMachineSlotCost,
  getOrderDiscardCooldownSec,
  getOrderMasteryCoinBonus,
  getProductMasteryCoinMultiplier,
  getRoadsideMaxPrice,
  getStoragePartsUpgradeSpec,
  getStorageUsed,
  harvestOrchardTree,
  harvestPlot,
  hireTom,
  isRoadTile,
  MYSTERY_BOX_EXTRA_DIAMOND_COST,
  getMysteryBoxRemainingFree,
  mineExtract,
  openMysteryBoxWithQuota,
  openMysteryToolbox,
  parseAndValidateLayoutJson,
  plantCropOnPlot,
  recordFarmingActionAndRollDrop,
  recordQuestMetric,
  refreshAllOrdersNow,
  refreshExpiredOrderSlots,
  resetMysteryBoxQuota,
  sellOnRoadsideCustom,
  sendTruckOrder,
  skipDiscardedOrderSlot,
  speedUpMachineJob,
  speedUpPlot,
  startProduction,
  toggleZoneForAdmin,
  unlockMachineSlot,
  unlockZoneWithMaterials,
  upgradeStorageWithCoins,
  upgradeStorageWithParts,
  acceptTomOffer,
} from './rules';
import { getSpeedUpDiamondCost } from '../shared/economyConfig';
import { isEventPlaceable } from './data';
import {
  NPC_LUNG_MAX_LEVEL,
  UNCLE_GROWTH_INTERVAL_MS,
  UNCLE_SHOP_REFRESH_MS,
  buildUncleMhomMaemFarmLayout,
  computeUncleGrowth,
  generateUncleRoadsideStock,
  getNpcDisplayName,
} from './npcFriend';

test('getFootprint rotates width and depth on 90° turns', () => {
  assert.deepEqual(getFootprint('pen_cow', 0), { w: 3, d: 2 });
  assert.deepEqual(getFootprint('pen_cow', 1), { w: 2, d: 3 });
  assert.deepEqual(getFootprint('pen_cow', 2), { w: 3, d: 2 });
  assert.deepEqual(getFootprint('pen_cow', 3), { w: 2, d: 3 });
});

test('canPlaceItem respects unlocked zones and collision overlap', () => {
  const state = createInitialSaveState();
  // Locked zone (east_meadow is x=16..19)
  assert.equal(canPlaceItem(state, 'flower_bed', 17, 10, 0), false);
  // Overlapping the barn at (8,4) 3x2
  assert.equal(canPlaceItem(state, 'flower_bed', 8, 4, 0), false);
  // Clear unlocked tile
  assert.equal(canPlaceItem(state, 'flower_bed', 5, 13, 0), true);
  // Moving self ignores its own footprint
  assert.equal(canPlaceItem(state, 'plot', 5, 9, 0, 'plot_1'), true);
});

test('getFenceConnections detects neighboring fences and arch', () => {
  const state = createInitialSaveState();
  const f1 = state.items.find((i) => i.id === 'f_1')!;
  const f4 = state.items.find((i) => i.id === 'f_4')!;
  assert.deepEqual(getFenceConnections(state.items, f1), { n: false, e: true, s: false, w: false });
  assert.deepEqual(getFenceConnections(state.items, f4), { n: false, e: true, s: false, w: true });
});

test('crop planting, growing stages, and harvesting work end to end', () => {
  const state = createInitialSaveState();
  const emptyPlot = state.items.find((i) => i.id === 'plot_6')!;
  const startCoins = state.coins;
  const plantRes = plantCropOnPlot(state, emptyPlot, 'wheat');
  assert.equal(plantRes.ok, true);
  // Wheat seed is 0 Coins to prevent soft-locking (Hay Day economy)
  assert.equal(state.coins, startCoins);
  assert.equal(getCropStage(emptyPlot.plot, state.simTime).stage, 1);

  advanceSimulation(state, 10);
  assert.equal(getCropStage(emptyPlot.plot, state.simTime).stage, 2);

  advanceSimulation(state, 10);
  assert.equal(getCropStage(emptyPlot.plot, state.simTime).stage, 3);

  const beforeWheat = state.inventory.wheat || 0;
  const harv = harvestPlot(state, emptyPlot);
  assert.equal(harv.ok, true);
  assert.equal(harv.qty, 2);
  assert.equal(state.inventory.wheat, beforeWheat + 2);
  assert.equal(emptyPlot.plot, null);
});

test('livestock feeding, production, and collection', () => {
  const state = createInitialSaveState();
  const coop = state.items.find((i) => i.id === 'coop_1')!;
  const fed = feedAnimalsInPen(state, coop);
  assert.equal(fed.ok, true);
  assert.equal(fed.fedCount, 2);

  advanceSimulation(state, 35);
  const beforeEgg = state.inventory.egg || 0;
  const col = collectAnimalProducts(state, coop);
  assert.equal(col.ok, true);
  assert.equal(col.qty, 4);
  assert.equal(state.inventory.egg, beforeEgg + 4);
});

test('production machine queues recipes and collects output', () => {
  const state = createInitialSaveState();
  const mill = state.items.find((i) => i.id === 'mill_1')!;
  const beforeFeed = state.inventory.feed_chicken || 0;
  const started = startProduction(state, mill, 'r_feed_chicken');
  assert.equal(started.ok, true);
  advanceSimulation(state, 20);
  const collected = collectReadyProduction(state, mill);
  assert.equal(collected.ok, true);
  assert.equal(state.inventory.feed_chicken, beforeFeed + 3);
});

test('fulfillOrder awards coins, exp, and replaces order', () => {
  const state = createInitialSaveState();
  const ord = state.orders[0]; // requires 3 wheat; we start with 6
  const coinsBefore = state.coins;
  const res = fulfillOrder(state, ord.id);
  assert.equal(res.ok, true);
  assert.ok(state.coins >= coinsBefore + ord.coinReward);
  assert.equal(state.stats.ordersCompleted, 1);
  assert.notEqual(state.orders[0].id, ord.id);
});

test('offline progress advances timers and level up rewards coins', () => {
  const state = createInitialSaveState();
  state.savedAtMs = Date.now() - 45000;
  const elapsed = applyOfflineProgress(state, Date.now());
  assert.ok(elapsed >= 44);
  const bakery = state.items.find((i) => i.id === 'bakery_1')!;
  const col = collectReadyProduction(state, bakery);
  assert.equal(col.ok, true);

  const lvlRes = addExp(state, 200);
  assert.equal(lvlRes.leveledUp, true);
  assert.ok(state.level >= 2);
});

test('layout JSON export and import round-trip cleanly', () => {
  const state = createInitialSaveState();
  const json = exportLayoutJson(state);
  const parsed = parseAndValidateLayoutJson(json, state.unlockedZones);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.items.length, state.items.length);
  }
  const bad = parseAndValidateLayoutJson('{bad json', state.unlockedZones);
  assert.equal(bad.ok, false);
});

test('clearObstacle removes bush using axe and awards coins', () => {
  const state = createInitialSaveState();
  const bush = state.items.find((i) => i.id === 'bush_1')!;
  const beforeAxe = state.materials.axe || 0;
  const beforeCoins = state.coins;
  const res = clearObstacle(state, bush);
  assert.equal(res.ok, true);
  assert.equal(state.materials.axe || 0, beforeAxe - 1);
  assert.ok(state.coins > beforeCoins);
  assert.equal(state.items.some((i) => i.id === 'bush_1'), false);
});

test('NPC visitor trade exchanges product for coins and EXP', () => {
  const state = createInitialSaveState();
  assert.ok(state.npcVisitor);
  const beforeCoins = state.coins;
  const res = acceptNpcVisitor(state);
  assert.equal(res.ok, true);
  assert.ok(state.coins > beforeCoins);
  assert.equal(state.npcVisitor, null);
});

test('unlockMachineSlot spends diamonds and expands queue cap up to 9', () => {
  const state = createInitialSaveState();
  state.diamonds = 200;
  const mill = state.items.find((i) => i.id === 'mill_1')!;
  const beforeD = state.diamonds;
  assert.equal(getNextMachineSlotCost(2), 6);
  const res = unlockMachineSlot(state, mill);
  assert.equal(res.ok, true);
  assert.equal(mill.maxSlots, 3);
  assert.equal(state.diamonds, beforeD - 6);
  while (mill.maxSlots! < 9) {
    assert.equal(unlockMachineSlot(state, mill).ok, true);
  }
  assert.equal(mill.maxSlots, 9);
  assert.equal(unlockMachineSlot(state, mill).ok, false);
});

test('harvestOrchardTree yields 2 fruits, bumps stat, and regrows after duration', () => {
  const state = createInitialSaveState();
  const appleTree = state.items.find((i) => i.id === 'apple_init_1')!;
  const beforeApple = state.inventory.apple || 0;
  const h1 = harvestOrchardTree(state, appleTree);
  assert.equal(h1.ok, true);
  assert.equal(h1.qty, 2);
  assert.equal(state.inventory.apple, beforeApple + 2);
  assert.equal(state.stats.fruitHarvests, 1);

  // Immediately harvesting again should fail until regrown
  const hTooSoon = harvestOrchardTree(state, appleTree);
  assert.equal(hTooSoon.ok, false);

  advanceSimulation(state, 50);
  const h2 = harvestOrchardTree(state, appleTree);
  assert.equal(h2.ok, true);
  assert.equal(state.stats.fruitHarvests, 2);
});

test('daily quest claim awards diamonds/coins and prevents double claim', () => {
  const state = createInitialSaveState();
  const dayKey = '2026-12-26';
  const beforeD = state.diamonds;
  const beforeC = state.coins;
  // Not yet complete
  assert.equal(claimDailyQuest(state, 'dq_seasonal_harvest', dayKey).ok, false);

  recordQuestMetric(state, 'harvests', 6, dayKey);
  const claim = claimDailyQuest(state, 'dq_seasonal_harvest', dayKey);
  assert.equal(claim.ok, true);
  assert.ok(state.diamonds > beforeD);
  assert.ok(state.coins > beforeC);

  // Double claim blocked
  assert.equal(claimDailyQuest(state, 'dq_seasonal_harvest', dayKey).ok, false);
});

test('achievement claim awards rewards and prevents double claim', () => {
  const state = createInitialSaveState();
  state.stats.harvests = 10;
  const beforeD = state.diamonds;
  const res = claimAchievement(state, 'ach_harvest_10');
  assert.equal(res.ok, true);
  assert.ok(state.diamonds > beforeD);
  assert.equal(claimAchievement(state, 'ach_harvest_10').ok, false);
});

test('addExp returns levelUpInfo listing newly unlocked items', () => {
  const state = createInitialSaveState();
  const res = addExp(state, 200);
  assert.equal(res.leveledUp, true);
  assert.ok(res.levelUpInfo);
  assert.equal(res.levelUpInfo!.oldLevel, 1);
  assert.ok(res.levelUpInfo!.newLevel >= 2);
  assert.ok(res.levelUpInfo!.coinsReward > 0);
  assert.ok(res.levelUpInfo!.diamondsReward > 0);
  assert.ok(res.levelUpInfo!.unlocks.length > 0);
});

test('Barn stores crops/foods and Granary (silo) stores upgrade materials independently', () => {
  const state = createInitialSaveState();
  const initialBarnUsed = getStorageUsed(state, 'barn');
  const initialSiloUsed = getStorageUsed(state, 'silo');
  assert.ok(initialBarnUsed > 0);
  assert.ok(initialSiloUsed > 0);

  // Adding a crop increases Barn, not Granary
  assert.equal(addProduct(state, 'wheat', 5), true);
  assert.equal(getStorageUsed(state, 'barn'), initialBarnUsed + 5);
  assert.equal(getStorageUsed(state, 'silo'), initialSiloUsed);

  // Adding a processed food increases Barn, not Granary
  assert.equal(addProduct(state, 'bread', 2), true);
  assert.equal(getStorageUsed(state, 'barn'), initialBarnUsed + 7);
  assert.equal(getStorageUsed(state, 'silo'), initialSiloUsed);

  // Adding upgrade parts increases Granary (silo), not Barn
  assert.equal(addMaterial(state, 'screw', 3), true);
  assert.equal(getStorageUsed(state, 'silo'), initialSiloUsed + 3);
  assert.equal(getStorageUsed(state, 'barn'), initialBarnUsed + 7);

  // Filling Granary blocks additional material drops
  state.siloCapacity = getStorageUsed(state, 'silo') + 1;
  assert.equal(addMaterial(state, 'plank', 2), false);
});

test('harvestPlot returns barn_full when Barn is full', () => {
  const state = createInitialSaveState();
  const plot = state.items.find((i) => i.id === 'plot_6')!;
  assert.equal(plantCropOnPlot(state, plot, 'wheat').ok, true);
  advanceSimulation(state, 30);
  state.barnCapacity = getStorageUsed(state, 'barn');
  const res = harvestPlot(state, plot);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'barn_full');
});

test('Barn and Granary upgrade with coins (+20) and Hay Day parts (with Diamond substitution)', () => {
  const state = createInitialSaveState();
  state.coins = 500;
  state.diamonds = 20;
  state.materials.nail = 2;
  state.materials.screw = 2;
  state.materials.wood_panel = 2;
  state.materials.bolt = 2;
  state.materials.plank = 2;
  state.materials.tape = 2;

  const siloStart = state.siloCapacity;
  const r1 = upgradeStorageWithCoins(state, 'silo');
  assert.equal(r1.ok, true);
  assert.equal(state.siloCapacity, siloStart + 20);

  assert.equal(canUpgradeStorageWithParts(state, 'silo'), true);
  const r2 = upgradeStorageWithParts(state, 'silo');
  assert.equal(r2.ok, true);
  assert.equal(state.siloCapacity, siloStart + 45);
  assert.equal(state.materials.nail, 1);
  assert.equal(state.materials.screw, 1);
  assert.equal(state.materials.wood_panel, 1);

  const barnStart = state.barnCapacity;
  const r3 = upgradeStorageWithCoins(state, 'barn');
  assert.equal(r3.ok, true);
  assert.equal(state.barnCapacity, barnStart + 20);

  const r4 = upgradeStorageWithParts(state, 'barn');
  assert.equal(r4.ok, true);
  assert.equal(state.barnCapacity, barnStart + 50);
  assert.equal(state.materials.bolt, 1);
  assert.equal(state.materials.plank, 1);
  assert.equal(state.materials.tape, 1);

  // Missing parts with Diamond substitution
  state.materials.nail = 0;
  assert.equal(upgradeStorageWithParts(state, 'silo', false).ok, false);
  const beforeDia = state.diamonds;
  const rSub = upgradeStorageWithParts(state, 'silo', true);
  assert.equal(rSub.ok, true);
  assert.ok(state.diamonds < beforeDia);
});

test('progressive EXP curve matches Math.floor(50 * Math.pow(level, 1.85))', () => {
  assert.equal(expRequiredForLevel(1), 50);
  assert.equal(expRequiredForLevel(2), Math.floor(50 * Math.pow(2, 1.85)));
  assert.equal(expRequiredForLevel(10), Math.floor(50 * Math.pow(10, 1.85)));
});

test('zone expansion requires level + Land Deed/Mallet/Marker Stake and supports Diamond sub', () => {
  const state = createInitialSaveState();
  state.level = 1;
  assert.equal(unlockZoneWithMaterials(state, 'east_meadow').reason, 'level_locked');

  state.level = 10;
  state.materials.land_deed = 5;
  state.materials.mallet = 5;
  state.materials.marker_stake = 5;
  const res = unlockZoneWithMaterials(state, 'east_meadow');
  assert.equal(res.ok, true);
  assert.ok(state.unlockedZones.includes('east_meadow'));
});

test('Diamond speed-up finishes crops and machine jobs dynamically', () => {
  const state = createInitialSaveState();
  state.diamonds = 15;
  assert.ok(getSpeedUpDiamondCost(20, 0) >= 1);
  assert.ok(getSpeedUpDiamondCost(3600, 50) <= getSpeedUpDiamondCost(3600, 0));

  const plot = state.items.find((i) => i.id === 'plot_6')!;
  assert.equal(plantCropOnPlot(state, plot, 'corn').ok, true);
  const resPlot = speedUpPlot(state, plot);
  assert.equal(resPlot.ok, true);
  assert.equal(getCropStage(plot.plot, state.simTime).stage, 3);

  const mill = state.items.find((i) => i.id === 'mill_1')!;
  assert.equal(startProduction(state, mill, 'r_feed_chicken').ok, true);
  const resJob = speedUpMachineJob(state, mill);
  assert.equal(resJob.ok, true);
  assert.ok(state.simTime >= mill.queue![0].readyAt);
});

test('Roadside custom pricing enforces LV.7 unlock and max price cap', () => {
  const state = createInitialSaveState();
  state.inventory.wheat = 5;
  assert.equal(sellOnRoadsideCustom(state, 'rs_1', 'wheat', 2, 10, false).reason, 'level_locked');
  state.level = 7;
  const maxP = getRoadsideMaxPrice('wheat', 2);
  const res = sellOnRoadsideCustom(state, 'rs_1', 'wheat', 2, maxP, true, false);
  assert.equal(res.ok, true);
  const slot = state.roadside.find((s) => s.id === 'rs_1')!;
  assert.equal(slot.price, maxP);
  assert.equal(slot.advertised, true);
});

test('Mine extraction, Tom errand boy, and Mystery Toolbox work properly', () => {
  const state = createInitialSaveState();
  state.level = 14;
  state.materials.pickaxe = 2;
  const mineRes = mineExtract(state, 'pickaxe');
  assert.equal(mineRes.ok, true);
  assert.ok((state.stats.oreMined || 0) >= 3);

  state.diamonds = 20;
  state.coins = 2000;
  assert.equal(hireTom(state, 'trial').ok, true);
  assert.equal(fetchWithTom(state, { materialId: 'axe' }).ok, true);
  assert.ok(state.tomHelper?.pendingOffer);
  assert.equal(acceptTomOffer(state).ok, true);

  const boxBefore = state.mysteryBoxesOpened || 0;
  const reward = openMysteryToolbox(state);
  assert.equal(state.mysteryBoxesOpened, boxBefore + 1);
  assert.ok(reward.coins > 0 || reward.diamonds > 0 || (reward.vouchers || 0) > 0 || !!reward.materialId);
});

test('global economy multipliers scale earned EXP', () => {
  const state = createInitialSaveState();
  state.economyConfig = {
    expMultiplier: 2,
    coinMultiplier: 2,
    dropRatePct: 10,
    speedUpDiscountPct: 0,
    unlockAllAreasOverride: false,
  };
  const expBefore = state.exp;
  addExp(state, 10);
  assert.equal(state.exp, expBefore + 20);
});

test('9-slot order board, level-based discard cooldown, fast mode, and diamond skip', () => {
  const state = createInitialSaveState();
  assert.equal(state.orders.length, 9);
  assert.equal(getOrderDiscardCooldownSec(3, false), 360);
  assert.equal(getOrderDiscardCooldownSec(10, false), 360);
  assert.ok(getOrderDiscardCooldownSec(18, false) > 360 && getOrderDiscardCooldownSec(18, false) < 1800);
  assert.equal(getOrderDiscardCooldownSec(25, false), 1800);
  assert.equal(getOrderDiscardCooldownSec(25, true), 180);

  assert.equal(getDiscardSkipDiamondCost(300, false), 1);
  assert.equal(getDiscardSkipDiamondCost(600, false), 2);
  assert.equal(getDiscardSkipDiamondCost(1500, false), 3);

  const first = state.orders[0];
  const now = 1_700_000_000_000;
  const disc = discardOrderSlot(state, first.id, now);
  assert.equal(disc.ok, true);
  assert.equal(state.orders.length, 8);
  assert.equal(state.discardedOrderSlots?.length, 1);

  const diaBefore = state.diamonds;
  const skip = skipDiscardedOrderSlot(state, disc.slotIndex!, now + 1000);
  assert.equal(skip.ok, true);
  assert.equal(state.orders.length, 9);
  assert.ok(state.diamonds < diaBefore);

  // Admin refresh restores all 9 slips and clears cooldowns
  discardOrderSlot(state, state.orders[1].id, now);
  refreshAllOrdersNow(state, now + 2000);
  assert.equal(state.orders.length, 9);
  assert.equal(state.discardedOrderSlots?.length, 0);

  // Offline expiry refills discarded slots
  const d2 = discardOrderSlot(state, state.orders[2].id, now);
  assert.equal(refreshExpiredOrderSlots(state, d2.expiresAtMs! + 10), 1);
  assert.equal(state.orders.length, 9);
});

test('Faster Trucks queue stacks multiple consecutive orders and pays out on return', () => {
  const state = createInitialSaveState();
  state.inventory.wheat = 20;
  state.inventory.corn = 20;
  state.inventory.egg = 10;
  state.inventory.milk = 10;
  state.inventory.bread = 10;

  const t0 = 1_700_000_000_000;
  const ord1 = state.orders[0];
  const ord2 = state.orders[1];
  const coinsBefore = state.coins;
  const expBefore = state.exp;

  const s1 = sendTruckOrder(state, ord1.id, t0);
  assert.equal(s1.ok, true);
  assert.equal(s1.startedNewTrip, true);
  assert.equal(state.orders.length, 9);
  assert.notEqual(state.orders[0].id, ord1.id); // instant zero-cooldown replacement

  // Second order immediately dispatched while truck is still away
  const s2 = sendTruckOrder(state, ord2.id, t0 + 2000);
  assert.equal(s2.ok, true);
  assert.equal(s2.startedNewTrip, false);
  assert.equal(state.truckQueue?.pendingOrders, 2);
  assert.equal(state.truckQueue?.stackedCoins, ord1.coinReward + ord2.coinReward);
  assert.equal(state.coins, coinsBefore); // not paid until collected

  // Cannot collect before truck returns
  assert.equal(collectTruckRewardStack(state, t0 + 5000).ok, false);

  // Collect once truck returns (~12s)
  const col = collectTruckRewardStack(state, t0 + 12500);
  assert.equal(col.ok, true);
  assert.equal(col.ordersCount, 2);
  // Level up from stacked EXP grants extra bonus coins (+100 at LV.1 -> LV.2)
  assert.ok(state.coins >= coinsBefore + ord1.coinReward + ord2.coinReward);
  assert.ok(state.exp > expBefore || state.level > 1);
  assert.equal(state.truckQueue?.pendingOrders, 0);
});

test('Barn & Silo upgrade parts scale +1 per tier (1, 2, 3...) and drops obey daily cap', () => {
  assert.equal(getStoragePartsUpgradeSpec('barn', 0).requiredEach, 1);
  assert.equal(getStoragePartsUpgradeSpec('barn', 1).requiredEach, 2);
  assert.equal(getStoragePartsUpgradeSpec('silo', 2).requiredEach, 3);

  const state = createInitialSaveState();
  state.materials.bolt = 10;
  state.materials.plank = 10;
  state.materials.tape = 10;
  assert.equal(upgradeStorageWithParts(state, 'barn').ok, true);
  assert.equal(state.barnUpgradeTier, 1);
  assert.equal(state.materials.bolt, 9);
  assert.equal(upgradeStorageWithParts(state, 'barn').ok, true);
  assert.equal(state.barnUpgradeTier, 2);
  assert.equal(state.materials.bolt, 7);

  // Action-based RNG drop system with custom threshold & daily cap
  state.economyConfig = {
    expMultiplier: 1,
    coinMultiplier: 1,
    dropRatePct: 10,
    speedUpDiscountPct: 0,
    actionsPerDrop: 4,
    dailyDropCap: 10,
  };
  state.siloCapacity = 200;
  let drops = 0;
  let hitCap = false;
  for (let i = 0; i < 80; i++) {
    const d = recordFarmingActionAndRollDrop(state, '2026-12-29', i + 1);
    if (d.dropped) drops++;
    if (d.capReached) hitCap = true;
  }
  assert.equal(drops, 10);
  assert.equal(hitCap, true);
  assert.equal(state.materialDropTracker?.dropsToday, 10);
});

test('Red Mystery Box enforces daily free quota, diamond extra unlock, rollover reset, and admin override', () => {
  const state = createInitialSaveState();
  state.diamonds = 10;
  const day1 = new Date(2026, 11, 29, 10, 0, 0).getTime();

  // Default limit is 3 free boxes per day
  assert.equal(getMysteryBoxRemainingFree(state, day1).remaining, 3);
  for (let i = 0; i < 3; i++) {
    const res = openMysteryBoxWithQuota(state, { nowMs: day1 });
    assert.equal(res.ok, true);
    assert.equal(res.paidExtra, false);
    assert.equal(res.remainingFree, 2 - i);
    assert.ok(res.coins > 0 || res.diamonds > 0 || res.vouchers > 0 || !!res.materialId);
  }

  // 4th free attempt is rejected
  const blocked = openMysteryBoxWithQuota(state, { nowMs: day1 });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'daily_limit');
  assert.equal(blocked.remainingFree, 0);

  // Paid extra open spends 5 Diamonds and still yields reward
  const diamondsBefore = state.diamonds;
  const paid = openMysteryBoxWithQuota(state, { useDiamonds: true, nowMs: day1 });
  assert.equal(paid.ok, true);
  assert.equal(paid.paidExtra, true);
  assert.equal(paid.diamondsSpent, MYSTERY_BOX_EXTRA_DIAMOND_COST);
  assert.equal(state.diamonds, diamondsBefore - MYSTERY_BOX_EXTRA_DIAMOND_COST + paid.diamonds);

  // Insufficient diamonds rejected when trying another extra box
  state.diamonds = 2;
  const noDia = openMysteryBoxWithQuota(state, { useDiamonds: true, nowMs: day1 });
  assert.equal(noDia.ok, false);
  assert.equal(noDia.reason, 'no_diamonds');

  // Admin reset immediately restores free opens
  resetMysteryBoxQuota(state, day1);
  assert.equal(getMysteryBoxRemainingFree(state, day1).remaining, 3);

  // Use all 3 again, then roll over to next local midnight
  for (let i = 0; i < 3; i++) {
    assert.equal(openMysteryBoxWithQuota(state, { nowMs: day1 }).ok, true);
  }
  assert.equal(getMysteryBoxRemainingFree(state, day1).remaining, 0);
  const nextDay = new Date(2026, 11, 30, 0, 5, 0).getTime();
  assert.equal(getMysteryBoxRemainingFree(state, nextDay).remaining, 3);

  // Custom Admin limit overrides default 3
  state.economyConfig = {
    expMultiplier: 1,
    coinMultiplier: 1,
    dropRatePct: 10,
    speedUpDiscountPct: 0,
    mysteryBoxDailyLimit: 5,
  };
  assert.equal(getMysteryBoxRemainingFree(state, nextDay).limit, 5);
  assert.equal(getMysteryBoxRemainingFree(state, nextDay).remaining, 5);
});

test('Mystery Box strict YYYY-MM-DD validation prevents bypass/corrupt timestamps', () => {
  const state = createInitialSaveState();
  const now = new Date(2026, 11, 29, 12, 0, 0).getTime();

  // Corrupt date format forces clean reset
  state.mysteryBoxQuota = {
    dayKey: 'invalid-date',
    lastResetDate: 'not-a-date',
    openedToday: 99,
    lastResetAtMs: now,
  };
  assert.equal(getMysteryBoxRemainingFree(state, now).used, 0);
  assert.equal(state.mysteryBoxQuota.lastResetDate, '2026-12-29');

  // Future timestamp manipulation resets safely
  state.mysteryBoxQuota = {
    dayKey: '2026-12-29',
    lastResetDate: '2026-12-29',
    openedToday: 2,
    lastResetAtMs: now + 60 * 60 * 1000,
  };
  assert.equal(getMysteryBoxRemainingFree(state, now).used, 0);

  // Negative/NaN openedToday is normalized safely
  state.mysteryBoxQuota = {
    dayKey: '2026-12-29',
    lastResetDate: '2026-12-29',
    openedToday: -5,
    lastResetAtMs: now,
  };
  assert.equal(getMysteryBoxRemainingFree(state, now).used, 0);

  // Unix timestamps mysteryBoxLastOpenedAt & mysteryBoxNextResetTime auto-reset cleanly
  const openRes = openMysteryBoxWithQuota(state, { nowMs: now });
  assert.equal(openRes.ok, true);
  assert.equal(state.mysteryBoxQuota.mysteryBoxLastOpenedAt, now);
  const nextReset = state.mysteryBoxQuota.mysteryBoxNextResetTime || 0;
  assert.ok(nextReset > now);
  assert.equal(getMysteryBoxRemainingFree(state, now + 1000).used, 1);
  assert.equal(getMysteryBoxRemainingFree(state, now + 1000).lastOpenedAtMs, now);

  // Reaching nextResetTime triggers auto-reset to 0 and advances nextResetTime
  const afterReset = getMysteryBoxRemainingFree(state, nextReset);
  assert.equal(afterReset.used, 0);
  assert.equal(afterReset.remaining, 3);
  assert.ok((state.mysteryBoxQuota.mysteryBoxNextResetTime || 0) > nextReset);
});

test('Uncle Mhom-Maem NPC farm, 24h discounted shop, and reverse roadside buyer bot work properly', () => {
  // TH/EN localization
  assert.equal(getNpcDisplayName('th'), 'ลุงมอมแมม');
  assert.equal(getNpcDisplayName('en'), 'Uncle Mhom-Maem');

  // Pre-built farm has core buildings, animals, crops, and zero event-only items
  const layout = buildUncleMhomMaemFarmLayout();
  assert.ok(layout.items.length >= 25);
  assert.ok(layout.items.some((i) => i.kind === 'barn'));
  assert.ok(layout.items.some((i) => i.kind === 'coop_chicken'));
  assert.ok(layout.items.some((i) => i.kind === 'pen_cow'));
  assert.equal(layout.items.some((i) => isEventPlaceable(i.kind)), false);

  // Shop stock has 6-8 discounted items including at least 1 tool/upgrade material
  const stock = generateUncleRoadsideStock(1000);
  assert.ok(stock.length >= 6 && stock.length <= 8);
  assert.ok(stock.some((s) => !!s.materialId));
  assert.ok(stock.some((s) => !!s.productId));
  assert.ok(stock.every((s) => (s.discountPct || 0) >= 20 && s.price > 0 && !s.sold));

  // Reverse Roadside Shop buyer bot buys exactly 1 stale unsold item
  const state = createInitialSaveState();
  state.economyConfig = {
    expMultiplier: 1,
    coinMultiplier: 1,
    dropRatePct: 10,
    speedUpDiscountPct: 0,
    npcBuyerDelayMin: 10,
  };
  const baseMs = 1_700_000_000_000;
  state.roadside[0].productId = 'wheat';
  state.roadside[0].qty = 3;
  state.roadside[0].price = 25;
  state.roadside[0].listedAt = state.simTime;
  state.roadside[0].listedAtMs = baseMs;
  state.roadside[0].sold = false;
  state.roadside[1].productId = 'corn';
  state.roadside[1].qty = 2;
  state.roadside[1].price = 30;
  state.roadside[1].listedAt = state.simTime;
  state.roadside[1].listedAtMs = baseMs;
  state.roadside[1].sold = false;

  // Before 10 minutes: no buy
  assert.equal(checkUncleAutoBuyRoadside(state, baseMs + 5 * 60_000).bought, false);
  // After 11 minutes: buys 1 stale listing and tags buyerName
  const res = checkUncleAutoBuyRoadside(state, baseMs + 11 * 60_000);
  assert.equal(res.bought, true);
  assert.equal(state.roadside[0].sold, true);
  assert.equal(state.roadside[0].buyerName, 'ลุงมอมแมม');
  // Shop refreshes every 30 minutes
  assert.equal(UNCLE_SHOP_REFRESH_MS, 30 * 60 * 1000);
  assert.equal(NPC_LUNG_MAX_LEVEL, 99);

  // Autonomous farm growth advances over time and caps strictly at LV.99
  const startProg = { level: 45, lastGrowthAtMs: baseMs };
  const after3h = computeUncleGrowth(startProg, baseMs + 6 * UNCLE_GROWTH_INTERVAL_MS);
  assert.equal(after3h.level, 51);
  const afterHuge = computeUncleGrowth(startProg, baseMs + 100 * UNCLE_GROWTH_INTERVAL_MS);
  assert.equal(afterHuge.level, 99);

  // Higher level farms expand with more items & trophy at LV.99 (still zero event items)
  const lv45 = buildUncleMhomMaemFarmLayout(45);
  const lv99 = buildUncleMhomMaemFarmLayout(99);
  assert.ok(lv99.items.length > lv45.items.length);
  assert.ok(lv99.items.some((i) => i.kind === 'golden_rooster'));
  assert.equal(lv99.items.some((i) => isEventPlaceable(i.kind)), false);
});

test('new Sugar Mill, Loom, BBQ Grill, and chained recipes produce and collect cleanly', () => {
  const state = createInitialSaveState();
  state.level = 5;
  state.barnCapacity = 200;
  state.inventory.sugarcane = 20;
  state.inventory.wool = 20;
  state.inventory.bacon = 10;
  state.inventory.egg = 10;
  state.inventory.corn = 10;
  state.inventory.pumpkin = 10;
  state.inventory.wheat = 20;
  state.inventory.apple = 10;
  state.inventory.strawberry = 10;
  state.inventory.milk = 10;

  assert.equal(PLACEABLES.sugar_mill.shopTab, 'machine');
  assert.equal(PLACEABLES.loom.shopTab, 'machine');
  assert.equal(PLACEABLES.bbq_grill.shopTab, 'machine');

  const sugarMill = { id: 'sm_test', kind: 'sugar_mill' as const, x: 0, z: 0, rotation: 0, queue: [], maxSlots: 5 };
  const loom = { id: 'lm_test', kind: 'loom' as const, x: 0, z: 0, rotation: 0, queue: [], maxSlots: 5 };
  const grill = { id: 'gr_test', kind: 'bbq_grill' as const, x: 0, z: 0, rotation: 0, queue: [], maxSlots: 5 };
  const bakery = state.items.find((i) => i.id === 'bakery_1')!;
  bakery.maxSlots = 5;
  const juice = { id: 'jp_test', kind: 'juice_press' as const, x: 0, z: 0, rotation: 0, queue: [], maxSlots: 5 };
  const cake = { id: 'ck_test', kind: 'cake_oven' as const, x: 0, z: 0, rotation: 0, queue: [], maxSlots: 5 };
  state.items.push(sugarMill, loom, grill, juice, cake);

  // Sugar Mill -> brown_sugar & syrup
  assert.equal(startProduction(state, sugarMill, 'r_brown_sugar').ok, true);
  assert.equal(startProduction(state, sugarMill, 'r_syrup').ok, true);
  advanceSimulation(state, 60);
  const colSugar = collectReadyProduction(state, sugarMill);
  assert.equal(colSugar.ok, true);
  assert.ok((state.inventory.brown_sugar || 0) >= 1);
  assert.ok((state.inventory.syrup || 0) >= 1);

  // Ensure ingredients for chained recipes
  state.inventory.brown_sugar = 5;
  state.inventory.syrup = 5;
  state.inventory.butter = 5;
  state.inventory.yarn = 5;
  assert.equal(startProduction(state, bakery, 'r_honey_bread').ok, true);
  assert.equal(startProduction(state, juice, 'r_berry_smoothie').ok, true);
  assert.equal(startProduction(state, cake, 'r_glazed_cake').ok, true);

  // Loom -> yarn, scarf, sweater
  assert.equal(startProduction(state, loom, 'r_yarn').ok, true);
  assert.equal(startProduction(state, loom, 'r_scarf').ok, true);
  assert.equal(startProduction(state, loom, 'r_sweater').ok, true);

  // BBQ Grill -> bacon_and_eggs, grilled_corn, grilled_pumpkin
  assert.equal(startProduction(state, grill, 'r_bacon_and_eggs').ok, true);
  assert.equal(startProduction(state, grill, 'r_grilled_corn').ok, true);
  assert.equal(startProduction(state, grill, 'r_grilled_pumpkin').ok, true);

  advanceSimulation(state, 180);
  assert.equal(collectReadyProduction(state, bakery).ok, true);
  assert.equal(collectReadyProduction(state, juice).ok, true);
  assert.equal(collectReadyProduction(state, cake).ok, true);
  assert.equal(collectReadyProduction(state, loom).ok, true);
  assert.equal(collectReadyProduction(state, grill).ok, true);

  assert.ok((state.inventory.honey_bread || 0) >= 1);
  assert.ok((state.inventory.berry_smoothie || 0) >= 1);
  assert.ok((state.inventory.glazed_cake || 0) >= 1);
  assert.ok((state.inventory.yarn || 0) >= 1);
  assert.ok((state.inventory.scarf || 0) >= 1);
  assert.ok((state.inventory.sweater || 0) >= 1);
  assert.ok((state.inventory.bacon_and_eggs || 0) >= 1);
  assert.ok((state.inventory.grilled_corn || 0) >= 1);
  assert.ok((state.inventory.grilled_pumpkin || 0) >= 1);
});

test('Machine Mastery (1–3 stars) handles legacy saves and applies coin, EXP, and speed perks', () => {
  const state = createInitialSaveState();
  state.level = 5;
  state.barnCapacity = 200;
  // Backward compatibility: legacy save has undefined machineMastery
  delete state.machineMastery;
  const initInfo = getMachineMasteryInfo(state, 'bakery');
  assert.equal(initInfo.stars, 0);
  assert.equal(initInfo.coinBonusMult, 1);
  assert.equal(initInfo.expBonusMult, 1);
  assert.equal(initInfo.timeMult, 1);

  const breadRecipe = RECIPES.find((r) => r.id === 'r_bread')!;
  assert.equal(getEffectiveRecipeDuration(state, breadRecipe), breadRecipe.durationSec);

  // Star up via collectReadyProduction
  const bakery = state.items.find((i) => i.id === 'bakery_1')!;
  bakery.queue = [
    { id: 'j1', recipeId: 'r_bread', startedAt: 0, readyAt: 1 },
    { id: 'j2', recipeId: 'r_bread', startedAt: 0, readyAt: 1 },
    { id: 'j3', recipeId: 'r_bread', startedAt: 0, readyAt: 1 },
    { id: 'j4', recipeId: 'r_bread', startedAt: 0, readyAt: 1 },
  ];
  state.simTime = 10;
  const col1 = collectReadyProduction(state, bakery);
  assert.equal(col1.ok, true);
  assert.equal(col1.masteryStars, 1);
  assert.equal(col1.masteryLeveledUp, true);

  // Star 1 gives +10% Coins on NPC visitor sale & order bonus
  assert.equal(getProductMasteryCoinMultiplier(state, 'bread'), 1.1);
  state.npcVisitor = {
    id: 'npc_test',
    name: 'Test',
    productId: 'bread',
    qty: 2,
    coinOffer: 100,
    expReward: 5,
    arrivedAt: 0,
    personality: 'balanced',
    shirtHex: '#fff',
    hatHex: '#fff',
    ribbonHex: '#fff',
    askingText: 'hi',
  };
  state.inventory.bread = 5;
  const coinsBeforeNpc = state.coins;
  assert.equal(acceptNpcVisitor(state).ok, true);
  assert.equal(state.coins, coinsBeforeNpc + 110);

  const sampleOrder = {
    id: 'ord_test',
    customer: 'Test Customer',
    title: 'Test Order',
    items: [{ productId: 'bread' as const, qty: 2 }],
    coinReward: 50,
    expReward: 10,
  };
  const expectedBonus = Math.max(1, Math.round(PRODUCTS.bread.sellPrice * 2 * 0.1));
  assert.equal(getOrderMasteryCoinBonus(state, sampleOrder), expectedBonus);

  // Star 2 gives +15% EXP on collection
  state.machineMastery = { bakery: { producedCount: 12, totalProdSec: 0 } };
  assert.equal(getMachineMasteryInfo(state, 'bakery').stars, 2);
  bakery.queue = [{ id: 'j5', recipeId: 'r_bread', startedAt: 0, readyAt: 1 }];
  const col2 = collectReadyProduction(state, bakery);
  assert.equal(col2.ok, true);
  assert.equal(col2.exp, Math.round(breadRecipe.exp * 1.15));

  // Star 3 gives -15% production duration
  state.machineMastery = { bakery: { producedCount: 24, totalProdSec: 0 } };
  assert.equal(getMachineMasteryInfo(state, 'bakery').stars, 3);
  const discountedSec = getEffectiveRecipeDuration(state, breadRecipe);
  assert.equal(discountedSec, Math.max(5, Math.round(breadRecipe.durationSec * 0.85)));
  assert.ok(discountedSec < breadRecipe.durationSec);

  state.inventory.wheat = 10;
  state.simTime = 100;
  assert.equal(startProduction(state, bakery, 'r_bread').ok, true);
  const addedJob = bakery.queue![bakery.queue!.length - 1];
  assert.equal(addedJob.readyAt - addedJob.startedAt, discountedSec);
});

test('two-sided road tiles are non-buildable and across-the-road zones enforce prerequisite & adjacency gates', () => {
  const state = createInitialSaveState();
  // Road tiles z = 20..21 are never buildable
  assert.equal(isRoadTile(19), false);
  assert.equal(isRoadTile(20), true);
  assert.equal(isRoadTile(21), true);
  assert.equal(isRoadTile(22), false);
  assert.equal(canPlaceItem(state, 'flower_bed', 8, 20, 0), false);
  assert.equal(canPlaceItem(state, 'flower_bed', 8, 21, 0), false);
  // Locked across-the-road tile cannot be built on
  assert.equal(canPlaceItem(state, 'flower_bed', 6, 23, 0), false);

  // At LV.10 without south_pasture unlocked, across-the-road roadside zone is gated
  state.level = 10;
  const blockedRoad = checkZoneUnlockEligibility(state, 'south_road_1');
  assert.equal(blockedRoad.eligible, false);
  assert.equal(blockedRoad.reason, 'need_main_roadside');

  // Unlocking south_pasture unlocks Row 1 eligibility
  state.unlockedZones.push('south_pasture');
  assert.equal(checkZoneUnlockEligibility(state, 'south_road_1').eligible, true);

  // Or reaching LV.22 bypasses the main roadside prerequisite
  state.unlockedZones = ['starter'];
  state.level = 22;
  assert.equal(checkZoneUnlockEligibility(state, 'south_road_2').eligible, true);

  // Row 2 across-the-road zone requires an adjacent Row 1 zone to be unlocked first
  const deepBlocked = checkZoneUnlockEligibility(state, 'south_deep_2');
  assert.equal(deepBlocked.eligible, false);
  assert.equal(deepBlocked.reason, 'not_adjacent');
});

test('unlocking across-the-road zones spends coins & permits, grants EXP, and transfers hidden decor ownership', () => {
  const state = createInitialSaveState();
  state.level = 24;
  state.coins = 5000;
  state.exp = 0;
  state.materials.land_deed = 20;
  state.materials.mallet = 20;
  state.materials.marker_stake = 20;
  state.materials.expansion_permit = 0;
  state.unlockedZones.push('south_pasture');

  // Unlock south_road_2 (costs 400 coins, 85 EXP, hidden fountain)
  const coinsBefore = state.coins;
  const rRoad = unlockZoneWithMaterials(state, 'south_road_2');
  assert.equal(rRoad.ok, true);
  assert.equal(rRoad.coinsSpent, 400);
  assert.equal(rRoad.expEarned, 85);
  assert.equal(rRoad.unlockedDecorKind, 'fountain');
  assert.equal(state.coins, coinsBefore - 400);
  assert.ok(state.unlockedZones.includes('south_road_2'));
  assert.equal(canPlaceItem(state, 'flower_bed', 5, 22, 0), true);
  assert.ok(state.items.some((it) => it.kind === 'fountain'));

  // Now south_deep_2 is adjacent, but requires 2 expansion_permits
  assert.equal(checkZoneUnlockEligibility(state, 'south_deep_2').eligible, true);
  assert.equal(unlockZoneWithMaterials(state, 'south_deep_2', false).reason, 'missing_parts');

  state.materials.expansion_permit = 3;
  const rDeep = unlockZoneWithMaterials(state, 'south_deep_2');
  assert.equal(rDeep.ok, true);
  assert.equal(state.materials.expansion_permit, 1);
  assert.equal(rDeep.unlockedDecorKind, 'gazebo');
  assert.ok(state.items.some((it) => it.kind === 'gazebo'));

  // Admin toggle cleanly locks and unlocks zones
  toggleZoneForAdmin(state, 'south_deep_2', false);
  assert.equal(state.unlockedZones.includes('south_deep_2'), false);
  toggleZoneForAdmin(state, 'south_deep_2', true);
  assert.equal(state.unlockedZones.includes('south_deep_2'), true);
});

test('rightward extended zones on both sides enforce Hay Day adjacency and grant hidden decor', () => {
  const state = createInitialSaveState();
  state.level = 30;
  state.coins = 20000;
  state.materials.land_deed = 50;
  state.materials.mallet = 50;
  state.materials.marker_stake = 50;
  state.materials.expansion_permit = 10;

  // Main Farm rightward zones require east_meadow first
  assert.equal(checkZoneUnlockEligibility(state, 'east_ext_1').reason, 'not_adjacent');
  state.unlockedZones.push('east_meadow');
  assert.equal(checkZoneUnlockEligibility(state, 'east_ext_1').eligible, true);
  assert.equal(checkZoneUnlockEligibility(state, 'east_ext_3').reason, 'not_adjacent');

  const r1 = unlockZoneWithMaterials(state, 'east_ext_1');
  assert.equal(r1.ok, true);
  assert.equal(r1.unlockedDecorKind, 'sakura_tree');
  assert.ok(state.items.some((it) => it.kind === 'sakura_tree' && it.x === 22 && it.z === 6));
  assert.equal(canPlaceItem(state, 'flower_bed', 20, 4, 0), true);

  // Now east_ext_3 is eligible extending further right
  assert.equal(checkZoneUnlockEligibility(state, 'east_ext_3').eligible, true);
  const r3 = unlockZoneWithMaterials(state, 'east_ext_3');
  assert.equal(r3.ok, true);
  assert.equal(r3.unlockedDecorKind, 'gazebo');

  // Across-the-road rightward zones require roadside adjacency & permit for deep row
  assert.equal(checkZoneUnlockEligibility(state, 'east_road_1').eligible, true); // level >= 22
  assert.equal(checkZoneUnlockEligibility(state, 'east_deep_1').reason, 'not_adjacent');
  const er1 = unlockZoneWithMaterials(state, 'east_road_1');
  assert.equal(er1.ok, true);
  assert.equal(er1.unlockedDecorKind, 'lantern');
  assert.equal(checkZoneUnlockEligibility(state, 'east_deep_1').eligible, true);
  const ed1 = unlockZoneWithMaterials(state, 'east_deep_1');
  assert.equal(ed1.ok, true);
  assert.equal(ed1.unlockedDecorKind, 'fountain');
  assert.ok(state.items.some((it) => it.kind === 'fountain' && it.x === 22 && it.z === 29));
  assert.equal(canPlaceItem(state, 'flower_bed', 20, 27, 0), true);
  // Road tiles remain non-buildable even on the extended rightward stretch
  assert.equal(canPlaceItem(state, 'flower_bed', 24, 20, 0), false);
  assert.equal(canPlaceItem(state, 'flower_bed', 28, 21, 0), false);
});

test('main farm and across-the-road sides are perfectly symmetrical (width, depth, tiles, zone count, zero gaps/overlaps)', () => {
  const mainZones = ZONES.filter((z) => (z.side ?? 'main') === 'main');
  const acrossZones = ZONES.filter((z) => z.side === 'across_road');

  // Equal zone counts (13 each)
  assert.equal(mainZones.length, acrossZones.length);
  assert.equal(mainZones.length, 13);

  const checkRectCoverage = (zones: typeof ZONES, expectZ0: number, expectZ1: number) => {
    const seen = new Set<string>();
    let totalArea = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const z of zones) {
      minX = Math.min(minX, z.minX);
      maxX = Math.max(maxX, z.maxX);
      minZ = Math.min(minZ, z.minZ);
      maxZ = Math.max(maxZ, z.maxZ);
      for (let x = z.minX; x <= z.maxX; x++) {
        for (let gz = z.minZ; gz <= z.maxZ; gz++) {
          const key = `${x},${gz}`;
          assert.equal(seen.has(key), false, `Overlapping tile ${key} in zone ${z.id}`);
          seen.add(key);
          totalArea += 1;
        }
      }
    }

    assert.equal(minX, 0);
    assert.equal(maxX, GRID_W - 1);
    assert.equal(minZ, expectZ0);
    assert.equal(maxZ, expectZ1);
    const expectedArea = GRID_W * (expectZ1 - expectZ0 + 1);
    assert.equal(totalArea, expectedArea);
    return { w: maxX - minX + 1, d: maxZ - minZ + 1, totalArea };
  };

  const mainCov = checkRectCoverage(mainZones, 0, ROAD_Z_MIN - 1);
  const acrossCov = checkRectCoverage(acrossZones, ROAD_Z_MAX + 1, GRID_H - 1);
  assert.equal(mainCov.w, acrossCov.w);
  assert.equal(mainCov.d, acrossCov.d);
  assert.equal(mainCov.d, GRID_H_MAIN);
  assert.equal(mainCov.totalArea, acrossCov.totalArea);

  // Verify new corner & estate zones respect adjacency
  const state = createInitialSaveState();
  state.level = 30;
  assert.equal(checkZoneUnlockEligibility(state, 'east_north_1').reason, 'not_adjacent');
  assert.equal(checkZoneUnlockEligibility(state, 'east_south_1').reason, 'not_adjacent');
  assert.equal(checkZoneUnlockEligibility(state, 'south_far_estate').reason, 'not_adjacent');
  state.unlockedZones.push('north_orchard', 'south_pasture', 'south_deep_2');
  assert.equal(checkZoneUnlockEligibility(state, 'east_north_1').eligible, true);
  assert.equal(checkZoneUnlockEligibility(state, 'east_south_1').eligible, true);
  assert.equal(checkZoneUnlockEligibility(state, 'south_far_estate').eligible, true);
});

test('3D arched bridge deck connects tangentially flush with road and clears water surface', () => {
  const half = BRIDGE_SPAN_LEN / 2;
  const west = BRIDGE_CENTER_X - half;
  const east = BRIDGE_CENTER_X + half;

  // Flat outside bridge and flush at both banks
  assert.equal(getRoadDeckY(0), ROAD_BASE_Y);
  assert.equal(getRoadDeckY(west - 2), ROAD_BASE_Y);
  assert.equal(getRoadDeckY(east + 2), ROAD_BASE_Y);
  assert.ok(Math.abs(getRoadDeckY(west) - ROAD_BASE_Y) < 1e-9);
  assert.ok(Math.abs(getRoadDeckY(east) - ROAD_BASE_Y) < 1e-9);

  // Tangential zero slope at both ends and arch peak
  assert.ok(Math.abs(getRoadDeckSlope(west)) < 1e-9);
  assert.ok(Math.abs(getRoadDeckSlope(east)) < 1e-9);
  assert.ok(Math.abs(getRoadDeckSlope(BRIDGE_CENTER_X)) < 1e-9);

  // Arch peak safely above stream water surface (y = 0.02)
  const peakY = getRoadDeckY(BRIDGE_CENTER_X);
  assert.ok(Math.abs(peakY - (ROAD_BASE_Y + BRIDGE_ARCH_HEIGHT)) < 1e-9);
  assert.ok(peakY > 0.5);

  // Positive slope climbing east on west half, negative slope descending on east half
  assert.ok(getRoadDeckSlope(BRIDGE_CENTER_X - half * 0.5) > 0);
  assert.ok(getRoadDeckSlope(BRIDGE_CENTER_X + half * 0.5) < 0);
});



