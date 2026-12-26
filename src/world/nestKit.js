import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN } from './joinery.js';
import { TAU, UP, along, blobby, go, limb, pick, polar, sub, unit } from './formKit.js';

/**
 * What the Budge Nest's pieces (src/world/nestProps.js) are made of: weathered boughs, clouds of pine needles, moss, grass
 * and the feathers of a Budge Dragon. Metres, y up; shaped by seed alone.
 */

export const BARK = { lo: 0x35241a, mid: 0x6a4a2e, hi: 0xa07c50, pale: 0xcdb084 };
export const MOSS = [0x2c4a22, 0x55802e, 0x9cc04a];
export const NEEDLE = [0x16382c, 0x2f6a42, 0x5a9050, 0xa4c86a];
export const JADE = [0x0e4a3e, 0x1f8a68, 0x6cd49a];
export const HORN = { lo: 0x5e4a30, hi: 0xf0e2ba };

export const luck = (seed, salt) => (a, b = 0) => hash3(a, b, seed, salt);
/** A tone from a list, dark to light. */
export const ramp = (P, t) => {
  const v = clamp(t, 0, 0.9999) * (P.length - 1);
  return mix(P[Math.floor(v)], P[Math.floor(v) + 1], v % 1);
};

/**
 * A weathered bough along points: furrowed, lit along its back and dark beneath, `tone` how bleached (0 to 1). `r(t)` its half
 * thickness; `cut` says which ends are snapped and show pale wood, 'a', 'b' or both.
 */
export function bough(K, pts, r, seed, { sides = 7, tone = 0.5, cut = 'ab', rough = 0.2 } = {}) {
  const hi = mix(0x8a5c34, 0xc09a68, tone);
  const m = pts.length - 1;
  return limb(K.of(SKIN.ROUGH, UP), pts, (t, q) => (typeof r === 'number' ? r : r(t)) * (1 - rough / 2 + hash3(Math.round(t * m), Math.round(q * 2), seed, 880) * rough), null, {
    sides, stuff: SKIN.ROUGH, smooth: 0.8,
    paint: (t, q, k, j) => shade(mix(BARK.lo, hi, clamp(0.56 + Math.cos(q) * 0.5, 0, 1)), 0.8 + hash3(j, k >> 1, seed, 881) * 0.34),
    capA: cut.includes('a') ? BARK.pale : null, capB: cut.includes('b') ? BARK.pale : null,
  });
}

/** Twigs that fork off a snapped end at `p`, going on toward `d`. */
export function twigs(K, p, d, len, r, seed, n = 3) {
  const f = unit(d);
  for (let k = 0; k < n; k++) {
    const h = (a) => hash3(k, a, seed, 882) - 0.5;
    const e = unit([f[0] + h(1) * 1.5, f[1] + h(2) * 1.3 + 0.2, f[2] + h(3) * 1.5]);
    const l = len * (0.7 + h(4) * 0.6);
    limb(K, [p, go(go(p, e, l * 0.5), [h(5), 0.1, h(6)], l * 0.2), go(p, e, l)], (t) => r * (1 - t) + 0.007, mix(BARK.mid, BARK.hi, 0.5 + h(7)), { sides: 4, stuff: SKIN.ROUGH });
  }
}

/** A cushion of moss about `r` across on whatever lies under `p`, a few tails of it hanging over the edge. `n` the way it faces. */
export function moss(K, p, r, seed, { tall = 0.5, tails = 4, sides = 8, tones = MOSS } = {}) {
  const s = luck(seed, 883);
  const [rx, rz] = Array.isArray(r) ? r : [r, r];
  K.of(SKIN.LEAF);
  blobby(K, go(p, UP, -rx * tall * 0.25), [rx, rx * tall, rz], null, {
    sides, rows: 3, from: 0.42, stuff: SKIN.LEAF, smooth: 0.8, bump: (d) => 0.72 + vnoise(d[0] * 2.2 + 9 + seed, d[2] * 2.2 + 9, seed) * 0.5,
    paint: (i, j) => ramp(tones, 0.16 + j * 0.2 + s(i, j) * 0.34),
  });
  for (let k = 0; k < tails; k++) {
    const a = (k / tails) * TAU + s(k, 9) * 1.4;
    const at = go(p, [Math.cos(a) * rx * 0.86, -rx * tall * 0.16, Math.sin(a) * rz * 0.86], 1);
    K.leaf({ at, yaw: a, up: -0.2, down: -1.5, len: rx * (0.4 + s(k, 8) * 0.5), w: [rx * 0.2, rx * 0.17], color: (t) => ramp(tones, 0.6 - t * 0.4), point: true });
  }
}

/** A tuft of grass at `p`: `n` blades about `h` high. */
export function tuft(K, p, h, n, seed, tones = [0x3a6a2a, 0x9cc85a]) {
  const s = luck(seed, 884);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + s(k, 1);
    K.leaf({ at: go(p, [Math.cos(a), 0, Math.sin(a)], h * 0.12), yaw: a, up: 1.35 - s(k, 2) * 0.5, down: 0.4 - s(k, 3) * 0.9, len: h * (0.7 + s(k, 4) * 0.6), w: [h * 0.075, h * 0.07], color: (t) => mix(tones[0], tones[1], t * 0.8 + s(k, 5) * 0.2), point: true });
  }
}

/**
 * A flat cloud of pine needles about `c`, `rx` by `rz` across: three or four cushions run together, dark beneath, sprays of
 * needles standing out of their edges and backs.
 */
export function needles(K, c, rx, rz, seed, { high = 0.42, sprays = 22, len = 0.34 } = {}) {
  const s = luck(seed, 885);
  const lobes = [[0, 0, 0.72], ...[0, 1, 2].map((k) => {
    const a = k * 2.1 + s(k, 1) * 1.2 + seed;
    return [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.42 + s(k, 2) * 0.16];
  })];
  K.of(SKIN.LEAF);
  lobes.forEach(([x, z, f], n) => blobby(K, [c[0] + x * rx, c[1] + (s(n, 3) - 0.5) * high * 0.4, c[2] + z * rz], [f * rx, high * (0.6 + f * 0.5), f * rz], null, {
    sides: 9, rows: 4, from: 0.3, stuff: SKIN.LEAF, smooth: 0.7, bump: (d) => 0.8 + vnoise(d[0] * 2.4 + 7 + n, d[2] * 2.4 + 7, seed) * 0.4,
    paint: (i, j) => ramp(NEEDLE, 0.05 + j * 0.13 + s(i + n * 11, j) * 0.3),
  }));
  // The dark under it.
  K.face(Array.from({ length: 9 }, (_, k) => polar((k / 9) * TAU, 1)).map((p) => [c[0] + p[0] * rx * 0.86, c[1] - high * 0.34, c[2] + p[2] * rz * 0.86]), [0, -1, 0], shade(NEEDLE[0], 0.8), { stuff: SKIN.LEAF });
  for (let k = 0; k < sprays; k++) {
    const a = k * 2.399 + s(k, 4) * 0.5;
    const o = k % 3 ? 0.9 + s(k, 5) * 0.16 : 0.3 + s(k, 5) * 0.4;
    const y = (k % 3 ? 0.06 : high * 0.6) + (s(k, 6) - 0.5) * 0.12;
    const at = [c[0] + Math.cos(a) * rx * o, c[1] + y, c[2] + Math.sin(a) * rz * o];
    const tone = 0.42 + s(k, 7) * 0.5;
    for (let q = -1; q <= 1; q++) K.leaf({ at, yaw: a + q * 0.6, up: q ? 0.3 : 0.55, down: -0.35, len: len * (q ? 0.8 : 1.1), w: [0.05, 0.075], color: (t) => ramp(NEEDLE, tone - 0.2 + t * 0.35), point: true, under: k % 3 !== 0 });
  }
}

/**
 * A long feather of a Budge Dragon lying along z, `len` long and `w` across: a horny quill, a cream vane going green toward its
 * hem and jade at its tip, parted where its barbs have come unhooked. `curl` lifts the tip; `under` paints both its faces.
 */
export function plume(K, len, w, { curl = 0.08, seed = 1, n = 8, under = false } = {}) {
  const y = (t) => curl * (t * t + (1 - t) * 0.1) * len;
  const bend = (t) => Math.sin(t * 2.2) * len * 0.05;
  const z = (t) => (t - 0.5) * len;
  K.line([0, 0.3, 0.65, 1].map((t) => [bend(t), y(t) + w * 0.03, z(t)]), (t) => w * (0.055 - t * 0.04), (t) => (t < 0.25 ? 0xd9b67c : 0xf4ecd0), { sides: 4, stuff: SKIN.BONE, ends: false });
  const q0 = 0.18;
  for (const s of [-1, 1]) {
    const wide = (t) => (s > 0 ? 0.52 : 0.38) * w * Math.min(1, Math.sin(Math.min(1, ((t - q0) / (1 - q0)) * 1.02 + 0.12) * Math.PI) ** 0.55 + 0.03);
    for (let k = 0; k < n; k++) {
      const a = q0 + (k / n) * (1 - q0);
      const b = a + ((1 - q0) / n) * (hash3(k, seed, s + 2, 886) > 0.8 ? 0.5 : 0.97);
      const hem = a > 0.78 ? JADE[0] : a > 0.6 ? JADE[2] : 0xb8dcae;
      const core = a > 0.78 ? JADE[1] : a > 0.6 ? 0xb8dcae : 0xf2f4e4;
      const sweep = len * 0.06;
      const row = (t, f) => [bend(t) + s * wide(t) * f, y(t) + w * (0.02 - f * f * 0.08), z(t) + sweep * f];
      for (const [f, g, c] of [[0, 0.55, core], [0.55, 1, hem]]) {
        const pts = [row(a, f), row(b, f), row(b, g), row(a, g)];
        K.face(pts, UP, c, { stuff: SKIN.CLOTH, tones: [0.92, 0.97, 1.06, 1] });
        if (under) K.face(pts, [0, -1, 0], shade(c, 0.78), { stuff: SKIN.CLOTH });
      }
    }
  }
}

/** A tuft of down at `p`, `r` across: pale barbs that curl up out of a downy heart. */
export function down(K, p, r, seed) {
  const s = luck(seed, 915);
  const tone = s(1, 1) > 0.5 ? [0xb8d8ae, 0xf2f6e6] : [0xc8d0b8, 0xffffff];
  blobby(K.of(SKIN.CLOTH), p, [r * 0.6, r * 0.42, r * 0.5], tone[1], { sides: 6, rows: 3, from: 0.4, stuff: SKIN.CLOTH });
  for (let k = 0; k < 8; k++) K.leaf({ at: go(p, UP, r * (k % 2) * 0.24), yaw: k * 2.4 + s(k, 2), up: 0.6 + (k % 2) * 0.5, down: -0.7 + (k % 3) * 0.3, len: r * (0.8 + s(k, 3) * 0.6), w: [r * 0.26, r * 0.34, r * 0.16], color: (t) => mix(tone[0], tone[1], t) });
}

/** A jade scale lying dished on the ground at the origin, `s` long, its root to -z. */
export function scale(K, s, seed, tones = JADE) {
  const nu = 4;
  const nv = 4;
  const at = (i, j) => {
    const t = j / nv;
    const u = (i / nu) * 2 - 1;
    const w = s * 0.42 * Math.sin(Math.PI * clamp(0.2 + t * 0.8, 0, 1)) ** 0.6 * (j === nv ? 0 : 1);
    return [u * w, s * (0.03 + 0.12 * (1 - u * u) * Math.sin(Math.PI * clamp(t * 0.9 + 0.08, 0, 1)) + t * t * 0.05), (t - 0.5) * s];
  };
  K.next();
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const pts = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)].filter((p, k, all) => k === 0 || Math.hypot(...sub(p, all[k - 1])) > 1e-4);
    if (pts.length > 2) K.face(pts, UP, ramp(tones, 0.2 + (j / nv) * 0.6 + (Math.abs(i - 1.5) < 1 ? 0.14 : 0) + hash3(i, j, seed, 887) * 0.1), { stuff: SKIN.BONE });
  }
}

/** A flower at the end of a stalk from `p`, `h` high: `kind` 0 a firebell, 1 a gentian, 2 an edelweiss. */
export function flower(K, p, h, kind, seed) {
  const s = luck(seed, 888);
  const a = s(1, 1) * TAU;
  const lean = 0.12 + s(1, 2) * 0.2;
  const top = go(p, [Math.cos(a) * lean * h, h, Math.sin(a) * lean * h], 1);
  K.stem([p, go(go(p, UP, h * 0.55), [Math.cos(a), 0, Math.sin(a)], lean * h * 0.25), top], 0.022, (t) => mix(0x3a6a2e, 0x7aa84a, t));
  if (h > 0.3) for (const q of [0.35, 0.6]) K.leaf({ at: go(p, sub(top, p), q), yaw: a + q * 9, up: 0.8, down: -0.2, len: 0.13, w: [0.035, 0.03], color: (t) => mix(0x3a6a2e, 0x8cbc4c, t), point: true });
  const yaw = s(1, 3) * TAU;
  if (kind === 0) {
    K.bloom(...top, { petals: 6, len: 0.17, w: [0.042, 0.062, 0.036], color: (t) => (t < 0.3 ? 0xffd25a : mix(0xffa238, 0xd8421c, t)), heart: 0xffee8a, hw: 0.018, hh: 0.014, up: 0.75, down: -0.55, yaw });
    for (let k = 0; k < 3; k++) K.leaf({ at: top, yaw: yaw + k * 2.1 + 0.3, up: 1.2, down: 0.7, len: 0.09, w: [0.008, 0.012], color: 0xffe08a });
  } else if (kind === 1) K.bloom(...top, { petals: 5, len: 0.15, w: [0.04, 0.07, 0.044], color: (t) => (t < 0.2 ? 0xe8f0ff : mix(0x2a4ad0, 0x6a9cff, t * 0.8)), heart: 0xf4f4ff, hw: 0.016, hh: 0.012, up: 1, down: 0.05, yaw });
  else {
    K.bloom(...top, { petals: 7, len: 0.15, w: [0.03, 0.044, 0.026], color: (t) => mix(0xd8dcc8, 0xffffff, t), up: 0.3, down: -0.12, yaw });
    K.bloom(...go(top, UP, 0.015), { petals: 5, len: 0.075, w: [0.022, 0.026], color: 0xf4f6ea, heart: 0xf0d860, hw: 0.02, hh: 0.014, up: 0.55, down: 0.1, yaw: yaw + 0.4 });
  }
}

/** `n` points about `c` within `r`, spread as seeds are in a sunflower. */
export const scatter = (n, r, seed) => Array.from({ length: n }, (_, k) => polar(k * 2.399 + seed, Math.sqrt((k + 0.4) / n) * r * (0.86 + hash3(k, seed, 1, 889) * 0.26)));

export { along, pick };
