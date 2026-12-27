import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { clamp, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { iceBlade, iceTone } from './arcticModels.js';
import { BONES, longBone, skull } from './boneKit.js';
import { trio } from './dwarfKit.js';
import { flame, shield, sword } from './furnish.js';
import { SKIN, pieces } from './joinery.js';
import { luck, ramp } from './nestKit.js';
import { TAU, UP, along, between, blobby, go, lerp3, limb, polar, ribbon, shell, vein, wander } from './formKit.js';

/**
 * What stands in the Frozen Throne: the columns of the great hall, the icicles along the walls, the Yeti King's throne and the
 * cold fires beside it, and hunters who came before, locked in ice. Metres, y up; all of it from fixed seeds, so it is the
 * same for every hunter.
 */

const ICE = { white: 0xf2faff, frost: 0xd4ecfa, pale: 0xa9dcf5, blue: 0x6fbde8, deep: 0x2f7fb8, abyss: 0x16466e, glow: 0x5fd8ff, glowHi: 0xd8fbff };
/** Ice from the dark of its heart to the frost on its skin. */
const DEEP = [0x123a60, 0x2470a8, 0x4fa4d8, 0x8cccee, 0xc4e8f8, 0xf0faff];
const ice = (t) => ramp(DEEP, clamp(t, 0, 1));
const SNOW = [0xf6faff, 0xe4eefa, 0xfdfeff, 0xd6e6f6];
const GOLD = 0xd9a560;
const BASALT = 0x1a2c4a;

/** An icicle from `at` down: it swells where the water ran in stages, and its last drop holds the light. */
function icicle(K, G, at, len, r, seed, { sides = 5, rings = 4, lean = [0, 0], from = 0.6 } = {}) {
  const pt = (t) => [at[0] + lean[0] * t + Math.sin(t * 5 + seed) * r * 0.3, at[1] - len * t, at[2] + lean[1] * t];
  limb(K, along(pt, rings), (t) => r * (1 - t) ** 0.72 * (1 + Math.sin(t * 15 + seed) * 0.13) + 0.006, null, { sides, stuff: SKIN.ICE, smooth: 0.7, paint: (t, q, k, j) => ice(from + (j % 2 ? 0.2 : -0.04) - t * 0.32 + (t < 0.1 ? 0.2 : 0)) });
  if (G) G.prism(pt(0.86), [lean[0] * 0.2, -1, lean[1] * 0.2], len * 0.14 + 0.02, r * 0.26, ICE.glow, { sides: 4, shoulder: 0.3, tip: ICE.glowHi, foot: 1 });
}

/** Ice as a pick leaves it: the four-cornered face a b c d, broken into flat facets that stand up to `rough` metres out of true. */
function hewn(K, seed, [a, b, c, d], nu, nv, rough, tone, { edge = 0 } = {}) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const l = Math.hypot(...n);
  const s = luck(seed, 903);
  const at = (i, j) => {
    const rim = i === 0 || j === 0 || i === nu || j === nv;
    const u = (i + (rim ? 0 : (s(i, j) - 0.5) * 0.7)) / nu;
    const v = (j + (rim ? 0 : (s(i, j + 40) - 0.5) * 0.7)) / nv;
    return go(lerp3(lerp3(a, b, u), lerp3(d, c, u), v), n, ((rim ? edge : s(i, j + 80)) * rough) / l);
  };
  // (The way a, b, c, d turn is the way it faces, which is the other way about from `shell`.)
  shell(K, nu, nv, at, (i, j, f) => tone(i, j, f), { smooth: 0, side: -1, stuff: SKIN.ICE });
}

/* ------------------------------------------------------------ the hall ------------------------------------------------------------ */

/**
 * A great column of ice from floor to roof: water that ran down and froze in ropes, thick at the foot and the head, waisted
 * between. The King's smiths have bound it twice in black iron and gold, with a lattice of cold light.
 */
export function buildIcePillar(seed) {
  const [K, G] = trio(seed);
  const s = luck(seed, 900);
  const H = 28;
  const RUNS = 11;
  const nu = RUNS * 3;
  const levels = [0, 0.4, 1, 1.9, 3, 4.2, 5.6, 7, 8.6, 10.4, 12.4, 14.6, 17, 19.6, 22, 24.2, 26, 27.2, H];
  const nv = levels.length - 1;
  const body = (y) => {
    const t = y / H;
    return 3.25 * (0.6 + 0.36 * (Math.abs(t - 0.45) / 0.55) ** 1.6) + Math.max(0, 1 - y / 1.6) ** 2 * 0.6;
  };
  /** Which rope of ice a side belongs to, and whether it is the groove before it. */
  const spot = (i, j) => {
    const y = levels[j];
    const run = Math.floor((i % nu) / 3);
    const groove = i % 3 === 0;
    const a = ((i % nu) / nu) * TAU + Math.sin(y * 0.16 + seed) * 0.35 + (groove ? 0 : (s(run, 1) - 0.5) * 0.08);
    const swell = Math.sin(y * (0.5 + s(run, 2) * 0.5) + run * 2.3) * 0.13 + (s(run, 3) - 0.5) * 0.3;
    return polar(a, groove ? body(y) * 0.86 - 0.05 : body(y) + swell, y);
  };
  shell(K.of(SKIN.ICE), nu, nv, spot, null, {
    wrap: true, stuff: SKIN.ICE, smooth: 0.85,
    paint: (i, j, p) => {
      if (i % 3 === 0) return ice(0.02 + s(i, j) * 0.14);
      const milk = vnoise(Math.floor((i % nu) / 3) * 1.7 + seed, p[1] * 0.34, seed + 3);
      return mix(ice(0.34 + milk * 0.62 + (i % 3 === 1 ? 0.1 : -0.06)), SNOW[1], Math.max(0, 1 - p[1] / 0.8) * 0.8);
    },
  });
  const on = between(spot);
  // Light caught in the grooves.
  for (let k = 0; k < 6; k++) vein(K, G, on, wander(seed * 7 + k, ((k * 2 + 1) * 3 + 0.4) % nu, 5 + s(k, 6) * 4, 0.03, 0.5, 9, 0.12).map(([i, j]) => [i, clamp(j, 4.4, nv - 3)]), (t) => 0.034 * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) + 0.005, (t) => mix(ICE.glow, ICE.glowHi, t), { side: -1, lip: ICE.abyss, lift: 0.05 });
  // Long icicles that let go of the column on their way down, and are part of it again further up.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + s(k, 8) * 0.5;
    const y1 = 7.2 + s(k, 9) * 9;
    const len = 2 + s(k, 10) * 2.6;
    const R = body(y1);
    icicle(K, G, polar(a, R + 0.12, y1), len, 0.2 + s(k, 11) * 0.16, seed + k, { sides: 6, rings: 6, lean: [Math.cos(a) * 0.2, Math.sin(a) * 0.2], from: 0.72 });
    blobby(K, polar(a, R, y1 + 0.1), [0.44, 0.5, 0.44], (n, i, j) => ice(0.66 + s(i, j + k) * 0.24), { sides: 6, rows: 4, stuff: SKIN.ICE });
  }
  // The collars.
  for (const [y0, y1, near] of [[2, 4, true], [24, 26, false]]) {
    const R = Math.max(body(y0), body(y1)) + 0.2;
    const N = near ? 28 : 16;
    const h = y1 - y0;
    const w = 0.24;
    K.of(SKIN.IRON).turn([0, y0, 0], 'y', [
      [R - 0.3, 0, GOLD, SKIN.BRASS], [R + 0.1, 0, GOLD, SKIN.BRASS], [R + 0.16, 0.06, GOLD, SKIN.BRASS], [R + 0.16, w - 0.04, GOLD, SKIN.BRASS], [R + 0.04, w, GOLD, SKIN.BRASS],
      [R, w, BASALT], [R, h - w, BASALT],
      [R + 0.04, h - w, GOLD, SKIN.BRASS], [R + 0.16, h - w + 0.04, GOLD, SKIN.BRASS], [R + 0.16, h - 0.06, GOLD, SKIN.BRASS], [R + 0.08, h, GOLD, SKIN.BRASS],
    ], { sides: N, smooth: false });
    // Snow and new ice on its upper edge.
    shell(K.of(SKIN.PLASTER), N, 2, (i, j) => { const a = ((i % N) / N) * TAU; return polar(a, [R + 0.17, R - 0.02, R - 0.6][j], y1 - 0.02 + [0, 0.12, 0.26][j] * (0.6 + s(i % N, 14) * 0.8)); }, (i, j) => SNOW[(i * 5 + j) % 4], { wrap: true, stuff: SKIN.PLASTER });
    if (!near) continue;
    // Two lines crossing round it: one laid in gold, one alight.
    const knots = N;
    const at = (k, up, o) => polar((k / knots) * TAU, (R + o) / (k % 1 ? 1 : 1), y0 + h / 2 + (up ? 0.5 : -0.5));
    for (let k = 0; k < knots; k++) {
      const gone = s(k, 15) > 0.86;
      if (!gone) G.line([at(k, k % 2, 0.035), at(k + 1, !(k % 2), 0.035)], 0.045, k % 2 ? ICE.glow : 0x8ae6ff, { sides: 4, ends: false });
      K.of(SKIN.BRASS).line([at(k, !(k % 2), 0.02), at(k + 1, k % 2, 0.02)], 0.055, GOLD, { sides: 4, stuff: SKIN.BRASS, ends: false });
      if (k % 2) K.of(SKIN.BRASS).orb(polar(((k + 0.5) / knots) * TAU, R + 0.02, y0 + h / 2), 0.1, GOLD, { rows: 3, sides: 6 });
    }
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU + s(k, 16) * 0.3;
      icicle(K, k % 3 ? null : G, polar(a, R + 0.04, y0 + 0.04), 0.35 + s(k, 17) ** 2 * 1.25, 0.075 + s(k, 18) * 0.05, seed * 3 + k, { sides: 4, rings: 3 });
    }
  }
  // Drift and broken ice round its foot.
  shell(K.of(SKIN.PLASTER), nu, 2, (i, j) => { const a = ((i % nu) / nu) * TAU; const w = 1 + (s(i % nu, 20) - 0.5) * 0.12; return polar(a, [3.72, 3.4, 3.05][j] * w, [0, 0.24, 0.62][j] * (0.6 + s(i % nu, 21) * 0.8)); }, (i, j) => SNOW[(i * 3 + j) % 4], { wrap: true, stuff: SKIN.PLASTER });
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + s(k, 22) * 0.5 + seed;
    for (let q = 0; q < 3; q++) iceBlade(K.of(SKIN.ICE), G, polar(a + (q - 1) * 0.15, 3.2 - q * 0.08, -0.05), [Math.cos(a + (q - 1) * 0.6) * 0.5, 1, Math.sin(a + (q - 1) * 0.6) * 0.5], (q === 1 ? 1.7 : 0.9) * (0.7 + s(k, q + 23) * 0.5), q === 1 ? 0.24 : 0.15, seed * 31 + k * 3 + q, q === 1 && k % 2 === 0, 2);
  }
  return pieces(K, G);
}

/** Icicles for the lip of a wall: they hang down its face from a rim of frozen drip, longest in the middle. Hangs from y 0, back to -z. */
export function buildIcicleFringe(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  const s = luck(seed, 901);
  K.of(SKIN.ICE);
  const n = 9;
  // The rim: ice that ran over the edge and stayed there.
  const edge = (i) => 0.13 + s(i, 1) * 0.13;
  shell(K, 8, 2, (i, j) => [((i / 8) - 0.5) * 1.62, [0.03, 0.0, -edge(i)][j], [-0.12, 0.11 + s(i, 2) * 0.05, 0.01][j]], (i, j) => ice(j ? 0.74 + s(i, 3) * 0.16 : 0.97), { side: -1, smooth: 0.6, stuff: SKIN.ICE });
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5 + (s(k, 4) - 0.5) * 0.7) / n - 0.5) * 1.56;
    const len = (0.3 + s(k, 5) ** 1.4 * 1.75) * (1 - Math.abs(x) * 0.62);
    const big = len > 0.7;
    icicle(K, big ? G : null, [x, -0.05, 0.05 + s(k, 6) * 0.05], len, (big ? 0.075 : 0.05) + s(k, 7) * 0.025, seed * 5 + k, { sides: big ? 5 : 4, rings: big ? 4 : 2 });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the throne ------------------------------------------------------------ */

/** A lozenge of cold light in a gold setting on a face that looks to +z. */
function rune(K, G, x, y, z, w, h) {
  const ring = (r, o) => [[0, h * r], [w * r, 0], [0, -h * r], [-w * r, 0]].map(([dx, dy]) => [x + dx, y + dy, z + o]);
  const [A, B] = [ring(1.42, 0.05), ring(1, 0.05)];
  for (let k = 0; k < 4; k++) {
    const q = (k + 1) % 4;
    K.of(SKIN.BRASS).face([A[k], A[q], B[q], B[k]], [0, 0, 1], GOLD);
    K.face([ring(1.42, 0)[k], ring(1.42, 0)[q], A[q], A[k]], go(go([0, 0, 0], A[k], 1), [x, y, A[k][2]], -1), shade(GOLD, 0.8));
    G.face([B[k], B[q], [x, y, z + 0.17]], [0, 0, 1], [ICE.glowHi, 0x9aeaff, ICE.glow, 0x3fc0f4][k]);
  }
}

/**
 * The Yeti King's throne: hewn out of blue ice on three steps of basalt, its back a crown of spires with the snowflake of his
 * house set in it in gold and cold light. A pelt lies over the seat, and either arm ends in a fist of ice. Faces +z.
 */
export function buildIceThrone() {
  const seed = 1;
  const [K, G] = trio(seed);
  const s = luck(seed, 902);
  // Three steps up to it, frozen over; a line of gold along each.
  for (let k = 0; k < 3; k++) {
    const [w, y0, z1] = [3.6 - k * 0.45, k * 0.45, 2.25 - k * 0.3];
    const y1 = y0 + 0.45;
    const n = 5 - k;
    for (let q = 0; q < n; q++) {
      const [x0, x1] = [-w + (q / n) * w * 2 + (q ? 0.012 : 0), -w + ((q + 1) / n) * w * 2 - (q < n - 1 ? 0.012 : 0)];
      K.of(SKIN.STONE).box(x0, y0, -2.25, x1, y1 - 0.05, z1, shade(0x44526a, 0.86 + s(q, k + 1) * 0.28), { skip: 'nf' });
      K.face([[x0, y0, z1], [x1, y0, z1], [x1, y1 - 0.05, z1], [x0, y1 - 0.05, z1]], [0, 0, 1], shade(0x2c3c58, 0.9 + s(q, k + 4) * 0.2), { rims: [0, 1, 1, 1] });
    }
    K.of(SKIN.BRASS).box(-w, y0 + 0.13, z1, w, y0 + 0.2, z1 + 0.025, GOLD, { skip: 'n' });
    for (let q = 0; q <= n * 2; q++) K.orb([-w + 0.16 + (q / (n * 2)) * (w * 2 - 0.32), y0 + 0.165, z1 + 0.03], 0.05, shade(GOLD, 1.1), { rows: 3, sides: 5 });
    // Ice over the treads, run down over the edge here and there.
    const m = 18;
    const deep = k < 2 ? 0.34 : 0.5;
    shell(K.of(SKIN.ICE), m, 3, (i, j) => {
      const x = -w - 0.03 + (i / m) * (w * 2 + 0.06);
      const r = s(i, k + 8);
      return [x, y1 + [0.0, 0.035, 0.0, -0.05 - r * r * 0.26][j], z1 + [-deep, -0.12, 0.035, 0.045][j]];
    }, (i, j) => (j === 2 ? ice(0.62 + s(i, k + 11) * 0.2) : mix(SNOW[(i + k) % 4], ice(0.74), s(i >> 1, j + k + 14) * 0.7)), { smooth: 0.5, side: 1, stuff: SKIN.ICE });
    for (const e of [-1, 1]) K.of(SKIN.ICE).face([[e * w, y1, -2.25], [e * w, y1, z1], [e * (w - 0.5), y1 + 0.01, z1 - 0.2], [e * (w - 0.5), y1 + 0.01, -2.25]], UP, SNOW[k % 4]);
  }
  const top = 1.35;
  const tone = (lo, hi, salt) => (i, j, n) => ice(lo + s(i * 3 + j, salt) ** 1.5 * (hi - lo) + n[1] * 0.12);
  // The seat, hewn.
  const seat = 3.32;
  hewn(K, 5, [[-2.36, top, 1.6], [2.36, top, 1.6], [2.36, seat, 1.42], [-2.36, seat, 1.42]], 9, 4, 0.2, tone(0.12, 0.66, 20));
  K.of(SKIN.ICE).face([[-2.36, seat, 1.42], [2.36, seat, 1.42], [2.36, seat, -1.1], [-2.36, seat, -1.1]], UP, ice(0.62));
  // Its arms.
  for (const e of [-1, 1]) {
    const [xi, xo] = [2.12 * e, 3.06 * e];
    const z0 = -1.6;
    const z1 = 1.86;
    const y1 = 4.42;
    const turn = (P) => (e > 0 ? P : [P[1], P[0], P[3], P[2]]);
    hewn(K, 8 + e, turn([[xo * 1.05, top, z1], [xo * 1.05, top, z0], [xo, y1, z0], [xo, y1, z1]]), 5, 5, 0.16, tone(0.1, 0.6, 21));
    hewn(K, 11 + e, turn([[xi, seat - 0.1, z0 + 0.6], [xi, seat - 0.1, z1], [xi, y1, z1], [xi, y1, z0 + 0.6]]), 4, 2, 0.06, tone(0.2, 0.6, 22));
    hewn(K, 14 + e, turn([[xi, y1, z1], [xo, y1, z1], [xo, y1, z0], [xi, y1, z0]]), 2, 5, 0.07, (i, j) => (s(i, j + 23) > 0.5 ? SNOW[j % 4] : ice(0.8)));
    // Before it a pillar of basalt in a gold frame, a lozenge of light in its middle.
    const [a, b] = [Math.min(xi * 1.04, xo * 1.06), Math.max(xi * 1.04, xo * 1.06)];
    K.of(SKIN.STONE).box(a, top, z1 - 0.1, b, 4.95, z1 + 0.14, BASALT, { skip: 'n' });
    const f = z1 + 0.14;
    K.of(SKIN.BRASS);
    for (const x of [a, b - 0.1]) K.box(x, top, f, x + 0.1, 4.95, f + 0.05, GOLD, { skip: 'n' });
    for (const y of [top, 1.68, 4.5, 4.85]) K.box(a, y, f, b, y + 0.1, f + 0.06, GOLD, { skip: 'n' });
    const mid = (a + b) / 2;
    rune(K, G, mid, 3.1, f, 0.22, 0.62);
    for (const [y, r] of [[2.05, 0.09], [4.15, 0.09]]) rune(K, G, mid, y, f, r, r * 1.5);
    // The fist: four fingers shut over the end of the arm, the thumb across them.
    K.of(SKIN.ICE);
    const c = [mid, 5.12, 1.3];
    const pale = (i, j, n) => ice(0.5 + n[1] * 0.2 + s(i, j + 30) * 0.24);
    const smoothIce = { stuff: SKIN.ICE, smooth: 0.45 };
    limb(K, [[mid, 4.3, 0.2], [mid, 4.72, 0.6], [mid, 5.0, 1.0]], (t) => 0.44 - t * 0.04, (t, q, n) => pale(Math.round(q * 3), Math.round(t * 9), n), { sides: 7, ...smoothIce });
    blobby(K, c, [0.5, 0.42, 0.5], (n, i, j) => pale(i, j, n), { sides: 9, rows: 6, ...smoothIce });
    for (let q = 0; q < 4; q++) {
      const x = mid + (q - 1.5) * 0.235;
      const l = 0.9 + Math.sin((q + 0.8) * 0.75) * 0.14;
      limb(K, [[x, c[1] + 0.3, c[2] + 0.16], [x, c[1] + 0.36, c[2] + 0.44 * l], [x, c[1] + 0.14, c[2] + 0.68 * l], [x, c[1] - 0.14, c[2] + 0.64 * l], [x, c[1] - 0.26, c[2] + 0.44 * l]], (t) => 0.142 - t * 0.02 + Math.abs(Math.sin(t * 6.3)) * 0.016, (t, a2, n) => pale(q, Math.round(t * 8), n), { sides: 6, capB: ice(0.5), ...smoothIce });
      fang(K, [x, c[1] - 0.24, c[2] + 0.42 * l]);
    }
    limb(K, [[mid - e * 0.42, c[1] - 0.12, c[2] + 0.2], [mid - e * 0.36, c[1] - 0.22, c[2] + 0.62], [mid - e * 0.02, c[1] - 0.2, c[2] + 0.8]], (t) => 0.16 - t * 0.04, (t, a2, n) => pale(9, Math.round(t * 8), n), { sides: 6, capB: ice(0.6), ...smoothIce });
    // The blades that fan out behind it.
    for (let k = 0; k < 3; k++) {
      const root = [e * (2.3 + k * 0.42), 3.5 - k * 0.3, -1.05 + k * 0.12];
      const tip = [e * (2.95 + k * 0.62), 9.6 - k * 0.98, -1.0 + k * 0.2];
      const dir = [tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]];
      iceBlade(K.of(SKIN.ICE), G, root, dir, Math.hypot(...dir), 0.46 - k * 0.05, 60 + k * 5 + e, true, 4);
    }
  }
  // The back: a slab of dark ice with a pointed head.
  const half = (o) => [[-2.35, seat], [2.35, seat], [2.42, 6.6], [2.0, 7.5], [1.1, 8.2], [0, 8.75], [-1.1, 8.2], [-2.0, 7.5], [-2.42, 6.6]].map(([x, y]) => [x * o, 5.7 + (y - 5.7) * (y > seat ? o : 1)]);
  const [inner, outer] = [half(0.93), half(1.04)];
  const zf = -0.92;
  const face = inner.map(([x, y]) => [x, y, zf]);
  const rim = outer.map(([x, y]) => [x, y, zf - 0.22]);
  const rear = outer.map(([x, y]) => [x, y, -1.95]);
  for (let k = 1; k < 9; k++) {
    const q = (k + 1) % 9;
    const out = [rim[k][0] + rim[q][0], rim[k][1] + rim[q][1] - 11.4, 0.01];
    K.of(SKIN.ICE).face([face[k], face[q], rim[q], rim[k]], go(out, [0, 0, 1], 3), ice(0.62 + s(k, 40) * 0.2));
    K.face([rim[k], rim[q], rear[q], rear[k]], out, ice(0.3 + s(k, 41) * 0.3));
  }
  K.face(rear, [0, 0, -1], ice(0.24));
  // Its face, cut in rays that run out from the crest.
  const hub = [0, 5.7];
  const N = 36;
  const reach = (q) => {
    const [dx, dy] = [Math.sin(q), Math.cos(q)];
    let best = 9;
    for (let k = 0; k < 9; k++) {
      const [ax, ay] = inner[k];
      const [bx, by] = inner[(k + 1) % 9];
      const den = dx * (by - ay) - dy * (bx - ax);
      if (Math.abs(den) < 1e-6) continue;
      const t = ((ax - hub[0]) * (by - ay) - (ay - hub[1]) * (bx - ax)) / den;
      const u = ((ax - hub[0]) * dy - (ay - hub[1]) * dx) / den;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.min(best, t);
    }
    return [hub[0] + dx * best, hub[1] + dy * best];
  };
  for (let k = 0; k < N; k++) {
    const [q0, q1] = [(k / N) * TAU, ((k + 1) / N) * TAU];
    const ridge = (q0 + q1) / 2;
    const ring = (q, r, o) => [hub[0] + Math.sin(q) * r, hub[1] + Math.cos(q) * r, zf + o];
    const end = (q, o) => [...reach(q), zf + o];
    for (const [a, b, d, t] of [[q0, ridge, -1, 0.1], [ridge, q1, 1, 0.34]]) {
      const lift = (q) => (q === ridge ? 0.09 : 0.0);
      K.of(SKIN.ICE).face([ring(a, 1.72, lift(a)), ring(b, 1.72, lift(b)), end(b, 0), end(a, 0)], [d * Math.cos(ridge) * 0.4, -d * Math.sin(ridge) * 0.4, 1], ice(t + s(k, 42) * 0.12));
    }
  }
  // The crest: a snowflake in a ring of gold.
  const at = [hub[0], hub[1], zf];
  K.of(SKIN.BRASS).turn(at, 'z', [[1.98, 0, GOLD], [1.98, 0.13, GOLD], [1.88, 0.2, shade(GOLD, 1.14)], [1.76, 0.13, GOLD], [1.72, 0.02, shade(GOLD, 0.7)]], { sides: 36, stuff: SKIN.BRASS });
  for (let k = 0; k < 12; k++) {
    const [q0, q1] = [(k / 12) * TAU, ((k + 1) / 12) * TAU];
    K.of(SKIN.ICE).face([go(at, [0, 0, 1], 0.03), ...[0, 0.5, 1].map((t) => { const q = q0 + (q1 - q0) * t; return [at[0] + Math.sin(q) * 1.74, at[1] + Math.cos(q) * 1.74, at[2] + 0.04]; })], [0, 0, 1], [0x1d4a78, 0x102948][k % 2]);
    const q = q0;
    K.of(SKIN.BRASS).orb([at[0] + Math.sin(q) * 1.88, at[1] + Math.cos(q) * 1.88, at[2] + 0.19], 0.07, shade(GOLD, 1.15), { rows: 3, sides: 6 });
  }
  for (let k = 0; k < 6; k++) {
    const q = (k / 6) * TAU;
    const f = [Math.sin(q), Math.cos(q), 0];
    const r = [f[1], -f[0], 0];
    const p = (l, w, o = 0.12) => [at[0] + f[0] * l + r[0] * w, at[1] + f[1] * l + r[1] * w, at[2] + o];
    /** A bar of the flake, ridged along its middle, on a setting of gold. */
    const bar = (a, b, w0, w1) => {
      const d = [b[0] - a[0], b[1] - a[1], 0];
      const l = Math.hypot(...d);
      const c = [d[1] / l, -d[0] / l, 0];
      const e = (P, w, o) => [P[0] + c[0] * w, P[1] + c[1] * w, P[2] + o];
      K.of(SKIN.BRASS).face([e(a, w0 + 0.045, -0.05), e(b, w1 + 0.045, -0.05), e(b, -w1 - 0.045, -0.05), e(a, -w0 - 0.045, -0.05)], [0, 0, 1], GOLD);
      G.face([e(a, w0, 0), e(b, w1, 0), go(b, [0, 0, 1], 0.05), go(a, [0, 0, 1], 0.05)], go([0, 0, 1], c, 0.5), 0x9cecff);
      G.face([e(a, -w0, 0), e(b, -w1, 0), go(b, [0, 0, 1], 0.05), go(a, [0, 0, 1], 0.05)], go([0, 0, 1], c, -0.5), 0x46c6f4);
    };
    bar(p(0.3, 0), p(1.56, 0), 0.075, 0.03);
    for (const [l, w] of [[0.62, 0.34], [0.94, 0.42], [1.24, 0.24]]) for (const e of [-1, 1]) bar(p(l, 0), p(l + w * 0.75, e * w), 0.05, 0.02);
  }
  G.of().crystal([at[0], at[1], at[2] + 0.02], [0, 0, 1], 0.42, 0.3, (t, k) => [ICE.glowHi, 0x9aeaff, ICE.glow][k % 3], { sides: 6, seed: 3, bands: 1, tip: 0xffffff, foot: 1, shoulder: 0.5 });
  K.of(SKIN.BRASS).turn([at[0], at[1], at[2]], 'z', [[0.4, 0.04, GOLD], [0.4, 0.14, GOLD], [0.3, 0.18, GOLD]], { sides: 12 });
  // The crown of spires.
  for (const [x, y, r] of [[-2.55, 9, 0.44], [-1.65, 10.2, 0.5], [-0.78, 9.5, 0.4], [0, 11.4, 0.56], [0.78, 9.4, 0.4], [1.65, 10.2, 0.5], [2.55, 9, 0.44]]) {
    const root = [x * 0.86, 6.2, -1.46];
    const dir = [x * 0.16, y - root[1], 0.05];
    iceBlade(K.of(SKIN.ICE), G, root, dir, Math.hypot(...dir), r, 80 + Math.round(x * 4), true, 4);
  }
  for (let k = 0; k < 6; k++) {
    const x = -2.1 + k * 0.84;
    const dir = [x * 0.2, 1.5, 0.26];
    iceBlade(K.of(SKIN.ICE), G, [x, 8.35 - Math.abs(x) * 0.62, -1.26], dir, 0.8 + s(k, 44) * 0.6, 0.19, 90 + k, false, 2);
  }
  pelt(K, seat);
  // Icicles under the edge of the seat, and drift in the corners of the steps.
  for (let k = 0; k < 13; k++) icicle(K.of(SKIN.ICE), k % 4 ? null : G, [-2.0 + k * 0.333 + (s(k, 45) - 0.5) * 0.12, seat - 0.02, 1.6 + s(k, 46) * 0.06], 0.3 + s(k, 47) ** 1.6 * 0.95, 0.06 + s(k, 48) * 0.03, k, { sides: 5, rings: 3 });
  return pieces(K, G);
}

/** A point of a claw on the end of a finger of ice at `p`. */
function fang(K, p) {
  K.of(SKIN.ICE).crystal(p, [0, -0.7, -0.5], 0.16, 0.06, 0xe8f8ff, { sides: 4, bands: 1, shoulder: 0.3, foot: 1 });
}

/** A snow bear's pelt thrown over the seat: it hangs over the front in ragged locks, a paw to either side. */
function pelt(K, y) {
  const s = luck(1, 904);
  const FUR = [0xf4f2ec, 0xe2e0da, 0xfcfbf8, 0xd0d2d2];
  const nu = 14;
  // Along the seat from the back, over the edge, and down.
  const run = [[-0.85, 0.05], [-0.3, 0.15], [0.35, 0.19], [1.0, 0.17], [1.46, 0.09], [1.7, -0.16], [1.77, -0.52]];
  const at = (i, j) => {
    const u = i / nu;
    const w = 1.98 - Math.abs(j - 3) * 0.09 - (j === 6 ? 0.22 : 0);
    const [z, h] = run[j];
    const side = Math.abs(u - 0.5) * 2;
    return [(u - 0.5) * 2 * w, y + h * (j < 5 ? 1 - side ** 6 * 0.9 : 1) + (j < 5 ? s(i, j) * 0.05 : 0) - (j === 6 ? Math.sin(u * 19) * 0.12 : 0), z + s(i, j + 9) * 0.05];
  };
  shell(K.of(SKIN.CLOTH), nu, 6, at, null, { side: 1, smooth: 0.8, stuff: SKIN.CLOTH, paint: (i, j) => shade(FUR[(i * 3 + j) % 4], 0.92 + s(i, j + 20) * 0.12) });
  /** A lock of fur from p along d. */
  const lock = (p, d, l, w, c) => {
    const r = [w, 0, 0];
    const a = go(p, r, -1);
    const b = go(p, r, 1);
    const m = go(p, d, l * 0.5);
    const tip = go(p, d, l);
    K.of(SKIN.CLOTH).face([a, b, go(m, r, 0.6), tip, go(m, r, -0.7)], [d[2] ? 0 : 0, 0.3, 1], c, { tones: [1, 1, 0.94, 0.82, 0.94] });
  };
  for (let row = 0; row < 3; row++) for (let i = 0; i <= nu; i++) {
    const j = 6 - row;
    const p = at(Math.min(nu, i + (row % 2 ? 0.5 : 0)), j);
    lock([p[0], p[1] + 0.02, p[2] + 0.03 + row * 0.012], [(s(i, row + 30) - 0.5) * 0.4, -1, row === 2 ? 0.25 : 0.06], 0.26 + s(i, row + 33) * 0.2, 0.13, FUR[(i + row) % 4]);
  }
  for (const e of [-1, 1]) {
    // The paws, claws and all.
    const p = [e * 1.42, y - 0.34, 1.84];
    limb(K.of(SKIN.CLOTH), [[e * 1.36, y + 0.02, 1.62], [e * 1.4, y - 0.3, 1.82], [e * 1.44, y - 0.72, 1.84]], (t) => 0.2 + t * 0.03, (t, q) => FUR[Math.floor(q * 2 + t * 5 + 9) % 4], { sides: 7, stuff: SKIN.CLOTH });
    blobby(K, go(p, UP, -0.46), [0.25, 0.17, 0.2], (n, i, j) => FUR[(i + j) % 4], { sides: 8, rows: 5, stuff: SKIN.CLOTH });
    for (let k = -1; k <= 1; k++) K.of(SKIN.BONE).crystal([p[0] + k * 0.12, p[1] - 0.54, p[2] + 0.13], [k * 0.1, -1, 0.35], 0.2, 0.034, 0x3a4048, { sides: 4, bands: 1, shoulder: 0.25, foot: 1 });
  }
}

/* ------------------------------------------------------------ fire and ice ------------------------------------------------------------ */

/** A cold fire: a bowl of black iron, frosted at its lip, held up on a pier of basalt with a rune in every side. */
export function buildFrostBrazier() {
  const seed = 1;
  const [K, G] = trio(seed);
  const s = luck(seed, 905);
  K.of(SKIN.STONE).turn([0, 0, 0], 'y', [[0.6, 0, 0x4a5870], [0.6, 0.13, 0x5a6880], [0.52, 0.17, 0x7886a0], [0.46, 0.17, 0x5a6880], [0.46, 0.27, 0x4a5870], [0, 0.29, 0x5a6880]], { sides: 8, smooth: false, spin: 0.3927 });
  // The pier.
  const w = 0.27;
  K.of(SKIN.STONE).box(-w, 0.27, -w, w, 1.42, w, BASALT, { skip: 'n' });
  K.of(SKIN.BRASS);
  for (const y of [0.27, 1.3]) K.box(-w - 0.04, y, -w - 0.04, w + 0.04, y + 0.09, w + 0.04, GOLD);
  for (let k = 0; k < 4; k++) {
    const yaw = (k / 4) * TAU;
    K.in([0, 0, 0], yaw, () => G.in([0, 0, 0], yaw, () => rune(K, G, 0, 0.83, w, 0.105, 0.26)));
    // Claws of iron that hold the bowl.
    const a = yaw + Math.PI / 4;
    limb(K.of(SKIN.IRON), [polar(a, 0.33, 1.26), polar(a, 0.46, 1.42), polar(a, 0.67, 1.66), polar(a, 0.82, 1.98), polar(a, 0.78, 2.32)], (t) => 0.062 * (1 - t * 0.75) + 0.006, 0x39465c, { sides: 5, stuff: SKIN.IRON });
  }
  // The bowl.
  const N = 18;
  K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0.2, 1.38, 0x2e3a4e], [0.38, 1.46, 0x323f55], [0.6, 1.66, 0x39475f], [0.73, 1.95, 0x43536e], [0.82, 2.04, GOLD, SKIN.BRASS], [0.84, 2.11, GOLD, SKIN.BRASS], [0.77, 2.14, 0xdceefa, SKIN.ICE], [0.69, 2.06, 0x3a4860], [0.56, 1.94, 0x26303f]], { sides: N });
  // Frost on the lip, and what has run over it.
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * TAU + s(k, 1) * 0.4;
    K.of(SKIN.ICE).lump(polar(a, 0.8, 2.14), [0.12, 0.05, 0.1], SNOW[k % 4], { n: 7, seed: k });
    if (k % 2 === 0) icicle(K, null, polar(a, 0.83, 2.08), 0.18 + s(k, 2) * 0.3, 0.035, k, { sides: 4, rings: 3 });
  }
  // Ice burns in it: shards, alight from under, and the flame over them.
  G.disc([0, 1.95, 0], UP, 0.6, 0x1c7cc0, { sides: 12 });
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const r = Math.sqrt((k + 0.5) / 13) * 0.56;
    const dir = [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6];
    if (k % 3) K.of(SKIN.ICE).crystal(polar(a, r, 1.9), dir, 0.2 + s(k, 4) * 0.16, 0.075, iceTone, { sides: 5, seed: k, bands: 1 });
    else G.crystal(polar(a, r, 1.9), dir, 0.26, 0.07, ICE.glow, { sides: 5, seed: k, bands: 1, tip: ICE.glowHi });
  }
  const COLD = [0xe4fbff, 0x8ce4ff, 0x4cc4f8, 0x2a9cec];
  flame(G, [0, 1.96, 0], 0.86, 0.3, COLD, { seed: 3, tongues: 4 });
  for (let k = 0; k < 5; k++) flame(G, polar(k * 1.257 + 0.3, 0.36, 1.95), 0.36 + s(k, 5) * 0.24, 0.13, COLD, { seed: k + 5, tongues: 2 });
  return pieces(K, G);
}

let clear = null;
/** Clear ice, for what is seen through it: drawn after the rest, over what stands in it. */
const clearIce = () => (clear ||= withSkins(toonMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false })));

/**
 * A hunter who came for the King and stayed: bones in a hood and mail, the sword still raised, in a block of clear ice.
 * The ice itself is a part of its own, with its own material (`mat`), so that they show through it.
 */
export function buildFrozenBlock(seed) {
  const [K, G, C] = trio(seed);
  const s = luck(seed, 906);
  const top = 2.4 + (seed % 2) * 0.24;
  // The block: an uneven eight-sided thing, broken off short at the top.
  const N = 8;
  const ring = Array.from({ length: N }, (_, k) => {
    const a = ((k + 0.5) / N) * TAU + (s(k, 1) - 0.5) * 0.24;
    const c = Math.cos(a);
    const d = Math.sin(a);
    const r = 1 / Math.max(Math.abs(c) / 0.93, Math.abs(d) / 0.68, (Math.abs(c) / 0.93 + Math.abs(d) / 0.68) / 1.5);
    return [c * r, d * r];
  });
  const rows = [[0, 1], [0.8, 0.97], [1.62, 0.95], [top, 0.8]];
  const at = (i, j) => {
    const [x, z] = ring[i % N];
    const [y, w] = rows[j];
    return [x * w + (j % 3 ? (s(i % N, j + 3) - 0.5) * 0.07 : 0), y + (j === 3 ? (s(i % N, 7) - 0.62) * 0.36 : j ? (s(i % N, j + 8) - 0.5) * 0.24 : 0), z * w];
  };
  C.of(SKIN.ICE);
  shell(C, N, 3, at, (i, j) => [0x2f9ce0, 0x54b4ec, 0x3aa4e4, 0x78c8f4][(i * 3 + j) % 4], { wrap: true, smooth: 0, stuff: SKIN.ICE });
  const crown = [0.05, top + 0.02, -0.02];
  for (let k = 0; k < N; k++) C.face([crown, at(k, 3), at(k + 1, 3)], UP, ice(0.8 + s(k, 14) * 0.15));
  // It is clear only in the middle: white and thick about the foot, frosted over at the top, in jagged edges.
  const M = N * 3;
  const skin = (u, y, o) => {
    const [k, f] = [Math.floor(u / 3), (u % 3) / 3];
    let j = 0;
    while (j < 2 && y > rows[j + 1][0]) j++;
    const t = clamp((y - rows[j][0]) / (rows[j + 1][0] - rows[j][0]), 0, 1);
    const p = lerp3(lerp3(at(k, j), at(k, j + 1), t), lerp3(at((k + 1) % N, j), at((k + 1) % N, j + 1), t), f);
    return [p[0] * o, y, p[2] * o];
  };
  shell(K.of(SKIN.ICE), M, 3, (i, j) => {
    const u = i % M;
    const y = [0, 0.22, 0.42, 0.52 + s(u, 15) ** 1.5 * 0.62][j] + (j === 1 || j === 2 ? (s(u, j + 16) - 0.5) * 0.14 : 0);
    return skin(u, y, [1.1, 1.08, 1.05, 1.003][j] + (j && j < 3 ? (s(u, j + 19) - 0.5) * 0.05 : 0));
  }, (i, j) => ice([0.94, 0.86, 0.76][j] + (s(i, j + 22) - 0.5) * 0.16), { wrap: true, smooth: 0.15, stuff: SKIN.ICE });
  shell(K.of(SKIN.ICE), M, 2, (i, j) => {
    const u = i % M;
    const p = skin(u, top, 1.02);
    const rim = at(Math.round(u / 3) % N, 3)[1];
    return j === 1 ? [p[0], (rim + top) / 2 + 0.03, p[2]] : j === 2 ? go(lerp3(p, crown, 0.4), UP, 0.05 + s(u, 25) * 0.05) : skin(u, top - 0.16 - s(u, 26) ** 2 * 0.62, 1.006);
  }, (i, j) => ice([0.8, 0.95][j] + (s(i, j + 27) - 0.5) * 0.12), { wrap: true, smooth: 0.2, stuff: SKIN.ICE });
  // A crack or two, snow lying on it and blown up against it.
  for (let k = 0; k < N; k++) {
    if (s(k, 36) > 0.5) {
      const a = skin(k * 3 + 0.2, 1 + s(k, 37) * 0.7, 1.004);
      const b = skin(k * 3 + 2.4, 0.9 + s(k, 38) * 1.1, 1.004);
      ribbon(K.of(SKIN.ICE), along((t) => go(lerp3(a, b, t), UP, Math.sin(t * 9 + k) * 0.05), 6), along(() => [Math.cos(((k + 0.9) / N) * TAU), 0, Math.sin(((k + 0.9) / N) * TAU)], 6), (t) => 0.013 * (1 - t) + 0.002, 0xf2fbff, { stuff: SKIN.ICE });
    }
  }
  K.of(SKIN.PLASTER);
  shell(K, 12, 2, (i, j) => { const a = ((i % 12) / 12) * TAU; const w = [1, 0.62, 0][j] * (0.85 + s(i % 12, 39) * 0.3); return [crown[0] + Math.cos(a) * 0.6 * w, crown[1] + [-0.02, 0.09, 0.13][j], crown[2] + Math.sin(a) * 0.42 * w]; }, (i, j) => SNOW[(i + j) % 4], { wrap: true, stuff: SKIN.PLASTER });
  shell(K, 16, 2, (i, j) => { const a = ((i % 16) / 16) * TAU; const w = 1 + (s(i % 16, 40) - 0.5) * 0.2; return [Math.cos(a) * [1.2, 1.04, 0.84][j] * w, [0, 0.1, 0.2][j] * (0.4 + s(i % 16, 41) * 1.2), Math.sin(a) * [0.95, 0.79, 0.6][j] * w]; }, (i, j) => SNOW[(i * 3 + j) % 4], { wrap: true, stuff: SKIN.PLASTER });
  // Air in it.
  for (let k = 0; k < 12; k++) K.of(SKIN.ICE).orb([(s(k, 29) - 0.5) * 1.3, 0.3 + s(k, 30) * 1.9, (s(k, 31) - 0.5) * 0.8], 0.014 + s(k, 32) * 0.018, 0xf4fcff, { rows: 3, sides: 5 });
  figure(K, seed);
  return [...pieces(K, G), ...pieces(C).filter((p) => p.geo).map((p) => ({ ...p, mat: clearIce() }))];
}

/** The hunter in the ice, about 1.7 m to the crown of the hood, looking to +z. */
function figure(K, seed) {
  const dry = { bone: { ...BONES.fresh, lo: 0x8e9cac, mid: 0xc8d2da, hi: 0xf0f4f6 }, seed };
  const [coat, trim, mail] = seed % 2 ? [0x7a3a34, 0xb08a4c, 0x76828e] : [0x3c5a48, 0x8c7a4a, 0x6e7a88];
  const s = luck(seed, 907);
  const hip = 0.86;
  for (const e of [-1, 1]) {
    const knee = [e * 0.15, 0.48, 0.05 + (e > 0 ? 0.08 : 0)];
    const heel = [e * 0.18, 0.1, e > 0 ? 0.1 : -0.12];
    limb(K.of(SKIN.CLOTH), [[e * 0.1, hip, 0], knee], (t) => 0.1 - t * 0.022, shade(0x4a4e5c, 0.9 + s(1, e + 3) * 0.2), { sides: 7, stuff: SKIN.CLOTH });
    limb(K.of(SKIN.LEATHER), [go(knee, UP, 0.03), lerp3(knee, heel, 0.5), heel], (t) => 0.092 - t * 0.02, 0x50382a, { sides: 7, stuff: SKIN.LEATHER });
    blobby(K, go(heel, [0, -0.04, 0.09], 1), [0.075, 0.07, 0.15], () => 0x46301f, { sides: 7, rows: 4, stuff: SKIN.LEATHER });
  }
  // A coat of mail to the thigh, split before and behind, and the coat over it.
  const N = 12;
  const skirt = [[0.62, 0.24, 0.19], [0.84, 0.19, 0.15], [1.0, 0.18, 0.14], [1.22, 0.23, 0.165], [1.42, 0.22, 0.15], [1.5, 0.1, 0.09]];
  shell(K.of(SKIN.CLOTH), N, 5, (i, j) => { const a = ((i % N) / N) * TAU; const [y, rx, rz] = skirt[j]; return [Math.cos(a) * rx * (j ? 1 : 1 + s(i % N, 5) * 0.2), y - (j ? 0 : s(i % N, 6) * 0.14), Math.sin(a) * rz * (j ? 1 : 1.1)]; }, (i, j) => (j === 0 ? shade(mail, 0.86 + (i % 2) * 0.16) : i === 2 || i === 3 ? shade(mail, 0.9 + (j % 2) * 0.2) : shade(coat, 0.88 + s(i, j + 7) * 0.2)), { wrap: true, stuff: SKIN.CLOTH, smooth: 0.8 });
  K.of(SKIN.LEATHER).turn([0, 0.94, 0], 'y', [[0.2, 0, 0x3a2a1e], [0.205, 0.035, 0x4a3626], [0.2, 0.07, 0x3a2a1e]], { sides: 12, squash: 0.78 });
  K.of(SKIN.BRASS).box(-0.045, 0.93, 0.155, 0.045, 1.02, 0.18, trim);
  // The skull in its hood, tipped back to look up at what came.
  skull(K, [0, 1.6, 0.03], 0.135, 0, { ...dry, pitch: -0.14 });
  const hood = (i, j) => { const a = -0.42 + (i / 10) * (Math.PI + 0.84); const t = j / 4; const r = 0.2 - t * t * 0.17; return [Math.cos(a) * r, 1.6 + Math.sin(a) * r * 1.12 + t * 0.03, 0.12 - t * 0.3]; };
  shell(K.of(SKIN.CLOTH), 10, 4, hood, (i, j) => shade(coat, 0.8 + s(i, j + 12) * 0.2), { side: 1, stuff: SKIN.CLOTH });
  shell(K.of(SKIN.CLOTH), 10, 4, (i, j) => go(hood(i, j), [0, 0, 1], -0.012), () => shade(coat, 0.42), { side: -1, stuff: SKIN.CLOTH });
  limb(K.of(SKIN.CLOTH), along((t) => hood(t * 10, 0), 10), 0.024, trim, { sides: 5, stuff: SKIN.CLOTH });
  shell(K.of(SKIN.CLOTH), 10, 2, (i, j) => { const a = ((i % 10) / 10) * TAU; return [Math.cos(a) * [0.27, 0.2, 0.1][j], [1.38, 1.47, 1.53][j] - (j ? 0 : s(i % 10, 16) * 0.05), Math.sin(a) * [0.21, 0.16, 0.1][j]]; }, (i) => shade(coat, 0.9 + (i % 2) * 0.12), { wrap: true, stuff: SKIN.CLOTH });
  // The sword arm up, the shield arm before the chest.
  const sleeve = (P, r) => limb(K.of(SKIN.CLOTH), P, (t) => r * (1 - t * 0.2), (t, q) => shade(mail, 0.86 + (Math.round(t * 9 + q) % 2) * 0.16), { sides: 6, stuff: SKIN.CLOTH });
  const [sh, el, ha] = [[-0.24, 1.4, 0], [-0.46, 1.52, 0.06], [-0.44, 1.8, 0.12]];
  sleeve([sh, el], 0.075);
  longBone(K.of(SKIN.BONE), el, ha, 0.03, dry);
  blobby(K.of(SKIN.LEATHER), ha, [0.055, 0.06, 0.055], () => 0x50382a, { sides: 6, rows: 4, stuff: SKIN.LEATHER });
  K.in(go(ha, [0, -0.07, 0], 1), { roll: -0.5, pitch: -0.2 }, () => sword(K, { len: 0.78, wide: 0.075, blade: 0xc4d2de, hilt: trim, grip: 0x4a3222 }));
  const [sl, sr, st] = [[0.24, 1.4, 0], [0.42, 1.18, 0.1], [0.3, 1.1, 0.3]];
  sleeve([sl, sr], 0.075);
  longBone(K.of(SKIN.BONE), sr, st, 0.03, dry);
  K.in([0.33, 1.08, 0.33], { yaw: 0.35, pitch: -0.12 }, () => shield(K, { r: 0.3, paint: coat, rim: 0x8a96a4, boss: trim, boards: 5, sides: 14 }));
}

/**
 * A waterfall that froze as it fell: ropes of ice run together, bulging where it comes over a ledge, icicles under each bulge, a
 * fan of rime at its foot. `line` is the rock behind it from the foot up, as [z, y] (metres, z less the further back).
 */
export function buildIceFall(seed, line = [[0, 0], [-0.4, 7], [-2.6, 7.2], [-3, 10.5], [-5.6, 10.7], [-6, 14]], w0 = 2.3, w1 = 1.35) {
  const [K, G] = trio(seed);
  const s = luck(seed, 908);
  // The line, its corners taken off.
  let run = line;
  for (let k = 0; k < 2; k++) run = [run[0], ...run.slice(1).flatMap((b, i) => { const a = run[i]; return [[a[0] * 0.72 + b[0] * 0.28, a[1] * 0.72 + b[1] * 0.28], [a[0] * 0.28 + b[0] * 0.72, a[1] * 0.28 + b[1] * 0.72]]; }), run.at(-1)];
  const nv = run.length - 1;
  const ROPES = 7;
  const nu = ROPES * 3 - 1;
  const lie = (j) => {
    const [a, b] = [run[Math.max(0, j - 1)], run[Math.min(nv, j + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
  const spot = (i, j) => {
    const [z, y] = run[j];
    const [nz, ny] = lie(j);
    const u = (i / nu) * 2 - 1;
    const rope = Math.floor((i + 1) / 3);
    const groove = i % 3 === 2;
    const w = w0 + (w1 - w0) * (j / nv) + (s(j >> 2, i > nu / 2 ? 2 : 1) - 0.5) * 0.5;
    const out = Math.abs(u) > 0.99 ? -0.25 : (groove ? 0.2 : 0.42 + s(rope, 3) * 0.3 + Math.sin(y * 0.9 + rope * 2.1) * 0.12) * (1 - u * u * 0.45) + Math.max(0, 1 - y / 1.6) ** 2 * 0.7;
    return [u * w + (groove ? 0 : (s(rope, 4) - 0.5) * 0.12) + Math.sin(y * 0.5 + rope) * 0.07, Math.max(0, y + ny * out), z + nz * out];
  };
  shell(K.of(SKIN.ICE), nu, nv, spot, null, { side: -1, stuff: SKIN.ICE, smooth: 0.85, paint: (i, j, p) => (i % 3 === 2 ? ice(0.08 + s(i, j) * 0.16) : mix(ice(0.36 + vnoise(Math.floor((i + 1) / 3) * 1.7 + seed, p[1] * 0.4, seed + 3) * 0.62), SNOW[1], Math.max(0, lie(j)[1] - 0.3))) });
  for (let j = 1; j < nv; j++) {
    // Where a ledge turns down into a fall.
    if (!(lie(j)[1] < 0.75 && lie(j + 1)[1] >= 0.75)) continue;
    for (let k = 0; k < 8; k++) {
      const p = spot(clamp(Math.round(((k + 0.5) / 8) * nu), 1, nu - 1), j);
      icicle(K.of(SKIN.ICE), k % 3 ? null : G, [p[0], p[1] - 0.1, p[2] + 0.05], 0.8 + s(k, j + 5) * 1.9, 0.09 + s(k, j + 6) * 0.07, seed * 9 + j * 8 + k, { sides: 5, rings: 4 });
    }
  }
  const on = between(spot);
  for (let k = 0; k < 4; k++) vein(K, G, on, wander(seed * 5 + k, 4 + k * 4.4, 2 + s(k, 9) * nv * 0.4, 0.05, nv / 26, 12, 0.4).map(([i, j]) => [clamp(i, 1, nu - 1), clamp(j, 1, nv - 1)]), (t) => 0.05 * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) + 0.004, (t) => mix(ICE.glow, ICE.glowHi, t), { side: -1, lip: ICE.deep, lift: 0.05 });
  // The rime its spray left on the floor.
  const N = 18;
  shell(K.of(SKIN.PLASTER), N, 3, (i, j) => {
    const a = (i / N) * Math.PI;
    const w = 1 + (s(i, 10) - 0.5) * 0.24;
    return [Math.cos(a) * [3.1, 2.7, 2.2, 1.2][j] * w, [0, 0.16, 0.42, 1.0][j] * (0.5 + s(i, j + 11) * 0.8), run[0][0] + 0.2 + Math.sin(a) * [2.3, 1.95, 1.5, 0.8][j] * w];
  }, (i, j) => (s(i, j + 15) > 0.7 ? ice(0.72) : SNOW[(i * 3 + j) % 4]), { smooth: 0.4, side: 1, stuff: SKIN.PLASTER });
  return pieces(K, G);
}
