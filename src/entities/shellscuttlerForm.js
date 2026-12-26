import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, sleeves, toneAt } from './giantForm.js';
import { BONE, BRASS, CLAY, CRAB, LAMP, SEA, SLIP, SOFT, barnacle, bone, brass, clay, copper, flotsam, frac, reef, shell, skin, star, thorn, tri, weed } from './belfryPaint.js';

/**
 * The Shellscuttler, carved in pieces: a hermit crab the size of a big dog, in crimson and bone, with one great crusher of a
 * claw, one long cutting claw, six stilt legs that end in nails, and eyes on stalks. What it lives in is whatever the sea
 * brought down: a ship's stern lantern that still burns, a diver's helmet with the light behind its glass, a wine jar with an
 * octopus painted on it. Something trails from each: a broken chain, an air hose, a rope with a net float on it.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. The crab is carved where it stands over the ground; its legs
 * hanging straight down from the hip, their outer side towards +z; and each shell square to itself from its mouth, then
 * leaned back (src/entities/shellscuttler.js).
 */
const { abs, atan2, cos, hypot, max, min, round, sin, PI } = Math;

export const SCUTTLER_SHELLS = ['lantern', 'helmet', 'jar'];
/** Where the joints are, over the ground, and the legs, from the front: hip, which way it points (from straight ahead), how far out it stands, and its bones. */
export const SCUTTLER = {
  body: [0, 7.4, 1], home: [0, 9.2, 1.6], chest: [0, 7.4, 3.4], head: [0, 7.6, 9], eye: [1.9, 9.6, 9.2], feeler: [1, 8, 10.6], lip: [1.1, 6.2, 10.4],
  arm: [[3.7, 6.2, 8], [-3.5, 6.2, 8]], elbow: [[7.4, 6.4, 11.4], [-6.8, 6.2, 11.6]], finger: [[7.8, 8.6, 18], [-6.4, 7.6, 18.6]],
  legs: [
    { hip: [4, 6.4, 6.4], out: 0.86, stand: 10, upper: 8.4, lower: 8.8 },
    { hip: [4.5, 6.4, 3.4], out: 1.5, stand: 10.6, upper: 8.8, lower: 9.2 },
    { hip: [4.1, 6.4, 0.4], out: 2.16, stand: 10.4, upper: 8.8, lower: 9.4 },
  ],
  /** How much higher it stands than it is carved. */
  up: 1.6,
  /** How high the ankle is off the ground: a nail's length. */
  sole: 3.2,
  /** How far each shell leans, in radians (back, from its own upright), and where what trails from it is tied, on the leaned shell. */
  homes: {
    lantern: { lean: -0.36, tie: [5.6, 7, -9.6], links: 3, long: 2.7 },
    helmet: { lean: -0.44, tie: [-5.6, 1.6, -10.4], links: 3, long: 3 },
    jar: { lean: 0.3, tie: [7.9, 2.4, -3.6], links: 3, long: 2.6 },
  },
};
const K = 2;

/* ------------------------------------------------------------ the crab ------------------------------------------------------------ */

/** The shield over its back: a heart, with a groove across it, a rim of bone and thorns along the front. */
const chest = () => carveEven({
  K, pivot: SCUTTLER.chest, box: [-7, 7, 2.6, 13.6, -6, 13], blend: 1, core: CRAB[0], skin: 0.7,
  shapes: [
    { ...ell('shield', [0, 8, 5], [5.6, 3.4, 5.4], { hard: true }), d: heart },
    ell('under', [0, 6, 5], [4.3, 2.8, 5]),
    sleeves('soft', [[0, 7.6, 1], [0, 9.2, -4]], 4.1, 3.4, 3, 0.4),
    horn('spine', [0, 9.6, 9], [0, 0.34, 1], 3.2, 1.1),
    pair(horn('spine', [2.6, 9.5, 8.8], [0.4, 0.4, 1], 2.4, 0.9)), pair(horn('spine', [4.6, 8.7, 7.2], [0.9, 0.4, 0.7], 2.8, 0.95)), pair(horn('spine', [5.4, 8.4, 4.2], [1, 0.4, 0], 2.2, 0.85)),
    ...SCUTTLER.legs.map(({ hip: [x, y, z] }) => pair(ell('skin', [x - 0.5, y - 0.2, z], [1.8, 1.7, 1.6], { hard: true }))),
    pair(ell('skin', [3.5, 6.2, 8], [1.7, 1.7, 1.6], { hard: true })),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'spine') return thorn(q);
    if (tag === 'skin') return skin(q);
    if (tag === 'soft') return q.d > 0 ? 0 : tri(q.shape.along(x, y, z) * 3) < 0.3 ? SOFT[0] : SOFT[q.ny > 0.3 ? 2 : 1];
    if (tag === 'under') return bone(q, -0.16);
    if (q.d > 0) return 0;
    if (y < 7.5) return y < 6.9 ? BONE[2] : BONE[3];
    if (y < 8) return CRAB[1];
    // The groove that crosses it, and freckles of bone behind.
    if (abs(z - 4.6 - x * x * 0.09) < 0.34) return CRAB[1];
    if (z < 4 && [[1.4, 2.2], [3.2, 1.2], [2, 0]].some(([a, b]) => hypot(abs(x) - a, z - b) < 0.5)) return BONE[3];
    return shell(q, 0.04);
  },
});
const oval = ell('shield', [0, 8, 5], [5.6, 3.4, 5.4]);
function heart(x, y, z) {
  return max(oval.d(x, y, z) - 0.5 * max(0, 1 - abs(y - 7.6) / 0.8) - 0.4 * max(0, 1 - hypot(abs(x) - 2.4, z - 3) / 2.6), 6.7 - y);
}

/** Its face, under the front of the shield: a dark mask with two pale cheeks. */
const head = () => carveEven({
  K, pivot: SCUTTLER.head, box: [-5, 5, 3.6, 11, 6.4, 12.6], blend: 0.6, core: CRAB[0], skin: 0.7,
  shapes: [
    ell('face', [0, 7.4, 9], [2.8, 2.1, 2]), pair(ell('cheek', [2.3, 6.6, 9.3], [1.4, 1.6, 1.4], { hard: true })), pair(ell('ring', [1.9, 9, 9.2], [1.25, 0.9, 1.25], { hard: true })),
    pair(ell('ring', [1, 7.9, 10.6], [0.8, 0.8, 0.8], { hard: true })), pair(horn('spine', [3.2, 6.4, 9.8], [0.7, -0.1, 1], 1.9, 0.7)),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.3);
    if (q.tag === 'cheek') return bone(q);
    if (q.tag === 'ring') return skin(q);
    return q.d > 0 ? 0 : q.y < 6.6 ? CRAB[1] : shell(q);
  },
});
/** A stalk, banded, and the eye on it: a lamp with a black bar across, under a lid that slants in. The left one. */
const EYE = [2.7, 14.6, 10.4];
const eye = () => carveForm({
  K: 2.5, pivot: SCUTTLER.eye, box: [0, 5.4, 8.8, 17.6, 7.6, 13.2], blend: 0.3, core: CRAB[0], skin: 0.6,
  shapes: [
    path('stalk', [SCUTTLER.eye, [2.3, 11.6, 9.6], [2.6, 13.4, 10]], 0.95, 0.8, { hard: true }),
    ell('eye', EYE, [1.75, 1.75, 1.75], { hard: true }),
    less({ ...ell('lid', EYE, [2.2, 2.2, 2.2], { hard: true }) }, { d: (x, y, z) => (y - EYE[1]) * 0.9 - (z - EYE[2]) * 0.6 - (x - EYE[0]) * 0.4 - 0.55 }),
    horn('spine', [EYE[0] + 0.4, EYE[1] + 1.8, EYE[2] - 0.8], [0.3, 1, -0.5], 1.9, 0.62),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const [x, y, z] = [q.x - EYE[0], q.y - EYE[1], q.z - EYE[2]];
    if (q.tag === 'stalk') return tri(q.shape.along(q.x, q.y, q.z) * 2.4) < 0.36 ? BONE[3] : shell(q, 0.06);
    if (q.tag === 'spine') return thorn(q, 0.2);
    if (q.tag === 'lid') return shell(q, 0.02);
    if (z < -0.6) return CRAB[1];
    if (abs(y + x * 0.1) < 0.36 && abs(x) < 1.3) return 0x050303;
    const r = hypot(x, y);
    return LAMP[r > 1.45 ? 0 : r > 1 ? 1 : y > 0 ? 3 : 2];
  },
});
const WHIP = [SCUTTLER.feeler, [2.4, 10.4, 14], [4.8, 13, 17.6], [8.4, 14, 20.4]];
const feeler = () => carveForm({
  K, pivot: SCUTTLER.feeler, box: [0, 9.6, 6.8, 15.2, 9.6, 21.4], blend: 0.2, core: CRAB[2],
  shapes: [path('feeler', WHIP, 0.62, 0.3, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.72 ? BONE[3] : tri(q.shape.along(q.x, q.y, q.z) * 3.2) < 0.2 ? BONE[2] : CRAB[3]),
});
/** One of the two little legs beside its mouth, bent like a knee, that never stop working. */
const lip = () => carveForm({
  K, pivot: SCUTTLER.lip, box: [-0.4, 3.4, 2, 7.4, 9.4, 13.4], blend: 0.2, core: BONE[1],
  shapes: [path('lip', [SCUTTLER.lip, [2, 4.8, 11.8], [1, 3, 12.2]], 0.95, 0.45, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.5 ? BONE[q.ny > 0 ? 4 : 3] : shell(q, 0.1)),
});

/** The arm from its shoulder to the elbow, `i` 0 the left. */
const arm = (i) => () => {
  const [a, b] = [SCUTTLER.arm[i], SCUTTLER.elbow[i]];
  const s = i ? -1 : 1;
  const r = i ? 1.35 : 1.75;
  return carveForm({
    K, pivot: a, box: [min(a[0], b[0]) - 2.4, max(a[0], b[0]) + 2.4, 2.8, 11, 5.8, 14.2], blend: 0.4, core: CRAB[0], skin: 0.7,
    shapes: [path('arm', [a, b], r * 0.8, r, {}), ell('cuff', b, [r * 1.12, r * 1.12, r * 1.05], { hard: true }), horn('spine', [b[0] - s * 0.6, b[1] + r, b[2] - 0.6], [s * 0.1, 1, 0.2], 2, 0.72), horn('spine', [(a[0] + b[0]) / 2, a[1] + r, (a[2] + b[2]) / 2], [0, 1, 0.2], 1.6, 0.62)],
    paint(q) {
      if (q.tag === 'spine') return thorn(q, 0.3);
      if (q.tag === 'cuff') return q.crease > 0.6 ? CRAB[1] : bone(q);
      return q.shape.along?.(q.x, q.y, q.z) < 0.2 ? skin(q) : shell(q, 0.04);
    },
  });
};
/** Along a finger: crimson at the knuckle, a dark line, then bone polished with use. */
const nail = (q, from = 0.3) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  return t < from ? shell(q, 0.06) : t < from + 0.07 ? CRAB[1] : toneAt(BONE, clamp01(0.34 + (t - from) * 0.6 + q.ny * 0.24 - q.crease * 0.2));
};
const warts = [[9.6, 10.4, 13.6], [11.7, 8.7, 14.4], [12.4, 6.6, 13.6], [12.2, 6.2, 16.6], [10.4, 9.8, 16.8], [11.8, 8.2, 17.6], [6.4, 10.4, 16]];
/** The crusher: a boxing glove of a hand, all warts, and the lower of its two fingers, with a mill of teeth on it. */
const crusher = () => carveForm({
  K, pivot: SCUTTLER.elbow[0], box: [3, 14, 0.4, 14.4, 9.6, 27.2], blend: 0.9, core: CRAB[0], skin: 0.8,
  shapes: [
    ell('palm', [8.3, 6.5, 15.2], [4.4, 4.7, 5]), ell('palm', [7.8, 5, 18.6], [3.1, 2.6, 3]),
    path('finger', [[7.8, 4.2, 18.2], [7.1, 3.2, 21.6], [5.8, 5, 25.4]], 2.4, 0.66, { hard: true }),
    ...[0, 1, 2].map((i) => ell('tooth', [7.3 - i * 0.4, 5.4 - i * 0.1, 19.9 + i * 1.35], [0.85, 0.7, 0.75], { hard: true })),
    ...warts.map((p) => ell('wart', p, 0.72, { hard: true })),
    ...[0, 1, 2].map((i) => horn('spine', [7.6 - i * 0.1, 10.7 - i * 0.1, 12.8 + i * 1.9], [-0.3, 1, 0.1], 2.2, 0.84)),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.2);
    if (q.tag === 'wart') return q.d > 0 ? 0 : BONE[q.ny > 0 ? 4 : 3];
    if (q.tag === 'tooth') return q.d > 0 ? 0 : BONE[q.ny > 0.2 ? 4 : 2];
    if (q.tag === 'finger') return nail(q, 0.34);
    if (q.y < 3.6) return bone(q, -0.06);
    return shell(q, 0.05);
  },
});
const thumb = () => carveForm({
  K, pivot: SCUTTLER.finger[0], box: [3, 11.6, 4, 14.6, 15.6, 27.6], blend: 0.4, core: CRAB[0], skin: 0.8,
  shapes: [
    ell('hinge', SCUTTLER.finger[0], [1.9, 1.7, 1.6], { hard: true }), path('finger', [[7.9, 9, 18.6], [7.5, 10.4, 21.8], [6.4, 8.2, 25.2], [5.9, 6.4, 26]], 2.2, 0.54, { hard: true }),
    ...[0, 1].map((i) => ell('tooth', [7.2 - i * 0.4, 7.9 - i * 0.2, 20.8 + i * 1.4], [0.8, 0.7, 0.7], { hard: true })), horn('spine', [7.8, 10.9, 19.6], [0, 1, -0.2], 1.8, 0.66),
  ],
  paint: (q) => (q.tag === 'spine' ? thorn(q, 0.2) : q.tag === 'tooth' ? (q.d > 0 ? 0 : BONE[q.ny < -0.2 ? 3 : 2]) : q.tag === 'hinge' ? skin(q) : nail(q, 0.36)),
});
/** The cutter: a long narrow hand, and a pair of shears with a saw's edge. */
const cutter = () => carveForm({
  K, pivot: SCUTTLER.elbow[1], box: [-10.4, -2.6, 1.6, 11.4, 10.2, 28], blend: 0.8, core: CRAB[0], skin: 0.7,
  shapes: [
    ell('palm', [-6.9, 6.1, 15], [2.4, 2.8, 4.4]), path('finger', [[-6.7, 4.8, 17.6], [-6.4, 4, 22], [-5, 5, 26.4]], 1.5, 0.36, { hard: true }),
    ...[0, 1, 2, 3].map((i) => ell('tooth', [-6.4 + i * 0.26, 5 - (i === 1 || i === 2 ? 0.2 : 0), 19.6 + i * 1.4], [0.5, 0.6, 0.5], { hard: true })),
    ...[0, 1, 2].map((i) => horn('spine', [-7.6, 8.4 - i * 0.1, 12.8 + i * 1.8], [-0.3, 1, 0.1], 1.7, 0.62)),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.2);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : BONE[3];
    if (q.tag === 'finger') return nail(q, 0.3);
    return q.y < 4.2 ? bone(q, -0.06) : shell(q, 0.05);
  },
});
const blade = () => carveForm({
  K, pivot: SCUTTLER.finger[1], box: [-8.8, -3, 4.2, 11.6, 16.8, 28], blend: 0.4, core: CRAB[0], skin: 0.7,
  shapes: [ell('hinge', SCUTTLER.finger[1], [1.2, 1.2, 1.2], { hard: true }), path('finger', [[-6.4, 7.7, 18.8], [-6.2, 8.8, 22], [-5.2, 7.2, 25.6], [-4.8, 5.8, 27]], 1.35, 0.34, { hard: true })],
  paint: (q) => (q.tag === 'hinge' ? skin(q) : nail(q, 0.3)),
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

/** From the hip to the knee: flat, with a crest of thorns along the top and a band of bone above the knee. */
const thigh = (long) => () => carveForm({
  K, box: [-2.2, 2.2, -long - 2, 1.8, -3, 5], blend: 0.4, core: CRAB[0], skin: 0.7,
  shapes: [
    loft('leg', 'y', [[-long, 0, 0, 1, 1.2, 1.1], [-long * 0.78, 0, 0, 1.25, 1.75, 1.45], [-long * 0.4, 0, 0, 1.3, 1.9, 1.5], [0.8, 0, 0, 0.9, 1.1, 1]], { hard: true }),
    ell('knee', [0, -long, 0], [1.2, 1.3, 1.35], { hard: true }), horn('spine', [0, -long + 0.5, 0.9], [0, -0.1, 1], 2.6, 0.9), horn('spine', [0, -long * 0.5, 1.5], [0, -0.5, 1], 1.7, 0.7),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.2);
    const t = -q.y / long;
    if (q.tag === 'knee') return q.y < -long ? skin(q) : bone(q);
    return t < 0.08 ? skin(q) : t > 0.9 ? bone(q) : t > 0.84 ? (q.d > 0 ? 0 : CRAB[1]) : shell(q, 0.06);
  },
});
/** From the knee to the nail. */
const shin = (long) => () => carveForm({
  K, box: [-1.9, 1.9, -long - 1.2, 1.4, -2.4, 4], blend: 0.4, core: CRAB[0], skin: 0.7,
  shapes: [
    loft('leg', 'y', [[-long, 0, 0, 0.85, 0.95, 0.9], [-long * 0.66, 0, 0.3, 1, 1.2, 1.1], [-long * 0.25, 0, 0.35, 1.1, 1.3, 1.15], [0.4, 0, 0, 0.9, 1, 0.9]], { hard: true }),
    horn('spine', [0, -long * 0.34, 1.3], [0, -0.6, 1], 1.7, 0.7),
  ],
  paint(q) {
    if (q.tag === 'spine') return thorn(q, 0.2);
    const t = -q.y / long;
    return t < 0.05 ? skin(q) : t > 0.68 ? bone(q) : t > 0.6 ? (q.d > 0 ? 0 : CRAB[1]) : shell(q, 0.08);
  },
});
/** The nail it stands on, bent out a little and in again at its point. */
const spike = () => carveForm({
  K: 2.4, box: [-1.4, 1.4, -SCUTTLER.sole, 1.4, -1.6, 2.8], blend: 0.2, core: BONE[1],
  shapes: [path('nail', [[0, 0.2, 0], [0, -1.5, 0.9], [0, -SCUTTLER.sole + 0.32, 0.7]], 1.05, 0.34, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : toneAt(BONE, clamp01(0.9 - q.shape.along(q.x, q.y, q.z) * 0.72 + q.ny * 0.1))),
});

/* ------------------------------------------------------------ what it lives in ------------------------------------------------------------ */

/** How far out from its axis a turned thing goes at the height `v`: [height, radius] from the bottom up. */
const profile = (rows) => (v) => {
  for (let i = 1; i < rows.length; i++) if (v <= rows[i][0]) return rows[i - 1][1] + ((rows[i][1] - rows[i - 1][1]) * max(0, v - rows[i - 1][0])) / (rows[i][0] - rows[i - 1][0]);
  return rows[rows.length - 1][1];
};
/** Something turned about an upright axis at `z`; with eight flat sides if `sides` says so. */
function turned(tag, z0, rows, sides = 0) {
  const at = profile(rows);
  const [low, high] = [rows[0][0], rows[rows.length - 1][0]];
  const way = (PI * 2) / (sides || 1);
  return {
    tag, hard: true,
    d(x, y, z) {
      let r = hypot(x, z - z0);
      if (sides) {
        const a = atan2(x, z - z0);
        r *= cos(a - round(a / way) * way);
      }
      return max((r - at(min(high, max(low, y)))) * 0.84, low - y, y - high);
    },
  };
}
/** A ship's stern lantern: eight panes in a brass frame, a stepped roof gone green, a chimney, and the ring it hung by. */
function lantern() {
  const c = -6.6;
  const round8 = (y, R, a) => [sin(a) * R, y, c + cos(a) * R];
  return carveForm({
    K: 1.9, box: [-9, 9, -3.6, 25.4, -15.4, 2.4], blend: 0.4, core: BRASS[0], skin: 0.8,
    shapes: [
      turned('brass', c, [[-3.2, 5], [-2.6, 6.7], [-1.4, 6.8], [-0.6, 6], [0, 6]], 8), turned('pane', c, [[-0.4, 5.3], [10.4, 5.3]], 8),
      turned('brass', c, [[9.8, 5.9], [10.4, 7.2], [11.4, 7.3], [12, 6.7]], 8), turned('roof', c, [[11.8, 6.5], [13.4, 5.4], [14.8, 3.6], [15.8, 2.8]], 8),
      turned('vent', c, [[15.6, 2.3], [18, 2.3]]), turned('brass', c, [[17.6, 3.3], [18.4, 3.2], [19.6, 1.8], [20.6, 0.9]]), hoop('brass', [0, 22.6, c], 1.8, 0.52, 'x'),
      ...Array.from({ length: 8 }, (_, i) => path('brass', [round8(-0.6, 5.75, ((i + 0.5) * PI) / 4), round8(10.2, 5.75, ((i + 0.5) * PI) / 4)], 0.66, 0.66, { hard: true })),
      barnacle(round8(-2, 6.5, 0.9), [0.7, 0.1, 0.6], 1.2), barnacle(round8(-1, 6.3, 1.5), [1, 0.3, 0], 0.9), barnacle(round8(12.6, 5.6, -2.4), [-0.4, 0.9, -0.3], 1.3), barnacle(round8(13.6, 4.6, -1.7), [-0.5, 0.9, 0], 0.9),
      ...star(round8(13.2, 5.6, 0.7), [0.75, 0, -0.62], [-0.35, 0.75, -0.42], 2.8, 0.4),
      weed([round8(12, 6.6, -1.2), round8(10.6, 7.8, -1.2), round8(7, 7, -1.12), round8(3.4, 6.8, -1.26)]), weed([round8(12, 6.6, -1.7), round8(10.6, 7.8, -1.7), round8(6, 7, -1.8)], 0.9), weed([round8(12, 6.6, 2.6), round8(10.6, 7.8, 2.6), round8(5, 7, 2.7), round8(1, 6.6, 2.5)], 0.9),
    ],
    paint(q) {
      const on = flotsam(q);
      if (on !== undefined) return on;
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'roof') return q.crease > 0.7 ? brass(q) : tri(y / 1.3) < 0.24 ? 0x143a34 : copper(q, 0.06);
      if (q.tag === 'vent') return tri((atan2(x, z - c) / PI) * 4) < 0.5 ? SEA[2] : BRASS[1];
      if (q.tag === 'brass') return brass(q, 0.04);
      // A cross-bar on every pane, and behind it a flame that lights the middle of the glass.
      if (abs(y - 6.4) < 0.4) return BRASS[3];
      const a = atan2(x, z - c);
      const off = hypot((a - round(a / (PI / 4)) * (PI / 4)) * 5.4, (y - 3) * (y > 3 ? 0.42 : 0.9));
      return SEA[off < 0.9 ? 4 : off < 1.6 ? 3 : off < 2.5 ? 2 : 1];
    },
  });
}
/** A diver's helmet, tipped back so that its window looks up at whoever stands over it. */
function helmet() {
  const c = [0, 6, -6.4];
  const R = 6.9;
  const side = (s) => [s * (R - 0.3), c[1] + 0.3, c[2] + 0.4];
  const face = [0, c[1] + 0.2, c[2] + R - 0.4];
  return carveForm({
    K: 1.9, box: [-10, 10, -4.2, 17.6, -15.6, 3.4], blend: 0.4, core: BRASS[0], skin: 0.8,
    shapes: [
      ell('copper', c, [R, R + 0.2, R], { hard: true }), turned('collar', c[2], [[-3.6, 6.4], [-3, 7.4], [-1.6, 7.5], [-0.8, 6.4], [1.2, 5.9]]),
      ell('glass', face, [3.4, 3.4, 1.3], { hard: true }), hoop('band', [0, face[1], face[2] + 0.5], 3.8, 0.8, 'z'), ...[-1.3, 1.3].map((x) => path('bar', [[x, face[1] - 3.4, face[2] + 1.5], [x, face[1] + 3.4, face[2] + 1.5]], 0.27, 0.27, { hard: true })), path('bar', [[-3.6, face[1] - 0.2, face[2] + 1.5], [3.6, face[1] - 0.2, face[2] + 1.5]], 0.27, 0.27, { hard: true }),
      ...[1, -1].flatMap((s) => [ell('glass', side(s), [1, 2.2, 2.2], { hard: true }), hoop('band', [side(s)[0] + s * 0.4, side(s)[1], side(s)[2]], 2.6, 0.72, 'x')]),
      ...Array.from({ length: 8 }, (_, i) => ell('bolt', [sin(((i + 0.5) * PI) / 4) * 7.4, -2.3, c[2] + cos(((i + 0.5) * PI) / 4) * 7.4], 0.8, { hard: true })),
      { tag: 'band', hard: true, d: (x, y, z) => max(abs(x) - 0.75, ell('', c, [R + 0.5, R + 0.7, R + 0.5]).d(x, y, z), 3 - y, z - c[2] - 5) },
      path('pipe', [[-3.4, 9, -11.2], [-5.4, 7.4, -13], [-6, 4.8, -13]], 1.25, 1.1, { hard: true }), hoop('band', [-6, 5, -13], 1.2, 0.5, 'y'),
      barnacle([3.4, 11.6, -8], [0.5, 0.8, -0.2], 1.3), barnacle([4.6, 10.4, -9.4], [0.7, 0.6, -0.3], 1), barnacle([2.6, 11.6, -10], [0.3, 0.8, -0.5], 0.9), ...reef([-3.2, 11.6, -7], [-0.4, 1, 0], 4.4),
      weed([[5.6, 9.6, -4], [7.4, 7.8, -3.4], [7.9, 4, -3], [7.8, 0.6, -3.2]]), weed([[1, 12.6, -10], [1.4, 9.4, -13.4], [1.2, 5, -14.2]], 0.9),
    ],
    paint(q) {
      const on = flotsam(q);
      if (on !== undefined) return on;
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'glass') {
        const off = abs(x) > 4 ? hypot(y - c[1], z - c[2]) : hypot(x + 0.5, y - face[1] - 0.6);
        return SEA[off < 1 ? 4 : off < 1.9 ? 3 : off < 2.8 ? 2 : 1];
      }
      if (tag === 'copper') return copper(q);
      if (tag === 'collar') return q.crease > 0.75 ? BRASS[0] : copper(q, 0.1);
      return brass(q, tag === 'bolt' ? 0.14 : 0.04);
    },
  });
}

/** The arms of the octopus on the jar, each a line that curls up at its end: [round the jar, along it]. */
const ARMS = [1, -1].flatMap((s) => [0.5, 1.15, 1.85, 2.6].map((way, i) => {
  const line = [[s * 0.9, -9]];
  let a = way;
  for (let n = 0; n < 17; n++) {
    a += (i % 2 ? -1 : 1) * (n < 6 ? -0.02 : 0.05 * (n - 5));
    const [u, w] = line[line.length - 1];
    line.push([u + s * sin(a) * 1.02, w + cos(a) * 1.02]);
  }
  return line;
}));
/** How far a point is from the nearest arm, less the arm's own width there. */
function inked(u, w) {
  let near = 9;
  for (const line of ARMS) for (let i = 1; i < line.length; i++) {
    const [[a, b], [c, d]] = [line[i - 1], line[i]];
    const [vx, vy] = [c - a, d - b];
    const t = clamp01(((u - a) * vx + (w - b) * vy) / (vx * vx + vy * vy));
    near = min(near, hypot(u - a - vx * t, w - b - vy * t) - 0.86 + (i / line.length) * 0.46);
  }
  return near;
}
/** A wine jar on its side, out of whose neck the crab comes: an octopus in black on the red of the clay, a bite out of the lip. */
function jar() {
  const POT = [[0, 1.5], [1, 2.3], [1.5, 1.7], [3.6, 3.7], [7, 6.4], [10.6, 7.2], [13.8, 6.5], [16.4, 4.8], [18, 4.2], [19.4, 4.3], [20, 5.3], [21.2, 5.3]];
  const c = [0, 0.4, -19.6];
  return carveForm({
    K: 1.9, box: [-10, 10, -7.6, 13, -20.4, 2.4], blend: 0.4, core: CLAY[0], skin: 0.8,
    shapes: [
      less(lathe('clay', c, POT, 'z'), ell('', [3.4, 5, 1.6], [2.4, 2, 1.6])),
      pair(path('grip', [[4, 1.6, -1.4], [7.6, 2.4, -2.2], [8.6, 2.2, -5.4], [6.6, 1.8, -8.6]], 1, 1.1, { hard: true })),
      barnacle([3.6, 5.4, -12.6], [0.5, 0.9, -0.2], 1.3), barnacle([5, 4.6, -10.6], [0.7, 0.7, 0], 1), barnacle([4.4, 3.6, -14.2], [0.6, 0.6, -0.5], 0.9), barnacle([-5.6, -2.8, -8], [-0.9, -0.4, 0], 1.2),
      ...[[-4.6, 5, -13.2, 2.8], [-3.4, 5, -14.8, 2], [-5.8, 3.4, -14.2, 2.2]].map(([x, y, z, len]) => horn('polyp', [x, y, z], [-0.5, 1, -0.3], len, 0.72)),
      weed([[-1, 5.6, -2.4], [-3.4, 5.2, -2.6], [-5.4, 2.4, -2.4], [-5.8, -1.6, -2.2]], 0.95), weed([[6.8, 3, -8.4], [8, 0, -8.8], [7.4, -4, -8.6]], 0.9),
    ],
    paint(q) {
      const on = flotsam(q);
      if (on !== undefined) return on;
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'polyp') {
        const t = q.shape.along(x, y, z);
        return t > 0.62 ? SEA[t > 0.84 ? 4 : 3] : 0x28625a;
      }
      if (tag === 'grip') return clay(q, 0.12);
      if (z > 0.4) return clay(q, 0.2);
      // The neck, between two lines; the octopus on its shoulders; rays round its foot.
      if (z > -4.2) return abs(z + 3.4) < 0.42 || abs(z + 0.2) < 0.4 ? SLIP[0] : clay(q);
      const a = atan2(x, y - c[1]);
      if (z < -16.4) return tri((a / PI) * 7) < 0.5 ? SLIP[0] : clay(q);
      if (abs(z + 15.6) < 0.4) return SLIP[0];
      const [u, w] = [a * 6.9, z];
      const eyes = hypot(abs(u) - 1.35, w + 10);
      if (eyes < 0.95) return eyes < 0.44 ? SLIP[0] : CLAY[4];
      const ink = min(hypot(u / 2.7, (w + 11.6) / 3.1) < 1 ? -1 : 1, inked(u, w));
      return ink < 0 ? SLIP[q.ny > 0.5 ? 1 : 0] : clay(q, 0.04);
    },
  });
}

/* ------------------------------------------------------------ what trails from it ------------------------------------------------------------ */

const LONG = Object.fromEntries(Object.entries(SCUTTLER.homes).map(([k, h]) => [k, h.long]));
/** Two links of a broken mooring chain. */
const chainLink = () => carveForm({
  K, box: [-1.4, 1.4, -LONG.lantern - 0.6, 0.6, -1.4, 1.4], core: 0x141210,
  shapes: [hoop('iron', [0, -0.75, 0], 0.72, 0.36, 'x', { sq: 1 }), hoop('iron', [0, -2.1, 0], 0.72, 0.36, 'z', { sq: 1 })],
  paint: (q) => flotsam(q),
});
/** A length of the air hose, ribbed. */
const hose = (last) => () => carveForm({
  K, box: [-1.5, 1.5, -LONG.helmet - 0.8, 0.8, -1.5, 1.5], core: 0x141210,
  shapes: [sleeves('hose', [[0, 0.2, 0], [0, -LONG.helmet, 0]], 0.82, 0.82, 3, 0.4), ...(last ? [hoop('cuff', [0, -LONG.helmet + 0.2, 0], 0.9, 0.5, 'y')] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? brass(q) : frac(q.shape.along(q.x, q.y, q.z) * 3) > 0.62 ? 0x474038 : 0x2a2622),
});
/** A length of rope; the last has a glass float off a fisherman's net tied into it. */
const line = (last) => () => carveForm({
  K, box: [-2.4, 2.4, -LONG.jar - (last ? 2.4 : 0.6), 0.6, -2.4, 2.4], core: 0x3a2c18,
  shapes: [Object.assign(path('rope', [[0, 0, 0], [0, -LONG.jar, 0]], 0.6, 0.6, { hard: true }), { n: 3 }), ...(last ? [ell('float', [0, -LONG.jar + 0.1, 0], 2, { hard: true }), ell('knot', [0, -LONG.jar + 2.2, 0], [0.95, 0.7, 0.95], { hard: true })] : [])],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'knot') return 0x968046;
    if (q.tag !== 'float') return flotsam(q);
    const a = atan2(q.x, q.z);
    return tri((a / PI) * 2) < 0.2 || abs(q.y + LONG.jar - 0.1) < 0.3 ? 0x68522e : SEA[q.y > -LONG.jar + 0.5 ? 3 : 2];
  },
});

let body = null;
/** The crab itself, which is the same in every shell. */
export function scuttlerForm() {
  if (body) return body;
  body = joinForms([], 0.05, [
    ['chest', chest], ['head', head], ['eyeL', eye, { twin: 'eyeR' }], ['feelerL', feeler, { twin: 'feelerR' }], ['lipL', lip, { twin: 'lipR' }],
    ['armL', arm(0)], ['armR', arm(1)], ['handL', crusher], ['fingerL', thumb], ['handR', cutter], ['fingerR', blade],
    ...SCUTTLER.legs.flatMap(({ upper, lower }, i) => [[`thighL${i}`, thigh(upper), { twin: `thighR${i}` }], [`shinL${i}`, shin(lower), { twin: `shinR${i}` }]]),
    ['nail', spike],
  ]);
  return body;
}
const homes = {};
/** One of the three things it lives in, leaned as it is carried, with the three lengths of what trails from it. */
export function homeForm(kind) {
  return (homes[kind] ||= joinForms([], 0.05, [
    ['home', { lantern, helmet, jar }[kind], { angle: SCUTTLER.homes[kind].lean }],
    ...[0, 1, 2].map((i) => [`trail${i}`, { lantern: chainLink, helmet: hose(i === 2), jar: line(i === 2) }[kind]]),
  ]));
}
