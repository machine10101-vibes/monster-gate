import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { keep, kinds, prepare, watchShaders } from '../src/engine/shaderWatch.js';

function fakeGl({ bad = new Set() } = {}) {
  const asked = [];
  return {
    asked, COMPILE_STATUS: 1, LINK_STATUS: 2,
    attachShader() {}, linkProgram() {}, isProgram: (p) => !p.gone, isShader: (s) => !s.gone,
    getProgramParameter: (p) => { asked.push(p); return !bad.has(p); },
    getShaderParameter: (s) => { asked.push(s); return !bad.has(s); },
    getShaderInfoLog: () => 'shader log', getProgramInfoLog: () => 'program log',
  };
}

test('linking asks the card nothing until somebody reads the outcome', () => {
  const fs = {};
  const broken = {};
  const gl = fakeGl({ bad: new Set([fs, broken]) });
  const watch = watchShaders(gl);
  const good = {};
  gl.attachShader(good, {});
  gl.attachShader(good, {});
  gl.linkProgram(good);
  gl.attachShader(broken, {});
  gl.attachShader(broken, fs);
  gl.linkProgram(broken);
  const gone = { gone: true };
  gl.linkProgram(gone);
  assert.equal(gl.asked.length, 0);
  assert.deepEqual(watch.errors, [{ kind: 'compile', log: 'shader log' }, { kind: 'link', log: 'program log' }]);
  assert.equal(watch.status.filter((s) => s.kind === 'compile').length, 4);
  assert.deepEqual(watch.status.filter((s) => s.kind === 'link').map((s) => s.ok), [true, false]);
  watch.report({ kind: 'three' });
  assert.equal(watch.errors.length, 3);
});

test('one object of every kind is enough, and none is missed', () => {
  const root = new THREE.Group();
  const geo = new THREE.BoxGeometry();
  const mat = new THREE.MeshBasicMaterial();
  for (let i = 0; i < 50; i++) root.add(new THREE.Mesh(geo, mat));
  const inst = new THREE.InstancedMesh(geo, mat, 3);
  const shaded = new THREE.Mesh(geo, mat);
  shaded.receiveShadow = true;
  const two = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial(), new THREE.MeshToonMaterial()]);
  const hidden = new THREE.Mesh(geo, new THREE.MeshLambertMaterial());
  hidden.visible = false;
  root.add(inst, shaded, two, hidden, new THREE.Group());
  const list = kinds([root, null]);
  assert.equal(list.length, 5);
  for (const o of [inst, shaded, two, hidden]) assert.ok(list.includes(o));
});

test('programs are held once each, and a failed head start stops nothing', async () => {
  const renderer = { info: { programs: [{ usedTimes: 1 }] }, compileAsync: async () => {} };
  keep(renderer);
  keep(renderer);
  assert.equal(renderer.info.programs[0].usedTimes, 2);
  const warn = console.warn;
  console.warn = () => {};
  try {
    await prepare({ ...renderer, compileAsync() { throw new Error('no'); } }, [new THREE.Scene()], null, new THREE.Scene());
  } finally {
    console.warn = warn;
  }
});

test('a spare of every effect shader outlives the effect, made ready in the same way', async () => {
  const given = [];
  const renderer = { info: { programs: [] }, compileAsync: async (root) => { root.traverse((o) => given.push(o)); } };
  const scene = new THREE.Scene();
  const effect = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.ShaderMaterial({ vertexShader: 'void main() {}', fragmentShader: 'void main() { discard; }', transparent: true, side: THREE.DoubleSide }));
  const first = effect();
  await prepare(renderer, [first], null, scene);
  assert.equal(given.length, 2);
  const spare = given.find((o) => o.material !== first.material);
  assert.ok(spare.isMesh && spare.geometry === first.geometry);
  for (const k of ['vertexShader', 'fragmentShader', 'transparent', 'side']) assert.equal(spare.material[k], first.material[k]);
  await prepare(renderer, [effect()], null, scene);
  assert.equal(given.length, 3, 'one spare is enough');
});

test('a browser that keeps its functions to itself still gets a game', () => {
  const watch = watchShaders(Object.freeze(fakeGl()));
  assert.deepEqual([watch.errors, watch.status], [[], []]);
  assert.deepEqual(watchShaders(null).errors, []);
});

test('a card that never answers holds a loading page only so long', async () => {
  const renderer = { info: { programs: [] }, compileAsync: () => new Promise(() => {}) };
  const from = Date.now();
  await prepare(renderer, [new THREE.Scene()], null, new THREE.Scene(), 30);
  assert.ok(Date.now() - from < 2000);
});
