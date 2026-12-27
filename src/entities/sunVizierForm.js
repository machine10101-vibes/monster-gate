import { hash3 } from '../engine/voxel.js';
import { clamp01, ell, hoop, less, links, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit } from './manForm.js';
import { AMBER, BLUE, CLOTH, EMBER, KOHL, LAMP, NOON, PITCH, RED, STONE, TEAL, beadsC, joinTomb, letter, mod, pitchC } from './tombForm.js';

/**
 * Horemkhu, the Sun-Vizier, carved in pieces of the stuff of src/entities/tombForm.js: a falcon's head on a tall man in white linen,
 * the sun on his brow with its rays shut up behind it, a gold staff in one hand and in the other the scale he weighed them all on,
 * with the feather still in one pan and the last heart in the other. The gold down his back is his own: two wings, folded.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const VIZIER_BONES = {
  hip: 24.4, waist: 1.6, neck: [0, 14, 0.2], shoulder: [6.3, 11.6, -0.1], arm: 10, grip: 10.4, wrist: 10.4, leg: [2.5, 0, 0], thigh: 11.4, shin: 10.8, sole: 2.2,
};

/** His gold is new, and a deeper colour than what has lain on the others. */
const LEAF = [0x4a2806, 0x80500c, 0xb67a14, 0xdc9e24, 0xf4c038, 0xfde48c];
const goldC = (q, more = 0) => (q.d > 0 ? 0 : toneAt(LEAF, lit(q, more - 0.06, { base: 0.5, top: 0.34, front: 0.1, fold: 0.4, mottle: 0.12, size: 1.4 })));
/** Feathers: brown over the crown, cream at the throat; and a falcon's bill, slate to the tip of it. */
const PLUME = [0x24160e, 0x3e2818, 0x604024, 0x865e36, 0xb0884e, 0xd6b47a];
const CREAM = [0x8a6e48, 0xb6986a, 0xdac090, 0xf2e2ba, 0xfdf5dc];
const BILL = [0x16181f, 0x2a2e38, 0x474d5a, 0x6d7480, 0x99a0aa];
const LINEN = [0x76684c, 0xa3936e, 0xccbc94, 0xe9ddbc, 0xfaf3de, 0xfffcf0];
/** White linen ironed into pleats: `u` counts them round him. */
const pleatC = (q, u, more = 0) => { const f = mod(u, 1); return q.d > 0.34 ? 0 : toneAt(LINEN, clamp01(lit(q, more + 0.2, { mottle: 0.05, fold: 0.5 }) - (f < 0.22 ? 0.34 : 0.1 * (1 - f)))); };
/** Black resin, with a good deal of the gold still on it: he was a rich man. */
const skinC = (q, more = 0) => pitchC(q, more, 0.46);

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const TRUNK = loft('robe', 'y', [
  [-2.8, 0, 0, 3.5, 2.4, 2.4], [0, 0, 0.1, 3.3, 2.3, 2.2], [3.4, 0, 0.2, 3.9, 2.8, 2.6], [7.2, 0, 0.3, 5.1, 3.5, 3.3], [10.4, 0, 0, 5.6, 3.3, 3.5], [12.4, 0, -0.1, 4.3, 2.6, 2.9], [14, 0, 0, 2, 1.9, 2],
]);
/** How far (x, y, z) is from his ribs, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => TRUNK.d(x, y, z) - 1.1;
const YOKE = loft('collar', 'y', [[6.6, 0, 0.7, 5.9, 4.5, 4], [9.4, 0, 0.3, 6.7, 4.4, 4.3], [11.6, 0, 0, 6.2, 3.8, 4], [13.4, 0, 0, 3.7, 3, 3.1], [14.6, 0, 0, 2.6, 2.4, 2.5]]);
/** How far down the collar comes, at `x` across him. */
const hem = (x, z) => (z > 0 ? 7 : 8.4) + 0.075 * x * x;
/** Across his breast from his left shoulder: where one side of the robe lies over the other. */
const lap = (x, y) => y - 5.4 + x * 0.95;
const PECT = [0, 5.2, 4.3];
const chest = () => ({
  K: 2.35, box: [-7.6, 7.6, -3.2, 15.2, -6, 7.2], blend: 0.7, shell: 0.34, core: LINEN[0],
  shapes: [
    { ...TRUNK, d: (x, y, z) => TRUNK.d(x, y, z) - (lap(x, y) > 0 ? 0.42 : 0) },
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(YOKE.d(x, y, z)) - 0.42, hem(x, z) - y, y - 14.4) },
    // Hung on his breast: the sun between two wings.
    ell('stone', PECT, [1.15, 1.15, 0.8], { hard: true }), hoop('band', [PECT[0], PECT[1], PECT[2] - 0.2], 1.4, 0.34, 'z'),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => path('wing', [[s * 1.2, PECT[1] - 0.2 - i * 0.62, PECT[2] - 0.2], [s * (2.6 - i * 0.1), PECT[1] + 0.5 - i * 0.7, PECT[2] - 0.5], [s * (4.2 - i * 0.7), PECT[1] + 0.9 - i * 0.95, PECT[2] - 1.5]], 0.46, 0.3, { hard: true }))),
    // Where his wings go in.
    pair(ell('root', [2.6, 8.4, -3.2], [1.8, 2.4, 1.5])),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'robe') {
      if (y > 12.6) return skinC(q);
      const l = lap(x, y);
      if (z > 0 && l > 0 && l < 1.15) return q.d > 0 ? 0 : l < 0.4 || l > 0.85 ? LEAF[4] : BLUE[2];
      return pleatC(q, l > 0 || z < 0 ? (x * 0.95 + y) * 0.62 : (y - x * 0.95) * 0.62);
    }
    if (q.d > 0) return 0;
    if (tag === 'collar') {
      if (y > 13.5) return goldC(q, 0.1);
      const r = clamp01(1 - (y - hem(x, z)) / max(0.1, 13.5 - hem(x, z)));
      return beadsC(r, atan2(x, z), q.ny * 0.18 + q.nz * 0.06 - 0.02, 5);
    }
    if (tag === 'stone') return toneAt(RED, 0.55 + q.ny * 0.3 + q.nz * 0.2);
    if (tag === 'wing') return mod(q.shape.along(x, y, z) * 4, 1) < 0.4 ? TEAL[2] : goldC(q, 0.12);
    return goldC(q, tag === 'root' ? -0.06 : 0.1);
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const EYE = [2.05, 4.65, 2.3];
/** How far (ax, y, z) is from the middle of what that eye looks at. */
const gaze = (ax, y, z) => { const [u, v, w] = [ax - EYE[0], y - EYE[1], z - EYE[2]]; const k = u * 0.72 + v * 0.06 + w * 0.69; return hypot(u - k * 0.72, v - k * 0.06, w - k * 0.69); };
/** A short wig, that ends above the shoulders, so that he can turn his head as far round as he likes: and he can, very far. */
const WIG = loft('wig', 'y', [[-1.7, 0, -0.5, 4.9, 4.3, 4.3], [1.4, 0, -0.5, 4.9, 4.3, 4.4], [4.6, 0, -0.4, 4.5, 4.2, 4.2], [6.8, 0, -0.3, 3.5, 3.4, 3.3], [7.9, 0, -0.2, 2, 2, 2]]);
/** The front of it, cut back on a slant from his brow to his jaw. */
const cutBack = (y) => (y > 6 ? 9 : 0.9 - 0.34 * abs(y - 4.4));
const head = () => ({
  K: 2.75, box: [-5.6, 5.6, -3.8, 12.4, -5.6, 7.8], blend: 0.8, shell: 0, core: PLUME[0],
  shapes: [
    path('plume', [[0, -3.4, -0.2], [0, 1.6, 0.2]], 2.3, 2.3), ell('plume', [0, 4.5, 0.4], [3.05, 3, 3.3]), pair(ell('plume', [1.6, 3, 1.7], [1.5, 1.7, 1.7])),
    // The ridge over its eyes is what makes a falcon look as it does.
    pair(path('brow', [[0.7, 5.6, 3.3], [2.1, 6, 2.6], [3.1, 5.5, 1]], 0.62, 0.42)),
    pair(ell('eye', EYE, [1.08, 1.08, 1.08], { hard: true })),
    path('bill', [[0, 4.3, 3], [0, 4.2, 4.8], [0, 3.3, 6.1], [0, 1.9, 6.4]], 1.35, 0.26, { hard: true }), pair(ell('bill', [0.62, 2.9, 4.7], [0.36, 0.5, 0.6])),
    { tag: 'wig', hard: true, d: (x, y, z) => max(abs(WIG.d(x, y, z)) - 0.55 - 0.16 * (1 - mod(y * 0.72 + 0.2, 1)), z - cutBack(y), -1.7 - 0.1 * abs(x) - y) },
    hoop('band', [0, 6.6, -0.3], 3.55, 0.5, 'y', { h: 1.3 }),
    // The little crown the sun stands in, and the cobra that guards it.
    loft('crown', 'y', [[7.2, 0, -0.2, 2.2, 2.2, 2.2], [8.4, 0, -0.2, 2.1, 2.1, 2.1], [9.4, 0, -0.2, 2.6, 2.4, 2.4]], { hard: true }),
    path('snake', [[0, 6.7, 3], [0, 7.6, 4.1], [0, 9, 3.5], [0, 10.4, 3.2], [0, 11, 4]], 0.62, 0.42, { hard: true }), ell('hood', [0, 9.4, 3.4], [1.15, 1.35, 0.42], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const ax = abs(x);
    if (tag === 'eye') { const e = gaze(ax, y, z); return e < 0.3 ? KOHL : e < 0.64 ? LAMP : e < 0.86 ? AMBER : KOHL; }
    if (tag === 'wig') {
      // Row over row of little locks, blue, each with a gold tip.
      const row = floor(y * 0.72 + 0.2);
      const f = mod(y * 0.72 + 0.2, 1);
      const a = atan2(x, z + 0.4) * 5.4 + (row % 2) * 0.5;
      if (f < 0.24) return mod(a, 1) < 0.72 ? LEAF[4] : LEAF[1];
      return mod(a, 1) < 0.18 ? BLUE[0] : toneAt(BLUE, lit(q, 0.04 + 0.2 * f, { mottle: 0.08 }));
    }
    if (tag === 'band' || tag === 'crown') return tag === 'band' && abs(y - 6.6) < 0.3 && mod(atan2(x, z) * 5, 2) < 1 ? RED[2] : tag === 'crown' && y > 7.7 && y < 8.8 && mod(atan2(x, z) * 3.2, 1) < 0.5 ? TEAL[2] : goldC(q, 0.08);
    if (tag === 'snake' || tag === 'hood') return tag === 'hood' && ax < 0.7 && z > 3.5 ? (mod(y, 0.9) < 0.45 ? RED[2] : BLUE[2]) : goldC(q, 0.14);
    if (tag === 'bill') { if (z < 4.2) return y > 4.6 && ax > 0.4 && ax < 0.9 && z > 3.7 ? KOHL : toneAt(LEAF, 0.62 + q.ny * 0.2); return toneAt(BILL, 0.76 - 0.6 * clamp01((z - 4.2) / 2.2 + (3 - y) * 0.24) + q.ny * 0.24); }
    if (tag === 'brow') return y > 5.4 ? PLUME[1] : LEAF[3];
    // The mark of a falcon under its eye, that they painted on their dead: a stroke down, and one that curls away behind.
    if (ax > 1 && z > -1.5) {
      const u = z - 2;
      if (gaze(ax, y, z) < 1.24) return KOHL;
      if (y < 4.4 && y > 1.1 && abs(u - 0.5 + (4.4 - y) * 0.2) < 0.4 + 0.06 * (4.4 - y)) return PLUME[0];
      if (y < 4.2 && y > 2 && abs(u + 0.2 + (4.2 - y) * 0.85) < 0.3) return PLUME[0];
      if (u < -0.6 && abs(y - 4.7 + u * 0.05) < 0.3) return PLUME[0];
    }
    // Small feathers, one over the other.
    const f = mod(y * 1.05 + 0.3 * cos(atan2(x, z) * 16), 1);
    const pale = y < 4 - 0.1 * ax && z > -1;
    const n = (hash3(floor(atan2(x, z) * 5), floor(y * 1.05), 0, 801) - 0.5) * 0.16;
    if (pale) return y < 1.4 && f < 0.26 && hash3(floor(atan2(x, z) * 7), floor(y * 1.05), 0, 802) > 0.4 ? PLUME[2] : toneAt(CREAM, lit(q, 0.16 + n));
    return f < 0.2 ? PLUME[1] : toneAt(PLUME, lit(q, n));
  },
});
/** The under half of its bill. */
export const JAW_AT = [0, 2.6, 2.2];
const jaw = () => ({
  K: 2.9, box: [-1.6, 1.6, -1.2, 0.9, -0.9, 3.6], blend: 0.3, core: BILL[0],
  shapes: [path('bill', [[0, -0.1, -0.4], [0, -0.3, 1.8], [0, 0, 3]], 0.95, 0.42)],
  paint: (q) => (q.d > 0 ? 0 : q.ny > 0.7 ? RED[1] : q.z < 1 ? CREAM[2] : toneAt(BILL, 0.6 + q.ny * 0.2 - 0.1 * q.z)),
});

/** The sun, standing in its crown; and its rays, that fold in behind it, about its middle. */
export const SUN_AT = [0, 9.2, -0.2];
export const SUN_R = 5.5;
export const SUN_MID = [0, 6.1, 0];
const disc = () => ({
  K: 2.3, box: [-6.8, 6.8, -0.8, 12.6, -1.6, 1.6], blend: 0.1, core: LEAF[1],
  shapes: [ell('sun', SUN_MID, [SUN_R, SUN_R, 1], { hard: true }), hoop('rim', SUN_MID, SUN_R + 0.1, 0.62, 'z'), path('foot', [[0, -0.6, 0], [0, 0.9, 0]], 1.1, 0.7, { hard: true })],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'sun') return goldC(q, 0.12);
    const r = hypot(q.x, q.y - SUN_MID[1]);
    const a = atan2(q.x, q.y - SUN_MID[1]);
    const w = r + 0.42 * cos(a * 12);
    return w < 2 ? NOON : w < 3.7 ? LAMP : r < 4.7 ? AMBER : EMBER;
  },
});
const RAYS = 16;
const rays = () => ({
  K: 2, box: [-11.4, 11.4, -11.4, 11.4, -0.9, 0.9], blend: 0.1, core: LEAF[1],
  shapes: Array.from({ length: RAYS }, (_, i) => { const a = (i / RAYS) * PI * 2; const L = i % 2 ? 8.6 : 11; const p = (r, side = 0) => [sin(a) * r + cos(a) * side, cos(a) * r - sin(a) * side, 0]; return path(i % 2 ? 'short' : 'long', [p(3.6), p(6.8, i % 2 ? 0 : 0.34), p(L)], 0.78, 0.16, { hard: true, flat: 0.6 }); }),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'long' ? (hypot(q.x, q.y) > 9.4 ? LAMP : goldC(q, 0.16)) : toneAt(RED, lit(q, 0.1))),
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const PELVIS = loft('robe', 'y', [[-3.4, 0, 0, 3, 2.4, 2.4], [-1, 0, 0, 3.8, 2.8, 2.8], [1.6, 0, 0, 3.6, 2.5, 2.5], [2.8, 0, 0, 3.4, 2.4, 2.4]]);
const hips = () => ({
  K: 2.2, box: [-5.2, 5.2, -4, 3.4, -4.6, 5.4], blend: 0.4, core: LINEN[0],
  shapes: [PELVIS, { tag: 'belt', hard: true, d: (x, y, z) => max(abs(PELVIS.d(x, y, z) - 0.6) - 0.6, abs(y - 0.9 + 0.09 * z) - 1.3) }, ell('beetle', [0, 0.5, 4], [1.2, 1.5, 0.8], { hard: true }), pair(path('beetle', [[1, 1.4, 4], [2, 2, 3.9], [2.2, 2.8, 3.8]], 0.26, 0.2, { hard: true })), pair(path('beetle', [[1, -0.4, 4], [2, -0.9, 3.9], [2.1, -1.7, 3.8]], 0.26, 0.2, { hard: true }))],
  paint(q) {
    if (q.tag === 'robe') return pleatC(q, atan2(q.x, q.z) * 5);
    if (q.d > 0) return 0;
    if (q.tag === 'beetle') return abs(q.x) < 0.2 || abs(q.y - 1) < 0.18 || abs(q.x) > 1.25 ? LEAF[4] : toneAt(BLUE, 0.6 + q.ny * 0.24 + q.nz * 0.1);
    const v = q.y - 0.9 + 0.09 * q.z;
    return abs(v) > 0.8 ? goldC(q, 0.12) : mod(atan2(q.x, q.z) * 4.5, 1) < 0.5 ? RED[2] : LEAF[3];
  },
});
/** To his ankles, in pleats; open before, over it, a coat of blue; and the apron of his office, with what he did cut into it. */
const BELL = loft('robe', 'y', [[-22.4, 0, -0.3, 6.6, 5.6, 6.4], [-14, 0, -0.1, 5.7, 4.8, 5.3], [-6, 0, 0, 4.9, 4.1, 4.3], [-1.4, 0, 0, 4.3, 3.4, 3.5], [1, 0, 0, 3.7, 2.8, 2.9]]);
const PLEATS = 40;
const APRON = { top: -0.8, low: -17.4, wide: (y) => 1.7 - 0.1 * y };
/** How far round from the front the coat is open, `y` down it. */
const opens = (y) => 0.78 - 0.012 * y;
/** The scale, small, in gold on blue: (x, y) from the middle of its beam. */
const weighing = (x, y) => (abs(y) < 0.34 && abs(x) < 2.1) || (abs(x) < 0.3 && y < 1.2 && y > -4.6) || (abs(abs(x) - 1.9) < 0.26 && y < 0 && y > -2.4) || (abs(abs(x) - 1.9) < 0.86 && abs(y + 2.6) < 0.34) || (abs(x) < 1.1 && abs(y + 4.7) < 0.34);
const skirts = () => ({
  K: 1.9, box: [-8.6, 8.6, -23, 1.4, -8.4, 8.2], blend: 0.1, core: LINEN[0],
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.24 * cos(atan2(x, z) * PLEATS)) - 0.42, y - 0.6, -22.1 - y) },
    { tag: 'coat', hard: true, d: (x, y, z) => { const a = abs(atan2(x, z)); return max(abs(BELL.d(x, y, z) - 1.05) - 0.44, y - 0.4, -18.6 + 1.6 * (a / PI) - y, (opens(y) - a) * 4); } },
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 1.15) - 0.5, abs(x) - APRON.wide(y), y - APRON.top, APRON.low + 0.5 * abs(x) - y, -z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'apron') {
      const edge = min(APRON.wide(y) - abs(x), y - APRON.low - 0.5 * abs(x));
      if (edge < 0.62) return LEAF[4];
      if (edge < 1.15) return mod(y * 0.8 + x * 0.8, 1) < 0.5 ? RED[2] : TEAL[2];
      return weighing(x, y + 7.6) || (y > -5 && y < -1.8 && letter(x * 1.4, y * 1.3 + 1, 5)) ? LEAF[4] : toneAt(BLUE, lit(q, -0.12, { mottle: 0.1 }));
    }
    const a = atan2(x, z);
    if (tag === 'coat') {
      const edge = min(y + 18.6 - 1.6 * (abs(a) / PI), (abs(a) - opens(y)) * 6);
      if (edge < 0.7) return LEAF[4];
      if (edge < 1.3) return RED[2];
      // Stars, as on the ceiling of the hall.
      const [u, v] = [mod(a * 6 + floor(y / 3.1) * 0.5, 1) - 0.5, mod(y, 3.1) - 1.55];
      return hypot(u * 2.6, v) < 0.5 ? LEAF[4] : toneAt(BLUE, lit(q, -0.06 + 0.1 * cos(a * 14)));
    }
    if (y < -20.4) return y < -21.5 ? LEAF[3] : BLUE[2];
    return pleatC({ ...q, d: min(q.d, 0) }, (a * PLEATS) / (2 * PI) + 0.5, 0.04);
  },
});

const thigh = (s) => ({
  K: 1.6, box: [-3.2, 3.2, -12.4, 2.4, -3.2, 3.4], blend: 1, core: PITCH[1],
  shapes: [loft('skin', 'y', [[-11.6, 0, 0.2, 1.4, 1.5, 1.4], [-6, s * 0.1, 0.2, 1.8, 2, 1.9], [-2, 0, 0.1, 2.1, 2.3, 2.3], [1, 0, 0, 1.3, 1.5, 1.6]])],
  paint: (q) => skinC(q),
});
const shin = (s) => ({
  K: 1.8, box: [-2.8, 2.8, -12, 2, -3.2, 3], blend: 0.8, core: PITCH[1],
  shapes: [loft('skin', 'y', [[-11.2, 0, 0, 1.05, 1.1, 1.1], [-7.4, 0, 0, 1.2, 1.25, 1.5], [-3.4, 0, 0, 1.6, 1.5, 2], [0.4, 0, 0.2, 1.45, 1.6, 1.45]]), hoop('band', [0, -9.4, 0], 1.3, 0.56, 'y', { h: 1.6 })],
  paint: (q) => (q.tag === 'band' ? (q.d > 0 ? 0 : abs(q.y + 9.4) < 0.45 && mod(atan2(q.x, q.z) * 3 + s, 2) < 1 ? BLUE[2] : goldC(q, 0.08)) : skinC(q)),
});
/** Gold sandals, turned up at the toe. */
const foot = (s) => ({
  K: 1.95, box: [-2.6, 2.6, -2.4, 2, -2.6, 6.2], blend: 0.6, core: PITCH[1],
  shapes: [
    path('skin', [[0, 0.4, -0.2], [0, -0.8, 0.8]], 1.05, 1.2), path('skin', [[0, -0.9, -0.8], [s * 0.1, -0.9, 1.4], [s * 0.15, -1.2, 3.2]], 1.1, 1.05), ...[-0.9, -0.3, 0.3, 0.85].map((x) => ell('toe', [x + s * 0.1, -1.4, 4.3 - 0.3 * abs(x)], [0.36, 0.36, 0.6], { hard: true })),
    slab('sole', [s * 0.1, -1.95, 1.5], [1.6, 0.26, 3.5], 0.4), path('sole', [[s * 0.1, -1.9, 4.6], [s * 0.1, -1.2, 5.6], [s * 0.1, -0.4, 5.3]], 0.42, 0.26, { hard: true }), path('strap', [[-1.3, -1.6, 1.6], [0, 0.1, 2.2], [1.3, -1.6, 1.6]], 0.4, 0.4, { hard: true }),
  ].map((o) => cut(o, (x, y) => -2.21 - y)),
  paint: (q) => (q.tag === 'toe' ? (q.d > 0 ? 0 : LEAF[4]) : q.tag === 'sole' || q.tag === 'strap' ? goldC(q, 0.06) : skinC(q)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

/** A sleeve that opens like a bell to the elbow, pleated as the rest. */
const SLEEVE = (s) => loft('sleeve', 'y', [[-9.4, s * 0.5, -0.3, 3.1, 2.7, 3.2], [-6, s * 0.3, -0.1, 2.6, 2.4, 2.6], [-2, s * 0.1, 0, 2.3, 2.3, 2.3], [0.6, 0, 0, 2.2, 2.2, 2.2], [2, 0, 0, 1.2, 1.2, 1.2]]);
const arm = (s) => {
  const L = SLEEVE(s);
  return {
    K: 2.1, box: [-4.4, 4.4, -11.2, 2.8, -4.4, 3.8], blend: 0.4, core: LINEN[0],
    shapes: [loft('skin', 'y', [[-10.8, 0, 0, 1.2, 1.3, 1.3], [-6, 0, 0, 1.35, 1.45, 1.45], [0, 0, 0, 1.4, 1.5, 1.5]]), less({ ...L, hard: true, d: (x, y, z) => max(L.d(x, y, z) - 0.2 * cos(atan2(x, z) * 16), -9 - 0.5 * z * 0.3 - y) }, cut({ ...L, d: (x, y, z) => L.d(x, y, z) + 0.75 }, (x, y) => y + 4))],
    paint(q) {
      if (q.tag === 'skin') return skinC(q);
      if (q.d > 0) return 0;
      if (q.y < -8.1 - 0.15 * q.z) return LEAF[4];
      if (q.y < -7.5 - 0.15 * q.z) return BLUE[2];
      return pleatC(q, (atan2(q.x, q.z) * 16) / (2 * PI) + 0.5, 0.04);
    },
  };
};
const fore = (s) => ({
  K: 2.2, box: [-2.6, 2.6, -11, 2, -2.6, 2.6], blend: 0.5, core: PITCH[1],
  shapes: [loft('skin', 'y', [[-10.2, 0, 0, 0.95, 1, 1], [-6, 0, 0, 1.2, 1.3, 1.3], [-2.4, 0, 0, 1.5, 1.6, 1.6], [0.6, 0, 0, 1.3, 1.4, 1.4]]), { ...loft('cuff', 'y', [[-9.2, 0, 0, 1.45, 1.5, 1.5], [-6, 0, 0, 1.6, 1.7, 1.7], [-4.4, 0, 0, 1.95, 2, 2]]), hard: true }],
  paint(q) {
    if (q.tag !== 'cuff') return skinC(q);
    if (q.d > 0) return 0;
    const f = -q.y - 4.4;
    if (f < 0.6 || f > 4.2) return goldC(q, 0.12);
    return mod(atan2(q.x, q.z) * 2.6 + s * 0.2, 1) < 0.16 ? LEAF[4] : [BLUE, TEAL, RED, BLUE][min(3, floor((f - 0.6) / 0.9))][2];
  },
});
const hand = (s) => ({
  K: 2.5, box: [-2.4, 2.4, -4.8, 2.2, -2.6, 2.8], blend: 0.5, core: PITCH[1],
  shapes: fist(s, 0.96),
  paint: (q) => (q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.55 ? goldC(q, 0.16) : pitchC(q, 0.06, 0.3)),
});

/* ------------------------------------------------------------ his wings ------------------------------------------------------------ */

/** A long feather, from its root down; the short ones that cover the roots; and the arm they stand in. As long as each is made. */
export const QUILL = 25;
export const COVERT = 10;
export const PINION = 10;
const vane = (tag, L, w, t = 0.3) => ({ tag, hard: true, d: (x, y, z) => { const f = clamp01(-y / L); const wide = w * Math.sqrt(min(1, f * 5 + 0.25)) * Math.sqrt(max(0, 1 - max(0, (f - 0.84) / 0.16) ** 2)); return max(abs(z + 0.05 * w * (x / w) ** 2) - t, abs(x) - wide, y, -L - y); } });
const quill = () => ({
  K: 1.6, box: [-2.4, 2.4, -QUILL - 0.6, 0.8, -1.1, 1.1], blend: 0.1, core: LEAF[1],
  shapes: [vane('vane', QUILL, 1.75, 0.4)],
  paint(q) {
    if (q.d > 0) return 0;
    const f = -q.y / QUILL;
    const ax = abs(q.x);
    if (ax < 0.38) return LEAF[5];
    if (f > 0.92) return PITCH[1];
    // Barred, as a falcon's are, in blue on the gold.
    const bar = mod(-q.y + ax * 0.9, 4.4) / 4.4;
    if (bar < 0.26) return BLUE[f > 0.5 ? 1 : 2];
    return ax > 1.4 ? LEAF[1] : toneAt(LEAF, 0.44 + 0.34 * bar + q.nz * 0.05);
  },
});
const covert = () => ({
  K: 1.9, box: [-2, 2, -COVERT - 0.4, 0.8, -1, 1], blend: 0.1, core: BLUE[0],
  shapes: [vane('vane', COVERT, 1.55, 0.36)],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.34 ? LEAF[4] : -q.y > COVERT - 1.5 ? LEAF[3] : -q.y > COVERT - 2.9 ? TEAL[2] : toneAt(BLUE, 0.5 + 0.22 * mod(-q.y + abs(q.x), 1.6))),
});
const pinion = () => ({
  K: 1.6, box: [-2, 2, -PINION - 1.4, 1.6, -1.8, 1.8], blend: 0.4, core: LEAF[0],
  shapes: [path('scale', [[0, 0, 0], [0, -PINION, 0]], 1.35, 1.15)],
  paint(q) {
    if (q.d > 0) return 0;
    const row = floor(q.y / 1.5);
    const f = mod(q.y / 1.5, 1);
    return f < 0.24 ? LEAF[0] : mod(atan2(q.x, q.z) * 1.6 + (row % 2) * 0.5, 1) < 0.16 ? LEAF[1] : goldC(q, 0.1 + 0.16 * f);
  },
});

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** The staff, along y from the middle of his fist: where its foot is, and the sun at its head. */
export const STAFF = { foot: -26.4, sun: 25 };
const staff = () => ({
  K: 2.1, box: [-6.8, 6.8, -27.4, 29.6, -2.2, 2.2], blend: 0.3, core: LEAF[1],
  shapes: [
    path('rod', [[0, -24, 0], [0, 19, 0]], 0.66, 0.72), ...[-1, 1].map((s) => path('rod', [[0, -23.6, 0], [s * 0.7, -24.8, 0], [s * 0.8, -26.4, 0]], 0.5, 0.42, { hard: true })),
    ...[-13, -5, 5, 13].map((y) => hoop('ring', [0, y, 0], 0.85, 0.42, 'y', { h: 1.8 })),
    // A lotus, and out of it two wings and the ring that the sun is in.
    loft('lotus', 'y', [[16.4, 0, 0, 0.7, 0.7, 0.7], [18.6, 0, 0, 1.2, 1.2, 1.2], [20.6, 0, 0, 2, 1.8, 1.8]], { hard: true }),
    hoop('loop', [0, STAFF.sun, 0], 3.5, 0.56, 'z'), path('loop', [[0, 20, 0], [0, 21.8, 0]], 0.8, 0.6, { hard: true }),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => path('wing', [[s * 0.8, 20.6 - i * 0.9, 0], [s * (3.4 - i * 0.3), 21.6 - i * 1.3, 0], [s * (6 - i * 1.1), 22.4 - i * 2.2, 0]], 0.56, 0.3, { hard: true }))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'rod' && abs(q.y) < 4) return mod(q.y / 1.1 + atan2(q.x, q.z) / (2 * PI), 1) < 0.26 ? CLOTH[1] : CLOTH[4];
    if (q.tag === 'ring') return abs(mod(q.y, 8) - 5 + (q.y < 0 ? 2 : 0)) < 0.1 ? RED[2] : toneAt(BLUE, 0.6 + q.ny * 0.3);
    if (q.tag === 'lotus') return mod(atan2(q.x, q.z) * 2.5, 1) < 0.5 && q.y > 17.2 ? (q.y > 20 ? LEAF[4] : TEAL[2]) : goldC(q, 0.1);
    if (q.tag === 'wing') return mod(q.shape.along(q.x, q.y, q.z) * 5, 1) < 0.4 ? BLUE[2] : goldC(q, 0.12);
    return goldC(q, 0.08);
  },
});
/** The sun at the head of it, about its own middle. */
const gem = () => ({
  K: 2.1, box: [-2.8, 2.8, -2.8, 2.8, -2, 2], blend: 0.1, core: LAMP,
  shapes: [ell('sun', [0, 0, 0], [2.4, 2.4, 1.5], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) + 0.3 * cos(atan2(q.x, q.y) * 8) < 1.4 ? NOON : LAMP),
});

/** The scale. The beam about its middle, with who sits on it; what it hangs by, from his fist; and a pan, from the hook it hangs on. */
export const SCALE = { hang: 4.4, arm: 6.4, pan: 8.6, dish: 3 };
const beam = () => ({
  K: 2.6, box: [-7.6, 6.6, -1.8, 4, -1.4, 1.6], blend: 0.3, core: LEAF[1],
  shapes: [
    path('beam', [[-SCALE.arm, 0.1, 0], [-3.8, 0.6, 0], [0, 0, 0], [3.8, 0.6, 0], [SCALE.arm, 0.1, 0]], 0.52, 0.52, { hard: true }), pair(ell('knob', [SCALE.arm, 0.1, 0], [0.62, 0.62, 0.62], { hard: true })), pair(path('knob', [[SCALE.arm, 0, 0], [SCALE.arm, -0.9, 0]], 0.26, 0.26, { hard: true })),
    path('needle', [[0, 0, 0.3], [0, -1.6, 0.3]], 0.3, 0.16, { hard: true }),
    // The ape that keeps the count.
    ell('ape', [0, 1.2, 0], [0.85, 1, 0.8]), ell('ape', [0, 2.6, 0.1], [0.7, 0.66, 0.66]), path('ape', [[0, 2.4, 0.5], [0, 2.2, 1.2]], 0.42, 0.3), pair(path('ape', [[0.6, 0.6, 0.3], [0.75, 0.9, 1]], 0.36, 0.3)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ape' ? (q.y > 2.4 && q.z > 0.4 && abs(abs(q.x) - 0.3) < 0.16 && q.y < 2.9 ? KOHL : q.z > 0.8 && q.y > 1.8 ? RED[2] : toneAt(TEAL, lit(q, 0.1))) : q.tag === 'beam' && abs(mod(abs(q.x), 1.1) - 0.55) < 0.14 && abs(q.x) > 1 ? KOHL : goldC(q, 0.12)),
});
const cord = () => ({
  K: 2, box: [-1.2, 1.2, -SCALE.hang, 1.4, -1.2, 1.2], blend: 0.1, core: LEAF[1],
  shapes: [hoop('ring', [0, 0, 0], 0.7, 0.3, 'z'), ...links('chain', [0, -0.7, 0], [0, -SCALE.hang + 0.6, 0], 0, 0.5)],
  paint: (q) => goldC(q, q.tag === 'ring' ? 0.12 : 0),
});
const pan = () => ({
  K: 2.2, box: [-3.9, 3.9, -SCALE.pan - 1.2, 0.6, -3.9, 3.9], blend: 0.1, core: LEAF[1],
  shapes: [
    hoop('ring', [0, 0, 0], 0.5, 0.24, 'x'),
    ...[0, 1, 2].map((i) => { const a = (i / 3) * PI * 2 + PI / 6; return path('chain', [[0, -0.4, 0], [sin(a) * SCALE.dish, -SCALE.pan + 0.5, cos(a) * SCALE.dish]], 0.24, 0.24, { hard: true }); }),
    { tag: 'dish', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(abs(y + SCALE.pan + 0.5 - 0.13 * r * r) - 0.32, r - SCALE.dish - 0.3); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'chain' ? (mod(q.y, 1) < 0.5 ? LEAF[4] : LEAF[1]) : q.tag === 'dish' && q.ny < 0.2 && mod(atan2(q.x, q.z) * 3, 1) < 0.3 ? TEAL[1] : goldC(q, 0.08)),
});
/** The feather that everybody's heart has been too heavy for, standing in its pan; and a heart. */
const feather = () => ({
  K: 2.6, box: [-1.9, 1.9, -0.2, 6.8, -1.2, 1.6], blend: 0.3, core: CREAM[1],
  shapes: [{ tag: 'vane', hard: true, d: (x, y, z) => { const c = 0.05 * y * y * 0.6 - 0.1; const w = 1.35 * Math.sqrt(max(0, 1 - ((y - 3.6) / 3) ** 2)); return max(abs(z - c * 0.7 - 0.12 * x * x) - 0.3, abs(x) - w * (0.86 + 0.14 * cos(y * 5)), 0.6 - y); } }, path('rib', [[0, 0, 0], [0, 3, 0.1], [0, 6.2, 0.9]], 0.3, 0.2, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rib' ? LEAF[3] : mod(q.y * 1.3 - abs(q.x) * 1.2, 1) < 0.26 ? STONE[3] : q.y > 5.4 ? TEAL[3] : LINEN[5]),
});
const heart = () => ({
  K: 2.6, box: [-2, 2, -0.2, 4.2, -1.8, 1.8], blend: 0.5, core: RED[0],
  shapes: [path('heart', [[0, 0.6, 0], [0, 1.8, 0]], 0.6, 1.3), pair(ell('heart', [0.62, 2.2, 0], [0.95, 0.95, 1])), path('vein', [[0.2, 2.6, 0], [0.4, 3.6, 0]], 0.46, 0.4, { hard: true }), path('vein', [[-0.5, 2.6, 0.1], [-0.9, 3.4, 0.2]], 0.34, 0.3, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'vein' ? RED[0] : vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 811) > 0.66 ? EMBER : toneAt(RED, lit(q, -0.12))),
});

/** What he sends: a spear of light with its point toward +z; and the ring that goes round it, about its own middle, with its rays blown back. */
const spear = () => ({
  K: 2.1, box: [-2.4, 2.4, -2.4, 2.4, -19, 18], blend: 0.1, core: NOON,
  shapes: [
    loft('light', 'z', [[-15, 0, 0, 0.3, 0.3, 0.3], [-6, 0, 0, 0.62, 0.62, 0.62], [5, 0, 0, 1.15, 1.15, 1.15], [9, 0, 0, 1.2, 1.2, 1.2], [13, 0, 0, 0.62, 0.62, 0.62], [17, 0, 0, 0.2, 0.2, 0.2]]),
    ...[0, 1, 2].map((i) => { const a = (i / 3) * PI * 2; return path('ray', [[sin(a) * 0.6, cos(a) * 0.6, 4], [sin(a) * 1.5, cos(a) * 1.5, -8], [sin(a) * 1.7, cos(a) * 1.7, -17 + i * 2]], 0.55, 0.2, { hard: true }); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ray' ? (q.z > -4 ? LAMP : q.z > -11 ? AMBER : EMBER) : q.z > -5 ? NOON : LAMP),
});
const halo = () => ({
  K: 1.9, box: [-6.6, 6.6, -6.6, 6.6, -4.4, 1], blend: 0.1, core: LEAF[2],
  shapes: [hoop('ring', [0, 0, 0], 3.3, 0.5, 'z'), ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * PI * 2; const L = i % 2 ? 5 : 6.2; return path('ray', [[sin(a) * 3.4, cos(a) * 3.4, 0], [sin(a) * L, cos(a) * L, i % 2 ? -2 : -3.6]], 0.6, 0.18, { hard: true }); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? goldC(q, 0.2) : q.z > -1.4 ? LAMP : AMBER),
});

const PIECES = { chest, head, jaw, disc, rays, hips, skirts, quill, covert, pinion, staff, gem, beam, cord, pan, feather, heart, spear, halo, thigh, shin, foot, arm, fore, hand };
let form = null;
export function vizierForm() {
  return (form ||= joinTomb(PIECES, ['chest', 'head', 'jaw', 'disc', 'rays', 'hips', 'skirts', 'quill', 'covert', 'pinion', 'staff', 'gem', 'beam', 'cord', 'pan', 'feather', 'heart', 'spear', 'halo']));
}
