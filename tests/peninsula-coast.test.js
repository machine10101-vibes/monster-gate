import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { TILE } from '../src/engine/materials.js';
import { W, ZONE, WATER_Y, generateTile } from '../src/world/terrain.js';
import { generateSouthford, openSouthPass } from '../src/world/southford.js';
import { openSouthfordDesert } from '../src/world/desert.js';
import { generateRing, openRingPasses, openValeSides, silverrunRiverCenterX } from '../src/world/ring.js';
import { TILES, tileAt } from '../src/world/tiles.js';
import { TILE_NAMES } from '../server/content.js';
import { coastOffset, oceanDistance, oceanRectsFor, coastProfile, COAST_MIN, COAST_MAX } from '../src/world/coast.js';
import { PENINSULA_KINDS, PENINSULA_SPECS, ELVEN_FOLK } from '../src/world/elven.js';
import { OCEAN_FLOOR } from '../src/world/eastCoast.js';

const src = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

let cached = null;
function world() {
  if (cached) return cached;
  const oak = generateTile();
  openSouthPass(oak);
  openRingPasses(oak);
  const northEdge = new Float32Array(W);
  for (let x = 0; x < W; x++) northEdge[x] = oak.H[(W - 1) * W + x];
  const south = generateSouthford(northEdge);
  openValeSides(south);
  openSouthfordDesert(south);
  const ring = generateRing(oak, south);
  cached = { ring, all: [{ kind: 'oak', x0: 0, z0: 0, data: oak }, { kind: 'south', x0: 0, z0: W, data: south }, ...ring] };
  return cached;
}
const land = (kind) => world().ring.find((l) => l.kind === kind);
const H = (l, x, z) => l.data.H[z * W + x];

test('tiles 42 and 32 are the built peninsula north of Silverrun Canopy, and every other unbuilt tile is open ocean', () => {
  assert.deepEqual(PENINSULA_KINDS, ['mistneck', 'silverleaf']);
  const t42 = TILES.find((t) => t.n === 42);
  const t32 = TILES.find((t) => t.n === 32);
  assert.equal(t42.kind, 'mistneck');
  assert.equal(t32.kind, 'silverleaf');
  for (const t of [t42, t32]) {
    assert.equal(t.built, true);
    assert.equal(t.biome, 'jungle');
    assert.equal(t.tx, 1);
  }
  assert.equal(TILES.find((t) => t.n === 52).kind, 'canopy', 'the peninsula grows from tile 52');
  assert.equal(t42.name, 'Mistwood Neck');
  assert.equal(t32.name, 'Silverleaf');
  for (const t of TILES) if (!t.built) assert.equal(t.biome, 'sea', `tile ${t.n} is ocean`);
  // The server's zone names match the client's map names.
  // (Unbuilt tiles are open ocean now and carry generated 'Open Water N' names on the client.)
  for (const t of TILES) if (t.built) assert.equal(TILE_NAMES[t.tz][t.tx], t.name, `name of ${t.n}`);
  // Ocean on both sides of the neck and round the tip.
  assert.ok(!tileAt(0, 4).built && !tileAt(2, 4).built && !tileAt(0, 3).built && !tileAt(2, 3).built && !tileAt(1, 2).built);
});

test('the shared coast: distance rounds corners, the line wanders between a headland and a deep bay', () => {
  const rect = { x0: 0, z0: 0, x1: 144, z1: 144 };
  assert.equal(oceanDistance(150, 50, [rect]), 6);
  // Two squares meeting at a corner pull the distance in near it (a rounded headland).
  const two = [rect, { x0: 144, z0: -144, x1: 288, z1: 0 }];
  assert.ok(oceanDistance(150, 6, two) < 6);
  let lo = 99;
  let hi = 0;
  for (let gx = -2000; gx < 2000; gx += 7) {
    const c = coastOffset(gx, gx * 0.37 + 11);
    lo = Math.min(lo, c);
    hi = Math.max(hi, c);
    assert.ok(c >= COAST_MIN && c <= COAST_MAX);
  }
  assert.ok(lo < 10 && hi > 35, `coastline varies (${lo.toFixed(1)}..${hi.toFixed(1)})`);
  // Sea floor at the ocean edge, a beach at the line, the old ground well inland.
  assert.equal(coastProfile(4, 0, 20, 0, 0).h, OCEAN_FLOOR);
  assert.equal(coastProfile(4, 10, 20, 0, 0).part, 'sea');
  assert.equal(coastProfile(4, 80, 20, 0, 0).part, null);
  // A designed coast (and the corners beside it) is left out.
  const isOcean = (x, z) => x === 9;
  assert.equal(oceanRectsFor(8, 3, isOcean, ['e']).length, 0);
  assert.equal(oceanRectsFor(8, 3, isOcean, []).length, 3);
});

/** First land cell coming in from the given side along each line; null where none. */
function shoreDepths(l, side) {
  const out = [];
  for (let k = 4; k < W - 4; k++) {
    let d = null;
    for (let t = 0; t < W; t++) {
      const [x, z] = side === 'w' ? [t, k] : side === 'e' ? [W - 1 - t, k] : side === 'n' ? [k, t] : [k, W - 1 - t];
      if (H(l, x, z) >= WATER_Y) {
        d = t;
        break;
      }
    }
    out.push(d);
  }
  return out;
}

test('every side of the built world that used to stop at a square edge now meets the sea along a wandering shore', () => {
  const cases = [['canopy', 'w'], ['tigerwood', 'w'], ['harefield', 'w'], ['ashroad', 'w'], ['mistneck', 'w'], ['mistneck', 'e'], ['silverleaf', 'n'], ['sunfeather', 'n'], ['vinecrest', 'n'], ['gilantreSe', 'e'], ['silverrunPeak', 's'], ['cinderfall', 'n'], ['shellbeach', 'w']];
  for (const [kind, side] of cases) {
    const l = land(kind);
    // The tile edge itself is under water except where a landmark holds the ground.
    let wet = 0;
    for (let k = 0; k < W; k++) {
      const [x, z] = side === 'w' ? [0, k] : side === 'e' ? [W - 1, k] : side === 'n' ? [k, 0] : [k, W - 1];
      if (H(l, x, z) < WATER_Y) wet++;
    }
    assert.ok(wet > W * 0.75, `${kind} ${side} edge is sea (${wet}/${W})`);
    const d = shoreDepths(l, side).filter((v) => v !== null);
    const min = Math.min(...d);
    const max = Math.max(...d);
    assert.ok(max - min >= 6, `${kind} ${side} shore wanders (${min}..${max})`);
  }
});

test('the coast keeps every seam exact and leaves the designed coasts alone', () => {
  const by = new Map();
  for (const l of world().ring) {
    const t = TILES.find((tt) => tt.kind === l.kind);
    by.set(`${t.tx},${t.tz}`, l);
  }
  for (const [key, a] of by) {
    const [tx, tz] = key.split(',').map(Number);
    const e = by.get(`${tx + 1},${tz}`);
    const s = by.get(`${tx},${tz + 1}`);
    if (e && (a.coastCells || e.coastCells)) for (let k = 0; k < W; k++) assert.equal(H(a, W - 1, k), H(e, 0, k), `${a.kind}|${e.kind} at ${k}`);
    if (s && (a.coastCells || s.coastCells)) for (let k = 0; k < W; k++) assert.equal(H(a, k, W - 1), H(s, k, 0), `${a.kind}/${s.kind} at ${k}`);
  }
  // The east coast's own open-sea edge is untouched.
  for (const kind of ['glacierbay', 'frostshore', 'seawind']) for (let z = 1; z < W - 1; z++) assert.equal(H(land(kind), W - 1, z), Math.fround(OCEAN_FLOOR), `${kind} east edge ${z}`);
  const ring = src('src/world/ring.js');
  assert.match(ring, /if \(\(spec\.jungle && spec\.coast\) \|\| \(spec\.desert && spec\.beach\) \|\| kind === 'silverrunRiver'\) out\.push\('s'\);/);
});

test('every road a hunter needs is still reachable on foot from Oakhollow', () => {
  const { all } = world();
  const by = new Map(all.map((l) => [`${Math.floor(l.x0 / W)},${Math.floor(l.z0 / W)}`, l]));
  // The timber bridge over the Silverrun is walkable deck at height 2.5 (ring.js dressSilverrun), not terrain.
  const river = all.find((l) => l.kind === 'silverrunRiver');
  // Where the game puts the bridge (the river's own centre line; the shore may add sea cells to that row).
  const bridge = { x: silverrunRiverCenterX(river.z0 + 72) + 0.5, z: river.z0 + 72.5 };
  const cell = (gx, gz) => {
    const l = by.get(`${Math.floor(gx / W)},${Math.floor(gz / W)}`);
    if (!l) return null;
    const i = (gz - l.z0) * W + (gx - l.x0);
    if (l === river && Math.abs(gx + 0.5 - bridge.x) <= 10.5 && Math.abs(gz + 0.5 - bridge.z) <= 4.5) return { l, i, h: Math.max(2.5, l.data.H[i]) };
    return { l, i, h: l.data.H[i] };
  };
  const ok = (c) => c && c.h > 0.45 && (c.h < 8.6 || (c.l.data.climb && c.l.data.climb[c.i]));
  const seen = new Set(['72,73']);
  const q = [[72, 73]];
  while (q.length) {
    const [x, z] = q.pop();
    const a = cell(x, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      const k = nx + ',' + nz;
      if (seen.has(k)) continue;
      const b = cell(nx, nz);
      if (!ok(b) || b.h - a.h > 1.01) continue;
      seen.add(k);
      q.push([nx, nz]);
    }
  }
  for (const l of all) {
    let roads = 0;
    let reach = 0;
    for (let z = 0; z < W; z++)
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        if (!l.data.pathMask[i] || l.data.H[i] <= 0.45) continue;
        roads++;
        if (seen.has(`${l.x0 + x},${l.z0 + z}`)) reach++;
      }
    // Greystone's switchback climb is marked separately and was never in this simple flood (61 cells).
    const allowed = l.kind === 'silverrunPeak' ? 61 : 0;
    assert.ok(roads - reach <= allowed, `${l.kind}: ${roads - reach} road cells cut off`);
  }
  // The village at the tip of the peninsula is reachable.
  const sl = land('silverleaf');
  const v = PENINSULA_SPECS.silverleaf.village;
  assert.ok(seen.has(`${sl.x0 + v.cx},${sl.z0 + v.cz}`), 'Silverleaf plaza reachable');
});

test('Mistwood Neck is a jungle neck with sea on both sides; Silverleaf has a flat flagstone plaza and a sea overlook', () => {
  const neck = land('mistneck');
  for (const z of [30, 72, 110]) {
    assert.ok(H(neck, 1, z) < WATER_Y && H(neck, W - 2, z) < WATER_Y, `sea both sides at row ${z}`);
    let landRun = 0;
    for (let x = 0; x < W; x++) if (H(neck, x, z) >= WATER_Y) landRun++;
    assert.ok(landRun >= 40 && landRun <= 135, `neck width ${landRun} at row ${z}`);
  }
  const sl = land('silverleaf');
  const v = PENINSULA_SPECS.silverleaf.village;
  let flag = 0;
  for (let z = v.cz - 8; z <= v.cz + 8; z++)
    for (let x = v.cx - 8; x <= v.cx + 8; x++) {
      if (Math.hypot(x - v.cx, z - v.cz) > 8) continue;
      assert.equal(H(sl, x, z), v.h, `plaza level at ${x},${z}`);
      if (sl.data.top[z * W + x] === TILE.FLAGSTONE) flag++;
    }
  assert.ok(flag > 150, `flagstone plaza (${flag})`);
  for (let x = 30; x < 110; x++) assert.ok(H(sl, x, 1) < WATER_Y, `sea north of the village at ${x}`);
  const o = PENINSULA_SPECS.silverleaf.overlook;
  assert.ok(H(sl, o.cx, o.cz) >= 3 && sl.data.zone[o.cz * W + o.cx] !== ZONE.WATER, 'the overlook stands above the sea');
});

test('Silverleaf has its elves, its hall, houses, tower, moonwell, gate and wall, and keeps jungle monsters out', () => {
  assert.equal(ELVEN_FOLK.length, 5);
  for (const f of ELVEN_FOLK) {
    assert.equal(f.look.ears, 'elf', `${f.name} has elf ears`);
    assert.ok(f.lines.length >= 1);
  }
  assert.equal(ELVEN_FOLK.filter((f) => f.head).length, 1);
  const e = src('src/world/elven.js');
  for (const key of ['elvenMoonwell', 'elvenLantern', 'elvenBench', 'elvenHall', 'elvenStatue', 'elvenTower', 'elvenHouse', 'elvenPlanter', 'elvenWall', 'elvenArch']) assert.match(e, new RegExp(`E\\.${key}`), key);
  assert.match(src('src/world/jungle.js'), /if \(spec\.elven\) \(jun\.north \|\|= \[\]\)\.push\(land\);/);
  assert.match(src('src/entities/humanoid.js'), /c\.ears === 'elf'/);
  assert.match(src('src/world/enrich.js'), /world\.elves\?\.villages/);
});

test('the elven models build with lit windows and glowing crystals', async () => {
  const { buildJungleModels } = await import('../src/world/jungleModels.js');
  const J = buildJungleModels();
  for (const key of ['elvenHouse', 'elvenHall', 'elvenTower', 'elvenMoonwell', 'elvenArch', 'elvenWall', 'elvenLantern', 'elvenBench', 'elvenPlanter', 'elvenStatue']) {
    assert.ok(Array.isArray(J[key]) && J[key].length >= 1, key);
    for (const parts of J[key]) assert.ok(parts.some((p) => p.kind === 'solid'), `${key} has a body`);
  }
  for (const key of ['elvenHouse', 'elvenHall', 'elvenTower', 'elvenMoonwell', 'elvenLantern', 'elvenStatue', 'elvenArch']) assert.ok(J[key][0].some((p) => p.kind === 'glow'), `${key} glows`);
  const verts = (key) => J[key][0].reduce((a, p) => a + p.geo.attributes.position.count, 0);
  assert.ok(verts('elvenHall') < 80000 && verts('elvenHouse') < 30000, 'hall and houses stay light');
});
