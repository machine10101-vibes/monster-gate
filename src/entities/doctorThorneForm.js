import { carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, metal, palm, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Doctor Malachai Thorne, the Plague Physician of Castle Hollowmere, carved in pieces over the kit's man. He is waxed from his hat to his
 * boots, so that nothing should take hold of him: a wide flat hat, a mask of pale leather with a beak that opens and two green glasses to it,
 * a mantle cut in points, a coat to the ankle, a linen apron that has been washed. On his back he has the still that he makes it in, with
 * five flasks of it in a ring behind his head; a jar at his hip, and out of the left sleeve, which is a good deal wider than the other, a
 * leech. Under the mask there is an old man, who has been crying. One unit is THORNE_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
export const THORNE_U = 0.0322;
export const THORNE_BONES = { hip: 29.4, waist: 1.6, neck: [0, 14.8, 3.4], shoulder: [7.2, 11.4, 0.4], arm: 12.8, grip: 12.8, wrist: 12.8, leg: [3, 0, 0], thigh: 13.9, shin: 13.3, sole: 2.2 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const WAXED = [0x0b0f0e, 0x161e1c, 0x24302c, 0x35463f, 0x4c6057, 0x74897c];
const LINING = [0x1a0d10, 0x301519, 0x4a2025, 0x682f33, 0x8a4644];
const LEATHER = [0x2c2018, 0x523c2b, 0x7f6146, 0xaa8761, 0xcfb084, 0xeed9b0];
const HIDE = [0x160d08, 0x2b1a10, 0x44291a, 0x5f3b25, 0x805335];
const LINEN = [0x4e483c, 0x7c7462, 0xa9a08a, 0xcdc5ae, 0xe8e2ce, 0xf8f4e4];
const BLOOD = [0x24080a, 0x47100f, 0x6d1b16, 0x8f3024];
const BRASS = [0x33240c, 0x624818, 0x98722a, 0xd0a648, 0xf8dc88];
const COPPER = [0x2a1009, 0x552413, 0x8a4322, 0xbd6b3a, 0xe49a62, 0xffcfa0];
const VERDIGRIS = [0x1c4a40, 0x347060, 0x5a9c86];
const STEEL = [0x101216, 0x20232a, 0x383d46, 0x5b636e, 0x8f98a4, 0xd4dce4];
const SKIN = [0x4c3a35, 0x7c6157, 0xa98a7a, 0xcfb09c, 0xe8cfba, 0xf8e8d8];
const HAIR = [0x4a4a4c, 0x747476, 0xa0a0a0, 0xc8c8c4, 0xeaeae4];
const LEECH = [0x0b0f08, 0x1a2212, 0x2c381c, 0x43522a, 0x64753e];
const STRIPE = [0x6a2c0c, 0xa84c14, 0xd8741e];
const DARK = 0x080a09;
const lights = (list) => list.map((c) => c | GLOW);
const BILE = lights([0xf2ffd0, 0xc6f45a, 0x86c81e, 0x4e8c10, 0x2c5a0a]);
const GORE = lights([0xffc0b0, 0xf0503c, 0xb81c18, 0x780c10]);
const EMBER = lights([0xfff0b0, 0xffae3a, 0xe8601a]);

const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
const wave = (v, step) => abs((((v / step) % 1) + 1) % 1 - 0.5);
/** It has a shine to it, along the tops of the folds. */
const waxed = (q, more = 0) => cloth(WAXED, q, more, { base: 0.42, top: 0.34, front: 0.08, fold: 0.46, mottle: 0.08 });
const leather = (q, more = 0) => toneAt(LEATHER, lit(q, more, { base: 0.56, top: 0.22, front: 0.06, fold: 0.46, mottle: 0.14, size: 1.1 }));
const hide = (q, more = 0) => toneAt(HIDE, lit(q, more, { base: 0.5, top: 0.3, mottle: 0.16, size: 1.2 }));
const brass = (q, more = 0) => toneAt(BRASS, lit(q, more, { base: 0.48, top: 0.36, front: 0.12, fold: 0.44, mottle: 0.16, size: 1 }));
const steel = (q, more = 0) => metal(STEEL, q, more);
const copper = (q, more = 0) => (vnoise(q.x * 0.5, q.y * 0.4, q.z * 0.5, 1201) - 0.24 * q.ny > 0.74 ? toneAt(VERDIGRIS, lit(q, more, { mottle: 0.1 })) : toneAt(COPPER, lit(q, more, { base: 0.46, top: 0.4, front: 0, fold: 0.42, mottle: 0.12, size: 1.6 })));
const linen = (q, more = 0) => cloth(LINEN, q, more, { base: 0.58, top: 0.2, fold: 0.44, mottle: 0.06 });
/** What will not come out of it: `much` 0 to 1. */
const stained = (q, much, more = 0) => {
  const a = vnoise(q.x * 0.34, q.y * 0.2, 3, 1203);
  const b = vnoise(q.x * 0.4, q.y * 0.26, 9, 1205);
  if (a < much * 0.62) return toneAt(BLOOD, lit(q, a < much * 0.5 ? 0 : 0.3));
  return b < much * 0.36 ? toneAt([0x3a4a1a, 0x5c7030, 0x8a9a56], lit(q, 0)) : linen(q, more);
};
const K = 1.9;
const FINE = 2.2;

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('coat', 'y', [[-3, 0, 0, 4.7, 3.5, 3.3], [0.6, 0, 0, 4.4, 3.3, 3.2], [4, 0, 0, 5.1, 3.7, 3.8], [8, 0, 0, 6.3, 4, 4.4], [10.8, 0, 0.3, 6.5, 3.7, 4.5], [12.8, 0, 1, 4.8, 3.2, 3.7], [14.8, 0, 2, 2.6, 2.3, 2.5]]);
const PRESSED = worked(TRUNK, (x, y, z) => 0.18 * sin(atan2(x, z) * 8 + y * 0.24) * clamp01((7 - y) / 6));
/** The mantle over his shoulders: two of them, cut in points like something that had feathers once. */
const MANTLE = loft('mantle', 'y', [[4.4, 0, 0, 9, 5.7, 6.2], [8.2, 0, 0, 8.7, 5.2, 5.9], [11, 0, 0.4, 7.4, 4.4, 5.3], [13, 0, 1.2, 5.2, 3.8, 4.3], [15.2, 0, 2.1, 3.4, 3, 3.1]], H);
const points = (x, z, at, n, long) => at + long * abs(wave(atan2(x, z) * n / (2 * PI) + 0.25, 1)) * 2;
/** Where his phials are along the strap, and what is in each. */
const PHIALS = [[-3.9, 8.9], [-2, 7.1], [0, 5.3], [2, 3.4], [3.8, 1.5]];
const chest = () => ({
  K, box: [-10.4, 10.4, -3.4, 19.4, -7.6, 8], blend: 0.8, shell: 0.3, core: WAXED[0],
  shapes: [
    PRESSED,
    ...[[4.8, 0.2, 14, 2.4], [9, 1, 12, 2]].map(([at, out, n, long], i) => ({ tag: i ? 'mantle2' : 'mantle', hard: true, d: (x, y, z) => max(abs(worked(MANTLE, (a, b, c) => 0.2 * sin(atan2(a, c) * n + 1.57) * clamp01((12.4 - b) / 5)).d(x, y, z) - out) - 0.42, points(x, z, at, n, long) - y, y - 14.8, z > 0 ? 1.1 + 0.34 * max(0, 13 - y) - abs(x) : -9) })),
    // A collar that he has turned up; the beak goes over the front of it.
    { tag: 'collar', hard: true, d: (x, y, z) => { const r = hypot(x / 1.06, z - 1.9); return max(abs(r - 3.4 - (y - 13) * 0.4) - 0.44, 12.8 - y, y - 18.4 + (z > 0 ? 0.6 * z : 0), z > 1.5 ? 2 + (y - 13) * 0.7 - abs(x) : -9); } },
    // The bib of his apron, and what holds it up.
    { tag: 'bib', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.9) - 0.42, -z, abs(x) - 3.7 - 0.06 * (4 - y), y - 9.4, -3 - y) }, pair({ tag: 'tape', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1) - 0.42, -z, abs(x - 3 + 0.16 * (y - 9)) - 0.55, y - 13, 9 - y) }),
    { tag: 'tape', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, 0.2, z) - 1.2) - 0.42, abs(y - 0.2) - 0.75) },
    // The strap with his phials.
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.7) - 0.42, abs(y - 5.3 + 0.96 * x) * 0.72 - 1.05, z < 0 ? 9 : -9, y - 13) },
    ...PHIALS.flatMap(([x, y], i) => { const z = 5.9 - 0.075 * x * x - 0.12 * max(0, 3 - y); return [path(`dose${i}`, [[x, y - 1.1, z], [x, y + 0.7, z]], 0.86, 0.78, H), path('neck', [[x, y + 0.7, z], [x, y + 1.7, z]], 0.42, 0.46, H), ell('cork', [x, y + 1.9, z], [0.56, 0.46, 0.56], H)]; }),
    // What the still hangs by: over both shoulders, and buckled.
    pair({ tag: 'harness', hard: true, d: (x, y, z) => max(abs(MANTLE.d(x, max(5, y), z) - 1.7) - 0.46, abs(x - 5.2) - 0.95, 5.2 - y, y < 8 && z < 0 ? 9 : -9) }), pair(slab('buckle', [5.2, 7.6, 6.2], [1.35, 1.35, 0.5], 0.3)),
    // A clasp: a staff, and what goes round it.
    ell('clasp', [0, 12.2, 5.6], [1.5, 1.7, 0.6], H),
    // The corner of a letter.
    slab('letter', [-4.6, 5.6, 4.7], [0.95, 1.2, 0.3], 0.1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag.startsWith('dose')) { const i = +tag[4]; const [, cy] = PHIALS[i]; const C = i % 2 ? GORE : BILE; return q.nx * 0.6 - q.nz * 0.2 > 0.3 ? C[3] : y > cy + 0.3 ? C[0] : C[x < PHIALS[i][0] - 0.2 ? 1 : 2]; }
    switch (tag) {
      case 'mantle': case 'mantle2': {
        if (inward(q)) return LINING[1];
        const e = y - points(x, z, ...(tag === 'mantle' ? [4.8, 14, 2.4] : [9, 12, 2]));
        return e < 0.5 ? WAXED[5] : e < 0.95 ? WAXED[1] : waxed(q, 0.08 + 0.1 * sin(atan2(x, z) * (tag === 'mantle' ? 14 : 12) + 1.57));
      }
      case 'collar': return inward(q) ? toneAt(LINING, lit(q, 0.06)) : y > 17.6 - (z > 0 ? 0.6 * z : 0) ? WAXED[5] : waxed(q, 0.06);
      case 'bib': return y > 8.7 || abs(abs(x) - 3.4 + 0.06 * (y - 4)) < 0.34 ? LINEN[4] : stained(q, 0.42);
      case 'tape': return linen(q, 0.1);
      case 'strap': return wave(x, 1.9) < 0.07 ? HIDE[1] : hide(q, 0.1);
      case 'neck': return LINEN[4];
      case 'cork': return LEATHER[2];
      case 'harness': return wave(y + z, 1.6) < 0.1 && abs(abs(x) - 5.2) < 0.5 ? BRASS[2] : hide(q, 0.04);
      case 'buckle': return brass(q);
      case 'clasp': return abs(x) < 0.3 || abs(abs(x) - 0.7 * abs(sin(y * 2))) < 0.24 ? BRASS[4] : brass(q, -0.24);
      case 'letter': return abs(y - 5.9) < 0.22 ? LINEN[1] : LINEN[5];
      default:
    }
    if (z > 0 && abs(abs(x) - 1.9) < 0.42 && wave(y, 2.2) < 0.18) return BRASS[3];
    return waxed(q, -0.04);
  },
});

const hips = () => ({
  K, box: [-6.6, 6.6, -7, 2, -5, 5], blend: 0.8, core: WAXED[0],
  shapes: [loft('coat', 'y', [[-5, 0, 0, 4.9, 3.5, 3.6], [-1, 0, 0, 4.9, 3.4, 3.5], [1.8, 0, 0, 4.6, 3.2, 3.3]])],
  paint: (q) => (q.d > 0 ? 0 : waxed(q, -0.2)),
});

/** His coat, and the apron in front of it. */
const HEM = -24;
const TAILS = loft('coat', 'y', [[HEM - 1, 0, -0.8, 9.6, 6.8, 9.2], [-15, 0, -0.5, 7.9, 5.8, 7.2], [-7, 0, -0.1, 6.3, 4.7, 5.2], [-2, 0, 0, 5.4, 4, 4.2], [1.4, 0, 0, 4.9, 3.6, 3.6]]);
const FOLDS = 11;
const HUNG = worked(TAILS, (x, y, z) => (0.6 * sin(atan2(x, z) * FOLDS + 0.8) + 0.2 * sin(atan2(x, z) * 5 + 1)) * clamp01(-y / 12));
const hemAt = (x, z) => { const a = atan2(x, z); return HEM + 1.2 * vnoise(sin(a) * 6, 2, cos(a) * 6, 1209) + (vnoise(sin(a) * 13, 5, cos(a) * 13, 1211) > 0.74 ? 1.6 : 0); };
const parted = (x, y, z) => (z > 0 ? 1.4 + 0.14 * max(0, -y - 1) - abs(x) : y < -9 ? 0.34 + 0.07 * (-y - 9) - abs(x) : -9);
/** It comes to a little below the knee. */
const APRON = -17.6;
const skirts = () => ({
  K: 1.6, box: [-11.4, 11.4, HEM - 0.4, 1.6, -11, 9.4], blend: 0.2, core: LINING[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.5, y - 0.9, hemAt(x, z) - y, parted(x, y, z)) },
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(TAILS.d(x, y, z) - 1.2 - 0.3 * sin(x * 1.5) * clamp01(-y / 9)) - 0.44, -z, y - 0.7, APRON - 0.03 * x * x + 0.8 * vnoise(x * 0.9, 3, 1, 1213) - y, abs(x) - 4.1 - 0.09 * max(0, -y)) },
    // He keeps his instruments in it.
    { tag: 'pocket', hard: true, d: (x, y, z) => max(abs(TAILS.d(x, y, z) - 1.95) - 0.42, -z, abs(y + 7) - 2.1, abs(x) - 3) }, ...[[-1.9, 1.7, 0], [-0.5, 2.4, 1], [1, 1.5, 0], [2.1, 2, 1]].map(([x, h, b]) => path(b ? 'handle' : 'tool', [[x, -6, 6.4], [x * 1.1, -5 + h, 6.4]], 0.42, b ? 0.6 : 0.3, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tool') return STEEL[5];
    if (tag === 'handle') return HIDE[4];
    if (tag === 'pocket') return y > -5.5 || abs(x) < 0.24 ? LINEN[2] : linen(q, 0.02);
    if (tag === 'apron') return y < APRON + 1.5 ? LINEN[2] : stained(q, 0.42 + 0.5 * clamp01((-y - 8) / 10), 0.1 * sin(x * 1.5));
    if (inward(q) && HUNG.d(x, y, z) < 0) return toneAt(LINING, lit(q, -0.1));
    const v = y - hemAt(x, z);
    if (v < 0.6) return WAXED[5];
    if (v < 1.1) return WAXED[0];
    if (z > 0 && parted(x, y, z) > -0.7) return WAXED[4];
    return waxed(q, 0.12 * sin(atan2(x, z) * FOLDS + 0.8) - 0.1 * clamp01((-y - 14) / 10));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** From the joint of his head: the middle of an eye, and of a glass; where the beak turns; where the hat sits. */
export const EYE = [1.45, 4.6, 3];
export const LENS = [1.95, 5, 4.3];
export const HINGE = [0, 3.2, 2.6];
export const HAT_AT = [0, 8.6, -0.6];
/** How far out of the straight the glasses look, each to its own side. */
export const SPLAY = 0.34;
const SKULL = ell('skin', [0, 5.6, -0.3], [3, 3.5, 3.6]);
const SOCKETS = [-1, 1].map((s) => ell('', [s * EYE[0], EYE[1], 3.7], [1.05, 0.85, 1.2]));
/** Who it is. */
const head = () => ({
  K: FINE, box: [-4.6, 4.6, -4, 10.6, -5.4, 6.4], blend: 0.5, core: SKIN[0],
  shapes: [
    path('neck', [[0, -4, -1.6], [0, 1.8, -0.8]], 1.75, 1.6),
    ...[SKULL, ell('skin', [0, 3.2, 1.3], [2.2, 2.3, 2.2]), path('skin', [[-2.4, 5.8, 2], [0, 6, 3.1], [2.4, 5.8, 2]], 0.6, 0.6), pair(ell('skin', [2, 3.4, 2.2], [0.9, 0.7, 0.9])), loft('skin', 'y', [[-0.4, 0, 1.8, 1.3, 1.5, 1.4], [1, 0, 1.7, 1.7, 1.6, 1.5], [3.2, 0, 1.6, 1.6, 1.6, 1.5]])].map((s) => less(s, ...SOCKETS)),
    path('nose', [[0, 5.2, 3.1], [0, 4, 4.4], [0, 3, 4.9], [0, 2.6, 4.1]], 0.46, 0.62), pair(ell('ear', [3, 4.5, -0.4], [0.5, 1.2, 0.9])),
    ...[-1, 1].map((s) => ell('eye', [s * EYE[0], EYE[1] - 0.05, 2.7], [0.74, 0.6, 0.6], H)),
    // His hair, that nobody has cut; and a beard he has not had off for a week.
    ell('hair', [0, 7.4, -0.8], [3.3, 2.4, 3.5]), ...[-1, 1].flatMap((s) => [path('hair', [[s * 0.8, 6.2, 3.5], [s * 1.8, 6.7, 3.2], [s * 2.8, 6.4, 2]], 0.36, 0.2, H), path('hair', [[s * 2.4, 7.6, 0.6], [s * 3.4, 5.6, 0.7], [s * 3.3, 3.6, 0.9]], 0.75, 0.24, H), path('hair', [[s * 2, 7.4, -3], [s * 2.9, 4.8, -3.4], [s * 2.7, 2.2, -3.4]], 1, 0.3, H), path('hair', [[s * 0.6, 7.4, -3.6], [s * 0.9, 4.4, -4.1], [s * 0.7, 1.6, -4]], 1, 0.3, H), path('hair', [[s * 0.4, 9, 1.4], [s * 1.6, 8.6, 2.6], [s * 2.2, 7.3, 2.9]], 0.6, 0.2, H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') { const r = hypot(abs(x) - EYE[0] + 0.1, y - EYE[1] + 0.05); return (r < 0.26 ? 0x14201c : r < 0.46 ? 0x4a7a5c : 0xf4ece0) | GLOW; }
    if (tag === 'hair') return toneAt(HAIR, lit(q, 0.12 * sin(x * 3 + z * 2)));
    if (tag === 'neck') return toneAt(SKIN, lit(q, -0.2));
    if (z > 0.6) {
      const e = hypot((abs(x) - EYE[0]) / 1.15, (y - EYE[1]) / 0.95);
      if (e < 1) return 0xa8483c;
      // They have run down his face for so long that there is a place for them.
      if (abs(abs(x) - 1.6 - 0.12 * (4 - y)) < 0.42 && y < 3.9 && y > 0) return abs(abs(x) - 1.5 - 0.12 * (4 - y)) < 0.24 ? (0xcfeef8 | GLOW) : SKIN[2];
      if (abs(y - 1.5 + 0.12 * x * x) < 0.24 && abs(x) < 1.3) return 0x5c2e2a;
      if (y < 2.4 && abs(y - 1.5) > 0.4 && vnoise(x * 2.4, y * 2.4, z * 2, 1215) > 0.5) return HAIR[1];
      if (abs(y - 7 - 0.05 * x * x) < 0.14 && abs(x) < 2) return SKIN[2];
    }
    return toneAt(SKIN, lit(q, 0.18, { fold: 0.44 }));
  },
});
/** His lids, when he shuts them. */
const lids = () => ({
  K: 2.4, box: [-2.6, 2.6, 3.4, 5.8, 1.8, 4.2], blend: 0, core: SKIN[1], shapes: [-1, 1].map((s) => ell('lid', [s * EYE[0], EYE[1], 2.76], [0.98, 0.8, 0.74], H)),
  paint: (q) => (q.d > 0 ? 0 : q.y < EYE[1] - 0.24 ? 0x5c3028 : SKIN[3]),
});

/** The cowl of it, hollow; and the holes for the glasses. */
const COWL = [ell('leather', [0, 5, -0.2], [4.5, 5, 4.9]), loft('leather', 'y', [[-3.6, 0, 0, 4.6, 4.3, 4], [0, 0, 0.3, 3.7, 3.8, 3.8], [4, 0, 0, 4.2, 4.3, 4.6]])];
const BEAK = [[0, 4.2, 3.4], [0, 4.4, 8.6], [0, 3.2, 13.6], [0, 0.6, 17.4], [0, -1.6, 18.6]];
/** It bends down at the end, like something that was made for getting at what is inside. */
const UPPER = path('beak', BEAK, 3, 0.42);
/** The line it opens along, at `z`. */
const LIPS = [[2, 3.3], [8.6, 3.7], [13.6, 2.8], [17.4, 0.4], [19.4, -2.2]];
const mouth = (z) => { let i = 1; while (i < LIPS.length - 1 && LIPS[i][0] < z) i++; const [[a, u], [b, v]] = [LIPS[i - 1], LIPS[i]]; return u + (v - u) * ((z - a) / (b - a)); };
const eyeWay = (s) => [s * sin(SPLAY), 0, cos(SPLAY)];
const along = (s, x, y, z) => { const [a, , c] = eyeWay(s); const [dx, dy, dz] = [x - s * LENS[0], y - LENS[1], z - LENS[2]]; const t = dx * a + dz * c; return [t, hypot(dx - a * t, dy, dz - c * t)]; };
const bored = (x, y, z) => min(...[-1, 1].map((s) => { const [t, r] = along(s, x, y, z); return max(r - 1.45, abs(t) - 3.4); }));
const mask = () => ({
  K: FINE, box: [-5.4, 5.4, -4, 10.4, -5.6, 19.4], blend: 0.6, core: LEATHER[0],
  shapes: [
    ...COWL.map((o) => ({ ...o, d: (x, y, z) => max(o.d(x, y, z), -SKULL.d(x, y, z) + 0.45, -bored(x, y, z), y < 4 ? 3 - hypot(x, z) : -9) })),
    // The upper half of the beak; it is hollow, for the herbs.
    { ...UPPER, d: (x, y, z) => max(UPPER.d(x, y, z), mouth(z) - y, z < 3.4 ? 3.4 - z : -9, max(UPPER.d(x, y, z) + 0.7, y - mouth(z) - 1) < 0 ? 0.4 : -9, -bored(x, y, z)) },
    // Rims for the glasses, screwed down.
    ...[-1, 1].map((s) => ({ tag: 'rim', hard: true, d: (x, y, z) => { const [t, r] = along(s, x, y, z); return max(abs(r - 1.86) - 0.52, abs(t) - 0.75); } })),
    // Straps, round the back and over.
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(COWL[0].d(x, y, z) - 0.2) - 0.36, abs(y - 5 - 0.1 * z) - 0.62, z - 2.6) }, { tag: 'strap', hard: true, d: (x, y, z) => max(abs(COWL[1].d(x, y, z) - 0.24) - 0.4, abs(y + 1.6) - 0.6) }, slab('buckle', [0, -1.6, 4.9], [0.9, 0.9, 0.4], 0.2),
    // The valve on his left cheek that the hose comes to.
    path('valve', [[-3.4, 1.9, 2.6], [-4.7, 1.4, 3.4]], 1.2, 1.3, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rim') return wave(atan2(y - LENS[1], abs(x) - LENS[0]), PI / 2) < 0.06 ? BRASS[0] : brass(q, 0.12);
    if (tag === 'buckle') return brass(q);
    if (tag === 'valve') return brass(q, wave(q.y * 1.6 + q.x, 1) < 0.16 ? -0.3 : 0);
    if (tag === 'strap') return hide(q, 0.06);
    if (tag === 'beak') {
      const e = y - mouth(z);
      if (e < 0.9 && q.ny < -0.3 && UPPER.d(x, y, z) < -0.5) return BILE[4];
      const t = q.shape.along(x, y, z);
      if (t > 0.86) return steel(q, 0.2);
      if (t > 0.825) return BRASS[3];
      if (abs(x) < 0.26) return LEATHER[1];
      if (abs(abs(x) - 0.55) < 0.3 && q.ny > 0.2 && wave(z, 1.1) < 0.14) return HIDE[1];
      if (e < 0.55) return LEATHER[5];
      return leather(q, -0.1 * clamp01((z - 9) / 7));
    }
    // It has been running down the outside of it as well.
    if (z > 2 && y < LENS[1] - 1.9 && abs(abs(x) - 2.5 - 0.1 * (3 - y)) < 0.36) return LEATHER[1];
    if (abs(x) < 0.24 && y > 6) return LEATHER[1];
    if (abs(abs(x) - 0.55) < 0.3 && y > 6 && wave(y + z * 0.7, 1.1) < 0.14) return HIDE[1];
    return leather(q, y < 0 ? -0.12 : 0.04);
  },
});
/** The lower half of it, from the hinge. */
const bill = () => {
  const [, hy, hz] = HINGE;
  return {
    K: FINE, box: [-3.6, 3.6, -4.8, 1.4, -0.6, 16], blend: 0.3, core: LEATHER[0],
    shapes: [{ ...UPPER, d: (x, y, z) => max(UPPER.d(x, y + hy, z + hz) - 0.05, y + hy - mouth(z + hz) + 0.25, 0.8 - z, max(UPPER.d(x, y + hy, z + hz) + 0.6, mouth(z + hz) - 1.1 - y - hy) < 0 ? 0.4 : -9) }],
    paint(q) {
      if (q.d > 0) return 0;
      const e = mouth(q.z + hz) - q.y - hy;
      if (q.ny > 0.3 && e > 0.5) return UPPER.d(q.x, q.y + hy, q.z + hz) < -0.5 ? BILE[q.z < 9 ? 2 : 3] : LEATHER[2];
      if (q.z > 13.4) return steel(q, 0.1);
      if (abs(q.x) < 0.24) return LEATHER[1];
      return e < 0.7 ? LEATHER[4] : leather(q, -0.14);
    },
  };
};
/** One of the glasses, looking along +z. */
const lens = () => ({
  K: 2.6, box: [-1.9, 1.9, -1.9, 1.9, -0.6, 1.1], blend: 0, core: BILE[2] & 0xffffff, skin: 99, shapes: [ell('glass', [0, 0, 0], [1.62, 1.62, 0.85], H)],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.x, q.y); return hypot(q.x + 0.6, q.y - 0.62) < 0.42 ? BILE[0] : r > 1.2 ? BILE[3] : r > 0.7 ? BILE[2] : BILE[1]; },
});
/** And what is left of the other. */
const FLAT = ell('', [0, 0, 0], [1.62, 1.62, 0.6]);
const shards = () => ({
  K: 2.6, box: [-1.9, 1.9, -1.9, 1.9, -0.6, 1], blend: 0, core: BILE[2] & 0xffffff, skin: 99, shapes: [{ tag: 'glass', hard: true, d: (x, y, z) => { const a = atan2(y, x); return max(FLAT.d(x, y, z), 1.32 - 0.62 * max(0, 1 - 3.2 * wave(a + 0.3, 1.26)) - (y < -0.5 ? 0.3 : 0) - hypot(x, y)); } }],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) < 1.1 ? BILE[0] : BILE[2]),
});

/* ------------------------------------------------------------ his hat ------------------------------------------------------------ */

export const HAT = { high: 6.6, brim: 9.8, inner: 4.2 };
const brimAt = (x, z) => 0.5 - 0.011 * (x * x + z * z) * (0.6 + 0.4 * sin(atan2(x, z) * 2 + 0.7)) + (z > 0 ? 0.004 * z * z : 0);
const CROWN = loft('felt', 'y', [[-1, 0, 0, 4.9, 5, 5], [3, 0, 0, 4.6, 4.7, 4.7], [5, 0, 0, 4.2, 4.3, 4.3], [HAT.high, 0, 0, 3.3, 3.4, 3.4]], H);
const INSIDE = ell('', [0, -1.2, 0.2], [4.2, 4.6, 4.5]);
const hat = () => ({
  K: FINE, box: [-11, 11, -2.2, 10, -11, 11], blend: 0.1, core: WAXED[0],
  shapes: [
    { ...less(CROWN, INSIDE), d: (x, y, z) => max(CROWN.d(x, y, z), y - HAT.high + 0.7 * clamp01(1 - hypot(x * 1.4, z) / 3), -INSIDE.d(x, y, z)) },
    { tag: 'brim', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(abs(y - brimAt(x, z)) - 0.5, r - HAT.brim - 0.16 * sin(atan2(x, z) * 5), HAT.inner - r); } },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(CROWN.d(x, y, z) - 0.4) - 0.5, abs(y - 1.9) - 1.15) }, slab('buckle', [0, 1.9, 5.3], [1.4, 1.5, 0.45], 0.3),
    // A card that belongs at the foot of a bed; and a sprig of something that did no good.
    { tag: 'card', hard: true, d: (x, y, z) => max(abs(CROWN.d(x, y, z) - 0.95) - 0.34, abs(atan2(x, z) - 1.05) * 5 - 1.7, abs(y - 3.6 - 0.24 * (atan2(x, z) - 1.05) * 5) - 1.9) },
    ...[[0, 0], [0.24, 1.5], [-0.22, 2.7]].flatMap(([d, h]) => { const a = -0.95 + d; const [x, z] = [sin(a) * 5.4, cos(a) * 5.4]; return [path('stem', [[x * 1.02, 1.6, z * 1.02], [x * 1.12, 3.4 + h, z * 1.1]], 0.3, 0.24, H), ...[0, 1, 2, 3, 4].map((j) => ell('petal', [x * 1.14 + 0.8 * sin(j * 1.257) * cos(a), 3.8 + h + 0.8 * cos(j * 1.257), z * 1.12 - 0.8 * sin(j * 1.257) * sin(a)], [0.56, 0.56, 0.4], H)), ell('heart', [x * 1.2, 3.8 + h, z * 1.18], [0.5, 0.5, 0.5], H)]; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'buckle': return hypot(x, y - 1.9) < 0.75 ? WAXED[0] : brass(q, 0.12);
      case 'band': return toneAt([0x1c2a0c, 0x314812, 0x4c6c1c, 0x6e962c, 0x9ac850], lit(q, 0.02));
      case 'card': return wave(y - 0.24 * (atan2(x, z) - 1.05) * 5, 0.95) < 0.13 && abs(atan2(x, z) - 1.05) * 5 < 1.2 ? LINEN[1] : LINEN[5];
      case 'stem': return 0x5a7a3a;
      case 'petal': return LINEN[5];
      case 'heart': return 0xf0c040;
      case 'brim': return hypot(x, z) > HAT.brim - 0.6 ? WAXED[4] : q.ny < -0.3 ? WAXED[1] : waxed(q, -0.24 + 0.08 * sin(atan2(x, z) * 3));
      default: return q.ny < -0.3 && y < 3 ? LINING[1] : waxed(q, -0.02);
    }
  },
});

/* ------------------------------------------------------------ his still ------------------------------------------------------------ */

/** On his back. From there: the middle of the ring his flasks stand in, how far out they stand, and the turn of each from straight up. */
export const STILL_AT = [0, 5.4, -6.4];
export const RING = [0, 5, -4.2];
export const RACK = { r: 17.4, at: [-1.36, -0.68, 0, 0.68, 1.36] };
/** The top of its chimney, and the door of the fire. */
export const FLUE = [5.2, 16.4, -7.8];
export const DOOR = [0, -8.2, -11];
const arcAt = (r, a) => [RING[0] + r * sin(a), RING[1] + r * cos(a), RING[2]];
const BOILER = ell('copper', [0, 0, -5.6], [6.4, 6.8, 5]);
const still = () => ({
  K: 1.8, box: [-19, 19, -13.4, 25, -12.4, 1.4], blend: 0.2, core: COPPER[0],
  shapes: [
    slab('board', [0, 0.6, -0.4], [4.6, 8.4, 0.7], 0.6), BOILER, ell('copper', [0, 7.6, -5.4], [3.6, 2.6, 3.3]), path('copper', [[0, 9.4, -5.2], [0, 13.4, -4.6], RING.map((v, i) => v + [0, RACK.r - 3.4, 0][i])], 1.4, 0.95),
    // Bands, and rivets round them.
    ...[-2.6, 2.8].map((y) => ({ tag: 'band', hard: true, d: (a, b, c) => max(abs(BOILER.d(a, b, c)) - 0.55, abs(b - y) - 0.7) })), hoop('band', [0, 6, -5.4], 3.5, 0.55, 'y', H),
    // The fire under it.
    slab('iron', [0, -8.4, -5.8], [4.2, 2.6, 3.6], 0.5), slab('door', [0, -8.2, -9.3], [2.7, 1.7, 0.5], 0.2), ...[-1.8, -0.6, 0.6, 1.8].map((x) => path('iron', [[x, -9.8, -9.8], [x, -6.6, -9.8]], 0.3, 0.3, H)), ...[-3.4, 3.4].map((x) => path('iron', [[x, -10.4, -3], [x * 1.1, -12.6, -3]], 0.5, 0.5, H)),
    path('iron', [[4, -7, -7], [6.4, -5, -8], [6.6, 4, -8.6], [FLUE[0], 11, -8], FLUE], 0.95, 0.95, H), hoop('iron', FLUE, 1.05, 0.4, 'y', H), ell('iron', [FLUE[0], FLUE[1] + 1.3, FLUE[2]], [1.8, 0.4, 1.8], H),
    // How hot it is.
    path('dial', [[0, 0.4, -10.2], [0, 0.4, -11.4]], 2.2, 2.2, H), hoop('band', [0, 0.4, -11.3], 2.2, 0.42, 'z', H),
    // The pipe that goes round, and a cup for each.
    { tag: 'pipe', hard: true, d: (x, y, z) => { const [dx, dy, dz] = [x - RING[0], y - RING[1], z - RING[2]]; return max(hypot(hypot(dx, dy) - RACK.r + 3.4, dz) - 0.75, abs(atan2(dx, dy)) - 1.46); } },
    ...RACK.at.flatMap((a) => [path('pipe', [arcAt(RACK.r - 3.4, a), arcAt(RACK.r - 0.6, a)], 0.7, 1.1, H), hoop('cup', arcAt(RACK.r - 0.3, a), 1.15, 0.5, abs(a) > 0.8 ? 'x' : 'y', H)]),
    ...[-1, 1].flatMap((s) => [path('pipe', [arcAt(RACK.r - 3.4, s * 1.4), [s * 8.4, 1.6, -4.6], [s * 5.6, 0.4, -5]], 0.75, 0.75, H), path('iron', [arcAt(RACK.r - 3.4, s * 0.72), [s * 3.8, 8, -0.8]], 0.36, 0.36, H)]),
    // The tap; and the chain that he pulls.
    path('pipe', [[-5.6, 3.4, -6.4], [-7.2, 5.2, -5], [-7, 8, -2.4]], 0.6, 0.6, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    switch (tag) {
      case 'board': return hide(q, 0.02);
      case 'band': case 'cup': return tag === 'band' && wave(atan2(x, z + 5.6), 0.42) < 0.07 ? BRASS[4] : brass(q);
      case 'pipe': return brass(q, wave(x + y, 4.4) < 0.05 ? 0.3 : 0.02);
      case 'iron': return steel(q, -0.1);
      case 'door': return z < -9.4 ? EMBER[hypot(x * 0.6, y + 9) < 0.7 ? 0 : hypot(x * 0.6, y + 9) < 1.3 ? 1 : 2] : STEEL[1];
      case 'dial': { if (z > -11) return brass(q); const r = hypot(x, y - 0.4); const a = atan2(x, y - 0.4); return r < 0.4 || (abs(a - 0.9) < 0.2 && r < 1.8) ? DARK : abs(a) < 2.3 && r > 1.3 && wave(a, 0.6) < 0.14 ? (a > 0.8 ? GORE[1] : DARK) : BILE[1]; }
      default: return copper(q, 0.02);
    }
  },
});
/** A flask, from the cup it stands in: as high as its cork. */
export const FLASK = { mid: 3, r: 2.9, tall: 9.4 };
const flaskShapes = [ell('glass', [0, FLASK.mid, 0], [FLASK.r, FLASK.r, FLASK.r]), path('neck', [[0, 5, 0], [0, 8, 0]], 1.05, 0.95, H), hoop('neck', [0, 8, 0], 0.95, 0.36, 'y', H), ell('cork', [0, 8.7, 0], [0.95, 0.8, 0.95], H)];
const flask = () => ({
  K: 2, box: [-3.4, 3.4, -0.4, 9.8, -3.4, 3.4], blend: 0.3, core: BILE[3] & 0xffffff, skin: 99, shapes: flaskShapes,
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cork') return 0x8a6440 | GLOW;
    if (tag === 'neck') return x < -0.3 ? 0xe8fcd0 | GLOW : 0x9cc070 | GLOW;
    if (hypot(x + 1.3, y - 4.4) < 0.75) return BILE[0];
    if (y > 4.3) return 0xa8cc6c | GLOW;
    if (y > 3.8) return BILE[0];
    return vnoise(x * 1.1, y * 1.1, z * 1.1, 1221) > 0.72 ? BILE[0] : BILE[q.nx > 0.5 || q.ny < -0.6 ? 3 : q.nx > 0 ? 2 : 1];
  },
});
/** The black one. There is a label on it. */
const black = () => ({
  K: 2, box: [-3.4, 3.4, -0.4, 9.8, -3.4, 3.4], blend: 0.3, core: 0x101408, skin: 99, shapes: flaskShapes,
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cork') return 0xa03020 | GLOW;
    if (tag === 'neck') return x < -0.3 ? 0xc8d8a0 | GLOW : 0x4a5a2a | GLOW;
    if (z > 1.2 && abs(x) < 1.7 && abs(y - 2.9) < 1.5) return (hypot(abs(x) - 0.6, y - 3.2) < 0.42 || (abs(x) < 0.8 && abs(y - 2) < 0.24) ? 0x14100c : 0xe8dcb8) | GLOW;
    if (hypot(x + 1.3, y - 4.4) < 0.7) return 0xd8f0a0 | GLOW;
    const v = vnoise(x * 0.8, y * 0.8, z * 0.8, 1223);
    return (v > 0.68 ? 0x78c020 : v > 0.6 ? 0x34600e : 0x10180c) | GLOW;
  },
});
/** What brings it from the still to his mask: corrugated. From the valve; its other end is under the mantle. */
const hose = () => ({
  K: 1.9, box: [-4, 3, -10, 1.4, -4.4, 4], blend: 0, core: DARK,
  shapes: [worked(path('hose', [[0, 0.4, 0], [-1.6, -1.6, 1.6], [-1.8, -4.8, 1.6], [-0.6, -8, -0.6]], 1.05, 1.05), (x, y, z) => 0.22 * sin((y + z * 0.5 - x * 0.5) * 5.6))],
  paint: (q) => (q.d > 0 ? 0 : wave(q.y + q.z * 0.5 - q.x * 0.5, 1.12) < 0.2 ? WAXED[1] : toneAt([0x1c1a16, 0x34302a, 0x544c40, 0x7a7060], lit(q, 0.06))),
});
/** At his hip: they go up and down in it according to the weather. */
const jar = () => ({
  K: 2.1, box: [-3.2, 3.2, -9.4, 1, -3.2, 3.2], blend: 0.1, core: BILE[3] & 0xffffff,
  shapes: [hoop('brass', [0, -0.3, 0], 0.7, 0.28, 'z', H), path('brass', [[0, -1, 0], [0, -1.9, 0]], 1.9, 2.1, H), loft('glass', 'y', [[-8.8, 0, 0, 2.4, 2.4, 2.4], [-7.8, 0, 0, 2.7, 2.7, 2.7], [-3.4, 0, 0, 2.7, 2.7, 2.7], [-2, 0, 0, 1.8, 1.8, 1.8]], H), pair({ tag: 'cord', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.75) - 0.36, abs(atan2(z, x)) - 0.14, abs(y + 5) - 4) }), { tag: 'cord', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.6) - 0.5, abs(y + 8.5) - 0.5) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'brass') return brass(q);
    if (tag === 'cord') return hide(q, 0.1);
    const a = atan2(x, z);
    for (const [at, y0, w] of [[0.5, -5.4, 1], [-0.9, -6.4, -1], [2.2, -5, 1], [-2.4, -5.8, -1]]) if (abs(a - at - 0.24 * w * sin((y - y0) * 1.9)) * 2.7 < 0.62 - 0.05 * (y - y0) ** 2) return y > y0 + 1.2 ? STRIPE[1] : LEECH[1];
    return y > -3.4 ? 0xb8d890 | GLOW : BILE[wave(y + a, 2.3) < 0.1 ? 1 : 3];
  },
});

/* ------------------------------------------------------------ his arms ------------------------------------------------------------ */

/** The mantle over the top of an arm: all of it, and the cap of it. */
const CAPE = [1, -1].map((s) => loft('', 'y', [[-8, 0.4 * s, 0, 3.4, 3.6, 3.6], [-0.6, 0.1 * s, 0, 2.9, 3.2, 3.2], [1.8, -0.4 * s, 0, 1.9, 2.3, 2.3]]));
const arm = (s) => () => ({
  K, box: [-4.6, 4.6, -13.6, 3.2, -4.6, 4.6], blend: 0.8, shell: 0.3, core: WAXED[0],
  shapes: [
    worked(loft('coat', 'y', [[-13, 0, 0, 1.9, 2, 2], [-9, 0, 0, 1.95, 2.1, 2.1], [-4, s * 0.1, 0, 2.2, 2.4, 2.4], [0, s * 0.1, 0, 2.3, 2.5, 2.5], [1.8, 0, 0, 1.5, 1.8, 1.8]]), (x, y, z) => 0.22 * sin(atan2(x, z) * 5 + y * 0.8)),
    ...[[-6.4, 0, 2.2], [-2.6, 0.8, 1.8]].map(([at, out, long], i) => ({ tag: i ? 'mantle2' : 'mantle', hard: true, d: (x, y, z) => max(abs(CAPE[s > 0 ? 0 : 1].d(x, y, z) - out) - 0.42, points(x, z, at, 7, long) - y, y - 1.4) })), { tag: 'mantle2', hard: true, d: (x, y, z) => max(CAPE[s > 0 ? 0 : 1].d(x, y, z) - 1.1, 0.2 - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'coat') return waxed(q);
    if (inward(q) && y < 0) return LINING[1];
    const e = y - points(x, z, ...(tag === 'mantle' ? [-6.4, 7, 2.2] : [-2.6, 7, 1.8]));
    return e < 0.5 ? WAXED[5] : e < 0.95 ? WAXED[1] : waxed(q, 0.1 + 0.08 * sin(atan2(x, z) * 7 + 1.57));
  },
});
/** Out of his left sleeve: where, on the forearm; and how wide the mouth of it is. */
export const CUFF = [0, -10.6, 1.4];
const SLEEVE = worked(loft('', 'y', [[-11, 0, 0.8, 3.7, 4.2, 2.9], [-6, 0, 0.3, 2.7, 2.9, 2.4], [0, 0, 0, 2, 2.1, 2.1], [1.6, 0, 0, 1.4, 1.5, 1.5]]), (x, y, z) => 0.24 * sin(atan2(x, z) * 6) * clamp01(-y / 9));
const MOUTH = loft('', 'y', [[-12, 0, 0.9, 3.9, 4.4, 3], [-8, 0, 0.5, 3.1, 3.4, 2.6]]);
const fore = (s) => () => ({
  K, box: [-4.8, 4.8, -13.4, 2.4, -4.4, 5.6], blend: 0.6, core: WAXED[0],
  shapes: s > 0 ? [
    worked(loft('coat', 'y', [[-7, 0, 0, 1.7, 1.8, 1.8], [0, 0, 0, 1.9, 2, 2], [1.6, 0, 0, 1.4, 1.5, 1.5]]), (x, y, z) => 0.2 * sin(atan2(x, z) * 4 + y * 0.9)),
    // A gauntlet to the elbow, with a strap to it.
    { tag: 'glove', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.6 - 0.12 * (y + 5)) - 0.46, abs(y + 6.4) - 2.8) }, loft('glove', 'y', [[-11.8, 0, 0, 1.45, 1.55, 1.55], [-6, 0, 0, 1.9, 2, 2]]), ...[-9, -5].map((y) => hoop('strap', [0, y, 0], 2.3 + 0.1 * (y + 9), 0.42, 'y', H)), ...[-9, -5].map((y) => slab('buckle', [2.5 + 0.1 * (y + 9), y, 0], [0.45, 0.7, 0.7], 0.2)),
  ] : [
    // It is as wide as a bucket at the end.
    { tag: 'sleeve', hard: true, d: (x, y, z) => { const o = SLEEVE.d(x, y, z); return max(o, -10.8 - y, y < -5.6 ? -0.95 - o : -9); } },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(MOUTH.d(x, y, z) - 0.1) - 0.5, abs(y + 10.1) - 0.8) },
    loft('glove', 'y', [[-12, 0, -0.4, 1.4, 1.4, 1.4], [-5, 0, 0, 1.7, 1.7, 1.7]]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'glove' ? hide(q, q.y > -4.2 ? 0.3 : 0.04) : q.tag === 'strap' ? HIDE[1] : q.tag === 'buckle' ? brass(q) : q.tag === 'band' ? (inward(q) ? BRASS[1] : wave(atan2(q.x, q.z), 0.52) < 0.08 ? BRASS[0] : brass(q, 0.06)) : inward(q) && q.y < -5.6 ? LINING[0] : waxed(q)),
});
const handC = (q) => (q.d > 0 ? 0 : hide(q, q.tag === 'finger' ? 0.16 : 0.08));
const handR = () => ({ K: FINE, box: [-3, 3, -3, 2.6, -3, 3], blend: 0.5, core: HIDE[0], shapes: fist(1, 1.02), paint: handC });
/** His left is open, or it is shut: two pieces, and one of them is to be seen. */
const handL = () => ({ K: FINE, box: [-3, 3, -5.4, 2.4, -3, 3.2], blend: 0.5, core: HIDE[0], shapes: palm(-1, 1.04), paint: handC });
const fistL = () => ({ K: FINE, box: [-3, 3, -3, 2.6, -3, 3], blend: 0.5, core: HIDE[0], shapes: fist(-1, 1.02), paint: handC });

const thigh = () => () => ({ K: 1.5, box: [-3.6, 3.6, -15, 2.8, -3.6, 3.6], blend: 0.8, core: WAXED[0], shapes: [loft('cloth', 'y', [[-14.4, 0, 0, 1.9, 2.1, 1.9], [-8, 0, 0, 2.2, 2.4, 2.3], [0, 0, 0, 2.7, 2.9, 2.9], [1.6, 0, 0, 2.2, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : waxed(q, -0.12)) });
const shin = () => () => ({
  K, box: [-3.4, 3.4, -13.9, 3, -3.6, 3.6], blend: 0.7, core: HIDE[0],
  shapes: [
    loft('boot', 'y', [[-13.1, 0, 0, 1.5, 1.7, 1.7], [-9, 0, -0.1, 1.65, 1.8, 2.1], [-4, 0, -0.2, 2, 2.1, 2.6], [-0.6, 0, 0, 2.2, 2.4, 2.3], [1.4, 0, 0.2, 1.7, 2, 1.7]]),
    ...[-3.4, -6.6, -9.8].map((y) => hoop('strap', [0, y, -0.1], 2.35 - 0.05 * (-y), 0.36, 'y', H)), ...[-3.4, -6.6, -9.8].map((y) => slab('buckle', [2.45 + 0.05 * y, y, 0.3], [0.4, 0.6, 0.6], 0.2)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'buckle' ? brass(q) : q.tag === 'strap' ? HIDE[1] : waxed(q, 0.02)),
});
const SOLE = THORNE_BONES.sole;
const foot = (s) => () => ({
  K, box: [-3, 3, -SOLE, 2, -3.4, 6.8], blend: 0.6, core: HIDE[0],
  shapes: [
    path('boot', [[0, 1, 0], [0, -0.6, 0]], 1.65, 1.7), loft('boot', 'z', [[-2.3, 0, -0.9, 1.3, 1.2, 1.3], [-0.6, 0, -0.5, 1.7, 1.5, 1.6], [2, s * 0.1, -0.7, 1.75, 1.3, 1.5], [4.6, s * 0.2, -0.9, 1.7, 0.9, 1.3], [6.3, s * 0.2, -1.2, 0.8, 0.6, 1]]),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + SOLE - 0.35) - 0.36, hypot((x - s * 0.12) / 2, (z - 1.8) / 4.5) * 2 - 2, z < 0.6 && z > -0.2 ? 0.3 : -9) }, slab('sole', [0, -SOLE + 0.6, -1.5], [1.6, 0.6, 1.1], 0.2),
    slab('buckle', [s * 0.1, 0.35, 2.4], [1, 0.4, 0.8], 0.2),
  ].map((o) => cut(o, (x, y) => -SOLE - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? HIDE[1] : q.tag === 'buckle' ? brass(q, 0.1) : waxed(q, 0.06)),
});

/* ------------------------------------------------------------ his saw ------------------------------------------------------------ */

/** Along it from the middle of his fist: the end of the handle, where the blade begins and where it ends, and how deep it is: from its back (-z) to its teeth (+z). */
export const SAW = { butt: -6.4, root: 5, tip: 33, back: -3.4, teeth: 4.6 };
const toothed = (y) => SAW.teeth - 0.04 * (y - SAW.root) - 2 * wave(y, 2.1);
const nose = (y) => max(0, y - (SAW.tip - 4)) ** 2 * 0.24;
const saw = () => ({
  K: 2, box: [-2, 2, SAW.butt - 1.6, SAW.tip + 1, -5.4, 6.6], blend: 0.1, core: STEEL[0],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const e = min(toothed(y) - nose(y) * 0.5 - z, z - SAW.back - 0.02 * (y - SAW.root) - nose(y)); return max(abs(x) - 0.24 - 0.2 * clamp01(e / 2), -e, SAW.root - y, y - SAW.tip, hypot(y - 29.6, z + 0.6) < 0.95 ? 0.4 : -9); } },
    // Down the back of it a rib of brass, so that it cannot bend.
    path('brass', [[0, SAW.root - 0.6, SAW.back - 0.2], [0, 24, SAW.back + 0.2], [0, 30, SAW.back + 0.7]], 0.78, 0.6, H), slab('brass', [0, SAW.root, 0.4], [0.95, 1, 4], 0.3), ...[-2, 0.6, 3].map((z) => ell('rivet', [0.95, SAW.root, z], [0.4, 0.5, 0.5], H)), ...[-2, 0.6, 3].map((z) => ell('rivet', [-0.95, SAW.root, z], [0.4, 0.5, 0.5], H)),
    // Something to hold, and something to keep his knuckles.
    path('grip', [[0, 4.4, 0], [0, -3.4, 0]], 1.05, 1.1, H), ell('brass', [0, -5, -0.3], [1.4, 1.5, 1.6], H), path('brass', [[0, 4.6, 3.6], [0, 2.4, 5], [0, -2, 4.8], [0, -4.8, 1.2]], 0.55, 0.55, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    if (tag === 'brass') return brass(q);
    if (tag === 'rivet') return BRASS[4];
    if (tag === 'grip') return wave(y + z * 0.3, 1.2) < 0.12 ? HIDE[0] : toneAt([0x2a1a10, 0x4c3220, 0x744f32, 0x9a7048], lit(q, 0.06));
    const e = toothed(y) - z;
    if (e < 1.1) return e < 0.55 ? STEEL[5] : STEEL[4];
    // He cleans it, but not between the teeth.
    if (e < 2 + 1.6 * vnoise(y * 0.4, 1, 2, 1225)) return toneAt(BLOOD, lit(q, 0.1));
    if (abs(z + 1.6) < 0.2 && y > 8 && y < 24) return STEEL[1];
    return toneAt(STEEL, lit(q, 0.06 + (vnoise(y * 0.24, z * 1.6, 1, 1227) - 0.5) * 0.24, { mottle: 0.06 }));
  },
});

/* ------------------------------------------------------------ his leech ------------------------------------------------------------ */

/** One length of it along +y, that the next begins at the end of. */
export const LENGTH = 7;
const leech = () => ({
  K: 1.9, box: [-2.7, 2.7, -0.9, LENGTH + 0.9, -2.2, 2.2], blend: 0, core: LEECH[0],
  shapes: [{ tag: 'leech', hard: false, d: (x, y, z) => hypot(x / 1.2, z) - 1.72 - 0.17 * sin(y * PI * 2 / 1.4) + 1.1 * max(0, -y, y - LENGTH) ** 1.5 }],
  paint(q) {
    if (q.d > 0) return 0;
    const a = atan2(q.x, q.z);
    if (abs(abs(a) - 0.72) < 0.17) return STRIPE[wave(q.y, 1.4) < 0.24 ? 0 : 2];
    if (abs(a) > 2.5) return toneAt([0x5a4a20, 0x8a7434, 0xb49c54], lit(q, 0.1));
    if (abs(a) < 0.24 && wave(q.y, 2.8) < 0.12) return STRIPE[1];
    return toneAt(LEECH, lit(q, wave(q.y + 0.35, 1.4) < 0.16 ? -0.24 : 0.1, { top: 0.1, front: 0.24 }));
  },
});
/** The end of it that matters, along +y: three jaws, in a ring. */
const GUMS = [0x2c0608, 0x5c0e12, 0x921c1c, 0xc43c30];
const maw = () => ({
  K: 2.2, box: [-3.6, 3.6, -1, 5.8, -3.6, 3.6], blend: 0.2, core: 0x4a1014,
  shapes: [
    { tag: 'leech', hard: true, d: (x, y, z) => { const r = hypot(x, z); const o = y < 1.6 ? 1.75 : 1.75 + 0.36 * (y - 1.6) ** 1.35; return max(r - o - 0.14 * sin(y * PI * 2 / 1.4), y - 5.2 + 0.24 * abs(sin(atan2(x, z) * 1.5)) , -0.8 - y, y > 1.4 ? o - 0.75 - r + (y < 2.4 ? (2.4 - y) * 1.6 : 0) : -9); } },
    ...[0, 1, 2].flatMap((i) => { const a = i * 2.094; return [0, 1].map((j) => path('fang', [[sin(a + j * 0.5 - 0.25) * 2.4, 3.6, cos(a + j * 0.5 - 0.25) * 2.4], [sin(a) * 1.1, 4.6, cos(a) * 1.1]], 0.44, 0.14, H)); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fang') return 0xfff4dc;
    if (q.y > 1.4 && (q.nx * q.x + q.nz * q.z < -0.05 || hypot(q.x, q.z) < 1.3)) return toneAt(GUMS, lit(q, q.y > 3.4 ? 0.24 : -0.1));
  if (q.y > 4.5) return 0x8a4438;
    const a = atan2(q.x, q.z);
    return abs(abs(a) - 0.72) < 0.2 ? STRIPE[2] : toneAt(LEECH, lit(q, 0.12, { top: 0.1, front: 0.24 }));
  },
});

/* ------------------------------------------------------------ small things ------------------------------------------------------------ */

/** A ninth part of a letter. */
export const SCRAP = [2.3, 1.7];
const scrap = () => ({
  K: 2.6, box: [-1.2, 1.2, -0.9, 0.9, -0.3, 0.3], blend: 0, core: LINEN[4], skin: 99, shapes: [slab('paper', [0, 0, 0], [SCRAP[0] / 2 - 0.05, SCRAP[1] / 2 - 0.05, 0.16], 0)],
  paint: (q) => (q.d > 0 ? 0 : (q.nz > 0 && abs(q.x) < 0.86 && wave(q.y, 0.8) < 0.16 ? 0x7c6a58 : 0xfff6e0) | GLOW),
});
/** Feverwort. It does nothing. */
const wort = () => ({
  K: 1.7, box: [-3, 3, 0, 7.6, -3, 3], blend: 0, core: 0x3a5a28,
  shapes: [
    path('stem', [[0, 0, 0], [0.3, 3, 0.1], [0, 5.6, 0]], 0.34, 0.3, H), ...[0.4, 2.5, 4.6].map((a, i) => path('leaf', [[0.1, 1.2 + i * 0.7, 0], [sin(a) * 1.5, 2 + i * 0.7, cos(a) * 1.5], [sin(a) * 2.5, 1.7 + i * 0.7, cos(a) * 2.5]], 0.5, 0.24, { hard: true, flat: 0.5 })),
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.047; return ell('petal', [sin(a) * 1.4, 5.9, cos(a) * 1.4], [0.8, 0.4, 0.8], H); }), ell('heart', [0, 6.1, 0], [0.85, 0.6, 0.85], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'petal' ? toneAt([0xb8c4d8, 0xe0e8f0, 0xffffff], lit(q, 0.3)) : q.tag === 'heart' ? 0xf4c848 : q.tag === 'leaf' ? toneAt([0x2c4a20, 0x4a7434, 0x74a050], lit(q, 0.1)) : 0x4a6c34),
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, lids, mask, bill, lens, shards, hat, still, flask, black, hose, jar, handR, handL, fistL, saw, leech, maw, scrap, wort };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function doctorThorneForm() {
  return (form ||= joinForms([], THORNE_U, [
    ...Object.entries(ONCE).map(([k, make]) => [k, () => carveForm(make())]),
    ...Object.entries(SIDES).flatMap(([k, make]) => [1, -1].map((s) => [`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(make(s)())])),
  ]));
}
