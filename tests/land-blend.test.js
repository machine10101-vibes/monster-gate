import test from 'node:test';
import assert from 'node:assert/strict';
import { blendLandBorders, blendIntoDrawn, drawnData, BLEND_BAND } from '../src/world/landBlend.js';
import { W, ZONE } from '../src/world/terrain.js';
import { TILE } from '../src/engine/materials.js';
import { groundAt } from '../src/world/casindoraTerrain.js';

const mk = (x0, z0, top, tint) => {
  const n = W * W;
  const data = {
    H: new Float32Array(n).fill(3),
    zone: new Uint8Array(n).fill(ZONE.FIELD),
    top: new Uint8Array(n).fill(top),
    tint: new Float32Array(n * 3),
    forest: new Float32Array(n).fill(top === TILE.SNOW ? 0 : 0.9),
  };
  for (let i = 0; i < n; i++) data.tint.set(tint, i * 3);
  return { x0, z0, data };
};
const tintAt = (land, x, z) => Array.from(drawnData(land).tint.slice((z * W + x) * 3, (z * W + x) * 3 + 3));
// Border cells sit half a cell from the line, so the two sides agree to within a hair (about 1e-4).
const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);

test('two grass lands meet in one shade on the border and keep their own colour deep inside', () => {
  const a = mk(0, 0, TILE.GRASS, [0.6, 1, 0.4]);
  const b = mk(W, 0, TILE.GRASS, [0.9, 0.9, 0.6]);
  blendLandBorders([a, b]);
  for (const z of [0, 40, 70, 143]) {
    const ea = tintAt(a, W - 1, z);
    const eb = tintAt(b, 0, z);
    assert.ok(close(ea, eb), `border cells match at z ${z}: ${ea} vs ${eb}`);
  }
  assert.ok(close(tintAt(a, W - 1 - BLEND_BAND - 2, 70), [0.6, 1, 0.4]));
  assert.ok(close(tintAt(b, BLEND_BAND + 2, 70), [0.9, 0.9, 0.6]));
});

test('blending never changes a land\'s own data, only how it is drawn', () => {
  const a = mk(0, 0, TILE.GRASS, [0.6, 1, 0.4]);
  const c = mk(0, W, TILE.SNOW, [1, 1, 1]);
  blendLandBorders([a, c]);
  assert.ok(a.data.top.every((t) => t === TILE.GRASS));
  assert.ok(c.data.top.every((t) => t === TILE.SNOW));
  assert.equal(a.data.tint[((W - 1) * W + 5) * 3], Math.fround(0.6));
  assert.ok(a.look && c.look);
});

test('grass and snow meet on a wandering line with each kind crossing the border', () => {
  const a = mk(0, 0, TILE.GRASS, [0.6, 1, 0.4]);
  const c = mk(0, W, TILE.SNOW, [1, 1, 1]);
  blendLandBorders([a, c]);
  const countRow = (land, tile, z) => {
    let n = 0;
    for (let x = 0; x < W; x++) if (drawnData(land).top[z * W + x] === tile) n++;
    return n;
  };
  const snowEdge = countRow(a, TILE.SNOW, W - 1);
  const grassEdge = countRow(c, TILE.GRASS, 0);
  assert.ok(snowEdge > 0 && snowEdge < W, `some snow, not all, on grass land's edge row (${snowEdge})`);
  assert.ok(grassEdge > 0 && grassEdge < W, `some grass, not all, on snow land's edge row (${grassEdge})`);
  // Fewer cells cross the deeper in you go, and none past the band.
  assert.ok(countRow(a, TILE.SNOW, W - 1 - 30) <= snowEdge);
  assert.equal(countRow(a, TILE.SNOW, W - 1 - BLEND_BAND), 0);
});

test('a land streamed in later takes on the drawn neighbour\'s ground at the border, leaving that one alone', () => {
  const fal = mk(2016, 0, TILE.GRASS, [0.7, 1, 0.5]);
  const tile = mk(2016 - W, 0, TILE.GRASS, [0.5, 0.8, 0.3]);
  blendIntoDrawn(tile, (x, z) => (x === fal.x0 && z === fal.z0 ? fal : null));
  assert.equal(fal.look, undefined);
  for (const z of [0, 70, 143]) assert.ok(close(tintAt(tile, W - 1, z), [0.7, 1, 0.5]));
  assert.ok(close(tintAt(tile, W - 1 - BLEND_BAND - 2, 70), [0.5, 0.8, 0.3]));
});

test('Casindora biomes meet in a mottled band instead of switching on one line', () => {
  // Walk east across the volcano / snow border north of Falenstine (world z -470, x 2100 to 2500, in the
  // generator's own coordinates) and count how often the surface biome flips.
  const Z = 250;
  let flips = 0;
  let prev = null;
  const seen = new Set();
  for (let X = 2100 - 1152; X < 2500 - 1152; X++) {
    const c = groundAt(X, Z).code;
    seen.add(c);
    if (prev && c !== prev) flips++;
    prev = c;
  }
  assert.ok(seen.size >= 2, `the walk crosses a border (${[...seen]})`);
  assert.ok(flips > 2, `the border is ragged, not one switch (${flips} flips)`);
});
