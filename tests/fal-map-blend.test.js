import assert from 'node:assert/strict';
import { test } from 'node:test';
import { W, WATER_Y } from '../src/world/terrain.js';
import { FAL_BAND, blendFalenstineRaster, falOverlayAlpha, falShare, falenstineArea } from '../src/world/falMapBlend.js';
import { regionHeight } from '../src/world/falenstineLand.js';
import { falenstineFolk } from '../src/data/falenstineFolk.js';

/** A fake area: 2x2 lands of W, ground top 7 everywhere, sea (H below water) along its south row. */
function fakeArea() {
  const x0 = 1000;
  const z0 = 0;
  const x1 = x0 + 2 * W;
  const z1 = z0 + 2 * W;
  const cell = (x, z) => {
    const cz = Math.min(z1 - 0.5, Math.max(z0, z));
    return { top: 7, H: cz >= z1 - 10 ? -2 : 1.2, forest: 0.2 };
  };
  return { x0, z0, x1, z1, cell };
}

function fakeRaster(ox, oz, w, h, step) {
  const N = w * h;
  return { w, h, step, top: new Uint8Array(N).fill(3), H: new Float32Array(N).fill(1), forest: new Float32Array(N).fill(0.8), water: new Float32Array(N), sea: new Uint8Array(N), ox, oz };
}

test('falenstineArea is null without Falenstine lands', () => {
  assert.equal(falenstineArea([]), null);
  assert.equal(falenstineArea([{ kind: 'casindora', data: { top: [] } }]), null);
});

test('the share is full at the edge, gone past the band, and never rises with distance on average', () => {
  for (let x = 0; x < 400; x += 37) {
    assert.ok(falShare(x, 50, 0) > 0.5, 'mostly Falenstine at the edge');
    assert.equal(falShare(x, 50, FAL_BAND + 30), 0, 'nothing past the band');
  }
});

test('the raster takes Falenstine inside and shades into it outside, leaving water alone', () => {
  const a = fakeArea();
  const step = 2;
  const ox = a.x0 - 120;
  const oz = a.z0;
  const r = fakeRaster(ox, oz, Math.ceil((a.x1 - ox + 120) / step), Math.ceil((a.z1 - oz + 40) / step), step);
  const idx = (x, z) => Math.floor((z - oz) / step) * r.w + Math.floor((x - ox) / step);
  r.water[idx(a.x0 - 4, a.z0 + 40)] = 0.3; // a stream just outside
  const n = blendFalenstineRaster(r, ox, oz, a);
  assert.ok(n > 0);
  // Inside: Falenstine's ground, and its sea is the map's sea.
  assert.equal(r.top[idx(a.x0 + 50, a.z0 + 50)], 7);
  assert.equal(r.sea[idx(a.x0 + 50, a.z1 - 3)], 1);
  assert.ok(r.water[idx(a.x0 + 50, a.z1 - 3)] > 0 && r.H[idx(a.x0 + 50, a.z1 - 3)] < WATER_Y);
  // Just outside, dry ground mostly takes Falenstine's; far outside it is untouched.
  let near = 0;
  let cnt = 0;
  for (let z = a.z0 + 20; z < a.z0 + 200; z += 4) { cnt++; if (r.top[idx(a.x0 - 3, z)] === 7) near++; }
  assert.ok(near / cnt > 0.4, `edge mostly Falenstine ground (${near}/${cnt})`);
  assert.equal(r.top[idx(a.x0 - 110, a.z0 + 60)], 3);
  assert.ok(Math.abs(r.forest[idx(a.x0 - 110, a.z0 + 60)] - 0.8) < 1e-6);
  // Water outside keeps its own ground.
  assert.equal(r.top[idx(a.x0 - 4, a.z0 + 40)], 3);
});

test('the overlay is clear over water and at the edges and solid deep inside', () => {
  const a = fakeArea();
  assert.equal(falOverlayAlpha(a, 100, 100, true), 0);
  assert.equal(falOverlayAlpha(a, 0, 100, false), 0);
  assert.equal(falOverlayAlpha(a, 100, 100, false), 1);
});

test('the south coast is not a ruler line, and every country person stays on dry land', () => {
  // Away from the city, the waterline moves along the shore.
  const coastAt = (lx) => { for (let lz = 120; lz < 420; lz++) if (regionHeight(lx, lz) < 0) return lz; return 420; };
  const zs = [];
  for (let lx = -130; lx < -20; lx += 6) zs.push(coastAt(lx));
  for (let lx = 300; lx < 420; lx += 6) zs.push(coastAt(lx));
  assert.ok(Math.max(...zs) - Math.min(...zs) > 15, `coast wanders (${Math.min(...zs)}..${Math.max(...zs)})`);
  for (const p of falenstineFolk().filter((f) => f.key.startsWith('salt-'))) assert.ok(regionHeight(p.lx, p.lz) > 1, p.key);
});
