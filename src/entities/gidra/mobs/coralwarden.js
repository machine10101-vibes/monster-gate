import { ell, hoop, loft, pair, path, slab } from '../../giantForm.js';
import { boom, lane, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, BONE, CORAL, GUM, KELP, RUST, glowing, only, over, plain, toneAt, vnoise } from '../paint.js';
import { puppetMob } from '../puppet.js';
import { barnacled, barnacles, bored, coral, coralled, pointed, skirt, slimed, strand } from '../reef.js';

/** The Coral Warden: told to hold the west door until he was relieved. The reef has been very good about it; it has grown him a shoulder, and a shield arm, and most of a face. */
const [BONEY, CORALY] = [GIDRA_LOOKS.bone, GIDRA_LOOKS.coral];
const { abs, atan2, cos, hypot, max, PI, sin } = Math;
const joints = {
  hips: [null, [0, 20, 0]],
  chest: ['hips', [0, 24, 0]],
  head: ['chest', [0, 35, 0.8]], jaw: ['head', [0, 36, 1.4]],
  armL: ['chest', [6, 32.4, 0]], foreL: ['armL', [7.6, 25.4, 0.4]], armR: ['chest', [-6, 32.4, 0]], foreR: ['armR', [-7.6, 25.4, 0.4]], 'hand*': ['fore*', [7.8, 18.6, 1.6]],
  trident: ['handR', [-7.8, 18.2, 1.8]], shield: ['handL', [7.8, 18.2, 2.4]],
  'thigh*': ['hips', [2.9, 19, 0]], shinL: ['thighL', [3.3, 10.8, 0.8]], shinR: ['thighR', [-3.3, 10.8, 0.8]], 'foot*': ['shin*', [3.4, 2.4, -0.2]],
  weed: ['chest', [0, 33, -3.4]], tabard: ['hips', [0, 19.6, 3]],
};
/** A scallop as wide as he is, its hinge at the top: ribbed, and cut along its edge as they are. */
const scallop = { tag: 'shell', hard: true, fan: (x, y) => atan2(x - 7.8, 24.6 - y), d(x, y, z) {
  const [p, q] = [x - 7.8, 24.6 - y];
  const r = hypot(p, q * 0.94);
  const a = atan2(p, q);
  const edge = 15.6 - 0.9 * abs(sin(a * 4.8));
  return max(abs(z - 7.2 + 0.022 * ((x - 7.8) ** 2 + (y - 17) ** 2) - 0.5 * cos(a * 9.6)) - 0.75, r - edge, (abs(a) - 1.16) * r);
} };
const pieces = {
  hips: [loft('mail', 'y', [[16.6, 0, 0, 3.2, 2.7, 2.7], [19, 0, 0, 4.3, 3.1, 3.1], [22, 0, 0, 3.7, 2.9, 2.8], [24.6, 0, 0, 3.3, 2.7, 2.5]]), hoop('leather', [0, 20.8, 0], 3.9, 0.9, 'y', { sq: 0.8, h: 1.3 }), slab('iron', [0, 20.8, 3.6], [1.3, 1.2, 0.6], 0.3), ...[-1, 1].map((s) => slab('iron', [s * 4, 17.6, 0.2], [0.7, 2.8, 2.6], 0.4)), ...barnacles('barn', [[[2.4, 20.6, 3.4], [0.5, 0.2, 1], 0.9]])],
  chest: [
    loft('iron', 'y', [[23.4, 0, 0, 3.4, 2.8, 2.6], [27, 0, 0.4, 4.5, 3.7, 3], [30.6, 0, 0.3, 5.6, 4, 3.4], [33, 0, 0, 4.8, 3, 3], [34.2, 0, 0, 2.2, 2, 2]]),
    // Where the plate has gone on his right there is only him.
    { tag: 'dark', hard: true, d: (x, y, z) => max(hypot((x + 3.4) / 3, (y - 28) / 3.6) * 3 - 3, 1.4 - z, z - 4.1) }, ...[30, 28, 26].map((y) => path('bone', [[-5.6, y, 1.6], [-4, y - 0.3, 4.1], [-0.8, y - 0.8, 4.5]], 0.62, 0.55, { hard: true })), pair(path('trim', [[0.9, 33.4, 3], [3.6, 32.8, 2.8]], 0.5, 0.5, { hard: true })),
    ...coral('reef', [4.4, 33, -1.6], [0.5, 1, -0.5], 10, 1.5, { n: 5, seed: 2 }), ...coral('tube', [2, 30.6, 3.4], [0.4, 0.4, 1], 3.4, 0.9, { n: 4, seed: 5, wide: 0.4 }), ...barnacles('barn', [[[2.8, 26.6, 3.6], [0.3, 0, 1], 1.1], [[0.9, 25.4, 3.4], [0, 0, 1], 0.8]]),
  ],
  head: [
    ell('bone', [0, 39, 1.2], [3, 3.3, 3.2]), slab('bone', [0, 36.8, 3.6], [1.8, 1.2, 1.1], 0.4), ...[-1, 1].map((s) => ell('dark', [s * 1.35, 38.8, 4], [1, 1, 0.9], { hard: true })), ...[-1, 1].map((s) => ell('eye', [s * 1.35, 38.7, 4.5], [0.65, 0.65, 0.6], { hard: true })), slab('dark', [0, 37.4, 4.6], [0.4, 0.5, 0.5], 0.1),
    // A morion; they were the thing that year.
    ell('iron', [0, 41.2, 0.8], [3.7, 2.8, 3.9], { hard: true }), { tag: 'iron', hard: true, d: (x, y, z) => max(abs(y - 41.2 - 0.045 * (z - 0.8) ** 2 + 0.05 * x * x) - 0.45, hypot(x / 5, (z - 0.8) / 6.6) * 5 - 5) }, { tag: 'trim', hard: true, d: (x, y, z) => max(abs(x) - 0.5, hypot((y - 41.4) / 5.4, (z - 0.8) / 4.8) * 4.8 - 4.8, 42 - y) },
    ...coral('reef', [2, 42.6, 0.4], [0.8, 1, -0.1], 7, 1.1, { n: 5, seed: 6 }), ...coral('reef', [2.9, 38.2, 1.2], [1, 0.3, 0.5], 3.4, 0.9, { n: 3, seed: 8 }), strand('kelp', [-2.6, 39.4, -1.6], [-3.4, 31, -2.6], 0.9, { face: [0, 0, 1], seed: 2 }), strand('kelp', [0.4, 39.4, -2.6], [0.6, 30, -3.6], 1, { face: [0, 0, 1], seed: 5 }),
  ],
  jaw: [loft('bone', 'z', [[1, 0, 35.4, 2.2, 0.7, 0.9], [4, 0, 34.9, 1.8, 0.7, 0.8], [4.8, 0, 34.8, 1, 0.6, 0.6]]), slab('tooth', [0, 35.7, 4], [1.4, 0.4, 0.5], 0.1), strand('kelp', [0.5, 34.6, 4.4], [0.8, 29.6, 5], 0.7, { face: [0, 0, 1], seed: 4 })],
  armL: [path('reef', [[6, 32.4, 0], [7.6, 25.4, 0.4]], 2.3, 1.9), ...coral('reef', [7.4, 33.4, 0.4], [1, 0.8, 0.2], 8, 1.5, { n: 6, seed: 3 }), ell('tube', [6.4, 33, 0], [2.9, 2.4, 2.9]), ...coral('tube', [7.6, 31, 2], [0.7, 0.2, 1], 3.6, 1, { n: 4, seed: 2, wide: 0.3 })],
  armR: [path('mail', [[-6, 32.4, 0], [-7.6, 25.4, 0.4]], 1.9, 1.4), ell('iron', [-6.6, 33, 0], [3, 2.3, 3], { hard: true }), slab('iron', [-7.2, 30.8, 0], [2.1, 0.8, 2.5], 0.4), ...barnacles('barn', [[[-7.6, 34.8, 1], [-0.5, 1, 0.3], 1.1], [[-5.6, 35, 1.4], [0, 1, 0.5], 0.8]])],
  foreL: [path('reef', [[7.6, 25.4, 0.4], [7.8, 18.6, 1.6]], 1.9, 1.5), ...coral('reef', [8.6, 24.6, -0.6], [0.9, 0.5, -0.8], 4.4, 1, { n: 3, seed: 1 })],
  foreR: [path('bone', [[-7, 25.4, 0.4], [-7.3, 18.8, 1.6]], 0.75, 0.65, { hard: true }), path('bone', [[-8.3, 25.2, 0.3], [-8.3, 18.8, 1.4]], 0.75, 0.65, { hard: true }), hoop('leather', [-7.8, 20.6, 1.2], 1.4, 0.7, 'y', { h: 1.4 })],
  'hand*': [slab('bone', [7.8, 18.1, 1.8], [1.2, 1.4, 1.6], 0.5)],
  shield: { at: [7.8, 18.2, 2.4], K: 1.55, bounds: [-9, 25, 6, 30, 1, 11], shapes: [scallop, slab('shell', [7.8, 25, 6], [4, 1.2, 0.9], 0.3), path('leather', [[7.8, 21, 4.4], [7.8, 18.2, 2.2], [7.8, 15, 4.6]], 0.7, 0.7, { hard: true }), slab('iron', [7.8, 17.6, 5.6], [1.2, 3.6, 1.3], 0.3), ...barnacles('barn', [[[3.6, 15, 7.2], [0, 0, 1], 1.3], [[5, 13.4, 7], [0, -0.2, 1], 0.9], [[12.6, 20, 6.6], [0.2, 0.2, 1], 1]]), ...coral('reef', [13.8, 14.4, 6], [0.7, -0.1, 1], 4, 1, { n: 4, seed: 4 })] },
  // Held level with the floor as it is carved: its points before it, +z.
  trident: { at: [-7.8, 18.2, 1.8], bounds: [-16, 0, 10, 26, -28, 46], shapes: [
    path('wood', [[-7.8, 18.2, -18], [-7.8, 18.2, 26]], 0.72, 0.72, { hard: true }), ...[-3, 4, 24].map((z) => hoop('iron', [-7.8, 18.2, z], 0.72, 0.42, 'z', { h: 1.1 })), shard('iron', [-7.8, 18.2, -17.6], [0, 0, -1], 3.6, 1, { n: 4, back: 1, tip: 0.8 }),
    path('iron', [[-12, 18.2, 32], [-11.2, 18.2, 27.4], [-7.8, 18.2, 26], [-4.4, 18.2, 27.4], [-3.6, 18.2, 32]], 0.85, 0.85, { hard: true }), path('iron', [[-7.8, 18.2, 25], [-7.8, 18.2, 36]], 0.9, 0.8, { hard: true }), ...[[-12, 31.4, 7.4], [-7.8, 35, 8.6], [-3.6, 31.4, 7.4]].map(([x, z, l]) => shard('tip', [x, 18.2, z], [0, 0, 1], l, 1.15, { n: 4, back: 0.6, tip: 0.7, flat: 0.7 })),
    strand('kelp', [-11, 18, 28], [-11.6, 9.4, 27], 0.9, { face: [0, 0, 1], seed: 3 }), ...barnacles('barn', [[[-7.2, 18.8, 21], [0.6, 0.8, 0], 0.9]]),
  ] },
  'thigh*': [path('mail', [[2.9, 19, 0], [3.3, 10.8, 0.8]], 2.2, 1.6), slab('iron', [3.4, 15.6, 1.6], [1.7, 2.8, 0.8], 0.4)],
  shinL: [path('bone', [[2.8, 10.8, 0.8], [2.9, 2.8, -0.2]], 0.85, 0.75, { hard: true }), path('bone', [[4, 10.6, 0.6], [3.9, 2.8, -0.3]], 0.75, 0.65, { hard: true }), ell('bone', [3.3, 10.8, 1], [1.7, 1.5, 1.6], { hard: true }), strand('kelp', [4.4, 9.6, 0.4], [5, 3, 0.6], 0.8, { face: [1, 0, 0], seed: 2 })],
  shinR: [path('mail', [[-3.3, 10.8, 0.8], [-3.4, 2.6, -0.2]], 1.5, 1.1), loft('iron', 'y', [[3, -3.4, -0.1, 1.6, 1.7, 1.5], [6.6, -3.4, 0.2, 2, 2, 1.8], [10.6, -3.3, 0.7, 2, 2.2, 1.8]], { hard: true }), ...barnacles('barn', [[[-4.6, 7.4, 1.4], [-0.6, 0.2, 0.7], 1]])],
  'foot*': [loft('boot', 'z', [[-2, 3.4, 1.5, 1.4, 1.4, 1.4], [0, 3.4, 1.6, 1.7, 1.8, 1.5], [3, 3.4, 1, 1.6, 1.1, 1], [4.8, 3.4, 0.6, 0.9, 0.6, 0.6]], { hard: true })],
  weed: [[-3.4, 13, 1], [-1.2, 20, 3], [1.4, 17, 5], [3.6, 11, 7]].map(([x, l, s]) => strand('kelp', [x, 33.4, -3.2], [x * 1.3, 33 - l, -5], 1.5, { face: [0, 0, 1], seed: s, wave: 0.9, n: 2 })),
  tabard: [skirt('cloth', { y0: 20, y1: 8, a0: [3.9, 3.4], a1: [4.8, 4.2], open: PI - 0.62, at: PI, folds: 6, deep: 0.4, torn: 3, thick: 0.45 })],
};

const SCALLOP = [0x38161c, 0x602a2c, 0x8c4640, 0xb46e5a, 0xd29c80, 0xecccb0];
const IRON = [0x0e1112, 0x1c2122, 0x2f3636, 0x495150, 0x687069, 0x8e9488];
const iron = over((q) => vnoise(q.x / 1.8, q.y / 1.8, q.z / 1.8, 3) > 0.56, plain(RUST, 0.1), plain(IRON, 0.04));
const paint = {
  iron: slimed(KELP, iron, { much: 0.1, size: 2 }), mail: (q) => toneAt(RUST, 0.16 + ((Math.floor(q.y * 1.6) + Math.floor((q.x + q.z) * 1.6)) % 2 ? 0.1 : 0) + q.ny * 0.1), trim: plain([0x30200a, 0x5a3c10, 0x8a6018, 0xb48428, 0xd4a848, 0xf0d084], -0.1), leather: plain(RUST, -0.2), boot: plain(RUST, -0.16), wood: (q) => toneAt(RUST, 0.34 + (Math.floor(q.z * 0.7) % 3 ? 0 : -0.1)), tip: pointed(IRON, 0.16),
  bone: bored(BONE[0], plain(BONE, 0.04, { mottle: 0.16 }), { much: 0.1 }), tooth: plain(BONE, 0.2), dark: only(0x0a0a0c), eye: glowing(AQUA_L, 0.3), reef: coralled(CORAL, 0.02), tube: coralled(GUM, 0.06), barn: barnacled(BONE), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }), cloth: slimed(KELP, plain([0x0c1210, 0x18241e, 0x28392e, 0x3e543f, 0x5c7454, 0x86986e], -0.04), { much: 0.2 }),
  shell: (q) => { const a = q.shape.fan ? q.shape.fan(q.x, q.y) : 0; const r = hypot(q.x - 7.8, 24.6 - q.y); return toneAt(SCALLOP, 0.42 + 0.2 * cos(a * 9.6) + (Math.floor(r / 2.6) % 2 ? 0.14 : -0.1) + q.ny * 0.06); },
};
const GUARD = { 'handL>': [5, 27, 9.4], 'handL@': [-0.06, 0.04, 1] };
const moves = {
  // Over the top of the shield, and down through whoever is looking at it.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { chest: [-0.16, -0.5, 0], head: [0.1, 0.4, 0], ...GUARD, 'handL>': [2, 29, 9], 'handR>': [-9, 37, -3], 'handR@': [0.14, -0.1, 1], foot1: [0, 0, -0.2, 0], fwd: -0.14 }, 'io'],
      [0, { chest: [0.3, 0.44, 0], head: [-0.1, -0.3, 0], 'handL>': [9, 24, 5], 'handL@': [0.6, 0, 1], 'handR>': [-4.4, 30, 10], 'handR@': [0.06, -0.5, 1], foot0: [0, 0, 0.42, 0], fwd: 0.28, up: -0.14 }, 'in'],
      [0.18, { chest: [0.32, 0.46, 0], head: [-0.1, -0.3, 0], 'handL>': [9, 24, 5], 'handL@': [0.6, 0, 1], 'handR>': [-4.4, 29.6, 10], 'handR@': [0.06, -0.52, 1], foot0: [0, 0, 0.42, 0], fwd: 0.28, up: -0.14 }], [0.64, null, 'io'],
    ],
  },
  // And with the shield, all of him behind it.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { chest: [0.24, 0.7, 0], head: [0, -0.5, 0], jaw: [0.3, 0, 0], 'handL>': [3, 27, 5.4], 'handL@': [-0.3, 0, 1], 'handR>': [-9, 26, -4], 'handR@': [0.1, 0.9, 0.5], foot0: [0, 0, 0.1, 0], foot1: [0, 0, -0.3, 0.2], fwd: -0.2, up: -0.2 }, 'io'],
      [0, { chest: [0.3, -0.5, 0], head: [-0.2, 0.4, 0], jaw: [0.5, 0, 0], 'handL>': [-4, 30, 12], 'handL@': [0.5, 0.1, 1], 'handR>': [-10, 22, -3], 'handR@': [0.1, 0.9, 0.5], foot0: [0, 0, 0.6, 0], fwd: 0.5, up: -0.08 }, 'in'],
      [0.16, { chest: [0.26, -0.56, 0], head: [-0.2, 0.4, 0], jaw: [0.3, 0, 0], 'handL>': [-4, 32, 11], 'handL@': [0.5, 0.4, 1], 'handR>': [-10, 22, -3], 'handR@': [0.1, 0.9, 0.5], foot0: [0, 0, 0.6, 0], fwd: 0.5, up: -0.08, shake: 0.02 }, 'out'], [0.62, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.6, joints, pieces, paint, bounds: [-20, 20, -1, 56, -18, 16],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.5, toe: 4.4, heel: 2 }],
  chains: [{ joints: ['weed'], sway: 0.07, lift: 0.07, trail: -0.2, weight: 0.9, stiff: 40 }, { joints: ['tabard'], sway: 0.03, trail: 0.2, weight: 0.9 }, { joints: ['jaw'], sway: 0, lift: 0.08, rate: 1.4, turn: 0, jolt: 0.6 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 2 }],
  neck: [['chest', 0.3], ['head', 0.8]],
  stand: { 'handR>': [-9, 27.4, 4.4], 'handR@': [-0.04, 1, 0.04], 'handL>': [9.6, 20, 3.4], 'handL@': [0.9, 0, 0.5], head: [0.1, 0, 0.06] },
  going: { 'handR>': [-9, 30, 4.4], 'handR@': [0.1, 1, 0.2] },
  hunt: { chest: [0.08, -0.3, 0], head: [-0.06, 0.3, -0.06], ...GUARD, 'handR>': [-9, 28, -1], 'handR@': [0.2, 0.06, 1], foot0: [0.06, 0, 0.16, 0], foot1: [-0.06, 0, -0.14, 0], up: -0.06 },
  moves,
  habits: [
    // Nobody yet.
    ['looks', [[0.3, null], [0.9, { head: [-0.1, 0.7, 0], 'handL>': [6, 36, 7], 'handL@': [0.3, 1, 0.4], chest: [0, 0.2, 0] }, 'io'], [2, { head: [-0.1, -0.4, 0], 'handL>': [5, 36, 8], 'handL@': [0.1, 1, 0.4], chest: [0, -0.2, 0] }, 'io'], [2.5, { head: [0.3, 0, 0.1], jaw: [0.3, 0, 0], up: -0.03 }, 'io'], [3.1, null, 'io']]],
    // Attention, as far as that goes.
    ['stamps', [[0.3, null], [0.8, { 'handR>': [-9, 33, 4.4], 'handR@': [-0.04, 1, 0.04], chest: [-0.1, 0, 0], head: [-0.2, 0, 0], foot0: [0, 0.16, 0.06, 0] }, 'io'], [0.96, { 'handR>': [-9, 27.6, 4.4], 'handR@': [-0.04, 1, 0.04], shake: 0.02, head: [0.1, 0, 0] }, 'in'], [1.9, { chest: [-0.08, 0, 0], head: [-0.1, 0, 0] }, 'out'], [2.5, null, 'io']]],
  ],
  dies: {
    gone: 1.7, falls: 0.9,
    rows: [
      [0, null], [0.26, { up: -0.1, fwd: -0.16, chest: [-0.4, 0.3, 0], head: [-0.4, 0, 0.3], jaw: [0.7, 0, 0], 'handL>': [14, 26, 2], 'handL@': [1, 0.3, 0.3], 'handR>': [-12, 26, 5], 'handR@': [-0.5, 1, 0.2] }, 'out'], [0.56, { up: -0.5, pitch: 0.1, chest: [0.3, 0, 0.1], head: [0.5, 0.2, 0], jaw: [0.3, 0, 0], 'handL>': [10, 22, 8], 'handL@': [0.4, 0.6, 1], 'handR>': [-9, 30, 6], 'handR@': [0.1, 1, 0], 'foot*': [0.06, 0, 0, 0], foot1: [0, 0.1, -0.5, 1], glow: -0.2 }, 'in'],
      [0.94, { up: -0.84, roll: 1.34, free: 1, chest: [0.2, 0, 0.1], head: [0.2, 0.4, 0.2], jaw: [0.6, 0, 0], 'handL>': [15, 24, 8], 'handL@': [1, 0, 0.3], 'handR>': [-13, 26, 9], 'handR@': [-0.2, 1, 0.2], 'feet*': [0.12, 0.2, -0.2, 0.5], glow: -0.5 }, 'in'], [1.7, { up: -0.86, roll: 1.42, free: 1, chest: [0.24, 0, 0.1], head: [0.3, 0.4, 0.3], jaw: [0.5, 0, 0], 'handL>': [15, 24, 8], 'handL@': [1, 0, 0.3], 'handR>': [-13, 26, 9], 'handR@': [-0.2, 1, 0.2], 'feet*': [0.12, 0.2, -0.2, 0.5], glow: -0.9 }, 'io'],
    ],
    balls: [['chest', 0, 6, 0, 3.4], ['hips', 0, 0, 0, 3], ['head', 0, 3, 1, 2.6], ['footR', 0, 0, 0, 1.4], ['footL', 0, 0, 0, 1.4], ['armR', 0, 0, 0, 2.6]],
  },
  strikers: [['trident', 'blade']],
};
export default puppetMob('coralwarden', SPEC, {
  look: BONEY, height: 2.6,
  tones: { bite: [130, 0.35, 'triangle', 0.1, -50], pounce: [90, 0.3, 'sawtooth', 0.08, 50] },
  land: {
    bite(m, { g, sfx }) { lane(g, BONEY, m.x, m.y, m.z, m.yaw, 0.7, 3.6, 1.1, { secs: 0.07, k: 0.28, tear: false }); for (const s of [-0.24, 0, 0.24]) { const [a, b] = [m.yaw + s * 0.7, m.yaw + s]; g.vfx?.streak?.({ x: m.x + sin(a), y: m.y + 1.5, z: m.z + cos(a) }, { x: m.x + sin(b) * 3.4, y: m.y + 0.3, z: m.z + cos(b) * 3.4 }, { color: BONEY.hi, width: 0.14, life: 0.14 }); } sfx?.(620, 0.1, 'square', 0.06, -380); thud(g, 76, 240, 0.1); },
    pounce(m, { g, at, sfx }) { boom(g, CORALY, at.x, at.y, at.z, 1.7, { k: 0.4, light: 1 }); scatter(g, at.x, at.y + 1, at.z, CORALY.chips, 8, 4, 0.12, 0.6, 9, 2); sfx?.(190, 0.24, 'triangle', 0.1, -70); thud(g, 90, 300, 0.14); },
  },
});
