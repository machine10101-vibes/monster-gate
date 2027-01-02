import { carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cloth, hide, lit, palm } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { GILT, HIDE, LEAD, PAPER, gilt, leather, printed, zig } from './foldPaint.js';

/**
 * A scribe who is all ink, in pieces (how he goes about it: src/entities/grand/mobs/inkscribe.js). There is a habit of brown wool, and a hood to it, and nobody is in them: the
 * hood is full to the brim, and a pair of round spectacles floats on the front of that. It has run down his chest and out of his sleeves, it has come up the hem of him from
 * the floor as it does up a wick, and what he writes with is the end of it. One unit is SCRIBE_U metres; +z is the way he faces.
 */
const { abs, atan2, floor, hypot, max, min, PI, sin } = Math;
export const SCRIBE_U = 0.036;
export const SCRIBE_BONES = { hip: 20, waist: 1.2, neck: [0, 12, 1.6], shoulder: [5, 10.4, 0.6], arm: 7.6, grip: 9, wrist: 8, leg: [2.4, 0, 0], thigh: 9.4, shin: 8.2, sole: 2.4 };
const H = { hard: true };
/** Wet, and in some quantity: blacker than it is on a page, and there is a shine on the top of it. */
const INK = [0x030408, 0x07080f, 0x0c0e18, 0x141826, 0x262c42, 0x5c668a];
const ink = (q, more = 0) => hide(INK, q, more - 0.06 + (q.ny > 0.75 ? 0.2 : 0));
const WOOL = [0x1a130c, 0x33271a, 0x4e3d2a, 0x6a553c, 0x877052, 0xa68f6c];
const both = (make) => [...make(-1), ...make(1)];
/** Wool, and how wet it is: `wet` from 0 to 1, black from there on, and a paler tide-mark where it has stopped. */
const wool = (q, more, wet) => (wet > 0.5 ? ink(q, 0.02) : wet > 0.36 ? WOOL[1] : wet > 0.24 ? toneAt(WOOL, lit(q, more - 0.12)) : cloth(WOOL, q, more));
const blot = (x, y, z, n = 1) => vnoise(x * 0.34 + n * 7, y * 0.26, z * 0.34, 761);

const TRUNK = loft('wool', 'y', [[-2.4, 0, 0.2, 5, 4.3, 4], [2, 0, 0.5, 4.9, 4.3, 4], [7, 0, 0.7, 5, 3.9, 4], [10.4, 0, 0.9, 4.2, 3, 3.3], [12.6, 0, 1.4, 2.5, 2.2, 2.4]]);
const pleat = (x, z, n) => sin(atan2(x, z) * n);
/** What has come over the edge of the hood, and how far it has got. */
const RUNS = [[-1.9, 4.6], [0.2, 0.2], [1.9, 6.4]];
const chest = () => ({
  K: 2.2, box: [-7.6, 7.6, -3.4, 14, -5.6, 7], blend: 0.6, core: WOOL[1],
  shapes: [
    { ...TRUNK, hard: true, d: (x, y, z) => TRUNK.d(x, y, z) - 0.24 * pleat(x, z, 8) * clamp01((8 - y) / 6) }, { tag: 'cord', hard: true, d: (x, y, z) => hypot(max(abs(TRUNK.d(x, y, z) - 0.4) - 0.2, 0), y + 0.8) - 0.55 },
    // The cape of the hood, on his shoulders.
    { tag: 'cape', hard: true, d: (x, y, z) => { const t = clamp01((13.4 - y) / 6); return max(abs(hypot(x / (2.6 + 4.1 * t), (z - 0.9) / (2.6 + 2.5 * t)) - 1) * 4.4 - 0.5, y - 13.2, 7.6 + 0.9 * pleat(x, z, 5) - y); } },
    ...RUNS.map(([x, y]) => path('run', [[x, 12.8, 5], [x * 1.15, 9.6, 5.9], [x * 1.1, y, 5.2]], 0.6, 0.42)), ...RUNS.map(([x, y]) => ell('run', [x * 1.1, y, 5.3], [0.72, 1.1, 0.7])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'run') return ink(q, 0.06);
    if (tag === 'cord') return toneAt(PAPER, lit(q, -0.1 + 0.16 * sin(atan2(x, z) * 22)));
    const near = z > 1 ? max(0, 1 - min(...RUNS.map(([a, b]) => hypot((x - a * 1.1) / 1.1, max(0, b - y) / 1.6)))) : 0;
    if (tag === 'cape' && y < 8.5 + 0.9 * pleat(x, z, 5)) return near > 0.2 ? INK[1] : WOOL[1];
    return wool(q, tag === 'cape' ? 0.06 : 0.12 * pleat(x, z, 8), near * 0.9 + 0.3 * blot(x, y, z));
  },
});
const hips = () => ({ K: 1.8, box: [-5.4, 5.4, -5, 3, -4.8, 5], blend: 0.6, core: WOOL[0], shapes: [ell('wool', [0, -0.6, 0], [4.5, 3.6, 4]), slab('well', [4.9, -2.2, 1.6], [1.2, 1.6, 1.2], 0.4, H), hoop('well', [4.9, -0.4, 1.6], 0.8, 0.35, 'y', H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'well' ? (q.y > -0.3 ? INK[1] : leather(q, 0.06)) : wool(q, 0, 0)) });

const HEM = -18.9;
const GOWN = loft('hem', 'y', [[-19, 0, 0.2, 8.4, 8.4, 9], [-12, 0, 0.1, 7, 6.9, 7], [-5, 0, 0, 5.7, 5.4, 5.2], [1.4, 0, 0.2, 4.8, 4.2, 4]]);
/** How far up it the ink has come, all the way round. */
const tide = (x, z) => HEM + 3.4 + 4.6 * vnoise(atan2(x, z) * 1.6 + 9, 1, 1, 763) + 2.2 * max(0, pleat(x, z, 9));
const skirts = () => ({
  K: 1.95, box: [-10, 10, HEM - 0.7, 1.8, -10.4, 10], blend: 0.2, core: WOOL[0],
  shapes: [{ tag: 'hem', hard: true, d: (x, y, z) => { const t = clamp01(-y / 18); return max(abs(GOWN.d(x, y, z) - 0.75 * pleat(x, z, 9) * t) - 0.46, HEM - 0.5 * pleat(x, z, 9) - y, y - 1.6); } }],
  paint(q) { if (q.d > 0) return 0; const { x, y, z } = q; if (GOWN.d(x, y, z) - 0.75 * pleat(x, z, 9) * clamp01(-y / 18) < -0.15) return INK[1]; return wool(q, 0.16 * pleat(x, z, 9), clamp01(0.5 + (tide(x, z) - y) * 0.16)); },
});

/* ------------------------------ nobody ------------------------------ */

const HOOD = (x, y, z) => hypot(x / 4.9, (y - 4.8 - 0.16 * max(0, -z)) / (5.5 + 0.16 * max(0, -z)), (z + 0.4) / 5) - 1;
/** The edge of it: where it stops in front, lower in the middle of the brow. */
const brim = (x, y) => 2.3 + 0.26 * max(0, y - 4.4) + 0.06 * (y - 4) - 0.05 * x * x;
/** Where his spectacles are, when they are on. */
export const SPECS = [0, 5.1, 3.4];
const head = () => ({
  K: 2.7, box: [-6.8, 6.8, -3.4, 15, -10.4, 7.4], blend: 0.6, core: INK[1],
  shapes: [
    { tag: 'hood', hard: true, d: (x, y, z) => max(abs(HOOD(x, y, z) * 4.8) - 0.52, z - brim(x, y)) }, path('peak', [[0, 9.4, -1.4], [0, 10.6, -4]], 2.6, 1.7), path('peak', [[0, 10.6, -4], [0.3, 10, -7], [0.7, 7.2, -8.6]], 1.7, 0.5), { tag: 'roll', hard: true, d: (x, y, z) => { const a = hypot(x / 4.35, (y - 4.9) / 4.95); return hypot((a - 1) * 4.5, z - brim(x, y) - 0.1) - 0.85; } }, path('hood', [[0, -2.8, -0.6], [0, 1.6, -0.8]], 2.7, 3.2),
    // It stands a little higher than the edge, as it will in a glass; and it is over, at the bottom.
    { tag: 'ink', d: (x, y, z) => max(HOOD(x, y, z) * 4.6 + 0.2, z - brim(x, y) + 1.5 - 0.9 * clamp01(1 - hypot(x / 4, (y - 4.6) / 4.6)) - 0.3 * clamp01((2 - y) / 2)) }, ...[[-1.8, -1.6], [0.2, -2.8], [1.8, -0.9]].map(([x, y]) => path('ink', [[x, 1.8, 1.4], [x, 0.4, 3.3], [x * 1.05, y, 3.9]], 0.6, 0.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ink') return hypot((x + 1.7) / 1, (y - 8.1) / 0.45) < 1 && z > 1 ? INK[5] : ink(q, q.ny > 0.3 ? 0.12 : -0.02);
    if (tag === 'roll') return y < 1.6 + 0.8 * sin(x * 2) ? ink(q) : toneAt(WOOL, lit(q, 0.2));
    if (tag === 'hood' && HOOD(x, y, z) < -0.02) return INK[1];
    return wool(q, 0.06 + 0.06 * sin(y * 1.7 + x), clamp01(0.5 - (y - 0.5) * 0.14 - (brim(x, y) - z) * 0.1) * 0.9 + 0.16 * blot(x, y, z, 2));
  },
});
/** Round ones, with a light in each that is not a reflection of anything. */
const specs = () => ({
  K: 3, box: [-5, 5, -2.4, 2.4, -4, 1.4], blend: 0.1, core: GILT[1],
  shapes: [...both((s) => [hoop('rim', [s * 2, 0, 0], 1.55, 0.34, 'z', H), slab('glass', [s * 2, 0, -0.1], [1.4, 1.4, 0.3], 1.2, H), path('arm', [[s * 3.6, 0.1, -0.1], [s * 4.5, 0.4, -3.4]], 0.28, 0.24, H)]), path('rim', [[-0.6, 0.3, 0], [0, 0.6, 0.15], [0.6, 0.3, 0]], 0.28, 0.28, H)],
  paint(q) { if (q.d > 0) return 0; if (q.tag !== 'glass') return gilt(q, 0.08); const u = abs(q.x) - 2; return hypot(u, q.y) > 1.5 ? GILT[2] : (q.x * 0.7 + q.y > 0.2 && q.x * 0.7 + q.y < 0.9 && q.x > 0) || (q.x > -2.9 && q.x * 0.7 + q.y > -1.9 && q.x * 0.7 + q.y < -1.2 && q.x < 0) ? 0xf4f8ff | GLOW : 0x9cc0ec | GLOW; },
});

/* ------------------------------ his sleeves, and what is in those ------------------------------ */

const arm = (s) => () => ({ K: 2, box: [-3.6, 3.6, -9.2, 2.8, -3.6, 3.6], blend: 0.5, core: WOOL[1], shapes: [loft('wool', 'y', [[-8.6, 0, 0, 2.1, 2.3, 2.4], [-4, 0, 0, 2.1, 2.3, 2.3], [0, s * 0.1, 0, 2.2, 2.4, 2.4], [1, 0, 0, 1.9, 2.1, 2.1]]), ell('wool', [0, 0.5, 0], [2.3, 2, 2.3])], paint: (q) => (q.d > 0 ? 0 : wool(q, 0.08 * sin(q.y * 1.9 + q.x), 0.24 * blot(q.x, q.y, q.z, 3))) });
const mouth = (x, z) => -7.4 - 2.6 * clamp01((-z + 0.5) / 4) - 0.5 * sin(atan2(x, z) * 4);
const fore = (s) => () => ({
  K: 2.1, box: [-4, 4, -11.4, 2.4, -6.2, 4], blend: 0.3, core: INK[0],
  shapes: [
    // Wide at the end, and longer behind; the ink comes out of it as an arm would.
    { tag: 'sleeve', hard: true, d: (x, y, z) => { const t = clamp01(-y / 8); return max(abs(hypot(x / (2.1 + 1.1 * t), (z + 1.1 * t) / (2.2 + 1.7 * t)) - 1) * 2.8 - 0.46, mouth(x, z) - y, y - 1.6); } }, path('ink', [[0, 0, 0], [0, -8.4, 0]], 1.5, 0.95), path('ink', [[0.2 * s, -7, -2.6], [0.2 * s, -10.2, -3.2]], 0.5, 0.62), ell('ink', [0.2 * s, -10.5, -3.2], [0.66, 0.85, 0.66]),
  ],
  paint(q) { if (q.d > 0) return 0; if (q.tag === 'ink') return ink(q); const e = q.y - mouth(q.x, q.z); return wool(q, 0.08, clamp01(0.8 - e * 0.2 + 0.3 * (blot(q.x, q.y, q.z, 4) - 0.5))); },
});
/** Long fingers, and a drop on the end of each. */
const hand = (s, grips) => () => ({
  K: 2.9, box: [-2.9, 2.9, -5.4, 2, -2.6, 2.8], blend: 0.4, core: INK[1],
  shapes: grips ? [path('ink', [[0, 1.4, 0], [0, 0, 0]], 0.9, 1.15), ...[-1, -0.35, 0.35, 1].map((z, i) => path('finger', [[0.95 * s, 0.3, z * 1.1], [0.4 * s, -1.5, z * 1.2], [-1 * s, -1.1, z * 1.1], [-1.2 * s, -0.2 - (i % 2) * 0.5, z]], 0.46, 0.34, H)), path('finger', [[0.3 * s, 0.6, 1.3], [-0.7 * s, 0.9, 1.5]], 0.5, 0.4, H)]
    : [...palm(s, 0.86), ...[-0.93, -0.31, 0.31, 0.92].map((z, i) => ell('drop', [-s * 0.55, -3.3 - (i % 2) * 0.7, z], [0.4, 0.8 + (i % 2) * 0.3, 0.4], H))],
  paint: (q) => (q.d > 0 ? 0 : ink(q, q.crease > 0.7 ? -0.1 : 0.08)),
});
const limb = (y1, r0, r1) => () => ({ K: 1.6, box: [-3, 3, y1 - 1.8, 2.4, -3, 3], blend: 0.3, core: INK[1], shapes: [path('ink', [[0, 0, 0], [0, y1, 0]], r0, r1)], paint: (q) => (q.d > 0 ? 0 : ink(q)) });
const foot = () => ({ K: 2, box: [-2.4, 2.4, -2.5, 2, -3, 5.6], blend: 0.5, core: INK[1], shapes: [ell('ink', [0, -1.2, 1], [1.7, 1.4, 3.4])].map((o) => ({ ...o, d: (x, y, z) => max(o.d(x, y, z), -2.36 - y) })), paint: (q) => (q.d > 0 ? 0 : ink(q)) });

/* ------------------------------ what he has with him ------------------------------ */

/** His board, as it hangs: by the middle of the edge that is against him; how far out it goes, and where on it the ink is, and the page. */
export const BOARD = { at: [0, 1.2, 4.9], out: 8.4, wide: 6.2, well: [4.4, 1.6, 6.6], page: [-1.2, 0.9, 4.2], tilt: 0.3 };
const board = () => ({
  K: 2.4, box: [-7.2, 7.2, -1.2, 3, -0.8, 9.4], blend: 0.2, core: HIDE[1],
  shapes: [
    slab('wood', [0, 0, 4.2], [BOARD.wide, 0.42, 4.3], 0.3, H), { tag: 'page', hard: true, d: (x, y, z) => max(abs(y - 0.66 - 0.5 * clamp01((z - 7) / 1.6) ** 2) - 0.34, abs(x + 1.2) - 4, abs(z - 4.3) - 3.9) },
    slab('page', [-1.2, 0.5, 4.3], [4.3, 0.3, 3.8], 0.1, H), slab('well', [BOARD.well[0], 0.9, BOARD.well[2]], [1.15, 1, 1.15], 0.4, H), hoop('well', [BOARD.well[0], 1.9, BOARD.well[2]], 0.75, 0.36, 'y', H), ell('ink', [BOARD.well[0], 1.6, BOARD.well[2]], [0.8, 0.4, 0.8], H), ell('ink', [3.6, 0.5, 3], [1.2, 0.3, 0.9], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ink') return ink(q, 0.1);
    if (tag === 'well') return gilt(q, -0.06);
    if (tag === 'page') {
      if (q.ny < 0.4) return PAPER[2];
      // What he has got down so far; he has ruled it first; and there is a capital.
      if (x < -3.1 && z < 2.6) return (floor(x * 2) + floor(z * 2)) % 2 ? 0x8c2a24 : GILT[3];
      if (abs(x + 1.2) < 3.3 && z > 1 && z < 6.6 && printed(x + 1.2, 9 - z, 91, 1.05, 3.2)) return INK[2];
      if (hypot(x - 1.4, z - 6.3) < 0.8) return INK[1];
      return toneAt(PAPER, 0.72 - 0.02 * z);
    }
    return q.crease > 0.5 ? HIDE[0] : toneAt(HIDE, lit(q, 0.06 + 0.1 * sin(z * 3 + sin(x * 0.7))));
  },
});
/** The strap that it hangs by. */
const strap = () => ({ K: 2.2, box: [-7, 7, -1, 13.4, -4, 9.4], blend: 0.1, core: HIDE[1], shapes: both((s) => [path('strap', [[s * 2.3, 12.6, 1], [s * 3.9, 9.4, 4.9], [s * 5.4, 3, 6.9], [s * 5.9, 0.6, 7.6]], 0.42, 0.42, H)]), paint: (q) => (q.d > 0 ? 0 : leather(q, 0.12)) });
/** As long as a sword, by where his fist is on it: and it is the other end of it that is a feather. */
export const QUILL = { nib: 16.6, tail: -21 };
const vane = (y) => { const t = clamp01((-3 - y) / 18); return t <= 0 ? 0 : 3.7 * sin(PI * min(1, t * 0.9 + 0.1)) ** 0.7; };
const bend = (y) => 0.013 * max(0, -y) ** 1.9 * 0.55;
const quill = () => ({
  K: 2.6, box: [-1.2, 1.2, QUILL.tail - 0.8, QUILL.nib + 0.8, -5.4, 9.4], blend: 0.1, core: PAPER[2],
  shapes: [
    { tag: 'shaft', hard: true, d: (x, y, z) => max(hypot(x, z - bend(y)) - 0.52 - 0.14 * clamp01(y / 8), QUILL.tail + 1 - y, y - 14) }, { tag: 'nib', hard: true, d: (x, y, z) => max(abs(x) - 0.5 * clamp01((QUILL.nib - y) / 3.4), abs(z + 0.1) - 0.68 * clamp01((QUILL.nib + 0.3 - y) / 3.4), 13 - y, y - QUILL.nib) },
    { tag: 'vane', hard: true, d: (x, y, z) => { const e = z - bend(y); const n = y * 0.5 + abs(e) * 0.5; const torn = vnoise(floor(n), 3, 1, 767) > 0.72 ? 1 : 0; return max(abs(x) - 0.34, abs(e) - vane(y) * (e > 0 ? 1.1 : 0.8) + torn * 0.9, QUILL.tail - y, y + 3); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    if (tag === 'nib' || y > 11.6) return ink(q, 0.1);
    if (tag === 'shaft') return toneAt(PAPER, lit(q, 0.06));
    const e = z - bend(y);
    const b = (y * 0.5 + abs(e) * 0.5) * 1.5;
    return y < -17 + 0.5 * sin(z * 3) ? INK[2] : b - floor(b) < 0.2 ? LEAD : toneAt(PAPER, 0.6 + 0.12 * zig(y * 0.3) + 0.03 * e);
  },
});
/** A gout of it, on its way: a round front, and it is drawn out behind. And what is left on the floor of him. */
const gout = () => ({ K: 2, box: [-4, 4, -4, 4, -12.6, 4.6], blend: 0.9, core: INK[1], shapes: [ell('ink', [0, 0, 0.6], [3, 3, 3.2]), path('ink', [[0, 0, -1], [0.3, 0.2, -5], [0, -0.3, -10]], 2.4, 0.5), ell('ink', [1.6, 1.3, -5.6], [0.8, 0.8, 1.3]), ell('ink', [-1.5, -0.9, -7.6], [0.7, 0.7, 1.2]), ell('ink', [0.2, 0.3, -12], [0.5, 0.5, 0.7])], paint: (q) => (q.d > 0 ? 0 : q.ny > 0.55 && q.nz > 0.1 && q.z > 0.6 ? INK[5] : q.ny > 0.3 ? INK[4] : q.ny < -0.5 ? INK[1] : INK[3]) });
const pool = () => ({ K: 1.5, box: [-15, 15, -0.3, 0.7, -15, 15], blend: 0.2, core: INK[1], shapes: [{ tag: 'pool', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(hypot(x, z) - 10.4 - 2.4 * sin(a * 3 + 1) - 1.4 * sin(a * 7), abs(y - 0.1) - 0.36); } }], paint: (q) => (q.d > 0 ? 0 : hypot(q.x + 3, q.z - 2) < 2.6 && abs(q.x + q.z * 0.4 + 2) < 0.6 ? INK[5] : vnoise(q.x * 0.2, q.z * 0.2, 1, 769) > 0.6 ? INK[2] : INK[1]) });

let form = null;
export const scribeForm = () => (form ||= joinForms([], SCRIBE_U, [
  ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['specs', () => carveForm(specs())],
  ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore(1)())], ['foreL', () => carveForm(fore(-1)())], ['handR', () => carveForm(hand(1, true)())], ['handL', () => carveForm(hand(-1, false)())],
  ['thighR', () => carveForm(limb(-9.2, 2, 1.6)()), { twin: 'thighL' }], ['shinR', () => carveForm(limb(-7.8, 1.6, 1.3)()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
  ['board', () => carveForm(board())], ['strap', () => carveForm(strap())], ['quill', () => carveForm(quill())], ['gout', () => carveForm(gout())], ['pool', () => carveForm(pool())],
]));
