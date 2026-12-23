import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { World } from '../src/world/world.js';
import { Player } from '../src/entities/player.js';
import { TILE } from '../src/engine/materials.js';
import { W, WATER_Y, WATER_SURFACE, generateTile } from '../src/world/terrain.js';
import { generateSouthford, openSouthPass } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { generateRing, openRingPasses, openValeSides } from '../src/world/ring.js';
import { SUNLESS_COURT as V, drownedStairAt } from '../src/data/sunlessCourt.js';
import { createMonsters } from '../server/content.js';
import { ROAM_SPOTS } from '../server/roam-spots.js';

/**
 * The Drowned Stair as the land is really built: in the sea bay at Vinecrest's north-west corner, a stair cut down
 * through the beach to a round floor on the sea bed, all of it under the water line and all of it dry.
 */

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
let cached = null;
function vinecrest() {
  if (cached) return cached;
  const oak = generateTile();
  openSouthPass(oak);
  openRingPasses(oak);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  cached = generateRing(oak, south).find((l) => l.kind === 'vinecrest');
  return cached;
}
const S = V.outer.stair;
const g = V.outer.gate;
/** A rune gate stands this high (src/world/runeGate.js). */
const GATE_HEIGHT = 10;
const cell = (l, x, z) => (Math.floor(z) - l.z0) * W + (Math.floor(x) - l.x0);

test('the stair is cut in the sea bay at the north-west corner of Vinecrest', () => {
  const l = vinecrest();
  assert.equal(l.x0, 0);
  assert.equal(l.z0, -432);
  // The north-west quarter of the tile, on its west shore.
  assert.ok(S.well.x - l.x0 < W / 4 && S.z - l.z0 < W / 4);
  assert.ok(l.data.dry instanceof Uint8Array, 'the land knows which of its low ground the sea is held off');
  // The bay opens to the north and the west: open water past the moat on those sides, and the shore the stair comes
  // down through to the east.
  const { H } = l.data;
  for (const [dx, dz] of [[0, -1], [-0.6, -0.8], [0.5, -0.87]]) {
    const r = S.well.r + S.moat + 5;
    const i = cell(l, S.well.x + dx * r, S.z + dz * r);
    assert.ok(H[i] < WATER_Y, `sea ${dx},${dz} of the well (${H[i]})`);
    assert.equal(l.data.dry[i], 0);
  }
  assert.ok(H[cell(l, S.topX + S.apron + 3, S.z)] >= WATER_Y, 'dry land at the head of the stair');
});

test('the whole gate stands below the water line, on a dry floor on the sea bed', () => {
  const l = vinecrest();
  const { H, dry, top } = l.data;
  assert.ok(S.floor + GATE_HEIGHT <= WATER_SURFACE, `the top of the gate is at ${S.floor + GATE_HEIGHT}, the sea at ${WATER_SURFACE}`);
  let floor = 0;
  for (let z = Math.floor(S.z - S.well.r); z <= S.z + S.well.r; z++) {
    for (let x = Math.floor(S.well.x - S.well.r); x <= S.well.x + S.well.r; x++) {
      if (Math.hypot(x + 0.5 - S.well.x, z + 0.5 - S.z) > S.well.r) continue;
      const i = cell(l, x, z);
      assert.equal(H[i], S.floor, `the floor at ${x},${z}`);
      assert.equal(dry[i], 1, 'held dry');
      assert.ok(top[i] === TILE.FLAGSTONE || top[i] === TILE.DARK_STONE, 'laid in dark stone');
      floor++;
    }
  }
  assert.ok(floor > 200, `${floor} cells of floor`);
  assert.equal(H[cell(l, g.x, g.z)], S.floor, 'the gate stands on it');
  assert.equal(H[cell(l, V.outer.landing.x, V.outer.landing.z)], S.floor, 'and so does a hunter who comes out');
  // Beside the dry ground the sea bed is cut lower still, so the water stands over it as a wall.
  const moat = cell(l, S.well.x, S.z - S.well.r - 1.5);
  assert.equal(H[moat], S.floor - 1);
  assert.equal(dry[moat], 0);
});

test('the stair comes down from the beach one stride at a time, dry all the way, with the sea standing either side', () => {
  const l = vinecrest();
  const { H, dry } = l.data;
  let last = null;
  let underwater = 0;
  for (let x = Math.ceil(S.topX + S.apron) - 1; x > S.well.x + S.well.r; x--) {
    for (const dz of [-S.half + 0.5, 0, S.half - 0.5]) {
      const i = cell(l, x + 0.5, S.z + dz);
      if (dz === 0) {
        if (last !== null) assert.ok(Math.abs(H[i] - last) <= 1.01, `the step at x ${x} is ${Math.abs(H[i] - last)} high`);
        last = H[i];
      }
      assert.equal(H[i], H[cell(l, x + 0.5, S.z)], 'a step is level across its width');
      if (H[i] < WATER_Y) {
        assert.equal(dry[i], 1, `the step at x ${x} is under the water line and dry`);
        underwater++;
      }
    }
  }
  assert.equal(H[cell(l, S.topX + 1.5, S.z)], S.top, 'the head of the stair is level beach');
  assert.ok(underwater >= 24, `${underwater} cells of stair under the water line`);
  assert.ok(last >= S.floor && last - S.floor <= 1.01, `and its last step (${last}) is a stride above the floor`);
  // The pure shape and the land agree, cell for cell.
  for (let x = 2; x < 46; x++) {
    for (let z = Math.floor(S.z) - 16; z < S.z + 16; z++) {
      const cut = drownedStairAt(x + 0.5, z + 0.5, 0);
      if (cut && cut.kind !== 'moat') assert.equal(H[cell(l, x, z)], cut.h, `${cut.kind} at ${x},${z}`);
      if (cut) assert.equal(dry[cell(l, x, z)], cut.dry ? 1 : 0);
    }
  }
});

test('a hunter walks from the Vinecrest road down the stair to the gate, through no sea, and not round the back of it', () => {
  const l = vinecrest();
  const { H, dry, pathMask } = l.data;
  // The game's step rule on the land's own cells: dry ground (or ground the sea is held off), no step up over a stride.
  const ok = (i) => H[i] >= WATER_Y || dry[i] === 1;
  const seen = new Uint8Array(W * W);
  const start = cell(l, V.outer.landing.x, V.outer.landing.z);
  assert.ok(ok(start));
  const q = [start];
  seen[start] = 1;
  let road = false;
  let wet = 0;
  while (q.length) {
    const i = q.pop();
    const x = i % W;
    const z = (i / W) | 0;
    if (pathMask[i] > 0) road = true;
    if (H[i] < WATER_Y && !dry[i]) wet++;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 1 || nz < 1 || nx >= W - 1 || nz >= W - 1) continue;
      const j = nz * W + nx;
      if (seen[j] || !ok(j) || H[j] >= 9 || H[j] - H[i] > 1.01) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  assert.ok(road, 'the road is reached from the foot of the stair');
  assert.equal(wet, 0, 'without wading');
  assert.equal(seen[cell(l, S.topX + 2, S.z)], 1, 'by way of the head of the stair');
  // The sea bed beside the floor is not ground: nobody steps off the floor into the wall of water.
  assert.equal(seen[cell(l, S.well.x, S.z - S.well.r - 1.5)], 0);
  // Exercise the same depth sample for the player and remote figures.
  const world = new World();
  world.lands = [l];
  const { x, z } = V.outer.landing;
  const y = world.heightAt(x, z);
  assert.ok(world.canStep(x, z, y));
  assert.equal(world.isWater(x, z), false);
  const body = { game: { world }, pos: { x, y, z } };
  Player.prototype.updateWading.call(body, y);
  assert.equal(body.wading, false);
  assert.match(src('../src/entities/remote.js'), /b\.updateWading\(/);
  const moatZ = S.z - S.well.r - 1.5;
  assert.equal(world.isWater(S.well.x, moatZ), true);
  assert.equal(world.playable(S.well.x, moatZ), false);
  assert.match(src('../src/world/sunlessCourt.js'), /Nobody walks through the gate's opening and out of its back\.\n\s+for \(let d = -4\.6; d <= 4\.61; d \+= 1\.15\) world\.circle\(/);
});

test('the sea is drawn standing round the dry ground, and no monster of the open world is posted on the stair', () => {
  const den = src('../src/world/sunlessCourt.js');
  assert.match(den, /drowned-stair-water/, 'walls of water stand on every edge between dry ground and sea');
  assert.match(den, /world\.waterMat\?\.uniforms\.uTime/, 'moving with the sea itself');
  const w = src('../src/world/world.js');
  assert.match(w, /dryAt/, 'the sea\'s own surface is left open over the dry ground');
  const near = (x, z) => Math.hypot(x - S.well.x, z - S.z) < S.well.r + S.moat + 3 || (Math.abs(z - S.z) < S.half + 4 && x > S.well.x && x < S.topX + S.apron + 2);
  for (const m of createMonsters()) {
    if (m.zone === 'cave') continue;
    assert.ok(!near(m.x, m.z), `${m.id} is posted clear of the stair`);
    for (const [x, z] of ROAM_SPOTS[m.id]?.[2] || []) assert.ok(!near(x, z), `${m.id} roams clear of the stair`);
  }
});
