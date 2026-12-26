import { both, carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, ramp01, vnoise, web } from './giantForm.js';
import { BONE, BRONZE, FIRE, IRON, LINEN, PEAT, bone, bronze, fire, hide, iron, linen, lit, strand } from './barrowPaint.js';

/**
 * The Gloamhound, carved in pieces: a great running hound that was buried with its master. Deep in the chest, wasp-waisted
 * and long in the leg, the hide drawn tight on it and gone from its ribs, where the grave-fire burns; a bare skull with the
 * same fire in its eyes; bronze round its neck, with a lantern under the throat and the chain it broke; a rag of its
 * master's pall over its loins; and a tail that burns away at the end. One unit is 0.05 m; +z is the way it faces. Every
 * piece is carved about the joint it hangs from (src/entities/wolfRig.js, which moves it).
 */
const { sin, cos, abs, sqrt, atan2, hypot, PI } = Math;
const K = 2;

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const HOUND = {
  chest: [0, 24, 6], loin: [0, 0.7, -7.8], rump: [0, -0.5, -7], neck: [0, 3, 7], head: [0, 6.2, 6.2], jaw: [0, -1.1, 2.6], ear: [1.7, 2.4, -0.6], big: 1.2,
  hackle: [0, 4.9, 0], mane: [0, 4.4, 1.2],
  blade: [2.7, 0.6, 3.2], arm: [0.4, -3.8, 1.5], fore: 8.4, wrist: 10.6, thigh: [2.6, -0.6, -2.8], shank: 9.2, hock: 10.6, toes: [0, -6, 2.4],
  tail: [0, 1.6, -6.2], tails: [5.6, 6.4, 6.4], paw: 2.8, pad: 1.2,
  // Where its feet belong as it stands (how far out, how far forward), how far down it lies, and how high its spine is on its side.
  under: [[0.8, 10.4], [0.96, -15.8]], lie: 9, flat: 11,
  // What swings on it: the lantern under its collar, the broken chain at the side of it, and the two halves of the rag.
  lamp: [0, -1.7, 4.5], chain: [3.3, 0.6, 3], link: 3.9, pall: [2.3, 3, 0.4],
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** The hole in its side: how far a point is outside it, ragged along its edge. */
const HOLE = [0, -1.5, -2.7];
const wound = {
  d: (x, y, z) => (sqrt(((y - HOLE[1]) / 5.2) ** 2 + ((z - HOLE[2]) / 5.3) ** 2) - 1) * 4.6 + (vnoise(y * 0.55, z * 0.55, x > 0 ? 5 : 9, 601) - 0.5) * 1.5,
};
/** How bright the fire is where a point lies inside it. */
const near = (x, y, z) => 1.15 - hypot(x * 1.1, (y + 1) * 0.5, (z + 2.6) * 0.52) * 0.3;

const chest = () => {
  const ribs = [];
  for (let i = 0; i < 6; i++) {
    const z = -7.3 + i * 1.95;
    const w = [0.8, 0.92, 1, 1, 0.97, 0.92][i];
    ribs.push(pair(path('rib', [[0.6, 4.4, z + 0.9], [2.9 * w, 3.5, z + 0.4], [4.2 * w, 0.2, z - 0.4], [3.7 * w, -4.2, z], [1.1, -7.2, z + 1.4]], 0.56, 0.46, { hard: true })));
  }
  const flames = [[0, -4.4, -2.2, 0, 1, 0, 6.6, 1.25], [0.5, -4.6, 0.2, 0.1, 1, 0.12, 5, 1], [-0.5, -4.4, -4.6, -0.1, 1, -0.1, 5.2, 1], [1, -3.8, -3.4, 0.4, 1, 0, 4, 0.8], [-1, -4, -0.8, -0.4, 1, 0, 4.2, 0.8]];
  const hair = [];
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) hair.push(horn('lock', [s * (0.7 + (i & 1) * 0.7), -6.4 + i * 0.9, 5.4 + i * 1.3], [s * 0.12, -1, -0.16 - (i % 3) * 0.1], 3.3 + ((i * 7 + (s > 0 ? 3 : 0)) % 4) * 0.5, 0.8, [0, 0, -0.5]));
  return carveForm({
    K, box: [-6, 6, -11, 6.6, -10.4, 12], blend: 1.8, core: PEAT[1],
    shapes: [
      less(loft('hide', 'z', [[-9.2, 0, 0.3, 2.9, 4, 4], [-6, 0, 0.1, 3.5, 4.5, 6.4], [-2, 0, 0, 4, 4.8, 8], [2, 0, 0, 4.1, 5, 8.4], [5.5, 0, 0.2, 3.7, 4.8, 7.6], [8.4, 0, 0.9, 2.9, 4.2, 5.8], [10.6, 0, 1.6, 2, 3, 3.6]]), wound),
      // The breastbone, and the fire on it.
      path('rib', [[0, -7.4, 4], [0, -7.9, -1], [0, -6.4, -8]], 0.8, 0.6, { hard: true }),
      ell('fire', [0, -4, -2.6], [1.5, 1.7, 3.4], { hard: true }),
      ...flames.map(([x, y, z, a, b, c, len, r]) => horn('fire', [x, y, z], [a, b, c], len, r, [0, 0, -0.8])),
      ...ribs, ...hair,
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'fire') return fire(q, clamp01((y + 5.4) / 7.4) * 0.86 + (vnoise(x, y * 0.6, z, 605) - 0.5) * 0.3);
      const inside = y < 4 && y > -7.4 && q.nx * x < -0.12 * abs(x);
      if (tag === 'rib') return inside ? lit(q, near(x, y, z)) : bone(q, z > 3 || z < -7 ? -0.1 : 0.04, false);
      if (tag === 'lock') return strand(q);
      const edge = wound.d(x, y, z);
      if (edge < 0.7 && y < 4) return lit(q, inside || edge < 0.3 ? near(x, y, z) : 0);
      return hide(q, edge < 1.5 && y < 3.6 ? 1 : 0);
    },
  });
};

/** Its waist: hardly more than the backbone and what hangs from it, with the rag tied over it. */
const loin = () => {
  const knobs = [];
  for (let i = 0; i < 6; i++) knobs.push(horn('bone', [0, 3.1 + sin((i / 5) * PI) * 0.4, 4 - i * 2.2], [0, 1, -0.4], 2, 0.72));
  const hair = [];
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) hair.push(horn('lock', [s * (0.9 + (i & 1) * 0.4), -2 - i * 0.05, 2.6 - i * 2.3], [s * 0.1, -1, -0.3], 2.6 + ((i * 5 + (s > 0 ? 2 : 0)) % 3) * 0.6, 0.7, [0, 0, -0.4]));
  return carveForm({
    K, box: [-4.6, 4.6, -6.4, 6, -8.6, 6], blend: 1.4, core: PEAT[1],
    shapes: [
      loft('hide', 'z', [[-8, 0, 0, 2.8, 3.5, 3], [-4, 0, 0.1, 2.6, 3.4, 2.7], [0, 0, 0.1, 2.6, 3.4, 2.9], [3, 0, -0.1, 2.8, 3.5, 3.7], [5.4, 0, -0.2, 2.6, 3.4, 3.9]]),
      ...both((s) => [0, 1].map((i) => path('rib', [[s * 1.4, 2.8, 3.4 - i * 1.9], [s * 2.75, 1, 2.6 - i * 1.9], [s * 2.4, -1.2 - (1 - i), 2.4 - i * 1.9]], 0.5, 0.36, { hard: true }))),
      loft('pall', 'z', [[-3.6, 0, 0.2, 3, 3.9, 0.6], [0.4, 0, 0.2, 3, 3.9, 0.6], [3.6, 0, 0.1, 3.1, 3.9, 0.6]], { hard: true }),
      ...knobs, ...hair,
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'bone') return bone(q, 0.06, false);
      if (tag === 'rib') return bone(q, -0.06, false);
      if (tag === 'lock') return strand(q);
      if (tag === 'pall') return pall(q, min0(3.6 - z, z + 3.6));
      return hide(q, y > 2.4 && abs(x) < 1.4 ? 1 : 0);
    },
  });
};
const min0 = (a, b) => (a < b ? a : b);
/** The rag: grey linen with a band of bronze thread along its hem. `edge` is how far from the hem. */
const pall = (q, edge) => (edge < 0.5 ? (q.d > 0 ? 0 : LINEN[0]) : edge > 1 && edge < 1.6 ? (q.d > 0 ? 0 : BRONZE[q.ny > 0.2 ? 3 : 2]) : linen(q, (vnoise(q.x * 0.3, q.y * 0.16, q.z * 0.9, 606) - 0.5) * 0.5));

const rump = () => {
  const knobs = [];
  for (let i = 0; i < 4; i++) knobs.push(horn('bone', [0, 3.2 - i * 0.24, 2.2 - i * 2.2], [0, 1, -0.5], 1.7, 0.66));
  return carveForm({
    K, box: [-4.8, 4.8, -5.6, 6, -9, 6], blend: 1.8, core: PEAT[1],
    shapes: [
      loft('hide', 'z', [[-7.8, 0, 0.9, 1, 1.4, 1.5], [-6, 0, 0.5, 2.1, 2.7, 3], [-3, 0, 0.1, 3.1, 3.7, 4], [0, 0, 0, 3.2, 3.8, 3.7], [3.4, 0, 0, 2.9, 3.6, 3.2], [5.6, 0, 0, 2.5, 3.3, 2.8]]),
      // The points of its hips, through the hide.
      pair(ell('bone', [2.2, 2.9, 0.4], [1, 1.1, 2.1], { hard: true, rot: [-0.3, 0, -0.5] })), pair(ell('bone', [1.7, 1.6, -5.9], [0.8, 0.9, 1.1], { hard: true })),
      ...knobs,
    ],
    paint: (q) => (q.tag === 'bone' ? bone(q, 0.04, false) : hide(q, q.y > 2.6 && abs(q.x) < 1.2 ? 1 : 0)),
  });
};

/* ------------------------------------------------------------ the legs (the left ones) ------------------------------------------------------------ */

/** The shoulder: the blade bare along its ridge, the muscle under it wasted to a cord. */
const blade = () => carveForm({
  K, box: [-3, 3.4, -8.4, 7, -5, 5.4], blend: 1.6, core: PEAT[1],
  shapes: [
    ell('hide', [-0.6, 1.2, -0.7], [1.7, 4.7, 3.1], { rot: [-0.36, 0, 0.16] }),
    ell('hide', [0.3, -1.9, 1], [2, 4.2, 3]), ell('hide', [0.3, -4.7, 1], [1.8, 2.7, 2.4]),
    path('bone', [[0.1, 5.2, -2.6], [1.1, 2.6, -1.1], [1.7, -0.6, 0.6]], 0.8, 0.5, { hard: true }),
  ],
  paint: (q) => (q.tag === 'bone' ? bone(q, 0.02, false) : hide(q, q.crease > 0.7 && q.nx > 0.3 ? 1 : 0)),
});

/** A leg's piece, hanging straight down from its joint: hide as far as `bare`, and torn there; bone, sinew and wrappings below. */
const limb = (rows, box, { extra = [], bare = -99, more = 0, blend = 1.1, wrap = null } = {}) => () => carveForm({
  K, box, blend, core: BONE[1],
  shapes: [less(loft('hide', 'y', rows), { d: (x, y, z) => y - bare - (vnoise(x * 0.7, z * 0.7, 3, 632) - 0.5) * 3.4 }), ...extra],
  paint(q) {
    if (q.tag === 'hide') return hide(q, 0, more);
    if (q.tag === 'lock') return strand(q);
    if (q.tag === 'cuff') return bronze(q);
    if (q.tag === 'sinew') return q.d > 0 ? 0 : PEAT[3];
    if (q.tag === 'wrap') {
      if (q.d > 0) return 0;
      const turn = (q.y + atan2(q.x, q.z) * 0.36) / 1.35;
      return turn - Math.floor(turn) < 0.38 ? LINEN[1] : LINEN[wrap ?? 3];
    }
    return bone(q, 0.02, false);
  },
});
const arm = limb([[-9.6, 0, 0, 1.35, 1.6, 1.7], [-6.4, 0, 0, 1.6, 2, 2], [-2.6, 0, 0.1, 1.9, 2.5, 2.4], [0.4, 0, 0, 2, 2.7, 2.6], [2.4, 0, 0, 1.5, 1.9, 2]], [-2.8, 2.8, -12.4, 3, -4.6, 3.4], {
  extra: [...[0, 1, 2].map((i) => horn('lock', [0.3 - i * 0.3, -6 - i * 1.1, -1.4], [0, -1, -0.5], 3 + (i & 1), 0.72, [0, 0, -0.5]))],
});
const foreleg = limb([[-7, 0, -0.1, 1, 1.05, 1.2], [-3.6, 0, -0.1, 1.3, 1.4, 1.6], [-1, 0, -0.1, 1.6, 1.7, 2.1], [0.8, 0, -0.2, 1.5, 1.5, 2.1], [1.9, 0, -0.4, 1, 1, 1.5]], [-2.6, 2.6, -12, 2.4, -3.2, 2.8], {
  bare: -4.4, more: -0.04,
  extra: [
    path('bone', [[0, -3, 0.45], [0, -9.8, 0.35]], 0.74, 0.8, { hard: true }), path('bone', [[0, -2.6, -1.2], [0, -9.8, -0.75]], 0.6, 0.5, { hard: true }),
    path('wrap', [[0, -6.6, -0.1], [0, -8.4, -0.1]], 1.38, 1.38, { hard: true }), lathe('cuff', [0, -9.1, -0.05], [[0, 1.5], [0.5, 1.85], [1.4, 1.85], [1.9, 1.5]]),
    ell('hide', [0, -11, 0.1], [1.2, 1, 1.3]), ell('bone', [0, 0, -2], [0.8, 1, 0.8], { hard: true }),
  ],
});
const thigh = limb([[-10, 0, 0.1, 1.4, 1.7, 1.7], [-7, 0, 0.3, 1.8, 2.4, 2.3], [-3.6, 0, 0.2, 2.3, 3.4, 3.3], [-0.4, 0, 0, 2.4, 3.7, 3.7], [1.8, 0, 0, 1.9, 2.9, 3], [3.2, 0, 0, 1, 1.7, 1.8]], [-3.2, 3.2, -10.8, 4, -5.8, 4.8], {
  extra: [ell('hide', [0, -5, -2.2], [1.3, 3.4, 1.6]), ell('bone', [0, -9.2, 1.4], [1, 1.2, 0.9], { hard: true }), ...[0, 1, 2].map((i) => horn('lock', [0.4 - i * 0.4, -4.6 - i * 1.5, -3.2 + i * 0.5], [0, -1, -0.55], 3 + (i & 1), 0.72, [0, 0, -0.4]))],
});
const shank = limb([[-7.4, 0, -0.3, 0.95, 1, 1.2], [-4, 0, -0.3, 1.3, 1.5, 1.9], [-0.8, 0, 0, 1.7, 1.9, 2.1], [1.6, 0, 0.2, 1.5, 1.5, 1.5]], [-2.3, 2.3, -12, 2.4, -3, 2.6], {
  bare: -5.2, more: -0.04,
  extra: [path('bone', [[0, -3.6, 0.2], [0, -10.4, -0.1]], 0.78, 0.84, { hard: true }), path('sinew', [[0, -4, -1.7], [0, -10.6, -1.3]], 0.5, 0.42, { hard: true }), ell('bone', [0, -10.6, -0.3], [1, 1.1, 1.2], { hard: true })],
});
const hock = limb([[-7, 0, 2.5, 1.1, 1.1, 1.1], [-5.4, 0, 2.2, 1.1, 1.1, 1.1]], [-2.2, 2.2, -7.2, 1.8, -2.4, 4.6], {
  blend: 0.8,
  extra: [
    path('bone', [[0, 0, -0.2], [0, -2.8, 0.8], [0, -5.6, 2.2]], 0.94, 0.9, { hard: true }), path('bone', [[0, 0.8, -1.4], [0, -1, -0.5]], 0.7, 0.6, { hard: true }),
    path('wrap', [[0, -1.8, 0.45], [0, -2.9, 0.86]], 1.3, 1.3, { hard: true }), path('cuff', [[0, -3.9, 1.3], [0, -4.6, 1.62]], 1.5, 1.5, { hard: true }),
  ],
});

/** A paw: long-toed and splayed, the claws shod in bronze. `y0` is where the ground is. */
const pad = (y0, z0, big) => {
  const toe = [-1.3, -0.45, 0.45, 1.3];
  return [
    ell('hide', [0, y0 + 1.1 * big, z0 + 0.2], [1.6 * big, 1.1 * big, 1.9 * big]),
    ...toe.map((x, i) => path('hide', [[x * 0.7 * big, y0 + 1.3 * big, z0 + 0.8 * big], [x * big, y0 + 1.35 * big, z0 + (i % 3 ? 2.3 : 1.7) * big], [x * 1.1 * big, y0 + 0.7 * big, z0 + (i % 3 ? 3.3 : 2.6) * big]], 0.62 * big, 0.55 * big, { hard: true })),
    ...toe.map((x, i) => path('claw', [[x * 1.1 * big, y0 + 0.9 * big, z0 + (i % 3 ? 3.5 : 2.8) * big], [x * 1.2 * big, y0 + 0.36, z0 + (i % 3 ? 5 : 4.2) * big]], 0.46, 0.2, { hard: true })),
  ];
};
const padPaint = (y0) => (q) => {
  if (q.y < y0 || q.d > 0) return 0;
  if (q.tag === 'claw') return BRONZE[q.ny > 0.1 ? 4 : 2];
  return hide(q, 0, 0.02 - (q.crease > 0.8 ? 0.2 : 0));
};
const paw = () => carveForm({
  K: 2.2, box: [-2.9, 2.9, -HOUND.paw, 1.7, -2.4, 6.8], blend: 0.7, core: PEAT[1],
  shapes: [path('hide', [[0, 0.3, 0], [0, -1.3, 0.4]], 1.15, 1.25), ...pad(-HOUND.paw, 0.5, 1.16)], paint: padPaint(-HOUND.paw),
});
const toes = () => carveForm({
  K: 2.2, box: [-2.7, 2.7, -HOUND.pad, 1.7, -2, 6.4], blend: 0.7, core: PEAT[1],
  shapes: [ell('hide', [0, 0, 0], [1.15, 1.2, 1.3]), ...pad(-HOUND.pad, 0, 1.06)], paint: padPaint(-HOUND.pad),
});

/* ------------------------------------------------------------ its neck, and what is on it ------------------------------------------------------------ */

/** The collar: where it is, and which way its neck goes through it. */
const RING = [0, 1.5, 2.5];
const RUN = [0, 0.62, 0.785];
const UP = [0, 0.785, -0.62];
const collar = (r, wide, thick) => ({
  tag: 'collar', hard: true,
  d(x, y, z) {
    const [b, e] = [y - RING[1], z - RING[2]];
    const along = b * RUN[1] + e * RUN[2];
    const v = (b * UP[1] + e * UP[2]) / 1.12;
    return Math.max(abs(sqrt(x * x + v * v) - r) - thick, abs(along) - wide);
  },
});
const neck = () => {
  const studs = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2 + PI / 9;
    if (cos(a) < -0.8) continue;
    const o = [sin(a), cos(a) * UP[1], cos(a) * UP[2]];
    studs.push(horn('stud', RING.map((v, j) => v + o[j] * 3.6), o, 2.1, 0.8));
  }
  // Its mane: in long wet points down both sides of the crest and under its throat.
  const mane = [];
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) mane.push(horn('lock', [s * (1.6 + (i & 1) * 0.7), 6.8 - i * 1.25, 3.4 - i * 1.5], [s * (0.5 + (i & 1) * 0.25), -0.5, -1], 4.2 + ((i * 3 + (s > 0 ? 1 : 0)) % 3) * 0.6, 0.95, [0, -1.2, 0]));
    for (let i = 0; i < 3; i++) mane.push(horn('lock', [s * (0.8 + i * 0.5), -3.2 + i * 0.9, 0.6 + i * 0.3], [s * 0.2, -1, -0.1], 3.8 + ((i + (s > 0 ? 1 : 0)) % 2), 0.85, [0, 0, -0.6]));
  }
  return carveForm({
    K, box: [-6.8, 6.8, -9, 9.6, -7.6, 9], blend: 1.4, core: PEAT[1],
    shapes: [path('hide', [[0, -1.8, -4.6], [0, 0, 0], [0, 3, 3.8], [0, 6, 6.4]], 4.4, 2.1, { flat: 0.8 }), collar(3.3, 1.05, 0.62), ...studs, ...mane],
    paint(q) {
      if (q.tag === 'collar') return bronze(q, 0.06);
      if (q.tag === 'stud') return q.d > 0 ? 0 : BRONZE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 4 : 2];
      return q.tag === 'lock' ? strand(q) : hide(q);
    },
  });
};

/** The hair along its spine, that it puts up when it means it: thin points like thorns, ashen at their tips. */
const crest = (len, n, tall) => () => {
  const hair = [];
  for (let i = 0; i < n; i++) {
    const z = len * (0.5 - i / (n - 1));
    const up = tall * (0.7 + 0.3 * sin((i / (n - 1)) * PI));
    hair.push(horn('lock', [i & 1 ? 0.7 : -0.7, -1, z], [i & 1 ? 0.16 : -0.16, 1, -0.7], up * (1 + (i % 3) * 0.14), 0.86, [0, 0, -0.6]));
  }
  return carveForm({ K, box: [-2.6, 2.6, -2.4, tall + 2, -len / 2 - tall - 1.4, len / 2 + 1.6], core: PEAT[1], shapes: hair, paint: (q) => strand(q, 0.56) });
};

/** The lantern: a cage of green bronze round a flame, on two links. */
const lamp = () => carveForm({
  K, box: [-2.4, 2.4, -7.6, 1, -2.4, 2.4], core: BRONZE[1],
  shapes: [
    ell('iron', [0, -0.3, 0], [0.4, 1.1, 0.95], { hard: true }), ell('iron', [0, -1.6, 0], [0.95, 1, 0.4], { hard: true }),
    lathe('bronze', [0, -2.2, 0], [[0, 0.3], [0.6, 1], [1.1, 1.9], [1.5, 1.9]]), lathe('bronze', [0, -5.7, 0], [[0, 1.9], [0.5, 1.9], [0.9, 1], [1.5, 0.3]]),
    ...both((s) => [path('bronze', [[s * 1.2, -3.4, 1.2], [s * 1.2, -6, 1.2]], 0.36, 0.36, { hard: true }), path('bronze', [[s * 1.2, -3.4, -1.2], [s * 1.2, -6, -1.2]], 0.36, 0.36, { hard: true })]),
    lathe('fire', [0, -3.6, 0], [[0, 0.5], [0.9, 1.05], [2.1, 1.2]]),
  ],
  paint: (q) => (q.tag === 'fire' ? fire(q, ramp01(-5.6, -3.4, q.y) * 0.6) : q.tag === 'iron' ? iron(q) : bronze(q, 0.04)),
});
/** A length of its chain; the last ends in the link that gave. */
const chain = (last) => () => {
  const [half, shapes] = [HOUND.link / 2, []];
  for (const i of [0, 1]) {
    const link = hoop('iron', [0, -half * (i + 0.5), 0], 0.72, 0.36, i ? 'x' : 'z', { sq: 1.42 });
    shapes.push(last && i ? less(link, ell('gap', [0, -HOUND.link, 0.7], [1, 1, 0.8])) : link);
  }
  return carveForm({ K: 2.2, box: [-1.4, 1.4, -HOUND.link - 0.6, 0.6, -1.4, 1.4], core: IRON[1], shapes, paint: iron });
};

/** One half of the rag, hanging from beside its spine: torn to strips, no two of them the same length. */
const rag = (s) => () => {
  const cloth = web('pall', [0.2 * s, 0.7, 3.4], [1 * s, -9.6, 3.2], [0.2 * s, 0.7, -3.4], [1 * s, -9.6, -4.6], 0.42, { dip: 0 });
  return carveForm({
    K, box: [-2, 2, -10.4, 1.4, -5.4, 4.4], core: LINEN[1], shapes: [cloth],
    paint(q) {
      if (q.d > 0) return 0;
      const strip = Math.floor((q.z + 5) / 1.9);
      const cut = (q.z + 5) / 1.9 - strip;
      const long = [7, 9.2, 6, 9.8, 7.8][(strip + (s > 0 ? 0 : 2)) % 5] + (cut - 0.5) * 1.1;
      const down = 0.7 - q.y;
      if (down > long || (down > 2.6 + (strip % 2) && cut < 0.3)) return 0;
      return pall(q, long - down);
    },
  });
};

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const EYE = [1.75, 1.35, 3.6];
const head = () => {
  const teeth = [];
  for (let i = 0; i < 6; i++) teeth.push(pair(path('tooth', [[1.5 - i * 0.09, -0.6, 4.6 + i * 0.95], [1.52 - i * 0.09, -1.7 - (i === 2 ? 0.5 : 0), 4.65 + i * 0.95]], 0.4, 0.14, { hard: true })));
  const hair = [];
  for (let i = 0; i < 4; i++) hair.push(horn('lock', [1.9 - i * 0.12, 1.2 - i * 1.05, 0.2 - i * 0.1], [0.5, -0.45, -1], 3.6 + (i % 2) * 0.8, 0.86, [0, -0.6, 0]));
  const orbit = pair(ell('hole', [2.2, 1.3, 3.7], [1.35, 1.12, 1.3]));
  const nose = ell('hole', [0, 1.05, 12.5], [0.5, 0.46, 1.4]);
  const cheekGap = pair(ell('hole', [2, -0.5, 2.4], [0.8, 0.9, 1.7]));
  return carveEven({
    K: 2.4, box: [-5, 5, -4.6, 5.6, -5.4, 13], blend: 0.9, core: BONE[1],
    shapes: [
      less(ell('skull', [0, 1.2, 1], [2.5, 2.3, 3.2]), orbit, cheekGap), less(ell('skull', [0, 1.5, 3.4], [2.1, 1.6, 2.1]), orbit),
      less(path('skull', [[0, 0.8, 4.4], [0, 0.5, 8], [0, 0.35, 11.4]], 1.75, 1.16, { flat: 0.94 }), orbit, nose),
      path('skull', [[0, 2.3, 4], [0, 1.5, 7], [0, 1.15, 10.4]], 0.7, 0.45),
      // The brow over the eye and the arch of the cheek under it.
      pair(path('arch', [[0.9, 2.5, 4.7], [2, 2.5, 3.9], [2.6, 1.8, 2.3]], 0.5, 0.42, { hard: true })), pair(path('arch', [[2.2, -0.2, 0.2], [2.85, -0.15, 2.4], [2.3, -0.1, 4.2], [1.5, 0, 6]], 0.52, 0.42, { hard: true })),
      pair(ell('eye', [1.72, 1.35, 3.7], [0.72, 0.66, 0.8], { hard: true })),
      pair(horn('flame', [2.35, 1.7, 3.3], [0.34, 0.6, -1], 3.6, 0.62, [0.1, 0.9, 0])),
      // Its fangs, and the rest of its teeth.
      pair(path('tooth', [[1.02, -0.5, 10.2], [1.12, -2, 10.5], [0.98, -3.3, 10.1]], 0.58, 0.16, { hard: true })), pair(path('tooth', [[0.4, -0.5, 11.6], [0.42, -1.4, 11.8]], 0.3, 0.14, { hard: true })),
      ...teeth, ...hair.map((h) => pair(h)),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z, tag } = q;
      if (q.d > 0) return 0;
      if (tag === 'eye') return hypot(x - EYE[0], (y - EYE[1]) * 1.1, z - 4) < 0.62 ? FIRE[5] : FIRE[3];
      if (tag === 'flame') return fire(q, 0.24 + q.shape.along(x, y, z) * 0.76);
      if (tag === 'tooth') return BONE[q.y < -1.1 ? 5 : 4];
      if (tag === 'lock') return strand(q);
      // The hide has shrunk back from its face as far as its brow; under it, in the holes of the skull, there is light.
      const back = 1.4 + vnoise(x * 0.9, y * 0.7, 4, 622) * 2 - (y < 0 ? 0.9 : 0);
      if (tag === 'skull' && z < back) return hide(q, back - z < 0.55 ? 1 : 0);
      if (orbit.d(x, y, z) < 0.3) return lit(q, 0.86 - hypot(x - EYE[0], y - EYE[1]) * 0.4);
      if (nose.d(x, y, z) < 0.12) return 0x0a0806;
      if (y < -0.5 && q.ny < -0.5 && x < 1.2) return lit(q, 0.7 - z * 0.05);
      // The barrow mark, burning on its brow.
      if (z > 2.2 && z < 5.6 && y > 1.5 && q.ny > 0.2 && (x < 0.24 || (abs(z - 4.4) < 0.24 && x < 0.9))) return FIRE[z > 4.8 ? 2 : 3];
      return bone(q, tag === 'arch' ? 0.08 : 0.02);
    },
  });
};

const jaw = () => carveEven({
  K: 2.4, box: [-3, 3, -2.8, 2.6, -2.4, 9.4], blend: 0.6, core: BONE[1],
  shapes: [
    pair(path('bone', [[1.9, 0.7, -1], [1.75, -0.6, 1.4], [1.1, -0.75, 5], [0.45, -0.5, 8.3]], 0.78, 0.6, { hard: true })), ell('bone', [0, -0.5, 8.1], [0.9, 0.62, 0.9], { hard: true }),
    path('tongue', [[0, -0.3, 0.6], [0, -0.1, 3.6], [0, 0, 6.2]], 0.85, 0.3, { hard: true, flat: 1.1 }),
    pair(path('tooth', [[0.72, -0.2, 7.8], [0.86, 1.1, 8.1], [0.76, 2, 7.8]], 0.44, 0.14, { hard: true })),
    ...[0, 1, 2, 3].map((i) => pair(path('tooth', [[1.5 - i * 0.16, -0.3, 2.6 + i * 1.1], [1.52 - i * 0.16, 0.75, 2.6 + i * 1.1]], 0.38, 0.14, { hard: true }))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return BONE[5];
    if (q.tag === 'tongue') return fire(q, 0.1 + q.shape.along(q.x, q.y, q.z) * 0.8);
    return q.nx * q.x < -0.1 && q.y > -1 ? lit(q, 0.62 - q.z * 0.06) : bone(q, -0.04, false);
  },
});

/** An ear: long, thin and torn, laid back. The left one. */
const ear = () => {
  const sheet = loft('hide', 'y', [[-1.2, 0, 0, 1.3, 0.7, 0.9], [0.8, 0.2, 0, 1.75, 0.46, 0.6], [2.6, 0.5, -0.2, 1.6, 0.36, 0.42], [4.2, 0.9, -0.5, 1, 0.3, 0.34], [5.4, 1.2, -0.8, 0.3, 0.24, 0.24]]);
  return carveForm({
    K: 2.4, box: [-2, 3, -1.6, 6.2, -1.8, 1.2], blend: 0.4, core: PEAT[1],
    shapes: [less(sheet, ell('hole', [2.5, 2.4, 0], [1, 0.62, 2]), ell('hole', [-0.6, 3.7, 0], [0.8, 0.5, 2]), ell('hole', [2.3, 4, 0], [0.6, 0.4, 2]))],
    paint(q) {
      const mid = abs(q.x - 0.1 - Math.max(0, q.y) * 0.16);
      if (q.nz > 0.3 && mid < 0.8 && q.y > -0.4 && q.y < 3.6) return q.d > -0.12 ? 0 : mid < 0.4 ? 0x15100e : 0x2c241f;
      return hide(q, mid > 1.1 || q.y > 4.6 ? 1 : 0);
    },
  });
};

/* ------------------------------------------------------------ its tail ------------------------------------------------------------ */

const [A, B, C] = HOUND.tails;
const tailA = () => carveForm({
  K, box: [-2.4, 2.4, -4.2, 2.4, -A - 2, 1.8], blend: 0.9, core: PEAT[1],
  shapes: [path('hide', [[0, 0, 1], [0, 0, -A - 0.6]], 1.55, 1.1), ...[0, 1, 2].map((i) => horn('lock', [i & 1 ? 0.5 : -0.4, -0.5, -0.6 - i * 1.9], [0, -0.7, -1], 3.2, 0.72, [0, -0.5, 0]))],
  paint: (q) => (q.tag === 'lock' ? strand(q) : hide(q, q.ny > 0.8 ? 1 : 0)),
});
/** Past the hide there is only the bone of it. */
const tailB = () => carveForm({
  K, box: [-1.8, 1.8, -2, 2, -B - 1.4, 1.6], blend: 0.5, core: BONE[1],
  shapes: [
    path('hide', [[0, 0, 0.8], [0, 0, -1.6]], 1.1, 0.7), path('bone', [[0, 0, 0], [0, 0, -B - 0.4]], 0.46, 0.4, { hard: true }),
    ...[0, 1, 2, 3].map((i) => ell('knob', [0, 0.1, -1.5 - i * 1.6], [1 - i * 0.08, 1.05 - i * 0.08, 0.62], { hard: true })),
  ],
  paint: (q) => (q.tag === 'hide' ? hide(q) : bone(q, q.tag === 'knob' ? 0.06 : -0.2, false)),
});
/** And past the bone, fire. */
const tailC = () => carveForm({
  K, box: [-3, 3, -3, 3.6, -C - 6, 1.8], blend: 0.5, core: 0x3cff8a,
  shapes: [
    ...[[0, 0, 0, 0.2, 11, 1.5], [0.5, 0.7, 0.16, 0.34, 8.6, 1.15], [-0.6, 0.4, -0.2, 0.14, 9.4, 1.1], [0.4, -0.7, 0.12, -0.16, 8, 1], [-0.4, -0.5, -0.1, -0.2, 6.6, 0.95]]
      .map(([x, y, a, b, len, r]) => horn('flame', [x, y, 0.4], [a, b, -1], len, r, [0, 0.7, 0])),
  ],
  paint: (q) => fire(q, 0.2 + ramp01(0.4, -C - 4, q.z) * 0.86),
});

/** Its head was carved at the size it had in life; here it is bigger, to be seen from a hunter's height. */
const big = (part) => () => {
  const m = part();
  return { ...m, res: m.res / HOUND.big };
};

let form = null;
export function gloamhoundForm() {
  return (form ||= joinForms([], 0.05, [
    ['chest', chest], ['loin', loin], ['rump', rump], ['neck', neck], ['head', big(head)], ['jaw', big(jaw)], ['earL', big(ear), { twin: 'earR' }],
    ['hackle', crest(12, 8, 3.2)], ['mane', crest(7, 5, 3.2)],
    ['bladeL', blade, { twin: 'bladeR' }], ['armL', arm, { twin: 'armR' }], ['foreL', foreleg, { twin: 'foreR' }], ['pawL', paw, { twin: 'pawR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['toesL', toes, { twin: 'toesR' }],
    ['tailA', tailA], ['tailB', tailB], ['tailC', tailC],
    ['lamp', lamp], ['chain', chain(false)], ['chainEnd', chain(true)], ['pallL', rag(1)], ['pallR', rag(-1)],
  ]));
}
