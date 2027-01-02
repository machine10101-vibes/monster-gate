import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop as band, lathe, less, loft, path, slab } from '../../giantForm.js';
import { beam, boom, edge, gather, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { beads, flip, hanging, hollow, placeOf, prop, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BRONZE, GOLD, INK_R, JADE_R, LACQUER, LAMP_L, SILK, SKIN, cloth, glowing, metal, over, plain, worn } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * Brother Kettle, who is in charge of hospitality. He goes belly first, with the robe off one shoulder because of the heat, and carries a kettle a family could
 * sleep in. Nobody has left the Jade Court thirsty. Nobody has left it since he was given the kettle.
 */
const KIT = GRAND_KITS.brotherkettle.kit;
const { abs, cos, max, min, PI, sin } = Math;
const [L, FLOOR, GILT] = [GIDRA_LOOKS.tea, GIDRA_LOOKS.tile, GIDRA_LOOKS.toll];
/** What comes out of it: brown, and a good deal hotter than it looks. */
const TEA = { ...L, hi: 0xe8c890, hue: 0xa8743c };
/** His robe: what saffron comes to after thirty years of tea. */
const SAFFRON = [0x2a0e04, 0x4c1c08, 0x76300c, 0xa04a12, 0xc46c22, 0xe2984a];
const IRON = [0x0c0c0e, 0x18181c, 0x28282e, 0x3c3c44, 0x56565e, 0x7c7c84];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const HOLD = [-14.4, 14.6, 3];
const joints = {
  hips: [null, [0, 17, 0]],
  belly: ['hips', [0, 21, 1]],
  chest: ['hips', [0, 26, -1]],
  head: ['chest', [0, 36.4, 2]],
  jaw: ['head', [0, 38, 3.6]],
  'arm*': ['chest', [10, 32, -0.6]],
  'fore*': ['arm*', [14, 22.8, 0.4]],
  'hand*': ['fore*', [14.4, 14.6, 3]],
  kettle: ['handR', HOLD],
  lid: ['kettle', [HOLD[0], HOLD[1] - 4.6, HOLD[2]]],
  'thigh*': ['hips', [5, 15.4, 0]],
  'shin*': ['thigh*', [6.6, 8.8, 1.4]],
  'foot*': ['shin*', [7, 2.4, 0]],
  skirtF: ['hips', [0, 16, 4]], skirtB: ['hips', [0, 16, -4]],
  sash: ['hips', [6.4, 14.6, 8.4]],
  sleeve: ['foreL', [14, 22.8, 0.4]],
};
const sides = (f) => [1, -1].flatMap(f);
const skirt = (tag, side) => hollow(tag, 'y', [[2, 0, 0, 11.6, 10.4, 10.4], [8, 0, 0, 10.8, 9.8, 9.6], [14, 0, 0, 9.8, 9.2, 8.6], [19, 0, 0, 9, 8.6, 8]], 0.9, (x, y, z) => max(-z * side, y - 17.4, 4.4 + 0.5 * sin(x * 1.1) - y));
const torso = loft('skin', 'y', [[23, 0, 0, 9.4, 6, 7.4], [27, 0, 0, 10.2, 6.6, 7.4], [31, 0, 0, 10, 5.6, 6.4], [34, 0, 0.2, 7, 4.4, 4.8], [36, 0, 0.6, 4, 3.6, 3.6]]);
// A kettle hung by its handle, its spout before it (+z).
const [kx, ky, kz] = HOLD;
const pot = ky - 11.4;
const pieces = {
  hips: [
    loft('robe', 'y', [[11.6, 0, 0, 5, 4.6, 4.6], [14, 0, 0, 9, 8, 7.6], [18, 0, 0, 9.8, 8.6, 8.2], [22, 0, 0, 9.6, 7.6, 7.8]]),
    band('sash', [0, 15.2, 0.2], 9.2, 1.3, 'y', { h: 1.5, sq: 0.95 }), ell('sash', [6.6, 15, 8], [2.2, 1.9, 1.6], { hard: true }),
    // His own cup, and a gourd of what does not go in the kettle.
    ell('gourd', [-10, 12.6, 3.4], [2.2, 2.4, 2.2], { hard: true }), ell('gourd', [-10, 15.6, 3.4], [1.5, 1.5, 1.5], { hard: true }), path('cord', [[-10, 17, 3.4], [-9, 18.4, 3]], 0.5, 0.5, { hard: true }),
  ],
  belly: { K: 1.6, shapes: [loft('skin', 'y', [[9.4, 0, 6, 3, 4, 3], [12, 0, 5.4, 9, 9.4, 7], [16, 0, 5, 12.4, 12.4, 10], [20.6, 0, 4.6, 13.6, 13, 11], [25.6, 0, 3.4, 12, 10, 9], [30, 0, 2, 8.4, 5.4, 7]]), ell('dark', [0, 18.6, 17.4], [0.9, 0.9, 1], { hard: true })] },
  chest: [
    torso, ...sides((s) => [ell('skin', [4 * s, 29.6, 3.6], [4.8, 3, 3.6]), ell('skin', [7.6 * s, 33, -0.6], [4, 3.2, 4])]),
    // A string of a hundred and eight, or there would be if it were a smaller man's.
    ...beads('bead', [[0, 35.6, -5], [5.6, 35.2, -2.6], [6.4, 33.4, 2.4], [4.6, 29.4, 7.6], [1.6, 26.6, 12.2], [0, 25.8, 13.2], [-1.6, 26.6, 12.2], [-4.6, 29.4, 7.6], [-6.4, 33.4, 2.4], [-5.6, 35.2, -2.6], [0, 35.6, -5]], 1.42, { gap: 1.95, big: [], alt: 'big' }),
    ell('big', [0, 25, 14], 2.1, { hard: true }), path('cord', [[0, 23.4, 15], [0, 20.6, 17]], 0.8, 0.5, { hard: true }),
  ],
  head: [
    ell('skull', [0, 42.4, 1.6], [5.8, 5.9, 5.9]), ell('skin', [0, 39.4, 3], [6, 4.4, 5.2]), ...sides((s) => [ell('cheek', [3.7 * s, 39.6, 6], [2.3, 2, 1.9])]),
    ell('nose', [0, 40.6, 8.4], [1.5, 1.4, 1.5]), ell('nose', [1.2, 40.1, 7.8], 0.95), ell('nose', [-1.2, 40.1, 7.8], 0.95),
    // Eyes shut with laughing, mostly.
    ...sides((s) => [path('dark', [[1.3 * s, 42, 7.1], [2.7 * s, 42.9, 6.9], [4.3 * s, 41.9, 5.9]], 0.5, 0.42, { hard: true }), path('brow', [[1.2 * s, 44.1, 7], [3 * s, 45.2, 6.4], [5 * s, 44.2, 4.6], [6 * s, 42.4, 3.8]], 0.8, 0.45, { hard: true })]),
    ...sides((s) => [loft('ear', 'y', [[35, 6.4 * s, 1.2, 0.8, 0.9, 0.9], [37, 6.5 * s, 1.2, 1, 1.2, 1.1], [40, 6.2 * s, 1, 1, 1.5, 1.4], [43, 6.2 * s, 0.8, 1.1, 1.9, 1.6], [45, 6, 0.8, 0.6, 1, 1]].map((r) => [r[0], r[1] * (r[1] === 6 ? s : 1), ...r.slice(2)])), band('ring', [6.5 * s, 35.2, 1.3], 1.1, 0.42, 'x')]),
    ell('mouth', [0, 38, 6.3], [2.9, 1.1, 2], { hard: true }), slab('tooth', [0, 38.7, 7.6], [2.1, 0.42, 0.7], 0.2),
    ...[-1.5, 1.5].flatMap((x) => [0, 1, 2].map((i) => ell('dot', [x, 47.3 - i * 0.9, 4.4 + i * 1.2 - 0.6], 0.55, { hard: true }))),
  ],
  jaw: [ell('skin', [0, 36.4, 5.4], [4.2, 2.2, 3.3]), ell('skin', [0, 35.2, 4.6], [5, 2, 3.4]), ell('mouth', [0, 37.6, 6.4], [2.5, 0.6, 1.9], { hard: true }), path('beard', [[0, 35.6, 8], [0, 32.8, 8.6], [0.5, 30.4, 8.2]], 0.95, 0.3, { hard: true })],
  'arm*': [path('skin', [[10, 32, -0.6], [12.2, 27, 0], [14, 22.8, 0.4]], 4.1, 3.2), ell('skin', [13, 26.6, 0.6], [3.2, 3.6, 3.2])],
  // Hung so that it falls open when he puts his hand out.
  sleeve: { K: 1.5, paint: { robe: cloth(SAFFRON, -0.02) }, shapes: [hollow('robe', 'y', [[11, 14.4, 1.6, 6.4, 5, 13], [15, 14.4, 1.4, 5.6, 4.6, 11], [19, 14.2, 1, 4.8, 4.4, 7.4], [23, 14, 0.4, 4.3, 4.2, 4.8], [27, 13.2, 0, 4.2, 4.2, 4.2]], 0.9, (x, y, z) => max(14.6 + 0.4 * sin(z * 1.1) - y, y - 25.4))] },
  'fore*': [path('skin', [[14, 22.8, 0.4], [14.3, 18, 1.6], [14.4, 15, 2.8]], 3.1, 2.3), ell('skin', [14.1, 20, 1], [3, 3.2, 3]), ...beads('bead', Array.from({ length: 9 }, (_, i) => [14.4 + cos((i / 8) * TAU) * 2.6, 16.6, 2.2 + sin((i / 8) * TAU) * 2.6]), 0.8)],
  'hand*': [slab('skin', [14.5, 13.8, 3.2], [1.6, 2.2, 2.2], 1), ...[-1.5, -0.5, 0.5, 1.5].map((a) => path('skin', [[15, 12.8, 3.2 + a * 1.1], [14.6, 11.2, 3.3 + a * 1.1], [13.4, 11, 3.3 + a * 1.1]], 0.72, 0.6)), path('skin', [[13.6, 14.2, 5], [12.8, 12.6, 5.4]], 0.8, 0.62)],
  'thigh*': [path('robe', [[4.8, 15.4, 0], [6.6, 8.8, 1.4]], 4, 3.1)],
  'shin*': [path('skin', [[6.6, 8.8, 1.4], [7, 3, 0]], 2.9, 2.1), band('cord', [6.9, 5.2, 0.4], 2.3, 0.45, 'y'), band('cord', [6.8, 7, 0.8], 2.6, 0.45, 'y')],
  'foot*': [loft('skin', 'z', [[-2.4, 7, 1.7, 1.6, 1.3, 1.1], [0, 7, 1.9, 2.3, 1.9, 1.3], [3.4, 7.2, 1.6, 2.5, 1.3, 1.1], [5.4, 7.3, 1.2, 1.9, 0.8, 0.7], [6, 7.3, 1.1, 0.6, 0.4, 0.4]]), slab('straw', [7.1, 0.4, 1.6], [2.9, 0.5, 4.6], 0.4), path('cord', [[5, 1.2, 1], [7.1, 3.3, 2.6], [9.4, 1.2, 1]], 0.5, 0.5, { hard: true })],
  skirtF: { bounds: [-14, 14, 1, 20, -2, 14], shapes: [skirt('robe', 1)] }, skirtB: { bounds: [-14, 14, 1, 20, -14, 2], shapes: [skirt('robe', -1)] },
  sash: [hanging('sash', 15, 10.6, (k) => 1.1 + 0.5 * k, (k, x) => 9.2 + 1.6 * k + 0.3 * sin(x * 2 + k * 4), { x0: 5.6, hem: (x) => 0.06 + 0.05 * x }), hanging('sash', 15, 8.4, (k) => 1.1 + 0.4 * k, (k, x) => 9.9 + 1.4 * k + 0.3 * sin(x * 2 + 1), { x0: 7.8, hem: (x) => 0.06 - 0.05 * x })],
  kettle: { bounds: [kx - 11, kx + 11, ky - 21, ky + 3, kz - 12, kz + 17], K: 1.6, shapes: [
    lathe('iron', [kx, pot + 6.2, kz], [[0, 4.4], [1.2, 6.8], [3.4, 8.3], [6, 8.6], [8.6, 7.6], [10.6, 5.4], [11.4, 4.2]]),
    band('bronze', [kx, pot + 0.8, kz], 8.5, 0.7, 'y', { h: 1.3 }), band('bronze', [kx, pot + 4.9, kz], 6.4, 0.6, 'y'), band('bronze', [kx, pot + 6.3, kz], 4.6, 0.8, 'y'),
    ...Array.from({ length: 12 }, (_, i) => ell('bronze', [kx + cos((i / 12) * TAU + 0.26) * 8.1, pot + 2.9, kz + sin((i / 12) * TAU + 0.26) * 8.1], 0.72, { hard: true })),
    // The coals go everywhere with it.
    less(lathe('bronze', [kx, pot - 4.8, kz], [[0, 5.2], [1, 6], [3.6, 5.6], [4.4, 5]]), ell('bronze', [kx, pot - 7, kz], [4, 2, 4])), ...Array.from({ length: 8 }, (_, i) => ell('coal', [kx + cos((i / 8) * TAU + 0.4) * 5.5, pot - 6.8, kz + sin((i / 8) * TAU + 0.4) * 5.5], [1.1, 0.9, 1.1], { hard: true })),
    path('bronze', [[kx, pot - 0.6, kz + 7], [kx, pot + 0.6, kz + 10.6], [kx, pot + 4.4, kz + 12.4], [kx, pot + 6.4, kz + 14.6]], 2.1, 1.2, { hard: true }), ell('coal', [kx, pot + 6.9, kz + 15.3], [0.7, 0.7, 0.7], { hard: true }), band('bronze', [kx, pot + 2.4, kz + 11.6], 1.9, 0.5, 'y'),
    ...sides((s) => [path('bronze', [[kx, pot + 4, kz + 7.4 * s], [kx, pot + 8, kz + 8.2 * s], [kx, pot + 10.6, kz + 6 * s], [kx, pot + 11.4, kz + 2.6 * s], [kx, pot + 11.4, kz]], 0.85, 0.85, { hard: true })]), path('grip', [[kx, pot + 11.4, kz - 3.4], [kx, pot + 11.4, kz + 3.4]], 1.15, 1.15, { hard: true }),
  ] },
  lid: { at: [kx, pot + 6.8, kz], bounds: [kx - 7, kx + 7, pot + 4, pot + 12, kz - 7, kz + 7], shapes: [lathe('iron', [kx, pot + 8.8, kz], [[0, 1], [1.2, 3.4], [2, 4.4], [2.4, 4.4]]), ell('bronze', [kx, pot + 9.3, kz], [1, 0.9, 1], { hard: true })] },
};
joints.lid[1] = [kx, pot + 6.8, kz];
/** Above zero where the robe leaves him bare: all his front, and the right shoulder. */
const bare = (q) => max(min(q.z - 0.6 - max(0, 24 - q.y) * 0.2, 3.4 + (31 - q.y) * 0.34 - q.x), min(-1.4 - q.x + (q.y - 30) * 0.3, q.y - 27.4 - max(0, q.x + 8) * 0.6));
const flesh = plain(SKIN, 0.02, { mottle: 0.08, base: 0.56, top: 0.2 });
const robe = cloth(SAFFRON, 0);
const dressed = (q) => { const k = bare(q); return k > 0 ? flesh(q) : k > -1.2 ? cloth(LACQUER, -0.06)(q) : robe(q); };
const paint = {
  skin: flesh, robe, sash: cloth(LACQUER, 0.02), cord: plain(SILK, -0.16), gourd: plain(SAFFRON, 0.16), dark: () => 0x160806,
  skull: over((q) => q.y > 43.6 && q.z < 6.4 - (q.y - 43) * 0.3, plain([0x3a2a28, 0x5a4440, 0x7c6058, 0x9a7a6c, 0xb89484], 0.02, { mottle: 0.05 }), flesh), cheek: plain([0x6a2418, 0x95402c, 0xbc6048, 0xd88468, 0xeaa488], 0.02), nose: plain([0x5a2014, 0x8a3a26, 0xb25a40, 0xce7c5e, 0xe29a7c], 0.06), ear: flesh,
  brow: plain(INK_R, 0.06), beard: plain(INK_R, 0.02), mouth: plain(LACQUER, -0.2), tooth: () => 0xd8ceb4, dot: () => 0x9a2a1c, ring: metal(GOLD, 0.1),
  bead: metal([0x1a0a06, 0x32140a, 0x502212, 0x74381e, 0x9a5630], 0.06), big: metal(JADE_R, 0.14), straw: plain(SAFFRON, 0.1, { mottle: 0.3, size: 0.9 }),
  iron: worn(IRON, 0.02, 0.2, 1.3), bronze: metal(BRONZE, 0.08), grip: plain(LACQUER, -0.06), coal: glowing(LAMP_L, 0),
};
pieces.belly.paint = { skin: dressed };
pieces.chest = { shapes: pieces.chest, paint: { skin: dressed } };
// The one arm of it that is in its sleeve.
const arm = pieces['arm*'];
delete pieces['arm*'];
Object.assign(pieces, { armL: { shapes: [...arm, path('skin', [[10, 32.4, -0.8], [14, 22.8, 0.2]], 4.8, 4.4)], K: 1.5, paint: { skin: robe } }, armR: { shapes: arm.map(flip), at: [-10, 32, -0.6] } });
pieces.armL.at = joints['arm*'][1];

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const LEVEL = { 'kettle@': [0, 0, 1] };
/** Both hands to it. */
const BOTH = { let: -1 };
const WIDE = { foot0: [0.14, 0, 0.1, 0], foot1: [-0.14, 0, -0.1, 0] };
const moves = {
  // He breathes in, and then he is somewhere else, and so is whoever was there.
  bellybump: {
    wind: 0.9,
    rows: [
      [-0.9, null], [-0.4, { ...LEVEL, up: -0.18, fwd: -0.18, chest: [-0.24, 0, 0], 'belly~': -0.1, head: [0.2, 0, 0], 'handR>': [-22, 30, -4], 'handL>': [22, 24, -7], ...WIDE }, 'io'], [-0.2, { ...LEVEL, up: -0.22, fwd: -0.24, chest: [-0.34, 0, 0], 'belly~': -0.16, head: [0.3, 0, 0], jaw: [0.2, 0, 0], 'handR>': [-23, 32, -6], 'handL>': [22, 24, -9], ...WIDE }, 'out'],
      [-0.06, { ...LEVEL, up: 0.5, gone: 0.6, free: 1, pitch: -0.2, chest: [-0.34, 0, 0], 'belly~': 0.1, 'belly+': [0, 0, 2], 'handR>': [-22, 30, -8], 'handL>': [22, 32, -8], jaw: [0.5, 0, 0], 'feet*': [0.1, 0.5, -0.2, 0.3] }, 'io'],
      [0.02, { ...LEVEL, up: 0.06, gone: 1, free: 1, pitch: -0.14, fwd: 0.3, chest: [-0.4, 0, 0], 'belly~': 0.22, 'belly+': [0, 0, 4], 'handR>': [-22, 26, -9], 'handL>': [22, 28, -9], jaw: [0.6, 0, 0], head: [-0.1, 0, 0], ...WIDE }, 'in'],
      [0.14, { ...LEVEL, up: -0.14, gone: 1, free: 1, chest: [-0.24, 0, 0], 'belly~': 0.04, 'belly+': [0, -1.4, 0], 'handR>': [-22, 24, 0], 'handL>': [21, 24, 0], jaw: [0.5, 0, 0], ...WIDE }, 'io'], [0.26, { ...LEVEL, up: -0.06, gone: 1, chest: [-0.2, 0, 0], 'belly~': 0.12, 'belly+': [0, 1, 1], jaw: [0.5, 0, 0], 'handR>': [-21, 24, 4], 'handL>': [18, 24, 6], ...WIDE }, 'io'],
      [0.4, { ...LEVEL, gone: 1, chest: [-0.1, 0, 0], 'belly~': 0.02, 'belly+': [0, -0.8, 0], jaw: [0.3, 0, 0] }, 'io'], [0.9, null, 'io'],
    ],
  },
  // Up in both hands, and over the lot of them from one side to the other, as one waters beans.
  scaldingpour: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.66, { ...BOTH, up: -0.16, chest: [0.1, -0.5, 0], head: [0, 0.4, 0], 'handR>': [-15, 24, 12], 'kettle@': [0.1, 0.1, 1], ...WIDE }, 'io'], [-0.2, { ...BOTH, up: 0.06, fwd: -0.1, chest: [-0.2, -0.44, 0], head: [0.1, 0.4, 0], 'handR>': [-9, 42, 12], 'kettle@': [-0.2, 0.3, 1], glow: 0.4, ...WIDE }, 'io'],
      [0, { ...BOTH, up: -0.06, fwd: 0.16, chest: [0.16, -0.36, 0], head: [0, 0.3, 0], 'handR>': [-7, 39, 15], 'kettle@': [-0.5, -1, 1], glow: 0.6, jaw: [0.3, 0, 0], ...WIDE }, 'in'],
      [0.44, { ...BOTH, up: -0.06, fwd: 0.16, chest: [0.16, 0.5, 0], head: [0, -0.1, 0], 'handR>': [-4, 39, 15], 'kettle@': [0.5, -1, 1], glow: 0.6, jaw: [0.3, 0, 0], ...WIDE }, 'lin'],
      [0.62, { ...BOTH, chest: [0, 0.4, 0], 'handR>': [-8, 32, 14], 'kettle@': [0.2, 0.3, 1], ...WIDE }, 'out'], [1.15, null, 'io'],
    ],
  },
  // Down with it on the floor between his feet, and his weight on the lid for as long as that will do any good.
  steamskirt: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.86, { ...BOTH, up: 0.06, chest: [-0.16, 0, 0], 'handR>': [-8, 36, 15], ...LEVEL, ...WIDE }, 'io'], [-0.66, { up: -0.2, chest: [0.24, 0, 0], head: [0.1, 0, 0], 'handR>': [-5, 30, 18], ...LEVEL, 'handL>': [4, 30, 19], ...WIDE, shake: 0.01 }, 'in'],
      [-0.2, { up: -0.24, chest: [0.3, 0, 0], head: [-0.1, 0, 0], 'handR>': [-5, 32, 18], ...LEVEL, 'handL>': [4, 32, 19], 'belly~': 0.05, ...WIDE, shake: 0.03, glow: 0.8, 'lid+': [0, 0.5, 0] }, 'io'], [-0.05, { up: -0.26, chest: [0.32, 0, 0], head: [-0.1, 0, 0], 'handR>': [-5, 32.4, 18], ...LEVEL, 'handL>': [4, 32.4, 19], 'belly~': 0.05, ...WIDE, shake: 0.05, glow: 1.2, 'lid+': [0, 0.9, 0] }],
      [0.05, { up: -0.1, chest: [0, -0.1, 0], head: [-0.3, 0, 0], jaw: [0.7, 0, 0], 'handR>': [-9, 22.4, 17], ...LEVEL, 'handL>': [17, 44, 2], ...WIDE, glow: 1.2, 'lid+': [0, 13, 0] }, 'snap'],
      [0.36, { up: -0.1, chest: [0, -0.1, 0], head: [-0.3, 0, 0], jaw: [0.7, 0, 0], 'handR>': [-9, 22.6, 17], ...LEVEL, 'handL>': [18, 42, 3], ...WIDE, glow: 0.6, 'lid+': [0, 9, 0] }], [0.6, { 'handR>': [-9, 26, 16], ...LEVEL, 'handL>': [3, 33, 17], 'lid+': [0, 0, 0] }, 'in'], [1.1, null, 'io'],
    ],
  },
  // Nine cups out of his sleeve and into the air, and every one of them comes down full.
  ninecups: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.86, { up: -0.14, chest: [0.16, 0.3, 0], 'handL>': [3, 23, 15], head: [0.2, 0.1, 0], ...LEVEL }, 'io'], [-0.56, { up: -0.2, chest: [0.2, 0.34, 0], 'handL>': [7, 18, 12], head: [0.2, 0.3, 0], ...LEVEL, ...WIDE }, 'io'],
      [-0.36, { up: 0.1, chest: [-0.24, -0.1, 0], 'handL>': [13, 50, 5], 'handR>': [-21, 27, 4], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], ...LEVEL }, 'out'], [-0.1, { up: 0.04, chest: [-0.2, 0, 0], 'handL>': [19, 46, 2], 'handR>': [-22, 28, 3], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], ...LEVEL }],
      [0.04, { up: -0.14, chest: [0.1, 0, 0], 'handL>': [20, 24, 11], 'handR>': [-20, 26, 8], head: [-0.1, 0, 0], jaw: [0.6, 0, 0], ...LEVEL, ...WIDE }, 'in'], [0.44, { chest: [-0.1, 0, 0], 'handL>': [18, 25, 12], 'handR>': [-20, 26, 8], jaw: [0.6, 0, 0], 'belly~': 0.04, ...LEVEL, ...WIDE, shake: 0.012 }], [1, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      KIT.spots('ninecups', w.x, w.z, w.yaw).forEach((q, n) => {
        const t = (s + 0.4 - n * 0.012) / 0.43;
        if (t < 0 || s > 0.44 + n * 0.02) return;
        const from = [w.x + sin(w.yaw) * 0.6 + cos(w.yaw) * 1.3, 5, w.z + cos(w.yaw) * 0.6 - sin(w.yaw) * 1.3];
        const k = min(1, t);
        const land = k >= 1 ? 0.14 * max(0, 1 - (s - 0.03) * 6) * abs(sin(s * 26)) : 0;
        put(`cup${n}`, CUP, from[0] + (q.x - from[0]) * k, m.y + from[1] * (1 - k) + sin(PI * k) * 5.5 + land, from[2] + (q.z - from[2]) * k, { ry: n * 1.3, rx: k < 1 ? k * TAU * 2 : 0, s: k < 0.1 ? k * 10 : s > 0.34 ? max(0.01, 1 - (s - 0.34) * 10) : 1 });
      });
    },
  },
  // Right round on his heels with it out at the end of both arms. It is a heavy kettle, and it does most of the work.
  kettleswing: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { ...BOTH, up: -0.2, turn: -0.5, chest: [0.06, -0.5, 0], head: [0, 0.6, 0], 'handR>': [-18, 23, 2], 'kettle@': [0, 0, 1, -0.3], ...WIDE }, 'io'], [-0.24, { ...BOTH, up: -0.3, turn: -0.8, chest: [0.1, -0.6, 0], head: [0, 0.8, 0], 'handR>': [-19, 23, -2], 'kettle@': [0, 0, 1, -0.5], ...WIDE, glow: 0.3 }, 'out'],
      [0.03, { up: -0.06, spin: PI * 1.1, turn: 0, roll: 0.12, free: 1, chest: [-0.06, 0.2, 0], head: [0, 0.3, 0], 'handR>': [-22, 27, 9], 'handL>': [-3, 27, 15], 'kettle@': [0.3, 0, 1, -1.3], ...WIDE, glow: 0.6, jaw: [0.4, 0, 0] }, 'in'],
      [0.32, { up: -0.04, spin: TAU, roll: 0.06, free: 1, chest: [-0.04, 0.4, 0], head: [0, 0.2, 0], 'handR>': [-22, 27, 9], 'handL>': [-3, 27, 15], 'kettle@': [0.3, 0, 1, -1.2], ...WIDE, jaw: [0.4, 0, 0] }, 'lin'],
      [0.52, { spin: TAU, turn: 0.4, up: -0.14, chest: [0.1, 0.3, 0], 'handR>': [-16, 24, 12], 'kettle@': [0.3, 0, 1, -0.3], ...WIDE }, 'out'], [0.72, { spin: TAU, roll: -0.1, foot1: [-0.1, 0.16, 0, 0], head: [0, 0, 0.3], 'handR>': [-17, 26, 9], 'kettle@': [0, 0, 1, 0.2] }, 'io'], [0.9, { spin: TAU, roll: 0.08, foot0: [0.1, 0.16, 0, 0], head: [0, 0, -0.3] }, 'io'], [1.15, null, 'io'],
    ],
  },
};
/** On the floor, with his legs out before him. */
const SAT = { let: 1, fwd: -0.3, free: 1, ...LEVEL, skirtF: [-1, 0, 0], skirtB: [0.5, 0, 0], 'feet*': [0.16, 0.1, 0.34, -1.1] };
const habits = [
  // To be sure of it.
  ['tastes the tea', [[0.3, null], [1, { ...BOTH, chest: [-0.1, 0, 0], 'handR>': [-10, 42, 6], 'kettle@': [0.9, 0.2, 0.3], head: [0, -0.4, 0] }, 'io'], [1.5, { ...BOTH, up: 0.04, chest: [-0.3, 0, 0], 'handR>': [-13, 47, 4], 'kettle@': [1, -0.75, 0.3], head: [-0.5, -0.5, 0], jaw: [0.5, 0, 0] }, 'io'], [2.6, { ...BOTH, up: 0.04, chest: [-0.34, 0, 0], 'handR>': [-13, 48, 4], 'kettle@': [1, -0.9, 0.3], head: [-0.55, -0.5, 0], jaw: [0.6, 0, 0], 'belly~': 0.06 }], [3.1, { 'handL>': [3, 38, 13], head: [0.1, 0, 0], jaw: [0, 0, 0] }, 'io'], [3.5, { 'handL>': [9, 36, 12], head: [0.1, -0.1, 0] }, 'io'], [4.1, null, 'io']]],
  ['laughs', [[0.3, null], ...[0.6, 0.78, 0.96, 1.14, 1.32, 1.5, 1.68, 1.86].map((t, i) => [t, { chest: [-0.24 + (i % 2) * 0.1, 0, 0], head: [-0.3, 0, 0.06 * (i % 2 ? 1 : -1)], jaw: [0.7 - (i % 2) * 0.2, 0, 0], 'belly~': i % 2 ? 0.07 : -0.02, 'belly+': [0, i % 2 ? 1 : -0.6, 0], 'handL>': [9, 23, 17] }, 'io']), [2.4, { head: [0.2, 0, 0], jaw: [0.2, 0, 0] }, 'io'], [2.9, null, 'io']]],
  // He thinks that if he cannot see you, you have not had any tea yet.
  ['hides behind it', [[0.3, null], [0.9, { ...BOTH, up: -0.2, chest: [0.3, 0, 0], 'handR>': [-3, 45, 19], head: [0.3, 0, 0], ...LEVEL, ...WIDE }, 'io'], [1.9, { ...BOTH, up: -0.2, chest: [0.3, 0, 0], 'handR>': [-3, 45, 19], head: [0.3, 0, 0], ...LEVEL, ...WIDE }], [2.3, { ...BOTH, up: -0.18, side: 0.12, roll: -0.08, chest: [0.2, 0, -0.2], 'handR>': [-5, 44, 19], head: [0, 0, -0.34], jaw: [0.3, 0, 0], ...LEVEL, ...WIDE }, 'io'], [2.9, { ...BOTH, up: -0.18, side: 0.12, roll: -0.08, chest: [0.2, 0, -0.2], 'handR>': [-5, 44, 19], head: [0, 0, -0.34], jaw: [0.5, 0, 0], ...LEVEL, ...WIDE }], [3.5, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.8, joints, pieces, paint, bounds: [-24, 24, -1, 52, -14, 20],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.4, toe: 5.4, heel: 3 }],
  feet: { lift: 0.22 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 1.6, pole: [1, -0.7, -0.5] }],
  // His other hand goes to the far side of it when it takes two.
  grips: [{ arm: 'armL', fore: 'foreL', hand: 'handL', on: 'kettle', at: [5, -5.6, 2.6], pole: [1, -0.8, -0.2], turn: false }],
  chains: [{ joints: ['belly'], axis: 'z', sway: 0.06, rate: 2, stiff: 120, damp: 5, lag: 0 }, { joints: ['skirtF'], sway: 0.04, trail: 0.1, weight: 0.4 }, { joints: ['skirtB'], sway: 0.04, trail: -0.1, weight: 0.4 }, { joints: ['sash'], axis: 'z', sway: 0.12, trail: 0.2, weight: 0.8, stiff: 40 }, { joints: ['sleeve'], sway: 0.03, lift: 0.04, stiff: 50 }],
  gait: { sway: 1.4, bob: 1.3, roll: 1.8, lean: -0.5 },
  neck: [['chest', 0.25], ['head', 0.8]],
  stand: { let: 1, chest: [-0.06, 0, 0], 'handR>': [-20, 26, 5], ...LEVEL, 'handL>': [9, 23, 17] },
  hunt: { chest: [0.06, -0.06, 0], up: -0.06, 'handR>': [-20, 26, 9], ...LEVEL, 'handL>': [17, 27, 11], jaw: [0.14, 0, 0], foot0: [0.06, 0, 0.1, 0], foot1: [-0.06, 0, -0.08, 0] },
  moves, habits,
  dies: {
    gone: 3, falls: 1.1,
    rows: [
      [0, { let: 1, ...LEVEL }], [0.3, { let: 1, up: -0.1, fwd: -0.1, chest: [0.3, 0.2, 0], head: [0.3, 0, 0], 'handL>': [5, 26, 15], 'handR>': [-18, 24, 7], ...LEVEL }, 'out'], [0.7, { let: 1, up: 0, fwd: -0.2, roll: 0.1, chest: [-0.2, -0.2, 0], head: [-0.2, 0, 0.3], jaw: [0.5, 0, 0], 'handL>': [20, 34, 4], 'handR>': [-22, 24, 4], ...LEVEL, foot1: [-0.1, 0, -0.3, 0] }, 'io'],
      // He sits down where he is, all at once; and it is only the chin going down that says he will not be getting up.
      [1.1, { ...SAT, up: -0.44, chest: [0.1, 0, 0], head: [-0.1, 0, 0.1], jaw: [0.5, 0, 0], 'handL>': [19, 20, 6], 'handR>': [-22, 27, 8], 'belly~': 0.14, 'lid+': [0, 1, 0], shake: 0.02 }, 'in'], [1.26, { ...SAT, up: -0.38, chest: [-0.06, 0, 0], head: [-0.2, 0, 0.1], jaw: [0.6, 0, 0], 'handL>': [19, 24, 6], 'handR>': [-22, 27, 8], 'belly~': -0.02, 'lid+': [0, 5, 0] }, 'out'],
      [1.42, { ...SAT, up: -0.44, chest: [0.1, 0, 0], head: [0, 0, 0.1], jaw: [0.3, 0, 0], 'handL>': [19, 20, 6], 'handR>': [-22, 27, 8], 'belly~': 0.06 }, 'in'], [2.1, { ...SAT, up: -0.45, chest: [0.5, 0, 0.1], head: [0.6, 0, 0.2], jaw: [0.1, 0, 0], 'handL>': [17, 22, 10], 'handR>': [-22, 30, 8], glow: 0.1 }, 'io'], [3.2, { ...SAT, up: -0.46, chest: [0.6, 0, 0.14], head: [0.7, 0, 0.24], jaw: [0.1, 0, 0], 'handL>': [17, 22, 10], 'handR>': [-22, 31, 8], glow: -0.1 }, 'io'],
    ],
  },
  strikers: [['kettle', 'claw']],
};

/** One of his cups: rough, and bigger than it looks from a distance. */
const CUP = prop(0.075, 2, [-7, 7, -1, 8, -7, 7], () => [less(lathe('glaze', [0, 6.4, 0], [[0, 4.8], [3, 4.4], [5, 3], [5.6, 2.6], [6.4, 2.6]]), ell('glaze', [0, 7, 0], [3.9, 4, 3.9])), ell('tea', [0, 4.4, 0], [3.8, 0.6, 3.8], { hard: true }), band('rim', [0, 6.2, 0], 4.5, 0.5, 'y')], { glaze: plain(JADE_R, 0.14), rim: metal(GOLD, 0.06), tea: plain(SAFFRON, 0.2) });
/** Where the steam gets out of it. */
const SPOUT = [0, -4.6, 15.3];

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('brotherkettle', SPEC, {
  look: L, rageText: 'It is coming to the boil!', height: 2.7, flare: [0.5, 0.3, 0.14], head: { up: 2, fwd: 0.4 },
  tones: { bellybump: [120, 0.5, 'triangle'], scaldingpour: [300, 0.9, 'sine'], steamskirt: [520, 1.1, 'sawtooth'], ninecups: [660, 0.4, 'triangle'], kettleswing: [90, 0.9, 'sawtooth'] },
  live(m, i) {
    const g = m.game;
    const hot = i.wind === 'steamskirt' ? 26 : i.wind === 'scaldingpour' ? 12 : 3.5;
    for (const { R } of monsterEvents(m, 'simmers', hot)) { const p = placeOf(m, SPEC, 'kettle', i.wind === 'steamskirt' ? [(R() - 0.5) * 8, -3, (R() - 0.5) * 8] : SPOUT); g.vfx.puff?.(p.x, p.y, p.z, (R() - 0.5) * 0.6, 0.8 + R() * (hot > 20 ? 3 : 0.6), (R() - 0.5) * 0.6, [L.hi, L.hue][(R() * 2) | 0], 0.24 + R() * 0.2, 1, { alpha: 0.4, lift: 1 }); }
    if (i.hit === 'scaldingpour' && i.at < 0.5) for (const { R } of monsterEvents(m, 'pours', 60)) { const p = placeOf(m, SPEC, 'kettle', SPOUT); const a = m.yaw + 0.9 * (i.at / 0.44 - 0.5) * 2 * 0.9; const v = 6 + R() * 9; g.fx.emit?.(p.x, p.y, p.z, sin(a) * v, -1 + R() * 2, cos(a) * v, [L.hi, TEA.hue, TEA.hi][(R() * 3) | 0], 0.1 + R() * 0.08, 0.7, 12); }
    if (i.wind === 'steamskirt' && i.at > -0.6) gather(m, GIDRA_LOOKS.burn, placeOf(m, SPEC, 'kettle', [0, -17, 0]), { rate: 24, r: 1.6 });
  },
  strikes: {
    bellybump(m, { g, marks: [q], sfx, shake }) {
      boom(g, FLOOR, q.x, q.y, q.z, q.r, { k: 0.9 });
      g.vfx.ring(q.x, q.y + 1.4, q.z, { color: L.hi, r0: 0.6, r1: q.r * 1.1, life: 0.4, thick: 0.3 });
      g.vfx.ring(q.x, q.y + 2.2, q.z, { color: L.hue, r0: 0.4, r1: q.r * 0.8, life: 0.5, thick: 0.2, delay: 0.05 });
      thud(g, 50, 130, 0.3);
      sfx(180, 0.5, 'sine', 0.14, -110);
      shake(0.7);
    },
    scaldingpour(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.08 * n, () => {
        const p = placeOf(m, SPEC, 'kettle', SPOUT);
        const [ex, ez] = spot(x, z, a, s.l * 0.5);
        beam(g, TEA, p, { x: ex, y: y + 0.3, z: ez }, 0.5, 0.2);
        lane(g, L, x, y, z, a, 1.5, s.l, s.w, { secs: 0.16, k: 0.7, tear: false, streak: false });
        for (let j = 0; j < 4; j++) { const [px, pz] = spot(x, z, a, 3 + j * 3.4); g.vfx.scorch?.(px, pz, s.w * 0.5, 0x2a1a0a, 0.3, 3); scatter(g, px, y + 0.3, pz, [L.hi, TEA.hue], 6, 3.4, 0.1, 0.6, 10, 3); }
        sfx(900 - n * 60, 0.3, 'sawtooth', 0.045, -500);
      }));
      shake(0.35);
    },
    steamskirt(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.24, n: 14, k: 0.9 });
      for (let n = 0; n < 12; n++) { const a = (n / 12) * TAU; later(g, 0.03 * (n % 3), () => { const [px, pz] = spot(x, z, a, s.r0 + 1); g.vfx.plume(px, y + 0.3, pz, { color: [L.hi, L.hue], count: 4, spread: 0.8, out: 0.6, up: 1, size: 1.3, life: 1.1, grow: 2.4, alpha: 0.5, dir: { x: sin(a) * 9, z: cos(a) * 9 } }); }); }
      const p = placeOf(m, SPEC, 'kettle', [0, -3, 0]);
      g.vfx.plume(p.x, p.y, p.z, { color: [L.hi, L.hue], count: 12, spread: 0.5, out: 1, up: 9, size: 1, life: 1.2, grow: 2.6, alpha: 0.6, lift: 1.5 });
      sfx(1500, 0.9, 'sawtooth', 0.07, 700);
      sfx(240, 0.6, 'square', 0.08, -140);
      shake(0.6);
    },
    ninecups(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('ninecups', x, z, yaw).forEach((q, n) => later(g, 0.03 + 0.012 * n, () => { boom(g, L, q.x, y, q.z, s.r, { k: 0.6, light: n % 3 ? 0 : 2 }); scatter(g, q.x, y + 0.5, q.z, [TEA.hue, L.hi, TEA.hi], 9, 4, 0.12, 0.8, 11, 4); sfx(700 + (n * 173) % 400, 0.14, 'triangle', 0.07, -200); }));
      shake(0.35);
    },
    kettleswing(m, { g, s, x, y, z, yaw, sfx, shake }) {
      edge(g, GILT, x, y + 1.5, z, yaw, s.r * 0.96, { sweep: 6, thick: 2.2, life: 0.36 });
      for (let n = 0; n < 9; n++) later(g, 0.032 * n, () => { const [px, pz] = spot(x, z, yaw - 1.6 + n * 0.7, s.r * 0.72); boom(g, n % 2 ? L : FLOOR, px, y, pz, 2.1, { k: 0.5, crack: n % 2 === 0, light: 0 }); });
      hoop(g, GILT, x, y, z, 1.6, s.r, { secs: 0.2, n: 6, k: 0.3, heave: false });
      sfx(140, 0.5, 'triangle', 0.2, -50);
      thud(g, 70, 420, 0.22);
      shake(0.65);
    },
  },
});
