import { archRing, ashlar as laidRound, offset, wallRound } from './dwarfKit.js';
import { apex, clip, gothic, gothicPath, pane } from './drownedKit.js';
import { coneRoof, finial, flat, roundBattlement, roundCorbels, roundWall } from './falenstineKit.js';
import { blobby, shell } from './formKit.js';
import { Wall } from './houseKit.js';
import {
  ASH, BONE, GILT, JET, LEAF, MARBLE, OAK, RED, RUST, SILVER, SKIN, TAU, UP, VELVET, Z,
  ashlar, bloom, crescent, framed, go, h1, hash3, inlay, ivy, leaves, lerp3, litter, mix, mortar, moss, oblong, pick, pieces, shade, steps, string, sub, taper, trio, unit, wallOf,
} from './castleKit.js';

/** The stonework of Castle Sangrave: piers and columns, windows, walls and parapets, the doors, and what still stands out of the wood. */

/* ------------------------------------------------------------ piers and columns ------------------------------------------------------------ */

/** Round shafts in drums, one laid on another from y0 to y1, `r` thick at (x, z); only the turn from `a` minus to plus `half` of it shows. */
function drums(K, x, z, y0, y1, r, seed, { tones = ashlar(), row = 0.75, a = 0, half = 0.5, sides = 7 } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / row));
  for (let k = 0; k < n; k++) {
    const h = (y1 - y0) / n;
    K.turn([x, y0 + k * h, z], 'y', [[r * 0.985, 0.008], [r, h - 0.008, pick(tones, k, seed, Math.round(x * 9 + z * 31))]], { sides, from: a / TAU - half, to: a / TAU + half, stuff: SKIN.STONE });
  }
}
/** The ring of a square `hw` by `hd` for carved leaves: which way each looks, and how far out it stands. */
const square = (hw, hd) => (a) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [[c, 0, s], 1 / Math.max(Math.abs(c) / hw, Math.abs(s) / hd)];
};
/**
 * A pier of clustered shafts about (x, z), `hw` by `hd` across its halves: a stepped foot, a laid core with a round shaft
 * at each corner and down the middle of each face, ringed at `ring`, a capital of carved leaves, and a slab at `y1`.
 */
function clustered(K, x, z, hw, hd, y1, seed, { ramp = ASH, r = 0.27, ring = null, foot = 0.5, head = 0.75 } = {}) {
  const tones = ashlar(ramp);
  K.of(SKIN.STONE);
  string(K, hw * 2 - 0.1, hd * 2 - 0.1, 0, foot, 0.05, ramp[2], { x, z, slope: 0.12, under: false });
  string(K, hw * 2 - 0.36, hd * 2 - 0.36, foot, 0.22, 0.05, ramp[4], { x, z, slope: 0.6, under: false });
  const [y0, top] = [foot + 0.22, y1 - 0.25 - head];
  const [cw, cd] = [hw - 0.34, hd - 0.34];
  // The core shows as a strip on either side of each middle shaft.
  const n = Math.round((top - y0) / 0.75);
  for (let k = 0; k < n; k++) {
    const [a, b] = [y0 + ((top - y0) * k) / n, y0 + ((top - y0) * (k + 1)) / n];
    K.of(SKIN.STONE, 'x');
    for (const s of [-1, 1]) for (const q of [-1, 1]) {
      const c = () => pick(tones, k * 4 + q, seed, s + 7);
      K.next();
      K.face([[x + q * 0.06, a, z + s * cd], [x + q * cw, a, z + s * cd], [x + q * cw, b, z + s * cd], [x + q * 0.06, b, z + s * cd]], [0, 0, s], shade(c(), 0.82), { rims: [1, 1, 1, 0] });
      K.next();
      K.face([[x + s * cw, a, z + q * 0.06], [x + s * cw, a, z + q * cd], [x + s * cw, b, z + q * cd], [x + s * cw, b, z + q * 0.06]], [s, 0, 0], shade(c(), 0.82), { rims: [1, 1, 1, 0] });
    }
  }
  const at = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at.push([sx * cw, sz * cd, Math.atan2(sz, sx), 0.36]);
  for (const s of [-1, 1]) at.push([0, s * (hd - 0.3), (s * Math.PI) / 2, 0.3], [s * (hw - 0.3), 0, s > 0 ? 0 : Math.PI, 0.3]);
  for (const [px, pz, a, half] of at) {
    drums(K, x + px, z + pz, y0, top, r, seed, { tones, a, half });
    const o = { sides: 7, from: a / TAU - half, to: a / TAU + half, stuff: SKIN.STONE };
    K.turn([x + px, y0, z + pz], 'y', [[r * 1.42, 0], [r * 1.42, 0.07, ramp[3]], [r, 0.2, ramp[4]]], o);
    if (ring) K.turn([x + px, ring, z + pz], 'y', [[r, -0.16], [r * 1.26, -0.06, ramp[3]], [r * 1.26, 0.06, ramp[4]], [r, 0.16, ramp[4]]], o);
  }
  // The capital: a block that spreads, two rows of leaves curling off it, and the slab over them.
  const bell = [[top, cw + 0.16, cd + 0.16], [y1 - 0.25, hw - 0.12, hd - 0.12]].map(([y, a, b]) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => [x + p, y, z + q]));
  K.next();
  for (let k = 0; k < 4; k++) K.face([bell[0][k], bell[0][(k + 1) % 4], bell[1][(k + 1) % 4], bell[1][k]], sub(lerp3(bell[0][k], bell[0][(k + 1) % 4], 0.5), [x, top + 0.2, z]), ramp[1]);
  const m = Math.round((hw + hd) * 6);
  leaves(K, [x, top - 0.02, z], m, (hw + hd) * 0.5, head * 0.66, 0.15, ramp[3], { squash: square(hw - 0.16, hd - 0.16) });
  leaves(K, [x, top + head * 0.42, z], m, (hw + hd) * 0.5, head * 0.6, 0.12, ramp[4], { squash: square(hw - 0.12, hd - 0.12), spin: 0.5 });
  string(K, hw * 2 - 0.12, hd * 2 - 0.12, y1 - 0.25, 0.25, 0.06, ramp[4], { x, z, slope: 0.3, under: false });
}
/** An iron arm out of a wall at p along `n`, a pan on it `r` broad. */
function bracket(K, p, n, len, r = 0.13) {
  const a = go(p, n, len);
  K.bar(go(p, UP, -0.02), go(a, UP, -0.05), 0.05, 0.05, JET[3], { stuff: SKIN.IRON, skip: 'nf' });
  K.bar(go(p, UP, -0.34), go(a, UP, -0.07), 0.035, 0.04, JET[3], { stuff: SKIN.IRON, skip: 'nf' });
  K.turn(go(a, UP, -0.06), 'y', [[r * 0.4, 0], [r, 0.03, JET[4]], [r * 1.05, 0.07, JET[4]], [0, 0.05, JET[2]]], { sides: 8, stuff: SKIN.IRON });
}

/**
 * A pier of clustered shafts, `w` by `d` metres on the floor and `tall` to its capital. The ribs of the vault spring
 * from it and are cut off a stride out, so that what one looks down on is the star they make.
 */
export function buildPier(seed, w, d, tall = 7, { ribs = 0.9, lit = true, ramp = ASH } = {}) {
  const [K, G] = trio(seed);
  const [hw, hd] = [w / 2, d / 2];
  clustered(K, 0, 0, hw, hd, tall, seed, { ramp, ring: tall * 0.52 });
  // The springing: webs between eight ribs, each spreading as it rises.
  const spread = (t) => ribs * 1.12 * t ** 1.7;
  const [bw, bd] = [hw * 0.62, hd * 0.62];
  const N = 16;
  const at = (j, t, more = 0) => {
    const [f, q] = square(bw + spread(t) + more, bd + spread(t) + more)(Math.atan2(Math.sin((j / N) * TAU) * hd, Math.cos((j / N) * TAU) * hw));
    return [f[0] * q, tall + 1.5 * t, f[2] * q];
  };
  const M = 5;
  K.of(SKIN.STONE);
  for (let j = 0; j < N; j++) for (let k = 0; k < M; k++) {
    K.next();
    const P = [at(j, k / M), at(j + 1, k / M), at(j + 1, (k + 1) / M), at(j, (k + 1) / M)];
    K.face(P, sub(P[0], [0, P[0][1] + 0.7, 0]), ramp[1 + (k & 1)], { rims: [-1, 0, -1, 0] });
  }
  K.next();
  K.face(Array.from({ length: N }, (_, j) => at(j, 1)), UP, ramp[2]);
  for (let j = 0; j < N; j += 2) {
    const a = Math.atan2(at(j, 1)[2], at(j, 1)[0]);
    const s = [-Math.sin(a), 0, Math.cos(a)];
    const P = steps(M, (t) => [go(at(j, t, 0.16), s, -0.12), go(at(j, t, 0.16), s, 0.12), go(at(j, t, -0.04), s, 0.15), go(at(j, t, -0.04), s, -0.15)]);
    for (let k = 0; k < M; k++) {
      K.next();
      const [A, B] = [P[k], P[k + 1]];
      const out = [Math.cos(a), -0.5, Math.sin(a)];
      K.face([A[0], A[1], B[1], B[0]], out, ramp[4], { rims: [1, 1, 1, 1] });
      K.face([A[1], A[2], B[2], B[1]], s, ramp[3]);
      K.face([A[0], A[3], B[3], B[0]], go([0, 0, 0], s, -1), ramp[3]);
    }
    // Its cut end, and the line of it back to the boss.
    K.next();
    const y = tall + 1.5 + 0.035;
    const e = P[M];
    const r = [go([0, 0, 0], s, -0.15), go([0, 0, 0], s, 0.15)].map((p) => [p[0] + Math.cos(a) * 0.2, y, p[2] + Math.sin(a) * 0.2]);
    const top = (p) => [p[0], y, p[2]];
    K.of(SKIN.STONE, [Math.cos(a), 0, Math.sin(a)]).face([top(e[0]), top(e[1]), top(e[2]), r[1], r[0], top(e[3])], UP, ramp[4], { rims: [1, 0, 1, 0, 1, 0] });
    K.of(SKIN.STONE);
  }
  K.turn([0, tall + 1.48, 0], 'y', [[0.3, 0], [0.3, 0.08, ramp[4]], [0.2, 0.13, ramp[5]], [0, 0.13, ramp[4]]], { sides: 8, stuff: SKIN.STONE });
  // An iron bracket on the face that looks south, and one on either hand.
  if (lit) for (const s of [-1, 1]) for (const [p, n] of [[[s * 0.3, 2.68, hd - 0.12], Z], [[s * (hw - 0.12), 2.68, s * 0.1], [s, 0, 0]]]) {
    bracket(K, p, n, 0.2);
    taper(K, G, [p[0] + n[0] * 0.2, 2.68, p[2] + n[2] * 0.2], 0.4 + h1(s + n[0] * 3, seed) * 0.16, 0.06);
  }
  return pieces(K, G);
}

/** The foot of a pier and nothing over it, `w` by `d` metres. */
export function buildPlinth(w, d) {
  const [K] = trio(3);
  string(K, w - 0.1, d - 0.1, 0, 0.5, 0.05, ASH[2], { slope: 0.12, under: false });
  string(K, w - 0.36, d - 0.36, 0.5, 0.22, 0.05, ASH[4], { slope: 0.6, under: false });
  return pieces(K);
}

/** One of the ballroom's columns: pale marble with a gilded foot and head, a ring of candles burning on the top of it. */
export function buildColumn(seed, r = 0.74, tall = 5.6) {
  const [K, G] = trio(seed);
  const [w, M] = [r + 0.24, SKIN.MARBLE];
  string(K, w * 2 - 0.08, w * 2 - 0.08, 0, 0.2, 0.04, JET[2], { slope: 0.2, under: false, stuff: M });
  string(K, w * 2 - 0.16, w * 2 - 0.16, 0.2, 0.1, 0.04, GILT[3], { slope: 0.5, under: false, stuff: SKIN.BRASS });
  K.turn([0, 0.3, 0], 'y', [[r + 0.15, 0], [r + 0.19, 0.06, GILT[3]], [r + 0.15, 0.13, GILT[4]], [r + 0.02, 0.16, GILT[2]], [r - 0.01, 0.24, MARBLE[3], M], [r + 0.06, 0.29, MARBLE[4], M], [r + 0.05, 0.34, MARBLE[4], M], [r - 0.04, 0.37, MARBLE[4], M]], { sides: 18, stuff: SKIN.BRASS });
  // Twelve flutes, in drums; a grey vein in some.
  const [y0, y1, n] = [0.66, tall - 0.9, 4];
  const R = (y) => r - 0.02 - (y / tall) * 0.1;
  K.of(M, UP);
  for (let q = 0; q < n; q++) for (let k = 0; k < 12; k++) {
    const [a, b] = [y0 + ((y1 - y0) * q) / n, y0 + ((y1 - y0) * (q + 1)) / n];
    const p = (t, deep, y) => [Math.cos((t / 12) * TAU) * (R(y) - deep), y, Math.sin((t / 12) * TAU) * (R(y) - deep)];
    if (!k) K.next();
    const c = MARBLE[3 + (hash3(k, q, seed, 1912) > 0.55 ? 1 : 0)];
    for (const [t0, d0, t1, d1] of [[k + 0.08, 0, k + 0.5, 0.1], [k + 0.5, 0.1, k + 0.92, 0]]) K.face([p(t0, d0, a), p(t1, d1, a), p(t1, d1, b), p(t0, d0, b)], [Math.cos(((t0 + t1) / 24) * TAU), 0, Math.sin(((t0 + t1) / 24) * TAU)], d0 ? c : shade(c, 0.9), { rims: [1, 0, 1, 0], tones: [0.96, 1, 1, 0.96] });
    K.face([p(k - 0.08, 0, a), p(k + 0.08, 0, a), p(k + 0.08, 0, b), p(k - 0.08, 0, b)], p(k, 0, 0), shade(MARBLE[4], 1.02));
  }
  // The head: a gilt collar, two rows of leaves on a dark bell, a scroll at each corner, the slab.
  K.turn([0, tall - 0.92, 0], 'y', [[r - 0.1, 0], [r + 0.03, 0.04, GILT[4]], [r + 0.03, 0.1, GILT[3]], [r - 0.12, 0.14, GILT[2]], [r - 0.12, 0.46, GILT[1]], [r + 0.16, 0.74, GILT[2]]], { sides: 14, stuff: SKIN.BRASS });
  leaves(K, [0, tall - 0.8, 0], 8, r - 0.1, 0.34, 0.16, GILT[3], { stuff: SKIN.BRASS });
  leaves(K, [0, tall - 0.62, 0], 8, r - 0.06, 0.42, 0.22, GILT[4], { stuff: SKIN.BRASS, spin: 0.5 });
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    const on = (q, y) => [Math.cos(a) * q, tall + y, Math.sin(a) * q];
    K.line([on(r - 0.1, -0.7), on(r + 0.1, -0.4), ...steps(8, (t) => { const q = 0.15 * (1 - t * 0.75); const b = -t * 8 + 1.9; return on(w + 0.06 + Math.cos(b) * q, -0.36 + Math.sin(b) * q); })], (t) => 0.06 * (1 - t * 0.5), GILT[4], { sides: 4, stuff: SKIN.BRASS });
  }
  string(K, w * 2 - 0.1, w * 2 - 0.1, tall - 0.2, 0.2, 0.05, GILT[4], { slope: 0.3, stuff: SKIN.BRASS });
  K.next();
  K.of(M).face([[-w + 0.1, tall + 0.004, -w + 0.1], [-w + 0.1, tall + 0.004, w - 0.1], [w - 0.1, tall + 0.004, w - 0.1], [w - 0.1, tall + 0.004, -w + 0.1]], UP, MARBLE[4], { rims: [1, 1, 1, 1] });
  for (let k = 0; k < 8; k++) taper(K, G, [Math.cos(k * 0.7854) * 0.62, tall, Math.sin(k * 0.7854) * 0.62], 0.28 + h1(k, seed) * 0.26, 0.052);
  K.turn([0, tall, 0], 'y', [[0.26, 0], [0.2, 0.06, GILT[3]], [0.1, 0.1, GILT[2]], [0.23, 0.22, GILT[3]], [0.27, 0.34, GILT[4]], [0.2, 0.47, GILT[4]], [0.06, 0.53, GILT[4]], [0, 0.66, GILT[5]]], { sides: 12, stuff: SKIN.BRASS });
  return pieces(K, G);
}

/** A clustered shaft against a wall, `tall` to its capital, the first of a rib leaning out over the room. */
export function buildShaft(seed, tall = 5.4, ramp = ASH) {
  const [K] = trio(seed);
  const tones = ashlar(ramp);
  const S = SKIN.STONE;
  K.box(-0.72, 0, -0.35, 0.72, 0.42, 0.7, ramp[2], { stuff: S, skip: 'na' });
  K.hexa([[-0.72, 0.42, -0.35], [0.72, 0.42, -0.35], [0.72, 0.42, 0.7], [-0.72, 0.42, 0.7], [-0.62, 0.5, -0.35], [0.62, 0.5, -0.35], [0.62, 0.5, 0.6], [-0.62, 0.5, 0.6]], shade(ramp[2], 1.1), { skip: 'na', stuff: S });
  K.box(-0.62, 0.5, -0.35, 0.62, 0.66, 0.6, ramp[4], { stuff: S, skip: 'na' });
  const top = tall - 0.7;
  for (const [x, z, r, a, half] of [[-0.36, 0.06, 0.2, Math.PI * 0.75, 0.34], [0.36, 0.06, 0.2, Math.PI * 0.25, 0.34], [0, 0.2, 0.3, Math.PI / 2, 0.27]]) {
    drums(K, x, z, 0.66, top, r, seed, { tones, a, half });
    const o = { sides: 7, from: a / TAU - half, to: a / TAU + half, stuff: S };
    K.turn([x, 0.66, z], 'y', [[r * 1.36, 0], [r * 1.36, 0.07, ramp[4]], [r, 0.18, ramp[4]]], o);
    K.turn([x, 2.1, z], 'y', [[r, -0.14], [r + 0.07, -0.05, ramp[3]], [r + 0.07, 0.05, ramp[4]], [r, 0.14, ramp[4]]], o);
  }
  for (const s of [-1, 1]) K.box(s * 0.56, 0.66, -0.35, s * 0.2, top, 0.02, shade(ramp[1], 1.1), { stuff: S, skip: 'nfa' });
  // The capital against the wall: a spreading block with leaves on its three sides.
  K.hexa([[-0.46, top, -0.35], [0.46, top, -0.35], [0.46, top, 0.4], [-0.46, top, 0.4], [-0.7, tall, -0.35], [0.7, tall, -0.35], [0.7, tall, 0.72], [-0.7, tall, 0.72]], ramp[1], { skip: 'naf', stuff: S });
  const side = (x, z, f, y, h, o, c) => leaves(K, [x, y, z], 1, 0.36, h, o, c, { squash: () => [f, 0], wide: 0.2 });
  for (let k = 0; k < 4; k++) side(-0.42 + k * 0.28, 0.42, Z, top - 0.02, 0.44, 0.14, ramp[3]);
  for (let k = 0; k < 3; k++) side(-0.42 + k * 0.42, 0.56, Z, top + 0.28, 0.46, 0.16, ramp[4]);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) side(s * (0.48 + k * 0.08), -0.02 + k * 0.3, [s, 0, 0], top + k * 0.24, 0.44, 0.14, ramp[3 + k]);
  K.box(-0.86, tall, -0.35, 0.86, tall + 0.2, 0.92, ramp[4], { stuff: S, skip: 'a' });
  // The rib, cut off a stride out: a broad back with a roll along it.
  const rib = steps(6, (t) => [0.45 + t ** 1.8, tall + 0.2 + t * 1.1]);
  const back = steps(6, (t) => [Math.max(-0.35, t * 1.1 * 0.62 - 0.5), tall + 0.2 + t * 1.1]);
  for (let k = 0; k < 6; k++) {
    K.next();
    const [a, b, c, d] = [rib[k], rib[k + 1], back[k + 1], back[k]];
    for (const s of [-1, 1]) K.of(S).face([a, b, c, d].map(([z, y]) => [s * 0.24, y, z]), [s, 0, 0], ramp[2], { rims: [1, 0, 0, 0] });
    for (const [x0, x1, e, col] of [[-0.24, -0.1, 0, ramp[3]], [-0.1, 0.1, 0.07, ramp[4]], [0.1, 0.24, 0, ramp[3]]]) K.face([[x0, a[1], a[0] + e], [x1, a[1], a[0] + e], [x1, b[1], b[0] + e], [x0, b[1], b[0] + e]], [0, -0.7, 1], col, { rims: [0, 1, 0, 1] });
  }
  const e = [rib[6], back[6]];
  K.next();
  K.face([[-0.24, e[0][1], e[1][0]], [0.24, e[0][1], e[1][0]], [0.24, e[0][1], e[0][0]], [0.1, e[0][1], e[0][0] + 0.07], [-0.1, e[0][1], e[0][0] + 0.07], [-0.24, e[0][1], e[0][0]]], UP, ramp[4], {});
  return pieces(K);
}

/* ------------------------------------------------------------ windows ------------------------------------------------------------ */

/** What a pane is lit with: the moon behind plain glass, or a colour of the chapel's. */
const PANES = [[0x6f9ade, 0x5a82c8, 0x89b0ea, 0x4c70b4], [0xa8283c, 0x5a3c9c, 0xc8862c, 0x3a64b0], [0x5c86b4, 0xa8283c, 0x4a6ca0, 0x7aa0cc]];
/** A lancet window with the moon behind it, from the sill up. `kind` 0 plain, 1 stained, 2 plain with the house's rose in it. */
export function buildLancet(kind = 0, seed = 1, tall = 4.6) {
  const [K, G] = trio(seed * 3 + kind);
  const [w, bend, foot] = [0.82, 1.9, 0.8];
  const spring = tall - 1.5;
  const path = gothicPath(w, spring, bend, { jamb: 4, n: 5, y0: foot });
  // Dressed stones round it, and inside them a chamfer down to the glass.
  archRing(K, path, 0.3, -0.1, 0.28, [ASH[3], ASH[3], ASH[2], ASH[4]], { proud: 0.02, gap: 0.004 });
  const inn = offset(path, -0.07);
  K.next();
  K.of(SKIN.STONE);
  for (let k = 0; k < path.length - 1; k++) K.face([[...path[k], 0.16], [...path[k + 1], 0.16], [...inn[k + 1], -0.02], [...inn[k], -0.02]], [0, 0, 1], ASH[4]);
  K.hexa([[-1.16, 0.5, -0.3], [1.16, 0.5, -0.3], [1.16, 0.5, 0.42], [-1.16, 0.5, 0.42], [-1.1, 0.8, -0.3], [1.1, 0.8, -0.3], [1.1, 0.72, 0.38], [-1.1, 0.72, 0.38]], ASH[4], { skip: 'an', stuff: SKIN.STONE });
  // The leads, and in them quarries of old glass; iron bars across at every ell.
  const field = [...inn.slice(0, 1), ...inn.slice(4, 15), ...inn.slice(-1)];
  K.next();
  K.of(SKIN.IRON).face(field.map(([x, y]) => [x, y, -0.05]), Z, JET[1]);
  const [rx, ry, rr] = [0, spring - 0.1, 0.55];
  const tones = PANES[kind];
  const [pw, ph] = kind === 1 ? [0.44, 0.62] : [0.38, 0.56];
  const top = spring + apex(w, bend);
  for (let j = 0; foot + (j * ph) / 2 < top + ph / 2; j++) for (let i = -3; i <= 3; i++) {
    const [x, y] = [(i + (j % 2) / 2) * pw, foot + (j * ph) / 2];
    if (Math.abs(x) > w + pw / 2 || (kind && Math.hypot(x - rx, y - ry) < rr * 1.02)) continue;
    const c = kind === 1 ? tones[Math.floor(h1(j, seed, Math.abs(i * 2 + (j % 2))) * 4)] : tones[Math.floor(h1(j, seed, i + 9) * (kind ? 4 : 3))];
    pane(G, clip([[x - pw / 2, y], [x, y - ph / 2], [x + pw / 2, y], [x, y + ph / 2]], field), -0.03, shade(c, 0.86 + ((y - foot) / (top - foot)) * 0.26), 0.02);
  }
  if (kind) {
    K.next();
    K.face(Array.from({ length: 12 }, (_, k) => [rx + Math.cos((k / 12) * TAU) * rr, ry + Math.sin((k / 12) * TAU) * rr, -0.02]), Z, JET[1]);
    for (const [m, a, b, c] of [[6, 0.34, 0.5, 0x9c1428], [5, 0.18, 0.31, 0xd83048]]) for (let k = 0; k < m; k++) {
      const at = (t, q) => [rx + Math.cos(((k + t) / m) * TAU + q * 2) * q, ry + Math.sin(((k + t) / m) * TAU + q * 2) * q];
      pane(G, [at(0.05, a), at(0.05, b), at(0.5, b * 1.04), at(0.95, b), at(0.95, a)], -0.005, c, 0.008);
    }
    pane(G, Array.from({ length: 6 }, (_, k) => [rx + Math.cos((k / 6) * TAU) * 0.15, ry + Math.sin((k / 6) * TAU) * 0.15]), -0.005, 0xffc0a0, 0);
  }
  for (let y = foot + 0.7; y < top - 0.3; y += 0.7) {
    const e = gothic(w, y - spring, bend) - 0.05;
    for (const [a, b] of kind && Math.abs(y - ry) < rr ? [[-e, -Math.sqrt(rr * rr - (y - ry) ** 2)], [Math.sqrt(rr * rr - (y - ry) ** 2), e]] : [[-e, e]]) if (b - a > 0.05) K.bar([a, y, 0.01], [b, y, 0.01], 0.045, 0.05, JET[2], { stuff: SKIN.IRON, skip: 'nf' });
  }
  return pieces(K, G);
}

/** The chapel's rose, `r` metres across half of it: twelve lights of coloured glass about a red heart, in dark stone. Its middle is at y 0; faces +z. */
export function buildRoseWindow(r = 2.7) {
  const [K, G] = trio(11);
  const glass = [0xb02840, 0x5a3cb0, 0x2c5cc0, 0xd08a2c, 0x8c2c80, 0x3a86c8];
  const on = (q, t, z) => [Math.cos(t * TAU) * q, Math.sin(t * TAU) * q, z];
  const S = { stuff: SKIN.STONE };
  // Two orders of stones round it.
  for (const [q0, q1, z0, z1, n, c] of [[r + 0.02, r + 0.36, -0.3, 0.12, 24, [ASH[4], ASH[3], ASH[4]]], [r - 0.12, r + 0.1, -0.1, 0.28, 36, [ASH[3], ASH[4], ASH[3]]]]) for (let k = 0; k < n; k++) {
    const [a, b] = [(k + 0.02) / n, (k + 0.98) / n];
    const col = pick(c, k, n);
    K.next();
    K.of(SKIN.STONE, on(1, (a + b) / 2 + 0.25, 0));
    K.face([on(q0, a, z1), on(q1, a, z1), on(q1, b, z1), on(q0, b, z1)], Z, col, { rims: [1, 1, 1, 1] });
    K.face([on(q1, a, z1), on(q1, b, z1), on(q1, b, z0), on(q1, a, z0)], on(1, (a + b) / 2, 0), col, { rims: [1, 1, 0, 1] });
    if (z1 > 0.2) K.face([on(q0, a, z1), on(q0, b, z1), on(q0, b, z0), on(q0, a, z0)], on(-1, (a + b) / 2, 0), shade(col, 0.8));
  }
  // The field between the lights, deep blue, in small panes.
  K.next();
  K.of(SKIN.IRON).face(Array.from({ length: 36 }, (_, k) => on(r - 0.02, k / 36, -0.03)), Z, JET[1]);
  for (let k = 0; k < 12; k++) for (const s of [-1, 1]) {
    const m = (k + 0.5) / 12;
    pane(G, [on(1.56, m + s * 0.004, 0), on(1.5, m + s * 0.038, 0), on(1.86, m + s * 0.024, 0)].map((p) => p.slice(0, 2)), -0.01, 0x34307c, 0.02);
    pane(G, [on(2.14, m + s * 0.004, 0), on(2.24, m + s * 0.022, 0), on(2.56, m + s * 0.036, 0), on(2.56, m + s * 0.004, 0)].map((p) => p.slice(0, 2)), -0.01, s > 0 ? 0x3c3890 : 0x34307c, 0.02);
  }
  for (let k = 0; k < 12; k++) {
    const t = k / 12;
    // The long lights about the heart, in two lengths.
    const long = (a, b, wa, wb, c, z) => pane(G, [on(a, t - wa), on(b, t - wb), on(b, t + wb), on(a, t + wa)].map((p) => p.slice(0, 2)), z, c, 0.015);
    long(0.66, 0.94, 0.026, 0.031, glass[(k + 3) % 6], 0);
    long(0.98, 1.4, 0.032, 0.035, glass[k % 6], 0);
    // A roundel at the end of each: a petal ring, a pale eye.
    const c = on(2.02, t);
    const deep = glass[(k + 1) % 2 ? 0 : 2];
    for (let q = 0; q < 6; q++) {
      const at = (a, e) => [c[0] + Math.cos((a / 6 + t) * TAU) * e, c[1] + Math.sin((a / 6 + t) * TAU) * e];
      pane(G, [at(q, 0.17), at(q, 0.37), at(q + 0.5, 0.41), at(q + 1, 0.37), at(q + 1, 0.17)], 0, shade(deep, q % 2 ? 1 : 1.24), 0.012);
    }
    pane(G, Array.from({ length: 6 }, (_, q) => [c[0] + Math.cos(((q + 0.5) / 6 + t) * TAU) * 0.14, c[1] + Math.sin(((q + 0.5) / 6 + t) * TAU) * 0.14]), 0, 0xffc8a0, 0);
    K.turn([c[0], c[1], -0.06], 'z', [[0.38, 0], [0.4, 0.2, ASH[3]], [0.44, 0.24, ASH[4]], [0.48, 0.2, ASH[4]], [0.5, 0, ASH[3]]], { sides: 14, ...S });
    // Little shafts between them, each with its foot and head.
    const m = t + 1 / 24;
    K.turn(on(0.6, m, 0.1), on(1, m, 0), [[0.09, 0], [0.09, 0.07, ASH[4]], [0.055, 0.12, ASH[3]], [0.05, 0.78, ASH[3]], [0.1, 0.92, ASH[4]], [0.1, 0.98, ASH[4]]], { sides: 6, ...S });
  }
  for (const [q, w] of [[1.52, 0.06], [0.58, 0.075]]) K.turn([0, 0, -0.06], 'z', [[q - w, 0], [q - w * 0.7, 0.22, ASH[3]], [q + w * 0.7, 0.22, ASH[4]], [q + w, 0, ASH[3]]], { sides: 24, ...S, smooth: false });
  for (let k = 0; k < 8; k++) {
    const at = (a, e) => on(e, (k + a) / 8 + e * 0.12).slice(0, 2);
    pane(G, [at(0, 0.24), at(0, 0.46), at(0.5, 0.5), at(1, 0.46), at(1, 0.24)], 0.02, k % 2 ? 0xe83c4c : 0xc82c40, 0.014);
  }
  G.orb([0, 0, 0], [0.22, 0.22, 0.12], 0xffd8b0, { rows: 4, sides: 10, stuff: SKIN.BARE });
  return pieces(K, G);
}

/* ------------------------------------------------------------ walls ------------------------------------------------------------ */

/** A metre of low parapet along a drop: its outer side is +z. `kind` 1 has a ball on it, 2 has lost its coping. */
export function buildKerb(kind = 0, seed = 1) {
  const [K] = trio(seed * 5 + kind);
  const c = ASH[2 + (h1(kind, seed) > 0.5 ? 1 : 0)];
  const S = SKIN.STONE;
  K.of(S, 'x');
  if (kind === 2) {
    // What is left where the coping broke away.
    K.hexa([[-0.5, 0, -0.18], [0.5, 0, -0.18], [0.5, 0, 0.2], [-0.5, 0, 0.2], [-0.5, 0.3, -0.18], [0.5, 0.14, -0.18], [0.5, 0.18, 0.2], [-0.5, 0.24, 0.2]], c, { skip: 'n' });
    K.hexa([[-0.44, 0.2, -0.12], [0.02, 0.2, -0.12], [0.06, 0.18, 0.12], [-0.4, 0.2, 0.14], [-0.4, 0.33, -0.06], [-0.1, 0.27, -0.08], [-0.04, 0.24, 0.06], [-0.38, 0.29, 0.1]], ASH[3], { skip: 'n' });
    return pieces(K);
  }
  K.box(-0.5, 0, -0.17, 0.5, 0.3, 0.18, c, { skip: 'nf' });
  K.hexa([[-0.5, 0.3, -0.2], [0.5, 0.3, -0.2], [0.5, 0.3, 0.2], [-0.5, 0.3, 0.2], [-0.5, 0.42, -0.14], [0.5, 0.42, -0.14], [0.5, 0.42, 0.14], [-0.5, 0.42, 0.14]], ASH[4], { skip: 'n' });
  if (kind === 1) {
    string(K, 0.3, 0.3, 0.42, 0.16, 0.05, ASH[3], { under: false });
    K.turn([0, 0.58, 0], 'y', [[0.14, 0], [0.08, 0.05, ASH[3]], [0.15, 0.12, ASH[2]], [0.2, 0.24, ASH[3]], [0.17, 0.36, ASH[4]], [0.06, 0.44, ASH[4]], [0, 0.45, ASH[4]]], { sides: 9, stuff: S });
  }
  return pieces(K);
}

/** Two metres of wall two metres thick, along x, battlements on it. `end` 1 finishes it with a taller block at +x. */
export function buildRampart(seed = 1, end = 0) {
  const [K] = trio(seed);
  const S = SKIN.STONE;
  string(K, 1.96, 2 - 0.14, 0, 0.35, 0.03, ASH[2], { slope: 0.3, under: false });
  wallOf(K, -1, 0.35, -0.86, 1, 2.5, 0.86, seed, { lift: 1, row: 0.54, long: 1 });
  // The walk along the top, and what a man could stand behind.
  K.box(-1, 2.5, -1.1, 1, 2.68, 1.1, ASH[4], { stuff: S, grain: 'z', skip: 'f' });
  for (let k = 0; k < 3; k++) K.box(-1 + k * 0.667 + 0.008, 2.68, -1.1, -1 + (k + 1) * 0.667 - 0.008, 2.72, 1.1, ASH[3 + (k + seed) % 2], { stuff: S, grain: 'z', skip: 'nbd' });
  for (const s of [-1, 1]) {
    const z = s * 0.86;
    if (end) K.box(-1, 2.72, z - 0.18, -0.2, 3, z + 0.18, ASH[3], { stuff: S, skip: 'nb' });
    else {
      K.box(-1, 2.72, z - 0.18, 1, 3, z + 0.18, ASH[3], { stuff: S, skip: 'n' });
      K.box(-0.62, 3, z - 0.17, 0.38, 3.62, z + 0.17, pick(ashlar(ASH, 1), s, seed), { stuff: S, grain: 'x', skip: 'nf' });
      string(K, 1.04, 0.38, 3.6, 0.16, 0.05, ASH[5], { x: -0.12, z, slope: 0.7, under: false });
    }
  }
  if (end) {
    wallOf(K, -0.2, 2.72, -0.97, 0.97, 3.9, 0.97, seed + 3, { lift: 1, row: 0.6, long: 0.95 });
    string(K, 1.18, 2, 3.9, 0.2, 0.08, ASH[5], { x: 0.39, slope: 0.7, under: false });
  }
  for (let k = 0; k < 2; k++) {
    const x = (h1(k, seed) - 0.5) * 0.9 + (k ? 0.4 : -0.4);
    const h = 1.2 + h1(k, seed, 1) * 0.9;
    ivy(K, steps(4, (t) => [x + Math.sin(t * 4 + k + seed) * 0.12, 0.3 + t * h, 0.89]), Z, 13, seed + k * 7, { size: 0.24, wide: 0.16 });
  }
  return pieces(K);
}

/** The wall between two cells: two metres by five and as high as a grille, a lamp on the end that looks to +z. */
export function buildCellWall(seed = 1) {
  const [K, G] = trio(seed);
  string(K, 1.94, 4.94, 0, 0.4, 0.03, ASH[2], { slope: 0.25, under: false });
  wallOf(K, -0.9, 0.4, -2.44, 0.9, 4.5, 2.4, seed, { row: 0.68, long: 1.15 });
  string(K, 1.88, 4.88, 4.5, 0.25, 0.06, ASH[4], { slope: 0.4, under: false });
  for (let k = 0; k < 5; k++) K.hexa([[-0.62, 4.75], [0.62, 4.75], [0.62, 4.75], [-0.62, 4.75], [-0.5, 4.95], [0.5, 4.95], [0.5, 4.95], [-0.5, 4.95]].map(([x, y], i) => [x, y, -2.05 + k * 0.92 + (i % 4 > 1 ? (y > 4.8 ? 0.62 : 0.72) : y > 4.8 ? 0.08 : 0)]), ASH[2 + (k % 2)], { skip: 'n', stuff: SKIN.STONE });
  // Where the damp has come through.
  for (const s of [-1, 1]) K.bar([s * 0.935, 2.9, -1.4 + s], [s * 0.935, 0.5, -1.3 + s], 0.24, 0.006, shade(ASH[1], 0.8), { up: [1, 0, 0], to: [0.4, 1], stuff: SKIN.STONE, skip: 'nf' });
  bracket(K, [0, 2.24, 2.4], Z, 0.22, 0.17);
  taper(K, G, [0, 2.22, 2.62], 0.4, 0.085, { sides: 8 });
  return pieces(K, G);
}

/** Blocks come down out of the roof, ivy on them. Low enough to see over. */
export function buildFallen(seed = 1, w = 1.3) {
  const [K] = trio(seed);
  const S = SKIN.STONE;
  const tops = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 2.1 + seed;
    const o = k ? w * (0.36 + h1(k, seed) * 0.36) : 0;
    const [hx, hy, hz] = [0.32 + h1(k, seed, 1) * 0.26, 0.2 + h1(k, seed, 2) * 0.15, 0.25 + h1(k, seed, 3) * 0.18];
    const c = ASH[2 + Math.floor(h1(k, seed, 5) * 2.4)];
    const y = k ? 0 : 0.4;
    const at = [Math.cos(a) * o, y, Math.sin(a) * o * 0.7];
    const lie = { yaw: h1(k, seed, 4) * 3, pitch: (h1(k, seed, 6) - 0.5) * (k ? 0.5 : 0.24), roll: (h1(k, seed, 7) - 0.5) * (k ? 0.6 : 0.24) };
    K.in([at[0], y - (k ? 0.06 : 0), at[2]], lie, () => {
      K.of(S);
      // One corner of each is broken off; one was the foot of a rib, one a length of moulding.
      const e = 0.05;
      K.next();
      const P = [[-hx, -hz], [hx - 0.14, -hz], [hx, -hz + 0.16], [hx, hz], [-hx, hz]];
      const top = P.map(([x, z], i) => [x * 0.92, hy * 2 - (i === 1 || i === 2 ? 0.1 : 0), z * 0.92]);
      for (let i = 0; i < 5; i++) {
        const j = (i + 1) % 5;
        const out = [(P[i][0] + P[j][0]) / 2, 0, (P[i][1] + P[j][1]) / 2];
        const m = (q) => [P[q][0], top[q][1] - e, P[q][1]];
        K.face([[P[i][0], 0, P[i][1]], [P[j][0], 0, P[j][1]], m(j), m(i)], out, i === 1 ? shade(c, 1.12) : c, { rims: [0, 1, 1, 1] });
        K.face([m(i), m(j), top[j], top[i]], [out[0], 0.3, out[2]], shade(c, 1.1));
      }
      K.face(top, UP, shade(c, 1.06), { rims: [1, 1, 1, 1, 1] });
      if (k === 1) K.turn([-hx, hy * 2 - 0.03, 0], 'x', [[0.1, 0], [0.1, hx * 1.7, ASH[4]], [0, hx * 1.72, ASH[3]]], { sides: 8, stuff: S });
      if (k === 2) for (const s of [-1, 1]) K.box(-hx * 0.9, hy * 2 - 0.03, s * hz * 0.62 - 0.05, hx * 0.8, hy * 2 + 0.05, s * hz * 0.62 + 0.05, ASH[4], { stuff: S, skip: 'n' });
    });
    tops.push([at[0], y + hy * 2, at[2], hx]);
    if (k % 2 === 0) moss(K, [at[0] + 0.06, y + hy * 2 - 0.03, at[2]], Math.min(hx, hz) * 0.7, seed + k, 0.06);
  }
  // Chips of them about, and the ivy that found them.
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + seed * 1.3;
    const o = w * (0.62 + h1(k, seed, 8) * 0.44);
    const s = 0.07 + h1(k, seed, 9) * 0.09;
    K.chunk([Math.cos(a) * o, s * 0.4, Math.sin(a) * o * 0.72], [s * 1.3, s, s], ASH[2 + (k % 2)], { n: 5, seed: k + seed, stuff: S });
  }
  for (const k of [0, 1, 3]) {
    const [x, y, z, r] = tops[k];
    const a = k * 1.7 + seed;
    const f = [Math.cos(a), 0, Math.sin(a)];
    ivy(K, [[x - f[0] * r * 0.6, y + 0.05, z - f[2] * r * 0.6], [x, y + 0.07, z], [x + f[0] * r * 1.02, y + 0.02, z + f[2] * r * 1.02], [x + f[0] * r * 1.2, y * 0.5, z + f[2] * r * 1.2], [x + f[0] * r * 1.5, 0.05, z + f[2] * r * 1.5]], (p) => (p[1] > y ? UP : [f[0], 0.7, f[2]]), 11, seed + k, { size: 0.22, wide: 0.16 });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ the doors ------------------------------------------------------------ */

/** One leaf of a door `w` broad and `tall`: black oak in planks, iron strapped over it, a ring to pull. Hinged at x 0 and reaching to +x. */
export function buildDoorLeaf(w = 3.9, tall = 6.4, flip = false) {
  const [K] = trio(flip ? 5 : 3);
  // Two leaves make one pointed head between them.
  const head = (x) => tall - ((w - x) / w) ** 2 * 2.1;
  const W = SKIN.WOOD;
  K.of(W, UP);
  const n = 8;
  for (let k = 0; k < n; k++) {
    const [a, b] = [0.1 + ((w - 0.22) * k) / n, 0.1 + ((w - 0.22) * (k + 1)) / n];
    const c = OAK[1 + Math.floor(h1(k, flip ? 5 : 3) * 2.6)];
    const d = 0.1 + h1(k, 7, flip ? 1 : 2) * 0.03;
    K.next();
    K.hexa([[a, 0.06, -d], [b, 0.06, -d], [b, 0.06, d], [a, 0.06, d], [a, head(a) - 0.1, -d], [b, head(b) - 0.1, -d], [b, head(b) - 0.1, d], [a, head(a) - 0.1, d]], c, { skip: 'nfbd' });
  }
  // The frame they are nailed to: two stiles, a rail at the foot, and the curved head in lengths.
  K.box(0, 0.04, -0.17, 0.2, head(0.1), 0.17, OAK[4], { stuff: W, grain: 'y', skip: '' });
  K.box(w - 0.2, 0.04, -0.17, w, tall, 0.17, OAK[4], { stuff: W, grain: 'y', skip: '' });
  K.box(0.2, 0.06, -0.15, w - 0.2, 0.34, 0.15, OAK[3], { stuff: W, grain: 'x', skip: 'bd' });
  for (let k = 0; k < 5; k++) {
    const [a, b] = [(w * k) / 5, (w * (k + 1)) / 5];
    K.bar([a, head(a) - 0.12, 0], [b, head(b) - 0.12, 0], 0.32, 0.24, OAK[4], { stuff: W, up: UP, skip: 'nf' });
  }
  for (const s of [-1, 1]) {
    const z = s * 0.15;
    const o = { stuff: SKIN.IRON, up: [0, 0, s] };
    for (const y of [0.7, 2.6, 4.2]) {
      const l = w - 0.86;
      K.bar([0.02, y, z], [l, y, z], 0.24, 0.05, JET[4], { ...o, to: [0.8, 0.8], skip: 'n' });
      // It ends in a fleur: a spear and two curls.
      K.bar([l, y, z], [l + 0.46, y, z], 0.3, 0.05, JET[4], { ...o, to: [0.1, 0.6], skip: 'n' });
      for (const q of [-1, 1]) K.line([[l - 0.1, y, z + s * 0.01], [l + 0.06, y + q * 0.17, z + s * 0.02], [l + 0.2, y + q * 0.25, z + s * 0.02], [l + 0.14, y + q * 0.34, z + s * 0.01]], (t) => 0.034 - t * 0.014, JET[4], { sides: 4, stuff: SKIN.IRON });
      for (let k = 0; k < 6; k++) K.turn([0.16 + k * 0.52, y, z + s * 0.024], [0, 0, s], [[0.05, 0], [0.03, 0.03, SILVER[3]], [0, 0.036, SILVER[4]]], { sides: 5, stuff: SKIN.IRON });
    }
    // The ring, hung from a boss.
    K.turn([w - 0.42, 1.84, s * 0.11], [0, 0, s], [[0.13, 0], [0.12, 0.04, SILVER[2]], [0.05, 0.1, SILVER[3]], [0, 0.11, SILVER[4]]], { sides: 8, stuff: SKIN.BRASS });
    K.line(steps(12, (t) => [w - 0.42 + Math.sin(t * TAU) * 0.24, 1.58 + Math.cos(t * TAU) * 0.24, s * 0.22]), 0.038, SILVER[3], { sides: 5, stuff: SKIN.BRASS, ends: false });
    // Half of the house's crescent on each, thorned.
    const arc = (t, r) => [w - Math.sin(t * Math.PI) * r, 3.45 - Math.cos(t * Math.PI) * r, s * 0.17];
    for (let k = 0; k < 9; k++) {
      const [a, b] = [k / 9, (k + 1) / 9];
      const thin = (t) => 0.77 - 0.24 * Math.sin((0.12 + (1 - t) * 0.88) * Math.PI * 0.6) ** 0.8;
      K.next();
      K.of(SKIN.BRASS).face([arc(a, thin(a)), arc(b, thin(b)), arc(b, 0.77), arc(a, 0.77)].map((p) => go(p, [0, 0, s], 0.03)), [0, 0, s], SILVER[3], { rims: [1, 0, 1, 0] });
      K.face([arc(a, 0.77), arc(b, 0.77), go(arc(b, 0.77), [0, 0, s], 0.03), go(arc(a, 0.77), [0, 0, s], 0.03)], sub(arc((a + b) / 2, 1), [w, 3.45, s * 0.17]), SILVER[2]);
      if (k % 2 === 1) K.face([arc(a, 0.75), arc(b, 0.75), arc(b + 0.03, 1.02)].map((p) => go(p, [0, 0, s], 0.025)), [0, 0, s], SILVER[4]);
    }
  }
  return pieces(K);
}

/** A band of cut stones along a path, `wide` broad and from z0 to z1, both its faces dressed; `tone(k)` its shades. */
function band(K, path, wide, z0, z1, tone, { stuff = SKIN.STONE, inside = true, outside = true } = {}) {
  const out = offset(path, wide);
  K.of(stuff);
  for (let k = 0; k < path.length - 1; k++) {
    const g = 0.012 / Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]);
    const q = (P, t) => [P[k][0] + (P[k + 1][0] - P[k][0]) * t, P[k][1] + (P[k + 1][1] - P[k][1]) * t];
    const [a, b, c, d] = [q(path, g), q(path, 1 - g), q(out, 1 - g), q(out, g)];
    const n = [c[0] - b[0], c[1] - b[1], 0];
    const col = tone(k);
    const rims = [1, 1, 1, 1];
    K.next();
    for (const [z, s] of [[z1, 1], [z0, -1]]) K.face([[...a, z], [...b, z], [...c, z], [...d, z]], [0, 0, s], col, { rims });
    if (inside) K.face([[...a, z1], [...b, z1], [...b, z0], [...a, z0]], go([0, 0, 0], n, -1), shade(col, 0.9), { rims });
    if (outside) K.face([[...c, z1], [...d, z1], [...d, z0], [...c, z0]], n, col, { rims });
  }
  K.of();
}
/** What stands round a door in a hall: a clustered pier on either hand and a pointed arch between them, thorns and a socket for its eye at the head. `half` metres to the middle of each pier. */
export function buildGateway(half = 5.6) {
  const [K, G] = trio(9);
  const top = 9.4;
  const spring = 3.5;
  const inner = half - 0.9;
  const bend = 1.06;
  for (const s of [-1, 1]) {
    const cx = s * half;
    clustered(K, cx, 0, 1.12, 0.86, spring, 9 + s, { foot: 0.55, head: 0.6 });
    // A pinnacle over each: a square shaft with a gable to each side, then a spire with leaves up its edges.
    wallOf(K, cx - 0.5, spring, -0.5, cx + 0.5, 5.7, 0.5, 9 + s, { row: 0.72, long: 1, lift: 1 });
    string(K, 1, 1, 5.7, 0.2, 0.12, ASH[5], { x: cx });
    for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const P = (x, y, d) => [cx + a * d + b * x, y, b * d - a * x];
      K.next();
      K.of(SKIN.STONE).face([P(-0.5, 5.9, 0.56), P(0.5, 5.9, 0.56), P(0, 6.7, 0.56)], [a, 0, b], ASH[3], { rims: [1, 1, 1] });
      for (const q of [-1, 1]) K.bar(P(q * 0.58, 5.86, 0.52), P(0, 6.8, 0.52), 0.18, 0.1, ASH[5], { stuff: SKIN.STONE, up: UP, skip: 'n' });
    }
    K.turn([cx, 5.9, 0], 'y', [[0.66, 0], [0.34, 1.2, ASH[2]], [0.04, 2.36, ASH[3]]], { sides: 4, spin: 0.125, stuff: SKIN.STONE, smooth: false });
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) {
      const a = ((k + 0.5) / 4) * TAU;
      const t = 0.3 + j * 0.17;
      const p = [cx + Math.cos(a) * 0.62 * (1 - t), 5.9 + t * 2.4, Math.sin(a) * 0.62 * (1 - t)];
      K.bar(p, go(go(p, [Math.cos(a), 0, Math.sin(a)], 0.13), UP, 0.12), 0.12, 0.1, ASH[5], { stuff: SKIN.STONE, to: [0.5, 0.6], skip: 'n' });
    }
    finial(K, [cx, 0, 0], 8.16, 8.5, { r: 0.12, color: SILVER[3] });
    for (const z of [1, -1]) {
      bracket(K, [cx, 2.76, z * 0.7], [0, 0, z], 0.16, 0.18);
      taper(K, G, [cx, 2.74, z * 0.86], 0.5, 0.09, { sides: 8 });
    }
  }
  // The arch: cut stones in two orders, a roll along the inner edge, a hood over the outer.
  // Each half of it ends in the side of the key.
  const path = gothicPath(inner, spring, bend, { jamb: 0, n: 11, y0: spring });
  const crown = Math.sqrt((inner * bend) ** 2 - (0.84 + inner * (bend - 1)) ** 2);
  const right = [...path.slice(0, 12).filter(([x]) => x > 1.1), [0.84, spring + crown]];
  for (const half of [right, right.map(([x, y]) => [-x, y]).reverse()]) {
    band(K, half, 0.24, -0.6, 0.6, (k) => ASH[4 - (k % 2)], { outside: false });
    band(K, offset(half, 0.24), 0.66, -0.52, 0.52, (k) => pick([ASH[2], ASH[3], ASH[3]], k, 9), { inside: false, outside: false });
    band(K, offset(half, 0.88), 0.18, -0.62, 0.62, () => ASH[4]);
    for (const z of [-0.54, 0.54]) K.line(offset(half, 0.3).map(([x, y]) => [x, y, z]), 0.075, ASH[5], { sides: 5, stuff: SKIN.STONE, ends: false });
  }
  // Thorns of iron up the back of it, crooked, larger toward the head.
  const spine = offset(path, 1.04);
  for (let k = 1; k < spine.length - 1; k++) {
    if (Math.abs(k - (spine.length - 1) / 2) < 1.6) continue;
    const s = Math.sign(spine[k][0]);
    const [x, y] = spine[k];
    const n = unit([x, y - spring + 1, 0]);
    const l = 0.42 + (k % 2) * 0.16;
    K.line([[x, y - 0.06, 0], go([x, y, 0], n, l * 0.5), go(go([x, y, 0], n, l * 0.86), [-s * 0.3, 1, 0], l * 0.36), go(go([x, y, 0], n, l * 0.9), [-s, 1, 0], l * 0.62)], (t) => 0.085 * (1 - t) + 0.008, SILVER[2], { sides: 5, stuff: SKIN.IRON });
  }
  // The key of it: a ring of stone and silver for the red glass.
  const ky = spring + Math.sqrt((inner * bend) ** 2 - (inner * bend - inner) ** 2) + 0.55;
  K.turn([0, ky, -0.8], 'z', [[0.64, 0.3], [0.66, 0.02, SILVER[2]], [0.78, 0, SILVER[3]], [0.96, 0.06, SILVER[3]], [1, 0.2, JET[3], SKIN.STONE], [1, 1.4, JET[2], SKIN.STONE], [0.96, 1.54, SILVER[3]], [0.78, 1.6, SILVER[4]], [0.66, 1.58, SILVER[3]], [0.64, 1.3, SILVER[2]]], { sides: 20, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) K.disc([0, ky, s * 0.5], [0, 0, s], 0.66, JET[1], { sides: 20, stuff: SKIN.STONE });
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) {
    const a = ((k + 0.5) / 8) * TAU;
    K.turn([Math.cos(a) * 0.87, ky + Math.sin(a) * 0.87, s * 0.78], [0, 0, s], [[0.06, 0], [0, 0.09, SILVER[4]]], { sides: 4, stuff: SKIN.BRASS, smooth: false });
  }
  return { parts: pieces(K, G), eye: ky, top };
}

/** The doorway behind the high seat: seven metres of black stone in a pointed arch, lined with silver, a silver briar and the house's roses along it. Back to -z. */
export function buildFontDoor(half = 3) {
  const [K] = trio(12);
  const [spring, bend] = [2.8, 1.15];
  const path = gothicPath(half, spring, bend, { jamb: 4, n: 8 });
  const dark = ashlar(JET, 1);
  band(K, path, 0.24, -0.5, 0.4, () => SILVER[3], { stuff: SKIN.MARBLE, outside: false });
  band(K, offset(path, 0.24), 0.66, -0.44, 0.34, (k) => pick(dark, k, 12), { stuff: SKIN.MARBLE, inside: false, outside: false });
  band(K, offset(path, 0.9), 0.2, -0.5, 0.42, () => JET[4], { stuff: SKIN.MARBLE, inside: false });
  // A briar of silver along it, its thorns out by turns, and the house's roses.
  const mid = offset(path, 0.57);
  const cane = steps(66, (t) => {
    const q = t * (mid.length - 1);
    const i = Math.min(mid.length - 2, Math.floor(q));
    const [a, b] = [mid[i], mid[i + 1]];
    const n = unit([a[1] - b[1], b[0] - a[0], 0]);
    const p = go([a[0] + (b[0] - a[0]) * (q - i), a[1] + (b[1] - a[1]) * (q - i), 0.4], n, Math.sin(t * 34) * 0.16);
    return [p, n];
  });
  K.line(cane.map(([p]) => p), 0.035, SILVER[2], { sides: 4, stuff: SKIN.BRASS });
  cane.forEach(([p, n], k) => {
    if (k % 3 !== 1) return;
    const s = k % 2 ? 1 : -1;
    K.turn(p, go(go([0, 0, 0], n, s), Z, 0.4), [[0.035, 0], [0, 0.15, SILVER[3]]], { sides: 3, stuff: SKIN.BRASS, smooth: false });
  });
  for (let k = 0; k < 11; k++) {
    const q = ((k + 0.5) / 11) * 66;
    bloom(K, go(cane[Math.round(q)][0], Z, 0.05), Z, 0.23, k, { sepals: true });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ silver in stone ------------------------------------------------------------ */

/** A metre of silvered lip along a runnel, let in flush with the floor but for a finger: its outer side is +z. */
export function buildLip(kind = 0) {
  const [K] = trio(kind + 1);
  K.of(SKIN.BRASS, 'x');
  K.box(-0.5, 0, -0.1, 0.5, 0.13, 0.02, JET[3], { stuff: SKIN.STONE, skip: 'nc' });
  K.box(-0.5, 0, 0.02, 0.5, 0.17, 0.3, SILVER[2], { skip: 'nc' });
  K.hexa([[-0.5, 0, 0.3], [0.5, 0, 0.3], [0.5, 0, 0.42], [-0.5, 0, 0.42], [-0.5, 0.19, 0.3], [0.5, 0.19, 0.3], [0.5, 0.15, 0.4], [-0.5, 0.15, 0.4]], SILVER[3], { skip: 'n' });
  if (kind) K.turn([0, 0.16, 0.17], 'y', [[0.13, 0], [0.1, 0.03, SILVER[3]], [0.13, 0.08, SILVER[2]], [0.1, 0.14, SILVER[3]], [0, 0.17, SILVER[4]]], { sides: 9 });
  return pieces(K);
}

/** The false moon: a drum of silvered glass `r` across its half with a lamp in it that nobody trims, in a ring of silver thorns. Its middle is at y 0; faces +z. */
export function buildMoon(r = 2.4) {
  const [K, G] = trio(20);
  const dome = (x, y) => 0.5 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / (r * r))) * Math.min(1, r / 1.7 / 1.4);
  const N = 40;
  const P = (q, t) => { const [x, y] = [Math.cos(t * TAU) * q, Math.sin(t * TAU) * q]; return [x, y, dome(x, y)]; };
  const face = [0xf2f8ff, 0xecf4ff, 0xe6f0ff, 0xdce9fd, 0xcedff8, 0xb8cdee];
  const qs = [0, 0.3, 0.55, 0.75, 0.88, 0.96, 1].map((v) => v * r);
  for (let k = 0; k < 6; k++) for (let j = 0; j < N; j += k ? 1 : 2) {
    const w = k ? 1 : 2;
    G.face(k ? [P(qs[k], j / N), P(qs[k + 1], j / N), P(qs[k + 1], (j + w) / N), P(qs[k], (j + w) / N)] : [P(0, 0), P(qs[1], j / N), P(qs[1], (j + 1) / N), P(qs[1], (j + 2) / N)], Z, face[k]);
  }
  // Its seas, one lying over another, and the craters with their pale rims.
  const patch = (x, y, a, b, turn, c, up, salt, rough = 0.16) => {
    const m = 18;
    const at = (k, s) => {
      const t = (k / m) * TAU;
      const e = s * (1 + (hash3(k % m, salt, 3, 1980) - 0.5) * rough + Math.sin(t * 3 + salt) * rough * 0.7);
      const [u, v] = [Math.cos(t) * a * e, Math.sin(t) * b * e];
      const p = [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)].map((q) => q * r);
      const l = Math.hypot(...p);
      const q = l > r * 0.97 ? (r * 0.97) / l : 1;
      return [p[0] * q, p[1] * q, dome(p[0] * q, p[1] * q) + up];
    };
    for (let k = 0; k < m; k++) {
      G.face([at(k, 0.55), at(k, 1), at(k + 1, 1), at(k + 1, 0.55)], Z, c);
      G.face([at(0, 0), at(k, 0.55), at(k + 1, 0.55)], Z, c);
    }
  };
  [[-0.32, 0.34, 0.36, 0.27, 0.5], [0.2, 0.46, 0.24, 0.17, -0.3], [0.36, 0.12, 0.27, 0.22, 0.6], [-0.42, -0.16, 0.27, 0.34, 0.2], [0.02, -0.12, 0.19, 0.13, 0.9], [0.52, -0.3, 0.13, 0.18, 0]].forEach(([x, y, a, b, t], k) => {
    patch(x, y, a, b, t, 0xc2d5f4, 0.012, k + 1);
    patch(x + 0.03, y - 0.02, a * 0.66, b * 0.62, t + 0.2, 0x9fb9e4, 0.024, k + 11, 0.24);
  });
  [[0.04, -0.64, 0.085], [-0.2, -0.54, 0.05], [0.3, -0.6, 0.045], [-0.68, 0.14, 0.05], [0.1, 0.78, 0.05], [0.68, 0.36, 0.045], [-0.06, 0.16, 0.04]].forEach(([x, y, a], k) => {
    patch(x, y, a, a * 0.92, 0, 0xffffff, 0.034, k + 31, 0.06);
    patch(x + a * 0.12, y - a * 0.12, a * 0.7, a * 0.64, 0, 0xa8c0e8, 0.044, k + 31, 0.06);
  });
  // The ring that holds it.
  K.turn([0, 0, -0.3], 'z', [[r + 0.16, 0], [r + 0.2, 0.2, SILVER[2]], [r + 0.12, 0.42, SILVER[3]], [r - 0.02, 0.5, SILVER[4]], [r - 0.06, 0.4, SILVER[2]]], { sides: 40, stuff: SKIN.BRASS });
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU;
    const on = (q, b) => [Math.cos(b) * q, Math.sin(b) * q, -0.08];
    K.line([on(r + 0.1, a), on(r + 0.32, a + 0.03), on(r + (k % 2 ? 0.46 : 0.6), a + 0.11)], (t) => 0.13 * (1 - t) + 0.006, k % 2 ? SILVER[3] : SILVER[2], { sides: 5, stuff: SKIN.BRASS });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ what still stands out of the wood ------------------------------------------------------------ */

const SLATES = [0x4a5068, 0x424860, 0x363a50, 0x3e445a];
/** A round tower of the gatehouse, gone down to its upper windows and leaning `dx`, `dz` metres over its height: 3.4 m across its half, battlements round its head. `cap` 1 keeps the roof on. */
export function buildSunkTower(seed = 1, dx = 0.8, dz = -0.4, cap = 0) {
  const [K, G] = trio(seed);
  const [R, wall] = [3.3, 6.4];
  const dark = ashlar(JET, 1);
  const S = SKIN.STONE;
  K.footHigh = 1.6;
  for (const J of [K, G]) J.in([0, 0, 0], { pitch: dz / 9, roll: -dx / 9 }, () => {
    if (J === G) {
      for (let k = 0; k < 4; k++) {
        const f = flat([0, 0, 0], R + 0.045, (k / 4) * TAU, 1.04);
        const P = gothicPath(0.46, 2.3, 1.3, { jamb: 1, n: 4, y0: 0.7 });
        // Four lights to each, red, an iron cross between them.
        for (const [a, b, c, d] of [[-0.5, 0.6, -0.04, 1.62], [0.04, 0.6, 0.5, 1.62], [-0.5, 1.72, -0.04, 3.4], [0.04, 1.72, 0.5, 3.4]]) {
          const q = clip(P, [[a, b], [c, b], [c, d], [a, d]]);
          if (q) G.face(q.map(([x, y]) => f.at(0.52 + x, y, 0)), f.n, d > 2 ? 0xff5060 : RED);
        }
      }
      return;
    }
    const C = [0, 0, 0];
    K.turn(C, 'y', [[R + 0.34, -1.4], [R + 0.3, 0.36, ASH[2]], [R + 0.02, 0.56, ASH[3]]], { sides: 24, stuff: S });
    roundWall(K, C, R, 0.5, 3.42, { row: 0.73, long: 1.3, tones: dark, mortar: mortar(JET, 1), seed, out: 0.035 });
    roundWall(K, C, R, 3.76, wall, { row: 0.66, long: 1.3, tones: dark, mortar: mortar(JET, 1), seed: seed + 4, out: 0.035 });
    K.turn([0, 3.4, 0], 'y', [[R, 0], [R + 0.2, 0.08, ASH[2]], [R + 0.22, 0.24, ASH[3]], [R, 0.4, ASH[3]]], { sides: 24, stuff: S });
    for (let k = 0; k < 4; k++) {
      const f = flat([0, 0, 0], R - 0.02, (k / 4) * TAU, 1.04);
      K.in(f.at(0.52, 0, 0), Math.atan2(f.n[0], f.n[2]), () => {
        const path = gothicPath(0.46, 2.3, 1.3, { jamb: 2, n: 3, y0: 0.7 });
        K.next();
        K.of(SKIN.DARK).face(path.map(([x, y]) => [x * 1.1, y, 0.05]), Z, 0x0c0a10);
        K.of();
        archRing(K, path, 0.24, 0, 0.16, [ASH[3], ASH[2]], { proud: 0.02 });
        K.box(-0.8, 0.5, 0, 0.8, 0.7, 0.24, ASH[4], { stuff: S, skip: 'a' });
      });
    }
    // Corbels, a walk, and the teeth of it.
    K.turn(C, 'y', [[R - 0.02, wall], [R + 0.7, 7.38, JET[2]], [R + 0.8, 7.4, ASH[3]], [R + 0.82, 7.62, ASH[4]], [R + 0.76, 7.66, ASH[3]], [R + 0.76, 8.2, mix(JET[4], ASH[2], 0.5)]], { sides: 24, stuff: S });
    roundCorbels(K, C, R + 0.1, 7.4, { m: 24, w: 0.3, h: 0.86, out: 0.62, color: ASH[2] });
    if (!cap) {
      K.turn(C, 'y', [[R + 0.76, 8.2], [R + 0.36, 8.2, ASH[3]], [R + 0.36, 7.7, JET[3]], [0, 7.7, ASH[2]]], { sides: 24, stuff: S });
      roundBattlement(K, C, R + 0.76, 8.2, { m: 12, h: 1, thick: 0.4, share: 0.58, color: mix(JET[4], ASH[2], 0.5), cap: ASH[4] });
    } else {
      roundBattlement(K, C, R + 0.76, 8.2, { m: 12, h: 0.7, thick: 0.4, share: 0.58, color: mix(JET[4], ASH[2], 0.5), cap: ASH[4] });
      coneRoof(K, C, 8.5, R + 0.5, 14.1, { tones: SLATES, row: 0.5, wide: 0.62, seed, flare: 0.16, thick: 0.09, inner: R - 0.1 });
      finial(K, C, 14, 14.9, { r: 0.2, color: SILVER[2] });
    }
    // The wood has been at it: ivy up out of the leaves, thickest on the weather side.
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + h1(k, seed) * 0.5;
      const h = 1.4 + h1(k, seed, 1) * 4 * (0.6 + 0.4 * Math.cos(a - 2));
      const on = (t, e = 0.06) => { const b = a + Math.sin(t * 5 + k) * 0.09; return [Math.cos(b) * (R + e), 0.1 + t * h, Math.sin(b) * (R + e)]; };
      ivy(K, steps(6, (t) => on(t, t * h < 0.5 ? 0.36 : 0.08)), (p) => [p[0], 0, p[2]], 16 + Math.round(h * 6), seed * 9 + k, { size: 0.42, r: 0.05, wide: 0.42 });
    }
  });
  return pieces(K, G);
}

/** The front between the towers: seven metres of black wall, broken battlements on it, a rusted portcullis down in an arch filled with earth. Faces +z. */
export function buildSunkFront(seed = 1) {
  const [K] = trio(seed);
  const S = SKIN.STONE;
  const dark = ashlar(JET, 1);
  const bed = mortar(JET, 1);
  const [W, z1] = [4.6, 1.2];
  K.footHigh = 1.4;
  const path = gothicPath(3, 1.5, 1.4, { jamb: 3, n: 6, y0: -0.6 });
  wallRound(K, path, -W, W, -0.6, 6.6, z1, bed);
  const face = new Wall([-W, 0, z1], [1, 0, 0], W * 2);
  laidRound(K, face, 0, 6.6, dark, { row: 0.73, long: 1.35, out: 0.04, seed, arch: (y) => gothic(3.3, y - 1.5, 1.4) });
  K.stones([W, 0, z1], [0, 0, -2.7], [0, 6.6, 0], dark, { row: 0.73, long: 1.35, mortar: bed, ends: false, out: 0.04 });
  K.stones([-W, 0, -1.5], [0, 0, 2.7], [0, 6.6, 0], dark, { row: 0.73, long: 1.35, mortar: bed, ends: false, out: 0.04 });
  K.next();
  K.of(S).face([[W, 0, -1.5], [-W, 0, -1.5], [-W, 6.6, -1.5], [W, 6.6, -1.5]], [0, 0, -1], JET[2]);
  archRing(K, path, 0.5, 0.1, z1 + 0.14, [ASH[4], ASH[3], ASH[4]], { proud: 0.03 });
  // The way through is full of earth.
  K.next();
  K.of(SKIN.DARK).face(path.map(([x, y]) => [x, y, 0.12]), Z, 0x120f14);
  K.of(SKIN.EARTH);
  const soil = [0x2c2220, 0x382a24, 0x241c1c];
  const heap = (i, j) => { const x = -2.96 + i * 0.592; const t = j / 4; return [x, Math.max(-0.1, (2.9 + Math.sin(i * 1.7 + seed) * 0.24 - Math.abs(x) * 0.2) * (1 - t ** 1.2)), 0.14 + t * 1.5 + Math.sin(i * 2.3) * 0.06 * t]; };
  K.cloth(10, 4, heap, (i, j) => pick(soil, i, seed, j), { stuff: SKIN.EARTH, out: [0, 1, 1], thin: 0 });
  litter(K, 26, (k) => { const [i, j] = [h1(k, seed, 1) * 10, 1 + h1(k, seed, 2) * 3]; const p = heap(i, j); return [p[0], p[1] + 0.05, p[2] + 0.02]; }, seed, { size: 0.26 });
  // The portcullis, let down when the castle went and never got up again.
  const rust = (k, j) => (hash3(k, j, seed, 1992) > 0.6 ? RUST[3] : RUST[1 + (hash3(j, k, seed, 1993) > 0.4 ? 1 : 0)]);
  const over = (x) => { let y = 1.5; while (gothic(2.95, y - 1.5, 1.4) > Math.abs(x) && y < 6) y += 0.05; return y; };
  for (let k = 0; k < 7; k++) {
    const x = -2.7 + k * 0.9;
    const t = over(x);
    const n = 3;
    for (let j = 0; j < n; j++) K.bar([x, (t * j) / n - 0.05, 0.52], [x, (t * (j + 1)) / n - 0.05, 0.52], 0.16 + h1(j, k) * 0.03, 0.12, rust(k, j), { stuff: SKIN.IRON, up: Z, skip: 'nf' });
  }
  for (let j = 0; j < 5; j++) {
    const y = 0.7 + j * 1.05;
    const e = gothic(2.95, y - 1.5, 1.4);
    if (e < 0.4) continue;
    for (const [a, b] of [[-e, 0], [0, e]]) K.bar([a, y, 0.63], [b, y, 0.63], 0.2, 0.1, rust(j, a > -0.1 ? 9 : 10), { stuff: SKIN.IRON, up: Z, skip: 'nf' });
    for (let k = 0; k < 7; k++) if (Math.abs(-2.7 + k * 0.9) < e) K.turn([-2.7 + k * 0.9, y, 0.68], Z, [[0.075, 0], [0.04, 0.045, RUST[3]], [0, 0.05, RUST[3]]], { sides: 5, stuff: SKIN.IRON });
  }
  // The walk over it: a parapet with half its teeth gone, and the house's crescent under that.
  string(K, W * 2 - 0.1, 3.1, 6.6, 0.36, 0.12, ASH[4], { z: -0.1, slope: 0.3 });
  string(K, W * 2 - 0.1, 3, 6.96, 0.3, 0.08, ASH[3], { z: -0.1, slope: 0.2, under: false });
  K.stones([-W, 7.26, 1.6], [W * 2, 0, 0], [0, 0.54, 0], dark, { row: 0.54, long: 1.4, mortar: bed });
  K.box(-W, 7.26, 1.1, W, 7.8, 1.58, JET[4], { stuff: S, grain: 'x', skip: 'nc' });
  for (let k = 0; k < 6; k++) {
    if (k === 3) continue;
    const x = -4.4 + k * 1.55;
    if (k === 4) {
      K.hexa([[x, 7.8, 1.1], [x + 0.9, 7.8, 1.1], [x + 0.9, 7.8, 1.6], [x, 7.8, 1.6], [x + 0.04, 8.32, 1.12], [x + 0.6, 8, 1.12], [x + 0.72, 7.98, 1.56], [x + 0.02, 8.18, 1.56]], JET[4], { skip: 'n', stuff: S });
      continue;
    }
    K.box(x, 7.8, 1.1, x + 0.9, 8.72, 1.6, pick(ashlar(JET, 2), k, seed), { stuff: S, grain: 'x', skip: 'nf' });
    string(K, 0.94, 0.54, 8.7, 0.22, 0.06, ASH[4], { x: x + 0.45, z: 1.35, slope: 0.7 });
  }
  crescent(K, [0, 6.36, 1.38], [1, 0, 0], UP, 0.68, SILVER[4], { deep: 0.22, n: 12 });
  for (let k = 0; k < 6; k++) {
    const s = k % 2 ? 1 : -1;
    const x = s * (3.55 + h1(k, seed, 4) * 0.9);
    const h = 2.4 + h1(k, seed, 5) * 3.6;
    ivy(K, steps(6, (t) => [x + Math.sin(t * 6 + k) * 0.22 - s * t * 0.4, 0.1 + t * h, z1 + 0.09]), Z, 14 + Math.round(h * 5), seed * 5 + k, { size: 0.4, r: 0.045, wide: 0.42 });
  }
  return pieces(K);
}

/** A bat's face in black stone, its mouth a spout: 1.5 m broad, the lip at 1.9 m. Back to -z. */
export function buildSpout() {
  const [K, G] = trio(700);
  const S = SKIN.STONE;
  // The slab it is cut on, a border round a sunk field, its wings spread over that in low relief.
  K.box(-0.95, 1.1, -0.26, 0.95, 3.5, 0, ASH[3], { stuff: S, grain: 'x', skip: 'ac' });
  framed(K, oblong(0.95, 1.2, 2.3), [[0, 0], [0.05, 0.03, ASH[4]], [0.17, 0.03, ASH[4]], [0.21, -0.03, ASH[2]]], { stuff: S });
  K.next();
  K.face([[-0.75, 1.3, -0.03], [0.75, 1.3, -0.03], [0.75, 3.3, -0.03], [-0.75, 3.3, -0.03]], Z, ASH[2], { stuff: S });
  for (const s of [-1, 1]) {
    const tips = [[0.74, 3.0], [0.76, 2.3], [0.7, 1.7], [0.42, 1.36]];
    const W = [[0.2, 2.9], ...tips.flatMap((t, k) => (k < 3 ? [t, [(t[0] + tips[k + 1][0]) / 2 - 0.12, (t[1] + tips[k + 1][1]) / 2 + 0.04]] : [t])), [0.16, 1.9]];
    inlay(K, W.map(([x, y]) => [s * x, y]), (x, y) => [x, y, 0.012], Z, JET[3], { stuff: S });
    for (const t of tips) K.bar([s * 0.3, 2.5, 0.02], [s * t[0], t[1], 0.02], 0.055, 0.045, JET[4], { to: [0.4, 0.6], up: Z, stuff: S, skip: 'nfa' });
  }
  // The head: broad over the brow, drawn in to the muzzle, a ruff of cut fur about it.
  const hide = (n) => mix(JET[2], JET[4], Math.max(0, Math.min(1, 0.4 + n[1] * 0.5)));
  for (let k = 0; k < 13; k++) {
    const a = -0.5 + (k / 12) * (Math.PI + 1);
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const at = (r, z, e = 0) => [Math.cos(a + e) * r * 1.02, 2.34 + Math.sin(a + e) * r, z];
    K.next();
    K.of(S);
    for (const e of [-1, 1]) K.face([at(0.44, 0.34, 0.16 * e), at(0.46, 0.38), at(0.7 + (k % 2) * 0.05, 0.05)], [c - q * e, q + c * e, 0.9], JET[k % 2 ? 3 : 4]);
  }
  K.of();
  blobby(K, [0, 2.36, 0.14], [0.56, 0.52, 0.46], hide, { sides: 12, rows: 7, stuff: S, smooth: 0.7, bump: (d) => 1 + Math.max(0, d[2]) * (d[1] > 0.1 && d[1] < 0.6 && Math.abs(d[0]) > 0.25 ? 0.12 : 0) });
  blobby(K, [0, 2.15, 0.52], [0.34, 0.22, 0.42], hide, { sides: 10, rows: 5, from: 0.3, stuff: S, smooth: 0.8 });
  // The leaf of its nose, folded about a ridge.
  K.next();
  K.of(S);
  const [tip, ridge, root] = [[0, 2.7, 0.72], [0, 2.38, 0.98], [0, 2.2, 0.98]];
  for (const s of [-1, 1]) {
    const [w, b] = [[s * 0.15, 2.42, 0.84], [s * 0.17, 2.22, 0.88]];
    K.face([tip, ridge, w], [s, 0.4, 1], JET[5], { rims: [1, 0, 1] });
    K.face([ridge, root, b, w], [s, 0, 1], JET[4], { rims: [1, 1, 1, 0] });
    K.face([[s * 0.035, 2.24, 0.985], [s * 0.09, 2.25, 0.955], [s * 0.06, 2.31, 0.965]], Z, JET[0], { stuff: SKIN.DARK });
  }
  K.of();
  for (const s of [-1, 1]) {
    // Eyes under a scowl.
    G.in([s * 0.25, 2.52, 0.575], { yaw: s * 0.5, roll: s * 0.35 }, () => G.orb([0, 0, 0], [0.1, 0.062, 0.05], RED, { rows: 4, sides: 7, stuff: SKIN.BARE }));
    K.line([[s * 0.06, 2.5, 0.66], [s * 0.2, 2.62, 0.62], [s * 0.36, 2.7, 0.47], [s * 0.47, 2.72, 0.32]], (t) => 0.055 * (1.1 - t * 0.7), JET[4], { sides: 5, stuff: S, ends: false });
    // Ears like cupped leaves, ribbed within.
    const E = [[0.36, 2.72, 0.2, 0.13], [0.5, 2.98, 0.14, 0.23], [0.61, 3.26, 0.09, 0.19], [0.69, 3.5, 0.05, 0.1], [0.74, 3.7, 0.02, 0.004]];
    const ear = (i, j, back) => { const [x, y, z, w] = E[j]; const u = i - 1; return [s * (x + u * w * 0.95), y - u * w * 0.3, z + (u ? 0.06 : -0.06 - w * 0.3) + (back ? -0.05 : 0) + (u < 0 ? 0.04 : 0)]; };
    shell(K, 2, 4, (i, j) => ear(i, j, false), () => JET[1], { stuff: S, side: s, smooth: 0.5 });
    shell(K, 2, 4, (i, j) => ear(i, j, true), () => JET[4], { stuff: S, side: -s, smooth: 0.5 });
    for (const e of [0, 2]) shell(K, 1, 4, (i, j) => ear(e, j, i === 1), () => JET[5], { stuff: S, side: e ? s : -s, smooth: 0 });
    for (const [x, y, z, r, l] of [[0.17, 2.02, 0.84, 0.058, 0.34], [0.07, 2.03, 0.9, 0.03, 0.13]]) K.turn([s * x, y, z], [0, -1, 0.06], [[r, 0], [r * 0.7, l * 0.55, BONE[4]], [0, l, BONE[5]]], { sides: 5, stuff: SKIN.BONE });
  }
  // The mouth, and the lip the water leaves by.
  const lip = (e) => (i, j) => { const q = Math.PI + (i / 6) * Math.PI; const [z, y, w] = [[0.2, 1.96, 0.26], [0.7, 1.93, 0.26], [1.06, 1.88, 0.23]][j]; return [Math.cos(q) * (w + e), y + Math.sin(q) * (0.11 + e), z]; };
  shell(K, 6, 2, lip(0), () => VELVET[1], { stuff: S, side: 1, smooth: 0.8 });
  shell(K, 6, 2, lip(0.06), () => JET[3], { stuff: S, side: -1, smooth: 0.8 });
  shell(K, 6, 1, (i, j) => lip(j * 0.06)(i, 2), () => JET[5], { stuff: S, side: -1, smooth: 0 });
  for (const s of [-1, 1]) K.of(S).face([lip(0)(s < 0 ? 0 : 6, 0), lip(0)(s < 0 ? 0 : 6, 1), lip(0)(s < 0 ? 0 : 6, 2), lip(0.06)(s < 0 ? 0 : 6, 2), lip(0.06)(s < 0 ? 0 : 6, 1), lip(0.06)(s < 0 ? 0 : 6, 0)], UP, JET[5]);
  K.of();
  K.face([[-0.27, 1.9, 0.3], [0.27, 1.9, 0.3], [0.27, 2.1, 0.3], [-0.27, 2.1, 0.3]], Z, JET[0], { stuff: SKIN.DARK });
  // Where the water has run for three hundred years.
  inlay(K, [[-0.2, 1.62], [-0.05, 1.7], [0.16, 1.62], [0.12, 1.36], [0.03, 1.3], [-0.12, 1.33]], (x, y) => [x, y, -0.02], Z, LEAF[2], { stuff: SKIN.LEAF });
  return pieces(K, G);
}
