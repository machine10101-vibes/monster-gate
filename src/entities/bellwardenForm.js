import { hash3 } from '../engine/voxel.js';
import { both, carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, slab, sleeves, toneAt } from './giantForm.js';
import { BONE, BRASS, CRAB, IRON, LAMP, SEA, SOFT, VERDI, WEED, barnacle, bone, brass, flotsam, frac, reef, shell, skin, star, thorn, tri, weed } from './belfryPaint.js';

/**
 * Bellwarden, the Drowned Belfry, carved in pieces: a hermit crab as old as the church it robbed, in black crimson and
 * bone, and on its back the top of the bell tower, torn off at the nave roof. It lives in the doorway. Over the door a rose
 * window burns with the light it keeps inside; lancets burn down the sides; the belfry above is open on every side, with one
 * corner of it fallen, so that the great bell can be seen from anywhere, and the lump of sea-fire that is its clapper. The
 * spire has lost its point and shows its timbers. An anchor swings from a bracket, and kelp hangs from the eaves.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. The crab is carved where it stands over the ground; its legs
 * hanging straight down from the hip, their outer side towards +z. The tower is carved upright, its courses true: up from
 * its doorstep, its front at z = 0 and the rest of it behind; then leaned back (src/entities/bellwarden.js).
 */
const { abs, atan2, cos, floor, hypot, max, min, round, sin, sqrt, PI } = Math;

/** Where the joints are, over the ground, and the legs, from the front: hip, which way it points (from straight ahead), how far out it stands, and its bones. */
export const WARDEN = {
  body: [0, 18, 14], tower: [0, 16, 6], chest: [0, 18, 18], head: [0, 21, 30], eye: [4.6, 26, 31], feeler: [2.6, 24, 35], lip: [3, 17.6, 34.6],
  arm: [[11, 17, 30], [-10.5, 17, 30]], elbow: [[23, 17.4, 40], [-20.4, 17.4, 40]], finger: [[23.4, 22, 61], [-19.4, 20.6, 58]],
  legs: [
    { hip: [10.6, 18, 26], out: 0.95, stand: 31, upper: 22, lower: 24 },
    { hip: [12.6, 18, 18.4], out: 1.5, stand: 31, upper: 23, lower: 25 },
    { hip: [12.4, 18, 10.6], out: 2.16, stand: 32, upper: 23, lower: 26 },
  ],
  /** How high the ankle is off the ground: a nail's length. */
  sole: 9,
  /** How far the tower leans back, in radians. */
  lean: 0.26,
  /** On the upright tower: what the bell turns on, how far under that its clapper hangs, where the anchor's chain is made fast, and where kelp hangs. */
  yoke: [0, 60.4, -15], clapper: 5, hook: [20.4, 41, -12], kelp: [[-9.6, 63, 1.4], [16.4, 63, -6], [-16.4, 41, -9]],
  link: 5.2, shackle: [17.4, 11.6, 35.4], fetter: 3.6,
};
/** A point of the upright tower, as it leans, from the joint it stands on. */
const CT = cos(WARDEN.lean);
const ST = sin(WARDEN.lean);
export const leant = ([x, v, w]) => [x, v * CT + w * ST, w * CT - v * ST];
const K = 1.45;

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

/** Ashlar that has stood three hundred years under the sea: green in the shade and salt white where the light finds it. */
const STONE = [0x0b1112, 0x182221, 0x27322f, 0x38463f, 0x4b5b51, 0x627366, 0x7f9080, 0xa4b2a0];
const SLATE = [0x0a171c, 0x122a32, 0x1c3e48, 0x2a555e, 0x417278];
const TIMBER = [0x140c07, 0x2a1a0f, 0x45301b, 0x62472a];

/* ------------------------------------------------------------ the crab ------------------------------------------------------------ */

const back = ell('shield', [0, 20.4, 18.4], [14.4, 10, 14.4]);
/** The shield over its back: a heart with a scalloped hem, bulging over the gills on either side. */
function heart(x, y, z) {
  const hem = 1.5 * max(0, 1 - abs(y - 19.4) / 2) * (1 + 0.3 * sin(atan2(x, z - 16) * 13));
  const gills = 1.5 * max(0, 1 - hypot(abs(x) - 7, z - 13.6) / 7);
  return max(back.d(x, y, z) - hem - gills, 17.4 - y);
}
const chest = () => carveEven({
  K, pivot: WARDEN.chest, box: [-22, 22, 7, 42, -15, 45], blend: 2.2, core: CRAB[0], skin: 1,
  shapes: [
    { ...back, hard: true, d: heart }, ell('under', [0, 16.4, 18], [11.6, 7.8, 13.4]),
    sleeves('soft', [[0, 19, 4], [0, 19.4, -6]], 9.4, 7.6, 3, 1),
    horn('spine', [0, 26.4, 29.4], [0, 0.26, 1], 11, 3, [0, 2, 0]),
    pair(horn('spine', [5.4, 26.6, 29], [0.3, 0.34, 1], 7, 2.2, [0, 1.6, 0])), pair(horn('spine', [10.2, 24.8, 26], [0.8, 0.36, 0.8], 8, 2.4, [0, 2, 0])), pair(horn('spine', [13.4, 23, 20.6], [1, 0.4, 0.3], 7, 2.2, [0, 2, 0])), pair(horn('spine', [14, 22.6, 14], [1, 0.4, -0.1], 5.4, 1.9, [0, 1.6, 0])),
    ...[[4.2, 30.2, 23.4, 1.5], [3.4, 31, 17.6, 1.7], [4.6, 30.2, 11.8, 1.4], [8.4, 28.8, 20.4, 1.3], [9.4, 28.6, 14.6, 1.6]].map(([x, y, z, r]) => pair(ell('boss', [x, y, z], r, { hard: true }))),
    ...WARDEN.legs.map(({ hip: [x, y, z] }) => pair(ell('skin', [x - 1.4, y - 0.6, z], [5, 4.8, 4.2], { hard: true }))),
    pair(ell('skin', [10, 17, 29.6], [4.8, 4.6, 4.2], { hard: true })),
    barnacle([-11, 26.4, 12.4], [-0.6, 0.8, 0], 1.9), barnacle([-12.4, 24.6, 15.4], [-0.8, 0.6, 0], 1.5), barnacle([-9.4, 27.4, 9.6], [-0.4, 0.9, -0.2], 1.4), ...star([7.4, 29.4, 25.4], [0.9, -0.34, 0], [0, -0.3, 0.9], 4, 0.5),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    const on = flotsam(q);
    if (on !== undefined) return on;
    if (tag === 'spine') return thorn(q);
    if (tag === 'skin') return skin(q);
    if (tag === 'boss') return bone(q, 0.05);
    if (q.d > 0) return 0;
    if (tag === 'soft') return tri(q.shape.along(x, y, z) * 4) < 0.26 ? SOFT[0] : SOFT[q.ny > 0.3 ? 2 : 1];
    // Its belly is plated, a bone band and a dark seam at a time.
    if (tag === 'under') return frac((z + 40) / 5.2) < 0.15 ? BONE[0] : bone(q, -0.2);
    if (y < 20.4) return y < 18.6 ? BONE[2] : BONE[3];
    if (y < 21.4) return CRAB[1];
    // The groove that crosses it like a yoke, one behind it, and freckles of bone between.
    if (abs(z - 21.4 - x * x * 0.034 + abs(x) * 0.1) < 0.62 || (abs(z - 8.6 - abs(x) * 0.2) < 0.5 && abs(x) < 11)) return CRAB[1];
    if ([[2.2, 26.6], [7, 24.4], [6, 17], [1.2, 13.4], [7.6, 10.8], [11.4, 17.4]].some(([a, b]) => hypot(abs(x) - a, z - b) < 0.9)) return BONE[3];
    return shell(q, 0.04);
  },
});

/** Its face, sunk under the front of the shield: a black mask with two bone cheeks, and a mouth with the sea's light down it. */
const head = () => carveEven({
  K, pivot: WARDEN.head, box: [-13, 13, 8, 31, 22, 43], blend: 1.6, core: CRAB[0], skin: 1,
  shapes: [
    ell('face', [0, 20.4, 30.4], [8, 6, 6]), pair(ell('cheek', [6.4, 17.6, 31.6], [3.8, 4.6, 4], { hard: true })), pair(ell('ring', [4.6, 25, 31], [3.4, 2.4, 3.2], { hard: true })), pair(ell('ring', [2.7, 22.8, 35], [2, 1.9, 1.8], { hard: true })),
    ell('maw', [0, 17, 35], [3, 3.2, 2.2], { hard: true }), pair(horn('spine', [9, 17.6, 32.4], [0.7, -0.1, 1], 5, 1.7)), pair(horn('spine', [7.6, 14.2, 33.4], [0.5, -0.6, 1], 3.6, 1.3)), horn('spine', [0, 25, 35], [0, 0.2, 1], 4.4, 1.5),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.3);
    if (q.tag === 'cheek') return bone(q);
    if (q.tag === 'ring') return skin(q);
    if (q.d > 0) return 0;
    if (q.tag === 'maw') {
      const r = hypot(q.x, q.y - 17);
      return r < 1 ? SEA[3] : r < 1.8 ? SEA[2] : r < 2.5 ? SEA[0] : 0x120608;
    }
    return q.y < 18 ? CRAB[1] : shell(q, -0.06);
  },
});
/** A stalk, banded, and the eye on it: a lamp with a black bar across, under a heavy lid that slants in. The left one. */
const EYE = [7, 40, 34.4];
const eye = () => carveForm({
  K: 1.75, pivot: WARDEN.eye, box: [0, 14, 23.6, 49, 27, 41.4], blend: 0.6, core: CRAB[0], skin: 0.9,
  shapes: [
    sleeves('stalk', [WARDEN.eye, [5.8, 32.4, 32.2], [6.8, 37.2, 33.6]], 2.4, 2.1, 3, 0.4), ell('eye', EYE, 3.8, { hard: true }),
    less(ell('lid', EYE, 4.7, { hard: true }), { d: (x, y, z) => (y - EYE[1]) * 0.9 - (z - EYE[2]) * 0.6 - (x - EYE[0]) * 0.4 - 1.2 }),
    horn('spine', [EYE[0] + 0.8, EYE[1] + 4, EYE[2] - 1.4], [0.3, 1, -0.5], 5, 1.4), horn('spine', [EYE[0] + 3.2, EYE[1] + 2.4, EYE[2] - 1.4], [1, 0.7, -0.4], 3, 1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const [x, y, z] = [q.x - EYE[0], q.y - EYE[1], q.z - EYE[2]];
    if (q.tag === 'stalk') return tri(q.shape.along(q.x, q.y, q.z) * 3) < 0.3 ? BONE[3] : shell(q, 0.04);
    if (q.tag === 'spine') return thorn(q, 0.2);
    if (q.tag === 'lid') return shell(q, 0);
    if (z < -1) return CRAB[1];
    if (abs(y + x * 0.1) < 0.72 && abs(x) < 2.8) return 0x050303;
    const r = hypot(x, y);
    return LAMP[r > 3.1 ? 0 : r > 2.1 ? 1 : y > 0 ? 3 : 2];
  },
});
const feeler = () => carveForm({
  K, pivot: WARDEN.feeler, box: [0, 28, 21, 45, 33, 66], blend: 0.4, core: CRAB[2],
  shapes: [path('feeler', [WARDEN.feeler, [6.4, 31, 46], [13.4, 38, 55], [24, 41, 62]], 1.5, 0.5, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.7 ? BONE[3] : tri(q.shape.along(q.x, q.y, q.z) * 4.5) < 0.22 ? BONE[2] : CRAB[3]),
});
/** One of the two mouth-legs that never stop working, with a comb of bristles. */
const lip = () => carveForm({
  K: 1.6, pivot: WARDEN.lip, box: [-2, 9, 4, 21.6, 31, 43], blend: 0.5, core: BONE[1],
  shapes: [path('lip', [WARDEN.lip, [6, 12.4, 38.6], [2.8, 8, 39.4]], 2.4, 1.1, { hard: true }), ...[0, 1, 2].map((i) => horn('comb', [4.6 - i, 11 - i * 1.4, 39.6], [-0.2, -0.5, 1], 2.6, 0.55))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'comb' ? BONE[2] : q.shape.along(q.x, q.y, q.z) > 0.46 ? bone(q, 0.06) : shell(q, 0.06)),
});

/** The arm from its shoulder to the elbow, `i` 0 the left, on which it still wears the shackle of whoever thought to keep it. */
const arm = (i) => () => {
  const [a, b] = [WARDEN.arm[i], WARDEN.elbow[i]];
  const s = i ? -1 : 1;
  const r = i ? 4.2 : 5.4;
  const at = (t) => a.map((v, k) => v + (b[k] - v) * t);
  return carveForm({
    K, pivot: a, box: [min(a[0], b[0]) - 8, max(a[0], b[0]) + 8, 7, 31, 22, 49], blend: 1, core: CRAB[0], skin: 1,
    shapes: [
      path('arm', [a, b], r * 0.8, r), ell('cuff', b, [r * 1.16, r * 1.16, r * 1.05], { hard: true }),
      horn('spine', [b[0] + s * 1, b[1] + r, b[2] - 1.4], [s * 0.4, 1, -0.1], 6.4, 2, [0, 0, -1]), horn('spine', [at(0.62)[0], at(0.62)[1] + r * 0.9, at(0.62)[2]], [s * 0.2, 1, 0], 5, 1.7), horn('spine', [at(0.3)[0], at(0.3)[1] + r * 0.8, at(0.3)[2]], [0, 1, 0], 3.6, 1.4),
      ...(i ? [] : [{ ...hoop('iron', [0, 0, 0], 6.5, 1.15, 'z', { h: 1.8 }), d: around(at(0.54), a, b, 6, 1.15, 2.2) }]),
    ],
    paint(q) {
      if (q.tag === 'iron') return flotsam(q);
      if (q.tag === 'spine') return thorn(q, 0.3);
      if (q.tag === 'cuff') return q.crease > 0.6 ? CRAB[1] : bone(q);
      return q.shape.along?.(q.x, q.y, q.z) < 0.2 ? skin(q) : shell(q, 0.02);
    },
  });
};
/** A band round a limb that goes from `a` to `b`: `R` from its middle at `c`, `r` thick and `wide` along it. */
function around(c, a, b, R, r, wide) {
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = b.map((v, k) => (v - a[k]) / l);
  return (x, y, z) => {
    const [u, v, w] = [x - c[0], y - c[1], z - c[2]];
    const t = u * n[0] + v * n[1] + w * n[2];
    return max(abs(sqrt(max(0, u * u + v * v + w * w - t * t)) - R) - r, abs(t) - wide);
  };
}
/** Along a finger: crimson at the knuckle, a dark line, then bone polished with use. */
const nail = (q, from = 0.3) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  return t < from ? shell(q, 0.04) : t < from + 0.06 ? CRAB[1] : toneAt(BONE, clamp01(0.32 + (t - from) * 0.62 + q.ny * 0.24 - q.crease * 0.2));
};
const PALM = [[23.6, 17, 51.6], [10.6, 11.8, 12.6]];
/** The crusher: a boulder of a hand with bone set in it like cobbles, and the lower of its two fingers, a mill of teeth along it. */
const crusher = () => carveForm({
  K, pivot: WARDEN.elbow[0], box: [8, 40, 1.4, 41, 34, 84], blend: 2.4, core: CRAB[0], skin: 1,
  shapes: [
    ell('palm', ...PALM), ell('palm', [22.6, 13, 60], [8.2, 7, 8]),
    path('finger', [[22.6, 11, 59.6], [21, 8.2, 69], [17.4, 13, 80]], 6.4, 1.7, { hard: true }),
    ...[0, 1, 2, 3].map((i) => ell('tooth', [21.6 - i * 0.9, 14 - (i === 1 || i === 2 ? 0.5 : 0) + i * 0.1, 63.4 + i * 3.5], [2.3 - i * 0.16, 1.9, 2 - i * 0.1], { hard: true })),
    // Cobbles of bone in rows over the back of it, largest at the knuckles.
    ...[[-0.62, 5], [-0.26, 6], [0.12, 6], [0.48, 5]].flatMap(([u, n], row) => Array.from({ length: n }, (_, i) => {
      const a = -0.75 + ((i + (row % 2) * 0.5) * 2.7) / n;
      const k = sqrt(1 - u * u);
      return ell('wart', PALM[0].map((v, j) => v + [sin(a) * k, cos(a) * k, u][j] * PALM[1][j] * 1.01), 1.25 + row * 0.22 + 0.4 * hash3(i, row, 1, 811), { hard: true });
    })),
    ...[0, 1, 2].map((i) => horn('spine', [16.4 - i * 0.2, 26.4 - i * 0.2, 45 + i * 5.6], [-0.7, 1, 0.1], 5.4, 2, [0, 0, -1])),
    barnacle([33.4, 14.6, 55], [1, -0.1, 0.2], 2.2), barnacle([33.8, 11.6, 50.6], [1, -0.3, 0], 1.7), barnacle([32.4, 10.6, 58], [0.9, -0.3, 0.2], 1.5),
  ],
  paint(q) {
    const on = flotsam(q);
    if (on !== undefined) return on;
    if (q.tag === 'spine') return thorn(q, 0.2);
    if (q.d > 0) return 0;
    if (q.tag === 'wart') return q.d > 0 ? 0 : toneAt(CRAB, clamp01(0.86 + q.ny * 0.2 - q.crease * 0.3));
    if (q.tag === 'tooth') return BONE[q.ny > 0.2 ? 4 : 2];
    if (q.tag === 'finger') return nail(q, 0.34);
    const hem = q.y - 9.4 - 0.8 * sin(q.z * 0.8);
    return hem < 0 ? bone(q, -0.1) : hem < 1 ? CRAB[1] : shell(q, 0.02);
  },
});
const thumb = () => carveForm({
  K, pivot: WARDEN.finger[0], box: [9, 33, 11, 42, 53, 86], blend: 1, core: CRAB[0], skin: 1,
  shapes: [
    ell('hinge', WARDEN.finger[0], [5, 4.6, 4.4], { hard: true }), path('finger', [[23.4, 23.6, 62], [22.2, 27.4, 71], [18.8, 22.4, 80], [17.2, 17.6, 82.4]], 5.8, 1.4, { hard: true }),
    ...[0, 1, 2].map((i) => ell('tooth', [21.6 - i * 1, 20.6 - i * 0.5, 67 + i * 3.7], [2.1, 1.9, 1.9], { hard: true })), ...[0, 1, 2].map((i) => horn('spine', [23 - i * 0.9, 28.6 + (i === 1 ? 1.6 : i ? 0.6 : 0), 63 + i * 5.4], [0, 1, -0.3], 4.4 - i * 0.6, 1.6)),
  ],
  paint: (q) => (q.tag === 'spine' ? thorn(q, 0.2) : q.tag === 'tooth' ? (q.d > 0 ? 0 : BONE[q.ny < -0.2 ? 3 : 2]) : q.tag === 'hinge' ? skin(q) : nail(q, 0.36)),
});
/** The cutter: a long narrow hand, and a pair of shears with a saw's edge. */
const cutter = () => carveForm({
  K, pivot: WARDEN.elbow[1], box: [-31, -8, 5, 34, 33, 87], blend: 2, core: CRAB[0], skin: 1,
  shapes: [
    ell('palm', [-20.6, 17, 50], [6.4, 7.8, 12.4]), path('finger', [[-20.2, 13.2, 57], [-19, 11, 70], [-14.6, 13.8, 84.6]], 4.2, 0.9, { hard: true }),
    ...[0, 1, 2, 3, 4, 5].map((i) => horn('tooth', [-19.4 + i * 0.62, 14.4 - (i > 0 && i < 4 ? 0.7 : 0) - i * 0.04, 62.4 + i * 3.4], [0, 1, -0.25], 3 - i * 0.24, 1.15)),
    ...[0, 1, 2, 3].map((i) => horn('spine', [-22, 24 - abs(i - 1) * 0.3, 42 + i * 4.8], [-0.3, 1, 0.1], 5 - i * 0.4, 1.7)), horn('spine', [-26.4, 18, 44], [-1, 0.3, 0.1], 4, 1.6), horn('spine', [-26.6, 17, 51], [-1, 0.2, 0.1], 3.4, 1.4),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.2);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : BONE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 4 : 3];
    if (q.tag === 'finger') return nail(q, 0.3);
    const hem = q.y - 11.8 - 0.6 * sin(q.z * 0.8);
    return hem < 0 ? bone(q, -0.1) : hem < 1 ? CRAB[1] : shell(q, 0.02);
  },
});
const blade = () => carveForm({
  K, pivot: WARDEN.finger[1], box: [-25, -9, 11, 36, 52, 88], blend: 1, core: CRAB[0], skin: 1,
  shapes: [
    ell('hinge', WARDEN.finger[1], [3.4, 3.4, 3.2], { hard: true }), path('finger', [[-19.4, 21.4, 59.6], [-18.8, 24.8, 70], [-15.8, 20.6, 81], [-14.2, 16, 85.6]], 3.8, 0.9, { hard: true }),
    ...[0, 1, 2, 3].map((i) => horn('tooth', [-19 + i * 0.8, 20.2 + (i === 1 || i === 2 ? 0.9 : 0) - i * 0.5, 65 + i * 3.7], [0, -1, -0.25], 2.8 - i * 0.24, 1.05)), horn('spine', [-19.2, 27.2, 66], [0, 1, -0.4], 3.6, 1.3),
  ],
  paint: (q) => (q.tag === 'hinge' ? skin(q) : q.tag === 'spine' ? thorn(q, 0.2) : q.tag === 'tooth' ? (q.d > 0 ? 0 : BONE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 4 : 3]) : nail(q, 0.3)),
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

/** From the hip to the knee: a flat girder with thorns along its upper edge and a band of bone above the knee. */
const thigh = (long, i) => () => carveForm({
  K, box: [-6.4, 6.4, -long - 5.4, 5.4, -8, 13.6], blend: 1, core: CRAB[0], skin: 1,
  shapes: [
    loft('leg', 'y', [[-long, 0, 0, 2.9, 3.4, 3.1], [-long * 0.8, 0, 0, 3.5, 5, 4], [-long * 0.4, 0, 0, 3.7, 5.4, 4.3], [1.6, 0, 0, 2.8, 3.4, 3]], { hard: true }),
    ell('knee', [0, -long, 0], [3.5, 3.7, 3.9], { hard: true }), horn('spine', [0, -long + 0.6, 2.8], [0, -0.1, 1], 7.4, 2.3, [0, 1.6, 0]),
    ...[0.24, 0.48, 0.7].map((t, k) => horn('spine', [0, -long * t, 4.4], [0, -0.45, 1], 3.6 + k * 0.7, 1.6)),
    ...(i === 1 ? [barnacle([3.4, -long * 0.42, 1.6], [1, 0, 0.3], 1.7), barnacle([3.4, -long * 0.56, 0], [1, 0, 0], 1.3)] : []),
  ],
  paint(q) {
    const on = flotsam(q);
    if (on !== undefined) return on;
    if (q.tag === 'spine') return thorn(q, 0.2);
    const t = -q.y / long;
    if (q.tag === 'knee') return q.nz < -0.5 ? skin(q) : q.y < -long - 2 ? shell(q, 0) : bone(q);
    return t < 0.08 ? skin(q) : t > 0.88 ? bone(q) : t > 0.83 ? (q.d > 0 ? 0 : CRAB[1]) : shell(q, 0.02);
  },
});
/** From the knee to the nail. */
const shin = (long) => () => carveForm({
  K, box: [-5, 5, -long - 3, 4, -7, 11], blend: 1, core: CRAB[0], skin: 1,
  shapes: [
    loft('leg', 'y', [[-long, 0, 0, 2.3, 2.6, 2.4], [-long * 0.66, 0, 0.8, 2.8, 3.4, 3], [-long * 0.25, 0, 1, 3.1, 3.8, 3.2], [1.2, 0, 0, 2.6, 2.9, 2.6]], { hard: true }),
    ...[0.24, 0.46].map((t) => horn('spine', [0, -long * t, 3.8], [0, -0.6, 1], 4.4 - t * 2, 1.6)), horn('spine', [0, -long * 0.8, -2.2], [0, -0.7, -1], 3, 1.1),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.2);
    const t = -q.y / long;
    return t < 0.05 ? skin(q) : t > 0.68 ? bone(q, -0.04) : t > 0.62 ? (q.d > 0 ? 0 : CRAB[1]) : shell(q, 0.04);
  },
});
/** The nail it stands on, bent out a little and in again at its point. */
const spike = () => carveForm({
  K: 1.6, box: [-4, 4, -WARDEN.sole, 4, -4, 7], blend: 0.4, core: BONE[1],
  shapes: [path('nail', [[0, 0.4, 0], [0, -4.4, 2.2], [0, -WARDEN.sole + 0.8, 1.6]], 2.7, 0.8, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : toneAt(BONE, clamp01(0.86 - q.shape.along(q.x, q.y, q.z) * 0.74 + q.ny * 0.1))),
});

/* ------------------------------------------------------------ the tower ------------------------------------------------------------ */

/** The middle of the tower, behind its front; and up it: where its footing ends, the walls, the string course, the belfry, the eaves. */
const MID = -15;
const [FOOT, SILL, BELFRY, EAVES, TOP, BREAK] = [-4, 39, 43, 61, 65, 93];
const halfAt = (v) => (v < 4 ? 16 : v < 5.6 ? 16 - (v - 4) * 0.9 : v < SILL ? 14.5 - (v - 5.6) * 0.014 : v < SILL + 1.4 ? 14.6 : v < 42 ? 15.8 : v < EAVES ? 13.6 : v < EAVES + 1.4 ? 14.4 : v < EAVES + 2.6 ? 15.4 : 16.4);
/** How far outside a pointed arch a point of the wall is: centre `c`, half width `hw`, sill `v0`, point `v1`. */
function arched(lat, v, c, hw, v0, v1) {
  const d = abs(lat - c);
  const spring = v1 - hw * 1.4;
  if (v < spring) return max(d - hw, v0 - v);
  const r = hw * 1.7;
  const k = sqrt(r * r - (r - hw) ** 2) / (v1 - spring);
  return hypot(d + r - hw, (v - spring) * k) - r;
}
const ROSE = { v: 31, r: 6.6 };
const DOOR = [[13, 1.3], [11.8, 2.6], [10.6, 40]];
const doorway = (lat, v, hw) => arched(lat, v, 0, hw, -99, 21.6 + (hw - 10.6) * 1.1);
const LANCETS = [-5.2, 5.2].map((c) => [c, 2.7, 9.6, 34]);

/** The corner behind on its left has fallen: how far inside the gap a point is, course by course. */
function fallen(x, v, z) {
  const row = floor(v / 3.9);
  if (v < 46 || v > 70) return 9;
  const gap = v < 50 ? 6 : v < 62 ? 13.4 : 9.4;
  return (13.6 - x + (z + 13.6)) * 0.7 - gap * 0.7 - 2.4 * (hash3(row, 5, 1, 821) - 0.5) * 1.7;
}
/** The walls: read once for the shape and once for the paint. `s`: which face (0 front, 1 left, 2 back, 3 right), across it, how deep in it, and the opening it is nearest. */
function masonry() {
  const s = { d: 0, face: 0, lat: 0, dep: 0, open: 9, kind: '' };
  const read = (x, v, w) => {
    const z = w - MID;
    const [ax, az] = [abs(x), abs(z)];
    const m = max(ax, az);
    const side = ax > az;
    s.face = side ? (x > 0 ? 1 : 3) : z > 0 ? 0 : 2;
    s.lat = side ? z : x;
    s.dep = halfAt(v) - m;
    s.open = 9;
    s.kind = '';
    const inner = min(ax, az);
    // Torn off at the nave roof: its lowest course hangs in rags.
    const torn = FOOT + 3.4 * hash3(floor((s.lat + 40) / 5), s.face, 2, 822);
    let d = max(-s.dep, torn - v, v - TOP);
    // Buttresses on the corners, stepping in as they climb; corbels under the eaves; teeth of a parapet over them.
    const b = v < 13 ? 17.8 : v < 14.6 ? 17.8 - (v - 13) * 0.6 : v < 25 ? 16.8 : v < 26.6 ? 16.8 - (v - 25) * 0.6 : 15.8;
    d = min(d, max(m - b, 10.8 - inner, torn - v, v - 37.6 + (m - 14) * 1.4));
    if (v > 57.6 && v < EAVES) d = min(d, max(m - 13.6 - (v - 57.6) * 0.5, abs(frac(s.lat / 4.6 + 0.5) - 0.5) * 4.6 - 1.2, 57.6 - v));
    const cut = (o, depth, kind) => {
      if (o < s.open) Object.assign(s, { open: o, kind });
      d = max(d, -max(o, s.dep - depth));
    };
    if (v < 26 && s.face === 0) for (const [hw, depth] of DOOR) cut(doorway(s.lat, v, hw), depth, 'door');
    else if (v < SILL) {
      if (s.face === 0) cut(hypot(s.lat, v - ROSE.v) - ROSE.r, 1.6, 'rose');
      else for (const [c, hw, v0, v1] of LANCETS) cut(arched(s.lat, v, c, hw, v0, v1), 1.8, 'glass');
      // A hood of dressed stone stands proud over each.
      if (s.kind !== 'door' && s.open > 0 && s.open < 2.4 && (s.kind === 'rose' || v > 27)) d = min(d, max(abs(s.open - 1.2) - 1.1, -s.dep - 0.9, s.dep - 1));
    } else if (v > BELFRY) {
      cut(arched(s.lat, v, 0, 8.2, BELFRY + 1.6, 60), 9, 'bell');
      d = max(d, -max(m - 10.6, BELFRY + 0.8 - v, v - EAVES + 1));
      const f = fallen(x, v, z);
      if (f > -0.8 && f < s.open) Object.assign(s, { open: f, kind: 'gone' });
      d = max(d, -f);
    }
    s.d = d;
    return s;
  };
  return { tag: 'stone', hard: true, read, d: (x, v, w) => read(x, v, w).d };
}
const TALL = 47;
const spireR = (v) => 13.4 * (1 - (v - TOP) / TALL);
const eight = (x, z) => max(abs(x), abs(z), (abs(x) + abs(z)) * 0.7071);
/** The spire: eight slated sides, broken off on a slant, hollow where it is broken. */
function spire() {
  const brk = (x, z) => BREAK - 4 + 7 * hash3(floor((x + 40) / 2.6), floor((z + 40) / 2.6), 1, 823) + x * 0.5 - z * 0.5;
  return {
    tag: 'slate', hard: true,
    d(x, v, w) {
      const z = w - MID;
      const o = eight(x, z);
      const R = spireR(v);
      return max(o - R - 0.8 * (1 - frac((v - TOP) / 3.4)), TOP - 0.4 - v, v - brk(x, z), v > 74 ? R - 2.2 - o : -9);
    },
  };
}
/** A point on a face of the tower, `out` proud of it; and the way out. */
const onFace = (face, lat, v, out = 0) => {
  const h = halfAt(v) + out;
  return [[lat, v, h + MID], [h, v, lat + MID], [lat, v, MID - h], [-h, v, lat + MID]][face];
};
const OUT = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];

/** Blocks four units high in courses, no two neighbours alike; green where the water runs off a ledge, pale where salt has dried. */
function ashlar(q, s) {
  const v = q.y;
  const { face, lat } = s;
  if (s.kind === 'gone' && s.open > -0.4 && s.open < 1.5) return STONE[hash3(floor(q.x / 2), floor(v / 2), floor(q.z / 2), 824) > 0.5 ? 6 : 5];
  if ((v > SILL + 0.4 && v < 42.4) || v > EAVES + 0.2) return toneAt(STONE, 0.66 + q.ny * 0.2 - q.crease * 0.2);
  const row = floor((v + 40) / 3.9);
  const quoin = abs(lat) > 10.6;
  const off = lat + (row % 2 ? 3.7 : 0) + 40;
  if (frac((v + 40) / 3.9) < 0.18 || (!quoin && frac(off / 7.4) < 0.1)) return STONE[1];
  const ledge = v > BELFRY ? EAVES : v > 5.4 ? SILL : 4;
  const run = hash3(floor((lat + 40) / 1.5), face, 3, 825);
  if (run > 0.72 && ledge - v < (run - 0.7) * 62) return WEED[run > 0.9 ? 1 : 0];
  return toneAt(STONE, (quoin ? 0.6 : 0.44) + (hash3(quoin ? 3 : floor(off / 7.4), row, face, 826) - 0.5) * 0.3 + v * 0.0014 + q.ny * 0.14);
}
/** The rose: eight petals of light round a heart, and a small light between each two at the rim. */
function rose(x, v) {
  const r = hypot(x, v);
  const a = atan2(x, v) / (PI / 4);
  const p = abs(a - round(a)) * (PI / 4) * r;
  const between = abs(a - floor(a) - 0.5) * (PI / 4) * r;
  if (r < 1.5) return SEA[4];
  if (r < 2.3) return STONE[5];
  if (hypot(between, r - 5.6) < 0.62) return SEA[3];
  return p < min(1.15, (r - 1.9) * 0.62, (6.3 - r) * 1.1) ? SEA[r < 4 ? 3 : 2] : STONE[5];
}
/** Leaded lights: brightest at the sill, where whatever burns in there burns, with bars across. */
function leaded(lat, v, [c, , v0, v1]) {
  if (frac((v - v0) / 4.4) < 0.17 || abs(lat - c) < 0.38) return 0x0a1a18;
  const pane = hash3(floor((v - v0) / 4.4), lat > c ? 1 : 0, round(c), 827);
  return SEA[max(0, min(4, round(3.7 - ((v - v0) / (v1 - v0)) * 2.9 + (pane - 0.5) * 1.2)))];
}
function towerPaint(q) {
  const on = flotsam(q);
  if (on !== undefined) return on;
  if (q.d > 0) return 0;
  const { x, y: v, tag } = q;
  const z = q.z - MID;
  if (tag === 'slate') {
    const row = floor((v - TOP) / 3.4);
    // Lead gone green over every edge.
    if (abs(abs(x) - abs(z) * 0.4142) < 0.85 || abs(abs(z) - abs(x) * 0.4142) < 0.85) return toneAt(VERDI, 0.4 + q.ny * 0.4);
    if (v > 74 && eight(x, z) < spireR(v) - 1.4) return TIMBER[0];
    const c = (abs(x) > abs(z) ? z : x) / 3.4 + (row % 2) * 0.5;
    return frac((v - TOP) / 3.4) < 0.2 ? SLATE[0] : SLATE[1 + floor(hash3(floor(c), row, 1, 828) * 3.2)];
  }
  if (tag === 'trim') return toneAt(STONE, clamp01(0.6 + q.ny * 0.26 + q.nz * 0.05 - q.crease * 0.26));
  if (tag === 'timber') return toneAt(TIMBER, clamp01(0.55 + q.ny * 0.34 - q.crease * 0.2));
  if (tag === 'gilt') return brass(q, 0.1);
  if (tag === 'lit') return SEA[3];
  if (tag === 'polyp') return q.shape.along(x, v, q.z) > 0.62 ? SEA[3] : VERDI[1];
  const s = q.shape.read(x, v, q.z);
  if (s.open < 0) {
    if (s.kind === 'rose' && s.dep > 1) return rose(s.lat, v - ROSE.v);
    if (s.kind === 'glass' && s.dep > 1.1) return leaded(s.lat, v, LANCETS[s.lat < 0 ? 0 : 1]);
    if (s.kind === 'door') return s.dep > 4 ? 0x06090a : toneAt(STONE, 0.34 + q.ny * 0.1 + (frac(v / 3.6) < 0.2 ? -0.2 : 0));
  }
  if (v > BELFRY && s.dep > 1.4 && s.kind !== 'gone') return q.ny > 0.5 && v < BELFRY + 2.4 ? SEA[hypot(x, z) < 6 ? 2 : 0] : STONE[2];
  // Dressed stones round every opening.
  if (s.open > 0 && s.open < 2.4 && s.kind !== 'gone' && (s.kind !== 'glass' || s.open < 1.5 || v > 27)) return s.kind !== 'rose' && frac(v / 3.1) < 0.2 ? STONE[2] : STONE[q.ny > 0.3 ? 7 : 6];
  return ashlar(q, s);
}

/** A sea beast at the corner of the eaves, that spouts what runs off the roof. */
const gargoyle = (s) => {
  const at = (r, v) => [s * r * 0.7071 * 1.4142, v, MID + r];
  return [path('trim', [at(13, 60.4), at(17.4, 61.6), at(20.2, 60.8)], 2.4, 1.6, { hard: true }), ell('trim', at(20.4, 61.4), [2, 1.7, 2], { hard: true }), path('trim', [at(20.6, 60), at(22.4, 58.8)], 1, 0.7, { hard: true }), horn('trim', at(18.8, 63), [-s, 1.2, -1], 4, 1.1), ell('lit', [s * 21.6, 62.4, MID + 19.6], 0.75, { hard: true }), ell('lit', [s * 19.6, 62.4, MID + 21.6], 0.75, { hard: true })];
};
/** A pinnacle on a corner: a square shaft, a spike with buds of stone up its edges. */
const pinnacle = (sx, sz, tall) => {
  const [x, z] = [sx * 13.8, MID + sz * 13.8];
  return [slab('trim', [x, 67.6, z], [2.5, 3, 2.5], 0.3), slab('trim', [x, 71, z], [3, 0.7, 3], 0.2), path('trim', [[x, 71, z], [x, 71 + tall, z]], 2.2, 0.45, { hard: true }), ell('trim', [x, 71.6 + tall, z], [1.1, 1.3, 1.1], { hard: true }),
    ...[0.3, 0.6].flatMap((t) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => horn('trim', [x + a * 1.5 * (1 - t * 0.7), 71 + tall * t, z + b * 1.5 * (1 - t * 0.7)], [a, 1, b], 1.9, 0.75)))];
};
/** A dormer in the foot of the spire, lit. */
const dormer = (f) => {
  const [nx, , nz] = OUT[f];
  const at = (r, v, l = 0) => [nx * r + nz * l, v, MID + nz * r + nx * l];
  return [slab('trim', at(10.4, 70), [nx ? 2.6 : 2.6, 4, nz ? 2.6 : 2.6], 0.3), horn('trim', at(11.2, 73.6), [0, 1, 0], 5, 2.7), ell('lit', at(12.2, 70), [nx ? 1.3 : 1.35, 2.5, nz ? 1.3 : 1.35], { hard: true })];
};
const tower = () => carveForm({
  K: 1.36, box: [-25, 25, FOOT, 109, -41, 10], blend: 0.6, core: STONE[1], skin: 1,
  shapes: [
    masonry(), spire(), gargoyle(1), gargoyle(-1), pinnacle(1, 1, 11), pinnacle(-1, 1, 13), pinnacle(-1, -1, 12), ...[0, 1, 2, 3].map(dormer),
    // What is left of the spire's timbers, and its weathervane, a fish, bent over.
    ...[[1, 1, 103], [-1, 1, 98], [1, -1, 95], [-1, -1, 101]].map(([a, b, top]) => path('timber', [[a * 5.4, 76, MID + b * 5.4], [a * 5 * (1 - (top - TOP) / 52), top, MID + b * 5 * (1 - (top - TOP) / 52)]], 1.2, 0.95, { hard: true })),
    path('timber', [[4.4, 90, MID + 4], [-4.4, 89, MID + 4]], 1, 1, { hard: true }), path('timber', [[3.6, 93, MID + 3.4], [3.8, 92, MID - 4]], 1, 1, { hard: true }),
    path('iron', [[0, 84, MID], [0.4, 97, MID], [4, 104, MID + 1]], 0.95, 0.7, { hard: true }), ell('gilt', [7.4, 104.4, MID + 1.2], [5, 2.2, 0.95], { hard: true, rot: [0, 0, -0.4] }), horn('gilt', [3.4, 106, MID + 1.2], [-1, 1.1, 0], 4.6, 1.2), horn('gilt', [3.4, 105.8, MID + 1.2], [-1, -0.7, 0], 4.2, 1.2), horn('gilt', [6.8, 106.2, MID + 1.2], [-0.5, 1, 0], 3, 1),
    // Columns in the belfry's arches, all but where the corner is down.
    ...[0, 1, 2, 3].flatMap((f) => both((s) => ((f === 1 && s < 0) || (f === 2 && s > 0) ? [] : [path('trim', [onFace(f, s * 8.6, 45, -0.8), onFace(f, s * 8.6, 53, -0.8)], 1.1, 1.1, { hard: true }), ell('trim', onFace(f, s * 8.6, 53.4, -0.8), [1.7, 0.9, 1.7], { hard: true })]))),
    // The bracket its anchor hangs from.
    path('iron', [[15, 41, -12], [20.4, 41.4, -12]], 1.1, 1, { hard: true }), path('iron', [[15, 36.4, -12], [19.4, 40.6, -12]], 0.8, 0.8, { hard: true }), hoop('iron', [20.4, 40.4, -12], 1.3, 0.5, 'x'),
    ...[[1, -11, 6.4, 2.4], [1, -8.4, 3.4, 1.9], [1, 10.4, 8, 2], [1, 12.6, 5.4, 2.4], [1, 9.4, 3, 1.7], [2, -9, 6, 2.6], [2, -6.4, 3.6, 2], [2, 11, 9, 2.2], [2, 2, 4.6, 2], [3, 9, 6, 2.4], [3, 11.6, 9.6, 1.9], [3, -10, 4, 2.4], [3, -12.4, 7, 1.8], [0, -14.4, 8, 2], [0, 14.6, 5, 2.4], [0, 13.6, 11.4, 1.7]].map(([f, lat, v, r]) => barnacle(onFace(f, lat, v, abs(lat) > 10.8 ? 1.6 : 0), OUT[f], r)),
    ...star(onFace(1, 0, 20, 0.4), [0, 0, 1], [0, 1, 0], 4.4, 0.3), ...star(onFace(3, 1, 8, 0.4), [0, 0, 1], [0, 1, 0], 4, 0.9), ...star(onFace(0, 13.6, 24.4, 2), [1, 0, 0], [0, 1, 0], 3.6, 0.2),
    ...reef([-14.4, 42.4, MID + 14.6], [-0.3, 1, 0.3], 9), ...reef([15.4, 42.4, MID - 9], [0.4, 1, 0], 8),
    ...[[-15.4, 5.4, MID + 15.4, 5], [-17, 5, MID + 13.4, 4], [-14.4, 5, MID + 17, 3.6], [16.4, 14.6, MID + 14, 4.4], [15, 14.6, MID + 16.4, 3.4], [-16, 14.4, MID - 14, 4.6]].map(([x, v, z, len]) => horn('polyp', [x, v, z], [sign(x) * 0.4, 1, sign(z - MID) * 0.4], len, 1.1)),
    ...[[2, -12, 42, 17], [2, -3, 42, 9], [2, 8, 42, 14], [1, 10, 42, 12], [3, 10, 42, 10], [2, -9, 64, 13], [3, -10, 64, 15], [0, 11, 64, 11]].map(([f, lat, v, len]) => weed([onFace(f, lat, v, 0.7), onFace(f, lat + 0.6, v - len * 0.5, 1.4), onFace(f, lat - 0.5, v - len, 0.9)], 1.7)),
  ].flat(),
  paint: towerPaint,
});
const sign = (v) => (v < 0 ? -1 : 1);

/** The great bell, hung plumb however the tower leans: green, with the old metal bright where it has been rung. */
const BELL_LINE = [[0, 1.4], [0.6, 3], [1.8, 4], [3.6, 4.4], [7.4, 4.8], [10, 5.6], [12, 6.8], [13.6, 7.9], [14.2, 7.7]];
export const BELL_LONG = 16;
const bell = () => carveForm({
  K: 1.75, box: [-11, 11, -BELL_LONG - 0.6, 3.4, -9, 9], blend: 0.5, core: VERDI[0], skin: 0.8,
  shapes: [
    lathe('cast', [0, -1.8, 0], BELL_LINE, 'y', { wall: 1.3 }), hoop('band', [0, -14.6, 0], 7.3, 0.85, 'y'), hoop('band', [0, -5.4, 0], 4.5, 0.55, 'y'), hoop('band', [0, -11, 0], 5.6, 0.5, 'y'),
    ...both((s) => hoop('band', [s * 1.4, -1, 0], 1.5, 0.6, 'x')), slab('timber', [0, 0.8, 0], [10.4, 1.5, 1.7], 0.3), ...both((s) => slab('iron', [s * 3.2, 0.8, 0], [0.9, 1.9, 2.1], 0.2)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'iron') return flotsam(q);
    if (q.tag === 'timber') return toneAt(TIMBER, clamp01(0.55 + q.ny * 0.34));
    const down = -1.8 - q.y;
    const a = atan2(q.x, q.z);
    if (q.tag === 'band' || down > 12.6) return brass(q, 0.06);
    // Letters round its waist, and a cross on either side.
    if (down > 6 && down < 8 && frac(a * 3.4) < 0.55 && hash3(floor(a * 3.4), 1, 1, 831) > 0.2) return BRASS[3];
    return toneAt(VERDI, clamp01(0.42 + q.ny * 0.3 - q.crease * 0.2 + (hash3(floor((a + 4) * 3.4), 2, 1, 832) - 0.5) * 0.4));
  },
});
/** Its clapper: a lump of whatever burns under the sea, in an iron cage. */
const clapper = () => carveForm({
  K: 1.75, box: [-3.2, 3.2, -14, 1, -3.2, 3.2], blend: 0.3, core: IRON[0], skin: 0.6,
  shapes: [path('iron', [[0, 0, 0], [0, -7.4, 0]], 0.7, 0.8, { hard: true }), ell('coal', [0, -10.4, 0], 2.1, { hard: true }), hoop('iron', [0, -10.4, 0], 2.3, 0.45, 'x'), hoop('iron', [0, -10.4, 0], 2.3, 0.45, 'z')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coal' ? SEA[q.y > -10 ? 4 : 3] : flotsam(q)),
});

/* ------------------------------------------------------------ what hangs from it ------------------------------------------------------------ */

/** Two links of the anchor's chain. */
const chainLink = (long, r, k = K) => () => carveForm({
  K: k, box: [-r * 2, r * 2, -long - r, r, -r * 2, r * 2], core: IRON[0],
  shapes: [hoop('iron', [0, -long * 0.25, 0], long * 0.27, r * 0.5, 'x'), hoop('iron', [0, -long * 0.75, 0], long * 0.27, r * 0.5, 'z')],
  paint: (q) => flotsam(q),
});
/** An anchor, its ring at the origin. */
const anchor = () => carveForm({
  K, box: [-9, 9, -22, 1.4, -11, 11], core: IRON[0], skin: 1,
  shapes: [
    hoop('iron', [0, -1.6, 0], 1.7, 0.65, 'x'), path('iron', [[0, -3, 0], [0, -18.6, 0]], 1.35, 1.6, { hard: true }), path('iron', [[-7, -5.6, 0], [7, -5.6, 0]], 1, 1, { hard: true }), both((s) => ell('iron', [s * 7.2, -5.6, 0], 1.5, { hard: true })),
    both((s) => [path('iron', [[0, -18.8, 0], [0, -18, s * 4.8], [0, -14.6, s * 8.4], [0, -11.4, s * 9.4]], 1.6, 0.9, { hard: true }), ell('iron', [0, -12.8, s * 8.2], [1, 2.9, 2.2], { hard: true, rot: [s * 0.5, 0, 0] })]),
    weed([[0.8, -17, 2], [1.8, -19, 2.4], [1.6, -21.4, 2]], 1.1), barnacle([1.4, -10, 0], [1, 0, 0], 1.3), barnacle([1.4, -13, 0.4], [1, 0, 0.2], 1),
  ].flat(),
  paint: (q) => flotsam(q),
});
/** A curtain of kelp, `n` strands of it, hanging from the origin across x. */
const kelp = (n, long, seed) => () => carveForm({
  K, box: [-n * 1.7 - 2, n * 1.7 + 2, -long - 2.4, 1.6, -3, 4], core: WEED[0], skin: 0.8,
  shapes: Array.from({ length: n }, (_, i) => {
    const [x, len] = [(i - (n - 1) / 2) * 3.2, long * (0.55 + 0.45 * hash3(i, seed, 1, 841))];
    return Object.assign(path('kelp', [[x, 0.6, 0], [x + 0.5, -len * 0.4, 1.1], [x - 0.4, -len * 0.75, 0.3], [x + 0.2, -len, 0.9]], 1.75, 0.6, { hard: true, flat: 1.1 }), { n: len });
  }),
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    return toneAt(WEED, clamp01(0.24 + t * 0.5 + (tri(t * q.shape.n * 0.14) > 0.6 ? 0.2 : 0)));
  },
});

let form = null;
export function wardenForm() {
  form ||= joinForms([], 0.05, [
    ['chest', chest], ['head', head], ['eyeL', eye, { twin: 'eyeR' }], ['feelerL', feeler, { twin: 'feelerR' }], ['lipL', lip, { twin: 'lipR' }],
    ['armL', arm(0)], ['armR', arm(1)], ['handL', crusher], ['fingerL', thumb], ['handR', cutter], ['fingerR', blade],
    ...WARDEN.legs.flatMap(({ upper, lower }, i) => [[`thighL${i}`, thigh(upper, i), { twin: `thighR${i}` }], [`shinL${i}`, shin(lower), { twin: `shinR${i}` }]]),
    ['nail', spike], ['tower', tower, { angle: -WARDEN.lean }], ['bell', bell], ['clapper', clapper],
    ['link', chainLink(WARDEN.link, 1.7)], ['anchor', anchor], ['fetter', chainLink(WARDEN.fetter, 1.3, 1.6)], ['kelp0', kelp(4, 21, 1)], ['kelp1', kelp(5, 17, 2)], ['kelp2', kelp(4, 19, 3)],
  ]);
  return form;
}
