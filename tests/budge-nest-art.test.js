import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { budgeKind, buildBudge } from '../src/entities/budgeModel.js';
import { buildGiantBudgeDragon } from '../src/entities/giantBudge.js';

test('Budge Nest dragons share geometry but keep separate rig and damage state', () => {
  for (const kind of ['green']) {
    const { geo, tris } = budgeKind(kind);
    assert.ok(tris < 60000, kind + ' exceeds the nest mesh budget');
    assert.equal(geo.wing.length, 3, 'arm, forearm and hand');
    for (const piece of geo.wing) assert.ok(piece.solid);
    assert.ok(geo.wing.some((piece) => piece.glow));
    const a = buildBudge(kind);
    const b = buildBudge(kind);
    assert.equal(a.parts.wings.length, 2);
    assert.equal(a.parts.legs.length, 4);
    assert.equal(a.parts.jaw.parent, a.parts.head);
    assert.notEqual(a.mat, b.mat);
    a.parts.head.rotation.x = 0.4;
    assert.equal(b.parts.head.rotation.x, 0);
    const meshes = new Set();
    a.root.traverse(o => {
      if (!o.isMesh) return;
      assert.ok(o.userData.sharedGeo);
      meshes.add(o.geometry);
    });
    for (const piece of geo.wing) for (const part of [piece.solid, piece.glow]) assert.ok(!part || meshes.has(part));
    assert.ok(meshes.has(geo.head.solid));
    b.root.traverse(o => {
      if (o.isMesh) assert.ok(meshes.has(o.geometry));
    });
  }
});

test('the Giant has a taller crown than its guards at the same scale', () => {
  const crown = ({ root, parts }) => {
    root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(parts.head, true).max.y - parts.head.getWorldPosition(new THREE.Vector3()).y;
  };
  assert.ok(crown(buildGiantBudgeDragon()) > crown(buildBudge('green')) * 1.3);
});
