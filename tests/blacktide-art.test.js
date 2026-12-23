import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIRATE_COVE, planPirateCove } from '../src/data/pirateCove.js';
import { buildCorsair, buildDrownedPirate, buildFirstMate, buildGunner, buildPirateKing } from '../src/entities/pirateKingModel.js';
import { dressCove } from '../src/world/blacktideDressing.js';

function meshes(part) {
  const list = [];
  part.traverse((node) => {
    if (node.isMesh) list.push(node.geometry);
  });
  assert.ok(list.length);
  return list;
}

test('the five Blacktide outfits have distinct headgear and blades, shared only between clones', () => {
  const hats = new Set();
  const blades = new Set();
  for (const build of [buildPirateKing, buildCorsair, buildDrownedPirate, buildGunner, buildFirstMate]) {
    const a = build().parts;
    const b = build().parts;
    for (const key of ['hat', 'sword', 'body']) {
      assert.notEqual(a[key], b[key]);
      const first = meshes(a[key]);
      const second = meshes(b[key]);
      assert.equal(first.length, second.length);
      first.forEach((geo, i) => {
        assert.equal(geo, second[i]);
        assert.ok(Number.isFinite(geo.boundingSphere.radius) && geo.boundingSphere.radius > 0);
      });
    }
    hats.add(meshes(a.hat)[0]);
    blades.add(meshes(a.sword)[0]);
    assert.equal(a.sword.parent, a.handR);
    if (a.gun) assert.equal(a.gun.parent, a.handL);
  }
  assert.equal(hats.size, 5);
  assert.equal(blades.size, 5);
});

test('the galleries, rigging and cave detail leave the shared navigation grid intact', () => {
  const { open } = planPirateCove();
  const { w, d, wall, floor, caves } = PIRATE_COVE;
  const heights = Float32Array.from(open, (v) => v ? floor : wall);
  assert.equal(heights.length, w * d);
  const mask = open.slice();
  const original = heights.slice();
  const names = new Set();
  dressCove((parts) => {
    for (const { geo } of parts) {
      names.add(geo.name);
      assert.ok(Number.isFinite(geo.boundingSphere.radius) && geo.boundingSphere.radius > 0);
      geo.dispose();
    }
  }, open, heights);
  for (const cave of caves) assert.ok(names.has(cave.name));
  assert.ok(names.has('Sovereign Tide rigging'));
  assert.ok(names.has('Blacktide cliffs'));
  assert.deepEqual(open, mask);
  assert.deepEqual(heights, original);
});
