import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { DEEPWELL_CAMP, placeDeepwellCamp, reserveDeepwellCamp } from '../src/world/deepwellCamp.js';
import { SAND_MINE } from '../src/world/desert.js';
import { DEEPWELL_CENTER, DEEPWELL_SPOTS } from '../src/data/deepwellOres.js';
import { World } from '../src/world/world.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** Enough of a world to stand the camp in: it records colliders, marks and placed props. */
function fakeWorld() {
  return {
    boxes: [], circles: [], marks: [], lightSpots: [], props: [],
    mats: { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial(), window: new THREE.MeshBasicMaterial() },
    models: { forge: [], crate: [[], []], barrel: [[], []], desert: { tent: [] } },
    group: new THREE.Group(),
    heightAt: () => 3,
    box(x, z, hw, hd) { this.boxes.push({ x, z, hw, hd }); },
    circle(x, z, r) { this.circles.push({ x, z, r }); },
    occupy(x, z, r) { this.marks.push({ x, z, r }); },
    putAt(parts, x, z) { this.props.push({ x, z }); },
  };
}
const blocked = (w, x, z, r = 0.35) =>
  w.boxes.some((b) => Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r) ||
  w.circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r);

test('the Deepwell camp has a storage vault and a smelting forge that hunters can use', () => {
  const w = fakeWorld();
  const camp = placeDeepwellCamp(w);
  const fire = w.group.getObjectByName('wood-fire');
  assert.ok(fire?.children.some(m => m.material.isShaderMaterial), 'animated campfire between vault and forge');
  assert.equal(w.deepwellCamp, camp);
  assert.equal(camp.crate, camp.vault);
  assert.equal(camp.vault.name, 'Deepwell Vault');
  assert.equal(camp.vault.open, false);
  assert.ok(camp.vault.lid && camp.vault.flag && camp.vault.group, 'the vault lid can open like every storage crate');
  assert.equal(camp.forge.name, 'Deepwell Forge');
  assert.deepEqual(w.smelters, [camp.forge], 'the forge smelts ore into bars');
  // Both stand solid, with room in front of each, facing the fire between them.
  assert.ok(blocked(w, camp.vault.x, camp.vault.z, 0.05));
  assert.ok(blocked(w, camp.forge.x, camp.forge.z, 0.05));
  assert.ok(!blocked(w, camp.vault.x + 1.4, camp.vault.z), 'room before the vault');
  assert.ok(!blocked(w, camp.forge.x - 1.6, camp.forge.z), 'room before the forge');
  // Far enough apart that the forge's F (2.7) and the vault's F (3.6) never answer from the same step.
  assert.ok(Math.hypot(camp.vault.x - camp.forge.x, camp.vault.z - camp.forge.z) > 2.7 + 3.6);
});

test('the camp stands on open sand north of the Great Dig, clear of the pit, the ramp and the ore', () => {
  const { x, z, clear } = DEEPWELL_CAMP;
  const { pitR, rimR, rampHW } = SAND_MINE;
  assert.equal(SAND_MINE.x, DEEPWELL_CENTER.x);
  assert.equal(SAND_MINE.z, DEEPWELL_CENTER.z);
  // The ramp runs north from the pit to cz - (rimR + 8); the camp is past its head and the yard's gantry.
  assert.ok(SAND_MINE.z - z > rimR + 8 + 6, 'north of the ramp head and the miners\' yard');
  assert.ok(Math.hypot(x - SAND_MINE.x, z - SAND_MINE.z) - clear > rimR, 'the clearing stays outside the rim');
  assert.ok(rampHW > 0 && pitR < rimR);
  for (const s of DEEPWELL_SPOTS) {
    assert.ok(Math.hypot(DEEPWELL_CENTER.x + s.dx - x, DEEPWELL_CENTER.z + s.dz - z) > 30, 'no ore seam in camp');
  }
  // World 1's scorpions and sandworm keep their posts away from the camp.
  const posts = JSON.parse(src('../server/overworld-posts.js').match(/"deepwell": (\[\[.*?\]\]),/)[1]);
  for (const [, px, pz] of posts) assert.ok(Math.hypot(px - x, pz - z) > 14, `post at ${px},${pz} clear of camp`);
});

test('the clearing is kept before the desert scatter, and every crate opens the one storage box', () => {
  const w = fakeWorld();
  reserveDeepwellCamp(w);
  const { x, z } = DEEPWELL_CAMP;
  for (const o of [DEEPWELL_CAMP.vault, DEEPWELL_CAMP.forge, DEEPWELL_CAMP.fire, DEEPWELL_CAMP.tent]) {
    assert.ok(w.marks.some((m) => Math.hypot(m.x - (x + o.dx), m.z - (z + o.dz)) < m.r), `spot ${o.dx},${o.dz} is kept clear`);
  }
  const desert = src('../src/world/desert.js');
  const reserve = desert.indexOf('reserveDeepwellCamp(world)');
  assert.ok(reserve > 0 && reserve < desert.indexOf('scatter(count.cactus'), 'kept before the cactus scatter');
  assert.match(desert, /world\.sandMine = \{[^}]*\};\s*\/\/[^\n]*\n\s*placeDeepwellCamp\(world\);/);

  const world = Object.create(World.prototype);
  world.storage = { x: 1, z: 1 };
  world.falenstine = { stations: { storage: { x: 2, z: 2 } } };
  world.gilantreVault = { crate: { x: 3, z: 3 } };
  world.deepwellCamp = { crate: { x: 4, z: 4 } };
  world.windwardVault = { crate: { x: 5, z: 5 } };
  assert.deepEqual(world.storageCrates().map((c) => c.x), [1, 2, 3, 4, 5]);
  world.windwardVault = null;
  world.deepwellCamp = null;
  assert.deepEqual(world.storageCrates().map((c) => c.x), [1, 2, 3]);
  assert.match(src('../src/ui/mapMarks.js'), /sign\('smithy', world\.deepwellCamp, \d+\)/);
});
