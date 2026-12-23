import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Player } from '../src/entities/player.js';
import { World } from '../src/world/world.js';
import { DOCK, LAKE, MAX_WADE_DEPTH, POND, W, WATER_SURFACE, ZONE, buildTerrainMeshes, generateTile } from '../src/world/terrain.js';
import { groundMaterial } from '../src/engine/ground.js';
import { relaxLedges } from '../src/world/relax.js';
import { generateSouthford, SOUTH_Z } from '../src/world/southford.js';
import { TILE, toonMaterial } from '../src/engine/materials.js';
import { generateRing } from '../src/world/ring.js';
import { BELLWARDEN_DEN } from '../src/data/bellwardenDen.js';

function valley() {
  const w = new World();
  const data = generateTile();
  w.lands = [{ role: 'oak', x0: 0, z0: 0, data }];
  return w;
}

function hunter(world, x, z) {
  const p = Object.create(Player.prototype);
  p.game = { world, fx: { burst() {}, ring() {} } };
  p.pos = { x, z, y: world.heightAt(x, z) };
  p.vy = p.speed = 0;
  return p;
}

function walk(p, dx, dz, frames) {
  for (let n = 0; n < frames; n++) {
    p.moveBy(dx, dz);
    p.updateGround(1 / 60);
    assert.ok(p.game.world.waterDepthAt(p.pos.x, p.pos.z) <= MAX_WADE_DEPTH);
  }
}

test('feet follow the lakebed, stop close to the belt, slide along the shore and walk back out', () => {
  const w = valley();
  const p = hunter(w, 43.5, 101.5);
  walk(p, 0.06, 0, 75);
  assert.ok(p.pos.x > 46 && p.pos.x < 47);
  assert.equal(p.pos.y, -0.5);
  assert.equal(p.wadeDepth, WATER_SURFACE + 0.5);
  assert.equal(p.wading, true);
  walk(p, 0.04, -0.05, 15);
  assert.ok(p.pos.z < 101);
  walk(p, -0.06, 0, 60);
  assert.ok(p.pos.x < 44);
  assert.equal(p.wading, false);
  assert.equal(p.wadeDepth, 0);
});

test('Oakhollow deep water stops a long roll or mounted move, but the dock stays dry', () => {
  const w = valley();
  for (const b of [POND, LAKE]) assert.equal(w.playable(b.x, b.z), false);
  for (const mountKind of [null, 'horse']) {
    const p = hunter(w, 43.5, 101.5);
    p.mountKind = mountKind;
    p.moveBy(24, 0);
    assert.ok(p.pos.x < 47);
  }
  w.dock = DOCK;
  assert.ok(w.playable(56, 101));
  assert.equal(w.waterDepthAt(56, 101), 0);
  assert.equal(w.heightAt(56, 101), DOCK.y);
});

test('a pre-limit save in deep water returns to a nearby walkable spot and stays there', () => {
  const w = valley();
  const p = hunter(w, LAKE.x, LAKE.z);
  p.pos.y = 0;
  walk(p, 0, 0, 1);
  assert.ok(w.playable(p.pos.x, p.pos.z));
  assert.ok(Math.hypot(p.pos.x - LAKE.x, p.pos.z - LAKE.z) < 9);
  const landed = { ...p.pos };
  walk(p, 0, 0, 3);
  assert.deepEqual(p.pos, landed);
});

test('a hunter cannot drop from a high bank onto an isolated pond shelf', () => {
  const w = valley();
  const ledge = w.heightAt(42.5, 42.5);
  assert.ok(w.waterDepthAt(41.5, 42.5) > 0);
  assert.ok(w.playable(41.5, 42.5));
  assert.equal(w.canStep(41.5, 42.5, ledge), false);
});

test('the belt limit separates two adjacent depths even when both cells are water', () => {
  const w = valley();
  const H = w.lands[0].data.H;
  H[101 * W + 45] = WATER_SURFACE - MAX_WADE_DEPTH + 0.01;
  H[101 * W + 46] = WATER_SURFACE - MAX_WADE_DEPTH - 0.01;
  assert.equal(w.playable(45.5, 101.5), true);
  assert.equal(w.playable(46.5, 101.5), false);
});

test('a hunter uses the local river surface even high above sea level', () => {
  const w = new World();
  const data = { H: new Float32Array(W * W).fill(12), water: new Float32Array(W * W).fill(12.6),
    kind: new Uint8Array(W * W).fill(3), wet: new Uint8Array(W * W).fill(1), top: new Uint8Array(W * W) };
  w.lands = [{ role: 'ring', kind: 'casindora', x0: 300, z0: 300, data }];
  const p = hunter(w, 300.5, 300.5);
  p.updateGround(1 / 60);
  assert.ok(Math.abs(p.wadeSurface - 12.6) < 0.001);
  assert.ok(w.canStep(300.5, 300.5, 12));
  data.H[0] = 11.5;
  assert.equal(w.playable(300.5, 300.5), false);
  data.top[0] = TILE.LAVA;
  assert.equal(w.isWater(300.5, 300.5), false);
  assert.equal(w.playable(300.5, 300.5), false);
  w.casindora = { floorAt: () => 14 };
  assert.equal(w.isWater(300.5, 300.5), false);
  assert.ok(w.playable(300.5, 300.5));
});

test('the Drowned Stair stays dry and exposed low sand is passable', () => {
  const w = valley();
  const land = w.lands[0];
  land.role = 'ring';
  land.data.dry = new Uint8Array(W * W);
  land.data.dry[0] = 1;
  land.data.H[0] = -4;
  land.data.H[1] = 0.3;
  for (const x of [0.5, 1.5]) {
    assert.ok(w.playable(x, 0.5));
    assert.equal(w.isWater(x, 0.5), false);
  }
});

test('both Southford fords are passable and the channel between them is too deep', () => {
  const w = valley();
  w.south = generateSouthford(w.lands[0].data.H.slice(-W));
  w.lands.push({ role: 'south', x0: 0, z0: SOUTH_Z, data: w.south });
  for (const row of [32, 86]) assert.ok(w.playable(38, SOUTH_Z + row));
  assert.equal(w.playable(38, SOUTH_Z + 58), false);
});

test('a shoreline collider cannot push a hunter into deep water', () => {
  const w = valley();
  const p = hunter(w, 46.4, 101.5);
  w.circle(46.1, 101.5, 0.95);
  p.moveBy(0.05, 0);
  assert.ok(w.waterDepthAt(p.pos.x, p.pos.z) <= MAX_WADE_DEPTH);
});

/** A strand 16 cells wide: sand at 0.6 to the west, then the bed at `bed`, running north and south. */
function strand(bed, sand = 0.6) {
  const data = { H: new Float32Array(W * W).fill(bed), zone: new Uint8Array(W * W).fill(ZONE.WATER), top: new Uint8Array(W * W).fill(TILE.SAND), tint: new Float32Array(W * W * 3).fill(1) };
  for (let z = 0; z < W; z++) for (let x = 0; x < 16; x++) {
    data.H[z * W + x] = sand;
    data.zone[z * W + x] = ZONE.FIELD;
  }
  const w = new World();
  const shift = relaxLedges(data);
  const mesh = buildTerrainMeshes(data, groundMaterial(toonMaterial()), { shift });
  w.lands = [{ role: 'ring', x0: 0, z0: 0, data, shift, shoreAt: mesh.userData.shoreAt }];
  return { w, mesh };
}

test('feet stand on the beach and the bed as they are drawn', () => {
  const { w, mesh } = strand(-0.5);
  mesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const drawn = (x, z) => {
    ray.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
    return ray.intersectObject(mesh, true)[0].point.y;
  };
  let off = 0;
  for (let z = 40.13; z < 60; z += 1.37) for (let x = 14.1; x < 19; x += 0.31) off = Math.max(off, Math.abs(w.footAt(x, z) - drawn(x, z)));
  assert.ok(off < 0.1, `feet ${off.toFixed(2)} off the drawn ground`);
  // Back from the shore the plan's own height is the drawn one.
  assert.equal(w.footAt(8.5, 50.5), w.heightAt(8.5, 50.5));
});

test('a hunter walks down a drawn beach into the water and back, though the plan has a tall step there', () => {
  const { w } = strand(-0.5);
  assert.ok(w.heightAt(15.5, 50.5) - w.heightAt(16.5, 50.5) > 1.01);
  const p = hunter(w, 13.5, 50.5);
  walk(p, 0.06, 0, 120);
  assert.ok(p.pos.x > 18 && p.wading);
  walk(p, -0.06, 0, 160);
  assert.ok(p.pos.x < 13 && !p.wading);
});

test('a real bank is no way into the water, and no feet go under past the belt', () => {
  const p = hunter(strand(-0.5, 1.5).w, 13.5, 50.5);
  walk(p, 0.06, 0, 120);
  assert.ok(p.pos.x < 16 && !p.wading);
  const { w } = strand(-3);
  for (let x = 14.05; x < 17; x += 0.1) for (let z = 40; z < 60; z += 0.7) assert.ok(w.footAt(x, z) >= WATER_SURFACE - MAX_WADE_DEPTH - 1e-6);
});

test("Gilantre's moat is too deep to wade", () => {
  const oak = generateTile();
  const land = generateRing(oak, generateSouthford(oak.H.slice(-W))).find((l) => l.kind === 'gilantreNw');
  const w = new World();
  w.lands = [land];
  // Due north of the city's middle, from the wall's foot to the outer bank.
  for (let r = 34; r < 42; r++) assert.equal(w.playable(431.5, 144 - r), false, `open at ${r}`);
});

test('water slows a hunter out in the lands, and not on the floor of a den', () => {
  const w = valley();
  const p = hunter(w, 45.5, 101.5);
  p.updateGround(1 / 60);
  assert.ok(p.wading && p.inOpenWater && w.isWater(45.5, 101.5));
  assert.ok(p.wadePace() < 0.8);
  // Bellwarden's church: water over the floor, and no land of the open world under it.
  const { ox, oz, water } = BELLWARDEN_DEN;
  w.bellwardenDen = { contains: (x, z) => x >= ox && z >= oz, wet: () => true, heightAt: () => water - 0.6 };
  const d = hunter(w, ox + 5.5, oz + 5.5);
  d.updateGround(1 / 60);
  assert.ok(d.wading && Math.abs(d.wadeDepth - 0.6) < 1e-6, 'it still splashes');
  assert.equal(d.inOpenWater, false);
  assert.equal(d.wadePace(), 1);
  assert.equal(w.isWater(ox + 5.5, oz + 5.5), false);
});
