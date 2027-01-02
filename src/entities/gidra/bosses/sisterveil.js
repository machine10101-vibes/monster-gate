import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, loft, path } from '../../giantForm.js';
import { beam, boom, chime, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { GIDRA_LOOKS } from '../looks.js';
import { PALE, PEARL, clamp01, cloth, glowing, lights, lit, only, over, plain, toneAt, vnoise } from '../paint.js';
import { TAU, puppetBoss, ramp } from '../puppet.js';
import { MURK, clears, skirt, strand } from '../reef.js';

/**
 * Sister Veil: the last of an order that went down singing. What the sea put back in her habit is not altogether her: a great soft bell where the wimple was,
 * that swells and shuts and carries her along, and under the skirts no feet at all but some yards of fine bright thread. She prays for everyone she touches. It
 * is a long list, and she has it by heart.
 */
const KIT = GRAND_KITS.sisterveil.kit;
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const [L, LIT, SEA] = [GIDRA_LOOKS.sting, GIDRA_LOOKS.coldlight, GIDRA_LOOKS.tide];
const JELLY = [0x1e1230, 0x3a2454, 0x60407e, 0x8c68a8, 0xb898cc, 0xe2d0ea];
/** Black, and something under the black. */
const HABIT = [0x060509, 0x0d0a13, 0x17121f, 0x251d30, 0x3a3046, 0x5a4e64];
const JELLY_L = lights(0x6a2a90, 0xa65cd4, 0xdca0f4, 0xf4d4ff, 0xffffff);

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
/** Her threads: how far round her each hangs, and how far out. */
const THREADS = Array.from({ length: 8 }, (_, i) => [(i + 0.5) * (TAU / 8), 5 + (i % 2)]);
const spot = ([a, r], y, more = 0) => [sin(a) * (r + more), y, cos(a) * (r + more)];
const joints = {
  body: [null, [0, 28, 0]],
  head: ['body', [0, 37.6, 0.4]],
  bell: ['head', [0, 42, -0.4]],
  dome: ['bell', [0, 42, -0.4]],
  'lappet*': ['bell', [6.4, 43, 5.4]],
  veil1: ['head', [0, 42, -7]],
  veil2: ['veil1', [0, 30.6, -11.4]],
  veil3: ['veil2', [0, 19, -14]],
  'arm*': ['body', [5, 34, 0]],
  'fore*': ['arm*', [8.6, 28.2, 2]],
  'hand*': ['fore*', [1.5, 31.6, 8.8]],
  'sleeve*': ['fore*', [6.4, 28.8, 4]],
  beads: ['body', [0, 30, 4.8]],
  robe1: ['body', [0, 26, 0]],
  robe2: ['robe1', [0, 20, -0.6]],
  ...Object.fromEntries(THREADS.flatMap((t, i) => [[`t${i}a`, ['robe2', spot(t, 19)]], [`t${i}b`, [`t${i}a`, spot(t, 13, 0.6)]], [`t${i}c`, [`t${i}b`, spot(t, 7, 0.9)]]])),
};
/** The bell: a soft dome set back on her head, its hem let down in scallops and cut up in front for her face; `along` runs from crown to hem. */
const BACK = -3;
const umbrel = (tag, cy, R, H, thick, { lobes = 12, dip = 1.9, up = 3.2 } = {}) => {
  const k = (y) => (cy - y) / H;
  const at = (t) => R * (t < 0.66 ? Math.sqrt(max(0, 1 - (1 - t / 0.66) ** 2)) : 1 + 0.09 * ((t - 0.66) / 0.34));
  const hem = (a) => 1 + (dip * (0.5 + 0.5 * cos(a * lobes)) - up * max(0, cos(a)) ** 1.5) / H;
  return {
    tag, hard: true, along: (x, y, z) => clamp01(k(y) / hem(atan2(x, z - BACK))),
    d(x, y, z) {
      const t = k(y);
      const a = atan2(x, z - BACK);
      const c = clamp01(t);
      const wide = at(c) * (1 + 0.03 * cos(a * lobes) * c);
      const inside = at(min(1, c + 0.06)) - at(max(0, c - 0.06));
      const lean = 1 / Math.sqrt(1 + (inside / (H * 0.12)) ** 2);
      const half = (thick * 0.5) / max(lean, 0.3);
      return max((abs(hypot(x, z - BACK) - wide + half) - half) * lean, -t * H, (t - hem(a)) * H);
    },
  };
};
const beading = ([a, r], y0, y1, out0, out1, n, size) => Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; return ell('bead', [sin(a) * (r + out0 + (out1 - out0) * k), y0 + (y1 - y0) * k, cos(a) * (r + out0 + (out1 - out0) * k)], [size, size * 0.8, size], { hard: true }); });
const pieces = {
  body: { K: 1.8, shapes: [
    loft('habit', 'y', [[25, 0, 0, 3.7, 3, 3], [28, 0, 0.3, 3.9, 3.2, 3.2], [32, 0, 0.5, 4.9, 3.8, 3.6], [34.8, 0, 0.2, 5.2, 3, 3.2], [36.6, 0, 0, 2.6, 2.2, 2.4], [38.4, 0, 0, 1.7, 1.7, 1.8]]),
    // The white over the dark: a guimpe, and a scapular down the front of her.
    skirt('linen', { y0: 37.4, y1: 31.4, a0: [2.8, 2.5], a1: [6.6, 4.9], folds: 10, deep: 0.3, torn: 0.6, thick: 0.5, pow: 0.55 }),
    hoop('rope', [0, 26.6, 0], 3.9, 0.7, 'y', { sq: 0.84 }), path('rope', [[2.4, 26.6, 3], [2.9, 21, 4.8], [2.4, 16.4, 5.6]], 0.55, 0.5, { hard: true }), ...[22.4, 19.4, 16.6].map((y) => ell('rope', [2.75 - (22 - y) * 0.04, y, 4.5 + (22.4 - y) * 0.2], 0.85, { hard: true })),
  ] },
  head: { K: 2.4, shapes: [
    loft('face', 'y', [[37, 0, 1.2, 0.9, 1.3, 1.2], [38.4, 0, 1.3, 2.1, 2.2, 2], [40.4, 0, 1.1, 2.75, 2.6, 2.6], [42.6, 0, 0.9, 2.8, 2.5, 2.7], [45, 0, 0.6, 2.2, 1.9, 2.2]]),
    ...[-1, 1].flatMap((s) => [ell('lid', [s * 1.25, 41, 3.1], [0.95, 0.5, 0.6], { hard: true }), path('lash', [[s * 0.5, 40.7, 3.6], [s * 1.3, 40.45, 3.6], [s * 2.1, 40.8, 3.1]], 0.26, 0.2, { hard: true }), path('tear', [[s * 1.3, 40.1, 3.5], [s * 1.4, 38.9, 3.3], [s * 1.2, 37.8, 2.9]], 0.27, 0.2, { hard: true }), path('face', [[s * 0.5, 42.2, 3.3], [s * 1.5, 42.5, 3.1], [s * 2.3, 42, 2.4]], 0.34, 0.24, { hard: true })]),
    path('face', [[0, 41.8, 3.3], [0, 40, 4]], 0.34, 0.5, { hard: true }), ell('lips', [0, 38.7, 3.3], [0.75, 0.34, 0.6], { hard: true }),
    // A band of linen close round her face.
    { tag: 'linen', hard: true, d: (x, y, z) => { const r = Math.sqrt((x / 3.1) ** 2 + ((y - 40.9) / 4) ** 2); return max(abs(r - 1.12) * 3.2 - 0.62, abs(z - 0.6) - 2.3); } },
    ell('linen', [0, 41, -1.2], [3.5, 4.4, 2.8]), ell('linen', [0, 37.2, -0.2], [2.7, 1.8, 2.4]),
    // Under the bell, what it beats with.
    ...[0, 1, 2, 3].map((i) => ell('heart', [sin(i * PI / 2 + 0.78) * 2.7, 47.6, BACK + cos(i * PI / 2 + 0.78) * 2.7], [2.2, 1.3, 2.2], { hard: true })),
  ] },
  dome: { K: 1.6, shapes: [
    umbrel('bell', 56, 11.4, 12.4, 1.1),
    ...Array.from({ length: 24 }, (_, i) => { const a = ((i + 0.5) / 24) * TAU; const l = 1.8 + (i % 3) * 1.2; const y = 44.2 + 3.2 * max(0, cos(a)) ** 1.5; return path('fringe', [[sin(a) * 12.1, y, cos(a) * 12.1 + BACK], [sin(a + 0.04) * 12.7, y - l, cos(a + 0.04) * 12.7 + BACK]], 0.36, 0.24, { hard: true }); }),
  ] },
  // Frilled, either side of her face, as the ends of a wimple hang.
  'lappet*': [strand('frill', [7.4, 46, 4], [9.6, 26, 5.6], 1.7, { face: [0.6, 0, 1], wave: 0.95, n: 2.4, thick: 0.45 }), strand('frill', [5.6, 46.6, 5.6], [6.8, 32, 7], 1.2, { face: [0.3, 0, 1], wave: 0.8, n: 2, thick: 0.42, seed: 2 })],
  veil1: { K: 1.6, shapes: [{ tag: 'veil', hard: true, along: (x, y) => (44 - y) / 37, d: (x, y, z) => { const k = (44 - y) / 14; const w = 6.4 + 2.2 * k; return max(abs(z + 6.6 + 4.6 * k + 0.5 * sin(x * 1.2) * k - 0.03 * x * x) - 0.45, abs(x) - w, -k * 14, (k - 1) * 14); } }] },
  veil2: { K: 1.6, shapes: [{ tag: 'veil', hard: true, along: (x, y) => (44 - y) / 37, d: (x, y, z) => { const k = (31.4 - y) / 13; const w = 8.5 + 1.4 * k; return max(abs(z + 11.1 + 2.8 * k + 0.55 * sin(x * 1.2) - 0.03 * x * x) - 0.45, abs(x) - w, -k * 13, (k - 1) * 13); } }] },
  veil3: { K: 1.6, shapes: [{ tag: 'veil', hard: true, along: (x, y) => (44 - y) / 37 + (y < 9 ? 0.02 : 0), d: (x, y, z) => { const k = (19.4 - y) / 12; const w = 9.7 + 0.6 * k; const hem = 4.4 * (0.5 + 0.5 * sin(x * 0.9 + 1)) * (0.5 + 0.5 * sin(x * 2.3)); return max(abs(z + 13.8 + 3.2 * k + 0.6 * sin(x * 1.2) - 0.03 * x * x) - 0.45, abs(x) - w, -k * 12, (k - 1) * 12 + hem); } }] },
  'arm*': [path('habit', [[5, 34, 0], [8.6, 28.2, 2]], 2.3, 2.5), ell('habit', [5.2, 34.2, 0], [2.7, 2.2, 2.7])],
  'fore*': [path('habit', [[8.6, 28.2, 2], [4.4, 30.2, 6]], 2.4, 2.1), path('skin', [[5, 30, 5.6], [1.6, 31.6, 8.7]], 0.95, 0.75), hoop('linen', [4.1, 30.3, 6.3], 2, 0.5, 'x')],
  // Palm to palm, and something alight between them.
  'hand*': { K: 2.4, shapes: [loft('skin', 'y', [[30.4, 1.4, 8.8, 0.9, 1.2, 1.1], [32.6, 1.2, 9.1, 0.72, 1.6, 1.4], [34.8, 1, 9.3, 0.6, 1.4, 1.3]]), ...[-1, -0.34, 0.34, 1].map((z, i) => path('skin', [[0.95, 34.4, 9.3 + z], [0.7, [37.4, 38.4, 38.1, 37][i], 9.5 + z * 0.8]], 0.46, 0.34, { hard: true })), path('skin', [[1.5, 32.4, 8], [1.1, 35, 7.3]], 0.48, 0.36, { hard: true }), ell('flame', [0.3, 35, 10.4], [0.7, 1.7, 0.9], { hard: true })] },
  'sleeve*': [skirt('habit', { cx: 6.8, cz: 3.8, cz1: 2.6, y0: 29.4, y1: 18, a0: [2, 2.3], a1: [2.3, 4.2], folds: 5, deep: 0.45, torn: 3, thick: 0.5, seed: 2 })],
  beads: { K: 2.4, shapes: [
    ...Array.from({ length: 15 }, (_, i) => { const a = -2.5 + (i / 14) * 5; return ell('pearl', [sin(a) * 3.2, 31.4 - cos(a) * 3.8 + (abs(a) > 1.8 ? 1 : 0), 5 + 0.5 * cos(a) - abs(a) * 0.5], 0.68, { hard: true }); }),
    // What hangs from it is an anchor, of a kind, or a fish's backbone.
    path('bone', [[0, 27.4, 5.7], [0, 21.4, 6.2]], 0.5, 0.4, { hard: true }), path('bone', [[-1.9, 25.6, 5.9], [1.9, 25.6, 5.9]], 0.42, 0.42, { hard: true }), path('bone', [[-1.6, 23.2, 6], [0, 21.6, 6.3], [1.6, 23.2, 6]], 0.4, 0.4, { hard: true }),
  ] },
  robe1: { K: 1.6, shapes: [
    skirt('habit', { y0: 27.4, y1: 16.6, a0: [3.6, 3], a1: [7.4, 6.8], folds: 11, deep: 0.7, torn: 3.4, thick: 0.62, seed: 1 }), loft('under', 'y', [[17, 0, 0, 4.6, 4.4, 4.4], [19, 0, 0, 4.6, 4.2, 4.2], [27, 0, 0, 3.2, 2.8, 2.8]]),
    strand('scapular', [0, 28, 3.6], [0, 15, 8.2], 2.6, { wave: 0.34, n: 1, thick: 0.5, tip: 0.9 }),
  ] },
  robe2: { K: 1.6, shapes: [skirt('frill', { y0: 20.6, y1: 13, a0: [4.6, 4.2], a1: [6.8, 6.4], folds: 9, deep: 0.9, torn: 3, thick: 0.55, seed: 3 }), ell('heart', [0, 18, 0], [4, 2.2, 3.8], { hard: true }), ...[0, 1, 2].map((i) => { const a = i * 2.09 + 0.5; return strand('frill', [sin(a) * 2, 18, cos(a) * 2], [sin(a) * 3, 4.6 + i, cos(a) * 3], 1.5, { face: [cos(a), 0, sin(a)], wave: 1.1, n: 2.5, thick: 0.45, seed: i, tip: 0.5 }); })] },
  ...Object.fromEntries(THREADS.flatMap((t, i) => {
    const w = (y, o, s) => { const p = spot(t, y, o); return [p[0] + sin(i * 2) * s, p[1], p[2] + cos(i * 3) * s]; };
    return [
      [`t${i}a`, { K: 2.2, shapes: [path('thread', [spot(t, 19.4), w(16, 0.3, 0.5), spot(t, 12.8, 0.6)], 0.66, 0.52, { hard: true }), ...beading(t, 15, 13, 0.4, 0.6, 1, 0.8)] }],
      [`t${i}b`, { K: 2.2, shapes: [path('thread', [spot(t, 13.2, 0.6), w(10, 0.8, 0.5), spot(t, 6.8, 0.9)], 0.52, 0.42, { hard: true }), ...beading(t, 12, 7.4, 0.6, 0.9, 2, 0.74)] }],
      [`t${i}c`, { K: 2.2, shapes: [path('thread', [spot(t, 7.2, 0.9), w(4, 1.1, 0.5), spot(t, 0.6 + (i % 3), 1.2)], 0.42, 0.3, { hard: true }), ...beading(t, 5.6, 1.6, 0.9, 1.1, 2, 0.66)] }],
    ];
  })),
};
const jelly = (q) => {
  const k = q.shape.along(q.x, q.y, q.z);
  const inner = q.nx * q.x + q.nz * (q.z - BACK) < -0.2 * hypot(q.x, q.z - BACK) && q.ny < 0.5;
  const a = atan2(q.x, q.z - BACK);
  const r = hypot(q.x, q.z - BACK);
  // Four bright horseshoes in the crown of it, and a rib to every scallop.
  const shoe = min(...[0.78, 2.35, -0.78, -2.35].map((t) => hypot(q.x - sin(t) * 4.9, q.z - BACK - cos(t) * 4.9)));
  if (k > 0.9) return JELLY_L[2];
  if (inner) return toneAt(JELLY, 0.2 + k * 0.2);
  const n = vnoise(q.x / 2.4, q.y / 2.4, q.z / 2.4, 31);
  if (r < 9 && shoe > 1.5 && shoe < 2.5) return JELLY_L[shoe > 2 ? 1 : 2];
  if (r > 7.4 && abs(((a / TAU) * 12 + 12.5) % 1 - 0.5) * r < 0.5) return toneAt(JELLY_L, 0.1 + k * 0.5);
  return toneAt(JELLY, 0.56 - k * 0.3 + q.ny * 0.1 + (n - 0.5) * 0.24);
};
const sheer = (q) => { const k = q.shape.along(q.x, q.y, q.z); const fold = vnoise(q.x * 0.7, q.y * 0.1, q.z * 0.3, 21) - 0.5; return k > 0.955 ? JELLY_L[2] : toneAt(JELLY, 0.6 - k * 0.42 + fold * 0.34 + (q.nz > 0.4 ? -0.18 : 0)); };
const paint = {
  habit: over((q) => abs(sin(q.x * 0.9 + q.z * 0.7)) < 0.14, cloth(HABIT, 0, 0.6), cloth(HABIT, 0.14, 0.6)), under: only(0x08080e), linen: cloth(PALE, -0.26, 0.7), scapular: over((q) => abs(q.x) > 1.9 || q.y < 17, plain(JELLY_L, -0.3), cloth(HABIT, 0.34, 0.6)), rope: plain(PEARL, -0.1),
  face: (q) => toneAt(PALE, lit(q, 0.06, { base: 0.56, top: 0.14, front: 0.16, fold: 0.44, mottle: 0.05 })), lid: plain(JELLY, 0.1), lash: only(0x14101c), tear: () => JELLY_L[3], lips: only(0x7a4a72), skin: plain(PALE, 0.14), flame: glowing(JELLY_L, 0.25),
  heart: glowing(JELLY_L, 0.05), bell: jelly, fringe: (q) => JELLY_L[1 + floor(q.shape.along(q.x, q.y, q.z) * 2.6)],
  frill: (q) => { const e = abs(vnoise(q.x * 0.6, q.y * 0.5, q.z * 0.6, 11) - 0.5); return e < 0.06 ? JELLY_L[2] : toneAt(JELLY, 0.5 + q.nz * 0.14 + q.ny * 0.1 + (e - 0.2) * 0.8 - q.crease * 0.2); }, veil: sheer, pearl: plain(PEARL, 0.24), bone: plain(MURK, 0.5),
  thread: (q) => toneAt(JELLY, 0.5 + q.shape.along(q.x, q.y, q.z) * 0.3), bead: glowing(JELLY_L, 0.2),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** Her threads out from under her: `k` at the root, `j` further down, `w` of it round and not out. */
const flare = (k, j = 0, w = 0) => Object.fromEntries(THREADS.flatMap(([a], i) => { const v = (n) => [-cos(a) * n, 0, sin(a) * n]; const u = v(k); return [[`t${i}a`, [u[0] + sin(a) * w, 0, u[2] + cos(a) * w]], [`t${i}b`, v(j)], [`t${i}c`, v(j * 0.8)]]; }));
const OPEN = (x, y, z) => ({ 'hand*>': [x, y, z] });
const moves = {
  // She turns on the spot, as they did for joy once, and her skirts stand out.
  stingingtrain: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.5, { up: -0.24, turn: 0.6, ...OPEN(5, 27, 9), ...flare(-0.24, -0.1), head: [0.3, 0, 0], 'bell~': -0.1, robe1: [0, 0.3, 0] }, 'io'], [-0.2, { up: -0.34, turn: 1.05, ...OPEN(3, 27, 9), ...flare(-0.42, -0.2, 0.24), head: [0.52, 0, 0], 'bell~': -0.16, glow: 0.3 }, 'out'],
      [0, { up: 0.26, spin: -PI * 0.9, ...OPEN(16, 33, 3), ...flare(1.24, 0.3, -0.4), head: [-0.14, 0, 0], 'bell~': 0.12, robe1: [0, -0.3, 0], veil1: [0.5, 0, 0], veil2: [0.4, 0, 0], glow: 0.8 }, 'in'],
      [0.32, { up: 0.3, spin: -TAU * 1.06, ...OPEN(16, 35, 1), ...flare(1.36, 0.24, -0.5), head: [-0.16, 0, 0], 'bell~': 0.14, veil1: [0.7, 0, 0], veil2: [0.5, 0, 0], glow: 0.6 }, 'lin'],
      [0.62, { up: 0.1, spin: -TAU * 1.7, ...OPEN(12, 29, 7), ...flare(0.7, 0.1, -0.3), veil1: [0.4, 0, 0] }, 'out'], [1.1, { spin: -TAU * 2 }, 'io'],
    ],
  },
  // Down, until they are all on the floor; and the floor is where they go.
  thinthreads: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.7, { up: 0.2, ...OPEN(10, 38, 7), head: [-0.3, 0, 0], ...flare(0.1, 0), 'bell~': 0.1 }, 'io'], [-0.2, { up: -0.4, ...OPEN(11, 27, 9), head: [0.1, 0, 0], ...flare(0.72, 0.2), 'bell~': -0.06, glow: 0.5, shake: 0.01 }, 'io'],
      [0, { up: -0.5, ...OPEN(15, 20, 8), head: [0.4, 0, 0], ...flare(1.22, 0.3), 'bell~': 0.24, glow: 1.2, veil1: [0.3, 0, 0] }, 'in'], [0.6, { up: -0.46, ...OPEN(15, 21, 8), head: [0.36, 0, 0], ...flare(1.2, 0.3), 'bell~': 0.06, glow: 0.7, shake: 0.01 }], [1.2, null, 'io'],
    ],
  },
  // The bell shuts; and then it opens.
  pulse: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.6, { up: 0.1, ...OPEN(7, 30, 9), 'bell~': 0.16, 'lappet*': [-0.2, 0, 0.2], ...flare(0.3, 0) }, 'io'], [-0.18, { up: 0.7, ...OPEN(3, 42, 7), head: [0.24, 0, 0], 'bell~': -0.36, 'lappet*': [0.2, 0, -0.2], ...flare(-0.24, -0.14), glow: 1, shake: 0.02 }, 'io'],
      [0, { up: 0.34, ...OPEN(17, 31, 2), head: [-0.24, 0, 0], 'bell~': 0.4, 'lappet*': [-0.6, 0, 0.6], ...flare(0.9, -0.1), robe1: [-0.1, 0, 0], glow: 1.4, veil1: [0.6, 0, 0] }, 'in'],
      [0.22, { up: 0.3, ...OPEN(16, 29, 2), 'bell~': 0.04, 'lappet*': [-0.2, 0, 0.2], ...flare(0.4, 0.2), glow: 0.5 }, 'out'], [0.44, { up: 0.3, ...OPEN(14, 29, 4), 'bell~': 0.2, ...flare(0.5, 0), glow: 0.4 }, 'io'], [1.1, null, 'io'],
    ],
  },
  // One for each of you. She asks nobody whether they want it.
  benediction: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.8, { head: [0.44, 0, 0], ...OPEN(1.5, 30, 9), up: -0.1 }, 'io'], [-0.34, { up: 0.2, head: [-0.1, 0, 0], 'handL>': [5, 29, 8.4], 'handR>': [-6.6, 48, 7], glow: 0.7, 'bell~': 0.08 }, 'io'],
      [0, { up: 0.1, pitch: 0.14, head: [0.14, 0, 0], 'handL>': [5, 29, 8.4], 'handR>': [-5, 36, 15], glow: 1.1, 'bell~': 0.14 }, 'in'],
      [0.22, { up: 0.1, pitch: 0.1, head: [0.1, -0.3, 0], 'handL>': [5, 29, 8.4], 'handR>': [-10, 38, 12], glow: 0.9 }, 'io'], [0.5, { up: 0.1, pitch: 0.1, head: [0.1, 0.3, 0], 'handL>': [5, 29, 8.4], 'handR>': [0, 38, 15], glow: 0.7 }, 'io'], [1.1, null, 'io'],
    ],
  },
  // Come here, child.
  undertow: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.6, { fwd: 0.3, pitch: 0.16, ...OPEN(15, 33, 10), head: [-0.1, 0, 0.2], 'sleeve*': [-0.3, 0, 0], ...flare(0.3, 0) }, 'io'], [-0.2, { fwd: 0.44, pitch: 0.22, ...OPEN(13, 33, 13), head: [-0.14, 0, 0.24], 'sleeve*': [-0.5, 0, 0], ...flare(0.4, 0.1), glow: 0.6, 'bell~': 0.2 }, 'out'],
      [0.04, { fwd: -0.34, pitch: -0.24, ...OPEN(4, 30, 8), head: [0.2, 0, 0], 'sleeve*': [0.5, 0, 0], ...Object.fromEntries(THREADS.map((_, i) => [`t${i}a`, [-0.9, 0, 0]])), glow: 1.1, 'bell~': -0.24, veil1: [0.2, 0, 0] }, 'in'],
      [0.5, { fwd: -0.4, pitch: -0.2, ...OPEN(2.4, 30, 7.4), head: [0.3, 0, 0], 'sleeve*': [0.3, 0, 0], ...Object.fromEntries(THREADS.map((_, i) => [`t${i}a`, [-0.7, 0, 0]])), glow: 0.6, 'bell~': 0.04 }, 'io'], [1.15, null, 'io'],
    ],
  },
};
const habits = [
  // So many, and a bead for every one.
  ['tells', [[0.3, null], [0.9, { head: [0.3, 0.1, 0.06], 'handL>': [2, 28.4, 8.4], 'handR>': [-1.6, 30.6, 8.6], beads: [-0.2, 0, 0] }, 'io'], ...[1.3, 1.7, 2.1, 2.5].map((t, i) => [t, { head: [0.3 + 0.05 * (i % 2), 0.1, 0.06], 'handL>': [2, 28.4 - (i % 2), 8.4], 'handR>': [-1.6, 30.6 - ((i + 1) % 2) * 1.4, 8.6], beads: [-0.2, 0, 0.1 * (i % 2 ? 1 : -1)], glow: 0.15 * (i % 2) }, 'io']), [3.2, null, 'io']]],
  ['sings', [[0.3, null], [1, { head: [-0.34, 0, 0.16], ...OPEN(7, 32, 9), side: 0.1, 'bell~': 0.1, glow: 0.3 }, 'io'], [1.9, { head: [-0.34, 0, -0.16], ...OPEN(8, 34, 9), side: -0.1, 'bell~': -0.04, glow: 0.2 }, 'io'], [2.6, { head: [-0.3, 0, 0], ...OPEN(9, 35, 8), 'bell~': 0.12, glow: 0.4, up: 0.1 }, 'io'], [3.4, null, 'io']]],
  // Somebody, once, taught her to curtsey.
  ['curtseys', [[0.3, null], [1, { up: -0.3, pitch: 0.16, head: [0.3, 0, 0], ...OPEN(11, 23, 4), ...flare(0.5, 0.1), 'sleeve*': [0, 0, 0.2] }, 'io'], [1.6, { up: -0.34, pitch: 0.2, head: [0.34, 0, 0], ...OPEN(11, 23, 4), ...flare(0.56, 0.1), 'sleeve*': [0, 0, 0.2] }], [2.6, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 2, joints, pieces, paint, bounds: [-20, 20, -1, 60, -24, 22],
  chains: [
    { joints: ['veil1', 'veil2', 'veil3'], sway: 0.07, lift: 0.1, rate: 1.1, lag: 0.8, trail: -0.3, stiff: 30, weight: 0.4, jolt: 0.6 }, { joints: ['robe1', 'robe2'], sway: 0.05, lift: 0.04, trail: -0.16, stiff: 40, weight: 0.5 },
    { joints: ['lappetL'], sway: 0.06, lift: 0.06, weight: 0.5, trail: 0.1 }, { joints: ['lappetR'], sway: 0.06, lift: 0.06, weight: 0.5, trail: 0.1 }, { joints: ['sleeveL'], axis: 'z', sway: 0.06, weight: 0.3, trail: -0.2 }, { joints: ['sleeveR'], axis: 'z', sway: 0.06, weight: 0.3, trail: -0.2 }, { joints: ['beads'], sway: 0.06, weight: 0.8 },
    ...THREADS.map((_, i) => ({ joints: [`t${i}a`, `t${i}b`, `t${i}c`], axis: 'z', sway: 0.13, lift: 0.2, rate: 1.2 + 0.13 * (i % 3), lag: 0.9, trail: -0.3, stiff: 30, damp: 5, jolt: 0.8 })),
  ],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', pole: [1, -0.7, -0.3] }],
  neck: [['head', 0.6]],
  gait: { hover: 0.26, drift: 0.07, lean: 1.6, pace: 0.4 },
  stand: { head: [0.02, 0, 0], 'hand*>': [1.5, 30, 11.4] }, hunt: { pitch: 0.06, head: [-0.1, 0, 0], 'hand*>': [7, 30.6, 10], ...flare(0.14, 0.06) },
  moves, habits,
  /** The bell swells and shuts, all the time, and she goes along by it. */
  tick(m, dt, k) {
    const beat = k.dead ? 0 : sin(k.t * (1.7 + 1.4 * k.pace));
    k.p.dome.scale.set(1 + 0.05 * beat, (1 - 0.07 * beat) * (k.dead ? 1 - 0.62 * ramp(0.7, 1.9, k.u) : 1), 1 + 0.05 * beat);
    for (let i = 0; i < 8; i++) clears(m, 0.05, [[`t${i}c`, [0, -6.4, 0], 0]]);
    clears(m, 0.05, [['veil3', [0, -12, -3], 12], ['veil3', [9, -12, -1], 12], ['veil3', [-9, -12, -1], 12], ['sleeveL', [0, -12, 0], 0], ['sleeveR', [0, -12, 0], 0]]);
  },
  light: { dead: 0.9 },
  dies: {
    gone: 2.9, falls: 1,
    rows: [
      [0, null], [0.4, { up: 0.5, head: [-0.6, 0, 0], ...OPEN(13, 42, 2), 'bell~': 0.3, ...flare(0.6, 0.2), veil1: [0.4, 0, 0], glow: 1.2 }, 'out'], [0.8, { up: 0.44, head: [-0.5, 0.2, 0], ...OPEN(14, 40, 2), 'bell~': -0.1, ...flare(0.2, 0), glow: 0.5 }, 'io'],
      [1.5, { up: -1.1, pitch: 0.34, head: [0.6, 0.3, 0.2], ...OPEN(8, 25, 9), 'bell~': 0.1, ...flare(1.4, 0), veil1: [-0.5, 0, 0], veil2: [-0.2, 0, 0], glow: 0.1 }, 'in'],
      [2, { up: -1.16, pitch: 0.7, roll: 0.3, head: [0.6, 0.3, 0.3], ...OPEN(4, 25, 11), 'bell~': 0.16, ...flare(1.5, 0), veil1: [-0.7, 0, 0], veil2: [-0.24, 0, 0], glow: -0.3 }, 'io'], [2.9, { up: -1.16, pitch: 0.74, roll: 0.34, head: [0.64, 0.3, 0.3], ...OPEN(4, 25, 11), 'bell~': 0.2, ...flare(1.5, 0), veil1: [-0.7, 0, 0], veil2: [-0.24, 0, 0], glow: -0.7 }, 'io'],
    ],
    balls: [['body', 0, 2, 0, 4], ['robe1', 0, -2, 0, 4.6], ['head', 0, 3, 1, 3.4], ['handL', 0, 0, 0, 1], ['handR', 0, 0, 0, 1], ['robe2', 0, -3, 0, 3]],
    then(m, u, { fl }) { if (u > 0.3 && !fl.rings) { fl.rings = true; for (const [n, hz] of [523, 466, 392, 311].entries()) later(m.game, n * 0.3, () => tone(m.game, hz, 1, 'sine', 0.08, -10)); } },
  },
  strikers: [['t0b', 'claw'], ['t4b', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const V = new Vector3();
const heart = (m) => m.model.parts.bell.localToWorld(V.set(0, 0.3, 0)).clone();
export default puppetBoss('sisterveil', SPEC, {
  look: L, rageText: 'Pray louder!', height: 3.1, flare: [0.5, 0.3, 0.7],
  tones: { stingingtrain: [392, 0.8, 'triangle'], thinthreads: [330, 1, 'sine'], pulse: [110, 1, 'sine'], benediction: [523, 1.1, 'sine'], undertow: [196, 1, 'sine'] },
  live(m, i) {
    rise(m, L, m.model.parts.robe2.localToWorld(V.set(0, 0, 0)).clone(), { rate: 5, r: 0.9, up: -0.4, size: 0.06, g: 0.3 });
    if (i.wind === 'pulse') gather(m, L, heart(m), { rate: 40, r: 4 });
    if (i.wind === 'benediction') gather(m, LIT, m.model.parts.handR.localToWorld(V.set(0, 0.2, 0)).clone(), { rate: 26, r: 1.8 });
    if (i.wind === 'thinthreads' && i.at > -0.5) rise(m, L, i.point(0, 0.05), { rate: 40, r: 3, up: 1.2, size: 0.09, key: 'roots' });
    if (i.wind === 'undertow' && i.at > -0.7) gather(m, SEA, i.point(0.6, 1.2), { rate: 40, r: 5, size: 0.12 });
  },
  strikes: {
    stingingtrain(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 8; n++) later(g, n * 0.04, () => {
        const a = yaw - n * TAU / 8;
        g.vfx.slashArc(x, y + 0.9, z, a, { radius: s.r - 0.5, thick: 1, sweep: 1.1, color: n % 2 ? L.hue : L.deep, life: 0.3 });
        boom(g, L, x + sin(a) * s.r * 0.7, y, z + cos(a) * s.r * 0.7, 2, { k: 0.5, light: 1 });
        sfx(880 - n * 50, 0.14, 'triangle', 0.05, -200);
      });
      ringOf(g, L, x, y, z, 1.4, s.r, { secs: 0.2, n: 8, k: 0.3, heave: false });
      shake(0.35);
    },
    thinthreads(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.02 * (n % 5), () => {
        lane(g, L, x, y, z, a, 1, s.l, s.w, { secs: 0.24, k: 0.4, tear: false });
        beam(g, n % 2 ? L : LIT, { x: x + sin(a) * 1.5, y: y + 0.5, z: z + cos(a) * 1.5 }, { x: x + sin(a) * s.l, y: y + 0.15, z: z + cos(a) * s.l }, 0.3, 0.6);
      }));
      sfx(1400, 0.5, 'triangle', 0.08, -1100);
      sfx(220, 0.6, 'sine', 0.12, 160);
      shake(0.4);
    },
    pulse(m, { g, s, x, y, z, sfx, shake }) {
      [L, LIT, L].forEach((K, n) => later(g, n * 0.08, () => ringOf(g, K, x, y, z, s.r0, s.r, { secs: 0.26, n: 9, k: 0.35, heave: !n })));
      g.vfx.ring(x, y + 4.6, z, { color: L.hi, r0: 1, r1: 5, life: 0.4, thick: 0.3 });
      thud(g, 48, 120, 0.24);
      sfx(147, 0.8, 'sine', 0.2, -60);
      shake(0.6);
    },
    benediction(m, { g, marks, y, sfx, shake }) {
      const h = m.model.parts.handR.localToWorld(V.set(0, 0.2, 0)).clone();
      marks.forEach((q, n) => later(g, 0.05 * n, () => {
        beam(g, LIT, h, { x: q.x, y: y + 0.6, z: q.z }, 0.3, 0.3);
        g.vfx.prism(q.x, y, q.z, { color: L.hue, core: L.hi, w: q.r * 0.7, h: 9, rise: 0.06, hold: 0.16, fall: 0.5, taper: 0.8, alpha: 0.6, kind: 'light' });
        boom(g, n % 2 ? LIT : L, q.x, y, q.z, q.r, { k: 0.8, light: 2 });
        sfx([523, 659, 784, 988, 1175][n % 5], 0.7, 'sine', 0.1, -8);
      }));
      shake(0.4);
    },
    undertow(m, { g, s, x, y, z, lines, sfx, shake }) {
      // It all comes her way.
      lines.forEach((a, n) => { const [ex, ez] = [x + sin(a) * s.l, z + cos(a) * s.l]; later(g, 0.03 * n, () => lane(g, SEA, ex, y, ez, a + PI, 0, s.l - 1, s.w, { secs: 0.34, k: 0.5, tear: false })); });
      g.vfx.ring(x, y + 0.2, z, { color: SEA.hi, r0: s.l * 0.7, r1: 1, life: 0.5, thick: 0.16 });
      later(g, 0.34, () => { boom(g, L, x + sin(lines[1]) * 2, y, z + cos(lines[1]) * 2, 3, { k: 0.7 }); scatter(g, x, y + 1, z, SEA.chips, 14, 4, 0.13, 0.9, 6, 4); });
      sfx(130, 0.8, 'sawtooth', 0.12, 180);
      chime(g, 392, 0.07, 3);
      shake(0.45);
    },
  },
});
