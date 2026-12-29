import { poly } from '../forgeKit.js';
import { both, carveForm, clamp01, ell, hoop, joinForms, loft, pair, path, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, fist, lit, palm, skull, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRASS, brass } from './clockPaint.js';

/**
 * Ilvane, the Lantern Maiden of the Starfall Orrery, carved in pieces over the kit's man. An elf, and long in every bone of her: robes let
 * down in steps from white at the throat to midnight at the hem, a stole of midnight down the front of them, and for a mantle the four wings of
 * a great moth, with the ruff of it about her shoulders and the feelers of it at her brow. She has a light for everything that will hold one:
 * a lamp the size of a child on her crook, one that hangs before her forehead, three at her girdle, an eye in every wing. One unit is
 * MAIDEN_U metres; +z is the way she faces, the staff is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const MAIDEN_U = 0.036;
export const MAIDEN_BONES = { hip: 30, waist: 1.4, neck: [0, 14.4, -0.1], shoulder: [4.9, 11.4, -0.2], arm: 10, grip: 10.6, wrist: 10.4, leg: [2.3, 0, 0], thigh: 14, shin: 13.2, sole: 2.8 };
const FLOOR = -MAIDEN_BONES.hip;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const IVORY = [0x6a5c42, 0x9c8a66, 0xcab88e, 0xe8dab4, 0xf8f0d6];
const NIGHT = [0x050820, 0x0a1038, 0x111b54, 0x1b2a76, 0x2c429c];
/** Her robes, from the throat down: each of them dipped a little less long than the one after it. */
const DYES = [IVORY, [0x5c6070, 0x858c9c, 0xb0b8c6, 0xd4dae4, 0xeef2f8], [0x34466e, 0x4e6494, 0x7088ba, 0x98aed8, 0xc2d2ee], [0x1c2c5c, 0x2c4284, 0x4460aa, 0x6482c8, 0x8ca8e0], [0x101a48, 0x1a2a6c, 0x283e90, 0x3c58b0, 0x5a78cc], NIGHT];
const SKIN = [0x945c48, 0xc48a72, 0xe6b298, 0xf8d2bc, 0xffe6d6, 0xfff2e8];
const ASH = [0x9a8660, 0xc4b084, 0xe2d2a6, 0xf6ebc8, 0xfffbec];
const FUR = [0x7c6438, 0xb0945c, 0xd8c08a, 0xf0e2ba, 0xfdf6e0];
const LACQUER = [0x04060f, 0x0a0e20, 0x141a38, 0x222c58, 0x3a4a84];
const DARK = 0x080a18;
/** Lamp light, from the flame out. It takes none from the hall. */
export const LAMP = [0xffffff, 0xd6ecff, 0x8cc4ff, 0x4c94f4, 0x2a62d0].map((c) => c | GLOW);
const H = { hard: true };

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v, n = 1) => abs(wrap(v * n, 1) - 0.5) * 2;
const chance = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** A star worked in brass here, if there is one: one in so many places. */
const speck = (x, y, z, one, s = 0.6, n = 0) => { const c = chance(floor(x / s) + 71 * n, floor(y / s), floor(z / s)); return c < one ? (c < one * 0.3 ? 0xfff0c0 : BRASS[4]) : 0; };
const gold = (q, more = 0) => brass(q, 0.14 + more);
const night = (q, more = 0) => cloth(NIGHT, q, more, { base: 0.42, top: 0.26, front: 0.06, fold: 0.3 });
/** Her robe, `t` of the way from her throat (0) to the floor (1), in folds along `u`. */
const dyed = (q, t, u = 0, more = 0) => {
  const v = clamp01(t + 0.03 * sin(u * 2.2) + 0.05 * (vnoise(u * 0.9, 0, 0, 1401) - 0.5)) * DYES.length;
  return cloth(DYES[min(DYES.length - 1, floor(v))], q, more, { base: 0.62, top: 0.16, front: 0.05, fold: 0.34 });
};
const inward = (q) => q.nx * q.x + q.nz * (q.z + 0.4) < -0.2 * hypot(q.x, q.z);
/** A line through `pts` and round to the first again, softly: how far (x, y) is outside it. */
const outline = (pts, fine = 4) => poly(pts.flatMap((_, i) => {
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + pts.length) % pts.length]);
  return Array.from({ length: fine }, (_n, j) => { const t = j / fine; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)); });
}));
/** A moth with its wings open, in brass thread, head up at (u, v), so many units across. */
const MOTH = outline([[0, 0.34], [0.5, 0.62], [1, 0.56], [0.94, 0.16], [0.6, -0.06], [0.74, -0.4], [0.5, -0.72], [0.22, -0.4], [0, -0.44], [0, -0.05]], 3);
const stitched = (u, v, wide) => { const [a, b] = [abs(u) / wide, v / wide]; const d = max(MOTH(a, b), -a) * wide; return hypot(a - 0.62, b - 0.32) < 0.13 || hypot(a - 0.5, b + 0.34) < 0.1 ? 2 : d < 0 || (a < 0.1 && b < 0.5 && b > -0.6) ? 1 : 0; };
/** Eight sides about (0, 0): how far out (a, b) lies as the flats see it. */
const eight = (a, b) => max(abs(a), abs(b), (abs(a) + abs(b)) * 0.7071);

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const K = 1.85;
const TRUNK = loft('robe', 'y', [[-3.6, 0, 0, 3.8, 3, 2.9], [0.6, 0, 0, 2.95, 2.3, 2.3], [4.4, 0, 0, 3.7, 2.9, 2.6], [7.4, 0, 0.1, 4.4, 3.7, 2.9], [9.8, 0, 0, 4.7, 3.2, 2.9], [12, 0, 0, 4.1, 2.5, 2.5], [13.8, 0, -0.1, 2.2, 1.8, 1.8]]);
/** One side of it over the other: how far from the middle the edge of it is at `y`. */
const vee = (y) => max(0, (y - 3.4) * 0.4);
const chest = () => ({
  K, box: [-7.2, 7.2, -4, 16, -4.6, 6], blend: 0.6, shell: 0.3, core: IVORY[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.12 * sin(atan2(x, z) * 13) * clamp01((9 - y) / 4)), path('skin', [[0, 12.8, -0.3], [0, 15.8, 0]], 1.5, 1.28), pair(path('robe', [[1.4, 12.6, -0.2], [4.9, 11.7, -0.3]], 1.4, 1.9)),
    { tag: 'edge', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.4) - 0.5, abs(abs(x) - vee(y)) - 0.8, 0.6 - z, y - 12.8, 2 - y) },
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.7) - 0.55, abs(y - 1.3) - 1.7) },
    hoop('gold', [0, 14.6, -0.1], 1.4, 0.34, 'y', { hard: true, h: 0.7 }),
    // What holds it shut: a moth, and a lamp for the body of it.
    { tag: 'moth', hard: true, d: (x, y, z) => { const k = abs(x) / 2.9; const v = (y - 6.6) / 2.9; return max(MOTH(k, v) * 2.9, abs(z - 4.2 + 0.09 * x * x) - 0.42); } }, ell('gem', [0, 6.5, 4.5], [0.62, 1.5, 0.6], H),
    { tag: 'disc', hard: true, d: (x, y, z) => max(hypot(x, y - 1.3) - 2, abs(z - 3.3) - 0.62) },
  ],
  paint(q) {
    if (q.d > 0.2) return 0;
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'gem') return LAMP[q.nz > 0.7 ? 0 : 1];
    if (tag === 'gold') return gold(q);
    if (tag === 'moth') { const s = stitched(x, y - 6.6, 2.9); return s === 2 ? LAMP[2] : gold(q, 0.1); }
    if (tag === 'disc') { const r = hypot(x, y - 1.3); return r < 0.9 ? LAMP[r < 0.45 ? 0 : 2] : r < 1.3 ? BRASS[1] : gold(q); }
    if (tag === 'edge') { const w = abs(abs(x) - vee(y)); return w > 0.46 ? gold(q) : night(q, 0.1); }
    if (tag === 'sash') return abs(abs(y - 1.3) - 1.3) < 0.34 ? gold(q) : speck(x, y, z, 0.06, 0.6, 3) || night(q, 0.06);
    if (tag === 'skin') return toneAt(SKIN, lit(q, 0.1, { base: 0.62, fold: 0.3 }));
    if (z > 0.6 && abs(x) < vee(y) - 0.6) return y > 11.4 ? toneAt(SKIN, lit(q, 0.1, { base: 0.62 })) : wave(y, 0.55) < 0.24 && abs(x) < 0.5 ? BRASS[4] : toneAt(DYES[1], lit(q, 0.2));
    return dyed(q, 0.02, x + z, 0.1 + 0.08 * sin(atan2(x, z) * 13) * clamp01((9 - y) / 4));
  },
});

/** The fur of its shoulders: in locks, dark at the root, and longer behind. */
const shaggy = (s, by = 0.9) => ({ ...s, d: (x, y, z) => s.d(x, y, z) - by * vnoise(x * 1.15, y * 0.5, z * 1.15, 1403) });
const ruff = () => ({
  K: 1.9, box: [-9, 9, 5.4, 15.6, -6.6, 5.8], blend: 0.9, core: FUR[0],
  shapes: [
    ...both((s) => [shaggy(ell('fur', [s * 4.6, 11.3, -0.7], [3.2, 2.2, 3.3], { rot: [0, 0, -s * 0.36] })), shaggy(path('fur', [[s * 4.4, 11.4, 1.6], [s * 3, 10, 3.1], [s * 1.8, 8.6, 3.7]], 1.7, 0.7), 0.6)]), shaggy(ell('fur', [0, 12.6, -3], [4.8, 2.3, 2.2])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const lock = vnoise(x * 1.6, y * 0.5, z * 1.6, 1405);
    // Flecked, along the back of her neck, as they are.
    if (z < -2.4 && vnoise(x * 1.1, y * 1.1, 1, 1407) > 0.68) return lock > 0.5 ? 0x8a6c3c : 0x5c4420;
    return toneAt(FUR, clamp01(0.42 + 0.5 * lock + 0.24 * q.ny - 0.34 * q.crease));
  },
});

const hips = () => ({
  K: 1.5, box: [-5, 5, -5.4, 2.2, -4.4, 4.4], blend: 0.7, core: IVORY[0],
  shapes: [loft('robe', 'y', [[-5, 0, 0, 3.8, 2.9, 3], [-1, 0, 0, 3.5, 2.7, 2.7], [1.8, 0, 0, 3, 2.3, 2.3]])],
  paint: (q) => (q.d > 0 ? 0 : dyed(q, 0.1, q.x, -0.2)),
});

/* ------------------------------------------------------------ her skirts ------------------------------------------------------------ */

const HEM = FLOOR + 0.5;
const BELL = loft('robe', 'y', [[FLOOR - 0.6, 0, -2.6, 10, 8.6, 14], [-23, 0, -1.3, 8.2, 7, 9.4], [-13, 0, -0.4, 6, 5.1, 5.8], [-5, 0, 0, 4.5, 3.8, 3.9], [0.4, 0, 0, 3.2, 2.6, 2.6], [2, 0, 0, 3, 2.4, 2.4]]);
const PLEATS = 12;
const HUNG = worked(BELL, (x, y, z) => (0.74 * sin(atan2(x, z) * PLEATS) + 0.24 * sin(atan2(x, z) * 5 + 1)) * clamp01((-y - 1) / 15));
/** Down the front of it, a hand's breadth wider at the foot: how far to the side it goes at `y`, and where it is cut to a point. */
const stole = (y) => 1.9 - y * 0.04;
const STOLE = -23.5;
const skirts = () => ({
  K: 1.6, box: [-12.4, 12.4, HEM - 0.2, 1.8, -17.6, 10.4], blend: 0.2, core: NIGHT[0],
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.6, y - 1.4, HEM - y) },
    { tag: 'stole', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 1.1) - 0.44, abs(x) - stole(y), y - 1.2, STOLE + 1.1 * abs(x) - y, -z) },
    // Weighted along the bottom of it.
    ...[-2, -1, 0, 1, 2].map((i) => { const y = STOLE + 1.1 * abs(i) * 0.95; return ell('gold', [i * 1.05, y - 0.8, 8.35 - 0.1 * i * i], [0.42, 0.95, 0.42], H); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gold') return gold(q, 0.1);
    if (tag === 'stole') {
      const e = min(stole(y) - abs(x), (y - STOLE - 1.1 * abs(x)) * 0.7);
      if (e < 0.55) return gold(q);
      if (e < 0.95) return NIGHT[0];
      // Moths going down it, to a lamp.
      const n = floor(-y / 4.4);
      const s = stitched(x, -y - n * 4.4 > 0 ? 2.2 - (-y - n * 4.4) : 0, 1.45);
      return n > 0 && n < 5 && s ? (s === 2 ? LAMP[2] : BRASS[5]) : night(q, 0.02);
    }
    const a = atan2(x, z);
    if (inward(q)) return NIGHT[y < -20 ? 1 : 0];
    const t = 0.1 + 0.95 * clamp01(-y / 27) ** 0.92;
    const u = a * PLEATS * 0.5;
    // And where it has got to night there are stars in it, more of them toward the floor, over a line of gold.
    if (y < HEM + 1.1) return gold(q, 0.04);
    if (y < HEM + 1.7) return NIGHT[0];
    const star = y < -15 ? speck(x, y, z, 0.05 * clamp01((-y - 15) / 9), 0.65, 5) : 0;
    return star || dyed(q, t, u, 0.12 * sin(a * PLEATS) + 0.04);
  },
});

/* ------------------------------------------------------------ her wings ------------------------------------------------------------ */

/** Each hangs from its hinge as it is when she has it folded: the thick edge of it outward, on +x. How long they are; and the eye on each: where, and how big. */
export const WINGS = { fore: { at: [2.2, 10.6, -4.6], long: 38, eye: [9, -25.4, 3.7] }, hind: { at: [2, 9, -3.6], long: 29, eye: [6.6, -20, 3] } };
const FORE = [[-0.6, 1.2], [3, 1.8], [7.4, -1.6], [11.2, -8], [14.4, -17], [17, -27], [17.8, -34.4], [15, -37.6], [11, -34.6], [6, -32.4], [1.6, -29], [-1.4, -21], [-1.8, -11], [-1.6, -3]];
const HIND = [[-0.6, 1], [3, 1], [7.6, -3.6], [11, -10.6], [12.8, -18], [11.8, -24.6], [8.4, -28.4], [3.6, -27.4], [-0.6, -23], [-2.2, -14], [-1.8, -4]];
const wing = (kind) => () => {
  const edge = outline(kind === 'fore' ? FORE : HIND, 5);
  const [ex, ey, er] = WINGS[kind].eye;
  const { long } = WINGS[kind];
  const fore = kind === 'fore';
  return {
    K: 2.1, box: fore ? [-2.8, 18.6, -38.4, 2.4, -0.9, 0.9] : [-3.2, 13.6, -29.2, 2, -0.9, 0.9], blend: 0.2, core: NIGHT[1],
    // One sheet, and a rib down the front of it.
    shapes: [{ tag: 'wing', hard: true, d(x, y, z) { const e = edge(x, y); return max(e, abs(z) - (fore && e > -1.3 && x > 1 && y > -33 ? 0.74 : 0.34)); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      const e = -edge(x, y);
      const out = hypot(x, y) / long;
      const way = atan2(x, -y);
      const under = q.nz > 0;
      if (fore && e < 1.3 && x > 1 && y > -33) return FUR[wave(hypot(x, y), 0.4) < 0.3 ? 1 : 3];
      const m = hypot(x - ex, (y - ey) * 0.86) / er;
      if (m < 0.3) return LAMP[m < 0.17 ? 0 : 1];
      if (m < 0.44) return LAMP[2];
      if (m < 0.6) return DARK;
      if (m < 0.76) return BRASS[4];
      if (m < 0.98) return DARK;
      if (m < 1.2) return FUR[4];
      // Cream along the edge of it, scalloped; then dark; then a thread of light; and the blue, with the ribs of it showing.
      const hem = e + 0.5 * abs(sin(way * 22));
      if (hem < 1) return FUR[4];
      if (hem < 2.1) return NIGHT[0];
      if (hem < 2.6) return FUR[2];
      if (hem < 3.7) return NIGHT[1];
      const rib = wave(way * (fore ? 3.2 : 2.6) + 0.12 * sin(out * 9)) < 0.13 && out > 0.12;
      const band = abs(out - 0.4 - 0.02 * sin(way * 18));
      if (band < 0.022) return FUR[3];
      if (band < 0.05) return NIGHT[0];
      if (out < 0.16 && vnoise(x * 1.4, y * 0.6, 3, 1409) > 0.4) return FUR[2];
      const v = 0.3 + 0.36 * vnoise(x * 0.5, y * 0.22, 1, 1411) + (out < 0.4 ? 0.1 : 0.26 * clamp01((out - 0.4) / 0.5)) + (under ? 0.14 : 0);
      return toneAt(under ? DYES[4] : NIGHT, clamp01(v + (rib ? 0.3 : 0)));
    },
  };
};

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const FACE = skull({ nose: 0.4, brow: 0.3, wide: 0.82, ears: false });
export const EYES = [1.32, 4.15, 3.5];
const head = () => ({
  K: 3, box: [-7.4, 7.4, -2.6, 9.6, -5, 4.8], blend: 0.6, core: SKIN[1],
  shapes: [
    path('neck', [[0, -2.4, -0.1], [0, 1.6, -0.1]], 1.25, 1.3), ...FACE, ell('skin', [0, 0.95, 2.35], [0.95, 0.85, 1]), path('lip', [[-0.66, 1.98, 3.15], [0, 1.94, 3.42], [0.66, 1.98, 3.15]], 0.32, 0.32),
    ...both((s) => [path('ear', [[s * 2.6, 3.7, -0.2], [s * 4, 4.6, -1], [s * 6.6, 6.7, -2.6]], 0.86, 0.14, H), hoop('gold', [s * 4.7, 5.1, -1.4], 0.62, 0.22, 'x', H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gold') return gold(q);
    const u = abs(x);
    if (z > 1.5 && tag !== 'ear') {
      if (tag === 'lip' || (u < 0.8 - abs(y - 1.96) * 0.8 && abs(y - 1.96) < 0.36)) return y > 2 ? 0xa84a58 : 0xd0707c;
      // Awake all night, every night: a light behind each of them, and her lids half down.
      const v = y - EYES[1];
      if (abs(u - 1.4) < 0.84 && abs(v) < 0.42) return abs(u - 1.3) < 0.4 ? LAMP[2] : 0xf4f8ff;
      if (u > 0.5 && u < 2.7 + v * 0.3 && v > 0 && v < 0.84 + 0.16 * max(0, u - 2)) return NIGHT[1];
      if (abs(u - 1.45) < 0.8 && v < 0 && v > -0.74) return 0xd8968c;
      if (u > 0.6 && u < 2.7 && abs(y - 5.75 - 0.24 * min(1.2, u - 0.6)) < 0.2) return ASH[0];
      // A grain of gold on each cheek.
      if (hypot(u - 2.05, y - 2.95) < 0.27) return BRASS[4];
      if (hypot(u - 2, (y - 2.6) * 0.8) < 0.85) return 0xf4bcac;
    }
    return toneAt(SKIN, lit(q, tag === 'neck' ? -0.02 : tag === 'ear' ? 0.04 : 0.1, { base: 0.64, top: 0.14, front: 0.1, fold: 0.28, mottle: 0.03 }));
  },
});

/** Parted in the middle, and back over her ears. */
const hairC = (q, x, y, more = 0) => toneAt(ASH, clamp01(0.4 + 0.4 * vnoise(x * 2.4, y * 0.22, q.z * 2.4, 1413) + 0.2 * q.ny - 0.4 * q.crease + more));
const hair = () => ({
  K: 2.2, box: [-4.6, 4.6, -3, 10.8, -6.4, 3.6], blend: 0.6, core: ASH[0],
  shapes: [
    { tag: 'hair', d: (x, y, z) => max(hypot(x / 3.35, (y - 5.6) / 4.35, (z + 0.8) / 4.3) * 3.6 - 3.6, z - 0.9 - 0.62 * max(0, y - 6.2) - 0.1 * abs(x), -(y + 2)) }, ell('hair', [0, 3, -3], [3, 5.4, 2.3]),
    ...both((s) => path('hair', [[s * 0.4, 9.2, 2], [s * 2.2, 8, 2.4], [s * 3.1, 5.8, 1.5], [s * 3.1, 3.4, 0.5]], 0.95, 0.7)),
    // Up behind in a knot, with a comb in it.
    ell('hair', [0, 7.6, -4.4], [2.2, 2, 1.7]), { tag: 'comb', hard: true, d: (x, y, z) => max(hypot(x / 1.9, (y - 9) / 1.3) * 1.5 - 1.5, abs(z + 4.4) - 0.36) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'comb' ? gold(q, wave(q.x, 1.2) < 0.3 ? -0.2 : 0) : abs(q.x) < 0.22 && q.y > 7 && q.z > -1 ? ASH[0] : hairC(q, q.x, q.y)),
});
/** What is let down of it: one before each shoulder; and the rest of it down her back, from here. */
export const TRESS = { at: [2.9, 3.6, 1], long: 17 };
export const FALL = { at: [0, 4, -4.4], long: 25 };
const tress = () => ({
  K: 2, box: [-2, 2, -TRESS.long - 1, 1.4, -1.6, 3], blend: 0.5, core: ASH[0],
  shapes: [
    path('hair', [[0, 0.6, 0], [0.5, -4, 0.7], [-0.1, -9, 1.2], [0.4, -13, 1], [0, -TRESS.long, 0.7]], 0.95, 0.3), path('hair', [[0.3, 0.2, 0.4], [-0.5, -5, 1], [0.5, -10, 0.8], [-0.2, -14.6, 1.4]], 0.7, 0.24),
    ...[-7, -13].map((y) => hoop('gold', [0.2, y, 1], 0.95, 0.32, 'y', { hard: true, h: 0.7 })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q) : hairC(q, q.x, q.y, 0.06)),
});
const fall = () => ({
  K: 1.8, box: [-4.6, 4.6, -FALL.long - 1, 2, -4.2, 1.4], blend: 0.7, core: ASH[0],
  shapes: [-2.2, -0.8, 0.8, 2.2].map((x, i) => path('hair', [[x * 0.7, 1, 0.2], [x * 1.1, -5, -1.2], [x * 1.3, -12, -2.2], [x * 1.1 + (i % 2 ? 0.5 : -0.5), -19 - (i % 3), -2], [x * 0.7, -FALL.long + 3 * abs(x) * 0.6, -1.5]], 1.7, 0.4)),
  paint: (q) => (q.d > 0 ? 0 : hairC(q, q.x, q.y)),
});

/** Round her brow; and up behind it, and over: what the lamp hangs from. */
export const BROW = [0, 11.9, 7];
const circlet = () => ({
  K: 2.4, box: [-4.4, 4.4, 4, 16.4, -5.4, 7.8], blend: 0.2, core: BRASS[1],
  shapes: [
    { tag: 'gold', hard: true, d: (x, y, z) => { const v = y - 6.8 - 0.1 * z; return max(abs(hypot(x / 3.5, (z + 0.6) / 4.35) - 1) * 3.6 - 0.4, abs(v) - (z > 2 ? 0.55 + 0.5 * max(0, 1 - abs(x) * 0.8) : 0.5)); } },
    path('gold', [[0, 7, -4.8], [0, 11.6, -4.6], [0, 15, -1.4], [0, 15.4, 3.2], [0, 13.6, 6.4], [0, 12, 7]], 0.62, 0.34, H), ell('gem', [0, 7.3, 3.9], [0.55, 0.8, 0.4], H),
    ...both((s) => path('gold', [[s * 2.8, 7.2, 1.6], [s * 3.8, 8.6, 1], [s * 3.4, 10.2, 0.2]], 0.4, 0.18, H)), ...[0.3, 0.6].map((t) => ell('gold', [0, 7 + 15 * t, -4.9 + 5 * t], [0.7, 0.7, 0.7], H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gem' ? LAMP[1] : gold(q, 0.06)),
});
/** A feeler, straight up from her brow and over outward, with a comb of hairs down each side of it. */
export const FEELER = { at: [1.7, 8.2, 1.7], long: 13 };
const feeler = () => {
  const lean = (y) => 0.034 * y * y;
  const back = (y) => -0.03 * y * y;
  return {
    K: 2.7, box: [-2.6, 9, -0.6, FEELER.long + 1, -6.4, 0.9], blend: 0.1, core: FUR[1],
    shapes: [{ tag: 'comb', hard: true, d(x, y, z) {
      const [u, w, t] = [x - lean(y), z - back(y), clamp01(y / FEELER.long)];
      const wide = 2.1 * sin(PI * min(1, 0.12 + t * 0.9)) ** 0.7;
      const hairs = max(abs(u) - wide, abs(wrap((y - abs(u) * 0.9) / 0.95, 1) - 0.5) * 0.95 - 0.24);
      return max(min(hypot(u, w) - 0.42 + 0.2 * t, max(hairs, abs(w) - 0.22)), -y, y - FEELER.long) * 0.8;
    } }],
    paint: (q) => (q.d > 0 ? 0 : abs(q.x - lean(q.y)) < 0.42 ? FUR[1] : FUR[q.y > FEELER.long * 0.7 ? 4 : 3]),
  };
};

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-3, 3, -11, 3, -3, 3], blend: 0.7, shell: 0.3, core: IVORY[0],
  shapes: [worked(loft('robe', 'y', [[-10.4, 0, 0, 1.55, 1.65, 1.65], [-6, 0, 0, 1.6, 1.7, 1.7], [-2, s * 0.1, 0, 1.85, 1.95, 1.95], [1, 0, 0, 1.7, 1.8, 1.8], [2.2, 0, 0, 1, 1.2, 1.2]]), (x, y, z) => 0.14 * sin(atan2(x, z) * 5 + y * 0.6)), hoop('gold', [0, -4.6, 0], 1.68, 0.36, 'y', { hard: true, h: 0.62 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q) : dyed(q, 0.06 + 0.012 * max(0, -q.y), q.x + q.z, 0.08)),
});
/** Close to the wrist, buttoned, and there is a chain from the cuff to her finger. */
const fore = () => () => ({
  K: 2.1, box: [-2.2, 2.2, -11, 2, -2.2, 2.2], blend: 0.4, core: NIGHT[0],
  shapes: [loft('sleeve', 'y', [[-9.4, 0, 0, 0.98, 1.05, 1.05], [-5, 0, 0, 1.22, 1.3, 1.3], [0.8, 0, 0, 1.5, 1.6, 1.6]]), loft('skin', 'y', [[-10.8, 0, 0, 0.72, 0.8, 0.8], [-9, 0, 0, 0.84, 0.92, 0.92]], H), hoop('gold', [0, -9.1, 0], 1.08, 0.36, 'y', { hard: true, h: 0.7 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? toneAt(SKIN, lit(q, 0.1, { base: 0.62 })) : q.tag === 'gold' ? gold(q) : abs(q.x) < 0.46 && q.z < 0 && wave(q.y, 0.6) < 0.4 ? BRASS[4] : speck(q.x, q.y, q.z, 0.02, 0.6, 7) || night(q, 0.08)),
});
/** A sleeve down to her knees, cut open before, that hangs from the elbow whichever way it points. */
export const SLEEVE = 19;
const HANGS = loft('robe', 'y', [[-SLEEVE - 1, 0, -2.6, 3.4, 2, 4.2], [-11, 0, -1.7, 3.1, 2.2, 3.7], [-4, 0, -0.5, 2.4, 2, 2.5], [0.6, 0, 0, 1.75, 1.8, 1.8], [1.8, 0, 0, 1.2, 1.3, 1.3]]);
const FOLDS = worked(HANGS, (a, b, c) => 0.26 * sin(atan2(a, c) * 6) * clamp01(-b / 7));
const sleeveEnd = (x, z) => -SLEEVE + 1.05 * max(0, z + 5.2) + 0.5 * abs(x);
const sleeve = () => ({
  K, box: [-4.4, 4.4, -SLEEVE - 0.6, 2.2, -7.6, 3.4], blend: 0.2, core: NIGHT[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(FOLDS.d(x, y, z) + 0.26) - 0.66, y - 1.4, sleeveEnd(x, z) - y, z > 0.4 && y < -1.4 ? 1 - abs(x) : -9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - sleeveEnd(q.x, q.z);
    if (inward(q)) return speck(q.x, q.y, q.z, 0.05, 0.62, 9) || NIGHT[vnoise(q.x * 0.5, q.y * 0.3, q.z * 0.5, 1415) > 0.5 ? 2 : 1];
    if (v < 0.8 || (q.z > 0.4 && q.y < -1.2 && abs(q.x) < 1.7)) return gold(q);
    return v < 1.4 ? NIGHT[0] : dyed(q, 0.16 + 0.8 * clamp01(-q.y / SLEEVE), atan2(q.x, q.z) * 3, 0.12 * sin(atan2(q.x, q.z) * 6) + 0.04);
  },
});
const handC = (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q) : toneAt(SKIN, lit(q, 0.1, { base: 0.62, fold: 0.34 })));
const handR = () => ({ K: 2.4, box: [-2.4, 2.4, -2.6, 2.2, -2.6, 2.6], blend: 0.5, core: SKIN[1], shapes: fist(1, 0.76), paint: handC });
/** The left is open. Its palm looks along +x, in to her. */
const handL = () => ({ K: 2.4, box: [-2.4, 2.4, -4.4, 2, -2.4, 2.6], blend: 0.5, core: SKIN[1], shapes: [...palm(-1, 0.82), hoop('gold', [0.1, -2.1, -0.3], 0.5, 0.2, 'y', H)], paint: handC });

const plainLeg = (rows) => () => () => ({ K: 1.4, box: [-2.8, 2.8, -14.4, 2.2, -2.8, 2.8], blend: 0.8, core: IVORY[0], shapes: [loft('robe', 'y', rows)], paint: (q) => (q.d > 0 ? 0 : toneAt(IVORY, lit(q))) });
const thigh = plainLeg([[-14, 0, 0, 1.4, 1.5, 1.5], [-6, 0, 0, 1.7, 1.8, 1.8], [1, 0, 0, 2, 2.1, 2.1]]);
const shin = plainLeg([[-13, 0, 0, 0.9, 1, 1], [-6, 0, 0, 1.2, 1.2, 1.5], [0.8, 0, 0, 1.4, 1.5, 1.4]]);
const foot = () => () => ({
  K: 2.1, box: [-2, 2, -2.9, 2, -2.6, 6.6], blend: 0.4, core: NIGHT[1],
  shapes: [path('slip', [[0, 0.8, -0.4], [0, -0.9, -0.3]], 1.05, 1.25), path('slip', [[0, -1.5, -1], [0, -1.5, 1.8], [0, -1.7, 4], [0, -1.3, 5.6]], 1.15, 0.4), ell('gold', [0, -1, 5.9], [0.42, 0.42, 0.42], H)].map((o) => cut(o, (x, y) => -2.79 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? BRASS[5] : q.y < -2.4 ? LACQUER[1] : q.y > 0.1 && q.z < 1.6 ? gold(q) : night(q, 0.2)),
});

/* ------------------------------------------------------------ what she carries ------------------------------------------------------------ */

/** Her crook, from the fist: the foot of it, the top, and where the lamp hangs from. */
export const CROOK = { foot: -30, top: 37, hook: [0, 31, 11.4] };
const crook = () => ({
  K: 2, box: [-3.4, 3.4, CROOK.foot - 0.6, CROOK.top + 2.4, -4, 13], blend: 0.3, core: LACQUER[0],
  shapes: [
    path('wood', [[0, CROOK.foot + 2, 0], [0, -4, 0], [0, 18, 0]], 0.8, 0.86, H), path('wood', [[0, 17, 0], [0, 27, -0.4], [0, 34, 1.4], [0, CROOK.top, 5.8], [0, 35.4, 10.2], [0, 32.2, 11.4]], 0.86, 0.46, H),
    path('gold', [[0, CROOK.foot + 3, 0], [0, CROOK.foot, 0]], 1, 0.42, H), ...[-18, -5.4, 5.4, 13, 24].map((y) => hoop('gold', [0, y, y > 20 ? -0.3 : 0], 0.78, 0.44, 'y', { hard: true, h: 0.8 })),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.06 - 0.09 * sin(y * 4), abs(y) - 4.8) },
    // A little moth at the bend of it, and a leaf of brass on each side below that.
    { tag: 'moth', hard: true, d: (x, y, z) => { const v = (y - 27.4) / 3; return max(MOTH(abs(x) / 3, v) * 3, abs(z + 1.5 - 0.1 * x * x) - 0.36); } }, ell('gem', [0, 27.4, -1.7], [0.5, 1.3, 0.5], H), hoop('gold', CROOK.hook, 0.72, 0.26, 'x', H), ell('gold', [0, 32.4, 11.4], [0.8, 0.8, 0.8], H),
    path('gold', [[0, 25.6, 0], [0, 28.4, 3.4], [0, 30.6, 6.8], [0, 33.4, 8.6]], 0.4, 0.26, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return LAMP[1];
    if (tag === 'moth') return stitched(x, y - 27.4, 3) === 2 ? LAMP[2] : gold(q, 0.1);
    if (tag === 'gold') return gold(q);
    if (tag === 'grip') return wave(y * 0.7 + atan2(x, z) / 6.28) < 0.34 ? BRASS[4] : toneAt(IVORY, lit(q, 0.1));
    return toneAt(LACQUER, lit(q, wave(atan2(x, z) * 0.32 + y * 0.05) < 0.16 ? 0.34 : 0.04));
  },
});

/** A lantern, hung from its ring at (0, 0, 0): eight panes under a roof like a little temple's, `r` across the flats. `asleep`: with a moth in it. */
const lantern = (r, asleep, fine) => {
  const [roof, high, foot] = [1.5 * r, 1.75 * r, 0.8 * r];
  const [a, b, c, d] = [-0.5 * r, -0.5 * r - roof, -0.5 * r - roof - high, -0.5 * r - roof - high - foot];
  const S = r > 2.6;
  const out = (y) => {
    if (y > a) return 0.16 * r;
    if (y > b) { const t = (a - y) / roof; return t < 0.16 ? r * 0.24 : t < 0.4 ? r * (0.2 + 0.5 * ((t - 0.16) / 0.24) ** 1.4) : t < 0.52 ? r * 0.46 : t < 0.93 ? r * (0.5 + 0.86 * ((t - 0.52) / 0.41) ** 1.3) : r * 1.36; }
    if (y > c) return r;
    const t = (c - y) / foot;
    return t < 0.24 ? r * 1.24 : t < 0.42 ? r * 0.9 : r * 0.9 * sqrt(max(0, 1 - ((t - 0.42) / 0.58) ** 2)) * 0.8;
  };
  const e = (x, z) => eight(x, z);
  return {
    K: fine, box: [-1.5 * r, 1.5 * r, d - 1.1 * r, 0.6 * r + 0.5, -1.5 * r, 1.5 * r], blend: 0.1, core: BRASS[1],
    shapes: [
      { tag: 'lamp', hard: true, d: (x, y, z) => max((e(x, z) - out(y)) * 0.6, y - a, d - y) }, hoop('gold', [0, -0.05 * r, 0], 0.36 * r + 0.1, max(0.24, 0.1 * r), 'x', H), ell('gold', [0, d - 0.2 * r, 0], [0.2 * r, 0.5 * r, 0.2 * r], H), ell('gold', [0, d - 0.8 * r, 0], [0.13 * r + 0.1, 0.24 * r, 0.13 * r + 0.1], H),
      ...(S ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const t = (i + 0.5) * PI / 4; return path('gold', [[sin(t) * 1.36 * r, b + 0.12 * r, cos(t) * 1.36 * r], [sin(t) * 1.52 * r, b + 0.46 * r, cos(t) * 1.52 * r]], 0.12 * r, 0.05 * r, H); }) : []),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'gold') return gold(q, 0.06);
      const t = atan2(x, z);
      const w = abs(wrap(t / (PI / 4) + 0.5, 1) - 0.5);
      if (y < b && y > c) {
        const v = (b - y) / high;
        if (w > 0.4 || v < 0.05 || v > 0.95) return gold(q, w > 0.4 ? 0.1 : -0.1);
        if (S && (abs(v - 0.24) < 0.035)) return gold(q);
        // The light in it is a little below the middle; and something has gone to sleep against the glass.
        const h = hypot((w / 0.4) * 0.7, (v - 0.62) * 1.7);
        if (asleep && floor(wrap(t / (PI / 4) + 0.5, 8)) % 2 === 0) {
          const s = w / 0.5;
          const k = (v - 0.36) / 0.5;
          if (k > 0 && k < 1 && s < 0.12 + 0.62 * sin(min(1, k * 1.02) * 2.1) ** 0.9) return s < 0.1 ? 0x101c48 : s > 0.56 * sin(k * 2.1) ? LAMP[3] : 0x1c3478;
          if (k > -0.24 && k <= 0 && abs(s + k * 1.2) < 0.1) return 0x1c3478;
        }
        return LAMP[h < 0.22 ? 0 : h < 0.45 ? 1 : h < 0.78 ? 2 : 3];
      }
      // Panes in the roof of it too, small ones.
      if (y > b && y < a - 0.4 * roof && y > a - 0.52 * roof && w < 0.3) return LAMP[2];
      return gold(q, y > b && w > 0.42 ? 0.16 : (S && y > b && wave(y, 1.1) < 0.34 ? -0.16 : 0));
    },
  };
};
export const LAMPS = { big: 4.3, brow: 1.25, girdle: 1.15 };
/** How far under its ring the light in a lantern `r` across is. */
export const lightOf = (r) => -(0.5 + 1.5 + 1.75 * 0.62) * r;
const lamp = () => lantern(LAMPS.big, true, 2);
const small = () => lantern(LAMPS.brow, false, 3.2);
/** A link of what they hang on, one unit long. */
const link = () => ({ K: 3, box: [-0.5, 0.5, -1.2, 0.2, -0.5, 0.5], blend: 0.1, core: BRASS[1], shapes: [path('gold', [[0, 0, 0], [0, -1, 0]], 0.26, 0.26, H), ell('gold', [0, -0.5, 0], [0.42, 0.34, 0.42], H)], paint: (q) => (q.d > 0 ? 0 : gold(q, 0.1)) });

/** Half of a moth made of light, its right side and its right wings: head to +z, its back up. */
const FLIT = outline([[0, 1.4], [2.4, 3.2], [5, 3.8], [5.8, 2.4], [4.6, 0.4], [3.4, -0.4], [3.8, -2.2], [2.8, -3.8], [1.4, -3], [0, -1.4]], 4);
const flit = () => ({
  K: 2.8, box: [-0.2, 6.4, -0.6, 1.4, -4.4, 5.4], blend: 0.1, core: LAMP[2],
  shapes: [{ tag: 'wing', hard: true, d: (x, y, z) => max(FLIT(x, z), abs(y) - 0.24) }, ell('body', [0, 0.25, 0], [0.62, 0.62, 2.5], H), path('horn', [[0.2, 0.3, 2.2], [0.8, 0.7, 3.6], [1.9, 0.9, 4.8]], 0.2, 0.18, H)],
  paint(q) {
    if (q.d > 0 || q.x < 0) return 0;
    const { x, z, tag } = q;
    if (tag !== 'wing') return wave(z, 0.9) < 0.3 ? 0xc0b48c : 0xfdf6e0;
    const e = -FLIT(x, z);
    if (hypot(x - 3.7, z - 2) < 0.55 || hypot(x - 2.5, z + 1.8) < 0.45) return 0x16285c;
    return LAMP[e < 0.42 ? 3 : e < 0.8 ? 0 : x < 1.6 ? 1 : 2];
  },
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, ruff, hips, skirts, head, hair, fall, circlet, handL, handR, sleeve, crook, lamp, small, link };
const TWINS = { wing: wing('fore'), hind: wing('hind'), feeler, tress, flit };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function maidenForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(TWINS)) list.push([`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], MAIDEN_U, list));
}
