import { carveForm, clamp01, ell, hoop, joinForms, lathe, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { boot, cloth, fist, foreArm, hide, lit, metal, shin, skinC as skinOf, thigh, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Quill Marrow, the Beekeeper, carved in pieces over the kit's man, and drawn out half as tall again as one. The temple's old keeper in his canvas coat, and the
 * coat will not close: his ribs are full of comb, and it is full of honey. On his back a frame, and on the frame a straw skep as big as a
 * barrel, with its lid off. A straw hat with a veil of wire, and a beard under that which is all bees. He has a honey dipper as long as he is, and
 * his smoker on a chain. One eye is his own. One unit is QUILL_U metres; +z is the way he faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math;
export const QUILL_U = 0.035;
export const QUILL_BONES = { hip: 26, waist: 1.5, neck: [0, 14.4, 1.6], shoulder: [6.4, 11.4, -0.3], arm: 9.4, grip: 10, wrist: 8.6, leg: [2.7, 0, 0], thigh: 12, shin: 11, sole: 3 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const CANVAS = [0x2e2517, 0x4c3f29, 0x6d5c3d, 0x8d7853, 0xab946a, 0xc6b088];
const LINING = [0x1d150d, 0x33261a, 0x4a3826, 0x634c34];
const STRAW = [0x46300f, 0x6a4a18, 0x8e6724, 0xb28635, 0xd0a44e];
const LEATHER = [0x190e09, 0x342013, 0x523220, 0x74492e, 0x966442];
const IRON = [0x16181c, 0x2c3036, 0x4a5058, 0x727a82, 0xa2aab0];
const TIN = [0x2a1710, 0x57301c, 0x87502c, 0xb47a44, 0xdcae74];
const SKIN = [0x35201a, 0x573729, 0x7d5642, 0xa07860, 0xbe9a80];
const WOOD = [0x1e130b, 0x37241a, 0x573a26, 0x7a5436, 0x9c7048];
const WAX = [0x5c3410, 0x86561c, 0xb07e30, 0xd4a852];
const BONE = [0x5a4a34, 0x8a7654, 0xb49e78, 0xd2c09a];
/** What is in the comb: it has its own light. */
const HONEY = [0xfff0b4, 0xffc64e, 0xf49a1c, 0xc4660c, 0x8a3e08].map((c) => c | GLOW);
const DARK = 0x120b06;

const H = { hard: true };
const K = 1.75;
const FINE = 2.3;
const wave = (v, n = 1) => abs(((((v * n) % 1) + 1) % 1) - 0.5) * 2;
const canvasC = (q, more = 0) => cloth(CANVAS, q, more, { base: 0.52, top: 0.2, front: 0.05, fold: 0.26 });
const strawC = (q, more = 0) => toneAt(STRAW, lit(q, more, { base: 0.5, top: 0.26, front: 0.06, fold: 0.4, mottle: 0.16, size: 1.2 }));
/** A coil of straw laid on the one below, bound across every so often. */
const coilC = (q, a, v, more = 0) => (v < 0.24 ? STRAW[0] : wave(a * 11 + floor(q.y / 2.3) * 0.5) < 0.2 ? LEATHER[3] : strawC(q, more + (wave(a * 40) - 0.5) * 0.16));
const inward = (q) => q.nx * q.x + q.nz * (q.z + 0.6) < -0.2 * hypot(q.x, q.z);
/** A cell of comb at (u, v): how far in from its wall that is, and which of them it is, 0 to 1. */
function cell(u, v, size) {
  const row = round(v / (size * 0.86));
  const c = round(u / size - (((row % 2) + 2) % 2) * 0.5) + (((row % 2) + 2) % 2) * 0.5;
  const [x, y] = [abs(u - c * size), abs(v - row * size * 0.86)];
  return { e: size * 0.5 - max(x, x * 0.5 + y * 0.866), id: vnoise(c * 7.3, row * 5.1, 0.5, 1111) };
}
/** Comb: wax round every cell; most of them full, some capped, and some with nobody in. */
function combC(u, v, size = 2.3, more = 0) {
  const c = cell(u, v, size);
  if (c.e < size * 0.13) return toneAt(WAX, 0.8 + more);
  if (c.id < 0.26) return DARK;
  if (c.id > 0.76) return toneAt(WAX, 0.52 + more);
  return HONEY[c.e > size * 0.36 ? 1 : c.id > 0.5 ? 2 : 3];
}
/** One of the old man's own: striped across, however it lies. */
const beeC = (q) => { const t = q.shape.along(q.x, q.y, q.z); return t > 0.84 ? DARK : wave(t, 2.6) < 0.46 ? DARK : 0xe29a1e; };
const bee = (p, d, r = 0.95, len = 2.3) => { const l = hypot(...d) || 1; return path('bee', [p, p.map((v, i) => v + (d[i] / l) * len)], r, r * 0.62, H); };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('coat', 'y', [[-2.6, 0, 0, 5.2, 3.9, 3.7], [1, 0, 0, 5, 3.9, 3.6], [5, 0, 0.1, 5.8, 4.6, 4.2], [9, 0, -0.1, 6.9, 4.8, 4.8], [11.6, 0, -0.5, 6.7, 4, 4.6], [13.4, 0, -0.2, 4.4, 3.2, 4], [14.6, 0, 0.4, 2.8, 2.6, 2.8]]);
const RIBS = loft('comb', 'y', [[-1.4, 0, 0, 3.6, 3, 2.6], [1.4, 0, 0.1, 4, 3.6, 2.8], [5, 0, 0.3, 4.8, 4.5, 3], [9, 0, 0.1, 5.4, 4.7, 3], [11.6, 0, -0.4, 4.4, 3.4, 3], [13, 0, 0, 2.4, 2, 2]]);
/** How far his coat is from closing, at `y`: it hangs from the collar, and the comb has pushed it apart. */
export const gapes = (y) => (y > 13 ? 1.6 : y > 11 ? 1.6 + (13 - y) * 0.9 : y > 0 ? 3.5 + 0.9 * sin(((y - 1) / 10) * PI) - 0.1 * (11 - y) : 2.6);
const RIB = [10.4, 7.9, 5.4, 2.9];
const chest = () => ({
  K, box: [-8.6, 8.6, -3.2, 17.4, -8.2, 8], blend: 0.5, shell: 0.3, core: LINING[1],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.2) - 0.75, y - 14.4, z > 0 ? gapes(y) - abs(x) : -9) },
    // His ribs, two by two, and what is between them.
    RIBS, ...RIB.flatMap((y, i) => [1, -1].map((s) => path('rib', [[s * 0.7, y - 0.4, 4.9 - 0.1 * i], [s * 2.6, y, 4.8 - 0.1 * i], [s * 4.7, y + 0.9, 3], [s * 5.4, y + 1.6, 0]], 0.55, 0.62, H))), path('rib', [[0, 11.6, 3.5], [0, 7, 5], [0, 3, 4.6]], 0.7, 0.5, H),
    // The edges of the coat turned back, and a collar he has up against the draught.
    pair(path('lapel', [[1.7, 13.4, 3.4], [3.6, 10, 4.9], [4.6, 5.6, 4.7], [3.4, 0, 4.2]], 0.95, 0.7, { hard: true, flat: 0.6 })),
    { tag: 'collar', hard: true, d: (x, y, z) => { const r = hypot(x, (z - 0.4) * 1.1); const R = 3.9 + (y - 13) * 0.32; return max(abs(r - R) - 0.6, 12.4 - y, y - 16 - 0.5 * clamp01(-z), z > 2 ? 2.4 - abs(x) : -9); } },
    // The frame hangs from these.
    pair({ ...path('strap', [[3.6, 0.4, -3.9], [5.4, 6, -4.6], [5.2, 12, -3.4], [4.9, 13.1, 0], [5, 11, 3.9], [5.6, 6, 4.3], [6.2, 2, 1.6], [5.6, 0.6, -2]], 0.95, 0.95, { hard: true, flat: 0.5 }) }),
    pair(slab('buckle', [5.15, 9.4, 4.9], [1.1, 0.9, 0.5], 0.2)),
    // It runs down him.
    path('honey', [[-2.4, 3.6, 5], [-2.7, 0.6, 4.7], [-2.8, -2.6, 4.6]], 0.75, 0.55, H), path('honey', [[1.6, 1.6, 4.6], [1.7, -1.4, 4.4]], 0.6, 0.7, H),
    bee([3.2, 8.6, 5.6], [-0.4, 1, 0.1]), bee([-4.2, 11.6, 4.6], [0.7, -0.6, 0.3]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bee') return beeC(q);
    if (tag === 'honey') return HONEY[q.nz > 0.6 ? 1 : 2];
    if (tag === 'rib') return toneAt(BONE, lit(q, 0.06, { base: 0.5, top: 0.4, fold: 0.5 }));
    if (tag === 'comb') return z < 1 ? DARK : combC(x + sin(y) * 0.1, y, 2.3);
    if (tag === 'strap') return hide(LEATHER, q, wave(y * 0.6) < 0.18 ? -0.2 : 0.02);
    if (tag === 'buckle') return abs(abs(x) - 5.15) < 0.5 && abs(y - 9.4) < 0.4 ? LEATHER[0] : metal(TIN, q, 0.1);
    if (tag === 'lapel') return canvasC(q, 0.2);
    if (tag === 'collar') return hypot(x, z - 0.4) * 1.02 < 3.9 + (y - 13) * 0.32 ? toneAt(LINING, lit(q, 0)) : canvasC(q, 0.12);
    if (inward(q)) return toneAt(LINING, lit(q, -0.1));
    // A seam down the back, and a patch where he was stung through.
    if (z < 0 && abs(x) < 0.3) return CANVAS[0];
    const [u, v] = [x + 4.2, y - 4.4];
    if (z > 0 && abs(u + v * 0.1) < 1.6 && abs(v) < 1.7) return max(abs(u + v * 0.1) - 1.6, abs(v) - 1.7) > -0.44 ? STRAW[3] : cloth([0x3c2a22, 0x5c4032, 0x7c5a46, 0x9c765c], q, 0);
    return canvasC(q);
  },
});

const hips = () => ({
  K, box: [-6.4, 6.4, -6, 2.4, -5.4, 5.6], blend: 0.8, core: LINING[0],
  shapes: [loft('cloth', 'y', [[-5.4, 0, 0, 4.8, 3.8, 4], [-1, 0, 0, 4.9, 3.8, 3.8], [2, 0, 0, 4.4, 3.2, 3.2]]), hoop('belt', [0, 0.4, 0], 4.5, 0.75, 'y', { sq: 0.8, h: 1.3, hard: true }), slab('buckle', [0, 0.4, 3.7], [1.3, 1.1, 0.5], 0.2), ...[[-3.4, -1.4, 3.2], [3.2, -1.6, 3.4]].map((p) => ell('jar', p, [1.25, 1.6, 1.25], H)), ...[[-3.4, 0.4, 3.2], [3.2, 0.2, 3.4]].map((p) => ell('lid', p, [1, 0.45, 1], H))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'belt') return hide(LEATHER, q, 0.04);
    if (q.tag === 'buckle') return metal(TIN, q, 0.1);
    if (q.tag === 'lid') return toneAt(WAX, lit(q, 0.1));
    // Two jars at his belt, for whoever is polite.
    if (q.tag === 'jar') return q.ny < -0.7 ? WAX[0] : HONEY[q.nx + q.nz > 0.9 ? 1 : 2];
    return cloth(LINING, q, 0.1);
  },
});

/** The skirts of his coat, open before and split behind. */
const HEM = -21.6;
const BELL = loft('coat', 'y', [[HEM - 1, 0, -0.4, 9.2, 7, 8], [-15, 0, -0.2, 7.6, 6, 6.6], [-8, 0, 0, 6.3, 5, 5.2], [-2, 0, 0, 5.3, 4.2, 4.2], [1, 0, 0, 4.9, 3.8, 3.8]]);
const FOLDS = 9;
const HUNG = worked(BELL, (x, y, z) => (0.6 * sin(atan2(x, z) * FOLDS + 0.6) + 0.2 * sin(atan2(x, z) * 4)) * clamp01(-y / 12));
const hemAt = (x, z) => { const a = atan2(x, z); return HEM + 1.3 * vnoise(a * 2.2, 1, 2, 1117) + 0.7 * wave(a, 5 / PI); };
const parts = (y) => 2.4 - y * 0.12;
/** Where it has run down and set: [round, from, to]. */
const RUNS = [[0.52, -1, -12.4], [0.86, -4, -9], [-0.6, -0.5, -9.4], [-0.95, -3, -14.6], [2.2, -1, -8], [-2.5, -2, -11]];
const ran = (a, y) => { for (const [w, up, low] of RUNS) { const t = clamp01((up - y) / (up - low)); const r = y < low ? 9 : hypot((a - w) * 6, 0) - 0.42 - 0.3 * t; if (y < up && r < 0) return true; } return false; };
const skirts = () => ({
  K: 1.65, box: [-10.8, 10.8, HEM - 0.4, 1.4, -10, 9], blend: 0.2, core: LINING[1],
  shapes: [{ tag: 'coat', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) + 0.3) - 0.78, y - 0.9, hemAt(x, z) - y, z > 0 ? parts(y) - abs(x) : -9, z < -3 && y < -8 ? 0.5 + (-8 - y) * 0.05 - abs(x + 0.3) : -9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = atan2(x, z);
    if (inward(q)) return toneAt(LINING, lit(q, -0.08));
    if (ran(a, y)) return HONEY[q.nx * x + q.nz * z > 0.94 * hypot(x, z) ? 1 : 2];
    const v = y - hemAt(x, z);
    if (v < 0.7) return LEATHER[3];
    if (abs(v - 2.1) < 0.34 && wave(a * 8) > 0.4) return CANVAS[0];
    return canvasC(q, 0.12 * sin(a * FOLDS + 0.6) + 0.04 - 0.3 * clamp01((-y - 15) / 8));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = [1.55, 4.5];
/** Where a beard of them hangs from, and how far down. */
const BEARD = loft('bees', 'y', [[-6.4, 0, 4.4, 0.7, 0.9, 0.9], [-4, 0, 3.7, 2, 1.7, 1.5], [-1.4, 0, 2.6, 3.1, 2.4, 2], [1, 0, 1.5, 3.4, 2.6, 2.2], [2.6, 0, 0.8, 3.3, 2, 2]]);
const HANGS = [[-2.7, 1.5, 3], [2.8, 1.3, 2.9], [-1.4, 0.4, 4.4], [1.2, 0.5, 4.5], [-3, -0.8, 3], [3, -1, 2.8], [0, -0.7, 5], [-1.8, -1.9, 4.4], [1.9, -2.1, 4.2], [0.2, -2.9, 5], [-1.3, -3.9, 4.8], [1.2, -4.2, 4.7], [0, -5.5, 5.1], [-3.4, 2.7, 1.4], [3.4, 2.5, 1.3], [-0.9, 1.7, 4.4], [1, 1.8, 4.3], [-2.4, -2.8, 3], [2.4, -3, 3]];
const head = () => ({
  K: 2.4, box: [-5, 5, -7.6, 10, -5.2, 7], blend: 0.6, core: SKIN[0],
  shapes: [
    ell('skin', [0, 5.6, -0.5], [3.3, 3.9, 3.8]), ell('skin', [0, 3.2, 0.7], [2.5, 2.9, 2.6]), path('skin', [[0, -2.6, -0.8], [0, 1, -0.4]], 2, 2.1),
    // All brow and nose; there is not much else left of him.
    path('brow', [[-2.3, 5.5, 2.3], [-0.9, 5.7, 3.3], [0.9, 5.7, 3.3], [2.3, 5.5, 2.3]], 0.66, 0.66), pair(ell('skin', [1.9, 3.5, 1.9], [0.9, 0.7, 0.9])),
    path('nose', [[0, 5.2, 3.2], [0, 4.2, 4.3], [0, 2.9, 5.1]], 0.55, 0.95), pair(ell('ear', [3.3, 4.2, -0.4], [0.55, 1.5, 1], H)),
    BEARD, ...HANGS.map(([x, y, z], i) => bee([x, y, z], [sin(i * 2.4) * 0.8, cos(i * 1.7) - 0.3, 0.3], 0.92, 1.7)),
    // Under his hat there is no more of him, only the top row.
    { tag: 'comb', hard: true, d: (x, y, z) => max(hypot(x / 3.5, (z + 0.5) / 4) * 3.7 - 3.7, abs(y - 8.4) - 0.8 - 0.3 * vnoise(x, z, 1, 1121)) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bee') return beeC(q);
    if (tag === 'bees') return vnoise(x * 1.6, y * 1.6, z * 1.6, 1123) > 0.56 ? 0x9a6212 : DARK;
    if (tag === 'comb') return q.ny > 0.5 ? combC(x, z, 1.7, 0.1) : toneAt(WAX, lit(q, -0.1));
    if (tag === 'brow') return toneAt([0x6a6458, 0x958d7c, 0xbab2a0], lit(q, 0.1));
    if (tag === 'skin' && z > 1.6) {
      const r = hypot(abs(x) - EYE[0], (y - EYE[1]) * 1.2);
      // One eye is his; and in the other somebody has moved in.
      if (x > 0 && r < 0.8) return r < 0.34 ? 0x10202a : 0xc8dce0 | GLOW;
      if (x < 0 && r < 0.95) return r < 0.6 ? HONEY[1] : WAX[1];
      if (r < 1.4) return SKIN[0];
      if (abs(x) > 1.6 && y < 3.2) return skinOf(SKIN, q, -0.24);
      if (y > 6.3 && wave(y * 0.8 + 0.06 * x * x) < 0.26) return SKIN[1];
    }
    if (y < 7 && y > 2.4 && z < 0.6 && abs(x) > 2 && tag !== 'ear') return wave(atan2(x, z) * 4) < 0.5 ? 0xaaa290 : 0x7c7566;
    return skinOf(SKIN, q, tag === 'nose' ? 0.12 : 0);
  },
});
/** His hat, by the middle of its brim: the brim droops, and the veil hangs from it down to his shoulders. */
export const HAT_AT = [0, 7.9, -0.2];
export const HAT = { brim: 10.6, crown: 5.4, veil: 11.6 };
const droop = (r, a) => -0.035 * max(0, r - 4) ** 1.9 + 0.5 * sin(a * 2 + 0.8) * clamp01((r - 5) / 5);
const WIRES = 14;
const veilR = (y) => 5.7 + 0.1 * -y - 0.02 * max(0, -y - 7) ** 2;
const brim = () => ({
  K: 2, box: [-11.4, 11.4, -2.4, 5.8, -11.4, 11.4], blend: 0.1, core: STRAW[0],
  shapes: [
    { tag: 'brim', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = hypot(x, z); return max(abs(y - droop(r, a)) - 0.55, r - HAT.brim - 0.5 * vnoise(a * 5, 1, 0, 1127), 3.6 - r, 1.3 - hypot(r * sin(a - 2.3), r * cos(a - 2.3) - 8.4)); } },
    less(ell('crown', [0, 0.4, 0], [5.3, 4.9, 5.5], H), ell('in', [0, -0.6, 0], [4.4, 4.6, 4.6], H)), hoop('band', [0, 1.2, 0], 5.3, 0.6, 'y', { h: 1.7, hard: true }),
    bee([6.4, 0.4, 5.2], [0.6, 0.1, -0.8], 1, 2.4), bee([-3.4, 4.2, 2.6], [0.5, 0.5, -0.4], 1, 2.4), bee([-7.4, 0, -2], [0.2, 0, 1], 1, 2.4),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'bee') return beeC(q);
    if (tag === 'band') return abs(y - 1.2) < 0.3 ? STRAW[4] : hide(LEATHER, q, 0);
    if (tag === 'crown' && inward(q) && y < 3.6 && hypot(x, z) < 4.6) return STRAW[0];
    const r = tag === 'brim' ? hypot(x, z) : 11 - y * 1.1;
    if (wave(r, 0.62) < 0.2) return STRAW[0];
    return strawC(q, (wave(a * 13 + floor(r * 0.62) * 0.5) < 0.42 ? -0.2 : 0.08) + (tag === 'brim' && q.ny < 0 ? -0.3 : 0));
  },
});
/** Wire, so that it stands off his face; and a canvas edge to it, so that it hangs. */
const veil = () => ({
  K: 2, box: [-7.6, 7.6, -HAT.veil - 0.8, 0, -7.6, 7.6], blend: 0.1, core: IRON[0],
  shapes: [
    { tag: 'wire', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = hypot(x, z); const w = min(abs((((a / (2 * PI)) * WIRES + 40.5) % 1) - 0.5) * ((2 * PI) / WIRES) * r, abs((((-y / 2.7) + 9.5) % 1) - 0.5) * 2.7); return max(abs(r - veilR(y)) - 0.28, w - 0.25, y + 0.6, -HAT.veil + 0.4 - y); } },
    { tag: 'edge', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - veilR(y)) - 0.55, abs(y + HAT.veil - 0.6) - 0.8) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wire' ? IRON[q.ny > 0.4 ? 3 : 2] : canvasC(q, wave(atan2(q.x, q.z) * 6) < 0.3 ? -0.2 : 0.06)),
});

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-4, 4, -10.8, 3.6, -4, 4], blend: 0.8, shell: 0.2, core: LINING[0],
  shapes: [worked(loft('coat', 'y', [[-10, 0, 0, 2.1, 2.2, 2.2], [-6, 0, 0, 2.3, 2.4, 2.4], [-2, s * 0.2, 0, 2.7, 2.7, 2.7], [1, s * 0.1, 0, 2.6, 2.6, 2.6], [2.6, 0, 0, 1.5, 1.7, 1.7]]), (x, y, z) => 0.22 * sin(atan2(x, z) * 3 + y * 0.9))],
  paint(q) {
    if (q.d > 0) return 0;
    // The one shoulder is let in with leather, for what he carries on it.
    const e = q.y - 0.4 + 0.5 * abs(q.z);
    return s > 0 && e > -1.6 ? (e < -1.1 ? STRAW[3] : hide(LEATHER, q, 0.04)) : canvasC(q, 0.04);
  },
});
/** Gauntlets to the elbow, tied where they end. */
const fore = () => () => ({
  K, box: [-4, 4, -10, 2.6, -4, 4], blend: 0.5, shell: 0.2, core: LINING[0],
  shapes: [...foreArm('coat', 0.92), loft('glove', 'y', [[-8.6, 0, 0, 1.5, 1.6, 1.6], [-5.6, 0, 0, 2, 2.1, 2], [-2.8, 0, 0.1, 2.7, 2.8, 2.7], [-1.4, 0, 0.1, 3.1, 3.2, 3.1]], H), hoop('tie', [0, -3.4, 0.05], 2.6, 0.45, 'y', H), hoop('tie', [0, -7.6, 0], 1.7, 0.4, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tie' ? STRAW[3] : q.tag === 'glove' ? (q.y > -1.9 ? LEATHER[4] : hide(LEATHER, q, 0.14)) : canvasC(q)),
});
const hand = (s) => () => ({ K: FINE, box: [-2.8, 2.8, -3, 2.6, -2.9, 2.9], blend: 0.5, core: LEATHER[0], shapes: fist(s, 0.94), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? hide(LEATHER, q, 0.22) : hide(LEATHER, q, 0.1)) });
const thighs = (s) => () => ({
  K: 1.6, box: [-4, 4, -13.4, 2.6, -4, 4.2], blend: 0.8, core: LINING[0], shapes: thigh('cloth', s, 0.94),
  paint: (q) => (q.d > 0 ? 0 : cloth(LINING, q, 0.16)),
});
const shins = () => () => ({
  K: 1.7, box: [-3.4, 3.4, -12, 2.4, -3.6, 3.6], blend: 0.6, shell: 0.2, core: LINING[0],
  shapes: [...shin('cloth', 0.98).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.96, z) })), hoop('tie', [0, -4.4, -0.1], 2, 0.42, 'y', H), hoop('tie', [0, -8, -0.1], 1.7, 0.4, 'y', H)],
  // Canvas tied down over them. He learned about that early.
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tie' ? LEATHER[2] : q.y < -2.4 ? canvasC(q, -0.06 + (wave(q.y * 0.5) - 0.5) * 0.12) : cloth(LINING, q, 0.16)),
});
const feet = (s) => () => ({ K, box: [-3.2, 3.2, -3, 2.4, -3.2, 6], blend: 0.5, core: LEATHER[0], shapes: boot(s, { toe: 5, wide: 1.06 }), paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LEATHER[0] : hide(LEATHER, q, q.z > 3.4 ? 0.14 : 0.02)) });

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** The skep, from the middle of the board it stands on: how high it is, where it is open, and its door, which looks out behind. */
export const SKEP_AT = [0, 1.2, -11.6];
export const SKEP = { top: 17.2, mouth: 3.4, door: [0, 4.6, -7.4] };
const COIL = 2.3;
const DOME = lathe('straw', [0, SKEP.top, 0], [[0, 3.6], [1.4, 5], [4, 6.8], [8, 7.7], [13, 7.9], [17, 7.5]], 'y', H);
const skep = () => ({
  K: 1.6, box: [-9.6, 9.6, -5.6, SKEP.top + 1.4, -9.6, 9.6], blend: 0.1, core: STRAW[0],
  shapes: [
    { tag: 'straw', hard: true, d: (x, y, z) => { const d = DOME.d(x, y, z) - 0.55 * Math.sqrt(max(0, 1 - (2 * (((y / COIL) % 1 + 1) % 1) - 1) ** 2)) + 0.4; return max(d, (y > SKEP.top - 3 ? SKEP.mouth - hypot(x, z) : -9), z < 0 ? 2.1 - hypot(x - SKEP.door[0], max(0, y - SKEP.door[1]) + (y < SKEP.door[1] - 2.6 ? 9 : 0)) : -9); } },
    // It is full to the top.
    ell('honey', [0, SKEP.top - 2.2, 0], [SKEP.mouth + 0.6, 1.5, SKEP.mouth + 0.6], H), ell('in', [0, 5, -5.6], [2.8, 3.4, 1.4], H),
    path('honey', [[2.6, SKEP.top + 0.2, 2.4], [4.6, SKEP.top - 1.6, 4], [5.6, SKEP.top - 6, 5.2]], 1, 0.6, H), path('honey', [[-3.4, SKEP.top + 0.1, -0.6], [-6, SKEP.top - 2.4, -1], [-7.6, SKEP.top - 8.6, -1.4]], 1, 0.65, H), path('honey', [[0.8, 2.6, -8], [0.9, -1.4, -8.8], [0.7, -4.6, -8.8]], 0.95, 0.55, H),
    // The board, and the frame that he has on his back.
    slab('wood', [0, -0.6, 0], [8.4, 0.7, 8.4], 0.3), pair(path('wood', [[5.4, -4.6, 6.9], [5.4, 16.4, 7.4]], 0.75, 0.75, H)), path('wood', [[-6.4, 13.4, 7.4], [6.4, 13.4, 7.4]], 0.65, 0.65, H), path('wood', [[-6.4, -3.2, 7], [6.4, -3.2, 7]], 0.65, 0.65, H), hoop('rope', [0, 9.2, 0], 8.4, 0.5, 'y', H),
    // Comb that has grown out under it.
    ...[[-4, -3, -3, 0.2], [0.4, -3.4, -2.4, -0.1], [4.6, -2.8, -3.4, 0.1]].map(([x, y, z, r]) => slab('comb', [x, y + 0.4, z], [0.9, 2.2, 3.4], 0.6, { rot: [0, r, 0] })),
    bee([3.4, 11, 7.6], [0.3, 1, 0], 1, 2.4), bee([-5.6, 6.4, -6], [0.6, 0.8, -0.3], 1, 2.4), bee([6.6, 7, -4.8], [-0.4, 0.9, 0.1], 1, 2.4), bee([-1.2, 9.6, -8.5], [0.8, 0.5, 0], 1, 2.4),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'bee') return beeC(q);
    if (tag === 'honey') return HONEY[y > SKEP.top - 1.6 && hypot(x, z) < SKEP.mouth ? (vnoise(x, z, 0, 1131) > 0.5 ? 0 : 1) : q.ny > 0.2 ? 1 : 2];
    if (tag === 'in') return HONEY[3];
    if (tag === 'comb') return combC(z, y, 1.9);
    if (tag === 'rope') return LEATHER[3];
    if (tag === 'wood') return toneAt(WOOD, lit(q, wave(x * 0.3 + y * 0.5, 1) < 0.2 ? -0.24 : 0));
    // Round the door, bound in red so that they know it.
    if (z < 0 && hypot(x, max(0, y - SKEP.door[1])) < 3) return 0x8a3a20;
    return coilC(q, a / (2 * PI), wave(y / COIL + 0.5), 0.02);
  },
});

/** The dipper, from his fist: its foot, and the head of it. */
export const DIPPER = { foot: -26.6, low: -27.2, neck: 12, top: 23.6, wide: 3.9 };
const DISCS = [[13.4, 3], [15.4, 3.7], [17.4, 3.9], [19.4, 3.8], [21.2, 3.2], [22.7, 2.2]];
const dipper = () => ({
  K: 1.9, box: [-5, 5, DIPPER.foot - 0.6, DIPPER.top + 1, -5, 5], blend: 0.2, core: WOOD[0],
  shapes: [
    worked(path('wood', [[0, DIPPER.foot, 0], [0.4, -16, 0.2], [-0.2, -6, -0.1], [0, 4, 0], [0, 13, 0]], 0.95, 1.05, H), (x, y, z) => 0.14 * sin(atan2(x, z) * 3 + y * 0.6)),
    ...DISCS.map(([y, r]) => ell('disc', [0, y, 0], [r, 0.78, r], H)), ell('honey', [0, 18, 0], [2.7, 5.6, 2.7], H), ell('wood', [0, 23.2, 0], [1.2, 0.9, 1.2], H),
    path('honey', [[2.6, 14.6, 1.6], [3.1, 11.6, 1.9], [3, 8.4, 1.8]], 0.8, 0.45, H), path('honey', [[-2.4, 13.6, -1.8], [-2.5, 10.8, -1.9]], 0.7, 0.5, H), path('honey', [[0.6, 13, 2.9], [0.7, 10.6, 3]], 0.6, 0.6, H),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.4 - 0.1 * sin(y * 5), abs(y) - 3.6) }, hoop('tin', [0.1, 11.6, 0], 1.1, 0.5, 'y', { h: 1.7, hard: true }), hoop('tin', [0, DIPPER.foot + 1, 0], 0.95, 0.5, 'y', { h: 1.8, hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'honey') return HONEY[q.ny > 0.3 ? 0 : hypot(q.x, q.z) > 2.2 ? 1 : 2];
    if (q.tag === 'grip') return hide(LEATHER, q, wave(q.y * 0.8 + atan2(q.x, q.z) / 6.28) < 0.3 ? -0.2 : 0.14);
    if (q.tag === 'tin') return metal(TIN, q, 0.06);
    return toneAt(WOOD, lit(q, (q.tag === 'disc' ? 0.12 : 0) + (wave(atan2(q.x, q.z) * 0.5 + q.y * 0.05) < 0.2 ? -0.24 : 0)));
  },
});

/** His smoker, from the ring it hangs by: a tin with a fire in it, a spout, and the bellows on its back. */
export const SMOKER = { mid: -6, low: -10.6, spout: [0, -2.4, 4.6] };
const smoker = () => ({
  K: 2.1, box: [-3.8, 3.8, SMOKER.low - 0.4, 0.8, -6.4, 6.2], blend: 0.1, core: TIN[0],
  shapes: [
    lathe('tin', [0, -3.6, 0], [[0, 2.7], [0.6, 3], [6.4, 3], [7, 2.7]], 'y', H), lathe('lid', [0, -1.2, 0.2], [[0, 0.7], [1.4, 1.8], [2.6, 3.1]], 'y', H), path('spout', [[0, -2.2, 1], [0, -2, 3], [0, -2.5, 5.2]], 1.4, 0.85, H),
    hoop('ring', [0, -0.5, 0], 0.8, 0.32, 'x', H), slab('bellows', [0, -6.6, -4.2], [2.2, 2.9, 1.1], 0.5, { rot: [0.16, 0, 0], hard: true }), slab('board', [0, -6.4, -5.5], [2.4, 3.2, 0.4], 0.2, { rot: [0.24, 0, 0] }), hoop('band', [0, -5, 0], 3, 0.35, 'y', H), hoop('band', [0, -9.6, 0], 3, 0.35, 'y', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spout' && z > 4.7) return HONEY[3];
    // There are holes in it, and you can see that it is lit.
    if (tag === 'tin' && z > -1.6 && abs(y + 7.3) < 1.3 && hypot(((atan2(x, z) * 3.4 + 60.7) % 2.1) - 1.05, y + 7.3) < 0.62) return HONEY[2];
    if (tag === 'bellows') return hide(LEATHER, q, wave(z * 0.9) < 0.4 ? -0.16 : 0.16);
    if (tag === 'board') return toneAt(WOOD, lit(q, 0.1));
    if (tag === 'ring' || tag === 'band') return metal(IRON, q, 0.1);
    return metal(TIN, q, y < -8 ? -0.18 : 0);
  },
});
const link = () => ({ K: FINE, box: [-0.9, 0.9, -1.5, 1.5, -0.7, 0.7], blend: 0.1, core: IRON[0], shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => hypot(hypot(x, max(0, abs(y) - 0.65)) - 0.5, z) - 0.32 }], paint: (q) => (q.d > 0 ? 0 : metal(IRON, q, 0.12)) });
export const LINK = 1.75;

/** One of the bees, its head along +z. */
const onebee = () => ({
  K: 2.4, box: [-2.4, 2.4, -1.1, 2, -2.2, 1.8], blend: 0.1, core: DARK,
  shapes: [
    { ...path('body', [[0, 0, 0.6], [0, -0.1, -1.7]], 0.95, 0.4, H) }, ell('head', [0, 0, 1.2], [0.62, 0.62, 0.55], H),
    pair({ tag: 'wing', hard: true, d: (x, y, z) => max(abs(y - 0.7 - 0.36 * x) - 0.22, hypot((x - 1.2) / 1.1, (z + 0.5) / 0.75) * 0.75 - 0.75) }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wing' ? 0xcfc4a8 : q.tag === 'head' ? DARK : wave(q.shape.along(q.x, q.y, q.z), 2.2) < 0.44 ? DARK : 0xffb028 | GLOW),
});
/** Honey in the air, and a piece of the comb that comes up out of the floor, by its foot: six cells, each of its own height; one is shut, and there is nobody in another. */
const glob = () => ({ K: 2, box: [-3.4, 3.4, -3.2, 3.2, -4.6, 3.4], blend: 0.8, core: HONEY[2] & 0xffffff, shapes: [ell('honey', [0, 0, 0.4], [2.7, 2.5, 2.7]), path('honey', [[0, 0, 0], [0.3, 0.3, -2.4], [-0.2, 0, -4.2]], 1.5, 0.4)], paint: (q) => (q.d > 0 ? 0 : HONEY[q.ny > 0.45 ? 0 : q.ny > -0.3 ? 1 : 2]) });
export const CELL = 9;
const cellar = () => {
  const A = 2.7;
  const hex = (x, z) => max(abs(x), abs(x) * 0.5 + abs(z) * 0.866);
  // Where each stands, how high it is, and how full.
  const each = [[0, 0, 1, 1], [2, 0, 0.7, 1], [1, 1.732, 0.84, 0], [-1, 1.732, 0.56, 1], [-2, 0, 0.78, 2], [-1, -1.732, 0.62, 1]].map(([x, z, h, full]) => ({ x: x * A, z: z * A, h: h * CELL, full }));
  const in_ = (c, x, z) => hex(x - c.x, z - c.z);
  const wax = (x, y, z) => min(...each.map((c) => max(in_(c, x, z) - A - 0.2, y - c.h - (c.full === 2 ? 0.7 - 0.26 * in_(c, x, z) : 0), -y, c.full === 2 ? -9 : min(A - 0.9 - in_(c, x, z), y - c.h + 2.6))));
  const most = (x, z) => each.reduce((a, c) => (in_(c, x, z) < in_(a, x, z) ? c : a));
  return {
    K: 1.7, box: [-8.4, 8.4, -0.2, CELL + 1, -8, 8.2], blend: 0.1, core: WAX[0],
    shapes: [{ tag: 'wax', hard: true, d: wax }, { tag: 'honey', hard: true, d: (x, y, z) => { const c = most(x, z); return c.full === 1 ? max(in_(c, x, z) - A + 0.6, y - c.h + 0.9, c.h - 2.8 - y) : 9; } },
      path('honey', [[2.2, CELL - 0.2, -2.2], [2.9, CELL - 3, -2.9], [3, CELL - 5.4, -3]], 0.8, 0.5, H), path('honey', [[7.2, 6, 1.8], [8, 3.6, 2], [8, 1.6, 2]], 0.8, 0.5, H)],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'honey') return HONEY[q.ny > 0.5 ? 0 : 1];
      const c = most(q.x, q.z);
      const wall = in_(c, q.x, q.z);
      // Down in one with nobody in it.
      if (c.full === 0 && wall < A - 0.7 && q.y < c.h - 0.6) return WAX[0];
      return toneAt(WAX, lit(q, (wall > A - 0.9 && q.ny > 0.5 ? 0.34 : 0.06) - 0.5 * clamp01((3.4 - q.y) / 3.4) - (c.full === 2 && q.ny > 0.3 ? 0.1 : 0)));
    },
  };
};

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, hat: brim, veil, skep, dipper, smoker, link, bee: onebee, glob, cell: cellar };
const SIDES = { arm, fore, hand, thigh: thighs, shin: shins, foot: feet };
let form = null;
export function quillForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], QUILL_U, list));
}
