import { SKIN, pieces } from './joinery.js';
import { TAU, UP, along, clamp, go, limb, mix, polar, shade, shell, unit } from './formKit.js';
import { luck, ramp } from './nestKit.js';
import { BRASS_C, IRON_C, IRON_DARK, flame } from './furnish.js';
import { block, pole, trio } from './dwarfKit.js';

/**
 * What grows and what was built in Casindora's caverns (src/world/cavernDen.js): the glowing caps and the crystal of the Durnhal
 * Deeps, the drains and the cistern's piers under Falenstine, the timbering of the Deep Mine. Metres, y up, from fixed seeds.
 */

const RUST = [0x3a2a24, 0x5e3a28, 0x8a5230, 0xa86a3c];
const jump = (k, n) => ((k % n) + n) % n;

/* ------------------------------------------------ the Deeps ------------------------------------------------ */

/** By kind: a cap's tones from rim to crown, its gills, its freckles, its stalk. */
const CAPS = [
  { P: [0x7ff2d2, 0x24a48e, 0x0f5c5e, 0x0a3a48], gill: [0x1c9a80, 0x46f0c4], dot: 0x7dffdc, stalk: [0x2c4a4a, 0x6f9a8e, 0xc4e6d4] },
  { P: [0xa6ccff, 0x4678dc, 0x243f9a, 0x182a68], gill: [0x2c58c8, 0x74aeff], dot: 0xb4d8ff, stalk: [0x2e3a5e, 0x7286b4, 0xccdcf4] },
  { P: [0xe6b2ff, 0x9a50d4, 0x5a2496, 0x35155e], gill: [0x7a34c4, 0xc880ff], dot: 0xf0c8ff, stalk: [0x45305e, 0x927cae, 0xe2d2f0] },
];
/** Lines of a cap from under its rim up to its crown: [out, up] as shares of its breadth and its height. */
const PARASOL = [[0.9, -0.1], [1, -0.03], [0.98, 0.12], [0.84, 0.42], [0.62, 0.7], [0.34, 0.92], [0.1, 1], [0, 1]];
const BELL = [[0.9, -0.06], [1.04, 0], [0.95, 0.1], [0.8, 0.3], [0.7, 0.55], [0.52, 0.8], [0.26, 0.96], [0, 1]];
const PLATE = [[0.86, -0.04], [1, 0.14], [0.95, 0.24], [0.72, 0.22], [0.46, 0.2], [0.2, 0.3], [0, 0.34]];

/** A cap about `c`, its rim there, `r` across and `h` high; the gills under it run in to a stalk `rs` thick and burn. */
function cap(K, G, c, r, h, line, { P, gill, dot }, seed, { n = 16, tilt = [0, 0], rs = 0.12, dots = 9, up = 0.3 } = {}) {
  const s = luck(seed, 991);
  const wave = (i) => 1 + 0.045 * Math.sin((i / n) * TAU * 3 + seed) + 0.03 * (s(jump(i, n), 1) - 0.5);
  const at = (a, o, y, w = 1) => [c[0] + Math.cos(a) * o * r * w, c[1] + y * h + (Math.cos(a) * tilt[0] + Math.sin(a) * tilt[1]) * o * r, c[2] + Math.sin(a) * o * r * w];
  const top = (i, j) => at((i / n) * TAU, line[j][0], line[j][1], wave(i));
  shell(K, n, line.length - 1, top, null, { wrap: true, stuff: SKIN.CLAY, smooth: 0.9, paint: (i, j) => shade(ramp(P, clamp((j - 0.6) / (line.length - 1.6) + (s(jump(i, n), 2) - 0.5) * 0.14, 0, 1)), jump(i, n) % 2 ? 1.03 : 0.95) });
  // The gills: blades that turn the light of their own on and off as they go round.
  const m = n * 2;
  shell(G, m, 2, (i, j) => { const a = (i / m) * TAU; return j === 2 ? at(a, rs / r, up) : at(a, j ? 0.55 : line[0][0], (j ? 0.12 : line[0][1]) + (i % 2 ? 0.1 : -0.03), wave(i / 2)); }, null, { wrap: true, side: -1, smooth: 0.2, stuff: SKIN.BARE, paint: (i, j) => mix(gill[0], gill[1], (i % 2 ? 0.1 : 0.85) * (1 - j * 0.3)) });
  for (let k = 0; k < dots; k++) {
    // Freckles of light, on the slope of the cap between two of its rings.
    const a = s(k, 3) * TAU;
    const j = 2 + Math.floor(s(k, 4) * (line.length - 4));
    const t = s(k, 5);
    const [o, y] = [0, 1].map((q) => line[j][q] + (line[j + 1][q] - line[j][q]) * t);
    G.next().orb(go(at(a, o, y), UP, 0.004), [r * 0.045 * (0.6 + s(k, 6)), r * 0.024, r * 0.045 * (0.6 + s(k, 6))], dot, { rows: 3, sides: 6 });
  }
}

/** A cap of the deep that sheds light, its stalk 1.15 m to the rim: a parasol (0), a bell hung with threads (1) or plates one over another (2). */
export function buildGlowcap(seed, kind = 0) {
  const [K, G] = trio(seed * 13 + kind);
  K.foot = 0.62;
  const s = luck(seed + kind * 40, 990);
  const Q = CAPS[kind];
  const lean = [(s(1) - 0.5) * 0.2, (s(2) - 0.5) * 0.2];
  const stalk = (h, r, x = 0, z = 0, bow = lean) => limb(K, along((t) => [x + bow[0] * t * t, h * t - 0.03, z + bow[1] * t * t], 6), (t, q) => r * (1 + Math.max(0, 0.42 - t) ** 2 * 4.6 + Math.max(0, t - 0.8) * 0.9) * (1 + 0.09 * Math.cos(q * 4)), null, { sides: 9, stuff: SKIN.CLAY, smooth: 0.85, paint: (t, q, k, j) => shade(ramp(Q.stalk, clamp(t * 1.05 + (s(j, k + 7) - 0.5) * 0.2, 0, 1)), j % 2 ? 1.05 : 0.9) });
  if (kind === 0) {
    stalk(1.26, 0.13);
    cap(K, G, [lean[0], 1.14, lean[1]], 0.94, 0.54, PARASOL, Q, seed, { rs: 0.14, tilt: [lean[0] * 0.4, lean[1] * 0.4], dots: 13 });
    // The torn veil round its stalk.
    K.turn([lean[0] * 0.5, 0.8, lean[1] * 0.5], 'y', [[0.25, -0.1], [0.22, -0.03, (j) => (j % 2 ? Q.stalk[2] : Q.stalk[1])], [0.13, 0.03, Q.stalk[2]]], { sides: 11, stuff: SKIN.CLOTH });
  } else if (kind === 1) {
    stalk(1.2, 0.1);
    cap(K, G, [lean[0], 1.02, lean[1]], 0.62, 0.86, BELL, Q, seed, { rs: 0.11, up: 0.24, dots: 15 });
    for (let k = 0; k < 11; k++) {
      // Threads that hang from its rim, a bead of light at the end of each.
      const a = (k / 11) * TAU + s(k, 9) * 0.3;
      const p = go([lean[0], 1.0, lean[1]], [Math.cos(a), 0, Math.sin(a)], 0.6);
      const long = 0.2 + s(k, 10) * 0.42;
      K.line([p, [p[0] * 1.01, p[1] - long * 0.5, p[2] * 1.01], [p[0], p[1] - long, p[2]]], 0.009, Q.P[1], { sides: 3, stuff: SKIN.CLOTH });
      G.next().orb([p[0], p[1] - long - 0.02, p[2]], 0.032 + s(k, 11) * 0.014, Q.dot, { rows: 4, sides: 6 });
    }
  } else {
    stalk(1.5, 0.14);
    [[0.62, 0.86, 0.2], [1.02, 0.66, 0.2], [1.38, 0.42, 0.2]].forEach(([y, r, h], k) => {
      const t = y / 1.5;
      cap(K, G, [lean[0] * t * t, y, lean[1] * t * t], r, h, PLATE, Q, seed + k * 5, { rs: 0.12, up: 0.02, dots: 5 - k, tilt: [(s(k, 12) - 0.5) * 0.2, (s(k, 13) - 0.5) * 0.2] });
    });
  }
  // Young ones at its foot.
  for (let k = 0; k < 2 + (seed % 2); k++) {
    const [x, , z] = polar(s(k, 14) * TAU, 0.3 + s(k, 15) * 0.12);
    const h = 0.16 + s(k, 16) * 0.2;
    stalk(h, 0.035, x, z, [0, 0]);
    cap(K, G, [x, h - 0.02, z], 0.12 + s(k, 17) * 0.05, 0.11, PARASOL, Q, seed + k + 9, { n: 8, rs: 0.03, dots: 0 });
  }
  return pieces(K, G);
}

/** By hue: a crystal's tones from its root to its point, and the light in it. */
const GEMS = [
  { P: [0x1c3a58, 0x2f7ea8, 0x7fdcf6, 0xe6fcff], lit: [0x1c6a9c, 0x5cd4f4] },
  { P: [0x2e1c58, 0x6a44b4, 0xb694f8, 0xf2e8ff], lit: [0x5a30b0, 0xa880ff] },
  { P: [0x143c38, 0x2a8a72, 0x8cecc4, 0xeafff4], lit: [0x1c8a68, 0x5cecb0] },
];
/** A cluster of cut crystal broken out of the rock, about 2.4 m to its tallest point: `hue` ice blue (0), violet (1) or sea green (2). */
export function buildCrystalCluster(seed, hue = 0) {
  const [K, G] = trio(seed * 17 + hue);
  K.foot = 0.7;
  const s = luck(seed + hue * 30, 992);
  const { P, lit } = GEMS[hue];
  // The rock they grew in, split open.
  for (let k = 0; k < 5; k++) { const [x, , z] = polar(k * 1.3 + s(k, 1), 0.26 + s(k, 2) * 0.14); K.of(SKIN.STONE).chunk([x, 0.1, z], [0.26 + s(k, 3) * 0.12, 0.2, 0.24], mix(0x3a3c4a, 0x6c6e80, s(k, 4)), { n: 9, seed: seed * 7 + k, under: 0.5 }); }
  const n = 6 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + s(k, 5);
    const big = k === 0 ? 1 : 0.84 - (k / n) * 0.5;
    const tilt = k === 0 ? 0.1 : 0.32 + s(k, 6) * 0.38;
    const dir = unit([Math.cos(a) * tilt, 1, Math.sin(a) * tilt]);
    const [x, , z] = polar(a, k === 0 ? 0.03 : 0.17 + s(k, 7) * 0.12);
    const len = 2.45 * big * (0.86 + s(k, 8) * 0.26);
    const r = 0.21 * big ** 0.7;
    const T = K.of(SKIN.ICE).next().crystal([x, 0.02, z], dir, len, r, (t, q) => shade(ramp(P, clamp(t * 1.12 + (s(k * 8 + q, 9) - 0.5) * 0.3, 0, 1)), 1), { sides: 6, seed: seed * 31 + k, bands: 4, tip: P[3] });
    // What light it holds stands in it as a splinter along one face, and on its point.
    const u = unit([Math.sin(a * 1.7 + k), 0.08, Math.cos(a * 1.7 + k)]);
    const spot = (t, o) => go(go([x, 0.02, z], dir, len * t), u, r * o);
    for (const w of [-1, 1]) G.next().face([spot(0.16, 0.99), go(spot(0.4, 1.06), [u[2], 0, -u[0]], w * r * 0.2), spot(0.68, 0.98)], u, lit[1]);
    G.next().orb(go(T, dir, -0.03), 0.028, P[3], { rows: 3, sides: 5 });
  }
  // A crust of small ones round them.
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4 + s(k, 10);
    const p = polar(a, 0.34 + s(k, 11) * 0.22, 0.05);
    const d = unit([Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8]);
    (k % 4 ? K.of(SKIN.ICE) : G).next().crystal(p, d, 0.16 + s(k, 12) * 0.24, 0.035 + s(k, 13) * 0.03, k % 4 ? (t) => ramp(P, clamp(0.3 + t * 0.7, 0, 1)) : (t) => mix(lit[0], lit[1], t), { sides: 5, seed: seed * 5 + k, bands: 1 });
  }
  return pieces(K, G);
}

/* ------------------------------------------------ the Sewers ------------------------------------------------ */

const OOZE = [0x24400e, 0x4a7a1a, 0x86c234, 0xc8f070];
/** A drain's mouth in the wall behind it (at z -0.5), its flange broken, slime hanging out of it and lying under it. Faces +z. */
export function buildDrain(seed) {
  const [K, G] = trio(seed * 19 + 3);
  K.foot = 0.8;
  const s = luck(seed, 993);
  const y = 1.72;
  const rusty = (j, k) => mix(RUST[1 + (Math.floor(s(j, k) * 3) % 3)], IRON_DARK, 0.35 + s(j, k + 3) * 0.4);
  // The collar in the wall, the pipe, its lip, and the dark inside.
  K.of(SKIN.IRON).turn([0, y, -0.75], 'z', [[0.6, 0], [0.6, 0.3, (j) => rusty(j, 1)], [0.42, 0.32, 0x3a3230], [0.42, 0.98, (j) => rusty(j, 2)], [0.5, 1.0, 0x6e4a34], [0.5, 1.1, (j) => rusty(j, 3)], [0.36, 1.12, 0x7c5238], [0.35, 0.5, 0x15140f]], { sides: 16 });
  K.of(SKIN.DARK).disc([0, y, -0.26], 'z', 0.35, 0x0a0b07, { sides: 12 });
  for (let k = 0; k < 8; k++) K.of(SKIN.IRON).orb([Math.cos((k / 8) * TAU) * 0.51, y + Math.sin((k / 8) * TAU) * 0.51, -0.44], [0.045, 0.045, 0.03], 0x5a4a42, { rows: 3, sides: 6 });
  // Two bars of its grate are left, bent.
  for (const x of [-0.16, 0.05]) K.line([[x, y - 0.33, 0.3], [x + 0.02, y, 0.32 + (x > 0 ? 0.14 : 0)], [x + (x > 0 ? 0.12 : 0), y + 0.32, 0.3]], 0.026, 0x4e4038, { sides: 5, stuff: SKIN.IRON });
  // Slime: a tongue over the lip that falls to the floor, and drops of it to either side.
  const wide = (t) => 0.26 - 0.15 * Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.7 + Math.max(0, t - 0.86) * 1.1;
  const fall = (i, j) => { const t = j / 9; const u = (i / 6) * 2 - 1; const w = wide(t) * (1 + 0.1 * Math.sin(j * 1.9 + seed)); const down = Math.max(0, t - 0.14) / 0.86; return [u * w + Math.sin(t * 5 + seed) * 0.03, y - 0.27 - (1 - u * u) * 0.02 - (1.42 * down), 0.1 + Math.min(1, t / 0.14) * 0.28 + (1 - u * u) * 0.09 + down * 0.05]; };
  shell(G, 6, 9, fall, null, { side: 1, smooth: 0.9, stuff: SKIN.BARE, paint: (i, j) => ramp(OOZE, clamp(0.4 + (i === 2 || i === 4 ? 0.22 : 0) - Math.abs(i - 3) * 0.09 + Math.sin(j * 1.7 + i) * 0.13, 0, 1)) });
  for (const [x, long] of [[-0.3, 0.5], [0.27, 0.74], [0.36, 0.3]]) limb(K, along((t) => [x, y - 0.3 - t * long, 0.32], 4), (t) => 0.02 + 0.03 * t * t * (t > 0.9 ? 0.4 : 1), null, { sides: 5, stuff: SKIN.ICE, paint: (t) => ramp(OOZE, 0.35 + t * 0.4), capB: OOZE[2] });
  // The pool of it, thick at its hem, bubbles standing in it.
  const n = 20;
  const hem = (i) => 0.78 + 0.16 * Math.sin((i / n) * TAU * 2 + seed) + 0.12 * Math.sin((i / n) * TAU * 5 + seed * 3);
  shell(G, n, 3, (i, j) => { const a = (i / n) * TAU; const o = hem(i) * [1, 0.9, 0.5, 0][j]; return [Math.cos(a) * o, [0.005, 0.055, 0.06, 0.075][j], 0.42 + Math.sin(a) * o * 0.86]; }, null, { wrap: true, smooth: 0.9, stuff: SKIN.BARE, paint: (i, j) => ramp(OOZE, clamp([0.66, 0.42, 0.24, 0.5][j] + (s(jump(i, n), 5) - 0.5) * 0.18, 0, 1)) });
  for (let k = 0; k < 7; k++) { const [x, , z] = polar(k * 2.4, 0.18 + s(k, 6) * 0.42); (k % 3 ? K.of(SKIN.ICE) : G).next().orb([x, 0.06, 0.42 + z], 0.035 + s(k, 7) * 0.05, ramp(OOZE, 0.55 + s(k, 8) * 0.35), { rows: 4, sides: 8, from: 0.4 }); }
  return pieces(K, G);
}

/** A pier of the great cistern: brick on a stone foot, a stone band where the water stood, and the springing of the vault it bears. */
export function buildCisternPier(seed) {
  const [K, G] = trio(seed * 23 + 5);
  const s = luck(seed, 994);
  const stone = (k) => mix(0x7d796c, 0xa9a494, s(k, 1));
  const brick = (k) => mix(mix(0x5a382c, 0x8f604a, s(k, 2)), 0x3a2c2a, s(k, 3) > 0.86 ? 0.6 : 0);
  K.of(SKIN.STONE);
  block(K, -1.02, 0, -1.02, 1.02, 0.3, 1.02, stone(1), { b: 0.06, all: true });
  block(K, -0.9, 0.3, -0.9, 0.9, 0.56, 0.9, stone(2), { b: 0.1, all: true });
  let n = 10;
  const courses = (y0, y1, rows) => {
    const h = (y1 - y0) / rows;
    K.box(-0.76, y0, -0.76, 0.76, y1, 0.76, 0x4e463e, { stuff: SKIN.PLASTER, skip: 'nf' });
    for (let r = 0; r < rows; r++) for (let q = 0; q < 4; q++) K.in([0, y0 + r * h, 0], (q * Math.PI) / 2, () => {
      const cuts = r % 2 ? [-0.8, -0.4, 0, 0.4, 0.8] : [-0.8, -0.6, -0.2, 0.2, 0.6, 0.8];
      for (let k = 0; k < cuts.length - 1; k++) {
        if (s(++n, 4) > 0.985) continue;
        const o = 0.79 + s(n, 5) * 0.025;
        const [a, b] = [cuts[k] + 0.008, cuts[k + 1] - 0.008];
        K.next().face([[a, 0.008, o], [b, 0.008, o], [b, h - 0.008, o], [a, h - 0.008, o]], [0, 0, 1], brick(n), { stuff: SKIN.CLAY, rims: [1, 1, 1, 1] });
        for (const [p, d] of [[[[a, h - 0.008, o], [b, h - 0.008, o], [b, h - 0.008, 0.75], [a, h - 0.008, 0.75]], UP]]) K.face(p, d, shade(brick(n), 0.9), { stuff: SKIN.CLAY });
      }
    });
  };
  courses(0.56, 2.1, 7);
  block(K, -0.92, 2.1, -0.92, 0.92, 2.36, 0.92, stone(3), { b: 0.05, all: true });
  courses(2.36, 4.02, 8);
  // Its head: two steps out, and the first stones of the four arches it carries, broken off in the dark.
  block(K, -0.9, 4.02, -0.9, 0.9, 4.22, 0.9, stone(4), { b: 0.04, all: true });
  block(K, -1.06, 4.22, -1.06, 1.06, 4.5, 1.06, stone(5), { b: 0.07, all: true });
  for (let q = 0; q < 4; q++) K.in([0, 4.5, 0], (q * Math.PI) / 2, () => {
    for (let k = 0; k < 3; k++) K.next().hexa([[-0.46, k * 0.26, 0.5 + k * 0.06], [0.46, k * 0.26, 0.5 + k * 0.06], [0.46, k * 0.26, 0.94 + k * 0.12], [-0.46, k * 0.26, 0.94 + k * 0.12], [-0.46, k * 0.26 + 0.25, 0.55 + k * 0.08], [0.46, k * 0.26 + 0.25, 0.55 + k * 0.08], [0.46, k * 0.26 + 0.2, 1.05 + k * 0.17], [-0.46, k * 0.26 + 0.2, 1.05 + k * 0.17]], shade(brick(q * 3 + k + 400), 1.08), { stuff: SKIN.CLAY });
  });
  // Rings to moor by, and what the water left: weed and slime below the band.
  for (const q of [0, 2]) K.in([0, 2.23, 0], (q * Math.PI) / 2, () => { K.of(SKIN.IRON).orb([0, 0, 0.94], [0.08, 0.08, 0.05], RUST[1], { rows: 4, sides: 7 }); K.line(along((t) => [Math.sin(t * TAU) * 0.13, -0.14 + Math.cos(t * TAU) * 0.13, 0.98], 10), 0.022, RUST[2], { sides: 5, stuff: SKIN.IRON }); });
  for (let k = 0; k < 22; k++) {
    const q = k % 4;
    const long = 0.25 + s(k, 6) * 0.75;
    const x = (s(k, 7) - 0.5) * 1.5;
    K.in([0, 0, 0], (q * Math.PI) / 2, () => shell(K, 2, 4, (i, j) => { const t = j / 4; return [x + (i - 1) * 0.055 * (1 - t * 0.7) + Math.sin(t * 4 + k) * 0.03, 2.1 - t * long, 0.835 + (i === 1 ? 0.03 : 0) * (1 - t)]; }, null, { side: 1, smooth: 0.8, stuff: SKIN.LEAF, paint: (i, j) => mix(0x2c4a1c, 0x6c9034, clamp(j / 4 + (s(k, 8) - 0.5) * 0.5, 0, 1)) }));
  }
  for (let k = 0; k < 4; k++) G.in([0, 0, 0], (k * Math.PI) / 2, () => { const x = (s(k, 9) - 0.5) * 0.9; shell(G, 3, 5, (i, j) => { const t = j / 5; return [x + (i / 3 - 0.5) * (0.1 + t * 0.12), 1.7 - s(k, 10) * 0.5 - t * 0.8, 0.83 + (i === 1 || i === 2 ? 0.03 : 0)]; }, null, { side: 1, smooth: 0.9, stuff: SKIN.BARE, paint: (i, j) => ramp(OOZE, clamp(0.25 + j * 0.09 + (i === 1 ? 0.14 : 0), 0, 1)) }); });
  return pieces(K, G);
}

/* ------------------------------------------------ the Deep Mine ------------------------------------------------ */

const LOG = [0x4a3220, 0x6a4a2e, 0x876238];
/** A prop of a pit set: a peeled log wedged under the cap at 3.72 m, a strut from it up toward the middle of the way (+x). */
export function buildPitPost(seed) {
  const [K] = trio(seed * 29 + 1);
  const s = luck(seed, 995);
  pole(K, [0, -0.05, 0], [(s(1) - 0.5) * 0.06, 3.7, (s(2) - 0.5) * 0.06], 0.23, LOG[1], { r1: 0.2, sides: 9, bow: 0.02 });
  // Bark that is left on it, the axe's flats, and the iron that holds its head.
  for (let k = 0; k < 5; k++) { const a = s(k, 3) * TAU; const y = 0.5 + s(k, 4) * 2.4; shell(K, 3, 3, (i, j) => { const q = a + (i / 3 - 0.5) * 0.9; return [Math.cos(q) * (0.245 - y * 0.006), y + j * (0.14 + s(k, 5) * 0.12), Math.sin(q) * (0.245 - y * 0.006)]; }, null, { smooth: 0.7, stuff: SKIN.ROUGH, paint: (i, j) => shade(LOG[0], 0.7 + s(k * 4 + i, j + 6) * 0.35) }); }
  K.of(SKIN.IRON);
  for (const y of [0.34, 3.42]) K.turn([0, y, 0], 'y', [[0.225, 0], [0.25, 0.01, RUST[1]], [0.25, 0.09, RUST[2]], [0.225, 0.1, RUST[1]]], { sides: 9 });
  pole(K, [0.12, 2.72, 0], [0.92, 3.62, 0], 0.1, LOG[2], { sides: 7 });
  K.bar([0.05, 2.62, 0], [0.3, 2.8, 0], 0.3, 0.12, LOG[0], { stuff: SKIN.WOOD, end: LOG[2] });
  // Wedges and a sole board under its foot, stones packed round it.
  K.box(-0.4, 0, -0.3, 0.4, 0.09, 0.3, LOG[0], { stuff: SKIN.WOOD, end: LOG[2] });
  for (let k = 0; k < 6; k++) { const [x, , z] = polar(k * 1.05 + s(k, 8), 0.33 + s(k, 9) * 0.1); K.of(SKIN.STONE).chunk([x, 0.09, z], [0.13, 0.1, 0.11], mix(0x5c5048, 0x948472, s(k, 10)), { n: 7, seed: seed * 3 + k }); }
  return pieces(K);
}

/** The cap of a pit set, `w` metres across the way with its underside at 3.72 m, wedges and lagging over it. */
export function buildPitCap(seed, w) {
  const [K] = trio(seed * 31 + 2);
  const s = luck(seed, 996);
  pole(K, [-w / 2 - 0.34, 3.93, 0], [w / 2 + 0.3, 3.95, 0], 0.24, LOG[1], { r1: 0.21, sides: 9, bow: -0.05 });
  for (const x of [-1, 1]) K.of(SKIN.IRON).in([x * (w / 2 - 0.62), 3.93, 0], 0, () => { K.turn([-0.05, 0, 0], 'x', [[0.23, 0], [0.265, 0.01, RUST[1]], [0.265, 0.1, RUST[2]], [0.23, 0.11, RUST[1]]], { sides: 9 }); for (const z of [-1, 1]) K.line([[-0.32, -0.02, z * 0.23], [-0.3, -0.5, z * 0.24], [0.02, -0.52, z * 0.24]], 0.024, RUST[2], { sides: 4, stuff: SKIN.IRON }); });
  // Split boards laid over it against the roof, no two of a length.
  const n = Math.round(w / 0.52);
  for (let k = 0; k < n; k++) {
    if (s(k, 1) > 0.8) continue;
    const x = -w / 2 + ((k + 0.5) / n) * w;
    const [a, b] = [0.3 + s(k, 2) * 0.32, 0.3 + s(k, 3) * 0.32];
    K.bar([x, 4.2 + s(k, 4) * 0.04, -a], [x + (s(k, 5) - 0.5) * 0.12, 4.2 + s(k, 6) * 0.05, b], 0.3 + s(k, 7) * 0.12, 0.055, LOG[Math.floor(s(k, 8) * 3)], { stuff: SKIN.WOOD, end: LOG[2], up: UP });
  }
  return pieces(K);
}

/** A miner's lamp on its chain, hung from a cap at 3.72 m. */
export function buildPitLamp(seed) {
  const [K, G] = trio(seed * 37 + 4);
  K.foot = 1;
  K.line([[0, 3.76, 0.1], [0, 3.66, 0.27], [0, 3.6, 0.2]], 0.02, IRON_C, { sides: 5, stuff: SKIN.IRON });
  K.chain([[0, 3.62, 0.22], [0, 3.42, 0.23], [0, 3.2, 0.22]], 0.09, IRON_C);
  K.in([0, 2.72, 0.22], 0, () => G.in([0, 2.72, 0.22], 0, () => {
    K.of(SKIN.BRASS).turn([0, 0, 0], 'y', [[0.06, 0], [0.15, 0.015, BRASS_C], [0.155, 0.1, shade(BRASS_C, 0.8)], [0.12, 0.12, BRASS_C]], { sides: 10 });
    K.turn([0, 0.36, 0], 'y', [[0.14, 0], [0.16, 0.02, shade(BRASS_C, 0.75)], [0.09, 0.1, BRASS_C], [0.03, 0.13, shade(BRASS_C, 0.7)]], { sides: 10 });
    for (let k = 0; k < 6; k++) { const p = polar((k / 6) * TAU, 0.135, 0.1); K.rod(p, [p[0], 0.38, p[2]], 0.011, IRON_DARK, { sides: 4, stuff: SKIN.IRON }); }
    flame(G, [0, 0.13, 0], 0.2, 0.07, undefined, { seed });
  }));
  return pieces(K, G);
}
