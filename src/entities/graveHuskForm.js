import { carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { boneC } from './boneForm.js';
import { cloth, cut, lit, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * A Gravehusk of Castle Hollowmere, carved in pieces over the kit's man. It is one of those the plague winter left behind, and it was
 * laid out as people were then: washed, in a long linen shirt, its jaw bound up with a strip of the same, a coin on each eye, and over it
 * a lid with a red cross on it and a bell on an iron arm, with a string down to its finger, in case there had been a mistake. It has
 * the lid on its back still, and the bell, and one of the coins. Its fingers are worn down to the bone. One unit is HUSK_U metres;
 * +z is the way it faces.
 */
const { abs, atan2, floor, hypot, max, min, PI, sin } = Math;
export const HUSK_U = 0.034;
export const HUSK_BONES = { hip: 25.4, waist: 1.4, neck: [0, 13.2, 2], shoulder: [6.1, 11.2, 0.5], arm: 10.6, grip: 11, wrist: 11, leg: [2.6, 0, 0], thigh: 12, shin: 11.2, sole: 2.2 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const HIDE = [0x1c1719, 0x352c2d, 0x544847, 0x776963, 0x9a8b7e, 0xbcae9c];
const LINEN = [0x2c2820, 0x4a4436, 0x6c6450, 0x8e8570, 0xada48c, 0xcac2a8];
const EARTH = [0x140d08, 0x261a10, 0x3b2a1b, 0x553e29, 0x70563a];
const BONE = [0x4a3f30, 0x776850, 0xa39273, 0xccbd98, 0xece2c4];
const WOOD = [0x14100d, 0x282019, 0x3e3328, 0x584a39, 0x746349, 0x94825f];
const IRON = [0x120f0e, 0x2a1f1a, 0x4c3224, 0x77492c, 0x9c6438];
const BRASS = [0x33240c, 0x624818, 0x98722a, 0xd0a648, 0xf8dc88];
const CROSS = [0x34090a, 0x561012, 0x74181a, 0x8e2220];
const HAIR = [0x120f0e, 0x29231f, 0x453c34, 0x675b4e];
const MOSS = [0x1c2414, 0x323f20, 0x4e6030, 0x708244];
const CAP = [0x6c5c54, 0xa08c80, 0xd0beb0, 0xf0e4d8];
const DARK = 0x0a0808;
const SOUL = [0xe4fff8, 0x8cf8e6, 0x34d4bc, 0x149684].map((c) => c | GLOW);

/** What it was buried in: grey where it creases. And there is earth on whatever looks up, `k` 1 a good deal. */
const muck = (q, k) => vnoise(q.x * 0.55, q.y * 0.55, q.z * 0.55, 951) + 0.34 * max(0, q.ny) + k * 0.3 > 0.86;
const earth = (q, more = 0) => toneAt(EARTH, lit(q, more, { mottle: 0.3, size: 0.9 }));
const linen = (q, more = 0, k = 0.2) => (muck(q, k) ? earth(q, 0.06) : cloth(LINEN, q, more, { base: 0.54, top: 0.22, front: 0.06, fold: 0.4, mottle: 0.1 }));
const hide = (q, more = 0, k = 0) => (muck(q, k) ? earth(q) : toneAt(HIDE, lit(q, more, { base: 0.5, top: 0.24, front: 0.08, fold: 0.5, mottle: 0.2, size: 1.4 })));
const bone = (q, more = 0) => boneC(BONE, q, more, 0.5);
const iron = (q, more = 0) => toneAt(IRON, lit(q, more - (vnoise(q.x, q.y, q.z, 953) > 0.6 ? 0.16 : 0), { base: 0.46, top: 0.3, fold: 0.4, size: 0.9 }));
const brass = (q, more = 0) => toneAt(BRASS, lit(q, more, { base: 0.48, top: 0.36, front: 0.12, fold: 0.44, mottle: 0.16, size: 1 }));
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
const K = 2;
const FINE = 2.3;

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

/** There is nothing between its ribs and its hips but its back. */
const TRUNK = loft('hide', 'y', [[-2.6, 0, -0.2, 3.4, 2.2, 2.3], [1, 0, -0.5, 3, 1.7, 2.2], [4, 0, -0.1, 4.3, 2.8, 2.9], [7.6, 0, 0.1, 5.5, 3.4, 3.5], [10.6, 0, 0.2, 5.3, 2.8, 3.4], [12.6, 0, 0.9, 3.2, 2, 2.6], [14, 0, 1.5, 1.8, 1.5, 1.7]]);
/** Where the shirt has gone from its breast, and from its left side: below 0 inside. */
const gape = (x, y, z) => hypot((atan2(x, z) + 0.3 + 0.03 * (y - 7)) / 1.2, (y - 6) / 5.4) - 1 + 0.36 * (vnoise(x * 0.8, y * 0.8, z * 0.8, 955) - 0.5);
const SHIRT = worked(TRUNK, (x, y, z) => 0.24 * sin(atan2(x, z) * 9 + y * 0.2) * clamp01((11 - y) / 5));
/** The rope that holds the lid on: over its left shoulder and under its right arm. */
const roped = (x, y) => abs(0.827 * x + 0.562 * y - 3.3);
const RIBS = [10.6, 8.9, 7.2, 5.5, 4];
const rib = (s, y, i) => {
  // One of them has gone.
  const n = s < 0 && i === 2 ? 0.42 : 1;
  return path('rib', [[s * (5 - i * 0.12), y + 0.9, 0.2], [s * (4.4 - i * 0.12), y + 0.3, 2.4], ...(n < 1 ? [[s * 3.6, y, 3]] : [[s * 2.3, y - 0.4, 3.6 - i * 0.08], [s * (0.5 + (i > 2 ? (i - 2) * 0.7 : 0)), y - 0.5 + (i > 2 ? -0.3 : 0.4), 3.5]])], 0.52, 0.4, H);
};
const chest = () => ({
  K, box: [-8.4, 8.4, -3, 15.6, -5.4, 6], blend: 0.7, shell: 0.3, core: HIDE[0],
  shapes: [
    less(TRUNK, ell('', [-0.2, 6.6, 2], [4.2, 4.7, 3.2])), path('spine', [[0, -2.4, -0.6], [0, 1.6, -0.9], [0, 4, -0.6]], 1.25, 1.3),
    ell('soul', [-0.2, 6.6, 1.1], [2.2, 3, 1.3], H),
    ...[-1, 1].flatMap((s) => RIBS.map((y, i) => rib(s, y, i))), slab('rib', [0, 8.6, 3.4], [0.55, 2.6, 0.4], 0.3), pair(path('rib', [[0.7, 12, 3], [3, 12.7, 2.4], [5.6, 12.2, 0.8]], 0.5, 0.5, H)),
    { tag: 'shirt', hard: true, d: (x, y, z) => max(abs(SHIRT.d(x, y, z) - 0.7) - 0.42, y - 12.4, -gape(x, y, z) * 4) },
    // A collar somebody ironed.
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x / 1.05, z - 0.9) - 3 - (y - 12.4) * 0.5 + 0.24 * sin(atan2(x, z - 0.9) * 10)) - 0.36, 12 - y, y - 13.8 - 0.3 * sin(atan2(x, z - 0.9) * 3 + 1), z > 1.4 ? 1.7 - abs(x + 0.4) : -9) },
    { tag: 'rope', hard: true, d: (x, y, z) => max(abs(SHIRT.d(x, y, z) - 1.62) - 0.5, roped(x, y) - 0.72, y - 13) },
    // What it came up through, and what has come up on it.
    ell('clod', [-4.6, 12.4, -0.6], [1.7, 0.9, 1.6]), ell('clod', [3.6, 12.6, -1.4], [1.9, 0.8, 1.4]), path('stem', [[4.6, 12.4, 0], [4.9, 14, 0.2]], 0.34, 0.3, H), ell('cap', [4.9, 14.3, 0.2], [1.05, 0.55, 1.05], H), path('stem', [[3.2, 12.8, 0.4], [3.1, 13.7, 0.8]], 0.28, 0.24, H), ell('cap', [3.1, 13.9, 0.8], [0.72, 0.42, 0.72], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'soul') { const r = hypot(x, (y - 6.6) * 0.7); return SOUL[r < 0.5 ? 0 : r < 1.2 ? 1 : 2]; }
    if (tag === 'rib') return q.nz < -0.3 ? 0x1f8a7c : bone(q, 0.06);
    if (tag === 'spine') return abs((((y / 1.5) % 1) + 1) % 1 - 0.5) < 0.16 ? HIDE[0] : toneAt(HIDE, lit(q, 0.1));
    if (tag === 'rope') return toneAt(LINEN, lit(q, -0.2 + (abs((((x * 0.9 - y * 1.1 + z) % 1) + 1) % 1 - 0.5) < 0.2 ? -0.26 : 0)));
    if (tag === 'clod') return earth(q, vnoise(x * 2, y * 2, z * 2, 957) > 0.66 ? 0.24 : 0);
    if (tag === 'stem' || tag === 'cap') return toneAt(CAP, lit(q, tag === 'cap' && q.ny < -0.2 ? -0.4 : 0.1));
    if (tag === 'collar') return inward(q) ? LINEN[0] : linen(q, y > 13.3 ? 0.14 : -0.04, 0.1);
    if (tag === 'shirt') {
      if (gape(x, y, z) < 0.12) return LINEN[1];
      // One button, and it is done up.
      if (z > 0 && hypot(x + 0.5, y - 0.6) < 0.5) return BONE[4];
      return linen(q, 0.1 * sin(atan2(x, z) * 9 + y * 0.2), 0.26);
    }
    // Inside it, by its own light.
    if (z > -2 && hypot(x / 4.6, (y - 6.6) / 5) < 1 && q.nz > 0) return [0x0a2826, 0x0e3f3a, 0x145c54][floor(3 * clamp01(1.1 - hypot(x, y - 6.6) / 4.6) * 0.99)];
    return hide(q, -0.06);
  },
});

const hips = () => ({
  K, box: [-5, 5, -4.6, 2, -4.4, 4.4], blend: 0.8, core: HIDE[0],
  shapes: [loft('shirt', 'y', [[-4.4, 0, 0, 3.5, 2.5, 2.7], [-1, 0, 0, 3.8, 2.5, 2.8], [1.6, 0, -0.3, 3.1, 1.9, 2.3]])],
  paint: (q) => (q.d > 0 ? 0 : linen(q, -0.24, 0.1)),
});

/** The shirt, to its knees where there is still any. */
const HEM = -17.4;
const TAIL = loft('shirt', 'y', [[HEM - 1, 0, -0.4, 5.9, 4.9, 5.3], [-11, 0, -0.3, 5.3, 4.2, 4.7], [-5, 0, -0.1, 4.6, 3.3, 3.8], [-1, 0, 0, 4, 2.8, 3.1], [1.4, 0, -0.3, 3.5, 2.3, 2.7]]);
const FOLDS = 11;
const HUNG = worked(TAIL, (x, y, z) => (0.5 * sin(atan2(x, z) * FOLDS + 0.4) + 0.2 * sin(atan2(x, z) * 4 + 1)) * clamp01(-y / 9));
/** Torn, and two of the tears run up a long way. */
const TEARS = [[0.5, 8.4, 0.19], [-1.15, 5, 0.13], [2.2, 6.4, 0.16], [-2.5, 4, 0.12]];
const hemAt = (x, z) => {
  const a = atan2(x, z);
  // It has gone in front, where its knees go.
  let up = 2.6 * vnoise(sin(a) * 4, 3, Math.cos(a) * 4, 959) + 6.4 * max(0, Math.cos(a)) ** 1.5;
  for (const [at, h, w] of TEARS) { const d = abs(atan2(sin(a - at), Math.cos(a - at))) / w; if (d < 1) up = max(up, h * (1 - d)); }
  return HEM + up;
};
const skirts = () => ({
  K: 1.8, box: [-8, 8, HEM - 0.4, 1.6, -7.6, 7], blend: 0.2, core: LINEN[0],
  shapes: [{ tag: 'shirt', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.56, y - 1.1, hemAt(x, z) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (inward(q) && HUNG.d(x, y, z) < 0) return LINEN[0];
    const v = y - hemAt(x, z);
    if (v < 0.5) return EARTH[1];
    // It has knelt in it.
    const k = clamp01((-y - 7) / 10);
    return linen(q, 0.12 * sin(atan2(x, z) * FOLDS + 0.4) - 0.12 * k, 0.14 + 0.62 * k);
  },
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

/** The middle of an eye, and of the coin that lies on one. */
export const EYE = [1.42, 4.3, 3.05];
export const JAW = [0, 1.9, -0.2];
const SKULL = ell('hide', [0, 5.1, -0.3], [3.05, 3.6, 3.6]);
const HOLES = [-1, 1].map((s) => ell('', [s * EYE[0], EYE[1], 3.5], [1.05, 0.95, 1.6]));
const head = () => ({
  K: FINE, box: [-5, 5, -7.4, 12, -7, 5.4], blend: 0.5, core: HIDE[0],
  shapes: [
    path('neck', [[0, -3.4, -0.9], [0, 1.6, -0.9]], 1.15, 1.25), pair(path('neck', [[1.1, -2.8, 0.6], [1.9, 2.6, -0.9]], 0.34, 0.4)),
    ...[SKULL, ell('hide', [0, 3, 1.2], [2.2, 1.9, 2.2]), path('hide', [[-2.4, 5.3, 2.1], [0, 5.6, 3.2], [2.4, 5.3, 2.1]], 0.6, 0.6), pair(ell('hide', [2.05, 2.85, 2.1], [0.9, 0.6, 1])), loft('hide', 'y', [[0.7, 0, 1.7, 1.35, 1.35, 1.4], [1.8, 0, 1.6, 1.5, 1.6, 1.5], [3, 0, 1.6, 1.4, 1.5, 1.5]])].map((s) => less(s, ...HOLES, ell('', [0, 2.7, 3.5], [0.5, 0.75, 0.9]))),
    ell('soul', [-EYE[0], EYE[1], 2.3], [0.62, 0.62, 0.6], H),
    // What was tied round its head to keep its mouth shut, the knot on top.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x / 1, (y - 4.6) / 1.24) - 3.45) - 0.36, abs(z + 0.2 + 0.1 * (y - 5)) - 0.95, 0.2 - y) }, ell('band', [0.3, 9.2, -0.2], [0.9, 0.62, 0.8], H), path('band', [[0.6, 9.3, -0.2], [2.4, 10.4, -0.5], [3.4, 9.2, -0.9]], 0.55, 0.4, { hard: true, flat: 0.5 }), path('band', [[0, 9.3, -0.2], [-1.6, 10.8, 0], [-2.2, 10.2, 0.2]], 0.5, 0.36, { hard: true, flat: 0.5 }),
    // It has gone on growing.
    ...[[-2.9, 5.4, -1.6, -3.6, -3.4], [-2.3, 6.6, -2.8, -3.1, -5.8], [-1.2, 7, -3.5, -1.7, -7], [0.1, 7.2, -3.7, 0.2, -5.6], [1.3, 7, -3.4, 1.6, -7], [2.4, 6.4, -2.7, 2.8, -4.6], [2.9, 5.2, -1.6, 3.7, -5.4], [-3, 6.4, 0.9, -3.8, -1.4]].map(([x, y, z, a, b]) => path('hair', [[x * 0.8, y + 1.6, z * 0.8], [x * 1.06, y - 1.4, z * 1.1], [a, b, z * 0.9 - 0.5]], 0.78, 0.26, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'soul') return SOUL[hypot(x + EYE[0], y - EYE[1]) < 0.3 ? 0 : 1];
    if (tag === 'band') return linen(q, 0.06, 0.02);
    if (tag === 'hair') return toneAt(HAIR, lit(q, 0.1 * sin(y * 0.7 + x * 3)));
    if (tag === 'neck') return hide(q, -0.12);
    if (z > 0.6) {
      const e = hypot((abs(x) - EYE[0]) / 1.12, (y - EYE[1]) / 1.02);
      if (e < 1) return x < 0 ? (e < 0.7 ? 0x0f4a44 : 0x0c2624) : DARK;
      if (hypot(x / 0.62, (y - 2.7) / 0.9) < 1) return DARK;
      // Its teeth, which its lips no longer cover.
      if (y < 1.75 && z > 1.4 && abs(x) < 1.6) return abs((((x * 1.35 + 20.2) % 1) + 1) % 1 - 0.5) > 0.34 ? DARK : BONE[x > 0.7 && x < 1.3 ? 1 : 4];
      if (y < 2.3 && z > 1.6 && abs(x) < 1.9) return HIDE[1];
      if (hypot(abs(x) - 2.1, (y - 1.8) * 0.8) < 0.7) return HIDE[1];
    }
    return hide(q, 0.1, -0.2);
  },
});
/** And its jaw, with the rest of the strip under it. */
const jaw = () => ({
  K: FINE, box: [-4.2, 4.2, -4.4, 2, -2, 4.6], blend: 0.4, core: HIDE[0],
  shapes: [
    path('hide', [[-2.5, 0.6, -0.2], [-2.3, -1.4, 0.4], [-1.3, -2.3, 2.3], [0, -2.5, 3]], 0.62, 0.72), path('hide', [[2.5, 0.6, -0.2], [2.3, -1.4, 0.4], [1.3, -2.3, 2.3], [0, -2.5, 3]], 0.62, 0.72), slab('teeth', [0, -1.55, 2.75], [1.3, 0.45, 0.4], 0.25),
    path('band', [[-3.1, 0.6, 0], [-3, -1.6, 0.2], [-1.8, -3.1, 0.6], [0, -3.5, 0.8], [1.8, -3.1, 0.6], [3, -1.6, 0.2], [3.1, 0.6, 0]], 0.44, 0.44, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'band') return linen(q, 0.06, 0.02);
    if (q.tag === 'teeth') return abs((((q.x * 1.35 + 20) % 1) + 1) % 1 - 0.5) > 0.34 || (q.x < -0.5 && q.x > -1.2) ? DARK : BONE[3];
    return hide(q, -0.02, -0.2);
  },
});
/** For the ferryman. */
export const COIN = 1.12;
const coin = () => ({
  K: 2.9, box: [-1.4, 1.4, -1.4, 1.4, -0.5, 0.5], blend: 0.05, core: BRASS[1],
  shapes: [{ tag: 'coin', hard: true, d: (x, y, z) => max(hypot(x, y) - COIN, abs(z) - 0.26) }],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) > 0.84 ? BRASS[3] : abs(q.x) < 0.2 || abs(q.y - 0.15) < 0.2 ? BRASS[1] : BRASS[4]),
});

/* ------------------------------------------------------------ what it lay under ------------------------------------------------------------ */

/** Where the lid is made fast between its shoulders; and on the lid, where the bell hangs. */
export const LID_AT = [0, 9, -4.6];
export const LID = { top: 13.6, foot: -17, wide: 6 };
export const BELL_AT = [-8.4, 15.8, 3];
const half = (y) => (y > 6.4 ? 6 - (y - 6.4) * 0.34 : 3.3 + (y - LID.foot) * (2.7 / 23.4));
/** Below 0 where a piece of it is gone: a corner of the foot, and a hole its fist made. */
const gone = (x, y) => min(hypot((x - 2.7) / 1.8, (y - 1.2) / 2.3) - 1 + 0.5 * (vnoise(x * 1.1, y * 1.1, 1, 961) - 0.5), (x * 0.9 + (y - LID.foot) * 0.8 + 0.3 + 1.5 * vnoise(x * 1.6, y * 0.3, 2, 963)) / 2);
const board = (x) => floor(x / 3.1 + 0.5 + 20) - 20;
const lid = () => ({
  K: 2, box: [-9.6, 6.8, -20.4, 19, -2, 5], blend: 0.1, core: WOOD[0],
  shapes: [
    { tag: 'wood', hard: true, d: (x, y, z) => max(abs(z + 0.14 * abs(board(x))) - 0.62, abs(x) - half(y), y - LID.top + 0.25 * abs(board(x) * 2 + 1), LID.foot + 0.4 * abs(board(x)) - y, -gone(x, y) * 2) },
    // A moulding round the edge of it, on the side that was to be seen.
    { tag: 'edge', hard: true, d: (x, y, z) => max(abs(z + 0.8) - 0.5, abs(half(y) - 0.6 - abs(x)) - 0.55, y - LID.top + 0.6, LID.foot - y, -gone(x, y) * 2) },
    // Nails: they were long ones.
    ...[[-4.8, 8.4, 0.3], [4.9, 8, -0.3], [-4.6, 1, 0.5], [-3.7, -8, -0.2], [3.7, -8.6, 0.4], [3.1, -14, -0.3]].flatMap(([x, y, r]) => [path('nail', [[x, y, 0.4], [x + r * 0.4, y + r, 1.7], [x + r, y + r * 1.8, 2.5]], 0.32, 0.18, H), ell('nail', [x, y, -1.1], [0.5, 0.5, 0.4], H)]),
    slab('plate', [0, 10.4, -1], [1.9, 1, 0.4], 0.2),
    // The arm the bell hangs from.
    path('nail', [[-3.2, 7.6, -1], [-4, 12, -1.1], [-5.2, 16, -0.7], [-6.8, 17.6, 1], [-8.2, 17.4, 2.6], [-8.4, 15.8, 3.1]], 0.52, 0.4, H), slab('nail', [-3.4, 8.8, -1.1], [0.9, 1.6, 0.36], 0.2),
    // Roots, that had just got hold.
    ...[[-2.4, -16, -1.2, -19.4], [0.4, -16.6, 1.2, -20], [-0.9, -16.4, -0.6, -18.6]].map(([x, y, a, b]) => path('root', [[x, y + 3, 0.7], [x * 1.1, y - 0.6, 0.8], [a, b, 0.4]], 0.42, 0.14, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'nail') return iron(q);
    if (tag === 'root') return toneAt(EARTH, lit(q, 0.3));
    if (tag === 'plate') return hypot(x, 0) < 1.5 && abs(abs(y - 10.4) - 0.36) < 0.16 && z < -1.2 ? BRASS[0] : brass(q, -0.16);
    const g = gone(x, y);
    if (g < 0.14) return WOOD[5];
    if (tag === 'wood' && z < 0 && q.nz < 0.2) {
      // The cross they put on the doors, and on these.
      const worn = vnoise(x * 1.2, y * 0.5, 3, 965);
      if (((abs(x) < 1.05 && y > -9.4 && y < 8.4) || (abs(y - 3.2) < 1.1 && abs(x) < 4)) && worn < 0.7) return y < -7 && worn > 0.4 ? CROSS[1] : CROSS[worn > 0.5 ? 1 : worn > 0.3 ? 2 : 3];
      if (y < -8 && (abs(x - 0.4) < 0.3 || (abs(x + 0.7) < 0.3 && y > -12.4)) && y > -15) return CROSS[1];
    }
    if (muck(q, z > 0 ? 0.4 : 0.02)) return earth(q);
    if (vnoise(x * 0.4, y * 0.3, z, 967) > (y < -8 ? 0.58 : 0.8)) return toneAt(MOSS, lit(q, 0, { mottle: 0.4, size: 0.7 }));
    const seam = abs(((x / 3.1 + 0.5) % 1 + 1) % 1 - 0.5) > 0.44;
    // Its grain runs down it.
    return seam && tag === 'wood' ? WOOD[0] : toneAt(WOOD, lit(q, (vnoise(x * 1.7, y * 0.18, board(x) * 5, 969) - 0.5) * 0.5 + (tag === 'edge' ? 0.12 : 0), { mottle: 0.1 }));
  },
});
/** The bell, from where it hangs: how far down its lip is, and what is in it. */
export const BELL = { lip: -4, tongue: -4.5 };
const BODY = loft('bell', 'y', [[BELL.lip, 0, 0, 2.15, 2.15, 2.15], [-3.3, 0, 0, 1.75, 1.75, 1.75], [-2, 0, 0, 1.4, 1.4, 1.4], [-1, 0, 0, 1.1, 1.1, 1.1], [-0.5, 0, 0, 0.5, 0.5, 0.5]], { hard: true });
const bell = () => ({
  K: 2.5, box: [-2.6, 2.6, -4.4, 1, -2.6, 2.6], blend: 0.05, core: BRASS[0],
  shapes: [less(cut(BODY, (x, y) => BELL.lip - y), loft('', 'y', [[-5, 0, 0, 1.75, 1.75, 1.75], [-3.3, 0, 0, 1.3, 1.3, 1.3], [-1.6, 0, 0, 0.8, 0.8, 0.8]])), hoop('bell', [0, 0, 0], 0.6, 0.26, 'x')],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.z) < 1.5 && inward(q) ? BRASS[0] : abs(q.y + 3.1) < 0.24 ? BRASS[1] : vnoise(q.x, q.y, q.z, 971) > 0.72 ? 0x4c7a62 : brass(q, 0.1)),
});
const clapper = () => ({ K: 2.5, box: [-0.9, 0.9, -5.4, 0.2, -0.9, 0.9], blend: 0.1, core: IRON[0], shapes: [path('nail', [[0, -0.8, 0], [0, -4, 0]], 0.24, 0.24, H), ell('nail', [0, -4.3, 0], [0.66, 0.7, 0.66], H)], paint: (q) => (q.d > 0 ? 0 : iron(q)) });
/** A length of the string: one unit of it, hung by its end. */
const string = () => ({ K: 4, box: [-0.5, 0.5, -1.05, 0.05, -0.5, 0.5], blend: 0.05, core: LINEN[1], shapes: [path('string', [[0, 0, 0], [0, -1, 0]], 0.2, 0.2, H)], paint: (q) => (q.d > 0 ? 0 : LINEN[q.nz > 0.3 ? 3 : 2]) });

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

/** Its right arm has the sleeve still, and the left has a rag of it. */
const cuffAt = (s, x, z) => (s > 0 ? -8.4 : -2.6) + 1.9 * vnoise(sin(atan2(x, z)) * 3 + 5, s, Math.cos(atan2(x, z)) * 3, 973);
const SLEEVE = loft('shirt', 'y', [[-10, 0, 0, 2.5, 2.6, 2.6], [-6, 0, 0, 2.3, 2.4, 2.4], [-2, 0, 0, 2.3, 2.4, 2.4], [1, 0, 0, 1.9, 2.1, 2.1], [2.4, 0, 0, 0.8, 1, 1]]);
const arm = (s) => () => ({
  K, box: [-3.4, 3.4, -11.8, 3, -3.4, 3.4], blend: 0.7, core: HIDE[0],
  shapes: [
    loft('hide', 'y', [[-10.6, 0, 0, 1.15, 1.25, 1.25], [-8, 0, 0, 1.05, 1.1, 1.1], [-4.4, 0, 0.1, 1.3, 1.5, 1.3], [-1, 0, 0, 1.6, 1.7, 1.7], [1, 0, 0, 1.4, 1.5, 1.5]]), ell('hide', [0, -10.6, -0.3], [1.25, 1.1, 1.35]),
    { tag: 'shirt', hard: true, d: (x, y, z) => max(abs(worked(SLEEVE, (a, b, c) => 0.22 * sin(atan2(a, c) * 6 + b * 0.4)).d(x, y, z)) - 0.42, cuffAt(s, x, z) - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'shirt') return inward(q) && q.y < -2 ? LINEN[0] : q.y - cuffAt(s, q.x, q.z) < 0.5 ? LINEN[1] : linen(q, 0.02, 0.22);
    return hide(q, abs((((atan2(q.x, q.z) * 1.6 + q.y * 0.05) % 1) + 1) % 1 - 0.5) < 0.12 ? -0.2 : 0.02, 0.1);
  },
});
/** Skin as far as it goes, and then what was under it. */
const fore = (s) => () => ({
  K: 2.1, box: [-2.2, 2.2, -11.6, 2, -2.4, 2.4], blend: 0.4, core: HIDE[0],
  shapes: [
    cut(loft('hide', 'y', [[-8, 0, 0, 0.9, 1.2, 1.2], [-5, 0, 0, 1.05, 1.35, 1.35], [-2, 0, 0, 1.3, 1.5, 1.5], [1, 0, 0, 1.2, 1.35, 1.35]]), (x, y, z) => -5.6 + 2.4 * (vnoise(x * 1.5, 1, z * 1.5 + s * 4, 975) - 0.5) - y),
    path('bone', [[0, -2, 0.6], [0.1 * s, -6, 0.95], [0, -10.4, 0.55]], 0.56, 0.5), path('bone', [[0, -2, -0.6], [-0.1 * s, -6, -0.9], [0, -10.2, -0.55]], 0.48, 0.44), ell('bone', [0, -10.6, 0], [0.9, 0.7, 1.15]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? (q.y < -8 && muck(q, 0.5) ? earth(q) : bone(q, 0.02)) : q.y < -4.8 + (vnoise(q.x * 1.5, 1, q.z * 1.5 + s * 4, 975) - 0.5) * 2.4 ? HIDE[0] : hide(q, 0, 0.3)),
});
/** Its fingers, which it wore down on the way: how long the hand is, from the wrist to the ends of them. */
export const CLAW = 6.6;
const FINGERS = [[-1.35, 5.7], [-0.48, CLAW], [0.42, 6.3], [1.28, 5.2]];
const hand = (s) => () => ({
  K: FINE, box: [-3.2, 3.2, -7.4, 1.6, -3.2, 3.6], blend: 0.3, core: BONE[0],
  shapes: [
    ell('bone', [0, -0.5, 0], [0.75, 0.9, 1.3]),
    ...FINGERS.flatMap(([z, L]) => { const pts = [[0, -0.8, z * 0.7], [0, -2.5, z], [-s * 0.3, -2.5 - (L - 2.5) * 0.42, z * 1.35], [-s * 1.3, -L * 0.92, z * 1.55], [-s * 2, -L, z * 1.55]]; return [path('bone', pts.slice(0, 3), 0.42, 0.4, H), path('nail', pts.slice(2), 0.42, 0.14, H), ell('bone', pts[1], [0.54, 0.5, 0.54], H), ell('bone', pts[2], [0.5, 0.46, 0.5], H)]; }),
    path('bone', [[0, -0.6, 0.9], [-s * 0.5, -1.9, 2.2]], 0.44, 0.4, H), path('nail', [[-s * 0.5, -1.9, 2.2], [-s * 1.5, -3.4, 2.9]], 0.42, 0.14, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'nail') { const k = q.shape.along(q.x, q.y, q.z); return k > 0.72 ? EARTH[0] : k > 0.4 ? EARTH[2] : bone(q, -0.14); }
    return muck(q, 0.36) ? earth(q) : bone(q, 0.04);
  },
});

const thigh = () => () => ({ K: 1.9, box: [-2.8, 2.8, -13.4, 2.4, -2.8, 2.8], blend: 0.8, core: HIDE[0], shapes: [loft('hide', 'y', [[-11.6, 0, 0, 1.2, 1.3, 1.3], [-7, 0, 0, 1.45, 1.6, 1.6], [-2, 0, 0, 1.9, 2.1, 2.1], [1, 0, 0, 1.9, 2, 2]]), ell('hide', [0, -12, 0.3], [1.5, 1.45, 1.55])], paint: (q) => (q.d > 0 ? 0 : hide(q, 0, q.y < -10.6 ? 0.5 : 0)) });
const shin = (s) => () => ({
  K: 2.1, box: [-2.4, 2.4, -12, 1.8, -2.6, 2.6], blend: 0.5, core: HIDE[0],
  shapes: [
    loft('hide', 'y', [[-11, 0, 0, 0.9, 0.95, 1.05], [-7, 0, -0.1, 1.05, 1, 1.3], [-3, 0, -0.2, 1.3, 1.2, 1.7], [0.6, 0, 0, 1.3, 1.4, 1.3]]), path('bone', [[0, -0.6, 1], [0, -5, 0.9], [0, -10.4, 0.6]], 0.42, 0.36),
    // The end of what they wound it in.
    ...(s > 0 ? [{ tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, z + 0.05) - 1.62) - 0.34, abs(((y + 0.5 * atan2(x, z) / PI) / 1.5 % 1 + 1) % 1 - 0.5) * 1.5 - 0.52, y + 5.2, -10 - y) }] : []),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? linen(q, 0, 0.4) : q.tag === 'bone' ? bone(q, -0.1) : hide(q, -0.02, 0.3)),
});
const foot = (s) => () => ({
  K: 2, box: [-2.2, 2.2, -2.3, 1.8, -2.8, 5.8], blend: 0.5, core: HIDE[0],
  shapes: [
    path('hide', [[0, 0.8, -0.1], [0, -0.7, 0]], 0.95, 1), path('hide', [[0, -1.2, -1.4], [s * 0.1, -0.9, 1], [s * 0.15, -1.4, 3]], 0.95, 0.85),
    ...[-0.95, -0.3, 0.32, 0.92].map((x, i) => path('toe', [[(x + 0.08) * s, -1.3, 2.6], [(x * 1.25 + 0.1) * s, -1.1, 3.9], [(x * 1.35 + 0.1) * s, -1.75, 5.1 - 0.22 * i]], 0.42, 0.28, H)),
  ].map((o) => cut(o, (x, y) => -HUSK_BONES.sole - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'toe' ? (q.shape.along(q.x, q.y, q.z) > 0.8 ? EARTH[0] : bone(q, -0.1)) : hide(q, 0, 0.5)),
});

const ONCE = { chest, hips, skirts, head, jaw, coin, lid, bell, clapper, string };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function graveHuskForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], HUSK_U, list));
}
