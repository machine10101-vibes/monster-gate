import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { ARENAS, ARENA_IDS } from '../src/data/arenas.js';
import { pitSides } from '../src/world/arenas/floor.js';
import { coat, nearest, SPAN } from '../src/world/arenas/floorPaint.js';
import * as FLOORS from '../src/world/arenas/floors.js';
import { gateFront } from '../src/world/arenas/gates.js';
import { LAMP_TOP } from '../src/world/arenas/lamps.js';
import { buildPiece, SUNK } from '../src/world/arenas/pieces.js';
import { SKYLINE, skylineAt } from '../src/world/arenas/skylinePaint.js';
import { THEMES } from '../src/world/arenas/themes.js';
import { BANNER, clothAt, WALL, wallAt } from '../src/world/arenas/walls.js';
import { eagle, lion } from '../src/world/arenas/crests.js';

/** The furthest a carved piece reaches past what a hunter bumps into, and how much of that ground it fills. */
function reach(o, parts) {
  let over = 0;
  const far = [0, 0, 0, 0];
  for (const { geo } of parts) {
    const at = geo.attributes.position;
    for (let i = 0; i < at.count; i++) {
      // From the shin to the top of a hunter's head: boughs overhead and rubble under foot stop nobody.
      if (at.getY(i) < 0.25 || at.getY(i) > 1.9) continue;
      const [x, z] = [at.getX(i), at.getZ(i)];
      over = Math.max(over, o.r ? Math.hypot(x, z) - o.r : Math.max(Math.abs(x) - o.hw, Math.abs(z) - o.hd));
      [x, -x, z, -z].forEach((d, k) => { far[k] = Math.max(far[k], d); });
    }
  }
  return { over, fills: Math.min((far[0] + far[1]) / 2 / (o.r || o.hw), (far[2] + far[3]) / 2 / (o.r || o.hd)) };
}

test('what stands on the sand looks as big as the thing a hunter bumps into', () => {
  for (const a of ARENAS) a.obstacles.forEach((o, k) => {
    if (SUNK.includes(o.piece)) return;
    const { over, fills } = reach(o, buildPiece(o, 1 + (k >> 1)));
    assert.ok(over < 0.62, `${a.id}'s ${o.piece} reaches ${over.toFixed(2)} m past its own edge`);
    assert.ok(fills > 0.75, `${a.id}'s ${o.piece} fills ${Math.round(fills * 100)}% of its ground`);
  });
});

test('both ends of a coliseum are carved alike, and a team knows its own gate by its light', () => {
  const size = (parts, kind) => parts.find((p) => p.kind === kind).geo.attributes.position.count;
  for (const id of ARENA_IDS) {
    const [crimson, azure] = [0xff5a48, 0x4aa0ff].map((light) => gateFront(id, light).parts());
    assert.equal(size(crimson, 'solid'), size(azure, 'solid'), id);
    assert.equal(size(crimson, 'glow'), size(azure, 'glow'), id);
    assert.notDeepEqual(crimson.find((p) => p.kind === 'glow').geo.attributes.color.array, azure.find((p) => p.kind === 'glow').geo.attributes.color.array, id);
  }
});

test('every brazier holds its coals where the builder lights the fire', () => {
  for (const id of ARENA_IDS) {
    const parts = THEMES[id].post().parts();
    const coals = parts.find((p) => p.kind === 'glow').geo;
    coals.computeBoundingBox();
    assert.ok(Math.abs(coals.boundingBox.max.y - LAMP_TOP) < 0.25, `${id}: coals to ${coals.boundingBox.max.y}`);
  }
});

test('the wall, the banners and the horizon are painted all over, in colours a screen can show', () => {
  const good = ({ c, e }, where) => [c, e].filter(Boolean).forEach((x) => assert.ok(x.length === 3 && x.every((v) => v >= 0 && v < 420), `${where}: ${x}`));
  for (const id of ARENA_IDS) {
    const wall = wallAt(id);
    for (let i = 0; i < 160; i += 3) for (let j = 0; j < 40; j++) good(wall((i + 0.5) / 16 - WALL.w / 2, (j + 0.5) / 16), `${id}'s wall at ${i},${j}`);
    const sky = skylineAt(id);
    let peak = 0;
    for (let i = 0; i < SKYLINE.w; i += 7) {
      const column = sky(i);
      assert.ok(column(0), `${id} has ground on the horizon at ${i}`);
      assert.equal(column(SKYLINE.h - 1), null, `${id} leaves sky at the top at ${i}`);
      for (let j = 0; j < SKYLINE.h; j += 5) { const c = column(j); if (c) { good({ c }, `${id}'s horizon at ${i},${j}`); peak = Math.max(peak, j); } }
    }
    assert.ok(peak > 70, `${id} has something to see over the stands`);
  }
  for (const beast of [lion, eagle]) {
    const cloth = clothAt(0xa92a22, beast);
    let [there, gold] = [0, 0];
    for (let v = 0; v < BANNER.h; v += 0.05) for (let u = -BANNER.w / 2; u < BANNER.w / 2; u += 0.05) { const p = cloth(u, v); if (p) { good(p, 'a banner'); there++; if (p.c[1] > 120) gold++; } }
    assert.ok(there > 1200 && gold > 200, `${there} of it cloth, ${gold} of that gold`);
  }
});

test('a floor is painted out to the wall, open only over its pits, and the same coarse and fine', () => {
  for (const arena of ARENAS) {
    const paint = (per) => coat({ arena, lamps: [], sun: THEMES[arena.id].mood.dir, per }, FLOORS[arena.id]);
    const [per, a] = [4, paint(4)];
    const n = SPAN * per;
    assert.deepEqual(a, paint(4), `${arena.id} is not the same twice`);
    const pits = arena.obstacles.filter((o) => o.kind === 'pit');
    const mean = (bytes, m) => { let [sum, count] = [0, 0]; for (let k = 0; k < m * m; k++) if (bytes[k * 4 + 3] > 250) { sum += bytes[k * 4 + 1]; count++; } return sum / count; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const [x, z] = [(i + 0.5) / per - SPAN / 2, (j + 0.5) / per - SPAN / 2];
      if (Math.hypot(x, z) > 20) continue;
      const d = nearest(pits, x, z);
      const there = a[(j * n + i) * 4 + 3];
      if (d > 0.3) assert.equal(there, 255, `${arena.id} has a hole at ${x},${z}`);
      if (d < -0.6) assert.equal(there, 0, `${arena.id} has floor over its pit at ${x},${z}`);
    }
    assert.ok(Math.abs(mean(a, n) - mean(paint(8), SPAN * 8)) < 6, `${arena.id} changes tone when the fine coat goes on`);
    for (const p of pits.length ? pitSides(pits) : []) assert.ok(p.geo.attributes.position.array.every(Number.isFinite), `${arena.id}'s pits`);
  }
});

test('the worker that lays the floors needs nothing from the 3D library', () => {
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const [, from] of readFileSync(file, 'utf8').matchAll(/^(?:import|export) .*from '([^']+)'/gm)) {
      assert.notEqual(from, 'three', `${file} pulls in three`);
      if (from.startsWith('.')) walk(resolve(dirname(file), from));
    }
  };
  walk(resolve('src/world/arenas/floorWorker.js'));
  assert.ok(seen.size > 5);
});
