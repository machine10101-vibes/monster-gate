import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { reachOf, OPEN_GROUND_LOW } from '../src/engine/shadowReach.js';
import { CopyCull, SHADE_LAYER } from '../src/world/copyCull.js';
import { LeafRing, bodyOf } from '../src/world/leafRing.js';
import { buildOak } from '../src/world/models.js';
import { SEA_FLOOR } from '../src/world/casindoraTerrain.js';

/** The hunter at the middle, the game's camera behind and above, the sun low in the west. */
function stage({ ray = [0.68, -0.61, 0.41], from = [0, 13, 15], look = [0, 0, 0] } = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 150);
  camera.position.set(...from);
  camera.lookAt(...look);
  const sun = new THREE.DirectionalLight();
  const cam = sun.shadow.camera;
  Object.assign(cam, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
  cam.updateProjectionMatrix();
  sun.position.set(...ray).normalize().multiplyScalar(-60);
  scene.add(sun, sun.target);
  const reach = reachOf(sun);
  const view = new THREE.Frustum();
  const aim = () => {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    sun.shadow.updateMatrices(sun, camera);
  };
  aim();
  return { scene, camera, sun, reach, view, aim };
}

test('a caster is left out only when no point of its shadow above the lowest ground is in the picture', () => {
  for (const ray of [[0.68, -0.61, 0.41], [0, -1, 0], [-0.97, -0.2, 0.1], [0.2, -0.5, -0.84]]) {
    for (const view of [{}, { from: [0, 1.7, 0], look: [30, 1.2, 8] }]) {
      const { reach, view: seen } = stage({ ray, ...view });
      reach.floor = OPEN_GROUND_LOW;
      let out = 0;
      const p = new THREE.Sphere();
      for (let x = -33; x <= 33; x += 6) for (let z = -33; z <= 33; z += 6) for (const y of [0, 2, 9]) {
        const ball = new THREE.Sphere(new THREE.Vector3(x, y, z), 1);
        if (reach.reaches(ball)) continue;
        out++;
        p.radius = 1;
        for (let t = 0; t < 139; t += 0.4) {
          p.center.copy(ball.center).addScaledVector(reach.ray, t);
          if (p.center.y + 1 < OPEN_GROUND_LOW) break;
          assert.ok(!seen.intersectsSphere(p), `a shadow from ${[x, y, z]} shows ${t} m along`);
        }
      }
      assert.ok(out > 60, `most of what is out of the picture is left out (${out})`);
    }
  }
});

test('where the lowest ground is not known, a shadow may fall as far as the shadow map reaches', () => {
  const { reach } = stage();
  const high = new THREE.Sphere(new THREE.Vector3(-30, 4, -10), 1);
  reach.floor = OPEN_GROUND_LOW;
  const known = reach.reaches(high);
  reach.floor = -Infinity;
  assert.ok(reach.reaches(high) || !known, 'not knowing never leaves out more');
  assert.ok(SEA_FLOOR > OPEN_GROUND_LOW + 2, 'the sea floor lies above the floor assumed');
});

const at = (x, z) => new THREE.Matrix4().makeTranslation(x, 0, z);
function wood(places) {
  const s = stage();
  const geo = buildOak(1, 'green')[0].geo;
  const mesh = new THREE.InstancedMesh(bodyOf(geo), new THREE.MeshBasicMaterial(), places.length);
  places.forEach(([x, z], i) => mesh.setMatrixAt(i, at(x, z)));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.computeBoundingSphere();
  s.scene.add(mesh);
  const copies = new CopyCull();
  copies.add(mesh);
  const draw = (shadows = true) => {
    s.aim();
    copies.follow(s.scene, s.camera, s.view, shadows ? s.reach : null);
  };
  const drawn = (part) => {
    const m = mesh.children.find((c) => c.name === `copies-${part}`);
    if (!m?.visible) return [];
    return Array.from({ length: m.count }, (_, i) => m.instanceMatrix.array[i * 16 + 12]);
  };
  return { ...s, geo, mesh, copies, draw, drawn };
}

test('only the copies in the picture are drawn, and those behind it whose shadow falls in it', () => {
  const { mesh, camera, sun, draw, drawn } = wood([[0, 0], [-16, 0], [31, 0], [400, 0]]);
  assert.ok(camera.layers.test(mesh.layers), 'until the first picture the mesh is drawn as it is');
  draw();
  assert.ok(!camera.layers.test(mesh.layers), 'after it, its copies are drawn for it');
  assert.deepEqual(drawn('view'), [0]);
  assert.deepEqual(drawn('shade'), [0, -16], 'the oak to the west throws its shadow into the picture, the one to the east away');
  const shade = mesh.children.find((c) => c.name === 'copies-shade');
  assert.ok(!camera.layers.test(shade.layers), 'which the camera does not see');
  sun.shadow.camera.layers.enable(SHADE_LAYER);
  assert.ok(sun.shadow.camera.layers.test(shade.layers));
  assert.ok(!mesh.children.find((c) => c.name === 'copies-view').castShadow, 'and no copy throws two');
  draw(false);
  assert.deepEqual(drawn('shade'), [], 'no shadows, no casters');
});

test('the copies follow the camera, felling, and the land coming and going', () => {
  const { mesh, camera, draw, drawn } = wood([[0, 0], [3, 0], [200, 0]]);
  draw();
  assert.deepEqual(drawn('view'), [0, 3]);
  mesh.setMatrixAt(1, new THREE.Matrix4().makeScale(0, 0, 0));
  mesh.instanceMatrix.needsUpdate = true;
  draw();
  assert.deepEqual(drawn('view'), [0], 'a felled tree is gone at once');
  mesh.setMatrixAt(1, at(3, 0));
  mesh.instanceMatrix.needsUpdate = true;
  draw();
  assert.deepEqual(drawn('view'), [0, 3], 'and back when it has grown');
  camera.position.x += 200;
  draw();
  assert.deepEqual(drawn('view'), [200]);
  camera.position.x += 200;
  draw();
  assert.deepEqual(drawn('view'), []);
  camera.position.x -= 200;
  draw();
  assert.deepEqual(drawn('view'), [200]);
  mesh.visible = false;
  draw();
  assert.deepEqual(drawn('view'), [], 'hidden detail is not drawn');
});

test('loose leaves are drawn for the trees in the picture only', () => {
  const { scene, geo, mesh, copies, draw } = wood([[0, 0], [-40, 0], [40, 0]]);
  const ring = new LeafRing((m) => copies.add(m));
  ring.add(mesh, geo);
  ring.follow(0, 0, 60);
  const leaves = mesh.children.find((c) => !c.name);
  assert.equal(leaves.count, 3);
  draw();
  assert.equal(leaves.children.find((c) => c.name === 'copies-view').count, 1);
  copies.drop((m) => m === mesh || m.parent === mesh);
  assert.equal(copies.rows.size, 0);
  assert.ok(scene.children.includes(mesh));
});

test('copies keep the colour of the ground they lie on', () => {
  const { mesh, camera, draw } = wood([[0, 0], [200, 0]]);
  mesh.setColorAt(0, new THREE.Color(1, 0, 0));
  mesh.setColorAt(1, new THREE.Color(0, 1, 0));
  camera.position.x += 200;
  draw();
  const m = mesh.children.find((c) => c.name === 'copies-view');
  assert.deepEqual([...m.instanceColor.array.slice(0, 3)], [0, 1, 0]);
});
