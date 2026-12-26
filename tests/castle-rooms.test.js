import test from 'node:test';
import assert from 'node:assert/strict';
import { CASTLE_FLOORS, CELL, FALENSTINE_FURNITURE, KEEP, planKeep } from '../src/data/falenstine.js';
import { ROOMS, roomAt } from '../src/world/falenstineFloor.js';
import { buildFloorShell, lookOf } from '../src/world/falenstineShell.js';
import { MOODS, hangingsOf } from '../src/world/falenstineRooms.js';

const plan = planKeep();
const cell = (x, z) => plan.cls[Math.floor(z) * plan.W + Math.floor(x)];
const open = (c) => c === CELL.FLOOR || c === CELL.PROP;

test('every room of the castle has walls and a light of its own, and every open cell lies in one', () => {
  for (const r of ROOMS) assert.ok(lookOf(r) && MOODS[r], r);
  for (const f of CASTLE_FLOORS) for (const r of f.rooms) {
    const at = ROOMS.indexOf(roomAt((r.x0 + r.x1) / 2 - KEEP.lx0, (r.z0 + r.z1) / 2));
    assert.equal(Math.floor(at / 5), f.level - 1, r.name);
    assert.notEqual(at % 5, 0, `${r.name} is no hall`);
  }
  assert.equal(new Set(CASTLE_FLOORS.flatMap((f) => [roomAt(340 - KEEP.lx0, f.z0 + 40), ...f.rooms.map((r) => roomAt((r.x0 + r.x1) / 2 - KEEP.lx0, (r.z0 + r.z1) / 2))])).size, 15);
});

for (const st of [0, 1, 2]) test(`what hangs on the walls of storey ${st + 1} hangs on a wall, clear of the doorways and of the piece beside it`, () => {
  const list = hangingsOf(st);
  assert.ok(list.length > 25);
  for (const h of list) {
    const [nx, nz] = [Math.sin(h.yaw), Math.cos(h.yaw)];
    for (const q of [-0.5, -0.25, 0, 0.25, 0.5]) {
      const [x, z] = [h.x + nz * q * h.wide, h.z - nx * q * h.wide];
      assert.equal(cell(x - nx * 0.5, z - nz * 0.5), CELL.INWALL, `${h.name} at ${h.x}, ${h.z} has no wall behind it`);
      assert.ok(open(cell(x + nx * 0.5, z + nz * 0.5)), `${h.name} at ${h.x}, ${h.z} looks into a wall`);
    }
  }
  const banners = FALENSTINE_FURNITURE.filter((b) => b.kind === 'banner' && b.x > KEEP.lx0 && b.z > CASTLE_FLOORS[st].z0 && b.z < CASTLE_FLOORS[st].z1).map((b) => ({ name: 'banner', x: b.x, z: b.z, yaw: [0, 1, 2, -1][b.rot] * (Math.PI / 2), wide: 2 }));
  assert.equal(banners.length, 6);
  const all = [...list, ...banners];
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
    const [p, q] = [all[a], all[b]];
    if (Math.abs(p.yaw - q.yaw) > 0.01 || Math.abs((p.x - q.x) * Math.sin(p.yaw) + (p.z - q.z) * Math.cos(p.yaw)) > 1) continue;
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > (p.wide + q.wide) / 2 - 0.35, `${p.name} at ${p.x}, ${p.z} runs into ${q.name} at ${q.x}, ${q.z}`);
  }
});

test('the walls stand on the walls of the plan, and no lamp is set in a doorway', () => {
  for (const f of CASTLE_FLOORS) {
    const { walls, lamps } = buildFloorShell(plan, f);
    assert.deepEqual(Object.keys(walls), ['in', 'n', 's', 'w', 'e']);
    for (const [k, parts] of Object.entries(walls)) assert.ok(parts[0].geo.attributes.position.count > 500, `${f.name}: ${k}`);
    assert.ok(lamps.length > 20);
    for (const l of lamps) {
      const [x, z, nx, nz] = [f.x0 + l.x, f.z0 + l.z, Math.sin(l.yaw), Math.cos(l.yaw)];
      assert.equal(cell(x - nx * 0.5, z - nz * 0.5), CELL.INWALL);
      assert.ok(open(cell(x + nx * 0.5, z + nz * 0.5)));
    }
  }
});
