import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TIDE_DEN as V, inTideDen, onTideGround, inGrandiosePool, inTideWater } from '../src/data/tideDen.js';
import { inBudgeNest } from '../src/data/budgeNest.js';
import { inIceDen } from '../src/data/iceDen.js';
import { inVolcanoDen } from '../src/data/volcanoDen.js';
import { planTideDen } from '../src/world/tideDen.js';
import { TIDE_FALLS, inFallsLake, lakeNorm, riverDistLocal, LAGOON_ORIGIN } from '../src/world/tideFalls.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { GEAR_DROPS } from '../src/data/knights.js';
import { gearById, MONSTERS, DROPS, MATERIALS } from '../src/data/catalog.js';
import { STATS, createMonsters, zoneAt } from '../server/content.js';
import { W, generateTile } from '../src/world/terrain.js';
import { generateSouthford, openSouthPass } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { generateRing, openRingPasses, openValeSides } from '../src/world/ring.js';

test('the grotto has its own map, clear of every other den', () => {
  for (const [x, z] of [[V.ox, V.oz], [V.ox + V.w - 1, V.oz + V.d - 1]]) {
    assert.ok(inTideDen(x, z));
    assert.ok(!inBudgeNest(x, z) && !inIceDen(x, z) && !inVolcanoDen(x, z));
  }
  assert.equal(zoneAt(V.spawn.x, V.spawn.z), 'cave');
});

test('a hunter can walk the trail over the water from the gate to the platform', () => {
  const open = planTideDen();
  const start = [Math.floor(V.spawn.x - V.ox), Math.floor(V.spawn.z - V.oz)];
  const goal = `${Math.floor(V.platform.x - V.ox)},${Math.floor(V.platform.z - V.oz)}`;
  const seen = new Set([start.join()]);
  const q = [start];
  while (q.length) {
    const [x, z] = q.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      const k = `${nx},${nz}`;
      if (nx < 0 || nz < 0 || nx >= V.w || nz >= V.d || seen.has(k) || !open[nz * V.w + nx]) continue;
      seen.add(k);
      q.push([nx, nz]);
    }
  }
  assert.ok(seen.has(goal), 'the platform is reachable');
  assert.ok(onTideGround(V.gate.x, V.gate.z - 1), 'the exit gate stands on the trail');
});

test('water surrounds the trail and Grandiose stays in his pool', () => {
  assert.ok(inTideWater(V.spawn.x + 8, V.spawn.z - 20));
  assert.ok(inGrandiosePool(V.lair.x, V.lair.z));
  assert.ok(!inGrandiosePool(V.platform.x, V.platform.z), 'never on the platform');
  // Close enough to the platform's edge to bite a hunter standing there.
  const edgeZ = V.platform.z - V.platform.r - 0.5;
  assert.ok(inGrandiosePool(V.platform.x, edgeZ));
  assert.ok(V.biteReach > 1);
});

test('World 1 spawns Grandiose in the pool with its stats and rare drops', () => {
  const g = createMonsters().filter((m) => m.type === 'grandiose');
  assert.equal(g.length, 1);
  assert.ok(inGrandiosePool(g[0].x, g[0].z));
  assert.equal(STATS.grandiose.level, MONSTERS.find((m) => m.id === 'grandiose').level);
  for (const d of DROPS.grandiose) assert.ok(MATERIALS[d.id], d.id);
  const rare = GEAR_DROPS.grandiose;
  assert.deepEqual(rare.map((r) => r.id).sort(), ['grandiosering', 'grandiosestaff']);
  for (const r of rare) {
    assert.equal(r.chance, 0.01);
    assert.ok(gearById(r.id), r.id);
  }
  assert.ok(DEN_LANDINGS.some((d) => d.id === 'tide-in') && DEN_LANDINGS.some((d) => d.id === 'tide-out'));
});

test('a river runs from the ocean to the gorge lake on the Lagoon, and the falls drop into it', () => {
  const oak = generateTile();
  openSouthPass(oak);
  openRingPasses(oak);
  const ne = new Float32Array(W);
  for (let x = 0; x < W; x++) ne[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(ne);
  openValeSides(south);
  openSouthfordDesert(south);
  const lagoon = generateRing(oak, south).find((l) => l.kind === 'lagoon');
  assert.equal(lagoon.x0, LAGOON_ORIGIN.x);
  const H = (lx, lz) => lagoon.data.H[lz * W + lx];
  // Every step of the river from the coast to the lip is under the sea's surface.
  const P = TIDE_FALLS.river;
  for (let lz = 0; lz <= 27; lz++) {
    let wet = false;
    for (let lx = 100; lx < 130; lx++) if (riverDistLocal(lx + 0.5, lz + 0.5) < 2 && H(lx, lz) < 0) wet = true;
    assert.ok(wet, `river is open at local z ${lz}`);
  }
  assert.ok(P[0][1] <= 0, 'it starts at the ocean');
  // The lake bed is far below the river: there is a real drop.
  const k = TIDE_FALLS.lake;
  const lx = Math.floor(k.x - LAGOON_ORIGIN.x);
  const lz = Math.floor(k.z - LAGOON_ORIGIN.z);
  assert.ok(H(lx, lz) < k.surface, 'lake bed under its surface');
  assert.ok(k.surface < -1.5, 'the lake sits well below the river');
  assert.ok(inFallsLake(k.x, k.z) && !inFallsLake(TIDE_FALLS.lip.x, TIDE_FALLS.lip.z - 4));
  assert.ok(lakeNorm(TIDE_FALLS.lip.x, TIDE_FALLS.lip.z) < 1.05, 'the lip is on the lake edge');
  // The rune gate stands on dry ground south of the lake.
  const g = V.outer.gate;
  assert.ok(H(Math.floor(g.x - LAGOON_ORIGIN.x), Math.floor(g.z)) > 0.8);
});
