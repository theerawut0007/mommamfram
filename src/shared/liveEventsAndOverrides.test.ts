import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_ECONOMY_CONFIG } from './economyConfig';
import {
  adminForceMarketRegime,
  adminSetItemPriceOverride,
  loadGlobalEconomy,
} from './globalEconomy';
import {
  adminForgivePlayerDebts,
  adminSetPlayerCreditScore,
  borrowCoins,
  getTotalActiveDebt,
  loadBankAccount,
} from './globalBank';
import {
  computeMergedEventConfig,
  createLiveEvent,
  getActiveLiveEvents,
  saveLiveEvents,
  toggleLiveEventActive,
} from './liveEvents';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: mockStorage,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => true,
    },
    configurable: true,
    writable: true,
  });
  return store;
}

test('adminForceMarketRegime shifts unlocked items while preserving locked overrides', () => {
  installMemoryLocalStorage();
  const base = loadGlobalEconomy(1_000);
  const firstId = Object.keys(base.items)[0];
  const secondId = Object.keys(base.items)[1];
  assert.ok(firstId && secondId);

  adminSetItemPriceOverride(firstId, 1.42, true);
  const boomed = adminForceMarketRegime('boom', 2_000);
  assert.equal(boomed.items[firstId].locked, true);
  assert.equal(boomed.items[firstId].multiplier, 1.42);
  assert.ok(boomed.items[secondId].multiplier >= 1.35);

  const crashed = adminForceMarketRegime('recession', 3_000);
  assert.equal(crashed.items[firstId].locked, true);
  assert.equal(crashed.items[firstId].multiplier, 1.42);
  assert.ok(crashed.items[secondId].multiplier <= 0.85);
});

test('adminForgivePlayerDebts clears active loans and records statement entry', () => {
  installMemoryLocalStorage();
  const now = 1_700_000_000_000;
  const eco = loadGlobalEconomy(now);
  const loan = borrowCoins('player_debt_1', 10_000, 50, eco, now);
  assert.equal(loan.ok, true);
  assert.ok(getTotalActiveDebt(loadBankAccount('player_debt_1')) >= 10_000);

  const forgiven = adminForgivePlayerDebts('player_debt_1', now + 5_000);
  assert.ok(forgiven.forgivenAmount >= 10_000);
  assert.equal(getTotalActiveDebt(forgiven.account), 0);
  assert.equal(forgiven.account.loans[0].status, 'paid');
  assert.ok(forgiven.account.statements.some((s) => s.type === 'loan_repay'));
});

test('adminSetPlayerCreditScore clamps score to [300, 850]', () => {
  installMemoryLocalStorage();
  assert.equal(adminSetPlayerCreditScore('player_score_1', 999).creditScore, 850);
  assert.equal(adminSetPlayerCreditScore('player_score_1', 120).creditScore, 300);
  assert.equal(adminSetPlayerCreditScore('player_score_1', 745.6).creditScore, 746);
});

test('computeMergedEventConfig merges active events and ignores paused or expired ones', () => {
  installMemoryLocalStorage();
  saveLiveEvents([]);
  const now = Date.now();
  const baseCfg = {
    ...DEFAULT_ECONOMY_CONFIG,
    expMultiplier: 1,
    growthSpeedMultiplier: 1,
    mysteryBoxDailyLimit: 3,
    landDiscountPct: 0,
  };

  createLiveEvent({
    preset: 'double_exp',
    titleTh: 'EXP x2',
    titleEn: '2x EXP',
    expMultiplier: 2,
    startAtMs: now - 5_000,
    endAtMs: now + 60_000,
  });
  createLiveEvent({
    preset: 'double_growth',
    titleTh: 'โตไว x2',
    titleEn: '2x Growth',
    growthSpeedMultiplier: 2,
    startAtMs: now - 5_000,
    endAtMs: now + 60_000,
  });
  createLiveEvent({
    preset: 'double_mystery_box',
    titleTh: 'กล่องแดง x2',
    titleEn: '2x Box',
    mysteryBoxQuotaMultiplier: 2,
    startAtMs: now - 5_000,
    endAtMs: now + 60_000,
  });
  const landEv = createLiveEvent({
    preset: 'land_discount',
    titleTh: 'ลดที่ดิน 50%',
    titleEn: 'Land -50%',
    landDiscountPct: 50,
    startAtMs: now - 5_000,
    endAtMs: now + 60_000,
  });
  // Expired event should be ignored
  createLiveEvent({
    preset: 'custom',
    titleTh: 'Expired',
    titleEn: 'Expired',
    expMultiplier: 5,
    startAtMs: now - 120_000,
    endAtMs: now - 60_000,
  });

  const merged = computeMergedEventConfig(baseCfg, now);
  assert.equal(merged.expMultiplier, 2);
  assert.equal(merged.growthSpeedMultiplier, 2);
  assert.equal(merged.mysteryBoxDailyLimit, 6);
  assert.equal(merged.landDiscountPct, 50);

  // Pausing land discount reverts it cleanly
  toggleLiveEventActive(landEv.id, false);
  const afterPause = computeMergedEventConfig(baseCfg, now);
  assert.equal(afterPause.landDiscountPct, 0);
  assert.equal(getActiveLiveEvents(now).length, 3);
});
