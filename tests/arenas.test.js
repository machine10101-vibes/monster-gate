import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, ARENA_CENTRE, ARENA_IDS, ARENA_RADIUS, arenaBlocked, arenaById, arenaCrosses, arenaResolve, arenaSight, arenaStart, obstacleDistance, pickArena } from '../src/data/arenas.js';

const C = ARENA_CENTRE;
const BODY = 0.32;

test('there are five coliseums, each with its own name and its own ground', () => {
  assert.equal(ARENAS.length, 5);
  assert.equal(new Set(ARENA_IDS).size, 5);
  assert.equal(new Set(ARENAS.map((a) => a.name)).size, 5);
  const pieces = ARENAS.map((a) => new Set(a.obstacles.map((o) => o.piece)));
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) assert.equal([...pieces[i]].some((p) => pieces[j].has(p)), false, `${ARENA_IDS[i]} and ${ARENA_IDS[j]} share a piece`);
  for (const a of ARENAS) assert.ok(['tall', 'low'].every((k) => a.obstacles.some((o) => o.kind === k)), `${a.id} has walls to hide behind and cover to shoot over`);
});

test('every coliseum can come up, and an odd roll still gives one', () => {
  const seen = new Set(Array.from({ length: 50 }, (_, i) => pickArena(() => i / 50).id));
  assert.deepEqual([...seen].sort(), [...ARENA_IDS].sort());
  assert.ok(pickArena(() => 1));
  assert.equal(arenaById('no such place').id, ARENAS[0].id);
});

test('neither end of a coliseum is the better one', () => {
  for (const a of ARENAS) for (let x = -18.93; x <= 19; x += 0.5) for (let z = -18.87; z <= 19; z += 0.5) {
    assert.equal(arenaBlocked(a, C.x + x, C.z + z), arenaBlocked(a, C.x - x, C.z - z), `${a.id} at ${x},${z}`);
  }
});

test('both teams start in the open, out of reach of each other', () => {
  for (const a of ARENAS) for (const size of [1, 2, 3]) {
    const teams = [0, 1].map((t) => Array.from({ length: size }, (_, i) => arenaStart(t, i, size)));
    for (const p of teams.flat()) assert.equal(arenaBlocked(a, p.x, p.z, BODY + 0.6), false, `${a.id} ${size}v${size}`);
    for (const p of teams[0]) for (const q of teams[1]) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 25);
    // Facing the middle.
    assert.ok(Math.cos(teams[0][0].yaw) < -0.99 && Math.cos(teams[1][0].yaw) > 0.99);
  }
});

test('a hunter can walk from gate to gate and nowhere is shut off', () => {
  for (const a of ARENAS) {
    const step = 0.25;
    const key = (i, j) => `${i},${j}`;
    const free = (i, j) => !arenaBlocked(a, C.x + i * step, C.z + j * step, BODY + 0.05);
    const s = arenaStart(0);
    const from = [Math.round((s.x - C.x) / step), Math.round((s.z - C.z) / step)];
    const seen = new Set([key(...from)]);
    const open = [from];
    while (open.length) {
      const [i, j] = open.pop();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(i + di, j + dj);
        if (seen.has(k) || !free(i + di, j + dj)) continue;
        seen.add(k);
        open.push([i + di, j + dj]);
      }
    }
    let all = 0;
    for (let i = -76; i <= 76; i++) for (let j = -76; j <= 76; j++) if (free(i, j)) all++;
    assert.ok(seen.has(key(-from[0], -from[1])), `${a.id}: the far gate can be reached`);
    assert.equal(seen.size, all, `${a.id}: ${all - seen.size} open spots cannot be reached`);
  }
});

test('gaps between obstacles are wide enough to run through', () => {
  for (const a of ARENAS) {
    for (let i = 0; i < a.obstacles.length; i++) for (let j = i + 1; j < a.obstacles.length; j++) {
      let gap = Infinity;
      for (let x = -19; x <= 19; x += 0.2) for (let z = -19; z <= 19; z += 0.2) {
        const d1 = obstacleDistance(a.obstacles[i], x, z);
        const d2 = obstacleDistance(a.obstacles[j], x, z);
        if (d1 >= 0 && d2 >= 0) gap = Math.min(gap, d1 + d2);
      }
      assert.ok(gap > 1.1, `${a.id}: ${a.obstacles[i].piece} and ${a.obstacles[j].piece} stand ${gap.toFixed(2)} m apart`);
    }
  }
});

test('tall stone stops a strike, low cover and pits do not', () => {
  const grand = arenaById('grand');
  assert.equal(arenaSight(grand, C.x, C.z + 5, C.x, C.z - 5), false, 'the Champion is in the way');
  assert.equal(arenaSight(grand, C.x + 3, C.z + 5, C.x + 3, C.z - 5), true);
  assert.equal(arenaSight(grand, C.x, C.z + 11, C.x, C.z + 7), true, 'over the barricade');
  const crucible = arenaById('crucible');
  assert.equal(arenaSight(crucible, C.x + 3, C.z + 3, C.x + 6.5, C.z + 6.5), true, 'across the lava');
  assert.equal(arenaBlocked(crucible, C.x + 4.7, C.z + 4.7), true, 'but nobody stands in it');
  assert.equal(arenaBlocked(crucible, C.x, C.z + 6.6, BODY), false, 'the bridge is open');
});

test('a body slides out of walls, and a step through one is caught', () => {
  for (const a of ARENAS) for (const o of a.obstacles) {
    if (o.kind === 'pit') continue;
    for (let k = 0; k < 16; k++) {
      const t = (k / 16) * Math.PI * 2;
      const reach = (o.r || Math.hypot(o.hw, o.hd)) + 0.1;
      const pos = { x: C.x + o.x + Math.cos(t) * reach * 0.8, z: C.z + o.z + Math.sin(t) * reach * 0.8 };
      arenaResolve(a, pos, BODY);
      assert.ok(obstacleDistance(o, pos.x - C.x, pos.z - C.z) > BODY - 0.05, `${a.id} ${o.piece}`);
    }
    const n = o.r ? 0 : -(o.a || 0);
    const w = (o.r || o.hd) + 0.5;
    const [ux, uz] = o.r ? [1, 0] : [-Math.sin(n), Math.cos(n)];
    assert.equal(arenaCrosses(a, C.x + o.x - ux * w, C.z + o.z - uz * w, C.x + o.x + ux * w, C.z + o.z + uz * w), true, `${a.id} ${o.piece}`);
  }
});
