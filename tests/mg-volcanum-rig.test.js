import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildVolcanumDragon } from '../src/entities/volcanum.js';

test('Volcanum exposes independent neck, skull, jaw and articulated limb pivots', () => {
  const model = buildVolcanumDragon();
  const { neck, head, jaw, legs, knees, wings, wingsOuter, tail } = model.parts;

  assert.ok(neck && head && jaw);
  assert.equal(head.parent, neck, 'the skull should pivot independently on the neck');
  assert.equal(jaw.parent, head, 'the jaw should remain independently articulated');
  assert.equal(legs.length, 4, 'Volcanum should have four shoulder/hip pivots');
  assert.equal(knees.length, 4, 'each limb should have a separate elbow/knee pivot');
  assert.equal(wings.length, 2);
  assert.equal(wingsOuter.length, 2, 'each wing should have an independently moving wrist section');
  assert.deepEqual(model.parts.wingJoints.map((w) => w.length), [2, 2], 'a wrist and a knuckle to each wing');
  assert.ok(tail.length >= 4, 'the tail should remain segmented');

  let triangles = 0;
  model.root.traverse((object) => {
    if (object.isMesh) {
      const geometry = object.geometry;
      assert.ok(geometry, 'all voxel mesh parts should have geometry');
      geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(geometry.boundingSphere.radius) && geometry.boundingSphere.radius > 0);
      triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3;
    }
  });
  // Keep the additional relief within 10% of the original 194,176 triangles.
  assert.ok(triangles <= 194176 * 1.1, `Volcanum has ${triangles} triangles`);
});
