import { TILE } from '../engine/materials.js';
import { clamp, fbm, hash2, lerp, smoothstep, valueNoise } from '../engine/voxel.js';
import { ZONE } from './terrain.js';
import { makeLine, nearestOn, profileAt, rasterLines, runRiver, wander } from './lineKit.js';
import { settle } from './casindoraTerrain.js';
import { PAD_EDGE, gidRoadLines, paveAt, townPlan } from './gidraTownPlan.js';
import { layRoads } from './roadKit.js';
import {
  GID_BIOMES, GID_CODES, GID_COLS, GID_GRID, GID_LAKES, GID_LANDING, GID_LANDMARKS, GID_RIVERS, GID_ROWS, GID_SEA_LEVEL, GID_TILE, HEART, LIMBS,
} from '../data/gidra.js';
import { GID_SETTLEMENTS } from '../data/gidraSettlements.js';

/**
 * Gidra's ground, as a pure function of position, in the shape the streamer takes a continent in (casindoraStream.js).
 *
 * Coordinates are continent-local cells, as in casindoraTerrain.js: X east, Z south, 144 to a tile. It is made in layers:
 *  1. The outline: how far a point is from the limbs of the hydra (src/data/gidra.js), bent by noise into bays and points.
 *  2. The countries: each lies along lines of its own and shades into its neighbours half way, over a wandering border.
 *     Each has its own relief; the heights are mixed by share, so no border is a step.
 *  3. The coast: a shelf, then a beach or a sea cliff.
 *  4. What only some countries have, cut into the ground by how much of the place is theirs: the Opaline Terraces' stairs of
 *     pools, the Anvil's columns, the Jade Pillars' towers.
 *  5. Lakes and rivers, with a ford wherever a river is too deep to wade.
 *  6. The level ground of the settlements, their streets, and the roads between them with their bridges.
 */

const T = GID_TILE;
const W_TOTAL = GID_COLS * T;
const H_TOTAL = GID_ROWS * T;
const SEA_FLOOR = -2.6;
const WATER_SURFACE = GID_SEA_LEVEL;
const NONE = { river: null, road: null };
/** Who owns open water. */
const OPEN = [['S', 1]];

/**
 * Noise for patches of ground: turned off the grid and bent on itself, so no patch has the square shoulders of the lattice
 * it is made on.
 */
function patch(X, Z, f, seed, octaves = 3) {
  const x = (X * 0.8 - Z * 0.6) * f;
  const z = (X * 0.6 + Z * 0.8) * f;
  const a = valueNoise(x * 1.9 + 17, z * 1.9, seed + 1);
  const b = valueNoise(x * 1.9, z * 1.9 + 31, seed + 2);
  return fbm(x + (a - 0.5) * 1.5, z + (b - 0.5) * 1.5, seed, octaves);
}

/* ------------------------------------------------ the outline ------------------------------------------------ */

/** Each limb as short straight lengths, thick at both ends: [ax, az, bx, bz, ra, rb]. */
const limbs = LIMBS.map((l) => {
  let p = l.pts.map(([u, v, r]) => [u * T, v * T, r * T]);
  for (let k = 0; k < 2 && p.length > 2; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const at = (t) => p[i].map((a, j) => a + (p[i + 1][j] - a) * t);
      q.push(at(0.25), at(0.75));
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  const segs = p.length < 2 ? [[...p[0].slice(0, 2), ...p[0].slice(0, 2), p[0][2], p[0][2]]] : p.slice(1).map((b, i) => [p[i][0], p[i][1], b[0], b[1], p[i][2], b[2]]);
  const R = Math.max(...p.map((a) => a[2]));
  return {
    id: l.id,
    segs,
    box: [Math.min(...p.map((a) => a[0])) - R, Math.min(...p.map((a) => a[1])) - R, Math.max(...p.map((a) => a[0])) + R, Math.max(...p.map((a) => a[1])) + R],
  };
});

/** How far two limbs reach to flow into each other. */
const JOIN = 24;

/**
 * A field read off a coarse lattice whose points are worked out the first time one is wanted: distances to drawn lines are
 * too dear to take at every cell, and straight enough between lattice points that nothing is lost. `many` values a point.
 */
function lattice(step, many, fill) {
  const pad = 8;
  const nx = Math.ceil(W_TOTAL / step) + pad * 2 + 1;
  const nz = Math.ceil(H_TOTAL / step) + pad * 2 + 1;
  const v = new Float32Array(nx * nz * many).fill(NaN);
  const buf = new Float32Array(many);
  const need = (i, gx, gz) => {
    if (v[i * many] === v[i * many]) return;
    fill((gx - pad) * step, (gz - pad) * step, buf);
    v.set(buf, i * many);
  };
  return (x, z, out) => {
    const fx = clamp(x / step + pad, 0, nx - 1.001);
    const fz = clamp(z / step + pad, 0, nz - 1.001);
    const gx = Math.floor(fx);
    const gz = Math.floor(fz);
    const a = gz * nx + gx;
    need(a, gx, gz);
    need(a + 1, gx + 1, gz);
    need(a + nx, gx, gz + 1);
    need(a + nx + 1, gx + 1, gz + 1);
    const tx = fx - gx;
    const tz = fz - gz;
    for (let k = 0; k < many; k++) {
      const top = v[a * many + k] * (1 - tx) + v[(a + 1) * many + k] * tx;
      const low = v[(a + nx) * many + k] * (1 - tx) + v[(a + nx + 1) * many + k] * tx;
      out[k] = top * (1 - tz) + low * tz;
    }
    return out;
  };
}

/** Signed distance to the hydra's outline (cells, negative on land) at (x, z), before the coast is roughened. */
function outlineFrom(x, z) {
  let d = 400;
  for (const l of limbs) {
    const [x0, z0, x1, z1] = l.box;
    const off = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    if (off > d + JOIN) continue;
    let own = 1e9;
    for (const [ax, az, bx, bz, ra, rb] of l.segs) {
      const dx = bx - ax;
      const dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      own = Math.min(own, Math.hypot(x - ax - dx * t, z - az - dz * t) - (ra + (rb - ra) * t));
    }
    const k = Math.max(0, 1 - Math.abs(d - own) / JOIN);
    d = Math.min(d, own) - (k * k * JOIN) / 4;
  }
  return d;
}

const outlineField = lattice(4, 1, (x, z, out) => {
  out[0] = outlineFrom(x, z);
});
const one = new Float32Array(1);
const outlineAt = (x, z) => outlineField(x, z, one)[0];

/** How far inland a point is, in cells (negative out at sea), with the coast's bays, points and ragged edge on it. */
function coastAt(X, Z) {
  const wx = X + (fbm(X * 0.0072, Z * 0.0072, 501, 3) - 0.5) * 74 + (fbm(X * 0.024, Z * 0.024, 503, 2) - 0.5) * 26;
  const wz = Z + (fbm(X * 0.0072, Z * 0.0072, 502, 3) - 0.5) * 74 + (fbm(X * 0.024, Z * 0.024, 504, 2) - 0.5) * 26;
  return -outlineAt(wx, wz) + (fbm(X * 0.05, Z * 0.05, 507, 2) - 0.5) * 12 - 3;
}

/* ------------------------------------------------ the countries ------------------------------------------------ */

const COUNTRY = Object.entries(GID_BIOMES).filter(([, b]) => b.lines.length).map(([code, b]) => ({
  code,
  segs: b.lines.flatMap((l) => l.slice(1).map((q, i) => [l[i][0] * T, l[i][1] * T, q[0] * T, q[1] * T])),
}));
/** How wide the ground is that two countries share at their border, in cells. */
const SHARE = 84;

/** How far each country's lines are from a point, in the order of COUNTRY. */
const countryField = lattice(8, COUNTRY.length, (x, z, out) => {
  COUNTRY.forEach((c, i) => {
    let d = 1e9;
    for (const [ax, az, bx, bz] of c.segs) {
      const dx = bx - ax;
      const dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    // The mountain keeps its whole foot, whatever lies along its side.
    if (c.code === 'A') d = Math.max(0, Math.hypot(x - HEART.u * T, z - HEART.v * T) - HEART.r * T * 0.72);
    out[i] = d;
  });
});
const away = new Float32Array(COUNTRY.length);

/** The countries at (X, Z) with their shares, largest first: [[code, share], ...]. */
function countryMix(X, Z) {
  const x = X + (fbm(X * 0.0095, Z * 0.0095, 511, 3) - 0.5) * 96 + (fbm(X * 0.041, Z * 0.041, 513, 2) - 0.5) * 30;
  const z = Z + (fbm(X * 0.0095, Z * 0.0095, 512, 3) - 0.5) * 96 + (fbm(X * 0.041, Z * 0.041, 514, 2) - 0.5) * 30;
  countryField(x, z, away);
  let min = 1e9;
  for (const d of away) min = Math.min(min, d);
  const list = [];
  let sum = 0;
  for (let i = 0; i < away.length; i++) {
    const w = smoothstep(SHARE, 0, away[i] - min);
    if (w < 0.002) continue;
    list.push([COUNTRY[i].code, w]);
    sum += w;
  }
  for (const e of list) e[1] /= sum;
  return list.sort((a, b) => b[1] - a[1]);
}

/** The country most of each tile is, counted from the ground: what GID_GRID holds. 'S' where it is mostly sea. */
export function gidraCodes() {
  const grid = [];
  for (let tz = 0; tz < GID_ROWS; tz++) {
    let row = '';
    for (let tx = 0; tx < GID_COLS; tx++) {
      const n = {};
      let land = 0;
      for (let k = 0; k < 64; k++) {
        const X = (tx + ((k & 7) + 0.5) / 8) * T;
        const Z = (tz + ((k >> 3) + 0.5) / 8) * T;
        if (coastAt(X, Z) < 0) continue;
        land++;
        const c = countryMix(X, Z)[0][0];
        n[c] = (n[c] || 0) + 1;
      }
      row += land < 10 ? 'S' : Object.entries(n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
    }
    grid.push(row);
  }
  return grid;
}
export const gidCodeAt = (tx, tz) => (tx < 0 || tz < 0 || tx >= GID_COLS || tz >= GID_ROWS ? 'S' : GID_GRID[tz][tx]);

/** Flat levels `step` apart with a riser taking the last `sharp` of each. */
function terrace(h, step, sharp) {
  const k = h / step;
  const i = Math.floor(k);
  return (i + smoothstep(1 - sharp, 1, k - i)) * step;
}

/** The height of one country at (X, Z). n1 broad relief, n2 hills, n3 fine, rg ridges: 0..1 each. */
function relief(code, X, Z, n1, n2, n3, rg) {
  switch (code) {
    case 'A': {
      // Spurs run down from the rim with gullies between them, sharper the higher they stand.
      const dx = X - HEART.u * T;
      const dz = Z - HEART.v * T;
      const d = Math.hypot(dx, dz) / (HEART.r * T);
      const a = Math.atan2(dz, dx);
      const spur = Math.abs(Math.sin(a * 3.5 + 0.6 + d * 2.2 + (n2 - 0.5) * 2.4));
      const body = d < 0.2 ? HEART.rim : HEART.rim * (1 - smoothstep(0.2, 1.06, d)) ** 1.18;
      const up = smoothstep(1, 0.35, d);
      const h = 4.2 + n1 * 2.4 + n2 * 1.6 + body * (0.8 + n2 * 0.26) + (spur * 7 - 3.2) * up * (d < 0.24 ? 0.3 : 1) + rg * 6 * up;
      // Ledges only here and there, and never at one height all the way round.
      return lerp(h, terrace(h + (n1 - 0.5) * 7, 2.6, 0.4 + n3 * 0.3) - (n1 - 0.5) * 7, smoothstep(0.48, 0.62, n2) * smoothstep(12, 20, h));
    }
    case 'B':
      return terrace(2.3 + n1 * 3.4 + n2 * 2.2 + n3 * 0.3, 1.7, 0.6);
    case 'N':
      return terrace(2.8 + n1 ** 1.2 * 7.5 + n2 * 2.8 + n3 * 0.4, 2.0, 0.42 + n3 * 0.3);
    case 'X': {
      // Broken plates: each tilted its own way, with a ledge where one rides over the next.
      const p = plateAt(X, Z);
      return 3.0 + n1 * 3.2 + n2 * 1.2 + p.lift * 2.6 + (p.dx * p.tx + p.dz * p.tz) * 0.1;
    }
    case 'Z':
      return terrace(2.4 + n1 * 3.4 + n2 * 1.8 + n3 * 0.3, 1.5, 0.5);
    case 'T':
      return 2.6 + n1 * 1.6;
    case 'U': {
      // Hollows pressed into the ground and hummocks between them.
      const pit = smoothstep(0.52, 0.78, fbm(X * 0.021, Z * 0.021, 531, 2));
      return 3.0 + n1 * 4.2 + n2 * 2.0 - pit * 2.6 + n3 * 0.5;
    }
    case 'K':
      return 2.8 + n1 * 6 + n2 * 4.5;
    case 'Y':
      return 2.5 + n1 * 2.4 + n2 * 0.8 + n3 * 0.25;
    case 'H':
      return 2.9 + n1 * 5.4 + n2 * 2.4 + n3 * 0.3;
    case 'D': {
      const a = X * 0.72 - Z * 0.69;
      const dune = Math.abs(Math.sin(a * 0.05 + n2 * 4.4)) ** 1.5;
      return 1.5 + dune * (1.2 + n1 * 2.2) + n3 * 0.2;
    }
    case 'C':
      return 1.2 + n1 * 1.5 + n2 * 0.9 + n3 * 0.15;
    default:
      return SEA_FLOOR;
  }
}

/** The crystal country's plates: which one (X, Z) is on, where it lies on it and how the plate is tilted. */
function plateAt(X, Z) {
  const G = 30;
  const gx = Math.floor(X / G);
  const gz = Math.floor(Z / G);
  let best = 1e9;
  let out = null;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const cx = (gx + a + 0.15 + hash2(gx + a, gz + b, 541) * 0.7) * G;
    const cz = (gz + b + 0.15 + hash2(gx + a, gz + b, 542) * 0.7) * G;
    const d = Math.hypot(X - cx, Z - cz);
    if (d >= best) continue;
    best = d;
    out = { dx: X - cx, dz: Z - cz, tx: hash2(gx + a, gz + b, 543) - 0.5, tz: hash2(gx + a, gz + b, 544) - 0.5, lift: hash2(gx + a, gz + b, 545) };
  }
  return out;
}

/** How much of a sea cliff each country's shore is. */
const CLIFFY = { X: 0.9, Z: 0.85, H: 0.8, U: 0.55, N: 0.45, A: 0.6, B: 0.15, Y: 0.2, K: 0.5, T: 0, D: 0, C: 0 };
/** How far out to sea the shallows run, in cells. */
const SHELF = { C: 44, D: 26, T: 24, B: 20, Y: 18, K: 14, U: 14, N: 14, H: 12, X: 12, Z: 12, A: 12 };

/** The country whose look is drawn at (X, Z): drawn by lot against the shares, in patches, so a border is a mottled band. */
function lookOf(mix, X, Z) {
  if (mix.length < 2) return mix[0][0];
  const r = clamp(0.5 + (patch(X, Z, 0.03, 555) - 0.5) * 1.5 + (patch(X, Z, 0.095, 557, 2) - 0.5) * 1.0 + (hash2(X, Z, 551) - 0.5) * 0.3 + (patch(X, Z, 0.29, 553, 1) - 0.5) * 0.3, 0, 0.9999);
  let acc = 0;
  for (const [c, w] of [...mix].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    acc += w;
    if (r < acc) return c;
  }
  return mix[0][0];
}

/** The land before anything is cut into it: the mixed relief, met by the sea. */
function baseAt(X, Z) {
  // Open water, a good way out: the same floor everywhere.
  const far = X < 3 || Z < 3 || X > W_TOTAL - 3 || Z > H_TOTAL - 3 ? -99 : coastAt(X, Z);
  if (far < -76) return { h: SEA_FLOOR, mix: OPEN, share: { S: 1 }, coast: far, beachK: 9, cliffy: 0, n1: 0.5, n2: 0.5, n3: 0.5 };
  const mix = countryMix(X, Z);
  const n1 = fbm(X * 0.0062, Z * 0.0062, 521, 4);
  const n2 = fbm(X * 0.017, Z * 0.017, 523, 3);
  const n3 = fbm(X * 0.06, Z * 0.06, 525, 2);
  const rg = 1 - Math.abs(fbm(X * 0.011, Z * 0.011, 527, 4) * 2 - 1);
  let h = 0;
  let cliffy = 0;
  let shelf = 0;
  const share = {};
  for (const [c, w] of mix) {
    h += relief(c, X, Z, n1, n2, n3, rg) * w;
    cliffy += CLIFFY[c] * w;
    shelf += SHELF[c] * w;
    share[c] = w;
  }
  const coast = far;
  let beachK = 9;
  if (coast < 0) {
    const out = -coast;
    h = out < shelf ? lerp(0.1, -0.75, smoothstep(0, shelf, out)) : lerp(-0.75, SEA_FLOOR, smoothstep(shelf, shelf + 22, out));
    // Bars and holes on the shelf, so the shallows are not one even band.
    h += (n3 - 0.5) * 0.5 * smoothstep(2, 10, out);
  } else {
    const rocky = smoothstep(0.38, 0.56, cliffy) * smoothstep(0.36, 0.48, n2);
    const reach = 13 + n2 * 15;
    const cliffH = lerp(-0.4, h, smoothstep(0.3, 4, coast));
    const beachH = lerp(0.42, h, smoothstep(1.5, reach, coast));
    h = lerp(beachH, cliffH, rocky);
    if (rocky <= 0.5 && h <= 2.6 + n3) beachK = coast / (reach * 0.55);
  }
  return { h, mix, share, coast, beachK, cliffy, n1, n2, n3 };
}

/* ------------------------------------------------ what is cut into it ------------------------------------------------ */

/** The Opaline Terraces: how high the white stone would stand at (X, Z), before it is cut into stairs. */
const SPRING = { x: 6.72 * T, z: 1.5 * T };
function springRise(X, Z, coast, n2) {
  const d = Math.hypot(X - SPRING.x, (Z - SPRING.z) * 1.12);
  // Scallops: the lip of each stair hangs in curtains.
  const lobes = (fbm(X * 0.055, Z * 0.055, 561, 2) - 0.5) * 5 + (1 - Math.abs(valueNoise(X * 0.16, Z * 0.16, 563) * 2 - 1)) * 1.5;
  return Math.max(0.6, Math.min(12.4 - d * 0.088 + lobes * 0.62 + (n2 - 0.5) * 3, 0.5 + coast * 0.3 + lobes * 0.24));
}
const STAIR = 0.8;

/** The column a point stands on (six-sided, about three cells across): its middle. */
const COL = 3.3;
function columnOf(X, Z) {
  const q = X / COL;
  const r = Z / (COL * 0.866);
  let best = 1e9;
  let out = null;
  const r0 = Math.round(r);
  for (let j = r0 - 1; j <= r0 + 1; j++) {
    const off = j & 1 ? 0.5 : 0;
    const i = Math.round(q - off);
    const cx = (i + off) * COL;
    const cz = j * COL * 0.866;
    const d = (X - cx) ** 2 + (Z - cz) ** 2;
    if (d < best) {
      best = d;
      out = { x: cx, z: cz, i, j };
    }
  }
  return out;
}
const columns = new Map();
function columnHeight(X, Z) {
  const c = columnOf(X, Z);
  const key = c.i * 4096 + c.j;
  let v = columns.get(key);
  if (v === undefined) {
    const b = baseAt(c.x, c.z);
    const s = hash2(c.i, c.j, 571);
    // Most stand level with their neighbours or half a step off; here and there a cluster has held up above the rest.
    const proud = smoothstep(0.57, 0.66, patch(c.x, c.z, 0.06, 573, 2)) * (2 + hash2(c.i, c.j, 575) * 3.4);
    const shore = clamp(b.coast / 10, 0, 1);
    v = { h: b.coast < -9 ? null : Math.round((lerp(Math.max(b.h, -0.6), b.h, shore) + proud * shore) * 2) / 2 + (s < 0.5 ? 0 : s < 0.85 ? 0.4 : 0.8), tone: s };
    if (columns.size > 60000) columns.clear();
    columns.set(key, v);
  }
  return v;
}

/** The Jade Pillars: the tower (X, Z) is in, if any: how high it stands over the ground and how near its edge. */
function towerAt(X, Z) {
  const G = 39;
  const gx = Math.floor(X / G);
  const gz = Math.floor(Z / G);
  let best = null;
  const wob = (fbm(X * 0.14, Z * 0.14, 581, 2) - 0.5) * 5;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const i = gx + a;
    const j = gz + b;
    if (hash2(i, j, 583) > 0.66) continue;
    const r = 5.5 + hash2(i, j, 584) ** 1.5 * 7.5;
    const cx = (i + 0.3 + hash2(i, j, 585) * 0.4) * G;
    const cz = (j + 0.3 + hash2(i, j, 586) * 0.4) * G;
    const sx = 0.82 + hash2(i, j, 587) * 0.4;
    const d = Math.hypot((X - cx) * sx, (Z - cz) / sx) + wob;
    if (d > r || (best && best.in > 1 - d / r)) continue;
    best = { in: 1 - d / r, edge: r - d, high: 9 + hash2(i, j, 588) * 15 + r * 0.7, id: i * 997 + j, cx, cz };
  }
  return best;
}

/* ------------------------------------------------ the plan: lakes and rivers ------------------------------------------------ */

let plan = null;

/** How far a lake's shore stands in or out of its ellipse, as a share of its radius. */
function shoreLobes(l, X, Z, ex, ez) {
  const seed = (l.x * 0.013 + l.z * 0.029) % 6.283;
  const a = Math.atan2(ez, ex);
  const k = l.hot ? 0.3 : 1;
  return clamp((0.13 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 3 + seed * 2.3) + 0.06 * Math.sin(a * 5 + seed * 4.1)) * k + (fbm(X * 0.075, Z * 0.075, 591, 2) - 0.5) * 0.34 * k, -0.3, 0.3);
}

/** How far past its plan a settlement's ground stays level, in cells. */
const PAD_HOLD = 3;
/** Is (X, Z) inside a settlement, or within `pad` cells of one? */
const settled = (X, Z, pad = 0) => GID_SETTLEMENTS.some((s) => Math.hypot(X - s.u * T, Z - s.v * T) < s.r + PAD_HOLD + pad);

/** Lakes, rivers, settlements and roads in cells, made once. */
export function gidPlan() {
  if (plan) return plan;
  plan = { lakes: [], rivers: [], falls: [], lava: [], roads: [], bridges: [], pads: [], canyons: [], fords: [] };
  for (const l of GID_LAKES) {
    const lake = { ...l, x: l.u * T, z: l.v * T, rx: l.ru * T, rz: l.rv * T };
    if (lake.level === undefined) {
      // As high as its lower banks: a lake never stands above the ground round it.
      const hs = Array.from({ length: 28 }, (_, k) => {
        const a = (k / 28) * Math.PI * 2;
        return groundAt(lake.x + Math.cos(a) * lake.rx * 1.3, lake.z + Math.sin(a) * lake.rz * 1.3, false).h;
      }).sort((a, b) => a - b);
      lake.level = Math.max(0.6, hs[5] - 0.25);
    }
    plan.lakes.push(lake);
  }
  const lakeById = (id) => plan.lakes.find((l) => l.id === id) || null;
  GID_RIVERS.forEach((r, i) => {
    const line = wander(makeLine(r.pts, 3, 1), 2.2 + r.w[1] * 0.7, 2.1 + i * 1.73);
    const river = runRiver(r, line, groundAt, { from: lakeById(r.from), to: lakeById(r.to), seaLevel: GID_SEA_LEVEL });
    river.fords = fordsOf(river);
    plan.fords.push(...river.fords);
    plan.rivers.push(river);
    plan.falls.push(...river.falls);
  });
  // Each settlement lies as high as the middle of the ground it takes up.
  const pads = GID_SETTLEMENTS.map((town) => {
    const x = town.u * T;
    const z = town.v * T;
    const hs = [];
    for (let k = 0; k < 24; k++) for (const f of [0.25, 0.55, 0.85]) {
      const a = (k / 24) * Math.PI * 2;
      const g = groundAt(x + Math.cos(a) * town.r * f, z + Math.sin(a) * town.r * f);
      if (!g.lake) hs.push(g.h);
    }
    hs.sort((a, b) => a - b);
    return { town, id: town.id, name: town.name, x, z, r: town.r + PAD_HOLD, level: Math.max(1.6, hs[hs.length >> 1]) };
  });
  plan.pads = pads;
  plan.roads = gidRoadLines().map((r) => ({ ...r }));
  layRoads(plan, {
    ground: (x, z) => groundAt(x, z).h,
    held: (x, z) => padAt(x, z)?.level ?? null,
  });
  return plan;
}

/** The settlement whose level ground (X, Z) is on. */
const padAt = (X, Z) => plan.pads.find((p) => Math.hypot(X - p.x, Z - p.z) < p.r) || null;

/** Where a hunter can wade a river: a shoal every hundred cells or so, where it runs level, clear of its falls. */
function fordsOf(river) {
  const out = [];
  const { line, level } = river;
  const n = line.pts.length;
  let last = -60;
  for (let i = 22; i < n - 16; i++) {
    if (line.s[i] - last < 92 || river.inLake[i] || level[i] < 0.34) continue;
    if (river.falls.some((f) => Math.abs(f.s - line.s[i]) < 18)) continue;
    const a = Math.max(0, i - 9);
    const b = Math.min(n - 1, i + 9);
    if (level[a] - level[b] > 0.7 || river.inLake[a] || river.inLake[b]) continue;
    last = line.s[i];
    out.push({ river: river.id, s: line.s[i], x: line.pts[i][0], z: line.pts[i][1], dx: (line.pts[b][0] - line.pts[a][0]) / 18, dz: (line.pts[b][1] - line.pts[a][1]) / 18, level: level[i], half: river.width[i] });
  }
  return out;
}

/** 1 in the middle of a ford, 0 away from one. */
const fordAt = (river, s) => {
  let k = 0;
  for (const f of river.fords || []) k = Math.max(k, smoothstep(9, 4, Math.abs(s - f.s)));
  return k;
};

/**
 * The ground at (X, Z) before its rivers. `lakes: false` leaves the lakes out (used while they are found their level).
 * `style` says what was cut there: 'stair', 'pool', 'column' or 'tower'.
 */
export function groundAt(X, Z, lakes = true) {
  const g = baseAt(X, Z);
  const { share, coast } = g;
  g.code = lookOf(g.mix, X, Z);
  g.style = null;
  g.lake = null;
  // The stairs of pools.
  const T_ = share.T || 0;
  if (T_ > 0.12 && coast > -4) {
    const rise = springRise(X, Z, coast, g.n2);
    const f = lerp(g.h, rise, smoothstep(0.12, 0.6, T_)) / STAIR;
    const i = Math.floor(f);
    const t = f - i;
    if (T_ > 0.42) {
      g.h = Math.max(i * STAIR + 0.35, coast > 2 ? 0.45 : -0.2);
      g.style = 'stair';
      g.tread = t;
      g.step = i;
      // A pool lies behind the lip of a stair wherever the stone has held one.
      const holds = valueNoise(X * 0.07, Z * 0.07, 565);
      if (t > 0.13 && t < 0.72 && holds > 0.43 && coast > 7 && i > 0) {
        g.pool = g.h + 0.06;
        g.h -= 0.28 * Math.min(1, Math.min(t - 0.13, 0.72 - t) * 7, (holds - 0.43) * 14) + 0.1;
        g.style = 'pool';
      } else if (t < 0.13) g.h += 0.19;
    } else g.h = f * STAIR;
  }
  // The columns.
  const K = share.K || 0;
  if (K > 0.5) {
    const c = columnHeight(X, Z);
    if (c.h !== null) {
      g.h = c.h;
      g.style = 'column';
      g.tone = c.tone;
    }
  }
  // The towers.
  const J = share.Z || 0;
  if (J > 0.45 && coast > 5) {
    const t = towerAt(X, Z);
    if (t && !cleared(t.cx, t.cz, 10) && !settled(t.cx, t.cz, 13)) {
      const up = smoothstep(0.45, 0.75, J) * t.high;
      g.h += up * smoothstep(0, 2.6, t.edge) + Math.sin(Math.min(1, t.in) * 1.57) * 2.4;
      g.style = 'tower';
      g.edge = t.edge;
    }
  }
  if (!lakes || !plan) return g;
  for (const l of plan.lakes) {
    const ex = (X - l.x) / l.rx;
    const ez = (Z - l.z) / l.rz;
    if (Math.abs(ex) > 2 || Math.abs(ez) > 2) continue;
    const e = Math.hypot(ex, ez) + shoreLobes(l, X, Z, ex, ez);
    if (e < (g.shoreE ?? 1.9)) g.shoreE = e;
    if (e < 1) {
      let bed = l.level - 0.3 - l.depth * smoothstep(1, 0.4, e);
      if (l.isle) {
        // An island in the middle, and a shoal to it from the south-east shore.
        const d = Math.hypot(X - l.x, Z - l.z) / (l.isle * T);
        bed = Math.max(bed, lerp(l.level + 1.5, bed, smoothstep(0.75, 1.45, d)));
        const off = Math.abs((X - l.x) * 0.6 - (Z - l.z) * 0.8);
        if (X > l.x && off < 5) bed = Math.max(bed, l.level - 0.5 - smoothstep(2, 5, off) * l.depth);
      }
      g.h = bed;
      g.lake = l;
      g.style = null;
      g.pool = undefined;
    } else if (e < 1.5) {
      const t = smoothstep(1, 1.5, e);
      // Under the mountain's rim the shore rises at once.
      g.h = lerp(l.level + 0.3, Math.max(g.h, l.level + 0.3), t);
      if (e < 1.3) {
        g.style = null;
        g.pool = undefined;
      }
      g.shore = l;
    }
  }
  // The settlements, eased out into the land round them.
  for (const p of plan.pads) {
    const d = Math.hypot(X - p.x, Z - p.z);
    if (d >= p.r + PAD_EDGE || g.lake) continue;
    const t = smoothstep(p.r, p.r + PAD_EDGE, d);
    g.h = lerp(p.level, g.h, t);
    if (t < 0.9) {
      g.style = null;
      g.pool = undefined;
    }
    g.pad = p;
    g.padD = d - p.r;
    if (d < p.r) g.shore = null;
  }
  return g;
}

/** Is (X, Z) inside ground a landmark or the landing keeps clear? (`settled` asks the same of the towns.) */
export function cleared(X, Z, pad = 0) {
  for (const m of GID_LANDMARKS) if (Math.hypot(X - m.u * T, Z - m.v * T) < m.r + pad) return true;
  return Math.hypot(X - GID_LANDING.u * T, Z - GID_LANDING.v * T) < GID_LANDING.r + pad;
}

/** Everything about one cell: height, water, how near a river and a road. `fx` holds the nearest river and road there, if one is near. */
function composeCell(g, fx, out) {
  let h = g.h;
  out.wet = 0;
  out.riverWater = null;
  out.riverLevel = null;
  out.nearRiver = 99;
  out.nearRoad = 99;
  out.road = 0;
  let bridge = false;
  if (fx.road) {
    const { r, d, s } = fx.road;
    const p = profileAt(r.line, r.prof, s);
    out.nearRoad = d - r.half;
    if (d < r.half) {
      h = p;
      out.road = 1;
    } else if (d < r.half + 9) {
      h = lerp(p, h, smoothstep(r.half, r.half + 9, d));
      out.road = d < r.half + 1.2 ? 0.5 : 0;
    }
    out.stone = r.stone;
    if (d < r.half + 1) for (const b of plan.bridges) if (b.road === r.id && Math.abs(s - b.s) < b.span / 2 + 0.5) bridge = true;
  }
  out.bridge = bridge;
  if (fx.river) {
    const { r, d, s } = fx.river;
    const L = profileAt(r.line, r.level, s);
    const ford = fordAt(r, s);
    const w = profileAt(r.line, r.width, s) * (1 + ford * 0.5);
    const bank = 5 + w * 1.5;
    out.nearRiver = d - w;
    out.riverLevel = L;
    out.ford = ford;
    if (d < w) {
      const deep = Math.min(0.7 + Math.min(1.5, w * 0.26), w < 3.1 ? 0.62 : 9);
      const bed = L - 0.18 - lerp(deep, 0.3, ford) * (1 - (d / w) ** 2);
      // Its bed runs out with it into the lake or the sea, and levels off there.
      h = g.coast < 2 || g.lake ? lerp(Math.min(bed, h), h, smoothstep(1, -12, g.coast)) : bed;
      out.riverWater = L;
      if (d < w * 0.8 && ford < 0.5 && deep > 0.7) out.wet = 1;
    } else if (d < w + bank && !g.lake) {
      const t = smoothstep(w, w + bank, d);
      const edge = L + 0.28;
      // A road comes to its bridge at its own height, on a ramp; under the deck the bank is cut as it is elsewhere.
      if (out.road && !bridge) h = Math.max(h, edge);
      else if (h > edge) h = lerp(edge, h, t);
      else if (d < w + 2.5 && g.coast > 6 && L > GID_SEA_LEVEL + 0.05) h = edge;
    }
  }
  if (g.lake) out.wet = g.h < g.lake.level - 0.9 ? 1 : 0;
  out.h = h;
  return out;
}

/** The nearest river and the nearest road to a point. */
function featuresAt(X, Z) {
  let best = null;
  for (const r of plan.rivers) {
    const n = nearestOn(r.line, X, Z, 30);
    if (n && (!best || n.d < best.d)) best = { r, d: n.d, s: n.s };
  }
  let road = null;
  for (const r of plan.roads) {
    const n = nearestOn(r.line, X, Z, r.half + 10);
    if (n && (!road || n.d < road.d)) road = { r, d: n.d, s: n.s };
  }
  return { river: best, road };
}

/** The ground's final height at one point, rivers and roads included. */
export function gidHeightAt(X, Z) {
  gidPlan();
  return composeCell(groundAt(X, Z), featuresAt(X, Z), {}).h;
}

/** The water at one point, for placing a fishing spot later: as casWaterAt (casindoraTerrain.js). Null on dry land. */
export function gidWaterAt(X, Z) {
  gidPlan();
  const g = groundAt(X, Z);
  const c = composeCell(g, featuresAt(X, Z), {});
  if (g.lake && c.h < g.lake.level - 0.1) return { y: g.lake.level, ground: c.h, kind: 'lake' };
  if (c.riverWater != null && c.h < c.riverWater - 0.1) return { y: c.riverWater, ground: c.h, kind: 'river' };
  if (c.h < GID_SEA_LEVEL - 0.1) return { y: GID_SEA_LEVEL, ground: c.h, kind: 'sea' };
  return null;
}

/* ------------------------------------------------ surfaces ------------------------------------------------ */

/**
 * What one country's ground looks like at a cell: [tile, r, g, b, how wooded]. `s` holds what the look hangs on: fine noise
 * `f`, a scatter `d` that breaks up every edge, `lush` the slow drift of colour (-0.5 dry to 0.5 deep), `steep`, `h`.
 */
const LOOK = {
  A: (s) => {
    const snow = 29 + (patch(s.X, s.Z, 0.03, 635) - 0.5) * 26 + (s.d - 0.5) * 3;
    if (s.h > snow && !(s.steep && s.d > 0.5)) return [TILE.SNOW, 0.97 - s.lush * 0.05, 0.98, 1.03, 0];
    if (s.steep) return s.past(s.f, 0.5) ? [TILE.STONE, 0.98, 0.98, 1.04, 0] : [TILE.DARK_STONE, 1.5, 1.5, 1.6, 0];
    if (s.h > 17 + (s.d - 0.5) * 5 + s.n3 * 4) return s.past(s.f, 0.56, 0.08) ? [TILE.GRAVEL, 1.1, 1.16, 1.3, 0] : s.past(s.f, 0.4, 0.06) ? [TILE.STONE, 1, 1, 1.05, 0] : [TILE.FROST_GRASS, 0.6, 0.66, 0.5, 0];
    // High pasture, blue-green, with the rock showing through.
    if (s.past(s.f, 0.72, 0.07)) return [TILE.MOSS_STONE, 1, 1.02, 0.96, 0.1];
    return [s.past(s.f, 0.55, 0.06) ? TILE.FLOWER_GRASS : TILE.GRASS, 1.16 - s.lush * 0.2, 0.86 + s.lush * 0.06, 1.3 - s.lush * 0.16, s.h < 15 ? smoothstep(0.5, 0.72, s.wood) : 0];
  },
  B: (s) => {
    const shed = patch(s.X, s.Z, 0.045, 601, 3) + (s.d - 0.5) * 0.22;
    const wood = smoothstep(0.42, 0.62, s.wood);
    if (s.steep) return [TILE.MOSS_STONE, 1.12, 1.0, 1.02, wood];
    // Fallen petals lie in sheets under the trees and thin out into fresh grass.
    if (shed > 0.62 - wood * 0.17) return [TILE.SAND, 1.04 + s.lush * 0.08, 0.6 - s.lush * 0.04, 1.34, wood];
    if (shed > 0.55 - wood * 0.17) return [TILE.FLOWER_GRASS, 1.9, 0.86, 2, wood];
    return [s.past(s.f, 0.5) ? TILE.FLOWER_GRASS : TILE.GRASS, 1.18 - s.lush * 0.2, 1.08 + s.lush * 0.05, 1.08, wood];
  },
  N: (s) => {
    const wood = clamp(smoothstep(0.34, 0.56, s.wood) + 0.08, 0, 1);
    if (s.steep) return s.past(s.f, 0.5) ? [TILE.MOSS_STONE, 1.16, 0.94, 0.72, wood] : [TILE.STONE, 1.05, 0.96, 0.88, wood];
    // Leaves deep on the ground, red in one place and gold in the next.
    const fall = patch(s.X, s.Z, 0.032, 603, 3) + (s.d - 0.5) * 0.14;
    if (s.f + (s.d - 0.5) * 0.3 + wood * 0.2 > 0.56) return fall > 0.52 ? [TILE.DIRT, 1.98, 1.06, 0.5, wood] : fall > 0.42 ? [TILE.PATH, 1.32, 0.86, 0.3, wood] : [TILE.PATH, 1.2, 1.18, 0.42, wood];
    return [s.past(s.f, 0.44) ? TILE.FLOWER_GRASS : TILE.GRASS, 1.96, 0.72 + s.lush * 0.06, 0.66, wood];
  },
  X: (s) => {
    const wood = smoothstep(0.58, 0.76, s.wood) * 0.6;
    const vein = Math.abs(fbm(s.X * 0.035, s.Z * 0.035, 605, 3) - 0.5);
    if (s.steep) return [TILE.STONE, 1.22, 0.98, 1.9, 0];
    if (vein < 0.018 + s.d * 0.014) return [TILE.ICE, 1.0, 0.72, 1.06, 0];
    if (s.past(s.f, 0.66, 0.07)) return [TILE.GRAVEL, 1.7, 1.5, 2, wood];
    if (s.past(s.f, 0.42, 0.09)) return [TILE.SNOW, 0.62 + s.lush * 0.08, 0.5 + s.lush * 0.02, 0.8, wood];
    return [TILE.FROST_GRASS, 0.92 + s.lush * 0.1, 0.56, 1.44, wood];
  },
  Z: (s) => {
    const wood = clamp(smoothstep(0.34, 0.54, s.wood) + 0.1, 0, 1);
    if (s.style === 'tower') {
      if (s.edge < 3.4 && s.steep) return s.past(s.f, 0.62, 0.1) ? [TILE.MOSS_STONE, 0.9, 1.3, 1.02, 0] : [TILE.STONE, 1.06, 1.1, 1.02, 0];
      return [TILE.GRASS, 0.72, 0.9, 1.5, 1];
    }
    if (s.steep) return [TILE.MOSS_STONE, 0.86, 1.28, 1.04, wood];
    if (s.past(s.f, 0.68, 0.07)) return [TILE.MOSS_STONE, 0.66, 1.06, 0.98, wood];
    return [s.past(s.f, 0.56) ? TILE.FLOWER_GRASS : TILE.GRASS, 0.5 - s.lush * 0.14, 0.84 + s.lush * 0.1, 2, wood];
  },
  T: (s) => {
    const d = Math.hypot(s.X - SPRING.x, s.Z - SPRING.z);
    // Round the great spring the stone is stained in rings by what lives in the hot water.
    const ring = d + (fbm(s.X * 0.07, s.Z * 0.07, 607, 2) - 0.5) * 13;
    if (ring < 27) return [TILE.SAND, 1.16, 1.12, 0.62, 0];
    if (ring < 36 + s.d * 4) return [TILE.SAND, 1.14, 0.72, 0.34, 0];
    if (ring < 45 + s.d * 6) return [TILE.SAND, 1.0, 0.44, 0.3, 0];
    // Runnels of the same colours go down the stairs from it.
    const run = Math.abs(Math.sin(Math.atan2(s.Z - SPRING.z, s.X - SPRING.x) * 7 + (fbm(s.X * 0.03, s.Z * 0.03, 609, 2) - 0.5) * 7));
    if (run < 0.09 + s.d * 0.08 && d < 105) return [TILE.SAND, 1.14, 0.84, 0.56, 0];
    if (s.style === 'pool') return [TILE.SAND, 0.96, 1.2, 2, 0];
    if (s.past(s.f, 0.66, 0.07)) return [TILE.SNOW, 1.1, 1.0, 0.84, 0];
    return [TILE.SAND, 1.1 - s.lush * 0.06, 1.2 - s.lush * 0.08, 1.98, 0];
  },
  U: (s) => {
    const wood = clamp(smoothstep(0.3, 0.52, s.wood) + 0.1, 0, 1);
    const glow = patch(s.X, s.Z, 0.05, 611, 3) + (s.d - 0.5) * 0.14;
    if (s.steep) return [TILE.DARK_STONE, 1.5, 1.1, 2, wood];
    if (glow > 0.66) return [TILE.MOSS_STONE, 0.5, 1.5, 1.7, wood];
    if (s.past(s.f, 0.52, 0.09)) return [TILE.MOSS_STONE, 0.86 + s.lush * 0.1, 0.5, 1.42, wood];
    return [TILE.DIRT, 0.66, 0.68, 1.9, wood];
  },
  K: (s) => {
    const t = s.tone ?? s.d;
    if (s.h < 1.3 + s.d * 0.6) return [TILE.BASALT, 1.2, 1.34, 1.3, 0];
    // Turf has taken the tops of the higher columns, in patches.
    const turf = patch(s.X, s.Z, 0.03, 613, 3) + (t - 0.5) * 0.24;
    if (turf > 0.56 && s.h > 3) return [TILE.GRASS, 0.72 - s.lush * 0.14, 0.62 + s.lush * 0.06, 1.3, 0];
    if (turf > 0.49 && s.h > 2.2) return [TILE.MOSS_STONE, 0.5, 0.62, 0.62, 0];
    return [TILE.BASALT, 1.66 + t * 0.34, 1.68 + t * 0.32, 1.72 + t * 0.28, 0];
  },
  Y: (s) => {
    const wood = smoothstep(0.64, 0.8, s.wood) * 0.5;
    if (s.steep) return [TILE.STONE, 1.5, 1.12, 0.74, 0];
    const dry = patch(s.X, s.Z, 0.026, 615, 3) + (s.d - 0.5) * 0.16;
    if (dry > 0.62) return [TILE.PATH, 1.24, 1.08, 0.72, wood];
    if (dry > 0.47) return [TILE.SAND, 0.74 + s.lush * 0.05, 0.62, 0.42, wood];
    return [TILE.GRASS, 2, 0.92 - s.lush * 0.08, 0.78, wood];
  },
  H: (s) => {
    const wood = smoothstep(0.72, 0.84, s.wood) * 0.3;
    if (s.steep) return [TILE.STONE, 1.06, 1.02, 1.0, 0];
    const bloom = patch(s.X, s.Z, 0.034, 617, 3) + (s.d - 0.5) * 0.18;
    // A carpet of heather, and russet grass where it thins.
    if (bloom > 0.5) return [TILE.SAND, 0.5 + s.lush * 0.05, 0.34, 1.06, wood];
    if (bloom > 0.43) return [TILE.GRASS, 2, 0.46 + s.lush * 0.08, 1.9, wood];
    if (bloom < 0.33 && s.past(s.f, 0.46, 0.1)) return [TILE.DIRT, 0.72, 0.86, 1.1, wood];
    return [TILE.GRASS, 1.34 - s.lush * 0.2, 0.74, 0.96, wood];
  },
  D: (s) => {
    if (s.steep) return [TILE.STONE, 1.66, 1.42, 1.1, 0];
    // A crust of salt and chalk over the sand in places.
    if (s.past(s.f, 0.7, 0.07)) return [TILE.SNOW, 0.98, 0.84, 0.6, 0];
    const k = s.lush * 0.07;
    return [TILE.SAND, 1.05 - k, 1.1 - k, 1.56 - k, 0];
  },
  C: (s) => {
    const wood = smoothstep(0.5, 0.68, s.wood) * smoothstep(1.4, 2.1, s.h);
    if (s.steep) return [TILE.STONE, 1.9, 1.3, 1.16, 0];
    if (s.h > 1.75 + s.n3 * 0.5 && s.past(s.wood, 0.47, 0.06)) return [s.past(s.f, 0.5) ? TILE.FLOWER_GRASS : TILE.GRASS, 1.42 - s.lush * 0.16, 1.0, 1.9, wood];
    if (s.past(s.f, 0.7, 0.07)) return [TILE.SNOW, 1.06, 0.74, 0.6, wood];
    return [TILE.SAND, 1.16 - s.lush * 0.04, 0.9 - s.lush * 0.06, 1.44, wood];
  },
};
/** The beach of each country, where it is not its own ground: [tile, r, g, b]. */
const BEACH = {
  S: [TILE.SAND, 0.8, 0.84, 1.1],
  A: [TILE.SAND, 1.0, 0.98, 0.9], B: [TILE.SAND, 1.08, 0.86, 1.16], N: [TILE.SAND, 0.98, 0.84, 0.66], X: [TILE.SAND, 0.78, 0.74, 1.62], Z: [TILE.SAND, 0.94, 0.98, 0.9],
  T: [TILE.SAND, 1.1, 1.16, 1.8], U: [TILE.ASH, 1.5, 1.24, 2], K: [TILE.ASH, 1.1, 1.12, 1.2], Y: [TILE.SAND, 1.06, 0.92, 0.72], H: [TILE.GRAVEL, 1.34, 1.34, 1.5], D: [TILE.SAND, 1.08, 1.12, 1.6], C: [TILE.SAND, 1.2, 0.96, 1.5],
};
/** Countries whose beaches are too pale for shingle: what lies on them is broken shell. */
const SHELLY = new Set(['B', 'X', 'T', 'Y', 'D', 'C']);
const LOOSE = new Set([TILE.GRASS, TILE.FLOWER_GRASS]);

/** A road takes the colour of the country it crosses: [tile, r, g, b]. */
const ROAD = {
  A: [TILE.GRAVEL, 1.12, 1.15, 1.24], B: [TILE.PATH, 1.1, 0.96, 0.94], N: [TILE.PATH, 1.0, 0.8, 0.62], X: [TILE.GRAVEL, 1.5, 1.3, 1.8], Z: [TILE.PATH, 0.86, 0.9, 0.78], T: [TILE.GRAVEL, 1.66, 1.5, 1.24],
  U: [TILE.PATH, 0.7, 0.6, 0.92], K: [TILE.GRAVEL, 0.84, 0.88, 0.92], Y: [TILE.PATH, 1.26, 1.0, 0.72], D: [TILE.PATH, 1.34, 1.2, 1.02], H: [TILE.GRAVEL, 0.94, 0.9, 0.92], C: [TILE.PATH, 1.3, 1.14, 1.0],
};
/** What a settlement's streets are laid with, by its `pave`: two kinds of stone, and how many cells of the second. */
const PAVE = {
  flag: [TILE.FLAGSTONE, TILE.COBBLE, 0.16], cobble: [TILE.COBBLE, TILE.FLAGSTONE, 0.12], sand: [TILE.PATH, TILE.COBBLE, 0.06],
  path: [TILE.PATH, TILE.GRAVEL, 0.05], dirt: [TILE.DIRT, TILE.GRAVEL, 0.08], ash: [TILE.ASH, TILE.GRAVEL, 0.1],
};
/** And the colour of that stone, by the settlement's style. */
const PAVE_TINT = {
  rose: [1.16, 1.02, 1.0], port: [1.04, 1.02, 1.0], sun: [1.3, 1.02, 0.72], heart: [0.98, 1.03, 1.12], maple: [1.0, 0.82, 0.64], jade: [0.92, 1.06, 0.96], opal: [1.26, 1.2, 1.1],
  cap: [0.74, 0.66, 1.0], forge: [0.78, 0.76, 0.8], coral: [1.34, 1.16, 1.02], moor: [0.96, 0.94, 0.98], prism: [1.06, 0.96, 1.3], bone: [1.3, 1.18, 1.0],
};

/** What the ground at a cell is drawn as: { tile, r, g, b (tint), forest, zone }. */
function surface(g, c, slope, X, Z) {
  const h = c.h;
  const f = patch(X, Z, 0.11, 621, 2);
  const d = hash2(X, Z, 623) * 0.55 + fbm(X * 0.55, Z * 0.55, 625, 1) * 0.45;
  const past = (v, at, band = 0.05) => v + (d - 0.5) * 2 * band > at;
  const s = {
    X, Z, h, f, d, past, n3: g.n3, steep: slope > (g.style === 'column' || g.style === 'stair' || g.style === 'pool' ? 9 : 1.2), lush: (g.n2 - 0.5) * 0.8 + (g.n1 - 0.5) * 0.5,
    wood: patch(X, Z, 0.019, 627, 3), style: g.style, edge: g.edge, tone: g.tone,
  };
  if (g.code === 'S') {
    const [tile, r, gr, b] = BEACH.S;
    return { tile, r, g: gr, b, forest: 0, zone: ZONE.WATER };
  }
  let [tile, r, gr, b, forest] = LOOK[g.code](s);
  // Where the same kind of ground lies on both sides of a border its colour runs from one country's into the other's.
  for (const [code, w] of g.mix) {
    if (code === g.code || w < 0.06) continue;
    const o = LOOK[code](s);
    forest = lerp(forest, o[4], w * 0.7);
    if (o[0] !== tile && !(LOOSE.has(o[0]) && LOOSE.has(tile))) continue;
    const k = w * 0.85;
    r = lerp(r, o[1], k);
    gr = lerp(gr, o[2], k);
    b = lerp(b, o[3], k);
  }
  let zone = forest > 0.6 ? ZONE.FOREST : ZONE.FIELD;
  // Cut square: the columns stand as sheer faces in a land that rolls. (The stairs of the springs are stone that grew: round.)
  if (g.style === 'column') zone = ZONE.MINE;
  const beach = g.coast >= 0 && g.style !== 'column' && g.style !== 'stair' && g.style !== 'pool' && (g.beachK + (d - 0.5) * 0.5 < 1 || h < 0.9);
  if (beach) {
    [tile, r, gr, b] = BEACH[g.code];
    const damp = smoothstep(1.0, 0.45, h);
    r *= 1 - damp * 0.14;
    gr *= 1 - damp * 0.12;
    b *= 1 - damp * 0.08;
    if (h > 0.7 && SHELLY.has(g.code)) {
      if (past(f, 0.68)) [tile, r, gr, b] = [TILE.SNOW, r * 0.98, gr * 0.76, b * 0.36];
    } else if (h > 0.7 && past(f, 0.74)) {
      tile = TILE.GRAVEL;
      r = Math.min(2, r * 1.5);
      gr = Math.min(2, gr * 1.55);
      b = Math.min(2, b * 1.4);
    }
    forest = 0;
  }
  if ((g.coast < 0 && h < WATER_SURFACE) || h < WATER_SURFACE) {
    if (g.style !== 'column') {
      // The floor takes the same colour everywhere as it goes down out of sight.
      const deep = smoothstep(26, 70, -g.coast);
      const [t2, r2, g2, b2] = BEACH[g.code];
      if (deep > 0.15 + d * 0.5) [tile, r, gr, b] = BEACH.S;
      else [tile, r, gr, b] = [t2, r2, g2, b2];
    }
    zone = ZONE.WATER;
    forest = 0;
  }
  if (g.lake && h < g.lake.level) {
    [tile, r, gr, b] = g.lake.hot ? [TILE.SAND, 0.8, 1.2, 2] : BEACH[g.code];
    zone = ZONE.LAKE;
    forest = 0;
  } else if (g.shore && h > 20) {
    // The mountain's lake lies in bare rock and old snow.
    if (!past(g.shoreE ?? 1.3, 1.25, 0.14)) [tile, r, gr, b] = past(f, 0.5, 0.08) ? [TILE.GRAVEL, 1.2, 1.26, 1.42] : [TILE.STONE, 0.98, 1, 1.06];
  } else if (g.shore && g.code !== 'T') {
    const e = g.shoreE ?? 1.3;
    if (!past(e, 1.2, 0.16) && h < g.shore.level + 1.5 + d * 0.5) [tile, r, gr, b] = BEACH[g.code];
    forest *= smoothstep(1.1, 1.45, e);
  }
  if (g.pool !== undefined && g.pool > h) zone = ZONE.LAKE;
  // River banks: shingle and sand in a strip that breaks up into the grass.
  // High on the mountain there is no sand: bare wet stone instead.
  const bank = g.code === 'A' && h + (d - 0.5) * 6 > 13 ? [TILE.STONE, 0.94, 0.97, 1.05] : BEACH[g.code];
  if (c.riverWater !== null) {
    [tile, r, gr, b] = past(f, 0.5, 0.08) || c.ford > 0.3 ? [TILE.GRAVEL, 1.1, 1.14, 1.2] : bank;
    zone = ZONE.LAKE;
    forest = 0;
  } else if (c.nearRiver < 3.8 && !g.lake && h >= WATER_SURFACE && g.style !== 'column' && g.style !== 'stair') {
    if (!past(c.nearRiver, 1.7, 1.5) && h < (c.riverLevel ?? 99) + 1.5 + d * 0.7) {
      if (d > 0.66) [tile, r, gr, b] = [TILE.GRAVEL, 1.06, 1.08, 1.12];
      else [tile, r, gr, b] = bank;
      forest = 0;
    }
  }
  // Turf is deeper and greener beside fresh water, but for the countries whose grass has no green in it.
  if (LOOSE.has(tile) && (c.nearRiver < 12 || g.shoreE < 1.7)) {
    const k = Math.max(smoothstep(12, 2, c.nearRiver), g.shoreE ? smoothstep(1.7, 1.15, g.shoreE) : 0);
    r *= 1 - 0.16 * k;
    gr *= 1 + 0.06 * k;
  }
  // Roads: worn into the ground, their edges frayed, the odd tuft holding on inside. The great ones are laid in stone.
  const nearRoad = c.nearRoad;
  const dry = c.riverWater === null && !g.lake && h >= WATER_SURFACE;
  const lay = () => {
    [tile, r, gr, b] = c.stone ? [d > 0.62 ? TILE.FLAGSTONE : TILE.COBBLE, 1.08, 1.02, 0.96] : ROAD[g.code];
    const v = 0.95 + g.n3 * 0.1;
    r *= v;
    gr *= v;
    b *= v;
  };
  const inTown = g.pad && g.padD < -PAD_HOLD + 1;
  let paved = false;
  if (!inTown && dry) {
    if (c.road === 1) {
      if (c.stone || nearRoad < -0.9 || d < 0.72) lay();
      paved = true;
    } else if (nearRoad < 2.4 && !past(0.1 + nearRoad * 0.26, 0.55, 0.9)) lay();
  }
  if (nearRoad < 7) forest *= smoothstep(2.5, 7, nearRoad);
  if (g.pad && g.padD < PAD_EDGE && dry) {
    forest *= smoothstep(1, PAD_EDGE, g.padD);
    const { town } = g.pad;
    const street = paveAt(townPlan(town.id), X + 0.5, Z + 0.5);
    const kind = PAVE[town.pave];
    const firm = town.pave === 'flag' || town.pave === 'cobble';
    const tint = PAVE_TINT[town.style];
    if (street < 0 && (firm || street < -0.8 || d < 0.74)) {
      tile = d > 1 - kind[2] * 1.6 ? kind[1] : kind[0];
      const v = 0.95 + g.n3 * 0.1;
      [r, gr, b] = tint.map((t) => t * v);
      paved = true;
    } else if (street < 3.2 && !past(0.14 + street * 0.2, 0.55, firm ? 0.5 : 0.9)) {
      // Trodden ground beside the paving.
      const [t2, r2, g2, b2] = ROAD[g.code];
      [tile, r, gr, b] = firm ? [TILE.PATH, tint[0] * 0.94, tint[1] * 0.92, tint[2] * 0.86] : [t2, r2, g2, b2];
      paved = street < 0;
    }
    if (g.padD < 0) zone = town.kind === 'hostile' ? ZONE.FIELD : ZONE.TOWN;
  }
  // A grain from cell to cell, patches a few strides across, and the wind's ripples on open sand.
  const mot = fbm(X * 0.19, Z * 0.19, 629, 2) - 0.5;
  const grain = hash2(X, Z, 631) - 0.5;
  const ripple = tile === TILE.SAND && h > 1.1 && (g.code === 'D' || g.code === 'C') ? Math.sin(X * 0.83 + Z * 0.47 + fbm(X * 0.05, Z * 0.05, 633, 2) * 9) * 0.024 : 0;
  const k = 1 + mot * (tile === TILE.SAND || tile === TILE.SNOW ? 0.07 : 0.16) + grain * 0.03 + ripple;
  return { tile, r: r * (1 + (k - 1) * 1.15), g: gr * k, b: b * (1 + (k - 1) * 0.8), forest: clamp(forest, 0, 1), zone, paved };
}

/* ------------------------------------------------ tiles ------------------------------------------------ */

export function generateGidTile(cx, cz) {
  const it = genGidTile(cx, cz);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

/** One tile's land data in the shape casindoraTerrain.js genCasTile gives, a few rows at a time. */
export function* genGidTile(cx, cz, rowsPerSlice = 24) {
  gidPlan();
  const X0 = cx * T;
  const Z0 = cz * T;
  const M = 4;
  const w = T + M * 2;
  const n = w * w;
  const near = rasterLines(plan.rivers, (r) => Math.max(r.width[0], r.width[r.width.length - 1]) * 3.9 + 8, X0 - M, Z0 - M, w, w);
  const nearR = rasterLines(plan.roads, (r) => r.half + 10, X0 - M, Z0 - M, w, w);
  const Hm = new Float32Array(n);
  const cells = new Array(n);
  for (let z = 0; z < w; z++) {
    for (let x = 0; x < w; x++) {
      const j = z * w + x;
      const g = groundAt(X0 - M + x + 0.5, Z0 - M + z + 0.5);
      const fx = near.k[j] < 0 && nearR.k[j] < 0 ? NONE : {
        river: near.k[j] >= 0 ? { r: plan.rivers[near.k[j]], d: near.d[j], s: near.s[j] } : null,
        road: nearR.k[j] >= 0 ? { r: plan.roads[nearR.k[j]], d: nearR.d[j], s: nearR.s[j] } : null,
      };
      const c = composeCell(g, fx, {});
      Hm[j] = c.h;
      cells[j] = { g, c };
    }
    if (z % rowsPerSlice === rowsPerSlice - 1) yield z;
  }
  const skin = new Array(n);
  for (let z = 1; z < w - 1; z++) {
    for (let x = 1; x < w - 1; x++) {
      const j = z * w + x;
      const h = Hm[j];
      const slope = Math.max(Math.abs(h - Hm[j - 1]), Math.abs(h - Hm[j + 1]), Math.abs(h - Hm[j - w]), Math.abs(h - Hm[j + w]));
      const { g, c } = cells[j];
      const s = surface(g, c, slope, X0 + x - M, Z0 + z - M);
      s.slope = slope;
      skin[j] = s;
      if (x > 1 && z > 1 && x < w - 2 && z < w - 2 && !c.wet && h >= WATER_SURFACE) {
        const round = (Hm[j - 2] + Hm[j + 2] + Hm[j - 2 * w] + Hm[j + 2 * w]) / 6 + (Hm[j - 2 * w - 2] + Hm[j - 2 * w + 2] + Hm[j + 2 * w - 2] + Hm[j + 2 * w + 2]) / 12;
        const lit = 1 - clamp((round - h) * 0.055, -0.075, 0.13);
        s.r *= lit;
        s.g *= lit;
        s.b *= lit;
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
    nearRoad: new Float32Array(N).fill(99),
    water: new Float32Array(N).fill(-99),
    kind: new Uint8Array(N),
    /** What is cut into a cell: 1 a stair of the springs, 2 one of their pools, 3 a column, 4 a tower. */
    cut: new Uint8Array(N),
    /** How far inland each cell is, in cells. */
    coast: new Float32Array(N),
    drawn: { top: new Uint8Array(N), tint: new Float32Array(N * 3) },
    /** The map draws this ground in its own colours (world.js paintLandCanvas). */
    inked: true,
  };
  const CUTS = { stair: 1, pool: 2, column: 3, tower: 4 };
  const drawn = {};
  for (let z = 0; z < T; z++) {
    for (let x = 0; x < T; x++) {
      const j = (z + M) * w + (x + M);
      const i = z * T + x;
      const h = Hm[j];
      const { g, c } = cells[j];
      const s = skin[j];
      settle(skin, cells, Hm, w, j, drawn);
      data.drawn.top[i] = drawn.tile;
      data.drawn.tint[i * 3] = drawn.r;
      data.drawn.tint[i * 3 + 1] = drawn.g;
      data.drawn.tint[i * 3 + 2] = drawn.b;
      data.H[i] = h;
      data.slope[i] = s.slope;
      data.zone[i] = s.zone;
      data.top[i] = s.tile;
      data.tint[i * 3] = s.r;
      data.tint[i * 3 + 1] = s.g;
      data.tint[i * 3 + 2] = s.b;
      data.forest[i] = s.forest * (s.slope > 1.3 ? 0 : 1);
      data.wet[i] = c.wet;
      data.biome[i] = GID_CODES.indexOf(g.code);
      data.nearRiver[i] = c.nearRiver;
      data.nearRoad[i] = g.pad && g.padD < 0 ? Math.min(c.nearRoad, paveAt(townPlan(g.pad.id), X0 + x + 0.5, Z0 + z + 0.5)) : c.nearRoad;
      data.pathMask[i] = s.paved ? 1 : 0;
      data.cut[i] = CUTS[g.style] || 0;
      data.coast[i] = g.coast;
      data.climb[i] = s.slope <= 1.0 && !c.wet ? 1 : 0;
      if (g.lake && h < g.lake.level) {
        data.water[i] = g.lake.level;
        data.kind[i] = 2;
      } else if (c.riverWater !== null && c.riverWater > GID_SEA_LEVEL + 0.02) {
        data.water[i] = c.riverWater;
        data.kind[i] = 3;
      } else if (g.pool !== undefined && h < g.pool) {
        data.water[i] = g.pool;
        data.kind[i] = 2;
      } else if (h < WATER_SURFACE) {
        data.water[i] = WATER_SURFACE;
        data.kind[i] = 1;
      }
    }
    if (z % (rowsPerSlice * 2) === rowsPerSlice * 2 - 1) yield z;
  }
  // The two rings of cells just outside, for the mesh's skirts while a neighbour is not built.
  const ring = new Map();
  const at = new Map();
  const rim = { H: [], top: [], tint: [], forest: [] };
  for (let z = -2; z < T + 2; z++) {
    for (let x = -2; x < T + 2; x++) {
      if (x >= 0 && z >= 0 && x < T && z < T) continue;
      const j = (z + M) * w + (x + M);
      settle(skin, cells, Hm, w, j, drawn);
      const k = x + ',' + z;
      ring.set(k, Hm[j]);
      at.set(k, rim.H.length);
      rim.H.push(Hm[j]);
      rim.top.push(drawn.tile);
      rim.tint.push(drawn.r, drawn.g, drawn.b);
      rim.forest.push(skin[j].forest * (skin[j].slope > 1.3 ? 0 : 1));
    }
  }
  data.beyond = (x, z) => {
    const i = at.get(x + ',' + z);
    return i === undefined ? null : { data: rim, i };
  };
  data.ring = ring;
  data.smooth = true;
  return data;
}

/** A coarse height grid for the far view of a tile, as casindoraTerrain.js farGrid. */
export function gidFarGrid(cx, cz, step = 8) {
  gidPlan();
  const n = T / step + 1;
  const H = new Float32Array(n * n);
  const code = [];
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const g = groundAt(cx * T + x * step, cz * T + z * step);
      H[z * n + x] = g.lake ? g.lake.level : g.h;
      code.push(g.lake ? 'w' : g.coast < 0 ? 'S' : g.code);
    }
  }
  return { n, step, H, code };
}
