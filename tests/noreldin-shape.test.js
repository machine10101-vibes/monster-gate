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

test('the Silverleaf Rune Pit and all its ore stand on dry ground, off the road', async () => {
  const { SPECIAL_ORE_SITES } = await import('../src/data/specialOres.js');
  const site = SPECIAL_ORE_SITES.find((s) => s.type === 'rune');
  const d = byKind.silverleaf.data;
  const dry = (x, z) => d.H[Math.floor(z) * W + Math.floor(x)] > WATER_Y + 0.5;
  const [cx, cz] = site.center;
  for (const [x, z] of site.spots) assert.ok(dry(x, z), `rune rock at ${x},${z} is on dry ground`);
  // The pit's ring of boulders and its torches (gatherSite.js dressRunePit).
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const x = cx + Math.cos(a) * 10.2;
    const z = cz + Math.sin(a) * 10.2;
    assert.ok(dry(x, z), `the pit's rim at ${x.toFixed(1)},${z.toFixed(1)} is on dry ground`);
  }
  for (const [x, z] of site.spots) assert.ok(!(d.pathMask[Math.floor(z) * W + Math.floor(x)] > 0.3), 'no ore on the road');
});

test('a brook drawn to a pond runs into it: no bank of grass between the two waters', () => {
  // Each pair is a pond's middle and a spot halfway down a brook that the plan draws from that pond.
  const joins = [
    ['northleas', [78, 46], [104, 34]], ['northleas', [116, 30], [92, 40]],
    ['eastleas', [104, 34], [114, 58]], ['eastleas', [104, 88], [114, 58]],
    ['hayfield', [112, 112], [122, 84]], ['hayfield', [114, 36], [116, 56]],
    ['goldmead', [40, 112], [74, 118]], ['goldmead', [102, 112], [74, 118]],
  ];
  for (const [kind, pond, mid] of joins) {
    const d = byKind[kind].data;
    // Wade from the pond along water only; the brook's middle must be within two steps of where that reaches.
    const seen = new Uint8Array(W * W);
    const todo = [pond[1] * W + pond[0]];
    assert.ok(d.H[todo[0]] < WATER_Y, `${kind}: the pond is water`);
    seen[todo[0]] = 1;
    let best = Infinity;
    while (todo.length) {
      const i = todo.pop();
      const x = i % W;
      const z = (i - x) / W;
      best = Math.min(best, Math.hypot(x - mid[0], z - mid[1]));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= W) continue;
        const j = nz * W + nx;
        if (seen[j] || !(d.H[j] < WATER_Y)) continue;
        seen[j] = 1;
        todo.push(j);
      }
    }
    assert.ok(best <= 6, `${kind}: the brook near ${mid} is ${best.toFixed(1)} cells from the water of the pond at ${pond}`);
  }
});

test('walking east out of Goldmead the snow begins once, on a wandering line', () => {
  // Goldmead used to be frosted from its own side as well, so the walk went grass, snow, grass, snow.
  const gold = byKind.goldmead;
  let snowy = 0;
  for (let i = 0; i < W * W; i++) if (gold.data.top[i] === TILE.SNOW) snowy++;
  assert.equal(snowy, 0, 'no snow in Goldmead\'s own plan');
  const snow = byKind.snowfall;
  const top = snow.look.top;
  const first = [];
  for (let z = 20; z < W - 20; z++) {
    let x = 0;
    while (x < 45 && top[z * W + x] !== TILE.SNOW && top[z * W + x] !== TILE.FROST_GRASS) x++;
    if (x < 45) first.push(x);
  }
  const spread = Math.max(...first) - Math.min(...first);
  assert.ok(first.length > 80 && Math.min(...first) >= 6, 'meadow first, on every row');
  assert.ok(spread >= 18 && new Set(first).size >= 14, `the snow line wanders ${spread} cells`);
  // Roads, and the plan itself, are left as they were.
  for (let i = 0; i < W * W; i++) if (snow.data.pathMask[i] > 0.05) assert.equal(top[i], (snow.data.drawn?.top || snow.data.top)[i]);
});

test('a castle stands on dry ground, towers and all: the shared coast does not cut under it', async () => {
  const { VOLCANIC_SPECS } = await import('../src/world/volcanic.js');
  const { KEEP_HALF } = await import('../src/world/keeps.js');
  let castles = 0;
  for (const [kind, spec] of Object.entries(VOLCANIC_SPECS)) {
    if (!spec.keep) continue;
    castles++;
    const H = byKind[kind].data.H;
    const reach = KEEP_HALF + 4;
    let wet = 0;
    for (let z = spec.keep.cz - reach; z <= spec.keep.cz + reach; z++)
      for (let x = spec.keep.cx - reach; x <= spec.keep.cx + reach; x++) if (H[z * W + x] < WATER_Y + 0.4) wet++;
    assert.equal(wet, 0, `${kind}: ${wet} cells of the castle's footprint are in the water`);
  }
  assert.equal(castles, 2);
});
