import {
  BAKED, BAKEDBONE, CIN_U, COLUMN, CRUST, DEEP, FIRE, GLASS, HOT, IRON, RED, SCORCHED, WHITE, boneC, columnC, crust, flame, flameC, glassC, ironC, joinCinder, melt, molten, prism,
} from './cinderForm.js';
import { clamp01, ell, hoop, less, loft, path, plates, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { lit } from './manForm.js';

/**
 * The Cinder Thrall, carved in pieces of the stuff of src/entities/cinderForm.js: somebody the mountain took, collar and all. The
 * crust has grown over him in slabs until he stoops under it, with columns of basalt standing out of his back like the pipes of an
 * organ; there is a furnace where his heart was, and his own ribs are the bars of it. The skull is as he left it. One fist is a
 * boulder with the shackle still on it. The other is gone, and a blade of black glass has run out of the end of the arm and set.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const THRALL_BONES = {
  hip: 20.6, waist: 1.4, neck: [0, 13, 5.2], shoulder: [11, 11.4, -0.4], arm: 9.4, grip: 10.6, wrist: 10.6, leg: [4.4, 0, 0], thigh: 9.2, shin: 8.4, sole: 3,
};

const SLABS = plates(7.4, 411, 0.86);
const SCALES = plates(6.4, 421, 1.1);
const HOOD = plates(4.4, 422, 1);
const SHELLS = plates(4.4, 431, 1.35);

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const BULK = [
  loft('crust', 'y', [[-2.4, 0, 0, 5.4, 4, 4.2], [1, 0, 0, 5.8, 4.6, 4.6], [5, 0, 0.2, 7.6, 5.7, 5.6], [9, 0, 0, 9.6, 6.2, 6.8], [12.4, 0, -0.8, 9.2, 5, 7], [15, 0, -1.8, 6.4, 3.4, 5.4], [16.8, 0, -2.2, 3.2, 2, 3]]),
  ell('crust', [0, 12, -4], [9, 5.6, 5]),
  ell('crust', [4.2, 11, 3.4], [4.4, 2.8, 2.8], { rot: [0.1, 0.2, -0.2] }), ell('crust', [-4.2, 11, 3.4], [4.4, 2.8, 2.8], { rot: [0.1, -0.2, 0.2] }),
];
/** How far (x, y, z) is from him, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => min(...BULK.map((s) => s.d(x, y, z)));
/** The furnace: what is open in the front of him. */
const HEARTH = ell('hearth', [0, 4.9, 5.8], [5, 4.9, 4.4]);
export const HEART_AT = [0, 5, 2.4];

/** His own ribs, three to a side and no two broken off alike. */
const RIBS = [[8.2, 1.4, 0.6], [5.6, 2.2, 1], [2.9, 3, 0.7]].flatMap(([y, gap, l], i) => [-1, 1].map((s) => {
  const g = gap + (s > 0 ? l : -l) * 0.5;
  return path('rib', [[s * 6.4, y + 1.4, 1.8], [s * (5.5 - i * 0.3), y + 0.7, 5], [s * (3.4 - i * 0.1), y - 0.3, 6.6 - i * 0.2], [s * g, y - 1.1, 6.9 - i * 0.3]], 0.8, 0.52, { hard: true });
}));
/** The columns, in a fan over his back: [x, y, z, leaning out, leaning back, length, thickness, how it is broken off]. */
const PIPES = [
  [0, 11, -6, 0, -0.42, 13.6, 2, [0.3, 0.2]], [3.3, 11, -5.6, 0.14, -0.4, 11.4, 1.9, [-0.4, 0.2]], [-3.3, 11, -5.6, -0.13, -0.38, 15, 2, [0.2, -0.4]],
  [6.4, 10.4, -4.4, 0.34, -0.34, 9.6, 1.9, [0.3, 0.3]], [-6.5, 10.4, -4.4, -0.32, -0.36, 10.6, 1.8, [-0.3, 0.3]],
  [1.7, 9, -8, 0.1, -0.8, 9.4, 1.8, [0.3, -0.3]], [-1.8, 9, -8, -0.12, -0.86, 7.6, 1.8, [-0.2, 0.4]], [5, 8, -7, 0.34, -0.8, 7, 1.7, [0.4, 0]], [-5, 8, -7, -0.36, -0.78, 8.2, 1.7, [0, 0.4]],
  [0.2, 5.4, -7.4, 0.05, -1.5, 5.6, 1.6, [0.3, 0.2]], [3.2, 4.6, -6.4, 0.4, -1.4, 4.6, 1.5, [0.2, 0.3]], [-3, 4.8, -6.4, -0.4, -1.4, 5, 1.5, [-0.3, 0]],
].map(([x, y, z, out, back, L, r, cut], i) => prism('column', [x, y - 1.5, z + 0.8], [out, 1, back], L + 1.5, r, { cut, turn: i * 0.7 }));

const chest = () => ({
  K: 1.8, box: [-13, 13, -2.6, 26, -19, 9.4], blend: 1.4, shell: 0.9, core: CRUST[0], skin: 1.2,
  shapes: [...BULK.map((s) => less(s, HEARTH)), ...RIBS, ...PIPES],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'column') return columnC(q, { foot: 0.26 });
    if (tag === 'rib') return q.d > 0 ? 0 : q.nz < -0.25 ? RED : boneC(q, q.shape.along(x, y, z) > 0.94 ? -0.4 : 0.06);
    const in_ = HEARTH.d(x, y, z);
    if (in_ < 0.9 && z > 0) return q.d > 0 ? 0 : in_ < 0.25 ? melt(q, 1 - hypot(x / 5.6, (y - 4.6) / 6.4) * 0.62) : BAKED[in_ < 0.6 ? 3 : 2];
    const away = hypot(x / 10, (y - 5) / 9, (z - 5) / 11);
    return crust(q, SLABS, z < -3 && y > 6 ? 0.42 : 0.86 - away * 0.62);
  },
});

/** The fire in it, that beats. */
const heart = () => ({
  K: 1.9, box: [-3.8, 3.8, -3.8, 4.6, -2.8, 3], blend: 1, core: WHITE & 0xffffff,
  shapes: [ell('fire', [0, 0, 0], [2.9, 3, 2.1]), flame(-1.2, 0.4, 0.3, 4, 1.3, -0.5, 0, 1), flame(1.1, 0.2, 0.3, 3.4, 1.2, 0.5, 0, 2)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'flame' ? flameC(q, 0.1) : melt(q, 1.02 - hypot(q.x, q.y) * 0.12)),
});
/** What licks up between the columns. */
export const FLAMES_AT = [0, 13, -7.4];
const flames = () => ({
  K: 1.7, box: [-8, 8, -2, 13, -8, 5], blend: 0.4, core: HOT & 0xffffff,
  shapes: [flame(-1.6, -1.4, 0.4, 11.4, 1.7, -0.6, -4.4, 1), flame(1.8, -1.4, 0, 9, 1.5, 0.8, -3.8, 2), flame(-5, -1.6, 1.4, 7.4, 1.3, -1, -3, 3), flame(5, -1.6, 1.4, 6.6, 1.3, 1.2, -2.6, 4)],
  paint: (q) => flameC(q),
});

/** The collar he came with, and what is left of the chain on it. */
const COLLAR_AT = [0, 13.2, 3.4];
const collar = () => ({
  K: 2.1, box: [-6.4, 6.4, -2.8, 2.8, -6, 6.4], blend: 0.4, core: IRON[0],
  shapes: [
    hoop('iron', [0, 0, 0], 4.9, 0.95, 'y', { h: 1.35 }), slab('iron', [0, 0, 5.1], [1.6, 1.5, 0.9], 0.4), hoop('staple', [-3.7, -1, 4.5], 0.95, 0.42, 'x'),
    ...[-2, -1, 1, 2].map((i) => ell('rivet', [sin(i * 0.62) * 5.7, 0, Math.cos(i * 0.62) * 5.7], 0.6, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rivet' ? IRON[5] : q.tag === 'staple' ? ironC(q, 0.2) : abs(q.y) > 0.95 && q.tag === 'iron' ? ironC(q, 0.22) : q.z < -3 ? BAKED[2] : ironC(q, -0.02)),
});
const chainOf = (n, r) => () => {
  const long = n * 1.9 * r;
  return {
    K: 2.1, box: [-1.6 * r - 0.4, 1.6 * r + 0.4, -long - 1.4, 1.4, -1.6 * r - 0.4, 1.6 * r + 0.4], blend: 0.2, core: IRON[0],
    shapes: Array.from({ length: n }, (_, i) => hoop('link', [0, -1 * r - i * 1.86 * r, 0], 0.86 * r, 0.4 * r, i % 2 ? 'x' : 'z')),
    paint: (q) => (q.d > 0 ? 0 : -q.y > long - 1.9 * r && q.z > 0 ? BAKED[3] : ironC(q, 0.1)),
  };
};

/* ------------------------------------------------------------ head ------------------------------------------------------------ */

const SOCKETS = [-1, 1].map((s) => ell('socket', [s * 2.15, 4.7, 4.9], [1.5, 1.25, 2.2], { rot: [0, 0, s * 0.22] }));
const NOSE = ell('nose', [0, 2.9, 5.6], [0.8, 1.1, 1.5]);
export const JAW = [0, 1.7, 0.4];
/** The crust that ran down over it and set. */
const hoodIn = (x, y, z) => max(z - 0.2 - 0.6 * sin(x * 1.7 + 0.6) - 1.5 * max(0, y - 7.6), 0.4 - y);
const DRIPS = [[-3.4, 6.6, 0.8], [2.7, 6.2, 0.86]].map(([x, y, r]) => path('drip', [[x * 0.9, 9.4, 1.4], [x, 8.2, 3.6 - abs(x) * 0.2], [x * 1.04, y, 4.5 - abs(x) * 0.3]], r, r * 1.15, { hard: true }));
const head = () => ({
  K: 2.3, box: [-6.8, 6.8, -2.4, 16, -8.6, 7.8], blend: 0.8, shell: 0.8, core: BAKEDBONE[0],
  shapes: [
    ...[ell('bone', [0, 6.1, -0.2], [4.6, 4.3, 5]), ell('bone', [0, 3.6, 2.2], [3.7, 2.8, 3.4])].map((s) => less(s, ...SOCKETS, NOSE)),
    less(ell('bone', [0, 2, 3.8], [2.7, 1.6, 2.3]), NOSE),
    path('brow', [[-4.3, 6.5, 2.4], [-2.4, 6.2, 4.9], [0, 5.3, 5.6], [2.4, 6.2, 4.9], [4.3, 6.5, 2.4]], 1, 1),
    path('cheek', [[3.9, 3.4, 0.6], [3.4, 3, 3], [2.2, 2.5, 4.7]], 0.9, 0.8), path('cheek', [[-3.9, 3.4, 0.6], [-3.4, 3, 3], [-2.2, 2.5, 4.7]], 0.9, 0.8),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => path('tooth', [[i * 0.8, 1.2, 5.8 - i * i * 0.15], [i * 0.82, -0.8, 5.9 - i * i * 0.16]], 0.5, 0.34, { hard: true })),
    { tag: 'crust', hard: true, d: (x, y, z) => max(ell('', [0, 6.5, -0.9], [5.4, 5, 5.6]).d(x, y, z), hoodIn(x, y, z)) }, ...DRIPS,
    prism('column', [1.6, 9, -3.4], [0.2, 1, -0.7], 6, 1.4, { cut: [0.4, 0.2] }), prism('column', [-1.8, 8.8, -3.2], [-0.24, 1, -0.6], 4.4, 1.35, { cut: [-0.3, 0.4], turn: 0.4 }),
    prism('column', [-0.2, 7, -5.2], [0, 1, -1.4], 4.8, 1.3, { cut: [0.2, 0.3], turn: 0.9 }),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'column') return columnC(q, { foot: 0.3 });
    if (tag === 'crust') return crust(q, HOOD, 0.16 + 0.24 * ramp01(-2, -6, z), { rise: 0.8 });
    if (q.d > 0) return 0;
    if (tag === 'drip') return toneAt(CRUST, 0.5 + q.ny * 0.2 + q.nz * 0.12);
    if (tag === 'tooth') return BAKEDBONE[q.shape.along(x, y, z) > 0.3 ? 5 : 3];
    if (tag === 'brow' || tag === 'cheek') return boneC(q, 0.2);
    const eye = min(SOCKETS[0].d(x, y, z), SOCKETS[1].d(x, y, z));
    if (eye < 0.5 && z > 1.6) return z < 4 && eye < 0.2 ? (hypot(abs(x) - 1.9, y - 4.5) < 0.6 ? WHITE : hypot(abs(x) - 1.9, y - 4.5) < 1.1 ? HOT : RED) : eye < 0.2 && z < 4.4 ? DEEP : BAKEDBONE[0];
    if (NOSE.d(x, y, z) < 0.3 && z > 2) return z < 4.8 ? DEEP : BAKEDBONE[0];
    if (y < 0.9 && z > -1) return FIRE;
    // It is cracked over the cheek, up into the socket, and over the brow from the other.
    if (abs(x + 2.8 + 0.4 * sin(y * 2.4)) < 0.24 && y < 3.6 && z > 1) return DEEP;
    if (abs(x - 1.9 - 0.45 * sin(y * 1.9)) < 0.26 && y > 7 && y < 9.4 && z > 1) return DEEP;
    return boneC(q, 0.14);
  },
});
const jaw = () => ({
  K: 2.4, box: [-4.8, 4.8, -3.4, 2.4, -2.6, 6.4], blend: 0.6, core: BAKEDBONE[0],
  shapes: [
    path('bone', [[-3.7, 1.2, -0.6], [-3.5, -1, 0.7], [-2.2, -1.9, 3.8], [0, -2.1, 4.9], [2.2, -1.9, 3.8], [3.5, -1, 0.7], [3.7, 1.2, -0.6]], 0.95, 0.95),
    ...[-2, -1, 0, 1, 2].map((i) => path('tooth', [[i * 0.84, -1.6, 5 - i * i * 0.22], [i * 0.82, -0.2, 5.1 - i * i * 0.22]], 0.48, 0.3, { hard: true })),
    slab('fire', [0, -1.7, 1.6], [2.4, 0.5, 2.6], 0.3),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fire' ? melt(q, 0.72) : q.tag === 'tooth' ? boneC(q, 0.3) : boneC(q, 0.08)),
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const hips = () => ({
  K: 1.85, box: [-9.4, 9.4, -6.4, 2.6, -7.4, 7.4], blend: 1.2, shell: 0.7, core: CRUST[0],
  shapes: [
    loft('crust', 'y', [[-5.6, 0, 0, 5.4, 3.8, 4], [-2.4, 0, 0, 7, 5, 5.2], [1.4, 0, 0, 6.4, 4.8, 4.8], [2.4, 0, 0, 5.4, 4, 4]]),
    hoop('iron', [0, -0.2, 0], 6.8, 0.75, 'y', { sq: 0.8, h: 1.6 }),
  ],
  paint: (q) => (q.tag === 'iron' ? (q.d > 0 ? 0 : (((atan2(q.x, q.z) / PI) * 6 + 24) % 1) < 0.2 && abs(q.y + 0.2) < 0.5 ? IRON[5] : ironC(q, 0)) : crust(q, SCALES, 0.5, { rise: 0.7 })),
});
/** What is left of a leather apron, still smouldering along the edge. */
const HEM = -10.4;
const hem = (x, z) => { const a = (atan2(x, z) / (2 * PI) + 0.5) * 9; return HEM + 6.4 * vnoise(a * 1.7, 2, 0, 441) + (abs(a - floor(a) - 0.5) < 0.08 ? 4 : 0) + (z < 0 ? 0.6 : 0); };
const skirts = () => {
  const bell = loft('hide', 'y', [[HEM - 1, 0, 0, 10, 8.6, 8.4], [-5, 0, 0, 8.8, 7.4, 7.4], [-1, 0, 0, 7.2, 5.9, 5.9], [1, 0, 0, 6.9, 5.6, 5.6]]);
  return {
    K: 1.7, box: [-11, 11, HEM - 0.4, 1, -9.6, 9.8], blend: 0.2, core: SCORCHED[0],
    shapes: [{ tag: 'hide', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.35 * sin(atan2(x, z) * 9)) - 0.55, y - 0.2, hem(x, z) - y) }],
    paint(q) {
      if (q.d > 0) return 0;
      const up = q.y - hem(q.x, q.z);
      if (up < 0.55) return vnoise(q.x * 0.5, 1, q.z * 0.5, 442) > 0.42 ? FIRE : RED;
      if (up < 1.2) return DEEP;
      return toneAt(SCORCHED, lit(q, min(0, up - 4.6) * 0.1 - 0.12 + 0.12 * sin(atan2(q.x, q.z) * 9), { mottle: 0.2, size: 3 }));
    },
  };
};

const leg = (s) => ({
  K: 1.85, box: [-5, 5, -11.6, 3.4, -5.4, 5.6], blend: 1.2, shell: 0.8, core: CRUST[0],
  shapes: [loft('crust', 'y', [[-10.6, 0, 0.2, 2.8, 2.8, 2.8], [-7, 0, 0.1, 3.3, 3.3, 3.2], [-2, s * 0.2, 0, 3.9, 4, 3.9], [2, 0, 0, 3.4, 3.6, 3.6]]), slab('plate', [s * 0.4, -5, 3.2], [2.5, 3.4, 0.9], 0.5, { rot: [0.1, s * 0.12, 0.08 * s], hard: true })],
  paint: (q) => (q.tag === 'plate' ? (q.d > 0 ? 0 : toneAt(CRUST, 0.5 + q.ny * 0.3 + q.nz * 0.12)) : crust(q, SCALES, 0.52 + q.y * 0.02, { rise: 0.8 })),
});
/** Below the knee he is all columns, with the melt standing between them. */
const shin = (s) => ({
  K: 1.9, box: [-4.8, 4.8, -9.6, 4.4, -5, 5.4], blend: 0.6, core: DEEP & 0xffffff,
  shapes: [
    path('melt', [[0, 0.6, 0], [0, -8.6, 0]], 2, 2.2),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * 2 * PI + s * 0.3; return prism('column', [sin(a) * 2.55, -9.4, Math.cos(a) * 2.5], [sin(a) * -0.02, 1, Math.cos(a) * -0.02], 8.6 + ((i * 5 + (s > 0 ? 2 : 0)) % 7) * 0.62 + (Math.cos(a) > 0.6 ? 1.6 : 0), 1.42, { cut: [((i % 3) - 1) * 0.3, 0.2], turn: a }); }),
  ],
  paint: (q) => (q.tag === 'melt' ? (q.d > 0 ? 0 : melt(q, 0.5)) : columnC(q, { foot: 0, step: 3.7 })),
});
const foot = (s) => ({
  K: 1.95, box: [-4.6, 4.6, -2.95, 2.2, -4.4, 7.4], blend: 0.5, core: DEEP & 0xffffff,
  shapes: [
    slab('rock', [0, -1, -1], [3.1, 2, 3], 0.7),
    ...[-1, 0, 1].map((i) => slab('rock', [i * 2.15 + s * 0.2, -1.7 + (i === s ? -0.2 : 0.1), 4 - abs(i - s * 0.4) * 0.7], [0.92, 1.25, 2.3], 0.4, { rot: [0.12, i * 0.16, 0] })),
    slab('melt', [0, -1.9, 2], [2.7, 0.8, 2.6], 0.3),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'melt' ? (q.ny > 0.3 ? melt(q, 0.34) : CRUST[0]) : toneAt(COLUMN, 0.34 + q.ny * 0.34 + q.nz * 0.12 - q.crease * 0.3 + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 451) - 0.5) * 0.3)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const arm = (s) => ({
  K: 1.85, box: [-7, 7, -11.6, 9, -6.4, 6], blend: 1.2, shell: 0.8, core: CRUST[0],
  shapes: [
    ell('crust', [s * 0.4, 0, 0], [4.4, 4.2, 4.4]), loft('crust', 'y', [[-10.6, 0, 0, 2.8, 2.8, 2.8], [-6, 0, 0, 3.1, 3.2, 3.1], [0, s * 0.3, 0, 3.6, 3.8, 3.8]]),
    ...(s > 0
      ? [prism('column', [1.6, 0.6, 0.6], [0.62, 1, 0.12], 8.2, 1.7, { cut: [0.4, 0.2] }), prism('column', [2.6, -0.6, -2], [0.86, 0.9, -0.4], 7, 1.6, { cut: [-0.3, 0.4], turn: 0.5 }), prism('column', [3, -1.2, 2.4], [1, 0.7, 0.4], 5, 1.5, { cut: [0.2, 0.5], turn: 0.9 }), prism('column', [0.2, 1, -2.4], [0.2, 1, -0.5], 6.6, 1.5, { cut: [0.3, 0], turn: 0.2 })]
      : [slab('plate', [-2.2, 2.4, 0], [3.9, 1.3, 4.6], 0.7, { rot: [0, 0.1, 0.52] }), slab('plate', [-4.4, -1.2, 0.2], [1, 3, 3.8], 0.6, { rot: [0.05, 0, -0.16] })]),
  ],
  paint(q) {
    if (q.tag === 'column') return columnC(q, { foot: 0.24 });
    if (q.tag === 'plate') return q.d > 0 ? 0 : toneAt(CRUST, 0.46 + q.ny * 0.34 + q.nz * 0.1 + (vnoise(q.x * 0.45, q.y * 0.45, q.z * 0.45, 452) - 0.5) * 0.3);
    return crust(q, SCALES, 0.5, { rise: 0.8 });
  },
});
const SHACKLE = -7.6;
const fore = (s) => ({
  K: 1.9, box: [-5.6, 5.6, -11, 3.6, -5.6, 5.6], blend: 1, shell: 0.8, core: CRUST[0],
  shapes: s > 0
    ? [loft('crust', 'y', [[-10.4, 0, 0, 2.9, 3, 3], [-6, 0, 0, 3.4, 3.5, 3.4], [-2, 0, 0, 3.2, 3.3, 3.2], [2.4, 0, 0, 2.6, 2.7, 2.7]]), prism('column', [1.6, -5, -1.8], [0.5, 1, -0.8], 5.4, 1.3, { cut: [0.3, 0.3] }), prism('column', [2.2, -7.4, 0.4], [0.9, 0.9, -0.2], 4.4, 1.2, { cut: [-0.3, 0.3], turn: 0.5 })]
    : [loft('crust', 'y', [[-10.4, 0, 0, 4, 4, 4], [-6, 0, 0, 3.8, 3.8, 3.8], [-2, 0, 0, 3.2, 3.3, 3.2], [2.4, 0, 0, 2.6, 2.7, 2.7]]), hoop('iron', [0, SHACKLE, 0], 4.3, 0.85, 'y', { h: 1.7 })],
  paint(q) {
    if (q.tag === 'column') return columnC(q, { foot: 0.3 });
    if (q.tag === 'iron') return q.d > 0 ? 0 : abs(q.y - SHACKLE) > 1 ? ironC(q, 0.2) : ironC(q, 0);
    return crust(q, SCALES, 0.3 + clamp01(-q.y / 11) * 0.36, { rise: 0.8 });
  },
});
/** The left is a boulder that still shuts; of the right there is only the lump the blade comes out of. */
const hand = (s) => (s > 0
  ? { K: 1.9, box: [-4.6, 4.6, -4, 4, -4.6, 4.8], blend: 1, shell: 0.6, core: CRUST[0], shapes: [ell('crust', [0, 0, 0], [3.3, 3.2, 3.5])], paint: (q) => crust(q, SCALES, 0.66, { rise: 0.6 }) }
  : {
    K: 1.9, box: [-5.4, 5.4, -7.4, 3, -5.6, 6], blend: 0.5, core: RED & 0xffffff,
    shapes: [
      slab('rock', [-0.5, -1.6, 0], [3.2, 3.4, 4.1], 0.8), slab('melt', [0.6, -3.4, 0], [2.6, 2.6, 3.7], 0.4),
      ...[-1.5, -0.5, 0.5, 1.5].map((i) => slab('rock', [-0.3 + 0.1 * i, -5.1, i * 2.06], [3, 1.6, 0.86], 0.45, { rot: [0, 0, 0.1] })),
      ...[-1.5, -0.5, 0.5, 1.5].map((i) => slab('rock', [2.9, -3.7, i * 2.04], [0.95, 1.8, 0.84], 0.4)),
      slab('rock', [1.9, -1.2, 4.2], [1.9, 1.2, 1.1], 0.4, { rot: [0, 0.2, -0.4] }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'melt' ? melt(q, 0.52) : toneAt(CRUST, 0.42 + q.ny * 0.3 + q.nz * 0.14 + q.nx * -0.08 - q.crease * 0.2 + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 453) - 0.5) * 0.26)),
  });

/* ------------------------------------------------------------ the blade ------------------------------------------------------------ */

/** Along the blade from his wrist: where its edge is, its back, and how thick it is either way of the middle. */
const EDGE = [[-3, 2], [1, 2.6], [5, 3.5], [10, 4.9], [15, 5.6], [20, 5], [24, 3.4], [27, 1.2], [28.4, -0.4]];
const BACK = [[-3, 2], [1, 2.4], [6, 2.4], [12, 2.7], [18, 2.2], [23, 1.1], [27, 0.6], [28.4, 0.8]];
const run = (T, y) => { for (let i = 1; i < T.length; i++) if (y <= T[i][0]) { const [a, b] = [T[i - 1], T[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); } return T[T.length - 1][1]; };
/** Bitten along the edge, as glass breaks: [where, how wide, how deep]. */
const BITES = [[6.4, 1.6, 0.7], [9.4, 1.3, 0.9], [12.6, 1.9, 0.8], [16.6, 1.5, 1], [19.4, 1.4, 0.7], [22.4, 1.6, 0.9]];
const edgeAt = (y) => run(EDGE, y) - max(0, ...BITES.map(([at, w, deep]) => deep * (1 - ((y - at) / w) ** 2)));
export const TIP = 28.2;
const blade = () => ({
  K: 2.3, box: [-2.6, 2.6, -3, 28.8, -3.4, 6.4], blend: 0.2, core: GLASS[0], skin: 0.8,
  shapes: [{
    tag: 'glass', hard: true,
    d(x, y, z) {
      const [e, b] = [edgeAt(y), run(BACK, y)];
      const thick = (1.75 - 0.034 * max(0, y)) * (0.34 + 0.66 * clamp01(min((e - z) / 3.4, (z + b) / 1.4)));
      return max(abs(x) - thick, (z - e) * 0.9, (-z - b) * 0.9, -3 - y, y - 28.4);
    },
  }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    // Where it comes out of him it is still running.
    const hot = 7.4 - y + 2.6 * (vnoise(y * 0.3, z * 0.7, x > 0 ? 1 : 5, 461) - 0.5) - abs(z - 0.4) * 0.9;
    if (hot > 0) return molten(0.12 + hot * 0.105);
    if (hot > -1.1) return BAKED[1];
    const thin = edgeAt(y) - z;
    if (thin < 0.62) return GLASS[5];
    return glassC(q, SHELLS, (thin < 1.5 ? 0.12 : 0) + (x > 0 ? 0.04 : 0));
  },
});

/** Where the pieces that are his own hang. */
export const THRALL_AT = { jaw: JAW, heart: HEART_AT, flames: FLAMES_AT, collar: COLLAR_AT, chain: [-3.7, -1.5, 4.6], shackle: [-3.6, SHACKLE - 0.8, 1.6], edge: [6, 27] };
const PIECES = { chest, hips, skirts, head, jaw, heart, flames, collar, chain: chainOf(4, 1.05), shackle: chainOf(5, 1.05), blade, arm, fore, hand, thigh: leg, shin, foot };

let form = null;
export function cinderThrallForm() {
  return (form ||= joinCinder(PIECES, ['chest', 'hips', 'skirts', 'head', 'jaw', 'heart', 'flames', 'collar', 'chain', 'shackle', 'blade']));
}
export { CIN_U };
