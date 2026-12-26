import { both, carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, plates, ramp01, slab, toneAt, vnoise, web } from './giantForm.js';
import { BONE, BRONZE, FIRE, IRON, LINEN, PEAT, VERDI, bone, hide, iron, linen, lit, strand } from './barrowPaint.js';

/**
 * Morrowgaunt, the Barrow Stag, carved in pieces: the stag a king hunted all his life and had walled up alive at his feet.
 * Deep in the breast, high on the leg, the neck thick with a mane gone to rope; the hide rotted off his ribs, with the
 * grave-fire burning behind them; a long bare skull with the barrow's mark on its brow. He wears what he was buried in, a
 * twisted torc and a sun disc of bronze, a woven pall over his loins, and in his shoulder the stump of the king's spear.
 * His crown is as wide as a gate: two broad palms of antler with a hedge of points, and on them everything the barrow-folk
 * hung there for their dead, candles, lanterns, shrouds, moss. One unit is 0.05 m; +z is the way he faces. Every piece is carved
 * about the joint it hangs from (src/entities/morrowgaunt.js, which moves them).
 */
const { sin, cos, abs, sqrt, atan2, hypot, floor, PI } = Math;
const K = 1.25;
const frac = (v) => v - floor(v);

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const STAG = {
  chest: [0, 58, 8], rump: [0, 1, -14], neck: [0, 7, 12], nape: [0, 11, 8.5], head: [0, 10, 7], jaw: [0, -3.2, 5], ear: [4.6, 3.4, -1],
  fore: [7.4, -6.5, 8.5], upper: 25.2, shin: 20.8, thigh: [7.2, -1, -12.5], shank: 22, hock: 22, toes: [0, -14.5, 3.4], sole: 6.5, pad: 5.4,
  tail: [0, 4, -20.6], tails: 9,
  // Where his feet belong as he stands: how far out (of where they hang), how far forward, and how high the joint is.
  under: [[0.84, 15.4, 6.5], [0.92, -23.4, 19.9]],
  disc: [0, -6.4, 9.6], pall: [9.2, 3.8, -5],
  // What hangs from the crown (the left; the right is its mirror): on the head, and how long it is.
  lamps: [[19.6, 14.6, 8.4, 1], [47, 30, -19, 1.16]], lamp: 13, shrouds: [[15, 12.4, -7.6, 1.06], [33, 28.6, -10, 0.94]], cloth: 12,
};

/** Fire with less white in it than a hound's: he is so much bigger that it would all be white. `at` 0 at the root of a flame, 1 at its tip. */
const blazeAt = (q, at) => (q.d > 0 ? 0 : FIRE[at < 0.1 ? 4 : at < 0.52 ? 3 : at < 0.76 ? 2 : at < 0.92 ? 1 : 0]);
/** Grave bronze, green only where the wet has stood in it. */
const gilt = (q, more = 0) => {
  if (q.d > 0) return 0;
  if (vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 708) - q.ny * 0.16 + q.crease * 0.2 > 0.8) return VERDI[q.ny > 0.2 ? 2 : 1];
  return toneAt(BRONZE, clamp01(0.44 + q.ny * 0.34 - q.crease * 0.3 + more));
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** The hole in his side: how far a point is outside it, ragged along its edge. */
const HOLE = [0, -1.5, -4.4];
const wound = { d: (x, y, z) => (sqrt(((y - HOLE[1]) / 10.8) ** 2 + ((z - HOLE[2]) / 9.8) ** 2) - 1) * 9.4 + (vnoise(y * 0.26, z * 0.26, x > 0 ? 5 : 9, 701) - 0.5) * 3.6 };
/** How bright the fire is where a point lies inside it. */
const near = (x, y, z) => 1.18 - hypot(x * 0.4, (y + 3) * 0.19, (z + 4) * 0.2) * 0.3;

const chest = () => {
  const ribs = [];
  for (let i = 0; i < 5; i++) {
    const z = -13.4 + i * 4.5;
    const w = [0.84, 0.96, 1, 1, 0.97][i];
    ribs.push(pair(path('rib', [[1.4, 10.8, z + 2], [7.6 * w, 8.8, z + 0.9], [11.2 * w, 0.4, z - 0.9], [9.8 * w, -10.4, z], [2.8, -16.6, z + 2.6]], 1.4, 1.05, { hard: true })));
  }
  const flames = [[0, -10, -4, 0, 1, 0, 19, 4.4], [2, -11, 1.8, 0.16, 1, 0.1, 15, 3.6], [-2, -10.6, -9.6, -0.16, 1, -0.1, 15.6, 3.6], [4, -9.6, -6.4, 0.24, 1, 0, 12.6, 3], [-4, -10, -0.8, -0.24, 1, 0, 13, 3]];
  // The knuckles of his back: tallest over the withers.
  const knobs = [];
  for (let i = 0; i < 9; i++) {
    const z = 14 - i * 3.4;
    knobs.push(horn('bone', [0, 10.4 + 1.4 * sin((i / 8) * PI) - (i === 0 ? 2 : 0), z], [0, 1, -0.46], [4.6, 6.6, 7.6, 7.4, 6.4, 5.4, 4.6, 4, 3.6][i], 1.55, [0, 0, -1]));
  }
  const hair = [];
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) hair.push(horn('lock', [s * (1.4 + (i & 1) * 2.2), -14 + i * 1.7, 9 + i * 1.5], [s * 0.14, -1, -0.14 - (i % 3) * 0.08], 10 + ((i * 7 + (s > 0 ? 3 : 0)) % 4) * 1.5, 1.9, [0, 0, -1.4]));
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) hair.push(horn('lock', [s * (6.2 - i * 0.7), 9.4 - i * 0.2, 6 - i * 5.6], [s * 0.9, -1, -0.5], 6.4 + ((i * 3 + (s > 0 ? 1 : 0)) % 3), 1.5, [0, -2, 0]));
  const spear = [[4.4, 6, 5.4], [8.6, 18, -2.6], [12.4, 29, -9.8]];
  return carveForm({
    K, box: [-15, 17.4, -28, 32, -19, 21], blend: 3.6, core: PEAT[1],
    shapes: [
      less(loft('hide', 'z', [[-16, 0, 0.6, 7.6, 8.4, 8.4], [-9.5, 0, 0.3, 9.4, 10, 12], [-2, 0, 0, 11, 11.2, 15.4], [5, 0, 0, 11.4, 12, 16.6], [11, 0, 0.8, 10.2, 11.6, 15], [15.5, 0, 1.8, 7.6, 9.4, 11.4], [18.6, 0, 2.6, 4.4, 6, 7]]), wound),
      path('rib', [[0, -17.2, 8], [0, -18.4, -3], [0, -14.6, -15]], 2, 1.5, { hard: true }),
      ell('fire', [0, -9.8, -4], [6, 4.4, 9.6], { hard: true }), ...flames.map(([x, y, z, a, b, c, len, r]) => horn('fire', [x, y, z], [a, b, c], len, r, [0, 0, -2])),
      ...ribs, ...knobs, ...hair,
      // The king's spear: what is left of its shaft, bound with linen where it broke the skin.
      path('shaft', spear, 1.05, 0.95, { hard: true }), path('linen', [[5.6, 9.4, 3.2], [6.8, 13, 0.7]], 1.7, 1.5, { hard: true }), path('linen', [[6.8, 12.4, 0.6], [10.8, 8.4, -2.4], [12, 3, -3.4]], 0.9, 0.7, { hard: true }), hoop('bronze', [8.6, 18, -2.6], 1.15, 0.7, 'y'),
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'fire') return blazeAt(q, clamp01((y + 13) / 20) + (vnoise(x * 0.4, y * 0.24, z * 0.4, 705) - 0.5) * 0.36);
      const inside = y < 9.6 && y > -17 && q.nx * x < -0.12 * abs(x);
      if (tag === 'rib') return inside ? lit(q, near(x, y, z)) : bone(q, z > 4 || z < -13 ? -0.1 : 0.04, false);
      if (tag === 'bone') return bone(q, 0.06, false);
      if (tag === 'lock') return strand(q);
      if (tag === 'shaft') return y > 28.4 && vnoise(x * 1.4, z * 1.4, 2, 707) > 0.5 ? 0 : IRON[q.ny > 0.1 ? 3 : 2];
      if (tag === 'linen') return linen(q, 0.1);
      if (tag === 'bronze') return gilt(q);
      const edge = wound.d(x, y, z);
      if (edge < 1.5 && y < 9.4) return lit(q, inside || edge < 0.7 ? near(x, y, z) : 0);
      return hide(q, edge < 3 && y < 8.6 ? 1 : 0);
    },
  });
};

const DYED = [0x10241c, 0x1c3a2d];
/** The pall: grey linen with a woven hem. `edge` is how far a point is from the hem, `along` how far along it. */
const pall = (q, edge, along) => {
  if (q.d > 0) return 0;
  if (edge < 0.9) return LINEN[0];
  // The hem: bog-dyed wool between two lines of bronze thread, with a notch of it every so often.
  if (edge < 1.8 || (edge > 4.6 && edge < 5.5)) return BRONZE[q.ny > 0.2 ? 3 : 2];
  if (edge < 4.6) return abs(frac(along / 4.4) - 0.5) < 0.16 ? BRONZE[2] : DYED[q.ny > 0.2 ? 1 : 0];
  return linen(q, (vnoise(q.x * 0.14, q.y * 0.08, q.z * 0.32, 706) - 0.5) * 0.2);
};

const rump = () => {
  const knobs = [];
  for (let i = 0; i < 7; i++) knobs.push(horn('bone', [0, 8.6 - i * 0.12, 2.4 - i * 3.3], [0, 1, -0.5], 3.8 - (i & 1) * 0.5, 1.4));
  const hair = [];
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) hair.push(horn('lock', [s * (2 + (i & 1) * 2.4), -6.8 - (i > 2 ? 1 : 0), 2 - i * 3.6], [s * 0.1, -1, -0.24], 7.4 + ((i * 5 + (s > 0 ? 2 : 0)) % 3) * 1.6, 1.7, [0, 0, -1.2]));
  return carveForm({
    K, box: [-13, 13, -20, 16, -26, 7], blend: 3.4, core: PEAT[1],
    shapes: [
      loft('hide', 'z', [[-23.6, 0, -0.6, 2.8, 3.4, 4], [-19.4, 0, 0, 6.6, 7, 8], [-13, 0, 0.2, 9.2, 9.2, 9.6], [-6, 0, 0.2, 9, 9, 8.6], [0, 0, 0, 8, 8.4, 7.6], [5, 0, 0, 7.4, 8.2, 7.8]]),
      pair(ell('bone', [7.2, 6.8, -5.6], [2, 2.2, 4.4], { hard: true, rot: [-0.3, 0, -0.6] })), pair(ell('bone', [3.8, 3.6, -20.6], [1.6, 1.8, 2.4], { hard: true })),
      loft('pall', 'z', [[-16.6, 0, 0.4, 9.2, 9.6, 1.4], [-10, 0, 0.6, 9.9, 9.9, 1.4], [-3, 0, 0.6, 9.4, 9.6, 1.4], [2.6, 0, 0.6, 8.8, 9.3, 1.4]], { hard: true }),
      ...knobs, ...hair,
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'bone') return bone(q, 0.05, false);
      if (tag === 'lock') return strand(q);
      if (tag === 'pall') return pall(q, Math.min(2.6 - z, z + 16.6), atan2(x, y) * 9.4);
      return hide(q, y > 7.6 && abs(x) < 2.6 ? 1 : 0);
    },
  });
};

/** One side of the pall, hanging down his flank: torn to strips, no two of them the same length. */
const flap = () => {
  const cloth = [web('pall', [0, 1, 7.4], [4.6, -7, 7.2], [0, 1, -9.6], [4.6, -7, -10], 0.95, { dip: 0 }), web('pall', [4.6, -7, 7.2], [5, -23, 6.8], [4.6, -7, -10], [5, -23, -10.6], 0.95, { dip: 0 })];
  return carveForm({
    K, box: [-2.4, 7.4, -25, 3, -13, 9.6], core: LINEN[1], shapes: cloth,
    paint(q) {
      if (q.d > 0) return 0;
      const strip = floor((q.z + 11) / 4.7);
      const cut = (q.z + 11) / 4.7 - strip;
      const long = [17, 22.6, 14.6, 20.4, 18][strip % 5] + (cut - 0.5) * 2.4;
      const down = 1 - q.y;
      if (down > long || (down > 7 + (strip % 2) * 3 && cut < 0.2)) return 0;
      return pall(q, long - down, q.z);
    },
  });
};

/* ------------------------------------------------------------ the legs (the left ones) ------------------------------------------------------------ */

const split = plates(4.4, 711, 1.2);
/** A leg's piece, hanging straight down from its joint: hide as far as `bare`, and torn there; bone, sinew, wrappings and bronze below. */
const limb = (rows, box, { extra = [], bare = -99, blend = 2.6 } = {}) => () => carveForm({
  K, box, blend, core: BONE[1],
  shapes: [...(rows ? [less(loft('hide', 'y', rows), { d: (x, y, z) => y - bare - (vnoise(x * 0.34, z * 0.34, 3, 732) - 0.5) * 8 })] : []), ...extra],
  paint(q) {
    if (q.d > 0) return 0;
    switch (q.tag) {
      case 'hide': return hide(q);
      case 'lock': return strand(q);
      case 'cuff': return gilt(q);
      case 'sinew': return PEAT[4];
      case 'wrap': return frac((q.y + atan2(q.x, q.z) * 0.6) / 2.7) < 0.36 ? LINEN[1] : LINEN[3];
      default: return bone(q, 0.02, false);
    }
  },
});
const arm = limb([[-24, 0, 0, 2, 2.3, 2.3], [-16, 0, 0, 2.7, 3.2, 3.2], [-9, 0, 0.2, 3.7, 4.6, 4.6], [-2, 0, 0.2, 4.6, 6, 6], [3, 0, -0.4, 4.4, 6, 6.4]], [-7, 7, -29, 15, -10, 9], {
  bare: -13,
  extra: [
    ell('hide', [-0.4, 3.4, -1.8], [4.8, 10.4, 6.6], { rot: [-0.34, 0, 0.12] }), path('bone', [[0.6, 12.4, -5.4], [3.6, 6, -2.8], [4.6, -1.4, 0.8]], 1.7, 1.1, { hard: true }),
    path('bone', [[0, -9, 0.4], [0, -24, 0.2]], 2.1, 1.9, { hard: true }), ell('bone', [0, -25, 0.5], [2.8, 3.2, 2.9], { hard: true }), path('bone', [[0, -6, -5], [0, -10.6, -3.6], [0, -17, -1.8]], 1.6, 0.8, { hard: true }),
    ...[0, 1, 2, 3].map((i) => horn('lock', [1.2 - i * 0.8, -7 - i * 1.8, -3.6 + (i & 1)], [0.1, -1, -0.4], 7.6 + (i & 1) * 2, 1.5, [0, 0, -1])),
  ],
});
/** The cannon of a leg: bare bone with a cord behind it, bound in linen, and a cuff over the fetlock. `to` is where it ends. */
const cannon = ([x1, y1, z1], extra = []) => [
  path('bone', [[0, 0, 0], [x1, y1, z1]], 1.9, 1.65, { hard: true }), path('sinew', [[0, -1, -2.6], [x1, y1, z1 - 2]], 0.85, 0.75, { hard: true }),
  path('wrap', [[0, y1 * 0.24, z1 * 0.24 - 0.3], [0, y1 * 0.52, z1 * 0.52 - 0.3]], 2.5, 2.5, { hard: true }), path('cuff', [[0, y1 * 0.72, z1 * 0.72 - 0.2], [0, y1 * 0.84, z1 * 0.84 - 0.2]], 2.8, 2.8, { hard: true }),
  ell('bone', [x1, y1 - 0.2, z1], [2.3, 2.2, 2.5], { hard: true }), ...extra,
];
const shin = limb(null, [-4.4, 4.4, -24, 3.4, -5, 4.4], { extra: cannon([0, -20.6, 0], [ell('bone', [0, 0, -0.6], [2.5, 2.8, 2.5], { hard: true })]) });
const hockbone = limb(null, [-4.4, 4.4, -17.8, 4.6, -6.4, 7.4], { extra: cannon([0, -14.4, 3.4], [path('bone', [[0, 2.6, -3.8], [0, -2, -1]], 1.7, 1.5, { hard: true }), ell('bone', [0, 0, 0], [2.4, 2.6, 2.6], { hard: true })]) });
const thigh = limb([[-23, 0, 1.4, 2, 2.6, 2.4], [-16, 0, 0.8, 3.4, 4.8, 4.6], [-8, 0, 0.2, 4.8, 8, 7.8], [-1, 0, -0.4, 5.4, 9, 8.8], [4.6, 0, -0.6, 4.6, 7.6, 7.4], [8.6, 0, -0.8, 2.4, 4, 4]], [-7, 7, -28, 10.4, -13, 11], {
  extra: [
    ell('hide', [0, -13, -4.6], [3, 7.4, 3.6]), ell('bone', [0, -21.4, 2.8], [2.3, 3, 2.1], { hard: true }),
    ...[0, 1, 2, 3, 4].map((i) => horn('lock', [1.6 - i * 0.8, -10 - i * 2.4, -7 + i * 0.7], [0.1, -1, -0.5], 7.4 + (i & 1) * 2.2, 1.6, [0, 0, -1])),
  ],
});
const shank = limb([[-18, 0, -0.6, 1.9, 2, 2.4], [-10, 0, -0.7, 2.6, 3, 4], [-3, 0, 0, 3.4, 4, 4.6], [3, 0, 0.4, 3, 3.2, 3.2]], [-5, 5, -26.4, 5, -7.4, 6], {
  bare: -11,
  extra: [path('bone', [[0, -7, 0.4], [0, -21.6, 0]], 1.9, 1.8, { hard: true }), path('sinew', [[0, -8, -3.8], [0, -21, -3.6]], 1.1, 0.85, { hard: true }), ell('bone', [0, -22, -0.8], [2.3, 2.6, 3], { hard: true })],
});

/** A hoof: two toes of cracked bronze with the fire in them, under a ragged fetlock. `y0` is where the ground is. */
const hoof = (y0) => () => carveForm({
  K: 1.6, box: [-4.8, 4.8, y0, 3, -6.4, 9.4], blend: 1.2, core: BRONZE[1],
  shapes: [
    path('hide', [[0, 0.4, 0], [0, y0 * 0.52, 2.2]], 2.1, 2.3), hoop('band', [0, y0 * 0.52, 2.4], 2.7, 0.8, 'y', { sq: 1.1 }),
    ...both((s) => less(ell('hoof', [s * 1.75, y0 + 0.6, 3.6], [1.9, 3.6, 4.6], { hard: true, rot: [0.2, s * 0.08, 0] }), ell('gap', [0, y0 + 1, 7], [0.42, 6, 5]))),
    ...both((s) => ell('band', [s * 1.4, y0 * 0.45, -2.1], [0.9, 1.2, 1], { hard: true })),
    ...[0, 1, 2, 3, 4].map((i) => horn('lock', [cos(i * 0.8 + 0.1) * 1.8, 0.8, -0.4 - sin(i * 0.8 + 0.1) * 1.8], [cos(i * 0.8 + 0.1) * 0.4, -1, -0.5], 4.6 + (i % 2) * 0.8, 1.1, [0, 0, -0.5])),
  ],
  paint(q) {
    if (q.d > 0 || q.y < y0) return 0;
    if (q.tag === 'lock') return strand(q, 0.8);
    if (q.tag === 'band') return gilt(q, 0.1);
    if (q.tag === 'hoof') return q.y > y0 + 0.7 && q.y < y0 + 3.8 && split(q.x + 9, q.y, q.z).edge < 0.2 ? FIRE[2] : gilt(q, -0.06);
    return hide(q);
  },
});

/* ------------------------------------------------------------ his neck, and what is on it ------------------------------------------------------------ */

/** The torc: where it goes round, which way his neck goes through it, and how it is twisted. */
const RING = [0, 2.4, 2.6];
const [RY, RZ] = [0.79, 0.61];
const torc = {
  tag: 'torc', hard: true,
  d(x, y, z) {
    const [b, e] = [y - RING[1], z - RING[2]];
    const along = b * RY + e * RZ;
    const v = (b * RZ - e * RY) / 1.16;
    const r = sqrt(x * x + v * v) - 9.7;
    // Open at the throat, between its two heavy ends.
    return Math.max(sqrt(r * r + along * along) - 1.75, v < 0 ? 3.4 - abs(x) : -1);
  },
};
const onRing = (a, r = 9.7) => [sin(a) * r, RING[1] + cos(a) * r * 1.16 * RZ, RING[2] - cos(a) * r * 1.16 * RY];
/** His mane: ropes of hair down both sides of the crest and under the throat; `rows` of them from the bottom up. */
const mane = (rows, at) => {
  const out = [];
  rows.forEach(([t, r, n, len], j) => {
    const [y, z] = at(t);
    for (let i = 0; i < n; i++) {
      const a = 0.5 + ((i + (j & 1) * 0.5) / n) * (PI * 2 - 1);
      const [s, c] = [sin(a), cos(a)];
      const L = horn('lock', [s * r, y + c * r * 0.62, z - c * r * 0.78], [s * 0.42, -1, c > 0 ? -0.7 : 0.1], len + ((i * 5 + j * 3) % 4) * 1.6 + (c < -0.3 ? 4 : 0), 1.9, [0, c > 0 ? -2 : 0, -1.6]);
      out.push(L);
    }
  });
  return out;
};
const neck = () => carveForm({
  K, box: [-15, 15, -23, 20, -15, 18], blend: 3, core: PEAT[1],
  shapes: [
    path('hide', [[0, -5, -6], [0, 0, 0], [0, 6, 4.8], [0, 12, 9.4]], 9.6, 6.8, { flat: 0.86 }), torc, ...both((s) => ell('end', onRing(PI + s * 0.4), [2.5, 2.5, 2.5], { hard: true })),
    ...[0, 1, 2].map((i) => ell('bone', [0, 8.4 + i * 3.4, -5.6 + i * 2.7], [1.7, 2.2, 2], { hard: true })),
    ...mane([[0.1, 8.4, 9, 9.6], [0.5, 7.6, 9, 9.4]], (t) => [t * 11, t * 8.5]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'torc') return frac(atan2(q.x, q.y - RING[1]) * 3.2 + (q.y * RY + q.z * RZ) * 0.36) < 0.4 ? BRONZE[1] : gilt(q, 0.12);
    if (q.tag === 'end') return gilt(q, 0.16);
    if (q.tag === 'bone') return bone(q, 0, false);
    return q.tag === 'lock' ? strand(q) : hide(q);
  },
});
const nape = () => carveForm({
  K, box: [-12.6, 12.6, -21, 18, -13.6, 15], blend: 2.6, core: PEAT[1],
  shapes: [
    path('hide', [[0, -1.4, -1.6], [0, 5, 3.4], [0, 10.4, 7.2]], 6.9, 5, { flat: 0.86 }), ...[0, 1, 2, 3].map((i) => ell('bone', [0, 6 + i * 3, -4.4 + i * 2.2], [1.6, 2, 1.8], { hard: true })),
    ...mane([[0, 6.8, 9, 9.4], [0.42, 6, 8, 8.8], [0.84, 5.2, 7, 7.6]], (t) => [t * 10, t * 7]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? strand(q) : q.tag === 'bone' ? bone(q, 0, false) : hide(q)),
});

/** The sun disc on his breast: rings and rays beaten into it, and a coal of the fire in the boss. */
const disc = () => carveForm({
  K: 1.7, box: [-6.8, 6.8, -14.6, 1.4, -2.2, 3.4], core: BRONZE[1],
  shapes: [...both((s) => path('iron', [[s * 0.9, 0.4, 0], [s * 2, -2.6, 0]], 0.62, 0.62, { hard: true })), lathe('disc', [0, -8, -1], [[0, 5.4], [0.7, 6], [1.3, 5.8], [1.7, 2.9], [2.7, 2]], 'z'), ell('coal', [0, -8, 2], [1.4, 1.4, 1], { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'coal') return FIRE[4];
    if (q.tag === 'iron') return iron(q);
    const r = hypot(q.x, q.y + 8);
    const a = atan2(q.x, q.y + 8);
    return q.nz > 0.3 && (abs(r - 4.9) < 0.36 || (r > 2.6 && r < 4.4 && abs(frac((a / PI) * 6) - 0.5) < 0.2)) ? BRONZE[1] : gilt(q, 0.1);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = [4.1, 2.8, 8];
const head = () => {
  const teeth = [];
  for (let i = 0; i < 6; i++) teeth.push(pair(slab('tooth', [3.1 - i * 0.2, -3.1 - i * 0.12, 11 + i * 1.7], [0.62, 1.2, 0.62], 0.3)));
  const hair = [];
  for (let i = 0; i < 4; i++) hair.push(pair(horn('lock', [4.6 - i * 0.3, 2 - i * 2, -0.4 - i * 0.3], [0.5, -0.8, -1], 8 + (i % 2) * 2, 1.7, [0, -1.8, 0])));
  const orbit = pair(ell('hole', [5.1, 2.7, 8.2], [2.9, 2.5, 2.8]));
  const nose = ell('hole', [0, 0, 26], [1.15, 1.2, 3.8]);
  const cheekGap = pair(ell('hole', [4.6, -1.4, 5], [1.7, 1.9, 3.6]));
  return carveEven({
    K: 1.8, box: [-10, 10, -13, 11.4, -14, 28.4], blend: 1.8, core: BONE[1],
    shapes: [
      less(ell('skull', [0, 2.4, 2.2], [5.4, 5, 7]), orbit, cheekGap), less(ell('skull', [0, 2.8, 7.4], [4.7, 3.8, 4.8]), orbit), less(path('skull', [[0, 1, 9.6], [0, -0.6, 17], [0, -1.8, 24.6]], 3.7, 2.3, { flat: 0.9 }), orbit, nose),
      path('skull', [[0, 4.8, 9], [0, 2.8, 16], [0, 1, 22.4]], 1.5, 0.9),
      pair(path('arch', [[2, 5.8, 10.2], [4.5, 5.7, 8.6], [5.9, 4, 5]], 1.1, 0.9, { hard: true })), pair(path('arch', [[5, -0.6, 0.6], [6.4, -0.5, 5.4], [5.2, -0.4, 9.4], [3.4, -0.2, 13.4]], 1.1, 0.85, { hard: true })),
      pair(ell('eye', [4, 2.8, 8.2], [1.55, 1.45, 1.75], { hard: true })), pair(horn('flame', [5.3, 3.6, 7.2], [0.34, 0.6, -1], 8.4, 1.4, [0.2, 2.2, 0])),
      pair(path('tooth', [[2, -2.8, 20.4], [2.3, -4.8, 21], [2, -7, 20.4]], 1, 0.3, { hard: true })), ...teeth, ...hair,
      // The king's headstall, and the burrs his crown grows from.
      pair(path('strap', [[0, 7.1, 4.6], [3.6, 6.4, 4], [5.9, 2.4, 2], [5.6, -2.6, 0.6]], 0.95, 0.85, { hard: true })), pair(ell('burr', [4, 7, -0.4], [3, 1.7, 3], { hard: true })),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'eye') return hypot(x - EYE[0], (y - EYE[1]) * 1.1, z - 9.4) < 1 ? FIRE[4] : FIRE[3];
      if (tag === 'flame') return blazeAt(q, 0.2 + q.shape.along(x, y, z) * 0.8);
      if (tag === 'tooth') return BONE[5];
      if (tag === 'lock') return strand(q);
      if (tag === 'strap') return gilt(q, -0.1);
      if (tag === 'burr') return ANTLER[q.ny > 0.2 ? 2 : 1];
      const back = 2.6 + vnoise(x * 0.4, y * 0.34, 4, 722) * 3.4 - (y < 0 ? 1.8 : 0);
      if (tag === 'skull' && z < back) return hide(q, back - z < 1.1 ? 1 : 0);
      if (orbit.d(x, y, z) < 0.5) return hypot(x - EYE[0], y - EYE[1]) < 2 ? 0x0c4a2d : 0x0a1a10;
      if (nose.d(x, y, z) < 0.3) return z < 24 ? LIT_IN : 0x0a0806;
      if (y < -1.6 && q.ny < -0.5 && x < 2.6) return lit(q, 0.7 - z * 0.02);
      // The barrow's mark, burning on his brow: a cup, and the ring round it.
      if (z > 9.4 && z < 17.6 && q.ny > 0.4) {
        const r = hypot(x, (z - 13.4) * 0.9);
        if (r < 0.8) return FIRE[4];
        if (abs(r - 2.5) < 0.5 && (z > 11.8 || x > 1)) return FIRE[2];
      }
      return bone(q, tag === 'arch' ? 0.1 : 0.04, false);
    },
  });
};
const LIT_IN = 0x0c4a2d;

const jaw = () => carveEven({
  K: 1.8, box: [-5.6, 5.6, -13.6, 4, -4.4, 21.4], blend: 1.2, core: BONE[1],
  shapes: [
    pair(path('bone', [[4.3, 2, -2.4], [3.9, -1.2, 2.6], [2.6, -1.8, 10.4], [1.1, -1.4, 17.8]], 1.7, 1.25, { hard: true })), ell('bone', [0, -1.4, 17.8], [1.9, 1.3, 1.9], { hard: true }),
    path('tongue', [[0, -0.8, 1.4], [0, -0.4, 8], [0, 0, 13.4]], 1.8, 0.7, { hard: true, flat: 1.1 }),
    ...[0, 1, 2, 3, 4].map((i) => pair(slab('tooth', [3.2 - i * 0.26, 0.5, 5.4 + i * 1.7], [0.58, 1.1, 0.6], 0.3))), pair(slab('tooth', [0.8, 0.4, 19], [0.6, 1.4, 0.5], 0.3)),
    ...[0, 1, 2, 3].map((i) => pair(horn('lock', [0.9 + (i & 1) * 0.9, -2, 13 - i * 3.6], [0.06, -1, -0.3], 5.6 + i * 1.3, 1.25, [0, 0, -1]))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return BONE[5];
    if (q.tag === 'lock') return strand(q);
    if (q.tag === 'tongue') return blazeAt(q, 0.2 + q.shape.along(q.x, q.y, q.z) * 0.8);
    return q.nx * q.x < -0.1 && q.y > -2 ? lit(q, 0.62 - q.z * 0.024) : bone(q, -0.04, false);
  },
});

/** An ear: long, thin and torn. The left one, standing straight up from its joint. */
const ear = () => carveForm({
  K: 1.8, box: [-4.6, 5.4, -2.4, 13.6, -3.4, 3], blend: 1, core: PEAT[1],
  shapes: [less(loft('hide', 'y', [[-2, 0, 0, 1.8, 1.4, 1.6], [2, 0.2, 0, 3.3, 1, 1.3], [6, 0.4, -0.2, 3.2, 0.8, 0.9], [9.6, 0.6, -0.5, 2, 0.7, 0.7], [12.6, 0.8, -0.8, 0.6, 0.6, 0.6]]), ell('hole', [4.3, 6, 0], [1.9, 1.2, 4]), ell('hole', [-3, 8.6, 0], [1.6, 1, 4]))],
  paint: (q) => (q.nz > 0.3 && abs(q.x - 0.3) < 1.7 && q.y > 0 && q.y < 8.6 ? (q.d > -0.3 ? 0 : 0x1d1613) : hide(q, abs(q.x - 0.3) > 2.2 || q.y > 10.6 ? 1 : 0)),
});

/* ------------------------------------------------------------ his crown (the left half) ------------------------------------------------------------ */

const ANTLER = [0x221a12, 0x3a2d1e, 0x5c4b32, 0x82704e, 0xab9a72, 0xd6caa6];
const MOSS = [0x1f2c14, 0x33481f, 0x4d6a2c];
const WAX = [0x8d8260, 0xc4b98f, 0xe9e0c2];
/** The beam, out and back and up; the points before the palm; and the fingers the palm spreads between, from front to back. */
const BEAM = [[3.6, 7, -0.6], [8, 10.4, -4.6], [16, 15, -8.6], [25, 21, -10.6], [32, 28, -10.4]];
const TINES = [
  [[5.6, 8.6, -2.4], [7, 9.6, 6], [8, 13, 14], [7.4, 19, 19.6]],
  [[12, 12.6, -6.8], [16.4, 13.6, 2.4], [19.6, 17.6, 10], [19.4, 25, 15.4]],
  [[22, 19, -10], [27.4, 21, -1.6], [30.6, 27, 5], [30.4, 36, 8.6]],
];
const FINGERS = [
  [[31, 27, -10.4], [35, 37, -6], [37, 48, -0.6], [35, 58.6, 3.4]],
  [[32, 28, -10.4], [38.6, 39.4, -8.4], [43.6, 51, -5.4], [44.6, 64, -3]],
  [[32, 28, -10.4], [41.6, 38, -11], [49, 48, -10.4], [53.6, 59.4, -10.4]],
  [[31, 27, -10.6], [42.6, 34, -14.4], [51.6, 41, -17], [58, 50, -19.4]],
  [[29, 25, -10.8], [40, 28.4, -17], [49, 32, -22.4], [56.4, 38.4, -27.6]],
];
/** The point of every tine of the left antler, from the head: what must not go through the ground. */
export const POINTS = [...TINES, ...FINGERS].map((p) => p[3]);
const point = (pts, t) => {
  const k = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, floor(k));
  return pts[i].map((v, j) => v + (pts[i + 1][j] - v) * (k - i));
};
/** Grave candles stuck along it, their wax run down: [where, how tall]. */
const CANDLES = [[[10.6, 13.6, -6], 3], [[19.6, 19.8, -9.6], 4.4], [[28.4, 26.6, -10.6], 3.4], [[17.8, 16.2, 5.4], 2.6], [[29, 24.8, 1.6], 3]];
const antler = () => {
  const shapes = [
    path('beam', BEAM, 3.3, 2.7, { hard: true }), ...TINES.map((p, i) => path('tine', p, [2.2, 2.1, 1.9][i], 0.55, { hard: true, pow: 1.2 })), ...FINGERS.map((p) => path('tine', p, 2.2, 0.55, { hard: true, pow: 1.3 })),
    // The palm: a broad blade of antler between the fingers.
    ...FINGERS.slice(1).map((b, i) => web('palm', FINGERS[i][0], point(FINGERS[i], 0.74), b[0], point(b, 0.74), 1, { dip: 0.24 })),
    ...CANDLES.flatMap(([[x, y, z], len]) => [path('wax', [[x, y - 1.4, z], [x, y + len, z]], 1.35, 1.15, { hard: true }), ell('wax', [x, y, z], [2, 1, 2], { hard: true }), horn('flame', [x, y + len + 1, z], [0, 1, -0.06], 3.4, 0.95)]),
    // What grows on it hangs from it, and a length of grave chain slung from one point to another.
    ...[[13, 11.4, -7.4, 6], [21, 16, -10.6, 8.4], [26.6, 19.4, -11, 5.4], [36, 27.4, -14, 7]].map(([x, y, z, len], i) => horn('moss', [x, y, z], [0, -1, i & 1 ? 0.2 : -0.1], len, 1.35)),
  ];
  const [A, B] = [point(TINES[1], 0.6), point(TINES[2], 0.5)];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const at = A.map((v, j) => v + (B[j] - v) * t - (j === 1 ? sin(t * PI) * 5.4 : 0));
    shapes.push(ell('iron', at, i % 2 ? [1.1, 1.35, 0.62] : [0.62, 1.35, 1.1], { hard: true }));
  }
  return carveForm({
    K, box: [-1, 60, 3, 66, -31, 23], shapes, blend: 1, core: ANTLER[2],
    paint(q) {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'flame') return blazeAt(q, q.shape.along(x, y, z));
      if (tag === 'wax') return WAX[q.ny > 0.4 ? 2 : vnoise(x * 0.8, y * 0.3, z * 0.8, 741) > 0.5 ? 1 : 0];
      if (tag === 'moss') return MOSS[q.shape.along(x, y, z) > 0.55 ? 2 : 1];
      if (tag === 'iron') return iron(q);
      const out = clamp01((hypot(x, y * 0.8, z * 0.5) - 8) / 56);
      const groove = tag === 'palm' ? 0 : vnoise(x * 0.5, y * 0.16, z * 0.5, 742) > 0.64 ? -0.17 : 0;
      if (tag === 'palm') {
        const { s, t, edge } = q.shape.at(x, y, z);
        // Veins run up it from the beam, and it is worn pale along its edge.
        return edge < 1.3 ? ANTLER[5] : toneAt(ANTLER, 0.42 + t * 0.34 + (abs(frac(s * 2) - 0.5) > 0.4 ? -0.17 : 0) + (q.ny > 0 ? 0.06 : -0.06));
      }
      if (q.ny > 0.4 && out < 0.46 && vnoise(x * 0.24, y * 0.24, z * 0.24, 743) > (tag === 'beam' ? 0.5 : 0.62) + out * 0.4) return MOSS[q.ny > 0.75 ? 2 : 1];
      return toneAt(ANTLER, clamp01(0.3 + out * 0.6 + q.ny * 0.14 + groove));
    },
  });
};
/** The fire that stands on every point of it when he is roused. */
const blaze = () => {
  const tips = [...TINES, ...FINGERS].map((p) => [p[3], [0, 1, 2].map((j) => p[3][j] - p[2][j])]);
  const shapes = tips.flatMap(([[x, y, z], [a, b, c]], i) => [
    horn('flame', [x - a * 0.2, y - b * 0.2, z - c * 0.2], [a * 0.05, 1, c * 0.05 - 0.16], 9 + ((i * 5) % 4) * 1.4, 1.9, [0, 0, -1.6]), horn('flame', [x - a * 0.36 + 0.9, y - b * 0.36, z - c * 0.36], [0.2, 1, -0.1], 6.4, 1.4, [0, 0, -1]),
  ]);
  for (let i = 0; i < 4; i++) shapes.push(horn('flame', FINGERS[i].map((_, j) => 0).slice(0, 3).map((_, j) => (point(FINGERS[i], 0.66)[j] + point(FINGERS[i + 1], 0.66)[j]) / 2), [0.06, 1, -0.14], 8, 1.7, [0, 0, -1.4]));
  return carveForm({ K, box: [0, 64, 14, 82, -35, 24], shapes, blend: 0.8, core: FIRE[4], paint: (q) => blazeAt(q, q.shape.along(q.x, q.y, q.z)) });
};

/** A grave lantern on its chain: a green flame behind bars of old bronze, under a little roof. */
const lamp = () => {
  const shapes = [
    ...[0, 1, 2].map((i) => ell('iron', [0, -0.8 - i * 1.7, 0], i % 2 ? [1, 1.2, 0.5] : [0.5, 1.2, 1], { hard: true })), hoop('bronze', [0, -5.6, 0], 1, 0.5, 'x'),
    lathe('bronze', [0, -6.2, 0], [[0, 0.7], [1, 1.5], [2, 3.9], [2.7, 4.1]]), lathe('bronze', [0, -14.4, 0], [[0, 3.5], [1.1, 3.8], [1.6, 2], [2.8, 0.6]]), hoop('bronze', [0, -11.4, 0], 3.1, 0.55, 'y'),
    ...[0, 1, 2, 3].map((i) => PI / 4 + (i * PI) / 2).map((a) => path('bronze', [[cos(a) * 3, -8.6, sin(a) * 3], [cos(a) * 3.2, -14.6, sin(a) * 3.2]], 0.62, 0.62, { hard: true })),
    path('fire', [[0, -14, 0], [0, -11.6, 0], [0, -9.2, 0]], 2.3, 1.1, { hard: true }),
  ];
  return carveForm({ K: 1.7, box: [-4.8, 4.8, -18, 0.8, -4.8, 4.8], shapes, core: BRONZE[1], paint: (q) => (q.tag === 'fire' ? blazeAt(q, ramp01(-15, -8.6, q.y) * 0.72) : q.tag === 'iron' ? iron(q) : gilt(q, 0.04)) });
};
/** A shroud, in two lengths: knotted to the antler at the top, in ribbons at the bottom. */
const shroud = (low) => () => {
  const [top, end] = [low ? 0.6 : 0, STAG.cloth + (low ? 3 : 0.8)];
  const shapes = low ? [] : [path('knot', [[-3.4, 0, 0.2], [0, 0.4, 0], [3.4, 0, -0.2]], 1.25, 1.25, { hard: true })];
  for (let i = 0; i < 3; i++) shapes.push(web('cloth', [-4 + i * 2.7, top, i * 0.4 - 0.4], [-4.3 + i * 2.8, -end, 0.8 - i * 0.6], [-1.3 + i * 2.7, top, 0.2], [-1.6 + i * 2.8, -end, 0.4 - i * 0.2], 0.5, { dip: 0 }));
  return carveForm({
    K: 1.5, box: [-5.8, 5.8, -end - 0.6, 2, -2.4, 2.4], shapes, core: LINEN[1],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'knot') return linen(q, 0.12);
      const strip = floor((q.x + 4.6) / 2.4);
      const cut = frac((q.x + 4.6) / 2.4);
      if (low && (-q.y > [11, 15.4, 8.6, 13][strip & 3] - cut * 2 || cut < 0.2 + 0.16 * (strip & 1))) return 0;
      if (vnoise(q.x * 0.5, q.y * 0.3, low ? 3 : 8, 746) > 0.86) return 0;
      return cut < 0.24 ? LINEN[1] : LINEN[low && -q.y > 7 ? 2 : 3 + (vnoise(q.x * 0.2, q.y * 0.16, 1, 747) > 0.6 ? 1 : 0)];
    },
  });
};

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

const tail = () => carveForm({
  K, box: [-4.6, 4.6, -20, 3, -12, 3], blend: 1.6, core: PEAT[1],
  shapes: [path('hide', [[0, 0, 0.6], [0, -2, -3.6], [0, -6.4, -5.8]], 2.4, 1.5), ...[0, 1, 2, 3, 4, 5].map((i) => horn('lock', [cos(i * 2.1) * 1, -2.6 - i * 0.8, -4 - (i % 3) * 0.6], [cos(i * 2.1) * 0.16, -1, -0.3], 9.4 + (i % 3) * 1.8, 1.4, [0, 0, 0.8]))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? strand(q) : hide(q)),
});

let form = null;
export function morrowgauntForm() {
  return (form ||= joinForms([], 0.05, [
    ['chest', chest], ['rump', rump], ['neck', neck], ['nape', nape], ['head', head], ['jaw', jaw], ['earL', ear, { twin: 'earR' }], ['disc', disc], ['tail', tail], ['flapL', flap, { twin: 'flapR' }],
    ['armL', arm, { twin: 'armR' }], ['shinL', shin, { twin: 'shinR' }], ['hoofL', hoof(-STAG.sole), { twin: 'hoofR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hockbone, { twin: 'hockR' }], ['toesL', hoof(-STAG.pad), { twin: 'toesR' }],
    ['antlerL', antler, { twin: 'antlerR' }], ['blazeL', blaze, { twin: 'blazeR' }], ['lamp', lamp], ['clothL', shroud(false), { twin: 'clothR' }], ['ragL', shroud(true), { twin: 'ragR' }],
  ]));
}
