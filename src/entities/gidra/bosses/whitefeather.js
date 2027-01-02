import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop as band, loft, path } from '../../giantForm.js';
import { boom, chime, edge, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { blade } from '../carve.js';
import { beads, placeOf, prop, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, INK_R, JADE_R, LACQUER, LAMP_L, SILK, cloth, glowing, metal, over, plain, toneAt, lit } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * Lady Whitefeather, the Crane Dancer, who came down to the pond one winter to dance for the court and was given sleeves so that she would stay. She stands on
 * one leg because it is polite to leave the other ready. She has never been seen to run, though several people have been sure that she was further off than that.
 */
const KIT = GRAND_KITS.whitefeather.kit;
const { abs, cos, max, min, PI, sin } = Math;
const [L, FLOOR, RED] = [GIDRA_LOOKS.feather, GIDRA_LOOKS.tile, GIDRA_LOOKS.lacquer];
/** White, as it is in the shade of a hall; and a black with some blue left in it. */
const WHITE = [0x565a62, 0x808488, 0xa6a6a2, 0xc2c0b6, 0xdad6c8, 0xf0ece0];
const PALE = [0x5a3c34, 0x86605a, 0xae887a, 0xcca898, 0xe2c6b4, 0xf2e0d0];
const NIGHT = [0x07080e, 0x0f121c, 0x1a1f2e, 0x2a3144, 0x414a60, 0x667088];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  hips: [null, [0, 27, 0]],
  chest: ['hips', [0, 32, 0]],
  neck: ['chest', [0, 42, -0.4]],
  head: ['neck', [0, 49.4, 0.8]],
  'arm*': ['chest', [4.6, 40, -0.4]],
  'fore*': ['arm*', [6.8, 31.6, -0.8]],
  'hand*': ['fore*', [7.6, 23.4, 0.4]],
  'wing*': ['fore*', [7.2, 27.4, -0.4]],
  'fanA*': ['wing*', [7.6, 24, 0]], 'fanB*': ['wing*', [7.6, 24, 0]], 'fanC*': ['wing*', [7.6, 24, 0]],
  'thigh*': ['hips', [3, 26, 0.4]], 'shank*': ['thigh*', [3.5, 13.6, -2.6]], 'foot*': ['shank*', [3.9, 2, 0]],
  skirtF: ['hips', [0, 27.6, 2.6]], 'skirtS*': ['hips', [4, 27.6, 0]], plume1: ['hips', [0, 29, -3.4]], plume2: ['plume1', [0, 22, -9]],
  sash1: ['hips', [0, 30, -4.2]], sash2: ['sash1', [0, 20, -6.4]],
  ribbon1: ['head', [0, 54.4, -3.4]], ribbon2: ['ribbon1', [0, 47, -6.4]],
};
const sides = (f) => [1, -1].flatMap(f);
/** One feather in the plane of a wing (across x), from (y, z) at `x`, `a` radians back from straight down. */
const quill = (tag, x, y, z, a, len, w, t = 0.34) => blade(tag, [x, y, z], [x, y - cos(a) * len, z - sin(a) * len], w, t, [1, 0, 0], { at: 0.62, root: 0.5 });
const fan = (x0, lens) => lens.map((len, i) => quill('flight', x0 + (i - 1) * 0.5, 24.4, -0.4, (i - 1) * 0.15, len, 1.7));
/** Long plumes hung in a row, `n` of them over the front, side or back of her. */
const plumes = (tag, n, at, len, w) => Array.from({ length: n }, (_, i) => { const a = at(n > 1 ? i / (n - 1) : 0.5); const l = typeof len === 'function' ? len(i) : len; return blade(tag, a.p, [a.p[0] + a.d[0] * l, a.p[1] + a.d[1] * l, a.p[2] + a.d[2] * l], w, 0.44, a.f, { at: 0.6, root: 0.6 }); });
const round = (a, y, r, out) => ({ p: [sin(a) * r, y, cos(a) * r * 0.9], d: [sin(a) * out, -1, cos(a) * out], f: [sin(a), out, cos(a)] });
const pieces = {
  hips: [
    loft('robe', 'y', [[23.6, 0, 0, 3.4, 3, 3], [25.4, 0, 0, 5.2, 4, 4.4], [28, 0, 0, 4.8, 3.7, 4], [31, 0, 0, 3.4, 2.8, 2.7], [33, 0, 0, 3.3, 2.8, 2.5]]),
    band('sash', [0, 30.9, 0], 3.4, 1, 'y', { h: 2, sq: 0.84 }), band('gold', [0, 32.6, 0], 3.5, 0.36, 'y', { sq: 0.84 }), band('gold', [0, 29, 0], 3.9, 0.36, 'y', { sq: 0.84 }),
    ell('jade', [0, 30.8, 3.4], [1.3, 1.5, 0.8], { hard: true }), band('gold', [0, 30.8, 3.5], 1.5, 0.36, 'z'), ...sides((s) => ell('sash', [1.6 * s, 31.2, -3.7], [1.9, 1.4, 1], { hard: true })),
  ],
  chest: [
    loft('robe', 'y', [[30, 0, 0, 2.6, 2.3, 2], [32, 0, 0, 3.2, 2.7, 2.4], [35, 0, 0.3, 4.1, 3.4, 3], [38, 0, 0.1, 4.7, 3.2, 3.2], [40.6, 0, -0.3, 4.4, 2.3, 2.6], [42.4, 0, -0.5, 2.3, 1.7, 1.8]]),
    ...sides((s) => [ell('robe', [1.9 * s, 36.4, 2.3], [1.9, 2, 1.6]), ell('robe', [4.4 * s, 40, -0.4], [1.8, 1.8, 1.8]), ...[0, 1, 2, 3].map((i) => blade('down', [(4.4 + i * 0.3) * s, 41.6 - i * 0.4, 1.4 - i * 1.2], [(8 + i * 0.1) * s, 38.2 - i * 0.6, 1.2 - i * 1.6], 1.6, 0.5, [0.5 * s, 0.8, 0.2], { at: 0.5 }))]),
    path('red', [[-3.4, 41.4, 0.6], [-1, 38, 3.4], [1.6, 34.6, 3.6], [3, 32.4, 2.4]], 0.62, 0.62, { hard: true }), path('red', [[3.4, 41.4, 0.6], [1.4, 39.2, 3], [0, 37.2, 3.9]], 0.62, 0.62, { hard: true }),
    ...beads('bead', [[-3, 41.6, 1.4], [-1.6, 39.4, 3.2], [0, 38.6, 3.9], [1.6, 39.4, 3.2], [3, 41.6, 1.4]], 0.56, { big: [3], alt: 'jade' }),
  ],
  neck: [loft('neck', 'y', [[41, 0, -0.6, 1.9, 1.7, 1.7], [43.4, 0, -0.5, 1.45, 1.35, 1.35], [47, 0, 0, 1.3, 1.25, 1.25], [50, 0, 0.6, 1.5, 1.4, 1.4]]), band('gold', [0, 42.6, -0.5], 1.7, 0.4, 'y'), band('gold', [0, 44, -0.4], 1.5, 0.34, 'y')],
  head: { K: 2.6, shapes: [
    ell('face', [0, 51.6, 1.4], [2.7, 3.3, 2.9]), ell('face', [0, 49.3, 2.6], [1.5, 1.3, 1.4]), ell('hair', [0, 52.6, -0.4], [3.1, 3.2, 3.1]), path('lip', [[-0.7, 49.9, 4], [0, 49.8, 4.2], [0.7, 49.9, 4]], 0.4, 0.4, { hard: true }),
    // The mask: gold to the cheekbones, and a beak on it that is not for show.
    ell('mask', [0, 52.5, 2.6], [2.95, 1.7, 2.3], { hard: true }), loft('beak', 'z', [[3.6, 0, 52.4, 1.5, 1.3, 1.2], [6, 0, 52, 1, 0.9, 0.8], [9, 0, 51.3, 0.66, 0.6, 0.5], [12, 0, 50.5, 0.4, 0.34, 0.3], [13.4, 0, 50.1, 0.18, 0.16, 0.16]], { hard: true }),
    ...sides((s) => [ell('eye', [1.5 * s, 52.8, 4.5], [0.72, 0.42, 0.5], { hard: true, rot: [0, 0.3 * s, 0.3 * s] }), blade('mask', [2.4 * s, 53, 3], [5.2 * s, 55.4, 0.4], 0.9, 0.5, [0.5 * s, 0, 1]), path('hair', [[2.6 * s, 53, 1.6], [3.3 * s, 50, 1.6], [3.1 * s, 46.6, 1.8]], 0.7, 0.3, { hard: true }), ell('jade', [3.2 * s, 49.6, 0.2], [0.5, 0.9, 0.5], { hard: true })]),
    ell('crown', [0, 55.4, 1.2], [1.9, 1, 2.1], { hard: true }), ell('hair', [0, 56.6, -1.8], [2, 1.7, 1.9]), ell('hair', [0, 54.2, -3], [1.7, 1.6, 1.4]), band('gold', [0, 55.4, -1.6], 1.8, 0.4, 'y'),
    ...sides((s) => [path('gold', [[0.6 * s, 56.8, -1.8], [4.8 * s, 58.2, -2.6]], 0.3, 0.24, { hard: true }), ell('bead', [4.9 * s, 58.2, -2.6], 0.62, { hard: true }), path('red', [[4.7 * s, 58, -2.6], [4.9 * s, 55, -2.6]], 0.26, 0.22, { hard: true })]),
    ...[-0.34, 0, 0.34].map((a) => blade('flight', [sin(a) * 1.2, 57.4, -2.4], [sin(a) * 7, 57.4 + cos(a) * 6.4, -6.4], 0.9, 0.34, [0, 0.5, 1], { at: 0.6 })),
  ] },
  'arm*': [path('robe', [[4.6, 40, -0.4], [6.8, 31.6, -0.8]], 1.7, 1.35), ...[0, 1, 2].map((i) => quill('down', 5.6 + i * 0.5, 38.6 - i * 2, -1, 0.62, 6.6, 1.5, 0.45))],
  'fore*': [path('robe', [[6.8, 31.6, -0.8], [7.5, 24.4, 0.3]], 1.3, 0.9), band('gold', [7.5, 24.8, 0.2], 1.05, 0.4, 'y'), band('red', [7.3, 27, 0], 1.2, 0.5, 'y')],
  'hand*': { K: 2.4, shapes: [ell('face', [7.6, 22.6, 0.6], [0.7, 1.2, 1]), ...[-0.7, 0, 0.7].map((d, i) => path('face', [[7.6, 21.8, 0.7 + d], [7.5, 20, 1 + d * 1.4], [7.3, 18.6 + abs(i - 1) * 0.5, 1.2 + d * 1.7]], 0.36, 0.26, { hard: true })), path('face', [[7.4, 22.6, 1.4], [6.9, 21, 2.3]], 0.36, 0.28, { hard: true })] },
  // The sleeve of her wing: what covers it, and the short flight feathers out of it.
  'wing*': [...[0, 1, 2, 3, 4].map((i) => quill('flight', 7.1 + (i % 2) * 0.5, 31.6 - i * 1.7, -1, 1.28 - i * 0.16, 12.5 + i * 0.7, 1.75)), ...[0, 1, 2, 3, 4].map((i) => quill('down', 7.7 - (i % 2) * 0.4, 32 - i * 1.7, 0, 1.2 - i * 0.15, 6.6, 1.6, 0.5))],
  'fanA*': fan(7.9, [19.6, 20.4, 19.8]), 'fanB*': fan(7.4, [18.6, 19.2, 18.2]), 'fanC*': fan(6.9, [16.8, 17, 15.8]),
  'thigh*': [loft('fluff', 'y', [[15.6, 3.4, -2.2, 0.8, 0.8, 0.8], [18, 3.3, -1.6, 1.6, 1.6, 1.6], [22, 3.1, -0.4, 2.3, 2.3, 2.3], [26, 3, 0.4, 2.4, 2.4, 2.4]]), path('shin', [[3.2, 19, -1.2], [3.5, 13.6, -2.6]], 1, 0.72), ell('shin', [3.5, 13.6, -2.6], [1, 1.1, 1.1])],
  'shank*': [path('shin', [[3.5, 13.6, -2.6], [3.9, 2.2, 0]], 0.74, 0.62), band('gold', [3.55, 11.6, -2.1], 0.95, 0.36, 'y'), band('red', [3.6, 10.6, -1.9], 0.9, 0.34, 'y')],
  'foot*': [ell('shin', [3.9, 1.7, 0], [0.9, 0.9, 0.9]), ...[-0.5, 0, 0.5].map((a) => path('shin', [[3.9, 1.2, 0.2], [3.9 + sin(a) * 3, 0.9, 0.2 + cos(a) * 3], [3.9 + sin(a) * 5.4, 0.3, 0.2 + cos(a) * 5.4]], 0.6, 0.28, { hard: true })), path('shin', [[3.9, 1.2, -0.2], [3.9, 0.4, -2.4]], 0.5, 0.26, { hard: true })],
  skirtF: [...plumes('long', 3, (k) => round(-0.5 + k, 28, 3.6, 0.16), 15, 2), ...plumes('over', 4, (k) => round(-0.66 + k * 1.32, 28.4, 3.9, 0.3), 8.4, 1.7)],
  'skirtS*': [...plumes('long', 3, (k) => round(0.85 + k * 1.2, 28, 4, 0.22), 16.4, 2.1), ...plumes('over', 4, (k) => round(0.75 + k * 1.4, 28.4, 4.3, 0.36), 9, 1.7)],
  plume1: [...plumes('tail', 5, (k) => { const a = (k - 0.5) * 1.5; return { p: [sin(a) * 3.2, 28.6, -2.6 - cos(a) * 1.2], d: [sin(a) * 0.5, -0.62, -0.78], f: [sin(a) * 0.4, 0.78, -0.62] }; }, 15, 1.7), ...plumes('over', 4, (k) => { const a = (k - 0.5) * 1.3; return { p: [sin(a) * 3, 29.4, -3.2], d: [sin(a) * 0.5, -0.5, -0.86], f: [sin(a) * 0.4, 0.86, -0.5] }; }, 9, 1.7)],
  plume2: plumes('tail', 5, (k) => { const a = (k - 0.5) * 1.3; return { p: [sin(a) * 4.6, 23.6, -8.4], d: [sin(a) * 0.55, -0.9, -0.5], f: [sin(a) * 0.4, 0.5, -0.9] }; }, (i) => 16 - abs(i - 2) * 2, 1.5),
  sash1: sides((s) => blade('sash', [1.2 * s, 30.6, -4.2], [2.6 * s, 19.4, -6.6], 1.3, 0.4, [0, 0.2, -1], { root: 0.8, at: 0.7 })), sash2: sides((s) => blade('sash', [2.4 * s, 20.6, -6.4], [3.4 * s, 9, -6.8], 1.4, 0.4, [0, 0, -1], { root: 0.9, at: 0.5 })),
  ribbon1: [path('hair', [[0, 54.4, -3.4], [0, 51, -5.6], [0, 46.6, -6.4]], 1.2, 0.9, { hard: true }), ...sides((s) => blade('red', [0.8 * s, 54.6, -3.8], [1.8 * s, 46.6, -6.6], 0.7, 0.3, [0, 0.3, -1]))],
  ribbon2: [path('hair', [[0, 47, -6.4], [0, 42, -6.4], [0, 36.6, -5.4]], 0.95, 0.3, { hard: true }), band('gold', [0, 45.6, -6.4], 1.05, 0.36, 'y'), ...sides((s) => blade('red', [1.6 * s, 47, -6.5], [2.4 * s, 38, -6], 0.75, 0.3, [0, 0, -1]))],
};
/** A feather: a shaft down the middle, and the end of it dipped in ink. */
const feathered = (ramp, tip, from, more = 0) => (q) => {
  const k = q.shape.along(q.x, q.y, q.z);
  if (k > from + 0.05 * sin(q.x * 3 + q.z * 2)) return toneAt(tip, lit(q, 0.02, { mottle: 0.08 }));
  return toneAt(ramp, lit(q, more + 0.16 * k, { mottle: 0.03, fold: 0.5 }));
};
const white = cloth(WHITE, 0.02);
const paint = {
  robe: over((q) => abs(((q.y * 0.5 + q.x * 0.32) % 2 + 2) % 2 - 1) < 0.12 && q.y > 33, plain(GOLD, 0), white), fluff: plain(WHITE, 0.02, { mottle: 0.3, size: 0.9 }), sash: cloth(LACQUER, 0.04), red: plain(LACQUER, 0.1),
  flight: feathered(WHITE, NIGHT, 0.64, 0.02), down: feathered(WHITE, SILK, 2, 0.04), over: feathered(WHITE, NIGHT, 0.86, 0), long: feathered(WHITE, LACQUER, 0.84, -0.06), tail: feathered(NIGHT, INK_R, 2, 0.06),
  neck: over((q) => q.z < -0.6 + (q.y - 44) * 0.1, white, plain(NIGHT, 0.02)), face: plain(PALE, 0.06, { mottle: 0.04 }), hair: plain(NIGHT, 0.02, { mottle: 0.3, size: 0.8 }), lip: () => 0x8a1c18, crown: plain([0x3a0606, 0x6a0c0a, 0x9c1810, 0xc62c1a, 0xe2503a], 0.1, { mottle: 0.3, size: 0.8 }),
  mask: metal(GOLD, 0.06), beak: over((q) => q.z > 9, plain(NIGHT, 0.1), metal(GOLD, 0.02)), gold: metal(GOLD, 0.1), jade: metal(JADE_R, 0.16), bead: metal(LACQUER, 0.1), eye: glowing(LAMP_L, 0.1), shin: plain([0x0c0c10, 0x1a1a20, 0x2a2a30, 0x40403f, 0x5e5c54, 0x827e70], 0.02, { mottle: 0.3, size: 0.7 }),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** How far her wings are open: 0 a sleeve, 1 a fan the height of a door. `turn` which way the flat of them faces. */
const open = (k, turn = 1.5) => ({ 'wing*': [0, turn, 0], 'fanA*': [0.5 - 0.5 * k, 0, 0], 'fanB*': [0.52 - 0.06 * k, 0, 0], 'fanC*': [0.54 + 0.44 * k, 0, 0] });
/** The one leg, and the other put away under her. */
const TUCKED = { foot1: [0.1, 0.56, 0.1, 0.9], side: 0.13 };
const DOWN = { foot1: [0, 0, 0, 0] };
const moves = {
  // All the way back on the one leg with her neck drawn in; and then she is at the other end of it.
  beakthrust: {
    wind: 0.85,
    rows: [
      [-0.85, null], [-0.4, { ...TUCKED, ...open(0.8, 1.4), up: -0.2, fwd: -0.3, chest: [-0.3, 0, 0], neck: [-0.5, 0, 0], head: [0.8, 0, 0], 'handL>': [20, 47, -7], 'handR>': [-20, 47, -7] }, 'io'], [-0.12, { ...TUCKED, ...open(1, 1.4), up: -0.34, fwd: -0.44, pitch: 0.1, chest: [-0.34, 0, 0], neck: [-0.6, 0, 0], head: [0.84, 0, 0], 'handL>': [19, 51, -9], 'handR>': [-19, 51, -9], shake: 0.008 }, 'out'],
      [0.03, { ...DOWN, ...open(0.1, 0.4), free: 1, gone: 1, up: -0.24, pitch: 1.05, chest: [0.3, 0, 0], neck: [0.14, 0, 0], head: [-0.5, 0, 0], 'handL>': [9, 30, -15], 'handR>': [-9, 30, -15], foot0: [0, 0.36, -0.95, 1.1], foot1: [0, 0.5, -1.1, 1.2], plume1: [-0.5, 0, 0] }, 'in'],
      [0.14, { ...DOWN, ...open(0.1, 0.4), free: 1, gone: 1, up: -0.26, pitch: 1, chest: [0.3, 0, 0], neck: [0.1, 0, 0], head: [-0.4, 0, 0], 'handL>': [9, 30, -15], 'handR>': [-9, 30, -15], foot0: [0, 0.06, 0.34, 0], foot1: [0, 0.4, -1.05, 1.1], plume1: [-0.4, 0, 0] }, 'out'],
      [0.4, { ...DOWN, ...open(0.7), gone: 1, free: 1, up: -0.3, pitch: 0.3, chest: [0.2, 0, 0], head: [-0.3, 0, 0], 'handL>': [20, 34, -3], 'handR>': [-20, 34, -3], foot0: [0, 0, 0.3, 0], foot1: [0, 0, -0.3, 0.3] }, 'io'], [0.85, null, 'io'],
    ],
  },
  // Both sleeves across her, as though she were cold; and then a quarter of a winter out of them.
  fanstorm: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.5, { ...DOWN, ...open(0.2, 0.9), turn: 0.3, up: -0.24, chest: [0.14, 0.3, 0], head: [0.1, -0.3, 0], 'handL>': [-5, 37, 8], 'handR>': [6, 33, 9] }, 'io'], [-0.16, { ...DOWN, ...open(0.3, 0.9), turn: 0.4, up: -0.34, chest: [0.2, 0.4, 0], head: [0.1, -0.5, 0], 'handL>': [-7, 38, 7], 'handR>': [8, 34, 8], foot0: [0, 0, -0.2, 0] }, 'out'],
      [0.04, { ...DOWN, ...open(1, 1.5), turn: -0.1, up: 0.02, fwd: 0.2, chest: [0.1, -0.1, 0], head: [-0.1, 0, 0], 'handL>': [17, 43, 13], 'handR>': [-17, 41, 13], foot0: [0, 0, 0.35, 0], foot1: [0, 0, -0.35, 0.5] }, 'in'],
      [0.24, { ...DOWN, ...open(1, 1.5), turn: -0.2, up: -0.06, fwd: 0.24, chest: [0.16, -0.2, 0], head: [-0.1, 0.1, 0], 'handL>': [22, 37, 2], 'handR>': [-22, 36, 2], foot0: [0, 0, 0.35, 0], foot1: [0, 0, -0.35, 0.5] }, 'out'], [0.5, { ...open(0.7), up: -0.06, chest: [0.1, 0, 0], 'handL>': [19, 30, 0], 'handR>': [-19, 30, 0] }, 'io'], [1, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < 0 || s > 0.42) return;
      const w = m.windAt || m;
      [-0.5, 0, 0.5].forEach((a, n) => { for (const j of [0, 1]) { const t = s - 0.03 * n - j * 0.07; if (t > 0 && t < 0.24) { const [x, z] = spot(w.x, w.z, w.yaw + a, 2 + t * 58, (j - 0.5) * 1.3); put(`f${n}${j}`, QUILL, x, m.y + 1.5 - t * 2, z, { ry: w.yaw + a, rz: t * 20 + j, s: 1.1 }); } } });
    },
  },
  // Twice round on the one leg with the other straight out, and the tips of her wings taking the corners.
  onelegged: {
    wind: 0.95,
    rows: [
      [-0.95, null], [-0.5, { ...open(0.3, 0.9), ...TUCKED, turn: -0.5, up: -0.24, chest: [0.16, -0.5, 0], head: [0, 0.6, 0], 'handL>': [-3, 33, 9], 'handR>': [-16, 30, -6] }, 'io'], [-0.2, { ...open(0.3, 0.9), ...TUCKED, turn: -0.8, up: -0.34, chest: [0.2, -0.6, 0], head: [0, 0.8, 0], 'handL>': [-5, 33, 8], 'handR>': [-15, 30, -9] }, 'out'],
      [0.04, { ...open(1, 1.2), up: 0.06, free: 1, side: 0.13, turn: 0, spin: PI, foot1: [-0.75, 0.86, 0.1, 0.9], roll: 0.16, chest: [0, 0.2, 0.1], 'handL>': [22, 47, 0], 'handR>': [-22, 40, 0], head: [0, 0.3, 0] }, 'in'],
      [0.44, { ...open(1, 1.2), up: 0.08, free: 1, side: 0.13, spin: TAU * 2, foot1: [-0.75, 0.86, 0.1, 0.9], roll: 0.14, chest: [0, 0.2, 0.1], 'handL>': [22, 47, 0], 'handR>': [-22, 41, 0], head: [0, 0.2, 0] }, 'out'],
      [0.66, { ...open(0.7, 1.2), ...TUCKED, spin: TAU * 2, up: -0.12, chest: [0.3, 0, 0], head: [0.1, 0, 0], 'handL>': [18, 30, -3], 'handR>': [-18, 30, -3] }, 'io'], [1.1, null, 'io'],
    ],
  },
  // Up into the beams of the hall, and there she stays for as long as it takes what she has let go of to come down.
  featherfall: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.94, { ...DOWN, ...open(0.5, 1.5), up: -0.46, chest: [0.3, 0, 0], head: [-0.2, 0, 0], 'handL>': [19, 26, -7], 'handR>': [-19, 26, -7] }, 'io'],
      [-0.66, { ...DOWN, ...open(1), free: 1, up: 1.15, chest: [-0.2, 0, 0], head: [-0.2, 0, 0], 'handL>': [19, 54, 0], 'handR>': [-19, 54, 0], foot0: [0, -0.2, -0.1, 1], foot1: [0, 0.3, 0, 1] }, 'out'], [-0.4, { ...DOWN, ...open(1), free: 1, up: 1.5, chest: [-0.1, 0, 0], head: [0.2, 0, 0], 'handL>': [23, 36, 1], 'handR>': [-23, 36, 1], foot0: [0, -0.1, -0.2, 1], foot1: [0, 0.4, 0, 1] }, 'io'],
      [-0.16, { ...DOWN, ...open(1), free: 1, up: 1.62, pitch: -0.1, chest: [-0.24, 0, 0], head: [0.3, 0, 0], 'handL>': [18, 55, -2], 'handR>': [-18, 55, -2], foot0: [0, -0.1, -0.2, 1], foot1: [0, 0.4, 0, 1] }, 'io'],
      [0.04, { ...DOWN, ...open(1, 1.3), free: 1, up: 1.5, pitch: 0.2, chest: [0.3, 0, 0], head: [0.2, 0, 0], 'handL>': [19, 29, 7], 'handR>': [-19, 29, 7], foot0: [0, 0, -0.3, 1], foot1: [0, 0.4, -0.1, 1] }, 'in'], [0.3, { ...DOWN, ...open(1), free: 1, up: 1.0, chest: [0, 0, 0], head: [0.2, 0, 0], 'handL>': [21, 45, 0], 'handR>': [-21, 45, 0], foot0: [0, -0.1, -0.1, 1], foot1: [0, 0.3, 0, 1] }, 'io'],
      [0.62, { ...DOWN, ...open(0.8), free: 1, up: 0, foot0: [0, 0, 0, 0], foot1: [0, 0.3, 0.1, 0.8], chest: [0.1, 0, 0], 'handL>': [20, 42, -1], 'handR>': [-20, 42, -1] }, 'in'], [0.76, { ...DOWN, ...open(0.6), up: -0.3, chest: [0.2, 0, 0], 'handL>': [19, 32, -2], 'handR>': [-19, 32, -2] }, 'out'], [1.25, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      KIT.spots('featherfall', w.x, w.z, w.yaw).forEach((q, n) => {
        const t = (s + 0.3 - n * 0.012) / 0.32;
        if (t < 0 || s > 0.7) return;
        const k = min(1, t);
        put(`q${n}`, QUILL, q.x, m.y + 1 + (1 - k * k) * 9, q.z, { rx: PI / 2 + sin(n) * 0.16 * k, ry: n * 2.1 + (1 - k) * 3, s: 1.7 * (s > 0.5 ? max(0.01, 1 - (s - 0.5) * 5) : 1) });
      });
    },
  },
  // She shuts herself up in them altogether. It is when they open again that one wants to be between two of them.
  pairedwings: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.6, { ...DOWN, ...open(0.6, 2.4), up: -0.2, chest: [0.24, 0, 0], neck: [0.2, 0, 0], head: [0.4, 0, 0], 'handL>': [4, 47, 8], 'handR>': [-4, 47, 8] }, 'io'], [-0.18, { ...DOWN, ...open(0.5, 2.4), up: -0.36, chest: [0.34, 0, 0], neck: [0.3, 0, 0], head: [0.5, 0, 0], 'handL>': [2, 47, 8], 'handR>': [-2, 47, 8], shake: 0.012 }, 'out'],
      [0.03, { ...DOWN, ...open(1, 1.5), up: 0.3, free: 1, chest: [-0.34, 0, 0], neck: [-0.1, 0, 0], head: [-0.2, 0, 0], 'handL>': [23, 47, -3], 'handR>': [-23, 47, -3], foot0: [0, 0.2, 0, 1], foot1: [0, 0.3, 0.1, 1], plume1: [-0.6, 0, 0] }, 'snap'],
      [0.3, { ...DOWN, ...open(1, 1.5), up: 0.1, chest: [-0.2, 0, 0], head: [-0.1, 0, 0], 'handL>': [24, 41, -2], 'handR>': [-24, 41, -2], plume1: [-0.4, 0, 0] }, 'io'], [0.56, { ...open(0.6), up: -0.1, 'handL>': [20, 32, -1], 'handR>': [-20, 32, -1] }, 'io'], [1.05, null, 'io'],
    ],
  },
};
const habits = [
  ['sees to a feather', [[0.3, null], [1, { ...open(0.7, 0.5), 'handL>': [13, 37, 6], chest: [0, 0.2, 0], neck: [0.3, 0.4, 0], head: [0.5, 0.4, 0] }, 'io'], [1.4, { ...open(0.8, 0.5), 'handL>': [13, 38, 6], chest: [0, 0.2, 0], neck: [0.4, 0.4, 0], head: [0.7, 0.4, 0] }, 'io'], [1.8, { ...open(0.8, 0.5), 'handL>': [13, 37, 6], chest: [0, 0.2, 0], neck: [0.3, 0.44, 0], head: [0.5, 0.5, 0] }, 'io'], [2.2, { ...open(0.8, 0.5), 'handL>': [13, 38, 6], chest: [0, 0.2, 0], neck: [0.4, 0.4, 0], head: [0.7, 0.4, 0] }, 'io'], [2.7, { ...open(1, 1.5), 'handL>': [21, 42, 0], head: [-0.1, 0.3, 0] }, 'io'], [3.5, null, 'io']]],
  // Nobody is meant to see this one.
  ['dances', [[0.3, null], [0.8, { ...DOWN, ...open(0.9), up: -0.3, chest: [0.4, 0, 0], head: [0.3, 0, 0], 'handL>': [20, 32, -5], 'handR>': [-20, 32, -5] }, 'io'], [1.1, { ...open(1), free: 1, up: 0.4, chest: [-0.2, 0, 0], head: [-0.4, 0, 0], 'handL>': [20, 51, 0], 'handR>': [-20, 51, 0], foot0: [0, 0, 0, 1], foot1: [0, 0.5, 0.3, 0.6] }, 'out'], [1.4, { ...DOWN, ...open(0.9), free: 1, up: -0.1, turn: 0.4, chest: [0, 0.2, 0], 'handL>': [22, 38, 2], 'handR>': [-22, 36, -4], foot0: [0, 0, 0, 0], foot1: [0, 0, 0, 0] }, 'in'], [1.7, { ...open(1), free: 1, up: 0.4, turn: -0.3, chest: [-0.2, 0, 0], head: [-0.4, 0, 0], 'handL>': [20, 51, 0], 'handR>': [-20, 51, 0], foot0: [0, 0.5, 0.3, 0.6], foot1: [0, 0, 0, 1] }, 'out'], [2, { ...DOWN, ...open(0.9), up: -0.1, turn: 0, 'handL>': [22, 38, 0], 'handR>': [-22, 38, 0] }, 'in'], [2.5, { ...DOWN, ...open(0.5), up: -0.3, chest: [0.5, 0, 0], head: [0.4, 0, 0], 'handL>': [18, 30, -6], 'handR>': [-18, 30, -6] }, 'io'], [3.3, null, 'io']]],
  ['stretches', [[0.3, null], [1, { ...open(1, 1.3), 'handR>': [-21, 29, -7], foot1: [-0.2, 0.34, -0.5, 1], chest: [0.1, 0, 0.1], neck: [0, -0.4, 0], head: [0, -0.4, 0] }, 'io'], [2, { ...open(1, 1.3), 'handR>': [-22, 28, -8], foot1: [-0.2, 0.3, -0.62, 1.1], chest: [0.14, 0, 0.14], neck: [0, -0.4, 0], head: [0, -0.5, 0] }, 'io'], [2.8, null, 'io']]],
];

const FOLDED = open(0, 0.5);
export const SPEC = {
  U: 0.05, K: 2, joints, pieces, paint, bounds: [-20, 20, -1, 68, -24, 16],
  legs: [{ hip: 'thigh*', knee: 'shank*', foot: 'foot*', bend: -1, sole: 2, toe: 5, heel: 2.4 }],
  feet: { lift: 0.34 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 1, pole: [0.7, -0.5, -0.9] }],
  chains: [
    { joints: ['plume1', 'plume2'], sway: 0.05, lift: 0.04, lag: 0.7, trail: -0.16, weight: 0.5 }, { joints: ['skirtF'], sway: 0.03, trail: 0.1, weight: 0.5 }, { joints: ['skirtSL'], axis: 'z', sway: 0.03, trail: 0.06, weight: 0.5 }, { joints: ['skirtSR'], axis: 'z', sway: 0.03, trail: 0.06, weight: 0.5 },
    { joints: ['sash1', 'sash2'], sway: 0.08, trail: -0.3, weight: 0.8, lag: 0.7, stiff: 40 }, { joints: ['ribbon1', 'ribbon2'], sway: 0.08, trail: -0.24, weight: 0.8, lag: 0.8, stiff: 40 },
  ],
  gait: { sway: 0.5, bob: 0.9, roll: 0.5, lean: 0.7 },
  neck: [['neck', 0.5], ['head', 0.5]],
  stand: { ...FOLDED, ...TUCKED, neck: [0.06, 0, 0], 'handL>': [9, 27, 4.4], 'handR>': [-5, 33, 7] },
  going: { foot1: TUCKED.foot1.map((v) => -v), side: -0.13 },
  hunt: { ...open(0.3, -0.1), 'fanA*': [-0.16, 0, 0], foot1: TUCKED.foot1.map((v) => -v), side: -0.13, up: -0.12, chest: [0.12, 0, 0], neck: [0.2, 0, 0], head: [-0.24, 0, 0], 'handL>': [14, 33, -4], 'handR>': [-14, 33, -4] },
  moves, habits,
  dies: {
    gone: 3, falls: 1.5,
    rows: [
      [0, { ...DOWN }], [0.24, { ...DOWN, ...open(0.6), chest: [-0.4, 0.2, 0], neck: [-0.3, 0, 0], head: [-0.3, 0, 0], fwd: -0.14, 'handL>': [18, 40, -4], 'handR>': [-18, 44, -4] }, 'out'],
      // Once round, more slowly than she ever did it; and down, as it should be done.
      [0.5, { ...DOWN, ...open(0.9), up: 0.1, free: 1, spin: 1, chest: [-0.2, 0, 0], head: [-0.4, 0, 0], 'handL>': [20, 50, 0], 'handR>': [-20, 50, 0], foot0: [0, 0, 0, 0.9], foot1: [0, 0.3, -0.2, 1] }, 'io'], [1.1, { ...DOWN, ...open(1), up: -0.1, free: 1, spin: TAU, chest: [-0.1, 0, 0], head: [-0.3, 0, 0.2], 'handL>': [22, 42, 0], 'handR>': [-22, 42, 0], foot0: [0, 0, 0.2, 0], foot1: [0, 0, -0.3, 0.6] }, 'io'],
      [1.6, { ...DOWN, ...open(0.9, 1.1), spin: TAU, up: -0.78, free: 1, pitch: 0.1, chest: [0.6, 0, 0], neck: [0.3, 0, 0], head: [0.3, 0, 0.2], 'handL>': [19, 31, 4], 'handR>': [-19, 31, 4], foot0: [0.1, 0.05, 0.56, 0], foot1: [-0.1, 0.1, -0.7, 1.1], skirtF: [-0.7, 0, 0], plume1: [-0.66, 0, 0], plume2: [-0.44, 0, 0], sash1: [-0.6, 0, 0] }, 'io'],
      [2.3, { ...DOWN, ...open(0.9, 1.1), spin: TAU, up: -0.86, free: 1, pitch: 0.14, chest: [0.9, 0, 0], neck: [0.5, 0, 0], head: [0.5, 0, 0.3], 'handL>': [18, 34, 8], 'handR>': [-18, 34, 8], foot0: [0.1, 0.05, 0.56, 0], foot1: [-0.1, 0.1, -0.7, 1.1], skirtF: [-0.9, 0, 0], plume1: [-0.66, 0, 0], plume2: [-0.44, 0, 0], sash1: [-0.6, 0, 0], glow: -0.1 }, 'io'],
    ],
    then(m, u) {
      if (u < 2.6) for (const { R } of monsterEvents(m, 'moults', u < 1.2 ? 14 : 8)) { const p = placeOf(m, SPEC, 'chest'); scatter(m.game, p.x + (R() - 0.5) * 3, p.y + R() * 1.5, p.z + (R() - 0.5) * 3, [L.hi, L.hue, L.deep], 1, 0.8, 0.13, 2.4, 0.8, 1); }
    },
  },
  strikers: [['handL', 'claw'], ['handR', 'claw']],
};

/** One of hers, by itself: its point at +z. */
const QUILL = prop(0.06, 2.4, [-4, 4, -3, 3, -15, 15], () => [blade('vane', [0, 0, -12], [0, 0, 13], 2.4, 0.6, [0, 1, 0], { at: 0.66, root: 0.3 }), path('shaft', [[0, 0, -14], [0, 0, 12]], 0.44, 0.3, { hard: true })], { vane: feathered(NIGHT, WHITE, 0.4, 0.06), shaft: plain(SILK, 0.1) });

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
/** Down off her and across the floor. */
const shed = (g, x, y, z, n, speed = 3) => scatter(g, x, y, z, [L.hi, L.hue, L.deep, L.hi], n, speed, 0.12, 1.5, 1.4, 1.6);
export default puppetBoss('whitefeather', SPEC, {
  look: L, rageText: 'The dance quickens!', height: 3.1, flare: [0.3, 0.3, 0.34], head: { up: 1.6, fwd: 1 },
  tones: { beakthrust: [620, 0.5, 'triangle'], fanstorm: [380, 0.8, 'sine'], onelegged: [520, 0.7, 'triangle'], featherfall: [760, 1, 'sine'], pairedwings: [300, 0.9, 'triangle'] },
  live(m, i) {
    const g = m.game;
    for (const { R } of monsterEvents(m, 'sheds', i.hit ? 9 : i.wind ? 4 : 0.8)) { const p = placeOf(m, SPEC, R() < 0.5 ? 'handL' : 'handR'); scatter(g, p.x, p.y, p.z, [L.hi, L.hue, L.deep], 1, 0.7, 0.12, 2, 0.9, 0.3); }
    if (i.wind === 'beakthrust' && i.at > -0.3) for (const { R } of monsterEvents(m, 'points', 20)) { const p = placeOf(m, SPEC, 'head', [0, 0.7, 12.6]); scatter(g, p.x, p.y, p.z, [0xffd88a, L.hi], 1, 0.5 + R(), 0.07, 0.4, 0, 0); }
  },
  strikes: {
    beakthrust(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.5, s.l, s.w, { secs: 0.12, k: 0.6, tear: false });
      for (const d of [-0.8, 0, 0.8]) { const [a, c] = [spot(x, z, yaw, 0, d), spot(x, z, yaw, s.l, d * 0.2)]; g.vfx.streak({ x: a[0], y: y + 1.9 + abs(d) * 0.4, z: a[1] }, { x: c[0], y: y + 1.6, z: c[1] }, { color: d ? L.hue : 0xffe0b0, width: d ? 0.24 : 0.5, life: 0.26 }); }
      for (let n = 1; n < 7; n++) later(g, 0.016 * n, () => { const [px, pz] = spot(x, z, yaw, n * 2.9); shed(g, px, y + 1.2, pz, 4, 2.4); });
      const [ex, ez] = spot(x, z, yaw, s.l - 1);
      later(g, 0.1, () => g.vfx.ring(ex, y + 1.6, ez, { color: RED.hue, r0: 0.3, r1: 2, life: 0.3, thick: 0.2 }));
      sfx(1900, 0.2, 'sine', 0.1, -1300);
      sfx(300, 0.3, 'triangle', 0.14, -160);
      shake(0.45);
    },
    fanstorm(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      edge(g, L, x, y + 2, z, yaw, 5, { sweep: 2.6, thick: 2, life: 0.3 });
      lines.forEach((a, n) => later(g, 0.03 * n, () => {
        lane(g, L, x, y, z, a, 1.5, s.l, s.w, { secs: 0.2, k: 0.55, tear: false, streak: false });
        for (let j = 1; j < 5; j++) { const [px, pz] = spot(x, z, a, j * 3.4); g.vfx.slashArc(px, y + 0.9, pz, a, { radius: s.w * 0.56, thick: 0.5, sweep: 2, color: j % 2 ? L.hi : L.hue, life: 0.24 + j * 0.03 }); shed(g, px, y + 1, pz, 2, 3); }
        sfx(900 + n * 90, 0.18, 'sawtooth', 0.04, -500);
      }));
      thud(g, 60, 620, 0.16);
      shake(0.45);
    },
    onelegged(m, { g, s, x, y, z, yaw, sfx, shake }) {
      [0, 1].forEach((n) => later(g, 0.13 * n, () => { edge(g, n ? RED : L, x, y + 1.4 + n * 1.5, z, yaw + n * 2, s.r * (0.98 - n * 0.16), { sweep: 6.1, thick: 1.7, life: 0.36 }); sfx(700 + n * 260, 0.3, 'triangle', 0.1, -300); }));
      hoop(g, L, x, y, z, 1, s.r, { secs: 0.2, n: 12, k: 0.45, heave: false });
      for (let n = 0; n < 10; n++) { const [px, pz] = spot(x, z, yaw + (n / 10) * TAU, s.r * 0.8); later(g, 0.025 * n, () => { g.vfx.scorch?.(px, pz, 1, 0x14161e, 0.3, 3); shed(g, px, y + 0.8, pz, 4, 4); }); }
      shake(0.45);
    },
    featherfall(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('featherfall', x, z, yaw).forEach((q, n) => later(g, 0.02 + 0.012 * n, () => { boom(g, n % 2 ? L : FLOOR, q.x, y, q.z, s.r, { k: 0.5, light: n % 4 ? 0 : 2 }); shed(g, q.x, y + 0.6, q.z, 7, 4); sfx(1100 + (n * 211) % 500, 0.12, 'triangle', 0.06, -600); }));
      shake(0.45);
    },
    pairedwings(m, { g, s, x, y, z, lines, shake }) {
      g.vfx.ring(x, y + 2.4, z, { color: L.hi, r0: 0.5, r1: 4, life: 0.34, thick: 0.4 });
      lines.forEach((a, n) => {
        lane(g, L, x, y, z, a, 1, s.l, s.w, { secs: 0.16, k: 0.7, streak: false });
        for (const d of [-1, 1]) { const [p0, p1] = [spot(x, z, a, 1, d * 0.5), spot(x, z, a, s.l, d * s.w * 0.42)]; g.vfx.streak({ x: p0[0], y: y + 1.6, z: p0[1] }, { x: p1[0], y: y + 0.4, z: p1[1] }, { color: n % 2 ? L.hue : RED.hue, width: 0.4, life: 0.3 }); }
        for (let j = 1; j < 4; j++) { const [px, pz] = spot(x, z, a, j * 3.8); later(g, 0.04 * j, () => shed(g, px, y + 0.8, pz, 5, 4)); }
      });
      chime(g, 520, 0.14, 4);
      thud(g, 60, 500, 0.22);
      shake(0.55);
    },
  },
});
