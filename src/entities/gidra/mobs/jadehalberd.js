import { ell, hoop as band, loft, path, slab } from '../../giantForm.js';
import { boom, edge, lane, thud } from '../../grand/looks.js';
import { blade } from '../carve.js';
import { hanging, hollow, laced } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, INK_R, JADE_L, JADE_R, LACQUER, SILK, cloth, glowing, metal, plain } from '../paint.js';
import { puppetMob } from '../puppet.js';

/**
 * The Jade Halberdier: of the court's own guard, eleven plates to a sleeve, and a mask, because a face might have an opinion. They stand so still that the gardeners hang
 * things on them.
 */
const L = GIDRA_LOOKS.jade;
const { abs, atan2, max, PI, sin } = Math;
const sides = (f) => [1, -1].flatMap(f);
const HAND = [9, 18.4, 2];
const joints = {
  hips: [null, [0, 20.4, 0]],
  chest: ['hips', [0, 24.4, 0]],
  head: ['chest', [0, 36.4, 0.4]],
  'arm*': ['chest', [6, 33.4, -0.2]], 'fore*': ['arm*', [8.4, 26, 0.2]], 'hand*': ['fore*', HAND],
  halberd: ['handR', [-HAND[0], HAND[1], HAND[2]]],
  'thigh*': ['hips', [2.8, 19.4, 0]], 'shin*': ['thigh*', [3.3, 11, 0.9]], 'foot*': ['shin*', [3.5, 2.2, -0.2]],
  tabF: ['hips', [0, 19.6, 3.6]], tabB: ['hips', [0, 19.6, -3.4]], 'tab*': ['hips', [3.8, 19.6, 0]],
  tail1: ['head', [0, 48.6, -0.6]], tail2: ['tail1', [0, 49.4, -5]], cape: ['chest', [0, 34, -3.4]],
};
/** One of the four skirts of it: `a` the middle of it, and `half` how far round it goes. */
const skirt = (a, half, y0) => hollow('lamel', 'y', [[y0, 0, 0, 7, 6.2, 6.2], [y0 + 5, 0, 0, 5.9, 5, 5], [20, 0, 0, 4.5, 3.7, 3.6], [21.4, 0, 0, 3.8, 3, 3]], 0.9, (x, y, z) => max((abs(((atan2(x, z) - a + PI * 3) % (PI * 2)) - PI) - half) * 5, y0 + 0.5 - y, y - 20.4));
const [hx, hy, hz] = [-HAND[0], HAND[1] - 0.8, HAND[2]];
const pieces = {
  hips: [loft('under', 'y', [[16.6, 0, 0, 2.6, 2.4, 2.4], [19, 0, 0, 4, 3.2, 3.2], [22, 0, 0, 3.9, 3, 3], [25, 0, 0, 3.2, 2.6, 2.6]]), band('sash', [0, 20.6, 0], 4.5, 0.8, 'y', { h: 1.3, sq: 0.82 }), slab('gold', [0, 20.6, 3.9], [1.3, 1.2, 0.5], 0.3)],
  chest: [
    loft('lamel', 'y', [[23, 0, 0, 3.4, 2.8, 2.7], [25.4, 0, 0.1, 4.2, 3.4, 3.1], [29.6, 0, 0.2, 5.5, 4.2, 3.8], [33, 0, 0, 5.8, 3.8, 3.8], [35, 0, -0.2, 3.6, 2.6, 2.8]]), slab('plate', [0, 30.4, 4], [2, 2.6, 0.7], 0.5), ell('gem', [0, 30.4, 4.8], [0.9, 1.2, 0.5], { hard: true }),
    ...sides((s) => path('sash', [[2.6 * s, 35, 2], [1.9 * s, 32.6, 4.2]], 0.5, 0.5, { hard: true })), path('silk', [[-2.7, 35.4, 0], [-1.6, 35, 2.6], [0, 34.4, 3.3], [1.6, 35, 2.6], [2.7, 35.4, 0], [0, 35.8, -2.8], [-2.7, 35.4, 0]], 0.95, 0.95),
  ],
  head: { K: 2.2, shapes: [
    // A very calm face, and holes in it.
    loft('mask', 'y', [[36, 0, 1, 1, 1.2, 1], [37.4, 0, 0.8, 1.9, 2.1, 2], [39.6, 0, 0.6, 2.5, 2.4, 2.4], [42, 0, 0.4, 2.5, 2.2, 2.4], [43, 0, 0.4, 2.2, 2, 2.2]]), ell('mask', [0, 39.2, 3.1], [0.45, 1.2, 0.6]), slab('lip', [0, 37.7, 2.9], [0.8, 0.24, 0.5], 0.1), ...sides((s) => [slab('dark', [1.1 * s, 40.1, 2.7], [0.85, 0.5, 0.5], 0.2), ell('eye', [1.1 * s, 40, 3], [0.7, 0.3, 0.4], { hard: true }), path('dark', [[0.5 * s, 41, 2.9], [1.4 * s, 41.4, 2.7], [2.2 * s, 41, 2.1]], 0.26, 0.2, { hard: true })]),
    loft('plate', 'y', [[41.8, 0, 0.1, 3.3, 3.2, 3.4], [43.6, 0, 0, 3.3, 3.1, 3.4], [45.8, 0, -0.3, 2.4, 2.3, 2.6], [47.2, 0, -0.5, 1, 1, 1]]), band('gold', [0, 42.2, 0.1], 3.5, 0.44, 'y', { h: 0.7 }), blade('gold', [0, 42.2, 3.4], [0, 47, 3.4], 1.5, 0.5, [0, 0, 1], { at: 0.45 }), ell('gold', [0, 48, -0.6], [0.75, 1.1, 0.75], { hard: true }),
    // The wings of office. They are not for anything.
    ...sides((s) => blade('plate', [2.8 * s, 43.4, -0.4], [8.6 * s, 47.6, -2], 1.7, 0.6, [0, 0.2, 1], { at: 0.5 })), hollow('lamel', 'y', [[36.2, 0, -0.5, 4.5, 4, 4.4], [39, 0, -0.3, 3.9, 3.5, 3.9], [42.4, 0, 0, 3.4, 3.2, 3.5]], 0.6, (x, y, z) => max(z - 0.5, 36.6 - y, y - 42.4)),
  ] },
  tail1: [path('tassel', [[0, 48.4, -0.6], [0, 50.6, -2.4], [0, 49.4, -5]], 0.7, 1, { hard: true })], tail2: [path('tassel', [[0, 49.6, -4.8], [0, 46.6, -7], [0, 41, -7.4]], 1.05, 0.3, { hard: true })],
  'arm*': [path('under', [[6, 33.4, -0.2], [8.4, 26, 0.2]], 1.9, 1.5), ...[0, 1, 2].map((i) => ell('plate', [7 + i * 0.75, 33.6 - i * 1.9, -0.2], [2.9 - i * 0.2, 1.7, 3.1 - i * 0.2], { rot: [0, 0, -0.5], hard: true }))],
  'fore*': [path('under', [[8.4, 26, 0.2], [9, 19, 1.8]], 1.5, 1.1), loft('lamel', 'y', [[19.6, 9, 1.7, 1.3, 1.3, 1.3], [22, 8.8, 1.1, 1.8, 1.8, 1.8], [25, 8.6, 0.4, 2, 2, 2], [26, 8.5, 0.3, 1.4, 1.4, 1.4]]), band('gold', [9, 19.9, 1.6], 1.45, 0.36, 'y')],
  'hand*': [slab('glove', [9, 17.9, 2], [1.1, 1.5, 1.5], 0.6), path('glove', [[8.2, 18.4, 3], [8, 17.2, 3]], 0.55, 0.45)],
  halberd: { bounds: [hx - 4, hx + 4, hy - 9, hy + 7, hz - 20, hz + 31], shapes: [
    path('pole', [[hx, hy, hz - 17], [hx, hy, hz + 19]], 0.62, 0.62, { hard: true }), ...[-16, -3, 9, 17.6].map((z) => band('gold', [hx, hy, hz + z], 0.72, 0.36, 'z')), blade('jade', [hx, hy, hz - 16.4], [hx, hy, hz - 19.6], 0.9, 0.7, [1, 0, 0]),
    // A point to keep people off, and a moon for those it does not.
    blade('jade', [hx, hy, hz + 18.6], [hx, hy, hz + 30], 1.5, 0.66, [1, 0, 0], { at: 0.3 }), path('jade', [[hx, hy - 3, hz + 16], [hx, hy - 6, hz + 19.4], [hx, hy - 6.4, hz + 23.4], [hx, hy - 4.6, hz + 27]], 1.05, 0.34, { hard: true }), ...[17.2, 21].map((z) => path('gold', [[hx, hy, hz + z], [hx, hy - 5.6, hz + z + 1]], 0.5, 0.44, { hard: true })), blade('jade', [hx, hy + 0.6, hz + 19.6], [hx, hy + 5, hz + 18.4], 0.95, 0.5, [1, 0, 0]), ell('tassel', [hx, hy - 1.8, hz + 15.4], [0.8, 1.7, 0.8], { hard: true }),
  ] },
  'thigh*': [path('under', [[2.8, 19.4, 0], [3.3, 11, 0.9]], 2.5, 1.9)],
  'shin*': [path('under', [[3.3, 11, 0.9], [3.5, 2.6, -0.2]], 1.7, 1.3), loft('plate', 'y', [[3, 3.5, 0, 1.6, 1.7, 1.4], [6, 3.5, 0.3, 1.9, 2.1, 1.6], [10, 3.4, 0.9, 1.9, 2.2, 1.5], [12, 3.3, 1.2, 1, 1.7, 0.8]]), ell('gold', [3.3, 10.9, 2.9], [0.8, 1, 0.5], { hard: true })],
  'foot*': [loft('boot', 'z', [[-2.2, 3.5, 1.5, 1.1, 1.2, 1.3], [0, 3.5, 1.7, 1.6, 1.5, 1.5], [3, 3.6, 1.2, 1.6, 1, 1], [4.6, 3.6, 1.3, 1.1, 0.9, 0.8]]), slab('pole', [3.55, 0.3, 1.1], [1.6, 0.3, 3.5], 0.2)],
  tabF: [hanging('silk', 20, 12, (k) => 1.7 + 0.5 * k, (k) => 4 + 1.9 * k, { thick: 0.4, hem: (x) => 0.05 * abs(x) })], tabB: [skirt(PI, 0.7, 10.4)], 'tab*': [skirt(PI / 2, 0.8, 11)],
  cape: [hanging('cape', 34.4, 20, (k) => 4 + 2.4 * k, (k, x) => -3.9 - 2.6 * k + 0.5 * k * sin(x * 1.5), { thick: 0.42, hem: (x) => 0.05 * abs(sin(x * 1.4)) })],
};
const paint = {
  lamel: laced(JADE_R, LACQUER, { u: (q) => atan2(abs(q.x) > 6 ? abs(q.x) - 8.6 : q.x, q.z) * 4, tall: 1.5, wide: 1.25, more: 0.02 }), plate: metal(JADE_R, 0.14), mask: plain([0x35463c, 0x5a7264, 0x86a08e, 0xaec4b0, 0xcddccb, 0xe6efe2], -0.1), lip: plain(LACQUER, 0.1), dark: plain(INK_R, -0.1), eye: glowing(JADE_L, 0.2), gem: glowing(JADE_L, -0.1), under: cloth(INK_R, 0.1), sash: cloth(LACQUER, 0), silk: cloth(LACQUER, 0.04), cape: cloth(LACQUER, -0.1),
  gold: metal(GOLD, 0.04), tassel: plain(SILK, -0.14, { mottle: 0.3, size: 0.6 }), glove: plain(INK_R, 0.06), boot: plain(INK_R, 0.12), pole: plain(LACQUER, -0.2), jade: metal(JADE_R, 0.3),
};
const UP = { 'halberd@': [0, 1, 0.04, 0] };
const moves = {
  // The moon of it, right across, from as far back as he can turn.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { chest: [0, -0.8, 0], turn: -0.2, head: [0, 0.8, 0], 'handR>': [-10, 30, -5], 'halberd@': [-0.9, 0.2, -0.3, -1.5], foot1: [-0.06, 0, -0.26, 0], up: -0.08 }, 'io'], [0, { chest: [0.14, 0.3, 0], turn: 0.16, head: [0, -0.3, 0], 'handR>': [-4, 25, 10], 'halberd@': [0.16, -0.16, 1, -1.5], foot0: [0.04, 0, 0.3, 0], foot1: [-0.06, 0, -0.2, 0], up: -0.12, fwd: 0.14 }, 'in'],
      [0.12, { chest: [0.1, 0.8, 0], turn: 0.3, head: [0, -0.7, 0], 'handR>': [0, 25, 10], 'halberd@': [1, -0.06, 0.3, -1.5], foot0: [0.04, 0, 0.3, 0], foot1: [-0.06, 0, -0.2, 0], up: -0.12, fwd: 0.16 }, 'out'], [0.62, null, 'io'],
    ],
  },
  // And the point of it: one long step, and everything in a line behind it.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { chest: [-0.06, -0.5, 0], head: [0.06, 0.5, 0], 'handR>': [-8, 23.4, -6], 'halberd@': [0.1, 0.1, 1], foot1: [-0.06, 0, -0.32, 0], fwd: -0.2, up: -0.12 }, 'io'], [0, { chest: [0.34, 0.44, 0], head: [-0.3, -0.4, 0], 'handR>': [-3.4, 29, 11], 'halberd@': [0, -0.1, 1], foot0: [0, 0, 0.56, 0], foot1: [-0.06, 0, -0.4, 0.3], fwd: 0.36, up: -0.24, cape: [0.5, 0, 0] }, 'in'],
      [0.16, { chest: [0.36, 0.46, 0], head: [-0.3, -0.4, 0], 'handR>': [-3.4, 29, 11.4], 'halberd@': [0, -0.1, 1], foot0: [0, 0, 0.56, 0], foot1: [-0.06, 0, -0.4, 0.3], fwd: 0.38, up: -0.25, cape: [0.3, 0, 0] }], [0.62, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.8, joints, pieces, paint, bounds: [-16, 16, -1, 53, -14, 14],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.2, toe: 4.4, heel: 2.2 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 2.6, pole: [1, -0.7, -0.4] }], grips: [{ arm: 'armL', fore: 'foreL', hand: 'handL', on: 'halberd', at: [0, -0.8, 8.6], pole: [1, -0.7, 0], turn: false }],
  chains: [{ joints: ['tabF'], sway: 0.04, trail: 0.2, weight: 0.8 }, { joints: ['tabB'], sway: 0.03, trail: -0.16, weight: 0.5 }, { joints: ['cape'], sway: 0.05, lift: 0.05, trail: -0.24, weight: 0.8, stiff: 40 }, { joints: ['tail1', 'tail2'], sway: 0.09, trail: -0.2, stiff: 40, damp: 4 }, ...['tabL', 'tabR'].map((id) => ({ joints: [id], axis: 'z', sway: 0.03, stiff: 90 }))],
  gait: { bob: 0.8, sway: 0.8, roll: 0.6 }, neck: [['chest', 0.2], ['head', 0.8]],
  stand: { let: 1, 'handR>': [-9.6, 26, 5], ...UP, 'handL>': [8.6, 17.4, 0.6], foot0: [0.02, 0, 0.02, 0] },
  hunt: { let: -1, chest: [0.08, -0.36, 0], head: [-0.06, 0.34, 0], 'handR>': [-7, 22.6, 1.6], 'halberd@': [0.3, 0.2, 1], foot0: [0.04, 0, 0.2, 0], foot1: [-0.06, 0, -0.18, 0], up: -0.07 },
  moves,
  habits: [
    ['changes the guard', [[0.3, null], [0.7, { 'handR>': [-10, 31, 6], foot0: [0, 0.2, 0.06, 0] }, 'io'], [0.86, { 'handR>': [-10, 25.4, 6], up: -0.02 }, 'in'], [1.2, { head: [0, 0.8, 0] }, 'io'], [2, { head: [0, 0.8, 0] }], [2.3, { head: [0, -0.8, 0] }, 'io'], [3, { head: [0, -0.8, 0] }], [3.4, null, 'io']]],
  ],
  dies: {
    gone: 1.6, falls: 0.9,
    rows: [
      [0, { let: 1, ...UP }], [0.24, { let: 1, chest: [-0.2, 0.2, 0], head: [-0.3, 0, 0], fwd: -0.14, 'handR>': [-10, 29, 7], ...UP, 'handL>': [5, 28, 7] }, 'out'], [0.6, { let: 1, up: -0.4, chest: [0.3, 0, 0], head: [0.4, 0, 0], 'handR>': [-7, 32, 9], ...UP, 'handL>': [6, 24, 8], foot1: [0, 0.04, -0.3, 0.9], foot0: [0, 0, 0.3, 0] }, 'io'],
      [0.94, { let: 1, free: 1, up: -0.84, side: -0.3, roll: 1.4, chest: [0.2, 0, 0], head: [0.3, 0, 0.3], 'handR>': [-10, 34, 9], 'halberd@': [0.3, 1, 0.3], 'handL>': [6, 24, 9], foot0: [0, 0.3, 0.3, 0], foot1: [0, 0.2, -0.3, 0.8] }, 'in'], [1.6, { let: 1, free: 1, up: -0.84, side: -0.3, roll: 1.48, chest: [0.2, 0, 0], head: [0.3, 0, 0.3], 'handR>': [-10, 34, 9], 'halberd@': [0.3, 1, 0.3], 'handL>': [6, 24, 9], foot0: [0, 0.3, 0.3, 0], foot1: [0, 0.2, -0.3, 0.8], glow: -0.1 }, 'out'],
    ],
    balls: [['chest', 0, 6, 0, 5.4], ['hips', 0, 0, 0, 4.4], ['head', 0, 5, 0, 3.6], ['armR', 0, 0, 0, 2.8], ['armL', 0, 0, 0, 2.8], ['footR', 0, 0, 0, 1.4], ['footL', 0, 0, 0, 1.4]],
  },
  strikers: [['halberd', 'blade']],
};
export default puppetMob('jadehalberd', SPEC, {
  look: L, height: 2.5, tones: { bite: [260, 0.3, 'triangle', 0.1, -90], pounce: [330, 0.25, 'triangle', 0.1, 140] },
  land: {
    bite(m, { g, at, sfx }) { edge(g, L, m.x, m.y + 1.5, m.z, m.yaw, 3, { sweep: 2.1, thick: 1, life: 0.22 }); boom(g, GIDRA_LOOKS.jadestone, at.x, at.y, at.z, 1.5, { k: 0.4, light: 1 }); sfx?.(820, 0.16, 'sawtooth', 0.06, -560); },
    pounce(m, { g, at, sfx }) { lane(g, L, m.x, m.y, m.z, m.yaw, 0.6, 3.8, 1, { secs: 0.08, k: 0.28, tear: false }); boom(g, L, at.x, at.y, at.z, 1, { k: 0.3, light: 1 }); sfx?.(600, 0.12, 'square', 0.06, -260); thud(g, 80, 300, 0.09); },
  },
});
