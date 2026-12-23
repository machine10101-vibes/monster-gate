import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { World } from '../src/world/world.js';
import { CasindoraStream } from '../src/world/casindoraStream.js';
import { buildSpit } from '../src/world/casindoraTownModels.js';
import { buildOrcFire } from '../src/world/models.js';
import { buildTrainerCamps, OAK_TRAINER_CAMPS } from '../src/world/trainerCamps.js';
import { campfireFlame } from '../src/world/campfireFx.js';
import { buildHunterFire } from '../src/world/gatherModels.js';
import { CampStage } from '../src/world/camp.js';

function campWorld() {
  return {
    mats: { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial() },
    group: new THREE.Group(), lightSpots: [], models: new Proxy({}, { get: () => [null] }),
    putAt() {}, circle() {}, torch() {}, occupy() {}, heightAt: (x, z) => x * 0.02 + z * 0.03,
  };
}

test('every trainer camp uses the tinderbox bed and animated shader at its ground and light', () => {
  const world = campWorld();
  buildTrainerCamps(world);
  const fires = world.group.children.filter(g => g.name === 'wood-fire');
  assert.equal(fires.length, OAK_TRAINER_CAMPS.length);
  const oak = buildHunterFire('oak');
  const shader = campfireFlame().material;
  for (const g of fires) {
    const { x, y, z } = g.position;
    assert.equal(y, world.heightAt(x, z));
    assert.ok(world.lightSpots.some(p => p.x === x && p.z === z && p.y === y + 0.8));
    const [logs, coals, flame] = g.children;
    assert.equal(logs.geometry, fires[0].children[0].geometry);
    assert.deepEqual(logs.geometry.attributes.position.array, oak.logs[0].geo.attributes.position.array);
    assert.equal(coals.material, world.mats.glow);
    assert.equal(flame.material.fragmentShader, shader.fragmentShader);
    g.updateMatrixWorld();
    flame.material.uniforms.time.value = NaN;
    flame.onBeforeRender();
    assert.ok(Number.isFinite(flame.material.uniforms.time.value));
    assert.equal(flame.material.uniforms.strength.value, 1);
  }
});

test('the character stage builds one persistent wood fire without the old block flames', () => {
  const stage = new CampStage({ scene: new THREE.Scene(), world: campWorld(), input: { touch: true } });
  stage.show();
  stage.show();
  assert.equal(stage.group.children.filter(g => g.name === 'wood-fire').length, 1);
  assert.equal(stage.tongues, undefined);
  assert.equal(stage.flame, undefined);
});

test('streamed camp and roast fires belong to the tile and share graphics after eviction', () => {
  const world = Object.assign(campWorld(), { instanceProps: true, instancePlace() {}, place: World.prototype.place });
  const tile = { group: new THREE.Group(), buckets: new Map() };
  const ctx = CasindoraStream.prototype.dressContext.call({ world }, tile);
  for (const parts of [buildOrcFire(), buildSpit()]) ctx.place(parts, 4, 3, 2, 1, 0.8);
  assert.equal(world.group.children.length, 0);
  assert.equal(tile.group.children.length, 2);
  for (const g of tile.group.children) {
    assert.deepEqual(g.position.toArray(), [4, 3, 2]);
    assert.equal(g.rotation.y, 1);
    assert.ok(g.children.every(m => m.userData.sharedGeo));
  }
});
