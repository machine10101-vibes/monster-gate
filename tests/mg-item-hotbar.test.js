import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ITEMS, UNOWNED_STARTER, startingHotbar } from '../src/data/items.js';
import { carriedKit } from '../src/systems/bagKit.js';

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/options.js', import.meta.url), 'utf8');
const bag = readFileSync(new URL('../src/ui/bag.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('item hotbar hold opens inventory assignment and lock is persisted in settings', () => {
  assert.match(hud, /buildHotbar\(items, onSelect, onHold\)/);
  assert.match(hud, /onHold\(i\)/);
  assert.match(hud, /HOTBAR_HOLD_MS/);
  assert.match(hud, /set-item-hotbar-lock/);
  assert.match(hud, /mg-hotbar-items-locked/);
});

test('inventory exposes carried items as hotbar assignment choices', () => {
  assert.match(bag, /let tab = 'bag'/);
  assert.doesNotMatch(bag, /\['carried', 'Hotbar'\]/);
  // A click on an item places it in the waiting hotbar slot (the side detail card and its button are gone).
  assert.match(bag, /if \(assignable\) onAssign\(/);
  assert.doesNotMatch(bag, /bag-detail/);
  assert.match(bag, /slotIndex: i/);
  assert.match(main, /assignHotbarItem\(slot, item, sourceSlot\)/);
});

test('toast notifications stay up for the time they were given', () => {
  const feel = readFileSync(new URL('../src/systems/huntFeel.js', import.meta.url), 'utf8');
  assert.match(hud, /toast\(msg, ms = 1500\)/);
  assert.match(hud, /toastHold\(ms\)/);
  assert.match(feel, /Math\.min\(12000/);
  assert.doesNotMatch(hud, /Math\.min\(1500/);
});

test('equipped gear is drawn immediately in the selected hotbar slot', () => {
  const skin = readFileSync(new URL('../src/ui/skin.css', import.meta.url), 'utf8');
  assert.match(hud, /b\.appendChild\(renderThumbNow\(/);
  assert.match(hud, /if \(!renderedGear\) \{/);
  assert.match(skin, /:root \.slot\.sel \{[^}]*border-image-source: var\(--rs-socket\)/);
  assert.match(skin, /outline: 2px solid #edc874/);
});

test('entering a character restores slot one from the saved hunt before drawing the bar', () => {
  const defaults = [{ id: 'blade', kind: 'melee' }, { id: 'potion', kind: 'use' }];
  const method = (name) => {
    const body = main.match(new RegExp(`  ${name}\\(\\) \\{[\\s\\S]*?\\n  \\}`))?.[0];
    assert.ok(body, `${name} method exists`);
    return Function('ITEMS', 'gearById', 'GOODS', 'startingHotbar', 'UNOWNED_STARTER', `return ({${body}}).${name}`)(
      defaults, () => null, {}, () => defaults.map((i) => ({ ...i })), UNOWNED_STARTER,
    );
  };
  let rendered;
  const game = {
    progress: { gold: 0, data: { itemHotbar: [{ id: 'potion' }, { id: 'blade', equipped: true }] }, hasStock: () => false },
    journal: { rebind() {} }, bounties: { rebind() {} },
    takeOffUnmetGear() { return []; },
    applyGear() { this.items[0] = { ...this.items[0], _equippedWeapon: true }; },
    restoreItemHotbar: method('restoreItemHotbar'),
    hud: { buildHotbar(items) { rendered = items.map((item) => item.id); } },
    selectInitialHotbarSlot() {}, refreshHud() {},
  };
  const rebind = method('rebindFromProgress');
  rebind.call(game);
  assert.deepEqual(rendered, ['potion', 'blade']);
});

test('the hotbar is only linked to real items: no starter tools a hunter never earned', () => {
  const bar = startingHotbar();
  assert.equal(bar.length, ITEMS.length, 'same slot count, so saved layouts still load');
  for (const id of ['pick', 'axe', 'hammer', 'bow', 'stone', 'torch', 'dual', 'crossbow', 'wand', 'tome']) {
    assert.ok(!bar.some((it) => it.id === id), `${id} is not on a new hunter's hotbar`);
  }
  // Slot 0 holds the hunter's weapon (the plain blade until one is worn); potions are counted stock.
  assert.deepEqual(bar.filter((it) => it.id !== 'empty').map((it) => it.id), ['blade', 'potion', 'manapotion']);
  assert.deepEqual(carriedKit(bar).map(({ item }) => item.id), ['blade', 'potion', 'manapotion'], 'the bag lists no phantom kit');
  assert.match(main, /this\.baseItems = startingHotbar\(\);/);
  assert.doesNotMatch(main, /this\.baseItems = ITEMS\.map/);
});

test('an old saved layout holding a starter tool restores an empty slot, not a copy of another item', () => {
  const body = main.match(/  restoreItemHotbar\(\) \{[\s\S]*?\n  \}/)[0];
  const restore = Function('ITEMS', 'gearById', 'GOODS', 'MATERIALS', 'UNOWNED_STARTER', `return ({${body}}).restoreItemHotbar`)(
    ITEMS, () => null, {}, {}, UNOWNED_STARTER,
  );
  const game = { items: startingHotbar(), progress: { data: { itemHotbar: ITEMS.map((i) => ({ id: i.id })).reverse() } } };
  restore.call(game);
  const ids = game.items.map((it) => it.id).filter((id) => id !== 'empty');
  assert.deepEqual(ids.sort(), ['blade', 'manapotion', 'potion']);
});
