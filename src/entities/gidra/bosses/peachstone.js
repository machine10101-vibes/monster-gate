import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop as band, loft, path, slab } from '../../giantForm.js';
import { worked } from '../../manForm.js';
import { boom, chime, edge, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { blade } from '../carve.js';
import { beads, hanging, hollow, placeOf, prop, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, INK_R, JADE_R, LACQUER, LAMP_L, PEACH, cloth, fur, glowing, lit, metal, plain, toneAt, vnoise } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * Grandfather Peachstone, who planted the orchard, or says so. He is six hundred years old and has been asked to leave the court eleven times. He walks on his
 * knuckles because it saves his back, and with a staff because people let an old man with a staff come a good deal closer than they should.
 */
const KIT = GRAND_KITS.peachstone.kit;
const { abs, atan2, cos, max, min, PI, sin } = Math;
const [L, EARTH, GILT] = [GIDRA_LOOKS.petal, GIDRA_LOOKS.tile, GIDRA_LOOKS.gold];
const ASH = [0x16120f, 0x2a231d, 0x433930, 0x605245, 0x80705f, 0xa8967f];
const SNOW = [0x6a665e, 0x8e897e, 0xaea89a, 0xc8c2b2, 0xdcd6c6, 0xf0ebdc];
const MASK = [0x3a140e, 0x5e261a, 0x863e2a, 0xaa5a3e, 0xc87c5a, 0xe2a282];
const STRAW = [0x2c2010, 0x4c3a1c, 0x70582c, 0x947840, 0xb4985a, 0xd2ba80];
const WOOD = [0x1a0f0a, 0x321e14, 0x4e3120, 0x6e4830, 0x906444, 0xb48a64];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const sides = (f) => [1, -1].flatMap(f);
const HAND = [13.6, 8.4, 5.6];
const joints = {
  hips: [null, [0, 15, -2]],
  chest: ['hips', [0, 20, 0]],
  head: ['chest', [0, 31.4, 6.4]],
  jaw: ['head', [0, 32.4, 9]],
  beard1: ['jaw', [0, 30.4, 12]], beard2: ['beard1', [0, 23.6, 14.4]],
  'brow*': ['head', [3.8, 38, 11.4]],
  'arm*': ['chest', [8.6, 28.6, 3]], 'fore*': ['arm*', [13, 18.6, 1.4]], 'hand*': ['fore*', HAND],
  staff: ['handR', [-HAND[0], HAND[1], HAND[2]]], peach: ['handL', [HAND[0], HAND[1], HAND[2]], 'peach', { hide: true }],
  'thigh*': ['hips', [4.6, 13.6, -2]], 'shin*': ['thigh*', [7.6, 8.6, 2.4]], 'foot*': ['shin*', [7, 2, -1.4]],
  cape: ['chest', [0, 27, -4]], 'fruit*': ['hips', [5.6, 15.4, 4]], belt: ['hips', [0, 14.6, 5.4]],
};
/** Straw in courses, each over the next, and every end of it its own length. */
const thatch = (rows, hem, open) => hollow('straw', 'y', rows, 0.9, (x, y, z) => max(rows[0][0] + 0.4 + hem * abs(sin(atan2(x, z) * 9 + 0.4) * 0.6 + sin(atan2(x, z) * 23) * 0.4) - y, y - rows.at(-1)[0] + 0.4, open(x, y, z)));
const gap = (w) => (x, y, z) => (z > 2 ? w + (30 - y) * 0.2 - abs(x) : -9);
/** Shaggy, all over. */
const shag = (s, a = 0.34) => worked(s, (x, y, z) => a * sin(x * 2.3 + z * 1.1) * sin(z * 2.1 - x * 0.7) * (0.6 + 0.4 * sin(y * 1.3)));
/** A stone fruit with a leaf on it, `r` across, hung at (x, y, z). */
const fruit = (x, y, z, r) => [worked(ell('peach', [x, y, z], [r, r * 1.04, r], { hard: true }), (a, b, c) => (abs(a - x) < 0.34 && c > z ? -0.3 : 0)), ell('peach', [x, y - r * 0.94, z], [r * 0.3, r * 0.4, r * 0.3], { hard: true }), blade('leaf', [x, y + r * 0.8, z], [x + r * 1.5, y + r * 1.24, z + 0.5], r * 0.5, 0.4, [0.3, 1, 0.3])];
const [gx, gy, gz] = [-HAND[0], HAND[1] - 1.6, HAND[2]];
/** How it grew: never straight for longer than it could help. */
const grain = (z) => [gx + 0.7 * sin(z * 0.34) + 0.3 * sin(z * 0.8), gy + 0.6 * cos(z * 0.27) - 0.5, gz + z];
const blossom = (p, r) => [...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU; return ell('bloom', [p[0] + cos(a) * r, p[1] + sin(a) * r, p[2]], r * 0.66, { hard: true }); }), ell('heart', [p[0], p[1], p[2] + r * 0.4], r * 0.5, { hard: true })];
const pieces = {
  hips: [shag(loft('fur', 'y', [[10, 0, -2, 3.4, 3, 3.4], [12, 0, -1.8, 6.8, 5.6, 6], [16, 0, -1, 7.6, 6.4, 6.6], [20, 0, 0, 6.8, 5.8, 6], [23, 0, 0.6, 4, 3.6, 3.6]])), band('red', [0, 15.8, -1], 7.9, 1, 'y', { h: 1.5, sq: 0.88 }), ell('red', [1.4, 15.4, 6], [1.9, 1.6, 1.2], { hard: true })],
  belt: [hanging('red', 15.4, 9, (k) => 1.1 + 0.5 * k, (k, x) => 6.4 + 0.6 * k + 0.24 * sin(x * 3 + k * 5), { x0: 1, hem: (x) => 0.06 + 0.06 * x }), hanging('red', 15.4, 6.6, (k) => 1 + 0.4 * k, (k, x) => 6.9 + 0.5 * k + 0.24 * sin(x * 3), { x0: 3.2, hem: (x) => 0.06 - 0.06 * x })],
  'fruit*': [path('cord', [[5.4, 15.4, 4.4], [6.2, 14, 6.4]], 0.4, 0.4, { hard: true }), ...fruit(6.4, 11.4, 7.4, 2.5), path('cord', [[7.4, 15.6, 2.4], [9.4, 14, 4]], 0.4, 0.4, { hard: true }), ...fruit(10, 11.6, 4.4, 2.1)],
  chest: [
    shag(loft('fur', 'y', [[17, 0, -0.4, 5, 4.4, 4.6], [20, 0, 0, 7.6, 6.4, 6], [24, 0, 1.4, 9, 7.2, 6.8], [28, 0, 2.6, 9.2, 6.4, 7], [31, 0, 3.8, 7, 5, 6], [33.6, 0, 5, 3.4, 3, 3.4]])), ell('hide', [0, 24.4, 6.4], [5, 4.6, 2.6]), ell('hide', [0, 20.4, 5], [4.4, 3.6, 2.6]),
    ...beads('stone', [[-5.6, 32.4, 7], [-4, 28.4, 9.4], [0, 25.6, 10.4], [4, 28.4, 9.4], [5.6, 32.4, 7]], 1.05, { gap: 2.15, big: [5], alt: 'jade' }),
    thatch([[22.6, 0, 1.6, 12.8, 10, 10.4], [26, 0, 2.2, 11.6, 9, 9.4], [30, 0, 3.2, 8.8, 7, 7.6], [33.4, 0, 4.4, 5, 4.6, 5]], 2, gap(4.2)), thatch([[27.6, 0, 2.6, 11.4, 8.8, 9], [31, 0, 3.6, 8, 6.4, 6.8], [34, 0, 4.8, 4.8, 4.4, 4.8]], 1.6, gap(3)), path('cord', [[-3.6, 32.6, 9.4], [0, 31.6, 10.6], [3.6, 32.6, 9.4]], 0.66, 0.66, { hard: true }),
  ],
  cape: { K: 1.5, shapes: [thatch([[10.6, 0, -2, 11, 6, 10.6], [16, 0, -1.4, 10.6, 6, 9.8], [22, 0, 0, 10.2, 6, 9], [27, 0, 1.4, 8.6, 6, 7.6]], 3.2, (x, y, z) => z + 3 - abs(x) * 0.1)] },
  head: { K: 2.1, shapes: [
    shag(ell('fur', [0, 37, 6.4], [6, 5.8, 6]), 0.24), ell('face', [0, 36, 10.4], [4.6, 4.6, 2.9]), ell('face', [0, 33.8, 12.2], [3.8, 2.4, 2.9]), ...sides((s) => [ell('face', [1 * s, 35.3, 14], [1, 0.8, 0.9]), ell('face', [3.1 * s, 35.4, 11.9], [1.6, 1.4, 1.5]), ell('face', [6.1 * s, 36.8, 6], [1, 2.1, 1.8]), ell('lobe', [6.8 * s, 36.6, 6.4], [0.5, 1.2, 1], { hard: true }), path('fur', [[1 * s, 38.8, 12.7], [3 * s, 39.5, 12], [4.8 * s, 38.4, 10]], 1.2, 0.9)]),
    // One eye wide, and the other making up its mind about you.
    ell('eye', [1.9, 37.2, 12.9], [0.95, 0.86, 0.5], { hard: true }), ell('eye', [-1.9, 37, 12.9], [1, 0.36, 0.5], { hard: true }), ell('dark', [1.7, 37.1, 13.4], [0.34, 0.5, 0.24], { hard: true }), path('dark', [[-3.1, 37.5, 12.5], [-1.9, 37.7, 13.1], [-0.8, 37.3, 13.1]], 0.36, 0.3, { hard: true }),
    path('dark', [[-3.5, 33.9, 13.3], [-1.6, 32.8, 14.8], [1, 32.7, 14.9], [3.5, 34.4, 13.1]], 0.42, 0.42, { hard: true }), slab('tooth', [-1.6, 32.7, 14.5], [0.5, 0.5, 0.4], 0.15), slab('tooth', [1.4, 32.7, 14.5], [0.6, 0.5, 0.4], 0.15),
    // What hair he has he keeps in a knot, with a peach twig to hold it.
    ell('snow', [0, 42.4, 4.6], [3.9, 1.8, 3.7]), ell('snow', [0, 44.6, 3.6], [1.9, 2, 1.9]), band('red', [0, 43.2, 3.9], 1.9, 0.5, 'y'), path('wood', [[-4.6, 44.2, 3.4], [0, 44.8, 3.6], [5.4, 46.2, 3.2]], 0.44, 0.3, { hard: true }), ...blossom([5.6, 46.6, 3.6], 1.05), blade('leaf', [4, 45.6, 3.3], [5.4, 43.4, 4.4], 0.8, 0.34, [0, 0.3, 1]), ...sides((s) => path('snow', [[5 * s, 38.4, 8.4], [6.2 * s, 34, 9], [5.6 * s, 30.4, 10]], 1.5, 0.5)),
  ] },
  'brow*': [path('snow', [[1.4, 38.9, 13.2], [3.6, 39.9, 12.8], [6.4, 38.8, 11.8], [8.6, 35.4, 11.4], [9.2, 31.4, 11.8]], 1.05, 0.3, { hard: true })],
  jaw: [ell('face', [0, 31.5, 11.6], [3, 1.4, 2.4]), slab('tooth', [0, 32.4, 13.6], [1.2, 0.4, 0.4], 0.15), ell('snow', [0, 30.2, 11.6], [3.6, 2, 2.4]), ...sides((s) => path('snow', [[2 * s, 31.6, 12.6], [3.4 * s, 29, 13], [3.4 * s, 26, 13.4]], 1.05, 0.4, { hard: true }))],
  beard1: [path('snow', [[0, 31, 12], [0, 27.4, 14], [0, 23.6, 14.4]], 2.6, 1.9)], beard2: [path('snow', [[0, 24.2, 14.4], [0.3, 20, 14], [-0.3, 15.6, 14.6]], 1.95, 0.5), band('stone', [0, 21.6, 14.2], 1.6, 0.44, 'y')],
  'arm*': [shag(path('fur', [[8.6, 28.6, 3], [11, 23, 1.8], [13, 18.6, 1.4]], 4, 2.9)), ...[0, 1, 2].map((i) => blade('tuft', [11.6 + i * 0.6, 22 - i * 1.6, 0], [13.6 + i * 0.5, 17.6 - i * 1.8, -4.4], 1.2, 0.7, [0.6, 0, 1], { at: 0.3 }))],
  'fore*': [shag(path('fur', [[13, 18.6, 1.4], [13.6, 13.6, 3], [13.6, 9.6, 5]], 3, 2.3)), ...[0, 1, 2, 3].map((i) => blade('tuft', [14 + (i % 2) * 0.8, 17 - i * 1.8, 1 + i * 0.6], [15 + (i % 2), 11.6 - i * 1.7, -2.2 + i * 0.7], 1.15, 0.7, [0.7, 0, 1], { at: 0.3 })), band('red', [13.6, 10.6, 4.6], 2.6, 0.5, 'y')],
  'hand*': [slab('hide', [13.8, 7, 5.8], [1.6, 2, 2.3], 1.1), ...[-1.6, -0.5, 0.6, 1.7].map((d) => path('hide', [[14.5, 6, 5.9 + d], [14, 4.2, 6.2 + d], [12.5, 4.6, 6 + d]], 0.78, 0.62)), path('hide', [[12.8, 7.6, 7.8], [12, 6, 7.8]], 0.76, 0.6)],
  staff: { bounds: [gx - 8, gx + 8, gy - 7, gy + 9, gz - 23, gz + 30], shapes: [
    path('wood', [-21, -17, -13, -9, -5, -1, 3, 7, 11, 15, 18].map(grain), 0.86, 1.3, { hard: true }), ...[-15, -6, 9, 14].map((z, i) => ell('wood', [grain(z)[0] + (i % 2 ? 0.7 : -0.6), grain(z)[1] + 0.6, gz + z], [1.3, 1.2, 1.5], { hard: true })), ...[-2.6, -1.4, 1.5, 2.7].map((z) => band('red', grain(z), 1.15, 0.36, 'z')),
    // The root of it is the end he hits people with. The rest of it has not noticed that it was cut.
    ell('wood', [gx + 0.4, gy, gz + 20.4], [3, 3.3, 3.2], { hard: true }), ell('wood', [gx - 1.8, gy + 2, gz + 22], [2, 1.8, 2], { hard: true }), ell('wood', [gx + 2.2, gy - 1.6, gz + 22], [1.9, 2.1, 1.9], { hard: true }), path('wood', [[gx, gy + 2, gz + 21], [gx + 2.4, gy + 4.8, gz + 23.4], [gx + 2, gy + 6.4, gz + 27]], 1.1, 0.5, { hard: true }), path('wood', [[gx - 1, gy + 1, gz + 22], [gx - 4.2, gy + 1.6, gz + 25]], 0.9, 0.45, { hard: true }), ell('ember', [gx + 0.2, gy + 0.6, gz + 23.4], [1, 1, 0.7], { hard: true }),
    ...blossom([gx + 2, gy + 6.6, gz + 27.4], 1.1), ...blossom([gx - 4.6, gy + 1.8, gz + 25.4], 1), ...blossom([gx + 3.4, gy + 4.6, gz + 22.6], 0.8), blade('leaf', [gx + 2.2, gy + 5.4, gz + 24.6], [gx + 5.4, gy + 6.2, gz + 25.6], 0.9, 0.4, [0, 0.4, 1]), blade('leaf', [gx - 3, gy + 1.6, gz + 24], [gx - 5, gy + 4.4, gz + 23.6], 0.8, 0.4, [0, 0.2, 1]),
  ] },
  peach: { shapes: fruit(HAND[0] - 1.6, HAND[1] - 4.6, HAND[2] + 0.4, 2.3) },
  'thigh*': [shag(path('fur', [[4.6, 13.8, -2], [6.6, 10.8, 0.8], [7.6, 8.6, 2.4]], 4, 3))],
  'shin*': [shag(path('fur', [[7.6, 8.6, 2.4], [7.2, 4.6, 0], [7, 2.6, -1.4]], 2.8, 1.8)), band('cord', [7.2, 4, -0.4], 2.1, 0.44, 'y')],
  'foot*': [loft('hide', 'z', [[-4, 7, 1.5, 1.2, 1, 1.1], [-2, 7, 1.8, 1.9, 1.5, 1.5], [1.6, 7.3, 1.4, 2.4, 1.1, 1.2], [3.4, 7.5, 1.2, 2.2, 0.8, 1], [4, 7.5, 1, 0.8, 0.5, 0.5]]), ...[-1.5, -0.2, 1.1, 2.2].map((d) => path('hide', [[7.4 + d, 1.3, 3], [7.7 + d * 1.1, 1.1, 5.6]], 0.7, 0.56, { hard: true })), path('hide', [[5.6, 1.6, 0.4], [4, 1.1, 2.6]], 0.86, 0.6, { hard: true })],
};
const straw = (q) => toneAt(STRAW, lit(q, 0.02 + (vnoise(atan2(q.x, q.z) * 9, q.y * 0.12, 1, 17) - 0.5) * 0.66, { mottle: 0.08, fold: 0.5 }));
const paint = {
  fur: (q) => (q.y > 27 && q.z < 3 && vnoise(q.x / 3, q.y / 3, q.z / 3, 9) > 0.52 ? fur(SNOW, -0.24) : fur(ASH, 0.04))(q), tuft: fur(ASH, 0.1), snow: fur(SNOW, 0), hide: plain(MASK, -0.08, { mottle: 0.16, size: 1 }), face: (q) => toneAt(MASK, lit(q, 0.04 - (abs(q.x) > 3.4 && q.y > 36 ? 0.16 : 0), { mottle: 0.14, size: 0.9 })), lobe: plain(MASK, -0.1),
  eye: glowing(LAMP_L, 0.1), dark: plain(INK_R, -0.14), tooth: () => 0xd6c8a2, red: cloth(LACQUER, 0.04), cord: plain(STRAW, 0.06), straw, stone: metal(WOOD, 0.1), jade: metal(JADE_R, 0.16), wood: (q) => toneAt(WOOD, lit(q, (vnoise(q.x * 1.4, q.y * 1.4, q.z * 0.24, 31) - 0.5) * 0.5, { fold: 0.5 })), ember: glowing(LAMP_L, 0),
  peach: (q) => toneAt(PEACH, lit(q, 0.02 - 0.2 * vnoise(q.x / 2, q.y / 2, q.z / 2, 3), { mottle: 0.1, size: 0.8 })), leaf: plain(JADE_R, 0.14), bloom: plain([0x6a2a3c, 0x984a5e, 0xc27084, 0xdc94a4, 0xecb6c0, 0xf8d8da], 0.1), heart: metal(GOLD, 0.1),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const UPRIGHT = { 'staff@': [0, 1, 0.05] };
/** One foot before the other, `d` model metres. */
const stride = (d, w = 0.08) => ({ foot0: [w, 0, d, 0], foot1: [-w, 0, -d, 0.1] });
const moves = {
  // Both hands, and right over the top, and never mind what an old man ought to be able to lift.
  staffdrop: {
    wind: 0.95,
    rows: [
      [-0.95, null], [-0.5, { let: -1, ...stride(-0.16), up: 0.14, pitch: -0.2, chest: [-0.24, -0.2, 0], head: [0.2, 0.1, 0], 'handR>': [-6, 38, 6], 'staff@': [0.1, 1, -0.5] }, 'io'], [-0.14, { let: -1, ...stride(-0.2), up: 0.24, fwd: -0.16, pitch: -0.3, chest: [-0.34, 0, 0], head: [0.3, 0, 0], 'handR>': [-4, 45, -1], 'staff@': [0, 0.4, -1], jaw: [0.2, 0, 0] }, 'out'],
      [0.01, { let: -1, ...stride(0.4), up: -0.1, fwd: 0.34, pitch: 0.3, chest: [0.4, 0, 0], head: [-0.4, 0, 0], 'handR>': [-4, 21, 18], 'staff@': [0, -0.04, 1], jaw: [0.5, 0, 0] }, 'in'], [0.1, { let: -1, ...stride(0.4), up: -0.1, fwd: 0.34, pitch: 0.28, chest: [0.36, 0, 0], head: [-0.4, 0, 0], 'handR>': [-4, 24, 18], 'staff@': [0, 0.12, 1], jaw: [0.5, 0, 0], shake: 0.014 }, 'out'], [0.34, { let: -1, ...stride(0.4), up: -0.08, fwd: 0.34, pitch: 0.28, chest: [0.36, 0, 0], head: [-0.36, 0, 0], 'handR>': [-4, 21, 18], 'staff@': [0, -0.02, 1] }, 'io'], [0.95, null, 'io'],
    ],
  },
  // Up goes the staff and round it goes the old man, feet first, as he did at the spring games before there was a court.
  staffwheel: {
    wind: 1,
    rows: [
      [-1, null], [-0.5, { let: -1, ...stride(0.1), up: -0.2, chest: [0.2, -0.4, 0], head: [0, 0.3, 0], 'handR>': [-5, 24, 14], 'staff@': [0, 1, 0], flow: 0.2 }, 'io'], [-0.2, { let: -1, ...stride(0.1), up: -0.28, turn: -0.4, chest: [0.24, -0.5, 0], head: [0, 0.4, 0], 'handR>': [-5, 23, 14], 'staff@': [0, 1, 0], flow: 0.4, sq: 0.1 }, 'out'],
      [-0.1, { let: -1, free: 1, up: 0.36, turn: -0.4, chest: [0.1, -0.3, 0], 'handR>': [-5, 30, 13], 'staff@': [0, 1, 0], flow: 0.7, foot0: [0.1, 0.1, 0.2, 0.4], foot1: [0, 0.1, -0.1, 0.6] }, 'in'],
      [0.02, { let: -1, free: 1, up: 0.76, spin: PI * 1.2, roll: 1.05, turn: 0, chest: [-0.1, 0, 0.1], head: [0, -0.3, -0.5], 'handR>': [-5, 34, 13], 'staff@': [0, 1, 0], flow: 1, foot0: [0.1, 0.3, 0.44, -0.2], foot1: [0.2, 0.1, -0.24, 0.6], jaw: [0.6, 0, 0] }, 'in'],
      [0.46, { let: -1, free: 1, up: 0.72, spin: TAU * 2, roll: 1, chest: [-0.1, 0, 0.1], head: [0, -0.3, -0.5], 'handR>': [-5, 34, 13], 'staff@': [0, 1, 0], flow: 1, foot0: [0.1, 0.3, 0.44, -0.2], foot1: [0.2, 0.1, -0.24, 0.6], jaw: [0.6, 0, 0] }, 'lin'],
      [0.66, { free: 1, up: -0.06, spin: TAU * 2, roll: 0.1, chest: [0.2, 0, 0], 'handL>': [13, 13, 11], 'handR>': [-12, 24, 12], 'staff@': [0, 1, 0], foot0: [0.1, 0, 0.1, 0], foot1: [-0.1, 0, 0, 0] }, 'io'], [1.1, null, 'io'],
    ],
  },
  // The end of it in the floor, and over; and it is not his feet he means to land on you with.
  cloudvault: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.7, { let: -1, ...stride(-0.24), up: -0.16, fwd: -0.24, pitch: 0.1, chest: [0.2, 0, 0], head: [-0.2, 0, 0], 'handR>': [-5, 24, 15], 'staff@': [0, -0.3, 1] }, 'io'], [-0.56, { let: -1, ...stride(-0.24), up: -0.2, fwd: -0.3, pitch: 0.1, chest: [0.24, 0, 0], head: [-0.2, 0, 0], 'handR>': [-5, 24, 15], 'staff@': [0, -0.34, 1] }],
      [-0.34, { let: -1, free: 1, up: 0.9, gone: 0.34, pitch: 0.5, chest: [0.1, 0, 0], head: [-0.4, 0, 0], 'handR>': [-5, 22, 17], 'staff@': [0, -1, 0.34], foot0: [0.1, 0.3, -0.4, 0.8], foot1: [-0.1, 0.2, -0.5, 0.9] }, 'out'], [-0.16, { let: -1, free: 1, up: 1.7, gone: 0.74, pitch: -0.3, chest: [-0.34, 0, 0], head: [0.3, 0, 0], 'handR>': [-4, 44, 0], 'staff@': [0, 0.5, -1], foot0: [0.1, 0.4, 0.3, 0.3], foot1: [-0.1, 0.3, 0.1, 0.3], jaw: [0.5, 0, 0] }, 'io'],
      [0.01, { let: -1, free: 1, up: -0.06, gone: 1, pitch: 0.28, chest: [0.4, 0, 0], head: [-0.5, 0, 0], 'handR>': [-4, 23.5, 16], 'staff@': [0, 0.02, 1], foot0: [0.14, 0, 0.3, 0], foot1: [-0.14, 0, -0.2, 0.4], jaw: [0.7, 0, 0], sq: 0.14 }, 'in'], [0.14, { let: -1, free: 1, up: -0.1, gone: 1, pitch: 0.28, chest: [0.42, 0, 0], head: [-0.5, 0, 0], 'handR>': [-4, 23.5, 16], 'staff@': [0, 0.02, 1], foot0: [0.14, 0, 0.3, 0], foot1: [-0.14, 0, -0.2, 0.4], jaw: [0.5, 0, 0], sq: 0.2, shake: 0.016 }, 'out'], [0.44, { gone: 1, ...stride(0.14), up: -0.1, chest: [0.2, 0, 0], 'handL>': [13, 13, 11], 'handR>': [-12, 22, 12], ...UPRIGHT }, 'io'], [1, null, 'io'],
    ],
  },
  // He has been saving these.
  peachtoss: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.96, { up: -0.1, chest: [0.16, 0.2, 0], head: [0.24, 0.3, 0], 'handL>': [9, 10, 6], 'handR>': [-12, 21, 12], ...UPRIGHT }, 'io'], [-0.7, { up: 0.02, chest: [-0.06, 0.1, 0], head: [-0.1, 0, 0], 'handL>': [8, 30, 16], 'peach~': 1, 'handR>': [-12, 21, 12], ...UPRIGHT, jaw: [0.3, 0, 0] }, 'io'],
      [-0.44, { up: 0.02, pitch: -0.16, chest: [-0.3, 0.44, 0], head: [-0.1, -0.3, 0], 'handL>': [18, 37, -8], 'peach~': 1, 'handR>': [-12, 21, 12], ...UPRIGHT, foot1: [0, 0.16, 0.2, 0], jaw: [0.3, 0, 0] }, 'io'], [-0.3, { up: 0.04, pitch: 0.1, chest: [0.2, -0.34, 0], head: [-0.2, 0.2, 0], 'handL>': [8, 41, 16], 'peach~': -1, 'handR>': [-12, 21, 12], ...UPRIGHT, jaw: [0.7, 0, 0] }, 'in'],
      [0.02, { up: -0.14, pitch: 0.16, chest: [0.3, -0.4, 0], head: [-0.4, 0.3, 0], 'handL>': [3, 24, 19], 'handR>': [-12, 21, 12], ...UPRIGHT, jaw: [0.6, 0, 0] }, 'out'], ...[0.14, 0.26, 0.38, 0.5].map((t, i) => [t, { up: i % 2 ? -0.06 : -0.12, chest: [0.16, -0.2, 0], head: [-0.3, 0.1, i % 2 ? 0.1 : -0.1], 'handL>': [6, 21, 14], 'handR>': [-12, 21, 12], ...UPRIGHT, jaw: [i % 2 ? 0.2 : 0.7, 0, 0] }, 'io']), [1.05, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      KIT.spots('peachtoss', w.x, w.z, w.yaw).forEach((q, n) => {
        const t = (s + 0.34 - n * 0.02) / 0.36;
        if (t < 0 || t > 1.02) return;
        const k = min(1, t);
        const from = spot(w.x, w.z, w.yaw, 1.6, 0.9);
        put(`p${n}`, STONEFRUIT, from[0] + (q.x - from[0]) * k, m.y + 4.6 * (1 - k) + 0.6 + sin(PI * k) * 5, from[1] + (q.z - from[1]) * k, { rx: k * 9 + n, ry: n, s: min(1, 0.4 + k * 2) });
      });
    },
  },
  // First the one fist and then the other on his chest, to see who is listening, and then both of them on the floor.
  knucklequake: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.74, { let: 1, up: 0.16, pitch: -0.3, chest: [-0.24, 0.1, 0], head: [-0.1, 0, 0], 'handL>': [4, 27, 13], 'handR>': [-16, 28, 9], 'staff@': [-1, 0.3, -0.2], jaw: [0.6, 0, 0] }, 'io'], [-0.54, { let: 1, up: 0.18, pitch: -0.34, chest: [-0.24, -0.1, 0], head: [-0.14, 0, 0], 'handL>': [15, 29, 9], 'handR>': [-5, 27, 14], 'staff@': [-1, 0.3, -0.2], jaw: [0.7, 0, 0], shake: 0.01 }, 'io'],
      [-0.2, { let: 1, up: 0.3, pitch: -0.44, chest: [-0.34, 0, 0], head: [0, 0, 0], 'handL>': [8, 47, 3], 'handR>': [-8, 47, 3], 'staff@': [-1, 0.2, -0.3], jaw: [0.5, 0, 0] }, 'out'], [0, { let: 1, up: -0.12, fwd: 0.24, pitch: 0.34, chest: [0.42, 0, 0], head: [-0.6, 0, 0], 'handL>': [8, 24.5, 16], 'handR>': [-8, 24.5, 16], 'staff@': [-1, 0.16, 0.1], jaw: [0.8, 0, 0], foot0: [0.1, 0, -0.2, 0.2], foot1: [-0.1, 0, -0.2, 0.2] }, 'in'],
      [0.14, { let: 1, up: -0.14, fwd: 0.24, pitch: 0.34, chest: [0.44, 0, 0], head: [-0.6, 0, 0], 'handL>': [8, 24.5, 16], 'handR>': [-8, 24.5, 16], 'staff@': [-1, 0.16, 0.1], jaw: [0.7, 0, 0], shake: 0.02, foot0: [0.1, 0, -0.2, 0.2], foot1: [-0.1, 0, -0.2, 0.2] }], [0.5, { let: 1, up: -0.1, pitch: 0.16, chest: [0.2, 0, 0], 'handL>': [11, 17, 15], 'handR>': [-13, 22, 13], 'staff@': [-0.9, 0.5, 0.3] }, 'io'], [1.05, null, 'io'],
    ],
  },
};
const habits = [
  ['has a peach', [[0.3, null], [0.8, { 'handL>': [9, 10, 6], head: [0.24, 0.3, 0], chest: [0.1, 0.2, 0] }, 'io'], [1.3, { 'handL>': [4, 33, 19], 'peach~': 1, head: [-0.1, 0, 0], jaw: [0.5, 0, 0] }, 'io'], ...[1.6, 1.8, 2, 2.2, 2.4, 2.6].map((t, i) => [t, { 'handL>': [3.4, i % 2 ? 31 : 32.4, 18.4], 'peach~': 1 - i * 0.14, head: [0.1, 0, 0], jaw: [i % 2 ? 0.4 : 0.05, 0, 0] }, 'io']), [3, { 'handL>': [14, 33, 12], 'peach~': -1, head: [-0.14, 0.3, 0] }, 'io'], [3.8, null, 'io']]],
  ['scratches where he cannot reach', [[0.3, null], [1, { let: 1, 'handR>': [-9, 39, 2], 'staff@': [0.44, -1, -0.5], chest: [0.1, 0, 0.1], head: [0.1, 0, 0.3], up: -0.06 }, 'io'], ...[1.3, 1.5, 1.7, 1.9, 2.1, 2.3].map((t, i) => [t, { let: 1, 'handR>': [-9, i % 2 ? 36 : 41, 2], 'staff@': [0.44, -1, -0.5], chest: [0.1, 0, i % 2 ? 0.16 : 0.04], head: [0.1, 0, 0.3], jaw: [0.2, 0, 0], up: -0.06 }, 'io']), [3.1, null, 'io']]],
  // With one eye.
  ['drops off', [[0.3, null], [1.4, { let: -1, 'handR>': [-3, 23, 17], ...UPRIGHT, chest: [0.16, 0, 0], head: [0.44, 0.1, 0.16], up: -0.08 }, 'io'], [2.8, { let: -1, 'handR>': [-3, 23, 17], ...UPRIGHT, chest: [0.22, 0, 0.06], head: [0.66, 0.1, 0.24], up: -0.14, roll: 0.06 }, 'io'], [3, { let: -1, 'handR>': [-3, 23, 17], ...UPRIGHT, chest: [0, 0, 0], head: [-0.3, 0, 0], up: 0.02 }, 'snap'], [3.3, { let: -1, 'handR>': [-3, 23, 17], ...UPRIGHT, head: [-0.1, 0.5, 0] }, 'io'], [3.7, { let: -1, 'handR>': [-3, 23, 17], ...UPRIGHT, head: [-0.1, -0.5, 0] }, 'io'], [4.3, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.7, joints, pieces, paint, bounds: [-26, 26, -1, 52, -16, 40],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2, toe: 7, heel: 2.8 }],
  feet: { lift: 0.24 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 5.4, pole: [1, -0.5, -0.6] }],
  grips: [{ arm: 'armL', fore: 'foreL', hand: 'handL', on: 'staff', at: [0, -1.4, 6.4], pole: [1, -0.4, -0.2], turn: false }],
  chains: [
    { joints: ['beard1', 'beard2'], sway: 0.07, trail: 0.24, weight: 0.8, lag: 0.7, stiff: 40, damp: 4 }, { joints: ['browL'], axis: 'z', sway: 0.06, stiff: 50, damp: 4 }, { joints: ['browR'], axis: 'z', sway: 0.06, stiff: 50, damp: 4 },
    { joints: ['cape'], sway: 0.05, trail: -0.16, weight: 0.4, stiff: 50 }, { joints: ['belt'], sway: 0.1, trail: 0.2, weight: 0.8 }, { joints: ['fruitL'], axis: 'z', sway: 0.12, trail: 0.1, weight: 0.8, stiff: 44, damp: 3 }, { joints: ['fruitR'], axis: 'z', sway: 0.12, trail: 0.1, weight: 0.8, stiff: 44, damp: 3 },
  ],
  gait: { sway: 1.6, bob: 1.4, roll: 1.5, lean: 0.6 },
  neck: [['chest', 0.2], ['head', 0.8]],
  stand: { let: 1, 'handR>': [-14, 22.6, 13], ...UPRIGHT, 'handL>': [13.4, 6.6, 10], head: [0.04, 0, 0.06] },
  going: { 'handL>': [12.6, 7, 12] },
  hunt: { up: -0.1, pitch: 0.12, chest: [0.08, 0, 0], head: [-0.2, 0, 0], 'handR>': [-15, 17, 5], 'staff@': [-0.16, 0.3, 1], 'handL>': [12, 9, 14], jaw: [0.14, 0, 0], ...stride(0.1) },
  moves, habits,
  tick(m, dt, k) {
    // A staff that comes to the floor goes up through his hand and not down through the hall.
    const [low, top] = [placeOf(m, SPEC, 'staff', [0, -2, -21.6]), placeOf(m, SPEC, 'staff', [0, -1, 25])];
    const [deep, tall] = [m.y + 0.06 - min(low.y, top.y), abs(top.y - low.y) / low.distanceTo(top)];
    if (deep > 0 && tall > 0.3) k.p.staff.translateZ((Math.sign(top.y - low.y) * deep * SPEC.U * 46.6) / (tall * low.distanceTo(top)));
    // And while he goes round it, it is the staff that stays where it is.
    const by = k.atk === 'staffwheel' ? k.v('flow') : 0;
    if (!(by > 0.01)) return;
    const o = k.p.hips;
    m.model.root.updateMatrixWorld(true);
    const at = m.model.root.worldToLocal(placeOf(m, SPEC, 'staff'));
    o.position.x -= at.x * by;
    o.position.z -= at.z * by;
  },
  dies: {
    gone: 3.2, falls: 1.5,
    rows: [
      [0, { let: 1, ...UPRIGHT, 'handR>': [-14, 23, 13] }], [0.3, { let: 1, pitch: -0.24, chest: [-0.2, 0.2, 0], head: [-0.3, 0, 0], jaw: [0.6, 0, 0], 'handR>': [-14, 24, 13], ...UPRIGHT, 'handL>': [15, 30, 8] }, 'out'], [0.8, { let: -1, up: -0.1, pitch: 0.1, chest: [0.3, 0, 0], head: [0.2, 0, 0], 'handR>': [-5, 25, 16], ...UPRIGHT, roll: 0.06 }, 'io'],
      // He lets himself down by it, a hand at a time, and gets comfortable.
      [1.5, { let: -1, up: -0.42, free: 1, pitch: -0.1, chest: [0.26, 0, 0], head: [0.2, 0, 0.1], 'handR>': [-3, 25, 16], ...UPRIGHT, foot0: [-0.24, 0.05, 0.4, 0], foot1: [0.24, 0.05, 0.4, 0] }, 'io'], [2, { let: -1, up: -0.44, free: 1, pitch: -0.06, chest: [0.4, 0, 0.06], head: [0.1, 0.3, 0.1], jaw: [0.3, 0, 0], 'handR>': [-3, 26, 16], ...UPRIGHT, foot0: [-0.24, 0.05, 0.4, 0], foot1: [0.24, 0.05, 0.4, 0] }, 'io'], [2.9, { let: -1, up: -0.46, free: 1, pitch: 0, chest: [0.6, 0, 0.1], head: [0.66, 0.1, 0.2], 'handR>': [-3, 27, 15], ...UPRIGHT, foot0: [-0.24, 0.05, 0.4, 0], foot1: [0.24, 0.05, 0.4, 0], glow: -0.1 }, 'io'],
    ],
    then(m, u) { if (u > 1) for (const { R } of monsterEvents(m, 'petals', 26)) scatter(m.game, m.x + (R() - 0.5) * 7, m.y + 4 + R() * 3, m.z + (R() - 0.5) * 7, [L.hue, L.hi, 0xf0b696], 1, 0.9, 0.14, 2.4, 1.3, 0); },
  },
  strikers: [['staff', 'claw']],
};

/** One to throw: the best of them, and as hard as its name. */
const STONEFRUIT = prop(0.14, 1.8, [-8, 8, -8, 8, -7, 7], () => fruit(0, 0, 0, 4.6), { peach: paint.peach, leaf: plain(JADE_R, 0.14) });

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const petals = (g, x, y, z, n, speed = 3) => scatter(g, x, y, z, [L.hue, L.hi, 0xf0b696], n, speed, 0.13, 1.7, 1.6, 2.4);
/** Something coming up through the floor that was only ever going to be a tree. */
const sprout = (g, x, y, z, h) => { g.vfx.prism?.(x, y, z, { w: 0.34, h, color: 0x6e4830, core: 0x4e3120, rise: 0.07, hold: 0.2, fall: 0.3, taper: 0.4 }); petals(g, x, y + h * 0.9, z, 7, 2.6); };
export default puppetBoss('peachstone', SPEC, {
  look: L, rageText: 'He puts his teeth in!', height: 2.5, flare: [0.5, 0.3, 0.3], head: { up: 1.2, fwd: 1 },
  tones: { staffdrop: [130, 0.6, 'triangle'], staffwheel: [260, 0.8, 'triangle'], cloudvault: [380, 0.8, 'sine'], peachtoss: [560, 0.6, 'triangle'], knucklequake: [90, 0.9, 'sawtooth'] },
  live(m, i) { for (const { R } of monsterEvents(m, 'sheds', i.hit === 'staffwheel' ? 30 : i.wind || i.hit ? 6 : 1)) { const p = placeOf(m, SPEC, 'staff', [0, 2, 24]); scatter(m.game, p.x, p.y, p.z, [L.hue, L.hi], 1, 0.8 + R(), 0.12, 2, 1.2, 0.3); } },
  strikes: {
    staffdrop(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, EARTH, x, y, z, yaw, 1.5, s.l, s.w, { secs: 0.2, k: 0.9 });
      for (let n = 0; n < 7; n++) later(g, 0.026 * n, () => { const [px, pz] = spot(x, z, yaw, 3 + n * 2.2, n % 2 ? 0.8 : -0.8); sprout(g, px, y, pz, 1.2 + 0.24 * n); });
      const [px, pz] = spot(x, z, yaw, 4.6);
      boom(g, L, px, y, pz, 2.4, { k: 0.8 });
      thud(g, 46, 150, 0.34);
      sfx(300, 0.24, 'square', 0.08, -200);
      shake(0.75);
    },
    staffwheel(m, { g, s, x, y, z, yaw, sfx, shake }) {
      [0, 1, 2].forEach((n) => later(g, 0.13 * n, () => { edge(g, n % 2 ? GILT : L, x, y + 2.3 - n * 0.6, z, yaw + n * 2.1, s.r * (0.98 - n * 0.1), { sweep: 5.8, thick: 2, life: 0.34 }); sfx(330 + n * 90, 0.24, 'triangle', 0.12, -120); }));
      for (let n = 0; n < 12; n++) later(g, 0.03 * n, () => { const [px, pz] = spot(x, z, yaw + n * 1.05, s.r * 0.74); boom(g, n % 2 ? L : EARTH, px, y, pz, 1.8, { k: 0.4, crack: n % 3 === 0, light: 0 }); petals(g, px, y + 1.2, pz, 4, 5); });
      boom(g, EARTH, x, y, z, 1.6, { k: 0.7, light: 0 });
      thud(g, 70, 340, 0.2);
      shake(0.6);
    },
    cloudvault(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, EARTH, q.x, q.y, q.z, q.r, { k: 1.15 });
      hoop(g, L, q.x, q.y, q.z, 1, q.r, { secs: 0.16, n: 10, k: 0.6, heave: false });
      for (let n = 0; n < 6; n++) { const [px, pz] = spot(q.x, q.z, yaw + (n / 6) * TAU, q.r * 0.62); later(g, 0.03 + 0.02 * n, () => sprout(g, px, q.y, pz, 1.8)); }
      for (const a of [-0.6, 0, 0.6]) g.vfx.plume(q.x, q.y + 0.3, q.z, { color: [GIDRA_LOOKS.cloud.hi, GIDRA_LOOKS.cloud.hue], count: 5, spread: 1, out: 1, up: 1, size: 1.3, life: 1, grow: 2, alpha: 0.5, dir: { x: sin(yaw + a) * 6, z: cos(yaw + a) * 6 } });
      thud(g, 40, 130, 0.36);
      sfx(620, 0.4, 'triangle', 0.1, -460);
      shake(0.85);
    },
    peachtoss(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('peachtoss', x, z, yaw).forEach((q, n) => later(g, 0.02 + 0.02 * n, () => { boom(g, L, q.x, y, q.z, s.r, { k: 0.75, light: n % 2 ? 0 : 3 }); scatter(g, q.x, y + 0.7, q.z, [0xd88a68, 0xf0b696, 0xb05e44], 12, 5, 0.16, 0.9, 11, 4); petals(g, q.x, y + 1, q.z, 7); sprout(g, q.x, y, q.z, 1.5); sfx(460 + (n * 97) % 260, 0.14, 'square', 0.06, -260); }));
      shake(0.55);
    },
    knucklequake(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      const [cx, cz] = spot(x, z, yaw, 2.6);
      boom(g, EARTH, cx, y, cz, 3, { k: 1 });
      lines.forEach((a, n) => { lane(g, EARTH, x, y, z, a, 2, s.l, s.w, { secs: 0.3, k: 0.85, streak: false }); for (let j = 1; j < 6; j++) later(g, 0.045 * j, () => { const [px, pz] = spot(x, z, a, 1.5 + j * 2.9, (j % 2 ? 0.5 : -0.5) * (n % 2 ? 1 : -1)); boom(g, EARTH, px, y, pz, 1.7, { k: 0.5, crack: false, light: 0 }); if (j % 2) petals(g, px, y + 0.6, pz, 4); }); });
      thud(g, 32, 90, 0.42);
      later(g, 0.09, () => thud(g, 40, 120, 0.24));
      chime(g, 330, 0.06, 2);
      sfx(120, 0.5, 'sawtooth', 0.12, -60);
      shake(0.95);
    },
  },
});
