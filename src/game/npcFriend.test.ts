import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { MOMMANDAY_KINDS } from '../shared/mommandaySet';
import {
  NPC_LUNG_ID,
  NPC_UNCLE_DATA_KEY,
  editNpcUncleMommamStats,
  getUncleFriendSnapshot,
  grantNpcUncleMommamItem,
  grantNpcUncleMommamRewards,
  hasSavedNpcUncleMommamData,
  loadNpcUncleMommamData,
  revokeNpcUncleMommam,
  saveNpcUncleMommamData,
} from './npcFriend';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: createMemoryStorage(),
    configurable: true,
    writable: true,
  });
});

describe('npcUncleMommamData persistence & admin controls', () => {
  it('initializes and persists default data under npcUncleMommamData', () => {
    assert.equal(hasSavedNpcUncleMommamData(), false);
    const loaded = loadNpcUncleMommamData(1_700_000_000_000);
    assert.equal(hasSavedNpcUncleMommamData(), true);
    assert.ok(loaded.coins >= 250_000);
    assert.ok(loaded.diamonds >= 5_000);
    assert.ok(loaded.items.length > 0);
    const raw = globalThis.localStorage.getItem(NPC_UNCLE_DATA_KEY);
    assert.ok(raw, 'expected localStorage key npcUncleMommamData to be populated');
  });

  it('edits currencies, level, EXP, and barn/silo capacities', () => {
    loadNpcUncleMommamData();
    const updated = editNpcUncleMommamStats({
      level: 88,
      exp: 12345,
      coins: 999999,
      diamonds: 7777,
      barnCapacity: 1200,
      siloCapacity: 1000,
    });
    assert.equal(updated.level, 88);
    assert.equal(updated.exp, 12345);
    assert.equal(updated.coins, 999999);
    assert.equal(updated.diamonds, 7777);
    assert.equal(updated.barnCapacity, 1200);
    assert.equal(updated.siloCapacity, 1000);
  });

  it('grants individual items and the full 9-piece MOMMANDAY set into storage', () => {
    const injectRes = grantNpcUncleMommamItem({
      kind: 'product',
      id: 'wheat',
      qty: 25,
      storage: 'silo',
    });
    assert.equal(injectRes.ok, true);
    assert.ok((injectRes.state.inventory.wheat || 0) >= 25);

    const placeables = Object.fromEntries(MOMMANDAY_KINDS.map((k) => [k, 1]));
    const grantRes = grantNpcUncleMommamRewards({
      coins: 50000,
      diamonds: 500,
      placeables,
    });
    assert.equal(grantRes.ok, true);
    for (const kind of MOMMANDAY_KINDS) {
      assert.equal(grantRes.state.storedDecor[kind], 1, `missing ${kind}`);
    }
  });

  it('revokes currencies and items cleanly without going negative', () => {
    const startState = editNpcUncleMommamStats({ coins: 100, diamonds: 10 });
    const initialCorn = startState.inventory.corn || 0;
    grantNpcUncleMommamItem({ kind: 'product', id: 'corn', qty: 5, storage: 'silo' });
    const afterCoins = revokeNpcUncleMommam({ coins: 9999, diamonds: 4 });
    assert.equal(afterCoins.state.coins, 0);
    assert.equal(afterCoins.state.diamonds, 6);

    const afterItem = revokeNpcUncleMommam({
      bucket: 'inventory',
      itemId: 'corn',
      qty: 3,
    });
    assert.equal(afterItem.state.inventory.corn, initialCorn + 2);

    const afterAll = revokeNpcUncleMommam({
      bucket: 'inventory',
      itemId: 'corn',
      removeAll: true,
    });
    assert.equal(afterAll.state.inventory.corn, undefined);
  });

  it('serves live custom placed items and level via getUncleFriendSnapshot()', () => {
    const state = loadNpcUncleMommamData(1_700_000_000_000);
    state.level = 92;
    state.items.push({
      id: 'custom_admin_statue',
      kind: MOMMANDAY_KINDS[0],
      x: 10,
      z: 10,
      rotation: 90,
    });
    saveNpcUncleMommamData(state, 1_700_000_005_000);

    const snap = getUncleFriendSnapshot('th', 1_700_000_006_000);
    assert.equal(snap.userId, NPC_LUNG_ID);
    assert.equal(snap.level, 92);
    assert.equal(
      snap.items.some((it) => it.id === 'custom_admin_statue' && it.kind === MOMMANDAY_KINDS[0]),
      true
    );
  });
});
