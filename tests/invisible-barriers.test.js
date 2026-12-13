import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { buildCave } from '../src/world/cave.js';
import { clearGateGrounds } from '../src/world/gateClearing.js';
import { generateRing, openRingPasses, openValeSides } from '../src/world/ring.js';
import { CAVE_MOUTH, CAVE_OUTSIDE, SOUTH_Z, generateSouthford, openSouthPass } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { W, generateTile } from '../src/world/terrain.js';
import { STARTER } from '../src/world/tiles.js';
import { World } from '../src/world/world.js';

/** Oakhollow, Southford and the continents around them, shaped as World.build shapes them (no props). */
function landWorld() {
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
  return world;
}

let shared = null;
const lands = () => (shared ||= landWorld());

const wet = (world, x, z) => {
  const land = world.landAt(x, z);
  return !!(land?.data?.wet && land.data.wet[(Math.floor(z) - land.z0) * W + (Math.floor(x) - land.x0)]);
};

test('no invisible wall in Oakhollow or Southford: open, dry ground under the mountain line can always be stepped onto', () => {
  const world = lands();
  const at = (x, z) => {
    const h = world.heightAt(x + 0.5, z + 0.5);
    return { h, ok: world.canStep(x + 0.5, z + 0.5, h - 0.5) };
  };
  const walls = [];
  for (const land of world.lands.filter((l) => l.role === 'oak' || l.role === 'south')) {
    for (let z = land.z0 - 1; z <= land.z0 + W; z++) {
      for (let x = land.x0 - 1; x <= land.x0 + W; x++) {
        const a = at(x, z);
        if (!a.ok || a.h <= 0.45) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const b = at(x + dx, z + dz);
          if (b.ok || b.h <= 0.45 || b.h >= 8.6 || b.h - a.h > 1) continue;
          if (wet(world, x + dx + 0.5, z + dz + 0.5)) continue;
          walls.push(`${x + dx},${z + dz} h${b.h.toFixed(1)} from ${x},${z}`);
        }
      }
    }
  }
  assert.deepEqual(walls.slice(0, 12), [], `${walls.length} closed cells beside open ground`);
});

test('a hunter walks round the bluff behind the Darksycle gate and on east out of Southford', () => {
  const world = lands();
  const hunter = { game: { world }, pos: { x: CAVE_OUTSIDE.x, y: world.heightAt(CAVE_OUTSIDE.x, CAVE_OUTSIDE.z), z: CAVE_OUTSIDE.z } };
  // North round the bluff, east past where Southford used to stop at x 130, and into the land beyond.
  const route = [[CAVE_OUTSIDE.x, CAVE_MOUTH.z - 16], [128, CAVE_MOUTH.z - 16], [128, CAVE_MOUTH.z], [152, CAVE_MOUTH.z]];
  for (const [tx, tz] of route) {
    for (let step = 0; step < 400 && Math.hypot(hunter.pos.x - tx, hunter.pos.z - tz) > 0.4; step++) {
      const a = Math.atan2(tz - hunter.pos.z, tx - hunter.pos.x);
      hunter.pos.y = world.heightAt(hunter.pos.x, hunter.pos.z);
      Player.prototype.moveBy.call(hunter, Math.cos(a) * 0.3, Math.sin(a) * 0.3);
    }
    assert.ok(Math.hypot(hunter.pos.x - tx, hunter.pos.z - tz) < 0.5, `reach ${tx},${tz} (stopped at ${hunter.pos.x.toFixed(1)},${hunter.pos.z.toFixed(1)})`);
  }
  assert.ok(hunter.pos.x > W, 'out of Southford to the east');
});

test('Oakhollow and Southford still end where they should: deep water, mountain tops and the world edge', () => {
  const world = lands();
  assert.equal(world.playable(136, 45), false, 'the mountain north-east of Oakhollow stays closed');
  assert.equal(world.playable(110, 184), false, 'the bluff behind the Darksycle gate is a hill, not a path');
  assert.equal(world.canStep(110, 184, 3), false);
  assert.equal(world.playable(W * 10, 74), false, 'nothing past the built world');
});

/** Just enough world for the Darksycle den to build in a test. */
function caveWorld() {
  const mat = new THREE.MeshBasicMaterial();
  const colliders = [];
  return {
    colliders,
    group: new THREE.Group(),
    mats: { terrain: mat, glow: mat, window: mat, solid: mat },
    models: { torchPurple: [], crystals: [[], [], []], rocks: [[], [], [], []] },
    circle(x, z, r) {
      colliders.push({ x, z, r });
    },
  };
}

test('the Darksycle den: the corridor walls meet the gate, and nothing invisible stands on its floor', () => {
  const world = caveWorld();
  // The den paints its minimap on a canvas; a blank one does here.
  const ctx = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {} };
  const had = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  let den;
  try {
    den = buildCave(world);
  } finally {
    if (had === undefined) delete globalThis.document;
    else globalThis.document = had;
  }
  const gx = den.gateX;
  const gz = den.exitZ;
  // The gate is 9.2 wide. The corridor through the wall behind it is no wider than the gate.
  for (const z of [gz + 1, gz + 2.5]) {
    assert.equal(den.walkable(gx, z), true, 'through the gate');
    assert.equal(den.walkable(gx - 5.5, z), false, 'beside the gate, west, is wall');
    assert.equal(den.walkable(gx + 5.5, z), false, 'beside the gate, east, is wall');
    assert.ok(den.heightAt(gx - 5.5, z) > den.heightAt(gx, z) + 2, 'and it is drawn as wall');
    assert.ok(den.heightAt(gx + 5.5, z) > den.heightAt(gx, z) + 2);
  }
  // Every collider on the gate's line lies under the gate's own stone.
  for (const c of world.colliders.filter((c) => Math.abs(c.z - gz) < 0.01)) {
    assert.ok(c.x - c.r >= gx - 5.01 && c.x + c.r <= gx + 5.01, `collider at ${c.x} reaches past the gate`);
  }
  // The ground in front of the gate, beside it, is open.
  assert.equal(den.walkable(gx - 5.5, gz - 1), true);
  assert.equal(den.walkable(gx + 5.5, gz - 1), true);
});

test('clearing a gate takes out the colliders set off a removed prop, not only the ones on its spot', () => {
  const geo = new THREE.BoxGeometry(1, 2, 1);
  const at = (x, z) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
  const group = {};
  // A doorway in the gate's lane (posts 1.8 either side of it) and a fence piece well away from the gate.
  const colliders = [
    { type: 'c', x: -1.8, z: 4, r: 0.4, of: { x: 0, z: 4 } },
    { type: 'c', x: 1.8, z: 4, r: 0.4, of: { x: 0, z: 4 } },
    { type: 'c', x: 20.5, z: 20, r: 0.3, of: { x: 20, z: 20 } },
  ];
  const w = {
    group,
    instances: new Map([['k', { geo, kind: 'solid', matrices: [at(0, 4), at(20, 20)] }]]),
    buckets: new Map([['0,0', colliders.slice()]]),
    runeGates: [{ name: 'g', x: 0, z: 0, y: 0, yaw: 0, mapParent: group }],
    heightAt: () => 0,
  };
  clearGateGrounds(w);
  assert.deepEqual(w.buckets.get('0,0').map((c) => c.x), [20.5]);
});

test('a fence names the piece each rail collider belongs to', () => {
  const world = new World();
  world.models = { fence: [[], [], []] };
  world.data = { H: new Float32Array(W * W).fill(2) };
  world.heightAt = () => 2;
  world.place = () => {};
  const made = [];
  world.addCollider = (c) => made.push(c);
  world.fenceLine(0, 0, 4.5, 0);
  assert.ok(made.length > 1);
  for (const c of made) assert.ok(c.of && Math.abs(c.x - c.of.x) > 0.1, 'a rail collider sits between posts and names its piece');
});
