import { carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { boneC } from './boneForm.js';
import { cloth, cut, fist, lit, metal, palm, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Mortimer Vane, the Gravewright of Castle Hollowmere, carved in pieces over the kit's man. He is a sexton of the old sort: a long black
 * coat with a cape to it, mourning in his hatband down to the small of his back, white gloves, whiskers, and three coffin nails held ready
 * between his lips. There are three candles stuck to the brim of his hat, and one that nobody sees, stuck to the top of his head. He
 * carries a spade with both its edges ground, his lantern, a coil of rope to let them down by; and on his back the next one, with
 * somebody in it. One unit is GRAVE_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt } = Math;
export const GRAVE_U = 0.0325;
export const GRAVE_BONES = { hip: 28.4, waist: 1.6, neck: [0, 14.6, 3], shoulder: [7.4, 11.4, 0.4], arm: 12.4, grip: 12.6, wrist: 12.6, leg: [3.1, 0, 0], thigh: 13.4, shin: 12.8, sole: 2.2 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const COAT = [0x0f0e14, 0x1c1a23, 0x2b2833, 0x3d3945, 0x554f5a, 0x7b737a];
const EARTH = [0x170f09, 0x2a1d12, 0x40301f, 0x5a452f, 0x776045];
const MOURNING = [0x150a1b, 0x26132f, 0x3d2048, 0x583265, 0x775085];
const GLOVE = [0x3b392f, 0x5e5b4e, 0x868270, 0xaea995, 0xd2ccb8, 0xeeead8];
const SKIN = [0x4a4346, 0x776d69, 0xa3988c, 0xc8bdab, 0xe4dac6, 0xf8f0de];
/** He blacks it. */
const HAIR = [0x0d0b10, 0x1a171f, 0x2c2731, 0x443d48, 0x6e6670];
const WOOD = [0x1c1009, 0x351f11, 0x54341d, 0x764b2c, 0x99683e, 0xc4935c];
const STEEL = [0x101216, 0x20232a, 0x383d46, 0x575e69, 0x858e9a, 0xc4ccd4];
const BRASS = [0x33240c, 0x624818, 0x98722a, 0xd0a648, 0xf8dc88];
const WAX = [0x7c7458, 0xaca27e, 0xd6cca6, 0xf4eed2];
const LEATHER = [0x140d09, 0x281a11, 0x40291a, 0x5b3c26, 0x7a5535];
const ROPE = [0x3a2f1f, 0x5d4c33, 0x84704e, 0xab966c];
const BONE = [0x4a3f30, 0x776850, 0xa39273, 0xccbd98, 0xece2c4];
const DARK = 0x0a0808;
const SOUL = [0xe4fff8, 0x8cf8e6, 0x34d4bc, 0x149684].map((c) => c | GLOW);

const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
const wave = (v, step) => abs((((v / step) % 1) + 1) % 1 - 0.5);
const earth = (q, more = 0) => toneAt(EARTH, lit(q, more, { mottle: 0.3, size: 0.9 }));
/** Black, and gone at the seams; `mud` 0 none of it earth, 1 all. */
const coat = (q, more = 0, mud = 0) => {
  if (mud > 0 && vnoise(q.x * 0.5, q.y * 0.4, q.z * 0.5, 1001) + 0.18 * q.ny < mud * 1.1) return earth(q, 0.04);
  return cloth(COAT, q, more, { base: 0.42, top: 0.3, front: 0.06, fold: 0.4, mottle: 0.1 });
};
const mourning = (q, more = 0) => cloth(MOURNING, q, more, { base: 0.44, top: 0.26, fold: 0.4 });
const glove = (q, more = 0) => cloth(GLOVE, q, more - (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 1003) > 0.66 ? 0.16 : 0), { base: 0.56, top: 0.2, fold: 0.44 });
const steel = (q, more = 0) => metal(STEEL, q, more);
const brass = (q, more = 0) => toneAt(BRASS, lit(q, more, { base: 0.48, top: 0.36, front: 0.12, fold: 0.44, mottle: 0.16, size: 1 }));
const leather = (q, more = 0) => toneAt(LEATHER, lit(q, more, { mottle: 0.16, size: 1.2 }));
const wax = (q, more = 0) => toneAt(WAX, lit(q, more, { base: 0.6, top: 0.2, fold: 0.3, mottle: 0.06 }));
const roped = (q, u) => toneAt(ROPE, lit(q, wave(u, 0.9) < 0.2 ? -0.26 : 0.04));
const wood = (q, x, more = 0) => toneAt(WOOD, lit(q, more + (vnoise(x * 1.7, q.y * 0.16, floor(x / 2.6) * 5, 1005) - 0.5) * 0.46, { base: 0.5, top: 0.2, front: 0, fold: 0.4, mottle: 0.1 }));
const K = 1.9;
const FINE = 2.2;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('coat', 'y', [[-3, 0, 0, 5, 3.6, 3.4], [0.6, 0, 0, 4.7, 3.4, 3.2], [4, 0, 0, 5.5, 3.9, 3.8], [8, 0, 0, 6.7, 4.2, 4.4], [10.8, 0, 0.2, 6.8, 3.8, 4.4], [12.8, 0, 0.8, 4.9, 3.1, 3.6], [14.6, 0, 1.6, 2.6, 2.2, 2.4]]);
const PRESSED = worked(TRUNK, (x, y, z) => 0.16 * sin(atan2(x, z) * 9 + y * 0.2) * clamp01((7 - y) / 6));
/** The cape on his shoulders, in two falls. */
const CAPE = loft('cape', 'y', [[5.4, 0, 0, 8.7, 5.6, 6], [8.4, 0, 0, 8.7, 5.2, 5.7], [11, 0, 0.3, 7.7, 4.4, 5.2], [13, 0, 0.9, 5.4, 3.7, 4.3], [14.8, 0, 1.5, 3.4, 2.9, 3.1]], H);
const capeEnd = (x, z, at) => at + 0.9 * vnoise(sin(atan2(x, z)) * 6, at, cos(atan2(x, z)) * 6, 1007) + 0.05 * abs(x) + (z > 0 ? 0.24 * max(0, 4 - abs(x)) : 0);
/** How far his coat stands open at the breast, at `y`. */
const opens = (y) => (y < 0.8 ? 0 : 0.26 * (y - 0.8));
const chest = () => ({
  K, box: [-10.4, 10.4, -3.4, 18.8, -7.6, 7], blend: 0.8, shell: 0.3, core: COAT[0],
  shapes: [
    PRESSED,
    ...[[6.4, 0.2], [10, 1]].map(([at, out], i) => ({ tag: i ? 'cape2' : 'cape', hard: true, d: (x, y, z) => max(abs(worked(CAPE, (a, b, c) => 0.24 * sin(atan2(a, c) * 12 + i) * clamp01((12.4 - b) / 5)).d(x, y, z) - out) - 0.4, capeEnd(x, z, at) - y, y - 14.4, z > 0 ? opens(y) * 0.8 + 1.4 - abs(x) : -9) })),
    // His collar, up to his ears.
    { tag: 'collar', hard: true, d: (x, y, z) => { const r = hypot(x / 1.06, z - 1.5); return max(abs(r - 3.3 - (y - 13) * 0.42) - 0.42, 12.6 - y, y - 17.8 + (z > -0.5 ? 0.42 * (z + 0.5) : 0), z > 1.5 ? 1.6 + (y - 13) * 0.7 - abs(x) : -9); } },
    // The lapels, and what is between them.
    ...[-1, 1].map((s) => ({ tag: 'lapel', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.9) - 0.42, -z, s * x < 0 ? 9 : abs(s * x - opens(y) - 1.1) - 1.05, 1.4 - y, y - 12.4, 9.4 - y > 0 ? -9 : abs(y - 9.6) < 0.3 && s * x > opens(y) + 1.2 ? 9 : -9) })),
    ell('stock', [0, 11.8, 4.3], [1.9, 1.5, 1]), ell('stock', [-0.9, 10.2, 4.7], [0.9, 1.5, 0.6]), ell('stock', [0.9, 10.4, 4.6], [0.9, 1.3, 0.6]), ell('pin', [0, 11.2, 5.4], [0.55, 0.7, 0.4], H),
    path('chain', [[-2.2, 5.6, 4.5], [-0.8, 4, 4.8], [0.8, 4, 4.8], [2, 5.4, 4.5]], 0.3, 0.3, H),
    // What holds the coffin on: over both his shoulders, and across.
    pair({ tag: 'strap', hard: true, d: (x, y, z) => max(abs(CAPE.d(x, max(5.4, y), z) - 1.6) - 0.46, abs(x - 5 - 0.03 * (y - 8)) - 0.95, 4.2 - y, y < 8 && z < 0 ? 9 : -9) }), pair({ tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.8) - 0.5, abs(x - 4.4 - 0.1 * max(0, 4 - y)) - 0.95, -z, y - 6.4, -2 - y) }),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(CAPE.d(x, 7, z) - 1.4) - 0.46, abs(y - 7.2) - 0.8, -z, abs(x) - 5) }, pair(slab('buckle', [5, 7.2, 6.2], [1.3, 1.3, 0.5], 0.3)),
    ell('skull', [0, 7.6, 7.2], [1.25, 1.2, 0.9], H), slab('skull', [0, 6.4, 7.2], [0.75, 0.6, 0.6], 0.3),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, -1.4, z) - 0.6) - 0.6, abs(y + 1.4) - 1) }, slab('buckle', [0, -1.4, 4.6], [1.5, 1.3, 0.5], 0.3),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'cape': case 'cape2': {
        if (inward(q)) return MOURNING[1];
        const e = y - capeEnd(x, z, tag === 'cape' ? 6.4 : 10);
        return e < 0.55 ? COAT[4] : e < 0.95 ? COAT[0] : coat(q, 0.06, y > 11 ? 0.12 : 0.05);
      }
      case 'collar': return inward(q) ? mourning(q, 0.1) : y > 17 - (z > -0.5 ? 0.42 * (z + 0.5) : 0) ? COAT[4] : coat(q, 0.04);
      case 'lapel': return abs(abs(x) - opens(y) - 1.1) > 0.75 ? COAT[4] : toneAt(COAT, lit(q, 0.14, { mottle: 0.02 }));
      case 'stock': return glove(q, 0.06);
      case 'pin': return SOUL[1];
      case 'chain': return brass(q, 0.2);
      case 'strap': return wave(y + z, 1.6) < 0.1 && abs(abs(x) - 5) < 0.5 ? BRASS[2] : leather(q, 0.06);
      case 'buckle': return brass(q);
      case 'skull': return z > 7.2 && ((hypot(abs(x) - 0.5, y - 7.6) < 0.36) || (abs(x) < 0.2 && abs(y - 6.8) < 0.24)) ? DARK : steel(q, 0.3);
      case 'belt': return leather(q, wave(atan2(x, z) * 5, 1.4) < 0.12 ? -0.3 : 0);
      default:
    }
    if (z > 0 && abs(x) < opens(y) + 0.2) {
      // A waistcoat, half in mourning, buttoned to the top.
      if (abs(x) < 0.42 && wave(y, 1.7) < 0.24) return BRASS[3];
      return abs(x) < 0.3 ? MOURNING[0] : mourning(q, 0.1 + (wave(x, 1) < 0.14 ? 0.14 : 0));
    }
    return coat(q, -0.02);
  },
});

const hips = () => ({
  K, box: [-8.8, 8.8, -8.6, 2, -5, 5], blend: 0.8, core: COAT[0],
  shapes: [
    loft('coat', 'y', [[-5, 0, 0, 4.9, 3.5, 3.6], [-1, 0, 0, 5, 3.4, 3.5], [1.8, 0, 0, 4.7, 3.3, 3.3]]),
    // A coil of the rope they go down on.
    ...[0, 1, 2].map((i) => hoop('rope', [6.4 + i * 0.75, -3.6 - i * 0.3, 0.3 * i], 2.9 + 0.2 * (i % 2), 0.46, 'x', H)), path('rope', [[6.2, -0.6, 0], [8.4, -0.7, 0.3], [8.4, -1.4, 0.4]], 0.44, 0.44, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rope' ? roped(q, atan2(q.y + 3.6, q.z) * 3 + q.x) : coat(q, -0.2)),
});

/** His coat, to the ankle; and what he has been standing in is on it to the knee. */
const HEM = -23;
const TAILS = loft('coat', 'y', [[HEM - 1, 0, -0.6, 9, 6.4, 8.6], [-15, 0, -0.4, 7.7, 5.7, 6.9], [-7, 0, -0.1, 6.4, 4.7, 5.2], [-2, 0, 0, 5.6, 4.1, 4.3], [1.4, 0, 0, 5.1, 3.7, 3.7]]);
const FOLDS = 12;
const HUNG = worked(TAILS, (x, y, z) => (0.56 * sin(atan2(x, z) * FOLDS) + 0.2 * sin(atan2(x, z) * 5 + 1)) * clamp01(-y / 12));
const hemAt = (x, z) => { const a = atan2(x, z); return HEM + 3.4 * max(0, vnoise(sin(a) * 5, 2, cos(a) * 5, 1009) - 0.3) + (vnoise(sin(a) * 14, 5, cos(a) * 14, 1011) > 0.7 ? 1.4 : 0); };
/** Open before him, so that he can put his foot to the spade; and split behind. */
const parted = (x, y, z) => (z > 0 ? 0.7 + 0.13 * max(0, -y - 2) - abs(x) : y < -11 ? 0.34 + 0.05 * (-y - 11) - abs(x) : -9);
const skirts = () => ({
  K: 1.6, box: [-10.8, 10.8, HEM - 0.4, 1.6, -10.4, 8.4], blend: 0.2, core: MOURNING[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.5, y - 0.9, hemAt(x, z) - y, parted(x, y, z)) },
    // The flaps of his pockets, and what is in them.
    ...[-1, 1].map((s) => ({ tag: 'flap', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.8) - 0.4, s * x < 0 ? 9 : abs(atan2(s * x, z) - 0.95) * 5.6 - 2, abs(y + 6.4) - 1.3) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'flap') return y < -7.3 ? COAT[4] : hypot(abs(atan2(x, z)) * 5.6 - 5.3, y + 6.9) < 0.5 ? BRASS[3] : coat(q, 0.08);
    if (inward(q) && HUNG.d(x, y, z) < 0) return y < HEM + 7 ? EARTH[1] : mourning(q, -0.02);
    const v = y - hemAt(x, z);
    if (v < 0.5) return EARTH[1];
    if (z > 0 && parted(x, y, z) > -0.7) return COAT[4];
    // Buttons, where there is anything to button.
    if (z > 0 && y > -6 && abs(abs(x) - 1.9) < 0.42 && wave(y, 2.4) < 0.18) return BRASS[3];
    return coat(q, 0.1 * sin(atan2(x, z) * FOLDS), clamp01((-y - 9.5) / 13) * 0.98);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** From the joint of his head: the middle of an eye, where his jaw turns, where his hat sits, and the flame that is under it. */
export const EYE = [1.5, 4.5, 3];
export const JAW = [0, 1.9, 0];
export const HAT_AT = [0, 8.3, -0.9];
export const CROWN = [0.3, 12.8, -0.8];
const SKULL = ell('skin', [0, 5.6, -0.4], [3.15, 3.6, 3.8]);
const HOLES = [-1, 1].map((s) => ell('', [s * EYE[0], EYE[1], 3.7], [1.15, 0.95, 1.3]));
const head = () => ({
  K: FINE, box: [-6.6, 6.6, -4, 14, -5.4, 7], blend: 0.5, core: SKIN[0],
  shapes: [
    path('neck', [[0, -4, -1.4], [0, 1.8, -0.9]], 1.8, 1.6),
    ...[SKULL, ell('skin', [0, 3.2, 1.3], [2.3, 2.3, 2.3]), path('skin', [[-2.5, 5.7, 2.1], [0, 5.9, 3.3], [2.5, 5.7, 2.1]], 0.66, 0.66), pair(ell('skin', [2.2, 3.3, 2.2], [0.95, 0.7, 1])), loft('skin', 'y', [[0.5, 0, 1.6, 1.5, 1.6, 1.4], [2, 0, 1.5, 1.7, 1.7, 1.5], [3.2, 0, 1.6, 1.5, 1.6, 1.5]])].map((s) => less(s, ...HOLES)),
    path('nose', [[0, 5.2, 3.3], [0, 4.1, 5], [0, 2.7, 5.9], [0, 2.1, 5]], 0.5, 0.7), pair(ell('nose', [0.6, 2.5, 4.5], [0.56, 0.46, 0.7])),
    pair(ell('ear', [3.2, 4.4, -0.5], [0.5, 1.3, 0.9])),
    ...[-1, 1].map((s) => ell('soul', [s * EYE[0], EYE[1] - 0.05, 2.7], [0.72, 0.6, 0.6], H)),
    // Brows he could hang a hat on, and whiskers.
    ...[-1, 1].flatMap((s) => [
      path('hair', [[s * 0.7, 6, 3.8], [s * 2, 6.7, 3.5], [s * 3.5, 7.2, 1.9]], 0.42, 0.16, H),
      ...[[4.8, 0.4, -0.4], [3.6, 1, 0.5], [2.6, 1.5, 1.4], [1.8, 1.7, 2.2]].map(([y, z, d], i) => path('hair', [[s * 2.7, y, z], [s * (3.6 + i * 0.1), y - 1.6, z + 0.3], [s * (4.7 - i * 0.25), y - 3.6 - i * 0.24, z + 0.1 + d * 0.2]], 0.85, 0.2, H)),
      path('hair', [[s * 2.5, 6.2, -2.4], [s * 3.2, 3.6, -3], [s * 3.6, 1, -3.2]], 0.9, 0.24, H), path('hair', [[s * 0.9, 5.6, -3.6], [s * 1.2, 2.8, -4.3], [s * 1.5, 0.2, -4.4]], 0.95, 0.24, H),
    ]),
    // Nails, where a joiner keeps them.
    ...[[-1.1, 1.05, -1.9, 0.5], [-0.65, 0.95, -0.95, 0.1], [-0.15, 1, 0.1, 0.55]].map(([x, y, a, b]) => path('nail', [[x, y, 2.8], [a, b, 5.6]], 0.2, 0.24, H)), ...[[-1.95, 0.48, 5.7], [-0.97, 0.06, 5.7], [0.12, 0.54, 5.7]].map((c) => ell('nail', c, [0.42, 0.42, 0.24], H)),
    // It has been burning there a long time.
    path('wax', [[CROWN[0], 8.2, CROWN[2]], [CROWN[0], 9.4, CROWN[2]], [CROWN[0] + 0.1, 12, CROWN[2]]], 1.5, 0.94, H), hoop('wax', [CROWN[0] + 0.1, 12, CROWN[2]], 0.7, 0.34), path('wick', [[CROWN[0], 11.8, CROWN[2]], [CROWN[0], 12.9, CROWN[2]]], 0.2, 0.18, H), ell('wax', [CROWN[0], 8.9, CROWN[2]], [2.3, 0.7, 2.3], H), path('wax', [[1.8, 9, 0.4], [2.7, 7.6, 1.3], [2.9, 6.6, 1.7]], 0.5, 0.34, H), path('wax', [[-1, 9, -1.4], [-2.4, 8, -1.8], [-2.9, 6.6, -1.9]], 0.5, 0.34, H), path('wax', [[-0.3, 9, 1], [-0.7, 8.4, 2.4], [-0.8, 7.4, 3.1]], 0.46, 0.34, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'soul') return SOUL[hypot(abs(x) - EYE[0], y - EYE[1]) < 0.3 ? 0 : 1];
    if (tag === 'hair') return toneAt(HAIR, lit(q, 0.06 + 0.1 * sin(y * 1.3 + z * 2)));
    if (tag === 'nail') return steel(q, 0.24);
    if (tag === 'wax') return wax(q);
    if (tag === 'wick') return DARK;
    if (tag === 'neck') return toneAt(SKIN, lit(q, -0.24));
    if (z > 0.6) {
      const e = hypot((abs(x) - EYE[0]) / 1.2, (y - EYE[1]) / 1.05);
      if (e < 1) return e < 0.74 ? 0x0f3a36 : 0x3c3436;
      if (abs(y - 1 - 0.1 * abs(x)) < 0.26 && abs(x) < 1.7) return DARK;
      // He has not slept, and he has not eaten.
      if (hypot((abs(x) - EYE[0]) / 1.25, (y - 3.3) / 0.36) < 1) return SKIN[1];
      if (hypot(abs(x) - 2.05, (y - 1.8) * 0.7) < 0.7) return SKIN[1];
      if (abs(abs(x) - 1.2 - 0.25 * (2.6 - y)) < 0.18 && y < 2.8 && y > 1) return SKIN[2];
      if (tag === 'nose' && y < 2.5) return SKIN[2];
    }
    return toneAt(SKIN, lit(q, 0.26, { fold: 0.44 }));
  },
});
/** His chin, and the beard that goes round under it. */
const jaw = () => ({
  K: FINE, box: [-4.6, 4.6, -6.6, 1.6, -2, 5.6], blend: 0.4, core: SKIN[0],
  shapes: [
    path('skin', [[-2.3, 0, 0], [-1.7, -1.9, 1.4], [0, -2.5, 2.9]], 0.7, 1), path('skin', [[2.3, 0, 0], [1.7, -1.9, 1.4], [0, -2.5, 2.9]], 0.7, 1), ell('skin', [0, -2.2, 3.1], [1.15, 1, 0.9]), path('skin', [[-1.2, -1.2, 2.8], [0, -1.2, 3.3], [1.2, -1.2, 2.8]], 0.42, 0.42),
    ...[-2.6, -1.9, -1.1, -0.35, 0.35, 1.1, 1.9, 2.6].map((x, i) => path('hair', [[x, -2 - 0.5 * (1 - abs(x) / 2.6), 2.6 - abs(x) * 0.7], [x * 1.12, -3.6, 2.8 - abs(x) * 0.7], [x * 1.05 + (i % 2 ? 0.3 : -0.2), -5.9 + abs(x) * 0.5, 2.6 - abs(x) * 0.6]], 0.7, 0.18, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? toneAt(HAIR, lit(q, 0.02 + 0.1 * sin(q.x * 4))) : q.y > -1 && q.z > 2.6 && abs(q.x) < 1.3 ? SKIN[2] : toneAt(SKIN, lit(q, 0.06))),
});

/* ------------------------------------------------------------ his hat ------------------------------------------------------------ */

/** On his hat, from the middle of the brim: how high it is, how wide, and where the three wicks are. */
export const HAT = { high: 14.4, brim: 8.6, inner: 4.2 };
const STUCK = [[-1.2, 5.4], [-0.3, 3.2], [0.8, 4.3]].map(([a, h]) => [sin(a) * 6.6, h, cos(a) * 6.5]);
export const WICKS = STUCK.map(([x, h, z]) => [x, h + 1.5, z]);
const brimAt = (x, z) => 0.021 * x * x + (z > 0 ? 0.012 : -0.012) * z * z + 0.3 * sin(atan2(x, z) * 3 + 1);
const STOVE = loft('felt', 'y', [[-0.6, 0, 0, 4.9, 5.1, 5.1], [3, 0, 0, 4.4, 4.6, 4.6], [8, 0.2, -0.2, 4.35, 4.55, 4.55], [12, 0.5, -0.4, 4.8, 5, 5], [HAT.high, 0.7, -0.6, 5.3, 5.5, 5.5]], H);
const INSIDE = loft('', 'y', [[-3, 0, 0, 4.2, 4.4, 4.4], [3, 0, 0, 3.7, 3.9, 3.9], [8, 0.2, -0.2, 3.65, 3.85, 3.85], [13.6, 0.6, -0.5, 4.1, 4.3, 4.3], [18, 0.8, -0.6, 4.4, 4.6, 4.6]]);
/** Somebody has put a fist through the top. */
const holed = (x, z) => hypot(x - 1.6, z - 0.2) - 2.1 - 0.8 * vnoise(x, 1, z, 1013);
const hat = () => ({
  K: FINE, box: [-10, 10, -2.4, 18.4, -9.6, 9.6], blend: 0.1, core: COAT[0],
  shapes: [
    cut(less(STOVE, INSIDE), (x, y) => y - HAT.high), { tag: 'felt', hard: true, d: (x, y, z) => max(STOVE.d(x, y, z), abs(y - HAT.high + 0.5) - 0.4, -holed(x, z)) },
    { tag: 'brim', hard: true, d: (x, y, z) => { const r = hypot(x, z * 1.04); return max(abs(y - brimAt(x, z)) - 0.46, r - HAT.brim - 0.3 * vnoise(x * 0.6, 2, z * 0.6, 1015) + (vnoise(atan2(x, z) * 3 + 9, 3, 1, 1017) > 0.74 ? 1.1 : 0), HAT.inner - r); } },
    // The piece of the top that is still on.
    path('flap', [[3.5, HAT.high - 0.5, 0.2], [4.5, HAT.high + 0.7, 0.4], [5.3, HAT.high + 2, 0.2], [5.4, HAT.high + 3, -0.2]], 1.9, 1, { hard: true, flat: 0.3 }),
    // Mourning, tied behind.
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(STOVE.d(x, y, z) - 0.36) - 0.5, abs(y - 2.3 - 0.3 * sin(atan2(x, z) * 2)) - 1.7) }, ell('band', [0, 2.2, -5.6], [1.7, 1.4, 0.9], H), pair(ell('band', [2, 2.9, -5.5], [1.5, 1.2, 0.7])),
    slab('buckle', [0, 2.4, 5.3], [1.3, 1.4, 0.5], 0.3),
    ...STUCK.flatMap(([x, h, z]) => { const y = brimAt(x, z); return [
      path('wax', [[x, y, z], [x, h, z]], 1.12, 0.96, H), hoop('wax', [x, h, z], 0.75, 0.36), path('wick', [[x, h - 0.2, z], [x + 0.1, h + 0.9, z]], 0.2, 0.18, H), ell('wax', [x, y + 0.5, z], [2, 0.6, 2], H),
      // Over the edge, and hanging from it.
      path('wax', [[x, y + 0.6, z], [x * 1.22, y + 0.2, z * 1.22], [x * 1.27, y - 1.7, z * 1.27]], 0.55, 0.26, H), path('wax', [[x * 0.9, h - 0.2, z], [x * 0.82, h - 2, z + 0.4], [x * 0.8, y + 0.6, z + 0.5]], 0.36, 0.4, H),
    ]; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'wax') return wax(q);
    if (tag === 'wick') return DARK;
    if (tag === 'buckle') return hypot(x, y - 2.4) < 0.7 ? COAT[0] : brass(q, 0.1);
    if (tag === 'band') return mourning(q, 0.1 * sin(atan2(x, z) * 14 + y * 0.6));
    if (tag === 'brim') return hypot(x, z) > HAT.brim - 0.9 ? COAT[4] : q.ny < -0.3 ? COAT[1] : coat(q, 0, 0.14);
    if (tag === 'flap') return coat(q, -0.04, 0.12);
    if (inward(q) && y < 14.4) return MOURNING[1];
    if (y > HAT.high - 0.9 && holed(x, z) < 0.6) return COAT[5];
    // It was brushed once, all the one way.
    return coat(q, 0.06 + 0.1 * sin(atan2(x, z) * 2 + 0.6) + (vnoise(atan2(x, z) * 5 + 9, y * 0.24, 0, 1019) - 0.5) * 0.24, 0.1);
  },
});
/** The two tails of the band: one length of them, that hangs by its top. */
export const WEEP = 5.2;
const weep = (last) => () => ({
  K: 1.9, box: [-3, 3, -WEEP - 0.8, 0.6, -0.8, 0.8], blend: 0.05, core: MOURNING[0],
  shapes: [-1, 1].map((s) => ({ tag: 'band', hard: true, d: (x, y, z) => max(abs(z + s * 0.12) - 0.34, abs(x - s * 1.35) - 1.15, y - 0.4, (last ? -WEEP + 1.9 * abs(x - s * 1.35) + (s > 0 ? 1.4 : 0) : -WEEP - 0.4) - y) })),
  paint: (q) => (q.d > 0 ? 0 : abs(abs(q.x) - 1.35) > 0.85 ? MOURNING[3] : mourning(q, 0.1 * sin(q.y * 1.3) + 0.04)),
});
/** A corpse-candle's flame, from its wick up. */
const flame = () => ({
  K: 2.6, box: [-1.3, 1.3, -0.6, 5, -1.3, 1.3], blend: 0.3, core: SOUL[2] & 0xffffff,
  shapes: [loft('soul', 'y', [[-0.4, 0, 0, 0.4, 0.4, 0.4], [0.8, 0, 0, 0.98, 0.98, 0.98], [2, 0.1, 0, 0.72, 0.72, 0.72], [3.3, -0.1, 0, 0.34, 0.34, 0.34], [4.6, 0, 0, 0.1, 0.1, 0.1]])],
  paint: (q) => (q.d > 0 ? 0 : SOUL[q.y < 0.1 ? 3 : q.y < 1.5 ? 0 : q.y < 2.8 ? 1 : 2]),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const CAP = loft('cape', 'y', [[-8, 0.4, 0, 3.4, 3.6, 3.6], [-4, 0.3, 0, 3.3, 3.5, 3.5], [-0.6, 0.1, 0, 2.9, 3.2, 3.2], [1.8, -0.4, 0, 1.9, 2.3, 2.3]], H);
const capEnd = (x, z, at) => at + 0.8 * vnoise(sin(atan2(x, z)) * 5, at, cos(atan2(x, z)) * 5, 1021);
const arm = (s) => () => ({
  K, box: [-4.8, 4.8, -13, 3.2, -4.8, 4.8], blend: 0.8, shell: 0.3, core: COAT[0],
  shapes: [
    worked(loft('coat', 'y', [[-12.6, 0, 0, 1.9, 2, 2], [-9, 0, 0, 1.95, 2.1, 2.1], [-4, s * 0.1, 0, 2.2, 2.4, 2.4], [0, s * 0.1, 0, 2.3, 2.5, 2.5], [1.8, 0, 0, 1.5, 1.8, 1.8]]), (x, y, z) => 0.2 * sin(atan2(x, z) * 5 + y * 0.7)),
    ...[[-7.2, 0], [-3.4, 0.8]].map(([at, out], i) => ({ tag: i ? 'cape2' : 'cape', hard: true, d: (x, y, z) => max(abs(CAP.d(x * s, y, z) - out) - 0.42, capEnd(x, z, at) - y, y - 1.4) })), { tag: 'cape2', hard: true, d: (x, y, z) => max(CAP.d(x * s, y, z) - 1.1, 0.2 - y) },
    ...(s < 0 ? [{ tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.3) - 0.5, abs(y + 9.6) - 1) }] : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band') return mourning(q, 0.2);
    if (tag === 'coat') return coat(q);
    if (inward(q) && y < 0) return MOURNING[1];
    const e = y - capEnd(x, z, tag === 'cape' ? -7.2 : -3.4);
    return e < 0.55 ? COAT[4] : e < 0.95 ? COAT[0] : coat(q, 0.08 + 0.08 * sin(atan2(x, z) * 8), 0.12);
  },
});
const fore = () => () => ({
  K, box: [-3.6, 3.6, -13.2, 2.4, -3.6, 3.6], blend: 0.6, core: COAT[0],
  shapes: [
    worked(loft('coat', 'y', [[-10.4, 0, 0, 1.45, 1.6, 1.6], [-5, 0, 0, 1.8, 1.95, 1.95], [0, 0, 0, 1.9, 2, 2], [1.6, 0, 0, 1.4, 1.5, 1.5]]), (x, y, z) => 0.2 * sin(atan2(x, z) * 4 + y * 0.9)),
    // The cuffs are turned back, and lined.
    { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.2 - (y + 10) * 0.16) - 0.46, abs(y + 8.6) - 1.9) }, ...[-9.4, -7.8].map((y) => ell('stud', [0, y, 2.9 + (y + 9.4) * 0.16], [0.45, 0.45, 0.4], H)),
    path('linen', [[0, -10, 0], [0, -11.7, 0]], 1.5, 1.4, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? (inward(q) ? COAT[0] : q.y > -7.2 ? COAT[4] : mourning(q, 0.08)) : q.tag === 'stud' ? brass(q, 0.1) : q.tag === 'linen' ? glove(q, 0.08) : coat(q)),
});
const handC = (q) => (q.d > 0 ? 0 : glove(q, q.tag === 'finger' ? 0.08 : 0.02));
const handR = () => ({ K: FINE, box: [-3, 3, -3, 2.6, -3, 3], blend: 0.5, core: GLOVE[0], shapes: fist(1, 1.02), paint: handC });
/** His left is open, or it is shut: they are two pieces, and one of them is to be seen. */
const handL = () => ({ K: FINE, box: [-3, 3, -5.4, 2.4, -3, 3.2], blend: 0.5, core: GLOVE[0], shapes: palm(-1, 1.06), paint: handC });
const fistL = () => ({ K: FINE, box: [-3, 3, -3, 2.6, -3, 3], blend: 0.5, core: GLOVE[0], shapes: fist(-1, 1.02), paint: handC });

const thigh = () => () => ({ K: 1.6, box: [-3.6, 3.6, -14.6, 2.8, -3.6, 3.6], blend: 0.8, core: COAT[0], shapes: [loft('cloth', 'y', [[-14, 0, 0, 1.9, 2.1, 1.9], [-8, 0, 0, 2.2, 2.4, 2.3], [0, 0, 0, 2.7, 2.9, 2.9], [1.6, 0, 0, 2.2, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : wave(atan2(q.x, q.z) * 2.3, 1.1) < 0.12 ? COAT[1] : cloth(COAT, q, 0.02)) });
const mud = (q, y) => vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 1023) + 0.2 * q.ny > 0.32 + clamp01((y + 11) / 14) * 0.5;
const boots = (q) => (mud(q, q.y) ? earth(q, 0.02) : leather(q));
const shin = () => () => ({
  K, box: [-3.4, 3.4, -13.4, 3, -3.6, 3.6], blend: 0.7, core: LEATHER[0],
  shapes: [
    loft('boot', 'y', [[-12.6, 0, 0, 1.6, 1.8, 1.8], [-9, 0, -0.1, 1.7, 1.8, 2.1], [-4, 0, -0.2, 2.1, 2.1, 2.7], [-0.6, 0, 0, 2.3, 2.5, 2.4], [1.4, 0, 0.2, 1.7, 2.1, 1.7]]), { tag: 'top', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.5) - 0.42, abs(y + 0.9) - 0.9) },
    ...[-4.6, -8.6].map((y) => hoop('strap', [0, y, -0.1], y > -5 ? 2.25 : 1.95, 0.34, 'y', H)), ...[-4.6, -8.6].map((y) => slab('buckle', [y > -5 ? 2.3 : 2, y, 0.4], [0.4, 0.6, 0.6], 0.2)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'buckle' ? brass(q) : q.tag === 'strap' ? LEATHER[1] : q.tag === 'top' ? leather(q, 0.2) : boots(q)),
});
const SOLE = GRAVE_BONES.sole;
const foot = (s) => () => ({
  K, box: [-3, 3, -SOLE, 2, -3.4, 6.6], blend: 0.6, core: LEATHER[0],
  shapes: [
    path('boot', [[0, 1, 0], [0, -0.6, 0]], 1.75, 1.8), loft('boot', 'z', [[-2.4, 0, -0.9, 1.4, 1.2, 1.3], [-0.6, 0, -0.5, 1.9, 1.5, 1.6], [2, s * 0.1, -0.7, 1.9, 1.3, 1.5], [4.4, s * 0.2, -0.9, 2.1, 1.1, 1.3], [5.9, s * 0.2, -1.2, 1.3, 0.7, 1]]),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + SOLE - 0.35) - 0.36, hypot((x - s * 0.12) / 2.2, (z - 1.7) / 4.3) * 2.2 - 2.2, z < 0.6 && z > -0.2 ? 0.3 : -9) }, slab('boot', [0, -SOLE + 0.6, -1.5], [1.7, 0.6, 1.1], 0.2),
    ell('clod', [s * 1.6, -1.5, 2.6], [0.9, 0.6, 1.2]), ell('clod', [-s * 1.5, -1.5, 0.4], [0.8, 0.6, 1]),
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LEATHER[1] : q.tag === 'clod' ? earth(q, 0.1) : boots(q)),
});

/* ------------------------------------------------------------ his spade ------------------------------------------------------------ */

/** Along it from the middle of his fist: the end of the handle, where the blade begins, its point, and how wide it is to each side. */
export const SPADE = { butt: -16.4, blade: 20, tip: 37.4, wide: 5.7 };
const edge = (y) => (y < SPADE.blade ? 0 : y < 26 ? 5 + 0.7 * sin(((y - SPADE.blade) / 6) * 1.57) : SPADE.wide * sqrt(max(0, 1 - ((y - 26) / (SPADE.tip - 26)) ** 2.3)));
/** A little hollow, like any spade. */
const dished = (y, z) => 0.034 * (z * z) - 0.5 + 0.006 * (y - 28) ** 2;
/** Through the middle of it, a cross. */
const pierced = (y, z) => (abs(z) < 0.72 && y > 25 && y < 32) || (abs(y - 29.4) < 0.72 && abs(z) < 2.1);
const spade = () => ({
  K: 2.1, box: [-2.4, 3.4, SPADE.butt - 1.4, SPADE.tip + 0.6, -6.4, 6.4], blend: 0.1, core: STEEL[0],
  shapes: [
    path('haft', [[0, SPADE.butt, 0], [0, 6, 0]], 0.84, 0.94, H), path('haft', [[0, 6, 0], [0, 17, 0]], 0.94, 0.86, H),
    // The handle of it, that he knocks with.
    path('haft', [[0, SPADE.butt + 4.6, 0], [0, SPADE.butt + 1.6, 2.4], [0, SPADE.butt, 2.6]], 0.7, 0.72, H), path('haft', [[0, SPADE.butt + 4.6, 0], [0, SPADE.butt + 1.6, -2.4], [0, SPADE.butt, -2.6]], 0.7, 0.72, H), path('grip', [[0, SPADE.butt, -3.2], [0, SPADE.butt, 3.2]], 0.95, 0.95, H), ...[-3.3, 3.3].map((z) => ell('iron', [0, SPADE.butt, z], [1.1, 1.1, 0.6], H)),
    ...[-9.4, -1.6].map((y) => ({ tag: 'cord', hard: true, d: (a, b, c) => max(hypot(a, c) - 1.16, abs(b - y - 1.6) - 2.4) })),
    path('socket', [[0, 13.4, 0], [0, 24.5, -0.02]], 1.34, 0.8, H), hoop('iron', [0, 13.6, 0], 1.25, 0.36, 'y', H), ...[15.4, 18].map((y) => ell('iron', [1.3, y, 0], [0.4, 0.5, 0.5], H)),
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = edge(y) - abs(z); return max(abs(x - dished(y, z)) - 0.2 - 0.3 * clamp01(w / 2), -w, SPADE.blade - y, pierced(y, z) ? 0.4 : -9); } },
    // Where he puts his foot.
    ...[-1, 1].map((s) => slab('tread', [0.1, SPADE.blade + 0.1, s * 3.2], [1.25, 0.5, 1.9], 0.2)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'haft') {
      // One for each of them, in fives. He has got as far as the socket.
      if (y > 3 && y < 13 && q.nx > 0.3 && abs(z) < 0.5) return wave(y, 0.95) < 0.15 ? WOOD[0] : WOOD[4];
      return wood(q, atan2(x, z) * 2, 0.02);
    }
    if (tag === 'grip') return wood(q, z, 0.14);
    if (tag === 'cord') return roped(q, y * 1.1 + atan2(x, z) * 0.3);
    if (tag === 'socket' || tag === 'iron' || tag === 'tread') return steel(q, tag === 'tread' ? 0.1 : -0.04);
    const w = edge(y) - abs(z);
    // Both of them ground, and the point.
    if (w < 1.05) return w < 0.5 ? STEEL[5] : STEEL[4];
    if (w < 1.4) return STEEL[1];
    const clay = vnoise(y * 0.5, z * 0.5, x > 0 ? 1 : 2, 1025) + 0.02 * (y - 28);
    if (clay > 0.72) return earth(q, 0.04);
    if (vnoise(y * 0.7, z * 0.7, 3, 1027) > 0.68) return LEATHER[3];
    return toneAt(STEEL, lit(q, 0.02 + (wave(y * 0.7 + abs(z), 1.5) < 0.07 ? -0.12 : 0), { mottle: 0.16, size: 1.6 }));
  },
});

/** What comes up on it. */
const sod = () => ({
  K: 1.6, box: [-5, 5, -6, 6, -4, 4], blend: 0.7, core: EARTH[0],
  shapes: [ell('clod', [0, 0, 0], [3.2, 4.2, 2.2]), ell('clod', [1.4, 2.4, -0.6], [2, 1.9, 1.6]), ell('clod', [-1.6, -2.2, 0.4], [1.9, 2.2, 1.7]), path('root', [[1, 3, 1], [3.4, 3.8, 1.8], [4.2, 2.4, 2.4]], 0.36, 0.18, H), path('bone', [[-2.4, 1, 1.4], [-3.9, 3.6, 2.2]], 0.55, 0.45, H), ell('bone', [-4, 3.8, 2.3], [0.8, 0.8, 0.7], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'root' ? ROPE[1] : q.tag === 'bone' ? boneC(BONE, q, 0.1, 0.5) : q.nz > 0.3 && q.y > 1 ? 0x3c4a2a : earth(q, 0.02)),
});

/* ------------------------------------------------------------ his lantern, and what is on his back ------------------------------------------------------------ */

/** It hangs from its ring at his left hip. */
const lantern = () => ({
  K: 2.1, box: [-2.8, 2.8, -9, 0.8, -2.8, 2.8], blend: 0.1, core: STEEL[0],
  shapes: [
    hoop('iron', [0, -0.4, 0], 0.7, 0.28, 'z', H), loft('iron', 'y', [[-3.4, 0, 0, 2.3, 2.3, 2.3], [-2.4, 0, 0, 1.3, 1.3, 1.3], [-1.2, 0, 0, 0.6, 0.6, 0.6]], H), slab('iron', [0, -8, 0], [2.1, 0.5, 2.1], 0.2), slab('iron', [0, -3.6, 0], [2.2, 0.34, 2.2], 0.2),
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => path('iron', [[a * 1.8, -3.4, b * 1.8], [a * 1.8, -8, b * 1.8]], 0.32, 0.32, H))), slab('glass', [0, -5.7, 0], [1.5, 2, 1.5], 0.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'glass') return steel(q, 0.02);
    const r = hypot(min(abs(q.x), abs(q.z)), (q.y + 6.2) * 0.7);
    return SOUL[r < 0.5 ? 0 : r < 1 ? 1 : r < 1.6 ? 2 : 3];
  },
});

/** On his back: how it is made fast; and from there how far up it goes, how far down, how wide at the shoulder and how deep. */
export const COFFIN_AT = [0.6, 4.2, -5.7];
export const COFFIN = { top: 17, foot: -19, wide: 6.6, deep: 7.4, tilt: 0.3 };
/** The hinge of the lid of it, on its right edge. */
export const HINGE = [6.4, 0, -COFFIN.deep + 0.4];
/** Where the shoulders of whoever is in it are. */
export const DEAD_AT = [[-3.4, 9.5, -5.4], [3.4, 9.5, -5.4]];
const half = (y) => (y > 7.6 ? 6.6 - (y - 7.6) * 0.27 : 3.5 + (y - COFFIN.foot) * (3.1 / 26.6));
const within = (x, y, by) => max(abs(x) - half(y) + by, y - COFFIN.top + by, COFFIN.foot + by - y);
const banded = (y) => min(abs(y - 11.4), abs(y + 11.6)) - 0.95;
const coffin = () => ({
  K, box: [-8.8, 8.8, COFFIN.foot - 1, COFFIN.top + 1, -COFFIN.deep - 0.4, 1.6], blend: 0.05, core: WOOD[0],
  shapes: [
    { tag: 'box', hard: true, d: (x, y, z) => max(within(x, y, 0), z - 0.2, -COFFIN.deep + 0.9 - z, z < -0.8 ? -within(x, y, 0.95) : -9) },
    // A moulding round the foot of the sides and round the lip, and the two bands.
    { tag: 'edge', hard: true, d: (x, y, z) => max(within(x, y, -0.45), min(abs(z + 0.3) - 0.5, abs(z + COFFIN.deep - 1.5) - 0.6), z < -0.9 ? -within(x, y, 0.5) : -9) },
    { tag: 'iron', hard: true, d: (x, y, z) => max(within(x, y, -0.6), banded(y), z - 0.5, -COFFIN.deep + 0.9 - z, z < -0.9 ? -within(x, y, 0.5) : -9) },
    // By which six people were to have carried it.
    ...[-1, 1].flatMap((s) => [4.4, -5].map((y) => path('brass', [[s * (half(y + 2) + 0.4), y + 2, -3.6], [s * (half(y) + 1.6), y + 1.3, -3.9], [s * (half(y) + 1.6), y - 1.3, -3.9], [s * (half(y - 2) + 0.4), y - 2, -3.6]], 0.4, 0.4, H))),
    // It is lined; and there is earth in the foot of it.
    { tag: 'lining', hard: true, d: (x, y, z) => max(within(x, y, 0.9), abs(z + 1.1 - 0.3 * sin(x * 1.6) * sin(y * 1.1)) - 0.4) }, ell('clod', [0, COFFIN.foot + 3, -2], [2.6, 2.4, 1.8]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'iron') return hypot(wave(z + x * 0.4, 3) * 3, 0) < 0.3 ? STEEL[4] : steel(q, -0.02);
    if (tag === 'brass') return brass(q);
    if (tag === 'clod') return earth(q);
    if (tag === 'lining') return q.nz > 0 ? WOOD[1] : hypot(wave(x + 0.5, 2.6), wave(y, 2.6)) < 0.16 ? MOURNING[1] : toneAt(GLOVE, lit(q, -0.2 - 0.3 * clamp01((-y - 4) / 12)));
    if (tag === 'edge') return wood(q, z * 3, 0.14);
    if (z < -0.9 && within(x, y, 0.6) < 0) return toneAt(GLOVE, lit(q, -0.34));
    return wave(x + z, 3.3) > 0.45 ? WOOD[0] : wood(q, x + z);
  },
});
/** Its lid, from the hinge. */
const lid = () => ({
  K, box: [-14.4, 1.6, COFFIN.foot - 1, COFFIN.top + 1, -2.4, 0.6], blend: 0.05, core: WOOD[0],
  shapes: [
    { tag: 'box', hard: true, d: (x, y, z) => max(within(x + HINGE[0], y, 0), abs(z + 0.1) - 0.5) }, { tag: 'edge', hard: true, d: (x, y, z) => max(within(x + HINGE[0], y, -0.3), -within(x + HINGE[0], y, 1.2), abs(z + 0.5) - 0.62) },
    { tag: 'box', hard: true, d: (x, y, z) => max(within(x + HINGE[0], y, 2.4), abs(z + 0.7) - 0.4) },
    { tag: 'iron', hard: true, d: (x, y, z) => max(within(x + HINGE[0], y, -0.5), banded(y), abs(z + 0.8) - 0.7) },
    slab('brass', [-HINGE[0], 5.4, -1.3], [2.3, 1.5, 0.4], 0.2),
    // A cross; and the nails that hold it all down, or did.
    slab('cross', [-HINGE[0], -2.4, -1.3], [0.7, 4.6, 0.4], 0.1), slab('cross', [-HINGE[0], -0.4, -1.3], [2.3, 0.7, 0.4], 0.1),
    ...[[-5.4, 7.4], [5.4, 7.4], [-3.4, 15.6], [3.4, 15.6], [-5, -4], [5, -4], [-2.9, -17], [2.9, -17]].map(([x, y]) => ell('nail', [x - HINGE[0], y, -1.2], [0.55, 0.55, 0.4], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'iron') return wave(x, 3) < 0.1 ? STEEL[4] : steel(q, -0.02);
    if (tag === 'nail') return steel(q, 0.2);
    if (tag === 'cross') return steel(q, 0.06);
    if (tag === 'brass') return z < -1.4 && abs(abs(y - 5.4) - 0.5) < 0.2 && abs(x + HINGE[0]) < 1.6 ? BRASS[0] : brass(q, 0.04);
    if (z > 0.1 && q.nz > 0) {
      // They have been at the inside of it with their nails.
      return wave(x * 1.1 + 0.14 * y, 1.1) < 0.12 && vnoise(x * 0.4, y * 0.2, 1, 1029) > 0.45 ? WOOD[5] : toneAt(GLOVE, lit(q, -0.3));
    }
    if (tag === 'edge') return wood(q, x * 2, 0.16);
    return wave(x, 3.3) > 0.45 ? WOOD[0] : wood(q, x, 0.02);
  },
});
/** The arms of whoever is in it: bone, in what is left of a sleeve. How long each half is. */
export const DEAD = { arm: 9, fore: 9 };
const deadArm = () => ({
  K: 2, box: [-2, 2, -10, 1.6, -2, 2], blend: 0.3, core: BONE[0],
  shapes: [path('bone', [[0, 0.4, 0], [0, -DEAD.arm, 0]], 0.7, 0.62), ell('bone', [0, -DEAD.arm, 0], [0.95, 0.9, 0.95]), { tag: 'rag', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.3) - 0.36, -5.4 - 2.4 * vnoise(sin(atan2(x, z)) * 3, 1, cos(atan2(x, z)) * 3, 1031) - y, y - 0.8) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rag' ? (inward(q) ? GLOVE[0] : glove(q, -0.14)) : boneC(BONE, q, 0.02, 0.5)),
});
const deadFore = () => ({
  K: 2.1, box: [-3.2, 3.2, -15.6, 1.2, -3.4, 3.4], blend: 0.3, core: BONE[0],
  shapes: [
    path('bone', [[0, 0, 0.5], [0, -DEAD.fore, 0.4]], 0.5, 0.46), path('bone', [[0, 0, -0.5], [0, -DEAD.fore, -0.4]], 0.44, 0.42), ell('bone', [0, -DEAD.fore - 0.5, 0], [0.8, 0.8, 1.2]),
    ...[-1.7, -0.6, 0.5, 1.6].map((z, i) => path('nail', [[0, -DEAD.fore - 0.8, z * 0.6], [0.3, -DEAD.fore - 3.2, z * 1.1], [1.5, -DEAD.fore - 4.8 - (i % 3 ? 0.4 : 0), z * 1.4], [2.4, -DEAD.fore - 5.6, z * 1.3]], 0.5, 0.18, H)), path('nail', [[0, -DEAD.fore - 0.6, 0.9], [0.6, -DEAD.fore - 2, 2.2], [1.6, -DEAD.fore - 3, 2.6]], 0.46, 0.18, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : boneC(BONE, q, q.tag === 'nail' ? 0.04 - 0.5 * clamp01((q.shape.along(q.x, q.y, q.z) - 0.7) * 3) : 0.02, 0.5)),
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, jaw, hat, weep: weep(false), weepEnd: weep(true), flame, handR, handL, fistL, spade, sod, lantern, coffin, lid, deadArm, deadFore };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function gravewrightForm() {
  return (form ||= joinForms([], GRAVE_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s)())])),
  ]));
}
