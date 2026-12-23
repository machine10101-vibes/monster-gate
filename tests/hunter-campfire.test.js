import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TREES } from '../src/data/gathering.js';
import { Gathering } from '../src/systems/gather.js';
import { buildCampfire, buildHunterFire } from '../src/world/gatherModels.js';
import { animateCampfire } from '../src/world/campfireFx.js';

test('each tinderbox fuel has grounded logs and glowing coals within the existing cooking space', () => {
  const colors = new Set();
  for (const kind of Object.keys(TREES)) {
    const { logs } = buildHunterFire(kind);
    assert.deepEqual(logs.map(p => p.kind), ['solid', 'glow']);
    for (const { geo } of logs) {
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox;
      assert.ok(min.y >= 0 && max.y < .5, kind);
      assert.ok(Math.max(-min.x, -min.z, max.x, max.z) < .75, kind);
      assert.ok(geo.index.count > 0 && geo.index.count < 48000, kind);
      if (min.y === 0) colors.add(geo.attributes.color.array.reduce((a,b) => a+b, 0));
      geo.dispose();
    }
  }
  assert.ok(colors.size >= Object.keys(TREES).length);
  const camp = buildCampfire('oak');
  assert.ok(camp.logs.length && camp.flame.length);
});

test('fire animation follows world time and lifetime, with independent cleanup and unchanged cooking range', () => {
  const scene = new THREE.Scene();
  const mats = { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial() };
  const game = { scene, world: { mats }, player: { pos: new THREE.Vector3() }, fx: { burst() {} } };
  const gather = new Gathering(game);
  const fire = gather.spawnFire(1, 0, 0, TREES.oak, { mine: true });
  const other = gather.spawnFire(6, 0, 0, TREES.oak, { age: 10 });
  assert.equal(gather.nearestFire(), fire);
  assert.equal(fire.life, TREES.oak.burn);
  const uniforms = fire.flame.material.uniforms;
  assert.ok(uniforms.strength.value < 1);
  fire.t = 8;
  animateCampfire(fire, 30);
  assert.equal(uniforms.strength.value, 1);
  const time = uniforms.time.value;
  animateCampfire(fire, 31);
  assert.equal(uniforms.time.value, time + 1);
  assert.notEqual(other.flame.material, fire.flame.material);
  let disposed = 0;
  fire.root.traverse(obj => obj.geometry?.addEventListener('dispose', () => disposed++));
  fire.flame.material.addEventListener('dispose', () => disposed++);
  mats.solid.addEventListener('dispose', () => assert.fail('world material disposed'));
  fire.life = 1;
  gather.updateFires(.1);
  assert.ok(uniforms.strength.value < .3);
  assert.equal(gather.nearestFire(), null);
  gather.updateFires(1);
  assert.equal(disposed, 4);
  assert.equal(fire.root.parent, null);
  assert.equal(fire.light.parent, null);
  assert.deepEqual(gather.fires, [other]);
  gather.removeFire(other, false);
});
