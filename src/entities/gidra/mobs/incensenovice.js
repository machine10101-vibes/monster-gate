import { ell, hoop as band, loft, path, slab } from '../../giantForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beads, hollow, placeOf } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BRONZE, GOLD, INK_R, JADE_R, LACQUER, LAMP_L, SILK, SKIN, cloth, glowing, metal, plain } from '../paint.js';
import { puppetMob } from '../puppet.js';

/**
 * The Incense Novice: in his first year, which at the court is the first hundred. He is to keep the censer lit, keep it moving, and not breathe in; and he may, if a visitor
 * is rude about the smoke, let go of a little of it in their direction.
 */
const L = GIDRA_LOOKS.burn;
const { abs, max, sin } = Math;
const sides = (f) => [1, -1].flatMap(f);
const PLUM = [0x140c16, 0x281a2a, 0x42304a, 0x5e4868, 0x80688a, 0xa894b0];
const ASH = [0x5a565a, 0x8a8684, 0xb8b2aa];
const [hx, hy, hz] = [-8.6, 19, 2];
const joints = {
  hips: [null, [0, 18, 0]],
  chest: ['hips', [0, 22, 0]],
  head: ['chest', [0, 33.4, 1]],
  'arm*': ['chest', [5.4, 30.4, 0]], 'fore*': ['arm*', [7.8, 24.6, 0]], 'hand*': ['fore*', [8.6, 19, 2]], 'sleeve*': ['fore*', [7.8, 24.6, 0]],
  link: ['handR', [hx, hy, hz]], censer: ['link', [hx, hy, hz + 11]],
  'thigh*': ['hips', [2.8, 17, 0]], 'shin*': ['thigh*', [3.2, 9.6, 0.8]], 'foot*': ['shin*', [3.4, 2, 0]],
  skirtF: ['hips', [0, 17, 3]], skirtB: ['hips', [0, 17, -3]], sash: ['hips', [3.4, 17, 3.6]],
};
const skirt = (s) => hollow('robe', 'y', [[2.6, 0, 0, 7.6, 7, 6.8], [9, 0, 0, 6.2, 5.6, 5.4], [15, 0, 0, 5, 4.2, 4.2], [18.6, 0, 0, 4.2, 3.4, 3.4]], 0.9, (x, y, z) => max(-z * s, y - 17.8, 4 + 0.5 * sin(x * 1.3) - y));
const STICKS = [[-4.4, 52, -8], [-2.6, 55.4, -7.4], [-0.9, 53, -8.4], [0.9, 57, -7.2], [2.7, 54, -8], [4.4, 51.4, -7.6]];
const pieces = {
  hips: [loft('robe', 'y', [[13.6, 0, 0, 3, 2.6, 2.6], [16, 0, 0, 4.5, 3.8, 3.8], [20, 0, 0, 4.3, 3.5, 3.4], [23, 0, 0, 3.8, 3, 3]]), band('sash', [0, 18.6, 0], 4.5, 1, 'y', { h: 1.8, sq: 0.84 }), ell('sash', [3.4, 18.4, 3.7], [1.4, 1.3, 1], { hard: true })],
  chest: [
    loft('robe', 'y', [[21, 0, 0, 3.9, 3.2, 3.1], [25, 0, 0.2, 4.6, 3.7, 3.5], [29, 0, 0, 5.4, 3.6, 3.7], [31.6, 0, 0, 4.6, 2.9, 3.2], [33, 0, 0.3, 2.4, 2, 2.2]]), path('skin', [[0, 32, 0.4], [0, 34.6, 1]], 1.9, 1.8),
    path('collar', [[3, 33, -1], [2.6, 32, 2.4], [0.4, 28, 4], [-2.6, 22.6, 3.6]], 0.85, 0.8, { hard: true }), path('collar', [[-3, 33, -1], [-2.6, 32, 2.4], [-0.6, 29, 3.9]], 0.85, 0.75, { hard: true }), ...beads('bead', [[0, 32.4, -2.9], [3.4, 31.8, -0.4], [3.4, 29.4, 3.4], [1.6, 26, 4.6], [0, 25, 4.8], [-1.6, 26, 4.6], [-3.4, 29.4, 3.4], [-3.4, 31.8, -0.4], [0, 32.4, -2.9]], 0.8, { gap: 2 }),
    // Everything he will need this century, in a basket.
    loft('wicker', 'y', [[20, 0, -6, 3, 2, 2], [24, 0, -6.4, 4.4, 2.6, 2.4], [32, 0, -6.8, 5, 2.8, 2.6], [34, 0, -7, 5.4, 3, 2.8]]), ...[24, 33.6].map((y) => band('sash', [0, y, -6.4 - (y - 24) * 0.05], y > 30 ? 5.5 : 4.6, 0.55, 'y', { sq: 0.56 })), ...sides((s) => path('sash', [[3.6 * s, 33, -4.6], [3.9 * s, 33, 0], [4 * s, 29, 3.6], [4.2 * s, 24, 1.6], [3.6 * s, 22, -4.6]], 0.55, 0.55, { hard: true })),
    ...STICKS.flatMap(([x, y, z]) => [path('stick', [[x * 0.7, 33, -7], [x, y - 3, z]], 0.5, 0.5, { hard: true }), path('ash', [[x, y - 3, z], [x, y - 1.2, z]], 0.5, 0.5, { hard: true }), ell('ember', [x, y, z], [0.62, 1, 0.62], { hard: true })]),
  ],
  head: { K: 2, shapes: [
    ell('scalp', [0, 38.8, 0.8], [4.5, 4.9, 4.6]), ell('skin', [0, 36.6, 1.9], [4.1, 3.6, 3.7]), ell('skin', [0, 37, 5.4], [0.8, 0.75, 0.8]), ...sides((s) => [ell('blush', [2.4 * s, 36, 4.5], [1.2, 0.9, 0.9]), ell('skin', [4.6 * s, 37.4, 0.8], [0.9, 1.9, 1.3]), ell('skin', [4.6 * s, 35.6, 1], [0.7, 1, 0.8]),
      // Watering.
      path('dark', [[0.9 * s, 38, 5.1], [2 * s, 37.6, 5], [3.1 * s, 38, 4.4]], 0.4, 0.34, { hard: true }), path('dark', [[0.8 * s, 40.4, 5], [2 * s, 40.6, 4.8], [3.4 * s, 39.8, 4]], 0.4, 0.3, { hard: true })]),
    slab('dark', [0, 34.8, 5], [0.7, 0.4, 0.5], 0.2), ...[-1.1, 1.1].flatMap((x) => [0, 1, 2].map((i) => ell('dot', [x, 42.9 - i * 0.7, 3 + i * 0.9], 0.42, { hard: true }))), loft('collar', 'y', [[33, 0, 0.6, 2.8, 2.6, 2.6], [34.2, 0, 0.6, 2.8, 2.6, 2.6]]),
  ] },
  'arm*': [path('robe', [[5.2, 30.6, 0], [7.8, 24.6, 0]], 2.7, 2.5)],
  'fore*': [path('skin', [[7.8, 24.6, 0], [8.5, 20, 1.6]], 1.4, 1)],
  'sleeve*': [hollow('robe', 'y', [[18.4, 8.5, -0.6, 2.9, 2.6, 6.2], [20.6, 8.3, -0.2, 2.8, 2.6, 4.8], [23, 8, 0, 2.6, 2.5, 3.2], [25.4, 7.7, 0, 2.5, 2.5, 2.5]], 0.75, (x, y, z) => max(19.9 + 0.3 * sin(z * 1.3) - y, y - 24.8))],
  'hand*': [slab('skin', [8.7, 18.3, 2.2], [1, 1.5, 1.3], 0.7), path('skin', [[8, 18.9, 3.2], [7.8, 17.6, 3.5]], 0.5, 0.42)],
  // Carved held out level, +z being the way it hangs.
  link: { bounds: [hx - 4, hx + 4, hy - 4, hy + 4, hz - 3, hz + 14], shapes: [band('gold', [hx, hy, hz], 1.1, 0.42, 'x'), ...[1.8, 3.7, 5.6].map((z, i) => band('gold', [hx, hy, hz + z], 0.85, 0.38, i % 2 ? 'x' : 'y')), ...[0, 2.09, 4.19].map((a) => path('gold', [[hx, hy, hz + 6.4], [hx + Math.cos(a) * 2.2, hy + sin(a) * 2.2, hz + 11.6]], 0.36, 0.36, { hard: true }))] },
  censer: { bounds: [hx - 6, hx + 6, hy - 6, hy + 6, hz + 7, hz + 22], shapes: [
    loft('bronze', 'z', [[hz + 9.4, hx, hy, 1, 1, 1], [hz + 10.6, hx, hy, 2.3, 2.3, 2.3], [hz + 12.2, hx, hy, 3, 3, 3]], { hard: true }), ell('coal', [hx, hy, hz + 13], [2.7, 2.7, 1.3], { hard: true }), loft('bronze', 'z', [[hz + 13.6, hx, hy, 3.3, 3.3, 3.3], [hz + 15.4, hx, hy, 3.2, 3.2, 3.2], [hz + 17.4, hx, hy, 1.7, 1.7, 1.7], [hz + 18, hx, hy, 0.8, 0.8, 0.8]], { hard: true }),
    band('gold', [hx, hy, hz + 13.8], 3.3, 0.5, 'z'), ...[0.5, 2.6, 4.7].map((a) => path('gold', [[hx + Math.cos(a) * 2, hy + sin(a) * 2, hz + 16.4], [hx + Math.cos(a) * 2.9, hy + sin(a) * 2.9, hz + 19]], 0.7, 0.5, { hard: true })), ...[0, 2.09, 4.19].map((a) => path('bronze', [[hx + Math.cos(a) * 2.7, hy + sin(a) * 2.7, hz + 12], [hx + Math.cos(a) * 2.9, hy + sin(a) * 2.9, hz + 14]], 0.55, 0.55, { hard: true })),
  ] },
  'thigh*': [path('under', [[2.8, 17, 0], [3.2, 9.6, 0.8]], 2.2, 1.8)], 'shin*': [path('under', [[3.2, 9.6, 0.8], [3.4, 5, 0.2]], 1.8, 1.5), path('skin', [[3.3, 5.4, 0.2], [3.4, 2.4, 0]], 1.1, 1)],
  'foot*': [loft('skin', 'z', [[-1.8, 3.4, 1.5, 1, 0.9, 0.9], [0.4, 3.4, 1.6, 1.4, 1.1, 1], [3.6, 3.5, 1.2, 1.4, 0.7, 0.8], [4.4, 3.5, 1.1, 0.8, 0.5, 0.5]]), slab('wicker', [3.45, 0.35, 1], [1.7, 0.35, 3.4], 0.2), path('sash', [[1.9, 0.8, 1.4], [3.5, 2.6, 2], [5, 0.8, 1.4]], 0.4, 0.4, { hard: true })],
  skirtF: [skirt(1)], skirtB: [skirt(-1)], sash: [path('sash', [[3.4, 18, 4], [3.8, 12, 5.8], [4.4, 7.4, 7.2]], 0.95, 0.75, { hard: true })],
};
const paint = {
  robe: cloth(PLUM, -0.08), collar: cloth(SILK, -0.12), sash: cloth(LACQUER, 0.04), under: cloth(SILK, -0.24), skin: plain(SKIN, 0.02, { mottle: 0.06 }), scalp: (q) => plain(SKIN, q.y > 39.4 && q.z < 4.4 ? -0.16 : 0.02, { mottle: 0.08 })(q), blush: plain([0x5a2418, 0x86402a, 0xb05c40, 0xc8765a, 0xd88e70, 0xe8a88a], 0), dark: plain(INK_R, -0.16), dot: () => 0x6a3a28,
  bead: metal(JADE_R, 0.2), wicker: (q) => plain([0x2a1a0c, 0x4a3016, 0x6e4a24, 0x946a38, 0xb48c54, 0xd0b07c], (Math.floor(q.y * 0.8) + Math.floor((abs(q.x) + q.z) * 0.8)) % 2 ? 0.08 : -0.14)(q), stick: plain(LACQUER, 0.06), ash: () => ASH[2], ember: glowing(LAMP_L, 0.2), gold: metal(GOLD, 0.06), bronze: metal(BRONZE, 0.24), coal: glowing(LAMP_L, 0.1),
};
const PRAY = { 'handL>': [1.8, 30.6, 9.4], 'handL@': [-0.2, 1, 0.3] };
const moves = {
  // Out, back, and out again as far as the chain goes; and what is in it goes further.
  cast: {
    wind: 0.8,
    rows: [
      [-0.8, null], [-0.56, { chest: [-0.06, 0.1, 0], 'handR>': [-8, 28, 9], 'link@': [0, -0.5, 1], ...PRAY }, 'io'], [-0.42, { chest: [0, -0.2, 0], 'handR>': [-10, 27, 5], 'link@': [-0.1, -1, -0.1], ...PRAY }, 'lin'],
      [-0.26, { chest: [-0.1, -0.6, 0], head: [0, 0.5, 0], 'handR>': [-12, 29, -3], 'link@': [-0.3, 0.1, -1], 'handL>': [5, 27, 9], 'handL@': [0, 0.5, 1], foot1: [0, 0, -0.2, 0], fwd: -0.14, glow: 0.8 }, 'out'], [-0.18, { chest: [-0.12, -0.66, 0], head: [0, 0.54, 0], 'handR>': [-12, 29.6, -4], 'link@': [-0.3, 0.3, -1], 'handL>': [5, 27, 10], 'handL@': [0, 0.5, 1], foot1: [0, 0, -0.2, 0], fwd: -0.15, glow: 1 }],
      [-0.07, { chest: [0.06, -0.1, 0], 'handR>': [-10, 26, 5], 'link@': [-0.2, -1, -0.1], 'handL>': [9, 25, 4], 'handL@': [0, 0.3, 1], foot0: [0, 0.1, 0.2, 0], glow: 1.4 }, 'in'], [0, { chest: [0.22, 0.34, 0], head: [-0.2, -0.3, 0], 'handR>': [-6, 31, 12], 'link@': [0, 0.1, 1], 'handL>': [13, 24, -3], 'handL@': [0.4, 0, -1], foot0: [0, 0, 0.36, 0], fwd: 0.22, up: -0.08, glow: 2 }, 'lin'],
      [0.14, { chest: [0.16, 0.4, 0], head: [-0.24, -0.3, 0], 'handR>': [-6, 35, 11], 'link@': [0, 1, 0.5], 'handL>': [13, 24, -3], 'handL@': [0.4, 0, -1], foot0: [0, 0, 0.36, 0], fwd: 0.22, up: -0.06, glow: 0.4 }, 'out'], [0.34, { chest: [0.08, 0.1, 0], 'handR>': [-8, 31, 10], 'link@': [0, -0.4, 1], foot0: [0, 0, 0.3, 0], fwd: 0.14, ...PRAY }, 'io'], [0.52, { 'handR>': [-9, 28, 8], 'link@': [0, -1, -0.4], ...PRAY }, 'io'], [0.8, null, 'io'],
    ],
  },
};
const HANG = { 'link@': [0, -1, 0.02] };
const SNEEZE = { ...HANG, 'handR>': [-10, 28, 7] };
export const SPEC = {
  U: 0.05, K: 1.7, joints, pieces, paint, bounds: [-14, 14, -1, 60, -12, 12],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2, toe: 4.4, heel: 2 }], feet: { stride: 0.7, lift: 0.14 },
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 1, pole: [1, -0.8, -0.3] }],
  chains: [{ joints: ['skirtF'], sway: 0.03, trail: 0.16, weight: 0.8 }, { joints: ['skirtB'], sway: 0.03, trail: -0.16, weight: 0.6 }, { joints: ['sash'], sway: 0.06, trail: 0.26, weight: 0.9 }, { joints: ['censer'], sway: 0.1, lift: 0.1, rate: 2.4, stiff: 40, damp: 3 }],
  gait: { bob: 0.7, sway: 1.1 }, neck: [['chest', 0.2], ['head', 0.8]],
  stand: { ...HANG, 'handR>': [-10, 27.6, 7.6], ...PRAY, 'sleeve*': [-0.3, 0, 0] }, hunt: { ...HANG, chest: [0.06, -0.2, 0], head: [0, 0.2, 0], 'handR>': [-10.6, 29, 7], ...PRAY, foot0: [0.02, 0, 0.12, 0], foot1: [-0.02, 0, -0.12, 0], up: -0.04, 'sleeve*': [-0.3, 0, 0] },
  moves,
  habits: [
    ['breathes in', [[0.3, null], [0.9, { ...SNEEZE, ...PRAY, chest: [-0.16, 0, 0], head: [-0.3, 0, 0] }, 'io'], [1.2, { ...SNEEZE, ...PRAY, chest: [-0.2, 0, 0], head: [-0.4, 0, 0] }], [1.5, { ...SNEEZE, 'handL>': [3, 32, 8], 'handL@': [-0.6, 0.7, 0.3], chest: [-0.26, 0, 0], head: [-0.5, 0, 0], up: 0.02 }, 'io'], [1.62, { ...SNEEZE, 'handL>': [2, 33, 9], 'handL@': [-0.6, 0.7, 0.3], chest: [0.44, 0, 0], head: [0.5, 0, 0], up: -0.1, fwd: -0.1 }, 'in'], [2, { ...SNEEZE, 'handL>': [2, 33, 9], 'handL@': [-0.6, 0.7, 0.3], chest: [0.3, 0, 0], head: [0.3, 0.3, 0], up: -0.06 }, 'io'], [2.7, null, 'io']]],
    ['keeps it moving', [[0.3, null], ...[0, 1, 2, 3, 4, 5].map((i) => [0.8 + i * 0.5, { 'handR>': [-10, 28.4, 7.6 + (i % 2 ? 1 : -1)], 'link@': [-0.1, -1, i % 2 ? 0.9 : -0.7], ...PRAY, chest: [0, i % 2 ? 0.1 : -0.1, 0] }, 'io']), [3.9, null, 'io']]],
  ],
  dies: {
    gone: 1.7, falls: 0.96,
    rows: [
      [0, { ...HANG, 'handR>': [-10, 27.6, 7.6], ...PRAY }], [0.3, { ...HANG, 'handR>': [-11, 31, 6], 'handL>': [6, 27, 8], 'handL@': [0, 1, 0.4], chest: [-0.2, 0, 0], head: [-0.3, 0, 0], fwd: -0.1 }, 'out'],
      // Down on his knees, and then his forehead: he was taught to do it properly.
      [0.64, { up: -0.44, 'handR>': [-9, 27, 9], 'link@': [-0.5, -0.5, 1], 'handL>': [5, 25, 9], 'handL@': [0, 0.4, 1], chest: [0.1, 0, 0], head: [0.2, 0, 0], 'feet*': [0, 0.14, -0.44, 1.1], free: 1 }, 'in'], [0.96, { up: -0.5, fwd: 0.1, 'handR>': [-9, 31, 14], 'link@': [-0.5, -0.12, 1], 'handL>': [6, 33, 14], 'handL@': [0, 0, 1], chest: [1.2, 0, 0], head: [0.3, 0, 0], 'feet*': [0, 0.14, -0.44, 1.1], free: 1 }, 'in'], [1.6, { up: -0.52, fwd: 0.1, 'handR>': [-9, 31, 14], 'link@': [-0.5, -0.12, 1], 'handL>': [6, 33, 14], 'handL@': [0, 0, 1], chest: [1.28, 0, 0], head: [0.34, 0, 0], 'feet*': [0, 0.14, -0.44, 1.1], free: 1, glow: -0.1 }, 'out'],
    ],
    balls: [['head', 0, 5, 1, 4.6], ['hips', 0, 0, 0, 3.6], ['handL', 0, 0, 0, 1], ['censer', 0, 0, 4, 3.4]],
  },
  // It swings as he goes, and it is never quite out.
  tick(m, dt, k) {
    k.p.link.rotateX(0.16 * (1 - k.wind) * (0.4 + k.pace) * sin(k.t * 2.6));
    if (!m.game?.fx || k.dead) return;
    for (const { R } of monsterEvents(m, 'censer', 9 + 20 * k.wind)) { const c = placeOf(m, SPEC, 'censer', [0, 0, 3]); m.game.fx.emit(c.x + (R() - 0.5) * 0.3, c.y, c.z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 0.5 + R() * 0.5, (R() - 0.5) * 0.3, R() < 0.16 ? L.hue : ASH[(R() * 3) | 0], 0.1, 1.2, -0.5); }
    for (const { R } of monsterEvents(m, 'sticks', 5)) { const [x, y, z] = STICKS[(R() * STICKS.length) | 0]; const c = placeOf(m, SPEC, 'chest', [x, y - 22, z]); m.game.fx.emit(c.x, c.y, c.z, (R() - 0.5) * 0.2, 0.6, (R() - 0.5) * 0.2, ASH[1 + ((R() * 2) | 0)], 0.09, 1.4, -0.4); }
  },
};
export default puppetMob('incensenovice', SPEC, {
  look: L, height: 2.5, throws: { kind: 'censerbolt', from: ['censer', [0, 0, 3]] }, tones: { cast: [196, 0.6, 'sine', 0.12, 120] },
  land: {
    cast(m, { g, sfx }) {
      const p = placeOf(m, SPEC, 'censer', [0, 0, 3]);
      g.vfx.flash(p.x, p.y, p.z, L.hi, 2.6, 0.2, 8); g.vfx.ring(p.x, p.y, p.z, { color: L.hue, r0: 0.2, r1: 1.3, life: 0.26, thick: 0.2 });
      sfx?.(784, 0.5, 'sine', 0.08, -30); sfx?.(240, 0.3, 'sawtooth', 0.05, -160);
    },
  },
});
