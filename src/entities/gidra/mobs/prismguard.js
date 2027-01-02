import { ell, loft, path, slab, hoop } from '../../giantForm.js';
import { boom, lane, thud } from '../../grand/looks.js';
import { blade, shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, GLASS, NIGHT, SILVER, VIOLET_L, cloth, crystal, glowing, metal, plain } from '../paint.js';
import { puppetMob } from '../puppet.js';

/** The Prism Sentry: a suit of silver that the vault grew somebody to fill, and a glaive cut from one long crystal. */
const L = GIDRA_LOOKS.prism;
const joints = {
  hips: [null, [0, 20, 0]],
  chest: ['hips', [0, 24, 0]],
  head: ['chest', [0, 35, 0.6]],
  'arm*': ['chest', [6, 32.4, 0]],
  'fore*': ['arm*', [7.6, 25.6, 0.4]],
  'hand*': ['fore*', [7.8, 18.6, 1.6]],
  glaive: ['handR', [-7.8, 18.2, 1.8]],
  'thigh*': ['hips', [2.8, 19, 0]],
  'shin*': ['thigh*', [3.2, 10.8, 0.8]],
  'foot*': ['shin*', [3.3, 2.4, -0.2]],
  cloak: ['chest', [0, 33, -3]],
  tabard: ['hips', [0, 19.4, 3]],
};
const pieces = {
  hips: [loft('mail', 'y', [[16.6, 0, 0, 3, 2.6, 2.6], [19, 0, 0, 4.2, 3, 3], [22, 0, 0, 3.8, 2.9, 2.8], [24.6, 0, 0, 3.6, 2.8, 2.6]]), hoop('plate', [0, 20.8, 0], 3.7, 0.9, 'y', { sq: 0.8, h: 1.2 }), shard('gem', [0, 20.8, 3.4], [0, 0, 1], 1.6, 1.1, { n: 4, back: 1 }), ...[-1, 1].map((s) => blade('plate', [s * 3.6, 21, 0.4], [s * 5.4, 13.4, 0.6], 2.6, 0.8, [s, 0.2, 0]))],
  chest: [
    loft('plate', 'y', [[23.4, 0, 0, 3.5, 2.9, 2.6], [27, 0, 0.3, 4.6, 3.6, 3], [30.6, 0, 0.3, 5.8, 4, 3.4], [33, 0, 0, 5, 3, 3], [34.4, 0, 0, 2.2, 2, 2]]),
    shard('gem', [0, 29.6, 3.6], [0, 0, 1], 2, 1.5, { n: 6, back: 1, tip: 0.6 }), hoop('trim', [0, 34, 0], 2.3, 0.6, 'y'),
    path('trim', [[-4.4, 32.4, 2.6], [0, 27, 4.2], [4.4, 32.4, 2.6]], 0.5, 0.5, { hard: true }),
  ],
  head: [
    ell('dark', [0, 38, 0.6], [2, 2.6, 2.1]), loft('plate', 'y', [[35.4, 0, 0.5, 1.9, 2, 2], [37.6, 0, 0.5, 2.6, 2.7, 2.6], [40.4, 0, 0.3, 2.3, 2.3, 2.4], [42, 0, 0, 1, 1, 1.2]], { hard: true }),
    slab('slit', [0, 38.2, 2.8], [1.9, 0.34, 0.8], 0.1), slab('slit', [0, 36.9, 3], [0.3, 1.2, 0.6], 0.1),
    shard('crest', [0, 40.6, -0.6], [0, 1, -0.42], 8, 1.3, { n: 4, back: 1, tip: 0.7, flat: 0.6 }), ...[-1, 1].map((s) => shard('crest', [s * 1.9, 39.6, -0.4], [s * 0.7, 1, -0.5], 5.4, 0.9, { n: 4, back: 1, tip: 0.7 })),
  ],
  'arm*': [path('mail', [[6, 32.4, 0], [7.6, 25.6, 0.4]], 2, 1.5), ell('plate', [6.6, 32.8, 0], [3, 2.6, 3], { hard: true }), shard('crest', [7.4, 33.8, -0.2], [0.9, 1, -0.2], 5.6, 1.5, { n: 5, back: 1.4, tip: 0.7 }), slab('trim', [7, 30.2, 0], [2.3, 0.5, 2.3], 0.4)],
  'fore*': [path('mail', [[7.6, 25.6, 0.4], [7.8, 19, 1.5]], 1.4, 1.1), loft('plate', 'y', [[19.4, 7.8, 1.5, 1.4, 1.5, 1.4], [23, 7.7, 1, 2, 2, 1.9], [26, 7.6, 0.5, 2.1, 2, 2.2]], { hard: true }), shard('crest', [7.8, 25.6, -1], [0.2, 0.3, -1], 3, 0.9, { n: 4, back: 1 })],
  'hand*': [slab('glove', [7.8, 18.1, 1.8], [1.2, 1.5, 1.6], 0.6), slab('plate', [8.6, 18.8, 1.8], [0.6, 0.9, 1.5], 0.3)],
  // Held level with the floor as it is carved: the blade before it, +z.
  glaive: { at: [-7.8, 18.2, 1.8], bounds: [-16, 0, 8, 28, -28, 46], shapes: [
    path('pole', [[-7.8, 18.2, -20], [-7.8, 18.2, 26]], 0.62, 0.62, { hard: true }), ...[-19, -4, 9, 24].map((z) => hoop('trim', [-7.8, 18.2, z], 0.62, 0.36, 'z')),
    shard('tip', [-7.8, 18.2, -20], [0, 0, -1], 4, 1, { n: 4, back: 0.5, tip: 0.8 }),
    blade('blade', [-7.8, 17.8, 25], [-7.8, 15, 42], 3.2, 0.9, [1, 0, 0], { at: 0.34, root: 0.3 }), shard('crest', [-7.8, 19, 26.6], [0, 0.8, 0.5], 4.6, 0.8, { n: 4, back: 0.6 }), ell('gem', [-7.8, 18.4, 25.4], [1.1, 1.2, 1.3], { hard: true }),
  ] },
  'thigh*': [path('mail', [[2.8, 19, 0], [3.2, 10.8, 0.8]], 2.2, 1.6), blade('plate', [3.2, 18, 1.8], [3.3, 11.4, 2], 2.2, 0.8, [0.2, 0, 1])],
  'shin*': [path('mail', [[3.2, 10.8, 0.8], [3.3, 2.6, -0.2]], 1.5, 1.1), loft('plate', 'y', [[3, 3.3, -0.1, 1.5, 1.6, 1.4], [6.6, 3.3, 0.2, 1.9, 1.9, 1.7], [10, 3.2, 0.7, 1.9, 2, 1.7]], { hard: true }), shard('crest', [3.2, 10.6, 2], [0.1, 0.5, 1], 3, 1.1, { n: 4, back: 1 })],
  'foot*': [loft('plate', 'z', [[-2, 3.3, 1.4, 1.3, 1.3, 1.3], [0, 3.3, 1.5, 1.6, 1.7, 1.4], [3, 3.3, 0.9, 1.5, 1, 0.9], [4.6, 3.3, 0.5, 0.8, 0.5, 0.5]], { hard: true })],
  cloak: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (34 - y) / 27; const w = 4.6 + 3.4 * k; const s = 0.5 * Math.sin(x * 1.5 + k * 2); return Math.max(Math.abs(z + 3.3 + 2.4 * k * k + s * k) - 0.5, Math.abs(x) - w, -k * 27, (k - 1 + 0.08 * Math.abs(Math.sin(x * 1.1))) * 27); } }],
  tabard: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (20 - y) / 11; return Math.max(Math.abs(z - 3.3 - 0.4 * k) - 0.45, Math.abs(x) - 1.9 + 0.3 * k, -k * 11, (k - 1 + Math.abs(x) * 0.1) * 11); } }],
};
const paint = {
  mail: plain(NIGHT, 0.06), plate: metal(SILVER, 0), trim: metal(SILVER, 0.2), dark: () => 0x0a0814, slit: glowing(AQUA_L, 0.3), gem: glowing(VIOLET_L, 0.2), glove: plain(NIGHT, 0.1), pole: plain(NIGHT, 0.14),
  crest: crystal(GLASS, { more: 0.12, heart: VIOLET_L, from: 0.72 }), tip: crystal(GLASS, { more: 0.2 }), blade: (q) => (q.y < 15.2 - (q.z - 25) * 0.1 ? VIOLET_L[3] : crystal(GLASS, { more: 0.2 })(q)), cloth: cloth(NIGHT, 0.08),
};
const moves = {
  // Down from over its shoulder.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { chest: [-0.24, -0.4, 0], 'handR>': [-6.6, 38, -2], 'handR@': [0.1, 0.8, -0.7], foot1: [0, 0, -0.16, 0], fwd: -0.1 }, 'io'],
      [0, { chest: [0.36, 0.3, 0], 'handR>': [-5.6, 23, 8.6], 'handR@': [0.1, -0.36, 1], foot0: [0, 0, 0.34, 0], fwd: 0.2, up: -0.12, turn: 0.1 }, 'in'],
      [0.2, { chest: [0.4, 0.34, 0], 'handR>': [-5.6, 22.4, 8.4], 'handR@': [0.1, -0.38, 1], foot0: [0, 0, 0.34, 0], fwd: 0.2, up: -0.13, turn: 0.1 }], [0.62, null, 'io'],
    ],
  },
  // And straight out from the hip, with a step behind it.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.22, { chest: [0.06, -0.6, 0], head: [0, 0.5, 0], 'handR>': [-7.6, 23, -5.6], 'handR@': [0.14, 0, 1, 1.5], foot1: [0, 0, -0.2, 0], fwd: -0.16, up: -0.1 }, 'io'],
      [0, { chest: [0.24, 0.4, 0], head: [-0.1, -0.3, 0], 'handR>': [-4.6, 27, 9.6], 'handR@': [0, -0.06, 1, 1.5], foot0: [0, 0, 0.5, 0], fwd: 0.34, up: -0.16 }, 'in'],
      [0.18, { chest: [0.26, 0.42, 0], head: [-0.1, -0.3, 0], 'handR>': [-4.6, 27, 9.8], 'handR@': [0, -0.06, 1, 1.5], foot0: [0, 0, 0.5, 0], fwd: 0.34, up: -0.16 }], [0.6, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 2, joints, pieces, paint, bounds: [-16, 16, -1, 52, -18, 16],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.4, toe: 4, heel: 2 }],
  chains: [{ joints: ['cloak'], sway: 0.05, lift: 0.06, trail: -0.2, weight: 0.9, stiff: 40 }, { joints: ['tabard'], sway: 0.03, trail: 0.2, weight: 0.9 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 3 }],
  grips: [{ arm: 'armL', fore: 'foreL', hand: 'handL', on: 'glaive', at: [0, 0, 9], pole: [1, -0.8, -0.3] }],
  neck: [['chest', 0.3], ['head', 0.8]],
  stand: { 'handR>': [-8.6, 28.4, 5], 'handR@': [0, 1, 0.02], 'handL>': [8, 18.6, 1.4], let: 1 },
  going: { 'handR>': [-8.4, 31, 5.6], 'handR@': [0.1, 1, 0.2] },
  hunt: { chest: [0.06, -0.3, 0], head: [0, 0.3, 0], 'handR>': [-6, 21, 3.6], 'handR@': [0.34, 0.3, 1], foot0: [0.06, 0, 0.16, 0], foot1: [-0.06, 0, -0.14, 0], up: -0.04, let: -1 },
  moves,
  habits: [['shifts', [[0.3, null], [1, { roll: 0.05, side: 0.05, head: [0, 0.6, 0], foot1: [0, 0, 0.1, 0] }, 'io'], [2.6, { roll: 0.05, side: 0.05, head: [0, -0.5, 0], foot1: [0, 0, 0.1, 0] }, 'io'], [3.2, null, 'io']]]],
  dies: {
    gone: 1.5, falls: 0.7,
    rows: [[0, null], [0.3, { up: -0.34, pitch: 0.2, chest: [0.5, 0, 0], head: [0.5, 0, 0], let: 1, 'hand*>': [8, 19, 4] }, 'out'], [0.74, { up: -0.84, fwd: 0.3, pitch: 1.44, free: 1, let: 1, 'hand*>': [13, 34, 5], head: [-0.3, 0.4, 0], 'feet*': [0.1, 0.1, -0.7, 1.3] }, 'in'], [1.5, { up: -0.86, fwd: 0.3, pitch: 1.5, free: 1, let: 1, 'hand*>': [13, 34, 5], head: [-0.3, 0.4, 0], 'feet*': [0.1, 0.1, -0.7, 1.3], glow: -0.3 }]],
    balls: [['chest', 0, 6, 3, 2], ['hips', 0, 0, 2.6, 1.6], ['head', 0, 3, 2, 1.4], ['footL', 0, 0, 0, 1.4], ['handL', 0, 0, 0, 1]],
  },
  strikers: [['glaive', 'blade']],
};
export default puppetMob('prismguard', SPEC, {
  look: L, height: 2.4,
  tones: { bite: [300, 0.3, 'triangle', 0.1, -120], pounce: [360, 0.25, 'triangle', 0.1, 160] },
  land: {
    bite(m, { g, at, sfx }) { boom(g, L, at.x, at.y, at.z, 1.6, { k: 0.4, light: 1.5 }); sfx?.(500, 0.12, 'square', 0.07, -300); thud(g, 70, 240, 0.1); },
    pounce(m, { g, at, sfx }) { lane(g, L, m.x, m.y, m.z, m.yaw, 0.6, 3.6, 1, { secs: 0.08, k: 0.25, tear: false }); sfx?.(700, 0.1, 'square', 0.07, -300); },
  },
});
