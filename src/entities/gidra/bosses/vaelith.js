import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, loft, path } from '../../giantForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud } from '../../grand/looks.js';
import { blade, shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, GLASS, VIOLET_L, crystal, glowing, lights, lit, over, plain, scaled, toneAt, veins } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { paneTip } from '../specials/vaelith.js';
import { PAIR, SEVEN, carved, last, sprout } from '../vault.js';

/**
 * Vaelith, the dream of Gidra's first head: a dragon as that head would have had it, if it had been asked: by itself, and made of light. Its wings are seven panes of
 * glass to a side, a colour to each in the order that light comes apart in, and it carries them shut until it has a reason not to.
 */
const KIT = GRAND_KITS.vaelith.kit;
const { abs, cos, floor, max, min, PI, sin } = Math;
const [L, GLASSY] = [GIDRA_LOOKS.prism, GIDRA_LOOKS.glass];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  body: [null, [0, 27, -2]],
  chest: ['body', [0, 28, 4]],
  neck1: ['chest', [0, 32, 12]], neck2: ['neck1', [0, 41, 18]], neck3: ['neck2', [0, 50, 20]],
  head: ['neck3', [0, 58, 22.6]],
  jaw: ['head', [0, 56.4, 25]],
  tail1: ['body', [0, 27.4, -14]], tail2: ['tail1', [0, 25.4, -23]], tail3: ['tail2', [0, 22.6, -32]], tail4: ['tail3', [0, 21.4, -41]], tail5: ['tail4', [0, 23, -50]],
  comet: ['tail5', [0, 26.6, -58.6]], orbit: ['comet', [0, 27, -61]],
  'arm*': ['chest', [6.4, 28, 7]], 'fore*': ['arm*', [9, 15.4, 4.6]], 'paw*': ['fore*', [9, 3.4, 8]],
  'thigh*': ['body', [5, 27, -10.6]], 'shank*': ['thigh*', [7.6, 15.6, -7]], 'hock*': ['shank*', [7.8, 3.4, -13.6]],
  'wing*': ['chest', [5, 35.4, 3]], 'elbow*': ['wing*', [14, 45, -3]], 'wrist*': ['elbow*', [27, 52, -3.6]],
};
/** Its hide comes up in facets: one of them, standing off it at `p`. */
const facet = (x, y, z, d, l, r, turn = 0, flat = 0.5) => shard('plate', [x, y, z], d, l, r, { n: 5, turn, back: r * 1.2, tip: 0.66, flat });
/** The row down its back, in pairs, each leaning after the one before. */
const row = (pts, l, r, tag = 'crest') => pts.map(([y, z, k = 1], i) => shard(tag, [0.5 * (i % 2 ? 1 : -1), y, z], [0.14 * (i % 2 ? 1 : -1), 1, -0.8], l * k, r * k, { n: 4, turn: PI / 4, back: 2, tip: 0.74, flat: 1.5 }));
const foot = (x, y, z, r) => [ell('hide', [x, y - 0.6, z + 1.4], [r * 1.2, 2.2, r * 1.5]), ...[-1, 0, 1].flatMap((a) => [path('hide', [[x + a * r * 0.7, y - 1, z + 2], [x + a * r * 1.2, 1.5, z + 5.6]], 1.3, 1, {}), shard('claw', [x + a * r * 1.2, 1.4, z + 5.4], [a * 0.2, -0.16, 1], 4.4, 1, { n: 4, back: 1, tip: 0.8 })]), shard('claw', [x, 1.8, z - 1.6], [0, -0.3, -1], 3, 0.8, { n: 4, back: 0.8, tip: 0.8 })];
const tail = (a, b, ra, rb) => [
  loft('hide', 'z', [[b[1] - 1.4, 0, b[0], rb * 0.92, rb * 0.92, rb * 0.92], [b[1], 0, b[0], rb, rb, rb], [a[1], 0, a[0], ra, ra, ra], [a[1] + 1.6, 0, a[0] + 0.6, ra * 0.9, ra * 0.9, ra * 0.9]]),
  ...row([0.15, 0.62].map((t) => [a[0] + (b[0] - a[0]) * t + ra * 0.6, a[1] + (b[1] - a[1]) * t, 0.5 + ra * 0.14]), 8, 2.2), ...[-1, 1].map((s) => facet(s * ra * 0.8, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2, [s, 0.16, -1], 5, ra * 0.5)),
];
const pieces = {
  body: [
    loft('hide', 'z', [[-16, 0, 27.4, 3, 3, 3], [-12.4, 0, 27, 5.2, 4.6, 4.8], [-7, 0, 27.2, 5.4, 4.6, 4.8], [-1, 0, 27.4, 5.2, 4.8, 5.2], [5, 0, 28, 6.6, 5.4, 7]]), loft('belly', 'z', [[-9, 0, 23.4, 2.6, 1, 1], [-2, 0, 22.6, 3.6, 1, 1.2], [5, 0, 21.6, 4.4, 1, 1.4]]),
    ...row([[30.6, 1, 0.9], [30.4, -4, 1], [30.2, -9, 0.86], [29.6, -13, 0.7]], 9.4, 2.6), ...[-1, 1].flatMap((s) => [facet(s * 4.6, 29.4, -1, [s * 0.8, 0.9, -1], 7, 2.2), facet(s * 5, 26.4, -3, [s, 0.2, -1], 6.4, 2, 1), facet(s * 4.6, 29.4, -7, [s * 0.8, 0.8, -1], 6, 2)]),
  ],
  chest: [
    loft('hide', 'z', [[1, 0, 28, 6, 5, 6], [6, 0, 28.6, 7.6, 6, 8], [10.6, 0, 30, 6.6, 5.4, 7.6], [14.6, 0, 32.6, 4.4, 4, 5]]), loft('belly', 'z', [[3, 0, 21.6, 4.2, 1, 1.4], [8, 0, 22, 4.6, 1.2, 1.6], [12, 0, 24.6, 3.8, 1.4, 1.6], [15.6, 0, 28, 2.6, 1.4, 1.4]]),
    // The light in it, and the seven little panes that it is kept behind.
    shard('heart', [0, 26.4, 13], [0, 0.34, 1], 5, 2.5, { n: 6, back: 2, tip: 0.6 }), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU + 0.5; return shard('plate', [sin(a) * 3, 26.6 + cos(a) * 3, 11.8], [sin(a) * 0.9, cos(a) * 0.9 + 0.2, 0.7], 5, 1.5, { n: 4, back: 1.4, tip: 0.7 }); }),
    ...row([[34, 9.6, 0.9], [33.6, 5, 1]], 9.6, 2.6), ...[-1, 1].flatMap((s) => [facet(s * 6, 31, 9, [s * 0.9, 0.8, -0.6], 8.4, 2.8), facet(s * 6.8, 27.6, 9.4, [s, 0.1, -0.5], 7.4, 2.6, 1), facet(s * 5.4, 24, 9.6, [s * 0.8, -0.5, -0.4], 5.6, 2, 2)]),
  ],
  neck1: [path('hide', [[0, 31.6, 11.6], [0, 36.4, 15.8], [0, 41.4, 18.2]], 4.9, 3.7), path('belly', [[0, 29.6, 14.4], [0, 35, 18.6], [0, 40.6, 21]], 2, 1.7), ...row([[37.4, 13, 0.9], [41.6, 15.4, 0.8]], 9, 2.4), ...[-1, 1].map((s) => facet(s * 3.6, 36.6, 15, [s * 0.9, 0.9, -0.7], 5.4, 1.9))],
  neck2: [path('hide', [[0, 40.8, 18], [0, 45.6, 19.8], [0, 50.4, 20.2]], 3.7, 3.1), path('belly', [[0, 40.4, 20.8], [0, 45.4, 22.2], [0, 50, 22.4]], 1.7, 1.4), ...row([[45.4, 17, 0.8], [49.6, 17.6, 0.74]], 8.6, 2.3), ...[-1, 1].map((s) => facet(s * 3, 45.6, 18.8, [s * 0.9, 1, -0.5], 4.8, 1.6))],
  neck3: [path('hide', [[0, 50, 20], [0, 54.4, 20.6], [0, 58.4, 23]], 3.1, 2.9), path('belly', [[0, 50, 22.2], [0, 53.8, 23], [0, 55.8, 24.6]], 1.4, 1.2), ...row([[54.2, 18, 0.74]], 8.6, 2.2), ...[-1, 1].map((s) => facet(s * 2.6, 54, 20, [s * 0.9, 1, -0.6], 4.4, 1.5))],
  head: [
    // A wedge, all flats and edges.
    loft('face', 'z', [[20.6, 0, 58.6, 2.8, 3, 2.6], [23.6, 0, 59, 4.2, 3.6, 2.8], [27.6, 0, 58.6, 3.9, 2.9, 2.2], [32, 0, 57.8, 2.7, 2, 1.5], [37, 0, 57, 2, 1.6, 1.1], [40.4, 0, 56.8, 1.3, 1, 0.8]], { hard: true }),
    shard('mask', [0, 61, 24], [0, -0.22, 1], 17, 2, { n: 4, turn: PI / 4, back: 2, tip: 0.8, flat: 1.3 }), shard('gem', [0, 61.8, 27], [0, 0.6, 0.9], 2.6, 1.3, { n: 4, back: 1.4, tip: 0.7 }), shard('horn', [0, 58.2, 37.6], [0, 1, 0.1], 4, 1.1, { n: 4, back: 1, tip: 0.85 }),
    ...[-1, 1].flatMap((s) => [
      ell('socket', [s * 3, 59.4, 28.6], [1.3, 1.2, 2.1], { hard: true, rot: [0.24, s * 0.3, 0] }), ell('eye', [s * 3.5, 59.4, 28.9], [0.9, 0.8, 1.5], { hard: true, rot: [0.24, s * 0.3, 0] }), shard('mask', [s * 2.9, 61.3, 25.6], [s * 0.16, -0.06, 1], 6.4, 1.2, { n: 4, back: 1.6, tip: 0.8 }),
      shard('horn', [s * 2.4, 61.2, 22.6], [s * 0.42, 0.62, -1], 19, 1.9, { n: 5, back: 2, tip: 0.85 }), shard('horn', [s * 3.6, 59.4, 22.4], [s * 0.9, 0.3, -1], 12, 1.5, { n: 5, back: 2, tip: 0.85 }), shard('horn', [s * 3.4, 56.6, 22.8], [s * 0.8, -0.4, -1], 7, 1.2, { n: 5, back: 1.6, tip: 0.85 }),
      ...[30, 32.6, 35, 37.4].map((z, i) => shard('fang', [s * (2.5 - i * 0.36), 56.4, z], [s * 0.1, -1, 0.14], i === 2 ? 3.4 : 2.1, 0.6, { n: 4, back: 0.8, tip: 0.85 })), ell('socket', [s * 1.1, 57.9, 39.2], [0.5, 0.4, 0.7], { hard: true }),
    ]),
    ...[-0.5, 0, 0.5].map((a) => shard('crest', [a * 3, 62, 21.6], [a, 1, -0.9], 9 - abs(a) * 4, 1.5, { n: 4, back: 2, tip: 0.75, flat: 1.2 })),
  ],
  jaw: [
    loft('face', 'z', [[24, 0, 56, 3, 1, 1.5], [28.6, 0, 55.4, 2.6, 0.9, 1.4], [34, 0, 55.2, 1.8, 0.7, 1.1], [39, 0, 55.4, 1.1, 0.6, 0.8]], { hard: true }), ell('throat', [0, 56.2, 31], [1.6, 0.6, 5.6], { hard: true }), shard('horn', [0, 54.4, 36.6], [0, -1, -0.3], 4, 0.9, { n: 4, back: 0.8, tip: 0.85 }),
    ...[-1, 1].flatMap((s) => [[30.6, 2], [33.6, 1.9], [36.6, 2.8]].map(([z, l]) => shard('fang', [s * (1.9 - (z - 30) * 0.13), 55.8, z], [s * 0.1, 1, 0.1], l, 0.5, { n: 4, back: 0.6, tip: 0.85 }))), ...[-1, 1].map((s) => shard('mask', [s * 2.7, 55.2, 25], [s * 0.7, -0.5, -1], 5, 1, { n: 4, back: 1.4, tip: 0.8 })),
  ],
  tail1: tail([27.4, -13.6], [25.4, -23], 3.6, 3), tail2: tail([25.4, -23], [22.6, -32], 3, 2.5), tail3: tail([22.6, -32], [21.4, -41], 2.5, 2), tail4: tail([21.4, -41], [23, -50], 2, 1.6), tail5: tail([23, -50], [26.6, -58], 1.6, 1.5),
  // And what it swings about behind it.
  comet: { bounds: [-20, 20, 6, 50, -84, -46], shapes: [
    ell('heart', [0, 27, -61], [3, 3, 3], { hard: true }),
    ...Array.from({ length: 15 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 15; const a = i * 2.39996; const r = Math.sqrt(1 - y * y); const d = [cos(a) * r, y, sin(a) * r - 0.34]; return shard(i % 4 === 1 ? 'spark' : 'star', [0, 27, -61], d, d[2] < 0 ? 12 + (i % 3) * 2.6 : 8 + (i % 3), d[2] < 0 ? 2.2 : 1.8, { n: 5, turn: i, tip: 0.6, r0: 1 }); }),
  ] },
  orbit: { bounds: [-20, 20, 6, 50, -84, -46], shapes: [0, 1, 2, 3, 4].flatMap((i) => { const a = (i / 5) * TAU; return [shard('spark', [cos(a) * 11.6, 27 + sin(a) * 11.6, -65], [cos(a) * 0.2, sin(a) * 0.2, -1], 7, 1.2, { n: 4, back: 3, tip: 0.7 })]; }) },
  'arm*': [path('hide', [[6.2, 29, 7], [8.4, 22, 6.6], [9, 15.4, 4.6]], 4.2, 2.3), facet(8.8, 27, 7.4, [0.5, -1, 0.1], 10, 2.9, 0, 0.6), facet(9.8, 20, 4.6, [0.4, -0.5, -1], 5.4, 1.7, 1)], 'fore*': [path('hide', [[9, 15.6, 4.6], [9, 10, 6], [9, 4, 8]], 2.3, 1.7), facet(9.2, 14.6, 3.6, [0.2, 0.5, -1], 6, 1.5, 0, 0.8), facet(9.6, 11.6, 7, [0.2, -1, 0.3], 6.4, 1.6, 1, 0.6)], 'paw*': foot(9, 3.4, 8, 1.8),
  'thigh*': [path('hide', [[4.8, 27.6, -10.6], [7.2, 21.6, -8.4], [7.6, 15.6, -7]], 5, 2.7), facet(8.4, 26.6, -9.6, [0.6, -1, 0.2], 11, 3.2, 0, 0.6), facet(8.6, 24, -12, [0.5, 0.3, -1], 6, 2.1, 1)], 'shank*': [path('hide', [[7.6, 15.8, -7], [7.7, 11, -11], [7.8, 4, -13.6]], 2.5, 1.8), facet(7.8, 16, -4.6, [0.1, 0.6, 1], 5, 1.6, 0, 0.8), facet(8, 9.6, -13, [0.1, 0.6, -1], 5, 1.4, 1, 0.8)], 'hock*': foot(7.8, 3.4, -13.6, 1.9),
  'wing*': [path('hide', [[4.6, 34.6, 3.4], [10, 41.4, -1], [14, 45, -3]], 2.9, 2), facet(8, 41, 1, [0.6, 1, -0.3], 7, 1.9)],
  'elbow*': [path('hide', [[14, 45, -3], [20.6, 48.2, -4], [27, 52, -3.6]], 2, 1.6), shard('claw', [14, 46, -3], [-0.2, 1, -0.4], 5, 1.1, { n: 4, back: 1, tip: 0.8 }), facet(20, 49, -2.6, [0.6, 0.9, 0.2], 6, 1.5)],
  'wrist*': [ell('hide', [27, 52, -3.6], [2.1, 2.1, 2]), shard('claw', [27.4, 53, -2.6], [0.1, 0.8, 1], 6.4, 1.2, { n: 4, back: 1, tip: 0.8 }), shard('gem', [27, 52, -2], [0, 0, 1], 1.8, 1.2, { n: 6, back: 1, tip: 0.6 })],
};
/* Its wings: seven panes to a side, in the order that light comes apart in, each hung by its own root and turned out from the last. [how far round from straight up, how long, root, which joint] */
const VANES = [[0.52, 40, 27, 52.4, 'wrist*'], [0.86, 42, 27.4, 51.8, 'wrist*'], [1.2, 40, 27.2, 51, 'wrist*'], [1.55, 36, 26.4, 50.4, 'wrist*'], [1.92, 32, 23, 49, 'elbow*'], [2.28, 28, 19, 47, 'elbow*'], [2.66, 24, 15, 45, 'elbow*']];
const PANE = [[0x5c1228, 0x8e2440, 0xc24a62], [0x602410, 0x983e18, 0xcc6c34], [0x5e3e0c, 0x946a18, 0xcc9e3c], [0x1e4a18, 0x367a2a, 0x68ac4c], [0x0c4448, 0x18747a, 0x42a8a8], [0x142c70, 0x244ca8, 0x5480d4], [0x34186c, 0x5830a4, 0x8c60d0]];
const RIM = [lights(0xff4a6a, 0xffb0c0), lights(0xff8a3a, 0xffd0a8), lights(0xffd04a, 0xfff0b8), lights(0x7ae04a, 0xd0ffb0), lights(0x3adcd0, 0xc0fff4), lights(0x4a8aff, 0xbcd4ff), lights(0xa05aff, 0xdcc0ff)];
VANES.forEach(([a, l, x, y, on], i) => {
  const z = -4.6 - i * 0.62;
  const u = [sin(a), cos(a)];
  const [b, w] = [[x + u[0] * l, y + u[1] * l, z - 3], 5.2 - i * 0.28];
  joints[`vane${i}*`] = [on, [x, y, z]];
  pieces[`vane${i}*`] = {
    K: 1.35, bounds: [-4, 72, 0, 96, -16, 4], shapes: [blade('pane', [x, y, z], b, w, 0.85, [0.06, 0.06, 1], { at: 0.5, root: 0.22 })],
    paint: {
      // Two faces to a pane, with the light along the edges of it and in the far end.
      pane(q) {
        const [dx, dy] = [q.x - x, q.y - y];
        const [k, side] = [(dx * u[0] + dy * u[1]) / l, dx * u[1] - dy * u[0]];
        const wide = k < 0.5 ? w * (0.22 + 0.78 * sin(k * PI)) : w * Math.sqrt(max(0, 1 - ((k - 0.5) / 0.5) ** 2));
        if (wide - abs(side) < 0.95 || k > 0.95) return RIM[i][k > 0.7 ? 1 : 0];
        if (abs(side) < 0.5) return PANE[i][2];
        const step = floor((k * l + abs(side) * 1.3) / 5.4);
        return PANE[i][max(0, min(2, (side > 0 ? 1 : 0) + (step % 3 === 1 ? 1 : 0) + (k > 0.72 ? 1 : 0)))];
      },
    },
  };
});
const HIDE = [0x0a0718, 0x140f2c, 0x211a46, 0x342a66, 0x4e4290, 0x7466bc];
const PLATE = [0x1c1440, 0x352a6c, 0x564a9a, 0x8074c0, 0xaea4e0, 0xe2dcfa];
const skin = scaled(HIDE, { u: (q) => q.x + q.y * 0.5, v: (q) => q.z - q.y * 0.5, size: 2, more: 0.02, edge: 0.16 });
const paint = {
  hide: veins(VIOLET_L, skin, { size: 4.6, wide: 0.032, seed: 12, when: (q) => q.ny < 0.5 }), belly: (q) => toneAt([0x3a2c4e, 0x584670, 0x7c6690, 0xa08ab0, 0xc4b0cc, 0xe6d8e8], lit(q, ((q.z + q.y * 0.6) % 2.6 + 2.6) % 2.6 < 0.7 ? -0.34 : 0)),
  plate: crystal(PLATE, { more: 0.02, heart: VIOLET_L, from: 0.8 }), crest: crystal(PLATE, { more: 0.08, heart: VIOLET_L, from: 0.6 }), star: crystal(PLATE, { more: 0.1, heart: VIOLET_L, from: 0.56 }), spark: (q) => { const k = q.shape.along(q.x, q.y, q.z); return k < 0.3 ? AQUA_L[1] : k < 0.66 ? AQUA_L[2] : AQUA_L[4]; },
  face: over((q) => q.ny < -0.4, plain(HIDE, 0.16), crystal(HIDE, { more: 0.2 })), mask: crystal(PLATE, { more: 0.06 }), horn: crystal([0x2a2050, 0x50447e, 0x8276ac, 0xb4a8d0, 0xdcd4ea, 0xfaf6ff], { more: 0.04, heart: VIOLET_L, from: 0.84 }), claw: crystal(GLASS, { more: 0.4 }), fang: crystal([0x8a80a8, 0xaaa0c4, 0xc8c0dc, 0xe0daee, 0xf2eefa, 0xffffff], { more: 0.2 }),
  heart: glowing(lights(0xb090ff, 0xd8c8ff, 0xf0e8ff, 0xffffff, 0xffffff), 0.1), gem: () => AQUA_L[3], eye: glowing(AQUA_L, 0.4), socket: () => 0x080512, throat: glowing(VIOLET_L, 0.3),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const mix = (a, b, k) => a + (b - a) * k;
/**
 * Its wings. `open` 0 shut along its sides, 1 spread as far as they go; `fwd` swept forward of that, or back below zero; `lift` the arm of it up, in radians. `show`: how far
 * out of the bundle each pane is, if not as far as the wing is.
 */
const spread = (open, { fwd = 0, lift = 0, show = () => open } = {}) => ({
  'wing*': [0, 1.2 * (1 - open) - fwd, mix(-0.38, 0, open) + lift], 'elbow*': [0, mix(0.16, 0, open) - fwd * 0.3, mix(-0.2, 0, open) + lift * 0.3], 'wrist*': [0, -fwd * 0.2, mix(-0.1, 0, open) + lift * 0.2],
  ...Object.fromEntries(VANES.map(([a], i) => [`vane${i}*`, [0, 0, (1 - min(1, show(i))) * (a - 1.95 - (3 - i) * 0.05)]])),
});
/** The same, as what it is over and above how it has them: half out with a hunter before it (`wings`), and shut when there is none (`panes`). */
const from = (held) => (...how) => Object.fromEntries(Object.entries(spread(...how)).map(([n, v]) => [n, v.map((a, i) => a - held[n][i])]));
const [SHUT, HALF] = [spread(0), spread(0.5, { lift: 0.14 })];
const [wings, panes] = [from(HALF), from(SHUT)];
/** Its neck and head, nose down by so much at each of them; `turn` is shared out along it. */
const neck = (a, b, c, h, turn = 0, tilt = 0) => ({ neck1: [a, turn * 0.25, 0], neck2: [b, turn * 0.3, 0], neck3: [c, turn * 0.25, 0], head: [h, turn * 0.2, tilt] });
/** Its tail, each joint of it turned up by `up` and round by `side`. */
const tails = (up, side = 0, end = up) => ({ tail1: [up, side, 0], tail2: [up, side, 0], tail3: [up, side, 0], tail4: [end, side, 0], tail5: [end, side, 0] });
const SPREAD = { 'feet*': [0.16, 0, 0.24, 0], 'hind*': [0.14, 0, -0.1, 0] };
const REAR = { up: 0.34, fwd: -0.34, pitch: -0.62, 'feet*': [0, 1, -0.16, 0.7], 'hind*': [0.12, 0, 0.06, 0] };
const moves = {
  // Drawn back on itself like a bow, and its chest lit: then all of its neck goes after it.
  prismbreath: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { up: 0.1, fwd: -0.3, pitch: -0.26, 'feet*': [0.06, 0, 0.1, 0], ...neck(-0.7, -0.6, 0.7, 0.8), jaw: [0.1, 0, 0], ...wings(0.5, { fwd: -0.2, lift: 0.1 }), ...tails(0.14), glow: 0.5 }, 'io'], [-0.2, { up: 0.16, fwd: -0.5, pitch: -0.4, 'feet*': [0.06, 0, 0.1, 0], ...neck(-0.86, -0.9, 0.9, 1.3), jaw: [0.2, 0, 0], ...wings(0.7, { fwd: -0.4, lift: 0.14 }), ...tails(0.18), glow: 1.4, shake: 0.008 }, 'io'],
      [0, { up: -0.16, fwd: 0.24, pitch: 0.1, ...neck(0.7, 0.5, 0.2, -1.1), jaw: [0.62, 0, 0], ...wings(0.94, { fwd: 0.16 }), ...tails(0.1), ...SPREAD, glow: 2 }, 'in'], [0.4, { up: -0.18, fwd: 0.16, pitch: 0.1, ...neck(0.7, 0.5, 0.2, -1.1, 0.3), jaw: [0.66, 0, 0], ...wings(1, { fwd: 0.06 }), ...tails(0.1, 0.05), ...SPREAD, glow: 1.8, shake: 0.016 }, 'io'],
      [0.84, { up: -0.16, fwd: 0.14, pitch: 0.1, ...neck(0.68, 0.48, 0.2, -1.06, -0.3), jaw: [0.6, 0, 0], ...wings(1, { fwd: 0.06 }), ...tails(0.1, -0.05), ...SPREAD, glow: 1.4, shake: 0.014 }, 'io'], [1.5, null, 'io'],
    ],
  },
  // Up; one claw the higher; and it all comes down on the one.
  facetclaw: {
    wind: 0.95,
    rows: [
      [-0.95, null], [-0.44, { ...REAR, foot1: [0.1, 1.3, 0.3, 1], roll: -0.12, turn: -0.24, ...neck(-0.1, 0.24, 0.4, 0.4, 0.2), jaw: [0.3, 0, 0], ...wings(0.7, { fwd: -0.3, lift: 0.3 }), ...tails(0.14, -0.1) }, 'io'], [-0.16, { ...REAR, up: 0.42, pitch: -0.72, foot1: [0.14, 1.66, 0.24, 1.2], roll: -0.18, turn: -0.34, ...neck(-0.14, 0.26, 0.44, 0.5, 0.3), jaw: [0.34, 0, 0], ...wings(0.84, { fwd: -0.5, lift: 0.36 }), ...tails(0.17, -0.14) }, 'out'],
      [0, { up: -0.34, fwd: 0.66, pitch: 0.2, roll: 0.08, turn: 0.1, foot0: [0.16, 0, 0.3, 0], foot1: [0.2, 0, 1.1, 0], 'hind*': [0.1, 0, 0.1, 0], ...neck(0.3, 0.1, 0.1, -0.3), jaw: [0.6, 0, 0], ...wings(0.9, { fwd: 0.4, lift: -0.16 }), ...tails(0.12, 0.1), glow: 0.5 }, 'in'],
      [0.28, { up: -0.36, fwd: 0.66, pitch: 0.2, roll: 0.08, turn: 0.1, foot0: [0.16, 0, 0.3, 0], foot1: [0.2, 0, 1.1, 0], 'hind*': [0.1, 0, 0.1, 0], ...neck(0.3, 0.14, 0.1, -0.24), jaw: [0.4, 0, 0], ...wings(0.8, { fwd: 0.3, lift: -0.12 }), ...tails(0.1, 0.12) }], [0.95, null, 'io'],
    ],
  },
  // A look over its shoulder; and up it goes, over its back, and down.
  tailcomet: {
    wind: 0.9,
    rows: [
      [-0.9, null], [-0.34, { up: -0.1, pitch: 0.2, turn: 0.3, ...neck(0, 0, 0, 0, 1.9), ...wings(0.3, { lift: -0.3 }), ...tails(0.42, 0, 0.3), comet: [0.3, 0, 0], ...SPREAD, glow: 0.4 }, 'io'], [-0.14, { up: -0.12, pitch: 0.24, turn: 0.34, ...neck(0, 0, 0, 0, 2.1), ...wings(0.3, { lift: -0.36 }), ...tails(0.48, 0, 0.36), comet: [0.4, 0, 0], ...SPREAD, glow: 0.9 }, 'out'],
      [0, { up: -0.02, pitch: -0.1, turn: 0.2, ...neck(0, 0, 0, 0, 1.7), jaw: [0.4, 0, 0], ...wings(0.9, { lift: 0.5 }), ...tails(-0.04, 0, -0.02), ...SPREAD, 'hind*': [0.2, 0, 0.1, 0], glow: 1.6 }, 'in'], [0.3, { up: -0.02, pitch: -0.08, turn: 0.2, ...neck(0, 0, 0, 0, 1.6), jaw: [0.2, 0, 0], ...wings(0.8, { lift: 0.4 }), ...tails(-0.04, 0, 0), ...SPREAD, 'hind*': [0.2, 0, 0.1, 0], glow: 0.6 }], [0.95, null, 'io'],
    ],
  },
  // Shut up in its own wings, and nothing of it to be seen but the edges. And then open.
  wingshatter: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.76, { up: -0.3, pitch: 0.1, ...neck(0.1, 0.9, 1, 0.6), ...wings(0.3, { fwd: 1.5, lift: 0, show: () => 0.6 }), ...tails(0.02, 0.24), ...SPREAD, glow: -0.3 }, 'io'], [-0.14, { up: -0.44, pitch: 0.14, ...neck(0.1, 1, 1.1, 0.7), ...wings(0.3, { fwd: 1.8, lift: -0.02, show: () => 0.56 }), ...tails(0.02, 0.3), ...SPREAD, glow: 1.2, shake: 0.016 }, 'io'],
      [0, { up: 0.16, pitch: -0.24, ...neck(-0.2, -0.3, -0.2, -0.3), jaw: [0.7, 0, 0], ...wings(1, { fwd: -0.3, lift: 0.16, show: () => 1.1 }), ...tails(0.06), ...SPREAD, glow: 2.4 }, 'in'], [0.42, { up: 0.1, pitch: -0.2, ...neck(-0.2, -0.24, -0.1, -0.2), jaw: [0.6, 0, 0], ...wings(1, { fwd: -0.36, lift: 0.1 }), ...tails(0.06), ...SPREAD, glow: 1, shake: 0.012 }, 'out'], [1.15, null, 'io'],
    ],
  },
  // Off the floor with it, and hung there; and every edge of it goes off at once.
  thousandfold: {
    wind: 1.4,
    rows: [
      [-1.4, null], [-1.06, { up: -0.44, pitch: 0.06, ...neck(0.3, 0.1, 0, 0), ...wings(0.9, { lift: 0.5 }), ...tails(0.04) }, 'io'], [-0.78, { up: 0.6, free: 1, pitch: -0.4, ...neck(0.1, 0, 0.1, 0.2), ...wings(1, { lift: -0.56 }), ...tails(0.16), 'feet*': [0, 0.6, -0.2, 0.9], 'hind*': [0, 0.5, -0.3, 0.9], glow: 0.4 }, 'out'],
      [-0.5, { up: 0.94, free: 1, pitch: -0.5, ...neck(0, 0, 0.2, 0.3), ...wings(0.96, { lift: 0.44 }), ...tails(0.18), 'feet*': [0, 0.9, -0.2, 1], 'hind*': [0, 0.9, -0.3, 1], glow: 0.9 }, 'io'], [-0.1, { up: 1.2, free: 1, pitch: -0.6, ...neck(-0.1, -0.1, 0, 0.1), ...wings(1, { lift: 0.16, fwd: -0.3 }), ...tails(0.2), 'feet*': [0, 1.14, -0.2, 1], 'hind*': [0, 1.1, -0.3, 1], glow: 1.8, shake: 0.012 }, 'io'],
      [0.02, { up: 1.16, free: 1, pitch: -0.36, ...neck(0.1, 0.1, 0.3, 0.5), jaw: [0.7, 0, 0], ...wings(1, { lift: 0, fwd: 0.3, show: () => 1.14 }), ...tails(0.14), 'feet*': [0.1, 1.1, 0, 0.4], 'hind*': [0.1, 1.1, -0.1, 0.4], glow: 3 }, 'snap'], [0.56, { up: 1.08, free: 1, pitch: -0.36, ...neck(0.1, 0.1, 0.3, 0.5), jaw: [0.6, 0, 0], ...wings(1, { lift: 0.1, fwd: 0.2 }), ...tails(0.14), 'feet*': [0.1, 1.02, 0, 0.4], 'hind*': [0.1, 1.02, -0.1, 0.4], glow: 1.6, shake: 0.02 }],
      [0.86, { up: -0.3, ...neck(0.1, 0, 0, 0), ...wings(1, { lift: 0.4 }), ...SPREAD }, 'in'], [1.5, null, 'io'],
    ],
  },
  // It says something to the roof. The roof has heard.
  glassrain: {
    wind: 1.45,
    rows: [
      [-1.45, null], [-0.9, { up: 0.1, pitch: -0.3, ...neck(-0.5, -0.1, -0.2, -0.3), jaw: [0.3, 0, 0], ...wings(0.9, { lift: 0.36 }), ...tails(0.1), foot0: [0, 0.3, 0.1, 0.5], glow: 0.4 }, 'io'], ...[0, 1, 2, 3].map((i) => [-0.7 + i * 0.13, { up: 0.14, pitch: -0.34, ...neck(-0.56, -0.16, -0.24, -0.4, 0, i % 2 ? 0.14 : -0.14), jaw: [0.8, 0, 0], ...wings(1, { lift: i % 2 ? 0.5 : 0.36 }), ...tails(0.1, i % 2 ? 0.05 : -0.05), foot0: [0, 0.3, 0.1, 0.5], glow: 1 + 0.2 * i, shake: 0.014 }, 'io']),
      [0, { up: -0.24, pitch: 0.16, ...neck(0.3, 0.3, 0.3, 0.1), jaw: [0.2, 0, 0], ...wings(1, { lift: -0.5, fwd: 0.2 }), ...tails(0.04), ...SPREAD, glow: 1 }, 'in'], [0.34, { up: -0.22, pitch: 0.14, ...neck(0.3, 0.3, 0.3, 0.1), ...wings(0.96, { lift: -0.4, fwd: 0.16 }), ...tails(0.04), ...SPREAD, glow: 0.4 }], [1.1, null, 'io'],
    ],
    // What it has shaken loose up there.
    stage(put, s, { m }) {
      if (s < -0.5 || s > 1) return;
      KIT.spots('glassrain', m.x, m.z, m.yaw).forEach((q, n) => {
        const t = s - 0.03 * (n % 3);
        const down = min(1, max(0, (t + 0.5) / 0.5));
        const gone = max(0, (t - 0.55) / 0.35);
        put(`icicle${n}`, n % 2 ? icicle : needle, q.x, m.y + 16 * (1 - down * down) + 1.9 - gone * 4, q.z, { ry: n * 1.3, rx: 0.12 * sin(n * 2), rz: 0.14 * cos(n * 3), s: 1 + 0.16 * (n % 3) });
      });
    },
  },
};
/* The Light Comes Apart (src/data/bossSpecials.js): a colour at a time from one side to the other, and then all of it together. */
const FIRST = 0.1, EVERY = 0.17, LAST = 1.65;
const apart = Array.from({ length: 7 }, (_, i) => {
  const at = FIRST + i * EVERY;
  const turn = (i - 3) * 0.34;
  const pose = (k) => ({
    up: 0.16 - 0.02 * i, fwd: -0.2, pitch: -0.42 + 0.02 * i, turn: turn * 0.34, 'feet*': [0.06, 0.62, -0.1, 0.6], 'hind*': [0.12, 0, 0.06, 0], ...neck(0.1, 0.3, 0.5, 0.16 + 0.2 * k, turn * 1.5), jaw: [0.5 + 0.3 * k, 0, 0],
    // The one whose turn it is stands out from the rest; those that have been stay as they are.
    ...wings(min(1, 0.3 + i * 0.13), { lift: 0.1 + 0.06 * k, show: (n) => (n < i ? 0.96 : n === i ? 0.9 + 0.2 * k : 0.1) }), [`vane${i}*~`]: 0.3 * k, ...tails(0.02, -turn * 0.1), glow: 1 + 1.1 * k,
  });
  return [[at - 0.06, pose(0.1), 'io'], [at + 0.01, pose(1), 'snap']];
}).flat();
const special = [
  [-1.3, null], [-0.8, { up: -0.24, pitch: 0.06, ...neck(0.4, 0.6, 0.5, 0.2), ...wings(0), ...tails(0.02, 0.1), glow: -0.3 }, 'io'],
  [-0.3, { up: 0.3, fwd: -0.3, pitch: -0.6, 'feet*': [-0.06, 1, -0.2, 0.9], 'hind*': [0.12, 0, 0.06, 0], ...neck(-0.3, -0.5, -0.5, -0.7), jaw: [0.7, 0, 0], ...wings(0.1), ...tails(0.06), glow: 1 }, 'io'], [-0.04, { up: 0.34, fwd: -0.3, pitch: -0.64, 'feet*': [-0.06, 1, -0.2, 0.9], 'hind*': [0.12, 0, 0.06, 0], ...neck(-0.34, -0.5, -0.5, -0.74), jaw: [0.8, 0, 0], ...wings(0.14), ...tails(0.06), glow: 2.2, shake: 0.012 }, 'io'],
  ...apart,
  // Every one of them out, and as high as it can get; and shut.
  [1.44, { up: 0.5, fwd: -0.3, pitch: -0.72, 'feet*': [0.04, 1.2, -0.1, 0.8], 'hind*': [0.12, 0, 0.06, 0], ...neck(-0.2, -0.2, -0.2, -0.3), jaw: [0.4, 0, 0], ...wings(1, { lift: 0.5, fwd: -0.3 }), ...tails(0.1), glow: 2 }, 'io'], [LAST - 0.07, { up: 0.54, fwd: -0.3, pitch: -0.74, 'feet*': [0.04, 1.26, -0.1, 0.8], 'hind*': [0.12, 0, 0.06, 0], ...neck(-0.2, -0.2, -0.2, -0.3), jaw: [0.4, 0, 0], ...wings(1, { lift: 0.54, fwd: -0.36 }), ...tails(0.1), glow: 2.4 }, 'out'],
  [LAST + 0.02, { up: -0.44, fwd: 0.16, pitch: 0.14, ...SPREAD, ...neck(0.4, 0.2, 0.2, -0.2), jaw: [0.9, 0, 0], ...wings(0.96, { lift: -0.56, fwd: 0.9 }), ...tails(0.12), glow: 3.4, shake: 0.03 }, 'in'], [2.05, { up: -0.4, fwd: 0.14, pitch: 0.12, ...SPREAD, ...neck(0.4, 0.2, 0.2, -0.16), jaw: [0.6, 0, 0], ...wings(0.9, { lift: -0.5, fwd: 0.8 }), ...tails(0.1), glow: 1.2 }, 'out'], [2.7, null, 'io'],
];
const habits = [
  // One wing out, and each pane of it gone over.
  ['preens', [[0.3, null], [1, { ...neck(0, 0.3, 0.6, 0.7, 2), ...panes(0.5), glow: 0.1 }, 'io'], [1.5, { ...neck(0, 0.4, 0.7, 0.9, 2.1), ...panes(0.6), jaw: [0.2, 0, 0], glow: 0.1 }, 'io'], [2, { ...neck(0, 0.3, 0.6, 0.6, 1.8), ...panes(0.56), jaw: [0.05, 0, 0], glow: 0.1 }, 'io'], [3.2, null, 'io']]],
  ['stretches', [[0.3, null], [1, { up: -0.26, pitch: 0.24, 'feet*': [0.06, 0, 0.4, 0], ...neck(0.3, -0.3, -0.4, -0.3), ...panes(0.7, { lift: 0.2 }), ...tails(-0.1) }, 'io'], [1.9, { up: -0.3, pitch: 0.26, 'feet*': [0.06, 0, 0.44, 0], ...neck(0.3, -0.4, -0.5, -0.4), jaw: [0.9, 0, 0], ...panes(1, { lift: 0.3 }), ...tails(-0.14), glow: 0.4 }, 'io'], [2.4, { ...neck(0.1, 0, 0, 0), ...panes(0.3) }, 'io'], [3.3, null, 'io']]],
  // The comet on its tail, brought round where it can see it.
  ['admires its tail', [[0.3, null], [1.1, { turn: 0.16, ...neck(0.1, 0.1, 0.2, 0.3, 2.2), ...tails(-0.04, -0.3) }, 'io'], [2.2, { turn: 0.16, ...neck(0.1, 0.1, 0.2, 0.3, 2.2, 0.3), ...tails(-0.08, -0.34), glow: 0.3 }, 'io'], [3.4, null, 'io']]],
];
/** Its panes, all but those that have gone by now. */
const broken = (n) => Object.fromEntries(VANES.map((_, i) => [`vane${i}*~`, i < n ? -1 : 0]));
const DOWN = { up: -0.98, side: 0.1, roll: 0.5, pitch: 0.04, free: 1, 'feet*': [0.3, 0, 0.44, 0.5], 'hind*': [0.3, 0, -0.2, 0.5], ...tails(-0.03, 0.16, 0.04) };

export const SPEC = {
  U: 0.05, K: 1.5, joints, pieces, paint, bounds: [-20, 32, -2, 84, -84, 46],
  legs: [{ hip: 'arm*', knee: 'fore*', foot: 'paw*', bend: -1, sole: 3.4, toe: 7, heel: 2 }, { hip: 'thigh*', knee: 'shank*', foot: 'hock*', bend: 1, sole: 3.4, toe: 7, heel: 2 }],
  feet: { lift: 0.3 }, every: 11,
  chains: [{ joints: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'comet'], sway: 0.08, lift: 0.05, lag: 0.7, rate: 1.1, trail: 0.05, stiff: 46, damp: 8 }, { joints: ['neck1', 'neck2', 'neck3'], sway: 0.03, lift: 0.04, lag: 0.8, rate: 0.9, trail: -0.06, stiff: 60, turn: 0.2 }],
  gait: { sway: 1.2, bob: 0.9, roll: 1.2, lean: 0.2 },
  neck: [['neck1', 0.15], ['neck2', 0.2], ['neck3', 0.25], ['head', 0.5]],
  stand: { ...SHUT, jaw: [0.04, 0, 0] },
  going: { neck1: [0.24, 0, 0], neck2: [0.14, 0, 0], neck3: [-0.1, 0, 0], head: [-0.24, 0, 0] },
  hunt: { up: -0.04, neck1: [0.1, 0, 0], neck2: [0.16, 0, 0], neck3: [0.1, 0, 0], head: [-0.3, 0, 0], jaw: [0.2, 0, 0], ...panes(0.5, { lift: 0.14 }), tail1: [-0.06, 0, 0] },
  light: { calm: 0.8, hunt: 1, rage: 1.4, dead: 0.3 },
  moves, habits, special,
  tick(m, dt, k) {
    k.p.orbit.rotation.z = k.t * (k.dead ? 0.1 : 0.9 + (k.rage ? 1 : 0));
    // Each pane a little after the one before it, as if there were a wind.
    if (!k.dead) VANES.forEach((_, i) => { const by = 0.022 * (1 + k.pace) * sin(k.t * 1.5 - i * 0.5); k.p[`vane${i}L`].rotation.z += by; k.p[`vane${i}R`].rotation.z -= by; });
  },
  dies: {
    gone: 2.8, falls: 1.3,
    rows: [
      [0, HALF], [0.4, { ...REAR, ...neck(-0.3, -0.4, -0.3, -0.5), jaw: [0.9, 0, 0], ...spread(1, { lift: 0.3, fwd: -0.2 }), ...tails(0.1), glow: 2.6, shake: 0.012 }, 'out'], [0.7, { ...REAR, up: 0.38, ...neck(-0.3, -0.3, -0.2, -0.4, 0.5, 0.3), jaw: [0.8, 0, 0], ...spread(1, { lift: 0.2, fwd: -0.1 }), ...broken(2), ...tails(0.1), glow: 2, shake: 0.02 }, 'io'],
      [0.95, { ...REAR, up: 0.2, pitch: -0.4, ...neck(-0.1, 0, 0, 0.2, -0.3, -0.3), jaw: [0.5, 0, 0], ...spread(0.9, { lift: 0 }), ...broken(4), ...tails(0.06), glow: 1.2 }, 'io'],
      [1.3, { ...DOWN, ...neck(0.64, 0.4, 0.06, -0.3, 0.3), jaw: [0.4, 0, 0], ...spread(0.8, { lift: -0.3 }), ...broken(6), glow: 0.6 }, 'in'], [1.46, { ...DOWN, up: -0.94, roll: 0.42, ...neck(0.6, 0.36, 0.02, -0.3, 0.3), jaw: [0.5, 0, 0], ...spread(0.8, { lift: -0.24 }), ...broken(7), glow: 0.4 }, 'out'],
      [1.8, { ...DOWN, ...neck(0.96, 0.44, -0.1, -0.5, 0.4, 0.3), jaw: [0.2, 0, 0], ...spread(0.7, { lift: -0.34 }), ...broken(7), glow: 0.1 }, 'io'], [2.8, { ...DOWN, ...neck(1, 0.46, -0.1, -0.5, 0.4, 0.5), jaw: [0.24, 0, 0], ...spread(0.7, { lift: -0.36 }), ...broken(7), glow: -0.28 }, 'io'],
    ],
    balls: [['body', 0, 0, 0, 6.4], ['chest', 0, 0, 4, 7], ['head', 0, 0, 4, 3.4], ['head', 0, -1, 14, 1.6], ['neck2', 0, 0, 0, 3.6], ['neck3', 0, 0, 0, 3], ['tail3', 0, 0, 0, 2.4], ['comet', 0, 0, -2, 7], ['wristL', 0, 0, 0, 2], ['wristR', 0, 0, 0, 2]],
    // The colours go out of it, in their order.
    then: last(...[0, 1, 2, 3, 4, 5, 6].map((i) => [0.5 + i * 0.135, (g, m) => { for (const s of ['L', 'R']) { const e = m.model.parts[`vane${i}${s}`].matrixWorld.elements; const p = { x: e[12], y: e[13], z: e[14] }; scatter(g, p.x, p.y, p.z, SEVEN[i].chips, 16, 7, 0.24, 1.6, 7, 4); g.vfx.flash(p.x, p.y, p.z, SEVEN[i].hue, 4, 0.3, 16); } g.audio?.tone?.(1046 / 2 ** (i / 7), 0.6, 'triangle', 0.13, -60); }]),
      [1.28, (g, m, at) => { const p = at(0.4); boom(g, GLASSY, p.x, m.y, p.z, 8, { k: 1.6, light: 8 }); thud(g, 32, 160, 0.34); }],
      [1.9, (g, m, at) => { const p = at(0.6, 0.6); g.vfx.prism(p.x, m.y, p.z, { color: L.hue, core: L.hi, w: 4, h: 26, rise: 0.3, hold: 0.3, fall: 0.8, taper: 0.5, alpha: 0.6, kind: 'light' }); SEVEN.forEach((K, n) => later(g, 0.07 * n, () => g.vfx.ring(p.x, m.y + 0.14 + n * 0.02, p.z, { color: K.hue, r0: 1, r1: 15 - n, life: 1, thick: 0.2 }))); chime(g, 523, 0.16, 6); }]),
  },
  strikers: [['pawL', 'claw'], ['pawR', 'claw'], ['comet', 'blade']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const icicle = carved([shard('star', [0, 12, 0], [0, -1, 0], 30, 4, { n: 6, tip: 0.6, r0: 0.9 }), shard('star', [2, 10, 1], [0.3, -1, 0.1], 18, 2.4, { n: 5, tip: 0.6 }), shard('spark', [-2, 10, -1], [-0.24, -1, -0.2], 15, 1.8, { n: 5, tip: 0.6 })], paint, { U: 0.12, bounds: [-10, 12, -22, 16, -10, 10] });
const needle = carved([shard('plate', [0, 12, 0], [0, -1, 0], 30, 3.4, { n: 5, tip: 0.7, r0: 0.9 }), shard('star', [-2, 9, 1], [-0.3, -1, 0.2], 16, 2.2, { n: 5, tip: 0.6 })], paint, { U: 0.12, bounds: [-12, 10, -22, 16, -10, 10] });
const ahead = (p, a, d, up = 0) => ({ x: p.x + sin(a) * d, y: p.y + up, z: p.z + cos(a) * d });
const where = (m, id, dy = 0) => { const e = m.model.parts[id].matrixWorld.elements; return { x: e[12] + e[4] * dy, y: e[13] + e[5] * dy, z: e[14] + e[6] * dy }; };
/** Before its teeth. */
const mouth = (m) => { const o = m.model.parts.head; o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; const d = 0.84; return { x: e[12] + e[8] * d, y: e[13] + e[9] * d, z: e[14] + e[10] * d }; };
export default puppetBoss('vaelith', SPEC, {
  look: L, rageText: 'The light in Vaelith will not be kept in!', height: 3.9, flare: [0.5, 0.45, 0.7], head: { fwd: 1.8, up: 2.9 },
  tones: { prismbreath: [196, 1.2, 'sawtooth'], facetclaw: [110, 0.8, 'sawtooth'], tailcomet: [294, 0.8, 'triangle'], wingshatter: [392, 1.2, 'sine'], thousandfold: [523, 1.3, 'triangle'], glassrain: [880, 1.3, 'sine'] },
  live(m, i) {
    for (const { R } of monsterEvents(m, 'starlight', 16)) { const p = where(m, 'comet'); m.game.fx.emit?.(p.x + (R() - 0.5) * 2, p.y + (R() - 0.5) * 2, p.z + (R() - 0.5) * 2, 0, -0.3, 0, L.chips[(R() * 6) | 0], 0.13, 1.3, 0.2, 1); }
    if (i.wind === 'prismbreath') { gather(m, L, mouth(m), { rate: 70, r: 5, size: 0.16 }); gather(m, GLASSY, where(m, 'chest'), { rate: 20, r: 4, key: 'heart' }); }
    if (i.wind === 'tailcomet') gather(m, PAIR[1], where(m, 'comet'), { rate: 46, r: 4, size: 0.14 });
    if (i.wind === 'wingshatter') SEVEN.forEach((K, n) => gather(m, K, i.point(0.6, 1.6, 0), { rate: 8, r: 6, size: 0.15, key: `shut${n}` }));
    if (i.wind === 'thousandfold') { gather(m, L, i.point(0, 2.6, 0), { rate: 60, r: 8, size: 0.16 }); if (i.at > -0.9) rise(m, GLASSY, i.point(0, 0.1, 0), { rate: 40, r: 5, up: 3, size: 0.14 }); }
    if (i.wind === 'glassrain' && i.at > -0.8) rise(m, L, mouth(m), { rate: 60, r: 0.8, up: 12, size: 0.16 });
  },
  strikes: {
    prismbreath(m, { g, s, x, y, z, lines, sfx, shake }) {
      // White as far as its teeth. Five colours from there on.
      for (let t = 0; t < 7; t++) later(g, 0.13 * t, () => {
        const p = mouth(m);
        beam(g, L, where(m, 'neck3'), p, 1.6, 0.18);
        g.vfx.flash(p.x, p.y, p.z, L.hi, 4, 0.16, 20);
        lines.forEach((a, n) => { const K = SEVEN[[0, 1, 3, 4, 6][n]]; beam(g, K, p, ahead({ x, y, z }, a, s.l, 0.3), s.w * (t ? 0.4 : 0.5), 0.24); const q = ahead({ x, y, z }, a, 5 + ((t * 7.7 + n * 3) % (s.l - 6))); boom(g, K, q.x, y, q.z, s.w * 0.55, { k: 0.34, crack: (t + n) % 3 === 0, light: 0 }); });
        sfx(160 + 30 * t, 0.3, 'sawtooth', 0.1, 50);
      });
      lines.forEach((a, n) => lane(g, SEVEN[[0, 1, 3, 4, 6][n]], x, y, z, a, 3, s.l, s.w, { secs: 0.3, k: 0.6, tear: n % 2 === 0, streak: false }));
      shake(0.9);
    },
    facetclaw(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, GLASSY, q.x, q.y, q.z, q.r, { k: 1.3, light: 5 });
      sprout(g, q.x, q.y, q.z, q.r * 0.9, 4.4, { n: 7, looks: [GLASSY, L, PAIR[0]], hold: 0.45, turn: yaw });
      for (const e of [-0.34, 0, 0.34]) edge(g, L, q.x - sin(yaw) * 2, q.y + 1 + e, q.z - cos(yaw) * 2, yaw + e, 6, { sweep: 1.5, thick: 1.1, life: 0.28 });
      sfx(220, 0.5, 'sawtooth', 0.14, -140);
      thud(g, 38, 700, 0.3);
      shake(0.9);
    },
    tailcomet(m, { g, marks: [q], sfx, shake }) {
      boom(g, PAIR[1], q.x, q.y, q.z, q.r, { k: 1.2, light: 6 });
      ringOf(g, L, q.x, q.y, q.z, 1, q.r, { secs: 0.12, n: 9, k: 0.5 });
      // It is a star, while it lasts.
      for (let n = 0; n < 10; n++) { const a = (n / 10) * TAU; const o = { x: q.x, y: q.y + 1, z: q.z }; beam(g, n % 2 ? PAIR[1] : L, o, ahead(o, a, q.r * (n % 2 ? 1 : 0.7), n % 2 ? 0 : 2.4), 0.6, 0.34); }
      scatter(g, q.x, q.y + 1, q.z, L.chips, 30, 10, 0.2, 1.4, 9, 6);
      sfx(900, 0.6, 'triangle', 0.14, -700);
      thud(g, 36, 1000, 0.3);
      shake(0.9);
    },
    wingshatter(m, { g, s, x, y, z, yaw, sfx, shake }) {
      ringOf(g, GLASSY, x, y, z, s.r0, s.r, { secs: 0.24, n: 14, k: 0.6 });
      for (let n = 0; n < 21; n++) {
        const a = yaw + (n / 21) * TAU;
        const K = SEVEN[n % 7];
        later(g, 0.02 * (n % 3), () => { const o = { x, y: y + 2.4, z }; beam(g, K, ahead(o, a, 3), ahead({ x, y, z }, a, s.r, 0.3), 0.7, 0.34); const q = ahead({ x, y, z }, a, s.r0 + 2 + (n % 4) * ((s.r - s.r0 - 4) / 3)); sprout(g, q.x, y, q.z, 1.3, 2.6, { n: 3, looks: [K], hold: 0.3, turn: a }); scatter(g, q.x, y + 0.8, q.z, K.chips, 7, 6, 0.17, 1.1, 8, 5); });
      }
      SEVEN.forEach((K, n) => later(g, 0.035 * n, () => { g.vfx.ring(x, y + 0.2 + n * 0.24, z, { color: K.hue, r0: 3, r1: s.r - n * 0.5, life: 0.5, thick: 0.16 }); sfx(523 * 2 ** (n / 7), 0.5, 'triangle', 0.09, -40); }));
      thud(g, 44, 1300, 0.26);
      shake(0.9);
    },
    thousandfold(m, { g, s, x, y, z, lines, sfx, shake }) {
      const hi = where(m, 'chest');
      g.vfx.flash(hi.x, hi.y, hi.z, L.hi, 10, 0.6, 40);
      lines.forEach((a, n) => later(g, 0.02 * n, () => {
        const K = SEVEN[n % 7];
        const from = paneTip(m, n % 7, n % 2 ? 'L' : 'R');
        for (const t of [0, 0.2, 0.4]) later(g, t, () => { beam(g, K, hi, from, 0.5, 0.2); beam(g, K, hi, ahead({ x, y, z }, a, s.l, 0.2), s.w * (0.62 - t * 0.7), 0.34); });
        lane(g, K, x, y, z, a, 1.5, s.l, s.w, { secs: 0.36, k: 0.5, tear: n % 3 === 0 });
        sfx(262 * 2 ** (n / 5), 0.6, 'triangle', 0.08, 30);
      }));
      boom(g, L, x, y, z, 5, { k: 1, light: 6 });
      thud(g, 40, 300, 0.24);
      shake(1);
    },
    glassrain(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('glassrain', x, z, yaw).forEach((q, n) => later(g, 0.03 * (n % 3), () => {
        const K = [GLASSY, PAIR[1], L][n % 3];
        boom(g, K, q.x, y, q.z, s.r, { k: 0.8, light: n % 2 ? 0 : 3 });
        scatter(g, q.x, y + 1, q.z, GLASSY.chips, 12, 6, 0.18, 1.2, 9, 6);
        sfx(1400 - n * 90, 0.3, 'triangle', 0.08, -700);
      }));
      thud(g, 42, 900, 0.26);
      shake(0.8);
    },
  },
});
