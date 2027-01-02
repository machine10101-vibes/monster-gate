import { ell, hoop, lathe, loft, path, slab } from '../../giantForm.js';
import { cut } from '../../manForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, gather, hoop as ringOf, lane, later, rise, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AMBER_L, AQUA_L, GEODE, GLASS, NIGHT, ROSE_L, SILVER, VIOLET_L, cloth, crystal, glowing, lights, metal, plain, toneAt, worn } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { SEVEN, last } from '../vault.js';

/**
 * The Lensbearer: somebody had to carry the great lens about after the sun, and this was made to do it: dark stone hung in silver rings at every joint, bent over its
 * work so long that it has set that way, with the seven little lenses it tries things through standing up behind its shoulders. It has never looked at anything but through glass.
 */
const { abs, cos, hypot, PI, sin } = Math;
const [L, AQ, SILV, LIT] = [GIDRA_LOOKS.burn, GIDRA_LOOKS.aqua, GIDRA_LOOKS.silver, GIDRA_LOOKS.prism];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  hips: [null, [0, 22, -1]],
  chest: ['hips', [0, 26, -1]],
  neck: ['chest', [0, 39, 5]],
  head: ['neck', [0, 41, 9]],
  'bob*': ['head', [1.6, 38.6, 11.6]],
  'arm*': ['chest', [8.6, 37, 3]],
  'fore*': ['arm*', [14.6, 28.6, 2.4]],
  'hand*': ['fore*', [13, 27.6, 14.6]],
  lens: ['chest', [0, 27.6, 19]],
  halo: ['chest', [0, 38, -4]],
  'thigh*': ['hips', [3.8, 21, -1]],
  'shin*': ['thigh*', [4.8, 12, 2.2]],
  'foot*': ['shin*', [5, 2.8, -1]],
  apron: ['hips', [0, 20.4, 2.6]],
  tails: ['hips', [0, 21.4, -4.4]],
};
/** A pane of glass, thicker in the middle, facing +z. */
const pane = (tag, [cx, cy, cz], R, t, thin = 0.5) => ({ tag, hard: true, R, c: [cx, cy, cz], d: (x, y, z) => { const r = hypot(x - cx, y - cy); return Math.max(r - R, (abs(z - cz) - thin - t * (1 - (r / R) ** 2)) * 0.9); } });
/** Stone, hung in two rings of silver that cross. */
const gimbal = (c, r, axis = 'x') => [ell('stone', c, r * 0.86, { hard: true }), hoop('silver', c, r, 0.62, axis, { h: 1.4 }), hoop('gilt', c, r * 0.96, 0.46, axis === 'y' ? 'x' : 'y')];
const pieces = {
  hips: [
    loft('stone', 'y', [[17.6, 0, -1, 3, 2.6, 2.6], [20, 0, -1, 5, 3.6, 3.6], [23, 0, -1, 4.6, 3.4, 3.4], [26.4, 0, -1, 3.8, 3, 3]], { hard: true }), hoop('silver', [0, 22.6, -1], 4.9, 0.8, 'y', { sq: 0.78, h: 1.6 }), hoop('silver', [0, 25.6, -1], 4, 0.5, 'y', { sq: 0.8 }),
    pane('gold', [0, 22.6, 3], 1.9, 0.3, 0.7), ...[-1, 1].map((s) => slab('silver', [s * 5, 20.4, -1], [0.7, 2.2, 1.6], 0.4)),
  ],
  chest: [
    loft('stone', 'y', [[25, 0, -1, 4, 3.2, 3.2], [29, 0, 0, 5.8, 4.4, 4], [33, 0, 1.2, 7.4, 5, 5], [37, 0, 2.4, 7.6, 4.8, 5.4], [40.6, 0, 3.4, 4.4, 3.4, 4]], { hard: true }),
    // The cage of it: rings round, and ribs down.
    hoop('silver', [0, 29, 0], 5.9, 0.56, 'y', { sq: 0.8 }), hoop('silver', [0, 36.6, 2.2], 7.9, 0.7, 'y', { sq: 0.72, h: 1.3 }),
    ...[-0.9, -0.3, 0.3, 0.9].map((a) => path('silver', [[sin(a) * 4.4, 26, cos(a) * 3.3 - 1], [sin(a) * 6.8, 31.6, cos(a) * 5 + 0.8], [sin(a) * 7.6, 36.8, cos(a) * 5.2 + 2.4]], 0.5, 0.5, { hard: true })),
    ...[2.2, 2.8, 3.48, 4.08].map((a) => path('silver', [[sin(a) * 4.4, 26, cos(a) * 3.2 - 1], [sin(a) * 7, 32, cos(a) * 5.4 + 0.8], [sin(a) * 7.4, 37, cos(a) * 5.6 + 2.4]], 0.5, 0.5, { hard: true })),
    hoop('silver', [0, 32.4, 5.7], 2.6, 0.6, 'z'), pane('core', [0, 32.4, 5.6], 2.3, 0.9, 0.5),
    // What carries the seven.
    path('silver', [[0, 30, -5], [0, 38, -4.6], [0, 43, -6]], 0.8, 0.7, { hard: true }), ...[-1, 1].map((s) => path('silver', [[s * 3.6, 35, -3.6], [0, 38, -5]], 0.6, 0.6, { hard: true })),
    ...[-1, 1].map((s) => slab('collar', [s * 4.4, 40.2, 2.4], [3.2, 1.1, 3.8], 0.6, { rot: [0.1, 0, s * 0.34] })),
  ],
  neck: [path('stone', [[0, 38.6, 4.4], [0, 41, 8]], 2.6, 2.2), ...[0, 1, 2].map((i) => hoop('silver', [0, 39.4 + i * 0.7, 5.6 + i * 1.1], 2.7, 0.4, 'z'))],
  head: [
    loft('stone', 'z', [[6, 0, 42, 2.4, 2.6, 2.2], [8.6, 0, 42.4, 3.4, 3.4, 3.2], [11.6, 0, 42, 3.1, 2.9, 3.2], [13, 0, 41.6, 2.2, 1.8, 2.4]], { hard: true }),
    hoop('silver', [0, 42, 11], 3.5, 0.66, 'z', { h: 1.3 }), path('silver', [[0, 45.8, 11], [0, 46.6, 8], [0, 44.8, 5]], 0.6, 0.6, { hard: true }),
    // The one it works with, and the one it does not.
    lathe('silver', [1.5, 42.6, 11], [[0, 1.9], [1.4, 1.9], [1.5, 1.4], [3, 1.4], [3.1, 1.9], [4.4, 2.1]], 'z'), pane('eye', [1.5, 42.6, 15.4], 1.5, 0.3, 0.3), slab('wink', [-1.5, 42.8, 13.6], [1.1, 0.36, 0.8], 0.1),
    path('silver', [[-2.9, 44.2, 12.6], [-1.4, 44.3, 13.4], [-0.2, 43.4, 13.4]], 0.5, 0.4, { hard: true }),
    // A beard of little drops of glass.
    ...[-2, -0.8, 0.6, 1.9].map((x, i) => shard('drop', [x, 39.6, 12.4 - abs(x) * 0.4], [x * 0.06, -1, 0.06], 3.6 + (i % 2) * 1.6, 0.66, { n: 4, back: 1, tip: 0.6, turn: i })),
  ],
  'bob*': [path('silver', [[2.6, 40, 11], [2.7, 36.4, 11]], 0.3, 0.3, { hard: true }), shard('drop', [2.7, 36.6, 11], [0, -1, 0], 3, 0.9, { n: 4, back: 0.4, tip: 0.7 })],
  'arm*': [...gimbal([8.8, 37.2, 3], 3.5), path('stone', [[9.6, 35, 2.8], [14, 29.4, 2.4]], 2.1, 1.7, { hard: true }), ...[0.3, 0.7].map((t) => hoop('silver', [9.6 + 4.4 * t, 35 - 5.6 * t, 2.7], 2.1, 0.5, 'y'))],
  'fore*': [...gimbal([14.6, 28.6, 2.4], 2.4, 'x'), path('stone', [[14.4, 28.4, 4], [13.2, 27.7, 12.6]], 1.7, 1.9, { hard: true }), ...[5.4, 8.4, 11.4].map((z) => hoop('silver', [14.4 - (z - 4) * 0.14, 28.3 - (z - 4) * 0.07, z], 2, 0.46, 'z')), slab('silver', [15.9, 28.2, 8], [0.5, 1.1, 3.4], 0.3)],
  'hand*': [slab('stone', [12.9, 27.6, 15], [1.1, 2.3, 1.6], 0.6), ...[-1.5, 0, 1.5].map((y) => path('finger', [[13.4, 27.6 + y, 16], [12.6, 27.6 + y, 18.6], [11, 27.6 + y, 19.2]], 0.72, 0.56, { hard: true })), path('finger', [[12, 29.4, 15.4], [11, 29.8, 17.4]], 0.7, 0.6, { hard: true })],
  lens: { K: 1.7, bounds: [-20, 20, 8, 48, 12, 26], shapes: [
    pane('glass', [0, 27.6, 19], 10.6, 1.5, 0.6), hoop('silver', [0, 27.6, 19], 11.3, 1.1, 'z', { h: 1.5 }), hoop('gilt', [0, 27.6, 20.4], 10.3, 0.5, 'z'), hoop('gilt', [0, 27.6, 17.6], 10.3, 0.5, 'z'),
    ...[-1, 1].map((s) => path('silver', [[s * 11.4, 31.4, 19], [s * 14, 30.4, 19], [s * 14, 24.8, 19], [s * 11.4, 23.8, 19]], 0.8, 0.8, { hard: true })),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * TAU + PI / 8; return slab('silver', [cos(a) * 11.6, 27.6 + sin(a) * 11.6, 19], [1.2, 1.2, 1.9], 0.3, { rot: [0, 0, a] }); }),
    shard('crest', [0, 38.6, 19], [0, 1, 0], 5, 1.5, { n: 4, back: 1, tip: 0.7 }),
  ] },
  halo: [hoop('silver', [0, 38, -5], 3, 0.7, 'z', { h: 1.4 }), ell('core', [0, 38, -5], [1.6, 1.6, 1], { hard: true }), cut(hoop('silver', [0, 38, -5.4], 11.6, 0.46, 'z'), (x, y) => 33 - y + abs(x) * 0.1)],
  'thigh*': [...gimbal([3.9, 21, -1], 2.8), path('stone', [[4, 19, -0.6], [4.7, 13.4, 1.8]], 2.3, 1.7, { hard: true }), hoop('silver', [4.4, 16.4, 0.5], 2.3, 0.5, 'y'), slab('silver', [4.6, 16.6, 2.7], [1, 2.8, 0.5], 0.3, { rot: [-0.3, 0, 0] })],
  'shin*': [...gimbal([4.8, 12, 2.2], 2.2), path('stone', [[4.8, 11, 2], [5, 3.6, -0.8]], 1.7, 1.4, { hard: true }), ...[9, 6].map((y) => hoop('silver', [4.9, y, 1.1 - (9 - y) * 0.38], 1.9, 0.44, 'y')), slab('silver', [4.9, 8, 2.7], [0.8, 2.6, 0.5], 0.3, { rot: [-0.36, 0, 0] })],
  'foot*': [loft('stone', 'z', [[-3.6, 5, 1.4, 1.7, 1.5, 1.4], [-1, 5, 1.8, 2.3, 2, 1.8], [2.6, 5, 1.2, 2.5, 1.3, 1.2], [4.6, 5, 0.9, 2.2, 0.8, 0.9]], { hard: true }), slab('silver', [5, 1.1, 4.6], [2.5, 0.9, 0.8], 0.3), hoop('silver', [5, 3.2, -1], 1.7, 0.5, 'y')],
  apron: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (20.6 - y) / 12; return Math.max(abs(z - 3 - 0.9 * k - 0.24 * sin(x * 1.4)) - 0.5, abs(x) - 3 - 0.5 * k, -k * 12, (k - 1 + 0.1 * abs(sin(x * 0.8))) * 12); } }],
  tails: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (22 - y) / 15; return Math.max(abs(z + 4.8 + 2.2 * k * k + 0.3 * sin(x * 1.3)) - 0.5, abs(x) - 4 - 1.6 * k, abs(x) < 0.5 + k ? 0.3 - k * 9 + 2 : -9, -k * 15, (k - 1 + 0.12 * abs(sin(x * 0.9 + 1))) * 15); } }],
};
/* The seven, in their order, in a half ring over its shoulders. */
const TINT = [ROSE_L, lights(0x9a3a18, 0xe0662c, 0xff9a5a, 0xffc49a, 0xfff0e0), AMBER_L, lights(0x3a7a1c, 0x6ac83a, 0xa6f07a, 0xd0ffb4, 0xf6fff0), AQUA_L, lights(0x1c4a9a, 0x3a7ae0, 0x6aa8ff, 0xaaccff, 0xf0f6ff), VIOLET_L];
for (let i = 0; i < 7; i++) {
  const a = (i - 3) * 0.56;
  const c = [sin(a) * 13, 38 + cos(a) * 13, -5.4];
  joints[`glass${i}`] = ['halo', c];
  pieces[`glass${i}`] = { shapes: [pane('tint', c, 2.7, 0.7, 0.4), hoop('silver', c, 3, 0.6, 'z', { h: 1.3 }), path('silver', [[sin(a) * 3, 38 + cos(a) * 3, -5.4], [sin(a) * 10, 38 + cos(a) * 10, -5.4]], 0.5, 0.5, { hard: true }), shard('drop', [sin(a) * 15.8, 38 + cos(a) * 15.8, -5.4], [sin(a), cos(a), 0], 2.6, 0.9, { n: 4, back: 0.6, tip: 0.7 })], paint: { tint: glowing(TINT[i], 0.02) } };
}
const paint = {
  stone: worn(GEODE, -0.06, 0.2, 2.2), silver: metal(SILVER, 0.06), collar: metal(SILVER, -0.04), gilt: metal([0x2a1c10, 0x52381a, 0x80602c, 0xa88848, 0xccb070, 0xf0dca4], 0.04), gold: metal([0x2a1c10, 0x52381a, 0x80602c, 0xa88848, 0xccb070, 0xf0dca4], 0.1), finger: metal(SILVER, -0.06),
  core: glowing(AMBER_L, 0.1), eye: glowing(AQUA_L, 0.3), wink: () => AQUA_L[2], drop: crystal(GLASS, { more: 0.14, heart: VIOLET_L, from: 0.6 }), crest: crystal(GLASS, { more: 0.1, heart: VIOLET_L, from: 0.6 }),
  cloth: cloth(NIGHT, 0.06),
  // Clear in the middle, and every colour along its edge.
  glass(q) {
    const [x, y] = [q.x, q.y - 27.6];
    const r = hypot(x, y) / 10.6;
    if (r > 0.9) return toneAt(GLASS, 0.36);
    if (r > 0.8) return [0xa84a74, 0xa8743c, 0x8a9a48, 0x3e8a8a, 0x4a66a8, 0x6a4aa0][Math.floor(((Math.atan2(y, x) / TAU + 1) * 2 % 1) * 6)];
    if (r < 0.16) return VIOLET_L[4];
    if (r < 0.3) return VIOLET_L[3];
    const gleam = hypot(x + 3.4, y - 3.6);
    if (gleam < 4.6 && gleam > 3.1 && x + 3.4 < 1 && y - 3.6 > -1) return 0xe8e4fa;
    return toneAt(GLASS, 0.5 + 0.36 * r + (abs((x - y) % 7) < 0.9 ? 0.1 : 0) - 0.14 * (y > 0 ? 0 : 1));
  },
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** Its arms, for when they are not holding anything. */
const OPEN = { let: 1, 'arm*': [-0.3, 0, 0.9], 'fore*': [-0.3, -0.4, 0], 'hand*': [0, 0, 0.3] };
/** The little lenses, each grown by `k` in its turn: `n` of them so far. */
const lit = (n, k = 0.4) => Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`glass${i}~`, i < n ? k : 0]));
const STRIDE = { foot0: [0.06, 0, 0.3, 0], foot1: [-0.1, 0, -0.26, 0] };
const moves = {
  // Up to find the light; and down, with the light in it.
  burningglass: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-1.02, { chest: [-0.1, 0, 0], head: [-0.2, 0, 0], 'lens+': [0, 13, 8], 'lens@': [0, 0.5, 1] }, 'in'], [-0.74, { up: 0.04, pitch: -0.1, chest: [-0.24, 0, 0], head: [-0.3, 0, 0], 'lens+': [0, 27, -8], 'lens@': [0, 1, 0.2] }, 'out'], [-0.34, { up: 0.08, pitch: -0.14, chest: [-0.3, 0, 0], head: [-0.4, 0, 0], 'lens+': [0, 29, -10], 'lens@': [0, 1, 0], glow: 1, shake: 0.008 }, 'io'],
      [-0.06, { up: -0.16, fwd: 0.1, chest: [0.1, 0, 0], head: [-0.1, 0, 0], 'lens+': [0, 6, 6], 'lens@': [0, -0.14, 1], glow: 1.6, ...STRIDE }, 'in'],
      [0.06, { up: -0.16, fwd: -0.06, chest: [-0.04, 0, 0], head: [-0.1, 0, 0], 'lens+': [0, 4, 0], 'lens@': [0, -0.1, 1], glow: 1.8, ...STRIDE }, 'snap'], [0.9, { up: -0.16, fwd: -0.12, chest: [-0.06, 0, 0], head: [-0.1, 0, 0], 'lens+': [0, 4, -1], 'lens@': [0, -0.1, 1], shake: 0.03, glow: 1.4, ...STRIDE }], [1.5, null, 'io'],
    ],
  },
  // It is heavy. That is a use for it too.
  lensdrop: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.62, { up: -0.16, pitch: 0.12, chest: [0.16, 0.5, 0], 'lens+': [-3, -2, 0], 'lens@': [-0.6, -0.3, 0.8] }, 'io'], [-0.4, { chest: [-0.1, 0.1, 0], head: [-0.1, 0, 0], 'lens+': [0, 14, 7], 'lens@': [0, 0.1, 1] }, 'in'], [-0.18, { up: 0.1, fwd: -0.12, pitch: -0.14, chest: [-0.26, 0, 0], head: [-0.1, 0, 0], 'lens+': [0, 31, -3], 'lens@': [0, 0.5, 1], foot1: [-0.06, 0, -0.3, 0] }, 'out'],
      [0, { up: -0.44, fwd: 0.6, pitch: 0.26, chest: [0.3, 0, 0], head: [-0.5, 0, 0], 'lens+': [0, 4, 8], 'lens@': [0, -1, 0.12], foot0: [0.1, 0, 0.7, 0], foot1: [-0.1, 0, -0.1, 0] }, 'in'],
      [0.36, { up: -0.45, fwd: 0.6, pitch: 0.28, chest: [0.3, 0, 0], head: [-0.6, 0, 0], 'lens+': [0, 4.4, 8], 'lens@': [0, -1, 0.12], foot0: [0.1, 0, 0.7, 0], foot1: [-0.1, 0, -0.1, 0] }], [1, null, 'io'],
    ],
  },
  // The seven are lit, one after another; and then it looks through all of them at once.
  sevencolours: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.9, { up: -0.1, chest: [0.2, 0, 0], head: [0.1, 0, 0], 'lens+': [0, -3, -4], 'lens@': [1, 0, 0.1], ...lit(1) }, 'io'], ...[0, 1, 2, 3, 4].map((i) => [-0.78 + i * 0.12, { up: -0.12 - i * 0.02, chest: [0.24, 0, 0], head: [0.1, 0, 0], 'lens+': [0, -3, -4.4], 'lens@': [1, 0, 0.1], halo: [0, 0, -0.1 * i], glow: 0.1 * i, ...lit(i + 2) }, 'snap']),
      [-0.1, { up: -0.22, chest: [0.3, 0, 0], 'lens+': [0, -3, -5], 'lens@': [1, 0, -0.1], halo: [0, 0, -0.5], glow: 0.8, ...lit(7, 0.5) }, 'io'],
      [0.03, { up: -0.04, fwd: 0.1, chest: [-0.1, 0, 0], head: [-0.2, 0, 0], 'lens+': [0, 1, 4], 'lens@': [0, -0.04, 1, 0.8], halo: [-0.2, 0, 0.2], glow: 1.6, ...lit(7, 0.8), foot0: [0.16, 0, 0.1, 0], foot1: [-0.16, 0, 0.1, 0] }, 'snap'],
      [0.6, { up: -0.06, fwd: 0.06, chest: [-0.06, 0, 0], head: [-0.2, 0, 0], 'lens+': [0, 1, 3], 'lens@': [0, -0.04, 1, 2.4], halo: [-0.2, 0, 0.4], glow: 0.9, ...lit(7, 0.5), foot0: [0.16, 0, 0.1, 0], foot1: [-0.16, 0, 0.1, 0] }], [1.2, null, 'io'],
    ],
  },
  // Held flat over its own head: what falls through it falls everywhere but there.
  dazzle: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.8, { up: -0.24, chest: [0.3, 0, 0], head: [0.2, 0, 0], 'lens+': [0, -8, -5], 'lens@': [0, 1, 0.06] }, 'io'], [-0.3, { up: -0.3, chest: [0.3, 0, 0], head: [0.2, 0, 0], 'lens+': [0, -9, -5], 'lens@': [0, 1, 0], glow: 0.8, shake: 0.012, foot0: [0.16, 0, 0, 0], foot1: [-0.16, 0, 0, 0] }, 'io'],
      [-0.12, { up: -0.1, head: [-0.1, 0, 0], 'lens+': [0, 12, 8], 'lens@': [0, 1, 0.4], glow: 1 }, 'in'], [0, { up: 0.12, chest: [-0.16, 0, 0], head: [-0.2, 0, 0], 'lens+': [0, 30, -14], 'lens@': [0, 1, 0, 1.2], halo: [0, 0, 0.9], glow: 2, foot0: [0.16, 0, 0, 0], foot1: [-0.16, 0, 0, 0] }, 'in'],
      [0.5, { up: 0.1, chest: [-0.14, 0, 0], head: [-0.2, 0, 0], 'lens+': [0, 29.4, -14], 'lens@': [0, 1, 0, 1.2], halo: [0, 0, 1.6], glow: 1, shake: 0.012, foot0: [0.16, 0, 0, 0], foot1: [-0.16, 0, 0, 0] }], [1.1, null, 'io'],
    ],
  },
  // Stood on its edge on the floor, and spun like a coin.
  wheelinglight: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.76, { up: -0.2, pitch: 0.1, chest: [0.3, 0, 0], head: [-0.1, 0, 0], 'lens+': [0, 5, 3], 'lens@': [0, 0, 1] }, 'io'], [-0.3, { up: -0.22, pitch: 0.1, chest: [0.3, 0.3, 0], head: [-0.1, 0, 0], 'lens+': [0, 5, 3], 'lens@': [-0.8, 0, 0.8], glow: 0.6 }, 'io'],
      ...Array.from({ length: 9 }, (_, i) => { const a = -0.8 + (i + 1) * 1.5; return [0.02 + i * 0.105, { ...OPEN, 'arm*': [-0.5, 0, i % 2 ? 1 : 0.9], up: -0.1, pitch: 0.04, chest: [0.06, 0, 0], head: [0.2, 0, 0], 'lens+': [0, -3, 5], 'lens@': [sin(a), 0, cos(a)], halo: [0, 0, 0.4 * (i + 1)], glow: 1.4 - i * 0.1 }, i ? 'lin' : 'in']; }),
      [1.1, { up: -0.2, pitch: 0.1, chest: [0.3, 0, 0], 'lens+': [0, 4, 3], 'lens@': [0, 0, 1], halo: [0, 0, TAU / 7 * 4] }, 'io'], [1.6, { halo: [0, 0, TAU / 7 * 4 - 3.59] }, 'io'],
    ],
  },
};
moves.wheelinglight.rows.at(-1)[1] = null;
const habits = [
  // It has a look at you through it.
  ['peers', [[0.3, null], [1, { chest: [0.1, 0.2, 0], head: [0.1, 0, 0], 'lens+': [-1, 13, -2], 'lens@': [0.1, 0, 1] }, 'io'], [1.5, { chest: [0.16, 0.2, 0], head: [0.2, 0, 0], 'lens+': [-1, 12.6, -5], 'lens@': [0.1, 0, 1] }, 'io'], [2.3, { chest: [0.1, -0.2, 0], head: [0.1, 0, 0.2], 'lens+': [1, 13, -1], 'lens@': [-0.1, 0, 1] }, 'io'], [3.2, null, 'io']]],
  // A breath on it, and a rub.
  ['polishes', [[0.3, null], [0.9, { chest: [0.16, 0, 0], head: [0.34, 0, 0], 'lens+': [2, 5, -3], 'lens@': [0, 0.5, 1], letR: 0 }, 'io'], ...Array.from({ length: 6 }, (_, i) => [1.3 + i * 0.24, { chest: [0.16, 0, 0], head: [0.34, 0, 0], 'lens+': [2, 5, -3], 'lens@': [0, 0.5, 1], letR: 1, armR: [-0.9, 0.5 + (i % 2) * 0.2, 0.1], foreR: [0.1 + (i % 2) * 0.24, 0.8, 0] }, 'io']), [3.2, null, 'io']]],
  ['tries them', [[0.3, null], ...Array.from({ length: 4 }, (_, i) => [0.6 + i * 0.5, { halo: [0, 0, -0.56 * (i % 4 < 2 ? i : 4 - i)], head: [-0.3, 0.3 * (i % 2 ? 1 : -1), 0], chest: [-0.06, 0, 0], ...lit(7, i % 2 ? 0.14 : 0) }, 'snap']), [3, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.9, joints, pieces, paint, bounds: [-20, 20, -1, 60, -14, 28],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.8, toe: 4.6, heel: 2.4 }],
  grips: [
    { arm: 'armL', fore: 'foreL', hand: 'handL', on: 'lens', at: [13, 0, -4], pole: [0.9, -0.6, -0.6], set: [0, 0, 0] },
    { arm: 'armR', fore: 'foreR', hand: 'handR', on: 'lens', at: [-13, 0, -4], pole: [-0.9, -0.6, -0.6], set: [0, 0, 0], when: (m) => 1 - (m.pup.now['letR.x'] || 0) },
  ],
  chains: [{ joints: ['apron'], sway: 0.04, trail: 0.2, weight: 1 }, { joints: ['tails'], sway: 0.06, trail: -0.2, lift: 0.04, weight: 1 }, { joints: ['bobL'], stiff: 30, damp: 2.5, sway: 0.1, trail: 0.3 }, { joints: ['bobR'], stiff: 34, damp: 2.5, sway: -0.1, trail: 0.3 }, { joints: ['halo'], axis: 'z', sway: 0.07, rate: 0.5, stiff: 20 }],
  neck: [['neck', 0.3], ['head', 0.6]],
  gait: { lean: 0.8, bob: 1.2 },
  stand: { chest: [0.14, 0, 0], head: [0.04, 0, 0], 'lens+': [0, -2, -2], 'lens@': [0, 0.14, 1] },
  hunt: { chest: [0.1, 0, 0], head: [-0.1, 0, 0], 'lens+': [0, 1, 0], 'lens@': [0, -0.02, 1], up: -0.05, foot0: [0.05, 0, 0.12, 0], foot1: [-0.05, 0, -0.12, 0] },
  moves, habits,
  dies: {
    gone: 2.8, falls: 1.2,
    rows: [
      [0, null], [0.3, { up: 0.04, pitch: -0.16, chest: [-0.3, 0, 0], head: [-0.4, 0, 0], ...OPEN, 'lens+': [0, 3, 6], 'lens@': [0, 0.3, 1], glow: 1.6, halo: [0, 0, 0.6] }, 'out'],
      [0.62, { up: -0.3, pitch: 0.06, chest: [0.1, 0, 0], head: [-0.2, 0, 0], ...OPEN, 'arm*': [-1.3, 0.2, 0.3], 'lens+': [0, -12, 12], 'lens@': [0, -0.5, 1], glow: 1, halo: [0, 0, 1.4] }, 'in'],
      [0.66, { up: -0.34, pitch: 0.08, chest: [0.1, 0, 0], head: [-0.2, 0, 0], ...OPEN, 'arm*': [-1.3, 0.2, 0.3], 'lens+': [0, -13, 12], 'lens~': -1, halo: [0, 0, 1.5] }, 'snap'],
      [1.1, { up: -0.62, pitch: 0.2, chest: [0.5, 0, 0], head: [0.5, 0, 0], ...OPEN, 'arm*': [-0.7, 0, 0.3], 'fore*': [0.5, 0, 0], 'lens~': -1, glow: 0.2, halo: [0, 0, 2.2], 'feet*': [0.12, 0, -0.3, 0.6] }, 'in'],
      [1.5, { up: -0.6, pitch: 0.24, chest: [0.6, 0, 0], head: [0.6, 0, 0.1], ...OPEN, 'arm*': [-0.6, 0, 0.3], 'fore*': [0.6, 0, 0], 'lens~': -1, glow: 0, halo: [0, 0, 2.6], 'feet*': [0.12, 0, -0.3, 0.6] }, 'out'],
      [2.8, { up: -0.64, pitch: 0.34, chest: [0.8, 0, 0.1], head: [0.7, 0, 0.3], ...OPEN, 'arm*': [-0.5, 0, 0.3], 'fore*': [0.7, 0, 0], 'lens~': -1, glow: -0.25, halo: [0, 0, 2.8], 'feet*': [0.12, 0, -0.3, 0.6] }, 'io'],
    ],
    balls: [['hips', 0, 0, 0, 3.6], ['handL', 0, 0, 2, 2], ['handR', 0, 0, 2, 2], ['head', 0, 0, 2, 3.4], ['shinL', 0, 0, 0, 2], ['shinR', 0, 0, 0, 2]],
    // It had never once put it down.
    then: last([0.64, (g, m, at) => { const p = at(1.7, 0.3); boom(g, LIT, p.x, m.y, p.z, 5, { k: 1.4, light: 7 }); SEVEN.forEach((K, n) => later(g, 0.03 * n, () => scatter(g, p.x, m.y + 0.5, p.z, K.chips, 9, 8, 0.2, 1.5, 8, 6))); chime(g, 1174, 0.14, 4); thud(g, 60, 800, 0.2); }]),
  },
  strikers: [['lens', 'blade']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const ahead = (p, a, d, up = 0) => ({ x: p.x + sin(a) * d, y: p.y + up, z: p.z + cos(a) * d });
const through = (m) => { const o = m.model.parts.lens; o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14] }; };
export default puppetBoss('lensbearer', SPEC, {
  look: LIT, rageText: 'It turns the lens to the sun!', height: 2.9, flare: [0.6, 0.5, 0.4], head: { fwd: 1, up: 1.5 },
  tones: { burningglass: [520, 1, 'sine'], lensdrop: [110, 0.7, 'sawtooth'], sevencolours: [392, 1, 'triangle'], dazzle: [660, 1, 'sine'], wheelinglight: [330, 0.9, 'triangle'] },
  live(m, i) {
    if (!i.wind && !i.hit) return;
    const p = through(m);
    if (i.wind === 'burningglass') { gather(m, L, p, { rate: 50, r: 4.4, size: 0.14 }); if (i.at > -0.8 && i.at < -0.3) m.game.vfx.glowNow?.(p.x, p.y, p.z, L.hue, 2 + i.at, 0.6); }
    if (i.wind === 'sevencolours') SEVEN.forEach((K, n) => { if (i.at > -0.9 + n * 0.11) { const o = m.model.parts[`glass${n}`].matrixWorld.elements; gather(m, K, { x: o[12], y: o[13], z: o[14] }, { rate: 6, r: 1.1, size: 0.09, key: `seven${n}` }); } });
    if (i.wind === 'dazzle') rise(m, LIT, p, { rate: 30, r: 1.4, up: 3, size: 0.12 });
    if (i.hit === 'burningglass' && i.at < 0.95) for (const { R } of monsterEvents(m, 'scorches', 40)) { const q = ahead({ x: p.x, y: m.y, z: p.z }, m.yaw, 2 + R() * 22, 0.1); m.game.fx.emit?.(q.x + (R() - 0.5) * 2, q.y, q.z + (R() - 0.5) * 2, 0, 2 + R() * 3, 0, [L.hi, L.hue, L.deep][(R() * 3) | 0], 0.16, 0.6, -2); }
  },
  strikes: {
    burningglass(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // All of the sun there is in here, for as long as it can hold it.
      for (let n = 0; n < 9; n++) later(g, n * 0.1, () => {
        const p = through(m), q = ahead({ x, y: y + 0.3, z }, yaw, s.l);
        beam(g, L, p, q, s.w * (n ? 0.62 : 1), 0.2);
        g.vfx.glow?.(p.x, p.y, p.z, L.hi, 3.4, 0.16);
        const d = 3 + ((n * 7.3) % (s.l - 4));
        boom(g, L, ...Object.values(ahead({ x, y, z }, yaw, d)), s.w * 0.6, { k: 0.34, crack: n % 3 === 0, light: n % 2 ? 0 : 3 });
      });
      lane(g, L, x, y, z, yaw, 1.5, s.l, s.w, { secs: 0.24, k: 0.5 });
      sfx(880, 1, 'sawtooth', 0.1, -500);
      sfx(220, 1, 'square', 0.1, 60);
      shake(0.6);
    },
    lensdrop(m, { g, marks: [q], sfx, shake }) {
      boom(g, SILV, q.x, q.y, q.z, q.r, { k: 1.4, light: 4 });
      ringOf(g, LIT, q.x, q.y, q.z, 0.6, q.r, { secs: 0.1, n: 7, k: 0.3 });
      later(g, 0.1, () => SEVEN.forEach((K, n) => { const a = (n / 7) * TAU; beam(g, K, { x: q.x, y: q.y + 0.4, z: q.z }, ahead(q, a, q.r, 0.5), 0.5, 0.34); }));
      thud(g, 36, 900, 0.28);
      chime(g, 1320, 0.1, 3);
      shake(0.8);
    },
    sevencolours(m, { g, s, x, y, z, lines, sfx, shake }) {
      const p = through(m);
      // Each through its own glass.
      lines.forEach((a, n) => later(g, 0.035 * n, () => {
        const K = SEVEN[6 - (n % 7)];
        const e = m.model.parts[`glass${n % 7}`].matrixWorld.elements;
        beam(g, K, { x: e[12], y: e[13], z: e[14] }, p, 0.4, 0.3);
        beam(g, K, p, ahead({ x, y, z }, a, s.l, 0.4), 0.9, 0.5);
        lane(g, K, x, y, z, a, 1.6, s.l, s.w, { secs: 0.24, k: 0.36, tear: false });
        sfx(392 * 2 ** (n / 7), 0.4, 'triangle', 0.1, 40);
      }));
      shake(0.5);
    },
    dazzle(m, { g, s, x, y, z, sfx, shake }) {
      const p = through(m);
      g.vfx.flash(p.x, p.y, p.z, LIT.hi, 9, 0.5, 30);
      g.vfx.glow?.(p.x, p.y, p.z, LIT.hi, 7, 0.4);
      for (let n = 0; n < 14; n++) { const a = (n / 14) * TAU; later(g, 0.012 * n, () => { const K = SEVEN[n % 7]; const q = ahead({ x, y, z }, a, (s.r0 + s.r) / 2, 0.1); beam(g, K, p, q, 1.5, 0.4); g.vfx.ring(q.x, y + 0.12, q.z, { color: K.hue, r0: 0.5, r1: (s.r - s.r0) * 0.5, life: 0.5, thick: 0.3 }); }); }
      ringOf(g, LIT, x, y, z, s.r0, s.r, { secs: 0.2, n: 14, k: 0.4, heave: false });
      chime(g, 880, 0.14, 4);
      sfx(1200, 0.7, 'sine', 0.12, -700);
      shake(0.6);
    },
    wheelinglight(m, { g, s, x, y, z, lines, sfx, shake }) {
      // Round it goes, and the light goes round with it until it finds its four ways.
      for (let n = 0; n < 10; n++) later(g, 0.08 * n, () => { const p = through(m); for (const e of [0, PI]) { const a = m.yaw - 0.8 + n * 1.12 + e; beam(g, SEVEN[n % 7], p, ahead({ x, y: y + 0.3, z }, a, 9 + n * 0.6), 0.5, 0.16); } });
      lines.forEach((a, n) => later(g, 0.05 * n, () => {
        const p = through(m);
        for (const t of [0, 0.3, 0.6]) later(g, t, () => beam(g, n % 2 ? AQ : L, p, ahead({ x, y: y + 0.3, z }, a, s.l), s.w * (0.5 - t * 0.3), 0.34));
        lane(g, n % 2 ? AQ : L, x, y, z, a, 1, s.l, s.w, { secs: 0.3, k: 0.5, tear: n % 2 === 0 });
      }));
      sfx(440, 0.9, 'triangle', 0.14, 440);
      thud(g, 60, 300, 0.16);
      shake(0.5);
    },
  },
});
