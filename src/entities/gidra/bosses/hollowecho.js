import * as THREE from 'three';
import { ell, hoop, loft, path, slab } from '../../giantForm.js';
import { cut } from '../../manForm.js';
import { beam, boom, chime, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud } from '../../grand/looks.js';
import { blade, shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, GLASS, NIGHT, VIOLET_L, cloth, crystal, glowing, metal, vnoise } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { PAIR, last } from '../vault.js';

/**
 * The Hollow Echo: the armour of somebody who came to the vault and was so much admired by its walls that in the end only the admiring was left. There is nobody in it.
 * Whatever it does, it has done again a moment after, and that one will cut you too.
 */
const { abs, cos, floor, max, min, PI, sin } = Math;
const [L, SILV] = [GIDRA_LOOKS.prism, GIDRA_LOOKS.silver];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  hips: [null, [0, 25, 0]],
  chest: ['hips', [0, 30, 0]],
  head: ['chest', [0, 45.6, 0.6]],
  halo: ['chest', [0, 46, -3]],
  'arm*': ['chest', [8, 41.4, 0]],
  'fore*': ['arm*', [9.8, 33.4, 0.2]],
  'hand*': ['fore*', [10, 25, 1.4]],
  sword: ['handR', [-10, 24.6, 1.6]],
  shield: ['handL', [10, 24.8, 2.4]],
  'thigh*': ['hips', [3.2, 24, 0]],
  'shin*': ['thigh*', [3.7, 13.4, 0.9]],
  'foot*': ['shin*', [3.9, 2.8, -0.4]],
  'tasset*': ['hips', [4.4, 26, 0.4]],
  apron: ['hips', [0, 24, 3]],
  cape1: ['chest', [0, 41, -4]],
  cape2: ['cape1', [0, 27, -6]],
};
/** Plate, open at its ends, so that what is not in it can be seen. */
const open = (s, a, b) => cut(s, (x, y) => max(a - y, y - b));
const light = (a, b, r) => shard('soul', a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), r, { n: 5, tip: 0.5, r0: 0.5, turn: 0.2 });
const pieces = {
  hips: [
    loft('mirror', 'y', [[20.6, 0, 0, 3.4, 2.6, 2.6], [23, 0, 0, 4.6, 3.4, 3.4], [26, 0, 0, 4, 3.2, 3.2]], { hard: true }), hoop('gold', [0, 25.8, 0], 4.1, 0.7, 'y', { sq: 0.8, h: 1.1 }), ell('gem', [0, 25.8, 3.4], [1.3, 1.3, 0.9], { hard: true }),
    light([0, 26.4, 0], [0.6, 33, 0.4], 1.3), light([1.6, 26, 0.4], [-1.4, 32, 0.6], 0.6), light([-1.8, 26, -0.4], [1.2, 32, 0], 0.6),
  ],
  chest: [
    loft('mirror', 'y', [[30.6, 0, 0.2, 3.9, 3.4, 2.8], [34, 0, 0.6, 5.8, 4.6, 3.6], [38.6, 0, 0.7, 7.6, 5, 4], [41.6, 0, 0, 6.8, 3.8, 3.8], [43.4, 0, 0, 3.4, 3, 3]], { hard: true }),
    // A ridge down it, and gold laid along the edges.
    path('gold', [[0, 42.6, 3.4], [0, 38, 6], [0, 31, 3.9]], 0.7, 0.6, { hard: true }), ...[-1, 1].flatMap((s) => [path('gold', [[s * 0.6, 36, 5.9], [s * 4, 38.8, 4.9], [s * 6.6, 41.8, 2.6]], 0.55, 0.5, { hard: true }), path('gold', [[s * 0.6, 33, 4.6], [s * 3.4, 34.4, 4], [s * 5.9, 35, 1.4]], 0.5, 0.45, { hard: true })]),
    hoop('gold', [0, 30.9, 0.2], 3.9, 0.5, 'y', { sq: 0.82 }), ell('gem', [0, 38.4, 5.8], [1.5, 1.9, 1], { hard: true }),
    cut(hoop('mirror', [0, 44, 0.2], 3.2, 0.9, 'y', { h: 2.4 }), (x, y, z) => y - 44.8 - z * 0.16), light([0, 42, 0.2], [0, 48.4, 0.6], 1.5),
  ],
  head: [
    // A helm with its visor up, and the dark in it.
    cut(loft('mirror', 'y', [[46.6, 0, 0.8, 2.4, 2.6, 2.3], [49, 0, 0.8, 3.1, 3.5, 3], [52.6, 0, 0.5, 3.1, 3.3, 3.1], [55, 0, -0.2, 1.8, 1.8, 2.2], [56, 0, -0.6, 0.8, 0.8, 1]], { hard: true }), (x, y, z) => -max(abs(x) - 1.9, 47.6 - y, y - 52, 1.4 - z)),
    ell('void', [0, 50, 0.4], [2.4, 2.8, 1.8], { hard: true }), shard('soul', [0, 48.4, 2.1], [0, 1, 0.1], 2.8, 0.6, { n: 4, tip: 0.7 }),
    path('gold', [[-2.3, 47.4, 3.2], [-2.3, 52.2, 3], [0, 53, 3.9], [2.3, 52.2, 3], [2.3, 47.4, 3.2]], 0.5, 0.5, { hard: true }), hoop('gold', [0, 46.8, 0.8], 2.6, 0.5, 'y'),
    slab('mirror', [0, 54.4, 3.2], [2.3, 0.5, 2], 0.3, { rot: [-0.5, 0, 0] }), shard('glass', [0, 55, -0.8], [0, 0.8, -1], 5.4, 1, { n: 4, back: 1, tip: 0.7 }),
  ],
  // A looking-glass that somebody dropped, and it kept.
  halo: [
    hoop('gold', [0, 47, -3.6], 4.4, 0.5, 'z'),
    ...[[-1.62, 8, 1.5], [-1.1, 11, 1.9], [-0.62, 9, 1.6], [-0.2, 13.6, 2.1], [0.24, 10.4, 1.7], [0.7, 12.4, 2], [1.2, 9, 1.6], [1.7, 9.6, 1.7]].map(([a, l, w]) => blade('sliver', [sin(a) * 4.4, 47 + cos(a) * 4.4, -3.7], [sin(a) * (4.4 + l), 47 + cos(a) * (4.4 + l), -4.4], w, 0.5, [0, 0, 1], { at: 0.4, root: 0.2 })),
  ],
  'arm*': [
    light([7.4, 40.4, 0], [9.8, 33, 0.2], 1),
    // The great shoulder of it, in three leaves.
    ell('mirror', [8.8, 42.4, 0], [3.9, 2.9, 3.7], { hard: true }), slab('mirror', [10.2, 40, 0], [3.1, 0.7, 3.5], 0.5, { rot: [0, 0, -0.66] }), slab('mirror', [10.6, 38.2, 0], [2.5, 0.6, 2.9], 0.5, { rot: [0, 0, -0.9] }), hoop('gold', [8.8, 42, 0], 3.9, 0.44, 'y', { sq: 0.95 }), blade('sliver', [10.2, 44, 0], [14.4, 50.6, -1.4], 1.9, 0.6, [0, 0, 1], { at: 0.3, root: 0.5 }),
    open(loft('mirror', 'y', [[34.8, 9.5, 0.1, 1.9, 1.9, 1.9], [38.6, 8.6, 0, 2.2, 2.2, 2.2]], { hard: true }), 34.9, 39),
  ],
  'fore*': [light([9.8, 33.6, 0.2], [10, 25.4, 1.3], 0.8), ell('mirror', [9.9, 33.2, -0.5], [1.9, 1.7, 1.9], { hard: true }), shard('glass', [10, 33.2, -1.6], [0.3, 0.3, -1], 3.4, 0.9, { n: 4, back: 1 }), loft('mirror', 'y', [[26.4, 10, 1.1, 1.6, 1.7, 1.6], [29.4, 9.9, 0.7, 2.3, 2.2, 2.1], [31.6, 9.9, 0.4, 2.5, 2.3, 2.4]], { hard: true }), hoop('gold', [9.9, 31.5, 0.4], 2.4, 0.44, 'y'), hoop('gold', [10, 26.6, 1.1], 1.7, 0.4, 'y')],
  'hand*': [slab('mirror', [10, 24.6, 1.6], [1.3, 1.6, 1.7], 0.6), ...[-1, 0, 1].map((k) => slab('mirror', [9.4, 24 + k * 0.1, 1.6 + k * 1.15], [1.3, 1.3, 0.44], 0.3)), slab('gold', [11.1, 25.2, 1.6], [0.5, 1, 1.5], 0.3)],
  // Carved level with the floor, its blade before it and its edge down.
  sword: { at: [-10, 24.6, 1.6], bounds: [-20, 0, 14, 34, -10, 44], shapes: [
    path('grip', [[-10, 24.6, -3], [-10, 24.6, 5]], 0.7, 0.66, { hard: true }), ell('gem', [-10, 24.6, -3.8], [1.2, 1.2, 1.2], { hard: true }),
    path('gold', [[-10, 19, 7.4], [-10, 22.4, 5.4], [-10, 24.6, 5], [-10, 26.8, 5.4], [-10, 30.2, 7.4]], 0.9, 0.8, { hard: true }), shard('glass', [-10, 24.6, 5.4], [0, 0, 1], 4, 1.6, { n: 4, back: 1, flat: 0.7 }),
    blade('edge', [-10, 24.6, 5], [-10, 24.6, 40], 2.3, 0.85, [1, 0, 0], { at: 0.16, root: 0.8 }),
  ] },
  shield: { K: 1.7, at: [10, 24.8, 2.4], bounds: [-2, 22, 4, 46, -2, 10], shapes: [
    { tag: 'glassface', hard: true, d: (x, y, z) => { const u = abs(x - 10), v = y - 25; const w = v > 0 ? 7.6 : 7.6 * (1 - (v / -17) ** 1.7); return max((u - w) * 0.75, v - 12 + u * 0.3, -17 - v, abs(z - 4.6 + u * u * 0.03) - 0.5); } },
    { tag: 'gold', hard: true, d: (x, y, z) => { const u = abs(x - 10), v = y - 25; const w = v > 0 ? 8.2 : 8.2 * (1 - (v / -18) ** 1.7); const o = max((u - w) * 0.75, v - 12.8 + u * 0.3, -18 - v); return max(o, -o - 1.3, abs(z - 4.6 + u * u * 0.03) - 1); } },
    shard('glass', [10, 36.8, 4.6], [0, 1, 0], 4.6, 1.3, { n: 4, back: 1, tip: 0.7 }), ...[-1, 1].map((s) => shard('glass', [10 + s * 7.4, 34, 3.4], [s, 0.7, 0], 3.6, 1, { n: 4, back: 1, tip: 0.7 })), slab('grip', [10, 25, 3.2], [1.2, 3, 0.7], 0.3),
  ] },
  'thigh*': [light([3.2, 23.6, 0], [3.7, 13, 0.9], 1.1), loft('mirror', 'y', [[14.8, 3.6, 0.9, 2, 2.1, 1.9], [18, 3.4, 0.6, 2.7, 2.7, 2.4], [21.4, 3.3, 0.2, 2.7, 2.5, 2.5]], { hard: true }), hoop('gold', [3.3, 21.2, 0.2], 2.6, 0.44, 'y')],
  'shin*': [light([3.7, 13, 0.9], [3.9, 3, -0.3], 0.9), ell('mirror', [3.7, 13.4, 1.4], [1.9, 2, 1.9], { hard: true }), shard('sliver', [3.7, 13.6, 2.6], [0.1, 0.9, 1], 3.4, 1.1, { n: 4, back: 1 }), loft('mirror', 'y', [[4.4, 3.9, -0.2, 1.5, 1.7, 1.5], [7.6, 3.8, 0.3, 2.2, 2.2, 2], [11, 3.7, 0.7, 2, 2, 1.9]], { hard: true }), path('gold', [[3.8, 11, 2.7], [3.9, 4.6, 1.6]], 0.44, 0.4, { hard: true })],
  'foot*': [loft('mirror', 'z', [[-2.4, 3.9, 1.5, 1.5, 1.5, 1.5], [0, 3.9, 1.7, 1.9, 1.9, 1.6], [3.4, 3.9, 1, 1.6, 1.1, 1], [6, 3.9, 0.5, 0.6, 0.5, 0.5]], { hard: true }), hoop('gold', [3.9, 3, -0.4], 1.6, 0.4, 'y')],
  'tasset*': [blade('mirror', [4.6, 26, 0.6], [7.4, 15.6, 1], 2.9, 0.8, [1, 0.2, 0.2], { at: 0.4, root: 0.6 }), path('gold', [[4.9, 25.4, 2.6], [6.6, 19, 2.6], [7.6, 15.6, 1]], 0.44, 0.4, { hard: true })],
  apron: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (25 - y) / 17; return max(abs(z - 3.2 - 0.6 * k) - 0.45, abs(x) - 2.3 + 0.4 * k, -k * 17, (k - 1 + abs(x) * 0.1) * 17); } }],
  cape1: { K: 1.6, shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (42.6 - y) / 33; return max(abs(z + 4.2 + 3.4 * k + 0.6 * k * sin(x * 1.3)) - 0.55, abs(x) - 5.6 - 4 * k, y - 42.6, 26.4 - y); } }, hoop('gold', [0, 42.4, -1], 4, 0.6, 'y', { sq: 0.9 })] },
  cape2: { K: 1.6, shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const k = (42.6 - y) / 33; const rag = 0.3 * abs(sin(x * 0.62 + 0.6)) + 0.1 * abs(sin(x * 2.1)); return max(abs(z + 4.2 + 3.4 * k + 0.6 * k * sin(x * 1.3)) - 0.55, abs(x) - 5.6 - 4 * k, y - 27.4, (k - 1 + rag) * 24); } }] },
};
/** What a mirror has in it: the sky at the top, a dark line where the world ends, and the floor of the place. */
const SKY = [0x4e5f92, 0x7488b8, 0xa4b6d8, 0xd6e2f4];
const FLOOR = [0x15142a, 0x2c2846, 0x54466a, 0x7c6688];
const mirror = (more = 0) => (q) => {
  const h = q.ny * 0.8 + 0.34 * sin(q.y * 0.5 + q.x * 0.2 + q.nx * 1.4) + 0.24 * (vnoise(q.x / 4, q.y / 4, q.z / 4, 5) - 0.5) - q.crease * 0.3 + more;
  if (h > 0.05) return SKY[min(3, floor((h - 0.05) * 4))];
  return FLOOR[max(0, min(3, floor(-h * 3.4)))];
};
const GILT = [0x2a1620, 0x55303a, 0x86544e, 0xb07c62, 0xd6a884, 0xf4dcc0];
const paint = {
  mirror: mirror(0.06), sliver: (q) => (q.shape.along(q.x, q.y, q.z) > 0.86 ? VIOLET_L[3] : mirror(0.34)(q)), gold: metal(GILT, 0.02), soul: glowing(VIOLET_L, 0.24), gem: glowing(AQUA_L, 0.2), void: () => 0x07050f, grip: cloth(NIGHT, 0.1), glass: crystal(GLASS, { more: 0.2, heart: VIOLET_L, from: 0.6 }), cloth: cloth([0x120818, 0x260f30, 0x431a4c, 0x66296a, 0x8c4088, 0xb868a8], 0.04),
  edge: (q) => { const e = abs(q.y - 24.6); return e < 0.5 ? VIOLET_L[q.z < 34 ? 2 : 3] : e > 1.5 || q.z > 34 ? 0xe4ecf8 : SKY[(floor(q.z * 0.35) % 3 + 3) % 3]; },
  // In the shield there is a place, and it is not this one.
  glassface(q) {
    const [x, y] = [q.x - 10, q.y - 25];
    if (q.nz < -0.3) return 0x241c38;
    const crack = min(abs(y - 3 - x * 0.7 - 0.9 * sin(x * 1.7)), abs(x + 2 + y * 0.34 + 0.8 * sin(y)) + (y > 1 ? 0 : 9), abs(y + x * 1.3 + 2 + 0.7 * sin(y * 1.3)) + (y < 2 ? 0 : 9));
    if (crack < 0.34) return AQUA_L[3];
    const sun = Math.hypot(x - 2.4, y - 5.2);
    if (sun < 1.7) return 0xf4e6f0;
    if (sun < 2.7) return 0xc8a0d0;
    if (abs(x + y * 0.6 - 4) < 0.7 || abs(x + y * 0.6 - 6) < 0.4) return 0xc4d2ec;
    if (y < -3.4) return [0x2a2444, 0x3c325a][(floor(x * (7 / (6 - y))) + floor(Math.log2(1.5 - y - 3.4 + 5) * 4) + 40) % 2];
    return y < -2.6 ? 0x14122a : y < 1 ? 0x9a84b8 : y < 5 ? 0x7480b4 : 0x52629c;
  },
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const GUARD = { 'handL>': [6, 34, 12], 'handL@': [0.05, 0, 1] };
const moves = {
  // Round from behind it, flat, and as far as it will go.
  firstcut: {
    wind: 0.85,
    rows: [
      [-0.85, null], [-0.3, { chest: [0.06, -0.9, 0], head: [0, 0.8, 0], 'handR>': [-10, 35, -9], 'handR@': [-0.5, 0.12, -1, 1.5], 'handL>': [4, 35, 12], 'handL@': [0, 0.1, 1], foot1: [-0.1, 0, -0.34, 0], turn: -0.2, up: -0.12 }, 'io'], [-0.1, { chest: [0.1, -1, 0], head: [0, 0.9, 0], 'handR>': [-10, 35, -10], 'handR@': [-0.4, 0.14, -1, 1.5], 'handL>': [4, 35, 12], 'handL@': [0, 0.1, 1], foot1: [-0.1, 0, -0.34, 0], turn: -0.24, up: -0.14 }, 'out'],
      [0, { chest: [0.16, 0.3, 0], 'handR>': [-4, 33, 12], 'handR@': [-0.1, -0.24, 1, 1.5], 'handL>': [14, 34, 0], 'handL@': [1, 0, 0.3], foot0: [0.1, 0, 0.5, 0], turn: 0.1, fwd: 0.3, up: -0.26 }, 'in'],
      [0.12, { chest: [0.16, 0.9, 0], head: [0, -0.7, 0], 'handR>': [7, 34, 8], 'handR@': [1, 0, -0.1, 1.5], 'handL>': [14, 34, -3], 'handL@': [1, 0, -0.2], foot0: [0.1, 0, 0.5, 0], turn: 0.3, fwd: 0.34, up: -0.26 }, 'out'],
      [0.44, { chest: [0.14, 0.96, 0], head: [0, -0.8, 0], 'handR>': [7, 34, 7], 'handR@': [1, 0.1, -0.3, 1.5], 'handL>': [14, 34, -3], 'handL@': [1, 0, -0.2], foot0: [0.1, 0, 0.5, 0], turn: 0.3, fwd: 0.34, up: -0.24 }], [0.95, null, 'io'],
    ],
    stage(put, s, { m }) { echo(m, put, 0, { late: 0.2, k: soft(s, 0, 0.1, 0.5, 0.8) }); },
  },
  // Three of it raise a sword: three swords come down.
  echocut: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.5, { chest: [-0.1, 0, 0], 'handR>': [-5, 50, -3], 'handR@': [0.1, 1, -0.3], 'handL>': [5, 47, 1], 'handL@': [0.5, 0.4, 0.8], up: 0.02, glow: 0.3 }, 'io'], [-0.16, { chest: [-0.26, 0, 0], head: [0.1, 0, 0], 'handR>': [-3, 53, -5], 'handR@': [0.06, 0.6, -1], 'handL>': [7, 46, 0], 'handL@': [0.7, 0.4, 0.6], up: 0.05, fwd: -0.14, foot1: [0, 0, -0.2, 0], glow: 0.7 }, 'out'],
      [0, { chest: [0.42, 0, 0], head: [-0.3, 0, 0], 'handR>': [-2, 32, 14], 'handR@': [0, -0.34, 1], 'handL>': [12, 31, 2], 'handL@': [0.9, 0, 0.4], up: -0.34, fwd: 0.34, foot0: [0, 0, 0.6, 0], glow: 1 }, 'in'],
      [0.34, { chest: [0.46, 0, 0], head: [-0.3, 0, 0], 'handR>': [-2, 31, 14], 'handR@': [0, -0.38, 1], 'handL>': [12, 31, 2], 'handL@': [0.9, 0, 0.4], up: -0.36, fwd: 0.34, foot0: [0, 0, 0.6, 0], glow: 0.4 }], [0.95, null, 'io'],
    ],
    stage(put, s, { m }) { const k = soft(s, -0.75, 0.35, 0.3, 0.65); const a = 0.62 * soft(s, -0.7, 0.45, 9, 9); echo(m, put, 0, { late: 0.03, ry: a, out: 4 * a, k }); echo(m, put, 1, { late: 0.06, ry: -a, out: 4 * a, k }); },
  },
  // Behind the shield, and then not behind it.
  mirrorlunge: {
    wind: 1,
    rows: [
      [-1, null], [-0.4, { chest: [0.3, -0.5, 0], head: [-0.2, 0.4, 0], 'handL>': [2, 37, 12], 'handL@': [0, 0, 1], 'handR>': [-11, 31, -9], 'handR@': [0.16, 0, 1, 1.5], up: -0.36, fwd: -0.24, foot0: [0, 0, 0.2, 0], foot1: [0, 0, -0.44, 0] }, 'io'], [-0.1, { chest: [0.34, -0.56, 0], head: [-0.2, 0.4, 0], 'handL>': [2, 37, 12], 'handL@': [0, 0, 1], 'handR>': [-11, 31, -11], 'handR@': [0.14, 0, 1, 1.5], up: -0.42, fwd: -0.34, foot0: [0, 0, 0.2, 0], foot1: [0, 0, -0.44, 0], shake: 0.006, glow: 0.5 }, 'io'],
      [0.04, { chest: [0.3, 0.7, 0], head: [-0.3, -0.6, 0], 'handL>': [14, 34, -6], 'handL@': [1, 0, -0.4], 'handR>': [-7, 41, 14], 'handR@': [-0.5, -0.05, 1, 1.5], up: -0.36, fwd: 0.5, pitch: 0.16, foot0: [0, 0, 0.74, 0], foot1: [0, 0, -0.5, 0.5], gone: 0.3, glow: 1 }, 'in'],
      [0.36, { chest: [0.3, 0.72, 0], head: [-0.3, -0.6, 0], 'handL>': [14, 34, -6], 'handL@': [1, 0, -0.4], 'handR>': [-7, 41, 14.6], 'handR@': [-0.5, -0.05, 1, 1.5], up: -0.38, fwd: 0.54, pitch: 0.18, foot0: [0, 0, 0.74, 0], foot1: [0, 0, -0.5, 0.5], gone: 1, glow: 0.7 }, 'out'], [0.62, { chest: [0.3, 0.72, 0], head: [-0.3, -0.6, 0], 'handL>': [14, 34, -6], 'handL@': [1, 0, -0.4], 'handR>': [-7, 41, 14.6], 'handR@': [-0.5, -0.05, 1, 1.5], up: -0.38, fwd: 0.54, pitch: 0.18, foot0: [0, 0, 0.74, 0], foot1: [0, 0, -0.5, 0.5], gone: 1 }], [1.2, null, 'io'],
    ],
    stage(put, s, { m }) { const k = soft(s, 0, 0.06, 0.4, 0.8); echo(m, put, 0, { late: 0.09, k }); echo(m, put, 1, { late: 0.18, k: k * 0.8 }); echo(m, put, 2, { late: 0.27, k: k * 0.6 }); },
  },
  // The sword struck flat upon the shield: and how it rings.
  shieldring: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.5, { chest: [0.1, 0.5, 0], head: [0, -0.3, 0], 'handL>': [6, 42, 12], 'handL@': [-0.3, 0.3, 1], 'handR>': [-15, 40, 2], 'handR@': [-1, 0.5, 0.2, 0], up: -0.1, foot0: [0.14, 0, 0.1, 0], foot1: [-0.14, 0, -0.1, 0] }, 'io'], [-0.14, { chest: [0, -0.4, 0], head: [0, 0.3, 0], 'handL>': [7, 42, 12], 'handL@': [-0.3, 0.3, 1], 'handR>': [-17, 42, -3], 'handR@': [-1, 0.5, -0.5, 0], up: -0.06, foot0: [0.14, 0, 0.1, 0], foot1: [-0.14, 0, -0.1, 0], glow: 0.4 }, 'out'],
      [0, { chest: [0.1, 0.3, 0], 'handL>': [5, 40, 12], 'handL@': [-0.2, 0.2, 1], 'handR>': [-9, 35, 17], 'handR@': [0.9, 0.16, 0.24, 1.5], up: -0.2, foot0: [0.14, 0, 0.1, 0], foot1: [-0.14, 0, -0.1, 0], glow: 1.4 }, 'in'],
      [0.1, { chest: [-0.06, 0, 0], head: [-0.2, 0, 0], 'handL>': [7, 41, 13], 'handL@': [-0.1, 0.5, 1], 'handR>': [-15, 36, 8], 'handR@': [-0.3, 0.3, 1, 1.5], up: -0.14, foot0: [0.14, 0, 0.1, 0], foot1: [-0.14, 0, -0.1, 0], glow: 1.2, shake: 0.02 }, 'out'], [0.5, { chest: [-0.06, 0, 0], head: [-0.2, 0, 0], 'handL>': [7, 41, 13], 'handL@': [-0.1, 0.5, 1], 'handR>': [-15, 35, 8], 'handR@': [-0.3, 0.2, 1, 1.5], up: -0.14, foot0: [0.14, 0, 0.1, 0], foot1: [-0.14, 0, -0.1, 0], glow: 0.5, shake: 0.012 }], [1.05, null, 'io'],
    ],
    stage(put, s, { m }) { for (const n of [0, 1, 2]) echo(m, put, n, { late: 0.02, k: 0.8 * soft(s, 0.07 * n, 0.03, 0.12 + 0.07 * n, 0.4 + 0.07 * n), s: 1 + max(0, s - 0.07 * n) * 1.3 }); },
  },
  // It salutes. The others are already where they need to be.
  answeringblades: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { chest: [0, 0, 0], head: [0.1, 0, 0], 'handR>': [-3, 41, 10], 'handR@': [0, 1, 0], 'handL>': [12, 31, -2], 'handL@': [1, 0, -0.2], foot0: [-0.1, 0, 0, 0], foot1: [0.1, 0, 0, 0], up: 0.04 }, 'io'], [-0.24, { head: [0.2, 0, 0], chest: [-0.04, 0, 0], 'handR>': [-3, 46, 9], 'handR@': [0, 1, 0], 'handL>': [13, 32, -4], 'handL@': [1, 0, -0.3], foot0: [-0.1, 0, 0, 0], foot1: [0.1, 0, 0, 0], up: 0.06, glow: 1 }, 'io'],
      [0, { chest: [0.36, 0, 0], head: [0.1, 0, 0], 'handR>': [-3, 48.5, 11], 'handR@': [0, -1, 0.04], 'handL>': [14, 34, -3], 'handL@': [1, 0, -0.2], up: -0.25, foot0: [0.06, 0, 0.3, 0], foot1: [-0.06, 0, -0.2, 0.3], glow: 1.8 }, 'in'],
      [0.5, { chest: [0.4, 0, 0], head: [0.2, 0, 0], 'handR>': [-3, 48.5, 11], 'handR@': [0, -1, 0.04], 'handL>': [14, 34, -3], 'handL@': [1, 0, -0.2], up: -0.26, foot0: [0.06, 0, 0.3, 0], foot1: [-0.06, 0, -0.2, 0.3], glow: 0.7 }], [1.1, null, 'io'],
    ],
    // Each goes its own way with the cut it last made, out along its own arm of the cross.
    stage(put, s, { m }) { const k = soft(s, -0.5, 0.3, 0.3, 0.7); const out = 1.4 * soft(s, -0.5, 0.4, 9, 9) + 9 * max(0, min(1, s / 0.3)); for (let n = 0; n < 4; n++) echo(m, put, n, { late: 0.02 * n, ry: (n * TAU) / 4, out, k: k * 0.8 }); },
  },
};
const habits = [
  // A look in the shield: there is somebody in there.
  ['admires', [[0.3, null], [1, { chest: [0.1, 0.1, 0], head: [0.2, 0.2, 0], 'handL>': [4, 40, 15], 'handL@': [0.1, 0.1, -1] }, 'io'], [1.7, { chest: [0.1, 0.1, 0], head: [0.2, 0.3, 0.24], 'handL>': [4, 40, 15], 'handL@': [0.1, 0.1, -1] }, 'io'], [2.4, { chest: [0.1, 0.1, 0], head: [0.1, 0, -0.24], 'handL>': [3, 41, 15], 'handL@': [-0.1, 0.1, -1] }, 'io'], [3.3, null, 'io']]],
  // Its head goes further round than a head does.
  ['looks behind', [[0.3, null], [1, { head: [0, 1.4, 0], halo: [0, 0, 0.2] }, 'io'], [1.9, { head: [0, PI, 0], 'head+': [0, 1.4, 0], halo: [0, 0, -0.2] }, 'io'], [2.6, { head: [0.2, PI, 0], 'head+': [0, 1.4, 0], halo: [0, 0, 0.1] }], [3.5, null, 'io']]],
  ['takes its head off', [[0.3, null], [0.9, { 'handR>': [-10, 30, 6], 'handR@': [0.2, -0.4, 1], 'head+': [0, 4, 0], head: [0, 0, 0.3] }, 'io'], [1.6, { 'handR>': [-10, 30, 6], 'handR@': [0.2, -0.4, 1], 'head+': [0, 7, 2], head: [0.6, 0, 0], glow: 0.4 }, 'io'], [2.3, { 'handR>': [-10, 30, 6], 'handR@': [0.2, -0.4, 1], 'head+': [0, 7, 2], head: [-0.4, 0.5, 0], glow: 0.4 }, 'io'], [2.7, { 'head+': [0, -0.5, 0] }, 'in'], [3.3, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.9, joints, pieces, paint, bounds: [-20, 20, -1, 64, -16, 16],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.8, toe: 5.4, heel: 2.2 }],
  chains: [{ joints: ['cape1', 'cape2'], sway: 0.05, lift: 0.08, trail: -0.26, weight: 0.8, stiff: 36 }, { joints: ['apron'], sway: 0.04, trail: 0.2, weight: 0.9 }, { joints: ['tassetL'], axis: 'z', sway: 0.05, rate: 1.3, stiff: 44, damp: 4 }, { joints: ['tassetR'], axis: 'z', sway: -0.05, rate: 1.5, stiff: 44, damp: 4 }, { joints: ['halo'], axis: 'z', sway: 0.05, rate: 0.5, stiff: 20 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 2 }],
  neck: [['chest', 0.25], ['head', 0.8]],
  gait: { bob: 0.8, lean: 0.7 }, every: 10,
  stand: { 'handR>': [-4, 39, 11], 'handR@': [0, -1, 0.06], 'handL>': [13, 30, 2], 'handL@': [0.8, 0, 0.7] },
  going: { 'handR>': [-11, 29, 2], 'handR@': [-0.1, -0.5, 1] },
  hunt: { chest: [0.06, -0.24, 0], head: [0, 0.24, 0], 'handR>': [-10, 44, -1], 'handR@': [0.3, 0.1, 1, 0], ...GUARD, foot0: [0.06, 0, 0.24, 0], foot1: [-0.08, 0, -0.2, 0], up: -0.07 },
  light: { calm: 0.8, hunt: 1, rage: 1.35, dead: 0.25 },
  moves, habits,
  tick(m, dt, k) {
    k.p.head.position.y += 0.03 * sin(k.t * 1.7) * (k.dead ? 0 : 1);
    remember(m, k.t, !k.dead && !!k.move);
  },
  dies: {
    gone: 2.8, falls: 1,
    rows: [
      [0, null], [0.3, { chest: [-0.3, 0.2, 0], head: [-0.5, 0, 0], 'head+': [0, 2, 0], 'handR>': [-13, 33, 5], 'handR@': [-0.4, 0.1, 1], 'handL>': [14, 34, 2], 'handL@': [1, 0.3, 0.4], fwd: -0.16, foot1: [0, 0, -0.3, 0], glow: 1.8 }, 'out'],
      [0.7, { chest: [0.24, 0, 0], head: [0.3, 0, 0], 'head+': [0, 1, 0], 'handR>': [-4, 41, 11], 'handR@': [0, -1, 0.1], 'handL>': [13, 32, 3], 'handL@': [0.9, 0, 0.5], up: -0.56, foot0: [0, 0, 0.3, 0], foot1: [0, 0, -0.5, 0.8], glow: 1.2 }, 'io'],
      [1, { chest: [0.3, 0, 0], head: [0.4, 0, 0], 'head+': [0, 0, 0], 'handR>': [-4, 41, 11], 'handR@': [0, -1, 0.1], 'handL>': [13, 32, 3], 'handL@': [0.9, 0, 0.5], up: -0.6, foot0: [0, 0, 0.3, 0], foot1: [0, 0, -0.5, 0.8], glow: 0 }, 'io'],
      // And then there is not even nobody in it.
      [1.36, { chest: [1.1, 0.3, 0.1], 'chest+': [0, -6, 2], head: [1.6, 0.8, 0], 'head+': [8, 2, 1], halo: [-0.5, 0, 0.4], 'handR>': [-14, 40, 2.4], 'handR@': [-0.7, -0.1, 1, 1.5], 'handL>': [18, 35, 2], 'handL@': [0.24, 1, 0.1], up: -1, free: 1, 'feet*': [0.24, 0, 0.5, -0.4], roll: 0.1, glow: -0.3 }, 'in'],
      [1.5, { chest: [0.84, 0.3, 0.1], 'chest+': [0, -5, 4], head: [1.9, 1, 0], 'head+': [9, 4, 1], halo: [-0.7, 0, 0.4], 'handR>': [-14, 40, 1.6], 'handR@': [-0.7, -0.1, 1, 1.5], 'handL>': [18, 36, 1], 'handL@': [0.4, 1, 0.1], up: -0.98, free: 1, 'feet*': [0.24, 0, 0.5, -0.4], roll: 0.06, glow: -0.3 }, 'out'],
      [2.8, { chest: [1.24, 0.3, 0.1], 'chest+': [0, -7, 2], head: [2.4, 1.2, 0], 'head+': [11, 2, 1], halo: [-0.5, 0, 0.4], 'handR>': [-14, 40, 2.4], 'handR@': [-0.7, -0.1, 1, 1.5], 'handL>': [18, 35, 2], 'handL@': [0.24, 1, 0.1], up: -1.02, free: 1, 'feet*': [0.24, 0, 0.5, -0.4], roll: 0.1, glow: -0.3 }, 'in'],
    ],
    balls: [['hips', 0, -1, 0, 2.4], ['chest', 0, 8, 3, 2.6], ['head', 0, 4, 1, 2], ['handR', 0, 0, 0, 1.4], ['shield', 0, 0, 0, 1]],
    then: last([0.98, (g, m, at) => { const p = at(0.2, 1.7); for (let n = 0; n < 5; n++) later(g, 0.05 * n, () => g.vfx.plume(p.x, p.y + 0.4 * n, p.z, { color: [L.hue, L.hi], count: 3, spread: 0.5, out: 0.6, up: 3.4, size: 0.5, life: 1.1, grow: 1.5, alpha: 0.5 })); boom(g, L, p.x, m.y, p.z, 4, { k: 0.8, light: 6, crack: false }); g.audio?.tone?.(660, 1.2, 'sine', 0.12, -500); }], [1.34, (g, m, at) => { const p = at(0.4, 0.4); scatter(g, p.x, p.y, p.z, SILV.chips, 26, 6, 0.2, 1.4, 9, 5); thud(g, 90, 1200, 0.2); chime(g, 1396, 0.1, 4); }]),
  },
  strikers: [['sword', 'blade']],
};

/* ------------------------------------------------------------ its echo ------------------------------------------------------------ */
/** Up over `over` seconds from `a`, and away again between `b` and `c`. */
function soft(s, a, over, b, c) { return max(0, min(1, (s - a) / over)) * (1 - max(0, min(1, (s - b) / (c - b)))); }
/** Where every part of it has been, this last half second. */
function remember(m, t, on) {
  const P = m.pup;
  if (!on) { P.past = null; return; }
  const past = (P.past ||= []);
  const parts = (P.meshes ||= Object.keys(joints).flatMap((n) => (n.includes('*') ? [n.replace('*', 'L'), n.replace('*', 'R')] : [n])).map((n) => m.model.parts[n]));
  m.obj.updateMatrixWorld(true);
  const now = past.length && t - past[0].t > 0.5 ? past.shift() : { at: parts.map(() => new THREE.Matrix4()), foot: new THREE.Vector3() };
  now.t = t;
  now.foot.set(m.x, m.y, m.z);
  parts.forEach((o, i) => now.at[i].copy(o.matrixWorld));
  past.push(now);
}
const ghosts = [];
/** Its likeness in light, in as many pieces as it has: one for each of the echoes there can be at a time. */
const likeness = (m, n) => (ghosts[n] ||= () => {
  const mat = new THREE.MeshBasicMaterial({ color: [0x5a34ff, 0x1890c8, 0xe03a98, 0xd87a20][n], transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending });
  const [root, all] = [new THREE.Group(), new THREE.Group()];
  for (const o of m.pup.meshes) { const part = new THREE.Group(); part.matrixAutoUpdate = false; for (const c of o.children.filter((q) => q.isMesh)) part.add(new THREE.Mesh(c.geometry, mat)); all.add(part); }
  root.add(all);
  return root;
});
/** It, as it was `late` seconds ago: turned `ry` about where it stood, `out` metres further on, `s` its size, `k` how much of it there is. */
function echo(m, put, n, { late, ry = 0, out = 0, s = 1, k = 1 }) {
  const past = m.pup?.past;
  if (!past?.length || k < 0.02) return;
  const then = past.at(-1).t - late;
  const was = past.findLast((q) => q.t <= then) || past[0];
  const { x, y, z } = was.foot;
  const a = m.yaw + ry;
  const o = put(`echo${n}`, likeness(m, n), x + sin(a) * out, y, z + cos(a) * out, { ry, s });
  const all = o.children[0];
  all.position.set(-x, -y, -z);
  all.children.forEach((part, i) => { part.matrix.copy(was.at[i]); if (part.children[0]) part.children[0].material.opacity = 0.2 * k; });
}

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const ahead = (p, a, d, up = 0) => ({ x: p.x + sin(a) * d, y: p.y + up, z: p.z + cos(a) * d });
const COLOURS = [L, PAIR[1], PAIR[0]];
export default puppetBoss('hollowecho', SPEC, {
  look: L, rageText: 'There are more of it than there were!', height: 3, flare: [0.5, 0.5, 0.7], head: { fwd: 0.6, up: 2.5 },
  tones: { firstcut: [260, 0.6, 'triangle'], echocut: [330, 0.8, 'triangle'], mirrorlunge: [520, 0.7, 'sawtooth'], shieldring: [196, 0.9, 'sine'], answeringblades: [440, 0.9, 'triangle'] },
  live(m, i) {
    rise(m, L, i.point(0, 2.2, 0), { rate: i.wind ? 22 : 8, r: 0.9, up: 1.6, size: 0.09 });
    if (i.wind === 'shieldring') gather(m, PAIR[1], i.point(0.8, 2, 0), { rate: 26, r: 2.6 });
    if (i.wind === 'answeringblades') gather(m, L, i.point(0.5, 3.2, 0.1), { rate: 34, r: 3 });
  },
  strikes: {
    firstcut(m, { g, marks: [q], x, y, z, yaw, sfx, shake }) {
      // Once; and again, from nobody.
      for (const n of [0, 1]) later(g, n * 0.2, () => {
        const K = [SILV, L][n];
        for (const h of [0, 0.5]) edge(g, K, x, y + 1.3 + h + n * 0.3, z, yaw, 6.4 + n * 0.8 - h, { sweep: 2.5, thick: 1.9 - h, life: 0.3 });
        boom(g, K, q.x, q.y, q.z, q.r * (n ? 0.8 : 1), { k: n ? 0.5 : 0.9, crack: !n, light: 3 });
        sfx(n ? 700 : 900, 0.3, 'sawtooth', n ? 0.06 : 0.12, -500);
      });
      thud(g, 56, 800, 0.2);
      shake(0.5);
    },
    echocut(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.03 * n, () => {
        const K = COLOURS[(n + 2) % 3];
        lane(g, K, x, y, z, a, 1.6, s.l, s.w, { secs: 0.22, k: 0.5 });
        // The cut itself, stood on end and going.
        for (let j = 0; j < 4; j++) later(g, 0.05 * j, () => { const p = ahead({ x, y, z }, a, 3 + j * 3.6); beam(g, K, { ...p, y: y + 3.4 - j * 0.5 }, ahead(p, a, 1.6), 0.7, 0.24); });
        sfx([520, 660, 780][n % 3], 0.4, 'sawtooth', 0.09, -400);
      }));
      thud(g, 46, 500, 0.24);
      shake(0.7);
    },
    mirrorlunge(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, SILV, x, y, z, yaw, 0.5, s.l, s.w, { secs: 0.24, k: 0.7 });
      COLOURS.forEach((K, n) => later(g, 0.07 * n, () => { const o = { x: x + cos(yaw) * (n - 1) * 0.7, y: y + 1.9, z: z - sin(yaw) * (n - 1) * 0.7 }; beam(g, K, o, ahead(o, yaw, s.l), 0.5, 0.36); }));
      sfx(1500, 0.4, 'sawtooth', 0.12, -1100);
      thud(g, 60, 420, 0.2);
      shake(0.6);
    },
    shieldring(m, { g, s, x, y, z, sfx, shake }) {
      const e = m.model.parts.shield.matrixWorld.elements;
      g.vfx.flash(e[12], e[13], e[14], L.hi, 6, 0.3, 20);
      scatter(g, e[12], e[13], e[14], SILV.chips, 14, 6, 0.1, 0.7, 6, 3);
      ringOf(g, L, x, y, z, s.r0, s.r, { secs: 0.16, n: 12, k: 0.5 });
      for (let n = 0; n < 4; n++) later(g, 0.08 * n, () => { g.vfx.ring(x, y + 0.6 + n * 0.5, z, { color: COLOURS[n % 3].hue, r0: s.r0 * 0.6, r1: s.r * (1 - n * 0.05), life: 0.5, thick: 0.16 }); sfx(392 * (1 + n * 0.5), 1.1, 'sine', 0.12 - n * 0.02, -6); });
      thud(g, 52, 1100, 0.18);
      shake(0.6);
    },
    answeringblades(m, { g, s, x, y, z, lines, sfx, shake }) {
      boom(g, L, x, y, z, 3, { k: 0.8, light: 5 });
      lines.forEach((a, n) => later(g, 0.03 * n, () => {
        const K = [L, PAIR[1], PAIR[0], GIDRA_LOOKS.burn][n % 4];
        lane(g, K, x, y, z, a, 1.4, s.l, s.w, { secs: 0.3, k: 0.55, tear: n % 2 === 0 });
        for (let j = 1; j < 4; j++) later(g, 0.08 * j, () => { const p = ahead({ x, y, z }, a, j * 4); edge(g, K, p.x, y + 1.1, p.z, a, 2.6, { sweep: 1.7, thick: 1, life: 0.26 }); });
        sfx([440, 554, 660, 880][n % 4], 0.5, 'triangle', 0.1, -60);
      }));
      thud(g, 50, 600, 0.22);
      shake(0.6);
    },
  },
});
