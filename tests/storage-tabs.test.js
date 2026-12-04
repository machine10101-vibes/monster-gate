import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { Progress, STORAGE_PAGE_SLOTS, STORAGE_SLOTS, STORAGE_TABS, STORAGE_TAB_NAME_MAX } from '../src/systems/progress.js';
import { PRESET_AMOUNTS } from '../src/ui/itemMenu.js';
import { huntSavePayload } from '../src/debug/transient.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function hunt(over = {}) {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, crafted: {}, ...over });
  return p;
}

test('a hunter starts with one tab and can open up to ten, each of 100 slots', () => {
  const p = hunt();
  assert.equal(STORAGE_TABS, 10);
  assert.equal(STORAGE_SLOTS, 1000);
  assert.equal(p.storageTabCount(), 1);
  for (let i = 1; i < STORAGE_TABS; i++) assert.equal(p.addStorageTab(), i);
  assert.equal(p.storageTabCount(), 10);
  assert.equal(p.addStorageTab(), -1, 'no eleventh tab');
  assert.deepEqual(p.storageRange(9), [900, 1000]);
  assert.deepEqual(p.storageRange(null), [0, 1000]);
});

test('tabs can be named; names are cleaned and short, and unnamed tabs are numbered', () => {
  const p = hunt();
  p.addStorageTab('  Ores  ');
  assert.equal(p.storageTabName(1), 'Ores');
  assert.equal(p.storageTabName(0), 'Tab 1');
  p.renameStorageTab(0, '<b>Weapons and armor of the old kings</b>');
  assert.ok(p.storageTabName(0).length <= STORAGE_TAB_NAME_MAX);
  assert.ok(!/[<>]/.test(p.storageTabName(0)));
  p.renameStorageTab(1, '');
  assert.equal(p.storageTabName(1), 'Tab 2');
  assert.equal(p.renameStorageTab(7, 'x'), false);
});

test('an item stored while a tab is open goes into that tab, and the tab picture is its first item', () => {
  const p = hunt();
  p.addStorageTab('Ores');
  p.addStorageTab('Parts');
  assert.equal(p.storageTabFirst(1), null);
  assert.equal(p.putStorage('good', 'copper_ore', 30, 1), true);
  assert.equal(p.putStorage('good', 'shrimp', 5, 1), true);
  assert.equal(p.data.storage[100].id, 'copper_ore');
  assert.equal(p.data.storage[101].id, 'shrimp');
  assert.equal(p.storageTabFirst(1).id, 'copper_ore');
  assert.equal(p.storageTabFirst(0), null);
  assert.equal(p.putStorage('good', 'copper_ore', 10, 2), true);
  assert.equal(p.data.storage[200].n, 10);
  // With no tab named, any open tab will do, beginning with the first.
  assert.equal(p.putStorage('good', 'trout', 1), true);
  assert.equal(p.data.storage[0].id, 'trout');
  // A tab that does not exist falls back to the last open one rather than losing the item.
  assert.equal(p.putStorage('good', 'salmon', 1, 9), true);
  assert.equal(p.data.storage[201].id, 'salmon');
});

test('a stack moves between tabs, merging with the same item there', () => {
  const p = hunt();
  p.addStorageTab();
  p.putStorage('good', 'copper_ore', 30, 0);
  p.putStorage('good', 'copper_ore', 20, 1);
  assert.equal(p.moveStorage(0, 1), 30);
  assert.equal(p.data.storage[0], null);
  assert.equal(p.data.storage[100].n, 50, 'merged with the copper already in tab 2');
  assert.equal(p.moveStorage(100, 1), 0, 'moving to the same tab does nothing');
  assert.equal(p.moveStorage(100, 0, 15), 15, 'part of a stack can move');
  assert.equal(p.data.storage[100].n, 35);
  assert.equal(p.data.storage[0].n, 15);
  const full = hunt();
  full.addStorageTab();
  for (let i = 0; i < 100; i++) full.putStorage('good', 'shrimp', 99, 1);
  full.putStorage('good', 'copper_ore', 5, 0);
  assert.equal(full.moveStorage(0, 1), 0, 'a full tab refuses, and nothing is lost');
  assert.equal(full.data.storage[0].n, 5);
});

test('dragging a stored stack onto another slot moves, merges or swaps', () => {
  const p = hunt();
  p.putStorage('good', 'copper_ore', 10);
  p.putStorage('good', 'shrimp', 20);
  assert.equal(p.arrangeStorage(0, 7), true);
  assert.equal(p.data.storage[0], null);
  assert.equal(p.data.storage[7].id, 'copper_ore');
  assert.equal(p.arrangeStorage(7, 1), true, 'different items swap');
  assert.equal(p.data.storage[1].id, 'copper_ore');
  assert.equal(p.data.storage[7].id, 'shrimp');
  p.data.storage[20] = { k: 'good', id: 'shrimp', n: 5 };
  assert.equal(p.arrangeStorage(20, 7), true, 'the same item merges');
  assert.equal(p.data.storage[7].n, 25);
  assert.equal(p.arrangeStorage(7, 7), false);
  assert.equal(p.arrangeStorage(7, 200), false, 'only open tabs');
});

test('an empty tab can be closed and later tabs slide down; a used tab and the last tab stay', () => {
  const p = hunt();
  p.addStorageTab('Two');
  p.addStorageTab('Three');
  p.putStorage('good', 'copper_ore', 3, 2);
  assert.equal(p.removeStorageTab(2), false, 'it holds copper');
  assert.equal(p.removeStorageTab(1), true);
  assert.equal(p.storageTabCount(), 2);
  assert.equal(p.storageTabName(1), 'Three');
  assert.equal(p.data.storage[100].id, 'copper_ore', 'the copper moved down with its tab');
  p.removeStorageTab(0);
  assert.equal(p.storageTabCount(), 1);
  assert.equal(p.removeStorageTab(0), false, 'the last tab stays');
  assert.equal(p.data.storage.length, STORAGE_SLOTS);
});

test('older saves keep their items where they were, and open the tabs they need', () => {
  const old = Array.from({ length: 120 }, () => null);
  old[3] = { k: 'good', id: 'copper_ore', n: 10 };
  old[85] = { k: 'good', id: 'shrimp', n: 7 };
  const p = hunt({ storage: old });
  assert.equal(p.data.storage.length, 1000);
  assert.equal(p.data.storage[3].id, 'copper_ore');
  assert.equal(p.data.storage[85].id, 'shrimp');
  assert.equal(p.storageTabCount(), 1, 'both items fit on the first 100-slot tab');
  const none = hunt({ storage: Array.from({ length: 120 }, () => null) });
  assert.equal(none.storageTabCount(), 1);
});

test('saves from 40-slot tabs keep every item on its own tab, in the same place', () => {
  const old = Array.from({ length: 400 }, () => null);
  old[5] = { k: 'good', id: 'copper_ore', n: 10 };
  old[47] = { k: 'good', id: 'shrimp', n: 7 };
  old[399] = { k: 'part', id: 'budgescale', n: 3 };
  const p = hunt({ storage: old, storageTabs: Array.from({ length: 10 }, (_, i) => ({ name: 'T' + i })) });
  assert.equal(p.data.storage.length, 1000);
  assert.equal(p.data.storage[5].id, 'copper_ore');
  assert.equal(p.data.storage[107].id, 'shrimp', 'tab 2, slot 8');
  assert.equal(p.data.storage[939].id, 'budgescale', 'tab 10, slot 40');
  assert.equal(p.storageTabCount(), 10);
  assert.equal(p.storageTabName(1), 'T1');
});

test('tab names and layout survive a save and load', () => {
  const p = hunt();
  p.addStorageTab('Ores');
  p.putStorage('good', 'copper_ore', 12, 1);
  const saved = JSON.parse(JSON.stringify(huntSavePayload(p.data)));
  const q = hunt(saved);
  assert.equal(q.storageTabCount(), 2);
  assert.equal(q.storageTabName(1), 'Ores');
  assert.equal(q.data.storage[100].n, 12);
});

test('deposit and withdraw share one menu: 1, 10, 20, 30, 50, a typed number, and all', () => {
  assert.deepEqual(PRESET_AMOUNTS, [10, 20, 30, 50]);
  const menu = src('../src/ui/itemMenu.js');
  assert.match(menu, /\{ verb: `\$\{verb\} 1`/);
  assert.match(menu, /for \(const n of PRESET_AMOUNTS\) if \(n < max\)/);
  assert.match(menu, /\$\{verb\} X…/);
  assert.match(menu, /\$\{verb\} All/);
  const ui = src('../src/ui/storage.js');
  assert.match(ui, /amountEntries\(\{ verb: 'Deposit'/);
  assert.match(ui, /amountEntries\(\{ verb: 'Withdraw'/);
  // Drag and drop: bag to a tab or the box, box to the bag, box to a tab, and slot to slot.
  assert.match(ui, /dropTarget\(left, \(d\) => d\.from === 'box'/);
  assert.match(ui, /dropTarget\(b, \(d\) => id !== 'all' \|\| d\.from === 'bag'/);
  assert.match(ui, /pr\.arrangeStorage\(d\.src, slot\)/);
  assert.match(ui, /pr\.moveStorage\(src, to, n\)/);
  assert.match(ui, /storeInCrate\(it\.k, it\.id, n, page\)/);
});

test('every Stamina level above 1 adds 10 maximum health', async () => {
  const { STAMINA_HP_PER_LEVEL } = await import('../src/systems/progress.js');
  const { xpForLevel } = await import('../src/data/gathering.js');
  const fresh = hunt();
  const base = fresh.bonusHp;
  const p = hunt({ xp: { stamina: xpForLevel(11) } });
  assert.equal(STAMINA_HP_PER_LEVEL, 10);
  assert.equal(p.level('stamina'), 11);
  assert.equal(p.bonusHp - base, 100);
  let told = null;
  fresh.onLevel = (id, lvl) => { told = [id, lvl]; };
  fresh.addXp('stamina', xpForLevel(2));
  assert.deepEqual(told, ['stamina', fresh.level('stamina')]);
});
