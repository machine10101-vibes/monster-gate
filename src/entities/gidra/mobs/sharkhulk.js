import { ell, hoop, links, loft, pair, path, slab } from '../../giantForm.js';
import { boom, edge, later, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, BONE, BRONZE, CORAL, GUM, KELP, RUST, glowing, lit, metal, only, over, plain, toneAt, vnoise } from '../paint.js';
import { puppetMob } from '../puppet.js';
import { barnacled, barnacles, clears, coral, coralled, pointed, skirt, strand } from '../reef.js';

/** The Undertow Hulk: three ships went down over him, one after another, and he has kept a piece of each. What he hits people with was holding the last of them still. */
const [BONEY, RUSTY, SEA] = [GIDRA_LOOKS.bone, GIDRA_LOOKS.rust, GIDRA_LOOKS.tide];
const { PI, abs, cos, hypot, max, sin } = Math;
const SHARKY = [0x0c0f11, 0x181d20, 0x283034, 0x3c474a, 0x586463, 0x808a84];
const UNDER = [0x3a342c, 0x5c5446, 0x7e7462, 0xa0947e, 0xc0b49c, 0xdcd2bc];
const joints = {
  hips: [null, [0, 17, 0]],
  chest: ['hips', [0, 20, 0]], fin: ['chest', [0, 38, -5]],
  head: ['chest', [0, 33, 9]], jaw: ['head', [0, 29.4, 11]],
  'arm*': ['chest', [10, 33, 2]], 'fore*': ['arm*', [13.6, 22.6, 2.4]], 'hand*': ['fore*', [14.4, 12.6, 4.4]],
  anchor: ['handR', [-14.4, 11, 5]], link1: ['foreL', [14.4, 15, 1.6]], link2: ['link1', [14.6, 9.4, 0.8]],
  'thigh*': ['hips', [4.6, 16, 0]], 'shin*': ['thigh*', [5.4, 9, 1.8]], 'foot*': ['shin*', [5.4, 2.6, -0.2]],
  tail1: ['hips', [0, 17.6, -5]], tail2: ['tail1', [0, 13.4, -12]], apron: ['hips', [0, 16.6, 4.6]],
};
const teeth = (y, dy, list) => list.flatMap(([x, z, l]) => [-1, 1].map((s) => shard('tooth', [s * x, y, z], [-s * 0.12, dy, 0.1], l, 0.8, { n: 4, back: 0.7, tip: 0.7, flat: 0.6 })));
const gill = (i) => pair(path('gill', [[7.4 - i * 0.2, 32.6, 9.4 - i * 1.7], [8.6 - i * 0.2, 29.6, 8.6 - i * 1.7], [7.6, 26.8, 8.6 - i * 1.7]], 0.5, 0.4, { hard: true }));
const harpoon = ([x, y, z], [a, b, c], l) => { const n = l / hypot(a, b, c); return path('wood', [[x, y, z], [x + a * n, y + b * n, z + c * n]], 0.6, 0.6, { hard: true }); };
const spoke = (a) => path('wood', [[14, 34.6, 2], [13.6, 34.6 + sin(a) * 7.4, 2 + cos(a) * 7.4]], 0.6, 0.55, { hard: true });
const pieces = {
  hips: [
    loft('hide', 'y', [[12.6, 0, 0, 5.4, 4.2, 4.6], [16, 0, 0, 7, 5.4, 5.8], [20, 0, 0, 6.8, 5.6, 5.4], [23, 0, 0.4, 7, 5.6, 5]]), hoop('strap', [0, 18.4, 0.2], 6.9, 1.1, 'y', { sq: 0.84, h: 1.8 }),
    // The first ship: that was her galley window.
    hoop('brass', [0, 18.4, 6], 2.6, 0.9, 'z'), ell('glass', [0, 18.4, 5.8], [2.3, 2.3, 0.9], { hard: true }), ...[0.25, 0.75, 1.25, 1.75].map((a) => ell('brass', [cos(a * PI) * 2.7, 18.4 + sin(a * PI) * 2.7, 6.9], [0.6, 0.6, 0.5], { hard: true })),
  ],
  chest: [
    loft('hide', 'y', [[19, 0, 0.6, 6.8, 5.8, 4.8], [23, 0, 1.4, 8.2, 7, 5.6], [28, 0, 1.4, 10, 7.6, 7], [33, 0, 1, 10.4, 7.4, 8], [37, 0, -0.4, 7.4, 6.4, 7], [40, 0, -2, 3, 3.4, 4]]), ...[0, 1, 2].map(gill),
    // He was a prisoner of the second. That is how she sank.
    ...links('iron', [-8.6, 35.6, 5.4], [7.4, 22, 7.6], 9, 1.35, 0.55), ...links('iron', [-9.4, 33, -5], [7.6, 23, -4.6], 8, 1.35, 0.55), slab('iron', [1.4, 27.6, 9], [1.9, 2.2, 0.8], 0.4), slab('dark', [1.4, 27, 9.7], [0.4, 0.8, 0.4], 0.1),
    // Three harpoons, all well meant.
    harpoon([4.4, 38, -4], [0.3, 1, -0.5], 14), harpoon([-3, 39, -6], [-0.34, 1, -0.7], 11), harpoon([6.4, 34, -6], [0.6, 0.5, -1], 9),
    ...barnacles('barn', [[[-5, 38.4, 1], [-0.4, 1, 0.3], 1.6], [[-7.4, 36.6, -1], [-0.6, 0.9, 0], 1.3], [[6, 22.4, 6.6], [0.5, 0, 1], 1.2], [[-4, 24.6, 8], [-0.3, 0, 1], 1.1]]), ...coral('reef', [-3.6, 38, -4], [-0.2, 1, -0.6], 5, 1.1, { n: 4, seed: 2 }),
  ],
  // Something bigger had a bite of it, once.
  fin: [{ tag: 'hide', hard: true, d: (x, y, z) => { const k = (y - 36) / 14; return max(abs(x) - 1.3 + 0.8 * k, 36 - y, y - 50, z + 2 + k * 9 - 1.4 * sin(k * 3), -12.6 - k * 3.4 - z + (k > 0.3 && k < 0.5 ? 2 * sin((k - 0.3) * 15) : 0)); } }],
  head: [
    loft('hide', 'z', [[6, 0, 34, 6.6, 5, 5], [11, 0, 34.2, 7, 5.2, 4], [17, 0, 33.8, 6.4, 4.4, 2.8], [22, 0, 33.4, 4.8, 3.2, 1.8], [26.4, 0, 33.6, 2.6, 1.7, 1.2], [28, 0, 33.8, 1.2, 0.9, 0.7]]), ...[-1, 1].flatMap((s) => [ell('dark', [s * 6, 35.2, 16], [1.1, 1.9, 2.1], { hard: true }), ell('eye', [s * 6.5, 35.2, 16.3], [1, 1.3, 1.4], { hard: true }), path('hide', [[s * 5.4, 37.6, 12.4], [s * 6.9, 37, 16], [s * 5.4, 35.8, 20]], 1.1, 0.7, { hard: true }), path('dark', [[s * 2.4, 32, 24.4], [s * 3.2, 32.6, 23.4]], 0.5, 0.5, { hard: true })]),
    ...teeth(31.2, -1, [[5.4, 13.6, 2.4], [5.3, 16, 3.2], [4.8, 18.4, 3], [4.1, 20.6, 3.4], [3, 22.6, 3], [1.2, 24, 2.8]]), ell('throat', [0, 31, 13.4], [4.4, 1.6, 5.4], { hard: true }),
    path('scar', [[1.6, 38.6, 14], [3.6, 37.4, 18], [3, 35.4, 23]], 0.6, 0.4, { hard: true }), ...barnacles('barn', [[[-3, 38.2, 12], [-0.3, 1, 0], 1.3], [[-4.6, 37, 14.4], [-0.6, 0.8, 0.2], 1]]), path('iron', [[2.9, 33, 24.6], [4.6, 31.4, 25.2], [3.4, 30, 24.8], [2.4, 31, 24.8]], 0.5, 0.45, { hard: true }),
  ],
  jaw: [loft('hide', 'z', [[9, 0, 28.6, 5.8, 1.8, 2.6], [14, 0, 27.8, 5.4, 1.7, 2], [19, 0, 27.6, 4, 1.4, 1.5], [22.4, 0, 28, 1.9, 1, 1]]), ell('throat', [0, 29, 13.4], [4, 0.9, 5], { hard: true }), ...teeth(28.8, 1, [[4.7, 13, 2], [4.5, 15.4, 2.8], [3.8, 17.8, 2.6], [2.8, 20, 2.8], [1.1, 21.8, 2.4]]), strand('kelp', [-3, 27, 16], [-3.6, 20.6, 16.6], 1.1, { face: [1, 0, 0], seed: 4 }), strand('kelp', [1.6, 27, 19], [1.8, 22, 19.6], 0.9, { face: [0, 0, 1], seed: 2 })],
  armL: { at: [10, 33, 2], shapes: [
    path('hide', [[9.6, 33.4, 2], [12.4, 29, 2], [13.6, 22.6, 2.4]], 5, 3.8), shard('hide', [14, 31, -0.6], [0.8, 0.1, -1], 6.4, 1.7, { n: 4, back: 2, tip: 0.6, flat: 0.5 }), ...barnacles('barn', [[[13.6, 34, 4.4], [0.6, 0.7, 0.5], 1.4]]),
    // And the third: the wheel. He likes the wheel. It has lost a spoke.
    hoop('wood', [13.6, 34.6, 2], 5.2, 0.9, 'x'), ...[0, 1, 2, 3, 4, 6, 7].map((i) => spoke((i / 4) * PI + 0.2)), ell('brass', [14.4, 34.6, 2], [1, 1.5, 1.5], { hard: true }),
  ] },
  armR: { at: [-10, 33, 2], shapes: [
    path('hide', [[-9.6, 33.4, 2], [-12.4, 29, 2], [-13.6, 22.6, 2.4]], 5, 3.8), shard('hide', [-14, 27, -0.6], [-0.8, 0.1, -1], 5, 1.5, { n: 4, back: 2, tip: 0.6, flat: 0.5 }),
    ...[[38, 0.2], [35.6, 0.9], [33, 1.6]].map(([y, r], i) => slab('wood', [-12 - r, y, 2 + (i - 1) * 0.6], [3.4 - i * 0.5, 0.8, 5.4 - i * 0.3], 0.3)), ...[-1, 1].map((s) => path('iron', [[-10.4, 39.2, 2 + s * 2.6], [-15.4, 38, 2 + s * 2.6], [-16.6, 32.4, 2 + s * 2.6]], 0.7, 0.7, { hard: true })),
  ] },
  'fore*': [path('hide', [[13.6, 22.6, 2.4], [14.4, 17, 3.4], [14.4, 12.6, 4.4]], 4, 3.1), hoop('iron', [14.4, 15.4, 3.7], 3.5, 1.2, 'y', { h: 1.9 }), shard('hide', [14.8, 20, -0.4], [0.3, 0.2, -1], 5, 1.5, { n: 4, back: 2, tip: 0.6, flat: 0.5 })],
  'hand*': [slab('hide', [14.4, 11, 5], [2.9, 2.7, 3], 1.1), ...[-1.6, 0, 1.6].map((z) => slab('hide', [12.2, 9.4, 5 + z], [1.9, 1.7, 0.75], 0.5)), slab('hide', [13, 11.4, 8], [1.2, 1.6, 0.9], 0.5)],
  link1: links('iron', [14.4, 15.4, 0.4], [14.6, 9.4, 0.8], 4, 1.3, 0.55), link2: links('iron', [14.6, 9, 0.8], [14.8, 4, 1], 3, 1.3, 0.55),
  // Held level with the floor as it is carved: its flukes before it, +z.
  anchor: { at: [-14.4, 11, 5], bounds: [-34, 6, -3, 20, -16, 46], shapes: [
    path('iron', [[-14.4, 11, -8], [-14.4, 11, 36]], 1.5, 1.8, { hard: true }), hoop('iron', [-14.4, 11, -10.6], 2.5, 0.8, 'x'), path('iron', [[-14.4, 5, -5], [-14.4, 17, -5]], 1, 1, { hard: true }), path('rope', [[-14.4, 11, 1], [-14.4, 11, 9.4]], 1.9, 1.9, { hard: true }),
    path('iron', [[-27, 11, 24], [-23.6, 11, 32.4], [-14.4, 11, 37], [-5.2, 11, 32.4], [-1.8, 11, 24]], 1.7, 1.7, { hard: true }), ...[-1, 1].map((s) => shard('iron', [-14.4 + s * 12.2, 11, 25.6], [s * 0.34, 0, -1], 7, 3.2, { n: 4, back: 3, tip: 0.5, flat: 0.5 })), shard('iron', [-14.4, 11, 37], [0, 0, 1], 4, 1.8, { n: 4, back: 1, tip: 0.6 }),
    ...barnacles('barn', [[[-15.4, 12.6, 28], [-0.3, 1, 0], 1.6], [[-9, 12.4, 34.4], [0.2, 1, 0], 1.3], [[-22, 12.4, 33], [-0.2, 1, 0.1], 1.3]]), ...coral('reef', [-19.6, 12, 34], [-0.2, 1, 0.2], 5, 1.1, { n: 4, seed: 5 }), strand('kelp', [-12, 10, 34], [-11, 0, 33], 1.2, { face: [0, 0, 1], seed: 3 }),
  ] },
  'thigh*': [path('hide', [[4.6, 16, 0], [5.6, 12.4, 1.6], [5.4, 9, 1.8]], 4, 3)], 'shin*': [path('hide', [[5.4, 9, 1.8], [5.4, 2.8, -0.2]], 2.9, 2.3), hoop('iron', [5.4, 4.6, 0.3], 2.6, 0.9, 'y', { h: 1.3 })],
  'foot*': [loft('hide', 'z', [[-2.8, 5.4, 1.6, 2, 1.6, 1.6], [1, 5.4, 1.8, 2.8, 1.9, 1.8], [5, 5.4, 1, 3.3, 1.1, 1], [6.8, 5.4, 0.8, 2.8, 0.7, 0.8]]), ...[-1.8, 0, 1.8].map((x) => shard('tooth', [5.4 + x, 0.9, 6.4], [x * 0.1, -0.1, 1], 2, 0.7, { n: 4, back: 0.6 }))],
  tail1: [path('hide', [[0, 18, -4], [0, 16.6, -8], [0, 13.4, -12.4]], 4.6, 2.8)], tail2: [path('hide', [[0, 13.4, -12], [0, 10.4, -18]], 2.7, 1.3), { tag: 'hide', hard: true, d: (x, y, z) => { const [k, v] = [z + 17, y - 10.6]; return max(abs(x) - 0.8, abs(v + 1 + (v > 0 ? 0.9 : -0.7) * (k + 2)) - 2.6, v - 9, -v - 6.4, z + 14.6); } }],
  apron: [skirt('sail', { y0: 17, y1: 5.4, a0: [6.6, 5.6], a1: [7.4, 7], open: PI - 0.6, at: PI, folds: 6, deep: 0.5, torn: 3.6, thick: 0.5 })],
};
const LIGHT = { base: 0.42, top: 0.2, front: 0.1, fold: 0.4, mottle: 0.1 };
const paint = {
  // Dark from above, and pale from below, so that nobody sees him from either.
  hide: (q) => ((q.ny < -0.25 && (q.z > -1 || q.y < 17)) || (q.nz > 0.35 && q.y < 32 && abs(q.x) < 7 && q.y > 12) || (q.z > 9 && q.y < 32.6) ? toneAt(UNDER, lit(q, -0.06, LIGHT)) : toneAt(SHARKY, lit(q, 0.02, LIGHT) + (vnoise(q.x / 2.6, q.y / 2.6, q.z / 2.6, 9) > 0.72 ? 0.16 : 0))),
  gill: plain(GUM, -0.1), scar: plain(GUM, 0.1), throat: plain(GUM, -0.1), tooth: pointed(BONE, 0.24), dark: only(0x0a0a0c), eye: glowing(AQUA_L, 0.24), glass: glowing(AQUA_L, -0.1), brass: metal(BRONZE, 0.06), strap: plain(RUST, -0.2), iron: over((q) => vnoise(q.x / 1.6, q.y / 1.6, q.z / 1.6, 3) > 0.58, plain(RUST, 0.14), plain(RUST, -0.1)), wood: (q) => toneAt(RUST, 0.34 + (Math.floor((q.x + q.z) * 1.3) % 2 ? 0.08 : -0.04) + q.ny * 0.1), rope: (q) => toneAt(BONE, 0.3 + (Math.floor(q.z * 1.2) % 2 ? 0.14 : 0)),
  barn: barnacled(BONE), reef: coralled(CORAL, 0.02), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }), sail: over((q) => vnoise(q.x / 2, q.y / 2, q.z / 2, 4) > 0.66, plain(UNDER, -0.3), plain(UNDER, -0.14)),
};
const BACK = { 'handR>': [-17, 26, -10], 'handR@': [-0.3, 0.1, -1], 'handL>': [17, 26, -10] };
const DOWN = { 'handL>': [13, 11, 16], 'handR>': [-17, 14, 12], 'handR@': [-0.3, -0.04, 1], foot1: [0, 0.06, -0.4, 0.8] };
const FLAT = { fwd: 0.3, free: 1, chest: [0.3, 0, 0], 'handL>': [19, 34, 8], 'handR>': [-20, 32, 8], 'handR@': [-0.5, 0.9, 0.2], 'feet*': [0.1, 0.1, -0.7, 1.2] };
const moves = {
  // Up she comes, and over, and there is your mooring.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.18, { up: 0.06, fwd: -0.24, chest: [-0.4, -0.3, 0], head: [-0.1, 0.3, 0], jaw: [0.5, 0, 0], 'handR>': [-10, 49, -6], 'handR@': [0.1, 0.5, -1], 'handL>': [14, 26, 12], foot1: [0, 0, -0.2, 0], tail1: [0.4, 0, 0] }, 'io'],
      [0, { up: -0.24, fwd: 0.3, chest: [0.46, 0.2, 0], head: [-0.3, -0.1, 0], jaw: [0.3, 0, 0], 'handR>': [-6, 30, 20], 'handR@': [0.1, 0.52, 1], 'handL>': [15, 20, -4], foot0: [0, 0, 0.36, 0], tail1: [0.3, 0, 0], sq: 0.2 }, 'in'], [0.16, { up: -0.24, fwd: 0.3, chest: [0.44, 0.2, 0], head: [-0.3, -0.1, 0], jaw: [0.2, 0, 0], 'handR>': [-6, 31, 20], 'handR@': [0.1, 0.56, 1], 'handL>': [15, 20, -4], foot0: [0, 0, 0.36, 0], tail1: [0.36, 0, 0], shake: 0.03 }, 'out'], [0.72, null, 'io'],
    ],
  },
  // Or, now and then, he remembers what he is.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { up: -0.2, fwd: -0.4, chest: [-0.16, 0, 0], head: [-0.34, 0, 0], jaw: [0.9, 0, 0], ...BACK, foot1: [0, 0, -0.3, 0.2], tail1: [0.3, 0.4, 0], glow: 0.5 }, 'io'],
      [-0.03, { up: -0.1, fwd: 0.66, pitch: 0.2, chest: [0.4, 0, 0], head: [-0.3, 0, 0], jaw: [1, 0, 0], ...BACK, foot0: [0, 0, 0.7, 0], foot1: [0, 0.06, -0.2, 0.5], glow: 0.8 }, 'in'], [0, { up: -0.14, fwd: 0.76, pitch: 0.24, chest: [0.44, 0, 0], jaw: [-0.06, 0, 0], ...BACK, foot0: [0, 0, 0.7, 0], foot1: [0, 0.06, -0.2, 0.5] }, 'snap'],
      // And shakes it.
      [0.12, { up: -0.14, fwd: 0.72, pitch: 0.2, chest: [0.4, 0.14, 0], head: [0, 0.34, 0.3], ...BACK, foot0: [0, 0, 0.7, 0], foot1: [0, 0.04, -0.2, 0.4] }, 'io'], [0.24, { up: -0.12, fwd: 0.66, pitch: 0.16, chest: [0.3, -0.14, 0], head: [0, -0.34, -0.3], ...BACK, foot0: [0, 0, 0.66, 0] }, 'io'], [0.74, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.15, joints, pieces, paint, bounds: [-28, 28, -1, 58, -24, 32],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.6, toe: 6.6, heel: 2.8, wide: 0.5 }],
  feet: { lift: 0.2 },
  chains: [{ joints: ['tail1', 'tail2'], sway: 0.16, lift: 0.05, rate: 1.2, lag: 0.8, weight: 0.4 }, { joints: ['link1', 'link2'], sway: 0.08, trail: -0.1, weight: 0.9, stiff: 40, damp: 4, jolt: 0.8 }, { joints: ['apron'], sway: 0.03, trail: 0.2, weight: 0.9 }, { joints: ['jaw'], sway: 0, lift: 0.06, rate: 1.1, turn: 0, jolt: 0.5 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 3 }],
  neck: [['chest', 0.2], ['head', 0.6]],
  gait: { bob: 1.5, lean: 0.5, roll: 1.6, sway: 1.5 },
  stand: { chest: [0.16, 0, 0], head: [-0.12, 0, 0], jaw: [0.12, 0, 0], 'handR>': [-17, 31, 6], 'handR@': [0.24, 0.56, -1], 'handL>': [16, 15, 7] },
  hunt: { chest: [0.06, 0, 0], head: [-0.04, 0, 0], jaw: [0.24, 0, 0], 'handR>': [-18, 20, 7], 'handR@': [0.1, 0.34, 1], 'handL>': [16, 20, 13], up: -0.06, foot0: [0.08, 0, 0.1, 0], foot1: [-0.08, 0, -0.1, 0] },
  moves,
  habits: [
    // Blood? No; somebody has opened a tin.
    ['sniffs', [[0.3, null], [0.8, { head: [-0.2, 0.4, 0.1], chest: [-0.1, 0.1, 0] }, 'io'], [1, { head: [-0.3, 0.4, 0.1], chest: [-0.1, 0.1, 0] }, 'io'], [1.2, { head: [-0.2, 0.44, 0.1], chest: [-0.1, 0.1, 0] }, 'io'], [1.4, { head: [-0.3, 0.44, 0.1], chest: [-0.1, 0.1, 0] }, 'io'], [2, { head: [-0.2, -0.4, -0.1], chest: [-0.06, -0.1, 0], jaw: [0.2, 0, 0] }, 'io'], [2.7, null, 'io']]],
    // Port a little. Nobody has asked him to, but he keeps his hand in.
    ['steers', [[0.3, null], [0.9, { 'handL>': [17, 20, 10], head: [0, 0.3, 0], chest: [0, 0.1, 0.06] }, 'io'], [1.5, { 'handL>': [19, 26, 8], head: [-0.1, 0.5, 0.1], chest: [0, 0.2, 0.1] }, 'io'], [2, { 'handL>': [17, 19, 11], head: [-0.1, 0.4, 0], chest: [0, 0.1, -0.06] }, 'io'], [2.8, null, 'io']]],
  ],
  tick(m) { clears(m, 0.05, [['tail2', [0, -6, -8], -8], ['link2', [0, -5, 0], 0]]); },
  dies: {
    gone: 2, falls: 1,
    rows: [
      [0, null], [0.3, { up: 0.06, fwd: -0.2, chest: [-0.34, 0.2, 0], head: [-0.4, 0, 0.1], jaw: [1, 0, 0], 'handL>': [17, 34, 8], 'handR>': [-20, 26, 6], 'handR@': [-0.5, 0.2, 1], foot1: [0, 0, -0.3, 0], glow: 0.6 }, 'out'], [0.66, { up: -0.3, chest: [0.4, 0, -0.1], head: [0.2, 0.2, 0], jaw: [0.5, 0, 0], ...DOWN }, 'in'], [0.8, { up: -0.28, chest: [0.36, 0, -0.1], head: [0, 0.2, 0], jaw: [0.4, 0, 0], ...DOWN }],
      [1.04, { ...FLAT, up: -0.6, pitch: 1.1, head: [-0.7, 0.3, 0.1], jaw: [0.6, 0, 0], tail1: [0.5, 0, 0], tail2: [0.3, 0, 0], glow: -0.3 }, 'in'], [1.3, { ...FLAT, up: -0.58, pitch: 1.04, head: [-0.64, 0.3, 0.1], jaw: [0.3, 0, 0], tail1: [0.2, 0.3, 0], tail2: [0, 0.3, 0], glow: -0.6 }, 'out'], [2, { ...FLAT, up: -0.6, pitch: 1.1, head: [-0.7, 0.3, 0.1], jaw: [0.3, 0, 0], tail1: [0, 0.4, 0], tail2: [-0.2, 0.4, 0], glow: -0.9 }, 'io'],
    ],
    balls: [['chest', 0, 8, 2, 6], ['hips', 0, 0, 0, 4.6], ['jaw', 0, -1, 7, 2], ['footL', 0, 0, 0, 2], ['footR', 0, 0, 0, 2]],
  },
  strikers: [['anchor', 'blade']],
};
export default puppetMob('sharkhulk', SPEC, {
  look: RUSTY, height: 2.9, reach: 2.6,
  tones: { bite: [66, 0.5, 'sawtooth', 0.12, 40], pounce: [90, 0.45, 'triangle', 0.14, 90] },
  land: {
    bite(m, { g, at, sfx }) { boom(g, BONEY, at.x, at.y, at.z, 2.4, { k: 0.7, light: 2 }); scatter(g, at.x, at.y + 0.3, at.z, RUSTY.chips, 12, 6, 0.14, 0.7, 10, 4); sfx?.(440, 0.5, 'triangle', 0.08, -90); sfx?.(70, 0.3, 'square', 0.12, -30); thud(g, 44, 170, 0.24); },
    pounce(m, { g, at, sfx }) { for (const s of [-1, 1]) edge(g, SEA, at.x, at.y + 1.1, at.z, m.yaw + s * 0.9, 1.8, { sweep: -s * 1.9, thick: 0.3, life: 0.18 }); scatter(g, at.x, at.y + 1, at.z, SEA.chips, 9, 5, 0.12, 0.7, 9, 3); sfx?.(900, 0.08, 'square', 0.1, -700); later(g, 0.03, () => thud(g, 70, 240, 0.18)); },
  },
});
