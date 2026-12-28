import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Khezzik, the Amber Sting, carved in pieces. A scorpion so old that nothing of him is as it grew: what has been broken he has
 * mended, and what he mends with is amber. It shines in every seam of his shell and fills his cracks; one of his legs is made of
 * it from the knee, and the finger of one claw. On his back there is a great clear lump of it with a dragonfly inside that was
 * caught there before there was a temple, and further back a smaller one, with a temple lantern.
 *
 * One unit is 0.05 m (the game makes him two and a half times as big); +z is the way he faces. A leg hangs from its hip and is
 * carved straight down, its outer side towards +z; the tail's links run back from their joints and the arms' forward from theirs.
 * `lump`, `lamp`, `bulb` and `pool` are clear: src/entities/khezzik.js draws them so that what is in them can be seen.
 */
const { abs, sin, hypot } = Math;
const K = 1.7;

const SHELL = [0x080405, 0x140a09, 0x24110d, 0x391b12, 0x542b1a, 0x7d4a2c];
const RIM = [0x3a1804, 0x6b3006, 0xa3520a, 0xd07a12, 0xeea52e];
const UNDER = [0x140a08, 0x261510, 0x3e251a, 0x5a3b27];
const TIP = [0x060405, 0x140b0c, 0x2b1816, 0x52302a];
const RESIN = [0x541c00, 0x842f00, 0xb84c02, 0xdc7006, 0xf59a18, 0xffe2a0];
const LIVE = [0x9c4a08, 0xd9780f, 0xffa726, 0xffd068, 0xfff0b4];
const BRONZE = [0x33200c, 0x5e401a, 0x94682c, 0xc89a4c, 0xf0d08a];
const DEAD = [0x04100e, 0x0a2a26, 0x14504a, 0x2a8a78];
const GAUZE = [0x3a2a1c, 0xe6dcc0, 0xfff8e4];

/** Where the pieces hang, in units: over the ground for the body, and from what each hangs on for the rest. */
export const KHEZ = {
  body: [0, 14, 0], back: [0, 0, -2], hind: [0, 0, -14], tail: [0, 0.8, -11], links: [9.6, 11.6, 12.6, 13.2, 13.8],
  arm: [7.4, -1.2, 12.4], upper: 13, fore: 12.4, thumb: [-3.4, 0, 12.4], mouth: [2.7, -2.4, 15.4],
  /** Where his spit comes from, from his body; and the middle of his bulb, and the end of his barb, from the sting. */
  spit: [0, -2.6, 20], bulb: [0, -0.4, -7], point: [0, 9.6, -21],
  /** Each leg from the front: where its hip is, which way it points (from straight ahead), how far out it stands, and its two bones. */
  legs: [
    { hip: [8.8, -2.8, 8], out: 0.8, stand: 23, upper: 14.6, lower: 21 },
    { hip: [9.8, -2.8, 3], out: 1.28, stand: 24, upper: 15, lower: 21.6 },
    { hip: [9.8, -2.8, -2.4], out: 1.8, stand: 25, upper: 15.6, lower: 22.4 },
    { hip: [8.8, -2.8, -7.6], out: 2.36, stand: 28, upper: 17.4, lower: 25 },
  ],
  /** Which of them (as the rig counts: left before right, front before back) is amber from the knee down. */
  mended: 3,
};

const LIGHT = { base: 0.4, top: 0.3, front: 0.05, fold: 0.4, mottle: 0.1, size: 4.4, seed: 31 };
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(shine(q, LIGHT) + more)));
/** Old chitin: a hard light on whatever is uppermost, and a few worn places in it. */
const shell = (q, ramp, more = 0) => {
  if (q.d > 0) return 0;
  const worn = vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 33);
  return toneAt(ramp, clamp01(shine(q, LIGHT) + more + ramp01(0.84, 1, q.ny) * 0.14 - (worn > 0.78 ? 0.12 : 0)));
};
const live = (q, more = 0) => (q.d > -0.1 ? 0 : toneAt(LIVE, clamp01(0.42 + q.ny * 0.24 + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 35) - 0.5) * 0.7 + more)) | GLOW);
/** Resin that has gone hard: deep where it is thick, with a hard gleam on it. */
const resin = (q, more = 0) => (q.d > 0 ? 0 : toneAt(RESIN, clamp01(0.4 + q.ny * 0.3 + q.nz * 0.1 - q.crease * 0.2 + (vnoise(q.x * 0.35, q.y * 0.35, q.z * 0.35, 36) - 0.5) * 0.3 + more)) | GLOW);
const thorn = (q, ramp = RIM) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(0.2 + q.shape.along(q.x, q.y, q.z) * 0.7)));

/** A crack that has been filled, along a line of points in (u, v): how near it is, or a lot. */
const crack = (pts, wide = 0.42) => (u, v) => {
  for (let i = 1; i < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i - 1], pts[i]];
    const [dx, dy] = [bx - ax, by - ay];
    const k = clamp01(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy));
    if (hypot(u - ax - dx * k, v - ay - dy * k) < wide * (1 - 0.4 * (i / pts.length))) return true;
  }
  return false;
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** The three eyes at each corner of it. The two great ones are on the mound. */
const corner = [[6.6, 1.1, 14.4, 0.95], [7.9, 1.5, 12.7, 0.85], [8.7, 1.8, 10.9, 0.75]];
const SPLIT = crack([[-2.4, 17], [-4.4, 13.4], [-3.2, 10], [-5.6, 6.6], [-4.6, 2.4], [-7, -2]]);
const FORK = crack([[-3.2, 10], [-7.4, 8.6], [-9.4, 5.4]], 0.34);
const carapace = () => carveForm({
  K, box: [-15, 15, -8, 12, -6, 20.4], shell: 0.3, blend: 2, core: SHELL[0],
  shapes: [
    loft('head', 'z', [[-4.4, 0, 0, 11.4, 5.2, 4.2], [0.6, 0, 0.2, 12.2, 6.2, 4.8], [7, 0, 0, 11.6, 6, 4.8], [12.6, 0, -0.4, 9.6, 4.6, 4.2], [17, 0, -1.1, 7.2, 2.6, 3]]),
    pair(ell('head', [4, -0.8, 16.2], [4, 2.8, 3])),
    ell('mound', [0, 6, 5.4], [3.1, 2.5, 4]),
    // His brow comes down over his eyes.
    pair(path('brow', [[1.2, 9, 7.6], [4.8, 7.4, 10.6], [7.6, 3.6, 14.6], [10, 2.9, 11]], 1.05, 0.7)),
    pair(ell('eye', [2.3, 7.2, 8.8], [2, 1.95, 2.1], { hard: true })),
    ...corner.map(([x, y, z, r]) => pair(ell('eye', [x, y, z], r, { hard: true }))),
    ...[0, 1, 2].map((i) => pair(ell('knob', [3.6 + i * 0.9, 5.9 - i * 0.12, 2.4 - i * 2.7], [0.95, 1, 1.15]))),
    ...KHEZ.legs.map(({ hip: [x, y, z] }) => pair(ell('socket', [x - 0.6, y - 0.4, z], [3, 2.5, 2.5]))),
  ],
  paint(q) {
    const { y, z } = q;
    const x = abs(q.x);
    if (q.tag === 'eye') return q.d > 0 ? 0 : z > 8 && q.ny < 0.2 && y > 5 && hypot(x - 2.3, y - 7) < 0.7 ? TIP[0] : live(q, 0.24);
    if (q.tag === 'brow') return shell(q, RIM, -0.16);
    if (q.tag === 'socket') return y < -4 && q.ny < -0.3 ? flat(q, UNDER, 0.1) : flat(q, UNDER, 0.2);
    if (y < -2.2) return flat(q, UNDER, x < 0.6 || abs(((z + 12) % 5.2) - 2.6 - x * 0.1) < 0.34 ? -0.2 : 0.16);
    if (q.tag === 'knob') return shell(q, RIM, -0.1);
    if (y > 0 && (SPLIT(q.x, z) || FORK(q.x, z))) return live(q);
    // The edge of it, all round, is worn pale.
    if (z < -3.5 || y < -1.1) return shell(q, RIM, -0.06);
    if (x < 0.5 && z < 2 && y > 3) return flat(q, SHELL, -0.4);
    return shell(q, SHELL, q.tag === 'mound' ? 0.14 : 0.04);
  },
});
/** One of the two jaws under the front of it, with a pair of black teeth. */
const fang = () => carveForm({
  K: 1.8, box: [-3.4, 3.4, -5.2, 3, -2, 9], shell: 0.24, blend: 1, core: SHELL[0],
  shapes: [ell('jaw', [0, 0, 2], [2.5, 2.3, 3.8]), path('tooth', [[0.8, 0, 4.4], [1.1, -1.1, 6.6], [0, -3.8, 7.6]], 1.1, 0.3, { hard: true }), path('tooth', [[-1.2, 0, 4.4], [-1, -1, 6], [-0.3, -2.8, 6.6]], 0.85, 0.3, { hard: true })],
  paint: (q) => (q.tag === 'tooth' ? flat(q, TIP, 0.2) : shell(q, q.z > 3.4 ? RIM : SHELL, q.z > 3.4 ? -0.1 : 0.1)),
});

/* ------------------------------------------------------------ his back ------------------------------------------------------------ */

/** Plates that lap: [rear, long, wide, high] each. Between one and the next there is a finger's breadth of what holds them together. */
const GAP = 1.05;
const BACK = [[-4.4, 4.4, 12, 5.8], [-9, 4.6, 12.6, 6.2], [-13.8, 4.8, 12.4, 6.4]];
const HIND = [[-4, 4, 11.4, 6.2], [-7.8, 3.8, 9.8, 5.6], [-11.6, 3.8, 7.6, 4.8]];
const lapped = ([rear, long, wide, high]) => loft('plate', 'z', [[rear + GAP - 0.4, 0, 0, wide + 0.5, high + 0.5, 4.4], [rear + GAP + 1, 0, 0, wide + 0.4, high + 0.5, 4.6], [rear + long * 0.8, 0, 0, wide - 0.4, high - 0.1, 4.6], [rear + long + 0.2, 0, 0, wide - 1.2, high - 1, 4.4]]);
/** The dragonfly: nose up, as it was when it stopped trying. */
const FLY = { at: [0, 11.6, -8.6], tilt: 0.42 };
const dragonfly = () => {
  const at = (x, y, z) => [x, FLY.at[1] + y * 0.91 + z * FLY.tilt, FLY.at[2] + z * 0.91 - y * FLY.tilt];
  return [
    ell('fly', at(0, 0.6, 4.4), [1.9, 1.4, 1.5]), ell('fly', at(0, 0.6, 1.8), [1.4, 1.5, 2]), path('fly', [at(0, 0.4, 0), at(0, 0.2, -3), at(0, 0.8, -7)], 0.85, 0.6),
    pair(path('wing', [at(0.8, 1.6, 2.6), at(4.2, 2, 4), at(6.8, 1.4, 4)], 0.9, 0.9)), pair(path('wing', [at(0.8, 1.6, 1), at(4, 1.8, 0.2), at(6.8, 1.2, -1)], 0.95, 0.95)),
  ];
};
const plated = (rows, box, more, paint) => () => carveForm({
  K, box, shell: 0.3, blend: 0.4, core: SHELL[0],
  shapes: [
    // What shows between them is as bright as the rest of him is dark.
    loft('live', 'z', [[rows[rows.length - 1][0] - 0.2, 0, 0, rows[rows.length - 1][2] - 1.5, rows[rows.length - 1][3] - 1, 3.4], ...[...rows].reverse().map(([rear, long, wide, high]) => [rear + long * 0.6, 0, 0, wide - 1.3, high - 0.9, 3.7]), [1.2, 0, 0, rows[0][2] - 1.7, rows[0][3] - 1.2, 3.6]]),
    ...rows.map(lapped),
    ...rows.map(([rear, , wide]) => pair(horn('spike', [wide - 0.5, 0.6, rear + 2], [0.75, 0.24, -1], 4.2, 1.5))),
    ...more,
  ],
  paint(q) {
    const own = paint?.(q);
    if (own != null) return own;
    if (q.tag === 'spike') return thorn(q);
    if (q.tag === 'live') return live(q, -0.1);
    const row = rows.find(([rear, long]) => q.z >= rear + GAP - 0.6 && q.z < rear + long + GAP - 0.6) || rows[rows.length - 1];
    const t = (q.z - row[0] - GAP + 0.4) / row[1];
    if (q.y < -2) return flat(q, UNDER, t < 0.16 ? -0.2 : 0.14);
    if (t < 0.24) return shell(q, RIM, -0.02);
    // A low keel down the middle of each.
    return shell(q, SHELL, abs(q.x) < 0.9 ? 0.2 : t > 0.8 ? -0.26 : 0.02);
  },
});
const MEND = crack([[11, -4.6], [7.4, -6], [8.4, -8.6], [5.4, -11], [6.2, -14]], 0.4);
const back = plated(BACK, [-17.4, 17.4, -5.4, 18, -16, 2.6], dragonfly(), (q) => {
  if (q.tag === 'fly') return q.d > 0 ? 0 : q.z > FLY.at[2] + 3.4 && abs(q.x) > 0.6 ? 0xc8402a : flat(q, DEAD, 0.24);
  if (q.tag === 'wing') return q.d > 0 ? 0 : abs(q.x) > 5.6 && abs(q.x) < 6.6 ? GAUZE[0] : GAUZE[q.ny > 0.4 ? 2 : 1];
  return q.tag === 'plate' && q.y > 1 && MEND(q.x, q.z) ? live(q) : null;
});
/** The lantern of a priest who came for amber: four bars and a roof, and the moon on it still. */
const LANTERN = [2.6, 9, -5.6];
const lantern = ([x, y, z] = LANTERN) => [
  loft('bronze', 'y', [[y - 2.5, x, z, 1.9, 1.9, 1.9], [y - 1.9, x, z, 1.9, 1.9, 1.9]], { hard: true }), loft('bronze', 'y', [[y + 1.5, x, z, 2.1, 2.1, 2.1], [y + 2.9, x, z, 0.7, 0.7, 0.7]], { hard: true }),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) => path('bronze', [[x + a * 1.4, y - 2, z + b * 1.4], [x + a * 1.4, y + 1.7, z + b * 1.4]], 0.38, 0.38, { hard: true }))),
  ell('moon', [x, y - 0.3, z], [1, 1.3, 1], { hard: true }), hoop('bronze', [x, y + 3.7, z], 0.8, 0.3, 'z', { hard: true }),
];
const hind = plated(HIND, [-15.4, 15.4, -5.4, 14, -13.4, 2.6], lantern(), (q) => (q.tag === 'bronze' ? flat(q, BRONZE, 0.1) : q.tag === 'moon' ? (q.d > 0 ? 0 : 0xf4f0ff) : null));

/** The great lump, over two of his plates and down his side, where it ran before it set. */
const LUMP = [
  ell('lump', [0, 10.6, -8.6], [9.8, 7.8, 8.8]), ell('lump', [4.8, 8, -3.8], [5, 4.6, 4.8]), ell('lump', [-5.2, 8, -12], [5.2, 4.6, 4.6]), ell('lump', [1.2, 15.6, -9.8], [4.6, 3.6, 4.6]),
  path('run', [[6.4, 8.6, -5], [10.6, 6.6, -5.6], [13, 2.8, -6], [13.6, -1.6, -6]], 2.1, 1.35), ell('run', [13.7, -2.4, -6], [1.7, 2, 1.7]),
  path('run', [[-6.6, 8, -11.6], [-10.6, 6, -11.6], [-13, 2.4, -11.4]], 1.9, 1.2), path('run', [[-4, 8.4, -4], [-8.8, 6.8, -2.6], [-11.8, 3.6, -2.4]], 1.7, 1.1),
];
/** (The three shades of it are far apart, so that it has a shape though it is clear.) */
const clear = (q) => {
  if (q.d > 0) return 0;
  const gleam = q.ny > 0.62 && vnoise(q.x * 0.24, q.y * 0.24, q.z * 0.24, 37) > 0.6;
  return gleam ? RESIN[5] : toneAt(RESIN, clamp01(0.42 + q.ny * 0.34 + q.nx * 0.1 - q.crease * 0.24));
};
const lump = () => carveForm({ K: 1.5, box: [-16, 16, -5.4, 20.4, -18, 2.4], shell: 0, blend: 2.4, core: RESIN[2], shapes: LUMP, paint: clear });
const lamp = () => carveForm({ K: 1.5, box: [-7, 9.4, 3, 15.4, -12, 0.6], shell: 0, blend: 2, core: RESIN[2], shapes: [ell('lump', [2.4, 9, -5.6], [5, 5.4, 5]), ell('lump', [-2.2, 6.6, -6.4], [4, 3.4, 4])], paint: clear });
/** What shows on the great one when it cracks: thin, and of light. */
const splits = [crack([[-8, 6], [-4, 12], [-5, 15], [0.4, 20]], 0.46), crack([[-4, 12], [1.4, 11], [4, 14.6], [8.4, 12.4]], 0.4), crack([[1.4, 11], [2.6, 6.6], [6.4, 3]], 0.4)];
const cracks = () => carveForm({
  K: 1.5, box: [-16, 16, 5, 21, -18.6, 3], shell: 0.7, blend: 2.4, core: 0, skin: 0.6, shapes: LUMP.filter((s) => s.tag === 'lump'),
  // (Across him as he is seen from in front and behind, and again along him from either side.)
  paint: (q) => (q.d < 0 || q.ny < -0.2 || !(abs(q.nx) > 0.6 ? splits.some((s) => s(q.z + 8.6, q.y)) : splits.some((s) => s(q.x, q.y + (q.z + 8.6) * 0.3))) ? 0 : LIVE[3] | GLOW),
});

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

const link = (long, r, n) => () => carveEven({
  K, box: [-r - 3.6, r + 3.6, -r - 1.6, r + 4.6, -long - 2, 2.4], shell: 0.3, blend: 1.4, core: SHELL[0],
  shapes: [
    ell('live', [0, 0, -long], r * 0.72),
    loft('link', 'z', [[-long + 0.5, 0, 0, r * 0.98, r * 0.98, r * 0.92], [-long + 2.6, 0, 0, r * 1.08, r * 1.08, r], [-long * 0.5, 0, 0, r * 0.94, r * 0.94, r * 0.9], [-1.4, 0, 0, r, r * 0.96, r * 0.92], [0.6, 0, 0, r * 0.74, r * 0.74, r * 0.72]]),
    pair(path('keel', [[r * 0.62, r * 0.78, -0.8], [r * 0.72, r * 0.84, -long * 0.5], [r * 0.76, r * 0.94, -long + 1.4]], 0.95, 1.05)),
    pair(horn('spike', [r * 0.76, r * 0.98, -long + 1.8], [0.4, 0.9, -0.9], 3.4 + n * 0.12, 1.15)),
  ],
  paint(q) {
    if (q.tag === 'spike') return thorn(q);
    if (q.tag === 'live') return live(q);
    if (q.z < -long + 2) return shell(q, RIM, -0.06);
    if (q.tag === 'keel') return shell(q, SHELL, 0.24);
    // The further out along it, the darker.
    return shell(q, SHELL, -0.02 - n * 0.026);
  },
});
/** The cage that holds the bulb, and the barb. It hooks towards what is the upper side of the tail as it lies straight. */
const sting = () => carveEven({
  K: 1.8, box: [-7.4, 7.4, -7, 12, -24, 2.4], shell: 0.3, blend: 1, core: SHELL[0],
  shapes: [
    path('collar', [[0, 0, 0.8], [0, 0, -1.6]], 3.1, 3.9),
    pair(path('rib', [[1.4, 3.2, -1.2], [2.9, 4.6, -6.6], [1.2, 2.6, -13]], 0.95, 1.1)), pair(path('rib', [[2.4, -2.4, -1.2], [4.6, -3.6, -7], [1.6, -1, -13]], 0.95, 1.1)),
    path('barb', [[0, 0, -12.4], [0, 0.5, -16.6], [0, 3.8, -20], [0, 9.6, -21]], 3, 0.28, { hard: true }),
    // Something with too many legs, that was in there first.
    ell('bug', [0.4, -0.2, -6], [1.2, 1, 1.5]), ell('bug', [0.2, 0, -8.4], [0.95, 0.9, 1.1]), ell('bug', [0, 0.4, -9.9], [0.8, 0.8, 0.7]), ...[-6.4, -7.6, -8.8].map((z) => pair(path('bug', [[0.8, -0.2, z], [2.2, 0.8, z + 0.2], [2.9, -1, z - 0.3]], 0.4, 0.3))),
  ],
  paint(q) {
    if (q.tag === 'bug') return flat(q, TIP, 0.1);
    if (q.tag === 'collar') return shell(q, RIM, -0.1);
    if (q.tag !== 'barb') return shell(q, SHELL, 0.1);
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.84 ? live(q, 0.3) : t < 0.16 ? shell(q, RIM, 0) : flat(q, TIP, 0.24 - t * 0.1);
  },
});
const bulb = () => carveForm({ K: 1.6, box: [-6.4, 6.4, -6.6, 6.2, -14.4, 0.6], shell: 0, core: RESIN[2], shapes: [ell('lump', KHEZ.bulb, [5, 4.9, 6.3])], paint: clear });

/* ------------------------------------------------------------ his arms ------------------------------------------------------------ */

/** An arm's piece, running forward from its joint: a ridge over it, a thorn or two on its inner edge, and the joint alight. The left one. */
const armPiece = (long, r0, r1, thorns) => () => carveForm({
  K, box: [-r1 - 4, r1 + 2.4, -r1 - 1.6, r1 + 2.6, -3, long + 2.4], shell: 0.3, blend: 1.4, core: SHELL[0],
  shapes: [
    loft('arm', 'z', [[-1.8, 0, 0, r0 * 0.7, r0 * 0.7, r0 * 0.7], [1.2, 0, 0, r0, r0, r0 * 0.9], [long * 0.66, 0, 0, r1, r1, r1 * 0.9], [long + 0.8, 0, 0, r1 * 0.74, r1 * 0.74, r1 * 0.7]]),
    path('ridge', [[0.6, r0 * 0.88, 0.8], [0.6, r1 * 0.96, long * 0.64], [0.4, r1 * 0.74, long]], 0.85, 0.85),
    ...Array.from({ length: thorns }, (_, i) => horn('thorn', [-r1 * 0.84, 0.6, 3.4 + (i * (long - 4)) / thorns], [-1, 0.35, 0.4], 3, 1.05)),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thorn(q);
    if (q.z < 0.4) return flat(q, UNDER, 0.2);
    if (q.z > long - 1.2) return shell(q, RIM, -0.06);
    if (q.y < -r1 * 0.5) return flat(q, UNDER, 0.1);
    return shell(q, SHELL, q.tag === 'ridge' ? 0.26 : 0.04);
  },
});
/** The bumps a pincer grips with, down the inside of a finger. */
const grip = (n, at, d) => Array.from({ length: n }, (_, i) => horn('tooth', at((i + 0.5) / n), d, i % 2 ? 2.4 : 1.7, 0.95));
const claw = (q, from, to) => {
  if (q.tag === 'tooth') return thorn(q, RESIN);
  const t = ramp01(from, to, q.z);
  return t > 0.5 ? flat(q, TIP, 0.3) : shell(q, SHELL, 0.12);
};
const SCAR = crack([[-3.6, 2], [-0.6, 4.6], [-1.6, 7.6], [2.4, 10.4], [1.8, 13.6]], 0.42);
/** A pincer: a fist as big as his head, with the finger of it that does not move. The left one, its mouth towards the right. */
const hand = () => carveForm({
  K, box: [-9, 10.4, -8, 9.6, -3, 30.6], shell: 0.3, blend: 2, core: SHELL[0],
  shapes: [
    ell('fist', [0.4, 0, 7], [7, 5.8, 8], { rot: [0, 0.1, 0] }), ell('fist', [2.8, 0.2, 12], [4.9, 4.7, 5.4]), path('wrist', [[0, 0, -1.6], [0, 0, 2]], 3, 3.8),
    path('finger', [[3.4, 0, 12.6], [6.4, 0, 18.4], [5.4, 0, 24], [1.4, 0.2, 28.8]], 3.5, 0.7),
    path('ridge', [[-1.4, 4.8, 1.6], [0.2, 5.9, 7], [2.6, 4.5, 13.2], [5.6, 2.8, 18]], 1.1, 0.8), path('ridge', [[5.6, 3.2, 3], [7.1, 3, 8], [6.6, 2.5, 14]], 0.95, 0.75),
    ...grip(4, (t) => [3 + sin(t * 3) * 1.1 - t * 1.4, 0, 15.4 + t * 10.4], [-1, 0, 0.1]),
  ],
  paint(q) {
    if (q.tag === 'finger' || q.tag === 'tooth') return claw(q, 18, 25);
    if (q.tag === 'wrist') return flat(q, UNDER, 0.2);
    if (q.y > 0.6 && SCAR(q.x, q.z)) return live(q);
    if (q.tag === 'ridge') return shell(q, RIM, -0.14);
    if (q.y < -3) return flat(q, UNDER, 0.14);
    return shell(q, SHELL, 0.08);
  },
});
/** The finger that does. One of the two is amber: whoever broke it is not known. */
const thumb = (s, mended) => () => carveForm({
  K, box: [s > 0 ? -6.6 : -6.4, s > 0 ? 6.4 : 6.6, -4.4, 4.6, -3.2, 18.4], shell: mended ? 0 : 0.3, blend: 1.4, core: mended ? RESIN[1] : SHELL[0],
  shapes: [path('finger', [[0, 0, -1.2], [s * -1.9, 0, 4.8], [s * -1, 0, 10.8], [s * 3.2, 0.2, 16.6]], 3.2, 0.7), ...grip(4, (t) => [s * (1.4 - sin(t * 3) + t * 1.8), 0, 2 + t * 11], [s, 0, 0.1])],
  paint: (q) => (mended ? (q.z < 1.6 ? shell(q, SHELL, 0.1) : resin(q, q.tag === 'tooth' ? 0.24 : 0)) : claw(q, 6, 12)),
});

/* ------------------------------------------------------------ his legs ------------------------------------------------------------ */

const femur = (long) => () => carveForm({
  K, box: [-3.4, 3.4, -long - 2.6, 2.8, -4, 4.6], shell: 0.26, blend: 1.2, core: UNDER[0],
  shapes: [
    loft('leg', 'y', [[-long - 0.8, 0, 0, 1.7, 1.9, 1.9], [-long + 1.4, 0, 0, 2.1, 2.7, 2.4], [-long * 0.45, 0, 0, 2.1, 3, 2.6], [-1.2, 0, 0, 1.9, 2.1, 2.1], [1.4, 0, 0, 1.3, 1.5, 1.5]]),
    horn('thorn', [0, -long * 0.62, 2.4], [0, -0.5, 1], 2.4, 0.95), horn('thorn', [0, -long + 1.4, 2], [0, -0.3, 1], 2.8, 1.1),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thorn(q);
    const t = -q.y / long;
    return shell(q, t < 0.08 ? UNDER : t > 0.88 ? RIM : SHELL, t < 0.08 ? 0.1 : t > 0.88 ? -0.1 : 0.04);
  },
});
/** Shin and foot in one: it kinks at the ankle and ends in two hooks. */
const shin = (long, mended) => () => carveForm({
  K, box: [-3.4, 3.4, -long - 1.2, 3, -4, 5], shell: mended ? 0 : 0.26, blend: 1, core: mended ? RESIN[1] : UNDER[0],
  shapes: [
    ell('knee', [0, 0, 0.2], [2.1, 2.2, 2.3]), path('leg', [[0, 0.6, 0], [0, -long * 0.34, 1.3], [0, -long * 0.68, 0.6], [0, -long + 1.44, 0]], 2.2, 1.05), ell('leg', [0, -long * 0.68, 0.6], [1.6, 1.5, 1.7]),
    ...[-1, 1].map((s) => path('claw', [[0, -long + 1.8, 0], [s * 0.8, -long + 1.1, 1.4], [s * 1.1, -long + 0.46, 2.8]], 0.85, 0.42, { hard: true })),
    ...[0.24, 0.48].map((t) => horn('thorn', [0, -long * t, -1.2], [0, -1, -0.9], 2.3, 0.85)),
  ],
  paint(q) {
    if (q.y < -long - 0.05) return 0;
    const t = -q.y / long;
    if (q.tag === 'knee') return flat(q, RESIN, -0.06);
    if (q.tag === 'claw') return flat(q, TIP, 0.24);
    if (mended && t > 0.1) return resin(q, q.tag === 'thorn' ? 0.2 : 0);
    if (q.tag === 'thorn') return thorn(q);
    return shell(q, abs(t - 0.68) < 0.05 ? RIM : SHELL, abs(t - 0.68) < 0.05 ? -0.1 : 0.12 - t * 0.2);
  },
});

/* ------------------------------------------------------------ what he spits, and what becomes of him ------------------------------------------------------------ */

const gob = () => carveForm({ K: 1.6, box: [-3, 3, -2.6, 3.4, -3, 3], shell: 0, core: LIVE[2], shapes: [ell('gob', [0, 0.2, 0], [2.4, 2.2, 2.4]), ell('gob', [0.8, 1.6, -0.6], [1.2, 1.2, 1.2])], paint: (q) => live(q, 0.16) });
/** What closes over him: it has come up round him from the floor, and set. All but the end of his sting. Dark, so that he is seen in it. */
const pool = () => carveForm({
  K: 0.8, box: [-40, 40, 0, 34, -46, 50], shell: 0, blend: 7, core: RESIN[1],
  shapes: [ell('lump', [0, 6, -6], [31, 23, 32]), ell('lump', [0, 4, 22], [27, 17, 22]), ell('lump', [-17, 4, 12], [18, 15, 20]), ell('lump', [4, 12, -10], [18, 18, 18]), ell('lump', [-10, 2, -26], [22, 13, 16]), ell('lump', [15, 2, -20], [20, 11, 18])],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.ny > 0.7 && vnoise(q.x * 0.1, q.y * 0.1, q.z * 0.1, 38) > 0.64) return RESIN[5];
    return toneAt(RESIN, clamp01(0.06 + q.ny * 0.42 + q.nx * 0.08 - q.crease * 0.2));
  },
});

let form = null;
export function khezzikForm() {
  if (form) return form;
  const { links, legs, mended } = KHEZ;
  const thick = [5.2, 4.9, 4.6, 4.3, 4];
  form = joinForms([], 0.05, [
    ['body', carapace], ['back', back], ['hind', hind], ['lump', lump], ['lamp', lamp], ['cracks', cracks],
    ...links.map((l, i) => [`tail${i}`, link(l, thick[i], i + 1)]), ['sting', sting], ['bulb', bulb],
    ['fangL', fang, { twin: 'fangR' }],
    ['upperL', armPiece(KHEZ.upper, 3.1, 3.9, 2), { twin: 'upperR' }], ['foreL', armPiece(KHEZ.fore, 3.9, 4.8, 2), { twin: 'foreR' }],
    ['handL', hand, { twin: 'handR' }], ['thumbL', thumb(1, false)], ['thumbR', thumb(-1, true)],
    ...legs.flatMap(({ upper, lower }, i) => [
      [`femurL${i}`, femur(upper), { twin: `femurR${i}` }],
      ...(i === mended >> 1 ? [[`shinL${i}`, shin(lower, !(mended & 1))], [`shinR${i}`, shin(lower, !!(mended & 1))]] : [[`shinL${i}`, shin(lower), { twin: `shinR${i}` }]]),
    ]),
    ['gob', gob], ['pool', pool],
  ]);
  return form;
}
