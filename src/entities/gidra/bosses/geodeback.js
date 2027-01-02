import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, less, loft, path } from '../../giantForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, gather, hoop as ringOf, lane, later, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AMBER, AMBER_L, GEODE, GLASS, VIOLET_L, crystal, over, plain, toneAt, vnoise, worn } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { last, spire, sprout } from '../vault.js';

/**
 * Old Geodeback: a hermit crab that wanted a house with a view and moved into half a geode, and grew until the two of them were one thing. It walks the way
 * crabs do, carries its front door about with it on its left arm, and when it has heard enough it goes indoors and takes the whole house round with it.
 */
const KIT = GRAND_KITS.geodeback.kit;
const { abs, cos, hypot, PI, sin, sqrt } = Math;
const [L, LIT, GLASSY, WARM] = [GIDRA_LOOKS.geode, GIDRA_LOOKS.prism, GIDRA_LOOKS.glass, GIDRA_LOOKS.burn];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const CHITIN = [0x180810, 0x2e0f18, 0x4a1a20, 0x6c2b28, 0x924634, 0xc07c58];
const joints = {
  body: [null, [0, 13, 4]],
  shell: ['body', [0, 17, -4]],
  head: ['body', [0, 15, 15]],
  'stalk*': ['head', [2.5, 18.4, 18]],
  'feeler*': ['head', [3.8, 16.4, 19]],
  'mouth*': ['head', [1.6, 13.4, 20]],
  armL: ['body', [8.4, 15, 11]], foreL: ['armL', [16.4, 18.4, 15]], clawL: ['foreL', [16, 14.4, 24.6]], nipL: ['clawL', [16, 18.4, 32]],
  armR: ['body', [-7.4, 14.4, 12.6]], foreR: ['armR', [-12.6, 16.6, 17]], clawR: ['foreR', [-10, 13, 23.6]], nipR: ['clawR', [-10, 14.6, 27.6]],
};
const pieces = {
  body: [
    loft('chitin', 'z', [[-6, 0, 13.4, 5, 4, 3], [0, 0, 13.4, 7.6, 5, 3.6], [7, 0, 13.6, 8.6, 5, 4], [13, 0, 14, 7.6, 4.4, 3.6], [17, 0, 14.4, 5, 3, 2.6]]),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => shard('horn', [s * (7.6 - i * 0.4), 16, 9 - i * 4], [s, 0.5, 0.2], 3.4, 1, { n: 4, turn: i, back: 1 }))),
    ...[1, 5, 9].map((z) => path('ridge', [[-6.6, 15.6, z], [0, 18.4, z - 1], [6.6, 15.6, z]], 0.7, 0.7, { hard: true })),
  ],
  head: [
    loft('chitin', 'z', [[13, 0, 15, 6, 3.6, 3], [17, 0, 15.6, 5.4, 3.4, 2.8], [20, 0, 15.6, 3.6, 2.2, 2], [21.6, 0, 15.4, 1.8, 1.2, 1.2]]),
    shard('horn', [0, 18, 17.6], [0, 0.5, 1], 6.4, 1.1, { n: 4, turn: PI / 4, back: 2, tip: 0.8 }), ...[-1, 1].map((s) => shard('horn', [s * 4.4, 17.6, 16.6], [s * 0.5, 0.6, 1], 4, 0.9, { n: 4, back: 1.4, tip: 0.8 })),
    ...[-1, 1].map((s) => path('pale', [[s * 4.4, 14.2, 17.4], [s * 2.6, 13.4, 20.4], [s * 0.6, 13.6, 21.6]], 1, 0.7)),
  ],
  'stalk*': [path('chitin', [[2.5, 17.6, 17.6], [3, 21, 19], [3.5, 24, 19.4]], 1, 0.8), ell('pale', [3.5, 24.6, 19.4], [1.5, 1.1, 1.5]), ell('eye', [3.5, 26, 19.6], [1.7, 1.7, 1.7], { hard: true }), ell('pupil', [3.6, 26.1, 20.9], [0.5, 1.2, 0.7], { hard: true }), path('chitin', [[2.2, 27.2, 18.8], [3.5, 28, 19.8], [4.8, 27.2, 18.8]], 0.6, 0.6, { hard: true })],
  'feeler*': [path('pale', [[3.8, 16.4, 19], [6, 21, 24], [9, 26, 26], [13, 29, 25]], 0.55, 0.34, { hard: true })],
  'mouth*': [path('pale', [[1.8, 13.6, 19.6], [2.6, 10.4, 21.4], [1.2, 8.4, 22]], 1, 0.5), path('pale', [[0.7, 13.4, 20], [1, 10.8, 22.4], [0.5, 9, 22.6]], 0.7, 0.4)],
  armL: [path('chitin', [[8, 15, 11], [12.6, 17.4, 12.4], [16.4, 18.4, 15]], 2.8, 3.1), hoop('pale', [9.6, 15.9, 11.4], 2.7, 0.8, 'x'), shard('horn', [13.6, 20, 12.8], [0.2, 1, -0.4], 4, 1.2, { n: 4, back: 1.2 })],
  foreL: [path('chitin', [[16.4, 18.4, 15], [17, 17, 20], [16, 14.4, 24.6]], 3.2, 3), shard('horn', [18.4, 20, 17.6], [0.7, 1, -0.2], 4.4, 1.3, { n: 4, back: 1.4 }), shard('horn', [19.4, 17, 20.8], [1, 0.6, 0], 3.4, 1.1, { n: 4, back: 1.2 })],
  // The front door.
  clawL: { shapes: [
    loft('claw', 'z', [[23, 16, 14.6, 2.8, 3, 3], [26, 16, 14.4, 4.6, 5.4, 5], [30, 16, 14, 5.2, 6.2, 5.8], [34, 16, 12.6, 4.6, 4, 4.8], [38, 16, 10.6, 3.2, 2.4, 3], [43, 16, 10.6, 1.8, 1.6, 1.6], [45.4, 16, 11.6, 0.8, 0.9, 0.7]]),
    ...[[35.4, 15, 2.2], [37.8, 13.2, 2], [40.2, 12.4, 1.8], [42.6, 12.2, 1.5]].map(([z, y, l]) => shard('tooth', [16, y, z], [0, 1, 0.1], l, 1.2, { n: 4, back: 1.6, tip: 0.6 })),
    ...[[26, 20], [29, 20.4]].flatMap(([z, y], i) => [-1, 1].map((s) => shard('spur', [16 + s * 2.6, y - 0.8, z], [s * 0.6, 1, -0.2], 4.2 - i, 1.3, { n: 4, turn: i, back: 1.4, tip: 0.7 }))),
    ...[27, 31].map((z, i) => shard('spur', [20.6, 15 - i, z], [1, 0.4, 0], 4, 1.3, { n: 4, turn: i, back: 1.4, tip: 0.7 })),
  ] },
  nipL: [loft('claw', 'z', [[30.6, 16, 18.6, 2.6, 2.4, 2.6], [33.6, 16, 20, 3.2, 2.6, 2.6], [37.6, 16, 20, 2.6, 2, 2], [42, 16, 17.8, 1.6, 1.5, 1.4], [45, 16, 15, 0.7, 0.8, 0.7]]), ...[[35.6, 18.2], [38.2, 18.2], [40.6, 17.4]].map(([z, y]) => shard('tooth', [16, y, z], [0, -1, 0.1], 2, 1.1, { n: 4, back: 1, tip: 0.6 })), ...[33, 36.4].map((z) => shard('spur', [16, 21.8, z], [0, 1, 0], 2.6, 1, { n: 4, back: 1.2 }))],
  armR: [path('chitin', [[-7, 14.4, 12.6], [-10.4, 16, 14.4], [-12.6, 16.6, 17]], 1.9, 1.8)],
  foreR: [path('chitin', [[-12.6, 16.6, 17], [-12.4, 15.4, 20.6], [-10, 13, 23.6]], 1.9, 1.6), shard('horn', [-13.6, 17.6, 18.4], [-0.7, 1, 0], 2.8, 0.8, { n: 4, back: 0.8 })],
  clawR: [loft('claw', 'z', [[22.6, -10, 13, 1.5, 1.6, 1.6], [25, -10, 13, 2.1, 2.5, 2.4], [28, -10, 12.4, 1.7, 1.7, 1.9], [33, -10, 12, 0.7, 0.8, 0.7]])],
  nipR: [loft('claw', 'z', [[27, -10, 14.8, 1.2, 1, 1.1], [30, -10, 15, 1.1, 0.9, 0.9], [33.6, -10, 13, 0.5, 0.6, 0.5]])],
};

/* The house: three quarters of a geode, its open face up and forward. */
const MID = [0, 27.4, -8];
const HOLE = [0, 29, -5.4];
const HR = [12, 11.6, 11.6];
const UP = [0, 0.66, 0.75];
/** How far beyond its broken face a place is, and how far it is from the wall of the hollow (below zero in it). */
const face = (x, y, z) => (y - MID[1]) * UP[1] + (z - MID[2]) * UP[2] - 6.4 + 2.4 * (vnoise(x / 5, y / 5, z / 5, 9) - 0.5) + abs(x) * 0.1;
const wall = (x, y, z) => (hypot((x - HOLE[0]) / HR[0], (y - HOLE[1]) / HR[1], (z - HOLE[2]) / HR[2]) - 1) * 11.6;
const crust = ell('crust', MID, [18, 15.6, 18.4]);
const house = {
  tag: 'crust', hard: true,
  d(x, y, z) {
    const lump = 1.5 * (vnoise(x / 4.6, y / 4.6, z / 4.6, 3) - 0.5) + 0.8 * (vnoise(x / 1.9, y / 1.9, z / 1.9, 5) - 0.5);
    return Math.max(crust.d(x, y, z) - lump, face(x, y, z), -wall(x, y, z), 12.6 - y + 0.12 * abs(z + 8));
  },
};
/** What has grown in it: crystals all round its wall, leaning to the middle, longer the deeper in they are. */
const grown = Array.from({ length: 46 }, (_, i) => {
  const [y, a] = [1 - (2 * (i + 0.5)) / 46, i * 2.39996];
  const r = sqrt(1 - y * y);
  const [nx, ny, nz] = [cos(a) * r, y, sin(a) * r];
  const at = [HOLE[0] + nx * HR[0], HOLE[1] + ny * HR[1], HOLE[2] + nz * HR[2]];
  const out = face(...at);
  if (out > -0.6) return null;
  const deep = Math.min(1, -out / 15);
  return shard(deep > 0.55 ? 'amber' : 'violet', at, [-nx + 0.3 * sin(i * 3), -ny + 0.24 * deep, -nz + 0.3 * deep + 0.2 * cos(i * 5)], 4 + 5.4 * deep + (i % 3), 1.35 + 0.5 * deep, { n: 5, turn: i, back: 1.6, tip: 0.5 });
}).filter(Boolean);
const sprig = (p, d, l, r, t = 0) => [shard('spike', p, d, l, r, { n: 5, turn: t, back: 2.4, tip: 0.5 }), shard('spike', p, [d[0] + 0.5, d[1] + 0.1, d[2] - 0.3], l * 0.62, r * 0.8, { n: 5, turn: t + 1, back: 2, tip: 0.5 }), shard('spike', p, [d[0] - 0.4, d[1] - 0.2, d[2] + 0.4], l * 0.5, r * 0.7, { n: 5, turn: t + 2, back: 2, tip: 0.5 })];
pieces.shell = { K: 1.3, bounds: [-26, 26, 8, 54, -36, 18], shapes: [
  house, ...grown, ell('heart', [0, 20.6, -11], [6, 2.4, 5], { hard: true }),
  ...sprig([13.6, 35, -12], [0.8, 1, -0.3], 9, 1.9), ...sprig([-15, 31, -13], [-1, 0.8, -0.2], 8, 1.8, 1), ...sprig([3, 38, -21], [0.2, 1, -0.9], 10, 2, 2), ...sprig([-9, 27, -23.6], [-0.4, 0.5, -1], 7, 1.7, 3), ...sprig([11, 22, -21], [0.7, 0.3, -1], 6, 1.6, 4),
] };

/* Six legs, carved going straight ahead of where they hang: each is turned to its own foot. */
const LEGS = [[7.4, 9, 1.05, 1], [7.8, 4, 1.56, 1.06], [6.8, -1, 2.1, 1]];
LEGS.forEach(([x, z, , k], i) => {
  joints[`coxa${i}*`] = ['body', [x, 12.6, z]];
  joints[`hip${i}*`] = [`coxa${i}*`, [x, 12.4, z + 1.6]];
  joints[`shin${i}*`] = [`hip${i}*`, [x, 18.4, z + 10.4 * k]];
  joints[`foot${i}_*`] = [`shin${i}*`, [x, 2, z + 17.6 * k]];
  pieces[`coxa${i}*`] = [ell('chitin', [x, 12.6, z + 0.6], [2.2, 2.2, 2.4])];
  pieces[`hip${i}*`] = { bounds: [-2, 18, -1, 30, -12, 36], shapes: [path('chitin', [[x, 12.4, z + 1.2], [x, 16.4, z + 6 * k], [x, 18.4, z + 10.4 * k]], 2, 1.9), ...[0.35, 0.75].map((t, j) => shard('horn', [x, 14.6 + 5.4 * t, z + 9.6 * k * t], [0.3 * (j ? 1 : -1), 1, -0.5], 3, 0.9, { n: 4, turn: j, back: 1 }))] };
  pieces[`shin${i}*`] = { bounds: [-2, 18, -1, 30, -12, 36], shapes: [hoop('pale', [x, 17.6, z + 10.9 * k], 1.4, 0.7, 'y'), path('chitin', [[x, 18.4, z + 10.4 * k], [x, 11.6, z + 15 * k], [x, 4, z + 17.4 * k]], 1.9, 1.1), shard('horn', [x, 14, z + 14.6 * k], [0, 0.6, 1], 2.6, 0.8, { n: 4, back: 0.8 })] };
  pieces[`foot${i}_*`] = { bounds: [-2, 18, -1, 30, -12, 36], shapes: [shard('tip', [x, 4.4, z + 17.4 * k], [0, -1, 0.06], 4.6, 1.2, { n: 5, back: 0.6, tip: 0.8 })] };
});

const stone = worn(GEODE, -0.02, 0.34, 2.6);
const BANDS = [0x3a2c7c, 0x7a6ab0, 0xc8b8e0, 0x8272cc, 0xa8742a, 0xd8b070, 0x5646a4];
const shellPaint = (q) => {
  const [f, w] = [face(q.x, q.y, q.z), wall(q.x, q.y, q.z)];
  // The broken face of it, and the hollow: bands of colour one within another, as it was laid down.
  if (w < 0.5) return q.crease > 0.5 ? VIOLET_L[1] : toneAt(GLASS, 0.5 + 0.3 * q.ny);
  if (f > -0.9 && w < 5.4) return BANDS[Math.min(6, Math.floor(w / 0.78))];
  if (f > -1.4) return toneAt(GEODE, 0.8);
  return vnoise(q.x / 3, q.y / 3, q.z / 3, 77) > 0.74 ? toneAt(GLASS, 0.3 + 0.3 * q.ny) : stone(q);
};
const hide = over((q) => vnoise(q.x / 2, q.y / 2, q.z / 2, 19) > 0.78, plain(CHITIN, 0.22), plain(CHITIN, 0.04, { mottle: 0.16, size: 3 }));
const paint = {
  crust: shellPaint, violet: crystal(GLASS, { more: 0.12, heart: VIOLET_L, from: 0.62 }), amber: crystal(AMBER, { more: 0.1, heart: AMBER_L, from: 0.5 }), heart: () => AMBER_L[2], spike: crystal(GLASS, { more: 0.06, heart: VIOLET_L, from: 0.7 }),
  chitin: over((q) => q.ny < -0.5, plain(CHITIN, 0.22), hide), ridge: plain(CHITIN, 0.24), pale: plain([0x5a3a3a, 0x7c5650, 0xa07a68, 0xc2a088, 0xdcc4a8, 0xf0e0c8], -0.04),
  claw: over((q) => q.z > 41 || vnoise(q.x / 2.6, q.y / 2.6, q.z / 2.6, 23) > 0.76, plain(CHITIN, 0.26), plain(CHITIN, 0.1, { mottle: 0.16, size: 3.4 })), horn: crystal(CHITIN, { more: 0.3 }), spur: crystal(GLASS, { more: 0.1, heart: VIOLET_L, from: 0.66 }),
  tooth: crystal(GLASS, { more: 0.34 }), tip: crystal(CHITIN, { more: 0.24 }), eye: () => AMBER_L[3], pupil: () => 0x120818,
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const SHUT = { nipL: [0.3, 0, 0], nipR: [0.3, 0, 0] };
const wide = (k = 1) => ({ foot0: [0.1 * k, 0, 0.08 * k, 0], foot1: [-0.1 * k, 0, 0.08 * k, 0], foot2: [0.16 * k, 0, 0, 0], foot3: [-0.16 * k, 0, 0, 0], foot4: [0.1 * k, 0, -0.1 * k, 0], foot5: [-0.1 * k, 0, -0.1 * k, 0] });
/** Six feet, each `k` of the way in to the body and `y` metres up. */
const drawn = (k, y) => Object.fromEntries(LEGS.flatMap(([, , s], i) => [1, -1].map((e, n) => [`foot${i * 2 + n}`, [-e * sin(s) * 0.85 * k, y, -cos(s) * 0.85 * k, 0]])));
const INDOORS = { whole: 1, free: 1, up: -0.42, 'head+': [0, 2, -7], 'stalk*': [0.9, 0, 0], 'feeler*': [0.9, 0.5, 0], 'clawL>': [4, 16, 17], 'clawL@': [-0.7, 0.1, 0.34], 'clawR>': [-6, 14, 15], 'clawR@': [0.6, 0, 0.5], ...SHUT, 'coxa0*~': -0.5, 'coxa1*~': -0.5, 'coxa2*~': -0.5, ...drawn(0.8, 0.34) };

/** The same with its feet still out of doors. */
const OUT = { 'coxa0*~': 0, 'coxa1*~': 0, 'coxa2*~': 0 };
const moves = {
  // The whole door, edge on, from as high as it goes.
  clawpress: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.56, { up: -0.06, pitch: -0.2, fwd: -0.3, turn: -0.2, 'clawL>': [17, 31, 17], 'clawL@': [0, 0.9, 0.3], nipL: [-0.7, 0, 0], 'stalk*': [-0.2, 0, 0], ...wide(0.6) }, 'io'],
      [-0.2, { up: 0.1, pitch: -0.3, fwd: -0.42, turn: -0.26, 'clawL>': [14, 34, 13], 'clawL@': [0, 1, -0.24], nipL: [-0.95, 0, 0], shake: 0.015, 'stalk*': [-0.4, 0, 0], ...wide(0.8) }, 'out'],
      [0, { up: -0.1, pitch: 0.24, fwd: 0.66, turn: 0.12, 'clawL>': [9, 17, 31], 'clawL@': [-0.06, -0.06, 1], nipL: [-0.6, 0, 0], shell: [0.1, 0, 0], ...wide() }, 'in'],
      [0.12, { up: -0.12, pitch: 0.28, fwd: 0.7, turn: 0.12, 'clawL>': [9, 16.6, 31.4], 'clawL@': [-0.06, -0.06, 1], nipL: [0.34, 0, 0], shell: [-0.06, 0, 0], ...wide() }, 'snap'],
      [0.44, { up: -0.1, pitch: 0.2, fwd: 0.6, turn: 0.1, 'clawL>': [9, 16, 31], 'clawL@': [-0.06, -0.06, 1], nipL: [0.34, 0, 0], ...wide() }], [0.95, null, 'io'],
    ],
  },
  // Side-on, the door first, and every foot of it at a run.
  sidescuttle: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.8, { turn: -PI / 2, whole: 1, up: -0.06, 'clawL>': [22, 15, 20], 'clawL@': [1, 0.1, 0.1], nipL: [-0.5, 0, 0], head: [0, 0.7, 0], 'stalk*': [0, 0, -0.3] }, 'io'],
      [-0.5, { turn: -PI / 2, whole: 1, up: -0.1, side: -0.1, fwd: -0.3, roll: 0.12, 'clawL>': [19, 15, 18], 'clawL@': [1, 0.2, 0], nipL: [0.3, 0, 0], head: [0, 0.9, 0], ...drawn(0.16, 0) }, 'out'],
      [-0.24, { turn: -PI / 2, whole: 1, up: -0.16, fwd: -0.46, roll: 0.18, 'clawL>': [18, 15, 18], 'clawL@': [1, 0.2, 0], nipL: [-0.8, 0, 0], head: [0, 0.9, 0], shake: 0.03, ...drawn(0.2, 0) }],
      [0, { turn: -PI / 2, whole: 1, up: 0.04, fwd: 0.3, roll: -0.16, 'clawL>': [25, 14, 17], 'clawL@': [1, 0, 0], nipL: [-0.5, 0, 0], head: [0, 0.9, 0], 'stalk*': [-0.1, 0, 0.5] }, 'in'],
      [0.5, { turn: -PI / 2, whole: 1, up: 0.02, fwd: 0.2, roll: -0.12, 'clawL>': [25, 14, 17], 'clawL@': [1, 0, 0], nipL: [-0.3, 0, 0], head: [0, 0.9, 0], 'stalk*': [-0.1, 0, 0.5] }],
      [0.68, { turn: -PI / 2, whole: 1, up: -0.1, roll: 0.14, 'clawL>': [24, 12, 18], 'clawL@': [1, 0, 0], nipL: [0.3, 0, 0], head: [0, 0.7, 0] }, 'out'], [1.25, null, 'io'],
    ],
  },
  // Indoors, and round.
  shellspin: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.76, { ...INDOORS, ...OUT, up: -0.2, free: 0, whole: 0, ...drawn(0.3, 0) }, 'io'], [-0.5, INDOORS, 'in'], [-0.22, { ...INDOORS, turn: 0.7, shake: 0.02, glow: 0.5 }, 'io'],
      [0.05, { ...INDOORS, up: -0.34, spin: -TAU * 0.8, glow: 1 }, 'in'], [0.6, { ...INDOORS, up: -0.36, spin: -TAU * 2.8, roll: 0.06, glow: 0.8 }, 'lin'], [0.95, { ...INDOORS, up: -0.42, spin: -TAU * 3 }, 'out'],
      [1.2, { up: 0.04, spin: -TAU * 3, roll: 0.1, 'stalk*': [-0.3, 0, 0.5] }, 'io'], [1.45, { spin: -TAU * 3, roll: -0.08, 'stalk*': [-0.2, 0, -0.4] }, 'io'], [1.7, { spin: -TAU * 3 }, 'io'],
    ],
  },
  // It shows you round the house.
  geodeburst: {
    wind: 1.4,
    rows: [
      [-1.4, null], [-0.8, { up: -0.16, pitch: 0.16, shell: [0.2, 0, 0], 'clawL>': [20, 13, 17], 'clawL@': [0.8, -0.1, 0.5], 'clawR>': [-15, 11, 18], 'clawR@': [-0.8, -0.1, 0.5], head: [-0.2, 0, 0], glow: 0.4, ...wide(1.4) }, 'io'],
      [-0.16, { up: -0.24, pitch: 0.24, shell: [0.34, 0, 0], 'clawL>': [21, 14, 16], 'clawL@': [0.9, 0, 0.4], 'clawR>': [-16, 12, 17], 'clawR@': [-0.9, 0, 0.4], head: [-0.3, 0, 0], 'stalk*': [0.4, 0, 0], 'shell~': -0.06, shake: 0.03, glow: 1.2, ...wide(1.6) }, 'io'],
      [0, { up: 0.1, pitch: -0.1, shell: [-0.16, 0, 0], 'shell~': 0.1, 'clawL>': [20, 20, 14], 'clawL@': [0.8, 0.6, 0.3], 'clawR>': [-15, 19, 15], 'clawR@': [-0.8, 0.6, 0.3], nipL: [-0.8, 0, 0], 'stalk*': [-0.4, 0, 0.3], glow: 2, ...wide(1.4) }, 'in'],
      [0.5, { up: 0.04, pitch: -0.06, shell: [-0.1, 0, 0], 'shell~': 0.04, 'clawL>': [20, 18, 14], 'clawL@': [0.8, 0.5, 0.3], 'clawR>': [-15, 17, 15], 'clawR@': [-0.8, 0.5, 0.3], nipL: [-0.6, 0, 0], glow: 1, shake: 0.02, ...wide(1.4) }], [1.1, null, 'io'],
    ],
  },
  // Both hands in the floor; and it pulls up what it has sown.
  crystalcrop: {
    wind: 1.4,
    rows: [
      [-1.4, null], [-0.96, { pitch: -0.1, 'clawL>': [14, 24, 22], 'clawL@': [0, -0.2, 1], 'clawR>': [-11, 22, 22], 'clawR@': [0, -0.3, 1] }, 'io'],
      [-0.74, { up: -0.14, pitch: 0.24, fwd: 0.16, 'clawL>': [12, 26, 24], 'clawL@': [-0.14, -0.7, 0.7], 'clawR>': [-10, 19, 23], 'clawR@': [0.1, -0.76, 0.64], ...SHUT, ...wide() }, 'in'],
      [-0.2, { up: -0.2, pitch: 0.3, fwd: 0.1, 'clawL>': [12, 26.6, 23.4], 'clawL@': [-0.16, -0.72, 0.68], 'clawR>': [-10, 19.4, 22.6], 'clawR@': [0.1, -0.78, 0.6], ...SHUT, shake: 0.03, glow: 0.7, ...wide(1.2) }, 'io'],
      [0, { up: 0.08, pitch: -0.24, fwd: -0.24, 'clawL>': [16, 30, 18], 'clawL@': [0.3, 0.7, 0.5], 'clawR>': [-12, 27, 19], 'clawR@': [-0.3, 0.7, 0.5], nipL: [-0.7, 0, 0], nipR: [-0.6, 0, 0], 'stalk*': [-0.3, 0, 0], glow: 1, ...wide(0.8) }, 'in'],
      [0.44, { up: 0.04, pitch: -0.18, fwd: -0.2, 'clawL>': [17, 28, 18], 'clawL@': [0.3, 0.6, 0.6], 'clawR>': [-12, 25, 19], 'clawR@': [-0.3, 0.6, 0.6], nipL: [-0.4, 0, 0], ...wide(0.8) }], [1, null, 'io'],
    ],
  },
};
const habits = [
  // One eye, and then the other.
  ['polishes', [[0.3, null], [0.9, { stalkR: [0.7, 0, -0.2], stalkL: [-0.1, 0, 0.2], 'clawR>': [-5.4, 17, 21.6], 'clawR@': [0.3, 0.8, 0.2], nipR: [0.2, 0, 0] }, 'io'], ...[1.2, 1.5, 1.8].map((t, i) => [t, { stalkR: [0.7, 0, i % 2 ? -0.3 : 0], 'clawR>': [-5.4, i % 2 ? 17 : 19.4, 21.6], 'clawR@': [0.3, 0.8, 0.2], nipR: [0.2, 0, 0] }, 'io']), [2.6, null, 'io']]],
  ['eats', [[0.3, null], [0.8, { pitch: 0.14, 'clawR>': [-9, 10, 25], 'clawR@': [0.1, -0.7, 0.8], nipR: [-0.5, 0, 0], 'stalk*': [0.3, 0, 0] }, 'io'], [1, { pitch: 0.14, 'clawR>': [-9, 9.4, 25], 'clawR@': [0.1, -0.7, 0.8], nipR: [0.3, 0, 0], 'stalk*': [0.3, 0, 0] }, 'snap'], [1.5, { 'clawR>': [-5, 10, 23], 'clawR@': [0.9, 0.1, 0], nipR: [0.3, 0, 0], 'mouth*': [-0.5, 0, 0] }, 'io'], [1.7, { 'clawR>': [-5, 10, 23], 'clawR@': [0.9, 0.1, 0], 'mouth*': [0.2, 0, 0] }], [1.9, { 'clawR>': [-5, 10, 23], 'clawR@': [0.9, 0.1, 0], 'mouth*': [-0.5, 0, 0] }], [2.1, { 'mouth*': [0.2, 0, 0] }], [2.6, null, 'io']]],
  // Somebody at the door? No.
  ['hides', [[0.3, null], [0.6, { ...INDOORS, ...OUT, up: -0.24, free: 0, whole: 0, ...drawn(0.3, 0) }, 'snap'], [1.7, { ...INDOORS, ...OUT, up: -0.24, free: 0, whole: 0, stalkL: [0.2, 0, 0], ...drawn(0.3, 0) }, 'io'], [2.3, { ...INDOORS, ...OUT, up: -0.2, free: 0, whole: 0, 'head+': [0, 1, -3], stalkL: [-0.2, 0.5, 0], stalkR: [0, -0.5, 0], ...drawn(0.3, 0) }, 'io'], [3.2, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.75, joints, pieces, paint, bounds: [-26, 30, -1, 50, -36, 50],
  legs: LEGS.map(([, , splay], i) => ({ swivel: `coxa${i}*`, splay, hip: `hip${i}*`, knee: `shin${i}*`, foot: `foot${i}_*`, bend: 1, sole: 2, toe: 0.4, heel: 0.4, wide: 0.5 })),
  feet: { lift: 0.34, stride: 0.8 }, every: 9,
  hands: [{ arm: 'armL', fore: 'foreL', hand: 'clawL', pole: [1, 0.5, -0.2] }, { arm: 'armR', fore: 'foreR', hand: 'clawR', pole: [-1, 0.5, -0.2] }],
  chains: [{ joints: ['stalkL'], stiff: 110, damp: 8, sway: 0.1, rate: 2.1, trail: 0.16, axis: 'z' }, { joints: ['stalkR'], stiff: 110, damp: 8, sway: -0.1, rate: 2.5, trail: 0.16, axis: 'z' }, { joints: ['feelerL'], stiff: 50, sway: 0.2, lift: 0.3, rate: 2.7, trail: 0.3 }, { joints: ['feelerR'], stiff: 50, sway: -0.16, lift: 0.3, rate: 3.1, trail: 0.3 }, { joints: ['mouthL'], sway: 0.12, rate: 5, stiff: 90 }, { joints: ['mouthR'], sway: -0.12, rate: 5, stiff: 90 }],
  gait: { sway: 1.6, bob: 1.2, roll: 1.4, lean: 0.2 },
  neck: [['head', 0.5]],
  stand: { 'clawL>': [14, 10.6, 23], 'clawL@': [-0.3, -0.08, 1], 'clawR>': [-10, 11, 22.6], 'clawR@': [0.3, -0.2, 1], nipL: [0.2, 0, 0] },
  going: { 'clawL>': [14, 13, 22.6], 'clawL@': [-0.3, 0.04, 1] },
  hunt: { up: 0.06, 'clawL>': [17, 19, 21], 'clawL@': [-0.24, 0.3, 1], 'clawR>': [-12, 17, 22], 'clawR@': [0.2, 0.3, 1], nipL: [-0.4, 0, 0], nipR: [-0.3, 0, 0], 'stalk*': [-0.1, 0, 0.14] },
  moves, habits,
  dies: {
    gone: 2.8, falls: 0.7,
    rows: [
      [0, null], [0.24, { up: 0.12, pitch: -0.24, 'clawL>': [18, 27, 18], 'clawL@': [0.3, 0.9, 0.3], 'clawR>': [-13, 25, 18], 'clawR@': [-0.3, 0.9, 0.3], 'nip*': [-0.9, 0, 0], 'stalk*': [-0.5, 0, 0.4], glow: 2 }, 'out'],
      [0.66, { up: -0.44, pitch: 0.1, roll: 0.14, shell: [0.1, 0, 0.1], 'clawL>': [22, 8, 20], 'clawL@': [0.5, -0.1, 0.8], 'clawR>': [-15, 6, 20], 'clawR@': [-0.5, -0.2, 0.8], 'nip*': [-0.4, 0, 0], 'stalk*': [0.6, 0, 0.6], glow: 0.8, ...wide(2.2) }, 'in'],
      [0.82, { up: -0.4, pitch: 0.06, roll: 0.1, shell: [0.04, 0, 0.06], 'clawL>': [22, 9, 20], 'clawL@': [0.5, -0.1, 0.8], 'clawR>': [-15, 6.4, 20], 'clawR@': [-0.5, -0.2, 0.8], 'nip*': [-0.5, 0, 0], 'stalk*': [0.8, 0, 0.6], glow: 0.3, ...wide(2.2) }, 'out'],
      [2.8, { up: -0.44, pitch: 0.1, roll: 0.14, shell: [0.12, 0, 0.2], 'clawL>': [22, 8, 20], 'clawL@': [0.5, -0.12, 0.8], 'clawR>': [-15, 6, 20], 'clawR@': [-0.5, -0.2, 0.8], nipL: [0.1, 0, 0], 'stalk*': [1.5, 0, 0.6], 'feeler*': [1, 0, 0], glow: -0.25, ...wide(2.2) }, 'io'],
    ],
    // What was in the house comes out of it.
    then: last([0.66, (g, m, at) => { const p = at(0.1, 1.2); boom(g, GLASSY, p.x, m.y, p.z, 4, { k: 1, light: 5 }); scatter(g, p.x, p.y, p.z, [...LIT.chips, WARM.hue, GLASSY.hi], 46, 8, 0.2, 1.4, 9, 7); thud(g, 36, 120, 0.26); chime(g, 392, 0.12, 4); }]),
    balls: [['body', 0, 0, 4, 3.4], ['clawL', 0, 0, 8, 4.6], ['clawR', 0, 0, 3, 2]],
  },
  strikers: [['clawL', 'claw'], ['clawR', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('geodeback', SPEC, {
  look: L, rageText: 'The house is angry!', height: 2.4, flare: [0.6, 0.45, 0.5], head: { fwd: 1, up: 1.2 },
  tones: { clawpress: [90, 0.7, 'sawtooth'], sidescuttle: [180, 0.8, 'square'], shellspin: [70, 0.9, 'triangle'], geodeburst: [320, 1.1, 'sine'], crystalcrop: [110, 1, 'triangle'] },
  live(m, i) {
    if (i.wind === 'geodeburst') { const p = i.point(-0.2, 1.5, 0); gather(m, LIT, p, { rate: 40, r: 4.6, size: 0.14 }); gather(m, WARM, p, { rate: 16, r: 3, key: 'warm' }); }
    if (i.hit === 'sidescuttle' || (i.wind === 'sidescuttle' && i.at > -0.5)) for (const { R } of monsterEvents(m, 'scrabble', 34)) { const p = i.point((R() - 0.5) * 1.6, 0.06, (R() - 0.5) * 2.2); m.game.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 4, 1 + 2.5 * R(), (R() - 0.5) * 4, L.chips[(R() * 4) | 0], 0.12, 0.6, 8, 1); }
    if (i.hit === 'shellspin') for (const { R } of monsterEvents(m, 'grinds', 70)) { const a = R() * TAU; const p = i.point(cos(a) * 1.1, 0.1, sin(a) * 1.1); m.game.vfx.spark?.(p.x, p.y, p.z, cos(a + 1.3) * 9, 1 + R() * 3, sin(a + 1.3) * 9, [LIT.hi, LIT.hue, WARM.hue][(R() * 3) | 0], 0.1, 0.5, 6); }
    if (i.wind === 'crystalcrop' && i.at > -0.74) for (const { R } of monsterEvents(m, 'sows', 20)) { const p = i.point(1.5 + R() * 0.8, 0.1, (R() - 0.5) * 1.6); m.game.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 2, 2 + R() * 2, (R() - 0.5) * 2, [...L.chips, LIT.hue][(R() * 5) | 0], 0.13, 0.5, 9, 1); }
  },
  strikes: {
    clawpress(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.3, light: 3 });
      // And shut: what it has hold of goes to pieces.
      later(g, 0.12, () => { sprout(g, q.x, q.y, q.z, q.r * 0.8, 2.4, { n: 7, hold: 0.24 }); scatter(g, q.x, q.y + 0.6, q.z, GLASSY.chips, 20, 7, 0.16, 0.9, 10, 4); sfx(900, 0.12, 'square', 0.1, -600); });
      thud(g, 40, 130, 0.28);
      shake(0.7);
    },
    sidescuttle(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0, s.l, s.w, { secs: 0.5, k: 0.6, streak: false });
      for (let n = 0; n < 8; n++) later(g, 0.06 * n, () => { thud(g, 70 + (n % 3) * 16, 300, 0.07); const d = (n / 8) * s.l, e = (n % 2 ? 1 : -1) * s.w * 0.36; scatter(g, x + sin(yaw) * d + cos(yaw) * e, y + 0.3, z + cos(yaw) * d - sin(yaw) * e, GLASSY.chips, 6, 5, 0.13, 0.7, 9, 3); });
      sfx(150, 0.6, 'square', 0.1, 120);
      shake(0.6);
    },
    shellspin(m, { g, s, x, y, z, sfx, shake }) {
      for (let n = 0; n < 12; n++) later(g, 0.045 * n, () => {
        const a = m.yaw - n * 1.57, r = s.r * (0.5 + 0.3 * (n % 2));
        g.vfx.slashArc(x, y + 0.9 + 0.3 * (n % 3), z, a, { radius: s.r * (0.7 + 0.1 * (n % 4)), thick: 1.3, sweep: 2, color: n % 2 ? LIT.hue : WARM.hue, life: 0.24 });
        scatter(g, x + sin(a) * r, y + 0.3, z + cos(a) * r, L.chips, 7, 6, 0.16, 0.8, 9, 3);
      });
      ringOf(g, L, x, y, z, 1.6, s.r, { secs: 0.3, n: 12, k: 0.35 });
      sfx(90, 0.9, 'sawtooth', 0.16, 160);
      shake(0.7);
    },
    geodeburst(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const h = point(-0.1, 1.6, 0);
      boom(g, LIT, h.x, y, h.z, 3, { k: 0.6, light: 7, crack: false });
      lines.forEach((a, n) => later(g, 0.018 * n, () => {
        const K = n % 2 ? WARM : LIT;
        beam(g, K, h, { x: x + sin(a) * s.l * 0.7, y: y + 0.3, z: z + cos(a) * s.l * 0.7 }, 0.9, 0.34);
        lane(g, K === WARM ? GLASSY : LIT, x, y, z, a, 2, s.l, s.w, { secs: 0.26, k: 0.4, tear: n % 2 === 0 });
        for (const d of [0.4, 0.68, 0.95]) later(g, 0.24 * d, () => spire(g, K, x + sin(a) * s.l * d, y, z + cos(a) * s.l * d, 0.6, 2.6 - d, { hold: 0.3 }));
      }));
      chime(g, 523, 0.13, 4);
      sfx(200, 0.8, 'sawtooth', 0.14, 300);
      shake(0.7);
    },
    crystalcrop(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('crystalcrop', x, z, yaw).forEach((q, n) => later(g, 0.035 * n, () => {
        boom(g, L, q.x, y, q.z, q.r, { k: 0.6, light: 2 });
        sprout(g, q.x, y, q.z, q.r, 3.6, { looks: n % 2 ? [GLASSY, GLASSY, WARM] : [WARM, GLASSY], turn: n });
        sfx(220 + n * 40, 0.25, 'triangle', 0.09, 160);
      }));
      thud(g, 46, 170, 0.26);
      shake(0.7);
    },
  },
});
