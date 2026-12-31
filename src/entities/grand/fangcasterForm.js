import { carveForm, clamp01, ell, hoop, joinForms, lathe, loft, pair, path, slab, toneAt } from '../giantForm.js';
import { around, cut, fist, lit, skull, trunk, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BELLY, COPPER, GOLD, GREEN, PLUM, SAND, SCALE, TAN, belly, copper, dusk, gold, plum, sand, scaly, tan, wave } from './viperPaint.js';

/**
 * The Dustviper Charmer, carved in pieces over the kit's man: an old tall snake-charmer in a robe striped like a market tent, with a
 * turban as wide as his shoulders, a beard forked like a tongue and a face that has gone to scales. He has a gourd pipe in both hands, and on
 * his back a basket with the lid off, and she who lives in it looks out over his left shoulder.
 *
 * One unit is CHARMER_U metres; +z is the way he faces.
 */
const { abs, atan2, floor, hypot, max, sin } = Math;
export const CHARMER_U = 0.04;
export const CHARMER_BONES = { hip: 28, waist: 1.4, neck: [0, 13.4, 0.5], shoulder: [5, 11, 0], arm: 9.6, grip: 10.2, wrist: 9.4, leg: [2.5, 0, 0], thigh: 13.2, shin: 12.3, sole: 2.5 };
/** His mouth, from his neck; the basket, from his waist; and the viper in it: her joints, each so far above the last. */
export const MOUTH = [0, 2.6, 4];
export const BASKET = { at: [0, -2.4, -8.6], high: 13.6 };
export const SNAKE = { at: [-1.2, 9.4, 0], long: [5.8, 5.8, 5.6, 5, 4], r: [2.1, 2.15, 2, 1.75, 1.5, 1.35], spits: 5.6 };
/** The pipe lies along its own y, away from his mouth: where that is, his two hands, and the end of the reeds. */
export const PIPE = { mouth: -9.6, right: 2.8, left: 6.4, end: 11 };
export const TURBAN = 8.2;
const FLOOR = -CHARMER_BONES.hip;
const H = { hard: true };
/** A lathe's profile, written from the bottom of it up. */
const upward = (prof) => prof.map(([y, r]) => [-y, r]).reverse();
const K = 1.8;
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.15 * hypot(q.x, q.z);

/* ------------------------------------------------------------ his robe ------------------------------------------------------------ */

/** Stripes of it, by how far round (or along): sand, green, sand, plum, with a thread of gold beside the plum. */
const STRIPES = 16;
function striped(q, u, more = 0) {
  const k = ((u % 4) + 4) % 4;
  const f = k - floor(k);
  const edge = f < 0.1 || f > 0.9;
  if (k >= 3) return edge ? GOLD[3] : plum(q, more + 0.04);
  if (k >= 1 && k < 2) return edge ? SAND[1] : toneAt(GREEN, lit(q, more + 0.04, { fold: 0.42, mottle: 0.1 }));
  return sand(q, more);
}
const HEM = FLOOR + 0.6;
const BELL = loft('robe', 'y', [[HEM - 1, 0, -0.8, 10, 8.4, 9.6], [-20, 0, -0.4, 8.6, 7, 8], [-11, 0, 0, 7, 5.4, 6], [-4, 0, 0, 5.6, 4.3, 4.6], [0.6, 0, 0, 4.4, 3.5, 3.5], [2, 0, 0, 4.2, 3.4, 3.4]]);
const HUNG = worked(BELL, (x, y, z) => 0.5 * sin(atan2(x, z) * 8) * clamp01((-y - 1) / 12));
const skirts = () => ({
  K: 1.4, box: [-11.6, 11.6, HEM - 0.2, 2, -12, 9.4], blend: 0.2, core: SAND[0],
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.56, y - 1.4, HEM - y) },
    // The ends of his belt, and what hangs on them: a gourd, a string of teeth.
    path('sash', [[1.2, 0.2, 4.6], [1.6, -6, 6], [1.8, -13, 7.6]], 0.8, 1.1, { hard: true, flat: 1.1 }), path('cord', [[4.7, 0.3, 2], [5.6, -3, 3.4]], 0.3, 0.3, H), ell('gourd', [5.9, -6, 3.8], [1.7, 1.9, 1.7], H), ell('gourd', [5.7, -3.8, 3.5], [1, 1, 1], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'sash') return y < -11.4 ? (y < -12.4 ? GOLD[3] : GOLD[4]) : plum(q, 0.1 * sin(y));
    if (tag === 'cord') return TAN[3];
    if (tag === 'gourd') return y > -3.2 ? COPPER[4] : toneAt([0x3a200c, 0x6a3e16, 0x9a6224, 0xc48a3c, 0xe2b466], lit(q, 0.1));
    if (HUNG.d(x, y, z) < -0.2) return SAND[0];
    const low = y - HEM;
    if (low < 2.6) return low < 0.7 ? SAND[1] : wave(atan2(x, z) * 9, 1) < 0.36 + 0.2 * (low - 1.2) ? GOLD[4] : PLUM[2];
    return striped(q, (atan2(x, z) / Math.PI) * STRIPES / 2 + 40.5, 0.12 * sin(atan2(x, z) * 8) - 0.16 * clamp01((6 - low) / 6));
  },
});
const chest = () => ({
  K, box: [-8.4, 8.4, -3, 15.2, -5.6, 7], blend: 0.7, core: SAND[0],
  shapes: [
    ...trunk('robe', 0.8, 0.82), path('neck', [[0, 12, -0.2], [0, 15.4, 0.4]], 1.9, 1.7),
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(hypot(x / 4.6, (z - 0.1) / 3.5) - 1) * 3.6 - 0.66 - 0.14 * sin(y * 3.6 + x * 0.6), abs(y - 0.6) - 2.1) },
    // The straps of the basket, and a shawl under them, with a point of it before.
    pair(path('strap', [[3.6, 12.6, -2.6], [3.9, 12.6, 1], [3.7, 8, 4], [3.6, 2, 3.6], [4.2, 0, 0]], 0.66, 0.66, { hard: true, flat: 1.4 })),
    { tag: 'shawl', hard: true, d: (x, y, z) => { const a = abs(atan2(x, z)); const r = hypot(x / 1.42, z / 1.02); return max(abs(r - 3 - 0.44 * (13.8 - y)) - 0.5 - 0.1 * sin(atan2(x, z) * 9), y - 14, 9.4 + 0.9 * a - y - (a < 0.7 ? (0.7 - a) * 4.6 : 0)) * 0.72; } },
    // Beads: big ones, and an eye of glass among them.
    ...Array.from({ length: 11 }, (_, i) => { const t = (i - 5) / 5; return { ...ell('bead', [t * 3.4, 7.4 + 5.2 * t * t, 5.7 - 2.8 * t * t], i === 5 ? [1.05, 1.15, 0.8] : [0.6, 0.6, 0.6], H), i }; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'neck') return z > 0 ? belly(q, y, 0, 1.3) : scaly(q, x + z, y);
    if (tag === 'sash') return plum(q, 0.14 * sin(y * 3.6 + x * 0.6));
    if (tag === 'strap') return wave(y + z, 2.2) < 0.18 ? COPPER[4] : tan(q, 0.06);
    if (tag === 'bead') return q.shape.i === 5 ? (hypot(x, y - 7.4) < 0.5 ? 0x101418 : hypot(x, y - 7.4) < 0.85 ? 0x9ae03a | GLOW : GOLD[4]) : q.shape.i % 2 ? toneAt(GREEN, lit(q, 0.2)) : copper(q, 0.2);
    if (tag === 'shawl') return wave(hypot(x, z) + 0.6 * (13 - y), 2.6) < 0.2 ? GOLD[3] : dusk(q, 0.1 + 0.1 * sin(atan2(x, z) * 9));
    return striped(q, x * 0.62 + 40.5, 0.02);
  },
});
const hips = () => ({ K: 1.5, box: [-5.4, 5.4, -5, 2.4, -4.6, 4.6], blend: 0.8, core: SAND[0], shapes: [loft('robe', 'y', [[-4.6, 0, 0, 4, 3, 3.1], [2, 0, 0, 3.7, 2.8, 2.8]])], paint: (q) => (q.d > 0 ? 0 : sand(q, -0.1)) });

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const FACE = [0x2c4a30, 0x4a7446, 0x6e9656, 0x96b26c, 0xbccb88, 0xdce2ae];
const head = () => ({
  K: 2.2, box: [-8, 8, -11.6, 17.6, -8.4, 7.4], blend: 0.6, core: SCALE[1],
  shapes: [
    ...skull({ nose: 0.42, brow: 1.2, ears: false, wide: 0.94 }), pair(path('lip', [[0, 2.35, 3.55], [1.5, 2.45, 2.9]], 0.4, 0.3)), pair(path('skin', [[1.2, 3.4, 3], [2.6, 3.8, 1.6]], 0.6, 0.7)),
    // Each side of his beard, and his moustaches, thin as string.
    pair(path('beard', [[1, 1.5, 2.8], [1.5, -1.6, 3.6], [1.2, -5.4, 4.5], [1.9, -9.6, 4.5]], 1.25, 0.24)), pair(path('beard', [[0.6, 2.9, 3.8], [2.4, 1.9, 3.6], [3, -1.4, 3.9]], 0.36, 0.2, H)),
    // The turban: turn over turn, one of them the wrong way, and a high fold up out of the top with a brooch before it.
    ...[[7.7, 3.7, 1.35, 0.12, -0.14], [9.3, 4.5, 1.8, -0.18, -0.12], [11.1, 4.2, 1.9, 0.16, 0], [12.8, 2.9, 1.8, -0.12, 0]].map(([y, r, w, tip, back], i) => ({ tag: 'turban', i, hard: true, d: (x, yy, z) => { const h = yy - y - tip * x - back * z; const a = atan2(x, z + 0.4); return (hypot(hypot(x, (z + 0.4) / 1.06) - r, h * 0.92) - w - 0.13 * sin(a * 3 + h * 3.4 + i * 2)) * 0.9; } })),
    ell('turban', [0, 12.2, -0.4], [4, 3, 4], H), path('plume', [[0.2, 10, 5], [0.4, 13.6, 5.6], [0, 17, 4.6]], 0.9, 0.3, { hard: true, flat: 1.6 }), ell('brooch', [0, 10, 6], [1.35, 1.6, 0.7], H),
    // And the end of it, down behind his right ear.
    path('end', [[3.4, 8, -3], [4.4, 4, -3.8], [4.2, -0.6, -3.6]], 1.1, 0.9, { hard: true, flat: 1.8 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'turban') { const i = q.shape.i ?? 1; const h = wave(atan2(x, z) * 3 + (y - 11) * 1.5, 3.14); return i === 1 ? (abs(y - 9.3 + 0.18 * x + 0.12 * z) < 0.3 ? GOLD[4] : plum(q, 0.2 * h - 0.1)) : h < 0.1 ? SAND[1] : sand(q, 0.1 * h + 0.08); }
    if (tag === 'end') return y < 0.4 ? GOLD[3] : wave(y, 2.6) < 0.2 ? PLUM[3] : sand(q);
    if (tag === 'plume') return y > 14.6 ? 0x9a427a : wave(y * 1.4 + abs(x), 1) < 0.4 ? GREEN[1] : GREEN[3];
    if (tag === 'brooch') return hypot(x / 0.8, (y - 10) / 1.05) < 0.85 ? (abs(x) < 0.22 ? 0x12200a : VENOM_EYE) : gold(q, 0.1);
    if (tag === 'beard') return wave(x * 2 + y * 0.25, 0.8) < 0.3 ? 0x8a8474 : toneAt([0x5a5448, 0x8e8778, 0xb6b0a0, 0xd6d2c4, 0xeceadc], lit(q, 0.1));
    if (tag === 'lip') return SCALE[1];
    if (z > 1.4 && y > 3.6) {
      const [u, v] = [abs(x) - 1.4, y - 4.35];
      if (abs(u) < 0.95 && abs(v) < 0.52) return abs(u) < 0.2 ? 0x120a04 : 0xffc83a | GLOW;
      if (abs(u) < 1.25 && abs(v) < 0.8) return 0x1c1020;
    }
    if (tag === 'nose' && abs(abs(x) - 0.4) < 0.2 && y < 3.5) return SCALE[0];
    return scaly(q, x, y, 0.08, { ramp: FACE, w: 1.1, h: 1, deep: 0.12 });
  },
});
const VENOM_EYE = 0x9ae03a | GLOW;

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-4.4, 4.4, -10.6, 4, -4, 4], blend: 0.8, core: SAND[0],
  shapes: [ell('robe', [s * 0.3, -0.6, 0], [2.6, 2.8, 2.7]), worked(loft('robe', 'y', [[-10, 0, 0, 1.9, 2.1, 2.1], [-5, 0, 0, 2.1, 2.2, 2.2], [0, 0, 0, 2.3, 2.4, 2.4]]), (x, y, z) => 0.16 * sin(y * 1.6 + atan2(x, z)))],
  paint: (q) => (q.d > 0 ? 0 : striped(q, around(q) * 0.95 + 40.5, 0.04)),
});
const fore = () => () => ({
  K: 2, box: [-2.4, 2.4, -10, 2, -2.4, 2.4], blend: 0.5, core: SCALE[0],
  shapes: [loft('skin', 'y', [[-9.4, 0, 0, 0.95, 1.05, 1.05], [-4, 0, 0, 1.3, 1.4, 1.4], [0.8, 0, 0, 1.6, 1.7, 1.7]]), ...[-7.9, -6.9].map((y) => hoop('gold', [0, y, 0], 1.25, 0.36, 'y', H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q, 0.04) : scaly(q, around(q) * 1.6, q.y, 0.06, { ramp: FACE, w: 1.2, h: 1.1 })),
});
/** Sleeves cut like a pair of bells, that hang from his elbows whichever way they point. */
const FALL = worked(loft('robe', 'y', [[-9.4, 0, -1.2, 4.2, 3, 4.4], [-5, 0, -0.6, 3.1, 2.5, 3.1], [0.6, 0, 0, 2.05, 2.1, 2.2], [1.8, 0, 0, 1.5, 1.6, 1.6]]), (x, y, z) => 0.2 * sin(atan2(x, z) * 6) * clamp01(-y / 5));
const mouthOf = (z) => -8.4 + 0.42 * max(-3, z);
const sleeve = () => ({
  K: 1.7, box: [-5, 5, -10.4, 2.2, -6.6, 3.8], blend: 0.2, core: PLUM[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) + 0.3) - 0.66, y - 1.4, mouthOf(z) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - mouthOf(q.z);
    if (inward(q)) return PLUM[1];
    if (v < 1.5) return v < 0.6 ? GOLD[4] : PLUM[3];
    return striped(q, around(q) * 1.27 + 40.5, 0.1 * sin(around(q) * 6));
  },
});
const hand = (s) => () => ({
  K: 2.3, box: [-2.2, 2.2, -2.6, 2.4, -2.4, 2.4], blend: 0.4, core: SCALE[0], shapes: fist(s, 0.8),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && wave(q.y, 1) < 0.2 ? SCALE[1] : scaly(q, q.z, q.y, 0.08, { ramp: FACE, w: 1.1, h: 1 })),
});
const thigh = () => () => ({ K: 1.3, box: [-3, 3, -14, 2.4, -3, 3], blend: 0.8, core: TAN[0], shapes: [loft('cloth', 'y', [[-13.4, 0, 0, 1.9, 2, 2], [1, 0, 0, 2.3, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : sand(q, -0.1)) });
const shin = () => () => ({ K: 1.5, box: [-2.6, 2.6, -13, 2, -2.8, 2.6], blend: 0.8, core: TAN[0], shapes: [loft('cloth', 'y', [[-12.4, 0, 0, 1.1, 1.2, 1.2], [-9, 0, 0, 1.9, 1.9, 2], [0.8, 0, 0, 1.9, 2, 2]])], paint: (q) => (q.d > 0 ? 0 : q.y < -10.4 ? scaly(q, q.x, q.y) : sand(q, -0.1)) });
/** Slippers, with the toes of them turned up. */
const foot = (s) => () => ({
  K: 2, box: [-2.2, 2.2, -2.6, 2.4, -2.8, 6.6], blend: 0.4, core: PLUM[0],
  shapes: [path('skin', [[0, 1.6, 0], [0, -0.6, 0]], 1.1, 1.2), path('shoe', [[0, -1.2, -1.2], [s * 0.1, -1.1, 1.6], [0, -1.4, 3.8], [0, -0.3, 5.6], [0, 0.9, 5.4]], 1.45, 0.35), slab('sole', [0, -2.1, 0.8], [1.3, 0.3, 2.8], 0.2)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? TAN[1] : q.tag === 'skin' ? scaly(q, q.x, q.y) : wave(q.z, 1.8) < 0.2 ? GOLD[4] : plum(q, 0.1)),
});

/* ------------------------------------------------------------ his pipe, and his friend ------------------------------------------------------------ */

const pipe = () => ({
  K: 2.4, box: [-3, 3, -10.2, 12.2, -3, 3], blend: 0.5, core: TAN[1],
  shapes: [
    path('stem', [[0, PIPE.mouth, 0], [0, -4, 0]], 0.5, 0.72, H), ell('gourd', [0, -2.4, 0], [2.6, 2.4, 2.6]), ell('gourd', [0, -0.2, 0], [1.8, 1.9, 1.8]), ...[-4.2, 1.5].map((y) => hoop('gold', [0, y, 0], y < 0 ? 1.15 : 1.4, 0.4, 'y', H)),
    // Two reeds side by side, bound where they enter and again below, with holes down one of them; a little brass bell to each.
    pair(path('reed', [[0.72, 1.4, 0], [0.74, 9.6, 0]], 0.62, 0.7, H)), hoop('bind', [0, 4.6, 0], 1.1, 0.36, 'y', H), pair(lathe('gold', [0.76, 0, 0], upward([[9.4, 0.8], [10.4, 0.95], [PIPE.end, 1.5], [PIPE.end + 0.6, 1.62]]))),
    path('tassel', [[1.3, 1.5, 0], [2, -0.6, 0.6], [2.2, -3, 0.8]], 0.3, 0.55, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gold') return y > PIPE.end + 0.2 && hypot(abs(x) - 0.76, z) < 0.9 ? 0x100a06 : gold(q, 0.06);
    if (tag === 'reed') return z > 0.2 && x > 0 && wave(y, 1.35) < 0.3 ? 0x1a0e06 : toneAt([0x4a2e10, 0x7c5420, 0xaa7c38, 0xd0a65c, 0xe8cc8c], lit(q, 0.08));
    if (tag === 'stem') return TAN[3];
    if (tag === 'bind' || tag === 'tassel') return plum(q, 0.14);
    // Burnt into the gourd: a snake that goes round it.
    const a = atan2(x, z);
    return abs(y + 2.2 + 0.8 * sin(a * 3)) < 0.34 ? 0x2a1408 : toneAt([0x3a200c, 0x6a3e16, 0x9a6224, 0xc48a3c, 0xe2b466], lit(q, 0.06));
  },
});
const STRAW = [0x3a2610, 0x66461e, 0x946a30, 0xbe9048, 0xdcb468, 0xf0d494];
const basket = () => ({
  K: 1.8, box: [-6, 6, -0.8, 14.8, -6, 6], blend: 0.2, core: STRAW[0],
  shapes: [
    cut(lathe('weave', [0, 0, 0], upward([[0, 3.4], [2.4, 4.5], [6, 4.9], [9.4, 4.2], [11.4, 3.3], [13.4, 3.7]])), (x, y, z) => (y > 8 ? 2.9 - hypot(x, z) : -9)), hoop('rim', [0, 13.3, 0], 3.5, 0.62, 'y', H), hoop('rim', [0, 0.2, 0], 3.3, 0.6, 'y', H), hoop('rope', [0, 11.2, 0], 3.3, 0.5, 'y', H),
    path('rope', [[0.6, 11, -3.4], [1, 8, -5], [0.6, 5, -5.4]], 0.34, 0.5, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rope') return PLUM[3];
    const a = atan2(x, z) * 4.8;
    if (tag === 'rim') return wave(a + y, 1.1) < 0.4 ? STRAW[1] : STRAW[4];
    if (inward(q) && y > 8) return STRAW[0];
    const row = floor(y / 0.95);
    const over = ((floor(a / 1.1) + row) & 1) === 0;
    // Two bands of it are of dyed straw, in teeth.
    const dyed = (abs(y - 3.4) < 1.3 || abs(y - 8.2) < 1) && over;
    if (wave(y, 0.95) > 0.8) return STRAW[1];
    return dyed ? (y < 5 ? PLUM[3] : GREEN[2]) : toneAt(STRAW, lit(q, over ? 0.12 : -0.14));
  },
});
/** One length of the viper, up from its joint: bands of black and gold down her, and pale before. */
const VIP = [0x3a1c08, 0x74400f, 0xac6e1c, 0xd89c34, 0xf2c860, 0xffe8a0];
const coil = (i) => () => {
  const [a, b, long] = [SNAKE.r[i], SNAKE.r[i + 1], SNAKE.long[i]];
  return {
    K: 2.2, box: [-a - 1, a + 1, -a - 0.4, long + a + 0.4, -a - 1, a + 1], blend: 0.4, core: VIP[0], shapes: [path('skin', [[0, 0, 0], [0, long, 0]], a, b)],
    paint: (q) => (q.d > 0 ? 0 : q.nz > 0.5 ? belly(q, q.y, 0.1, 1.2) : wave(q.y + 0.4 * abs(q.x), long) < 0.34 ? 0x1c120c : scaly(q, atan2(q.x, -q.z) * a, q.y, 0.1, { ramp: VIP, w: 1.2, h: 1.1 })),
  };
};
/** Her head goes on up from her neck, the crown of it to the back: a wide one, with a little hood below it. */
const viper = () => ({
  K: 2.4, box: [-5, 5, -6.2, 6.8, -2.6, 2.8], blend: 0.5, core: VIP[0],
  shapes: [
    loft('skin', 'y', [[-0.8, 0, 0, 1.4, 1, 1.2], [0.8, 0, 0, 2.4, 0.9, 1.5], [2.6, 0, 0, 2.2, 0.7, 1.4], [4.6, 0, 0, 1.5, 0.5, 1], [6, 0, 0, 0.8, 0.45, 0.6]]), pair(path('brow', [[2, 1.4, -0.9], [1.5, 3.4, -1.2]], 0.55, 0.35)), pair(ell('eye', [1.85, 2.5, -0.6], [0.65, 0.8, 0.7], H)),
    { tag: 'hood', hard: true, d: (x, y, z) => max(abs(z + 0.6 - 0.07 * x * x) - 0.5, hypot(x / 4.4, (y + 2) / 3.6) * 3.6 - 3.6) }, pair(path('fang', [[0.75, 5, 0.5], [0.8, 4.6, 2.2]], 0.34, 0.16, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') return abs(y - 2.5) < 0.22 ? 0x140a04 : 0xff7a2a | GLOW;
    if (tag === 'fang') return 0xfff8e0;
    if (tag === 'hood') return z > -0.6 + 0.07 * x * x ? belly(q, y, 0, 1.2) : abs(hypot(abs(x) - 1.7, y + 2) - 1.1) < 0.4 ? 0x1c120c : scaly(q, x, y, 0.08, { ramp: VIP, w: 1, h: 0.9 });
    if (z > 0.35) return 0xa84a50;
    return abs(x) < 0.5 && y < 3.4 ? 0x1c120c : scaly(q, x, y, 0.14, { ramp: VIP, w: 1, h: 0.9 });
  },
});
const viperjaw = () => ({ K: 2.4, box: [-2.2, 2.2, -0.8, 5.4, -0.4, 1.4], blend: 0.3, core: BELLY[1], shapes: [loft('low', 'y', [[-0.4, 0, 0.2, 1.6, 0.6, 0.35], [2, 0, 0.2, 1.6, 0.55, 0.3], [4.8, 0, 0.2, 0.75, 0.35, 0.25]])], paint: (q) => (q.d > 0 ? 0 : q.nz < -0.5 ? 0x9a3a44 : belly(q, q.y, 0.06, 1)) });

const ONCE = { chest, hips, skirts, head, sleeve, pipe, basket, viper, viperjaw };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function fangcasterForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  SNAKE.long.forEach((_, i) => list.push([`coil${i}`, () => carveForm(coil(i)())]));
  return (form = joinForms([], CHARMER_U, list));
}
