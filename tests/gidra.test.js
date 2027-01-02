/** Gidra, the third continent: its shape, its ground, how it is reached, and that the maps show it. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { thumb } from '../scripts/gidra-thumb.mjs';
import { CAS_ORIGIN } from '../src/data/casindora.js';
import { GID_FERRY } from '../src/data/gidraFerry.js';
import { GID_BIOMES, GID_CODES, GID_COLS, GID_GRID, GID_LAKES, GID_LANDING, GID_LANDMARKS, GID_MAP_MARKS, GID_ORIGIN, GID_ROWS, GID_SEA_LEVEL, GID_TILE as T, gidToWorld, gidraPlace } from '../src/data/gidra.js';
import { GID_FOLK } from '../src/data/gidraFolk.js';
import { GID_SETTLEMENTS } from '../src/data/gidraSettlements.js';
import { PORTALS, isPortalLanding } from '../src/data/portals.js';
import { groundAt, loadCasWater } from '../src/admin/resourcePlace.js';
import { chartLabels, chartTileAt, chartWorldBounds, casTilesCovering } from '../src/admin/spawnChart.js';
import { layoutPlaymapLabels } from '../src/ui/hudLayout.js';
import { landMapLabels } from '../src/ui/mapLabels.js';
import { CONTINENTS, SEAM_Z, continentAt, continentById, landTiles } from '../src/world/continents.js';
import { FAR_MAPS } from '../src/world/farMap.js';
import { generateGidTile, gidHeightAt, gidraCodes } from '../src/world/gidraTerrain.js';
import { townPlan, wallsOf } from '../src/world/gidraTownPlan.js';
import { folkDefs } from '../src/world/gidraTowns.js';
import { inkLand } from '../src/world/landInk.js';
import { casTilesIn } from '../src/world/mapGround.js';
import { MAX_WADE_DEPTH } from '../src/world/terrain.js';
import { OVERWORLD_POSTS } from '../server/overworld-posts.js';
import { WORLD_MIN_Z } from '../server/protocol.js';

const gidra = continentById('gidra');
const W = GID_COLS * T;
const H = GID_ROWS * T;

/** The whole continent's ground, made once. */
let all = null;
function ground() {
  if (all) return all;
  const n = W * H;
  all = { H: new Float32Array(n), water: new Float32Array(n), climb: new Uint8Array(n), biome: new Uint8Array(n), ink: new Uint8ClampedArray(n * 4) };
  for (let cz = 0; cz < GID_ROWS; cz++)
    for (let cx = 0; cx < GID_COLS; cx++) {
      const d = generateGidTile(cx, cz);
      const ink = inkLand(d);
      for (let z = 0; z < T; z++) {
        const to = (cz * T + z) * W + cx * T;
        for (const k of ['H', 'water', 'climb', 'biome']) all[k].set(d[k].subarray(z * T, (z + 1) * T), to);
        all.ink.set(ink.subarray(z * T * 4, (z + 1) * T * 4), to * 4);
      }
    }
  return all;
}

test('it lies north of both other continents, over the sea between them, a little to the east', () => {
  assert.deepEqual(CONTINENTS.map((c) => c.name), ['Noreldin', 'Casindora', 'Gidra']);
  assert.ok(GID_ORIGIN.z + H < SEAM_Z, 'all of it is north of the seam');
  assert.ok(SEAM_Z < CAS_ORIGIN.z);
  // Noreldin and Casindora together run from x -576 to 4032.
  const middle = GID_ORIGIN.x + W / 2;
  assert.ok(middle > 1728 && middle < 2400, `${middle}`);
  assert.equal(continentAt(middle, GID_ORIGIN.z + H / 2), 'gidra');
  assert.equal(continentAt(72, 72), 'noreldin');
  assert.equal(continentAt(2000, 0), 'casindora');
  assert.ok(WORLD_MIN_Z < GID_ORIGIN.z, 'World 1 lets a hunter stand on all of it');
});

test('its tiles are the ones its outline gives, one connected land with every country on it', () => {
  assert.deepEqual(GID_GRID, gidraCodes(), 'src/data/gidra.js GID_GRID is out of date');
  assert.equal(gidra.tiles.length, GID_COLS * GID_ROWS);
  assert.equal(new Set(gidra.tiles.map((t) => t.id)).size, gidra.tiles.length);
  for (const c of CONTINENTS.filter((c) => c !== gidra)) assert.ok(!c.tiles.some((t) => gidra.at(0, 0).id === t.id));
  const biomes = new Set(landTiles(gidra).map((t) => t.biome));
  for (const [code, b] of Object.entries(GID_BIOMES)) if (code !== 'S') assert.ok(biomes.has(b.id), b.name);
});

test('open sea lies all round it, so nothing is cut off at its edge', () => {
  const g = ground();
  for (let x = 0; x < W; x++) for (const z of [0, H - 1]) assert.ok(g.H[z * W + x] < 0, `${x},${z}`);
  for (let z = 0; z < H; z++) for (const x of [0, W - 1]) assert.ok(g.H[z * W + x] < 0, `${x},${z}`);
});

test('a tile is the same ground whoever makes it, and meets its neighbours', () => {
  const a = generateGidTile(8, 5);
  const b = generateGidTile(8, 5);
  for (const k of ['H', 'top', 'tint', 'zone', 'water', 'forest']) assert.deepEqual(a[k], b[k], k);
  const east = generateGidTile(9, 5);
  for (let z = 0; z < T; z++) assert.equal(a.ring.get(`${T},${z}`), east.H[z * T], `row ${z}`);
  for (const [x, z] of [[20, 31], [77, 90], [140, 3]]) assert.ok(Math.abs(gidHeightAt(8 * T + x + 0.5, 5 * T + z + 0.5) - a.H[z * T + x]) < 1e-3);
});

test('a hunter who steps ashore can walk to every landmark, every lake and nearly all of the land', () => {
  const g = ground();
  const cell = (u, v) => Math.round(v * T) * W + Math.round(u * T);
  const stands = (i) => g.water[i] - g.H[i] <= MAX_WADE_DEPTH && (g.H[i] <= 8.6 || g.climb[i]);
  const seen = new Uint8Array(W * H);
  // The walls of the towns stop a hunter, half a cell of their own width out.
  const walled = new Uint8Array(W * H);
  for (const t of GID_SETTLEMENTS) {
    const plan = townPlan(t.id);
    for (const p of plan.pieces) {
      const { c, b } = wallsOf(p);
      const shut = (x, z) => c.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r + 0.45) || b.some(([cx, cz, hw, hd]) => Math.abs(cx - x) < hw + 0.45 && Math.abs(cz - z) < hd + 0.45);
      for (let z = Math.floor(p.z) - 14; z <= p.z + 14; z++) for (let x = Math.floor(p.x) - 14; x <= p.x + 14; x++) {
        const [X, Z] = [Math.floor(plan.x + x), Math.floor(plan.z + z)];
        if (shut(X + 0.5 - plan.x, Z + 0.5 - plan.z)) walled[Z * W + X] = 1;
      }
    }
  }
  const walk = [cell(GID_LANDING.u, GID_LANDING.v)];
  assert.ok(g.H[walk[0]] > 1 && g.water[walk[0]] < 0, 'the landing is dry');
  seen[walk[0]] = 1;
  for (let k = 0; k < walk.length; k++) {
    const i = walk[k];
    for (const n of [i - 1, i + 1, i - W, i + W]) {
      if (n < 0 || n >= seen.length || seen[n] || walled[n] || !stands(n) || g.H[n] - g.H[i] > 1.01) continue;
      seen[n] = 1;
      walk.push(n);
    }
  }
  const near = (u, v, r) => {
    for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (seen[cell(u, v) + z * W + x]) return true;
    return false;
  };
  for (const m of GID_LANDMARKS) assert.ok(near(m.u, m.v, 4), m.name);
  // Into every settlement, up to each of its people, and to everything that prowls outside.
  for (const t of GID_SETTLEMENTS) assert.ok(near(t.u, t.v, 7), t.name);
  for (const id of Object.keys(GID_FOLK)) for (const d of folkDefs(id)) assert.ok(near((d.x - GID_ORIGIN.x) / T, (d.z - GID_ORIGIN.z) / T, 2), `${d.name} of ${id} cannot be reached`);
  for (const [region, posts] of Object.entries(OVERWORLD_POSTS)) if (region.startsWith('gid-')) for (const [type, x, z] of posts) assert.ok(near((x - GID_ORIGIN.x) / T, (z - GID_ORIGIN.z) / T, 1), `the ${type} of ${region} cannot be reached`);
  for (const l of GID_LAKES) assert.ok(near(l.u, l.v, Math.ceil(Math.max(l.ru, l.rv) * T * 1.5)), l.id);
  const land = {};
  const got = {};
  for (let i = 0; i < seen.length; i++) {
    if (g.H[i] <= GID_SEA_LEVEL) continue;
    const c = GID_CODES[g.biome[i]];
    land[c] = (land[c] || 0) + 1;
    got[c] = (got[c] || 0) + seen[i];
  }
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.ok(sum(got) / sum(land) > 0.92, `${sum(got) / sum(land)}`);
  for (const c of Object.keys(land)) assert.ok(got[c] / land[c] > 0.7, `${GID_BIOMES[c].name}: ${got[c] / land[c]}`);
});

test('the picture of it on the maps is of the ground as it is (node scripts/gidra-map.mjs)', () => {
  const g = ground();
  const now = thumb((x, z) => (z * W + x) * 4, g.ink);
  const kept = Buffer.from(readFileSync(new URL('../scripts/gidra-map.thumb', import.meta.url), 'utf8'), 'base64');
  assert.equal(kept.length, now.length);
  let off = 0;
  for (let i = 0; i < now.length; i++) off = Math.max(off, Math.abs(now[i] - kept[i]));
  assert.ok(off <= 4, `a part of the map is ${off} of 255 out: run node scripts/gidra-map.mjs`);
  assert.deepEqual([FAR_MAPS.gidra.x, FAR_MAPS.gidra.z, FAR_MAPS.gidra.w, FAR_MAPS.gidra.h], [GID_ORIGIN.x, GID_ORIGIN.z, W, H]);
});

test('the map names it, its countries and its landmarks, and a hunter is told where they are', () => {
  const labels = landMapLabels({ lands: [], raised: new Set(['casindora']) });
  const at = (name) => labels.find((l) => l.name === name);
  assert.equal(at('Gidra').continent, true);
  for (const [name] of GID_MAP_MARKS) assert.ok(at(name), name);
  for (const m of GID_LANDMARKS.filter((m) => m.id !== 'heartstone')) assert.ok(at(m.name), m.name);
  const p = gidToWorld(8.5, 5.9);
  assert.equal(gidraPlace(p.x, p.z, 'x'), 'The Heartstone');
});

test('the closer map draws its tiles from their own ground', () => {
  const p = gidToWorld(3, 2);
  const tiles = casTilesIn(p.x + 4, p.z + 4, 40);
  assert.deepEqual(tiles.map((t) => [t.land, t.key]), [['gidra', 'g3,2']]);
});

test('the guild master\'s map shows it, and knows its ground', async () => {
  assert.ok(chartWorldBounds().minZ <= GID_ORIGIN.z);
  assert.ok(chartLabels().some((l) => l.name === 'Gidra'));
  const p = gidToWorld(GID_LANDING.u, GID_LANDING.v);
  assert.equal(chartTileAt(p.x, p.z).tile.continent, 'gidra');
  assert.ok(casTilesCovering(p.x - 20, p.z - 20, 40, 40).every((t) => t.land === 'gidra' && t.key.startsWith('g')));
  const cas = await loadCasWater();
  const g = groundAt(null, p.x, p.z, cas);
  assert.equal(g.land, 'gidra');
  assert.ok(g.y > 1 && g.walkable);
  assert.equal(groundAt(null, GID_ORIGIN.x + 3, GID_ORIGIN.z + 3, cas).water, true);
});

test('a ship goes there from Windward Haven and back, and a portal stands above the beach', () => {
  const portal = PORTALS.find((p) => p.id === 'gidra');
  assert.equal(continentAt(portal.x, portal.z), 'gidra');
  for (const at of [GID_FERRY.landing, GID_FERRY.haven, portal]) assert.ok(isPortalLanding(at.x, at.z), 'World 1 accepts the arrival');
  // The pier's landward end meets the beach at its own height, and its head stands in the sea.
  const { x, z0, piece, lengths, y } = GID_FERRY.pier;
  const h = (wx, wz) => gidHeightAt(wx - GID_ORIGIN.x, wz - GID_ORIGIN.z);
  assert.ok(Math.abs(h(x, z0 - 0.5) - y) < 0.9, `${h(x, z0 - 0.5)}`);
  assert.ok(h(x, z0 + piece * lengths) < GID_SEA_LEVEL);
  assert.ok(h(portal.x, portal.z) > 2);
});

test('on the whole map every country of Gidra shows its name on its own land', () => {
  // The map runs from Noreldin's west to Casindora's east and from Gidra's north down, with sea round it.
  const [x0, z0, w, h] = [-724, -2442, 4570, 3040];
  const labels = landMapLabels({ lands: [], raised: new Set(['casindora']) })
    .filter((l) => l.z < SEAM_Z)
    .map((l) => ({ ...l, nx: ((l.x - x0) / w) * 100, ny: ((l.z - z0) / h) * 100 }));
  for (const mapW of [740, 765, 820, 1000]) {
    const placed = layoutPlaymapLabels(labels, { mapW, mapH: (mapW * h) / w });
    for (const [name] of GID_MAP_MARKS.filter((m) => m[3] === 'country')) {
      const l = placed.find((p) => p.name === name);
      assert.ok(l.visible, `${name} is missing on a map ${mapW} wide`);
      assert.equal(l.side, '', `${name} was pushed off its land on a map ${mapW} wide`);
    }
  }
});
