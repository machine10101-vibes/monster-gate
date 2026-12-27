import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN } from './joinery.js';
import { TAU, UP, limb } from './formKit.js';

/**
 * The conifers of both continents (pine, frost pine, stormcrown): a round barked stem that grips the ground, whorl upon
 * whorl of drooping fir boughs, each a folded, toothed frond of its own, and snow lying along the boughs where there is any.
 * World units, y up; shaped by seed alone.
 */

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** A new hand for a tree. */
export const conifer = () => new Joiner();

/**
 * The stem from the ground to `top`, `r` thick at the foot, with `n` roots let into the ground and `stubs` of dead boughs
 * below `bare`. `bark` is { base, dark, light }.
 */
export function stem(K, { top, r, bark, seed, n = 5, bare, stubs = 2, lean = 0.05, sides = 9 }) {
  const h = (a, b) => hash3(a, b, seed, 950);
  const way = h(1, 1) * TAU;
  const at = (t) => [Math.cos(way) * lean * Math.sin(t * 3), t * top, Math.sin(way) * lean * Math.sin(t * 3)];
  const paint = (t, q, k, j) => shade(mix(mix(bark.dark, bark.base, clamp(0.55 + Math.cos(q) * 0.5, 0, 1)), bark.light, h(j, k >> 1) * 0.45), 0.86 + h(j + 40, k) * 0.24);
  const rows = 7;
  limb(K.of(SKIN.ROUGH, UP), Array.from({ length: rows + 1 }, (_, i) => at(i / rows)), (t, q) => r * (1 - 0.86 * t) + Math.max(0, 0.13 - t) * r * 3.4 * (0.75 + 0.35 * Math.cos(q * n + seed)), null, { sides, stuff: SKIN.ROUGH, smooth: 0.8, paint });
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + h(k, 2) * 0.7 + seed;
    const far = r * (2.3 + h(k, 3) * 1.1);
    const p = (d, y, w = 0) => [Math.cos(a + w) * d, y, Math.sin(a + w) * d];
    limb(K.of(SKIN.ROUGH, UP), [p(r * 0.5, r * 1.5), p(r * 1.25, r * 0.55, 0.1), p(far * 0.8, r * 0.12, 0.25), p(far, -r * 0.4, 0.3)], (t) => r * 0.42 * (1 - t * 0.72), null, { sides: 5, stuff: SKIN.ROUGH, smooth: 0.8, paint });
  }
  for (let k = 0; k < stubs; k++) {
    const a = h(k, 5) * TAU;
    const y = bare * (0.45 + (k / Math.max(1, stubs)) * 0.5 + h(k, 6) * 0.08);
    const l = 0.24 + h(k, 7) * 0.2;
    limb(K.of(SKIN.ROUGH), [[Math.cos(a) * r * 0.4, y, Math.sin(a) * r * 0.4], [Math.cos(a) * (r * 0.4 + l), y + 0.05 + h(k, 8) * 0.08, Math.sin(a) * (r * 0.4 + l)]], (t) => 0.042 * (1 - t * 0.55), null, { sides: 4, stuff: SKIN.ROUGH, paint: () => shade(bark.dark, 1.1), capB: 0xb89468 });
  }
}

/**
 * One fir bough from `at` out along `yaw`, `len` long: a folded frond whose sides are cut into teeth that point to its tip,
 * drooping by `droop` at the end, where it lifts a little. `tone(t, side, k)` colours it from its root (0) to its tip (1).
 * `snow`, a colour, lays snow along its back; `under` closes it from below.
 */
function frond(K, at, yaw, len, wide, droop, tone, { n = 4, fold = 0.42, snow = null, under = true, lit = 0.55, h = 0 }) {
  const [co, si] = [Math.cos(yaw), Math.sin(yaw)];
  // Along the rib: out, and down as it goes, the last of it bending up to the light.
  const rib = (t) => {
    const d = len * t;
    const y = -droop * t ** 1.4 + Math.max(0, t - 0.7) * droop * 0.55 + Math.sin(Math.min(1, t * 2.2) * Math.PI) * len * 0.05;
    return [at[0] + co * d, at[1] + y, at[2] + si * d];
  };
  const half = (t) => wide * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.72)) ** 0.8 * (1 - t * 0.42);
  const side = (t, s, w, y = 0) => {
    const p = rib(t);
    return [p[0] - si * s * w, p[1] - w * fold + y, p[2] + co * s * w];
  };
  const face = (pts, c, tones, soft = lit) => {
    let nn = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    let list = pts;
    let tt = tones;
    if (nn[1] < 0) {
      nn = nn.map((v) => -v);
      list = [...pts].reverse();
      tt = [...tones].reverse();
    }
    K.poly(list, norm([nn[0] * (1 - soft) + co * 0.16, nn[1] * (1 - soft) + soft, nn[2] * (1 - soft) + si * 0.16]), c, tt);
  };
  const tip = rib(1);
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const [t0, t1] = [k / n, (k + 1) / n];
    const last = k === n - 1;
    const [a, b] = [rib(t0), last ? tip : rib(t1)];
    // Each segment ends in a tooth that points on past the next one's root.
    const tooth = side(Math.min(0.985, t1 + 0.09), s, half(t0 + 0.55 / n) * (1.06 + (((k * 7 + h) % 3) - 1) * 0.08));
    const low = side(t0 + 0.02, s, half(t0) * (k ? 0.6 : 0.75));
    const notch = last ? tip : side(t1 + 0.02, s, half(t1) * 0.6);
    const c = tone((t0 + t1) / 2, s, k);
    face([a, b, notch, tooth, low], c, [0.86 + t0 * 0.16, 0.9 + t0 * 0.16, 0.9, 1.14, 0.78]);
  }
  if (under) {
    const c = shade(tone(0.3, 0, 0), 0.5);
    for (const s of [-1, 1]) {
      const pts = [rib(0), side(0.12, s, half(0.12) * 0.8), side(0.5, s, half(0.5) * 0.8), tip, rib(0.5)].map((p) => [p[0], p[1] - 0.02, p[2]]);
      let list = pts;
      if (cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))[1] > 0) list = [...pts].reverse();
      K.poly(list, [co * 0.2, -0.85, si * 0.2], c, [0.8, 1, 1, 1, 0.9]);
    }
  }
  if (snow != null) {
    K.of(SKIN.BARE);
    // A long pillow over the rib that thins to its end and slumps to both sides.
    const T = [0.06, 0.36, 0.66, 0.9];
    const deep = [0.06, 0.09, 0.075, 0.0];
    const S = T.map((t, i) => {
      const w = half(t) * [0.62, 0.74, 0.62, 0.12][i] * (0.86 + ((h * 13 + i * 7) % 5) * 0.07);
      const p = rib(t);
      return { top: [p[0], p[1] + deep[i], p[2]], l: side(t, -1, w, 0.018), r: side(t, 1, w, 0.018) };
    });
    for (let i = 0; i < 3; i++) for (const e of ['l', 'r']) {
      const m = (q) => [(S[q].top[0] + S[q][e][0] * 2) / 3, (S[q].top[1] + S[q][e][1] * 2) / 3 + deep[q] * 0.62, (S[q].top[2] + S[q][e][2] * 2) / 3];
      face([S[i].top, S[i + 1].top, m(i + 1), m(i)], snow, [1, 1, 0.97, 0.97], 0.7);
      face([m(i), m(i + 1), S[i + 1][e], S[i][e]], mix(snow, 0x9ab8e0, 0.42), [0.98, 0.98, 0.9, 0.9], 0.3);
    }
    K.of(SKIN.LEAF);
  }
  /** A point of the frond, `t` out along it and `w` of its half width to one side. */
  return (t, w = 0) => (w ? side(t, Math.sign(w), half(t) * Math.abs(w)) : rib(t));
}

/**
 * The crown: `tiers` ([{ y, r, droop }], lowest first, the last the leader) of `lobes` boughs each, every tier turned so its
 * boughs hang between those below, round a dark heart. `tone(k, f, t, side, seg, luck)` colours a bough: its tier, that as a
 * share of the crown's height, and how far out it is. `snow(k, i)` says whether a bough bears snow, in `white`.
 * Returns the boughs: [{ p (its tip), on(t, w) (any point of it), yaw, r (its length), k (its tier), snow }].
 */
export function crown(K, tiers, { seed, tone, lobes = 7, snow = null, white = 0xf4f8ff, heart = 0x173a28, fold = 0.42, wide = 1 }) {
  const ends = [];
  const n = tiers.length - 1;
  const lead = tiers[n];
  K.of(SKIN.LEAF);
  // The heart: what shows between the boughs is dark needles, not sky.
  for (let k = 0; k < n; k++) {
    const [T, N] = [tiers[k], tiers[k + 1]];
    const f = k / n;
    const a0 = hash3(k, seed, 1, 951) * TAU;
    const ring = (y, r) => Array.from({ length: 6 }, (_, i) => [Math.cos(a0 + (i / 6) * TAU) * r, y, Math.sin(a0 + (i / 6) * TAU) * r]);
    const lo = ring(T.y - T.droop * 0.42, T.r * (0.56 - f * 0.14));
    const hi = ring(N.y + 0.02, Math.min(N.r, T.r) * (0.34 - f * 0.12));
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      const a = a0 + ((i + 0.5) / 6) * TAU;
      K.poly([lo[i], hi[i], hi[j], lo[j]], norm([Math.cos(a), 0.5, Math.sin(a)]), shade(heart, 1 + f * 0.9), [0.7, 1, 1, 0.7]);
      if (k === 0) K.poly([[0, T.y - T.droop * 0.2, 0], lo[i], lo[j]], [0, -1, 0], shade(heart, 0.7), [0.8, 1, 1]);
    }
  }
  for (let k = 0; k < n; k++) {
    const T = tiers[k];
    const f = k / n;
    const count = Math.max(5, Math.round(lobes * (T.r > 0.7 ? 1 : 0.6 + T.r * 0.55)));
    const phase = hash3(k, seed, 3, 952) * 0.5 + k * (Math.PI / count) * 1.13 + seed;
    for (let i = 0; i < count; i++) {
      const luck = hash3(i, k, seed, 953);
      const yaw = phase + (i / count) * TAU + (luck - 0.5) * 0.28;
      const len = T.r * (0.86 + luck * 0.24) * (1 + f * 0.16);
      const y = T.y + 0.06 + (hash3(i, k, seed, 954) - 0.5) * 0.1;
      const bears = snow?.(k, i) ?? false;
      const w = ((T.r * TAU) / count) * 0.62 * wide;
      const on = frond(K, [0, y, 0], yaw, len, Math.max(0.12, w), T.droop * (0.92 + luck * 0.2) + len * (0.12 + f * 0.3), (t, s, q) => tone(k, f, t, s, q, luck), {
        n: T.r > 1.1 ? 5 : T.r > 0.6 ? 4 : 3, fold, snow: bears ? shade(white, 0.97 + luck * 0.05) : null, under: k < 3, h: i + k * 3,
      });
      ends.push({ p: on(1), on, yaw, r: len, k, snow: bears });
    }
  }
  // The leader: the year's new growth, a spike with a few short sprays held up about it.
  const c = shade(tone(n, 1, 0.6, 0, 0, 0.5), 0.92);
  K.prism([0, lead.y - 0.2, 0], [0, 1, 0], 0.46, 0.055, c, { sides: 5, shoulder: 0.45, neck: 0.7 });
  for (let i = 0; i < 5; i++) K.leaf({ at: [0, lead.y - 0.06 + (i % 2) * 0.09, 0], yaw: i * 1.257 + seed, up: 1.05, down: 0.5, len: 0.15, w: [0.05, 0.06, 0.025], color: c, dark: 0.7 });
  return ends;
}

/** Loose sprays along the boughs' edges and at their ends, drawn only near the hunter: `per` to a bough, in `color(bough, luck)`. */
export function sprays(K, boughs, seed, color, { per = 4, len = 0.24 } = {}) {
  K.fine = true;
  K.of(SKIN.LEAF);
  boughs.forEach((b, i) => {
    const slope = Math.atan2(b.p[1] - b.on(0.55)[1], b.r * 0.45);
    for (let q = 0; q < per; q++) {
      const h = hash3(i, q, seed, 955);
      const s = q % 2 ? 1 : -1;
      const t = q ? 0.9 - (q >> 1) * 0.17 - h * 0.1 : 0.96;
      const p = b.on(t, q ? s * 0.82 : 0);
      K.leaf({ at: [p[0], p[1] + 0.012, p[2]], yaw: b.yaw + (q ? s * (0.42 + h * 0.3) : 0), up: slope + 0.12, down: slope - 0.35, len: len * (0.75 + h * 0.5) * clamp(0.5 + b.r * 0.45, 0.5, 1.15), w: [0.075, 0.09, 0.035], color: color(b, h), under: false, soft: 0.75 });
    }
  });
  K.fine = false;
}
