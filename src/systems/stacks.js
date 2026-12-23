/** View-layer bag stacks. Saves and the server still store one total per item. */

import { gearById, isToolGear } from '../data/catalog.js';
import { ARROW_IDS, HEAD_IDS } from '../data/fletching.js';
import { GOODS, SHAFT_IDS } from '../data/gathering.js';

export const MAX_STACK = 20;
/** Arrows pack tighter: 99 to a bag slot, the same as the quiver holds. */
export const ARROW_STACK = 99;
/** Chopped logs, fish and mined ore take a bag slot each. The vault still holds 99. */
export const RESOURCE_STACK = 1;
const ARROW_SET = new Set(ARROW_IDS);
const FLETCH_PARTS = new Set([...HEAD_IDS, ...SHAFT_IDS]);
/** Feathers: 99 to a bag slot, 1000 to a vault slot. */
export const FEATHER_STACK = 99;
export const STORAGE_FEATHER_STACK = 1000;
const RESOURCE_KINDS = new Set(['log', 'fish', 'ore']);

/** How many of an item share one bag slot. */
export function stackMaxOf(id) {
  if (ARROW_SET.has(id)) return ARROW_STACK;
  if (id === 'feather') return FEATHER_STACK;
  const kind = GOODS[id]?.kind;
  if (kind && RESOURCE_KINDS.has(kind)) return RESOURCE_STACK;
  return MAX_STACK;
}
export const STORAGE_MAX_STACK = 99;
/** Arrowheads of any metal and shafts of any wood pack tighter in the vault: each bar or log makes fifteen. In the bag they stay at 20. */
export const STORAGE_FLETCH_STACK = 500;
export const BAG_SLOTS = 40;
export const INVENTORY_FULL = 'No inventory space';

/** How many inventory slots a total occupies. Gear is always one. */
export function stackSlots(n, max = MAX_STACK) {
  n = n | 0;
  if (n < 1) return 0;
  return Math.ceil(n / max);
}

/** Packed view of a total: 45 → [20, 20, 5]. There is no other split. */
export function splitStacks(n, max = MAX_STACK) {
  n = n | 0;
  if (n < 1) return [];
  const out = [];
  while (n > 0) {
    const take = n > max ? max : n;
    out.push(take);
    n -= take;
  }
  return out;
}

/** How many more of an item fit given its current total and free bag slots. */
export function roomForCount(current, freeSlots, max = MAX_STACK) {
  current = Math.max(0, current | 0);
  const partial = current % max === 0 ? 0 : max - (current % max);
  const extra = Math.max(0, freeSlots | 0);
  return partial + extra * max;
}

/** Bag slots in use. Worn gear (the weapon in use and every armor piece on the hunter) takes no slot. */
export function bagSlotsFrom({ goods = {}, materials = {}, crafted = {}, storedGear = [], worn = [] } = {}) {
  const stored = new Set(storedGear);
  const on = new Set(worn);
  let n = 0;
  for (const id of Object.keys(goods)) n += stackSlots(goods[id], stackMaxOf(id));
  for (const id of Object.keys(materials)) n += stackSlots(materials[id]);
  for (const id of Object.keys(crafted)) {
    // Pickaxes and hatchets sit in the Tools tab, apart from the bag: they take no slot.
    if (!crafted[id] || stored.has(id) || on.has(id) || !gearById(id) || isToolGear(gearById(id))) continue;
    n += 1;
  }
  return n;
}

/** How many of an item share one vault slot: feathers 1000, arrowheads and arrow shafts 500, other goods (logs, fish and ore too) and parts 99, potions 20. */
export function storageStackMax(kind, id) {
  if (kind === 'good' && id === 'feather') return STORAGE_FEATHER_STACK;
  if (kind === 'good' && FLETCH_PARTS.has(id)) return STORAGE_FLETCH_STACK;
  return kind === 'good' || kind === 'part' ? STORAGE_MAX_STACK : MAX_STACK;
}

export function splitStorageStacks(n, max = STORAGE_MAX_STACK) {
  n = n | 0;
  if (n < 1) return [];
  const out = [];
  while (n > 0) {
    const take = Math.min(n, max);
    out.push(take);
    n -= take;
  }
  return out;
}

/** Visual crate cells from saved {k,id,n} entries. */
export function storageVisual(slots, cap) {
  const cells = [];
  (slots || []).forEach((s, src) => {
    if (!s) return;
    if (s.k === 'gear') {
      cells.push({ k: s.k, id: s.id, n: 1, src });
      return;
    }
    for (const part of splitStorageStacks(s.n, storageStackMax(s.k, s.id))) cells.push({ k: s.k, id: s.id, n: part, src });
  });
  const size = Math.max(cap | 0, cells.length);
  while (cells.length < size) cells.push(null);
  return cells;
}

export function storageStackSlots(s) {
  if (!s) return 0;
  return s.k === 'gear' ? 1 : Math.ceil(Math.max(0, s.n | 0) / storageStackMax(s.k, s.id));
}
