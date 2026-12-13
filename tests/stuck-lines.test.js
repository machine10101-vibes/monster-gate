import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WeaponTrail } from '../src/engine/trail.js';
import { RemoteHunter } from '../src/entities/remote.js';
import { MAX_LINE, lineFits } from '../src/systems/gatherFx.js';

const inScene = (scene, obj) => {
  let found = false;
  scene.traverse((o) => { if (o === obj) found = true; });
  return found;
};

test("another hunter leaving mid-swing takes their weapon ribbon with them (no white streak frozen on screen)", () => {
  const scene = new THREE.Scene();
  const remote = new RemoteHunter({ scene, monsters: [], time: 0, hud: { removePlate() {}, placePlate() {} } }, 'swing-test', 'Whirl');
  const tr = remote.body.trail;
  // Mid-swing: the ribbon is drawn.
  tr.add(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 2.4, 0.6));
  tr.add(new THREE.Vector3(0.1, 1, 0.1), new THREE.Vector3(0.7, 2.2, 0.4));
  tr.update(0.01);
  assert.equal(tr.mesh.visible, true);
  assert.ok(inScene(scene, tr.mesh));
  remote.dispose();
  assert.equal(inScene(scene, tr.mesh), false, 'the ribbon is out of the scene');
  assert.equal(tr.mesh.visible, false);
});

test('a weapon ribbon never stretches across a jump (waygate, respawn)', () => {
  const scene = new THREE.Scene();
  const tr = new WeaponTrail(scene);
  tr.add(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 2, 0.5));
  tr.add(new THREE.Vector3(0.2, 1, 0), new THREE.Vector3(0.4, 2, 0.5));
  assert.equal(tr.samples.length, 2);
  tr.add(new THREE.Vector3(80, 1, 40), new THREE.Vector3(80, 2, 40.5));
  assert.equal(tr.samples.length, 1, 'the far sample starts a fresh ribbon');
  tr.update(0.01);
  assert.equal(tr.mesh.visible, false, 'one sample draws nothing');
  tr.dispose();
  assert.equal(inScene(scene, tr.mesh), false);
});

test('a fishing line is only drawn as far as a cast reaches', () => {
  const tip = new THREE.Vector3(10, 3, 10);
  assert.equal(lineFits(tip, [14, 1.2, 13]), true, 'out to the float on the water');
  assert.equal(lineFits(tip, [10 + MAX_LINE + 1, 1, 10]), false, 'a float left behind after warping away');
  assert.equal(lineFits(tip, [10, 3 + MAX_LINE + 5, 10]), false);
  assert.equal(lineFits(tip, null), false);
  assert.equal(lineFits(tip, [NaN, 0, 0]), false);
});
