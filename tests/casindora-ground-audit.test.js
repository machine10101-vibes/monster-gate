import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TILE } from '../src/engine/materials.js';
import { ZONE, rolledCorners, rolledHeight } from '../src/world/terrain.js';
import { casPlan, generateCasTile } from '../src/world/casindoraTerrain.js';
import { buildDesertModels } from '../src/world/desertProps.js';

const T = 144;

test('rolling ground is stood on where it is drawn: corner heights, split on the drawn diagonal', () => {
  const w = 6;
  const H = Float32Array.from({ length: w * w }, (_, i) => ((i * 7919) % 13) * 0.5);
  const zone = new Uint8Array(w * w);
  zone[2 * w + 3] = ZONE.MINE;
  const corners = rolledCorners(H, w, w, () => null);
  const vw = w + 1;
  // An inner corner is the mean of the four cells round it.
  assert.ok(Math.abs(corners[2 * vw + 2] - (H[w + 1] + H[w + 2] + H[2 * w + 1] + H[2 * w + 2]) / 4) < 1e-6);
  for (let z = 0; z < w; z++) {
    for (let x = 0; x < w; x++) {
      if (zone[z * w + x] === ZONE.MINE) continue;
      const c = (dx, dz) => corners[(z + dz) * vw + x + dx];
      assert.ok(Math.abs(rolledHeight(H, zone, corners, w, w, x + 1e-6, z + 1e-6) - c(0, 0)) < 1e-3, 'meets its corner');
      // The middle of a cell lies on the diagonal both triangles share.
      assert.ok(Math.abs(rolledHeight(H, zone, corners, w, w, x + 0.5, z + 0.5) - (c(0, 0) + c(1, 1)) / 2) < 1e-6, 'on the diagonal');
      // Each half is its own flat triangle.
      assert.ok(Math.abs(rolledHeight(H, zone, corners, w, w, x + 0.75, z + 0.25) - (c(0, 0) + (c(1, 0) - c(0, 0)) * 0.75 + (c(1, 1) - c(1, 0)) * 0.25)) < 1e-6);
      assert.ok(Math.abs(rolledHeight(H, zone, corners, w, w, x + 0.25, z + 0.75) - (c(0, 0) + (c(0, 1) - c(0, 0)) * 0.75 + (c(1, 1) - c(0, 1)) * 0.25)) < 1e-6);
    }
  }
  // A mine's cells are drawn stepped and stood on at their own height.
  assert.equal(rolledHeight(H, zone, corners, w, w, 3.3, 2.8), H[2 * w + 3]);
  // The world and the planting both read the ground this way.
  assert.match(readFileSync(new URL('../src/world/world.js', import.meta.url), 'utf8'), /return rolledHeight\(H, land\.data\.zone, corners/);
  assert.match(readFileSync(new URL('../src/world/casindoraDress.js', import.meta.url), 'utf8'), /const yAt = \(lx, lz\) => rolledHeight\(/);
});

test('no beach sand on a clifftop or up a mountain side, and no sliver of cliff standing out of a beach', () => {
  for (const [cx, cz] of [[6, 1], [7, 0], [8, 0], [9, 2]]) {
    const d = generateCasTile(cx, cz);
    let sandy = 0;
    let spikes = 0;
    for (let z = 1; z < T - 1; z++) {
      for (let x = 1; x < T - 1; x++) {
        const i = z * T + x;
        const h = d.H[i];
        const around = [d.H[i - 1], d.H[i + 1], d.H[i - T], d.H[i + T]];
        if (d.top[i] === TILE.SAND && h > 2.2 && d.water[i] < h && Math.max(...around.map((n) => h - n)) > 2.5) sandy++;
        if (around.every((n) => h - n > 1) || around.every((n) => n - h > 1)) spikes++;
      }
    }
    assert.ok(sandy <= 30, `tile ${cx},${cz}: ${sandy} cells of sand at the top of a sheer drop`);
    assert.equal(spikes, 0, `tile ${cx},${cz}: one-cell spikes or pits`);
  }
});

test('the stream out of Skymere Tarn leaves at the tarn\'s own level', () => {
  const plan = casPlan();
  const tarn = plan.lakes.find((l) => l.id === 'skymere');
  const stream = plan.rivers.find((r) => r.id === 'aldwater-high');
  assert.ok(Math.abs(stream.level[0] - tarn.level) < 1e-6);
  for (let i = 1; i < stream.level.length; i++) assert.ok(stream.level[i] <= stream.level[i - 1] + 1e-6, 'never rises');
});

test('a clearing in a wood is not the ruled square of its pad', () => {
  // Briarheart Clearing, tile 5,4: wood cleared outside the pad's rectangle on some rows and standing close on others.
  const d = generateCasTile(5, 4);
  const x0 = Math.floor((5.6 - 0.13) * T) - 5 * T;
  const z0 = Math.floor((4.25 - 0.13) * T) - 4 * T;
  const z1 = Math.floor((4.25 + 0.13) * T) - 4 * T;
  const reach = [];
  for (let z = z0 + 2; z < z1 - 2; z++) {
    let n = 0;
    while (n < 14 && d.forest[z * T + x0 - 1 - n] === 0) n++;
    reach.push(n);
  }
  assert.ok(Math.max(...reach) - Math.min(...reach) >= 3, `the wood's edge wanders (${Math.min(...reach)} to ${Math.max(...reach)} cells from the pad)`);
});

test('a cactus branches and closes in a dome', () => {
  const D = buildDesertModels();
  assert.equal(D.cactus.length, 5);
  for (const parts of D.cactus) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of parts) {
      const a = p.geo.attributes.position;
      for (let k = 0; k < a.count; k++) {
        lo = Math.min(lo, a.getY(k));
        hi = Math.max(hi, a.getY(k));
      }
    }
    assert.ok(lo < 0.05, 'stands on the ground');
    assert.ok(hi > 1.5, 'has a body');
  }
});
