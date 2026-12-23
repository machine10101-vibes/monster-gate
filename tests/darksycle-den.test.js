import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { buildDarksycleDen } from '../src/world/darksycleDen.js';
import {
  DARKSYCLE_DEN as V, DARKSYCLE_NEST, DARKSYCLE_SPAWN, darksycleFloorAt, darksycleGuardPosts, darksycleWayDist, inDarksycleDen, planDarksycleDen,
} from '../src/data/darksycleDen.js';
import { DEN_LANDINGS } from '../src/data/portals.js';
import { VOLCANO_DEN } from '../src/data/volcanoDen.js';
import { AOI_RADIUS } from '../server/protocol.js';
import { STATS, createMonsters, spawnPoseFromRow, zoneAt } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const HUNTER = 0.35;
/** How far off a monster notices a hunter: the longer of the client's range and World 1's. */
const notices = (type) => Math.max(Number(src('../src/entities/monsters.js').match(new RegExp(`^  ${type}: \\{.*?aggro: (\\d+)`, 'm'))[1]), STATS[type].aggro || 12);

/** Just enough world for the den to be dug in a test: it keeps every collider the den sets out. */
function digDen() {
  const mat = new THREE.MeshBasicMaterial();
  const colliders = [];
  const world = {
    group: new THREE.Group(),
    mats: { terrain: mat, glow: mat, window: mat, solid: mat },
    models: { torchPurple: [], crystals: [[], [], []], rocks: [[], [], [], []], chest: [] },
    circle(x, z, r) { colliders.push({ x, z, r }); },
  };
  return { den: buildDarksycleDen(world), colliders };
}
const { den, colliders } = digDen();

/** Steps on foot from the arrival to every half metre of floor a hunter can stand on, colliders and all: "x,z" (half metres) to metres walked. */
function walkAll() {
  const key = (x, z) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
  const near = new Map();
  for (const c of colliders) {
    for (let x = Math.floor(c.x - c.r - 1); x <= c.x + c.r + 1; x++) for (let z = Math.floor(c.z - c.r - 1); z <= c.z + c.r + 1; z++) {
      const k = `${x},${z}`;
      if (!near.has(k)) near.set(k, []);
      near.get(k).push(c);
    }
  }
  const free = (x, z) => den.walkable(x, z) && !(near.get(`${Math.floor(x)},${Math.floor(z)}`) || []).some((c) => Math.hypot(x - c.x, z - c.z) < c.r + HUNTER);
  const steps = new Map([[key(den.spawn.x, den.spawn.z), 0]]);
  // Metre by half metre, nearest first (diagonals cost their length).
  const ring = [[den.spawn.x, den.spawn.z, 0]];
  while (ring.length) {
    ring.sort((a, b) => b[2] - a[2]);
    const batch = ring.splice(Math.max(0, ring.length - 64));
    for (const [x, z, d] of batch) {
      if (steps.get(key(x, z)) < d) continue;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const nx = x + dx * 0.5;
        const nz = z + dz * 0.5;
        const nd = d + Math.hypot(dx, dz) * 0.5;
        const k = key(nx, nz);
        if ((steps.get(k) ?? Infinity) <= nd + 1e-6 || !free(nx, nz) || Math.abs(den.heightAt(nx, nz) - den.heightAt(x, z)) > 1.05) continue;
        steps.set(k, nd);
        ring.push([nx, nz, nd]);
      }
    }
  }
  return { at: (x, z) => steps.get(key(x, z)), free };
}
const walk = walkAll();

test('nothing in the den notices a hunter who has only just arrived', () => {
  const brood = createMonsters().filter((m) => inDarksycleDen(m.homeX ?? m.x, m.homeZ ?? m.z));
  assert.deepEqual(brood.map((m) => m.type).sort(), ['darksycledragon', 'voidslime', 'voidslime', 'wraith', 'wraith', 'wraith']);
  for (const m of brood) {
    const d = Math.hypot(m.x - DARKSYCLE_SPAWN.x, m.z - DARKSYCLE_SPAWN.z);
    const sees = notices(m.type);
    assert.ok(d > sees + 25, `${m.id} stands ${d.toFixed(0)} m from the arrival and notices at ${sees} m`);
  }
  // Nor anywhere in the arrival chamber or before the first bend.
  for (const [lx, lz] of V.path.slice(0, 3)) {
    for (const m of brood) assert.ok(Math.hypot(m.x - V.ox - lx, m.z - V.oz - lz) > notices(m.type) + 4, `${m.id} does not notice a hunter at ${lx},${lz}`);
  }
  const dragon = brood.find((m) => m.type === 'darksycledragon');
  assert.ok(Math.hypot(dragon.x - DARKSYCLE_SPAWN.x, dragon.z - DARKSYCLE_SPAWN.z) > 120, 'the dragon is the whole cave away');
});

test('the way to the lair is long and winding, open from end to end, and it is the only way', () => {
  const line = Math.hypot(DARKSYCLE_NEST.x - den.spawn.x, DARKSYCLE_NEST.z - den.spawn.z);
  const nest = walk.at(DARKSYCLE_NEST.x, DARKSYCLE_NEST.z + 4);
  assert.ok(nest > 170, `${nest?.toFixed(0)} m on foot to the nest`);
  assert.ok(nest > line * 1.25, `${nest.toFixed(0)} m on foot against ${line.toFixed(0)} m in a straight line`);
  // It doubles back on itself: east, west, east and west again.
  let turns = 0;
  let last = 0;
  for (let k = 0; k < V.path.length - 1; k++) {
    const dx = Math.sign(V.path[k + 1][0] - V.path[k][0]);
    if (dx && last && dx !== last) turns += 1;
    if (dx) last = dx;
  }
  assert.ok(turns >= 3, `${turns} turns`);
  // No short cut between two stretches of it: the first hollow, the second, the third and the lair are met in that order.
  const at = V.hollows.map((h) => walk.at(V.ox + Math.round(h.x), V.oz + Math.round(h.z)));
  assert.ok(at[0] < at[1] && at[1] < at[2] && at[2] < nest, `hollows met at ${at.map((d) => d?.toFixed(0))}, nest at ${nest.toFixed(0)}`);
  assert.ok(at[1] - at[0] > 55 && at[2] - at[1] > 45, 'and well apart');
});

test('the walking line stays clear: no crystal, blade or bone stands within two metres of it before the lair', () => {
  for (const c of colliders) {
    const lx = c.x - V.ox;
    const lz = c.z - V.oz;
    if (lz > 165 || Math.hypot(lx - V.lair.x, lz - V.lair.z) < V.lair.r) continue;
    const gap = darksycleWayDist(lx, lz) - c.r;
    assert.ok(gap > 1.9, `the one at ${lx.toFixed(1)},${lz.toFixed(1)} leaves ${gap.toFixed(1)} m`);
  }
});

test('every guard stands on open floor a hunter can reach, clear of the props, and in the hollows and not in the lair', () => {
  for (const [type, x, z] of darksycleGuardPosts()) {
    assert.equal(darksycleFloorAt(x, z), V.floor, `${type} is on the floor`);
    assert.ok(Math.min(...colliders.map((c) => Math.hypot(c.x - x, c.z - z) - c.r)) > 1, `${type} has room to move`);
    assert.ok(walk.at(Math.round(x * 2) / 2, Math.round(z * 2) / 2) > 0, `${type} can be walked to`);
    assert.ok(V.hollows.some((h) => Math.hypot(x - V.ox - h.x, z - V.oz - h.z) < h.r), `${type} waits in a hollow`);
    assert.ok(Math.hypot(x - DARKSYCLE_NEST.x, z - DARKSYCLE_NEST.z) > notices('darksycledragon') + 20, `${type} can be fought without waking the dragon`);
  }
  for (const h of V.hollows) assert.ok(V.guards.some(([, x, z]) => Math.hypot(x - h.x, z - h.z) < h.r), `${h.name} has its guard`);
});

test('the floor a hunter walks and the one the World 1 server keeps its monsters to are the same', () => {
  const { open } = planDarksycleDen();
  for (let z = 0; z < V.d; z++) {
    for (let x = 0; x < V.w; x++) {
      const wx = V.ox + x + 0.5;
      const wz = V.oz + z + 0.5;
      const y = darksycleFloorAt(wx, wz);
      assert.equal(den.walkable(wx, wz), y !== null, `${x},${z}`);
      assert.equal(open[z * V.w + x] === 1, y !== null);
      if (y !== null) assert.ok(Math.abs(den.heightAt(wx, wz) - y) < 0.2, `${x},${z}: ${den.heightAt(wx, wz)} against ${y}`);
      else assert.ok(den.heightAt(wx, wz) > V.floor + 2 || V.columns.some(([px, pz, r]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < r), `rock stands at ${x},${z}`);
    }
  }
  // Rock all round, but for the way out behind the gate.
  for (let z = 0; z < V.d; z++) assert.ok(!open[z * V.w] && !open[z * V.w + V.w - 1]);
  for (let x = 0; x < V.w; x++) assert.ok(!open[x]);
});

test('a hunter arrives before the gate looking up the cave, and World 1 lands them on the same spot', () => {
  assert.deepEqual(den.spawn, DARKSYCLE_SPAWN);
  const landing = DEN_LANDINGS.find((d) => d.id === 'darksycle-in');
  assert.deepEqual([landing.x, landing.z], [DARKSYCLE_SPAWN.x, DARKSYCLE_SPAWN.z]);
  assert.ok(den.exitZ > den.spawn.z + 4, 'the gate is behind them, not underfoot');
  assert.equal(den.northward, true);
  assert.match(src('../src/world/cave.js'), /targetYaw = den\.outerGate \|\| den\.northward \? 0 : Math\.PI;/);
});

test('a hunter saved where the den\'s rock now stands comes back at its gate, and one saved on its floor stays put', () => {
  // (820, 824) was the old single room's arrival; the new cave is solid there.
  const row = (x, z) => ({ name: 'Ann', x, y: 2, z, state: { hunter: { x, y: 2, z, realm: 'cave' } } });
  assert.equal(darksycleFloorAt(820, 824), null);
  const moved = spawnPoseFromRow(row(820, 824));
  assert.deepEqual([moved.x, moved.y, moved.z, moved.zone], [DARKSYCLE_SPAWN.x, V.floor, DARKSYCLE_SPAWN.z, 'cave']);
  const [, gx, gz] = darksycleGuardPosts()[0];
  const kept = spawnPoseFromRow(row(gx, gz));
  assert.deepEqual([kept.x, kept.z], [gx, gz]);
  const home = spawnPoseFromRow({ name: 'Ann', x: 72, y: 3.2, z: 72.5, state: {} });
  assert.deepEqual([home.x, home.z], [72, 72.5], 'nobody outside the den is moved');
});

test('the den keeps to its own ground: World 1 calls all of it a cave, and nobody in the next den can be seen from it', () => {
  for (const [lx, lz] of V.path) assert.equal(zoneAt(V.ox + lx, V.oz + lz), 'cave');
  assert.ok(VOLCANO_DEN.ox - (V.ox + V.w) > AOI_RADIUS, 'the Volcano Den is out of range');
});

test('the lights, the arches and the moon run on World 1\'s clock and fixed seeds, so every screen shows the same den', () => {
  for (const f of ['../src/world/darksycleDen.js', '../src/world/darksycleProps.js', '../src/data/darksycleDen.js']) {
    assert.doesNotMatch(src(f), /Math\.random|performance\.now|Date\.now/, f);
  }
  assert.match(src('../src/world/darksycleDen.js'), /made\.time\.value = worldSeconds\(\)/);
  const again = digDen();
  assert.deepEqual(again.colliders, colliders);
  assert.deepEqual(again.den.lights, den.lights);
});

test('the models are dug once, when a hunter first goes in, and stay within a sensible weight', () => {
  const { den: fresh } = digDen();
  const count = () => {
    let tris = 0;
    let meshes = 0;
    fresh.group.traverse((o) => {
      if (!o.isMesh) return;
      meshes += 1;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    });
    return { tris, meshes };
  };
  assert.ok(count().tris < 60_000, 'only the gate stands before anyone goes in');
  fresh.prepare();
  const first = count();
  assert.ok(first.tris < 1_100_000, `${Math.round(first.tris / 1000)}k triangles in the whole den`);
  assert.ok(first.meshes < 330, `${first.meshes} meshes`);
  fresh.prepare();
  assert.deepEqual(count(), first, 'a second visit builds nothing');
});
