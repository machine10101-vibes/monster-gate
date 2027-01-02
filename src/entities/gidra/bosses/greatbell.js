import { ell, hoop as band, links, loft, path, slab } from '../../giantForm.js';
import { boom, chime, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { blade } from '../carve.js';
import { beads, curl, curled, hanging, hollow, placeOf, prop, spot, weathered, written } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BRONZE, GOLD, INK_R, LACQUER, LAMP_L, PATINA, SILK, cloth, glowing, lit, metal, plain, toneAt, worn } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * Abbot Greatbell. The court cast a bell so large that there was no beam to hang it from, and after a year of being looked at it got up and went to see to the
 * prayers itself. It is very devout. It can be heard in the next valley, and it has never once been asked to stop by anybody who was asked twice.
 */
const { abs, atan2, cos, floor, max, min, PI, sin } = Math;
const [L, FLOOR, PAPER] = [GIDRA_LOOKS.toll, GIDRA_LOOKS.tile, GIDRA_LOOKS.petal];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
/** How wide the bell is, from its mouth up. */
const WALL = [[7, 13.6], [9, 13.6], [11, 12.1], [14, 10.9], [20, 10.2], [26, 9.8], [31, 9.2], [34.6, 7.8], [37.4, 5.2], [39, 2.4], [39.6, 0.6]];
const R = (y) => { const i = max(1, WALL.findIndex((w) => w[0] >= y)); const [a, b] = [WALL[i - 1], WALL[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); };
/** A place on the outside of it, `a` round from its front and `out` off the metal. */
const on = (a, y, out = 0) => [sin(a) * (R(y) + out), y, cos(a) * (R(y) + out)];
const line = (tag, pts, r0, r1 = r0) => path(tag, pts.map(([a, y, out = 0.2]) => on(a, y, out)), r0, r1, { hard: true });
const sides = (f) => [1, -1].flatMap(f);
const rim = (y, r) => band('trim', [0, y, 0], R(y), r, 'y', { h: r * 1.5 });
const joints = {
  bell: [null, [0, 20, 0]],
  jaw: ['bell', [0, 19, 9]],
  clapper: ['bell', [0, 33, 0]],
  'arm*': ['bell', [10.4, 30, 0]],
  'fore*': ['arm*', [15.6, 20.6, 0.4]],
  'hand*': ['fore*', [16.2, 11.6, 3]],
  'thigh*': ['bell', [5, 13, 0]],
  'shin*': ['thigh*', [5.6, 7.8, 1.2]],
  'foot*': ['shin*', [5.9, 2.4, 0]],
  'slip*': ['bell', on(0.82, 33.4, 1.4)],
  tail1: ['bell', [0, 32, -9.2]], tail2: ['tail1', [0, 20, -12.6]], tail3: ['tail2', [0, 9.4, -14]],
};
const fringe = (x, z) => 0.7 * abs(sin(atan2(x, z) * 8));
const pieces = {
  bell: { K: 1.7, bounds: [-17, 17, 5, 50, -17, 17], shapes: [
    hollow('bronze', 'y', WALL.map(([y, r]) => [y, 0, 0, r, r, r]), 1.5, (x, y, z) => 8.6 - fringe(x, z) - y),
    rim(9.6, 0.7), rim(12.6, 0.5), rim(31, 0.5), rim(22.6, 0.01),
    // The studs in their rows, which are there to keep the note from wandering.
    ...sides((s) => [1.06, 1.36, 1.66, 1.96].flatMap((a) => [28.6, 26, 23.4].map((y) => ell('stud', on(a * s, y, 0.3), 0.95, { hard: true })))),
    ...sides((s) => [line('trim', [[0.86 * s, 13.4], [0.86 * s, 21.4]], 0.4), line('trim', [[2.24 * s, 13.4], [2.24 * s, 30.6]], 0.4)]),
    // His face, as the founder thought of it.
    ...sides((s) => [line('brow', [[0.1 * s, 25.6, 1.1], [0.34 * s, 27.8, 1.2], [0.62 * s, 27.4, 0.9], [0.84 * s, 25, 0.5]], 1.15, 0.5), line('cast', [[0.18 * s, 23.2, 0.3], [0.4 * s, 22.4, 0.5], [0.62 * s, 23.2, 0.2]], 0.62, 0.5), ell('eye', on(0.38 * s, 24.3, -0.1), [1.9, 0.72, 1.1], { hard: true, rot: [0, 0.38 * s, -0.1 * s] }), line('cast', [[0.16 * s, 25, 0.5], [0.4 * s, 25.9, 0.7], [0.62 * s, 25, 0.3]], 0.7, 0.5)]),
    line('cast', [[0, 26.2, 0.6], [0, 22.6, 1.7]], 0.9, 1.5), ...sides((s) => [ell('cast', on(0.13 * s, 22.3, 0.9), 0.95), line('cast', [[0.24 * s, 21.4, 0.5], [0.5 * s, 19.6, 0.5], [0.56 * s, 17.4, 0.2]], 0.7, 0.4), line('cast', [[0.98 * s, 21, 0.2], [0.96 * s, 17.4, 0.4], [0.94 * s, 15, 0.5]], 0.8, 1), curl('ear', on(0.98 * s, 21.8, 0.2), 1.9, [sin(0.98 * s), 0, cos(0.98)], { turns: 1.3, hand: s })]),
    line('cast', [[-0.44, 20.4, 0.3], [-0.2, 21, 0.9], [0, 20.7, 1.1], [0.2, 21, 0.9], [0.44, 20.4, 0.3]], 0.66), ell('ember', on(0, 19.2, -1), [3.6, 1.3, 1.2], { hard: true }),
    // The loop it was to hang by: two dragons who were told that it would not be for long.
    ...sides((s) => [path('trim', [[1.6 * s, 38, 0], [5 * s, 41, 0], [4.6 * s, 44.6, 0], [0, 46, 0]], 1.6, 1.5, { hard: true }), ell('trim', [6.2 * s, 39.4, 0], [1.9, 1.5, 1.6], { hard: true }), ell('ember', [6.9 * s, 40.2, 1.1], 0.5, { hard: true }), ell('ember', [6.9 * s, 40.2, -1.1], 0.5, { hard: true }), path('trim', [[5.6 * s, 40.6, 0], [4.6 * s, 42.4, 0]], 0.9, 0.4, { hard: true }), blade('trim', [4.9 * s, 43, 0], [7.6 * s, 45.6, 0], 1, 0.6, [0, 0, 1])]), ell('ember', [0, 47.2, 0], 1.5, { hard: true }), band('trim', [0, 46.4, 0], 1.6, 0.5, 'y'),
    // A straw rope about his shoulders, for a stole.
    ...Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * TAU; return ell('rope', [sin(a) * 9, 33.6 + 0.4 * cos(a * 2), cos(a) * 9], [1.5, 1.15, 1.5], { hard: true, rot: [0, a, 0.5] }); }),
  ] },
  jaw: [line('cast', [[-0.4, 18.6, 0.4], [-0.2, 18.1, 1], [0, 18, 1.2], [0.2, 18.1, 1], [0.4, 18.6, 0.4]], 0.85), ell('cast', on(0, 16.8, 0.3), [3.6, 1.6, 1.3]), ...[-0.24, 0, 0.24].map((a, i) => curl('ear', on(a, 15.2 - (i === 1 ? 0.8 : 0), 0.5), 1.35, [sin(a), 0, cos(a)], { turns: 1.2, hand: i - 1 || 1 })), slab('tooth', on(0, 19.1, 0.1), [2.5, 0.6, 0.5], 0.2)],
  clapper: { bounds: [-5, 5, 2, 36, -5, 5], shapes: [...links('iron', [0, 33, 0], [0, 19, 0], 0, 0.95), path('wood', [[0, 19, 0], [0, 11, 0]], 1.3, 1.9, { hard: true }), ell('iron', [0, 8.4, 0], [3.5, 3.2, 3.5]), band('trim', [0, 8.4, 0], 3.5, 0.5, 'y'), band('trim', [0, 12, 0], 1.9, 0.4, 'y')] },
  'arm*': [ell('bronze', [10.8, 30, 0], [3.6, 3.8, 3.8]), path('bronze', [[10.4, 30, 0], [15.6, 20.6, 0.4]], 2.9, 2.3), band('trim', [12.6, 26.2, 0.1], 3, 0.5, 'y'), curl('ear', [13.6, 31.2, 0], 2.3, [0.9, 0.4, 0], { turns: 1.5 })],
  'fore*': [ell('bronze', [15.6, 20.6, 0.4], 2.6), path('bronze', [[15.6, 20.4, 0.4], [16.1, 13, 2.6]], 2.4, 2.9), band('trim', [16.1, 13.4, 2.4], 3.1, 0.6, 'y'), band('rope', [15.8, 18.4, 1], 2.6, 0.7, 'y'), band('rope', [15.9, 16.8, 1.4], 2.8, 0.7, 'y'), ...beads('bead', Array.from({ length: 11 }, (_, i) => [16.1 + cos((i / 10) * TAU) * 3.4, 15.2, 2 + sin((i / 10) * TAU) * 3.4]), 0.85)],
  'hand*': [slab('bronze', [16.2, 10, 3.2], [2.2, 2.6, 3], 1.2), ...[-2, -0.7, 0.7, 2].map((d) => path('bronze', [[17.2, 8.6, 3.2 + d * 1.1], [16.6, 6, 3.2 + d * 1.2], [14.4, 6, 3.2 + d * 1.1]], 1.1, 0.95, { hard: true })), path('bronze', [[15.2, 11, 5.8], [13.6, 8.8, 6.2]], 1.15, 0.95, { hard: true }), slab('trim', [18.2, 10.2, 3.2], [0.5, 1.5, 1.8], 0.3)],
  'thigh*': [path('wrap', [[5, 13.4, 0], [5.6, 7.8, 1.2]], 3.1, 2.6)],
  'shin*': [path('wrap', [[5.6, 7.8, 1.2], [5.9, 2.8, 0]], 2.7, 2.1), band('rope', [5.7, 5.8, 0.7], 2.6, 0.5, 'y'), band('rope', [5.8, 4, 0.3], 2.4, 0.5, 'y')],
  'foot*': [loft('bronze', 'z', [[-3, 5.9, 1.9, 1.6, 1.4, 1.5], [-1, 5.9, 2.2, 2.7, 2.1, 1.8], [3, 6.1, 1.9, 3.1, 1.6, 1.6], [5.4, 6.2, 1.5, 2.6, 1.1, 1.2], [6.6, 6.2, 1.2, 1, 0.5, 0.6]]), ...[-1.7, 0, 1.7].map((d) => ell('trim', [6.2 + d, 1.3, 5.9], [0.9, 1, 1.1], { hard: true }))],
  // What he has written down, in case of a silence.
  'slip*': [hanging('paper', 33.6, 6, () => 1.75, (k, x) => on(0.82, 33.4 - k * 5.6, 1.1 + 0.4 * sin(k * 5))[2] - x * 0.72, { x0: on(0.82, 33.4, 1.4)[0] + 1, thick: 0.4, hem: (x) => 0.05 + 0.03 * x })],
  tail1: [hanging('paper', 32, 12.4, () => 3.2, (k) => -9.4 - k * 3.6, { hem: () => 0 }), slab('seal', [0, 32, -10], [3.6, 1, 0.6], 0.3)], tail2: [hanging('paper', 20.4, 11.4, () => 3.2, (k) => -12.6 - k * 1.5 - 0.6 * sin(k * 4), { hem: () => 0 })], tail3: [hanging('paper', 9.8, 7.4, () => 3.2, (k) => -14 - k * 2.6, { hem: (x) => 0.12 + 0.06 * sin(x * 2) })],
};
const green = worn(PATINA, 0, 0.14, 2.4);
/** Green all over, and brown where the rain has run down it or a sleeve has rubbed. */
const aged = weathered(green, metal(BRONZE, 0.08), (q) => 0.3 + 0.16 * sin(q.y * 0.24) - q.crease * 0.3, 3.2);
const letters = (x0) => written(SILK, [0x1a1210, 0x2a1c18, 0x8a1c14], { u: (q) => q.x - x0, half: 1.5, size: 2.3, more: -0.04 });
/** Verses in columns between the bands, cut in; and the inside of it dark. */
const verse = written(PATINA, INK_R, { u: (q) => ((atan2(q.x, q.z) * 4.2 + 40) % 1.5) - 0.75, half: 0.66, size: 1.5 });
const paint = {
  bronze: (q) => { const r = Math.hypot(q.x, q.z); const a = abs(atan2(q.x, q.z)); if (q.shape.tag === 'bronze' && q.y > 7 && r < 12 && q.nx * q.x + q.nz * q.z < -0.3 * r) return toneAt(BRONZE, lit(q, -0.2)); return q.y > 13.6 && q.y < 21.6 && a > 0.95 && r > R(q.y) - 0.9 && r < R(q.y) + 0.8 && abs(a - 2.24) > 0.05 && (a < 1.3 || a > 1.84) ? verse(q) : aged(q); },
  cast: worn(PATINA, 0.1, 0.1, 2.4), brow: metal(BRONZE, 0.12), stud: metal(BRONZE, 0.14), trim: metal(BRONZE, 0.12), ear: curled(PATINA, { inlay: BRONZE, more: 0.06 }), iron: metal(INK_R, 0.16), wood: plain(LACQUER, 0.02), ember: glowing(LAMP_L, 0), eye: glowing(LAMP_L, 0.06), tooth: metal(GOLD, 0.02),
  rope: plain([0x3a2a14, 0x5a4422, 0x7e6234, 0xa2824a, 0xc4a468, 0xdec48c], 0.02, { mottle: 0.3, size: 0.8 }), bead: metal(LACQUER, 0.08), wrap: cloth([0x2a0c06, 0x481608, 0x6c260e, 0x923c16, 0xb25a28, 0xcc8448], 0.02), paper: letters(0), seal: plain(LACQUER, 0.1),
};
const SLIP = on(0.82, 33.4, 1.4)[0] + 1;
pieces.slipL = { shapes: pieces['slip*'], paint: { paper: letters(SLIP) } };
pieces.slipR = { shapes: [hanging('paper', 33.6, 5, () => 1.75, (k, x) => on(0.82, 33.4 - k * 5.6, 1.1 + 0.4 * sin(k * 4 + 1))[2] + x * 0.72, { x0: -SLIP, thick: 0.4, hem: (x) => 0.06 - 0.03 * x })], at: [-joints['slip*'][1][0], joints['slip*'][1][1], joints['slip*'][1][2]], paint: { paper: letters(-SLIP) } };
pieces.slipL.at = joints['slip*'][1];
delete pieces['slip*'];

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const WIDE = { foot0: [0.1, 0, 0.06, 0], foot1: [-0.1, 0, -0.06, 0] };
/** Its feet up inside it, and the mouth of it on the floor. */
const SHUT = { up: -0.4, free: 1, 'feet*': [-0.06, 0.24, -0.06, 0.1], 'clapper+': [0, 6, 0], tail1: [0.3, 0, 0], tail2: [0.3, 0, 0], tail3: [0.7, 0, 0] };
const AIR = { free: 1, 'feet*': [-0.04, 0.3, -0.06, 0.6] };
const wideArms = (x, y, z) => ({ 'handL>': [x, y, z], 'handR>': [-x, y, z] });
const moves = {
  // Back as far as he will go, and forward, and the clapper follows when it is ready.
  firsttoll: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { ...WIDE, pitch: 0.16, up: -0.04, clapper: [0.3, 0, 0], ...wideArms(20, 18, 2) }, 'io'], [-0.16, { ...WIDE, pitch: -0.34, fwd: -0.12, up: 0.02, clapper: [-0.44, 0, 0], ...wideArms(22, 27, 9) }, 'io'],
      [0, { ...WIDE, pitch: 0.34, fwd: 0.14, up: -0.03, clapper: [0.5, 0, 0], 'jaw+': [0, -1.8, 0.4], ...wideArms(20, 20, -9), glow: 0.7 }, 'in'], [0.06, { ...WIDE, pitch: 0.38, fwd: 0.15, up: -0.05, clapper: [0.2, 0, 0], 'jaw+': [0, -2, 0.4], ...wideArms(20, 21, -10), glow: 0.9, shake: 0.03 }], [0.36, { ...WIDE, pitch: -0.14, clapper: [-0.2, 0, 0], 'jaw+': [0, -1.6, 0.4], ...wideArms(20, 21, 0), glow: 0.4, shake: 0.018 }, 'io'],
      [0.62, { ...WIDE, pitch: 0.06, clapper: [0.14, 0, 0], ...wideArms(19, 17, 2), shake: 0.006 }, 'io'], [1.05, null, 'io'],
    ],
  },
  // Both hands out to the sides, as far as they go; and then together, with all of him in between.
  longtoll: {
    wind: 1.4,
    rows: [
      [-1.4, null], [-0.8, { ...WIDE, up: -0.1, ...wideArms(25, 30, 4), 'jaw+': [0, -0.6, 0], pitch: -0.06 }, 'io'], [-0.14, { ...WIDE, up: 0.06, ...wideArms(25, 37, -3), 'jaw+': [0, -1, 0], pitch: -0.14, glow: 0.6, shake: 0.01 }, 'io'],
      [0, { ...WIDE, up: -0.12, ...wideArms(14.6, 17, 2), 'bell~': -0.03, 'jaw+': [0, -2.2, 0.6], glow: 1.2, shake: 0.02 }, 'in'], [0.1, { ...WIDE, up: -0.08, ...wideArms(18, 18, 2), 'bell~': 0.05, 'jaw+': [0, -2.4, 0.6], glow: 1.2, shake: 0.05 }, 'out'], [0.56, { ...WIDE, up: -0.02, ...wideArms(21, 21, 3), 'bell~': 0.01, 'jaw+': [0, -2, 0.6], glow: 0.5, shake: 0.026 }], [0.84, { ...WIDE, ...wideArms(19, 16, 3), shake: 0.008 }, 'io'], [1.3, null, 'io'],
    ],
  },
  clapperfist: {
    wind: 1,
    rows: [
      [-1, null], [-0.5, { ...WIDE, up: 0.02, pitch: -0.2, 'handL>': [4, 40, 13], 'handR>': [-4, 40, 13] }, 'io'], [-0.16, { ...WIDE, up: 0.08, fwd: -0.12, pitch: -0.36, 'handL>': [3.4, 45, 7], 'handR>': [-3.4, 45, 7], 'jaw+': [0, -1, 0] }, 'out'],
      [0.01, { foot0: [0.06, 0, -0.2, 0.2], foot1: [-0.06, 0, 0.3, 0], up: -0.14, fwd: 0.3, pitch: 0.5, 'handL>': [3.6, 9, 20], 'handR>': [-3.6, 9, 20], 'jaw+': [0, -1.8, 0.3] }, 'in'], [0.16, { foot0: [0.06, 0, -0.2, 0.2], foot1: [-0.06, 0, 0.3, 0], up: -0.17, fwd: 0.3, pitch: 0.54, 'handL>': [3.8, 8.6, 20], 'handR>': [-3.8, 8.6, 20], 'jaw+': [0, -1.4, 0.3], shake: 0.014 }],
      [0.46, { ...WIDE, up: -0.06, pitch: 0.16, 'handL>': [10, 14, 15], 'handR>': [-10, 14, 15] }, 'io'], [0.95, null, 'io'],
    ],
  },
  // He goes up like something a good deal lighter. He comes down like what he is, and for a moment there is only a bell standing in the hall.
  bellfall: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { ...WIDE, up: -0.2, pitch: 0.2, ...wideArms(19, 12, -7) }, 'io'], [-0.66, { ...WIDE, up: -0.24, pitch: 0.24, ...wideArms(19, 12, -9) }],
      [-0.36, { ...AIR, up: 1.5, gone: 0.5, pitch: -0.3, ...wideArms(20, 41, 2), clapper: [0.3, 0, 0], 'jaw+': [0, -1.6, 0] }, 'out'], [-0.16, { ...AIR, up: 1.8, gone: 0.86, pitch: 0.1, ...wideArms(18, 42, 3), 'jaw+': [0, -1, 0] }, 'io'],
      [0, { ...SHUT, gone: 1, ...wideArms(19, 33, 2), sq: 0.04, glow: 0.8 }, 'in'], [0.07, { ...SHUT, gone: 1, ...wideArms(19, 29, 3), sq: 0.1, shake: 0.03, glow: 0.9 }, 'out'], [0.3, { ...SHUT, gone: 1, ...wideArms(18, 21, 4), shake: 0.02, glow: 0.4 }, 'io'], [0.56, { ...SHUT, gone: 1, ...wideArms(18, 18, 5), pitch: 0 }],
      [0.84, { ...WIDE, up: -0.12, gone: 1, pitch: 0.16, ...wideArms(18, 13, 8) }, 'io'], [1.3, null, 'io'],
    ],
  },
  // He winds himself up in it, and then lets everyone have a piece.
  sutraband: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.7, { ...WIDE, turn: -0.5, up: -0.1, 'handL>': [6, 24, 16], 'handR>': [-9, 20, 15], tail1: [0.4, 0, 0], tail2: [0.3, 0, 0] }, 'io'], [-0.18, { ...WIDE, turn: -0.9, up: -0.16, 'handL>': [3, 25, 16], 'handR>': [-5, 20, 16], tail1: [0.5, 0, 0], tail2: [0.5, 0, 0], glow: 0.5, shake: 0.008 }, 'io'],
      [0, { ...WIDE, turn: 0, spin: PI, free: 1, up: 0.1, ...wideArms(25, 27, 2), tail1: [0.9, 0, 0], tail2: [0.4, 0, 0], 'jaw+': [0, -1.8, 0.4], glow: 1 }, 'in'], [0.24, { ...WIDE, spin: TAU, up: 0, free: 1, ...wideArms(25, 26, 4), tail1: [1, 0, 0], tail2: [0.3, 0, 0], 'jaw+': [0, -1.8, 0.4], glow: 0.7 }, 'out'], [0.66, { ...WIDE, spin: TAU, up: -0.06, ...wideArms(23, 24, 8), 'jaw+': [0, -1, 0] }, 'io'], [1.2, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -0.02 || s > 0.84) return;
      const w = m.windAt || m;
      for (let n = 0; n < 6; n++) {
        const a = w.yaw + (n / 6) * TAU;
        const k = min(1, (s + 0.02) / 0.12);
        const gone = max(0, (s - 0.5) / 0.34);
        const at = spot(w.x, w.z, a, 0.8 + gone * 9);
        put(`s${n}`, SCROLL, at[0], m.y + 1.15 + 0.14 * sin(s * 20 + n) + gone * 0.8, at[1], { ry: a, rx: 0.03 * sin(s * 26 + n * 2), rz: gone * 2, sx: 1 - gone * 0.8, sy: 1, sz: max(0.02, k * (1 - gone)) });
      }
    },
  },
};
const habits = [
  // A knuckle against the side of him, and a look as though somebody else had done it.
  ['tries his note', [[0.3, null], [0.9, { 'handR>': [-21, 24, 9] }, 'io'], [1.04, { 'handR>': [-15.4, 21, 6], shake: 0.012 }, 'in'], [1.2, { 'handR>': [-19, 23, 9], shake: 0.016, 'jaw+': [0, -0.9, 0], glow: 0.3 }, 'out'], [2.1, { 'handR>': [-18, 20, 9], roll: 0.1, turn: 0.1, 'jaw+': [0, -0.5, 0], shake: 0.004 }, 'io'], [2.7, null, 'io']]],
  ['says a verse', [[0.3, null], [0.9, { 'handL>': [2.6, 20, 18], 'handR>': [-2.6, 20, 18], pitch: 0.14 }, 'io'], ...[1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3].map((t, i) => [t, { 'handL>': [2.6, 20, 18], 'handR>': [-2.6, 20, 18], pitch: 0.14 + (i % 2 ? 0.06 : 0), 'jaw+': [0, i % 2 ? -0.2 : -1.3, 0], clapper: [i % 2 ? 0.12 : -0.12, 0, 0] }, 'io']), [3.5, { 'handL>': [2.6, 18, 18], 'handR>': [-2.6, 18, 18], pitch: 0.36 }, 'io'], [4.3, null, 'io']]],
  ['rocks on his heels', [[0.3, null], [0.9, { pitch: -0.14, clapper: [-0.24, 0, 0], foot0: [0, 0, 0, -0.1], foot1: [0, 0, 0, -0.1], ...wideArms(15, 15, -9) }, 'io'], [1.5, { pitch: 0.12, clapper: [0.24, 0, 0], ...wideArms(15, 15, -9) }, 'io'], [2.1, { pitch: -0.14, clapper: [-0.24, 0, 0], ...wideArms(15, 15, -9) }, 'io'], [2.7, { pitch: 0.1, clapper: [0.2, 0, 0], ...wideArms(15, 15, -9) }, 'io'], [3.4, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.7, joints, pieces, paint, bounds: [-24, 24, -1, 51, -22, 18], head: 'bell',
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.4, toe: 6, heel: 3 }],
  feet: { lift: 0.2 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 2.4, pole: [1, -0.3, -0.7] }],
  chains: [
    { joints: ['clapper'], sway: 0.05, trail: 0.24, weight: 1, stiff: 26, damp: 1.6 }, { joints: ['slipL'], sway: 0.06, trail: -0.1, weight: 0.6 }, { joints: ['slipR'], sway: 0.06, trail: -0.1, weight: 0.6, rate: 1.2 },
    { joints: ['tail1', 'tail2', 'tail3'], sway: 0.06, lift: 0.03, lag: 0.8, trail: -0.2, weight: 0.7, stiff: 40 },
  ],
  gait: { sway: 1.9, bob: 1.5, roll: 2.6, lean: 0.4 },
  neck: [['bell', 0.5]],
  stand: { ...wideArms(18.6, 13, 4) },
  hunt: { up: -0.06, pitch: 0.08, foot0: [0.04, 0, 0.08, 0], foot1: [-0.04, 0, -0.06, 0], 'handL>': [18.4, 17, 11], 'handR>': [-18.4, 17, 11], 'jaw+': [0, -0.6, 0] },
  moves, habits,
  dies: {
    gone: 3, falls: 1.2,
    rows: [
      [0, {}], [0.2, { pitch: -0.24, fwd: -0.1, ...wideArms(22, 26, 6), clapper: [-0.4, 0, 0], shake: 0.03, 'jaw+': [0, -1.8, 0] }, 'out'], [0.56, { pitch: 0.16, roll: -0.2, side: 0.06, ...wideArms(20, 18, 8), clapper: [0.3, 0, 0], 'jaw+': [0, -1, 0], foot0: [0.16, 0, 0.1, 0] }, 'io'], [0.84, { roll: 0.3, side: -0.1, free: 1, ...wideArms(22, 26, 4), 'jaw+': [0, -2, 0], foot0: [0, 0.16, 0, 0] }, 'io'],
      // Over on his side, with a noise that has been on its way for some time; and he rolls a little, as they do.
      [1.2, { roll: 1.56, side: -0.4, up: -0.4, free: 1, 'handL>': [12, 33, 16], 'handR>': [-10, 34, 15], clapper: [0, 0, 0.4], 'feet*': [0, 0, 0, 0], shake: 0.04, 'jaw+': [0, -2, 0], glow: 0 }, 'in'], [1.5, { roll: 1.56, turn: 0.1, pitch: 0.12, side: -0.44, up: -0.4, free: 1, 'handL>': [12, 31, 16], 'handR>': [-10, 34, 15], clapper: [0, 0, 0.7], 'jaw+': [0, -2, 0], shake: 0.02, glow: -0.05 }, 'io'], [2.1, { roll: 1.56, turn: 0.04, pitch: 0.02, side: -0.42, up: -0.4, free: 1, 'handL>': [13, 24, 15], 'handR>': [-10, 34, 15], clapper: [0, 0, 0.6], 'jaw+': [0, -1.4, 0], glow: -0.1 }, 'io'],
    ],
    balls: [['bell', 0, -10, 0, 13.4], ['bell', 0, 2, 0, 11.6], ['bell', 0, 10, 0, 10], ['handL', 0, -4, 0, 3], ['handR', 0, -4, 0, 3]],
  },
  strikers: [['handL', 'claw'], ['handR', 'claw']],
};

/** A strip of it thrown out flat along the floor: a verse to every bay. */
const SCROLL = prop(0.25, 1.4, [-5, 5, -2, 2, -1, 66], () => [{ tag: 'paper', hard: true, d: (x, y, z) => max(abs(y - 0.5 * sin(z * 0.24)) - 0.44, abs(x) - 3.3, -z, z - 64) }, slab('seal', [0, 0, 63.6], [4.1, 0.9, 0.9], 0.3)], { paper: written(SILK, [0x1a1210, 0x2a1c18, 0x8a1c14], { v: (q) => q.z, half: 2.6, size: 3.8 }), seal: plain(LACQUER, 0.1) });

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
/** What a bell does to the air: rings of it standing up, one after another. */
const ringing = (g, x, y, z, r, n = 3, h = 2) => { for (let i = 0; i < n; i++) g.vfx.ring(x, y + h, z, { color: i % 2 ? L.hue : L.hi, r0: 0.5, r1: r, life: 0.5 + i * 0.06, thick: 0.34 - i * 0.07, delay: 0.09 * i }); };
const toll = (sfx, hz, vol = 0.2) => { for (const [k, v, t] of [[1, 1, 2.2], [2.01, 0.5, 1.5], [2.76, 0.34, 1], [5.4, 0.14, 0.5]]) sfx(hz * k, t, 'sine', vol * v, -hz * k * 0.02); };
export default puppetBoss('greatbell', SPEC, {
  look: L, rageText: 'It is ringing and it will not stop!', height: 2.5, flare: [0.44, 0.34, 0.16], head: { up: 0.5, fwd: 2.2 },
  tones: { firsttoll: [110, 0.8, 'sine'], longtoll: [82, 1.1, 'sine'], clapperfist: [140, 0.6, 'triangle'], bellfall: [180, 0.9, 'triangle'], sutraband: [420, 0.9, 'triangle'] },
  live(m, i) {
    const g = m.game;
    for (const { R: dice } of monsterEvents(m, 'hums', i.wind === 'longtoll' ? 7 : i.wind === 'firsttoll' ? 4 : 0.5)) g.vfx.ring(m.x, m.y + 1 + dice() * 3, m.z, { color: L.hue, r0: i.wind ? 4.4 : 1.6, r1: i.wind ? 1.4 : 2.6, life: 0.45, thick: 0.08 });
    if (i.wind === 'bellfall' && i.at > -0.5) for (const { R: dice } of monsterEvents(m, 'falls', 24)) { const p = placeOf(m, SPEC, 'bell', [0, -11, 0]); scatter(g, p.x + (dice() - 0.5) * 2, p.y, p.z + (dice() - 0.5) * 2, [L.hi, L.hue], 1, 1, 0.08, 0.5, 2, 0); }
  },
  strikes: {
    firsttoll(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.22, n: 12, k: 0.7 });
      ringing(g, x, y, z, s.r, 3);
      toll(sfx, 131);
      shake(0.6);
    },
    longtoll(m, { g, s, x, y, z, sfx, shake }) {
      for (let n = 0; n < 3; n++) later(g, 0.13 * n, () => { hoop(g, n === 1 ? FLOOR : L, x, y, z, s.r0 + n * 2.4, s.r - (2 - n) * 2, { secs: 0.24, n: 12, k: 0.66 - n * 0.1, heave: n === 1 }); shake(0.45); });
      ringing(g, x, y, z, s.r, 4, 3);
      g.vfx.flash?.(x, y + 3, z, L.hue, 5, 0.3);
      toll(sfx, 87, 0.26);
      thud(g, 38, 90, 0.3);
      shake(0.8);
    },
    clapperfist(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1 });
      boom(g, FLOOR, q.x, q.y, q.z, q.r * 0.7, { k: 0.7, light: 0 });
      ringing(g, q.x, q.y, q.z, q.r, 2, 0.8);
      toll(sfx, 196, 0.15);
      thud(g, 48, 150, 0.32);
      shake(0.75);
    },
    bellfall(m, { g, marks: [q], sfx, shake }) {
      boom(g, FLOOR, q.x, q.y, q.z, q.r, { k: 1.3 });
      hoop(g, L, q.x, q.y, q.z, 1.4, q.r, { secs: 0.14, n: 14, k: 0.8 });
      ringing(g, q.x, q.y, q.z, q.r * 1.1, 4, 1.4);
      for (let n = 0; n < 10; n++) { const a = (n / 10) * TAU; const [px, pz] = spot(q.x, q.z, a, 1.7); g.vfx.plume(px, q.y + 0.2, pz, { color: [FLOOR.dust, L.dust], count: 3, spread: 0.3, out: 0.4, up: 0.8, size: 1, life: 0.9, grow: 2.2, alpha: 0.5, dir: { x: sin(a) * 7, z: cos(a) * 7 } }); }
      toll(sfx, 104, 0.26);
      thud(g, 34, 80, 0.4);
      shake(1.1);
    },
    sutraband(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.012 * n, () => {
        lane(g, L, x, y, z, a, 1, s.l, s.w, { secs: 0.14, k: 0.6, tear: n % 2 === 0, streak: false });
        for (let j = 1; j < 5; j++) later(g, 0.03 * j, () => { const [px, pz] = spot(x, z, a, j * 3.9); scatter(g, px, y + 1, pz, [0xf0ecdf, 0xd8d2c0, PAPER.hue], 3, 2.6, 0.13, 1.3, 2, 1.4); });
        sfx(620 + n * 70, 0.16, 'triangle', 0.06, -260);
      }));
      ringing(g, x, y, z, 5, 2);
      chime(g, 392, 0.14, 3);
      shake(0.5);
    },
  },
});
