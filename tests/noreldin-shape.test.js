// The shape of Noreldin as a whole: its shores, and the roads where one land hands over to the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTile, W, WATER_Y } from '../src/world/terrain.js';
import { STARTER, TILES } from '../src/world/tiles.js';
import { openSouthPass, generateSouthford, SOUTH_Z } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { openRingPasses, openValeSides, generateRing } from '../src/world/ring.js';
import { blendLandBorders } from '../src/world/landBlend.js';
import { TILE } from '../src/engine/materials.js';

const oak = generateTile(STARTER);
openSouthPass(oak);
openRingPasses(oak);
const northEdge = new Float32Array(W);
for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
const south = generateSouthford(northEdge);
openValeSides(south);
openSouthfordDesert(south);
const lands = [
  { kind: 'oakhollow', x0: 0, z0: 0, data: oak },
  { kind: 'southford', x0: 0, z0: SOUTH_Z, data: south, tileId: TILES.find((t) => t.kind === 'southford').id },
  ...generateRing(oak, south),
];
blendLandBorders(lands);
const at = new Map(lands.map((l) => [`${l.x0},${l.z0}`, l]));
const byKind = Object.fromEntries(lands.map((l) => [l.kind, l]));
const SIDES = [
  ['w', -W, 0, (k) => k * W],
  ['e', W, 0, (k) => k * W + W - 1],
  ['n', 0, -W, (k) => k],
  ['s', 0, W, (k) => (W - 1) * W + k],
];

test('no land stops square on a tile line that faces the open sea', () => {
  const cuts = [];
  for (const land of lands) {
    for (const [side, dx, dz, cell] of SIDES) {
      if (at.has(`${land.x0 + dx},${land.z0 + dz}`)) continue;
      let dry = 0;
      for (let k = 0; k < W; k++) if (land.data.H[cell(k)] >= WATER_Y) dry++;
      if (dry) cuts.push(`${land.kind} ${side}: ${dry} cells`);
    }
  }
  assert.deepEqual(cuts, []);
});

test('a road keeps its place across the border between two lands', () => {
  const road = (land, i) => land.data.pathMask[i] > 0 || land.data.top[i] === TILE.PATH;
  const jogs = [];
  for (const a of lands) {
    for (const [axis, b] of [['x', at.get(`${a.x0 + W},${a.z0}`)], ['z', at.get(`${a.x0},${a.z0 + W}`)]]) {
      if (!b) continue;
      // Cells of the border where one side is road and the other is not, in runs: a wider road on one side makes a
      // run of a cell or two, a road that arrives beside the one it should meet makes a longer one.
      let run = 0;
      for (let k = 0; k <= W; k++) {
        const ia = axis === 'x' ? k * W + W - 1 : (W - 1) * W + k;
        const ib = axis === 'x' ? k * W : k;
        if (k < W && road(a, ia) !== road(b, ib)) run++;
        else {
          if (run > 2) jogs.push(`${a.kind} / ${b.kind} at ${k - run}: ${run} cells`);
          run = 0;
        }
      }
    }
  }
  assert.deepEqual(jogs, []);
});

test("Gilantre's west road is one road wide, not the width of its drawbridge", () => {
  const nw = byKind.gilantreNw;
  const sw = byKind.gilantreSw;
  // The road runs west from the moat along the line between the two western quarters.
  for (let x = 6; x <= 80; x += 2) {
    let wide = 0;
    for (let z = W - 20; z < W; z++) if (nw.data.top[z * W + x] === TILE.PATH) wide++;
    for (let z = 0; z < 20; z++) if (sw.data.top[z * W + x] === TILE.PATH) wide++;
    assert.ok(wide >= 3 && wide <= 5, `road is ${wide} cells wide at x=${x}`);
  }
});
