import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { FISH, TOOLS } from '../src/data/gathering.js';
import { WINDWARD_FISH_SPOTS as SPOTS } from '../src/data/windwardFishing.js';
import { buildFishingVillage } from '../src/world/fishingVillage.js';
import { registerWindwardSpots } from '../src/world/gatherSite.js';
import { addPierFishing } from '../src/world/jungle.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { generateRing, openRingPasses, openValeSides } from '../src/world/ring.js';
import { SOUTH_Z, generateSouthford, openSouthPass } from '../src/world/southford.js';
import { W, generateTile } from '../src/world/terrain.js';
import { STARTER } from '../src/world/tiles.js';
import { World } from '../src/world/world.js';
import { createNodes } from '../server/content.js';

/** The land as World.build shapes it, with Windward Haven stood on it (no trees or other props). */
function havenWorld() {
  const world = new World();
  const oak = generateTile(STARTER);
  openSouthPass(oak);
  openRingPasses(oak);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  world.data = oak;
  world.south = south;
  world.lands = [
    { role: 'oak', x0: 0, z0: 0, data: oak, rim: {} },
    { role: 'south', x0: 0, z0: SOUTH_Z, data: south, rim: { s: true } },
    ...generateRing(oak, south),
  ];
  world.mapRoofs = [];
  // Only the village's colliders and halls are wanted: its props are not drawn.
  world.placed = [];
  world.place = (parts, x, y, z) => world.placed.push({ x, y, z });
  world.putAt = () => {};
  const mat = new THREE.MeshBasicMaterial();
  world.mats = { solid: mat, glow: mat, window: mat };
  buildFishingVillage(world);
  return world;
}
let shared = null;
const haven = () => (shared ||= havenWorld());

const blocked = (world, x, z, r = 0.35) => {
  for (const list of world.buckets.values()) {
    for (const c of list) if (c.type === 'c' ? Math.hypot(x - c.x, z - c.z) < c.r + r : Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) return true;
  }
  return false;
};

const nodes = new Map(createNodes().map((n) => [n.id, n]));

test("Windward Haven's piers have a large variety of holes, for the lowest level and the highest", () => {
  const kinds = new Set(SPOTS.flatMap((s) => s.catches));
  assert.ok(SPOTS.length >= 18, `${SPOTS.length} holes`);
  assert.ok(kinds.size >= 11, [...kinds].join());
  assert.equal(new Set(SPOTS.map((s) => s.id)).size, SPOTS.length);
  const levels = [...kinds].map((id) => FISH[id].level).sort((a, b) => a - b);
  assert.equal(levels[0], 1);
  assert.ok(levels.at(-1) >= 45);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] - levels[i - 1] <= 8, `something new by level ${levels[i]}`);
  for (const s of SPOTS) {
    // One kind to a hole: a high level never crowds out the small fish.
    assert.equal(s.catches.length, 1);
    assert.equal(FISH[s.catches[0]].tool, s.kind);
    assert.ok(TOOLS.some((t) => t.id === (FISH[s.catches[0]].requiredTool || (s.kind === 'net' ? 'fishnet' : 'fishrod'))));
    assert.doesNotMatch(s.title, /undefined/);
  }
  // Each pier has something for a new hunter and something for an old hand.
  for (const z of [-493.5, -477.5, -461.5]) {
    const own = SPOTS.filter((s) => Math.abs(s.z - z) < 6).map((s) => FISH[s.catches[0]].level);
    assert.ok(own.length >= 6 && Math.min(...own) <= 1 && Math.max(...own) >= 34, `pier at ${z}: ${own}`);
  }
  // What only the charter gives stays worth its fare.
  for (const id of ['sea_turtle', 'giant_squid']) assert.ok(!kinds.has(id), id);
});

test('each hole lies in open water clear of the boats, and is fished from clear planks beside it', () => {
  const world = haven();
  const boats = world.placed.filter((p) => p.y < 1 && Math.abs(p.y - 0.35) < 0.01);
  assert.equal(boats.length, 5, 'three cutters and two skiffs');
  for (const s of SPOTS) {
    const bed = world.landHeight(world.landAt(s.x, s.z), s.x, s.z);
    assert.ok(s.y - bed > 0.35, `${s.id} ${s.catches}: ${(s.y - bed).toFixed(2)} m of water`);
    assert.equal(world.onDock(s.x, s.z, 1), false, `${s.id} clear of the planks`);
    for (const b of boats) assert.ok(Math.abs(b.x - s.x) > (Math.abs(b.z - s.z) > 4 ? 0 : 3.3) || Math.abs(b.z - s.z) > 3.6, `${s.id} clear of a hull`);
    assert.equal(world.heightAt(s.standX, s.standZ), s.standY, `${s.id} is fished from the deck`);
    assert.ok(!blocked(world, s.standX, s.standZ, 0.4), `${s.id} ${s.catches}: the stand is clear`);
    assert.ok(Math.hypot(s.x - s.standX, s.z - s.standZ) < 5);
    for (const o of SPOTS) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > 2.6, `${s.id} and ${o.id} apart`);
  }
});

test('the game and World 1 agree on every hole of the piers and of Pirate Shore', () => {
  const world = { fishSpots: [], fishGeo: new THREE.PlaneGeometry(1, 1), fishMats: { rod: new THREE.MeshBasicMaterial(), net: new THREE.MeshBasicMaterial() }, group: new THREE.Group() };
  registerWindwardSpots(world);
  assert.equal(world.fishSpots.length, SPOTS.length);
  const info = {};
  addPierFishing(world, -288 + 104.5, 288 + 132, info);
  assert.equal(info.spots, 10);
  for (const s of [...world.fishSpots, ...world.pendingSeaSpots]) {
    const n = nodes.get(s.serverId);
    assert.ok(n, `World 1 knows ${s.serverId}`);
    assert.ok(Math.hypot(n.x - s.x, n.z - s.z) < 0.01, s.serverId);
    // World 1 takes a catch from up to 8 away.
    assert.ok(Math.hypot(n.x - s.standX, n.z - s.standZ) < 7);
    if (s.site === 'windward') {
      assert.equal(n.zone, 'Windward Haven');
      assert.deepEqual(n.catches, s.catches);
    }
  }
});
