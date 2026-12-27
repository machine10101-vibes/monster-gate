import { carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { ASH, BOLT, CLOUD, COPPER, DAPPLE, GOLD, INK, MOUTH, WHITE, ash, claw, down, flat, frac, lit, plumes, scales, tuftPaint } from './stormPaint.js';

/**
 * Skyrend, the Tempest Gryphon, carved in pieces: an eagle before and a lion behind, ten metres at the crest. A breast like
 * a ship's bow in white hackles; a slate mantle; a mane of storm cloud, with the storm in it; a hooked gold beak under a scowl,
 * and over it a fan of copper quills, green at the root, that stands up before the lightning comes. Gold feet with talons as
 * long as a hunter's arm; a silver lion's haunches, barred; and a tail that ends in a thunderhead.
 *
 * Its wings are an eagle's: an arm, a forearm and a hand, and the feathers that hang from each on joints of their own, so that
 * they shut one under another like a fan, and open in the same way. Each lot of feathers is carved lying straight back (-z)
 * from what it hangs on; the pose turns it out to where it belongs. The shafts of the longest carry the lightning.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. It is carved where it stands over the ground; but for its legs, which
 * hang straight down from the joint each piece turns on, and its wings, which are carved flat: x out along the bone, y up.
 */
const { PI, abs, atan2, cos, hypot, max, sin, sqrt } = Math;
const K = 1.4;
/** For its body and its mane, which are so much bigger than the rest. */
const BIG = 1.2;

/** Where the joints are, over the ground; the legs and the wings from what they hang on: how long each bone is, and where the next one hangs. */
export const SKYREND = {
  body: [0, 45, 10], rump: [0, 44, -9], neck: [0, 53, 21], ruff: [0, 53, 19], mane: [0, 68, 27], head: [0, 72, 31], jaw: [0, 70.6, 39.5], eye: [5.3, 75.8, 40.6], crest: [0.8, 81, 31],
  wing: [11.4, 57, 13], arm: 20, forearm: 25, hand: 8,
  /** Where the feathers hang: on which bone (0 the arm, 1 the forearm, 2 the hand), and how far out along it. */
  lots: { tert: [0, [2.6, 1.7, -1]], secA: [1, [3.6, 0.6, -1]], secB: [1, [16, -0.4, -1]], priA: [2, [-0.6, -1.2, -1]], priB: [2, [4, -2, -0.4]], priC: [2, [8, -2.8, 0.6]] },
  tail: [[0, 47, -33], [0, 41, -47], [0, 32.5, -58.5]],
  fore: { hip: [12.6, 39, 17.5], upper: 18.2, lower: 19.2, sole: 3.2, talons: [0, -0.6, 2.8], rest: [15.4, 18.5] },
  hind: { hip: [11.4, 38.6, -22], upper: 17, lower: 16.4, toes: [0, -12, 4.6], pad: 3, rest: [14.6, -28.5] },
};
const S = SKYREND;
/** How the light falls on it: in broad patches, as on a thing so big. */
const BROAD = { size: 7, mottle: 0.1, top: 0.2 };
/** The slate of its mantle: a chick's, with the storm come into it. */
const SLATE = [0x080c16, 0x101a2c, 0x1a2a44, 0x2a4262, 0x48688e, 0x7e9cbe];
const VERDI = [0x1c4038, 0x2e6256, 0x4a8a78, 0x7ab49c];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** White hackles, each with the shadow of the one above it. */
const hackle = (q, run, round, { size = 4.6, wide = 3.2, lip = 0.9, more = 0 } = {}) => plumes(q, run, round, { ramp: WHITE, size, wide, lip, hem: 0.2, seed: 41, more: more - 0.02, light: BROAD });
/** Where the breast is white, more than 0 on it. */
const breast = (x, y, z) => (z - 13) * 0.3 + (43 - y) * 0.2 - max(0, abs(x) - 8) * 0.44 + (vnoise(x * 0.2, y * 0.2, 1, 42) - 0.5) * 3;
/** A copper quill standing in its back, green at the root, with a spark on it. */
const rod = (p, d, len, r = 1) => {
  const l = hypot(...d) || 1;
  const at = (t) => p.map((v, i) => v + (d[i] / l) * len * t);
  return [path('rod', [at(-0.1), at(0.5), at(1)], r, r * 0.42, { hard: true }), ell('spark', at(1), r * 0.72, { hard: true })];
};
const rodPaint = (q) => {
  if (q.d > 0) return 0;
  if (q.tag === 'spark') return BOLT[q.ny > 0.2 ? 3 : 2];
  const t = q.shape.along(q.x, q.y, q.z);
  return toneAt(t < 0.34 ? VERDI : COPPER, clamp01(0.26 + q.ny * 0.24 + abs(q.nx) * 0.12 + (frac(t * 5) < 0.18 ? -0.26 : 0.06)));
};
function trunk(q) {
  const { x, y, z, tag } = q;
  if (tag === 'rod' || tag === 'spark') return rodPaint(q);
  if (tag === 'hackle') return tuftPaint(q, WHITE, 0.12);
  if (tag === 'lock') return tuftPaint(q, ASH, 0);
  const round = atan2(abs(x), y - 43);
  const run = 200 - z + (y < 43 ? (43 - y) * 0.5 : 0);
  if (breast(x, y, z) > 0) return hackle(q, 100 - y - z * 0.12, x + 60);
  // The lion begins behind its ribs, the last of the feathers lying in points over the fur.
  if (z < -13 + (round - 1.6) * 4 + (abs(frac(round * 3.1) - 0.5) - 0.25) * 14) return ash(q, run, round * 12, { size: 4.6, wide: 3, lip: 0.6, spots: 3.4, light: BROAD });
  if (round < 1.9) return round < 0.1 ? flat(q, SLATE, -0.24) : plumes(q, run, round * 13, { ramp: SLATE, size: 5.6, wide: 4.2, lip: 0.9, more: -0.2, hem: 0.2, light: BROAD });
  return hackle(q, run, round * 13, { size: 5.4, wide: 4, more: -0.3 });
}
const body = () => carveEven({
  K: BIG, pivot: S.body, box: [-23, 23, 20, 71, -16, 39], shell: 1.4, blend: 6, core: 0x66789a, skin: 1.7,
  shapes: [
    loft('hide', 'z', [[-15, 0, 44, 11.8, 10.8, 12.4], [-7, 0, 43.8, 13.6, 11.8, 13.4], [3, 0, 43.8, 15.4, 12.8, 15], [12, 0, 44.4, 16.4, 13, 16.4], [20, 0, 46, 15.4, 12, 16], [27, 0, 48.4, 12, 10, 13], [32, 0, 50.8, 7.4, 7.4, 8.4]]),
    pair(ell('hide', [11, 42, 17], [8.4, 12.6, 10])), pair(ell('hide', [6.4, 39.6, 23.6], [8, 11, 8.6])), pair(ell('hide', [8.6, 54, 11], [6, 5.6, 10])),
    // The hackles of its breast stand off it in rows, and turn in under it.
    ...[[1.6, 46, 34, 7.6], [5.6, 47, 33, 7.6], [9.6, 48, 30.6, 7.4], [13, 49, 27, 7], [0, 40, 33.6, 7.6], [4, 40.4, 33, 7.6], [8.2, 41, 31.4, 7.4], [12.4, 42.6, 28.4, 7], [1.8, 34, 31, 7], [6, 34.4, 30, 7], [10, 35.4, 28, 6.6], [3.4, 29.6, 27, 6]].map(([x, y, z, len]) => horn('hackle', [x, y, z], [x * 0.03, -1, 0.06], len, 2.4, [0, 0, -1.6])),
    ...[[1.7, 57.4, -1, 9], [2, 57, -8, 8]].flatMap(([x, y, z, len]) => rod([x, y, z], [0.42, 1, -0.9], len, 1.1)),
  ],
  paint: trunk,
});
const rump = () => carveEven({
  K: BIG, pivot: S.rump, box: [-19, 19, 24, 66, -38, -4], shell: 1, blend: 5.4, core: ASH[1], skin: 1.7,
  shapes: [
    loft('hide', 'z', [[-36, 0, 46.4, 4.6, 4.6, 5.4], [-32, 0, 45.8, 9, 7.8, 9], [-25, 0, 45.2, 12.4, 10.6, 11.6], [-16, 0, 44.6, 12.6, 10.8, 11.6], [-6, 0, 44, 11.8, 11, 12.6]]),
    pair(ell('hide', [9.4, 41, -22], [6.8, 12.4, 11])), pair(ell('hide', [6.6, 50.4, -27], [4.6, 5.4, 8])),
    ...[[1.9, 55.6, -16, 7.4], [1.7, 55, -24, 6.4]].flatMap(([x, y, z, len]) => rod([x, y, z], [0.42, 1, -0.9], len, 1).slice(0, 1)),
    ...[[13, 47, -13, 5], [13.4, 40, -14, 6], [11, 52, -14, 5]].map(([x, y, z, len]) => horn('lock', [x, y, z], [0.24, -0.4, -1], len, 1.8)),
  ],
  paint: trunk,
});

/* ------------------------------------------------------------ the neck, and the mane ------------------------------------------------------------ */

const neck = () => carveEven({
  K: BIG, pivot: S.neck, box: [-12, 12, 41, 80, 8, 44], shell: 1, blend: 4, core: WHITE[0], skin: 1.7,
  shapes: [
    path('hide', [[0, 49, 20], [0, 57, 24.6], [0, 65, 28.4], [0, 72, 31]], 10.4, 7),
    ...[[1.2, 63, 36.4, 8], [4.4, 63.6, 34.6, 8], [0.4, 56, 34.6, 9], [3.8, 56.6, 33.8, 9], [7, 58, 31, 8], [7, 65, 32, 7]].map(([x, y, z, len]) => horn('hackle', [x, y, z], [x * 0.04, -1, 0.3], len, 2.3, [0, -0.6, 0.6])),
  ],
  paint(q) {
    const { x, y, z } = q;
    if (q.tag === 'hackle') return tuftPaint(q, WHITE, 0.12);
    const side = atan2(abs(x), z - 20 - (y - 49) * 0.48);
    if (side < 1.7) return hackle(q, 100 - y, x + 60, { size: 4, wide: 2.8 });
    return plumes(q, 100 - y - z * 0.4, side * 9, { ramp: CLOUD, size: 4.4, wide: 3.2, lip: 0.8, light: BROAD });
  },
});

/** A lock of its mane: from `p` along `d`, `len` long, broad, and turned up at the end as a cloud's edge is. */
const billow = (p, d, len, r, up = 0) => horn('billow', p, d, len, r, [0, up, 0]);
const cloudPaint = (q) => {
  if (q.tag === 'spark') return q.d > 0 ? 0 : BOLT[q.ny > 0 ? 2 : 1];
  if (q.tag !== 'billow') return plumes(q, 100 - q.z * 0.8 - q.y * 0.4, q.x + 60, { ramp: CLOUD, size: 4, wide: 3, lip: 0.7, more: -0.1 });
  if (q.d > 0) return 0;
  // Dark in under, and silver at the edge where the light comes through.
  const t = q.shape.along(q.x, q.y, q.z);
  return toneAt(CLOUD, clamp01(0.06 + t * 0.72 + q.ny * 0.24 - q.crease * 0.2 + (vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 43) - 0.5) * 0.24));
};
/** The mane behind its head and down its neck. */
const mane = () => carveEven({
  K: BIG, pivot: S.mane, box: [-17, 17, 48, 86, -2, 38], shell: 0.6, blend: 3, core: CLOUD[0], skin: 1.7,
  shapes: [
    path('hide', [[0, 73, 26], [0, 65, 21.6], [0, 58, 17.6]], 6, 7.4),
    ...[
      [0.8, 78, 26, 0.1, 0.32, -1, 13, 3.2, 1], [4.4, 77, 27, 0.36, 0.2, -1, 12, 3, 1], [7, 73.4, 29, 0.6, 0, -1, 11, 2.8, 0.6], [7.4, 69, 30, 0.56, -0.34, -0.9, 10, 2.6, 0],
      [0.8, 73, 22, 0.06, 0.1, -1, 14.6, 3.4, 2], [4.8, 71.6, 22.6, 0.34, 0, -1, 13.6, 3.2, 1.6], [8, 68, 24.6, 0.6, -0.2, -1, 12, 3, 0.8], [8.6, 63.4, 26.6, 0.6, -0.5, -0.8, 11, 2.8, 0],
      [0.8, 66.6, 18, 0.06, -0.06, -1, 14.4, 3.4, 2], [5.4, 65, 18.6, 0.36, -0.14, -1, 13.4, 3.2, 1.4], [9, 61.4, 21, 0.62, -0.34, -1, 12, 3, 0.6],
    ].map(([x, y, z, a, b, c, len, r, up]) => billow([x, y, z], [a, b, c], len, r, up)),
    pair(ell('spark', [6.2, 72.6, 18.4], 0.8, { hard: true })), pair(ell('spark', [3, 68.6, 12.6], 0.8, { hard: true })), pair(ell('spark', [10.6, 65.4, 17], 0.8, { hard: true })),
  ],
  paint: cloudPaint,
});
/** The rest of it: over its shoulders and round the root of its neck to its breast. */
const ruff = () => carveEven({
  K: BIG, pivot: S.ruff, box: [-27, 27, 34, 71, -8, 38], shell: 0.6, blend: 3, core: CLOUD[0], skin: 1.7,
  shapes: [
    ...[
      [0.8, 60.6, 13.6, 0.04, -0.04, -1, 17, 3.8, 1.8], [5.4, 60.6, 14.6, 0.24, -0.12, -1, 16.4, 3.8, 1.4], [9.8, 59, 16.6, 0.5, -0.3, -1, 15.6, 3.7, 0.8],
      [13, 56, 19.4, 0.62, -0.6, -0.8, 14, 3.5, 0], [14, 52, 22.4, 0.6, -0.9, -0.5, 13, 3.3, 0], [13, 49.6, 26, 0.5, -1, -0.16, 11.6, 3, 0], [11, 58, 24, 0.7, -0.6, -0.5, 10, 3, 0],
      [2.8, 62.6, 16.4, 0.14, 0.04, -1, 11, 3, 1.4], [7.6, 61.4, 18.6, 0.44, -0.16, -1, 10.4, 3, 0.8],
    ].map(([x, y, z, a, b, c, len, r, up]) => billow([x, y, z], [a, b, c], len, r, up)),
  ],
  paint: cloudPaint,
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const E = S.eye;
const head = () => carveEven({
  K: 1.9, pivot: S.head, box: [-11.6, 11.6, 61, 86, 20, 58], shell: 0.7, blend: 2.6, core: WHITE[0], skin: 1,
  shapes: [
    ell('hide', [0, 75.4, 33.4], [7.4, 6.8, 9.4]), pair(ell('hide', [4, 71.6, 35.4], [3.8, 4, 5.4])), ell('hide', [0, 72, 28], [6.6, 6.4, 7]), ell('hide', [0, 77.6, 38], [4.8, 3.6, 5]),
    // The beak: deep as a hatchet, and hooked.
    path('beak', [[0, 74.4, 39.6], [0, 74.8, 46], [0, 73.4, 51.4], [0, 69.6, 55], [0, 64.8, 55]], 4.2, 0.5, { hard: true, flat: 0.7, pow: 1.24 }),
    pair(path('gape', [[4, 71, 37.6], [2.9, 70.9, 42], [1.9, 71, 46]], 0.8, 0.44, { hard: true })),
    pair(ell('eye', E, [1.8, 2.1, 2.6], { hard: true })),
    // The scowl: a ridge from the root of its beak back over the eye, that ends in a horn of feathers.
    pair(path('brow', [[2, 77.8, 46.4], [4.9, 78, 43.8], [7.2, 78.8, 39.4], [8.6, 80.4, 32], [10.4, 84, 23]], 1.6, 0.9, { hard: true })),
    ...[[6.8, 72, 32, 0.6, -0.3, -0.8, 7], [6.4, 69, 34, 0.5, -0.8, -0.5, 6.4], [7, 75, 29, 0.7, 0.1, -1, 7.4], [3.6, 67.4, 35, 0.2, -1, -0.2, 6]].map(([x, y, z, a, b, c, len]) => horn('hackle', [x, y, z], [a, b, c], len, 1.9)),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'eye') {
      if (q.d > 0) return 0;
      // Storm-gold, and lit from inside.
      const [e, h, f] = [abs(x) - E[0], y - E[1], z - E[2]];
      if (hypot(e - 1, h - 0.9, f - 1.7) < 0.5) return 0xffffff | GLOW;
      const a = hypot(e - 1.1, h + 0.1, f - 1.4);
      return a < 0.86 ? 0x06060c : a < 1.8 ? 0xffc020 | GLOW : a < 2.4 ? 0xe07804 | GLOW : INK;
    }
    if (tag === 'hackle') return tuftPaint(q, WHITE, 0.02);
    if (tag === 'brow') return q.d > 0 ? 0 : z < 27 ? toneAt(CLOUD, clamp01(0.7 - (z - 24) * 0.12)) : toneAt(SLATE, clamp01(0.12 + q.ny * 0.34 + q.nz * 0.1));
    if (tag === 'gape') return q.d > 0 ? 0 : toneAt(GOLD, clamp01(0.4 + q.ny * 0.3));
    if (tag === 'beak') {
      if (q.d > 0) return 0;
      if (q.ny < -0.5 && z < 50 && abs(x) < 2) return MOUTH[0];
      if (hypot((y - 76.2) * 0.8, z - 44) < 0.9 && abs(x) > 1.6) return INK;
      // The cere, and then horn; blue-black at the hook, where it has been whetted.
      if (z < 44.4 + (y - 74) * 0.3) return toneAt(GOLD, lit(q, 0.1, { mottle: 0.1 }));
      return y < 69.6 + (z - 50) * 0.5 && z > 49 ? toneAt([INK, 0x2a2834, 0x4c4a5a, 0x8480a0], clamp01(0.3 + q.ny * 0.3 + q.nz * 0.3)) : toneAt(GOLD, lit(q, -0.1 - max(0, 73 - y) * 0.06, { mottle: 0.24, size: 2.6 }));
    }
    const mask = abs(y - 75 + (E[2] - z) * 0.14) < 2 + (z > 38 ? 1 : 0) && z > 27 && abs(x) > 3.2;
    if (mask) return flat(q, [INK, 0x141a2a, 0x22304a], 0);
    if (y > 77 + (vnoise(x * 0.4, z * 0.3, 1, 35) - 0.5) * 2.4 - max(0, 31 - z) * 0.7) return plumes(q, 60 - z, x * 1.1 + 40, { ramp: SLATE, size: 3, wide: 2.4, lip: 0.54, hem: 0.2, more: -0.14 });
    return hackle(q, 60 - z + (74 - y) * 0.3, y + 40, { size: 3.2, wide: 2.4, lip: 0.6 });
  },
});
const jaw = () => carveEven({
  K: 1.9, pivot: S.jaw, box: [-5.6, 5.6, 60, 72, 30, 52], shell: 0.5, blend: 1.6, core: MOUTH[0], skin: 1,
  shapes: [
    path('beak', [[0, 69.4, 38], [0, 68.6, 44], [0, 69, 50]], 3.1, 0.8, { hard: true, flat: 0.9 }), ell('hide', [0, 68, 35], [4.4, 3.6, 4.6]),
    path('tongue', [[0, 70.4, 39], [0, 70.8, 44], [0, 70.2, 47.6]], 1.2, 0.6, { hard: true, flat: 1.3 }),
    ...[[0.6, 65.6, 37], [2.6, 66, 36]].map(([x, y, z]) => horn('hackle', [x, y, z], [x * 0.06, -1, -0.24], 5, 1.5)),
  ],
  paint(q) {
    if (q.tag === 'tongue') return q.d > 0 ? 0 : MOUTH[q.ny > 0.5 ? 3 : 2];
    if (q.tag === 'hackle') return tuftPaint(q, WHITE, 0.04);
    if (q.y > 70.8) return 0;
    if (q.tag === 'beak') return q.d > 0 ? 0 : q.ny > 0.5 && abs(q.x) < 2 ? MOUTH[0] : toneAt(GOLD, lit(q, -0.14, { mottle: 0.2 }));
    return hackle(q, 60 - q.z, q.x + 40, { size: 2.8, wide: 2.2, lip: 0.5 });
  },
});
/** A lid over the left eye: half a shell, turned down over it to shut. */
const lid = () => carveForm({
  K: 1.9, pivot: E, box: [E[0] - 3, E[0] + 3, E[1] - 1, E[1] + 3.6, E[2] - 3.8, E[2] + 3.8], blend: 0.2, core: SLATE[1], skin: 0.8,
  shapes: [less(ell('lid', E, [2.6, 3, 3.4], { hard: true }), { d: (x, y) => y - E[1] + 0.2 }, ell('eye', E, [2, 2.4, 2.8]))],
  paint: (q) => (q.d > 0 ? 0 : toneAt(SLATE, clamp01(0.3 + (q.y - E[1]) * 0.1))),
});
/** Half of its crest: quills of copper in a fan, slate at the edges, a spark at the end of each. It is carved standing. */
const crest = () => carveForm({
  K: 1.8, pivot: S.crest, box: [-2, 19, 78, 106, 19, 36], blend: 0.3, core: COPPER[1], skin: 0.8,
  shapes: [[0.06, 22, 0], [0.32, 20.6, -1], [0.6, 18, 0], [0.92, 14.4, -1]].flatMap(([a, len, back], i) => {
    const d = [sin(a), cos(a), -0.3 - i * 0.06];
    const p = [0.8 + i * 1.2, 80 - i * 0.6, 31 + back];
    const at = (t) => p.map((v, k) => v + d[k] * len * t + (k === 2 ? -3 * t * t : 0));
    return [Object.assign(vane(at(0.18), at(1), 2.5 - i * 0.24, { n: [0.1, 0.34, 1], tag: 'web', thick: 0.46 }), { k: i }), path('rod', [at(0), at(0.5), at(0.9)], 0.95, 0.5, { hard: true }), ell('spark', at(0.99), 0.9, { hard: true })];
  }),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'web') return rodPaint(q);
    const { t, c } = q.shape.at(q.x, q.y, q.z);
    return t > 0.84 ? INK : abs(c) > 0.62 ? COPPER[3] : toneAt(COPPER, clamp01(0.12 + t * 0.26 + (frac(t * 7 + abs(c) * 0.6) < 0.3 ? -0.14 : 0.06)));
  },
});

/* ------------------------------------------------------------ the wings ------------------------------------------------------------ */

/**
 * A feather from `a` to `b`, `wide` to each side of its shaft and flat the way `n` faces. `at(x, y, z)`: { t down it, c across it (-1 to 1), h
 * through it }. `slot` narrows the outer half of it on one side, as the longest of an eagle's are.
 */
export function vane(a, b, wide, { n = [0, 1, 0], tag = 'vane', thick = 0.62, slot = 0, square = 0.16, bow = 0 } = {}) {
  const v = b.map((w, i) => w - a[i]);
  const L = hypot(...v);
  const u = v.map((w) => w / L);
  const k = n[0] * u[0] + n[1] * u[1] + n[2] * u[2];
  const up = n.map((w, i) => w - k * u[i]);
  const l = hypot(...up);
  up.forEach((w, i) => { up[i] = w / l; });
  const s = [up[1] * u[2] - up[2] * u[1], up[2] * u[0] - up[0] * u[2], up[0] * u[1] - up[1] * u[0]];
  const out = { t: 0, c: 0, h: 0, d: 0 };
  const find = (x, y, z) => {
    const [p, q, r] = [x - a[0], y - a[1], z - a[2]];
    const t = (p * u[0] + q * u[1] + r * u[2]) / L;
    const c = p * s[0] + q * s[1] + r * s[2];
    const h = p * up[0] + q * up[1] + r * up[2] - bow * 4 * t * (1 - t);
    let w = wide * (t < 0.2 ? 0.5 + 2.5 * t : 1) * (t > 1 - square ? sqrt(max(0, 1 - ((t - 1 + square) / square) ** 2)) : 1);
    if (slot && c < 0) w *= 1 - slot * clamp01((t - 0.42) * 9);
    out.t = clamp01(t);
    out.c = c / wide;
    out.h = h;
    out.d = max(abs(c) - w, abs(h) - thick, -t * L, (t - 1) * L);
    return out;
  };
  return { tag, hard: true, d: (x, y, z) => find(x, y, z).d, at: find, along: (x, y, z) => find(x, y, z).t };
}
/** What a feather of the wing is painted: slate, hemmed with a paler, barred with white, its end ink; barred white beneath. */
function vanePaint(q) {
  if (q.d > 0) return 0;
  const { t, c } = q.shape.at(q.x, q.y, q.z);
  const { kind, k } = q.shape;
  const own = frac(k * 0.37) - 0.5;
  const edge = abs(c) > 0.68;
  const shaft = abs(c) < 0.17 && t < 0.94;
  // In the shafts of the longest there is lightning.
  if (shaft && kind === 'longest' && frac(t * 5 + k * 0.4) > 0.24 && t > 0.16) return BOLT[t > 0.6 ? 2 : 1];
  if (q.ny < -0.3) return shaft ? CLOUD[2] : t > 0.86 ? SLATE[0] : frac(t * (/^flight/.test(kind) ? 5 : 7) + own * 0.3) < 0.34 ? CLOUD[4] : WHITE[edge ? 3 : 2];
  if (kind === 'marginal') return t > 0.84 ? CLOUD[4] : SLATE[own > 0.1 ? 1 : 2];
  if (kind === 'covert') return t > 0.9 ? SLATE[5] : shaft ? SLATE[0] : t > 0.72 ? SLATE[3] : SLATE[own > 0 ? 2 : 1];
  if (shaft) return SLATE[0];
  if (t > 0.87) return INK;
  if (t > 0.7 + own * 0.05 && t < 0.78 + own * 0.05) return WHITE[own > 0 ? 3 : 2];
  return SLATE[(edge ? 3 : 1) + (own > 0.2 ? 1 : 0)];
}
/**
 * A lot of feathers lying back from where they hang, side by side: `n` of them `gap` apart out along the wing, `fan` between one and the
 * next, from `long[0]` to `long[1]`; over them their coverts, in rows: [length, how high, breadth].
 */
const lot = (n, gap, fan, long, wide, kind, rows, { slot = 0, more = [] } = {}) => () => {
  const far = max(...long) + 3;
  const place = (len, high, w, sort, off, o = {}) => (k) => {
    const x = (k + off) * gap;
    const a = (k - (n - 1) / 2) * fan;
    return Object.assign(vane([x, high + (k & 1 ? 0.34 : -0.34), 1.4], [x + sin(a) * len, high + (k & 1 ? 0.34 : -0.34) - len * 0.02, -cos(a) * len], w, { thick: 0.78, bow: len * 0.03, ...o }), { kind: sort, k: k * 1.7 + len });
  };
  const all = [];
  for (let k = 0; k < n; k++) all.push(place(long[0] + ((long[1] - long[0]) * k) / max(1, n - 1), 0, wide, kind, 0, { slot })(k));
  rows.forEach(([len, high, w], j) => { for (let k = 0; k < n + (j ? 1 : 0); k++) all.push(place(len * (0.9 + 0.2 * frac(k * 0.618 + j * 0.3)), high, w, j ? 'marginal' : 'covert', j ? -0.4 : 0.1, { square: 0.34 })(k)); });
  return carveForm({
    K, box: [-5, (n - 1) * gap + 6 + max(0, sin(((n - 1) / 2) * fan) * far), -3.4, 5, -far, 3], blend: 0.4, core: SLATE[1], skin: 1, shapes: [...all, ...more],
    paint: (q) => (q.tag === 'vane' ? vanePaint(q) : flat(q, SLATE)),
  });
};
/** The bones of it, in short feathers that lie close: slate above, silver along the edge that meets the wind, and white beneath. */
const bone = (pts, r0, r1, extra = []) => () => {
  const L = pts[pts.length - 1][0];
  return carveForm({
    K, box: [-7, L + 6, -7, 7, -9, 9.4], shell: 0.8, blend: 2, core: SLATE[1], skin: 1.2,
    shapes: [path('hide', pts, r0, r1), ...extra],
    paint(q) {
      if (q.tag === 'vane') return vanePaint(q);
      const { x, y, z } = q;
      const run = 40 - z - y * 0.2;
      if (y < -r1 * 0.34) return down(q, run, x + 40, { ramp: WHITE, size: 3, wide: 2.4, lip: 0.5, more: -0.06 });
      return plumes(q, run, x + 40, { ramp: z > r1 * 0.5 ? CLOUD : SLATE, size: 3.4, wide: 3, lip: 0.6, hem: 0.2, more: z > r1 * 0.5 ? 0.1 : -0.24, light: BROAD });
    },
  });
};
const wingBone = bone([[-1, 0, 0], [9, 0.4, 0.8], [S.arm, 0, 0]], 5.4, 3.9);
const forearm = bone([[0, 0, 0], [12, 0.4, 0.8], [S.forearm, 0, 0]], 4, 3.2);
/** The wrist, and the feathers of its thumb. */
const hand = bone([[0, 0, 0], [4.6, 0, 0.6], [S.hand + 2, -0.6, 0]], 3.3, 2, [0, 1, 2].map((k) => Object.assign(vane([2 + k * 1.3, 1.6 - k * 0.7, 2.6 - k], [11 - k * 1.4, 1.4 - k * 0.7, 4.6 - k * 1.8], 1.7, { square: 0.4 }), { kind: 'covert', k })));
const LOTS = {
  tert: lot(5, 4.2, 0.05, [34, 24], 3.4, 'flight', [[16, 1.5, 3], [8.6, 2.9, 2.7]]),
  secA: lot(4, 4.4, 0.05, [41, 31], 3.4, 'flight', [[18, 1.4, 3], [9.6, 2.7, 2.7]]),
  secB: lot(4, 4.2, 0.05, [40, 31], 3.3, 'flight', [[17, 1.4, 2.9], [9, 2.6, 2.6]]),
  priA: lot(3, 3, 0.1, [42, 48], 3, 'primary', [[16, 1.3, 2.6]]),
  priB: lot(3, 2.6, 0.11, [51, 55], 2.9, 'longest', [[17, 1.3, 2.5]], { slot: 0.34 }),
  priC: lot(3, 2.2, 0.12, [56, 51], 2.7, 'longest', [[16, 1.3, 2.3]], { slot: 0.42 }),
};

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

const T = S.tail;
const tail = (i, r0, r1) => () => carveEven({
  K, pivot: T[i], box: [-5, 5, T[i + 1][1] - 5, T[i][1] + 5, T[i + 1][2] - 4, T[i][2] + 5], shell: 0.7, blend: 1, core: ASH[1], skin: 1.2,
  shapes: [path('hide', [T[i], T[i].map((v, k) => (v + T[i + 1][k]) / 2 + (k === 1 ? 0.8 : 0)), T[i + 1]], r0, r1)],
  paint: (q) => (frac((i + q.shape.along(q.x, q.y, q.z)) * 2.6 + 0.3) < 0.36 ? flat(q, DAPPLE, 0.06) : ash(q, 140 - q.z, atan2(q.x, q.y - 40) * 3, { size: 3.2, wide: 2, lip: 0.5, dapples: 0 })),
});
/** The end of it: a thunderhead, and what is in one. */
const puff = () => {
  const [, y, z] = T[2];
  return carveEven({
    K: BIG, pivot: T[2], box: [-9, 9, y - 9, y + 11, z - 28, z + 4], shell: 0.6, blend: 2.4, core: CLOUD[0], skin: 1.7,
    shapes: [
      path('hide', [[0, y, z], [0, y - 1.6, z - 5]], 2.4, 2.2), ell('hide', [0, y - 1.4, z - 10], [4.4, 4.4, 5.6]), pair(ell('hide', [3, y - 2.4, z - 12], [3, 3.2, 4])), ell('hide', [0, y + 1.8, z - 12], [3.2, 2.8, 4]),
      ...[[0.6, 0, -14, 0.04, 0.3, -1, 12, 2.6], [2.8, -0.6, -13, 0.3, 0, -1, 11, 2.4], [1.4, 2.6, -11, 0.14, 0.5, -1, 9.6, 2.3], [3.8, 1, -9, 0.6, 0.3, -1, 9, 2.2], [1.4, -4, -11, 0.2, -0.4, -1, 9.4, 2.2], [4, -3, -9, 0.6, -0.3, -1, 8.4, 2]].map(([x, h, back, a, b, c, len, r]) => billow([x, y + h, z + back], [a, b, c], len, r, 1.6)),
      pair(ell('spark', [4.6, y + 0.4, z - 8.6], 0.9, { hard: true })), ell('spark', [0, y + 4.6, z - 11.4], 0.9, { hard: true }), pair(ell('spark', [2.2, y - 5.4, z - 11], 0.8, { hard: true })),
    ],
    paint: cloudPaint,
  });
};

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { fore: F, hind: H } = S;
/** The eagle's: a thigh in white hackles, with a ragged hem over the scales. */
const arm = () => carveForm({
  K: BIG, box: [-11, 11, -29, 10, -11, 12], shell: 1, blend: 2.6, core: WHITE[0], skin: 1.7,
  shapes: [
    path('hide', [[0, 2.6, 0.4], [0, -7, 1], [0, -F.upper, 0]], 8.8, 4.2, { flat: 0.84 }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const a = (i / 7) * PI * 2 + 0.3;
      return horn('hackle', [sin(a) * 3, -F.upper + 2.4, cos(a) * 3], [sin(a) * 0.22, -1, cos(a) * 0.22], 8.4 + (i % 2) * 2, 2.2);
    }),
    ...[[0, -6, -7, 9], [3, -11, -5, 8], [-3, -11, -5, 8]].map(([x, y, z, len]) => horn('hackle', [x, y, z], [x * 0.03, -1, -0.5], len, 2.3)),
  ],
  paint: (q) => (q.tag === 'hackle' ? tuftPaint(q, WHITE, q.z > 0 ? 0.1 : -0.04) : q.y > -1 + q.z * 0.5 ? plumes(q, 60 - q.y, atan2(q.x, q.z) * 6 + 40, { ramp: SLATE, size: 5, wide: 3.8, lip: 0.8, more: -0.2, hem: 0.2, light: BROAD }) : hackle(q, 60 - q.y, atan2(q.x, q.z) * 6 + 40, { size: 4.4, wide: 3 })),
});
const shin = () => carveForm({
  K: 1.4, box: [-5, 5, -F.lower - 3, 4, -5, 5], shell: 0.5, blend: 1.4, core: GOLD[1], skin: 1,
  shapes: [path('hide', [[0, 0.4, 0], [0, -F.lower * 0.5, 0.3], [0, -F.lower + 0.6, 0]], 3.5, 2.8), ell('hide', [0, -F.lower + 1.4, 0], [3.8, 3.2, 3.8])],
  paint: (q) => scales(q, 60 - q.y, { size: 2.7, lip: 0.44 }),
});
/** A toe along `d`, `len` long, and the talon at the end of it: it stands on the ground `F.sole` under the ankle. */
const toe = (p, [dx, dz], len, r) => {
  const at = (t, y) => [p[0] + dx * len * t, y, p[2] + dz * len * t];
  const low = -F.sole + r;
  return [
    path('toe', [p, at(0.5, low + 1.7), at(1, low + 0.1)], r * 1.14, r, { hard: true }), ell('toe', at(0.6, low + 1.3), [r * 1.12, r, r * 1.12], { hard: true }), ell('toe', at(0.98, low + 0.6), [r * 1.08, r, r * 1.08], { hard: true }),
    path('claw', [at(1, low + 1.4), at(1.3, low + 2.2), at(1.6, low + 0.2), at(1.72, -F.sole + 1)], r * 0.82, 0.5, { hard: true }),
  ];
};
const footPaint = (q) => (q.y < -F.sole ? 0 : q.tag === 'claw' ? claw(q) : q.ny < -0.7 ? flat(q, GOLD, -0.2) : scales(q, 60 + hypot(q.x, q.z), { size: 2.5, lip: 0 }) || flat(q, GOLD));
const foot = () => carveForm({ K: 1.6, box: [-6, 6, -F.sole - 0.6, 5, -17, 6], blend: 1.2, core: GOLD[1], skin: 1, shapes: [ell('toe', [0, -0.2, 0.6], [4.4, 2.8, 4.6], { hard: true }), ...toe([0, -0.2, -1.6], [0, -1], 7, 2.2)], paint: footPaint });
const talons = () => carveForm({
  K: 1.4, pivot: F.talons, box: [-17, 17, -F.sole - 0.6, 5, -2, 27], blend: 1, core: GOLD[1], skin: 1,
  shapes: [...toe([2.6, -0.3, 2.4], [0.56, 0.83], 10, 2.3), ...toe([0, -0.3, 3], [0, 1], 12, 2.5), ...toe([-2.6, -0.3, 2.4], [-0.56, 0.83], 10, 2.3)],
  paint: footPaint,
});

/** The lion's: a haunch, a shank, the long bone of the foot and a paw. */
const thigh = () => carveForm({
  K: BIG, box: [-13, 13, -27, 16, -15, 17], shell: 0.9, blend: 3.4, core: ASH[1], skin: 1.7,
  shapes: [path('hide', [[0, 3, -0.4], [0.6, -6, 2], [0, -H.upper, 0]], 12.4, 5.8, { flat: 0.68 }), horn('lock', [0, -12, -5.6], [0, -0.8, -1], 8, 2.4), horn('lock', [1, -5, -8.6], [0.1, -0.7, -1], 7, 2.6)],
  paint: (q) => (q.tag === 'lock' ? tuftPaint(q, ASH) : ash(q, 60 - q.y - q.z * 0.3, atan2(q.x, q.z) * 7 + 40, { size: 4.4, wide: 2.8, lip: 0.6, spots: 3.2, light: BROAD })),
});
const shank = () => carveForm({
  K, box: [-7.6, 7.6, -H.lower - 5, 6, -8, 8], shell: 0.7, blend: 2.4, core: ASH[1], skin: 1.3,
  shapes: [path('hide', [[0, 0, 0], [0, -H.lower * 0.45, -0.9], [0, -H.lower, 0]], 6.4, 3.8, { flat: 0.84 })],
  paint: (q) => (frac((q.y + 60) / 7.4) < 0.24 && abs(q.x) > 1 ? flat(q, DAPPLE, 0.06) : ash(q, 60 - q.y, atan2(q.x, q.z) * 4.4 + 40, { size: 3.8, wide: 2.6, lip: 0.5, dapples: 0, light: BROAD })),
});
const hock = () => carveForm({
  K, box: [-6, 6, H.toes[1] - 4.4, 5, -6, 9.4], shell: 0.5, blend: 1.6, core: ASH[1], skin: 1.2,
  shapes: [path('hide', [[0, 0, 0], [0, H.toes[1] * 0.5, 1.5], [0, H.toes[1] + 1.4, H.toes[2] - 0.3]], 3.6, 3, { flat: 0.9 }), horn('lock', [0, 0.6, -2.4], [0, -0.3, -1], 4.6, 1.6)],
  paint: (q) => (q.tag === 'lock' ? tuftPaint(q, ASH) : frac((q.y + 60) / 5.8) < 0.34 ? flat(q, DAPPLE, 0.04) : ash(q, 60 - q.y, atan2(q.x, q.z) * 3.6 + 40, { size: 3, wide: 2, lip: 0.44, dapples: 0 })),
});
const paw = () => carveForm({
  K: 1.4, box: [-8, 8, -H.pad - 0.6, 6, -6, 15], blend: 1.8, core: ASH[1], skin: 1,
  shapes: [
    ell('hide', [0, 0.4, 1], [5.4, 3.8, 5.6]), ...[[-4.2, 4.4], [-1.45, 6.2], [1.45, 6.2], [4.2, 4.4]].flatMap(([x, z]) => [ell('toe', [x, -0.4, z], [2.1, 2.6, 3.3]), path('claw', [[x, 0.4, z + 2.4], [x, 0.2, z + 5], [x, -1.8, z + 6]], 0.95, 0.44, { hard: true })]),
  ],
  paint: (q) => (q.y < -H.pad || q.d > 0 ? 0 : q.tag === 'claw' ? claw(q) : q.y < -H.pad + 1.3 ? 0x1c181e : q.crease > 0.7 && q.z > 4.6 ? DAPPLE[1] : flat(q, ASH, 0.12)),
});

/** How many of the feathers' shafts are lit is up to the pose; which pieces have any. */
let form = null;
export function skyrendForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['rump', rump], ['neck', neck], ['mane', mane], ['ruff', ruff], ['head', head], ['jaw', jaw], ['lidL', lid, { twin: 'lidR' }], ['crestL', crest, { twin: 'crestR' }],
    ['boneL', wingBone, { twin: 'boneR' }], ['forearmL', forearm, { twin: 'forearmR' }], ['handL', hand, { twin: 'handR' }],
    ...Object.entries(LOTS).map(([id, make]) => [`${id}L`, make, { twin: `${id}R` }]),
    ['tailA', tail(0, 4, 2.9)], ['tailB', tail(1, 2.9, 2.3)], ['puff', puff],
    ['armL', arm, { twin: 'armR' }], ['shinL', shin, { twin: 'shinR' }], ['footL', foot, { twin: 'footR' }], ['talonsL', talons, { twin: 'talonsR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['pawL', paw, { twin: 'pawR' }],
  ]));
}
