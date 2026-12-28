import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buildElementalModel, carveElemental, hasElemental } from '../src/world/elementalModels.js';

/** A fresh copy of the shop and the models, as on a screen that has carved nothing yet. */
async function shop(tag, Worker) {
  const had = globalThis.Worker;
  const now = performance.now;
  if (Worker) globalThis.Worker = Worker;
  else delete globalThis.Worker;
  const S = await import(`../src/world/elementalShop.js?${tag}`);
  return { ...S, end() { performance.now = now; if (had) globalThis.Worker = had; else delete globalThis.Worker; } };
}

test('an elemental that crossed from the worker is the very one carved here', async () => {
  const there = await import('../src/world/elementalModels.js?there');
  const numbers = (models) => {
    const out = [];
    models.buildElementalModel('frost').root.traverse((o) => {
      if (!o.geometry) return;
      o.geometry.computeBoundingSphere();
      const { index, attributes, boundingSphere: { center, radius } } = o.geometry;
      const list = Object.entries({ index, ...attributes }).map(([id, a]) => [id, a.itemSize, a.normalized, a.array.constructor.name, createHash('sha1').update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength)).digest('hex')]);
      out.push([o.position.toArray(), o.parent.position.toArray(), o.castShadow, list, center.toArray(), radius]);
    });
    return out;
  };
  const shapes = structuredClone(carveElemental('frost'));
  assert.equal(there.hasElemental('frost'), false);
  there.takeElemental('frost', shapes);
  assert.equal(there.hasElemental('frost'), true);
  const want = numbers({ buildElementalModel });
  assert.ok(want.length > 10);
  assert.deepEqual(numbers(there), want);
});

test('one worker is asked once for each kind and sent home when it has brought them all', async () => {
  const sent = [];
  let hired = 0;
  let gone = 0;
  let last = null;
  const S = await shop('worker', class {
    constructor() { hired++; last = this; }
    postMessage(m) { sent.push(m.name); }
    terminate() { gone++; }
  });
  try {
    assert.equal(S.orderElemental('magma'), true);
    assert.equal(S.prepareElemental('magma', 1e9), false, 'it waits for the worker and holds no frame');
    assert.deepEqual([sent, hired, gone, hasElemental('magma')], [['magma'], 1, 0, false]);
    const shape = carveElemental('frost');
    last.onmessage({ data: { name: 'magma', shapes: { tris: 1, list: shape.list.filter((s) => s.part === 'torso') } } });
    assert.equal(S.prepareElemental('magma'), true);
    assert.deepEqual([sent.length, hired, gone], [1, 1, 1]);
  } finally {
    S.end();
  }
});

test('a worker that is refused, fails or goes quiet is done without', async () => {
  const carvedHere = (S, kind) => { for (let i = 0; i < 500; i++) if (S.prepareElemental(kind, 1e9)) return true; return false; };
  let S = await shop('none');
  try {
    assert.equal(S.orderElemental('storm'), false);
    assert.equal(S.prepareElemental('storm', 0), false, 'a little at a time');
  } finally { S.end(); }
  S = await shop('refused', class { constructor() { throw new Error('no'); } });
  try { assert.equal(S.orderElemental('storm'), false); } finally { S.end(); }
  let last = null;
  let gone = 0;
  class Quiet { constructor() { last = this; } postMessage() {} terminate() { gone++; } }
  S = await shop('broken', Quiet);
  try {
    assert.equal(S.orderElemental('storm'), true);
    last.onerror();
    assert.deepEqual([S.orderElemental('storm'), gone], [false, 1]);
  } finally { S.end(); }
  S = await shop('quiet', Quiet);
  try {
    S.orderElemental('storm');
    assert.equal(S.prepareElemental('storm', 1e9), false);
    const later = performance.now() + S.PATIENCE + 1;
    performance.now = () => later;
    assert.equal(carvedHere(S, 'storm'), true);
    assert.equal(gone, 2);
  } finally { S.end(); }
});
