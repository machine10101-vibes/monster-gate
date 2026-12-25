import { Float32BufferAttribute } from 'three';
import { carveEven, carveForm, ell, horn, joinForms, loft, path, shine, toneAt, vnoise, clamp01 } from './giantForm.js';
import { hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';

/**
 * The two slimes, carved: a see-through skin with something at the heart of it and whatever it last swallowed drifting
 * round that; eyes and a mouth that ride on the skin. The green one is a round drop off the meadow with a sprout growing
 * out of it. The one the Gate let through is ragged and dark, with crystals through its back and stars inside it. One
 * unit is 0.05 m; +z is the way they face; every piece stands on the ground or hangs from its own joint.
 *
 * The skin is one piece that bends: `WARPS` are the ways it can go out of shape (as morph targets, so its shadow goes
 * with it), and `warped` tells the eyes and the rest where the skin under them has gone (src/entities/jelly.js).
 */
const { sin, cos, abs, atan2, sqrt, PI, max, floor } = Math;
const K = 2;
export const U = 0.05;

const GREEN = [0x02331a, 0x064a20, 0x0c6628, 0x178434, 0x34a83e, 0x66cc54, 0xa8ee84];
const VIOLET = [0x0a0220, 0x150638, 0x240b56, 0x3a1578, 0x5828a2, 0x8248c8, 0xb886ee];
const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.36, top: 0.3, front: 0.05, fold: 0.2, mottle: 0.12, size: 4, seed: 3, ...o }) + more);
const near = (q, [x, y, z], r) => ((q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2) / (r * r);

/** How tall each stands, in units. */
export const JELLY = {
  green: { high: 13.6, eye: [3.7, 8.4], mouth: 4.7, brow: 0.16 },
  purple: { high: 14.4, eye: [3.7, 8.3], mouth: 4.4, brow: 0.3 },
};
const SKIN = {
  green: [loft('skin', 'y', [[0, 0, 0, 10.9, 10.9, 10.9], [0.8, 0, 0, 10.8, 10.8, 10.8], [2.4, 0, 0, 10, 10, 10], [5.5, 0, 0, 9.5, 9.6, 9.5], [8.6, 0, 0, 8.5, 8.6, 8.6], [11.4, 0, 0, 6, 6, 6.2], [13, 0, 0, 3.2, 3.2, 3.3], [13.7, 0, 0, 1.2, 1.2, 1.2]])],
  purple: [loft('skin', 'y', [[0, 0, 0, 11, 10.8, 11.4], [0.8, 0, 0, 10.8, 10.6, 11.2], [2.6, 0, 0, 9.8, 9.6, 10.4], [6, 0, -0.2, 9.4, 9.2, 9.8], [9, 0, -0.6, 8, 7.8, 8.6], [11.6, 0, -1.4, 5.4, 5, 6], [13.4, 0, -2.4, 2.8, 2.4, 3.2], [14.4, 0, -3, 1, 0.9, 1.2]])],
};
/** Where the skin is at height `y`, `x` to the side, on its face. */
export function faceAt(kind, x, y) {
  let z = 14;
  while (z > 0 && SKIN[kind][0].d(x, y, z) > 0) z -= 0.05;
  return z;
}

const POOL = (n, r, seed) => Array.from({ length: n }, (_, i) => {
  const a = ((i + hash3(i, 1, 1, seed) * 0.6) / n) * 2 * PI;
  const far = r + hash3(i, 2, 1, seed) * 1.2;
  return ell('pool', [sin(a) * far, 0.2, cos(a) * far], [2.6 + hash3(i, 3, 1, seed) * 1.2, 1.7 + hash3(i, 4, 1, seed) * 0.9, 2.6]);
});

const greenSkin = () => carveForm({
  K, box: [-14.5, 14.5, 0, 14.6, -14.5, 14.5], blend: 2.4, core: GREEN[2],
  shapes: [...SKIN.green, ...POOL(9, 9.6, 5), ell('skin', [-6.4, 8.6, 2.4], [2.4, 2, 2.4]), ell('skin', [5.8, 9.8, -2.4], [2.6, 1.8, 2.8])],
  paint(q) {
    if (q.d > 0) return 0;
    // The long gleam across its brow and the spark beside it, and bubbles come up against the skin.
    const g = (q.x + 3.4 + (q.y - 11) * 0.7) ** 2 * 0.9 + ((q.y - 11) * 0.5) ** 2;
    if (q.z > 0.6 && q.y > 9.4 && q.x < -0.6 && g < 0.9) return 0xffffff;
    if (near(q, [-7.2, 9, 5.3], 0.95) < 1) return 0xffffff;
    for (const [x, y, z, r] of [[8.3, 7.4, 4.4, 1.5], [9.3, 4.6, 1, 1.1], [-9, 5, -3, 1.6], [2.4, 11.6, -4.6, 1.3], [-3, 5, -9.3, 1.7], [6.4, 4, -7.4, 1.2]]) {
      const n = near(q, [x, y, z], r);
      if (n < 0.24) return GREEN[6];
      if (n < 1) return n > 0.62 ? GREEN[1] : GREEN[4];
    }
    const up = clamp01(q.y / 12);
    return toneAt(GREEN, lit(q, up * 0.34 - 0.06 + (q.tag === 'pool' ? 0.02 : 0) - (q.y < 1 ? 0.14 : 0)));
  },
});

const violetSkin = () => carveForm({
  K, box: [-15, 15, 0, 15.4, -15.5, 14.5], blend: 2, core: VIOLET[1],
  shapes: [
    ...SKIN.purple, ...POOL(7, 9.4, 15),
    // Its hem licks up like slow fire.
    ...Array.from({ length: 7 }, (_, i) => {
      // None of them across its face.
      const a = 0.95 + (i / 6) * (2 * PI - 2.4);
      return path('lick', [[sin(a) * 9.2, 0.8, cos(a) * 9.4], [sin(a + 0.2) * 10.8, 3, cos(a + 0.2) * 10.8], [sin(a + 0.42) * 10.7, 5.6 + (i % 3), cos(a + 0.42) * 10.6]], 1.7, 0.4);
    }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const g = (q.x + 3.4 + (q.y - 10.4) * 0.8) ** 2 * 1.1 + ((q.y - 10.4) * 0.55) ** 2;
    if (q.z > 0.6 && q.y > 9 && q.x < -0.8 && g < 0.8) return 0xf6e8ff;
    // The dark in it turns: bands wound round and up.
    const a = atan2(q.x, q.z);
    const band = sin(a * 2 + q.y * 0.55 + vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 8) * 3);
    const star = hash3(floor(q.x * 2), floor(q.y * 2), floor(q.z * 2), 91);
    if (star > 0.989) return [0xfff0a0, 0xe0c8ff, 0x9af0ff][floor((star - 0.989) * 272)] | GLOW;
    return toneAt(VIOLET, lit(q, clamp01(q.y / 13) * 0.22 + band * 0.13 + (q.tag === 'lick' ? 0.2 : 0) - (q.y < 1 ? 0.12 : 0)));
  },
});

/** What is at the heart of the green one: a kernel, and the leavings of its last meals. */
const HEART = [0x0a3a2a, 0x0f5236, 0x177444, 0x2c9a50];
const BONE = [0x7c7a62, 0xaeac8c, 0xd8d6b4, 0xf4f2d8];
const COIN = [0x7a5210, 0xb88420, 0xf0c040, 0xfff0a0];
const meal = () => carveForm({
  K: 2.4, box: [-6.5, 6.5, -4.5, 5.5, -6, 6], blend: 1, core: HEART[1],
  shapes: [
    ell('heart', [-0.6, 0.4, -1.6], [2.9, 2.7, 2.7]), ell('heart', [1.2, -1.2, -2.6], [1.7, 1.6, 1.7]),
    path('bone', [[2.4, -2.2, 3.4], [5, 0.6, 1.8]], 0.5, 0.5, { hard: true }), ell('bone', [2.1, -2.7, 3.4], 0.8, { hard: true }), ell('bone', [2.7, -2.1, 3.9], 0.7, { hard: true }), ell('bone', [5.4, 0.7, 1.4], 0.8, { hard: true }), ell('bone', [4.9, 1.3, 1.9], 0.7, { hard: true }),
    ell('coin', [-4.4, 2.2, 2.6], [1.3, 1.3, 0.42], { rot: [0.5, 0.6, 0], hard: true }),
    ell('coin', [-3, -3, 1.8], [1.2, 0.4, 1.2], { rot: [0.3, 0, 0.3], hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : toneAt(q.tag === 'heart' ? HEART : q.tag === 'coin' ? COIN : BONE, lit(q, 0.24))),
});
/** And of the other: a little galaxy, turning. */
const galaxy = () => carveForm({
  K: 2.6, box: [-6.4, 6.4, -2.2, 2.2, -6.4, 6.4], shell: 0, blend: 0.8, core: 0xffffff | GLOW,
  shapes: [ell('sun', [0, 0, 0], [1.7, 1.3, 1.7]), ell('arm', [0, 0, 0], [6.2, 0.62, 6.2], { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    const r = sqrt(q.x * q.x + q.z * q.z);
    if (q.tag === 'sun') return (r < 1 ? 0xffffff : 0xffe0ff) | GLOW;
    const s = sin(atan2(q.x, q.z) * 2 + r * 0.95);
    const n = hash3(floor(q.x * 2.6), 1, floor(q.z * 2.6), 14);
    if (s < 0.1 + r * 0.07 && n < 0.95) return 0;
    return (n > 0.9 ? 0x9af0ff : s > 0.7 ? 0xf09cff : 0xa048ff) | GLOW;
  },
});

/* Faces. */
const greenEye = () => carveForm({
  K: 3, box: [-2.4, 2.4, -2.9, 2.9, -1.4, 1.5], blend: 0.4, core: 0xeaf4dc,
  shapes: [ell('eye', [0, 0, 0], [2, 2.5, 1.05])],
  paint: (q) => (q.d > 0 ? 0 : (q.x / 2) ** 2 + (q.y / 2.5) ** 2 > 0.8 ? 0x0e3c22 : q.y > 1.2 ? 0xdceccc : 0xfcfff4),
});
const greenPupil = () => carveForm({
  K: 3, box: [-1.6, 1.6, -2, 2, -0.5, 0.7], blend: 0.4, core: 0x0c1a14,
  shapes: [ell('eye', [0, 0, 0], [1.25, 1.65, 0.46])],
  paint: (q) => (q.d > 0 ? 0 : (q.x + 0.45) ** 2 + (q.y - 0.75) ** 2 < 0.3 ? 0xffffff : (q.x - 0.5) ** 2 + (q.y + 0.8) ** 2 < 0.1 ? 0x9ff0a0 : 0x0c1a14),
});
/** The dark of a mouth, its pivot at the upper lip: it opens downward. */
const greenMaw = () => carveEven({
  K: 3, box: [-3.6, 3.6, -4, 0.8, -1.6, 1], blend: 0.4, core: 0x0e2a1a,
  shapes: [ell('maw', [0, -1.4, -0.4], [3, 1.9, 1])],
  paint(q) {
    if (q.d > 0 || q.y > 0.2) return 0;
    const r = (q.x / 3) ** 2 + ((q.y + 1.4) / 1.9) ** 2;
    if (r > 0.82) return 0x125a30;
    if ((q.x / 1.9) ** 2 + ((q.y + 2.6) / 0.95) ** 2 < 1) return q.y > -2 ? 0xf59aa6 : 0xd86a7c;
    return 0x0e2218;
  },
});
const greenFang = () => carveEven({
  K: 3, box: [-2.4, 2.4, -1.6, 0.4, -0.6, 0.8], blend: 0.2, core: 0xf6f6e6,
  shapes: [horn('tooth', [1.35, 0.1, 0.1], [0, -1, 0.05], 1.35, 0.5)],
  paint: (q) => (q.d > 0 ? 0 : q.y > -0.4 ? 0xd8dcc0 : 0xfcfcf0),
});

const slit = () => carveForm({
  K: 3, box: [-3.2, 3.2, -1.9, 1.9, -1.2, 1.1], blend: 0.3, core: 0xffd860 | GLOW,
  // Its left eye: the outer corner cocked up.
  shapes: [ell('rim', [0, 0, -0.2], [2.9, 1.55, 0.8], { rot: [0, 0, 0.42] }), ell('eye', [0, 0, 0.1], [2.4, 1.05, 0.82], { rot: [0, 0, 0.42], hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'rim') return 0x12061e;
    const v = q.y - q.x * 0.44;
    return (abs(v) < 0.42 ? 0xffffff : q.x > 1.5 || q.x < -1.7 ? 0xff9a3a : 0xffe278) | GLOW;
  },
});
const slitPupil = () => carveForm({
  K: 3, box: [-0.7, 0.7, -1.4, 1.4, -0.4, 0.5], blend: 0.3, core: 0x1c0830,
  shapes: [ell('eye', [0, 0, 0], [0.42, 1.05, 0.36])],
  paint: (q) => (q.d > 0 ? 0 : 0x1c0830),
});
const bend = (x) => -x * x * 0.055;
const violetMaw = () => carveEven({
  K: 2.6, box: [-6.6, 6.6, -4.4, 2.6, -3.6, 1], blend: 0.5, core: 0x12061e,
  shapes: [loft('maw', 'z', [[-3.4, 0, 0.6, 5.6, 0.9, 1.2], [-2, 0, -0.5, 5, 1.3, 2], [-0.8, 0, -1, 4, 1.6, 2.4], [0.2, 0, -1.2, 2.6, 1.5, 2.2]])],
  paint: (q) => (q.d > 0 ? 0 : q.nz > 0.2 && q.y < -2 && abs(q.x) < 2 ? 0x5a1450 : 0x100518),
});
const teeth = (up) => () => carveEven({
  K: 3, box: [-5.8, 5.8, up ? -2.4 : -0.8, up ? 1.4 : 3, -3.2, 1.2], blend: 0.2, core: 0xe6dcc6,
  shapes: (up ? [0.62, 1.8, 2.9, 3.9, 4.8] : [0, 1.25, 2.4, 3.4]).map((x, i) => {
    const y = up ? x * x * 0.04 : x * x * 0.1;
    return horn('tooth', [x, y, bend(x) + 0.35], [0, up ? -1 : 1, 0.08], (up ? [1.7, 1.5, 2.1, 1.3, 1] : [1.3, 1.9, 1.4, 1.1])[i], 0.56);
  }),
  paint(q) {
    const t = q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z);
    return q.d > 0 ? 0 : t < 0.35 ? 0xb8a890 : t > 0.8 ? 0xffffff : 0xf0e8d6;
  },
});

/* What grows on them. */
const LEAF = [0x1d6a30, 0x2f8f3a, 0x4fb648, 0x82d85e, 0xc0f48c];
const stalk = () => carveForm({
  K: 2.6, box: [-1.4, 1.4, -1, 5.6, -1.4, 1.4], blend: 0.4, core: LEAF[1],
  shapes: [path('stalk', [[0, -0.6, 0], [-0.3, 2.2, -0.2], [0.2, 4.8, 0]], 0.85, 0.55)],
  paint: (q) => (q.d > 0 ? 0 : toneAt(LEAF, lit(q, 0.1))),
});
/** One leaf from its stem, out along +x. */
const blade = () => carveForm({
  K: 2.6, box: [-0.6, 6.6, -1, 1.8, -2.6, 2.6], blend: 0.4, core: LEAF[2],
  shapes: [loft('leaf', 'z', [[-2.2, 2.8, 0.1, 1.1, 0.3, 0.3], [-1, 2.8, 0.2, 2.2, 0.34, 0.34], [0, 3, 0.3, 3.1, 0.4, 0.4], [1, 2.8, 0.2, 2.2, 0.34, 0.34], [2.2, 2.8, 0.1, 1.1, 0.3, 0.3]])],
  paint(q) {
    if (q.d > 0) return 0;
    const vein = abs(q.z) < 0.3 || abs(((abs(q.z) + q.x * 0.8) % 1.5) - 0.3) < 0.2;
    return toneAt(LEAF, lit(q, vein ? 0.3 : abs(q.z) > 1.5 ? -0.05 : 0.1));
  },
});
const bud = () => carveForm({
  K: 2.6, box: [-1.6, 1.6, -0.6, 3.2, -1.6, 1.6], blend: 0.4, core: 0xffd860,
  shapes: [ell('bud', [0, 1.4, 0], [1.05, 1.5, 1.05]), ell('cup', [0, 0.5, 0], [1.2, 0.9, 1.2], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cup' ? toneAt(LEAF, lit(q, 0.1)) : q.y > 2.3 ? 0xfff2a8 : abs(sin(atan2(q.x, q.z) * 2.5)) < 0.3 ? 0xe89a30 : 0xffcf50),
});
const SHARD = [0x2c1470, 0x4a249e, 0x7244d0, 0xa074f4];
/** A crystal of the Gate, standing up from its joint: dark at the root, alight at its tip. */
const shard = (len, r) => () => carveForm({
  K: 2.4, box: [-r - 0.4, r + 0.4, -2, len + 0.4, -r - 0.4, r + 0.4], blend: 0.3, core: SHARD[1],
  shapes: [{
    tag: 'shard', hard: true,
    d(x, y, z) {
      // Six-sided, and cut to a point off its middle.
      const a = abs(atan2(x, z)) % (PI / 3) - PI / 6;
      const flat = sqrt(x * x + z * z) * cos(a);
      const top = max(0, y - len * 0.52);
      return max((flat - r * (1 - clamp01(-y * 0.1) * 0.3) + (top * r) / (len * 0.48)) * 0.8, -y - 1.8);
    },
  }],
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.y / len;
    const face = floor(((atan2(q.x, q.z) / PI) * 3 + 6.5)) % 2;
    if (t > 0.7 + face * 0.1) return (t > 0.9 ? 0xffffff : 0xdcb4ff) | GLOW;
    if (hash3(floor(q.x * 2.4), floor(q.y * 1.2), floor(q.z * 2.4), 33) > 0.95) return 0xb884ff | GLOW;
    return toneAt(SHARD, clamp01(0.12 + t * 0.7 + face * 0.2 + q.nx * 0.1));
  },
});

/* ------------------------------------------------------------ bending ------------------------------------------------------------ */

const swell = (h) => sin(PI * clamp01(h * 0.92 + 0.06));
/**
 * The ways the skin goes out of shape, each by how much of it there is: for a point (x, y, z) at `h` of its height, how
 * far it moves. Leaning to the side and forward (by so many units at the top), squatting down (a share of its height,
 * the rest going out sideways; the other way it stretches), two halves of a ripple running up it, and two ways of going
 * egg-shaped. `out` is where the answer is left.
 */
export const WARPS = [
  (x, y, z, h, out) => { out[0] = h ** 1.5; out[1] = 0; out[2] = 0; },
  (x, y, z, h, out) => { out[0] = 0; out[1] = 0; out[2] = h ** 1.5; },
  (x, y, z, h, out) => { const w = 0.3 + 0.62 * swell(h); out[0] = x * w; out[1] = -y; out[2] = z * w; },
  (x, y, z, h, out) => { const w = 0.1 * sin(h * 9); out[0] = x * w; out[1] = 0; out[2] = z * w; },
  (x, y, z, h, out) => { const w = 0.1 * cos(h * 9); out[0] = x * w; out[1] = 0; out[2] = z * w; },
  (x, y, z, h, out) => { const w = swell(h) * 0.5; out[0] = x * w; out[1] = 0; out[2] = -z * w; },
  (x, y, z, h, out) => { const w = swell(h) * 0.5; out[0] = z * w; out[1] = 0; out[2] = x * w; },
];
const D = [0, 0, 0];
/** Where the skin at (x, y, z), in units, has got to with `by` of each of them; left in `out`. */
export function warped(kind, x, y, z, by, out) {
  const h = max(0, y / JELLY[kind].high);
  [out.x, out.y, out.z] = [x, y, z];
  for (let i = 0; i < WARPS.length; i++) {
    WARPS[i](x, y, z, h, D);
    out.x += D[0] * by[i];
    out.y += D[1] * by[i];
    out.z += D[2] * by[i];
  }
  return out;
}
function bendable(g, kind) {
  if (!g) return;
  const p = g.getAttribute('position');
  const { high } = JELLY[kind];
  g.morphAttributes.position = WARPS.map((warp) => {
    const a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / U;
      warp(p.getX(i) / U, y, p.getZ(i) / U, max(0, y / high), D);
      a.set([D[0] * U, D[1] * U, D[2] * U], i * 3);
    }
    return new Float32BufferAttribute(a, 3);
  });
  g.morphTargetsRelative = true;
}

const forms = {};
const LIST = {
  green: () => [['skin', greenSkin], ['heart', meal], ['eyeL', greenEye], ['pupil', greenPupil], ['maw', greenMaw], ['teeth', greenFang], ['stalk', stalk], ['blade', blade], ['bud', bud]],
  purple: () => [['skin', violetSkin], ['heart', galaxy], ['eyeL', slit, { twin: 'eyeR' }], ['pupil', slitPupil], ['maw', violetMaw], ['teeth', teeth(true)], ['under', teeth(false)], ['shardA', shard(9.4, 2)], ['shardB', shard(6.4, 1.5)], ['shardC', shard(4.2, 1.1)]],
};
export function jellyForm(kind) {
  if (forms[kind]) return forms[kind];
  const form = joinForms([], U, LIST[kind]());
  for (const k of ['solid', 'glow']) bendable(form.geos.skin[k], kind);
  if (kind === 'green') form.geos.eyeR = form.geos.eyeL;
  return (forms[kind] = form);
}
