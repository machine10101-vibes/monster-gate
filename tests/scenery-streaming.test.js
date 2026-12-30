import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { World } from '../src/world/world.js';
import { GroundCover, coverChunk } from '../src/world/groundCover.js';
import { DetailGrid } from '../src/world/sceneryGrid.js';
import { CoverQueue } from '../src/world/coverQueue.js';
import { CoverSlots } from '../src/world/coverSlots.js';
import { TILE } from '../src/engine/materials.js';
import { W } from '../src/world/terrain.js';

test('cleanup slices respect the deadline, a reversal and a teleport during a sweep', () => {
  const w = Object.create(World.prototype);
  w.group = new THREE.Group();
  const add = (x) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    m.position.x = x;
    w.group.add(m);
    return m;
  };
  const left = add(-49), right = add(49);
  for (let i = 0; i < 100; i++) add(10);
  w.parkBeyond(0, 0, 50);
  w.beginCleanup();
  w.cleanAround(22, 0, 0);
  assert.equal(w.cleanup.at, 0);
  w.cleanAround(-22, 0, Infinity);
  assert.equal(left.parent, w.group);
  assert.equal(right.parent, null);
  w.revealAround(49, 0, 0);
  assert.equal(right.parent, w.group, 'underfoot before a draw even at zero budget');
  w.beginCleanup();
  w.streamAround(-49, 0, 5, 10000);
  assert.equal(w.cleanup, null);
  assert.equal(left.parent, w.group);
  assert.equal(w.parked.length, 101);
  w.streamAround(0, 0, 50, 10000);
  assert.equal(w.parked.length, 0);
  assert.equal(w.group.children.length, 102);
});

test('negative coordinates, remote photos and changes in radius match the full detail pass', () => {
  const grid = new DetailGrid(48);
  const items = [];
  for (let x = -504; x < 520; x += 48) {
    for (let z = -504; z < 520; z += 48) {
      const m = { x, z };
      items.push(m);
      grid.add(m, m);
      grid.add({}, m);
    }
  }
  for (const [px, pz, r] of [[0, 0, 134], [23, -42, 88], [450, 502, 142], [23, -42, 88], [-151, 200, 250]]) {
    grid.follow(px, pz, r);
    for (const m of items) assert.equal(m.visible, (px - m.x)**2 + (pz - m.z)**2 < r*r);
  }
  const extra = {};
  grid.add(extra, { x: -168, z: 216 });
  assert.equal(extra.visible, true);
});

test('incremental GPU uploads retain every selected instance through turnarounds and saturation', () => {
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(128 * 8), 8);
  const slots = new CoverSlots(buffer);
  const chunks = Array.from({ length: 38 }, (_, id) => ({
    blade: Float32Array.from({ length: ((id * 79) % 23) * 8 }, (_, j) => id * 1000 + j),
  }));
  const gpu = new Float32Array(buffer.array.length);
  for (let step = 0; step < 200; step++) {
    const show = chunks.filter((_, i) => (i * 13 + step * 7) % 37 < step % 31);
    if (step % 3 === 0) show.reverse();
    const expected = [];
    for (const { blade } of show) {
      if (expected.length + blade.length > gpu.length) break;
      expected.push(...blade);
    }
    const n = slots.update(show, 'blade');
    assert.equal(n * 8, expected.length);
    for (const { start, count } of buffer.updateRanges) {
      gpu.set(buffer.array.subarray(start, start + count), start);
    }
    buffer.clearUpdateRanges();
    const sorted = (a) => Array.from({ length: n }, (_, i) => Array.from(a.slice(i*8, i*8+8))).sort((a, b) => a[0]-b[0]);
    assert.deepEqual(sorted(gpu), sorted(expected));
    slots.update(show, 'blade');
    assert.equal(buffer.updateRanges.length, 0);
  }
});

function meadow() {
  const n = W * W;
  const data = { H: new Float32Array(n).fill(2), zone: new Uint8Array(n), top: new Uint8Array(n).fill(TILE.GRASS),
    tint: new Float32Array(n * 3).fill(1), forest: new Float32Array(n).fill(0.3) };
  return { x0: 0, z0: 0, data };
}

test('worker pieces match foreground generation including blended ground, slopes and obstacles', () => {
  const land = meadow();
  land.shift = new Float32Array((W + 1)**2 * 2).fill(0.107);
  land.look = { ...land.data, tint: land.data.tint.map(() => 0.85) };
  for (let i = 0; i < W * W; i += 9) land.data.H[i] += 0.35;
  const blocked = (x, z) => x % 1 < 0.5 || z % 2 < 0.1;
  const cover = new GroundCover({ landAt: () => land });
  cover.blocked = blocked;
  const worker = { postMessage(job) { this.job = structuredClone(job); }, terminate() {} };
  const q = new CoverQueue(() => worker);
  const next = () => q.advance(cover, 72, 72, 34, { x: 12, z: 0 }, 8, 1);
  next();
  const { id, x, z, snapshot } = worker.job;
  assert.ok(x > 9, 'predicts the mounted direction');
  const pieces = coverChunk(snapshot, x, z, { precision: Float64Array });
  worker.onmessage({ data: { id, pieces } });
  next();
  const expected = coverChunk(land, x, z, { blocked });
  assert.ok(expected.blade.length);
  assert.equal(cover.chunks.has(id), false);
  assert.deepEqual(cover.prepared.get(id).chunk, expected);
  q.stop();
  cover.dispose();
});

test('a refused or stale worker never blocks visible terrain or overwrites the current tile', () => {
  const land = meadow();
  let current = land;
  const world = { quality: { id: 'high' }, landAt: () => current, free: () => true };
  const cover = new GroundCover(world, () => { throw Error('disabled'); });
  for (let i = 0; i < 40; i++) cover.follow(72, 72);
  assert.ok(cover.whole && cover.meshes.blade.mesh.visible);
  const worker = { postMessage(job) { this.job = job; }, terminate() {} };
  const q = new CoverQueue(() => worker);
  const advance = () => q.advance(cover, 72, 72, 34, { x: -14, z: 0 }, 8, 1);
  advance();
  const { id } = worker.job;
  current = meadow();
  worker.onmessage({ data: { id, pieces: {} } });
  advance();
  assert.ok(!cover.prepared.has(id));
  worker.onerror();
  assert.equal(q.pending.size, 0);
  cover.dispose();
});

test('ahead-of-time completion cannot advance visibility or change which chunks stay cached', () => {
  const land = meadow();
  const world = { quality: { id: 'high' }, landAt: () => land, free: () => true };
  const baseline = new GroundCover(world);
  const ahead = new GroundCover(world);
  for (let x = 4; x <= 12; x++) {
    const pieces = coverChunk(land, x, 9, { precision: Float64Array });
    ahead.cachePieces(x + ',9', pieces, land, 1);
  }
  for (let i = 0; i < 32; i++) {
    const x = i < 25 ? 72 + i * 0.1 : 105 - (i - 25) * 5;
    baseline.follow(x, 72);
    ahead.follow(x, 72);
    assert.equal(ahead.whole, baseline.whole);
    assert.deepEqual([...ahead.chunks.keys()], [...baseline.chunks.keys()]);
    for (const kind of ['blade', 'leaf', 'stone']) {
      const actual = ahead.meshes[kind], expected = baseline.meshes[kind];
      assert.equal(actual.mesh.geometry.instanceCount, expected.mesh.geometry.instanceCount);
      assert.deepEqual(actual.slots.buffer.array, expected.slots.buffer.array);
    }
  }
  assert.equal(ahead.prepared.size, 0);
  baseline.dispose();
  ahead.dispose();
});
