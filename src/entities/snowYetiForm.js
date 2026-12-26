import { both, carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, ramp01, shine, slab, toneAt, vnoise } from './giantForm.js';
import { fur, tuft } from './coat.js';
import { GLOW } from './piratePaint.js';

/**
 * The Ravenous Snow Yeti, carved in pieces: a starved ape the height of a house. All of it is shoulder and arm; the ribs
 * stand out under the bare slate hide of its chest and its belly has fallen in. A shaggy coat, white at the ends of the
 * hair and blue at the roots, hangs in icicles from its arms and its beard, and the glacier it slept in still stands out
 * of its hump. It wears what it took: two straps, a wolf's skull where they cross, and a torn hide. One unit is 0.1 m;
 * +z is the way it faces, its left hand is at +x. Every piece is carved about the joint it hangs from
 * (src/entities/snowYeti.js).
 */
const { sin, cos, abs, atan2, hypot, sqrt, max, PI } = Math;
const K = 2.1;

export const SNOW = [0x3a5068, 0x6b869e, 0xa0b7c6, 0xcbd8dd, 0xe9eeec, 0xfdfcf6];
const DUSK = [0x25354c, 0x465e78, 0x6d889e, 0x97afbf, 0xc0d0d8];
export const HIDE = [0x182234, 0x2a384f, 0x40536e, 0x5a708b, 0x788da5, 0x9babba];
export const LIP = [0x090d17, 0x141c2b, 0x222e42, 0x38485f];
export const GUM = [0x2b1424, 0x552338, 0x86384c, 0xa9566a];
export const TONGUE = [0x4a2338, 0x7a3a52, 0xa75a70, 0xc67f90];
export const TOOTH = [0x85704a, 0xc0ab7c, 0xe8dab2, 0xfff7df];
export const ICE = [0x2a6ea8, 0x4a9bd2, 0x84c8ee, 0xc0e8fb, 0xf4feff];
export const LEATHER = [0x1b110b, 0x302015, 0x4a3323, 0x684a34, 0x8a664a];
export const PELT = [0x231811, 0x3a291d, 0x57402e, 0x745941, 0x94775a];
export const BONE = [0x5f5340, 0x9b8b6c, 0xcfc09c, 0xefe6cb];

/** Where the pieces hang, in units: over the ground for the hips, and from what each hangs on for the rest. */
export const YETI = {
  hip: [0, 16.2, 0], chest: [0, 2.2, 0.2], head: [0, 11.4, 5], jaw: [0, 0.9, 1.8],
  arm: [8.9, 9.6, 0.6], fore: 9.8, wrist: 9.4, finger: [0, -3.7, 0.2], knuckle: 4.5,
  thigh: [3.8, -1.1, 0.2], shin: 6.7, ankle: 6.1, sole: 2.3, toe: 5.6, heel: 2.4,
  flapF: [0, -1.6, 5.1], flapB: [0, -1.4, -5.2],
};

export const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.5, top: 0.26, fold: 0.34, mottle: 0.16, size: 2.6, seed: 4, ...o }) + more);
export const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** The coat at a point, `run` down the lie of the hair and `round` across it; `dim` 1 is the blue of its shadowed parts. */
export function coat(q, run, round, { size = 3.4, wide = 1.5, lip = 0.9, more = 0, dim = 0 } = {}) {
  const f = tuft(run / size, round / wide, 6);
  const ramp = f.id < dim ? DUSK : SNOW;
  return fur(q, run, round, { ramp, size, wide, lip, seed: 6, tip: 0.2, light: { base: 0.6, top: 0.24, fold: 0.34, mottle: 0.2, size: 4 }, more: more + (ramp === DUSK ? 0.12 : 0) });
}
/** A hanging lock: blue at the root and white at the end; `rime` of them are frozen at the tip. */
export const shagPaint = (q, more = 0) => {
  if (q.d > 0) return 0;
  const at = q.shape.along(q.x, q.y, q.z);
  if (q.shape.rime && at > 0.62) return toneAt(ICE, clamp01(0.2 + (at - 0.62) * 1.5 + q.ny * 0.2 + q.nx * 0.15));
  return toneAt(SNOW, clamp01(0.28 + at * 0.62 + q.ny * 0.16 + q.nx * 0.08 - q.crease * 0.24 + more + (vnoise(q.x, q.y, q.z, 3) - 0.5) * 0.2));
};
export const lockOf = (p, d, len, r, bend, rime = false) => Object.assign(horn('shag', p, d, len, r, bend), { rime });
export const icePaint = (q) => (q.d > 0 ? 0 : toneAt(ICE, clamp01(0.12 + q.shape.along(q.x, q.y, q.z) * 0.62 + abs(q.nx) * 0.16 + q.ny * 0.2 + (vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 5) - 0.5) * 0.24)));

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** How far a point is from the middle of a strap that goes over its left shoulder (`s` 1) or its right (-1) and under the other arm. */
const strapAt = (s, x, y) => (y - 4.7) * 0.72 - x * s * 0.69;

const chest = () => {
  const ruff = [];
  // The mantle: long locks lying down off its shoulders all the way round.
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const a = 0.62 + ((i + row * 0.5) / 9) * (PI - 0.5);
    const [s, c] = [sin(a), cos(a)];
    ruff.push(lockOf([s * (6.4 + row * 1), 11.4 - row * 2.6 - abs(c) * 0.4, c * (4.6 + row * 1.3) - 1.4], [s * 0.7, -1, c * 0.8], 4.4 + ((i * 7) % 3) * 0.7, 1.5, [0, -0.8, 0], (i + row) % 4 === 1));
  }
  return carveForm({
    K, box: [-13, 13, -6.4, 24.5, -14.4, 11.4], shell: 1.05, blend: 2.8, core: SNOW[1],
    shapes: [
      loft('body', 'y', [[-5.6, 0, -0.2, 5.2, 3.9, 4.2], [-2, 0, -0.2, 5.4, 4, 4.6], [2, 0, 0, 6.7, 5, 5.6], [6, 0, 0, 8.2, 5.7, 6.9], [9.6, 0, -0.2, 8.6, 5.4, 8], [12.6, 0, -0.4, 6.8, 4.2, 7.6], [15, 0, -0.6, 3.6, 2.4, 5]]),
      // Its hump: the muscle that carries those arms.
      ell('body', [0, 11.4, -4.4], [7.6, 5, 5]),
      pair(ell('skin', [3.5, 7.4, 3.9], [3.7, 2.9, 2.7], { rot: [0.1, 0, -0.2] })),
      ...ruff.map(pair),
      // The ice it woke in.
      ...[[-3.4, 13.4, -6.6, -0.5, 1, -0.75, 7.6, 1.5], [1.1, 14.6, -5.8, 0.12, 1, -0.6, 9.2, 1.8], [4.9, 13, -5.6, 0.62, 1, -0.5, 6.6, 1.35], [-6.1, 12.2, -3.6, -0.9, 1, -0.3, 5, 1.15], [-0.9, 10.6, -9, -0.16, 0.7, -1, 6, 1.4], [3.4, 9.6, -8.6, 0.5, 0.5, -1, 4.6, 1.1]].map(([x, y, z, dx, dy, dz, len, r]) => horn('ice', [x, y, z], [dx, dy, dz], len, r)),
      // A wolf's skull, where the straps cross.
      ell('bone', [0, 5.7, 6.4], [1.9, 1.7, 1.7], { hard: true }),
      path('bone', [[0, 5, 7.3], [0, 2.6, 8.3]], 1.15, 0.7, { hard: true }),
      pair(path('bone', [[1.3, 5.2, 6.7], [1.7, 4, 7]], 0.55, 0.4, { hard: true })),
      pair(path('bone', [[0.55, 2.7, 8.4], [0.62, 1.4, 8.5]], 0.34, 0.12, { hard: true })),
    ],
    paint(q) {
      const { x, y, z } = q;
      if (q.tag === 'shag') return shagPaint(q);
      if (q.tag === 'ice') return icePaint(q);
      if (q.tag === 'bone') {
        if (q.d > 0) return 0;
        const ax = abs(x);
        if (hypot((ax - 0.95) / 0.6, (y - 5.3) / 0.55) < 1 && z > 6.8) return 0x07090e;
        if (z > 8.2 && ax < 0.4 && y < 3.3 && y > 2.6) return 0x1a1510;
        return toneAt(BONE, lit(q, 0.14));
      }
      const front = z > 0;
      const round = atan2(abs(x), z);
      // Bare hide down its front: the plates of its chest, the ribs under them, and a belly with nothing in it.
      const edge = 5.6 - abs(y - 5.2) * 0.2 + (y < 0 ? y * 0.34 : 0) + (tuft(y / 1.7, x > 0 ? 3 : 8, 5).id - 0.5) * 1.7;
      const bare = front && z > 1.2 && abs(x) < edge && y < 10.6;
      let near = 9;
      for (const s of [1, -1]) near = Math.min(near, abs(strapAt(s, x, y)));
      if (near < 0.92 && y > -3.4 && y < 14) {
        if (q.d > 0.74) return 0;
        const stitch = near > 0.6 && ((x * 0.7 + y * 0.72 + 40) * 1.1) % 1 < 0.42;
        return toneAt(LEATHER, clamp01(lit(q, 0.1) - (near > 0.74 ? 0.22 : 0) + (stitch ? 0.26 : 0)));
      }
      if (bare) {
        if (q.d > 0) return 0;
        const mid = abs(x) < 0.3 ? -0.2 : 0;
        if (y < 4.4 && y > -2.4 && abs(x) > 1.5) {
          // Ribs, running down and round.
          const r = ((y + abs(x) * 0.42 + 20) / 1.75) % 1;
          if (r < 0.4) return q.d > -0.5 ? 0 : toneAt(HIDE, lit(q, -0.24));
          return toneAt(HIDE, lit(q, r > 0.62 ? 0.2 : 0.08));
        }
        // Three old lines a bigger yeti left there.
        const c = (x + y * 0.5 - 3.4) / 1.05;
        if (x > 0.8 && y > 6 && y < 9.7 && c > 0 && c < 3 && c % 1 < 0.26) return q.d > -0.4 ? 0 : 0xa8a0a4;
        return toneAt(HIDE, lit(q, mid + (q.tag === 'skin' ? 0.12 : -0.02)));
      }
      const down = 26 - y;
      const dim = clamp01(ramp01(6, -4, y) * 0.5 + ramp01(0.4, 1.2, round) * ramp01(2.4, 1.4, round) * 0.24 + (vnoise(y * 0.2, round * 1.6, x > 0 ? 3 : 8, 21) - 0.5) * 0.5);
      return coat(q, down, round * 8 + (x > 0 ? 0 : 60), { dim });
    },
  });
};

const hips = () => {
  const skirt = [];
  for (let i = 0; i < 7; i++) {
    const a = 0.5 + (i / 6) * (PI - 0.9);
    skirt.push(pair(lockOf([sin(a) * 4.9, -1.4, cos(a) * 4.2], [sin(a) * 0.35, -1, cos(a) * 0.3], 3.4 + (i % 3) * 0.6, 1.3, [0, -0.4, 0])));
  }
  return carveEven({
    K, box: [-9, 9, -7.4, 5, -7.6, 7.4], shell: 0.95, blend: 2, core: SNOW[1],
    shapes: [
      loft('body', 'y', [[-5, 0, -0.2, 3.6, 3, 3.6], [-3, 0, -0.2, 5.2, 4.2, 4.6], [0, 0, 0, 5.8, 4.6, 5], [2.4, 0, 0, 5.3, 4.2, 4.6], [4, 0, 0, 4.4, 3.4, 3.8]]),
      ...skirt,
    ],
    paint(q) {
      if (q.tag === 'shag') return shagPaint(q, -0.04);
      const round = atan2(q.x, q.z);
      // A rope of twisted hide, twice round.
      if (q.y > -1.5 && q.y < 1) {
        if (q.d > 0.7) return 0;
        const turn = (round * 5.2 + q.y * 0.9 + 20) % 1;
        const groove = abs(q.y + 0.25) < 0.16;
        return toneAt(LEATHER, clamp01(lit(q, 0.12) - (groove || turn < 0.22 ? 0.26 : 0)));
      }
      return coat(q, 20 - q.y, round * 6, { dim: 0.5, more: -0.05 });
    },
  });
};

/** What hangs before and behind it: a hide torn along its hem, with the hair still on its edge. */
const flap = (w, len, seed) => () => carveForm({
  K: 2.3, box: [-w - 0.9, w + 0.9, -len - 0.8, 1, -1, 1], shell: 0.1, blend: 0.4, core: PELT[1],
  shapes: [less(slab('hide', [0, -len / 2, 0], [w, len / 2 + 0.4, 0.42], 0.3),
    ...Array.from({ length: 5 }, (_, i) => path('cut', [[-w + (i + 0.5) * (w * 2 / 5) + sin(i * seed) * 0.5, -len - 1, 0], [-w + (i + 0.5) * (w * 2 / 5), -len + 0.9 + 1.8 * abs(sin(i * 1.7 + seed)), 0]], 0.95, 0.1, { hard: true })),
    ell('cut', [w * 0.4, -len * 0.55, 0], [0.55, 0.85, 2]))],
  paint(q) {
    if (q.d > 0) return 0;
    const edge = w - abs(q.x);
    const seam = abs(q.x + w * 0.3 + sin(q.y) * 0.1) < 0.16;
    return toneAt(PELT, clamp01(0.46 + q.ny * 0.12 + (edge < 0.7 ? 0.24 : 0) - (seam ? 0.3 : 0) - ramp01(-2, -len, q.y) * 0.18 + (vnoise(q.x * 0.9, q.y * 0.6, seed, 7) - 0.5) * 0.4));
  },
});

/* ------------------------------------------------------------ the limbs ------------------------------------------------------------ */

/** A limb's piece, hanging straight down from its joint. The left one: `out` of it is at +x. */
export const limb = (rows, box, shapes, { blend = 1.8, dim = () => 0.2, size = 3.2, wide = 1.4, lip = 0.8, bare = null, k = K } = {}) => () => carveForm({
  K: k, box, shell: lip + 0.1, blend, core: SNOW[1],
  shapes: [loft('body', 'y', rows), ...shapes],
  paint(q) {
    if (q.tag === 'shag') return shagPaint(q);
    if (q.tag === 'ice') return icePaint(q);
    if (bare?.(q)) return flat(q, HIDE, 0.04);
    return coat(q, 24 - q.y, atan2(q.x, q.z) * 4.4, { size, wide, lip, dim: dim(q) });
  },
});
/** Locks down the back and the outside of a limb: [y, how far round from its back to its outside, length, frozen?]. */
export const fringe = (list, r) => list.map(([y, a, len, rime]) => lockOf([sin(a) * r, y, -cos(a) * r], [sin(a) * 0.42, -1, -cos(a) * 0.5], len, 1.35, [sin(a) * 0.2, -0.3, -0.4], !!rime));

const arm = limb(
  [[-10.8, 0, 0, 2.7, 2.8, 2.9], [-7, 0, 0, 3.2, 3.4, 3.5], [-3, 0, 0, 4, 4.4, 4.5], [0.4, 0, 0, 4.5, 4.9, 5], [3.4, -0.3, 0, 3.8, 4.1, 4.2], [5.2, -0.6, 0, 2, 2.2, 2.4]],
  [-6.8, 7.6, -13.4, 6.4, -8.4, 6.6],
  fringe([[1.6, 1.5, 5], [0.6, 2.3, 4.6, 1], [0.8, 0.7, 5.2], [-1.6, 1.1, 4.6], [-2, 0.2, 5], [-2.2, 1.9, 4.4], [-5, 0.6, 4.4, 1], [-5, 1.5, 4]], 3.2),
  { dim: (q) => 0.12 + ramp01(-2, -10, q.y) * 0.2 },
);
const fore = limb(
  [[-9.8, 0, 0, 2.1, 2.1, 2.1], [-7.6, 0, 0, 2.8, 2.7, 2.8], [-4.2, 0, 0, 3.6, 3.5, 3.8], [-1, 0, 0, 3.4, 3.4, 3.8], [1.8, 0, 0, 2.6, 2.6, 3]],
  [-5.4, 8, -14, 3.6, -9, 5],
  fringe([[0.4, 0.5, 4.8], [0.2, 1.5, 4.6], [-1.6, 1, 5.2, 1], [-2, 0.1, 5], [-2, 1.9, 4.4], [-4.2, 0.6, 5, 1], [-4.4, 1.5, 4.8, 1], [-6.2, 0.2, 4.2], [-6.4, 1.1, 4.4, 1], [-6, 2.2, 3.8]], 2.5),
  { dim: (q) => 0.24 + ramp01(-2, -9, q.y) * 0.3 },
);
const thigh = limb(
  [[-7.6, 0, 0.2, 2.7, 2.9, 2.8], [-4.4, 0, 0.3, 3.5, 3.9, 3.7], [0, 0, 0.2, 4, 4.6, 4.7], [2.8, 0, 0, 3.2, 3.8, 4], [4.6, 0, 0, 1.6, 2, 2.2]],
  [-6, 6.6, -11, 5.6, -8, 6.4],
  fringe([[-2.4, 0.4, 4.4], [-2.6, 1.5, 4.2], [-4.6, 0.9, 4.2], [-4.4, 2.2, 3.8]], 2.7),
  { dim: () => 0.34 },
);
const shin = limb(
  [[-7, 0, 0, 2, 2, 2.1], [-4.4, 0, 0, 2.6, 2.5, 3], [-1.2, 0, 0, 2.9, 2.9, 3.3], [1.8, 0, 0, 2.6, 2.9, 2.7], [3, 0, 0, 1.6, 1.9, 1.7]],
  [-5.2, 5.6, -9, 4, -7, 5],
  [...fringe([[-1, 0.3, 3.8], [-1.4, 1.4, 3.6, 1], [-3, 0.8, 3.2], [-2.8, 2.2, 3, 1]], 2.2), lockOf([0.4, -2.8, 1.8], [0.1, -1, 0.4], 2.8, 1.2, [0, -0.2, 0])],
  { dim: () => 0.44, bare: (q) => q.nz > 0.55 && hypot(q.x / 1.7, (q.y - 0.8) / 1.5) < 1 },
);

/** Skin that has split and callused, on its hands and feet. */
export const rough = (q, more = 0) => flat(q, HIDE, more - (vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 9) > 0.7 ? 0.16 : 0));
export const clawPaint = (q) => (q.d > 0 ? 0 : toneAt(ICE, clamp01(q.shape.along(q.x, q.y, q.z) * 0.95 + abs(q.nx) * 0.1 + q.ny * 0.1)));

/** Its left hand, palm to the back and the thumb inside it. */
const hand = () => carveForm({
  K: 2.4, box: [-5, 3.8, -5.6, 2.4, -3.4, 3.2], shell: 0.5, blend: 1.1, core: HIDE[1],
  shapes: [
    path('skin', [[0, 1, 0], [0, -1.4, 0]], 2, 2.1),
    ell('skin', [0, -2.3, 0.1], [2.75, 1.9, 1.55]),
    ...[-2, -0.68, 0.68, 2].map((x) => ell('skin', [x, -3.6, 0.35], [0.95, 0.95, 1.15])),
    path('skin', [[-1.9, -0.8, -0.4], [-3.4, -2.2, -0.7], [-3.5, -3.6, -1.1]], 1, 0.8),
    path('claw', [[-3.5, -3.8, -1], [-3.3, -4.7, -1.6], [-2.9, -5.2, -2.4]], 0.55, 0.14, { hard: true }),
    ...fringe([[1.2, 1.2, 2.8], [1, 2.4, 2.8], [1, 3.1, 3]], 1.6),
  ],
  paint(q) {
    if (q.tag === 'claw') return clawPaint(q);
    if (q.tag === 'shag') return shagPaint(q, -0.08);
    if (q.y > -1.8 - (tuft(q.x, 1, 3).id - 0.5) && q.z > 0.4) return coat(q, 24 - q.y, q.x * 1.2, { size: 1.9, wide: 0.9, lip: 0.4, dim: 0.5 });
    return rough(q, q.z < -0.6 ? 0.14 : 0);
  },
});
/** Its fingers, straight down from the knuckles: curled under as it walks on them. */
const fingers = () => carveForm({
  K: 2.4, box: [-3.4, 3.4, -6.6, 1, -3.2, 1.6], shell: 0, blend: 0.5, core: HIDE[1],
  shapes: [-2, -0.68, 0.68, 2].flatMap((x, i) => {
    const l = [2.3, 2.7, 2.7, 2.2][i];
    const s = x * 1.12;
    return [path('skin', [[x, 0, 0.2], [s, -l * 0.55, 0.3], [s, -l, -0.1]], 0.86, 0.7), path('claw', [[s, -l + 0.2, 0.1], [s * 1.04, -l - 1.5, -0.3], [s * 1.06, -l - 2.6, -1.1], [s * 1.06, -l - 3.1, -2]], 0.66, 0.14, { hard: true })];
  }),
  paint: (q) => (q.tag === 'claw' ? clawPaint(q) : rough(q, q.nz > 0.3 && (q.y * 1.1 + 9) % 1 < 0.3 ? -0.16 : 0.02)),
});
const foot = () => {
  const y0 = -YETI.sole;
  const toe = [-2.1, -0.9, 0.3, 1.45, 2.4];
  const z = (i) => 4 - i * 0.34 - (i > 3 ? 0.4 : 0);
  return carveForm({
    K: 2.2, box: [-4.2, 4.6, y0, 3, -4.4, 8], shell: 0.5, blend: 1.1, core: HIDE[1],
    shapes: [
      path('skin', [[0, 1.4, 0], [0, -0.6, 0.2]], 1.9, 2.1),
      ell('skin', [0, y0 + 1.35, -1], [2, 1.5, 2.1]),
      ell('skin', [0.1, y0 + 1.4, 2], [2.7, 1.45, 2.7]),
      ...toe.map((x, i) => ell('toe', [x, y0 + 0.95, z(i)], [i ? 0.72 : 0.95, 0.95, 1.35])),
      ...toe.map((x, i) => path('claw', [[x, y0 + 1.1, z(i) + 0.8], [x * 1.05, y0 + 1.05, z(i) + 1.8], [x * 1.08, y0 + 0.3, z(i) + 2.7]], 0.5, 0.14, { hard: true })),
      ...[[1.7, 0.2, 0.5], [-1.7, 0.2, 0.5], [0, 0.4, 1.6], [0, 0.2, -1.6], [1.5, 0, -1], [-1.4, 0, -1]].map(([x, y, zz]) => lockOf([x, y + 0.8, zz], [x * 0.3, -1, zz * 0.4], 2.4, 1.15, [0, 0, 0])),
    ],
    paint(q) {
      if (q.y < y0) return 0;
      if (q.tag === 'claw') return clawPaint(q);
      if (q.tag === 'shag') return shagPaint(q, -0.08);
      if (q.y > y0 + 1.7 && q.z < 3.4 - tuft(q.x, 2, 4).id) return coat(q, 20 + q.z, q.x * 1.2, { size: 1.9, wide: 0.9, lip: 0.4, dim: 0.5 });
      if (q.tag === 'toe' && q.crease > 0.8 && q.z > 2.6) return flat(q, LIP, -0.1);
      return rough(q, q.tag === 'toe' ? 0.1 : 0);
    },
  });
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** Where its eyes are: |x| out, y up, z forward. */
const EYE = [1.75, 3.5, 5.5];

const head = () => {
  const mane = [];
  for (const s of [-1, 1]) {
    // Down its cheeks and back along its neck.
    for (let i = 0; i < 6; i++) {
      const a = i / 5;
      mane.push(lockOf([s * (3.7 + a * 0.5), 3.6 - a * 3.8, 1.8 - a * 0.8], [s * (0.9 - a * 0.4), -0.55 - a * 0.6, -0.35], 3.8 + (i % 2) * 1.1, 1.25, [0, -0.9, 0], i === 4));
      mane.push(lockOf([s * 3.6, 5 - a * 5, -1.4 - a * 0.4], [s * 0.8, -0.7, -0.6], 4.2 + (i % 2), 1.3, [0, -0.9, 0]));
    }
  }
  // The crest: swept up and back to a ragged point.
  for (let i = 0; i < 6; i++) for (const s of i % 2 ? [-1, 1] : [0]) mane.push(lockOf([s * 1.2, 7.4 + sin(i) * 0.2 - abs(i - 2) * 0.24, 2.6 - i * 1.15], [s * 0.3, 1, -0.75 - i * 0.12], 3.4 + (i === 2 ? 1.3 : i % 2 ? 0.2 : 0.8), 1.2, [0, 0.2, -0.7], false));
  for (let i = 0; i < 5; i++) mane.push(lockOf([(i - 2) * 1.7, 4.4 - abs(i - 2) * 0.3, -3.8], [(i - 2) * 0.2, -0.7, -0.9], 4.6, 1.4, [0, -1, 0]));
  return carveForm({
    K: 2.7, box: [-9, 9, -6.6, 13.2, -9.4, 9.6], shell: 0.6, blend: 1.1, core: SNOW[1],
    shapes: [
      ell('hair', [0, 4.2, -0.4], [4.3, 4.3, 4.3]),
      ell('hair', [0, 6.6, -0.6], [2.5, 3, 3.9], { rot: [-0.2, 0, 0] }),
      // The face: a heavy brow over deep sockets, high cheekbones, a broad short muzzle.
      loft('skin', 'z', [[0.4, 0, 1.6, 3.6, 2.4, 2], [3, 0, 1.5, 3.4, 2.5, 1.7], [5.2, 0, 1.3, 2.9, 2.1, 1.35], [6.9, 0, 1.15, 2.35, 1.5, 1.1], [7.7, 0, 1.1, 1.7, 1, 0.9]]),
      pair(ell('skin', [3, 2.1, 3.9], [1.45, 1.15, 1.7], { rot: [0, 0.3, -0.3] })),
      pair(path('brow', [[0.1, 4.5, 5.9], [1.9, 5.3, 5.8], [3.8, 5, 4.2]], 0.95, 0.86)),
      path('skin', [[0, 4, 5.6], [0, 2.7, 7]], 0.85, 1),
      ell('nose', [0, 2.5, 7.3], [1.5, 0.8, 0.85]),
      pair(ell('nose', [1.05, 2.2, 7.2], [0.72, 0.62, 0.75])),
      ...mane,
      ...both((s) => [
        path('tooth', [[s * 1.75, 0.5, 6.4], [s * 1.95, -1.1, 6.9], [s * 1.8, -2.4, 6.7]], 0.62, 0.14, { hard: true }),
        ...[[0.32, 7.5, 0.9], [0.95, 7.3, 1], [2.3, 5.2, 1.1], [2.5, 4, 0.9]].map(([x, z, l]) => path('tooth', [[s * x, 0.3, z], [s * x, 0.3 - l, z + 0.1]], 0.34, 0.16, { hard: true })),
      ]),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z } = q;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.25 + q.shape.along(q.x, y, z) * 0.8));
      if (q.tag === 'shag') return shagPaint(q, 0.04);
      if (q.tag === 'nose') return q.d > 0.02 ? 0 : z > 7.3 && hypot((x - 0.95) / 0.42, (y - 2.15) / 0.34) < 1 ? 0x030509 : flat(q, LIP, y > 2.7 ? 0.3 : 0.14);
      // The roof of its mouth.
      if (z > 2 && y < 0.3 && q.ny < -0.4) return q.d > 0 ? 0 : x > 2.1 || z > 6.9 ? GUM[1] : toneAt(GUM, z * 1.2 % 1 < 0.4 ? 0.7 : 0.4);
      const eye = q.tag === 'brow' ? 9 : sqrt(((x - EYE[0]) / 1.12) ** 2 + ((y - EYE[1] - (x - EYE[0]) * 0.3) / 0.8) ** 2 + ((z - EYE[2]) / 2.1) ** 2);
      if (eye < 1) {
        if (q.d > -0.12) return 0;
        return hypot(x - EYE[0] + 0.12, (y - EYE[1]) * 1.2) < 0.42 ? 0xf2fdff | GLOW : eye < 0.8 ? 0x6fd4ff | GLOW : 0x1f8fe0 | GLOW;
      }
      if (eye < 1.75) return flat(q, LIP, -0.06);
      if (q.tag === 'brow' && y < 5 + (tuft(x * 1.4, 1, 4).id - 0.5) * 0.7) return flat(q, HIDE, 0.02);
      if (q.tag === 'skin' || (z > 3.6 && x < 3.4 && y < 4.4)) {
        // Lips drawn back off its teeth, and the skin over its nose in creases.
        if (y < 0.75) return flat(q, LIP, 0.12);
        const crease = z > 4.6 && z < 7.2 && y > 1.6 && (z * 0.8 + x * 0.5) % 1 < 0.3 ? -0.24 : 0;
        const cheek = z < 4.6 && y < 3.4 && (y * 0.9 - x * 0.7 + 9) % 1 < 0.26 ? -0.16 : 0;
        return flat(q, HIDE, 0.16 + crease + cheek);
      }
      const run = z > 1 ? 14 - z + (7 - y) * 0.2 : 13 - z;
      return coat(q, run + (y < 3 ? (3 - y) * 0.6 : 0), atan2(q.x, y - 1) * 4.4, { size: 2.3, wide: 1.1, lip: 0.5, dim: 0.1 });
    },
  });
};

const jaw = () => {
  const beard = [];
  for (let i = 0; i < 5; i++) beard.push(pair(lockOf([0.5 + i * 0.68, -1.9 + i * 0.2, 5.1 - i * 1.25], [0.1 + i * 0.12, -1, 0.3 - i * 0.12], 3.9 - i * 0.3 + (i % 2) * 0.7, 1.05, [0, -0.4, -0.5], i % 2 === 0)));
  for (let i = 0; i < 3; i++) beard.push(pair(lockOf([0.9 + i * 0.7, -2.2, 2.8 - i], [0.12, -1, -0.1], 4.2 - i * 0.5, 1.1, [0, 0, -0.5], i === 1)));
  return carveEven({
    K: 2.7, box: [-5, 5, -10, 4, -2.6, 7.4], shell: 0.3, blend: 0.9, core: HIDE[1],
    shapes: [
      loft('skin', 'z', [[-2, 0, -1, 3.1, 0.9, 1.5], [1.4, 0, -0.9, 3, 0.9, 1.5], [3.6, 0, -0.75, 2.6, 0.85, 1.35], [5.4, 0, -0.6, 1.9, 0.75, 1.1]]),
      path('tongue', [[0, -0.1, 0], [0, 0.3, 2.6], [0, 0, 4.6]], 1.15, 0.8, { flat: 1.3 }),
      // Its tusks.
      path('tooth', [[2.2, -0.4, 4.2], [3, 0.9, 4.7], [3.15, 2.5, 4.5]], 0.7, 0.15, { hard: true }),
      ...[[0.35, 5.4, 0.8], [1.05, 5.1, 0.9], [2.5, 2.8, 1], [2.6, 1.6, 0.8]].map(([x, z, l]) => path('tooth', [[x, -0.2, z], [x, -0.1 + l, z]], 0.36, 0.17, { hard: true })),
      ...beard,
    ],
    paint(q) {
      const x = abs(q.x);
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.22 + q.shape.along(q.x, q.y, q.z) * 0.8));
      if (q.tag === 'tongue') return q.d > 0 ? 0 : x < 0.18 ? TONGUE[0] : flat(q, TONGUE, 0.1);
      if (q.tag === 'shag') return shagPaint(q, 0.02);
      if (q.ny > 0.5 && q.y > -0.9) return q.d > 0 ? 0 : x > 1.7 ? GUM[2] : GUM[1];
      return flat(q, q.y > -1.1 ? LIP : HIDE, 0.1);
    },
  });
};

let form = null;
export function snowYetiForm() {
  if (form) return form;
  form = joinForms([], 0.1, [
    ['hips', hips], ['chest', chest], ['head', head], ['jaw', jaw], ['flapF', flap(2.7, 7.4, 2.3)], ['flapB', flap(3.3, 6.2, 4.1)],
    ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }], ['fingerL', fingers, { twin: 'fingerR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shinL', shin, { twin: 'shinR' }], ['footL', foot, { twin: 'footR' }],
  ]);
  return form;
}
