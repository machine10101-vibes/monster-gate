import { skull } from './boneKit.js';
import { SKIN, TAU, both, curve, go, hash3, lerp3, mix, pick, shade, shipLamp, strand, sub, unit } from './drownedKit.js';
import { loft } from './dwarfKit.js';

/**
 * What the Barrow Kings' things are made of and with: rough-hewn sarsens with moss on their heads and the Stag's signs cut in
 * them, shed antlers, a stag's skull, grave lanterns, roots, peat and heather. Used by src/world/barrowProps.js.
 */

/** Weathered sarsen and what grows on it; shed horn; bronze, gold and iron; linen, peat and root. */
export const SARSEN = [0x66716d, 0x5b6664, 0x727b73, 0x616c6b];
export const LICHEN = 0x9aa468;
export const MOSS = [0x456b2f, 0x567a37, 0x37592a];
export const CUT = 0x20292a;
export const HORN = [0x7f6b4a, 0xb09b72, 0xe8dcbc];
export const BRONZE = [0xa9803f, 0xbf9550, 0x4f8b74];
export const GOLD = 0xe2b04a;
export const IRON = 0x6b747b;
export const LINEN = [0xb4ad9d, 0xc7c1b1, 0x9f998b];
export const PEAT = [0x3b3027, 0x4a3c30, 0x2e251e];
export const ROOT = [0x5c4631, 0x6f573e, 0x4a3828];
/** Corpse-fire, its edge to its heart, and a tallow flame. */
export const GRAVE = [0x1cb868, 0x3cff8a, 0xc8ffd8];
export const TALLOW = [0xff8a30, 0xffb450, 0xfff0b8];

/** Two points or ways, one on the other. */
export const add = (a, b) => go(a, b, 1);

/** A sarsen's corners round its middle, [across, through], its front to +z: broad faces, its four edges struck off. */
const SECTION = [[-0.78, 1], [-0.28, 1.03], [0.26, 1.03], [0.76, 1], [1, 0.56], [1, -0.58], [0.72, -1], [-0.72, -1], [-1, -0.58], [-1, 0.6]];

/**
 * A rough-hewn stone standing on the ground at the origin, `w` its half width, `d` its half depth, `h` high: edges chipped,
 * lichen in blooms, moss on whichever side is `up` (or none). `ends` 'ab' breaks it off at both ends. Returns
 * `on(x, y, out)`, the point of its front face there.
 */
export function sarsen(K, { w, d, h, seed = 1, y0 = -0.16, bands = 7, up = [0, 1, 0], ends = 'b', head = 0.3, tones = SARSEN, spots = 5 }) {
  const r = (a, b = 0) => hash3(a, b, seed, 880);
  const n = SECTION.length;
  const upright = ends !== 'ab';
  const tilt = (r(1) - 0.5) * 0.9;
  const rings = Array.from({ length: bands + 1 }, (_, k) => {
    const t = k / bands;
    const wide = (1.06 - 0.1 * t + (k ? (r(k, 9) - 0.5) * 0.09 : 0)) * (t > 0.8 ? 1 - ((t - 0.8) / 0.2) ** 1.5 * head : 1);
    return SECTION.map(([a, b], j) => {
      const end = k === 0 || k === bands;
      const chip = (end || r(k * 11 + j, 2) < 0.8 ? 1 : 0.84) * (1 + (r(k * 11 + j, 3) - 0.5) * 0.12);
      const y = y0 + (h - y0) * t + (end ? 0 : (r(k * 11 + j, 5) - 0.5) * (h / bands) * 0.7) + (k === bands ? tilt * a * w * 0.5 - (r(j, 6) * 0.24) * w : 0);
      return [(a * chip + Math.sin(t * 2.6 + seed * 1.7) * 0.05) * w * wide, y, b * d * (b > 0 ? 1 - r(k * 11 + j, 4) * 0.08 : chip) * (t > 0.8 ? 1 - (t - 0.8) * 0.7 * head : 1)];
    });
  });
  // Where it is broken off, the face is not flat.
  const snap = (R, way) => R.map(([x, y, z], j) => [x * (0.66 + r(j, 12 + way) * 0.16), y + way * (0.05 + r(j, 14 + way) * 0.16) * w, z * (0.64 + r(j, 16 + way) * 0.18)]);
  const all = upright ? rings : [snap(rings[0], -1), ...rings, snap(rings[bands], 1)];
  const low = upright ? 0 : 1;
  const facing = ([a, b], [c, e]) => {
    const m = unit([a + c, 0, b + e]);
    return m[0] * up[0] + m[2] * up[2];
  };
  loft(K, all, (q, j) => {
    const k = q - low;
    const c = shade(pick(tones, k * 13 + j, seed), 0.94 + r(k * 11 + j, 7) * 0.12);
    if (k < 0 || k >= bands) return shade(c, 1.12);
    const high = up[1] > 0.5 ? (k === bands - 1 ? 0.62 : 0) : facing(SECTION[j], SECTION[(j + 1) % n]);
    if (high > 0.55 && r(k * 11 + j, 8) > 0.3) return shade(MOSS[(k + j) % 3], 1.08);
    return upright && k < 2 ? mix(shade(c, 0.88), MOSS[2], 0.24 - k * 0.1) : c;
  }, { ends, end: up[1] > 0.5 ? shade(MOSS[1], 1.05) : shade(tones[2], 1.1), sharp: 0.985 });
  // The front, triangle by triangle, for whatever lies on it or is cut in it.
  const tri = [];
  for (let k = 0; k < bands; k++) for (const j of [n - 1, 0, 1, 2, 3]) {
    const [p, q, s, t] = [rings[k][j], rings[k][(j + 1) % n], rings[k + 1][(j + 1) % n], rings[k + 1][j]];
    tri.push([p, q, s], [p, s, t]);
  }
  const on = (x0, y, out = 0) => {
    for (let x = x0, i = 0; i < 12; i++, x *= 0.96) for (const [a, b, c] of tri) {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area;
      const v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return [x, y, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v + out];
    }
    return [x0, y, d + out];
  };
  // Lichen in pale blooms, and one hairline crack.
  for (let i = 0; i < spots; i++) {
    const [x, y, q] = [(r(i, 20) - 0.5) * w * 1.5, y0 + (h - y0) * (0.16 + r(i, 21) * 0.7), w * (0.1 + r(i, 22) * 0.17)];
    const ring = Array.from({ length: 7 }, (_, k) => {
      const [a, e] = [(k / 7) * TAU, q * (0.7 + r(i * 9 + k, 23) * 0.5)];
      return on(x + Math.cos(a) * e, y + Math.sin(a) * e * 1.2, 0.006);
    });
    K.next();
    K.of(SKIN.LEAF).face(ring, [0, 0, 1], shade(i % 3 === 2 ? MOSS[1] : LICHEN, 0.86 + r(i, 24) * 0.2), { rims: null });
    K.of();
  }
  engrave(K, null, on, Array.from({ length: 5 }, (_, k) => [w * (0.3 - r(2) * 0.5 + (r(k, 25) - 0.5) * 0.3), y0 + (h - y0) * (0.12 + k * 0.09)]), 0.026, { lit: false });
  return on;
}

/** A line of points [x, y] cut into a face, `w` wide: a dark groove, and with `G` fire lying in it. */
export function engrave(K, G, on, P, w = 0.07, { lit = true, seed = 1 } = {}) {
  const side = P.map((p, k) => {
    const [a, b] = [P[Math.max(0, k - 1)], P[Math.min(P.length - 1, k + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  const run = (S, wide, out, color, stuff) => {
    const at = (k, e) => on(P[k][0] + side[k][0] * wide * e, P[k][1] + side[k][1] * wide * e, out);
    S.next();
    S.of(stuff);
    for (let k = 0; k < P.length - 1; k++) S.face([at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1)], [0, 0, 1], color(k), { rims: null });
    S.of();
  };
  run(K, w * (lit ? 0.8 : 0.5), 0.014, () => CUT, SKIN.STONE);
  if (lit) run(G, w * 0.34, 0.026, (k) => GRAVE[hash3(k >> 1, 3, seed, 881) > 0.7 ? 1 : 0], SKIN.STONE);
}

/** The Stag's own sign, a line wound in on itself, `r` across from its middle. */
export const wound = (r, turns = 3, [x, y] = [0, 0], spin = 0) => {
  const n = Math.round(turns * 13);
  return Array.from({ length: n + 1 }, (_, k) => {
    const [t, a] = [k / n, spin + (k / n) * turns * TAU];
    return [x + Math.cos(a) * r * (0.06 + 0.94 * t), y + Math.sin(a) * r * (0.06 + 0.94 * t)];
  });
};
/** A stag's head in a few lines, `s` high: the long face, and the antlers off it. Its brow is at [x, y]. */
export const stagSign = (s, [x, y] = [0, 0]) => [
  [[-0.17, 0.02], [-0.13, -0.34], [-0.07, -0.66], [0.07, -0.66], [0.13, -0.34], [0.17, 0.02], [0, 0.1], [-0.17, 0.02]],
  ...[-1, 1].flatMap((e) => [
    [[0.1, 0.1], [0.24, 0.3], [0.46, 0.46], [0.58, 0.7], [0.54, 0.96], [0.42, 1.12]],
    [[0.27, 0.33], [0.2, 0.54], [0.24, 0.7]], [[0.5, 0.5], [0.38, 0.7], [0.4, 0.88]],
  ].map((l) => l.map(([a, b]) => [a * e, b]))),
].map((l) => l.map(([a, b]) => [x + a * s, y + b * s]));
/** Four cups with a ring about each, `s` from the middle to the outer ones. */
export const cupSign = (s, [x, y] = [0, 0]) => [[0, 1.05], [-0.86, 0.12], [0.86, 0.12], [0, -0.84]].map(([a, b]) => Array.from({ length: 12 }, (_, k) => [x + a * s + Math.cos((k / 11) * TAU) * s * 0.46, y + b * s + Math.sin((k / 11) * TAU) * s * 0.46]));
/** A running line, cut to and fro from a to b along the stone's height or, `flat`, across it. */
export const zigzag = (a, b, at, high, n, flat = true) => Array.from({ length: n + 1 }, (_, k) => {
  const [p, q] = [a + ((b - a) * k) / n, at + (k % 2 ? high : -high)];
  return flat ? [p, q] : [q, p];
});

/** A boulder half sunk at the foot of a thing. */
export const boulder = (K, c, r, seed = 1) => K.chunk(c, r, shade(pick(SARSEN, seed, 3), 0.86 + hash3(seed, 1, 2, 882) * 0.2), { stuff: SKIN.STONE, n: 9, seed, turn: seed });
/** A cushion of moss on a ledge or a stone's head: `r` across it, or [rx, rz]. */
export function pad(K, [x, y, z], r, seed = 1, h = 0.09) {
  K.next();
  K.of(SKIN.LEAF).mound(x, z, r, h, [MOSS[1], MOSS[0], MOSS[2]].map((c) => shade(c, 1.12)), { seed, rings: 2, sides: 9, y: y - 0.02, rough: 0.5, hem: 0.02 });
  K.of();
}
/** A heap of peat, `r` across and `h` high. */
export function peat(K, r, h, seed = 1, o = {}) {
  K.next();
  K.of(SKIN.EARTH).mound(0, 0, r, h, PEAT, { seed, rings: 3, sides: 12, rough: 0.36, ...o });
  K.of();
}
/** Moor grass in a tuft, with `bloom` sprigs of heather standing in it. */
export function heather(K, at, len = 0.34, { n = 5, bloom = 0, seed = 1 } = {}) {
  for (let k = 0; k < n; k++) {
    const a = ((k + hash3(k, 1, seed, 883)) / n) * TAU;
    const l = len * (0.7 + hash3(k, 2, seed, 883) * 0.6);
    const f = [Math.cos(a), 0, Math.sin(a)];
    strand(K, [[0, 0], [0.12, 0.5], [0.44, 0.84]].map(([o, y]) => go(go(at, f, o * l), [0, 1, 0], y * l)), len * 0.16, [0x66803a, 0x7d8f45, 0x52702f][(k + seed) % 3], go(f, [0, 1, 0], 0.5), { side: [-f[2], 0, f[0]] });
  }
  for (let k = 0; k < bloom * 2; k++) {
    const a = hash3(k, 4, seed, 883) * TAU;
    const l = len * (0.8 + hash3(k, 5, seed, 883) * 0.5);
    const top = go(at, [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], l);
    K.line([lerp3(at, top, 0.2), lerp3(at, top, 0.55), top], (t) => len * 0.062 * (1 - t * 0.6), (t) => (t < 0.5 ? 0x5d6b3c : [0x8d5a9c, 0xa673b2, 0x7a4b87][k % 3]), { sides: 4, stuff: SKIN.LEAF });
  }
}

/** A root through points, thinning from `r0` to `r1`. */
export function root(K, pts, r0, r1, seed = 1, n = 3) {
  const P = curve(pts, n);
  K.line(P, (t) => (r0 + (r1 - r0) * t) * (0.88 + hash3(Math.round(t * 20), 1, seed, 884) * 0.26), (t, j) => shade(ROOT[(j + seed) % 3], 0.86 + hash3(j, Math.round(t * 9), seed, 885) * 0.3), { sides: 5, stuff: SKIN.ROUGH });
  return P;
}

/**
 * One antler shed by a great stag: a beam that sweeps out, back and up from `p`, `s` the side it grows on, tines standing off
 * its upper edge. A beam is about 3 m long at size 1. `lean` tips it forward; `stone` is what a carved one is cut from.
 */
export function antler(K, p, s, size, { lean = 0, tines = 5, seed = 1, stone = null } = {}) {
  const P = curve([[0, 0, 0], [0.56, 0.7, -0.3], [1.2, 1.5, -0.44], [1.56, 2.46, -0.24], [1.36, 3.3, 0.24]].map(([x, y, z]) => [p[0] + s * x * size, p[1] + y * size, p[2] + (z + lean * y) * size]), 2);
  const tone = (t, j, at) => (stone ? shade(mix(stone, HORN[2], t > 0.8 ? 0.7 : 0.1), 0.9 + (j % 2) * 0.12) : shade(t < 0.5 ? mix(HORN[0], HORN[1], t * 2) : mix(HORN[1], HORN[2], t * 2 - 1), (j % 2 ? 1.04 : 0.88) * (0.96 + hash3(j, at, seed, 886) * 0.1)));
  const stuff = stone ? SKIN.STONE : SKIN.BONE;
  K.line(P, (t) => size * (t < 0.01 ? 0.25 : 0.18 - t * 0.135), (t, j) => tone(t, j, 0), { sides: 6, stuff });
  for (let j = 0; j < tines; j++) {
    const t = 0.1 + (j / tines) * 0.76;
    const f = t * (P.length - 1);
    const b = lerp3(P[Math.floor(f)], P[Math.min(P.length - 1, Math.floor(f) + 1)], f - Math.floor(f));
    const len = (1.06 - j * 0.11) * size;
    // The brow tine reaches forward, the rest up and a little in.
    const d = j === 0 ? [s * 0.2, 0.5, 0.84] : [-s * 0.32, 0.9, 0.3 - j * 0.05];
    K.line([b, go(b, [d[0] * 0.5, d[1] * 0.3, d[2] * 0.42], len), go(b, [d[0] * 0.68, d[1] * 0.68, d[2] * 0.8], len), go(b, [d[0] * 0.7, d[1], d[2]], len)], (q) => size * (0.115 - q * 0.095), (q, i) => tone(0.3 + q * 0.7, i, j + 1), { sides: 5, stuff });
  }
}

/**
 * A stag's skull with its antlers, its brow at the origin, its muzzle to +z and down, about 1.9 m long at size 1. `horn` is how
 * large the antlers are to the skull, 0 for none; `stone` what a carved one is cut from.
 */
export function stagSkull(K, G, at, size, { yaw = 0, pitch = 0, roll = 0, horn = 1, tines = 5, seed = 1, stone = null } = {}) {
  const tones = stone ? [shade(stone, 0.86), stone, shade(stone, 1.12)] : [0xb3a27c, 0xcfc19c, 0xe4d9b9];
  const dark = 0x2b241c;
  const stuff = stone ? SKIN.STONE : SKIN.BONE;
  both(K, G, at, { yaw, pitch, roll, size }, () => {
    // Its length, ring by ring: [z, y, half width, half height].
    const R = [[-0.46, 0.02, 0.17, 0.17], [-0.34, 0.06, 0.34, 0.3], [-0.05, 0.07, 0.41, 0.36], [0.2, 0.0, 0.42, 0.33], [0.4, -0.12, 0.31, 0.29], [0.72, -0.27, 0.25, 0.23], [1.05, -0.41, 0.215, 0.19], [1.3, -0.52, 0.19, 0.15], [1.46, -0.6, 0.13, 0.09]];
    const SHAPE = [[0.62, 0.92], [1, 0.36], [0.96, -0.3], [0.56, -0.86], [0, -0.95], [-0.56, -0.86], [-0.96, -0.3], [-1, 0.36], [-0.62, 0.92], [0, 1.04]];
    loft(K, R.map(([z, y, w, h], k) => {
      const [a, b] = [R[Math.max(0, k - 1)], R[Math.min(R.length - 1, k + 1)]];
      const f = unit([0, b[1] - a[1], b[0] - a[0]]);
      return SHAPE.map(([p, q]) => [p * w, y + q * h * f[2], z - q * h * f[1]]);
    }), (k, j) => shade(tones[j === 9 || j === 0 || j === 8 ? 2 : j > 2 && j < 6 ? 0 : 1], 0.93 + hash3(k, j, seed, 887) * 0.13), { stuff, ends: 'ab', sharp: 0.9 });
    for (const s of [-1, 1]) {
      // The socket under its brow, a coal of grave-fire in it; the cheek's arch; teeth.
      const n = unit([s, 0.24, 0.42]);
      K.turn([s * 0.355, -0.02, 0.26], n, [[0.2, -0.05], [0.19, 0.05, tones[2], stuff], [0.125, 0.06, tones[1], stuff], [0.1, -0.02, dark, stuff], [0, -0.03, dark, stuff]], { sides: 9 });
      G.orb(go([s * 0.355, -0.02, 0.26], n, 0.02), 0.075, GRAVE[1], { rows: 4, sides: 6 });
      K.line([[s * 0.36, 0.2, -0.02], [s * 0.42, 0.17, 0.24], [s * 0.34, 0.02, 0.5]], 0.06, tones[2], { sides: 5, stuff });
      K.line([[s * 0.4, -0.16, 0.02], [s * 0.4, -0.22, 0.32], [s * 0.27, -0.36, 0.72]], 0.055, tones[1], { sides: 5, stuff });
      for (let k = 0; k < 5; k++) {
        const z = 0.5 + k * 0.12;
        K.bar([s * (0.2 - k * 0.006), -0.38 - k * 0.052, z], [s * (0.19 - k * 0.006), -0.5 - k * 0.052, z + 0.01], 0.07, 0.09, tones[2], { stuff, to: [0.04, 0.06], skip: 'n' });
      }
      if (horn) antler(K, [s * 0.22, 0.26, -0.1], s, horn, { tines, seed: seed + s, stone });
    }
    // The hollow of its nose, the bone running out over it in a point, and the seam down its brow.
    K.next();
    K.of(stuff);
    K.face([[-0.12, -0.31, 1.13], [0, -0.26, 1.03], [0.12, -0.31, 1.13], [0.12, -0.47, 1.4], [0, -0.52, 1.47], [-0.12, -0.47, 1.4]], [0, 1, 0.5], dark);
    K.bar([0, -0.12, 0.84], [0, -0.32, 1.26], 0.12, 0.05, tones[2], { to: [0.03, 0.03], up: [0, 1, 0.45] });
    K.face([[-0.016, 0.44, -0.06], [0.016, 0.44, -0.06], [0.012, 0.22, 0.42], [-0.012, 0.22, 0.42]], [0, 1, 0.4], shade(tones[0], 0.6));
    K.of();
  });
}

/** A man's skull `r` across, facing `yaw`. */
export function deadHead(K, at, r, yaw, seed = 1, o = {}) {
  K.next();
  K.of(SKIN.BONE);
  skull(K, at, r, yaw, { seed, ...o });
  K.of();
}
/** A grave lantern hung from its ring at p: bronze, corpse-fire in it. */
export const graveLamp = (K, G, p, h, sides = 7) => shipLamp(K, G, p, h, GRAVE, { metal: BRONZE[0], sides });
/** Linen torn in a long strip, hung from a to b by its head and `len` long. */
export function rag(K, a, b, len, out, seed = 1, { nu = 4, nv = 6, tones = LINEN } = {}) {
  const f = unit(out);
  K.cloth(nu, nv, (i, j) => {
    const [u, v] = [i / nu, j / nv];
    const l = len * (0.78 + hash3(i, 1, seed, 888) * 0.34);
    return go(go(go(lerp3(a, b, u), [0, -1, 0], l * v), sub(b, a), (0.5 - u) * v * 0.24), f, Math.sin(i * 2.1 + v * 3 + seed) * 0.05 * (0.4 + v) + v * 0.04);
  }, (i, j) => (j > 1 && hash3(i, j, seed, 889) > 0.84 ? null : shade(tones[(i + seed) % tones.length], 1.04 - (j / nv) * 0.34)), { out: f, thin: 0.008 });
}
