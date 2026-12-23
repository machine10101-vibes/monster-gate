import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { STATS, activityPlace, createMonsters, retuneMonster, spawnCustom } from '../server/content.js';
import { World } from '../server/world.js';
import { createMemoryPersistence } from '../server/store.js';
import { applyStatOverrides, clearStatOverrides } from '../src/data/statOverrides.js';
import { INSTANCES, bestiaryTuning, instanceAt, instanceById, instanceHint, instanceLevel } from '../src/data/instances.js';
import { monsterView } from '../server/protocol.js';
import { instanceRosters, previewRow } from '../src/admin/instances.js';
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
    assert.ok(now.blowMul < 1 && now.blowMul > 0.5);
  });
  assert.equal(moved, 16);
  assert.ok(before.some((m) => m.type === 'lavabudgedragon' && instanceAt(m.x, m.z)?.id === 'deeps'), 'the Durnhal Deeps have the same dragons, and kept them');
  assert.equal(instanceLevel(instanceById('volcano')), 150);
  apply({});
  assert.deepEqual(createMonsters().map(numbers), before.map(numbers), 'and back to the built-in numbers');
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
  let row = { version: 1, data: {} };
  const persist = createMemoryPersistence();
  persist.loadStatOverrides = async () => row;
  const world = new World({ persist });
  await world.syncStatOverrides();
  const boss = world.monsters.find((m) => m.type === 'darkprince');
  const other = world.monsters.find((m) => m.type === 'pirateking');
  const hit = (m) => {
    const p = { id: 'p', ws: { readyState: 3 }, hp: 1e6, maxHp: 1e6, x: m.x, y: m.y, z: m.z, zone: 'cave', armor: {}, equipped: null };
    const hp = p.hp;
    world.hurtByMonster(m, p, 10, 1e9);
    return hp - p.hp;
  };
  const was = { blow: hit(boss), other: hit(other), hp: boss.maxHp };
  world.dirtyMonsters.clear();
  row = { version: 2, data: doc({ sunlesscourt: 320 }) };
  assert.equal(await world.syncStatOverrides(), true);
  assert.equal(boss.level, 320);
  assert.ok(world.dirtyMonsters.has(boss.id) && !world.dirtyMonsters.has(other.id), 'only the monsters that changed are sent');
  assert.ok(Math.abs(boss.maxHp / was.hp - 2 ** 0.75) < 0.01);
  assert.ok(Math.abs(hit(boss) / was.blow - 2 ** 0.3) < 0.02, `${was.blow} to ${hit(boss)}`);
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
  assert.equal(instanceHint(sign, cove), 'Blacktide Cove. For hunters of level 25 and up.');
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
    const { now } = previewRow(m.type, 220, 110, layer);
    assert.equal(now.level, m.level, m.type);
    assert.equal(now.hp, m.maxHp, m.type);
  }
});
