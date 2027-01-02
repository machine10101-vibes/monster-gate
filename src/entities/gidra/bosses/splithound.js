import { GRAND_KITS } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { ell, loft, path } from '../../giantForm.js';
import { boom, chime, gather, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA, AQUA_L, GLASS, ROSE, ROSE_L, VIOLET_L, crystal, glowing, over, plain, veins } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * Glint, the Split Hound: a coursing hound cut out of one lilac crystal, that something went through as light goes through a prism. One of it went in and two
 * came out, as far back as the shoulders: a rose head and a blue one, that do not always want the same thing.
 */
const KIT = GRAND_KITS.splithound.kit;
const { cos, PI, sin } = Math;
const [L, ROSY, BLUE, GLASSY] = [GIDRA_LOOKS.prism, GIDRA_LOOKS.rose, GIDRA_LOOKS.aqua, GIDRA_LOOKS.glass];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  chest: [null, [0, 23, 5]],
  loin: ['chest', [0, 23.4, -4]],
  rump: ['loin', [0, 23, -11]],
  'neck*': ['chest', [2.6, 27, 9]],
  'head*': ['neck*', [5.4, 33.4, 15.6]],
  'jaw*': ['head*', [5.5, 32.2, 17]],
  'ear*': ['head*', [5.6, 36, 14.6]],
  'arm*': ['chest', [3.6, 21.6, 7.4]],
  'fore*': ['arm*', [4.2, 12.8, 5.4]],
  'paw*': ['fore*', [4.2, 2.4, 7]],
  'thigh*': ['rump', [3.4, 22, -12.6]],
  'shank*': ['thigh*', [4.2, 13.6, -9.2]],
  'hock*': ['shank*', [4.2, 2.4, -14]],
  tail1: ['rump', [0, 24.6, -16]],
  tail2: ['tail1', [0, 27, -21]],
  tail3: ['tail2', [0, 30.6, -25]],
};
const spine = (z0, z1, n, h, lean = -0.5) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1 || 1), z = z0 + (z1 - z0) * k, q = 1 - 0.5 * Math.abs(k - 0.45); return shard('spine', [0, 26.6, z], [(i % 2 ? 0.28 : -0.28), 1, lean], h * q * 1.5 + 2, 1.5 * q + 0.3, { n: 4, turn: i, back: 3, tip: 0.7 }); });
const paw = (x, z) => [
  ell('limb', [x, 1.9, z + 0.6], [1.7, 1.7, 2.4]),
  ...[-0.9, 0, 0.9].map((a, i) => shard('claw', [x + a * 1.2, 1.3, z + 2.2], [a * 0.16, -0.3, 1], 3, 0.72, { n: 4, turn: i, back: 1 })),
];
const pieces = {
  chest: [
    loft('hide', 'z', [[-5, 0, 23.4, 3.4, 3.2, 4], [0, 0, 22.8, 4.4, 4, 5.6], [5, 0, 22.4, 5, 4.6, 6.6], [9.4, 0, 23.2, 4.4, 4.4, 5.6], [12, 0, 24, 2.6, 3, 3.4]]),
    path('hide', [[1.6, 25, 7], [3.4, 27.8, 10]], 3.4, 2.6), path('hide', [[-1.6, 25, 7], [-3.4, 27.8, 10]], 3.4, 2.6),
    // Where it was split.
    shard('rift', [0, 22, 12], [0, 1, 0.1], 6, 1.1, { n: 4, back: 5, flat: 0.6 }),
    ...[-1, 1].flatMap((s) => [shard('plate', [s * 4.2, 24.4, 7.4], [s * 0.9, 1, -0.9], 9, 2.1, { n: 5, back: 2.4, tip: 0.7 }), shard('plate', [s * 4.4, 21.4, 2.6], [s, 0.3, -1], 5, 1.6, { back: 2, turn: 1 })]),
    ...spine(8, -3, 4, 5.4),
  ],
  loin: [loft('hide', 'z', [[-12, 0, 23.2, 2.9, 2.8, 2.9], [-8, 0, 23.6, 2.6, 2.8, 2.5], [-3, 0, 23.4, 3.4, 3.2, 3.8]]), ...spine(-5, -9.6, 2, 3.4)],
  rump: [
    loft('hide', 'z', [[-17, 0, 23.6, 1.8, 2, 2], [-14.4, 0, 23, 3.8, 3.2, 3.6], [-11, 0, 22.8, 4, 3.4, 3.8], [-9, 0, 23.2, 3, 2.9, 3]]),
    ...[-1, 1].map((s) => shard('plate', [s * 3.6, 24, -12], [s * 0.8, 0.9, -1], 7.4, 1.8, { n: 5, back: 2, tip: 0.7 })), ...spine(-11.6, -15.6, 2, 3.8),
  ],
  'neck*': [
    path('hide', [[2.4, 26.4, 8.6], [3.8, 30, 12], [5.3, 33.2, 15]], 3.3, 2.1),
    ...[[2.8, 29.6, 8.8, 4.6], [4, 32.2, 11, 4.4], [5.2, 34.2, 13, 3.4]].map(([x, y, z, l], i) => shard('mane', [x, y, z], [0.5 * (i % 2 ? 1 : -0.2), 0.8, -1], l * 1.5 + 2, 1.5, { n: 4, turn: i, back: 2, tip: 0.7 })),
  ],
  'head*': [
    loft('face', 'z', [[12.4, 5.5, 33.8, 1.6, 1.6, 1.4], [14.4, 5.5, 34, 2.6, 2.3, 2], [17, 5.5, 33.9, 2.2, 1.8, 1.5], [20, 5.5, 33.3, 1.4, 1.2, 0.9], [23.4, 5.5, 32.9, 0.9, 0.9, 0.5]]),
    shard('face', [5.5, 34.6, 15], [0, 0.34, 1], 7.6, 1.5, { n: 4, turn: PI / 4, back: 2, flat: 1.3 }),
    ...[-1, 1].flatMap((s) => [ell('eye', [5.5 + s * 1.7, 34.6, 18], [0.62, 0.55, 1.2], { hard: true, rot: [0.3, 0, 0] }), shard('brow', [5.5 + s * 1.7, 35.3, 15.6], [s * 0.24, 0.2, 1], 4.2, 0.8, { n: 4, back: 1 })]),
    ...[-1, 1].flatMap((s) => [19.6, 21.2, 22.8].map((z, i) => shard('fang', [5.5 + s * (1.15 - i * 0.14), 32.7, z], [0, -1, 0.1], i === 1 ? 2.4 : 1.5, 0.42, { n: 4, back: 0.6 }))),
    shard('crest', [5.6, 35.4, 14], [0.1, 0.9, -1], 9, 1.4, { n: 4, back: 2, tip: 0.75 }),
  ],
  'jaw*': [
    loft('face', 'z', [[15.6, 5.5, 32.2, 1.5, 0.9, 1.1], [18.6, 5.5, 31.9, 1.2, 0.7, 0.9], [22.4, 5.5, 31.8, 0.7, 0.5, 0.6]]),
    ell('throat', [5.5, 32.6, 18.6], [0.9, 0.5, 2.8], { hard: true }),
    ...[-1, 1].flatMap((s) => [19, 20.6, 22].map((z) => shard('fang', [5.5 + s * 0.8, 32, z], [0, 1, 0.1], 1.5, 0.36, { n: 4, back: 0.5 }))),
  ],
  'ear*': [shard('crest', [5.6, 35.4, 14.8], [0.75, 1, -0.5], 6.2, 1.15, { n: 4, back: 0.6, flat: 0.5 }), shard('crest', [4.6, 35.4, 14.8], [-0.6, 1, -0.5], 5.4, 1, { n: 4, back: 0.6, flat: 0.5 })],
  'arm*': [path('limb', [[3.5, 23, 7], [4.1, 17.6, 6.8], [4.2, 12.8, 5.4]], 3.1, 1.7), shard('plate', [4.8, 20, 6.8], [0.5, -1, 0.1], 7, 1.7, { back: 3, tip: 0.5 })],
  'fore*': [path('limb', [[4.2, 13, 5.4], [4.2, 8, 6], [4.2, 2.6, 7]], 1.6, 1.15), shard('plate', [4.4, 12.6, 4.6], [0.2, 0.5, -1], 4.4, 0.9, { n: 4, back: 1.4 })],
  'paw*': paw(4.2, 7),
  'thigh*': [path('limb', [[3.2, 22.6, -12.6], [4, 17.6, -10.4], [4.2, 13.6, -9.2]], 3.5, 1.9), shard('plate', [4.8, 19.6, -11.6], [0.5, -1, 0.3], 6.6, 1.6, { back: 2.6, tip: 0.5 })],
  'shank*': [path('limb', [[4.2, 13.6, -9.2], [4.2, 9.2, -13.2], [4.2, 2.6, -14]], 1.8, 1.1), shard('plate', [4.2, 9.6, -13.4], [0.1, 0.6, -1], 4, 0.9, { n: 4, back: 1.2 })],
  'hock*': paw(4.2, -14),
  tail1: [path('hide', [[0, 24, -15], [0, 27, -21]], 1.7, 1.2), shard('mane', [0, 26, -18.4], [0.4, 1, -0.7], 4.4, 1, { n: 5, back: 1 })],
  tail2: [path('hide', [[0, 27, -21], [0, 30.6, -25]], 1.2, 0.9), shard('mane', [0, 29, -23], [-0.4, 1, -0.6], 4, 0.9, { n: 5, back: 1 })],
  tail3: [[0, 0.9, -1, 12], [0.55, 0.9, -0.8, 9.4], [-0.55, 0.9, -0.8, 9.4], [1, 0.7, -0.5, 6.6], [-1, 0.7, -0.5, 6.6]].map(([x, y, z, l], i) => shard(i % 2 ? 'fanA' : 'fanB', [0, 30.4, -25], [x, y, z], l * 1.25, 1.5, { n: 4, turn: 0.4, back: 1, flat: 0.6, tip: 0.6 })),
};
// A rose head and a blue one: how far over to either side what it is made of has gone.
const split = (rose, glass, blue) => (q) => (q.z > 9 - Math.abs(q.x) * 0.4 && q.y > 23 ? (q.x > 0 ? rose(q) : blue(q)) : glass(q));
const paint = {
  hide: veins(VIOLET_L, split(plain(ROSE, 0.04), plain(GLASS, 0.04, { mottle: 0.16 }), plain(AQUA, 0.04)), { size: 3.4, wide: 0.05 }),
  limb: plain(GLASS, 0.02, { mottle: 0.14 }),
  plate: crystal(GLASS, { more: 0.08 }), spine: crystal(GLASS, { more: 0.1, heart: VIOLET_L, from: 0.7 }),
  mane: crystal(GLASS, { more: 0.08, heart: VIOLET_L, from: 0.66 }), rift: glowing(VIOLET_L, 0.2), claw: crystal(GLASS, { more: 0.16, heart: VIOLET_L, from: 0.6 }),
  fanA: crystal(ROSE, { heart: ROSE_L, from: 0.55 }), fanB: crystal(AQUA, { heart: AQUA_L, from: 0.55 }),
  eye: () => VIOLET_L[4], fang: () => 0xe8e2f8,
};
const headOf = (ramp, glow) => ({
  face: over((q) => q.ny < -0.5, plain(ramp, -0.12), plain(ramp, 0.06)), brow: crystal(ramp, { more: 0.16 }), mane: crystal(ramp, { more: 0.06, heart: glow, from: 0.66 }),
  crest: crystal(ramp, { more: 0.1, heart: glow, from: 0.6 }), eye: () => glow[4], throat: glowing(glow), hide: veins(glow, plain(ramp, 0.02), { size: 3, wide: 0.05 }),
});
// The left head is the rose one; the right is the same carved over again in blue.
const twins = ['neck', 'head', 'jaw', 'ear'];
const flip = (s) => ({ ...s, d: (x, y, z) => s.d(-x, y, z), ...(s.along && { along: (x, y, z) => s.along(-x, y, z) }) });
for (const n of twins) {
  const shapes = pieces[`${n}*`];
  delete pieces[`${n}*`];
  pieces[`${n}L`] = { shapes, paint: headOf(ROSE, ROSE_L), at: joints[`${n}*`][1] };
  pieces[`${n}R`] = { shapes: shapes.map(flip), paint: headOf(AQUA, AQUA_L), at: joints[`${n}*`][1].map((v, i) => (i ? v : -v)) };
}

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const CROUCH = { up: -0.24, pitch: 0.12, 'neck*': [0.2, 0.1, 0], 'head*': [-0.24, 0, 0], tail1: [0.4, 0, 0], rump: [0.1, 0, 0] };
const moves = {
  // One head and then the other, a moment apart: neither will wait.
  snapglass: {
    wind: 0.85,
    rows: [
      [-0.85, null], [-0.4, { ...CROUCH, fwd: -0.24, pitch: -0.06, 'neck*': [-0.5, 0.16, 0], 'head*': [0.34, 0, 0], 'jaw*': [0.5, 0, 0] }, 'io'],
      [-0.2, { ...CROUCH, fwd: -0.3, pitch: -0.1, 'neck*': [-0.62, 0.22, 0], 'head*': [0.4, 0, 0], 'jaw*': [0.7, 0, 0] }, 'out'],
      [-0.03, { up: -0.1, fwd: 0.46, pitch: 0.2, neckL: [0.5, -0.2, 0], headL: [-0.1, 0, 0.3], jawL: [0.05, 0, 0], neckR: [-0.3, -0.1, 0], headR: [0.2, 0, 0], jawR: [0.8, 0, 0], tail1: [-0.3, 0, 0], foot0: [0, 0.1, 0.4, 0] }, 'in'],
      [0.1, { up: -0.16, fwd: 0.56, pitch: 0.26, neckL: [0.3, 0.1, 0], headL: [-0.2, 0, 0.1], neckR: [0.56, 0.2, 0], headR: [-0.1, 0, -0.3], foot0: [0, 0, 0.5, 0] }, 'snap'],
      [0.24, { up: -0.1, fwd: 0.4, pitch: 0.12, 'head*': [0, 0, 0.5], 'neck*': [0.1, 0.1, 0], foot0: [0, 0, 0.5, 0] }], [0.5, null, 'io'],
    ],
  },
  // It goes down the hall as three: itself, and what each of its heads would have done.
  splitrun: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { ...CROUCH, up: -0.3, fwd: -0.5, 'feet*': [0, 0, 0.3, 0] }, 'io'], [-0.3, { ...CROUCH, up: -0.38, fwd: -0.66, shake: 0.03, glow: 0.4, 'ear*': [-0.5, 0, 0], 'feet*': [0, 0, 0.3, 0] }, 'out'],
      [-0.02, { up: 0.34, fwd: 0.6, pitch: -0.2, gone: 0.3, free: 1, glow: 0.7, 'neck*': [0.3, 0.2, 0], 'jaw*': [0.6, 0, 0], rump: [-0.3, 0, 0], tail1: [-0.5, 0, 0], 'feet*': [0, 0.5, 1, -0.4], 'hind*': [0, 0.2, -1, 0.9] }, 'in'],
      [0.3, { up: 0.3, pitch: 0.08, gone: 0.95, free: 1, glow: 0.7, 'neck*': [0.1, 0.3, 0], 'jaw*': [0.7, 0, 0], rump: [0.3, 0, 0], 'feet*': [0, 0.2, 0.6, 0], 'hind*': [0, 0.5, 0.6, 0.3] }, 'lin'],
      [0.46, { up: -0.3, pitch: 0.14, gone: 1, 'neck*': [-0.1, 0.1, 0], 'feet*': [0, 0, 0.4, 0] }, 'in'], [0.9, null, 'io'],
    ],
  },
  // Both of them at once, at the roof; and the note goes out of it round the hall.
  howlprism: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.7, { up: -0.2, pitch: 0.2, 'neck*': [0.5, -0.1, 0], 'head*': [0.3, 0, 0], tail1: [0.5, 0, 0] }, 'io'],
      [-0.2, { up: -0.22, fwd: -0.24, pitch: 0.04, 'neck*': [0.16, 0.1, 0], 'head*': [0.1, 0, 0], 'jaw*': [0.16, 0, 0], glow: 0.5, 'hind*': [0.1, 0, 0.2, 0] }, 'io'],
      [0, { up: 0.1, fwd: -0.1, pitch: -0.46, 'neck*': [-0.62, 0.44, 0], 'head*': [-0.66, 0, 0], 'jaw*': [0.95, 0, 0], shake: 0.04, glow: 1, tail1: [-0.6, 0, 0], tail3: [-0.4, 0, 0], 'hind*': [0.1, 0, 0.2, 0] }, 'out'],
      [0.55, { up: 0.06, pitch: -0.4, 'neck*': [-0.6, 0.4, 0], 'head*': [-0.6, 0, 0], 'jaw*': [0.8, 0, 0], shake: 0.03, glow: 0.6, 'hind*': [0.1, 0, 0.2, 0] }], [1, null, 'io'],
    ],
  },
  // As a wet dog does; but it is glass that comes off it.
  shakeshards: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.8, { up: -0.2, 'neck*': [0.3, 0, 0], 'feet*': [0.2, 0, 0.1, 0], 'hind*': [0.2, 0, 0, 0] }, 'io'],
      ...[-0.64, -0.5, -0.36, -0.22, -0.08, 0.06, 0.2].map((s, i) => [s, { up: -0.2, turn: i % 2 ? 0.1 : -0.1, roll: i % 2 ? 0.34 : -0.34, neckL: [0.1, 0, i % 2 ? -0.7 : 0.7], neckR: [0.1, 0, i % 2 ? -0.7 : 0.7], rump: [0, 0, i % 2 ? -0.5 : 0.5], tail1: [0, i % 2 ? 0.9 : -0.9, 0], 'ear*': [0, 0, 0.5], glow: 0.3, 'feet*': [0.2, 0, 0.1, 0], 'hind*': [0.2, 0, 0, 0] }, 'io']),
      [0.6, null, 'io'],
    ],
  },
  // Round on its forefeet, its fan of glass out behind it.
  tailwheel: {
    wind: 0.95,
    rows: [
      [-0.95, null], [-0.4, { ...CROUCH, turn: 0.5, rump: [0, 0.5, 0], tail1: [0.3, 0.7, 0], tail2: [0.2, 0.4, 0], 'neck*': [0.1, 0, 0] }, 'io'],
      [-0.18, { ...CROUCH, turn: 0.66, rump: [0, 0.6, 0], tail1: [0.2, 0.9, 0], tail2: [0, 0.5, 0], tail3: [0.2, 0, 0] }, 'out'],
      [0.02, { up: 0.1, spin: -PI * 1.1, roll: -0.16, free: 1, rump: [0.1, -0.5, 0], tail1: [-0.6, -0.8, 0], tail2: [-0.3, -0.4, 0], glow: 0.5, 'feet*': [0, 0.1, 0.2, 0], 'hind*': [0, 0.4, -0.4, 0.4] }, 'in'],
      [0.3, { up: 0.06, spin: -TAU, roll: -0.06, free: 1, rump: [0, -0.3, 0], tail1: [-0.3, -0.6, 0], 'hind*': [0, 0.14, 0, 0] }, 'out'], [0.42, { ...CROUCH, spin: -TAU }, 'in'], [0.8, null, 'io'],
    ],
  },
};
const habits = [
  // They cannot both be right.
  ['quarrels', [[0.3, null], [0.7, { neckL: [-0.2, -0.5, 0], headL: [0, -0.7, 0.2], jawL: [0.3, 0, 0], neckR: [0, 0.3, 0] }, 'io'], [0.95, { neckL: [0.1, -0.6, 0], headL: [0, -0.9, 0.2], jawL: [0.1, 0, 0], neckR: [0.2, 0.5, 0], headR: [0.1, -0.2, 0] }, 'snap'], [1.5, { neckR: [-0.1, -0.5, 0], headR: [0, 0.9, 0], jawR: [0.5, 0, 0], neckL: [0, 0.4, 0] }, 'io'], [1.8, { neckR: [0.1, -0.5, 0], headR: [0, 1, 0], neckL: [-0.3, 0.3, 0] }, 'snap'], [2.8, null, 'io']]],
  ['stretches', [[0.3, null], [1.1, { up: -0.3, pitch: 0.3, fwd: -0.3, 'neck*': [-0.3, 0.1, 0], 'head*': [-0.3, 0, 0], 'jaw*': [0.6, 0, 0], 'feet*': [0, 0, 0.5, 0], tail1: [-0.5, 0, 0] }, 'io'], [2, { up: -0.3, pitch: 0.32, fwd: -0.32, 'neck*': [-0.4, 0.1, 0], 'jaw*': [0.8, 0, 0], 'feet*': [0, 0, 0.5, 0], tail1: [-0.6, 0, 0] }], [2.9, null, 'io']]],
  ['listens', [[0.3, null], [0.7, { 'neck*': [-0.3, 0, 0], headL: [0, 0.2, 0.3], headR: [0, 0.2, -0.3], 'ear*': [0.3, 0, 0] }, 'out'], [2.2, { 'neck*': [-0.3, 0, 0], headL: [0, 0.5, 0.35], headR: [0, 0.5, -0.3], 'ear*': [0.3, 0, 0], foot0: [0, 0.3, 0.1, 0.4] }, 'io'], [3, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 2, head: 'headL', joints, pieces, paint, bounds: [-16, 16, -1, 48, -42, 30],
  legs: [
    { hip: 'arm*', knee: 'fore*', foot: 'paw*', bend: -1, sole: 2.4, toe: 3.4, heel: 1 },
    { hip: 'thigh*', knee: 'shank*', foot: 'hock*', bend: 1, sole: 2.4, toe: 3.4, heel: 1 },
  ],
  feet: { lift: 0.3 },
  chains: [{ joints: ['tail1', 'tail2', 'tail3'], sway: 0.16, lift: 0.12, lag: 0.7, trail: 0.16 }, { joints: ['earL'], stiff: 90, sway: 0.03 }, { joints: ['earR'], stiff: 90, sway: 0.03 }],
  neck: [['neckL', 0.4], ['neckR', 0.4], ['headL', 0.6], ['headR', 0.6]],
  stand: { 'neck*': [0, 0.08, 0] }, hunt: { up: -0.08, 'neck*': [0.24, 0.1, 0], 'head*': [-0.2, 0, 0], 'jaw*': [0.16, 0, 0] },
  moves, habits,
  dies: {
    gone: 2.6, falls: 0.5,
    rows: [
      [0, null], [0.22, { up: -0.2, pitch: 0.3, 'neck*': [0.5, 0.3, 0], 'jaw*': [0.6, 0, 0] }, 'out'], [0.56, { up: -0.78, roll: 1.3, free: 1, 'neck*': [0.1, 0.3, 0.3], 'jaw*': [0.5, 0, 0], 'feet*': [0.3, 0.2, 0.2, 0], 'hind*': [0.3, 0.2, -0.2, 0], tail1: [0.5, 0.2, 0], glow: 0.9 }, 'in'],
      [1.3, { up: -0.84, roll: 1.42, free: 1, 'neck*': [0.3, 0.2, 0.3], 'jaw*': [0.3, 0, 0], 'feet*': [0.3, 0.2, 0.1, 0], 'hind*': [0.3, 0.2, 0, 0], tail1: [0.8, 0.1, 0], glow: -0.1 }, 'out'], [2.6, { up: -0.84, roll: 1.42, free: 1, 'neck*': [0.34, 0.2, 0.3], 'feet*': [0.3, 0.2, 0.1, 0], 'hind*': [0.3, 0.2, 0, 0], tail1: [0.8, 0.1, 0], glow: -0.3 }],
    ],
    balls: [['chest', 4, 0, 2, 2.6], ['chest', -4, 0, 2, 2.6], ['rump', -3, 0, -1, 2.4], ['rump', 3, 0, -1, 2.4], ['headL', 0, 0, 3, 2], ['headR', 0, 0, 3, 2], ['pawL', 0, 0, 0, 1.6], ['hockL', 0, 0, 0, 1.6], ['tail3', 0, 0, 0, 1.6]],
  },
  strikers: [['head*', 'claw'], ['paw*', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('splithound', SPEC, {
  look: L, rageText: 'Both of it want you!', height: 2.3, flare: [0.5, 0.4, 0.8],
  tones: { snapglass: [520, 0.3, 'triangle'], splitrun: [300, 0.6, 'sawtooth'], howlprism: [420, 1, 'sine'], shakeshards: [700, 0.5, 'triangle'], tailwheel: [360, 0.4, 'triangle'] },
  live(m, i) {
    if (i.wind === 'howlprism') gather(m, L, i.head(), { rate: 20, r: 2.6 });
    if (i.wind === 'splitrun' && i.at > -0.6) for (const [side, K] of [[1, ROSY], [-1, BLUE]]) gather(m, K, i.point(0, 1.2, side * 0.8), { rate: 12, r: 1.8, key: `draw${side}` });
    if (i.hit === 'splitrun' || i.wind === 'shakeshards') for (const { R } of monsterEvents(m, 'chips', 30)) { const p = i.point((R() - 0.6) * 1.6, 0.6 + R(), (R() - 0.5) * 0.8); m.game.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 4, 2 * R(), (R() - 0.5) * 4, L.chips[(R() * 6) | 0], 0.08, 0.7, 4, 1); }
  },
  strikes: {
    snapglass(m, { g, marks: [q], sfx, shake }) {
      boom(g, ROSY, q.x, q.y, q.z, q.r * 0.8, { k: 0.7 });
      later(g, 0.13, () => { boom(g, BLUE, q.x, q.y, q.z, q.r, { k: 0.7, crack: false }); sfx(1100, 0.1, 'square', 0.07, -600); });
      sfx(900, 0.12, 'square', 0.08, -500);
      shake(0.35);
    },
    splitrun(m, { g, s, x, y, z, lines, sfx, shake }) {
      const looks = [BLUE, L, ROSY];
      lines.forEach((a, n) => lane(g, looks[n % 3], x, y, z, a, 0, s.l, s.w, { secs: 0.34, k: 0.55, tear: false }));
      sfx(240, 0.5, 'sawtooth', 0.1, 420);
      thud(g, 60, 220, 0.2);
      shake(0.5);
    },
    howlprism(m, { g, s, x, y, z, sfx, shake }) {
      [ROSY, L, BLUE].forEach((K, n) => later(g, n * 0.07, () => hoop(g, K, x, y, z, s.r0, s.r, { secs: 0.3, n: 9, k: 0.35, heave: !n })));
      sfx(440, 1, 'sine', 0.12, 200);
      sfx(554, 1, 'sine', 0.1, 260);
      shake(0.5);
    },
    shakeshards(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('shakeshards', x, z, yaw).forEach((q, n) => later(g, 0.02 * n, () => { boom(g, [ROSY, BLUE, GLASSY][n % 3], q.x, y, q.z, s.r, { k: 0.6, crack: false, light: 2 }); scatter(g, q.x, y + 0.3, q.z, L.chips, 8, 4, 0.14, 0.9, 9, 4); }));
      chime(g, 880, 0.1, 4);
      sfx(1400, 0.3, 'triangle', 0.06, -900);
      shake(0.35);
    },
    tailwheel(m, { g, s, x, y, z, sfx, shake }) {
      for (let n = 0; n < 7; n++) later(g, 0.02 * n, () => { const a = m.yaw + PI - n * 0.9; boom(g, n % 2 ? ROSY : BLUE, x + sin(a) * s.r * 0.66, y, z + cos(a) * s.r * 0.66, 2.1, { k: 0.45, crack: false, light: 1 }); });
      hoop(g, L, x, y, z, 1.5, s.r, { secs: 0.16, n: 10, k: 0.3 });
      sfx(320, 0.35, 'triangle', 0.14, 500);
      shake(0.5);
    },
  },
});
