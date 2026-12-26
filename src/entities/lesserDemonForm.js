import { both, carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { lit, metal } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * The Lesser Demon, carved in pieces: a starved, long-armed thing that stands on its toes like a dog. Red hide drawn tight
 * over its ribs burns down to black at its hands, its shins and the end of its tail, and where the red gives out the fire
 * under it shows through in cracks. Short ridged horns lie back along its skull, one of them broken; two long fangs hang
 * over its lower lip. It was somebody's slave: a pit-mark burnt into its breast, an iron shackle on each wrist, and what
 * is left of the chain on each. One unit is 0.043 m; +z is the way it faces, its left hand is at +x. Every piece is carved
 * about the joint it hangs from (src/entities/lesserDemon.js).
 */
const { sin, cos, abs, atan2, hypot, max, PI } = Math;
export const LESSER_U = 0.043;
const K = 1.95;

const RED = [0x26060a, 0x480b0d, 0x701310, 0x991e14, 0xc13420, 0xdd5a36];
export const PALE = [0x3a0f10, 0x64201a, 0x8f3626, 0xb85638, 0xd97c54, 0xeca27a];
export const BURNT = [0x18070a, 0x2c0b0d, 0x481210, 0x681c15, 0x87301f];
export const SOOT = [0x0a0709, 0x151012, 0x241a1c, 0x382a2b, 0x55413e];
export const HORN = [0x100c0d, 0x211a1a, 0x3a2f2b, 0x5e4e42, 0x8b7861, 0xb8a585];
export const CLAW = [0x0b090a, 0x181416, 0x2c2627, 0x4c4342, 0x7d7068, 0xb3a596];
export const TOOTH = [0x8a744c, 0xc4ad7c, 0xeadcb4, 0xfff8e2];
export const GUM = [0x1c0508, 0x3c0c12, 0x62161c, 0x8a2a2a];
export const IRON = [0x121419, 0x22262e, 0x383e49, 0x565e6a, 0x7f8893, 0xb4bcc2];
const RUST = [0x2a150d, 0x4a2414, 0x70391d, 0x94532a];
export const RAG = [0x171210, 0x2a221c, 0x443930, 0x625445, 0x84745f];
export const EMBER = 0xff6a1c | GLOW;
export const HOT = 0xffc25a | GLOW;
export const DIM = 0xc8330e | GLOW;

/** Where the pieces hang, in units: over the ground for the hips, and from what each hangs on for the rest. */
export const LESSER = {
  hip: [0, 25.6, 0], chest: [0, 2.6, 0.1], neck: [0, 13, 0.2], head: [0, 4.4, 0.6], jaw: [0, 1.5, 1.2],
  arm: [6.9, 11.7, -0.2], fore: 10, wrist: 10.2, cuff: 7.9, slide: 2, ring: [2.75, 0, -0.7], finger: [0, -3.3, 0.2],
  thigh: [2.9, -0.8, 0.1], shin: 10.4, hock: 10.6, toes: [0, -6.2, 1.3], pad: 1.45,
  tail: [0, 0.4, -2.6], tails: [7, 6.8, 6.4, 6], flapF: [0, -0.7, 3.1], flapG: [0, -4.5, 0], flapB: [0, -0.7, -3.3],
  /** The chain: this many lengths, each of three links and so long. */
  lengths: 6, length: 4.35,
};

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

/** Its hide: `burnt` 0 where it is red to 1 where it is soot; the fire shows where one becomes the other. */
export function hide(q, burnt = 0, more = 0, { pale = 0, fire = 1, red = RED } = {}) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const s = burnt + (vnoise(x * 0.55, y * 0.5, z * 0.55, 11) - 0.5) * 0.5;
  if (fire && burnt > 0.05 && s > 0.34 && s < 0.9) {
    const crack = abs(vnoise(x * 0.62, y * 0.46, z * 0.62, 17) - 0.5);
    if (crack < 0.03 * fire) return q.d > -0.34 ? 0 : crack < 0.013 ? EMBER : DIM;
  }
  const light = lit(q, more + (vnoise(x * 1.7, y * 0.34, z * 1.7, 5) - 0.5) * 0.14, { base: 0.5, top: 0.24, front: 0.07, fold: 0.42, mottle: 0.12, size: 1.6 });
  if (s > 0.62) return toneAt(SOOT, light * 0.92);
  if (s > 0.4) return toneAt(BURNT, light);
  if (pale + (vnoise(x * 0.8, y * 0.7, z * 0.8, 29) - 0.5) * 0.3 > 0.5) return toneAt(PALE, light * 0.94);
  return toneAt(red, light);
}
/** Horn, claw and spur: dark at the root and pale at the point, ringed as it grew. */
export const grown = (q, ramp, { rings = 0, from = 0.12, to = 0.8 } = {}) => {
  if (q.d > 0) return 0;
  const at = q.shape.along(q.x, q.y, q.z);
  const ring = rings ? (at * rings) % 1 : 0.5;
  if (rings && at < 0.8 && ring < 0.32 && q.d > -0.16) return 0;
  return toneAt(ramp, clamp01(from + at * (to - from) + q.ny * 0.18 + q.nx * 0.05 - (rings && ring < 0.32 ? 0.12 : 0) + (vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 5) - 0.5) * 0.2));
};
export const tooth = (q) => (q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.18 + q.shape.along(q.x, q.y, q.z) * 0.85)));
export const iron = (q, more = 0) => {
  if (q.d > 0) return 0;
  const rust = vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 41);
  return rust > 0.69 ? toneAt(RUST, lit(q, more + 0.06)) : metal(IRON, q, more);
};
export const rag = (q, more = 0) => toneAt(RAG, clamp01(lit(q, more, { base: 0.46, mottle: 0.1 }) + (vnoise(q.x * 1.4, q.y * 0.3, q.z * 1.4, 7) - 0.5) * 0.34));

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** The mark they burnt into it, a fork in a broken ring, on its left breast: a letter a voxel. */
const MARK = ['..###..', '.#...#.', '#.#.#.#', '#.###.#', '#..#..#', '...#...', '.#.#.#.', '...#...'];
function mark(x, y) {
  const [i, j] = [Math.floor((x + 9.4) * K) - Math.floor(11 * K), Math.floor(11.2 * K) - Math.floor(y * K + 0.4)];
  return MARK[j]?.[i] === '#';
}

const chest = () => carveForm({
  K, box: [-9.4, 9.4, -4.4, 17, -10, 6.6], shell: 0.1, blend: 1.3, core: RED[1],
  shapes: [
    // A long waist with nothing in it, under a deep cage of ribs and a yoke of shoulder.
    loft('hide', 'y', [[-3.8, 0, 0, 3.5, 2.5, 2.7], [-0.6, 0, 0, 3.15, 2, 2.6], [2.4, 0, 0.1, 4, 2.5, 3], [5.6, 0, 0.1, 5.3, 3.4, 3.8], [8.8, 0, 0, 6, 3.6, 4.2], [11.4, 0, -0.4, 5.6, 2.8, 4], [13, 0, -0.4, 3.6, 2, 3.2], [14.6, 0, -0.1, 1.9, 1.5, 1.9]]),
    pair(ell('hide', [2.7, 9.1, 2.5], [2.7, 1.8, 1.5], { rot: [0.05, 0.1, -0.12] })),
    // Collarbones, and the cords from them up its neck.
    pair(path('bone', [[0.6, 11.5, 2.5], [3, 12.2, 2.3], [6, 12.5, 0.5]], 0.55, 0.62)),
    pair(path('hide', [[1.1, 14.4, -0.6], [3, 13.2, -1.2], [6, 12.3, -0.9]], 1.25, 1.15)),
    // The ribs, every one of them.
    ...[0, 1, 2, 3].map((i) => pair(path('rib', [[0.9 + i * 0.28, 7 - i * 1.25, 3.55 - i * 0.24], [3.5 - i * 0.12, 6.6 - i * 1.4, 2.95 - i * 0.24], [5.4 - i * 0.42, 6 - i * 1.4, 0.2], [4.6 - i * 0.4, 6.4 - i * 1.3, -2.6]], 0.42, 0.4))),
    // Its belly in cords.
    ...[4.4, 2.7, 1, -0.8].map((y, i) => pair(ell('belly', [0.95, y, 2.25 - i * 0.12], [0.95, 0.82, 0.7]))),
    pair(ell('hide', [4.6, 7.4, -1.8], [1.9, 4, 2.3], { rot: [0, 0, -0.16] })),
    pair(ell('blade', [3.2, 9.9, -3.7], [2.2, 3, 1.05], { rot: [0.12, 0.2, 0.3] })),
    // Down its back, spurs that have come through the skin.
    ...[13.6, 11.7, 9.7, 7.6, 5.4, 3.2, 1, -1].map((y, i) => horn('spur', [0, y, [-2.4, -3.6, -4.1, -4, -3.5, -2.9, -2.6, -2.6][i]], [0, [0.7, 0.6, 0.45, 0.3, 0.2, 0.1, 0, -0.1][i], -1], [3.2, 4, 4.2, 3.7, 3, 2.5, 2, 1.7][i], [0.85, 0.95, 0.95, 0.88, 0.8, 0.72, 0.64, 0.56][i], [0, -0.9, 0])),
    pair(horn('spur', [6.4, 13, -0.8], [0.5, 1, -0.5], 2.6, 0.85, [0.2, 0, -0.6])),
    pair(horn('spur', [4.8, 12.9, -1.5], [0.2, 1, -0.7], 1.8, 0.7, [0, 0, -0.4])),
  ],
  paint(q) {
    const { x, y, z } = q;
    if (q.tag === 'spur') return grown(q, HORN, { from: 0.05, to: 0.9 });
    if (z > 1.5 && x > 0.8 && mark(x, y)) return q.d > -0.3 ? 0 : EMBER;
    // The skin is still black round it.
    const near = z > 1.5 && x > 0.4 && hypot(x - 3.4, y - 9.2) < 2.8 ? 0.62 : 0;
    // Old stripes across its back.
    if (z < -1.8 && q.tag !== 'spur') {
      const lash = (y + x * 0.62 + 40) % 4.3;
      const other = (y - x * 0.5 + 41.7) % 5.9;
      if ((lash < 0.34 || other < 0.32) && abs(x) > 0.9 && vnoise(x * 0.5, y * 0.5, 2, 31) > 0.42) return q.d > -0.3 ? 0 : toneAt(PALE, 0.66);
    }
    const crest = ramp01(2.6, 0.4, abs(x)) * (z < -1.6 ? 0.52 : 0);
    const more = q.tag === 'rib' ? 0.12 : q.tag === 'belly' ? 0.05 : q.tag === 'bone' ? 0.14 : 0;
    return hide(q, max(near, crest), more, { pale: z > 1 && y < 6 ? 0.66 : q.tag === 'rib' ? 0.42 : 0, fire: near ? 0 : 0.8 });
  },
});

const hips = () => carveForm({
  K, box: [-6.2, 6.2, -5.4, 4.4, -5.6, 5.2], shell: 0.1, blend: 1.3, core: RED[1],
  shapes: [
    loft('hide', 'y', [[-4.6, 0, 0, 2, 1.7, 2], [-2.6, 0, 0, 3.7, 2.7, 3.2], [0, 0, 0, 4, 2.8, 3.2], [2.4, 0, 0, 3.5, 2.3, 2.7], [3.8, 0, 0, 3, 2, 2.4]]),
    pair(path('bone', [[3.6, 1.3, 1.2], [2.6, -0.4, 2.5]], 0.8, 0.5)),
    // A length of the same chain does it for a belt, with what it has pulled out of others hung from it.
    ...Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * PI * 2;
      const [s, c] = [sin(a), cos(a)];
      const dip = -0.5 - 0.5 * cos(a);
      return less(ell('iron', [s * 4.35, dip, c * (c > 0 ? 3.15 : 3.6)], [0.9, i % 2 ? 0.75 : 0.42, 0.62], { rot: [0, a, 0], hard: true }));
    }),
    path('cord', [[2.7, -1, 2.9], [2.95, -2.6, 3.3]], 0.2, 0.2, { hard: true }),
    path('cord', [[3.6, -1, 2.2], [4, -2.2, 2.6]], 0.2, 0.2, { hard: true }),
    path('tooth', [[2.95, -2.4, 3.3], [3, -3.6, 3.5], [2.8, -4.7, 3.4]], 0.5, 0.16, { hard: true }),
    path('tooth', [[4, -2, 2.6], [4.2, -3, 2.9], [4.1, -3.9, 2.9]], 0.46, 0.16, { hard: true }),
    path('tooth', [[3.3, -1.4, 2.7], [3.55, -2.6, 3.1], [3.5, -3.2, 3.1]], 0.4, 0.16, { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'iron') return iron(q);
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'cord') return q.d > 0 ? 0 : RAG[1];
    return hide(q, 0, q.tag === 'bone' ? 0.12 : -0.04);
  },
});

const neck = () => carveForm({
  K, box: [-3.6, 3.6, -2.6, 6.6, -6, 3.6], shell: 0.1, blend: 0.9, core: RED[1],
  shapes: [
    path('hide', [[0, -1.6, -0.5], [0, 2, 0], [0, 4.8, 0.7]], 2.05, 1.65),
    pair(path('cord', [[1.4, 4.4, 0], [1.2, 1.4, 1.1], [0.5, -1.2, 1.8]], 0.6, 0.55)),
    ell('cord', [0, 2.2, 1.7], [0.55, 0.75, 0.6]),
    ...[4.4, 2.6, 0.7].map((y, i) => horn('spur', [0, y, -1.2 - i * 0.3], [0, 0.6, -1], 2.5 + i * 0.4, 0.75, [0, -0.6, 0])),
  ],
  paint: (q) => (q.tag === 'spur' ? grown(q, HORN, { from: 0.05, to: 0.9 }) : hide(q, q.z < -0.6 ? 0.4 : 0, q.tag === 'cord' ? 0.08 : -0.02)),
});

/**
 * What hangs before and behind it: sacking, worn to threads along the hem. `len` long and `w` either way; `top` is what
 * lies over its thighs and has no hem of its own.
 */
const flap = (w, len, seed, top = false) => () => carveForm({
  K: 1.95, box: [-w - 0.7, w + 0.7, -len - 0.6, 0.9, -0.9, 0.9], shell: 0, blend: 0.4, core: RAG[1],
  shapes: [less(slab('rag', [0, -len / 2 + 0.2, 0], [w, len / 2 + 0.4, 0.4], 0.3),
    ...(top ? [] : Array.from({ length: 6 }, (_, i) => path('cut', [[-w + (i + 0.5) * (w / 3) + sin(i * seed) * 0.5, -len - 1, 0], [-w + (i + 0.5) * (w / 3) + sin(i * 2.3 + seed) * 0.2, -len + 0.8 + 2.4 * abs(sin(i * 1.7 + seed)), 0]], 0.66, 0.12, { hard: true }))),
    ell('cut', [w * 0.35, -len * 0.5, 0], [0.45, 0.7, 2]))],
  paint(q) {
    if (q.d > 0) return 0;
    const patch = abs(q.x + w * 0.3) < 0.9 && abs(q.y + len * 0.4) < 1;
    const burn = top ? 0 : ramp01(-len * 0.4, -len, q.y) * 0.36;
    return rag(q, (patch ? 0.24 : 0) - burn + (patch && abs(abs(q.x + w * 0.3) - 0.8) < 0.16 ? -0.3 : 0));
  },
});

/** Its tail, a length at a time, straight back from its joint. The last of them carries the barb. */
const tail = (i) => () => {
  const r = [1.75, 1.35, 1.02, 0.78, 0.56];
  const len = LESSER.tails[i];
  const tip = i === LESSER.tails.length - 1;
  return carveForm({
    K, box: [-3.2, 3.2, -2.6, 3, -len - (tip ? 5.2 : 1.6), 1.8], shell: 0.1, blend: 0.7, core: RED[1],
    shapes: [
      path('hide', [[0, 0, 0], [0, 0, -len]], r[i], r[i + 1]),
      ...(tip ? [
        less(ell('barb', [0, 0, -len - 0.9], [2.4, 0.6, 2.4], { hard: true }), ell('cut', [2.6, 0, -len + 1], [1.7, 2, 1.8]), ell('cut', [-2.6, 0, -len + 1], [1.7, 2, 1.8])),
        path('barb', [[0, 0, -len + 0.6], [0, 0, -len - 4.4]], 0.85, 0.2, { hard: true }),
      ] : [0.3, 0.75].map((t) => horn('spur', [0, r[i] * 0.7, -len * t], [0, 1, -1], 1.9 - i * 0.35, 0.5 - i * 0.05, [0, 0, -0.4]))),
    ],
    paint(q) {
      if (q.tag === 'barb') return q.d > 0 ? 0 : toneAt(CLAW, clamp01(0.16 + abs(q.x) * 0.2 + ramp01(-len - 1, -len - 4, q.z) * 0.4 + q.ny * 0.16 + (vnoise(q.x * 1.4, q.y, q.z * 1.4, 3) - 0.5) * 0.2));
      if (q.tag === 'spur') return grown(q, HORN, { from: 0.05, to: 0.8 });
      const at = (i + clamp01(-q.z / len)) / LESSER.tails.length;
      const ring = (-q.z * 0.9 + 9) % 1 < 0.24 ? -0.12 : 0;
      return hide(q, ramp01(0.45, 0.95, at), ring, { pale: q.ny < -0.5 ? 0.62 : 0 });
    },
  });
};

/* ------------------------------------------------------------ the limbs ------------------------------------------------------------ */

const arm = () => carveForm({
  K, box: [-3.4, 4, -12.4, 3.4, -5.4, 3.4], shell: 0.1, blend: 1, core: RED[1],
  shapes: [
    loft('hide', 'y', [[-10.8, 0, 0, 1.15, 1.15, 1.35], [-8.4, 0, 0, 1.3, 1.35, 1.4], [-4.6, 0.1, 0.1, 1.6, 1.8, 1.7], [-1.4, 0.2, 0, 1.9, 2, 2], [1, 0.1, 0, 1.8, 1.9, 1.9]]),
    // The cap of the shoulder in three heads, and the two cords of the arm.
    ell('cap', [0.9, -0.7, 0], [1.7, 2.7, 1.8], { rot: [0, 0, 0.12] }), ell('cap', [0.2, -0.6, 1.2], [1.4, 2.4, 1.2]), ell('cap', [0.2, -0.6, -1.3], [1.4, 2.5, 1.2]),
    ell('hide', [-0.1, -5.4, 1.05], [1.1, 2.7, 1]), ell('hide', [0.2, -4.8, -1.2], [1.2, 3, 0.95]),
    horn('spur', [0, -9.8, -0.9], [0.1, 0.1, -1], 3.4, 0.85, [0, 0.9, 0]),
  ],
  paint: (q) => (q.tag === 'spur' ? grown(q, HORN, { from: 0.05, to: 0.95 }) : hide(q, ramp01(-5, -12, q.y) * 0.5, q.tag === 'cap' ? 0.05 : 0)),
});
const fore = () => carveForm({
  K, box: [-2.8, 2.8, -11.6, 2, -2.9, 2.6], shell: 0.1, blend: 0.9, core: SOOT[1],
  shapes: [
    loft('hide', 'y', [[-10.6, 0, 0, 0.95, 0.85, 0.85], [-8, 0, 0, 0.95, 0.95, 1], [-5, 0, 0, 1.25, 1.3, 1.3], [-2.2, 0, 0, 1.6, 1.6, 1.6], [0, 0, 0, 1.35, 1.3, 1.5], [1.1, 0, 0, 1, 1, 1.2]]),
    ell('hide', [0.7, -2.7, 0.3], [1.2, 2.8, 1.25]), ell('hide', [-0.6, -3, 0.2], [1.1, 2.7, 1.15]),
    pair(path('cord', [[0.45, -5.4, -0.9], [0.5, -10, -0.6]], 0.36, 0.28)),
  ],
  // Rubbed raw under the iron.
  paint: (q) => (q.y < -8.2 && q.y > -10.4 && vnoise(q.x * 1.2, q.y * 1.6, q.z * 1.2, 23) > 0.6 ? (q.d > -0.1 ? 0 : toneAt(PALE, lit(q, -0.16))) : hide(q, 0.36 + ramp01(-1, -9, q.y) * 0.62, q.tag === 'cord' ? 0.12 : 0)),
});
/** The shackle: two halves of iron bolted together, about its own middle; its ring is on the outside. */
const cuff = () => carveForm({
  K: 2.1, box: [-3.4, 4.4, -2.2, 2.2, -3.4, 3.4], shell: 0, blend: 0.3, core: IRON[1],
  shapes: [
    lathe('iron', [0, 0, 0], [[-1.35, 2.15], [1.35, 2.05]], 'y', { wall: 0.62 }),
    hoop('rim', [0, 1.3, 0], 1.95, 0.36, 'y', { hard: true }), hoop('rim', [0, -1.3, 0], 2.05, 0.36, 'y', { hard: true }),
    // The hinge behind, the bolt through its ears before.
    path('rim', [[0, -1.2, -2.25], [0, 1.2, -2.25]], 0.5, 0.5, { hard: true }),
    slab('iron', [0, 0, 2.35], [0.62, 0.95, 0.7], 0.14, { hard: true }), path('bolt', [[-1.1, 0, 2.45], [1.1, 0, 2.45]], 0.36, 0.36, { hard: true }),
    ...[0.9, 2.2, -0.9, -2.2].map((a) => ell('bolt', [sin(a) * 2.2, 0.62, cos(a) * 2.2], 0.34, { hard: true })),
    ...[0.9, 2.2, -0.9, -2.2].map((a) => ell('bolt', [sin(a) * 2.25, -0.62, cos(a) * 2.25], 0.34, { hard: true })),
    // The staple the chain was locked to.
    hoop('rim', [2.75, -0.1, -0.7], 0.72, 0.3, 'z', { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'bolt') return iron(q, 0.24);
    if (q.tag === 'rim') return iron(q, 0.1);
    // The word that holds it, cut into the band and still hot.
    const a = atan2(q.x, q.z);
    const n = ((a * 3.4 + 40) % 1) - 0.5;
    if (q.d <= 0 && abs(q.y) < 0.62 && hypot(q.x, q.z) > 1.9 && abs(abs(a) - 1.55) < 0.42 && (abs(n) < 0.16 || (abs(q.y) < 0.2 && abs(n) < 0.36))) return DIM;
    return iron(q, -0.06);
  },
});

/** Two of the claws' roots, and the hook of them; `d` their length. */
const hand = () => carveForm({
  K: 2.1, box: [-4.6, 3, -8.2, 2.2, -4.4, 2.6], shell: 0, blend: 0.8, core: SOOT[1],
  shapes: [
    path('hide', [[0, 0.8, 0], [0, -1, 0]], 0.95, 1.05),
    ell('hide', [0, -2, 0.1], [1.95, 1.7, 0.85]),
    ...[-1.35, -0.45, 0.45, 1.35].map((x) => path('cord', [[x * 0.5, -0.4, 0.55], [x, -3.1, 0.6]], 0.3, 0.5)),
    path('hide', [[-1.4, -0.9, -0.1], [-2.7, -2.3, -0.5], [-3, -3.7, -1]], 0.72, 0.54),
    path('claw', [[-3, -3.5, -0.9], [-3, -5, -1.6], [-2.5, -6.6, -3]], 0.52, 0.12, { hard: true }),
  ],
  paint: (q) => (q.tag === 'claw' ? grown(q, CLAW, { from: 0.08, to: 0.95 }) : hide(q, 0.9, q.tag === 'cord' ? 0.12 : 0)),
});
/** Its fingers, straight down from the knuckles: thin, all joint, and black claws as long again as the hand. */
const fingers = () => carveForm({
  K: 2.1, box: [-3, 3, -10.6, 1, -4.4, 1.7], shell: 0, blend: 0.4, core: SOOT[1],
  shapes: [-1.35, -0.45, 0.45, 1.35].flatMap((x, i) => {
    const l = [2.9, 3.4, 3.3, 2.7][i];
    const s = x * 1.28;
    const e = x * 1.5;
    return [
      path('hide', [[x, 0, 0.2], [s, -l * 0.55, 0.5], [e, -l, 0.1]], 0.52, 0.42),
      ell('cord', [x, 0, 0.35], [0.58, 0.55, 0.62]), ell('cord', [s, -l * 0.55, 0.55], [0.52, 0.5, 0.52]),
      path('claw', [[e, -l + 0.3, 0.15], [e * 1.04, -l - 2, -0.1], [e * 1.05, -l - 4, -1], [e * 1.03, -l - 5.6, -2.7]], 0.52, 0.12, { hard: true }),
    ];
  }),
  paint: (q) => (q.tag === 'claw' ? grown(q, CLAW, { from: 0.06, to: 1 }) : hide(q, 1, q.tag === 'cord' ? 0.18 : 0.02, { fire: 0 })),
});

const thigh = () => carveForm({
  K, box: [-3.6, 4, -12.4, 3.4, -4.2, 4.2], shell: 0.1, blend: 1.1, core: RED[1],
  shapes: [
    loft('hide', 'y', [[-11.4, 0, 0.1, 1.3, 1.5, 1.3], [-9, 0, 0.1, 1.55, 1.75, 1.5], [-5, 0.1, 0.1, 2.1, 2.3, 2.1], [-1.4, 0.1, 0, 2.5, 2.6, 2.8], [1.4, 0, 0, 2.1, 2.2, 2.4]]),
    ell('hide', [0.9, -5, 1.2], [1.35, 4.2, 1.5]), ell('hide', [-0.7, -6.2, 1.3], [1.2, 3.4, 1.35]), ell('hide', [0.1, -4.6, -1.6], [1.6, 4, 1.3]),
    ell('bone', [0, -10.3, 1.2], [1.15, 1.2, 0.9]),
  ],
  paint: (q) => hide(q, ramp01(-6, -13, q.y) * 0.34, q.tag === 'bone' ? 0.14 : 0),
});
const shin = () => carveForm({
  K, box: [-2.8, 2.8, -12.4, 2, -5, 2.8], shell: 0.1, blend: 0.9, core: SOOT[1],
  shapes: [
    loft('hide', 'y', [[-11, 0, -0.1, 0.85, 0.85, 0.95], [-8, 0, 0, 0.95, 1, 1], [-4.6, 0, 0, 1.25, 1.25, 1.4], [-1.6, 0, 0, 1.5, 1.5, 1.6], [0.8, 0, 0.1, 1.2, 1.35, 1.2]]),
    ell('hide', [0.45, -3, -0.9], [1.15, 3.2, 1.25]), ell('hide', [-0.45, -3.3, -0.9], [1.05, 3.1, 1.2]),
    // The string of its heel, and a spur on the point of it.
    path('cord', [[0, -5.6, -1.6], [0, -10.6, -1.3]], 0.5, 0.55),
    path('bone', [[0, -0.6, 1.3], [0.05, -8.6, 0.85]], 0.42, 0.3),
    horn('spur', [0, -10.3, -1.1], [0, 0.5, -1], 2.6, 0.72, [0, 0.8, 0]),
  ],
  paint: (q) => (q.tag === 'spur' ? grown(q, HORN, { from: 0.05, to: 0.95 }) : hide(q, 0.26 + ramp01(0, -10, q.y) * 0.72, q.tag === 'bone' || q.tag === 'cord' ? 0.12 : 0)),
});
/** From its hock down to the ball of its foot. */
const hock = () => carveForm({
  K, box: [-2.4, 2.4, -8, 2, -2.8, 3.6], shell: 0, blend: 0.8, core: SOOT[1],
  shapes: [
    path('hide', [[0, 0.4, -0.2], [0, -3, 0.5], [0, -6.2, 1.3]], 1.1, 1.05),
    pair(path('cord', [[0.4, -1, 0.7], [0.75, -6, 2]], 0.38, 0.42)),
    horn('claw', [-0.6, -5.2, 0.3], [-0.5, -0.5, -1], 2, 0.5, [0, -0.6, 0]),
  ],
  paint: (q) => (q.y < LESSER.toes[1] - LESSER.pad + 0.15 ? 0 : q.tag === 'claw' ? grown(q, CLAW) : hide(q, 0.98, q.tag === 'cord' ? 0.1 : 0)),
});
const toes = () => {
  const y0 = -LESSER.pad;
  return carveForm({
    K: 1.95, box: [-3.6, 3.6, y0, 1.8, -2.2, 7.8], shell: 0, blend: 0.8, core: SOOT[1],
    shapes: [
      ell('hide', [0, 0, 0], [1.6, 1.4, 1.5]), ell('hide', [0, y0 + 0.6, -0.2], [1.6, 0.75, 1.4]),
      ...[[1.05, 0.95, 3.3], [0, 0, 4.1], [-1.05, -0.85, 3.1]].flatMap(([x, out, len]) => [
        path('hide', [[x * 0.8, -0.1, 0.4], [x + out * 0.55, 0, len * 0.55], [x + out, y0 + 0.75, len]], 0.82, 0.66),
        ell('cord', [x + out * 0.55, 0.15, len * 0.55], [0.72, 0.7, 0.75]),
        path('claw', [[x + out, y0 + 0.95, len + 0.2], [x + out * 1.15, y0 + 1.15, len + 1.5], [x + out * 1.25, y0 + 0.25, len + 3]], 0.55, 0.14, { hard: true }),
      ]),
    ],
    paint: (q) => (q.y < y0 ? 0 : q.tag === 'claw' ? grown(q, CLAW, { from: 0.08, to: 1 }) : hide(q, 1, q.tag === 'cord' ? 0.16 : 0, { fire: 0.6 })),
  });
};

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

/** Where its eyes are: |x| out, y up, z forward. */
const EYE = [1.4, 3.2, 3.4];

const head = () => carveForm({
  K: 2.5, box: [-8.2, 8.2, -2.4, 12.4, -8.4, 6.8], shell: 0.05, blend: 0.75, core: RED[1],
  shapes: [
    ell('hide', [0, 3.9, -0.2], [2.55, 2.75, 3.3]),
    // A face with the flesh gone from it: brow and cheekbone, and the hollow between.
    ell('hide', [0, 1.9, 2.4], [1.85, 1.7, 1.9]), ell('muzzle', [0, 1.05, 3.3], [1.62, 0.95, 1.5]),
    pair(ell('bone', [1.95, 2.35, 2.5], [0.85, 0.62, 1.35], { rot: [0, 0.35, -0.25] })),
    pair(path('brow', [[0.1, 4, 4], [1.5, 4.75, 3.75], [2.7, 5.5, 2]], 0.6, 0.5)),
    path('bone', [[0, 3.9, 3.7], [0, 2.7, 4.35]], 0.5, 0.42), ell('nose', [0, 2.15, 4.35], [0.78, 0.5, 0.62]),
    pair(path('bone', [[0.5, 5.4, 2.7], [1, 6.6, 0.8], [1, 6.9, -1.4]], 0.42, 0.4)),
    ...both((s) => [
      // Ears like a bat's: the right one torn, an iron ring through the left.
      less(path('ear', [[s * 2, 3.2, -0.2], [s * 4.2, 4.4, -1.3], [s * 7, 6.6, -2.8]], 1.35, 0.1, { hard: true }),
        path('cut', [[s * 2.8, 3.8, 1], [s * 6, 6, -1.1]], 0.95, 0.3), ...(s < 0 ? [ell('cut', [-5, 6.2, -1.6], [0.85, 1, 1.6])] : [])),
      path('horn', s > 0
        ? [[1.5, 5.4, 1.7], [2.3, 7.5, 1.6], [3.1, 9.1, 0.1], [3.5, 9.9, -2.3], [3.3, 10.1, -5], [2.7, 10.7, -7.4]]
        : [[-1.5, 5.4, 1.7], [-2.3, 7.5, 1.6], [-3.1, 9.1, 0.1], [-3.45, 9.75, -1.9], [-3.45, 9.95, -3.1]], 1.12, s > 0 ? 0.16 : 0.68, { hard: true }),
      horn('spur', [s * 0.85, 4.9, 3.1], [s * 0.2, 1, 0.5], 1.7, 0.45, [0, 0, -0.5]), horn('spur', [s * 2.3, 5, 2.2], [s * 0.7, 1, 0.2], 1.4, 0.42, [0, 0, -0.4]),
      // The two long fangs, and the rest of them.
      path('tooth', [[s * 1.12, 0.6, 4.1], [s * 1.25, -0.9, 4.65], [s * 1.12, -2.3, 4.4]], 0.44, 0.11, { hard: true }),
      ...[[0.42, 4.6, 0.8], [1.5, 3, 0.8], [1.55, 2, 0.65]].map(([x, z, l]) => path('tooth', [[s * x, 0.45, z], [s * x, 0.4 - l, z + 0.05]], 0.25, 0.08, { hard: true })),
          ]),
    hoop('iron', [3.7, 2.5, -1.4], 0.66, 0.24, 'z', { hard: true }),
    // Spines from its crown down its nape.
    ...[[5.9, 0.6, 1.8], [6.1, -1, 2.3], [5.4, -2.3, 2.6], [4, -3, 2.5]].map(([y, z, l], i) => horn('spur', [0, y, z], [0, 1 - i * 0.24, -0.7 - i * 0.2], l, 0.55, [0, -0.3, -0.5])),
  ],
  paint(q) {
    const x = abs(q.x);
    const { y, z } = q;
    if (q.tag === 'horn') return q.x < 0 && q.shape.along(q.x, y, z) > 0.955 ? (q.d > 0 ? 0 : toneAt(HORN, 0.74 + (vnoise(q.x * 3, y * 3, z * 3, 9) - 0.5) * 0.6)) : grown(q, HORN, { rings: q.x < 0 ? 7 : 10, from: 0.1, to: q.x < 0 ? 0.6 : 0.98 });
    if (q.tag === 'spur') return grown(q, HORN, { from: 0.08, to: 0.9 });
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'iron') return iron(q, 0.16);
    if (q.tag === 'ear') return q.d > 0 ? 0 : q.nz > 0.35 ? toneAt(PALE, lit(q, -0.2)) : hide(q, ramp01(3.6, 7, x) * 0.7, 0, { fire: 0 });
    // The roof of its mouth.
    if (z > 1 && y < 0.55 && q.ny < -0.4) return q.d > 0 ? 0 : x > 1.2 || z > 4.2 ? GUM[2] : GUM[1];
    const [ex, ey] = [x - EYE[0], y - EYE[1] - (x - EYE[0]) * 0.42];
    const eye = q.tag === 'brow' ? 9 : hypot(ex / 0.98, ey / 0.62, (z - EYE[2]) / 2);
    if (eye < 1) {
      if (q.d > -0.16) return 0;
      return eye < 0.6 ? 0xffee8c | GLOW : 0xffb414 | GLOW;
    }
    if (eye < 1.55) return q.d > 0 ? 0 : toneAt(SOOT, lit(q, -0.1));
    if (q.tag === 'nose') return q.d > 0 ? 0 : z > 4.3 && hypot((x - 0.42) / 0.26, (y - 1.98) / 0.3) < 1 ? 0x080304 : toneAt(BURNT, lit(q, 0.16));
    // Lips drawn back off its teeth, its nose in creases.
    if (y < 0.95 && z > 1.2) return q.d > 0 ? 0 : toneAt(y < 0.55 ? GUM : BURNT, lit(q, 0.08));
    const crease = z > 3 && x < 1.5 && y > 1.5 && y < 3.4 && (y * 1.5 + x * 0.9) % 1 < 0.28 ? -0.24 : 0;
    const hollow = x > 1.3 && z > 1 && y > 1 && y < 2.1 ? -0.2 : 0;
    return hide(q, z < -1.4 ? 0.42 : 0, crease + hollow + (q.tag === 'bone' || q.tag === 'brow' ? 0.13 : 0), { pale: q.tag === 'muzzle' ? 0.56 : 0 });
  },
});

const jaw = () => carveEven({
  K: 2.5, box: [-3, 3, -5, 3, -2, 5.6], shell: 0.05, blend: 0.6, core: GUM[0],
  shapes: [
    loft('hide', 'z', [[-1.4, 0, -0.7, 1.9, 0.8, 1.2], [1, 0, -0.75, 1.75, 0.65, 1], [2.6, 0, -0.8, 1.35, 0.5, 0.9], [3.6, 0, -0.85, 0.9, 0.4, 0.8]]),
    ell('bone', [0, -1.35, 3], [0.85, 0.7, 0.75]),
    path('tongue', [[0, -0.35, -0.6], [0, 0, 1.4], [0, -0.2, 3]], 0.72, 0.3, { flat: 1.3 }),
    path('tooth', [[1.15, -0.5, 2.6], [1.5, 0.1, 2.85], [1.62, 0.55, 2.8]], 0.32, 0.12, { hard: true }),
    ...[[0.42, 3.4, 0.6], [1.42, 1.7, 0.7]].map(([x, z, l]) => path('tooth', [[x, -0.45, z], [x, -0.3 + l, z]], 0.25, 0.08, { hard: true })),
    // Spines for a beard.
    horn('spur', [0, -1.7, 3.2], [0, -1, 0.35], 2.7, 0.55, [0, 0, 0.4]), horn('spur', [0.75, -1.5, 2.6], [0.2, -1, 0.1], 1.8, 0.42, [0, 0, 0.2]), horn('spur', [1.6, -1.1, 0.9], [0.5, -1, -0.3], 1.6, 0.42, [0, 0, -0.2]),
  ],
  paint(q) {
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'spur') return grown(q, HORN, { from: 0.02, to: 0.6 });
    if (q.tag === 'tongue') return q.d > 0 ? 0 : abs(q.x) < 0.2 ? 0x4a1010 : toneAt([0x5a1512, 0x8e2a20, 0xb84a34], lit(q, 0.1));
    if (q.ny > 0.5 && q.y > -0.9) return q.d > 0 ? 0 : abs(q.x) > 1.05 ? GUM[2] : GUM[1];
    return hide(q, 0, q.tag === 'bone' ? 0.12 : -0.04, { pale: q.tag === 'bone' ? 0.56 : 0.2 });
  },
});

/* ------------------------------------------------------------ the chain ------------------------------------------------------------ */

/** Three links hanging from their joint, each a quarter turn from the one before; the last of them wrenched open. */
const chain = (open) => () => {
  const pitch = LESSER.length / 3;
  return carveForm({
    K: 2.4, box: [-1.3, 1.3, -LESSER.length - 0.7, 0.7, -1.3, 1.3], shell: 0, blend: 0.1, core: IRON[1],
    shapes: [0, 1, 2].flatMap((n) => {
      const y = -(n + 0.5) * pitch;
      const at = (a) => (n % 2 ? [0, y + cos(a) * (pitch * 0.5 + 0.2), sin(a) * 0.66] : [sin(a) * 0.66, y + cos(a) * (pitch * 0.5 + 0.2), 0]);
      const gone = open && n === 2;
      const pts = Array.from({ length: gone ? 9 : 13 }, (_, i) => at((i / 12) * PI * 2 + (gone ? 1.4 : 0)));
      return [path('iron', pts, 0.3, gone ? 0.22 : 0.3, { hard: true })];
    }),
    paint: (q) => iron(q, 0.04),
  });
};

let form = null;
export function lesserDemonForm() {
  if (form) return form;
  form = joinForms([], LESSER_U, [
    ['hips', hips], ['chest', chest], ['neck', neck], ['head', head], ['jaw', jaw], ['flapF', flap(3.3, 4.6, 2.3, true)], ['flapG', flap(3.3, 5.6, 2.3)], ['flapB', flap(2.8, 7.8, 4.1)],
    ...LESSER.tails.map((_, i) => [`tail${i}`, tail(i)]),
    ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['cuffL', cuff, { twin: 'cuffR' }], ['handL', hand, { twin: 'handR' }], ['fingerL', fingers, { twin: 'fingerR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shinL', shin, { twin: 'shinR' }], ['hockL', hock, { twin: 'hockR' }], ['toesL', toes, { twin: 'toesR' }],
    ['chain', chain(false)], ['chainEnd', chain(true)],
  ]);
  return form;
}
