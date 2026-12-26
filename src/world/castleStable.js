import { limb, shell } from './formKit.js';
import { bale, saddle } from './stableKit.js';
import {
  ASH, BONE, GILT, JET, OAK, RED, SILVER, SKIN, TAU, UP, VELVET, WAX, Z,
  crescent, cross, deathHead, go, h1, inlay, lerp3, links, mix, pieces, sawn, shade, shank, steps, stroke, sub, thorns, trio, unit,
} from './castleKit.js';

/** The kennels and the stables of Castle Sangrave: pens and straw, stalls and hay, the black horses, their harness and the coach they drew. */

const [WOOD, IRON, BRASS, CLOTH, LEATHER, STRAW] = [SKIN.WOOD, SKIN.IRON, SKIN.BRASS, SKIN.CLOTH, SKIN.LEATHER, SKIN.STRAW];
const X = [1, 0, 0];
/** The coat of a black horse, and the mane it goes with. */
const FUR = [0x100e14, 0x1a171f, 0x27222d, 0x38313f, 0x4e4657];
const HAIR = SKIN.BARE;
const clamp = (v) => Math.max(0, Math.min(1, v));
/** The half width towards q of a section `a` high and `b` wide. */
const oval = (a, b) => (q) => 1 / Math.sqrt((Math.cos(q) / a) ** 2 + (Math.sin(q) / b) ** 2);
/** A limb whose sections are listed: [point, half height, half width]. */
const flesh = (K, S, paint, o = {}) => limb(K, S.map((s) => s[0]), (t, q) => { const [, a, b] = S[Math.round(t * (S.length - 1))]; return oval(a, b)(q); }, null, { stuff: HAIR, smooth: 0.9, paint, ...o });

/* ------------------------------------------------------------ straw ------------------------------------------------------------ */

const GOLD = [GILT[3], GILT[4], GILT[2], WAX[0]];
/** Straws: `n` of them, each lying on `at(k)` ([x, y, z]), as long as `l(k)`. */
function stalks(K, n, seed, at, l = () => 0.4, rise = 0.02) {
  for (let k = 0; k < n; k++) {
    const p = at(k);
    const a = h1(k, seed, 2) * TAU;
    const [c, s, d] = [Math.cos(a), Math.sin(a), l(k) / 2];
    K.bar([p[0] - c * d, p[1], p[2] - s * d], [p[0] + c * d, p[1] + (h1(k, seed, 9) - 0.3) * rise * 2, p[2] + s * d], 0.03, 0.02, GOLD[k & 3], { to: [0.6, 0.8], stuff: STRAW, skip: 'nfa', up: UP });
  }
}
/** Straw trodden over a floor between two corners: a low broken field, `nx` by `nz`. */
const strewn = (K, x0, z0, x1, z1, y, h, nx, nz, seed) => {
  const at = (i, j) => { const e = i % nx && j % nz ? 1 : 0; return [x0 + ((x1 - x0) * (i + e * (h1(i * 40 + j, seed, 1) - 0.5) * 0.6)) / nx, y + h * (e ? 0.3 + h1(i * 40 + j, seed, 3) * 0.7 : 0.15), z0 + ((z1 - z0) * (j + e * (h1(i * 40 + j, seed, 2) - 0.5) * 0.6)) / nz]; };
  shell(K, nx, nz, at, null, { stuff: STRAW, smooth: 0.4, paint: (i, j) => mix(GILT[2], GILT[4], h1(i * 40 + j, seed, 4) * 0.8) });
};

/** Straw lying thin on the floor: it is walked over. */
export function buildStraw(seed = 1, w = 1.4) {
  const [K, G] = trio(seed + 1000);
  // It lies in wisps, combed one way, with single stalks between.
  const n = 150;
  for (let k = 0; k < n; k++) {
    const wisp = k < 112;
    const g = wisp ? Math.floor(k / 7) : k + 50;
    const a = h1(g, seed) * TAU;
    const o = Math.sqrt(h1(g, seed, 1)) * w * (wisp ? 0.86 : 1);
    const t = h1(g, seed, 2) * Math.PI + (wisp ? (h1(k, seed, 5) - 0.5) * 0.7 : 0);
    const e = wisp ? 0.16 : 0;
    const p = [Math.cos(a) * o + (h1(k, seed, 6) - 0.5) * e * 2, 0.02 + (wisp ? (k % 7) * 0.014 : 0), Math.sin(a) * o + (h1(k, seed, 7) - 0.5) * e * 2];
    const l = 0.17 + h1(k, seed, 3) * 0.2;
    const [c, s] = [Math.cos(t) * l, Math.sin(t) * l];
    K.bar([p[0] - c, p[1], p[2] - s], [p[0] + c, p[1] + (h1(k, seed, 8) - 0.3) * 0.08, p[2] + s], 0.046, 0.03, GOLD[Math.floor(h1(k, seed, 9) * 4)], { to: [0.6, 0.8], stuff: STRAW, skip: 'nfa', up: UP });
  }
  return pieces(K, G);
}

/** Bones a hound has finished with. */
export function buildBones(seed = 1) {
  const [K, G] = trio(seed + 1010);
  for (let k = 0; k < 7; k++) {
    const [x, z] = [(h1(k, seed) - 0.5) * 1.3, (h1(k, seed, 1) - 0.5) * 0.95];
    const t = h1(k, seed, 2) * 3.14;
    const l = 0.17 + h1(k, seed, 3) * 0.08;
    const [c, s] = [Math.cos(t) * l, Math.sin(t) * l];
    const r = 0.032 + h1(k, seed, 4) * 0.012;
    // Every third one is cracked across for its marrow.
    if (k % 3 === 2) { K.turn([x - c, r * 1.7, z - s], [c, 0.02, s], [[0, -0.02], [r * 1.9, 0.02, BONE[4]], [r, l * 0.5, BONE[3]], [r * 0.95, l * 1.1, BONE[4]], [0, l * 0.9, BONE[0]]], { sides: 5, stuff: SKIN.BONE }); K.bar([x + c * 0.5, 0.03, z + s * 0.4], [x + c * 0.9, 0.05, z + s * 0.2], 0.05, 0.035, BONE[4], { to: [0.2, 0.4], stuff: SKIN.BONE, skip: 'a', up: UP }); } else shank(K, [x - c, r * 1.8, z - s], [x + c, r * 1.8, z + s], r, BONE[3 + (k & 1)], 4);
  }
  // A skull, and some of the ribs that went with it.
  deathHead(K, [0.1, 0.15, 0.05], 0.2, 0.5 + h1(1, seed, 5) * 0.9, BONE[4], { pitch: -0.16, roll: 0.12 });
  for (let k = 0; k < 4; k++) K.line(steps(4, (t) => [-0.62 + k * 0.1, 0.02 + Math.sin(t * Math.PI) * 0.16, -0.34 + seed * 0.03 + t * (0.34 - k * 0.03)]), (t) => 0.022 * (1.1 - Math.abs(t - 0.4)), BONE[3 + (k & 1)], { sides: 3, stuff: SKIN.BONE, ends: false });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the kennels ------------------------------------------------------------ */

/** A black hound sitting at the frame's origin, looking to +z: little of it is seen but its eyes. */
function hound(K, G) {
  const coat = (t, q) => mix(FUR[0], FUR[2], clamp(Math.cos(q) * 0.5 + 0.3));
  flesh(K, [[[0, 0.14, -0.4], 0.08, 0.1], [[0, 0.27, -0.28], 0.2, 0.2], [[0, 0.46, -0.1], 0.2, 0.17], [[0, 0.62, 0], 0.17, 0.15], [[0, 0.76, 0.05], 0.12, 0.1]], coat, { sides: 8, capA: FUR[1] });
  flesh(K, [[[0, 0.88, -0.03], 0.05, 0.07], [[0, 0.86, 0.04], 0.12, 0.11], [[0, 0.82, 0.13], 0.1, 0.09], [[0, 0.77, 0.25], 0.05, 0.05], [[0, 0.75, 0.32], 0.04, 0.04]], coat, { sides: 7, capA: FUR[1], capB: FUR[0] });
  for (const s of [-1, 1]) {
    limb(K, [[s * 0.1, 0.52, 0.06], [s * 0.1, 0.28, 0.09], [s * 0.1, 0.05, 0.1], [s * 0.1, 0.03, 0.18]], (t) => 0.062 - t * 0.024, () => FUR[1], { sides: 5, stuff: HAIR, capB: FUR[0] });
    K.orb([s * 0.17, 0.16, -0.14], [0.08, 0.16, 0.2], FUR[1], { rows: 4, sides: 6, stuff: HAIR });
    K.turn([s * 0.07, 0.92, 0], [s * 0.3, 1, -0.3], [[0.045, 0], [0, 0.15, FUR[2]]], { sides: 4, stuff: HAIR });
    G.orb([s * 0.066, 0.855, 0.125], [0.034, 0.026, 0.028], RED, { rows: 3, sides: 6, stuff: SKIN.BARE });
  }
}

/** A pen of black iron `w` by `l` metres on an oak sill, straw and a dish in it, a chain with nothing on the end; a lit pair of eyes in some. */
export function buildPen(seed = 1, w = 2, l = 5) {
  const [K, G] = trio(seed + 1020);
  const [hw, hl] = [w / 2, l / 2];
  const b = 0.1;
  strewn(K, -hw + 0.16, -hl + 0.16, hw - 0.16, hl - 0.16, 0, 0.13, 5, 12, seed);
  stalks(K, 18, seed, (k) => [(h1(k, seed, 5) - 0.5) * (w - 0.8), 0.12, (h1(k, seed, 6) - 0.5) * (l - 0.8)]);
  // The sill: two planks high all round, let into the posts.
  for (const s of [-1, 1]) for (const y of [0, 1]) {
    const c = OAK[2 + ((y + (s > 0 ? 1 : 0) + seed) % 2)];
    K.box(s * (hw - 0.16), y * 0.245, -hl + 0.2, s * hw, y * 0.245 + 0.238 + y * 0.017, hl - 0.2, c, { stuff: WOOD, grain: 'z', skip: 'nac' });
    K.box(-hw + 0.2, y * 0.245, s * (hl - 0.16), hw - 0.2, y * 0.245 + 0.238 + y * 0.017, s * hl, shade(c, 0.94), { stuff: WOOD, grain: 'x', skip: 'nbd' });
  }
  for (const s of [-1, 1]) for (const z of [-1, 1]) {
    K.box(s * (hw - b) - 0.11, 0, z * (hl - b) - 0.11, s * (hw - b) + 0.11, 2.1, z * (hl - b) + 0.11, OAK[3], { stuff: WOOD });
    K.turn([s * (hw - b), 2.08, z * (hl - b)], 'y', [[0.17, 0], [0.17, 0.05, JET[4]], [0, 0.2, JET[5]]], { sides: 4, spin: 0.125, stuff: IRON, smooth: false });
  }
  // The bars between the sill and the rail, one of them bent where something wanted out.
  const step = 0.29;
  const bent = Math.floor(h1(1, seed, 7) * 9) + 4;
  const bar = (x, z, k) => (k === bent ? K.line([[x, 0.48, z], [x + 0.02, 0.9, z + 0.05], [x + 0.09, 1.3, z + 0.1], [x + 0.03, 1.65, z + 0.04], [x, 1.9, z]], 0.032, SILVER[1], { sides: 5, stuff: IRON, ends: false }) : K.rod([x, 0.48, z], [x, 1.88, z], 0.032, JET[3 + (h1(k, seed, 8) > 0.8 ? 1 : 0)], { sides: 5, stuff: IRON, ends: '' }));
  for (const s of [-1, 1]) {
    for (let z = -hl + b + step, k = 0; z < hl - b - 0.12; z += step, k++) bar(s * (hw - b), z, s > 0 ? k : k + 60);
    for (let x = -hw + b + step, k = 100; x < hw - b - 0.12; x += step, k++) bar(x, s * (hl - b), k);
    K.box(s * (hw - b) - 0.055, 1.86, -hl + 0.2, s * (hw - b) + 0.055, 1.98, hl - 0.2, JET[4], { stuff: IRON, skip: 'ac' });
    K.box(-hw + 0.2, 1.86, s * (hl - b) - 0.055, hw - 0.2, 1.98, s * (hl - b) + 0.055, JET[4], { stuff: IRON, skip: 'bd' });
    K.box(s * (hw - b) - 0.045, 1.04, -hl + 0.2, s * (hw - b) + 0.045, 1.1, hl - 0.2, JET[4], { stuff: IRON, skip: 'ac' });
  }
  // The gate is at its +z end: two stiles, straps for its hinges, a lock as big as a hand.
  const g = Math.min(0.42, hw - 0.3);
  for (const s of [-1, 1]) K.box(s * g - 0.05, 0.46, hl - b - 0.05, s * g + 0.05, 1.9, hl - b + 0.05, JET[4], { stuff: IRON, skip: 'nf' });
  for (const y of [0.72, 1.5]) K.box(-g, y, hl - b - 0.045, g, y + 0.08, hl - b + 0.06, JET[4], { stuff: IRON, skip: 'bd' });
  K.box(g - 0.16, 1, hl - b, g + 0.08, 1.24, hl - b + 0.1, SILVER[1], { stuff: IRON, skip: 'a' });
  inlay(K, [[-0.02, 0.05], [0.02, 0.05], [0.012, -0.05], [-0.012, -0.05]], (x, y) => [g - 0.04 + x, 1.12 + y, hl - b + 0.103], Z, JET[0], { stuff: SKIN.DARK });
  // Planks over half of it for a roof, bars over the rest.
  for (let z = -hl + 0.3, k = 0; z < 0; z += 0.42, k++) K.bar([-hw, 2.035 + h1(k, seed, 10) * 0.02, z], [hw, 2.035 + h1(k, seed, 11) * 0.02, z + (h1(k, seed, 12) - 0.5) * 0.06], 0.36, 0.07, OAK[2 + (k % 3)], { up: UP, stuff: WOOD });
  for (let z = 0.3; z < hl - 0.1; z += 0.5) K.rod([-hw + b, 1.95, z], [hw - b, 1.95, z], 0.034, JET[4], { sides: 5, stuff: IRON, ends: '' });
  // The dish, a bone by it, and the chain, its collar burst.
  const dx = w > 1.5 ? 0.4 : 0.1;
  K.turn([dx, 0.08, hl - 0.8], 'y', [[0.2, 0], [0.25, 0.13, SILVER[2]], [0.21, 0.14, SILVER[4]], [0.17, 0.06, SILVER[1]], [0, 0.06, 0x4a1e12]], { sides: 10, stuff: IRON });
  shank(K, [dx - 0.42, 0.15, hl - 0.6], [dx - 0.26, 0.16, hl - 0.9], 0.028, BONE[4], 4);
  links(K, [-hw + 0.24, 0.42, hl - 1.9], [-hw + 0.34, 0.16, hl - 1.76], 0.15, JET[4], { thick: 0.14 });
  links(K, [-hw + 0.34, 0.15, hl - 1.76], [-0.24, 0.13, hl - 1.62], 0.15, JET[4], { thick: 0.14 });
  K.turn([-0.1, 0.1, hl - 1.56], 'y', [[0.1, 0], [0.13, 0, JET[5]], [0.13, 0.07, SILVER[2]], [0.1, 0.07, SILVER[3]], [0.1, 0, JET[1]]], { sides: 10, from: 0.08, to: 0.86, stuff: IRON, smooth: false });
  if (seed % 3 === 1) K.in([0, 0, -hl + 0.84], 0, () => G.in([0, 0, -hl + 0.84], 0, () => hound(K, G)));
  return pieces(K, G);
}

/** An arched run through a wall with a grille half up, dark behind it and eyes in the dark. Back to -z. */
export function buildRun(seed = 1) {
  const [K, G] = trio(seed + 1040);
  const arc = (r, n = 9) => [[r, 0], [r, 0.44], [r, 0.88], ...steps(n, (t) => [Math.cos(t * Math.PI) * r, 1.3 + Math.sin(t * Math.PI) * r]), [-r, 0.88], [-r, 0.44], [-r, 0]];
  const [A, B, C] = [arc(0.9), arc(1.27), arc(0.82)];
  const deep = 0.34;
  for (let k = 0; k < A.length - 1; k++) {
    // A course of big stones, each a little out of true, the key standing proud with the house's sign.
    const key = k === 7;
    const z = deep + (key ? 0.07 : h1(k, seed, 1) * 0.03);
    const tone = shade(ASH[key ? 4 : 2 + Math.floor(h1(k, seed, 2) * 2)], 0.95 + h1(k, seed, 3) * 0.12);
    const e = 0.012;
    const [a, b, c, d] = [lerp3([...A[k], z], [...A[k + 1], z], e), lerp3([...A[k], z], [...A[k + 1], z], 1 - e), lerp3([...B[k], z], [...B[k + 1], z], 1 - e), lerp3([...B[k], z], [...B[k + 1], z], e)];
    const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 1.1, 0];
    const back = (p) => [p[0], p[1], -0.5];
    K.next();
    K.of(SKIN.STONE);
    K.face([a, b, c, d], Z, tone, { rims: [1, 1, 1, 1] });
    K.face([c, d, back(d), back(c)], k > 2 && k < 12 ? m : [m[0], 0, 0], shade(tone, 1.04), { rims: [1, 1, 0, 1] });
    K.face([a, b, [b[0], b[1], 0], [a[0], a[1], 0]], k > 2 && k < 12 ? [-m[0], -m[1], 0] : [-m[0], 0, 0], shade(tone, 0.72), { rims: [1, 1, 0, 1] });
    K.face([[...A[k], 0], [...A[k + 1], 0], [...C[k + 1], -0.44], [...C[k], -0.44]], [-m[0], k > 2 && k < 12 ? -m[1] : 0, 0.1], 0x17131a, { tones: [1, 1, 0.3, 0.3] });
  }
  K.of();
  K.face(C.map(([x, y]) => [x, y, -0.44]), Z, 0x08070a, { stuff: SKIN.DARK });
  crescent(K, [0, 2.39, deep + 0.075], X, UP, 0.12, SILVER[3], { deep: 0.02, n: 6 });
  // The sill, worn by feet and scored by claws.
  K.box(-0.92, 0, -0.1, 0.92, 0.07, deep + 0.06, ASH[1], { stuff: SKIN.STONE });
  for (let k = 0; k < 3; k++) stroke(K, [[-0.3 + k * 0.09, 0.36], [-0.26 + k * 0.09, 0.16 + k * 0.03]], (t) => 0.02 * (1 - t * 0.7), (x, z) => [x, 0.074, z], UP, ASH[4], { stuff: SKIN.STONE });
  // The grille, half up in its slot.
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.24;
    K.rod([x, 1.05, 0.06], [x, 1.3 + Math.sqrt(0.81 - x * x) + 0.02, 0.06], 0.036, JET[4], { sides: 5, stuff: IRON, ends: '' });
    K.turn([x, 1.07, 0.06], [0, -1, 0], [[0.036, 0], [0.055, 0.04, SILVER[2]], [0, 0.17, SILVER[3]]], { sides: 4, stuff: IRON, smooth: false });
  }
  for (const y of [1.2, 1.62]) K.box(-0.88 + (y > 1.5 ? 0.05 : 0), y, 0.025, 0.88 - (y > 1.5 ? 0.05 : 0), y + 0.085, 0.095, JET[3], { stuff: IRON, skip: 'bd' });
  const ex = (h1(seed, 3) - 0.5) * 0.7;
  if (seed % 2) for (const s of [-1, 1]) G.of(SKIN.BARE).face([[ex + s * 0.05, 0.63, -0.3], [ex + s * 0.09, 0.7, -0.3], [ex + s * 0.16, 0.71, -0.3], [ex + s * 0.13, 0.63, -0.3]], Z, RED, {});
  // Straw drawn in under it, and a bone dropped there.
  stalks(K, 12, seed, (k) => [(h1(k, seed, 5) - 0.5) * 1.4, 0.085, h1(k, seed, 6) * 0.34 - 0.06], () => 0.34);
  shank(K, [-0.62, 0.1, 0.2], [-0.4, 0.11, 0.34], 0.028, BONE[3], 4);
  return pieces(K, G);
}

/* ------------------------------------------------------------ the black horses ------------------------------------------------------------ */

/** Head, ears, eyes and bridle; the poll is at `o`, the muzzle comes to 0.44 under it and 0.56 before it. `star` a white blaze. */
function horsesHead(K, G, o, { star = false, straps = VELVET[4], fittings = SILVER[4] } = {}) {
  K.in(o, 0, () => {
    const S = [[[0, 0, 0], 0.07, 0.07], [[0, -0.05, 0.09], 0.145, 0.108], [[0, -0.16, 0.22], 0.15, 0.108], [[0, -0.27, 0.34], 0.112, 0.082], [[0, -0.37, 0.45], 0.088, 0.07], [[0, -0.43, 0.52], 0.08, 0.075], [[0, -0.465, 0.56], 0.048, 0.05]];
    const at = flesh(K, S, (t, q) => (t > 0.8 ? FUR[3] : mix(FUR[1], FUR[3], clamp(Math.cos(q) * 0.7))), { sides: 8, capA: FUR[1], capB: FUR[2] });
    for (const s of [-1, 1]) {
      K.turn([s * 0.06, 0.02, 0], [s * 0.25, 1, -0.12], [[0.034, 0], [0.05, 0.07, FUR[2]], [0, 0.2, FUR[3]]], { sides: 4, stuff: HAIR });
      K.of(SKIN.DARK).face([[s * 0.062, -0.4, 0.545], [s * 0.074, -0.43, 0.53], [s * 0.06, -0.45, 0.555]], [s, 0, 0.6], JET[0]);
      // Brow over a red eye, a blinker of leather beside it.
      K.of(HAIR).face([[s * 0.06, -0.02, 0.24], [s * 0.115, -0.055, 0.2], [s * 0.12, -0.09, 0.27], [s * 0.08, -0.07, 0.31]], [s, 1, 0.4], FUR[3]);
      K.of(LEATHER);
      for (const e of [1, -1]) K.face([[s * 0.112, -0.03, 0.13], [s * 0.17, -0.05, 0.2], [s * 0.166, -0.16, 0.23], [s * 0.11, -0.18, 0.17]], [s * e, 0, -e * 0.4], VELVET[e > 0 ? 2 : 0], { rims: [1, 1, 1, 1] });
      K.of();
      K.turn([s * 0.075, -0.37, 0.44], [s, 0, 0], [[0.035, 0], [0.05, 0, fittings], [0.05, 0.016, fittings], [0.035, 0.016, fittings]], { sides: 7, stuff: BRASS, smooth: false });
    }
    K.of();
    G.in(o, 0, () => { for (const s of [-1, 1]) G.orb([s * 0.098, -0.105, 0.255], [0.028, 0.03, 0.036], RED, { rows: 3, sides: 6, stuff: SKIN.BARE }); });
    // The bridle: over the brow, over the nose, and down each cheek between them.
    const band = (k, w, c, out = 0.008) => {
      const f = unit(sub(S[k + 1][0], S[k - 1][0]));
      shell(K, 8, 1, (i, j) => { const p = at(i, k); const m = S[k][0]; return go(go(m, sub(p, m), 1 + out / 0.1), f, (j - 0.5) * w); }, () => c, { stuff: LEATHER, wrap: true, side: -1, smooth: 0.8 });
    };
    band(1, 0.045, straps);
    band(4, 0.045, straps, 0.01);
    for (const i of [2, 6]) { const [p, q] = [at(i, 1), at(i, 4)]; const s = Math.sign(p[0]); K.bar(go(p, X, s * 0.008), go(q, X, s * 0.008), 0.032, 0.012, straps, { up: X, stuff: LEATHER, skip: s > 0 ? 'nfa' : 'nfc' }); K.turn(go(p, X, s * 0.01), [s, 0, 0], [[0.032, 0], [0, 0.02, fittings]], { sides: 6, stuff: BRASS }); }
    if (star) inlay(K, [[-0.028, 0.16], [0, 0.1], [0.028, 0.16], [0.016, 0.36], [0, 0.42], [-0.016, 0.36]], (x, t) => { const k = 1 + (t - 0.09) / 0.115; const a = at(0, Math.floor(k)); const b = at(0, Math.min(6, Math.floor(k) + 1)); return go(go(lerp3(a, b, k - Math.floor(k)), X, x), [0, 0.7, 0.7], 0.008); }, [0, 0.7, 0.7], SILVER[4], { stuff: HAIR });
  });
}
/** A mane along `pts`, fallen to the +x side of the neck in `n` locks, `l` long. */
function mane(K, pts, n, l, seed) {
  limb(K, pts, (t, q) => (0.05 + Math.sin(Math.min(1, t * 1.2) * Math.PI) * 0.03) * (1 + Math.sin(t * 37) * 0.14), (t, q, m, k) => FUR[k % 2 ? 1 : 0], { sides: 5, stuff: HAIR, smooth: 0.5 });
  for (let k = 0; k < n; k++) {
    const t = ((k + 0.5) / n) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(t));
    const p = lerp3(pts[i], pts[i + 1], t - i);
    const f = unit(sub(pts[i + 1], pts[i]));
    const d = l * (0.7 + h1(k, seed, 21) * 0.5);
    const w = 0.075;
    const out = 0.15 + (1 - k / n) * 0.07;
    const [a, b] = [go(go(p, f, -w), X, 0.02), go(go(p, f, w), X, 0.02)];
    const m = [p[0] + out, p[1] - d * 0.45, p[2] - 0.02];
    K.next();
    K.of(HAIR, [0, -1, 0]);
    K.face([a, b, go(m, f, w * 0.8), go(m, f, -w * 0.9)], [1, 0.4, 0], FUR[k % 3 ? 2 : 3]);
    K.face([go(m, f, w * 0.8), go(m, f, -w * 0.9), [p[0] + out + 0.02, p[1] - d, p[2] - 0.05 + h1(k, seed, 22) * 0.06]], [1, 0, 0], FUR[k % 3 ? 1 : 2]);
  }
  K.of();
}

/** One of the black pair that drew his coach, in its harness and its plume; it stands as it was left. Faces +z. */
export function buildHorse(seed = 1) {
  const [K, G] = trio(seed + 1060);
  // The barrel of it from rump to chest: [z, back, belly, half width].
  const S = [[-1.13, 1.62, 1.38, 0.1], [-1.03, 1.76, 1.16, 0.26], [-0.78, 1.83, 1.04, 0.36], [-0.48, 1.76, 1.05, 0.35], [-0.12, 1.69, 1.0, 0.35], [0.22, 1.7, 0.98, 0.34], [0.5, 1.78, 0.98, 0.325], [0.76, 1.72, 1.06, 0.3], [0.94, 1.56, 1.18, 0.2], [0.99, 1.44, 1.3, 0.08]];
  const cut = (z) => { let k = 0; while (k < S.length - 2 && S[k + 1][0] < z) k++; const t = (z - S[k][0]) / (S[k + 1][0] - S[k][0]); return S[k].map((v, i) => v + (S[k + 1][i] - v) * t); };
  const around = ([z, top, foot, hw], q, e = 0) => { const [c, s] = [Math.cos(q), Math.sin(q)]; return [c * (hw + e) * (1 - Math.max(0, s) * 0.12), (top + foot) / 2 + s * ((top - foot) / 2 + e), z]; };
  const n = 12;
  const coat = (p) => mix(FUR[1], FUR[3], clamp((p[1] - 1.05) / 0.8));
  shell(K, n, S.length - 1, (i, j) => around(S[j], (i / n) * TAU), null, { stuff: HAIR, wrap: true, side: -1, smooth: 0.95, paint: (i, j, p) => coat(p) });
  const N = [[[0, 1.4, 0.62], 0.36, 0.23], [[0, 1.72, 0.82], 0.27, 0.16], [[0, 2.03, 1.0], 0.2, 0.125], [[0, 2.3, 1.08], 0.15, 0.1], [[0, 2.42, 1.12], 0.09, 0.08]];
  flesh(K, N, (t, q) => mix(FUR[1], FUR[3], clamp(0.35 - Math.cos(q) * 0.4 + t * 0.2)), { sides: 9 });
  horsesHead(K, G, [0, 2.44, 1.1], { star: seed % 2 === 0 });
  mane(K, [[0, 2.5, 1.1], [0, 2.42, 0.95], [0, 2.2, 0.8], [0, 1.96, 0.62], [0, 1.8, 0.45]], 8, 0.34, seed);
  // A forelock between its ears.
  K.of(HAIR).face([[-0.05, 2.48, 1.13], [0.05, 2.48, 1.13], [0.02, 2.33, 1.37]], [0, 1, 0.8], FUR[1]);
  K.of();
  for (const s of [-1, 1]) {
    const leg = (P, o) => limb(K, P.map((p) => p[0]), (t) => P[Math.round(t * (P.length - 1))][1], (t, q, m) => mix(FUR[0], FUR[2], clamp(m[1] * 0.6 + 0.4)), { sides: 7, stuff: HAIR, smooth: 0.9, ...o });
    leg([[[s * 0.19, 1.3, 0.6], 0.17], [[s * 0.21, 1.02, 0.62], 0.12], [[s * 0.2, 0.7, 0.66], 0.078], [[s * 0.2, 0.62, 0.66], 0.07], [[s * 0.2, 0.3, 0.64], 0.048], [[s * 0.2, 0.2, 0.64], 0.06], [[s * 0.2, 0.09, 0.68], 0.066]]);
    leg([[[s * 0.17, 1.44, -0.76], 0.26], [[s * 0.21, 1.08, -0.66], 0.19], [[s * 0.23, 0.82, -0.76], 0.11], [[s * 0.23, 0.64, -0.88], 0.082], [[s * 0.23, 0.32, -0.83], 0.052], [[s * 0.23, 0.21, -0.82], 0.064], [[s * 0.23, 0.09, -0.77], 0.068]]);
    // Shod in silver, long hair over the hoof.
    for (const [x, z] of [[s * 0.2, 0.69], [s * 0.23, -0.76]]) {
      K.turn([x, 0, z], 'y', [[0.115, 0], [0.115, 0.03, SILVER[3], BRASS], [0.078, 0.125, SILVER[1], SKIN.BONE]], { sides: 8, stuff: BRASS });
      K.turn([x, 0.08, z - 0.02], 'y', [[0.1, 0], [0.06, 0.13, FUR[1]]], { sides: 7, stuff: HAIR });
    }
  }
  limb(K, [[0, 1.7, -1.06], [0, 1.66, -1.22], [0, 1.4, -1.35], [0.02, 1.02, -1.36], [0.04, 0.68, -1.3], [0.05, 0.42, -1.2]], (t, q) => [0.05, 0.075, 0.11, 0.125, 0.09, 0.006][Math.round(t * 5)] * (1 + Math.cos(q * 3) * 0.12), (t, q, m, k, j) => FUR[j % 2 ? 1 : 2], { sides: 6, stuff: HAIR, smooth: 0.5 });
  // Harness: a padded collar with silver hames, the pad and girth, a strap down its back, the traces.
  const c = [0, 1.52, 0.73];
  const [u, v] = [X, unit([0, 0.75, -0.42])];
  const loop = (r, e = 0) => steps(12, (t) => { const q = t * TAU; return go(go(go(c, u, Math.sin(q) * (0.24 + r)), v, Math.cos(q) * (0.4 + r)), cross(u, v), e); });
  K.line(loop(0.02), 0.062, VELVET[3], { sides: 6, stuff: CLOTH, ends: false });
  for (const s of [-1, 1]) K.line(steps(5, (t) => { const q = s * (0.24 + t * 2.4); return go(go(go(c, u, Math.sin(q) * 0.31), v, Math.cos(q) * 0.48), cross(u, v), 0.03); }), 0.022, SILVER[4], { sides: 4, stuff: BRASS });
  for (const [z, w, tone] of [[0.36, 0.1, SILVER[3]], [-0.34, 0.09, SILVER[3]]]) shell(K, n, 1, (i, j) => around(cut(z + (j - 0.5) * w), (i / n) * TAU, 0.014), () => tone, { stuff: BRASS, wrap: true, side: -1, smooth: 0.9 });
  shell(K, 4, 2, (i, j) => around(cut(0.2 + j * 0.15), Math.PI * (0.76 - i * 0.13), 0.035), (i) => (i % 3 ? VELVET[3] : VELVET[4]), { stuff: CLOTH, smooth: 0.8, side: 1 });
  shell(K, 1, 9, (i, j) => { const p = around(cut(0.36 - j * 0.155), Math.PI / 2, 0.016); return [(i - 0.5) * 0.085, p[1], p[2]]; }, () => VELVET[3], { stuff: LEATHER, side: -1, smooth: 0.8 });
  for (const s of [-1, 1]) {
    const q = s > 0 ? -0.1 : Math.PI + 0.1;
    K.line([[s * 0.27, 1.42, 0.8], ...[0.4, 0, -0.4, -0.8].map((z) => around(cut(z), q, 0.02)), [s * 0.2, 1.4, -1.07]], 0.02, VELVET[2], { sides: 3, stuff: LEATHER, ends: false });
    K.line([[s * 0.08, 2.07, 1.54], [s * 0.16, 1.86, 1.12], [s * 0.2, 1.78, 0.62], [s * 0.1, 1.79, 0.36]], 0.011, VELVET[2], { sides: 3, stuff: LEATHER, ends: false });
    K.turn([s * 0.1, 1.77, 0.32], 'y', [[0.02, 0], [0.012, 0.05, SILVER[4]], [0.035, 0.08, SILVER[4]], [0, 0.11, SILVER[4]]], { sides: 5, stuff: BRASS });
  }
  // The plume between its ears.
  K.turn([0, 2.47, 1.14], 'y', [[0.05, 0], [0.024, 0.05, SILVER[4]], [0.036, 0.14, SILVER[4]], [0, 0.15, SILVER[3]]], { sides: 6, stuff: BRASS });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const o = 0.03 + (k / 9) * 0.15;
    const top = 3.12 - (k / 9) * 0.22;
    const f = [Math.cos(a), 0, Math.sin(a)];
    const w = [-f[2] * 0.065, 0, f[0] * 0.065];
    const [p, m, e] = [[0, 2.58, 1.13], go([0, top - 0.12, 1.1], f, o), go([0, top - (k > 3 ? 0.16 : 0.02), 1.02], f, o + 0.09)];
    K.next();
    K.of(HAIR);
    for (const y of [1, -1]) { K.face([p, go(m, w, 1), go(m, f, 0.02), go(m, w, -1)], [f[0] * y, 0.1, f[2] * y], VELVET[y > 0 ? 3 + (k & 1) : 2]); K.face([go(m, w, 1), e, go(m, w, -1)], go([0, 0, 0], [f[0] * 0.6, 1, f[2] * 0.6], y), VELVET[y > 0 ? 4 + (k & 1) : 2]); }
  }
  K.of();
  return pieces(K, G);
}

/** The head and neck of one of them, over its half door at 1.34 m. Faces +z. */
export function buildHorseHead(seed = 1) {
  const [K, G] = trio(seed + 1080);
  const N = [[[0, 0.98, -0.3], 0.3, 0.22], [[0, 1.3, -0.08], 0.29, 0.19], [[0, 1.62, 0.13], 0.24, 0.145], [[0, 1.9, 0.31], 0.17, 0.11], [[0, 2.08, 0.4], 0.09, 0.08]];
  flesh(K, N, (t, q) => mix(FUR[1], FUR[3], clamp(0.35 - Math.cos(q) * 0.4 + t * 0.2)), { sides: 10 });
  horsesHead(K, G, [0, 2.12, 0.38], { star: seed % 2 === 1 });
  mane(K, [[0, 2.18, 0.4], [0, 2.12, 0.24], [0, 1.9, 0.08], [0, 1.66, -0.1], [0, 1.4, -0.28], [0, 1.14, -0.42]], 9, 0.36, seed);
  K.of(HAIR).face([[-0.05, 2.17, 0.41], [0.05, 2.17, 0.41], [0.02, 2.02, 0.65]], [0, 1, 0.8], FUR[1]);
  K.of();
  // Its halter rope, hitched to something behind the door.
  K.line([[0.06, 1.72, 0.84], [0.12, 1.5, 0.62], [0.2, 1.36, 0.3], [0.22, 1.1, 0.02]], 0.017, WAX[0], { sides: 4, stuff: SKIN.ROPE, ends: false });
  return pieces(K, G);
}

/** Two stalls side by side, 3.4 m of them: half doors, and over one of them a horse looks out (drawn apart). Back to -z. */
export function buildStalls(seed = 1) {
  const [K, G] = trio(seed + 1100);
  K.of(WOOD).face([[-1.6, 0, -0.26], [1.6, 0, -0.26], [1.6, 2.92, -0.26], [-1.6, 2.92, -0.26]], Z, 0x120d0f);
  K.of();
  for (const x of [-1.68, 0, 1.68]) {
    // A post, planked back into the dark, a silver ball on its bracket.
    K.box(x - 0.12, 0, 0.4, x + 0.12, 2.9, 0.62, OAK[4], { stuff: WOOD, skip: 'nfa' });
    for (const s of [-1, 1]) if (Math.abs(x + s) < 1.7 || Math.abs(x) < 1) K.of(WOOD, 'y').face([[x + s * 0.09, 0, 0.4], [x + s * 0.09, 0, -0.26], [x + s * 0.09, 2.9, -0.26], [x + s * 0.09, 2.9, 0.4]], [s, 0, 0], OAK[2], { tones: [1, 0.4, 0.4, 1] });
    K.of();
    if (x) K.of(WOOD, 'y').face([[x * 1.0714, 0, 0.62], [x * 1.0714, 0, -0.4], [x * 1.0714, 2.9, -0.4], [x * 1.0714, 2.9, 0.62]], [x, 0, 0], OAK[2]);
    K.of();
    K.box(x - 0.15, 0, 0.37, x + 0.15, 0.16, 0.66, JET[4], { stuff: IRON, skip: 'na' });
    K.turn([x, 1.62, 0.6], Z, [[0.09, 0], [0.09, 0.03, SILVER[2]], [0.035, 0.045, SILVER[3]], [0.09, 0.1, SILVER[4]], [0.085, 0.16, SILVER[4]], [0, 0.2, SILVER[5]]], { sides: 7, stuff: BRASS });
  }
  for (const x of [-0.84, 0.84]) {
    const z = 0.46;
    const s = (x > 0) === (seed % 2 > 0) ? 1 : -1;
    K.boards([x + 0.71, 0.1, z + 0.02], [0, 1.2, 0], [-1.42, 0, 0], 7, 0.05, (k) => shade(OAK[2 + (h1(k, seed + (x > 0 ? 3 : 0), 1) > 0.5 ? 1 : 0)], 0.95 + h1(k, seed, 2) * 0.12), { gap: 0.012, both: false, skip: 'nfbd' });
    for (const [y, h] of [[0.12, 0.14], [1.2, 0.14]]) K.box(x - 0.72, y, z - 0.05, x + 0.72, y + h, z + 0.08, OAK[4], { stuff: WOOD, skip: y > 1 ? 'nbd' : 'nabd' });
    K.bar([x - s * 0.62, 0.3, z + 0.045], [x + s * 0.62, 1.16, z + 0.045], 0.13, 0.05, OAK[4], { up: Z, stuff: WOOD, skip: 'nfa' });
    // Strap hinges and a bolt.
    for (const y of [0.42, 1.08]) sawn(K, [[0, -0.05], [0.34, -0.035], [0.44, -0.06], [0.52, 0], [0.44, 0.06], [0.34, 0.035], [0, 0.05]], (a, b, d) => [x - s * (0.71 - a), y + b, z + 0.075 + d], 0, 0.016, JET[4], { stuff: IRON, back: false });
    K.box(x + s * 0.44, 1.22, z + 0.08, x + s * 0.78, 1.27, z + 0.12, SILVER[2], { stuff: IRON, skip: 'a' });
    // Straw deep behind it, some of it coming over and under.
    shell(K, 5, 2, (i, j) => [x - 0.68 + i * 0.272, (j === 0 ? 0.5 : 0.36) + h1(i + j * 7, seed + (x > 0 ? 9 : 0), 4) * 0.22, -0.25 + j * 0.34], () => GILT[3], { stuff: STRAW, smooth: 0.3 });
    stalks(K, 8, seed + (x > 0 ? 5 : 0), (k) => [x + (h1(k, seed, 6) - 0.5) * 1.2, k < 5 ? 0.02 : 0.62, k < 5 ? 0.6 + h1(k, seed, 7) * 0.3 : -0.1], () => 0.3, 0.03);
  }
  // The beam over them, the house's sign on it in silver.
  K.box(-1.8, 2.9, -0.4, 1.8, 3.2, 0.72, OAK[3], { stuff: WOOD, skip: 'a' });
  K.box(-1.82, 3.14, -0.4, 1.82, 3.22, 0.78, OAK[4], { stuff: WOOD, skip: 'a' });
  for (const x of [-1.2, 0, 1.2]) crescent(K, [x, 3.03, 0.72], X, UP, 0.11, SILVER[4], { deep: 0.025, n: 6 });
  for (const s of [-1, 1]) K.bar([s * 1.5, 2.9, 0.52], [s * 1.62, 2.5, 0.52], 0.1, 0.12, OAK[3], { up: Z, stuff: WOOD, skip: 'nf' });
  return pieces(K, G);
}

/** Hay, bound and stacked, some of it pulled about. */
export function buildHay(seed = 1) {
  const [K, G] = trio(seed + 1120);
  const put = (x, y, z, t, k) => K.in([x, y, z], -t, () => bale(K, { l: 1.24, h: 0.56, d: 0.76, seed: seed * 7 + k, n: 3 }));
  put(-0.62, 0, 0.1, 0.12, 1);
  put(0.66, 0, -0.2, -0.2, 2);
  put(0.02, 0.555, 0, 0.4 + (seed % 2) * 1.2, 3);
  // What has come loose lies round the foot of it.
  shell(K, 14, 2, (i, j) => { const a = (i / 14) * TAU; const q = [1, 0.8, 0.5][j] * (0.9 + h1(i % 14, seed, j + 1) * 0.2); return [Math.cos(a) * 1.36 * q, j * 0.07 * (0.6 + h1(i % 14, seed, j + 5) * 0.8), Math.sin(a) * 1.02 * q]; }, null, { stuff: STRAW, wrap: true, smooth: 0.3, paint: (i, j) => mix(GILT[2], GILT[4], h1(i + j * 14, seed, 9) * 0.7) });
  stalks(K, seed % 2 ? 30 : 60, seed, (k) => { const a = h1(k, seed, 11) * TAU; const q = 0.8 + h1(k, seed, 12) * 0.24; return [Math.cos(a) * 1.3 * q, 0.1 * (1.3 - q) + 0.06, Math.sin(a) * 0.98 * q]; }, () => 0.34, 0.04);
  return pieces(K, G);
}

/** Saddles on their rail, bridles hung under: oxblood leather, silver. Along x, back to -z. */
export function buildTack(seed = 1) {
  const [K, G] = trio(seed + 1140);
  for (const x of [-1.15, 1.15]) {
    for (const s of [-1, 1]) K.bar([x, 0, s * 0.34], [x, 1.02, s * 0.03], 0.09, 0.09, OAK[2 + (s > 0 ? 1 : 0)], { up: X, stuff: WOOD, skip: 'n' });
    K.bar([x, 0.36, -0.22], [x, 0.36, 0.22], 0.05, 0.08, OAK[2], { stuff: WOOD, skip: 'nf' });
  }
  K.rod([-1.28, 1, 0], [1.28, 1, 0], 0.085, OAK[3], { sides: 7, stuff: WOOD });
  K.box(-1.1, 0.32, -0.04, 1.1, 0.4, 0.04, OAK[2], { stuff: WOOD, skip: 'bd' });
  [-0.62, 0.62].forEach((x, m) => K.in([x, 1.09, 0], (seed + m) % 2 ? Math.PI / 2 : -Math.PI / 2, () => {
    const c = m ? VELVET[2] : mix(VELVET[2], OAK[2], 0.4);
    // The cloth, silver at its edge; the flaps; the seat, dipped between pommel and cantle.
    const D = [-0.4, -0.3, -0.1, 0.1, 0.3, 0.4];
    shell(K, 5, 2, (i, j) => [D[i], 0.02 - Math.max(0, Math.abs(D[i]) - 0.08) * 1.5, (j - 1) * (0.36 - Math.abs(D[i]) * 0.1)], (i) => (i % 4 ? VELVET[4] : SILVER[3]), { stuff: CLOTH, smooth: 0.5 });
    const seat = [[-0.31, 0.06, 0.11], [-0.27, 0.24, 0.1], [-0.2, 0.23, 0.12], [-0.06, 0.13, 0.15], [0.12, 0.13, 0.19], [0.24, 0.25, 0.19], [0.3, 0.27, 0.17], [0.34, 0.06, 0.15]];
    const U = [-1, -0.72, 0, 0.72, 1];
    shell(K, 4, 7, (i, j) => { const [z, h, w] = seat[j]; const foot = 0.04 - Math.max(0, w - 0.08) * 1.5; return [U[i] * w, foot + (h - foot) * Math.sqrt(1 - U[i] ** 2 * 0.98), z - (j > 4 ? U[i] ** 2 * 0.08 : 0)]; }, (i, j) => (j === 1 || j === 5 ? SILVER[4] : shade(c, j > 5 || j < 1 ? 0.9 : 1.12)), { stuff: LEATHER, smooth: 0.8 });
    for (const s of [-1, 1]) {
      const F = [[0.15, -0.02, 0.2], [0.25, -0.2, 0.23], [0.31, -0.36, 0.2], [0.34, -0.5, 0.1]];
      shell(K, 2, 3, (i, j) => [s * (F[j][0] + 0.03), F[j][1] + 0.02, (i - 1) * F[j][2] + 0.02], () => c, { stuff: LEATHER, side: -s, smooth: 0.8 });
      const h = s * 0.37;
      K.bar([s * 0.27, -0.14, 0.05], [h, -0.52, 0.05], 0.04, 0.016, shade(c, 0.7), { up: [s, 0.4, 0], stuff: LEATHER, skip: s > 0 ? 'nfa' : 'nfa' });
      K.line([[h, -0.68, -0.03], [h, -0.58, 0], [h, -0.52, 0.05], [h, -0.58, 0.1], [h, -0.68, 0.13], [h, -0.68, -0.03]], 0.014, SILVER[4], { sides: 3, stuff: BRASS, ends: false });
    }
  }));
  // Two bridles on pegs under the rail.
  for (const [k, x] of [[0, -0.02], [1, 0.16]]) {
    K.bar([x, 0.93, 0.02], [x, 0.95, 0.12], 0.03, 0.03, SILVER[2], { stuff: IRON, skip: 'n' });
    K.line(steps(8, (t) => [x + Math.sin(t * TAU) * 0.085, 0.72 + Math.cos(t * TAU) * (0.22 + k * 0.03), 0.09 + k * 0.01]), 0.014, VELVET[k ? 3 : 2], { sides: 3, stuff: LEATHER, ends: false });
    K.bar([x - 0.08, 0.66 - k * 0.03, 0.1 + k * 0.01], [x + 0.08, 0.66 - k * 0.03, 0.1 + k * 0.01], 0.03, 0.014, VELVET[4], { up: Z, stuff: LEATHER, skip: 'nfa' });
    for (const s of [-1, 1]) K.turn([x + s * 0.07, 0.56 - k * 0.03, 0.1], Z, [[0.022, 0], [0.036, 0.01, SILVER[4]], [0, 0.012, SILVER[1]]], { sides: 6, stuff: BRASS });
    K.line(steps(5, (t) => [x + Math.sin(t * Math.PI) * 0.03 + (t - 0.5) * 0.14, 0.55 - Math.sin(t * Math.PI) * 0.36, 0.1]), 0.011, VELVET[2], { sides: 3, stuff: LEATHER, ends: false });
  }
  return pieces(K, G);
}

/** A trough down the middle of the stables, two metres by five, a rack of hay over it and a saddle thrown on that. Along z. */
export function buildManger(seed = 1) {
  const [K, G] = trio(seed + 1160);
  const tone = (k) => shade(OAK[2 + (h1(k, seed, 1) > 0.5 ? 1 : 0)], 0.94 + h1(k, seed, 2) * 0.14);
  for (const s of [-1, 1]) {
    K.boards([s * 1, 0.2, s * 2.4], [0, 0, -s * 4.8], [0, 0.6, 0], 3, 0.09, tone, { gap: 0.014, both: false, skip: 'nf' });
    K.boards([s * -1, 0.2, s * 2.4], [s * 2, 0, 0], [0, 0.6, 0], 3, 0.09, (k) => tone(k + 5), { gap: 0.014, both: false, skip: 'nf' });
    // The lip of it, gnawed; what can be seen of its inside.
    K.box(s * 0.86, 0.8, -2.42, s * 1.02, 0.87, 2.42, OAK[4], { stuff: WOOD, skip: 'n' });
    K.box(-0.86, 0.8, s * 2.26, 0.86, 0.87, s * 2.42, OAK[4], { stuff: WOOD, skip: 'nbd' });
    K.of(WOOD, 'z').face([[s * 0.87, 0.4, -2.3], [s * 0.87, 0.4, 2.3], [s * 0.87, 0.8, 2.3], [s * 0.87, 0.8, -2.3]], [-s, 0, 0], OAK[1]);
    K.of(WOOD, 'x').face([[-0.87, 0.4, s * 2.27], [0.87, 0.4, s * 2.27], [0.87, 0.8, s * 2.27], [-0.87, 0.8, s * 2.27]], [0, 0, -s], OAK[1]);
    K.of();
    for (const z of [-1.5, 0, 1.5]) K.box(s * 1, 0.16, z - 0.07, s * 1.025, 0.82, z + 0.07, JET[4], { stuff: IRON, skip: s > 0 ? 'nfd' : 'nfb' });
  }
  strewn(K, -0.88, -2.28, 0.88, 2.28, 0.5, 0.2, 5, 14, seed);
  stalks(K, 26, seed, (k) => [(h1(k, seed, 5) - 0.5) * 1.6, 0.66, (h1(k, seed, 6) - 0.5) * 4.3], () => 0.34, 0.06);
  for (const z of [-2, 0, 2]) {
    K.box(-0.94, 0, z - 0.13, 0.94, 0.2, z + 0.13, OAK[1], { stuff: WOOD, skip: 'n' });
    K.box(-0.09, 0.5, z - 0.09, 0.09, 2.3, z + 0.09, OAK[3], { stuff: WOOD, skip: 'n' });
    for (const s of [-1, 1]) K.bar([s * 0.06, 1.7, z], [s * 0.66, 2.16, z], 0.09, 0.09, OAK[2], { stuff: WOOD, skip: 'n' });
  }
  // The rack: a ridge, a rail to either hand, slats between, hay pressed in behind them and bulging over the top.
  K.box(-0.12, 2.3, -2.42, 0.12, 2.44, 2.42, OAK[4], { stuff: WOOD });
  for (const s of [-1, 1]) {
    K.box(s * 0.63, 2.12, -2.42, s * 0.77, 2.26, 2.42, OAK[4], { stuff: WOOD });
    K.bar([s * 0.14, 1.08, -2.38], [s * 0.14, 1.08, 2.38], 0.08, 0.08, OAK[3], { stuff: WOOD });
    for (let z = -2.2, k = 0; z <= 2.21; z += 0.4, k++) K.rod([s * 0.13, 1.08, z], [s * (0.7 + (h1(k, seed, 7) - 0.5) * 0.03), 2.16, z], 0.034, OAK[4], { sides: 5, stuff: WOOD, ends: '' });
    shell(K, 13, 5, (i, j) => { const z = -2.3 + (i / 13) * 4.6; const q = i % 13 ? h1(i + j * 20, seed + s, 8) : 0.2; const [x, y] = [[0.1, 1.14], [0.3, 1.5], [0.5, 1.9], [0.6, 2.24], [0.36, 2.44], [0, 2.46]][j]; return [s * (x + (j < 5 ? (q - 0.5) * 0.1 : 0)), y + (j > 4 ? 0.04 + (h1(i, seed, 8) - 0.2) * 0.14 : j > 2 ? (q - 0.3) * 0.2 : 0), z]; }, null, { stuff: STRAW, side: s, smooth: 0.4, paint: (i, j) => mix(GILT[2], GILT[4], 0.15 + h1(i + j * 20, seed + s, 9) * 0.7) });
    for (let k = 0; k < 30; k++) { const t = h1(k, seed + s, 10); const z = (h1(k, seed + s, 11) - 0.5) * 4.5; const p = [s * (0.14 + t * 0.52), 1.16 + t * 1.05, z]; K.bar(p, [p[0] + s * (0.08 + h1(k, seed, 12) * 0.12), p[1] - 0.1 - h1(k, seed, 13) * 0.14, z + (h1(k, seed, 14) - 0.5) * 0.24], 0.026, 0.016, GOLD[k & 3], { to: [0.5, 0.8], stuff: STRAW, skip: 'nfa', up: [s, 0.4, 0] }); }
  }
  for (const s of [-1, 1]) inlay(K, [[-0.1, 1.14], [0.1, 1.14], [0.3, 1.5], [0.5, 1.9], [0.62, 2.24], [0.36, 2.44], [0, 2.47], [-0.36, 2.44], [-0.62, 2.24], [-0.5, 1.9], [-0.3, 1.5]], (x, y) => [x, y, s * 2.29], [0, 0, s], GILT[3], { stuff: STRAW });
  K.in([0, 2.6, 0.9], { yaw: 0.1 + seed * 0.08, size: 1.06 }, () => saddle(K, 0.82, { hide: VELVET[2], pad: VELVET[3], trim: SILVER[3], irons: SILVER[4] }));
  return pieces(K, G);
}

/* ------------------------------------------------------------ the coach ------------------------------------------------------------ */

/** A wheel of the coach, `r` high, out on its `s` side: a tyre of silver, oxblood spokes let into a turned hub. */
function wheelOf(K, s, z, r, n) {
  const [x, w] = [s * 0.92, 0.05];
  K.turn([x, r, z], X, [[r * 0.87, -w], [r - 0.02, -w, VELVET[2], WOOD], [r, -w, SILVER[2]], [r, w, SILVER[3]], [r - 0.02, w, SILVER[2]], [r * 0.87, w, VELVET[2], WOOD], [r * 0.87, -w, VELVET[1], WOOD]], { sides: n * 2, stuff: IRON, smooth: false });
  for (let k = 0; k < n; k++) {
    const q = ((k + 0.3) / n) * TAU;
    const at = (l) => [x, r + Math.sin(q) * l, z + Math.cos(q) * l];
    K.bar(at(0.08), at(r * 0.88), 0.06, 0.055, VELVET[3], { to: [0.7, 0.8], up: X, stuff: WOOD, skip: 'nf' });
  }
  const hub = [[0.07, -0.12], [0.12, -0.06, VELVET[2], WOOD], [0.13, 0.05, VELVET[2], WOOD], [0.09, 0.1, SILVER[3]], [0.095, 0.15, SILVER[4]], [0, 0.18, SILVER[4]]];
  K.turn([x, r, z], [s, 0, 0], hub, { sides: 8, stuff: BRASS });
}

/** His coach: black lacquer and silver, a lamp at each corner, the blinds drawn. Two metres broad and five and a half long; faces +z. */
export function buildCoach(seed = 1) {
  const [K, G] = trio(seed + 1180);
  const cz = -0.12;
  for (const s of [-1, 1]) { wheelOf(K, s, -1.35, 0.82, 12); wheelOf(K, s, 1.45, 0.62, 10); }
  for (const [z, r] of [[-1.35, 0.82], [1.45, 0.62]]) K.rod([-0.86, r, z], [0.86, r, z], 0.06, JET[3], { sides: 6, stuff: IRON, ends: '' });
  // The perch under it, the springs it is slung on.
  K.box(-0.12, 0.6, -1.9, 0.12, 0.74, 1.9, JET[1], { stuff: WOOD });
  for (const z of [-1.35, 1.45]) K.box(-0.62, 0.72, z - 0.09, 0.62, 0.84, z + 0.09, VELVET[2], { stuff: WOOD, skip: 'n' });
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const z = e > 0 ? 1.45 : -1.4;
    K.line([[s * 0.52, 0.8, z - e * 0.16], [s * 0.54, 0.9, z + e * 0.14], [s * 0.55, 1.16, z + e * 0.2], [s * 0.55, 1.34, z + e * 0.02], [s * 0.55, 1.26, z - e * 0.16]], 0.036, SILVER[3], { sides: 4, stuff: BRASS });
    K.bar([s * 0.55, 1.28, z - e * 0.13], [s * 0.56, 0.95, cz + e * 0.98], 0.07, 0.025, OAK[1], { up: UP, stuff: LEATHER, skip: 'nf' });
  }
  // The body, swelling out over the wheels, its corners struck off.
  const swell = (y) => Math.sin(Math.min(1, (y - 0.92) / 1.2) * 1.8);
  const [wide, long] = [(y) => 0.66 + swell(y) * 0.24, (y) => 1.0 + swell(y) * 0.26];
  const C = [[1, -0.1], [1, 0.1], [0.1, 1], [-0.1, 1], [-1, 0.1], [-1, -0.1], [-0.1, -1], [0.1, -1]];
  const ring = (y, w, l) => (i) => { const [a, b] = C[i % 8]; const cut = 0.09; return [Math.abs(a) === 1 ? a * w : Math.sign(a) * (w - cut), y, cz + (Math.abs(b) === 1 ? b * l : Math.sign(b) * (l - cut))]; };
  const Y = [0.92, 1.08, 1.28, 1.5, 1.8, 2.14, 2.36];
  shell(K, 8, 6, (i, j) => ring(Y[j], wide(Y[j]), long(Y[j]))(i), (i, j) => JET[j < 3 ? 1 : 2], { stuff: SKIN.MARBLE, wrap: true, smooth: 0.5 });
  K.face(Array.from({ length: 8 }, (_, i) => ring(0.92, wide(0.92), long(0.92))(i)), [0, -1, 0], JET[1], { stuff: WOOD });
  for (const y of [0.97, 1.5, 2.27]) shell(K, 8, 3, (i, j) => ring(y + (j < 2 ? -0.035 : 0.035), wide(y) + (j % 3 ? 0.03 : 0), long(y) + (j % 3 ? 0.03 : 0))(i), () => SILVER[3], { stuff: BRASS, wrap: true, smooth: 0 });
  // Windows: a frame, a pane with a light behind it, the blind and its curtains.
  const lit = seed % 2 > 0;
  const window = (put, n, c, hw) => {
    const [y0, y1] = [1.62, 2.14];
    const P = (d) => (a, b) => put(a, b, d);
    for (const [a, b] of [[y0, 1.8], [1.8, y1]]) (lit ? G : K).face([[c - hw, a], [c + hw, a], [c + hw, b], [c - hw, b]].map(([p, q]) => put(p, q, 0.012)), n, lit ? 0xd88a3c : 0x5a2030, { stuff: SKIN.BARE });
    for (const s of [-1, 1]) inlay(K, [[c + s * hw, y0], [c + s * hw * 0.62, y0], [c + s * hw * 0.78, y0 + 0.16], [c + s * hw * 0.28, y1 - 0.08], [c + s * hw * 0.2, y1], [c + s * hw, y1]], P(0.03), n, VELVET[3], {});
    inlay(K, [[c - hw, y1], ...steps(6, (t, k) => [c - hw + t * hw * 2, y1 - (k % 2 ? 0.14 : 0.08)]), [c + hw, y1]], P(0.036), n, VELVET[4], {});
    const e = 0.025;
    for (const [a, b] of [[[c - hw - e * 2, y0], [c + hw + e * 2, y0]], [[c - hw - e * 2, y1], [c + hw + e * 2, y1]], [[c - hw - e, y0], [c - hw - e, y1]], [[c + hw + e, y0], [c + hw + e, y1]]]) stroke(K, [a, b], 0.05, P(0.045), n, SILVER[4], { stuff: BRASS });
  };
  for (const s of [-1, 1]) {
    const side = (u, y, d) => [s * (wide(y) + d), y, cz + u];
    for (const u of [-0.72, 0, 0.72]) window(side, [s, 0, 0], u, u ? 0.23 : 0.25);
    window((u, y, d) => [u, y, cz + s * (long(y) + d)], [0, 0, s], 0, 0.42);
    // The door between two lines of silver, its handle, his arms on it, the step folded under.
    for (const u of [-0.38, 0.38]) stroke(K, [[u, 1.0], [u, 1.28], [u, 1.6], [u, 2.24]], 0.04, (a, b) => side(a, b, 0.014), [s, 0, 0], SILVER[3], { stuff: BRASS });
    K.bar(side(0.3, 1.56, 0.02), side(0.3, 1.44, 0.07), 0.035, 0.03, SILVER[5], { stuff: BRASS });
    const [c, v] = [side(0, 1.22, 0.02), unit(sub(side(0, 1.36, 0), side(0, 1.1, 0)))];
    const u = [0, 0, -s];
    thorns(K, c, u, v, 0.17, SILVER[4], { n: 8, w: 0.018, flat: true });
    crescent(K, go(c, [s, 0, 0], 0.006), u, v, 0.115, VELVET[4], { deep: 0, n: 7, stuff: CLOTH });
    K.box(s * 0.62, 0.7, cz - 0.24, s * 0.92, 0.735, cz + 0.24, JET[4], { stuff: IRON });
    for (const z of [-0.2, 0.2]) K.bar([s * 0.8, 0.72, cz + z], [s * 0.68, 1, cz + z], 0.03, 0.04, JET[4], { stuff: IRON, skip: 'nf' });
  }
  // The roof, drawn out over the body like the lid of a coffer, ribbed with silver, an urn at each corner.
  const R = [[2.3, 0.05], [2.36, 0.13], [2.46, 0.13], [2.58, -0.02], [2.7, -0.24], [2.79, -0.5]];
  shell(K, 8, 5, (i, j) => ring(R[j][0], 0.9 + R[j][1], 1.26 + R[j][1])(i), (i, j) => (j === 1 ? SILVER[2] : JET[j > 2 ? 4 : 3]), { stuff: LEATHER, wrap: true, smooth: 0.6 });
  K.face(Array.from({ length: 8 }, (_, i) => ring(2.79, 0.4, 0.76)(i)), UP, JET[4], { stuff: LEATHER });
  const rib = (P, w) => { K.next(); K.of(BRASS); for (let k = 0; k < P.length - 1; k++) K.face([go(P[k], w, 1), go(P[k], w, -1), go(P[k + 1], w, -1), go(P[k + 1], w, 1)], [P[k][0] * 0.5, 1, (P[k][2] - cz) * 0.5], SILVER[3]); K.of(); };
  const top = R.slice(2);
  rib([...top.map(([y, e]) => [0, y + 0.012, cz + 1.26 + e]), ...top.slice().reverse().map(([y, e]) => [0, y + 0.012, cz - 1.26 - e])], [0.035, 0, 0]);
  rib([...top.map(([y, e]) => [0.9 + e, y + 0.012, cz]), ...top.slice().reverse().map(([y, e]) => [-0.9 - e, y + 0.012, cz])], [0, 0, 0.035]);
  for (const s of [-1, 1]) for (const z of [-1.24, 1]) K.turn([s * 0.76, 2.5, z], 'y', [[0.07, 0], [0.03, 0.07, SILVER[3]], [0.085, 0.17, SILVER[4]], [0.06, 0.26, SILVER[4]], [0.075, 0.29, SILVER[3]], [0, 0.44, SILVER[4]]], { sides: 7, stuff: BRASS });
  // The lamps.
  for (const x of [-0.94, 0.94]) for (const z of [-1.3, 1.06]) {
    const o = [x + Math.sign(x) * 0.02, 2.02, z];
    K.turn(o, 'y', [[0, -0.1], [0.05, -0.05, SILVER[3]], [0.1, 0, SILVER[4]], [0.1, 0.04, SILVER[3]]], { sides: 6, stuff: BRASS });
    G.turn(go(o, UP, 0.04), 'y', [[0.075, 0], [0.085, 0.1, 0xffc766], [0.075, 0.22, 0xffd890]], { sides: 6, stuff: SKIN.BARE });
    K.turn(go(o, UP, 0.26), 'y', [[0.08, 0], [0.115, 0, SILVER[2]], [0.06, 0.08, SILVER[4]], [0.03, 0.11, SILVER[3]], [0.05, 0.16, SILVER[4]], [0, 0.2, SILVER[4]]], { sides: 6, stuff: BRASS });
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; K.bar(go(o, [Math.cos(a) * 0.088, 0.03, Math.sin(a) * 0.088], 1), go(o, [Math.cos(a) * 0.088, 0.27, Math.sin(a) * 0.088], 1), 0.018, 0.018, SILVER[4], { stuff: BRASS, skip: 'nf' }); }
    K.bar([Math.sign(x) * 0.84, 2.06, z * 0.94], [x, 2.04, z], 0.04, 0.05, SILVER[3], { stuff: BRASS, skip: 'nf' });
  }
  // The box he was driven from: a buttoned cushion, a rail behind, a board for the feet; then the pole and its splinter bar.
  K.box(-0.66, 1.12, 1.1, 0.66, 1.32, 1.9, JET[2], { stuff: SKIN.MARBLE });
  K.box(-0.67, 1.28, 1.92, 0.67, 1.33, 1.88, SILVER[3], { stuff: BRASS });
  shell(K, 6, 4, (i, j) => { const [a, b] = [i / 3 - 1, j / 2 - 1]; const e = i % 6 && j % 4 ? 1 : 0; return [a * 0.61, 1.33 + e * (0.17 - ((i + j) % 2 ? 0.05 : 0)), 1.53 + b * 0.33]; }, () => VELVET[3], { stuff: CLOTH, smooth: 0.8 });
  for (const s of [-1, 1]) K.line([[s * 0.63, 1.32, 1.2], [s * 0.64, 1.62, 1.18], [s * 0.64, 1.6, 1.5], [s * 0.64, 1.32, 1.56]], 0.022, SILVER[4], { sides: 4, stuff: BRASS, ends: false });
  K.bar([0, 1.14, 1.88], [0, 0.98, 2.26], 1.1, 0.05, JET[2], { up: UP, stuff: WOOD });
  K.bar([0, 0.97, 2.25], [0, 1.24, 2.38], 1.1, 0.045, JET[3], { up: Z, stuff: LEATHER });
  K.rod([0, 0.7, 1.5], [0, 0.78, 3.05], [0.075, 0.05], OAK[2], { sides: 7, stuff: WOOD });
  K.turn([0, 0.78, 2.98], unit([0, 0.05, 1]), [[0.055, 0], [0.07, 0.03, SILVER[3]], [0.06, 0.09, SILVER[4]], [0, 0.12, SILVER[4]]], { sides: 7, stuff: BRASS });
  K.bar([-0.6, 0.74, 2.02], [0.6, 0.74, 2.02], 0.07, 0.07, VELVET[2], { stuff: WOOD });
  return pieces(K, G);
}
