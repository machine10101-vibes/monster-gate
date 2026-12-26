import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { trio, block, lash } from './dwarfKit.js';
import { outline } from './cutKit.js';
import { longBone } from './boneKit.js';
import { TAU, UP, along, between, blobby, cross, go, lerp3, limb, noise3, polar, ribbon, shell, stonesRound, sub, unit } from './formKit.js';
import { carcass, fang, horn } from './dragonBones.js';
import { ROPE_C, shield, sword, wheel } from './furnish.js';
import { feather } from './tribeKit.js';
import { BARK, BONE, CLAY, MOSS, OCHRE, ROCK, SOOT, STONES, beastSkull, bole, boulder, dun, eye, litter, menhir, patch, straws, stroke, trunk, wool } from './foldKit.js';

/**
 * What stands in the Titan's Fold (src/world/titanFold.js): a one-eyed giant's household, all of it built to a giant's
 * measure out of whole trees, boulders and hides. Every piece is shaped by its seed alone.
 */

const HIDE = { lo: 0x5a3c24, mid: 0x7a5636, hi: 0x9a7048, bare: 0xb8926a };
const FLEECE = [0xa8987a, 0xf0e6cc];
const BROWN = [0x6a5844, 0xa89478];
const IRON = { lo: 0x565a62, hi: 0x8a8f98 };
const COPPER = { soot: 0x33241c, lo: 0x6e3c22, mid: 0x8c4e2c, hi: 0xac683a };
const GOLD = [0xb07a1c, 0xe0b040, 0xffe08a];
const MEAT = { lo: 0x6a1a18, mid: 0x9c2c24, hi: 0xbe4436, fat: 0xe6d4b4 };
const EMBER = [0xb03208, 0xff6a14, 0xffb03a];

const three = (P, v) => (v < 0.5 ? mix(P.lo, P.mid, clamp(v * 2, 0, 1)) : mix(P.mid, P.hi, clamp(v * 2 - 1, 0, 1)));
const lerp = (a, b, t) => a + (b - a) * t;

/** Broken stones round the foot of something, moss on a few of them. */
const footing = (K, r, n, size, seed, o) => stonesRound(K, r, n, size, [...STONES, 0x6a7046], seed, o);

/** A shoulder of dun rock that stands out of the wall in beds, moss on its ledges. Its back is to -z. */
export function buildFoldOutcrop(seed) {
  const [K] = trio(seed);
  const h = (i) => hash3(seed, i, 1, 689);
  const tall = [3.4, 3.9, 3.5, 5.4, 3.4, 3.9][(seed - 1) % 6];
  const s = h(1) > 0.5 ? 1 : -1;
  const back = -0.5;
  boulder(K, [s * 0.3, tall * 0.42, -0.32], [1.62 - tall * 0.05, tall * 0.74, 1.14], seed * 41 + 1, { cuts: 24, beds: 3 + (tall > 5 ? 2 : 0), moss: 0.7, back, flat: 0.76 });
  boulder(K, [-s * 0.98, tall * (0.2 + h(2) * 0.1), -0.18], [1.16, tall * 0.36, 1.06], seed * 41 + 2, { cuts: 20, beds: 2, moss: 0.62, back, flat: 0.66 });
  boulder(K, [s * 1.26, tall * 0.12, -0.1], [0.92, tall * (0.2 + h(3) * 0.1), 0.94], seed * 41 + 3, { cuts: 16, beds: 1, moss: 0.4, back, flat: 0.7 });
  for (let k = 0; k < 4; k++) {
    const r = 0.16 + hash3(seed, k, 2, 689) * 0.14;
    K.chunk([lerp(-1.7, 1.7, (k + hash3(seed, k, 3, 689)) / 4), r * 0.5, 0.82 + hash3(seed, k, 4, 689) * 0.16], [r * 1.2, r * 0.8, r], STONES[k % STONES.length], { n: 8, seed: seed * 9 + k, stuff: SKIN.STONE });
  }
  return pieces(K);
}

/** Creepers that come down through the mesa, small pale flowers on them. They hang from y 0, their back to -z. */
export function buildCreepers(seed) {
  const [K] = trio(seed);
  K.foot = 1;
  const n = 7;
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 690);
    const x = ((k + 0.5 + (h(1) - 0.5) * 0.7) / n - 0.5) * 1.5;
    const len = k % 3 === 1 ? 2.7 + h(2) * 0.75 : 1.2 + h(2) * 1.3;
    const at = (t) => [x + Math.sin(t * 4 + k * 2) * 0.13 * t + (h(3) - 0.5) * 0.3 * t, 0.06 - t * len, 0.03 + Math.sin(Math.min(1, t * 4) * 1.5) * (0.07 + h(4) * 0.08) + Math.sin(t * 9 + k) * 0.02];
    K.line(along(at, 6), (t) => 0.036 * (1 - t * 0.7), (t) => mix(0x4c4028, 0x5c6a34, t), { sides: 3, stuff: SKIN.ROUGH, ends: false });
    const leaves = Math.round(len * 5);
    K.of(SKIN.LEAF);
    for (let q = 0; q < leaves; q++) {
      const t = (q + 0.6) / leaves;
      const p = at(t);
      const side = q % 2 ? 1 : -1;
      const l = (0.2 + hash3(k, q, seed, 691) * 0.09) * (1 - t * 0.35);
      const tone = mix(0x4c5a30, 0x84944a, clamp(hash3(k, q, seed, 692) * 0.7 + t * 0.3, 0, 1));
      K.next().leaf({ at: p, yaw: Math.PI / 2 - side * (0.55 + hash3(q, k, seed, 693) * 0.5), up: 0.15, down: -1.15, len: l, w: [l * 0.42, l * 0.72], color: (u) => shade(tone, 0.8 + u * 0.35), fold: 0.3, point: true, under: false });
    }
    // A flower or two, nodding.
    for (let q = 0; q < 2; q++) {
      if (hash3(k, q, seed, 694) < 0.35) continue;
      const p = go(at(0.35 + q * 0.4), [0, 0, 1], 0.07);
      K.next().bloom(p[0], p[1], p[2], { petals: 5, len: 0.085, w: [0.05, 0.06], color: 0xe8dcb0, heart: 0xd8a83a, up: 0.5, down: 0.1, yaw: k, hw: 0.018, hh: 0.03 });
    }
    K.of();
  }
  return pieces(K);
}

/** What is left of something bigger than the giants, half sunk in the floor. Along x, its neck to +x. */
export function buildTitanRibs(seed) {
  const [K] = trio(seed);
  carcass(K, seed, BONE);
  K.of(SKIN.EARTH);
  for (let k = 0; k < 6; k++) K.next().mound(-4.1 + k * 1.6, (hash3(k, 1, seed, 695) - 0.5) * 2.4, [1.0 + hash3(k, 2, seed, 695) * 0.35, 0.72], 0.26, [0x7c6a52, 0x6c5c46, 0x887660], { seed: seed + k, rings: 2, sides: 9 });
  K.of();
  footing(K, 1, 9, 0.2, seed, { squash: 1.8, spread: 2.2 });
  return pieces(K);
}

/** A standing stone with the fold's mark, a great eye that sees whoever comes: clay and ochre rings, a skull and a bowl of paint at its foot. Faces +z. */
export function buildEyeStone(seed, tall = 8) {
  const [K, G] = trio(seed * 17 + 3);
  const h = (k) => hash3(k, seed, 1, 696);
  const H = tall;
  const stone = menhir(K, seed * 3 + 1, { tall, w: 1.02 + tall * 0.02, d: 0.92, taper: 0.045, lean: 0.03, crown: 1.0, beds: [H * (0.17 + h(1) * 0.05), H * 0.88], moss: 0.6 });
  stone.skirt(H * 0.24);
  stone.daub(H * 0.288, H * 0.312, CLAY, 0.02);
  stone.daub(H * 0.33, H * 0.352, CLAY, -0.02);
  stone.daub(H * 0.39, H * 0.424, OCHRE, 0.015);
  eye(K, G, (x, y, l) => stone.front(x, y + H * 0.7, l), [0, 0.03, 1], 0.66, { rays: 14, seed });
  // Hands laid on it in ochre, under the eye.
  for (let k = 0; k < 2; k++) hand(K, (x, y, l) => stone.front(x + (k ? 0.36 : -0.34), y + H * (0.5 + h(5 + k) * 0.03), l), 0.42, k ? OCHRE : 0x8a3418, (h(7 + k) - 0.5) * 0.6);
  // A shard that has come off its shoulder, leaned back against it.
  K.in([h(3) > 0.5 ? 1.0 : -1.0, 0, -0.35], { roll: h(3) > 0.5 ? 0.14 : -0.14, yaw: h(4) }, () => menhir(K, seed * 3 + 2, { tall: H * 0.3, w: 0.42, d: 0.36, sides: 6, crown: 0.5, moss: 0 }));
  footing(K, 1.32, 9, 0.32, seed, { squash: 0.9 });
  K.in([-0.74, 0, 1.42], { yaw: -0.3, roll: 0.06 }, () => beastSkull(K, 0.74, { seed, horns: 0.62 }));
  bowl(K, [0.72, 0, 1.5], 0.3, OCHRE);
  return pieces(K, G);
}

/** An open hand in paint, `s` from wrist to finger's end, about (0, 0) of `at`. */
function hand(K, at, s, color, turn = 0) {
  const [c, q] = [Math.cos(turn), Math.sin(turn)];
  const to = (x, y, l) => at((x * c - y * q) * s, (x * q + y * c) * s, l);
  patch(K, to, [0, 0, 1], [[-0.2, -0.34], [0.18, -0.34], [0.24, -0.02], [0.12, 0.1], [-0.16, 0.1], [-0.25, -0.06]], color, 0.025);
  for (const [x, y, u, v] of [[-0.15, 0.08, -0.25, 0.48], [-0.04, 0.1, -0.07, 0.62], [0.06, 0.09, 0.1, 0.58], [0.14, 0.05, 0.25, 0.42], [0.2, -0.16, 0.48, 0.1]]) stroke(K, to, [0, 0, 1], [[x, y], [(x + u) / 2, (y + v) / 2], [u, v]], (t) => s * 0.05 * (1 - t * 0.35), color, 0.025);
}

/** A clay bowl on the ground at p, `fill` in it. */
function bowl(K, p, r, fill) {
  K.turn(p, 'y', [[r * 0.5, 0], [r * 0.92, r * 0.36, 0xa87a52, SKIN.CLAY], [r, r * 0.72, 0xb88a5e, SKIN.CLAY], [r * 0.86, r * 0.74, 0xc49a6c, SKIN.CLAY], [r * 0.8, r * 0.56, 0x8a5c3c, SKIN.CLAY], [0, r * 0.52, fill, SKIN.CLAY]], { sides: 10 });
}

/** A beast of the herd, running to +x (`way` -1: to -x), as a hunter's brush would have it; `s` from chest to rump. */
function runner(K, at, x, y, s, color, way = 1) {
  const to = (u, v, l) => at(x + u * s * way, y + v * s, l);
  const Z = [0, 0, 1];
  patch(K, to, Z, [[-0.62, 0.02], [-0.3, -0.1], [0.05, -0.07], [0.35, -0.14], [0.6, 0.0], [0.66, 0.24], [0.42, 0.42], [0.15, 0.4], [-0.12, 0.26], [-0.45, 0.28], [-0.64, 0.18]], color);
  patch(K, to, Z, [[0.52, 0.14], [0.72, 0.1], [1.0, 0.04], [1.05, 0.13], [0.86, 0.32], [0.58, 0.36]], color);
  for (const [a, b, c, d, e, f] of [[-0.55, 0.06, -0.78, -0.2, -1.02, -0.5], [-0.4, 0, -0.36, -0.3, -0.62, -0.56], [0.36, -0.04, 0.5, -0.32, 0.36, -0.56], [0.5, 0.02, 0.8, -0.22, 0.98, -0.44]]) stroke(K, to, Z, [[a, b], [c, d], [e, f]], (t) => s * 0.075 * (1 - t * 0.62), color);
  for (const k of [0, 1]) stroke(K, to, Z, [[0.8 - k * 0.12, 0.28], [0.98 - k * 0.14, 0.46], [0.92 - k * 0.16, 0.7]], (t) => s * 0.035 * (1 - t * 0.7), shade(color, 0.7), 0.03);
  stroke(K, to, Z, [[-0.6, 0.18], [-0.82, 0.3], [-1.0, 0.2]], (t) => s * 0.025, color);
}

/** One of the giants in paint, `s` tall, its feet at (x, y): one eye, a club over its shoulder. */
function giant(K, at, x, y, s, color) {
  const to = (u, v, l) => at(x + u * s, y + v * s, l);
  const Z = [0, 0, 1];
  patch(K, to, Z, [[-0.08, 0.36], [0.08, 0.36], [0.17, 0.66], [0.1, 0.72], [-0.1, 0.72], [-0.17, 0.66]], color);
  for (const e of [-1, 1]) stroke(K, to, Z, [[e * 0.05, 0.4], [e * 0.13, 0.2], [e * 0.12, 0], [e * 0.2, 0]], (t) => s * 0.042 * (1 - t * 0.45), color);
  stroke(K, to, Z, [[-0.13, 0.67], [-0.27, 0.54], [-0.34, 0.68]], (t) => s * 0.034 * (1 - t * 0.4), color);
  stroke(K, to, Z, [[0.13, 0.67], [0.25, 0.6], [0.3, 0.74]], (t) => s * 0.034 * (1 - t * 0.4), color);
  stroke(K, to, Z, [[0.26, 0.62], [0.36, 0.88], [0.46, 1.1]], (t) => s * (0.022 + t * 0.05), shade(color, 0.8), 0.026);
  const ring = Array.from({ length: 9 }, (_, k) => [Math.cos((k / 9) * TAU) * 0.105, 0.83 + Math.sin((k / 9) * TAU) * 0.11]);
  patch(K, to, Z, ring, color);
  patch(K, to, Z, [[-0.055, 0.84], [0, 0.805], [0.055, 0.84], [0, 0.875]], 0xffc83a, 0.034);
}

/** A slab of the wall smoothed with plaster and painted on: the herd and the hunt (odd seeds), the giants and their hands (even). Its back is to -z. */
export function buildPaintedWall(seed) {
  const [K, G] = trio(seed * 19 + 4);
  K.footHigh = 0.9;
  const h = (i, j, s = 1) => hash3(i, j, seed + s * 40, 697);
  const [W, H, Zf] = [2.86, 3.86, 0.34];
  // The slab: its front broken in shelves, its sides turned back into the rock.
  const [nu, nv] = [14, 9];
  const at = (i, j) => {
    const [a, b] = [Math.max(1, Math.min(nu - 1, i)), Math.min(nv - 1, j)];
    const back = i === 0 || i === nu || j === nv;
    const rim = a === 1 || a === nu - 1 || b === nv - 1;
    const u = ((a - 1) / (nu - 2)) * 2 - 1;
    const v = b / (nv - 1);
    return [u * (W - (rim ? h(a, b) * 0.26 : 0)) * (back ? 1.0 : 0.985), v * H - (b === nv - 1 ? h(a, 7) * 0.34 : 0), back ? -0.12 : rim ? 0.12 + h(a, b, 2) * 0.16 : Zf - 0.1 + noise3(u * 3 + 5, v * 4, 2, seed) * 0.16];
  };
  shell(K, nu, nv, at, null, { side: -1, smooth: 0.25, stuff: SKIN.STONE, paint: (i, j, p) => dun(p, j >= nv - 1 ? 1 : 0.1, seed, 0.45 + (j < 2 ? 0.7 : 0)) });
  // The plaster, chipped back along its edge, and where it has come away.
  const [cx, cy] = [0, 2.02];
  const hem = 26;
  const edge = (i, k) => {
    const q = (i / hem) * TAU;
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const r = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -0.2 * (0.9 + h(i % hem, 3) * 0.13);
    return [cx + c * r * 2.5 * k, cy + s * r * 1.55 * k];
  };
  const plaster = (p) => mix(0xa8906c, 0xd2bf9a, clamp(noise3(p[0] * 0.9 + 4, p[1] * 0.9, 1, seed + 3) * 1.5 - 0.2, 0, 1));
  const rings = [1.02, 1, 0.72, 0.36, 0];
  shell(K, hem, rings.length - 1, (i, j) => [...edge(((i % hem) + hem) % hem, rings[j]), j ? Zf + 0.1 : Zf - 0.05], null, { wrap: true, side: -1, smooth: 0, stuff: SKIN.PLASTER, paint: (i, j, p) => (j ? plaster(p) : 0x8a7354) });
  const on = (x, y, l) => [x, y, Zf + 0.1 + l];
  const Z = [0, 0, 1];
  for (let k = 0; k < 4; k++) {
    const [x, y] = [(h(k, 11) - 0.5) * 4.2, k % 2 ? 0.95 + h(k, 12) * 0.3 : 3 + h(k, 12) * 0.2];
    patch(K, on, Z, outline(x, y, 0.16 + h(k, 13) * 0.14, 7, seed + k, 0.5), k % 2 ? 0x7d6f5f : 0x8f7a5a, 0.008, SKIN.STONE);
  }
  if (seed % 2) {
    runner(K, on, -1.28, 1.36, 0.86, OCHRE);
    runner(K, on, 0.42, 0.98, 0.74, 0x7a2e18);
    runner(K, on, 0.3, 2.16, 0.68, OCHRE);
    giant(K, on, 1.72, 0.72, 1.62, SOOT);
    // Spears the brush has set flying.
    for (let k = 0; k < 3; k++) stroke(K, on, Z, [[1.0 - k * 0.12, 2.62 + k * 0.2], [0.72 - k * 0.12, 2.66 + k * 0.2], [0.42 - k * 0.12, 2.62 + k * 0.2]], (t) => 0.018 + (t > 0.7 ? 0.02 * (1 - t) * 3 : 0), SOOT);
  } else {
    giant(K, on, -1.68, 0.74, 1.66, SOOT);
    giant(K, on, -0.5, 0.62, 1.56, OCHRE);
    runner(K, on, 1.2, 1.12, 0.92, 0x7a2e18);
    hand(K, (x, y, l) => on(x + 0.72, y + 2.62, l), 0.78, OCHRE, -0.12);
    hand(K, (x, y, l) => on(x + 1.66, y + 2.7, l), 0.74, 0x9a3c1c, 0.16);
  }
  eye(K, G, (x, y, l) => on(x + (seed % 2 ? -1.42 : -1.1), y + 2.94, l), Z, 0.34, { rays: 12, seed });
  footing(K, 2.5, 7, 0.26, seed, { from: 0.12, turn: Math.PI - 0.24, squash: 0.12, spread: 0.1, at: [0, 0, 0.18] });
  return pieces(K, G);
}

/** Boulders rolled together and left, the moss long on them. */
export function buildBoulderHeap(seed) {
  const [K] = trio(seed * 23 + 5);
  K.footHigh = 0.9;
  const h = (k, i) => hash3(k, i, seed, 698);
  const turn = seed * 1.3;
  for (let k = 0; k < 4; k++) {
    const a = turn + (k / 4) * TAU + (h(k, 1) - 0.5) * 0.5;
    const r = 0.78 + h(k, 2) * 0.16;
    const o = 0.86 + h(k, 3) * 0.12;
    boulder(K, [Math.cos(a) * o, r * 0.62, Math.sin(a) * o * 0.86], [r, r * (0.86 + h(k, 4) * 0.2), r * 0.94], seed * 7 + k, { moss: 0.5 });
  }
  boulder(K, [(h(5, 1) - 0.5) * 0.4, 1.42, (h(5, 2) - 0.5) * 0.3], [0.86, 0.7, 0.78], seed * 7 + 5, { moss: 0.6 });
  boulder(K, [0.18 * (seed % 2 ? 1 : -1), 2.1, 0.06], [0.54, 0.46, 0.5], seed * 7 + 6, { moss: 0.7, cuts: 12, beds: 0 });
  footing(K, 1.64, 8, 0.26, seed, { spread: 0.2 });
  return pieces(K);
}
/** One boulder, half sunk, a broken piece or two of it lying by. */
export function buildBoulder(seed) {
  const [K] = trio(seed * 29 + 6);
  K.footHigh = 0.8;
  const h = (i) => hash3(i, seed, 1, 699);
  boulder(K, [0, 0.72, 0], [1.24, 1.2, 1.18], seed * 11 + 1, { moss: 0.55, cuts: 20, beds: 3 });
  for (let k = 0; k < 2; k++) {
    const a = h(1) * TAU + k * 2.2;
    boulder(K, [Math.cos(a) * 1.12, 0.17, Math.sin(a) * 1.12], [0.34 - k * 0.07, 0.3 - k * 0.06, 0.3], seed * 11 + 2 + k, { moss: 0.3, cuts: 11, beds: 0 });
  }
  footing(K, 1.2, 4, 0.15, seed, {});
  return pieces(K);
}

/** A length of the sheep fence: split trunks lashed to posts, wool caught on them. Along x. */
export function buildHurdle(seed) {
  const [K] = trio(seed * 31 + 7);
  const h = (k, i) => hash3(k, i, seed, 700);
  for (const s of [-1, 1]) trunk(K, [s * 1.92, 0, 0], [s * (1.92 + (h(1, s + 2) - 0.5) * 0.16), 2.98 + h(2, s + 2) * 0.12, (h(3, s + 2) - 0.5) * 0.12], 0.27, seed * 5 + s, { ends: 'b', knots: 1 });
  trunk(K, [-1.7, 0.16, -0.3], [1.72, 2.66, -0.31], 0.13, seed * 5 + 4, { sides: 8, bow: 0.08, step: 1 });
  for (let k = 0; k < 3; k++) {
    const y = 0.72 + k * 0.82;
    const [a, b] = [[-2.42 - h(k, 4) * 0.1, y + (h(k, 5) - 0.5) * 0.2, 0.26], [2.42 + h(k, 6) * 0.1, y + (h(k, 7) - 0.5) * 0.2, 0.26]];
    const at = trunk(K, a, b, 0.2, seed * 5 + 7 + k, { r1: 0.165, sides: 8, bow: (h(k, 8) - 0.5) * 0.16, knots: k === 1 ? 2 : 1, step: 0.8 });
    // Bound crosswise over the post.
    for (const s of [-1, 1]) {
      const p = at(0.5 + (s * 1.92) / (b[0] - a[0]));
      for (const e of [-1, 1]) K.line([[p[0] - 0.3, p[1] + e * 0.26, 0.04], [p[0] - 0.2, p[1] + e * 0.19, 0.42], [p[0], p[1], 0.51], [p[0] + 0.2, p[1] - e * 0.19, 0.42], [p[0] + 0.3, p[1] - e * 0.26, 0.04]], 0.045, shade(ROPE_C, e > 0 ? 1 : 0.88), { sides: 4, ends: false });
    }
    for (let q = 0; q < 2; q++) tuft(K, go(at(0.2 + q * 0.42 + h(k, 9 + q) * 0.16), [0, 0, 1], 0.17), 0.13 + h(k, 11 + q) * 0.07, seed + k * 3 + q);
  }
  return pieces(K);
}
/** A lock of wool pulled out on a splinter, hanging. */
function tuft(K, p, s, seed) {
  for (let k = 0; k < 4; k++) {
    const h = (i) => hash3(k, seed, i, 701);
    const c = go(p, [(h(1) - 0.5) * s * 1.6, -k * s * 0.5, (h(2) - 0.2) * s * 0.4], 1);
    blobby(K, c, [s * (0.95 - k * 0.14), s * (0.62 + h(3) * 0.2), s * 0.62], null, { sides: 6, rows: 4, stuff: SKIN.PLASTER, paint: (i, j) => mix(FLEECE[0], FLEECE[1], 0.3 + j * 0.17) });
  }
}

/** A trough hollowed out of one log and set on two short ones, hay and turnips in it. Along x. */
export function buildTrough(seed) {
  const [K] = trio(seed * 37 + 8);
  const [L, R, y] = [1.8, 0.78, 0.92];
  for (const s of [-1, 1]) trunk(K, [s * 1.14, 0.15, -0.86], [s * 1.14, 0.15, 0.86], 0.17, seed + s, { sides: 8, step: 1 });
  // The outside of the log, bark on it, its belly hewn flat.
  const n = 12;
  const nu = 6;
  const q = (j) => Math.PI + (j / n) * Math.PI;
  const out = (i, j) => {
    const a = q(j);
    const r = R * (j % 2 ? 1.04 : 0.95) * (0.97 + hash3(i, j, seed, 702) * 0.06);
    return [lerp(-L, L, i / nu), Math.max(0.29, y + Math.sin(a) * r * 0.86), Math.cos(a) * r];
  };
  shell(K, nu, n, out, null, { stuff: SKIN.ROUGH, smooth: 0.5, side: -1, paint: (i, j) => mix(BARK.lo, BARK.hi, clamp((j % 2 ? 0.6 : 0.15) + (hash3(i, j, seed, 703) - 0.5) * 0.6, 0, 1)) });
  // Its lips, its hollow, and its two ends.
  const l = L - 0.26;
  for (const s of [-1, 1]) {
    K.next().of(SKIN.WOOD, 'x');
    K.face([[-L, y, s * R], [L, y, s * R], [L, y, s * 0.58], [-L, y, s * 0.58]], UP, 0xb48a56, { rims: [1, 1, 1, 1] });
    K.face([[s * L, y, -0.58], [s * L, y, 0.58], [s * l, y, 0.58], [s * l, y, -0.58]], UP, 0xb48a56, { rims: [1, 1, 1, 1] });
    K.face([...Array.from({ length: n + 1 }, (_, j) => out(s < 0 ? 0 : nu, j))], [s, 0, 0], BARK.cut, { stuff: SKIN.END });
    K.of(SKIN.WOOD, 'x');
    K.face([[-l, y, s * 0.58], [l, y, s * 0.58], [l, y - 0.22, s * 0.5], [-l, y - 0.22, s * 0.5]], [0, 0, -s], 0x7a5636);
    K.face([[s * l, y, -0.58], [s * l, y, 0.58], [s * l, y - 0.22, 0.5], [s * l, y - 0.22, -0.5]], [-s, 0, 0], 0x7a5636);
  }
  litter(K, 9, 5, (i, j) => [lerp(-l, l, i / 9), y - 0.16 + (i % 9 && j % 5 ? 0.1 + hash3(i, j, seed, 704) * 0.17 : 0), lerp(-0.53, 0.53, j / 5)], seed);
  straws(K, 60, (h) => [[lerp(-l, l, h(1)), y - 0.02 + h(2) * 0.08, lerp(-0.62, 0.62, h(3))]], seed, { up: 0.5, long: 0.36 });
  for (let k = 0; k < 7; k++) turnip(K, [-1.3 + k * 0.43, y + 0.02, (hash3(k, 1, seed, 706) - 0.5) * 0.62], 0.15 + hash3(k, 2, seed, 706) * 0.04, seed + k);
  return pieces(K);
}
/** A turnip lying where it was thrown, a stub of green on it. */
function turnip(K, c, r, seed) {
  const lean = hash3(seed, 1, 1, 707) * TAU;
  K.in(c, { yaw: lean, pitch: 0.5 + hash3(seed, 2, 1, 707) * 0.8 }, () => {
    K.turn([0, 0, 0], 'y', [[0, -r * 1.7], [r * 0.2, -r * 1.05, 0xd8cab0, SKIN.CLAY], [r * 0.86, -r * 0.42, 0xe8d8c4, SKIN.CLAY], [r, r * 0.12, 0xe8d8c4, SKIN.CLAY], [r * 0.76, r * 0.62, 0x8a4a78, SKIN.CLAY], [0, r * 0.76, 0x743c66, SKIN.CLAY]], { sides: 8 });
    K.of(SKIN.LEAF);
    for (let k = 0; k < 3; k++) K.next().leaf({ at: [0, r * 0.7, 0], yaw: k * 2.1, up: 1.2, down: 0.5, len: r * 1.3, w: [r * 0.26, r * 0.5], color: 0x6c7c3a, point: true });
    K.of();
  });
}

/** One of the giants' rams, as big as a cart, asleep in the straw with its horns round its ears. Along x, its head to +x. */
export function buildGiantRam(seed) {
  const [K] = trio(seed * 41 + 9);
  K.footHigh = 0.7;
  const face = { lo: 0x2e2622, mid: 0x4a3c32, hi: 0x6a5848 };
  const breath = 0.02 * seed;
  const [nu, nv] = [17, 12];
  // The fleece: a barrel laid down, fuller at the shoulder and haunch, spread where it rests.
  const body = (i, j) => {
    const t = j / nv;
    const a = t * Math.PI;
    const x = -0.52 - Math.cos(a) * 1.62;
    const girth = Math.sin(a) ** 0.62 * (0.94 + 0.09 * Math.cos((x + 0.5) * 3.2) + breath);
    const q = (i / nu) * TAU;
    const y = 0.86 + Math.sin(q) * 0.96 * girth + (x > 0.4 ? (x - 0.4) * 0.12 : 0);
    return [x, Math.max(0.02, y), Math.cos(q) * (1.22 + (y < 0.6 ? 0.12 : 0)) * girth];
  };
  wool(K, nu, nv, body, 0.1, FLEECE, { seed, bald: (p) => p[1] < 0.12 });
  // Legs folded under it: only the knees and the hooves show.
  for (const [x, z, d] of [[0.72, 1.06, 1], [0.6, -1.08, 1], [-1.45, 1.04, 1], [-1.5, -1.02, 1]]) {
    limb(K, [[x - 0.3, 0.3, z * 0.9], [x + 0.02, 0.22, z * 1.02], [x + 0.3 * d, 0.12, z * 1.04]], (t) => 0.17 - t * 0.06, null, { sides: 6, stuff: SKIN.LEATHER, paint: (t, q, k, j) => three(face, 0.4 + Math.cos(q) * 0.4) });
    for (const e of [-1, 1]) K.turn([x + 0.27 * d, 0.1, z * 1.04 + e * 0.055], [d, -0.06, e * 0.12], [[0.06, 0], [0.085, 0.06, 0x57493a, SKIN.BONE], [0.075, 0.2, 0x6a5a48, SKIN.BONE], [0, 0.23, 0x6a5a48, SKIN.BONE]], { sides: 6 });
  }
  // The neck in its ruff, the long face laid down along the straw.
  const top = [[0.62, 1.12, 0.74], [1.02, 1.1, 0.68], [1.34, 1.02, 0.5]];
  wool(K, 14, 4, (i, j) => {
    const t = j / 4;
    const p = lerp3(top[0], top[2], t);
    const q = (i / 14) * TAU;
    const r = 0.8 - t * t * 0.36;
    return [p[0] + Math.sin(q) * 0.14 * t, Math.max(0.03, p[1] + Math.sin(q) * r * 0.95), Math.cos(q) * r];
  }, 0.08, FLEECE, { seed: seed + 5, bald: (p) => p[1] < 0.1 });
  const F = [[1.2, 1.02, 0.36, 0.42], [1.46, 1.0, 0.37, 0.42], [1.74, 0.84, 0.31, 0.38], [2.06, 0.63, 0.24, 0.31], [2.36, 0.45, 0.21, 0.26], [2.58, 0.35, 0.2, 0.23], [2.7, 0.29, 0.13, 0.16]];
  const head = (i, j) => {
    const [x, y, w, r] = F[Math.min(F.length - 1, Math.max(0, j))];
    const q = ((((i % 10) + 10) % 10) / 10) * TAU + TAU / 20;
    return [x + Math.sin(q) * r * 0.45, y + Math.sin(q) * r, Math.cos(q) * w * (Math.sin(q) < -0.4 ? 0.8 : 1)];
  };
  shell(K, 10, F.length - 1, head, null, { wrap: true, side: 1, smooth: 0.75, stuff: SKIN.CLAY, paint: (i, j) => three(face, 0.42 + Math.sin(((i % 10) / 10) * TAU) * 0.34 + (j > 3 ? 0.24 : 0) + (hash3(i, j, seed, 708) - 0.5) * 0.24) });
  K.next().face(Array.from({ length: 10 }, (_, i) => head(i, F.length - 1)), [1, -0.2, 0], 0x2a1f1a, { stuff: SKIN.CLAY });
  for (const s of [-1, 1]) {
    // A shut eye under its brow, its lashes below; a nostril; the line of the mouth.
    blobby(K, [1.98, 0.79, s * 0.225], [0.12, 0.085, 0.07], null, { sides: 7, rows: 4, stuff: SKIN.CLAY, paint: (i, j) => (j < 2 ? 0x2a1f1a : 0x7a6652) });
    limb(K, [[1.86, 0.78, s * 0.305], [1.99, 0.72, s * 0.31], [2.12, 0.71, s * 0.265]], (t) => 0.012 + 0.02 * Math.sin(t * Math.PI), null, { sides: 4, stuff: SKIN.CLAY, paint: () => 0x14100e });
    limb(K, [[2.3, 0.3, s * 0.225], [2.5, 0.23, s * 0.2], [2.68, 0.22, s * 0.12]], 0.016, null, { sides: 3, stuff: SKIN.CLAY, paint: () => 0x14100e });
    K.disc([2.66, 0.4, s * 0.1], [0.6, 0.7, s * 0.5], 0.05, 0x0e0a08, { sides: 6, stuff: SKIN.DARK });
    // The horn, wound once and three quarters round and out.
    const at = (t) => {
      const a = 2.1 - t * TAU * 1.42;
      const r = 0.52 * (1 - t * 0.52);
      return [1.3 + Math.cos(a) * r, 1.02 + Math.sin(a) * r * 1.04, s * (0.42 + t * 0.72)];
    };
    horn(K, at, 0.235, [0x7a6244, 0xd2be98], { rings: 22, sides: 7, seed: seed + s });
    K.of(SKIN.LEATHER).next().leaf({ at: [1.26, 1.06, s * 0.6], yaw: s * 1.3, up: 0.1, down: -0.5, len: 0.6, w: [0.2, 0.27, 0.18], color: 0xc8b490, fold: 0.5, point: true });
    K.of();
  }
  // Curls over its brow.
  for (let k = 0; k < 5; k++) blobby(K, [1.42 + (k % 2) * 0.2 + k * 0.02, 1.42 - (k % 2) * 0.1, (k - 2) * 0.12], [0.17, 0.12, 0.13], null, { sides: 6, rows: 4, stuff: SKIN.PLASTER, paint: (i, j) => mix(FLEECE[0], FLEECE[1], 0.35 + j * 0.16) });
  // A tail, and the straw it lies in.
  wool(K, 7, 4, (i, j) => [-2.02 - Math.sin((j / 4) * 2.6) * 0.17, 1.02 - j * 0.17, 0].map((v, k) => v + [Math.sin((i / 7) * TAU) * 0.05, 0, Math.cos((i / 7) * TAU) * 0.15][k] * (j === 4 ? 0.2 : 1)), 0.05, FLEECE, { seed: seed + 9 });
  straws(K, 60, (h) => {
    const a = h(1) * TAU;
    return [[-0.4 + Math.cos(a) * (1.5 + h(2) * 0.6), 0.02, Math.sin(a) * (1.1 + h(3) * 0.4)], a + (h(4) - 0.5) * 2.4];
  }, seed, { up: 0.4 });
  return pieces(K);
}

/** Straw strewn and trodden. */
export function buildStraw(seed) {
  const [K] = trio(seed * 43 + 10);
  K.foot = 0.9;
  const n = 17;
  // A mat, thickest in the middle, its hem run out in tongues.
  litter(K, n, 4, (i, j) => {
    const a = (i / n) * TAU + (hash3(i, j, seed, 710) - 0.5) * 0.24 + j * 0.1;
    const r = [1.44 * (0.7 + hash3(i, 1, seed, 711) * 0.36), 1.02, 0.66, 0.32, 0][j];
    return [Math.cos(a) * r, [0.005, 0.05, 0.08, 0.1, 0.1][j] + (j && j < 4 ? hash3(i, j, seed, 712) * 0.04 : 0), Math.sin(a) * r];
  }, seed, { wrap: true, dark: 0.56 });
  straws(K, 210, (h) => {
    const [a, r] = [h(1) * TAU, Math.sqrt(h(2)) * 1.5];
    return [[Math.cos(a) * r, 0.05 + (1 - r / 1.5) * 0.08, Math.sin(a) * r]];
  }, seed, { wide: 0.05 });
  return pieces(K);
}

/** Fleeces shorn, folded and stacked, a rope round them and a giant's shears on top. */
export function buildFleeces(seed) {
  const [K] = trio(seed * 47 + 11);
  const h = (k, i) => hash3(k, i, seed, 715);
  const lie = [];
  let y = 0;
  for (let k = 0; k < 4; k++) {
    const s = 1 - k * 0.1 - h(k, 1) * 0.04;
    const [a, b, tall] = [1.42 * s, 1.02 * s, 0.5 - k * 0.035];
    const [dx, dz, turn] = [(h(k, 2) - 0.5) * 0.12, (h(k, 3) - 0.5) * 0.08, (h(k, 4) - 0.5) * 0.14];
    const tones = k === 2 ? BROWN : FLEECE;
    const nv = k === 3 ? 4 : 3;
    const y0 = y;
    // Folded once: a crease runs round its middle.
    const prof = [[0.88, 0.0], [1, 0.46], [0.86, 0.98], [0.5, 1.06], [0, 1.08]];
    wool(K, 18, nv, (i, j) => {
      const q = (i / 18) * TAU;
      const [c, e] = [Math.cos(q), Math.sin(q)];
      const r = (Math.abs(c) ** 3.4 + Math.abs(e) ** 3.4) ** (-1 / 3.4) * prof[j][0];
      const [x, z] = [c * r * a, e * r * b];
      return [x * Math.cos(turn) - z * Math.sin(turn) + dx, y0 + 0.03 + prof[j][1] * tall, x * Math.sin(turn) + z * Math.cos(turn) + dz];
    }, 0.075, tones, { seed: seed * 5 + k, bald: k < 3 ? (p) => p[1] > y0 + tall * 0.99 : null });
    lie.push([y0, tall, a, b, dx, dz]);
    y += tall * 0.93;
  }
  // The rope: up one side, over the top and down the other, twice.
  for (const x of [-0.42, 0.4]) {
    const P = [];
    for (const [y0, t, , b, , dz] of lie) P.push([x, y0 + t * 0.2, b + 0.09 + dz], [x, y0 + t * 0.78, b + 0.08 + dz]);
    const up = y + 0.13;
    const back = lie.slice().reverse().flatMap(([y0, t, , b, , dz]) => [[x, y0 + t * 0.78, -b - 0.08 + dz], [x, y0 + t * 0.2, -b - 0.09 + dz]]);
    K.line([[x, 0.02, lie[0][3] + 0.05], ...P, [x, up, 0.5], [x, up + 0.02, 0], [x, up, -0.5], ...back], 0.042, x < 0 ? ROPE_C : shade(ROPE_C, 0.9), { sides: 4, ends: false });
  }
  K.line([[-0.42, 1.6, 0.96], [0, 1.52, 1.02], [0.4, 1.6, 0.96]], 0.036, ROPE_C, { sides: 4, ends: false });
  // Shears of one bent bar: two blades that meet, a bow behind them for a spring.
  K.in([-0.1, y + 0.2, 0.1], { yaw: 0.35 + seed * 0.2, pitch: 0.12, size: 1.12 }, () => {
    const bow = Array.from({ length: 9 }, (_, k) => {
      const q = Math.PI * (0.5 + k / 8);
      return [-0.78 + Math.cos(q) * 0.24, 0, Math.sin(q) * 0.2];
    });
    K.line([[-0.16, 0, 0.1], ...bow, [-0.16, 0, -0.1]], 0.036, 0x7c828c, { sides: 6, stuff: SKIN.IRON });
    for (const s of [-1, 1]) {
      K.next().of(SKIN.IRON, 'x');
      const B = [[-0.2, 0.2], [0.04, 0.34], [0.5, 0.33], [1.0, 0.16], [0.4, 0.07], [-0.2, 0.05]].map(([x, z]) => [x, z * s]);
      K.face(B.map(([x, z]) => [x, 0.03 + s * 0.012, z]), UP, 0x9aa0aa, { rims: B.map(() => 1) });
      for (let k = 0; k < B.length; k++) {
        const [p, q] = [B[k], B[(k + 1) % B.length]];
        K.face([[p[0], 0.03 + s * 0.012, p[1]], [q[0], 0.03 + s * 0.012, q[1]], [q[0], -0.01, q[1]], [p[0], -0.01, p[1]]], [(q[1] - p[1]) * s, 0, (p[0] - q[0]) * s], 0x7c828c);
      }
      K.of();
    }
    K.of(SKIN.LEATHER);
    for (const s of [-1, 1]) lash(K, [-0.44, 0, s * 0.155], [1, 0, s * 0.18], 0.042, 4, { color: 0x6a3c24, thick: 0.022, sides: 6, stuff: SKIN.LEATHER });
    K.of();
  });
  return pieces(K);
}

/** What the giants have thrown out: long bones, a cage of ribs, the skulls of the herd. The great skull looks to +z. */
export function buildBoneHeap(seed) {
  const [K] = trio(seed * 53 + 12);
  K.footHigh = 0.7;
  const h = (k, i) => hash3(k, i, seed, 716);
  // Dust and splinters under it all.
  const heap = (x, z) => 0.66 * Math.max(0, 1 - Math.hypot(x / 1.85, z / 1.7)) ** 1.15 * (0.75 + noise3(x * 1.6 + 5, 1, z * 1.6 + 5, seed) * 0.5);
  shell(K, 18, 4, (i, j) => {
    const q = (i / 18) * TAU;
    const r = [1, 0.74, 0.46, 0.2, 0][j] * (j ? 1 : 0.84 + h(i % 18, 30) * 0.18);
    const [x, z] = [Math.cos(q) * r * 1.85, Math.sin(q) * r * 1.7];
    return [x, j ? heap(x, z) : 0, z];
  }, null, { wrap: true, smooth: 0.8, stuff: SKIN.EARTH, paint: (i, j) => mix(0x6a5a44, 0xb0a080, h(i % 18, j + 31) * 0.6 + j * 0.1) });
  for (let k = 0; k < 26; k++) {
    const [a, r] = [k * 2.4 + seed, Math.sqrt((k + 0.5) / 26) * 1.74];
    const [x, z, s] = [Math.cos(a) * r, Math.sin(a) * r * 0.92, 0.06 + h(k, 40) * 0.07];
    K.chunk([x, heap(x, z) + s * 0.4, z], [s * (1 + h(k, 41) * 1.6), s * 0.7, s], [BONE.lo, BONE.mid, BONE.hi][k % 3], { n: 6, seed: seed + k, turn: a * 3, stuff: SKIN.BONE });
  }
  const T = { ...BONE };
  for (let k = 0; k < 20; k++) {
    const a = k * 2.4 + h(k, 1);
    const r = 0.35 + h(k, 2) * 1.2;
    const y = heap(Math.cos(a) * r, Math.sin(a) * r) + 0.1;
    const l = 0.45 + h(k, 3) * 0.45;
    const d = [Math.cos(a + 1.2 + h(k, 4)) * l, (h(k, 5) - 0.35) * 0.34, Math.sin(a + 1.2 + h(k, 4)) * l];
    const p = [Math.cos(a) * r, y, Math.sin(a) * r];
    longBone(K.next().of(SKIN.BONE), go(p, d, -1).map((v, i) => (i === 1 ? Math.max(0.08, v) : v)), go(p, d, 1).map((v, i) => (i === 1 ? Math.max(0.08, v) : v)), 0.075 + h(k, 6) * 0.05, { bone: T, seed: seed * 9 + k });
  }
  // Ribs that stand out of the back of it, on what is left of their spine.
  K.in([-0.3, 0.5, -0.62], { yaw: 0.25 * (seed % 2 ? 1 : -1), roll: 0.12 }, () => {
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
      const x = -0.66 + k * 0.33;
      const big = 1 - Math.abs(k - 1.8) * 0.1;
      const cut = h(k, 8 + s) > 0.84 ? 0.55 : 1;
      limb(K, along((t) => {
        const a = t * cut * 2.45;
        return [x + t * 0.12, 0.1 + (1 - Math.cos(a)) * 0.78 * big, s * (0.06 + Math.sin(a) * 0.72 * big)];
      }, 7), (t, q) => (0.062 - t * 0.032) * (1 + 0.5 * Math.cos(q) ** 2), null, { sides: 5, up: [1, 0, 0], stuff: SKIN.BONE, paint: (t, q, i, j) => three(T, 0.35 + t * 0.5 + (hash3(i, j, seed + k, 717) - 0.5) * 0.3), capB: cut < 1 ? BONE.pit : BONE.hi });
    }
    for (let k = 0; k < 7; k++) K.chunk([-0.86 + k * 0.28, 0.08, 0], [0.13, 0.13, 0.15], k % 2 ? BONE.mid : BONE.hi, { n: 7, seed: seed + k, stuff: SKIN.BONE });
  });
  const flip = seed % 2 ? 1 : -1;
  K.in([0.42 * flip, 0.5, 0.46], { yaw: 0.16 * flip, pitch: 0.24, roll: -0.08 * flip }, () => beastSkull(K, 1.24, { seed: seed + 3, horns: 0.62 }));
  K.in([-1.12 * flip, 0.16, 0.86], { yaw: -0.62 * flip, pitch: 0.1, roll: 0.22 * flip }, () => beastSkull(K, 0.86, { seed: seed + 5, horns: 0.6 }));
  K.in([-0.92 * flip, 0.42, -0.86], { yaw: 2.4 * flip, pitch: 0.35 }, () => beastSkull(K, 0.8, { seed: seed + 7, horns: 0 }));
  return pieces(K);
}

/** A side of mutton hung by its shank from p, `s` long, its ribs to +z. */
function carcase(K, p, s, seed) {
  const h = (i) => hash3(i, seed, 1, 718);
  const lean = (h(1) - 0.5) * 0.12;
  // From the shank down: [how far down, half width, half thickness, how far to the side].
  const S = [[0, 0.045, 0.045, 0], [0.1, 0.055, 0.05, 0], [0.2, 0.13, 0.09, 0.02], [0.32, 0.215, 0.13, 0.03], [0.44, 0.2, 0.115, 0], [0.56, 0.215, 0.12, -0.02], [0.7, 0.24, 0.13, -0.03], [0.84, 0.23, 0.12, -0.01], [0.94, 0.17, 0.09, 0.03], [1, 0.08, 0.05, 0.05]];
  const n = 12;
  const at = (i, j) => {
    const [d, w, t, x] = S[Math.max(0, Math.min(S.length - 1, j))];
    const q = (i / n) * TAU;
    // The open side is hollow where the ribs are.
    const hollow = Math.sin(q) > 0.5 && d > 0.46 && d < 0.9 ? 0.35 : 1;
    return [p[0] + (x + Math.cos(q) * w + lean * d) * s, p[1] - d * s, p[2] + Math.sin(q) * t * s * hollow];
  };
  shell(K, n, S.length - 1, at, null, {
    wrap: true, side: -1, smooth: 0.7, stuff: SKIN.LEATHER,
    paint: (i, j) => {
      const e = Math.abs(Math.cos(((i % n) / n) * TAU));
      const fat = hash3(i % n, j, seed, 719);
      return j < 2 ? mix(MEAT.fat, MEAT.lo, 0.25) : mix(three(MEAT, 0.2 + fat * 0.7), MEAT.fat, Math.sin(((i % n) / n) * TAU) < -0.3 ? 0.4 + fat * 0.3 : e > 0.9 ? 0.45 : fat > 0.86 ? 0.4 : 0);
    },
  });
  for (let k = 0; k < 6; k++) {
    const d = 0.5 + k * 0.066;
    const w = 0.19 + Math.sin(k * 0.6) * 0.03;
    limb(K, along((t) => [p[0] + (-0.03 - w + t * w * 1.8 + lean * d) * s, p[1] - (d + t * t * 0.07) * s, p[2] + (0.045 + Math.sin(t * Math.PI) * 0.055 + (1 - t) * 0.02) * s], 5), (t) => s * (0.017 - t * 0.005), null, { sides: 4, stuff: SKIN.BONE, paint: (t) => mix(0xf0e2c4, 0xd8b8a0, t) });
  }
  // The shank bone, through its sinew on the hook.
  K.rod([p[0], p[1] - 0.05 * s, p[2]], [p[0], p[1] + 0.09 * s, p[2]], 0.03 * s, 0xf0e6cc, { sides: 6, stuff: SKIN.BONE });
}
/** An iron hook over a pole of radius r at p, its point at the foot. */
function hook(K, p, r, len) {
  K.line([[p[0], p[1] - r * 0.5, p[2] - r * 1.1], [p[0], p[1] + r * 1.05, p[2]], [p[0], p[1] - r * 0.3, p[2] + r * 1.15], [p[0], p[1] - r - len * 0.62, p[2] + r * 0.4], [p[0], p[1] - r - len, p[2] - 0.07], [p[0], p[1] - r - len * 0.94, p[2] - 0.17], [p[0], p[1] - r - len * 0.76, p[2] - 0.2]], (t) => 0.035 - t * 0.012, 0x5a5e66, { sides: 5, stuff: SKIN.IRON });
}

/** The larder: whole trunks for a rack, sides of mutton on it, a ham and a rope of sausage. Along x, the cut sides to +z. */
export function buildMeatRack(seed) {
  const [K] = trio(seed * 59 + 13);
  const y = 4.14;
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) trunk(K, [s * 2.02, 0, e * 0.76], [s * 1.98, 4.5, e * -0.13], 0.21, seed * 7 + s * 2 + e, { r1: 0.16, sides: 8, ends: 'b', knots: e > 0 ? 1 : 0, step: 0.9 });
    lash(K, [s * 1.99, y - 0.1, 0], UP, 0.33, 3, { thick: 0.05, sides: 9 });
    trunk(K, [s * 2.0, 1.32, -0.66], [s * 2.0, 1.32, 0.66], 0.08, seed * 7 + 20 + s, { sides: 6 });
  }
  trunk(K, [-2.5, y, 0], [2.56, y + 0.06, 0], 0.2, seed * 7 + 9, { sides: 9, knots: 2 });
  const swap = seed % 2 ? 1 : -1;
  for (const [x, l, k] of [[-0.98 * swap, 2.5, 1], [0.12 * swap, 2.85, 2]]) {
    hook(K, [x, y, 0], 0.2, 0.3);
    carcase(K, [x, y - 0.42, -0.05], l, seed * 3 + k);
  }
  // A ham, its rind browned by the smoke.
  const hx = 1.08 * swap;
  hook(K, [hx, y, 0], 0.2, 0.26);
  K.turn([hx, y - 0.4, -0.08], [0.05, -1, 0], [[0.05, -0.05], [0.055, 0.16, 0xf0e6cc, SKIN.BONE], [0.1, 0.22, 0xb0683a], [0.26, 0.5, 0xa8582e], [0.37, 0.86, 0x9a4a26], [0.33, 1.14, 0xa8582e], [0.16, 1.3, 0xc07a48], [0, 1.33, 0xc88a58]], { sides: 11, stuff: SKIN.LEATHER, squash: 0.8 });
  for (let k = 0; k < 3; k++) K.turn([hx + 0.02, y - 0.72 - k * 0.24, -0.08], UP, [[0.18 + k * 0.095, -0.02], [0.2 + k * 0.098, 0, ROPE_C, SKIN.ROPE], [0.18 + k * 0.095, 0.02, ROPE_C, SKIN.ROPE]], { sides: 11, squash: 0.8 });
  // Sausages, looped twice over the pole.
  const at = (t) => {
    const u = (t * 2) % 1;
    const x = 1.62 * swap + (t < 0.5 ? -0.11 : 0.14) + Math.cos(u * TAU) * -0.13;
    return [x, y + 0.2 - Math.sin(u * Math.PI) * (t < 0.5 ? 1.5 : 1.15), 0.2 * Math.cos(u * TAU + 0.6)];
  };
  const m = 11;
  for (let k = 0; k < m; k++) {
    const P = along(at, 4, (k + 0.02) / m, (k + 0.98) / m);
    limb(K, P, (t) => 0.024 + 0.066 * Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.5, null, { sides: 6, stuff: SKIN.LEATHER, paint: (t, q) => mix(0x7a2c20, 0xb85a3c, 0.4 + Math.cos(q) * 0.3) });
  }
  return pieces(K);
}

/** The giants' cauldron: beaten copper on three boulders, a stew in it and a long bone to stir it with. The fire under it is drawn apart. */
export function buildCauldron(seed) {
  const [K] = trio(seed * 61 + 14);
  K.footHigh = 1;
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.5;
    boulder(K, [Math.cos(a) * 1.28, 0.5, Math.sin(a) * 1.28], [0.6, 0.62, 0.56], seed * 5 + k, { moss: k === 1 ? 0.5 : 0, cuts: 14, beds: 1 });
  }
  const n = 22;
  const P = [[0.25, 0.98], [0.9, 1.06], [1.36, 1.34], [1.66, 1.78], [1.76, 2.26], [1.7, 2.72], [1.56, 3.06], [1.56, 3.18]];
  // Hammered: every blow has left a flat of its own; soot has climbed it from the fire.
  shell(K, n, P.length - 1, (i, j) => {
    const [r, y] = P[j];
    const q = (((i % n) + n) % n / n) * TAU;
    const g = r * (1 + (hash3(i % n, j, seed, 720) - 0.5) * 0.035);
    return [Math.cos(q) * g, y, Math.sin(q) * g];
  }, null, {
    wrap: true, smooth: 0.35, stuff: SKIN.BRASS,
    paint: (i, j) => {
      const u = j / (P.length - 1);
      const c = three(COPPER, 0.25 + u * 0.5 + (hash3(i % n, j, seed, 721) - 0.5) * 0.4);
      return mix(c, COPPER.soot, clamp(1.75 - u * 2.3 + (hash3(i % n, 3, seed, 722) - 0.5) * 0.9, 0, 0.96));
    },
  });
  K.turn([0, 0, 0], 'y', [[1.55, 3.16], [1.82, 3.36, 0xa86434], [1.88, 3.48, 0xc07a42], [1.84, 3.57, 0xd08c50], [1.66, 3.55, 0xc88448], [1.54, 3.36, 0x7a4426], [1.46, 3.1, 0x5a3020]], { sides: n, stuff: SKIN.BRASS });
  for (let k = 0; k < 12; k++) {
    const q = ((k + 0.5) / 12) * TAU;
    const o = [Math.cos(q), 0, Math.sin(q)];
    K.turn([o[0] * 1.565, 3.02, o[2] * 1.565], o, [[0.07, 0], [0.055, 0.05, 0xe0a468], [0, 0.065, 0xe0a468]], { sides: 6, stuff: SKIN.BRASS });
  }
  // Two rings to lift it by.
  for (const s of [-1, 1]) {
    const c = [s * 1.76, 2.74, 0];
    K.box(c[0] - 0.09, 2.7, -0.13, c[0] + 0.09, 2.92, 0.13, 0x8c4e2c, { stuff: SKIN.BRASS });
    limb(K, Array.from({ length: 13 }, (_, k) => [c[0] + s * (0.1 + Math.sin((k / 12) * TAU - Math.PI / 2) * 0.02), 2.6 + Math.cos((k / 12) * TAU) * 0.25, Math.sin((k / 12) * TAU) * 0.25]), 0.045, () => 0xb87040, { sides: 5, up: [1, 0, 0], stuff: SKIN.BRASS });
  }
  // The stew: fat on it in rounds, greens, a hoof, a sheep's skull bobbing.
  const stew = (x, z) => 3.12 + (noise3(x * 1.6 + 5, 1, z * 1.6 + 5, seed) - 0.5) * 0.1;
  shell(K, 16, 4, (i, j) => {
    const q = (i / 16) * TAU;
    const r = [1.5, 1.1, 0.7, 0.3, 0][j];
    return [Math.cos(q) * r, stew(Math.cos(q) * r, Math.sin(q) * r), Math.sin(q) * r];
  }, null, { wrap: true, smooth: 0.9, stuff: SKIN.CLAY, paint: (i, j) => mix(0x7a3818, 0xb4602c, hash3(i % 16, j, seed, 723)) });
  for (let k = 0; k < 13; k++) {
    const [a, r] = [k * 2.4 + seed, 0.25 + hash3(k, 1, seed, 724) * 1.05];
    const p = [Math.cos(a) * r, 0, Math.sin(a) * r];
    p[1] = stew(p[0], p[2]) + 0.02;
    const s = 0.08 + hash3(k, 2, seed, 724) * 0.08;
    if (k % 3 === 0) K.disc(p, 'y', s * 1.3, 0xe0b060, { sides: 7, stuff: SKIN.CLAY });
    else if (k % 3 === 1) K.chunk(p, [s, s * 0.7, s], 0xc8763a, { n: 7, seed: k, stuff: SKIN.CLAY });
    else K.of(SKIN.LEAF).next().leaf({ at: p, yaw: a, up: 0.3, down: -0.2, len: s * 3, w: [s, s * 1.4], color: 0x7a9a3c, point: true, under: false });
  }
  K.of();
  K.in([-0.62, 2.92, 0.42], { yaw: 0.5, pitch: -0.5 }, () => beastSkull(K, 0.72, { seed, horns: 0.45 }));
  // The ladle: a long bone off something big.
  const [a, b] = [[0.1, 2.9, 0.12], [1.42, 4.34, 1.3]];
  limb(K, along((t) => lerp3(a, b, t), 6), (t) => 0.1 + Math.abs(t - 0.45) ** 2 * 0.16, null, { sides: 7, stuff: SKIN.BONE, paint: (t, q, k, j) => mix(three(BONE, 0.4 + Math.cos(q) * 0.35), 0x8a4a22, clamp(0.5 - t * 2.4, 0, 1) + (hash3(k, j, seed, 725) > 0.86 ? 0.25 : 0)) });
  const f = unit(sub(b, a));
  const w = unit(cross(f, UP));
  for (const s of [-1, 1]) blobby(K, go(go(b, w, s * 0.1), f, 0.03), 0.145, null, { sides: 7, rows: 5, stuff: SKIN.BONE, paint: (i, j) => three(BONE, 0.3 + j * 0.13) });
  return pieces(K);
}

/** A hide laced into a frame to be scraped; on some a giant has painted the eye (odd seeds). Along x, its flesh side to +z. */
export function buildHideFrame(seed) {
  const [K, G] = trio(seed * 67 + 15);
  const h = (k, i) => hash3(k, i, seed, 726);
  for (const s of [-1, 1]) trunk(K, [s * 1.98, 0, 0], [s * (1.98 + (h(1, s + 2) - 0.5) * 0.1), 4.96, 0], 0.24, seed * 5 + s, { r1: 0.19, sides: 8, ends: 'b', knots: 1, step: 0.9 });
  for (const [y, k] of [[4.32, 1], [0.88, 2]]) {
    trunk(K, [-2.36, y, 0.02], [2.36, y + (h(k, 5) - 0.5) * 0.14, 0.02], 0.19, seed * 5 + 5 + k, { r1: 0.165, sides: 8, step: 0.9 });
    for (const s of [-1, 1]) {
      K.in([s * 1.98, y, 0], { roll: 0.78 }, () => lash(K, [0, 0, 0], UP, 0.3, 2, { thick: 0.045, sides: 8 }));
      K.in([s * 1.98, y, 0], { roll: -0.78 }, () => lash(K, [0, 0, 0], UP, 0.31, 2, { thick: 0.045, sides: 8, color: shade(ROPE_C, 0.88) }));
    }
  }
  // The skin: four legs and a neck drawn out by the cords, its edge sagging in between them.
  const [cx, cy, W, H] = [0, 2.62, 1.5, 1.42];
  const n = 24;
  const reach = (q) => {
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const box = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6);
    return box * (0.9 + 0.1 * Math.cos(q * 8)) * (0.98 + hash3(Math.round((q / TAU) * n) % n, 1, seed, 727) * 0.05);
  };
  const skin = (q, k, lift = 0) => {
    const r = reach(q) * k;
    return [cx + Math.cos(q) * r * W, cy + Math.sin(q) * r * H, 0.02 + lift - (1 - k * k) * 0.07];
  };
  const R = [1, 0.93, 0.76, 0.56, 0.36, 0.17, 0];
  const spots = Array.from({ length: 5 }, (_, k) => [(h(k, 11) - 0.5) * 2, (h(k, 12) - 0.5) * 2, 0.42 + h(k, 13) * 0.45]);
  const tone = (p, k) => {
    const n1 = noise3(p[0] * 1.2 + 5, p[1] * 1.2, 1, seed);
    const bare = mix(HIDE.mid, HIDE.bare, clamp(1.35 - k * 1.1 + (n1 - 0.5) * 1.1, 0, 1));
    const spot = seed % 2 ? 0 : Math.max(0, ...spots.map(([x, y, r]) => 1 - Math.hypot(p[0] - x, p[1] - cy - y) / r));
    return mix(k > 0.96 ? HIDE.hi : bare, 0x3e2818, clamp(spot * 4, 0, 0.9));
  };
  shell(K, n, R.length - 1, (i, j) => skin((i / n) * TAU, R[j]), null, { wrap: true, side: -1, smooth: 0.8, stuff: SKIN.LEATHER, paint: (i, j, p) => tone(p, R[j]) });
  shell(K, n, 1, (i, j) => skin((i / n) * TAU, j ? 0 : 1, -0.05), null, { wrap: true, smooth: 0, stuff: SKIN.LEATHER, paint: (i, j) => (j ? HIDE.mid : HIDE.lo) });
  shell(K, n, 1, (i, j) => skin((i / n) * TAU, 1, j ? 0 : -0.05), () => HIDE.lo, { wrap: true, side: -1, smooth: 0, stuff: SKIN.LEATHER });
  // The cords, two to each place it is drawn out.
  for (let k = 0; k < 8; k++) {
    const q = (k / 8) * TAU;
    const p = skin(q, 0.95, 0.03);
    const d = [Math.cos(q), Math.sin(q)];
    const f = Math.abs(d[0]) > 0.9 ? [[d[0] * 1.98, cy + 0.12], [d[0] * 1.98, cy - 0.12]] : Math.abs(d[1]) > 0.9 ? [[-0.12, d[1] > 0 ? 4.32 : 0.88], [0.12, d[1] > 0 ? 4.32 : 0.88]] : [[Math.sign(d[0]) * 1.92, d[1] > 0 ? 3.98 : 1.2], [Math.sign(d[0]) * 1.62, d[1] > 0 ? 4.3 : 0.9]];
    for (const [x, y] of f) K.line([p, [x, y, 0.22]], 0.028, ROPE_C, { sides: 4, ends: false });
    K.turn(go(p, [0, 0, 1], -0.01), 'z', [[0.075, 0], [0.05, 0.03, HIDE.lo, SKIN.LEATHER], [0, 0.031, SOOT, SKIN.DARK]], { sides: 7 });
  }
  if (seed % 2) eye(K, G, (x, y, l) => [cx + x, cy + 0.06 + y, 0.02 + l], [0, 0, 1], 0.72, { rays: 12, seed, lit: false });
  else for (let k = 0; k < 4; k++) stroke(K, (x, y, l) => [cx + x, cy + y, 0.0 + l], [0, 0, 1], [[-0.7 + k * 0.4, 0.5], [-0.62 + k * 0.4, 0], [-0.72 + k * 0.42, -0.55]], (t) => 0.03 * Math.sin(Math.PI * clamp(t, 0.05, 0.95)), 0xd0b088, 0.012);
  return pieces(K);
}

/** A totem of the herd's skulls on a trunk, a painted eye on a hide over them. Faces +z. */
export function buildSkullTotem(seed, tall = 6.4) {
  const [K, G] = trio(seed * 71 + 16);
  const h = (k, i) => hash3(k, i, seed, 728);
  trunk(K, [0, 0, -0.1], [0, tall + 0.1, -0.1], 0.26, seed, { r1: 0.18, sides: 9, ends: 'b', knots: 2 });
  footing(K, 0.72, 9, 0.36, seed, {});
  const n = Math.floor((Math.round(tall / 0.12) - 16) / 12);
  for (let k = 0; k < n; k++) {
    const y = 0.72 + (k * 12 + 2) * 0.12;
    K.in([(h(k, 1) - 0.5) * 0.12, y, 0.5], { yaw: (h(k, 2) - 0.5) * 0.34, roll: (h(k, 3) - 0.5) * 0.16, pitch: 0.12 }, () => beastSkull(K, 1.22 - k * 0.04, { seed: seed * 5 + k, horns: 0.72 + h(k, 4) * 0.14 }));
    lash(K, [0, y + 0.62, -0.02], [0, 1, 0.12], 0.29, 2, { thick: 0.045, sides: 8 });
  }
  // The hide, stretched on two crossed sticks.
  const c = tall + 0.44;
  const [w, r] = [1.22, 0.94];
  const n8 = 16;
  const rim = (i) => {
    const q = (i / n8) * TAU;
    const [a, b] = [Math.cos(q), Math.sin(q)];
    return [a, b, (Math.abs(a) ** 1.25 + Math.abs(b) ** 1.25) ** (-1 / 1.25) * (i % 4 ? 0.95 : 1)];
  };
  const hide = (i, k, z) => {
    const [a, b, e] = rim(((i % n8) + n8) % n8);
    return [a * e * w * k, c + b * e * r * k, 0.14 + z];
  };
  const R = [1, 0.8, 0.45, 0];
  shell(K, n8, 3, (i, j) => hide(i, R[j], 0), null, { wrap: true, side: -1, smooth: 0.4, stuff: SKIN.LEATHER, paint: (i, j) => three(HIDE, j ? 0.75 - j * 0.1 + (hash3(i % n8, j, seed, 729) - 0.5) * 0.3 : 0.05) });
  shell(K, n8, 1, (i, j) => hide(i, j ? 0 : 1, -0.05), () => HIDE.lo, { wrap: true, smooth: 0, stuff: SKIN.LEATHER });
  shell(K, n8, 1, (i, j) => hide(i, 1, j ? 0 : -0.05), () => HIDE.lo, { wrap: true, side: -1, smooth: 0, stuff: SKIN.LEATHER });
  for (const s of [-1, 1]) K.rod([s * 1.26, c + 0.02, 0.03], [0, c + 0.02, 0.03], 0.05, 0x7a5636, { sides: 5, stuff: SKIN.ROUGH, ends: 'a' });
  K.rod([0, tall, 0.03], [0, c + 0.99, 0.03], [0.07, 0.05], 0x7a5636, { sides: 5, stuff: SKIN.ROUGH, ends: 'b' });
  eye(K, G, (x, y, l) => [x, c + y, 0.14 + l], [0, 0, 1], 0.58, { rays: 12, seed, tall: 0.66 });
  // Cords from its corners: teeth on them, and red-tipped feathers.
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = s * (0.62 + k * 0.26);
    const y0 = c - 0.46 + k * 0.17;
    const l = 0.34 + (k % 2) * 0.2;
    K.line([[x, y0, 0.1], [x + s * 0.02, y0 - l, 0.13]], 0.016, ROPE_C, { sides: 3, ends: false });
    fang(K, [x + s * 0.02, y0 - l * 0.55, 0.15], [0.02 * s, -0.2, 0.03], 0.045, BONE, { seed: k + seed, sides: 4, rings: 2, root: 0.6 });
    feather(K, [x + s * 0.02, y0 - l, 0.13], [s * 0.08, -1, 0.04], 0.56, 0.17, 0xe8dcc0, { tip: 0x9a2c20 });
  }
  return pieces(K, G);
}

/** A gold coin lying or standing at p, its face to n. */
function coin(K, p, n, r, k) {
  const c = GOLD[k % 3];
  K.turn(p, n, [[r, -0.018], [r, 0.018, shade(c, 0.8), SKIN.BRASS]], { sides: 8 });
  K.disc(go(p, unit(n), 0.018), n, r, c, { sides: 8, stuff: SKIN.BRASS });
}

/** What the giants have taken off the roads: a drift of coin, a chest tipped out, a shield, a sword stood in it, a cart's wheel (odd seeds). */
export function buildLootHeap(seed) {
  const [K, G] = trio(seed * 73 + 17);
  const h = (k, i) => hash3(k, i, seed, 730);
  const high = (x, z) => {
    const r = Math.hypot(x / 1.95, z / 1.8);
    return r >= 1 ? 0 : 1.2 * (1 - r) ** 1.25 * (0.86 + noise3(x * 1.5 + 5, 2, z * 1.5 + 5, seed) * 0.3);
  };
  const n = 20;
  const R = [1, 0.86, 0.7, 0.52, 0.34, 0.16, 0];
  shell(K, n, R.length - 1, (i, j) => {
    const q = ((i % n) / n) * TAU + (j % 2) * 0.12;
    const r = R[j] * (j === 0 ? 0.86 + h(i % n, 1) * 0.2 : 1);
    const [x, z] = [Math.cos(q) * r * 1.95, Math.sin(q) * r * 1.8];
    return [x, j ? high(x, z) + (h(i % n, j + 2) - 0.5) * 0.07 : 0, z];
  }, null, { wrap: true, smooth: 0.15, stuff: SKIN.BRASS, paint: (i, j) => shade(mix(GOLD[0], GOLD[1], h(i % n, j + 9)), j ? 0.95 : 0.7) });
  for (let k = 0; k < 62; k++) {
    const a = k * 2.4 + seed;
    const r = Math.sqrt((k + 0.5) / 62) * 1.98;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r * 0.93];
    const lean = r > 1.7 ? 0.12 : 0.9;
    coin(K, [x, high(x, z) + 0.035, z], [(h(k, 20) - 0.5) * lean + x * 0.3, 1, (h(k, 21) - 0.5) * lean + z * 0.3], 0.1 + h(k, 22) * 0.05, k + (h(k, 23) > 0.7 ? 1 : 0));
  }
  // The chest, on its back corner, its lid thrown open and coin run out over its lip.
  K.in([-0.82, 0.34, 0.42], { yaw: -0.3, pitch: 0.24, roll: 0.1 }, () => {
    const [w, t, d] = [0.72, 0.86, 0.5];
    const band = IRON.hi;
    const wood = (k) => shade(0x7a5230, 0.9 + (k % 3) * 0.08);
    K.boards([-w, 0, d], [w * 2, 0, 0], [0, t, 0], 4, 0.07, wood, { both: false });
    K.boards([w, 0, -d], [-w * 2, 0, 0], [0, t, 0], 4, 0.07, wood, { both: false });
    K.boards([w, 0, d], [0, 0, -d * 2], [0, t, 0], 4, 0.07, wood, { both: false });
    K.boards([-w, 0, -d], [0, 0, d * 2], [0, t, 0], 4, 0.07, wood, { both: false });
    for (const x of [-w * 0.86, 0, w * 0.86]) K.box(x - 0.055, 0, d, x + 0.055, t, d + 0.035, band, { stuff: SKIN.IRON, skip: 'n' });
    for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d]]) K.box(x - 0.045, 0, z - 0.045, x + 0.045, t + 0.02, z + 0.045, shade(band, 0.8), { stuff: SKIN.IRON });
    for (const z of [-d, d]) K.bar([-w - 0.04, t, z], [w + 0.04, t, z], 0.09, 0.05, band, { stuff: SKIN.IRON });
    for (const x of [-w, w]) K.bar([x, t, -d], [x, t, d], 0.09, 0.05, band, { stuff: SKIN.IRON });
    K.box(-0.12, t * 0.6, d + 0.03, 0.12, t * 0.92, d + 0.08, 0xc89a3a, { stuff: SKIN.BRASS });
    // The coin that is left in it, heaped to the brim.
    shell(K, 5, 4, (i, j) => [lerp(-w + 0.08, w - 0.08, i / 5), t - 0.1 + (i % 5 && j % 4 ? 0.1 + h(i, j + 30) * 0.12 : 0), lerp(-d + 0.08, d - 0.08, j / 4)], null, { smooth: 0.1, stuff: SKIN.BRASS, paint: (i, j) => mix(GOLD[0], GOLD[2], h(i, j + 40)) });
    for (let k = 0; k < 7; k++) coin(K, [(h(k, 41) - 0.5) * 1.1, t + 0.12, (h(k, 42) - 0.5) * 0.7], [h(k, 43) - 0.5, 1, h(k, 44) - 0.3], 0.1, k);
    // The lid: a barrel top of staves, hinged behind and leaning back.
    K.in([0, t + 0.02, -d - 0.02], { pitch: -1.92 }, () => {
      const m = 7;
      const arch = (k) => [Math.cos((k / m) * Math.PI) * d, Math.sin((k / m) * Math.PI) * d * 0.62];
      for (let k = 0; k < m; k++) {
        const [p, q] = [arch(k), arch(k + 1)];
        K.next().of(SKIN.WOOD, 'x');
        const f = (x0, x1, l) => [[x0, p[1] * l, d + p[0] * l], [x1, p[1] * l, d + p[0] * l], [x1, q[1] * l, d + q[0] * l], [x0, q[1] * l, d + q[0] * l]];
        const o = [0, p[1] + q[1], p[0] + q[0]];
        K.face(f(-w, w, 1), o, wood(k), { rims: [-1, 1, -1, 1] });
        K.face(f(-w, w, 0.88), o.map((v) => -v), 0x4a3220, { rims: [-1, 1, -1, 1] });
        K.of(SKIN.IRON);
        for (const x of [-w * 0.86, 0, w * 0.86]) K.face(f(x - 0.055, x + 0.055, 1.05), o, band);
        for (const s of [-1, 1]) K.face([...f(s * w, s * w, 1).slice(1, 3), ...f(s * w, s * w, 0.88).slice(1, 3).reverse()], [s, 0, 0], shade(band, 0.8));
        K.of();
      }
      for (const s of [-1, 1]) K.face([...Array.from({ length: m + 1 }, (_, k) => [s * w * 0.99, arch(k)[1] * 0.9, d + arch(k)[0] * 0.9])], [s, 0, 0], 0x6a4628, { stuff: SKIN.WOOD });
    });
  });
  // A knight's shield against the heap, quartered red and white.
  K.in([0.72, 0.78, 1.22], { yaw: 0.22, pitch: -0.42, size: 1 }, () => {
    shield(K, { r: 0.76, paint: 0xe2d8c4, rim: IRON.hi, boss: 0xd8a83a, boards: 6, sides: 18 });
    for (const q of [0.25, 0.75]) {
      const pts = Array.from({ length: 5 }, (_, k) => [Math.cos((q + k / 16) * TAU) * 0.66, Math.sin((q + k / 16) * TAU) * 0.66]);
      K.next().face([[0, 0, 0.032], ...pts.map(([x, y]) => [x, y, 0.032])], [0, 0, 1], 0xa8322a, { stuff: SKIN.WOOD });
    }
  });
  K.in([0.6, 2.98, -0.15], { roll: Math.PI - 0.06, pitch: 0.05, size: 2.1 }, () => sword(K, { len: 1.08, wide: 0.11, blade: 0xb8c0cc, grip: 0x7a2a20 }));
  if (seed % 2) K.in([-0.28, 1.02, -0.9], { yaw: 0.25, pitch: -0.3 }, () => wheel(K, { r: 0.98, wide: 0.13, spokes: 8 }));
  else {
    // A roll of cloth of the merchants' instead, half undone.
    K.turn([-0.8, 1.12, -0.72], [1, 0.1, 0.1], [[0.25, 0], [0.25, 1.3, 0x8a2c4a, SKIN.CLOTH]], { sides: 11 });
    for (const [x, s] of [[-0.8, -1], [0.49, 1]]) K.disc([x, x < 0 ? 1.12 : 1.25, x < 0 ? -0.72 : -0.59], [s, 0.1 * s, 0.1 * s], 0.25, 0xb04a68, { sides: 11, stuff: SKIN.CLOTH });
    K.cloth(4, 5, (i, j) => [-0.74 + i * 0.29, 1.1 - j * 0.17 + i * 0.03 + Math.sin(i * 2 + j) * 0.03, -0.46 + j * 0.13 + i * 0.03], (i, j) => (j % 2 ? 0x8a2c4a : 0x9c3854), { stuff: SKIN.CLOTH, out: [0, 1, 0.6], thin: 0.02 });
  }
  // A helm that has lost its head, a crown that has lost its own.
  K.in([1.42, 0.42, 0.34], { yaw: 0.6, roll: -0.35, pitch: 0.2 }, () => {
    K.turn([0, 0, 0], 'y', [[0.29, -0.12], [0.31, 0.02, IRON.lo], [0.31, 0.12, IRON.hi], [0.27, 0.3, IRON.hi], [0.15, 0.42, IRON.hi], [0, 0.47, IRON.hi]], { sides: 12, stuff: SKIN.IRON });
    K.turn([0, 0, 0], 'y', [[0.31, 0.0], [0.335, 0.03, 0xc89a3a], [0.335, 0.09, 0xc89a3a], [0.31, 0.12, 0xc89a3a]], { sides: 12, stuff: SKIN.BRASS });
    K.bar([0, 0.1, 0.32], [0, -0.16, 0.33], 0.08, 0.03, IRON.hi, { stuff: SKIN.IRON });
    for (const s of [-1, 1]) K.bar([s * 0.06, 0.0, 0.3], [s * 0.2, 0.0, 0.25], 0.03, 0.06, 0x14100e, { stuff: SKIN.DARK });
  });
  const top = [0.02, high(0.02, 0.42) + 0.1, 0.42];
  K.in(top, { pitch: 0.3, roll: 0.16 }, () => {
    K.turn([0, 0, 0], 'y', [[0.27, 0], [0.285, 0.13, GOLD[1]], [0.25, 0.13, GOLD[2]], [0.24, 0, GOLD[0]]], { sides: 12, stuff: SKIN.BRASS, smooth: false });
    for (let k = 0; k < 6; k++) {
      const q = (k / 6) * TAU;
      const [out, foot] = [polar(q, 1), [polar(q - 0.36, 0.27, 0.12), polar(q + 0.36, 0.27, 0.12)]];
      for (const [e, d] of [[1, 0], [-1, -0.03]]) K.next().of(SKIN.BRASS).face([...foot, polar(q, 0.31, 0.32)].map((p) => go(p, out, d)), go([0, 0, 0], out, e), GOLD[e > 0 ? 1 : 0]);
    }
    K.of();
  });
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + seed * 2;
    const r = 0.6 + h(k, 50) * 1.1;
    const p = [Math.cos(a) * r, 0, Math.sin(a) * r];
    p[1] = high(p[0], p[2]) + 0.07;
    const c = [0xff4060, 0x40d0ff, 0x60ff90][k % 3];
    G.next().turn(p, [(h(k, 51) - 0.5), 1, (h(k, 52) - 0.5)], [[0.03, -0.07], [0.085, 0.01, shade(c, 0.72)], [0.055, 0.05, c], [0, 0.052, shade(c, 1.15)]], { sides: 6, smooth: false });
  }
  return pieces(K, G);
}

/** A bed of embers and ash of radius r, its middle at y `h`; `lit` how many of its cells glow. Coals lie on it. */
function embers(K, G, r, h, seed, { n = 18, rings = 6, lit = 0.3, coals = 12, size = 0.14 } = {}) {
  const at = (i, j) => {
    const k = ((i % n) + n) % n;
    const t = 1 - j / rings;
    const a = (k / n) * TAU + (j % 2) * (Math.PI / n);
    const d = r * t * (0.96 + hash3(k, j, seed, 731) * 0.08);
    return [Math.cos(a) * d, 0.02 + h * (1 - t * t) * (0.8 + hash3(j < rings ? k : 0, j, seed, 732) * 0.4), Math.sin(a) * d];
  };
  const hot = (i, j) => hash3(((i % n) + n) % n, j, seed, 733) < lit * (0.4 + (j / rings) * 1.1);
  shell(K, n, rings, at, (i, j) => (hot(i, j) ? null : 0xffffff), { wrap: true, smooth: 0.4, stuff: SKIN.DARK, paint: (i, j) => mix(0x2a2422, 0x8a8078, clamp(hash3(i % n, j, seed, 734) * 0.9 - 0.1 + (j < 2 ? 0.25 : 0), 0, 1)) });
  shell(G, n, rings, at, (i, j) => (hot(i, j) ? 0xffffff : null), { wrap: true, smooth: 0, stuff: SKIN.BARE, paint: (i, j) => EMBER[clamp(Math.floor(hash3(i % n, j, seed, 735) * 2.2 + (j / rings) * 0.9), 0, 2)] });
  for (let k = 0; k < coals; k++) {
    const a = k * 2.4 + seed;
    const d = r * (0.25 + hash3(k, 1, seed, 736) * 0.62);
    const s = size * (0.7 + hash3(k, 2, seed, 736) * 0.6);
    K.chunk([Math.cos(a) * d, h * (1 - (d / r) ** 2) + s * 0.35, Math.sin(a) * d], [s * 1.3, s * 0.8, s], [0x1c1716, 0x2a2220, 0x6a625c][k % 3], { n: 7, seed: seed + k, stuff: SKIN.DARK, turn: a });
  }
}

/** A cooking fire's ring of stones, its embers glowing. The logs and the flame are drawn apart. */
export function buildFirePit(seed) {
  const [K, G] = trio(seed * 79 + 18);
  const n = 11;
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 737);
    const a = ((k + (h(1) - 0.5) * 0.3) / n) * TAU;
    const s = 0.3 + h(2) * 0.09;
    boulder(K, [Math.cos(a) * 1.28, s * 0.62, Math.sin(a) * 1.28], [s, s * 0.95, s * 0.95], seed * 13 + k, { moss: h(3) > 0.7 ? 0.5 : 0, cuts: 15, beds: 0, rock: { lo: 0x3c342e, mid: 0x70645a, hi: 0x9a8a74 } });
  }
  embers(K, G, 1.1, 0.16, seed, { n: 14, rings: 4, lit: 0.3, coals: 9, size: 0.1 });
  return pieces(K, G);
}

/** A tree trunk with a clay bowl of burning pitch lashed on top. The flame is drawn apart, 3.4 m up. */
export function buildGreatTorch(seed) {
  const [K, G] = trio(seed * 83 + 19);
  trunk(K, [0, 0, 0], [0.04 * (seed % 2 ? 1 : -1), 2.82, 0], 0.25, seed, { r1: 0.21, sides: 9, ends: '', knots: 2, ropes: [0.44, 0.9], turns: 4 });
  footing(K, 0.6, 8, 0.32, seed, {});
  // Three splints that hold the bowl.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + seed;
    K.line([polar(a, 0.27, 2.3), polar(a, 0.3, 2.68), polar(a, 0.66, 3.1)], 0.045, BARK.mid, { sides: 5, stuff: SKIN.ROUGH });
  }
  const band = (j, s) => (j % 2 ? OCHRE : CLAY);
  K.turn([0, 0, 0], 'y', [[0.2, 2.76], [0.42, 2.84, 0x6a3e28], [0.66, 3.04, 0x8a5434], [0.74, 3.14, 0x96603c], [0.8, 3.27, band], [0.86, 3.4, 0x96603c], [0.87, 3.48, 0xa87048], [0.78, 3.49, 0xb07a50], [0.72, 3.36, 0x4a2c20]], { sides: 16, stuff: SKIN.CLAY });
  // The pitch: a skin of black on it, split by the fire.
  const n = 12;
  const at = (i, j) => {
    const r = [0.74, 0.5, 0.24, 0][j];
    const q = (i / n) * TAU + j * 0.2;
    return [Math.cos(q) * r, 3.4 + (j ? hash3(j < 3 ? i % n : 0, j, seed, 738) * 0.06 : 0), Math.sin(q) * r];
  };
  shell(G, n, 3, at, null, { wrap: true, smooth: 0, stuff: SKIN.BARE, paint: (i, j) => EMBER[clamp(Math.floor(j * 0.7 + hash3(i % n, j, seed, 739) * 1.5), 0, 2)] });
  for (let k = 0; k < 5; k++) K.chunk(polar(k * 1.3 + seed, 0.3 + (k % 2) * 0.22, 3.42), [0.12, 0.06, 0.09], 0x241c18, { n: 6, seed: seed + k, stuff: SKIN.DARK, turn: k });
  return pieces(K, G);
}

/** A giant's club stood against the wall: a young tree torn up by the root, tusks driven into its head. It leans back to -z. */
export function buildGiantClub(seed) {
  const [K] = trio(seed * 89 + 20);
  const h = (k, i) => hash3(k, i, seed, 740);
  const at = (t) => [Math.sin(t * 3 + seed) * 0.09, t * 5.32, 0.12 - t * 1.42 + Math.sin(t * 4) * 0.05];
  const r = (t) => (t < 0.06 ? 0.5 + t * 3 : t < 0.42 ? 0.7 - (t - 0.06) * 0.7 : 0.448 - (t - 0.42) * 0.42);
  // Burls where the boughs were.
  const burl = (t, j) => [[0.14, 1], [0.27, 5], [0.36, 9]].reduce((s, [u, i]) => s + Math.max(0, 1 - Math.hypot((t - u) * 14, Math.min(Math.abs(j - i), 12 - Math.abs(j - i)) * 0.7)) * 0.16, 0);
  bole(K, along(at, 16), (t, j) => r(t) * (j % 2 ? 1.04 : 0.95) + burl(t, j), seed, { sides: 12, tones: { ...BARK, mid: 0x6b4c30 } });
  K.disc(go(at(1), [0, 1, -0.26], 0.005), [0, 1, -0.26], r(1) * 0.98, BARK.cut, { sides: 10, stuff: SKIN.END });
  const f = unit(sub(at(1), at(0)));
  // Tusks, wedged and bound.
  for (let k = 0; k < 7; k++) {
    const t = 0.08 + (k % 4) * 0.085;
    const a = k * 2.05 + h(k, 4) * 0.6 + 0.4;
    const d = [Math.cos(a), 0.3, Math.sin(a) * (Math.sin(a) < 0 ? 0.6 : 1)];
    const p = go(at(t), d, r(t) * 0.82);
    fang(K, p, go([0, 0, 0], unit(d), 0.52), 0.125, BONE, { bow: [0, 0.16, 0], rings: 4, sides: 6, seed: seed + k, root: 0.35 });
  }
  for (const t of [0.05, 0.2, 0.42]) lash(K, at(t), f, r(t) * 1.05, 2, { color: IRON.lo, thick: 0.05, sides: 12, stuff: SKIN.IRON });
  // The grip, bound in hide.
  for (let k = 0; k < 8; k++) K.turn(at(0.76 + k * 0.023), go(f, [0.12, 0, 0], k % 2 ? 1 : -1), [[r(0.8) * 1.02, -0.06], [r(0.8) * 1.2, 0, k % 2 ? 0xb89058 : 0xa07a48, SKIN.LEATHER], [r(0.8) * 1.02, 0.06, k % 2 ? 0xb89058 : 0xa07a48, SKIN.LEATHER]], { sides: 9 });
  K.line([at(0.95), go(at(0.93), [0.24, -0.3, 0.12], 1), go(at(0.9), [0.3, -0.78, 0.1], 1), go(at(0.9), [0.16, -0.95, 0.12], 1)], 0.03, 0x9a7048, { sides: 4, stuff: SKIN.LEATHER });
  footing(K, 0.62, 5, 0.16, seed, { squash: 0.9 });
  return pieces(K);
}

/** Where the King sleeps: straw a man deep, hides and fleeces sewn over it, a boulder for a pillow at -z. */
export function buildGiantBed(seed) {
  const [K] = trio(seed * 97 + 21);
  const h = (i, j, s = 1) => hash3(i, j, seed * 9 + s, 743);
  // The straw, squeezed out all round.
  const n = 26;
  const ring = (q, k) => {
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const r = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3) * k;
    return [c * r * 1.62, s * r * 2.86];
  };
  litter(K, n, 3, (i, j) => {
    const [x, z] = ring((i / n) * TAU, [1, 0.93, 0.82, 0.7][j] * (j ? 1 : 0.93 + h(i, 1) * 0.12));
    return [x, [0, 0.26, 0.42, 0.44][j] + (j ? h(i, j) * 0.08 : 0), z];
  }, seed, { wrap: true, dark: 0.66 });
  straws(K, 110, (c) => {
    const q = c(1) * TAU;
    const [x, z] = ring(q, 0.8 + c(2) * 0.24);
    return [[x, 0.05 + c(3) * 0.3, z], q + (c(4) - 0.5) * 2.4];
  }, seed, { up: 0.5, long: 0.3 });
  // The cover: skins of every coat, a hollow down it where he lies.
  const [nu, nv] = [12, 18];
  const cover = (i, j) => {
    const [u, v] = [(i / nu) * 2 - 1, j / nv];
    const hem = i === 0 || i === nu || j === 0 || j === nv;
    const x = u * 1.52 * (1 + (hem ? (h(i, j, 4) - 0.5) * 0.12 : 0)) + 0.05;
    const z = lerp(-1.62, 2.86, v) + (hem && j ? (h(i, j, 5) - 0.5) * 0.3 : 0);
    const roll = Math.max(0, 1 - Math.abs(u) ** 6) * (v > 0.94 ? 0.5 : 1);
    return [x, 0.36 + roll * (0.5 - Math.exp(-(u * u) * 5) * 0.2 + noise3(x * 1.3 + 5, 1, z * 1.1 + 9, seed) * 0.2) - (hem ? 0.12 : 0), z];
  };
  const coat = (i, j) => {
    const [a, b] = [Math.floor((i + (Math.floor(j / 5) % 2) * 2) / 4), Math.floor(j / 5)];
    return [[0x7a4a2c, 0xd8ccb0, 0x5e3c26, 0x9a6438], [0xd0c2a2, 0x86552f, 0x4a3022, 0x7a4a2c], [0x9a6438, 0x4a3022, 0x86552f, 0xc8b894], [0x5e3c26, 0x7a4a2c, 0xd8ccb0, 0x6a4630]][b % 4][((a % 4) + 4) % 4];
  };
  shell(K, nu, nv, cover, (i, j) => shade(coat(i, j), 0.9 + h(i, j, 6) * 0.2), { side: 1, smooth: 0.85, stuff: SKIN.CLOTH });
  // Its hem hangs over the straw; its seams are laced.
  for (const [i0, s] of [[0, -1], [nu, 1]]) shell(K, 1, nv, (i, j) => go(cover(i0, j), [s * 0.02, i ? -0.09 : 0, 0], 1), (i, j) => shade(coat(i0 ? nu - 1 : 0, j), 0.7), { side: s > 0 ? 1 : -1, smooth: 0.4, stuff: SKIN.LEATHER });
  shell(K, nu, 1, (i, j) => go(cover(i, nv), [0, j ? -0.09 : 0, 0.02], 1), (i) => shade(coat(i, nv - 1), 0.7), { side: 1, smooth: 0.4, stuff: SKIN.LEATHER });
  for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) {
    const [a, b] = [coat(i, j) !== coat(i - 1, j), j % 5 === 0];
    if ((!a && !b) || h(i, j, 7) < 0.25) continue;
    const p = go(cover(i, j), UP, 0.03);
    const d = a ? [0.13, 0, 0.04] : [0.04, 0, 0.13];
    K.bar(go(p, d, -1), go(p, d, 1), 0.035, 0.03, 0xcdb98e, { up: UP, stuff: SKIN.ROPE, skip: 'nfa' });
  }
  // The pillow, a fleece over it.
  boulder(K, [0.05, 0.62, -2.42], [1.1, 0.66, 0.66], seed * 3 + 2, { moss: 0, beds: 1 });
  wool(K, 14, 8, (i, j) => {
    const [u, v] = [(i / 14) * 2 - 1, (j / 8) * 2 - 1];
    const [x, z] = [u * (0.98 - Math.abs(v) ** 3 * 0.18), v * (0.74 - Math.abs(u) ** 3 * 0.14)];
    return [0.05 + x, 1.32 - Math.abs(u) ** 2.4 * 0.5 - Math.abs(v) ** 2.2 * 0.6, -2.4 + z];
  }, 0.055, FLEECE, { seed: seed + 3, side: 1, wrap: false });
  return pieces(K);
}

/** The butcher's block: the stump of a great tree, a cleaver sunk in it, a joint half cut. */
export function buildButcherBlock(seed) {
  const [K] = trio(seed * 101 + 22);
  K.footHigh = 0.8;
  const n = 26;
  const T = [[0, 1.5], [0.16, 1.4], [0.5, 1.27], [1.0, 1.22], [1.44, 1.24], [1.54, 1.21]];
  const wood = (i, j) => {
    const [y, r] = T[Math.min(T.length - 1, j)];
    const k = ((i % n) + n) % n;
    const q = (k / n) * TAU;
    // Five roots run out at its foot, and their ridges up its side.
    const root = Math.max(0, Math.cos(q * 5 + seed)) ** 2 * [0.2, 0.15, 0.06, 0.03, 0.02, 0.02][j] - (j < 2 ? 0.1 : 0);
    const g = r * (k % 2 ? 1.02 : 0.965) * (0.98 + hash3(k, j, seed, 744) * 0.05) + root;
    return [Math.cos(q) * g, y, Math.sin(q) * g];
  };
  shell(K, T.length - 1, n, (j, i) => wood(i, j), null, { side: -1, smooth: 0.45, stuff: SKIN.ROUGH, paint: (j, i) => (j === T.length - 1 ? BARK.hi : mix(BARK.lo, BARK.hi, clamp((i % 2 ? 0.62 : 0.14) + (hash3(i % n, j, seed, 745) - 0.5) * 0.5, 0, 1))) });
  // The top, its rings and the check that runs to its heart, scored by the cleaver.
  const top = Array.from({ length: n }, (_, i) => wood(i, T.length - 1));
  const o = [0, 1.585, 0];
  shell(K, n, 3, (i, j) => (j === 3 ? o : lerp3(top[((i % n) + n) % n], o, [0, 0.07, 0.5][j]).map((v, k) => (k === 1 && j ? 1.585 : v))), null, { wrap: true, smooth: 0.2, stuff: SKIN.END, paint: (i, j) => shade(BARK.cut, [0.72, 1, 0.92, 0.84][j]) });
  const on = (x, z, l) => [x, 1.587 + l, z];
  stroke(K, on, UP, [[0.05, 0], [0.5, -0.16], [1.12, -0.5]], (t) => 0.012 + t * 0.03, 0x3a2516, 0.004);
  for (let k = 0; k < 9; k++) {
    const h = (i) => hash3(k, i, seed, 746);
    const [x, z, a] = [(h(1) - 0.3) * 1.2, (h(2) - 0.5) * 1.5, 0.2 + h(3) * 0.5];
    stroke(K, on, UP, [[x - Math.cos(a) * 0.24, z - Math.sin(a) * 0.24], [x, z], [x + Math.cos(a) * 0.24, z + Math.sin(a) * 0.24]], (t) => 0.014 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0x7a5230, 0.004);
  }
  // Blood: soaked in, and run down over the lip.
  for (const [x, z, r, k] of [[-0.42, 0.42, 0.5, 1], [0.5, 0.62, 0.3, 2], [0.62, -0.5, 0.24, 3], [-0.86, -0.2, 0.2, 4]]) patch(K, on, UP, outline(x, z, r, 10, seed * 5 + k, 0.55), k % 2 ? 0x7a1814 : 0x8e2018, 0.008 + k * 0.001);
  for (const i of [5, 6, 8, 9, 14]) {
    const p = between(wood, T.length - 1);
    const d = 1.2 + hash3(i, 1, seed, 747) * 1.6;
    const P = along((t) => p(i + 0.5, T.length - 1 - t * d), 4);
    ribbon(K, P, P.map((v) => [v[0], 0.1, v[2]]), (t) => 0.075 * (1 - t * 0.55) + (t > 0.95 ? 0.02 : 0), 0x7e1a14, { stuff: SKIN.CLAY, lift: 0.045 });
  }
  // The cleaver, its corner deep in the wood.
  K.in([0.1, 1.5, -0.12], { roll: 0.12, yaw: 0.08 }, () => {
    const B = [[-0.62, 0.0], [0.58, -0.08], [0.6, 0.92], [0.5, 1.02], [-0.6, 1.06], [-0.64, 0.98]];
    K.next().of(SKIN.IRON, 'x');
    for (const s of [-1, 1]) {
      K.face(B.map(([x, y]) => [x, y, s * (0.012 + clamp(y, 0, 0.4) * 0.09)]), [0, 0, s], 0x9aa2ae, { rims: B.map(() => 1) });
      K.face([[-0.62, 0, s * 0.02], [0.58, -0.08, s * 0.02], [0.59, 0.2, s * 0.034], [-0.62, 0.24, s * 0.036]], [0, 0, s], 0xc8d0da);
    }
    for (let k = 1; k < B.length; k++) {
      const [p, q] = [B[k], B[(k + 1) % B.length]];
      const w = (y) => 0.012 + clamp(y, 0, 0.4) * 0.09;
      K.face([[p[0], p[1], -w(p[1])], [p[0], p[1], w(p[1])], [q[0], q[1], w(q[1])], [q[0], q[1], -w(q[1])]], [q[1] - p[1], p[0] - q[0], 0], 0x7c848e);
    }
    K.of();
    for (const s of [-1, 1]) K.disc([-0.42, 0.84, s * 0.05], [0, 0, s], 0.07, 0x1c1612, { sides: 8, stuff: SKIN.DARK });
    limb(K, [[0.56, 0.88, 0], [0.86, 1.02, 0], [1.2, 1.24, 0], [1.42, 1.44, 0]], (t) => 0.085 + 0.028 * Math.sin(t * 9) + (t > 0.9 ? 0.03 : 0), null, { sides: 8, stuff: SKIN.ROUGH, paint: (t, q, k, j) => mix(BARK.lo, BARK.hi, 0.3 + (j % 2) * 0.35), capB: BARK.cut });
    lash(K, [0.68, 0.94, 0], [1, 0.5, 0], 0.1, 3, { thick: 0.03, sides: 7 });
  });
  // The joint: a haunch, the bone out of its end, slices off it.
  const c = [-0.62, 1.94, 0.52];
  limb(K, [[c[0] - 0.42, c[1] - 0.02, c[2] - 0.06], [c[0] - 0.36, c[1], c[2] - 0.05], [c[0] - 0.12, c[1] + 0.03, c[2] - 0.02], [c[0] + 0.14, c[1], c[2]], [c[0] + 0.33, c[1] - 0.04, c[2] + 0.03]], (t) => [0.2, 0.31, 0.39, 0.36, 0.31][Math.round(t * 4)], null, { sides: 11, smooth: 0.8, stuff: SKIN.LEATHER, paint: (t, q, k, j) => mix(three(MEAT, 0.3 + hash3(j, k, seed, 748) * 0.5), MEAT.fat, Math.cos(q) > 0.55 ? 0.55 : hash3(k, j, seed, 749) > 0.8 ? 0.4 : 0), capA: MEAT.lo });
  const e = [c[0] + 0.33, c[1] - 0.04, c[2] + 0.03];
  const face = unit([0.21, -0.04, 0.03]);
  for (const [r, l, t] of [[0.31, 0.002, MEAT.fat], [0.265, 0.01, MEAT.mid], [0.1, 0.018, 0xf0e2c8], [0.055, 0.024, 0xb05a48]]) K.disc(go(e, face, l), face, r, t, { sides: 11, stuff: SKIN.LEATHER });
  K.rod([c[0] - 0.4, c[1], c[2] - 0.06], [c[0] - 0.72, c[1] + 0.12, c[2] - 0.12], [0.07, 0.06], BONE.hi, { sides: 7, stuff: SKIN.BONE, ends: '' });
  for (const s of [-1, 1]) blobby(K, [c[0] - 0.75, c[1] + 0.13, c[2] - 0.12 + s * 0.06], 0.085, () => BONE.hi, { sides: 6, rows: 4, stuff: SKIN.BONE });
  for (let k = 0; k < 2; k++) K.in([0.02 + k * 0.17, 1.6 + k * 0.05, 0.72 + k * 0.03], { roll: 0.16 + k * 0.2, yaw: k }, () => K.turn([0, 0, 0], 'y', [[0.27, 0], [0.28, 0.05, MEAT.fat], [0.24, 0.052, MEAT.fat], [0, 0.054, MEAT.mid]], { sides: 10, stuff: SKIN.LEATHER }));
  return pieces(K);
}

/** The print of a bare foot a metre and a half long, trodden in: a rim of mud pushed up round the sole and five toes. Its toes point to -z. */
export function buildFootprint(seed) {
  const [K] = trio(seed * 103 + 23);
  K.foot = 1;
  K.of(SKIN.EARTH);
  const side = seed % 2 ? 1 : -1;
  const [mud, wet, deep] = [0x6a5038, 0x4c3626, 0x3a281c];
  const press = (P, m, w, way = 1) => {
    const n = P.length;
    shell(K, n, 3, (i, j) => {
      const p = P[((i % n) + n) % n];
      const k = [w, 1, 0.8, 0][j];
      return [m[0] + (p[0] - m[0]) * k, [0.002, 0.034 - hash3(i % n, 1, seed, 750) * 0.012, 0.012, 0.01][j], m[1] + (p[1] - m[1]) * k];
    }, null, { wrap: true, side: way, smooth: 0.5, paint: (i, j) => [mud, shade(mud, 1.12), wet, deep][j] });
  };
  // Heel, arch and ball.
  const S = [[0, 1.26], [0.26, 1.16], [0.34, 0.86], [0.28, 0.46], [0.3, 0.06], [0.46, -0.34], [0.46, -0.66], [0.2, -0.82], [-0.2, -0.78], [-0.44, -0.56], [-0.42, -0.16], [-0.3, 0.24], [-0.3, 0.72], [-0.24, 1.12]];
  press(S.map(([x, z]) => [x * side * 1.2, z]), [0.02 * side, 0.1], 1.13, -side);
  for (let k = 0; k < 5; k++) {
    const x = (0.44 - k * 0.235) * side;
    const r = 0.165 - k * 0.02;
    const z = -1.06 + Math.abs(k - 0.8) ** 1.5 * 0.062;
    press(Array.from({ length: 7 }, (_, i) => [x + Math.cos((i / 7) * TAU) * r * 0.86, z + Math.sin((i / 7) * TAU) * r * 1.15]), [x, z], 1.3);
  }
  K.of();
  return pieces(K);
}

/** One of the two pillars by each rolled stone: boulders stacked as no man could stack them, a skull on top. It looks to -z. */
export function buildGatePost(seed) {
  const [K] = trio(seed * 107 + 24);
  K.footHigh = 1.4;
  const h = (k, i) => hash3(k, i, seed, 751);
  // Each sits on the last one's crown, sunk in where it has ground itself a bed.
  let y = -0.2;
  let rope = 0;
  for (let k = 0; k < 6; k++) {
    const r = [1.62, 1.5, 1.4, 1.28, 1.16, 0.94][k] * (0.96 + h(k, 1) * 0.08);
    const tall = [0.92, 0.86, 0.84, 0.8, 0.76, 0.62][k];
    const [x, z] = [(h(k, 3) - 0.5) * 0.24, (h(k, 4) - 0.5) * 0.2];
    if (k === 4) rope = y + tall * 0.62;
    const top = boulder(K, [x, y + tall * 0.7, z], [r, tall, r * (0.9 + h(k, 5) * 0.12)], seed * 17 + k, { moss: k === 5 ? 0 : 0.42 + (k % 2) * 0.16, cuts: 22, beds: 1 + (k % 2) });
    y = Math.min(top(0, 0), top(0.4, 0), top(-0.4, 0), top(0, 0.4), top(0, -0.4)) - (k < 5 ? 0.16 : 0.1);
  }
  for (const [x, z, r] of [[-1.42, -1.0, 0.56], [1.32, 1.12, 0.5], [1.3, -1.1, 0.42]]) boulder(K, [x, r * 0.5, z], [r, r * 0.92, r * 0.94], seed * 17 + 9 + Math.round(x * 3), { moss: 0.6 });
  // Rope round the last but one, teeth on it.
  for (let k = 0; k < 3; k++) K.turn([0, rope + (k - 1) * 0.13, 0], [0.02 * k, 1, 0.03], [[1.0, -0.075], [1.2 - Math.abs(k - 1) * 0.02, 0, shade(ROPE_C, 0.88 + k * 0.08), SKIN.ROPE], [1.0, 0.075, shade(ROPE_C, 0.88 + k * 0.08), SKIN.ROPE]], { sides: 18 });
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    fang(K, polar(a, 1.16, rope - 0.12), [Math.cos(a) * 0.08, -0.46 - h(k, 6) * 0.16, Math.sin(a) * 0.08], 0.095, BONE, { bow: polar(a, -0.06), rings: 3, sides: 5, seed: seed + k, root: 0.4 });
  }
  K.in([0, y, -0.2], { yaw: Math.PI, pitch: 0.12 }, () => beastSkull(K, 1.62, { seed, horns: 0.86 }));
  return pieces(K);
}

/** The painted wheel of stone that shuts each way, `R` in radius and rolled along x, its middle at the origin. The eye is on both faces. */
export function buildRolledStone(R) {
  const seed = 5;
  const [K, G] = trio(seed);
  K.foot = 1;
  const n = 40;
  const h = (i, j) => hash3(((i % n) + n) % n, j, seed, 752);
  // Out along its face from hub to rim, over the tread and back: [share of R, half thickness].
  const F = [[0.5, 1.02], [0.62, 1.03], [0.74, 1.06], [0.765, 1.18], [0.9, 1.2], [0.925, 1.1], [0.975, 1.0], [1, 0.74], [1, 0]];
  const prof = [...F.map(([u, z]) => [u, z]), ...F.slice(0, -1).reverse().map(([u, z]) => [u, -z])];
  const at = (i, j) => {
    const [u, z] = prof[Math.max(0, Math.min(prof.length - 1, j))];
    const q = (i / n) * TAU;
    // Its rim has been knocked about by every wall it has met.
    const chip = u > 0.95 ? (h(i, Math.sign(z) + 2) > 0.78 ? 0.055 : 0) + (h(i, 5) - 0.5) * 0.022 : 0;
    const r = R * (u - chip);
    return [Math.cos(q) * r, Math.sin(q) * r, z * (1 + (h(i, j + 9) - 0.5) * (u < 0.7 ? 0 : 0.05)) - Math.sign(z) * chip * 2];
  };
  const stone = (p, j) => shade(dun(p, 0.1, seed, 0), [0.9, 0.94, 0.72, 0.98, 1.06, 0.8, 1.0, 1.1, 0.92][j < 9 ? j : 16 - j] ?? 1);
  shell(K, n, prof.length - 1, at, null, { wrap: true, side: 1, smooth: 0.3, stuff: SKIN.STONE, paint: (i, j, p) => stone(p, j) });
  for (const s of [-1, 1]) {
    const Z = [0, 0, s];
    const on = (x, y, l) => [x, y, s * (1.02 + l)];
    const ring = (u, k = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * TAU) * u * R * k, Math.sin((i / n) * TAU) * u * R]);
    const band = (S, a, b, color, l, stuff, la = l) => {
      const [A, B] = [ring(a), ring(b)];
      S.next();
      for (let i = 0; i < n; i++) S.face([on(...A[i], la), on(...A[i + 1], la), on(...B[i + 1], l), on(...B[i], l)], Z, typeof color === 'function' ? color(i) : color, { stuff });
    };
    // Dressed stone, then the eye cut into it and painted: clay, soot, an iris that burns.
    band(K, 0.51, 0.435, (i) => shade(0x867763, 0.94 + h(i, 20) * 0.1), 0.0, SKIN.STONE);
    band(K, 0.435, 0.32, (i) => shade(CLAY, 0.93 + h(i, 21) * 0.09), 0.05, SKIN.CLAY, 0.0);
    band(K, 0.32, 0.27, SOOT, 0.03, SKIN.CLAY, 0.05);
    band(G, 0.27, 0.235, 0xd8741a, -0.02, SKIN.BARE, 0.03);
    band(G, 0.235, 0.14, 0xffc83a, -0.03, SKIN.BARE, -0.02);
    band(G, 0.14, 0, 0xfff2b0, -0.03, SKIN.BARE);
    K.next().face(Array.from({ length: 12 }, (_, k) => on(Math.cos((k / 12) * TAU) * R * 0.05, Math.sin((k / 12) * TAU) * R * 0.245, 0.02)), Z, 0x120c08, { stuff: SKIN.DARK });
    // Sixteen rays, ochre and clay by turns, their paint worn thin at the tips.
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * TAU;
      const long = (k % 2 ? 0.66 : 0.72) + h(k, 22) * 0.02;
      const P = (u, w) => on(Math.cos(a) * u * R - Math.sin(a) * w * R, Math.sin(a) * u * R + Math.cos(a) * w * R, 0.045);
      K.next().face([P(0.465, -0.03), P(0.465, 0.03), P(long * 0.86, 0.022), P(long, 0), P(long * 0.86, -0.022)], Z, k % 2 ? CLAY : OCHRE, { stuff: SKIN.CLAY });
    }
    // Notches cut through the raised ring, one for each time it was shut on someone.
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU + 0.06;
      if (h(k, 23) < 0.12) continue;
      const P = (u, w) => [Math.cos(a) * u * R - Math.sin(a) * w, Math.sin(a) * u * R + Math.cos(a) * w, s * 1.225];
      K.next().face([P(0.785, -0.05), P(0.785, 0.05), P(0.88, 0.085), P(0.88, -0.085)], Z, 0x30271f, { stuff: SKIN.DARK });
    }
    // Cracks run in from the rim.
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + (s > 0 ? 0.4 : 1.1);
      const pts = Array.from({ length: 6 }, (_, i) => {
        const [u, b] = [0.96 - i * 0.085, a + (h(k * 7 + i, 24) - 0.5) * 0.16];
        const z = u > 0.915 ? 1.12 : u > 0.75 ? 1.22 : 1.07;
        return [Math.cos(b) * u * R, Math.sin(b) * u * R, s * z];
      });
      ribbon(K, pts, pts.map(() => Z), (t) => 0.055 * (1 - t) + 0.006, 0x2a211a, { stuff: SKIN.DARK, lift: 0.02 });
    }
  }
  return pieces(K, G);
}

/** A great dressed stone of the seat, its corners struck off, moss on its upper face where `moss`. */
function hewn(K, x0, y0, z0, x1, y1, z1, k, { moss = 0, b = 0.14 } = {}) {
  block(K, x0, y0, z0, x1, y1, z1, shade(mix(ROCK.mid, ROCK.hi, 0.25 + hash3(k, 1, 7, 753) * 0.5), 0.92 + hash3(k, 2, 7, 753) * 0.16), { b, all: true, stuff: SKIN.STONE });
  if (hash3(k, 3, 7, 753) >= moss) return;
  K.of(SKIN.LEAF).next().mound(lerp(x0, x1, 0.2 + hash3(k, 4, 7, 753) * 0.6), z1 - 0.34, [Math.min(0.9, (x1 - x0) * 0.4), 0.26], 0.09, MOSS, { y: y1, seed: k, rings: 2, sides: 9, hem: 0 });
  K.of();
}

/** The King's seat: standing slabs, boulders and tusks, skulls along its step, hides on it and his eye over it. Faces +z. */
export function buildKingSeat() {
  const seed = 9;
  const [K, G] = trio(seed);
  K.footHigh = 1.6;
  const h = (k, i) => hash3(k, i, seed, 754);
  // Three steps of great flags.
  for (const [s, [w, z0, z1, y0, y1, n]] of [[6.2, -3.9, 4.4, 0, 0.6, 6], [5.4, -3.7, 3.6, 0.58, 1.2, 5]].entries()) {
    for (let k = 0; k < n; k++) {
      const [a, b] = [-w + ((k + (k ? (h(k, s) - 0.5) * 0.3 : 0)) / n) * w * 2, -w + ((k + 1 + (k < n - 1 ? (h(k + 1, s) - 0.5) * 0.3 : 0)) / n) * w * 2];
      const deep = z1 - (h(k, s + 3) * 0.12);
      hewn(K, a + 0.02, y0, z1 - 1.6, b - 0.02, y1 - h(k, s + 5) * 0.05, deep, s * 10 + k, { moss: 0.5 });
      if (k === 0 || k === n - 1) for (let q = 0; q < 2; q++) hewn(K, a + 0.02, y0, lerp(z0, z1 - 1.62, q / 2), b - 0.02, y1 - h(k, s + 8 + q) * 0.05, lerp(z0, z1 - 1.62, (q + 1) / 2) - 0.03, 40 + s * 10 + k * 2 + q, { moss: 0.4 });
    }
  }
  // The seat itself, one stone, worn in the middle; its two arms.
  shell(K, 12, 4, (i, j) => {
    const u = (i / 12) * 2 - 1;
    const p = [[1.18, 1.92], [2.72, 1.9], [2.98, 1.72], [2.94, 0.2], [2.96, -1.7]][j];
    return [u * 2.4, p[0] - (j > 1 ? (1 - u * u) * 0.12 : 0) + (hash3(i, j, seed, 755) - 0.5) * 0.05, p[1] + (j < 2 ? (hash3(i, j, seed, 756) - 0.5) * 0.12 : 0)];
  }, null, { side: -1, smooth: 0.3, stuff: SKIN.STONE, paint: (i, j, p) => dun(p, j > 1 ? 0.5 : 0, seed, 0) });
  for (const s of [-1, 1]) K.in([s * 3.18, 1.16, 0.12], 0, () => menhir(K, seed + s, { tall: 3.62, w: 0.95, d: 2.2, taper: 0.03, lean: 0.04, crown: 0.3, beds: [1.9], moss: 0.3 }));
  // Slabs to either side of the back, each hung with a shield.
  for (const [s, tall] of [[-1, 9.2], [1, 8.24]]) {
    let slab;
    K.in([s * 3.5, 1.0, -2.55], { yaw: -s * 0.08 }, () => {
      slab = menhir(K, seed + 4 + s, { tall: tall - 1, w: 1.45, d: 0.9, taper: 0.03, crown: 0.7, beds: [2.6], moss: 0.5 });
      const p = slab.front(s * 0.02, 5.6, 0.02);
      K.in(p, { roll: s * 0.1 }, () => {
        shield(K, { r: 0.92, paint: s < 0 ? 0x9a2c24 : 0x34505e, rim: IRON.hi, boss: 0xd8a83a, boards: 7, sides: 20 });
        K.turn([0, 0, 0.022], 'z', [[0.62, 0], [0.6, 0.014, 0xd8a83a, SKIN.WOOD], [0.46, 0.014, 0xd8a83a, SKIN.WOOD], [0.44, 0, 0xd8a83a, SKIN.WOOD]], { sides: 20, smooth: false });
      });
      K.line([go(p, [0, 0.8, 0.02], 1), go(p, [s * 0.06, 1.55, 0.06], 1)], 0.045, ROPE_C, { sides: 5, ends: false });
      K.turn(go(p, [s * 0.06, 1.55, 0], 1), 'z', [[0.09, 0], [0.09, 0.2, 0x6a4628, SKIN.ROUGH], [0, 0.21, BARK.cut, SKIN.END]], { sides: 7 });
    });
  }
  // The back: one stone thirteen metres high, his eye on it.
  let back;
  K.in([0, 1.0, -2.75], 0, () => {
    back = menhir(K, seed + 8, { tall: 12.35, w: 2.5, d: 1.15, taper: 0.035, lean: 0.02, crown: 1.2, beds: [2.2, 11.1], moss: 0.5 });
    const mark = (x, y, l) => back.front(x, y + 9.05, l);
    G.in([0, 1.0, -2.75], 0, () => eye(K, G, mark, [0, 0, 1], 1.36, { rays: 20, seed }));
    // The hide of the first beast he killed, pegged up behind him.
    const n = 22;
    const pelt = (i, k, lift) => {
      const q = (i / n) * TAU;
      const [c, s] = [Math.cos(q), Math.sin(q)];
      const r = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25 * (0.86 + 0.16 * Math.abs(Math.cos(q * 2 + 0.785)) ** 3 * -1 + 0.14 + hash3(i % n, 1, seed, 757) * 0.05);
      return back.front(c * r * 1.72 * k, 4.7 + s * r * 2.35 * k, lift + (1 - k) * 0.05);
    };
    const K1 = [1, 0.85, 0.5, 0];
    shell(K, n, 3, (i, j) => pelt(((i % n) + n) % n, K1[j], 0.08), null, { wrap: true, side: -1, smooth: 0.6, stuff: SKIN.LEATHER, paint: (i, j, p) => mix(three(HIDE, 0.25 + j * 0.2 + (noise3(p[0] + 4, p[1], 1, seed) - 0.5) * 0.7), HIDE.lo, noise3(p[0] * 0.9 + 9, p[1] * 0.8, 3, seed) > 0.58 ? 0.8 : 0) });
    shell(K, n, 1, (i, j) => pelt(((i % n) + n) % n, 1, j ? 0.08 : 0), () => HIDE.lo, { wrap: true, side: -1, smooth: 0, stuff: SKIN.LEATHER });
    for (const [x, y] of [[-1.4, 6.6], [1.4, 6.6], [-1.42, 4.6], [1.42, 4.6]]) K.turn(back.front(x, y, 0.06), 'z', [[0.1, 0], [0.13, 0.1, BONE.mid, SKIN.BONE], [0, 0.16, BONE.hi, SKIN.BONE]], { sides: 6 });
  });
  // A fleece over the seat, its forelegs hung down the front.
  wool(K, 16, 11, (i, j) => {
    const [u, v] = [(i / 16) * 2 - 1, j / 11];
    const w = 2.02 - 0.16 * Math.sin(v * 9) - (v > 0.92 ? 0.5 : 0);
    const z = v < 0.6 ? lerp(-1.6, 1.86, v / 0.6) : 1.98 + Math.sin((v - 0.6) * 4) * 0.08;
    const y = v < 0.6 ? 3.04 - (1 - u * u) * 0.12 : 3.0 - ((v - 0.6) / 0.4) * (1.15 + 0.35 * Math.cos(u * 6));
    return [u * w, y, z];
  }, 0.1, FLEECE, { seed, side: 1, wrap: false });
  // Tusks as long as a boat, up out of the arms and in over the seat, ringed with copper.
  for (const s of [-1, 1]) {
    const tusk = (t) => [s * (3.35 + Math.sin(t * 2.7) * 1.72 - t * 0.55), 3.9 + t * 5.4 - t * t * 0.35, 1.6 + Math.sin(t * Math.PI) * 0.85];
    limb(K, along(tusk, 14), (t) => 0.62 * (1 - t) ** 0.62 + 0.03, null, { sides: 11, smooth: 0.8, stuff: SKIN.BONE, paint: (t, q, k, j) => mix(three(BONE, 0.3 + t * 0.6 + Math.cos(q) * 0.15 + (hash3(j, 1, seed, 758) - 0.5) * 0.25), 0x7a5c3c, t < 0.12 ? 0.5 : 0) });
    for (const t of [0.13, 0.3]) {
      const d = unit(sub(tusk(t + 0.02), tusk(t - 0.02)));
      const r = 0.62 * (1 - t) ** 0.62 + 0.03;
      K.turn(tusk(t), d, [[r * 0.98, -0.2], [r * 1.14, -0.15, 0x9a5a30, SKIN.BRASS], [r * 1.12, 0.15, 0xb87040, SKIN.BRASS], [r * 0.96, 0.2, 0x9a5a30, SKIN.BRASS]], { sides: 14 });
    }
    footing(K, 0.72, 7, 0.34, seed + s, { at: [s * 3.4, 4.62, 1.5], squash: 0.6 });
  }
  // The skulls of those who came to ask for something.
  for (let k = 0; k < 6; k++) {
    const x = (k < 3 ? -4.9 + k * 1.42 : 2.06 + (k - 3) * 1.42);
    K.in([x, 0.56, 3.6 + (h(k, 20) - 0.5) * 0.12], { yaw: (h(k, 21) - 0.5) * 0.5, pitch: 0.06, roll: (h(k, 22) - 0.5) * 0.14 }, () => beastSkull(K, 1.0, { seed: seed + k, horns: k % 3 === 1 ? 0 : 0.42 }));
  }
  footing(K, 5.9, 9, 0.44, seed, { from: 0.1, turn: Math.PI - 0.2, squash: 0.72, spread: 0.06 });
  return pieces(K, G);
}

/** The hearth in the middle of his hall: boulders in a ring twelve metres across, a bed of embers. The fire over it is drawn apart. */
export function buildGreatHearth() {
  const seed = 6;
  const [K, G] = trio(seed);
  K.footHigh = 0.9;
  const n = 17;
  for (let k = 0; k < n; k++) {
    const h = (i) => hash3(k, i, seed, 759);
    const a = ((k + (h(1) - 0.5) * 0.25) / n) * TAU;
    const r = 0.98 + h(2) * 0.16;
    boulder(K, [Math.cos(a) * 4.76, 0.66 + h(3) * 0.12, Math.sin(a) * 4.76], [r, 0.86 + h(4) * 0.14, r * (0.92 + h(5) * 0.1)], seed * 31 + k, { moss: h(6) > 0.5 ? 0.45 : 0.05, rock: { lo: 0x443a33, mid: 0x776a5b, hi: 0xa08f78 } });
    // The side to the fire, black with it.
    if (k % 3 === 0) boulder(K, [Math.cos(a + 0.18) * 3.78, 0.2, Math.sin(a + 0.18) * 3.78], [0.36, 0.3, 0.3], seed * 31 + 40 + k, { moss: 0, cuts: 10, beds: 0, rock: { lo: 0x1c1715, mid: 0x342c28, hi: 0x544a42 } });
  }
  embers(K, G, 4.35, 0.42, seed, { n: 30, rings: 9, lit: 0.36, coals: 34, size: 0.2 });
  return pieces(K, G);
}

/** The spit over it: two forked trunks, a pole a mast's length, a whole ox on it. Along x, the beast's head to +x. */
export function buildGreatSpit() {
  const seed = 8;
  const [K] = trio(seed);
  K.footHigh = 1.2;
  const y = 5.95;
  for (const s of [-1, 1]) {
    const x = s * 6.05;
    trunk(K, [x, 0, 0], [x, 5.5, 0], 0.5, seed + s, { r1: 0.4, sides: 12, ends: '', knots: 2, ropes: [0.32, 0.6], turns: 3 });
    for (const e of [-1, 1]) trunk(K, [x, 5.2, e * 0.12], [x + e * 0.06, 7.05 - (e * s > 0 ? 0 : 0.22), e * 0.92], 0.28, seed + s * 3 + e, { r1: 0.2, sides: 9, ends: 'b', step: 0.6 });
    lash(K, [x, 5.3, 0], UP, 0.46, 3, { thick: 0.075, sides: 11 });
    footing(K, 0.86, 9, 0.46, seed + s, {});
    trunk(K, [x + s * 0.75, 0.05, -1.2], [x + s * 0.12, 3.2, -0.24], 0.17, seed + s * 5, { sides: 8, ends: '' });
  }
  trunk(K, [-6.94, y, 0], [6.9, y, 0], 0.2, seed + 9, { r1: 0.18, sides: 9, step: 1.4 });
  // The ox: haunch, belly, shoulder, neck; browned above, black below, shining where the fat has run.
  const B = [[-3.0, 0.3, 0.06], [-2.8, 0.74, 0.04], [-2.3, 1.02, 0], [-1.5, 1.1, -0.08], [-0.6, 1.2, -0.16], [0.3, 1.22, -0.14], [1.1, 1.18, 0.0], [1.7, 1.02, 0.1], [2.15, 0.74, 0.16], [2.5, 0.56, 0.14]];
  const n = 16;
  const body = (i, j) => {
    const [x, r, dy] = B[Math.max(0, Math.min(B.length - 1, j))];
    const q = (i / n) * TAU;
    const g = r * (1 + (hash3(((i % n) + n) % n, j, seed, 760) - 0.5) * 0.05);
    return [x, y + dy + Math.sin(q) * g, Math.cos(q) * g * 0.9];
  };
  const roast = (p, k) => {
    const up = clamp((p[1] - y) / 1.1, -1, 1);
    const v = noise3(p[0] * 1.3 + 9, p[1] * 1.6, p[2] * 1.6 + 5, seed);
    return mix(up > 0 ? mix(0x9a4a1e, 0xc4702e, up * 0.7 + v * 0.4) : mix(0x9a4a1e, 0x3c1c10, -up * 0.9 + (v - 0.5) * 0.5), 0xe0a060, k > 0.9 && up > -0.3 ? 0.35 : 0);
  };
  shell(K, n, B.length - 1, body, null, { wrap: true, side: 1, smooth: 0.85, stuff: SKIN.LEATHER, paint: (i, j, p) => roast(p, hash3(i % n, j, seed, 761)) });
  K.next().face(Array.from({ length: n }, (_, i) => body(i, 0)), [-1, 0, 0], 0x6a2c14, { stuff: SKIN.LEATHER });
  // Scored along its ribs, and one flank already carved.
  const spot = between(body, B.length - 1);
  for (const [i0, i1] of [[7.2, 10.4], [0.8, -2.4]]) for (let k = 0; k < 7; k++) {
    const P = along((t) => spot(lerp(i0, i1, t), 2.3 + k * 0.62 + t * 0.35), 5);
    ribbon(K, P, P.map((p) => [0, p[1] - y, p[2]]), (t) => 0.055 * Math.sin(Math.PI * clamp(t, 0.06, 0.94)), k % 2 ? 0xe0a070 : 0x4a2010, { stuff: SKIN.LEATHER, lift: 0.03 });
  }
  // Legs drawn up and tied to the pole.
  for (const s of [-1, 1]) {
    for (const [x, d, l] of [[-2.3, -1, 1.06], [1.45, 1, 0.98]]) {
      const P = [[x, y - 0.36, s * 0.66], [x - d * 0.5, y - 1.08, s * 0.92], [x + d * 0.36, y - 1.34 * l, s * 0.76], [x + d * 0.98, y - 1.12, s * 0.5]];
      limb(K, P.flatMap((p, k) => (k < 3 ? [p, lerp3(p, P[k + 1], 0.5)] : [p])), (t) => 0.42 * (1 - t) ** 0.8 + 0.12, null, { sides: 8, smooth: 0.8, stuff: SKIN.LEATHER, paint: (t, q, k, j) => mix(0xb0602a, 0x3a1c10, clamp(t * 0.8 + (hash3(k, j, seed, 762) - 0.5) * 0.4, 0, 1)) });
      K.turn(go(P[3], [d * -0.04, 0.0, 0], 1), [d, 0.24, -s * 0.24], [[0.13, 0], [0.17, 0.12, 0x2a1c16, SKIN.BONE], [0.14, 0.32, 0x3a2a20, SKIN.BONE], [0, 0.33, 0x3a2a20, SKIN.BONE]], { sides: 7 });
      lash(K, lerp3(P[2], P[3], 0.7), sub(P[3], P[2]), 0.18, 2, { thick: 0.045, sides: 7 });
      K.line([P[3], [x + d * 0.92, y - 0.5, s * 0.34], [x + d * 0.9, y + 0.1, s * 0.2]], 0.035, ROPE_C, { sides: 4, ends: false });
    }
  }
  for (const [x, r, dy] of [[-2.55, 0.96, 0.02], [-1.0, 1.18, -0.11], [0.75, 1.23, -0.07], [2.2, 0.75, 0.16]]) K.turn([x, y + dy, 0], 'x', [[r, -0.09], [r + 0.07, 0, ROPE_C], [r, 0.09, shade(ROPE_C, 0.9)]], { sides: 16, squash: 0.9, stuff: SKIN.ROPE });
  // Its head, horns and all.
  const H = [[2.4, 0.5, 0.54, 0.14], [2.75, 0.46, 0.52, 0.16], [3.0, 0.48, 0.5, 0.14], [3.3, 0.4, 0.42, 0.02], [3.62, 0.3, 0.33, -0.12], [3.9, 0.29, 0.28, -0.22], [4.02, 0.2, 0.18, -0.24]];
  const head = (i, j) => {
    const [x, w, r, dy] = H[Math.max(0, Math.min(H.length - 1, j))];
    const q = ((((i % 10) + 10) % 10) / 10) * TAU + TAU / 20;
    return [x + Math.sin(q) * 0.1, y + dy + Math.sin(q) * r, Math.cos(q) * w];
  };
  shell(K, 10, H.length - 1, head, null, { wrap: true, side: 1, smooth: 0.75, stuff: SKIN.LEATHER, paint: (i, j, p) => mix(roast(p, 0), 0x3a1c10, j > 4 ? 0.6 : 0.15) });
  K.next().face(Array.from({ length: 10 }, (_, i) => head(i, H.length - 1)), [1, 0, 0], 0x1c100c, { stuff: SKIN.LEATHER });
  for (const s of [-1, 1]) {
    horn(K, (t) => [2.86 - t * 0.12, y + 0.5 + t * t * 0.62, s * (0.36 + Math.sin(t * 1.9) * 0.72)], 0.14, [0xa08e6e, 0xf0e6cc], { rings: 8, sides: 7, seed: seed + s });
    K.disc([3.22, y + 0.2, s * 0.425], [0.35, 0.25, s], 0.075, 0x140c08, { sides: 7, stuff: SKIN.DARK });
    K.disc([4.02, y - 0.16, s * 0.1], [1, 0.3, s * 0.4], 0.05, 0x0e0806, { sides: 6, stuff: SKIN.DARK });
    K.of(SKIN.LEATHER).next().leaf({ at: [2.78, y + 0.36, s * 0.42], yaw: s * (Math.PI / 2 + 0.4), up: 0.1, down: -0.5, len: 0.46, w: [0.16, 0.2, 0.12], color: 0x7a3a1a, point: true });
    K.of();
  }
  return pieces(K);
}
