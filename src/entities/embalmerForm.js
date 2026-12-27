import { hash3 } from '../engine/voxel.js';
import { clamp01, ell, hoop, less, links, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit } from './manForm.js';
import { AMBER, BLUE, CLOTH, EMBER, GREEN, KOHL, LAMP, LEAF, NOON, PITCH, RED, STONE, TEAL, WOUND, bronzeC, goldC, joinTomb, letter, mod, woundC } from './tombForm.js';

/**
 * The Embalmer, carved in pieces of the stuff of src/entities/tombForm.js. He wrapped everybody else in the tomb, and then himself,
 * and it shows: it is coming off him in ends, and he never got round to closing the cut in his side, so that the scarabs have moved
 * in. Over it he has a leopard's skin, as those priests did, and a gold face with a smile painted on it later; his hooks and
 * needles are stuck through the knot of linen at the back of his head, and what he took out of his betters is on his back, in jars.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const EMBALMER_BONES = {
  hip: 22, waist: 1.6, neck: [0, 12.6, 3.8], shoulder: [5.7, 10.4, 0.8], arm: 9.4, grip: 10.2, wrist: 10.2, leg: [2.5, 0, 0], thigh: 10.2, shin: 9.6, sole: 2.2,
};

const PELT = [0x4c2a10, 0x7e4c1c, 0xb0742c, 0xd69c48, 0xefc67c, 0xfae4b4];
const WOOD = [0x24140a, 0x3e2412, 0x5e3a1e, 0x80542e, 0xa67644];
const woodC = (q, more = 0) => (q.d > 0 ? 0 : toneAt(WOOD, lit(q, more + 0.16 * sin(q.x * 0.7 + q.y * 0.5 + q.z * 2.6), { mottle: 0.16 })));
/** A leopard's: rings of black with the middle of them darker than the rest. */
function peltC(q, more = 0) {
  if (q.d > 0) return 0;
  const S = 2.5;
  const [i, j, k] = [floor(q.x / S), floor(q.y / S), floor(q.z / S)];
  const o = (n) => (hash3(i, j, k * 7 + n, 751) - 0.5) * 0.5;
  const r = hypot(q.x - (i + 0.5 + o(1)) * S, q.y - (j + 0.5 + o(2)) * S, (q.z - (k + 0.5) * S) * 0.6);
  const l = lit(q, more + (vnoise(q.x * 2, q.y * 0.8, q.z * 2, 752) - 0.5) * 0.16, { base: 0.56, top: 0.26, front: 0.08, mottle: 0.08 });
  if (r > 0.62 && r < 0.98 && hash3(floor(q.x * 1.1), floor(q.y * 1.1), floor(q.z * 1.1), 753) > 0.3) return PITCH[2];
  return toneAt(PELT, r <= 0.62 ? l - 0.22 : l);
}
/** His wrappings: older ones under, and here and there one that he wrote on. */
const wrapC = (q, seed, o = {}) => {
  const c = woundC(q, { ramp: CLOTH, pitch: 2.4, seed, th: 0.34, gone: 0.05, more: -0.1, ...o });
  return c || (q.d > -0.2 ? 0 : toneAt(WOUND, lit(q, -0.24)));
};

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** Bent forward over his work for so long that he has stayed so. */
const TRUNK = loft('flesh', 'y', [
  [-2.8, 0, 0, 3.4, 2.3, 2.4], [0.4, 0, -0.2, 3.2, 2.1, 2.3], [3.6, 0, -0.6, 4, 2.8, 2.9], [7, 0, -0.6, 5, 3.4, 3.4], [10, 0, 0.3, 4.9, 3, 3.3], [12, 0, 1.6, 3.2, 2.3, 2.7], [13.4, 0, 2.8, 1.9, 1.8, 1.9],
]);
/** How far (x, y, z) is from his ribs, in the space of his chest: what an arm must stay out of. */
export const girth = (x, y, z) => TRUNK.d(x, y, z) - 1.1;
/** The cut nobody was left to sew up. Its middle, and where they live. */
export const CUT = [-2, 3.3, 2];
const slit = (y) => 1.4 * Math.sqrt(max(0, 1 - ((y - CUT[1]) / 3.1) ** 2));
const NEST = ell('', [-1.4, 3.3, 0], [2.3, 2.9, 2.7]);
const OPEN = { ...NEST, d: (x, y, z) => min(NEST.d(x, y, z), z < 0 ? 9 : abs(x - CUT[0] - 0.24 * sin(y * 1.4)) - slit(y)) };
/** From his left shoulder down to his right hip. */
const across = (x, y) => (y - 7.9 + x * 0.78) / 1.27;
const PELT_AT = { ...TRUNK, tag: 'pelt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.62) - 0.52, abs(across(x, y)) - 2.2 - 0.5 * vnoise(x * 0.8, y * 0.8, z * 0.8, 754), y - 12.4) };
const chest = () => ({
  K: 2.1, box: [-7, 7, -3.2, 14.4, -5.8, 7.4], blend: 0.8, shell: 0.3, core: WOUND[0],
  shapes: [
    less(TRUNK, OPEN), ell('glow', [-1.3, 3.3, -0.9], [2.1, 2.6, 1.5], { hard: true }),
    // Those at home.
    ell('bug', [-2.4, 1.9, 1.5], [0.6, 0.55, 0.8], { hard: true }), ell('bug', [-1.3, 4.6, 1.4], [0.6, 0.55, 0.8], { hard: true }),
    // He got as far as the first stitch.
    path('cord', [[-3.6, 5.3, 2.2], [-2.1, 5.7, 3], [-0.6, 5.4, 3]], 0.3, 0.3, { hard: true }), path('cord', [[-0.4, 4.7, 3], [0.1, 3.4, 3.4], [-0.2, 1.2, 3.4]], 0.28, 0.24, { hard: true }),
    PELT_AT,
    // Its head, on his right hip, and a forepaw on his breast.
    ell('cat', [3.7, 2.9, 2.7], [1.5, 1.6, 1.3]), ell('cat', [3.8, 1.6, 3.5], [0.95, 0.9, 1]), pair({ ...ell('ear', [0, 0, 0], [0.5, 0.6, 0.4]), d: () => 9 }), ell('ear', [2.7, 4.3, 2.8], [0.6, 0.7, 0.4], { hard: true }), ell('ear', [5, 4.1, 2.3], [0.5, 0.7, 0.5], { hard: true }),
    path('paw', [[0.6, 5.2, 3], [1.1, 3.4, 3.4], [1, 1.8, 3.3]], 0.85, 0.75), path('paw', [[-4.8, 9, 1.8], [-5.4, 7, 2], [-5.3, 5.4, 2.1]], 0.8, 0.7),
    // What it is held shut with: a scarab of blue stone.
    ell('stone', [-1.4, 9.2, 4.2], [1.05, 1.3, 0.75], { hard: true }), hoop('band', [-1.4, 9.2, 3.9], 1.35, 0.32, 'z'),
    // The two straps of what is on his back.
    ...[-1, 1].map((s) => path('strap', [[s * 3.4, 11.2, -2.6], [s * 3.7, 11.6, 0.6], [s * 3.9, 9.4, 3.4], [s * 4.1, 6.4, 2.8], [s * 4.4, 4.6, -0.6]], 0.55, 0.55, { hard: true, flat: 1.5 })),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'glow') return q.d > 0 ? 0 : z > 0.2 ? (hypot(x + 1.4, y - 3.3) < 1.3 ? LAMP : AMBER) : EMBER;
    if (tag === 'pelt' || tag === 'paw') return tag === 'paw' && q.shape.along(x, y, z) > 0.9 ? KOHL : peltC(q, tag === 'pelt' && abs(across(x, y)) > 2.05 ? -0.16 : 0);
    if (q.d > 0 && tag !== 'flesh') return 0;
    if (tag === 'bug') return abs(x - (y > 3.3 ? -1.3 : -2.4)) < 0.2 ? LEAF[1] : LEAF[4];
    if (tag === 'cat') return y < 1.5 && z > 4 ? KOHL : z > 2.9 && hypot(abs(x - 3.75) - 0.7, y - 3) < 0.36 ? LEAF[4] : peltC(q, 0.06);
    if (tag === 'ear') return KOHL;
    if (tag === 'cord') return CLOTH[4];
    if (tag === 'stone') return abs(x + 1.4) < 0.2 && y < 9.6 ? LEAF[3] : toneAt(BLUE, 0.5 + q.ny * 0.3 + q.nz * 0.2);
    if (tag === 'band') return goldC(q, 0.1);
    if (tag === 'strap') return toneAt(RED, lit(q, -0.1));
    // The edges of the cut, gone dark.
    if (z > 0 && abs(x - CUT[0] - 0.24 * sin(y * 1.4)) < slit(y) + 0.5 && abs(y - CUT[1]) < 3.4) return q.d > 0 ? 0 : WOUND[NEST.d(x, y, z) < 0.3 ? 0 : 1];
    return wrapC(q, 761);
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** The knot his things are stuck in, and how each of them stands there: how far over it leans, how long it is, what it is for. */
const KNOT = [0, 6.8, -2.7];
const PINS = [[-1.25, 7.6, 'hook'], [-0.68, 9, 'spoon'], [-0.1, 10.2, 'needle'], [0.5, 9.2, 'knife'], [1.1, 8, 'fork']];
const pin = ([a, L, what]) => {
  const at = (r, side = 0, z = 0) => [KNOT[0] + sin(a) * r + cos(a) * side, KNOT[1] + cos(a) * r - sin(a) * side, KNOT[2] - 0.5 - r * 0.07 + z];
  const o = { hard: true };
  const rod = path('pin', [at(0), at(L)], 0.34, 0.32, o);
  if (what === 'hook') return [rod, path('pin', [at(L), at(L + 1.3, -0.4), at(L + 1.5, -1.5), at(L + 0.6, -2.1)], 0.34, 0.24, o)];
  if (what === 'spoon') return [rod, ell('pin', at(L + 0.9), [0.85, 1.1, 0.45], o)];
  if (what === 'needle') return [rod, hoop('pin', at(L + 0.7), 0.7, 0.28, 'z')];
  if (what === 'knife') return [rod, path('blade', [at(L), at(L + 1.4, 0.3), at(L + 2.8, 0)], 0.75, 0.2, o)];
  return [rod, path('pin', [at(L), at(L + 0.7, 0.7), at(L + 2, 0.7)], 0.3, 0.2, o), path('pin', [at(L), at(L + 0.7, -0.7), at(L + 2, -0.7)], 0.3, 0.2, o)];
};
const head = () => ({
  K: 2.05, box: [-10.6, 10.6, -3.6, 20, -6, 4], blend: 0.7, shell: 0.3, core: WOUND[0],
  shapes: [path('neck', [[0, -3, -2], [0, 0.8, -0.4]], 1.7, 1.6), ell('face', [0, 4.2, -0.2], [2.7, 3.3, 2.9]), ell('face', [0, 2, 1], [1.8, 1.6, 1.8]), ell('knot', KNOT, [2.1, 1.9, 1.8]), path('knot', [[-2.4, 6.3, -2.2], [0, 7.4, -1.2], [2.4, 6.3, -2.2]], 0.8, 0.8), ...PINS.flatMap(pin)],
  paint(q) {
    if (q.tag === 'pin') return bronzeC(q, -0.14, 0.55);
    if (q.tag === 'blade') return q.d > 0 ? 0 : toneAt(GREEN, 0.7 + q.nz * 0.2);
    if (q.tag === 'knot') return q.d > 0.1 ? 0 : toneAt(CLOTH, lit(q, 0.18 * sin((q.x * 0.8 + q.y) * 3.2)));
    // Two holes, a hole, and a row of teeth: as much of him as the hooks have left.
    if (q.z > 0.6 && q.d <= 0) {
      if (hypot(abs(q.x) - 1.05, (q.y - 4.4) * 0.9) < 0.72 || hypot(q.x, q.y - 3.1) < 0.4) return KOHL;
      if (abs(q.y - 1.7) < 0.55 && abs(q.x) < 1.35) return mod(q.x, 0.62) < 0.18 || abs(q.y - 1.7) < 0.12 ? KOHL : STONE[3];
    }
    return wrapC(q, 762, { pitch: 1.5, gone: 0 });
  },
});

/** A gold face, that was made for somebody else, and bigger. */
const FACE = ell('gold', [0, 3.9, 0.2], [3.7, 5, 4.2]);
const BACK_OF = ell('', [0, 3.9, -0.6], [3.2, 4.6, 4.1]);
/** Its smile: how far up it goes at `ax` from the middle. */
const smile = (ax) => 1.15 + 0.17 * ax * ax;
const wigIn = (x) => 7.9 - 0.14 * x * x;
const mask = () => ({
  K: 2.6, box: [-5.8, 5.8, -5, 10.4, -0.8, 6.8], blend: 0.5, shell: 0.3, core: LEAF[1],
  shapes: [
    cut(less(FACE, BACK_OF), (x, y, z) => 0.4 - z), path('gold', [[0, 5.4, 4], [0, 3.1, 4.9]], 0.46, 0.8), pair(ell('gold', [2, 2.6, 3], [1.05, 0.9, 0.8])), path('gold', [[-1, 0.9, 3.8], [0, 0.7, 4.1], [1, 0.9, 3.8]], 0.5, 0.5),
    pair(path('brow', [[0.7, 6.4, 4], [1.9, 6.8, 3.4], [3.1, 6.2, 2.2]], 0.36, 0.28, { hard: true })), pair(ell('gold', [3.7, 4.4, 0.9], [0.5, 1.2, 0.7])),
    // The front of a wig, in blue and gold, and a king's beard tied on under the chin.
    cut({ ...ell('wig', [0, 4.6, -0.2], [4.4, 5.1, 4.4]), hard: true }, (x, y, z) => max(0.3 - z, wigIn(x) - y)), pair(path('wig', [[4.1, 6.4, 0.9], [4.8, 2.6, 0.9], [4.8, -1, 1.7], [4.3, -3.4, 2.4]], 0.85, 0.85, { hard: true })),
    path('beard', [[0, -0.9, 3.5], [0, -2.6, 4.1], [0, -3.7, 4.7]], 0.62, 0.55, { hard: true }), ell('beard', [0, -3.8, 5], [0.62, 0.62, 0.66], { hard: true }),
    // Somebody of rank, by the snake on the brow.
    path('snake', [[0, 7.8, 3.6], [0, 8.9, 4.4], [0, 8.6, 5.2]], 0.55, 0.4, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const ax = abs(x);
    if (tag === 'wig' && y > 6 && y < wigIn(x) + 0.7) return goldC(q, 0.12);
    if (tag === 'beard' || tag === 'wig') return tag === 'wig' && y < -2.7 ? LEAF[4] : mod(tag === 'beard' ? y - z * 0.3 : ax > 3.4 && y < 6 ? y : x * 0.9 + 0.7, 1.5) < 0.6 ? goldC(q, 0.04) : toneAt(BLUE, lit(q, 0.06));
    if (tag === 'brow') return BLUE[1];
    if (tag === 'snake') return z > 4.9 ? RED[2] : TEAL[2];
    if (q.nz < -0.3) return LEAF[0];
    // Kohl drawn round the eyes and out to the ears; and a long way in, behind each, a little lamp.
    if (z > 1) {
      const [u, v] = [ax - 1.75, y - 4.8 - (ax - 1.75) * 0.14];
      const e = abs(v) - 0.92 * (1 - (u / 1.35) ** 2);
      if (hypot(u + 0.1, v) < 0.42) return NOON;
      if (e < 0 && abs(u) < 1.35) return e < -0.3 ? KOHL : BLUE[0];
      if (u > 1 && u < 2.3 && abs(v + 0.1) < 0.22) return BLUE[0];
    }
    // The smile is not gold. It goes a good deal further than the lips.
    if (z > 1.2) {
      const h = y - smile(ax);
      if (ax < 2.7 && abs(h) < 0.4 - 0.07 * ax) return RED[2];
      if (abs(ax - 2.7) < 0.22 && abs(h) < 0.5) return RED[1];
      if (ax < 2.4 && h < -0.4 && h > -0.72) return LEAF[1];
    }
    // It has been dropped, and mended with pitch.
    const c = x - 1.3 - 0.5 * sin(y * 1.3) - (y - 6) * 0.34;
    if (z > 0.5 && abs(c) < 0.14 && y > 5.8) return PITCH[1];
    return goldC(q, 0.08);
  },
});

/* ------------------------------------------------------------ on his back ------------------------------------------------------------ */

/** The frame, and where each jar stands in it. */
export const RACK_AT = [0, 0, 0];
export const JARS_AT = [[-3, 8.6, -6.2], [3, 8.6, -6.2], [-2.6, 1.9, -6], [2.6, 1.9, -6]];
const rack = () => ({
  K: 1.8, box: [-6.4, 6.4, -0.4, 13, -8.8, -2], blend: 0.1, core: WOOD[0],
  shapes: [
    ...[8.2, 1.5].map((y) => slab('wood', [0, y, -6], [5.2, 0.42, 2], 0.2)), ...[-1, 1].flatMap((s) => [slab('wood', [s * 5.3, 6, -4.6], [0.42, 6.2, 0.42], 0.15), slab('wood', [s * 5.3, 4.6, -7.4], [0.36, 4.4, 0.36], 0.15)]),
    slab('wood', [0, 11.4, -4.6], [5.6, 0.36, 0.36], 0.15), slab('wood', [0, 5, -4.4], [5.2, 0.36, 0.3], 0.15),
    // Rolls of linen between, and a rope round all of it.
    path('roll', [[-4.6, 7, -5.4], [4.6, 7, -5.4]], 0.95, 0.95, { hard: true }), path('rope', [[-5.4, 10.4, -7.4], [0, 9.9, -8.1], [5.4, 10.4, -7.4]], 0.3, 0.3, { hard: true }), path('rope', [[-5.4, 3.6, -7.7], [0, 3.2, -8.2], [5.4, 3.6, -7.7]], 0.3, 0.3, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'roll') return abs(q.x) > 4.2 ? toneAt(CLOTH, mod(hypot(q.y - 7, q.z + 5.4) * 2.4, 1)) : toneAt(CLOTH, lit(q, 0.08 + (mod(q.x, 2.4) < 0.5 ? -0.3 : 0)));
    if (q.tag === 'rope') return mod(q.x, 0.9) < 0.45 ? WOUND[3] : WOUND[1];
    return abs(q.x) > 4.7 && (abs(q.y - 11.4) < 0.7 || abs(q.y - 8.2) < 0.6 || abs(q.y - 1.5) < 0.6) ? LEAF[3] : woodC(q);
  },
});
/** A jar, and whose head is on it: it stands on its foot, and looks behind him. */
export const JAR_R = 1.65;
const LIDS = {
  man: [ell('lid', [0, 5, 0], [1.25, 1.35, 1.25]), cut(ell('hair', [0, 5.2, -0.3], [1.6, 1.6, 1.4]), (x, y, z) => z - 0.4), path('hair', [[0, 4, 1.1], [0, 3.4, 1.4]], 0.4, 0.3)],
  ape: [ell('lid', [0, 5.1, 0], [1.3, 1.25, 1.2]), ell('lid', [0, 4.7, 1.2], [0.75, 0.65, 0.9]), cut(ell('hair', [0, 5, -0.4], [1.75, 1.6, 1.4]), (x, y, z) => z - 0.5)],
  jackal: [ell('lid', [0, 5, 0], [1.2, 1.2, 1.2]), path('lid', [[0, 4.8, 0.8], [0, 4.4, 2.5]], 0.72, 0.42), pair(path('ear', [[0.65, 5.7, -0.2], [0.95, 7.4, -0.4]], 0.5, 0.18, { hard: true }))],
  falcon: [ell('lid', [0, 5.1, 0], [1.25, 1.3, 1.3]), path('beak', [[0, 5, 1], [0, 4.9, 1.8], [0, 4.2, 2]], 0.5, 0.2, { hard: true })],
};
const LID_C = { man: [RED, 0.62], ape: [GREEN, 0.7], jackal: [PITCH, 0.36], falcon: [LEAF, 0.5] };
const jar = (who, ramp) => () => ({
  K: 2, box: [-2.4, 2.4, -0.4, 7.8, -2.4, 3], blend: 0.4, core: ramp[0],
  shapes: [loft('stone', 'y', [[0, 0, 0, 0.95, 0.95, 0.95], [1.4, 0, 0, 1.35, 1.35, 1.35], [2.8, 0, 0, JAR_R, JAR_R, JAR_R], [3.8, 0, 0, 1.3, 1.3, 1.3]], { hard: true }), hoop('band', [0, 3.8, 0], 1.25, 0.36), ...LIDS[who]],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band' || tag === 'beak') return goldC(q, 0.1);
    if (tag === 'hair') return mod(y + z * 0.3, 0.9) < 0.4 ? LEAF[2] : BLUE[1];
    if (tag === 'ear') return PITCH[2];
    if (tag === 'lid') return z > 0.5 && hypot(abs(x) - 0.55, y - 5.3) < 0.34 ? (who === 'man' ? KOHL : LEAF[5]) : who === 'man' && z > 0.8 && abs(y - 4.4) < 0.2 && abs(x) < 0.5 ? KOHL : toneAt(LID_C[who][0], LID_C[who][1] + q.ny * 0.24 + q.nz * 0.1);
    if (z > 0.4 && abs(x) < 0.85 && y > 0.7 && y < 3.2) return letter(x * 1.7, y * 1.9, who.length) ? KOHL : toneAt(ramp, 0.86);
    return toneAt(ramp, lit(q, 0.06, { mottle: 0.12 }));
  },
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const PELVIS = loft('flesh', 'y', [[-3.6, 0, 0, 2.6, 2.1, 2.2], [-1, 0, 0, 3.6, 2.6, 2.7], [1.6, 0, 0, 3.4, 2.3, 2.4], [2.6, 0, 0, 3.2, 2.2, 2.3]]);
const hips = () => ({
  K: 1.85, box: [-5, 5, -4.2, 3.2, -4.4, 5], blend: 0.7, core: WOUND[0],
  shapes: [PELVIS, { tag: 'rope', hard: true, d: (x, y, z) => max(abs(PELVIS.d(x, y, z) - 0.6) - 0.6, abs(abs(y - 0.8 + 0.08 * z) - 0.55) - 0.5) }, ell('knot', [1.4, 0.7, 3.4], [1, 1, 0.8], { hard: true }), path('rope', [[1.4, 0.4, 3.8], [1.9, -1.6, 4.3], [1.7, -3.6, 4.4]], 0.42, 0.42, { hard: true })],
  paint: (q) => (q.d > 0 && q.tag !== 'flesh' ? 0 : q.tag === 'knot' ? toneAt(RED, lit(q, 0.1)) : q.tag === 'rope' ? toneAt(RED, lit(q, mod(atan2(q.x, q.z) * 5 + q.y * 1.2, 1) < 0.4 ? -0.28 : 0.08)) : wrapC(q, 763)),
});
/** Ends of bandage to his ankles, more or less, and before them the roll he keeps his knives in. */
const BELL = loft('strip', 'y', [[-19, 0, -0.4, 5.6, 4.8, 5.6], [-12, 0, -0.2, 5.4, 4.6, 5.2], [-6, 0, 0, 5, 4.2, 4.5], [-1.6, 0, 0, 4.4, 3.5, 3.6], [1, 0, 0, 3.7, 2.8, 2.9]]);
const ENDS = 21;
const endOf = (x, z) => floor((atan2(x, z) / (2 * PI) + 0.5) * ENDS);
const hemOf = (n) => -12.6 - 5.4 * hash3(n, 1, 0, 764);
const ROLL = [2.5, -12.4];
const TOOLS = [[-1.55, 6.8, 0], [-0.55, 8.4, 1], [0.5, 7.4, 2], [1.5, 8, 0]];
const skirts = () => ({
  K: 1.75, box: [-7.4, 7.4, -19, 1.4, -7, 7.2], blend: 0.1, core: WOUND[0],
  shapes: [
    { tag: 'strip', hard: true, d: (x, y, z) => { const n = endOf(x, z); const f = mod((atan2(x, z) / (2 * PI) + 0.5) * ENDS, 1); const h = hemOf(n) + 1.2 * f; return max(abs(BELL.d(x, y, z) - 0.62 * hash3(n, 2, 0, 764) + 0.3 * f) - 0.44, y - 0.6, h - y, y < -5 && hash3(n, 3, 0, 764) < 0.12 ? 9 : -9); } },
    { tag: 'under', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) + 0.9) - 0.42, y - 0.2, -11.4 - 1.6 * vnoise(x * 1.6, 0, z * 1.6, 765) - y) },
    { tag: 'roll', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 1.2) - 0.44, abs(x) - ROLL[0], y + 1, ROLL[1] - y, -z) },
    ...TOOLS.map(([x, L]) => ({ tag: 'tool', hard: true, d: (a, y, z) => max(abs(BELL.d(a, y, z) - 1.9) - 0.46, abs(a - x) - 0.34, abs(y + 6.6) - L / 2, -z) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'roll') return min(ROLL[0] - abs(x), y - ROLL[1], -1 - y) < 0.5 ? LEAF[2] : abs(y + 7.6) < 0.5 ? CLOTH[3] : toneAt(RED, lit(q, -0.12));
    if (tag === 'tool') return abs(y + 7.6) < 0.5 ? CLOTH[4] : y < -7.6 ? woodC(q, 0.1) : bronzeC(q, 0.14, 0.4);
    if (tag === 'under') return toneAt(WOUND, lit(q, -0.2));
    const n = endOf(x, z);
    if (BELL.d(x, y, z) - 0.62 * hash3(n, 2, 0, 764) < -0.5) return WOUND[1];
    const r = hash3(n, 4, 0, 764);
    const old = r < 0.34 ? WOUND : CLOTH;
    const f = mod((atan2(x, z) / (2 * PI) + 0.5) * ENDS, 1);
    if (f < 0.12) return old[0];
    // Written on, and stained by what he works with.
    if (r > 0.72 && f > 0.3 && f < 0.75 && y < -3 && letter((f - 0.5) * 4, y * 1.1, n)) return WOUND[1];
    return toneAt(old, lit(q, (r - 0.5) * 0.2 + 0.14 - 0.26 * ramp01(-9, -18, y) - (vnoise(x * 0.4, y * 0.3, z * 0.4, 766) > 0.7 ? 0.24 : 0)));
  },
});
/** The leopard's tail, down behind him. */
export const TAIL_AT = [3.2, 2.2, -3.4];
const tail = () => ({
  K: 1.8, box: [-1.8, 1.8, -15.6, 1, -2.4, 1.8], blend: 0.1, core: PELT[1],
  shapes: [path('pelt', [[0, 0, 0], [0.3, -5, -0.8], [-0.2, -10, -0.7], [0.1, -14, 0.2]], 0.95, 0.85)],
  paint: (q) => (q.d > 0 ? 0 : q.y < -12.4 || mod(q.y, 3) < 0.8 * clamp01(-q.y / 7) + 0.2 ? PITCH[1] : peltC(q)),
});

const thigh = (s) => ({
  K: 1.8, box: [-3.4, 3.4, -11.4, 2.6, -3.4, 3.6], blend: 1, shell: 0.3, core: WOUND[0],
  shapes: [loft('flesh', 'y', [[-10.4, 0, 0.2, 1.35, 1.5, 1.4], [-6, s * 0.1, 0.2, 1.7, 1.9, 1.8], [-2, 0, 0.1, 2, 2.2, 2.2], [1, 0, 0, 1.3, 1.5, 1.6]])],
  paint: (q) => wrapC(q, 767 + s),
});
const shin = (s) => ({
  K: 1.85, box: [-2.8, 2.8, -10.8, 2, -3.2, 3], blend: 0.8, shell: 0.3, core: WOUND[0],
  shapes: [loft('flesh', 'y', [[-10, 0, 0, 1, 1.1, 1.1], [-6.4, 0, 0, 1.15, 1.2, 1.4], [-3, 0, 0, 1.5, 1.5, 1.9], [0.4, 0, 0.2, 1.4, 1.6, 1.4]]), hoop('band', [0, -8.4, 0], 1.2, 0.5, 'y', { h: 1.3 })],
  paint: (q) => (q.tag === 'band' ? (mod(atan2(q.x, q.z) * 4, 2) < 1 && abs(q.y + 8.4) < 0.4 ? TEAL[2] : goldC(q, 0.06)) : wrapC(q, 770 + s)),
});
/** Wound too, all but the ends of his toes, in a priest's sandals. */
const foot = (s) => ({
  K: 1.95, box: [-2.6, 2.6, -2.4, 2, -2.6, 5.6], blend: 0.6, core: WOUND[0],
  shapes: [
    path('flesh', [[0, 0.4, -0.2], [0, -0.8, 0.8]], 1.05, 1.2), path('flesh', [[0, -0.9, -0.8], [s * 0.1, -0.9, 1.4], [s * 0.15, -1.2, 3.2]], 1.1, 1.05), ...[-0.9, -0.3, 0.3, 0.85].map((x) => ell('toe', [x + s * 0.1, -1.4, 4.3 - 0.3 * abs(x)], [0.36, 0.36, 0.6], { hard: true })),
    slab('sole', [s * 0.1, -1.95, 1.4], [1.5, 0.26, 3.3], 0.4), path('strap', [[-1.3, -1.6, 1.6], [0, 0.1, 2.2], [1.3, -1.6, 1.6]], 0.34, 0.34, { hard: true }),
  ].map((o) => cut(o, (x, y) => -2.21 - y)),
  paint: (q) => (q.tag === 'toe' ? (q.d > 0 ? 0 : q.z > 4.4 ? LEAF[3] : PITCH[3]) : q.tag === 'sole' ? woodC(q) : q.tag === 'strap' ? goldC(q) : wrapC(q, 773 + s, { pitch: 1.4 })),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const arm = (s) => ({
  K: 1.85, box: [-3, 3, -10.6, 3, -3, 3], blend: 0.8, shell: 0.3, core: WOUND[0],
  shapes: [ell('flesh', [s * 0.2, -0.4, 0], [1.9, 2.2, 2]), loft('flesh', 'y', [[-10, 0, 0, 1.1, 1.2, 1.2], [-6, 0, 0, 1.25, 1.35, 1.35], [-2, 0, 0, 1.45, 1.6, 1.6], [0, 0, 0, 1.6, 1.8, 1.8]]), ...(s < 0 ? [ell('pelt', [-0.4, 0.4, 0], [2.4, 1.9, 2.4], { hard: true })] : []), hoop('band', [0, -5.6, 0], 1.35, 0.5, 'y', { h: 1.5 })],
  paint: (q) => (q.tag === 'pelt' ? (q.y < -0.6 ? 0 : peltC(q)) : q.tag === 'band' ? (q.d > 0 ? 0 : abs(q.y + 5.6) < 0.34 && mod(atan2(q.x, q.z) * 3, 2) < 1 ? RED[2] : goldC(q, 0.08)) : wrapC(q, 776 + s)),
});
/** On the left it has come loose, and what is under it shows. */
const fore = (s) => ({
  K: 1.95, box: [-2.4, 2.4, -10.8, 2, -2.4, 2.4], blend: 0.6, shell: 0.3, core: PITCH[1],
  shapes: [loft('flesh', 'y', [[-10, 0, 0, 0.9, 0.95, 0.95], [-6, 0, 0, 1.15, 1.25, 1.25], [-2.4, 0, 0, 1.45, 1.55, 1.55], [0.6, 0, 0, 1.2, 1.3, 1.3]])],
  paint(q) {
    if (s < 0 && q.y < -3.2 && q.y > -8.6 && q.d <= 0 && vnoise(q.x * 0.7, q.y * 0.5, q.z * 0.7, 778) > 0.4) return toneAt(PITCH, lit(q, 0.1));
    return wrapC(q, 779 + s, { gone: s < 0 ? 0.24 : 0.03 });
  },
});
/** Both shut: the left on three chains, the right on a hook. */
const hand = (s) => ({
  K: 2.25, box: [-2.4, 2.4, -4.8, 2.2, -2.6, 2.8], blend: 0.5, core: WOUND[0],
  shapes: fist(s, 0.94),
  paint(q) {
    if (q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.62) return q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.88 ? LEAF[4] : PITCH[2];
    return wrapC(q, 782 + s, { pitch: 1.3 });
  },
});
/** An end that has come loose: the long of it, and the last of it. */
export const STRIP = 6.6;
const strip = (last) => () => ({
  K: 1.9, box: [-1.3, 1.3, -STRIP - 0.5, 0.6, -1.1, 1.1], blend: 0.1, core: WOUND[0],
  shapes: [{ tag: 'strip', hard: true, d: (x, y, z) => max(abs(z - 0.34 * sin(y * 0.95)) - 0.3, abs(x) - 0.86, y - 0.3, -STRIP + (last ? 1.6 * vnoise(x * 1.7, 0, 0, 785) : -0.2) - y) }],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x) > 0.62 ? WOUND[2] : letter(q.x * 1.7, q.y * 1.3 + (last ? 4 : 0), 13) ? WOUND[1] : toneAt(CLOTH, 0.5 + 0.2 * sin(q.y * 0.95 + 1) - (last ? 0.12 : 0))),
});

/* ------------------------------------------------------------ what he works with ------------------------------------------------------------ */

/** For getting it out by the nose. Along y, from the middle of his fist. */
export const HOOK = { tip: 19.6, butt: -7.4 };
const hook = () => ({
  K: 1.9, box: [-1.6, 1.6, -9, 21.4, -2.4, 5], blend: 0.1, core: GREEN[0],
  shapes: [
    path('rod', [[0, -7, 0], [0, 16, 0]], 0.5, 0.42, { hard: true }), path('rod', [[0, 16, 0], [0, 18.9, -0.3], [0, 20.3, 1.1], [0, 19.9, 3], [0, 18.2, 3.7], [0, 16.9, 3.1]], 0.46, 0.16, { hard: true, flat: 1.1 }), path('grip', [[0, -3.4, 0], [0, 3.6, 0]], 0.72, 0.72, { hard: true }),
    ell('butt', [0, -7.6, 0], [0.95, 1, 0.95], { hard: true }), hoop('band', [0, 4, 0], 0.7, 0.34), hoop('band', [0, 13.6, 0], 0.6, 0.3), path('rag', [[0, 13.2, -0.4], [0.3, 11.8, -1.4], [0, 9.8, -1.6]], 0.5, 0.3, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'grip') return mod(q.y + atan2(q.x, q.z) * 0.25, 1.3) < 0.34 ? WOUND[1] : toneAt(CLOTH, lit(q, 0));
    if (q.tag === 'butt') return toneAt(TEAL, 0.5 + q.ny * 0.3);
    if (q.tag === 'band') return goldC(q, 0.12);
    if (q.tag === 'rag') return toneAt(RED, lit(q, -0.1));
    return q.y > 17 && q.z > 2.4 ? GREEN[5] : bronzeC(q, -0.06, 0.55);
  },
});
/** The censer, down from his fist on three chains: `ball` is the middle of it, and the upper half of that opens. */
export const CENSER = { ball: -9.4, r: 2.7 };
const eyes = (x, y, z) => { const a = mod((atan2(x, z) / (2 * PI)) * 7 + 0.5, 1) - 0.5; return hypot(a * 2.6, (abs(y) - 1.15) * 0.95); };
const pierced = (q) => { const e = eyes(q.x, q.y, q.z); return e < 0.26 ? LAMP : e < 0.5 ? AMBER : e < 0.66 ? LEAF[0] : 0; };
const censer = () => ({
  K: 2.1, box: [-3.4, 3.4, -4.4, 3, -3.4, 3.4], blend: 0.1, core: EMBER & 0xffffff,
  shapes: [
    cut({ ...ell('ball', [0, 0, 0], [2.7, 2.6, 2.7]), hard: true }, (x, y) => y - 0.2), ell('coal', [0, 0.1, 0], [1.9, 0.9, 1.9], { hard: true }), hoop('band', [0, 0, 0], 2.7, 0.42), ell('foot', [0, -2.9, 0], [1.2, 0.8, 1.2], { hard: true }), path('foot', [[0, -3.4, 0], [0, -4.1, 0]], 0.5, 0.2, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coal' ? (vnoise(q.x * 1.6, 0, q.z * 1.6, 786) > 0.52 ? LAMP : EMBER) : (q.tag === 'ball' && pierced(q)) || goldC(q, 0.04)),
});
/** What it hangs by, from its middle up to his fist. */
const chains = () => ({
  K: 2.1, box: [-3.4, 3.4, -0.6, 10.4, -3.4, 3.4], blend: 0.1, core: LEAF[0],
  shapes: [...[0, 1, 2].flatMap((i) => { const a = (i / 3) * PI * 2 + 0.5; return links('link', [sin(a) * 2.7, 0.3, cos(a) * 2.7], [0, 9.4, 0], -0.3, 0.42); }), hoop('band', [0, 9.4, 0], 0.7, 0.34, 'x')],
  paint: (q) => (q.d > 0 ? 0 : goldC(q, 0.04)),
});
const lid = () => ({
  K: 2.1, box: [-3.2, 3.2, -0.4, 4.8, -3.2, 3.2], blend: 0.1, core: LEAF[0],
  shapes: [cut(less({ ...ell('ball', [0, 0, 0], [2.7, 2.6, 2.7]), hard: true }, ell('', [0, 0, 0], [2.1, 2, 2.1])), (x, y) => 0.3 - y), ell('knob', [0, 2.8, 0], [1, 0.8, 1], { hard: true }), path('knob', [[0, 3, 0], [0, 4.4, 0]], 0.5, 0.3, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : (q.tag === 'ball' && pierced(q)) || goldC(q, 0.08)),
});

/* ------------------------------------------------------------ and who lives there ------------------------------------------------------------ */

const legsOf = (up) => [[1, 1.1, 0.5], [0, 1.35, 0], [-1.1, 1.2, -0.5]].map(([z, w, back]) => pair(path('leg', [[0.8, 0.5, z], [w + 0.5, 0.75 - up * 0.5, z + back * 0.5], [w + 0.9, 0.12 - up * 0.7, z + back]], 0.24, 0.17, { hard: true })));
const shell = (q, x) => (abs(x) < 0.16 ? LEAF[1] : mod(abs(x) * 2.6, 1) < 0.24 ? LEAF[2] : toneAt(LEAF, 0.6 + q.ny * 0.24 + q.nz * 0.1));
/** A scarab, shut: belly down on y = 0, looking +z. */
const bug = () => ({
  K: 2.5, box: [-2.6, 2.6, -0.3, 2.2, -2.6, 3], blend: 0.2, core: LEAF[0],
  shapes: [ell('shell', [0, 0.75, -0.7], [1.2, 0.95, 1.6]), ell('neck', [0, 0.75, 0.95], [1.05, 0.75, 0.75], { hard: true }), ell('head', [0, 0.6, 1.8], [0.7, 0.42, 0.6], { hard: true }), ...legsOf(0)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leg' ? KOHL : q.tag === 'neck' ? toneAt(TEAL, 0.5 + q.ny * 0.34) : q.tag === 'head' ? LEAF[2] : shell(q, q.x)),
});
/** The same on the wing, its shell up out of the way. */
const flier = () => ({
  K: 2.3, box: [-5, 5, -1.2, 3.8, -3, 3], blend: 0.2, core: LEAF[0],
  shapes: [
    ell('belly', [0, 0.7, -0.6], [0.95, 0.7, 1.5]), ell('neck', [0, 0.75, 0.95], [1.05, 0.75, 0.75], { hard: true }), ell('head', [0, 0.6, 1.8], [0.7, 0.42, 0.6], { hard: true }), ...legsOf(1),
    pair(path('shell', [[0.5, 1.2, 0.5], [1.5, 2.3, 0], [2.2, 3, -1]], 0.6, 0.5, { hard: true })), pair({ tag: 'wing', hard: true, d: (x, y, z) => max(abs(y - 0.9 - 0.34 * x) - 0.24, hypot((x - 2.6) / 2.2, (z + 0.7) / 1.25) - 1) }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leg' ? KOHL : q.tag === 'neck' ? toneAt(TEAL, 0.5 + q.ny * 0.34) : q.tag === 'wing' ? (abs(q.z + 0.7 - 0.2 * abs(q.x)) < 0.22 ? AMBER : LAMP) : q.tag === 'belly' ? AMBER : q.tag === 'head' ? LEAF[2] : toneAt(LEAF, 0.7 + q.ny * 0.2)),
});

export const EMBALMER_AT = { mask: [0, 0, 0], cut: CUT, tail: TAIL_AT };
const PIECES = {
  chest, head, mask, rack, jarA: jar('man', STONE), jarB: jar('jackal', TEAL), jarC: jar('ape', BLUE), jarD: jar('falcon', STONE), hips, skirts, tail, stripA: strip(false), stripB: strip(true), hook, censer, chains, lid, bug, flier, thigh, shin, foot, arm, fore, hand,
};
let form = null;
export function embalmerForm() {
  return (form ||= joinTomb(PIECES, ['chest', 'head', 'mask', 'rack', 'jarA', 'jarB', 'jarC', 'jarD', 'hips', 'skirts', 'tail', 'stripA', 'stripB', 'hook', 'censer', 'chains', 'lid', 'bug', 'flier'], ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot']));
}
