import assert from 'node:assert/strict';
import test from 'node:test';
import { Player } from '../src/entities/player.js';
import { World } from '../src/world/world.js';
import { DOCK, LAKE, MAX_WADE_DEPTH, POND, W, WATER_SURFACE, generateTile } from '../src/world/terrain.js';
import { generateSouthford, SOUTH_Z } from '../src/world/southford.js';
import { TILE } from '../src/engine/materials.js';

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
