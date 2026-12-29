import { carveForm, ell, hoop, horn, joinForms, lathe, loft, pair, path, toneAt } from '../giantForm.js';
import { cut, lit, metal, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * The Candle Crawler of Castle Sangrave, carved in pieces: a black spider that wears a silver candlestick as a hermit crab wears a shell. Its
 * back end is up inside the foot of it, and the wax of a great many dinners has run down over the pair of them, so that its two red eyes look
 * out from under a fringe of it. The branches of the stick are on hinges, and so is the tall candle in the middle; garnets hang from the pans;
 * and on its belly, where nobody sees it until it rears, is the seal of the house in red wax, because it is house property.
 *
 * One unit is 0.05 m; +z is the way it faces, and x above 0 is its left. A leg is three bones, each carved out along +x with its back up.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const CANDLE_U = 0.05;
const K = 2;
const FINE = 2.5;
const H = { hard: true };
const fract = (v) => v - floor(v);

/** Where the pieces hang, in units: over the ground for the body, and from what each hangs on for the rest. */
export const CANDLE = {
  body: [0, 9.6, 0], head: [0, -0.9, 9.4], stick: [0, 4.4, 0],
  lids: [0, 0.7, 3], fang: [1.7, -1.9, 2.8], palp: [3.4, -1.2, 2.6],
  /** Its two branches, by the hinge of each; how far out along one its pan is, and how high; and the foot of the tall candle. */
  arm: [1.1, 6.2, 0], pan: [9.6, 4.4], tall: [0, 15.4, 0],
  /** How tall each candle still is, from its foot to its wick: the one in the middle, its left, its right. */
  wax: [8, 5.8, 2.8],
  /** Its legs, from the front: where each comes out from under the dish, and where it stands. */
  hips: [[5, -3.2, 6.8], [7.6, -3.4, 2.7], [7.6, -3.4, -2.6], [5.2, -3.2, -6.8]], feet: [[11.6, 17.4], [20.4, 7.6], [20.6, -6], [13.6, -17]],
  femur: 9.8, tibia: 12, claw: 9.4,
  /** Where the garnets hang, on the stick and on a branch of it. */
  drops: { stick: [[0, 14.1, 3.4], [2.9, 14.1, -1.7], [-2.9, 14.1, -1.7]], arm: [[12.5, 5.7, 0.3], [8.2, 5.7, 2.6], [8.2, 5.7, -2.5]] },
  /** The longest of what has run down over the rim of it, and the seal. */
  low: -4.9, seal: [0, -4.6, -3.4],
};

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SILVER = [0x161a26, 0x363d50, 0x646e88, 0x98a2ba, 0xc8d0e0, 0xf6f9ff];
const WAX = [0x665024, 0x9c7c42, 0xd0ae70, 0xf0d8a2, 0xfff0ca];
const WARM = [0xb8742c, 0xe09a48, 0xf6c070, 0xffdc9c, 0xfff0c8];
const BLACK = [0x0a0810, 0x181420, 0x2a2436, 0x443b56, 0x75698e];
const SEAL = [0x3e0610, 0x6e0c1a, 0xa01626, 0xd02c3a, 0xf0585c];
const GARNET = [0x4a0412, 0x8c0a20, 0xd01c34, 0xff6a70];
const silver = (q, more = 0) => metal(SILVER, q, more);
const wax = (q, more = 0) => toneAt(WAX, lit(q, more, { base: 0.58, top: 0.24, front: 0.08, fold: 0.38, mottle: 0.05, size: 3 }));
/** Near its flame wax has the light in it. */
const warm = (q, more = 0) => toneAt(WARM, lit(q, more, { base: 0.62, top: 0.2, front: 0.06, fold: 0.3, mottle: 0.04, size: 3 }));
const black = (q, more = 0) => toneAt(BLACK, lit(q, more, { base: 0.36, top: 0.4, front: 0.14, fold: 0.3, mottle: 0.08, size: 2.4 }));
const stuff = (q, more = 0) => {
  switch (q.tag) {
    case 'silver': return silver(q, more);
    case 'bright': return silver(q, 0.16 + more);
    case 'wax': return wax(q, more);
    case 'wick': return 0x17110e;
    default: return black(q, more);
  }
};
const plain = (q) => (q.d > 0 ? 0 : stuff(q));
/** As `lathe`, but written from the foot of it up. */
const turned = (tag, [x, y, z], rows, o) => { const top = rows.at(-1)[0]; return lathe(tag, [x, y + top, z], rows.map(([t, r]) => [top - t, r]).reverse(), 'y', o); };

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const RIM = 10.6;
/** What has run down over the rim: how far round (0 is the front, and above it its left), how low, how thick. None of it is where a leg goes. */
const RUNS = [
  [0.86, -4, 1.05], [0.98, -1.4, 0.8], [1.48, -4.6, 1.1], [1.66, -2.4, 0.85], [2.14, -3.6, 1], [2.72, CANDLE.low, 1.15], [2.96, -2.8, 0.9],
  [3.36, -4.2, 1], [3.9, -1.8, 0.85], [4.14, -4.6, 1.1], [4.66, -3.2, 0.95], [4.86, -1.2, 0.8], [5.4, -4, 1.1], [5.62, -1.7, 0.8],
];
const run = ([a, low, r]) => {
  const at = (out, y) => [out * sin(a), y, out * cos(a)];
  return [path('wax', [at(7.4, 4.2), at(9.8, 3.2), at(11.4, 1.6), at(11.6, min(0.4, low + 2)), at(11.4, low + 0.6)], r * 1.25, r * 0.72), ell('wax', at(11.4, low + 1), [r * 1.02, r * 1.5, r * 1.02])];
};
const body = () => ({
  K, box: [-13.4, 13.4, -6.6, 8.2, -13.4, 13.4], core: BLACK[0], blend: 1.5,
  shapes: [
    // The beast itself, as much of it as is out.
    ell('black', [0, -1.6, 3], [6.6, 3, 7]), ell('black', [0, -1.2, -4.4], [6.8, 3.9, 6.6]),
    ...CANDLE.hips.map(([x, y, z]) => pair(ell('black', [x * 0.9, y + 0.5, z * 0.9], [2.1, 1.9, 2.1]))),
    // The seal of the house: a splash of red wax, and what was pressed into it.
    worked(ell('seal', [CANDLE.seal[0], CANDLE.seal[1], CANDLE.seal[2]], [4, 1.1, 4], H), (x, y, z) => 0.5 * sin(atan2(x, z - CANDLE.seal[2]) * 5 + 1)),
    // The foot of the candlestick, beaten into lobes.
    worked(turned('silver', [0, -0.4, 0], [[0, 8.6], [0.8, 9.8], [1.7, 10.6], [2.5, 10], [3.4, 7.8], [4, 6]]), (x, y, z) => 0.28 * cos(atan2(x, z) * 20)),
    hoop('bright', [0, 1.5, 0], RIM + 0.2, 0.62),
    // The wax that has gone over it.
    ell('wax', [0, 3.1, 0], [9.6, 1.7, 9.6]), ell('wax', [0.3, 4, -0.2], [6.6, 2.3, 6.4]), ell('wax', [0, 5, 0], [4.2, 2, 4.2]),
    ell('wax', [-4, 3.8, 4.6], [3.6, 1.5, 3]), ell('wax', [5, 3.6, -3.8], [3.4, 1.6, 3.4]),
    ...RUNS.flatMap(run),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'seal') {
      const [u, v] = [x - CANDLE.seal[0], z - CANDLE.seal[2]];
      const r = hypot(u, v);
      // A ring, and in it a rose with five petals.
      if (q.ny < -0.3 && r < 3) return SEAL[r > 2.4 ? 1 : r < 0.6 ? 4 : r < 1.5 + 0.7 * abs(cos(atan2(u, v) * 2.5)) ? 3 : 1];
      return toneAt(SEAL, lit(q, 0.05));
    }
    if (tag === 'silver' && q.ny > -0.2) return SILVER[fract((atan2(x, z) / TAU) * 20 + 0.25) < 0.5 ? 4 : 2];
    if (tag === 'wax') {
      // What ran last is the palest; and the light of the candles comes down on the top of it.
      const r = hypot(x, z);
      if (y > 4.4 && r < 7.4) return warm(q, 0.12 - 0.05 * r + 0.1 * (y - 4.4));
      return wax(q, y < -2 ? -0.1 : 0.06 * sin(atan2(x, z) * 9 + y * 0.5));
    }
    // A gloss along its sides, and a red line where its plates meet.
    if (tag === 'black' && abs(z - 0.2) < 0.32 && y < -2) return SEAL[1];
    return stuff(q);
  },
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

/** Its eyes: the two it looks at you with, and two more. */
const EYE = [2.15, 0.7, 2.9];
const MORE = [[4.3, 0.5, 1.5, 0.8]];
const head = () => ({
  K: FINE, box: [-6.4, 6.4, -5, 6.6, -4.4, 6.2], core: BLACK[0], blend: 0.9,
  shapes: [
    ell('black', [0, 0, 0], [4.7, 3.4, 4]), ell('black', [0, -1.2, 2], [3.2, 2.2, 2.4]),
    pair(ell('socket', EYE, [1.85, 1.75, 1.3], H)), pair(ell('eye', [EYE[0], EYE[1], EYE[2] + 0.75], [1.5, 1.45, 1.15], H)),
    ...MORE.map(([x, y, z, r]) => pair(ell('eye', [x, y, z + 0.2], r, H))),
    // What has run down over its brow, and to either side of its face.
    ell('wax', [0, 3.6, -1.6], [4.8, 1.9, 3.4]), path('wax', [[-3.8, 3.7, 0.2], [0, 4.2, 1.4], [3.8, 3.7, 0.2]], 1, 1),
    ...[[-5, 2.4, 0.4, -3.6, 0.95], [4.9, 2.6, 0.2, -1.4, 0.85], [0, 3.6, 2.6, 1.1, 0.62], [-2.9, 3.6, 2.2, 2.2, 0.6]].flatMap(([x, y, z, low, r]) => [path('wax', [[x * 0.8, y + 1, z - 0.8], [x, y, z], [x, low + 0.6, z + 0.35]], r * 1.15, r * 0.75), ell('wax', [x, low + 0.7, z + 0.35], [r, r * 1.35, r])]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'socket') return BLACK[0];
    if (tag === 'eye') {
      const [u, v] = [abs(x) - EYE[0], y - EYE[1]];
      const r = hypot(u, v);
      if (z < 2.9 || r > 1.7) return (q.ny > 0.35 ? 0xff5a4a : 0xb01020) | GLOW;
      return (r < 0.55 ? 0xffe6b0 : r < 1 ? 0xff6a48 : 0xd01424) | GLOW;
    }
    if (tag === 'wax') return wax(q, y < 0 ? -0.05 : 0.04);
    return stuff(q);
  },
});
/** Two lids of wax over the two it looks with: at nothing they are half down. */
const lids = () => ({
  K: FINE, box: [-4.8, 4.8, -0.4, 3, -2.4, 3.2], core: WAX[1],
  shapes: [pair(cut(ell('wax', [EYE[0], 0, 0.55], [2.15, 2.1, 1.95], H), (x, y, z) => max(0.1 - y, 1.62 - hypot(x - EYE[0], y, z - 0.55), -z - 1.2)))],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.7 ? WAX[4] : wax(q, 0.02)),
});
/** A fang, folded down before its mouth. */
const fang = () => ({
  K: FINE, box: [-2.4, 1.8, -6.6, 1.8, -1.8, 4], core: BLACK[0], blend: 0.8,
  shapes: [ell('black', [0, 0, 0], [1.4, 1.4, 1.4]), path('black', [[0, 0, 0], [0.1, -0.6, 1.4], [0, -1.7, 1.9]], 1.35, 1.1), hoop('bright', [0, -2, 1.9], 0.92, 0.4), path('silver', [[0, -2.1, 1.9], [-0.1, -3.8, 2], [-0.7, -5.8, 0.9]], 0.88, 0.24, { hard: true, pow: 1.4 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? SILVER[q.nz > 0.2 || q.y < -4.4 ? 5 : 3] : stuff(q)),
});
/** What it feels its way with, and wipes its mouth: at the end of each is a hook of silver. */
const palp = () => ({
  K: FINE, box: [-1.2, 3.8, -5.4, 2.4, -1.2, 7.4], core: BLACK[0], blend: 0.5,
  shapes: [ell('black', [0, 0, 0], 0.95), path('black', [[0, 0, 0], [1.5, 1, 2.4], [2.3, -0.2, 4.8]], 0.85, 0.7), ell('black', [2.3, -0.2, 4.8], 0.85), path('black', [[2.3, -0.2, 4.8], [2.4, -2, 5.6]], 0.62, 0.5), path('bright', [[2.4, -2, 5.6], [2.1, -3.6, 5.8], [1.4, -4.6, 5]], 0.48, 0.24, H)],
  paint: plain,
});

/* ------------------------------------------------------------ the candlestick ------------------------------------------------------------ */

/** A candle that has burnt for a long while, `h` from its foot to its wick, `r` thick: `runs` of it down the side, [how far round, how low]. */
const candle = ([x, y, z], h, r, runs) => [
  loft('wax', 'y', [[y - 0.4, x, z, r * 1.24, r * 1.24, r * 1.24], [y + min(1.2, h * 0.3), x, z, r * 1.04, r * 1.04, r * 1.04], [y + h - 1.5, x, z, r, r, r], [y + h - 0.7, x, z, r * 0.78, r * 0.8, r * 0.8]]),
  ...runs.map(([a, low, k = 0.55]) => path('wax', [[x + r * 0.7 * sin(a), y + h - 0.9, z + r * 0.7 * cos(a)], [x + r * 1.08 * sin(a), y + h - 1.9, z + r * 1.08 * cos(a)], [x + r * 1.14 * sin(a), y + low, z + r * 1.14 * cos(a)]], k, k * 1.3)),
  path('wick', [[x, y + h - 1.2, z], [x, y + h + 0.1, z]], 0.36, 0.3, H),
];
/** A pan with a scalloped edge, from its foot up. */
const pan = ([x, y, z], r) => worked(turned('silver', [x, y, z], [[0, 0.9], [0.7, 1.5], [1.2, r * 0.8], [1.8, r], [2.3, r * 0.98], [2.4, r * 0.55], [3.3, r * 0.56]]), (u, v, w) => (v > y + 0.9 && v < y + 2.5 ? 0.24 * cos(atan2(u - x, w - z) * 9) : 0));
/** What has run off a candle, over the edge of its pan. */
const spilt = ([x, y, z], r, runs) => [ell('wax', [x, y + 2.3, z], [r * 0.76, 0.6, r * 0.76]), ...runs.flatMap(([a, low]) => {
  const at = (out, v) => [x + out * sin(a), y + v, z + out * cos(a)];
  return [path('wax', [at(r * 0.6, 2.7), at(r + 0.1, 2.2), at(r + 0.4, 1), at(r + 0.3, low + 0.4)], 0.8, 0.5), ell('wax', at(r + 0.3, low + 0.5), [0.7, 1, 0.7])];
})];
/** Bright where it is thin, and dark in the turnings. */
const turnedC = (q, r) => (q.crease > 0.35 ? SILVER[1] : q.nx + q.nz * 0.4 > 0.72 ? SILVER[5] : silver(q, r > 2.2 ? 0.2 : 0.1));
/** The light of its own flame, in the top of a candle. */
const candleC = (top) => (q) => {
  if (q.d > 0) return 0;
  if (q.tag !== 'wax') return stuff(q);
  const down = top - q.y;
  return down < 1.4 ? WARM[q.ny > 0.5 ? 4 : 3] : down < 3 ? warm(q, 0.12 - down * 0.06) : wax(q, 0.04);
};
const stick = () => ({
  K, box: [-5.4, 5.4, -1.4, 18, -5.4, 5.4], core: SILVER[1], blend: 0.9,
  shapes: [
    turned('silver', [0, -1.2, 0], [[0, 4.6], [1.4, 4.4], [2.2, 3.4], [3, 1.8], [4.2, 1.4], [5.4, 1.5], [6.2, 2.7], [7.4, 3.1], [8.4, 2.6], [9.2, 1.4], [10.4, 1.1], [11.6, 1.3], [12.2, 2], [12.9, 2.1], [13.6, 1.3], [14.6, 1.1]]),
    hoop('bright', [0, 6.2, 0], 3.2, 0.42),
    // Leaves up the stem of it.
    ...[0, 1, 2, 3].flatMap((i) => { const a = (i / 4 + 0.125) * TAU; const at = (r, y) => [r * sin(a), y, r * cos(a)]; return [path('leaf', [at(1.1, 8.4), at(1.7, 9.8), at(2.5, 10.7), at(3.1, 10.1)], 0.7, 0.34, H), path('leaf', [at(1.6, 1.8), at(2.2, 3.4), at(3.4, 4), at(4.2, 3.4)], 0.74, 0.36, H)]; }),
    pan([0, 13.1, 0], 3.6), ...spilt([0, 13.1, 0], 3.6, [[0.95, -1.2], [2.6, -2.6], [4.3, 0.2]]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'silver') return turnedC(q, hypot(q.x, q.z));
    if (q.tag === 'leaf') return SILVER[q.ny > 0.1 ? 5 : 3];
    return stuff(q);
  },
});
/** A branch, from its hinge out to its left; the other is the same thing the other way about, but for its candle. */
const arm = (s, h, runs, falls) => () => {
  const [px, py] = CANDLE.pan;
  const at = ([x, y, z]) => [s * x, y, z];
  const foot = at([px, py, 0]);
  const wick = py + 2.6 + h;
  return {
    K, box: [min(-1.6, s * 14.2), max(1.6, s * 14.2), -5.6, wick + 1, -4.6, 4.6], core: SILVER[1], blend: 0.8,
    shapes: [
      ell('bright', [0, 0, 0], [1.4, 1.5, 1.5], H),
      // It goes down and out and up; a tendril goes back over it, and there is a leaf where they part.
      path('silver', [[0, 0, 0], [2.4, -2.8, 0], [5.8, -3.4, 0], [8.8, -1, 0], [px, py + 0.4, 0]].map(at), 1.15, 0.9, H),
      path('silver', [[3, -2.8, 0], [3.2, 0.8, 0], [5, 2.6, 0], [6.9, 1.6, 0], [6.7, -0.2, 0], [5.2, 0, 0]].map(at), 0.72, 0.42, H), ell('bright', at([5.3, 0.4, 0]), 0.75, H),
      path('leaf', [[5.4, -3.6, 0], [7.6, -4.6, 0], [10, -4, 0], [10.8, -2.6, 0]].map(at), 0.85, 0.3, H), pair3(path('leaf', [[2, -2.2, 0.5], [3.4, -3.9, 1.4], [5, -4.4, 1.6]].map(at), 0.66, 0.3, H)),
      pan(foot, 3.1), ...spilt(foot, 3.1, falls), ...candle([foot[0], py + 2.6, 0], h, 1.55, runs),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? turnedC(q, 1) : q.tag === 'leaf' ? SILVER[q.ny > 0 ? 5 : 3] : q.tag === 'wax' && q.y < py + 2.8 ? wax(q, 0.02) : candleC(wick)(q)),
  };
};
const pair3 = (s) => ({ ...s, d: (x, y, z) => s.d(x, y, abs(z)) });
const tall = () => ({
  K, box: [-3, 3, -1, CANDLE.wax[0] + 1, -3, 3], core: WAX[1], blend: 0.8,
  shapes: candle([0, 0, 0], CANDLE.wax[0], 1.75, [[0.5, 3.4], [2, 5, 0.5], [3.1, 1.4, 0.62], [4.5, 4.2], [5.5, 2.2, 0.5]]),
  paint: candleC(CANDLE.wax[0]),
});
/** A garnet, on its ring, from where that hangs down. */
const drop = () => ({
  K: 2.8, box: [-1.4, 1.4, -4.8, 0.6, -1.4, 1.4], core: GARNET[0],
  shapes: [hoop('bright', [0, -0.2, 0], 0.42, 0.24, 'z'), path('bright', [[0, -0.6, 0], [0, -1.4, 0]], 0.3, 0.42, H), { tag: 'garnet', hard: true, d: (x, y, z) => { const r = max(abs(x) + abs(z) * 0.42, abs(z) + abs(x) * 0.42); return max(r - max(0, min((-1.1 - y) * 0.75, (y + 4.6) * 0.62)), abs(y + 2.9) - 1.8); } }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'garnet' ? (q.x + q.z > 0.2 && q.y > -3 ? GARNET[3] : GARNET[q.y > -2.2 ? 1 : 2]) : stuff(q)),
});

/* ------------------------------------------------------------ what burns ------------------------------------------------------------ */

/** From the wick up, by how high a place in it is: 0 to 1. */
const FLAME = [[0.08, 0x3a4ad0], [0.17, 0xc0501c], [0.27, 0xff8c24], [0.42, 0xffc84a], [0.74, 0xfff2b4], [0.86, 0xffd45c], [2, 0xff9c30]];
const flameC = (high) => (q) => (q.d > 0 ? 0 : FLAME.find(([to]) => q.y / 7.2 + high < to)[1] | GLOW);
/** The lower part of a flame, and the tongue of it, that has a hinge of its own. */
export const TONGUE = 3.2;
const flame = () => ({ K: FINE, skin: 3, box: [-2, 2, -0.6, 4.2, -2, 2], core: 0xffc84a | GLOW, shapes: [loft('flame', 'y', [[-0.2, 0, 0, 0.5, 0.5, 0.5], [0.7, 0, 0, 1.25, 1.25, 1.25], [1.7, 0, 0, 1.55, 1.55, 1.55], [2.8, 0, 0, 1.3, 1.3, 1.3], [3.9, 0, 0, 0.8, 0.8, 0.8]])], paint: flameC(0) });
const tongue = () => ({ K: FINE, skin: 3, box: [-1.6, 1.6, -0.6, 5, -1.6, 1.6], core: 0xffc84a | GLOW, shapes: [loft('flame', 'y', [[-0.4, 0, 0, 1.2, 1.2, 1.2], [0.6, 0, 0, 0.98, 0.98, 0.98], [1.9, 0, 0, 0.6, 0.6, 0.6], [3.4, 0, 0, 0.3, 0.3, 0.3], [4.2, 0, 0, 0.2, 0.2, 0.2]])], paint: flameC(TONGUE / 7.2) });
/** What goes up from a wick that has just been put out. */
const wisp = () => ({
  K, box: [-2.4, 2.4, -0.4, 13, -1.4, 1.4], core: 0x8a8494,
  shapes: [path('smoke', [[0, 0, 0], [0.5, 1.8, 0.1], [-0.4, 3.8, -0.1], [0.8, 6.2, 0.1], [-0.9, 8.8, 0], [0.7, 11.4, 0.2], [0.2, 12.4, 0]], 0.36, 0.72, H)],
  paint: (q) => (q.d > 0 ? 0 : [0x6e687a, 0x8c8698, 0xaca6b6][q.y < 4 ? 2 : q.y < 9 ? 1 : 0]),
});
/** A drop of wax on its way down, and what a candle leaves on the floor when it has been knocked over. */
const bead = () => ({ K: FINE, box: [-0.9, 0.9, -1.2, 1.6, -0.9, 0.9], core: WAX[2], shapes: [ell('wax', [0, -0.1, 0], [0.62, 0.72, 0.62], H), path('wax', [[0, 0, 0], [0, 1.3, 0]], 0.44, 0.16, H)], paint: (q) => (q.d > 0 ? 0 : WAX[q.ny > 0.2 ? 4 : 3]) });
const spill = () => ({
  K, box: [-8, 8, -0.2, 1, -7, 7], core: WAX[1], blend: 0.8,
  shapes: [[0, 0, 5, 4.2], [4.2, 1.6, 2.8, 2.4], [-3.8, 2.4, 2.9, 2.6], [-2.6, -3, 3, 2.7], [2.8, -3.4, 2.4, 2.4]].map(([x, z, a, b]) => ell('wax', [x, 0, z], [a, 0.62, b])).map((s) => cut(s, (x, y) => -y)),
  paint: (q) => (q.d > 0 ? 0 : wax(q, 0.08)),
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

const { femur: F, tibia: T, claw: C } = CANDLE;
const femur = () => ({
  K, box: [-1.8, F + 1.6, -1.8, 3, -1.8, 1.8], core: BLACK[0], blend: 0.6,
  shapes: [ell('black', [0, 0, 0], 1.55), path('black', [[0.2, 0, 0], [3.4, 0.5, 0], [F, 0, 0]], 1.35, 1), ell('black', [F, 0, 0], 1.3), horn('black', [F - 1.2, 0.8, 0], [0.4, 1, 0], 2, 0.6), hoop('bright', [F - 2.6, 0.12, 0], 1.12, 0.4, 'x')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'black' && q.x < 0.4 && q.ny > -0.4 ? SEAL[1] : stuff(q, q.tag === 'black' && q.ny > 0.7 ? 0.1 : 0)),
});
const tibia = () => ({
  K, box: [-1.6, T + 1.2, -1.6, 2.4, -1.6, 1.6], core: BLACK[0], blend: 0.4,
  // Bristles along the back of it.
  shapes: [path('black', [[0, 0, 0], [T * 0.45, 0.3, 0], [T, 0, 0]], 1.08, 0.72), ell('black', [T, 0, 0], 1), hoop('bright', [T - 1.5, 0, 0], 0.8, 0.36, 'x'), ...[2.4, 5, 7.6].map((x) => horn('black', [x, 0.7, 0], [0.7, 1, 0], 1.7, 0.42))],
  paint: (q) => (q.d > 0 ? 0 : stuff(q, q.tag === 'black' && q.ny > 0.7 ? 0.1 : 0)),
});
const claw = () => ({
  K, box: [-1.1, C + 0.6, -1.3, 1.3, -1.3, 1.3], core: BLACK[0],
  shapes: [path('black', [[0, 0, 0], [C * 0.62, 0.1, 0]], 0.82, 0.6, H), path('silver', [[C * 0.56, 0.1, 0], [C - 0.4, 0, 0]], 0.62, 0.26, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? SILVER[q.ny > 0 ? 5 : 3] : stuff(q, q.ny > 0.7 ? 0.1 : 0)),
});
/** What it has at the end of either front leg: a carving knife, that will have been the household's too. */
const knife = () => ({
  K, box: [-1.1, C + 0.8, -2, 2.4, -1.4, 1.4], core: SILVER[1],
  shapes: [
    path('black', [[0, 0, 0], [2.6, 0, 0]], 0.95, 0.85, H), hoop('bright', [2.7, 0, 0], 1.15, 0.5, 'x'),
    { tag: 'blade', hard: true, d(x, y, z) { const t = (x - 2.8) / (C + 0.2 - 2.8); if (t < 0) return 2.8 - x + 0.2; const top = 1.3 * min(1, (1 - t) * 3.2) + 0.1; return max(abs(z) - 0.42 + 0.2 * max(0, -y / 1.6), y - top, -1.5 * (1 - t * t) - 0.15 - y, x - C - 0.2); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'blade' ? SILVER[q.y < -0.35 ? 5 : q.y > 0.9 ? 2 : 4] : stuff(q)),
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const [, LEFT, RIGHT] = CANDLE.wax;
const PIECES = {
  body, head, lids, fangL: fang, palpL: palp, stick, armL: arm(1, LEFT, [[0.9, 2.2], [2.7, 3.6, 0.5], [4.4, 1]], [[2.3, -1.4]]), armR: arm(-1, RIGHT, [[0.3, 0.6, 0.6], [2.4, 0.4], [4.6, 0.8]], [[-0.8, -1.8], [-2.6, 0.2]]), tall,
  drop, flame, tongue, wisp, bead, spill, femur, tibia, claw, knife,
};
const TWINS = { fangL: 'fangR', palpL: 'palpR' };
let form = null;
export const candleCrawlerForm = () => (form ||= joinForms([], CANDLE_U, Object.entries(PIECES).map(([k, f]) => [k, () => carveForm(f()), ...(TWINS[k] ? [{ twin: TWINS[k] }] : [])])));
