import { archRing, offset } from './dwarfKit.js';
import { clip, pane } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import {
  BONE, EMBER, MARBLE, SKIN, TAU, UP, WAX, Z,
  deathHead, framed, go, inlay, lerp3, mix, oblong, pieces, row, sawn, shade, shank, steps, stroke, taper, tome, trio, unit,
} from './castleKit.js';
import {
  BINDINGS, BLOOD, BRASS, EARTH, GOLD, IRON, LINEN, PALE, PURPLE, STONE, VELVET, WOOD,
  beam, blackrose, dish, dressed, gothic, h1, laid, pick, sun, walled,
} from './hollowmereKit.js';

/** Indoors at Castle Hollowmere: the Great Hall, the Gallery and the Library. */

const W = { stuff: SKIN.WOOD };
const I = { stuff: SKIN.IRON };
const B = { stuff: SKIN.BRASS };
const S = { stuff: SKIN.STONE };

/* ------------------------------------------------------------ the feast ------------------------------------------------------------ */

/** A cup of brass on `at`, .38 high; `lie` is how far it has gone over, turned to `yaw`. */
function goblet(K, at, seed, lie = 0) {
  K.in(at, { yaw: seed * 2.3, pitch: lie }, () => K.turn([0, 0, 0], 'y', [[0.09, 0], [0.026, 0.05, BRASS[4]], [0.036, 0.1, BRASS[5]], [0.03, 0.15, BRASS[3]], [0.09, 0.23, BRASS[3]], [0.1, 0.37, BRASS[5]], [0, 0.29, lie ? BRASS[1] : VELVET[2]]], { sides: 7, ...B }));
}
/** Four metres of the table the feast was laid on, three hundred years ago tonight. Runs along z. */
export function buildFeastTable(seed) {
  const [K, G] = trio(seed + 340);
  for (let k = 0; k < 4; k++) { const x = -0.86 + k * 0.43; K.box(x + 0.004, 1.05, -2, x + 0.426, 1.2 + (h1(k, seed, 1) - 0.5) * 0.006, 2, pick([WOOD[3], WOOD[4], WOOD[3], WOOD[2]], k, seed, 2), { stuff: SKIN.WOOD, grain: Z }); }
  // Two trestles cut in scrolls, a beam wedged through them.
  const side = [[0.74, 0], [0.74, 0.14], [0.56, 0.22], [0.36, 0.34], [0.3, 0.52], [0.4, 0.7], [0.52, 0.84], [0.56, 0.95], [0.72, 1.05]];
  for (const s of [-1, 1]) {
    sawn(K, [...side, ...side.slice().reverse().map(([x, y]) => [-x, y])], (a, b, d) => [a, b, s * 1.5 + d], -0.09, 0.09, WOOD[3], { ...W, skip: (k) => k === 8 || k === 17 });
    beam(K, [-0.7, 0.99, s * 1.72], [0.7, 0.99, s * 1.72], 0.1, 0.12);
    K.box(-0.05, 0.3, s * 1.62 - 0.025, 0.05, 0.54, s * 1.62 + 0.025, PALE[2], W);
  }
  beam(K, [0, 0.42, -1.72], [0, 0.42, 1.72], 0.13, 0.18);
  // The runner, creased where it was folded away the last time.
  shell(K, 4, 10, (i, j) => [(i / 2 - 1) * 0.34 + Math.sin(j * 2.1 + seed) * 0.012, 1.212 + (i % 4 ? 0.008 : 0) + (j % 10 && j % 3 === 0 ? 0.012 : 0), -2 + j * 0.4], null, { stuff: SKIN.CLOTH, smooth: 0.4, paint: (i, j) => VELVET[j % 3 ? 3 : 4] });
  for (const s of [-1, 1]) K.face([[s * 0.32, 1.224, -2], [s * 0.27, 1.226, -2], [s * 0.27, 1.226, 2], [s * 0.32, 1.224, 2]], UP, GOLD[3], B);
  // A place laid for each of them: a pewter plate, a cup, a knife; what they left on it.
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const z = -1.6 + k * 0.8 + (h1(k, seed, s + 2) - 0.5) * 0.2;
    K.turn([s * 0.58, 1.2, z], 'y', [[0.13, 0], [0.2, 0.05, IRON[4]], [0.12, 0.022, IRON[5]], [0, 0.02, IRON[4]]], { sides: 10, ...I });
    if (h1(k, seed, s + 4) > 0.4) { const over = h1(k, seed, s + 8) > 0.8; goblet(K, [s * 0.44, over ? 1.29 : 1.2, z + 0.31], k * 2 + s + seed, over ? 1.5 : 0); }
    K.hexa([[-0.012, 0, 0], [0.012, 0, 0], [0.012, 0.012, 0], [-0.012, 0.012, 0], [-0.02, 0, 0.2], [0.004, 0, 0.24], [0.004, 0.006, 0.24], [-0.02, 0.006, 0.2]].map(([a, b, c]) => [s * 0.58 + a, 1.204 + b, z - 0.29 + (k % 2 ? c : 0.2 - c)].map((v, i) => (i === 0 ? v + c * 0.3 * s : v))), IRON[5], { ...I, skip: 'n' });
    if (h1(k, seed, s + 6) > 0.6) shank(K, [s * 0.52, 1.25, z - 0.08], [s * 0.64, 1.26, z + 0.1], 0.02, BONE[4], 4); else if (h1(k, seed, s + 12) > 0.4) K.chunk([s * 0.58, 1.25, z], 0.075, pick([0x6e4e2c, 0x8a6638, 0x5e2a20], k, seed, s + 13), { n: 7, seed: seed * 3 + k, stuff: SKIN.ROUGH });
  }
  // Candles down the middle, and the dish between them, picked to the ribs.
  for (const [k, z] of [-1.2, 0.2, 1.3].entries()) {
    K.turn([0, 1.22, z], 'y', [[0.17, 0], [0.16, 0.03, GOLD[4]], [0.045, 0.1, GOLD[3]], [0.068, 0.17, GOLD[5]], [0.036, 0.24, GOLD[3]], [0.13, 0.4, GOLD[4]], [0.05, 0.42, WAX[1]]], { sides: 8, ...B });
    taper(K, G, [0, 1.63, z], 0.24 + h1(k, seed, 9) * 0.2, 0.045, { sides: 6 });
  }
  shell(K, 14, 3, (i, j) => { const a = (i / 14) * TAU; const [r, y] = [[0.2, 0], [0.31, 0.055], [0.28, 0.06], [0.0, 0.03]][j]; return [Math.cos(a) * r, 1.225 + y, -0.5 + Math.sin(a) * r * 1.4]; }, null, { ...B, wrap: true, paint: (i, j) => GOLD[[3, 5, 4, 3][j]] });
  limb(K, [[0, 1.32, -0.8], [0, 1.37, -0.72], [0, 1.4, -0.5], [0, 1.36, -0.3], [0, 1.31, -0.22]], (t) => [0.03, 0.11, 0.13, 0.1, 0.03][Math.round(t * 4)], (t, q, n, i, j) => (j % 3 ? EARTH[4] : 0x7a3a22), { sides: 8, stuff: SKIN.ROUGH, smooth: 0.6 });
  for (let k = 0; k < 5; k++) { const z = -0.74 + k * 0.115; const r = 0.19 - Math.abs(k - 2) * 0.014; for (const s of [-1, 1]) K.line(steps(3, (t) => { const a = Math.PI / 2 - s * (0.1 + t * 1.5); return [Math.cos(a) * r, 1.36 + Math.sin(a) * r * 1.15, z + t * 0.05]; }), (t) => 0.017 - t * 0.006, BONE[k % 2 ? 4 : 3], { sides: 3, stuff: SKIN.BONE, ends: false }); }
  for (let k = 0; k < 4; k++) blackrose(K, [0.18 * (k % 2 ? 1 : -1), 1.3, -0.98 + (k >> 1) * 0.95 + 0.04 * k], [k % 2 ? 0.5 : -0.5, 1, 0.2], 0.065, seed + k);
  return pieces(K, G);
}
/** A chair with a back like a chapel window. Looks along +z. */
export function buildChair() {
  const [K] = trio(345);
  const T = [[0.05, 0], [0.036, 0.05, WOOD[4]], [0.056, 0.14, WOOD[3]], [0.034, 0.22, WOOD[4]], [0.05, 0.42, WOOD[3]], [0.05, 0.56, WOOD[3]]];
  for (const s of [-1, 1]) for (const z of [0.34, -0.36]) K.turn([s * 0.34, 0, z], 'y', T, { sides: 6, ...W });
  for (const s of [-1, 1]) K.bar([s * 0.34, 0.2, -0.36], [s * 0.34, 0.2, 0.34], 0.045, 0.05, WOOD[2], { ...W, skip: 'nf' });
  K.bar([-0.34, 0.2, 0], [0.34, 0.2, 0], 0.045, 0.05, WOOD[2], { ...W, skip: 'nf' });
  K.box(-0.41, 0.55, -0.42, 0.41, 0.69, 0.41, WOOD[3], W);
  // The cushion, buttoned down in the middle; velvet and nails.
  shell(K, 4, 4, (i, j) => { const [x, z] = [i / 2 - 1, j / 2 - 1]; const e = Math.max(Math.abs(x), Math.abs(z)); return [x * 0.36, 0.69 + 0.13 * (1 - e ** 5) - (e < 0.1 ? 0.035 : 0), 0.02 + z * 0.35]; }, null, { stuff: SKIN.CLOTH, smooth: 0.8, paint: (i, j) => VELVET[i === 2 && j === 2 ? 1 : 3] });
  // The back, leaning a little: a lancet of oak about a panel of the same velvet, the sign on it.
  K.in([0, 0.6, -0.38], { pitch: -0.07 }, () => {
    const P = gothic(0.3, 1.52, 0.1, 4, 1);
    const O = offset(P, 0.105);
    K.next();
    for (let k = 0; k < P.length - 1; k++) K.hexa([[...P[k], -0.06], [...P[k + 1], -0.06], [...P[k + 1], 0.07], [...P[k], 0.07], [...O[k], -0.06], [...O[k + 1], -0.06], [...O[k + 1], 0.07], [...O[k], 0.07]], WOOD[k % 2 ? 3 : 4], { ...W, skip: k ? 'd' : '' });
    inlay(K, P, (x, y) => [x, y, 0.02], Z, VELVET[2]);
    inlay(K, P, (x, y) => [x, y, -0.03], [0, 0, -1], WOOD[2], W);
    K.box(-0.32, -0.02, -0.06, 0.32, 0.12, 0.07, WOOD[4], { ...W, skip: 'nbd' });
    sun(K, (u, v, d) => [u, 0.82 + v, 0.02 + d], 0.2, GOLD[4], { deep: 0, sides: 12 });
    for (const [x, y] of [[-0.16, 0.36], [0.16, 0.36], [0, 0.46], [0, 1.2]]) K.turn([x, y, 0.02], 'z', [[0.02, 0], [0, 0.016, GOLD[4]]], { sides: 4, ...B });
    K.turn([0, 1.64, 0], 'y', [[0.045, 0], [0.07, 0.05, WOOD[4]], [0.03, 0.09, WOOD[3]], [0, 0.13, WOOD[4]]], { sides: 5, ...W });
  });
  return pieces(K);
}

/** The hearth, tall enough to stand in. The fire in it is laid apart, at (0, 0.4, 0.5). Its back to -z. */
export function buildHearth() {
  const [K, G] = trio(350);
  const z = 0.9;
  dressed(K, -2.72, 0, -0.9, 2.72, 0.22, 1.5, STONE[4], { b: 0.05, foot: false });
  walled(K, -2.6, 0.22, -0.9, 2.6, 3.66, z, 350, { sides: 'xX', row: 0.5, long: 1 });
  // The front laid about its mouth, and the throat of it going back into the soot.
  const mouth = gothic(1.5, 3, 0.22, 7, 2);
  const open = (p) => p[1] < 3.3 && Math.abs(p[0]) < 1.76 * Math.sqrt(Math.max(0, Math.min(1, (3.35 - p[1]) / 1.7)));
  laid(K, [-2.6, 0.22, z], [2.6, 0.22, z], [2.6, 3.66, z], [-2.6, 3.66, z], 352, { row: 0.43, long: 0.8, hole: open, bed: false });
  K.next();
  K.of(SKIN.STONE);
  for (let k = 0; k < mouth.length - 1; k++) { const [a, b] = [mouth[k], mouth[k + 1]]; const s = k < (mouth.length - 1) / 2 ? 2.6 : -2.6; K.face([[...a, z - 0.012], [s, a[1], z - 0.012], [s, b[1], z - 0.012], [...b, z - 0.012]], Z, STONE[1]); K.face([[...a, z], [...b, z], [...b, 0.16], [...a, 0.16]], [-a[0] - b[0], -1, 0], k % 2 ? 0x1c1a1e : 0x26232a, { tones: [1, 1, 0.4, 0.4] }); }
  K.face([[-2.6, 3, z - 0.012], [2.6, 3, z - 0.012], [2.6, 3.66, z - 0.012], [-2.6, 3.66, z - 0.012]], Z, STONE[1]);
  K.face(mouth.map((p) => [...p, 0.16]), Z, 0x100d0e, { stuff: SKIN.DARK });
  archRing(K, mouth, 0.3, 0.6, z + 0.09, [STONE[4], STONE[3], STONE[4]], { proud: 0.025 });
  // The fireback, the sign cast in it.
  sawn(K, [[-0.8, 0.24], [0.8, 0.24], [0.8, 1.1], [0.5, 1.36], [-0.5, 1.36], [-0.8, 1.1]], (a, b, d) => [a, b, d], 0.17, 0.23, IRON[2], I);
  sun(K, (u, v, d) => [u, 0.82 + v, 0.23 + d], 0.38, IRON[4], { deep: 0.04, sides: 16, stuff: SKIN.IRON });
  // A shaft at each side with a skull for its capital.
  for (const s of [-1, 1]) {
    K.turn([s * 2.05, 0.22, 0.98], 'y', [[0.3, 0], [0.3, 0.1, STONE[5]], [0.2, 0.2, STONE[4]], [0.24, 0.26, STONE[5]], [0.18, 0.33, STONE[4]], [0.18, 2.05, STONE[4]], [0.25, 2.14, STONE[5]], [0.2, 2.22, STONE[4]], [0.3, 2.34, STONE[4]]], { sides: 9, ...S });
    deathHead(K, [s * 2.05, 2.86, 1.02], 0.29, s * -0.14, STONE[5], { half: true });
    K.hexa([[-0.3, 3.1, 0.7], [0.3, 3.1, 0.7], [0.3, 3.1, 1.16], [-0.3, 3.1, 1.16], [-0.36, 3.66, 0.7], [0.36, 3.66, 0.7], [0.36, 3.66, 1.16], [-0.36, 3.66, 1.16]].map(([x, y, w]) => [s * 2.05 + x, y, w]), STONE[4], { ...S, skip: 'fa' });
  }
  dressed(K, -2.9, 3.64, -0.9, 2.9, 3.8, 1.14, STONE[3], { b: 0.05 });
  dressed(K, -2.98, 3.8, -0.9, 2.98, 4.02, 1.22, STONE[4], { b: 0.05 });
  // The hood, drawn in as it goes up.
  const H = (y, d = 0) => [2.3 - (y - 4.02) * 0.4 + d, 0.7 - (y - 4.02) * 0.06];
  const [[a0, b0], [a1, b1]] = [H(4.02), H(6.5)];
  laid(K, [-a0, 4.02, b0], [a0, 4.02, b0], [a1, 6.5, b1], [-a1, 6.5, b1], 354, { row: 0.42, long: 0.82 });
  for (const s of [-1, 1]) laid(K, ...[[a0, 4.02, s > 0 ? b0 : -0.9], [a0, 4.02, s > 0 ? -0.9 : b0], [a1, 6.5, s > 0 ? -0.9 : b1], [a1, 6.5, s > 0 ? b1 : -0.9]].map(([x, y, w]) => [s * x, y, w]), 355 + s, { row: 0.42, long: 0.9 });
  dressed(K, -a1 - 0.14, 6.48, -0.9, a1 + 0.14, 6.72, b1 + 0.14, STONE[4], { b: 0.06 });
  // The Duke's own arms on it.
  K.in([0, 5.2, 0.63], { pitch: -0.06 }, () => {
    inlay(K, oblong(0.8, 0.8)(0), (x, y) => [x, y, 0.06], Z, VELVET[1]);
    framed(K, oblong(0.92, 0.92), [[0, 0], [0, 0.12, GOLD[2]], [0.05, 0.16, GOLD[4]], [0.09, 0.12, GOLD[3]], [0.14, 0.06, GOLD[2]]]);
    sun(K, (u, v, d) => [u, v, 0.06 + d], 0.66, GOLD[4], { deep: 0.06, sides: 20, core: 0x08070a });
  });
  for (const s of [-1, 1]) for (const [x, w, h] of [[2.42, 0.86, 0.4], [1.94, 0.94, 0.22]]) { dish(K, G, [s * x, 4.02, w], h, { r: 0.06, wide: 0.15, seed: Math.round(x * 9 + s) }); }
  // Logs over a pair of dogs, burnt through in the middle, in their own ash.
  K.of(SKIN.EARTH).mound(0, 0.5, [0.95, 0.32], 0.1, [0x4a464c, 0x3a363c, 0x5e5a60], { seed: 3, rings: 3, sides: 13, y: 0.22, rough: 0.5, hem: 0.01 });
  K.of();
  for (const s of [-1, 1]) {
    K.bar([s * 0.62, 0.4, 0.24], [s * 0.62, 0.4, 0.86], 0.06, 0.07, IRON[2], I);
    K.line([[s * 0.62, 0.22, 0.98], [s * 0.62, 0.4, 0.86], [s * 0.62, 0.72, 0.88]], (t) => 0.045 - t * 0.01, IRON[3], { sides: 5, ...I });
    K.orb([s * 0.62, 0.78, 0.88], 0.07, GOLD[3], { rows: 4, sides: 6, ...B });
  }
  for (const [k, x] of [-0.42, 0, 0.42].entries()) {
    const [p, q] = [[x - 0.52, 0.5 + (k % 2) * 0.14, 0.34 + k * 0.03], [x + 0.52, 0.54 + (k % 2 ? 0.08 : 0), 0.66 - k * 0.04]];
    K.line([p, lerp3(p, q, 0.33), lerp3(p, q, 0.66), q], (t) => 0.13 - Math.sin(t * Math.PI) * 0.035, (t, j) => (j % 3 ? 0x1a0e0a : 0x33201a), { sides: 7, stuff: SKIN.ROUGH });
    for (let i = 0; i < 4; i++) { const m = lerp3(p, q, 0.3 + i * 0.13); G.face([[m[0] - 0.05, m[1] + 0.04, m[2] + 0.105], [m[0] + 0.04, m[1] + 0.01, m[2] + 0.115], [m[0] + 0.05, m[1] + 0.06, m[2] + 0.095]], [0, 0.4, 1], i % 2 ? EMBER : 0xc83a1c); }
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the family ------------------------------------------------------------ */

/** An oval of paint. */
const round = (x, y, a, b, n = 10) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU) * a, y + Math.sin((k / n) * TAU) * b]);
/** One of the family in a gold frame. They look out of it at whoever goes by. Back to -z, hung with its foot at y 0. */
export function buildPortrait(seed) {
  const [K, G] = trio(seed + 370);
  K.vary = 0.02;
  const [w, h] = seed % 3 ? [0.9, 1.3] : [1.3, 1];
  const dress = [VELVET, PURPLE, [0x0c0d14, 0x161822, 0x232633, 0x343846, 0x4c5162, 0x6a7082], [0x182030, 0x243044, 0x35445e, 0x4a5c7a, 0x667a9a, 0x8a9cb8]][seed % 4];
  const white = seed % 2;
  const lady = h1(seed, 9) > 0.5;
  const s = h1(seed, 11) > 0.5 ? 1 : -1;
  const cx = seed % 3 ? 0 : -0.34;
  const f = seed % 3 ? 1.28 : 1.02;
  // Everything of the sitter is laid on in their own measure, their chin at the middle.
  const at = (d) => (x, y) => [(cx + x * f) * s, h - 0.04 + y * f, 0.05 + d];
  const lay = (P, d, c, stuff = SKIN.BARE) => inlay(K, P, at(d), Z, c, { stuff });
  const both = (P, d, c, stuff) => { for (const q of [-1, 1]) lay(P.map(([x, y]) => [x * q, y]), d, q * s > 0 ? shade(c, 0.76) : c, stuff); };
  const back = pick([0x4e3a2e, 0x34403c, 0x40324a, 0x4c4230], seed, 12);
  shell(K, 6, 6, (i, j) => [(i / 3 - 1) * w, h + (j / 3 - 1) * h, 0.05], null, { stuff: SKIN.BARE, side: -1, paint: (i, j) => mix(shade(back, 1.2), 0x140f10, Math.min(1, Math.hypot(((i / 3 - 1) * w - cx * s) / 1.0, ((j / 3 - 1) * h - 0.3) / 1.35) ** 1.5)) });
  if (seed % 3 === 0) {
    // Behind them a window, and in it the sun as it has been since.
    const P = gothic(0.34, 1.2, 0, 5, 1).map(([x, y]) => [0.62 + x, y - 0.66]);
    const on = (d) => (x, y) => [x * s, h + y, 0.05 + d];
    inlay(K, offset(P, 0.05), on(0.002), Z, 0x2a2420, { stuff: SKIN.BARE });
    inlay(K, P, on(0.004), Z, 0x5a3040, { stuff: SKIN.BARE });
    inlay(K, [[0.28, -0.66], [0.96, -0.66], [0.96, -0.16], [0.8, -0.1], [0.62, -0.2], [0.44, -0.06], [0.28, -0.18]], on(0.006), Z, 0x241c2c, { stuff: SKIN.BARE });
    inlay(K, round(0.62, 0.12, 0.2, 0.2, 14), on(0.008), Z, 0xc88a3a, { stuff: SKIN.BARE });
    inlay(K, round(0.62, 0.12, 0.17, 0.17, 14), on(0.01), Z, 0x0a080c, { stuff: SKIN.BARE });
  }
  // A collar standing up behind the head, lined in another colour; the coat or the gown under it.
  both([[0.06, -0.02], [0.4, 0.14], [0.46, 0.44], [0.3, 0.3], [0.1, 0.12]], 0.004, dress[1], SKIN.CLOTH);
  both([[0.06, -0.02], [0.34, 0.12], [0.41, 0.36], [0.26, 0.22]], 0.007, mix(dress[4], VELVET[4], 0.4), SKIN.CLOTH);
  const [foot, wide] = [-(h - 0.04) / f, lady ? 0.36 : 0.46];
  both([[0, 0.0], [0.13, 0.0], [wide - 0.06, -0.16], [wide + 0.02, -0.34], [wide + (lady ? 0.16 : 0.08), foot], [0, foot]], 0.01, dress[2], SKIN.CLOTH);
  for (const [k, x] of [0.12, 0.24, 0.35].entries()) for (const q of [-1, 1]) stroke(K, [[q * (x * 0.7 + 0.02), -0.2 - k * 0.06], [q * x, -0.5], [q * (x + 0.05), foot]], (t) => 0.02 + t * 0.03, at(0.013), Z, q * s > 0 ? dress[1] : dress[4]);
  const skin = MARBLE[4];
  if (lady) {
    lay([[-0.2, -0.05], [-0.07, 0.02], [0.07, 0.02], [0.2, -0.05], [0.12, -0.26], [0, -0.33], [-0.12, -0.26]], 0.016, shade(skin, 0.9));
    stroke(K, [[-0.16, -0.04], [-0.09, -0.13], [0, -0.16], [0.09, -0.13], [0.16, -0.04]], 0.028, at(0.02), Z, GOLD[4], B);
  } else {
    for (let k = 0; k < 3; k++) lay([[-0.1 + k * 0.012, 0.0 - k * 0.09], [0.1 - k * 0.012, 0.0 - k * 0.09], [0.12 - k * 0.012, -0.12 - k * 0.09], [0, -0.16 - k * 0.09], [-0.12 + k * 0.012, -0.12 - k * 0.09]], 0.018 - k * 0.002, LINEN[4 - k], SKIN.CLOTH);
    for (const q of [-1, 1]) stroke(K, [[q * 0.3, -0.13], [q * 0.19, -0.34], [0, -0.46]], 0.034, at(0.02), Z, GOLD[3], B);
  }
  sun(K, (u, v, d) => at(0.02 + d)(u / f, v / f - (lady ? 0.2 : 0.5)), 0.075 * f, GOLD[4], { deep: 0, sides: 8, core: 0x7a1020 });
  // Hair behind; neck; a long pale face lit from one side; and the eyes.
  const hair = white ? [0x8c8486, 0xc8c0bc, 0xe4dcd6] : [0x120c14, 0x201626, 0x382a40];
  const long = lady || seed % 4 === 1;
  both([[0, 0.62], [0.16, 0.58], [0.27, 0.42], [0.26, 0.18], ...(long ? [[0.33, -0.12], [0.25, -0.34], [0.15, -0.1]] : [[0.18, 0.06]]), [0, 0.06]], 0.014, hair[0], SKIN.ROPE);
  lay([[-0.075, -0.03], [0.075, -0.03], [0.09, 0.12], [-0.09, 0.12]], 0.022, shade(skin, 0.66));
  const half = [[0, 0], [0.06, 0.018], [0.13, 0.12], [0.175, 0.27], [0.165, 0.42], [0.09, 0.51], [0, 0.53]];
  both(half, 0.026, skin);
  both([[0.07, 0.17], [0.13, 0.12], [0.175, 0.27], [0.13, 0.25]], 0.029, shade(skin, 0.8));
  lay([[-0.004, 0.32], [0.022, 0.32], [0.04, 0.2], [-0.004, 0.185]], 0.031, shade(skin, 0.74));
  for (const q of [-1, 1]) {
    lay([[-0.055, 0], [-0.02, 0.03], [0.03, 0.028], [0.058, 0.006], [0.02, -0.026], [-0.03, -0.024]].map(([x, y]) => [q * (0.082 + x), 0.302 + y]), 0.03, 0x3a1c28);
    G.face([[-0.032, 0], [0, 0.019], [0.034, 0.004], [0, -0.016]].map(([x, y]) => at(0.034)(q * (0.082 + x), 0.302 + y)), Z, BLOOD);
    stroke(K, [[q * 0.026, 0.348], [q * 0.085, 0.372], [q * 0.15, 0.35]], 0.018, at(0.032), Z, hair[1]);
  }
  lay([[-0.062, 0.1], [-0.02, 0.114], [0, 0.106], [0.02, 0.114], [0.062, 0.1], [0, 0.078]], 0.031, VELVET[4]);
  if (h1(seed, 15) > 0.4) for (const q of [-1, 1]) lay([[q * 0.024, 0.094], [q * 0.038, 0.094], [q * 0.031, 0.066]], 0.034, 0xf6f0e4);
  // The hair over the brow, in a peak.
  both([[0, 0.41], [0.06, 0.49], [0.13, 0.45], [0.16, 0.32], [0.2, 0.22], [0.225, 0.42], [0.14, 0.57], [0, 0.61]], 0.034, hair[1], SKIN.ROPE);
  if (long) for (const q of [-1, 1]) stroke(K, [[q * 0.2, 0.34], [q * 0.24, 0.06], [q * 0.19, -0.18], [q * 0.22, -0.34]], (t) => 0.08 - t * 0.05, at(0.034), Z, hair[q > 0 ? 1 : 2], { stuff: SKIN.ROPE });
  if (!lady && h1(seed, 14) > 0.45) both([[0, 0.085], [0.05, 0.08], [0.09, 0.09], [0.06, -0.02], [0, -0.08]], 0.03, hair[1], SKIN.ROPE);
  // A hand on the breast of the coat, and what it holds.
  const [hx, hy] = [0.2, -0.56];
  lay([[wide, -0.42], [wide + 0.1, foot], [hx + 0.02, foot + 0.02], [hx - 0.02, hy - 0.08], [hx + 0.08, hy + 0.03]], 0.022, shade(dress[3], 0.9), SKIN.CLOTH);
  lay([[hx + 0.09, hy - 0.05], [hx + 0.08, hy + 0.05], [hx - 0.04, hy + 0.08], [hx - 0.1, hy + 0.04], [hx - 0.1, hy - 0.03], [hx, hy - 0.08]], 0.028, shade(skin, 0.88));
  for (let k = 0; k < 3; k++) stroke(K, [[hx - 0.02, hy + 0.04 - k * 0.032], [hx - 0.1, hy + 0.035 - k * 0.03]], 0.007, at(0.031), Z, shade(skin, 0.56));
  if (h1(seed, 16) > 0.5) { stroke(K, [[hx - 0.06, hy - 0.08], [hx - 0.05, hy + 0.2]], 0.014, at(0.034), Z, 0x3a5a34); blackrose(K, at(0.035)(hx - 0.05, hy + 0.24), Z, 0.085, seed); } else lay([[hx - 0.15, hy + 0.3], [hx + 0.04, hy + 0.3], [hx + 0.02, hy + 0.19], [hx - 0.035, hy + 0.14], [hx - 0.035, hy - 0.06], [hx - 0.075, hy - 0.06], [hx - 0.075, hy + 0.14], [hx - 0.13, hy + 0.19]], 0.034, GOLD[4], SKIN.BRASS);
  // Something has been at some of them: four claws through the canvas, its edges curled.
  if (h1(seed, 17) > 0.6) for (let k = 0; k < 4; k++) {
    const [x0, y0] = [-w * 0.5 + k * 0.13, h * 0.62 + k * 0.05];
    const P = [[x0, y0], [x0 + 0.13, y0 - 0.3], [x0 + 0.24, y0 - 0.66 - k * 0.05], [x0 + 0.08, y0 - 0.32]];
    inlay(K, P, (x, y) => [x, h + y - 0.2, 0.093], Z, 0x070506, { stuff: SKIN.DARK });
    K.face([[P[1][0], h + P[1][1] - 0.2, 0.094], [P[2][0], h + P[2][1] - 0.2, 0.094], [P[1][0] + 0.07, h + P[1][1] - 0.3, 0.13]], Z, 0x8a7a5e, { stuff: SKIN.CLOTH });
  }
  // The frame: leaf at its corners, a skull at the head of it.
  framed(K, oblong(w + 0.16, h + 0.16, h), [[0, 0], [0, 0.11, GOLD[1]], [0.035, 0.16, GOLD[4]], [0.07, 0.12, GOLD[2]], [0.12, 0.15, GOLD[3]], [0.15, 0.13, GOLD[4]], [0.17, 0.045, GOLD[1]]]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (let k = 0; k < 3; k++) {
    const q = Math.atan2(b, a) + (k - 1) * 0.75 + Math.PI;
    const [c, n] = [[a * (w + 0.1), h + b * (h + 0.1), 0.165], [-Math.sin(q), Math.cos(q)]];
    for (const e of [-1, 1]) K.face([c, [c[0] + Math.cos(q) * 0.14 + n[0] * e * 0.07, c[1] + Math.sin(q) * 0.14 + n[1] * e * 0.07, 0.15], [c[0] + Math.cos(q) * 0.3, c[1] + Math.sin(q) * 0.3, 0.155]], [n[0] * -e * 0.4, n[1] * -e * 0.4, 1], e > 0 ? GOLD[4] : GOLD[3], B);
  }
  deathHead(K, [0, h * 2 + 0.1, 0.13], 0.1, 0, GOLD[4], { half: true });
  return pieces(K, G);
}

/** A glass as tall as a door that shows the room without whoever is in it. */
export function buildMirror(seed) {
  const [K, G] = trio(seed + 380);
  const path = (e) => gothic(0.85 - e, 3.06 - e * 1.55, 0.2 + e, 6, 1);
  const inn = path(0.2);
  // The glass, starred from one blow; every piece keeps a slightly different room.
  const [hx, hy] = [(h1(1, seed) - 0.5) * 0.5, 1.3 + h1(2, seed) * 0.7];
  K.next();
  K.of(SKIN.DARK).face(inn.map(([x, y]) => [x, y, 0.06]), Z, 0x070910);
  K.of();
  const n = 9;
  const rays = Array.from({ length: n }, (_, k) => ((k + (h1(k, seed, 3) - 0.5) * 0.6) / n) * TAU);
  const rings = [0, 0.2, 0.62, 3];
  for (let r = 0; r < 3; r++) for (let k = 0; k < n; k++) {
    if (r === 0 && k % 2) continue;
    const [a, b] = [rays[k], rays[(k + 1) % n] + (k === n - 1 ? TAU : 0)];
    const [q0, q1] = [rings[r] * (0.8 + h1(k, seed, r) * 0.4), rings[r + 1] * (r === 2 ? 1 : 0.8 + h1(k, seed, r + 1) * 0.4)];
    const p = (t, q) => [hx + Math.cos(t) * q, hy + Math.sin(t) * q];
    const P = clip(r ? [p(a, q0), p(a, q1), p(b, q1), p(b, q0)] : [[hx, hy], p(a, q1), p(b, q1)], inn);
    if (!P) continue;
    const m = P.reduce((v, c) => v + c[1] / P.length, 0);
    pane(G, P, 0.075, shade(mix(0x18243a, 0x4c709c, Math.min(1, 0.1 + m * 0.24 + h1(k, seed, r + 8) * 0.34)), 1), 0.007);
  }
  // Light lying along the edge of it.
  for (const [x, y, l] of [[-0.42, 1.1, 0.9], [-0.33, 1.0, 0.5]]) G.face([[x, y - l / 2, 0.08], [x + 0.03, y - l / 2 + 0.08, 0.08], [x + 0.03, y + l / 2 + 0.08, 0.08], [x, y + l / 2, 0.08]], Z, 0x9cc4ea);
  K.next();
  K.of(SKIN.WOOD).face(path(0.02).map(([x, y]) => [x, y, -0.14]).reverse(), [0, 0, -1], WOOD[2]);
  framed(K, path, [[0.02, -0.14], [0, 0.04, GOLD[2]], [0.03, 0.17, GOLD[4]], [0.075, 0.2, GOLD[5]], [0.11, 0.13, GOLD[2]], [0.16, 0.16, GOLD[4]], [0.2, 0.06, GOLD[1]]]);
  // Leaf creeping up the sides of it, and the sign at the point.
  const mid = gothic(0.775, 2.94, 0.3, 6, 5);
  for (let k = 1; k < mid.length - 1; k++) for (const e of [0, 1]) {
    const [a, b] = [mid[k], mid[Math.min(mid.length - 1, k + 1)]];
    const c = [a[0] + (b[0] - a[0]) * e * 0.5, a[1] + (b[1] - a[1]) * e * 0.5];
    const o = unit([c[0], c[1] - 1.5, 0]);
    const d = [o[0] * 0.17, o[1] * 0.17 + 0.09];
    for (const q of [-1, 1]) K.face([[...c, 0.2], [c[0] + d[0] * 0.4 - q * d[1] * 0.42, c[1] + d[1] * 0.4 + q * d[0] * 0.42, 0.17], [c[0] + d[0], c[1] + d[1], 0.19]], [-q * d[1], q * d[0], 0.3], GOLD[q > 0 ? 4 : 3], B);
  }
  sun(K, (u, v, d) => [u, 2.88 + v, 0.18 + d], 0.17, GOLD[5], { deep: 0.04, sides: 12, core: 0x08070a });
  // It stands on a gilt sill with two paws.
  dressed(K, -0.86, 0.1, -0.18, 0.86, 0.26, 0.4, GOLD[3], { b: 0.04, foot: true, ...B });
  for (const s of [-1, 1]) for (const z of [0.3, -0.1]) K.orb([s * 0.74, 0.06, z], [0.12, 0.07, 0.13], GOLD[4], { rows: 4, sides: 7, ...B });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the library ------------------------------------------------------------ */

/** A case of books twice a man's height, no two shelves alike. Its back to -z. */
export function buildBookcase(seed, half = 1.3, tall = 4.4) {
  const [K, G] = trio(seed + 390);
  const [z0, z1] = [-0.24, 0.5];
  K.next();
  K.of(SKIN.WOOD).face([[-half, 0, z0 + 0.08], [half, 0, z0 + 0.08], [half, tall, z0 + 0.08], [-half, tall, z0 + 0.08]], Z, WOOD[0]);
  K.of();
  for (const s of [-1, 1]) {
    K.box(s * half - 0.1, 0, z0, s * half + 0.1, tall, z1, WOOD[3], { ...W, skip: 'nfa', grain: UP });
    // A shaft down the front of each side, a rose carved at its middle.
    K.turn([s * half, 0.26, z1], 'y', [[0.09, 0], [0.1, 0.06, WOOD[4]], [0.055, 0.12, WOOD[3]], [0.055, tall / 2 - 0.42, WOOD[3]], [0.09, tall / 2 - 0.34, WOOD[4]], [0.09, tall / 2 - 0.2, WOOD[4]], [0.055, tall / 2 - 0.12, WOOD[3]], [0.055, tall - 0.62, WOOD[3]], [0.1, tall - 0.5, WOOD[4]]], { sides: 7, ...W });
  }
  dressed(K, -half - 0.14, 0, z0, half + 0.14, 0.24, z1 + 0.1, WOOD[3], { b: 0.04, foot: false, ...W });
  K.box(-half - 0.14, tall - 0.14, z0, half + 0.14, tall, z1 + 0.06, WOOD[3], { ...W, skip: 'fa' });
  dressed(K, -half - 0.24, tall, z0, half + 0.24, tall + 0.14, z1 + 0.12, WOOD[4], { b: 0.05, ...W });
  // Tracery under the cornice.
  for (let k = 0; k < 4; k++) { const w = (half - 0.1) / 4; const P = gothic(w * 0.84, w * 1.5, 0, 3, 1).map(([x, y]) => [x - half + 0.1 + w * (k * 2 + 1), tall - 0.62 + y]); K.line(P.map((p) => [...p, z1 - 0.05]), 0.028, WOOD[4], { sides: 4, ...W, ends: false }); }
  const rows = Math.floor((tall - 0.3) / 0.68);
  for (let r = 0; r < rows; r++) {
    const y = 0.26 + r * 0.68;
    if (r) K.box(-half + 0.1, y - 0.06, z0 + 0.08, half - 0.1, y, z1 - 0.06, WOOD[4], { ...W, skip: 'abd' });
    row(K, [-half + 0.12, y, 0.34], [1, 0, 0], Z, half * 2 - 0.24, 0.6, seed * 7 + r, { wide: 0.13, tones: BINDINGS, deep: 0.42, bands: 0.4 });
  }
  // A drip of wax down the shelves, and who keeps the top of it.
  if (seed % 2) {
    deathHead(K, [half * 0.4, tall + 0.33, 0.2], 0.21, 0.3, BONE[3], { jaw: false });
    dish(K, G, [-half * 0.4, tall + 0.14, 0.24], 0.3, { r: 0.055, wide: 0.14, seed });
  } else for (let k = 0; k < 3; k++) tome(K, [half * 0.3 + k * 0.02, tall + 0.14 + k * 0.09, 0.14], 0.3 + k * 0.4, 0.4, 0.3, 0.088, BINDINGS[(seed + k * 3) % 8]);
  return pieces(K, G);
}

/** A lectern with the wings of an owl, a book open on it that has gone on being written. */
export function buildLectern() {
  const [K, G] = trio(400);
  K.turn([0, 0, 0], 'y', [[0.42, 0], [0.42, 0.05, GOLD[3]], [0.36, 0.09, GOLD[4]], [0.3, 0.12, GOLD[3]], [0.13, 0.2, GOLD[4]], [0.08, 0.32, GOLD[3]], [0.13, 0.42, GOLD[5]], [0.075, 0.5, GOLD[3]], [0.07, 0.72, GOLD[3]], [0.15, 0.8, GOLD[4]], [0.12, 0.86, GOLD[5]], [0.17, 0.9, GOLD[4]], [0, 0.92, GOLD[3]]], { sides: 9, ...B });
  for (let k = 0; k < 4; k++) { const a = k * (TAU / 4) + TAU / 8; K.orb([Math.cos(a) * 0.4, 0.045, Math.sin(a) * 0.4], [0.09, 0.05, 0.09], GOLD[4], { rows: 3, sides: 6, ...B }); }
  // The owl: a breast of scales, a wide face, eyes of garnet.
  const scale = (t, q, n, i, j) => GOLD[(i + j) % 2 ? 4 : 2];
  limb(K, [[0, 0.88, -0.04], [0, 0.96, -0.02], [0, 1.1, 0], [0, 1.24, 0.0], [0, 1.34, 0.02], [0, 1.42, 0.04], [0, 1.47, 0.04]], (t) => [0.08, 0.15, 0.19, 0.165, 0.155, 0.13, 0.05][Math.round(t * 6)], scale, { sides: 10, ...B, smooth: 0.3 });
  for (const s of [-1, 1]) {
    K.turn([s * 0.07, 1.36, 0.14], [s * 0.35, 0.05, 1], [[0.078, 0], [0.074, 0.022, GOLD[5]], [0.04, 0.012, GOLD[2]]], { sides: 9, ...B });
    K.orb([s * 0.078, 1.361, 0.158], 0.03, VELVET[4], { rows: 3, sides: 6, stuff: SKIN.MARBLE });
    K.turn([s * 0.1, 1.42, 0.06], [s * 0.5, 1, 0], [[0.035, 0], [0, 0.11, GOLD[4]]], { sides: 4, ...B });
    K.line([[s * 0.06, 0.96, 0.12], [s * 0.07, 0.92, 0.19], [s * 0.075, 0.9, 0.15]], 0.028, GOLD[5], { sides: 4, ...B });
    // A wing held out and up under the book: coverts, then long feathers one past another.
    for (const [n, long, z, w, c] of [[8, 0.42, -0.05, 0.085, GOLD[3]], [6, 0.26, 0.0, 0.08, GOLD[4]]]) for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const p = [s * (0.12 + t * 0.22), 1.22 + t * 0.2, z + 0.02 * t];
      const a = -1.4 + t * 1.2;
      const f = [s * Math.cos(a), Math.sin(a), 0.12];
      const l = long * (0.72 + Math.sin(t * 2.4) * 0.3);
      const v = unit([-f[1] * s, f[0] * s, 0]);
      const P = [go(p, v, w / 2), go(p, v, -w / 2), go(go(p, f, l * 0.75), v, -w * 0.55), go(p, f, l), go(go(p, f, l * 0.75), v, w * 0.55)];
      K.next();
      for (const q of [-1, 1]) K.of(SKIN.BRASS, f).face(P.map((e) => go(e, Z, q * 0.006 + k * 0.002)), [0, 0, q], q > 0 ? (k % 2 ? c : shade(c, 1.14)) : shade(c, 0.7), { rims: [0, 1, 1, 1, 1] });
    }
  }
  K.of();
  K.turn([0, 1.34, 0.16], [0, -0.7, 1], [[0.028, 0], [0, 0.07, GOLD[5]]], { sides: 4, ...B });
  // The book: a board in velvet, its leaves curling away from the spine, red lines down them.
  K.in([0, 1.56, 0.12], { pitch: 0.5 }, () => {
    K.box(-0.62, -0.055, -0.3, 0.62, -0.02, 0.3, VELVET[2], { stuff: SKIN.CLOTH });
    K.box(-0.62, -0.06, 0.28, 0.62, 0.02, 0.33, GOLD[4], B);
    for (const s of [-1, 1]) {
      const y = (t) => 0.02 + Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62) * 0.055 - t * 0.02;
      shell(K, 5, 1, (i, j) => [s * (i / 5) * 0.56, y(i / 5), -0.25 + j * 0.5], () => LINEN[5], { stuff: SKIN.PLASTER, side: s, smooth: 0.7 });
      for (const q of [-1, 1]) K.face(steps(5, (t) => [s * t * 0.56, y(t), q * 0.25]).concat([[s * 0.56, -0.02, q * 0.25], [0, -0.02, q * 0.25]]), [0, 0, q], LINEN[3], { stuff: SKIN.STRAW });
      K.face([[s * 0.56, -0.02, -0.25], [s * 0.56, -0.02, 0.25], [s * 0.56, y(1), 0.25], [s * 0.56, y(1), -0.25]], [s, 0, 0], LINEN[3], { stuff: SKIN.STRAW });
      for (let k = 0; k < 7; k++) { const l = 0.62 + h1(k, 400, s + 1) * 0.34 - (s > 0 && k > 4 ? 0.5 : 0); const z = -0.18 + k * 0.058; const [a, b] = [0.2, 0.2 + l * 0.7]; if (l > 0.2) K.face([[s * 0.56 * a, y(a) + 0.004, z], [s * 0.56 * b, y(b) + 0.004, z], [s * 0.56 * b, y(b) + 0.004, z + 0.02], [s * 0.56 * a, y(a) + 0.004, z + 0.02]], UP, k ? VELVET[3] : VELVET[4]); }
    }
    K.cloth(1, 4, (i, j) => [0.02 + i * 0.035, 0.05 - Math.max(0, j - 2) * 0.1, 0.12 + Math.min(2, j) * 0.105 + (j > 2 ? 0.02 : 0)], VELVET[4], { out: [0, 1, 0.6], thin: 0.006 });
  });
  // A bracket off the stem, and the light it is read by.
  K.line([[-0.06, 1.0, 0.04], [-0.4, 0.98, 0.16], [-0.66, 1.1, 0.2], [-0.68, 1.26, 0.2]], 0.024, GOLD[3], { sides: 5, ...B });
  dish(K, G, [-0.68, 1.25, 0.2], 0.28, { wide: 0.1, metal: GOLD[3] });
  return pieces(K, G);
}
/** Books nobody put back. */
export function buildBookPile(seed) {
  const [K, G] = trio(seed + 410);
  let y = 0;
  for (let k = 0; k < 5; k++) { const a = k * 2.4; y = tome(K, [Math.cos(a) * 0.05, y, Math.sin(a) * 0.05], h1(k, seed) * 6, 0.46 - k * 0.02, 0.34 - k * 0.012, 0.095 + h1(k, seed, 4) * 0.035, BINDINGS[(k + seed * 3) % 8]); }
  dish(K, G, [0, y - 0.01, 0], 0.13, { r: 0.05, wide: 0.12, seed });
  for (let k = 5; k < 12; k++) {
    const a = k * 2.4;
    const at = [Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74];
    const c = BINDINGS[(k + seed) % 8];
    if (k === 8 || k === 11) {
      // One lies open on its face, one on its back.
      K.in(at, { yaw: h1(k, seed) * 6 }, () => {
        const up = k === 8;
        for (const s of [-1, 1]) {
          const P = up ? [[0, 0.13], [s * 0.24, 0.015]] : [[0, 0.02], [s * 0.24, 0.045]];
          K.next();
          K.of(SKIN.LEATHER).face([[...P[0], -0.17], [...P[1], -0.17], [...P[1], 0.17], [...P[0], 0.17]], [s * (up ? 0.5 : -0.1), 1, 0], up ? c : LINEN[4], up ? {} : { stuff: SKIN.PLASTER });
          for (const q of [-1, 1]) K.face([[...P[0], q * 0.165], [...P[1], q * 0.165], [P[1][0] * 0.96, 0, q * 0.165], [0, up ? 0.08 : 0, q * 0.165]], [0, 0, q], LINEN[2], { stuff: SKIN.STRAW });
          if (!up) for (let i = 0; i < 4; i++) K.face([[s * 0.05, 0.027, -0.11 + i * 0.06], [s * 0.2, 0.043, -0.11 + i * 0.06], [s * 0.2, 0.043, -0.095 + i * 0.06], [s * 0.05, 0.027, -0.095 + i * 0.06]], UP, 0x4a3a34);
        }
        K.of();
      });
    } else tome(K, at, h1(k, seed) * 6, 0.44, 0.32, 0.1 + h1(k, seed, 5) * 0.05, c);
  }
  // Leaves that came out of them.
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; const [x, z] = [Math.cos(a) * (0.5 + k * 0.14), Math.sin(a) * (0.5 + k * 0.14)]; const b = a * 3; const p = (u, v, e) => [x + Math.cos(b) * u - Math.sin(b) * v, 0.012 + e, z + Math.sin(b) * u + Math.cos(b) * v]; K.next(); K.of(SKIN.PLASTER).face([p(-0.1, -0.14, 0), p(0.1, -0.14, 0.012), p(0.1, 0.14, 0), p(-0.1, 0.14, 0.026)], UP, LINEN[4]); }
  K.of();
  return pieces(K, G);
}

/** The orrery: every world on its brass arm, and the place in the middle where the sun was, empty. */
export function buildOrrery() {
  const [K] = trio(420);
  K.turn([0, 0, 0], 'y', [[0.92, 0], [0.92, 0.07, BRASS[3]], [0.8, 0.13, BRASS[4]], [0.7, 0.15, BRASS[2]], [0.28, 0.24, BRASS[4]], [0.14, 0.4, BRASS[3]], [0.2, 0.52, BRASS[5]], [0.11, 0.62, BRASS[3]], [0.1, 1.24, BRASS[3]], [0.16, 1.32, BRASS[4]]], { sides: 14, ...B });
  for (let k = 0; k < 3; k++) { const a = k * (TAU / 3) + 0.5; K.line([[Math.cos(a) * 0.76, 0.12, Math.sin(a) * 0.76], [Math.cos(a) * 0.46, 0.5, Math.sin(a) * 0.46], [Math.cos(a) * 0.12, 0.7, Math.sin(a) * 0.12]], 0.04, BRASS[4], { sides: 5, ...B }); }
  // Its wheels, one over another, each cut with teeth.
  for (const [y, r, n] of [[1.36, 0.38, 14], [1.46, 0.27, 11], [1.56, 0.33, 13], [1.98, 0.2, 9]]) {
    K.next();
    K.of(SKIN.BRASS);
    const p = (k, q, h) => [Math.cos((k / n) * TAU + y) * q, y + h, Math.sin((k / n) * TAU + y) * q];
    for (let k = 0; k < n; k++) {
      for (const [h, d] of [[0.03, 1], [0, -1]]) K.face([[0, y + h, 0], p(k, r, h), p(k + 0.22, r + 0.05, h), p(k + 0.55, r + 0.05, h), p(k + 0.78, r, h)], [0, d, 0], BRASS[d > 0 ? 4 : 2]);
      K.face([p(k, r, 0), p(k + 0.22, r + 0.05, 0), p(k + 0.22, r + 0.05, 0.03), p(k, r, 0.03)], p(k, 1, -y), BRASS[3]);
      K.face([p(k + 0.22, r + 0.05, 0), p(k + 0.55, r + 0.05, 0), p(k + 0.55, r + 0.05, 0.03), p(k + 0.22, r + 0.05, 0.03)], p(k + 0.4, 1, -y), BRASS[5]);
    }
    K.of();
  }
  K.rod([0, 1.32, 0], [0, 2.3, 0], 0.06, BRASS[3], { sides: 8, ends: '', ...B });
  // Where the sun was: two hoops about a ball of nothing.
  for (const yaw of [0, Math.PI / 2]) K.in([0, 2.7, 0], yaw, () => K.turn([0, 0, 0], 'z', [[0.6, -0.03], [0.65, -0.03, BRASS[3]], [0.65, 0.03, BRASS[4]], [0.6, 0.03, BRASS[5]], [0.6, -0.03, BRASS[2]]], { sides: 18, ...B }));
  K.orb([0, 2.7, 0], 0.4, 0x0c0b12, { rows: 7, sides: 11, stuff: SKIN.DARK });
  K.turn([0, 3.3, 0], 'y', [[0.05, 0], [0.08, 0.05, BRASS[5]], [0.03, 0.1, BRASS[4]], [0, 0.19, BRASS[5]]], { sides: 6, ...B });
  // The year, a ring four metres over, marked off and held on three arms.
  K.turn([0, 1.6, 0], 'y', [[1.94, -0.03], [2.05, -0.03, BRASS[2]], [2.05, 0.03, BRASS[3]], [1.94, 0.03, BRASS[4]], [1.94, -0.03, BRASS[2]]], { sides: 32, ...B });
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; const l = k % 2 ? 0.03 : 0.07; const p = (r, b) => [Math.cos(a + b) * r, 1.634, Math.sin(a + b) * r]; K.face([p(1.95, -0.007), p(1.95 + l, -0.007), p(1.95 + l, 0.007), p(1.95, 0.007)], UP, BRASS[0], B); }
  for (let k = 0; k < 3; k++) { const a = k * (TAU / 3) + 1.4; K.bar([Math.cos(a) * 0.12, 1.2, Math.sin(a) * 0.12], [Math.cos(a) * 1.96, 1.58, Math.sin(a) * 1.96], 0.05, 0.05, BRASS[3], { ...B, skip: 'nf' }); }
  // The worlds, each on its arm.
  for (const [a, r, y, s, c] of [[0.4, 1.2, 0.1, 0.16, 0x9a5a3a], [2.3, 1.6, -0.1, 0.24, 0x3a6a9a], [4.2, 2, 0.3, 0.32, 0xb0a070], [5.4, 1.4, 0.5, 0.13, 0x8a8a9a]]) {
    const at = [Math.cos(a) * r, 1.5 + y, Math.sin(a) * r];
    K.line([[0, 1.5 + y, 0], lerp3([0, 1.5 + y, 0], at, 0.5), at], (t) => 0.045 - t * 0.012, BRASS[4], { sides: 5, ...B });
    K.rod(at, go(at, UP, 0.42), 0.026, BRASS[3], { sides: 5, ends: '', ...B });
    K.turn(at, 'y', [[0.05, -0.04], [0.07, 0, BRASS[5]], [0.05, 0.05, BRASS[4]]], { sides: 6, ...B });
    const m = go(at, UP, 0.4 + s);
    shell(K, 11, 6, (i, j) => { const [u, v] = [(i / 11) * TAU, (j / 6 - 0.5) * Math.PI]; return go(m, [Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)], s); }, null, { stuff: SKIN.MARBLE, wrap: true, smooth: 0.8, paint: (i, j) => mix(c, j % 6 < 2 ? 0x14141c : 0xffffff, j % 6 < 2 ? 0.55 : h1(i % 11, 420, j) * 0.24) });
    if (s > 0.3) K.turn(m, [0.3, 1, 0.1], [[s * 1.22, 0], [s * 1.46, 0.006, 0xd8c890], [s * 1.22, 0.012, 0xa89868]], { sides: 16, ...B });
  }
  return pieces(K);
}
