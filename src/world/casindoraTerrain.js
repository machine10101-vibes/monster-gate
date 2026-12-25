import { TILE } from '../engine/materials.js';
import { fbm, hash2, smoothstep, clamp, lerp } from '../engine/voxel.js';
import { ZONE } from './terrain.js';
import { CONTINENTS } from './continents.js';
import { regionHeight } from './falenstineLand.js';
import { characterCell } from './casindoraCharacter.js';
import { CAS_FISH_SPOTS } from '../data/casindoraFishing.js';
import { CANYONS, CAS_COLS, CAS_ORIGIN, CAS_REGION, CAS_ROWS, CAS_TILE, LAKES, LAVA_FLOWS, PADS, RIVERS, ROADS, SEA_LEVEL } from '../data/casindora.js';

/**
 * Casindora's ground, as a pure function of position. Every cell's height and surface come from the same inputs
 * (the biome grid, the noise fields and the lines and pads in src/data/casindora.js), so a tile built now matches
 * the tile beside it built later, cell for cell, and the streamer can make and drop tiles as the hunter moves.
 *
 * Coordinates here are continent-local cells: X runs east from Casindora's west edge, Z south from its north edge.
 * One tile is 144 cells. World x = X + CAS_ORIGIN.x, world z = Z + CAS_ORIGIN.z.
 *
 * The ground is made in layers:
 *  1. Biomes: each tile's biome blended into its neighbours along warped borders, each with its own relief, cut into
 *     terraces (flat levels with risers between: gentle where the land is gentle, sheer where it is steep).
 *  2. The coast: beaches, and sea cliffs on rocky shores, falling to the sea floor.
 *  3. Lakes, mining canyons (benched walls down to a working floor, ramps at the ends) and level pads (the dwarf
 *     hold's terraces, camps and landmarks).
 *  4. Roads, graded to a walkable profile that climbs between the levels, cutting and filling as they go.
 *  5. Rivers, from source to sea with a water level that only ever falls: rapids where the ground slopes, waterfalls
 *     where it drops off a terrace or a cliff, and bridges where the roads cross.
 */

const T = CAS_TILE;
const W_TOTAL = CAS_COLS * T;
const H_TOTAL = CAS_ROWS * T;
/** Region rectangle in cells. */
const RX0 = CAS_REGION[0] * T;
const RZ0 = CAS_REGION[1] * T;
const RX1 = CAS_REGION[2] * T;
const RZ1 = CAS_REGION[3] * T;
/** Region local (city) coordinates are continent cells minus this. */
const CITY_DX = RX0 + 144;
const CITY_DZ = RZ0 + 288;
const REGION_BLEND = 40;

export const SEA_FLOOR = -2.6;
const WATER_SURFACE = 0.28;

/* ------------------------------------------------------------------ biome grid ------------------------------------------------------------------ */

let codeGrid = null;
function codes() {
  if (codeGrid) return codeGrid;
  const cas = CONTINENTS.find((c) => c.id === 'casindora');
  codeGrid = [];
  for (let z = 0; z < CAS_ROWS; z++) {
    const row = [];
    for (let x = 0; x < CAS_COLS; x++) {
      const t = cas.at(x, z);
      // The Falenstine country blends as meadow; its own ground takes over near its edge.
      row.push(t.kind === 'falenstine' ? 'M' : t.code);
    }
    codeGrid.push(row);
  }
  return codeGrid;
}
export const codeAt = (tx, tz) => (tx < 0 || tz < 0 || tx >= CAS_COLS || tz >= CAS_ROWS ? 'S' : codes()[tz][tx]);

/** The biome a whole tile is (its own code). */
export const tileCode = (cx, cz) => codeAt(cx, cz);

/* ------------------------------------------------------------------ lines ------------------------------------------------------------------ */

function chaikin(pts, rounds = 3) {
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

/** A polyline in cells, resampled every `step` cells, with its length along and a bounding box. */
function makeLine(src, rounds = 3, step = 1) {
  const sm = chaikin(src.map(([u, v]) => [u * T, v * T]), rounds);
  const pts = [sm[0]];
  for (let i = 1; i < sm.length; i++) {
    const [ax, az] = pts[pts.length - 1];
    const [bx, bz] = sm[i];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.floor(len / step);
    for (let k = 1; k <= n; k++) pts.push([ax + ((bx - ax) * k * step) / len, az + ((bz - az) * k * step) / len]);
    if (len - n * step > 0.05 || i === sm.length - 1) pts.push([bx, bz]);
  }
  const s = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const [x, z] of pts) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  return { pts, s, len: s[s.length - 1], box: [x0, z0, x1, z1] };
}

/**
 * A river's course with its bends put in: the authored line swings from side to side as running water does,
 * wider swings on a wider river, and not at all at its two ends, so it still leaves its lake or spring and
 * reaches its mouth where it was drawn. `seed` keeps every river's bends its own; the same for every player.
 */
function wander(line, amp, seed) {
  const n = line.pts.length;
  if (n < 8 || amp <= 0) return line;
  // A fishing spot marks the water and the bank at a fixed place: the river keeps its drawn course past each.
  const held = CAS_FISH_SPOTS.filter((f) => f.water === 'river' || f.water === 'estuary').map((f) => [f.x - CAS_ORIGIN.x, f.z - CAS_ORIGIN.z]);
  const pts = line.pts.map(([x, z], i) => {
    const a = line.pts[Math.max(0, i - 3)];
    const b = line.pts[Math.min(n - 1, i + 3)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const s = line.s[i];
    let ease = smoothstep(0, 46, s) * smoothstep(0, 46, line.len - s);
    for (const [fx, fz] of held) ease = Math.min(ease, smoothstep(14, 64, Math.hypot(x - fx, z - fz)));
    const swing = Math.sin(s * 0.062 + seed) + 0.45 * Math.sin(s * 0.151 + seed * 2.7) + 0.25 * Math.sin(s * 0.023 + seed * 0.6);
    const off = swing * amp * ease;
    return [x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off];
  });
  const s = new Float32Array(n);
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    if (i) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    x0 = Math.min(x0, pts[i][0]);
    z0 = Math.min(z0, pts[i][1]);
    x1 = Math.max(x1, pts[i][0]);
    z1 = Math.max(z1, pts[i][1]);
  }
  return { pts, s, len: s[n - 1], box: [x0, z0, x1, z1] };
}

/** Nearest point on a line to (x, z): distance, distance along, and the segment index. */
function nearestOn(line, x, z, reach) {
  const [bx0, bz0, bx1, bz1] = line.box;
  if (x < bx0 - reach || x > bx1 + reach || z < bz0 - reach || z > bz1 + reach) return null;
  let best = reach;
  let bs = 0;
  let bi = -1;
  const p = line.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0];
    const az = p[i][1];
    const dx = p[i + 1][0] - ax;
    const dz = p[i + 1][1] - az;
    // A cheap reject: segments are about a cell long.
    if (Math.abs(x - ax) > best + 2 || Math.abs(z - az) > best + 2) continue;
    const l2 = dx * dx + dz * dz || 1e-6;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      bs = line.s[i] + (line.s[i + 1] - line.s[i]) * t;
      bi = i;
    }
  }
  return bi < 0 ? null : { d: best, s: bs, i: bi };
}

/** Value of a profile (one entry per resampled point) at distance `s` along its line. */
function profileAt(line, prof, s) {
  const st = line.s;
  let lo = 0;
  let hi = st.length - 1;
  if (s <= 0) return prof[0];
  if (s >= st[hi]) return prof[hi];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (st[m] <= s) lo = m;
    else hi = m;
  }
  const t = (s - st[lo]) / (st[hi] - st[lo] || 1);
  return prof[lo] + (prof[hi] - prof[lo]) * t;
}

/* ------------------------------------------------------------------ the plan in cells ------------------------------------------------------------------ */

let plan = null;

function lakeById(id) {
  return plan.lakes.find((l) => l.id === id);
}

/** Lines, pads and lakes in cells, and the road and river profiles, made once. */
export function casPlan() {
  if (plan) return plan;
  plan = {
    lakes: LAKES.map((l) => ({ ...l, x: l.u * T, z: l.v * T, rx: l.ru * T, rz: l.rv * T })),
    pads: PADS.map((p) => ({ ...p, x0: (p.u - p.hu) * T, z0: (p.v - p.hv) * T, x1: (p.u + p.hu) * T, z1: (p.v + p.hv) * T })),
    canyons: CANYONS.map((c) => ({ ...c, line: makeLine(c.pts, 3, 1) })),
    rivers: [],
    lava: [],
    roads: [],
    bridges: [],
    falls: [],
  };
  // Rivers: the level follows the ground down, never rising, from the source to the sea.
  RIVERS.forEach((r, index) => {
    // `meander` in the river's data scales its bends (0 keeps the drawn line, as a river held in a gorge needs).
    const line = wander(makeLine(r.pts, 3, 1), (2.4 + r.w[1] * 0.7) * (r.meander ?? 1), 1.3 + index * 2.17);
    const n = line.pts.length;
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) raw[i] = groundAt(line.pts[i][0], line.pts[i][1]).h;
    const from = r.from ? lakeById(r.from) : null;
    const to = r.to ? lakeById(r.to) : null;
    const inLake = (l, x, z) => l && Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.12;
    const level = new Float32Array(n);
    let cur = from ? from.level : r.source ?? raw[0] - 0.6;
    for (let i = 0; i < n; i++) {
      const [x, z] = line.pts[i];
      // In the lake it leaves, the river is the lake; in the lake it fills, it is that lake.
      if (inLake(from, x, z)) cur = from.level;
      else cur = Math.min(cur, raw[i] - 0.55);
      if (to) cur = Math.max(cur, to.level);
      cur = Math.max(cur, SEA_LEVEL);
      level[i] = cur;
    }
    // A run of steep steps that falls far is a waterfall: hold the top to the lip and drop sheer. Anything less is
    // rapids, eased along the bed.
    const falls = [];
    for (let i = 1; i < n; ) {
      if (level[i - 1] - level[i] < 0.2) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < n && level[j] - level[j + 1] >= 0.2) j++;
      const top = level[i - 1];
      const bottom = level[j];
      if (top - bottom >= 1.4) {
        const lip = Math.min(j, i + Math.floor((j - i) / 2));
        for (let k = i; k < lip; k++) level[k] = top;
        for (let k = lip; k <= j; k++) level[k] = bottom;
        falls.push({ i0: lip - 1, i1: lip, top, bottom });
      }
      i = j + 1;
    }
    const isFall = new Uint8Array(n);
    for (const f of falls) for (let k = Math.max(0, f.i0 - 2); k <= Math.min(n - 1, f.i1 + 2); k++) isFall[k] = 1;
    const smooth = new Float32Array(level);
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < n - 1; i++) {
        if (isFall[i]) continue;
        smooth[i] = Math.min(smooth[i - 1], (smooth[i - 1] + smooth[i] * 2 + smooth[i + 1]) / 4);
      }
    }
    for (let i = 1; i < n; i++) smooth[i] = Math.min(smooth[i], smooth[i - 1]);
    const width = new Float32Array(n);
    for (let i = 0; i < n; i++) width[i] = lerp(r.w[0], r.w[1], Math.sqrt(line.s[i] / line.len)) * (0.9 + 0.2 * fbm(line.pts[i][0] * 0.03, line.pts[i][1] * 0.03, 51, 2));
    // Where the course lies in a lake (the one it leaves or fills): no ribbon is drawn there, the lake is.
    const inLakeAt = new Uint8Array(n);
    for (let i = 0; i < n; i++) inLakeAt[i] = groundAt(line.pts[i][0], line.pts[i][1]).lake ? 1 : 0;
    const river = { ...r, line, level: smooth, width, inLake: inLakeAt, falls: [] };
    for (const f of falls) {
      const [ax, az] = line.pts[f.i0];
      const [bx, bz] = line.pts[f.i1];
      const fall = { river: r.id, name: r.name, x: (ax + bx) / 2, z: (az + bz) / 2, top: f.top, bottom: f.bottom, dx: bx - ax, dz: bz - az, half: width[f.i1], s: line.s[f.i1] };
      const l = Math.hypot(fall.dx, fall.dz) || 1;
      fall.dx /= l;
      fall.dz /= l;
      river.falls.push(fall);
      plan.falls.push(fall);
    }
    plan.rivers.push(river);
  });
  for (const r of LAVA_FLOWS) {
    const line = makeLine(r.pts, 3, 1);
    const width = new Float32Array(line.pts.length);
    for (let i = 0; i < width.length; i++) width[i] = lerp(r.w[0], r.w[1], line.s[i] / line.len);
    plan.lava.push({ ...r, line, width });
  }
  // Roads: a profile from the ground under them, held at the pads, eased to a walkable grade.
  for (const r of ROADS) {
    const line = makeLine(r.pts, 3, 1);
    plan.roads.push({ ...r, line });
  }
  findBridges();
  // Three rounds: the first lays every road on its ground, the next two settle the junctions against roads
  // that were not laid yet when their neighbour was.
  for (let round = 0; round < 3; round++) {
    const next = plan.roads.map((road) => roadProfile(road));
    plan.roads.forEach((road, i) => {
      road.prof = next[i];
    });
  }
  return plan;
}

/** Where a road crosses a river: a bridge, its deck above the water. */
function findBridges() {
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

function roadProfile(road) {
  const { line } = road;
  const n = line.pts.length;
  const raw = new Float32Array(n);
  const fixed = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const [x, z] = line.pts[i];
    const g = groundAt(x, z, { noPads: true });
    raw[i] = g.h;
    for (const p of plan.pads) {
      if (x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1) {
        raw[i] = p.level;
        fixed[i] = 1;
      }
    }
  }
  // The ends that leave Falenstine's country start at its road's own height.
  const [sx, sz] = line.pts[0];
  if (sx >= RX0 - 1 && sx <= RX1 + 1 && sz >= RZ0 - 1 && sz <= RZ1 + 1) {
    raw[0] = regionHeight(clamp(sx, RX0, RX1 - 1) - CITY_DX, clamp(sz, RZ0, RZ1 - 1) - CITY_DZ);
    fixed[0] = 1;
  }
  // A junction takes the height the other road has there, at whichever end of this road it is, and holds it
  // across the other road's width, so neither road steps up onto the other. Where two roads meet end to end
  // they settle on the height between them. (This is run more than once: see casPlan.)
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

/* ------------------------------------------------------------------ biome relief ------------------------------------------------------------------ */

/** Flat levels `step` apart with a riser taking the last `sharp` of each; `sharp` near 0 makes cliffs. */
function terrace(h, step, sharp) {
  const k = h / step;
  const i = Math.floor(k);
  const f = k - i;
  return (i + smoothstep(1 - sharp, 1, f)) * step;
}

const DURNHAL = { x: 8.55 * T, z: 2.25 * T, r: 1.05 * T, h: 46 };
const CALDERA = { x: 6.55 * T, z: 1.6 * T, r: 0.42 * T, rim: 13, floor: 6.5 };

/**
 * Height of one biome at (X, Z), given shared noise. Returns [height, rockiness 0..1].
 * n1: broad relief, n2: hills, n3: fine, rg: ridged.
 */
function biomeHeight(code, X, Z, n1, n2, n3, rg) {
  switch (code) {
    case 'M': {
      const h = 2.0 + n1 * 2.4 + n2 * 1.6 + n3 * 0.3;
      return terrace(h, 1.6, 0.55);
    }
    case 'F': {
      const h = 2.2 + Math.pow(n1, 1.2) * 6.5 + n2 * 2.4 + n3 * 0.4;
      return terrace(h, 2.0, 0.3 + n3 * 0.3);
    }
    case 'J': {
      const h = 1.8 + n1 * 4.5 + n2 * 3.0 + n3 * 0.4;
      return terrace(h, 1.8, 0.25 + n3 * 0.35);
    }
    case 'H': {
      return 0.95 + n2 * 0.7 + n3 * 0.25;
    }
    case 'P': {
      const d = Math.hypot(X - DURNHAL.x, Z - DURNHAL.z) / DURNHAL.r;
      const cone = Math.max(0, 1 - d) ** 1.4 * DURNHAL.h;
      const h = 9 + rg * 26 + n2 * 6 + cone;
      return terrace(h, 3.0, 0.12 + n3 * 0.2);
    }
    case 'I': {
      const h = 2.8 + n1 * 3.6 + n2 * 2.2 + n3 * 0.3;
      return terrace(h, 2.2, 0.18 + n3 * 0.3);
    }
    case 'V': {
      const d = Math.hypot(X - CALDERA.x, Z - CALDERA.z) / CALDERA.r;
      const rim = d < 1 ? lerp(CALDERA.floor, CALDERA.rim, smoothstep(0.55, 0.95, d)) : CALDERA.rim * Math.max(0, 1 - (d - 1) * 0.9);
      const h = Math.max(3.4 + n1 * 5.5 + n2 * 2.5, rim + n3 * 0.6);
      return terrace(h, 2.5, 0.15 + n3 * 0.2);
    }
    case 'W': {
      // Mesas: flat-topped red rock standing out of the scrub, in two or three tiers.
      const m = smoothstep(0.5, 0.62, n2 * 0.7 + n1 * 0.5);
      const h = 2.8 + n1 * 2.0 + m * (5 + n1 * 5);
      return terrace(h, 2.6, 0.08 + n3 * 0.1);
    }
    case 'E': {
      // Dunes: long ridges across the wind, broken by the noise.
      const a = X * 0.62 + Z * 0.78;
      const dune = Math.abs(Math.sin(a * 0.055 + n2 * 4)) ** 1.6;
      return 1.5 + dune * (1.2 + n1 * 1.8) + n3 * 0.2;
    }
    case 'C':
      return 1.5 + n1 * 1.6 + n3 * 0.2;
    case 'L':
      return 2.6 + n1 * 1.6 + n2 * 1.0;
    case 'R':
      return terrace(2.0 + n1 * 2.4 + n2 * 1.2, 1.6, 0.5);
    default:
      return SEA_FLOOR;
  }
}

/** How rocky the coast of a biome is: sea cliffs instead of a beach. */
const CLIFFY = { P: 1, W: 0.85, V: 0.9, I: 0.6, F: 0.25, J: 0.15, C: 0.1, M: 0.1, R: 0, L: 0.2, H: 0, E: 0 };

/**
 * The biomes at (X, Z) with their weights, over warped borders: [[code, weight], ...], strongest first, and the
 * share that is land.
 */
function biomeMix(X, Z) {
  const u = X / T;
  const v = Z / T;
  // Two scales of warp: broad bays and headlands, and the ragged edge on them.
  const wu = u + (fbm(u * 0.7, v * 0.7, 73, 3) - 0.5) * 1.1 + (fbm(u * 2.6, v * 2.6, 71, 3) - 0.5) * 0.42;
  const wv = v + (fbm(u * 0.7, v * 0.7, 74, 3) - 0.5) * 1.1 + (fbm(u * 2.6, v * 2.6, 72, 3) - 0.5) * 0.42;
  const fu = wu - 0.5;
  const fv = wv - 0.5;
  const iu = Math.floor(fu);
  const iv = Math.floor(fv);
  const su = smoothstep(0.22, 0.78, fu - iu);
  const sv = smoothstep(0.22, 0.78, fv - iv);
  const mix = new Map();
  const add = (code, w) => {
    if (w > 0.0001) mix.set(code, (mix.get(code) || 0) + w);
  };
  add(codeAt(iu, iv), (1 - su) * (1 - sv));
  add(codeAt(iu + 1, iv), su * (1 - sv));
  add(codeAt(iu, iv + 1), (1 - su) * sv);
  add(codeAt(iu + 1, iv + 1), su * sv);
  const list = [...mix.entries()].sort((a, b) => b[1] - a[1]);
  const land = 1 - (mix.get('S') || 0);
  return { list, land };
}

/**
 * How far a lake's shore stands in or out of its ellipse at (X, Z), as a share of its radius: bays and points
 * round the shore (a few lobes, each lake's own) with the small ragged edge on top, so no lake is a drawn oval.
 * A fishing spot marks the water and the bank at a fixed place, so the shore keeps its plain line beside each.
 */
function lakeShore(l, X, Z, ex, ez) {
  const ragged = (fbm(X * 0.04, Z * 0.04, 61, 2) - 0.5) * 0.28;
  const seed = (l.x * 0.013 + l.z * 0.029) % 6.283;
  const a = Math.atan2(ez, ex);
  let lobes = 0.15 * Math.sin(a * 2 + seed) + 0.11 * Math.sin(a * 3 + seed * 2.3) + 0.07 * Math.sin(a * 5 + seed * 4.1) + (fbm(X * 0.085, Z * 0.085, 63, 2) - 0.5) * 0.2;
  let hold = 1;
  for (const [fx, fz] of lakeHeld()) {
    if (Math.abs(fx - X) > 30 || Math.abs(fz - Z) > 30) continue;
    hold = Math.min(hold, smoothstep(9, 30, Math.hypot(X - fx, Z - fz)));
  }
  // Never so far in that a small pond closes up.
  lobes = clamp(lobes * hold, -0.3, 0.3);
  return ragged + lobes;
}
let heldSpots = null;
function lakeHeld() {
  heldSpots ||= CAS_FISH_SPOTS.filter((f) => f.water === 'lake' || f.water === 'ice').map((f) => [f.x - CAS_ORIGIN.x, f.z - CAS_ORIGIN.z]);
  return heldSpots;
}

/** Distance (cells) from (X, Z) to the Falenstine country's rectangle; 0 inside. */
const regionDist = (X, Z) => Math.hypot(Math.max(RX0 - X, 0, X - (RX1 - 1)), Math.max(RZ0 - Z, 0, Z - (RZ1 - 1)));
const regionH = (X, Z) => regionHeight(clamp(Math.floor(X), RX0, RX1 - 1) - CITY_DX, clamp(Math.floor(Z), RZ0, RZ1 - 1) - CITY_DZ);

/** How far into Casindora the ground fades to Falenstine's meadow (cells), so its dirt and rock do not stop on a line. */
const MEADOW_FADE = 56;

/**
 * The biome whose surface (ground tiles, tint, tree cover) is drawn at (X, Z). Where the mix holds two or more
 * land biomes it picks one by a patchy noise against their shares, so biomes meet in a ragged mottled band
 * rather than switching on one line; near Falenstine's country its meadow ('M') takes over. Heights still
 * come from the smooth mix, so only the look changes.
 */
function surfaceCode(list, land, X, Z, n2, n3) {
  if (list[0][0] === 'S' && (list.length < 2 || land <= 0.5)) return list[0][0];
  const rd = regionDist(X, Z);
  const meadow = rd < MEADOW_FADE ? 1 - smoothstep(0, MEADOW_FADE, rd + (n2 - 0.5) * 36) : 0;
  let solo = null;
  let count = 0;
  for (const [c] of list) if (c !== 'S') { solo = c; count++; }
  if (count < 2 && meadow <= 0) return solo;
  const parts = [];
  let sum = 0;
  for (const [c, w] of list) if (c !== 'S') { parts.push([c, w]); sum += w; }
  parts.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  // (The last term frays the line between two biomes over a few cells; at a third of this it was drawn as one clean outline.)
  const r = clamp(0.5 + (n2 - 0.5) * 1.4 + (n3 - 0.5) * 1.6 + (hash2(X, Z, 113) - 0.5) * 0.34 + (fbm(X * 0.31, Z * 0.31, 115, 1) - 0.5) * 0.22, 0, 0.9999);
  if (r < meadow) return 'M';
  let acc = meadow;
  for (const [c, w] of parts) {
    acc += (w / sum) * (1 - meadow);
    if (r < acc) return c;
  }
  return parts[parts.length - 1][0];
}

/**
 * The ground at (X, Z) before roads and rivers: biomes, coast, lakes, canyons and pads. Returns
 * { h, code, land, cliff, lake, frozen, canyon, pad, coast }.
 */
export function groundAt(X, Z, opt = {}) {
  if (!plan && !opt.raw) casPlanLite();
  const { list, land } = biomeMix(X, Z);
  const n1 = fbm(X * 0.0055, Z * 0.0055, 11, 4);
  const n2 = fbm(X * 0.016, Z * 0.016, 23, 3);
  const n3 = fbm(X * 0.06, Z * 0.06, 31, 2);
  let code = surfaceCode(list, land, X, Z, n2, n3);
  const rg = 1 - Math.abs(fbm(X * 0.0085, Z * 0.0085, 41, 4) * 2 - 1);
  let h = 0;
  let wsum = 0;
  let cliffy = 0;
  for (const [c, w] of list) {
    if (c === 'S') continue;
    h += biomeHeight(c, X, Z, n1, n2, n3, rg) * w;
    cliffy += (CLIFFY[c] ?? 0) * w;
    wsum += w;
  }
  h = wsum > 0 ? h / wsum : SEA_FLOOR;
  cliffy = wsum > 0 ? cliffy / wsum : 0;
  // The coast: land share 0.5 is the shoreline; about 72 cells from all-sea to all-land.
  const coast = (land - 0.5) * 72 + (fbm(X * 0.011, Z * 0.011, 77, 4) - 0.5) * 64 + (n3 - 0.5) * 6;
  let beach = false;
  // How far up the beach this is: 0 at the water, 1 where the sand ends (the surface dithers that edge).
  let beachK = 9;
  if (coast < 0) {
    h = lerp(0.1, SEA_FLOOR, smoothstep(0, 12, -coast));
  } else {
    // How much of a sea cliff this stretch of coast is: 1 holds the land's height almost to the water, 0 is a beach.
    // The two run into each other along the shore. (It used to be one or the other: where they met the ground
    // jumped from clifftop to sand in one cell, and a sliver of cliff a few cells thick stood up out of a beach.)
    const rocky = smoothstep(0.4, 0.5, cliffy) * smoothstep(0.38, 0.46, n2);
    const reach = 14 + n2 * 14;
    const cliffH = lerp(-0.6, h, smoothstep(0.5, 3.5, coast));
    const beachH = lerp(0.5, h, smoothstep(2, reach, coast));
    h = lerp(beachH, cliffH, rocky);
    if (rocky > 0.5) {
      // A clifftop is the land's own ground right to the edge. Where the sea had the larger share of the mix it
      // was drawn as shore, and a strip of beach sand ran along it and down the face of the cliff.
      if (code === 'S') code = list.find(([c]) => c !== 'S')?.[0] ?? code;
    } else {
      beach = coast < reach * 0.55;
      beachK = coast / (reach * 0.55);
      // A beach is low ground. At a mountain's foot the land climbs from the water faster than a beach is wide, and
      // the sand ran on up the slope in sheer sandy steps: there it stops a little way up, and the slope is the land's own.
      if (h > 2.7 + n3 * 1.1) {
        beach = false;
        beachK = 9;
        if (code === 'S') code = list.find(([c]) => c !== 'S')?.[0] ?? code;
      }
    }
  }
  // Outside the map: sea.
  if (X < 0 || Z < 0 || X >= W_TOTAL || Z >= H_TOTAL) h = SEA_FLOOR;
  // Into Falenstine's country: meet its ground exactly at the border.
  const rd = regionDist(X, Z);
  if (rd < REGION_BLEND) h = lerp(h, regionH(X, Z), smoothstep(REGION_BLEND, 0, rd));

  const out = { h, code, land, coast, beach, beachK, cliffy, lake: null, frozen: false, canyon: null, pad: null, n1, n2, n3 };
  if (!plan) return out;

  // Lakes: a basin under the level with a ragged shore.
  for (const l of plan.lakes) {
    const ex = (X - l.x) / l.rx;
    const ez = (Z - l.z) / l.rz;
    if (Math.abs(ex) > 1.6 || Math.abs(ez) > 1.6) continue;
    const e = Math.hypot(ex, ez) + lakeShore(l, X, Z, ex, ez);
    out.shoreE = Math.min(out.shoreE ?? 9, e);
    if (e < 1) {
      out.h = l.frozen ? l.level : l.level - 0.35 - l.depth * smoothstep(1, 0.35, e);
      out.lake = l;
      out.frozen = !!l.frozen;
    } else if (e < 1.45) {
      const t = smoothstep(1, 1.45, e);
      const shore = l.level + 0.32;
      out.h = lerp(shore, out.h, t);
      out.shore = l;
    }
  }
  // Canyons: benched walls down to a floor; the ends ramp back up to the rim.
  for (const c of plan.canyons) {
    const near = nearestOn(c.line, X, Z, c.half * 1.25);
    if (!near) continue;
    const wob = (fbm(X * 0.05, Z * 0.05, 67, 2) - 0.5) * 6;
    const k = (near.d + wob) / c.half;
    if (k >= 1) continue;
    const rim = out.h;
    const endRamp = Math.min(near.s, c.line.len - near.s);
    // A short cut (a pit) ramps over a share of its length, so it still reaches its floor.
    const floor = lerp(rim, typeof c.floor === 'number' ? c.floor : c.floor[0], smoothstep(0, Math.min(46, c.line.len * 0.4), endRamp));
    if (floor >= rim - 0.5) continue;
    let target;
    if (k < 0.38) target = floor;
    else {
      const f = (k - 0.38) / 0.62;
      const n = c.benches;
      const j = Math.floor(f * n);
      const within = f * n - j;
      // Each bench is a flat ledge with a sheer riser to the next.
      const ledge = floor + ((rim - floor) * (j + smoothstep(0.72, 0.92, within))) / n;
      target = ledge;
    }
    if (target < out.h) {
      out.h = target;
      out.canyon = c;
      out.canyonK = k;
    }
  }
  // Pads: held level, eased back into the land (or cut sheer, for the hold's terraces).
  if (!opt.noPads) {
    for (const p of plan.pads) {
      const dx = Math.max(p.x0 - X, 0, X - p.x1);
      const dz = Math.max(p.z0 - Z, 0, Z - p.z1);
      const d = Math.hypot(dx, dz);
      if (d > p.edge + 1) continue;
      const t = d === 0 ? 1 : smoothstep(p.edge + 1, 0.5, d);
      if (p.cliff) {
        // Cut into the mountain: lower anything above the terrace, and build up anything below it inside.
        if (d === 0) out.h = p.level;
        else if (out.h > p.level) out.h = lerp(out.h, p.level, t);
      } else out.h = lerp(out.h, p.level, t);
      if (d === 0) out.pad = p;
      // How far outside the nearest pad this is (0 on it), for the clearing round it.
      if (!p.cliff) out.padOut = Math.min(out.padOut ?? 99, d);
      // How worn to the pad's own ground this cell is: 1 well inside, 0 a few cells out. A cut terrace is its
      // whole rectangle; any other pad is a rounded, ragged patch trodden into the land (see surface()).
      if (p.cliff) {
        if (d === 0) out.padWear = 1;
      } else {
        const hw = (p.x1 - p.x0) / 2;
        const hd = (p.z1 - p.z0) / 2;
        const rr = Math.min(hw, hd) * 0.55;
        const qx = Math.abs(X - (p.x0 + p.x1) / 2) - (hw - rr);
        const qz = Math.abs(Z - (p.z0 + p.z1) / 2) - (hd - rr);
        // Signed distance to the rounded rectangle (negative inside), with a slow wobble on it.
        const sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rr + (fbm(X * 0.07, Z * 0.07, 137, 2) - 0.5) * 7;
        const wear = smoothstep(2.5, -3.5, sd);
        if (wear > (out.padWear || 0)) {
          out.padWear = wear;
          out.padNear = p;
        }
      }
    }
  }
  return out;
}

/** Before the plan exists (while it is being made), groundAt reads the lakes, canyons and pads straight from data. */
function casPlanLite() {
  // casPlan() calls groundAt while building, after `plan` is assigned, so this only runs for direct callers.
  casPlan();
}

/* ------------------------------------------------------------------ the full cell ------------------------------------------------------------------ */

const STONE_TINT = {
  granite: [0.92, 0.92, 0.96],
  basalt: [0.62, 0.6, 0.64],
  red: [1.18, 0.78, 0.6],
  ice: [0.86, 1.0, 1.12],
};

/**
 * Everything about one cell: height, surface, tint, zone, forest, flags. `fx` carries the road, river and lava
 * fields at this cell (from `featuresAt` or a tile's rasters).
 */
function composeCell(X, Z, g, fx, out) {
  let h = g.h;
  let wet = 0;
  let road = 0;
  let bridge = false;
  let riverWater = null;
  let lava = false;
  // Roads.
  if (fx.road) {
    const { r, d, s } = fx.road;
    const p = profileAt(r.line, r.prof, s);
    const half = r.half;
    if (d < half) {
      h = p;
      road = 1;
    } else if (d < half + 9) {
      const t = smoothstep(half, half + 9, d);
      h = lerp(p, h, t);
      road = d < half + 1.2 ? 0.5 : 0;
    }
    if (d < half + 1) for (const b of plan.bridges) if (b.road === r.id && Math.abs(s - b.s) < b.span / 2 + 0.5) bridge = b;
  }
  // Rivers carve through everything but a bridge deck (the deck is drawn and walked separately).
  if (fx.river && !(g.lake && g.frozen)) {
    const { r, d, s } = fx.river;
    const L = profileAt(r.line, r.level, s);
    const w = profileAt(r.line, r.width, s);
    const bank = 5 + w * 1.4;
    if (d < w) {
      const depth = 0.7 + Math.min(1.6, w * 0.28);
      // Out at the mouth the river is the sea: only ever deepen the bed there.
      h = Math.min(L - 0.2 - depth * (1 - (d / w) ** 2), g.coast < 2 || g.lake ? h : Infinity);
      riverWater = L;
      if (d < w * 0.8) wet = 1;
    } else if (d < w + bank && !g.lake) {
      // (In a lake there is no bank to shape: a levee there stood up out of the water as a ring round the outflow.)
      const t = smoothstep(w, w + bank, d);
      const edge = L + 0.3;
      // Lower high banks toward the water; raise a low bank into a levee so the water never spills.
      if (bridge || road === 1) {
        // The road keeps its height up to the bridge's abutments and along the ramp that climbs to them: cutting
        // the bank down under the roadway left a wall at each end of the deck.
      } else if (h > edge) h = lerp(edge, h, t);
      else if (d < w + 2.5 && g.coast > 6 && L > SEA_LEVEL + 0.05) h = edge;
    }
  }
  if (fx.lava) {
    const { r, d } = fx.lava;
    const w = profileAt(r.line, r.width, fx.lava.s);
    if (d < w) {
      h = Math.min(h, g.h) - 0.5;
      lava = true;
      wet = 1;
    } else if (d < w + 4) h = Math.min(h, g.h - 0.5 * (1 - (d - w) / 4));
  }
  if (g.lake && !g.frozen) wet = g.h < g.lake.level - 0.45 ? 1 : 0;
  out.h = h;
  out.wet = wet;
  out.road = road;
  out.bridge = bridge;
  out.riverWater = riverWater;
  // The water's level beside this cell, for a bank that is not itself under water.
  out.riverLevel = fx.river ? profileAt(fx.river.r.line, fx.river.r.level, fx.river.s) : null;
  out.lava = lava;
  out.lake = g.lake && !g.frozen ? g.lake : null;
  return out;
}

/** Road, river and lava fields at one point (the slow way, for single samples). */
function featuresAt(X, Z) {
  const fx = { road: null, river: null, lava: null };
  for (const r of plan.roads) {
    const n = nearestOn(r.line, X, Z, r.half + 10);
    if (n && (!fx.road || n.d < fx.road.d)) fx.road = { r, d: n.d, s: n.s };
  }
  for (const r of plan.rivers) {
    const n = nearestOn(r.line, X, Z, 40);
    if (n && (!fx.river || n.d < fx.river.d)) fx.river = { r, d: n.d, s: n.s };
  }
  for (const r of plan.lava) {
    const n = nearestOn(r.line, X, Z, 10);
    if (n && (!fx.lava || n.d < fx.lava.d)) fx.lava = { r, d: n.d, s: n.s };
  }
  return fx;
}

/** Final height at one point, roads and rivers included (for the far terrain, tests and dressing checks). */
export function casHeightAt(X, Z) {
  casPlan();
  const g = groundAt(X, Z);
  return composeCell(X, Z, g, featuresAt(X, Z), {}).h;
}

/**
 * The water at one point, for placing a fishing spot: { y: surface height, ground: height of the bed or bank, kind:
 * 'lake' | 'ice' | 'river' | 'sea' }, or null on dry land or lava.
 */
export function casWaterAt(X, Z) {
  casPlan();
  const g = groundAt(X, Z);
  const c = composeCell(X, Z, g, featuresAt(X, Z), {});
  if (c.lava) return null;
  if (g.lake?.frozen && g.h <= g.lake.level + 0.01) return { y: g.lake.level, ground: c.h, kind: 'ice' };
  if (c.lake && c.h < c.lake.level - 0.1) return { y: c.lake.level, ground: c.h, kind: 'lake' };
  if (c.riverWater != null && c.h < c.riverWater - 0.1) return { y: c.riverWater, ground: c.h, kind: 'river' };
  if (c.h < SEA_LEVEL - 0.1) return { y: SEA_LEVEL, ground: c.h, kind: 'sea' };
  return null;
}

/** Fill the road, river and lava fields for a rectangle of cells at once. */
function rasterFeatures(X0, Z0, w, h) {
  const n = w * h;
  const mk = () => ({ d: new Float32Array(n).fill(1e9), s: new Float32Array(n), k: new Int16Array(n).fill(-1) });
  const out = { road: mk(), river: mk(), lava: mk() };
  const stamp = (field, lines, reachOf) => {
    lines.forEach((ln, li) => {
      const L = ln.line;
      const reach = reachOf(ln);
      const [bx0, bz0, bx1, bz1] = L.box;
      if (bx1 + reach < X0 || bx0 - reach > X0 + w || bz1 + reach < Z0 || bz0 - reach > Z0 + h) return;
      const p = L.pts;
      for (let i = 0; i < p.length - 1; i++) {
        const ax = p[i][0];
        const az = p[i][1];
        const ex = p[i + 1][0];
        const ez = p[i + 1][1];
        const xa = Math.max(X0, Math.floor(Math.min(ax, ex) - reach));
        const xb = Math.min(X0 + w - 1, Math.ceil(Math.max(ax, ex) + reach));
        const za = Math.max(Z0, Math.floor(Math.min(az, ez) - reach));
        const zb = Math.min(Z0 + h - 1, Math.ceil(Math.max(az, ez) + reach));
        if (xa > xb || za > zb) continue;
        const dx = ex - ax;
        const dz = ez - az;
        const l2 = dx * dx + dz * dz || 1e-6;
        const sl = L.s[i + 1] - L.s[i];
        for (let z = za; z <= zb; z++) {
          const pz = z + 0.5;
          for (let x = xa; x <= xb; x++) {
            const px = x + 0.5;
            const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
            const d = Math.hypot(px - ax - dx * t, pz - az - dz * t);
            const j = (z - Z0) * w + (x - X0);
            if (d < field.d[j] && d < reach) {
              field.d[j] = d;
              field.s[j] = L.s[i] + sl * t;
              field.k[j] = li;
            }
          }
        }
      }
    });
  };
  stamp(out.road, plan.roads, (r) => r.half + 10);
  stamp(out.river, plan.rivers, (r) => Math.max(r.width[0], r.width[r.width.length - 1]) * 2.4 + 8);
  stamp(out.lava, plan.lava, () => 10);
  return out;
}

/* ------------------------------------------------------------------ surfaces ------------------------------------------------------------------ */

/** A pad's own ground, by its kind (null leaves the land's own). */
function padTile(k, X, Z, fine) {
  switch (k) {
    case 'stone': return (X + Z) % 9 === 0 ? TILE.FLAGSTONE : TILE.COBBLE;
    case 'gravel': return TILE.GRAVEL;
    case 'dirt': return TILE.DIRT;
    case 'ash': return TILE.ASH;
    case 'snow': return TILE.SNOW;
    case 'sand': return TILE.SAND;
    case 'ruin': return fine > 0.5 ? TILE.MOSS_STONE : null;
    default: return null;
  }
}

/**
 * What the ground at a cell is drawn as: { tile, r, g, b (tint), forest, zone }.
 *
 * Two kinds of ground never meet on a clean line. Every choice between them is made against `dith`, a clumpy
 * scatter fixed by position, so where the land's own noise crosses a threshold the two kinds break into each
 * other over a few cells: a meadow thins into a beach, moss creeps onto stone, a plaza wears out into the grass
 * round it. The colour drifts slowly across each biome as well (drier and paler here, lusher there), and darkens
 * toward water, so a wide meadow or dune field is not one flat shade.
 */
function surface(code, g, c, slope, X, Z) {
  const n3 = g.n3;
  const p = hash2(X, Z, 7);
  const fine = fbm(X * 0.11, Z * 0.11, 83, 2);
  // The scatter: half single cells, half clumps of two or three.
  const dith = hash2(X, Z, 211) * 0.55 + fbm(X * 0.55, Z * 0.55, 213, 1) * 0.45;
  /** True where `v` is past `at`, with the edge broken up over `band` either side. */
  const past = (v, at, band = 0.05) => v + (dith - 0.5) * 2 * band > at;
  // Slow drift of colour: -0.5 (dry, pale) to 0.5 (lush, deep).
  const lush = (g.n2 - 0.5) * 0.7 + (g.n1 - 0.5) * 0.5;
  let tile = TILE.GRASS;
  let r = 1;
  let gr = 1;
  let b = 1;
  let forest = 0;
  let zone = ZONE.FIELD;
  const h = c.h;
  const steep = slope > 1.15;
  const wood = fbm(X * 0.018, Z * 0.018, 91, 3);
  const nearRiver = c.nearRiver ?? 99;
  switch (code) {
    case 'M':
      tile = past(fine, 0.62) ? TILE.FLOWER_GRASS : TILE.GRASS;
      r = 0.98 + n3 * 0.08 - lush * 0.16;
      gr = 1.0 + fine * 0.08 + lush * 0.06;
      b = 0.9 - lush * 0.1;
      forest = smoothstep(0.6, 0.78, wood) * 0.7;
      if (steep) tile = TILE.MOSS_STONE;
      break;
    case 'F':
      tile = past(fine, 0.74, 0.06) ? TILE.MOSS_STONE : TILE.GRASS;
      r = 0.84 + n3 * 0.08 - lush * 0.1;
      gr = 0.92 + fine * 0.06 + lush * 0.05;
      b = 0.82 - lush * 0.06;
      forest = clamp(smoothstep(0.32, 0.55, wood) * 0.95 + 0.1, 0, 1);
      zone = forest > 0.55 ? ZONE.FOREST : ZONE.FIELD;
      // Leaf litter under the thick of the wood: dark earth, not the red of a ploughed field.
      if (forest > 0.75 && !past(fine, 0.3, 0.07)) {
        tile = TILE.DIRT;
        r = 0.74;
        gr = 0.76;
        b = 0.7;
      }
      if (steep) tile = fine > 0.5 ? TILE.MOSS_STONE : TILE.STONE;
      break;
    case 'J':
      tile = past(fine, 0.77, 0.06) ? TILE.MOSS_STONE : TILE.GRASS;
      r = 0.78 - lush * 0.08;
      gr = 1.08 + fine * 0.06 + lush * 0.05;
      b = 0.72 - lush * 0.05;
      forest = clamp(smoothstep(0.25, 0.5, wood) + 0.15, 0, 1);
      zone = ZONE.FOREST;
      if (steep) tile = TILE.MOSS_STONE;
      break;
    case 'H':
      // Fen: wet black mud between the sedge.
      if (past(fine, 0.55, 0.08)) {
        tile = TILE.DIRT;
        r = 0.64 + lush * 0.06;
        gr = 0.72;
        b = 0.52;
      } else {
        tile = TILE.GRASS;
        r = 0.86 - lush * 0.08;
        gr = 0.9 + lush * 0.04;
        b = 0.66;
      }
      forest = smoothstep(0.62, 0.8, wood) * 0.5;
      break;
    case 'P': {
      // The snow thins out over five or six cells of height rather than stopping on a contour.
      const snowLine = 27 + n3 * 8 + (dith - 0.5) * 5;
      tile = h > snowLine ? TILE.SNOW : steep ? (fine > 0.5 ? TILE.STONE : TILE.DARK_STONE) : past(fine, 0.55, 0.07) ? TILE.GRAVEL : TILE.STONE;
      if (h < 11 + (dith - 0.5) * 1.6 && !steep) tile = past(fine, 0.4, 0.07) ? TILE.GRASS : TILE.MOSS_STONE;
      r = 0.96;
      gr = 0.96;
      b = 1.0;
      if (tile === TILE.SNOW) {
        // A snowfield is not one white sheet: rock faces stand out of it, the wind scours outcrops bare and
        // packs blue ice in the hollows, and the drifts shade from warm white to cold.
        if ((steep && dith > 0.45) || past(fine, 0.8, 0.05)) {
          // Frost-dusted, so the rock reads as part of the snowfield and not as black stripes across it.
          tile = TILE.STONE;
          r = gr = 1.3;
          b = 1.38;
        } else if (!past(fine, 0.2, 0.04)) tile = TILE.ICE;
        else {
          r = 0.97 - lush * 0.06;
          gr = 0.98 - lush * 0.03;
          b = 1.02 + lush * 0.04;
        }
      }
      forest = h < 16 ? smoothstep(0.55, 0.75, wood) * 0.6 : 0;
      zone = h > 9 ? ZONE.MOUNTAIN : ZONE.FIELD;
      break;
    }
    case 'I':
      tile = steep ? TILE.ICE : past(fine, 0.8, 0.05) ? TILE.FROST_GRASS : TILE.SNOW;
      r = 0.97 - lush * 0.03;
      gr = 0.99;
      b = 1.04 + lush * 0.03;
      forest = smoothstep(0.6, 0.78, wood) * 0.5;
      break;
    case 'V':
      // Ash fields with bare basalt showing through and cinder where it is still warm: closer shades than the
      // tiles' own, so the three read as one burnt land rather than a patchwork.
      if (steep || !past(fine, 0.36, 0.06)) {
        tile = TILE.BASALT;
        r = gr = steep ? 1.1 : 1.42;
        b = steep ? 1.12 : 1.46;
      } else if (past(fine, 0.71, 0.05)) {
        tile = TILE.CINDER;
        r = 0.74;
        gr = 0.74;
        b = 0.8;
      } else {
        tile = TILE.ASH;
        r = gr = 0.9 - lush * 0.08;
        b = 0.93 - lush * 0.08;
      }
      if (past(fine, 0.87, 0.02)) {
        tile = TILE.OBSIDIAN;
        r = gr = b = 1;
      }
      forest = smoothstep(0.66, 0.82, wood) * 0.4;
      break;
    case 'W':
      tile = steep ? TILE.STONE : past(fine, 0.6, 0.07) ? TILE.GRAVEL : TILE.DIRT;
      r = 1.2 + n3 * 0.1 - lush * 0.08;
      gr = 0.82;
      b = 0.62;
      if (steep) {
        // Banded red rock.
        const band = Math.floor(h * 1.3) % 3;
        r = [1.22, 1.12, 1.3][band];
        gr = [0.8, 0.72, 0.86][band];
        b = [0.6, 0.55, 0.66][band];
      }
      forest = smoothstep(0.7, 0.85, wood) * 0.25;
      break;
    case 'E':
      tile = past(fine, 0.8, 0.1) ? TILE.GRAVEL : TILE.SAND;
      r = 1.06 - lush * 0.05;
      gr = 0.98 - lush * 0.03;
      b = 0.82 - lush * 0.06;
      if (tile === TILE.GRAVEL) {
        // Desert pavement: pebbles the colour of the sand they sit in, not grey slabs.
        r = 1.3;
        gr = 1.1;
        b = 0.78;
      }
      if (g.n1 < 0.3 && h < 2.2) {
        // Salt flats.
        r = 1.12;
        gr = 1.12;
        b = 1.08;
      }
      if (steep) {
        // A ledge in the dunes is sandstone showing, in courses.
        const band = Math.floor(h * 1.6) % 2;
        tile = TILE.STONE;
        r = band ? 1.34 : 1.24;
        gr = band ? 1.1 : 1.0;
        b = band ? 0.78 : 0.7;
      }
      break;
    case 'C':
      tile = past(fine, 0.7) ? TILE.FLOWER_GRASS : TILE.GRASS;
      r = 0.98 - lush * 0.12;
      gr = 1.0 + lush * 0.05;
      b = 0.88 - lush * 0.08;
      forest = smoothstep(0.62, 0.8, wood) * 0.5;
      break;
    case 'L':
    case 'R':
      tile = TILE.GRASS;
      r = 0.9 - lush * 0.1;
      gr = 1.02 + lush * 0.05;
      b = 0.86 - lush * 0.06;
      forest = smoothstep(0.55, 0.75, wood) * 0.6;
      break;
    default:
      tile = TILE.SAND;
  }
  const grassy = tile === TILE.GRASS || tile === TILE.FLOWER_GRASS;
  // Greener and deeper beside fresh water.
  if (grassy && (nearRiver < 12 || g.shoreE < 1.7)) {
    const wetK = Math.max(smoothstep(12, 2, nearRiver), g.shoreE ? smoothstep(1.7, 1.15, g.shoreE) : 0);
    r -= 0.1 * wetK;
    gr += 0.03 * wetK;
    b -= 0.05 * wetK;
  }
  // Shared rules over the biome's own.
  const beach = g.coast >= 0 && (g.beachK + (dith - 0.5) * 0.5 < 1 || h < 1.0);
  if (beach) {
    tile = code === 'I' ? TILE.SNOW : code === 'V' ? TILE.CINDER : TILE.SAND;
    if (tile === TILE.SAND) {
      // Wet sand by the water, a line of shingle here and there above it.
      const wetSand = smoothstep(1.0, 0.45, h);
      r = 1.02 - wetSand * 0.14;
      gr = 1.0 - wetSand * 0.12;
      b = 0.92 - wetSand * 0.08;
      if (h > 0.7 && past(fine, 0.72, 0.05)) tile = TILE.GRAVEL;
    }
    forest = 0;
  }
  if (g.coast < 0 || h < WATER_SURFACE) {
    tile = code === 'V' ? TILE.BASALT : TILE.SAND;
    zone = ZONE.WATER;
    forest = 0;
  }
  if (g.canyon) {
    const tint = STONE_TINT[g.canyon.rock] || STONE_TINT.granite;
    const floor = g.canyonK < 0.42;
    tile = g.canyon.rock === 'ice' ? (floor ? TILE.SNOW : TILE.ICE) : g.canyon.rock === 'basalt' ? (floor ? TILE.CINDER : TILE.BASALT) : floor ? TILE.GRAVEL : TILE.STONE;
    if (!floor && g.canyon.rock === 'red') {
      const band = Math.floor(h * 1.4) % 3;
      r = tint[0] * [1, 0.92, 1.08][band];
      gr = tint[1] * [1, 0.92, 1.06][band];
      b = tint[2] * [1, 0.9, 1.05][band];
    } else {
      r = tint[0];
      gr = tint[1];
      b = tint[2];
    }
    // Ore glints in the walls of the working canyons.
    if (!floor && p > 0.985) {
      r *= 1.3;
      gr *= 1.2;
      b *= 0.7;
    }
    zone = ZONE.MINE;
    forest = 0;
  }
  if (g.lake) {
    if (g.frozen) {
      tile = TILE.ICE;
      r = 0.96;
      gr = 1.02;
      b = 1.1;
    } else {
      tile = TILE.SAND;
      zone = ZONE.LAKE;
    }
    forest = 0;
  } else if (g.shore) {
    // A narrow strand at the water's edge that thins out into the land behind it.
    const e = g.shoreE ?? 1.2;
    // Only as far as the bank is low: a tarn under a mountain wall keeps the wall's own rock, not a sheet of sand up it.
    if (!past(e, 1.2, 0.16) && h < g.shore.level + 1.5 + dith * 0.5) {
      if (g.shore.frozen) tile = TILE.SNOW;
      else if (code === 'J' || code === 'H') {
        tile = TILE.DIRT;
        r = 0.62;
        gr = 0.64;
        b = 0.5;
      } else if (code === 'V') tile = TILE.CINDER;
      else {
        tile = dith > 0.8 ? TILE.GRAVEL : TILE.SAND;
        r = 1.0;
        gr = 0.98;
        b = 0.9;
      }
    }
    forest *= smoothstep(1.15, 1.45, e);
  }
  // A trodden pad wears its own ground into the land: solid at its heart, breaking up toward a ragged rim.
  const padP = g.padNear || (g.padWear ? g.pad : null);
  if (padP && past(g.padWear || 0, 0.5, 0.42)) {
    const k = padP.kind;
    const t = padTile(k, X, Z, fine);
    if (t !== null) tile = t;
    if (k === 'stone') {
      r = 0.94;
      gr = 0.92;
      b = 0.9;
    } else if (k === 'dirt' && code !== 'W') {
      r = 0.9;
      gr = 0.84;
      b = 0.74;
    } else if (k === 'ash' || k === 'snow' || k === 'sand' || k === 'gravel') {
      r = gr = b = 1;
    }
    forest = 0;
  }
  // The wood stands back from a pad on a ragged, round-cornered line of its own (the same one the planting keeps
  // clear, casindoraDress.js): cleared to the pad's rectangle alone, every camp in a forest was a ruled square on
  // the ground and on the map.
  if (g.padOut !== undefined && !g.pad && g.padOut < 2.5 + fbm(X * 0.11, Z * 0.11, 143, 2) * 10) {
    forest = 0;
    if (zone === ZONE.FOREST) zone = ZONE.FIELD;
  }
  if (g.pad) {
    forest = 0;
    zone = ZONE.TOWN;
    // Where something came down and tore the turf off, nothing grows.
    if (g.pad.scar && Math.hypot(X - (g.pad.x0 + g.pad.x1) / 2, Z - (g.pad.z0 + g.pad.z1) / 2) < g.pad.scar + n3 * 1.5 - 0.75) {
      tile = TILE.DIRT;
      r = 0.62;
      gr = 0.58;
      b = 0.52;
    }
  }
  // River banks: mud, shingle and sand in a strip that breaks up into the grass.
  if (c.riverWater === null && nearRiver < 3.6 && !c.road && !g.pad && !g.canyon && !g.lake && h >= WATER_SURFACE) {
    // Only the low bank: where the river runs under a rock wall, mud and sand ran up the wall in streaks.
    if (!past(nearRiver, 1.7, 1.5) && h < (c.riverLevel ?? Infinity) + 1.5 + dith * 0.7) {
      if (code === 'I') tile = dith > 0.7 ? TILE.GRAVEL : TILE.SNOW;
      else if (code === 'V') tile = TILE.BASALT;
      else if (code === 'E' || code === 'W') tile = dith > 0.75 ? TILE.GRAVEL : TILE.SAND;
      else if (dith > 0.72) {
        tile = TILE.GRAVEL;
        r = 0.96;
        gr = 0.96;
        b = 0.94;
      } else if (dith > 0.4 || code === 'J' || code === 'H') {
        tile = TILE.DIRT;
        r = 0.66;
        gr = 0.66;
        b = 0.54;
      } else {
        tile = TILE.SAND;
        r = 0.96;
        gr = 0.94;
        b = 0.84;
      }
      forest = 0;
    }
  }
  if (c.riverWater !== null) {
    tile = past(fine, 0.55, 0.08) ? TILE.GRAVEL : TILE.SAND;
    zone = ZONE.LAKE;
    forest = 0;
  }
  if (c.lava) {
    tile = TILE.LAVA;
    zone = ZONE.WATER;
    forest = 0;
  }
  const nearRoad = c.nearRoad ?? 99;
  // A road is the colour of the country it crosses: pale and sandy on the dunes, red in the badlands, grey in the
  // ash and the snow. Its edge frays: the odd tuft holds on inside it and it wears a little way out.
  const roadLook = () => {
    tile = code === 'I' ? TILE.GRAVEL : TILE.PATH;
    r = 0.94 + n3 * 0.1;
    gr = 0.92 + n3 * 0.08;
    b = 0.86 + n3 * 0.08;
    if (code === 'E') { r = 1.22; gr = 1.1; b = 0.86; }
    else if (code === 'W') { r = 1.16; gr = 0.84; b = 0.68; }
    else if (code === 'V') { tile = TILE.GRAVEL; r = 0.74; gr = 0.72; b = 0.76; }
    else if (code === 'J' || code === 'H') { r *= 0.86; gr *= 0.88; b *= 0.82; }
    forest = 0;
  };
  if (c.road === 1) {
    const stone = c.roadStone;
    const frayed = !stone && nearRoad > -0.9 && dith > 0.74 && !c.bridge && c.riverWater === null && !g.pad;
    if (stone) {
      tile = (X * 7 + Z * 3) % 11 === 0 ? TILE.FLAGSTONE : TILE.COBBLE;
      r = 0.94 + n3 * 0.1;
      gr = 0.92 + n3 * 0.08;
      b = 0.86 + n3 * 0.08;
    } else if (!frayed) roadLook();
    forest = 0;
  } else if (nearRoad < 2.4 && !g.pad && c.riverWater === null && !c.lava && LOOSE_ROADSIDE.has(tile)) {
    if (dith > 0.3 + nearRoad * 0.26) roadLook();
    forest = 0;
  }
  if (nearRoad < 7) forest *= smoothstep(3, 7, nearRoad);
  // Open ground is not one flat colour: patches a few strides across (sun-dried and lush grass, damp and dry sand,
  // blown and settled snow, coarse and fine ash) and a grain from cell to cell, with wind ripples across sand.
  if (c.road !== 1 && c.riverWater === null && !c.lava) {
    const mot = fbm(X * 0.19, Z * 0.19, 157, 2) - 0.5;
    const grain = hash2(X, Z, 159) - 0.5;
    if (tile === TILE.GRASS || tile === TILE.FLOWER_GRASS || tile === TILE.FROST_GRASS) {
      r += mot * 0.15 + grain * 0.03;
      gr += mot * 0.05 + grain * 0.025;
      b -= mot * 0.04;
    } else if (tile === TILE.SAND) {
      const ripple = Math.sin(X * 0.83 + Z * 0.47 + fbm(X * 0.05, Z * 0.05, 161, 2) * 9) * (h > 1.2 ? 0.022 : 0);
      const k = mot * 0.06 + grain * 0.02 + ripple;
      r += k;
      gr += k;
      b += k * 1.25;
    } else if (tile === TILE.SNOW) {
      const k = mot * 0.05 + grain * 0.012;
      r += k;
      gr += k * 0.9;
      b += k * 0.35;
    } else if (tile === TILE.ASH || tile === TILE.CINDER || tile === TILE.BASALT || tile === TILE.STONE || tile === TILE.DARK_STONE || tile === TILE.MOSS_STONE || tile === TILE.GRAVEL) {
      const k = mot * 0.08 + grain * 0.03;
      r += k;
      gr += k;
      b += k;
    } else if (tile === TILE.DIRT) {
      const k = mot * 0.09 + grain * 0.03;
      r += k;
      gr += k * 0.9;
      b += k * 0.7;
    }
  }
  return { tile, r, g: gr, b, forest, zone };
}
/** Ground that lies in patches: a road, paving, ice and lava keep the cells they were given. */
const PATCHY = new Set([
  TILE.GRASS, TILE.FLOWER_GRASS, TILE.DIRT, TILE.SAND, TILE.GRAVEL, TILE.STONE, TILE.MOSS_STONE, TILE.DARK_STONE, TILE.SNOW,
  TILE.FROST_GRASS, TILE.ASH, TILE.BASALT, TILE.CINDER,
]);
/**
 * The ground cell `j` is drawn with. Each cell's own is drawn by lot near the line between two kinds, which left
 * single cells of earth and sand strewn along every bank. Here a cell goes with most of its neighbours, so the
 * specks gather into patches. What the cell is made of for digging and growing (data.top) does not change.
 */
function settle(skin, cells, Hm, w, j, out) {
  const own = skin[j];
  out.tile = own.tile;
  out.r = own.r;
  out.g = own.g;
  out.b = own.b;
  if (!PATCHY.has(own.tile)) return out;
  const same = (t) => (t === TILE.FLOWER_GRASS ? TILE.GRASS : t);
  const mine = same(own.tile);
  const wet = !!cells[j].c.wet;
  const votes = { [mine]: 1.6 };
  let best = mine;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const k = j + dz * w + dx;
      const t = same(skin[k].tile);
      if (!PATCHY.has(t) || !!cells[k].c.wet !== wet || Math.abs(Hm[k] - Hm[j]) > 1.3) continue;
      votes[t] = (votes[t] || 0) + (dx && dz ? 0.7 : 1);
    }
  }
  for (const t of Object.keys(votes).map(Number).sort((a, b) => a - b)) if (votes[t] > votes[best] + 1e-6) best = t;
  if (best === mine) return out;
  let n = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const s = skin[j + dz * w + dx];
      if (same(s.tile) !== best) continue;
      r += s.r;
      g += s.g;
      b += s.b;
      n++;
    }
  }
  out.tile = best;
  out.r = r / n;
  out.g = g / n;
  out.b = b / n;
  return out;
}

/** Ground a road's worn edge can spread onto. */
const LOOSE_ROADSIDE = new Set([TILE.GRASS, TILE.FLOWER_GRASS, TILE.SNOW, TILE.SAND, TILE.DIRT, TILE.ASH, TILE.FROST_GRASS]);

/* ------------------------------------------------------------------ tiles ------------------------------------------------------------------ */

/**
 * One Casindora tile's land data, in the shape the world's other lands use, plus the water it holds and its
 * outline for the neighbour sampler. Pure: the same tile always comes out the same.
 */
export function generateCasTile(cx, cz) {
  const it = genCasTile(cx, cz);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

/** The same, a few rows at a time: yields between slices so the streamer can spread a tile over frames. */
export function* genCasTile(cx, cz, rowsPerSlice = 24) {
  casPlan();
  const X0 = cx * T;
  const Z0 = cz * T;
  // Four cells of margin all round, so slopes, the mesh's edge skirts and the blend of ground across the border
  // see the neighbours' ground.
  const M = 4;
  const w = T + M * 2;
  const n = w * w;
  const fx = rasterFeatures(X0 - M, Z0 - M, w, w);
  const Hm = new Float32Array(n);
  const cells = new Array(n);
  const cell = {};
  for (let z = 0; z < w; z++) {
    for (let x = 0; x < w; x++) {
      const j = z * w + x;
      const X = X0 - M + x + 0.5;
      const Z = Z0 - M + z + 0.5;
      const g = groundAt(X, Z);
      const f = {
        road: fx.road.k[j] >= 0 ? { r: plan.roads[fx.road.k[j]], d: fx.road.d[j], s: fx.road.s[j] } : null,
        river: fx.river.k[j] >= 0 ? { r: plan.rivers[fx.river.k[j]], d: fx.river.d[j], s: fx.river.s[j] } : null,
        lava: fx.lava.k[j] >= 0 ? { r: plan.lava[fx.lava.k[j]], d: fx.lava.d[j], s: fx.lava.s[j] } : null,
      };
      const c = composeCell(X, Z, g, f, {});
      c.roadStone = f.road?.r.stone;
      c.nearRoad = f.road ? f.road.d - f.road.r.half : 99;
      c.nearRiver = f.river ? f.river.d - profileAt(f.river.r.line, f.river.r.width, f.river.s) : 99;
      Hm[j] = c.h;
      cells[j] = { g, c };
    }
    if (z % rowsPerSlice === rowsPerSlice - 1) yield z;
  }
  void cell;
  // The surface of every cell out to three past the edge.
  const skin = new Array(n);
  for (let z = 1; z < w - 1; z++) {
    for (let x = 1; x < w - 1; x++) {
      const j = z * w + x;
      const h = Hm[j];
      const slope = Math.max(Math.abs(h - Hm[j - 1]), Math.abs(h - Hm[j + 1]), Math.abs(h - Hm[j - w]), Math.abs(h - Hm[j + w]));
      const { g, c } = cells[j];
      skin[j] = surface(g.code, g, c, slope, X0 + x - M, Z0 + z - M);
      skin[j].slope = slope;
      // Relief: a hollow, a gully and the foot of a cliff lie in a little shade and a crest or a terrace's lip
      // catches the light, read from how the ground two cells round stands against this cell. Flat ground and an
      // even slope are untouched; water keeps its own colour.
      if (x > 1 && z > 1 && x < w - 2 && z < w - 2 && !c.wet && h >= WATER_SURFACE) {
        const round = (Hm[j - 2] + Hm[j + 2] + Hm[j - 2 * w] + Hm[j + 2 * w]) / 6 + (Hm[j - 2 * w - 2] + Hm[j - 2 * w + 2] + Hm[j + 2 * w - 2] + Hm[j + 2 * w + 2]) / 12;
        const lit = 1 - clamp((round - h) * 0.055, -0.075, 0.13);
        skin[j].r *= lit;
        skin[j].g *= lit;
        skin[j].b *= lit;
      }
    }
    if (z % (rowsPerSlice * 2) === rowsPerSlice * 2 - 1) yield z;
  }
  const N = T * T;
  const data = {
    H: new Float32Array(N),
    zone: new Uint8Array(N),
    top: new Uint8Array(N),
    tint: new Float32Array(N * 3),
    pathMask: new Float32Array(N),
    slope: new Float32Array(N),
    forest: new Float32Array(N),
    rampFlag: new Uint8Array(N),
    mineRel: new Uint8Array(N),
    climb: new Uint8Array(N),
    wet: new Uint8Array(N),
    biome: new Uint8Array(N),
    nearRiver: new Float32Array(N),
    nearRoad: new Float32Array(N),
    water: new Float32Array(N).fill(-99),
    /** What the water in a cell is: 0 none, 1 sea, 2 lake, 3 river. */
    kind: new Uint8Array(N),
    /** The ground as it is drawn (landBlend.js): the specks settled into patches, then each country's own look (casindoraCharacter.js). */
    drawn: { top: new Uint8Array(N), tint: new Float32Array(N * 3) },
  };
  const drawn = {};
  const BIO = 'SMFJHPIVWECLR';
  for (let z = 0; z < T; z++) {
    for (let x = 0; x < T; x++) {
      const j = (z + M) * w + (x + M);
      const i = z * T + x;
      const h = Hm[j];
      const { g, c } = cells[j];
      const s = skin[j];
      const slope = s.slope;
      settle(skin, cells, Hm, w, j, drawn);
      characterCell(drawn, s, g, c, h, X0 + x, Z0 + z);
      data.drawn.top[i] = drawn.tile;
      data.drawn.tint[i * 3] = drawn.r;
      data.drawn.tint[i * 3 + 1] = drawn.g;
      data.drawn.tint[i * 3 + 2] = drawn.b;
      data.H[i] = h;
      data.slope[i] = slope;
      data.zone[i] = s.zone;
      data.top[i] = s.tile;
      data.tint[i * 3] = s.r;
      data.tint[i * 3 + 1] = s.g;
      data.tint[i * 3 + 2] = s.b;
      data.forest[i] = s.forest * (slope > 1.2 ? 0 : 1);
      data.pathMask[i] = c.road === 1 ? 1 : 0;
      data.wet[i] = c.wet;
      data.biome[i] = Math.max(0, BIO.indexOf(g.code));
      data.nearRiver[i] = c.nearRiver;
      data.nearRoad[i] = c.nearRoad;
      // Walkable high ground: anything a hunter can step onto, however high. Cliffs stop them by their height.
      data.climb[i] = slope <= 1.0 && !c.wet ? 1 : 0;
      // In a lake the river is the lake: its cells are lake water, drawn with the rest of it.
      if (c.lake && h < c.lake.level) {
        data.water[i] = c.lake.level;
        data.kind[i] = 2;
      } else if (c.riverWater !== null && c.riverWater > SEA_LEVEL + 0.02) {
        data.water[i] = c.riverWater;
        data.kind[i] = 3;
      } else if (h < WATER_SURFACE) {
        data.water[i] = WATER_SURFACE;
        data.kind[i] = 1;
      }
    }
    if (z % (rowsPerSlice * 2) === rowsPerSlice * 2 - 1) yield z;
  }
  // The two rings of cells just outside, for the mesh's edge skirts and the ground's blend while a neighbour tile
  // is not built.
  const ring = new Map();
  const at = new Map();
  const rim = { H: [], top: [], tint: [], forest: [] };
  for (let z = -2; z < T + 2; z++) {
    for (let x = -2; x < T + 2; x++) {
      if (x >= 0 && z >= 0 && x < T && z < T) continue;
      const j = (z + M) * w + (x + M);
      const h = Hm[j];
      const s = skin[j];
      settle(skin, cells, Hm, w, j, drawn);
      characterCell(drawn, s, cells[j].g, cells[j].c, h, X0 + x, Z0 + z);
      const k = x + ',' + z;
      ring.set(k, h);
      at.set(k, rim.H.length);
      rim.H.push(h);
      rim.top.push(drawn.tile);
      rim.tint.push(drawn.r, drawn.g, drawn.b);
      rim.forest.push(s.forest * (s.slope > 1.2 ? 0 : 1));
    }
  }
  /** The ground of a cell just past the tile's edge: `{ data, i }`, or null. */
  data.beyond = (x, z) => {
    const i = at.get(x + ',' + z);
    return i === undefined ? null : { data: rim, i };
  };
  data.ring = ring;
  data.smooth = true;
  return data;
}

/** A coarse height grid for the far view of a tile: (T / step + 1) squared samples, roads and rivers left out. */
export function farGrid(cx, cz, step = 8) {
  casPlan();
  const n = T / step + 1;
  const H = new Float32Array(n * n);
  const code = [];
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const X = cx * T + x * step;
      const Z = cz * T + z * step;
      const g = groundAt(X, Z);
      H[z * n + x] = g.lake && !g.frozen ? g.lake.level : g.h;
      code.push(g.lake ? (g.frozen ? 'i' : 'w') : g.canyon ? 'k' : g.coast < 0 ? 'S' : g.code);
    }
  }
  return { n, step, H, code };
}

/**
 * The whole continent sampled every `step` cells for the world map, a few rows at a time. Yields nothing useful
 * between slices and returns { w, h, step, top, H, forest, water }: the surface tile, the height, the tree cover and
 * the water depth (0 on dry land) of each sample. Roads and rivers are left out; the map strokes them from the plan.
 */
export function* casMapRaster(step = 2, rowsPerSlice = 6) {
  casPlan();
  const w = Math.floor(W_TOTAL / step);
  const h = Math.floor(H_TOTAL / step);
  const n = w * h;
  const out = { w, h, step, top: new Uint8Array(n), H: new Float32Array(n), forest: new Float32Array(n), water: new Float32Array(n), sea: new Uint8Array(n) };
  const none = { road: null, river: null, lava: null };
  let prev = null;
  for (let z = 0; z < h; z++) {
    const row = new Float32Array(w);
    const Z = z * step + step / 2;
    for (let x = 0; x < w; x++) {
      const X = x * step + step / 2;
      const g = groundAt(X, Z);
      const c = composeCell(X, Z, g, none, {});
      row[x] = c.h;
      const slope = Math.max(x ? Math.abs(c.h - row[x - 1]) : 0, prev ? Math.abs(c.h - prev[x]) : 0) / step;
      const s = surface(g.code, g, c, slope, X, Z);
      const i = z * w + x;
      out.top[i] = s.tile;
      out.H[i] = c.h;
      out.forest[i] = s.forest;
      if (c.lake && c.h < c.lake.level) out.water[i] = c.lake.level - c.h;
      else if (c.h < WATER_SURFACE) {
        out.water[i] = WATER_SURFACE - c.h;
        out.sea[i] = 1;
      }
    }
    prev = row;
    if (z % rowsPerSlice === rowsPerSlice - 1) yield z;
  }
  return out;
}

/** The drawn ground lies this far under a bridge's deck at (X, Z), in the continent's own coordinates: a height, or null off every deck. */
export function underDeck(X, Z) {
  for (const b of casPlan().bridges) {
    const ox = X - b.x;
    const oz = Z - b.z;
    const reach = b.span / 2 + b.width;
    if (Math.abs(ox) > reach || Math.abs(oz) > reach) continue;
    if (Math.abs(ox * b.dx + oz * b.dz) <= b.span / 2 - 0.5 && Math.abs(-ox * b.dz + oz * b.dx) <= b.width) return b.deck - 0.3;
  }
  return null;
}

/** Rivers, falls, bridges and lakes, for the water builder and the dressing. */
export const casFeatures = () => casPlan();
export { nearestOn, profileAt };
