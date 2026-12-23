import test from 'node:test';
import assert from 'node:assert/strict';
import { contentCatalog, savedCatalog } from '../src/admin/contentCatalog.js';
import { chipsHtml, stageHtml } from '../src/admin/view.js';
import { monsterHp, monsterHitDamage } from '../src/data/combatStats.js';
import { killXp } from '../src/data/skillXp.js';
import { STATS, createMonsters } from '../server/content.js';
import { buildLedger, present } from '../supabase/functions/_shared/ledger.js';
import { GEAR, MONSTERS } from '../src/data/catalog.js';
import { DEFS } from '../src/entities/monsters.js';

const facts = (catalog, key) => Object.fromEntries(catalog.byKey.get(key).facts);
const links = (catalog, key, title) => catalog.byKey.get(key).links.find(l => l.title === title)?.rows || [];

test('saved catalog applies defaults, XP and spawn edits without changing editor defaults', () => {
  const initial = contentCatalog();
  const before = JSON.stringify([STATS.tiger, DEFS.tiger.hp, MONSTERS.find(m => m.id === 'tiger'), GEAR.find(g => g.id === 'budgehelm')]);
  const saved = savedCatalog({
    defaults: { monsters: { tiger: { hp: 200, dmg: 9 } } },
    monsters: { tiger: { hp: 250, level: 25 } },
    gear: { budgehelm: { def: 18 } },
    recipes: { budgehelm: { iron_bar: 7 } },
    spawns: { add: [{ id: 'custom_test', type: 'tiger', x: 32, z: 20, y: 3 }] },
    xpRate: 2,
  });
  const tiger = facts(saved, 'monsters:tiger');
  assert.equal(tiger.Level, 25);
  assert.equal(tiger.Health, monsterHp(250));
  assert.equal(tiger['Hit before defense'], monsterHitDamage(9, 25));
  assert.equal(tiger['World 1 kill XP'], 2 * killXp(25));
  assert.equal(tiger['World 1 gold'], 125);
  assert.equal(tiger['Spawn points'], createMonsters().filter(m => m.type === 'tiger').length + 1);
  assert.equal(facts(saved, 'armor:budgehelm').Defense, 18);
  assert.deepEqual(links(saved, 'armor:budgehelm', 'Recipe').map(r => [r.key, r.note]), [['resources:iron_bar', '×7']]);
  assert.equal(links(saved, 'resources:iron_bar', 'Used in').find(r => r.key === 'armor:budgehelm').note, '×7');
  assert.equal(JSON.stringify([STATS.tiger, DEFS.tiger.hp, MONSTERS.find(m => m.id === 'tiger'), GEAR.find(g => g.id === 'budgehelm')]), before);
  assert.deepEqual(facts(savedCatalog({}), 'monsters:tiger'), facts(initial, 'monsters:tiger'));
});

test('instance previews, drop links and token-only mount prices reflect their sources', () => {
  const saved = savedCatalog({
    instances: { ice: { level: 171 } },
    drops: { budgedragon: { budgescale: 0 } },
    gearDrops: { holyknight: { holyhammer: 0.005 } },
  });
  assert.equal(saved.byKey.get('instances:ice').level, 171);
  assert.equal(facts(saved, 'monsters:yetiking').Level, 171);
  assert.match(links(saved, 'instances:ice', 'Monsters inside').find(r => r.key === 'monsters:yetiking').note, /Lv 171/);
  assert.match(links(saved, 'monsters:budgedragon', 'Drops').find(r => r.key === 'materials:budgescale').note, /disabled/);
  assert.equal(links(saved, 'monsters:holyknight', 'Rare gear drops').find(r => r.key === 'weapons:holyhammer').note, '0.5%');
  assert.equal(facts(saved, 'mounts:dash').Gold, undefined);
  assert.match(facts(saved, 'mounts:dash')['Crypto price'], /DASH/);
  assert.ok(saved.items.every(e => e.thumb && !/undefined|NaN/.test(e.sub)));
});

test('daily bars count only the visible records and a time-only filter can be cleared', () => {
  const now = Date.UTC(2026, 11, 23, 12);
  const ledger = buildLedger({ wallets: [0, 1, 3, 10, 20].map(i => ({
    address: 'test' + i, updated_at: now - 86400000 * i,
  })) }, now);
  const ui = { tab: 'ledger', window: '7' };
  const html = stageHtml(present(ledger, ui), ui);
  const values = [...html.matchAll(/class="day-track".*?<b>(\d+)<\/b>/g)].map(m => Number(m[1]));
  assert.equal(values.length, 14);
  assert.equal(values.reduce((sum, n) => sum + n, 0), 3);
  assert.match(chipsHtml(ui), /data-clear="all"/);
});

test('map waits for an explicit request and releases the detached viewer', async (t) => {
  const { connectMap } = await import('../src/admin/gameMap.js');
  const previous = globalThis.MutationObserver;
  t.after(() => {
    if (previous === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = previous;
  });
  let changed;
  let started = 0;
  let released = 0;
  globalThis.MutationObserver = class {
    constructor(fn) { changed = fn; }
    observe() {}
    disconnect() { changed = null; }
  };
  const root = new EventTarget();
  root.isConnected = true;
  root.classList = { add() {}, remove() {} };
  root.closest = () => null;
  connectMap({}, root, () => started++, () => released++);
  root.dispatchEvent(new Event('click'));
  assert.equal(started, 0);
  root.closest = selector => selector === '[data-open-map]';
  root.dispatchEvent(new Event('click'));
  root.dispatchEvent(new Event('click'));
  assert.equal(started, 1);
  changed();
  assert.equal(released, 0);
  root.isConnected = false;
  changed();
  assert.equal(released, 1);
  assert.equal(changed, null);
});
