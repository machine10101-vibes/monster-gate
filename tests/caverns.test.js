import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { buildCasDen } from '../src/world/casindoraDens.js';
import { buildBlackrockDelve } from '../src/world/blackrockDelve.js';
import { CAS_DENS } from '../src/data/casindoraDens.js';

/**
 * The four caverns whose land is drawn by src/world/cavernLand.js and dressed by src/world/cavernDen.js: the Durnhal Deeps, the
 * Falenstine Sewers, the Copperhold Deep Mine and the Blackrock Delve.
 */
const ctx = new Proxy({}, {
  get: (t, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : t[k] ?? (() => ({ addColorStop() {} }))),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };

function enter(kind) {
  const mat = new THREE.MeshBasicMaterial();
  const world = { group: new THREE.Group(), mats: { terrain: mat, glow: mat, window: mat, solid: mat }, models: {}, circle() {} };
  const den = kind === 'blackrock' ? buildBlackrockDelve(world, buildCasDen) : buildCasDen(world, CAS_DENS[kind]);
  den.prepare();
  return den;
}

for (const kind of ['deeps', 'sewers', 'mine', 'blackrock']) {
  const def = CAS_DENS[kind];
  test(`${def.name}: ground lies under every step, close to the height a hunter stands at, and faces up`, () => {
    const den = enter(kind);
    const cover = new Map();
    const done = new Set();
    den.group.traverse((o) => {
      if (!o.name.startsWith(`${def.kind}-ground`)) return;
      const P = o.geometry.attributes.position;
      const I = o.geometry.index;
      done.add(o.name);
      for (let k = 0; k < I.count; k += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => [P.getX(I.getX(k + q)), P.getY(I.getX(k + q)), P.getZ(I.getX(k + q))]);
        assert.ok([...a, ...b, ...c].every(Number.isFinite));
        const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
        assert.ok(up > -1e-6, `face ${k / 3} is not folded over`);
        const [x, z] = [(a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3];
        if ([a, b, c].some((v) => Math.abs(v[1] - den.heightAt(x, z)) > 0.5)) continue;
        const cell = `${Math.floor(x)},${Math.floor(z)}`;
        cover.set(cell, (cover.get(cell) ?? 0) + up / 2);
      }
    });
    assert.ok(done.size, 'its land is there');
    let stood = 0;
    for (let z = den.origin.z; z < den.origin.z + den.d; z++) for (let x = den.origin.x; x < den.origin.x + den.w; x++) {
      if (!den.walkable(x + 0.5, z + 0.5)) continue;
      stood++;
      assert.ok((cover.get(`${x},${z}`) ?? 0) > 0.6, `ground under ${x}, ${z}: ${cover.get(`${x},${z}`)}`);
    }
    assert.ok(stood > 800, `${stood} cells`);
  });

  test(`${def.name}: no rock between the camera and a hunter is tall enough to hide them`, () => {
    const den = enter(kind);
    for (let z = den.origin.z; z < den.origin.z + den.d; z++) for (let x = den.origin.x; x < den.origin.x + den.w; x++) {
      if (!den.walkable(x + 0.5, z + 0.5)) continue;
      const y = den.heightAt(x + 0.5, z + 0.5);
      // The camera stands south of them, some fifteen metres back and twelve up.
      for (let d = 4; d < 14 && z + d < den.origin.z + den.d; d++) assert.ok(den.heightAt(x + 0.5, z + d + 0.5) - y < 1.6 + d * 0.8, `rock ${d} m south of ${x}, ${z}: ${den.heightAt(x + 0.5, z + d + 0.5) - y}`);
    }
  });

  test(`${def.name} is the same every time it is built`, () => {
    const mark = (den) => den.group.children.map((o) => [o.name, o.geometry?.attributes.position?.count ?? 0, ...(o.instanceMatrix ? [...o.instanceMatrix.array].map((v) => Math.round(v * 100)) : [])].join()).join('|');
    assert.equal(mark(enter(kind)), mark(enter(kind)));
  });
}
