import { PLACEABLES } from '../game/data';
import type { PlaceableKind, PlacedItem, SaveState } from '../game/types';

export type EditTrayCategory = 'fields' | 'machines' | 'animals' | 'trees' | 'decor';

export interface EditTrayCategoryDef {
  id: EditTrayCategory;
  labelTh: string;
  labelEn: string;
}

export const EDIT_TRAY_CATEGORIES: EditTrayCategoryDef[] = [
  { id: 'fields', labelTh: 'แปลงผัก', labelEn: 'Fields' },
  { id: 'machines', labelTh: 'โรงงานผลิต', labelEn: 'Machines' },
  { id: 'animals', labelTh: 'คอกสัตว์', labelEn: 'Animals' },
  { id: 'trees', labelTh: 'ต้นไม้', labelEn: 'Trees' },
  { id: 'decor', labelTh: 'ของตกแต่ง/ทางเดิน', labelEn: 'Decor/Paths' },
];

export interface EditModeSnapshot {
  items: PlacedItem[];
  storedDecor: Partial<Record<PlaceableKind, number>>;
}

export interface EditTrayGroupedEntry {
  kind: PlaceableKind;
  category: EditTrayCategory;
  name: string;
  color: string;
  trayCount: number;
  storageCount: number;
  totalCount: number;
  mandatoryCount: number;
  paintable: boolean;
  itemIds: string[];
}

export interface EditModeValidationResult {
  ok: boolean;
  missingMandatory: PlacedItem[];
  countsByCategory: Record<EditTrayCategory, number>;
  mandatoryByCategory: Record<EditTrayCategory, number>;
}

export interface EditModeUiState {
  active: boolean;
  trayItems: PlacedItem[];
  paintMode: boolean;
  placingFromTrayKind: PlaceableKind | null;
  movingItemId: string | null;
  missingMandatoryIds: string[];
  validationError: boolean;
}

const TREE_DECOR_KINDS = new Set<PlaceableKind>([
  'tree_oak',
  'tree_pine',
  'bush',
  'sakura_tree',
  'xmas_tree',
]);

const PAINTABLE_KINDS = new Set<PlaceableKind>([
  'plot',
  'path_stone',
  'fence',
  'xmas_fence',
  'flower_bed',
]);

export function deepClonePlacedItems(items: PlacedItem[]): PlacedItem[] {
  return JSON.parse(JSON.stringify(items)) as PlacedItem[];
}

export function captureEditSnapshot(state: Pick<SaveState, 'items' | 'storedDecor'>): EditModeSnapshot {
  return {
    items: deepClonePlacedItems(state.items),
    storedDecor: { ...(state.storedDecor || {}) },
  };
}

export function restoreEditSnapshot(
  state: Pick<SaveState, 'items' | 'storedDecor'>,
  snapshot: EditModeSnapshot
): void {
  state.items = deepClonePlacedItems(snapshot.items);
  state.storedDecor = { ...(snapshot.storedDecor || {}) };
}

export function getEditTrayCategory(kind: PlaceableKind): EditTrayCategory {
  if (kind === 'plot') return 'fields';
  const def = PLACEABLES[kind];
  if (def.machineKind) return 'machines';
  if (def.animalKind || kind === 'fish_pond') return 'animals';
  if (def.fruitProduct || def.shopTab === 'orchard' || TREE_DECOR_KINDS.has(kind)) return 'trees';
  return 'decor';
}

export function isPaintableKind(kind: PlaceableKind): boolean {
  return PAINTABLE_KINDS.has(kind);
}

/**
 * Permanent farm landmarks (Barn, Silo, Decoration Shed, Windmill) stay on the farm map
 * during "Clear All to Tray", but can still be freely moved and rotated in Edit Mode.
 */
export function isPermanentLandmark(kind: PlaceableKind): boolean {
  const def = PLACEABLES[kind];
  return def.shopTab === 'landmark' || !def.storable && !def.machineKind && !def.animalKind && kind !== 'fish_pond';
}

/**
 * Natural un-cleared obstacles (rocks, boulders, dead bushes, swamps) are not movable farm items.
 */
export function isMovableInEditMode(item: PlacedItem): boolean {
  return !item.isObstacle;
}

/**
 * Whether an item can be swept into the temporary Edit Storage Tray.
 * Unlike normal gameplay storage, Edit Mode lets players temporarily store occupied plots,
 * working machines, fed animal pens, and fruit trees so they can redesign from a blank canvas.
 */
export function canStoreInEditTray(item: PlacedItem): boolean {
  if (item.isObstacle) return false;
  const def = PLACEABLES[item.kind];
  if (!def) return false;
  if (def.shopTab === 'landmark') return false;
  return true;
}

/**
 * Mandatory functional structures MUST be placed back onto the farm before Save Layout succeeds.
 * Purely decorative items, paths, fences, and pets may remain stored in the Decoration Bag.
 */
export function isMandatoryEditItem(item: PlacedItem): boolean {
  if (item.isObstacle) return false;
  const def = PLACEABLES[item.kind];
  if (!def) return false;
  if (item.kind === 'plot') return true;
  if (def.machineKind) return true;
  if (def.animalKind || item.kind === 'fish_pond') return true;
  if (def.fruitProduct) return true;
  return false;
}

export function validateEditModeBeforeSave(trayItems: PlacedItem[]): EditModeValidationResult {
  const missingMandatory: PlacedItem[] = [];
  const countsByCategory: Record<EditTrayCategory, number> = {
    fields: 0,
    machines: 0,
    animals: 0,
    trees: 0,
    decor: 0,
  };
  const mandatoryByCategory: Record<EditTrayCategory, number> = {
    fields: 0,
    machines: 0,
    animals: 0,
    trees: 0,
    decor: 0,
  };

  for (const item of trayItems) {
    const cat = getEditTrayCategory(item.kind);
    countsByCategory[cat] += 1;
    if (isMandatoryEditItem(item)) {
      missingMandatory.push(item);
      mandatoryByCategory[cat] += 1;
    }
  }

  return {
    ok: missingMandatory.length === 0,
    missingMandatory,
    countsByCategory,
    mandatoryByCategory,
  };
}

export function groupTrayItemsByCategory(
  trayItems: PlacedItem[],
  storedDecor: Partial<Record<PlaceableKind, number>>,
  category: EditTrayCategory
): EditTrayGroupedEntry[] {
  const map = new Map<PlaceableKind, EditTrayGroupedEntry>();

  const ensureEntry = (kind: PlaceableKind): EditTrayGroupedEntry => {
    let entry = map.get(kind);
    if (!entry) {
      const def = PLACEABLES[kind];
      entry = {
        kind,
        category: getEditTrayCategory(kind),
        name: def.name,
        color: def.color,
        trayCount: 0,
        storageCount: 0,
        totalCount: 0,
        mandatoryCount: 0,
        paintable: isPaintableKind(kind),
        itemIds: [],
      };
      map.set(kind, entry);
    }
    return entry;
  };

  for (const item of trayItems) {
    if (getEditTrayCategory(item.kind) !== category) continue;
    const entry = ensureEntry(item.kind);
    entry.trayCount += 1;
    entry.totalCount += 1;
    entry.itemIds.push(item.id);
    if (isMandatoryEditItem(item)) {
      entry.mandatoryCount += 1;
    }
  }

  for (const [rawKind, rawCount] of Object.entries(storedDecor || {})) {
    const qty = Math.max(0, Math.floor(Number(rawCount) || 0));
    if (qty <= 0) continue;
    const kind = rawKind as PlaceableKind;
    if (!PLACEABLES[kind]) continue;
    if (getEditTrayCategory(kind) !== category) continue;
    const entry = ensureEntry(kind);
    entry.storageCount += qty;
    entry.totalCount += qty;
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.mandatoryCount > 0 && b.mandatoryCount === 0) return -1;
    if (b.mandatoryCount > 0 && a.mandatoryCount === 0) return 1;
    if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
    return a.name.localeCompare(b.name, 'th');
  });
}

/**
 * After validation confirms no mandatory items remain in the tray, move any remaining
 * optional decorative items from the temporary Edit Storage Tray into permanent storedDecor.
 */
export function commitOptionalTrayItemsToStorage(
  state: Pick<SaveState, 'storedDecor'>,
  trayItems: PlacedItem[]
): number {
  let moved = 0;
  for (const item of trayItems) {
    if (isMandatoryEditItem(item)) continue;
    state.storedDecor[item.kind] = (state.storedDecor[item.kind] || 0) + 1;
    moved += 1;
  }
  return moved;
}

export function createEmptyEditModeUiState(): EditModeUiState {
  return {
    active: false,
    trayItems: [],
    paintMode: false,
    placingFromTrayKind: null,
    movingItemId: null,
    missingMandatoryIds: [],
    validationError: false,
  };
}
