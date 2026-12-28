import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { GROUND_HIGH, groundAt, loadCasWater } from '../src/admin/resourcePlace.js';
import { groundLine, typeHue } from '../src/admin/spawns.js';
import { paintWorldMapMarks } from '../src/ui/mapMarks.js';
import { mapSignCanvas } from '../src/ui/mapSigns.js';
import { CAS_ORIGIN } from '../src/data/casindora.js';
import { WATER_Y, ZONE } from '../src/world/terrain.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// A small stand-in world: flat land at height 4 with a pond, a town square, a wall and a den with its own floor.
const fakeWorld = () => ({
  landAt: (x, z) => x >= 0 && z >= 0 && x < 200 && z < 200,
  isWater: (x, z) => Math.hypot(x - 50, z - 50) < 5,
  heightAt: (x, z) => (Math.hypot(x - 50, z - 50) < 5 ? 0.1 : x >= 300 ? 2.05 : 4),
  playable: (x, z) => !(x > 100 && x < 102),
  zoneAt: (x, z) => (Math.hypot(x - 150, z - 150) < 10 ? ZONE.TOWN : ZONE.FIELD),
  morrowDen: { name: 'The Antlered Barrow', contains: (x, z) => x >= 300 && x < 340 && z >= 0 && z < 40 },
});

test('the ground under a spawn point gives its height and says what is wrong with it', () => {
  const world = fakeWorld();
  const open = groundAt(world, 20, 20);
  assert.deepEqual([open.land, open.y, open.water, open.walkable, open.note], ['noreldin', 4, false, true, '']);
  const pond = groundAt(world, 50, 50);
  assert.equal(pond.water, true);
  assert.equal(pond.y, Math.round(WATER_Y * 10) / 10, 'water reads as its surface');
  assert.match(pond.note, /Water/);
  assert.match(groundAt(world, 101, 20).note, /Not walkable/);
  assert.equal(groundAt(world, 150, 150).town, true);
  assert.match(groundAt(world, 150, 150).note, /town/);
  const den = groundAt(world, 310, 10);
  assert.deepEqual([den.land, den.area, den.y], ['area', 'The Antlered Barrow', 2.1], 'a den is read from its own floor, not the land');
  const sea = groundAt(world, -500, -500, null);
  assert.equal(sea.land, '');
  assert.ok(Number.isNaN(sea.y));
});

test("Casindora's ground comes from its own terrain when the world has not loaded it", async () => {
  const cas = await loadCasWater();
  const g = groundAt({ landAt: () => null }, CAS_ORIGIN.x + 700, CAS_ORIGIN.z + 700, cas);
  assert.equal(g.land, 'casindora');
  assert.ok(Number.isFinite(g.y) && g.y >= 0 && g.y <= 40, `height ${g.y}`);
  assert.match(groundLine(g), /^Casindora · ground height /);
});

test('every monster kind gets a steady pin hue, and the ground line names the land', () => {
  assert.equal(typeHue('slime'), typeHue('slime'));
  assert.notEqual(typeHue('slime'), typeHue('wolf'));
  for (const t of ['slime', 'wolf', 'gloamhound', '']) assert.ok(typeHue(t) >= 0 && typeHue(t) < 360);
  assert.equal(groundLine(groundAt(fakeWorld(), 20, 20)), 'Noreldin · ground height 4');
  assert.match(groundLine(groundAt(fakeWorld(), 310, 10)), /^The Antlered Barrow · ground height 2\.1/);
  assert.equal(groundLine(null), '');
  assert.ok(GROUND_HIGH > 4);
});

test('the guild map and the hunter map paint the same landmarks', () => {
  const stamped = [];
  const ctx = { save() {}, restore() {}, translate() {}, rotate() {}, drawImage: (sign) => stamped.push(sign) };
  const made = globalThis.document;
  // A brush that takes any stroke: only which signs are stamped matters here.
  const brush = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => brush), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  try {
    paintWorldMapMarks(ctx, {}, -576, -720, 1);
    assert.ok(stamped.includes(mapSignCanvas('gate')) && stamped.includes(mapSignCanvas('guild')), 'the Gate and the Guild are marked');
  } finally {
    if (made) globalThis.document = made;
    else delete globalThis.document;
  }
  const hud = src('../src/ui/hud.js');
  const map = src('../src/admin/gameMap.js');
  assert.match(hud, /paintWorldMapMarks\(ctx, game\.world, ox, oz, mapScale\)/);
  assert.match(map, /paintWorldMapMarks\(ctx, world, ox, oz, mapScale\)/);
  assert.match(map, /visibleMonsterGates\(world\)/);
  assert.match(map, /playmap-leads/);
});

test('the guild map handles like the world map and places points precisely', () => {
  const map = src('../src/admin/gameMap.js');
  const spawns = src('../src/admin/spawns.js');
  const css = src('../src/admin/admin.css');
  // Like the hunter's map: pinch with two pointers, double click in and back out, names hide.
  assert.match(map, /pointers\.size >= 2/);
  assert.match(map, /view\.scale >= MAX_ZOOM - 0\.01 \? 1 : view\.scale \* 2/);
  // The spawn map zooms one step closer than the hunter's world map.
  assert.match(map, /const MAX_ZOOM = 80;/);
  assert.match(map, /labels-off/);
  // Precise: the cross and a selected point the guild added drag; arrow keys nudge by 0.1 (Shift: 1).
  assert.match(map, /opts\.onMove\?\.\(was\.pinId/);
  assert.match(map, /event\.shiftKey \? 1 : 0\.1/);
  // Pins are found from where they are drawn: the browser misses them on a map scaled tens of times.
  assert.match(map, /const hitAt = /);
  assert.match(spawns, /onNudge: /);
  assert.match(spawns, /data-sp="move-built"/);
  assert.match(spawns, /data-sp="edit-apply"/);
  // A monster's height follows the ground: World 1 only moves a monster within 3 of its post's height.
  assert.match(spawns, /ui\.addY = Math\.max\(0, Math\.min\(40, ui\.ground\.y\)\)/);
  assert.match(css, /\.gm-map\.labels-off \.playmap-label/);
  assert.match(css, /\.sp-side \{ position: sticky;/);
});
