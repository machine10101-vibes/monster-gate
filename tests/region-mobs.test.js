import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { REGIONS, landsNear, nextRegionType, REGION_MIN_FROM_PLAYER, REGION_NPC_CLEAR } from '../src/entities/regionMobs.js';
import { Spawner, MONSTER_STATS } from '../src/entities/monsters.js';
import { NORTH_FOREST_KINDS } from '../src/world/northForest.js';
import { JUNGLE_KINDS } from '../src/world/jungle.js';
import { ZONE } from '../src/world/terrain.js';

const ringSrc = readFileSync(new URL('../src/world/ring.js', import.meta.url), 'utf8');
const monSrc = readFileSync(new URL('../src/entities/monsters.js', import.meta.url), 'utf8');

test('every region covers real built lands, no land twice, and only existing monsters', () => {
  const order = ringSrc.match(/const order = \[([^\]]*)\]/)[1];
  const seen = new Set();
  for (const r of REGIONS) {
    for (const k of r.kinds) {
      assert.ok(order.includes(`'${k}'`), `${k} is a generated land`);
      assert.ok(!seen.has(k), `${k} in one region only`);
      assert.ok(!NORTH_FOREST_KINDS.includes(k) && !JUNGLE_KINDS.includes(k), `${k} already has its own spawner`);
      seen.add(k);
    }
    for (const [type, n] of Object.entries(r.mobs)) {
      assert.ok(MONSTER_STATS[type], `${type} exists`);
      assert.ok(n >= 1 && n <= 6, `${r.id} ${type} quota ${n}`);
    }
  }
});

test('regional monsters do not count against the older spawners', () => {
  assert.match(monSrc, /const alive = g\.monsters\.filter\(\(m\) => !m\.dead && !m\.region &&/);
  assert.match(monSrc, /const drakes = g\.monsters\.filter\(\(m\) => !m\.dead && !m\.region && m\.type === 'budgedragon'\)/);
  assert.match(monSrc, /!m\.dead && !m\.region && m\.type === 'snowyeti'\)\.length;\n\s*if \(n >= 4\) return;/);
  assert.match(monSrc, /Object\.entries\(JUNGLE_QUOTA\)\) \{\n\s*const n = g\.monsters\.filter\(\(m\) => !m\.dead && !m\.region && m\.type === type\)/);
  const region = REGIONS[0];
  const mon = [{ type: 'boar', region: undefined, dead: false }];
  assert.equal(nextRegionType(region, mon), 'boar', 'an Oakhollow boar is not one of the region\'s');
});

function regionGame(P, npcs = []) {
  const lands = [
    { kind: 'harefield', x0: -144, z0: -144 }, { kind: 'northleas', x0: 0, z0: -144 }, { kind: 'seawind', x0: 576, z0: 0 },
    { kind: 'fernreach', x0: 0, z0: -288 }, { kind: 'snowfall', x0: 288, z0: -144 },
  ];
  const game = {
    world: { lands, realm: 'over', playable: () => true, heightAt: () => 3, zoneAt: () => ZONE.FIELD, isWater: () => false, free: () => true },
    monsters: [], player: { pos: P }, ambient: { npcs },
  };
  const s = new Spawner(game);
  s.spawn = (type, x, z) => { const m = { type, x, z, dead: false }; game.monsters.push(m); return m; };
  return { game, s, lands };
}

test('regions fill only near the hunter, up to quota, out of sight and away from villagers', () => {
  const P = { x: -60, z: -80 }; // inside Harefield
  const npc = { x: -100, z: -100 };
  const { game, s, lands } = regionGame(P, [npc]);
  for (let i = 0; i < 200; i++) s.fillRegions();
  const meadows = REGIONS.find((r) => r.id === 'meadows');
  for (const [type, n] of Object.entries(meadows.mobs)) assert.equal(game.monsters.filter((m) => m.type === type && m.region === 'meadows').length, n, type);
  const near = landsNear(lands, meadows, P);
  assert.deepEqual(near.map((l) => l.kind).sort(), ['harefield', 'northleas']);
  for (const m of game.monsters.filter((x) => x.region === 'meadows')) {
    assert.ok(near.some((l) => m.x >= l.x0 && m.x < l.x0 + 144 && m.z >= l.z0 && m.z < l.z0 + 144), 'in a near land, not far Seawind');
    assert.ok(Math.hypot(m.x - P.x, m.z - P.z) >= REGION_MIN_FROM_PLAYER);
    assert.ok(Math.hypot(m.x - npc.x, m.z - npc.z) >= REGION_NPC_CLEAR);
  }
  // Fernreach (north of Northleas) is within reach too; Snowfall is not.
  assert.equal(game.monsters.filter((m) => m.region === 'arctic').length, 0);
  // A death is replaced.
  game.monsters.find((m) => m.type === 'boar').dead = true;
  for (let i = 0; i < 4; i++) s.fillRegions();
  assert.equal(game.monsters.filter((m) => !m.dead && m.type === 'boar' && m.region === 'meadows').length, 4);
});

test('moving on: monsters left far behind are cleared without loot, and the new area fills', () => {
  const P = { x: -60, z: -80 };
  const { game, s } = regionGame(P);
  for (let i = 0; i < 200; i++) s.fillRegions();
  const before = game.monsters.filter((m) => m.region === 'meadows');
  for (const m of before) m.state = 'wander';
  P.x = 576 + 72; P.z = 72; // over to Seawind
  for (let i = 0; i < 200; i++) s.fillRegions();
  assert.ok(before.every((m) => m.remove && !m.dead), 'left-behind meadow monsters cleared, not killed');
  const sea = game.monsters.filter((m) => m.region === 'meadows' && !m.remove);
  assert.equal(sea.length, 9, 'Seawind fills its own quota');
  assert.ok(sea.every((m) => m.x >= 576 && m.x < 720));
});

test('a monster still chasing is not cleared', () => {
  const P = { x: -60, z: -80 };
  const { game, s } = regionGame(P);
  for (let i = 0; i < 200; i++) s.fillRegions();
  const m = game.monsters[0];
  m.state = 'chase';
  P.x = 2000;
  s.fillRegions();
  assert.equal(!!m.remove, false);
});

test('a monster near a party friend is not cleared', () => {
  const P = { x: -60, z: -80 };
  const { game, s } = regionGame(P);
  for (let i = 0; i < 200; i++) s.fillRegions();
  const m = game.monsters[0];
  m.state = 'wander';
  game.remotes = new Map([['f', { x: m.x + 5, z: m.z }]]);
  P.x = 2000;
  s.fillRegions();
  assert.equal(!!m.remove, false);
});

test('nothing spawns while the hunter is away, or underground', () => {
  const far = regionGame({ x: 2000, z: 2000 });
  for (let i = 0; i < 50; i++) far.s.fillRegions();
  assert.equal(far.game.monsters.length, 0);
  const cave = regionGame({ x: -60, z: -80 });
  cave.game.world.realm = 'cave';
  for (let i = 0; i < 50; i++) cave.s.fillRegions();
  assert.equal(cave.game.monsters.length, 0);
});
