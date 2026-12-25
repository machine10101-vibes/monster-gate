import { arenaBlocked } from '../src/data/arenas.js';
import { WAYS, WAY_NODES } from '../src/data/battlefield.js';

/**
 * Finding the way about Glassfall Vale (src/data/battlefield.js). A coliseum is small enough to search square by square
 * (server/arenaPaths.js); the vale is not, and does not need it: it is open ground with a few things to go round, and the
 * companies know the ways between them. A fighter who cannot walk straight to where they are going walks to the nearest
 * of those places, along the shortest chain of them, and off the last.
 */

/** Further than this nobody tries to walk straight: the ways are as good, and the look costs more than it is worth. */
const STRAIGHT = 26;
/** The furthest of the companies' places a fighter makes for across open ground: the longest way between two of them. */
const FAR = 62;
const IDS = Object.keys(WAY_NODES);
const NEXT = new Map(IDS.map((id) => [id, []]));
for (const [a, b] of WAYS) {
  const d = Math.hypot(WAY_NODES[a].x - WAY_NODES[b].x, WAY_NODES[a].z - WAY_NODES[b].z);
  NEXT.get(a).push([b, d]);
  NEXT.get(b).push([a, d]);
}

/** The shortest chain from every place to every other, worked out once: FIRST[a][b] is where to go next from a. */
const FIRST = new Map();
const LENGTH = new Map();
for (const from of IDS) {
  const cost = new Map(IDS.map((id) => [id, Infinity]));
  const first = new Map();
  cost.set(from, 0);
  const open = new Set(IDS);
  while (open.size) {
    let at = null;
    for (const id of open) if (at === null || cost.get(id) < cost.get(at)) at = id;
    open.delete(at);
    for (const [to, d] of NEXT.get(at)) {
      if (cost.get(at) + d >= cost.get(to)) continue;
      cost.set(to, cost.get(at) + d);
      first.set(to, at === from ? to : first.get(at));
    }
  }
  FIRST.set(from, first);
  LENGTH.set(from, cost);
}

/** Whether the straight line between two places is open ground all the way. */
function open(arena, ax, az, bx, bz, pad) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.35));
  for (let i = 1; i <= n; i++) if (arenaBlocked(arena, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, pad)) return false;
  return true;
}

/** Whether a fighter can, and would, walk straight from one place to another. */
export function fieldClear(arena, ax, az, bx, bz, pad = 0.45) {
  return Math.hypot(bx - ax, bz - az) <= STRAIGHT && open(arena, ax, az, bx, bz, pad);
}

/** The places a fighter standing at `x, z` can walk straight to, nearest first: [id, metres]. */
function inReach(arena, x, z, most = 5) {
  const c = arena.centre;
  const near = IDS.map((id) => [id, Math.hypot(WAY_NODES[id].x + c.x - x, WAY_NODES[id].z + c.z - z)]).sort((p, q) => p[1] - q[1]);
  const out = [];
  for (const [id, d] of near) {
    if (d > FAR) break;
    if (d > 0.3 && !open(arena, x, z, WAY_NODES[id].x + c.x, WAY_NODES[id].z + c.z, 0.4)) continue;
    out.push([id, d]);
    if (out.length >= most) break;
  }
  // Stuck against something with nothing in sight: make for the nearest, and be pushed round it.
  return out.length ? out : near.slice(0, 1);
}

/** The turns to walk to from one place to another, last the place itself. */
export function fieldWay(arena, ax, az, bx, bz) {
  if (fieldClear(arena, ax, az, bx, bz)) return [{ x: bx, z: bz }];
  const c = arena.centre;
  let best = null;
  let least = Infinity;
  const ends = inReach(arena, bx, bz);
  for (const [from, d0] of inReach(arena, ax, az)) for (const [to, d1] of ends) {
    const total = d0 + LENGTH.get(from).get(to) + d1;
    if (total < least) { least = total; best = [from, to]; }
  }
  if (!best || !Number.isFinite(least)) return [{ x: bx, z: bz }];
  const way = [];
  for (let at = best[0]; ; at = FIRST.get(at).get(best[1])) {
    way.push({ x: WAY_NODES[at].x + c.x, z: WAY_NODES[at].z + c.z });
    if (at === best[1]) break;
  }
  // Not back to a place already passed: whatever of the chain can be walked to straight from here is skipped.
  while (way.length > 1 && Math.hypot(way[1].x - ax, way[1].z - az) <= FAR && open(arena, ax, az, way[1].x, way[1].z, 0.4)) way.shift();
  way.push({ x: bx, z: bz });
  return way;
}
