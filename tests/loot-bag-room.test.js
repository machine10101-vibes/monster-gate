import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GEAR, isToolGear } from '../src/data/catalog.js';
import { Progress, BAG_SLOTS, STORAGE_SLOTS } from '../src/systems/progress.js';
import { INVENTORY_FULL, MAX_STACK } from '../src/systems/stacks.js';

const sword = GEAR.find((g) => g.type === 'weapon' && !isToolGear(g));

/** A hunter whose bag holds `filler` one-slot logs plus `materials`. */
function hunter({ filler = 0, materials = {} } = {}) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({
    goods: filler ? { oak_logs: filler } : {},
    materials,
    crafted: {},
    weapon: null,
    armor: {},
    storage: Array.from({ length: STORAGE_SLOTS }, () => null),
  });
  return p;
}

test('the full-bag message reads "No inventory space"', () => {
  assert.equal(INVENTORY_FULL, 'No inventory space');
});

test('a full bag has no room for any body item but gold', () => {
  const p = hunter({ filler: BAG_SLOTS });
  const room = p.roomForBody([
    { i: 0, kind: 'material', id: 'budgescale', amount: 3 },
    { i: 1, kind: 'good', id: 'copper_ore', amount: 1 },
    { i: 2, kind: 'gear', id: sword.id, amount: 1 },
    { i: 3, kind: 'gold', id: 'gold', amount: 40 },
  ]);
  assert.deepEqual(room, { 0: 0, 1: 0, 2: 0, 3: 40 });
});

test('a part fills its own partial stack even when every slot is used', () => {
  const p = hunter({ filler: BAG_SLOTS - 1, materials: { budgescale: MAX_STACK - 2 } });
  assert.deepEqual(p.roomForBody([{ i: 0, kind: 'material', id: 'budgescale', amount: 5 }]), { 0: 2 });
});

test('take-all never promises the last free slot twice', () => {
  const p = hunter({ filler: BAG_SLOTS - 1 });
  const room = p.roomForBody([
    { i: 0, kind: 'material', id: 'budgescale', amount: 3 },
    { i: 1, kind: 'material', id: 'budgefang', amount: 2 },
    { i: 2, kind: 'material', id: 'budgescale', amount: 4 },
  ]);
  // The one slot holds budgescale; the fang has nowhere to go; more budgescale tops up the same stack.
  assert.deepEqual(room, { 0: 3, 1: 0, 2: 4 });
});

test('World 1 looting sends the bag room and stops at a full bag', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const mmo = readFileSync(new URL('../src/net/mmo.js', import.meta.url), 'utf8');
  assert.match(main, /const room = this\.progress\.roomForBody\(wanted\);/);
  assert.match(main, /this\.mmo\?\.lootCorpse\?\.\(c\.loot\.corpseId, which, room\);/);
  assert.match(mmo, /if \(room && typeof room === 'object'\) frame\.room = room;/);
  // No "Loot received" when nothing reached the bag.
  assert.match(mmo, /else if \(landed !== false\) toast\(this\.game, `Loot received/);
  assert.match(mmo, /msg\.code === 'bag_full'/);
});

test('gathering with a full bag still gathers: World 1 is told the room and drops the rest under the hunter', () => {
  const src = readFileSync(new URL('../src/systems/gather.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /hasRoomFor/, 'a full bag no longer stops the swing');
  assert.match(src, /\}, catchId, this\.gatherRoom\(s, catchId\)\)\) s\.serverPending = false;/);
});
