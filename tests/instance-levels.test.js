import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { STATS, activityPlace, createMonsters, retuneMonster, spawnCustom } from '../server/content.js';
import { World } from '../server/world.js';
import { createMemoryPersistence } from '../server/store.js';
import { applyStatOverrides, clearStatOverrides } from '../src/data/statOverrides.js';
import { INSTANCES, bestiaryTuning, instanceAt, instanceById, instanceHint, instanceLevel } from '../src/data/instances.js';
import { monsterView } from '../server/protocol.js';
import { instanceGearRows, instanceRosters, previewRow } from '../src/admin/instances.js';
import { instanceView } from '../src/admin/balanceInstances.js';
import { savedCatalog } from '../src/admin/contentCatalog.js';
import { finderLevel, ladder } from '../src/data/groupFinder.js';
import { gearInstance, scaleGear } from '../src/data/instanceGear.js';
import { GEAR, GEAR_DROPS, SETS, gearById, setById } from '../src/data/catalog.js';
import { RELIC_DROPS } from '../src/data/instanceRelics.js';
import { cleanInstances, countStatOverrides, describeStatChanges, effectiveStatLayer, sanitizeStatOverrides } from '../supabase/functions/_shared/statBounds.js';

const doc = (levels, more = {}) => ({ ...more, instances: Object.fromEntries(Object.entries(levels).map(([id, level]) => [id, { level }])) });
const apply = (d) => applyStatOverrides(d, { stats: STATS, version: 1 });
const inside = (id, list = createMonsters()) => list.filter((m) => m.zone === 'cave' && instanceAt(m.x, m.z)?.id === id);
const numbers = (m) => ({ level: m.level, maxHp: m.maxHp, dmg: m.dmg, blowMul: m.blowMul });
afterEach(() => clearStatOverrides());

test('every instance is listed once, with its strongest monster as the boss and its own monsters named', () => {
  const all = createMonsters();
  const homes = new Map();
  for (const m of all) {
    const inst = m.zone === 'cave' ? instanceAt(m.x, m.z) : null;
    if (m.zone === 'cave') assert.ok(inst, `${m.id} (${m.type}) stands in no listed instance`);
    if (!homes.has(m.type)) homes.set(m.type, new Set());
    homes.get(m.type).add(inst?.id || 'world');
  }
  for (const inst of INSTANCES) {
    const here = inside(inst.id, all);
    assert.ok(here.length, `${inst.id} has monsters`);
    assert.equal(Math.max(...here.map((m) => m.level)), STATS[inst.boss].level, `${inst.id}: its boss is its strongest`);
    assert.ok(here.some((m) => m.type === inst.boss), `${inst.id}: its boss is there`);
    const own = [...homes].filter(([, at]) => at.size === 1 && at.has(inst.id)).map(([type]) => type);
    assert.deepEqual([...inst.own].sort(), own.sort(), `${inst.id}: own monsters`);
  }
  assert.equal(new Set(INSTANCES.map((i) => i.id)).size, INSTANCES.length);
  // Doors, meals and saves know these places by the same names as before.
  const at = (id) => activityPlace(inside(id, all)[0]);
  assert.deepEqual([at('darksycle'), at('volcano'), at('piratecove'), at('deeps')], ['cave', 'volcano', 'piratecove', 'cas:deeps']);
});

test('an instance at a new level moves every monster inside, and nothing outside', () => {
  apply(doc({ volcano: 300 }));
  const before = createMonsters();
  apply(doc({ volcano: 150 }));
  const after = createMonsters();
  let moved = 0;
  before.forEach((was, i) => {
    const now = after[i];
    if (instanceAt(was.homeX, was.homeZ)?.id !== 'volcano') return assert.deepEqual(numbers(now), numbers(was), was.id);
    moved++;
    assert.equal(now.level, was.level / 2, `${was.id}: half the level`);
    assert.ok(now.maxHp < was.maxHp && now.maxHp > was.maxHp / 2, `${was.id}: ${was.maxHp} to ${now.maxHp}`);
    assert.equal(now.hp, now.maxHp);
    assert.ok(now.blowMul < was.blowMul && now.blowMul > was.blowMul / 2);
  });
  assert.equal(moved, 16);
  assert.ok(before.some((m) => m.type === 'lavabudgedragon' && instanceAt(m.x, m.z)?.id === 'deeps'), 'the Durnhal Deeps have the same dragons, and kept them');
  assert.equal(instanceLevel(instanceById('volcano')), 150);
  apply(doc({ volcano: 300 }));
  assert.deepEqual(createMonsters().map(numbers), before.map(numbers), 'and back to the default levels');
});

test('the Balance tab\'s numbers come first, and the instance level sets where its boss ends up', () => {
  apply(doc({ ice: 200 }, { monsters: { yetiking: { level: 100, hp: 1000 }, giantsnowwolf: { level: 50 } } }));
  const here = inside('ice');
  assert.equal(here.find((m) => m.type === 'yetiking').level, 200);
  assert.equal(here.find((m) => m.type === 'giantsnowwolf').level, 100);
  assert.equal(here.find((m) => m.type === 'yetiking').maxHp, Math.round(1000 * 2 ** 0.75 * 1.5));
});

test('a monster already standing there changes in place: same share of its health, dead ones stay dead', () => {
  const list = inside('piratecove');
  const king = list.find((m) => m.type === 'pirateking');
  const dead = list.find((m) => m.type === 'corsair');
  king.hp = king.maxHp / 2;
  dead.hp = 0;
  king.x += 5;
  apply(doc({ piratecove: 280 }));
  for (const m of list) retuneMonster(m);
  assert.equal(king.level, 280);
  assert.ok(Math.abs(king.hp / king.maxHp - 0.5) < 0.01);
  assert.equal(dead.hp, 0);
  // A post the guild placed inside follows too; the same type out in the world does not.
  const post = spawnCustom({ id: 'gm_1', type: 'corsair', x: dead.homeX, z: dead.homeZ });
  assert.equal(post.level, dead.level);
  assert.equal(spawnCustom({ id: 'gm_2', type: 'corsair', x: 60, z: 90 }).level, STATS.corsair.level);
});

test('World 1 takes a saved level, shows it to hunters standing there, and its blows follow', async () => {
  let row = { version: 1, data: doc({ sunlesscourt: 160 }) };
  const persist = createMemoryPersistence();
  persist.loadStatOverrides = async () => row;
  const world = new World({ persist });
  await world.syncStatOverrides();
  const boss = world.monsters.find((m) => m.type === 'darkprince');
  const other = world.monsters.find((m) => m.type === 'pirateking');
  const hit = (m) => {
    const p = { id: 'p', ws: { readyState: 3 }, hp: 1e6, maxHp: 1e6, x: m.x, y: m.y, z: m.z, zone: 'cave', armor: {}, equipped: null };
    const hp = p.hp;
    world.hurtByMonster(m, p, m.dmg, 1e9);
    return hp - p.hp;
  };
  const was = { blow: hit(boss), other: hit(other), hp: boss.maxHp };
  world.dirtyMonsters.clear();
  row = { version: 2, data: doc({ sunlesscourt: 320 }) };
  assert.equal(await world.syncStatOverrides(), true);
  assert.equal(boss.level, 320);
  assert.ok(world.dirtyMonsters.has(boss.id) && !world.dirtyMonsters.has(other.id), 'only the monsters that changed are sent');
  assert.equal(boss.maxHp, 9750);
  assert.ok(boss.maxHp > was.hp);
  assert.ok(hit(boss) > was.blow);
  assert.equal(hit(boss), previewRow(instanceById('sunlesscourt'), boss.type, 320, {}).blow);
  assert.equal(hit(other), was.other);
  assert.equal(monsterView(boss).level, 320, 'and the level hunters are sent, which their hit chance reads');
});

test('the document keeps whole levels from 1 to 999, counts them and says what changed', () => {
  assert.deepEqual(cleanInstances({ volcano: { level: 200 }, ice: { level: 0 }, tide: { level: 1000 }, mine: { level: 1.5 }, 'Bad Id': { level: 5 }, deeps: 7, sewers: { level: '9' } }), { volcano: { level: 200 } });
  assert.deepEqual(cleanInstances([1]), {});
  const a = sanitizeStatOverrides({ monsters: { slime: { hp: 20 } } });
  const b = sanitizeStatOverrides({ ...a, ...doc({ volcano: 200 }) });
  assert.equal(countStatOverrides(b) - countStatOverrides(a), 1);
  assert.deepEqual(describeStatChanges(a, b), ['instances.volcano.level: default -> 200']);
  assert.deepEqual(describeStatChanges(b, a), ['instances.volcano.level: 200 -> default']);
  // An instance this build does not know is left alone.
  apply(doc({ atlantis: 50 }));
  assert.equal(bestiaryTuning('volcanum'), null);
});

test('the bestiary and the sign at the gate follow the instance', () => {
  assert.equal(bestiaryTuning('pirateking'), null);
  const cove = inside('piratecove')[0];
  const sign = 'Blacktide Cove. For hunters of level 50 and up.';
  assert.equal(instanceHint(sign, cove), sign);
  apply(doc({ piratecove: 70 }));
  assert.equal(bestiaryTuning('pirateking').level, 70);
  assert.equal(bestiaryTuning('lavabudgedragon'), null, 'a monster of several places keeps its own page');
  assert.equal(instanceHint(sign, cove), 'Blacktide Cove. For hunters of level 70 and up.');
  apply(doc({ piratecove: 900 }));
  assert.match(instanceHint(sign, cove), /level 99 and up/);
  assert.equal(instanceHint(sign, inside('ice')[0]), sign);
});

test('the dashboard preview shows what World 1 will make of it', () => {
  const d = sanitizeStatOverrides(doc({ emberdeep: 110 }, { monsters: { magmalord: { hp: 7000 } } }));
  const layer = effectiveStatLayer(d);
  const roster = instanceRosters(d).get('emberdeep');
  apply(d);
  const here = inside('emberdeep');
  assert.equal([...roster.values()].reduce((a, b) => a + b, 0), here.length);
  clearStatOverrides();
  for (const m of here) {
    const now = previewRow(instanceById('emberdeep'), m.type, 110, layer, 1, d.monsters);
    assert.equal(now.level, m.level, m.type);
    assert.equal(now.hp, m.maxHp, m.type);
  }
});

const stats = (g) => ({ dmg: g.item?.dmg, def: g.def, bonus: g.bonus, stats: g.stats });
const everyPiece = () => structuredClone(Object.fromEntries(GEAR.map((g) => [g.id, stats(g)])));

test('the weapons, armor and trinkets of an instance follow its level, everything else stays, and all of it comes back', () => {
  const original = everyPiece();
  const originalSets = structuredClone(SETS);
  apply(doc({ volcano: 300 }));
  const before = everyPiece();
  const sets = structuredClone(SETS);
  apply(doc({ volcano: 150 }));
  let moved = 0;
  for (const g of GEAR) {
    const was = before[g.id];
    if (gearInstance(g)?.id !== 'volcano') { assert.deepEqual(stats(g), was, g.id); continue; }
    if (g.type === 'weapon') {
      assert.equal(g.item.dmg, scaleGear(g, 150).dmg, g.id);
      assert.ok(g.item.dmg < was.dmg);
      assert.equal(g.stats.find(([label]) => label === 'Damage')[1], g.item.dmg, `${g.id}: the menus show the same number`);
      assert.equal(g.stats.length, was.stats.length, `${g.id}: no line is added`);
      moved++;
    } else if (was.def > 3) { assert.ok(g.def < was.def && g.def > was.def / 2, g.id); moved++; }
    for (const [key, n] of Object.entries(was.bonus || {})) assert.ok(g.bonus[key] > 0 && g.bonus[key] <= n, `${g.id} ${key}`);
  }
  assert.ok(moved > 25, `${moved} pieces`);
  assert.deepEqual([...new Set(GEAR.filter((g) => gearInstance(g)?.id === 'volcano').map((g) => (g.instance ? 'relic' : g.monster)))].sort(), ['relic', 'volcanum']);
  const plate = setById('volcanumset');
  assert.ok(plate.hp < sets.find((s) => s.id === 'volcanumset').hp);
  assert.match(plate.bonus, new RegExp(`\\+${plate.hp} max health`), 'the line under the set tells the new number');
  apply(doc({ volcano: 300 }));
  assert.deepEqual(everyPiece(), before);
  assert.deepEqual(SETS, sets);
  apply({});
  assert.deepEqual(everyPiece(), original);
  assert.deepEqual(SETS, originalSets);
});

test('every relic and every whole drop only an instance has belongs to that instance; two bosses\' weapons to none', () => {
  for (const list of Object.values(RELIC_DROPS)) for (const d of list) assert.equal(gearInstance(gearById(d.id))?.id, d.instance, d.id);
  const owner = new Map(INSTANCES.flatMap((i) => i.own.map((t) => [t, i.id])));
  for (const [type, list] of Object.entries(GEAR_DROPS)) {
    if (owner.has(type)) for (const d of list) assert.equal(gearInstance(gearById(d.id))?.id, owner.get(type), `${type}: ${d.id}`);
  }
  assert.equal(gearInstance(gearById('wintereclipse')), null);
});

test('at any level a piece keeps every stat it had, and no share passes the best built-in one of its slot', () => {
  const shares = ['spell', 'ranged', 'melee', 'crit'];
  const top = {};
  for (const g of GEAR) for (const key of shares) top[`${g.slot || g.wtype} ${key}`] = Math.max(top[`${g.slot || g.wtype} ${key}`] || 0, g.bonus?.[key] || 0);
  const setTop = Object.fromEntries(shares.map((k) => [k, Math.max(...SETS.map((s) => s[k] || 0))]));
  const before = everyPiece();
  for (const level of [1, 999]) {
    apply(doc(Object.fromEntries(INSTANCES.map((i) => [i.id, level]))));
    for (const g of GEAR) {
      const was = before[g.id];
      if (was.dmg) assert.ok(g.item.dmg >= 1);
      if (was.def) assert.ok(g.def >= 1);
      assert.deepEqual(Object.keys(g.bonus || {}).sort(), Object.keys(was.bonus || {}).sort());
      for (const key of shares) if (g.bonus?.[key]) assert.ok(g.bonus[key] >= 0.01 && g.bonus[key] <= top[`${g.slot || g.wtype} ${key}`] + 1e-9, `${g.id} ${key}`);
    }
    for (const s of SETS) for (const key of shares) assert.ok((s[key] || 0) <= setTop[key], `${s.id} ${key}`);
    // What a set says is what it gives.
    for (const s of SETS.filter((x) => x.bonus)) {
      const said = (s.bonus.match(/\+[\d.]+/g) || []).map(Number).sort((a, b) => a - b);
      const gives = ['hp', 'mana', 'stamina', ...shares].map((k) => (s[k] ? (shares.includes(k) ? Math.round(s[k] * 1000) / 10 : s[k]) : 0)).filter(Boolean).sort((a, b) => a - b);
      assert.deepEqual(said, gives, `${s.id}: ${s.bonus}`);
    }
  }
});

test('a number the Balance tab has for a piece wins over the instance, and the same target gives the same result from any base', () => {
  const sword = GEAR.find((g) => g.monster === 'volcanum' && g.type === 'weapon');
  apply(doc({ volcano: 150 }, { gear: { [sword.id]: { dmg: 77 } } }));
  assert.equal(sword.item.dmg, 77);
  apply(doc({ volcano: 300 }));
  const was = sword.item.dmg;
  apply(doc({ volcano: 300 }, { defaults: { monsters: { volcanum: { level: 250 } } } }));
  assert.equal(sword.item.dmg, was);
});

test('World 1 counts a hunter\'s hits with the moved weapon', async () => {
  const persist = createMemoryPersistence();
  persist.loadStatOverrides = async () => ({ version: 3, data: doc({ volcano: 150 }) });
  const sword = GEAR.find((g) => g.monster === 'volcanum' && g.type === 'weapon');
  const want = scaleGear(sword, 150).dmg;
  await new World({ persist }).syncStatOverrides();
  assert.equal(sword.item.dmg, want);
});

test('the dashboard\'s gear preview is what the game will have', () => {
  const inst = instanceById('sunlesscourt');
  const rows = instanceGearRows(inst, 90, {});
  apply(doc({ sunlesscourt: 90 }));
  for (const r of rows.filter((x) => !x.id.startsWith('set:'))) {
    const g = gearById(r.id);
    if (g.type === 'weapon') assert.equal(r.power, `${g.item.dmg} damage`);
    else assert.equal(r.power, g.def == null ? '' : `${g.def} defense`);
  }
  assert.equal(rows.length, GEAR.filter((g) => gearInstance(g) === inst).length + SETS.filter((s) => inst.own.includes(s.monster)).length);
});

test('the saved level is the one level: Balance, Content and the Group Finder all use it', () => {
  const d = sanitizeStatOverrides(doc({ sunlesscourt: 90, hellthrone: 100, darksycle: 250 }));
  const view = instanceView(d);
  assert.deepEqual([view.monsters.get('darkprince').level, view.monsters.get('darksycledragon').level], [90, 250]);
  assert.equal(view.monsters.get('volcanum'), undefined, 'an instance never set leaves the Balance level to be edited');
  assert.ok(!view.sheet.monsters.darksycledragon.lines.some((l) => /from level [1-9] to/.test(l)), 'compared with creatures near its saved level');
  assert.equal(gearInstance(gearById('vaelsaber')).id, 'sunlesscourt');
  assert.equal(gearById('vaelsaber').item.dmg, 47, 'the built-in numbers are back');
  assert.equal(view.gear.get('vaelsaber').base.dmg, scaleGear(gearById('vaelsaber'), 90).dmg);
  const entry = savedCatalog(d).items.find((e) => e.cat === 'instances' && e.id === 'sunlesscourt');
  assert.equal(entry.level, 90);
  assert.ok(!JSON.stringify([entry.facts, entry.note, entry.desc]).includes('160'));
  apply(d);
  const list = ladder(99);
  assert.deepEqual(list.map((i) => i.level), [...list.map((i) => i.level)].sort((a, b) => a - b));
  assert.equal(list.find((i) => i.id === 'sunlesscourt').level, 90);
  // As each gate's sign says: the saved level up to a hunter's highest, else the gate's own.
  assert.deepEqual([finderLevel('hellthrone'), finderLevel('darksycle'), finderLevel('sobekar')], [99, 99, 40]);
});

test('the Instances page has no second level to show', async () => {
  const { readFile } = await import('node:fs/promises');
  const page = await readFile(new URL('../src/admin/instances.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /its own is|Back to level/);
});
