import * as THREE from 'three';
import { toonMaterial } from '../../engine/materials.js';
import { clamp, hash3 } from '../../engine/voxel.js';
import { instantiate } from '../beastKit.js';
import { PLAIN } from '../blow.js';
import { GLOW } from '../piratePaint.js';
import { carveForm, ell, formKind, hoop, horn, lathe as hung, path, shine, toneAt } from '../giantForm.js';
import { layer, legRows, legsOf, shareLegs } from './manyLegs.js';

/**
 * The two small things that go on eight legs. The Cogmite of the Starfall Orrery: a brass beetle with a round window in
 * either side of its shell and the wheels going round behind it, two lamps, and a pair of toothed cutters. The Candle
 * Crawler of Castle Sangrave: a silver candlestick with three candles lit, its foot drowned in old wax, two red eyes in
 * the drips and eight thin black legs under them. Units of 0.05 m; x above 0 is their left.
 */
const S = 0.05;
const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, hypot, atan2, floor } = Math;
const frac = (v) => v - floor(v);

const BRASS = [0x4a2e10, 0x7a4f1c, 0xa87328, 0xcc9a40, 0xeac674, 0xfff0c0];
const STEEL = [0x1e2432, 0x343e50, 0x566276, 0x8290a6, 0xb8c4d6, 0xecf2fa];
const COPPER = [0x43201a, 0x74382a, 0xa0583a, 0xc87c4e, 0xe8a878];
const NIGHT = [0x0e1534, 0x1a2758, 0x274080, 0x3e62b4, 0x7aa0e6];
const STARS = [0x3a78d8, 0x8fc4ff, 0xe4f4ff];
const SILVER = [0x2c3042, 0x4a4f64, 0x737a92, 0x9ba2ba, 0xc8cee0, 0xf4f7ff];
const WAX = [0xa48e60, 0xc6b080, 0xe0cea2, 0xf2e6c8, 0xfdf7e8];
const BLACK = [0x0b0a0e, 0x17141d, 0x28232f, 0x443d4d, 0x7a7286];
const RED = [0x6a0c16, 0xc01c2c, 0xff4a48, 0xffc0a8];
const FLAME = [0xff8a24, 0xffb84a, 0xffe08a, 0xfff8dc];

const lit = (q, lift = 0, o) => min(0.99, max(0, shine(q, { base: 0.5 + lift, top: 0.32, front: 0.08, fold: 0.24, mottle: 0.06, size: 6, seed: 5, ...o })));
function stuff(q) {
  switch (q.tag) {
    case 'brass': return toneAt(BRASS, lit(q));
    case 'bright': return toneAt(BRASS, lit(q, 0.22));
    case 'copper': return toneAt(COPPER, lit(q));
    case 'steel': return toneAt(STEEL, lit(q));
    case 'dark': return toneAt(STEEL, lit(q, -0.3));
    case 'night': return toneAt(NIGHT, lit(q, -0.04));
    case 'silver': return toneAt(SILVER, lit(q, 0.02));
    case 'wax': return toneAt(WAX, lit(q, 0.08, { mottle: 0.1, size: 4 }));
    case 'pit': return 0x1a130c;
    case 'wick': return 0x1a1410;
    case 'lamp': return (q.ny > 0.45 && q.nz > 0.3 ? STARS[2] : q.nz > 0.2 ? STARS[1] : STARS[0]) | GLOW;
    case 'eye': return (q.ny > 0.4 && q.nz > 0.4 ? RED[3] : q.nz > 0.5 ? RED[2] : RED[1]) | GLOW;
    default: return toneAt(BLACK, lit(q, -0.12, { top: 0.36 }));
  }
}
const plain = (q) => (q.d > 0 ? 0 : stuff(q));
const carve = (K, pivot, box, shapes, o) => carveForm({ K, pivot, box, shapes, paint: plain, core: 0x2a1c10, ...o });

/** Turned like `hung`, but an upright one is written from its foot up. */
const lathe = (tag, c, prof, axis = 'y') => {
  if (axis !== 'y') return hung(tag, c, prof, axis);
  const end = prof[prof.length - 1][0];
  return hung(tag, [c[0], c[1] + end, c[2]], prof.map(([t, r]) => [end - t, r]).reverse());
};
/** A ring about any line: `n` a unit normal. */
const ring = (tag, c, n, R, r) => ({ tag, hard: true, d: (x, y, z) => {
  const [u, v, w] = [x - c[0], y - c[1], z - c[2]];
  const h = u * n[0] + v * n[1] + w * n[2];
  return hypot(Math.sqrt(max(0, u * u + v * v + w * w - h * h)) - R, h) - r;
} });
/** A wheel with teeth, flat across x. */
const wheel = (tag, R, thick, teeth, spokes) => ({ tag, hard: true, d: (x, y, z) => {
  const [r, a] = [hypot(y, z), atan2(y, z)];
  const rim = r - R - clamp(sin(a * teeth) * 3, -1, 1) * 0.62;
  const arm = abs(frac((a / TAU) * spokes + 0.5) - 0.5) * (TAU / spokes) * r - 0.75;
  const hole = min(R * 0.7 - r, max(r - R * 0.34, 0) === 0 ? 1 : R);
  // Open between the hub and the rim, but for its spokes.
  const open = r > R * 0.34 && r < R * 0.72 ? min(arm, min(r - R * 0.34, R * 0.72 - r)) : -hole;
  return max(abs(x) - thick, rim, r > R * 0.34 && r < R * 0.72 ? open : -1);
} });

/* ------------------------------------------------------------ the Cogmite ------------------------------------------------------------ */

const DOME = [0, 8.6, -2.6];
const DR = [12, 11.6, 15];
const LOOK = [0.73, 0.683, 0];
const OPEN = 5.7;
const outer = ell('shell', DOME, DR);
const inner = ell('shell', DOME, DR.map((v) => v - 1.5));
/** Its shell: a hollow dome with a round window in either side. */
const shell = { tag: 'shell', hard: true, d(x, y, z) {
  const [u, v, w] = [abs(x) - DOME[0], y - DOME[1], z - DOME[2]];
  const h = u * LOOK[0] + v * LOOK[1];
  const off = hypot(u * LOOK[1] - v * LOOK[0], w - 0.4);
  return max(outer.d(x, y, z), -inner.d(x, y, z), 8.4 - y, h > 0 ? OPEN - off : -9);
} };
function shellPaint(q) {
  if (q.d > 0) return 0;
  if (q.tag !== 'shell') return stuff(q);
  if (outer.d(q.x, q.y, q.z) < -0.95) return 0x20160e;
  // The seam its wing cases would open along, if there were wings; and a broad band of blue across it before the windows and another behind.
  if (abs(q.x) < 0.55) return BRASS[0];
  if (abs(q.x) < 1.7) return toneAt(BRASS, lit(q, 0.24));
  const b = min(abs(q.z + 12.6), abs(q.z - 5.8));
  if (q.y > 10.2 && b < 2.2) return b > 1.55 ? toneAt(BRASS, lit(q, 0.26)) : toneAt(NIGHT, lit(q, 0.02));
  return toneAt(BRASS, lit(q, -0.18));
}
function miteBody0() {
  const shapes = [
    shell, ell('steel', [0, 8, -1], [8.4, 3.4, 12]), ell('steel', [0, 8.4, 9.6], [6, 3.6, 4]), hoop('bright', [0, 8.6, -2.6], 1, 1, 'y'),
    ell('pit', [0, 9.6, -2.6], [9.6, 2.4, 12.4], { hard: true }),
    // Collar, and the plate over its neck.
    { tag: 'night', hard: true, d: (x, y, z) => max(ell('night', [0, 8.4, 8.4], [8.6, 7.4, 5.4]).d(x, y, z), 8.6 - y, 9 - z) },
    // Its tail: a spout for oil.
    path('copper', [[0, 9.4, -15], [0, 9.6, -18.6], [0, 11.4, -20.6]], 1.7, 0.9, { hard: true }), hoop('bright', [0, 9.4, -16.6], 1.7, 0.6, 'z'),
  ];
  // The rim of the dome, studded.
  shapes.push({ tag: 'bright', hard: true, d: (x, y, z) => hypot((hypot(x / DR[0], (z - DOME[2]) / DR[2]) - 1) * 12.6, y - 8.6) - 1.15 });
  for (const s of [1, -1]) {
    shapes.push(ring('bright', [s * LOOK[0] * 10.4, DOME[1] + LOOK[1] * 10.4, DOME[2] + 0.4], [s * LOOK[0], LOOK[1], 0], OPEN + 0.2, 0.95));
    shapes.push(path('bright', [[s * 5.4, 13.4, 10.6], [s * 7.6, 10.6, 10.2], [s * 8, 8.8, 9.6]], 0.7, 0.7, { hard: true }));
  }
  return carve(1.8, [0, 9, 0], [-14.6, 14.6, 4, 21.4, -22.4, 15], shapes, { paint: shellPaint, blend: 2 });
}
const MITE_HEAD = [0, 9.2, 12];
const miteHead = () => carve(2, MITE_HEAD, [-7.4, 7.4, 4.4, 21, 9.4, 24], [
  ell('copper', [0, 9.2, 14.4], [5.2, 4.2, 4.2]), hoop('bright', [0, 9.2, 12.6], 4.2, 0.8, 'z'), path('bright', [[0, 13.6, 12.6], [0, 13.2, 16], [0, 10, 18.7]], 0.8, 0.7, { hard: true }),
  ...[1, -1].flatMap((s) => [
    ring('bright', [s * 3.1, 10.6, 17.3], [s * 0.42, 0.24, 0.875], 2.1, 0.62), ell('lamp', [s * 3, 10.5, 16.9], 1.95, { hard: true }),
    ell('steel', [s * 3.6, 7, 16.2], 1.9, { hard: true }),
    // Feelers: two gauges of wire, to know how thick a tooth is.
    path('steel', [[s * 2, 12.8, 14.6], [s * 3.4, 17, 17], [s * 5.6, 17.6, 21]], 0.55, 0.36, { hard: true }), ell('bright', [s * 5.7, 17.4, 21.6], 0.95, { hard: true }),
  ]),
], { blend: 1.4 });
/** One of its cutters: a steel sickle, toothed along the inside like the wheels it trims. */
const cutter = (s) => carve(1.9, [s * 3.8, 7, 16.6], [min(-s * 1.4, s * 9), max(-s * 1.4, s * 9), 4.6, 9.4, 14.8, 29], [
  ell('bright', [s * 3.8, 7, 16.8], [1.7, 1.9, 1.7], { hard: true }),
  path('steel', [[s * 3.8, 7, 17], [s * 7.2, 7, 21], [s * 5.8, 7, 25.4], [s * 0.6, 7, 28]], 1.5, 0.5, { hard: true, pow: 1.4 }),
  ...[[5.9, 21], [5.3, 23], [4.2, 24.9]].map(([x, z]) => horn('edge', [s * x, 7, z], [-s, 0, -0.5], 2, 0.75)),
], { paint: (q) => (q.d > 0 ? 0 : q.tag === 'edge' ? STEEL[5] : q.tag === 'steel' && abs(q.y - 7) < 0.45 ? STEEL[5] : stuff(q)) });
const cogBig = () => carve(1.8, [0, 0, 0], [-1.6, 1.6, -6.4, 6.4, -6.4, 6.4], [wheel('bright', 5.1, 0.7, 12, 4), ell('bright', [0, 0, 0], [1.4, 1.5, 1.5], { hard: true })]);
const cogSmall = () => carve(1.8, [0, 0, 0], [-1.6, 1.6, -4.2, 4.2, -4.2, 4.2], [wheel('steel', 2.9, 0.7, 9, 3), ell('bright', [0, 0, 0], [1.5, 1, 1], { hard: true })]);

const MITE_BONES = [8.6, 10.6, 8];
const MITE_LEGS = [[5.6, 7.6, 7, 13.6, 16], [6.6, 7.6, 2.4, 20, 7.4], [6.6, 7.6, -2.6, 20.4, -4.6], [5.6, 7.6, -7.4, 15, -16]].flatMap(([x, y, z, fx, fz], i) => [1, -1].map((s) => ({ id: `${s > 0 ? 'L' : 'R'}${i}_`, hip: [s * x, y, z], foot: [s * fx, 0, fz] })));
const miteLeg = [
  () => carve(2, [0, 0, 0], [-2.4, 10.6, -2.6, 3, -2.4, 2.4], [ell('brass', [0, 0, 0], 1.8, { hard: true }), path('dark', [[0.6, 0, 0], [8.6, 0, 0]], 1.05, 0.95, { hard: true }), lathe('brass', [2.2, 0, 0], [[0, 1.3], [0.6, 1.7], [4, 1.5], [4.6, 1]], 'x'), ell('bright', [8.6, 0, 0], [1.4, 1.4, 1.7], { hard: true })]),
  () => carve(2, [0, 0, 0], [-1, 12.2, -2.2, 2.6, -2, 2], [path('dark', [[0.4, 0, 0], [10.6, 0, 0]], 0.9, 0.8, { hard: true }), lathe('brass', [2, 0, 0], [[0, 0.9], [0.6, 1.45], [5.4, 1.1], [6, 0.8]], 'x'), ell('bright', [10.6, 0, 0], [1.1, 1.1, 1.4], { hard: true })]),
  () => carve(2, [0, 0, 0], [-0.8, 8.4, -1.6, 1.6, -1.6, 1.6], [path('steel', [[0.2, 0, 0], [5, 0, 0], [8, 0, 0]], 0.85, 0.3, { hard: true, pow: 1.3 }), hoop('bright', [2.4, 0, 0], 0.8, 0.45, 'x')]),
];

const COGMITE = [
  { id: 'body', parent: null, pivot: [0, 9, 0], make: miteBody0 },
  { id: 'head', parent: 'body', pivot: MITE_HEAD, make: miteHead },
  ...[['L', 1], ['R', -1]].flatMap(([id, s]) => [
    { id: `cut${id}`, parent: 'head', pivot: [s * 3.8, 7, 16.6], make: () => cutter(s) },
    { id: `cog${id}`, parent: 'body', pivot: [s * 6.4, 14.6, -4.2], make: s > 0 ? cogBig : null },
    { id: `pin${id}`, parent: 'body', pivot: [s * 6.5, 14.7, 3.2], make: s > 0 ? cogSmall : null },
  ]),
  ...legRows(MITE_LEGS, MITE_BONES, miteLeg),
];

/* ------------------------------------------------------------ the Candle Crawler ------------------------------------------------------------ */

const DISH = 9.4;
const candleOf = (x, y, z, h, r) => [
  lathe('silver', [x, y - 2.6, z], [[0, 0.9], [1, 1.2], [1.8, r * 1.9], [2.6, r * 2.1], [3.1, r * 1.9]], 'y'), lathe('wax', [x, y, z], [[0, r * 1.06], [h - 0.5, r], [h, r * 0.8]], 'y'), path('wick', [[x, y + h - 0.2, z], [x, y + h + 1, z]], 0.36, 0.3, { hard: true }),
];
/** Where its three candles stand on the stick, and how tall each still is. */
const CANDLES = [[0, 23.6, 0, 7.4, 1.6], [8.6, 20.4, 0, 5.4, 1.45], [-8.6, 20.4, 0, 3.6, 1.45]];
const runs = (x, z, y, n, seed, r) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU + hash3(i, seed, 0, 71) * 1.4;
  const at = (k, h) => [x + sin(a) * k, h, z + cos(a) * k];
  return path('wax', [at(r * 0.8, y), at(r * 1.16, y - 1), at(r * 1.2, y - 2 - hash3(i, seed, 1, 71) * 2.6)], 0.55, 0.62, { hard: true });
});
function crawlerBody() {
  const shapes = [
    // The foot of the candlestick, upside down over its legs, and the pool that has gone over it.
    lathe('silver', [0, DISH - 3.6, 0], [[0, 5.6], [0.8, 7.2], [2, 7.4], [3, 9.4], [3.8, 10.4], [4.6, 10]], 'y'), ell('black', [0, DISH - 3.4, 0], [6.6, 2.6, 7]),
    ell('wax', [0, DISH + 1, 0], [10, 2.6, 10]), ell('wax', [0, DISH + 2.6, 0], [5.8, 3, 5.8]), ell('wax', [0, DISH + 0.6, 7], [5.6, 3, 4]),
  ];
  for (let i = 0; i < 15; i++) {
    const a = ((i + 0.5) / 15) * TAU;
    const front = cos(a) > 0.86;
    const len = front ? 2 : 2.6 + hash3(i, 2, 0, 72) * 5.2;
    const at = (r, y) => [sin(a) * r, y, cos(a) * r];
    shapes.push(path('wax', [at(8, DISH + 2), at(10.3, DISH + 0.6), at(10.7, DISH - len * 0.5), at(10.5, DISH - len)], 1.3, 1.1, { hard: true }));
  }
  // Two eyes in the drips, each under a heavy lid of it; and what it bites with is under them.
  for (const s of [1, -1]) {
    shapes.push(ell('black', [s * 3.3, DISH - 0.6, 10], [2.5, 2.1, 1.7], { hard: true }), ell('eye', [s * 3.2, DISH - 0.6, 11], [1.5, 1.25, 1.1], { hard: true }));
    shapes.push(path('wax', [[s * 0.7, DISH + 1.3, 11], [s * 3.2, DISH + 1.7, 11.6], [s * 6, DISH - 0.4, 10.4]], 1.05, 0.95, { hard: true }), path('wax', [[s * 6, DISH, 9.8], [s * 6.3, DISH - 3, 9.8]], 1.1, 0.9, { hard: true }));
  }
  shapes.push(path('wax', [[0, DISH + 1, 11], [0, DISH - 1.4, 11.7], [0, DISH - 2.6, 11.5]], 1, 0.9, { hard: true }));
  return carve(1.95, [0, DISH, 0], [-12.6, 12.6, 1, 16, -12.6, 13.6], shapes, { blend: 1.8, core: WAX[1] });
}
function crawlerStick() {
  const shapes = [
    lathe('silver', [0, 11, 0], [[0, 3.2], [1, 2.4], [2, 1.2], [3.2, 1.1], [4.2, 2.4], [5.2, 2.5], [6.2, 1.2], [8, 1.1], [9, 1.9], [10, 1]], 'y'),
    ...CANDLES.flatMap((c, i) => [...candleOf(...c), ...runs(c[0], c[2], c[1] + c[3] - 0.4, 3, i + 1, c[4]), ...runs(c[0], c[2], c[1] - 0.2, 3, i + 5, c[4] * 2)]),
  ];
  for (const s of [1, -1]) {
    shapes.push(path('silver', [[s * 0.6, 14.6, 0], [s * 4, 12.8, 0], [s * 8, 13.6, 0], [s * 8.6, 18.2, 0]], 0.95, 0.85, { hard: true }), path('silver', [[s * 4, 13, 0], [s * 3.6, 16.4, 0], [s * 5.4, 17.2, 0], [s * 5.8, 15.8, 0]], 0.6, 0.45, { hard: true }), horn('silver', [s * 8, 13.8, 0], [s, -0.5, 0], 2.4, 0.7));
  }
  return carve(2.1, [0, 11, 0], [-13, 13, 10, 33, -5, 5], shapes, { core: SILVER[1] });
}
const crawlerFlame = () => carve(2, [0, 0, 0], [-2.2, 2.2, -1, 7.4, -2.2, 2.2], [path('flame', [[0, 0.8, 0], [0, 2, 0], [0, 6.2, 0]], 1.45, 0.24, { hard: true, pow: 0.8 })], { paint: (q) => (q.d > 0 ? 0 : FLAME[q.y < 0.5 ? 0 : q.y < 1.7 ? 1 : q.y < 3.6 ? 3 : 2] | GLOW), core: FLAME[2] });
const crawlerFang = (s) => carve(2, [s * 2.4, DISH - 3, 9.6], [min(-s * 1, s * 5), max(-s * 1, s * 5), 0.4, 8, 7.6, 14], [
  ell('black', [s * 2.4, DISH - 3, 9.8], 1.5, { hard: true }), horn('silver', [s * 2.5, DISH - 3.4, 10.4], [0, -1, 0.35], 5, 1.05, [-s * 1.4, 0, -1.6]),
]);
const CRAWL_BONES = [9.6, 12, 9];
const CRAWL_LEGS = [[4.8, 6.4, 6, 14, 17], [5.6, 6.4, 2, 21.4, 7], [5.6, 6.4, -2.2, 21.4, -5.4], [4.8, 6.4, -6, 14.6, -16.6]].flatMap(([x, y, z, fx, fz], i) => [1, -1].map((s) => ({ id: `${s > 0 ? 'L' : 'R'}${i}_`, hip: [s * x, y, z], foot: [s * fx, 0, fz] })));
const crawlLeg = [
  () => carve(2, [0, 0, 0], [-2, 11.6, -2, 3.8, -2, 2], [ell('black', [0, 0, 0], 1.5, { hard: true }), path('black', [[0.4, 0, 0], [4, 0.3, 0], [9.6, 0, 0]], 1.3, 1, { hard: true }), hoop('silver', [2.6, 0.2, 0], 1.25, 0.5, 'x'), horn('black', [8.6, 0.8, 0], [0.2, 1, 0], 2.6, 0.7)]),
  () => carve(2, [0, 0, 0], [-1.6, 13.4, -1.8, 3, -1.8, 1.8], [ell('black', [0, 0, 0], 1.35, { hard: true }), path('black', [[0.4, 0, 0], [5, 0.4, 0], [12, 0, 0]], 1.1, 0.75, { hard: true }), hoop('silver', [10.6, 0, 0], 0.95, 0.5, 'x')]),
  () => carve(2, [0, 0, 0], [-1.4, 9.4, -1.4, 1.6, -1.4, 1.4], [ell('black', [0, 0, 0], 1.05, { hard: true }), path('black', [[0.2, 0, 0], [4, 0, 0]], 0.95, 0.85, { hard: true }), path('silver', [[4, 0, 0], [6, 0, 0], [9, 0, 0]], 0.85, 0.26, { hard: true, pow: 1.2 })]),
];
const CRAWLER = [
  { id: 'body', parent: null, pivot: [0, DISH, 0], make: crawlerBody },
  { id: 'stick', parent: 'body', pivot: [0, 11, 0], make: crawlerStick },
  ...CANDLES.map(([x, y, z, h], i) => ({ id: `flame${i}`, parent: 'stick', pivot: [x, y + h + 0.6, z], make: i ? null : crawlerFlame })),
  ...[['L', 1], ['R', -1]].map(([id, s]) => ({ id: `fang${id}`, parent: 'body', pivot: [s * 2.4, DISH - 3, 9.6], make: () => crawlerFang(s) })),
  ...legRows(CRAWL_LEGS, CRAWL_BONES, crawlLeg),
];

/* ------------------------------------------------------------ putting them together ------------------------------------------------------------ */

const trisOf = (geo) => ['solid', 'glow'].reduce((n, k) => n + (geo?.[k] ? geo[k].index.count / 3 : 0), 0);
const kinds = new Map();
/** `same`: [[a joint, the joint it is a copy of]]. */
function build(name, spec, legs, bones, same, finish) {
  if (!kinds.has(name)) {
    const kind = shareLegs(formKind(spec, S), legs, bones);
    for (const [a, b] of same) {
      kind.geos[a] = kind.geos[b];
      kind.tris += trisOf(kind.geos[b]);
    }
    kinds.set(name, kind);
  }
  const kind = kinds.get(name);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { root, groups } = instantiate(kind, mat, glow);
  for (const g of Object.values(groups)) g.rotation.order = 'YXZ';
  const parts = { body: groups.body, rest: groups.body.position.clone(), joint: groups, legs: legsOf(groups, legs, bones, S, { splay: 1.3, lag: 0.4 }) };
  finish(parts, groups);
  return { root, mat, glow, parts, tris: kind.tris };
}
export const buildCogmite = () => build('cogmite', COGMITE, MITE_LEGS, MITE_BONES, [['cogR', 'cogL'], ['pinR', 'pinL']], (p, g) => {
  p.head = g.head;
  p.wheels = [['cogL', 1, 1], ['cogR', -1, 1], ['pinL', 1, -14 / 9], ['pinR', -1, -14 / 9]].map(([id, s, by]) => {
    // Set square to its window, and turned in its own plane.
    g[id].rotation.order = 'ZYX';
    g[id].rotation.z = s * atan2(LOOK[1], LOOK[0]);
    return { g: g[id], by };
  });
  p.strikers = [{ node: g.cutL, kind: 'claw' }, { node: g.cutR, kind: 'claw' }];
});
export const buildCandleCrawler = () => build('candlecrawler', CRAWLER, CRAWL_LEGS, CRAWL_BONES, [['flame1', 'flame0'], ['flame2', 'flame0']], (p, g) => {
  p.head = g.fangL;
  p.flames = [g.flame0, g.flame1, g.flame2];
  p.strikers = [{ node: g.fangL, kind: 'claw' }, { node: g.L0_2, kind: 'blade' }, { node: g.R0_2, kind: 'blade' }];
});

/* ------------------------------------------------------------ how they go ------------------------------------------------------------ */

/**
 * A small body on eight legs for critter.js, by the poses of manyLegs.js. `cfg` is what layer() reads, and:
 *   bite, pounce   rows of [seconds from the blow, pose, ease]
 *   idle(T, t, i)  what it does while it waits        extra(p, i, m, T)  what else on it moves
 *   down           rows of its fall, 0 to 1           roll [how far over it goes, how far it is raised, in metres]
 */
export function miteBody(cfg) {
  const L = layer(cfg);
  function pose(p, i, m) {
    const run = i.atk ? cfg[i.atk] : null;
    const T = run ? L.pose(run, i.at, i.wind, PLAIN.wind) : { ...L.STAND };
    const W = L.going(m, i, 0);
    const w = run ? 0 : W.w;
    if (!run) {
      T.up += (abs(cos(W.c)) - 0.5) * L.G.bob * w + sin(i.t * 2.3) * 0.012 * (1 - w);
      T.roll += sin(W.c) * L.G.roll * w;
      T.turn += cos(W.c) * L.G.twist * w + clamp(i.look, -0.6, 0.6) * 0.25;
      cfg.idle?.(T, i.t, i, 1 - w);
    }
    T.pitch -= (i.hk || 0) * 0.25;
    const now = L.lay(m, p, T, i.dt, { rate: run ? 14 + 50 * clamp((i.at + i.wind) / 0.16, 0, 1) : 11, W: run ? null : W, still: !!run && abs(i.at) < 0.12 });
    cfg.extra?.(p, i, m, now);
    return { rootY: T.sink, rootX: T.tip, spin: T.spin };
  }
  function fall(p, k, i, m) {
    const T = L.pose(cfg.down, k, 1, 1);
    const now = L.lay(m, p, T, i.dt, { rate: 26, still: true });
    cfg.extra?.(p, i, m, now);
    m.model.root.rotation.set(0, 0, 0);
    m.model.root.position.y = 0;
    const [over, raise] = cfg.roll;
    const a = over * k;
    return { side: over, y: raise * (over > 2 ? (1 - cos(a)) / 2 : sin(a)) + sin(k * Math.PI) * 0.25 };
  }
  return { pose, fall };
}
