import { carveForm, clamp01, ell, hoop, joinForms, lathe, links, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { around, boot, cut, fist, lit, skinC, skull, stud, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRICK, COPPER, GREEN, SAND, STONE, TAN, bricks, copper, sand, stone, tan, wave } from './viperPaint.js';

/**
 * Harrat, the Wellbreaker, carved in pieces over the kit's man: a quarryman as wide as a door, bald, and burnt by thirty summers. He has a mason's
 * apron on, all the rope and chain that he went down on wound round him, a well-bucket for a shoulder-plate, and for a maul the whole rim-stone of
 * the first well he broke, on the beam that used to be over it.
 *
 * One unit is HARRAT_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
export const HARRAT_U = 0.044;
export const HARRAT_BONES = { hip: 23, waist: 1.6, neck: [0, 16, 3], shoulder: [11.4, 13.4, 0], arm: 11.4, grip: 12.4, wrist: 11, leg: [4.7, 0, 0], thigh: 10.4, shin: 9.8, sole: 2.8 };
export const JAW = [0, 2.6, 1.2];
/** The maul along its own y: the butt of the beam, the middle of the stone, how big that is, and the hole through it (from side to side). */
export const MAUL = { butt: -18, stone: 18, r: 10.6, hole: 4.8, half: 4.2 };
/** What hangs off him: a trowel, and a plumb-bob on a string. */
export const TOOLS = { trowel: [8.6, -1.6, 3.4], bob: [-8.2, -1.4, 5] };
export const LUMP = 5.4;
const K = 1.75;
const H = { hard: true };
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.15 * hypot(q.x, q.z);
const scaled = (s, k, at = [0, 0, 0]) => ({ ...s, d: (x, y, z) => s.d((x - at[0]) / k, (y - at[1]) / k, (z - at[2]) / k) * k });

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SKIN = [0x28140c, 0x4a2918, 0x6e4128, 0x945e3a, 0xb47e50, 0xd0a474];
const HEMP = [0x33261a, 0x5c4c34, 0x857250, 0xaa9870, 0xc8b892];
const IRON = [0x14100e, 0x2c2420, 0x4a3e38, 0x6e6058, 0x988a80, 0xc8bcb0];
const iron = (q, more = 0) => (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 443) > 0.72 ? 0x6e3418 : toneAt(IRON, lit(q, more, { base: 0.46, top: 0.4, front: 0.1, fold: 0.4, mottle: 0.12, size: 1.1 })));
const WOOD = [0x20120a, 0x3e2614, 0x623e22, 0x885a34, 0xac7c4c];
/** Rope, laid from left to right; `v` along it. */
const rope = (q, v, more = 0) => (wave(v + 0.7 * (q.x + q.z) * 0.5 + 0.5 * q.y, 1.5) < 0.26 ? HEMP[0] : toneAt(HEMP, lit(q, more)));
/** Burnt where the sun gets at it, and paler under his arms; old cuts, and dust that has stuck. */
function skin(q, more = 0, burnt = 0) {
  const n = vnoise(q.x * 0.55, q.y * 0.55, q.z * 0.55, 449);
  // It has come off him in places, and is new under that.
  if (burnt && n > 0.77 && q.ny > 0) return n > 0.82 ? 0xb47860 : 0x8a4a38;
  if (vnoise(q.x * 0.3 + 5, q.y * 0.3, q.z * 0.3, 457) > 0.72) return toneAt(SAND, lit(q, more - 0.04));
  return skinC(SKIN, q, more + burnt * 0.02);
}
/** Whether a cut that goes from `a` to `b` is at (u, v). */
const scar = (u, v, [au, av, bu, bv], w = 0.32) => { const [x, y] = [bu - au, bv - av]; const t = clamp01(((u - au) * x + (v - av) * y) / (x * x + y * y)); return hypot(u - au - x * t, v - av - y * t) < w; };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const BARREL = loft('skin', 'y', [[-3.4, 0, 0.2, 8.2, 8.2, 6.6], [0.5, 0, 0.4, 9.2, 10.2, 7], [4.5, 0, 0.3, 9.8, 10.2, 7.2], [8.5, 0, 0, 11, 8.2, 7.6], [12, 0, -0.4, 11.4, 6.6, 7.6], [14.8, 0, -0.6, 9.4, 4.8, 6.8], [17.4, 0, 0, 5, 4, 5]]);
/** Turns of something laid round him on the slant: `n` of them side by side, `r` thick, out from over one shoulder to the other hip. */
const slung = (tag, side, at, n, r, off = 0.5) => ({
  tag, side, hard: true,
  d(x, y, z) {
    const v = (y * 0.78 - side * x * 0.62 - at) + 0.06 * z;
    const k = max(-(n - 1) / 2, min((n - 1) / 2, Math.round(v / (2 * r) - ((n - 1) % 2) / 2) + ((n - 1) % 2) / 2));
    return hypot(v - k * 2 * r, max(0, BARREL.d(x, y, z) - off)) - r;
  },
});
const BIB = (y) => 6.4 - 0.08 * max(0, y - 3) ** 1.6;
const chest = () => ({
  K, box: [-16.4, 16.4, -5, 20.6, -11.4, 13], blend: 1.5, shell: 0.6, core: SKIN[1],
  shapes: [
    BARREL, pair(ell('skin', [4.9, 10.4, 5.2], [5.2, 3.8, 3.4])), pair(ell('skin', [6.4, 15, -1.6], [5.6, 2.9, 4.4])), pair(ell('skin', [10.6, 12.4, -0.4], [3.8, 4, 4.2])),
    { tag: 'bib', hard: true, d: (x, y, z) => max(abs(BARREL.d(x, y, z) - 0.8) - 0.5, abs(x) - BIB(y), y - 9.6 + 0.06 * x * x, 2 - z) },
    pair(path('strap', [[5, 8.8, 9.4], [6.8, 13, 7.6], [7, 17.6, 1], [6.4, 15, -6.6]], 0.9, 0.9, { hard: true, flat: 1.4 })),
    slung('rope', 1, 1.2, 4, 0.94), pair(ell('ring', [4.9, 8.9, 10], [1.2, 1.2, 0.6], H)),
    // A pocket on it, with two chisels in it, and a stub of chalk.
    slab('pocket', [-2.4, 3, 11.3], [2.6, 2.2, 0.8], 0.4, { rot: [-0.05, -0.1, 0] }), path('chisel', [[-3.6, 4, 11.4], [-4.1, 8.4, 11.3]], 0.62, 0.72, H), path('haft', [[-1.6, 4, 11.6], [-1.4, 7.6, 11.6]], 0.7, 0.62, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rope') return rope(q, atan2(x, z) * 9);
    if (tag === 'strap') return tan(q, 0.04);
    if (tag === 'ring') return copper(q, 0.1);
    if (tag === 'chisel') return y > 7.7 ? IRON[5] : iron(q);
    if (tag === 'haft') return WOOD[3];
    if (tag === 'pocket') return abs(abs(x + 2.4) - 2.1) < 0.26 || abs(y - 1.2) < 0.26 ? TAN[4] : tan(q, 0.06);
    if (tag === 'bib') {
      const e = min(BIB(y) - abs(x), 9.6 - 0.06 * x * x - y);
      if (e < 0.6) return TAN[4];
      if (e < 1.1) return TAN[0];
      return vnoise(x * 0.4, y * 0.4, 0, 461) > 0.7 ? toneAt(SAND, lit(q, -0.16)) : tan(q);
    }
    if (z > 0 && (scar(x, y, [-8.4, 12.4, -3, 8.6]) || scar(x, y, [3, 12.6, 8, 10.4]) || scar(x, y, [4.4, 13.4, 6.8, 9.6]))) return 0xd8a084;
    if (z < 0 && (scar(x, y, [-6, 12, 3, 6]) || scar(x, y, [-2, 13, 6, 8]))) return 0xc88c70;
    return skin(q, 0.02, y > 11 ? 1 : 0);
  },
});
const FLARE = loft('x', 'y', [[-15, 0, 0.4, 11, 10.4, 8.4], [-7, 0, 0.4, 10, 10, 7.8], [-1, 0, 0.3, 9, 9.4, 7.2], [2, 0, 0.3, 8.8, 9.4, 7]]);
const hips = () => ({
  K: 1.4, box: [-10.4, 10.4, -6, 3, -8.4, 9.4], blend: 1.2, core: SAND[0],
  shapes: [loft('cloth', 'y', [[-5.4, 0, 0, 8.2, 6.4, 6.8], [-1.5, 0, 0.2, 8.6, 7.8, 6.8], [2.4, 0, 0.2, 8, 7.6, 6.4]])],
  paint: (q) => (q.d > 0 ? 0 : sand(q, -0.14)),
});
/** The apron before him to the shin, a piece of hide behind, and the chain that is his belt. */
const lowest = (x) => -15.6 + 0.05 * x * x + 0.7 * sin(x * 1.9) + 0.5 * sin(x * 4.7);
const apron = () => ({
  K: 1.6, box: [-12.6, 12.6, -17, 3.2, -10.6, 13.4], blend: 0.2, core: TAN[0],
  shapes: [
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z) + 0.2 * sin(x * 0.9)) - 0.6, y - 1.6, lowest(x) - y, abs(x) - 8.4, 1 - z) },
    { tag: 'back', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z)) - 0.5, y - 1, -8.4 + 0.8 * sin(x * 1.3) - y, z + 0.6) },
    ...[-0.4, 1.5].flatMap((y, n) => Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * PI * 2 + n * 0.12; const [w, d] = [9.6, sin(a) < 0 ? 7.8 : 9.8]; return ell('chain', [w * cos(a), y - 0.5 * sin(a), 0.3 + d * sin(a)], (i + n) % 2 ? [1.25, 0.7, 1.25] : [0.75, 1.15, 0.75], H); })),
    path('hook', [[2.6, 0, 10.6], [2.8, -3, 11.4], [3.8, -4.8, 11.6], [5, -3.9, 11.4], [5, -2.8, 11.4]], 0.7, 0.45, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'chain' || tag === 'hook') return iron(q, 0.06);
    if (FLARE.d(x, y, z) < -0.3) return TAN[0];
    if (tag === 'back') return tan(q, -0.1);
    const v = y - lowest(x);
    // Somebody has sewn a piece in; and there is lime all down it, and three old burns.
    const [a, b] = [abs(x + 3.4) - 2.6, abs(y + 9.6) - 2.5];
    if (max(a, b) < 0) return max(a, b) > -0.5 ? (wave(x + y, 1.1) < 0.5 ? SAND[4] : TAN[0]) : tan(q, 0.2);
    if (v < 1.2 || 8.4 - abs(x) < 0.7) return TAN[1];
    if (vnoise(x * 0.5, y * 0.22, 1, 467) > 0.66) return toneAt(SAND, lit(q, -0.06));
    return tan(q, 0.04);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const BIG = 1.24;
const head = () => ({
  K: 2, box: [-6.8, 6.8, -5.6, 13, -6.4, 7.8], blend: 0.9, core: SKIN[1],
  shapes: [
    ...skull({ nose: 1.5, brow: 1.8, wide: 1.06 }).map((s) => scaled(s, BIG)), path('skin', [[0, -4.6, -2.4], [0, 3, -1.2]], 5.2, 4.4), pair(path('skin', [[2, 6.7, 4.1], [3.9, 6.2, 2.6]], 1, 0.8)), pair(ell('skin', [3, 2.6, 2.4], [1.8, 1.7, 1.9])),
    hoop('ear', [4.7, 3.4, 0.2], 1, 0.3, 'x', H), ell('skin', [0, 1, -4.6], [3.6, 1.2, 1.8]), ell('skin', [0, 3.2, -4.9], [3.4, 1, 1.4]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ear' && x > 4.4 && hypot(y - 3.4, z - 0.2) > 0.7 && hypot(y - 3.4, z - 0.2) < 1.36 && q.shape.hard) return copper(q, 0.2);
    if (z > 2) {
      const [u, v] = [abs(x) - 1.9, y - 5.1 + 0.16 * (abs(x) - 1.9)];
      if (abs(u) < 0.95 && abs(v) < 0.5) return abs(u + 0.1) < 0.34 ? 0x1a0c06 : (abs(u + 0.1) < 0.66 ? 0xd08a2a | GLOW : 0xe8dcc0);
      if (abs(u) < 1.3 && v < 0.9 && v > -0.95) return SKIN[0];
      // Brows burnt off to a stubble.
      if (abs(u - 0.1) < 1.7 && v > 1 && v < 1.75) return 0x3a1c12;
    }
    // From his crown down through the one brow.
    if (scar(x, z > 0 ? y : 14, [1, 11, 2.6, 6.6], 0.34) || (y > 8 && scar(x, z, [1, 3, -2.6, -2.4], 0.34))) return 0xe0a88c;
    if (y > 8.6 && vnoise(x * 0.7, y * 0.7, z * 0.7, 479) > 0.6) return 0x96503a;
    if (tag === 'nose') return skin(q, -0.04, 1);
    return skin(q, 0.02, y > 7 ? 1 : 0);
  },
});
/** His chin, and as much beard as he will put up with: short, and grey with stone. */
const jaw = () => ({
  K: 2, box: [-5, 5, -5.4, 2.4, -2.6, 6.8], blend: 0.7, core: SKIN[0],
  shapes: [loft('skin', 'z', [[-2, 0, 0, 3.8, 1, 2.2], [1.5, 0, 0, 3.6, 0.9, 2.6], [4, 0, 0.1, 2.4, 0.8, 2.4], [5, 0, 0, 1.4, 0.5, 1.6]]), { ...worked(loft('beard', 'z', [[-1.8, 0, -0.6, 4, 0.9, 2.4], [1.6, 0, -0.6, 3.9, 0.6, 3], [4.2, 0, -0.5, 2.8, 0.5, 3.2], [5.4, 0, -0.6, 1.7, 0.4, 2.6]]), (x, y, z) => 0.3 * sin(x * 3.2) * sin(z * 2.4 + y)), hard: true }, path('lip', [[-1.9, 0.7, 3.6], [0, 0.9, 5], [1.9, 0.7, 3.6]], 0.55, 0.55, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lip' ? 0x7e3424 : q.tag === 'beard' ? (vnoise(q.x * 2.2, q.y * 0.7, q.z * 2.2, 487) > 0.56 ? 0x8a7e70 : toneAt([0x1a1410, 0x34291f, 0x574838, 0x7a6a56], lit(q, 0.04))) : skin(q)),
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-6.6, 6.6, -13.4, 5.4, -6, 6], blend: 1, shell: 0.5, core: SKIN[1],
  shapes: [ell('skin', [s * 0.4, -1, 0], [5, 5.2, 5]), loft('skin', 'y', [[-12, 0, 0, 3.2, 3.4, 3.4], [-8.4, 0, 0.3, 3.9, 4.6, 3.9], [-4.6, s * 0.2, 0.2, 4.3, 4.8, 4.5], [0, s * 0.3, 0, 4.4, 4.4, 4.6]]), ell('skin', [0, -7, 1.6], [3.2, 4, 3.2]), ...(s > 0 ? [hoop('band', [0, -9.4, 0.3], 4.1, 0.6, 'y', { hard: true, h: 1.7 })] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? (stud(around(q) * 4, q.y + 9.4, 2.1, 0.4) < 1 ? COPPER[5] : tan(q)) : q.x * s > 1 && scar(q.z, q.y, [-3, -2, 2.6, -5.4], 0.34) ? 0xd8a084 : skin(q, 0.02, q.y > -3 ? 1 : 0)),
});
const fore = (s) => () => ({
  K, box: [-5.4, 5.4, -12, 3.4, -5.2, 5.4], blend: 0.9, core: SKIN[1],
  shapes: [
    loft('skin', 'y', [[-11, 0, 0, 2.6, 2.7, 2.7], [-8, 0, 0, 3, 3.1, 3], [-3.6, 0, 0.1, 4.1, 4.3, 4], [-0.6, 0, 0, 3.8, 4, 3.8], [1.4, 0, 0, 3.2, 3.4, 3.4]]),
    // Rope round the one of them, to the wrist; the other has the cuff on it that somebody put there.
    ...(s > 0 ? [worked(loft('rope', 'y', [[-10.6, 0, 0, 3.2, 3.3, 3.3], [-8, 0, 0, 3.7, 3.8, 3.7], [-4.4, 0, 0, 4.5, 4.7, 4.4]], H), (x, y, z) => 0.34 * abs(sin(((y + atan2(x, z) * 0.28) * PI) / 1.75)))] : [hoop('cuff', [0, -8.4, 0], 3.3, 0.9, 'y', { hard: true, h: 2 }), ...links('chain', [0, -8.4, 4], [1.6, -11, 4.2], 0.6, 0.8)]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rope' ? (wave(q.y + around(q) * 0.28, 1.75) > 0.86 ? HEMP[0] : rope(q, around(q) * 4)) : q.tag === 'cuff' ? (abs(q.y + 8.4) > 1.3 ? IRON[4] : iron(q)) : q.tag === 'chain' ? iron(q, 0.1) : skin(q)),
});
const hand = (s) => () => ({
  K: 2, box: [-3.6, 3.6, -3.4, 3.6, -3.4, 3.6], blend: 0.5, core: SKIN[1], shapes: fist(s, 1.42),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? skin(q, 0.08) : skin(q, -0.02)),
});
/** The bucket, bottom up, on his left shoulder, with the handle hanging, and a dint in it where something once hit back. */
const bucket = () => ({
  K: 1.8, box: [-9.4, 9.4, -8.6, 8, -9, 9], blend: 0.2, core: COPPER[0],
  shapes: [
    cut(lathe('bucket', [0, 6.4, 0], [[0, 5.2], [1, 5.6], [12.6, 7.4]], 'y', { wall: 0.62 }), (x, y, z) => -(hypot(x + 7.6, (y - 1) * 0.8, z - 5) - 3)), { tag: 'bucket', hard: true, d: (x, y, z) => max(abs(y - 6) - 0.6, hypot(x, z) - 5.4) },
    ...[5.4, 0.4, -5.6].map((y, i) => hoop('hoop', [0, y, 0], 5.5 + (6.4 - y) * 0.15, i === 2 ? 0.75 : 0.5, 'y', { hard: true, h: 1.5 })), pair(ell('lug', [7.2, -4.4, 0], [0.8, 1.2, 1.1], H)),
    path('bail', [[-7.3, -4.4, 0], [-6.4, -3, 5], [-2, -1.4, 7.8], [2, -1.4, 7.8], [6.4, -3, 5], [7.3, -4.4, 0]], 0.42, 0.42, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bail') return iron(q, 0.1);
    if (tag === 'hoop' || tag === 'lug') return stud(atan2(x, z) * 6, (y + 5.6) % 5, 2.4, 0.42) < 1 ? COPPER[5] : copper(q, 0.1);
    if (inward(q) && y < 5) return GREEN[0];
    // Green runs down it from under each hoop.
    if (vnoise(atan2(x, z) * 5, y * 0.16, 0, 491) > 0.62 + 0.05 * abs((y % 5) - 2)) return toneAt(GREEN, lit(q));
    return copper(q, 0.02);
  },
});
const thigh = (s) => () => ({
  K: 1.5, box: [-6, 6, -12.4, 3, -6, 6], blend: 1, core: SAND[0],
  shapes: [worked(loft('cloth', 'y', [[-11.6, 0, 0.2, 3.9, 4.3, 4], [-7, 0, 0.1, 4.8, 5, 4.8], [-2, s * 0.2, 0, 5, 5.2, 5.4], [1.6, 0, 0, 4.2, 4.6, 5]]), (x, y, z) => 0.22 * sin(atan2(x, z) * 7 + y * 0.4))],
  paint: (q) => (q.d > 0 ? 0 : sand(q, -0.18 + 0.1 * sin(around(q) * 7 + q.y * 0.4))),
});
const shin = (s) => () => ({
  K: 1.6, box: [-5.4, 5.4, -11, 3, -5.4, 5.4], blend: 0.8, core: SAND[0],
  shapes: [
    loft('cloth', 'y', [[-4, 0, 0, 3.6, 3.8, 3.9], [-1, 0, 0, 4.2, 4.6, 4.2], [1.8, 0, 0, 3.8, 4.2, 4]]), loft('skin', 'y', [[-10.2, 0, 0, 2.5, 2.6, 2.7], [-6, 0, -0.3, 3.2, 3.1, 3.9], [-2, 0, 0, 3.4, 3.5, 3.7]]),
    ...(s < 0 ? [slab('plank', [0, -4.8, 3.9], [2, 4, 0.7], 0.3), ...[-7, -2.8].map((y) => hoop('tie', [0, y, 0.4], 3.9, 0.5, 'y', H))] : [worked(loft('rag', 'y', [[-9.6, 0, 0, 3, 3.1, 3.2], [-4, 0, -0.2, 3.8, 3.8, 4.3]], H), (x, y) => 0.24 * sin(y * 3.2))]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cloth' ? sand(q, -0.16) : q.tag === 'plank' ? toneAt(WOOD, lit(q, 0.08 * sin(q.x * 4))) : q.tag === 'tie' ? rope(q, around(q) * 4) : q.tag === 'rag' ? (wave(q.y, 1.96) < 0.2 ? SAND[0] : sand(q, 0.02)) : skin(q)),
});
const foot = (s) => () => ({
  K: 1.8, box: [-4, 4, -2.9, 3, -4.2, 8], blend: 0.5, core: TAN[0], shapes: [...boot(s, { toe: 4.6, wide: 1.1 }).map((o) => scaled(o, 1.34, [0, 0.94, 0])), slab('cap', [s * 0.3, -0.9, 5.4], [2.7, 1.5, 1.5], 0.9)].map((o) => cut(o, (x, y) => -2.81 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cap' ? iron(q, 0.12) : q.tag === 'sole' || q.y < -2.2 ? TAN[0] : abs(q.x) < 1.2 && q.z > 0.4 && q.z < 3.8 && wave(q.z, 1.2) < 0.4 ? HEMP[3] : tan(q, -0.04)),
});
const trowel = () => ({
  K: 2.2, box: [-2.6, 2.6, -10, 1, -1.6, 1.6], blend: 0.2, core: IRON[1],
  shapes: [path('haft', [[0, 0, 0], [0, -3.2, 0]], 0.75, 0.6, H), path('steel', [[0, -3, 0], [0.4, -3.8, 0.4], [0, -4.8, 0]], 0.35, 0.35, H), { tag: 'steel', hard: true, d: (x, y, z) => max(abs(z) - 0.32, abs(x) - 2.1 * clamp01((y + 9.6) / 3.6), y + 4.6, -9.6 - y) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'haft' ? WOOD[3] : q.y < -8.4 ? IRON[5] : iron(q, 0.16)),
});
const bob = () => ({
  K: 2.4, box: [-1.6, 1.6, -9.4, 0.6, -1.6, 1.6], core: COPPER[1],
  shapes: [path('cord', [[0, 0, 0], [0, -5.4, 0]], 0.24, 0.24, H), lathe('bob', [0, 0, 0], [[5.2, 0.5], [5.8, 1.1], [7, 1.2], [9, 0.2]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cord' ? HEMP[3] : copper(q, 0.14)),
});

/* ------------------------------------------------------------ his maul ------------------------------------------------------------ */

const beam = () => ({
  K: 1.7, box: [-3.4, 3.4, MAUL.butt - 1, MAUL.stone + MAUL.r + 2.4, -3.4, 3.4], blend: 0.3, core: WOOD[1],
  shapes: [
    { tag: 'beam', hard: true, d: (x, y, z) => { const r = y < 4 ? 1.35 : 2; return max(hypot(max(0, abs(x) - r + 0.5), max(0, abs(z) - r + 0.5)) - 0.5 - 0.12 * sin(y * 0.7 + x), MAUL.butt - y, y - MAUL.stone - MAUL.r - 1.8); } },
    ...[MAUL.butt + 1, 4.6].map((y) => slab('strap', [0, y, 0], y < 0 ? [1.8, 0.9, 1.8] : [2.4, 1, 2.4], 0.3)),
    // Bound where his hands go.
    worked({ tag: 'bind', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.9, abs(y + 8) - 7) }, (x, y) => 0.16 * sin(y * 4)),
    // It was the beam the rope ran over: some of that is still nailed to it.
    path('rope', [[1.8, 3, 1.4], [2.4, -1, 1.8], [2.2, -5, 1.2]], 0.5, 0.7, H), slab('wedge', [0, MAUL.stone + MAUL.r + 1.2, 0], [2.4, 0.9, 0.8], 0.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'strap') return stud(abs(x) > abs(z) ? z : x, 0, 1.6, 0.36) < 1 ? IRON[5] : iron(q, 0.04);
    if (tag === 'bind') return wave(y, PI / 2) < 0.2 ? HEMP[0] : toneAt(HEMP, lit(q, -0.1));
    if (tag === 'rope') return rope(q, y);
    if (tag === 'wedge') return iron(q, 0.12);
    return toneAt(WOOD, lit(q, 0.16 * (vnoise(x * 1.6, y * 0.16, z * 1.6, 499) - 0.5), { base: 0.5 }));
  },
});
/** The rim-stone, stood on its edge: the groove of the rope is worn round it, and a hundred years of the rope into the lip of the hole. */
const wellstone = () => ({
  K: 1.75, box: [-5.6, 5.6, -11.8, 11.8, -11.8, 11.8], blend: 0.4, core: STONE[1],
  shapes: [
    { tag: 'stone', hard: true, d(x, y, z) {
      const r = hypot(y, z);
      const a = atan2(z, y);
      // Four blocks of it, cramped together; and it is chipped.
      const joint = 0.5 * max(0, 1 - abs(((((a + 0.4) % (PI / 2)) + PI / 2) % (PI / 2)) - PI / 4) * r / 0.42);
      const chips = 1.1 * max(0, vnoise(y * 0.42, z * 0.42, x * 0.3, 503) - 0.62) * 3;
      const wear = 0.7 * max(0, sin(a * 9)) * max(0, 1 - abs(r - MAUL.hole) / 2);
      const groove = 1.5 * max(0, 1 - (x / 1.9) ** 2);
      return max(abs(x) - MAUL.half + 0.18 * max(0, r - 8.4) ** 1.5 + joint * 0.6, r - MAUL.r + groove + chips + joint, MAUL.hole - r - wear) * 0.86;
    } },
    { ...hoop('rope', [0, 0, 0], MAUL.r - 0.9, 0.95, 'x', H) },
    // The cramps, run in with lead.
    ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => { const a = i * (PI / 2) + PI / 4 - 0.4; return slab('cramp', [s * (MAUL.half - 0.1), cos(a) * 7.6, sin(a) * 7.6], [0.5, 1.7, 0.62], 0.2, { rot: [-a - PI / 2, 0, 0] }); })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cramp') return iron(q, 0.14);
    const a = atan2(z, y);
    if (tag === 'rope') return vnoise(a * 3, 0, 0, 509) > 0.74 ? HEMP[0] : rope(q, a * 10);
    const r = hypot(y, z);
    if (r < MAUL.hole + 1.2 && abs(q.nx) < 0.5) return vnoise(x, a * 4, 0, 511) > 0.4 ? toneAt([0x142a26, 0x244640, 0x3a665a], lit(q)) : STONE[0];
    // Wet once, and green for it; the edge of it that hits things is white.
    if (r > MAUL.r - 1.3 && vnoise(a * 4, x, 0, 521) > 0.5) return STONE[4];
    if (vnoise(y * 0.35, z * 0.35, x * 0.4, 523) > 0.69) return toneAt([0x2a3a1c, 0x46602a, 0x6a8a3c], lit(q));
    return stone(q, -0.14);
  },
});
/** A piece of the wall of the cistern, as it comes down: so much brick, and what was behind it. */
const masonry = () => ({
  K: 1.6, box: [-7, 7, -6, 6.4, -5.6, 5.6], blend: 0.2, core: BRICK[0],
  shapes: [{ tag: 'wall', hard: true, d: (x, y, z) => max(abs(x) - 5.2 - 1.5 * (Math.round(y / 1.8 + 9) & 1), abs(y) - LUMP + 1.4 * vnoise(x * 0.3, 0, z * 0.3, 541), abs(z) - 3.8 - 0.9 * (Math.round(y / 1.8 + 9) & 1), 0.6 * x + 0.8 * y - 6.4, -0.7 * x + 0.5 * z - 0.4 * y - 6) }],
  paint: (q) => (q.d > 0 ? 0 : q.nz < -0.6 ? stone(q, -0.1) : bricks(q, abs(q.nx) > 0.6 ? q.z : q.x, q.y, -0.14, { w: 4.6, h: 1.8, mortar: 0.36 })),
});

const ONCE = { chest, hips, apron, head, jaw, bucket, trowel, bob, beam, wellstone, masonry };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function harratForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], HARRAT_U, list));
}
