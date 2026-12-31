import { CROPS, FERTILIZERS, MATERIALS, PLACEABLES, PRODUCTS } from './data';
import { isAccountBoundItem } from '../shared/mommandaySet';
import {
  CropId,
  FertilizerId,
  MaterialId,
  PlaceableKind,
  ProductId,
  SaveState,
} from './types';

export const HOTBAR_SIZE = 9;
export const INVENTORY_SIZE = 27;

export type InventoryCategory = 'all' | 'crops' | 'produce' | 'tools' | 'decor';
export type SlotArea = 'hotbar' | 'inventory';

export interface InventorySlot {
  slot_index: number;
  item_id: string | null;
  count: number;
}

export interface SlotRef {
  area: SlotArea;
  slot_index: number;
}

export interface ItemMeta {
  item_id: string;
  name: string;
  description: string;
  category: Exclude<InventoryCategory, 'all'>;
  max_stack: number;
  source: 'builtin' | 'seed' | 'product' | 'fertilizer' | 'material' | 'decor';
  subId: string;
  infinite?: boolean;
  color: string;
}

const BUILTIN_TOOLS: Record<
  string,
  { name: string; description: string; color: string }
> = {
  hand: {
    name: 'มือโต้ตอบ',
    description: 'ใช้โต้ตอบกับสัตว์เลี้ยง คอกสัตว์ เครื่องผลิต โรงนา ร้านริมทาง และของตกแต่ง',
    color: '#e6b87d',
  },
  harvest: {
    name: 'เคียวเกี่ยวพืช',
    description: 'ใช้เก็บเกี่ยวพืชที่สุกงอมแล้วอย่างรวดเร็ว',
    color: '#f5b638',
  },
  water: {
    name: 'บัวรดน้ำ',
    description: 'ใช้รดน้ำสร้างความสดชื่นให้กับพืชที่กำลังเติบโต',
    color: '#67c8f5',
  },
};

export const DEFAULT_HOTBAR_IDS: Array<string | null> = [
  'tool:hand',
  'tool:harvest',
  'tool:water',
  'seed:wheat',
  'seed:corn',
  'seed:carrot',
  'fertilizer:quick_grow',
  'product:wheat',
  'material:axe',
];

export function resolveItemMeta(itemId: string | null | undefined): ItemMeta | null {
  if (!itemId || typeof itemId !== 'string') return null;
  const sep = itemId.indexOf(':');
  if (sep <= 0) return null;
  const prefix = itemId.slice(0, sep);
  const subId = itemId.slice(sep + 1);
  if (!subId) return null;

  if (prefix === 'tool') {
    const t = BUILTIN_TOOLS[subId];
    if (!t) return null;
    return {
      item_id: itemId,
      name: t.name,
      description: t.description,
      category: 'tools',
      max_stack: 1,
      source: 'builtin',
      subId,
      infinite: true,
      color: t.color,
    };
  }

  if (prefix === 'seed') {
    const crop = CROPS[subId as CropId];
    if (!crop) return null;
    return {
      item_id: itemId,
      name: `เมล็ด${crop.name}`,
      description: `ปลูกใช้ ${crop.seedCost} เหรียญ · โตใน ${crop.growSeconds} วิ · ขายได้ ${crop.sellPrice} เหรียญ`,
      category: 'crops',
      max_stack: 99,
      source: 'seed',
      subId,
      infinite: true,
      color: crop.color,
    };
  }

  if (prefix === 'fertilizer') {
    const f = FERTILIZERS[subId as FertilizerId];
    if (!f) return null;
    return {
      item_id: itemId,
      name: f.name,
      description: f.desc,
      category: 'crops',
      max_stack: 99,
      source: 'fertilizer',
      subId,
      color: f.color,
    };
  }

  if (prefix === 'product') {
    const p = PRODUCTS[subId as ProductId];
    if (!p) return null;
    const isCrop = p.category === 'crop';
    return {
      item_id: itemId,
      name: p.name,
      description: `มูลค่าขาย ${p.sellPrice} เหรียญ · เก็บใน${p.storage === 'silo' ? 'ไซโล' : 'โรงนา'}`,
      category: isCrop ? 'crops' : 'produce',
      max_stack: 99,
      source: 'product',
      subId,
      color: p.color,
    };
  }

  if (prefix === 'material') {
    const m = MATERIALS[subId as MaterialId];
    if (!m) return null;
    return {
      item_id: itemId,
      name: m.name,
      description: m.desc,
      category: 'tools',
      max_stack: 99,
      source: 'material',
      subId,
      color: m.color,
    };
  }

  if (prefix === 'decor') {
    const d = PLACEABLES[subId as PlaceableKind];
    if (!d) return null;
    return {
      item_id: itemId,
      name: d.name,
      description: d.desc,
      category: 'decor',
      max_stack: 50,
      source: 'decor',
      subId,
      color: d.color,
    };
  }

  return null;
}

export function createEmptySlots(size: number): InventorySlot[] {
  return Array.from({ length: size }, (_, i) => ({
    slot_index: i,
    item_id: null,
    count: 0,
  }));
}

function normalizeSlots(raw: InventorySlot[] | undefined, size: number): InventorySlot[] {
  const out = createEmptySlots(size);
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry.slot_index !== 'number') continue;
    const idx = Math.floor(entry.slot_index);
    if (idx < 0 || idx >= size) continue;
    const meta = resolveItemMeta(entry.item_id);
    if (!meta) continue;
    const count = Math.max(0, Math.min(meta.max_stack, Math.floor(Number(entry.count) || 0)));
    if (count > 0 || meta.infinite) {
      out[idx] = {
        slot_index: idx,
        item_id: meta.item_id,
        count: meta.infinite ? 1 : count,
      };
    }
  }
  return out;
}

export function getOwnedCountFromSave(state: SaveState, itemId: string): number {
  const meta = resolveItemMeta(itemId);
  if (!meta) return 0;
  if (meta.infinite) return 1;
  if (meta.source === 'product') return Math.max(0, Math.floor(state.inventory[meta.subId as ProductId] || 0));
  if (meta.source === 'material') return Math.max(0, Math.floor(state.materials[meta.subId as MaterialId] || 0));
  if (meta.source === 'fertilizer') return Math.max(0, Math.floor((state.fertilizers || {})[meta.subId as FertilizerId] || 0));
  if (meta.source === 'decor') return Math.max(0, Math.floor(state.storedDecor[meta.subId as PlaceableKind] || 0));
  return 0;
}

/**
 * Pure helper: add an item into an array of slots, stacking up to max_stack first
 * then filling empty slots. Returns leftover count that did not fit.
 */
export function addItem(
  slots: InventorySlot[],
  itemId: string,
  qty: number
): { ok: boolean; added: number; leftover: number; slots: InventorySlot[] } {
  const meta = resolveItemMeta(itemId);
  const amount = Math.floor(qty);
  if (!meta || amount <= 0) {
    return { ok: false, added: 0, leftover: Math.max(0, amount), slots };
  }
  const next = slots.map((s) => ({ ...s }));
  let remaining = meta.infinite ? 1 : amount;

  if (meta.infinite) {
    if (next.some((s) => s.item_id === itemId)) {
      return { ok: true, added: 0, leftover: 0, slots: next };
    }
    const empty = next.find((s) => !s.item_id);
    if (!empty) return { ok: false, added: 0, leftover: 1, slots: next };
    empty.item_id = itemId;
    empty.count = 1;
    return { ok: true, added: 1, leftover: 0, slots: next };
  }

  // 1) Top up existing matching stacks
  for (let i = 0; i < next.length && remaining > 0; i++) {
    const s = next[i];
    if (s.item_id === itemId && s.count < meta.max_stack) {
      const take = Math.min(remaining, meta.max_stack - s.count);
      s.count += take;
      remaining -= take;
    }
  }

  // 2) Fill empty slots
  for (let i = 0; i < next.length && remaining > 0; i++) {
    const s = next[i];
    if (!s.item_id) {
      const take = Math.min(remaining, meta.max_stack);
      s.item_id = itemId;
      s.count = take;
      remaining -= take;
    }
  }

  const added = amount - remaining;
  return { ok: added > 0, added, leftover: remaining, slots: next };
}

/**
 * Pure atomic move/swap/stack between any two slots across hotbar and inventory.
 * Prevents duplication and guarantees counts stay inside [0, max_stack].
 */
export function moveSlot(
  hotbarIn: InventorySlot[],
  inventoryIn: InventorySlot[],
  from: SlotRef,
  to: SlotRef
): { hotbar: InventorySlot[]; inventory: InventorySlot[]; changed: boolean } {
  const hotbar = hotbarIn.map((s) => ({ ...s }));
  const inventory = inventoryIn.map((s) => ({ ...s }));
  if (from.area === to.area && from.slot_index === to.slot_index) {
    return { hotbar, inventory, changed: false };
  }

  const srcArr = from.area === 'hotbar' ? hotbar : inventory;
  const dstArr = to.area === 'hotbar' ? hotbar : inventory;
  const src = srcArr[from.slot_index];
  const dst = dstArr[to.slot_index];
  if (!src || !dst || !src.item_id) {
    return { hotbar, inventory, changed: false };
  }

  const srcMeta = resolveItemMeta(src.item_id);
  if (!srcMeta) return { hotbar, inventory, changed: false };

  // Stack merge if both slots hold the same stackable item
  if (dst.item_id === src.item_id && !srcMeta.infinite && dst.count < srcMeta.max_stack) {
    const space = srcMeta.max_stack - dst.count;
    const transfer = Math.min(src.count, space);
    dst.count += transfer;
    src.count -= transfer;
    if (src.count <= 0) {
      src.item_id = null;
      src.count = 0;
    }
    return { hotbar, inventory, changed: true };
  }

  // Otherwise atomic swap
  const tmpId = dst.item_id;
  const tmpCount = dst.count;
  dst.item_id = src.item_id;
  dst.count = src.count;
  src.item_id = tmpId;
  src.count = tmpCount;
  return { hotbar, inventory, changed: true };
}

/**
 * Ensures hotbar (9 slots) & inventory (27 slots) exist and match actual SaveState stock
 * without duplicating or losing items across harvests, orders, trades, refreshes, or cloud sync.
 */
export function ensureAndSyncInventory(state: SaveState): {
  hotbar: InventorySlot[];
  inventory: InventorySlot[];
  activeSlot: number;
} {
  const hasSavedHotbar = Array.isArray(state.settings.fpHotbar) && state.settings.fpHotbar.length > 0;
  let hotbar = hasSavedHotbar
    ? normalizeSlots(state.settings.fpHotbar, HOTBAR_SIZE)
    : createEmptySlots(HOTBAR_SIZE);
  let inventory = normalizeSlots(state.settings.fpInventory, INVENTORY_SIZE);

  // First-time default hotbar seeding
  if (!hasSavedHotbar) {
    DEFAULT_HOTBAR_IDS.forEach((id, idx) => {
      if (!id) return;
      const meta = resolveItemMeta(id);
      if (!meta) return;
      if (meta.infinite) {
        hotbar[idx] = { slot_index: idx, item_id: id, count: 1 };
      } else {
        const owned = getOwnedCountFromSave(state, id);
        if (owned > 0) {
          hotbar[idx] = {
            slot_index: idx,
            item_id: id,
            count: Math.min(meta.max_stack, owned),
          };
        }
      }
    });
  }

  // Collect canonical owned counts from SaveState (single source of truth)
  const desired = new Map<string, number>();
  const addDesired = (prefix: string, map: Record<string, number | undefined> | undefined) => {
    if (!map) return;
    for (const [k, v] of Object.entries(map)) {
      const qty = Math.max(0, Math.floor(Number(v) || 0));
      if (qty > 0) {
        const id = `${prefix}:${k}`;
        if (resolveItemMeta(id)) desired.set(id, qty);
      }
    }
  };
  addDesired('product', state.inventory);
  addDesired('material', state.materials);
  addDesired('fertilizer', state.fertilizers);
  addDesired('decor', state.storedDecor);

  // Also ensure built-in tools are always accessible somewhere (never permanently lost)
  for (const required of ['tool:hand', 'tool:harvest', 'tool:water']) {
    const present =
      hotbar.some((s) => s.item_id === required) || inventory.some((s) => s.item_id === required);
    if (!present) {
      const hRes = addItem(hotbar, required, 1);
      if (hRes.ok) hotbar = hRes.slots;
      else inventory = addItem(inventory, required, 1).slots;
    }
  }

  // Reconcile each non-infinite slot against canonical owned quantities (preserve player slot ordering!)
  const remaining = new Map(desired);
  const reconcilePass = (arr: InventorySlot[]) => {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (!s.item_id) continue;
      const meta = resolveItemMeta(s.item_id);
      if (!meta) {
        s.item_id = null;
        s.count = 0;
        continue;
      }
      if (meta.infinite) {
        s.count = 1;
        continue;
      }
      const avail = remaining.get(s.item_id) || 0;
      if (avail <= 0) {
        s.item_id = null;
        s.count = 0;
      } else {
        const keep = Math.min(avail, meta.max_stack, Math.max(1, s.count));
        s.count = keep;
        remaining.set(s.item_id, avail - keep);
      }
    }
  };
  reconcilePass(hotbar);
  reconcilePass(inventory);

  // Top up existing partial stacks if player earned more of an item already placed
  const topUpPass = (arr: InventorySlot[]) => {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (!s.item_id) continue;
      const meta = resolveItemMeta(s.item_id);
      if (!meta || meta.infinite) continue;
      const extra = remaining.get(s.item_id) || 0;
      if (extra > 0 && s.count < meta.max_stack) {
        const take = Math.min(extra, meta.max_stack - s.count);
        s.count += take;
        remaining.set(s.item_id, extra - take);
      }
    }
  };
  topUpPass(hotbar);
  topUpPass(inventory);

  // Place brand-new items (e.g., harvested crops, unlocked seeds, drops) into inventory first, then hotbar
  remaining.forEach((qty, itemId) => {
    if (qty <= 0) return;
    const invRes = addItem(inventory, itemId, qty);
    inventory = invRes.slots;
    if (invRes.leftover > 0) {
      hotbar = addItem(hotbar, itemId, invRes.leftover).slots;
    }
  });

  // Also ensure unlocked starter seeds stay available if player hasn't placed them
  for (const cropId of Object.keys(CROPS) as CropId[]) {
    const def = CROPS[cropId];
    if (state.level >= def.unlockLevel) {
      const sid = `seed:${cropId}`;
      const exists = hotbar.some((s) => s.item_id === sid) || inventory.some((s) => s.item_id === sid);
      if (!exists) {
        inventory = addItem(inventory, sid, 1).slots;
      }
    }
  }

  const activeSlot = Math.max(0, Math.min(HOTBAR_SIZE - 1, Math.floor(state.settings.fpActiveSlot ?? 0)));
  state.settings.fpHotbar = hotbar;
  state.settings.fpInventory = inventory;
  state.settings.fpActiveSlot = activeSlot;
  return { hotbar, inventory, activeSlot };
}

/**
 * Safely consumes qty units from the active hotbar slot AND its canonical SaveState stock.
 * Never drops below 0 and refuses to consume infinite built-in tools/seeds.
 */
export function consumeActiveItem(
  state: SaveState,
  activeSlotIndex: number,
  qty = 1
): { ok: boolean; itemId: string | null; remaining: number } {
  const { hotbar, inventory } = ensureAndSyncInventory(state);
  const idx = Math.max(0, Math.min(HOTBAR_SIZE - 1, Math.floor(activeSlotIndex)));
  const slot = hotbar[idx];
  const amount = Math.floor(qty);
  if (!slot || !slot.item_id || amount <= 0) {
    return { ok: false, itemId: null, remaining: 0 };
  }
  const meta = resolveItemMeta(slot.item_id);
  if (!meta) return { ok: false, itemId: null, remaining: 0 };
  if (meta.infinite) {
    return { ok: true, itemId: meta.item_id, remaining: 1 };
  }

  const owned = getOwnedCountFromSave(state, meta.item_id);
  if (owned < amount || slot.count < amount) {
    return { ok: false, itemId: meta.item_id, remaining: owned };
  }

  decrementCanonicalStock(state, meta, amount);
  slot.count = Math.max(0, slot.count - amount);
  if (slot.count === 0) {
    slot.item_id = null;
  }
  state.settings.fpHotbar = hotbar;
  state.settings.fpInventory = inventory;
  ensureAndSyncInventory(state);
  return { ok: true, itemId: meta.item_id, remaining: Math.max(0, owned - amount) };
}

export function dropSlotItem(
  state: SaveState,
  ref: SlotRef,
  qty?: number
): { ok: boolean; dropped: number; itemId: string | null } {
  const { hotbar, inventory } = ensureAndSyncInventory(state);
  const arr = ref.area === 'hotbar' ? hotbar : inventory;
  const slot = arr[ref.slot_index];
  if (!slot || !slot.item_id) return { ok: false, dropped: 0, itemId: null };
  const meta = resolveItemMeta(slot.item_id);
  if (!meta || meta.infinite) return { ok: false, dropped: 0, itemId: slot.item_id };
  if (meta.source === 'decor' && isAccountBoundItem(meta.subId)) {
    return { ok: false, dropped: 0, itemId: slot.item_id };
  }

  const dropQty = Math.min(slot.count, Math.max(1, Math.floor(qty ?? slot.count)));
  decrementCanonicalStock(state, meta, dropQty);
  slot.count = Math.max(0, slot.count - dropQty);
  if (slot.count === 0) slot.item_id = null;
  state.settings.fpHotbar = hotbar;
  state.settings.fpInventory = inventory;
  ensureAndSyncInventory(state);
  return { ok: true, dropped: dropQty, itemId: meta.item_id };
}

function decrementCanonicalStock(state: SaveState, meta: ItemMeta, amount: number) {
  if (meta.source === 'product') {
    const k = meta.subId as ProductId;
    const next = Math.max(0, (state.inventory[k] || 0) - amount);
    if (next === 0) delete state.inventory[k];
    else state.inventory[k] = next;
  } else if (meta.source === 'material') {
    const k = meta.subId as MaterialId;
    const next = Math.max(0, (state.materials[k] || 0) - amount);
    if (next === 0) delete state.materials[k];
    else state.materials[k] = next;
  } else if (meta.source === 'fertilizer') {
    if (!state.fertilizers) state.fertilizers = {};
    const k = meta.subId as FertilizerId;
    const next = Math.max(0, (state.fertilizers[k] || 0) - amount);
    if (next === 0) delete state.fertilizers[k];
    else state.fertilizers[k] = next;
  } else if (meta.source === 'decor') {
    const k = meta.subId as PlaceableKind;
    const next = Math.max(0, (state.storedDecor[k] || 0) - amount);
    if (next === 0) delete state.storedDecor[k];
    else state.storedDecor[k] = next;
  }
}
