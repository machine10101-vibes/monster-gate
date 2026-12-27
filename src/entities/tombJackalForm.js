import { clamp01, ell, hoop, less, links, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit, palm, worked } from './manForm.js';
import { AMBER, BLUE, BRONZE, CLOTH, GREEN, KOHL, LEAF, PITCH, RED, STONE, TEAL, WOUND, beadsC, bronzeC, goldC, joinTomb, lamplit, letter, mod, pitchC, woundC } from './tombForm.js';

/**
 * The Tomb Jackal, carved in pieces of the stuff of src/entities/tombForm.js. He was a man once, chosen for the guard, dried and
 * poured over with resin, gilded, and given a jackal's mask to wear for good. It has taken: it has ears that turn and a mouth that
 * opens, his skin has grown up over the gold of its edge, and from the hips down he has gone the same way. What he was himself
 * is a head wound in linen inside it, that nobody sees until the end, and whatever is in the jar on his belt.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const JACKAL_BONES = {
  hip: 24.8, waist: 1.4, neck: [0, 14.2, 1.2], shoulder: [6.7, 11.4, -0.1], arm: 8.8, grip: 9.9, wrist: 8.4, leg: [2.9, 0, 0], thigh: 11.4, shin: 10.6, sole: 2.8,
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const TRUNK = loft('flesh', 'y', [
  [-2.6, 0, 0, 3.7, 2.5, 2.5], [0, 0, 0, 3.6, 2.5, 2.4], [2.6, 0, 0.1, 3.9, 2.7, 2.6], [6, 0, 0.3, 5.3, 3.6, 3.3], [9, 0, 0.2, 6.3, 3.9, 3.8], [11.4, 0, -0.1, 6, 3.4, 3.7], [13, 0, 0, 4, 2.6, 2.9], [14.4, 0, 0.3, 2.4, 2.2, 2.2],
]);
const BREAST = pair(ell('flesh', [2.7, 9.2, 2.7], [2.9, 2, 1.5]));
/** How far (x, y, z) is from his ribs, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => min(TRUNK.d(x, y, z), BREAST.d(x, y, z)) - 0.8;
/** From his neck, over whatever it lies on. */
const fromNeck = (x, y, z) => hypot(x, (y - 14.4) * 1.02, z * 0.94);
const COLLAR = [2.9, 7.4];
const drop = (x, z) => 0.55 * abs(cos(atan2(x, z) * 16.5));
/** Where they opened him to take out what is in the jar: on the left side, over the hip, with a plate of gold laid on it. */
const CUT = [-3.4, 2.7, 1.5];
const chest = () => ({
  K: 1.85, box: [-8.6, 8.6, -3.2, 15.4, -6.6, 6.8], blend: 0.9, shell: 0.3, core: PITCH[0],
  shapes: [
    // Dried down onto the ribs.
    worked(TRUNK, (x, y, z) => 0.26 * sin((y + abs(x) * 0.42 - abs(z) * 0.3) * 2.9) * ramp01(1.6, 3.4, abs(x)) * ramp01(3, 4.4, y) * ramp01(10, 8.4, y)), BREAST,
    ...[1.2, 3.3, 5.4].map((y) => pair(ell('flesh', [1.15, y, 2.6 + y * 0.12], [1.05, 0.95, 0.75]))), pair(path('flesh', [[1.4, 13.6, 0.8], [6.2, 12.6, 0.4]], 0.9, 0.7)), path('spine', [[0, -1, -2.6], [0, 5, -3.6], [0, 12, -3.7]], 0.7, 0.6),
    { tag: 'collar', hard: true, d: (x, y, z) => { const r = fromNeck(x, y, z); return max(abs(min(TRUNK.d(x, y, z), BREAST.d(x, y, z)) - 0.55) - 0.5, r - COLLAR[1] - drop(x, z), COLLAR[0] - r); } },
    // What balances it, down his back.
    slab('back', [0, 7.4, -4.5], [1.05, 4.4, 0.5], 0.3), ell('back', [0, 2.8, -4], [1.7, 1.7, 0.6], { hard: true }),
    // A scarab under it with its wings out, over the place where his heart was left.
    ell('scarab', [0, 6.1, 4.5], [1.15, 1.45, 0.9], { hard: true }), pair(path('wing', [[0.8, 5.7, 4.3], [2.7, 5.9, 4.2], [4.7, 7.2, 3.1]], 1.05, 0.35, { hard: true })),
    slab('plate', CUT, [0.55, 1.15, 1], 0.3, { rot: [0, 0.35, 0] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'collar') return beadsC((fromNeck(x, y, z) - COLLAR[0]) / (COLLAR[1] - COLLAR[0]), atan2(x, z), q.ny * 0.16 - 0.04);
    if (tag === 'back') return y < 4.6 ? (hypot(x, y - 2.8) < 0.7 ? RED[2] : goldC(q)) : mod(y, 1.5) < 0.4 ? LEAF[1] : toneAt([BLUE, TEAL, BLUE, RED][floor(mod(y / 1.5, 4))], 0.6 + q.ny * 0.2);
    if (tag === 'scarab') return abs(x) < 0.22 && y < 6.6 ? LEAF[4] : abs(y - 6.8) < 0.24 ? LEAF[4] : toneAt(TEAL, 0.5 + q.ny * 0.34 + q.nz * 0.12);
    if (tag === 'wing') { const t = q.shape.along(x, y, z); return mod(t * 6, 1) < 0.34 ? BLUE[2] : t > 0.8 ? RED[2] : goldC(q); }
    if (tag === 'plate') return hypot((y - CUT[1]) * 1.2, z - CUT[2]) < 0.5 ? KOHL : goldC(q, 0.04);
    // The long stitches that go with it.
    if (x < -2.6 && z > 0 && abs(z - 1.5) < 0.24 + 0.4 * (mod(y, 1.1) < 0.4) && y > 0.2 && y < 5.4) return mod(y, 1.1) < 0.4 ? CLOTH[3] : KOHL;
    if (tag === 'spine') return pitchC(q, mod(y, 1.7) < 0.6 ? -0.2 : 0.1);
    // Bound about the middle.
    if (y < 1.6 + 0.5 * sin(x * 1.3)) return woundC(q, { th: 0.2 }) || pitchC(q);
    return pitchC(q, 0.02, 0.24);
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** What is in there: a man's head, wound in linen. */
const head = () => ({
  K: 1.9, box: [-3.2, 3.2, -3.6, 8, -3.4, 3.8], blend: 0.8, shell: 0.3, core: WOUND[0],
  shapes: [path('neck', [[0, -3, -1.2], [0, 0.6, 0]], 2, 1.9), ell('face', [0, 4.6, -0.3], [2.35, 2.7, 2.6]), ell('face', [0, 2.8, 0.7], [1.8, 1.9, 1.9]), ell('face', [0, 4, 2.4], [0.5, 0.9, 0.6])],
  paint(q) {
    if (q.tag === 'neck') return pitchC(q);
    // Two hollows, and a line where they put his mouth to rights.
    if (q.z > 1 && q.d <= 0 && (hypot(abs(q.x) - 1, q.y - 4.6) < 0.62 || (abs(q.y - 2.4) < 0.24 && abs(q.x) < 1.1))) return KOHL;
    return woundC(q, { ramp: CLOTH, pitch: 1.5, seed: 716, th: 0.3, gone: 0 });
  },
});

/** The headcloth: gold and lapis over black wood, gathered behind. */
const CLOTH_AT = loft('cloth', 'y', [[-3.4, 0, -2.6, 2, 1.2, 1.6], [-1, 0, -2, 3.7, 2, 2.6], [2, 0, -1.4, 4.9, 2.6, 3.4], [5.4, 0, -0.8, 4.9, 3.4, 4], [8, 0, -0.5, 4, 3.8, 3.7], [9.8, 0, -0.6, 2.4, 2.4, 2.3]]);
const MUZZLE = loft('hide', 'z', [[0.8, 0, 4.9, 3.1, 2.6, 2.3], [3.6, 0, 4.7, 2.5, 2.1, 1.9], [6.4, 0, 4, 1.7, 1.6, 1.4], [9.4, 0, 3.5, 1.3, 1.25, 1.05], [11.6, 0, 3.6, 0.95, 0.85, 0.8]]);
const HOLLOW = less(ell('', [0, 2.2, -0.7], [2.9, 6.3, 3.1]));
/** The slant of his eyes, from the corner by the nose out toward the ear. */
const EYE = [[1.7, 5.5, 4], [2.35, 5.85, 3], [2.75, 6.1, 1.9]];
/** Where it was split, and mended with gold: which side, and how it runs. */
const CRACK = [-1, -0.34];
/** Where the edge of the mask lies under his jaw, and round to the ears. */
const edgeOf = (y, z) => z - 1.1 - 0.42 * (y - 1);
const mask = () => ({
  K: 2.05, box: [-6.4, 6.4, -7.6, 11, -8.4, 13.2], blend: 0.8, shell: 0.3, core: PITCH[0],
  shapes: [
    less(ell('hide', [0, 5.6, -0.2], [3.7, 3.9, 4]), HOLLOW), less(cut(MUZZLE, (x, y) => 2.55 - y), HOLLOW), pair(ell('hide', [2.4, 3.9, 2.4], [1.3, 1.5, 1.7])),
    ell('nose', [0, 4.2, 11.9], [1.05, 0.85, 0.9]), path('hide', [[0, 6.6, 3], [0, 5.6, 6.4], [0, 4.7, 10.4]], 0.85, 0.5),
    pair(path('brow', [[0.7, 6.3, 4.7], [2.1, 7.1, 3.8], [3.4, 7.2, 2]], 0.62, 0.55)),
    // Lamps, in gold.
    pair({ ...path('eye', EYE, 0.62, 0.3), hard: true }), pair(path('rim', [[1.5, 5.2, 4], [2.3, 5.15, 3.4], [3, 5.6, 1.9], [3.5, 6.1, 0.9]], 0.36, 0.3, { hard: true })), pair(path('rim', [[1.45, 5.7, 4.3], [2.3, 6.5, 3.4], [3, 6.6, 1.9]], 0.34, 0.3, { hard: true })),
    // Its teeth are its own.
    pair(path('tooth', [[0.85, 2.9, 9.9], [0.95, 1.2, 10.3]], 0.42, 0.16, { hard: true })), ...[4.2, 5.4, 6.6, 7.8].map((z) => pair(path('tooth', [[1.5 - (z - 4) * 0.1, 2.9, z], [1.5 - (z - 4) * 0.1, 2.1, z + 0.1]], 0.42, 0.2, { hard: true }))), pair(path('tooth', [[0.4, 3, 11.4], [0.4, 2.3, 11.6]], 0.3, 0.16, { hard: true })),
    ell('fire', [0, 3.1, 3.2], [1.5, 0.7, 1.1], { hard: true }),
    // The cloth, open before the face, and the two ends of it down over the collar.
    cut({ ...CLOTH_AT, hard: true, d: (x, y, z) => abs(CLOTH_AT.d(x, y, z) - 0.14 * sin(y * 2.6 + z * 0.9)) - 0.52 }, (x, y, z) => min(z - 0.4 + 0.1 * max(0, 5 - y), 8.1 - y)),
    pair(path('lappet', [[4.6, 3.6, 0.2], [4.6, 0, 1.6], [3.9, -3.2, 3.3], [3.5, -5, 4]], 1.25, 1.05, { hard: true })), path('tail', [[0, -2.4, -3], [0, -4.4, -4], [0, -6.8, -4.6]], 1.1, 0.8, { hard: true }),
    hoop('band', [0, 7.9, -0.2], 4.1, 0.55, 'y', { h: 1.5, sq: 1.02 }), ell('stone', [0, 8.1, 4.2], [0.8, 0.9, 0.5], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const ax = abs(x);
    if (tag === 'eye') return lamplit(1.05 - abs(q.shape.along(ax, y, z) - 0.35) * 1.5);
    if (tag === 'fire') return AMBER;
    if (tag === 'rim') return goldC(q, 0.12);
    if (tag === 'tooth') return toneAt(STONE, 0.5 + q.shape.along(ax, y, z) * 0.5);
    if (tag === 'stone') return toneAt(RED, 0.5 + q.ny * 0.4);
    if (tag === 'band') return abs(y - 7.9) < 0.42 && mod(atan2(x, z) * 5, 2) < 1.1 ? toneAt(BLUE, 0.6) : goldC(q, 0.08);
    if (tag === 'cloth' || tag === 'lappet' || tag === 'tail') {
      if (tag === 'lappet' && y < -4.4) return y < -5 ? LEAF[4] : RED[2];
      if (tag === 'tail' && mod(y, 1.3) < 0.5) return LEAF[2];
      // Split here and there: it is wood, painted.
      if (abs(vnoise(x * 0.5, y * 0.24, z * 0.5, 721) - 0.5) < 0.014) return PITCH[1];
      return mod(tag === 'cloth' ? y + z * 0.34 : y, 2.4) < 1.05 ? goldC(q, 0.02) : toneAt(BLUE, lit(q, 0, { base: 0.5, top: 0.3 }));
    }
    if (tag === 'nose') return y < 4.2 && ax > 0.35 && ax < 0.8 ? KOHL : toneAt(PITCH, 0.3 + q.ny * 0.5);
    if (tag === 'brow') return pitchC(q, 0.12);
    // Whatever faces in is bare wood.
    if (HOLLOW.d(x, y, z) < 0.6 && z < 3.4 && q.ny < 0.3 && y < 7.6 && hypot(x, y - 5.6, z + 0.2) < 3.5) return toneAt(WOUND, 0.24 + vnoise(x * 2, y * 0.3, z, 722) * 0.3);
    // Its edge, in gold, with what has grown up over it.
    const e = edgeOf(y, z);
    if (z < 3.4 && y < 4.6 && abs(e) < 0.55 && vnoise(x * 0.7, y * 0.7, z * 0.7, 723) < 0.62) return goldC(q, 0.06);
    // The line of its lips, the pits its whiskers would stand in, and gold in the cracks somebody once mended.
    if (z > 3.6 && abs(y - 2.95 - (z > 10 ? (z - 10) * 0.2 : 0)) < 0.32 && ax > 0.5) return RED[0];
    if (z > 7 && z < 10.4 && ax > 0.8 && mod(z, 0.95) < 0.42 && mod(y + (floor(z / 0.95) % 2) * 0.5, 1) < 0.42 && y > 3.3 && y < 4.8) return PITCH[0];
    if (x * CRACK[0] > 0 && z > 2 && abs(y - 4.4 - (z - 6) * CRACK[1] - 0.7 * sin(z * 1.5)) < 0.26 && z < 9) return LEAF[3];
    return pitchC(q, 0.08);
  },
});
export const JAW = [0, 2.55, 1.6];
const JAW_FORM = loft('hide', 'z', [[-0.4, 0, -0.5, 2.1, 0.9, 1.3], [2.6, 0, -0.6, 1.75, 0.7, 1.15], [5.6, 0, -0.5, 1.2, 0.55, 0.9], [8.6, 0, -0.3, 0.8, 0.5, 0.65]]);
const chops = () => ({
  K: 2.1, box: [-2.8, 2.8, -2.6, 2.4, -1.2, 9.8], blend: 0.6, core: PITCH[0],
  shapes: [JAW_FORM, pair(path('tooth', [[0.65, 0, 7.7], [0.8, 1.35, 8]], 0.36, 0.14, { hard: true })), ...[2.4, 3.6, 4.8, 6].map((z) => pair(path('tooth', [[1.3 - (z - 2) * 0.12, 0, z], [1.3 - (z - 2) * 0.12, 0.6, z]], 0.34, 0.16, { hard: true }))), ell('tongue', [0, 0.1, 4.4], [0.7, 0.4, 3], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? STONE[4] : q.tag === 'tongue' ? RED[1] : q.ny > 0.6 ? RED[0] : pitchC(q, 0.06)),
});
/** Where its ears stand, and where the ring goes through the left one. */
export const EAR = [2.5, 8, -0.4];
export const RING = [-1.9, 6.4, -0.3];
const EAR_L = 11.4;
/** Half as wide as this, `t` of the way up; and hollowed out before. */
const leafAt = (t) => 1.9 * sin(PI * (0.16 + 0.84 * clamp01(t)) ** 0.8) ** 0.75 * (1 - 0.18 * t);
const ear = (s) => ({
  K: 2.05, box: s > 0 ? [-2.6, 4, -1, EAR_L + 0.8, -2.4, 1.8] : [-4, 2.6, -1, EAR_L + 0.8, -2.4, 1.8], blend: 0.3, core: PITCH[0],
  shapes: [
    { tag: 'ear', hard: true, d: (x, y, z) => { const t = y / EAR_L; const u = x - s * (0.1 + 1.3 * t * t); const w = leafAt(t) - (s > 0 ? max(0, 1.5 - hypot(y - 7.4, u - 1.9) * 1.4) : 0); return max(abs(u) - w, abs(z + 0.5 * t - 0.26 * u * u + 0.5) - 0.42, -0.6 - y, y - EAR_L); } },
    ell('root', [0, 0.1, -0.2], [1.5, 1.3, 1.4]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'root') return pitchC(q, 0.04);
    const t = q.y / EAR_L;
    const u = q.x - s * (0.1 + 1.3 * t * t);
    if (q.nz < 0.4) return pitchC(q, 0.04);
    const rim = leafAt(t) - abs(u);
    if (rim < 0.45) return LEAF[3];
    // Painted red within, and the veins drawn in.
    if (abs(abs(u) - 0.5 - t * 0.2) < 0.2 && t > 0.1 && t < 0.8) return RED[0];
    return toneAt(RED, 0.3 + rim * 0.12 + t * 0.12);
  },
});
const ring = () => ({ K: 2.3, box: [-1.9, 1.9, -3.8, 0.8, -0.8, 0.8], blend: 0.1, core: LEAF[1], shapes: [hoop('ring', [0, -1.5, 0], 1.4, 0.36, 'z'), ell('bead', [0, -3, 0], [0.55, 0.6, 0.55], { hard: true })], paint: (q) => (q.d > 0 ? 0 : q.tag === 'bead' ? TEAL[2] : goldC(q, 0.14)) });

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const PELVIS = loft('flesh', 'y', [[-4.4, 0, 0, 2.6, 2.2, 2.4], [-1.4, 0, 0, 3.9, 2.9, 3], [1.4, 0, 0, 3.7, 2.6, 2.6], [2.6, 0, 0, 3.5, 2.4, 2.4]]);
const hips = () => ({
  K: 1.85, box: [-5.6, 5.6, -5, 3, -5, 5.4], blend: 0.8, core: PITCH[0],
  shapes: [PELVIS, { tag: 'belt', hard: true, d: (x, y, z) => max(abs(PELVIS.d(x, y, z) - 0.7) - 0.6, abs(y - 0.7 + 0.05 * z) - 1.15) }, ell('knot', [0, 0.7, 3.8], [1.7, 1.45, 0.8], { hard: true }), hoop('hook', [-4.6, -0.6, 1.6], 0.7, 0.28, 'x')],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'belt') { const e = abs(y - 0.7 + 0.05 * z); return e > 0.72 ? goldC(q, 0.1) : mod(atan2(x, z) * 7, 2) < 1.1 ? toneAt(mod(atan2(x, z) * 3.5, 2) < 1 ? BLUE : TEAL, 0.6) : LEAF[2]; }
    // An eye, that sees behind him what he does not.
    if (tag === 'knot') { const [u, v] = [abs(x), y - 0.6]; return v < 0.5 && v > -0.45 && u < 1.1 ? (u < 0.4 ? KOHL : STONE[4]) : v >= 0.5 && v < 1 && u < 1.3 ? KOHL : goldC(q, 0.1); }
    return tag === 'hook' ? goldC(q) : pitchC(q);
  },
});
/** The kilt: pleated all the way round, wrapped to the front, with a stiff apron of beads before it. */
const BELL = loft('linen', 'y', [[-12, 0, 0, 7.7, 6, 6.4], [-8, 0, 0, 7.3, 5.8, 6], [-4, 0, 0, 6.8, 5.3, 5.3], [-1.2, 0, 0, 5.6, 4.3, 4.3], [1, 0, 0, 4.3, 3.3, 3.3]]);
const PLEATS = 22;
/** It is cut away toward the front, where the ends of it cross. */
const kiltHem = (x, z) => { const a = abs(atan2(x, z)); return -9.6 + 2.6 * max(0, 1 - a / 0.9) ** 1.4 - 0.5 * ramp01(1.6, 3, a); };
const APRON = [1.5, 2.9, -10.6];
const apronAt = (y) => APRON[0] + (APRON[1] - APRON[0]) * clamp01(-y / 11);
const skirts = () => ({
  K: 1.85, box: [-8.6, 8.6, -11.6, 1, -7.4, 8], blend: 0.1, core: CLOTH[0],
  shapes: [
    { tag: 'linen', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.22 * sin(atan2(x, z) * PLEATS)) - 0.46, y - 0.4, kiltHem(x, z) - y) },
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 1.1) - 0.42, abs(x) - apronAt(y), y + 0.4, APRON[2] + 0.35 * abs(x) - y, -z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'apron') {
      const e = min(apronAt(y) - abs(x), y - APRON[2] - 0.35 * abs(x));
      if (e < 0.5) return goldC(q, 0.1);
      if (y > -1.4) return LEAF[3];
      // Beads in chevrons, and two cobras down the sides of them.
      const v = y + abs(x) * 0.55;
      const row = floor(v / 1.35);
      if (mod(v, 1.35) < 0.36) return LEAF[1];
      return toneAt([BLUE, TEAL, BLUE, RED][mod(row, 4)], 0.56 + q.ny * 0.2 + (mod(x * 1.1 + row * 0.5, 1) < 0.24 ? -0.26 : 0.05));
    }
    const h = y - kiltHem(x, z);
    if (BELL.d(x, y, z) < -0.3) return toneAt(CLOTH, 0.22);
    if (h < 0.6) return LEAF[3];
    if (h > 1.3 && h < 1.8) return BLUE[2];
    // Old: brown along the folds and stained up from the hem.
    const stain = vnoise(x * 0.3, y * 0.3, z * 0.3, 731) > 0.7 - 0.2 * ramp01(-4, -10, y);
    return toneAt(stain ? WOUND : CLOTH, lit(q, 0.1 + 0.24 * sin(atan2(x, z) * PLEATS) - 0.1 * clamp01(-y / 11) + (stain ? 0.16 : 0), { mottle: 0.1 }));
  },
});
/** A jackal's brush, in three lengths, capped with gold. */
export const TAIL = { at: [0, -0.6, -3], lengths: [5.2, 5.2, 5.4] };
const tail = (i) => () => {
  const L = TAIL.lengths[i];
  const [r0, r1] = [[0.9, 1.35], [1.45, 1.8], [1.75, 0.7]][i];
  return {
    K: 1.8, box: [-2.8, 2.8, -L - 2.4, 1.6, -2.8, 2.8], blend: 0.5, core: PITCH[0],
    shapes: [
      path('brush', [[0, 0, 0], [0, -L, 0]], r0, r1),
      ...(i ? [0, 1, 2, 3, 4].map((k) => { const a = k * 1.26 + i; const y = -(k % 3) * L * 0.28 - 0.4; return path('lock', [[sin(a) * r0 * 0.7, y, cos(a) * r0 * 0.7], [sin(a) * (r0 + 0.6), y - L * 0.36, cos(a) * (r0 + 0.6)], [sin(a) * (r0 + 0.5), y - L * 0.55, cos(a) * (r0 + 0.5)]], 0.8, 0.2, { hard: true }); }) : []),
      ...(i === 2 ? [ell('cap', [0, -L - 0.4, 0], [1, 1.5, 1], { hard: true }), hoop('cap', [0, -L + 0.8, 0], 1.15, 0.4)] : []),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'cap' ? goldC(q, 0.08) : toneAt(PITCH, clamp01(lit(q, 0.02, { base: 0.42, top: 0.22, mottle: 0.1 }) + 0.14 * sin(atan2(q.x, q.z) * 6 + q.y * 0.5)))),
  };
};

/** What they took out of him, in a jar with his own likeness for a lid; hung from his belt by a chain. */
export const JAR_AT = [-5.3, -1, 1.7];
/** From the hook to the middle of it. */
export const JAR = { mid: [0, -5.4, 0], r: 1.75 };
const jar = () => ({
  K: 2.1, box: [-2.4, 2.4, -8.8, 0.6, -2.4, 3.4], blend: 0.4, core: TEAL[0],
  shapes: [
    ...links('chain', [0, 0, 0], [0, -1.6, -0.3], 0, 0.42), loft('stone', 'y', [[-8.3, 0, 0, 1.05, 1.05, 1.05], [-6.6, 0, 0, 1.45, 1.45, 1.45], [-5, 0, 0, 1.75, 1.75, 1.75], [-4, 0, 0, 1.45, 1.45, 1.45]], { hard: true }), hoop('band', [0, -4, 0], 1.35, 0.4),
    ell('lid', [0, -2.9, 0], [1.2, 1.25, 1.2]), path('lid', [[0, -3, 0.8], [0, -3.3, 2.6]], 0.75, 0.4), pair(path('lid', [[0.65, -2.2, -0.2], [0.9, -0.7, -0.3]], 0.5, 0.16, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'chain' || tag === 'band') return goldC(q, 0.06);
    if (tag === 'lid') return z > 0.5 && hypot(abs(x) - 0.6, y + 2.7) < 0.36 ? LEAF[4] : pitchC(q, 0.1);
    // Green glaze, written on before, and cracked behind.
    if (z > 0.6 && abs(x) < 0.8 && y < -4.9 && y > -7.6) return mod(y, 0.95) < 0.45 ? KOHL : LEAF[4];
    if (abs(x - 0.6 - 0.4 * sin(y * 2.2)) < 0.14 && z < 0) return KOHL;
    return toneAt(TEAL, lit(q, 0.1, { mottle: 0.12 }));
  },
});

const thigh = (s) => ({
  K: 1.8, box: [-4.2, 4.2, -12.6, 3, -4, 4.4], blend: 1, shell: 0.3, core: PITCH[0],
  shapes: [loft('flesh', 'y', [[-11.6, 0, 0.3, 1.5, 1.7, 1.5], [-8, s * 0.1, 0.3, 1.9, 2.2, 1.9], [-4, s * 0.1, 0.2, 2.35, 2.7, 2.4], [-1.6, 0, 0.1, 2.4, 2.7, 2.6], [1, 0, 0, 1.3, 1.6, 1.7]]), path('flesh', [[s * 0.6, -1, 2], [s * 0.4, -6, 2.2], [0, -10.6, 1.4]], 0.9, 0.5)],
  // Under the kilt he has another: what presses out through the pleats as he strides is linen.
  paint: (q) => (q.y < -7.2 ? woundC(q, { seed: 717, th: 0.3 }) || pitchC(q) : toneAt(CLOTH, lit(q, 0.16 + 0.2 * sin(atan2(q.x, q.z) * 7)))),
});
const GREAVE = loft('gold', 'y', [[-4.8, 0, -1.3, 1.7, 1.6, 1.4], [-2.4, 0, -0.4, 2, 2, 1.8], [0.4, 0, 0.4, 2.1, 2.1, 1.8], [1.6, 0, 0.6, 1.7, 1.9, 1.4]]);
const shin = () => ({
  K: 1.9, box: [-3.2, 3.2, -11.8, 2.6, -4.8, 3.6], blend: 0.8, shell: 0.3, core: PITCH[0],
  shapes: [
    // Forward again from the hock, as a dog's is.
    path('flesh', [[0, 0.5, 0.2], [0, -2.6, -0.5], [0, -5.4, -1.9]], 1.75, 1.15), path('wound', [[0, -5.4, -1.9], [0, -8, -1], [0, -10.8, 0]], 1.1, 0.95), path('flesh', [[0, -3.4, -1.6], [0, -5.4, -2.9]], 0.7, 0.75),
    { tag: 'gold', hard: true, d: (x, y, z) => max(abs(GREAVE.d(x, y, z) - 0.12) - 0.4, abs(y + 1.7) - 2.9 + 0.5 * abs(x), -0.2 - z - 0.22 * (y + 1.7) * 0.6) },
    hoop('band', [0, -8.8, -0.65], 1.2, 0.5, 'y', { h: 1.5 }), hoop('ring', [0, -10, -0.3], 1.25, 0.36),
  ],
  paint(q) {
    if (q.d > 0 && q.tag !== 'wound') return 0;
    if (q.tag === 'gold') { const e = 2.9 - 0.5 * abs(q.x) - abs(q.y + 1.7); return e < 0.5 ? LEAF[4] : abs(abs(q.x) - 0.9) < 0.2 ? LEAF[1] : letter(q.x * 1.2, q.y, 7) && abs(q.x) < 0.8 ? BLUE[1] : goldC(q); }
    if (q.tag === 'band') return mod(atan2(q.x, q.z + 0.65) * 4, 2) < 1.1 && abs(q.y + 8.8) < 0.45 ? RED[2] : goldC(q, 0.08);
    if (q.tag === 'ring') return goldC(q, 0.1);
    return q.tag === 'wound' ? woundC(q, { seed: 718, pitch: 1.8, th: 0.3 }) || pitchC(q) : pitchC(q, 0.04);
  },
});
/** Four toes, and a cap of gold on every claw. */
const TOES = [[-1.45, 3.9], [-0.5, 5], [0.5, 5], [1.45, 3.9]];
const foot = (s) => ({
  K: 1.95, box: [-3.2, 3.2, -3, 2.4, -3, 7.6], blend: 0.7, core: PITCH[0],
  shapes: [
    path('hide', [[0, 0.6, -0.1], [0, -0.9, 0.7]], 1.15, 1.45), ell('hide', [s * 0.1, -1.6, 1.5], [1.9, 1.15, 2.2]), ell('hide', [0, -1.9, -0.6], [1.1, 0.9, 1.2]),
    ...TOES.flatMap(([x, z]) => [path('hide', [[x * 0.8, -1.4, 1.8], [x, -1.3, z - 1], [x, -2, z]], 0.8, 0.72), path('claw', [[x, -1.8, z + 0.3], [x * 1.04, -1.9, z + 1.1], [x * 1.05, -2.6, z + 1.8]], 0.56, 0.2, { hard: true })]),
  ].map((o) => cut(o, (x, y) => -2.81 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? goldC(q, 0.1) : pitchC(q, 0.05)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const arm = (s) => ({
  K: 1.85, box: [-3.8, 3.8, -10, 3.6, -3.4, 3.4], blend: 0.8, shell: 0.3, core: PITCH[0],
  shapes: [
    ell('flesh', [s * 0.4, -0.6, 0], [2.4, 2.9, 2.5]), loft('flesh', 'y', [[-9.4, 0, 0, 1.4, 1.5, 1.5], [-6.6, 0, 0.1, 1.6, 1.8, 1.7], [-3.6, s * 0.1, 0.2, 1.8, 2.1, 1.9], [0, s * 0.2, 0, 2, 2.2, 2.2]]),
    hoop('band', [s * 0.05, -4.9, 0.1], 1.8, 0.55, 'y', { h: 1.9, sq: 1.08 }), ell('stone', [s * 1.9, -4.9, 0.2], [0.6, 0.8, 0.8], { hard: true }),
  ],
  paint: (q) => (q.d > 0 && q.tag !== 'flesh' ? 0 : q.tag === 'stone' ? TEAL[2] : q.tag === 'band' ? (abs(q.y + 4.9) < 0.34 ? (mod(atan2(q.x, q.z) * 4, 2) < 1 ? BLUE[2] : RED[2]) : goldC(q, 0.08)) : pitchC(q, 0.03, 0.22)),
});
const VAMBRACE = loft('gold', 'y', [[-7.6, 0, 0, 1.35, 1.45, 1.35], [-4.6, 0, 0, 1.75, 1.85, 1.75], [-1.8, 0, 0, 2.05, 2.1, 2.05]]);
const fore = (s) => ({
  K: 1.95, box: [-3.2, 3.2, -9.4, 2.4, -3.2, 3.2], blend: 0.7, shell: 0.3, core: PITCH[0],
  shapes: [
    loft('wound', 'y', [[-8.6, 0, 0, 1, 1.1, 1], [-5.5, 0, 0, 1.3, 1.4, 1.3], [-2.4, 0, 0, 1.65, 1.75, 1.65], [0.4, 0, 0, 1.55, 1.6, 1.6], [1.4, 0, 0, 1.2, 1.3, 1.3]]),
    { tag: 'gold', hard: true, d: (x, y, z) => max(abs(VAMBRACE.d(x, y, z) - 0.1 * sin(y * 4.2)) - 0.42, -7.2 - y, y + 2.2 + 0.4 * cos(atan2(x, z) - s * PI / 2)) },
  ],
  paint(q) {
    if (q.tag === 'gold') return q.d > 0 ? 0 : q.y < -6.6 || q.y > -2.9 ? toneAt(BLUE, 0.6 + q.ny * 0.2) : s * q.x > 0.9 && letter(q.z * 1.2, q.y * 1.1, 9) ? RED[1] : goldC(q, 0.05);
    return woundC(q, { seed: 720 + s, th: 0.3 }) || pitchC(q);
  },
});
/** The right is shut on the hilt. A stall of gold on every finger. */
export const FINGERS = [0, -2.6, 0];
const hand = (s) => ({
  K: 2.25, box: [-2.6, 2.6, -5.4, 2.6, -2.8, 3.4], blend: 0.5, core: PITCH[0],
  shapes: [...(s > 0 ? fist(1, 1.04) : palm(-1, 1.02)), ...(s > 0 ? [] : [-1.08, -0.36, 0.36, 1.06].map((z, i) => path('claw', [[0.5, (-3.2 + abs(i - 1.6) * 0.3) * 1.02, z * 1.1], [0.9, -4.7 + abs(i - 1.6) * 0.3, z * 1.16]], 0.5, 0.18, { hard: true })))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'claw') return goldC(q, 0.1);
    if (q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.66) return goldC(q, 0.06);
    return pitchC(q, 0.06 - q.crease * 0.1);
  },
});
/** The end of a wrapping that has come loose. */
export const STRIP = 7.6;
const strip = () => ({
  K: 1.9, box: [-1.4, 1.4, -STRIP - 0.4, 0.6, -1.2, 1.2], blend: 0.1, core: WOUND[0],
  shapes: [{ tag: 'strip', hard: true, d: (x, y, z) => max(abs(z - 0.45 * sin(y * 0.9)) - 0.32, abs(x - 0.3 * sin(y * 0.6)) - 0.95, y - 0.3, -STRIP + 1.1 * vnoise(x * 1.6, 0, 0, 741) - y) }],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x - 0.3 * sin(q.y * 0.6)) > 0.7 ? WOUND[1] : letter(q.x * 1.6, q.y * 1.3, 11) ? WOUND[1] : toneAt(WOUND, 0.6 + 0.2 * sin(q.y * 0.9 + 1))),
});

/* ------------------------------------------------------------ the khopesh ------------------------------------------------------------ */

/** The middle of the blade, [how far up, how far forward]: straight from the hilt, then round like a sickle, and its point turned back. */
const LINE = [[4.4, 0], [9, -0.3], [13, -0.5], [16.4, 0.7], [20, 3.1], [24, 4.6], [28, 4.2], [31.4, 2], [33.6, -0.8]];
/** Half as broad as this, all the way up. */
const broad = (t) => 1.05 + 0.95 * ramp01(0.3, 0.62, t) - 0.9 * ramp01(0.88, 1, t);
export const KHOPESH = { line: LINE, tip: 33.6, butt: -5.4 };
const lineAt = (() => {
  let total = 0;
  const seg = LINE.slice(1).map(([y, z], i) => { const [a, b] = LINE[i]; const len = hypot(y - a, z - b); const s = { a, b, u: (y - a) / len, v: (z - b) / len, len, from: total }; total += len; return s; });
  const out = { t: 0, off: 0, d: 0 };
  return (y, z) => {
    let best = 1e9;
    for (const s of seg) {
      const k = clamp01(((y - s.a) * s.u + (z - s.b) * s.v) / s.len) * s.len;
      const [p, r] = [y - s.a - s.u * k, z - s.b - s.v * k];
      const d = hypot(p, r);
      if (d < best) { best = d; out.t = (s.from + k) / total; out.off = Math.sign(r * s.u - p * s.v) * d; out.d = d; }
    }
    return out;
  };
})();
const khopesh = () => ({
  K: 2.05, box: [-1.9, 1.9, -7, 35, -4, 8], blend: 0.2, core: GREEN[0], skin: 0.7,
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const { t, d } = lineAt(y, z); const e = broad(t) - d; return max(-e, abs(x) - 0.2 - 0.42 * clamp01(e / 1.1) - (abs(d) < 0.3 && t > 0.24 && t < 0.9 ? 0.16 : 0)); } },
    path('grip', [[0, -4.4, 0], [0, 3, 0]], 0.85, 0.85, { hard: true }), { tag: 'flare', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.9 - 0.8 * clamp01((-4 - y) / 1.8) ** 1.5, y + 3.8, -6 - y) },
    // A cobra goes up the back of it from the guard.
    ell('guard', [0, 3.9, 0], [1.35, 0.95, 2.1], { hard: true }), path('cobra', [[0, 4.4, -1.4], [0, 6.6, -2.4], [0, 8.6, -1.5], [0, 10.6, -2.1], [0, 12, -2.9]], 0.62, 0.5, { hard: true }), ell('cobra', [0, 10.2, -2.3], [0.95, 1.4, 0.6], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'grip') return toneAt(WOUND, 0.44 + q.nz * 0.1 - (mod(y + atan2(x, z) * 0.2, 1.1) < 0.34 ? 0.4 : 0));
    if (tag === 'flare') return y < -5.6 && hypot(x, z) < 1.1 ? RED[2] : goldC(q, 0.04);
    if (tag === 'guard' || tag === 'cobra') return tag === 'cobra' && y > 9.4 && y < 11 && abs(x) > 0.5 && mod(y, 0.8) < 0.4 ? TEAL[2] : goldC(q, 0.06);
    const { t, off, d } = lineAt(y, z);
    const e = broad(t) - d;
    // Only the outside of the hook is ground, and that is bright.
    if (off > 0 && t > 0.36 && e < 0.62) return BRONZE[5];
    if (off > 0 && t > 0.34 && e < 1.2) return toneAt(BRONZE, 0.66 + (vnoise(y * 2, z, 0, 742) - 0.5) * 0.3);
    if (d < 0.3 && t > 0.24 && t < 0.9) return LEAF[mod(t * 40, 1) < 0.3 ? 1 : 3];
    if (t < 0.34 && t > 0.1 && letter(z * 1.5 + 0.4, y * 1.2, 13)) return LEAF[3];
    return bronzeC(q, 0.04, off < 0 ? 0.74 : 0.6);
  },
});

/** Where the pieces that are his own hang. */
export const JACKAL_AT = { jaw: JAW, ear: EAR, ring: RING, jar: JAR_AT, tail: TAIL.at };
const PIECES = { chest, head, mask, chops, ring, hips, skirts, jar, strip, khopesh, tail0: tail(0), tail1: tail(1), tail2: tail(2), arm, fore, hand, thigh, shin, foot, ear };
let form = null;
export function tombJackalForm() {
  return (form ||= joinTomb(PIECES, ['chest', 'head', 'mask', 'chops', 'ring', 'hips', 'skirts', 'jar', 'strip', 'khopesh', 'tail0', 'tail1', 'tail2'], ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'ear']));
}
