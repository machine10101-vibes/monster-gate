import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { VOLCANO_DEN as V, inVolcanoDen } from '../src/data/volcanoDen.js';
import { DEN_LANDINGS, isPortalLanding } from '../src/data/portals.js';
import { FALENSTINE_LANDINGS } from '../src/data/falenstine.js';
import { planVolcanoDen } from '../src/world/volcanoDen.js';
import { throughGate } from '../src/world/cave.js';
import { DARKSYCLE_DEN } from '../src/data/darksycleDen.js';
import { VOLCANIC_SPECS } from '../src/world/volcanic.js';
import { CAVE_OUTSIDE } from '../src/world/southford.js';
import { MONSTERS, DROPS, MATERIALS, dropsOf } from '../src/data/catalog.js';
import { monsterLevel, monsterHp } from '../src/data/combatStats.js';
import { MONSTER_STATS } from '../src/entities/monsters.js';
import { serverAnimState } from '../src/entities/serverAnim.js';
import { STATS, STARTER_TX, STARTER_TZ, TILE_SIZE, createMonsters, zoneAt } from '../server/content.js';
import { applyMove } from '../server/limits.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planVolcanoDen();
const cell = (x, z) => (Math.floor(z - V.oz)) * V.w + Math.floor(x - V.ox);
const walkable = (x, z) => inVolcanoDen(x, z) && plan.open[cell(x, z)] === 1 && plan.lava[cell(x, z)] === 0;

test('a hunter can walk from the entry gate, down the long cave, to Volcanum', () => {
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const goal = [Math.floor(V.nest.x - V.ox), Math.floor(V.nest.z - V.oz)];
  const seen = new Map([[start.join(), 0]]);
  const queue = [start];
  while (queue.length) {
    const [x, z] = queue.shift();
    const d = seen.get(`${x},${z}`);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || seen.has(`${nx},${nz}`)) continue;
      const i = nz * V.w + nx;
      if (!plan.open[i] || plan.lava[i]) continue;
      seen.set(`${nx},${nz}`, d + 1);
      queue.push([nx, nz]);
    }
  }
  const length = seen.get(goal.join());
  assert.ok(length != null, 'Volcanum is reachable on foot');
  assert.ok(length >= 100, `the cave is lengthy (${length} steps)`);
});

test('the lava lake fills the middle of the chamber and Volcanum stands on the far side from the entry', () => {
  assert.equal(walkable(V.lake.x, V.lake.z), false, 'the lake is lava');
  assert.ok(plan.lava[cell(V.lake.x, V.lake.z)] === 1);
  assert.ok(V.nest.z < V.lake.z - V.lake.r, 'the nest is beyond the lake');
  assert.ok(V.spawn.z > V.chamber.z + V.chamber.r + 40, 'the entry is a long way from the chamber');
  assert.equal(walkable(V.nest.x, V.nest.z), true);
  assert.ok(V.spouts.length >= 3, 'the lake throws fire up toward the mouth');
});

test('every monster post stands on open ground, away from lava', () => {
  for (const [x, z] of V.dragons) assert.ok(walkable(x, z), `dragon post ${x},${z}`);
  assert.equal(V.dragons.length, 15);
  const ls = V.dragons.filter(([, z]) => z > V.oz + V.d / 2);
  assert.ok(ls.length >= 3, 'the guards line the cave, not just the chamber');
});

test('the gate geometry: leaving lands in front of the overworld gate on Cinderfall', () => {
  const spec = VOLCANIC_SPECS.cinderfall;
  const x0 = (2 - STARTER_TX) * TILE_SIZE;
  const z0 = (1 - STARTER_TZ) * TILE_SIZE;
  const L = { x: x0 + spec.lair.cx + 0.5, z: z0 + spec.lair.cz + 0.5 };
  let toward = { x: 0, z: 1 };
  let best = Infinity;
  for (const [rx, rz] of spec.roads[0]) {
    const d = Math.hypot(rx - spec.lair.cx, rz - spec.lair.cz);
    if (d < best && d > 1) { best = d; toward = { x: (rx - spec.lair.cx) / d, z: (rz - spec.lair.cz) / d }; }
  }
  // The same formula the world builder uses in placeRuneGates.
  assert.ok(Math.abs(V.outer.gate.x - (L.x + toward.x * 9)) < 0.01);
  assert.ok(Math.abs(V.outer.gate.z - (L.z + toward.z * 9)) < 0.01);
  assert.ok(Math.abs(V.outer.gate.yaw - Math.atan2(toward.x, toward.z)) < 0.001);
  assert.ok(Math.hypot(V.outer.landing.x - V.outer.gate.x, V.outer.landing.z - V.outer.gate.z) < 4, 'the landing is just in front of the gate');
  assert.match(src('../src/world/world.js'), /placeRuneGate\(this, \{ name: 'volcanum-gate', x: L\.x \+ t\.x \* 9, z: L\.z \+ t\.z \* 9, yaw: Math\.atan2\(t\.x, t\.z\) \}\)/);
});

test('walking through a gate opening enters; the sides, the front and far behind do not', () => {
  const gate = { x: 100, z: 50, yaw: 0.6 };
  const f = { x: Math.sin(gate.yaw), z: Math.cos(gate.yaw) };
  const l = { x: Math.cos(gate.yaw), z: -Math.sin(gate.yaw) };
  const at = (along, across) => ({ x: gate.x + f.x * along + l.x * across, z: gate.z + f.z * along + l.z * across });
  assert.equal(throughGate(gate, at(-0.5, 0)), true, 'just through the opening');
  assert.equal(throughGate(gate, at(-0.5, 1.8)), true);
  assert.equal(throughGate(gate, at(3, 0)), false, 'still in front of the gate');
  assert.equal(throughGate(gate, at(-0.5, 3.5)), false, 'beside a pillar');
  assert.equal(throughGate(gate, at(-4, 0)), false, 'far behind it');
});

test('World 1 accepts the jump through a den gate, in and out, and nothing else far away', () => {
  assert.deepEqual(DEN_LANDINGS.map((d) => d.id), ['darksycle-in', 'darksycle-out', 'volcano-in', 'volcano-out', 'ice-in', 'ice-out', 'budge-in', 'budge-out', 'varkarn-in', 'varkarn-out', 'morrowgaunt-in', 'morrowgaunt-out', 'belfry-in', 'belfry-out', 'velthra-in', 'velthra-out', 'skyrend-in', 'skyrend-out', 'quagmaw-in', 'quagmaw-out', 'sheaf-in', 'sheaf-out', 'basin-in', 'basin-out', 'cove-in', 'cove-out', 'court-in', 'court-out', 'dawnthrone-in', 'dawnthrone-out', 'hellthrone-in', 'hellthrone-out', 'tide-in', 'tide-out', 'ship-out', ...FALENSTINE_LANDINGS.map((d) => d.id), 'gidra-in', 'gidra-out', 'deeps-in', 'deeps-out', 'sewers-in', 'sewers-out', 'deepmine-in', 'deepmine-out', 'blackdelve-in', 'blackdelve-out', 'titanfold-in', 'titanfold-out', 'emberdeep-in', 'emberdeep-out', 'hellmaw-in', 'hellmaw-out', 'riddletomb-in', 'riddletomb-out', 'orrery-in', 'orrery-out', 'sangrave-in', 'sangrave-out', 'hollowmere-in', 'hollowmere-out', 'loomdeep-in', 'loomdeep-out', 'rimewake-in', 'rimewake-out', 'drycistern-in', 'drycistern-out', 'undercap-in', 'undercap-out', 'squibworks-in', 'squibworks-out', 'carnival-in', 'carnival-out', 'storybook-in', 'storybook-out', 'prismvault-in', 'prismvault-out', 'jadecourt-in', 'jadecourt-out', 'bonechoir-in', 'bonechoir-out']);
  assert.deepEqual(DEN_LANDINGS[1], { id: 'darksycle-out', x: CAVE_OUTSIDE.x, z: CAVE_OUTSIDE.z }, 'matches Southford');
  // The den's layout lives in src/data/darksycleDen.js, shared with the server.
  assert.match(src('../src/world/darksycleDen.js'), /const OX = V\.ox;\s*const OZ = V\.oz;/);
  assert.deepEqual([DARKSYCLE_DEN.ox, DARKSYCLE_DEN.oz], [800, 800]);
  assert.match(src('../src/world/denCards.js'), /spawn: \{ x: D\.ox \+ D\.spawn\.x, z: D\.oz \+ D\.spawn\.z \}/);
  assert.deepEqual([DEN_LANDINGS[0].x, DEN_LANDINGS[0].z], [848, 962]);
  const now = 5000;
  for (const d of DEN_LANDINGS) {
    assert.equal(isPortalLanding(d.x, d.z), true);
    const r = applyMove({ x: 60, y: 3, z: 60, movedAt: now - 1000 }, { x: d.x, y: 2, z: d.z, yaw: 0 }, now);
    assert.equal(r.teleport, false, `${d.id} is accepted`);
  }
  const bad = applyMove({ x: 60, y: 3, z: 60, movedAt: now - 1000 }, { x: 1100, y: 2, z: 900, yaw: 0 }, now);
  assert.equal(bad.teleport, true, 'a random far jump is still refused');
});

test('the server runs the den: zone, Volcanum and fifteen Lava Budge Dragons', () => {
  assert.equal(zoneAt(V.spawn.x, V.spawn.z, 'over'), 'cave');
  assert.equal(zoneAt(V.nest.x, V.nest.z, 'over'), 'cave');
  const list = createMonsters();
  // The Durnhal Deeps (Casindora) keep Lava Budge Dragons of their own; count the Volcano Den's.
  const lava = list.filter((m) => m.type === 'lavabudgedragon' && /^lavabudge_\d+$/.test(m.id));
  assert.equal(lava.length, 15);
  const volcanum = list.filter((m) => m.type === 'volcanum');
  assert.equal(volcanum.length, 1);
  for (const m of [...lava, ...volcanum]) {
    assert.equal(m.zone, 'cave');
    assert.ok(inVolcanoDen(m.x, m.z), `${m.id} is inside the den`);
    assert.equal(m.maxHp, monsterHp(STATS[m.type].hp));
  }
  assert.equal(serverAnimState('lavabudgedragon', 'attack'), 'bite');
  assert.equal(serverAnimState('volcanum', 'attack'), 'windup');
});

test('the Lava Budge Dragon is a level 150 guard with parts from the volcano', () => {
  const cat = MONSTERS.find((m) => m.id === 'lavabudgedragon');
  assert.equal(cat.level, 150);
  assert.equal(monsterLevel('lavabudgedragon'), 150);
  assert.ok(cat.level > monsterLevel('sandworm') && cat.level < monsterLevel('volcanum'), 'between the Sand Worm and Volcanum');
  assert.equal(STATS.lavabudgedragon.level, 150);
  assert.equal(STATS.lavabudgedragon.hp, MONSTER_STATS.lavabudgedragon.hp, 'World 1 uses the solo health');
  assert.equal(STATS.volcanum.hp, MONSTER_STATS.volcanum.hp);
  for (const d of DROPS.lavabudgedragon) assert.ok(MATERIALS[d.id], d.id);
  assert.ok(dropsOf('lavabudgedragon').some((d) => d.id === 'bones'));
  // Lesser than Volcanum's own chances.
  for (const d of DROPS.lavabudgedragon) assert.ok(d.chance <= DROPS.volcanum.find((v) => v.id === d.id).chance);
});

test('Volcanum is stocked by the den, not on the overworld, and the gate takes the hunter in', () => {
  const mon = src('../src/entities/monsters.js');
  assert.match(mon, /fillVolcanum\(\) \{\}/);
  assert.doesNotMatch(mon, /this\.spawn\('volcanum', w\.volcanumLair/);
  const cave = src('../src/world/cave.js');
  assert.match(cave, /if \(throughGate\(v\.outerGate, P\)\) \{\s*goThrough\(game, v\);/);
  const volc = src('../src/world/volcanoDen.js');
  assert.match(volc, /\{ type: 'volcanum', x: V\.nest\.x, z: V\.nest\.z, delay: 120 \}/);
  assert.match(volc, /\.\.\.V\.dragons\.map\(\(\[x, z\]\) => \(\{ type: 'lavabudgedragon'/);
  assert.match(src('../src/world/world.js'), /this\.volcano = onEntry\(this, DEN_CARDS\.volcano, buildVolcanoDen\);/);
});
