import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUDGE_NEST, budgeNestFloor } from '../src/data/budgeNest.js';
import { planBudgeNest, onNestRing } from '../src/world/budgeNest.js';
import { Player } from '../src/entities/player.js';
import { generateWorld, W } from '../src/world/terrain.js';
import { World } from '../src/world/world.js';

test('the Budge Nest climb reaches the Giant without crossing closed terrain', () => {
  const world = new World();
  const { open } = planBudgeNest();
  const V = BUDGE_NEST;
  world.budgeNest = {
    contains: (x, z) => x >= V.ox && x < V.ox + V.w && z >= V.oz && z < V.oz + V.d,
    heightAt: budgeNestFloor,
    walkable(x, z) {
      const lx = Math.floor(x - V.ox);
      const lz = Math.floor(z - V.oz);
      return open[lz * V.w + lx] === 1 && !onNestRing(x, z);
    },
  };
  for (const [lx, lz] of V.path) {
    const x = V.ox + lx + 0.5;
    const z = V.oz + lz + 0.5;
    assert.equal(world.canStep(x, z, budgeNestFloor(x, z)), true, `path ${lx},${lz}`);
  }
  assert.ok(budgeNestFloor(V.nest.x, V.nest.z) > 9);
  assert.equal(world.canStep(V.nest.x, V.nest.z, budgeNestFloor(V.nest.x, V.nest.z)), true);
  assert.equal(world.canStep(V.ox + 5, V.oz + 70, budgeNestFloor(V.ox + 5, V.oz + 70)), false);
  assert.equal(world.canStep(V.ring.x + V.ring.r, V.ring.z, budgeNestFloor(V.ring.x, V.ring.z)), false);
  const hunter = { game: { world }, pos: { x: V.spawn.x, y: budgeNestFloor(V.spawn.x, V.spawn.z), z: V.spawn.z } };
  for (const [lx, lz] of [...V.path.slice(1), [V.nest.x - V.ox, V.nest.z - V.oz]]) {
    const target = { x: V.ox + lx, z: V.oz + lz };
    for (let step = 0; step < 120 && Math.hypot(hunter.pos.x - target.x, hunter.pos.z - target.z) > 0.4; step++) {
      const a = Math.atan2(target.z - hunter.pos.z, target.x - hunter.pos.x);
      hunter.pos.y = world.heightAt(hunter.pos.x, hunter.pos.z);
      Player.prototype.moveBy.call(hunter, Math.cos(a) * 0.4, Math.sin(a) * 0.4);
    }
    assert.ok(Math.hypot(hunter.pos.x - target.x, hunter.pos.z - target.z) < 0.5, `reach ${lx},${lz}`);
  }
});

test('the low field around Oakhollow’s Green Budge Dragon is traversable', () => {
  const world = new World();
  world.lands = [{ x0: 0, z0: 0, role: 'oak', data: generateWorld() }];
  for (let x = 120; x <= 136; x += 0.5) {
    const z = 74;
    const h = world.heightAt(x, z);
    for (const [px, pz] of [[x, z], [x - 0.32, z], [x + 0.32, z], [x, z - 0.32], [x, z + 0.32]]) {
      assert.equal(world.canStep(px, pz, h), true, `hunter footprint ${px},${pz}`);
    }
  }
  const hunter = { game: { world }, pos: { x: 120, y: world.heightAt(120, 74), z: 74 } };
  for (let x = 120.4; x <= 136; x += 0.4) {
    hunter.pos.y = world.heightAt(hunter.pos.x, hunter.pos.z);
    Player.prototype.moveBy.call(hunter, 0.4, 0);
  }
  assert.ok(hunter.pos.x > 135.5, 'the hunter crosses the former field boundary');
  assert.equal(world.playable(136, 45), false, 'the mountain beyond the field remains closed');
  assert.equal(world.playable(W + 1, 74), false, 'the world edge remains closed');
});
