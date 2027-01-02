import { ell } from '../../giantForm.js';
import { boom, lane, scatter, tone } from '../../grand/looks.js';
import { cluster, shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA, AQUA_L, GLASS, NIGHT, ROSE, ROSE_L, VIOLET_L, crystal, glowing, plain } from '../paint.js';
import { puppetMob } from '../puppet.js';

/** The Shardling: what was swept up after something broke, and would not stay swept. Six blades to run on, a back like a dropped plate, and an eye that it has been lent. */
const [L, ROSY] = [GIDRA_LOOKS.glass, GIDRA_LOOKS.rose];
const { cos, sin } = Math;
const joints = {
  body: [null, [0, 12, 0]],
  head: ['body', [0, 12.6, 5]],
  eye: ['head', [0, 13, 8.4]],
  'lid*': ['head', [1.2, 14.8, 7.4]],
  'fang*': ['head', [1.8, 10.8, 8]],
  back: ['body', [0, 15, -2]],
  tail: ['body', [0, 13, -6]],
};
const pieces = {
  body: [ell('core', [0, 12, -0.6], [4, 3, 5.4]), ...[-1, 1].flatMap((s) => [shard('glass', [s * 2, 13, 2], [s * 0.9, 0.5, -0.5], 7, 2, { n: 5, back: 2, tip: 0.6, flat: 0.7 }), shard('glass', [s * 2, 12.4, -3], [s * 0.8, 0.3, -1], 7, 1.8, { n: 5, back: 2, tip: 0.6, flat: 0.7 }), shard('glass', [s * 1.4, 10.4, 0], [s * 0.6, -0.8, 0.3], 4, 1.5, { n: 4, back: 1.6 })]), ell('heart', [0, 10, 0.6], [1.6, 1.2, 2.4], { hard: true })],
  // Everything that stands up on it, and no two bits of it from the same thing.
  back: [...cluster('rose', [-0.8, 14, 0], [[[-0.3, 1, -0.4], 9.6, 1.7], [[-0.9, 1, -0.1], 6.4, 1.2]], { n: 5, tip: 0.6 }), ...cluster('glass', [0.8, 14, -2], [[[0.36, 1, -0.7], 12.4, 1.9], [[1, 0.9, -0.5], 7.4, 1.3]], { n: 5, tip: 0.6 }), shard('aqua', [0.2, 14, 1.8], [0.2, 1, 0.1], 7, 1.4, { n: 4, back: 2, tip: 0.6 }), shard('aqua', [-0.6, 14, -4], [-0.3, 0.8, -1], 8, 1.4, { n: 4, back: 2, tip: 0.6 })],
  tail: [shard('glass', [0, 12.6, -5], [0, 0.5, -1], 10, 1.7, { n: 4, back: 2, tip: 0.8 }), ...[-1, 1].map((s) => shard('rose', [s * 1, 12.4, -5], [s * 0.6, 0.3, -1], 7, 1.1, { n: 4, back: 2, tip: 0.8 }))],
  head: [
    ell('core', [0, 12.8, 5.6], [3, 2.7, 2.6]), ell('socket', [0, 13, 7], [3, 2.8, 1.7], { hard: true }),
    shard('glass', [0, 15, 5], [0, 0.5, 1], 5.4, 1.7, { n: 4, back: 2, tip: 0.7, flat: 1.4 }), ...[-1, 1].flatMap((s) => [shard('glass', [s * 2.7, 13.4, 5], [s * 0.44, 0.2, 1], 5.4, 1.2, { n: 4, back: 2, tip: 0.7 }), shard('glass', [s * 1.6, 10.6, 5.4], [s * 0.3, -0.3, 1], 4, 1.1, { n: 4, back: 1.6, tip: 0.7 })]),
  ],
  eye: [ell('iris', [0, 13, 8], [2.3, 2.2, 1.3], { hard: true }), ell('pupil', [0, 13, 9], [0.5, 1.5, 0.6], { hard: true })],
  'lid*': [shard('glass', [0.2, 15, 8.4], [1, -0.3, -0.2], 3.4, 0.9, { n: 4, back: 0.4, tip: 0.6 })],
  'fang*': [shard('tip', [1.8, 10.8, 8], [-0.1, -0.5, 1], 4.4, 0.8, { n: 4, back: 1, tip: 0.8 })],
};
/* The six it runs on, carved going straight ahead of where they hang: each is turned to its own foot. */
const LEGS = [[0.8, 1.04, 'rose'], [1.6, 1, 'glass'], [2.56, 1.06, 'aqua']];
LEGS.forEach(([a, k, tag], i) => {
  const [x, z] = [sin(a) * 3, cos(a) * 3.8];
  const o = { K: 1.9, bounds: [-4, 14, -2, 30, -8, 26] };
  joints[`coxa${i}*`] = ['body', [x, 12, z]];
  joints[`hip${i}*`] = [`coxa${i}*`, [x, 12, z + 1]];
  joints[`shin${i}*`] = [`hip${i}*`, [x, 19.6, z + 7 * k]];
  joints[`foot${i}_*`] = [`shin${i}*`, [x, 2.4, z + 13 * k]];
  pieces[`hip${i}*`] = { ...o, shapes: [shard(tag, [x, 11.4, z + 0.6], [0, 1, 0.8], 12 * k, 1.3, { n: 4, tip: 0.4, flat: 0.6, back: 0.6 })] };
  pieces[`shin${i}*`] = { ...o, shapes: [shard(tag, [x, 19.6, z + 6.8 * k], [0, -1, 0.35], 18.4, 1.5, { n: 4, tip: 0.42, flat: 0.6 }), shard(tag, [x, 19, z + 7 * k], [0, 1, 0.1], 6, 1.5, { n: 4, tip: 0.84, flat: 0.6, back: 0.6 }), shard(tag, [x, 18, z + 7.4 * k], [0, 0.5, 1], 4.4, 0.8, { n: 4, tip: 0.7, back: 1 })] };
  pieces[`foot${i}_*`] = { ...o, shapes: [shard('tip', [x, 3.4, z + 12.9 * k], [0, -1, 0], 3.3, 0.8, { n: 4, tip: 0.7, back: 1 })] };
});
const mixed = (ramp, heart) => crystal(ramp, { more: 0.12, heart, from: 0.66 });
const paint = {
  core: plain(NIGHT, 0.14), glass: mixed(GLASS, VIOLET_L), rose: mixed(ROSE, ROSE_L), aqua: mixed(AQUA, AQUA_L), tip: crystal(GLASS, { more: 0.4 }),
  heart: glowing(ROSE_L, 0.1), socket: () => 0x080612, iris: (q) => AQUA_L[Math.hypot(q.x, q.y - 13) > 1.7 ? 1 : 3], pupil: () => 0x0a0614,
};

/** Its six feet `k` metres further out from it and `y` up. */
const reach = (k, y = 0) => Object.fromEntries(LEGS.flatMap(([a], i) => [1, -1].map((e, n) => [`foot${i * 2 + n}`, [e * sin(a) * k, y, cos(a) * k, 0]])));
const moves = {
  // Up on four, and the front two of it come down like scissors.
  bite: {
    wind: 0.55,
    rows: [
      [-0.55, null], [-0.16, { up: 0.24, fwd: -0.14, pitch: -0.6, head: [0.4, 0, 0], foot0: [0.06, 0.96, 0.02, 0], foot1: [-0.06, 0.96, 0.02, 0], 'lid*': [0, 0, 0.3], 'fang*': [0, 0.5, 0], glow: 0.4 }, 'io'],
      [0, { up: -0.16, fwd: 0.34, pitch: 0.24, head: [-0.2, 0, 0], foot0: [-0.3, 0.02, 0.56, 0], foot1: [0.3, 0.02, 0.56, 0], 'fang*': [0, -0.2, 0], 'lid*': [0, 0, -0.3] }, 'in'], [0.16, { up: -0.16, fwd: 0.34, pitch: 0.24, head: [-0.2, 0, 0], foot0: [-0.3, 0, 0.56, 0], foot1: [0.3, 0, 0.56, 0], 'lid*': [0, 0, -0.3] }], [0.5, null, 'io'],
    ],
  },
  // Flat; and then it is in the air, with all of its points first, going round.
  pounce: {
    wind: 0.55,
    rows: [
      [-0.55, null], [-0.3, { up: -0.3, fwd: -0.16, pitch: -0.1, ...reach(0.14), 'lid*': [0, 0, -0.5], shake: 0.012, glow: 0.5 }, 'io'], [-0.24, { up: -0.3, fwd: -0.16, pitch: -0.1, ...reach(0.14), 'lid*': [0, 0, -0.5], glow: 0.5 }], [-0.1, { up: 0.5, free: 1, whole: 1, fwd: 0.06, pitch: 0.5, roll: 2, ...reach(-0.3, 0.5), glow: 1 }, 'out'],
      [0, { up: 0.16, free: 1, whole: 1, fwd: 0.4, pitch: 0.7, roll: 5.6, ...reach(-0.34, 0.3), glow: 1 }, 'lin'], [0.1, { up: -0.16, fwd: 0.36, whole: 1, free: 1, pitch: 0.2, roll: 6.283, ...reach(0.1, 0.06) }, 'out'], [0.12, { up: -0.2, fwd: 0.34, pitch: 0.16, roll: 6.283, ...reach(0.16) }], [0.56, { roll: 6.283 }, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 2, joints, pieces, paint, bounds: [-16, 16, -1, 34, -18, 18],
  legs: LEGS.map(([a], i) => ({ swivel: `coxa${i}*`, splay: a, hip: `hip${i}*`, knee: `shin${i}*`, foot: `foot${i}_*`, bend: 1, sole: 2.4, toe: 0.4, heel: 0.4, wide: 0.3 })),
  feet: { lift: 0.26, stride: 0.7 }, every: 5,
  chains: [{ joints: ['tail'], sway: 0.2, rate: 3.4, stiff: 90 }],
  gait: { sway: 1.3, bob: 1.6, roll: 1.4 }, neck: [['head', 0.8], ['eye', 0.5]],
  stand: {}, hunt: { up: -0.06, pitch: 0.06, 'lid*': [0, 0, -0.34], 'fang*': [0, 0.16, 0] },
  moves,
  // It has one eye, and there is a great deal to look at.
  tick(m, dt, k) { if (!k.dead) { k.p.back.rotation.z += 0.05 * sin(k.t * 11) * k.pace; k.p.eye.rotation.y += 0.4 * Math.sign(sin(k.t * 1.7)) * (k.calm ? 1 : 0.1); } },
  habits: [
    ['taps', [[0.2, null], ...[0, 1, 2, 3, 4].map((i) => [0.5 + i * 0.22, { head: [0.3, 0, i % 2 ? 0.2 : -0.1], foot0: [-0.1, i % 2 ? 0 : 0.3, 0.14, 0], up: -0.04 }, 'io']), [2.2, null, 'io']]],
    ['shakes itself', [[0.2, null], [0.5, { up: 0.1, roll: 0.2 }, 'io'], ...[0, 1, 2, 3, 4, 5].map((i) => [0.62 + i * 0.1, { up: 0.1, roll: i % 2 ? 0.26 : -0.26, head: [0, 0, i % 2 ? -0.4 : 0.4], back: [0, 0, i % 2 ? 0.24 : -0.24] }, 'io']), [1.7, null, 'io']]],
  ],
  // On its back, with its legs in the air; and then it is what it was before.
  dies: {
    gone: 1.5, falls: 0.5,
    rows: [[0, null], [0.22, { up: 0.5, free: 1, whole: 1, roll: 1.6, ...reach(0.1, 0.4), glow: 1 }, 'out'], [0.5, { up: -0.16, free: 1, whole: 1, roll: 3, ...reach(-0.16, 0.1) }, 'in'], [0.8, { up: -0.2, free: 1, whole: 1, roll: 3.1, ...reach(-0.42, 0.06), head: [0.3, 0, 0.3], glow: -0.2 }, 'io'], [1.5, { up: -0.34, free: 1, whole: 1, roll: 3.14, ...reach(-0.5, 0), head: [0.4, 0, 0.4], back: [0, 0, 0.3], glow: -0.5 }, 'io']],
    balls: [['body', 0, 2, -1, 5], ['back', 0, 7, -3, 1.2]],
    then(m, u, { fl }) {
      if (u < 0.5 || fl.broke) return;
      fl.broke = true;
      for (const K of [L, ROSY]) scatter(m.game, m.x, m.y + 0.5, m.z, K.chips, 12, 5, 0.14, 1, 8, 4);
      tone(m.game, 1500, 0.3, 'triangle', 0.1, -1100);
    },
  },
  strikers: [['foot0_L', 'blade'], ['foot0_R', 'blade']],
};
export default puppetMob('shardling', SPEC, {
  look: L, height: 1.5, flare: [0.3, 0.3, 0.5],
  tones: { bite: [900, 0.16, 'triangle', 0.09, 300], pounce: [700, 0.3, 'triangle', 0.09, 700] },
  land: {
    bite(m, { g, at, sfx }) { boom(g, L, at.x, at.y, at.z, 1, { k: 0.3, light: 1, crack: false }); scatter(g, at.x, at.y + 0.2, at.z, ROSY.chips, 6, 4, 0.1, 0.7, 8, 3); sfx?.(1300, 0.1, 'triangle', 0.08, -600); },
    pounce(m, { g, at, sfx }) { lane(g, L, m.x, m.y, m.z, m.yaw, 0.4, 2.8, 0.8, { secs: 0.06, k: 0.2, tear: false }); scatter(g, at.x, at.y + 0.3, at.z, L.chips, 10, 5, 0.11, 0.8, 8, 3); sfx?.(1700, 0.14, 'triangle', 0.08, -1200); },
  },
});
