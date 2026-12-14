import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { GILANTRE_VAULT, VAULT_SIZE, VAULT_SPOTS, placeVault, vaultKeeperSpot } from '../src/world/gilantreVault.js';
import { World } from '../src/world/world.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** Enough of a world to stand a vault in: it records colliders and takes meshes. */
function fakeWorld() {
  return {
    boxes: [], circles: [], marks: [], lightSpots: [], mapRoofs: [],
    mats: { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial(), window: new THREE.MeshBasicMaterial() },
    group: new THREE.Group(),
    heightAt: () => 3,
    box(x, z, hw, hd) { this.boxes.push({ x, z, hw, hd }); },
    circle(x, z, r) { this.circles.push({ x, z, r }); },
    occupy(x, z, r) { this.marks.push({ x, z, r }); },
  };
}
const blocked = (w, x, z, r = 0.35) => w.boxes.some((b) => Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r);

test('a vault stands a storage crate and a keeper inside its walls, and its roof lifts off', () => {
  const w = fakeWorld();
  const hall = placeVault(w, { x: 100, z: 50, name: 'Test Vault' });
  assert.equal(w.walkIns[0], hall);
  assert.ok(hall.roof, 'the roof is its own piece');
  assert.ok(hall.inside(hall.crate.x, hall.crate.z), 'the crate stands inside');
  assert.ok(hall.inside(hall.keeper.x, hall.keeper.z), 'the keeper stands inside');
  assert.equal(hall.crate.name, 'Test Vault Crate');
  assert.equal(hall.crate.open, false);
  assert.ok(hall.crate.lid && hall.crate.group, 'the crate has a lid that can open');
  assert.equal(hall.floorAt(100, 50), 3 + 0.15);
});

test('the vault door is open and the walls, counter and crate stop a hunter, at every quarter turn', () => {
  for (const [q, dir] of [[0, [0, 1]], [1, [1, 0]], [2, [0, -1]], [3, [-1, 0]]]) {
    const w = fakeWorld();
    const hall = placeVault(w, { x: 100, z: 50, rot: q * Math.PI / 2 });
    const hd = VAULT_SIZE.d / 2;
    // From the middle of the floor straight out through the door: never blocked.
    for (let t = 0; t <= hd + 1.5; t += 0.1) assert.ok(!blocked(w, 100 + dir[0] * t, 50 + dir[1] * t), `door open, turn ${q}, t ${t.toFixed(1)}`);
    const crosses = (sx, sz) => { for (let t = 0; t <= 6; t += 0.05) if (blocked(w, 100 + sx * t, 50 + sz * t)) return true; return false; };
    assert.ok(crosses(-dir[0], -dir[1]), `back wall, turn ${q}`);
    assert.ok(blocked(w, hall.crate.x, hall.crate.z, 0.1), `crate blocks, turn ${q}`);
    // A hunter can stand in front of the crate and of the counter, within reach of both.
    const front = (spot, gap) => {
      const p = { x: spot.x + dir[0] * gap, z: spot.z + dir[1] * gap };
      return !blocked(w, p.x, p.z);
    };
    assert.ok(front(hall.crate, 1.3), `room before the crate, turn ${q}`);
    const keeper = vaultKeeperSpot({ x: 100, z: 50, rot: q * Math.PI / 2 });
    assert.ok(front(keeper, 2.2), `room before the counter, turn ${q}`);
    assert.ok(blocked(w, keeper.x + dir[0] * 0.6, keeper.z + dir[1] * 0.6, 0.05), `the counter stands between keeper and hunter, turn ${q}`);
  }
});

test('Gilantre has a vault with a keeper who opens storage, and every crate opens the one storage box', async () => {
  const { dressGilantre } = await import('../src/world/gilantre.js');
  const gil = src('../src/world/gilantre.js');
  assert.match(gil, /placeVault\(world, \{ \.\.\.GILANTRE_VAULT, name: 'Gilantre Vault' \}\)/);
  assert.match(gil, /id: 'gtr_vault',[\s\S]{0,120}service: 'storage',\s*\.\.\.vaultKeeperSpot\(\)/);
  assert.equal(typeof dressGilantre, 'function');
  // Inside Gilantre's walls (radius 26 around the well), clear of the plaza road.
  const w = fakeWorld();
  const hall = placeVault(w, GILANTRE_VAULT);
  const ex = (hall.q % 2 ? VAULT_SIZE.d : VAULT_SIZE.w) / 2;
  const ez = (hall.q % 2 ? VAULT_SIZE.w : VAULT_SIZE.d) / 2;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = GILANTRE_VAULT.x + a * ex;
    const z = GILANTRE_VAULT.z + b * ez;
    assert.ok(Math.hypot(x - 432, z - 144) < 26.5, `corner ${x},${z} inside the wall`);
    assert.ok(z < 140, 'clear of the east-west road');
  }
  // The town's props that stand near it are not on its floor or doorstep, so they are still placed.
  for (const [x, z, r] of [[418, 132, 1.15], [413.6, 129.4, 0.35], [424.2, 129.8, 0.7]]) {
    assert.ok(!hall.inside(x, z), `prop at ${x},${z} outside the vault`);
    assert.ok(w.marks.every((m) => Math.hypot(m.x - x, m.z - z) >= m.r + r), `prop at ${x},${z} keeps clear of the vault's marks`);
  }
  // The door opens east, onto open ground, not onto the town hall or the fountain.
  assert.ok(hall.door.x > GILANTRE_VAULT.x + 3 && Math.abs(hall.door.z - GILANTRE_VAULT.z) < 0.01);

  const world = Object.create(World.prototype);
  world.storage = { x: 1, z: 1 };
  world.falenstine = { stations: { storage: { x: 2, z: 2 } } };
  world.gilantreVault = { crate: { x: 3, z: 3 } };
  assert.deepEqual(world.storageCrates().map((c) => c.x), [1, 2, 3]);
  world.falenstine = null;
  assert.deepEqual(world.storageCrates().map((c) => c.x), [1, 3]);
  const main = src('../src/main.js');
  assert.match(main, /activeCrate\(\) \{\s*return this\.nearestSpot\(this\.world\.storageCrates\(\)\)/);
  assert.match(main, /if \(near\.def\.service === 'storage' && !script\) \{\s*this\.openStorage\(\);/);
  assert.ok(VAULT_SPOTS.crate.x > 0 && VAULT_SPOTS.keeper.x < 0, 'crate and keeper on opposite sides of the aisle');
});
