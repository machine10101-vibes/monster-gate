import { ARENAS, ARENA_CENTRE, ARENA_RADIUS, arenaBlocked } from '../src/data/arenas.js';
import { fieldClear, fieldWay } from './fieldPaths.js';

/** The ground of a coliseum in squares this wide, for finding a way round what stands in it. */
const CELL = 0.6;
const HALF = Math.ceil(ARENA_RADIUS / CELL);
const SIDE = HALF * 2 + 1;
/** How far off walls and water a fighter's middle keeps when they pick their way. */
const KEEP = 0.55;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

const xOf = (i) => ARENA_CENTRE.x + (i - HALF) * CELL;
const zOf = (j) => ARENA_CENTRE.z + (j - HALF) * CELL;
const inside = (i, j) => i >= 0 && j >= 0 && i < SIDE && j < SIDE;

const GROUNDS = new Map();
/** Which squares of a coliseum can be stood on, worked out once for each, as World 1 starts. */
function groundOf(arena) {
  let g = GROUNDS.get(arena.id);
  if (!g) {
    g = new Uint8Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) g[j * SIDE + i] = arenaBlocked(arena, xOf(i), zOf(j), KEEP) ? 0 : 1;
    GROUNDS.set(arena.id, g);
  }
  return g;
}

for (const arena of ARENAS) groundOf(arena);

/** The open square nearest a place, or -1. */
function squareAt(ground, x, z) {
  const ci = Math.round((x - ARENA_CENTRE.x) / CELL) + HALF;
  const cj = Math.round((z - ARENA_CENTRE.z) / CELL) + HALF;
  let best = -1;
  let bd = Infinity;
  for (let r = 0; r <= 5 && best < 0; r++) {
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || !inside(i, j) || !ground[j * SIDE + i]) continue;
      const d = Math.hypot(xOf(i) - x, zOf(j) - z);
      if (d < bd) { bd = d; best = j * SIDE + i; }
    }
  }
  return best;
}

/** Whether a fighter can walk straight from one place to another. */
export function clearWalk(arena, ax, az, bx, bz, pad = 0.45) {
  if (arena.field) return fieldClear(arena, ax, az, bx, bz, pad);
  const n = Math.max(1, Math.ceil(Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2) / 0.3));
  for (let i = 1; i <= n; i++) if (arenaBlocked(arena, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, pad)) return false;
  return true;
}

/** The way from one place to another round whatever stands between: the turns to walk to, last the place itself. */
export function findWay(arena, ax, az, bx, bz) {
  if (arena.field) return fieldWay(arena, ax, az, bx, bz);
  if (clearWalk(arena, ax, az, bx, bz)) return [{ x: bx, z: bz }];
  const ground = groundOf(arena);
  const from = squareAt(ground, ax, az);
  const to = squareAt(ground, bx, bz);
  if (from < 0 || to < 0) return [{ x: bx, z: bz }];
  const cost = new Float32Array(SIDE * SIDE).fill(Infinity);
  const back = new Int32Array(SIDE * SIDE).fill(-1);
  const ti = to % SIDE;
  const tj = (to / SIDE) | 0;
  const ahead = (k) => Math.hypot((k % SIDE) - ti, ((k / SIDE) | 0) - tj);
  // A heap of [guess, square], the least first.
  const heap = [[ahead(from), from]];
  const push = (e) => {
    let k = heap.push(e) - 1;
    while (k) {
      const up = (k - 1) >> 1;
      if (heap[up][0] <= e[0]) break;
      heap[k] = heap[up];
      k = up;
    }
    heap[k] = e;
  };
  const pop = () => {
    const top = heap[0];
    const e = heap.pop();
    if (heap.length) {
      let k = 0;
      for (;;) {
        let c = k * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= e[0]) break;
        heap[k] = heap[c];
        k = c;
      }
      heap[k] = e;
    }
    return top;
  };
  cost[from] = 0;
  while (heap.length) {
    const [guess, k] = pop();
    if (k === to) break;
    if (guess > cost[k] + ahead(k) + 1e-3) continue;
    const i = k % SIDE;
    const j = (k / SIDE) | 0;
    for (const [di, dj, d] of STEPS) {
      if (!inside(i + di, j + dj)) continue;
      const next = (j + dj) * SIDE + i + di;
      // Nobody squeezes between two corners.
      if (!ground[next] || (di && dj && (!ground[j * SIDE + i + di] || !ground[(j + dj) * SIDE + i]))) continue;
      const c = cost[k] + d;
      if (c >= cost[next] - 1e-4) continue;
      cost[next] = c;
      back[next] = k;
      push([c + ahead(next), next]);
    }
  }
  if (back[to] < 0) return [{ x: bx, z: bz }];
  const way = [];
  for (let k = to; k !== from && k >= 0; k = back[k]) way.push({ x: xOf(k % SIDE), z: zOf((k / SIDE) | 0) });
  way.reverse();
  // Only the turns: whatever can be walked to straight is.
  const turns = [];
  let at = { x: ax, z: az };
  for (let i = 0; i < way.length;) {
    let k = i;
    while (k + 1 < way.length && clearWalk(arena, at.x, at.z, way[k + 1].x, way[k + 1].z, 0.4)) k++;
    at = way[k];
    turns.push(at);
    i = k + 1;
  }
  return turns;
}
