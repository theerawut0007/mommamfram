import assert from 'node:assert/strict';
import test from 'node:test';
import { PLACEABLES } from '../game/data';
import { dropSlotItem, ensureAndSyncInventory } from '../game/inventorySystem';
import type { PlaceableKind, SaveState } from '../game/types';
import { sanitizeRewards } from './localMailbox';
import {
  MOMMANDAY_KINDS,
  MOMMANDAY_SET,
  getMommandayBundleRewards,
  getMommandayMeta,
  isAccountBoundItem,
  isExclusiveDecoration,
  isMommandayKind,
} from './mommandaySet';

test('MOMMANDAY_SET defines 9 unique statues spelling M-O-M-M-A-N-D-A-Y', () => {
  assert.equal(MOMMANDAY_SET.length, 9);
  assert.equal(MOMMANDAY_KINDS.length, 9);
  assert.equal(MOMMANDAY_SET.map((s) => s.letter).join(''), 'MOMMANDAY');
  assert.equal(new Set(MOMMANDAY_KINDS).size, 9);

  // Three unique M statues and two unique A statues with distinct animals and vine variants
  const mPieces = MOMMANDAY_SET.filter((s) => s.letter === 'M');
  assert.equal(mPieces.length, 3);
  assert.equal(new Set(mPieces.map((s) => s.animalId)).size, 3);
  assert.equal(new Set(mPieces.map((s) => s.vineVariant)).size, 3);

  const aPieces = MOMMANDAY_SET.filter((s) => s.letter === 'A');
  assert.equal(aPieces.length, 2);
  assert.equal(new Set(aPieces.map((s) => s.animalId)).size, 2);
  assert.equal(new Set(aPieces.map((s) => s.vineVariant)).size, 2);
});

test('exclusivity and account-bound helpers flag only MOMMANDAY items', () => {
  for (const kind of MOMMANDAY_KINDS) {
    assert.equal(isMommandayKind(kind), true);
    assert.equal(isExclusiveDecoration(kind), true);
    assert.equal(isAccountBoundItem(kind), true);
    assert.ok(getMommandayMeta(kind));
  }
  for (const normal of ['fence', 'hedge', 'golden_rooster', 'windmill', 'well', 'bakery']) {
    assert.equal(isMommandayKind(normal), false);
    assert.equal(isExclusiveDecoration(normal), false);
    assert.equal(isAccountBoundItem(normal), false);
    assert.equal(getMommandayMeta(normal), null);
  }
});

test('all 9 MOMMANDAY placeables are 1x1, rotatable, storable, admin-only, and account-bound', () => {
  for (const kind of MOMMANDAY_KINDS) {
    const def = PLACEABLES[kind];
    assert.ok(def, `missing PLACEABLES entry for ${kind}`);
    assert.equal(def.width, 1);
    assert.equal(def.depth, 1);
    assert.equal(def.rotatable, true);
    assert.equal(def.storable, true);
    assert.equal(def.exclusiveAdminOnly, true);
    assert.equal(def.accountBound, true);
    assert.equal(def.cost, 0);
  }
});

test('getMommandayBundleRewards produces all 9 kinds with clamped safe quantity', () => {
  const one = getMommandayBundleRewards(1);
  assert.equal(Object.keys(one).length, 9);
  for (const kind of MOMMANDAY_KINDS) {
    assert.equal(one[kind], 1);
  }
  const clamped = getMommandayBundleRewards(99);
  for (const kind of MOMMANDAY_KINDS) {
    assert.equal(clamped[kind], 10);
  }
});

test('sanitizeRewards strips removed legacy placeable IDs while keeping valid MOMMANDAY items', () => {
  const cleaned = sanitizeRewards({
    placeables: {
      mommanday_m1: 1,
      mommanday_m2: 1,
      ['removed_old_statue' as PlaceableKind]: 2,
    },
  });
  assert.deepEqual(cleaned.placeables, { mommanday_m1: 1, mommanday_m2: 1 });
});

test('dropSlotItem blocks deleting account-bound MOMMANDAY statues while allowing normal decor', () => {
  const state = {
    inventory: {},
    materials: {},
    fertilizers: {},
    storedDecor: {
      mommanday_m1: 1,
      mommanday_a2: 1,
      fence: 2,
    },
    settings: {},
  } as unknown as SaveState;

  const synced = ensureAndSyncInventory(state);
  const m1Slot = synced.inventory.find((s) => s.item_id === 'decor:mommanday_m1');
  assert.ok(m1Slot, 'expected mommanday_m1 in synced inventory');

  const blocked = dropSlotItem(state, { area: 'inventory', slot_index: m1Slot.slot_index }, 1);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.dropped, 0);
  assert.equal(state.storedDecor.mommanday_m1, 1);

  const syncedAfter = ensureAndSyncInventory(state);
  const fenceSlot = syncedAfter.inventory.find((s) => s.item_id === 'decor:fence');
  assert.ok(fenceSlot, 'expected fence in synced inventory');

  const allowed = dropSlotItem(state, { area: 'inventory', slot_index: fenceSlot.slot_index }, 1);
  assert.equal(allowed.ok, true);
  assert.equal(allowed.dropped, 1);
  assert.equal(state.storedDecor.fence, 1);
});
