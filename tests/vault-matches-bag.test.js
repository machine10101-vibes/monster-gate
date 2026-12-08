import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GEAR, MATERIAL_ORDER, MATERIALS } from '../src/data/catalog.js';
import { ITEMS } from '../src/data/items.js';
import { bagTools, carriedKit, keptInBag, STORABLE_HELD } from '../src/systems/bagKit.js';
import { Progress, STORAGE_SLOTS } from '../src/systems/progress.js';
import { sanitizeState } from '../server/persistence/schema.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every monster part is listed, so the bag and the vault both show it (Holy Dust, Demon Ash)', () => {
  const missing = Object.keys(MATERIALS).filter((id) => !MATERIAL_ORDER.includes(id));
  assert.deepEqual(missing, []);
  assert.ok(MATERIAL_ORDER.includes('holydust'));
  assert.ok(MATERIAL_ORDER.includes('demonash'));
});

test('Holy Dust can be stored in the vault and survives a save on both sides', () => {
  const p = new Progress();
  p.sessionOnly = true;
  const storage = Array.from({ length: STORAGE_SLOTS }, () => null);
  storage[0] = { k: 'part', id: 'holydust', n: 2 };
  storage[1] = { k: 'part', id: 'demonash', n: 1 };
  p.loadRaw({ goods: {}, materials: { holydust: 3 }, crafted: {}, storage });
  assert.deepEqual(p.data.storage.slice(0, 2), [{ k: 'part', id: 'holydust', n: 2 }, { k: 'part', id: 'demonash', n: 1 }]);
  assert.equal(p.count('holydust'), 3);
  const server = sanitizeState({ name: 'Vault', storage: [{ k: 'part', id: 'holydust', n: 2 }] });
  assert.deepEqual(server.storage.filter(Boolean), [{ k: 'part', id: 'holydust', n: 2 }]);
});

function fakeGame({ knife = true, tools = [] } = {}) {
  const owned = knife ? ['knife', ...tools] : tools;
  const items = ITEMS.map((it) => ({ ...it }));
  const blade = GEAR.find((g) => g.type === 'weapon');
  if (blade?.item) items.push({ ...blade.item, id: blade.id });
  return {
    items,
    progress: { crafted: (id) => (id === 'knife' ? knife : false) },
    journal: { hasTool: (id) => owned.includes(id) },
  };
}

test('the vault lists every bag item it cannot take, and never the ones it can', () => {
  const game = fakeGame();
  const kept = keptInBag(game);
  const ids = kept.map((k) => k.id);
  // Hotbar kit the bag shows under "Bag": all of it except potions (stored as potions) and forged gear (stored as gear).
  const bagCarried = carriedKit(game.items).map(({ item }) => item.id);
  for (const id of bagCarried) {
    if (STORABLE_HELD.has(id)) assert.ok(!ids.includes(id), `${id} is storable, not kept`);
    else assert.ok(ids.includes(id), `${id} is shown in the vault`);
  }
  assert.ok(ids.includes('stone') && ids.includes('torch'), 'throwing stones and torches are shown');
  assert.ok(!ids.includes('potion') && !ids.includes('manapotion'));
  assert.ok(!GEAR.some((g) => ids.includes(g.id)), 'forged gear is never listed as kept');
  // The bag's Tools tab, item for item.
  for (const t of bagTools(game)) assert.ok(ids.includes(t.id), `${t.name} is shown in the vault`);
  assert.equal(kept.find((k) => k.id === 'torch').n, ITEMS.find((i) => i.id === 'torch').count);
});

test("bag Tools tab: a new hunter holds only the Tome; the Hunter's Kit quests add the knife, pole, net and tinderbox", () => {
  const fresh = bagTools(fakeGame({ knife: false })).map((t) => t.id);
  assert.deepEqual(fresh, ['tome'], 'only the Teleportation Tome at the start');
  const kit = bagTools(fakeGame({ knife: true, tools: ['fishrod', 'fishnet', 'tinderbox'] })).map((t) => t.id);
  assert.equal(kit[0], 'tome');
  for (const id of ['knife', 'fishrod', 'fishnet', 'tinderbox']) assert.ok(kit.includes(id), `${id} once earned`);
  assert.ok(!kit.includes('pickaxe'));
  assert.ok(!kit.includes('large_net'), 'later fishing tools still wait for their own quests');
});

test('the bag and the vault read the same kit lists', () => {
  const bag = src('../src/ui/bag.js');
  assert.match(bag, /carriedKit\(game\.baseItems \|\| game\.items\)/);
  assert.match(bag, /bagTools\(game\)/);
  const vault = src('../src/ui/storage.js');
  assert.match(vault, /for \(const it of keptInBag\(game\)\)/);
  assert.match(vault, /\['kit', 'Kept'\]/);
  // Kept items cannot be dragged into the box.
  assert.match(vault, /if \(!touch && !kept\) \{\n\s+b\.draggable = true;/);
});
