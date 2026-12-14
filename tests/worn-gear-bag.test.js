import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GEAR, isToolGear } from '../src/data/catalog.js';
import { Progress, BAG_SLOTS, STORAGE_SLOTS } from '../src/systems/progress.js';
import { bagSlotsFrom } from '../src/systems/stacks.js';
import { slotList } from '../src/ui/bag.js';

const helm = GEAR.find((g) => g.type === 'armor' && g.slot === 'helm');
const chest = GEAR.find((g) => g.type === 'armor' && g.slot === 'chest');
const shield = GEAR.find((g) => g.slot === 'shield');
const oneH = GEAR.find((g) => g.type === 'weapon' && g.item?.style === 'swordshield' && !isToolGear(g));
const oneH2 = GEAR.find((g) => g.type === 'weapon' && g.item?.style === 'swordshield' && !isToolGear(g) && g.id !== oneH.id);
const twoH = GEAR.find((g) => g.type === 'weapon' && g.item?.style === 'twohand' && !isToolGear(g));

/** A hunter who owns `gear`, wears `armor`/`weapon`, and carries `filler` one-slot logs. */
function hunter({ gear = [], weapon = null, armor = {}, filler = 0 } = {}) {
  const p = new Progress();
  p.sessionOnly = true;
  const goods = {};
  // Logs take one bag slot each, so `filler` logs fill exactly that many slots.
  if (filler) goods.oak_logs = filler;
  p.loadRaw({
    goods,
    materials: {},
    crafted: Object.fromEntries(gear.map((g) => [g.id, true])),
    weapon,
    armor,
    storage: Array.from({ length: STORAGE_SLOTS }, () => null),
  });
  p.meetsReq = () => true;
  return p;
}

test('the pieces used here exist', () => {
  for (const g of [helm, chest, shield, oneH, oneH2, twoH]) assert.ok(g, 'missing test gear');
});

test('worn gear takes no bag slot; gear in the bag still takes one', () => {
  assert.equal(bagSlotsFrom({ crafted: { [helm.id]: true, [oneH.id]: true } }), 2);
  assert.equal(bagSlotsFrom({ crafted: { [helm.id]: true, [oneH.id]: true }, worn: [helm.id, oneH.id] }), 0);
  const p = hunter({ gear: [helm, chest, oneH, oneH2], weapon: oneH.id, armor: { helm: helm.id } });
  // chest and the spare weapon are in the bag; the helm and the weapon in use are on the hunter.
  assert.equal(p.bagSlotsUsed(), 2);
  assert.equal(p.data.goods.oak_logs, undefined);
});

test('a full bag still has room for gear that is worn', () => {
  const p = hunter({ gear: [helm, chest, oneH], weapon: oneH.id, armor: { helm: helm.id, chest: chest.id }, filler: BAG_SLOTS });
  assert.equal(p.data.goods.oak_logs, BAG_SLOTS, 'filler logs loaded');
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(p.fitsBag(BAG_SLOTS), true);
});

test('taking a piece off needs a free bag slot; with one free it goes back in the bag', () => {
  const full = hunter({ gear: [helm], armor: { helm: helm.id }, filler: BAG_SLOTS });
  assert.equal(full.wearFits(helm.id), false);
  assert.equal(full.toggleWear(helm.id), false);
  assert.equal(full.worn(helm.id), true, 'still worn when the bag is full');

  const room = hunter({ gear: [helm], armor: { helm: helm.id }, filler: BAG_SLOTS - 1 });
  assert.equal(room.toggleWear(helm.id), true);
  assert.equal(room.worn(helm.id), false);
  assert.equal(room.bagSlotsUsed(), BAG_SLOTS);
});

test('wearing a piece from the bag frees its slot, and a swap needs no free slot', () => {
  const p = hunter({ gear: [helm], filler: BAG_SLOTS - 1 });
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(p.toggleWear(helm.id), true);
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS - 1);

  // The bag is full with the spare weapon in it: swapping weapons trades one slot for another.
  const swap = hunter({ gear: [oneH, oneH2], weapon: oneH.id, filler: BAG_SLOTS - 1 });
  assert.equal(swap.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(swap.toggleWear(oneH2.id), true);
  assert.equal(swap.data.weapon, oneH2.id);
  assert.equal(swap.bagSlotsUsed(), BAG_SLOTS);
});

test('a two-handed weapon that would put the shield away into a full bag is refused', () => {
  const p = hunter({ gear: [oneH, twoH, shield], weapon: oneH.id, armor: { shield: shield.id }, filler: BAG_SLOTS - 1 });
  // twoH is in the bag (1) + 39 logs = full. Wearing it frees its slot but returns oneH and the shield (+2).
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(p.wearFits(twoH.id), false);
  assert.equal(p.toggleWear(twoH.id), false);
  assert.equal(p.data.weapon, oneH.id);
  assert.equal(p.data.armor.shield, shield.id);
});

test('tossing or storing a worn piece is not blocked by a full bag', () => {
  const p = hunter({ gear: [helm], armor: { helm: helm.id }, filler: BAG_SLOTS });
  assert.equal(p.toggleWear(helm.id, { force: true }), true);
  assert.equal(p.worn(helm.id), false);
  const q = hunter({ gear: [helm], armor: { helm: helm.id }, filler: BAG_SLOTS });
  assert.equal(q.releaseCrafted(helm.id), true);
  assert.equal(q.crafted(helm.id), false);
  assert.equal(q.worn(helm.id), false);
});

test('the Bag grid leaves worn gear out; the Gear tab still lists it', () => {
  const worn = { key: 'w1', worn: true };
  const spare = { key: 'w2', worn: false };
  const cells = slotList({ goods: [], parts: [], gear: [worn, spare], carried: [] });
  assert.equal(cells.length, BAG_SLOTS);
  assert.deepEqual(cells.filter(Boolean), [spare]);
});

test('the game refuses an unequip into a full bag with a message, and crate and toss paths force it', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const wear = src.slice(src.indexOf('  wearPiece(id) {'), src.indexOf('  equipSkill(slot, id) {'));
  assert.match(wear, /if \(!this\.progress\.wearFits\(id\)\)/);
  assert.match(wear, /INVENTORY_FULL/);
  const store = src.slice(src.indexOf('  storeInCrate(k, id, n, page = 0) {'));
  assert.match(store.slice(0, 3000), /pr\.toggleWear\(id, \{ force: true \}\)/);
});
