import { ell, hoop, loft, path, slab } from '../../giantForm.js';
import { cut } from '../../manForm.js';
import { boom, lane, later, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AMBER_L, GEODE, GLASS, RUST, SILVER, VIOLET_L, crystal, glowing, metal, over, plain, vnoise, worn } from '../paint.js';
import { TAU, puppetMob } from '../puppet.js';

/**
 * The Geode Breaker: it was a boulder until somebody cracked it to see if there was anything in it. There was. It has taken against doors, and wears the irons off the
 * last one.
 */
const [L, ROCK] = [GIDRA_LOOKS.prism, GIDRA_LOOKS.geode];
const { cos, sin } = Math;
const joints = {
  hips: [null, [0, 16, -1]],
  chest: ['hips', [0, 20, -0.6]],
  head: ['chest', [0, 33, 7]], jaw: ['head', [0, 31.6, 8.4]],
  'arm*': ['chest', [11, 31, 0.6]], 'fore*': ['arm*', [14.4, 20, 0.6]], 'hand*': ['fore*', [14.4, 9.6, 3]],
  chain1: ['foreL', [17, 13, 2]], chain2: ['chain1', [17, 9, 2]],
  'thigh*': ['hips', [4.6, 15, -1]], 'shin*': ['thigh*', [5.4, 8.6, 0.8]], 'foot*': ['shin*', [5.6, 2.6, -0.4]],
};
/** Where it was cracked. */
const open = (x, y, z) => 1 - Math.hypot(x / (7 + 0.8 * sin(y * 1.7)), (y - 25) / 7.4, (z - 10.6) / 8.4);
const lump = (x, y, z, r, rot = [0, 0, 0], tag = 'stone') => slab(tag, [x, y, z], [r, r * 0.86, r * 0.94], r * 0.42, { rot });
const pieces = {
  hips: [lump(0, 15.6, -1, 5.4, [0.2, 0.4, 0]), lump(3, 17, -2, 3.6, [0.3, 0.9, 0.2]), lump(-3, 17, -2, 3.6, [0.4, 0.2, -0.3]), hoop('iron', [0, 18, -0.6], 5.6, 1, 'y', { sq: 0.84, h: 1.6 }), slab('iron', [0, 17.4, 4.4], [2.4, 2.6, 0.8], 0.4), slab('dark', [0, 17.6, 5.1], [0.6, 1.1, 0.5], 0.2)],
  chest: [
    ...[ell('stone', [0, 27, 0], [10.4, 9.6, 7.8]), slab('stone', [5.6, 31, -0.4], [6, 5, 5.6], 2.4, { rot: [0.1, 0.3, -0.3] }), slab('stone', [-5.8, 30.4, -0.6], [6, 5.2, 5.8], 2.4, { rot: [-0.1, -0.5, 0.26] }), slab('stone', [0, 21.4, 1.4], [6, 3.4, 4.8], 1.8, { rot: [0.1, 0.2, 0] })].map((q) => cut(q, open)),
    // And what there was.
    cut(ell('inside', [0, 25.4, 0.6], [8.4, 8.4, 6.6]), open), ell('heart', [0, 24.6, 3.4], [2, 2.6, 1.8], { hard: true }),
    ...Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU + (i % 2) * 0.2; const k = i % 2 ? 0.94 : 0.66; return shard(i % 4 === 2 ? 'amber' : 'violet', [sin(a) * 6.2 * k, 25 + cos(a) * 6.6 * k, 2.8], [-sin(a) * 0.34, -cos(a) * 0.34, 1], 5.4 + (i % 3) * 1.2, 1.25, { n: 5, turn: i, back: 1, tip: 0.5 }); }),
    // Some of it has come out at the back.
    ...[[-4, 35, -3, -0.5, 9, 1.9], [-1, 36, -4, -0.1, 12, 2.2], [3, 35.6, -3.6, 0.4, 8, 1.8], [5.6, 34, -3, 0.9, 6, 1.5]].map(([x, y, z, d, l, r], i) => shard('violet', [x, y - 1, z], [d, 1, -0.6], l, r, { n: 6, turn: i, back: 2, tip: 0.5 })),
    path('iron', [[9.4, 35, 2], [10, 27, 6], [6, 19.4, 6.2], [0, 18, 5.4]], 0.9, 0.9, { hard: true }),
  ],
  head: [lump(0, 34.4, 7.4, 3.5, [0.1, 0.1, 0], 'skull'), slab('skull', [0, 36.6, 9.4], [3.8, 1.3, 2], 0.6, { rot: [0.2, 0, 0.06] }), ...[-1, 1].map((s) => slab('dark', [s * 1.7, 34.9, 10.5], [1.1, 0.8, 0.6], 0.2)), ...[-1, 1].map((s) => slab('eye', [s * 1.7, 34.9, 10.9], [0.8, 0.6, 0.5], 0.15)), slab('skull', [0, 33.4, 10.8], [0.9, 1, 0.9], 0.4), shard('violet', [1.4, 37, 6.6], [0.3, 1, -0.3], 4.4, 1, { n: 5, back: 1 }), shard('violet', [-0.8, 37, 6], [-0.3, 1, -0.4], 3, 0.8, { n: 5, back: 1 })],
  jaw: [slab('skull', [0, 31.2, 9], [3.2, 1.3, 2.6], 0.7), ...[-1.8, 0, 1.8].map((x) => shard('tooth', [x, 32, 11], [0, 1, 0], 1.5, 0.6, { n: 4, back: 0.4 }))],
  'arm*': [lump(11.6, 31.6, 0, 5.2, [0.3, 0.5, 0.2]), lump(13, 26, 0.4, 3.6, [0.2, 0.2, 0.5]), lump(14.2, 21.6, 0.4, 3, [0.6, 0.1, 0]), shard('violet', [13.6, 34.6, -1], [0.7, 1, -0.3], 6, 1.5, { n: 5, back: 2, tip: 0.5 }), shard('violet', [15, 32.6, 0.6], [1, 0.6, 0.1], 4, 1.1, { n: 5, back: 2, tip: 0.5 })],
  'fore*': [loft('stone', 'y', [[9, 14.4, 3, 3, 3, 3], [13, 14.4, 2, 4, 3.8, 3.8], [17, 14.4, 1, 3.8, 3.6, 3.6], [20.4, 14.4, 0.6, 2.8, 2.6, 2.6]]), hoop('iron', [14.4, 16.4, 1.2], 3.8, 0.9, 'y', { h: 1.5 }), hoop('iron', [14.4, 11.6, 2.4], 3.7, 0.9, 'y', { h: 1.4 }), ...[0.4, 2, 3.6, 5.2].map((a) => ell('iron', [14.4 + sin(a) * 4.5, 16.4, 1.2 + cos(a) * 4.5], [0.7, 0.7, 0.7], { hard: true }))],
  // Two boulders, that it happens to be able to open.
  'hand*': [lump(14.4, 6.4, 4, 4.8, [0.2, 0.3, 0.1]), ...[-3, -1, 1, 3].map((z) => slab('stone', [11.6 - Math.abs(z) * 0.1, 4.6, 4 + z * 1.1], [1.7, 2, 1.05], 0.5)), slab('stone', [12, 8, 8], [1.5, 1.4, 1.9], 0.6, { rot: [0.2, 0.5, 0] }), ...[[17.8, 6, 6], [18.4, 6.4, 3], [16.6, 4, 7.6]].map(([x, y, z], i) => shard('violet', [x, y, z], [0.9, -0.1 - 0.1 * i, 0.4], 2.6, 0.9, { n: 5, back: 1.6 }))],
  chain1: [hoop('iron', [17, 12, 2], 1.2, 0.5, 'x', { h: 1 }), hoop('iron', [17, 10, 2], 1.1, 0.5, 'z', { h: 1 })], chain2: [hoop('iron', [17, 8, 2], 1.1, 0.5, 'x', { h: 1 }), slab('wood', [17.2, 4.6, 2], [0.9, 2.6, 2.2], 0.2, { rot: [0.2, 0, 0.1] })],
  'thigh*': [lump(4.8, 13.6, -0.8, 4, [0.3, 0.2, 0.1]), lump(5.4, 9.6, 0.6, 3, [0.1, 0.6, 0])], 'shin*': [loft('stone', 'y', [[2, 5.6, -0.4, 3, 3, 2.8], [5, 5.6, 0, 3.2, 3.2, 3], [9, 5.4, 0.8, 2.6, 2.6, 2.6]]), shard('violet', [5.8, 8.4, 2.6], [0.2, 0.6, 1], 2.8, 1, { n: 5, back: 1 })],
  'foot*': [slab('stone', [5.7, 2, 0.8], [3.7, 2.1, 4.2], 1), ...[-2.2, 0, 2.2].map((x) => slab('stone', [5.7 + x, 1.3, 5], [1, 1.3, 1.3], 0.4))],
};
/** Rough, but for the rings that there are round the hole in any geode; and moss of no colour that there is a name for. */
const RINGS = [0xb4a8dc, 0x46367e, 0x8472bc];
const rock = (q) => { const k = -open(q.x, q.y, q.z); return k < 0.3 ? RINGS[Math.min(2, Math.max(0, Math.floor(k / 0.1)))] : worn(GEODE, 0.04, 0.3, 2.4)(q); };
const paint = {
  skull: worn(GEODE, 0.08, 0.3, 2.4), stone: over((q) => q.ny > 0.5 && vnoise(q.x / 2.6, q.y / 2.6, q.z / 2.6, 31) > 0.6, plain([0x1e1a3a, 0x30285c, 0x483c82, 0x6454a4, 0x8a78c4, 0xb4a4e0], 0.04), rock), inside: crystal(GLASS, { more: -0.06 }), dark: () => 0x0a0812, iron: over((q) => vnoise(q.x / 2, q.y / 2, q.z / 2, 51) > 0.62, plain(RUST, 0.16), metal(SILVER, -0.1)), wood: plain([0x1c100a, 0x342014, 0x50341f, 0x70492c, 0x93653f, 0xb88858]),
  violet: crystal(GLASS, { more: 0.14, heart: VIOLET_L, from: 0.56 }), amber: (q) => AMBER_L[q.shape.along(q.x, q.y, q.z) > 0.6 ? 2 : 1], heart: glowing(VIOLET_L, 0.5), eye: glowing(AMBER_L, 0.3), tooth: crystal(GLASS, { more: 0.34 }),
};
const moves = {
  // Both of them over its head, as if there were a door there.
  bite: {
    wind: 0.75,
    rows: [
      [-0.75, null], [-0.3, { chest: [-0.34, 0, 0], head: [0.3, 0, 0], jaw: [0.3, 0, 0], 'hand*>': [7, 46, -4], 'hand*@': [-0.2, 1, -0.3], up: 0.02, fwd: -0.16, foot1: [0, 0, -0.14, 0], glow: 0.3 }, 'io'], [-0.14, { chest: [-0.44, 0, 0], head: [0.4, 0, 0], jaw: [0.4, 0, 0], 'hand*>': [6.4, 47, -7], 'hand*@': [-0.2, 1, -0.5], up: 0.04, fwd: -0.2, foot1: [0, 0, -0.14, 0], glow: 0.6 }, 'out'],
      [0, { chest: [0.6, 0, 0], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], 'hand*>': [6.4, 29, 21], 'hand*@': [-0.1, -1, 0.5], up: -0.24, fwd: 0.24, foot0: [0.06, 0, 0.26, 0], glow: 1 }, 'in'], [0.24, { chest: [0.6, 0, 0], head: [-0.36, 0, 0], jaw: [0.3, 0, 0], 'hand*>': [6.8, 29, 21], 'hand*@': [-0.1, -1, 0.5], up: -0.26, fwd: 0.24, foot0: [0.06, 0, 0.26, 0] }], [0.8, null, 'io'],
    ],
  },
  // And one from the far side of it, with all of itself behind.
  pounce: {
    wind: 0.75,
    rows: [
      [-0.75, null], [-0.26, { chest: [0.1, -0.9, 0.1], hips: [0, -0.2, 0], head: [0, 0.8, 0], 'handR>': [-19, 25, -9], 'handR@': [-0.2, -0.1, 1], 'handL>': [10, 27, 13], 'handL@': [-0.3, 0.6, 1], up: -0.14, fwd: -0.24, foot1: [-0.06, 0, -0.34, 0], glow: 0.4 }, 'io'],
      [0, { chest: [0.26, 0.9, -0.1], hips: [0, 0.2, 0], head: [-0.1, -0.7, 0], jaw: [0.5, 0, 0], 'handR>': [-5, 26, 24], 'handR@': [0.2, 0, 1], 'handL>': [15, 20, -6], 'handL@': [0.2, -0.8, 0.4], up: -0.16, fwd: 0.4, foot1: [-0.02, 0, 0.5, 0], glow: 0.7 }, 'in'], [0.2, { chest: [0.28, 1, -0.1], hips: [0, 0.2, 0], head: [-0.1, -0.76, 0], jaw: [0.3, 0, 0], 'handR>': [-3, 25, 24], 'handR@': [0.3, 0, 1], 'handL>': [15, 20, -6], 'handL@': [0.2, -0.8, 0.4], up: -0.18, fwd: 0.42, foot1: [-0.02, 0, 0.5, 0] }, 'out'], [0.8, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.4, joints, pieces, paint, bounds: [-24, 24, -1, 52, -14, 20],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.6, toe: 6, heel: 3.4 }], feet: { lift: 0.2 },
  chains: [{ joints: ['chain1', 'chain2'], axis: 'z', sway: 0.06, stiff: 30, damp: 2, weight: 0.9 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', pole: [1, 0.2, -0.8], swing: 3 }],
  neck: [['chest', 0.3], ['head', 0.7]], gait: { sway: 1.6, bob: 1.5, roll: 2, lean: 0.4 },
  stand: { chest: [0.08, 0, 0], 'hand*>': [15, 11.6, 4], 'hand*@': [0, -1, 0.26] }, hunt: { chest: [0.1, 0, 0], head: [-0.12, 0, 0], jaw: [0.14, 0, 0], 'hand*>': [14.6, 15, 9], 'hand*@': [-0.1, -0.8, 0.6], up: -0.06, 'feet*': [0.04, 0, 0, 0] },
  moves,
  habits: [
    // There is always one that itches.
    ['scratches', [[0.3, null], [0.9, { chest: [0.06, -0.1, 0], head: [0.4, -0.1, 0], 'handR>': [-6, 24, 13], 'handR@': [0.8, 0.4, 0.2] }, 'io'], ...[0, 1, 2, 3].map((i) => [1.15 + i * 0.2, { chest: [0.06, -0.1, 0], head: [0.4, -0.1, 0.06], 'handR>': [-5, i % 2 ? 26 : 22, 13], 'handR@': [0.8, 0.4, 0.2] }, 'io']), [2.7, null, 'io']]],
    ['tries its fists', [[0.3, null], [0.8, { 'hand*>': [11, 25, 14], 'hand*@': [-0.4, 0.2, 1] }, 'io'], [0.96, { 'hand*>': [5.4, 25, 15], 'hand*@': [-0.4, 0.2, 1], chest: [0.06, 0, 0], head: [0.1, 0, 0] }, 'in'], [1.3, { 'hand*>': [11, 25, 14], 'hand*@': [-0.4, 0.2, 1] }, 'io'], [1.46, { 'hand*>': [5.4, 25, 15], 'hand*@': [-0.4, 0.2, 1], chest: [0.06, 0, 0], head: [0.1, 0, 0] }, 'in'], [2.4, null, 'io']]],
  ],
  // To its knees, and looks down to see what it was that went out; and the rest of it after that.
  dies: {
    gone: 1.5, falls: 0.9,
    rows: [
      [0, null], [0.28, { up: -0.2, chest: [-0.2, 0.2, 0], head: [-0.3, 0, 0.2], jaw: [0.5, 0, 0], 'hand*>': [17, 22, 4], 'hand*@': [0.4, -0.6, 0.6], glow: 1.2 }, 'out'], [0.56, { up: -0.36, chest: [0.4, 0, 0], head: [0.6, 0, 0], 'hand*>': [14, 15, 9], 'hand*@': [0, -1, 0.3], glow: 0.2 }, 'in'],
      [0.95, { up: -0.56, fwd: 0.3, pitch: 1.34, free: 1, chest: [0.1, 0.1, 0], head: [-0.4, 0.5, 0], 'hand*>': [17, 36, 6], 'hand*@': [0.2, 1, 0.1], 'feet*': [0.08, 0.14, -0.5, 1.2], glow: -0.2 }, 'in'], [1.5, { up: -0.58, fwd: 0.3, pitch: 1.4, free: 1, chest: [0.1, 0.1, 0], head: [-0.4, 0.5, 0], 'hand*>': [17, 36, 6], 'hand*@': [0.2, 1, 0.1], 'feet*': [0.08, 0.14, -0.5, 1.2], glow: -0.5 }],
    ],
    balls: [['chest', 0, 6, 1, 8], ['hips', 0, 0, 0, 5], ['head', 0, 1, 1, 3], ['handL', 0, -3, 1, 4], ['handR', 0, -3, 1, 4]],
    then(m, u, { fl }) {
      if (u < 0.92 || fl.down) return;
      fl.down = true;
      const [x, z] = [m.x + sin(m.yaw) * 2, m.z + cos(m.yaw) * 2];
      boom(m.game, ROCK, x, m.y, z, 2.4, { k: 0.6, light: 1 });
      scatter(m.game, x, m.y + 0.6, z, L.chips, 14, 5, 0.16, 1, 8, 4);
      thud(m.game, 40, 120, 0.16);
    },
  },
  strikers: [['handL', 'claw'], ['handR', 'claw']],
};
export default puppetMob('geodon', SPEC, {
  look: ROCK, height: 2.1, flare: [0.34, 0.24, 0.5],
  tones: { bite: [110, 0.4, 'sawtooth', 0.11, 60], pounce: [90, 0.4, 'sawtooth', 0.11, 90] },
  land: {
    bite(m, { g, at, sfx }) {
      boom(g, ROCK, at.x, at.y, at.z, 2.6, { k: 0.7, light: 2 });
      for (const a of [-0.5, 0, 0.5]) later(g, 0.04, () => lane(g, ROCK, at.x, at.y, at.z, m.yaw + a, 0.4, 2.8, 0.9, { secs: 0.1, k: 0.25, streak: false }));
      scatter(g, at.x, at.y + 0.4, at.z, L.chips, 8, 5, 0.13, 0.9, 8, 4);
      sfx?.(160, 0.2, 'square', 0.1, -90);
      thud(g, 44, 150, 0.16);
    },
    pounce(m, { g, at, sfx }) { boom(g, ROCK, at.x, at.y, at.z, 1.8, { k: 0.5, light: 1.5, crack: false }); scatter(g, at.x + sin(m.yaw) * 0.6, at.y + 1.4, at.z + cos(m.yaw) * 0.6, [...ROCK.chips, ...L.chips], 14, 6, 0.15, 0.8, 7, 3); sfx?.(200, 0.16, 'square', 0.1, -120); thud(g, 52, 180, 0.13); },
  },
});
