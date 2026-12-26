import { hash3 } from '../engine/voxel.js';
import { Joiner, SKIN, pieces, shade } from './joinery.js';
import { go, unit } from './cutKit.js';
import { IRON_DARK, ROPE_C, lantern } from './furnish.js';
import { tuft } from './gilantreKit.js';

/**
 * What people have raised or sown beside the roads of the open lands: rows of corn, bales, field walls, milestones and
 * the marks that lead over snow, sand, ash and jungle. They stand in their hundreds, so each is kept light.
 *
 * Metres, y up, each piece standing on y = 0 about its own middle.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
export const FIELDSTONE = [0x9a968c, 0x86847e, 0xaba698, 0x75757a, 0x8f8a7a, 0xb4ad9c];
const MOSS = [0x5f8a3c, 0x6f9c46, 0x4c7432];
const GRASS = [0x6a9a44, 0x7fae50, 0x5c8c3c];
const SNOW = [0xe4edf8, 0xf2f7fd, 0xd8e5f3];

/** A soft low heap round (x, z): a drift, blown sand, ash. */
function drift(K, x, z, r, h, tones, { seed = 1, sides = 9, stuff = SKIN.EARTH, y = -0.05 } = {}) {
  K.next();
  K.of(stuff);
  const at = (k, j) => {
    const a = (((j % sides) + (hash3(k, j % sides, seed, 720) - 0.5) * 0.5) / sides) * TAU;
    const t = [0, 0.5, 1][k] * (0.9 + hash3(k, j % sides, seed, 721) * 0.2);
    return [x + Math.cos(a) * r * t, y + [h, h * (0.56 + hash3(1, j % sides, seed, 722) * 0.24), 0][k], z + Math.sin(a) * r * t];
  };
  for (let j = 0; j < sides; j++) {
    const c = (k) => tones[Math.floor(hash3(k, j, seed, 723) * tones.length)];
    K.face([at(0, 0), at(1, j), at(1, j + 1)], UP, c(0));
    K.face([at(1, j), at(1, j + 1), at(2, j + 1), at(2, j)], UP, c(1));
  }
  K.of();
}

/** Moss grown over a stone's shoulder: a thin pad, thickest in the middle. */
export function moss(K, at, r, seed, tones = MOSS) {
  const n = 7;
  K.next();
  K.of(SKIN.LEAF);
  const p = (j) => {
    const a = (j / n) * TAU;
    const q = 0.75 + hash3(j % n, seed, 1, 724) * 0.4;
    return [at[0] + Math.cos(a) * r[0] * q, at[1] - (0.3 + hash3(j % n, seed, 2, 724) * 0.7) * r[1], at[2] + Math.sin(a) * r[2] * q];
  };
  for (let j = 0; j < n; j++) K.face([at, p(j), p(j + 1)], [p(j)[0] - at[0], r[0], p(j)[2] - at[2]], tones[(j + seed) % tones.length], { tones: [1.1, 0.9, 0.9] });
  K.of();
}

/** A stuffed pillow, its corners pinched. */
export function cushion(K, [x, y, z], [rx, h, rz], color) {
  K.cloth(6, 5, (i, j) => {
    const [u, v] = [(i / 6) * 2 - 1, (j / 5) * 2 - 1];
    const full = (1 - u ** 4) * (1 - v ** 4);
    return [x + u * rx * (1 - v * v * 0.08), y + h * Math.sqrt(full) - 0.01, z + v * rz * (1 - u * u * 0.12)];
  }, color, { out: [0, 1, 0], thin: 0 });
}

/* ------------------------------------------------ crops ------------------------------------------------ */

/** Two metres of one row of a crop, running along x: barley, wheat, maize, cabbage or beans. */
export function buildCropRow(kind, seed) {
  const K = new Joiner(seed * 71 + kind.length * 29);
  K.foot = kind === 'cabbage' ? 0.8 : 0.6;
  K.footHigh = kind === 'cabbage' || kind === 'beans' ? 0.2 : 0.5;
  const q = (i, k) => hash3(i, k, seed, 725 + kind.length);
  if (kind === 'barley' || kind === 'wheat') {
    const wheat = kind === 'wheat';
    const straw = wheat ? [0xd2a544, 0xdcb352, 0xc4963a] : [0xb9b04c, 0xc6ba5a, 0xa8a244];
    const [ear, tip] = wheat ? [0xe6a92e, 0xf4c654] : [0xc8bc54, 0xe4da88];
    K.of(SKIN.STRAW, UP);
    for (let i = 0; i < 18; i++) {
      // They stand two and three to a root.
      const [x, z] = [(Math.floor(i / 3) * 3 + 0.5 + (i % 3) * 0.8) * 0.113 - 1 + (q(i, 1) - 0.5) * 0.08, (q(Math.floor(i / 3), 2) - 0.5) * 0.24 + (q(i, 2) - 0.5) * 0.2];
      const h = 0.52 + q(i, 3) * 0.2;
      const a = 0.35 + (q(i, 4) - 0.5) * 1.9;
      const d = [Math.cos(a), 0, Math.sin(a)];
      const t = [x + d[0] * 0.09, h, z + d[2] * 0.09];
      const up = unit([t[0] - x, h + 0.05, t[2] - z]);
      K.turn([x, -0.05, z], up, [[0.027, 0], [0.017, h + 0.055, straw[i % 3]]], { sides: 3, spin: q(i, 6), grain: 'along', stuff: SKIN.STRAW });
      // The ear, bowed by its weight, drawn out into its beard.
      const f = unit([d[0] * (wheat ? 0.55 : 0.95), 1, d[2] * (wheat ? 0.55 : 0.95)]);
      K.turn(go(t, f, -0.02), f, [[0.02, 0], [wheat ? 0.068 : 0.056, 0.12, shade(ear, 0.92 + q(i, 5) * 0.14)], [0, wheat ? 0.36 : 0.44, tip]], { sides: 3, spin: q(i, 7), stuff: SKIN.STRAW });
    }
  } else if (kind === 'maize') {
    K.of(SKIN.LEAF);
    for (let i = 0; i < 5; i++) {
      const [x, z, h] = [0.2 + i * 0.42 - 1 + (q(i, 1) - 0.5) * 0.06, (q(i, 2) - 0.5) * 0.12, 1.15 + q(i, 3) * 0.33];
      K.next();
      K.turn([x, -0.05, z], 'y', [[0.05, 0], [0.026, h + 0.05, 0x78a848]], { sides: 4, spin: q(i, 4), stuff: SKIN.LEAF });
      // Long leaves that arch out and hang from their middle.
      for (let k = 0; k < 5; k++) {
        const a = k * 2.5 + i * 1.7 + q(i, 5);
        const d = [Math.cos(a), 0, Math.sin(a)];
        const y = 0.22 + k * h * 0.15;
        const l = 0.42 - Math.abs(k - 2) * 0.04;
        const [p0, p1, p2, p3] = [[0, 0], [0.42, 0.2], [0.8, 0.16], [1.1, -0.08]].map(([r, v]) => [x + d[0] * r * l, y + v * 0.9, z + d[2] * r * l]);
        const s = [-d[2], 0, d[0]];
        const c = [0x68a63e, 0x7cb84a, 0x589638][(k + i) % 3];
        const w = 0.062;
        K.next();
        K.face([go(p0, s, -w * 0.6), go(p0, s, w * 0.6), go(p1, s, w), go(p1, s, -w)], [-d[0] * 0.5, 1, -d[2] * 0.5], c);
        K.face([go(p1, s, -w), go(p1, s, w), go(p2, s, w * 0.75), go(p2, s, -w * 0.75)], UP, shade(c, 1.08));
        K.face([go(p2, s, -w * 0.75), go(p2, s, w * 0.75), p3], [d[0], 1, d[2]], shade(c, 1.14));
        K.face([go(p0, s, -w * 0.6), go(p0, s, w * 0.6), go(p1, s, w), go(p1, s, -w)], [d[0] * 0.5, -1, d[2] * 0.5], shade(c, 0.7));
        K.face([go(p1, s, -w), go(p1, s, w), p3], [0, -1, 0], shade(c, 0.7));
      }
      // The cob in its husk, and the tassel.
      const a = i * 2.1 + 0.6;
      const f = unit([Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45]);
      const c = [x + Math.cos(a) * 0.03, h * 0.5, z + Math.sin(a) * 0.03];
      K.turn(c, f, [[0.025, 0], [0.066, 0.1, 0xf2c637, SKIN.STRAW], [0, 0.29, 0xf6da6a, SKIN.STRAW]], { sides: 4, spin: 0.1, smooth: false });
      K.of(SKIN.STRAW);
      for (let k = 0; k < 3; k++) {
        const b = k * 2.1 + i;
        const e = [x + Math.cos(b) * 0.1, h + 0.17, z + Math.sin(b) * 0.1];
        for (const g of [-1, 1]) K.face([[x, h - 0.02, z], go(e, [-Math.sin(b), 0, Math.cos(b)], 0.032), go(e, [-Math.sin(b), 0, Math.cos(b)], -0.032)], [Math.cos(b) * -g, g, Math.sin(b) * -g], 0xdcb964);
      }
      K.of(SKIN.LEAF);
    }
  } else if (kind === 'cabbage') {
    K.of(SKIN.LEAF);
    for (let i = 0; i < 3; i++) {
      const [x, z, s] = [0.33 + i * 0.66 - 1 + (q(i, 1) - 0.5) * 0.1, (q(i, 2) - 0.5) * 0.1, 0.88 + q(i, 3) * 0.24];
      const tone = (i + seed) % 3 ? [0x6aa85a, 0x94c86e, 0xc4e498] : [0x5b4a7e, 0x7d62a0, 0xb494ce];
      for (let k = 0; k < 7; k++) {
        // An outer leaf, cupped, its lip rolled out.
        const a = (k / 7) * TAU + i;
        const p = (r, y, t) => [x + Math.cos(a + t) * r * s, y * s, z + Math.sin(a + t) * r * s];
        const [m, l] = [k % 2 ? 0.13 : 0.09, k % 2 ? 0.19 : 0.13];
        K.next();
        K.face([p(0.07, 0.02, 0), p(0.22, m, -0.46), p(0.22, m, 0.46)], [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4], tone[0], { tones: [0.8, 1, 1] });
        K.face([p(0.22, m, -0.46), p(0.22, m, 0.46), p(0.34, l, 0.26), p(0.36, l * 0.92, 0), p(0.34, l, -0.26)], [Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2], shade(tone[0], 1.12), { tones: [0.95, 0.95, 1.15, 1.15, 1.15] });
      }
      // Its heart, wrapped.
      K.next();
      K.turn([x, 0, z], 'y', [[0.12 * s, 0.02], [0.17 * s, 0.15 * s, tone[1], SKIN.LEAF], [0.1 * s, 0.27 * s, tone[2], SKIN.LEAF], [0, 0.31 * s, tone[2], SKIN.LEAF]], { sides: 5, spin: q(i, 6), smooth: false });
    }
  } else {
    // Beans: bushy plants, leaves held out by threes on every side, white and red in flower, pods hanging under.
    K.of(SKIN.LEAF);
    for (let i = 0; i < 6; i++) {
      const [x, z, h] = [0.17 + i * 0.31 - 1 + (q(i, 1) - 0.5) * 0.08, (q(i, 2) - 0.5) * 0.1, 0.26 + q(i, 3) * 0.17];
      K.turn([x, -0.04, z], 'y', [[0.02, 0], [0.012, h, 0x4a7a34]], { sides: 3, stuff: SKIN.LEAF });
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4 + i;
        const t = (k + 0.5) / 9;
        const r = 0.05 + (1 - t) * 0.09;
        const o = unit([Math.cos(a), 0.55 + t, Math.sin(a)]);
        tuft(K, [x + Math.cos(a) * r, h * (0.2 + t * 0.85), z + Math.sin(a) * r], 0.155, { n: 3, seed: k + i * 9 + seed, out: o, wide: 0.5, tones: [0x4c9a40, 0x62ae4c, 0x3f8838, 0x57a446] });
      }
      K.of(SKIN.LEAF);
      const b = i * 1.9;
      const c = [x + Math.cos(b) * 0.05, h + 0.02, z + Math.sin(b) * 0.05];
      if (i % 3 !== 2) K.turn(c, 'y', [[0.012, 0], [0.036, 0.03, i % 3 ? 0xd8503a : 0xf4f0e2], [0, 0.05, 0xfff8e8]], { sides: 3, smooth: false, stuff: SKIN.LEAF });
    }
  }
  K.of();
  return pieces(K);
}

/** A mown meadow's round bale, lying on its side: wound straw, two bands of twine, its ends coiled like a rope. */
export function buildHayRoll(seed) {
  const K = new Joiner(seed + 17);
  const [R, c, X] = [0.68, 0.64, 0.6];
  const straw = [0xd8ae52, 0xe2bd62, 0xc99c44];
  const n = 16;
  const o = [0, c, 0];
  K.of(SKIN.STRAW, 'round');
  // The side: drawn in at the twine.
  K.turn(o, 'x', [[R * 0.965, -X], [R, -X + 0.05, straw[0]], [R * 1.012, -0.38, straw[1]], [R * 0.975, -0.3, straw[2]], [R * 1.015, -0.2, straw[0]], [R * 1.02, 0.18, straw[1]], [R * 0.975, 0.3, straw[2]], [R * 1.012, 0.38, straw[0]], [R, X - 0.05, straw[1]], [R * 0.965, X, straw[0]]], { sides: n, grain: 'round', stuff: SKIN.STRAW });
  for (const x of [-0.3, 0.3]) K.turn(o, 'x', [[R * 0.97, x - 0.018], [R * 0.993, x, 0x8a6236], [R * 0.97, x + 0.018, 0x8a6236]], { sides: n, stuff: SKIN.ROPE });
  // The ends: windings that stand by turns a little out and a little in, packed straw behind them.
  for (const s of [-1, 1]) {
    K.disc([s * (X - 0.004), c, 0], [s, 0, 0], R * 0.965, shade(straw[2], 0.72), { sides: n });
    const turns = 5;
    for (let k = 0; k < turns; k++) {
      K.next();
      const [a, b] = [((k + 1) / turns) * R * 0.965, (k / turns) * R * 0.965];
      const at = (r, j, d) => [s * (X + d), c + Math.cos((j / n) * TAU) * r, Math.sin((j / n) * TAU) * r];
      for (let j = 0; j < n; j += 1) {
        const spiral = (v) => 1 - (((v % n) / n) * 0.9) / turns;
        const [ra, rb] = [k === turns - 1 ? [a, a] : [a * spiral(j) + 0.02, a * spiral(j + 1) + 0.02], [b * spiral(j), b * spiral(j + 1)]];
        K.face([at(ra[0], j, 0), at(ra[1], j + 1, 0), at(rb[1], j + 1, 0.022), at(rb[0], j, 0.022)], [s, 0, 0], shade(straw[(k + (j >> 2)) % 3], k % 2 ? 0.88 : 1), { tones: [0.72, 0.72, 1.06, 1.06] });
      }
    }
  }
  // Loose stalks along the top and the foot.
  for (let k = 0; k < 20; k++) {
    const q = (i) => hash3(k, i, seed, 726);
    const a = k < 12 ? (q(1) - 0.5) * 2 : (q(1) < 0.5 ? -1 : 1) * (2 + q(6) * 0.6);
    const x = (q(2) - 0.5) * 1.05;
    const r = R * 1.01;
    const p = [x, c + Math.cos(a) * r, Math.sin(a) * r];
    K.bar(p, [x + (q(3) - 0.5) * 0.14, Math.max(0.005, p[1] + Math.cos(a) * 0.05 + (q(4) - 0.5) * 0.06), p[2] + Math.sin(a) * 0.05 + (q(5) - 0.5) * 0.12], 0.012, 0.012, straw[k % 3], { stuff: SKIN.STRAW, skip: 'nf' });
  }
  K.of();
  return pieces(K);
}

/* ------------------------------------------------ along the roads ------------------------------------------------ */

/** A metre and a half of dry-stone wall along x: fieldstone laid in courses that lean in as they rise, cope stones on edge, moss. */
export function buildDryWall(seed, broken = false) {
  const K = new Joiner(seed * 13 + 5);
  const X = 0.76;
  const q = (...k) => hash3(k[0], k[1] ?? 0, seed * 7 + (k[2] ?? 0), 727);
  const pick = (a, b) => FIELDSTONE[Math.floor(q(a, b, 5) * FIELDSTONE.length)];
  const rows = [[-0.05, 0.17], [0.17, 0.35], [0.35, 0.53], [0.53, 0.68]];
  const half = (y) => 0.3 - y * 0.12;
  /** How far along x a course still stands. */
  const stands = (r) => (broken ? (seed % 2 ? [-X, [X, 0.62, 0.2, -0.24][r]] : [[-X, -0.6, -0.12, 0.3][r], X]) : [-X, X]);
  K.of(SKIN.STONE);
  // The rubble in its heart, dark between the stones.
  rows.forEach(([y0, y1], r) => {
    const [a, b] = stands(r);
    if (b - a < 0.2) return;
    const top = !broken || r === 3 || stands(r + 1)[1] - stands(r + 1)[0] < b - a - 0.01;
    K.next();
    K.box(a + 0.02, y0, -half(y1) + 0.04, b - 0.02, y1 - 0.02, half(y1) - 0.04, 0x55524a, { skip: top ? 'n' : 'nf', keep: true, stuff: SKIN.EARTH });
  });
  const stone = (a, b, y0, y1, s, tone, lip = 0) => {
    K.next();
    const j = (k) => (q(Math.round(a * 97) + k, Math.round(y0 * 91), s + 9) - 0.5) * 0.024;
    const [za, zb] = [s * (half(y0) + lip), s * (half(y1) + lip * 0.7)];
    const zi = s * 0.008;
    const P = [[a + j(1), y0, zi], [b + j(2), y0, zi], [b + j(2), y0 + j(3) * 0.4, za + j(4)], [a + j(1), y0 + j(5) * 0.4, za + j(6)], [a + j(7), y1 + j(8) * 0.5, zi], [b + j(9), y1 + j(10) * 0.5, zi], [b + j(9), y1 + j(10) * 0.6, zb + j(11)], [a + j(7), y1 + j(8) * 0.6, zb + j(12)]];
    const g = 0.007;
    for (const k of [0, 3, 4, 7]) P[k] = [P[k][0] + g, P[k][1], P[k][2]];
    for (const k of [1, 2, 5, 6]) P[k] = [P[k][0] - g, P[k][1], P[k][2]];
    for (const k of [0, 1, 2, 3]) P[k] = [P[k][0], P[k][1] + g, P[k][2]];
    K.hexa(P, tone, { skip: 'na', rims: [1, 1, 1, 1] });
  };
  rows.forEach(([y0, y1], r) => {
    const [l, e] = stands(r);
    for (const s of [-1, 1]) {
      let x = l;
      for (let k = 0; x < e - 0.01 && k < 12; k++) {
        let w = 0.24 + q(r * 20 + k, s, 1) * 0.24;
        if (e - x - w < 0.17) w = e - x;
        stone(x, x + w, y0, y1, s, pick(r * 20 + k, s), q(r * 20 + k, s, 2) > 0.65 ? 0.022 : 0);
        x += w;
      }
    }
    // The end of a course, where nothing runs on from it.
    for (const [x, s] of [[l, -1], [e, 1]]) {
      const h = half((y0 + y1) / 2);
      K.next();
      K.face([[x, y0, -h], [x, y0, h], [x, y1, h * 0.96], [x, y1, -h * 0.96]], [s, 0, 0], shade(pick(r, s + 4), 0.92), { rims: [-1, 0, -1, 0] });
    }
  });
  if (!broken) {
    // The cope: stones set on edge, leaning on one another.
    let x = -X;
    for (let k = 0; x < X - 0.01 && k < 16; k++) {
      let w = 0.13 + q(k, 3) * 0.09;
      if (X - x - w < 0.09) w = X - x;
      const h = 0.15 + q(k, 4) * 0.11;
      const [z, l] = [0.17 + q(k, 6) * 0.06, (q(k, 7) - 0.4) * 0.05];
      const [a, b] = [x + 0.006, x + w - 0.006];
      const last = x + w >= X - 0.001 || k === 0 ? 0 : l;
      const y = 0.67;
      K.next();
      K.of(SKIN.STONE, [0, 0, 1]).hexa([[a, y, -z], [b, y, -z], [b, y, z], [a, y, z], [a + last, y + h, -z * 0.62], [b + last, y + h * (0.86 + q(k, 8) * 0.2), -z * 0.6], [b + last, y + h * (0.86 + q(k, 9) * 0.2), z * 0.6], [a + last, y + h, z * 0.62]], pick(k, 9), { skip: 'n' });
      if (q(k, 10) > 0.66) moss(K, [x + w / 2 + last, y + h + 0.012, 0], [w * 0.62, 0.07, 0.15], k + seed);
      x += w;
    }
    for (let k = 0; k < 2; k++) moss(K, [(q(k, 11) - 0.5) * 1.2, 0.36 + k * 0.17, (k ? -1 : 1) * (half(0.4) + 0.004)], [0.12, 0.09, 0.028], k + seed * 3);
  } else {
    // What has come down lies at its foot; moss has the broken edge.
    const s = seed % 2 ? 1 : -1;
    K.of(SKIN.STONE);
    for (let k = 0; k < 4; k++) K.chunk([s * (0.22 + k * 0.13), 0.05 + (k === 1 ? 0.02 : 0), (k % 2 ? -1 : 1) * (0.37 + q(k, 12) * 0.04)], [0.12 + q(k, 13) * 0.03, 0.085, 0.09], pick(k, 14), { n: 6, seed: seed + k, turn: k, stuff: SKIN.STONE });
    for (const [x, y] of [[-0.5, 0.685], [-0.02, 0.535], [0.42, 0.355]]) moss(K, [s * x, y + 0.02, 0.05], [0.16, 0.014, 0.13], Math.round(y * 100) + seed);
  }
  tuft(K, [(q(1, 15) - 0.5) * 1.1, -0.01, 0.3], 0.13, { n: 5, seed, wide: 0.16, tones: GRASS });
  tuft(K, [(q(2, 15) - 0.5) * 1.1, -0.01, -0.3], 0.13, { n: 5, seed: seed + 4, wide: 0.16, tones: GRASS });
  return pieces(K);
}

/** A round-headed slab standing on y = 0: w wide, d deep, h high to its crown, its edges cut back. `n` sides to its head. */
function headstone(K, w, d, h, color, { n = 6, bevel = 0.022, foot = -0.05 } = {}) {
  const x = w / 2;
  const L = [[x * 1.04, foot], [x, h - x * 0.86]];
  for (let k = 1; k < n; k++) L.push([Math.cos((k / n) * Math.PI) * x * 0.98, h - x * 0.86 + Math.sin((k / n) * Math.PI) * x * 0.86]);
  L.push([-x, h - x * 0.86], [-x * 1.04, foot]);
  const z = d / 2;
  const inn = L.map(([a, b]) => [a * (1 - bevel / x), b === foot ? b : b - bevel * Math.max(0, (b - h * 0.5) / (h * 0.5))]);
  K.next();
  K.of(SKIN.STONE, UP);
  for (const s of [1, -1]) {
    K.face(inn.map(([a, b]) => [a, b, s * z]), [0, 0, s], color);
    for (let k = 0; k < L.length - 1; k++) {
      const [a, b, c, e] = [L[k], L[k + 1], inn[k + 1], inn[k]];
      const o = [a[0] + b[0], a[1] + b[1] - h, s * w];
      K.face([[a[0], a[1], s * (z - bevel)], [b[0], b[1], s * (z - bevel)], [c[0], c[1], s * z], [e[0], e[1], s * z]], o, shade(color, 1.12), { rims: [0, 0, 0, 0] });
    }
  }
  for (let k = 0; k < L.length - 1; k++) {
    const [a, b] = [L[k], L[k + 1]];
    K.face([[a[0], a[1], z - bevel], [b[0], b[1], z - bevel], [b[0], b[1], -z + bevel], [a[0], a[1], -z + bevel]], [a[0] + b[0], (a[1] + b[1]) / 2 - h * 0.45, 0], color);
  }
  K.of();
}

/** A milestone: a round-headed slab, a painted band and the miles cut under it, set in a ring of cobbles. */
export function buildMilestone(seed, style = 'lea') {
  const K = new Joiner(seed * 3 + style.length);
  const [body, band] = style === 'elven' ? [0xe4e6ec, 0x7fa8e0] : style === 'jungle' ? [0x7c8478, 0xc88a2c] : [0xb9b3a4, 0xb04a34];
  const [w, d, h] = [0.48, 0.26, 1.01];
  K.in([0, 0, 0], { yaw: (hash3(seed, 1, 1, 728) - 0.5) * 0.1, roll: (hash3(seed, 2, 1, 728) - 0.5) * 0.05 }, () => {
    headstone(K, w, d, h, body);
    // The band goes round it; on its face the hand that points, or an elven star.
    const y = 0.66;
    K.of(SKIN.PLASTER);
    for (const s of [1, -1]) K.face([[-w / 2 + 0.004, y, s * (d / 2 + 0.003)], [w / 2 - 0.004, y, s * (d / 2 + 0.003)], [w / 2 - 0.004, y + 0.075, s * (d / 2 + 0.003)], [-w / 2 + 0.004, y + 0.075, s * (d / 2 + 0.003)]], [0, 0, s], band);
    for (const s of [1, -1]) K.face([[s * (w / 2 + 0.006), y, -d / 2], [s * (w / 2 + 0.006), y, d / 2], [s * (w / 2 + 0.004), y + 0.075, d / 2], [s * (w / 2 + 0.004), y + 0.075, -d / 2]], [s, 0, 0], band);
    const cut = shade(body, 0.42);
    const z = d / 2 + 0.003;
    const flat = (P, c, st = SKIN.DARK) => K.of(st).face(P.map(([a, b]) => [a, b, z]), [0, 0, 1], c);
    if (style === 'elven') for (let k = 0; k < 4; k++) {
      const [a, b] = [(k * Math.PI) / 2, (k * Math.PI) / 2 + Math.PI];
      const l = k % 2 ? 0.085 : 0.05;
      flat([[Math.cos(a) * l, 0.84 + Math.sin(a) * l], [Math.cos(a + 1.57) * 0.018, 0.84 + Math.sin(a + 1.57) * 0.018], [Math.cos(b) * 0.004, 0.84 + Math.sin(b) * 0.004], [Math.cos(a - 1.57) * 0.018, 0.84 + Math.sin(a - 1.57) * 0.018]], band, SKIN.CLOTH);
    }
    else {
      flat([[-0.1, 0.825], [0.03, 0.825], [0.03, 0.85], [-0.1, 0.85]], cut);
      flat([[0.02, 0.795], [0.11, 0.8375], [0.02, 0.88]], cut);
    }
    // The miles, one stroke each, with their feet and heads cut wide.
    const n = 1 + (seed % 4);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 0.095;
      flat([[x - 0.015, 0.3], [x + 0.015, 0.3], [x + 0.015, 0.56], [x - 0.015, 0.56]], cut);
      for (const y0 of [0.285, 0.555]) flat([[x - 0.036, y0], [x + 0.036, y0], [x + 0.036, y0 + 0.02], [x - 0.036, y0 + 0.02]], cut);
    }
    moss(K, [(seed % 2 ? 1 : -1) * 0.13, h - 0.036, 0], [0.085, 0.09, 0.13], seed, style === 'elven' ? [0x8fa890, 0x9db8a0, 0x7e9a84] : MOSS);
  });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + seed;
    K.chunk([Math.cos(a) * 0.32, 0.015, Math.sin(a) * 0.23], [0.085 + hash3(k, seed, 3, 728) * 0.03, 0.06, 0.075], style === 'elven' ? shade(FIELDSTONE[(k + seed) % 6], 1.15) : FIELDSTONE[(k + seed) % 6], { n: 5, seed: seed + k, turn: k, stuff: SKIN.STONE });
  }
  for (let k = 0; k < 2; k++) tuft(K, [(k ? -1 : 1) * 0.3, -0.01, k ? 0.17 : -0.15], 0.14, { n: 5, seed: seed + k, wide: 0.16, tones: GRASS });
  return pieces(K);
}

/** A torn pennant from the pole at (x, y, z) to +x: `len` long, `h` deep, its end frayed. */
function rag(K, x, y, z, len, h, color, seed) {
  const [nu, nv] = [6, 2];
  const at = (i, j) => {
    const u = i / nu;
    const torn = i === nu ? [0.0, -0.1, 0.02][j] * len : 0;
    const w = h * (1 - u * 0.52);
    return [x + u * len + torn, y - (j / nv) * w - u * h * 0.16 + Math.sin(u * 7 + seed) * h * 0.1, z + Math.sin(u * 6.2 + seed) * 0.05 * (0.3 + u)];
  };
  K.cloth(nu, nv, at, (i) => shade(color, 1 + Math.cos((i / nu) * 6.2 + seed) * 0.06), { out: [0, 0, 1], thin: 0.008, along: 'u' });
}

/** A tall pole that marks a road under snow: banded red and white, a rag at its head, snow on its cap and a drift at its foot. */
export function buildSnowPole(seed) {
  const K = new Joiner(seed + 90);
  const wood = 0x74543a;
  const [red, white] = [0xc8352c, 0xe8e4da];
  const r = (y) => 0.075 - (y / 2.2) * 0.02;
  const P = [[r(0), -0.05], [r(1.56), 1.56, wood, SKIN.ROUGH]];
  for (let k = 0; k < 4; k++) P.push([r(1.6) + 0.006, 1.56 + k * 0.125, k % 2 ? red : white, SKIN.WOOD], [r(1.6) + 0.006, 1.56 + (k + 1) * 0.125, k % 2 ? red : white, SKIN.WOOD]);
  P.push([r(2.06), 2.07, wood, SKIN.ROUGH], [r(2.2), 2.2, wood, SKIN.ROUGH]);
  K.turn([0, 0, 0], 'y', P, { sides: 8, smooth: false });
  K.turn([0, 0, 0], 'y', [[0.05, 2.17], [0.115, 2.19, SNOW[2], SKIN.PLASTER], [0.125, 2.24, SNOW[0], SKIN.PLASTER], [0.08, 2.3, SNOW[1], SKIN.PLASTER], [0, 2.33, SNOW[1], SKIN.PLASTER]], { sides: 8 });
  // The rag, bound on with cord.
  rag(K, 0.055, 1.98, 0, 0.5, 0.27, red, seed);
  for (const y of [1.74, 1.965]) K.turn([0, y, 0], 'y', [[r(y), -0.02], [r(y) + 0.02, 0, ROPE_C, SKIN.ROPE], [r(y), 0.02, ROPE_C, SKIN.ROPE]], { sides: 8 });
  // Notches for the miles, and ice run down under the bands.
  for (let k = 0; k < 1 + (seed % 3); k++) K.box(-0.034, 1.2 - k * 0.07, 0.05, 0.034, 1.222 - k * 0.07, 0.064, 0x3a281a, { stuff: SKIN.DARK, skip: 'a' });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    K.turn([Math.cos(a) * 0.1, 2.2, Math.sin(a) * 0.1], [0, -1, 0], [[0.016, 0], [0, 0.09 + (k % 3) * 0.04, 0xcfe6fa, SKIN.ICE]], { sides: 4, smooth: false });
  }
  drift(K, 0, 0, 0.33, 0.26, SNOW, { seed, stuff: SKIN.PLASTER });
  return pieces(K);
}

/** A cairn of flat stones with a cloth pennant: how a road is followed over sand. */
export function buildSandCairn(seed) {
  const K = new Joiner(seed + 70);
  const tones = [0xc08a54, 0xad7844, 0xd09c64, 0x9c6a3c, 0xdcae78];
  const q = (k, i) => hash3(k, i, seed, 729);
  let [y, r] = [-0.02, 0.44];
  for (let k = 0; k < 7 && y < 0.92; k++) {
    const h = 0.12 + q(k, 1) * 0.07;
    K.chunk([(q(k, 2) - 0.5) * 0.1, y + h * 0.5, (q(k, 3) - 0.5) * 0.1], [r, h * 0.62, r * (0.82 + q(k, 4) * 0.2)], tones[Math.floor(q(k, 5) * 5)], { n: 8, seed: seed * 9 + k, turn: k * 1.3, foot: 0.8, stuff: SKIN.STONE });
    y += h * 0.92;
    r *= 0.8 + q(k, 6) * 0.06;
  }
  K.rod([0, 0.1, 0], [0.012, 1.9, 0.004], [0.034, 0.024], 0x7a5a3c, { sides: 6, stuff: SKIN.ROUGH });
  const cloth = [0xb8402e, 0x2f8a8c, 0xe0a030][seed % 3];
  rag(K, 0.03, 1.8, 0.004, 0.74, 0.34, cloth, seed);
  for (const t of [1.5, 1.79]) K.turn([0.01, t, 0.003], 'y', [[0.024, -0.02], [0.044, 0, ROPE_C, SKIN.ROPE], [0.024, 0.02, ROPE_C, SKIN.ROPE]], { sides: 7 });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.9 + seed;
    K.chunk([Math.cos(a) * 0.44, 0.02, Math.sin(a) * 0.42], [0.09, 0.05, 0.075], tones[(k + seed) % 5], { n: 5, seed: k + seed, turn: k, stuff: SKIN.STONE });
  }
  drift(K, 0, 0, 0.56, 0.17, [0xd8b878, 0xe4c88c, 0xc8a868], { seed, sides: 11 });
  return pieces(K);
}

/** A waymark of the burnt country: a crooked post of dark stone, still hot in its cracks, an ember lantern hung from its iron arm. */
export function buildEmberPost(seed) {
  const K = new Joiner(seed + 40);
  const G = new Joiner(seed + 40);
  G.foot = 1;
  G.vary = 0;
  const stone = [0x45414c, 0x34313a, 0x524d59];
  // Five drums of basalt, each set a little off the last.
  const n = 6;
  const ys = [-0.04, 0.36, 0.78, 1.18, 1.6, 2.0];
  const rr = [0.2, 0.155, 0.13, 0.115, 0.1, 0.08];
  const mid = (y) => [Math.sin(y * 2.4 + seed) * 0.035, Math.cos(y * 2.9 + seed) * 0.03];
  const at = (k, j, top) => {
    const y = ys[k + (top ? 1 : 0)];
    const [x, z] = mid(ys[k] + 0.2);
    const a = ((j % n) / n) * TAU + k * 0.5 + seed;
    const r = (top ? rr[k + 1] * 1.03 : rr[k]) * (0.9 + hash3(j % n, k, seed, 730) * 0.2);
    return [x + Math.cos(a) * r, y + (hash3(j % n, k + (top ? 1 : 0), seed, 731) - 0.5) * (k + (top ? 1 : 0) ? 0.07 : 0), z + Math.sin(a) * r];
  };
  for (let k = 0; k < 5; k++) {
    K.next();
    K.of(SKIN.STONE, UP);
    for (let j = 0; j < n; j++) {
      const P = [at(k, j), at(k, j + 1), at(k, j + 1, true), at(k, j, true)];
      const [mx, mz] = mid(ys[k] + 0.2);
      const o = [(P[0][0] + P[1][0]) / 2 - mx, 0, (P[0][2] + P[1][2]) / 2 - mz];
      K.face(P, o, stone[(j + k) % 3], { rims: [1, 1, 1, 1] });
      // Heat in a joint here and there, low down.
      if (k < 3 && hash3(j, k, seed, 732) > 0.62) {
        const u = unit(o);
        const p = (x, y) => go([0, 1, 2].map((i) => (P[0][i] * (1 - x) + P[1][i] * x) * (1 - y) + (P[3][i] * (1 - x) + P[2][i] * x) * y), u, 0.005);
        const up = hash3(j, k, seed, 733) > 0.5 ? 1 : -1;
        const run = [[0.06, 0], [0.3, 0.13], [0.46, 0.07], [0.7, 0.25], [0.94, 0.29]].map(([x, y]) => [x, 0.5 + up * (y - 0.14)]);
        const wide = [0, 0.028, 0.04, 0.03, 0];
        for (let i = 0; i < 4; i++) {
          const [A, B] = [run[i], run[i + 1]];
          G.face([p(A[0], A[1] - wide[i]), p(B[0], B[1] - wide[i + 1]), p(B[0], B[1] + wide[i + 1]), p(A[0], A[1] + wide[i])].filter((_, q) => !(i === 0 && q === 3) && !(i === 3 && q === 2)), o, [0xff7a22, 0xffa63a][i % 2]);
        }
      }
    }
    K.face(Array.from({ length: n }, (_, j) => at(k, j, true)), UP, shade(stone[k % 3], 1.15));
  }
  // The iron: a collar, an arm with a curled brace, and the lantern on its ring.
  const [cx, cz] = mid(1.8);
  K.turn([cx, 1.74, cz], 'y', [[0.1, 0], [0.122, 0.01, 0x54505a, SKIN.IRON], [0.118, 0.08, 0x54505a, SKIN.IRON], [0.09, 0.09, 0x54505a, SKIN.IRON]], { sides: 7, smooth: false });
  K.bar([cx + 0.08, 1.79, cz], [0.52, 1.8, 0], 0.036, 0.045, 0x54505a, { stuff: SKIN.IRON });
  K.line([[cx + 0.09, 1.56, cz], [0.2, 1.57, 0], [0.31, 1.66, 0], [0.35, 1.78, 0]], 0.014, 0x54505a, { sides: 4, stuff: SKIN.IRON });
  K.bar([0.433, 1.79, 0], [0.433, 1.66, 0], 0.014, 0.014, IRON_DARK, { stuff: SKIN.IRON });
  K.in([0.433, 1.29, 0], 0, () => G.in([0.433, 1.29, 0], 0, () => lantern(K, G, { w: 0.22, h: 0.37, glass: 0xff8a26, metal: 0x34323a, ring: false })));
  K.of(SKIN.STONE);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    K.chunk([Math.cos(a) * 0.24, 0.04, Math.sin(a) * 0.24], [0.08, 0.07, 0.07], stone[k % 3], { n: 6, seed: seed + k, turn: k, stuff: SKIN.STONE });
  }
  drift(K, 0, 0, 0.36, 0.16, [0x55525a, 0x68656c, 0x4a474f], { seed });
  return pieces(K, G);
}

/** A jungle waymark: a leaning block with a face cut in it, half taken by moss, a vine over its shoulder. */
export function buildIdolStone(seed) {
  const K = new Joiner(seed + 20);
  const s = seed % 2 ? 1 : -1;
  const body = 0x828a7f;
  const dark = 0x343a33;
  const block = (y0, y1, w0, w1, d0, d1, c, o = {}) => {
    K.next();
    const j = (k) => (hash3(k, Math.round(y0 * 100), seed, 734) - 0.5) * 0.02;
    K.hexa([[-w0 + j(1), y0, -d0], [w0 + j(2), y0, -d0], [w0 + j(2), y0, d0], [-w0 + j(1), y0, d0], [-w1 + j(3), y1, -d1], [w1 + j(4), y1, -d1], [w1 + j(4), y1, d1], [-w1 + j(3), y1, d1]], c, o);
  };
  K.in([0, -0.09, 0], { roll: -s * 0.07, yaw: 0 }, () => {
    K.of(SKIN.STONE);
    block(0, 0.42, 0.31, 0.3, 0.19, 0.185, shade(body, 0.92), { skip: 'n' });
    block(0.42, 0.5, 0.27, 0.27, 0.165, 0.165, shade(body, 0.72), { skip: 'nf' });
    block(0.5, 1.2, 0.3, 0.295, 0.185, 0.18, body, { skip: 'n' });
    // A stepped crown.
    block(1.2, 1.29, 0.325, 0.325, 0.2, 0.2, shade(body, 1.08), {});
    block(1.29, 1.41, 0.26, 0.23, 0.17, 0.15, body, { skip: 'n' });
    block(1.41, 1.5, 0.15, 0.12, 0.12, 0.1, shade(body, 1.05), { skip: 'n' });
    // The face: heavy brows, sunk eyes, a broad nose, a mouth of square teeth.
    const z = 0.183;
    for (const e of [-1, 1]) {
      K.of(SKIN.DARK).face([[e * 0.06, 0.92, z + 0.003], [e * 0.21, 0.92, z + 0.003], [e * 0.21, 1.06, z + 0.003], [e * 0.06, 1.06, z + 0.003]], [0, 0, 1], dark);
      K.next();
      K.of(SKIN.STONE).hexa([[e * 0.135 - 0.105, 1.045, z - 0.01], [e * 0.135 + 0.105, 1.045, z - 0.01], [e * 0.135 + 0.105, 1.045, z + 0.05], [e * 0.135 - 0.105, 1.045, z + 0.05], [e * 0.135 - 0.105, 1.13, z - 0.01], [e * 0.135 + 0.105, 1.13, z - 0.01], [e * 0.135 + 0.095, 1.12, z + 0.03], [e * 0.135 - 0.095, 1.12, z + 0.03]], shade(body, 1.06), { skip: 'a' });
      K.box(e * 0.135 - 0.035, 0.96, z + 0.002, e * 0.135 + 0.035, 1.03, z + 0.024, shade(body, 0.95), { skip: 'a' });
      // Ears with plugs.
      K.box(e > 0 ? 0.29 : -0.34, 0.72, -0.07, e > 0 ? 0.34 : -0.29, 1.08, 0.08, shade(body, 0.96), { skip: e > 0 ? 'd' : 'b', keep: true });
    }
    K.next();
    K.of(SKIN.STONE).hexa([[-0.075, 0.79, z - 0.01], [0.075, 0.79, z - 0.01], [0.07, 0.79, z + 0.065], [-0.07, 0.79, z + 0.065], [-0.035, 1.05, z - 0.01], [0.035, 1.05, z - 0.01], [0.03, 1.05, z + 0.03], [-0.03, 1.05, z + 0.03]], shade(body, 1.04), { skip: 'a' });
    K.of(SKIN.DARK).face([[-0.21, 0.59, z + 0.003], [0.21, 0.59, z + 0.003], [0.21, 0.74, z + 0.003], [-0.21, 0.74, z + 0.003]], [0, 0, 1], dark);
    for (let k = 0; k < 5; k++) if ((k + seed) % 5 !== 3) K.box(-0.185 + k * 0.078, k % 2 ? 0.655 : 0.64, z, -0.127 + k * 0.078, 0.735, z + 0.022, shade(body, 1.12), { stuff: SKIN.STONE, skip: 'a' });
    // A key pattern round its foot.
    for (let k = 0; k < 4; k++) for (const [a, b, c, e] of [[0, 0, 0.1, 0.018], [0, 0, 0.018, 0.13], [0.082, 0.05, 0.1, 0.13], [0.04, 0.112, 0.1, 0.13]]) K.of(SKIN.DARK).face([[-0.265 + k * 0.137 + a, 0.17 + b, 0.193], [-0.265 + k * 0.137 + c, 0.17 + b, 0.193], [-0.265 + k * 0.137 + c, 0.17 + e, 0.193], [-0.265 + k * 0.137 + a, 0.17 + e, 0.193]], [0, 0, 1], shade(body, 0.5));
    const T = [0x4f8a34, 0x63a03e, 0x3c7230];
    moss(K, [-0.05, 1.515, 0], [0.13, 0.05, 0.12], seed, T);
    moss(K, [s * 0.2, 1.305, 0.02], [0.15, 0.07, 0.17], seed + 3, T);
    moss(K, [-s * 0.27, 0.45, 0.06], [0.09, 0.1, 0.13], seed + 5, T);
    const vine = Array.from({ length: 9 }, (_, k) => [-0.25 + Math.sin(k * 1.1 + seed) * 0.035, 1.42 - k * 0.145, (k ? 0.2 : 0.1) + (k > 6 ? 0.015 : 0)]);
    K.line(vine, 0.013, 0x4a6a2c, { sides: 4, stuff: SKIN.ROUGH });
    vine.forEach((p, k) => k && tuft(K, [p[0] + (k % 2 ? 0.02 : -0.02), p[1], p[2] + 0.01], 0.085, { n: 3, seed: k + seed, out: [k % 2 ? 0.4 : -0.4, 0.2, 1], tones: [0x3f8a34, 0x62b048, 0x4f9c3c] }));
  });
  for (let k = 0; k < 3; k++) tuft(K, [[0.28, -0.3, 0.05][k], -0.02, [0.2, 0.18, -0.2][k]], 0.2, { n: 5, seed: seed + k, wide: 0.2, tones: [0x3f8a34, 0x57a03e] });
  return pieces(K);
}

/** A post with a lantern under a little shingled roof, for roads through deep woods. Its arm is to +x. */
export function buildWoodLantern(seed) {
  const K = new Joiner(seed + 60);
  const G = new Joiner(seed + 60);
  G.foot = 1;
  G.vary = 0;
  const wood = 0x6e4c30;
  K.of(SKIN.WOOD);
  const top = 1.84;
  K.bar([0, -0.04, 0], [0, top, 0], 0.19, 0.19, wood, { up: [0, 0, 1], to: [0.82, 0.82], skip: 'n' });
  K.bar([-0.16, 1.66, 0], [0.56, 1.69, 0], 0.085, 0.09, shade(wood, 1.1), { up: UP });
  K.line([[0.08, 1.3, 0], [0.16, 1.44, 0], [0.32, 1.64, 0]], 0.032, shade(wood, 0.9), { sides: 5, stuff: SKIN.ROUGH, ends: false });
  // Shingles over the post and, wider, over the light.
  const green = [0x5c7a3a, 0x6b7f44, 0x4f6b34, 0x76603c];
  const hood = (x, y, w, d, h, row) => {
    for (const s of [-1, 1]) K.tiles([x - w * s, y, s * d], [x + w * s, y, s * d], [x + w * s, y + h, 0], [x - w * s, y + h, 0], green, { row, wide: 0.1, thick: 0.018, stuff: SKIN.WOOD, seed: seed + Math.round(x * 10), ragged: 0.014 });
    for (const s of [-1, 1]) K.of(SKIN.WOOD).face([[x + s * w * 0.94, y, -d * 0.9], [x + s * w * 0.94, y, d * 0.9], [x + s * w * 0.94, y + h * 0.94, 0]], [s, 0, 0], shade(wood, 0.7));
    K.bar([x - w - 0.01, y + h + 0.004, 0], [x + w + 0.01, y + h + 0.004, 0], 0.035, 0.03, shade(wood, 0.8), { stuff: SKIN.WOOD });
  };
  hood(0, 1.79, 0.17, 0.19, 0.11, 0.12);
  hood(0.36, 1.56, 0.235, 0.24, 0.17, 0.13);
  // The lantern itself: four posts of oak, a floor, light behind them.
  const [lx, y0, y1] = [0.35, 1.17, 1.56];
  K.box(lx - 0.15, y0, -0.15, lx + 0.15, y0 + 0.05, 0.15, shade(wood, 0.72), { stuff: SKIN.WOOD, keep: true });
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.box(lx + x * 0.125 - 0.018, y0 + 0.05, z * 0.125 - 0.018, lx + x * 0.125 + 0.018, y1 + 0.02, z * 0.125 + 0.018, shade(wood, 0.72), { stuff: SKIN.WOOD, skip: 'nf' });
  for (const z of [-1, 1]) K.box(lx - 0.11, y0 + 0.2, z * 0.125 - 0.01, lx + 0.11, y0 + 0.225, z * 0.125 + 0.01, shade(wood, 0.72), { stuff: SKIN.WOOD, skip: 'bd' });
  for (const x of [-1, 1]) K.box(lx + x * 0.125 - 0.01, y0 + 0.2, -0.11, lx + x * 0.125 + 0.01, y0 + 0.225, 0.11, shade(wood, 0.72), { stuff: SKIN.WOOD, skip: 'ac' });
  G.box(lx - 0.1, y0 + 0.05, -0.1, lx + 0.1, y0 + 0.2, 0.1, 0xffc258, { skip: 'nf' });
  G.box(lx - 0.1, y0 + 0.2, -0.1, lx + 0.1, y0 + 0.33, 0.1, 0xffe08a, { skip: 'n' });
  // Moss up its foot, ivy, and the cobbles it is wedged with.
  moss(K, [0.0, 0.42, 0.1], [0.07, 0.2, 0.012], seed);
  moss(K, [-0.095, 0.7, 0.0], [0.012, 0.16, 0.07], seed + 2);
  for (let k = 0; k < 5; k++) tuft(K, [Math.sin(k * 1.3 + seed) * 0.06, 0.18 + k * 0.17, 0.1], 0.08, { n: 3, seed: k + seed, out: [0, 0.2, 1] });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + seed;
    K.chunk([Math.cos(a) * 0.18, 0.02, Math.sin(a) * 0.18], [0.08, 0.06 + (k % 2) * 0.02, 0.075], FIELDSTONE[(k + seed) % 6], { n: 5, seed: seed + k, turn: k, stuff: SKIN.STONE });
  }
  return pieces(K, G);
}
