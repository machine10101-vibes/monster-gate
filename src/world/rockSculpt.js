import { VoxelModel, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { cutRock, hasCutLook } from './rockLooks.js';

/**
 * Faceted rock: the sculpting the ore rocks are made with (crags cut by planes, flat-lit facets, bedding,
 * creases), shared so the plain rocks of the world are carved the same way. The first half is the ore rocks'
 * own kit, used by gatherModels.js; the second builds the scenery rocks from it in a handful of shapes.
 */

const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));

export const NEIGHBORS = [
  [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];

export const rnd = (a, b, seed) => hash3(a, b, 0, seed);
export const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/**
 * A crag: a faceted lump cut by random planes, the way real rock breaks. Each plane is [nx, ny, nz, dist];
 * a point is inside when it is behind every one. `face(x, y, z)` says which plane a point lies nearest, so
 * each facet can be lit as one flat face.
 */
export function cragPlanes(cx, cy, cz, rx, ry, rz, seed, count = 11) {
  const planes = [];
  for (let k = 0; k < count; k++) {
    const a = rnd(k, 1, seed) * Math.PI * 2;
    // Mostly sides and shoulders, a couple of near-flat tops.
    const up = k < 2 ? 0.75 + rnd(k, 2, seed) * 0.25 : -0.15 + rnd(k, 2, seed) * 0.8;
    const h = Math.sqrt(Math.max(0, 1 - up * up));
    const n = [Math.cos(a) * h, up, Math.sin(a) * h];
    const reach = Math.hypot(n[0] * rx, n[1] * ry, n[2] * rz) * (0.72 + rnd(k, 3, seed) * 0.3);
    planes.push([n[0], n[1], n[2], reach]);
  }
  return { cx, cy, cz, planes, round: [rx, ry, rz] };
}

/** How deep (x, y, z) sits inside a crag (negative: outside) and the facet it is nearest. */
export function cragAt(crag, x, y, z) {
  let depth = Infinity, face = 0;
  const px = x + 0.5 - crag.cx, py = y + 0.5 - crag.cy, pz = z + 0.5 - crag.cz;
  for (let k = 0; k < crag.planes.length; k++) {
    const [nx, ny, nz, r] = crag.planes[k];
    const d = r - (px * nx + py * ny + pz * nz);
    if (d < depth) { depth = d; face = k; }
  }
  return [depth, face];
}

export const STONE = { lo: 0x565a62, mid: 0x777c85, hi: 0x9a9fa8, dust: 0x6a6660 };
export const DULL = { lo: 0x4e4c4a, mid: 0x686563, hi: 0x827f7c, dust: 0x5c5a57 };

/** Fills every crag into M with flat-lit facets, bedding lines, cracks along the facet edges and grit. */
export function carveCrags(M, crags, pal, seed) {
  for (let ci = 0; ci < crags.length; ci++) {
    const crag = crags[ci];
    const R = Math.ceil(Math.max(...crag.planes.map((p) => p[3]))) + 1;
    const lo = (c) => Math.max(0, Math.floor(c - R)), hi = (c, n) => Math.min(n, Math.ceil(c + R) + 1);
    for (let z = lo(crag.cz); z < hi(crag.cz, M.sz); z++)
      for (let y = lo(crag.cy); y < hi(crag.cy, M.sy); y++)
        for (let x = lo(crag.cx); x < hi(crag.cx, M.sx); x++) {
          const [depth, face] = cragAt(crag, x, y, z);
          if (depth < 0) continue;
          const [nx, ny, nz] = crag.planes[face];
          // Light from above and one side: every facet takes one tone.
          const lit = 0.5 + ny * 0.34 + nx * 0.12 - nz * 0.1 + (rnd(face, ci, seed + 5) - 0.5) * 0.16;
          let c = lit > 0.62 ? mix(pal.mid, pal.hi, Math.min(1, (lit - 0.62) * 2.6)) : mix(pal.lo, pal.mid, Math.max(0, lit / 0.62));
          // Bedding: faint tilted layers through the whole rock.
          const bed = Math.floor((y + x * 0.22 + z * 0.12 + ci * 3) / 3);
          if (bed % 3 === 0) c = shade(c, 0.9);
          // Grit and the odd pale fleck.
          const g = hash3(x, y, z, seed + 9);
          if (g > 0.965) c = shade(c, 1.22);
          else if (g < 0.05) c = shade(c, 0.78);
          // Weathered foot.
          if (y < 4) c = mix(c, pal.dust, 0.45 - y * 0.08);
          M.set(x, y, z, J(c, x >> 1, y >> 1, z >> 1, seed, 0.05));
        }
  }
}

/** Darkens the creases where two facets or two crags meet, so the rock reads as broken, not moulded. */
export function creaseCrags(M, crags, seed) {
  for (let z = 1; z < M.sz - 1; z++)
    for (let y = 2; y < M.sy - 1; y++)
      for (let x = 1; x < M.sx - 1; x++) {
        if (!M.has(x, y, z)) continue;
        let open = 0;
        for (const [a, b, c] of NEIGHBORS) if (!M.has(x + a, y + b, z + c)) open++;
        if (!open) continue;
        // A surface voxel boxed in on most sides sits in a crease.
        let around = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (M.has(x + dx, y + dy, z + dz)) around++;
        if (around >= 21) M.set(x, y, z, shade(M.get(x, y, z) & 0xffffff, 0.66));
        else if (around <= 11 && hash3(x, y, z, seed + 12) > 0.4) M.set(x, y, z, shade(M.get(x, y, z) & 0xffffff, 1.14));
      }
}

export function surfaceOf(M, minY = 2) {
  const out = [];
  for (let z = 0; z < M.sz; z++)
    for (let y = minY; y < M.sy; y++)
      for (let x = 0; x < M.sx; x++) {
        if (!M.has(x, y, z)) continue;
        if (NEIGHBORS.some(([a, b, c]) => !M.has(x + a, y + b, z + c))) out.push([x, y, z]);
      }
  return out;
}

/** Well-spaced surface points, the same for a given seed. */
export function scatter(surface, count, gap, seed, ok = () => true, used = []) {
  const out = [];
  for (let k = 0; k < count; k++) {
    for (let tries = 0; tries < 40; tries++) {
      const cand = surface[Math.floor(hash3(k, tries, seed, 77) * surface.length)];
      if (!cand || !ok(cand)) continue;
      if (used.some((u) => Math.hypot(u[0] - cand[0], u[1] - cand[1], u[2] - cand[2]) < gap)) continue;
      used.push(cand);
      out.push(cand);
      break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Scenery rocks                                                       */
/* ------------------------------------------------------------------ */

/** A flat bed of rock: a level top and underside dipping with the strata, and broken edges, some undercut. */
function slabPlanes(cx, cy, cz, rx, ry, rz, seed, dip = [0, 0], sides = 7) {
  const top = norm(dip[0], 1, dip[1]);
  const planes = [[top[0], top[1], top[2], ry], [-top[0], -top[1], -top[2], ry]];
  const a0 = rnd(0, 4, seed) * 6.283;
  for (let k = 0; k < sides; k++) {
    const a = a0 + ((k + (rnd(k, 1, seed) - 0.5) * 0.7) / sides) * Math.PI * 2;
    const up = -0.3 + rnd(k, 2, seed) * 0.6;
    const h = Math.sqrt(1 - up * up);
    const n = [Math.cos(a) * h, up, Math.sin(a) * h];
    planes.push([n[0], n[1], n[2], Math.hypot(Math.cos(a) * rx, Math.sin(a) * rz) * (0.76 + rnd(k, 3, seed) * 0.24)]);
  }
  return { cx, cy, cz, planes };
}

/**
 * A splinter of rock standing along `axis` from (bx, 0, bz), `len` high: sides that narrow it by `taper` of its
 * width at the tip, which is cut on the slant.
 */
function shardPlanes(bx, bz, axis, len, width, seed, sides = 5, taper = 0.5) {
  const u = norm(axis[0], axis[1], axis[2]);
  const e1 = norm(u[1], -u[0], 0.001);
  const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
  const planes = [];
  const a0 = rnd(0, 5, seed) * 6.283;
  const side = (a) => [Math.cos(a) * e1[0] + Math.sin(a) * e2[0], Math.cos(a) * e1[1] + Math.sin(a) * e2[1], Math.cos(a) * e1[2] + Math.sin(a) * e2[2]];
  for (let k = 0; k < sides; k++) {
    const s = side(a0 + ((k + (rnd(k, 1, seed) - 0.5) * 0.5) / sides) * Math.PI * 2);
    const t = (width * taper * Math.max(0.3, u[1])) / len;
    const n = norm(s[0] + u[0] * t, s[1] + u[1] * t, s[2] + u[2] * t);
    planes.push([n[0], n[1], n[2], width * (0.78 + rnd(k, 2, seed) * 0.3)]);
  }
  for (let k = 0; k < 2; k++) {
    const s = side(rnd(k, 6, seed) * 6.283);
    const slant = 0.35 + rnd(k, 7, seed) * 0.45;
    const n = norm(u[0] + s[0] * slant, u[1] + s[1] * slant, u[2] + s[2] * slant);
    planes.push([n[0], n[1], n[2], (len / Math.max(0.3, u[1])) * (u[0] * n[0] + u[1] * n[1] + u[2] * n[2]) * (k ? 1.04 : 1)]);
  }
  return { cx: bx, cy: 0, cz: bz, planes };
}

/** A column of cooled lava: six upright sides and a slightly tilted cap `top` above the ground. */
function columnPlanes(cx, cz, top, rad, seed, a0 = 0) {
  const planes = [];
  for (let k = 0; k < 6; k++) {
    const a = a0 + (k / 6) * Math.PI * 2;
    planes.push([Math.cos(a), 0, Math.sin(a), rad * (0.9 + rnd(k, 1, seed) * 0.14)]);
  }
  const t = norm((rnd(0, 2, seed) - 0.5) * 0.5, 1, (rnd(0, 3, seed) - 0.5) * 0.5);
  planes.push([t[0], t[1], t[2], top * t[1]]);
  return { cx, cy: 0, cz, planes };
}

/**
 * The shapes. Each lays crags out in a box u × H × v (half-width, height, half-depth, in voxels) about the
 * origin, standing on y = 0. `s` is the rock's seed; `r(k)` a steady random number for it.
 */
const SHAPES = {
  /** A squat, rounded field boulder: one many-sided mass with a shoulder or two sunk against it. */
  boulder: ({ u, v, H, s, r, lump }) => [
    lump(0, 0.3, 0, 0.97, 0.72, 0.97, 1, 16),
    lump(-0.5 + r(1) * 0.2, 0.14, -0.3 + r(2) * 0.3, 0.46, 0.46, 0.5, 2, 9),
    lump(0.48, 0.1, 0.32 - r(3) * 0.3, 0.42, 0.36, 0.44, 3, 8),
  ],
  /** A boulder frost has split: two halves standing apart across a cleft that opens upward, one slumped. */
  split: ({ u, v, H, s, r, stone }) => {
    const a = r(1) * Math.PI;
    const gap = Math.max(1.3, u * 0.13);
    const off = (r(2) - 0.5) * u * 0.3;
    const main = cragPlanes(0, H * 0.3, 0, u * 0.97, H * 0.74, v * 0.97, s * 7 + 1, 14);
    const A = { ...main, planes: [...main.planes] };
    const B = { cx: Math.cos(a) * u * 0.05, cy: H * 0.2, cz: Math.sin(a) * v * 0.05, planes: [...cragPlanes(0, H * 0.3, 0, u * 0.97, H * 0.7, v * 0.97, s * 7 + 2, 13).planes] };
    // Each half is cut back from the cleft by a plane leaning away from it, so the gap opens toward the top.
    const nA = norm(Math.cos(a), 0.11, Math.sin(a));
    const nB = norm(-Math.cos(a + 0.16), 0.14, -Math.sin(a + 0.16));
    A.planes.push([nA[0], nA[1], nA[2], off - gap / 2 - A.cy * nA[1]]);
    B.planes.push([nB[0], nB[1], nB[2], -off - gap / 2 - B.cy * nB[1]]);
    return [A, B, stone(Math.cos(a + 1.5) * 0.66, Math.sin(a + 1.5) * 0.66, 0.26, 3)];
  },
  /** Flat beds stacked a little askew, each smaller than the one under it: a slab or a low ledge. */
  slab: ({ u, v, H, s, r, stone }) => {
    const dip = [(r(1) - 0.5) * 0.16, (r(2) - 0.5) * 0.16];
    const a = r(3) * 6.283;
    return [
      slabPlanes(0, H * 0.16, 0, u, H * 0.2, v, s * 7 + 1, dip, 8),
      slabPlanes(Math.cos(a) * u * 0.12, H * 0.5, Math.sin(a) * v * 0.12, u * 0.8, H * 0.17, v * 0.78, s * 7 + 2, dip, 7),
      slabPlanes(Math.cos(a) * u * 0.3, H * 0.83, Math.sin(a) * v * 0.3, u * 0.5, H * 0.17, v * 0.52, s * 7 + 3, dip, 6),
      stone(-Math.cos(a) * 0.72, -Math.sin(a) * 0.72, 0.26, 4),
    ];
  },
  /** Two or three stones of different sizes lying together. */
  cluster: ({ u, v, H, s, r, at }) => {
    const a = r(1) * 6.283;
    const p = (k, d) => [Math.cos(a + k * 2.2) * d, Math.sin(a + k * 2.2) * d];
    const [x0, z0] = p(0, 0.3), [x1, z1] = p(1, 0.52), [x2, z2] = p(2, 0.62);
    return [
      at(cragPlanes, x0, 0.3, z0, 0.7, 0.72, 0.7, 1, 14),
      at(cragPlanes, x1, 0.16, z1, 0.46, 0.44, 0.46, 2, 10),
      at(cragPlanes, x2, 0.08, z2, 0.3, 0.28, 0.32, 3, 9),
    ];
  },
  /** A low jagged outcrop: blades of rock breaking out of the ground at a slant, the same way. */
  shard: ({ u, v, H, s, r, at }) => {
    const a = r(1) * 6.283;
    const w = Math.min(u, v);
    const tilt = (t, da) => [(Math.cos(a + da) * t * u) / H, 1, (Math.sin(a + da) * t * v) / H]; // the tip leans t of the footprint
    return [
      shardPlanes(Math.cos(a) * u * -0.2, Math.sin(a) * v * -0.2, tilt(0.45, 0), H, w * 0.5, s * 7 + 1, 5, 0.55),
      shardPlanes(Math.cos(a + 2.3) * u * 0.42, Math.sin(a + 2.3) * v * 0.42, tilt(0.5, 0.3), H * 0.66, w * 0.38, s * 7 + 2, 4, 0.5),
      shardPlanes(Math.cos(a + 4.2) * u * 0.5, Math.sin(a + 4.2) * v * 0.5, tilt(0.5, -0.3), H * 0.44, w * 0.32, s * 7 + 3, 4, 0.45),
      at(cragPlanes, 0, 0.03, 0, 0.64, 0.17, 0.64, 4, 10),
    ];
  },
  /** A low heap of broken stone: one block still whole in a litter of smaller ones. */
  rubble: ({ r, at, stone }) => {
    const out = [at(cragPlanes, (r(1) - 0.5) * 0.3, 0.22, (r(2) - 0.5) * 0.3, 0.5, 0.8, 0.5, 1, 11)];
    const n = 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + r(3) * 6;
      out.push(stone(Math.cos(a) * (0.52 + r(10 + k) * 0.2), Math.sin(a) * (0.52 + r(10 + k) * 0.2), 0.2 + r(20 + k) * 0.17, 2 + k, 8));
    }
    return out;
  },
  /** An outcrop of bedrock: a main mass, shoulders leaning on it and a cap. */
  outcrop: ({ r, at, stone }) => {
    const lean = (r(1) - 0.5) * 0.24;
    return [
      at(cragPlanes, 0, 0.3, 0, 0.7, 0.56, 0.68, 1, 12),
      at(cragPlanes, -0.42 + lean, 0.19, -0.14, 0.44, 0.38, 0.4, 2, 9),
      at(cragPlanes, 0.42, 0.2, 0.14 - lean, 0.4, 0.42, 0.38, 3, 9),
      at(cragPlanes, -0.05, 0.16, 0.5, 0.38, 0.3, 0.32, 4, 9),
      at(cragPlanes, lean, 0.7, -0.05, 0.38, 0.32, 0.36, 5, 10),
      stone(0.62, -0.58, 0.22, 6),
    ];
  },
  /** A tall stone standing at a lean, square-shouldered, with a fallen block and a wedge at its foot. */
  standing: ({ u, v, H, s, r, at, stone }) => {
    const a = r(1) * 6.283;
    const w = Math.min(u, v);
    return [
      shardPlanes(Math.cos(a) * u * -0.16, Math.sin(a) * v * -0.16, [(Math.cos(a) * 0.3 * u) / H, 1, (Math.sin(a) * 0.3 * v) / H], H, w * 0.66, s * 7 + 1, 5, 0.3),
      stone(Math.cos(a + 3.3) * 0.34, Math.sin(a + 3.3) * 0.34, 0.44, 2, 11),
      stone(Math.cos(a + 1.6) * 0.52, Math.sin(a + 1.6) * 0.52, 0.32, 4),
      stone(Math.cos(a + 4.6) * 0.56, Math.sin(a + 4.6) * 0.56, 0.26, 5),
    ];
  },
  /** A stair of thick beds, each jutting past the one below on one side: a ledge with an overhang. */
  ledges: ({ u, v, H, s, r, stone }) => {
    const dip = [(r(1) - 0.5) * 0.2, (r(2) - 0.5) * 0.2];
    const a = r(3) * 6.283;
    const cx = Math.cos(a), cz = Math.sin(a);
    return [
      slabPlanes(0, H * 0.12, 0, u, H * 0.17, v, s * 7 + 1, dip, 8),
      slabPlanes(cx * u * 0.1, H * 0.37, cz * v * 0.1, u * 0.82, H * 0.13, v * 0.8, s * 7 + 2, dip, 8),
      slabPlanes(cx * u * 0.26, H * 0.61, cz * v * 0.26, u * 0.7, H * 0.13, v * 0.66, s * 7 + 3, dip, 7),
      slabPlanes(cx * u * 0.2, H * 0.86, cz * v * 0.2, u * 0.46, H * 0.14, v * 0.48, s * 7 + 4, dip, 6),
      stone(-cx * 0.7, -cz * 0.7, 0.28, 5),
      stone(-cz * 0.76, cx * 0.76, 0.2, 6),
    ];
  },
  /** A stand of tall splinters leaning apart, on a broken footing. */
  spires: ({ u, v, H, s, r, at }) => {
    const a = r(1) * 6.283;
    const w = Math.min(u, v, H * 0.8); // slender however wide the footing
    const tilt = (k, t) => [(Math.cos(a + k * 1.7) * t * u) / H, 1, (Math.sin(a + k * 1.7) * t * v) / H];
    const base = (k, d) => [Math.cos(a + k * 1.7) * u * d, Math.sin(a + k * 1.7) * v * d];
    const out = [at(cragPlanes, 0, 0.04, 0, 0.74, 0.18, 0.74, 9, 11)];
    [[0, 0.08, 0.16, 1, 0.4], [1, 0.42, 0.3, 0.74, 0.33], [2, 0.44, 0.36, 0.54, 0.3], [3, 0.5, 0.4, 0.38, 0.26], [4.4, 0.6, 0.28, 0.46, 0.26]].forEach(([k, d, t, len, wd]) => {
      const [bx, bz] = base(k, d);
      out.push(shardPlanes(bx, bz, tilt(k, t), H * len, w * wd, s * 7 + k, 5, 0.6));
    });
    return out;
  },
  /** A butte: a tower of thick beds standing over its own scree, the hard beds jutting, a small cap on top. */
  butte: ({ u, v, H, s, r, stone }) => {
    const dip = [(r(1) - 0.5) * 0.1, (r(2) - 0.5) * 0.1];
    const out = [];
    const beds = [[0.09, 0.11, 0.8], [0.3, 0.12, 0.7], [0.52, 0.11, 0.74], [0.71, 0.1, 0.6], [0.89, 0.11, 0.42]];
    beds.forEach(([y, t, q], k) => {
      const a = r(10 + k) * 6.283, d = k ? 0.07 : 0;
      out.push(slabPlanes(Math.cos(a) * u * d, H * y, Math.sin(a) * v * d, u * q, H * t, v * q, s * 7 + k, dip, 8));
    });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283 + r(3) * 6;
      out.push(stone(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.14 + r(20 + k) * 0.1, 6 + k));
    }
    return out;
  },
  /** A heap of boulders much of a size: three on the ground and two thrown on top. */
  heap: ({ s, r, at }) => {
    const a = r(1) * 6.283;
    const out = [];
    for (let k = 0; k < 3; k++) out.push(at(cragPlanes, Math.cos(a + k * 2.1) * 0.46, 0.2 + r(10 + k) * 0.08, Math.sin(a + k * 2.1) * 0.46, 0.44 + r(20 + k) * 0.12, 0.46 + r(30 + k) * 0.1, 0.44 + r(40 + k) * 0.12, 1 + k, 13));
    out.push(at(cragPlanes, Math.cos(a + 1) * 0.14, 0.62, Math.sin(a + 1) * 0.14, 0.4, 0.38, 0.4, 5, 12));
    out.push(at(cragPlanes, Math.cos(a + 4) * 0.56, 0.12, Math.sin(a + 4) * 0.56, 0.3, 0.3, 0.3, 6, 10));
    return out;
  },
  /** Basalt columns: six-sided pillars of cooled lava packed side by side, broken off at different heights. */
  columns: ({ u, v, H, s, r }) => {
    const w = Math.min(u, v);
    const rad = w * 0.33;
    const a0 = r(1) * 1.05;
    const out = [columnPlanes(0, 0, H * (0.82 + r(2) * 0.18), rad, s * 7 + 1, a0)];
    for (let k = 0; k < 6; k++) {
      const a = a0 + 0.5236 + (k / 6) * 6.283;
      const top = H * (0.16 + r(10 + k) * 0.66);
      out.push(columnPlanes(Math.cos(a) * rad * 1.74, Math.sin(a) * rad * 1.74, top, rad, s * 7 + 2 + k, a0));
    }
    return out;
  },
};

export const ROCK_SHAPES = Object.keys(SHAPES);

function layout(shape, u, v, H, s) {
  const r = (k) => hash3(k, s, 3, 911);
  const at = (fn, fx, fy, fz, rx, ry, rz, k, n) => fn(fx * u, fy * H, fz * v, rx * u, ry * H, rz * v, s * 7 + k, n);
  // A loose stone as round as it is wide whatever the rock's proportions, a third of it in the ground.
  const w = Math.min(u, v);
  const stone = (fx, fz, rad, k, n = 9) => {
    const q = Math.max(3, Math.min(rad * w, H * 0.45));
    return cragPlanes(fx * u, q * 0.6, fz * v, q, q, q, s * 7 + k, Math.max(n, 11));
  };
  return SHAPES[shape]({ u, v, H, s, r, at, stone, lump: (fx, fy, fz, rx, ry, rz, k, n) => at(cragPlanes, fx, fy, fz, rx, ry, rz, k, n) });
}

/** How far the crags really reach: [half-width, height, half-depth], measured on the voxel grid. */
function extent(crags) {
  let ex = 0, ey = 0, ez = 0;
  for (const crag of crags) {
    const R = Math.ceil(Math.max(...crag.planes.map((p) => Math.abs(p[3])))) + 1;
    for (let z = Math.floor(crag.cz - R); z <= Math.ceil(crag.cz + R); z++)
      for (let y = 0; y <= Math.ceil(crag.cy + R); y++)
        for (let x = Math.floor(crag.cx - R); x <= Math.ceil(crag.cx + R); x++) {
          if (cragAt(crag, x, y, z)[0] < 0) continue;
          ex = Math.max(ex, x + 1, -x);
          ey = Math.max(ey, y + 1);
          ez = Math.max(ez, z + 1, -z);
        }
  }
  return [ex, ey, ez];
}

const mod = (a, n) => ((a % n) + n) % n;

/** Removes crumbs: any piece of fewer than `min` voxels that the carving left standing on its own. */
function despeckle(M, min) {
  const seen = new Uint8Array(M.data.length);
  for (let i = 0; i < M.data.length; i++) {
    if (!M.data[i] || seen[i]) continue;
    const piece = [i];
    seen[i] = 1;
    for (let q = 0; q < piece.length; q++) {
      const j = piece[q];
      const x = j % M.sx, y = Math.floor(j / M.sx) % M.sy, z = Math.floor(j / (M.sx * M.sy));
      for (const [a, b, c] of NEIGHBORS) {
        if (!M.inside(x + a, y + b, z + c)) continue;
        const n = M.idx(x + a, y + b, z + c);
        if (M.data[n] && !seen[n]) { seen[n] = 1; piece.push(n); }
      }
    }
    if (piece.length < min) for (const j of piece) M.data[j] = 0;
  }
}

/**
 * Carves crags the way the ore rocks are carved, at any scale: every facet one flat tone, lit from above and
 * one side; thin bedding lines dipping through the stone; a little grit; a weathered foot.
 *   pal    { lo, mid, hi, dust }, or (x, y, z, ci) => such a palette, for banded stone
 *   bed    voxels between bedding lines;  foot  height of the stained foot;  warm/cool  tints for odd facets
 */
function carveRock(M, crags, seed, { pal, bed = 4, foot = 3, tints = null, dip = [0.22, 0.12], grit = 1 }) {
  for (let ci = 0; ci < crags.length; ci++) {
    const crag = crags[ci];
    const R = Math.ceil(Math.max(...crag.planes.map((p) => Math.abs(p[3])))) + 1;
    const lo = (c) => Math.max(0, Math.floor(c - R)), hi = (c, n) => Math.min(n, Math.ceil(c + R) + 1);
    for (let z = lo(crag.cz); z < hi(crag.cz, M.sz); z++)
      for (let y = 0; y < M.sy; y++)
        for (let x = lo(crag.cx); x < hi(crag.cx, M.sx); x++) {
          const [depth, face] = cragAt(crag, x, y, z);
          if (depth < 0) continue;
          const [nx, ny, nz] = crag.planes[face];
          const P = typeof pal === 'function' ? pal(x, y, z, ci) : pal;
          const lit = 0.5 + ny * 0.34 + nx * 0.12 - nz * 0.1 + (rnd(face, ci, seed + 5) - 0.5) * 0.16;
          let c = lit > 0.62 ? mix(P.mid, P.hi, Math.min(1, (lit - 0.62) * 2.6)) : mix(P.lo, P.mid, Math.max(0, lit / 0.62));
          // Some faces weather warm, some cool.
          if (tints) {
            const t = rnd(face, ci, seed + 6);
            if (t > 0.62) c = mix(c, tints[0], (t - 0.62) * 0.6);
            else if (t < 0.38) c = mix(c, tints[1], (0.38 - t) * 0.6);
          }
          if (bed && mod(Math.floor(y + x * dip[0] + z * dip[1] + ci * 2), bed) === 0 && hash3(x >> 2, y, z >> 2, seed + 8) > 0.18) c = shade(c, 0.87);
          const g = hash3(x, y, z, seed + 9);
          if (g > 1 - 0.02 * grit) c = shade(c, 1.16);
          else if (g < 0.028 * grit) c = shade(c, 0.82);
          if (y < foot && P.dust != null) c = mix(c, P.dust, 0.5 * (1 - y / foot));
          M.set(x, y, z, J(c, x >> 1, y >> 1, z >> 1, seed, 0.045));
        }
  }
}

const sideOpen = (M, x, y, z) => !M.has(x + 1, y, z) || !M.has(x - 1, y, z) || !M.has(x, y, z + 1) || !M.has(x, y, z - 1);
const col = (M, x, y, z) => M.get(x, y, z) & 0xffffff;
/** Soft clumps a couple of voxels across, 0..1: what makes moss a patch and not a speckle. */
const clump = (x, y, z, seed) => hash3(x >> 2, y >> 2, z >> 2, seed) * 0.5 + hash3((x + 2) >> 2, (y + 2) >> 2, (z + 2) >> 2, seed + 2) * 0.3 + hash3((x + 1) >> 1, (y + 1) >> 1, (z + 1) >> 1, seed + 1) * 0.2;

/** How many of a top voxel's four neighbours are tops at the same height: 3 or 4 is a flat, 2 a stair, 0-1 a point. */
const level = (M, x, y, z) => {
  let n = 0;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (M.has(x + a, y, z + b) && !M.has(x + a, y + 1, z + b)) n++;
  return n;
};

function each(M, fn, y0 = 1) {
  for (let z = 0; z < M.sz; z++) for (let y = y0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) if (M.has(x, y, z)) fn(x, y, z);
}

/**
 * Sculpts one rock and returns its voxel model with the origin to build it at ({ M, vox, ox, oy, oz }). Sizes
 * are in metres: the rock is fitted to `w` × `d` on the ground and `h` high whatever its shape.
 *   look   'grey' | 'sand' | 'basalt' | 'snow' | 'beach' | 'jungle' | 'pond' | 'basin' | 'magma' | 'cyclops' | 'bare'
 */
export function sculptRock({ seed = 1, shape = 'boulder', w = 1, d = 1, h = 0.7, vox = 0.0625, look = 'grey', opts = {} }) {
  const L = LOOKS[look] || LOOKS.grey;
  let u = w / 2 / vox, v = d / 2 / vox, H = h / vox + 1; // the bottom layer goes under the ground
  // Fit: lay the crags out, see how far they really reach, and scale to the size asked for.
  let fu = u, fv = v, fH = H;
  for (let pass = 0; pass < 3; pass++) {
    const e = extent(layout(shape, fu, fv, fH, seed));
    const fit = (want, got) => Math.min(1.8, Math.max(0.55, want / Math.max(1, got)));
    const hold = (f, want) => Math.min(want * 1.7, Math.max(want * 0.8, f));
    fu = hold(fu * fit(u, e[0]), u);
    fv = hold(fv * fit(v, e[2]), v);
    fH = hold(fH * fit(H, e[1]), H);
  }
  const sx = Math.ceil(u) * 2 + 6, sz = Math.ceil(v) * 2 + 6, sy = Math.ceil(H) + 5;
  const M = new VoxelModel(sx, sy, sz);
  const ox = sx / 2, oz = sz / 2;
  const crags = layout(shape, fu, fv, fH, seed).map((c) => ({ ...c, cx: c.cx + ox, cz: c.cz + oz }));
  const k = 0.0625 / vox; // detail sizes follow the voxel size
  const ctx = { M, seed, H: fH, u: fu, v: fv, ox, oz, k, vox, shape, opts };
  carveRock(M, crags, seed, { bed: Math.max(3, Math.round(4 * k)), foot: Math.max(2, Math.round(3 * k)) + 1, ...L.carve(ctx) });
  if (L.cut) L.cut(ctx);
  despeckle(M, Math.max(5, Math.round(14 * k * k * k)));
  creaseCrags(M, crags, seed);
  if (L.dress) L.dress(ctx);
  return { M, vox, ox, oy: 1, oz };
}

/** Geometry parts for a sculpted rock, as `bundle` gives them. The buried underside is not built. */
export function rockParts(rock) {
  const g = rock.M.build(rock.vox, rock.ox, rock.oy, rock.oz, 1, { cullBelow: true });
  const parts = [];
  for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  return parts;
}

/** A scenery rock as geometry parts: cut stone in the looks that have it (rockLooks.js), voxels in any other. */
export const buildSculptedRock = (spec) => (hasCutLook(spec.look || 'grey') ? cutRock(spec, (u, v, H) => layout(spec.shape || 'boulder', u, v, H, spec.seed ?? 1)) : rockParts(sculptRock(spec)));

/* ------------------------------ dressing ------------------------------ */

/**
 * Moss where it can hold: on the flats and ledges, in patches, with tufts standing proud and a fringe hanging
 * over the edge. `steep` lets it climb the stepped faces as well (the jungle's).
 */
function moss({ M, seed, H }, { greens, cover = 0.4, from = 0.45, tufts = 0.4, sides = 0, steep = false }) {
  const tops = [];
  each(M, (x, y, z) => { if (!M.has(x, y + 1, z) && y >= H * from) tops.push([x, y, z, level(M, x, y, z)]); });
  const pick = (x, y, z) => greens[Math.floor(hash3(x >> 1, y >> 1, z >> 1, seed + 31) * (greens.length - 1)) % greens.length];
  const tuft = [];
  for (const [x, y, z, flat] of tops) {
    const p = clump(x, 0, z, seed + 30) + (flat >= 3 ? 0.08 : flat === 2 ? 0 : -0.12);
    if (p < 1 - cover || (flat < 2 && !steep)) continue;
    M.set(x, y, z, J(pick(x, y, z), x, y, z, seed + 32, 0.06));
    if (flat >= 2 && sideOpen(M, x, y, z) && M.has(x, y - 1, z) && sideOpen(M, x, y - 1, z) && hash3(x, y, z, seed + 33) > 0.6) M.set(x, y - 1, z, J(shade(pick(x, y, z), 0.8), x, y, z, seed + 34, 0.06));
    if (flat >= 3 && p > 1 - cover * tufts && hash3(x >> 1, y, z >> 1, seed + 35) > 0.45) tuft.push([x, y + 1, z]);
  }
  for (const [x, y, z] of tuft) M.set(x, y, z, J(greens[greens.length - 1], x, y, z, seed + 36, 0.06));
  if (sides) each(M, (x, y, z) => {
    if (M.has(x, y + 1, z) && sideOpen(M, x, y, z) && clump(x, y, z, seed + 37) > 1 - sides) M.set(x, y, z, J(shade(pick(x, y, z), 0.76), x, y, z, seed + 38, 0.06));
  }, 2);
}

/** Lichen: pale and mustard crusts on the faces, a few voxels each. */
function lichen({ M, seed }, { tones = [0xd6dad2, 0xc8c27a], amount = 0.1 }) {
  each(M, (x, y, z) => {
    if (!sideOpen(M, x, y, z) && M.has(x, y + 1, z)) return;
    const p = hash3((x + 1) >> 1, (y + 1) >> 1, (z + 1) >> 1, seed + 40);
    if (p < 1 - amount || hash3(x, y, z, seed + 41) < 0.25) return;
    M.set(x, y, z, mix(col(M, x, y, z), tones[p > 1 - amount * 0.45 ? 1 : 0], 0.36));
  }, 3);
}

const SAND_BANDS = [0xc98a52, 0xd9a468, 0xb8733f, 0xe0b47c].map((b) => {
  const base = mix(b, 0xd8b56a, 0.35);
  return { lo: shade(base, 0.68), mid: shade(base, 0.9), hi: shade(base, 1.08), dust: 0xdcbc78 };
});
const BUTTE_BANDS = [0xc98a52, 0xb8733f, 0xd9a468, 0xa8643a, 0xe0b47c, 0x96583a].map((b) => ({ lo: shade(b, 0.7), mid: shade(b, 0.94), hi: shade(b, 1.1), dust: 0xd8b56a }));
const SNOW = [0xf4f8ff, 0xe8f0fa, 0xdce8f6, 0xffffff];
const ICE = [0xa9dcff, 0xcdeeff, 0x7fc4f0];
const LAVA = [0xff6a1a, 0xff8a24, 0xffb236];
const tone = (list, x, y, z, seed) => list[Math.floor(hash3(x, y, z, seed) * list.length) % list.length];

/** Wind-cut ledges: the soft beds of a sandstone are scoured back, leaving the hard ones standing proud. */
function windLedges({ M, seed, H, k }) {
  const every = Math.max(4, Math.round(5 * k));
  const gone = [];
  each(M, (x, y, z) => {
    if (y >= H * 0.86 || mod(y + seed, every) !== 0) return;
    if (M.has(x, y - 1, z) && sideOpen(M, x, y, z)) gone.push([x, y, z]);
  }, 3);
  for (const [x, y, z] of gone) M.clear(x, y, z);
}

/** Snow lying where it can: deep on the flats and ledges, a dusting on the steps, ice glazing the rock under its edge. */
function snowCap({ M, seed, H }) {
  const tops = [];
  each(M, (x, y, z) => { if (!M.has(x, y + 1, z)) tops.push([x, y, z, level(M, x, y, z)]); });
  const snow = (x, y, z) => M.set(x, y, z, J(tone(SNOW, x, y, z, seed + 51), x, y, z, seed + 52, 0.025));
  for (const [x, y, z, flat] of tops) {
    const p = clump(x, 0, z, seed + 50);
    const high = y >= H * 0.3;
    if (flat < 2 || (flat === 2 ? p < 0.42 : p < (high ? 0.1 : 0.45))) continue;
    snow(x, y, z);
    if (flat < 3 || !high) continue;
    if (p > 0.3) snow(x, y + 1, z);
    if (p > 0.68 && y >= H * 0.5 && level(M, x, y, z) === 4) snow(x, y + 2, z);
    if (!sideOpen(M, x, y, z)) continue;
    for (let dy = 1; dy <= 2; dy++) {
      if (!M.has(x, y - dy, z) || !sideOpen(M, x, y - dy, z) || hash3(x, y - dy, z, seed + 53) < 0.2 + dy * 0.2) break;
      M.set(x, y - dy, z, J(tone(ICE, x, y - dy, z, seed + 54), x, y, z, seed + 55, 0.03));
    }
  }
}

/** A few cracks still glowing: short broken lines of ember low on the faces. */
function embers({ M, seed, H, u, v }, count = 2, reach = 0.42) {
  const surface = surfaceOf(M, 2).filter(([x, y, z]) => y < H * 0.6 && M.has(x, y + 1, z) && sideOpen(M, x, y, z));
  if (!surface.length) return;
  for (let i = 0; i < count; i++) {
    const [ax, ay, az] = surface[Math.floor(rnd(i, 1, seed + 60) * surface.length)];
    const a = rnd(i, 2, seed + 60) * Math.PI;
    const n = norm(Math.cos(a) * 0.6, 0.35 + rnd(i, 3, seed + 60) * 0.5, Math.sin(a) * 0.6);
    const R = Math.min(u, v) * reach;
    for (const [x, y, z] of surface) {
      if (Math.hypot(x - ax, y - ay, z - az) > R) continue;
      const dd = (x - ax) * n[0] + (y - ay) * n[1] + (z - az) * n[2] + Math.sin(x * 0.7 + z * 0.5 + seed) * 0.8;
      if (Math.abs(dd) > 0.5 || hash3(x, y, z, seed + 61) < 0.38) continue;
      M.set(x, y, z, tone(LAVA, x, y, z, seed + 62), true);
    }
  }
}

/** The sea's marks: dark and wet below the tide line, a pale rim of salt along it, barnacles and weed under it. */
function tideMarks({ M, seed, H }) {
  const tide = Math.max(3, Math.round(H * 0.42));
  each(M, (x, y, z) => {
    const open = sideOpen(M, x, y, z), top = !M.has(x, y + 1, z);
    if (!open && !top) return;
    const line = tide + Math.round((clump(x, 0, z, seed + 70) - 0.5) * 2);
    const c = col(M, x, y, z);
    if (y < line) {
      const b = hash3((x + 1) >> 1, (y + 1) >> 1, (z + 1) >> 1, seed + 71);
      if (y <= 3 && open && clump(x, y, z, seed + 72) > 0.58 - (3 - y) * 0.05) M.set(x, y, z, J(y <= 2 ? 0x27562e : 0x336b36, x, y, z, seed + 73, 0.1));
      else if (b > 0.8 && hash3(x, y, z, seed + 74) > 0.35) M.set(x, y, z, b > 0.9 ? 0xe4e0d0 : 0xb8b4a4);
      else M.set(x, y, z, shade(c, 0.8));
    } else if (y === line && open && hash3(x, y, z, seed + 75) > 0.3) M.set(x, y, z, mix(c, 0xd2d8d2, 0.42));
  }, 1);
}

/** Stone still hot inside: the creases between its blocks glow, brightest deep in the crack. */
function magmaSeams({ M, seed }) {
  const hot = [];
  each(M, (x, y, z) => {
    if (x < 1 || z < 1 || x >= M.sx - 1 || z >= M.sz - 1) return;
    if (!NEIGHBORS.some(([a, b, c]) => !M.has(x + a, y + b, z + c))) return;
    let around = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (M.has(x + dx, y + dy, z + dz)) around++;
    if (around >= 21 && hash3(x, y, z, seed + 80) > 0.2) hot.push([x, y, z, around]);
  }, 2);
  for (const [x, y, z, around] of hot) M.set(x, y, z, around >= 23 ? 0xffb347 : mix(0xff5a1a, 0xff8a24, hash3(x, y, z, seed + 81)), true);
}

const LOOKS = {
  /** Temperate fieldstone: grey, warm and cool by the face, lichen on the sides, moss on the crown. */
  grey: {
    carve: () => ({ pal: { lo: 0x5c6169, mid: 0x82888f, hi: 0xa9aeb3, dust: 0x66655a }, tints: [0x9c9484, 0x74808c] }),
    dress: (c) => {
      lichen(c, { amount: 0.09 });
      moss(c, { greens: [0x3f7f36, 0x4a8a3c, 0x5c9c44], cover: 0.36, from: 0.45, tufts: 0.45 });
    },
  },
  /** Desert sandstone: bare, banded in warm beds, the soft beds wind-cut into ledges, sand drifted at the foot. */
  sand: {
    carve: ({ seed, k }) => {
      const t = Math.max(2, Math.round(2 * k));
      return { pal: (x, y, z) => SAND_BANDS[mod(Math.floor((y + x * 0.1 + z * 0.06 + seed * 3) / t), 4)], bed: t * 4, dip: [0.1, 0.06], grit: 0.7 };
    },
    cut: (c) => { if (['boulder', 'split', 'outcrop', 'standing', 'heap'].includes(c.shape)) windLedges(c); },
  },
  /** A desert butte: the same sandstone in broader, redder beds. */
  butte: {
    carve: ({ seed, k }) => {
      const t = Math.max(2, Math.round(3 * k));
      return { pal: (x, y, z) => BUTTE_BANDS[mod(Math.floor((y + x * 0.06 + z * 0.04 + seed * 3) / t), BUTTE_BANDS.length)], bed: t * 3, dip: [0.06, 0.04], grit: 0.8 };
    },
  },
  /** Volcanic basalt: near black and glassy, ash settled on top, a crack or two still glowing. */
  basalt: {
    carve: () => ({ pal: { lo: 0x1b1b20, mid: 0x2d2d34, hi: 0x4c4c58, dust: 0x45454b }, tints: [0x3b3540, 0x272c3a], grit: 0.6 }),
    dress: (c) => {
      const { M, seed, H } = c;
      each(M, (x, y, z) => {
        if (!M.has(x, y + 1, z) && y > H * 0.35 && clump(x, 0, z, seed + 47) > 0.55) M.set(x, y, z, mix(col(M, x, y, z), tone([0x5a5a60, 0x4d4d53, 0x66666c], x, y, z, seed + 48), 0.6));
      }, 2);
      embers(c, c.opts.embers ?? (c.seed % 3 ? 1 : 2));
    },
  },
  /** Arctic stone: blue-grey, capped with snow, ice glazing the faces under the cap. */
  snow: {
    carve: () => ({ pal: { lo: 0x556070, mid: 0x7a8797, hi: 0xa0adbd, dust: 0xaebccd }, tints: [0x8c909c, 0x687a92] }),
    dress: snowCap,
  },
  /** Shore rock: dark and sea-worn, with a tide line, barnacles and weed. */
  beach: {
    carve: () => ({ pal: { lo: 0x2c3239, mid: 0x4a535d, hi: 0x6d7781, dust: 0x262b2e }, tints: [0x5c5a52, 0x3d4a58] }),
    dress: tideMarks,
  },
  /** Jungle stone: green-grey and half swallowed by moss. */
  jungle: {
    carve: () => ({ pal: { lo: 0x4f5a4c, mid: 0x6f7d6c, hi: 0x8d9a86, dust: 0x3f4a34 }, tints: [0x8a9684, 0x657260] }),
    dress: (c) => moss(c, { greens: [0x3c7a30, 0x4a8a36, 0x5ba03e, 0x78b848], cover: 0.72, from: 0.2, tufts: 0.5, sides: 0.22, steep: true }),
  },
  /** A pond's edge: cool grey, wet at the waterline, moss on top. */
  pond: {
    carve: () => ({ pal: { lo: 0x474d55, mid: 0x676d76, hi: 0x8a9098, dust: 0x33383b }, tints: [0x7c7a70, 0x5a6672], foot: 4 }),
    dress: (c) => moss(c, { greens: [0x3f7a34, 0x4e8f3c, 0x5fa046], cover: 0.5, from: 0.5, tufts: 0.4, sides: 0.08 }),
  },
  /** The jungle basin's boulders: brown-grey, black and wet where they stand in the water, furred with moss. */
  basin: {
    carve: () => ({ pal: { lo: 0x4c483e, mid: 0x6c6858, hi: 0x8a8474, dust: 0x2a322e }, tints: [0x807a66, 0x5c5a52], foot: 5 }),
    dress: (c) => {
      // Black where the water stands against it.
      each(c.M, (x, y, z) => { if (y < 4) c.M.set(x, y, z, shade(col(c.M, x, y, z), y < 3 ? 0.6 : 0.78)); });
      moss(c, { greens: [0x1e4a22, 0x2e6e2c, 0x4c9a3a, 0x86c24e], cover: 0.6, from: 0.5, tufts: 0.35, sides: 0.12 });
    },
  },
  /** Cooling lava: a black crust broken into blocks, glowing in every crack. */
  magma: {
    carve: () => ({ pal: { lo: 0x150f0d, mid: 0x2a1d19, hi: 0x47342c, dust: 0x1a1210 }, bed: 0, grit: 0.5 }),
    dress: (c) => { magmaSeams(c); embers(c, 1, 0.6); },
  },
  /** The cyclopes' boulders: big plain grey-brown stone. */
  cyclops: {
    carve: () => ({ pal: { lo: 0x5c574f, mid: 0x847e74, hi: 0xa7a196, dust: 0x6a655c }, tints: [0x938a78, 0x767a80] }),
    dress: (c) => lichen(c, { amount: 0.05 }),
  },
  bare: { carve: ({ opts }) => ({ pal: opts.pal || STONE }) },
};

/** Which shape each seed takes, by look: small rocks six ways, big outcrops four. */
const SMALL = {
  grey: ['shard', 'boulder', 'split', 'slab', 'cluster', 'rubble'],
  sand: ['cluster', 'slab', 'boulder', 'rubble', 'shard', 'split'],
  basalt: ['split', 'columns', 'shard', 'boulder', 'rubble', 'cluster'],
  snow: ['split', 'boulder', 'cluster', 'slab', 'shard', 'rubble'],
};
const BIG = {
  grey: ['outcrop', 'ledges', 'spires', 'standing'],
  sand: ['ledges', 'outcrop', 'spires', 'standing'],
  basalt: ['spires', 'outcrop', 'standing', 'columns'],
  snow: ['outcrop', 'ledges', 'spires', 'standing'],
};
/** Tall shapes stand a little higher than the round boulder they replace, flat ones lie lower. */
const TALL = { rubble: 0.86, spires: 1.08, columns: 1.05 };

/** The shape a field rock of this seed takes. */
export function fieldShape(seed, big, look) {
  const list = (big ? BIG : SMALL)[look] || (big ? BIG : SMALL).grey;
  return list[mod(seed | 0, list.length)];
}

/**
 * Voxel size of the scattered rocks and of the boulder-sized outcrops, in metres. These set the detail and the
 * cost: a rock's vertex count goes with 1 / size². The old round rocks were 0.125.
 */
export const FIELD_VOX = 0.0625;
export const FIELD_VOX_BIG = 1 / 14;

/** A scattered field rock or boulder (`big`) of the given look, `w` × `d` × `h` metres before its shape's say. */
export function fieldRock(seed, big, look, w, d, h, opts = {}) {
  const shape = opts.shape || fieldShape(seed, big, look);
  return buildSculptedRock({ seed, shape, w, d, h: h * (TALL[shape] || 1), vox: opts.vox || (big ? FIELD_VOX_BIG : FIELD_VOX), look, opts });
}

export function addRockLook(name, look) {
  LOOKS[name] = look;
}

export const rockDress = { moss, lichen, each, clump, sideOpen, col, J };
