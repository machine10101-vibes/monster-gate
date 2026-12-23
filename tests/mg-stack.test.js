import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ARROW_IDS, HEAD_IDS } from '../src/data/fletching.js';
import { GOODS_ORDER, SHAFT_IDS } from '../src/data/gathering.js';
import { Progress, BAG_SLOTS, CARVING_XP_PER_SKILL, STORAGE_PAGE_SLOTS, STORAGE_SLOTS } from '../src/systems/progress.js';
import {
  MAX_STACK,
  RESOURCE_STACK,
  bagSlotsFrom,
  roomForCount,
  splitStacks,
  stackMaxOf,
  stackSlots,
  storageVisual,
  STORAGE_MAX_STACK,
  splitStorageStacks,
  storageStackMax,
} from '../src/systems/stacks.js';

function hunt(over = {}) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({
    goods: {},
    materials: {},
    crafted: {},
    storage: Array.from({ length: STORAGE_SLOTS }, () => null),
    ...over,
  });
  return p;
}

test('45 of a stackable good splits into 20/20/5 and uses three slots', () => {
  assert.equal(MAX_STACK, 20);
  assert.deepEqual(splitStacks(45), [20, 20, 5]);
  assert.equal(stackSlots(45), 3);
  assert.equal(bagSlotsFrom({ goods: { iron_bar: 45 } }), 3);
});

test('feathers stack to 99 in the bag and to 1000 in the vault', () => {
  assert.equal(stackMaxOf('feather'), 99);
  assert.equal(storageStackMax('good', 'feather'), 1000);
  const p = hunt({ goods: { feather: 99 } });
  assert.equal(p.bagSlotsUsed(), 1);
  assert.equal(p.addGood('feather', 1), 1);
  assert.equal(p.bagSlotsUsed(), 2);
  assert.equal(p.putStorage('good', 'feather', 990), true);
  assert.equal(p.putStorage('good', 'feather', 20), true);
  assert.deepEqual(p.data.storage.filter(Boolean).map((s) => s.n), [1000, 10]);
  assert.deepEqual(storageVisual(p.data.storage, STORAGE_SLOTS).filter(Boolean).map((c) => c.n), [1000, 10]);
  const back = hunt(JSON.parse(JSON.stringify(p.data)));
  assert.deepEqual(back.data.storage.filter(Boolean).map((s) => s.n), [1000, 10], 'a save keeps them all');
});

test('piles of 99 from before join up when the vault loads, on their own tab, with nothing lost', () => {
  const storage = Array.from({ length: STORAGE_SLOTS }, () => null);
  for (let i = 0; i < 12; i++) storage[i * 2] = { k: 'good', id: 'feather', n: 99 };
  for (let i = 0; i < 6; i++) storage[30 + i] = { k: 'good', id: 'oak_shaft', n: 99 };
  storage[40] = { k: 'good', id: 'iron_bar', n: 30 };
  storage[41] = { k: 'good', id: 'iron_bar', n: 30 };
  storage[STORAGE_PAGE_SLOTS] = { k: 'good', id: 'feather', n: 50 };
  const p = hunt({ storage });
  const at = (id) => p.data.storage.flatMap((s, i) => (s?.id === id ? [[i, s.n]] : []));
  assert.deepEqual(at('feather'), [[0, 1000], [20, 188], [STORAGE_PAGE_SLOTS, 50]]);
  assert.deepEqual(at('oak_shaft'), [[30, 500], [35, 94]]);
  assert.deepEqual(at('iron_bar'), [[40, 30], [41, 30]], 'other piles stay as they were put');
  const again = hunt(JSON.parse(JSON.stringify(p.data)));
  assert.deepEqual(again.data.storage, p.data.storage, 'loading again changes nothing');
});

test('logs, fish and mined ore take one bag slot each', () => {
  assert.equal(RESOURCE_STACK, 1);
  for (const id of ['copper_ore', 'coal', 'iron_ore', 'birch_logs', 'shrimp', 'cooked_shrimp', 'burnt_shrimp']) {
    assert.equal(stackMaxOf(id), 1, id);
  }
  assert.equal(stackMaxOf('iron_bar'), MAX_STACK);
  assert.equal(stackMaxOf('feather'), 99);
  assert.equal(bagSlotsFrom({ goods: { copper_ore: 45, birch_logs: 3, shrimp: 2 } }), 50);
  assert.deepEqual(splitStacks(4, stackMaxOf('birch_logs')), [1, 1, 1, 1]);
});

test('slot math is ceil(total/20) per stackable item, plus one per gear', () => {
  assert.equal(stackSlots(0), 0);
  assert.equal(stackSlots(1), 1);
  assert.equal(stackSlots(20), 1);
  assert.equal(stackSlots(21), 2);
  assert.equal(bagSlotsFrom({
    goods: { iron_bar: 45, copper_ore: 1 },
    materials: { budgescale: 20 },
    crafted: { orcblade: true, knife: true },
  }), 3 + 1 + 1 + 1);
});

test('room fills the partial stack before taking another slot', () => {
  assert.equal(roomForCount(19, 0), 1);
  assert.equal(roomForCount(20, 0), 0);
  assert.equal(roomForCount(20, 1), 20);
  assert.equal(roomForCount(0, 1), 20);
  assert.equal(roomForCount(45, 0), 15);
});

test('the hunt save keeps one total per item, with no count cap', () => {
  const p = hunt({ goods: { copper_ore: 5000 } });
  assert.equal(p.good('copper_ore'), 5000);
  assert.equal(p.bagSlotsUsed(), 5000);
  assert.equal(p.addGood('shrimp', 1), 0);
  assert.equal(p.addGood('copper_ore', 1), 0);
  const bars = hunt({ goods: { iron_bar: 4999 } });
  assert.equal(bars.bagSlotsUsed(), 250);
  assert.equal(bars.addGood('iron_bar', 2), 1);
  assert.equal(bars.good('iron_bar'), 5000);
});

test('a full 40-slot bag rejects new stacks and leftover harvest', () => {
  assert.equal(BAG_SLOTS, 40);
  const ids = GOODS_ORDER.slice(0, BAG_SLOTS);
  assert.equal(ids.length, BAG_SLOTS);
  const goods = Object.fromEntries(ids.map((id) => [id, 1]));
  const p = hunt({ goods });
  assert.equal(p.bagSlotsUsed(), BAG_SLOTS);
  assert.equal(p.addGood(GOODS_ORDER[BAG_SLOTS], 1), 0);
  assert.equal(p.roomFor('good', ids[0]), 0, 'ore already fills its only bag slot');
  assert.equal(p.addGood(ids[0], 100), 0);
  assert.equal(p.good(ids[0]), 1);
  assert.equal(p.grantFound('orcblade'), false);

  const stuffed = hunt({ goods: { feather: 99, iron_bar: 20 * (BAG_SLOTS - 1) } });
  assert.equal(stuffed.bagSlotsUsed(), BAG_SLOTS);
  const drops = stuffed.harvest('chicken');
  assert.equal(drops.got.length, 0);
  assert.ok(drops.leftover.length >= 1);
  assert.equal(drops.leftover[0].id, 'feather');
  assert.equal(stuffed.good('feather'), 99);
});

test('saves and the hunter function still store one total per item', () => {
  const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
  const progress = src('../src/systems/progress.js');
  const hunter = src('../supabase/functions/hunter/index.ts');
  assert.match(progress, /this\.data\.goods\[id\] = this\.good\(id\) \+ add/);
  assert.doesNotMatch(progress, /goods\[id\]\s*=\s*\[/);
  assert.match(hunter, /from\("hunter_accounts"\)/);
  assert.doesNotMatch(hunter, /splitStacks/);
});

test('storage has up to ten 100-slot tabs and 99-item stacks, separate from the 20-item bag cap', () => {
  assert.equal(STORAGE_SLOTS, 1000);
  assert.equal(STORAGE_MAX_STACK, 99);
  assert.equal(storageStackMax('good'), 99);
  assert.equal(storageStackMax('part'), 99);
  assert.equal(storageStackMax('potion'), 20);
  assert.deepEqual(splitStorageStacks(205), [99, 99, 7]);
  assert.deepEqual(splitStorageStacks(45, storageStackMax('potion')), [20, 20, 5]);

  const p = hunt();
  assert.equal(p.putStorage('good', 'copper_ore', 45), true);
  assert.equal(p.storageUsed(), 1);
  const cells = storageVisual(p.data.storage, STORAGE_SLOTS).filter(Boolean);
  assert.deepEqual(cells.map((c) => c.n), [45]);
  assert.equal(p.data.storage.filter(Boolean).length, 1);
  assert.equal(p.putStorage('good', 'birch_logs', 99), true);
  assert.equal(p.putStorage('good', 'shrimp', 99), true);
  assert.equal(p.storageUsed(), 3);
  assert.deepEqual(p.data.storage.filter(Boolean).map((s) => s.n), [45, 99, 99]);

  const larger = hunt();
  assert.equal(larger.putStorage('good', 'copper_ore', 160), true);
  assert.equal(larger.storageUsed(), 2);
  assert.deepEqual(larger.data.storage.filter(Boolean).map((s) => s.n), [99, 61]);
  assert.equal(larger.pullStorage(0, 99).n, 99);
  assert.equal(larger.data.storage[0], null);

  const legacy = hunt({
    storage: [{ k: 'good', id: 'copper_ore', n: 250 }, ...Array(29).fill(null)],
  });
  assert.equal(legacy.data.storage.length, 1000);
  assert.deepEqual(legacy.data.storage.filter(Boolean).map((s) => s.n), [99, 99, 52]);
  assert.equal(legacy.storageUsed(), 3);

  // A new hunter has one open tab of 100 slots; the box fills at the open tabs, not at ten.
  const full = hunt();
  assert.equal(full.storageTabCount(), 1);
  assert.equal(full.putStorage('good', 'copper_ore', 100 * 99), true);
  assert.equal(full.storageUsed(), 100);
  assert.equal(full.canFitStorage('good', 'copper_ore', 1), false);
  assert.equal(full.canFitStorage('good', 'tin_ore', 1), false);
});


test('storing places items only on the selected storage page', () => {
  const p = hunt({ storageTabs: [{}, {}, {}] });
  assert.equal(p.putStorage('good', 'copper_ore', 40, 1), true);
  assert.equal(p.data.storage[0], null);
  assert.equal(p.data.storage[100].n, 40);
  assert.equal(p.storageUsed(), 1);

  assert.equal(p.putStorage('good', 'copper_ore', 70, 1), true);
  assert.equal(p.data.storage[100].n, 99);
  assert.equal(p.data.storage[101].n, 11);
  assert.equal(p.data.storage[0], null);

  assert.equal(p.putStorage('good', 'tin_ore', 1, 0), true);
  assert.equal(p.data.storage[1], null);
  assert.equal(p.data.storage[0].id, 'tin_ore');

  const fullPage = hunt({ storageTabs: [{}, {}, {}] });
  for (let i = 0; i < 100; i++) {
    assert.equal(fullPage.putStorage('good', 'copper_ore', 99, 1), true);
  }
  assert.equal(fullPage.canFitStorage('good', 'copper_ore', 1, 1), false);
  assert.equal(fullPage.canFitStorage('good', 'tin_ore', 1, 1), false);
  assert.equal(fullPage.canFitStorage('good', 'tin_ore', 1, 2), true);
});


test('carving a log splits XP evenly between Woodcutting and Fletching', () => {
  const p = hunt({
    goods: { birch_logs: 2 },
    crafted: { knife: true },
    xp: { woodcutting: 0, fletching: 0 },
  });
  assert.equal(p.carveShafts('birch_logs', false), 0, "no carving before Dalla's knife");
  p.data.journal = { ownedTools: { knife: true } };
  assert.equal(p.carveShafts('birch_logs', false), 15);
  assert.equal(p.good('birch_logs'), 1);
  assert.equal(p.good('birch_shaft'), 15);
  assert.equal(p.data.xp.woodcutting, CARVING_XP_PER_SKILL);
  assert.equal(p.data.xp.fletching, CARVING_XP_PER_SKILL);
});

test('arrowheads of every metal and shafts of every wood stack to 500 in the vault, and to 20 in the bag as before', () => {
  for (const id of [...HEAD_IDS, ...SHAFT_IDS]) {
    assert.equal(storageStackMax('good', id), 500, id);
    assert.equal(stackMaxOf(id), MAX_STACK, id);
  }
  for (const id of [...ARROW_IDS, 'iron_ore', 'iron_bar']) assert.equal(storageStackMax('good', id), 99, id);

  const p = hunt();
  assert.equal(p.putStorage('good', 'arrowhead', 300), true);
  assert.equal(p.putStorage('good', 'arrowhead', 250), true);
  assert.deepEqual(p.data.storage.filter(Boolean).map((s) => s.n), [500, 50]);
  assert.equal(p.storageUsed(), 2);
  assert.deepEqual(storageVisual(p.data.storage, STORAGE_SLOTS).filter(Boolean).map((c) => c.n), [500, 50]);
  assert.equal(p.putStorage('good', 'copper_arrowhead', 10), true, 'each metal keeps its own stack');
  assert.equal(p.storageUsed(), 3);

  // Stacks from before, 99 to a slot, merge when one is dropped on another.
  const old = hunt();
  old.data.storage[0] = { k: 'good', id: 'steel_arrowhead', n: 99 };
  old.data.storage[1] = { k: 'good', id: 'steel_arrowhead', n: 99 };
  assert.equal(old.arrangeStorage(1, 0), true);
  assert.deepEqual(old.data.storage.filter(Boolean).map((s) => s.n), [198]);

  // Another tab takes the whole stack, and a full tab still takes what tops one up.
  p.addStorageTab('Fletching');
  assert.equal(p.moveStorage(0, 1), 500);
  assert.equal(p.data.storage[STORAGE_PAGE_SLOTS].n, 500);
  const full = hunt();
  for (let i = 0; i < STORAGE_PAGE_SLOTS; i++) full.data.storage[i] = { k: 'good', id: 'iron_bar', n: 99 };
  full.data.storage[0] = { k: 'good', id: 'arrowhead', n: 99 };
  assert.equal(full.canFitStorage('good', 'arrowhead', 401), true);
  assert.equal(full.canFitStorage('good', 'arrowhead', 402), false);
});

test('a saved stack of 500 arrowheads loads as it was, with nothing lost', () => {
  const p = hunt();
  p.putStorage('good', 'dragonite_arrowhead', 500);
  const back = hunt(JSON.parse(JSON.stringify(p.data)));
  assert.deepEqual(back.data.storage.filter(Boolean), [{ k: 'good', id: 'dragonite_arrowhead', n: 500 }]);
  const over = hunt({ ...JSON.parse(JSON.stringify(p.data)), storage: [{ k: 'good', id: 'arrowhead', n: 1200 }] });
  assert.deepEqual(over.data.storage.filter(Boolean).map((s) => s.n), [500, 500, 200]);
});
