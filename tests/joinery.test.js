import assert from 'node:assert/strict';
import test from 'node:test';
import { VoxelModel } from '../src/engine/voxel.js';
import { greedyBuild } from '../src/engine/greedyMesh.js';
import { SKIN, stuffOf } from '../src/engine/skins.js';
import { Joiner, pieces } from '../src/world/joinery.js';
import * as F from '../src/world/furnish.js';
import * as M from '../src/world/models.js';

const NEEDS = { position: 3, normal: 3, color: 3 };

/** A part the world can draw: whole, finite, its faces turned outward and lit from that side. */
function sound(geo, name, skinned = true) {
  const n = geo.attributes.position.count;
  assert.ok(n > 0, `${name}: empty`);
  for (const [key, size] of Object.entries(skinned ? { ...NEEDS, aSkin: 3, aRim: 4 } : NEEDS)) {
    const a = geo.attributes[key];
    assert.ok(a && a.itemSize === size && a.count === n, `${name}: ${key}`);
    assert.ok(a.array.every(Number.isFinite), `${name}: ${key} holds a number that is none`);
  }
  const p = geo.attributes.position.array;
  const q = geo.attributes.normal.array;
  const idx = geo.index.array;
  let wrong = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const n1 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n1);
    if (l < 1e-9) continue;
    if ((n1[0] * q[a] + n1[1] * q[a + 1] + n1[2] * q[a + 2]) / l < -0.05) wrong++;
  }
  assert.ok(wrong <= idx.length / 3 / 50, `${name}: ${wrong} faces are lit from behind`);
}

test('every shared fitting is whole, finite and stands where it is put', () => {
  for (const name of ['barrel', 'crate', 'sack', 'wheel', 'skull', 'sword', 'shield', 'kite', 'banner', 'pennant', 'ropeCoil', 'figure', 'plinth', 'column', 'pot', 'bucket', 'table', 'book', 'anvil']) {
    const K = new Joiner(3);
    K.in([10, 2, -4], 0.7, () => F[name](K, {}));
    const [part] = pieces(K);
    sound(part.geo, name);
    const c = part.geo.boundingBox;
    assert.ok(Math.abs((c.min.x + c.max.x) / 2 - 10) < 1.2 && Math.abs((c.min.z + c.max.z) / 2 + 4) < 1.2, `${name} strays from its place`);
  }
  for (const name of ['lantern', 'brazier']) {
    const [K, G] = [new Joiner(1), new Joiner(1)];
    F[name](K, G, {});
    assert.deepEqual(pieces(K, G).map((p) => p.kind), ['solid', 'glow']);
  }
});

test('the same seed builds the same piece for every player', () => {
  for (const build of [() => M.buildHouse({ w: 6, d: 6, wh: 28, seed: 1, sign: 'GUILD', bigDoor: true }), () => M.buildStall(2), () => M.buildOrcHut(3), () => M.buildGate()]) {
    const [a, b] = [build(), build()];
    assert.equal(a.length, b.length);
    a.forEach((p, i) => assert.deepEqual(p.geo.attributes.position.array, b[i].geo.attributes.position.array));
  }
});

test('village and camp pieces keep the room they always took', () => {
  // [builder, half width x, height, half depth z] of the models they replaced, in metres.
  const was = [
    [() => M.buildCrate(1), 0.375, 0.75, 0.375], [() => M.buildBarrel(1), 0.39, 0.75, 0.39], [() => M.buildHay(1), 0.56, 0.69, 0.38],
    [() => M.buildTorch(1), 0.13, 1.94, 0.13], [() => M.buildStreetLamp(1), 0.19, 2.88, 0.19], [() => M.buildStall(1), 2, 3.8, 1.4],
    [() => M.buildGate(), 3.25, 8.13, 1.13], [() => M.buildForge(), 1, 2.5, 0.56], [() => M.buildForestBridge(87), 10.5, 6.38, 4.13],
    [() => M.buildHouse({ w: 6, d: 6, wh: 28, seed: 1, sign: 'GUILD', bigDoor: true, pitch: 1.15 }), 3.38, 7.5, 3.5],
    [() => M.buildOrcHut(1, 'long'), 1.88, 2.19, 1.38], [() => M.buildOrcSpike(1), 0.25, 2.38, 0.25], [() => M.buildOrcBanner(1), 0.63, 3.88, 0.38],
  ];
  for (const [build, x, y, z] of was) {
    const lo = [9e9, 9e9, 9e9];
    const hi = [-9e9, -9e9, -9e9];
    for (const p of build()) {
      sound(p.geo, `${build}`, p.kind === 'solid');
      p.geo.computeBoundingBox();
      p.geo.boundingBox.min.toArray().forEach((v, i) => { lo[i] = Math.min(lo[i], v); });
      p.geo.boundingBox.max.toArray().forEach((v, i) => { hi[i] = Math.max(hi[i], v); });
    }
    assert.ok(lo[1] > -0.25, `${build}: sinks to ${lo[1]}`);
    assert.ok(Math.abs(hi[1] - y) < 0.12 + y * 0.06, `${build}: ${hi[1]} high, was ${y}`);
    for (const [k, w] of [[0, x], [2, z]]) assert.ok(Math.max(-lo[k], hi[k]) < w * 1.2 + 0.4, `${build}: reaches ${lo[k]}..${hi[k]}, was ${w}`);
  }
});

test('voxel models are drawn as whole boards that know what they are made of', () => {
  const m = new VoxelModel(6, 24, 6);
  m.box(0, 0, 0, 4, 24, 4, 0x6b4325);
  const { solid } = greedyBuild(m, 0.0625, 2, 0, 2);
  assert.ok(solid.index.count / 3 <= 24, `a post takes ${solid.index.count / 3} triangles`);
  sound(solid, 'post');
  assert.equal(stuffOf(0x6b4325), SKIN.WOOD);
  assert.ok(Array.from({ length: solid.attributes.aSkin.count }, (_, i) => solid.attributes.aSkin.getZ(i)).includes(SKIN.WOOD));
});
