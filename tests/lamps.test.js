import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { LAMPS, Lamps, lamp } from '../src/engine/lamps.js';

function stage() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 150);
  camera.position.set(0, 13, 15);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const lamps = new Lamps();
  const on = () => {
    const list = [];
    scene.updateMatrixWorld();
    lamps.follow(scene, view);
    scene.traverseVisible((o) => { if (o.isPointLight && o.layers.test(camera.layers)) list.push(o); });
    return list;
  };
  const put = (x, z, intensity = 1, distance = 10) => {
    const light = lamp(0xffffff, intensity, distance, 2);
    light.position.set(x, 1, z);
    scene.add(light);
    return light;
  };
  return { scene, view, on, put };
}

test('the number of lights never changes: a lamp lit, carried off, hidden or put out changes no material', () => {
  const { scene, on, put } = stage();
  assert.equal(on().length, LAMPS);
  const a = put(0, 0);
  const b = put(3, 0);
  for (let i = 0; i < 20; i++) put(200 + i * 30, 0);
  assert.equal(on().length, LAMPS);
  assert.ok(on().includes(a) && on().includes(b));
  a.intensity = 0;
  b.visible = false;
  assert.equal(on().length, LAMPS);
  assert.ok(!on().includes(a) && !on().includes(b));
  scene.remove(b);
  a.intensity = 2;
  assert.ok(on().includes(a), 'a flash lights up again');
  assert.equal(on().length, LAMPS);
});

test('a lamp is left out only when nothing in the picture is within its reach', () => {
  const { on, put, view } = stage();
  const p = new THREE.Vector3();
  let left = 0;
  for (let i = 0; i < 60; i++) {
    const light = put((i % 10) * 9 - 40, Math.floor(i / 10) * 12 - 40, 1, 6 + (i % 5) * 4);
    if (!on().includes(light)) {
      left++;
      for (let k = 0; k < 400; k++) {
        p.randomDirection().multiplyScalar(light.distance * Math.random()).add(light.position);
        assert.ok(!view.containsPoint(p), 'a point it lights is in the picture');
      }
    }
    light.removeFromParent();
  }
  assert.ok(left > 10 && left < 60);
});

test('a lamp without an end to its reach is always on, and more lamps than usual are all lit', () => {
  const { on, put } = stage();
  const far = put(900, 900, 1, 0);
  assert.ok(on().includes(far));
  const near = Array.from({ length: LAMPS + 2 }, (_, i) => put(i * 0.5, 0));
  const lit = on();
  for (const light of near) assert.ok(lit.includes(light));
  const n = lit.length;
  for (const light of near) light.removeFromParent();
  assert.equal(on().length, n, 'and the number stays, so nothing is made anew');
});

test('every point light of the world is made by lamp()', () => {
  const root = new URL('../src/', import.meta.url);
  const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.js') && !/^(admin|ui)\//.test(f) && !f.endsWith('lamps.js'));
  for (const f of files) assert.ok(!/new THREE\.PointLight\(/.test(readFileSync(new URL(f, root), 'utf8')), f);
});
