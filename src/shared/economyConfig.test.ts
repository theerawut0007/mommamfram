import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialSaveState } from '../game/data.ts';
import {
  adminClearAllDebris,
  adminFillAllMachines,
  adminInjectItem,
  adminInstantFinishAllTimers,
  validateAndNormalizeFullSaveState,
} from '../game/rules.ts';
import {
  DEFAULT_MYSTERY_BOX_RATES,
  sanitizeEconomyConfig,
  sanitizeMysteryBoxRates,
} from './economyConfig.ts';

test('sanitizeMysteryBoxRates clamps values and falls back when all zero', () => {
  const clamped = sanitizeMysteryBoxRates({
    diamonds: 150,
    vouchers: -5,
    upgradeParts: 20.6,
    expansionParts: 'bad',
    coins: 15,
  });
  assert.equal(clamped.diamonds, 100);
  assert.equal(clamped.vouchers, 0);
  assert.equal(clamped.upgradeParts, 21);
  assert.equal(clamped.expansionParts, DEFAULT_MYSTERY_BOX_RATES.expansionParts);
  assert.equal(clamped.coins, 15);

  const zeroFallback = sanitizeMysteryBoxRates({
    diamonds: 0,
    vouchers: 0,
    upgradeParts: 0,
    expansionParts: 0,
    coins: 0,
  });
  assert.deepEqual(zeroFallback, DEFAULT_MYSTERY_BOX_RATES);
});

test('sanitizeEconomyConfig clamps new multipliers and validates world overrides', () => {
  const cfg = sanitizeEconomyConfig({
    growthSpeedMultiplier: 99,
    productionSpeedMultiplier: 0.01,
    truckExpMultiplier: 3.333,
    boatCoinMultiplier: 2.5,
    visitorExpMultiplier: -1,
    fishingLootDropPct: 120,
    miningOreRareMult: 9,
    miningDiamondChancePct: -10,
    mysteryBoxCooldownMin: 5000,
    worldTimeOverride: 'invalid_time',
    worldWeatherOverride: 'rain',
    worldTimeFrozen: 1,
  });

  assert.equal(cfg.growthSpeedMultiplier, 20);
  assert.equal(cfg.productionSpeedMultiplier, 0.25);
  assert.equal(cfg.truckExpMultiplier, 3.33);
  assert.equal(cfg.boatCoinMultiplier, 2.5);
  assert.equal(cfg.visitorExpMultiplier, 0.25);
  assert.equal(cfg.fishingLootDropPct, 100);
  assert.equal(cfg.miningOreRareMult, 5);
  assert.equal(cfg.miningDiamondChancePct, 0);
  assert.equal(cfg.mysteryBoxCooldownMin, 1440);
  assert.equal(cfg.worldTimeOverride, 'auto');
  assert.equal(cfg.worldWeatherOverride, 'rain');
  assert.equal(cfg.worldTimeFrozen, true);
});

test('adminInstantFinishAllTimers completes crops, machines, animals, truck queue & roadside', () => {
  const state = createInitialSaveState();
  state.simTime = 100;
  // Reset all initial plots first so counts are deterministic
  for (const it of state.items) {
    if (it.plot) it.plot.readyAt = state.simTime;
    if (it.orchard) it.orchard.readyAt = state.simTime;
  }
  const plot = state.items.find((it) => it.kind === 'plot');
  if (plot) {
    plot.plot = { cropId: 'wheat', plantedAt: 90, readyAt: 200 };
  }
  state.truckQueue = {
    departedAtMs: 100_000,
    returnsAtMs: 200_000,
    durationMs: 100_000,
    pendingOrders: 1,
    stackedCoins: 50,
    stackedExp: 10,
    stackedMaterials: {},
    stackedVouchers: 0,
    readyToCollect: false,
  };
  state.roadside[0] = {
    id: 'rs_1',
    productId: 'wheat',
    qty: 5,
    price: 20,
    listedAt: 90,
    sold: false,
    sellsAt: 500,
  };

  const res = adminInstantFinishAllTimers(state, 123456);
  if (plot) {
    assert.equal(plot.plot?.readyAt, state.simTime);
    assert.equal(res.crops, 1);
  }
  assert.equal(res.trucks, true);
  assert.equal(state.truckQueue?.readyToCollect, true);
  assert.equal(res.roadside, 1);
  assert.equal(state.roadside[0].sold, true);
});

test('adminClearAllDebris removes clearable obstacles and adminFillAllMachines queues ready products', () => {
  const state = createInitialSaveState();
  state.items.push({
    id: 'obs_test_rock',
    kind: 'rock',
    x: 1,
    z: 1,
    rotation: 0,
    isObstacle: true,
  });
  assert.equal(state.items.some((i) => i.id === 'obs_test_rock'), true);

  const removed = adminClearAllDebris(state);
  assert.equal(removed >= 1, true);
  assert.equal(state.items.some((i) => i.id === 'obs_test_rock'), false);

  state.items.push({
    id: 'gm_bakery_test',
    kind: 'bakery',
    x: 2,
    z: 2,
    rotation: 0,
    maxSlots: 2,
    queue: [],
  });
  const filled = adminFillAllMachines(state);
  assert.equal(filled >= 2, true);
  const bakery = state.items.find((i) => i.id === 'gm_bakery_test');
  assert.equal(bakery?.queue?.length, 2);
  assert.equal(bakery?.queue?.[0].readyAt, state.simTime);
});

test('adminInjectItem adds products, materials, ores, lures & decorations', () => {
  const state = createInitialSaveState();
  const prevWheat = state.inventory.wheat || 0;
  const r1 = adminInjectItem(state, { kind: 'product', id: 'wheat', qty: 15 });
  assert.equal(r1.ok, true);
  assert.equal(state.inventory.wheat, prevWheat + 15);

  const prevNail = state.materials.nail || 0;
  const r2 = adminInjectItem(state, { kind: 'material', id: 'nail', qty: 10 });
  assert.equal(r2.ok, true);
  assert.equal(state.materials.nail, prevNail + 10);

  const prevGold = state.ores?.gold || 0;
  const r3 = adminInjectItem(state, { kind: 'ore', id: 'gold', qty: 5 });
  assert.equal(r3.ok, true);
  assert.equal(state.ores?.gold, prevGold + 5);

  const prevLures = state.lures || 0;
  const r4 = adminInjectItem(state, { kind: 'lure', id: 'fishing_lure', qty: 7 });
  assert.equal(r4.ok, true);
  assert.equal(state.lures, prevLures + 7);

  const prevFence = state.storedDecor.fence || 0;
  const r5 = adminInjectItem(state, { kind: 'placeable', id: 'fence', qty: 4 });
  assert.equal(r5.ok, true);
  assert.equal(state.storedDecor.fence, prevFence + 4);

  const bad = adminInjectItem(state, { kind: 'product', id: 'not_a_real_item', qty: 1 });
  assert.equal(bad.ok, false);
});

test('validateAndNormalizeFullSaveState rejects invalid JSON and clamps valid states', () => {
  const bad = validateAndNormalizeFullSaveState({ foo: 'bar' });
  assert.equal(bad.ok, false);

  const state = createInitialSaveState();
  state.level = 999;
  state.coins = -50;
  state.barnCapacity = 5;
  const okRes = validateAndNormalizeFullSaveState(state);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.state.level, 500);
    assert.equal(okRes.state.coins, 0);
    assert.equal(okRes.state.barnCapacity, 25);
  }
});
