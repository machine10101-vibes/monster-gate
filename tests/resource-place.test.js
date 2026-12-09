import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { FISH_PRESETS, fishPreset, fishSiteAt, loadCasWater, oreChoices, presetForWater, treeChoices } from '../src/admin/resourcePlace.js';
import { cleanResources } from '../supabase/functions/_shared/statBounds.js';
import { resourceNode } from '../server/content.js';
import { CAS_FISH_SPOTS } from '../src/data/casindoraFishing.js';
import { CAS_COLS, CAS_ORIGIN, CAS_ROWS, CAS_TILE } from '../src/data/casindora.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('every ore, tree and fish choice the dashboard offers is one World 1 can build', () => {
  const ores = oreChoices();
  const trees = treeChoices();
  assert.ok(ores.some((o) => o.id === 'mithril') && ores.some((o) => o.id === 'iron'));
  assert.ok(trees.length >= 3);
  assert.ok(FISH_PRESETS.length >= 4);
  const rows = [
    ...ores.map((o, i) => ({ id: `res_o${i}`, kind: 'ore', type: o.id, x: 10 + i, z: 10 })),
    ...trees.map((t, i) => ({ id: `res_t${i}`, kind: 'tree', type: t.id, x: 10 + i, z: 20 })),
    ...FISH_PRESETS.map((p, i) => ({ id: `res_f${i}`, kind: 'fish', type: p.water, tool: p.tool, catches: p.catches, x: 10 + i, z: 30, y: 0.3, standX: 12 + i, standZ: 30, standY: 0.6 })),
  ];
  const clean = cleanResources({ add: rows });
  assert.equal(clean.add.length, rows.length, 'the sanitizer keeps every offered choice');
  for (const row of clean.add) assert.ok(resourceNode(row), `${row.kind} ${row.type} builds on the server`);
  assert.equal(fishPreset(FISH_PRESETS[0].key), FISH_PRESETS[0]);
  assert.equal(fishPreset('nope'), null);
  assert.equal(presetForWater('water').water, 'lake');
});

test('a fishing spot placed on Noreldin water finds the water and a dry bank beside it', () => {
  // A pond of radius 4 around the origin on flat ground at height 1.
  const world = {
    landAt: () => true,
    isWater: (x, z) => Math.hypot(x, z) < 4,
    heightAt: () => 1,
    playable: () => true,
  };
  const site = fishSiteAt(world, 2, 0);
  assert.ok(site, 'a spot in the pond is fishable');
  assert.ok(Math.hypot(site.standX, site.standZ) >= 4, 'the hunter stands on the bank');
  assert.ok(Math.hypot(site.standX - 2, site.standZ) <= 6);
  assert.equal(fishSiteAt(world, 30, 30), null, 'dry ground is not a fishing spot');
});

test("a fishing spot placed on Casindora's water matches the water of its real spots", async () => {
  const cas = await loadCasWater();
  const inside = CAS_FISH_SPOTS.filter((s) => s.x >= CAS_ORIGIN.x && s.z >= CAS_ORIGIN.z && s.x < CAS_ORIGIN.x + CAS_COLS * CAS_TILE && s.z < CAS_ORIGIN.z + CAS_ROWS * CAS_TILE);
  assert.ok(inside.length >= 20);
  let found = 0;
  for (const s of inside) {
    const site = fishSiteAt(null, s.x, s.z, cas);
    if (!site) continue;
    found++;
    assert.ok(Math.hypot(site.standX - s.x, site.standZ - s.z) <= 6, `${s.id} stands within reach`);
    assert.ok(Math.abs(site.y - s.y) < 0.6, `${s.id} water height`);
  }
  assert.ok(found >= inside.length - 3, `${found}/${inside.length} real spots read as water`);
});

test('the Spawn Points tab places monsters and resources on the game map', () => {
  const spawns = src('../src/admin/spawns.js');
  const map = src('../src/admin/gameMap.js');
  const css = src('../src/admin/admin.css');
  assert.match(spawns, /data-sp="mode" data-mode="resources"/);
  assert.match(spawns, /resources: resDraft/);
  assert.match(spawns, /mountGameMap\(/);
  assert.match(map, /world\.build\(/);
  assert.match(map, /mountMapDetail\(/);
  assert.match(map, /layoutPlaymapLabels\(/);
  assert.match(css, /\.gm-pin\.res-ore/);
  assert.match(css, /\.gm-map \.playmap-detail \{/);
});
