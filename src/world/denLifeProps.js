import { SKIN, Joiner, pieces } from './joinery.js';
import { luck, ramp } from './nestKit.js';
import { TAU, UP, along, blobby, clamp, cross, go, limb, mix, polar, shade, shell, unit, vnoise } from './formKit.js';
import { hash3 } from '../engine/voxel.js';

/**
 * The small things every den may have along its walls and in its air (planned in instanceLife.js): stalagmites, loose stones,
 * candles, coral, shells, the boss's gold, and the bats, gulls, jellyfish and fish that live there. Metres, y up; from fixed seeds.
 */

const pair = (seed) => [new Joiner(seed * 101 + 7), new Joiner(seed * 101 + 53)];
const ring = (i, n) => ((((i % n) + n) % n) / n) * TAU;

/** A stone spire that dripped up from the floor, with one or two small ones by it: `lo` at the foot to `hi` at its wet tip. */
export function buildStalagmite(seed, lo, hi) {
  const [K] = pair(seed);
  const s = luck(seed, 981);
  const spires = 1 + Math.floor(s(1) * 3);
  for (let k = 0; k < spires; k++) {
    const h = k ? 0.55 + s(k, 2) * 0.5 : 1.25 + s(k, 2) * 0.75;
    const r = k ? 0.11 + s(k, 3) * 0.05 : 0.19 + s(k, 3) * 0.08;
    const c = k ? polar(s(k, 4) * TAU, 0.27 + s(k, 5) * 0.08, 0) : [0, 0, 0];
    const lean = [(s(k, 6) - 0.5) * 0.1, (s(k, 7) - 0.5) * 0.1];
    const n = k ? 4 : 7;
    const sides = k ? 7 : 9;
    // Each ring a skirt of stone that ran a little over the last one, thicker on the side the water keeps to.
    const at = (i, j) => {
      const b = j >> 1;
      const t = Math.min(1, (b + (j % 2 ? 0.5 + s(b, k + 12) * 0.35 : 0)) / n);
      const q = ring(i, sides);
      const w = j === n * 2 ? 0.012 : (r * (1 - t) ** 0.72 * (1 + 0.9 * Math.exp(-t * h * 7)) + 0.025) * (j % 2 ? 1.05 + s(b, k + 20) * 0.16 : 0.88) * (1 + 0.12 * Math.sin(q * 3 + seed + k) + 0.08 * Math.sin(q * 2 - seed + b));
      return [c[0] + lean[0] * t * h + Math.cos(q) * w, t * h - (j % 2 ? 0.03 * s(b, k + 30) : 0) - (j ? 0 : 0.04), c[2] + lean[1] * t * h + Math.sin(q) * w];
    };
    shell(K.of(SKIN.STONE), sides, n * 2, at, null, {
      wrap: true, stuff: SKIN.STONE, smooth: 0.65,
      paint: (i, j) => shade(mix(lo, hi, clamp((j / (n * 2)) * 0.95 + (hash3(((i % sides) + sides) % sides, j >> 2, seed + k, 982) - 0.4) * 0.3, 0, 1)), j === n * 2 ? 1.2 : j % 2 ? 1.08 : 0.8),
    });
  }
  // Stone that ran out round their feet, and crumbs of it.
  K.of(SKIN.STONE).mound(0, 0, 0.42, 0.07, [lo, mix(lo, hi, 0.25)], { seed, rings: 2, sides: 10, y: -0.01, rough: 0.5, hem: 0.02 });
  for (let k = 0; k < 3; k++) K.of(SKIN.STONE).lump(polar(s(k, 8) * TAU, 0.36 + s(k, 9) * 0.1, 0.03), [0.06 + s(k, 10) * 0.04, 0.045, 0.06], mix(lo, hi, 0.3 + s(k, 11) * 0.4), { seed: seed * 7 + k });
  return pieces(K);
}

/** A few loose stones, broken from the walls, with grit between them. */
export function buildPebbles(seed, lo, hi) {
  const [K] = pair(seed + 300);
  const s = luck(seed, 983);
  for (let k = 0; k < 7; k++) {
    const r = k < 4 ? 0.09 + s(k, 1) * 0.08 : 0.035 + s(k, 1) * 0.025;
    const [x, , z] = polar(k * 2.4 + s(k, 2) * 1.2, 0.12 + Math.sqrt(k / 7) * 0.36);
    K.of(SKIN.STONE).lump([x, r * 0.42, z], [r * (1 + s(k, 3) * 0.35), r * 0.72, r], mix(lo, hi, 0.25 + s(k, 4) * 0.55), { seed: seed * 11 + k });
  }
  return pieces(K);
}

/** Stubby candles of different heights, lit, standing in the wax that has run off them. */
export function buildCandles(seed) {
  const [K, G] = pair(seed + 600);
  const s = luck(seed, 984);
  const WAX = [0xc9b88e, 0xe9dcb8, 0xf8f0d8];
  K.of(SKIN.BONE).mound(0, 0, [0.27, 0.24], 0.035, [WAX[0], WAX[1]], { seed, rings: 2, sides: 10, rough: 0.6, hem: 0.01 });
  for (let k = 0; k < 5; k++) {
    const [x, , z] = k ? polar(k * 1.7 + s(k, 1), 0.14 + s(k, 2) * 0.06) : [0.01, 0, 0];
    const h = k ? 0.13 + s(k, 3) * 0.2 : 0.42;
    const r = 0.036 + s(k, 4) * 0.016;
    // A shaft melted to a cup at the top, its lip burnt down on one side, with drips down it.
    const low = s(k, 5) * TAU;
    const lip = (q) => h - 0.018 + 0.018 * Math.cos(q - low);
    shell(K.of(SKIN.BONE), 8, 3, (i, j) => {
      const q = ring(i, 8);
      const w = r * [1.25, 1, 1.04, 0.62][j] * (1 + 0.1 * Math.sin(q * 3 + k));
      return [x + Math.cos(q) * w, [0, h * 0.4, lip(q), h - 0.035][j], z + Math.sin(q) * w];
    }, (i, j) => WAX[j === 2 ? 2 : j ? 1 : 0], { wrap: true, stuff: SKIN.BONE, smooth: 0.8 });
    K.disc([x, h - 0.034, z], UP, r * 0.64, 0xffe2a0, { sides: 8 });
    for (let d = 0; d < 2; d++) {
      const q = low + d * 1.3;
      const l = h * (0.4 + s(d, k + 6) * 0.4);
      limb(K, [[x + Math.cos(q) * r, h - 0.02, z + Math.sin(q) * r], [x + Math.cos(q) * r * 1.12, h - 0.02 - l * 0.6, z + Math.sin(q) * r * 1.12], [x + Math.cos(q) * r * 1.16, h - 0.02 - l, z + Math.sin(q) * r * 1.16]], (t) => 0.007 + t * 0.006, WAX[2], { sides: 4, stuff: SKIN.BONE });
    }
    K.of(SKIN.BARE).bar([x, h - 0.04, z], [x + 0.004, h + 0.012, z], 0.006, 0.006, 0x2a2018);
    const f = 0.075 + s(k, 7) * 0.03;
    G.of().crystal([x + 0.004, h + 0.008, z], [0.04, 1, 0.02], f, 0.017, (t) => ramp([0xff7a1c, 0xffb040, 0xffe49a], t), { sides: 6, bands: 2, seed: k, foot: 1, tip: 0xfff2c0 });
  }
  return pieces(K, G);
}

/** Branching coral, `seed` choosing pink, orange or sea-green; the living tips shine. */
export function buildCoral(seed) {
  const [K, G] = pair(seed + 900);
  const s = luck(seed, 985);
  const C = [[0x7a2444, 0xe0587e, 0xff9ab2, 0xffd2de], [0x7a3a12, 0xe07c30, 0xffb060, 0xffe0b0], [0x125a50, 0x2fae90, 0x62e0bc, 0xc6fff0]][((seed % 3) + 3) % 3];
  let n = 0;
  const grow = (p, d, len, r, deep) => {
    const k = n++;
    const bow = unit(cross(d, [s(k, 1) - 0.5, 0.2, s(k, 2) - 0.5]));
    const way = along((t) => go(go(p, d, len * t), bow, Math.sin(t * Math.PI) * len * 0.1), 2);
    const end = way[2];
    limb(K.of(SKIN.CLAY), way, (t) => r * (1 - t * 0.3), null, { sides: 5, stuff: SKIN.CLAY, smooth: 0.8, capB: C[2], paint: (t, q, m, j) => shade(ramp(C, clamp((p[1] + (end[1] - p[1]) * t) / 1.1, 0, 0.8)), 0.86 + hash3(j, m, seed + k, 986) * 0.28) });
    if (!deep) {
      G.of().orb(go(end, d, r * 0.3), r * 0.86, C[3], { rows: 2, sides: 5 });
      return;
    }
    const a0 = s(k, 3) * TAU;
    for (let q = 0; q < 2; q++) {
      const a = a0 + q * Math.PI + (s(k, 4 + q) - 0.5);
      const lean = 0.42 + s(k, 8 + q) * 0.3;
      grow(end, unit([d[0] * 0.4 + Math.cos(a) * lean, Math.sqrt(1 - lean * lean), d[2] * 0.4 + Math.sin(a) * lean]), len * (0.62 + s(k, 12 + q) * 0.3), r * 0.76, deep - 1);
    }
  };
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + s(k, 20);
    grow(polar(a, 0.09, 0.03), unit([Math.cos(a) * 0.5, 0.95, Math.sin(a) * 0.5]), 0.38 + s(k, 21) * 0.18, 0.06, 2);
  }
  K.of(SKIN.STONE).mound(0, 0, 0.26, 0.09, [0x6c6a62, 0x8c887a], { seed, rings: 2, sides: 8, rough: 0.5, hem: 0.02 });
  return pieces(K, G);
}

/** A cockle lying dome up at `p`, ribbed from its hinge to its lip. */
function cockle(K, [x, y, z], r, yaw, [lo, hi]) {
  K.of(SKIN.BONE).in([x, y, z], yaw, () => {
    const at = (i, j) => {
      const a = -1.35 + (i / 8) * 2.7;
      const t = j / 3;
      const o = r * t * (i % 2 ? 1.05 : 0.96);
      return [Math.sin(a) * o, Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI) * r * 0.46 * (1 - (a / 1.35) ** 4) + 0.003, Math.cos(a) * o - r * 0.4];
    };
    shell(K, 8, 3, at, (i, j) => mix(i % 2 ? lo : hi, hi, j === 1 ? 0.35 : 0), { stuff: SKIN.BONE, smooth: 0.5, side: 1 });
    K.orb([0, 0.02, -r * 0.42], [r * 0.2, r * 0.13, r * 0.12], lo, { rows: 2, sides: 5 });
  });
}

/** Shells and a starfish on the sand. */
export function buildShells(seed) {
  const [K] = pair(seed + 1200);
  const s = luck(seed, 987);
  const tones = [[0xc09a78, 0xf8ecd8], [0xd08a78, 0xffdcc8], [0xa492b4, 0xf0e6ff], [0xb8a070, 0xf4e8c0]];
  for (let k = 0; k < 4; k++) cockle(K, polar(k * 1.6 + s(k, 1), 0.2 + s(k, 2) * 0.2, 0.002), 0.06 + s(k, 3) * 0.04, s(k, 4) * TAU, tones[(seed + k) % 4]);
  // A whelk: whorls from the lip up to the point.
  const yaw = s(1, 5) * TAU;
  K.of(SKIN.BONE).in(polar(4.4 + s(2, 5), 0.3, 0.045), yaw, () => {
    const c = tones[(seed + 1) % 4];
    K.turn([0, 0, -0.1], 'z', [[0.012, 0, c[1]], [0.045, 0.03, c[1]], [0.058, 0.075, c[0]], [0.044, 0.1, c[1]], [0.048, 0.115, c[0]], [0.032, 0.14, c[1]], [0.034, 0.152, c[0]], [0.018, 0.18, c[1]], [0.003, 0.22, c[0]]], { sides: 8, smooth: 0.6 });
  });
  // The starfish: five arms, ridged, curling a little at their ends.
  const [cx, , cz] = polar(2.2 + s(3, 5), 0.13);
  const c = [0xe8622e, 0xd0466a, 0xf09a3a][((seed % 3) + 3) % 3];
  const spin = s(4, 5) * TAU;
  const N = 10;
  shell(K.of(SKIN.LEATHER), N * 2, 3, (i, j) => {
    const q = (((i % (N * 2)) + N * 2) % (N * 2)) / (N * 2);
    const arm = Math.abs(((q * 5) % 1) - 0.5) * 2;
    const o = [1, 0.8, 0.45, 0][j];
    const a = q * TAU + spin;
    const w = (0.055 + 0.115 * arm ** 2.4) * o;
    return [cx + Math.cos(a) * w, [0.002, 0.02, 0.034, 0.042][j] + (j === 0 ? arm ** 3 * 0.01 : 0), cz + Math.sin(a) * w];
  }, (i, j) => (j === 1 ? mix(c, 0xffe0b0, 0.4) : j === 0 ? shade(c, 0.8) : c), { wrap: true, stuff: SKIN.LEATHER, smooth: 0.6 });
  return pieces(K);
}

const GOLD = [0x7a4c10, 0xb8801a, 0xe0a828, 0xffcf4a, 0xfff0a8];

/** A low heap of gold coins for a boss's hoard, with a cup in it, a few gems and a string of pearls. */
export function buildCoinHeap(seed) {
  const [K, G] = pair(seed + 1500);
  const s = luck(seed, 988);
  const R = 0.78;
  const top = (x, z) => {
    const d = Math.min(1, Math.hypot(x, z) / R);
    return 0.36 * (1 - d ** 1.6) + (vnoise(x * 5 + 9, z * 5 + 9, seed) - 0.5) * 0.12 * (1 - d ** 3);
  };
  const lie = (x, z) => unit([top(x - 0.04, z) - top(x + 0.04, z), 0.08, top(x, z - 0.04) - top(x, z + 0.04)]);
  shell(K.of(SKIN.BRASS), 20, 5, (i, j) => {
    const [x, , z] = polar(ring(i, 20) + j * 0.12, ((5 - j) / 5) * R * (1 + 0.06 * Math.sin(ring(i, 20) * 3 + seed)));
    return [x, j ? Math.max(0, top(x, z)) - 0.012 : -0.03, z];
  }, (i, j) => ramp(GOLD, 0.08 + hash3(i, j, seed, 989) * 0.3), { wrap: true, stuff: SKIN.BRASS, smooth: 0.75 });
  for (let k = 0; k < 104; k++) {
    const [x, , z] = polar(s(k, 2) * TAU, Math.sqrt(s(k, 1)) * (R + 0.08));
    const n = unit(go(lie(x, z), [s(k, 3) - 0.5, 0.1, s(k, 4) - 0.5], 0.8));
    const u = unit(cross(n, [0.3, 0.1, 1]));
    const v = cross(n, u);
    const r = 0.046 + s(k, 5) * 0.016;
    const c = k % 11 ? ramp(GOLD, 0.42 + s(k, 6) * 0.42) : 0xc8d0d6;
    const mid = [x, Math.max(0, top(x, z)) + 0.008, z];
    const rim = (e, h) => Array.from({ length: 6 }, (_, i) => go(go(go(mid, u, Math.cos((i / 6) * TAU) * r * e), v, Math.sin((i / 6) * TAU) * r * e), n, h));
    const [a, b] = [rim(1, 0.008), rim(1, -0.008)];
    K.of(SKIN.BRASS).face(a, n, c);
    for (let i = 0; i < 6; i++) if (a[i][1] + b[i][1] < mid[1] * 2 + 0.004) K.face([a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]], unit([a[i][0] + a[(i + 1) % 6][0] - mid[0] * 2, a[i][1] + a[(i + 1) % 6][1] - mid[1] * 2, a[i][2] + a[(i + 1) % 6][2] - mid[2] * 2]), shade(c, 0.74));
  }
  const on = (a, o, sunk = 0) => {
    const p = polar(a + seed, o);
    return [p[0], Math.max(0, top(p[0], p[2])) - sunk, p[2]];
  };
  // A goblet on its side.
  K.in(on(0.6, 0.36, -0.05), { yaw: seed * 1.7, pitch: 1.2, roll: 0.3 }, () => K.of(SKIN.BRASS).turn([0, -0.1, 0], 'y', [[0.06, 0, GOLD[2]], [0.062, 0.012, GOLD[3]], [0.016, 0.03, GOLD[2]], [0.014, 0.08, GOLD[3]], [0.05, 0.1, GOLD[2]], [0.074, 0.15, GOLD[3]], [0.07, 0.21, GOLD[4]], [0.06, 0.21, GOLD[2]], [0.056, 0.15, GOLD[0]], [0, 0.115, GOLD[0]]], { sides: 9, smooth: 0.8 }));
  // Gems, cut and shining.
  const gems = [0xff3b5c, 0x3bb8ff, 0x3cdc64, 0xb060ff];
  for (let k = 0; k < 5; k++) G.of().crystal(on(k * 1.26 + 1.4, 0.14 + s(k, 7) * 0.4, 0.02), [(s(k, 8) - 0.5) * 0.8, 1, (s(k, 9) - 0.5) * 0.8], 0.085 + s(k, 10) * 0.03, 0.036, (t) => mix(shade(gems[k % 4], 0.6), gems[k % 4], t), { sides: 6, bands: 2, seed: k, foot: 1, tip: mix(gems[k % 4], 0xffffff, 0.5) });
  for (let k = 0; k < 14; k++) K.of(SKIN.BONE).orb(go(on(3.4 + k * 0.075, 0.3 + Math.sin(k * 0.6) * 0.1), UP, 0.016), 0.017, 0xf4eee2, { rows: 2, sides: 5 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ what moves in the air and the water ------------------------------------------------------------ */

/** A cave bat, wings spread along x, nose to +z, red eyes. */
export function buildBat() {
  const [K, G] = pair(1801);
  K.foot = 1;
  const FUR = [0x1c1622, 0x3a3044, 0x5a4c62];
  limb(K.of(SKIN.STRAW), [[0, 0.1, -0.12], [0, 0.115, -0.04], [0, 0.125, 0.05], [0, 0.14, 0.12]], (t) => 0.02 + 0.05 * Math.sin(Math.min(1, t * 1.1 + 0.1) * Math.PI * 0.9), null, { sides: 7, stuff: SKIN.STRAW, smooth: 0.8, paint: (t, q) => ramp(FUR, 0.4 + Math.cos(q) * 0.25) });
  blobby(K, [0, 0.155, 0.13], [0.045, 0.042, 0.05], null, { sides: 7, rows: 4, stuff: SKIN.STRAW, paint: (i, j) => ramp(FUR, 0.35 + j * 0.13) });
  K.orb([0, 0.143, 0.178], [0.018, 0.014, 0.016], 0x7a5a5c, { rows: 2, sides: 5 });
  for (const e of [-1, 1]) {
    // Tall ears, eyes, and a wing: arm, thumb claw, four long fingers, skin stretched between them.
    K.of(SKIN.LEATHER).face([[e * 0.014, 0.185, 0.125], [e * 0.05, 0.172, 0.12], [e * 0.05, 0.25, 0.115]], [0, 0, 1], 0x6a4850);
    K.face([[e * 0.014, 0.185, 0.12], [e * 0.05, 0.172, 0.115], [e * 0.05, 0.25, 0.11]], [0, 0, -1], FUR[0]);
    G.orb([e * 0.022, 0.163, 0.172], 0.0085, 0xff3b3b, { rows: 2, sides: 5 });
    const shoulder = [e * 0.045, 0.135, 0.05];
    const elbow = [e * 0.15, 0.19, -0.02];
    const wrist = [e * 0.22, 0.185, 0.085];
    const tips = [[e * 0.4, 0.15, 0.06], [e * 0.36, 0.135, -0.05], [e * 0.26, 0.125, -0.11], [e * 0.14, 0.12, -0.13]];
    const root = [e * 0.03, 0.115, -0.1];
    for (const [a, b, r] of [[shoulder, elbow, 0.011], [elbow, wrist, 0.009], ...tips.map((t) => [wrist, t, 0.0045])]) limb(K, [a, b], r, FUR[1], { sides: 4, stuff: SKIN.LEATHER });
    K.of(SKIN.BONE).bar(wrist, go(wrist, [e * 0.2, 0.5, 1], 0.03), 0.007, 0.002, 0xd8c8a8);
    const sag = (a, b) => go(go(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], 0.5), [wrist[0] - (a[0] + b[0]) / 2, 0.02, wrist[2] - (a[2] + b[2]) / 2], 0.22);
    for (const [a, b] of [[tips[0], tips[1]], [tips[1], tips[2]], [tips[2], tips[3]], [tips[3], root]]) {
      const m = sag(a, b);
      for (const up of [1, -1]) for (const [p, q] of [[a, m], [m, b]]) K.of(SKIN.LEATHER).face([wrist, p, q], [0, up, 0], up > 0 ? 0x4a3646 : 0x33262f);
    }
    for (const up of [1, -1]) {
      K.of(SKIN.LEATHER).face([wrist, root, elbow], [0, up, 0], 0x4a3646);
      K.face([elbow, root, shoulder], [0, up, 0], 0x4a3646);
    }
  }
  return pieces(K, G);
}

/** A gull gliding, wings along x, beak to +z. */
export function buildGull() {
  const [K] = pair(1802);
  K.foot = 1;
  const [WHITE, GREY, BACK, INK] = [0xf6f6f2, 0xd2d8dc, 0xa8b2ba, 0x26282c];
  limb(K.of(SKIN.CLOTH), [[0, 0.13, -0.27], [0, 0.125, -0.14], [0, 0.12, 0.02], [0, 0.135, 0.14], [0, 0.155, 0.2]], (t) => [0.02, 0.055, 0.075, 0.055, 0.042][Math.round(t * 4)], null, { sides: 8, stuff: SKIN.CLOTH, smooth: 0.9, paint: (t, q) => (Math.cos(q) > 0.55 && t > 0.2 && t < 0.7 ? BACK : mix(GREY, WHITE, 0.5 + Math.cos(q) * 0.5)) });
  blobby(K, [0, 0.17, 0.215], [0.042, 0.042, 0.055], null, { sides: 7, rows: 4, stuff: SKIN.CLOTH, paint: () => WHITE });
  K.of(SKIN.BONE).bar([0, 0.166, 0.26], [0, 0.156, 0.325], 0.026, 0.022, 0xf2b02c, { to: [0.3, 0.4] });
  K.orb([0, 0.152, 0.312], [0.007, 0.008, 0.007], 0xd83a2a, { rows: 2, sides: 4 });
  for (const e of [-1, 1]) {
    K.of(SKIN.BARE).orb([e * 0.034, 0.182, 0.236], 0.008, INK, { rows: 2, sides: 5 });
    // The wing: up to the wrist, down to a black tip with white spots, trailing feathers behind.
    const P = [[0.05, 0.145, 0.06, 0.18], [0.2, 0.2, 0.09, 0.2], [0.34, 0.225, 0.1, 0.17], [0.48, 0.21, 0.05, 0.12], [0.62, 0.18, -0.03, 0.03]];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [P[k], P[k + 1]];
      const L = (p, t, up) => [e * p[0], p[1] + (up > 0 ? 0.012 : -0.002) * (1 - t) - t * 0.012, p[2] - p[3] * t];
      for (const up of [1, -1]) {
        const c = up > 0 ? BACK : WHITE;
        K.of(SKIN.CLOTH).face([L(a, 0, up), L(b, 0, up), L(b, 0.6, up), L(a, 0.6, up)], [0, up, 0], k === 3 ? INK : c);
        K.face([L(a, 0.6, up), L(b, 0.6, up), L(b, 1, up), L(a, 1, up)], [0, up, 0], k > 2 ? INK : k === 2 ? mix(c, INK, 0.45) : up > 0 ? WHITE : GREY);
      }
      K.face([L(a, 0, 1), L(b, 0, 1), L(b, 0, -1), L(a, 0, -1)], [0, 0.2, 1], k > 2 ? INK : WHITE);
      if (k < 3) for (let f = 0; f < 3; f++) K.of(SKIN.STRAW).leaf({ at: L([a[0] + ((b[0] - a[0]) * (f + 0.5)) / 3, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (a[3] + b[3]) / 2], 0.85, 1), yaw: Math.PI, up: -0.05, down: 0.05, len: 0.075, w: [0.024, 0.026, 0.014], color: k > 1 ? INK : WHITE });
    }
    K.of(SKIN.BARE).orb([e * 0.55, 0.196, -0.02], [0.014, 0.004, 0.014], WHITE, { rows: 2, sides: 5 });
  }
  for (let k = -2; k <= 2; k++) K.of(SKIN.STRAW).leaf({ at: [k * 0.012, 0.13, -0.25], yaw: Math.PI + k * 0.2, up: 0.02, down: -0.05, len: 0.13, w: [0.018, 0.026, 0.024], color: WHITE });
  return pieces(K);
}

/** A glowing jellyfish: a ribbed bell with a frilled hem, frilled arms under it and long trailing threads. */
export function buildJelly(seed) {
  const [K, G] = pair(1810 + seed);
  K.foot = 1;
  G.foot = 1;
  const [lo, hi] = [[0xe04cbc, 0xffc8f0], [0x2cc8ba, 0xc8fff6], [0x6f6af0, 0xd8d6ff]][((seed % 3) + 3) % 3];
  const s = luck(seed, 990);
  const N = 14;
  const at = (inn) => (i, j) => {
    const q = ring(i, N);
    const a = [0.02, 0.0, 0.28, 0.62, 1][j];
    const w = [0.335, 0.35, 0.325, 0.215, 0][j] * (1 - inn) * (1 + (i % 2 ? 0.03 : -0.03) * (1 - a));
    return [Math.cos(q) * w, [-0.03 - (i % 2 ? 0.03 : 0), 0.03, 0.14, 0.23, 0.27][j] - inn * 0.2 * a, Math.sin(q) * w];
  };
  shell(G, N, 4, at(0), null, { wrap: true, paint: (i, j) => mix(shade(lo, 0.72), hi, [0.55, 0.15, 0.3, 0.6, 0.9][j] * (i % 2 ? 1 : 0.62)) });
  shell(G, N, 4, at(0.12), null, { wrap: true, side: -1, paint: (i, j) => mix(shade(lo, 0.45), lo, j / 5) });
  // Four rings of light in the crown.
  for (let k = 0; k < 4; k++) G.orb(polar(k * 1.571 + 0.5, 0.1, 0.262), [0.034, 0.012, 0.034], mix(hi, 0xffffff, 0.4), { rows: 2, sides: 6 });
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + s(k, 1);
    const w = along((t) => go(polar(a + t * 1.4, 0.07 - t * 0.01, 0.1 - t * 0.5), [Math.sin(t * 7 + k), 0, Math.cos(t * 7 + k)], 0.02), 4);
    limb(G, w, (t) => 0.034 * (1 - t) + 0.005, (t) => mix(mix(lo, hi, 0.35), shade(lo, 0.5), t), { sides: 4 });
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 0.698 + s(k, 2) * 0.3;
    const l = 0.4 + s(k, 3) * 0.32;
    limb(G, along((t) => polar(a + Math.sin(t * 4 + k) * 0.12, 0.31 - t * 0.07, 0.01 - t * l), 4), (t) => 0.0085 * (1 - t) + 0.0025, (t) => mix(lo, shade(lo, 0.4), t), { sides: 3 });
  }
  return pieces(K, G);
}

/** A silver fish, nose to +z. */
export function buildFish() {
  const [K] = pair(1803);
  K.foot = 1;
  const [BACK, SIDE, BELLY, FIN] = [0x35607e, 0xa8bcc8, 0xeef4f4, 0x5a86a2];
  const N = 8;
  const Z = [-0.24, -0.15, -0.02, 0.12, 0.23, 0.31];
  const H = [0.022, 0.052, 0.088, 0.092, 0.06, 0.006];
  shell(K.of(SKIN.ICE), N, 5, (i, j) => {
    const q = ring(i, N);
    return [Math.cos(q) * H[j] * 0.62, Math.sin(q) * H[j] * (Math.sin(q) < 0 ? 0.92 : 1), Z[j]];
  }, null, { wrap: true, side: -1, stuff: SKIN.ICE, smooth: 0.8, paint: (i, j) => {
    const y = Math.sin(ring(i, N));
    return y > 0.5 ? shade(BACK, j % 2 ? 1.12 : 0.94) : y > -0.3 ? mix(SIDE, 0xffffff, (j % 2) * 0.25) : BELLY;
  } });
  const fin = (pts, out, c = FIN) => {
    K.of(SKIN.CLOTH).face(pts, out, c);
    K.face(pts, out.map((v) => -v), c);
  };
  fin([[0, 0, -0.22], [0, 0.1, -0.35], [0, 0.02, -0.29]], [1, 0, 0]);
  fin([[0, 0, -0.22], [0, 0.02, -0.29], [0, -0.09, -0.35]], [1, 0, 0]);
  fin([[0, 0.08, 0.09], [0, 0.145, 0.0], [0, 0.1, -0.05], [0, 0.07, -0.06]], [1, 0, 0]);
  fin([[0, -0.07, -0.02], [0, -0.11, -0.09], [0, -0.05, -0.1]], [1, 0, 0]);
  for (const e of [-1, 1]) {
    fin([[e * 0.05, -0.02, 0.13], [e * 0.1, -0.055, 0.04], [e * 0.06, -0.045, 0.06]], [e * 0.3, 1, 0]);
    K.of(SKIN.BARE).orb([e * 0.038, 0.016, 0.225], [0.006, 0.014, 0.014], 0xf4e8a8, { rows: 2, sides: 6 });
    K.orb([e * 0.043, 0.016, 0.227], [0.005, 0.008, 0.008], 0x14181c, { rows: 2, sides: 5 });
    K.of(SKIN.ICE).line([[e * 0.054, 0.045, 0.165], [e * 0.057, 0.005, 0.15], [e * 0.047, -0.035, 0.165]], 0.0035, shade(BACK, 0.9), { sides: 3 });
  }
  return pieces(K);
}
