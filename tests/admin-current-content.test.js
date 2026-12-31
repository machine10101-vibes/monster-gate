import test from 'node:test';
import assert from 'node:assert/strict';
import { contentCatalog, savedCatalog } from '../src/admin/contentCatalog.js';
import { chipsHtml, stageHtml } from '../src/admin/view.js';
import { monsterHp, monsterHitDamage } from '../src/data/combatStats.js';
import { instanceById } from '../src/data/instances.js';
import { previewRow } from '../src/admin/instances.js';
import { watchPreviews } from '../src/admin/previews.js';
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

test('the catalog retains Rift waves and separates guard and boss levels of one species', () => {
  const saved = savedCatalog({ instances: { deeps: { level: 90 } } });
  const waves = links(saved, 'instances:rift', 'Monsters in the waves');
  assert.ok(waves.length && waves.every(r => /^×\d+ · Lv \d+$/.test(r.note)));
  const beetles = links(saved, 'instances:cas:deeps', 'Monsters inside').filter(r => r.key === 'monsters:tuskbeetle');
  assert.deepEqual(beetles.map(r => r.note), ['×2 · Lv 90', '×16 · Lv 50']);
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

test('a daily count opens the exact records behind it across UTC midnight, with other filters kept', () => {
  const day = Date.UTC(2026, 11, 23);
  const now = day + 30000;
  const ledger = buildLedger({ wallets: [
    { address: 'one', created_at: day - 1, updated_at: day },
    { address: 'two', created_at: day, updated_at: now },
    { address: 'old', created_at: day - 400000, updated_at: day - 1 },
    { address: 'future', created_at: now + 1, updated_at: now + 1 },
    { address: 'unknown' },
  ] }, now);
  for (const dayField of ['created', 'updated']) {
    const ui = { tab: 'ledger', dayField, window: '7' };
    const model = present(ledger, ui);
    assert.deepEqual(model.periods, { all: 5, h24: 3, d7: 3, d30: 3 });
    const html = stageHtml(model, ui);
    const expected = dayField === 'created' ? 1 : 2;
    assert.equal(model.view.activity.at(-1)[dayField === 'created' ? 'joined' : 'active'], expected);
    assert.ok(html.includes(`data-record-day="${day}"`));
    const filter = { ...ui, recordDay: day };
    assert.equal(present(ledger, filter).players.length, expected);
    assert.equal(present(ledger, { ...filter, query: 'two' }).players.length, 1);
    assert.match(chipsHtml(filter), /Dec 23, 2026 UTC/);
  }
});

test('instance reward previews use World 1 XP rounding and gold at the drafted level', () => {
  const inst = instanceById('piratecove');
  for (const rate of [1, 1.3, 2, 5]) {
    for (const to of [100, 130]) {
      const row = previewRow(inst, inst.boss, to, {}, rate);
      assert.equal(row.level, to);
      assert.equal(row.xp, Math.round(Math.round(killXp(row.level) * 2 * rate * 10) / 10));
      assert.equal(row.gold, row.level * 10);
    }
  }
});

test('scrolled-away and detached thumbnails never spend a model render', t => {
  let observe, removed, tick;
  const calls = [];
  const old = new Map();
  const mock = (key, value) => {
    old.set(key, globalThis[key]);
    globalThis[key] = value;
  };
  t.after(() => {
    for (const [key, value] of old) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  mock('IntersectionObserver', class {
    constructor(fn) { observe = fn; }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  mock('MutationObserver', class {
    constructor(fn) { removed = fn; }
    observe() {}
    disconnect() {}
  });
  mock('requestAnimationFrame', fn => { tick = fn; return 1; });
  mock('cancelAnimationFrame', () => { tick = null; });
  const first = { dataset: { i: 'tiger' }, replaceChildren() {} };
  const other = { dataset: { i: 'raptor' }, replaceChildren() {} };
  const root = { isConnected: true, contains: () => true, querySelectorAll: () => [first, other] };
  const watch = watchPreviews(root, () => ({ renderThumbNow: spec => calls.push(spec.id) }));
  watch();
  observe([first, other].map(target => ({ target, isIntersecting: true })));
  observe([{ target: first, isIntersecting: false }]);
  tick();
  assert.deepEqual(calls, ['raptor']);
  observe([{ target: first, isIntersecting: true }]);
  root.isConnected = false;
  removed();
  assert.equal(tick, null);
});
