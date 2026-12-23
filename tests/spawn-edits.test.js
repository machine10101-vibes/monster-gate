import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { cleanSpawns, countStatOverrides, describeStatChanges, sanitizeStatOverrides } from '../supabase/functions/_shared/statBounds.js';
import { applySpawnEdits, createMonsters } from '../server/content.js';
import {
  SPAWN_VIEW_MIN, fitSpawnView, panSpawnView, pointInSpawnView, spawnGridStep, squareSpawnView, zoomSpawnView,
} from '../src/admin/spawns.js';
import {
  CAS_DETAIL_MAX, blitChartTile, casTilesCovering, chartPixel, chartWorldBounds, createSpawnChartBuffer,
  loadCasGround, paintChartDens, paintSpawnDetail,
} from '../src/admin/spawnChart.js';
import { originOf, TILES } from '../src/world/tiles.js';
import { CAS_ORIGIN } from '../src/data/casindora.js';

test('spawn edits keep only real posts, and an empty edit is left off the document', () => {
  const doc = sanitizeStatOverrides({
    spawns: {
      remove: ['field_slime_0', 'field_slime_0', 'custom_nope', 'Bad!', 4],
      add: [
        { id: 'custom_boar1', type: 'boar', x: 70.04, z: 80, y: 3 },
        { id: 'custom_boar1', type: 'slime', x: 1, z: 1 },
        { id: 'not_custom', type: 'boar', x: 1, z: 1 },
        { id: 'custom_bad', type: 'Bad Type', x: 1, z: 1 },
        { id: 'custom_far', type: 'boar', x: 9000, z: 1 },
      ],
    },
  });
  assert.deepEqual(doc.spawns, {
    remove: ['field_slime_0'],
    add: [{ id: 'custom_boar1', type: 'boar', x: 70, z: 80, y: 3 }],
  });
  assert.equal(countStatOverrides(doc), 2);
  assert.equal(sanitizeStatOverrides({ spawns: { remove: [], add: [] } }).spawns, undefined);
  assert.deepEqual(cleanSpawns(null), { remove: [], add: [] });
});

test('the change log names added and removed posts without disturbing stat lines', () => {
  const before = { monsters: { slime: { hp: 10 } } };
  const after = {
    monsters: { slime: { hp: 20 }, boar: { dmg: 4 } },
    gear: { ironsword: { dmg: 9 } },
    spawns: {
      remove: ['field_slime_0'],
      add: [{ id: 'custom_boar1', type: 'boar', x: 70, z: 80, y: 3 }],
    },
  };
  const lines = describeStatChanges(before, after);
  assert.deepEqual(lines.slice(0, 3), ['monsters.slime.hp: 10 -> 20', 'monsters.boar.dmg: default -> 4', 'gear.ironsword.dmg: default -> 9']);
  assert.ok(lines.includes('spawns.remove field_slime_0'));
  assert.ok(lines.includes('spawns.add custom_boar1 boar at 70,80'));
});

test('applying edits drops a built-in post and adds a custom one, and skips an unknown type', () => {
  const built = createMonsters();
  const id = built.find((m) => m.type === 'slime' && !m.rift).id;
  const list = [
    { id, type: 'slime' },
    { id: 'rift_one', type: 'slime', rift: true, riftRunId: 'run' },
  ];
  const next = applySpawnEdits(list, {
    remove: [id, 'rift_one'],
    add: [
      { id: 'custom_boar1', type: 'boar', x: 70, z: 80, y: 4 },
      { id: 'custom_nope', type: 'not_a_monster', x: 1, z: 1, y: 3 },
    ],
  });
  assert.equal(next.some((m) => m.id === id), false);
  assert.equal(next.some((m) => m.id === 'rift_one'), false, 'a plain list has no rift exception; the live world keeps those');
  const added = next.find((m) => m.id === 'custom_boar1');
  assert.equal(added?.type, 'boar');
  assert.equal(added?.customSpawn, true);
  assert.equal(added?.x, 70);
  assert.equal(next.some((m) => m.id === 'custom_nope'), false);
});

test('the spawn map zooms toward the cursor and a click there is that ground', () => {
  const view = { cx: 100, cz: 50, w: 200, h: 100 };
  const ax = 40;
  const az = 80;
  const u = (ax - (view.cx - view.w / 2)) / view.w;
  const v = (az - (view.cz - view.h / 2)) / view.h;
  assert.deepEqual(pointInSpawnView(view, u, v), { x: ax, z: az });
  const closer = zoomSpawnView(view, 0.5, ax, az);
  assert.equal(closer.w, 100);
  assert.equal(closer.h, 50);
  assert.deepEqual(pointInSpawnView(closer, u, v), { x: ax, z: az }, 'the ground under the cursor stays put');
  const fitted = fitSpawnView([{ x: 0, z: 0 }, { x: 200, z: 100 }]);
  assert.ok(fitted.w > 200 && fitted.h > 100);
  assert.deepEqual(pointInSpawnView({ cx: 10, cz: 20, w: 40, h: 80 }, 0, 0), { x: -10, z: -20 });
  assert.deepEqual(panSpawnView({ cx: 10, cz: 20, w: 40, h: 80 }, 5, -3), { cx: 15, cz: 17, w: 40, h: 80 });
  assert.equal(zoomSpawnView({ cx: 0, cz: 0, w: 20, h: 20 }, 0.1, 0, 0).w, SPAWN_VIEW_MIN);
  assert.equal(spawnGridStep(16), 2);
  assert.equal(spawnGridStep(5000), 500);
  const src = readFileSync(new URL('../src/admin/spawns.js', import.meta.url), 'utf8');
  assert.match(src, /data-sp="zin"/);
  assert.match(src, /Scroll to zoom in/);
  assert.match(src, /addEventListener\('wheel'/);
  assert.match(src, /class="sp-chart"/);
  assert.match(src, /North is up/);
  assert.match(src, /loadSpawnChart/);
  assert.match(src, /\(-dy \/ rect.height\) \* h/);
  assert.match(src, /squareSpawnView/);
  assert.match(src, /view\.w <= 40/);
  assert.match(src, /loadCasGround/);
  const wide = squareSpawnView({ cx: 10, cz: 20, w: 100, h: 100 }, 200, 100);
  assert.equal(wide.cx, 10);
  assert.equal(wide.cz, 20);
  assert.ok(Math.abs(wide.w / wide.h - 2) < 0.001, 'a wide panel keeps world steps square');
});

test('the ledger rail opens Spawns and Portals for a guild master only', () => {
  const html = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/admin/main.js', import.meta.url), 'utf8');
  assert.match(html, /data-tab="spawns"/);
  assert.match(main, /import\('\.\/spawns\.js'\)/);
  assert.match(main, /\['balance', 'skills', 'spawns', 'portals', 'instances', 'traffic'\]\.includes\(state\.tab\) && !state\.canPromote/);
  assert.match(html, /data-tab="portals"/);
  assert.match(main, /state\.tab === 'portals' && state\.canPromote/);
  assert.match(main, /import\('\.\/portals\.js'\)/);
  assert.match(html, /data-tab="instances"/);
  assert.match(main, /state\.tab === 'instances' && state\.canPromote/);
  assert.match(main, /import\('\.\/instances\.js'\)/);
});

test('the spawn chart paints land, sea, and the dens', () => {
  const bounds = chartWorldBounds();
  assert.ok(bounds.minX <= 0 && bounds.maxX > CAS_ORIGIN.x);
  assert.ok(bounds.minZ <= CAS_ORIGIN.z);
  assert.ok(bounds.maxZ >= 1540, 'the dens south of the sea are on the chart');
  const chart = createSpawnChartBuffer(8);
  const oak = TILES.find((t) => t.kind === 'oakhollow');
  const o = originOf(oak);
  blitChartTile(chart, oak, o.x, o.z);
  const land = chartPixel(chart, o.x + 72, o.z + 72);
  const li = (land.y * chart.width + land.x) * 4;
  assert.ok(chart.data[li + 1] > chart.data[li + 2], 'Oakhollow reads as land');
  const sea = chartPixel(chart, bounds.minX + 1, bounds.minZ + 1);
  const si = (sea.y * chart.width + sea.x) * 4;
  assert.ok(chart.data[si + 2] > chart.data[si], 'open water stays blue');
  paintChartDens(chart);
  let cave = 0;
  for (let z = 1300; z < 1540; z += 16) {
    for (let x = 800; x < 1040; x += 16) {
      const p = chartPixel(chart, x + 0.5, z + 0.5);
      const i = (p.y * chart.width + p.x) * 4;
      if (chart.data[i] !== 29) cave += 1;
    }
  }
  assert.ok(cave > 8, 'the Durnhal Deeps are drawn on the chart');
});

test('a close spawn view paints real ground cells and keeps a wide view on the chart', async () => {
  const tiles = casTilesCovering(CAS_ORIGIN.x + 7 * 144, CAS_ORIGIN.z + 7 * 144, 80, 80);
  assert.ok(tiles.some((t) => t.cx === 7 && t.cz === 7));
  const wide = await loadCasGround(0, 0, CAS_DETAIL_MAX + 1, 400);
  assert.equal(wide.size, 0);
  const T = 144;
  const data = {
    H: new Float32Array(T * T).fill(2),
    tint: new Float32Array(T * T * 3).fill(0.2),
    water: new Float32Array(T * T).fill(-99),
    top: new Uint8Array(T * T),
  };
  data.tint[0] = 1;
  data.tint[1] = 0;
  data.tint[2] = 0;
  const casTiles = new Map([['0,0', { x: CAS_ORIGIN.x, z: CAS_ORIGIN.z, data }]]);
  const close = paintSpawnDetail({
    width: 8, height: 8, minX: CAS_ORIGIN.x, minZ: CAS_ORIGIN.z, worldW: 4, worldH: 4, casTiles,
  });
  assert.ok(close[0] > 200 && close[1] < 40, 'the cell under the cursor keeps its ground colour');
  const den = paintSpawnDetail({
    width: 4, height: 4, minX: 800 + 119, minZ: 1300 + 213, worldW: 4, worldH: 4, casTiles: new Map(),
  });
  assert.ok(den[0] > 80 && den[2] < den[0], 'a den room is its floor, not empty sea');
  const oak = paintSpawnDetail({
    width: 2, height: 2, minX: 20, minZ: 20, worldW: 40, worldH: 40, casTiles: new Map(),
  });
  assert.ok(oak[1] > oak[2], 'Oakhollow is sampled per pixel when zoomed in');
});
