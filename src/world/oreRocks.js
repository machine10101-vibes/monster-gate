import { hash3, mix } from '../engine/voxel.js';
import { METALS } from '../data/metals.js';
import { SPECIAL_ORE_LIST } from '../data/specialOres.js';
import { PRECIOUS_LIST } from '../data/preciousMetals.js';
import { cragPlanes, rnd } from './rockSculpt.js';
import { cutStone, facesFor, spotOn } from './facetRock.js';
import { Cutter, arc, cross, go, lerp3, partsOf, unit } from './cutKit.js';

/**
 * What a miner works at: the ore rocks and their worked stumps, the timber set at a mine's mouth, the cart on its rails and
 * the heaps of broken ore. Sizes are in metres.
 */

// A metal's spark is a list of spark colours (for the mining effect); a rock's glint is the first of them.
const oreLook = (look) => ({ ...look, spark: Array.isArray(look.spark) ? look.spark[0] : look.spark });
export const ORES = {
  coal: { vein: 0x2a2a32, hi: 0x5a5a66, lo: 0x141418, patina: 0x3a3a44, spark: 0x9a9aaa },
  ...Object.fromEntries(SPECIAL_ORE_LIST.map((ore) => [ore.id, oreLook(ore.look)])),
  ...Object.fromEntries(METALS.filter((m) => m.oreLook).map((m) => [m.id, oreLook(m.oreLook)])),
  ...Object.fromEntries(PRECIOUS_LIST.map((p) => [p.id, oreLook(p.look)])),
};

const V = 0.043; // the rocks are laid out in the units their shapes were first drawn in
const ROCK_SHAPES = 5;
const rockCache = new Map();

/**
 * An ore rock: a broken outcrop with lumps of raw metal bedded in its faces, seams running across them and shards of the
 * metal driven out of the top. `depleted` leaves the worked stump: lower, dull, with empty sockets where the metal was,
 * pick marks round them and rubble at its foot.
 */
export function buildOreRock(kind, seed = 1, depleted = false) {
  // Five shapes of each ore, shared by every rock that asks: the world turns each one a different way.
  const shape = 3 + (Math.abs(seed | 0) % ROCK_SHAPES) * 2;
  const key = `${ORES[kind] ? kind : 'iron'}:${shape}:${depleted ? 1 : 0}`;
  if (!rockCache.has(key)) rockCache.set(key, cutOreRock(kind, shape, depleted));
  return rockCache.get(key);
}

const metal = (ore) => (up, k) => (up > 0.72 ? mix(ore.vein, ore.hi, 0.7) : up > 0.12 ? mix(ore.vein, ore.hi, (k % 3) * 0.16) : mix(ore.lo, ore.vein, 0.25));
const shardTone = (ore) => (t, k) => (k % 3 === 0 ? mix(ore.vein, ore.hi, 0.6) : k % 3 === 1 ? mix(ore.lo, ore.vein, 0.3) : mix(ore.vein, ore.hi, t * 0.3));

/** A lump of raw metal bedded at `p` in a face that looks along `n`. */
function nugget(D, ore, p, n, r, seed) {
  D.lump(go(p, n, r * 0.12), [r, r * 0.86, r], metal(ore), { n: 8, seed, under: 1, foot: 0.8 });
  for (let k = 0; k < 2; k++) {
    const a = seed * 1.3 + k * 2.6;
    const s = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const b = cross(n, s);
    D.lump(go(go(p, s, Math.cos(a) * r * 1.15), b, Math.sin(a) * r * 1.15), r * 0.42, metal(ore), { n: 6, seed: seed + k, under: 1, foot: 0.8 });
  }
}

function cutOreRock(kind, seed, depleted) {
  const ore = ORES[kind] || ORES.iron;
  const k = depleted ? 0.6 : 1;
  const lean = (rnd(seed, 1, 60) - 0.5) * 3;
  // One main mass, three shoulders leaning on it and a cap. The same crags make the full rock and its stump.
  const laid = [
    cragPlanes(0, 8 * k, 0, 15.5, 15 * k, 14.5, seed * 7 + 1, 12),
    cragPlanes(-9 + lean, 5 * k, -3, 9, 10 * k, 8.5, seed * 7 + 2, 9),
    cragPlanes(9, 5.5 * k, 3 - lean, 8.5, 11 * k, 8, seed * 7 + 3, 9),
    cragPlanes(-1, 4.5 * k, 10, 8, 8 * k, 6.5, seed * 7 + 4, 9),
  ];
  if (!depleted) laid.push(cragPlanes(-1 + lean, 19, -1, 8.5, 8.5, 8, seed * 7 + 5, 10));
  const crags = laid.map((c, i) => {
    const planes = c.planes.map(([x, y, z, r]) => ({ n: [x, y, z], d: (r + x * c.cx + y * c.cy + z * c.cz) * V }));
    for (let q = 0; q < 7; q++) {
      const a = (q + hash3(q, i, seed, 480) * 0.6) * 0.8976;
      const n = [Math.cos(a) * 0.97, 0.24, Math.sin(a) * 0.97];
      const r = Math.hypot(n[0] * c.round[0], n[2] * c.round[2]) * (0.94 + hash3(q, i, seed, 481) * 0.16);
      planes.push({ n, d: (r + n[0] * c.cx + n[1] * c.cy + n[2] * c.cz) * V });
    }
    return { planes };
  });
  const D = new Cutter();
  const L = new Cutter();
  const stone = depleted
    ? { pal: { lo: 0x4c4a49, mid: 0x6b6866, hi: 0x86827f, dust: 0x5c5a57 }, tints: [0x7a7064, 0x5e6066], crack: { n: 3, color: 0x33312f, w: 0.03 } }
    : { pal: { lo: 0x555a63, mid: 0x7a8089, hi: 0xa0a6ae, dust: 0x6a6660 }, tints: [mix(0x8a8478, ore.patina, 0.35), 0x68727e], crack: { n: 2, color: 0x3c3f45, w: 0.028 } };
  const parts = cutStone(crags, {
    ...stone, bed: 0.2, run: 0.4, wear: 0.032, chips: 1, foot: 0.22, strong: 1.35, floor: -0.1,
    after: (ctx) => (depleted ? worked(ctx, D, ore, seed) : bedded(ctx, D, L, ore, seed)),
  }, seed, 1.6);
  return [...parts, ...partsOf(D, L)];
}

/** Places on the faces of a rock, spread out: the widest faces first, round and round them. */
function places(ctx, n, seed, ok, apart) {
  const list = facesFor(ctx, ok);
  const got = [];
  for (let k = 0; k < n * 7 && got.length < n && list.length; k++) {
    const { f, s } = list[k % Math.min(list.length, 12)];
    const p = spotOn(f, hash3(k, 1, seed, 490), hash3(k, 2, seed, 491) * 0.7);
    if (p[1] < 0.16 || ctx.clear(p, s.ci) < 0.02 || got.some((g) => Math.hypot(g.p[0] - p[0], g.p[1] - p[1], g.p[2] - p[2]) < apart)) continue;
    got.push({ p, n: f.n, f, s });
  }
  return got;
}

function bedded(ctx, D, L, ore, seed) {
  // Lumps of raw metal in the faces, each with a glint on it.
  places(ctx, 8 + (seed % 3), seed + 20, (f) => f.n[1] < 0.9 && f.n[1] > -0.2, 0.3).forEach(({ p, n }, i) => {
    const r = 0.085 + rnd(i, seed, 68) * 0.06;
    nugget(D, ore, p, n, r, seed + 30 + i);
    if (i % 2 === 0) L.lump(go(go(p, n, r * 0.92), [0, 1, 0], r * 0.42), 0.022, ore.spark, { n: 5, seed: i, under: 1, foot: 1 });
  });
  // Seams of it: broken strips that keep to one tilted plane right round the rock.
  for (let q = 0; q < 1 + (seed % 2); q++) {
    const a = rnd(q, seed, 66) * Math.PI;
    const m = unit([Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5]);
    const d = (12 * m[1] + (q ? 6 : -3) + rnd(q, seed, 67) * 4) * V;
    for (const { f, s } of ctx.open) {
      const t = unit(cross(m, f.n));
      // Where the seam's plane crosses this face.
      const hits = f.poly.flatMap((p, i) => {
        const e = f.poly[(i + 1) % f.poly.length];
        const da = p[0] * m[0] + p[1] * m[1] + p[2] * m[2] - d;
        const db = e[0] * m[0] + e[1] * m[1] + e[2] * m[2] - d;
        return da * db < 0 ? [lerp3(p, e, da / (da - db))] : [];
      });
      if (hits.length !== 2) continue;
      const len = Math.hypot(hits[0][0] - hits[1][0], hits[0][1] - hits[1][1], hits[0][2] - hits[1][2]);
      const b = cross(f.n, t);
      const steps = Math.max(1, Math.round(len / 0.13));
      for (let i = 0; i < steps; i++) {
        if (hash3(i, f.i, seed + q, 492) < 0.2) continue;
        const [A, B] = [lerp3(hits[0], hits[1], (i + 0.04) / steps), lerp3(hits[0], hits[1], (i + 0.96) / steps)];
        if (ctx.clear(A, s.ci) < 0 || ctx.clear(B, s.ci) < 0 || A[1] < 0.03) continue;
        const w = 0.016 + hash3(i, f.i, seed, 493) * 0.022;
        const j = (hash3(i, f.i, seed, 494) - 0.5) * 0.03;
        const o = (p, x) => go(go(p, f.n, 0.008), b, x + j);
        const c = [ore.vein, mix(ore.vein, ore.hi, 0.6), ore.lo][Math.floor(hash3(i, f.i, seed, 495) * 2.6)];
        D.flat([o(A, -w), o(A, w * 0.8), o(B, w), o(B, -w * 0.7)], f.n, c);
      }
    }
  }
  // Shards driven out of the top and shoulders: one tall, one or two short beside it, the stone broken round them.
  places(ctx, 3 + (seed % 2), seed + 40, (f) => f.n[1] > 0.3, 0.42).forEach(({ p, n }, i) => {
    const len = 0.46 + rnd(i, seed, 69) * 0.36;
    const r = 0.082 + rnd(i, seed, 70) * 0.03;
    for (let j = 0; j < 3 + ((seed + i) % 2); j++) {
      const a = rnd(i, j, seed + 43) * 6.283;
      const f = unit([n[0] * 0.75 + (rnd(i, j, seed + 41) - 0.5) * 0.8, Math.max(0.55, n[1]) + 0.55, n[2] * 0.75 + (rnd(i, j, seed + 42) - 0.5) * 0.8]);
      const at = j ? [p[0] + Math.cos(a) * r * 1.7, p[1] - 0.05, p[2] + Math.sin(a) * r * 1.7] : go(p, f, -0.06);
      const l = j ? len * (0.36 + rnd(i, j, seed + 44) * 0.3) : len;
      const T = D.crystal(at, f, l, j ? r * 0.68 : r, shardTone(ore), { sides: 5, bands: j ? 1 : 2, seed: seed + i * 5 + j, shoulder: 0.5, neck: 0.8, flat: 0.72, tip: mix(ore.vein, ore.hi, 0.75) });
      if (!j) L.prism(go(T, f, -0.05), f, 0.056, 0.014, ore.spark, { sides: 4, foot: 1 });
    }
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + i;
      D.lump([p[0] + Math.cos(a) * r * 2, p[1], p[2] + Math.sin(a) * r * 2], [0.07, 0.05, 0.06], j % 2 ? 0x8a9098 : metal(ore), { n: 6, seed: i + j });
    }
  });
  // Chips fallen at the foot.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.71 + seed * 0.7;
    const r = 0.84 + rnd(i, seed, 71) * 0.2;
    const s = 0.05 + rnd(i, seed, 72) * 0.055;
    D.lump([Math.cos(a) * r, s * 0.35, Math.sin(a) * r], [s, s * 0.75, s * 0.9], i % 3 === 0 ? metal(ore) : [0x7a8089, 0x666b74, 0x8e939a][i % 3], { n: 7, seed: seed + i });
  }
}

/** A worked stump: sockets prised open in its faces, scraps of metal left in some, scored by the pick, rubble all round. */
function worked(ctx, D, ore, seed) {
  places(ctx, 7, seed + 20, (f) => f.n[1] < 0.95 && f.n[1] > -0.1, 0.26).forEach(({ p, n }, i) => {
    const s = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const b = cross(n, s);
    const r = 0.1 + rnd(i, seed, 61) * 0.045;
    const ring = (q, h, salt) => Array.from({ length: 7 }, (_, j) => {
      const a = (j / 7) * 6.283;
      const w = r * q * (0.8 + hash3(j, i, seed + salt, 496) * 0.4);
      return go(go(go(p, n, h), s, Math.cos(a) * w), b, Math.sin(a) * w);
    });
    // A lip of broken stone standing round a dark hollow.
    const [A, B, C] = [ring(1.3, 0.004, 1), ring(1, 0.028, 2), ring(0.72, 0.01, 3)];
    for (let j = 0; j < 7; j++) {
      const e = (j + 1) % 7;
      const m = go(lerp3(A[j], A[e], 0.5), p, -1);
      D.flat([A[j], A[e], B[e], B[j]], go(m, n, 0.12), [0x8a8683, 0x74716e][j % 2]);
      D.flat([B[j], B[e], C[e], C[j]], go([-m[0], -m[1], -m[2]], n, 0.08), 0x3a3837);
    }
    D.flat(C, n, 0x232222);
    if (i % 2 === 0) D.lump(go(p, n, 0.012), [r * 0.32, r * 0.28, r * 0.32], (up) => (up > 0.4 ? ore.vein : ore.lo), { n: 6, seed: i, under: 1 });
    // Pick marks: short pale scores beside it.
    for (let q = 0; q < 3; q++) {
      const a = q * 0.5 - 0.5 + i;
      const c = go(go(go(p, n, 0.007), s, Math.cos(i * 2) * r * 1.9 + q * 0.035), b, Math.sin(i * 2) * r * 1.6);
      if (ctx.clear(c, -1) > 0.004 || ctx.clear(c, -1) < -0.02) continue;
      const d = go(go([0, 0, 0], s, Math.sin(a) * 0.06), b, Math.cos(a) * 0.06);
      const w = go([0, 0, 0], unit(cross(n, d)), 0.008);
      D.flat([go(go(c, d, -1), w, 0.2), go(c, w, 1), go(c, d, 1), go(c, w, -1)], n, 0xa6a29e);
    }
  });
  for (let i = 0; i < 15; i++) {
    const a = i * 2.399 + seed;
    const r = 0.74 + rnd(i, seed, 62) * 0.32;
    const s = 0.06 + rnd(i, seed, 63) * 0.075;
    D.lump([Math.cos(a) * r, s * 0.32, Math.sin(a) * r], [s, s * 0.7, s * 0.88], i % 7 === 0 ? ore.lo : [0x6b6866, 0x7d7a77, 0x595655][i % 3], { n: 7, seed: seed + i });
  }
}

const OAK = [0x946036, 0x85552f, 0xa06a3e, 0x7a4c28];
const IRON = 0x454953;
const grainOf = (list, seed) => (t, i) => list[Math.floor(hash3(Math.floor(t * 6), i, seed, 570) * list.length)];

/** A heap of broken ore and stone about (x, z): lumps of every size, the metal in them turned to the light. */
function heap(S, L, x, z, y, [rx, rz], h, seed, n = 26) {
  S.mound(x, z, [rx * 0.96, rz * 0.96], h * 0.8, [0x5f646d, 0x50545c, 0x6c7078], { seed, rings: 2, sides: 9, y, hem: 0.02 });
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const t = Math.sqrt((k + 0.4) / n);
    const s = 0.055 + hash3(k, seed, 1, 571) * 0.055;
    const ore = [ORES.copper, null, ORES.iron, null, ORES.copper][k % 5];
    const c = [x + Math.cos(a) * rx * t * 0.94, y + h * (1 - t * t) * 0.84 + s * 0.2, z + Math.sin(a) * rz * t * 0.94];
    S.lump(c, [s, s * 0.8, s * 0.9], ore ? metal(ore) : [0x7d828b, 0x666b74, 0x90959d][k % 3], { n: 7, seed: seed + k, under: 0.9 });
    if (ore && k % 4 === 0) L.lump([c[0], c[1] + s * 0.82, c[2]], 0.012, ore.spark, { n: 5, seed: k, under: 1, foot: 1 });
  }
}

/** A mine cart on a short length of track, heaped with copper and iron. Long axis on x. */
export function buildMineCart(seed = 5) {
  const S = new Cutter();
  const L = new Cutter();
  for (let k = 0; k < 6; k++) {
    const x = -0.92 + k * 0.37;
    S.beam([x, 0.03, -0.46 - hash3(k, seed, 1, 572) * 0.05], [x + (hash3(k, seed, 2, 572) - 0.5) * 0.05, 0.03, 0.46 + hash3(k, seed, 3, 572) * 0.05], 0.13, 0.08, 0x64452a, { seed: seed + k, grain: 1, step: 0.3 });
  }
  for (const z of [-0.29, 0.29]) {
    S.beam([-1.06, 0.1, z], [1.06, 0.1, z], 0.045, 0.07, (t, i) => (i === 0 ? 0x8d929c : 0x4c4f57), { seed, grain: 1, step: 0.5, wear: 0.008 });
    for (let k = 0; k < 6; k++) for (const d of [-0.04, 0.04]) S.lump([-0.92 + k * 0.37, 0.08, z + d], [0.022, 0.018, 0.018], 0x3a3c43, { n: 5, seed: k, under: 1 });
  }
  // The tub: planks between iron straps, wider at the lip than the floor.
  const wide = (y) => 0.31 + (y - 0.3) * 0.2;
  const long = (y) => 0.66 + (y - 0.3) * 0.2;
  const [y0, y1] = [0.3, 0.8];
  for (let r = 0; r < 3; r++) {
    const a = y0 + (r / 3) * (y1 - y0);
    const b = a + (y1 - y0) / 3;
    const m = (a + b) / 2;
    for (const s of [-1, 1]) {
      S.beam([-long(m), m, s * wide(m)], [long(m), m, s * wide(m)], 0.05, b - a - 0.012, grainOf(OAK, seed + r + s), { up: [0, 1, s * 0.2], seed: seed + r * 2 + s, grain: 1, step: 0.4 });
      S.beam([s * long(m), m, -wide(m)], [s * long(m), m, wide(m)], 0.05, b - a - 0.012, grainOf(OAK, seed + r + s + 5), { up: [s * 0.2, 1, 0], seed: seed + r * 3 + s, grain: 1, step: 0.3 });
    }
  }
  S.beam([-long(y0), y0, 0], [long(y0), y0, 0], wide(y0) * 2, 0.05, 0x6a4426, { seed, grain: 2, step: 0.5 });
  for (const [y, h] of [[y1, 0.05], [y0 + 0.02, 0.06]]) {
    for (const s of [-1, 1]) {
      S.beam([-long(y) - 0.04, y, s * (wide(y) + 0.02)], [long(y) + 0.04, y, s * (wide(y) + 0.02)], 0.05, h, IRON, { seed, grain: 1, step: 0.6 });
      S.beam([s * (long(y) + 0.02), y, -wide(y)], [s * (long(y) + 0.02), y, wide(y)], 0.05, h, IRON, { seed: seed + 1, grain: 1, step: 0.6 });
    }
  }
  for (const x of [-0.4, 0, 0.4]) for (const s of [-1, 1]) {
    S.beam([x, y0, s * (wide(y0) + 0.034)], [x, y1, s * (wide(y1) + 0.034)], 0.06, 0.018, 0x50545e, { up: [0, 0, s], seed, grain: 1 });
    for (const y of [0.42, 0.55, 0.68]) S.lump([x, y, s * (wide(y) + 0.05)], [0.016, 0.016, 0.014], 0x8a8f99, { n: 5, seed: 1, under: 1 });
  }
  // Wheels: iron, spoked, on their axles.
  for (const x of [-0.42, 0.42]) {
    S.tube([[x, 0.23, -0.36], [x, 0.23, 0.36]], 0.03, 0x3a3c43, { sides: 6, seed });
    for (const s of [-1, 1]) {
      const z = s * 0.3;
      S.tube([[x, 0.23, z - 0.03], [x, 0.23, z + 0.03]], 0.15, (t, up, k, j) => (j % 2 ? 0x5a5e68 : 0x484c55), { sides: 12, seed, rough: 0, capA: 0x3a3d45, capB: 0x3a3d45 });
      S.tube([[x, 0.23, z + s * 0.028], [x, 0.23, z + s * 0.05]], 0.165, 0x646974, { sides: 12, seed, rough: 0, capA: 0x44474f, capB: 0x44474f });
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047;
        const p = [x + Math.cos(a) * 0.09, 0.23 + Math.sin(a) * 0.09, z + s * 0.053];
        const t = [-Math.sin(a) * 0.022, Math.cos(a) * 0.022];
        S.flat([[p[0] - t[0] * 1.8, p[1] - t[1] * 1.8, p[2]], [p[0] + Math.cos(a) * 0.045, p[1] + Math.sin(a) * 0.045, p[2]], [p[0] + t[0] * 1.8, p[1] + t[1] * 1.8, p[2]], [p[0] - Math.cos(a) * 0.045, p[1] - Math.sin(a) * 0.045, p[2]]], [0, 0, s], 0x22242a);
      }
      S.lump([x, 0.23, z + s * 0.06], [0.035, 0.035, 0.025], 0xa8adb8, { n: 6, seed: 2, under: 1 });
    }
  }
  // Coupling hook, and a brake handle leaning from the side.
  S.tube([[-0.72, 0.36, 0], [-0.86, 0.36, 0], [-0.93, 0.33, 0], [-0.92, 0.27, 0]], 0.022, 0x5a5e68, { sides: 5, seed });
  S.beam([0.5, 0.3, 0.42], [0.62, 0.86, 0.47], 0.035, 0.03, 0x50545e, { seed, grain: 1 });
  S.tube([[0.615, 0.84, 0.47], [0.64, 0.98, 0.48]], 0.026, 0x7a4c28, { sides: 6, seed, cap: 0x9a6a3e });
  heap(S, L, 0, 0, 0.7, [0.7, 0.37], 0.36, seed, 30);
  return partsOf(S, L);
}

/** The timber set over a mine's mouth. Its opening faces along x; it spans z. */
export function buildMineFrame(seed = 3) {
  const S = new Cutter();
  const L = new Cutter();
  const dark = [0x754826, 0x68401f, 0x82532e, 0x5e391c];
  for (const s of [-1, 1]) {
    // A post of squared oak leaning in a little, on a stone foot.
    S.beam([0, 0.08, s * 1.2], [0, 1.72, s * 1.1], 0.29, 0.29, grainOf(dark, seed + s), { up: [1, 0, 0], seed: seed + s, grain: 2, step: 0.4, wear: 0.025, foot: 0.75 });
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + s;
      S.lump([Math.cos(a) * 0.2, 0.06, s * 1.21 + Math.sin(a) * 0.19], [0.13, 0.11, 0.12], [0x777c85, 0x666b74, 0x8a8f97][k % 3], { n: 8, seed: seed + k + s * 9 });
    }
    // Knee brace and iron straps.
    S.beam([0, 1.18, s * 1.06], [0, 1.68, s * 0.58], 0.15, 0.15, grainOf(dark, seed + s + 7), { up: [1, 0, 0], seed: seed + 5 + s, grain: 1, step: 0.35 });
    for (const y of [0.42, 1.5]) {
      const z = s * (1.2 - (y - 0.08) * 0.061);
      S.beam([-0.16, y, z], [0.16, y, z], 0.31, 0.055, IRON, { seed, grain: 1, step: 0.5 });
      for (const d of [-1, 1]) for (const q of [-0.08, 0.08]) S.lump([d * 0.165, y, z + q], [0.016, 0.02, 0.02], 0x8a8f99, { n: 5, seed: 1, under: 1 });
    }
  }
  // The lintel, its ends running past the posts, a second timber and packing stones on its back.
  S.beam([0, 1.83, -1.42], [0, 1.83, 1.42], 0.4, 0.25, grainOf([0x6a4226, 0x5e391f, 0x774b2b], seed), { seed: seed + 3, grain: 2, step: 0.5, wear: 0.03 });
  S.beam([0.02, 2.02, -1.05], [-0.01, 2.02, 1.08], 0.27, 0.13, grainOf(OAK, seed), { seed: seed + 4, grain: 1, step: 0.5 });
  for (const s of [-1, 1]) S.beam([-0.215, 1.83, s * 1.12], [0.215, 1.83, s * 1.12], 0.08, 0.28, IRON, { seed, grain: 1 });
  for (let k = 0; k < 4; k++) S.lump([(k % 2) * 0.1 - 0.05, 1.99, (k < 2 ? -1 : 1) * (1.16 + (k % 2) * 0.12)], [0.08, 0.06, 0.08], 0x777c85, { n: 7, seed: k });
  // A pair of picks crossed on the lintel.
  for (const x of [-0.212, 0.212]) for (const s of [-1, 1]) {
    const d = Math.sign(x);
    S.beam([x + d * 0.02, 1.62, s * 0.22], [x + d * 0.02, 2.02, -s * 0.16], 0.035, 0.03, 0xa87648, { up: [1, 0, 0], seed, grain: 1 });
    const h = [x + d * 0.03, 1.98, -s * 0.13];
    S.tube(arc([h[0], h[1] - 0.09, h[2] - s * 0.17], [h[0], h[1] + 0.07, h[2] - s * 0.03], [h[0], h[1] + 0.03, h[2] + s * 0.17], 4), (t) => 0.03 - Math.abs(t - 0.5) * 0.036, 0x9aa0ac, { sides: 5, seed });
  }
  // The lantern: a chain, a cage, a flame.
  for (let k = 0; k < 3; k++) S.tube([[0, 1.7 - k * 0.075, 0], [0, 1.64 - k * 0.075, 0]], k % 2 ? 0.012 : 0.02, 0x3a3c43, { sides: 4, seed: k });
  S.tube([[0, 1.5, 0], [0, 1.44, 0], [0, 1.41, 0]], (t) => 0.035 + t * 0.09, 0x3a3c43, { sides: 6, rough: 0 });
  L.tube([[0, 1.41, 0], [0, 1.2, 0]], 0.082, (t, up, k, j) => (j % 2 ? 0xffd27a : 0xffb347), { sides: 6, rough: 0, seed: 1 });
  for (let k = 0; k < 6; k++) S.beam([Math.cos(k * 1.047) * 0.094, 1.19, Math.sin(k * 1.047) * 0.094], [Math.cos(k * 1.047) * 0.094, 1.42, Math.sin(k * 1.047) * 0.094], 0.018, 0.018, 0x3a3c43, { grain: 1, seed: k });
  S.tube([[0, 1.2, 0], [0, 1.15, 0]], (t) => 0.11 - t * 0.03, 0x3a3c43, { sides: 6, rough: 0, cap: 0x2c2e34 });
  return partsOf(S, L);
}

/** A heap of loose ore for a pit's rim. */
export function buildOrePile(seed = 7) {
  const S = new Cutter();
  const L = new Cutter();
  heap(S, L, 0, 0, 0, [0.6, 0.48], 0.44, seed, 34);
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + seed;
    S.lump([Math.cos(a) * (0.64 + (k % 3) * 0.05), 0.025, Math.sin(a) * (0.52 + (k % 2) * 0.06)], [0.055, 0.045, 0.05], k % 3 ? 0x7d828b : metal(k % 2 ? ORES.copper : ORES.iron), { n: 6, seed: seed + k });
  }
  return partsOf(S, L);
}

