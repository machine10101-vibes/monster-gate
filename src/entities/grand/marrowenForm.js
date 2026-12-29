import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, fist, lit, metal, palm, skull, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { wave } from './housePaint.js';

/**
 * Abbess Marrowen, the Blood Abbess of Castle Sangrave, carved in pieces over the kit's man. She does not touch the floor: she hangs in the air by the
 * crown of her head, as straight as a candle, her feet crossed under her and their toes down, and what runs off them stands in a pool that goes where she goes.
 * A black habit in nine folds, torn, over a red one; a scapular and a wimple of white linen, and the red has started to come up the one from the hem and down
 * the other from nine silver nails, that stand out of it all round like the rays of something. Her eyes are shut. Her arms are red to the elbow, in sleeves as
 * wide as a door. In the one hand she has a crosier that is somebody's back, with a censer on the end of it. One unit is MARROWEN_U metres; +z is the way she
 * faces, the crosier is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const MARROWEN_U = 0.035;
/** `hip` is how high she hangs: her feet do not come down to the floor. */
export const MARROWEN_BONES = { hip: 39, waist: 1.4, neck: [0, 14.2, -0.2], shoulder: [4.7, 11.5, -0.2], arm: 10, grip: 10.6, wrist: 10.6, leg: [2, 0, 0], thigh: 14, shin: 13.4, sole: 2.8 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const HABIT = [0x0b090f, 0x16121c, 0x251e2e, 0x392f46, 0x544763, 0x746482];
const ROBE = [0x140204, 0x280407, 0x3e060b, 0x560810, 0x700b15, 0x8c101c];
const LINEN = [0x5c4c4a, 0x8c7a74, 0xb8a9a0, 0xd8ccc0, 0xefe6dc, 0xfffaf4];
const BLOOD = [0x160002, 0x2a0104, 0x420206, 0x5a0309, 0x74050c, 0x920a12];
const SILVER = [0x1a1c26, 0x3a3f50, 0x6a7288, 0x9aa4ba, 0xd2dae8, 0xffffff];
const BONE = [0x3a2c22, 0x6a5642, 0x9c8468, 0xc8b292, 0xe8dac0, 0xfff6e4];
const SKIN = [0x6a585c, 0x98868c, 0xc2b2b4, 0xddd0ce, 0xf0e6e2, 0xffffff];
const VELLUM = [0x6a5440, 0x9a8262, 0xc4ac86, 0xdcc8a4, 0xeedcbe, 0xfaeed6];
const INK = 0x2a1018;
/** What is alight: the coals in the censer, what is written once it has been read, and what is behind her eyes. */
const SMOKE = [0x3c0a12, 0x5e1620, 0x8a2a32].map((c) => c | GLOW);
const EMBER = [0xffb098, 0xff4a40, 0xc8101c, 0x7a0610].map((c) => c | GLOW);

const wrap = (v, n) => ((v % n) + n) % n;
const habitC = (q, more = 0) => toneAt(HABIT, lit(q, more, { base: 0.46, top: 0.3, front: 0.08, fold: 0.42, mottle: 0.06 }));
const robeC = (q, more = 0) => toneAt(ROBE, lit(q, more, { base: 0.5, top: 0.26, front: 0.08, fold: 0.4, mottle: 0.06 }));
const linenC = (q, more = 0) => toneAt(LINEN, lit(q, more, { base: 0.64, top: 0.2, front: 0.06, fold: 0.44, mottle: 0.03 }));
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.62, top: 0.16, front: 0.1, fold: 0.36, mottle: 0.03 }));
const silverC = (q, more = 0) => metal(SILVER, q, more);
const boneC = (q, more = 0) => toneAt(BONE, lit(q, more, { base: 0.54, top: 0.26, front: 0.06, fold: 0.42, mottle: 0.14, size: 1 }));
/** Wet: it is dark, but for where the light is on it. */
const wetC = (q, more = 0) => (q.ny > 0.55 && vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 1602) > 0.62 ? BLOOD[5] : toneAt(BLOOD, lit(q, more, { base: 0.4, top: 0.28, front: 0.1, fold: 0.34, mottle: 0.12 })));

/* ------------------------------------------------------------ her habit ------------------------------------------------------------ */

const NINE = 9;
/** Nine folds go down everything she wears; `h` how deep they are there. */
const fold = (x, z, h) => h * cos(atan2(x, z) * NINE);
/** How it is painted: light along the top of each of them and dark down between; `f` is which of those, 1 to -1. */
const folded = (ramp, q, f, more = 0) => toneAt(ramp, clamp01(0.46 + more + 0.3 * f + 0.1 * q.ny + 0.1 * (vnoise(q.x * 0.7, q.y * 0.12, q.z * 0.7, 1601) - 0.5)));
/** Whether that is the inside of something that goes round (0, `z`). */
const within = (q, z = 0) => q.nx * q.x + q.nz * (q.z - z) < -0.12 * hypot(q.x, q.z - z);

const TRUNK = loft('habit', 'y', [[-3.4, 0, 0, 3.9, 3.1, 3.1], [0, 0, 0, 3.3, 2.7, 2.6], [4, 0, 0, 3.7, 3.1, 2.8], [7.6, 0, 0, 4.3, 3.6, 2.9], [10, 0, 0, 4.5, 3.2, 2.9], [12, 0, 0, 3.8, 2.4, 2.5], [13.6, 0, 0, 2.3, 1.9, 2]]);
const YOKE = pair(path('habit', [[1.4, 12, -0.2], [4.7, 11.5, -0.2]], 1.5, 1.8));
/** The linen over her breast: round before, and lower behind. How far inside its edge a place is. */
const bibAt = (x, y, z) => (z > -0.4 ? 5.6 : 4.4) - hypot(x, (y - 13.2) * 0.86);
const chest = () => ({
  K: 2.8, box: [-7.4, 7.4, -3.6, 16, -5, 5.6], blend: 0.6, shell: 0.2, core: HABIT[0],
  shapes: [
    worked(TRUNK, (x, y, z) => fold(x, z, 0.16)), YOKE,
    { tag: 'bib', hard: true, d: (x, y, z) => max(abs(min(TRUNK.d(x, y, z), YOKE.d(x, y, z)) - 0.62) - 0.42, -bibAt(x, y, z), y - 14.6) },
    // The scapular goes up under it; and she is girdled with bone, twice round.
    { tag: 'scapular', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.42) - 0.36, abs(x) - 2.5, y - 9.6, 0.3 - z) },
    ...[0.75, -0.75].map((h, i) => ({ tag: 'bead', hard: true, i, d: (x, y, z) => hypot(TRUNK.d(x, y, z) - 0.8, y - h - 0.1 * x) - 0.42 - 0.36 * Math.abs(cos(atan2(x, z) * 11 + i * 1.5)) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bead') return Math.abs(cos(atan2(x, z) * 11 + q.shape.i * 1.5)) < 0.3 ? HABIT[0] : boneC(q, 0.1);
    if (tag === 'bib') {
      const e = bibAt(x, y, z);
      const a = atan2(x, 14 - y);
      // It has begun to take it up from the edge.
      if (e < 0.4 + 1.5 * vnoise(a * 4.4, 1, z > 0 ? 1 : 5, 1604) ** 1.6) return BLOOD[e < 0.34 ? 3 : 4];
      return linenC(q, wave(a * 3.4) < 0.16 ? -0.16 : 0.04);
    }
    if (tag === 'scapular') return abs(x) > 2.1 ? SILVER[3] : linenC(q, wave(x, 1.5) < 0.2 ? -0.16 : 0);
    return habitC(q);
  },
});
const hips = () => ({
  K: 1.6, box: [-5.4, 5.4, -7, 2.2, -5, 4.8], blend: 0.6, core: ROBE[0],
  shapes: [loft('robe', 'y', [[-6.6, 0, 0, 4.2, 3.6, 3.6], [-1, 0, 0, 3.5, 2.8, 2.8], [1.8, 0, 0, 3, 2.4, 2.4]])],
  paint: (q) => (q.d > 0 ? 0 : robeC(q)),
});

/** The habit from the girdle down: open before, short there, and long behind. */
const HALL = loft('habit', 'y', [[-39, 0, -5.4, 8.6, 6, 8.6], [-30, 0, -2.6, 7.8, 6.4, 7.6], [-18, 0, -0.9, 6, 5.2, 5.6], [-7, 0, -0.1, 4.7, 4, 4.2], [1.4, 0, 0, 3.7, 3, 3]]);
export const HEM = { front: -22, back: -37 };
const hemAt = (x, z) => { const c = cos(atan2(x, z)); return HEM.front - 1.4 * (1 - abs(c)) - (HEM.front - HEM.back) * clamp01(0.36 - 0.8 * c) ** 1.2 - 1.1 * wave((atan2(x, z) * NINE) / TAU + 0.5); };
const parted = (y) => 1.1 + 0.15 * -y;
const skirt = () => ({
  K: 2.3, box: [-10.4, 10.4, -39.4, 1.4, -15, 7.6], blend: 0.1, core: HABIT[0],
  shapes: [{ tag: 'habit', hard: true, d: (x, y, z) => { const h = clamp01(-y / 26); return max(abs(HALL.d(x, y, z) - fold(x, z, 0.2 + 0.8 * h)) - 0.44, hemAt(x, z) - y, y - 1, z > 0 ? parted(y) - abs(x) : -9); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const h = clamp01(-y / 26);
    const e = y - hemAt(x, z);
    const f = z > 0 ? abs(x) - parted(y) : 9;
    // Lined with red; and worked all along the edge in silver thread, with nails.
    if (within(q, -5.4 * h)) return ROBE[f < 0.8 || e < 0.8 ? 4 : wave(atan2(x, z) * 5) < 0.3 ? 1 : 2];
    if (e < 0.7 || f < 0.5) return SILVER[3];
    // A nail to every fold, its head up.
    const u = abs(wrap((atan2(x, z) * NINE) / TAU + 0.5, 1) - 0.5) * hypot(x, z) * 0.7;
    if (e < 5.6 && e > 1.6 && (u < 0.12 + 0.07 * (e - 1.6) || (e > 4.9 && u < 0.86))) return SILVER[e > 4.9 ? 4 : 3];
    return folded(HABIT, q, cos(atan2(x, z) * NINE), 0.02);
  },
});
/** And the red one under it, that is in nine tongues at the foot. */
const UNDER = loft('robe', 'y', [[-33, 0, 0.2, 6.2, 5.5, 5], [-20, 0, 0, 4.7, 4.1, 3.9], [-8, 0, 0, 3.7, 3.2, 3.1], [0.6, 0, 0, 2.8, 2.3, 2.2]]);
const tongue = (x, z) => wave((atan2(x, z) * NINE) / TAU);
const tornAt = (x, z) => -31.6 + 9.2 * (1 - tongue(x, z)) ** 0.8;
const robe = () => ({
  K: 2.2, box: [-7.8, 7.8, -33, 1, -6.8, 7.2], blend: 0.1, core: ROBE[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => { const h = clamp01(-y / 26); return max(abs(UNDER.d(x, y, z) - fold(x, z, 0.1 + 0.6 * h)) - 0.4, (tornAt(x, z) - y) * 0.6, y - 0.6); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const e = y - tornAt(x, z);
    if (e < 1) return SILVER[e < 0.5 ? 4 : 2];
    if (within(q)) return ROBE[1];
    // It is wet from there up to her knees.
    const f = cos(atan2(x, z) * NINE);
    return e < 3 + 6 * vnoise(atan2(x, z) * 5, 0, 0, 1606) ? folded(BLOOD, q, f, 0.02) : folded(ROBE, q, f, 0.06);
  },
});
/** The scapular, from her girdle down the front of all that, and what is worked on it: a wound, and nine rays to it. */
const FRONT = (y) => 3.5 + 0.13 * -y + 0.9 * clamp01(-y / 8);
export const SCAP = { long: 25, sun: -9.4 };
const scapular = () => ({
  K: 2.7, box: [-4, 4, -SCAP.long - 2.6, 1, 2.4, 8.6], blend: 0.1, core: LINEN[1],
  shapes: [{ tag: 'linen', hard: true, d: (x, y, z) => { const h = clamp01(-y / 20); return max(abs(z - FRONT(y) + 0.045 * x * x - 0.3 * h * cos(x * 1.9)) - 0.4, abs(x) - 2.5 - 0.03 * -y, y - 0.8, -SCAP.long - 2.4 * wave(x, 0.9) * 0.9 - y); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (q.nz < -0.4) return LINEN[1];
    if (y < -SCAP.long + 0.3) return y > -SCAP.long - 0.4 ? SILVER[4] : SILVER[2];
    if (abs(x) > 2.1 + 0.03 * -y) return SILVER[3];
    const [r, a] = [hypot(x, y - SCAP.sun), atan2(x, y - SCAP.sun)];
    if (r < 0.75) return EMBER[r < 0.4 ? 1 : 2];
    if (r < 2.2 && wave((a * NINE) / TAU + 0.5) < 0.62 - 0.24 * r) return BLOOD[3];
    // It comes up the threads of it.
    const up = -13.6 + 6 * vnoise(x * 1.1 + 3, 0.5, 0, 1608) ** 1.4 - 1.2 * abs(x);
    if (y < up) return y > up - 0.6 ? BLOOD[4] : wetC(q, 0.1 - 0.012 * -y);
    return linenC(q, 0.02 + 0.1 * cos(x * 1.9));
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const FACE = skull({ nose: 0.42, brow: 0.3, wide: 0.8, ears: false });
export const EYE = [1.32, 4.1];
const COIF = ell('linen', [0, 4.5, -0.5], [3.75, 4.6, 4]);
/** What of her face can be seen: 1 at the edge of the linen, 0 in the middle. */
const seen = (x, y) => hypot(x / 2.3, (y - 3.6) / 3.1);
/** The nails, from the middle one: where each goes in, the way it stands and how long it is. */
export const NAILS = Array.from({ length: NINE }, (_, i) => {
  const a = (i - 4) * 0.36;
  const way = [sin(a), cos(a), -0.16];
  const l = hypot(...way);
  return { at: [sin(a) * 3.55, 4.6 + cos(a) * 4.3, -0.7], way: way.map((v) => v / l), long: 1 - 0.07 * abs(i - 4) - (i % 2 ? 0.1 : 0) };
});
/** Red in the linen: about where a nail goes in, and down from it. */
const bled = (x, y, z) => {
  for (let i = 0; i < NINE; i++) {
    const [a, b, c] = NAILS[i].at;
    const r = hypot(x - a, y - b, (z - c) * 0.8);
    if (r < 0.66 + 0.5 * vnoise(x * 1.7, y * 1.7, z * 1.7, 1610)) return true;
    if (z > 0 && abs(x - a * 0.94) < 0.2 && y < b && y > b - 1 - 2.4 * wrap(i * 0.37, 1)) return true;
  }
  return false;
};
const head = () => ({
  K: 3.6, box: [-4.4, 4.4, -4, 9.8, -5, 4.6], blend: 0.6, core: SKIN[1],
  shapes: [
    ...FACE, ell('skin', [0, 0.9, 2.2], [0.9, 0.8, 1]), path('lip', [[-0.42, 1.95, 3.1], [0, 1.9, 3.3], [0.42, 1.95, 3.1]], 0.3, 0.3),
    { ...cut(COIF, (x, y, z) => (z > 0 ? (1.02 - seen(x, y)) * 2.4 : -9)), hard: true },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(COIF.d(x, y, z) - 0.1) - 0.5, abs(seen(x, y) - 1.1) * 2.4 - 0.36, 0.2 - z) },
    // Round her neck it is wound, and wound again.
    { ...worked(loft('linen', 'y', [[-4.4, 0, 0, 2.7, 2.4, 2.4], [-1.4, 0, 0.1, 2.3, 2.3, 2.2], [0.6, 0, 0.3, 2.7, 2.7, 2.6], [1.6, 0, 0, 2.6, 2.6, 2.8]]), (x, y, z) => 0.2 * wave(y + 0.1 * z + 0.16 * x, 1.25)), wound: true },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const u = abs(x);
    if (tag === 'rim') return linenC(q, 0.12);
    if (tag === 'linen') {
      if (!q.shape.wound && bled(x, y, z)) return BLOOD[q.ny > 0.3 ? 4 : 3];
      return linenC(q, q.shape.wound && wave(y + 0.1 * z + 0.16 * x, 1.25) < 0.24 ? -0.3 : 0.02);
    }
    if (z > 1) {
      if ((tag === 'lip' && u < 0.72) || (u < 0.6 - abs(y - 1.94) * 0.7 && abs(y - 1.94) < 0.32)) return y > 1.98 ? 0x5a040e : 0x7c0812;
      const v = y - EYE[1] + 0.12 * (u - EYE[0]) ** 2 * 2;
      // Shut; and what has come out from under the lids has come a long way down.
      if (abs(u - EYE[0]) < 0.84 && abs(v + 0.16) < 0.17) return 0x3a1420;
      if (abs(u - EYE[0]) < 0.84 && v < -0.33 && v > -0.62 && wave(u, 0.5) < 0.5) return 0x3a1420;
      if (abs(u - EYE[0]) < 0.94 && v > -0.1 && v < 0.72) return SKIN[v > 0.5 ? 2 : 3];
      if (abs(u - EYE[0] - 0.1) < 0.19 && v < -0.3 && y > (x > 0 ? 0.6 : 1.7)) return 0x9a0a14;
      if (u > 0.7 && u < 2.2 && abs(y - 5.5 - 0.1 * u) < 0.17) return SKIN[2];
    }
    return skinC(q, 0.1);
  },
});
/** Her eyes, when they are open. */
const eyes = () => ({
  K: 3.4, box: [-2.7, 2.7, 0.2, 5.4, 1.6, 4], blend: 0.1, skin: 99, core: EMBER[1],
  shapes: both((s) => [ell('eye', [s * EYE[0], EYE[1] - 0.02, 2.95], [0.86, 0.52, 0.5], H), path('tear', [[s * 1.42, 3.7, 3.16], [s * 1.5, 2.6, 3.12], [s * 1.44, 1.4, 2.8], [s * 1.3, 0.5, 2.5]], 0.27, 0.2, H)]),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? EMBER[hypot(abs(q.x) - EYE[0], q.y - EYE[1]) < 0.34 ? 0 : 1] : EMBER[2]),
});
/** Black, over all of it, and down her back: pinned there by the nine. */
const VEIL = loft('veil', 'y', [[-29, 0, -5.4, 7.2, 3.6, 4.4], [-16, 0, -3.6, 6.8, 4, 4.4], [-5, 0, -1.8, 6, 4.4, 4.4], [0, 0, -1, 4.9, 4.6, 4.6], [5, 0, -0.6, 4.15, 4.4, 4.5], [8, 0, -0.7, 3, 3.3, 3.7], [9.7, 0, -0.9, 1.3, 1.5, 1.8], [10.1, 0, -0.9, 0.4, 0.4, 0.5]]);
const veilFrom = (y) => (y > 1 ? 0.96 : 0.96 + 1.02 * clamp01((1 - y) / 4));
export const VEIL_LONG = 27;
const veil = () => ({
  K: 2.3, box: [-8.4, 8.4, -29, 11, -11.4, 4.4], blend: 0.1, core: HABIT[0],
  shapes: [{ tag: 'veil', hard: true, d(x, y, z) { const h = clamp01((2 - y) / 24); const a = abs(atan2(x, z + 0.8)); return max(abs(VEIL.d(x, y, z) - fold(x, z + 3, 0.9 * h)) - 0.42, y > 8 ? (y > 9.4 ? -9 : (0.96 * (1 - (y - 8) / 1.4) - a) * 3) : (veilFrom(y) - a) * 4, -VEIL_LONG - 1.6 * wave(x, 3) - y); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const h = clamp01((2 - y) / 24);
    const e = (abs(atan2(x, z + 0.8)) - veilFrom(y)) * 4;
    if (y < 8.4 && e < 0.62) return SILVER[3];
    if (y + VEIL_LONG + 1.6 * wave(x, 3) < 0.7) return SILVER[2];
    if (within(q, -1 - 4 * h)) return HABIT[1];
    for (const { at: [a, b, c] } of NAILS) if (hypot(x - a, y - b - 0.4, z - c) < 1.1) return BLOOD[3];
    return h < 0.1 ? habitC(q, 0.06) : folded(HABIT, q, min(1, h * 2) * cos(atan2(x, z + 3) * NINE), 0.04);
  },
});
/** One of the nine, up along y from where it goes in: four-square, and its head has been struck. */
export const NAIL = 7.6;
const nail = () => ({
  K: 3, box: [-1.4, 1.4, -1, NAIL + 0.4, -1.4, 1.4], blend: 0.1, core: SILVER[0],
  shapes: [
    { tag: 'shank', hard: true, d: (x, y, z) => max(max(abs(x), abs(z)) - 0.3 - 0.4 * clamp01(y / 7), -1 - y, y - NAIL + 0.6) },
    slab('head', [0, NAIL - 0.4, 0], [1.25, 0.5, 1.25], 0.2),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.7 ? BLOOD[4] : q.tag === 'head' ? (q.ny > 0.5 ? SILVER[vnoise(q.x * 2, 1, q.z * 2, 1612) > 0.6 ? 3 : 4] : SILVER[2]) : silverC(q, 0.12)),
});
/** And as she sends them: along z, the point of it before. */
export const SPIKE = 32;
const spike = () => ({
  K: 1.5, box: [-3.6, 3.6, -3.6, 3.6, -2, SPIKE + 0.6], blend: 0.1, core: SILVER[0],
  shapes: [
    { tag: 'shank', hard: true, d: (x, y, z) => (max(abs(x), abs(y)) - 0.16 - 1.7 * clamp01(1 - z / SPIKE) ** 0.8) * 0.9 + max(0, -z, z - SPIKE) },
    slab('head', [0, 0, -0.7], [3.3, 3.3, 1.1], 0.5),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'head' ? (q.nz < -0.5 ? SILVER[vnoise(q.x * 0.8, q.y * 0.8, 1, 1614) > 0.6 ? 3 : 4] : SILVER[3]) : q.z > SPIKE * 0.66 + 3 * vnoise(q.x, q.y, 1, 1615) ? BLOOD[q.ny > 0.4 ? 5 : 3] : abs(abs(q.x) - abs(q.y)) < 0.4 ? SILVER[5] : SILVER[abs(q.x) > abs(q.y) ? 3 : 2]),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = () => () => ({
  K: 2.4, box: [-3, 3, -11.4, 3, -3, 3], blend: 0.4, core: HABIT[0],
  shapes: [worked(loft('habit', 'y', [[-11, 0, 0, 1.7, 1.8, 1.8], [-5, 0, 0, 1.8, 1.9, 1.9], [0, 0, 0, 1.9, 2, 2], [2, 0, 0, 1.3, 1.5, 1.5]]), (x, y, z) => 0.18 * sin(y * 1.3 + atan2(x, z)))],
  paint: (q) => (q.d > 0 ? 0 : habitC(q)),
});
/** Red from her fingers to her elbow, and it runs further than that. */
const redTo = (x, z) => -2.4 + 2.2 * vnoise(atan2(x, z) * 2, 1, 0, 1616);
const fore = (s) => () => ({
  K: 2.6, box: [-2.2, 2.2, -11.2, 2, -2.2, 2.2], blend: 0.5, core: SKIN[1],
  shapes: [loft('skin', 'y', [[-11, 0, 0, 0.84, 0.92, 0.92], [-7, 0, 0, 1.05, 1.15, 1.1], [-2.6, 0, 0, 1.35, 1.45, 1.4], [0.8, 0, 0, 1.4, 1.5, 1.5]])],
  paint: (q) => (q.d > 0 ? 0 : q.y < redTo(q.x * s, q.z) ? wetC(q, 0.12) : skinC(q, 0)),
});
/** The sleeve, from her elbow: as wide as a sack, and longest on the under side, which is -z. */
export const CUFF = { top: 0, low: -13, deep: -14 };
const SLEEVE = loft('sleeve', 'y', [[-15, 0, -6, 3, 2.8, 6.4], [-10, 0, -3.6, 3, 2.8, 5.2], [-6, 0, -1.6, 2.8, 2.6, 3.8], [-2, 0, -0.4, 2.3, 2.2, 2.6], [1.6, 0, 0, 2, 2.1, 2.1]]);
const mouth = (z) => -6.4 + 0.56 * min(0, z);
const sleeve = () => () => ({
  K: 2.3, box: [-4.6, 4.6, -14, 1.8, -13.6, 4], blend: 0.1, core: HABIT[0],
  shapes: [{ tag: 'sleeve', hard: true, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z) - 0.2 * cos(atan2(x, z + 2) * 7) * clamp01(-y / 6)) - 0.42, y - 1.4, (mouth(z) - y) * 0.86) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const e = (y - mouth(z)) * 0.86;
    if (within(q, 0.4 * min(0, y))) return e < 0.7 ? SILVER[3] : wetC(q, -0.06);
    if (e < 0.8) return SILVER[3];
    if (e < 2.4 && e > 1.5) return ROBE[5];
    return folded(HABIT, q, cos(atan2(x, z + 2) * 7), 0.06);
  },
});
const handC = (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? BLOOD[1] : wetC(q, 0.18));
const grasp = () => ({ K: 3, box: [-2.4, 2.4, -2.4, 2.4, -2.4, 2.6], blend: 0.5, core: BLOOD[1], shapes: fist(1, 0.8), paint: handC });
/** Her other one, open; and as she blesses with it: two fingers up, and two shut. */
const holds = () => ({ K: 3, box: [-2.4, 2.4, -2.4, 2.4, -2.4, 2.6], blend: 0.5, core: BLOOD[1], shapes: fist(-1, 0.8), paint: handC });
const open = () => ({ K: 3, box: [-2.4, 2.4, -4, 2.2, -2.4, 2.8], blend: 0.5, core: BLOOD[1], shapes: palm(-1, 0.84), paint: handC });
const bless = () => ({
  K: 3, box: [-2.4, 2.4, -4.4, 2.2, -2.4, 2.8], blend: 0.5, core: BLOOD[1],
  shapes: [
    path('hand', [[0, 1.6, 0], [0, 0.2, 0]], 0.86, 0.96), slab('hand', [0, -0.5, 0], [0.6, 1.15, 1.2], 0.5),
    ...[0.9, 0.3].map((z, i) => path('finger', [[0, -1.4, z], [0.06, -2.8, z * 1.04], [0.16, -4 + i * -0.1, z]], 0.38, 0.3, H)), ...[-0.32, -0.9].map((z) => path('finger', [[0, -1.4, z], [0.3, -2.1, z], [1.1, -1.8, z], [1.04, -0.9, z]], 0.38, 0.34, H)),
    path('finger', [[0.1, 0, 1], [0.7, -0.9, 1.3], [1.24, -1.5, 0.4]], 0.44, 0.36, H),
  ],
  paint: handC,
});
const thigh = () => () => ({ K: 1.2, box: [-2.6, 2.6, -14.6, 2, -2.6, 2.6], blend: 0.8, core: SKIN[0], shapes: [loft('skin', 'y', [[-14.2, 0, 0, 1.4, 1.5, 1.5], [-6, 0, 0, 1.8, 1.9, 1.9], [1, 0, 0, 2, 2.1, 2.1]])], paint: (q) => (q.d > 0 ? 0 : SKIN[2]) });
const shin = () => () => ({
  K: 2, box: [-2.2, 2.2, -14, 1.8, -2.4, 2.4], blend: 0.8, core: SKIN[1],
  shapes: [loft('skin', 'y', [[-13.4, 0, 0, 0.8, 0.88, 0.95], [-8, 0, -0.1, 1.05, 1.05, 1.4], [0.8, 0, 0, 1.4, 1.5, 1.4]])],
  paint: (q) => (q.d > 0 ? 0 : skinC(q, 0.02)),
});
/** Bare, and one has been through it. */
const foot = (s) => () => ({
  K: 2.7, box: [-1.9, 1.9, -2.7, 1.8, -2, 5.6], blend: 0.4, core: SKIN[1],
  shapes: [path('skin', [[0, 1, 0], [0, -0.6, 0]], 0.84, 0.98), path('skin', [[0, -1.1, -0.8], [s * 0.06, -1, 1], [s * 0.1, -1.7, 3.2]], 1, 0.9), ...[-0.8, -0.28, 0.2, 0.62, 0.98].map((x, i) => path('toe', [[-s * x, -1.8, 3.1], [-s * x * 1.04, -2.05, 5 - i * 0.26]], 0.42 - i * 0.03, 0.32, H))],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, z } = q;
    if (q.ny > 0.1 && hypot(x, z - 1.7) < 0.5) return 0x2a0206;
    // It goes down between her toes, and off the ends of them.
    if ((hypot(x, z - 1.7) < 0.95 && q.ny > -0.2) || (z > 1.7 && abs(x - 0.4 * s * sin(z * 1.3)) < 0.34 + 0.14 * z && q.ny > -0.4) || z > 4.5) return BLOOD[q.ny > 0.5 ? 5 : 4];
    return skinC(q, 0.08);
  },
});

/* ------------------------------------------------------------ what she has with her ------------------------------------------------------------ */

/** Her crosier, up along y from the middle of her fist: a back, from the tail of it to the skull end, curled over; and where the censer is hung from. */
export const CROSIER = { foot: -31, eye: [0, 18.4, 11.2] };
const CROOK = [[0, 14, 0], [0, 18.4, -1.4], [0, 23.6, -0.6], [0, 27.4, 2.8], [0, 28, 7.2], [0, 25.4, 10.6], [0, 21.4, 11], [0, 18.8, 8.4], [0, 19, 5.2], [0, 21.6, 3.8], [0, 23.8, 5.4], [0, 23.2, 7.4]];
/** A smooth way through `pts`, in `n` steps between each two. */
const curve = (pts, n = 5) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(pts.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) { const u = k / n; out.push(b.map((q, j) => 0.5 * (2 * q + (c[j] - a[j]) * u + (2 * a[j] - 5 * q + 4 * c[j] - d[j]) * u * u + (3 * q - a[j] - 3 * c[j] + d[j]) * u ** 3))); }
  }
  out.push(pts[pts.length - 1]);
  return out;
};
/** The bones of it: a knuckle every so far along `pts`, smaller toward the end, and on the outside of each a spur. */
const spine = (pts, r0, r1, every) => {
  const way = curve(pts, 8);
  const out = [];
  let left = 0;
  way.slice(1).forEach((p, i) => {
    const a = way[i];
    const v = p.map((c, j) => c - a[j]);
    const l = hypot(...v);
    left -= l;
    if (left > 0) return;
    const t = i / way.length;
    const r = r0 + (r1 - r0) * t;
    left = every * (0.5 + 0.5 * (r / r0));
    const [ty, tz] = [v[1] / l, v[2] / l];
    // (It curls forward: the outside of it is behind, and over.)
    const n = [0, tz, -ty];
    out.push(
      ell('bone', p, [r * 1.15, r, r], H), path('spur', [p, p.map((c, j) => c + n[j] * r * 1.5 - (j ? v[j] / l : 0) * r * 0.3), p.map((c, j) => c + n[j] * r * 2.5 - (j ? v[j] / l : 0) * r * 0.9)], r * 0.46, 0.14, H),
      ...both((s) => path('spur', [p, [p[0] + s * r * 1.9, p[1] - (v[1] / l) * r * 0.4, p[2] - (v[2] / l) * r * 0.4]], r * 0.42, 0.18, H)),
    );
  });
  return out;
};
const crosier = () => ({
  K: 2.5, box: [-3.4, 3.4, CROSIER.foot - 1, 32, -5, 15], blend: 0.1, core: BONE[0],
  shapes: [
    path('wood', [[0, CROSIER.foot + 4, 0], [0, 14.6, 0]], 0.62, 0.66, H), path('bone', curve(CROOK), 0.66, 0.4, H), ...spine(CROOK, 1.35, 0.66, 2.3),
    // Silver where it is jointed, a cage under the bones of it, and a spike to the foot.
    ...[-4.6, 4.6].map((y) => hoop('silver', [0, y, 0], 0.8, 0.44, 'y', { hard: true, h: 1.2 })), ell('silver', [0, 8, 0], [1.3, 0.8, 1.3], H), ell('silver', [0, 13.4, 0], [1.7, 1.1, 1.7], H), ell('silver', [0, CROSIER.foot + 4.4, 0], [1.1, 1.1, 1.1], H),
    path('silver', [[0, CROSIER.foot + 4, 0], [0, CROSIER.foot, 0]], 0.62, 0.12, H), ...both((s) => [path('silver', [[s * 0.6, 8, 0], [s * 1.9, 10.6, 0], [s * 1, 13.2, 0]], 0.3, 0.3, H), path('silver', [[0, 8, s * 0.6], [0, 10.6, s * 1.9], [0, 13.2, s * 1]], 0.3, 0.3, H)]),
    ell('stone', [0, 10.6, 0], [0.86, 1.1, 0.86], H), ell('stone', [0, 23.3, 7.6], [0.85, 0.85, 0.85], H), hoop('silver', [0, CROSIER.eye[1] + 0.7, CROSIER.eye[2]], 0.62, 0.26, 'x', H), path('silver', [[0, 21.4, 11], [0, CROSIER.eye[1] + 1.4, CROSIER.eye[2]]], 0.4, 0.3, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'stone') return EMBER[q.ny > 0.2 ? 1 : 2];
    if (tag === 'silver') return silverC(q, 0.08);
    if (tag === 'wood') return abs(y) < 4.2 ? (wave(y + atan2(x, z) * 0.32, 1.4) < 0.34 ? SILVER[2] : ROBE[3]) : toneAt(HABIT, lit(q, wave(y * 0.4 + atan2(x, z) * 0.3) < 0.2 ? -0.2 : 0.1));
    return boneC(q, tag === 'spur' ? 0.14 * q.shape.along(x, y, z) : 0.04);
  },
});
/** The censer, down from its own ring: three chains, a lid with a spire to it, and nine windows with coals behind them. */
export const CENSER = { ball: -10.4, r: 2.7, low: -14.4 };
const censer = () => ({
  K: 2.8, box: [-3.4, 3.4, CENSER.low - 0.4, 0.8, -3.4, 3.4], blend: 0.1, core: EMBER[3],
  shapes: [
    hoop('silver', [0, 0, 0], 0.62, 0.24, 'x', H), ...[0, 1, 2].map((k) => { const a = (k * TAU) / 3 + 0.4; return { ...path('chain', [[0, -0.5, 0], [sin(a) * 1.6, -5, cos(a) * 1.6], [sin(a) * 2.7, -9.6, cos(a) * 2.7]], 0.22, 0.22, H), k }; }),
    lathe('lid', [0, -5.6, 0], [[0, 0.16], [1.2, 0.5], [1.7, 0.95], [2.1, 0.6], [2.8, 1.3], [3.8, 2.2], [4.5, 2.75]]), lathe('bowl', [0, -10.1, 0], [[0, 2.95], [0.6, 2.95], [0.8, 2.6], [1.9, 2.2], [2.8, 1.1], [3.2, 0.6], [3.7, 0.8], [4.3, 0.16]]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = (atan2(x, z) * NINE) / TAU;
    if (tag === 'lid' && y < -7.9 && y > -9.7 && wave(a) > 0.36 + 0.3 * clamp01((y + 8.6) / 0.7)) return EMBER[vnoise(x * 1.6, y * 1.6, z * 1.6, 1618) > 0.56 ? 0 : 1];
    if (tag === 'bowl' && y < -11 && y > -12.4 && wave(a + 0.5) > 0.7) return EMBER[2];
    if (tag === 'chain') return wave(q.shape.along(x, y, z) * 12) < 0.4 ? SILVER[1] : SILVER[4];
    return silverC(q, 0.1);
  },
});
/** A link of what it runs out on, down along y. */
export const LINK = 1.9;
const link = () => ({
  K: 3, box: [-0.9, 0.9, -1.6, 1.6, -0.5, 0.5], blend: 0.1, core: SILVER[0],
  shapes: [{ tag: 'silver', hard: true, d: (x, y, z) => hypot(hypot(max(0, abs(y) - 0.6), x) - 0.5, z) - 0.28 }],
  paint: (q) => (q.d > 0 ? 0 : silverC(q, 0.16)),
});
/** What comes off it: flakes of it, with air between them. */
const FLAKES = Array.from({ length: 13 }, (_, i) => { const y = 2.4 - i * 0.4; const a = i * 2.4; const r = 1.9 * (1 - (y / 2.9) ** 2) ** 0.5; return [sin(a) * r, y, cos(a) * r, 0.42 + 0.3 * wrap(i * 0.618, 1)]; });
const puff = () => ({
  K: 2, box: [-3, 3, -3.4, 3.4, -3, 3], blend: 0.1, core: SMOKE[1],
  shapes: FLAKES.map(([x, y, z, h]) => slab('smoke', [x, y, z], [h, h, h], 0)),
  paint: (q) => (q.d > 0 ? 0 : SMOKE[clamp01(0.4 + 0.12 * q.y + 0.3 * q.ny) * 2.99 | 0]),
});
/** Her beads: a length of them, and what is at the end. */
export const BEADS = { at: [-3.4, -0.4, 2.6], long: 3.9, links: 4 };
const beads = (n) => () => ({
  K: 2.7, box: [-1, 1, -4.4, 0.4, -1, 1], blend: 0.1, core: BONE[1],
  shapes: [path('cord', [[0, 0.2, 0], [0, -4.1, 0]], 0.2, 0.2, H), ...[-0.7, -2, -3.3].map((y, i) => ({ ...ell('bead', [0, y, 0], [0.68, 0.62, 0.68], H), i }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cord' ? HABIT[1] : q.shape.i === 1 && n % 2 ? BLOOD[q.ny > 0 ? 4 : 2] : boneC(q, 0.14)),
});
const token = () => ({
  K: 3, box: [-2.4, 2.4, -5, 0.4, -0.9, 0.9], blend: 0.1, core: SILVER[1],
  shapes: [path('silver', [[0, 0.2, 0], [0, -1, 0]], 0.26, 0.26, H), ell('stone', [0, -2.6, 0.1], [0.72, 0.72, 0.6], H), hoop('silver', [0, -2.6, 0], 1, 0.3, 'z', H), ...Array.from({ length: NINE }, (_, i) => { const a = (i * TAU) / NINE; return path('silver', [[sin(a), -2.6 + cos(a), 0], [sin(a) * 2.1, -2.6 + cos(a) * 2.1, 0]], 0.3, 0.12, H); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'stone' ? EMBER[1] : silverC(q, 0.16)),
});

/* ------------------------------------------------------------ what comes off her ------------------------------------------------------------ */

/** The pool under her: flat on the floor, no two edges of it the same. */
export const POOL = 10;
const shore = (a) => POOL * (0.82 + 0.1 * sin(a * 3 + 1) + 0.07 * sin(a * 5 + 2.4) + 0.05 * sin(a * 2 + 4));
const pool = () => ({
  K: 1.5, box: [-10.6, 10.6, 0, 0.9, -10.6, 10.6], blend: 0.1, core: BLOOD[1],
  shapes: [{ tag: 'pool', hard: true, d: (x, y, z) => max(hypot(x, z) - shore(atan2(x, z)), y - 0.62, 0.01 - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const e = shore(atan2(q.x, q.z)) - hypot(q.x, q.z);
    if (e < 0.9) return 0x0e0002;
    // The windows of the chapel are in it.
    const n = vnoise(q.x * 0.5 + 0.4 * q.z, 1, q.z * 0.2, 1620);
    return n > 0.8 ? 0xb0323a : n > 0.7 ? BLOOD[5] : BLOOD[3];
  },
});
/** A drop, on its way; and the ring that goes out from where it lands, as wide as one unit is long. */
const drop = () => ({ K: 3.4, box: [-0.8, 0.8, -0.9, 1.9, -0.8, 0.8], blend: 0.1, core: BLOOD[4], shapes: [path('drop', [[0, 0, 0], [0, 1.6, 0]], 0.62, 0.08, H)], paint: (q) => (q.d > 0 ? 0 : BLOOD[q.nx + q.ny > 0.5 ? 5 : 4]) });
const ring = () => ({ K: 1.6, box: [-5.8, 5.8, 0, 0.7, -5.8, 5.8], blend: 0.1, core: BLOOD[5], shapes: [{ tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 5) - 0.42, y - 0.62, 0.01 - y) }], paint: (q) => (q.d > 0 ? 0 : 0xa01c24) });
/** A mote of what she writes with in the air. */
const mote = () => ({ K: 3, box: [-0.8, 0.8, -0.8, 0.8, -0.8, 0.8], blend: 0.1, core: EMBER[1], shapes: [slab('mote', [0, 0, 0], [0.52, 0.52, 0.52], 0)], paint: (q) => (q.d > 0 ? 0 : EMBER[q.nz > 0.5 ? 0 : 1]) });
/** Tongues of it, standing: a row of them, as they jump when the bell is rung; and a crown of them, over the lip of a cup. */
const jet = ([x, z], high, r, lean = [0, 0]) => path('jet', [[x, -0.4, z], [x + lean[0] * 0.3, high * 0.5, z + lean[1] * 0.3], [x + lean[0], high, z + lean[1]]], r, r * 0.42, { hard: false });
const jetC = (q) => (q.d > 0 ? 0 : q.y > 1 && q.ny > 0.5 ? BLOOD[5] : wetC(q, 0.06));
const spray = (seed) => () => ({
  K: 1, box: [-20, 20, 0, 19, -7, 9], blend: 2, core: BLOOD[1],
  shapes: Array.from({ length: 8 }, (_, i) => { const n = wrap(i * 0.618 + seed * 0.37, 1); const x = -15.6 + i * 4.4; const h = 6 + 10 * n; return [jet([x, 3 * (wrap(n * 7, 1) - 0.5)], h, 1.7, [2 * (n - 0.5), 2 + 2 * n]), ell('jet', [x + 2 * (n - 0.5), h + 1, 2.4 + 2.4 * n], [1.3, 1.5, 1.3])]; }).flat().map((s) => cut(s, (x, y) => 0.02 - y)),
  paint: jetC,
});
const crown = () => ({
  K: 1, box: [-20, 20, 0, 19, -20, 20], blend: 2, core: BLOOD[1],
  shapes: [hoop('jet', [0, 0.6, 0], 11, 1.8, 'y', { hard: false }), ...Array.from({ length: 13 }, (_, i) => { const a = (i * TAU) / 13; const n = wrap(i * 0.618, 1); const h = 7 + 8 * n; const [s, c] = [sin(a), cos(a)]; return [jet([s * 11, c * 11], h, 1.7, [s * (3 + 2 * n), c * (3 + 2 * n)]), ell('jet', [s * (15 + 2 * n), h + 1.4, c * (15 + 2 * n)], [1.4, 1.5, 1.4])]; }).flat()].map((s) => cut(s, (x, y) => 0.02 - y)),
  paint: jetC,
});
/** One of the nine: a length of floor laid open, and what is under it. */
export const GASH = 40;
const gash = () => ({
  K: 1, box: [-6, 6, 0, 3, -GASH / 2 - 1, GASH / 2 + 1], blend: 0.1, core: BLOOD[1],
  shapes: [{ tag: 'gash', hard: true, d(x, y, z) { const t = clamp01(1 - (z / (GASH / 2)) ** 2); const w = (3.6 + 0.9 * sin(z * 0.9)) * t ** 0.7; const u = abs(x - 0.7 * sin(z * 0.34)); return max(u - w - 1.3, y - (u > w ? 2.2 * t : 0.7), 0.01 - y); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const t = clamp01(1 - (q.z / (GASH / 2)) ** 2);
    const u = abs(q.x - 0.7 * sin(q.z * 0.34)) / ((3.6 + 0.9 * sin(q.z * 0.9)) * t ** 0.7 + 0.01);
    return u > 1 ? BLOOD[q.ny > 0.5 ? 3 : 1] : EMBER[u < 0.34 ? 0 : u < 0.72 ? 1 : 2];
  },
});

/* ------------------------------------------------------------ what she keeps in the chapel ------------------------------------------------------------ */

/** A leaf of the litany, lying down, its first line toward her (-z); and the same when it has been read. */
export const LEAF = { wide: 19.6, long: 32 };
const letters = (x, z) => {
  const line = floor((z + 40) / 4);
  const v = wrap(z, 4);
  if (abs(x) > 14.4 || v < 1 || v > 3.2) return false;
  // Words, with gaps between them; and the first letter of a leaf is as large as a hand.
  const word = vnoise(floor((x + 50) / 5) * 1.7, line * 2.3, 0, 1622);
  return word > 0.3 && wrap(x + line, 5) > 1 && (wrap(x + line, 1.9) < 1.05 || (v > 1.9 && v < 2.5));
};
const leaf = (hot) => () => ({
  K: 1.1, box: [-21, 21, 0, 2.4, -LEAF.long / 2, LEAF.long / 2], blend: 0.1, core: VELLUM[1],
  shapes: [{ tag: 'leaf', hard: true, d: (x, y, z) => { const lift = 0.6 + 0.4 * sin(z * 0.39) + 0.02 * max(0, abs(x) - 13) ** 2; return max(abs(y - lift) - 0.46, abs(x) - LEAF.wide - 0.5 * sin(z * 1.3) - 0.4 * sin(z * 3.1), abs(z) - LEAF.long / 2); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, z } = q;
    if (q.ny < 0.2 && abs(x) < 18) return VELLUM[1];
    const e = LEAF.wide - abs(x);
    if (abs(e - 3.2) < 0.55) return hot ? EMBER[2] : BLOOD[3];
    if (letters(x, z)) return hot ? EMBER[vnoise(x * 0.5, 1, z * 0.5, 1624) > 0.6 ? 0 : 1] : floor((z + 40) / 4) % 4 ? INK : BLOOD[2];
    const n = vnoise(x * 0.24, 1, z * 0.24, 1626);
    return hot ? [0x5a2a20, 0x7a3c2c, 0x9a5a40][floor(n * 3)] : VELLUM[e < 1.2 ? 2 : n > 0.62 ? 5 : 4];
  },
});
/** What is left on the roll. */
const roll = () => ({
  K: 1.4, box: [-24.6, 24.6, -4.6, 4.6, -4.6, 4.6], blend: 0.1, core: VELLUM[1],
  shapes: [{ tag: 'roll', hard: true, d: (x, y, z) => max(hypot(y, z) - 4, abs(x) - LEAF.wide) }, path('silver', [[-23, 0, 0], [23, 0, 0]], 0.9, 0.9, H), ...both((s) => [ell('silver', [s * 23, 0, 0], 1.6, H), hoop('silver', [s * 20.2, 0, 0], 3.2, 0.7, 'x', H)])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? silverC(q, 0.1) : abs(q.x) > LEAF.wide - 0.7 ? (wave(hypot(q.y, q.z), 1.4) < 0.4 ? VELLUM[1] : VELLUM[3]) : wave(atan2(q.y, q.z) * 1.4 + 0.02 * q.x) < 0.14 ? VELLUM[1] : toneAt(VELLUM, 0.62 + 0.24 * q.ny)),
});
/** A cup: silver, wide in the lip, nine red stones round the bowl of it; and full, or not. */
export const CUP = 14;
const cup = (full) => () => ({
  K: 1.7, box: [-6.6, 6.6, 0, CUP + 0.6, -6.6, 6.6], blend: 0.1, core: SILVER[1],
  shapes: [
    lathe('silver', [0, CUP, 0], [[0, 5.8], [2.6, 5.4], [5, 4.6], [6.6, 2.2], [7.6, 0.9], [8.8, 0.9], [9.4, 1.8], [10.2, 0.9], [12.2, 1.4], [13.2, 4.2], [13.9, 4.6]], 'y', { wall: 0.7 }),
    ...Array.from({ length: NINE }, (_, i) => { const a = (i * TAU) / NINE; return ell('stone', [sin(a) * 5.2, CUP - 3.4, cos(a) * 5.2], 0.78, H); }), ...(full ? [{ tag: 'wine', hard: true, d: (x, y, z) => max(hypot(x, z) - 5.2, abs(y - CUP + 1.1) - 0.4) }] : []),
  ].map((s) => ({ ...s, hard: true })),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'stone' ? EMBER[q.ny > 0 ? 1 : 2] : q.tag === 'wine' ? EMBER[hypot(q.x, q.z) < 2.4 ? 1 : 2] : full && q.y > CUP - 2.6 && vnoise(atan2(q.x, q.z) * 3, 1, 0, 1628) > 0.56 ? BLOOD[4] : silverC(q, 0.06)),
});
/** The vesper bell, down from what it hangs by; and the tongue of it. */
export const BELL = { tall: 26, wide: 13.6, tongue: -22 };
const bell = () => ({
  K: 1.15, box: [-14.6, 14.6, -BELL.tall - 0.6, 6, -14.6, 14.6], blend: 0.1, core: SILVER[1],
  shapes: [
    lathe('bell', [0, 0, 0], [[0, 1], [1, 4], [3, 6], [8, 7.4], [15, 8.4], [20, 10.4], [23.6, 12.8], [BELL.tall, BELL.wide]], 'y', { wall: 1.3 }), ...[2.6, 17.4, 22.4].map((y, i) => hoop('band', [0, -y, 0], [5.8, 9.3, 12][i], 0.62, 'y', H)),
    hoop('band', [0, 1.8, 0], 2.2, 0.9, 'z', H), slab('beam', [0, 4, 0], [11, 1.5, 1.7], 0.3),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'beam') return abs(abs(x) - 8.6) < 0.8 ? SILVER[2] : toneAt([0x140c0c, 0x241615, 0x38241f, 0x50362c], lit(q, wave(z * 0.7 + y * 0.5) < 0.24 ? -0.2 : 0));
    if (hypot(x, z) < 5 && y < -4) return SILVER[0];
    const a = atan2(x, z);
    // There is something written round the waist of it; and it has been weeping.
    if (tag === 'bell' && y < -18.2 && y > -21.4 && wave(a * 8 + 0.4 * sin(y * 2)) < 0.5) return EMBER[2];
    const run = vnoise(a * 4.4, 1, 0, 1630);
    if (tag === 'bell' && run > 0.6 && y < -3.4 && y > -3.4 - (run - 0.6) * 44) return BLOOD[run > 0.74 ? 4 : 2];
    return silverC(q, tag === 'band' ? 0.16 : -0.02);
  },
});
const clapper = () => ({ K: 1.3, box: [-3, 3, BELL.tongue - 4, 1, -3, 3], blend: 0.1, core: SILVER[0], shapes: [path('silver', [[0, 0, 0], [0, BELL.tongue, 0]], 0.7, 0.9, H), ell('silver', [0, BELL.tongue, 0], [2.6, 3, 2.6], H)], paint: (q) => (q.d > 0 ? 0 : silverC(q, 0)) });
/** The rope to it, as long as this down along y. */
export const ROPE = 20;
const rope = () => ({
  K: 1.8, box: [-1, 1, -ROPE, 0, -1, 1], blend: 0.1, core: ROBE[1],
  shapes: [{ tag: 'rope', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.62 - 0.18 * wave(y * 0.5 + (atan2(x, z) / TAU) * 2), abs(y + ROPE / 2) - ROPE / 2) }],
  paint: (q) => (q.d > 0 ? 0 : wave(q.y * 0.5 + (atan2(q.x, q.z) / TAU) * 2) < 0.4 ? LINEN[2] : ROBE[4]),
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = {
  chest, hips, skirt, robe, scapular, head, eyes, veil, nail, spike, handR: grasp, handL: open, bless, holds, crosier, censer, link, puff, beads0: beads(0), beads1: beads(1), token,
  pool, drop, ring, mote, spray0: spray(0), spray1: spray(1), crown, gash, leaf: leaf(false), read: leaf(true), roll, cup: cup(false), full: cup(true), bell, clapper, rope,
};
const SIDES = { arm, fore, sleeve, thigh, shin, foot };
let form = null;
export function marrowenForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], MARROWEN_U, list));
}
