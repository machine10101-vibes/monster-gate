import { hash3, mix } from '../../engine/voxel.js';
import { SKIN } from '../joinery.js';
import { fourWalls } from '../houseKit.js';
import { MARBLE } from '../holyCastle.js';
import { ashlar, block } from '../falenstineKit.js';
import { spike } from '../castleParts.js';
import { BONES, skull } from '../boneKit.js';
import { bent, creeper, cushion, fern, GILT, icicle, pieces, polar, TAU, trio } from './pieceKit.js';
import { STYLE } from './stands.js';

/**
 * The great braziers on the wall round the sand, one at every joint: each stands on a pier broad enough to hide where
 * two bays of the stands meet, and holds its coals at LAMP_TOP, where the builder lights the fire. Metres, y up from the
 * sand, -z toward the fight. What of a pier is let into the stands behind it, where nobody can see, is left out.
 */

export const LAMP_TOP = 5.12;
/** The pier's half width, and how high the wall comes up on either side of it. */
const HALF = 1.02;
const WALL = 3.5;
/** From this height up the pier stands clear of the stands behind it. */
const CLEAR = 2.75;
const UP = [0, 1, 0];
const pick = (list, a, b = 0, c = 0) => list[Math.floor(hash3(a, b, c, 961) * list.length)];

/** A square slab `r` half across, its corners worn. */
const slab = (K, r, y0, y1, color, stuff) => K.box(-r, y0, -r, r, y1, r, color, { stuff });
/** `draw(wall, side)` on the pier's three sides that show, and again on its back from CLEAR up. */
function sides(draw, w = HALF) {
  const { front, back, left, right } = fourWalls(w * 2, w * 2);
  [back, left, right].forEach((wall, k) => draw(wall, k, 0));
  draw(front, 3, CLEAR);
}
/** Coals heaped in a bowl `r` across, lit from under: black ones on red ones, their crown at LAMP_TOP. */
function coals(K, G, r, pal = [0xff7a1e, 0xffb836, 0xe0440e, 0xffe08a]) {
  G.turn([0, LAMP_TOP - 0.3, 0], 'y', [[r, 0, pal[2]], [r * 0.7, 0.1, pal[0]], [r * 0.32, 0.19, pal[1]], [0, 0.22, pal[3]]], { sides: 14, stuff: SKIN.BARE, color: pal[2] });
  for (let k = 0; k < 15; k++) {
    const h = (i) => hash3(k, i, 5, 962);
    const q = r * 0.86 * Math.sqrt((k + 0.5) / 15);
    const p = polar(k * 2.4, q, LAMP_TOP - 0.02 - (q / r) ** 2 * 0.24);
    if (k % 5 < 3) K.of(SKIN.DARK).chunk(p, [0.17 + h(1) * 0.06, 0.12, 0.15], [0x2a2022, 0x1a1416, 0x332628][k % 3], { n: 7, seed: k + 3 });
    else G.of(SKIN.BARE).chunk([p[0], Math.min(p[1], LAMP_TOP - 0.02) + 0.02, p[2]], [0.15, 0.11, 0.14], pal[k % 4], { n: 7, seed: k + 3 });
  }
  K.of();
  G.of();
}
const done = (J) => ({ parts: () => pieces(...J) });

/** Sandstone framed in marble, a gilt torch cut on each side; three lion's legs under a bronze bowl. */
export function grandLamp() {
  const J = trio(3);
  const [K, G] = J;
  const S = STYLE.grand;
  slab(K, HALF + 0.12, 0, 0.34, MARBLE[1], SKIN.MARBLE);
  slab(K, HALF + 0.06, 0.34, 0.5, MARBLE[3], SKIN.MARBLE);
  sides((wall, k, from) => {
    const w = HALF * 2;
    if (from) { ashlar(K, wall, from, WALL, { tones: S.tones, mortar: S.mortar, seed: k, row: 0.4, long: 0.8 }); return; }
    ashlar(K, wall, 0.5, WALL, { tones: S.tones, mortar: S.mortar, seed: k + 2, row: 0.43, long: 0.8 });
    // Quoins up both edges, and a marble panel between them.
    for (let q = 0; q < 7; q++) for (const s of [0, 1]) { const l = q % 2 ? 0.34 : 0.24; block(K, wall, s ? w - l : -0.03, s ? w + 0.03 : l, 0.5 + q * 0.4286 + 0.008, 0.5 + (q + 1) * 0.4286 - 0.008, 0, 0.06, pick(MARBLE, q, s, k), { skip: 'an', stuff: SKIN.MARBLE }); }
    block(K, wall, 0.44, w - 0.44, 0.78, 3.2, 0, 0.05, MARBLE[2], { skip: 'an', stuff: SKIN.MARBLE });
    for (const [a, b, c, d] of [[0.44, 0.52, 0.78, 3.2], [w - 0.52, w - 0.44, 0.78, 3.2], [0.52, w - 0.52, 0.78, 0.86], [0.52, w - 0.52, 3.12, 3.2]]) block(K, wall, a, b, c, d, 0.05, 0.1, GILT, { skip: 'a', stuff: SKIN.BRASS });
    // The torch: a fluted cone bound in rings, its flame in three tongues.
    const m = w / 2;
    const P = (l, y, d) => wall.at(m + l, y, 0.05 + d);
    for (let q = 0; q < 4; q++) K.hexa([P(-0.05 - q * 0.025, 1.0 + q * 0.3, 0), P(0.05 + q * 0.025, 1.0 + q * 0.3, 0), P(0.03 + q * 0.02, 1.0 + q * 0.3, 0.07 + q * 0.01), P(-0.03 - q * 0.02, 1.0 + q * 0.3, 0.07 + q * 0.01), P(-0.07 - q * 0.025, 1.28 + q * 0.3, 0), P(0.07 + q * 0.025, 1.28 + q * 0.3, 0), P(0.05 + q * 0.02, 1.28 + q * 0.3, 0.09 + q * 0.01), P(-0.05 - q * 0.02, 1.28 + q * 0.3, 0.09 + q * 0.01)], GILT, { skip: 'a', stuff: SKIN.BRASS });
    block(K, wall, m - 0.24, m + 0.24, 2.18, 2.28, 0.05, 0.2, 0xf0cc60, { skip: 'a', stuff: SKIN.BRASS });
    for (const [x, h, r] of [[-0.13, 0.42, 0.1], [0.13, 0.42, 0.1], [0, 0.72, 0.15]]) {
      const f = [P(x - r, 2.28, 0.02), P(x + r, 2.28, 0.02), P(x + r * 0.9, 2.28 + h * 0.4, 0.03), P(x + r * 0.2, 2.28 + h, 0.02), P(x - r * 0.7, 2.28 + h * 0.5, 0.03)];
      const e = P(x, 2.28 + h * 0.3, 0.13);
      K.next();
      K.of(SKIN.MARBLE);
      for (let i = 1; i < 5; i++) K.face([f[i], f[(i + 1) % 5], e], [0, 1, 2].map((c) => f[i][c] + f[(i + 1) % 5][c] - 2 * P(x, 2.28 + h * 0.4, -0.05)[c]), r > 0.12 ? 0xd8583a : 0xc04430);
    }
  });
  slab(K, HALF + 0.08, WALL - 0.02, WALL + 0.1, GILT, SKIN.BRASS);
  slab(K, HALF + 0.17, WALL + 0.1, WALL + 0.27, MARBLE[3], SKIN.MARBLE);
  const y = WALL + 0.27;
  for (let q = 0; q < 4; q++) {
    // A lion's leg: haunch at the bowl, a knee, a paw with its toes.
    const a = (q / 4) * TAU + TAU / 8;
    const at = (r, h) => polar(a, r, h);
    K.line(bent(at(0.84, LAMP_TOP - 0.52), at(1.02, y + 0.46), at(0.72, y + 0.34), 6).concat([at(0.76, y + 0.16), at(0.88, y + 0.08)]), (t) => 0.125 - t * 0.045, GILT, { sides: 8, stuff: SKIN.BRASS });
    for (const o of [-0.075, 0, 0.075]) K.orb([Math.cos(a) * 0.94 - Math.sin(a) * o, y + 0.055, Math.sin(a) * 0.94 + Math.cos(a) * o], [0.05, 0.055, 0.05], 0xf0cc60, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  }
  K.turn([0, y, 0], 'y', [[0.36, 0], [0.36, 0.08, MARBLE[1]], [0.2, 0.16, MARBLE[0]], [0.15, 0.5, MARBLE[0]], [0.24, 0.64, GILT, SKIN.BRASS]], { sides: 14, stuff: SKIN.MARBLE, color: MARBLE[1] });
  const bronze = (i) => (i % 2 ? 0xb47c38 : 0xc89048);
  K.turn([0, LAMP_TOP, 0], 'y', [[0.2, -0.78, bronze], [0.62, -0.68, bronze], [0.92, -0.46, bronze], [1.04, -0.2, bronze], [1.0, -0.12, 0x9a6a2c], [1.1, -0.06, GILT], [1.13, 0.05, GILT], [1.08, 0.1, 0xf0cc60], [0.98, 0.06, GILT], [0.9, -0.22, 0x5a3a1c]], { sides: 28, stuff: SKIN.BRASS, color: 0xb47c38 });
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU;
    const c = polar(a, 1.12, LAMP_TOP - 0.3);
    K.orb(polar(a, 1.05, LAMP_TOP - 0.2), [0.1, 0.1, 0.1], GILT, { rows: 5, sides: 8, stuff: SKIN.BRASS });
    K.line(Array.from({ length: 13 }, (_, k) => { const t = (k / 12) * TAU; return [c[0] - Math.sin(a) * Math.sin(t) * 0.15, c[1] - 0.06 + Math.cos(t) * 0.15, c[2] + Math.cos(a) * Math.sin(t) * 0.15]; }), 0.024, 0xf0cc60, { sides: 6, stuff: SKIN.BRASS, ends: false });
  }
  coals(K, G, 0.9);
  return done(J);
}

/** Black stone strapped with iron, slits with the fire showing through them; claws of iron holding it in. */
export function crucibleLamp() {
  const J = trio(4);
  const [K, G] = J;
  const S = STYLE.crucible;
  const [strap, stud] = [0x5b5964, 0x9a98a4];
  slab(K, HALF + 0.12, 0, 0.3, 0x4a4852, SKIN.IRON);
  sides((wall, k, from) => {
    const w = HALF * 2;
    if (!from) for (const l of [0.62, 0.92, 1.22]) wall.hole(l, 0.95, l + 0.2, 2.7);
    ashlar(K, wall, from || 0.3, WALL, { tones: S.tones, mortar: S.mortar, seed: k + 5, row: 0.42, long: 0.78 });
    if (from) return;
    for (const l of [0.62, 0.92, 1.22]) {
      const heat = [0xffc850, 0xff9a2c, 0xee5f16, 0x9a2c08];
      for (let q = 0; q < 4; q++) { G.next(); G.of(SKIN.BARE).face([wall.at(l, 0.95 + q * 0.4375, -0.14), wall.at(l + 0.2, 0.95 + q * 0.4375, -0.14), wall.at(l + 0.2, 0.95 + (q + 1) * 0.4375, -0.14), wall.at(l, 0.95 + (q + 1) * 0.4375, -0.14)], wall.n, heat[q]); }
      K.next();
      K.of(SKIN.STONE);
      for (const [a, s] of [[l, 1], [l + 0.2, -1]]) K.face([wall.at(a, 0.95, 0.01), wall.at(a, 0.95, -0.14), wall.at(a, 2.7, -0.14), wall.at(a, 2.7, 0.01)], wall.u.map((v) => v * s), 0x4a2418);
      K.face([wall.at(l, 0.95, 0.01), wall.at(l + 0.2, 0.95, 0.01), wall.at(l + 0.2, 0.95, -0.14), wall.at(l, 0.95, -0.14)], UP, 0x7a3418);
    }
    // An iron frame round the slits, straps over the corners, a band above and below, studs along them all.
    for (const [a, b, c, d] of [[0.5, w - 0.5, 0.8, 0.95], [0.5, w - 0.5, 2.7, 2.86]]) block(K, wall, a, b, c, d, 0, 0.08, strap, { skip: 'an', stuff: SKIN.IRON });
    for (const s of [0, 1]) block(K, wall, s ? w - 0.26 : -0.05, s ? w + 0.05 : 0.26, 0.3, WALL, 0, 0.06, strap, { skip: 'an', stuff: SKIN.IRON });
    for (const s of [0.12, w - 0.12]) for (let q = 0; q < 8; q++) K.orb(wall.at(s, 0.5 + q * 0.4, 0.06), 0.045, stud, { rows: 3, sides: 6, stuff: SKIN.IRON });
    for (const y of [0.875, 2.78]) for (let q = 0; q < 4; q++) K.orb(wall.at(0.6 + q * 0.28, y, 0.08), 0.034, stud, { rows: 3, sides: 6, stuff: SKIN.IRON });
  });
  slab(K, HALF + 0.14, WALL - 0.02, WALL + 0.2, 0x55535e, SKIN.IRON);
  for (const x of [-1, 1]) for (const z of [-1, 1]) spike(K, [x * 0.98, WALL + 0.2, z * 0.98], 0.6, 0.1, { dir: [x * 0.3, 1, z * 0.3] });
  const y = WALL + 0.2;
  K.turn([0, 0, 0], 'y', [[0.72, y], [0.7, y + 0.1, strap], [0.42, y + 0.34, 0x45434c], [0.38, y + 0.52, strap], [0.52, LAMP_TOP - 0.66, strap], [0.9, LAMP_TOP - 0.4, 0x4a4852], [1.0, LAMP_TOP - 0.14, 0x55535e], [1.08, LAMP_TOP - 0.08, 0x6a6873], [1.08, LAMP_TOP + 0.04, 0x6a6873], [0.98, LAMP_TOP + 0.06, 0x7a7884], [0.88, LAMP_TOP - 0.22, 0x2a2428]], { sides: 18, stuff: SKIN.IRON, color: 0x45434c });
  for (let q = 0; q < 8; q++) {
    const a = (q / 8) * TAU;
    K.line(bent(polar(a, 0.86, LAMP_TOP - 0.5), polar(a, 1.46, LAMP_TOP + 0.1), polar(a, 0.92, LAMP_TOP + 0.78), 8), (t) => 0.09 * (1 - t ** 2 * 0.9), (t) => mix(0x45434c, 0xb4b2be, t * t), { sides: 6, stuff: SKIN.IRON });
    K.orb(polar(a + TAU / 16, 1.08, LAMP_TOP - 0.02), 0.05, stud, { rows: 3, sides: 6, stuff: SKIN.IRON });
  }
  coals(K, G, 0.86);
  return done(J);
}

/** Blocks of ice under a drift of snow; four tusks lashed upright round an iron pan. */
export function frostLamp() {
  const J = trio(5);
  const [K, G] = J;
  const S = STYLE.frostfang;
  slab(K, HALF + 0.1, 0, 0.4, 0x74bfe6, SKIN.ICE);
  sides((wall, k, from) => ashlar(K, wall, from || 0.4, WALL, { tones: S.tones, mortar: S.mortar, seed: k + 8, row: 0.52, long: 0.98, stuff: SKIN.ICE, out: 0.045 }));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) icicle(K, [x * 0.98, z > 0 ? 2.6 : 0.1, z * 0.98], [x * 0.02, 1, z * 0.02], z > 0 ? 1.0 : 3.1, 0.2, { deep: 0x5aa6d2, pale: 0xe2f6ff, turn: x + z });
  // The snow: a drift over the top whose hem hangs down the sides, icicles off it.
  const n = 32;
  const hang = (i) => 0.12 + hash3(i % n, 1, 3, 963) * 0.4;
  const square = (i, r) => { const a = (i / n) * TAU; const q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.9; return [Math.cos(a) * q * r, Math.sin(a) * q * r]; };
  K.cloth(n, 5, (i, j) => { const [x, z] = square(i, [0, 0.55, 0.95, 1.1, 1.13, 1.09][j]); return [x, [WALL + 0.36, WALL + 0.34, WALL + 0.26, WALL + 0.12, WALL - hang(i) * 0.5, WALL - hang(i)][j], z]; }, (i, j) => mix(0xeef5fc, 0xbcd4ea, j > 2 ? 0.55 : 0.1 + hash3(i, j, 1, 963) * 0.12), { stuff: SKIN.SNOW, thin: 0.03, out: UP });
  for (let i = 0; i < n; i++) if (hash3(i, 2, 3, 963) > 0.45) { const [x, z] = square(i + 0.4, 1.08); icicle(K, [x, WALL - 0.12, z], [0, -1, 0], 0.4 + hash3(i, 3, 3, 963) * 0.5, 0.04, { deep: 0x9ad4f0, pale: 0xe6f8ff, sides: 4 }); }
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU + TAU / 8;
    const P = bent(polar(a, 0.5, WALL + 0.2), polar(a, 1.72, WALL + 0.9), polar(a, 0.98, LAMP_TOP + 0.86), 14);
    K.line(P, (t) => 0.165 * (1 - t ** 1.8 * 0.93), (t) => mix(0xb0a080, 0xf6efdc, Math.min(1, t * 1.5)), { sides: 9, stuff: SKIN.BONE });
    // Lashed with hide where the pan rests on them.
    for (let k = 0; k < 4; k++) { const c = P[6 + (k >> 1)]; K.turn([c[0], c[1] - 0.12 + k * 0.05, c[2]], [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], [[0.15, 0], [0.175, 0.025], [0.15, 0.05]], { sides: 9, stuff: SKIN.ROPE, color: k % 2 ? 0x6a4c34 : 0x7f5c40 }); }
    K.line([polar(a, 0.98, LAMP_TOP - 0.34), polar(a, 1.22, LAMP_TOP - 0.42)], 0.04, 0x6a4c34, { sides: 6, stuff: SKIN.ROPE });
  }
  K.turn([0, 0, 0], 'y', [[0.42, WALL + 0.3], [0.34, WALL + 0.5, 0x4a4d57], [0.3, LAMP_TOP - 0.8, 0x4a4d57], [0.6, LAMP_TOP - 0.62, 0x565a65], [0.88, LAMP_TOP - 0.38, 0x4a4d57], [0.98, LAMP_TOP - 0.06, 0x565a65], [1.02, LAMP_TOP + 0.02, 0x8a8f9c], [0.94, LAMP_TOP + 0.05, 0x9a9fac], [0.84, LAMP_TOP - 0.22, 0x2a2628]], { sides: 18, stuff: SKIN.IRON, color: 0x4a4d57 });
  coals(K, G, 0.82);
  return done(J);
}

/** Old stone with a face cut on every side, jade over its brow; the forest has the top of it. */
export function verdantLamp() {
  const J = trio(6);
  const [K, G] = J;
  const S = STYLE.verdant;
  const jade = [0x3fae94, 0x358f7c, 0x56c8ac];
  slab(K, HALF + 0.1, 0, 0.36, S.trims[1], SKIN.STONE);
  sides((wall, k, from) => {
    ashlar(K, wall, from || 0.36, WALL, { tones: S.tones, mortar: S.mortar, seed: k + 11, row: 0.44, long: 0.84, out: 0.04 });
    if (from) return;
    const m = HALF;
    const cut = (x0, y0, x1, y1, d, c, { t = 0.04, stuff = SKIN.STONE, base = 0 } = {}) => {
      const P = (x, y, z) => wall.at(m + x, y, z);
      K.next();
      K.hexa([P(x0, y0, base), P(x1, y0, base), P(x1 - t, y0 + t, d), P(x0 + t, y0 + t, d), P(x0, y1, base), P(x1, y1, base), P(x1 - t, y1 - t, d), P(x0 + t, y1 - t, d)], c, { skip: 'a', stuff });
    };
    const c = S.trims;
    for (let q = -3; q <= 3; q++) cut(q * 0.27 - 0.13, 2.68, q * 0.27 + 0.13, 2.96, 0.1, jade[(q + 6) % 3], { stuff: SKIN.MARBLE });
    cut(-0.8, 0.62, 0.8, 2.62, 0.05, S.tones[1], { t: 0.02 });
    for (const s of [-1, 1]) {
      const X = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
      const [b0, b1] = X(0.1, 0.74);
      cut(b0, 2.26, b1, 2.5, 0.27, c[1], { t: 0.07 });
      const [e0, e1] = X(0.18, 0.62);
      cut(e0, 1.86, e1, 2.24, 0.075, 0x1c241a, { t: 0.01, base: 0.05 });
      K.orb(wall.at(m + s * 0.4, 2.05, 0.08), [0.13, 0.11, 0.13].map((v, i) => (Math.abs(wall.n[0]) > 0.5 && i !== 1 ? (i ? 0.13 : 0.08) : i === 2 ? 0.08 : v)), jade[2], { rows: 5, sides: 10, stuff: SKIN.MARBLE });
      const [k0, k1] = X(0.36, 0.76);
      cut(k0, 1.36, k1, 1.78, 0.2, c[3], { t: 0.09 });
      K.turn(wall.at(m + s * 0.9, 1.7, 0.03), wall.n, [[0.16, 0], [0.17, 0.07], [0.1, 0.1, GILT, SKIN.BRASS], [0, 0.12, GILT, SKIN.BRASS]], { sides: 10, stuff: SKIN.MARBLE, color: jade[0] });
    }
    const P = (x, y, z) => wall.at(m + x, y, z);
    K.next();
    K.hexa([P(-0.24, 1.46, 0.05), P(0.24, 1.46, 0.05), P(0.18, 1.46, 0.36), P(-0.18, 1.46, 0.36), P(-0.1, 2.4, 0.05), P(0.1, 2.4, 0.05), P(0.07, 2.36, 0.26), P(-0.07, 2.36, 0.26)], c[0], { skip: 'a', stuff: SKIN.STONE });
    cut(-0.56, 0.86, 0.56, 1.36, 0.08, 0x181f16, { t: 0.01, base: 0.05 });
    cut(-0.62, 1.26, 0.62, 1.42, 0.24, c[2], { t: 0.05 });
    cut(-0.58, 0.74, 0.58, 0.92, 0.25, c[1], { t: 0.05 });
    for (let q = -2; q <= 2; q++) { cut(q * 0.21 - 0.08, 1.08, q * 0.21 + 0.08, 1.28, 0.19, 0xe4dfc6, { t: 0.02, stuff: SKIN.BONE }); }
  });
  slab(K, HALF + 0.14, WALL - 0.02, WALL + 0.22, S.trims[4], SKIN.STONE);
  const y = WALL + 0.22;
  const flute = (i) => (i % 2 ? S.tones[0] : S.trims[3]);
  K.turn([0, 0, 0], 'y', [[0.62, y], [0.56, y + 0.12, flute], [0.44, y + 0.36, flute], [0.6, y + 0.56, flute], [0.92, LAMP_TOP - 0.42, flute], [1.05, LAMP_TOP - 0.16, flute], [1.12, LAMP_TOP - 0.12, jade[1], SKIN.MARBLE], [1.12, LAMP_TOP + 0.05, jade[0], SKIN.MARBLE], [1.0, LAMP_TOP + 0.08, jade[2], SKIN.MARBLE], [0.88, LAMP_TOP - 0.22, 0x3a4234]], { sides: 22, stuff: SKIN.STONE, color: S.tones[2] });
  for (const [x, z, r] of [[-0.8, -0.78, 0.4], [0.86, -0.5, 0.34], [0.3, 0.9, 0.36], [-0.9, 0.6, 0.3]]) cushion(K, [x, y - 0.01, z], [r, r * 0.86], 0.15, x * 9);
  fern(K, [-0.86, y + 0.05, -0.8], 0.55, 6, 2);
  fern(K, [0.9, y + 0.05, 0.86], 0.6, 6, 4);
  for (let k = 0; k < 9; k++) {
    const [s, l] = [k % 3, -0.86 + hash3(k, 1, 4, 964) * 1.72];
    const [p, o] = s === 0 ? [[l, y - 0.2, -HALF - 0.16], [0, 0, -1]] : [[(s === 1 ? -1 : 1) * (HALF + 0.16), y - 0.2, l], [s === 1 ? -1 : 1, 0, 0]];
    creeper(K, p, o, 0.6 + hash3(k, 2, 4, 964) * 1.7, { seed: k + 6, flower: k % 4 === 1 ? 0xff7ab0 : null, size: 0.15 });
  }
  coals(K, G, 0.86);
  return done(J);
}

/** Slate with a niche in each side and the old dead in it, one over another; coals that burn green. */
export function graveLamp() {
  const J = trio(7);
  const [K, G] = J;
  const S = STYLE.gravehollow;
  slab(K, HALF + 0.12, 0, 0.28, S.trims[0], SKIN.STONE);
  slab(K, HALF + 0.06, 0.28, 0.42, S.trims[2], SKIN.STONE);
  const steps = [[0.46, 0.66, 2.3], [0.36, 2.3, 2.58], [0.2, 2.58, 2.86]];
  sides((wall, k, from) => {
    if (!from) for (const [h, a, b] of steps) wall.hole(HALF - h, a, HALF + h, b);
    ashlar(K, wall, from || 0.42, WALL, { tones: S.tones, mortar: S.mortar, seed: k + 14, row: 0.4, long: 0.76, out: 0.035 });
    if (from) return;
    const at = (x, y, d) => wall.at(HALF + x, y, d);
    // The niche: its back, its sides, a pointed head in two orders and a sill.
    K.next();
    K.of(SKIN.DARK).face([at(-0.46, 0.66, -0.3), at(0.46, 0.66, -0.3), at(0.46, 2.3, -0.3), at(0, 2.9, -0.3), at(-0.46, 2.3, -0.3)], wall.n, 0x17151e, { rims: [0, 0, 0, 0, 0] });
    const arc = [[0.46, 0.66], [0.46, 1.5], [0.46, 2.1], [0.4, 2.42], [0.26, 2.68], [0, 2.92]];
    for (const s of [-1, 1]) for (let q = 0; q < 5; q++) {
      const [[x0, y0], [x1, y1]] = [arc[q], arc[q + 1]];
      const o = (x, y) => [x + 0.13 * (y > 2.2 ? 0.86 : 1), y + (y > 2.2 ? 0.08 + (y - 2.2) * 0.1 : 0)];
      const [[u0, v0], [u1, v1]] = [o(x0, y0), o(x1, y1)];
      K.next();
      K.hexa([at(s * x0, y0, -0.3), at(s * u0, v0, -0.02), at(s * u0, v0, 0.07), at(s * x0, y0, 0.07), at(s * x1, y1, -0.3), at(s * (u1 - (q === 4 ? 0.12 : 0)), v1, -0.02), at(s * (u1 - (q === 4 ? 0.12 : 0)), v1, 0.07), at(s * x1, y1, 0.07)], pick(S.trims, q, s, k), { stuff: SKIN.STONE, skip: 'nf' });
    }
    block(K, wall, HALF - 0.62, HALF + 0.62, 0.56, 0.68, -0.3, 0.12, S.trims[3], { skip: 'n', stuff: SKIN.STONE });
    const yaw = Math.atan2(wall.n[0], wall.n[2]);
    for (let q = 0; q < 3; q++) skull(K, at((hash3(q, k, 1, 965) - 0.5) * 0.12, 0.9 + q * 0.56, -0.06), 0.27, yaw + (hash3(q, k, 2, 965) - 0.5) * 0.5, { bone: BONES.fresh, seed: q + k * 3, jaw: q > 0 });
  });
  slab(K, HALF + 0.14, WALL - 0.02, WALL + 0.2, S.trims[1], SKIN.STONE);
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.turn([x * 0.94, WALL + 0.2, z * 0.94], 'y', [[0.17, 0], [0.17, 0.1, S.trims[0]], [0.12, 0.14, S.trims[2]], [0.12, 0.3, S.trims[2]], [0.18, 0.34, S.trims[0]], [0, 0.72, S.trims[1]]], { sides: 4, spin: 0.125, smooth: false, stuff: SKIN.STONE, color: S.trims[0] });
  const iron = 0x41444e;
  K.turn([0, 0, 0], 'y', [[0.56, WALL + 0.2], [0.5, WALL + 0.3, iron], [0.24, WALL + 0.44, iron], [0.2, LAMP_TOP - 0.86, 0x4c4f5a], [0.32, LAMP_TOP - 0.76, 0x5a5e6a], [0.6, LAMP_TOP - 0.6, iron], [0.88, LAMP_TOP - 0.36, 0x4c4f5a], [0.98, LAMP_TOP - 0.06, iron], [1.03, LAMP_TOP + 0.02, 0x6a6e7a], [0.95, LAMP_TOP + 0.05, 0x7a7e8a], [0.84, LAMP_TOP - 0.22, 0x1c1e26]], { sides: 16, stuff: SKIN.IRON, color: iron });
  for (let q = 0; q < 6; q++) {
    const a = (q / 6) * TAU;
    K.line([polar(a, 0.94, LAMP_TOP - 0.2), polar(a, 1.1, LAMP_TOP + 0.2), polar(a + 0.12, 1.02, LAMP_TOP + 0.7)], (t) => 0.055 * (1 - t * 0.85), (t) => mix(iron, 0x8a8e9a, t), { sides: 6, stuff: SKIN.IRON });
    K.line([polar(a, 1.06, LAMP_TOP + 0.1), polar(a + 0.2, 1.2, LAMP_TOP + 0.24)], (t) => 0.03 * (1 - t * 0.8), 0x5a5e6a, { sides: 5, stuff: SKIN.IRON });
    K.chain(Array.from({ length: 6 }, (_, k) => polar(a + (k / 5) * (TAU / 6), 1.06, LAMP_TOP - 0.2 - Math.sin((k / 5) * Math.PI) * 0.26)), 0.09, 0x5a5e6a);
  }
  coals(K, G, 0.82, [0x3affa0, 0x9affdc, 0x1a9a68, 0xd8fff0]);
  return done(J);
}
