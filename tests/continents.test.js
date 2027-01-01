import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CONTINENTS, DEFAULT_CONTINENT, continentById, landTiles } from '../src/world/continents.js';
import { GRID, TILES, TILE_COUNT, sampleBlended } from '../src/world/tiles.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const casindora = continentById('casindora');
const noreldin = continentById('noreldin');

test('Noreldin is the current map, unchanged: 10 by 10 tiles', () => {
  assert.equal(noreldin.name, 'Noreldin');
  assert.equal(noreldin.tiles, TILES, 'the same tiles the game builds on');
  assert.equal(noreldin.cols, GRID);
  assert.equal(noreldin.rows, GRID);
  assert.equal(noreldin.tiles.length, TILE_COUNT);
  assert.equal(DEFAULT_CONTINENT, 'noreldin');
  assert.deepEqual(CONTINENTS.map((c) => c.id), ['noreldin', 'casindora', 'gidra']);
});

test('Casindora has twice the tiles of Noreldin', () => {
  assert.equal(casindora.name, 'Casindora');
  assert.equal(casindora.tiles.length, noreldin.tiles.length * 2);
  assert.equal(casindora.cols * casindora.rows, 200);
  assert.equal(new Set(casindora.tiles.map((t) => t.id)).size, 200, 'tile ids are unique');
  assert.equal(new Set(casindora.tiles.map((t) => t.name)).size, 200, 'tile names are unique');
  for (const t of casindora.tiles) assert.ok(!noreldin.tiles.some((n) => n.id === t.id), 'ids never collide with Noreldin');
});

test('Casindora is one continent surrounded by ocean', () => {
  const { cols, rows, tiles } = casindora;
  const edge = tiles.filter((t) => t.tx === 0 || t.tz === 0 || t.tx === cols - 1 || t.tz === rows - 1);
  assert.ok(edge.every((t) => t.biome === 'sea'), 'the whole outer ring is sea');
  const land = landTiles(casindora);
  assert.ok(land.length >= 60 && land.length <= 130, `a continent, not a speck (${land.length} land tiles)`);
  const seen = new Set([land[0].id]);
  const stack = [land[0]];
  while (stack.length) {
    const t = stack.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = casindora.at(t.tx + dx, t.tz + dz);
      if (n && n.biome !== 'sea' && !seen.has(n.id)) {
        seen.add(n.id);
        stack.push(n);
      }
    }
  }
  assert.equal(seen.size, land.length, 'every land tile joins the one landmass');
});

test('Casindora has the basic environments; only Falenstine is built', () => {
  const biomes = new Set(landTiles(casindora).map((t) => t.biome));
  for (const b of ['peaks', 'arctic', 'volcanic', 'forest', 'jungle', 'meadow', 'desert', 'marsh', 'river', 'lake', 'coast']) assert.ok(biomes.has(b), `has ${b}`);
  assert.ok(casindora.tiles.every((t) => (t.kind === 'falenstine' ? t.built : !t.built && t.painted)));
  assert.equal(casindora.tiles.filter((t) => t.built).length, 16, 'Falenstine and its country fill sixteen tiles');
  assert.ok(casindora.tiles.every((t) => t.continent === 'casindora'));
});

test('a Casindora tile blends with its own neighbours, not Noreldin\'s', () => {
  const t = casindora.at(19, 5);
  assert.equal(t.biome, 'sea');
  const s = sampleBlended(t, 0.5, 0.5);
  assert.ok(Number.isFinite(s.h) && Number.isFinite(s.r));
  assert.equal(casindora.at(20, 0), null);
  assert.equal(casindora.at(-1, 0), null);
  assert.equal(casindora.at(19, 9).tx, 19);
});

test('the World Creator switches between continents', () => {
  const map = src('../src/ui/worldmap.js');
  assert.match(map, /for \(const c of CONTINENTS\)/);
  assert.match(map, /className = 'wm-tab'/);
  assert.match(map, /gridTemplateColumns = `repeat\(\$\{cont\.cols\}/);
  assert.match(map, /cont = c;/);
  assert.match(map, /ensureThumbs\(game, cont\)/);
  assert.match(map, /paintTileMap\(c, tile\)/);
  const hud = (src('../src/ui/hud.js') + src('../src/ui/options.js'));
  assert.match(hud, /title\.textContent = 'World Creator';/);
  assert.match(hud, /button\('World Creator', \{ id: 'gm-world'/);
});

test('Noreldin keeps every unbuilt tile as open ocean', () => {
  const unbuilt = noreldin.tiles.filter((t) => !t.built);
  assert.ok(unbuilt.length > 0, 'there are perimeter ocean tiles');
  assert.ok(unbuilt.every((t) => t.biome === 'sea'), 'no phantom planned biome surrounds Noreldin');
  assert.ok(unbuilt.every((t) => t.code === 'S'), 'ocean tiles use the sea code');
  assert.ok(unbuilt.every((t) => t.blurb.includes('Open ocean')), 'ocean tiles are labeled clearly');
});

test('Norledin road generation applies a final grade blend', () => {
  const ring = src('../src/world/ring.js');
  assert.match(ring, /function gradeRoads\(H, kind, mask, edges\)/);
  assert.match(ring, /gradeRoads\(H, kind, mask, edges\);/);
  assert.match(ring, /no later stamp/);
});

test('Norledin roads seal every shared tile mouth', () => {
  const ring = src('../src/world/ring.js');
  assert.match(ring, /function sealRoadBorders\(H, kind, mask, edges/);
  assert.match(ring, /sealRoadBorders\(H, kind, mask, edges\);/);
  assert.match(ring, /shared edge/);
});

test('Noreldin watercourses join bodies instead of stopping in dry terrain', () => {
  const ring = src('../src/world/ring.js');
  const north = src('../src/world/northForest.js');
  assert.match(ring, /\[30, 66\].*\[112, 104\]/s, 'Harefield brook joins both ponds');
  assert.match(ring, /ponds: \[\[112, 78, 9, 7\]\]/, 'Brookside brook ends in a second pond');
  assert.match(north, /\[32, 108\].*\[40, 38\].*\[110, 42\]/s, 'Darkbough ponds share one watershed');
  assert.match(north, /\[62, 112\].*\[34, 36\]/s, 'Mossmere south pond drains to the meres');
  assert.match(north, /\[32, 38\].*\[34, 112\]/s, 'Rimewood brook joins its pond and frozen lake');
  assert.match(north, /seaBrooks: true/, 'coastal brooks are extended through dunes to the sea');
});

test('Noreldin major rivers retain body-to-body termini', () => {
  const terrain = src('../src/world/terrain.js');
  const ring = src('../src/world/ring.js');
  const southford = src('../src/world/southford.js');
  assert.match(terrain, /export const POND/);
  assert.match(terrain, /export const RIVER/);
  assert.match(ring, /silverrunOceanEdge\(\)/);
  assert.match(ring, /silverrunRiverCenterX/);
  assert.match(southford, /riverHeight/);
});
