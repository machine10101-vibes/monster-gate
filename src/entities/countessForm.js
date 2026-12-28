import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, skull, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Countess Isaura, the Red Bath, carved in pieces over the kit's man. She was afraid of being old from the time she was nineteen, and dressed
 * against it: a bodice laced to the edge of reason, sleeves slashed with gold, a collar of black lace standing behind her on gold ribs like a
 * hand of cards, her hair up in two horns in a net with a garnet at every crossing, and paint. The gown is wet to the knee and never dries,
 * because from the knee down there is no gown: it is the bath, and it goes about with her. The sickle in her right hand is the same, held in shape.
 * There are two faces to her: the one she shows, and the one under it. One unit is COUNTESS_U metres; +z is the way she faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const COUNTESS_U = 0.036;
export const COUNTESS_BONES = { hip: 28.4, waist: 1.4, neck: [0, 14.2, -0.2], shoulder: [5.5, 11.6, -0.2], arm: 9.2, grip: 9.8, wrist: 9.8, leg: [2.6, 0, 0], thigh: 13.2, shin: 12.4, sole: 2.8 };
const FLOOR = -COUNTESS_BONES.hip;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const GOWN = [0x1e0309, 0x3a0711, 0x5c0d1c, 0x821629, 0xa82438, 0xd04a56];
const LACE = [0x0a070b, 0x151018, 0x241c28, 0x382d3c, 0x54465a];
const GOLD = [0x3a260c, 0x684818, 0x9c7028, 0xcc9c40, 0xf0cc74];
const POWDER = [0x6e5862, 0x9a828c, 0xc8b4b8, 0xe6d8d6, 0xf8f0ec];
const AGED = [0x342a2e, 0x564a48, 0x7c6e62, 0xa39480, 0xc6b89c];
const HAIR = [0x08060a, 0x140e17, 0x231825, 0x382636, 0x563c50];
const GREY = [0x26242c, 0x48444e, 0x74707c, 0xa29eaa, 0xd0ccd4];
const LIPS = [0x40050e, 0x6e0a18, 0x9a1222];
const DARK = 0x08050a;
/** Out of the bath: 0 is the light on it. */
export const BLOOD = [0xfff0ea, 0xff7a70, 0xff2230, 0xc4081c, 0x7c0412].map((c) => c | GLOW);
/** And where no light gets to it. */
const DEEP = [0x12020a, 0x24040e, 0x3c0714, 0x5a0b1c];
const H = { hard: true };

const gold = (q, more = 0) => toneAt(GOLD, lit(q, more, { base: 0.54, top: 0.32, front: 0.1, fold: 0.4, mottle: 0.1, size: 1.2 }));
const laceC = (q, more = 0) => cloth(LACE, q, more, { base: 0.46, top: 0.2, fold: 0.4 });
const silk = (q, more = 0) => cloth(GOWN, q, more, { base: 0.48, top: 0.24, front: 0.08, fold: 0.4 });
const wrap = (v, n) => ((v % n) + n) % n;
/** Off a chart of `rows`, `k` voxels to the unit: is there anything at (u, v)? It repeats both ways, every other row half way along. */
const figure = (rows, k) => (u, v) => {
  const [w, h] = [rows[0].length, rows.length];
  const y = floor(v * k + 600);
  const x = floor(u * k + 600) + (floor(y / h) % 2) * floor(w / 2);
  return rows[h - 1 - wrap(y, h)][wrap(x, w)] === 'x';
};
/** What is woven in her silk: a drop, with a crown on it. */
const WOVEN = figure(['...........', '..x..x..x..', '..x.xxx.x..', '..xxx.xxx..', '....xxx....', '...x...x...', '..x..x..x..', '..x.xxx.x..', '..x.xxx.x..', '...x...x...', '....xxx....', '...........'], 1.75);
/** And in the skirts, larger, and red on red. */
const DROP = figure(['...............', '.......x.......', '......xxx......', '......xxx......', '.....xxxxx.....', '.....xxxxx.....', '....xxxxxxx....', '....xxxxxxx....', '....xxxxxxx....', '.....xxxxx.....', '......xxx......', '...............', '...............', '...............', '...............', '...............', '...............', '...............'], 1.4);
/** Red, wherever it is running: streaks down it, the light on the edges of them, and hardly any of it dry. */
const running = (q, u, v) => {
  const s = vnoise(u * 1.5, v * 0.16, 3, 1301);
  return s > 0.7 ? BLOOD[2] : s > 0.56 ? BLOOD[3] : s > 0.44 ? BLOOD[4] : toneAt(DEEP, lit(q, 0.08));
};

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const TRUNK = loft('bodice', 'y', [[-3.6, 0, 0, 5, 3.9, 3.5], [-1, 0, 0, 3.9, 3.1, 2.9], [1.4, 0, 0, 3.3, 2.7, 2.5], [5, 0, 0, 4.1, 3.4, 2.8], [8, 0, 0, 4.9, 4.1, 3], [10, 0, 0, 5.1, 3.7, 3], [12, 0, 0, 4.5, 2.7, 2.6], [13.4, 0, -0.1, 2.5, 2, 2]]);
/** Cut to a point before, and square at the top. */
const point = (x, z) => (z > 0 ? -1 - 1.15 * max(0, 3.4 - abs(x)) : -1.2);
const TOP = 9.6;
/** The stiff piece down the front of it: how far out it goes at `y`. */
const front = (y) => 0.7 + 0.24 * max(0, y + 4.6);
const chest = () => ({
  K: 1.85, box: [-7.4, 7.4, -6, 15.6, -5, 6.2], blend: 0.7, shell: 0.3, core: GOWN[0],
  shapes: [
    TRUNK, path('skin', [[0, 12.6, -0.4], [0, 15.4, -0.1]], 1.7, 1.45), pair(path('skin', [[1.4, 13, -0.2], [5.2, 11.9, -0.3]], 1.5, 1.7)),
    { tag: 'silk', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) - 0.55, y - TOP - 0.3, point(x, z) - y) },
    { tag: 'stiff', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) - 1, abs(x) - front(y), -z, y - TOP - 0.7, point(x, z) - 0.4 - y) },
    { tag: 'braid', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.7) - 0.5, min(abs(y - TOP) - 0.5, max(abs(y - point(x, z)) - 0.5, abs(x) - 9))) },
    // Garnets down it, each on a bow; and one at her throat, on black velvet.
    ...[7.6, 4.2, 1, -2.2].map((y, i) => ell('gem', [0, y, [5.2, 4.6, 3.8, 4.3][i]], [0.95 - i * 0.08, 0.95 - i * 0.08, 0.7], H)),
    ...[7.6, 4.2, 1].flatMap((y, i) => both((s) => ell('bow', [s * (1.7 - i * 0.16), y + 0.1, [4.8, 4.2, 3.5][i]], [1.25 - i * 0.1, 0.72, 0.5], { hard: true, rot: [0, 0, s * 0.35] }))),
    hoop('choker', [0, 14, -0.2], 1.72, 0.55, 'y', { hard: true, h: 0.62 }), ell('gem', [0, 13.3, 1.9], [0.8, 1.05, 0.6], H),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'gem') return BLOOD[q.ny > 0.3 ? 1 : q.nz > 0.5 ? 2 : 3];
    if (tag === 'bow') return laceC(q, 0.2);
    if (tag === 'choker') return LACE[1];
    if (tag === 'braid') return gold(q, 0.06);
    if (tag === 'stiff') {
      const u = front(y) - abs(x);
      if (u < 0.5) return gold(q, 0.1);
      // Laced across in gold.
      return abs(abs(x) - abs(wrap(y, 2.4) - 1.2) * (front(y) - 0.6) * 0.8) < 0.26 ? GOLD[3] : laceC(q, 0.06);
    }
    if (tag === 'silk') return WOVEN(atan2(x, z) * 4.4, y) ? gold(q, -0.16) : wrap(atan2(x, z) * 5, 1) < 0.1 ? GOWN[1] : silk(q, 0.04);
    if (tag === 'bodice' && y > TOP - 0.6) return y < TOP + 1.3 + 0.5 * cos(atan2(x, z) * 16) ? laceC(q, 0.02) : toneAt(POWDER, lit(q, 0.1));
    return tag === 'skin' ? toneAt(POWDER, lit(q, y > 12.4 ? 0.02 : 0.08)) : silk(q, -0.2);
  },
});

/** It stands up behind her head: how far the leaf of it leans back, and comes round. */
const COLLAR = { low: 3.2, high: 15.4, wide: 1.32, ribs: 10 };
export const COLLAR_AT = [0, 11.4, -2.2];
const collar = () => {
  const leaf = (x, y) => -0.9 - 0.2 * y + 0.034 * x * x;
  const rim = (a) => COLLAR.high + 1.3 * abs(cos((a / COLLAR.wide) * (COLLAR.ribs / 2) * PI)) - 1.6 * abs(a);
  return {
    K: 1.7, box: [-16.6, 16.6, -4.4, 17.6, -5.6, 6.4], blend: 0.1, core: LACE[0],
    shapes: [{ tag: 'leaf', hard: true, d: (x, y, z) => { const r = hypot(x, y + 1); const a = atan2(x, y + 1); return max(abs(z - leaf(x, y)) * 0.86 - 0.46, r - rim(a), COLLAR.low - r, (abs(a) - COLLAR.wide) * r); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const r = hypot(x, y + 1);
      const a = atan2(x, y + 1);
      const u = (a / COLLAR.wide) * (COLLAR.ribs / 2);
      const off = abs(u - Math.round(u)) * (COLLAR.wide / (COLLAR.ribs / 2)) * r;
      if (rim(a) - r < 0.65) return GOLD[4];
      if (off < 0.42) return gold(q, 0.16);
      // Black lace round the edge of it, and red silk under her hair.
      const v = rim(a) - r;
      if (v < 4.4 + 0.9 * cos(u * PI * 2)) return abs(hypot(off - 1.5, v - 2.4) - 1) < 0.36 ? LACE[4] : laceC(q, 0.04);
      return q.nz > 0 ? toneAt(GOWN, lit(q, 0.02 + 0.02 * r)) : LACE[1];
    },
  };
};

const hips = () => ({
  K: 1.5, box: [-6, 6, -5.4, 2.4, -5, 5], blend: 0.7, core: LACE[0],
  shapes: [loft('lace', 'y', [[-5, 0, 0, 4.6, 3.4, 3.6], [-1, 0, 0, 4.4, 3.1, 3.2], [2, 0, 0, 3.4, 2.6, 2.5]])],
  paint: (q) => (q.d > 0 ? 0 : laceC(q, -0.1)),
});

/* ------------------------------------------------------------ the gown, and what it is made of lower down ------------------------------------------------------------ */

const HEM = FLOOR + 0.5;
const BELL = loft('silk', 'y', [[FLOOR - 0.6, 0, -1.8, 14, 11, 14.4], [-20, 0, -0.9, 12.2, 9, 10.8], [-12, 0, -0.3, 10.4, 7.2, 7.8], [-6, 0, 0, 8.9, 5.6, 5.7], [-2.6, 0, 0, 7.1, 4.6, 4.4], [0.4, 0, 0, 4.2, 3.4, 3.1], [2, 0, 0, 3.5, 2.8, 2.6]]);
const PLEATS = 11;
const HUNG = worked(BELL, (x, y, z) => (0.9 * sin(atan2(x, z) * PLEATS) + 0.3 * sin(atan2(x, z) * 6 + 1)) * clamp01((-y - 1) / 16));
/** Open down the front, over black lace: how far to the side its edge is at `y`. */
const parted = (y) => 1.6 + 0.24 * max(0, -y);
/** Where it stops being silk, by which way round her. */
const wetAt = (x, z) => { const a = atan2(x, z); return FLOOR + 9 + 3.4 * sin(a * 7 + 0.6) + 2.2 * sin(a * 17) + 3 * (vnoise(sin(a) * 4, 1, cos(a) * 4, 1303) - 0.5); };
const skirts = () => ({
  K: 1.4, box: [-16.4, 16.4, HEM - 0.2, 2, -18.2, 12.6], blend: 0.2, core: DEEP[1],
  shapes: [
    { tag: 'silk', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.56, y - 1.4, HEM - y, z > 0 ? parted(y) - abs(x) : -9) },
    { tag: 'under', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) + 1) - 0.5, y - 1, HEM - y, -z - 1, abs(x) - parted(y) - 1.6) },
    { tag: 'braid', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.24) - 0.7, y - 1.2, HEM - y, -z, abs(abs(x) - parted(y) - 0.3) - 0.62) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    const w = y - wetAt(x, z);
    if (HUNG.d(x, y, z) < (tag === 'under' ? -1.1 : -0.1)) return w < 0 ? DEEP[1] : LACE[0];
    if (w < 0) return y < HEM + 0.8 ? BLOOD[wrap(a * 8, 2) < 1 ? 2 : 3] : running(q, a * 11, y);
    // Dark with it for as far up again.
    const damp = clamp01(1 - w / 7) * 0.42;
    if (tag === 'braid') return gold(q, 0.08 - damp);
    if (tag === 'under') {
      // Black lace, tier under tier, each with an edge to it.
      const v = wrap(-y, 5) - 0.7 * abs(cos(x * 1.1));
      return abs(v - 3.9) < 0.42 ? GOLD[damp > 0.2 ? 1 : 3] : laceC(q, (v > 3.9 || v < 0 ? -0.24 : 0.02) - damp * 0.5);
    }
    const u = a * (7 - y * 0.24);
    return silk(q, 0.1 * sin(a * PLEATS) + 0.02 - damp + (DROP(u, y) ? 0.26 : 0));
  },
});

/** What she stands in, wherever she stands: `r` from the middle of it to the edge. */
export const POOL = { r: 25, deep: 0.62 };
const edgeOf = (a, r) => r * (0.86 + 0.07 * sin(a * 3 + 0.5) + 0.045 * sin(a * 5 + 2) + 0.025 * sin(a * 9));
const pool = () => ({
  K: 1.3, box: [-26.2, 26.2, 0, 0.77, -26.2, 26.2], blend: 0.1, core: DEEP[1],
  shapes: [{ tag: 'bath', hard: true, d: (x, y, z) => max(y - POOL.deep, hypot(x, z) - edgeOf(atan2(x, z), POOL.r)) }],
  paint(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.x, q.z);
    const a = atan2(q.x, q.z);
    const e = edgeOf(a, POOL.r) - r;
    if (e < 0.8) return BLOOD[3];
    // Rings going out over it, broken where the light is not.
    const ring = wrap(r + 0.9 * sin(a * 3 + r * 0.2), 4.6);
    const lights = vnoise(sin(a) * 3 + r * 0.1, 2, cos(a) * 3, 1307);
    return ring < 0.8 && lights > 0.42 ? BLOOD[lights > 0.66 ? 2 : 3] : ring < 1.6 && lights > 0.6 ? BLOOD[4] : DEEP[vnoise(q.x * 0.3, 0, q.z * 0.3, 1309) > 0.5 ? 2 : 1];
  },
});
/** The floor of her bath, that nobody has seen for three hundred years: it is tiled with little suns. */
const WATER = [0x1d6f86, 0x3aa0b4, 0x8fdce0].map((c) => c | GLOW);
const SUNS = [0xf2b63a, 0xffe08a].map((c) => c | GLOW);
const tiles = () => ({
  K: 1.6, box: [-17.4, 17.4, 0, 0.62, -17.4, 17.4], blend: 0.1, core: 0x1d6f86,
  shapes: [{ tag: 'floor', hard: true, d: (x, y, z) => max(y - 0.4, hypot(x, z) - 16.6) }],
  paint(q) {
    if (q.d > 0) return 0;
    const S = 6;
    const row = floor((q.z + 60) / S);
    const u = wrap(q.x + (row % 2) * S * 0.5, S) - S / 2;
    const v = wrap(q.z, S) - S / 2;
    const r = hypot(u, v);
    if (r < 1.15) return SUNS[1];
    if (r < 2.6 && abs(wrap((atan2(u, v) / (2 * PI)) * 8, 1) - 0.5) > 0.27) return SUNS[0];
    return abs(abs(u) - S / 2) < 0.34 || abs(abs(v) - S / 2) < 0.34 ? WATER[0] : WATER[hypot(q.x, q.z) > 15.6 ? 2 : 1];
  },
});
/** A looking-glass, when she wants one: it stands up out of the floor. What is in it is always nineteen. */
export const GLASS = { high: 24, eyes: 16.4 };
const glass = () => ({
  K: 1.6, box: [-9.4, 9.4, 0, 26.4, -2, 2], blend: 0.4, core: DEEP[1],
  shapes: [
    { tag: 'glass', hard: true, d: (x, y, z) => max((hypot(x / 7, (y - 14) / 10) - 1) * 6, abs(z) - 0.5) },
    { tag: 'frame', hard: true, d: (x, y, z) => { const k = abs(hypot(x / 7.4, (y - 14) / 10.4) - 1) * 7.6; return hypot(k, z) - 0.95 - 0.35 * sin(atan2(x, y - 14) * 9); } },
    path('frame', [[0, 0, 0], [0, 1.6, 0], [0, 4.4, 0]], 2.6, 0.8), ...both((s) => path('frame', [[s * 4.6, 0, 0], [s * 4.8, 3, 0], [s * 5.8, 7.4, 0]], 1.3, 0.6)), ell('frame', [0, 24.8, 0], [1.2, 1.5, 1]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (q.tag === 'frame') return running(q, x + y * 0.4, y);
    // Hair, a coronet, a face, a throat, and the rest of it in the dark.
    const [u, v] = [abs(x), y - 16];
    if (abs(u - 0.95) < 0.5 && abs(v - 0.5) < 0.34) return DARK;
    if (u < 0.7 && abs(v + 1.6) < 0.34) return LIPS[2];
    if (hypot(u / 2.2, v / 3) < 1) return POWDER[u > 1.6 ? 3 : 4] | GLOW;
    if (abs(v - 3) < 0.5 && u < 2.8) return SUNS[0];
    if (hypot((u - 2.5) / 2, (v - 4.8) / 2.6) < 1 || hypot(u / 3, (v - 1.4) / 3) < 1) return HAIR[1];
    if (u < 0.9 && v < 0 && v > -4.6) return POWDER[3];
    if (v < -4 && u < 1.6 + (-4 - v) * 1.5 && u < 4.6) return GOWN[v < -7 ? 2 : 4];
    return vnoise(x * 0.4, y * 0.4, 1, 1311) > 0.56 ? DEEP[3] : DEEP[2];
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const BASE = skull({ nose: 0.62, brow: 0.4, wide: 0.88 });
const faceOnly = (list, back) => list.map((s) => cut(s, (x, y, z) => back - z));
const head = () => ({
  K: 2.1, box: [-4.6, 4.6, -2.8, 9.6, -5, 3], blend: 0.6, core: POWDER[1],
  shapes: [
    path('neck', [[0, -2.4, -0.2], [0, 1.6, -0.2]], 1.4, 1.35), ...BASE.map((s) => cut(s, (x, y, z) => z - 1.2)),
    ...both((s) => [path('gold', [[s * 3.1, 3, -0.1], [s * 3.3, 1.8, 0.1]], 0.3, 0.3, H), ell('gem', [s * 3.3, 0.7, 0.1], [0.66, 1.15, 0.66], H)]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? BLOOD[q.ny > 0.2 ? 1 : 2] : q.tag === 'gold' ? GOLD[4] : toneAt(POWDER, lit(q, q.tag === 'neck' ? -0.12 : 0, { fold: 0.3 }))),
});
/** The one she shows: white, and drawn on. */
const young = () => ({
  K: 2.6, box: [-3.6, 3.6, -0.2, 9.4, 0.4, 5.2], blend: 0.7, core: POWDER[2],
  shapes: faceOnly([...BASE, path('lip', [[-0.8, 1.95, 3.2], [0, 1.9, 3.55], [0.8, 1.95, 3.2]], 0.36, 0.36), ell('skin', [0, 0.95, 2.7], [0.95, 0.75, 0.9])], 0.7),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (z > 1.6) {
      const u = abs(x);
      if (tag === 'lip' || (u < 0.95 - abs(y - 1.95) * 0.8 && abs(y - 1.95) < 0.5)) return y > 2.02 ? LIPS[1] : LIPS[2];
      // Looking down at you, from under her lids.
      if (abs(u - 1.42) < 0.8 && abs(y - 4.2) < 0.42) return abs(u - 1.34) < 0.4 ? BLOOD[2] : 0xfffaf6;
      if (abs(u - 1.5) < 0.95 && abs(y - 3.6) < 0.2) return 0x6a2836;
      if (u > 0.5 && u < 2.8 && abs(y - 4.8 - 0.24 * max(0, u - 1.6)) < 0.22) return DARK;
      if (u > 0.6 && u < 2.5 && y > 4.8 && y < 5.6) return u < 1 ? POWDER[2] : 0xa8505e;
      if (u > 0.7 && u < 2.6 && abs(y - 6.05 - 0.12 * u) < 0.18) return HAIR[1];
      // A tear, and a spot, both put there on purpose.
      if (x > 1.25 && x < 1.62 && y < 3.7 && y > 2.4) return LIPS[2];
      if (hypot(x + 1.5, y - 2.4) < 0.24) return DARK;
      if (hypot(u - 2.2, (y - 3.1) * 0.8) < 0.8) return 0xe8bcb8;
    }
    return toneAt(POWDER, lit(q, 0.16, { fold: 0.26, mottle: 0.05 }));
  },
});
/** The one that is under it: the powder has come away in plates, and nobody has slept in it since the sun went out. */
const old = () => ({
  K: 2.6, box: [-3.6, 3.6, -1.6, 9.4, 0.4, 5.8], blend: 0.5, core: AGED[1],
  shapes: faceOnly([
    ...skull({ nose: 0.95, brow: 0.95, wide: 0.88 }).map((s) => (s.tag === 'ear' ? s : less(s, ell('', [2.2, 1.9, 3], [1.1, 1.4, 1.2]), ell('', [-2.2, 1.9, 3], [1.1, 1.4, 1.2]), ell('', [1.35, 4.25, 3.9], [0.85, 0.7, 0.9]), ell('', [-1.35, 4.25, 3.9], [0.85, 0.7, 0.9])))),
    ell('skin', [0, 0.4, 2.9], [1.05, 1, 1.1]), path('skin', [[0, -0.2, 3.4], [0, -0.9, 3.5]], 0.6, 0.3), ...both((s) => [path('fang', [[s * 0.62, 1.7, 3.5], [s * 0.66, 0.6, 3.75]], 0.3, 0.1, H), path('skin', [[s * 1, 3.1, 3.5], [s * 1.5, 1.8, 3.1], [s * 1.2, 0.5, 2.9]], 0.3, 0.26)]),
  ], 0.7),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const u = abs(x);
    if (tag === 'fang') return 0xf4ead2;
    if (z > 1.4) {
      if (abs(y - 1.75) < 0.42 && u < 1.25) return DARK;
      if (u < 1.5 && abs(y - 1.75) < 0.66) return LIPS[0];
      if (hypot(u - 1.35, y - 4.25) < 0.42) return BLOOD[1];
      if (hypot((u - 1.35) / 1.15, y - 4.25) < 0.86) return DARK;
      if (u > 0.4 && u < 2.7 && abs(y - 5.75 - 0.24 * u) < 0.18) return GREY[3];
      // What is left of the tear.
      if (x > 1.1 && x < 1.7 && y < 3.6 && y > 1.2 + vnoise(x * 6, 0, 0, 1313)) return LIPS[1];
      if ((abs(wrap(y + 0.14 * u * u, 0.95) - 0.47) < 0.15 && y > 5.8) || (hypot(u - 1.9, y - 2.8) < 1.1 && wrap(x * 1.4 + y, 0.8) < 0.24)) return AGED[1];
    }
    // Paint, wherever there is any.
    return vnoise(x * 0.9, y * 0.9, z * 0.9, 1317) > 0.6 ? toneAt(POWDER, lit(q, -0.12)) : toneAt(AGED, lit(q, 0.04, { fold: 0.5 }));
  },
});

/** Up in two horns, in a net of gold with a garnet at every crossing. */
const HORNS = both((s) => [ell('net', [s * 4.3, 11.4, -1.8], [3.5, 5, 3.7], { rot: [-0.12, 0, -s * 0.44] }), ell('net', [s * 6.2, 15.2, -2.4], [1.9, 2.9, 2.1], { rot: [-0.12, 0, -s * 0.5] })]);
const hair = () => ({
  K: 1.9, box: [-9.4, 9.4, -0.4, 19.4, -6.8, 4.4], blend: 0.8, core: HAIR[0],
  shapes: [
    less(ell('hair', [0, 6.2, -1], [3.9, 4.4, 4.4]), { tag: '', d: (x, y, z) => max(-(z - 0.7), y - 7.5 + 0.12 * x * x) }), ell('hair', [0, 9.4, -2], [4, 2.8, 3.7]), ...HORNS,
    // Two curls let down on purpose, before her ears.
    ...both((s) => path('curl', [[s * 3.3, 6.6, 1.2], [s * 3.7, 4.2, 1.6], [s * 3.2, 2.2, 1.7], [s * 3.6, 0.4, 1.7]], 0.62, 0.36, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const c = toneAt(HAIR, lit(q, 0.06 + (sin(atan2(x, z) * 15 + y) > 0.6 ? 0.2 : 0), { fold: 0.4 }));
    if (tag !== 'net') return c;
    const s = x > 0 ? 1 : -1;
    const u = atan2(x - s * 4.6, z + 2) * 3.2;
    const [a, b] = [wrap(u + y * 0.9, 4.6), wrap(u - y * 0.9, 4.6)];
    if (a < 0.9 && b < 0.9) return BLOOD[2];
    return a < 0.44 || b < 0.44 ? gold(q, 0.12) : c;
  },
});
/** Her coronet: five points, and what is in the middle one is liquid if you look at it long enough. */
export const CROWN_AT = [0, 8.6, -0.2];
const crown = () => ({
  K: 2.1, box: [-5, 5, -1.4, 9.4, -5, 5.2], blend: 0.2, core: GOLD[1],
  shapes: [
    hoop('gold', [0, 0, 0], 3.7, 0.62, 'y', { hard: true, h: 0.9 }),
    ...[-2, -1, 0, 1, 2].flatMap((i) => { const a = i * 0.46; const h = 7.2 - abs(i) * 1.5; const [x, z] = [sin(a) * 3.8, cos(a) * 3.8]; return [path('gold', [[x, 0, z], [x * 1.16, h * 0.55, z * 1.12], [x * 1.22, h, z * 1.06]], 0.7, 0.24, H), path('gold', [[x * 0.8, 0.4, z + 0.1], [x * 1.12, h * 0.4, z * 1.12], [sin(a + 0.23) * 4.3, h * 0.3, cos(a + 0.23) * 4.2]], 0.34, 0.26, H), ell('gem', [x * 1.24, h + 0.5, z * 1.08], i ? [0.6, 0.72, 0.6] : [0.8, 1.05, 0.7], H)]; }),
    ell('gem', [0, 1.4, 4.5], [1, 1.35, 0.7], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? BLOOD[q.ny > 0.35 ? 0 : q.nz > 0.2 ? 2 : 3] : gold(q, wrap(atan2(q.x, q.z) * 4, 1) < 0.2 && q.y < 0.8 ? -0.3 : 0.12)),
});
/** Down, and no longer black: when she has other things to think of. */
export const LOCKS = both((s) => [[[s * 3.4, 6.4, -0.6], [s * 4.8, 2, 1.4], [s * 4.6, -4, 3.4], [s * 5.2, -11.6, 3.6]], [[s * 3.2, 5.4, 0.4], [s * 3.8, 1, 2.2], [s * 3, -4, 4.6], [s * 3.5, -8.4, 4.6]]]);
const locks = () => ({
  K: 1.8, box: [-7, 7, -13, 8.4, -2.4, 6.6], blend: 0.3, core: GREY[0],
  shapes: LOCKS.map((pts, i) => worked(path('lock', pts, i % 2 ? 0.95 : 1.25, 0.2), (x, y) => 0.24 * sin(y * 1.5 + i))),
  paint: (q) => (q.d > 0 ? 0 : vnoise(q.x * 2.2, q.y * 0.14, q.z * 2.2, 1321) > 0.48 ? toneAt(GREY, lit(q, 0.02)) : toneAt(HAIR, lit(q, 0.1))),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const PUFF = 4.4;
const arm = (s) => () => ({
  K: 1.8, box: [-4.8, 4.8, -10.6, 3.6, -4.4, 4.4], blend: 0.4, shell: 0.4, core: GOWN[0],
  shapes: [
    worked(ell('puff', [s * 0.5, -1.4, 0], [3.7, 4.1, 3.7]), (x, y, z) => 0.34 * cos(atan2(x - s * 0.5, z) * 8)), hoop('band', [s * 0.1, -5.2, 0], 2.2, 0.7, 'y', { hard: true, h: 0.62 }),
    // Lace, standing out below it, over her glove.
    loft('frill', 'y', [[-7.6, 0, 0, 3, 3, 3], [-5.6, 0, 0, 1.9, 1.9, 1.9]], H), loft('glove', 'y', [[-10, 0, 0, 1.4, 1.5, 1.5], [-6, 0, 0, 1.55, 1.6, 1.6], [-4, 0, 0, 1.6, 1.7, 1.7]]),
  ],
  paint(q) {
    if (q.d > 0.36) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band') return q.d > 0 ? 0 : gold(q, 0.12);
    if (tag === 'frill') return q.d > 0 ? 0 : y < -7 + 0.6 * abs(cos(atan2(x, z) * 7)) ? GOLD[4] : wrap(atan2(x, z) * 7, 1) < 0.3 ? LACE[4] : laceC(q, 0.02);
    if (tag === 'glove') return q.d > 0 ? 0 : laceC(q, -0.08);
    // Slashed, and drawn through with gold.
    const u = abs(wrap((atan2(x - s * 0.5, z) / (2 * PI)) * 8, 1) - 0.5);
    if (u > 0.4 && abs(y + 1.4) < 2.9) return q.d > 0 ? 0 : gold(q, 0);
    return u > 0.33 && abs(y + 1.4) < 3.1 ? GOWN[0] : silk(q, 0.08);
  },
});
const fore = () => () => ({
  K: 2, box: [-2.4, 2.4, -10.6, 2, -2.4, 2.4], blend: 0.5, shell: 0.2, core: LACE[0],
  shapes: [loft('glove', 'y', [[-10, 0, 0, 0.92, 1, 1], [-6, 0, 0, 1.12, 1.2, 1.2], [-2.4, 0, 0, 1.42, 1.5, 1.5], [0.8, 0, 0, 1.45, 1.55, 1.55]]), hoop('ring', [0, -8.6, 0], 1.2, 0.36, 'y', H)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ring') return gold(q, 0.2);
    const { x, y, z } = q;
    if (-9 - y + (vnoise(x * 1.6, y * 0.4, z * 1.6, 1323) - 0.5) * 1.6 > 0) return toneAt(DEEP, lit(q, 0.3));
    const u = atan2(x, z) * 1.5;
    return wrap(u + y * 0.6, 1.5) < 0.34 || wrap(u - y * 0.6, 1.5) < 0.34 ? LACE[3] : laceC(q, -0.1);
  },
});
/** Red to the second knuckle. */
const hand = (s) => () => ({ K: 2.3, box: [-2.4, 2.4, -2.6, 2.2, -2.6, 2.8], blend: 0.5, core: LACE[0], shapes: fist(s, 0.82), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? (q.shape.along(q.x, q.y, q.z) > 0.42 ? BLOOD[q.ny > 0.2 ? 2 : 3] : toneAt(DEEP, lit(q, 0.2))) : laceC(q, 0.02)) });

const thigh = () => () => ({ K: 1.4, box: [-3, 3, -14, 2.4, -3, 3], blend: 0.8, core: LACE[0], shapes: [loft('lace', 'y', [[-13.4, 0, 0, 1.5, 1.6, 1.6], [-6, 0, 0, 1.9, 2, 2], [1, 0, 0, 2.3, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : laceC(q)) });
const shin = () => () => ({ K: 1.6, box: [-2.4, 2.4, -13, 2, -2.6, 2.6], blend: 0.8, core: LACE[0], shapes: [loft('lace', 'y', [[-12.4, 0, 0, 0.85, 0.95, 0.95], [-7, 0, -0.1, 1.2, 1.2, 1.6], [0.8, 0, 0, 1.5, 1.6, 1.5]])], paint: (q) => (q.d > 0 ? 0 : wrap(q.y, 2) < 0.5 ? LACE[3] : laceC(q)) });
/** A red shoe with a heel to it, that has never been dry either. */
const foot = (s) => () => ({
  K: 2.1, box: [-2, 2, -2.9, 2, -2.6, 5.6], blend: 0.4, core: GOWN[0],
  shapes: [
    path('lace', [[0, 1, 0], [0, -0.4, 0.2]], 0.85, 0.9), path('shoe', [[0, -0.6, -1], [s * 0.06, -1.1, 1], [s * 0.1, -2.1, 3.2], [s * 0.06, -2.4, 4.8]], 1.05, 0.42), path('heel', [[0, -1, -1.2], [0, -2.9, -1.5]], 0.62, 0.42, H), slab('buckle', [s * 0.06, -0.6, 1.5], [0.8, 0.5, 0.5], 0.2, { hard: true }),
  ].map((o) => cut(o, (x, y) => -2.81 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'buckle' ? GOLD[4] : q.tag === 'lace' ? LACE[1] : q.tag === 'heel' ? GOLD[2] : silk(q, 0.1)),
});

/* ------------------------------------------------------------ what she has in her hands ------------------------------------------------------------ */

/** The sickle, up from the middle of her fist: a crescent, open toward +z, and the point of it. */
export const SICKLE = { butt: -7, root: 5.2, mid: [21, 1.4], out: 15.4, point: [0, 35.4, 9.6] };
const crescent = (y, z) => max(hypot(y - 21, z - 1.4) - 15.4, 13 - hypot(y - 22.4, z - 5.2));
const sickle = () => ({
  K: 1.75, box: [-2.6, 2.6, -8.6, 7.6, -3.6, 5], blend: 0.4, core: LACE[0],
  shapes: [
    path('haft', [[0, SICKLE.butt + 1, 0], [0, 4, 0]], 0.92, 0.98, H), ell('gem', [0, SICKLE.butt, 0], [1.2, 1.4, 1.2], H), hoop('gold', [0, SICKLE.butt + 1.4, 0], 0.95, 0.4, 'y', H),
    // A rose, that it comes out of.
    ...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.257; return ell('petal', [sin(a) * 1.25, 4.6, cos(a) * 1.25], [1.1, 1.5, 1.1], H); }), path('gold', [[0, 3, 1], [0, 2.6, 3], [0, 4.6, 4.2], [0, 6.4, 3.2]], 0.42, 0.2, H), path('gold', [[0, 3, -1], [0, 2, -2.6], [0, 0, -3]], 0.42, 0.2, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return BLOOD[q.ny < -0.3 ? 3 : 2];
    if (tag === 'petal') return q.ny > 0.4 ? GOLD[4] : gold(q, -0.02);
    return tag === 'gold' ? gold(q, 0.12) : wrap(y + atan2(x, z) * 0.7, 2) < 0.6 ? GOLD[3] : laceC(q, 0.04);
  },
});
const blade = () => ({
  K: 1.75, box: [-1.6, 1.6, 4, 38, -15.6, 14.6], blend: 0.4, skin: 99, core: BLOOD[3],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const e = crescent(y, z); return max(e, abs(x) - 0.42 - 0.5 * clamp01(-e / 1.6)); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z } = q;
    // The inner edge of it is what cuts.
    const e = hypot(y - 22.4, z - 5.2) - 13;
    if (e < 0.75) return BLOOD[0];
    if (e < 1.4) return BLOOD[1];
    const s = vnoise(e * 0.9, atan2(y - 21, z - 1.4) * 2.6, 0, 1327);
    return s > 0.62 ? BLOOD[2] : s > 0.34 ? BLOOD[3] : BLOOD[4];
  },
});
/** Her fan, out along +z from the middle of her other fist: shut, and open. */
export const FAN = { from: -1.6, long: 12.4, wide: 1.24 };
const fan = () => ({
  K: 2.2, box: [-1.4, 1.4, -4.6, 1.6, -3, 12], blend: 0.1, core: LACE[0],
  shapes: [slab('leaf', [0, 0, 4.6], [0.72, 0.95, 6.2], 0.4, H), ell('gold', [0, 0, FAN.from], [0.9, 0.7, 0.7], H), path('tassel', [[0, -0.4, FAN.from - 0.4], [0, -2.2, FAN.from - 0.6], [0, -4, FAN.from - 0.4]], 0.3, 0.55, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? (abs(q.x) > 0.5 ? gold(q, 0.1) : wrap(q.y * 2.4, 1) < 0.5 ? LACE[1] : GOLD[3]) : q.tag === 'tassel' ? BLOOD[3] & 0xffffff : gold(q, 0.2)),
});
const spread = () => ({
  K: 2, box: [-0.9, 0.9, -13, 13, -3, 12.4], blend: 0.1, core: LACE[0],
  shapes: [{ tag: 'leaf', hard: true, d: (x, y, z) => { const w = z - FAN.from; const r = hypot(y, w); const a = atan2(y, w); return max(abs(x) - (r > 5 ? 0.4 : 0.5), r - FAN.long - 0.7 * abs(cos((a / FAN.wide) * 5 * PI)), (abs(a) - FAN.wide) * r); } }, ell('gold', [0, 0, FAN.from], [0.9, 0.8, 0.8], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const w = q.z - FAN.from;
    const [r, a] = [hypot(q.y, w), atan2(q.y, w)];
    const u = (a / FAN.wide) * 5;
    const off = abs(u - Math.round(u)) * (FAN.wide / 5) * r;
    if (q.tag === 'gold' || off < 0.3) return gold(q, 0.16);
    // Between the ribs there is nothing, near her hand.
    if (r < 5) return 0;
    if (FAN.long - r < 0.4) return GOLD[4];
    // The sun, going down behind a black sea.
    const s = hypot(q.y, w - 5.4);
    return s < 2.7 ? BLOOD[s < 1.7 ? 2 : 3] : s < 3.4 ? GOLD[3] : FAN.long - r < 1.5 ? LACE[4] : wrap(a * 9 + r * 0.4, 1.4) < 0.3 ? GOWN[2] : laceC(q, -0.04);
  },
});
/** A piece of whatever she makes of it: a lash, or strands of it going up, or coming to her. */
const drop = () => ({ K: 1.15, box: [-1.75, 1.75, -1.75, 1.75, -1.75, 1.75], blend: 0.1, skin: 99, core: BLOOD[3], shapes: [ell('blood', [0, 0, 0], [1.6, 1.6, 1.6])], paint: (q) => (q.d > 0 ? 0 : BLOOD[q.ny > 0.6 ? 2 : q.ny > -0.5 ? 3 : 4]) });

const ONCE = { chest, collar, hips, skirts, pool, tiles, glass, head, young, old, hair, crown, locks, sickle, blade, fan, spread, drop };
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function countessForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], COUNTESS_U, list));
}
