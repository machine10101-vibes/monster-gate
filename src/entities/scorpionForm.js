import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * The Desert Scorpion, carved in pieces: a low shield of a head with its eyes in a knot on top, seven plates over its
 * back, each lapping the next, two arms that end in pincers half as long as the rest of it, eight jointed legs, and a tail
 * of five ridged links with a bulb of venom and a hooked barb at the end. One unit is 0.05 m; +z is the way it faces.
 * A leg hangs from its hip and is carved straight down, its outer side towards +z; the hip is what turns it out from the
 * body (src/entities/scorpion.js). The tail's links run back from their joints, and the arms' forward from theirs.
 */
const { abs, sin } = Math;
const K = 2.2;

const SHELL = [0x2c1a0a, 0x523315, 0x7d5423, 0xa67837, 0xc99b54, 0xe8c583];
const DARK = [0x0e0705, 0x1f100a, 0x371d11, 0x54301b, 0x764a2a, 0x9b6a3e];
const CLAW = [0x140907, 0x2c130c, 0x4c2414, 0x6e3a21, 0x935a36, 0xc49062];
const PALE = [0x5a3d1b, 0x86612f, 0xb18a4b, 0xd3b06e, 0xefd9a0];
const TIP = [0x080404, 0x170b09, 0x301511, 0x5a2a1c];
const VENOM = [0x4c4a0e, 0x838317, 0xbdc22c, 0xe9f06c];
const EYE = [0x030303, 0x0b0a0c, 0x24202a];

/** Where the pieces hang, in units: over the ground for the body, and from what each hangs on for the rest. */
export const SCORP = {
  body: [0, 8.2, 0], back: [0, 0, -5.8], hind: [0, 0, -9.4], tail: [0, 0.4, -7.2], links: [6, 7, 7.4, 8.2, 9.4],
  arm: [4.7, -0.5, 5.2], upper: 6.4, fore: 6.2, thumb: [-1.7, 0, 6.4], mouth: [1.5, -0.7, 6],
  /** Each leg from the front: where its hip is, which way it points (from straight ahead), how far out it stands, and its two bones. */
  legs: [
    { hip: [5.4, -1.7, 3.6], out: 0.8, stand: 11.4, upper: 7.8, lower: 10.6 },
    { hip: [6, -1.7, 1], out: 1.3, stand: 11.8, upper: 8.2, lower: 11 },
    { hip: [6, -1.7, -1.8], out: 1.82, stand: 12.8, upper: 8.8, lower: 12 },
    { hip: [5.3, -1.7, -4.4], out: 2.4, stand: 15, upper: 10.2, lower: 14.2 },
  ],
};

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.46, top: 0.3, fold: 0.42, mottle: 0.1, size: 2.6, seed: 9, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));
/** Chitin: a hard light along whatever is uppermost, and a grain of small dark pits. */
const shell = (q, ramp, more = 0) => {
  if (q.d > 0) return 0;
  const pit = vnoise(q.x * 1.7, q.y * 1.7, q.z * 1.7, 31);
  const gloss = ramp01(0.86, 1, q.ny) * 0.12;
  return toneAt(ramp, lit(q, more + gloss - (pit > 0.8 ? 0.13 : 0)));
};

/** The three little eyes at each front corner, and the pair on the mound. */
const corner = [[3.9, 0.5, 5], [4.35, 0.6, 4.2], [4.7, 0.7, 3.4]];
const carapace = () => carveEven({
  K, box: [-9, 9, -5, 6.2, -8, 8.4], shell: 0.3, blend: 1.2, core: DARK[1],
  shapes: [
    loft('head', 'z', [[-7, 0, -0.2, 7, 2.7, 2.4], [-3.4, 0, 0, 7.5, 3.4, 2.7], [0.6, 0, 0, 7, 3.5, 2.7], [4, 0, -0.2, 5.9, 2.6, 2.3], [6.6, 0, -0.5, 4.4, 1.5, 1.6]]),
    pair(ell('head', [2.4, -0.1, 5.7], [2.5, 1.7, 1.9])),
    ell('mound', [0, 3.3, 1.7], [1.7, 1.3, 2]),
    pair(ell('eye', [0.95, 4, 2.4], [0.78, 0.74, 0.8], { hard: true })),
    ...corner.map((c) => pair(ell('eye', c, 0.46, { hard: true }))),
    // Two rows of knobs from its eyes to the back of its head.
    ...[0, 1, 2, 3, 4].map((i) => pair(ell('knob', [1.9 + i * 0.5, 3.1 - i * 0.05, -0.2 - i * 1.4], [0.55, 0.6, 0.62]))),
    ...[0, 1, 2, 3].map((i) => pair(ell('knob', [5.2 + i * 0.32, 2.1 - i * 0.05, 2.6 - i * 2.2], [0.5, 0.5, 0.7]))),
    ...SCORP.legs.map(({ hip: [x, y, z] }) => pair(ell('socket', [x - 0.6, y - 0.2, z], [1.6, 1.3, 1.3]))),
  ],
  paint(q) {
    const { y, z } = q;
    const x = abs(q.x);
    if (q.tag === 'eye') return q.d > 0 ? 0 : q.ny > 0.62 && q.nx * (q.x < 0 ? -1 : 1) < 0.5 ? 0xd9d2e4 : flat(q, EYE, 0.1);
    // Under it, the hip plates of its legs meet in the middle.
    if (y < -1.4 && q.ny < -0.3) return flat(q, PALE, x < 0.4 || abs(((z + 9) % 2.7) - 1.3 - x * 0.1) < 0.26 ? -0.1 : 0.34);
    if (q.tag === 'socket' || y < -1.4) return flat(q, PALE, -0.1);
    if (q.tag === 'knob') return shell(q, SHELL, 0.2);
    if (q.tag === 'mound') return shell(q, DARK, 0.1);
    // A groove down the middle of it, and three across.
    if (z < 0 && x < 0.34 && y > 1) return flat(q, DARK, -0.4);
    const rim = z < -6.2 || y < -0.5;
    const across = [-4.6, -1.8].some((at) => abs(z - at - x * 0.24) < 0.3) && x > 1;
    const stain = ramp01(5.4, 1.2, x + (vnoise(q.x * 0.4, 0, z * 0.4, 14) - 0.5) * 4);
    return shell(q, rim ? PALE : stain > 0.5 ? DARK : SHELL, across ? -0.34 : rim ? 0 : stain > 0.5 ? 0.12 : -0.04);
  },
});

/** One plate of its back: from `rear` forward, `wide` and `high`; its hinder edge stands proud of the one behind. */
const plate = (rear, long, wide, high) => loft('plate', 'z', [[rear, 0, 0, wide + 0.3, high + 0.42, 2.7], [rear + 0.6, 0, 0, wide + 0.28, high + 0.44, 2.8], [rear + long * 0.7, 0, 0, wide - 0.1, high, 2.8], [rear + long + 0.5, 0, 0, wide - 0.6, high - 0.5, 2.6]], { hard: true });
const segment = (rows, box) => () => carveEven({
  K, box, shell: 0.3, blend: 0.5, core: DARK[1],
  shapes: rows.flatMap(([rear, long, wide, high]) => [
    plate(rear, long, wide, high),
    horn('spike', [0, high - 0.1, rear + 1], [0, 0.75, -1], 1.7, 0.72),
    pair(horn('spike', [wide * 0.62, high * 0.74, rear + 0.9], [0.3, 0.6, -1], 1.2, 0.56)),
  ]),
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'spike') return q.d > 0 ? 0 : toneAt(SHELL, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.6));
    const row = rows.find(([rear, long]) => q.z >= rear - 0.3 && q.z < rear + long - 0.1) || rows[rows.length - 1];
    const t = (q.z - row[0]) / row[1];
    if (q.y < -1.5) return flat(q, PALE, t < 0.14 ? -0.2 : q.ny < -0.3 ? 0.34 : -0.06);
    // Pale along the edge that laps the next, black where it comes out from under the one before.
    if (t < 0.17) return shell(q, PALE, 0.02);
    if (t < 0.3 || t > 0.9) return shell(q, DARK, -0.2);
    const stain = ramp01(6.4, 1.6, x + (vnoise(q.x * 0.5, row[0], q.z * 0.5, 15) - 0.5) * 3.4);
    return shell(q, stain > 0.5 ? DARK : SHELL, stain > 0.5 ? 0.14 : x > row[2] - 1.2 ? -0.16 : 0.02);
  },
});
const back = segment([[-2.5, 2.5, 7.7, 3.1], [-5, 2.5, 8, 3.4], [-7.4, 2.4, 7.9, 3.5], [-9.7, 2.3, 7.4, 3.4]], [-9, 9, -4, 6, -12, 1.6]);
const hind = segment([[-2.3, 2.3, 6.7, 3.2], [-4.6, 2.3, 5.8, 2.9], [-7, 2.4, 4.6, 2.5]], [-8, 8, -4, 5.6, -9.2, 1.6]);

/** A link of the tail, `long` from joint to joint: four keels down it, toothed along the top, and a dark collar at each end. */
const link = (long, r, n) => () => {
  const teeth = [];
  for (let i = 0; i < 4; i++) teeth.push(pair(horn('tooth', [r * 0.62, r * 0.78, -1.2 - (i * (long - 2)) / 3.4], [0.35, 1, -0.7], 1.15 + n * 0.05, 0.52)));
  return carveEven({
    K, box: [-r - 1.8, r + 1.8, -r - 1.2, r + 2.4, -long - 1.4, 1.6], shell: 0.3, blend: 0.9, core: DARK[1],
    shapes: [
      loft('link', 'z', [[-long - 0.7, 0, 0, r * 0.72, r * 0.72, r * 0.72], [-long + 0.8, 0, 0, r, r * 0.98, r * 0.94], [-long * 0.5, 0, 0, r * 0.94, r * 0.94, r * 0.9], [-1, 0, 0, r * 0.98, r * 0.92, r * 0.92], [0.7, 0, 0, r * 0.7, r * 0.7, r * 0.7]]),
      pair(path('keel', [[r * 0.66, r * 0.66, -0.4], [r * 0.74, r * 0.7, -long * 0.5], [r * 0.7, r * 0.7, -long + 0.4]], 0.62, 0.66)),
      pair(path('keel', [[r * 0.7, -r * 0.6, -0.4], [r * 0.78, -r * 0.62, -long * 0.5], [r * 0.72, -r * 0.64, -long + 0.4]], 0.5, 0.56)),
      ...teeth,
    ],
    paint(q) {
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(PALE, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.6));
      const end = q.z > -0.7 || q.z < -long + 0.5;
      if (end) return shell(q, DARK, -0.24);
      // The further out along it, the darker.
      if (q.tag === 'keel') return shell(q, n > 3 ? DARK : SHELL, n > 3 ? 0.26 : 0.16);
      const down = vnoise(q.x, q.y, q.z * 0.5, 16 + n) > 0.62 - n * 0.09;
      return shell(q, down ? DARK : SHELL, down ? 0.16 : -0.06);
    },
  });
};
/** The bulb and the barb. It hooks towards what is the upper side of the tail as it lies straight, which is the under side as it is held. */
const barb = () => carveEven({
  K: 2.4, box: [-3.6, 3.6, -4, 7, -13, 1.4], shell: 0.3, blend: 0.8, core: DARK[1],
  shapes: [
    ell('bulb', [0, -0.3, -3.7], [2.9, 2.8, 3.7]),
    path('collar', [[0, 0, 0.7], [0, 0, -1.1]], 1.7, 2),
    path('sting', [[0, 0, -6.4], [0, 0.4, -9], [0, 2, -11], [0, 4.6, -11.7]], 1.7, 0.2, { hard: true }),
    pair(ell('knob', [1.5, 1.6, -5.8], [0.8, 0.8, 1])),
  ],
  paint(q) {
    if (q.tag === 'sting') return q.d > 0 ? 0 : toneAt(TIP, clamp01(0.2 + q.nz * 0.2 + q.nx * 0.14 + q.ny * 0.2 + (1 - q.shape.along(q.x, q.y, q.z)) * 0.42));
    if (q.tag === 'collar') return shell(q, DARK, -0.1);
    // What is in it shows through the sides, in windows between dark ribs.
    const rib = abs(q.x) < 0.5 || abs((q.z + 3.7) % 2.3) < 0.55 || abs(q.y + 0.3) > 2.1;
    if (rib || q.tag === 'knob') return shell(q, DARK, 0.18);
    return q.d > -0.24 ? 0 : toneAt(VENOM, clamp01(0.62 + q.ny * 0.2 - q.crease * 0.3 + (vnoise(q.x, q.y, q.z, 41) - 0.5) * 0.4)) | GLOW;
  },
});

/** An arm's piece, running forward from its joint: ridged, with thorns along its inner edge. The left one. */
const armPiece = (long, r0, r1, thorns) => () => carveForm({
  K, box: [-r1 - 2.2, r1 + 1.6, -r1 - 1, r1 + 1.8, -1.8, long + 1.6], shell: 0.3, blend: 0.8, core: DARK[1],
  shapes: [
    loft('arm', 'z', [[-1.1, 0, 0, r0 * 0.7, r0 * 0.7, r0 * 0.7], [0.8, 0, 0, r0, r0, r0 * 0.9], [long * 0.6, 0, 0, r1, r1, r1 * 0.9], [long + 0.7, 0, 0, r1 * 0.72, r1 * 0.72, r1 * 0.7]]),
    path('ridge', [[0.3, r0 * 0.86, 0.2], [0.3, r1 * 0.94, long * 0.6], [0.2, r1 * 0.7, long]], 0.5, 0.5),
    ...Array.from({ length: thorns }, (_, i) => horn('thorn', [-r1 * 0.86, 0.3, 1.2 + (i * (long - 1.6)) / thorns], [-1, 0.35, 0.3], 1.3, 0.5)),
  ],
  paint(q) {
    if (q.tag === 'thorn') return q.d > 0 ? 0 : toneAt(PALE, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.6));
    if (q.z < 0.3 || q.z > long - 0.2) return shell(q, DARK, -0.2);
    if (q.y < -r1 * 0.5) return flat(q, PALE, -0.12);
    return shell(q, q.tag === 'ridge' ? SHELL : vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.6, 17) > 0.5 ? DARK : SHELL, q.tag === 'ridge' ? 0.16 : 0.08);
  },
});

/** The bumps a pincer grips with, down the inside of a finger: `at(t)` is a point of it, `d` the way they stand. */
const grip = (n, at, d) => Array.from({ length: n }, (_, i) => horn('tooth', at((i + 0.5) / n), d, i % 3 === 1 ? 1.25 : 0.8, 0.5));
const fingerPaint = (q, from, to) => {
  if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(PALE, clamp01(0.4 + q.shape.along(q.x, q.y, q.z) * 0.6));
  const t = ramp01(from, to, q.z + (vnoise(q.x * 2, q.y * 2, q.z, 18) - 0.5) * 1.6);
  return t > 0.5 ? shell(q, TIP, 0.24) : shell(q, CLAW, 0.06 - t * 0.3);
};
/** A pincer: a swollen fist with a ridge over it, and the finger of it that does not move. The left one, its mouth towards the right. */
const hand = () => carveForm({
  K, box: [-5, 5.4, -4.4, 5, -2, 15.4], shell: 0.3, blend: 1, core: DARK[1],
  shapes: [
    ell('fist', [0.2, 0, 3.4], [3.9, 3.1, 4.3], { rot: [0, 0.1, 0] }),
    ell('fist', [1.5, 0.1, 6], [2.5, 2.4, 2.8]),
    path('wrist', [[0, 0, -1.2], [0, 0, 1]], 1.5, 2),
    path('finger', [[1.7, 0, 6.4], [3.1, 0, 9.4], [2.6, 0, 12.2], [0.7, 0.1, 14.6]], 1.75, 0.34),
    path('ridge', [[-0.6, 2.5, 0.8], [0.2, 3.1, 3.6], [1.4, 2.3, 6.8]], 0.6, 0.45),
    path('ridge', [[2.8, 1.8, 1.4], [3.5, 1.7, 4], [3.2, 1.4, 7]], 0.5, 0.4),
    ...[0, 1, 2].map((i) => horn('thorn', [-0.2 + i * 0.6, 3 - i * 0.1, 1.8 + i * 2], [0, 1, 0.3], 1.1, 0.5)),
    ...grip(6, (t) => [1.5 + sin(t * 3) * 0.55 - t * 0.6, 0, 7.6 + t * 5.6], [-1, 0, 0.1]),
  ],
  paint(q) {
    if (q.tag === 'thorn') return q.d > 0 ? 0 : toneAt(PALE, clamp01(0.4 + q.shape.along(q.x, q.y, q.z) * 0.6));
    if (q.tag === 'finger' || q.tag === 'tooth') return fingerPaint(q, 8, 12);
    if (q.tag === 'wrist') return flat(q, DARK, -0.2);
    if (q.tag === 'ridge') return shell(q, CLAW, 0.34);
    // Old scratches over the back of it.
    const cut = q.y > 1 && abs((q.x * 0.5 + q.z * 0.5) % 2.7 - 1.3) < 0.13 && vnoise(q.x * 0.6, 3, q.z * 0.6, 19) > 0.52;
    if (cut) return q.d > -0.2 ? 0 : flat(q, PALE, 0.04);
    if (q.y < -1.5) return flat(q, SHELL, 0);
    return shell(q, CLAW, 0.06);
  },
});
const thumb = () => carveForm({
  K, box: [-3.6, 2.8, -2.2, 2.4, -1.6, 9], shell: 0.3, blend: 0.8, core: DARK[1],
  shapes: [
    path('finger', [[0, 0, -0.6], [-0.9, 0, 2.4], [-0.5, 0, 5.4], [1.6, 0.1, 8.2]], 1.6, 0.34),
    ...grip(5, (t) => [0.8 - sin(t * 3) * 0.5 + t * 0.9, 0, 1.2 + t * 5.4], [1, 0, 0.1]),
  ],
  paint: (q) => fingerPaint(q, 1.6, 5.6),
});
/** One of the two small jaws under the front of its head. */
const fang = () => carveForm({
  K: 2.4, box: [-1.9, 1.9, -2.4, 1.7, -1, 4.6], shell: 0.2, blend: 0.6, core: DARK[1],
  shapes: [ell('jaw', [0, 0, 1], [1.3, 1.2, 1.9]), path('tooth', [[0.4, 0, 2.2], [0.6, -0.6, 3.3], [0, -1.7, 3.6]], 0.55, 0.18, { hard: true }), path('tooth', [[-0.6, 0, 2.2], [-0.5, -0.5, 3], [-0.1, -1.2, 3.1]], 0.4, 0.18, { hard: true })],
  paint: (q) => (q.tag === 'tooth' ? flat(q, TIP, 0.2) : shell(q, q.z > 1.6 ? DARK : SHELL, 0.1)),
});

/** A leg's bone, hanging straight down: `long`, flat from the side, darker at the joints. */
const femur = (long) => () => carveForm({
  K, box: [-2, 2, -long - 1.4, 1.6, -2.4, 2.4], shell: 0.24, blend: 0.6, core: PALE[0],
  shapes: [
    loft('leg', 'y', [[-long - 0.7, 0, 0, 0.8, 0.9, 0.9], [-long + 0.8, 0, 0, 1.2, 1.4, 1.4], [-long * 0.45, 0, 0, 1.25, 1.75, 1.6], [-0.6, 0, 0, 1.05, 1.2, 1.2], [0.8, 0, 0, 0.7, 0.8, 0.8]]),
    ...[0.3, 0.55, 0.8].map((t) => horn('thorn', [0, -long * t, 1.4], [0, -0.5, 1], 0.9, 0.42)),
  ],
  paint(q) {
    const t = -q.y / long;
    if (q.tag === 'thorn') return flat(q, DARK, 0.2);
    return shell(q, t < 0.1 || t > 0.9 ? DARK : abs(t - 0.5) < 0.1 ? SHELL : PALE, t < 0.1 || t > 0.9 ? 0 : -0.08);
  },
});
/** Shin and foot in one: it kinks at the ankle and ends in a pair of small hooks. */
const shin = (long) => () => carveForm({
  K, box: [-2, 2, -long - 0.9, 1.6, -2.2, 2.6], shell: 0.24, blend: 0.5, core: PALE[0],
  shapes: [
    path('leg', [[0, 0.5, 0], [0, -long * 0.34, 0.7], [0, -long * 0.68, 0.3], [0, -long + 0.6, 0]], 1.24, 0.62),
    ell('leg', [0, -long * 0.68, 0.3], [0.95, 0.9, 1]),
    ...[-1, 1].map((s) => path('claw', [[0, -long + 0.9, 0], [s * 0.4, -long + 0.4, 0.7], [s * 0.55, -long, 1.4]], 0.46, 0.24, { hard: true })),
    ...[0.2, 0.36, 0.52].map((t) => horn('thorn', [0, -long * t, -0.6], [0, -1, -0.9], 1.1, 0.4)),
  ],
  paint(q) {
    const t = -q.y / long;
    if (q.y < -long - 0.1) return 0;
    if (q.tag === 'claw') return flat(q, TIP, 0.2);
    if (q.tag === 'thorn') return flat(q, DARK, 0.1);
    const joint = t < 0.07 || abs(t - 0.68) < 0.05;
    return shell(q, joint || t > 0.9 ? DARK : PALE, joint ? -0.1 : 0.02 - t * 0.12);
  },
});

let form = null;
export function scorpionForm() {
  if (form) return form;
  const { links, legs } = SCORP;
  const thick = [3, 2.9, 2.75, 2.6, 2.4];
  form = joinForms([], 0.05, [
    ['body', carapace], ['back', back], ['hind', hind],
    ...links.map((l, i) => [`tail${i}`, link(l, thick[i], i + 1)]), ['sting', barb],
    ['fangL', fang, { twin: 'fangR' }],
    ['upperL', armPiece(SCORP.upper, 1.7, 2.1, 3), { twin: 'upperR' }], ['foreL', armPiece(SCORP.fore, 2.1, 2.6, 3), { twin: 'foreR' }],
    ['handL', hand, { twin: 'handR' }], ['thumbL', thumb, { twin: 'thumbR' }],
    ...legs.flatMap(({ upper, lower }, i) => [[`femurL${i}`, femur(upper), { twin: `femurR${i}` }], [`shinL${i}`, shin(lower), { twin: `shinR${i}` }]]),
  ]);
  return form;
}
