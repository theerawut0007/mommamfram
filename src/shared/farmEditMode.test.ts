import assert from 'node:assert/strict';
import test from 'node:test';

import type { PlacedItem, SaveState } from '../game/types';
import {
  canStoreInEditTray,
  captureEditSnapshot,
  commitOptionalTrayItemsToStorage,
  getEditTrayCategory,
  groupTrayItemsByCategory,
  isMandatoryEditItem,
  isPaintableKind,
  restoreEditSnapshot,
  validateEditModeBeforeSave,
} from './farmEditMode';

function sampleItem(id: string, kind: PlacedItem['kind'], extra: Partial<PlacedItem> = {}): PlacedItem {
  return { id, kind, x: 4, z: 4, rotation: 0, ...extra };
}

test('captureEditSnapshot and restoreEditSnapshot deep-clone coordinates, rotations, crops, and storedDecor', () => {
  const state: Pick<SaveState, 'items' | 'storedDecor'> = {
    items: [
      sampleItem('p1', 'plot', {
        x: 5,
        z: 6,
        rotation: 1,
        plot: { cropId: 'wheat', plantedAt: 10, readyAt: 30 },
      }),
      sampleItem('b1', 'bakery', {
        x: 8,
        z: 8,
        queue: [{ id: 'j1', recipeId: 'bread', startedAt: 10, readyAt: 50 }],
      }),
    ],
    storedDecor: { fence: 3 },
  };

  const snap = captureEditSnapshot(state);
  // Mutate live state heavily (move, rotate, clear, spend decor)
  state.items[0].x = 12;
  state.items[0].rotation = 3;
  state.items[0].plot = null;
  state.items.pop();
  state.storedDecor.fence = 0;

  restoreEditSnapshot(state, snap);
  assert.equal(state.items.length, 2);
  const restored = state.items;
  assert.equal(restored[0].x, 5);
  assert.equal(restored[0].z, 6);
  assert.equal(restored[0].rotation, 1);
  assert.equal((restored[0].plot as { cropId: string } | null | undefined)?.cropId, 'wheat');
  assert.equal(restored[1].queue?.[0].recipeId, 'bread');
  assert.equal(state.storedDecor.fence, 3);
});

test('getEditTrayCategory classifies all 5 Hay Day Edit Mode categories accurately', () => {
  assert.equal(getEditTrayCategory('plot'), 'fields');
  assert.equal(getEditTrayCategory('bakery'), 'machines');
  assert.equal(getEditTrayCategory('dairy'), 'machines');
  assert.equal(getEditTrayCategory('coop_chicken'), 'animals');
  assert.equal(getEditTrayCategory('pen_cow'), 'animals');
  assert.equal(getEditTrayCategory('fish_pond'), 'animals');
  assert.equal(getEditTrayCategory('apple_tree'), 'trees');
  assert.equal(getEditTrayCategory('sakura_tree'), 'trees');
  assert.equal(getEditTrayCategory('path_stone'), 'decor');
  assert.equal(getEditTrayCategory('fence'), 'decor');
  assert.equal(getEditTrayCategory('fountain'), 'decor');
});

test('canStoreInEditTray protects landmarks and obstacles while allowing movable farm objects', () => {
  assert.equal(canStoreInEditTray(sampleItem('barn1', 'barn')), false);
  assert.equal(canStoreInEditTray(sampleItem('silo1', 'silo')), false);
  assert.equal(canStoreInEditTray(sampleItem('shed1', 'decor_shed')), false);
  assert.equal(canStoreInEditTray(sampleItem('rock1', 'rock', { isObstacle: true })), false);

  assert.equal(
    canStoreInEditTray(
      sampleItem('plot1', 'plot', { plot: { cropId: 'carrot', plantedAt: 1, readyAt: 20 } })
    ),
    true
  );
  assert.equal(canStoreInEditTray(sampleItem('bakery1', 'bakery')), true);
  assert.equal(canStoreInEditTray(sampleItem('cow1', 'pen_cow')), true);
  assert.equal(canStoreInEditTray(sampleItem('tree1', 'apple_tree')), true);
  assert.equal(canStoreInEditTray(sampleItem('fence1', 'fence')), true);
});

test('validateEditModeBeforeSave blocks mandatory items and allows saving optional decor', () => {
  const plot = sampleItem('p1', 'plot');
  const bakery = sampleItem('m1', 'bakery');
  const fence = sampleItem('f1', 'fence');
  const path = sampleItem('pt1', 'path_stone');

  assert.equal(isMandatoryEditItem(plot), true);
  assert.equal(isMandatoryEditItem(bakery), true);
  assert.equal(isMandatoryEditItem(fence), false);
  assert.equal(isMandatoryEditItem(path), false);

  const blocked = validateEditModeBeforeSave([plot, bakery, fence]);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.missingMandatory.length, 2);
  assert.equal(blocked.mandatoryByCategory.fields, 1);
  assert.equal(blocked.mandatoryByCategory.machines, 1);
  assert.equal(blocked.countsByCategory.decor, 1);

  const allowed = validateEditModeBeforeSave([fence, path]);
  assert.equal(allowed.ok, true);
  assert.equal(allowed.missingMandatory.length, 0);

  const state: Pick<SaveState, 'storedDecor'> = { storedDecor: { fence: 2 } };
  const committed = commitOptionalTrayItemsToStorage(state, [fence, path]);
  assert.equal(committed, 2);
  assert.equal(state.storedDecor.fence, 3);
  assert.equal(state.storedDecor.path_stone, 1);
});

test('groupTrayItemsByCategory combines tray and storage counts and sorts mandatory first', () => {
  const entries = groupTrayItemsByCategory(
    [
      sampleItem('oak1', 'tree_oak'),
      sampleItem('apple1', 'apple_tree'),
      sampleItem('apple2', 'apple_tree'),
    ],
    { tree_oak: 4 },
    'trees'
  );
  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, 'apple_tree');
  assert.equal(entries[0].mandatoryCount, 2);
  assert.equal(entries[0].totalCount, 2);
  assert.equal(entries[1].kind, 'tree_oak');
  assert.equal(entries[1].mandatoryCount, 0);
  assert.equal(entries[1].trayCount, 1);
  assert.equal(entries[1].storageCount, 4);
  assert.equal(entries[1].totalCount, 5);
});

test('isPaintableKind enables rapid drag-place only for paths, fences, flower beds, and plots', () => {
  assert.equal(isPaintableKind('plot'), true);
  assert.equal(isPaintableKind('path_stone'), true);
  assert.equal(isPaintableKind('fence'), true);
  assert.equal(isPaintableKind('xmas_fence'), true);
  assert.equal(isPaintableKind('flower_bed'), true);
  assert.equal(isPaintableKind('bakery'), false);
  assert.equal(isPaintableKind('pen_cow'), false);
});
