import { along, blobby, hash3, limb, mix, pick, polar, shade, shell, stonesRound, SKIN, TAU, UP } from './formKit.js';
import { glyph, lash, loft, pieces, pole, trio } from './dwarfKit.js';
import { barrel, crate, flame, ropeCoil, shield, skull } from './furnish.js';
import { cross, go, lerp3, sub, unit } from './cutKit.js';

/**
 * What stands in the Rimewake and round its gate: the timbers of a longship that went down whole, her shields, oars and
 * dragon heads, the rune stones her crew cut afterwards, the walrus's bones, and the ice that has hold of all of it.
 * Metres, y up, each facing +z about its own foot. Where they stand is in rimewake.js.
 */

const OAK = [0x5a4433, 0x4c392c, 0x68503c, 0x523f31];
const TAR = 0x2c2624;
const IRON = 0x4c555c;
const GOLD = 0xa87e3c;
const ROPE = 0x94826a;
const RIME = [0xc4d8dc, 0xb0c8ce, 0xd4e2e4, 0xa2bcc4];
const SEA = [0x1c5464, 0x357c88, 0x6aa8ae, 0xa4d0d0, 0xcfe6e4];
const STONE = [0x59646c, 0x4d575f, 0x667078, 0x444d55];
const BONE = [0xb0a48c, 0x9e927c, 0xc2b8a0];
const RUNE = 0x6fe6da;
const OIL = [0xff7a1e, 0xffb04a, 0xffe49a];
/** The crew's colours: each half of a shield its own. */
const PAINT = [[0x7c3230, 0x9a927c], [0x2e5560, 0x9a927c], [0x7c3230, 0x2a2c30], [0x8a6a30, 0x2e5560]];

const r1 = (seed, a, b = 0) => hash3(a, b, seed, 971);
const ice = (t) => {
  const k = Math.max(0, Math.min(3.999, t * 4));
  return mix(SEA[Math.floor(k)], SEA[Math.floor(k) + 1], k % 1);
};
const oak = (k, seed = 1, dim = 1) => shade(OAK[Math.floor(hash3(k, seed, 7, 972) * 4)], dim * (0.9 + hash3(k, seed, 8, 972) * 0.2));

/* ------------------------------------------------------------ ice ------------------------------------------------------------ */

/** Icicles along an edge from a to b, longest in its midst. */
function icicles(K, a, b, n, len, seed, thick = 0.045) {
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5 + (r1(seed, k, 1) - 0.5) * 0.6) / n;
    const l = len * (0.3 + r1(seed, k, 2) ** 1.5 * 0.9);
    K.of(SKIN.ICE).crystal(lerp3(a, b, t), [(r1(seed, k, 3) - 0.5) * 0.08, -1, (r1(seed, k, 4) - 0.5) * 0.08], l, thick * (0.6 + l * 0.5), (q) => ice(0.95 - q * 0.45), { sides: 5, seed: seed + k, bands: 2, shoulder: 0.3, neck: 0.72, foot: 1 });
  }
}
/** Rime lying along the upper side of a timber from a to b. */
const rime = (K, a, b, w, seed, thick = 0.05) => {
  const n = Math.max(2, Math.round(Math.hypot(...sub(b, a)) / 0.35));
  const side = unit(cross(sub(b, a), UP));
  shell(K, n, 3, (i, j) => {
    const p = lerp3(a, b, i / n);
    const e = (r1(seed, i, j) - 0.5) * w * 0.5;
    const s = (j / 3 - 0.5) * w * (i === 0 || i === n ? 0.4 : 1) + e * (j % 3 ? 0.3 : 1);
    return go(go(p, side, s), UP, j % 3 ? thick * (0.6 + r1(seed, i, j + 5) * 0.8) : -0.01);
  }, (i, j) => pick(RIME, i, j, seed), { side: -1, stuff: SKIN.PLASTER, smooth: 0.6 });
};
/** Drift and broken ice at a foot `r` out. */
function drift(K, r, seed, { h = 0.3, n = 12, at = [0, 0, 0], squash = 1 } = {}) {
  shell(K, n, 2, (i, j) => {
    const a = ((i % n) / n) * TAU;
    const w = 1 + (r1(seed, i % n, 11) - 0.5) * 0.36;
    return [at[0] + Math.cos(a) * r * [1.3, 1, 0.5][j] * w, at[1] + [-0.04, 0.45, 1][j] * h * (0.6 + r1(seed, i % n, 12) * 0.8), at[2] + Math.sin(a) * r * [1.3, 1, 0.5][j] * w * squash];
  }, (i, j) => pick(RIME, i, j, seed), { wrap: true, stuff: SKIN.PLASTER, smooth: 0.7 });
}
/** Blades of sea-ice grown up round a middle, light in the hearts of a few. */
function blades(K, G, seed, { n = 7, len = 2, r = 0.32, spread = 0.7, at = [0, 0, 0] } = {}) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + seed;
    const o = k ? spread * (0.45 + r1(seed, k, 21) * 0.55) : 0;
    const l = len * (k ? 0.36 + r1(seed, k, 22) * 0.42 : 1);
    K.of(SKIN.ICE).crystal(go(at, [Math.cos(a) * o, -0.12, Math.sin(a) * o], 1), [Math.cos(a) * (k ? 0.42 : 0.1), 1, Math.sin(a) * (k ? 0.42 : 0.1)], l, r * (0.5 + l / len / 2), (t, j) => ice(0.16 + t * 0.62 + (j % 3) * 0.07), { sides: 6, seed: seed * 7 + k, bands: 3, tip: SEA[4] });
    if (k % 3 === 1) G.crystal(go(at, [Math.cos(a) * (o + 0.2), 0, Math.sin(a) * (o + 0.2)], 1), [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], l * 0.42, 0.07, 0x3cb8b4, { sides: 4, seed: k, bands: 1, tip: RUNE });
  }
}

export function buildIceBlades(seed, len = 2.4) {
  const [K, G] = trio(seed + 100);
  blades(K, G, seed, { len, n: 8, r: len * 0.14, spread: len * 0.36 });
  drift(K, len * 0.5, seed, { h: 0.26 });
  return pieces(K, G);
}
/** A shoulder of ice standing out of a wall, its back to -z: old meltwater, ropes of it one over another. */
export function buildIceBulge(seed) {
  const [K, G] = trio(seed + 120);
  const H = 3 + r1(seed, 1, 30) * 2.4;
  const n = 12;
  const m = 9;
  shell(K, n, m, (i, j) => {
    const a = (i / n) * Math.PI;
    const y = (j / m) * H;
    const rope = (i % 2 ? 0.16 : -0.06) * (1 - j / m / 2);
    const w = 1.5 * (1 - (j / m) ** 1.6 * 0.75) + (r1(seed, i, j) - 0.5) * 0.14 + rope + (j === 0 ? 0.3 : 0);
    return [Math.cos(a) * w * 1.15, y - 0.1, Math.sin(a) * w * 0.8 - 0.3];
  }, null, { stuff: SKIN.ICE, smooth: 0.8, side: 1, paint: (i, j) => (j === m ? RIME[0] : ice(0.2 + (i % 2) * 0.34 + (j / m) * 0.26 + r1(seed, i, j + 40) * 0.16)) });
  icicles(K, [-0.8, H * 0.62, 0.62], [0.8, H * 0.6, 0.62], 7, 1.4, seed, 0.06);
  drift(K, 1.5, seed, { h: 0.34, squash: 0.7 });
  if (seed % 2) blades(K, G, seed, { n: 4, len: 1.3, r: 0.2, spread: 0.5, at: [1.1, 0, 0.5] });
  return pieces(K, G);
}
/** Icicles for the lip of a wall: hangs from y 0, back to -z. */
export function buildIceFringe(seed) {
  const [K] = trio(seed + 140);
  K.foot = 1;
  shell(K, 8, 2, (i, j) => [((i / 8) - 0.5) * 2, [0.05, 0, -0.18 - r1(seed, i, 1) * 0.14][j], [-0.14, 0.14 + r1(seed, i, 2) * 0.06, 0.02][j]], (i, j) => (j ? ice(0.8) : RIME[i % 4]), { side: -1, stuff: SKIN.ICE, smooth: 0.6 });
  icicles(K, [-0.92, -0.08, 0.08], [0.92, -0.08, 0.08], 10, 1.9, seed, 0.07);
  return pieces(K, null);
}
/** Plates of the broken floe tipped up round a hole's edge; it lies across the way it faces. */
export function buildFloeSlabs(seed) {
  const [K] = trio(seed + 160);
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * 0.95 + (r1(seed, k, 1) - 0.5) * 0.4;
    const w = 0.7 + r1(seed, k, 2) * 0.5;
    const tilt = -0.25 - r1(seed, k, 3) * 0.6;
    const t = 0.26 + r1(seed, k, 4) * 0.16;
    K.in([x, 0.06, r1(seed, k, 5) * 0.5 - 0.3], { yaw: (r1(seed, k, 6) - 0.5) * 0.9, pitch: tilt }, () => {
      const ring = (y, s) => Array.from({ length: 6 }, (_, j) => [Math.cos((j / 6) * TAU + seed) * w * s * (0.8 + r1(seed, k * 7 + j, 7) * 0.4), y, Math.sin((j / 6) * TAU + seed) * w * s * (0.8 + r1(seed, k * 7 + j, 7) * 0.4)]);
      loft(K, [ring(-t, 0.94), ring(0, 1), ring(0.05, 0.9)], (b, j) => (b ? RIME[j % 4] : ice(0.3 + (j % 3) * 0.12)), { stuff: SKIN.ICE, end: RIME[k % 4] });
    });
  }
  return pieces(K, null);
}

/* ------------------------------------------------------------ the ship ------------------------------------------------------------ */

/** Clinker planking over `at(t, v)` (t along, v up): `m` strakes, each lapped over the one under it, `gone(j, i)` where one is stove in. */
function strakes(K, at, out, n, m, seed, { gone = () => false, dim = 1 } = {}) {
  for (let j = 0; j < m; j++) {
    K.next();
    for (let i = 0; i < n; i++) {
      if (gone(j, i)) continue;
      const [t0, t1, v0, v1] = [i / n, (i + 1) / n, j / m - 0.012, (j + 1) / m];
      const lap = 0.07;
      const c = oak(j * 13 + Math.floor((i + j * 2) / 4), seed, dim);
      const P = [go(at(t0, v0), out(t0, v0), lap), go(at(t1, v0), out(t1, v0), lap), at(t1, v1), at(t0, v1)];
      const o = out((t0 + t1) / 2, v0);
      K.face(P, o, c, { stuff: SKIN.WOOD });
      K.face([P[1], P[0], at(t0, v0), at(t1, v0)], [0, -1, 0], shade(c, 0.55), { stuff: SKIN.WOOD });
      K.face(P.map((p) => go(p, o, -0.05)), go([0, 0, 0], o, -1), shade(c, 0.66), { stuff: SKIN.WOOD });
      if (i % 2 === 0) K.of(SKIN.IRON).disc(go(go(at(t0 + 0.02, v0 + 0.035), o, lap + 0.004), UP, 0), o, 0.035, IRON, { sides: 6 });
    }
  }
  K.of();
}

/** A serpent's head on the end of a stem, looking to +z, `s` its size: carved oak, gilt where hands could reach. */
function dragon(K, G, at, s, { pitch = 0, lit = true } = {}) {
  const fn = (J, body) => J.in(at, { pitch, size: s }, body);
  fn(K, () => {
    const top = along((t) => [0, 0.18 + Math.sin(t * 2.6) * 0.14 - t * 0.12, -0.3 + t * 1.25], 9);
    limb(K, top, (t, q) => (0.3 - t * 0.16) * (1 + Math.sin(q) * 0.12) * (t > 0.86 ? 1.22 : 1), (t, q, m, k, j) => oak(j + k * 3, 3, 1.15), { sides: 8, stuff: SKIN.WOOD, capA: OAK[1], capB: OAK[0] });
    const jaw = along((t) => [0, -0.12 - t * 0.2 + Math.sin(t * 3) * 0.02, -0.14 + t * 0.86], 6);
    limb(K, jaw, (t) => 0.17 - t * 0.09, (t, q, m, k, j) => oak(j + k, 4, 0.95), { sides: 7, stuff: SKIN.WOOD, capB: OAK[3] });
    for (const x of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        K.of(SKIN.BONE).crystal([x * (0.13 - k * 0.012), 0.02 - k * 0.02, 0.2 + k * 0.15], [x * 0.08, -1, 0.1], 0.15 - k * 0.012, 0.032, BONE[2], { sides: 4, bands: 1, seed: k });
        if (k < 4) K.of(SKIN.BONE).crystal([x * (0.09 - k * 0.01), -0.17 - k * 0.03, 0.24 + k * 0.13], [x * 0.05, 1, 0.12], 0.12, 0.028, BONE[2], { sides: 4, bands: 1, seed: k + 9 });
      }
      // The brow, a horn curled back from it, an ear and a ruff of three leaves.
      limb(K.of(SKIN.WOOD), along((t) => [x * (0.2 + t * 0.16), 0.38 + t * 0.12 + Math.sin(t * 3) * 0.1, 0.3 - t * 0.9], 7), (t) => 0.085 * (1 - t * 0.8) + 0.008, GOLD, { sides: 6, stuff: SKIN.BRASS });
      for (let k = 0; k < 3; k++) K.of(SKIN.WOOD).crystal([x * 0.2, 0.18 - k * 0.2, -0.24 - k * 0.05], [x * 0.9, 0.5 - k * 0.4, -0.7], 0.5 - k * 0.06, 0.11, k % 2 ? GOLD : oak(k, 6, 1.2), { sides: 4, bands: 1, flat: 0.4, seed: k + 3 });
      K.of(SKIN.BRASS).orb([x * 0.19, 0.3, 0.32], 0.095, GOLD, { rows: 4, sides: 8 });
    }
    K.of(SKIN.CLOTH);
    limb(K, along((t) => [Math.sin(t * 5) * 0.05, -0.08 - t * t * 0.32, 0.2 + t * 0.86], 6), (t) => 0.05 * (1 - t * 0.6), 0x7c3230, { sides: 5, stuff: SKIN.LEATHER });
    rime(K, [0, 0.52, -0.2], [0, 0.42, 0.5], 0.3, 5, 0.06);
    icicles(K, [-0.1, -0.24, 0.1], [0.1, -0.34, 0.7], 5, 0.5, 6, 0.035);
  });
  if (lit) fn(G, () => { for (const x of [-1, 1]) G.orb([x * 0.225, 0.31, 0.37], 0.06, RUNE, { rows: 4, sides: 7 }); });
}

/** The stem of a longship, `tall` to the dragon's jaw, with the first of her planking either side, standing out of the ice toward +z. */
export function buildProw(seed, tall = 7, { bare = false } = {}) {
  const [K, G] = trio(seed + 200);
  const stem = (t) => [0, -0.4 + t * tall, 0.2 + Math.sin(t * 2.2) * tall * 0.13 - (t > 0.75 ? (t - 0.75) ** 2 * tall * 1.4 : 0)];
  limb(K, along(stem, 14), (t, q) => (0.36 - t * 0.12) * (Math.abs(Math.sin(q)) > 0.7 ? 1.25 : 0.86), (t, q, n, k, j) => (k % 5 === 3 ? shade(GOLD, 0.9) : oak(k * 3 + j, seed)), { sides: 8, stuff: SKIN.WOOD });
  // Key-work cut up both its cheeks, and rope wound where the neck begins.
  for (const x of [-1, 1]) for (let k = 0; k < 7; k++) {
    const p = stem(0.2 + k * 0.095);
    glyph(G, (a, b, d) => [p[0] + x * (0.36 - k * 0.02 + d), p[1] + b, p[2] - x * a], 0.42, k * 3 + seed, 0x2f8a86, { w: 0.13 });
  }
  if (!bare) {
    const L = 3.6;
    for (const x of [-1, 1]) {
      const at = (t, v) => {
        const y = v * tall * 0.52;
        const s = stem(Math.min(0.62, (y + 0.4) / tall));
        const back = t * L;
        return [x * (0.18 + Math.sin(Math.min(1, t * 1.1) * 1.5) * (0.5 + v * 1.25)), y + t * t * -0.5 * v, s[2] - back + v * 0.1];
      };
      const out = (t, v) => unit([x * (0.72 + t * 0.4), -0.42 + v * 0.2, 0.62 - t * 0.55]);
      strakes(K, at, out, 7, 7, seed + (x > 0 ? 1 : 2), { gone: (j, i) => i > 3 && r1(seed, j * 5 + (x > 0 ? 1 : 0), i) > 0.86 - i * 0.07 });
      // The rail, a shield or two still hung on it.
      const rail = along((t) => go(at(t, 1), [x * 0.05, 0.05, 0], 1), 7);
      for (let k = 0; k < 7; k++) K.bar(rail[k], rail[k + 1], 0.16, 0.15, oak(k + 40, seed, 0.9), { stuff: SKIN.WOOD });
      rime(K, go(rail[1], UP, 0.08), go(rail[6], UP, 0.08), 0.24, seed + x, 0.07);
      icicles(K, go(rail[1], [x * 0.1, -0.1, 0], 1), go(rail[6], [x * 0.1, -0.1, 0], 1), 8, 0.8, seed + 3 + x);
      for (let k = 0; k < 2; k++) crewShield(K, go(at(0.36 + k * 0.32, 0.82), out(0.4, 0.8), 0.16), out(0.4 + k * 0.2, 0.8), 0.52, seed + k * 2 + (x > 0 ? 1 : 0));
    }
  }
  lash(K, stem(0.72), sub(stem(0.74), stem(0.7)), 0.34, 5, { color: ROPE, thick: 0.06, sides: 9 });
  dragon(K, G, go(stem(1), [0, 0.1, 0.05], 1), tall * 0.19);
  drift(K, bare ? 0.8 : 1.5, seed, { h: 0.5, at: [0, 0, bare ? 0 : -0.8] });
  blades(K, G, seed + 5, { n: 5, len: 1.4, r: 0.2, spread: 0.7, at: [0.9, 0, 0.4] });
  return pieces(K, G);
}

/** One of the crew's round shields, `r` across, its middle at p and facing n: two colours in quarters, dented, a rim of rime. */
function crewShield(K, p, n, r, seed) {
  const f = unit(n);
  const yaw = Math.atan2(f[0], f[2]);
  const [a, b] = PAINT[Math.floor(r1(seed, 3, 50) * 4)];
  K.in(p, { yaw, pitch: -Math.asin(Math.max(-1, Math.min(1, f[1]))), roll: r1(seed, 4, 50) * 6 }, () => {
    shield(K, { r, paint: a, rim: IRON, boss: 0x7c8488, boards: 7, sides: 18 });
    // (The other colour lies over two quarters of it.)
    for (const s of [0, 0.5]) K.of(SKIN.WOOD).turn([0, 0, 0], 'z', [[r * 0.27, 0.024], [r * 0.9, 0.024, b, SKIN.WOOD]], { sides: 5, from: s, to: s + 0.25, smooth: false });
    const c = r1(seed, 5, 50) * TAU;
    K.of(SKIN.BARE).bar([Math.cos(c) * r * 0.4, Math.sin(c) * r * 0.4, 0.028], [Math.cos(c) * r * 0.86, Math.sin(c) * r * 0.8, 0.028], 0.03, 0.01, TAR);
  });
}
/** A shield lying in the ice, or leaning on it. */
export function buildFallenShield(seed) {
  const [K] = trio(seed + 220);
  crewShield(K, [0, 0.3, 0], [0.2, 0.82, 0.5], 0.62, seed);
  drift(K, 0.5, seed, { h: 0.2, at: [0, 0, -0.3] });
  return pieces(K, null);
}

/**
 * A length of the ship's side still standing against the ice, seen from within: three ribs, the strakes behind them, the rail
 * with its shields and an oar through a port. Its back is to -z.
 */
export function buildHullSide(seed, W = 5.4, H = 4.4) {
  const [K, G] = trio(seed + 240);
  const curve = (v) => 1.25 * Math.max(0, 1 - v) ** 1.7 - 0.35;
  const at = (t, v) => [(0.5 - t) * W, v * H, curve(v)];
  const out = (t, v) => unit([0, 0.35 - v * 0.2, 1]);
  const hole = Math.floor(r1(seed, 1, 60) * 8) + 1;
  strakes(K, (t, v) => go(at(t, v), out(t, v), -0.16), out, 10, 9, seed, { gone: (j, i) => (Math.abs(i - hole) < 2 && j > 4 && j < 7) || r1(seed, i, j + 60) > 0.965, dim: 0.9 });
  for (const x of [-2, 0, 2]) {
    const top = H + 0.5 + r1(seed, x + 5, 61) * 0.9;
    const pts = along((t) => [x, t * top, curve(Math.min(1.1, (t * top) / H)) + 0.05], 8);
    for (let k = 0; k < 8; k++) K.bar(pts[k], pts[k + 1], 0.3, 0.3, oak(x + 9, seed, 0.82 + (k % 2) * 0.03), { up: [1, 0, 0], stuff: SKIN.WOOD });
    rime(K, go(pts[8], [0, 0.02, -0.12], 1), go(pts[8], [0, 0.02, 0.14], 1), 0.32, seed + x, 0.07);
    for (const k of [2, 5]) K.of(SKIN.IRON).disc(go(pts[k], [0, 0.1, 0.16], 1), 'z', 0.055, 0x6a747a, { sides: 7 });
  }
  // A stringer along the ribs, the rail over it.
  for (const [v, w, d] of [[0.42, 0.2, 0.16], [0.98, 0.26, 0.24]]) {
    const z = curve(v) + (v > 0.9 ? 0.02 : 0.26);
    K.bar([-W / 2, v * H, z], [W / 2, v * H, z], w, d, oak(v * 40, seed, 1.08), { stuff: SKIN.WOOD });
    rime(K, [-W / 2 + 0.2, v * H + 0.1, z], [W / 2 - 0.2, v * H + 0.1, z], 0.26, seed + 7 + v, 0.06);
    icicles(K, [-W / 2 + 0.2, v * H - 0.08, z + 0.1], [W / 2 - 0.2, v * H - 0.08, z + 0.1], 11, 0.9, seed + 8 + v, 0.05);
  }
  for (const [k, x] of [-1, 1].entries()) if (r1(seed, k, 62) > 0.2) crewShield(K, [x + (r1(seed, k, 63) - 0.5) * 0.2, H * 0.78, curve(0.78) + 0.36], [0, 0.18, 1], 0.6, seed * 3 + k);
  // An oar shipped through its port, its blade on the floor.
  const x = r1(seed, 9, 64) > 0.5 ? 1 : -1;
  oar(K, [x * 1.2, 0.1, 2.0], [x * 0.7, H * 0.62, 0.15], seed);
  drift(K, 1.2, seed, { h: 0.4, at: [-x * 1.4, 0, 0.7], squash: 0.6 });
  blades(K, G, seed + 2, { n: 4, len: 1.1, r: 0.17, spread: 0.5, at: [-x * 2.1, 0, 0.9] });
  return pieces(K, G);
}

/** An oar from the tip of its blade at a to its grip at b, and on past it. */
function oar(K, a, b, seed) {
  const f = unit(sub(b, a));
  const side = unit(cross(f, [0, 0, 1]));
  pole(K, go(a, f, 0.9), b, 0.065, oak(1, seed, 1.25), { r1: 0.05, stuff: SKIN.WOOD });
  const n = cross(f, side);
  const ring = (l, w, t) => [[-w, -t], [w, -t], [w, t], [-w, t]].map(([p, q]) => go(go(go(a, f, l), side, p), n, q));
  loft(K, [ring(0, 0.12, 0.012), ring(0.15, 0.17, 0.02), ring(0.7, 0.13, 0.03), ring(1.1, 0.05, 0.04)], oak(2, seed, 1.2), { stuff: SKIN.WOOD, ends: 'ab' });
}

/** Oars stood together against a trestle, frozen at their feet. */
export function buildOars(seed) {
  const [K] = trio(seed + 260);
  for (const x of [-0.95, 0.95]) {
    pole(K, [x, 0, 0.3], [x * 0.94, 2.1, -0.06], 0.075, oak(x + 3, seed));
    pole(K, [x, 0, -0.5], [x * 0.94, 2.1, 0.04], 0.075, oak(x + 5, seed));
    lash(K, [x * 0.94, 1.98, 0], UP, 0.11, 3, { color: ROPE, thick: 0.03 });
  }
  pole(K, [-1.2, 2.04, 0], [1.2, 2.04, 0], 0.07, oak(7, seed, 1.1));
  for (let k = 0; k < 5; k++) {
    const x = -0.76 + k * 0.38;
    const l = (r1(seed, k, 71) - 0.5) * 0.3;
    oar(K, [x + l, 3.9 + r1(seed, k, 70) * 0.4, -0.34], [x, 0.1, 0.62], seed + k);
  }
  drift(K, 1, seed, { h: 0.34, squash: 0.6, at: [0, 0, 0.3] });
  icicles(K, [-1, 1.98, 0.05], [1, 1.98, 0.05], 7, 0.6, seed);
  return pieces(K, null);
}

/** The mast, broken off, with the yard down across it and what is left of a striped sail. */
export function buildMast(seed, tall = 7) {
  const [K, G] = trio(seed + 280);
  const lean = 0.5 * (seed % 2 ? 1 : -1);
  const top = [lean, tall, -0.3];
  pole(K, [0, -0.2, 0], top, 0.3, oak(1, seed, 1.05), { r1: 0.21, sides: 10 });
  for (let k = 0; k < 6; k++) K.of(SKIN.WOOD).crystal(go(top, [Math.cos(k) * 0.1, -0.1, Math.sin(k) * 0.1], 1), [Math.cos(k) * 0.3 + lean * 0.2, 1, Math.sin(k) * 0.3], 0.35 + r1(seed, k, 80) * 0.5, 0.07, oak(k, seed, 1.3), { sides: 4, bands: 1, seed: k });
  for (const t of [0.1, 0.35]) lash(K, lerp3([0, 0, 0], top, t), sub(top, [0, 0, 0]), 0.3, 4, { color: ROPE, thick: 0.05, sides: 10 });
  loft(K, [[[-0.8, 0, -0.5], [0.8, 0, -0.5], [0.8, 0, 0.5], [-0.8, 0, 0.5]], [[-0.7, 0.42, -0.42], [0.7, 0.42, -0.42], [0.7, 0.42, 0.42], [-0.7, 0.42, 0.42]]], oak(4, seed), { stuff: SKIN.WOOD });
  // The yard hangs by one end; the sail hangs in rags from it, stiff with ice.
  const [a, b] = [[-2.5, tall * 0.46, 0.5], [2.5, tall * 0.76, 0.42]];
  pole(K, a, b, 0.13, oak(6, seed, 1.12), { r1: 0.1, sides: 8 });
  lash(K, lerp3(a, b, 0.5), sub(b, a), 0.14, 5, { color: ROPE, thick: 0.045, sides: 8 });
  const nu = 18;
  K.cloth(nu, 6, (i, j) => {
    const p = lerp3(a, b, 0.04 + (i / nu) * 0.92);
    const drop = (1.1 + 2 * Math.abs(Math.sin(i * 0.52 + seed)) + (r1(seed, i, 81) - 0.4) * 0.8) * (j / 6);
    return [p[0] + Math.sin(j * 0.9 + i) * 0.03, p[1] - 0.1 - Math.min(drop, p[1] - 0.5), p[2] + 0.12 + Math.sin(i * 1.1) * 0.12 * (j / 6)];
  }, (i) => (Math.floor(i / 3) % 2 ? 0x74302e : 0x8f8672), { out: [0, 0, 1], seams: true });
  icicles(K, go(a, [0.2, -1.2, 0.2], 1), go(b, [-0.2, -1.6, 0.2], 1), 10, 0.7, seed, 0.04);
  rime(K, go(a, UP, 0.12), go(b, UP, 0.1), 0.24, seed, 0.07);
  for (const [p, q] of [[lerp3([0, 0, 0], top, 0.94), [1.9, 0.05, -1.2]], [lerp3([0, 0, 0], top, 0.9), [-1.7, 0.05, -1.4]]]) K.line(along((t) => go(lerp3(p, q, t), UP, -Math.sin(t * Math.PI) * 0.3), 7), 0.035, ROPE);
  drift(K, 0.9, seed, { h: 0.45 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ what the crew made ------------------------------------------------------------ */

/** A rune stone, `tall` high: a slab split from the shore, a serpent cut round its edge with their names in its coils, still lit. */
export function buildRuneStone(seed, tall = 3.4) {
  const [K, G] = trio(seed + 300);
  const w = 0.78 + r1(seed, 1, 90) * 0.24;
  const lean = (r1(seed, 2, 90) - 0.5) * 0.24;
  const wide = (v) => w * (0.94 + 0.12 * Math.sin(v * 2.4 + seed)) * (v > 0.72 ? Math.sqrt(Math.max(0.05, 1 - ((v - 0.72) / 0.3) ** 2)) : 1);
  const x0 = (v) => lean * v * tall * 0.4 + (r1(seed, 3, 90) - 0.5) * 0.3 * v;
  const n = 9;
  const ring = (v) => [[-1, -0.2], [-0.82, 0.2], [0.82, 0.2], [1, -0.2], [0.5, -0.26], [-0.5, -0.26]].map(([a, z], k) => [x0(v) + a * wide(v) + (r1(seed, k, Math.round(v * 9)) - 0.5) * 0.05, v * tall - 0.15, z + (r1(seed, k + 9, Math.round(v * 9)) - 0.5) * 0.04]);
  loft(K, Array.from({ length: n + 1 }, (_, k) => ring(k / n)), (k, j) => shade(STONE[(k + j * 2 + seed) % 4], 0.94 + r1(seed, k, j + 91) * 0.12), { stuff: SKIN.STONE });
  const face = (a, b, d) => [x0(b / tall) + a, b - 0.15, 0.205 + d];
  // The serpent: up one side, over and down the other, its head and tail crossing at the foot.
  const run = [];
  for (let k = 0; k <= 9; k++) run.push([-(wide(0.1 + k * 0.075) - 0.2), 0.1 + k * 0.075]);
  for (let k = 1; k < 7; k++) run.push([-(wide(0.775) - 0.2) * Math.cos((k / 7) * Math.PI), 0.775 + Math.sin((k / 7) * Math.PI) * 0.12]);
  for (let k = 9; k >= 0; k--) run.push([wide(0.1 + k * 0.075) - 0.2, 0.1 + k * 0.075]);
  run.push([0.1, 0.07], [-0.3, 0.12]);
  K.line(run.map(([a, v]) => face(a, v * tall, 0.02)), 0.06, shade(STONE[2], 1.12), { stuff: SKIN.STONE, sides: 5 });
  G.line(run.map(([a, v]) => face(a, v * tall, 0.075)), 0.017, 0x2f9c96, { sides: 4, stuff: SKIN.BARE });
  const rows = Math.floor(tall / 0.72);
  for (let k = 0; k < rows; k++) for (const x of wide(0.3) > 0.8 ? [-0.24, 0.24] : [0]) glyph(G, (a, b, d) => face(x + a, tall * 0.78 - k * 0.6 + b - 0.4, d + 0.02), 0.42, k * 5 + (x > 0 ? 2 : 0) + seed * 3, k % 3 === 1 ? RUNE : 0x3fc0b8, { w: 0.14 });
  shell(K, 6, 2, (i, j) => [x0(1) + ((i / 6) - 0.5) * wide(0.92) * 1.7, tall - 0.2 + Math.sin((i / 6) * Math.PI) * 0.1 + [0, 0.13, 0][j], [-0.3, 0, 0.27][j]], (i, j) => pick(RIME, i, j, seed), { side: -1, stuff: SKIN.PLASTER, smooth: 0.6 });
  stonesRound(K, 0.95, 9, 0.24, STONE, seed, { squash: 0.6 });
  drift(K, 0.9, seed, { h: 0.3, squash: 0.62 });
  return pieces(K, G);
}

/** An iron basket of whale oil on three legs, burning: the crew's own light. */
export function buildOilBasket(seed, h = 1.25) {
  const [K, G] = trio(seed + 320);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    limb(K, along((t) => polar(a, 0.52 - t * 0.34 + Math.sin(t * 3.1) * -0.1, t * h), 6), (t) => 0.055 - t * 0.012, IRON, { sides: 6, stuff: SKIN.IRON });
    K.of(SKIN.IRON).orb(polar(a, 0.53, 0.04), [0.1, 0.05, 0.1], IRON, { rows: 3, sides: 7 });
  }
  K.of(SKIN.IRON).turn([0, h * 0.42, 0], 'y', [[0.29, 0], [0.33, 0.02, IRON], [0.33, 0.07, IRON], [0.29, 0.09, IRON]], { sides: 14 });
  K.turn([0, h, 0], 'y', [[0.08, -0.06], [0.3, 0.0, 0x3c444a], [0.44, 0.16, IRON], [0.5, 0.34, IRON], [0.54, 0.36, 0x68737a], [0.54, 0.41, 0x68737a], [0.46, 0.41, IRON], [0.42, 0.3, TAR]], { sides: 16 });
  for (let k = 0; k < 8; k++) K.bar(polar((k / 8) * TAU, 0.5, h + 0.36), polar((k / 8) * TAU, 0.6, h + 0.66), 0.045, 0.03, IRON, { stuff: SKIN.IRON });
  G.disc([0, h + 0.31, 0], UP, 0.42, 0xc85a14, { sides: 14 });
  flame(G, [0, h + 0.3, 0], 0.8, 0.26, OIL, { seed, tongues: 4 });
  for (let k = 0; k < 7; k++) K.of(SKIN.ICE).crystal(polar(k * 0.9, 0.5, h + 0.3), [0, -1, 0], 0.15 + r1(seed, k, 100) * 0.3, 0.03, ice(0.8), { sides: 4, bands: 1, seed: k });
  return pieces(K, G);
}

/** Sea chests, barrels and rope the way they were stowed; a drift over half of it. */
export function buildStores(seed) {
  const [K] = trio(seed + 340);
  K.in([-0.5, 0, 0], 0.2, () => chest(K, seed));
  K.in([0.62, 0, -0.2], 0.7, () => barrel(K, { r: 0.42, h: 0.95, wood: OAK[2], hoop: IRON }));
  if (seed % 2) K.in([0.9, 0.42, 0.75], { yaw: 0.4, roll: Math.PI / 2 }, () => barrel(K, { r: 0.36, h: 0.8, wood: OAK[0], hoop: IRON }));
  else K.in([0.7, 0, 0.75], -0.3, () => crate(K, { w: 0.62, h: 0.55, wood: OAK[2] }));
  K.in([-0.7, 0.05, 0.85], 0, () => ropeCoil(K, { r: 0.36, thick: 0.05, color: ROPE }));
  drift(K, 0.8, seed, { h: 0.5, at: [0.1, 0, -0.5], squash: 0.6 });
  rime(K, [-1, 0.78, 0.02], [0, 0.78, 0.0], 0.42, seed, 0.06);
  return pieces(K, null);
}
/** A rower's chest, lid down, about 1.1 by 0.6 and 0.72 high. */
function chest(K, seed) {
  K.boards([-0.56, 0.05, 0.31], [1.12, 0, 0], [0, 0.42, 0], 3, 0.04, (k) => oak(k, seed), { both: false });
  K.boards([0.56, 0.05, -0.31], [-1.12, 0, 0], [0, 0.42, 0], 3, 0.04, (k) => oak(k + 4, seed), { both: false });
  for (const s of [-1, 1]) K.box(s * 0.56, 0, -0.3, s * 0.5, 0.48, 0.3, oak(s + 9, seed, 0.9), { stuff: SKIN.WOOD });
  shell(K, 1, 6, (i, j) => [(i - 0.5) * 1.18, 0.47 + Math.sin((j / 6) * Math.PI) * 0.26, Math.cos((j / 6) * Math.PI) * 0.34], (i, j) => oak(j + 20, seed, 1.08), { side: -1, stuff: SKIN.WOOD, smooth: 0.3 });
  for (const s of [-1, 1]) shell(K, 5, 1, (i, j) => [s * 0.585, j ? 0.47 + Math.sin((i / 5) * Math.PI) * 0.25 : 0.46, Math.cos((i / 5) * Math.PI) * 0.33], () => OAK[1], { side: s, stuff: SKIN.WOOD, smooth: 0 });
  for (const x of [-0.4, 0.4]) shell(K, 1, 8, (i, j) => [x + (i - 0.5) * 0.08, 0.46 + Math.sin((j / 8) * Math.PI) * 0.29, Math.cos((j / 8) * Math.PI) * 0.37], () => IRON, { side: -1, stuff: SKIN.IRON, smooth: 0.3 });
  K.of(SKIN.IRON).box(-0.1, 0.3, 0.31, 0.1, 0.52, 0.37, 0x626c72);
}

/** The bones of something the walrus ate, or was kin to: a rack of ribs standing out of the ice. */
export function buildWhaleRibs(seed, tall = 4) {
  const [K, G] = trio(seed + 360);
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
    const h = tall * (1 - Math.abs(k - 1.3) * 0.16) * (r1(seed, k, s + 110) > 0.86 ? 0.5 : 1);
    const z = (k - 1.5) * 0.95;
    limb(K, along((t) => [s * (0.3 + Math.sin(t * 2.5) * 1.15), -0.2 + t * h, z + t * 0.3], 10), (t) => 0.17 * (1 - t * 0.7), (t, q, n, i, j) => shade(BONE[(i + j + k) % 3], 0.88 + t * 0.14), { sides: 7, stuff: SKIN.BONE, capB: BONE[0] });
  }
  for (let k = 0; k < 7; k++) K.of(SKIN.BONE).orb([0, 0.16, (k - 3) * 0.58], [0.3, 0.26, 0.24], BONE[k % 3], { rows: 4, sides: 8 });
  drift(K, 1.5, seed, { h: 0.34 });
  blades(K, G, seed, { n: 4, len: 1.2, r: 0.18, spread: 0.5, at: [1.3, 0, 1.5] });
  return pieces(K, G);
}
/** Harpoons in a cask, their lines run out: the last hunters who came for him. */
export function buildHarpoons(seed) {
  const [K] = trio(seed + 380);
  K.in([0, 0, 0], 0, () => barrel(K, { r: 0.4, h: 0.85, wood: OAK[2], hoop: IRON, fill: RIME[0] }));
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    const [p, q] = [[Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12], [Math.cos(a) * 0.62, 2.7 + r1(seed, k, 120) * 0.4, Math.sin(a) * 0.5 - 0.1]];
    pole(K, p, q, 0.04, oak(k, seed, 1.25), { r1: 0.032, sides: 6 });
    const f = unit(sub(q, p));
    K.of(SKIN.IRON).crystal(q, f, 0.5, 0.07, 0x7a858c, { sides: 4, bands: 1, flat: 0.5, seed: k });
    K.of(SKIN.IRON).crystal(go(q, f, 0.2), go([0, 0, 0], [f[2] * 0.7, -0.7, -f[0] * 0.7], 1), 0.2, 0.03, 0x7a858c, { sides: 4, bands: 1 });
  }
  K.in([0.75, 0.02, 0.4], 0, () => ropeCoil(K, { r: 0.4, thick: 0.05, color: ROPE }));
  drift(K, 0.6, seed, { h: 0.28 });
  return pieces(K, null);
}
/** One of the crew who sat down and never got up: a mailed back against the ice, a shield over the knees, rime over all. */
export function buildSitter(seed) {
  const [K] = trio(seed + 400);
  const mail = (k, j) => shade([0x4c565e, 0x434c54, 0x566068][(k + j) % 3], 0.9 + r1(seed, k, j + 130) * 0.2);
  limb(K, [[0, 0.1, 0], [0, 0.5, 0.04], [0, 0.92, 0.1], [0, 1.12, 0.14]], (t, q) => [0.32, 0.34, 0.3, 0.16][Math.round(t * 3)] * (Math.abs(Math.cos(q)) * 0.2 + 0.9), (t, q, n, k, j) => mail(k, j), { sides: 10, stuff: SKIN.IRON, capB: 0x4c565e });
  for (const s of [-1, 1]) {
    limb(K, [[s * 0.17, 0.2, 0.1], [s * 0.26, 0.5, 0.55], [s * 0.24, 0.08, 0.86]], (t) => 0.14 - t * 0.03, 0x3e3a36, { sides: 7, stuff: SKIN.LEATHER });
    blobby(K, [s * 0.24, 0.07, 0.95], [0.1, 0.08, 0.19], 0x2e2824, { stuff: SKIN.LEATHER });
    limb(K, [[s * 0.33, 1.0, 0.1], [s * 0.45, 0.68, 0.2], [s * 0.2, 0.6, 0.52]], (t) => 0.1 - t * 0.02, (t, q, n, k, j) => mail(k, j), { sides: 7, stuff: SKIN.IRON });
  }
  K.in([0, 1.16, 0.2], { pitch: 0.45 }, () => {
    skull(K, { s: 0.36, bone: BONE[0] });
    K.of(SKIN.IRON).turn([0, 0.2, 0], 'y', [[0.19, 0], [0.19, 0.06, 0x7a6840], [0.17, 0.14, IRON], [0.1, 0.22, IRON], [0.02, 0.27, IRON]], { sides: 12 });
  });
  // His beard is ice.
  icicles(K, [-0.1, 1.2, 0.36], [0.1, 1.2, 0.36], 5, 0.45, seed, 0.05);
  crewShield(K, [0, 0.62, 0.7], [0, 0.6, 0.8], 0.52, seed);
  rime(K, [-0.36, 1.1, 0.06], [0.36, 1.1, 0.06], 0.32, seed, 0.09);
  drift(K, 0.62, seed, { h: 0.42, at: [0, 0, -0.1] });
  return pieces(K, null);
}
/** Splinters of ice, a rivet, a strap: what lies about a floor. */
export function buildRimeLitter(seed) {
  const [K] = trio(seed + 420);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4;
    const o = r1(seed, k, 140) * 0.7;
    if (k % 3 === 2) K.in([Math.cos(a) * o, 0.02, Math.sin(a) * o], a, () => K.box(-0.35, 0, -0.06, 0.35, 0.05, 0.06, oak(k, seed), { stuff: SKIN.WOOD }));
    else K.of(SKIN.ICE).lump([Math.cos(a) * o, 0.06, Math.sin(a) * o], [0.1 + r1(seed, k, 141) * 0.14, 0.08, 0.1], ice(0.4 + r1(seed, k, 142) * 0.4), { n: 7, seed: seed * 9 + k });
  }
  return pieces(K, null);
}

/**
 * The jarl's seat: the stern of his own ship stood up in the ice at the water's edge, the steering oar still shipped, two dragon
 * heads at its arms, a white bear's pelt over it and a fire of whale oil at either hand. Faces +z, about 9 wide and 8 high.
 */
export function buildHoweSeat() {
  const seed = 7;
  const [K, G] = trio(500);
  // Two steps of split stone.
  for (const [w, d, y0, y1, z] of [[8.6, 5.4, -0.2, 0.42, 0.5], [6.4, 4, 0.42, 0.84, 0.1]]) {
    const n = Math.round(w / 1.1);
    for (let k = 0; k < n; k++) for (const s of [0, 1]) {
      const x0 = -w / 2 + (k * w) / n;
      const zz = z + (s ? 0 : -d / 2);
      K.of(SKIN.STONE).box(x0 + 0.02, y0, zz + 0.02, x0 + w / n - 0.02, y1 + (r1(seed, k, s + y1) - 0.5) * 0.05, zz + d / 2 - 0.02, STONE[(k * 3 + s + (y1 > 0.5 ? 1 : 0)) % 4], { skip: 'n' });
    }
    rime(K, [-w / 2 + 0.3, y1 + 0.02, z + d / 2 - 0.25], [w / 2 - 0.3, y1 + 0.02, z + d / 2 - 0.25], 0.4, seed + w, 0.05);
  }
  // The stern: planking swept in to its post, which rises over his head and curls forward into a tail.
  const post = (t) => [0, 0.6 + t * 7.2, -1.9 - Math.sin(t * 1.9) * 0.5 + Math.max(0, t - 0.7) ** 2 * 12];
  limb(K, along(post, 16), (t, q) => (0.34 - t * 0.2) * (Math.abs(Math.sin(q)) > 0.7 ? 1.25 : 0.88), (t, q, n, k, j) => (k % 5 === 2 ? GOLD : oak(k + j * 3, seed)), { sides: 8, stuff: SKIN.WOOD, capB: GOLD });
  limb(K, along((t) => { const a = t * 5.4; const r = 0.62 * (1 - t * 0.72); const e = post(1); return [0, e[1] + 0.1 + Math.sin(a) * r, e[2] + 0.6 - Math.cos(a) * r]; }, 16), (t) => 0.14 * (1 - t * 0.6), GOLD, { sides: 7, stuff: SKIN.BRASS, capB: GOLD });
  for (const x of [-1, 1]) {
    const at = (t, v) => [x * (0.16 + Math.sin(t * 1.5) * (3 + v * 0.9)), 0.7 + v * (3.7 - t * 0.9), -2.1 + t * t * 2.4 + v * -0.2];
    const out = (t) => unit([-x * (0.25 + t * 0.7), 0.1, 1 - t * 0.6]);
    strakes(K, at, out, 9, 8, seed + x, { gone: (j, i) => i > 5 && r1(seed, j * 3 + x, i + 150) > 0.8, dim: 1.05 });
    const rail = along((t) => at(t, 1.02), 9);
    for (let k = 0; k < 9; k++) K.bar(rail[k], rail[k + 1], 0.22, 0.2, oak(k + 60, seed, 1.1), { stuff: SKIN.WOOD });
    rime(K, go(rail[1], UP, 0.1), go(rail[8], UP, 0.1), 0.3, seed + 20 + x, 0.09);
    icicles(K, go(rail[1], [0, -0.1, 0.14], 1), go(rail[8], [0, -0.1, 0.14], 1), 12, 1.1, seed + 30 + x, 0.055);
    for (let k = 0; k < 3; k++) crewShield(K, go(at(0.36 + k * 0.23, 0.84), out(0.3 + k * 0.23), 0.24), out(0.36 + k * 0.23), 0.6, 20 + k * 2 + (x > 0 ? 1 : 0));
    // The arms of the seat: heads of the ship's own kind.
    limb(K, along((t) => [x * 1.02, 0.84 + Math.sin(t * 1.5) * 1.05, -1.3 + t * 1.5], 7), (t) => 0.2 - t * 0.04, (t, q, n, k, j) => oak(k + j, seed + 2, 1.1), { sides: 8, stuff: SKIN.WOOD });
    dragon(K, G, [x * 1.02, 1.96, 0.24], 0.72);
    // Rune stones either side, and swords the beaten gave up, driven down through the step.
    for (let k = 0; k < 3; k++) {
      const [sx, sz] = [x * (3.3 + k * 0.36), 1.3 - k * 0.5];
      K.of(SKIN.IRON).box(sx - 0.05, 0.3, sz - 0.014, sx + 0.05, 1.35 + k * 0.14, sz + 0.014, 0x7c878e, { skip: 'n' });
      K.of(SKIN.BRASS).box(sx - 0.22, 1.35 + k * 0.14, sz - 0.04, sx + 0.22, 1.42 + k * 0.14, sz + 0.04, GOLD);
      K.of(SKIN.LEATHER).box(sx - 0.035, 1.42 + k * 0.14, sz - 0.035, sx + 0.035, 1.68 + k * 0.14, sz + 0.035, 0x3a2a20);
      K.of(SKIN.BRASS).orb([sx, 1.72 + k * 0.14, sz], 0.065, GOLD, { rows: 4, sides: 7 });
    }
  }
  // The bench and its high back, with his ship cut in it.
  K.boards([-0.94, 1.5, 0.05], [1.88, 0, 0], [0, 0, -1.3], 5, 0.16, (k) => oak(k + 70, seed, 1.05));
  K.boards([-0.94, 0.84, -0.02], [1.88, 0, 0], [0, 0.6, 0], 3, 0.1, (k) => oak(k + 76, seed, 0.9), { both: false });
  K.boards([-0.94, 1.5, -1.24], [0, 2.9, 0], [1.88, 0, 0], 6, 0.12, (k) => oak(k + 80, seed, 0.95));
  K.bar([-1.1, 4.44, -1.28], [1.1, 4.44, -1.28], 0.24, 0.22, GOLD, { stuff: SKIN.BRASS });
  for (let k = 0; k < 5; k++) glyph(G, (a, b, d) => [-0.72 + k * 0.36 + a, 3.76 + b, -1.17 + d], 0.42, k * 3 + 1, RUNE, { w: 0.14 });
  // The pelt: over the seat, down the front in locks, a paw either side.
  const fur = (i, j) => pick([0xb8bcb6, 0xa8aca8, 0xc6cac4, 0x9a9e9c], i, j, 9);
  shell(K, 10, 12, (i, j) => {
    const u = i / 10 - 0.5;
    const t = j / 12;
    const p = t < 0.42 ? [u * 1.5, 3.2 - (t / 0.42) * 1.62, -1.16 + 0.1] : t < 0.72 ? [u * 1.7, 1.56, -1.04 + ((t - 0.42) / 0.3) * 1.16] : [u * 1.8, 1.54 - ((t - 0.72) / 0.28) * 0.72 - (j === 12 ? r1(seed, i, 160) * 0.22 : 0), 0.2];
    return go(p, [0, t < 0.42 ? 0 : 0.6, 0.8], 0.05 + r1(seed, i, j + 161) * 0.06);
  }, fur, { side: 1, stuff: SKIN.CLOTH, smooth: 0.6 });
  // The steering oar, leant where he let it go.
  oar(K, [4.4, 0.05, 1.3], [2.7, 6.2, -1.7], 5);
  blades(K, G, 11, { n: 8, len: 3.4, r: 0.46, spread: 1.2, at: [-4.3, 0, -1.2] });
  blades(K, G, 12, { n: 7, len: 2.8, r: 0.4, spread: 1.1, at: [4.6, 0, -1.6] });
  drift(K, 2.2, 13, { h: 0.7, at: [-3.6, 0, 0.2], squash: 0.6 });
  drift(K, 2, 14, { h: 0.6, at: [3.9, 0, 0.1], squash: 0.6 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the wall of shields ------------------------------------------------------------ */

/** Four shields locked together a man high, spears over their rims: a quarter of what shuts a way. `w` wide, faces -z. */
export function buildShieldWall(seed, w = 2) {
  const [K, G] = trio(seed + 440);
  for (let row = 0; row < 2; row++) for (let k = 0; k < 2; k++) crewShield(K, [(k - 0.5) * w * 0.52 + row * 0.12, 0.72 + row * 1.12, (row ? 0.1 : -0.06) + k * 0.05], [0, row ? 0.12 : -0.04, -1], 0.72, seed * 5 + row * 2 + k);
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * w * 0.34;
    pole(K, [x, 0.1, 0.5], [x + 0.06, 2.8 + (k % 2) * 0.3, -0.5], 0.045, oak(k, seed, 1.2), { sides: 6 });
    K.of(SKIN.IRON).crystal([x + 0.06, 2.78 + (k % 2) * 0.3, -0.49], [0, 1, -0.36], 0.62, 0.1, 0x7e8990, { sides: 4, bands: 1, flat: 0.35, seed: k });
  }
  // Ice has locked them rim to rim, with the light of the crew's will in it.
  for (let k = 0; k < 4; k++) G.crystal([(k - 1.5) * w * 0.27, 0.1, -0.1], [(k - 1.5) * 0.12, 1, -0.3], 0.8 + (k % 2) * 0.5, 0.06, 0x3cb8b4, { sides: 4, bands: 1, seed: k, tip: RUNE });
  for (let k = 0; k < 5; k++) K.of(SKIN.ICE).crystal([(k - 2) * w * 0.22, -0.1, -0.24], [(k - 2) * 0.14, 1, -0.5], 0.7 + r1(seed, k, 170) * 0.5, 0.12, (t) => ice(0.3 + t * 0.5), { sides: 5, bands: 2, seed: k + 5 });
  return pieces(K, G);
}
/** The gate over it: two stems lean together and a beam lies across them, hung with shields and an oil lamp. `half` the way's half width. */
export function buildStemGate(half = 5.2) {
  const [K, G] = trio(460);
  for (const s of [-1, 1]) {
    const stem = (t) => [s * (half + Math.sin(t * 2.7) * 0.5 - t * 1.6), -0.2 + t * 8.2, Math.sin(t * 3) * -0.3];
    limb(K, along(stem, 14), (t) => 0.42 - t * 0.17, (t, q, n, k, j) => (k % 5 === 4 ? GOLD : oak(k + j * 3, 2 + s)), { sides: 8, stuff: SKIN.WOOD });
    const look = { yaw: Math.PI + s * 0.5 };
    K.in(stem(1), look, () => G.in(stem(1), look, () => dragon(K, G, [0, 0, 0], 1.25)));
    blades(K, G, 20 + s, { n: 6, len: 1.9, r: 0.26, spread: 0.8, at: [s * (half + 0.7), 0, 0] });
    drift(K, 0.9, 24 + s, { h: 0.5, at: [s * half, 0, 0] });
    lash(K, stem(0.72), sub(stem(0.74), stem(0.7)), 0.34, 4, { color: ROPE, thick: 0.06, sides: 9 });
  }
  const y = 5.75;
  K.bar([-half + 0.4, y, 0], [half - 0.4, y, 0], 0.4, 0.42, oak(3, 3), { stuff: SKIN.WOOD });
  rime(K, [-half + 0.5, y + 0.22, 0], [half - 0.5, y + 0.22, 0], 0.46, 31, 0.12);
  icicles(K, [-half + 0.6, y - 0.18, -0.12], [half - 0.6, y - 0.18, -0.12], 18, 1.3, 32, 0.06);
  for (let k = 0; k < 5; k++) crewShield(K, [(k - 2) * 1.5, y + 0.05, -0.32], [0, 0, -1], 0.58, 40 + k);
  for (let k = 0; k < 8; k++) glyph(G, (a, b, d) => [(3.5 - k) * 1.1 - a, y - 0.16 + b * 0.8, -0.215 - d], 0.3, k + 2, 0x3fc0b8, { w: 0.15 });
  return pieces(K, G);
}
