import { carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { leafBy } from './briarPaint.js';
import { ASH, BOLT, CLOUD, COPPER, DAPPLE, DOWN, GAPE, GOLD, INK, MOUTH, SLATE, WHITE, ash, claw, down, flat, frac, lit, locks, pin, plumes, quill, scales, tuftPaint } from './stormPaint.js';

/**
 * The Stormfledgling, carved in pieces: a gryphon's chick, half grown, as big as a calf and all of it at a different age. Grey
 * down in tufts, with the slate feathers of its mantle coming through; a white bib; a head and a beak it has yet to grow
 * into, with the yellow corners of a mouth that is still fed; wings half the size they should be, their flight feathers not
 * all the way out of their copper sheaths; gold feet as big as its mother's; and behind, a lion cub, dappled, with a puff of
 * storm cloud at the end of its tail. There is a spark at the tip of every pin feather.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. It is carved where it stands over the ground, its wings folded;
 * but for its legs, which hang straight down from the joint each piece turns on.
 */
const { PI, abs, atan2, hypot, max, sin } = Math;
const K = 2;

/** Where the joints are, over the ground; the legs, from what they hang on: how long each bone is, and how high and how far forward the next joint. */
export const FLEDGLING = {
  body: [0, 14.6, 4.2], rump: [0, 14.4, -2.6], neck: [0, 17.2, 7.4], head: [0, 21.4, 9.8], jaw: [0, 20.5, 12.8], eye: [3.25, 23, 14], crest: [0, 26.2, 8.6], ear: [3.2, 25, 8.2],
  wing: [5.3, 18, 4.2], hand: [7.1, 14.7, -2.6],
  tail: [[0, 14.8, -10.8], [0, 12.4, -15.4], [0, 13.2, -19.8]],
  fore: { hip: [4, 13, 6], upper: 6.8, lower: 7.5, sole: 1.1, talons: [0, -0.2, 0.9], rest: [4.5, 5.8] },
  hind: { hip: [4, 12.8, -7], upper: 6.2, lower: 6, toes: [0, -4, 1.5], pad: 1, rest: [4.6, -9.6] },
};
const { eye: EYE } = FLEDGLING;

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** Where the bib is, more than 0 on it. */
const bib = (x, y, z) => (z - 5.2) * 0.5 + (14.6 - y) * 0.16 - max(0, abs(x) - 2.6) * 0.7 + (vnoise(x * 0.6, y * 0.6, 1, 31) - 0.5) * 1.6;
/** Its trunk: down, the bib before it, the slate mantle coming through above, and a cub's coat behind. */
function trunk(q) {
  const { x, y, z, tag } = q;
  if (/sheath|vane|spark/.test(tag)) return quill(q);
  if (tag === 'tuft') return tuftPaint(q, y > 17.4 ? SLATE : z < -7 ? ASH : DOWN, y > 17.4 ? 0.06 : 0);
  if (tag === 'bibtuft') return tuftPaint(q, WHITE, 0.16);
  const round = atan2(abs(x), y - 14);
  const run = 60 - z + (y < 14 ? (14 - y) * 0.6 : 0);
  if (bib(x, y, z) > 0) return down(q, 40 - y - z * 0.2, x + 20, { ramp: WHITE, size: 2.3, wide: 1.5, lip: 0.56, more: frac((y + abs(x) * 0.7) / 3.1) < 0.2 ? -0.3 : 0.1 });
  // The cub's coat begins behind its ribs, in tongues.
  if (z < -4.4 + (round - 1.6) * 1.2 + (vnoise(x * 0.7, y * 0.5, 2, 32) - 0.5) * 4) return ash(q, run, round * 5);
  const grown = 1.16 + (vnoise(z * 0.42, round * 1.4, 4, 33) - 0.5) * 0.8;
  if (round < grown) return round < 0.13 ? flat(q, SLATE, -0.24) : plumes(q, run, round * 5.4);
  return down(q, run, round * 5.4);
}
const body = () => carveEven({
  K, pivot: FLEDGLING.body, box: [-10.6, 10.6, 6, 26, -7, 13.6], shell: 0.8, blend: 2.4, core: DOWN[1], skin: 1,
  shapes: [
    loft('hide', 'z', [[-4.6, 0, 14.4, 5.4, 4.8, 5], [-1.6, 0, 14.4, 6.2, 5.1, 5.7], [2, 0, 14.4, 6.6, 5.2, 6.3], [5.4, 0, 14.6, 6.2, 5, 6.3], [8.2, 0, 15, 4.9, 4.4, 5.3], [10.4, 0, 15.6, 3, 3, 3.6]]),
    pair(ell('hide', [4.1, 13.4, 5.8], [2.7, 4, 3.4])),
    ...locks(13, [0, 14.2, 1], [6.6, 5.8, 6.6], { seed: 1, keep: (p, d) => d[2] < 0.7 && p[0] > 2.6 && p[1] < 18.6 && p[2] < 5 }),
    ...locks(5, [0, 14.4, 6], [5.4, 5.6, 5.4], { seed: 4, tag: 'bibtuft', len: 2.6, out: 0.5, keep: (p, d) => d[2] > 0.3 && p[1] < 14.6 && p[0] < 4.4 }),
    // The pins along its spine, in pairs, no two the same age.
    ...[[1.5, 19.4, 5, 4.4], [1.9, 19.5, 2, 6], [1.8, 19.5, -1, 5.2], [1.6, 19, -3.6, 4]].flatMap(([x, y, z, len], i) => pin([x, y, z], [0.5, 1, -0.86], len, { wide: 0.8 + 0.12 * (i % 3), sheath: [0.66, 0.4, 0.5, 0.7][i], n: [1, -0.3, 0.2], bend: [0.2, 0, -0.6] })),
  ],
  paint: trunk,
});
const rump = () => carveEven({
  K, pivot: FLEDGLING.rump, box: [-9, 9, 6, 23, -15, 1], shell: 0.7, blend: 2.2, core: ASH[1], skin: 1,
  shapes: [
    loft('hide', 'z', [[-12, 0, 14, 2.6, 2.4, 2.6], [-10.4, 0, 13.8, 4.2, 3.6, 4], [-7.6, 0, 13.8, 5.4, 4.7, 4.8], [-4.4, 0, 14.2, 5.5, 4.9, 4.8], [-1, 0, 14.4, 5.4, 4.8, 5]]),
    pair(ell('hide', [3.9, 12.8, -7], [2.6, 4.2, 4])),
    ...locks(9, [0, 14, -6], [5.8, 5, 5.8], { seed: 7, len: 3, keep: (p, d) => d[2] < 0.3 && p[0] > 2 }),
    ...pin([1.5, 18.6, -6.4], [0.5, 1, -0.9], 3.4, { wide: 0.7, sheath: 0.74, n: [1, -0.3, 0.2] }),
  ],
  paint: trunk,
});

/** Its neck: white before, down behind, and a ruff that will be a mane. */
const neck = () => carveEven({
  K, pivot: FLEDGLING.neck, box: [-7.6, 7.6, 12, 25, 1, 15], shell: 0.7, blend: 1.6, core: DOWN[1], skin: 1,
  shapes: [
    path('hide', [[0, 15.6, 6.4], [0, 18.4, 8.4], [0, 21.6, 10]], 4.4, 3.5),
    ...[[0.4, 20.6, 5.4, 4.2], [1.9, 20.2, 5.6, 4.4], [3.2, 19.4, 6.4, 4], [4, 18.2, 7.4, 3.6], [1.2, 18.6, 4.2, 4], [2.9, 17.6, 4.8, 3.8]].map(([x, y, z, len]) => horn('tuft', [x, y, z], [x * 0.16, -0.24, -1], len, 1.2, [0, -0.7, 0])),
    ...[[1, 17, 11.6], [2.6, 17.2, 10.8], [0.4, 15.2, 11.2]].map(([x, y, z]) => horn('bibtuft', [x, y, z], [x * 0.14, -1, 0.34], 2.8, 1.1)),
  ],
  paint(q) {
    const { x, y, z } = q;
    if (q.tag === 'tuft') return tuftPaint(q, CLOUD, 0.04);
    if (q.tag === 'bibtuft') return tuftPaint(q, WHITE, 0.16);
    const side = atan2(abs(x), z - 5.4 - (y - 15.6) * 0.6);
    if (side < 1.3 + (vnoise(y * 0.7, x > 0 ? 1 : 2, 1, 34) - 0.5) * 0.5) return down(q, 40 - y, x + 20, { ramp: WHITE, size: 2.1, wide: 1.4, lip: 0.5, more: 0.1 });
    return down(q, 40 - y - z * 0.4, side * 4, { ramp: side > 2.2 ? SLATE : DOWN, size: 2.2, wide: 1.5, lip: 0.56 });
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const head = () => carveEven({
  K: 2.7, pivot: FLEDGLING.head, box: [-6.8, 6.8, 16.8, 28.4, 3.8, 22], shell: 0.5, blend: 1.3, core: DOWN[1], skin: 0.8,
  shapes: [
    ell('hide', [0, 22.7, 10.8], [4.5, 4.1, 4.9]), pair(ell('hide', [2.5, 20.9, 11.8], [2.3, 2.1, 2.5])), ell('hide', [0, 21.4, 8], [3.5, 3.4, 3.2]),
    // A beak it has yet to grow into: high at the root, and hooked over the end of the other half.
    path('beak', [[0, 22.5, 13.8], [0, 22.5, 16.4], [0, 21.5, 18.8], [0, 19.8, 20.1], [0, 18.4, 20.2]], 2.5, 0.4, { hard: true, flat: 0.78, pow: 1.35 }),
    pair(path('gape', [[2.5, 20.9, 12.6], [1.95, 20.7, 15.2], [1.35, 20.9, 17]], 0.66, 0.36, { hard: true })),
    pair(ell('eye', EYE, [1.45, 1.75, 1.7], { hard: true })),
    // A scowl, though it is only a baby.
    pair(path('brow', [[1.2, 24.6, 15.4], [3.2, 25.3, 14.6], [4.8, 24.7, 12], [4.9, 23.2, 9.6]], 0.84, 0.5, { hard: true })),
    ...[[4.2, 21, 10.4, 0.7, -0.2, -0.7], [3.9, 19.8, 9.8, 0.5, -0.6, -0.7], [4.2, 22.4, 8.6, 0.7, 0.1, -0.9], [2.4, 19, 9.6, 0.2, -1, -0.5]].map(([x, y, z, a, b, c]) => horn('tuft', [x, y, z], [a, b, c], 2.8, 0.95)),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'eye') {
      if (q.d > 0) return 0;
      // Storm-gold, lit from inside, about a pupil too big for it.
      const [e, h, f] = [abs(x) - EYE[0], y - EYE[1], z - EYE[2]];
      if (hypot(e - 0.5, h - 0.72, f - 1.36) < 0.42) return 0xffffff | GLOW;
      const a = hypot(e - 0.72, h - 0.04, f - 1.24);
      return a < 0.86 ? 0x06060c : a < 1.6 ? 0xffb81c | GLOW : a < 1.94 ? 0xd87404 | GLOW : INK;
    }
    if (tag === 'tuft') return tuftPaint(q, WHITE, 0);
    if (tag === 'brow') return q.d > 0 ? 0 : toneAt(SLATE, clamp01(0.2 + q.ny * 0.4 + q.nz * 0.1));
    if (tag === 'gape') return q.d > 0 ? 0 : toneAt(GAPE, clamp01(0.5 + q.ny * 0.4));
    if (tag === 'beak') {
      if (q.d > 0) return 0;
      if (q.ny < -0.5 && z < 19 && abs(x) < 1.5) return toneAt(MOUTH, 0.5);
      const cere = z < 15.8 + (y - 22) * 0.2;
      if (hypot((y - 23) * 0.9, z - 15.4) < 0.42 && abs(x) > 1) return INK;
      return cere ? toneAt(GAPE, lit(q, -0.1)) : toneAt(GOLD, lit(q, z > 18.6 && y < 20.4 ? -0.36 : 0.08, { mottle: 0.2, size: 1.4 }));
    }
    // A dark mask back through the eye, a slate crown, and the rest of its face white.
    const mask = abs(y - 22.8 - (EYE[2] - z) * 0.1) < 1.1 + (z > 13.4 ? 0.5 : 0) && z > 7.4 && abs(x) > 2.2;
    if (mask) return q.d > 0.06 ? 0 : flat(q, [INK, 0x141a2a, 0x22304a], 0);
    if (y > 24 + (vnoise(x * 0.8, z * 0.6, 1, 35) - 0.5) * 1.4 - max(0, 9 - z) * 0.9) return plumes(q, 30 - z, x * 1.1 + 20, { size: 1.7, wide: 1.4, lip: 0.34, hem: 0.24 });
    return down(q, 30 - z, y + 20, { ramp: WHITE, size: 1.9, wide: 1.3, lip: 0.42, more: 0.06 });
  },
});
/** The lower half of its beak, the soft of its throat, and its tongue. */
const jaw = () => carveEven({
  K: 2.7, pivot: FLEDGLING.jaw, box: [-3.4, 3.4, 16.4, 21.6, 8.6, 20], shell: 0.4, blend: 0.9, core: MOUTH[0], skin: 0.7,
  shapes: [
    path('beak', [[0, 19.9, 12.4], [0, 19.5, 15.4], [0, 19.8, 18.6]], 1.75, 0.5, { hard: true, flat: 0.94 }), ell('hide', [0, 19.4, 11.2], [2.5, 1.9, 2.4]),
    path('tongue', [[0, 20.6, 13], [0, 20.8, 15.6], [0, 20.5, 17]], 0.7, 0.36, { hard: true, flat: 1.4 }),
  ],
  paint(q) {
    if (q.tag === 'tongue') return q.d > 0 ? 0 : MOUTH[q.ny > 0.5 ? 3 : 2];
    if (q.y > 20.7) return 0;
    if (q.tag === 'beak') return q.d > 0 ? 0 : q.ny > 0.5 && abs(q.x) < 1.2 ? MOUTH[1] : abs(q.x) > 1.1 && q.y > 20 && q.z < 15.6 ? GAPE[2] : toneAt(GOLD, lit(q, 0.02));
    return down(q, 30 - q.z, q.x + 20, { ramp: WHITE, size: 1.6, wide: 1.2, lip: 0.36, more: 0.02 });
  },
});
/** A lid over the left eye: half a shell, turned down over it to shut. */
const lid = () => carveForm({
  K: 2.7, pivot: EYE, box: [EYE[0] - 2.2, EYE[0] + 2.2, EYE[1] - 0.6, EYE[1] + 2.6, EYE[2] - 2.5, EYE[2] + 2.5], blend: 0.2, core: SLATE[1], skin: 0.6,
  shapes: [less(ell('lid', EYE, [1.95, 2.25, 2.2], { hard: true }), { d: (x, y) => y - EYE[1] + 0.1 }, ell('eye', EYE, [1.5, 1.8, 1.76]))],
  paint: (q) => (q.d > 0 ? 0 : toneAt(SLATE, clamp01(0.34 + (q.y - EYE[1]) * 0.12))),
});
/** The first quills of its crest, and the lightning in them. */
const crest = () => carveEven({
  K: 2.5, pivot: FLEDGLING.crest, box: [-5, 5, 24.6, 34, -1, 11], blend: 0.3, core: COPPER[1], skin: 0.6,
  shapes: [...pin([0, 25.6, 9], [0, 1, -0.62], 6.8, { sheath: 0.6, wide: 0.86, r: 0.66 }), ...pin([1.5, 25.4, 8.4], [0.44, 1, -0.8], 5.2, { sheath: 0.64, wide: 0.76, r: 0.6 })],
  paint: quill,
});
const ear = () => carveForm({
  K, pivot: FLEDGLING.ear, box: [1, 9, 23.4, 31.4, 0.6, 11], blend: 0.5, core: SLATE[1], skin: 0.7,
  shapes: [horn('tuft', [3, 24.6, 8.6], [0.62, 1, -0.5], 5.4, 1.25, [0.4, 0, -0.9]), horn('tuft', [3.6, 24.2, 7.4], [0.8, 0.7, -0.8], 4, 1.05), horn('tuft', [2.6, 24.8, 7.6], [0.3, 0.9, -0.9], 3.6, 1)],
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.74 ? DOWN[4] : tuftPaint(q, SLATE, -0.04)),
});

/* ------------------------------------------------------------ the wings ------------------------------------------------------------ */

/** A feather of the left wing, folded: from `a` to `b`, flat against its side; `k` its own number. */
const vane = (a, b, wide, k, sheath = 0) => [
  Object.assign(leafBy(a.map((v, i) => v + (b[i] - v) * sheath * 0.8), b, wide, [1, 0.12, 0]), { tag: 'vane', k }),
  ...(sheath ? [path('sheath', [a, a.map((v, i) => v + (b[i] - v) * sheath)], 0.62, 0.52, { hard: true })] : []),
];
/** The arm: a thick downy thing from the shoulder to the wrist, with its first two rows of coverts. */
const wing = () => carveForm({
  K, pivot: FLEDGLING.wing, box: [2.6, 11.4, 7.4, 22, -9.4, 8.4], shell: 0.6, blend: 0.8, core: SLATE[1], skin: 0.8,
  shapes: [
    path('hide', [[5, 17.8, 4.6], [6.4, 17, 1.4], [7.1, 14.9, -2.6]], 2.7, 2, { flat: 0.66 }),
    ...[[6.2, 15.8, 4.2, -4.2, -3.4, 0], [6.8, 15.2, 2.2, -4, -4.4, 1], [7.2, 14.6, 0.2, -3.2, -5.2, 2], [7.3, 14.4, -1.8, -2.4, -5.6, 3]].flatMap(([x, y, z, dy, dz, k]) => vane([x, y, z], [x + 0.8, y + dy, z + dz], 1.5, k)),
    ...[[6.6, 17.6, 3.2, -3, -3.2, 5], [7.2, 17, 0.8, -2.6, -3.8, 6], [7.6, 16, -1.6, -1.8, -4.2, 7]].flatMap(([x, y, z, dy, dz, k]) => vane([x, y, z], [x + 0.7, y + dy, z + dz], 1.3, k)),
    ...[[6.6, 13.8, 3.2, 1], [7.2, 12.8, 0.6, 0.8]].map(([x, y, z, r]) => horn('tuft', [x, y, z], [0.3, -0.7, -0.8], 3, r)),
  ],
  paint: (q) => (q.tag === 'hide' ? down(q, 40 - q.z - q.y * 0.5, q.y + 20, { ramp: q.y > 17 - q.z * 0.1 ? SLATE : DOWN, size: 2.1, wide: 1.5, lip: 0.5 }) : q.tag === 'tuft' ? tuftPaint(q) : quill(q)),
});
/** The hand of it: flight feathers, the inner three that are nearly out, and the outer three that are mostly sheath. */
const flight = (list, more) => () => carveForm({
  K, pivot: FLEDGLING.hand, box: [5.4, 11, 7.6, 21, -16.6, 0.6], shell: 0.5, blend: 0.6, core: SLATE[1], skin: 0.8,
  shapes: [...more, ...list.flatMap(([y0, y, z, wide, sheath], k) => {
    const b = [8.2 + 0.1 * k, y, z];
    return [...vane([7.4 + 0.1 * k, y0, -2.8], b, wide, k + 9, sheath), ell('spark', [b[0], b[1], b[2]], 0.46, { hard: true })];
  })],
  paint: (q) => (q.tag === 'hide' ? down(q, 40 - q.z, q.y + 20, { ramp: DOWN, size: 1.9, wide: 1.4, lip: 0.4 }) : quill(q)),
});
const hand = flight([[15.6, 16.8, -10.4, 1.35, 0.2], [15.2, 15.6, -12.4, 1.35, 0.24], [14.8, 14.4, -13.8, 1.35, 0.3]], [ell('hide', [7.2, 14.8, -2.8], [1.3, 2.1, 2.2])]);
const fan = flight([[14.4, 13, -13.6, 1.25, 0.42], [14, 12, -12.4, 1.15, 0.5], [13.6, 11.2, -10.8, 1.05, 0.6]], []);

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

const TAIL = FLEDGLING.tail;
const tail = (i, r0, r1) => () => carveEven({
  K, pivot: TAIL[i], box: [-2.6, 2.6, 9.6, 17.4, i ? -21.2 : -17, i ? -13.8 : -9], shell: 0.4, blend: 0.6, core: ASH[1], skin: 0.8,
  shapes: [path('hide', [TAIL[i], TAIL[i].map((v, k) => (v + TAIL[i + 1][k]) / 2 - (k === 1 ? 0.3 : 0)), TAIL[i + 1]], r0, r1)],
  paint: (q) => {
    const t = i + q.shape.along(q.x, q.y, q.z);
    return frac(t * 2.4 + 0.2) < 0.34 ? flat(q, DAPPLE, 0.06) : ash(q, 40 - q.z, atan2(q.x, q.y - 13) * 1.6, { dapples: 0, lip: 0.24 });
  },
});
/** A puff of storm cloud, with the storm in it. */
const puff = () => carveEven({
  K, pivot: TAIL[2], box: [-4.4, 4.4, 9, 19.4, -28, -17.6], shell: 0.5, blend: 1, core: CLOUD[1], skin: 0.9,
  shapes: [
    ell('hide', [0, 13.8, -21.4], [2.3, 2.3, 2.6]), pair(ell('hide', [1.6, 13.2, -22.4], [1.5, 1.6, 1.8])), ell('hide', [0, 15.4, -22.2], [1.6, 1.4, 1.7]), ell('hide', [0, 12.2, -22.6], [1.5, 1.4, 1.6]),
    ...[[0, 14, -24, 0, 0.4, -1, 3.4], [1.4, 13.6, -23.4, 0.7, 0.1, -1, 3], [0.6, 15.6, -23, 0.3, 0.8, -1, 2.8], [0.8, 12, -23, 0.4, -0.7, -1, 2.6]].map(([x, y, z, a, b, c, len]) => horn('tuft', [x, y, z], [a, b, c], len, 1.1)),
    pair(ell('spark', [1.9, 14.8, -21.2], 0.5, { hard: true })), ell('spark', [0, 12.9, -20], 0.46, { hard: true }),
  ],
  paint: (q) => (q.tag === 'spark' ? (q.d > 0 ? 0 : BOLT[2]) : q.tag === 'tuft' ? tuftPaint(q, CLOUD, 0.1) : down(q, 40 - q.z, atan2(q.x, q.y - 13.8) * 2.4, { ramp: CLOUD, size: 1.9, wide: 1.5, lip: 0.5 })),
});

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { fore: F, hind: H } = FLEDGLING;
/** The eagle's: a drumstick in down, with a ragged hem over the scales. */
const arm = () => carveForm({
  K, box: [-4, 4, -10.2, 4, -4, 4.4], shell: 0.7, blend: 1, core: DOWN[1], skin: 0.9,
  shapes: [
    path('hide', [[0, 1.2, 0.2], [0, -2.4, 0.4], [0, -F.upper, 0]], 3, 1.6, { flat: 0.86 }),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * PI * 2 + 0.3;
      return horn('tuft', [sin(a) * 1.1, -F.upper + 0.6, Math.cos(a) * 1.1], [sin(a) * 0.24, -1, Math.cos(a) * 0.24], 2.8 + (i % 2) * 0.7, 0.9);
    }),
  ],
  paint: (q) => (q.tag === 'tuft' ? tuftPaint(q, DOWN, 0.06) : down(q, 20 - q.y, atan2(q.x, q.z) * 2.2 + 20, { ramp: q.z > 1 && q.y > -4 ? WHITE : DOWN, size: 2.2, wide: 1.5, lip: 0.56 })),
});
const shin = () => carveForm({
  K: 2.4, box: [-2, 2, -F.lower - 1, 1.6, -2.2, 2.2], shell: 0.2, blend: 0.6, core: GOLD[1], skin: 0.7,
  shapes: [path('hide', [[0, 0.2, 0], [0, -F.lower * 0.5, 0.12], [0, -F.lower + 0.3, 0]], 1.24, 1.06), ell('hide', [0, -F.lower + 0.5, 0], [1.4, 1.2, 1.4])],
  paint: (q) => scales(q, 20 - q.y),
});
/** A toe along `d`, `len` long, with a hooked claw at the end of it: it stands on the ground `F.sole` under the ankle. */
const toe = (p, [dx, dz], len, r) => {
  const at = (t, y) => [p[0] + dx * len * t, y, p[2] + dz * len * t];
  const low = -F.sole + r;
  return [
    path('toe', [[p[0], p[1], p[2]], at(0.5, low + 0.5), at(1, low + 0.04)], r * 1.16, r, { hard: true }), ell('toe', at(0.62, low + 0.42), [r * 1.1, r * 0.98, r * 1.1], { hard: true }),
    path('claw', [at(0.98, low + 0.36), at(1.3, low + 0.5), at(1.56, low - 0.12), at(1.66, -F.sole + 0.34)], r * 0.76, 0.26, { hard: true }),
  ];
};
const footPaint = (q) => (q.y < -F.sole ? 0 : q.tag === 'claw' ? claw(q) : q.ny < -0.7 ? flat(q, GOLD, -0.2) : scales(q, 20 + hypot(q.x, q.z), { size: 0.96, lip: 0 }) || flat(q, GOLD));
const foot = () => carveForm({ K: 2.4, box: [-2.4, 2.4, -1.6, 2, -5.4, 2.4], blend: 0.5, core: GOLD[1], skin: 0.7, shapes: [ell('toe', [0, -0.1, 0.2], [1.6, 1, 1.7], { hard: true }), ...toe([0, -0.1, -0.6], [0, -1], 2.2, 0.78)], paint: footPaint });
const talons = () => carveForm({
  K: 2.4, pivot: F.talons, box: [-6, 6, -1.6, 1.6, -0.8, 8.6], blend: 0.4, core: GOLD[1], skin: 0.7,
  shapes: [...toe([0.9, -0.1, 0.8], [0.52, 0.86], 3.2, 0.84), ...toe([0, -0.1, 1], [0, 1], 3.9, 0.9), ...toe([-0.9, -0.1, 0.8], [-0.52, 0.86], 3.2, 0.84)],
  paint: footPaint,
});

/** The lion's: a haunch, a shank, the long bone of the foot and a paw. */
const thigh = () => carveForm({
  K, box: [-4.6, 4.6, -9, 5.4, -4.6, 5.4], shell: 0.5, blend: 1.2, core: ASH[1], skin: 0.9,
  shapes: [path('hide', [[0, 1.4, -0.2], [0.3, -2, 0.7], [0, -H.upper, 0]], 4, 2.05, { flat: 0.78 }), horn('tuft', [0, -4, -2], [0, -0.7, -1], 3, 1), horn('tuft', [0.4, -1.4, -3], [0.1, -0.7, -1], 3, 1.1)],
  paint: (q) => (q.tag === 'tuft' ? tuftPaint(q, ASH) : ash(q, 20 - q.y - q.z * 0.3, atan2(q.x, q.z) * 2.6 + 20)),
});
const shank = () => carveForm({
  K, box: [-2.8, 2.8, -H.lower - 1.6, 2.2, -3, 3], shell: 0.4, blend: 0.8, core: ASH[1], skin: 0.8,
  shapes: [path('hide', [[0, 0, 0], [0, -H.lower * 0.45, -0.3], [0, -H.lower, 0]], 2.1, 1.3, { flat: 0.86 })],
  paint: (q) => ash(q, 20 - q.y, atan2(q.x, q.z) * 1.8 + 20, { dapples: 0.8 }),
});
const hock = () => carveForm({
  K, box: [-2.2, 2.2, H.toes[1] - 1.4, 1.8, -2.2, 3.2], shell: 0.3, blend: 0.6, core: ASH[1], skin: 0.8,
  shapes: [path('hide', [[0, 0, 0], [0, H.toes[1] * 0.5, 0.5], [0, H.toes[1] + 0.5, H.toes[2] - 0.1]], 1.32, 1.1, { flat: 0.92 })],
  paint: (q) => (frac((q.y + 20) / 2.1) < 0.36 ? flat(q, DAPPLE, 0.04) : ash(q, 20 - q.y, atan2(q.x, q.z) * 1.4 + 20, { dapples: 0, lip: 0.2 })),
});
const paw = () => carveForm({
  K: 2.4, box: [-2.8, 2.8, -H.pad - 0.4, 2, -2, 5], blend: 0.7, core: ASH[1], skin: 0.7,
  shapes: [
    ell('hide', [0, 0.1, 0.4], [1.9, 1.3, 1.9]), ...[[-1.45, 1.5], [-0.5, 2.1], [0.5, 2.1], [1.45, 1.5]].flatMap(([x, z]) => [ell('toe', [x, -0.16, z], [0.72, 0.9, 1.14]), path('claw', [[x, 0, z + 0.8], [x, -0.1, z + 1.7], [x, -0.7, z + 2]], 0.3, 0.16, { hard: true })]),
  ],
  paint: (q) => (q.y < -H.pad || q.d > 0 ? 0 : q.tag === 'claw' ? claw(q) : q.y < -H.pad + 0.5 ? 0x1c181e : q.crease > 0.72 && q.z > 1.6 ? DAPPLE[1] : flat(q, ASH, 0.12)),
});

let form = null;
export function stormfledglingForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['rump', rump], ['neck', neck], ['head', head], ['jaw', jaw], ['lidL', lid, { twin: 'lidR' }], ['crest', crest], ['earL', ear, { twin: 'earR' }],
    ['wingL', wing, { twin: 'wingR' }], ['handL', hand, { twin: 'handR' }], ['fanL', fan, { twin: 'fanR' }],
    ['tailA', tail(0, 1.6, 1.2)], ['tailB', tail(1, 1.2, 1)], ['puff', puff],
    ['armL', arm, { twin: 'armR' }], ['shinL', shin, { twin: 'shinR' }], ['footL', foot, { twin: 'footR' }], ['talonsL', talons, { twin: 'talonsR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['pawL', paw, { twin: 'pawR' }],
  ]));
}
