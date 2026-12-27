import { DEN_FLOORS } from './den-floors.js';
import { FINDER_INSTANCES } from '../src/data/groupFinder.js';
/**
 * Getting about in an instance: World 1's champions (server/finderChampions.js) go by the floors written down in
 * server/den-floors.js. Squares of a metre; a square is open when a hunter has room there and can walk to it from the gate.
 */
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
/** A search for a way gives up after this many squares: the longest hall of the longest castle is well inside it. */
const FAR = 40_000;

const FLOORS = new Map();
/** A floor as squares, unpacked the first time anybody goes there. */
export function denFloor(id) {
  let f = FLOORS.get(id);
  if (!f && DEN_FLOORS[id]) {
    const { x, z, w, d, rows, tall } = DEN_FLOORS[id];
    const open = new Uint8Array(w * d);
    const height = new Float32Array(w * d);
    const steps = tall.split(' ').map((s) => s.split('*').map(Number));
    let at = 0;
    let left = steps[0][1] || 1;
    let h = 0;
    rows.split(';').forEach((row, j) => {
      let i = 0;
      row.split(',').forEach((run, n) => {
        const end = i + parseInt(run, 36);
        if (n % 2) {
          for (let k = j * w + i; k < j * w + end; k++) {
            if (!left) left = steps[++at][1] || 1;
            left--;
            h += steps[at][0];
            open[k] = 1;
            height[k] = h / 10;
          }
        }
        i = end;
      });
    });
    // What a search writes down, kept from one to the next: `mark` says which search a square's numbers are from.
    f = { id, x, z, w, d, open, height, cost: new Float32Array(w * d), back: new Int32Array(w * d), mark: new Int32Array(w * d), done: new Int32Array(w * d), search: 0 };
    FLOORS.set(id, f);
  }
  return f || null;
}
/** The floor a place in the world is on, or null outside every instance. */
export function floorAt(x, z) {
  const i = FINDER_INSTANCES.find((d) => d.instance.contains(x, z));
  return i ? denFloor(i.id) : null;
}

const squareOf = (f, x, z) => {
  const i = Math.floor(x - f.x);
  const j = Math.floor(z - f.z);
  return i >= 0 && j >= 0 && i < f.w && j < f.d ? j * f.w + i : -1;
};
const middle = (f, k) => ({ x: f.x + (k % f.w) + 0.5, z: f.z + ((k / f.w) | 0) + 0.5 });
export const canStand = (f, x, z) => {
  const k = squareOf(f, x, z);
  return k >= 0 && f.open[k] === 1;
};

/** The open square nearest a place, no more than `reach` metres off, or -1. */
export function nearestSquare(f, x, z, reach = 6) {
  const here = squareOf(f, x, z);
  if (here >= 0 && f.open[here]) return here;
  const ci = Math.floor(x - f.x);
  const cj = Math.floor(z - f.z);
  let best = -1;
  let least = Infinity;
  for (let j = Math.max(0, cj - reach); j <= Math.min(f.d - 1, cj + reach); j++) {
    for (let i = Math.max(0, ci - reach); i <= Math.min(f.w - 1, ci + reach); i++) {
      if (!f.open[j * f.w + i]) continue;
      const away = Math.hypot(f.x + i + 0.5 - x, f.z + j + 0.5 - z);
      if (away < least) [least, best] = [away, j * f.w + i];
    }
  }
  return best;
}

/** How high the floor is at a place: between the middles of the squares round it, as the ground itself runs. */
export function heightAt(f, x, z) {
  const near = nearestSquare(f, x, z, 3);
  if (near < 0) return null;
  const i = Math.floor(x - f.x - 0.5);
  const j = Math.floor(z - f.z - 0.5);
  const [u, v] = [x - f.x - 0.5 - i, z - f.z - 0.5 - j];
  let sum = 0;
  let weight = 0;
  for (const [di, dj, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) {
    const [ii, jj] = [i + di, j + dj];
    const k = jj * f.w + ii;
    // A stair is a stair: only squares about level with this one have a say.
    if (ii < 0 || jj < 0 || ii >= f.w || jj >= f.d || !f.open[k] || Math.abs(f.height[k] - f.height[near]) > 0.7) continue;
    sum += f.height[k] * w;
    weight += w;
  }
  return weight > 0.01 ? sum / weight : f.height[near];
}

/** Whether one can walk straight from one place to another. */
export function clearWalk(f, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / 0.4));
  let last = squareOf(f, ax, az);
  for (let i = 1; i <= n; i++) {
    const k = squareOf(f, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
    if (k < 0 || !f.open[k]) return false;
    if (last >= 0 && f.open[last] && Math.abs(f.height[k] - f.height[last]) > 1.3) return false;
    last = k;
  }
  return true;
}

/**
 * Goes over the floor from one square outward, the likeliest first by `guess` (metres still to go, never too many), until
 * `found` says of a square that it will do. Returns it, or -1; the way there is in `f.back`, and its length in `f.cost`.
 */
function search(f, from, guess, found, most, shut) {
  const { w, d, open, height, cost, back, mark, done } = f;
  const now = ++f.search;
  mark[from] = now;
  cost[from] = 0;
  back[from] = -1;
  let gone = 0;
  // A heap of [guess, square], the least first.
  const heap = [[guess(from), from]];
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
    if (!heap.length) return top;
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
    return top;
  };
  while (heap.length && gone < FAR) {
    const [, k] = pop();
    if (done[k] === now) continue;
    if (found(k)) return k;
    done[k] = now;
    gone += 1;
    const i = k % w;
    const j = (k / w) | 0;
    for (const [di, dj, far] of STEPS) {
      const [ii, jj] = [i + di, j + dj];
      if (ii < 0 || jj < 0 || ii >= w || jj >= d) continue;
      const next = jj * w + ii;
      // Nobody squeezes between two corners.
      if (!open[next] || done[next] === now || Math.abs(height[next] - height[k]) > 1.3 || (di && dj && (!open[j * w + ii] || !open[jj * w + i]))) continue;
      const c = cost[k] + far;
      const all = c + guess(next);
      if (all > most || (mark[next] === now && c >= cost[next] - 1e-4)) continue;
      if (shut?.(f.x + i + 0.5, f.z + j + 0.5, f.x + ii + 0.5, f.z + jj + 0.5)) continue;
      mark[next] = now;
      cost[next] = c;
      back[next] = k;
      push([all, next]);
    }
  }
  return -1;
}

/** Of several places, given by their squares, the one the shortest walk leads to; or -1. */
export function nearestByWay(f, x, z, squares, shut = null) {
  const from = nearestSquare(f, x, z);
  return from < 0 || !squares.size ? -1 : search(f, from, () => 0, (k) => squares.has(k), Infinity, shut);
}

/**
 * The way from one place to another: { way: the turns to walk to, last the place itself, long: metres }, or null where
 * there is none within `most` metres. `shut(x0, z0, x1, z1)`: a step that may not be taken (a ward that still stands).
 */
export function findWay(f, ax, az, bx, bz, { most = Infinity, shut = null } = {}) {
  const straight = Math.hypot(bx - ax, bz - az);
  if (straight > most) return null;
  if (clearWalk(f, ax, az, bx, bz) && !shut?.(ax, az, bx, bz)) return { way: [{ x: bx, z: bz }], long: straight };
  const from = nearestSquare(f, ax, az);
  const to = nearestSquare(f, bx, bz);
  if (from < 0 || to < 0) return null;
  const { w, back, cost } = f;
  const [ti, tj] = [to % w, (to / w) | 0];
  if (search(f, from, (k) => Math.hypot((k % w) - ti, ((k / w) | 0) - tj), (k) => k === to, most, shut) < 0) return null;
  const steps = [];
  for (let k = to; k >= 0 && k !== from; k = back[k]) steps.push(middle(f, k));
  steps.reverse();
  const way = [];
  let at = { x: ax, z: az };
  for (let i = 0; i < steps.length;) {
    let k = i;
    while (k + 1 < steps.length && k - i < 40 && clearWalk(f, at.x, at.z, steps[k + 1].x, steps[k + 1].z) && !shut?.(at.x, at.z, steps[k + 1].x, steps[k + 1].z)) k++;
    at = steps[k];
    way.push(at);
    i = k + 1;
  }
  if (canStand(f, bx, bz)) way.push({ x: bx, z: bz });
  return { way: way.length ? way : [{ x: bx, z: bz }], long: cost[to] };
}
