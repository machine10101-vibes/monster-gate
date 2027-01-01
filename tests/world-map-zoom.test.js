import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layoutPlaymapLabels } from '../src/ui/hudLayout.js';
import { landMapLabels } from '../src/ui/hud.js';
import { squarePlan, chunkKind, DETAIL_LEVELS } from '../src/ui/mapDetail.js';
import { casTilesIn } from '../src/world/mapGround.js';
import { CAS_MAP_MARKS, CAS_ORIGIN, CAS_TILE, LAKES, PADS, PLACES, casToWorld } from '../src/data/casindora.js';
import { GATE, MINE, TOWN, FARM, LAKE } from '../src/world/terrain.js';
import { CAVE_MOUTH } from '../src/world/southford.js';
import { OASIS } from '../src/world/desert.js';
import { buildTower } from '../src/world/falenstineModels.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the world map zooms far enough to see the world itself, the small den maps less', () => {
  const hud = src('../src/ui/hud.js');
  assert.match(hud, /const WORLDMAP_MAX_ZOOM = 48;/);
  assert.match(hud, /const maxZoom = instanced \? PLAYMAP_MAX_ZOOM : WORLDMAP_MAX_ZOOM;/);
  assert.match(hud, /mountMapDetail\(\{/);
  // The detail levels step from wide squares to fine ones as the zoom grows.
  assert.ok(DETAIL_LEVELS.length >= 2);
  assert.ok(DETAIL_LEVELS[0].size > DETAIL_LEVELS[1].size && DETAIL_LEVELS[0].from < DETAIL_LEVELS[1].from);
});

test('small names crowded out of the full map appear once the map is zoomed in', () => {
  const pins = [
    { name: 'Durnhal Hold', nx: 50, ny: 50, city: true },
    { name: 'Kragmor', nx: 52, ny: 54 },
    { name: 'Highmead Crossing', nx: 54, ny: 52 },
  ];
  const full = layoutPlaymapLabels(pins, { mapW: 720, mapH: 560 });
  assert.equal(full.find((p) => p.name === 'Kragmor').visible, false);
  const zoomed = layoutPlaymapLabels(pins, { mapW: 720 * 12, mapH: 560 * 12 });
  for (const name of ['Durnhal Hold', 'Kragmor', 'Highmead Crossing']) assert.ok(zoomed.find((p) => p.name === name).visible, name);
  // Zoomed in, every name sits right at its own pin (a side label), not nudged away from it.
  for (const p of zoomed) assert.ok(Math.hypot(p.x - p.ax, p.y - p.ay) < 1, p.name);
});

test('Oakhollow’s names sit on the places themselves', () => {
  const labels = landMapLabels({ lands: [], farMarks: [] });
  const at = (name) => labels.find((l) => l.name === name);
  const near = (name, x, z, r = 0.5) => {
    const l = at(name);
    assert.ok(l, name);
    assert.ok(Math.hypot(l.x - x, l.z - z) <= r, `${name} at ${l.x},${l.z}, place at ${x},${z}`);
  };
  near('Monster Gate', GATE.x, GATE.z);
  near('Greyrock Pit', MINE.x, MINE.z);
  near('Oakhollow', TOWN.x, TOWN.z);
  near("Tobin's Farm", (FARM.x0 + FARM.x1) / 2, (FARM.z0 + FARM.z1) / 2);
  near('Mirrormere', LAKE.x, LAKE.z);
  near('Darksycle Cave', CAVE_MOUTH.x, CAVE_MOUTH.z);
});

test('the Oasis name sits on its pool', () => {
  const hud = src('../src/ui/mapLabels.js');
  assert.match(hud, /name === 'Oasis'\) \{[^}]*cx = OASIS\.x;[^}]*cz = OASIS\.z;/);
  assert.ok(Number.isFinite(OASIS.x) && Number.isFinite(OASIS.z));
});

test('every Casindora map name sits on its place in the continent plan', () => {
  const lakes = new Map(LAKES.map((l) => [l.name, l]));
  const pads = new Map(PADS.map((p) => [p.name, p]));
  const places = new Map(PLACES.map(([name, u, v, r]) => [name, { u, v, r }]));
  // Short map names for places the HUD calls by their full name.
  const full = { Sunwell: 'Sunwell Oasis', Frostgaze: 'Frostgaze Camp', Deepdelve: 'The Deepdelve', Frostvein: 'Frostvein Gorge', Redgorge: 'Redgorge Canyon', Copperbluff: 'Copperbluff Pit' };
  let checked = 0;
  for (const [name, u, v] of CAS_MAP_MARKS) {
    const key = full[name] || name;
    const exact = lakes.get(key) || pads.get(key);
    const ref = exact || places.get(key);
    assert.ok(ref, `${name} is a place of the plan`);
    const tol = exact ? 0.05 : Math.max(0.05, ref.r * 0.5);
    assert.ok(Math.hypot(ref.u - u, ref.v - v) <= tol, `${name} at ${u},${v}, place at ${ref.u},${ref.v}`);
    checked++;
  }
  assert.equal(checked, CAS_MAP_MARKS.length);
  // Every named place of the continent is on the map.
  const marked = new Set(CAS_MAP_MARKS.map(([n]) => full[n] || n));
  for (const p of PADS) if (p.town) assert.ok(marked.has(p.name), `${p.name} is named on the map`);
  for (const [name] of PLACES) assert.ok(marked.has(name), `${name} is named on the map`);
});

test('a map square is photographed, made from previews, or left to the painted sea', () => {
  const T = CAS_TILE;
  const tileAt = (cx, cz) => ({ x: CAS_ORIGIN.x + cx * T, z: CAS_ORIGIN.z + cz * T });
  const a = tileAt(11, 5);
  const b = tileAt(12, 5);
  const world = {
    lands: [{ kind: 'casindora', x0: a.x, z0: a.z }],
    casindora: { byKey: new Map([['11,5', {}], ['12,5', {}]]), tiles: new Map([['11,5', {}]]) },
  };
  // Inside a built tile: a photo.
  assert.equal(chunkKind(world, a.x + 40, a.z + 40, 40), 'photo');
  // Over a tile not built yet: its preview is made for the picture.
  const plan = squarePlan(world, b.x + 40, b.z + 40, 40);
  assert.equal(plan.kind, 'preview');
  assert.deepEqual(plan.tiles.map((t) => t.key), ['12,5']);
  // Near the edge of a built tile, the unbuilt neighbour leaning over it is made too.
  const edge = squarePlan(world, a.x + T - 40, a.z + 40, 40);
  assert.equal(edge.kind, 'preview');
  assert.deepEqual(edge.tiles.map((t) => t.key), ['12,5']);
  // Open sea far from any land: nothing to make.
  assert.equal(chunkKind(world, tileAt(2, 1).x, tileAt(2, 1).z, 40), null);
  // Casindora's grid holds the square's tiles, no more.
  assert.deepEqual(casTilesIn(a.x, a.z, T).map((t) => t.key), ['11,5']);
});

test('the zoomed map shows unbuilt Casindora as the world would, without touching the world', () => {
  const prev = src('../src/world/mapCasPreview.js');
  // Same ground (blended into Falenstine at its border, as a built tile is), water, rivers and dressing as a built tile.
  assert.match(prev, /spec\.blend\?\.\(world, drawn\);/);
  assert.match(src('../src/world/casindoraStream.js'), /blend: \(world, land\) => blendIntoDrawn\(land, \(x, z\) => falenstineLandAt\(world, x, z\)\)/);
  assert.match(prev, /buildTerrainMeshes\(drawnData\(drawn\), world\.mats\.terrain/);
  assert.match(prev, /buildTileWater\(data, cx, cz, world\.waterMat, shift, spec\)/);
  assert.match(prev, /spec\.dress\(world, \{ info, group \}, data, ctx, plan\)/);
  // ...but nothing that changes the world: no colliders, no lands, no choppable trees, no folk.
  assert.match(prev, /circle\(\) \{\},\s*box\(\) \{\},/);
  assert.doesNotMatch(prev, /world\.lands\.push|addCollider|worldTrees|\.after/);
  const photo = src('../src/world/mapPhoto.js');
  assert.match(photo, /for \(const p of extras\) p\.group\.removeFromParent\(\);/);
});

test('Falenstine’s cone roofs are roof-coloured, not black', () => {
  const parts = buildTower(3.8, 13, 'blue', true);
  const solid = parts.find((p) => p.kind === 'solid');
  const col = solid.geo.getAttribute('color');
  const pos = solid.geo.getAttribute('position');
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) maxY = Math.max(maxY, pos.getY(i));
  let black = 0;
  let roof = 0;
  for (let i = 0; i < pos.count; i++) {
    // The cone, below the banner pole.
    if (pos.getY(i) < 13.5 || pos.getY(i) > 18) continue;
    roof++;
    if (col.getX(i) + col.getY(i) + col.getZ(i) < 0.03) black++;
  }
  assert.ok(roof > 100, `roof vertices ${roof}`);
  assert.equal(black, 0, `${black} black roof vertices of ${roof}`);
});

test('Falenstine’s country names sit on their places', async () => {
  const { FALENSTINE_MAP_MARKS, FARMS, HAMLET, INN, SHRINE } = await import('../src/data/falenstineCountry.js');
  const at = new Map(FALENSTINE_MAP_MARKS.map(([n, x, z]) => [n, { x, z }]));
  const near = (name, x, z) => assert.ok(Math.hypot(at.get(name).x - x, at.get(name).z - z) < 1, name);
  near('Saltwick', HAMLET.well.x, HAMLET.well.z);
  for (const f of FARMS) near(f.name, f.house.x, f.house.z);
  near('The Weary Pilgrim', INN.inn.x, INN.inn.z);
  near('Wayside Shrine', SHRINE.x, SHRINE.z);
});

test('close-up squares are laid out in screen pixels so neighbours meet at any zoom', () => {
  const s = src('../src/ui/mapDetail.js');
  // Placed in the zoomed map's own pixels, each square is rounded before the zoom and gaps open between them.
  assert.match(s, /layer\.style\.transform = `scale\(\$\{1 \/ s\}\)`/);
  assert.match(s, /const r = Math\.round\(\(\(x0 \+ size - ox\) \/ mapW\) \* layerW\)/);
  assert.match(s, /canvas\.style\.width = `\$\{r - l\}px`/);
  assert.match(s, /sizeLayer\(view\);/);
  assert.match(s, /place\(have\.canvas, x, z, s\);/);
  const css = src('../src/style.css');
  assert.match(css, /\.playmap-detail \{\s*position: absolute;\s*left: 0;\s*top: 0;\s*transform-origin: 0 0;/);
});

test('hud.js binds every re-exported name it also calls (openPanel("map") threw on landMapLabels)', () => {
  // `export { x } from './m.js'` creates no local binding: calling x() in the same file throws a ReferenceError.
  // The world map hit this and never wired its wheel, pinch or +/- zoom.
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  const imported = new Set();
  for (const m of hud.matchAll(/^import\s*\{([^}]*)\}\s*from/gm)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop();
      if (name) imported.add(name);
    }
  }
  for (const m of hud.matchAll(/^export\s*\{([^}]*)\}\s*from/gm)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/)[0];
      if (!name) continue;
      const called = new RegExp(`(?<![.\\w])${name}\\s*\\(`).test(hud);
      assert.ok(!called || imported.has(name), `${name} is called in hud.js but only re-exported, not imported`);
    }
  }
  assert.ok(imported.has('landMapLabels'), 'the world map builds its labels with landMapLabels');
});
