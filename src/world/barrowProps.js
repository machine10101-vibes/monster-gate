import { VoxelModel, clamp, hash3 } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { GLOW } from '../entities/piratePaint.js';
import { both, carveForm, ell, hoop, path, slab, toneAt, vnoise as grain } from '../entities/giantForm.js';
import { ball, beddedRock, cast, castVoxels, outcrop, ribCage, rootFall } from './denStone.js';
import { J, blob, bundle } from './models.js';

/**
 * What the Barrow Kings left under Wyndmere Moor, as voxel models: the stones the Antlered Barrow
 * (src/world/morrowgauntDen.js) is built of, the dead kings in it with all that was buried with them, the shrines they
 * raised to the Stag, and the throne of shed antlers it stands before. Shaped by seed alone.
 */

const lit = (c) => c | GLOW;
const frac = (v) => v - Math.floor(v);

/** Weathered sarsen, dark to light, with what grows on it; old bone; bronze; grave linen; peat and turf. */
const STONE = [0x1f2628, 0x353e40, 0x4f595a, 0x6d7774, 0x909789, 0xb6baa6];
const LICHEN = [0x76854c, 0x9ca868];
const MOSS = [0x24381f, 0x38562a, 0x557636];
const BONE = [0x4c4230, 0x7c6d50, 0xa89a78, 0xcfc3a0, 0xeee5ca];
const BRONZE = [0x2e2213, 0x5a4220, 0x8a6632, 0xb98e4a, 0xe6bd72];
const GOLD = [0x5e3f10, 0x90661c, 0xc4922e, 0xeabb48, 0xffe594];
const IRON = [0x202428, 0x363c42, 0x545c64, 0x7a848c];
const LINEN = [0x3a3734, 0x5c5852, 0x827d73, 0xa8a396, 0xcac5b6];
const PEAT = [0x1a1511, 0x2c241c, 0x40352a];
const ROOT = [0x241a12, 0x3c2c1e, 0x5a442e, 0x7a6044];
const FIRE = [0x12a058, 0x3cff8a, 0xc8ffd8].map(lit);
const WAX = [0xa8987c, 0xd6c8a8, 0xf0e6cc];
const FLAME = [0xff9430, 0xffe6a8].map(lit);

/** Barrow rock, in beds. */
export const barrowRock = beddedRock({ lo: 0x20282a, hi: 0x79837c, seam: 0.7 });

/** A sarsen's skin: lit from above, dark in its folds, pitted, lichen in pale blooms, moss on whatever lies flat. */
function sarsen(q, seed, more = 0) {
  const n = grain(q.x * 0.2, q.y * 0.2, q.z * 0.2, seed);
  const fine = hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), seed + 1);
  if (q.ny > 0.62 && n > 0.42 + fine * 0.2) return MOSS[fine > 0.7 ? 2 : fine > 0.3 ? 1 : 0];
  if (n > 0.7 && fine > 0.25) return LICHEN[fine > 0.7 ? 1 : 0];
  return toneAt(STONE, 0.44 + q.ny * 0.2 + q.nz * 0.05 - q.crease * 0.28 + (n - 0.5) * 0.42 + (fine > 0.9 ? -0.14 : 0) + more);
}
const bone = (q, seed, more = 0) => toneAt(BONE, 0.62 + q.ny * 0.2 - q.crease * 0.4 + (grain(q.x * 0.4, q.y * 0.4, q.z * 0.4, seed) - 0.5) * 0.36 + more);
/** Bronze that has lain in the wet: gone green in patches. */
function bronze(q, more = 0) {
  const n = grain(q.x * 0.4, q.y * 0.4, q.z * 0.4, 61);
  return n > 0.62 ? (n > 0.72 ? 0x4c8c74 : 0x376a58) : toneAt(BRONZE, 0.48 + q.ny * 0.3 + more - q.crease * 0.3 + (n - 0.4) * 0.3);
}
/** The Stag's sign, a line wound in on itself: true on the groove. */
const wound = (u, v, r0, wide = 3) => {
  const r = Math.hypot(u, v);
  return r < r0 && Math.abs(frac(r / wide - Math.atan2(v, u) / 6.2832 + 8) - 0.5) < 0.17;
};

/* ------------------------------------------------------------ the Stag ------------------------------------------------------------ */

/**
 * One antler as shapes: a beam that sweeps out, back and up from `p`, `s` the side it grows on and `k` its size (a beam
 * is about 30 units long at 1), tines standing off its upper edge. `lean` tips it forward.
 */
function antler(tag, p, s, k, lean = 0, tines = 5) {
  const beam = [[0, 0, 0], [5.6, 7, -3], [12, 15, -4.4], [15.6, 24.6, -2.4], [13.6, 33, 2.4]].map(([x, y, z]) => [p[0] + s * x * k, p[1] + y * k, p[2] + (z + lean * y) * k]);
  const out = [path(tag, beam, 1.75 * k, 0.6 * k, { hard: true })];
  const at = (t) => {
    const f = clamp(t, 0, 0.999) * (beam.length - 1);
    const i = Math.floor(f);
    return beam[i].map((v, a) => v + (beam[i + 1][a] - v) * (f - i));
  };
  for (let j = 0; j < tines; j++) {
    const t = 0.1 + (j / tines) * 0.76;
    const b = at(t);
    const len = (10.6 - j * 1.1) * k;
    // The brow tine reaches forward, the rest up and a little in.
    const d = j === 0 ? [s * 0.2, 0.5, 0.84] : [-s * 0.32, 0.9, 0.3 - j * 0.05];
    out.push(path(tag, [b, [b[0] + d[0] * len * 0.55, b[1] + d[1] * len * 0.45, b[2] + d[2] * len * 0.6], [b[0] + d[0] * len * 0.7, b[1] + d[1] * len, b[2] + d[2] * len]], 1.15 * k, 0.32 * k, { hard: true }));
  }
  return out;
}

/** A stag's skull with its antlers, muzzle to +z and down, its brow at `p`. `horn` is how large the antlers are to the skull. */
function stagSkull(p, k, horn = 1, tines = 5) {
  const at = (x, y, z) => [p[0] + x * k, p[1] + y * k, p[2] + z * k];
  return [
    ell('bone', at(0, 0, 0), [4 * k, 3.7 * k, 4.4 * k]),
    path('bone', [at(0, -0.6, 3), at(0, -3.4, 9), at(0, -6.4, 14)], 3.1 * k, 1.7 * k),
    ell('dark', at(0, -5.2, 14.8), [1.3 * k, 1.1 * k, 1.2 * k], { hard: true }),
    ...both((s) => [
      ell('eye', at(s * 3.2, -0.5, 2.6), [1.35 * k, 1.35 * k, 1.5 * k], { hard: true }),
      path('bone', [at(s * 3.3, 1.2, 3.2), at(s * 3.6, -2, 5.2), at(s * 2.4, -3.8, 8)], 0.95 * k, 0.7 * k, { hard: true }),
      ...antler('horn', at(s * 2.2, 2.4, -1), s, k * horn, 0, tines),
    ]),
  ];
}
/** What a stag's skull is painted, for a painter that carries one. */
function skullPaint(q, seed) {
  if (q.tag === 'bone') return Math.abs(q.x) < 0.5 && q.nz > 0.2 ? BONE[1] : bone(q, seed);
  if (q.tag === 'dark') return BONE[0];
  if (q.tag === 'eye') return FIRE[q.nz > 0.5 ? 1 : 0];
  if (q.tag === 'horn') {
    const t = q.shape.along(q.x, q.y, q.z);
    const n = hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), seed + 3);
    return t < 0.4 && q.ny > 0.3 && n > 0.62 ? MOSS[1] : toneAt(BONE, 0.2 + t * 0.66 + q.ny * 0.14 + (n - 0.5) * 0.12);
  }
  return 0;
}

/** A grave lantern's shapes, its top at `p`: bronze, a hand and a half high, corpse-fire in it. */
const lantern = ([x, y, z], k = 1) => [
  path('iron', [[x, y + 1 * k, z], [x, y - 0.6 * k, z]], 0.5 * k, 0.5 * k, { hard: true }),
  ell('cap', [x, y - 1.6 * k, z], [3 * k, 1.3 * k, 3 * k], { hard: true }),
  ell('fire', [x, y - 5.4 * k, z], [1.7 * k, 2.8 * k, 1.7 * k], { hard: true }),
  ell('cap', [x, y - 9 * k, z], [2.8 * k, 1.1 * k, 2.8 * k], { hard: true }),
  ...[0, 1, 2, 3].map((i) => path('cap', [[x + Math.cos(i * 1.571 + 0.785) * 2.6 * k, y - 2 * k, z + Math.sin(i * 1.571 + 0.785) * 2.6 * k], [x + Math.cos(i * 1.571 + 0.785) * 2.5 * k, y - 9 * k, z + Math.sin(i * 1.571 + 0.785) * 2.5 * k]], 0.5 * k, 0.5 * k, { hard: true })),
];
/** Paints the small tags the pieces below share. */
function common(q, seed) {
  if (q.tag === 'fire') return FIRE[q.ny > 0.1 ? 2 : 1];
  if (q.tag === 'cap') return bronze(q);
  if (q.tag === 'iron') return toneAt(IRON, 0.4 + q.ny * 0.3 + (frac(q.y * 0.4) < 0.3 ? -0.2 : 0.1));
  if (q.tag === 'gold') return toneAt(GOLD, 0.54 + q.ny * 0.34 - q.crease * 0.2 + (hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 71) - 0.5) * 0.24);
  if (q.tag === 'root') return toneAt(ROOT, 0.4 + q.ny * 0.3 + (grain(q.x * 0.6, q.y * 0.2, q.z * 0.6, 63) - 0.5) * 0.6);
  if (q.tag === 'moss') return MOSS[Math.floor(hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 64) * 3)];
  return skullPaint(q, seed);
}

/* ------------------------------------------------------------ the great stones ------------------------------------------------------------ */

/** Where a trilithon's lantern burns: metres up from its foot. */
export const LANTERN_Y = 3.75;
/**
 * A trilithon over the passage: two sarsens and the beam laid across them, a stag's skull set over the way, roots split
 * down through it, a grave lantern on its chain. `half` is how far each upright stands from the middle, in metres.
 */
export function buildTrilithon(half, seed = 1) {
  const u = 0.125;
  const U = half / u;
  const r = (k) => hash3(k, 7, 3, seed) - 0.5;
  const shapes = [
    slab('beam', [r(1) * 2, 53.4, 0], [U + 9.4, 5.6, 7], 3, { rot: [0, 0, r(2) * 0.05] }),
    slab('beam', [-U * 0.52 + r(3) * 4, 61.4, -0.6], [U * 0.42, 3.4, 5.6], 2.2, { rot: [0, 0.05, 0.04] }),
    ell('moss', [U * 0.5, 59.6, 0], [U * 0.5, 2.6, 6.4]),
  ];
  for (const s of [-1, 1]) {
    const lean = -s * 0.035 + r(4 + s) * 0.03;
    shapes.push(slab('post', [s * (U + 0.6), 23, 0], [5.8, 27, 5.6], 3, { rot: [r(8 + s) * 0.05, r(6 + s) * 0.3, lean] }));
    shapes.push(ell('post', [s * (U + 4.6), 0.6, 3.6], [5.2, 4, 4.2]), ell('post', [s * (U - 3.4), -0.4, -3.6], [4.6, 3.2, 4]));
    shapes.push(ell('moss', [s * (U + 1), 0.4, 5], [6.6, 1.9, 3.8]));
    // Wedges between post and beam.
    shapes.push(slab('beam', [s * (U - 3.6), 47.4, 1], [3, 1.2, 4], 0.6, { rot: [0, 0, s * 0.12] }));
  }
  // Roots come down over the beam, and split.
  for (let k = 0; k < 9; k++) {
    const x = (k / 8 - 0.5) * 2 * (U - 2) + r(20 + k) * 5;
    const len = 9 + (hash3(k, 9, 1, seed) * 18) * (0.4 + Math.abs(x) / U);
    const side = k % 3 === 0 ? -1 : 1;
    shapes.push(path('root', [[x + r(30 + k) * 6, 62, side * 3], [x, 57.6, side * 7.3], [x + r(40 + k) * 2, 48, side * 7.4], [x + r(50 + k) * 6, 48 - len, side * 5.4]], 1.05, 0.32, { hard: true }));
  }
  for (let k = 0; k < 4; k++) shapes.push(hoop('iron', [0, 46.8 - k * 2.1, 0], 0.95, 0.42, k % 2 ? 'x' : 'z'));
  shapes.push(...lantern([0, 38.6, 0], 1.12), ...stagSkull([0, 57.4, 8.6], 1.06, 0.74, 5));
  const form = carveForm({
    K: 0.95, box: [-(U + 13), U + 13, -1, 84, -12, 27], shapes, blend: 1.5, core: STONE[1],
    paint(q) {
      const c = common(q, seed);
      if (c) return c;
      // The Stag's sign on the inner faces of the posts and along the beam.
      if (q.nz > 0.75) {
        const x = Math.abs(q.x) - U - 0.6;
        if (q.tag === 'post' && (wound(x, q.y - 32, 4.6, 2.5) || wound(x, q.y - 21, 4.2, 2.5))) return FIRE[0];
        if (q.tag === 'beam' && q.y < 58 && Math.abs(q.x) > 13 && Math.abs(q.y - 53.4 - Math.sin(q.x * 0.62) * 2) < 0.62) return STONE[0];
      }
      return sarsen(q, seed);
    },
  });
  return cast(form, u);
}

/**
 * A stone set on its end: rough-hewn, leaning, a mane of moss on its crown, the Stag's sign cut in its face and alight.
 * `tall` in units of 0.125 m. `sign` 0 is the wound line, 1 antlers, 2 plain cups.
 */
export function buildStandingStone(seed, tall = 34, sign = seed % 3) {
  const r = (k) => hash3(k, 5, 1, seed) - 0.5;
  const w = 5 + tall * 0.07 + r(1) * 2.4;
  const h = tall / 2;
  const cy = tall * 0.6;
  const s0 = seed % 2 ? 1 : -1;
  const shapes = [
    slab('stone', [0, h, 0], [w, h + 1, 4], 2.8, { rot: [0, r(2) * 0.3, r(3) * 0.12] }),
    slab('stone', [r(4) * 3, tall - 2, 0], [w * 0.66, 4.4, 3.4], 2.4, { rot: [0, 0, s0 * 0.3] }),
    ell('stone', [w * 0.7 * s0, 1, 1.4], [4.6, 3.6, 4.4]), ell('stone', [-w * 0.6 * s0, 0.4, 1], [4, 2.8, 4.2]),
    ell('moss', [r(5) * 6, 0.2, 3.6], [w * 0.9, 1.7, 3.4]),
  ];
  const form = carveForm({
    K: 1, box: [-14, 14, -1, tall + 5, -9, 10], shapes, blend: 1.3, core: STONE[1],
    paint(q) {
      if (q.tag === 'moss') return common(q, seed);
      if (q.nz > 0.7) {
        const y = q.y - cy;
        if (sign === 0 && wound(q.x, y, w - 1.4, 2.6)) return FIRE[hash3(Math.floor(q.x), Math.floor(q.y), 2, seed) > 0.75 ? 1 : 0];
        if (sign === 1) {
          // A stag's head drawn in a few lines: the long face, and the antlers off it.
          const x = Math.abs(q.x);
          const beam = Math.abs(x - 0.9 - Math.max(0, y) * 0.62 + Math.max(0, y - 5) * 0.5) < 0.62 && y > 0 && y < 9;
          const tine = [2.4, 4.8, 7].some((t) => Math.abs(x + 0.2 - t * 0.5 + (y - t) * 0.45) < 0.56 && y > t && y < t + 2.6);
          if ((x < 1.7 - Math.max(0, -y) * 0.16 && y <= 0 && y > -6.4 && x > 0.8 - Math.max(0, -y - 3) * 0.3) || beam || tine) return FIRE[0];
        }
        if (sign === 2 && [[0, 4.4], [-3, 0.6], [3, 0.6], [0, -3.4]].some(([a, b]) => Math.abs(Math.hypot(q.x - a, y - b) - 1.7) < 0.62)) return FIRE[0];
        if (Math.abs(q.y - tall * 0.24 - Math.sin(q.x * 0.9 + seed) * 1.1) < 0.6) return STONE[0];
      }
      return sarsen(q, seed);
    },
  });
  return cast(form, 0.125);
}

/** A stone of the ring in the chamber: twice a hunter's height and more, the wound sign down its whole face, dead men's offerings at its foot. */
export function buildRingStone(seed) {
  const tall = 52 + (seed % 3) * 5;
  const r = (k) => hash3(k, 6, 2, seed) - 0.5;
  const s0 = seed % 2 ? 1 : -1;
  const shapes = [
    slab('stone', [0, tall * 0.42, 0], [10.4, tall * 0.44, 6.4], 4, { rot: [0, 0, s0 * 0.02] }),
    slab('stone', [s0 * 1.6, tall * 0.84, -0.4], [7.6, tall * 0.17, 5.2], 3.6, { rot: [0, 0, s0 * 0.12] }),
    ell('stone', [9, 1, 2.6], [5.4, 4.6, 5.4]), ell('stone', [-8.6, 0.8, -1], [6, 3.8, 6]), ell('stone', [2, 0.4, 7], [6.2, 2.4, 3.6]),
    ell('moss', [-3, 0.4, 7.4], [7, 1.8, 4]),
  ];
  for (let k = 0; k < 4; k++) shapes.push(path('root', [[r(k) * 18, tall * 0.9, -4], [r(k + 5) * 20, tall * 0.6, 7 * (k % 2 ? 1 : -1)], [r(k + 9) * 22, 0, 8 * (k % 2 ? 1 : -1)]], 0.9, 0.5, { hard: true }));
  // Candles and a skull left at the foot of it.
  for (const [x, z, h] of [[-5, 9.4, 4], [-2.6, 10.4, 6], [-0.6, 9.4, 3], [6.4, 9.6, 5]]) shapes.push(path('wax', [[x, 0, z], [x, h, z]], 0.95, 0.8, { hard: true }), ell('flame', [x, h + 1.7, z], [0.7, 1.2, 0.7], { hard: true }));
  shapes.push(ell('skull', [3, 2.4, 10.4], [2.1, 2.2, 2.3], { hard: true }), ell('dark', [2.2, 2.4, 12.4], [0.6, 0.7, 0.7], { hard: true }), ell('dark', [3.8, 2.4, 12.4], [0.6, 0.7, 0.7], { hard: true }));
  const form = carveForm({
    K: 0.95, box: [-17, 17, -1, tall + 7, -11, 15], shapes, blend: 1.8, core: STONE[1],
    paint(q) {
      if (q.tag === 'wax') return WAX[hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 5) > 0.6 ? 2 : 1];
      if (q.tag === 'flame') return FLAME[q.ny > 0 ? 1 : 0];
      if (q.tag === 'skull') return bone(q, seed, 0.1);
      const c = common(q, seed);
      if (c) return c;
      if (q.nz > 0.7) {
        if (wound(q.x, q.y - tall * 0.66, 8, 3.2)) return FIRE[hash3(Math.floor(q.x / 2), Math.floor(q.y / 2), 2, seed) > 0.7 ? 1 : 0];
        // Two more run off it down the stone, joined by a line.
        for (const [a, b, w] of [[-4, 0.4, 4.4], [4, 0.27, 4.4]]) if (wound(q.x - a, q.y - tall * b, w, 2.6)) return FIRE[0];
      }
      return sarsen(q, seed);
    },
  });
  return cast(form, 0.125);
}

/** One of the ring that fell long ago: it lies along z, broken in two, the moor grown over it. */
export function buildFallenStone(seed) {
  const shapes = [
    slab('stone', [0, 5, -11], [8.6, 5, 13], 3, { rot: [0.05, 0, 0.06] }),
    slab('stone', [1.4, 4.2, 15], [7.8, 4.6, 10.4], 3, { rot: [-0.09, 0.2, -0.08] }),
    ell('stone', [-7.6, 0.6, 3], [4, 2.8, 4]), ell('stone', [8.4, 0.4, 2], [3.4, 2, 3.2]), ell('stone', [6, 0.2, 27], [3, 2, 3]),
    ell('moss', [-3, 9.4, -14], [6.6, 1.6, 8]), ell('moss', [0, 0.2, -2], [11, 1.4, 20]),
  ];
  const form = carveForm({
    K: 1, box: [-15, 15, -1, 13, -28, 31], shapes, blend: 1.2, core: STONE[1],
    paint(q) {
      if (q.tag === 'moss') return common(q, seed);
      if (q.ny > 0.7 && wound(q.x - 1, q.z - 14, 6, 2.8)) return FIRE[0];
      return sarsen(q, seed);
    },
  });
  return cast(form, 0.125);
}

/* ------------------------------------------------------------ the kings ------------------------------------------------------------ */

/**
 * A guardian carved out of the rock, three times a hunter's height: a king on a stone seat in a coat of scales, a stag's
 * skull for a helm, both hands on the pommel of the sword that stands between his feet. He faces +z.
 */
export function buildBarrowGuardian(seed = 1) {
  const shapes = [
    slab('seat', [0, 5, -4], [13, 6, 9], 1.4), slab('seat', [0, 23, -10.5], [12.4, 20, 3], 1.6),
    slab('seat', [0, 0.6, 5], [14.4, 1.8, 11], 0.8),
    ell('coat', [0, 24, -2.4], [8.2, 11, 6]), ell('coat', [0, 14.6, 0], [9, 5.4, 8]),
    ell('coat', [0, 33, -2], [9, 4.4, 5.2]),
    path('cloak', [[0, 35, -5], [0, 22, -8], [0, 8, -8]], 9, 11.4, { flat: 1.15 }),
    ell('neck', [0, 36.6, -0.6], [3.4, 3.4, 3.2]),
    path('beard', [[0, 36, 4], [0, 30, 6], [0, 25, 5.4]], 3, 1.1),
    // The sword: point down between his feet.
    slab('blade', [0, 11.4, 13.4], [1.9, 11, 0.8], 0.6), slab('hilt', [0, 23, 13.4], [6, 1.1, 1.4], 0.6), path('grip', [[0, 23, 13.4], [0, 28.6, 13.4]], 1.1, 1.1, { hard: true }), ell('hilt', [0, 29.6, 13.4], 1.9, { hard: true }),
    ...both((s) => [
      ell('plate', [s * 9.6, 33.4, -1.6], [4.8, 4, 5]), ell('plate', [s * 10.4, 30.6, -1.2], [4, 2.6, 4.4], { hard: true }),
      path('arm', [[s * 10.4, 30.6, -1], [s * 11.4, 23.4, 3], [s * 5.4, 25.6, 9.4], [s * 1.6, 27, 12.6]], 3, 2),
      ell('plate', [s * 11.2, 23.6, 3.2], [2.9, 2.9, 3.2], { hard: true }),
      ell('hand', [s * 1.7, 27.4, 13.2], [2.3, 2.1, 2.3]),
      path('leg', [[s * 5, 14.6, 1], [s * 6.6, 14.8, 9.6]], 4.3, 3.7), path('leg', [[s * 6.6, 14.4, 10], [s * 6.8, 3, 9.8]], 3.4, 2.7),
      ell('plate', [s * 6.6, 14.8, 11.4], [3.4, 3.4, 2.8], { hard: true }), ell('boot', [s * 7, 2.8, 12.4], [3, 2.1, 4.6]),
    ]),
    ...stagSkull([0, 41.4, 0.6], 1.16, 0.66, 5),
  ];
  const form = carveForm({
    K: 1.05, box: [-23, 23, -1, 74, -15, 22], shapes, blend: 1.2, core: STONE[1],
    paint(q) {
      if (q.tag === 'bone') return sarsen(q, seed + 4, 0.2);
      if (q.tag === 'horn') return q.shape.along(q.x, q.y, q.z) > 0.72 ? BONE[3] : sarsen(q, seed + 5, 0.14);
      const c = common(q, seed);
      if (c) return c;
      if (q.tag === 'coat') {
        const row = q.y * 0.42;
        const f = frac(row);
        const g = Math.abs(frac(Math.atan2(q.x, q.z + 6) * 3.4 + (Math.floor(row) & 1) * 0.5) - 0.5) * 2;
        return sarsen(q, seed, f < 0.2 + g * 0.2 ? -0.22 : 0.04);
      }
      if (q.tag === 'cloak') return sarsen(q, seed, Math.sin(q.x * 1.3) * 0.12 - 0.12);
      if (q.tag === 'beard') return sarsen(q, seed, frac(q.x * 0.6 + Math.sin(q.y * 0.6) * 0.3) < 0.3 ? -0.2 : 0.16);
      if (q.tag === 'plate') return q.crease > 0.25 ? STONE[1] : bronze(q, 0.06);
      if (q.tag === 'hilt' || q.tag === 'grip') return bronze(q, 0.18);
      if (q.tag === 'blade') return Math.abs(q.x) < 0.5 && frac(q.y * 0.2) < 0.6 ? FIRE[0] : toneAt(IRON, 0.7 + q.nz * 0.2 - (Math.abs(q.x) > 1.2 ? 0.2 : 0));
      if (q.tag === 'seat' && q.nz > 0.7 && q.y > 2 && q.y < 10 && Math.abs(Math.abs(q.x) - 9) < 3 && wound(Math.abs(q.x) - 9.6, q.y - 6, 3, 2)) return FIRE[0];
      return sarsen(q, seed);
    },
  });
  return cast(form, 0.115);
}

/**
 * A king on his bier: linen-wrapped on a slab of stone, crowned, his hands on his sword, his shield against the side,
 * coin and cups about him and candles burned down at his head and feet. It lies along x, its good side to +z.
 */
export function buildKingBier(seed) {
  const s0 = seed % 2 ? 1 : -1;
  const X = (x) => x * s0;
  const shapes = [
    slab('stone', [0, 5, 0], [19, 2, 8.4], 1), slab('stone', [0, 1.6, 0], [16.4, 3, 6.4], 0.8), slab('stone', [0, 0.2, 0], [21, 1, 9.6], 0.6),
    path('linen', [[X(-11), 9.4, 0], [X(-3), 9.6, 0], [X(8), 9, 0], [X(14), 9, 0]], 3.5, 1.9),
    ell('linen', [X(-6.6), 9.8, 0], [4.4, 3, 5]), ell('linen', [X(14.4), 10, 0], [1.6, 2.4, 2.6]),
    ell('skull', [X(-13.4), 10.4, 0], [2.7, 2.6, 2.5], { hard: true }), ell('dark', [X(-13), 12.2, 1.1], [0.8, 0.8, 0.7], { hard: true }), ell('dark', [X(-13), 12.2, -1.1], [0.8, 0.8, 0.7], { hard: true }),
    hoop('gold', [X(-15), 10.6, 0], 2.9, 0.6, 'x', { h: 1.8 }),
    slab('blade', [X(3.4), 12.6, 0], [9, 0.5, 1], 0.4), slab('gold', [X(-5.6), 12.6, 0], [0.8, 0.8, 3.2], 0.5), path('gold', [[X(-6), 12.6, 0], [X(-9), 12.6, 0]], 0.7, 0.9, { hard: true }),
    path('linen', [[X(-7), 10.8, 4.4], [X(-4), 12.4, 2.4], [X(-6), 13, 0.6]], 1.5, 1.1), path('linen', [[X(-7), 10.8, -4.4], [X(-4), 12.4, -2.4], [X(-6.6), 13, -0.6]], 1.5, 1.1),
    // His shield, leant on the slab, and what the living left him.
    ell('shield', [X(6), 5, 10], [5.6, 5.6, 1.5], { rot: [-0.3, 0, 0], hard: true }), ell('gold', [X(6), 5.4, 11.6], [1.4, 1.4, 0.9], { hard: true }),
    ell('gold', [X(-4), 0.8, 11.4], [4.4, 1.5, 2.6], { hard: true }), path('gold', [[X(-9), 0, 11], [X(-9), 2.4, 11], [X(-9), 4.4, 11]], 0.5, 1.6, { hard: true }), ell('gold', [X(-1.4), 1.8, 12], [1.2, 1.4, 1.2], { hard: true }),
  ];
  for (const [x, z, h] of [[-18, 5.6, 5], [-17, 7.4, 3], [-18.4, -5.4, 6], [17.6, 6, 4], [18.4, 4.4, 6], [17.4, -5.8, 4]]) shapes.push(path('wax', [[X(x), 7, z], [X(x), 7 + h, z]], 0.95, 0.75, { hard: true }), ell('flame', [X(x), 8.8 + h, z], [0.7, 1.2, 0.7], { hard: true }));
  const form = carveForm({
    K: 1.15, box: [-23, 23, -1, 17, -11, 15], shapes, blend: 0.9, core: STONE[1],
    paint(q) {
      if (q.tag === 'linen') return toneAt(LINEN, 0.56 + q.ny * 0.24 - q.crease * 0.3 + (frac(q.x * 0.52 + q.z * 0.22 + Math.sin(q.z) * 0.1) < 0.26 ? -0.28 : 0));
      if (q.tag === 'wax') return WAX[hash3(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 5) > 0.6 ? 2 : 1];
      if (q.tag === 'flame') return FLAME[q.ny > 0 ? 1 : 0];
      if (q.tag === 'skull') return bone(q, seed, 0.12);
      if (q.tag === 'blade') return Math.abs(q.z) < 0.4 ? IRON[1] : IRON[3];
      if (q.tag === 'shield') {
        const r = Math.hypot(q.x - X(6), q.y - 5);
        return r > 4.6 ? bronze(q) : toneAt([0x3a1614, 0x6a2620, 0x8e3a2c], 0.5 + Math.cos(Math.atan2(q.y - 5, q.x - X(6)) * 4) * 0.4);
      }
      const c = common(q, seed);
      if (c) return c;
      if (q.nz > 0.7 && q.y > 3 && Math.abs(q.y - 5 - Math.sin(q.x * 0.8) * 0.9) < 0.5) return FIRE[0];
      return sarsen(q, seed);
    },
  });
  return cast(form, 0.115);
}

/** Bones laid up in the wall: a corbelled recess, its shelves stacked with long bones and rows of skulls, a candle or two among them. Its back is to -z. */
export function buildBoneNiche(seed) {
  const Wd = 30;
  const H = 38;
  const T = 13;
  const M = new VoxelModel(Wd, H, T);
  const c0 = Wd / 2;
  const mouth = (y) => (y < 4 ? 0 : y < 22 ? 10.6 : 10.6 - ((y - 22) ** 1.35) * 0.62);
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const dx = Math.abs(x + 0.5 - c0);
    const outer = 14.6 - Math.max(0, y - 26) * 0.5 - (hash3(y >> 2, dx > 0 ? 1 : 0, 2, seed) - 0.5) * 1.6;
    if (dx > outer) continue;
    const course = Math.floor(y / 4);
    const block = Math.floor((x + (course % 2) * 4 + hash3(course, 1, 1, seed) * 3) / 7);
    const seam = y % 4 === 0 || Math.floor((x + 1 + (course % 2) * 4 + hash3(course, 1, 1, seed) * 3) / 7) !== block;
    const deep = dx < mouth(y);
    for (let z = 0; z < (deep ? 2 : T - (seam ? 1 : 0)); z++) {
      const n = grain(x * 0.2, y * 0.2, z * 0.2, seed);
      const c = toneAt(STONE, deep ? 0.12 : 0.36 + hash3(block, course, 3, seed) * 0.26 + (n - 0.5) * 0.3 - (seam ? 0.16 : 0));
      M.set(x, y, z, !deep && n > 0.64 && y > 24 ? MOSS[1] : c);
    }
  }
  const skull = (x, y, z) => {
    ball(M, x, y, z, 1.75, (a, b, c) => J(BONE[hash3(a, b, c, seed) > 0.7 ? 4 : 3], a, b, c, seed, 0.05));
    for (const s of [-1, 0]) M.set(x + s + 0.5 * (s < 0 ? -1 : 1), y, z + 1.6, BONE[0]);
    M.set(x, y - 1.6, z + 1, BONE[2]);
  };
  // Two shelves: skulls on each, long bones stacked below them.
  for (const y0 of [4, 15]) {
    for (let x = 5; x < Wd - 5; x++) for (let z = 2; z < 11; z++) M.set(x, y0 + 5, z, toneAt(STONE, 0.4 + hash3(x >> 2, y0, z >> 2, seed) * 0.2));
    for (let y = y0; y < y0 + 5; y++) for (let k = 0; k < 9; k++) {
      const x = 6 + k * 2 + (y % 2);
      const end = hash3(k, y, 4, seed) > 0.2;
      if (!end) continue;
      M.set(x, y, 9, BONE[3]);
      M.set(x + 1, y, 9, BONE[2]);
      M.set(x, y, 10, BONE[4]);
      for (let z = 3; z < 9; z++) M.set(x, y, z, BONE[1]);
    }
    for (let k = 0; k < 4; k++) if (hash3(k, y0, 6, seed) > 0.14) skull(7 + k * 5.2, y0 + 7.6, 7.6 + (k % 2) * 0.8);
  }
  for (const [x, y] of [[22, 21], [8, 10]]) {
    if (hash3(x, y, 1, seed) < 0.3) continue;
    for (let k = 0; k < 4; k++) M.set(x, y + k, 10, WAX[k > 1 ? 2 : 1]);
    M.set(x, y + 4, 10, 0xffa040, true);
    M.set(x, y + 5, 10, 0xffe6a8, true);
  }
  return castVoxels(M, 0.095, c0, 0, 3);
}

/** A ship the kings were sent off in, drawn up into the hill: clinker planks, a stag's head for its prow, shields along its side. It lies along x, prow to +x. */
export function buildGraveShip(seed = 1) {
  const L = 104;
  const H = 58;
  const T = 40;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const WOOD = [0x2a1d14, 0x3e2c1d, 0x573f29, 0x735538];
  for (let x = 6; x < 88; x++) {
    const t = (x - 6) / 82;
    const wide = Math.sin(clamp(t * 1.02, 0, 1) * Math.PI) ** 0.62 * 15 + 0.6;
    const keel = 3 + (Math.abs(t - 0.5) * 2) ** 3 * 13;
    const rail = 19 + (Math.abs(t - 0.5) * 2) ** 2.6 * 17;
    for (let y = Math.floor(keel); y < rail; y++) {
      const v = (y - keel) / (rail - keel);
      const half = wide * Math.sqrt(clamp(v * 1.25 + 0.05, 0, 1));
      const plank = Math.floor((v * 7) % 7);
      for (const s of [-1, 1]) {
        // Rotted through amidships on the near side.
        if (s > 0 && vnoise(x * 0.12, y * 0.2, seed + 3) > 0.7 && v > 0.2) continue;
        const z = zc + s * (half + (frac(v * 7) < 0.4 ? 0.7 : 0));
        const n = hash3(x >> 3, plank, s + 2, seed);
        const c = toneAt(WOOD, 0.24 + n * 0.5 + (frac(v * 7) > 0.85 ? -0.25 : 0) + (hash3(x, y, s, seed) - 0.5) * 0.2);
        for (let k = 0; k < 2; k++) M.set(x, y, z - s * k, c);
        if (x % 11 === 4 && frac(v * 7) < 0.3) M.set(x, y, z + s, BRONZE[2]);
      }
      if (x % 9 === 2 && v > 0.1) for (const s of [-1, 1]) for (let k = 2; k < 4; k++) M.set(x, y, zc + s * (half - k), WOOD[1]);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) M.set(x, rail, zc + s * (wide - k), WOOD[3]);
    // What fills her: earth, and the glint of what lies in it.
    for (let z = Math.ceil(zc - wide + 2); z < zc + wide - 2; z++) {
      const top = 13 + vnoise(x * 0.14, z * 0.18, seed) * 5 + (Math.abs(t - 0.5) * 2) ** 3 * 9;
      for (let y = top - 3; y < top; y++) M.set(x, y, z, hash3(x, 2, z, seed) > 0.93 ? GOLD[3] : toneAt(PEAT, 0.3 + hash3(x, y, z, seed) * 0.7));
    }
  }
  // Shields hung along the rail, by turns red and pale.
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    const cx = 24 + k * 9.6;
    const t = (cx - 6) / 82;
    const z = zc + s * (Math.sin(t * Math.PI) ** 0.62 * 15 + 1.8);
    if (hash3(k, s + 2, 9, seed) < 0.2) continue;
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const r = Math.hypot(x, y);
      if (r > 4.9) continue;
      const c = r < 1.5 ? BRONZE[4] : r > 3.9 ? BRONZE[2] : (Math.floor(Math.atan2(y, x) / 1.571 + 4) & 1) === (k & 1) ? 0x7c2e26 : LINEN[3];
      M.set(cx + x, 18 + y, z + (r < 1.5 ? s : 0), c);
    }
  }
  // The mast, snapped, its yard down across her and a rag of sail on it.
  for (let y = 8; y < 44; y++) ball(M, 46 + (y - 8) * 0.05, y, zc, 1.4, WOOD[1 + (y % 5 === 0 ? 1 : 0)]);
  for (let k = 0; k < 40; k++) {
    const x = 30 + k * 0.9;
    const y = 40 - k * 0.42;
    ball(M, x, y, zc + 2, 0.9, WOOD[2]);
    if (k > 4 && k < 34) for (let d = 1; d < 9 + vnoise(k * 0.4, 1, seed) * 12; d++) if (hash3(k >> 1, d >> 1, 3, seed) > 0.16) M.set(x, y - d, zc + 3 + Math.sin(k * 0.4 + d * 0.2), toneAt(LINEN, 0.3 + Math.sin(k * 0.8) * 0.16 + hash3(k, d, 1, seed) * 0.24));
  }
  const hull = castVoxels(M, 0.13, L / 2, 0, zc);
  const prow = carveForm({
    K: 1, box: [22, 62, 14, 92, -21, 21], blend: 1.4, core: WOOD[0],
    shapes: [path('wood', [[34, 22, 0], [40, 34, 0], [42, 46, 0], [41, 54, 0]], 3.4, 2.8), ...stagSkull([0, 0, 0], 1.2, 0.8, 5).map((s) => turned(s, 41, 57))],
    paint(q) {
      if (q.tag === 'wood') return toneAt(WOOD, 0.5 + q.ny * 0.2 + (frac(q.y * 0.22) < 0.16 ? -0.3 : 0) + (grain(q.x, q.y * 0.3, q.z, 4) - 0.5) * 0.4);
      return common(q, seed);
    },
  });
  return [...hull, ...cast(prow, 0.13)];
}

/** A shape made to face +z, turned to face +x and set at (x, y). */
function turned(s, x0, y0) {
  const at = (f) => (x, y, z) => f(-z, y - y0, x - x0);
  return { ...s, d: at(s.d), along: s.along && at(s.along) };
}

/* ------------------------------------------------------------ smaller things ------------------------------------------------------------ */

/** A shrine to the Stag at the wayside: its skull on a post, linen hung from the antlers, bones and bells on cords, a lantern on each side. It faces +z. */
export function buildStagTotem(seed) {
  const shapes = [
    path('root', [[0, -2, 0], [0.6, 16, 0], [0, 30, 0]], 1.9, 1.5), slab('stone', [0, 1, 0], [6, 2.4, 5], 1.4), ell('stone', [4.6, 0.6, 2], [3.4, 2.2, 3]),
    path('root', [[-11, 26.6, 0.4], [0, 27.6, 0], [11, 26, 0.4]], 1.1, 1, { hard: true }),
    ...stagSkull([0, 34, 2.4], 1.12, 0.94, 6),
    ...lantern([-10, 25.4, 0.4], 0.72), ...lantern([10, 24.8, 0.4], 0.72),
  ];
  for (const [x, len, w] of [[-5.4, 17, 2.6], [4.8, 21, 2.4], [0.2, 13, 2.2]]) shapes.push(path('linen', [[x, 27, 1.2], [x + 0.6, 27 - len * 0.5, 2.2], [x - 0.4, 27 - len, 1.4]], 0.62, 0.5, { flat: w * 1.6, hard: true }));
  for (let k = 0; k < 3; k++) shapes.push(path('cord', [[-2.4 + k * 2.4, 26.6, 2], [-2.4 + k * 2.4, 22 - k * 2, 3]], 0.3, 0.3, { hard: true }), ell('gold', [-2.4 + k * 2.4, 21 - k * 2, 3], [0.9, 1.1, 0.9], { hard: true }));
  const form = carveForm({
    K: 1.1, box: [-21, 21, -2, 71, -8, 22], shapes, blend: 0.9, core: ROOT[0],
    paint(q) {
      if (q.tag === 'linen') {
        if (q.y < 12 && hash3(Math.floor(q.x), Math.floor(q.y / 2), 1, seed) > 0.66) return 0;
        return toneAt(LINEN, 0.5 + Math.sin(q.x * 1.6) * 0.16 + (q.y - 18) * 0.014 + (grain(q.x, q.y * 0.3, 1, seed) - 0.5) * 0.3);
      }
      if (q.tag === 'cord') return ROOT[2];
      return common(q, seed) || sarsen(q, seed);
    },
  });
  return cast(form, 0.1);
}

/** Skulls, tines and grave goods in a heap. */
export function buildSkullHeap(seed) {
  const M = new VoxelModel(32, 18, 32);
  blob(M, 16, 0, 16, 14, 3.4, 13, (x, y, z) => toneAt(PEAT, 0.2 + hash3(x, y, z, seed) * 0.8), seed, 0.6);
  for (let k = 0; k < 15; k++) {
    const a = k * 2.4 + seed;
    const out = 11.4 * Math.sqrt((k + 0.4) / 15);
    const x = 16 + Math.cos(a) * out;
    const z = 16 + Math.sin(a) * out;
    const y = 3.4 + (1 - out / 12) * 6;
    const face = a + hash3(k, 3, 1, seed) * 2;
    ball(M, x, y, z, 2.2, (i, j, l) => J(BONE[hash3(i, j, l, seed) > 0.72 ? 4 : 3], i, j, l, seed, 0.06));
    const [fx, fz] = [Math.cos(face), Math.sin(face)];
    for (const s of [-1, 1]) M.set(x + fx * 1.9 - fz * s * 0.9, y + 0.2, z + fz * 1.9 + fx * s * 0.9, BONE[0]);
    ball(M, x + fx * 1.5, y - 1.7, z + fz * 1.5, 1, BONE[2]);
  }
  // Antlers thrown on top.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.2 + seed * 1.7;
    for (let i = 0; i < 15; i++) {
      const x = 16 + Math.cos(a) * (i - 5);
      const z = 16 + Math.sin(a) * (i - 5);
      const y = 9.5 + Math.sin(i * 0.22) * 4 - Math.abs(i - 6) * 0.2;
      ball(M, x, y, z, 0.8, BONE[i > 11 ? 4 : 2]);
      if (i % 4 === 2) for (let j = 1; j < 4; j++) M.set(x - Math.sin(a) * j * 0.5, y + j, z + Math.cos(a) * j * 0.5, BONE[3 + (j > 2 ? 1 : 0)]);
    }
  }
  return bundle([[M, 0.09, 16, 0.5, 16]]);
}

/** Corpse-candles run together on a flat stone. */
export function buildCandleStone(seed) {
  const M = new VoxelModel(20, 18, 20);
  blob(M, 10, 0, 10, 8.4, 3, 7.4, (x, y, z) => barrowRock(x, y, z, seed, 0.6), seed, 0.5);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const r = 5.4 * Math.sqrt(k / 9);
    const x = 10 + Math.cos(a) * r;
    const z = 10 + Math.sin(a) * r * 0.85;
    const h = 3 + Math.floor(hash3(k, 1, 2, seed) * 8);
    for (let y = 2; y < 2 + h; y++) ball(M, x, y, z, y < 4 ? 1.4 : 0.9, WAX[hash3(k, y, 2, seed) > 0.55 ? 2 : 1]);
    M.set(x, 3 + h, z, 0xff9a3a, true);
    M.set(x, 4 + h, z, 0xffeab8, true);
  }
  return bundle([[M, 0.075, 10, 0.5, 10]]);
}

/** Where the hounds lie up: a ring of gnawed bone and torn linen trodden into the peat, low enough to walk across. */
export function buildHoundBed(seed) {
  const S = 44;
  const M = new VoxelModel(S, 5, S);
  for (let x = 0; x < S; x++) for (let z = 0; z < S; z++) {
    const r = Math.hypot(x - 22, z - 22) / (18 + vnoise(x * 0.2, z * 0.2, seed) * 5);
    if (r > 1) continue;
    const top = r > 0.62 ? 1.4 + Math.sin((r - 0.62) * 8) : 0.6;
    for (let y = 0; y < top; y++) M.set(x, y, z, vnoise(x * 0.3, z * 0.3, seed + 2) > 0.64 ? LINEN[Math.floor(hash3(x, y, z, seed) * 3)] : toneAt(PEAT, 0.3 + hash3(x, y, z, seed) * 0.7));
  }
  for (let k = 0; k < 24; k++) {
    const a = k * 2.4 + seed;
    const r = 12 + hash3(k, 1, 1, seed) * 7;
    const b = a + 1.2 + hash3(k, 2, 1, seed);
    const n = 3 + Math.floor(hash3(k, 3, 1, seed) * 5);
    for (let i = 0; i < n; i++) M.set(22 + Math.cos(a) * r + Math.cos(b) * i, 2, 22 + Math.sin(a) * r + Math.sin(b) * i, BONE[i === 0 || i === n - 1 ? 4 : 3]);
  }
  return castVoxels(M, 0.08, 22, 0.6, 22);
}

/** Swords the dead were buried with, standing where they were driven in, cloth still knotted on the hilts. */
export function buildGraveSwords(seed) {
  const M = new VoxelModel(24, 26, 24);
  blob(M, 12, 0, 12, 8, 2.4, 8, (x, y, z) => toneAt(PEAT, hash3(x, y, z, seed)), seed, 0.5);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + seed;
    const x0 = 12 + Math.cos(a) * 4.4;
    const z0 = 12 + Math.sin(a) * 4.4;
    const dx = Math.cos(a) * 0.12 * (k + 0.4);
    const dz = Math.sin(a) * 0.12 * (k + 0.4);
    const h = 12 + Math.floor(hash3(k, 1, 1, seed) * 5);
    for (let y = 0; y < h; y++) for (let w = -1; w <= 1; w++) M.set(x0 + dx * y + w, y, z0 + dz * y, w === 0 ? IRON[1] : hash3(k, y, w, seed) > 0.72 ? 0x6a4630 : IRON[3]);
    for (let w = -3; w <= 3; w++) M.set(x0 + dx * h + w, h, z0 + dz * h, BRONZE[3]);
    for (let y = 1; y < 5; y++) M.set(x0 + dx * (h + y), h + y, z0 + dz * (h + y), y === 4 ? GOLD[3] : ROOT[1]);
    if (k !== 1) for (let y = 0; y < 9; y++) for (let w = 0; w < 3 - (y > 6 ? 1 : 0); w++) M.set(x0 + dx * h + 1 + w, h - y, z0 + dz * h + 1, k ? LINEN[3 - (y % 2)] : [0x7c2e26, 0x5c201c][y % 2]);
  }
  return bundle([[M, 0.095, 12, 0.5, 12]]);
}

/** A grave under the open sky or the dome: a turfed mound ringed with kerb stones, a low stone door in its side (+z), one upright at its head. */
export function buildGraveMound(seed) {
  const Wd = 46;
  const M = new VoxelModel(Wd, 24, 38);
  const cx = Wd / 2;
  const cz = 19;
  for (let x = 0; x < Wd; x++) for (let z = 0; z < 38; z++) {
    const d = Math.hypot((x + 0.5 - cx) / 20, (z + 0.5 - cz) / 15);
    if (d > 1) continue;
    const top = (1 - d ** 2.2) * 13 + (vnoise(x * 0.24, z * 0.24, seed) - 0.5) * 2;
    for (let y = Math.max(0, Math.floor(top) - 3); y <= top; y++) {
      const n = hash3(x, y, z, seed);
      M.set(x, y, z, y > top - 1.4 ? (n > 0.94 ? 0x8a5a9a : MOSS[n > 0.62 ? 2 : n > 0.24 ? 1 : 0]) : toneAt(PEAT, n));
    }
  }
  // Kerb stones round its foot.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * 6.283;
    if (Math.abs(a - 1.571) < 0.34) continue;
    const h = 3 + hash3(k, 2, 1, seed) * 3;
    blob(M, cx + Math.cos(a) * 19.6, h * 0.4, cz + Math.sin(a) * 15, 2.3, h * 0.7, 1.9, (x, y, z) => barrowRock(x, y, z, seed, 0.62), seed + k, 0.4);
  }
  // The door: two posts, a lintel, the dark behind them and a light in it.
  for (let y = 0; y < 11; y++) for (let x = -5; x <= 5; x++) for (let z = 0; z < 5; z++) {
    const post = Math.abs(x) > 2.4;
    if (y > 8 || post) M.set(cx + x, y, cz + 11.4 + z, barrowRock(Math.floor(cx + x), y, z, seed + 3, 0.66));
    else if (z < 2) M.set(cx + x, y, cz + 11.4 + z, 0x0c100e);
    else M.clear(Math.floor(cx + x), y, Math.floor(cz + 11.4 + z));
  }
  for (const y of [2, 3]) M.set(cx, y, cz + 13.4, y === 3 ? 0xc8ffd8 : 0x3cff8a, true);
  return bundle([[M, 0.1, cx, 0.5, cz]]);
}

/** A shoulder of barrow rock and earth standing out of the wall, corpse-light in its cracks. */
export const buildBarrowOutcrop = (seed) => outcrop(seed, { rock: barrowRock, glow: 0x14a85a, glowHi: 0x3cff8a, cover: MOSS[2] });
/** Roots trailing down a wall, corpse-lights caught in them. */
export const buildBarrowRoots = (seed) => rootFall(seed, { from: ROOT[3], to: ROOT[0], bud: 0x3cff8a, budHi: 0xc8ffd8, tip: ROOT[2] });
/** The ribs of one of the herd, half gone into the peat. */
export const buildHerdRibs = (seed) => ribCage(seed, { lo: BONE[1], hi: BONE[4], worn: MOSS[1], drift: (x, y, z, s) => toneAt(PEAT, hash3(x, y, z, s)) });

/** Grave linen hung from the wall's ledge, long and torn. Hangs from y 0, back to -z. */
export function buildShroud(seed) {
  const Wd = 18;
  const H = 44;
  const M = new VoxelModel(Wd, H, 6);
  for (let x = 0; x < Wd; x++) {
    const len = 24 + vnoise(x * 0.22, 1, seed) * 22 - Math.abs(x - 9) * 0.5;
    for (let y = 0; y < len; y++) {
      if (y > len * 0.45 && vnoise(x * 0.42, y * 0.16, seed + 4) > 0.66) continue;
      const z = 2 + Math.sin(x * 0.8 + seed) * 1.3 + Math.sin(y * 0.16) * 0.5;
      const fold = Math.cos(x * 0.8 + seed);
      M.set(x, H - 1 - y, z, y < 2 ? ROOT[2] : toneAt(LINEN, 0.62 + fold * 0.24 - (y / H) * 0.44 + (hash3(x, y >> 1, 1, seed) - 0.5) * 0.14));
    }
  }
  return castVoxels(M, 0.09, Wd / 2, H - 1, 1);
}

/* ------------------------------------------------------------ the throne ------------------------------------------------------------ */

/** Where fire burns on the throne: the bowls at its foot and the lanterns in its antlers, [x, y, z] in metres from its own foot. */
export const THRONE_BOWLS = [[-6.6, 1.95, 5.5], [6.6, 1.95, 5.5]];
export const THRONE_LAMPS = [[-6.3, 8.1, 1.5], [6.3, 8.1, 1.5], [-3.1, 9.6, 0.9], [3.1, 9.6, 0.9]];

/**
 * The cairn-throne: a hill of stones and skulls heaped against the end of the chamber, the seat cut in it worn smooth by
 * what lies there, and out of it an arch of the antlers the Stag has shed, each larger than the last, hung with grave
 * lanterns and with linen strung between them. Its back is to -z.
 */
export function buildCairnThrone() {
  const u = 0.15;
  const S = 128;
  const M = new VoxelModel(S, 46, 58);
  const c0 = S / 2;
  const heap = (x, z) => {
    const d = Math.hypot((x - c0) / 60, (z - 12) / 36);
    return (1 - d ** 1.5) * 40 + (vnoise(x * 0.12, z * 0.12, 5) - 0.5) * 7;
  };
  const steps = (x, z) => {
    let h = heap(x, z);
    // The way up and the seat: broad steps cut into the front of it.
    if (Math.abs(x - c0) < 15) h = Math.min(h, z > 40 ? 4 : z > 34 ? 9 : z > 28 ? 14 : z > 12 ? 18 : 99);
    return h;
  };
  for (let x = 0; x < S; x++) for (let z = 0; z < 58; z++) {
    const top = steps(x, z);
    if (top < 0.6) continue;
    for (let y = Math.max(0, Math.floor(top) - 5); y < top; y++) {
      const cut = Math.abs(x - c0) < 15 && z > 12;
      const bx = Math.floor((x + (Math.floor(y / 4) % 2) * 3) / 7);
      const by = Math.floor(y / 4);
      const bz = Math.floor((z + by * 2) / 6);
      const seam = !cut && (y % 4 === 0 || (x + (by % 2) * 3) % 7 === 0 || (z + by * 2) % 6 === 0);
      if (seam && hash3(bx, by, bz, 7) > 0.24 && y > top - 1.3) continue;
      const n = grain(x * 0.16, y * 0.16, z * 0.16, 9);
      const flat = y > top - 1.2;
      const tone = 0.32 + hash3(bx, by, bz, 8) * 0.34 + (n - 0.5) * 0.3 - (seam ? 0.2 : 0) + (cut ? 0.1 : 0);
      M.set(x, y, z, flat && !cut && n > 0.6 ? MOSS[hash3(x, y, z, 3) > 0.5 ? 2 : 1] : toneAt(STONE, tone));
    }
  }
  // Skulls set into the front of it, row on row.
  for (let k = 0; k < 74; k++) {
    const x = 6 + hash3(k, 1, 1, 21) * (S - 12);
    const z = 22 + hash3(k, 2, 1, 21) * 30;
    const h = heap(x, z);
    if (h < 3 || Math.abs(x - c0) < 18) continue;
    const big = 1.8 + hash3(k, 3, 1, 21) * 0.8;
    ball(M, x, h + 0.6, z, big, (i, j, l) => BONE[hash3(i, j, l, 22) > 0.7 ? 4 : 3]);
    for (const s of [-1, 1]) M.set(x + s * 0.9, h + 0.8, z + big, k % 6 === 0 ? 0x3cff8a : BONE[0], k % 6 === 0);
  }
  // The steps' edges, cut with the running line and lit.
  for (const [z, y] of [[57, 3], [40, 8], [34, 13]]) for (let x = c0 - 14; x < c0 + 14; x++) if (Math.abs(((x + 1) % 7) - 3) < 2.4) for (let d = 0; d < 6; d++) if (M.has(x, y, z - d) && !M.has(x, y, z - d + 1)) {
    M.set(x, y, z - d, 0x14a85a, true);
    break;
  }
  const cairn = castVoxels(M, u, c0, 1, 12);
  const shapes = [
    ...both((s) => [
      ...antler('horn', [s * 9, 30, -4], s, 1.75, 0, 7), ...antler('horn', [s * 18, 22, 2], s, 1.35, 0.1, 6), ...antler('horn', [s * 29, 12, 8], s, 1.02, 0.2, 5),
      ...antler('horn', [s * 4, 34, -6], s, 1.25, -0.08, 6), ...antler('horn', [s * 22, 6, 26], s, 0.6, 0.3, 4),
      // The arms of the seat: a skull on each.
      ...stagSkull([s * 17, 24, 18], 0.86, 0.42, 4),
    ]),
    // The oldest skull of all, over the seat.
    ...stagSkull([0, 41, 4], 2.1, 0.86, 6),
  ];
  for (const [x, y, z] of THRONE_LAMPS) shapes.push(...lantern([x / u, y / u + 6, z / u], 1.05));
  // Linen strung from tine to tine.
  for (const s of [-1, 1]) for (const [x0, y0, x1, y1] of [[22, 58, 40, 50], [40, 46, 54, 30]]) shapes.push(path('linen', [[s * x0, y0, -2], [s * (x0 + x1) * 0.5, Math.min(y0, y1) - 7, 1], [s * x1, y1, 2]], 0.7, 0.7, { hard: true, flat: 0.8 }));
  const crown = carveForm({
    K: 0.78, box: [-62, 62, 3, 108, -20, 42], shapes, blend: 0.8, shell: 9, core: BONE[1],
    paint(q) {
      if (q.tag === 'linen') {
        // It hangs down off its cord in rags.
        const drop = 8 * grain(q.x * 0.35, 1, 3, 12) + 2;
        return q.d < 0 || (Math.abs(q.nz) < 0.75 && q.ny < 0 && q.d < drop) ? toneAt(LINEN, 0.6 + Math.sin(q.x * 0.9) * 0.2 - q.d * 0.04) : 0;
      }
      return q.d > 0 ? 0 : common(q, 31);
    },
  });
  // The bowls of fire at its foot.
  const bowls = carveForm({
    K: 1, box: [-52, 52, -1, 15, 28, 46], blend: 0.8, core: STONE[1],
    shapes: THRONE_BOWLS.flatMap(([x, , z]) => [path('stone', [[x / u, 0, z / u], [x / u, 7, z / u]], 3.4, 2.4), hoop('cap', [x / u, 10, z / u], 4.6, 1.5, 'y', { h: 1.5 }), ell('stone', [x / u, 9, z / u], [4.6, 2, 4.6]), ell('fire', [x / u, 11, z / u], [3.6, 1.2, 3.6], { hard: true })]),
    paint: (q) => common(q, 5) || sarsen(q, 33),
  });
  return [...cairn, ...cast(crown, u), ...cast(bowls, u)];
}
