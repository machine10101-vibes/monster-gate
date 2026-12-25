import { carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { fur, tuft } from './coat.js';
import { GLOW } from './piratePaint.js';

/**
 * The Grizzly Bear, carved in pieces: a hill of muscle over its shoulders that stands above everything else on it, a
 * barrel of a body with long hair swinging under it, legs like tree trunks, five ivory claws as long as a hand on each
 * foot, and a broad dished face that something once laid open: one eye is blind and one ear torn. One unit is 0.05 m;
 * +z is the way it faces. Every piece is carved about the joint it hangs from (src/entities/grizzly.js) and painted by
 * where it lies on the whole bear: silver over the hump and back, near black down the legs.
 */
const { sin, cos, abs, sqrt, atan2, hypot, max } = Math;
const K = 1.72;

const BROWN = [0x1a110a, 0x2c1e13, 0x432e1d, 0x5b412a, 0x745638, 0x8f6e4c];
const DARK = [0x0d0905, 0x19110a, 0x271a10, 0x382618, 0x4c3624];
const SILVER = [0x5c4932, 0x82694a, 0xa78e69, 0xcab490, 0xe9dabb];
const TAN = [0x4f3723, 0x775636, 0x9c764e, 0xbe996c, 0xdcbf94];
const RAMPS = { brown: BROWN, dark: DARK, silver: SILVER, tan: TAN };
const SCAR = [0x26110f, 0x43211d, 0x633a33, 0x86594c];
const NOSE = [0x050404, 0x100c0c, 0x201a1a, 0x443a39];
const MOUTH = [0x1f080c, 0x43131a, 0x702531, 0x9a4450];
const TONGUE = [0x5b232c, 0x8a3a45, 0xb35863, 0xd17d85];
const TOOTH = [0x8c7448, 0xc6b181, 0xeadcb4, 0xfff8e0];
const CLAW = [0x3a2c1d, 0x7a6344, 0xb39b72, 0xdccba5, 0xf6ecd0];

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const GRIZ = {
  chest: [0, 26.4, 9], loin: [0, -0.6, -11], rump: [0, -0.6, -10], neck: [0, 1.4, 10.2], head: [0, 0.8, 7.4], jaw: [0, -1.5, 3.2], ear: [3.9, 4.3, 0.2], big: 1.3,
  blade: [6.4, 0.6, 3.6], arm: [1, -4.4, 1.2], fore: 9.3, wrist: 10.4, thigh: [5.2, -1.4, -4.4], shank: 11, hock: 11.2, paw: 3.6, sole: 3.4,
};
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const CHEST = GRIZ.chest;
const LOIN = add(CHEST, GRIZ.loin);
const RUMP = add(LOIN, GRIZ.rump);
const BLADE = add(CHEST, GRIZ.blade);
const NECK = add(CHEST, GRIZ.neck);

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.52, top: 0.24, fold: 0.3, mottle: 0.14, size: 2.8, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** The coat at a point, lying `run` back and `round` across: `grey` is how much of it is silver at the ends of the hair. */
function pelt(q, kind, run, round, { size = 3, wide = 1.3, lip = 0.7, more = 0, grey = 0 } = {}) {
  const f = tuft(run / size, round / wide, 6);
  const hue = grey > 0 && f.id < grey && f.at > 0.62 - grey * 0.34 ? 'silver' : kind;
  return fur(q, run, round, { ramp: RAMPS[hue], size, wide, lip, seed: 6, tip: 0.12, light: { base: 0.48, top: 0.28, fold: 0.3, mottle: 0.16 }, more: more + (hue === 'silver' ? -0.06 : 0) });
}

/** The long hair that hangs off it: one point of it, dark at the root and pale at the end. */
const shagPaint = (q, dark = 0) => {
  if (q.d > 0) return 0;
  const at = q.shape.along(q.x, q.y, q.z);
  return toneAt(dark > 0.5 ? DARK : BROWN, clamp01(0.16 + at * 0.44 + q.ny * 0.16 + q.nx * 0.1 - q.crease * 0.2 + (vnoise(q.x, q.y, q.z, 3) - 0.5) * 0.2));
};

/** The body: silver on the hump and along the back, brown flanks, dark beneath. */
const trunk = (at) => (q) => {
  if (q.tag === 'shag') return shagPaint(q);
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const round = atan2(abs(x), y - 26);
  const run = 70 - z + (y < 26 ? (26 - y) * 0.7 : 0);
  const patch = (vnoise(z * 0.14, round * 1.2, x > 0 ? 3 : 8, 21) - 0.5) * 0.5;
  const hump = Math.exp(-(((z - 8) / 7) ** 2)) * ramp01(1.5, 0.3, round);
  const grey = clamp01(ramp01(1.5, 0.1, round) * 0.4 + hump * 0.44 + patch);
  const kind = round > 2.2 + patch ? 'dark' : 'brown';
  return pelt(q, kind, run, round * 9, { grey, more: kind === 'brown' ? 0.02 - ramp01(1.2, 2.2, round) * 0.14 : 0.1 });
};
/** Hair hanging from under it: `n` points a side from z0 back to z1, at x and y. */
const fringe = (n, z0, z1, x, y, len) => Array.from({ length: n * 2 }, (_, i) => {
  const row = i & 1;
  const z = z0 + ((z1 - z0) * (i + 0.5)) / (n * 2);
  return horn('shag', [x - row * 2.6, y - row * 0.9, z], [0.12 - row * 0.1, -1, -0.5], len * (0.8 + 0.4 * abs(sin(i * 2.4))), 1.5, [0, 0, -0.5]);
});

const chest = () => carveEven({
  K, box: [-12.5, 12.5, -17, 16, -14, 15], shell: 0.8, blend: 4, core: BROWN[1],
  shapes: [
    loft('hide', 'z', [[-12, 0, 0, 8.4, 8.6, 9.2], [-7, 0, 0, 9.2, 9.2, 10.8], [-2, 0, 0, 9.8, 9.8, 11.8], [3, 0, 0, 9.7, 9.9, 12], [7, 0, -0.2, 8.7, 9, 11.2], [10.5, 0, -0.6, 6.9, 7.3, 8.8], [13, 0, -1, 4.6, 5.2, 6.2]]),
    // The hump: the muscle that drives those forelegs.
    ell('hide', [0, 6.6, 0.8], [7.2, 6.8, 8.2], { rot: [-0.02, 0, 0] }),
    ell('hide', [0, 5, -5.4], [5.4, 4.8, 7.4], { rot: [0.14, 0, 0] }),
    ...fringe(4, 7, -11, 5.6, -9.6, 4.6),
  ],
  paint: trunk(CHEST),
});
const loin = () => carveEven({
  K, box: [-11, 11, -15.6, 10.4, -12, 11], shell: 0.8, blend: 2.6, core: BROWN[1],
  shapes: [
    loft('hide', 'z', [[-11, 0, 0, 8.6, 8.4, 9.2], [-5, 0, 0, 9.1, 8.7, 10.2], [0, 0, 0, 9.4, 8.9, 11], [5, 0, 0, 9.3, 8.9, 11.2], [10, 0, 0, 8.6, 8.6, 10]]),
    ...fringe(3, 7, -8, 5, -9, 4),
  ],
  paint: trunk(LOIN),
});
const rump = () => carveEven({
  K, box: [-10.8, 10.8, -11, 10.4, -15, 10], shell: 0.8, blend: 2.6, core: BROWN[1],
  shapes: [
    loft('hide', 'z', [[-12, 0, -0.8, 2.4, 2.8, 3.4], [-10.2, 0, -0.4, 5.6, 5.4, 6.4], [-6.4, 0, 0, 8.2, 7.8, 8.6], [-1, 0, 0, 9.2, 8.6, 9.2], [4, 0, 0, 9, 8.5, 9], [9, 0, 0, 7.8, 7.8, 8.2]]),
    // As much tail as a bear has.
    ell('hide', [0, 2.2, -12], [1.7, 1.8, 2.2], { rot: [0.6, 0, 0] }),
  ],
  paint: trunk(RUMP),
});

/** A shoulder: the blade and the great muscle over it. The left one. */
const blade = () => carveForm({
  K, box: [-6.4, 6.8, -13, 11.4, -8.4, 9.4], shell: 0.8, blend: 2.6, core: BROWN[1],
  shapes: [
    ell('hide', [-1.6, 2.4, -1], [3.6, 7.6, 5.8], { rot: [-0.3, 0, 0.16] }),
    ell('hide', [0.4, -2.6, 1.4], [4.6, 7.4, 6]),
    ell('hide', [0.5, -7, 1], [4, 4.6, 4.7]),
  ],
  paint: trunk(BLADE),
});

/** A leg's piece, hanging straight down from its joint, darker the further down it is; `shag` hangs behind it. */
const limb = (rows, box, top, { blend = 1.8, black = 10, shag = [], lip = 0.5 } = {}) => () => carveForm({
  K, box, shell: 0.6, blend, core: DARK[1],
  shapes: [loft('hide', 'y', rows), ...shag],
  paint(q) {
    const down = top - q.y;
    if (q.tag === 'shag') return shagPaint(q, ramp01(black - 4, black + 6, down));
    const a = abs(atan2(q.z, q.x));
    const round = a * 3.6 + (q.z < 0 ? 15 : 0);
    const rag = tuft((down + 20) / 2.6, round / 1.2, 6).id - 0.5;
    const dim = ramp01(black - 9, black + 2, down);
      const dark = down > black + rag * 7 || a > 2.5;
      return pelt(q, dark ? 'dark' : 'brown', down + 20, round, { size: 2.6, wide: 1.2, lip, grey: 0.14 * (1 - dim), more: dark ? 0.2 * (1 - ramp01(black, black + 7, down)) : -0.2 * dim });
  },
});
const tassels = (ys, z, len, r = 1.2) => ys.flatMap((y, i) => [-1, 1].map((s) => horn('shag', [s * 0.9, y, z + abs(s) * 0.2], [s * 0.14, -1, -0.62], len * (1 + 0.24 * sin(i * 2.1 + s)), r, [0, 0, 0.5])));
const arm = limb([[-11.4, 0, 0, 3.5, 3.7, 4], [-8, 0, 0, 4, 4.4, 4.7], [-3.6, 0, 0, 4.4, 5.2, 5.2], [0.6, 0, 0, 4.4, 5.3, 5.3], [3.6, 0, 0, 3.1, 3.8, 4]], [-5.4, 5.4, -13, 4.8, -8, 6.4], 3, { black: 11, shag: tassels([-6.4], -3, 4) });
const foreleg = limb([[-11.6, 0, 0, 3.3, 3.3, 3.3], [-9, 0, 0, 3.2, 3.2, 3.4], [-5, 0, 0, 3.6, 3.7, 3.9], [-1.4, 0, 0, 4.1, 4.3, 4.7], [1.4, 0, -0.2, 3.7, 3.7, 4.6], [3.2, 0, -0.4, 2.4, 2.4, 3.3]], [-5, 5, -12.4, 4, -7.4, 5.4], 12, { black: 9, shag: tassels([-0.4, -4], -2.6, 4.2) });
const thigh = limb([[-13, 0, 0.2, 3.6, 3.8, 3.8], [-9, 0, 0.4, 4.4, 5.1, 4.8], [-4.6, 0, 0.3, 4.8, 6.3, 5.7], [0, 0, 0, 5.1, 6.9, 6.7], [3, 0, 0, 4.1, 5.3, 5.4], [5.4, 0, 0, 2.3, 3, 3.2]], [-6, 6, -14, 6.4, -8.4, 8], 4, { black: 13, shag: tassels([-4.6, -8], -3.6, 4.4, 1.3) });
const shank = limb([[-12.2, 0, 0, 3.2, 3.3, 3.5], [-8, 0, -0.1, 3.3, 3.5, 3.7], [-4, 0, 0, 3.8, 4.2, 4.4], [0, 0, 0, 4.1, 4.6, 4.6], [2.6, 0, 0, 3.2, 3.4, 3.4]], [-4.6, 4.6, -13, 3.4, -6.4, 5.2], 14, { black: 10, shag: tassels([-3.4], -2.4, 4) });

/** A foot: five toes in a row and five claws the length of a hand. `long` is how far its sole runs back. */
const foot = (y0, long, claw) => () => {
  const toe = [-2.5, -1.28, 0, 1.28, 2.5];
  const z = (i) => 3.6 - abs(i - 2) ** 1.6 * 0.42;
  return carveForm({
    K: 2, box: [-4.6, 4.6, y0, 3, -long - 2.4, 10.6], shell: 0.3, blend: 1.4, core: DARK[1],
    shapes: [
      path('hide', [[0, 1, 0], [0, -1.4, 0.4]], 2.9, 3),
      ell('hide', [0, y0 + 2, 1.2], [3.5, 2.1, 3.4]),
      ...(long > 1 ? [ell('hide', [0, y0 + 1.7, -long + 0.6], [2.4, 1.8, 2.8])] : []),
      ...toe.map((x, i) => ell('toe', [x, y0 + 1.25, z(i)], [0.86, 1.22, 1.5])),
      ...toe.map((x, i) => path('claw', [[x, y0 + 1.7, z(i) + 0.9], [x * 1.03, y0 + 1.75, z(i) + 0.9 + claw * 0.5], [x * 1.06, y0 + 0.9, z(i) + 0.9 + claw * 0.86], [x * 1.07, y0 + 0.2, z(i) + 0.9 + claw]], 0.52, 0.17, { hard: true })),
    ],
    paint(q) {
      if (q.y < y0) return 0;
      if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(CLAW, clamp01(0.12 + q.shape.along(q.x, q.y, q.z) * 0.8 + q.ny * 0.16));
      if (q.y < y0 + 0.5 && q.ny < -0.3) return flat(q, NOSE, 0.1);
      if (q.tag === 'toe' && q.crease > 0.84 && q.z > 3) return flat(q, NOSE, -0.2);
      return pelt(q, 'dark', 30 + q.z, q.x + q.y + 9, { size: 1.8, wide: 0.9, lip: 0.2, more: 0.04 });
    },
  });
};

/** Its neck: a slope of muscle from the hump to the back of its skull, in a ruff. */
const neck = () => {
  const ruff = [];
  for (let i = 0; i < 8; i++) {
    const a = 0.9 + (i / 7) * 2.1;
    ruff.push(horn('shag', [sin(a) * 6.4, -0.8 + cos(a) * 6.4, 5.4 - (i & 1) * 1.6], [sin(a) * 0.5, cos(a) * 0.5 - 0.5, -0.9], 4.4 + (i & 1), 1.6, [0, -0.7, 0]));
  }
  return carveEven({
    K, box: [-11, 11, -13, 11.6, -9, 11], shell: 0.8, blend: 2.4, core: BROWN[1],
    shapes: [
      loft('hide', 'z', [[-7.4, 0, 0.8, 8, 9.4, 9], [-3, 0, 0.4, 7.8, 8.6, 9], [1.6, 0, 0, 7.2, 7, 7.8], [6, 0, 0.3, 6.2, 5.6, 6.4], [9, 0, 0.6, 4.8, 4.2, 4.9]]),
      ...ruff,
    ],
    paint(q) {
      if (q.tag === 'shag') return shagPaint(q);
      const round = atan2(abs(q.x), q.y);
      const patch = (vnoise(q.z * 0.2, round * 1.3, 4, 22) - 0.5) * 0.4;
      return pelt(q, round > 2.3 + patch ? 'dark' : 'brown', 70 - q.z - NECK[2], round * 7, { grey: clamp01(ramp01(1.7, 0.2, round) * (0.62 - ramp01(-4, 8, q.z) * 0.3) + patch), more: round > 2.3 + patch ? 0.1 : 0 });
    },
  });
};

/** Where its eyes are: |x| out, y up, z forward; and how far from the middle of one a point lies, its rim at 1. */
const EYE = [2.55, 1.75, 6.2];
const eyeAt = (x, y, z, w, h) => sqrt(((x - EYE[0]) / w) ** 2 + ((y - EYE[1] - (x - EYE[0]) * 0.34) / h) ** 2 + ((z - EYE[2]) / 2.6) ** 2);

/** The three lines something's claws left down the right side of its face: how far into one of them a point is, 0 to 1. */
function scarred(x, y, z) {
  if (x > -0.5) return 0;
  const along = y * 0.86 + z * 0.12;
  if (along < -0.9 || along > 5.4) return 0;
  const s = -x + (along - 2) * 0.36;
  let deep = 0;
  for (const at of [1.5, 2.7, 3.8]) deep = max(deep, 1 - abs(s - at + sin(along * 1.7) * 0.12) / 0.3);
  return clamp01(deep);
}

const head = () => {
  const jowl = [];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const a = -0.2 + i * 0.3;
    jowl.push(horn('jowl', [side * (4.4 + cos(a) * 0.6), 0.3 - sin(a) * 3, 1.6 - i * 0.16], [side * cos(a), -sin(a) - 0.2, -0.7], 3 + (i & 1) * 0.6, 1.2, [0, -0.6, -0.2]));
  }
  return carveForm({
    K: 2.4, box: [-8.4, 8.4, -7.6, 7, -5.4, 15.4], shell: 0.36, blend: 1.4, core: BROWN[1],
    shapes: [
      ell('hide', [0, 1.5, 1.4], [5.6, 4.6, 5]),
      ell('hide', [0, 2.8, 4.4], [4.2, 2.5, 2.7]),
      pair(ell('hide', [3.5, -0.5, 2.6], [2.7, 3.3, 3.6])),
      // The bridge of its nose dips from the brow, and comes up again to the end of it.
      path('hide', [[0, 2.3, 6], [0, 1.1, 8.2], [0, 1.1, 11.8]], 1.9, 1.4),
      loft('hide', 'z', [[4.2, 0, -0.3, 3.3, 1.9, 1.7], [7.4, 0, -0.3, 2.8, 1.7, 1.5], [10.4, 0, -0.2, 2.5, 1.6, 1.4], [12.4, 0, -0.1, 2.1, 1.3, 1.2]]),
      pair(path('brow', [[0.7, 2.6, 7], [2.3, 3.5, 6.9], [4.4, 3.9, 4.6]], 0.95, 0.9)),
      ell('nose', [0, 1.25, 12.8], [1.6, 1.15, 0.95], { hard: true }),
      ...jowl,
      pair(path('tooth', [[1.75, -1.2, 11], [1.9, -2.6, 11.3], [1.76, -3.4, 11]], 0.56, 0.18, { hard: true })),
      ...[0.3, 0.9].map((x) => pair(path('tooth', [[x, -1.2, 12.2], [x, -1.8, 12.3]], 0.28, 0.2, { hard: true }))),
      ...[9, 7.4].map((z, i) => pair(path('tooth', [[2.1 + i * 0.2, -1.2, z], [2.12 + i * 0.2, -1.9, z]], 0.46, 0.24, { hard: true }))),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z } = q;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + q.shape.along(q.x, y, z) * 0.7));
      if (q.tag === 'nose') return q.d > 0.02 ? 0 : z > 12.9 && hypot((x - 0.8) / 0.44, (y - 1.1) / 0.38) < 1 ? 0x020202 : flat(q, NOSE, y > 1.6 ? 0.24 : 0.04);
      if (z > 11.6 && x < 0.2 && y < 0.4) return q.d > 0 ? 0 : NOSE[0];
      if (z > 4 && y < -1.1 && q.ny < -0.4 && x < 2.9) return q.d > 0 ? 0 : x > 2.1 || z > 12.1 ? NOSE[1] : toneAt(MOUTH, clamp01(0.45 + ((z * 1.1) % 1 < 0.4 ? 0.2 : 0)));
      if (z > 5 && y < -1.2) return flat(q, NOSE, 0.05);
      if (q.tag === 'jowl') {
        if (q.d > 0) return 0;
        const at = q.shape.along(q.x, y, z);
        return toneAt(BROWN, clamp01(0.24 + at * 0.5 + q.ny * 0.16 + abs(q.nx) * 0.08));
      }
      // Small eyes, close to its nose. The right one is blind.
      const eye = q.tag === 'brow' ? 9 : eyeAt(x, y, z, 0.98, 0.7);
      if (eye < 1) {
        if (q.d > -0.1) return 0;
        const up = y - EYE[1] - (x - EYE[0]) * 0.34;
        if (q.x < 0) return up > 0.12 ? NOSE[2] : up > -0.2 ? 0x8d979a : 0x646d70;
        return hypot((x - EYE[0] + 0.1) / 0.3, up / 0.5) < 1 ? 0x060403 : up > 0.2 ? 0x8a4412 | GLOW : 0xf09228 | GLOW;
      }
      if (eye < 1.6) return flat(q, NOSE, 0);
      const cut = scarred(q.x, y, z);
      if (cut > 0.1) return q.d > -0.34 * cut ? 0 : toneAt(SCAR, clamp01(0.3 + cut * 0.5 + q.ny * 0.2));
      const run = 40 - z + (x > 3 ? x * 0.4 : 0);
      const round = atan2(x, y + 1) * 5;
      const muzzle = z > 6.2 + ramp01(0, 3, y) * 1.4 + (tuft(run / 1.4, round / 0.9, 6).id - 0.5) * 1.6;
      // Its lip is up: the skin over its nose is in creases.
      const crease = z < 10 && y > 0.1 && (z * 0.62 + x * 0.34 + 0.1) % 1 < 0.34 ? 0.26 : 0;
      if (muzzle) return pelt(q, 'tan', run, round, { size: 1.3, wide: 0.8, lip: 0.08, more: (y > 1.4 ? 0.06 : 0) - crease - ramp01(8.6, 6.4, z) * 0.2 });
      const crown = ramp01(1.6, 4.4, y);
      return pelt(q, q.tag === 'brow' || (z > 4.4 && x > 1.2 && y < 2.8) ? 'dark' : 'brown', run, round, { size: 1.9, wide: 1, lip: 0.3, grey: 0.16 + crown * 0.26, more: q.tag === 'brow' ? 0.14 : 0 });
    },
  });
};

const jaw = () => carveEven({
  K: 2.4, box: [-3.8, 3.8, -4.4, 3.2, -2.6, 9.6], shell: 0.2, blend: 0.9, core: DARK[1],
  shapes: [
    loft('hide', 'z', [[-2, 0, -0.7, 3, 0.8, 2], [1.8, 0, -0.6, 2.8, 0.75, 1.9], [5.4, 0, -0.5, 2.2, 0.7, 1.6], [8, 0, -0.4, 1.6, 0.6, 1.2]]),
    ell('hide', [0, -1.9, 4.6], [1.8, 1.8, 2.2]),
    path('tongue', [[0, 0.3, 0.2], [0, 0.5, 3.4], [0, 0.2, 6.6]], 0.95, 0.7, { flat: 1.4 }),
    path('tooth', [[1.3, 0, 7.4], [1.44, 1.4, 7.8], [1.34, 2.3, 7.5]], 0.5, 0.18, { hard: true }),
    ...[5.2, 3.6].map((z) => path('tooth', [[1.9, 0, z], [1.95, 0.7, z]], 0.44, 0.22, { hard: true })),
  ],
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.7));
    if (q.tag === 'tongue') return q.d > 0 ? 0 : x < 0.16 ? TONGUE[0] : flat(q, TONGUE, 0.06);
    if (q.ny > 0.5 && q.y > -0.7) return q.d > 0 ? 0 : x > 1.5 ? NOSE[1] : MOUTH[1];
    if (q.y > -0.8 && (q.z > 1 || x > 2)) return flat(q, NOSE, 0.04);
    return pelt(q, q.z > 3.6 ? 'tan' : 'brown', 20 - q.z, atan2(q.x, -q.y) * 2.6, { size: 1.6, wide: 0.9, lip: 0.24, more: -0.08 });
  },
});

/** An ear: small, round and thick with hair. The right one has had a piece bitten out of it. */
const ear = (torn) => () => {
  const round = ell('hide', [torn ? -0.4 : 0.4, 1.1, 0], [2, 2.1, 0.9], { rot: [-0.12, torn ? -0.3 : 0.3, torn ? 0.2 : -0.2] });
  return carveForm({
    K: 2.4, box: [-2.9, 2.9, -1.5, 3.8, -1.6, 1.6], shell: 0.2, blend: 0.6, core: BROWN[1],
    shapes: [torn ? less(round, ell('bite', [-1.7, 2.7, 0], [1.2, 1.1, 2]), ell('bite', [-0.3, 3.2, 0], [0.6, 1.2, 2])) : round],
    paint(q) {
      const r = hypot((abs(q.x) - 0.4) / 2, (q.y - 1.1) / 2.1);
      if (q.nz > 0.2 && r < 0.62) return q.d > -0.26 ? 0 : flat(q, DARK, 0.1);
      return pelt(q, 'brown', 9 - q.y, q.x * 1.4 + 9, { size: 1.5, wide: 0.8, lip: 0.24, grey: r > 0.7 ? 0.4 : 0.1 });
    },
  });
};

/** Its head was carved at the size it has in life; here it is bigger, to be seen from a hunter's height. */
const big = (part) => () => {
  const m = part();
  return { ...m, res: m.res / GRIZ.big };
};

let form = null;
export function grizzlyForm() {
  if (form) return form;
  form = joinForms([], 0.05, [
    ['chest', chest], ['loin', loin], ['rump', rump], ['neck', neck], ['head', big(head)], ['jaw', big(jaw)], ['earL', big(ear(false))], ['earR', big(ear(true))],
    ['bladeL', blade, { twin: 'bladeR' }], ['armL', arm, { twin: 'armR' }], ['foreL', foreleg, { twin: 'foreR' }], ['pawL', foot(-GRIZ.paw, 0, 3.7), { twin: 'pawR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['footL', foot(-GRIZ.sole, 2.4, 2.2), { twin: 'footR' }],
  ]);
  return form;
}
