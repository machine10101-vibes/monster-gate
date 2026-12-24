import test from 'node:test';
import assert from 'node:assert/strict';
import { budgeKind, buildBudge } from '../src/entities/budgeModel.js';

test('Budge Nest dragons share geometry but keep separate rig and damage state', () => {
  for (const kind of ['green', 'giant']) {
    const { geo, tris } = budgeKind(kind);
    assert.ok(tris < (kind === 'giant' ? 160000 : 60000), kind + ' exceeds the nest mesh budget');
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
  const height = kind => {
    const head = budgeKind(kind).geo.head.solid;
    head.computeBoundingBox();
    return head.boundingBox.max.y;
  };
  assert.ok(height('giant') > height('green'));
});
