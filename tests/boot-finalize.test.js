import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { markPlayRun, playRestartNote, readPlayRun } from '../src/systems/playRun.js';

const world = readFileSync(new URL('../src/world/world.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

const method = (start, end) => {
  const a = world.indexOf(start);
  const b = world.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return world.slice(a, b);
};

// Run the actual two generator methods with a deterministic clock and mesh doubles.
// No browser, terrain generation, physical GPU or huge scenery allocations are
// needed to prove the scheduling, scratch release and placement order.
function finalizer() {
  let time = 0;
  const clock = { now: () => (time += 13) };
  class Mesh {
    constructor(geo, mat) { this.geometry = geo; this.material = mat; this.userData = {}; }
  }
  class InstancedMesh extends Mesh {
    constructor(geo, mat, count) { super(geo, mat); this.matrices = Array(count); this.instanceMatrix = {}; }
    setMatrixAt(i, m) { this.matrices[i] = m; }
    computeBoundingSphere() { this.bounded = true; }
  }
  class BufferGeometry { setAttribute() {} }
  class Points extends Mesh {}
  const three = { Mesh, InstancedMesh, BufferGeometry, BufferAttribute: class {}, ShaderMaterial: class {}, Points };
  const methods = method('  *flushInstances() {', '  /**\n   * Show landscape detail') + method('  *finalize() {', '  paintLandCanvas(data) {');
  const klass = new Function('THREE', 'performance', 'clearGateGrounds', 'bodyOf', 'wearGround',
    'DetailGrid', 'DETAIL_CHUNK', 'seedHash', 'spotSeed',
    'return class {' + methods + '}')(three, clock, () => [], (geo) => geo, () => {},
    class { add() {} }, 32, () => 0, () => 0);
  const group = { children: [], add(mesh) { this.children.push(mesh); } };
  const mat = { name: 'material' };
  const instance = new klass();
  Object.assign(instance, { group, mats: { solid: mat, cover: mat, glow: mat, window: mat },
    batches: new Map(), instances: new Map(), chunkMeshes: [], lightSpots: [], lands: [],
    copies: { add() {} }, leafRing: { add() {} } });
  return instance;
}

test('finalization cooperates with the loading budget and retains every mesh, transform and shadow flag', () => {
  const w = finalizer();
  const scratch = (name) => ({
    empty: false, p: [1], n: [2], c: [3], i: [4], s: [5], r: [6],
    toGeometry() { return { name, skin: this.s.slice(), rim: this.r.slice() }; },
  });
  const first = scratch('first');
  const second = scratch('second');
  const empty = { empty: true };
  w.batches.set('a', { solid: first, cover: second, glow: empty, window: empty });
  w.instances.set('a', { kind: 'solid', geo: { name: 'instance' }, matrices: ['m1', 'm2'] });
  w.instances.set('b', { kind: 'cover', geo: { name: 'detail' }, matrices: ['m3'], detail: { x: 0, z: 0 } });
  const build = w.finalize();
  assert.deepEqual(build.next().value, [0.881, 'Preparing scenery meshes']);
  assert.equal(w.chunkMeshes.length, 0);
  assert.equal(build.next().done, false);
  assert.equal(w.chunkMeshes.length, 1, 'the first expensive conversion yields before the second');
  for (const attr of ['p', 'n', 'c', 'i', 's', 'r']) assert.equal(first[attr], null, attr);
  assert.deepEqual(w.chunkMeshes[0].geometry.skin, [5], 'the geometry keeps the copied skin data');
  assert.deepEqual(w.chunkMeshes[0].geometry.rim, [6]);
  const markers = [];
  for (const step of build) if (step) markers.push(step);
  assert.deepEqual(markers, [[0.885, 'Instancing landscape details']]);
  assert.deepEqual(w.chunkMeshes.map((mesh) => mesh.geometry.name), ['first', 'second', 'instance', 'detail']);
  assert.deepEqual(w.chunkMeshes.map((mesh) => mesh.castShadow), [true, false, true, false]);
  assert.deepEqual(w.chunkMeshes.map((mesh) => mesh.receiveShadow), [true, true, true, true]);
  assert.deepEqual(w.chunkMeshes.slice(2).map((mesh) => mesh.matrices), [['m1', 'm2'], ['m3']]);
  assert.equal(w.instances.size, 0);
  assert.equal(w.batches.size, 0);
  assert.equal(w.group.children.length, 5, 'all four scenery meshes and the halo remain');
});

test('both continent builds yield through the finalizer and report the remaining stages', () => {
  const nor = method('  *noreldinSteps() {', '  *casindoraSteps() {');
  const cas = method('  *casindoraSteps() {', '  layInstances() {');
  for (const steps of [nor, cas]) {
    assert.match(steps, /Dressing the shores/);
    assert.match(steps, /Planting the meadows/);
    assert.match(steps, /Clearing gate approaches/);
    assert.match(steps, /yield\* this\.finalize\(\);/);
  }
  assert.match(world, /progress\(0\.89, 'Building the world map'\)/);
  assert.match(world, /progress\(0\.9, 'Finishing textures'\)/);
  assert.match(world, /this\.raise\(first, \{ progress, slice: 40 \}\)/);
});

test('restart reports retain the precise last boot checkpoint and selected graphics', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) };
  const checkpoint = { q: 'high', loadStep: 'Instancing landscape details', loadPct: 89, loadElapsedMs: 40000 };
  markPlayRun(storage, 'boot', checkpoint, 10000);
  assert.deepEqual(playRestartNote(readPlayRun(storage), 20000), { stage: 'boot', t: 10000, ...checkpoint, secs: 10 });
  assert.match(main, /this\.markRun\('boot', \{ loadStep: t, loadPct: Math\.round\(p \* 100\), loadElapsedMs:/);
  assert.match(main, /markRun\(stage, detail = \{\}\)/);
  assert.match(main, /pid: PAGE_ID,\s*\.\.\.detail,/);
});
