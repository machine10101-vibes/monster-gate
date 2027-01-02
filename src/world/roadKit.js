import { clamp } from '../engine/voxel.js';
import { nearestOn, profileAt } from './lineKit.js';

/**
 * The roads of a streamed continent, shared by its terrain generators (casindoraTerrain.js, gidraTerrain.js): where they
 * cross the rivers, and how high each lies along its course.
 */

/** Lay every road of `plan` on its ground: find its bridges, then give each road its heights (`prof`). `o` as in roadProfile. */
export function layRoads(plan, o) {
  findBridges(plan);
  // Three rounds: the first lays every road on its ground, the next two settle the junctions against roads
  // that were not laid yet when their neighbour was.
  for (let round = 0; round < 3; round++) {
    const next = plan.roads.map((road) => roadProfile(plan, road, o));
    plan.roads.forEach((road, i) => {
      road.prof = next[i];
    });
  }
}

/** Where a road crosses a river: a bridge, its deck above the water. */
function findBridges(plan) {
  for (const road of plan.roads) {
    const rp = road.line.pts;
    for (const river of plan.rivers) {
      const vp = river.line.pts;
      // River segments by 8-cell bucket, so each road segment only tests the few beside it.
      const grid = new Map();
      for (let j = 0; j < vp.length - 1; j++) {
        const k = Math.floor(vp[j][0] / 8) + ',' + Math.floor(vp[j][1] / 8);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(j);
      }
      for (let i = 0; i < rp.length - 1; i++) {
        const [ax, az] = rp[i];
        const [bx, bz] = rp[i + 1];
        const cand = [];
        const gx = Math.floor(ax / 8);
        const gz = Math.floor(az / 8);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const j of grid.get(gx + dx + ',' + (gz + dz)) || []) cand.push(j);
        for (const j of cand) {
          const [cx, cz] = vp[j];
          const [dx, dz] = vp[j + 1];
          if (Math.max(cx, dx) < Math.min(ax, bx) - 1 || Math.min(cx, dx) > Math.max(ax, bx) + 1) continue;
          if (Math.max(cz, dz) < Math.min(az, bz) - 1 || Math.min(cz, dz) > Math.max(az, bz) + 1) continue;
          const den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
          if (Math.abs(den) < 1e-9) continue;
          const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den;
          const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den;
          if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          if (plan.bridges.some((b) => Math.hypot(b.x - x, b.z - z) < 20)) continue;
          const half = river.width[j] + 3.5;
          const level = river.level[j];
          const dirL = Math.hypot(bx - ax, bz - az) || 1;
          plan.bridges.push({
            road: road.id,
            river: river.id,
            name: `${river.name} Bridge`,
            x,
            z,
            dx: (bx - ax) / dirL,
            dz: (bz - az) / dirL,
            s: road.line.s[i] + dirL * t,
            span: half * 2 + 4,
            width: road.half + 0.6,
            water: level,
            deck: 0,
          });
        }
      }
    }
  }
}

/**
 * One road's height at each point of its line. `o.ground(x, z)` is the land under it, `o.held(x, z)` the height of a town's
 * level ground there (null off one), `o.start(x, z)` the height a road must start at (null if it is free to).
 */
function roadProfile(plan, road, { ground, held, start = null }) {
  const { line } = road;
  const n = line.pts.length;
  const raw = new Float32Array(n);
  const fixed = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const [x, z] = line.pts[i];
    const level = held(x, z);
    raw[i] = level ?? ground(x, z);
    if (level !== null) fixed[i] = 1;
  }
  const from = start?.(...line.pts[0]) ?? null;
  if (from !== null) {
    raw[0] = from;
    fixed[0] = 1;
  }
  // A junction takes the height the other road has there, at whichever end of this road it is, and holds it
  // across the other road's width, so neither road steps up onto the other. Where two roads meet end to end
  // they settle on the height between them. (This is run more than once: see layRoads.)
  const joinEnd = (atStart) => {
    const [ex, ez] = atStart ? line.pts[0] : line.pts[n - 1];
    for (const other of plan.roads) {
      if (other === road || !other.prof) continue;
      const near = nearestOn(other.line, ex, ez, Math.max(3, other.half));
      if (!near) continue;
      const theirs = profileAt(other.line, other.prof, near.s);
      const endToEnd = near.s < 4 || near.s > other.line.len - 4;
      const mine = road.prof ? road.prof[atStart ? 0 : n - 1] : theirs;
      const level = endToEnd ? (theirs + mine) / 2 : theirs;
      const hold = endToEnd ? 1 : other.half + 2;
      for (let i = 0; i < n; i++) {
        const along = atStart ? line.s[i] : line.len - line.s[i];
        if (along > hold) continue;
        raw[i] = level;
        fixed[i] = 1;
      }
      return;
    }
  };
  joinEnd(true);
  joinEnd(false);
  // Over a ridge the road cuts through rather than climbing it: no higher than an easy grade from its fixed points.
  const GRADE = road.grade ?? 0.08;
  const anchors = [];
  for (let i = 0; i < n; i++) if (fixed[i]) anchors.push(i);
  if (anchors.length) {
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      let cap = Infinity;
      for (const a of anchors) cap = Math.min(cap, raw[a] + GRADE * Math.abs(line.s[i] - line.s[a]));
      raw[i] = Math.min(raw[i], Math.max(cap, 2.2));
    }
  }
  // Roads keep out of the water: never below the bank.
  for (let i = 0; i < n; i++) if (!fixed[i]) raw[i] = Math.max(raw[i], 1.1);
  // Smooth (a long window, so the road rolls rather than following every bump), then keep the fixed points.
  const sm = new Float32Array(n);
  const R = 14;
  for (let i = 0; i < n; i++) {
    if (fixed[i]) {
      sm[i] = raw[i];
      continue;
    }
    let s = 0;
    let c = 0;
    for (let k = Math.max(0, i - R); k <= Math.min(n - 1, i + R); k++) {
      s += raw[k];
      c++;
    }
    sm[i] = s / c;
  }
  // Bridges lift the deck above the water and the road climbs to it.
  for (const b of plan.bridges) {
    if (b.road !== road.id) continue;
    const i = Math.round(b.s);
    const deck = Math.max(b.water + 2.2, sm[clamp(i, 0, n - 1)]);
    b.deck = deck;
    const halfSpan = b.span / 2;
    for (let k = 0; k < n; k++) {
      const d = Math.abs(line.s[k] - b.s);
      if (d <= halfSpan) {
        sm[k] = deck;
        fixed[k] = 1;
      }
    }
  }
  // No step steeper than a hunter can walk: ease out from the fixed points both ways.
  const MAX = 0.32;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < n; i++) if (!fixed[i]) sm[i] = clamp(sm[i], sm[i - 1] - MAX, sm[i - 1] + MAX);
    for (let i = n - 2; i >= 0; i--) if (!fixed[i]) sm[i] = clamp(sm[i], sm[i + 1] - MAX, sm[i + 1] + MAX);
  }
  return sm;
}
