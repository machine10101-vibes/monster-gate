import { smoothstep } from '../engine/voxel.js';

/**
 * One size for every road in Noreldin. The lands were opened onto each other by passes cut at different times,
 * each of which painted its whole floor as road (nine or eleven cells of it), so a three-cell trail ran into a
 * slab, or stopped short of it. A pass still cuts the same floor; the road drawn on it is now a trail or a road
 * of these widths, drifting a little down the floor, and joined to the trail it leads to.
 */

/** Half width, in cells, of a foot trail (three or four cells across). */
export const TRAIL_HALF = 1.5;
/** Half width of a made road: the vale road south of Oakhollow and the approach to Gilantre. */
export const ROAD_HALF = 2;

/**
 * How far a trail has drifted off its line `along` cells from where it starts. It is nil at the start (a tile
 * border, where the next land's road takes over) and at `end` when one is given, so both ends land where they did.
 */
export function drift(along, seed, amp = 1.2, end = Infinity) {
  let ease = smoothstep(0, 9, along);
  if (end !== Infinity) ease *= smoothstep(end, end - 9, along);
  return (Math.sin(along * 0.11 + seed) + 0.4 * Math.sin(along * 0.23 + seed * 2.3)) * amp * 0.72 * ease;
}

/** Chaikin corner cutting that keeps both ends: a hand-placed polyline bends like a worn way, not at joints. */
export function roundCorners(pts, rounds = 2) {
  let p = pts;
  for (let k = 0; k < rounds; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** Distance from (x, z) to a polyline. */
export function lineDist(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
  }
  return best;
}

/** The vale road's centre column at Southford's row `z` (0 to 143): it sways down its cut and is back on 60 at both ends. */
export const valeRoadX = (z) => 60 + drift(z, 4.1, 1.5, 143);

/** A line that passes through every one of `pts` and bends between them (Catmull-Rom), `sub` steps per span. */
export function flowLine(pts, sub = 6) {
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]]);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

/**
 * How far a pond's shore stands out in the direction (dx, dz) from its middle, as a share of its plain oval
 * (about 0.8 to 1.2): lobes and bays, fixed by `seed`.
 */
export function pondEdge(dx, dz, seed) {
  const a = Math.atan2(dz, dx);
  return 1 + Math.sin(a * 2 + seed) * 0.08 + Math.sin(a * 3 + seed * 1.7) * 0.07 + Math.sin(a * 5 + seed * 0.6) * 0.05;
}

/**
 * Where two roads meet, or one drops to a ford or over a ledge, their stamps can leave a wall across the
 * roadway. This cuts the high side down until no road cell stands more than half a block above the road cell
 * beside it, so the road ramps through the bank as a worn cutting does. `road(x, z)` says what is roadway and
 * `fixed(x, z)` what may not move (shared borders). `size` is the tile's width in cells.
 */
export function rampRoads(H, size, road, fixed = () => false) {
  for (let pass = 0; pass < 24; pass++) {
    let moved = false;
    const sweep = (x, z) => {
      if (fixed(x, z) || !road(x, z)) return;
      const i = z * size + x;
      let low = Infinity;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dz) && road(x + dx, z + dz)) low = Math.min(low, H[(z + dz) * size + x + dx]);
        }
      }
      if (H[i] > low + 0.5) {
        H[i] = low + 0.5;
        moved = true;
      }
    };
    for (let z = 1; z < size - 1; z++) for (let x = 1; x < size - 1; x++) sweep(x, z);
    for (let z = size - 2; z >= 1; z--) for (let x = size - 2; x >= 1; x--) sweep(x, z);
    if (!moved) break;
  }
}
