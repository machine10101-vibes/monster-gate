import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Matrix4, Vector3 } from 'three';
import { SUNLESS_COURT } from '../src/data/sunlessCourt.js';
import { BLACK_DELVE as D } from '../src/data/blackRock.js';
import { planDen } from '../src/data/casindoraDens.js';
import { dressCourtGlass } from '../src/world/courtGlass.js';
import { dressFoundry } from '../src/world/delveFoundry.js';

function bounds(mesh, visit) {
  const mat = new Matrix4();
  const cube = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat);
    assert.ok(mat.determinant() > 0);
    visit(cube.clone().applyMatrix4(mat).translate(mesh.position));
  }
}

test('Court glass leaves the central aisle clear, the orbit inside the well and the eclipse on the dais', () => {
  const group = new Group();
  const orbit = dressCourtGlass(group, SUNLESS_COURT);
  const { ox, oz, floor, way, dais } = SUNLESS_COURT;
  const well = SUNLESS_COURT.posts.find((p) => p[3] === 'well');
  assert.equal(group.children.length, 9);
  group.traverse((mesh) => {
    if (!mesh.isMesh) return;
    assert.ok(mesh.isInstancedMesh);
    bounds(mesh, ({ min, max }) => {
      if (mesh.parent === orbit) {
        assert.ok(Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z)) < well[2]);
      } else if (max.y > floor + 0.04) {
        if (mesh.name.includes('throne')) {
          assert.ok(min.x >= ox + dais.x0 && max.x <= ox + dais.x1);
          assert.ok(min.z >= oz + dais.z0 && max.z <= oz + dais.z1);
        } else assert.ok(min.x > ox + way.x + way.half || max.x < ox + way.x - way.half);
      }
    });
  });
});

test('Blackrock furnaces are lit and both animated spillways stay over the closed lava cells', () => {
  const plan = planDen(D);
  const group = new Group();
  const lights = [];
  const cell = (x, z) => Math.floor(z - D.oz) * D.w + Math.floor(x - D.ox);
  const flow = dressFoundry({ group, lights, walkable: (x, z) => plan.open[cell(x, z)] }, D);
  assert.equal(lights.length, 5);
  for (const { x, z } of lights) assert.ok(plan.open[cell(x, z)]);
  assert.ok(group.children.length <= 18);
  for (const mesh of group.children) {
    assert.ok(mesh.isInstancedMesh);
    if (!/blackrock-(pit|firelake)-/.test(mesh.name)) continue;
    bounds(mesh, ({ min, max }) => {
      for (let x = Math.floor(min.x); x < max.x; x++) for (let z = Math.floor(min.z); z < max.z; z++) {
        assert.equal(plan.wet[cell(x, z)], 2, mesh.name + ' at ' + x + ',' + z);
      }
    });
  }
  for (const id of ['pit', 'firelake']) {
    const streak = group.getObjectByName('blackrock-' + id + '-flow-light');
    const y = streak.instanceMatrix.array[13];
    flow(0.5);
    assert.notEqual(streak.instanceMatrix.array[13], y);
    assert.ok(streak.instanceMatrix.array.every(Number.isFinite));
  }
});
