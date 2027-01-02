import { ell, hoop as band, loft, path, slab } from '../../giantForm.js';
import { boom, edge, gather, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { shard } from '../carve.js';
import { curl, curled, scroll, spot, weathered } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, JADE_L, JADE_R, LACQUER, STONE_J, glowing, metal, over, plain, worn } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * Old Threshold, the Gate Lion: one of a pair, and nobody has liked to ask him about the other. Cut from a single block of jade that the weather has been at for
 * longer than there has been a gate. He was given a pearl to keep under his paw. He has never once kept it there.
 */
const { cos, hypot, PI, sin } = Math;
const [L, ROCK, GILT] = [GIDRA_LOOKS.jade, GIDRA_LOOKS.jadestone, GIDRA_LOOKS.gold];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const ROUND = 7.4;
const joints = {
  chest: [null, [0, 23, 6]],
  rump: ['chest', [0, 22, -7]],
  neck: ['chest', [0, 29, 10]],
  head: ['neck', [0, 36, 14]],
  jaw: ['head', [0, 32.4, 16]],
  'ear*': ['head', [8, 42.6, 12]],
  bell: ['chest', [0, 24, 18.6]],
  'arm*': ['chest', [6.8, 22, 9]],
  'fore*': ['arm*', [8, 12.6, 7.6]],
  'paw*': ['fore*', [8, 3.4, 10]],
  'thigh*': ['rump', [5.6, 20, -11]],
  'shank*': ['thigh*', [7.6, 11.8, -7.4]],
  'hock*': ['shank*', [7.6, 3.4, -12.6]],
  tail1: ['rump', [0, 24, -16.4]],
  tail2: ['tail1', [0, 30.6, -20.6]],
  tail3: ['tail2', [0, 38, -20.6]],
  pearl: [null, [0, ROUND, 27.4]],
};
const sides = (f) => [1, -1].flatMap(f);
/** A paw as a mason cuts one: a cushion and four round toes, each with its nail. */
const paw = (x, z) => [
  ell('limb', [x, 3, z + 0.4], [4.2, 3.2, 4.4]),
  ...[-2.9, -1, 1, 2.9].flatMap((a, i) => [ell('toe', [x + a, 2, z + 4.2 - Math.abs(a) * 0.3], [1.15, 2.1, 2.2], { hard: true }), shard('nail', [x + a, 1.2, z + 5.6 - Math.abs(a) * 0.3], [a * 0.05, -0.4, 1], 1.8, 0.7, { n: 4, turn: i, back: 0.8 })]),
];
/** Curls round (0, y) at `z`, `r` out, from one side of the chin over the top to the other. */
const ruff = (y, z, r, n, size, { from = -0.72, to = PI + 0.72, lean = 0.3, tag = 'mane' } = {}) => Array.from({ length: n }, (_, i) => {
  const a = from + (i / (n - 1)) * (to - from);
  const s = size * (0.94 + 0.12 * ((i * 5) % 3) / 2);
  return curl(tag, [cos(a) * r, y + sin(a) * r * 1.02, z], [s, s, s * 0.82], [cos(a), sin(a), lean], { hand: cos(a) < 0 ? -1 : 1, turns: 1.35, deep: 0.1 });
});
const flame = (tag, p, list) => list.map(([d, len, r], i) => shard(tag, p, d, len, r, { n: 5, turn: i * 0.6, back: r, tip: 0.72, flat: 0.7 }));

const pieces = {
  chest: { K: 1.45, shapes: [
    loft('hide', 'z', [[-6, 0, 22.4, 6.4, 5.8, 6.6], [0, 0, 22, 7.6, 6.8, 8], [6, 0, 21.8, 8.8, 7.8, 9], [11, 0, 22.8, 8, 7.4, 8.2], [15, 0, 24, 5.6, 5.8, 6]]),
    path('hide', [[0, 24, 9], [0, 31, 12]], 7.6, 6.4),
    ...[0.1, 0.62, PI - 0.62, PI - 0.1].map((a) => curl('mane', [cos(a) * 9.4, 27 + sin(a) * 9.4, 4.6], [3.6, 3.6, 3], [cos(a), sin(a), 0.1], { hand: cos(a) < 0 ? -1 : 1, turns: 1.35, deep: 0.1 })),
    ...[[0, 30.6, -2.4, 3], [4.4, 29.4, -2.8, 2.7], [-4.4, 29.4, -2.8, 2.7], [0, 29, -6.4, 2.4]].map(([x, y, z, r]) => curl('mane', [x, y, z], [r, r * 0.9, r], [x * 0.1, 1, -0.3], { hand: x < 0 ? -1 : 1, turns: 1.3, deep: 0.1 })),
    // The collar he was put on his step in.
    band('strap', [0, 26.6, 11.6], 8, 1.3, 'y', { h: 1.5, sq: 0.98 }), ...sides((s) => [3, 6.2].map((x) => ell('stud', [x * s, 26.6, 11.6 + Math.sqrt(8.3 ** 2 - x * x)], 0.95, { hard: true }))),
  ] },
  bell: [ell('stud', [0, 22.2, 20], [2.9, 2.8, 2.7], { hard: true }), band('dark', [0, 21.8, 20], 2.7, 0.42, 'y'), slab('dark', [0, 20.4, 22.2], [0.36, 1.2, 0.8], 0.1), band('stud', [0, 25.2, 19.6], 0.9, 0.42, 'x')],
  rump: { K: 1.45, shapes: [
    loft('hide', 'z', [[-18.4, 0, 22.4, 0.8, 0.8, 0.8], [-17, 0, 22, 4, 4, 4.2], [-13.6, 0, 21, 7.2, 5.8, 6.4], [-9, 0, 21.4, 7.2, 5.8, 6], [-4, 0, 22, 6.6, 5.8, 6]]),
    ...[-7.4, -10.4, -13.2].map((z, i) => curl('mane', [0, 27.4 - i * 0.5, z], [2, 1.8, 2], [0, 1, -0.2], { hand: i % 2 ? 1 : -1, turns: 1.3 })),
  ] },
  neck: [
    path('hide', [[0, 28, 9], [0, 34, 11]], 7.4, 7.2),
    ...ruff(34, 6.6, 9.8, 8, 4, { from: -0.5, to: PI + 0.5, lean: -0.35 }),
  ],
  head: { K: 1.6, shapes: [
    // The block of it, the long flat nose, and the two cushions of the lip.
    loft('face', 'z', [[6, 0, 37.4, 6, 6, 5], [10, 0, 37.6, 8, 7, 5.8], [15, 0, 37.2, 8, 6.2, 5], [19, 0, 36.2, 7, 4.4, 3.6], [23, 0, 35.4, 5.6, 3, 2.6], [25.4, 0, 35.6, 4, 2.2, 2.2], [26.4, 0, 35.8, 0.6, 0.6, 0.6]]),
    path('face', [[0, 41.6, 14.6], [0, 38.6, 24]], 2.7, 2.1), ...sides((s) => [ell('face', [3.9 * s, 35, 22.6], [3.2, 2.6, 3.6]), ell('face', [5.8 * s, 38.4, 16.4], [2.8, 2.4, 3])]),
    ell('nose', [0, 38.8, 25], [3.4, 1.7, 1.7], { hard: true }), ...sides((s) => [ell('dark', [1.7 * s, 38.5, 26.4], [0.9, 0.7, 0.7], { hard: true }), ell('nose', [3.1 * s, 38.4, 24.8], [1.3, 1.3, 1.4], { hard: true })]),
    // Eyes that have been open since it was finished.
    ...sides((s) => [
      ell('rim', [4.3 * s, 40.8, 18.4], [2.7, 2.2, 1.9], { hard: true }), ell('eye', [4.4 * s, 40.8, 19.7], [2, 1.5, 1.4], { hard: true }), ell('dark', [3.9 * s, 40.5, 21], [0.75, 0.85, 0.5], { hard: true }),
      slab('face', [4.5 * s, 42.3, 20], [3, 0.95, 1.8], 0.6, { hard: true, rot: [0.1, -0.2 * s, 0.3 * s] }),
    ]),
    ...sides((s) => [[2.7, 43.6, 20.4, 2], [6, 44.9, 18.8, 2.2], [9, 45.4, 16, 1.7]].map(([x, y, z, r]) => curl('brow', [x * s, y, z], [r, r, r * 0.9], [0.2 * s, 0.3, 1], { hand: s, turns: 1.3, deep: 0.1 }))),
    ...sides((s) => [[4.6, 32.7, 22.6, -0.1, 4], [2.6, 32.7, 24.6, 0, 2.2], [1, 32.7, 25, 0, 1.9], [5.6, 32.8, 19.6, 0, 2]].map(([x, y, z, a, l]) => shard('fang', [x * s, y + 0.8, z], [a * s, -1, 0.05], l, l > 3 ? 1 : 0.8, { n: 4, back: 0.8 }))),
    ell('mouth', [0, 33.2, 19], [5, 1, 5], { hard: true }),
    ...ruff(38, 10.6, 10.4, 10, 3.7, { from: -0.5, to: PI + 0.5, lean: 0.9, tag: 'gilt' }),
    ...[-3.4, 0, 3.4].map((x, i) => curl('gilt', [x, 46 + (i === 1 ? 1.2 : 0), 12.4], [2.8, 2.7, 2.4], [x * 0.1, 0.4, 1], { hand: x < 0 ? -1 : 1, turns: 1.3 })),
  ] },
  jaw: [
    loft('face', 'z', [[13, 0, 31.2, 5.6, 1.9, 2.4], [18, 0, 30.6, 5.6, 1.7, 2.4], [22, 0, 30.4, 4.4, 1.5, 2], [24, 0, 30.4, 2.8, 1.1, 1.4], [24.8, 0, 30.4, 0.6, 0.5, 0.6]]),
    path('tongue', [[0, 32, 15], [0, 32.5, 20], [0, 32, 24]], 2.1, 1.5, { hard: true }),
    ...sides((s) => [[4.2, 21.4, 3], [2.4, 23.4, 1.7], [0.8, 24, 1.5]].map(([x, z, l]) => shard('fang', [x * s, 31.4, z], [0, 1, 0.1], l, 0.8, { n: 4, back: 0.8 }))),
    ...[[0, 28, 22, 2.2], [2.9, 28.4, 20.4, 2], [-2.9, 28.4, 20.4, 2], [5, 29.6, 17.4, 2], [-5, 29.6, 17.4, 2], [0, 26, 20, 1.8]].map(([x, y, z, r]) => curl('mane', [x, y, z], r, [x * 0.12, -0.3, 1], { hand: x < 0 ? -1 : 1, turns: 1.3 })),
  ],
  'ear*': [loft('face', 'y', [[41, 8, 12.4, 2.4, 1.6, 1.6], [44, 9.6, 12, 2.8, 1.7, 1.6], [47, 11.4, 11.4, 1.8, 1.1, 1.1], [49.4, 12.6, 10.8, 0.6, 0.5, 0.5]], { hard: true }), ell('mouth', [9.8, 44.4, 13.6], [1.5, 2.2, 0.6], { hard: true, rot: [0, 0, -0.5] })],
  'arm*': [path('limb', [[6.4, 24, 8.4], [7.6, 18, 8.4], [8, 12.6, 7.6]], 5.6, 4), ...flame('tuft', [9, 14, 4.4], [[[0.3, 0.6, -1], 7, 1.7], [[0.4, 1.2, -0.7], 6.4, 1.5], [[0.2, 0, -1], 5.4, 1.4]])],
  'fore*': [path('limb', [[8, 12.6, 7.6], [8, 8, 8.6], [8, 3.6, 10]], 4, 3.3), band('cuff', [8, 6.4, 9], 3.4, 0.8, 'y', { h: 1.2 })],
  'paw*': paw(8, 10),
  'thigh*': [path('limb', [[5.4, 20.4, -11], [7.2, 16, -9], [7.6, 11.8, -7.4]], 6, 3.8)],
  'shank*': [path('limb', [[7.6, 11.8, -7.4], [7.6, 8, -11.6], [7.6, 3.6, -12.6]], 3.7, 2.9), ...flame('tuft', [8, 8.6, -14], [[[0.2, 0.8, -1], 6, 1.5], [[0.3, 0.1, -1], 4.6, 1.3]])],
  'hock*': paw(7.6, -12.6),
  tail1: [path('hide', [[0, 23, -15], [0, 30.6, -20.6]], 2.8, 2.5), curl('mane', [0, 26.6, -20], [2.6, 2.6, 2.6], [1, 0, 0]), ...sides((s) => [curl('mane', [2.6 * s, 29.4, -20.4], [2.6, 2.6, 2.6], [s, 0, -0.5], { hand: s })])],
  tail2: [path('hide', [[0, 30.6, -20.6], [0, 38, -20.6]], 2.5, 2), ...sides((s) => [[3, 33.4, 3], [3.2, 37.6, 2.8]].map(([x, y, r]) => curl('mane', [x * s, y, -20.8], [r, r, r * 0.9], [s, 0.2, 0.2], { hand: s }))), curl('mane', [0, 35.4, -23.2], 2.7, [0, 0, -1])],
  tail3: [...flame('tuft', [0, 37, -20.6], [[[0, 1, 0.14], 15, 3.4], [[0.5, 1, 0], 12, 2.8], [[-0.5, 1, 0], 12, 2.8], [[0, 1, -0.5], 11, 2.6]]), ...sides((s) => [curl('mane', [2.9 * s, 40.8, -20.2], 2.5, [s, 0.2, 0.6], { hand: s })])],
  pearl: { bounds: [-9, 9, -1, 17, 18, 37], K: 1.4, shapes: [
    ell('pearl', [0, ROUND, 27.4], ROUND - 0.5),
    band('inlay', [0, ROUND, 27.4], ROUND - 0.6, 0.6, 'x', { h: 2 }), ...sides((s) => [ell('inlay', [(ROUND - 0.5) * s, ROUND, 27.4], [0.7, 2.6, 2.6], { hard: true })]),
  ] },
};
// The arm's own side carries a scroll of gold; the same on the haunch.
const clean = plain(JADE_R, 0.02, { mottle: 0.16 });
const grey = worn(STONE_J, -0.04, 0.2, 1.4);
const hide = weathered(clean, grey, (q) => 0.34 + (14 - q.y) * 0.022, 4.4);
const inlaid = (...marks) => over((q) => marks.some((f) => f(q)), metal(GOLD, 0.04), hide);
const paint = {
  hide, limb: inlaid(scroll([11, 19, 9], [1, 0.1, 0.2], 5, 2, 0.26), scroll([11, 17.6, -10], [1, 0, 0], 5, 2, 0.26)),
  face: weathered(clean, grey, (q) => (q.y > 42 || q.z < 12 ? 0.44 : 0.24), 3.4), nose: plain(JADE_R, -0.1), rim: metal(GOLD, 0),
  mane: curled(JADE_R, { more: -0.16 }), gilt: curled(JADE_R, { more: -0.16, inlay: GOLD }), brow: curled(GOLD, { more: -0.02 }), toe: hide, nail: metal(GOLD, 0.06), tuft: weathered(plain(JADE_R, 0.14), grey, () => 0.3, 3),
  eye: (q) => JADE_L[q.nz > 0.9 ? 3 : 2], dark: () => 0x08100c, fang: plain([0x6a6454, 0xa39b84, 0xd8d0b8], 0.3), mouth: plain(LACQUER, -0.16), tongue: plain(LACQUER, 0.1),
  strap: plain(LACQUER, 0, { mottle: 0.05 }), stud: metal(GOLD, 0.1), cuff: metal(GOLD, 0), inlay: metal(GOLD, 0.1),
  pearl: (q) => (q.ny > 0.94 || q.nz > 0.96 ? JADE_L[4] : glowing(JADE_L, -0.06)(q)),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const CROUCH = { up: -0.26, pitch: 0.08, neck: [0.14, 0, 0], head: [-0.16, 0, 0], tail1: [0.3, 0, 0] };
/** On his hind legs, as on a shield. */
const REARED = { up: 0.34, fwd: -0.3, pitch: -0.72, rump: [0.3, 0, 0], neck: [0.3, 0, 0], head: [0.3, 0, 0], 'hind*': [0.06, 0, 0.3, 0], tail1: [0.7, 0, 0] };
const moves = {
  // Up on his haunches with the one paw over his head; and the step cracks under it.
  pawstamp: {
    wind: 0.95,
    rows: [
      [-0.95, null], [-0.6, { ...CROUCH, fwd: -0.3, 'pearl+': [16, 0, -4] }, 'io'], [-0.24, { ...REARED, foot0: [0, 0.7, 0.3, -0.5], foot1: [0.1, 1.5, 0.5, -0.9], head: [0.4, -0.3, 0], jaw: [0.3, 0, 0], roll: 0.1, 'pearl+': [22, 0, -6] }, 'out'],
      [-0.1, { ...REARED, pitch: -0.8, foot0: [0, 0.74, 0.3, -0.5], foot1: [0.1, 1.66, 0.4, -1], head: [0.44, -0.3, 0], jaw: [0.4, 0, 0], roll: 0.14, glow: 0.3, 'pearl+': [22, 0, -6] }],
      [0, { up: -0.24, fwd: 0.84, pitch: 0.28, neck: [0.1, 0, 0], head: [-0.2, 0, 0], jaw: [0.5, 0, 0], foot0: [0.06, 0, 1, 0], foot1: [0.12, 0, 1.6, 0], 'hind*': [0.06, 0, 0.6, 0], roll: -0.12, glow: 0.5, 'pearl+': [22, 0, -6] }, 'in'],
      [0.1, { up: -0.32, fwd: 0.88, pitch: 0.34, neck: [0.2, 0, 0], head: [-0.2, 0, 0], jaw: [0.3, 0, 0], foot0: [0.06, 0, 1, 0], foot1: [0.12, 0, 1.6, 0], 'hind*': [0.06, 0, 0.6, 0], roll: -0.14, shake: 0.03, 'pearl+': [22, 2, -6] }, 'out'],
      [0.4, { up: -0.24, fwd: 0.7, pitch: 0.2, head: [-0.2, 0.3, 0], foot0: [0.06, 0, 0.9, 0], foot1: [0.12, 0, 1.3, 0], 'hind*': [0.06, 0, 0.5, 0], 'pearl+': [20, 0, -2] }], [1, null, 'io'],
    ],
  },
  // He takes it back under his chin, sets it spinning, and puts his whole head behind it. It comes back. It always does.
  pearlroll: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.7, { ...CROUCH, fwd: -0.5, 'feet*': [0.1, 0, -0.1, 0], 'pearl+': [0, 0, -3], foot0: [-0.3, 0.62, 0.5, 0.5] }, 'io'], [-0.3, { up: -0.44, fwd: -0.6, pitch: 0.16, neck: [0.5, 0, 0], head: [0.1, 0, 0], rump: [-0.14, 0, 0], tail1: [-0.2, 0, 0], tail2: [-0.3, 0, 0], 'feet*': [0.14, 0, -0.12, 0], 'pearl+': [0, 0, -5], glow: 0.5, shake: 0.016 }, 'io'],
      [-0.1, { up: -0.44, fwd: -0.68, pitch: 0.18, neck: [0.56, 0, 0], head: [0.1, 0, 0], rump: [-0.16, 0, 0], tail1: [-0.3, 0, 0], tail2: [-0.3, 0, 0], 'feet*': [0.14, 0, -0.12, 0], 'pearl+': [0, 0, -6], glow: 0.8, shake: 0.03 }],
      [0, { up: -0.2, fwd: 0.5, pitch: 0.02, neck: [0.4, 0, 0], head: [-0.5, 0, 0], tail1: [0.5, 0, 0], 'feet*': [0.1, 0, 0.7, 0], 'hind*': [0, 0, 0.3, 0], 'pearl+': [0, 0, 24], glow: 0.6 }, 'in'],
      [0.34, { up: -0.1, fwd: 0.6, neck: [0.1, 0, 0], head: [-0.3, 0, 0], jaw: [0.3, 0, 0], 'feet*': [0.1, 0, 0.7, 0], 'hind*': [0, 0, 0.3, 0], 'pearl+': [0, 0, 192] }, 'lin'],
      [0.6, { up: -0.1, fwd: 0.4, neck: [-0.1, 0, 0], head: [-0.1, 0.2, 0.2], 'feet*': [0.1, 0, 0.5, 0], 'hind*': [0, 0, 0.3, 0], 'pearl+': [0, 0, 200] }, 'out'], [1.5, { 'pearl+': [0, 0, 6] }, 'io'], [1.6, null, 'io'],
    ],
  },
  // All the air on the step goes into him, and then it is all of it told to go away.
  gateroar: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.7, { up: 0.06, fwd: -0.3, pitch: -0.2, neck: [-0.3, 0, 0], head: [-0.3, 0, 0], jaw: [0.2, 0, 0], 'ear*': [0, 0, 0.3] }, 'io'],
      [-0.2, { up: 0.12, fwd: -0.5, pitch: -0.34, sq: -0.2, neck: [-0.44, 0, 0], head: [-0.34, 0, 0], jaw: [0.14, 0, 0], 'ear*': [-0.3, 0, 0.5], glow: 0.7, 'head~': 0.06, 'neck~': 0.12 }, 'io'],
      [0, { up: -0.16, fwd: 0.44, pitch: 0.12, neck: [0.24, 0, 0], head: [-0.66, 0, 0], jaw: [0.95, 0, 0], 'ear*': [-0.6, 0, 0], shake: 0.03, glow: 1, 'head~': 0.12, tail1: [-0.4, 0, 0], 'feet*': [0.16, 0, 0.24, 0] }, 'in'],
      [0.5, { up: -0.14, fwd: 0.36, pitch: 0.1, neck: [0.2, 0, 0], head: [-0.6, 0, 0], jaw: [0.9, 0, 0], 'ear*': [-0.6, 0, 0], shake: 0.035, glow: 0.8, 'head~': 0.1, tail1: [-0.4, 0, 0], 'feet*': [0.16, 0, 0.24, 0] }], [1.1, null, 'io'],
    ],
  },
  // Round after his own tail, and everything that is not him out of the way of it: the pearl goes round too.
  manewhirl: {
    wind: 1,
    rows: [
      [-1, null], [-0.45, { ...CROUCH, turn: 0.5, neck: [0.1, 0.5, 0], head: [-0.1, 0.5, 0], rump: [0, -0.4, 0], tail1: [0.2, -0.5, 0] }, 'io'], [-0.2, { ...CROUCH, up: -0.34, turn: 0.66, neck: [0.1, 0.6, 0], head: [-0.1, 0.5, 0], rump: [0, -0.5, 0], tail1: [0.2, -0.6, 0], glow: 0.3 }, 'out'],
      [0.06, { up: 0.1, spin: -PI * 1.1, roll: 0.16, free: 1, neck: [0, -0.4, 0.3], head: [0, -0.3, 0.4], rump: [0, 0.3, 0], tail1: [-0.9, 0.5, 0], 'feet*': [0.1, 0.2, 0.3, 0], 'hind*': [0.1, 0.2, -0.2, 0], glow: 0.5 }, 'in'],
      [0.36, { up: 0.06, spin: -TAU, roll: 0.08, free: 1, neck: [0, -0.3, -0.2], head: [0, -0.2, -0.4], tail1: [-0.5, 0.4, 0], 'feet*': [0.1, 0.1, 0, 0], 'hind*': [0.1, 0.1, 0, 0] }, 'out'],
      [0.48, { ...CROUCH, spin: -TAU, neck: [0.1, 0, 0.3], head: [0, 0, -0.3] }, 'in'], [0.66, { spin: -TAU, up: -0.14, neck: [0.1, 0, -0.2], head: [0, 0, 0.34] }], [1, null, 'io'],
    ],
  },
  // Three bounds down the hall, each bigger than the last, and the pearl bouncing along before him.
  threebounds: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.86, { ...CROUCH, up: -0.34, fwd: -0.2, rump: [-0.1, 0.2, 0] }, 'io'], [-0.66, { ...CROUCH, up: -0.34, fwd: -0.24, rump: [-0.1, -0.2, 0], tail1: [0, 0.5, 0] }], [-0.48, { ...CROUCH, up: -0.4, fwd: -0.3, rump: [-0.1, 0.2, 0], tail1: [0, -0.5, 0], glow: 0.3 }],
      [-0.2, { up: 0.9, gone: 0.1, pitch: -0.3, free: 1, neck: [-0.2, 0, 0], jaw: [0.4, 0, 0], rump: [-0.3, 0, 0], 'feet*': [0.1, 0.4, 0.6, 0], 'hind*': [0, 0.1, -0.6, 0.8], 'pearl+': [0, 14, 8] }, 'out'],
      [0, { up: -0.34, gone: 0.3, pitch: 0.2, head: [-0.2, 0, 0], jaw: [0.5, 0, 0], 'feet*': [0.1, 0, 0.5, 0], 'hind*': [0.1, 0, 0.4, 0], 'pearl+': [0, 0, 12] }, 'in'],
      [0.12, { up: 1.1, gone: 0.55, pitch: -0.24, free: 1, rump: [-0.3, 0, 0], jaw: [0.5, 0, 0], 'feet*': [0.1, 0.4, 0.6, 0], 'hind*': [0, 0.1, -0.6, 0.8], 'pearl+': [0, 18, 12] }, 'out'],
      [0.24, { up: -0.3, gone: 0.72, pitch: 0.2, head: [-0.2, 0, 0], jaw: [0.5, 0, 0], 'feet*': [0.1, 0, 0.5, 0], 'hind*': [0.1, 0, 0.4, 0], 'pearl+': [0, 0, 14] }, 'in'],
      [0.38, { up: 1.5, gone: 0.95, pitch: -0.3, free: 1, rump: [-0.3, 0, 0], jaw: [0.6, 0, 0], 'feet*': [0.1, 0.5, 0.6, 0], 'hind*': [0, 0.1, -0.6, 0.8], 'pearl+': [0, 26, 14] }, 'out'],
      [0.52, { up: -0.34, gone: 1, free: 1, pitch: 0.18, sq: 0.2, head: [-0.24, 0, 0], jaw: [0.6, 0, 0], 'feet*': [0.2, 0, 0.6, 0], 'hind*': [0.2, 0, 0.4, 0], 'pearl+': [0, 0, 16], glow: 0.5 }, 'in'],
      [0.8, { up: -0.2, gone: 1, free: 1, 'feet*': [0.1, 0, 0.3, 0], 'pearl+': [0, 0, 6] }], [1.3, null, 'io'],
    ],
  },
};
const habits = [
  // He has only the one game.
  ['plays', [[0.3, { foot0: [-0.3, 0.6, 0.5, 0.4] }], [0.7, { foot0: [-0.1, 0.7, 0.3, 0], 'pearl+': [0, 0, 0], head: [0.2, 0.2, 0.2] }, 'io'], [1, { foot0: [-0.5, 0.2, 0.7, 0], 'pearl+': [-17, 0, 0], head: [0.3, -0.5, 0], rump: [0, 0.2, 0] }, 'in'], [1.5, { foot1: [0.1, 0.8, 0.5, 0], 'pearl+': [-20, 0, 0], head: [0.3, -0.5, -0.2], up: -0.1 }, 'out'], [1.8, { foot1: [0.5, 0.2, 0.7, 0], 'pearl+': [14, 0, 2], head: [0.3, 0.4, 0], tail1: [0, 0.4, 0] }, 'in'], [2.3, { foot0: [0.4, 0.7, 0.5, 0.3], 'pearl+': [18, 0, 2], head: [0.3, 0.5, 0.3], tail1: [0, -0.4, 0] }, 'out'], [2.8, { foot0: [0, 0.62, 0.55, 0.4], 'pearl+': [3, 0, 0], head: [0.2, 0, 0] }, 'io'], [3.4, null, 'io']]],
  // For as long as it takes a pilgrim to go by, he is only a statue.
  ['is a statue', [[0.3, null], [0.9, { up: 0.1, pitch: -0.16, neck: [-0.1, 0, 0], head: [0.2, 0, 0], jaw: [-0.04, 0, 0], glow: -0.7 }, 'io'], [3.4, { up: 0.1, pitch: -0.16, neck: [-0.1, 0, 0], head: [0.2, 0, 0], jaw: [-0.04, 0, 0], glow: -0.8 }], [3.7, { up: 0.1, pitch: -0.16, neck: [-0.1, 0.4, 0], head: [0.2, 0.3, 0], glow: 0.2 }, 'io'], [4, { roll: 0.14, neck: [0, 0, 0.3], head: [0, 0, 0.4] }, 'io'], [4.16, { roll: -0.14, neck: [0, 0, -0.3], head: [0, 0, -0.4] }, 'io'], [4.32, { roll: 0.1, neck: [0, 0, 0.3], head: [0, 0, 0.4] }, 'io'], [4.9, null, 'io']]],
  ['yawns', [[0.3, null], [1.1, { up: -0.2, fwd: -0.4, pitch: 0.24, neck: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [1, 0, 0], 'ear*': [-0.5, 0, 0], tail1: [-0.3, 0, 0] }, 'io'], [1.8, { up: -0.22, fwd: -0.44, pitch: 0.26, neck: [-0.34, 0, 0], head: [-0.44, 0, 0], jaw: [1.1, 0, 0], 'ear*': [-0.5, 0, 0], shake: 0.01 }], [2.2, { head: [0.1, 0, 0], jaw: [-0.04, 0, 0] }, 'in'], [2.7, null, 'io']]],
];

const PAWED = { foot0: [-0.3, 0.6, 0.52, 0.4] };
export const SPEC = {
  U: 0.05, K: 1.5, joints, pieces, paint, bounds: [-19, 19, -1, 56, -30, 32],
  legs: [
    { hip: 'arm*', knee: 'fore*', foot: 'paw*', bend: -1, sole: 3.4, toe: 5.6, heel: 3 },
    { hip: 'thigh*', knee: 'shank*', foot: 'hock*', bend: 1, sole: 3.4, toe: 5.6, heel: 3 },
  ],
  feet: { lift: 0.3 },
  chains: [{ joints: ['tail1', 'tail2', 'tail3'], sway: 0.12, lift: 0.08, lag: 0.6, trail: -0.1 }, { joints: ['bell'], axis: 'z', sway: 0.12, rate: 2.2, trail: 0.1, weight: 1, stiff: 50, damp: 3 }, { joints: ['earL'], stiff: 90, sway: 0.03 }, { joints: ['earR'], stiff: 90, sway: 0.03 }],
  gait: { bob: 1.2, roll: 1.4 },
  neck: [['neck', 0.4], ['head', 0.6]],
  // His paw on it, as he was carved; and off it again as soon as there is anywhere to go.
  stand: PAWED, going: { foot0: [0.3, -0.6, -0.52, -0.4], 'pearl+': [0, 0, 3] },
  hunt: { foot0: [0.3, -0.6, -0.52, -0.4], up: -0.1, neck: [0.16, 0, 0], head: [-0.16, 0, 0], jaw: [0.24, 0, 0], tail1: [0.14, 0, 0], 'pearl+': [0, 0, 3] },
  moves, habits,
  tick(m, dt, k) {
    const o = k.p.pearl;
    const P = m.pup;
    // It goes with him when he leaps, and round him when he goes round; but it stays on the floor when his knees give.
    o.position.z += P.ahead || 0;
    o.position.y += m.model.walk.drop / m.baseScale;
    if (k.atk === 'manewhirl' && k.s > -0.2 && k.s < 0.5) {
      const a = k.v('spin');
      const r = 1.37 + 1.5 * Math.min(1, Math.max(0, (k.s + 0.2) / 0.16)) * Math.min(1, Math.max(0, (0.5 - k.s) / 0.14));
      o.position.x = sin(a) * r;
      o.position.z = cos(a) * r;
    }
    // A ball goes as far as it turns.
    const [s, c] = [sin(m.yaw), cos(m.yaw)];
    const size = m.obj.scale.y;
    const at = [m.x / size + o.position.x * c + o.position.z * s, m.z / size - o.position.x * s + o.position.z * c];
    const was = P.rolled || at;
    const far = hypot(at[0] - was[0], at[1] - was[1]);
    P.rolled = at;
    P.turns = (P.turns || 0) + (far > 3 ? 0 : ((at[0] - was[0]) * s + (at[1] - was[1]) * c < 0 ? -far : far) / (ROUND * SPEC.U)) + (k.atk === 'pearlroll' && k.s < 0 ? dt * 26 * (1 + k.s / k.wind) : 0);
    o.rotation.set(P.turns, 0, 0);
  },
  dies: {
    gone: 3, falls: 1,
    rows: [
      [0, { foot0: [0, 0, 0, 0] }], [0.3, { up: 0.16, fwd: -0.2, pitch: -0.3, neck: [-0.3, 0.2, 0], head: [-0.2, 0, 0.2], jaw: [0.9, 0, 0], foot1: [0, 0.5, 0.3, 0], glow: 1 }, 'out'],
      // He is stone again from the paws up, and it does not hold him.
      [0.8, { up: 0.1, fwd: -0.14, pitch: -0.24, neck: [-0.2, 0.1, 0], head: [-0.1, 0, 0.1], jaw: [0.6, 0, 0], foot1: [0, 0.4, 0.3, 0], glow: 0.1, 'pearl+': [3, 0, 2] }], [1.05, { up: 0.06, roll: -0.16, pitch: -0.2, neck: [-0.2, 0.1, 0], head: [-0.1, 0, 0.1], jaw: [0.6, 0, 0], free: 1, foot1: [0, 0.4, 0.3, 0], glow: -0.1, 'pearl+': [6, 0, 6] }, 'in'],
      [1.5, { up: -0.66, roll: -1.5, side: -0.3, pitch: -0.1, neck: [-0.2, 0.1, 0], head: [-0.1, 0, 0.1], jaw: [0.5, 0, 0], free: 1, foot1: [0, 0.3, 0.3, 0], glow: -0.1, 'pearl+': [13, 0, 14] }, 'in'],
      [1.62, { up: -0.6, roll: -1.42, side: -0.3, pitch: -0.1, neck: [-0.2, 0.1, 0], head: [-0.1, 0, 0.1], jaw: [0.5, 0, 0], free: 1, foot1: [0, 0.3, 0.3, 0], glow: -0.1, 'pearl+': [16, 0, 18] }, 'out'],
      [1.74, { up: -0.66, roll: -1.5, side: -0.3, pitch: -0.1, neck: [-0.2, 0.1, 0], head: [-0.1, 0, 0.1], jaw: [0.5, 0, 0], free: 1, foot1: [0, 0.3, 0.3, 0], glow: -0.08, 'pearl+': [19, 0, 21] }, 'in'],
      [3.2, { up: -0.66, roll: -1.5, side: -0.3, pitch: -0.1, neck: [-0.2, 0.1, 0], head: [-0.1, 0, 0.1], jaw: [0.5, 0, 0], free: 1, foot1: [0, 0.3, 0.3, 0], glow: -0.08, 'pearl+': [32, 0, 30] }, 'out'],
    ],
    balls: [['chest', -5, 0, 2, 4.6], ['chest', 5, 0, 2, 4.6], ['rump', -4, 0, -4, 4], ['head', -5, 2, 4, 6], ['pawR', 0, 0, 0, 3.2], ['hockR', 0, 0, 0, 3.2], ['armR', -2, 0, 0, 4]],
  },
  strikers: [['paw*', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('thresholdlion', SPEC, {
  look: L, rageText: 'The step is his, and so are you!', height: 2.9, flare: [0.16, 0.5, 0.32], head: { up: 1.75, fwd: 1.2 },
  tones: { pawstamp: [110, 0.5, 'triangle'], pearlroll: [220, 0.9, 'sine'], gateroar: [70, 1, 'sawtooth'], manewhirl: [150, 0.6, 'triangle'], threebounds: [130, 0.4, 'square'] },
  live(m, i) {
    if (i.wind === 'gateroar') gather(m, L, i.head(), { rate: 30, r: 4, size: 0.12 });
    if (i.wind === 'pearlroll' && i.at > -0.5) for (const { R } of monsterEvents(m, 'grinds', 34)) { const p = i.point(1.1, 0.06, (R() - 0.5) * 0.2); m.game.fx.emit?.(p.x, p.y, p.z, -sin(m.yaw) * 5 + (R() - 0.5) * 2, 1 + 3 * R(), -cos(m.yaw) * 5 + (R() - 0.5) * 2, [L.hue, L.hi, GILT.hue][(R() * 3) | 0], 0.09, 0.5, 8); }
    if (i.wind === 'pawstamp' && i.at > -0.5) gather(m, L, i.point(0.5, 2.4, 0.4), { rate: 20, r: 1.6 });
  },
  strikes: {
    pawstamp(m, { g, marks: [q], sfx, shake }) {
      boom(g, ROCK, q.x, q.y, q.z, q.r, { k: 1.1 });
      later(g, 0.05, () => hoop(g, L, q.x, q.y, q.z, q.r * 0.4, q.r, { secs: 0.1, n: 8, k: 0.35, heave: false }));
      thud(g, 46, 190, 0.28);
      sfx(900, 0.16, 'triangle', 0.06, -500);
      shake(0.7);
    },
    pearlroll(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 2, s.l, s.w * 0.7, { secs: 0.34, k: 0.4, tear: false });
      lane(g, ROCK, x, y, z, yaw, 2, s.l, s.w, { secs: 0.34, k: 0.5, streak: false });
      later(g, 0.34, () => { const [ex, ez] = spot(x, z, yaw, s.l - 1.4); boom(g, L, ex, y, ez, s.w * 0.6, { k: 0.7 }); sfx(1320, 0.5, 'sine', 0.1, -200); });
      sfx(90, 0.6, 'sawtooth', 0.13, 60);
      thud(g, 52, 260, 0.2);
      shake(0.55);
    },
    gateroar(m, { g, s, x, y, z, lines, head, sfx, shake }) {
      const h = head();
      lines.forEach((a, n) => {
        lane(g, n === 1 ? L : ROCK, x, y, z, a, 1.6, s.l, s.w, { secs: 0.3, k: 0.5, tear: n === 1, streak: n === 1 });
        for (let j = 0; j < 3; j++) later(g, 0.07 * j, () => { const [px, pz] = spot(x, z, a, 4 + j * 4.4); edge(g, L, px, y + 1.1 + j * 0.3, pz, a, 2.4 + j * 0.7, { sweep: 1.5, thick: 0.8, life: 0.3 }); });
      });
      g.vfx.ring(h.x, h.y, h.z, { color: L.hi, r0: 0.5, r1: 4, life: 0.4, thick: 0.3 });
      sfx(74, 1, 'sawtooth', 0.22, -30);
      sfx(148, 0.8, 'square', 0.1, -60);
      shake(0.8);
    },
    manewhirl(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 9; n++) later(g, 0.028 * n, () => { const [px, pz] = spot(x, z, yaw - 0.9 - n * 0.72, s.r * 0.72); boom(g, n % 3 ? ROCK : L, px, y, pz, 2, { k: 0.4, crack: n % 3 === 0, light: n % 3 ? 0 : 2 }); });
      edge(g, L, x, y + 1.2, z, yaw, s.r * 0.9, { sweep: 5.8, thick: 1.6, life: 0.34 });
      hoop(g, L, x, y, z, 1.4, s.r, { secs: 0.2, n: 8, k: 0.25 });
      sfx(130, 0.5, 'triangle', 0.16, 160);
      shake(0.5);
    },
    threebounds(m, { g, marks, sfx, shake }) {
      marks.forEach((q, n) => later(g, [0, 0.24, 0.52][n], () => {
        boom(g, ROCK, q.x, q.y, q.z, q.r, { k: 0.8 + n * 0.25 });
        hoop(g, L, q.x, q.y, q.z, q.r * 0.3, q.r, { secs: 0.08, n: 7, k: 0.3, heave: false });
        scatter(g, q.x, q.y + 0.4, q.z, GILT.chips, 8, 6, 0.12, 0.8, 9, 4);
        thud(g, 60 - n * 9, 200 - n * 20, 0.2 + n * 0.05);
        shake(0.45 + n * 0.2);
      }));
      sfx(500, 0.2, 'triangle', 0.06, 200);
    },
  },
});
