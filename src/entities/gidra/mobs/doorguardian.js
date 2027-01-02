import { ell, hoop as band, loft, path, slab } from '../../giantForm.js';
import { boom, edge, hoop, thud } from '../../grand/looks.js';
import { blade } from '../carve.js';
import { curl, curled, hanging, hollow } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BRONZE, GOLD, INK_R, JADE_R, LACQUER, LAMP_L, cloth, glowing, lit, metal, over, plain, toneAt, vnoise } from '../paint.js';
import { puppetMob } from '../puppet.js';

/**
 * The Door Guardian. There were two painted on every door in the place, to frighten off whatever might come in by it, and on the day that something did, they got down. He
 * is mostly wood, and has been done over in red every new year since; where it has come off you can see all the other years.
 */
const [L, GILT] = [GIDRA_LOOKS.lacquer, GIDRA_LOOKS.gold];
const { abs, max, sin } = Math;
const SKIN_R = [0x2c0c08, 0x50180e, 0x762a18, 0x9a4226, 0xba603c, 0xd6865c];
const WOODS = [0x1c120a, 0x36241a, 0x543c2a, 0x76583e, 0x987656, 0xbc9a76];
const TIGER = [0x3a1c08, 0x66360e, 0x945416, 0xb87424, 0xd2963e, 0xe8bc70];
const sides = (f) => [1, -1].flatMap(f);
const HAND = [14, 15, 4];
const joints = {
  hips: [null, [0, 17, 0]],
  chest: ['hips', [0, 22, 0]],
  head: ['chest', [0, 35, 2.4]], jaw: ['head', [0, 36.4, 5]],
  'arm*': ['chest', [9, 31.6, 0.4]], 'fore*': ['arm*', [13, 23.6, 0.2]], 'hand*': ['fore*', HAND], 'mace*': ['hand*', HAND],
  'thigh*': ['hips', [5, 16, 0]], 'shin*': ['thigh*', [6.4, 9.4, 1.2]], 'foot*': ['shin*', [6.8, 2.2, 0]],
  tabF: ['hips', [0, 16.6, 7.4]], tabB: ['hips', [0, 16.6, -6.4]], 'tab*': ['hips', [6.8, 16.6, 0]],
  'rib1*': ['chest', [7.4, 34, -3]], 'rib2*': ['rib1*', [15, 39, -5]], 'rib3*': ['rib2*', [18.6, 31, -7.6]],
};
const skirt = (half0, half1) => hollow('tiger', 'y', [[6.6, 0, 0, 11, 10.6, 9.6], [12, 0, 0, 9.6, 9.4, 8.2], [17, 0, 0, 8, 7.6, 6.6], [18.6, 0, 0, 7, 6.4, 5.6]], 0.9, (x, y, z) => max(half0(x, z), half1(x, z), 7 + 1.2 * abs(sin(x * 0.9 + z * 0.9)) - y, y - 17.4));
const [mx, my, mz] = [HAND[0], HAND[1] - 1.1, HAND[2]];
const pieces = {
  hips: [loft('skin', 'y', [[12.6, 0, 0, 4, 4, 4], [15, 0, 0, 7.2, 6.8, 6], [20, 0, 0.4, 7.8, 7.6, 6.2], [24, 0, 0.4, 6.6, 6, 5]]), band('sash', [0, 17, 0.2], 7.9, 1.2, 'y', { h: 1.8, sq: 0.92 }), ell('gold', [0, 17, 7.8], [3, 2.4, 1.1], { hard: true }), ...sides((s) => [ell('eye', [1.1 * s, 17.8, 8.7], [0.6, 0.5, 0.4], { hard: true }), path('tooth', [[1.3 * s, 16.2, 8.6], [1.4 * s, 14.6, 8.9]], 0.5, 0.16, { hard: true })]), slab('dark', [0, 16.2, 8.6], [1.7, 0.5, 0.4], 0.2)],
  chest: [
    // The belly is the best of him, and he leads with it.
    ell('skin', [0, 22.6, 2.4], [8, 6.6, 6.8]), loft('skin', 'y', [[20, 0, 0, 7, 6, 5.4], [25, 0, 0.4, 7.8, 6.4, 5.6], [29.6, 0, 0.2, 8.8, 6, 5.6], [33, 0, 0, 7.4, 4.6, 5], [35, 0, 0.4, 4, 3.4, 3.4]]), ...sides((s) => ell('skin', [3.7 * s, 29, 4.4], [3.8, 3, 2.4])), ell('navel', [0, 21.6, 9.1], [0.7, 0.9, 0.6], { hard: true }),
    path('sash', [[-7.6, 32, 2.6], [-2, 28.6, 7.6], [4, 23.4, 9.2], [7.4, 18.8, 5.6]], 1.3, 1.5, { hard: true }), path('sash', [[7.4, 18.8, 5.6], [8, 22, -3], [0, 28, -6.2], [-7.6, 32, -2.6], [-7.8, 33, 0.4], [-7.6, 32, 2.6]], 1.5, 1.3, { hard: true }), band('gold', [0, 34.6, 1], 4.4, 0.9, 'y', { h: 0.9 }), ell('gold', [0, 33, 5.6], [1.5, 1.7, 0.7], { hard: true }), ell('gem', [0, 33, 6.3], [0.7, 0.8, 0.4], { hard: true }),
  ],
  head: { K: 1.5, shapes: [
    ell('face', [0, 40, 2.6], [5, 5.2, 4.8]), loft('face', 'y', [[36, 0, 3, 3.6, 3, 3], [38, 0, 3, 4.8, 3.8, 4], [41, 0, 3, 4.8, 3.6, 4]]), ell('face', [0, 39.4, 7.3], [1.7, 1.3, 1.4]), ...sides((s) => [ell('face', [1.5 * s, 39.1, 7], [0.9, 0.9, 0.9]), ell('face', [3.3 * s, 38.9, 5.6], [1.6, 1.5, 1.5]),
      // Eyes like a pair of lamps, and brows that somebody enjoyed doing.
      ell('white', [2.5 * s, 41.2, 6.5], [1.9, 1.75, 1.5], { hard: true }), ell('eye', [2.3 * s, 41.1, 7.7], [0.8, 0.85, 0.7], { hard: true }), path('ink', [[0.9 * s, 42.7, 7.6], [2.6 * s, 44, 7.4], [5 * s, 44.6, 5.2], [6.6 * s, 46.2, 3.4]], 0.85, 0.5, { hard: true }), path('ink', [[0.8 * s, 38, 8], [2.8 * s, 37.4, 7.6], [4.8 * s, 37.8, 6.4], [6.6 * s, 39.8, 5]], 0.75, 0.5, { hard: true }), ell('face', [5.2 * s, 40, 2], [0.8, 2, 1.4]), path('tooth', [[2.1 * s, 36.6, 7.4], [2.3 * s, 34.4, 8]], 0.7, 0.4, { hard: true })]),
    slab('dark', [0, 36.5, 6.2], [2.7, 1, 1.2], 0.3), slab('tooth', [0, 37, 7.2], [1.5, 0.45, 0.4], 0.1), ...sides((s) => [[1.6, 42.8, 0.4], [3.6, 40.6, -2.6]].map(([x, y, z]) => curl('hair', [x * s, y + 2, z - 1.4], 2.6, [s, 0.5, -0.4], { turns: 1.5, hand: s }))),
    // The hat of a general in heaven, which is where he is supposed to have been one.
    band('gold', [0, 45.2, 2.2], 4.6, 0.8, 'y', { h: 1.2 }), loft('red', 'y', [[44, 0, 2, 4.2, 4.2, 4.2], [47, 0, 1.6, 3.6, 3.4, 3.6], [50, 0, 1, 2.2, 2, 2.2]]), ...[-2, -1, 0, 1, 2].map((i) => blade('gold', [i * 1.7, 44.8, 6.6 - abs(i) * 0.7], [i * 2.3, 50.4 - abs(i) * 1.3, 6.4 - abs(i) * 0.9], 1.2, 0.5, [i * 0.2, 0, 1], { at: 0.4 })), ell('gem', [0, 46.6, 7], [0.8, 1, 0.5], { hard: true }), ell('gold', [0, 51, 0.9], 1.2, { hard: true }), ...sides((s) => blade('gold', [4 * s, 45.6, 1.6], [9.4 * s, 51, -0.4], 1.8, 0.6, [0, 0.2, 1], { at: 0.4 })),
  ] },
  jaw: [loft('face', 'y', [[33.2, 0, 4.6, 1.4, 1.2, 1.2], [34.6, 0, 4.8, 3, 2, 2.4], [36, 0, 4.6, 3.4, 2, 2.6]]), ...[-1.9, -0.9, 0, 0.9, 1.9].map((x, i) => path('ink', [[x, 34.6, 6], [x * 1.3, 32, 7.2 - abs(x) * 0.3], [x * 1.1, 28.6 + abs(i - 2), 7.4]], 0.9, 0.2, { hard: true }))],
  'arm*': [path('skin', [[8.6, 31.6, 0.4], [11.2, 28, 0.2], [13, 23.6, 0.2]], 4, 2.9), ell('gold', [10, 33, 0], [4, 2.2, 4], { rot: [0, 0, -0.5], hard: true }), curl('boss', [11.4, 32.8, 2.4], 2, [0.6, 0.4, 0.8], { turns: 1.5 }), band('gold', [12.2, 26, 0.2], 3.2, 0.6, 'y')],
  'fore*': [path('skin', [[13, 23.6, 0.2], [13.6, 19.6, 1.6], HAND], 3.1, 2), loft('red', 'y', [[16.4, 14, 3.6, 2.2, 2.2, 2.2], [19, 13.7, 2, 2.8, 2.8, 2.6], [21, 13.5, 1.2, 2.8, 2.8, 2.6]]), ...[16.4, 21.2].map((y) => band('gold', [y < 18 ? 14 : 13.4, y, y < 18 ? 3.6 : 1], y < 18 ? 2.4 : 3, 0.5, 'y'))],
  'hand*': [slab('skin', [14, 14.2, 4], [1.9, 1.9, 2.2], 1), ...[-1.4, -0.3, 0.8, 1.8].map((d) => path('skin', [[14.9, 13.5, 4 + d], [14.2, 12, 4 + d], [12.8, 12.6, 4 + d]], 0.72, 0.6))],
  // Melons, the armourers call them. Nobody has ever been hit by one and said so.
  'mace*': { bounds: [mx - 6, mx + 6, my - 6, my + 6, mz - 9, mz + 23], shapes: [path('grip', [[mx, my, mz - 6], [mx, my, mz + 11]], 0.95, 0.95, { hard: true }), ell('gold', [mx, my, mz - 7], 1.5, { hard: true }), ...[3.4, 9].map((z) => band('gold', [mx, my, mz + z], 1.1, 0.5, 'z')), ell('bronze', [mx, my, mz + 15.4], [3.9, 3.9, 4.6], { hard: true }), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; const [u, v] = [Math.cos(a), sin(a)]; return path('bronze', [[mx + u * 1.4, my + v * 1.4, mz + 11], [mx + u * 4.1, my + v * 4.1, mz + 15.4], [mx + u * 1.2, my + v * 1.2, mz + 20]], 0.9, 0.8, { hard: true }); }), ell('gold', [mx, my, mz + 20.2], [1.1, 1.1, 1.5], { hard: true })] },
  'thigh*': [path('trouser', [[5, 16, 0], [6.4, 9.4, 1.2]], 4, 3.4)],
  'shin*': [path('trouser', [[6.4, 10, 1.2], [6.7, 6.4, 0.6]], 3.2, 2.5), loft('boot', 'y', [[2, 6.8, 0, 2.4, 2.4, 2.2], [5, 6.7, 0.4, 2.5, 2.5, 2.3], [7.6, 6.6, 0.8, 3, 2.9, 2.7], [8.4, 6.6, 0.8, 2.2, 2.1, 2]]), band('gold', [6.6, 7.6, 0.8], 3, 0.5, 'y')],
  'foot*': [loft('boot', 'z', [[-3, 6.8, 1.9, 1.7, 1.6, 1.6], [0, 6.8, 2.2, 2.7, 2.2, 1.9], [4, 7, 1.7, 2.8, 1.5, 1.4], [6.6, 7.1, 2, 2, 1.5, 1.4], [7.6, 7.1, 2.8, 1, 0.8, 0.8]]), slab('white', [6.9, 0.4, 1.8], [2.7, 0.4, 5], 0.3)],
  tabF: [hanging('sash', 17, 11.6, (k) => 2.2 + 0.6 * k, (k, x) => 8.2 + 2.2 * k + 0.3 * sin(x * 2 + k * 4), { thick: 0.5, hem: (x) => 0.06 * abs(x) })], tabB: { K: 1, shapes: [skirt((x, z) => z + 1 + abs(x) * 0.5, () => -9)] }, tabL: { at: [6.8, 16.6, 0], K: 1, shapes: [skirt((x, z) => 2.6 - x + max(0, -z) * 0.9, () => -9)] }, tabR: { at: [-6.8, 16.6, 0], K: 1, shapes: [skirt((x, z) => 2.6 + x + max(0, -z) * 0.9, () => -9)] },
  // Heaven has a wind of its own, and it goes about with him.
  'rib1*': [path('ribbon', [[4, 35.4, -4.4], [9.6, 39.6, -5.4], [15, 39, -5]], 1.3, 1.3, { hard: true })], 'rib2*': [path('ribbon', [[15, 39, -5], [18.8, 36, -5.6], [18.6, 31, -7.6]], 1.3, 1.2, { hard: true })], 'rib3*': [path('ribbon', [[18.6, 31, -7.6], [16.4, 25, -9], [18, 18.6, -9.4], [21, 15.6, -8.4]], 1.2, 0.4, { hard: true })],
};
/** Red, and where it has come off, the wood; and along the edge of that, the red of some other year. */
const painted = (ramp, more) => (q) => { const k = vnoise(q.x / 2.6, q.y / 3.4, q.z / 2.6, 41); if (k > 0.74) return toneAt(WOODS, lit(q, (vnoise(q.x * 1.3, q.y * 0.16, q.z * 1.3, 6) - 0.5) * 0.5)); return toneAt(ramp, lit(q, more + (k > 0.69 ? -0.24 : 0), { mottle: 0.05 })); };
const paint = {
  skin: painted(SKIN_R, 0), face: plain(SKIN_R, 0.06, { mottle: 0.1 }), navel: plain(INK_R, 0), sash: over((q) => abs(sin((q.x + q.y + q.z) * 0.9)) < 0.14, plain(GOLD, 0), cloth(JADE_R, 0.02)), ribbon: cloth(JADE_R, 0.14), gold: metal(GOLD, 0.06), boss: curled(GOLD, { inlay: LACQUER }), gem: glowing(LAMP_L, -0.1), eye: glowing(LAMP_L, 0.1), white: plain([0x6a665e, 0x8e897e, 0xaea89a, 0xc8c2b2, 0xdcd6c6, 0xf0ebdc], 0), ink: plain(INK_R, 0.02), hair: curled(INK_R, { more: 0.12 }), dark: plain(INK_R, -0.2), tooth: () => 0xe2d8b8,
  red: cloth(LACQUER, 0.06), tiger: (q) => (sin(q.y * 1.5 + sin(Math.atan2(q.x, q.z) * 5) * 1.5 + vnoise(q.x / 3, q.y / 2, q.z / 3, 8) * 4) > 0.62 ? plain(INK_R, 0) : plain(TIGER, 0, { mottle: 0.16 }))(q), trouser: cloth(INK_R, 0.16), boot: plain(INK_R, 0.06), grip: plain(LACQUER, -0.1), bronze: metal(BRONZE, 0.34),
};
/** Where the maces point when nobody has annoyed him: up, and a little out. */
const REST = { 'maceL@': [0.34, 1, 0.3], 'maceR@': [-0.5, 0.3, 1] };
const moves = {
  // The right one, all the way over.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.18, { chest: [-0.2, -0.6, 0], head: [0.06, 0.5, 0], 'handR>': [-12, 43, -3], 'maceR@': [0.1, 0.6, -1], 'handL>': [13, 24, 12], 'maceL@': [-0.5, 1, 0.3], foot1: [-0.04, 0, -0.2, 0], fwd: -0.12, up: 0.02, jaw: [0.2, 0, 0] }, 'io'], [0, { chest: [0.4, 0.4, 0], head: [-0.3, -0.3, 0], 'handR>': [-6, 26, 15], 'maceR@': [0.1, -0.34, 1], 'handL>': [16, 22, -5], 'maceL@': [0.5, 0.6, -0.7], foot0: [0.04, 0, 0.34, 0], foot1: [-0.06, 0, -0.2, 0], fwd: 0.24, up: -0.16, jaw: [0.5, 0, 0] }, 'in'],
      [0.16, { chest: [0.44, 0.44, 0], head: [-0.3, -0.3, 0], 'handR>': [-6, 25.4, 15], 'maceR@': [0.1, -0.35, 1], 'handL>': [16, 22, -5], 'maceL@': [0.5, 0.6, -0.7], foot0: [0.04, 0, 0.34, 0], foot1: [-0.06, 0, -0.2, 0], fwd: 0.25, up: -0.18, jaw: [0.4, 0, 0], shake: 0.01 }, 'out'], [0.66, null, 'io'],
    ],
  },
  // And both, from either side; and what was in between has had it.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.18, { chest: [-0.3, 0, 0], head: [0, 0, 0], 'hand*>': [22, 31, -2], 'maceL@': [1, 0.3, -0.6], 'maceR@': [-1, 0.3, -0.6], fwd: -0.2, up: 0.03, foot0: [0.06, 0.34, 0.2, -0.2], jaw: [0.6, 0, 0] }, 'io'], [0, { chest: [0.24, 0, 0], head: [-0.2, 0, 0], 'hand*>': [7.4, 25, 15], 'maceL@': [-0.36, 0, 1], 'maceR@': [0.36, 0, 1], fwd: 0.34, up: -0.16, foot0: [0.06, 0, 0.44, 0], foot1: [-0.06, 0, -0.2, 0], jaw: [0.2, 0, 0], shake: 0.012 }, 'in'],
      [0.12, { chest: [0.2, 0, 0], head: [-0.2, 0, 0], 'hand*>': [10, 26, 14], 'maceL@': [-0.1, 0.2, 1], 'maceR@': [0.1, 0.2, 1], fwd: 0.34, up: -0.16, foot0: [0.06, 0, 0.44, 0], foot1: [-0.06, 0, -0.2, 0], jaw: [0.5, 0, 0] }, 'out'], [0.66, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.17, joints, pieces, paint, bounds: [-24, 24, -1, 55, -14, 15],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.2, toe: 7, heel: 3 }], feet: { lift: 0.24 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 2.4, pole: [1, -0.6, -0.4] }],
  chains: [{ joints: ['tabF'], sway: 0.05, trail: 0.2, weight: 0.8 }, { joints: ['tabB'], sway: 0.03, trail: -0.16, weight: 0.5 }, ...['tabL', 'tabR'].map((id) => ({ joints: [id], axis: 'z', sway: 0.03, stiff: 90 })), ...['L', 'R'].map((s) => ({ joints: [`rib1${s}`, `rib2${s}`, `rib3${s}`], sway: 0.1, lift: 0.12, rate: s === 'L' ? 1.3 : 1.44, lag: 0.9, trail: -0.16, stiff: 30, damp: 4 }))],
  gait: { bob: 1.3, sway: 1.5, roll: 1.7 }, neck: [['chest', 0.2], ['head', 0.7]],
  stand: { ...REST, 'handL>': [14, 19, 7], 'handR>': [-15, 16.4, 4], foot0: [0.06, 0, 0.04, 0], foot1: [-0.06, 0, 0, 0] },
  hunt: { chest: [0.1, 0, 0], head: [-0.06, 0, 0], 'hand*>': [14, 22, 9], 'maceL@': [-0.2, 1, 0.5], 'maceR@': [0.2, 1, 0.5], foot0: [0.06, 0, 0.14, 0], foot1: [-0.06, 0, -0.1, 0], up: -0.08, jaw: [0.2, 0, 0] },
  moves,
  habits: [
    ['pats it', [[0.3, null], [0.8, { 'handL>': [8, 24, 11], 'maceL@': [-0.5, 1, 0.4], chest: [-0.12, 0, 0], head: [0.16, 0, 0] }, 'io'], ...[1.1, 1.3, 1.5, 1.7].map((t, i) => [t, { 'handL>': [i % 2 ? 8 : 7, 23.6, i % 2 ? 11.6 : 10.4], 'maceL@': [-0.5, 1, 0.4], chest: [-0.12, 0, 0], head: [0.16, 0, 0], jaw: [0.3, 0, 0] }, 'io']), [2.5, null, 'io']]],
    ['makes the face', [[0.3, null], [0.9, { chest: [0.24, 0, 0], head: [-0.3, 0.2, 0.14], jaw: [0.7, 0, 0], 'hand*>': [18, 26, 5], 'maceL@': [0.5, 1, 0], 'maceR@': [-0.5, 1, 0], glow: 0.8, up: -0.14 }, 'snap'], [2, { chest: [0.24, 0, 0], head: [-0.3, -0.2, -0.14], jaw: [0.76, 0, 0], 'hand*>': [18, 26, 5], 'maceL@': [0.5, 1, 0], 'maceR@': [-0.5, 1, 0], glow: 0.8, up: -0.14, shake: 0.005 }, 'io'], [2.7, null, 'io']]],
  ],
  dies: {
    gone: 1.9, falls: 0.84,
    rows: [
      [0, {}], [0.3, { chest: [-0.2, 0, 0], head: [-0.3, 0, 0], jaw: [0.7, 0, 0], 'hand*>': [19, 33, 4], 'maceL@': [1, 0.6, 0], 'maceR@': [-1, 0.6, 0], fwd: -0.1 }, 'out'],
      // Flat on his back, like the door.
      [0.84, { free: 1, up: -0.56, fwd: -0.5, pitch: -1.5, head: [0.2, 0, 0], jaw: [0.6, 0, 0], 'hand*>': [20, 27, -1], 'maceL@': [1, 0.4, 0.1], 'maceR@': [-1, 0.4, 0.1], 'feet*': [0.06, 0.5, 0.5, -1.2] }, 'in'], [1, { free: 1, up: -0.5, fwd: -0.5, pitch: -1.42, head: [0.3, 0, 0], jaw: [0.3, 0, 0], 'hand*>': [20, 28, 0], 'maceL@': [1, 0.4, 0.1], 'maceR@': [-1, 0.4, 0.1], 'feet*': [0.06, 0.6, 0.5, -1.2], shake: 0.02 }, 'out'], [1.2, { free: 1, up: -0.56, fwd: -0.5, pitch: -1.52, head: [0.1, 0.4, 0], jaw: [0.5, 0, 0], 'hand*>': [20, 27, -1], 'maceL@': [1, 0.4, 0.1], 'maceR@': [-1, 0.4, 0.1], 'feet*': [0.1, 0.44, 0.56, -1.2], glow: -0.1 }, 'in'],
    ],
    balls: [['chest', 0, 4, 0, 6], ['hips', 0, 0, 0, 6.4], ['head', 0, 5, 0, 5]],
  },
  strikers: [['mace*', 'claw']],
};
export default puppetMob('doorguardian', SPEC, {
  look: L, height: 2.6, reach: 2.6, tones: { bite: [110, 0.4, 'sawtooth', 0.12, -40], pounce: [140, 0.35, 'square', 0.09, 70] },
  land: {
    bite(m, { g, at, sfx }) { boom(g, GIDRA_LOOKS.tile, at.x, at.y, at.z, 2.4, { k: 0.75, light: 0 }); boom(g, GILT, at.x, at.y, at.z, 1.4, { k: 0.4, crack: false, light: 2 }); thud(g, 44, 140, 0.24); sfx?.(210, 0.3, 'square', 0.07, -120); },
    pounce(m, { g, at, sfx }) {
      for (const s of [1, -1]) edge(g, GILT, m.x, m.y + 2.3, m.z, m.yaw + 0.7 * s, 3.6, { sweep: 1.5, thick: 1, life: 0.2 });
      hoop(g, L, at.x, at.y, at.z, 0.4, 2.2, { secs: 0.1, n: 8, k: 0.5, heave: false }); g.vfx.ring(at.x, at.y + 2.4, at.z, { color: GILT.hi, r0: 0.2, r1: 2, life: 0.3, thick: 0.24 });
      // Bronze on bronze.
      sfx?.(392, 0.9, 'triangle', 0.14, -14); sfx?.(587, 0.6, 'sine', 0.08, -8); thud(g, 60, 240, 0.16);
    },
  },
});
