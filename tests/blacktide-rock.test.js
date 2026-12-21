import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TILE } from '../src/engine/materials.js';
import { W, ZONE, WATER_Y, generateTile } from '../src/world/terrain.js';
import { generateSouthford, openSouthPass } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { generateRing, openRingPasses, openValeSides } from '../src/world/ring.js';
import { PIRATE_COVE as V, coveRockAt } from '../src/data/pirateCove.js';
import { gateZones, outsideZone } from '../src/world/gateClearing.js';
import { createMonsters } from '../server/content.js';
import { ROAM_SPOTS } from '../server/roam-spots.js';

/** Blacktide Rock as the land is really built: in the sea on the Shellbeach coast, sheer, with the gate's bay on the shore. */

let cached = null;
function shellbeach() {
  if (cached) return cached;
  const oak = generateTile();
  openSouthPass(oak);
  openRingPasses(oak);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  cached = generateRing(oak, south).find((l) => l.kind === 'shellbeach');
  return cached;
}
const R = V.outer.rock;
const M = R.mouth;
const g = V.outer.gate;
const f = [Math.sin(g.yaw), Math.cos(g.yaw)];
const cell = (l, x, z) => (Math.floor(z) - l.z0) * W + (Math.floor(x) - l.x0);
const along = (x, z) => (x - g.x) * f[0] + (z - g.z) * f[1];
const across = (x, z) => (x - g.x) * f[1] - (z - g.z) * f[0];

test('the rock stands in the sea at the edge of the Shellbeach jungle, north-west of the pirate dock', () => {
  const l = shellbeach();
  const { H, top, zone, pathMask } = l.data;
  assert.equal(l.x0, -432);
  assert.equal(l.z0, 288);
  const crown = cell(l, R.x, R.z);
  assert.ok(H[crown] >= R.h - 3, `the crown is ${H[crown]} high`);
  assert.equal(zone[crown], ZONE.MOUNTAIN);
  assert.ok(top[crown] === TILE.STONE || top[crown] === TILE.MOSS_STONE);
  // Round its foot: most of the way it stands in the sea, and on the landward side there is jungle between it and the road.
  let sea = 0;
  let land = 0;
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * Math.PI * 2;
    const x = R.x + Math.cos(a) * R.r * 1.3;
    const z = R.z + Math.sin(a) * R.r * 1.3;
    if (H[cell(l, x, z)] < WATER_Y) sea++;
    else land++;
  }
  assert.ok(sea > 60 && land > 15, `${sea} of 120 bearings in the sea, ${land} on the shore`);
  assert.ok(H[cell(l, R.x - R.r - 8, R.z)] < WATER_Y, 'open sea to the west');
  // No road lies under it or under the way in, and the Shellbeach road still runs past to the east.
  let road = 0;
  let near = Infinity;
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    if (!(pathMask[z * W + x] > 0)) continue;
    const wx = l.x0 + x + 0.5;
    const wz = l.z0 + z + 0.5;
    if (coveRockAt(wx, wz, 2)) road++;
    near = Math.min(near, Math.hypot(wx - R.x, wz - R.z));
  }
  assert.equal(road, 0, 'no road cell is changed');
  assert.ok(near > R.r * 1.1 + 3 && near < R.r + 20, `the road passes ${near.toFixed(1)} from its middle`);
  // The pirate dock (the pier at x -336, far down the tile) lies to the south-east of it, the way the mouth looks.
  assert.ok(-336 > R.x && 390 > R.z);
  assert.ok(f[0] > 0.3 && f[1] > 0.3, 'the mouth looks south-east down the shore');
});

test('the cave mouth is level sand at the waterline, with the sea running into its seaward side', () => {
  const l = shellbeach();
  const { H, top } = l.data;
  const floor = Math.round(M.floor * 2) / 2;
  let sand = 0;
  let wet = 0;
  for (let z = Math.floor(g.z) - 16; z <= Math.floor(g.z) + 16; z++) for (let x = Math.floor(g.x) - 16; x <= Math.floor(g.x) + 16; x++) {
    const wx = x + 0.5;
    const wz = z + 0.5;
    const al = along(wx, wz);
    const ac = across(wx, wz);
    if (al < -M.back + 1 || al > M.inset - 1) continue;
    const i = cell(l, x, z);
    if (Math.abs(ac) < M.dry - 0.8) {
      assert.equal(H[i], floor, `level under and before the gate at ${x}, ${z}`);
      assert.equal(top[i], TILE.SAND);
      sand++;
    } else if (Math.abs(ac) < M.half - 0.8 && H[i] < WATER_Y) wet++;
  }
  assert.ok(sand > 100, `${sand} cells of sand`);
  assert.ok(wet >= 6, `the sea reaches into the mouth (${wet} cells)`);
  // The gate stands a couple of strides from the water.
  let nearest = Infinity;
  for (let z = Math.floor(g.z) - 12; z <= Math.floor(g.z) + 12; z++) for (let x = Math.floor(g.x) - 12; x <= Math.floor(g.x) + 12; x++) {
    if (H[cell(l, x, z)] < WATER_Y) nearest = Math.min(nearest, Math.hypot(x + 0.5 - g.x, z + 0.5 - g.z));
  }
  assert.ok(nearest < 9, `water ${nearest.toFixed(1)} from the gate`);
  // Walls either side of the gate, higher than the gate is tall, and the hill over the cave higher than its roof.
  for (const s of [-1, 1]) {
    const x = g.x + f[1] * s * (M.half + 2);
    const z = g.z - f[0] * s * (M.half + 2);
    assert.ok(H[cell(l, x, z)] > floor + 10, `wall on side ${s}: ${H[cell(l, x, z)]}`);
  }
  assert.ok(H[cell(l, g.x - f[0] * (M.back + 3), g.z - f[1] * (M.back + 3))] > floor + M.roof);
});

test('a hunter walks from the Shellbeach road to the gate, and nobody walks up the rock', () => {
  const l = shellbeach();
  const { H, pathMask } = l.data;
  // The game's step rule on the land's own cells: dry ground, no step up over one stride, nothing at 9 or over.
  const seen = new Uint8Array(W * W);
  const start = cell(l, V.outer.landing.x, V.outer.landing.z);
  assert.ok(H[start] >= WATER_Y && H[start] < 2, 'the landing is dry sand');
  const q = [start];
  seen[start] = 1;
  let road = false;
  let highest = 0;
  let threshold = false;
  while (q.length) {
    const i = q.pop();
    const x = i % W;
    const z = (i / W) | 0;
    const wx = l.x0 + x + 0.5;
    const wz = l.z0 + z + 0.5;
    if (pathMask[i] > 0) road = true;
    if (Math.hypot(wx - R.x, wz - R.z) < R.r * 1.2) highest = Math.max(highest, H[i]);
    if (Math.abs(across(wx, wz)) < 1 && along(wx, wz) > 0 && along(wx, wz) < 2) threshold = true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 1 || nz < 1 || nx >= W - 1 || nz >= W - 1) continue;
      const j = nz * W + nx;
      if (seen[j] || H[j] < WATER_Y || H[j] >= 9 || H[j] - H[i] > 1.01) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  assert.ok(road, 'the road is reached from the landing');
  assert.ok(threshold, 'and the gate from the road');
  assert.ok(highest < 6, `the highest ground reached at the rock is ${highest}`);
});

test('the way in from the shore is kept clear, and no monster of the open world is posted in the rock or its mouth', () => {
  // The gate asks for a longer, wider lane than a rune gate is given: what it says when placed is what the clearing uses.
  const site = { name: 'cove-gate', x: g.x, z: g.z, y: 1, yaw: g.yaw, clear: { lane: M.inset + 16, half: M.half + 2 }, clearAlso: [{ x: R.x, z: R.z, r: R.r * 1.05 }] };
  const plain = { name: 'other', x: 0, z: 0, y: 0, yaw: 0 };
  const [zone, bare, other] = gateZones({ runeGates: [site, plain], heightAt: () => 0 });
  // The rock itself is bare ground of the gate's, whatever its height: a palm on its top ledge crowds it as one at its foot does.
  assert.equal(bare.name, 'cove-gate');
  assert.equal(bare.y, Infinity);
  assert.ok(outsideZone(bare, R.x + R.r * 0.9, R.z) < 0 && outsideZone(bare, R.x + R.r * 1.3, R.z) > 0);
  assert.equal(zone.lane, M.inset + 16);
  assert.equal(zone.half, M.half + 2);
  assert.ok(other.lane < 10 && other.half < 4, 'every other gate keeps its own');
  assert.ok(outsideZone(zone, g.x + f[0] * (M.inset + 10) + f[1] * M.half, g.z + f[1] * (M.inset + 10) - f[0] * M.half) <= 0, 'the apron is in it');
  assert.ok(outsideZone(zone, g.x - f[0] * 8, g.z - f[1] * 8) > 0, 'the rock behind the gate is not');
  const inRock = (x, z) => Math.hypot(x - R.x, z - R.z) < R.r * 1.2 + 1.5 || (along(x, z) > 0 && along(x, z) < M.inset + 10 && Math.abs(across(x, z)) < M.half + 4);
  for (const m of createMonsters()) {
    if (m.zone === 'cave') continue;
    assert.ok(!inRock(m.x, m.z), `${m.id} is posted clear of the rock`);
    for (const [x, z] of ROAM_SPOTS[m.id]?.[2] || []) assert.ok(!inRock(x, z), `${m.id} roams clear of the rock`);
  }
});
