import { ell, hoop as band, loft, path } from '../../giantForm.js';
import { boom, edge, hoop, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { curl, curled, scroll } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, INK_R, JADE_L, JADE_R, LACQUER, glowing, metal, over, plain } from '../paint.js';
import { TAU, puppetMob } from '../puppet.js';

/**
 * The Lion-Dog: what is left over when a temple lion has been cut is a good deal of small jade, and the masons did not like to waste it. They go about in twos and threes,
 * they are not allowed on the furniture, and everything that moves is the ball.
 */
const [L, GILT] = [GIDRA_LOOKS.jade, GIDRA_LOOKS.gold];
const { cos, PI, sin } = Math;
const sides = (f) => [1, -1].flatMap(f);
/** White jade, which is the best sort, and shows every mark. */
const MUTTON = [0x2c3a32, 0x4c5e50, 0x74887a, 0x9cae98, 0xbecab2, 0xdce4cc];
const joints = {
  chest: [null, [0, 14, 4]],
  rump: ['chest', [0, 14, -4]],
  head: ['chest', [0, 18.6, 8]], jaw: ['head', [0, 18.4, 11]], 'ear*': ['head', [5.4, 27.6, 9]],
  bell: ['chest', [0, 13.6, 11.6]],
  'arm*': ['chest', [4.2, 13.4, 5.4]], 'fore*': ['arm*', [5, 7.6, 4.6]], 'paw*': ['fore*', [5, 2.2, 5.8]],
  'thigh*': ['rump', [3.8, 13, -6]], 'shank*': ['thigh*', [5, 7.4, -3.8]], 'hock*': ['shank*', [5, 2.2, -7]],
  tail1: ['rump', [0, 16, -9.4]], tail2: ['tail1', [0, 21.6, -12]], tail3: ['tail2', [0, 27, -11.6]],
};
const paw = (x, z) => [ell('coat', [x, 2, z], [2.7, 2.1, 3]), ...[-1.6, 0, 1.6].map((a) => ell('toe', [x + a, 1.3, z + 2.4], [0.95, 1.35, 1.3], { hard: true }))];
/** Curls round the face: `n` of them, `r` out from (0, y), at `z`. */
const ruff = (y, z, r, n, size, lean, tag) => Array.from({ length: n }, (_, i) => {
  const a = -0.62 + (i / (n - 1)) * (PI + 1.24);
  return curl(tag, [cos(a) * r, y + sin(a) * r, z], size * (i % 2 ? 1 : 0.88), [cos(a), sin(a), lean], { hand: cos(a) < 0 ? -1 : 1, turns: 1.35, deep: 0.12 });
});
const pieces = {
  chest: [
    loft('coat', 'z', [[-3.6, 0, 14, 4, 4, 4], [0, 0, 13.8, 4.8, 4.6, 4.8], [5, 0, 14, 5.4, 5.2, 5.2], [8.6, 0, 15, 4.4, 4.6, 4], [10.4, 0, 15.4, 2, 2.4, 2]]), path('coat', [[0, 15, 6], [0, 20, 8]], 4.8, 4.2),
    ...[[0, 19.4, 1.4, 2.4], [3, 18.4, 0.4, 2.1], [-3, 18.4, 0.4, 2.1], [0, 18.4, -2.4, 1.9]].map(([x, y, z, r]) => curl('mane', [x, y, z], r, [x * 0.2, 1, -0.3], { hand: x < 0 ? -1 : 1, turns: 1.3 })), band('strap', [0, 16.6, 7.8], 4.9, 0.8, 'y', { h: 1.1, sq: 1 }),
  ],
  bell: [ell('gold', [0, 12.8, 13], [1.9, 1.8, 1.8], { hard: true }), band('dark', [0, 12.5, 13], 1.75, 0.32, 'y')],
  rump: [loft('coat', 'z', [[-10.6, 0, 14.4, 0.6, 0.6, 0.6], [-9.6, 0, 14.2, 3, 3, 3], [-7, 0, 13.8, 4.6, 4, 4], [-3, 0, 14, 4.2, 4, 4]])],
  head: { K: 1.7, shapes: [
    ell('face', [0, 22.8, 10], [5.8, 5.4, 5]), ell('mane', [0, 23, 7.4], [5.8, 5.6, 4.2]), loft('face', 'z', [[11, 0, 21.4, 4.6, 3, 2.6], [15, 0, 20.9, 3.9, 2.2, 1.9], [17.2, 0, 20.9, 2.8, 1.6, 1.6], [18, 0, 21, 0.6, 0.6, 0.6]]), ...sides((s) => [ell('face', [2 * s, 20.4, 15.8], [2.1, 1.5, 2]), ell('dark', [0.8 * s, 22.4, 18], [0.5, 0.4, 0.5], { hard: true })]),
    ell('nose', [0, 22.5, 17], [1.7, 1, 1.1], { hard: true }),
    // Nothing behind them but good will.
    ...sides((s) => [ell('rim', [2.9 * s, 24.4, 13.5], [2, 1.9, 1.4], { hard: true }), ell('eye', [3 * s, 24.3, 14.4], [1.55, 1.45, 1.1], { hard: true }), ell('dark', [2.7 * s, 24.2, 15.3], [0.7, 0.8, 0.5], { hard: true }), curl('brow', [2.8 * s, 26.9, 13.8], 1.35, [0.2 * s, 0.3, 1], { hand: s, turns: 1.2 })]),
    ...sides((s) => shard('fang', [2.1 * s, 19.8, 16.4], [0, -1, 0.1], 1.9, 0.6, { n: 4, back: 0.6 })), ...ruff(22.6, 7.6, 7, 10, 2.7, 0.4, 'mane'), ...[-2.2, 2.2].map((x) => curl('mane', [x, 28.6, 11], 1.9, [x * 0.1, 0.6, 1], { hand: x < 0 ? -1 : 1, turns: 1.3 })), curl('mane', [0, 29.8, 9.4], 2.1, [0, 0.8, 1], { turns: 1.3 }),
  ] },
  jaw: [loft('face', 'z', [[10, 0, 18, 3, 1.1, 1.4], [14, 0, 17.6, 3, 1, 1.5], [16, 0, 17.6, 2, 0.8, 1.1], [16.8, 0, 17.6, 0.5, 0.4, 0.5]]), path('tongue', [[0, 18.6, 12], [0.5, 18.7, 16], [0.9, 17.4, 17.4], [1, 16.4, 17.4]], 1.1, 0.9, { hard: true }), curl('mane', [0, 16, 13.6], 1.5, [0, -0.3, 1])],
  'ear*': [loft('mane', 'y', [[21.6, 8.6, 9, 0.6, 0.6, 0.6], [23.4, 8.4, 9, 1.7, 1, 1], [26, 7.2, 9, 1.9, 1.1, 1.1], [28, 5.6, 9, 1.2, 1, 1]], { hard: true })],
  'arm*': [path('limb', [[4.2, 13.6, 5.4], [5, 7.6, 4.6]], 3.2, 2.4)], 'fore*': [path('limb', [[5, 7.6, 4.6], [5, 2.4, 5.6]], 2.4, 2), band('gold', [5, 4.2, 5.3], 2.1, 0.5, 'y'), shard('mane', [5.4, 7.4, 2.8], [0.2, 0.2, -1], 3.2, 1.1, { n: 5, back: 1, tip: 0.7 })], 'paw*': paw(5, 5.8),
  'thigh*': [path('limb', [[3.8, 13, -6], [5, 7.4, -3.8]], 3.9, 2.6)], 'shank*': [path('limb', [[5, 7.4, -3.8], [5, 5, -6.6], [5, 2.4, -7]], 2.4, 1.9), shard('mane', [5.4, 5.6, -7.6], [0.2, 0.5, -1], 3.4, 1.1, { n: 5, back: 1, tip: 0.7 })], 'hock*': paw(5, -7),
  // Three of him would fit in it.
  tail1: [path('coat', [[0, 15.4, -8.6], [0, 21.6, -12]], 1.9, 1.7), ...sides((s) => curl('mane', [1.8 * s, 19, -11.4], 2, [s, 0, -0.5], { hand: s }))],
  tail2: [path('mane', [[0, 21, -12], [0, 27, -11.6]], 2.4, 3), ...sides((s) => [[2.8, 23.4, -12, 2.5], [3.6, 27, -11.6, 2.5]].map(([x, y, z, r]) => curl('mane', [x * s, y, z], r, [s, 0.1, 0.1], { hand: s }))), curl('mane', [0, 24.6, -14.4], 2.4, [0, 0, -1])],
  tail3: [[[0, 1, 0.1], 12, 3.2], [[0.7, 1, 0.1], 10, 2.9], [[-0.7, 1, 0.1], 10, 2.9], [[0, 1, -0.8], 9.4, 2.7], [[0, 1, 0.9], 8.4, 2.5]].map(([d, len, r], i) => shard('plume', [0, 26.6, -11.6], d, len, r, { n: 5, turn: i * 0.6, back: r, tip: 0.72, flat: 0.7 })),
};
const coat = plain(MUTTON, -0.06, { mottle: 0.16 });
const swirls = [scroll([7, 12, -5.4], [1, 0, 0], 3.4, 2, 0.26), scroll([7, 12, 5], [1, 0, 0], 3, 2, 0.26)];
const paint = {
  coat, limb: over((q) => swirls.some((f) => f({ ...q, x: Math.abs(q.x), nx: Math.abs(q.nx) })), plain(JADE_R, 0), coat), face: plain(MUTTON, 0.02, { mottle: 0.1 }), toe: plain(MUTTON, 0.06), mane: curled(JADE_R, { more: -0.04 }), brow: curled(JADE_R, { more: -0.1, inlay: GOLD }),
  plume: (q) => plain(q.y > 32.4 ? MUTTON : JADE_R, q.y > 32.4 ? 0 : (q.y - 30) * 0.03, { mottle: 0.2 })(q),
  nose: plain(JADE_R, -0.16), rim: plain(JADE_R, -0.06), eye: glowing(JADE_L, 0.06), dark: plain(INK_R, -0.2), fang: () => 0xe2dcc4, tongue: plain(LACQUER, 0.16), strap: plain(LACQUER, 0.02), gold: metal(GOLD, 0.1),
};
const LOW = { up: -0.14, fwd: -0.12, pitch: 0.1, head: [-0.2, 0, 0], rump: [-0.16, 0, 0] };
const PAWS = { 'feet*': [0.05, 0, 0.3, 0], 'hind*': [0.05, 0, 0.3, 0] };
const moves = {
  // In low, teeth first; and then it has to be shaken, or how would it know it had been caught.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.4, { ...LOW, rump: [-0.1, 0.3, 0], tail1: [0, 0.4, 0] }, 'io'], [-0.28, { ...LOW, rump: [-0.1, -0.3, 0], tail1: [0, -0.4, 0] }, 'io'], [-0.14, { ...LOW, up: -0.2, fwd: -0.24, rump: [-0.1, 0.2, 0], tail1: [0, 0.4, 0], jaw: [0.5, 0, 0], head: [-0.4, 0, 0] }, 'io'],
      [0, { up: 0.04, fwd: 0.5, pitch: 0.06, head: [-0.1, 0, 0], jaw: [-0.06, 0, 0], tail1: [-0.5, 0, 0], 'feet*': [0.1, 0, 0.6, 0], 'hind*': [0, 0, 0.1, 0] }, 'in'],
      ...[0.1, 0.19, 0.28, 0.36].map((t, i) => [t, { up: -0.06, fwd: 0.44, pitch: 0.1, head: [0.1, i % 2 ? -0.5 : 0.5, i % 2 ? 0.4 : -0.4], jaw: [-0.06, 0, 0], roll: i % 2 ? 0.1 : -0.1, rump: [0, i % 2 ? 0.2 : -0.2, 0], 'feet*': [0.1, 0, 0.6, 0], 'hind*': [0, 0, 0.1, 0] }, 'io']), [0.7, null, 'io'],
    ],
  },
  // Up, all the way round, and down with everything it has, which is four feet and a bell.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.4, { ...LOW, up: -0.26, sq: 0.16, pitch: -0.06 }, 'io'], [-0.34, { ...LOW, up: -0.28, sq: 0.18, pitch: -0.08 }],
      [-0.16, { up: 1.3, fwd: 0.1, sq: -0.1, spin: PI * 1.1, pitch: -0.3, roll: 0.3, free: 1, head: [-0.2, 0, 0], jaw: [0.4, 0, 0], 'ear*': [0, 0, 1], tail1: [-0.5, 0, 0], 'feet*': [0.06, 1.5, 0.16, 0], 'hind*': [0.06, 1.3, -0.1, 0.6] }, 'out'],
      [0, { up: -0.24, fwd: 0.5, sq: 0.2, spin: TAU, pitch: 0.14, free: 1, head: [-0.3, 0, 0], jaw: [0.6, 0, 0], 'ear*': [0, 0, -0.3], tail1: [0.3, 0, 0], 'feet*': [0.16, 0, 0.64, 0], 'hind*': [0.12, 0, 0.5, 0] }, 'in'],
      [0.14, { up: 0.16, fwd: 0.5, sq: -0.06, spin: TAU, free: 1, head: [-0.2, 0, 0], jaw: [0.5, 0, 0], 'ear*': [0, 0, 0.6], 'feet*': [0.06, 0.2, 0.56, 0], 'hind*': [0.06, 0.12, 0.44, 0] }, 'out'], [0.26, { up: -0.1, fwd: 0.44, sq: 0.06, spin: TAU, jaw: [0.4, 0, 0], free: 1, 'feet*': [0.06, 0, 0.5, 0], 'hind*': [0.05, 0, 0.4, 0] }, 'in'], [0.66, { spin: TAU }, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.55, joints, pieces, paint, bounds: [-13, 13, -1, 40, -20, 21],
  legs: [{ hip: 'arm*', knee: 'fore*', foot: 'paw*', bend: -1, sole: 2.2, toe: 3.4, heel: 2.6 }, { hip: 'thigh*', knee: 'shank*', foot: 'hock*', bend: 1, sole: 2.2, toe: 3.4, heel: 2.6 }], feet: { lift: 0.26 },
  chains: [{ joints: ['tail1', 'tail2', 'tail3'], sway: 0.26, rate: 7, lift: 0.06, lag: 0.5, trail: -0.16 }, { joints: ['bell'], axis: 'z', sway: 0.2, rate: 5, stiff: 60, damp: 3, weight: 1 }, { joints: ['earL'], axis: 'z', sway: 0.06, trail: 0.2, jolt: 1.4, stiff: 70, damp: 4 }, { joints: ['earR'], axis: 'z', sway: 0.06, trail: 0.2, jolt: 1.4, stiff: 70, damp: 4 }],
  // It has never been seen to walk.
  gait: { bob: 2.6, roll: 1.2, lean: 1.2 }, neck: [['chest', 0.1], ['head', 0.9]],
  stand: { head: [0, 0, 0.06] }, hunt: { up: -0.1, fwd: -0.04, pitch: 0.08, head: [-0.14, 0, 0], jaw: [0.2, 0, 0], ...{ 'feet*': [0.04, 0, 0.12, 0], 'hind*': [0.04, 0, -0.08, 0] } },
  moves, every: 7,
  habits: [
    ['wants to play', [[0.3, null], [0.7, { up: -0.24, pitch: 0.44, rump: [-0.3, 0, 0], head: [-0.7, 0, 0.2], jaw: [0.4, 0, 0], tail1: [0.3, 0, 0], ...PAWS }, 'snap'], ...[1, 1.2, 1.4, 1.6].map((t, i) => [t, { up: -0.24, pitch: 0.44, rump: [-0.3, i % 2 ? 0.2 : -0.2, 0], head: [-0.7, 0, i % 2 ? 0.3 : -0.3], jaw: [0.4, 0, 0], tail1: [0.3, i % 2 ? 0.5 : -0.5, 0], ...PAWS }, 'io']), [1.84, { up: 0.3, free: 1, sq: -0.06, 'feet*': [0, 0.3, 0.1, 0], 'hind*': [0, 0.3, 0, 0], jaw: [0.5, 0, 0] }, 'out'], [2.04, { up: -0.1, sq: 0.1 }, 'in'], [2.4, null, 'io']]],
    ['after its own tail', [[0.3, null], [0.7, { head: [0, 1, 0], chest: [0, 0.2, 0], rump: [0, -0.5, 0], tail1: [0, -0.5, 0] }, 'io'], [1.9, { spin: TAU * 2, up: 0.06, roll: -0.14, head: [0, 0.9, 0], rump: [0, -0.5, 0], tail1: [0, -0.5, 0], jaw: [0.4, 0, 0] }, 'io'], [2.3, { spin: TAU * 2, head: [0, 0, 0.5], roll: 0.16 }, 'out'], [2.6, { spin: TAU * 2, head: [0, 0, -0.4], roll: -0.12 }, 'io'], [3.1, { spin: TAU * 2 }, 'io']]],
  ],
  dies: {
    gone: 1.5, falls: 0.72,
    rows: [
      [0, null], [0.26, { up: 0.5, free: 1, spin: 1.4, roll: 0.6, head: [-0.4, 0, 0.3], jaw: [0.6, 0, 0], 'feet*': [0.1, 0.6, 0.2, 0], 'hind*': [0.1, 0.6, -0.2, 0] }, 'out'], [0.68, { up: -0.44, free: 1, spin: 2.2, roll: 2.9, head: [-0.5, 0.2, 0.2], jaw: [0.5, 0, 0], 'feet*': [0.1, 1.16, 0.1, 0.4], 'hind*': [0.1, 1.06, 0.1, 0.4], tail1: [0.9, 0, 0] }, 'in'],
      // All four in the air, and then, one after another, not.
      [0.9, { up: -0.44, free: 1, spin: 2.2, roll: 3, head: [-0.5, -0.2, 0], jaw: [0.5, 0, 0], foot0: [0.1, 1.2, 0.2, 0.4], foot1: [0.1, 1, -0.1, 0.4], 'hind*': [0.1, 1.1, 0.1, 0.4], tail1: [0.9, 0.2, 0], shake: 0.01 }, 'io'], [1.4, { up: -0.46, free: 1, spin: 2.2, roll: 3.1, head: [-0.6, 0.3, 0.2], jaw: [0.6, 0, 0], 'feet*': [0.2, 0.84, 0.1, 0.9], 'hind*': [0.2, 0.8, -0.1, 0.9], tail1: [0.9, 0, 0], tail2: [0.3, 0, 0], glow: -0.1 }, 'out'],
    ],
    balls: [['chest', 0, 0, 1, 5], ['rump', 0, 0, -3, 4.4], ['head', 0, 4, 2, 6.6], ['tail2', 0, 3, 0, 3]],
  },
  strikers: [['head', 'claw']],
};
export default puppetMob('liondog', SPEC, {
  look: L, height: 1.7, reach: 1.5, tones: { bite: [520, 0.2, 'square', 0.06, 160], pounce: [620, 0.26, 'triangle', 0.1, 380] },
  land: {
    bite(m, { g, at, sfx }) { edge(g, L, m.x, m.y + 0.8, m.z, m.yaw, 1.9, { sweep: 1.2, thick: 0.8, life: 0.16 }); scatter(g, L, at.x, at.y + 0.5, at.z, 6, { size: 0.1, spread: 2, up: 2, life: 0.4 }); sfx?.(300, 0.1, 'square', 0.09, 260); sfx?.(1567, 0.3, 'sine', 0.05, -20); },
    pounce(m, { g, at, sfx }) { boom(g, L, at.x, at.y, at.z, 1.4, { k: 0.4, light: 1 }); hoop(g, GILT, at.x, at.y, at.z, 0.3, 1.5, { secs: 0.1, n: 6, k: 0.4, heave: false }); thud(g, 90, 340, 0.1); for (const f of [1567, 2093]) sfx?.(f, 0.4, 'sine', 0.06, -20); },
  },
});
