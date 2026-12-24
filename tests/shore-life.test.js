// Life at the water's edge across Noreldin (src/world/shoreLife.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readShores, dressShores } from '../src/world/shoreLife.js';
import { generateTile, W, WATER_Y, ZONE } from '../src/world/terrain.js';
import { STARTER, TILES } from '../src/world/tiles.js';
import { openSouthPass, generateSouthford, SOUTH_Z } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { openRingPasses, openValeSides, generateRing } from '../src/world/ring.js';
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
const byKind = Object.fromEntries(lands.map((l) => [l.kind, l]));
const N = 10 * W;
const cell = (x, z) => (Math.floor(z) + 5 * W) * N + Math.floor(x) + 4 * W;

function fakeWorld() {
  const put = [];
  const model = (name, n) => Array.from({ length: n }, (_, k) => ({ name, k }));
  const landAt = (x, z) => lands.find((l) => x >= l.x0 && x < l.x0 + W && z >= l.z0 && z < l.z0 + W) || null;
  return {
    put, lands, fishSpots: [],
    models: { cattails: model('cattail', 3), reeds: model('reed', 3), lily: model('lily', 3), pebbles: model('stone', 4), pebblesSand: model('stone', 2), pebblesDark: model('stone', 2), driftwood: model('driftwood', 3), beachFinds: model('find', 7), seaweed: model('wrack', 2) },
    landAt,
    free: () => true,
    onDock: () => false,
    waterDepthAt(x, z) {
      const l = landAt(x, z);
      return l ? Math.max(0, 0.28 - l.data.H[(Math.floor(z) - l.z0) * W + Math.floor(x) - l.x0]) : 0;
    },
    putAt(parts, x, z, rotY, scale, opts) { put.push({ name: parts.name, x, z, opts }); },
  };
}

const S = readShores(lands);

test('the sea is the sea and a pond is a pond, wherever they lie', () => {
  // The far corner of the map: open sea, as is the water off Hellspire's coast. Northleas's pond, far inland: fresh.
  assert.equal(S.wet[cell(6 * W - 10, -5 * W + 10)], 2);
  const hell = byKind.hellspire;
  let sea = 0;
  for (let i = 0; i < W * W; i++) if (S.wet[cell(hell.x0 + (i % W), hell.z0 + ((i / W) | 0))] === 2) sea++;
  assert.ok(sea > 5000, `Hellspire's sea: ${sea} cells`);
  const north = byKind.northleas;
  assert.equal(S.wet[cell(north.x0 + 78, north.z0 + 46)], 1, 'a pond');
  // A brook that runs between two ponds is fresh along its whole length.
  const gold = byKind.goldmead;
  for (let x = 44; x < 100; x += 4) for (let z = 108; z < 124; z++) {
    if (gold.data.H[z * W + x] < WATER_Y) assert.equal(S.wet[cell(gold.x0 + x, gold.z0 + z)], 1, `brook at ${x},${z}`);
  }
  // Every wet cell inside a land is one or the other, and every dry one is neither.
  for (const l of lands) for (let i = 0; i < W * W; i += 7) {
    const g = cell(l.x0 + (i % W), l.z0 + ((i / W) | 0));
    const wet = l.data.H[i] < WATER_Y && l.data.top[i] !== TILE.LAVA && l.data.zone[i] !== ZONE.MINE && !l.data.dry?.[i];
    assert.equal(S.wet[g] > 0, wet);
  }
});

test('fresh water gets reeds, stones and lilies; beaches get the tide\'s leavings; none of it blocks a step', () => {
  const world = fakeWorld();
  const done = dressShores(world);
  assert.ok(done.stands > 400, `stands of cattail and reed: ${done.stands}`);
  assert.ok(done.lilies > 80, `lily pads: ${done.lilies}`);
  assert.ok(done.stones > 150, `stones: ${done.stones}`);
  assert.ok(done.wrack > 150 && done.finds > 150 && done.driftwood > 15, `wrack ${done.wrack}, finds ${done.finds}, driftwood ${done.driftwood}`);
  assert.ok(world.put.length < 9000, `kept light: ${world.put.length} things on the whole continent`);
  for (const p of world.put) {
    assert.ok(p.opts.cover && p.opts.detail, 'cover only, drawn near the hunter');
    const g = cell(p.x, p.z);
    const land = world.landAt(p.x, p.z);
    const i = (Math.floor(p.z) - land.z0) * W + Math.floor(p.x) - land.x0;
    if (p.name === 'lily') {
      assert.equal(S.wet[g], 1, 'lilies float on fresh water');
      assert.notEqual(land.kind, 'oakhollow');
    } else {
      assert.equal(S.wet[g], 0, `${p.name} stands on dry ground`);
      assert.ok(!(land.data.pathMask?.[i] > 0.05), `${p.name} off the road`);
      assert.ok(![ZONE.TOWN, ZONE.FARM, ZONE.GATE, ZONE.MINE].includes(land.data.zone[i]), `${p.name} out of town`);
    }
    if (p.name === 'wrack' || p.name === 'find' || p.name === 'driftwood') assert.equal(S.sea[g], 1, `${p.name} lies by the sea`);
    if (p.name === 'cattail' || p.name === 'reed') {
      assert.equal(S.sea[g], 0, 'reeds grow by fresh water');
      assert.ok(![TILE.SNOW, TILE.ICE, TILE.ASH, TILE.BASALT].includes(land.data.top[i]), 'and not in the snow or the ash');
    }
  }
});

test('every hunter gets the same shore', () => {
  const a = fakeWorld();
  const b = fakeWorld();
  dressShores(a);
  dressShores(b);
  assert.deepEqual(a.put.map((p) => [p.name, p.x, p.z]), b.put.map((p) => [p.name, p.x, p.z]));
});
