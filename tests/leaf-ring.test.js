import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { LeafRing, bodyOf } from '../src/world/leafRing.js';
import { buildOak, buildPine } from '../src/world/models.js';
import { Sprout, join } from '../src/world/plantKit.js';

const tris = (g) => {
  const all = g.index.count - g.drawRange.start;
  return Math.min(all, g.drawRange.count) / 3;
};

/** A tile of oaks standing at the given places along x. */
function tile(xs) {
  const geo = buildOak(1, 'green')[0].geo;
  const mesh = new THREE.InstancedMesh(bodyOf(geo), new THREE.MeshBasicMaterial(), xs.length);
  xs.forEach((x, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0)));
  mesh.computeBoundingSphere();
  const ring = new LeafRing();
  ring.add(mesh, geo);
  return { geo, mesh, ring };
}

test('a tree keeps its loose leaves last, and its body is lighter than the whole', () => {
  for (const parts of [buildOak(1, 'green'), buildPine(2)]) {
    const geo = parts[0].geo;
    assert.ok(geo.userData.core > 0 && geo.userData.core < geo.index.count, 'leaves are told apart from the body');
    const body = bodyOf(geo);
    assert.equal(tris(body), geo.userData.core / 3);
    assert.equal(body.index, geo.index, 'the body reads the same buffers');
    assert.equal(bodyOf(geo), body, 'and is made once');
  }
  const S = new Sprout();
  S.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], 0xffffff, [1, 1, 1, 1]);
  const F = new Sprout();
  F.fine = true;
  F.tri([0, 0, 2], [1, 0, 2], [0, 1, 2], [0, 0, 1], 0xffffff, [1, 1, 1]);
  const [one] = join([F.part(), S.part()]);
  assert.equal(one.geo.userData.core, 6, 'the solid quad comes first whatever the order of the parts');
  assert.deepEqual([...one.geo.index.array], [3, 4, 5, 3, 5, 6, 0, 1, 2]);
});

test('only trees near the hunter carry loose leaves, and they follow the hunter', () => {
  const { mesh, ring } = tile([0, 30, 200]);
  ring.follow(0, 0, 60);
  const leaves = mesh.children[0];
  assert.equal(leaves.count, 2);
  assert.ok(leaves.visible);
  ring.follow(2, 0, 60);
  assert.equal(leaves.count, 2);
  ring.follow(200, 0, 60);
  assert.equal(leaves.count, 1);
  assert.equal(leaves.instanceMatrix.array[12], 200);
  ring.follow(900, 0, 60);
  assert.equal(leaves.visible, false, 'nothing is drawn once the wood is far behind');
});

test('a felled tree loses its leaves with it and grows them back', () => {
  const { mesh, ring } = tile([0, 30]);
  ring.follow(0, 0, 60);
  const leaves = mesh.children[0];
  const stood = new THREE.Matrix4();
  mesh.getMatrixAt(0, stood);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
  mesh.instanceMatrix.needsUpdate = true;
  ring.follow(0, 0, 60);
  assert.equal(leaves.count, 1);
  assert.equal(leaves.instanceMatrix.array[12], 30);
  mesh.setMatrixAt(0, stood);
  mesh.instanceMatrix.needsUpdate = true;
  ring.follow(0, 0, 60);
  assert.equal(leaves.count, 2);
});

test('a tile that is streamed out takes its leaves along', () => {
  const { mesh, ring } = tile([0]);
  ring.follow(0, 0, 60);
  ring.drop((m) => m === mesh);
  assert.equal(ring.rows.size, 0);
});
