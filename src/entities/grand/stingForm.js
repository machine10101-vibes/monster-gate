import * as THREE from 'three';
import { toonMaterial } from '../../engine/materials.js';
import { hash3 } from '../../engine/voxel.js';
import { instantiate } from '../beastKit.js';
import { GLOW } from '../piratePaint.js';
import { carveForm, ell, formKind, hoop, horn, path, shine, slab, toneAt, vnoise } from '../giantForm.js';
import { legRows, legsOf, shareLegs } from './manyLegs.js';

/**
 * Skathrix, the Midnight Sting: a scorpion as long as a wagon, that the elves put in the Orrery because the sky has one.
 * It is lapped in plates of chitin that go from black to blue at the edge, every joint of it banded in brass, and the
 * Scorpion's own stars are pricked down its back, one to a hole, with light behind them. Its pincers are shears. At the
 * end of its tail a violet star turns in a cage of brass, and the longest ray of the star is the sting. x above 0 is
 * its left.
 */
const S = 0.05;
const K = 2;
const { abs, max, min, hypot, sqrt } = Math;
const frac = (v) => v - Math.floor(v);

const CHITIN = [0x070a18, 0x0d132a, 0x151e42, 0x1f2d5c, 0x2f447e, 0x4a64a8, 0x7a98d2, 0xb6cdf2];
const BRASS = [0x4a2e10, 0x74491a, 0x9c6a26, 0xc48e38, 0xe0b25c, 0xf8dc98];
const STEEL = [0x1c2440, 0x36456c, 0x5d749e, 0x90a8d0, 0xc8daf4, 0xf4faff];
const GLASS = [0x2c0f56, 0x4e1f94, 0x7c3ed0, 0xa866f6, 0xcf9cff, 0xf0dcff];
const STAR = [0x7aaef0, 0xbcd8ff, 0xffffff];

const lit = (q, lift = 0, o) => shine(q, { base: 0.36 + lift, top: 0.24, front: 0.07, fold: 0.3, mottle: 0.12, size: 6, seed: 7, ...o });
const chitin = (q, lift = 0) => toneAt(CHITIN, min(0.99, lit(q, lift)));
const brass = (q, lift = 0) => toneAt(BRASS, lit(q, lift, { base: 0.5 + lift, top: 0.34, mottle: 0.08 }));
const steel = (q, lift = 0) => toneAt(STEEL, lit(q, lift, { base: 0.5 + lift, top: 0.3, mottle: 0.08 }));

function stuff(q) {
  switch (q.tag) {
    case 'brass': return brass(q);
    case 'steel': return steel(q);
    case 'dark': return CHITIN[0];
    case 'eye': return (q.ny + q.nz > 0.9 ? GLASS[5] : GLASS[4]) | GLOW;
    default: return chitin(q);
  }
}
const plain = (q) => (q.d > 0 ? 0 : stuff(q));

/* ------------------------------------------------------------ the sky on its back ------------------------------------------------------------ */

const seg = (u, v, a, b) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = max(0, min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)));
  return hypot(u - a[0] - dx * t, v - a[1] - dy * t);
};
/** Stars over (u, v): `at` lists [u, v, how big], `links` which are joined. 0 where there is none; the bright ones are ringed in brass. */
function pricked(u, v, { at, links = [] }) {
  for (const [a, b, r] of at) {
    const d = hypot(u - a, v - b);
    if (d < r) return (d < r * 0.6 ? STAR[2] : STAR[1]) | GLOW;
    if (r > 0.85 && d < r + 0.62) return BRASS[4];
  }
  for (const [a, b] of links) if (seg(u, v, at[a], at[b]) < 0.27) return STAR[0] | GLOW;
  return 0;
}
/** The Scorpion, from its three foremost stars back to the hook of its tail; the great red heart of it is violet here. */
const SCORPIUS = {
  at: [[7, -0.4, 0.95], [2.6, -1, 1.1], [-3.4, -0.2, 0.95], [1.4, -4.6, 0.8], [0.6, -7.2, 1.75], [-0.4, -10, 0.8], [-2, -13, 1.05], [-1.8, -15.8, 0.8], [-0.2, -18.2, 0.9], [2.8, -19, 0.8], [5.2, -17.4, 0.95], [6.2, -14.6, 0.75], [5.2, -12, 1.2]],
  links: [[0, 3], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12]],
};
/** One small star here and there. */
const speck = (u, v, seed, many = 0.2) => {
  const [a, b] = [Math.floor(u / 3), Math.floor(v / 3)];
  if (hash3(a, b, seed, 41) > many) return 0;
  const [x, y] = [(a + 0.25 + hash3(a, b, seed, 42) * 0.5) * 3, (b + 0.25 + hash3(a, b, seed, 43) * 0.5) * 3];
  return abs(u - x) < 0.3 && abs(v - y) < 0.3 ? STAR[1] | GLOW : 0;
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/**
 * The plated length of it, from `z1` back to `z0`: `n` rings, broad and low, each flaring by `lip` over the one behind.
 * `half(t)` and `up(t)` are how wide and how high it is, `t` along it. `lap(z)` is where a place is down its own plate.
 */
function rings(tag, [z1, z0], n, cy, half, up, down, lip) {
  const at = (z) => max(0, min(0.9999, (z1 - z) / (z1 - z0)));
  const lap = (z) => frac(at(z) * n);
  return {
    tag, hard: true, lap,
    d(x, y, z) {
      const t = at(z);
      const flare = lip * lap(z) ** 1.5;
      const [a, b] = [half(t) + flare, (y > cy ? up(t) : down) + flare * 0.8];
      const [u, v] = [x / a, (y - cy) / b];
      return max((sqrt(u * u + v * v) - 1) * min(a, b) * 0.92, z - z1, z0 - z);
    },
  };
}
const HALF = (t) => 9.6 + 3 * Math.sin(min(1, t * 1.5) * 1.6) - max(0, t - 0.4) * 9;
const UP = (t) => 5.6 + Math.sin(t * 2.6) * 1.1 - max(0, t - 0.6) * 3;
const [Z1, Z0] = [3, -21.4];

function shellPaint(q) {
  if (q.d > 0) return 0;
  if (q.tag === 'plate' && q.shape.lap) {
    const v = q.shape.lap(q.z);
    if (q.y < 9.4) return frac(q.z / 3.4) < 0.24 ? CHITIN[3] : CHITIN[1];
    if (v < 0.13) return CHITIN[0];
    if (q.ny > 0.3) {
      const s = pricked(q.x, q.z, SCORPIUS) || speck(q.x, q.z, 1, 0.12);
      if (s) return hypot(q.x - 0.6, q.z + 7.2) < 1.3 ? GLASS[5] | GLOW : s;
    }
    // Black down the middle, blue where it is worn thin at the edge.
    const flank = min(1, abs(q.x) / 11);
    return v > 0.93 ? CHITIN[5] : v > 0.84 ? CHITIN[4] : chitin(q, -0.08 + v * 0.12 + flank * 0.12);
  }
  if (q.tag === 'head') {
    if (q.y < 9.6) return CHITIN[1];
    if (q.ny > 0.35) {
      const s = speck(q.x, q.z, 3, 0.16);
      if (s) return s;
    }
    const edge = hypot(q.x / 10.6, (q.z - 7) / 11.6);
    return edge > 0.97 ? CHITIN[5] : chitin(q, edge > 0.86 ? 0.12 : 0);
  }
  return stuff(q);
}

function body() {
  const shapes = [
    rings('plate', [Z1, Z0], 7, 11.4, HALF, UP, 4.4, 1.5),
    ell('head', [0, 11.8, 7], [10.8, 6.4, 11.4], { hard: true }), ell('head', [5, 12, 15.2], [4.4, 4, 4.2], { hard: true }), ell('head', [-5, 12, 15.2], [4.4, 4, 4.2], { hard: true }),
    ell('head', [0, 17.4, 10], [3, 2, 3.6], { hard: true }), ell('dark', [0, 11, 18], [2.6, 2.2, 2.4], { hard: true }),
    ell('plate', [0, 12.2, -21.6], [4.9, 4.7, 3.2]), hoop('brass', [0, 12.3, -23], 4.5, 0.9, 'z'),
    // The collar where the head and the plates meet, and the rim round the shield.
    path('brass', [[11.3, 10.6, 1], [11.5, 10.4, 7], [9.8, 10.2, 13.4], [7.8, 10.2, 17.8], [4.4, 10.4, 19.2], [1.8, 11.4, 18.2]], 0.85, 0.7, { hard: true }), path('brass', [[-11.3, 10.6, 1], [-11.5, 10.4, 7], [-9.8, 10.2, 13.4], [-7.8, 10.2, 17.8], [-4.4, 10.4, 19.2], [-1.8, 11.4, 18.2]], 0.85, 0.7, { hard: true }),
  ];
  for (const s of [1, -1]) {
    // Two keels back over the shield from its brows, ending in points.
    shapes.push(path('brass', [[s * 4.6, 15.8, 17.6], [s * 5.8, 17.4, 12], [s * 6, 18, 6], [s * 5.4, 18.6, 1.4]], 0.72, 0.6, { hard: true }), horn('brass', [s * 5.5, 18.2, 2.6], [s * 0.2, 0.7, -1], 3.6, 0.95), horn('brass', [s * 6.4, 14.6, 17.6], [s * 0.5, 0.35, 1], 3.4, 1));
    shapes.push(ell('eye', [s * 1.9, 18.5, 11.6], 1.25, { hard: true }), hoop('brass', [s * 1.9, 18.3, 11.4], 1.35, 0.42, 'y'));
    for (let i = 0; i < 3; i++) shapes.push(ell('eye', [s * (5.6 + i * 1.3), 14.2 - i * 0.5, 18.8 - i * 1], 0.82 - i * 0.1, { hard: true }));
    for (let i = 0; i < 7; i++) {
      const z = Z1 + ((Z0 - Z1) / 7) * (i + 0.9);
      const w = HALF((i + 0.9) / 7) + 1.2;
      shapes.push(horn('brass', [s * w, 11.6, z], [s, 0.3, -0.9], 3.4 - i * 0.22, 1.05));
    }
  }
  return carveForm({ K, pivot: [0, 12, 0], box: [-17, 17, 5.6, 23, -27, 23], shapes, blend: 3, core: CHITIN[1], paint: shellPaint });
}

/** One of the two small shears it eats with. */
const fang = (s) => carveForm({
  K, pivot: [s * 2.5, 11, 17.6], box: [min(s * 0.4, s * 5.4), max(s * 0.4, s * 5.4), 7.6, 14, 16, 26], core: CHITIN[1], paint: plain,
  shapes: [ell('plate', [s * 2.6, 11.2, 19], [1.9, 2.1, 2.5]), hoop('brass', [s * 2.6, 11.2, 20.6], 1.4, 0.5, 'z'), horn('steel', [s * 3.2, 11, 20.8], [s * 0.1, -0.3, 1], 4.4, 0.85, [-s * 0.9, 0, 0]), horn('steel', [s * 1.9, 11, 20.8], [-s * 0.05, -0.3, 1], 3.6, 0.7)],
});

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

/** Each joint of the tail is carved lying straight back; a turn of 0 at every one of them is a tail flat out behind. */
const TAIL = 12.8;
const ROUND = [4.5, 4.3, 4.1, 3.9, 3.9];
const TAILSKY = [
  { at: [[0.6, -3.6, 0.9], [-1.4, -8, 0.72]], links: [[0, 1]] }, { at: [[-0.8, -4, 0.72], [1, -7.6, 0.95]], links: [[0, 1]] }, { at: [[0, -5.6, 1.1]] },
  { at: [[1.1, -3.8, 0.72], [-0.9, -6.6, 0.9]], links: [[0, 1]] }, { at: [[0, -4.4, 0.8], [0.6, -8, 0.95]], links: [[0, 1]] },
];
const tail = (i) => {
  const r = ROUND[i];
  const keel = (x, y) => path('keel', [[x * 0.62, y * 0.62, -1.6], [x * 0.8, y * 0.8, -6], [x * 0.74, y * 0.74, -TAIL + 0.8]], 0.95, 0.85, { hard: true });
  const shapes = [
    ell('dark', [0, 0, 0], r * 0.72, { hard: true }), path('plate', [[0, 0, -1.6], [0, 0.2, -6], [0, 0, -TAIL + 0.6]], r * 0.86, r),
    ...[1, -1].flatMap((x) => [1, -1].map((y) => keel(x * r, y * r))), hoop('brass', [0, 0, -TAIL + 0.7], r * 0.98, 0.95, 'z'), hoop('brass', [0, 0, -1.4], r * 0.86, 0.6, 'z'),
  ];
  for (const x of [1, -1]) {
    shapes.push(horn('brass', [x * r * 0.72, -r * 0.74, -TAIL + 2], [x * 0.3, -1, -0.3], 2.8, 1));
  }
  return carveForm({
    K, pivot: [0, 0, 0], box: [-7.4, 7.4, -8, 8.6, -TAIL - 2, 4.4], shapes, blend: 1.2, core: CHITIN[1],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'keel') return q.z < -7.6 ? CHITIN[6] : CHITIN[5];
      if (q.tag !== 'plate') return stuff(q);
      const v = -q.z / TAIL;
      const flat = max(abs(q.nx), abs(q.ny));
      if (flat > 0.7) {
        const s = pricked(abs(q.ny) > abs(q.nx) ? q.x : q.y, q.z, TAILSKY[i]);
        if (s) return s;
      }
      return v < 0.2 ? CHITIN[0] : chitin(q, v * 0.16 + (v > 0.82 ? 0.14 : -0.06));
    },
  });
};
/** The setting its star turns in, and the sting. */
const bulb = () => carveForm({
  K, pivot: [0, 0, 0], box: [-8, 8, -8, 9, -26, 4], core: BRASS[0],
  shapes: [
    ell('dark', [0, 0, 0], 2.7, { hard: true }), path('brass', [[0, 0, -0.4], [0, 0, -2.6]], 3.1, 3.7, { hard: true }), hoop('brass', [0, 0, -2.4], 3.5, 0.8, 'z'),
    hoop('brass', [0, 0, -7.6], 6, 0.72, 'x'), hoop('brass', [0, 0, -7.6], 6, 0.72, 'y'), hoop('brass', [0, 0, -13], 2.5, 0.85, 'z'),
    path('sting', [[0, -0.2, -12.6], [0, -0.7, -16], [0.1, 0.8, -20.4], [0.3, 4.4, -24.4]], 2.5, 0.34, { hard: true }),
  ],
  paint: (q) => {
    if (q.d > 0) return 0;
    if (q.tag !== 'sting') return stuff(q);
    // Black at its root, violet glass along its back, and at its point nothing but light.
    if (q.z < -22.2) return GLASS[5] | GLOW;
    if (q.z < -19.4) return GLASS[4] | GLOW;
    return q.nx * q.nx < 0.2 && q.ny > 0 ? GLASS[3] | GLOW : q.z < -16.4 ? GLASS[1] : CHITIN[2];
  },
});
/** The star itself: violet glass with something that moves in it, and eight rays. */
const star = () => {
  const rays = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return horn('ray', [Math.sin(a) * 3.8, Math.cos(a) * 3.8, 0], [Math.sin(a), Math.cos(a), 0], i % 2 ? 4.4 : 6.6, 1.25);
  });
  return carveForm({
    K, pivot: [0, 0, 0], box: [-11.4, 11.4, -11.4, 11.4, -6, 6], core: GLASS[3], shapes: [ell('glass', [0, 0, 0], 5.1, { hard: true }), ...rays],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'ray') return GLASS[hypot(q.x, q.y) > 7.6 ? 5 : 4] | GLOW;
      const swirl = vnoise(q.x * 0.34 + q.y * 0.2, q.y * 0.34 - q.x * 0.2, q.z * 0.4, 12);
      return GLASS[swirl > 0.66 ? 5 : swirl > 0.48 ? 4 : swirl > 0.3 ? 3 : 2] | GLOW;
    },
  });
};

/* ------------------------------------------------------------ the pincers ------------------------------------------------------------ */

/** Both arms are carved reaching straight ahead from the shoulder: a turn of 0 at every joint is full stretch. */
const ARM = 11;
const FORE = 10;
const arm = (s) => carveForm({
  K, pivot: [0, 0, 0], box: [-5, 5, -4.4, 6, -3.6, 14.4], core: CHITIN[1], paint: plain,
  shapes: [ell('dark', [0, 0, 0], 2.4, { hard: true }), path('plate', [[0, 0, 0.6], [0, 0.6, ARM * 0.5], [s * 0.2, 0, ARM]], 2.5, 3), hoop('brass', [0, 0, ARM - 1], 3.1, 0.8, 'z')],
});
const fore = (s) => carveForm({
  K, pivot: [0, 0, 0], box: [-6.6, 6.6, -5.4, 8.8, -3.6, 13], core: CHITIN[1], paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' && q.z > 7.6 ? CHITIN[5] : stuff(q)),
  shapes: [ell('plate', [0, 0.3, 4.6], [4.1, 4.3, 5.9]), hoop('brass', [0, 0, FORE - 0.8], 3.2, 0.9, 'z'), horn('brass', [s * 2.4, 3.2, 4.4], [s * 0.6, 1, 0.1], 3.6, 1.1)],
});
/** A blade of the shears from `z` 11 on, bowed out by `x` and coming back to the middle, sharp and toothed on the inside. */
function blade(x) {
  const pts = [[x * 0.72, 0, 13], [x * 1.14, 0, 20], [x * 0.92, 0, 28], [x * 0.06, 0.2 * Math.sign(x), 36.4 - (x > 0 ? 0.6 : 0)]];
  const s = path('shear', pts, 3.3, 0.45, { hard: true });
  s.x = x;
  const teeth = [18.4, 22.2, 26].map((z, i) => horn('steel', [x * (0.8 - i * 0.03) - Math.sign(x) * 1.3, 0, z], [-Math.sign(x), 0, 0.5], 2.3 - i * 0.25, 0.9));
  return [s, ...teeth];
}
const shearPaint = (q) => {
  if (q.d > 0) return 0;
  if (q.tag === 'shear') {
    // The inside of each blade has been ground.
    const inner = -q.nx * Math.sign(q.shape.x);
    return inner > 0.45 ? steel(q, 0.22) : inner > 0.05 ? STEEL[3] : q.z > 32.4 ? STEEL[4] : chitin(q, 0.08 + (q.z - 13) * 0.007);
  }
  if (q.tag === 'plate') {
    if (q.ny > 0.35 || abs(q.nx) > 0.8) {
      const s = pricked(q.ny > 0.35 ? q.x : q.y, q.z, { at: [[0, 7, 1.15], [2.8, 11.2, 0.72], [-2.6, 11.6, 0.72]], links: [[0, 1], [0, 2]] });
      if (s) return s;
    }
    return q.z > 14.4 ? CHITIN[5] : chitin(q, 0.02);
  }
  return stuff(q);
};
const hand = (s) => carveForm({
  K, pivot: [0, 0, 0], box: [-10.6, 10.6, -9, 11, -3, 38], core: CHITIN[1], blend: 1.8, paint: shearPaint,
  shapes: [
    ell('dark', [0, 0, 0], 2.7, { hard: true }), ell('plate', [0, 0.2, 8.4], [7, 7.4, 8.4]), ell('plate', [-s * 2.6, 0, 13.4], [4.4, 5, 4.4]), hoop('brass', [0, 0.1, 3], 5, 1.05, 'z'), ...blade(-s * 5.4),
    ell('brass', [s * 4.8, 0, 13.6], [1.9, 5.8, 1.9], { hard: true }), horn('brass', [s * 2.2, 6.6, 6.4], [s * 0.35, 1, 0.1], 3.2, 1.1), horn('brass', [s * 4, 5.8, 10], [s * 0.45, 1, 0.1], 2.8, 1),
  ],
});
/** The blade that moves, on the outside, on its brass pin. */
const grip = (s) => carveForm({
  K, pivot: [s * 4.8, 0, 13.6], box: [min(-s * 1, s * 11.4), max(-s * 1, s * 11.4), -5.4, 6, 9, 38], core: CHITIN[1], paint: shearPaint,
  shapes: [ell('plate', [s * 4.8, 0, 13.8], [3.3, 4.6, 3.6]), ...blade(s * 5.6)],
});

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const BONES = [11, 13, 12];
const LEGS = [[9.4, 10.6, 10.4, 26, 24], [10.4, 10.6, 4.6, 33, 9.6], [10.6, 10.6, -1.6, 33, -7], [9.8, 10.6, -8, 28, -24]].flatMap(([x, y, z, fx, fz], i) => [1, -1].map((s) => ({ id: `${s > 0 ? 'L' : 'R'}${i}_`, hip: [s * x, y, z], foot: [s * fx, 0, fz] })));
const limbPaint = (len) => (q) => {
  if (q.d > 0) return 0;
  if (q.tag !== 'plate') return stuff(q);
  const v = q.x / len;
  return q.ny < -0.5 ? CHITIN[1] : v > 0.8 ? CHITIN[5] : chitin(q, v * 0.12);
};
const femur = () => carveForm({
  K, pivot: [0, 0, 0], box: [-3, 14, -3.4, 5.4, -3.4, 3.4], core: CHITIN[1], paint: limbPaint(11),
  shapes: [ell('dark', [0, 0, 0], 2.1, { hard: true }), path('plate', [[0.8, 0, 0], [5.4, 0.6, 0], [10.6, 0, 0]], 1.9, 2.05), hoop('brass', [9.6, 0, 0], 2.05, 0.7, 'x'), horn('brass', [8, 1.8, 0], [0.4, 1, 0], 2.6, 0.8)],
});
const tibia = () => carveForm({
  K, pivot: [0, 0, 0], box: [-2.6, 15.6, -3, 5, -3, 3], core: CHITIN[1], paint: limbPaint(13),
  shapes: [ell('brass', [0, 0, 0], 1.8, { hard: true }), path('plate', [[0.6, 0, 0], [5, 0.7, 0], [12.6, 0, 0]], 1.75, 1.5), hoop('brass', [11.6, 0, 0], 1.55, 0.62, 'x'), horn('brass', [4.6, 1.8, 0], [0.4, 1, 0], 2.2, 0.7), horn('brass', [8.2, 1.5, 0], [0.4, 1, 0], 1.9, 0.6)],
});
const toeBone = () => carveForm({
  K, pivot: [0, 0, 0], box: [-2, 13.4, -2.6, 3, -2.4, 2.4], core: CHITIN[1], paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' ? (q.x > 9.4 ? STEEL[3] : chitin(q, 0.1)) : stuff(q)),
  shapes: [ell('brass', [0, 0, 0], 1.45, { hard: true }), path('plate', [[0.4, 0, 0], [5, 0.3, 0], [12, 0, 0]], 1.35, 0.36), horn('steel', [8.6, -0.2, 0], [0.7, -1, 0], 2.2, 0.55)],
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const SHOULDER = [8, 11.4, 16];
const HANG = [0, 12.2, -22.4];
const SPEC = [
  { id: 'body', parent: null, pivot: [0, 12, 0], make: body },
  ...[0, 1, 2, 3, 4].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'body', pivot: [HANG[0], HANG[1], HANG[2] - TAIL * i], make: () => tail(i) })),
  { id: 'bulb', parent: 'tail4', pivot: [HANG[0], HANG[1], HANG[2] - TAIL * 5], make: bulb },
  { id: 'star', parent: 'bulb', pivot: [HANG[0], HANG[1], HANG[2] - TAIL * 5 - 7.6], make: star },
  ...[['L', 1], ['R', -1]].flatMap(([id, s]) => {
    const [x, y, z] = [s * SHOULDER[0], SHOULDER[1], SHOULDER[2]];
    return [
      { id: `fang${id}`, parent: 'body', pivot: [s * 2.5, 11, 17.6], make: () => fang(s) },
      { id: `arm${id}`, parent: 'body', pivot: [x, y, z], make: () => arm(s) },
      { id: `fore${id}`, parent: `arm${id}`, pivot: [x, y, z + ARM], make: () => fore(s) },
      { id: `hand${id}`, parent: `fore${id}`, pivot: [x, y, z + ARM + FORE], make: () => hand(s) },
      { id: `grip${id}`, parent: `hand${id}`, pivot: [x + s * 4.8, y, z + ARM + FORE + 13.6], make: () => grip(s) },
    ];
  }),
  ...legRows(LEGS, BONES, [femur, tibia, toeBone]),
];

let kind = null;
/** Skathrix, standing: { root, mat, parts, tris }. */
export function buildMidnightSting() {
  if (!kind) kind = shareLegs(formKind(SPEC, S), LEGS, BONES);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const { root, groups } = instantiate(kind, mat, glow);
  for (const g of Object.values(groups)) g.rotation.order = 'YXZ';
  const parts = {
    body: groups.body, rest: groups.body.position.clone(), joint: groups, legs: legsOf(groups, LEGS, BONES, S, { splay: 1.3 }),
    head: groups.fangL,
    strikers: [{ node: groups.bulb, kind: 'tail' }, { node: groups.gripL, kind: 'claw' }, { node: groups.gripR, kind: 'claw' }],
  };
  return { root, mat, glow, parts, tris: kind.tris };
}
/** Where the point of its sting is, from the joint of its bulb, in metres: [across, up, along]. */
export const POINT = [0, 4.2 * S, -24.2 * S];

/* ------------------------------------------------------------ the floor over it ------------------------------------------------------------ */

const FLAG = [0x141a30, 0x222b48, 0x36425f, 0x515f7e, 0x74839f, 0xa2b0c8];
let heap = null;
/** The floor where it is going along underneath: flags stood up on edge round a hole, with its light coming out of it. */
export function heavedFloor() {
  if (!heap) {
    const shapes = [ell('hole', [0, -1.6, 0], [9, 2.6, 9], { hard: true })];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + hash3(i, 1, 0, 51) * 0.3;
      const [r, lean] = [10 + hash3(i, 2, 0, 51) * 5, 0.5 + hash3(i, 3, 0, 51) * 0.5];
      shapes.push(slab('flag', [Math.sin(a) * r, 2.2, Math.cos(a) * r], [3.6 + hash3(i, 4, 0, 51) * 2.4, 0.9, 5], 0.3, { rot: [-lean, a, (hash3(i, 5, 0, 51) - 0.5) * 0.5] }));
      shapes.push(ell('flag', [Math.sin(a + 0.35) * (r + 6), 0.4, Math.cos(a + 0.35) * (r + 6)], 0.9 + hash3(i, 6, 0, 51), { hard: true }));
    }
    const part = () => carveForm({
      K: 1.2, pivot: [0, 0, 0], box: [-24, 24, -3, 12, -24, 24], shapes, core: FLAG[1],
      paint: (q) => {
        if (q.d > 0 || q.y < -2.4) return 0;
        if (q.tag === 'hole') return q.ny > 0.4 ? (hypot(q.x, q.z) < 5 ? GLASS[4] : GLASS[2]) | GLOW : FLAG[0];
        return toneAt(FLAG, shine(q, { base: 0.4, top: 0.3, front: 0.05, fold: 0.2, mottle: 0.2, size: 4, seed: 5 }));
      },
    });
    heap = formKind([{ id: 'heap', parent: null, pivot: [0, 0, 0], make: part }], S);
  }
  return instantiate(heap, toonMaterial({ vertexColors: true }), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })).root;
}
