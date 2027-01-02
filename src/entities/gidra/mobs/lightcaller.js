import { ell, hoop, loft, path, slab } from '../../giantForm.js';
import { beam, chime, gather, scatter } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, GLASS, NIGHT, SILVER, SPECTRUM, VIOLET_L, cloth, crystal, glowing, metal, plain } from '../paint.js';
import { TAU, puppetMob } from '../puppet.js';
import { SEVEN } from '../vault.js';

/**
 * The Caller of Colours: a long thin person under a hood like half a tent. Its hands never touch what is between them: a prism as big as a head, and seven splinters
 * that go round it. When they stop going round it is time to be somewhere else.
 */
const L = GIDRA_LOOKS.prism;
const { cos, max, abs, sin } = Math;
const HELD = [0, 24, 11];
const joints = {
  hips: [null, [0, 20, 0]],
  chest: ['hips', [0, 25, -0.4]],
  head: ['chest', [0, 35.4, 1.4]],
  // Called an orb, prism or no: that is where src/entities/strikeFx.js draws the light in to.
  orb: ['chest', HELD], halo: ['chest', HELD],
  'arm*': ['chest', [4.4, 32.6, 0]], 'fore*': ['arm*', [7, 26.4, 1]], 'hand*': ['fore*', [7, 24, 7.6]], 'sleeve*': ['fore*', [7, 24.6, 4.6]],
  'thigh*': ['hips', [2.2, 19, 0]], 'shin*': ['thigh*', [2.4, 11, 0.8]], 'foot*': ['shin*', [2.6, 2, 0]],
  skirt: ['hips', [0, 20, 0.6]], train: ['hips', [0, 20, -0.6]], stole: ['chest', [0, 31, 3.6]], tail: ['chest', [0, 33, -3.6]],
};
/** A hanging panel from `top` to `low`, out to `out` by the bottom of it, as wide as `w` [at the top, at the bottom], in folds. `front` 1 before, -1 behind. */
const panel = (tag, top, low, z, out, w, front, t = 0.5) => ({
  tag, hard: true, d: (x, y, q) => {
    const k = (top - y) / (top - low);
    const wide = w[0] + (w[1] - w[0]) * k;
    const round = (x / wide) ** 2;
    return max(abs(q - front * (z + out * k - round * (z + out * k) + 0.5 * k * sin(x * 1.4))) - t, abs(x) - wide, -k * (top - low), (k - 1 + 0.03 * abs(sin(x * 0.9))) * (top - low));
  },
});
const pieces = {
  hips: [loft('robe', 'y', [[14, 0, 0, 3.6, 3, 3], [18, 0, 0, 3.6, 2.9, 2.9], [22, 0, 0, 3, 2.5, 2.5], [25.4, 0, 0, 2.8, 2.3, 2.3]]), hoop('trim', [0, 21.6, 0], 3, 0.8, 'y', { sq: 0.84, h: 1 }), shard('gem', [0, 21.6, 2.8], [0, 0, 1], 1.5, 1, { n: 4, back: 1 })],
  chest: [loft('robe', 'y', [[24.4, 0, 0, 2.9, 2.4, 2.4], [28, 0, -0.2, 3.5, 2.8, 2.8], [32, 0, -0.4, 4.2, 2.6, 3], [34.6, 0, 0, 2.2, 2, 2.2]]), ...[-1, 1].flatMap((s) => [shard('mantle', [s * 2.4, 34.4, -0.4], [s, -0.42, 0.06], 8, 2.7, { n: 4, back: 2, tip: 0.5, flat: 0.6 }), shard('mantle', [s * 2, 33.4, 0.6], [s * 0.6, -0.8, 0.5], 6, 1.8, { n: 4, back: 1, tip: 0.5, flat: 0.6 })]), hoop('trim', [0, 34.4, 0.2], 2.5, 0.6, 'y')],
  head: [
    // The hood, and nothing in it but what it looks at you with.
    shard('hood', [0, 36.6, -1.4], [0, 1, -0.3], 13, 4.4, { n: 4, turn: 0, back: 3.4, tip: 0.72 }), ell('dark', [0, 38.6, 1.6], [2.5, 3.4, 2], { hard: true }),
    path('trim', [[-2.9, 35.6, 2], [-2.5, 39.6, 2.3], [0, 43.4, 1.4], [2.5, 39.6, 2.3], [2.9, 35.6, 2]], 0.55, 0.55, { hard: true }),
    shard('mask', [0, 36.2, 2.7], [0, 1, -0.06], 5.4, 1.6, { n: 4, turn: 0, tip: 0.4, r0: 0.4, flat: 0.6 }), ell('eye', [0, 39.2, 3.5], [0.6, 1.5, 0.6], { hard: true }), ...[-1, 1].map((s) => ell('eye', [s * 1.5, 38.5, 3], [0.36, 0.7, 0.5], { hard: true })),
  ],
  orb: { K: 2.4, shapes: [shard('glass', [0, 17.6, 11], [0, 1, 0], 13.4, 1.7, { n: 3, turn: 0, tip: 0.2, r0: 1 })] },
  halo: { K: 2.4, shapes: Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU; return shard(`hue${i}`, [sin(a) * 5.4, 21, 11 + cos(a) * 5.4], [sin(a) * 0.3, 1, cos(a) * 0.3], 5.6, 0.62, { n: 4, turn: a, tip: 0.5, r0: 0.2 }); }) },
  'arm*': [path('robe', [[4.4, 32.6, 0], [7, 26.4, 1]], 1.9, 1.7)],
  'fore*': [path('robe', [[7, 26.4, 1], [7, 24, 7]], 1.6, 1.1), hoop('trim', [7, 24.4, 6], 1.4, 0.5, 'z')],
  'sleeve*': [{ tag: 'robe', hard: true, d: (x, y, z) => { const k = (25 - y) / 10; return max(abs(x - 7) - 1 - 0.7 * k, -k * 10, (k - 1) * 10, z - 7 - 0.4 * k, 1.6 + 1.6 * k - z); } }, { tag: 'lining', hard: true, d: (x, y, z) => max(abs(x - 7) - 1.5, abs(y - 15.2) - 0.5, abs(z - 5.2) - 2.2) }],
  'hand*': [slab('skin', [7, 23.9, 8.2], [0.6, 1.1, 1.2], 0.4), ...[-0.8, 0, 0.8].map((y) => path('skin', [[7, 24 + y, 9], [6.5, 24.1 + y * 1.5, 12]], 0.44, 0.34, { hard: true })), path('skin', [[6.6, 24.8, 8], [5.4, 25.8, 9.6]], 0.44, 0.34, { hard: true })],
  'thigh*': [path('under', [[2.2, 19, 0], [2.4, 11, 0.8]], 1.7, 1.3)], 'shin*': [path('under', [[2.4, 11, 0.8], [2.6, 2.4, 0]], 1.2, 0.9)],
  'foot*': [loft('shoe', 'z', [[-1.4, 2.6, 1.2, 1.1, 1.3, 1.1], [1, 2.6, 1, 1.3, 1, 0.9], [4, 2.6, 0.7, 0.7, 0.5, 0.6], [5.4, 2.6, 1.2, 0.3, 0.3, 0.3]], { hard: true })],
  skirt: [panel('robe', 20.6, 1.6, 2.6, 3.6, [3.6, 7.4], 1)], train: [panel('robe', 20.6, 1.2, 2.6, 5, [3.6, 7.8], -1)],
  stole: [-1, 1].map((s) => ({ tag: 'stole', hard: true, d: (x, y, z) => { const k = (32 - y) / 24; return max(abs(z - 3.3 - 2.6 * k) - 0.5, abs(x - s * (1.9 + 0.5 * k)) - 1.1, -k * 24, (k - 1 + 0.03 * abs(x - s * 2.4)) * 24); } })),
  tail: [panel('mantlecloth', 33.6, 9, 2.8, 2.6, [3, 5.2], -1)],
};
const ROBE = [0x1c1428, 0x342648, 0x54406e, 0x7a6494, 0xa892ba, 0xd8c8e0];
/** The seven as cloth has them. */
const DYED = [0x8e2440, 0x983e18, 0x946a18, 0x367a2a, 0x18747a, 0x244ca8, 0x5830a4];
const CLEAR = [0x3a2c7c, 0x5a4aa8, 0x8a7cd0, 0xb4a8e8, 0xdcd4f8, 0xffffff];
const paint = {
  robe: (q) => (q.y < 3.4 ? metal(SILVER, 0.1)(q) : cloth(ROBE, -0.06)(q)), lining: cloth([0x3a1030, 0x641c4c, 0x94306c, 0xbc5490, 0xdc88b4, 0xf4c0d8]), mantle: crystal(GLASS, { more: 0.16, heart: VIOLET_L, from: 0.86 }), trim: metal(SILVER, 0.12),
  hood: (q) => (q.nz > 0.5 && q.y > 46 ? SILVER[4] : cloth(ROBE, 0.04)(q)), dark: () => 0x07050e, mask: crystal(GLASS, { more: 0.14 }), eye: glowing(AQUA_L, 0.34), gem: glowing(VIOLET_L, 0.2), skin: plain([0x2a3448, 0x465a74, 0x6a86a0, 0x94b0c2, 0xbcd4de, 0xe4f2f4], 0.06), under: plain(NIGHT, 0.1), shoe: metal(NIGHT, 0.24),
  // The seven, one under the other.
  stole: (q) => { const n = Math.floor((31.6 - q.y) / 3.3); return (31.6 - q.y) % 3.3 < 0.5 ? SILVER[4] : DYED[max(0, Math.min(6, n))]; }, mantlecloth: cloth(NIGHT, 0.14),
  
  // White on two of its sides. It is the third that you have to look out for.
  glass: (q) => (q.nz < -0.4 && q.y > 18 && q.y < 28.6 ? SPECTRUM[Math.min(6, Math.floor((28.6 - q.y) / 1.5))] : crystal(CLEAR, { more: 0.14, heart: AQUA_L, from: 0.84 })(q)),
  ...Object.fromEntries(SPECTRUM.map((c, i) => [`hue${i}`, () => c])),
};
const AROUND = { 'hand*>': [6.6, 24.4, 8.4], 'hand*@': [-0.14, 0.1, 1] };
const moves = {
  // Up over its head with it, and the ring let out as wide as it goes; and it is pushed away, all of it, at you.
  cast: {
    wind: 0.8,
    rows: [
      [-0.8, null], [-0.4, { chest: [-0.16, 0, 0], head: [-0.1, 0, 0], 'hand*>': [8, 36, 6], 'hand*@': [-0.3, 0.9, 0.5], 'sleeve*': [0.9, 0, 0], 'orb+': [0, 17, -4], 'halo+': [0, 17, -4], 'halo~': 0.5, fwd: -0.06, foot1: [0, 0, -0.14, 0], glow: 0.6 }, 'io'],
      [-0.12, { chest: [-0.26, 0, 0], head: [-0.16, 0, 0], 'hand*>': [10.4, 39, 2], 'hand*@': [-0.1, 1, 0.3], 'sleeve*': [1.2, 0, 0], 'orb+': [0, 21, -6], 'halo+': [0, 21, -6], 'halo~': 1.1, 'orb~': 0.3, up: 0.04, fwd: -0.1, foot1: [0, 0, -0.14, 0], glow: 1.4, shake: 0.008 }, 'io'],
      [0, { chest: [0.3, 0, 0], head: [-0.14, 0, 0], 'hand*>': [3.4, 29, 14], 'hand*@': [-0.1, 0.5, 1], 'orb+': [0, 6, 8], 'halo+': [0, 6, 8], 'halo~': -0.5, 'orb~': -0.3, fwd: 0.16, up: -0.06, foot0: [0, 0, 0.26, 0], glow: 2 }, 'in'],
      [0.24, { chest: [0.34, 0, 0], head: [-0.16, 0, 0], 'hand*>': [5, 29, 14], 'hand*@': [-0.1, 0.8, 1], 'orb+': [0, 4, 5], 'halo+': [0, 4, 5], 'halo~': 0.4, 'orb~': -0.2, fwd: 0.18, up: -0.08, foot0: [0, 0, 0.26, 0], glow: 0.4 }, 'out'], [0.8, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.9, joints, pieces, paint, bounds: [-18, 18, -1, 54, -14, 18],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2, toe: 4, heel: 1.6 }], feet: { stride: 0.5, lift: 0.1 },
  chains: [{ joints: ['skirt'], stiff: 50, sway: 0.03, trail: 0.16, weight: 0.5 }, { joints: ['train'], stiff: 40, sway: 0.03, trail: -0.1, weight: 0.5 }, { joints: ['tail'], stiff: 40, sway: 0.04, trail: -0.14, weight: 0.8 }, { joints: ['stole'], stiff: 50, sway: 0.03, trail: 0.1, weight: 0.7 }, { joints: ['sleeveL'], stiff: 50, sway: 0.05, weight: 0.9 }, { joints: ['sleeveR'], stiff: 50, sway: 0.05, weight: 0.9 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', pole: [0.9, -0.7, -0.5], swing: 0.5 }],
  neck: [['chest', 0.3], ['head', 0.8]], gait: { bob: 0.5, sway: 0.5 },
  stand: { ...AROUND, head: [0.12, 0, 0] }, hunt: { 'hand*>': [7.4, 27, 9], 'orb+': [0, 3, 1], 'halo+': [0, 3, 1], head: [-0.12, 0, 0], up: -0.02 },
  moves,
  habits: [
    // Each of the seven looked at, as it goes by.
    ['counts them', [[0.3, null], [0.9, { 'handR>': [-4, 31, 10], 'handR@': [0.3, -0.2, 1], head: [0.16, -0.2, 0.1], 'halo~': 0.3 }, 'io'], [1.4, { 'handR>': [-3, 29, 12], 'handR@': [0.3, -0.6, 1], head: [0.24, -0.1, 0.1], 'halo~': 0.3 }, 'io'], [1.9, { 'handR>': [-4, 31, 10], 'handR@': [0.3, -0.2, 1], head: [0.16, 0.1, -0.1], 'halo~': 0.3 }, 'io'], [2.4, { 'handR>': [-3, 29, 12], 'handR@': [0.3, -0.6, 1], head: [0.24, 0.2, -0.1], 'halo~': 0.3 }, 'io'], [3.2, null, 'io']]],
    ['lets it up', [[0.3, null], [1.2, { 'orb+': [0, 12, 0], 'halo+': [0, 12, 0], 'halo~': 0.3, 'hand*>': [9, 30, 7], 'hand*@': [-0.2, 1, 0.4], head: [-0.34, 0, 0], glow: 0.4 }, 'io'], [2.3, { 'orb+': [0, 13, 0], 'halo+': [0, 13, 0], 'halo~': 0.4, 'hand*>': [9.4, 31, 7], 'hand*@': [-0.2, 1, 0.4], head: [-0.36, 0, 0], glow: 0.5 }, 'io'], [3.2, null, 'io']]],
  ],
  // Not as regular as it might be: it stops as the thing is thrown.
  tick(m, dt, k) {
    const wound = k.move ? max(0, Math.min(1, -(k.s ?? 0) * 2)) : 1;
    k.p.halo.rotation.y = k.t * 1.3 * (k.dead ? 0 : 1);
    k.p.orb.rotation.y = -k.t * 0.8 * (k.dead ? 0 : wound);
    if (!k.dead) { const by = 0.03 * sin(k.t * 1.9); k.p.orb.position.y += by; k.p.halo.position.y += by * 0.6; }
  },
  dies: {
    gone: 1.5, falls: 0.9,
    rows: [
      [0, { ...AROUND }], [0.3, { chest: [-0.3, 0, 0], head: [-0.4, 0, 0], 'hand*>': [10, 34, 8], 'hand*@': [0.2, 0.9, 0.5], 'orb+': [0, 10, 0], 'halo+': [0, 10, 0], 'halo~': 1.2, glow: 2 }, 'out'], [0.5, { up: -0.3, chest: [0.3, 0, 0], head: [0.5, 0, 0], 'hand*>': [8, 20, 8], 'orb+': [0, -4, 2], 'halo+': [0, 4, 0], 'halo~': -1, 'orb~': -0.1, glow: 0.4 }, 'in'],
      [0.95, { up: -0.84, fwd: 0.1, pitch: 1.3, free: 1, chest: [0.16, 0, 0], head: [0.2, 0.4, 0], 'hand*>': [10, 36, 4], 'hand*@': [0.2, 1, 0], 'halo~': -1, 'orb~': -1, 'feet*': [0.06, 0, -0.9, 1.3], skirt: [0.2, 0, 0], tail: [0.1, 0, 0], glow: -0.2 }, 'in'],
      [1.5, { up: -0.86, fwd: 0.1, pitch: 1.36, free: 1, chest: [0.16, 0, 0], head: [0.2, 0.4, 0], 'hand*>': [10, 36, 4], 'hand*@': [0.2, 1, 0], 'halo~': -1, 'orb~': -1, 'feet*': [0.06, 0, -0.9, 1.3], skirt: [0.2, 0, 0], tail: [0.1, 0, 0], glow: -0.34 }],
    ],
    balls: [['chest', 0, 5, 2.6, 2], ['hips', 0, 0, 2.6, 1.6], ['head', 0, 3, 1, 3], ['handL', 0, 0, 0, 1], ['handR', 0, 0, 0, 1]],
    then(m, u, { fl }) {
      if (u < 0.5 || fl.out) return;
      fl.out = true;
      const p = held(m);
      for (const K of SEVEN) scatter(m.game, p.x, p.y, p.z, K.chips, 5, 5, 0.12, 1, 7, 3);
      chime(m.game, 784, 0.1, 4);
    },
  },
  strikers: [],
};
const held = (m) => { const e = m.model.parts.orb.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14] }; };
export default puppetMob('lightcaller', SPEC, {
  look: L, height: 2.7, flare: [0.3, 0.25, 0.5], throws: { kind: 'prismbolt', from: ['orb', [0, 4.4, 2]] },
  tones: { cast: [523, 0.5, 'triangle', 0.1, 400] },
  live(m, i) { if (i.atk === 'strikeP' && i.at < 0) SEVEN.forEach((K, n) => gather(m, K, held(m), { rate: 6, r: 2, size: 0.09, key: `call${n}` })); },
  land: {
    cast(m, { g, sfx }) {
      const p = held(m);
      g.vfx.flash(p.x, p.y, p.z, L.hi, 3, 0.2, 9);
      SEVEN.forEach((K, n) => { const a = (n / 7) * TAU; beam(g, K, p, { x: p.x + cos(m.yaw) * sin(a) * 1.5, y: p.y + cos(a) * 1.5, z: p.z - sin(m.yaw) * sin(a) * 1.5 }, 0.16, 0.2); });
      sfx?.(1046, 0.3, 'triangle', 0.09, -500);
    },
  },
});
