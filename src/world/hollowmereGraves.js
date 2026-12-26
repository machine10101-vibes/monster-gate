import { archRing } from './dwarfKit.js';
import { curve, strand } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import { lantern } from './furnish.js';
import { crow } from './sheafKit.js';
import {
  BONE, FLAME, MARBLE, SKIN, TAU, UP, Z,
  deathHead, go, inlay, ivy, lerp3, links, mix, pieces, sawn, shade, shank, steps, string, sub, trio, unit,
} from './castleKit.js';
import {
  BARK, EARTH, GOLD, IRON, IVY, JOINT, LINEN, MARSH, MOSS, PALE, SLATE, STONE, VELVET, WOOD,
  beam, drapery, dressed, fist, gothic, guard, h1, harness, helm, laid, mossy, mourner, pauldron, pick, rusty, spoil, sun, walled,
} from './hollowmereKit.js';

/** The Lychyard of Castle Hollowmere and the road that comes to it: its stones, tombs and bare trees, what stands on the bank, and what never left. */

const S = { stuff: SKIN.STONE };

/* ------------------------------------------------------------ stones and statues ------------------------------------------------------------ */

/** Rows of a carving that has all but gone, on a stone's face at z: from y0 down, `n` of them, `hw` to either side. */
function worn(K, y0, n, hw, z, seed) {
  K.next();
  K.of(SKIN.STONE);
  for (let r = 0; r < n; r++) for (let x = -hw, k = 0; x < hw - 0.04; k++) {
    const l = 0.05 + h1(k, seed, r + 3) * 0.1;
    if (h1(k, seed, r + 13) > 0.34) K.face([[x, y0 - r * 0.15, z], [Math.min(hw, x + l), y0 - r * 0.15, z], [Math.min(hw, x + l), y0 - r * 0.15 + 0.034, z], [x, y0 - r * 0.15 + 0.034, z]], Z, STONE[1]);
    x += l + 0.035;
  }
  K.of();
}
/** A headstone: a slab, a cross, a ringed cross, a needle, or the stump of one. What was cut in it has worn. */
export function buildHeadstone(seed) {
  const [K] = trio(seed + 140);
  const kind = seed % 5;
  const c = pick([STONE[3], STONE[4], mix(STONE[3], STONE[4], 0.5)], seed, 3);
  const lean = Math.atan((h1(2, seed) - 0.5) * 0.2);
  dressed(K, -0.62, -0.04, -0.3, 0.62, 0.2, 0.3, STONE[3], { b: 0.05, foot: false });
  K.in([0, 0.16, 0], { roll: lean, pitch: (h1(4, seed) - 0.5) * 0.08 }, () => {
    const at = (a, b, d) => [a, b, d];
    if (kind === 0) {
      // Round shoulders and a round head; the sign in the head of it, a panel under that.
      const head = steps(8, (t) => { const a = t * Math.PI; return [Math.cos(a) * 0.36, 1.16 + Math.sin(a) * 0.4]; });
      const P = [[-0.52, 0], [0.52, 0], [0.52, 1.02], [0.46, 1.12], ...head, [-0.46, 1.12], [-0.52, 1.02]];
      sawn(K, P, at, -0.12, 0.12, c, { ...S, skip: (k) => k === 0 });
      for (const [a, b] of [[[-0.4, 0.26], [-0.4, 0.98]], [[0.4, 0.26], [0.4, 0.98]], [[-0.4, 0.98], [0.4, 0.98]], [[-0.4, 0.26], [0.4, 0.26]]]) K.bar([...a, 0.12], [...b, 0.12], 0.045, 0.03, STONE[4], { up: Z, ...S, skip: 'nfa' });
      sun(K, (u, v, d) => [u, 1.24 + v, 0.12 + d], 0.21, STONE[5], { deep: 0.02, sides: 12, stuff: SKIN.STONE });
      worn(K, 0.84, 4, 0.34, 0.123, seed);
      mossy(K, [0.3, 1.36, 0], [0.16, 0.12], seed, 0.05);
    } else if (kind < 3) {
      // A cross with its ends spread; the second kind with a ring about it.
      const P = [[-0.17, 0], [0.17, 0], [0.13, 1.1], [0.44, 1.06], [0.56, 1.0], [0.56, 1.44], [0.44, 1.38], [0.13, 1.34], [0.13, 1.5], [0.19, 1.74], [-0.19, 1.74], [-0.13, 1.5], [-0.13, 1.34], [-0.44, 1.38], [-0.56, 1.44], [-0.56, 1.0], [-0.44, 1.06], [-0.13, 1.1]];
      sawn(K, P, at, -0.11, 0.11, c, { ...S, skip: (k) => k === 0 });
      K.bar([0, 0.2, 0.11], [0, 1.62, 0.11], 0.1, 0.05, STONE[4], { up: Z, ...S, skip: 'a' });
      K.bar([-0.46, 1.22, 0.11], [0.46, 1.22, 0.11], 0.1, 0.05, STONE[4], { up: Z, ...S, skip: 'a' });
      if (kind === 2) K.turn([0, 1.22, 0], 'z', [[0.3, -0.07], [0.42, -0.07, c], [0.42, 0.07, c], [0.3, 0.07, STONE[4]], [0.3, -0.07, STONE[2]]], { sides: 16, ...S });
      sun(K, (u, v, d) => [u, 1.22 + v, 0.135 + d], 0.13, STONE[5], { deep: 0.03, sides: 10, stuff: SKIN.STONE });
      worn(K, 0.86, 3, 0.09, 0.137, seed);
      mossy(K, [-0.4, 1.4, 0], [0.13, 0.1], seed, 0.05);
      ivy(K, curve([[0.16, 0.05, 0.12], [0.02, 0.5, 0.17], [-0.1, 0.9, 0.17], [0.08, 1.2, 0.18]], 2), Z, 16, seed, { size: 0.14, tones: IVY, wide: 0.12, r: 0.012 });
    } else if (kind === 3) {
      // A needle on a stepped foot, a panel sunk in each face of it, its point struck off square to all four winds.
      string(K, 0.72, 0.72, 0, 0.14, 0.05, STONE[4], { slope: 0.5, under: false });
      const q = (e, y) => [[-e, y, -e], [e, y, -e], [e, y, e], [-e, y, e]];
      const R = [q(0.31, 0.14), q(0.14, 2.12), q(0, 2.44)];
      K.next();
      K.of(SKIN.STONE);
      for (let k = 0; k < 4; k++) {
        const i = (k + 1) % 4;
        const out = sub(lerp3(R[0][k], R[0][i], 0.5), [0, 0.14, 0]);
        K.face([R[0][k], R[0][i], R[1][i], R[1][k]], out, c, { rims: [0, 1, 1, 1] });
        K.face([R[1][k], R[1][i], R[2][0]], [out[0], 0.2, out[2]], STONE[4], { rims: [1, 1, 1] });
        const p = (x, y) => go(lerp3(lerp3(R[0][k], R[0][i], x), lerp3(R[1][k], R[1][i], x), y), unit(out), 0.004);
        K.face([p(0.2, 0.08), p(0.8, 0.08), p(0.78, 0.6), p(0.22, 0.6)], out, shade(c, 0.72));
      }
      K.of();
      K.in([0, 1.6, 0.188], { pitch: -0.086 }, () => sun(K, (u, v, d) => [u, v, d], 0.13, STONE[5], { deep: 0.02, sides: 10, stuff: SKIN.STONE }));
      worn(K, 1.1, 4, 0.12, 0.245, seed);
      mossy(K, [0.24, 0.14, 0.24], 0.14, seed, 0.06);
    } else {
      // What is left of a slab, and the head of it lying by.
      const y = (x) => 0.74 + x * 0.7 + (h1(Math.round(x * 9) + 9, seed, 5) - 0.5) * 0.16;
      const P = [[-0.5, 0], [0.5, 0], ...[0.5, 0.3, 0.12, -0.08, -0.3, -0.5].map((x) => [x, y(x)])];
      sawn(K, P, at, -0.13, 0.13, c, { ...S, skip: (k) => k === 0, edge: STONE[4] });
      worn(K, 0.62, 3, 0.4, 0.134, seed);
    }
  });
  if (kind === 4) K.in([0.24, 0.3, 0.62], { yaw: 0.5, pitch: -1.25 }, () => {
    const P = [[-0.42, -0.1], [-0.1, -0.24], [0.2, -0.12], [0.46, 0.08], ...steps(5, (t) => [Math.cos(t * Math.PI) * 0.45, 0.14 + Math.sin(t * Math.PI) * 0.4])];
    sawn(K, P, (a, b, d) => [a, b, d], -0.1, 0.1, c, S);
    sun(K, (u, v, d) => [u, 0.2 + v, 0.1 + d], 0.2, STONE[5], { deep: 0.02, sides: 12, stuff: SKIN.STONE });
  });
  spoil(K, 0, 0.86, [0.62, 0.92], 0.22, seed, { clods: 3 });
  for (let k = 0; k < 4; k++) mossy(K, k < 2 ? [(h1(k, seed, 7) - 0.5) * 0.7, 0.13, 0.6 + k * 0.6] : [(k * 2 - 5) * 0.42, 0.18, 0.1 - h1(k, seed, 8) * 0.2], k < 2 ? 0.2 : [0.24, 0.16], seed * 3 + k, 0.07);
  return pieces(K);
}

/** Somebody of the house in stone on a plinth: the mourner, or a knight with his sword point down. */
export function buildStatue(seed) {
  const [K] = trio(seed + 150);
  dressed(K, -0.76, 0, -0.76, 0.76, 0.22, 0.76, STONE[4], { b: 0.05, foot: false });
  laid(K, [-0.62, 0.22, 0.62], [0.62, 0.22, 0.62], [0.62, 0.92, 0.62], [-0.62, 0.92, 0.62], 1, { row: 0.8, long: 2, tones: [STONE[3]] });
  for (const [a, b] of [[[0.62, 0.62], [0.62, -0.62]], [[0.62, -0.62], [-0.62, -0.62]], [[-0.62, -0.62], [-0.62, 0.62]]]) laid(K, [a[0], 0.22, a[1]], [b[0], 0.22, b[1]], [b[0], 0.92, b[1]], [a[0], 0.92, a[1]], seed, { row: 0.36, long: 0.7 });
  string(K, 1.24, 1.24, 0.92, 0.18, 0.1, STONE[4], { slope: 0.3 });
  sun(K, (u, v, d) => [u, 0.56 + v, 0.655 + d], 0.29, GOLD[4], { deep: 0.035, sides: 16, core: STONE[0] });
  mossy(K, [-0.56, 1.09, 0.5], 0.2, seed, 0.07);
  mossy(K, [0.66, 0.2, 0.62], 0.16, seed + 2, 0.06);
  if (seed % 2) K.in([0, 1.1, 0], { size: 1.18 }, () => guard(K, [STONE[1], STONE[2], STONE[3], STONE[4], STONE[5], mix(STONE[5], 0xffffff, 0.3)], { stuff: SKIN.STONE }));
  else mourner(K, [0, 1.1, 0], 1.12);
  return pieces(K);
}

/** An iron lamp-post, its flame blue as marsh light. */
export function buildLampPost() {
  const [K, G] = trio(155);
  const I = { stuff: SKIN.IRON };
  K.turn([0, 0, 0], 'y', [[0.32, 0], [0.31, 0.1, IRON[3]], [0.2, 0.18, IRON[4]], [0.1, 0.36, IRON[3]], [0.13, 0.42, IRON[4]], [0.07, 0.5, IRON[3]], [0.062, 1.56, IRON[2]], [0.1, 1.62, IRON[4]], [0.055, 1.7, IRON[3]], [0.05, 2.78, IRON[2]], [0.11, 2.86, IRON[4]], [0.06, 2.95, IRON[3]], [0, 3.14, IRON[4]]], { sides: 6, ...I });
  K.line([[0, 2.66, 0], [0.12, 2.94, 0], [0.36, 3.05, 0], [0.58, 2.96, 0], [0.63, 2.8, 0]], (t) => 0.034 - t * 0.01, IRON[3], { sides: 4, ...I, ends: false });
  K.line([[0.04, 2.3, 0], [0.2, 2.62, 0], [0.4, 2.76, 0], [0.42, 2.9, 0], [0.32, 2.92, 0]], (t) => 0.022 - t * 0.008, IRON[3], { sides: 4, ...I, ends: false });
  K.in([0.62, 2.18, 0], 0, () => G.in([0.62, 2.18, 0], 0, () => lantern(K, G, { w: 0.32, h: 0.54, metal: IRON[2], glass: MARSH, cap: IRON[3] })));
  return pieces(K, G);
}

/* ------------------------------------------------------------ houses for the dead ------------------------------------------------------------ */

/** A house for the dead: a pitched roof on two columns, an iron door ajar, light under it. Its back to -z. */
export function buildMausoleum(seed) {
  const [K, G] = trio(seed + 160);
  dressed(K, -2.56, 0, -1.5, 2.56, 0.18, 2.1, STONE[3], { b: 0.05, foot: false });
  dressed(K, -2.36, 0.18, -1.5, 2.36, 0.34, 1.86, STONE[4], { b: 0.04, foot: false });
  const [z, top] = [1.1, 3.24];
  walled(K, -2, 0.34, -1.5, 2, top, z, seed, { sides: 'xXz', row: 0.52, long: 1, damp: 1.4 });
  // The front, laid round its door.
  const door = gothic(0.75, 2.8, 0.34, 6, 4);
  const inside = (p) => p[1] < 3 && Math.abs(p[0]) < 1.05 * Math.min(1, Math.max(0, (3 - p[1]) / 0.9)) ** 0.5;
  laid(K, [-2, 0.34, z], [2, 0.34, z], [2, top, z], [-2, top, z], seed + 5, { row: 0.46, long: 0.62, hole: inside, bed: false, damp: 1.2 });
  K.next();
  K.of(SKIN.STONE);
  for (let k = 0; k < door.length - 1; k++) { const [a, b] = [door[k], door[k + 1]]; const s = k < (door.length - 1) / 2 ? 2 : -2; K.face([[...a, z - 0.01], [s, a[1], z - 0.01], [s, b[1], z - 0.01], [...b, z - 0.01]], Z, JOINT); }
  K.face([[-2, 2.8, z - 0.01], [2, 2.8, z - 0.01], [2, top, z - 0.01], [-2, top, z - 0.01]], Z, JOINT);
  archRing(K, door, 0.24, 0.62, z + 0.1, STONE[4], { proud: 0.02 });
  // Inside, a stair going down, and what is lit at the bottom of it.
  const deep = [0x07100f, 0x0c1f1c, 0x174a40, 0x2c8a78];
  K.next();
  K.of(SKIN.DARK).face(door.map((p) => [...p, 0.6]), Z, 0x060a0a);
  shell(G, 4, 5, (i, j) => [-0.56 + i * 0.28 + (j - 2.5) * 0.02 * (i - 2), 0.36 + j * 0.2, 0.61], null, { stuff: SKIN.BARE, side: -1, paint: (i, j) => mix(deep[0], deep[3], Math.max(0, 1 - j / 5) ** 1.6 * (1 - Math.abs(i - 2) * 0.3) * (0.8 + h1(i, seed, j) * 0.3)) });
  for (let k = 0; k < 3; k++) K.box(-0.74, 0.34, 0.66 + k * 0.12, 0.74, 0.4 + k * 0.06, 0.78 + k * 0.12, STONE[1 + (k >> 1)], { ...S, skip: 'nabd' });
  // Its two leaves of iron, one shut and one that never will be again.
  const half = gothic(0.74, 2.42, 0, 6, 1).filter(([x]) => x > -0.01).map(([x, y]) => [Math.max(0.01, x), y]);
  for (const [s, yaw] of [[1, 0.06], [-1, 0.72]]) K.in([s * 0.74, 0.36, 0.98], { yaw: s * yaw }, () => {
    const at = (a, y, d) => [s * (a - 0.74), y, d];
    sawn(K, s > 0 ? half.concat([[0.01, 0]]) : half.concat([[0.01, 0]]).reverse(), (a, y, d) => at(a, y, d), -0.03, 0.03, IRON[2], { stuff: SKIN.IRON });
    for (const q of [-1, 1]) {
      for (const [y, w] of [[0.36, 0.7], [1.1, 0.7], [1.6, 0.52]]) K.bar(at(0.03, y, q * 0.03), at(w, y, q * 0.03), 0.09, 0.03, rusty(seed + s, IRON, 0.4)(y, 3), { up: [0, 0, q], stuff: SKIN.IRON, skip: 'nfa' });
      sun(K, (u, v, d) => at(0.37 + u * q * s, 0.73 + v, q * (0.03 + d)), 0.22, GOLD[3], { deep: 0.02, sides: 12, stuff: SKIN.BRASS });
    }
    K.turn(at(0.12, 1.1, 0.05), 'z', [[0.07, -0.015], [0.095, 0, IRON[5]], [0.07, 0.015, IRON[4]], [0.05, 0, IRON[3]], [0.07, -0.015, IRON[3]]], { sides: 10, stuff: SKIN.IRON });
  });
  // Two columns, the beam on them, the gable with the sign in it.
  for (const s of [-1, 1]) {
    dressed(K, s * 1.6 - 0.34, 0.34, 1.02, s * 1.6 + 0.34, 0.58, 1.7, STONE[4], { b: 0.05, foot: false });
    K.turn([s * 1.6, 0.58, 1.36], 'y', [[0.31, 0], [0.31, 0.08, STONE[5]], [0.24, 0.16, STONE[4]], [0.235, 1.2, STONE[4]], [0.225, 1.22, STONE[2]], [0.232, 1.24, STONE[3]], [0.215, 2.24, STONE[4]], [0.27, 2.3, STONE[5]], [0.23, 2.36, STONE[4]], [0.33, 2.52, STONE[4]]], { sides: 10, ...S });
    dressed(K, s * 1.6 - 0.35, 3.1, 1.01, s * 1.6 + 0.35, top, 1.71, STONE[4], { b: 0.02, foot: true });
  }
  string(K, 4.6, 3.24, top, 0.32, 0.1, STONE[4], { z: 0.1, slope: 0.25 });
  const [ridge, eave, hw] = [5.3, 3.56, 2.42];
  K.next();
  K.of(SKIN.STONE);
  for (const q of [1.56, -1.5]) K.face([[-hw, eave, q], [hw, eave, q], [0, ridge, q]], [0, 0, q], STONE[3]);
  K.of();
  sun(K, (u, v, d) => [u, 4.18 + v, 1.56 + d], 0.42, GOLD[4], { deep: 0.05, sides: 18, core: STONE[0] });
  const slates = [SLATE[3], SLATE[2], SLATE[4], SLATE[3], mix(SLATE[3], MOSS[2], 0.5)];
  for (const s of [-1, 1]) {
    K.bar([s * (hw + 0.1), eave + 0.02, 1.66], [0, ridge + 0.1, 1.66], 0.22, 0.17, STONE[4], { up: Z, ...S, skip: 'nf' });
    const [A, B, C, D] = [[s * (hw + 0.16), eave - 0.02, -1.58], [s * (hw + 0.16), eave - 0.02, 1.6], [0, ridge + 0.08, 1.6], [0, ridge + 0.08, -1.58]];
    K.tiles(...(s > 0 ? [B, A, D, C] : [A, B, C, D]), slates, { row: 0.42, wide: 0.5, thick: 0.05, stuff: SKIN.STONE, seed: seed + s, ragged: 0.06 });
    for (let k = 0; k < 3; k++) { const t = 0.2 + h1(k, seed, s + 9) * 0.6; mossy(K, [s * hw * (1 - t), eave + (ridge - eave) * t + 0.08, -1.2 + k * 1.1], [0.34, 0.26], seed * 3 + k + s, 0.12); }
  }
  K.bar([0, ridge + 0.14, -1.6], [0, ridge + 0.14, 1.72], 0.24, 0.14, STONE[4], { ...S, skip: 'n' });
  // A cross on the point of it.
  sawn(K, [[-0.09, 0], [0.09, 0], [0.075, 0.5], [0.33, 0.45], [0.33, 0.7], [0.075, 0.65], [0.1, 0.9], [-0.1, 0.9], [-0.075, 0.65], [-0.33, 0.7], [-0.33, 0.45], [-0.075, 0.5]], (a, b, d) => [a, ridge + 0.16 + b, 1.5 + d], -0.08, 0.08, STONE[4], S);
  for (const [x, z, a, b] of [[-2.2, 1.7, 0.3, 0.3], [2.3, 1.2, 0.2, 0.42], [-0.9, 1.96, 0.4, 0.13], [2.3, -0.6, 0.2, 0.5]]) mossy(K, [x, z > 1.9 ? 0.17 : 0.33, z], [a, b], seed + Math.round(x * 9 + z), 0.08);
  ivy(K, curve([[1.9, 0.36, 1.16], [1.7, 1.2, 1.14], [1.92, 2.2, 1.14], [1.5, 3.1, 1.16]], 3), Z, 26, seed, { size: 0.24, tones: IVY, wide: 0.24 });
  return pieces(K, G);
}

/** A little arcade along a tomb's side, a mourner in every arch: `at(a, d)` places it, `n` arches of `w`. */
function arcade(K, at, out, n, w, y0, y1) {
  const h = y1 - y0;
  K.next();
  K.of(SKIN.STONE).face([at(0, y0, 0), at(n * w, y0, 0), at(n * w, y1, 0), at(0, y1, 0)], out, STONE[3]);
  for (let k = 0; k < n; k++) {
    const m = (k + 0.5) * w;
    const P = gothic(w * 0.38, h * 0.9, h * 0.08, 3, 1);
    K.face(P.map(([x, y]) => at(m + x, y0 + y, 0.004)), out, STONE[0], { stuff: SKIN.DARK });
    // A robe and a bowed head, no more.
    const R = [[-0.085, 0.09], [0.085, 0.09], [0.06, 0.5], [0.035, 0.62], [-0.035, 0.62], [-0.06, 0.5]].map(([x, y]) => [x * (w / 0.5), y * h]);
    K.next();
    for (const s of [0, 1]) K.face([R[s ? 1 : 0], R[s ? 2 : 5], R[s ? 3 : 4], [0, 0.63 * h], [0, 0.09 * h]].map(([x, y], i) => at(m + x, y0 + y, i > 2 ? 0.055 : 0.012)), go(out, sub(at(s, 0, 0), at(0.5, 0, 0)), 0.8), shade(STONE[4], s ? 1 : 0.84));
    const c = at(m, y0 + h * 0.7, 0.035);
    K.orb(c, 0.05, STONE[5], { rows: 2, sides: 4, ...S });
    K.of(SKIN.STONE);
  }
  for (let k = 0; k <= n; k++) K.bar(at(k * w, y0, 0.02), at(k * w, y1, 0.02), 0.07, 0.07, STONE[4], { up: out, ...S, skip: 'nfa' });
  K.of();
}
/** A chest tomb, whoever is in it lying on the lid in stone, hands on the sword. */
export function buildTomb(seed) {
  const [K] = trio(seed + 170);
  dressed(K, -1.02, 0, -1.72, 1.02, 0.24, 1.72, STONE[4], { b: 0.07, foot: false });
  for (const s of [-1, 1]) {
    arcade(K, (a, y, d) => [s * (0.82 + d), y, s * (1.5 - a)], [s, 0, 0], 6, 0.5, 0.24, 0.98);
    arcade(K, (a, y, d) => [s * (-0.82 + a), y, s * (1.5 + d)], [0, 0, s], 3, 1.64 / 3, 0.24, 0.98);
  }
  string(K, 1.64, 3.0, 0.94, 0.1, 0.09, STONE[3], { slope: 0 });
  dressed(K, -0.98, 1.0, -1.68, 0.98, 1.18, 1.68, STONE[4], { b: 0.05 });
  // The pillow, its corners tasselled.
  const M = { stuff: SKIN.MARBLE };
  shell(K, 5, 4, (i, j) => { const [x, z] = [i / 2.5 - 1, j / 2 - 1]; const e = Math.max(Math.abs(x), Math.abs(z)); return [x * 0.42 * (1 - 0.1 * (1 - Math.abs(x * z))), 1.18 + 0.19 * (1 - e ** 3), -1.24 + z * 0.27]; }, null, { ...M, paint: (i, j) => MARBLE[i % 5 && j % 4 ? 4 : 2] });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.turn([a * 0.4, 1.22, -1.24 + b * 0.25], [a, -0.2, b], [[0.03, 0], [0.02, 0.05, MARBLE[3]], [0.045, 0.14, MARBLE[4]]], { sides: 4, ...M });
  // They lie as they stood, on their backs, feet to +z.
  K.in([0, 1.36, 0.94], { pitch: -Math.PI / 2 }, () => {
    if (seed % 2) {
      harness(K, [0, 0.92, -0.02], MARBLE, { ...M, belt: MARBLE[5] });
      for (const s of [-1, 1]) {
        K.turn([s * 0.13, -0.28, -0.02], 'y', [[0.09, 0], [0.115, 0.34, MARBLE[4]], [0.1, 0.56, MARBLE[3]], [0.135, 0.63, MARBLE[5]], [0.12, 0.76, MARBLE[3]], [0.145, 1.0, MARBLE[4]]], { sides: 6, ...M });
        K.hexa([[-0.075, 0, -0.07], [0.075, 0, -0.07], [0.075, 0, 0.09], [-0.075, 0, 0.09], [-0.03, 0.02, 0.26], [0.03, 0.02, 0.26], [0.03, -0.06, 0.26], [-0.03, -0.06, 0.26]].map(([x, y, z]) => [s * 0.13 + x, -0.3 + y, z]), MARBLE[4], M);
        pauldron(K, [s * 0.35, 1.42, -0.02], s, MARBLE, M.stuff);
        limb(K, [[s * 0.38, 1.38, 0], [s * 0.42, 1.12, 0.06], [s * 0.28, 1.1, 0.22], [s * 0.06, 1.2, 0.33]], (t) => 0.09 - t * 0.022, MARBLE[3], { sides: 7, ...M });
        fist(K, [s * 0.01, 1.2 - s * 0.05, 0.35], UP, [s * 0.4, 0, 1], 1.15, MARBLE[4], M.stuff);
      }
      helm(K, [0, 1.58, -0.04], MARBLE, M);
      const z = 0.36;
      K.next();
      for (const s of [-1, 1]) K.of(SKIN.IRON, UP).face([[0, -0.1, 0.24], [s * 0.045, 0.02, 0.23], [s * 0.055, 1.0, z - 0.02], [0, 1.0, z]], [s * 0.4, 0, 1], IRON[s > 0 ? 5 : 4], { rims: [0, 1, 0, 0] });
      K.of();
      K.bar([-0.21, 1.02, z], [0.21, 1.02, z], 0.05, 0.05, GOLD[3], { stuff: SKIN.BRASS });
      K.rod([0, 1.03, z], [0, 1.3, z], 0.024, WOOD[2], { sides: 5, ends: '', stuff: SKIN.LEATHER });
      K.orb([0, 1.33, z], 0.045, GOLD[4], { rows: 3, sides: 5, stuff: SKIN.BRASS });
    } else {
      // A lady: her gown in long folds to her feet, a veil, her hands joined over a rose.
      drapery(K, [[-0.34, 0.2, 0.1, 0, 0.08, 0.02], [-0.3, 0.33, 0.17, 0, 0.0, 0.035], [0.2, 0.31, 0.19, 0, 0, 0.035], [0.7, 0.28, 0.19, 0, 0, 0.024], [1.0, 0.23, 0.17, 0, 0, 0.012], [1.24, 0.3, 0.2, 0, 0.01], [1.46, 0.31, 0.17, 0, 0], [1.58, 0.13, 0.11, 0, 0], [1.68, 0.075, 0.075, 0, 0.0]], MARBLE, { sides: 20, folds: 7 });
      for (const s of [-1, 1]) {
        K.orb([s * 0.1, -0.36, 0.1], [0.07, 0.06, 0.13], MARBLE[3], { rows: 4, sides: 6, ...M });
        limb(K, [[s * 0.28, 1.44, 0.02], [s * 0.36, 1.16, 0.06], [s * 0.24, 1.12, 0.2], [s * 0.05, 1.26, 0.26]], (t) => 0.085 - t * 0.03, MARBLE[4], { sides: 7, ...M });
        K.hexa([[0, 1.2, 0.24], [0.05, 1.2, 0.24], [0.05, 1.2, 0.33], [0, 1.2, 0.33], [0, 1.42, 0.27], [0.024, 1.42, 0.27], [0.024, 1.42, 0.32], [0, 1.42, 0.32]].map(([x, y, w]) => [s * (x + 0.002), y, w]), MARBLE[5], M);
      }
      K.orb([0, 1.8, 0.02], [0.115, 0.15, 0.13], MARBLE[4], { rows: 6, sides: 9, ...M });
      K.bar([0, 1.84, 0.14], [0, 1.77, 0.17], 0.03, 0.03, MARBLE[5], { to: [1.4, 1], up: Z, ...M });
      for (const s of [-1, 1]) K.bar([s * 0.03, 1.83, 0.142], [s * 0.08, 1.825, 0.118], 0.018, 0.012, MARBLE[1], { up: Z, ...M, skip: 'nf' });
      shell(K, 10, 5, (i, j) => { const t = j / 5; const a = (0.72 + 0.56 * (i / 10)) * TAU + Math.PI / 2; const r = [0.03, 0.15, 0.175, 0.2, 0.28, 0.33][j]; return [Math.sin(-a) * r * -1, 1.98 - t * 0.66, -0.01 - Math.cos(a) * r * 0.9]; }, null, { ...M, smooth: 0.8, side: 1, paint: (i, j) => MARBLE[(i + j) % 2 ? 3 : 4] });
      K.next();
      K.of(SKIN.LEAF);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; const p = (r, b, h) => [Math.cos(a + b) * r, 1.17 + Math.sin(a + b) * r, 0.33 + h]; K.face([p(0.02, 0, 0), p(0.09, -0.5, 0.05), p(0.11, 0, 0.03), p(0.09, 0.5, 0.05)], Z, VELVET[k % 2 ? 4 : 3]); }
      K.orb([0, 1.17, 0.365], [0.04, 0.04, 0.045], VELVET[2], { rows: 3, sides: 5, stuff: SKIN.LEAF });
      K.of();
    }
  });
  mossy(K, [0.86, 1.17, 1.3], [0.16, 0.26], seed, 0.05);
  mossy(K, [-0.94, 0.22, -0.9], [0.12, 0.3], seed + 1, 0.06);
  return pieces(K);
}

/** Shelves let into a wall, the poor of the castle put away on them. Its back to -z. */
export function buildBoneShelf(seed) {
  const [K] = trio(seed + 180);
  K.next();
  K.of(SKIN.STONE).face([[-1.6, 0, 0.1], [1.6, 0, 0.1], [1.6, 3.4, 0.1], [-1.6, 3.4, 0.1]], Z, STONE[0]);
  K.of();
  for (const s of [-1, 1]) {
    laid(K, [s * 1.6 - 0.18, 0, 0.65], [s * 1.6 + 0.18, 0, 0.65], [s * 1.6 + 0.18, 3.36, 0.65], [s * 1.6 - 0.18, 3.36, 0.65], seed + s, { row: 0.42, long: 0.5, damp: 0.8 });
    for (const q of [-1, 1]) laid(K, ...[[0, q > 0 ? 0.65 : -0.5], [0, q > 0 ? -0.5 : 0.65], [3.36, q > 0 ? -0.5 : 0.65], [3.36, q > 0 ? 0.65 : -0.5]].map(([y, z]) => [s * 1.6 + q * 0.18, y, z]), seed + s * 2 + q, { row: 0.42, long: 0.6 });
  }
  for (const y of [0, 1.06, 2.12]) K.box(-1.42, y ? y - 0.04 : 0, 0.1, 1.42, y + 0.12, 0.62, STONE[y ? 4 : 3], { ...S, skip: 'abd' });
  string(K, 3.56, 1.15, 3.32, 0.2, 0.0, STONE[4], { z: 0.075, slope: 0.3 });
  for (let row = 0; row < 3; row++) {
    const y = 0.12 + row * 1.06;
    if (h1(row, seed) > 0.62) {
      // One of them still whole, in what he was wound in.
      const P = [[-1.36, y + 0.24, 0.36], [-1.14, y + 0.26, 0.36], [-0.96, y + 0.2, 0.36], [-0.7, y + 0.27, 0.36], [-0.2, y + 0.24, 0.36], [0.4, y + 0.2, 0.36], [0.9, y + 0.17, 0.36], [1.12, y + 0.22, 0.36], [1.26, y + 0.2, 0.36]];
      const R = [0.05, 0.2, 0.15, 0.27, 0.25, 0.21, 0.13, 0.17, 0.04];
      limb(K, P, (t, q) => R[Math.round(t * 8)] * (Math.abs(Math.sin(q)) > 0.7 ? 1.06 : 0.94), (t, q, n, k, j) => LINEN[(k * 3 + j) % 4 ? (n[1] > 0.2 ? 3 : 2) : 1], { sides: 9, stuff: SKIN.CLOTH, smooth: 0.6 });
      for (let k = 0; k < 9; k++) { const x = -0.8 + k * 0.23; const r = 0.265 - Math.max(0, k - 2) * 0.017; K.turn([x, y + 0.245 - k * 0.007, 0.36], [1, 0.3 * (k % 2 ? 1 : -1), 0], [[r, -0.025], [r + 0.012, -0.02, LINEN[4]], [r + 0.012, 0.02, LINEN[4]], [r, 0.025, LINEN[4]]], { sides: 8, stuff: SKIN.CLOTH }); }
      K.cloth(3, 3, (i, j) => [0.2 + i * 0.13 + j * 0.03, y + 0.05 - j * 0.12, 0.58 + (j ? 0.06 : 0) + (i % 2) * 0.012], LINEN[2], { out: Z, thin: 0.01 });
      continue;
    }
    // The rest in order: long bones stacked with their ends out, and the heads before them.
    K.next();
    for (let q = 0; q < 4; q++) for (let k = 0; k < 11; k++) {
      const [x, yy, z] = [-1.28 + k * 0.25 + (q % 2) * 0.12, y + 0.09 + q * 0.165 + h1(k, seed, row + q * 3) * 0.03, 0.34 + h1(k, seed, q + 5) * 0.1];
      if (h1(k, seed, row * 4 + q + 40) < q * 0.06) continue;
      const [c, tip] = [BONE[2 + Math.floor(h1(k, seed, q + 11) * 3)], (h1(k, seed, q + row + 50) - 0.5) * 1.4];
      const r = 0.062 + h1(k, seed, row + 7) * 0.014;
      // Its two knuckles, seen end on.
      for (const s of [-1, 1]) {
        const o = [x + s * r * 0.7 * Math.cos(tip), yy + s * r * 0.7 * Math.sin(tip)];
        const ring = steps(4, (t) => { const a = tip + (s < 0 ? Math.PI : 0) + (t - 0.5) * 4.4; return [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r * 1.05, z]; });
        for (let i = 0; i < 4; i++) K.of(SKIN.BONE).face([ring[i], ring[i + 1], [...o, z + r * 0.7]], [ring[i][0] + ring[i + 1][0] - o[0] * 2, ring[i][1] + ring[i + 1][1] - o[1] * 2, r], shade(c, 0.86 + i * 0.07));
      }
      K.of();
    }
    for (let k = 0; k < 5; k++) if (h1(k, seed, row + 21) > 0.12) deathHead(K, [-1.14 + k * 0.57, y + 0.19, 0.48 + (k % 2) * 0.03], 0.18, (h1(k, seed, row) - 0.5) * 0.9, BONE[3 + (k % 2)], { roll: (h1(k, seed, row + 31) - 0.5) * 0.3 });
    K.box(-1.4, y, 0.2, 1.4, y + 0.62, 0.3, 0x1c150f, { stuff: SKIN.DARK, skip: 'nabd' });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ the yard ------------------------------------------------------------ */

/** A tree that never had a spring again, a lamp and a crow or two in it. */
export function buildDeadTree(seed, tall = 6) {
  const [K, G] = trio(seed + 190);
  const bark = (t, j) => pick([BARK[1], BARK[2], BARK[2], BARK[3], BARK[1]], j, seed, Math.floor(t * 13));
  const wood = (pts, r0, r1, sides) => K.line(pts, (t) => (r0 + (r1 - r0) * t) * (1 + Math.sin(t * 15 + r0 * 40) * 0.07), bark, { sides, stuff: SKIN.ROUGH, ends: false });
  const tips = [];
  const grow = (p, a, up, len, r, k) => {
    const q = [p[0] + Math.cos(a) * len * (1 - up), p[1] + len * up, p[2] + Math.sin(a) * len * (1 - up)];
    const m = [(p[0] + q[0]) / 2 + (h1(k, seed) - 0.5) * len * (r > 0.3 ? 0.16 : 0.3), (p[1] + q[1]) / 2 + len * 0.06, (p[2] + q[2]) / 2 + (h1(k, seed, 1) - 0.5) * len * (r > 0.3 ? 0.16 : 0.3)];
    if (r > 0.3) {
      limb(K, curve([p, m, q], 4), (t, b) => (0.46 - 0.2 * t ** 0.6 + 0.34 * Math.max(0, 1 - t * 4) ** 2) * (1 + 0.15 * Math.sin(b * 3 + t * 4 + seed) + 0.07 * Math.sin(b * 5 - t * 3)), (t, b, n, i, j) => bark(t, j), { sides: 11, stuff: SKIN.ROUGH, smooth: 0.5 });
      // Hollow, on the side away from the wind.
      const c = [m[0] * 0.8, m[1] * 0.7, m[2] * 0.8];
      const w = seed * 2.1;
      const f = [Math.cos(w), 0, Math.sin(w)];
      const s = [-f[2], 0, f[0]];
      inlay(K, [[-0.1, -0.36], [0.04, -0.42], [0.13, -0.1], [0.08, 0.3], [-0.03, 0.44], [-0.12, 0.1]], (x, y) => go(go(go(c, UP, y), s, x), f, 0.4 - y * 0.05), f, 0x0a0706, { stuff: SKIN.DARK });
    } else wood(curve([p, m, q], r > 0.14 ? 3 : 2), r, r * 0.62, r > 0.14 ? 6 : 4);
    if (r < 0.11) {
      tips.push(q);
      // Twigs, bent up at their ends.
      for (let i = 0; i < 3; i++) { const b = a + (i - 1) * 0.8 + h1(k, seed, 40 + i) * 0.5; const l = len * 0.5; K.line([lerp3(p, q, 0.5 + i * 0.22), [q[0] + Math.cos(b) * l * 0.4, q[1] + l * 0.1, q[2] + Math.sin(b) * l * 0.4], [q[0] + Math.cos(b) * l, q[1] + l * 0.36, q[2] + Math.sin(b) * l]], (t) => 0.034 * (1.1 - t), BARK[3], { sides: 3, stuff: SKIN.ROUGH, ends: false }); }
      return;
    }
    const n = r > 0.3 ? 4 : 2;
    for (let i = 0; i < n; i++) grow(q, a + (i / n) * 6.28 + h1(k, seed, 2 + i) * 1.2 - 0.6, n > 2 ? 0.36 + h1(k, seed, 5 + i) * 0.3 : 0.2 + h1(k, seed, 5 + i) * 0.5, len * (n > 2 ? 0.8 : 0.62), r * 0.6, k * 5 + i + 1);
  };
  grow([0, 0, 0], h1(0, seed) * 6, 0.96, tall * 0.42, 0.42, 1);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed + h1(k, seed, 60) * 0.4;
    const on = (r, y, t = 0) => [Math.cos(a + t) * r, y, Math.sin(a + t) * r];
    const l = 1.3 + h1(k, seed, 61) * 0.5;
    wood([on(0.3, 0.66), on(0.62, 0.24), on(l * 0.72, 0.1, 0.16), on(l, -0.03, 0.3)], 0.22, 0.05, 6);
  }
  // The lamp on its lowest bough, and who sits on the highest.
  const [lx, ly, lz] = tips.reduce((a, b) => (b[1] < a[1] ? b : a));
  links(K, [lx, ly + 0.02, lz], [lx, ly - 0.62, lz], 0.16, IRON[3]);
  K.in([lx, ly - 1.24, lz], 0.4, () => G.in([lx, ly - 1.24, lz], 0.4, () => lantern(K, G, { w: 0.34, h: 0.52, metal: IRON[2], glass: FLAME, cap: IRON[3] })));
  const c = tips.reduce((a, b) => (b[1] > a[1] ? b : a));
  crow(K, G, [c[0], c[1] + 0.02, c[2]], { yaw: seed * 1.7, size: 0.72, seed });
  return pieces(K, G);
}

/** Three metres of iron railing, a spear on every bar; one or two are missing. */
export function buildRailing(seed, half = 1.5) {
  const [K] = trio(seed + 200);
  const I = { stuff: SKIN.IRON };
  const rust = rusty(seed, IRON, 0.24);
  const cut = [-half, -half + 0.92 + h1(1, seed, 3) * 0.3, half - 0.8 - h1(2, seed, 3) * 0.3, half];
  for (let k = 0; k < 3; k++) dressed(K, cut[k] + (k ? 0.006 : 0), 0, -0.2, cut[k + 1] - (k < 2 ? 0.006 : 0), 0.3, 0.2, STONE[k === seed % 3 ? 4 : 3], { b: 0.05, foot: false });
  for (const y of [0.6, 1.6]) K.bar([-half, y, 0], [half, y, 0], 0.05, 0.075, rust(y, 1), { ...I, skip: 'nf' });
  for (let x = -half + 0.14, k = 0; x < half; x += 0.32, k++) {
    if (h1(Math.round(x * 10), seed) <= 0.14) {
      // Rusted through: its foot is left, and bent.
      K.line([[x, 0.28, 0], [x + 0.01, 0.46, 0.03], [x + 0.08, 0.64, 0.13]], 0.024, rust(0.2, k), { sides: 4, ...I });
      continue;
    }
    K.rod([x, 0.28, 0], [x, 1.78, 0], 0.03, rust(0.5, k), { sides: 4, ends: '', ...I });
    K.turn([x, 1.74, 0], 'y', [[0.03, 0], [0.055, 0.03, IRON[4]], [0.03, 0.07, IRON[3]], [0.07, 0.16, IRON[4]], [0, 0.4, IRON[5]]], { sides: 4, squash: 0.55, ...I, smooth: false });
  }
  for (let k = 0; k < 5; k++) mossy(K, [half * ((k + h1(k, seed, 9)) * 0.38 - 0.96), k % 2 ? 0.29 : 0, k % 2 ? 0.05 : 0.2 * (h1(k, seed, 10) > 0.3 ? 1 : -1)], [0.2 + h1(k, seed, 11) * 0.16, 0.14], seed * 7 + k, k % 2 ? 0.06 : 0.1);
  return pieces(K);
}

/** A grave somebody has come out of: the earth thrown back, the lid split, a spade standing in the heap. */
export function buildOpenGrave(seed) {
  const [K] = trio(seed + 210);
  // Earth heaped round the hole, and its sides going down into the dark.
  const n = 20;
  const edge = (a, t) => { const [c, s] = [Math.cos(a), Math.sin(a)]; const box = 1 / Math.max(Math.abs(c) / 0.5, Math.abs(s) / 1.08); const out = 1 / Math.hypot(c / 1.14, s / 1.84); return box + (out - box) * t; };
  shell(K, n, 5, (i, j) => {
    const a = (i / n) * TAU;
    const [t, y] = [[1, 0], [0.72, 0.24], [0.4, 0.38], [0.12, 0.33], [0, 0.18], [-0.1, 0.03]][j];
    const w = (h1(i % n, seed, j) - 0.5) * (j > 3 ? 0.03 : 0.16);
    const r = edge(a, t + w * 0.6);
    return [Math.cos(a) * r, Math.max(0, y + (y && j < 4 ? w : 0)), Math.sin(a) * r];
  }, null, { stuff: SKIN.EARTH, wrap: true, smooth: 0.2, paint: (i, j) => (j > 4 ? 0x0a0706 : j > 3 ? EARTH[0] : EARTH[2 + Math.floor(h1(i % n, seed, j + 9) * 2.6)]) });
  K.next();
  K.of(SKIN.DARK).face([[-0.5, 0.03, -1.1], [0.5, 0.03, -1.1], [0.5, 0.03, 1.1], [-0.5, 0.03, 1.1]], UP, 0x050507);
  K.of();
  // The box, stove in from inside: half its lid across it, the other half flung on the bank.
  const lid = [[-0.2, -0.95], [0.2, -0.95], [0.33, -0.5], [0.2, 0.9], [-0.2, 0.9], [-0.33, -0.5]];
  for (let k = 0; k < 6; k++) { const [a, b] = [lid[k], lid[(k + 1) % 6]]; K.bar([a[0] * 1.08, 0.08, a[1]], [b[0] * 1.08, 0.08, b[1]], 0.05, 0.1, WOOD[2], { up: UP, stuff: SKIN.WOOD, skip: 'nfa' }); }
  const tooth = [[0.3, -0.06], [0.16, 0.08], [0.06, -0.1], [-0.08, 0.1], [-0.2, -0.04], [-0.3, 0.06]];
  const W = { stuff: SKIN.WOOD };
  K.in([-0.03, 0.15, 0.12], { yaw: 0.12, roll: 0.16, pitch: 0.05 }, () => {
    sawn(K, [...tooth.map(([x, z]) => [x * 0.95, z]).reverse(), [0.19, 0.86], [-0.19, 0.86]], (a, b, d) => [a, d, b], 0, 0.045, WOOD[3], W);
    K.box(-0.15, 0.045, 0.55, 0.15, 0.07, 0.62, IRON[2], { stuff: SKIN.IRON, skip: 'n' });
  });
  K.in([-0.98, 0.52, -0.46], { yaw: 0.4, roll: 0.95, pitch: 0.1 }, () => {
    sawn(K, [...tooth.map(([x, z]) => [x, z + 0.3]), [-0.2, -0.62], [0.2, -0.62]], (a, b, d) => [a, d, b], -0.03, 0.03, WOOD[3], W);
    K.box(-0.2, 0.03, -0.42, 0.2, 0.055, -0.35, IRON[2], { stuff: SKIN.IRON, skip: 'n' });
    sun(K, (u, v, d) => [u, 0.03 + d, -0.08 - v], 0.15, GOLD[3], { deep: 0.015, sides: 10 });
  });
  spoil(K, 1.5, 0.3, [0.72, 1.2], 0.72, seed + 1, { clods: 9 });
  for (let k = 0; k < 7; k++) { const a = k * 0.95 + 1.2; const r = edge(a, 0.5 + h1(k, seed, 30) * 0.4); K.chunk([Math.cos(a) * r, 0.24 + h1(k, seed, 31) * 0.12, Math.sin(a) * r], 0.09 + h1(k, seed, 32) * 0.07, k % 3 === 2 ? STONE[3] : EARTH[3 + (k % 2)], { n: 6, seed: seed * 9 + k, stuff: k % 3 === 2 ? SKIN.STONE : SKIN.EARTH }); }
  // The spade.
  const [a, b] = [[1.42, 0.7, 0.42], [1.1, 1.98, 0.2]];
  K.rod(a, b, 0.032, PALE[2], { sides: 6, ends: '', ...W });
  K.rod([0.94, 1.99, 0.18], [1.26, 2.05, 0.22], 0.03, PALE[3], { sides: 5, ...W });
  const f = unit(sub(a, b));
  const e = (x, l, d = 0) => [a[0] + x + f[0] * l, a[1] + f[1] * l, a[2] + f[2] * l + d];
  K.next();
  for (const s of [-1, 1]) K.of(SKIN.IRON).face([e(-0.15, -0.06), e(0, -0.1, s * 0.03), e(0.15, -0.06), e(0.14, 0.26), e(0, 0.36), e(-0.14, 0.26)], [0, 0, s], s > 0 ? IRON[4] : IRON[3], { rims: [1, 1, 1, 1, 1, 1] });
  K.of();
  deathHead(K, [1.66, 0.62, 1.0], 0.17, 0.6, BONE[3], { jaw: true, roll: 0.2 });
  shank(K, [0.62, 0.36, 1.2], [0.92, 0.28, 0.86], 0.03);
  return pieces(K);
}

/* ------------------------------------------------------------ the bank and the road ------------------------------------------------------------ */

/** The Duke's black coach, the one that carried the sun away, sunk to its axles. `long` along x. */
export function buildCoach() {
  const [K, G] = trio(220);
  const L = { stuff: SKIN.LEATHER };
  const B = { stuff: SKIN.BRASS };
  const BLACK = [0x10121b, 0x1b1e2b, 0x282c3e, 0x3b4058, 0x545a76];
  // The body, tucked in under the seats and spread again at the eaves: half its length and half its width at each height.
  const R = [[0.86, 0.98, 0.6], [1.06, 1.26, 0.8], [1.56, 1.36, 0.88], [1.64, 1.37, 0.89], [2.5, 1.5, 0.9], [2.7, 1.54, 0.9]];
  const side = (y) => { let k = 1; while (k < R.length - 1 && R[k][0] < y) k++; const t = Math.max(0, Math.min(1, (y - R[k - 1][0]) / (R[k][0] - R[k - 1][0]))); return R[k - 1][2] + (R[k][2] - R[k - 1][2]) * t; };
  K.next();
  K.of(SKIN.WOOD);
  for (let k = 1; k < R.length; k++) {
    const [[y0, a0, b0], [y1, a1, b1]] = [R[k - 1], R[k]];
    const c = BLACK[k % 2 ? 1 : 2];
    for (const s of [-1, 1]) {
      K.face([[-a0, y0, s * b0], [a0, y0, s * b0], [a1, y1, s * b1], [-a1, y1, s * b1]], [0, k < 3 ? -0.4 : 0, s], c, { rims: [0, 1, 0, 1] });
      K.face([[s * a0, y0, -b0], [s * a0, y0, b0], [s * a1, y1, b1], [s * a1, y1, -b1]], [s, 0, 0], shade(c, 1.08), { rims: [0, 1, 0, 1] });
    }
  }
  K.of();
  for (const s of [-1, 1]) {
    const f = (x, y, d) => [0.1 + x, y, s * (side(y) + d)];
    const trim = (P, w = 0.035, c = GOLD[3]) => { for (let k = 0; k < P.length - 1; k++) K.bar(f(...P[k], 0.004), f(...P[k + 1], 0.004), w, 0.03, c, { up: [0, 0, s], ...B, skip: 'nfa' }); };
    // The window: velvet drawn half across the dark, in a gilt frame.
    K.next();
    K.of(SKIN.DARK).face([f(-0.92, 1.78, 0.006), f(0.92, 1.78, 0.006), f(0.92, 2.42, 0.006), f(-0.92, 2.42, 0.006)], [0, 0, s], 0x0b0508);
    K.of();
    for (const q of [-1, 1]) K.cloth(5, 3, (i, j) => { const w = [1, 0.86, 0.5, 0.62][j]; return [0.1 + q * (0.91 - (i / 5) * 0.72 * w), 2.41 - (j / 3) * 0.61, s * (side(2.1) + 0.012 + (i % 2) * 0.024)]; }, (i) => VELVET[i % 2 ? 3 : 2], { out: [0, 0, s], thin: 0 });
    trim([[-0.96, 1.74], [0.96, 1.74], [0.96, 2.46], [-0.96, 2.46], [-0.96, 1.74]], 0.075, GOLD[4]);
    trim([[0, 1.74], [0, 2.46]], 0.05);
    // The door's edges, a step under it, the sign on it, and a line of gilt along the waist.
    trim([[-0.5, 1.7], [-0.5, 1.0]]);
    trim([[0.5, 1.7], [0.5, 1.0]]);
    trim([[-1.4, 1.62], [1.2, 1.62]], 0.045);
    trim([[-1.24, 1.07], [1.04, 1.07]], 0.045);
    sun(K, (u, v, d) => f(u * s, 1.34 + v, d), 0.24, GOLD[4], { deep: 0.03, sides: 14, core: BLACK[0] });
    K.box(-0.2, 0.56, s > 0 ? 0.8 : -1.04, 0.4, 0.61, s > 0 ? 1.04 : -0.8, BLACK[4], { stuff: SKIN.IRON });
    K.bar([0.36, 0.6, s * 0.86], [0.34, 0.9, s * 0.66], 0.03, 0.03, BLACK[3], { stuff: SKIN.IRON });
    // A lamp at the fore corner, a post of gilt at each and the plume on it.
    K.in([-1.62, 1.84, s * 0.98], 0, () => G.in([-1.62, 1.84, s * 0.98], 0, () => lantern(K, G, { w: 0.22, h: 0.42, metal: GOLD[2], glass: FLAME, cap: GOLD[3], ring: false, bars: false })));
    for (const x of [-1.38, 1.38]) {
      K.turn([x, 2.86, s * 0.82], 'y', [[0.05, 0], [0.07, 0.03, GOLD[4]], [0.03, 0.08, GOLD[3]], [0.028, 0.44, GOLD[3]], [0.07, 0.5, GOLD[4]], [0.05, 0.56, GOLD[3]]], { sides: 6, ...B });
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + x; const c = [Math.cos(a), 0, Math.sin(a)]; const p = go([x, 3.38, s * 0.82], c, 0.02); strand(K, [p, go(p, [c[0] * 0.1, 0.24, c[2] * 0.1], 1), go(p, [c[0] * 0.2, 0.38, c[2] * 0.2], 1), go(p, [c[0] * 0.3, 0.3, c[2] * 0.3], 1)], 0.13, VELVET[k % 2 ? 4 : 3], c); }
    }
    // Wheels, down to their axles in what the lake left.
    for (const [x, r] of [[1.3, 0.86], [-1.6, 0.64]]) {
      const [cy, z] = [r - 0.25, s * 1.02];
      const low = Math.asin(Math.min(1, cy / r)) / TAU;
      K.turn([x, cy, z], 'z', [[r * 0.84, -0.06], [r, -0.055, IRON[3], SKIN.IRON], [r, 0.055, IRON[4], SKIN.IRON], [r * 0.84, 0.06, WOOD[3]], [r * 0.84, -0.06, WOOD[2]]], { sides: 15, from: -low, to: 0.5 + low, stuff: SKIN.WOOD });
      for (let k = 0; k < 10; k++) {
        const a = ((k + 0.4) / 10) * TAU;
        const e = Math.sin(a) < 0 ? Math.min(r * 0.86, cy / -Math.sin(a)) : r * 0.86;
        K.bar([x + Math.cos(a) * 0.1, cy + Math.sin(a) * 0.1, z], [x + Math.cos(a) * e, cy + Math.sin(a) * e, z], 0.06, 0.07, WOOD[4], { up: Z, to: [0.8, 0.8], stuff: SKIN.WOOD, skip: 'nf' });
      }
      K.turn([x, cy, z], [0, 0, s], [[0.13, -0.1], [0.14, 0.06, WOOD[2], SKIN.WOOD], [0.11, 0.1, GOLD[3]], [0.12, 0.14, GOLD[4]], [0, 0.19, GOLD[5]]], { sides: 8, ...B });
      // The springs, bowed out from the axle to the body.
      K.line([[x, cy + 0.05, s * 0.62], [x + (x > 0 ? 0.42 : -0.3), 0.72, s * 0.62], [x + (x > 0 ? 0.36 : -0.12), 1.12, s * 0.62], [x + (x > 0 ? 0 : 0.36), 1.24, s * 0.68]], 0.045, IRON[3], { sides: 4, stuff: SKIN.IRON });
    }
  }
  for (const [x, r] of [[1.3, 0.86], [-1.6, 0.64]]) K.bar([x, r - 0.25, -0.98], [x, r - 0.25, 0.98], 0.13, 0.13, WOOD[2], { stuff: SKIN.WOOD, skip: 'nf' });
  beam(K, [-2.5, 0.72, 0], [1.5, 0.72, 0], 0.26, 0.16, { color: WOOD[2] });
  // The roof, crowned, with a fringe and a rail on it.
  const roof = (e, y, c, z = e) => [[-1.7 + e, y, -1.02 + z], [1.7 - e, y, -1.02 + z], [1.7 - e, y, 1.02 - z], [-1.7 + e, y, 1.02 - z]];
  const T = [roof(0.12, 2.7), roof(0, 2.76), roof(0, 2.86), roof(0.34, 3.02, 0, 0.26), roof(0.8, 3.12, 0, 0.56)];
  K.next();
  K.of(SKIN.LEATHER);
  for (let k = 1; k < T.length; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const m = lerp3(T[k - 1][i], T[k - 1][j], 0.5); K.face([T[k - 1][i], T[k - 1][j], T[k][j], T[k][i]], [m[0], k === 1 ? -1 : k > 2 ? 3 : 0, m[2]], k === 2 ? GOLD[3] : BLACK[k > 2 ? 3 : 2], { rims: [1, 1, 1, 1], stuff: k === 2 ? SKIN.BRASS : SKIN.LEATHER }); }
  K.face(T[4], UP, BLACK[4]);
  K.of();
  // The box he drove from: a footboard, a seat in velvet with buttons in it; and the pole, broken loose.
  K.hexa([[-2.3, 0.8, -0.72], [-1.32, 0.86, -0.72], [-1.32, 0.86, 0.72], [-2.3, 0.8, 0.72], [-2.3, 1.2, -0.72], [-1.38, 1.2, -0.72], [-1.38, 1.2, 0.72], [-2.3, 1.2, 0.72]], BLACK[2], { skip: 'b', stuff: SKIN.WOOD });
  K.hexa([[-2.72, 0.98, -0.66], [-2.66, 0.94, -0.66], [-2.66, 0.94, 0.66], [-2.72, 0.98, 0.66], [-2.34, 0.78, -0.66], [-2.3, 0.72, -0.66], [-2.3, 0.72, 0.66], [-2.34, 0.78, 0.66]], BLACK[3], { stuff: SKIN.WOOD });
  shell(K, 4, 6, (i, j) => { const [x, z] = [i / 2 - 1, j / 3 - 1]; const e = Math.max(Math.abs(x), Math.abs(z)); return [-1.98 + x * 0.38, 1.2 + 0.26 * (1 - e ** 4) - (i === 2 && j % 2 ? 0.05 : 0), z * 0.68]; }, null, { stuff: SKIN.LEATHER, smooth: 0.7, paint: (i, j) => VELVET[i === 2 && j % 2 ? 1 : 3] });
  K.rod([-1.7, 0.66, 0], [-4.36, 0.2, 0.2], [0.09, 0.055], WOOD[3], { sides: 6, stuff: SKIN.WOOD });
  K.turn([-4.3, 0.22, 0.2], [-1, -0.17, 0.07], [[0.075, 0], [0.085, 0.05, IRON[3]], [0.05, 0.14, IRON[4]], [0, 0.18, IRON[4]]], { sides: 6, stuff: SKIN.IRON });
  K.bar([-3.2, 0.46, -0.62], [-3.08, 0.44, 0.82], 0.08, 0.08, WOOD[3], { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.line([[-3.12 + s * 0.05, 0.4, s * 0.68 + 0.1], [-3.4, 0.05, s * 0.8], [-3.8, 0.03, s * 0.66]], 0.022, WOOD[3], { sides: 4, ...L });
  // Silt lies against it, and weed hangs on what it caught.
  mossy(K, [1.3, 0.0, 1.02], [0.62, 0.3], 3, 0.16);
  mossy(K, [-1.6, 0.0, -1.02], [0.5, 0.28], 4, 0.14);
  mossy(K, [0.6, 3.1, 0.2], [0.44, 0.3], 5, 0.07);
  for (let k = 0; k < 7; k++) { const x = -1.1 + h1(k, 220) * 2.4; const s = k % 2 ? 1 : -1; const l = 0.3 + h1(k, 220, 1) * 0.5; strand(K, [[x, 2.86, s * 1.03], [x + 0.03, 2.86 - l * 0.5, s * 1.05], [x - 0.02, 2.86 - l, s * 1.03]], 0.07, MOSS[2 + (k % 2)], [0, 0, s], { back: false }); }
  return pieces(K, G);
}

/** A rowing boat with its bottom out, drawn up and never gone back for. */
export function buildWreck(seed) {
  const [K] = trio(seed + 230);
  const W = { stuff: SKIN.WOOD };
  // Half its width and its keel at t along it (-1 to 1), and a point on its side, v from the keel up.
  const at = (s, v, t, inn = 0) => {
    const w = Math.sqrt(Math.max(0.0, 1 - Math.abs(t) ** 2.4));
    const a = v * 1.5;
    return [s * Math.sin(a) * (0.86 * w - inn), 0.88 - Math.cos(a) * (0.86 * (0.5 + 0.5 * w) - inn) + Math.abs(t) ** 3 * 0.14 * v, t * 2.16];
  };
  const [n, rows] = [10, 5];
  const gone = (s, r, k) => (s > 0 && r < 4 && k > 4 + (r % 2) && k < 8 && h1(k, seed, r) > 0.12) || (s < 0 && ((r === 3 && k === 3 + (seed % 3)) || (r === 4 && k > 5 && k < 8) || (r < 3 && r > 0 && k > 1 && k < 4 + (r % 2))));
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++) {
    K.next();
    const c = pick([PALE[1], PALE[2], mix(PALE[1], WOOD[3], 0.5), PALE[1]], r, seed, s + 4);
    for (let k = 0; k < n; k++) {
      if (gone(s, r, k)) continue;
      const [t0, t1] = [(k / n) * 2 - 1, ((k + 1) / n) * 2 - 1];
      const green = h1(k, seed, r * 2 + s + 20) > 0.76 ? mix(c, MOSS[3], 0.6) : c;
      const [a, b] = [r / rows, (r + 1) / rows];
      // Each strake laps the one under it.
      const lap = (v, t, e) => { const p = at(s, v, t); return [p[0] + s * e, p[1], p[2]]; };
      const P = [lap(a, t0, 0.022), lap(a, t1, 0.022), lap(b, t1, 0), lap(b, t0, 0)];
      const out = [s * Math.sin((a + b) * 0.75), -Math.cos((a + b) * 0.75), 0];
      const end = [k === 0 || gone(s, r, k - 1) ? 1 : 0, k === n - 1 || gone(s, r, k + 1) ? 1 : 0];
      K.of(SKIN.WOOD, Z).face(P, out, green, { rims: [1, end[1], 1, end[0]] });
      K.face([at(s, a, t0, 0.02), at(s, a, t1, 0.02), at(s, b, t1, 0.02), at(s, b, t0, 0.02)], go([0, 0, 0], out, -1), shade(c, 0.78), { rims: [1, end[1], 1, end[0]] });
    }
  }
  K.of();
  // Ribs, keel, gunwales, stems.
  for (let k = 1; k < 9; k++) for (const s of [-1, 1]) K.line([0.02, 0.35, 0.68, 1].map((v) => at(s, v, (k / 9) * 2 - 1, 0.045)), 0.03, PALE[k % 2 ? 1 : 0], { sides: 4, ...W, ends: false });
  K.line(steps(8, (t) => { const p = at(1, 0, t * 2 - 1); return [0, Math.max(0.02, p[1] - 0.02), p[2]]; }), 0.045, PALE[0], { sides: 4, ...W });
  for (const s of [-1, 1]) K.line(steps(10, (t) => { const p = at(s, 1, t * 2 - 1); return [p[0] + s * 0.015, p[1] + 0.02, p[2]]; }), 0.036, PALE[3], { sides: 4, ...W });
  for (const s of [-1, 1]) K.bar([0, 0.42, s * 2.12], [0, 1.1, s * 2.18], 0.07, 0.1, PALE[2], { up: Z, ...W });
  // Two thwarts, one of them down at an end; the oar nobody took.
  for (const [z, d] of [[-0.8, 0], [0.3, seed % 2 ? 0.3 : -0.3]]) K.in([0, 0.68, z], { roll: d, yaw: d * 0.4 }, () => K.box(-0.7, -0.025, -0.13, 0.7, 0.025, 0.13, PALE[2], { ...W, skip: '' }));
  K.rod([0.5, 0.94, -1.2], [-0.3, 1.0, 0.98], 0.03, PALE[4], { sides: 5, ...W });
  K.hexa([[-0.37, 0.985, 0.94], [-0.23, 0.985, 0.98], [-0.23, 1.01, 0.98], [-0.37, 1.01, 0.94], [-0.52, 0.99, 1.42], [-0.36, 0.99, 1.47], [-0.36, 1.012, 1.47], [-0.52, 1.012, 1.42]], PALE[4], W);
  mossy(K, [-0.2, 0.1, 0.5], [0.34, 0.6], seed, 0.08);
  for (let k = 0; k < 4; k++) mossy(K, [k % 2 ? 0.42 : -0.42, 0, -1.2 + k * 0.7], [0.3, 0.5], seed * 3 + k, 0.13);
  return pieces(K);
}

/** Reeds and a lily or two at a waterside. */
export function buildReeds(seed) {
  const [K] = trio(seed + 240);
  mossy(K, [0, 0, 0], [0.72, 0.62], seed, 0.12);
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    const o = 0.1 + h1(k, seed) * 0.6;
    const h = 0.8 + h1(k, seed, 1) * 1.1;
    const at = (r, y, b = 0) => [Math.cos(a) * o + Math.cos(a + b) * r, y, Math.sin(a) * o + Math.sin(a + b) * r];
    const c = MOSS[3 + (k % 2)];
    K.line([at(0, 0), at(0.06, h * 0.5), at(0.24, h)], (t) => 0.03 - t * 0.014, shade(c, 0.9), { sides: 3, stuff: SKIN.LEAF, ends: false });
    // Two blades from its foot, one of them broken over.
    for (const [q, b, l] of [[0, 0.7, 0.82], [1, -1.2, 0.62]]) {
      const bent = h1(k, seed, 5 + q) > 0.6;
      strand(K, [at(0.02, 0, b), at(0.08, h * l * 0.5, b), at(bent ? 0.3 : 0.2, h * l * (bent ? 0.78 : 0.86), b), at(bent ? 0.52 : 0.36, h * l * (bent ? 0.5 : 1), b)], 0.08, k % 4 === 1 ? PALE[3] : MOSS[4 - q], [Math.cos(a + b), 0.3, Math.sin(a + b)]);
    }
    if (k % 3 === 0) K.turn(at(0.23, h - 0.06), unit([Math.cos(a) * 0.16, 1, Math.sin(a) * 0.16]), [[0.012, 0], [0.042, 0.03, 0x4a2e1c], [0.046, 0.22, 0x5a3a22], [0.012, 0.27, 0x4a2e1c], [0, 0.4, PALE[3]]], { sides: 6, stuff: SKIN.ROPE });
  }
  // A lily and its pads.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + seed;
    const [x, z, r] = [Math.cos(a) * 0.66, Math.sin(a) * 0.6, 0.2 + h1(k, seed, 8) * 0.06];
    K.next();
    K.of(SKIN.LEAF).face([[x, 0.05, z], ...steps(7, (t) => [x + Math.cos(a + 0.3 + t * 5.6) * r, 0.045, z + Math.sin(a + 0.3 + t * 5.6) * r])], UP, MOSS[3 + (k % 2)]);
    if (k === 0) for (let q = 0; q < 7; q++) { const b = q * 0.9; const p = (d, y, w) => [x + Math.cos(b + w) * d, y, z + Math.sin(b + w) * d]; K.face([p(0.01, 0.06, 0), p(0.07, 0.12, -0.4), p(0.13, q % 2 ? 0.15 : 0.11, 0), p(0.07, 0.12, 0.4)], [-Math.cos(b) * 0.4, 1, -Math.sin(b) * 0.4], LINEN[q % 2 ? 5 : 4]); }
    K.of();
  }
  return pieces(K);
}
