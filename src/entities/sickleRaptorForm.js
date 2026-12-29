import { hash3 } from '../engine/voxel.js';
import { both, carveForm, clamp01, ell, finish, horn, joinSteps, loft, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { greedyGeometry } from './greedyMesh.js';
import { scaled } from './scales.js';
import { GLOW } from './piratePaint.js';

/**
 * The Sickleclaw Raptor, carved in pieces: a hunting bird that never learned to fly, as tall as a hunter at the hip. Russet
 * plumage laid in rows and barred in black, a cream throat, hackles about its shoulders and long feathers down its thighs;
 * a narrow bare face in a dark mask, bare scaled shanks, and on the inside toe of each foot a sickle as long as a hunter's
 * hand. The feathers of its wings, tail and crest are single quills (`flightQuill`, `crestQuill`), hung and opened by
 * src/entities/sickleRaptor.js, which also says how it goes.
 *
 * One unit is SICKLE_U metres; +z forward, x > 0 its left. Every piece is carved about the joint it hangs from.
 */
const { sin, cos, abs, floor, sqrt, atan2, hypot, max, min } = Math;
const K = 2.2;
export const SICKLE_U = 0.042;
/** How much bigger than its model it is drawn. */
export const SICKLERAPTOR_SCALE = 1.3;
const RUST = [0x240a05, 0x431407, 0x66200a, 0x8a300d, 0xa84314, 0xc25d20];
const OCHRE = [0x55290c, 0x7c4212, 0xa3601c, 0xc4822c, 0xdda54a];
const BAR = [0x070505, 0x100b0a, 0x1d1411, 0x31211a];
const CREAM = [0x7d6444, 0xa88d62, 0xccb385, 0xe5d2a6, 0xf5ead0];
const TEAL = [0x04262b, 0x083f45, 0x0b5f64, 0x118583, 0x22ab9d, 0x6fe0cb];
const MASK = [0x0c0a0c, 0x1a1518, 0x2c2427, 0x443739, 0x64514d];
const SHANK = [0x17120d, 0x2b2218, 0x443626, 0x625037, 0x83704e, 0xa59269];
const LIP = [0x5e3a1c, 0x8a5a2a, 0xb5813f, 0xd6a75c];
const MOUTH = [0x2a0a10, 0x521520, 0x86303c, 0xb85560, 0xd97f84];
const TOOTH = [0xa08a5c, 0xd3bf92, 0xf0e4c2, 0xfffaea];
const CLAW = [0x080707, 0x141211, 0x26221f, 0x463f38, 0x7d7264];

const SICKLE = [0x15110e, 0x2f271f, 0x5a4a38, 0x927d5c, 0xc6b086, 0xe9d9b4];

/** Where the pieces hang, in units: over the ground for the hips, and from what each hangs on for the rest. */
export const SICKLE_FORM = {
  hips: [0, 24.6, 0], chest: [0, 1, 6.2], neck: [0, 2.6, 7.2], nape: [0, 5.4, 2.4], head: [0, 4, 2.7], big: 1.3, jaw: [0, -1.05, 0.5],
  arm: [4, -0.6, 4.6], fore: 5, hand: 5.4, thigh: [3.8, 0.2, 0.4], shank: 10, hock: 11.4, toes: [0, -7.6, 5], pad: 1.3, sickle: [-1.7, 0.7, 0.6],
  tail: [0, 0.9, -6], tails: [8, 8, 8, 7],
};
const F = SICKLE_FORM;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const HIPS = F.hips;
const CHEST = add(HIPS, F.chest);
const NECK = add(CHEST, F.neck);
const NAPE = add(NECK, F.nape);
const TAIL = [add(HIPS, F.tail)];
for (let i = 0; i < 3; i++) TAIL.push(add(TAIL[i], [0, 0, -F.tails[i]]));

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.5, top: 0.26, fold: 0.28, mottle: 0.12, size: 2.8, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/* ------------------------------------------------------------ plumage ------------------------------------------------------------ */

const L = { at: 0, side: 0, id: 0 };
/** The feather a point is on, laid like shingles with round tips: `at` 0 at its root to 1 at its tip, `side` -1 to 1 across it, `id` its own number. */
function lay(run, round, size, wide, seed) {
  const r0 = floor(run / size);
  for (const r of [r0 - 1, r0]) {
    const c = round / wide + (r & 1) * 0.5;
    const col = floor(c);
    const s = (c - col) * 2 - 1;
    const f = run / size - r;
    const tip = 1.02 + 0.52 * (1 - s * s);
    if (r < r0 && f > tip) continue;
    L.at = min(1, f / tip);
    L.side = s;
    L.id = hash3(r, col, seed, 61);
    return L;
  }
  return L;
}
/** A skin of feathers: the colour of a point on it, or 0 outside. `run` is how far along the way they lie, `round` across. */
function feathered(q, run, round, ramp, { size = 2.5, wide = 1.7, lip = 0.42, more = 0, seed = 1, edge = 0.12 } = {}) {
  const f = lay(run, round, size, wide, seed);
  if (q.d > lip * f.at * (1 - 0.5 * f.side * f.side)) return 0;
  // A pale shaft, a lighter hem, and a shadow where it goes in under the one before.
  const tone = (f.id - 0.5) * 0.16 + (f.at > 0.84 ? edge : f.at < 0.36 ? -0.16 : 0) + (abs(f.side) < 0.16 && f.at < 0.8 ? 0.07 : 0);
  return toneAt(ramp, clamp01(lit(q, more) + tone));
}
/** Which of its colours the plumage is at a point of the whole beast: `v` 0 along its spine to 1 under its belly. */
function dapple(x, y, z, v) {
  const side = x >= 0 ? 0 : 5;
  const wob = (vnoise(z * 0.24, v * 3, side, 71) - 0.5) * 2;
  // Black bars down from the spine, narrowing to points on the flank, each with an ochre edge behind it.
  const s = z * 0.98 + v * 4.4 + wob;
  const c = floor(s / 5);
  const end = 0.56 + hash3(c, side, 1, 72) * 0.3;
  if (v < end) {
    const w = 1.05 * sqrt(1 - v / end);
    const off = s - (c + 0.5) * 5;
    if (abs(off) < w) return BAR;
    if (off < 0 && off > -w - 0.9 * (1 - v / end)) return OCHRE;
  }
  if (v < 0.13) return BAR;
  return v > 0.66 + (vnoise(z * 0.5, side, 2, 73) - 0.5) * 0.16 ? OCHRE : RUST;
}

/** Its trunk and tail. `mid` is how high the middle of it is, `r` how thick. */
const trunk = (at, mid, r, o = {}) => (q) => {
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const m = typeof mid === 'function' ? mid(z) : mid;
  const round = atan2(abs(x), y - m);
  const v = clamp01(round / 2.6);
  const run = 60 - z;
  if (q.tag === 'hackle') return hackle(q);
  if (round > (o.pale ?? 2.0) + (vnoise(z * 0.4, x > 0 ? 1 : 4, 0, 76) - 0.5) * 0.4) return feathered(q, run, x + 30, CREAM, { size: 2.2, wide: 1.8, seed: 3, more: -0.02 });
  return feathered(q, run, round * r + (x < 0 ? 60 : 0), dapple(x, y, z, v), { seed: 5, ...o });
};
/** A long loose feather, standing off the rest: dark at its shaft and pale at its point. */
const hackle = (q, ramp = OCHRE) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  return t > 0.86 ? toneAt(CREAM, lit(q, 0.1)) : toneAt(t < 0.45 ? RUST : ramp, clamp01(lit(q, (q.shape.k || 0) - 0.12 + t * 0.2)));
};
const plume = (tag, a, d, len, r, bend, k = 0) => {
  const l = hypot(...d);
  const at = (t) => a.map((v, i) => v + (d[i] / l) * len * t + bend[i] * t * t);
  return { ...path(tag, [at(0), at(0.4), at(0.75), at(1)], r, 0.26, { hard: true, pow: 1.8 }), k };
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const hips = {
  K, box: [-7, 7, -7.4, 6.6, -10, 8.4], shell: 0.6, blend: 1.8, core: RUST[1],
  shapes: [
    loft('hide', 'z', [[-9, 0, 1.1, 2.5, 2.4, 2.6], [-6, 0, 0.8, 3.7, 3.3, 3.9], [-2, 0, 0.3, 4.7, 4.2, 4.9], [2, 0, 0.2, 4.7, 4.3, 5], [6, 0, 0.4, 4.4, 4.2, 5], [7.6, 0, 0.6, 4, 3.8, 4.6]]),
    ...both((s) => [ell('hide', [s * 3, 1.2, 0.2], [2.2, 3, 4.4])]),
  ],
  paint: trunk(HIPS, F.hips[1], 4.4),
};
const chest = {
  K, box: [-7.4, 7.4, -8.4, 7.4, -7, 11.4], shell: 0.6, blend: 1.8, core: RUST[1],
  shapes: [
    loft('hide', 'z', [[-6, 0, -0.3, 4.1, 4, 4.4], [-2.4, 0, -0.2, 4.5, 4.4, 4.9], [1.6, 0, 0.1, 4.6, 4.4, 5.5], [5, 0, 0.9, 4.3, 4.1, 5.3], [8, 0, 2.1, 3.5, 3.3, 4.2], [10, 0, 3.1, 2.7, 2.6, 3]]),
    ...both((s) => [ell('hide', [s * 3.7, -1, 4.4], [1.9, 3.2, 3], { rot: [0.3, 0, 0] })]),
    ell('hide', [0, -3.1, 5.4], [2, 2.4, 3.4]),
    // Hackles about its shoulders, lying back.
    ...both((s) => Array.from({ length: 6 }, (_, i) => {
      const a = 0.26 + i * 0.3;
      return plume('hackle', [s * sin(a) * 3.4, 1.7 + cos(a) * 2.6, 6.4 - i * 0.1], [s * sin(a) * 0.3, 0.2 * cos(a) + 0.02, -1], 6.2 + hash3(i, s, 4, 74) * 3, 0.9, [0, -1.3 * cos(a) - 0.2, 0], (hash3(i, s, 5, 74) - 0.5) * 0.24);
    })),
  ],
  paint: trunk(CHEST, (z) => F.hips[1] + 0.6 + ramp01(10, 17, z) * 3.4, 4.8, { pale: 1.8 }),
};

/** Its neck in two lengths, bent like the neck of a jar: barred behind, cream before. */
const neckPiece = (at, pts, r0, r1, box, sp) => ({
  K, box, shell: 0.6, blend: 1.4, core: RUST[1],
  shapes: [path('hide', pts, r0, r1, { flat: 0.88 }), ...sp],
  paint(q) {
    if (q.tag === 'hackle') return hackle(q);
    const t = q.shape.along(q.x, q.y, q.z);
    const run = 40 - (q.y + at[1]) - (q.z + at[2]) * 0.5;
    const back = pts[0].map((v, i) => v + (pts[pts.length - 1][i] - v) * t);
    // Behind it is its back and before it its throat.
    const round = atan2(abs(q.x), -(q.z - back[2]) * 0.85 + (q.y - back[1]) * 0.5);
    if (round > 1.76 + (vnoise(q.y * 0.5, q.x > 0 ? 1 : 4, 0, 76) - 0.5) * 0.4) return feathered(q, run, q.x + 30, CREAM, { size: 1.9, wide: 1.5, lip: 0.34, seed: 3 });
    return feathered(q, run, round * 2.6 + (q.x < 0 ? 60 : 0), dapple(q.x + at[0], q.y + at[1], (q.z + at[2]) * 0.6 + (q.y + at[1]) * 0.8, clamp01(round / 2.4)), { size: 2, wide: 1.5, lip: 0.36, seed: 5 });
  },
});
/** A ruff at the root of the neck, longest behind. */
const ruff = (n, y, z, r, len, seed) => both((s) => Array.from({ length: n }, (_, i) => {
  const a = 0.2 + (i / (n - 1)) * 1.7;
  return plume('hackle', [s * sin(a) * r, y - i * 0.1, z - cos(a) * r], [s * sin(a) * 0.5, -0.66, -cos(a) * 0.62 - 0.3], len * (1 - 0.1 * i) * (0.86 + 0.3 * hash3(i, s, seed, 75)), 0.82, [0, -0.6, 0], (hash3(i, s, seed + 1, 75) - 0.5) * 0.24);
}));
const neck = neckPiece(NECK, [[0, -2, -2.8], [0, 0.4, 0], [0, 3, 1.7], [0, 5.5, 2.6]], 3.8, 2.6, [-6, 6, -6.4, 9, -8, 6.4], ruff(5, 2.8, 1.2, 2.5, 5, 6));
const nape = neckPiece(NAPE, [[0, -1, -0.6], [0, 1.8, 0.8], [0, 3.8, 2.2], [0, 4.1, 3.6]], 2.65, 2.15, [-4.6, 4.6, -5, 7.4, -5, 6.6], ruff(4, 2.6, 0.9, 2, 3.6, 8));

const EYE = [1.75, 0.95, 2.6];
const teeth = (n, x, y, z0, z1, len, dir) => both((s) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1);
  const z = z0 + (z1 - z0) * t;
  return horn('tooth', [s * x(z), y(z), z], [s * 0.12, dir, 0.1 - 0.3 * t], len * (0.72 + 0.5 * hash3(i, s, dir > 0 ? 1 : 2, 77)), 0.2, [0, 0, -0.2]);
}));
/** Its skull: long and narrow, turned up a little at the nose, feathered to the eyes and bare before them. */
const head = {
  K: 3.3, box: [-3.6, 3.6, -3.4, 4.6, -4.6, 12.4], shell: 0.3, blend: 0.8, core: MASK[1],
  shapes: [
    loft('hide', 'z', [[-3, 0, 0.3, 1.5, 1.7, 1.7], [-0.8, 0, 0.4, 2.1, 2.1, 1.9], [1.4, 0, 0.4, 2.15, 2.05, 1.6], [3.6, 0, 0.2, 1.6, 1.75, 1.4], [6.6, 0, 0.05, 1.15, 1.2, 1.22], [9.4, 0, 0.1, 1.02, 1.1, 1.1], [11, 0, 0.1, 0.72, 0.85, 0.85]]),
    ...both((s) => [
      // A hard brow, hooded like a hawk's.
      path('brow', [[s * 0.95, 1.5, 5], [s * 1.75, 1.95, 3.1], [s * 1.9, 1.95, 1]], 0.3, 0.44, { hard: true }),
      ell('hide', [s * 1.75, -0.7, 0.2], [0.8, 1.2, 1.8]),
    ]),
    ...teeth(7, (z) => 1.12 - (z - 3) * 0.06, () => -0.66, 2.4, 9.8, 0.86, -1),
  ],
  paint(q) {
    const x = abs(q.x);
    const { y, z } = q;
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.12 + q.shape.along(q.x, y, z) * 0.6 + q.nx * 0.1));
    if (y < -0.75 && q.ny < -0.45) return flat(q, MOUTH, z < 2 ? -0.3 : -0.06);
    // A yellow eye round a tall pupil, in the dark of its mask.
    const [ez, ey] = [z - EYE[2], y - EYE[1]];
    const e = hypot(ez / 1.16, ey / 0.96);
    if (x > 0.9 && e < 1 && q.tag !== 'brow') {
      if (q.d > 0) return 0;
      if (hypot(ez / 0.36, ey / 0.66) < 1) return 0x080503;
      return hypot(ez - 0.5, ey - 0.36) < 0.28 ? 0xfff4b0 : (e > 0.74 ? 0xb87408 : 0xf6c41c) | GLOW;
    }
    if (q.tag === 'brow') return flat(q, z < 1.6 ? BAR : MASK, 0.3);
    if (x > 0.9 && e < 1.5) return q.d > 0 ? 0 : 0x0a0809;
    if (x > 0.4 && hypot((z - 10) / 0.5, (y - 0.6) / 0.28) < 1) return q.d > -0.1 ? 0 : 0x060405;
    if (y < -0.56) return flat(q, LIP, y < -0.8 ? -0.3 : 0);
    const round = atan2(x, y - 0.1);
    // Feathers to just past the eye, in a point down the middle of its brow.
    const bare = 1.4 + (1.1 - min(1.1, round)) * 1.8 - (y < 0 ? 1.2 : 0);
    if (z < bare) {
      if (round > 1.86) return feathered(q, 30 - z, round * 2.2 + 30, CREAM, { size: 1.3, wide: 1.1, lip: 0.24, seed: 7 });
      return feathered(q, 30 - z, round * 2.2 + (q.x < 0 ? 60 : 0), round < 0.5 ? BAR : z < -1 ? RUST : OCHRE, { size: 1.3, wide: 1.1, lip: 0.24, seed: 7 });
    }
    return scaled(q, z + 20, round * 1.8, { ramp: z > 8.6 && y > 0.3 ? SHANK : MASK, size: 0.95, wide: 0.85, lip: 0.06, seed: 6, more: 0.08 + (z > 5 ? 0.06 : 0) });
  },
};
const jaw = {
  K: 3.3, box: [-2.4, 2.4, -2.4, 1.8, -2.2, 11], shell: 0.2, blend: 0.6, core: CREAM[1],
  shapes: [
    loft('hide', 'z', [[-1.4, 0, -0.2, 1.5, 0.8, 1.1], [1, 0, -0.3, 1.55, 0.7, 1.1], [4, 0, -0.25, 1.15, 0.6, 0.85], [7.4, 0, -0.1, 0.92, 0.55, 0.7], [9.8, 0, 0.1, 0.66, 0.45, 0.55]]),
    path('tongue', [[0, 0.2, 0.4], [0, 0.4, 4], [0, 0.4, 7]], 0.5, 0.3, { flat: 1.25 }),
    ...teeth(6, (z) => 0.94 - z * 0.05, () => 0.1, 2.9, 8.6, 0.62, 1),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.12 + q.shape.along(q.x, q.y, q.z) * 0.6));
    if (q.tag === 'tongue') return flat(q, MOUTH, 0.16);
    if (q.ny > 0.5 && q.y > -0.2) return flat(q, MOUTH, -0.2);
    if (q.y > -0.3) return flat(q, LIP, -0.1);
    if (q.z < 3.4) return feathered(q, 30 - q.z, q.x + 30, CREAM, { size: 1.3, wide: 1.1, lip: 0.2, seed: 7 });
    return scaled(q, q.z + 20, q.x * 1.2 + 9, { ramp: MASK, size: 0.95, wide: 0.95, lip: 0.05, seed: 6, more: 0.1 });
  },
};

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

/** Each hangs straight down from its joint. The left ones; the right are mirrored. `bare` is how far down the feathers end and scales begin. */
const limb = (shapes, box, at, { K: k = K, bare = -99, floor: ground = -99, r = 2, size = 2, wide = 1.5, ramp = null } = {}) => ({
  K: k, box, shell: 0.5, blend: 0.9, core: SHANK[1], shapes,
  paint(q) {
    if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(CLAW, clamp01(0.14 + q.shape.along(q.x, q.y, q.z) * 0.46 + q.ny * 0.26 + q.nx * 0.1));
    if (q.tag === 'sickle') return q.d > 0 ? 0 : toneAt(SICKLE, clamp01(0.1 + q.shape.along(q.x, q.y, q.z) * 0.62 + q.ny * 0.3));
    if (q.tag === 'hackle') return hackle(q, RUST);
    if (q.y < ground) return 0;
    const a = abs(atan2(q.x, q.z));
    if (q.y < bare + sin(a * 7) * 0.3) {
      // Broad plates down the front of a bird's shank, and small round scales behind.
      if (a < 0.9 && q.ny < 0.6) return scaled(q, 40 - q.y + (q.z > 1 ? q.z : 0), 5, { ramp: SHANK, size: 1.15, wide: 12, lip: 0.14, seed: 3, more: 0.1 });
      return scaled(q, 40 - q.y, a * r + (q.x < 0 ? 20 : 0), { ramp: SHANK, size: 1, wide: 0.95, lip: 0.08, seed: 5, more: -0.08 });
    }
    const y = at[1] + q.y;
    const inside = q.nx < -0.5;
    const own = ramp || (inside ? CREAM : dapple(9 + at[0], y, q.z * 1.1 + at[2] + (at[1] - y) * 0.9, clamp01((HIPS[1] + 5 - y) / 18)));
    return feathered(q, 40 - y - q.z * 0.35, a * r + (q.x < 0 ? 20 : 0), own, { size, wide, seed: 5, lip: 0.36, more: inside ? -0.12 : 0 });
  },
});
const ARM = add(CHEST, F.arm);
const upper = limb([path('hide', [[0, 0.6, 0], [0.1, -2, -0.2], [0, -F.fore, 0]], 1.75, 1.25)], [-3, 3, -6.8, 3, -3, 3], ARM, { size: 1.8, wide: 1.3 });
// The forearm is thick with coverts, over the roots of the long quills.
const fore = limb([
  path('hide', [[0, 0.2, 0], [0, -2.6, -0.2], [0, -F.hand, 0]], 1.25, 0.95),
  ...Array.from({ length: 6 }, (_, i) => plume('hackle', [0.35, 0.2 - i * 0.95, -0.4], [0.16, -0.12 - i * 0.05, -1], 3.6 - i * 0.12, 0.62, [0, -0.3, 0], (i % 2) * 0.12 - 0.06)),
], [-2.4, 2.4, -7, 2, -5, 2.2], add(ARM, [0, -F.fore, 0]), { size: 1.6, wide: 1.2 });
const hand = limb([
  ell('hide', [0, -0.5, 0.1], [0.9, 1.3, 0.95]),
  ...[[-0.7, 0.7], [0, 1.05], [0.75, 0.55]].flatMap(([x, z], i) => [
    path('hide', [[x * 0.6, -0.9, z * 0.4], [x, -2.2, z * 0.9], [x * 1.1, -3.2, z]], 0.5, 0.4),
    horn('claw', [x * 1.1, -3.1, z], [x * 0.1, -0.9, 0.1], [2.4, 2.9, 2.2][i], 0.44, [0, 0, -1]),
  ]),
], [-2.2, 2.2, -7.2, 1.6, -2.4, 2.6], add(ARM, [0, -F.fore - F.hand, 0]), { K: 2.8, bare: -1.1, size: 1.3, wide: 1 });
const THIGH = add(HIPS, F.thigh);
/** Long feathers hang behind the thigh like breeches. */
const breeches = both((s) => Array.from({ length: 4 }, (_, i) => plume('hackle', [s * (1.6 - i * 0.2) + 0.1, -2.6 - i * 1.5, -2.1 + i * 0.2], [s * 0.12, -1, -0.44], 5 - i * 0.4, 0.92, [0, -0.2, -0.5], (hash3(i, s, 6, 78) - 0.5) * 0.24)));
const thigh = limb([
  loft('hide', 'y', [[-10.4, 0, 0, 1.4, 1.45, 1.5], [-7, 0, 0.1, 1.95, 2.1, 2.4], [-3, 0, 0, 2.6, 3.2, 3.4], [0, -0.1, 0, 2.6, 3.8, 3.9], [2.6, -0.4, 0, 1.7, 2.8, 3]]),
  ...breeches,
], [-4.2, 4.2, -14, 4.4, -6.6, 5], THIGH, { r: 3 });
const shank = limb([
  loft('hide', 'y', [[-11.8, 0, 0, 1.05, 1.08, 1.08], [-7.6, 0, -0.1, 1.08, 1.1, 1.2], [-3, 0, -0.3, 1.7, 1.75, 2.3], [-0.6, 0, 0, 1.85, 1.85, 1.85], [1.2, 0, 0, 1.3, 1.3, 1.3]]),
  ...both((s) => [plume('hackle', [s * 0.8, -1.8, -1.6], [s * 0.1, -1, -0.34], 4.6, 0.8, [0, 0, -0.3]), plume('hackle', [s * 1.1, -2.6, 0.2], [s * 0.2, -1, 0], 3.6, 0.8, [0, 0, 0], 0.08)]),
], [-3, 3, -13, 2.6, -4.4, 3], add(THIGH, [0, -F.shank, 0]), { bare: -5.4 });
const meta = limb([
  path('hide', [[0, 0.2, -0.2], [0, -3.8, 2.4], [0, -7.6, 5]], 1.2, 1.2, { flat: 1.05 }), ell('hide', [0, 0, -0.4], [1, 1.3, 1.1]),
], [-2.2, 2.2, -9.4, 2.2, -2.6, 7.2], add(THIGH, [0, -F.shank - F.hock, -2]), { bare: 9 });
/** Two long toes to run on; the third, inside them, carries the sickle and is a piece of its own. */
const toes = limb([
  ell('hide', [0.1, 0.1, 0], [1.5, 1.3, 1.5]),
  ...[[1, 0.3, 5.2], [-0.4, -0.06, 5.9]].flatMap(([x, out, len]) => [
    path('hide', [[x * 0.7, 0, 0.6], [x + out, -0.1, len * 0.5], [x + out * 2, -0.62, len]], 0.86, 0.66, { flat: 1.05 }),
    ell('hide', [x + out, 0.12, len * 0.5], [0.96, 0.86, 0.95]),
    horn('claw', [x + out * 2, -0.35, len + 0.2], [out * 0.2, -0.16, 1], 2.6, 0.58, [0, -0.5, 0]),
  ]),
  path('hide', [[0.2, 0, -0.6], [0.4, -0.4, -2.2]], 0.52, 0.36), horn('claw', [0.4, -0.4, -2.2], [0, -0.4, -1], 1.4, 0.32),
], [-3, 3.6, -F.pad, 2, -4.4, 9.6], [THIGH[0], F.pad, 2], { K: 2.8, bare: 9, floor: -F.pad });
const sickle = limb([
  path('hide', [[0, 0, 0], [-0.1, 1, 1], [-0.1, 1.5, 2.1]], 0.78, 0.7),
  horn('sickle', [-0.1, 1.7, 2.2], [0, 0.95, 1], 7, 0.94, [0, -3.4, 0.9]),
], [-1.4, 1.4, -2.4, 6.4, -1.4, 9.6], [THIGH[0], F.pad, 2], { K: 2.8, bare: 9 });

/** Its tail, a length at a time, stiff as a rod toward the end. */
const RAD = [2.9, 2.2, 1.65, 1.2, 0.5];
const tail = (i) => ({
  K, box: [-3.8, 3.8, -3.8, 3.8, -F.tails[i] - 1.4, 1.8], shell: 0.5, blend: 0.8, core: RUST[1],
  shapes: [path('hide', [[0, 0, 0.8], [0, 0, -F.tails[i]]], RAD[i] + 0.1, RAD[i + 1], { flat: 0.92 })],
  paint: trunk(TAIL[i], TAIL[i][1], RAD[i], { size: 2.4 - i * 0.2, wide: 1.6 - i * 0.12, lip: 0.36 }),
});

/* ------------------------------------------------------------ single quills ------------------------------------------------------------ */

/**
 * One long feather, rooted at the origin and lying along -z, its blade up and down: `len` long and `wide` to each side at its
 * broadest, drooping by `sag` at its tip. `paint(t, s, i)` gives its colour `t` along it, `s` -1 to 1 across it; `i` is how far out it is.
 */
function quill({ len, wide, sag = 0, K: k = 2.6, paint }) {
  const breadth = (t) => wide * min(1, 0.3 + t * 3.4) * sqrt(max(0, 1 - max(0, (t - 0.62) / 0.38) ** 2.2));
  const m = carveForm({
    K: k, box: [-0.6, 0.6, -wide - Math.abs(sag) - 0.4, wide + 0.4, -len - 0.2, 0.6], shell: 0, skin: 9, core: RUST[1],
    shapes: [{
      tag: 'vane', hard: true,
      d(x, y, z) {
        const t = clamp01(-z / len);
        const over = max(z, -z - len);
        const s = y + sag * t * t;
        const shaft = hypot(x, s) - 0.42 * (1 - t * 0.6);
        const vane = max(abs(x) - 0.2, abs(s) - (t < 0.1 ? 0 : breadth(t)));
        return max(min(vane, shaft), over);
      },
    }],
    paint(q) {
      if (q.d > 0) return 0;
      const t = clamp01(-q.z / len);
      const s = (q.y + sag * t * t) / max(0.3, breadth(t));
      return paint(t, s, hash3(floor(q.z * k), s > 0 ? 1 : 2, 3, 79));
    },
  });
  const g = greedyGeometry(m.M, SICKLE_U / m.res, m.ox, m.oy, m.oz, 1, true);
  return g.solid;
}
/** Wing and tail: russet at the root, barred black, a teal sheen before a cream tip. */
const flightPaint = (t, s, i) => {
  if (abs(s) < 0.2 && t < 0.9) return toneAt(CREAM, 0.3 - t * 0.2);
  // The barbs run out from the shaft slantwise.
  const along = t * 11 - abs(s) * 0.55;
  const dark = s > 0 ? -0.12 : 0.04;
  if (t > 0.93) return toneAt(CREAM, 0.72 + i * 0.2);
  if (t > 0.76) return toneAt(along % 1 < 0.2 ? BAR : TEAL, 0.44 + dark + i * 0.16);
  return along % 2 < 0.86 ? toneAt(BAR, 0.4 + i * 0.4) : toneAt(t < 0.34 ? RUST : i > 0.8 ? OCHRE : RUST, 0.62 + dark + i * 0.14);
};
/** The crest: teal, dark down the middle, with an eye of cream and black near its end. */
const crestPaint = (t, s, i) => {
  const eye = hypot((t - 0.8) * 5.2, s * 0.9);
  if (eye < 0.42) return toneAt(BAR, 0.4);
  if (eye < 0.72) return toneAt(CREAM, 0.7);
  if (abs(s) < 0.22) return toneAt(TEAL, 0.2);
  return toneAt(TEAL, clamp01(0.42 + t * 0.34 + (s > 0 ? 0.1 : 0) + (i - 0.5) * 0.24));
};

/** Every piece of it, to be carved (`carveForm`) by its joint: the left ones of each pair. One that is dressed adds to these (src/entities/battleRaptorForm.js). */
export const SICKLE_PIECES = { hips, chest, neck, nape, head, jaw, armL: upper, foreL: fore, handL: hand, thighL: thigh, shankL: shank, metaL: meta, toesL: toes, sickleL: sickle, tailA: tail(0), tailB: tail(1), tailC: tail(2), tailD: tail(3) };
/** Carves them a piece at a time; `dress(id, piece)` may add to each, and `more` are pieces besides ([joint, carve, options]). */
export const sickleSteps = (dress = (id, piece) => piece, more = []) => joinSteps([], SICKLE_U, [
  ...Object.entries(SICKLE_PIECES).map(([id, piece]) => [id, () => carveForm(dress(id, piece)), id.endsWith('L') ? { twin: `${id.slice(0, -1)}R` } : undefined]), ...more,
]);

let quills = null;
/** The feather its wings and its tail are made of, and the plume of its crest. */
export const sickleQuills = () => (quills ??= {
  flight: quill({ len: 11, wide: 1.45, sag: 0.9, paint: flightPaint }),
  crest: quill({ len: 7, wide: 0.95, sag: -0.8, K: 2.8, paint: crestPaint }),
});

let form = null;
export function sickleRaptorForm() {
  if (form) return form;
  form = Object.assign(finish(sickleSteps()), sickleQuills());
  return form;
}
