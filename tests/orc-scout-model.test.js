import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { buildOrcScout } from '../src/entities/orc.js';

test('scout gear stays on the shared meshes with independent poses and hit materials', () => {
  const a = buildOrcScout();
  const b = buildOrcScout();
  assert.notEqual(a.mat, b.mat);
  const meshes = (root) => {
    const list = [];
    root.traverse(o => { if (o.isMesh) list.push(o); });
    return list;
  };
  const first = meshes(a.root);
  const second = meshes(b.root);
  // Torso, head, jaw, two ears, skirt, eight limb segments and the cleaver.
  assert.equal(first.length, 15);
  first.forEach((mesh, i) => {
    assert.equal(mesh.geometry, second[i].geometry);
    assert.equal(mesh.material, a.mat);
    assert.equal(second[i].material, b.mat);
    const box = new Box3().setFromObject(mesh, true);
    assert.ok(!box.isEmpty() && [...box.min, ...box.max].every(Number.isFinite));
  });
  const { head, elbowR, armR } = a.parts;
  assert.equal(elbowR.parent, armR);
  const [blade] = meshes(elbowR.getObjectByName('scoutHand'));
  const start = blade.getWorldPosition(new Vector3());
  const rest = b.parts.elbowR.rotation.x;
  elbowR.rotation.x = rest + 0.8;
  head.rotation.y = 0.35;
  assert.ok(blade.getWorldPosition(new Vector3()).distanceTo(start) > 0.1);
  assert.equal(b.parts.elbowR.rotation.x, rest);
  assert.ok(b.parts.head.rotation.y === 0);
});
