import { clamp01, ell, horn, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, foreArm, hide, lit, shin, thigh, trunk, upperArm } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { cross, edged, gauntlet, joinKnight, keeled, lapped, mail, plate, solid, steel } from './plateForm.js';

/**
 * The Holy Knight, carved in pieces over the kit's man: white plate edged in gold, with crosses of blue light let into it. A
 * closed helm with a comb of gold along it and two great golden horns, round shoulders with a guard standing up beside the
 * neck, a blue tabard and a long blue cape with a white cross on them, and a war hammer as long as a man.
 */
const { abs, atan2, floor, hypot, max, min, sin, cos, PI } = Math;
const K = 2.2;
const FINE = 2.8;

export const WHITE = [0x2c3340, 0x4a5464, 0x6f7b8d, 0x98a3b3, 0xbfc7d2, 0xdfe3e9, 0xf5f6f8, 0xffffff];
export const GOLD = [0x2e1c04, 0x57360a, 0x875811, 0xb9821e, 0xe2ab34, 0xfbd05c, 0xffeb9e];
export const MAIL = [0x0f1116, 0x1c1f27, 0x2c313c, 0x424956, 0x5e6776];
export const BLUE = [0x060d26, 0x0b1a45, 0x122a68, 0x1b3f90, 0x2b5bb8];
export const HIDE = [0x1c110a, 0x33200f, 0x4e3319, 0x6d4a28];
export const STONE = [0x30343c, 0x474d58, 0x626a77, 0x808995, 0xa0a8b3, 0xc3c9d1];
export const LIGHT = [0x0836a8, 0x1268f0, 0x2f96ff, 0x74c4ff, 0xe4f6ff].map((c) => c | GLOW);

export const white = (q, more = 0) => steel(WHITE, q, more + 0.2);
export const gold = (q, more = 0) => steel(GOLD, q, more + 0.12);
export const edge = (q, w) => edged(q, white, gold, w);
/** Light in a cut, `k` 0 at its middle and 1 at its lip. */
export const light = (k) => LIGHT[max(0, min(4, floor((1 - k) * 5)))];
/** A cross of light let into a plate at (u, v) from its middle, in a frame of gold; undefined off it. */
const sign = (q, u, v, r) => {
  const c = cross(u, v, r);
  if (c < 0) return q.d > -0.25 ? 0 : light(clamp01(1 + (c / r) * 4.4));
  return c < 0.62 ? gold(q, 0.06) : undefined;
};
/** Gold drawn on the white in a thin line. */
export const drawn = (q, at, w = 0.22) => (abs(at) < w ? gold(q, -0.08) : undefined);
const horned = (q) => (q.d > 0 ? 0 : gold(q, (floor(q.shape.along(q.x, q.y, q.z) * 11) % 2 ? -0.12 : 0.02) + 0.3 * q.shape.along(q.x, q.y, q.z) ** 2));

const BREAST = loft('white', 'y', [[2.4, 0, 0, 6, 4.8, 4.4], [5.2, 0, 0, 7.1, 5.9, 4.9], [8.6, 0, 0, 8.1, 6.7, 5.4], [11.4, 0, -0.1, 7.9, 6, 5.4], [13.6, 0, -0.3, 6.2, 4.4, 4.6], [15.2, 0, -0.4, 4.2, 3.2, 3.6]]);

const chest = () => ({
  K, box: [-9.4, 9.4, -3.4, 19, -9.6, 8.6], blend: 1.2, core: MAIL[0], skin: 1.5,
  shapes: [
    ...trunk('mail', 1.08, 1.06),
    lapped(loft('lame', 'y', [[-3, 0, 0, 5.7, 4.2, 3.9], [0, 0, 0, 5.4, 4.3, 3.8], [3, 0, 0, 5.9, 4.8, 4.1], [5.6, 0, 0, 6.8, 5.4, 4.5]]), 2.3, 0.45, { from: -3, dip: 0.3 }),
    solid('white', keeled(BREAST, 0.35, 2.4), 0.62, (x, y, z) => max((z > 0 ? 2.6 + abs(x) * 0.4 : 4.2 + abs(x) * 0.1) - y, (abs(x) - 7.5) * 0.9, y - 14.2 + abs(x) * 0.08)),
    // A smooth collar, high behind and dipping before his chin.
    plate('collar', loft('white', 'y', [[12.4, 0, -0.4, 5.7, 4.8, 4.9], [15, 0, -0.5, 5.4, 5, 5.3], [18, 0, -0.8, 6.1, 5.5, 6.2]]), 0, 0.45, (x, y, z) => max(12.6 - y, y - 14.9 - 2.6 * ramp01(0.5, 2, abs(atan2(x, z))))),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'mail') return d < -0.7 ? MAIL[0] : mail(MAIL, q);
    if (q.tag === 'collar') return edge(q, 0.55);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return d < -0.9 ? MAIL[0] : l < 0.2 ? gold(q, -0.04) : white(q, l > 0.82 ? -0.3 : -0.04);
    }
    if (d < -0.9) return MAIL[0];
    if (z > 1) {
      const s = sign(q, x, y - 9, 3.3);
      if (s !== undefined) return s;
      // Wings of gold drawn out from the cross, and a line that follows the plate's lower edge.
      const u = abs(x);
      const w = u > 3.7 && u < 7.4 ? [0, 1, 2].map((i) => drawn(q, y - 8.2 - i * 1.25 - (u - 3.7) * (0.34 + 0.16 * i), 0.24)).find((c) => c !== undefined) : drawn(q, y - 4.6 - u * 0.42, 0.24);
      if (w !== undefined) return w;
    }
    return edge(q, 0.6);
  },
});

/** The cap of his left shoulder, with the guard that stands up beside his neck. */
const pauldron = () => {
  const dome = ell('white', [1.6, 0.4, 0], [6, 5.4, 6]);
  const low = (y, r) => ell('white', [2.1, y, 0], [r, 5, r]);
  return ({
    K, box: [-5.4, 9.6, -8.2, 10.4, -7.6, 7.6], blend: 0.4, core: MAIL[0], skin: 1.3,
    shapes: [
      solid('white', dome, 0.6, (x, y, z) => max(-0.9 - y + abs(z) * 0.24, (-3.6 - x) * 0.9)),
      solid('white', low(-2, 5.5), 0.5, (x, y, z) => max(-3.6 - y + abs(z) * 0.28, y + 0.2, (-0.8 - x) * 0.9)),
      solid('white', low(-4.2, 4.9), 0.5, (x, y, z) => max(-6.4 - y + abs(z) * 0.32, y + 2.9, (-0.2 - x) * 0.9)),
      plate('guard', loft('guard', 'z', [[-5, -1.4, 3, 3.4, 5.2, 3], [0, -1.4, 3.6, 3.6, 5.8, 3], [5, -1.4, 3, 3.4, 5.2, 3]]), 0, 0.5, (x, y, z) => max(3.4 - y, abs(z) - 4.6, x + 1.4, y - 9.4 + z * z * 0.12)),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'guard') return edge(q, 0.7);
      if (q.shape.deep(x, y, z) < 1.2 && y > -1) {
        // The cross sits on the outside of the dome, tipped up to be seen.
        const out = hypot(x - 1.6, y - 0.4);
        const up = (atan2(y - 0.4, x - 1.6) - 0.62) * out;
        if (x > 1.6) {
          const s = sign(q, z, up, 2.5);
          if (s !== undefined) return s;
          const r = drawn(q, hypot(z, up) - 4, 0.24);
          if (r !== undefined) return r;
        }
      }
      return edge(q, 0.62);
    },
  });
};

const upper = (side) => () => ({
  K, box: [-4.6, 4.6, -10.4, 3.4, -4.4, 4.4], blend: 1.2, core: MAIL[0],
  shapes: [
    ...upperArm('mail', side, 1.12),
    solid('white', loft('white', 'y', [[-8.4, 0, 0, 2.6, 2.7, 2.7], [-5, side * 0.2, 0, 3.1, 3.2, 3.2], [-1, side * 0.3, 0, 3.3, 3.4, 3.4]]), 0.42, (x, y, z) => max(-7.4 - y + abs(z) * 0.2, y + 1.4)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(MAIL, q) : edge(q, 0.5)),
});

const lower = (side) => () => ({
  K, box: [-5.6, 5.6, -9.8, 4.2, -5.4, 5], blend: 0.9, core: MAIL[0],
  shapes: [
    ...foreArm('mail', 1.12),
    solid('white', keeled(loft('white', 'y', [[-8.4, 0, 0, 2.2, 2.3, 2.3], [-5.4, 0, 0, 2.9, 2.9, 3], [-2.4, 0, 0, 3.5, 3.4, 3.6], [0.6, 0, 0, 3.7, 3.5, 3.8]]), 0.25, 1.4, true), 0.42, (x, y, z) => max(-8 - y, y + 0.9 - max(0, -z) * 0.4)),
    // A round plate over the elbow, with a wing outside it.
    solid('white', ell('white', [0, 0.5, -0.9], [3.5, 3, 3]), 0.5, (x, y, z) => z - 0.2),
    ell('gold', [side * 3.5, 0.5, -0.5], [0.85, 2.3, 2.3], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return mail(MAIL, q);
    if (q.tag === 'gold') { const r = hypot(q.y - 0.5, q.z + 0.5); return r < 0.85 ? LIGHT[r < 0.5 ? 3 : 1] : gold(q, r > 1.5 && r < 1.9 ? -0.2 : 0.04); }
    const up = q.y + 4.6;
    if (q.shape.deep(q.x, q.y, q.z) < 0.8 && q.x * side > 0.8 && q.y < -1.6) {
      const s = drawn(q, abs(up) + abs(q.z) * 1.5 - 2.4, 0.3);
      if (s !== undefined) return s;
    }
    return edge(q, 0.55);
  },
});

const hand = (side) => () => ({
  K: FINE, box: [-4.6, 4.6, -2.8, 4, -3.4, 3.4], blend: 0.5, core: MAIL[0], shapes: gauntlet(side, 1.3),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cuff') return q.y > 2.9 || q.y < 1.3 ? gold(q) : white(q);
    return q.tag === 'finger' ? white(q, floor((q.y + q.x * 0.6) * 1.4 + 40) % 2 ? 0.02 : -0.26) : white(q, -0.04);
  },
});

const hips = () => ({
  K, box: [-8.2, 8.2, -5.8, 3.8, -7, 7.2], blend: 1.1, core: MAIL[0], skin: 1.2,
  shapes: [
    loft('mail', 'y', [[-5.6, 0, 0, 5.6, 3.4, 3.8], [-2, 0, 0, 6, 3.8, 4], [1, 0, 0, 5.6, 3.9, 3.8], [3.6, 0, 0, 5.2, 3.8, 3.5]]),
    lapped(loft('lame', 'y', [[-3.8, 0, 0, 7.4, 5.1, 5.4], [-1, 0, 0, 6.6, 4.7, 4.7], [1.2, 0, 0, 6, 4.4, 4.2]], { hard: true }), 1.7, 0.45, { from: -3.8, dip: 0.12 }),
    loft('belt', 'y', [[0.1, 0, 0, 6.5, 4.9, 4.7], [2.3, 0, 0, 6.4, 4.9, 4.6]], { hard: true }),
    ell('buckle', [0, 1.1, 4.9], [2.1, 2.1, 1], { hard: true }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'buckle') return z > 5 && abs(x) + abs(y - 1.1) < 1.15 ? (d > -0.2 ? 0 : light(clamp01((abs(x) + abs(y - 1.1)) / 1.15))) : gold(q, hypot(x, y - 1.1) > 1.65 ? -0.18 : 0.08);
    if (q.tag === 'belt') return y > 1.9 || y < 0.5 ? gold(q, -0.06) : abs(((atan2(x, z) * 5.4 + 60) % 2.6) - 1.3) < 0.62 ? gold(q, 0.12) : hide(HIDE, q);
    if (q.tag === 'lame') {
      const l = q.shape.lame(x, y, z);
      return l < 0.24 ? gold(q, -0.06) : white(q, l > 0.8 ? -0.3 : 0);
    }
    return mail(MAIL, q);
  },
});

/** One of the two pointed plates that hang over his thighs, for the left (+x). */
const tasset = () => {
  const on = loft('white', 'y', [[-11, 0, -0.6, 3.2, 3.9, 4], [-5, 0, -0.4, 3.9, 4.4, 4.4], [0, 0, 0, 4.1, 4.3, 4.4], [1.6, 0, 0, 3.9, 4, 4.2]]);
  return ({
    K, box: [-5, 6, -12, 2, -5.6, 5.6], blend: 0.3, core: MAIL[0], skin: 1.3,
    shapes: [
      plate('white', keeled(on, 0.35, 1.8), 0.35, 0.5, (x, y, z) => {
        const u = abs(atan2(x - 0.4, z + 0.4) - 0.72) * 4.2;
        return max((-10.6 + u * u * 0.34 - y) * 0.7, y - 1.3, (-2.6 - x) * 0.9, -2.8 - z);
      }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const u = (atan2(q.x - 0.4, q.z + 0.4) - 0.72) * 4.2;
      const s = hypot(q.x, q.z) > 4 ? sign(q, u, q.y + 4.4, 1.9) : undefined;
      return s ?? edge(q, 0.62);
    },
  });
};

export const torn = (x, s) => 0.9 * vnoise(x * 0.7 + s, 3, 0, 8);
/** Blue cloth with a border of gold and a white cross on it: `u` across, `v` up from the hem, `wide` its half width. */
const banner = (q, u, v, wide, at, r, fold) => {
  if (wide - abs(u) < 0.62 || (v > 0.5 && v < 1.15)) return gold(q, -0.12);
  const c = cross(u, v - at, r);
  if (c < 0) return toneAt([0x8a95a6, 0xb5bdc9, 0xdde1e7, 0xf6f7f9], lit(q, fold * 0.2 + 0.12));
  if (c < 0.45) return gold(q, -0.1);
  return cloth(BLUE, q, fold * 0.16 + 0.06);
};
/** The tabard between the plates: long before and behind. */
const skirts = () => {
  const front = { tag: 'front', hard: true, d: (x, y, z) => max(abs(z - 4.7 + y * 0.05 - 0.28 * cos(x * 1.25)) - 0.36, abs(x) - 3 + y * 0.045, y - 1, -18.4 + abs(x) * 0.55 + torn(x, 2) - y) };
  const back = { tag: 'back', hard: true, d: (x, y, z) => max(abs(z + 4.6 - y * 0.05 - 0.3 * cos(x * 1.25)) - 0.36, abs(x) - 4.2 + y * 0.03, y - 1, -17 + torn(x, 5) - y) };
  return ({
    K, box: [-6, 6, -18.8, 1, -7, 7], blend: 0.2, core: BLUE[1], shapes: [front, back],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      return q.tag === 'front' ? banner(q, x, y + 18.4 - abs(x) * 0.55 - torn(x, 2), 3 - y * 0.045, 8.2, 2.5, cos(x * 1.25)) : banner(q, x, y + 17 - torn(x, 5), 4.2 - y * 0.03, 99, 1, cos(x * 1.25));
    },
  });
};

/** The cape, from its joint between the shoulders: it wraps round them and falls in folds to his heels. */
export const CAPE_AT = [0, 13.6, -6.9];
const cape = () => {
  const LOW = -34;
  const half = (y) => 7.6 + 5.2 * ramp01(2, LOW, y);
  const fold = (x, y) => cos(x * 1.02 + 0.6 * vnoise(y * 0.08, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y));
  /** How far back it hangs at (x, y): round his shoulders at the top, and out from his heels below. */
  const back = (x, y) => -0.9 - 2.6 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5.2 - 1.6 * ramp01(0, LOW, y)) + 0.75 * fold(x, y);
  const hem = (x) => LOW + torn(x, 3) * 1.2 + (x / 13) ** 2 * 1.6;
  return ({
    K: 2, box: [-13.4, 13.4, -34.6, 2.4, -6, 6], blend: 0.2, core: BLUE[1],
    shapes: [
      { tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.54, (abs(x) - half(y)) * 0.8, y - 1.6 + (x / 7) ** 2 * 1.2, hem(x) - y) },
      pair(ell('clasp', [6.3, 0, 3.4], [1.5, 1.5, 1.1], { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'clasp') return hypot(abs(x) - 6.3, y) < 0.6 ? LIGHT[2] : gold(q, 0.08);
      // The lining is pale.
      if (z > back(x, y)) return half(y) - abs(x) < 0.7 || y - hem(x) < 0.9 ? gold(q, -0.2) : toneAt([0x39465c, 0x55647c, 0x76869f, 0x9caabe], lit(q, fold(x, y) * -0.16));
      return banner(q, x, y - hem(x), half(y), 17.5, 5.6, -fold(x, y));
    },
  });
};

const cuisse = (side) => () => ({
  K, box: [-4.6, 4.6, -13.4, 3, -4.6, 5], blend: 1, core: MAIL[0],
  shapes: [
    ...thigh('mail', side, 1.08),
    solid('white', keeled(loft('white', 'y', [[-11.4, 0, 0.1, 2.8, 3.1, 2.7], [-8, side * 0.05, 0.1, 3.1, 3.4, 3.1], [-4, side * 0.15, 0.1, 3.6, 3.8, 3.5], [0, side * 0.1, 0, 3.8, 4, 3.9]]), 0.4, 1.6), 0.42, (x, y, z) => max(-10.9 - y - abs(x) * 0.2, y + 0.4, (-1.7 - z) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mail(MAIL, q) : (q.z > 1 ? drawn(q, q.y + 8.4 + abs(q.x) * 0.7, 0.24) : undefined) ?? edge(q, 0.55)),
});

const greave = (side) => () => ({
  K, box: [-4.6, 4.6, -11.4, 5, -5.2, 5.8], blend: 0.8, core: MAIL[0], skin: 1.3,
  shapes: [
    ...shin('mail', 1.12),
    solid('white', keeled(loft('white', 'y', [[-10.6, 0, 0, 2.7, 2.9, 2.8], [-9, 0, 0, 2.4, 2.6, 2.6], [-7, 0, 0, 2.6, 2.7, 3], [-4, 0, -0.1, 3.2, 3.2, 3.7], [-1, 0, 0, 3.3, 3.5, 3.2], [1, 0, 0, 3.4, 3.7, 3.1]]), 0.5, 1.6), 0.45, (x, y, z) => max(-10.6 - y, y - (z > 0 ? 0.3 - abs(x) * 0.7 : -1.6))),
    solid('white', ell('white', [0, 0.7, 0.9], [3.4, 3.1, 3.1]), 0.5, (x, y, z) => -0.2 - z),
    // The diamond on his knee.
    { tag: 'gem', hard: true, d: (x, y, z) => max((abs(x) + abs(y - 0.9) * 0.8 - 2.1) * 0.75, abs(z - 4) - 0.85) },
    ell('gold', [side * 3.1, 0.7, 0.2], [0.75, 2.3, 2.1], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return mail(MAIL, q);
    if (q.tag === 'gold') return gold(q);
    if (q.tag === 'gem') { const r = abs(q.x) + abs(q.y - 0.9) * 0.8; return r < 1.15 ? (q.d > -0.3 ? 0 : light(r / 1.3)) : gold(q, 0.1); }
    const s = q.z > 1 && q.y < -2 ? drawn(q, abs(q.x) * 1.25 + abs(q.y + 5.6) * 0.62 - 1.9, 0.27) : undefined;
    return s ?? edge(q, 0.55);
  },
});

const sabaton = (side) => () => ({
  K, box: [-3.8, 3.8, -2.8, 3.2, -4.2, 7.4], blend: 0.7, core: MAIL[0], skin: 2.6,
  shapes: [
    lapped(loft('white', 'z', [[-2.9, 0, -0.8, 1.7, 2.1, 1.9], [-1.4, 0, -0.5, 2.4, 2.7, 2.2], [1, side * 0.1, -0.7, 2.6, 2.4, 2], [3.8, side * 0.2, -1, 2.8, 1.9, 1.7], [5.6, side * 0.2, -1.4, 2.3, 1.2, 1.3], [6.4, side * 0.2, -1.8, 1.4, 0.6, 0.9]], { hard: true }), 1.9, 0.32, { axis: 'z', from: 6.4, dip: 0.2 }),
    loft('white', 'y', [[-1.6, 0, 0, 2.4, 2.5, 2.6], [1.4, 0, 0, 2.3, 2.4, 2.5], [2.6, 0, 0, 2.7, 2.8, 2.8]], { hard: true }),
    slab('sole', [side * 0.12, -2.5, 1.4], [2.5, 0.3, 4.4], 0.25),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sole') return MAIL[1];
    if (!q.shape.lame) return q.y > 1.9 ? gold(q, -0.04) : white(q);
    if (q.z > 4.4) return gold(q, 0.1 + q.crease * 0.3);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.78 ? gold(q, -0.1) : white(q, l < 0.16 ? -0.28 : 0);
  },
});

/** How far a point of his face is from the slit he looks through. */
const slit = (x, y) => max(abs(y - 4 - (abs(x) - 1.9) * 0.18) / 0.72, (abs(abs(x) - 2.15) - 1.3) * 3 + 1);
const helm = () => {
  const skull = loft('white', 'y', [[-1.4, 0, 0.2, 3.4, 4, 3.8], [1.5, 0, 0.1, 4, 4.7, 4.2], [4, 0, 0, 4.2, 4.9, 4.5], [6.6, 0, -0.1, 4, 4.5, 4.5], [8.8, 0, -0.2, 2.9, 3.3, 3.4], [10, 0, -0.3, 1.2, 1.4, 1.6]]);
  return ({
    K: FINE, box: [-10.6, 10.6, -3.4, 19.4, -8.2, 8], blend: 0.7, core: MAIL[0], skin: 2.4,
    shapes: [
      less(keeled(skull, 0.4, 1.5), ell('hollow', [0, -2.8, 0], [2.9, 2.4, 3.2])),
      // The cross of gold over his face: down from the brow and along the slit.
      { tag: 'bars', hard: true, d: (x, y, z) => max(abs(skull.d(x, y, z) - 0.4) - 0.5, min(abs(x) - 0.52 - max(0, 1.2 - y) * 0.1, max(abs(y - 4 - (abs(x) - 1.9) * 0.18) - 1.28, 0.95 - abs(y - 4 - (abs(x) - 1.9) * 0.18))), -z + 0.6, y - 6.8, -1.2 - y) },
      loft('band', 'y', [[6.3, 0, -0.1, 4.6, 5.1, 5], [8, 0, -0.15, 4.4, 4.8, 4.8]], { hard: true }),
      // The points of a crown on the band, and the comb over his head.
      ...[[0, 3.1], [0.72, 2.2], [1.35, 1.8]].flatMap(([a, len]) => (a ? [a, -a] : [a]).map((t) => horn('point', [sin(t) * 4.2, 7.7, cos(t) * 4.6 - 0.1], [sin(t) * 0.3, 1, cos(t) * 0.25], len, 0.85))),
      { tag: 'comb', hard: true, d: (x, y, z) => { const a = atan2(y - 5, z + 0.3); const r = hypot(y - 5, z + 0.3); return max(abs(x) - 0.62 + max(0, r - 6) * 0.08, r - 7.6 - 0.55 * abs(sin(a * 7)), 3.6 - r, 6.8 - y - max(0, -z) * 1.1); } },
      // Two great horns out from the temples and up.
      pair(path('horn', [[3.6, 5.8, 0.2], [6.4, 6.4, 0.3], [8.8, 9, 0.2], [9, 13, -0.2], [7.2, 18, -0.4]], 1.5, 0.22, { hard: true })),
      pair(ell('boss', [4.5, 5.8, 0.2], [0.9, 1.7, 1.7], { hard: true })),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'horn') return horned(q);
      if (q.tag === 'point') return gold(q, 0.1 + 0.2 * q.shape.along(x, y, z));
      if (q.tag === 'boss' || q.tag === 'bars') return gold(q, 0.04);
      if (q.tag === 'comb') return gold(q, abs(sin(atan2(y - 5, z + 0.3) * 7)) < 0.3 ? -0.24 : 0.06);
      if (z > 1 && q.tag !== 'band') {
        const s = slit(x, y);
        if (s < 1) return d > -0.95 ? 0 : s < 0.8 && abs(abs(x) - 2) < 0.95 ? light(clamp01(hypot((abs(x) - 1.95) / 1.2, s) * 0.75)) : 0x04060c;
        // The holes he breathes through.
        if (y < 2.4 && y > -0.6 && z > 2) {
          const u = abs(x);
          if ([1.25, 2.1, 2.95].some((at) => abs(u - at) < 0.24) && y < 2.5 - u * 0.2 && y > -0.2 + (u - 1) * 0.3) return d > -0.5 ? 0 : 0x06080e;
        }
      }
      if (d < -0.95) return MAIL[0];
      if (q.tag === 'band') {
        const r = abs(x) + abs(y - 7.15);
        if (z > 3 && r < 1.05) return d > -0.2 ? 0 : light(r / 1.1);
        return gold(q, y > 7.7 || y < 6.6 ? -0.14 : 0.06);
      }
      return white(q, y < -0.9 ? -0.1 : 0);
    },
  });
};

/* ------------------------------------------------------------ the hammer ------------------------------------------------------------ */

/** The runes on its sides, as strokes [z0, y0, z1, y1] from the middle of each block. */
const RUNE = [[-1.1, -1.7, -1.1, 1.7], [-1.1, 1.7, 0.2, 0.7], [0.2, 0.7, 0.2, -0.7], [0.2, -0.7, 1.2, -1.7], [1.2, -1.7, 1.2, 0.9], [-1.1, -0.2, 0.2, -0.7]];
const rune = (z, y) => {
  let best = 9;
  for (const [a, b, c, e] of RUNE) {
    const [vx, vy] = [c - a, e - b];
    const k = clamp01(((z - a) * vx + (y - b) * vy) / (vx * vx + vy * vy));
    best = min(best, hypot(z - a - vx * k, y - b - vy * k));
  }
  return best;
};
/** How high the middle of its head is above the fist that holds it. */
const HEAD = 19.4;
/** The hammer, held by the middle of its haft at the origin, its head up along y and a face of it to the front (+z). */
const hammer = () => ({
  K: 2.3, box: [-5.2, 5.2, -15.4, 27.6, -9.4, 9.4], blend: 0.4, core: STONE[0], skin: 1.1,
  shapes: [
    slab('stone', [0, HEAD, 0], [3.9, 4, 7.9], 0.7),
    ...[-1, 1].flatMap((s) => [slab('band', [0, HEAD, s * 2.9], [4.35, 4.45, 0.75], 0.4), slab('band', [0, HEAD, s * 7.6], [4.4, 4.5, 0.9], 0.6), slab('face', [0, HEAD, s * 8.5], [3.5, 3.6, 0.55], 0.4)]),
    path('grip', [[0, -11.6, 0], [0, 15.6, 0]], 0.78, 0.82, { hard: true }),
    loft('collar', 'y', [[12.6, 0, 0, 1, 1, 1], [13.4, 0, 0, 1.55, 1.55, 1.55], [15.6, 0, 0, 2.3, 2.6, 2.6]], { hard: true }),
    ...[-5.4, 5.4].map((y) => ell('collar', [0, y, 0], [1.15, 0.6, 1.15], { hard: true })),
    ell('collar', [0, -12.4, 0], [1.6, 1.5, 1.6], { hard: true }), horn('collar', [0, -13.4, 0], [0, -1, 0], 1.7, 0.8),
    slab('collar', [0, HEAD + 4.6, 0], [2.2, 0.55, 2.2], 0.3), horn('collar', [0, HEAD + 5, 0], [0, 1, 0], 3.2, 1.3),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'collar') return y < -11.4 && hypot(y + 12.4, z) < 0.7 && abs(x) > 1.1 ? LIGHT[2] : gold(q);
    if (q.tag === 'band') return gold(q, abs(((y + 40) % 2) - 1) < 0.24 && abs(x) > 4 ? -0.2 : 0.02);
    if (q.tag === 'grip') return y > 6 || y < -6 ? steel(STONE, q, -0.16) : hide(HIDE, q, floor(y * 1.3 + z * 0.6 + 60) % 2 ? 0.16 : -0.12);
    if (q.tag === 'face') return steel(STONE, q, hypot(x, y - HEAD) < 1.6 ? -0.08 : 0.16);
    const v = y - HEAD;
    if (abs(x) > 3.2) {
      const s = abs(z) < 2.2 ? cross(z, v, 2) : rune(abs(z) - 5.2, v * Math.sign(z || 1));
      const deep = abs(z) < 2.2 ? s : s - 0.32;
      if (deep < 0) return d > -0.3 ? 0 : light(clamp01(1 + deep * 2.2));
      if (deep < 0.35) return STONE[1];
    }
    return steel(STONE, q, 0.06 + (vnoise(x * 0.9, y * 0.9, z * 0.9, 21) - 0.5) * 0.3);
  },
});

/** Where the pieces that are his own hang. */
export const HOLY_AT = { pauldron: [8.6, 12.2, -0.1], tasset: [4.6, -0.4, 0.5], cape: CAPE_AT };
/** Every piece of him, as it is before it is carved. Others of the holy order wear some of them (src/entities/dawnForm.js). */
export const HOLY_PIECES = {
  chest, hips, skirts, head: helm, pauldron, tasset, arm: upper, fore: lower, hand, thigh: cuisse, shin: greave, foot: sabaton, cape, hammer,
};

let form = null;
export function holyKnightForm() {
  return (form ||= joinKnight(HOLY_PIECES, ['chest', 'hips', 'skirts', 'head', 'cape', 'hammer']));
}
void PI;
