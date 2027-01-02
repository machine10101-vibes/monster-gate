import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, links, loft, path, slab } from '../../giantForm.js';
import { boom, drip, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { wave } from '../../impactFx.js';
import { blade } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BONE, BRONZE, CORAL, KELP, PALE, PATINA, RUST, SEA_L, cloth, glowing, metal, only, over, plain, toneAt, lit, worn } from '../paint.js';
import { TAU, clamp, puppetBoss, ramp } from '../puppet.js';
import { DROWNED, MURK, OIL, barnacled, barnacles, clears, coral, coralled, fist, skirt, slimed, strand, thing } from '../reef.js';

/**
 * Barnabas Toll, the Drowned Sexton: he dug the graves and rang the bell of a church on a cliff, and when the cliff went he went on with both. An oilskin gone
 * to weed, a belly full of the sea, a diver's lantern for the dark, the church's bell on a crook over his shoulder, and for a spade the anchor of whichever
 * ship it was that brought him down. He is in no hurry. He has never yet been short of work.
 */
const { abs, cos, max, min, PI, sin } = Math;
const [L, IRON, SEA, BONEY] = [GIDRA_LOOKS.hymn, GIDRA_LOOKS.rust, GIDRA_LOOKS.tide, GIDRA_LOOKS.bone];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  hips: [null, [0, 18, 0]],
  chest: ['hips', [0, 22, 0]],
  gut: ['chest', [0, 25, 2]],
  head: ['chest', [0, 38.6, 3.4]],
  jaw: ['head', [0, 39, 5]],
  beard: ['jaw', [0, 37, 7.4]],
  hat: ['head', [0, 44, 3]],
  'arm*': ['chest', [9, 34, 0.4]],
  'fore*': ['arm*', [11.6, 26.4, 1]],
  'hand*': ['fore*', [12, 18.8, 3]],
  anchor: ['handR', [-12, 17.8, 3.4]],
  crook: ['chest', [5, 36, -6.4]],
  bell: ['crook', [12.4, 57, -5]],
  'thigh*': ['hips', [4.4, 17, 0]],
  'shin*': ['thigh*', [5, 9.6, 0.9]],
  'foot*': ['shin*', [5.2, 2.6, 0]],
  tails: ['hips', [0, 21, -3]],
  'flap*': ['hips', [7, 20.4, 1.4]],
  lantern: ['hips', [9.2, 17.4, 5.6]],
};
const body = [[16, 0, 0.4, 7.4, 6.4, 6], [20, 0, 1.2, 9.4, 8.4, 6.8], [25, 0, 1.2, 10, 9, 7.2], [30, 0, 0.4, 9.8, 7, 7], [34.4, 0, 0, 9, 5.4, 6.2], [37.6, 0, 0.4, 5, 4, 4.2]];
const pieces = {
  hips: { K: 1.5, shapes: [
    loft('breeks', 'y', [[13.6, 0, 0, 6.4, 4.8, 5], [17, 0, 0.4, 8, 6.4, 6], [20, 0, 1, 8.8, 7.4, 6.6]]),
    hoop('rope', [0, 18.6, 1], 8.8, 0.85, 'y', { sq: 0.86 }), hoop('rope', [0, 17.2, 1], 8.6, 0.8, 'y', { sq: 0.86 }),
    path('rope', [[1.4, 18, 8.4], [1.8, 14, 8.6], [1.2, 11, 8]], 0.7, 0.5, { hard: true }), path('rope', [[-0.4, 18, 8.4], [-1, 15, 8.8], [-0.6, 12.6, 8.6]], 0.7, 0.5, { hard: true }), ell('rope', [0.4, 18, 8.8], [1.5, 1.3, 1]),
  ] },
  chest: { K: 1.5, shapes: [
    loft('coat', 'y', body), ell('coat', [7.6, 34.2, 0], [4.6, 3.6, 4.6]), ell('coat', [-7.6, 34.2, 0], [4.6, 3.6, 4.6]),
    // The edges of it, that have not met across him for a long time.
    ...[-1, 1].flatMap((s) => [path('hem', [[s * 2.6, 37, 4.8], [s * 5.2, 32, 7.2], [s * 6.9, 26, 8.6], [s * 6.6, 20, 8]], 1.25, 1, { hard: true }), blade('hem', [s * 1.6, 38.4, 4.2], [s * 6.4, 31.6, 7.4], 2.6, 0.7, [s * 0.4, 0.3, 1], { at: 0.5, root: 0.6 })]),
    hoop('hem', [0, 37.6, 0.4], 5, 1.5, 'y', { sq: 0.86, h: 1.2 }),
    // What holds the crook up: a strap over him from the shoulder to the belt.
    path('strap', [[6.6, 36.6, 2.4], [2.6, 32.6, 7.6], [-3.6, 26, 10.6], [-8.4, 20.8, 6.2]], 0.95, 0.95, { hard: true }), slab('brass', [-0.4, 29.4, 9.4], [1.3, 1.5, 0.7], 0.3, { rot: [0.3, 0, 0.7] }),
    ...barnacles('barn', [[[-9.6, 36.8, 1.4], [-0.6, 1, 0.3], 1.9], [[-7, 37.8, 2.4], [-0.1, 1, 0.5], 1.4], [[-10.8, 34.8, 2.8], [-1, 0.5, 0.7], 1.5], [[-8.2, 36.8, -2.4], [-0.3, 1, -0.5], 1.7], [[-11.4, 35.2, -0.8], [-1, 0.6, -0.2], 1.3], [[7.2, 30, -6.4], [0.5, 0.1, -1], 1.7], [[4.6, 27.6, -7], [0.2, 0.1, -1], 1.4], [[8.6, 27.4, -4.6], [0.9, 0, -0.7], 1.3]]),
    ...coral('coral', [-5.4, 36, -4.6], [-0.4, 1, -0.5], 8.4, 1.2, { n: 4, seed: 2 }),
  ] },
  // A shirt that was white, and what is in it.
  gut: [loft('shirt', 'y', [[16.8, 0, 3, 4, 5, 4], [20, 0, 3, 6.4, 7.4, 4], [25, 0, 2.6, 7.2, 8.6, 4], [29.6, 0, 2, 6, 6.4, 4], [34, 0, 2, 3.4, 4.2, 3]]), ...[[32, 7.1], [29, 9.1], [26, 11.1], [23, 11]].map(([y, z]) => ell('button', [0.3, y, z], [0.75, 0.75, 0.5], { hard: true }))],
  head: { K: 2, shapes: [
    ell('skin', [0, 41, 3.4], [4.6, 4.6, 4.5]), ell('skin', [3, 38.8, 5.4], [2.5, 2.3, 2.5]), ell('skin', [-3, 38.8, 5.4], [2.5, 2.3, 2.5]), ell('skin', [0, 37.4, 2.6], [5, 2.6, 4]),
    ell('nose', [0, 40.6, 8.3], [1.45, 1.5, 1.7]), path('skin', [[-3.4, 42.9, 6.7], [0, 42.2, 8], [3.4, 42.9, 6.7]], 0.95, 0.95, { hard: true }),
    ell('socket', [2, 41.6, 7.3], [1.25, 0.95, 0.9], { hard: true }), ell('eye', [2, 41.5, 7.7], [0.72, 0.62, 0.8], { hard: true }),
    ...barnacles('barn', [[[-2.1, 41.6, 7], [-0.1, 0, 1], 1.5], [[-3.9, 40.4, 6], [-0.6, -0.1, 1], 1.1], [[-3.6, 43, 6], [-0.4, 0.5, 1], 0.9]]),
    slab('maw', [0, 38.5, 7], [2.3, 0.7, 1.2], 0.3), ...[-1.5, -0.4, 1.1].map((x) => slab('tooth', [x, 38.9, 8], [0.36, 0.5, 0.4], 0.1)),
  ] },
  jaw: [loft('skin', 'z', [[2.4, 0, 36.8, 3.4, 1.4, 1.6], [5.4, 0, 37, 3.3, 1.2, 1.6], [7.8, 0, 37.2, 2.4, 0.8, 1.2], [8.8, 0, 37.2, 1.2, 0.6, 0.8]]), ...[-1, 0.6].map((x) => slab('tooth', [x, 38, 7.9], [0.36, 0.6, 0.36], 0.1))],
  // Kelp, where another man would have a beard.
  beard: [-2.9, -1.9, -0.9, 0.2, 1.2, 2.2, 3.1].map((x, i) => strand('kelp', [x, 37.3, 7.6 - abs(x) * 0.5], [x * 1.5, [30, 28.4, 26.4, 27.4, 25.8, 28.6, 30.6][i], 9.8 - abs(x) * 0.3], 0.95, { seed: i, wave: 0.55, face: [x * 0.16, 0.2, 1] })),
  hat: [
    { tag: 'hat', hard: true, d(x, y, z) { const r = Math.hypot(x, (z - 3) * 1.02); const a = Math.atan2(x, z - 3); const R = 10.4 + 0.7 * sin(a * 3 + 1) + 0.5 * sin(a * 7) - (abs(a + 1.1) < 0.2 ? 3 : 0); const h = 45.4 - 0.016 * r * r * (1 - 0.9 * cos(a)) - 1 * sin(a * 2 + 0.7) * (r / 10) ** 2; return max(abs(y - h) - 0.6, r - R) * 0.9; } },
    loft('hat', 'y', [[44, 0, 3, 5, 4.8, 4.8], [46, 0, 3, 4.8, 4.6, 4.6], [49, 0.5, 2.6, 4.2, 4, 4], [51.4, 1.1, 2, 3.4, 3, 3.2], [52.4, 1.3, 1.8, 2, 2, 2]], { hard: true }),
    hoop('band', [0, 45.9, 3], 4.8, 0.8, 'y', { h: 1.3, sq: 0.97 }), slab('brass', [-1.6, 46, 7.7], [1.2, 1.2, 0.5], 0.2),
    ...barnacles('barn', [[[3.2, 48.6, 5.6], [0.6, 0.5, 1], 1.4], [[4.6, 46.8, 4.6], [1, 0.4, 0.6], 1.1], [[6.6, 44.4, 6.6], [0.2, 1, 0.3], 1.3], [[7.8, 44, 3.6], [0.1, 1, 0], 1]]),
    strand('kelp', [-4.4, 46, 4.6], [-7.6, 36.4, 7.4], 0.95, { face: [-0.6, 0, 1], seed: 3 }), strand('kelp', [-4.8, 46, 2.2], [-9.2, 38, 2.6], 0.85, { face: [-1, 0, 0.3], seed: 1 }),
  ],
  'arm*': [path('coat', [[8.4, 34, 0], [10.6, 30, 0.6], [11.6, 26.4, 1]], 4, 3.1), ...barnacles('barn', [[[13.2, 30, 1.6], [1, 0.1, 0.3], 1.3], [[13, 28, 0.2], [1, 0, -0.2], 1]])],
  'fore*': [
    path('skin', [[11.6, 26, 1], [12, 19.4, 2.8]], 2.2, 1.9),
    { ...path('coat', [[11.6, 26.8, 0.9], [12, 21.2, 2.3]], 3.1, 3.9, { hard: true }) }, hoop('hem', [12, 21, 2.4], 3.6, 0.8, 'y', { h: 1.4 }),
    strand('kelp', [13.4, 21.4, 4.6], [14.2, 15.4, 5.4], 0.8, { seed: 4 }),
  ],
  handL: { shapes: fist('skin', [12, 17.8, 3.4], 2.1, 1), at: [12, 18.8, 3] },
  handR: { shapes: [...fist('skin', [-12, 17.8, 3.4], 2.1, -1), hoop('strap', [-12, 20, 3], 1.9, 0.6, 'y')], at: [-12, 18.8, 3] },
  // As it is carved it lies along the floor before him, ring to his hand and flukes away.
  anchor: { bounds: [-30, 6, 2, 34, -16, 40], shapes: [
    path('iron', [[-12, 17.8, -5], [-12, 17.8, 27]], 1.15, 1.5, { hard: true }), hoop('iron', [-12, 17.8, -7.6], 2.5, 0.75, 'x'), hoop('iron', [-12, 17.8, -4.4], 1.2, 0.7, 'z'),
    path('wood', [[-12, 17.8 - 8.4, 0.6], [-12, 17.8 + 8.4, 0.6]], 1.25, 1.25, { hard: true }), ...[-1, 1].flatMap((s) => [hoop('iron', [-12, 17.8 + s * 7.4, 0.6], 1.1, 0.6, 'y'), hoop('iron', [-12, 17.8 + s * 2.4, 0.6], 1.1, 0.6, 'y')]),
    ell('iron', [-12, 17.8, 27.4], [2, 2.4, 2.4]),
    ...[-1, 1].flatMap((s) => [path('iron', [[-12, 17.8, 28], [-12 + s * 5, 17.8, 26.8], [-12 + s * 9, 17.8, 22.4], [-12 + s * 10.6, 17.8, 18.4]], 1.7, 1, { hard: true }), blade('edge', [-12 + s * 9.6, 17.8, 23.4], [-12 + s * 11.6, 17.8, 14.4], 3.2, 1, [s, 0, 0.3], { at: 0.3, root: 0.5 })]),
    ...barnacles('barn', [[[-12, 19.4, 20], [0, 1, 0.1], 1.3], [[-11.2, 19, 17.4], [0.4, 1, 0], 1], [[-15, 19, 26.6], [-0.2, 1, 0.2], 1.3], [[-12.6, 16.2, 23.6], [-0.3, -1, 0], 1.1]]),
    strand('kelp', [-7, 17.8, 26.4], [-5.6, 9.6, 26], 1, { face: [0, 0, 1], seed: 2 }), strand('kelp', [-12, 17.4, 12], [-12.6, 9.4, 12.6], 0.9, { face: [1, 0, 0], seed: 5 }),
    ...coral('coral', [-16.4, 18.4, 25.4], [-0.2, 1, 0.5], 5.4, 0.9, { seed: 1 }),
  ] },
  crook: [
    path('wood', [[4.6, 24, -7.2], [5, 36, -7.4], [5.6, 50, -7.6], [7.4, 57.6, -7], [10.4, 60, -6], [12.6, 58.6, -5.2]], 1.15, 0.8, { hard: true }),
    hoop('iron', [5.2, 40, -7.4], 1.1, 0.5, 'y'), hoop('iron', [5.6, 50, -7.6], 1.05, 0.5, 'y'), path('strap', [[2.8, 33, -6.4], [7.4, 34.4, -6.4]], 1.7, 1.7, { hard: true }), path('strap', [[2.4, 26.4, -7], [7, 27.4, -6.8]], 1.6, 1.6, { hard: true }),
    strand('kelp', [7.4, 58, -7], [7, 47, -9], 0.95, { face: [0.3, 0, -1], seed: 2 }), ...barnacles('barn', [[[5.6, 45, -6.4], [0, 0, 1], 1], [[6.6, 54, -7.2], [1, 0.2, 0.4], 0.9]]),
  ],
  bell: [
    hoop('iron', [12.4, 57.2, -5], 1, 0.45, 'z'), loft('bell', 'y', [[46.4, 12.4, -5, 5.2, 5.2, 5.2], [47.4, 12.4, -5, 4.7, 4.7, 4.7], [50, 12.4, -5, 3.6, 3.6, 3.6], [53.4, 12.4, -5, 3, 3, 3], [55.4, 12.4, -5, 1.8, 1.8, 1.8], [56.4, 12.4, -5, 0.8, 0.8, 0.8]], { hard: true }),
    hoop('rim', [12.4, 47.4, -5], 4.7, 0.5, 'y'), hoop('rim', [12.4, 52.4, -5], 3.2, 0.4, 'y'), ell('gloom', [12.4, 46.2, -5], [3.9, 0.8, 3.9], { hard: true }), path('iron', [[12.4, 48, -5], [12.4, 44.8, -5]], 0.6, 0.6, { hard: true }), ell('iron', [12.4, 44.2, -5], [1.2, 1.3, 1.2], { hard: true }),
    ...barnacles('barn', [[[15, 51, -3], [1, 0.2, 0.7], 1.2], [[16, 49, -4.2], [1, 0.1, 0.1], 0.9]]),
  ],
  'thigh*': [path('breeks', [[4.2, 17, 0], [5, 9.6, 0.9]], 4, 3.1)],
  'shin*': [path('boot', [[5, 9.8, 0.8], [5.2, 2.8, -0.1]], 2.8, 2.5), hoop('bootlip', [5, 9.6, 0.8], 2.9, 1.1, 'y', { h: 1.2 }), slab('brass', [5.1, 6.6, 3.1], [1, 0.8, 0.4], 0.2), hoop('strap', [5.1, 6.6, 0.4], 2.7, 0.5, 'y')],
  'foot*': [loft('boot', 'z', [[-3, 5.2, 2, 2.2, 2, 1.9], [0, 5.3, 2.3, 2.9, 2.5, 2.2], [4, 5.5, 1.7, 3, 1.8, 1.6], [6.6, 5.6, 1.3, 2, 1, 1.2]], { hard: true }), loft('sole', 'z', [[-3.2, 5.2, 0.5, 2.4, 0.6, 0.5], [1, 5.3, 0.5, 3, 0.6, 0.5], [5, 5.5, 0.5, 3, 0.6, 0.5], [7, 5.6, 0.5, 1.8, 0.6, 0.5]], { hard: true })],
  tails: { K: 1.5, shapes: [skirt('coat', { cz: 0.6, cz1: -1.6, y0: 22, y1: 4.4, a0: [9.2, 7.4], a1: [11.4, 10.4], open: 1.75, folds: 7, deep: 0.9, torn: 4.4, thick: 0.62, seed: 1 }), strand('kelp', [-3, 16, -8.6], [-4, 5, -10.6], 1, { face: [0, 0, -1], seed: 6 })] },
  'flap*': [skirt('coat', { cz: 0.8, y0: 21, y1: 7, a0: [9.3, 7.8], a1: [11.6, 9.4], open: 2.42, at: PI * 1.56, folds: 7, deep: 0.7, torn: 4, thick: 0.62, seed: 2 })],
  // A diver's: three bars, and something in it that never was a flame.
  lantern: [
    ...links('iron', [9.2, 17.4, 5.6], [9.2, 14.4, 5.6], 0, 0.7), hoop('brass', [9.2, 12.8, 5.6], 1.4, 0.5, 'z'), loft('brass', 'y', [[10.6, 9.2, 5.6, 2.9, 2.9, 2.9], [11.6, 9.2, 5.6, 2.3, 2.3, 2.3], [12.6, 9.2, 5.6, 1, 1, 1]], { hard: true }),
    ell('light', [9.2, 7.8, 5.6], [2.15, 2.9, 2.15], { hard: true }), slab('brass', [9.2, 4.6, 5.6], [2.7, 0.7, 2.7], 0.3), ...[[2.3, 0], [-2.3, 0], [0, 2.3], [0, -2.3]].map(([x, z]) => path('brass', [[9.2 + x, 4.8, 5.6 + z], [9.2 + x, 10.6, 5.6 + z]], 0.42, 0.42, { hard: true })), hoop('brass', [9.2, 7.8, 5.6], 2.5, 0.4, 'y'),
  ],
  link: { at: [0, 0, 0], bounds: [-4, 4, -4, 4, -5, 5], shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => { const q = Math.hypot(max(0, abs(z) - 1.5), x) - 1.25; return Math.hypot(q, y) - 0.62; } }] },
};
const oil = slimed(KELP, over((q) => abs(sin(q.x * 0.5 + q.z * 0.4 + q.y * 0.05)) < 0.1, cloth(OIL, -0.16, 0.5), cloth(OIL, -0.02, 0.5)), { much: 0.36, size: 3 });
const skin = (q) => toneAt(DROWNED, lit(q, 0.02, { base: 0.5, top: 0.16, front: 0.14, fold: 0.5, mottle: 0.26, size: 2 }));
const paint = {
  coat: oil, hem: slimed(KELP, plain(OIL, 0.12), { much: 0.34, size: 2.4 }), breeks: cloth(MURK, 0.14), shirt: over((q) => q.y < 23 + 2 * sin(q.x) || abs(q.x - 0.3) < 0.5, cloth(PALE, -0.3), cloth(PALE, -0.16)), button: metal(BRONZE, 0.1),
  skin, nose: (q) => toneAt(CORAL, lit(q, 0.1)), socket: only(0x10181c), eye: glowing(SEA_L, 0.3), maw: only(0x0c0808), tooth: only(0xb0a070), kelp: plain(KELP, 0.08, { mottle: 0.4, size: 1.2 }), barn: barnacled(BONE),
  coral: coralled(CORAL, 0.02), rope: over((q) => Math.floor((q.x + q.y * 2.2 + q.z) * 0.9) % 2 === 0, plain(OIL, 0.16), plain(OIL, 0)), strap: worn(RUST, -0.1), brass: metal(BRONZE, 0.12), hat: slimed(KELP, worn(MURK, 0.04, 0.16, 2.6), { much: 0.28 }), band: worn(RUST, 0), boot: worn(MURK, 0, 0.1, 3), bootlip: worn(MURK, 0.16), sole: only(0x12100e),
  iron: slimed(KELP, worn(RUST, -0.04, 0.34, 1.3), { much: 0.22, size: 1.8 }), edge: metal(RUST, 0.16), wood: worn(KELP, -0.2), bell: worn(PATINA, 0, 0.3), rim: metal(BRONZE, 0.18), gloom: only(0x08100e), light: glowing(SEA_L, 0.16),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
const anchorThing = thing(() => SPEC, 'anchor');
const linkThing = thing(() => SPEC, 'link');
const at = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** A chain from his hand to (x, y, z), `n` links of it, sagging by `sag`. */
function chain(put, m, [x, y, z], n, sag) {
  m.model.parts.handR.getWorldPosition(V);
  const [hx, hy, hz] = [V.x, V.y, V.z];
  const size = m.baseScale || 2.1;
  const yaw = Math.atan2(x - hx, z - hz);
  const tilt = -Math.atan2(y - hy, Math.hypot(x - hx, z - hz));
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; put(`link${i}`, linkThing, hx + (x - hx) * k, hy + (y - hy) * k - sin(k * PI) * sag, hz + (z - hz) * k, { ry: yaw, rx: tilt + cos(k * PI) * sag * 0.12, rz: i % 2 ? PI / 2 : 0, s: size }); }
}
/** Where the anchor is as it goes round him, `s` seconds from the blow. */
const swung = (s) => { const k = ramp(-0.62, 0.62, s); return [-2.2 - k * TAU * 1.6, 6.6 * ramp(-0.7, -0.1, s) * (1 - ramp(0.44, 0.7, s)) + 1]; };
const moves = {
  // Over his hat, with everything he has, as you would break ground in January.
  anchorfall: {
    wind: 1,
    rows: [
      [-1, null], [-0.56, { up: -0.16, chest: [0.1, 0.4, 0], 'handR>': [-9, 24, -6], 'handR@': [-0.4, -0.3, -1], head: [0, -0.3, 0], foot0: [0.06, 0, 0.2, 0] }, 'io'],
      [-0.2, { up: 0.04, fwd: -0.2, pitch: -0.16, chest: [-0.24, 0.1, 0], 'handR>': [-4.4, 48, -1], 'handR@': [0, 0.7, -1], head: [-0.2, 0, 0], foot0: [0.06, 0, 0.2, 0], 'tails': [0.3, 0, 0] }, 'io'],
      [-0.08, { up: 0.06, fwd: -0.22, pitch: -0.2, chest: [-0.3, 0.1, 0], 'handR>': [-4.4, 48.6, -2.4], 'handR@': [0, 0.5, -1], head: [-0.2, 0, 0], foot0: [0.06, 0, 0.3, 0] }],
      [0, { up: -0.36, fwd: 0.34, pitch: 0.34, chest: [0.3, 0, 0], 'handR>': [-3.6, 27.5, 13], 'handR@': [0, -0.24, 1], head: [-0.4, 0, 0], foot0: [0.06, 0, 0.56, 0], gut: [0.16, 0, 0], tails: [-0.3, 0, 0] }, 'in'],
      [0.1, { up: -0.4, fwd: 0.36, pitch: 0.36, chest: [0.32, 0, 0], 'handR>': [-3.6, 27.5, 13], 'handR@': [0, -0.24, 1], head: [-0.4, 0, 0], foot0: [0.06, 0, 0.56, 0], shake: 0.03 }, 'out'],
      [0.36, { up: -0.34, fwd: 0.3, pitch: 0.3, chest: [0.3, 0, 0], 'handR>': [-3.6, 28, 12], 'handR@': [0, -0.22, 1], head: [-0.5, 0, 0], foot0: [0.06, 0, 0.56, 0] }], [0.9, null, 'io'],
    ],
  },
  // Out on the end of its chain and all the way round him, and then some.
  chainsweep: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.7, { up: -0.2, turn: 0.5, chest: [0.1, 0.5, 0], let: 1, 'handR>': [-13, 22, -5], 'handR@': [-0.6, -0.2, -1], 'handL>': [11, 24, 8], 'feet*': [0.16, 0, 0, 0] }, 'io'],
      [-0.56, { up: -0.24, turn: 0.6, chest: [0.1, 0.6, 0], let: 1, 'anchor~': -1, 'handR>': [-14, 26, -4], 'handR@': [-1, 0, -0.4], 'handL>': [11, 26, 8], 'feet*': [0.16, 0, 0, 0] }, 'in'],
      [-0.1, { up: -0.3, spin: -PI * 0.9, roll: 0.16, chest: [0.16, 0.1, 0], let: 1, 'anchor~': -1, 'handR>': [-16, 30, 5], 'handR@': [-1, 0, 0], 'handL>': [13, 30, -3], head: [0, -0.4, 0], tails: [0.5, 0, 0], 'flap*': [0, 0, 0.3], 'feet*': [0.16, 0, 0, 0], free: 1, lantern: [0, 0, 0.7] }, 'in'],
      [0.24, { up: -0.3, spin: -TAU * 0.98, roll: 0.18, chest: [0.16, 0, 0], let: 1, 'anchor~': -1, 'handR>': [-16, 30, 7], 'handR@': [-1, 0, 0], 'handL>': [13, 30, -3], head: [0, -0.4, 0], tails: [0.6, 0, 0], 'flap*': [0, 0, 0.4], 'feet*': [0.16, 0, 0, 0], free: 1, lantern: [0, 0, 0.8] }, 'lin'],
      [0.56, { up: -0.2, spin: -TAU * 1.5, roll: 0.06, chest: [0.1, -0.2, 0], let: 1, 'anchor~': -1, 'handR>': [-14, 27, 6], 'handR@': [-1, 0, 0.3], 'handL>': [12, 26, 4], 'feet*': [0.16, 0, 0, 0], free: 1 }, 'out'],
      [0.74, { up: -0.2, spin: -TAU * 1.94, chest: [0.16, -0.3, 0], 'handR>': [-11, 20, 7], 'handR@': [-0.4, -0.3, 1], 'feet*': [0.16, 0, 0, 0] }, 'out'], [1.1, { spin: -TAU * 2 }, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -0.58 || s > 0.68) return;
      const [a, r] = swung(s);
      const o = at(m);
      const [x, y, z] = [o.x + sin(o.yaw + a) * r, m.y + 1.5 - 0.7 * ramp(-0.5, 0, s), o.z + cos(o.yaw + a) * r];
      put('swung', anchorThing, x, y, z, { ry: o.yaw + a, rx: 0.1, rz: PI / 2 * ramp(-0.5, 0, s), s: m.baseScale || 2.1 });
      chain(put, m, [x, y, z], 12, 0.3);
    },
  },
  // Thrown the length of the hall; and then it comes home, and brings whoever it met.
  anchorcast: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { up: -0.2, fwd: -0.3, pitch: -0.06, chest: [-0.1, -0.9, 0], head: [0, 0.8, 0], let: 1, 'handR>': [-13, 28, -11], 'handR@': [-0.2, 0.3, -1], 'handL>': [8, 30, 12], foot0: [0, 0, 0.3, 0], foot1: [0, 0, -0.3, 0] }, 'io'],
      [-0.26, { up: -0.28, fwd: -0.42, pitch: -0.1, chest: [-0.1, -1.1, 0], head: [0, 1, 0], let: 1, 'handR>': [-13, 30, -12], 'handR@': [-0.1, 0.4, -1], 'handL>': [6, 31, 13], foot0: [0, 0, 0.34, 0], foot1: [0, 0, -0.3, 0], tails: [0.2, 0, 0] }, 'out'],
      [-0.1, { up: -0.1, fwd: 0.2, pitch: 0.16, chest: [0.1, 0.3, 0], head: [0, -0.2, 0], let: 1, 'handR>': [-7, 36, 12], 'handR@': [0, 0.1, 1], 'handL>': [14, 26, -4], foot0: [0, 0, 0.46, 0], foot1: [0, 0, -0.2, 0], tails: [0.4, 0, 0] }, 'in'],
      [-0.08, { up: -0.1, fwd: 0.24, pitch: 0.18, chest: [0.1, 0.36, 0], head: [0, -0.2, 0], let: 1, 'anchor~': -1, 'handR>': [-7, 35, 13], 'handR@': [0, 0, 1], 'handL>': [14, 26, -4], foot0: [0, 0, 0.46, 0], foot1: [0, 0, -0.2, 0] }],
      [0.24, { up: -0.16, fwd: 0.36, pitch: 0.24, chest: [0.16, 0.5, 0], head: [-0.1, -0.3, 0], let: 1, 'anchor~': -1, 'handR>': [-6, 32, 14], 'handR@': [0, 0, 1], 'handL>': [6, 27, 13], foot0: [0, 0, 0.5, 0], foot1: [0, 0, -0.2, 0] }, 'out'],
      [0.44, { up: -0.2, fwd: -0.3, pitch: -0.2, chest: [-0.2, -0.5, 0], head: [0.2, 0.4, 0], let: 1, 'anchor~': -1, 'handR>': [-12, 24, -2], 'handR@': [0, 0, 1], 'handL>': [3, 27, 12], foot0: [0, 0, 0.5, 0], foot1: [0, 0, -0.2, 0] }, 'io'],
      [0.74, { up: -0.2, fwd: -0.34, pitch: -0.16, chest: [-0.1, -0.5, 0], let: 1, 'anchor~': -1, 'handR>': [-12, 24, 2], 'handR@': [0, 0, 1], 'handL>': [10, 26, 9], foot0: [0, 0, 0.4, 0] }, 'io'],
      [0.8, { up: -0.2, fwd: -0.36, chest: [0, -0.5, 0], let: 1, 'handR>': [-12, 24, 0], 'handR@': [0, 0, 1], 'handL>': [10, 26, 9], foot0: [0, 0, 0.3, 0] }], [1.3, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -0.1 || s > 0.79) return;
      const o = at(m);
      const size = m.baseScale || 2.1;
      const d = 2.6 + 16.6 * (s < 0.4 ? 1 - (1 - clamp((s + 0.1) / 0.26, 0, 1)) ** 2 : 1 - ramp(0.4, 0.8, s) ** 1.4);
      const y = m.y + 0.4 + (s < 0.16 ? 2.6 * (1 - clamp((s + 0.1) / 0.26, 0, 1)) + 0.7 * sin(clamp((s + 0.1) / 0.26, 0, 1) * PI) : 0.3 * ramp(0.4, 0.5, s) + 1.8 * ramp(0.64, 0.8, s));
      const [x, z] = [o.x + sin(o.yaw) * d, o.z + cos(o.yaw) * d];
      // It lies over on one fluke, and ploughs.
      put('thrown', anchorThing, x - sin(o.yaw) * 1.4, y, z - cos(o.yaw) * 1.4, { ry: o.yaw, rx: 0.16, rz: s < 0.16 ? (s + 0.1) * 24 : 1.2, s: size });
      chain(put, m, [x - sin(o.yaw) * 2.2, y, z - cos(o.yaw) * 2.2], 30, s > 0.36 && s < 0.7 ? 0.1 : 0.8 * (d / 19));
    },
  },
  // He has been holding that in since the cliff went.
  bilgeflood: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.66, { up: -0.16, pitch: 0.24, chest: [0.24, 0, 0], head: [0.4, 0, 0], let: 1, 'handL>': [5, 24, 12.4], 'handR>': [-13, 22, 5], 'handR@': [-0.1, -0.5, 1], 'gut~': 0.1, 'feet*': [0.1, 0, 0, 0] }, 'io'],
      [-0.2, { up: 0.02, fwd: -0.24, pitch: -0.24, chest: [-0.3, 0, 0], head: [-0.5, 0, 0], hat: [-0.2, 0, 0], jaw: [0.1, 0, 0], let: 1, 'handL>': [5, 27, 13.4], 'handR>': [-13, 23, 3], 'handR@': [-0.1, -0.4, 1], 'gut~': 0.26, glow: 0.3, shake: 0.03, 'feet*': [0.14, 0, 0, 0] }, 'io'],
      [0, { up: -0.24, fwd: 0.34, pitch: 0.3, chest: [0.3, 0, 0], head: [-0.6, 0, 0], jaw: [0.8, 0, 0], beard: [-0.7, 0, 0], let: 1, 'handL>': [6, 21, 11], 'handR>': [-13, 24, 4], 'handR@': [-0.1, -0.6, 1], 'gut~': 0, glow: 0.5, foot0: [0.14, 0, 0.44, 0], foot1: [-0.14, 0, 0, 0] }, 'in'],
      [0.56, { up: -0.28, fwd: 0.36, pitch: 0.34, chest: [0.34, 0, 0], head: [-0.56, 0, 0], jaw: [0.9, 0, 0], beard: [-0.7, 0, 0], let: 1, 'handL>': [6, 20, 11], 'handR>': [-13, 24, 4], 'handR@': [-0.1, -0.6, 1], 'gut~': -0.14, shake: 0.03, foot0: [0.14, 0, 0.44, 0], foot1: [-0.14, 0, 0, 0] }],
      [1.1, null, 'io'],
    ],
  },
  // Once, for whoever it is. He never says who.
  graveknell: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.7, { up: 0.02, chest: [-0.06, 0.3, 0], head: [-0.3, 0.3, 0.1], hat: [0, 0, 0], let: 1, 'handL>': [12, 47, -3], 'handR>': [-12, 30, 7], 'handR@': [-0.1, -1, 0.4] }, 'io'],
      [-0.28, { up: 0.1, chest: [-0.16, 0.44, 0.1], head: [-0.4, 0.3, 0.1], let: 1, 'handL>': [12, 48.6, -4], bell: [0.2, 0, -0.9], crook: [0, 0, -0.06], 'handR>': [-12, 32, 7], 'handR@': [-0.1, -1, 0.4] }, 'io'],
      [0, { up: -0.2, chest: [0.2, 0.1, -0.06], head: [0.3, 0.1, 0], let: 1, 'handL>': [14, 34, 4], bell: [0.1, 0, 1], crook: [0.1, 0, 0.1], 'handR>': [-11, 29, 8], 'handR@': [-0.1, -1, 0.5], glow: 1, shake: 0.03 }, 'in'],
      [0.24, { up: -0.16, chest: [0.18, 0.1, 0], head: [0.34, 0, 0], let: 1, 'handL>': [14, 32, 4], bell: [0, 0, -0.8], 'handR>': [-11, 29, 8], 'handR@': [-0.1, -1, 0.5], glow: 0.6 }, 'io'],
      [0.5, { up: -0.14, chest: [0.16, 0.1, 0], head: [0.3, 0, 0], let: 1, 'handL>': [13, 30, 4], bell: [0, 0, 0.5], 'handR>': [-11, 29, 8], 'handR@': [-0.1, -1, 0.5] }, 'io'], [1.15, null, 'io'],
    ],
  },
};
const habits = [
  // Who is it? He holds the light up to see.
  ['looks', [[0.3, null], [1, { chest: [0.1, 0.3, 0], head: [0.1, 0.4, 0], 'handL>': [9, 33, 13], 'lantern+': [-0.4, 15, 8], foot0: [0, 0, 0.2, 0] }, 'io'], [1.9, { chest: [0.14, -0.4, 0], head: [0.1, -0.4, 0.1], 'handL>': [7, 34, 13], 'lantern+': [-8, 16, 7], foot0: [0, 0, 0.2, 0] }, 'io'], [3.1, null, 'io']]],
  // And where shall we put them?
  ['digs', [[0.3, null], [0.8, { chest: [0.1, 0.2, 0], head: [0.3, 0, 0], 'handR>': [-7, 33, 12], 'handR@': [0.1, -1, 0.5] }, 'io'], [1, { up: -0.12, chest: [0.26, 0.1, 0], head: [0.3, 0, 0], 'handR>': [-7, 28, 13], 'handR@': [0.1, -1, 0.44] }, 'in'], [1.5, { chest: [0.16, 0.1, 0], head: [0.3, 0.2, 0], 'handR>': [-7, 32, 12], 'handR@': [0.1, -1, 0.5] }, 'io'], [1.7, { up: -0.12, chest: [0.26, 0.1, 0], head: [0.3, 0.1, 0], 'handR>': [-7, 28, 13], 'handR@': [0.1, -1, 0.44] }, 'in'], [2.9, null, 'io']]],
  ['hiccups', [[0.3, null], [0.8, { 'handL>': [5, 25, 12.6], head: [0.2, 0, 0], 'gut~': 0.08 }, 'io'], [0.94, { up: 0.06, 'handL>': [5, 27, 13.4], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], 'gut~': 0.14, 'hat+': [0, 1.6, 0] }, 'snap'], [1.3, { 'handL>': [5, 25, 12.6], head: [0.1, 0, 0] }, 'io'], [1.8, { 'handL>': [5, 25, 12.6], head: [0.2, -0.3, 0] }, 'io'], [1.94, { up: 0.04, 'handL>': [5, 27, 13.4], head: [-0.3, -0.3, 0], jaw: [0.4, 0, 0], 'gut~': 0.12, 'hat+': [0, 1.2, 0] }, 'snap'], [2.8, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.7, joints, pieces, paint, bounds: [-20, 20, -1, 64, -18, 20],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.6, toe: 5, heel: 3 }],
  chains: [
    { joints: ['tails'], sway: 0.05, trail: -0.16, lift: 0.05, weight: 0.8, stiff: 40 }, { joints: ['flapL'], sway: 0.03, weight: 0.5, stiff: 40 }, { joints: ['flapR'], sway: 0.03, weight: 0.5, stiff: 40 },
    { joints: ['bell'], axis: 'z', sway: 0.16, lift: 0.05, stiff: 26, damp: 2.4, weight: 0.9, jolt: 1 }, { joints: ['lantern'], axis: 'z', sway: 0.12, stiff: 30, damp: 3, weight: 0.9, trail: 0.2 }, { joints: ['beard'], sway: 0.06, weight: 0.5, trail: 0.2, stiff: 40 }, { joints: ['gut'], lift: 0.02, stiff: 120, damp: 6, jolt: 0.5 },
  ],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 4, pole: [1, -0.8, -0.6] }],
  grips: [{ arm: 'armL', fore: 'foreL', hand: 'handL', on: 'anchor', at: [0, 0, 9], pole: [1, -0.6, -0.2] }],
  neck: [['chest', 0.25], ['head', 0.6]],
  gait: { roll: 1.6, sway: 1.4, lean: 0.3 },
  stand: { let: 1, 'handR>': [-10.6, 26, 9], 'handR@': [-0.16, 0.72, -0.7], 'handL>': [12.6, 20.4, 5] },
  hunt: { let: -1, chest: [0.1, -0.2, 0], head: [-0.06, 0.2, 0], 'handR>': [-9, 23, 9], 'handR@': [0.62, 0.3, 1], up: -0.06, 'feet*': [0.06, 0, 0, 0] },
  moves, habits,
  tick(m) { clears(m, 0.05, [['lantern', [0, -13.6, 0], 0], ['tails', [0, -16.6, -8], 17], ['tails', [6, -16.6, -6], 17], ['tails', [-6, -16.6, -6], 17], ['flapL', [1.5, -13.4, -3], 13], ['flapR', [-1.5, -13.4, -3], 13], ['anchor', [0, -2, 30], 0], ['anchor', [-9.6, -2.6, 20], 0], ['anchor', [9.6, -2.6, 20], 0]]); },
  dies: {
    gone: 2.8, falls: 1,
    rows: [
      [0, null], [0.3, { up: -0.1, pitch: -0.14, chest: [-0.2, 0, 0], head: [-0.5, 0, 0], jaw: [0.6, 0, 0], let: 1, 'handL>': [5, 25, 12], 'handR>': [-13, 22, 2], 'handR@': [-0.3, -0.6, 1], 'gut~': 0.2, glow: 0.8 }, 'out'],
      [0.72, { up: -0.62, pitch: 0.16, chest: [0.3, 0, 0], head: [0.2, 0, 0], jaw: [0.9, 0, 0], beard: [-0.5, 0, 0], let: 1, 'handL>': [6, 23, 11], 'handR>': [-14, 18, 6], 'handR@': [-0.5, -0.1, 1], 'gut~': 0, glow: 0.6, 'feet*': [0.1, 0, -0.4, 0.6], free: 1 }, 'in'],
      [1.1, { up: -0.7, pitch: 0.4, chest: [0.4, 0, 0], head: [0.4, 0, 0], jaw: [0.7, 0, 0], let: 1, 'handL>': [12, 20, 10], 'handR>': [-14, 18, 8], 'handR@': [-0.5, -0.2, 1], 'gut~': -0.1, 'feet*': [0.1, 0, -0.5, 0.8], free: 1, 'hat+': [0, 1, 1] }, 'io'],
      [1.5, { up: -0.8, fwd: 0.2, pitch: 1.3, chest: [0.1, 0, 0], head: [-0.2, 0.4, 0], let: 1, 'handL>': [15, 32, 10], 'handR>': [-15, 30, 8], 'handR@': [-0.6, 1, 0.4], 'gut~': -0.1, 'feet*': [0.1, 0.1, -0.7, 1.2], free: 1, 'hat+': [0, 4, 3], hat: [0.5, 0.2, 0.3], bell: [0, 0, 0.9], glow: 0.1 }, 'in'],
      [2.8, { up: -0.84, fwd: 0.2, pitch: 1.36, chest: [0.1, 0, 0], head: [-0.2, 0.4, 0], let: 1, 'handL>': [15, 32, 10], 'handR>': [-15, 30, 8], 'handR@': [-0.6, 1, 0.4], 'gut~': -0.2, 'feet*': [0.1, 0.1, -0.7, 1.2], free: 1, 'hat+': [0, 4, 3], hat: [0.5, 0.2, 0.3], glow: -0.3 }, 'io'],
    ],
    balls: [['chest', 0, 6, 2, 6.4], ['gut', 0, 0, 4, 5], ['hips', 0, 0, 1, 6], ['head', 0, 3, 2, 4.4], ['handL', 0, 0, 0, 2], ['handR', 0, 0, 0, 2], ['anchor', 9, 0, 22, 1], ['anchor', -9, 0, 22, 1], ['footL', 0, 0, 2, 2], ['bell', 0, -8, 0, 4]],
    // Most of him was water.
    then(m, u, { fl }) {
      const g = m.game;
      if (u > 0.5 && !fl.spills) { fl.spills = true; boom(g, SEA, m.x + sin(m.yaw) * 2, m.y, m.z + cos(m.yaw) * 2, 3.4, { k: 0.8, crack: false }); tone(g, 120, 0.7, 'sawtooth', 0.12, -70); }
      if (u > 1.46 && !fl.down) { fl.down = true; boom(g, SEA, m.x + sin(m.yaw) * 2.4, m.y, m.z + cos(m.yaw) * 2.4, 4.6, { k: 1 }); thud(g, 36, 110, 0.3); tone(g, 196, 2, 'sine', 0.16, -8); }
    },
  },
  strikers: [['anchor', 'blade']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('tollkeeper', SPEC, {
  look: L, rageText: 'There is room for all of you!', height: 2.75, flare: [0.2, 0.6, 0.5],
  tones: { anchorfall: [96, 0.6, 'sawtooth'], chainsweep: [150, 0.9, 'triangle'], anchorcast: [120, 0.9, 'sawtooth'], bilgeflood: [70, 1, 'sawtooth'], graveknell: [98, 1, 'sine'] },
  live(m, i) {
    const p = m.model.parts;
    drip(m, SEA, p.beard.localToWorld(V.set(0, -0.3, 0.1)).clone(), { rate: 5, r: 0.5, size: 0.09 });
    if (i.wind === 'graveknell') gather(m, L, p.bell.localToWorld(V.set(0, -0.45, 0)).clone(), { rate: 26, r: 2.6 });
    if (i.wind === 'bilgeflood' && i.at > -0.7) drip(m, SEA, i.head(), { rate: 50, r: 0.5, size: 0.13, key: 'bilge' });
    if ((i.wind === 'chainsweep' && i.at > -0.4) || (i.hit === 'chainsweep' && i.at < 0.5)) { const [a, r] = swung(i.at); rise(m, IRON, { x: m.x + sin(m.yaw + a) * r, y: m.y + 0.2, z: m.z + cos(m.yaw + a) * r }, { rate: 70, r: 0.5, up: 2, size: 0.1, g: 6, key: 'scrapes' }); }
  },
  strikes: {
    anchorfall(m, { g, marks: [q], sfx, shake }) {
      boom(g, BONEY, q.x, q.y, q.z, q.r, { k: 1.1 });
      later(g, 0.05, () => { boom(g, IRON, q.x, q.y, q.z, q.r * 0.6, { k: 1, crack: false, light: 2 }); scatter(g, q.x, q.y + 0.4, q.z, SEA.chips, 12, 5, 0.14, 0.9, 10, 5); });
      thud(g, 38, 150, 0.32);
      sfx(620, 0.5, 'triangle', 0.1, -60);
      shake(0.8);
    },
    chainsweep(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 8; n++) later(g, n * 0.045, () => {
        const a = yaw + swung(n * 0.045)[0];
        edge(g, IRON, x, y + 1, z, a + 0.4, s.r - 0.5, { sweep: 1.2, thick: 1.8, life: 0.26 });
        boom(g, n % 2 ? IRON : BONEY, x + sin(a) * (s.r - 1.4), y, z + cos(a) * (s.r - 1.4), 1.8, { k: 0.4, crack: n % 2 === 0, light: 1 });
        if (n % 2) sfx(210 + n * 12, 0.16, 'square', 0.06, -60);
      });
      g.vfx.ring(x, y + 0.14, z, { color: IRON.hue, r0: 1, r1: s.r, life: 0.5, thick: 0.3 });
      thud(g, 56, 170, 0.2);
      shake(0.5);
    },
    anchorcast(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, IRON, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.16, k: 0.55 });
      const [ex, ez] = [x + sin(yaw) * (s.l - 2), z + cos(yaw) * (s.l - 2)];
      later(g, 0.16, () => { boom(g, BONEY, ex, y, ez, 2.2, { k: 0.9 }); thud(g, 48, 190, 0.24); shake(0.5); });
      // The chain goes taut, and home it comes.
      later(g, 0.4, () => { sfx(300, 0.4, 'sawtooth', 0.09, 300); lane(g, SEA, ex, y, ez, yaw + PI, 0, s.l - 4, s.w * 0.8, { secs: 0.34, k: 0.5, tear: false, streak: false }); });
      sfx(180, 0.3, 'sawtooth', 0.12, 260);
      shake(0.4);
    },
    bilgeflood(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.04 * abs(n - 1), () => {
        wave(g, x, y, z, a, 1.6, s.l, { w: s.w, color: SEA.hue, foam: SEA.hi, secs: 0.34, tall: 0.9 });
        lane(g, SEA, x, y, z, a, 1.4, s.l, s.w, { secs: 0.34, k: 0.4, tear: false });
      }));
      sfx(90, 0.9, 'sawtooth', 0.16, 60);
      later(g, 0.1, () => sfx(420, 0.6, 'triangle', 0.07, -300));
      shake(0.5);
    },
    graveknell(m, { g, s, x, y, z, sfx, shake }) {
      ringOf(g, L, x, y, z, s.r0, s.r, { secs: 0.24, n: 12, k: 0.5 });
      for (let n = 0; n < 3; n++) later(g, n * 0.16, () => g.vfx.ring(x, y + 0.5 + n * 0.8, z, { color: n % 2 ? L.hi : L.hue, r0: 1, r1: s.r, life: 0.7, thick: 0.12, gain: 0.7 }));
      for (const [hz, v] of [[98, 0.24], [196, 0.14], [233, 0.1], [392, 0.06]]) sfx(hz, 2, 'sine', v, -6);
      shake(0.6);
    },
  },
});
