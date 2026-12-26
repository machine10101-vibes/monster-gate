import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildBudgeDragon } from '../src/entities/budge.js';
import { buildGiantBudgeDragon } from '../src/entities/giantBudge.js';

test('Budge Nest dragons share geometry but keep separate rig and damage state', () => {
  const [a, b] = [buildBudgeDragon(), buildBudgeDragon()];
  assert.equal(a.parts.wings.length, 2);
  assert.equal(a.parts.legs.length, 4);
  assert.equal(a.parts.jaw.parent, a.parts.head);
  assert.notEqual(a.mat, b.mat);
  const was = b.parts.head.rotation.x;
  a.parts.head.rotation.x += 0.4;
  assert.equal(b.parts.head.rotation.x, was);
  const shared = ({ root }) => {
    const out = new Set();
    root.traverse((o) => o.isMesh && o.userData.sharedGeo && out.add(o.geometry));
    return out;
  };
  const [ga, gb] = [shared(a), shared(b)];
  assert.ok(ga.size > 20);
  for (const g of gb) assert.ok(ga.has(g));
});

test('the Giant has a taller crown than its guards at the same scale', () => {
  const crown = ({ root, parts }) => {
    root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(parts.head, true).max.y - parts.head.getWorldPosition(new THREE.Vector3()).y;
  };
  const [giant, guard] = [crown(buildGiantBudgeDragon()), crown(buildBudgeDragon())];
  assert.ok(giant > guard * 1.3, `${giant.toFixed(2)} m over ${guard.toFixed(2)} m`);
});
