import { clamp01, ell, hoop, horn, less, links, loft, pair, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { cut, lit } from './manForm.js';
import { flame, joinCinder } from './cinderForm.js';
import { BLACKENED, FIRE, GATE, HIDE, HOT, KERATIN, LEATHER, PALE, PIT_U, RAW, SCAR, TEETH, gateC, hairC, hellish, keratinC } from './pitForm.js';

/**
 * The Hellcaller, carved in pieces of the stuff of src/entities/pitForm.js: the fool of the pit. It has taken off its own skin and
 * had it made up again as a fool's coat, dark on one side and pale on the other, with a hood, a collar cut in points and a cape;
 * and under that it goes about in its ribs, with its heart alight between them. Its horns droop like the points of a cap, and where
 * the bells would be there are heads.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

/** Each joint from the one it hangs on. */
export const CALLER_BONES = {
  hip: 22.8, waist: 1.4, neck: [0, 12.8, 4.4], shoulder: [6, 11.4, 0.8], arm: 10.2, grip: 11, wrist: 11, leg: [2.8, 0, 0], thigh: 10.6, shin: 9.6, sole: 2.6,
};

/* ------------------------------------------------------------ its coat ------------------------------------------------------------ */

/** Its own skin, `dark` or pale: `u` across the folds, `rim` in from the edge of it, `seam` from where it is sewn. */
function skinC(q, dark, { u = 0, rim = 9, seam = 9, along = 0, more = 0 } = {}) {
  if (q.d > 0) return 0;
  // Sewn with cord, in long stitches.
  if (seam < 0.95 && ((along / 1.5) % 1 + 1) % 1 < 0.42) return LEATHER[4];
  if (seam < 0.36) return HIDE[0];
  if (rim < 0.75) return dark ? HIDE[0] : RAW[1];
  const l = lit(q, more + 0.15 * sin(u) + (vnoise(q.x * 0.5, q.y * 0.3, q.z * 0.5, 651) - 0.5) * 0.24, { base: 0.5, top: 0.22, front: 0.08, fold: 0.3, mottle: 0.12, size: 2 });
  // Pores and old marks that were its own.
  if (vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 652) > 0.76) return toneAt(dark ? BLACKENED : RAW, l * 0.8);
  return toneAt(dark ? HIDE : SCAR, l + (dark ? 0.04 : 0));
}
/** Which side of a coat of two colours this is, turned about in every other row. */
const motley = (x, turned = 0) => (x > 0) !== !!turned;
/** Raw meat, in strings along `u`. */
const meatC = (q, u, more = 0) => (q.d > 0 ? 0 : toneAt(RAW, lit(q, more - 0.14 + 0.16 * sin(u), { base: 0.46, top: 0.24, front: 0.1, mottle: 0.16, size: 1.6 })));
const boneC = (q, more = 0) => (q.d > 0 ? 0 : toneAt(TEETH, lit(q, more, { base: 0.44, top: 0.3, front: 0.12, fold: 0.5, mottle: 0.2, size: 1.2 })));

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const HULL = loft('raw', 'y', [[-2.4, 0, -0.6, 2.4, 2.2, 2.2], [1.6, 0, -0.8, 3.6, 3.4, 3], [6, 0, -0.4, 4.8, 4.5, 3.8], [10, 0, 0, 5, 4.2, 3.8], [12.4, 0, 0.6, 3.6, 2.8, 3], [14, 0, 1.6, 2, 1.8, 2]]);
/** How far (x, y, z) is from it, in the space of its chest: what an arm must stay out of. */
export const girth = (x, y, z) => HULL.d(x, y, z) - 0.6;
const RIBS = [[2.4, 3.3], [4.2, 4], [6, 4.5], [7.8, 4.7], [9.6, 4.5]];
const rib = ([y, w]) => path('rib', [[0.4, y + 1.9, -3.6], [w * 0.84, y + 1.7, -2.5], [w, y + 0.6, 0.4], [w * 0.72, y - 0.5, 2.9], [0.5, y + 0.2, 3.9]], 0.62, 0.56, { hard: true });
/** A collar cut in points, that hangs over its shoulders. */
const COLLAR = loft('skin', 'y', [[2, 0, 0.8, 8.4, 6.6, 6], [7, 0, 0.8, 7.6, 5.6, 5.4], [10.4, 0, 1, 6.4, 4.6, 4.6], [12.6, 0, 2, 4, 3.6, 4], [14.2, 0, 3, 3, 3, 3.2]]);
const POINTS = 9;
/** Round it by the point: [which point, 0 at the notch to 1 at the tip]. */
const dag = (x, z, n = POINTS) => { const k = ((atan2(x, z) / (2 * PI)) + 1 + 0.5 / n) * n; return [floor(k) % n, 1 - abs(k % 1 - 0.5) * 2]; };
const collarHem = (x, z) => { const [, t] = dag(x, z); const out = clamp01((abs(x) - 3.4) / 3); return 10.9 - (z > 0 ? 3.4 - 1.8 * out : 6.2 - 4.6 * out) * t ** 0.9; };
const chest = () => ({
  K: 1.85, box: [-9.4, 9.4, -3.2, 15.4, -7, 8], blend: 0.8, shell: 0.4, core: RAW[0],
  shapes: [
    // Its back, and nothing before that but a cage.
    { ...HULL, tag: 'raw', hard: true, d: (x, y, z) => max(abs(HULL.d(x, y, z) + 0.5) - 0.55, z + 1.4 - 0.9 * ramp01(10, 12, y) * 8, y - 13.6) },
    path('raw', [[0, -2.8, -0.4], [0, 0, -0.8], [0, 2.6, -2]], 2.1, 1.5), path('raw', [[0, 12, -0.6], [0, 13.2, 2], [0, 13.4, 4.2]], 1.9, 1.7),
    ...RIBS.map((r) => pair(rib(r))), path('rib', [[0, 2.8, 4.1], [0, 7, 4.3], [0, 11.4, 3.7]], 0.62, 0.8, { hard: true }),
    path('spine', [[0, -2, -1.8], [0, 3, -3.4], [0, 8, -3.9], [0, 12, -2.6]], 0.9, 0.8, { hard: true }),
    { tag: 'skin', hard: true, d: (x, y, z) => max(abs(COLLAR.d(x, y, z) - 0.2 * sin(atan2(x, z) * POINTS * 2)) - 0.48, collarHem(x, z) - y, y - 13.8 + 0.3 * max(0, z - 2)) },
    // The sleeves of it, knotted before the throat.
    pair(path('knot', [[3.4, 11.8, 4.4], [1.4, 10.9, 6.2], [0, 10.6, 6.6]], 0.95, 1)), ell('knot', [0, 10.4, 6.7], [1.4, 1.2, 1.1]), path('knot', [[-0.6, 10.2, 7], [-2.2, 9, 7.3], [-2.9, 7.4, 6.9]], 0.75, 0.5), path('knot', [[0.6, 10.2, 7], [2.4, 9.4, 7.3], [3.5, 8.2, 6.8]], 0.75, 0.5),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'skin') { const [n, t] = dag(x, z); return skinC(q, n % 2 === 1 || (n === 0 && x > 0), { u: atan2(x, z) * POINTS * 2, rim: y - collarHem(x, z), seam: t < 0.12 && y > collarHem(x, z) + 1 ? t * 4 : 9, along: y }); }
    if (tag === 'knot') return skinC(q, x > 0, { u: y * 2.4, more: 0.04 });
    if (tag === 'rib') return boneC(q, -0.06 * abs(x) * 0.3);
    if (tag === 'spine') return boneC(q, (y * 0.62 % 1 + 1) % 1 < 0.4 ? -0.3 : 0.02);
    return meatC(q, x * 2.2 + y * 0.9, z > -1 && y < 11 ? -0.1 : 0);
  },
});

/** Its heart, that burns between its ribs. */
export const HEART_AT = [0, 7, 0.4];
const heart = () => ({
  K: 2, box: [-3.4, 3.4, -4.4, 5.2, -3, 3], blend: 1.2, shell: 0.2, core: PALE & 0xffffff,
  shapes: [ell('fire', [-0.5, 0.4, 0], [2.1, 2.1, 1.9]), ell('fire', [0.8, 0.8, 0.1], [1.7, 1.7, 1.7]), ell('fire', [0.2, -1.4, 0.1], [1.5, 1.9, 1.4]), path('vein', [[0.6, 1.8, 0], [1.2, 3.4, -0.4], [0.6, 4.6, -1]], 0.7, 0.5), path('vein', [[-0.8, 1.8, 0], [-1.3, 3.2, -0.3], [-2.2, 4, -0.8]], 0.55, 0.4)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'vein') return RAW[1];
    const v = abs(vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 653) - 0.5);
    return v < 0.05 ? RAW[1] : hellish(0.98 - v * 1.3 - hypot(q.x, q.y) * 0.06);
  },
});

/** What is left of the coat, down its back: two halves of it, patched, the hem in points. */
export const CAPE_AT = [0, 11.2, -3.2];
const CAPE = 25;
const capeHem = (x) => { const k = (x + 40) / 3.4; const n = floor(k); return -CAPE + 5.2 * abs(k - n - 0.5) * 2 + 2.4 * vnoise(n * 2.3, 1, 0, 654); };
const capeWide = (y) => 5 + clamp01(-y / CAPE) * 4.4;
const capeOut = (x, y) => -0.7 - clamp01(-y / CAPE) * 1.4 + 0.045 * x * x + 0.42 * sin(x * 1.5) * clamp01(-y / 8);
const PATCHES = [[-3.4, -8.6, 2, 2.4], [4.4, -14.6, 2.1, 1.9], [-4.8, -17.8, 1.7, 2]];
const cape = () => ({
  K: 1.7, box: [-10.4, 10.4, -CAPE - 0.6, 1.6, -4.4, 4.6], blend: 0.1, core: HIDE[0],
  shapes: [{ tag: 'skin', hard: true, d: (x, y, z) => max(abs(z - capeOut(x, y)) - 0.5, y - 1, capeHem(x) - y, abs(x) - capeWide(y)) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (q.nz > 0.35) return toneAt(RAW, lit(q, -0.3 + 0.1 * sin(x * 1.5)));
    const at = PATCHES.findIndex(([a, b, w, h]) => max(abs(x - a) - w, abs(y - b) - h) < 0.4);
    const seam = at < 0 ? abs(x) : abs(max(abs(x - PATCHES[at][0]) - PATCHES[at][2], abs(y - PATCHES[at][1]) - PATCHES[at][3]));
    return skinC(q, motley(x, at >= 0), { u: x * 1.5, rim: min(y - capeHem(x), capeWide(y) - abs(x)), seam, along: at < 0 ? y : x + y, more: -0.12 * clamp01(-y / CAPE) });
  },
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const HOOD = loft('skin', 'y', [[-3.4, 0, -0.4, 4, 3.6, 3.6], [0, 0, 0.2, 4.4, 4.4, 4.4], [3.6, 0, 0.6, 4.8, 4.9, 5], [6.8, 0, 0.2, 4.2, 4.2, 4.8], [9.2, 0, -1, 2.4, 2.4, 3], [10.4, 0, -2, 0.8, 0.8, 1.2]]);
/** Open round its face. */
const hole = (x, y) => hypot(x / 3.7, (y - 2.6) / 5.4) - 1;
const HORN = [[2.6, 6.8, -0.6], [5.4, 10.8, -1.4], [9.8, 12.6, -1], [14.2, 11.4, 0], [17.4, 8.6, 1], [20.4, 9.8, 1.8]];
/** Where the heads hang from: near the head, and out at the end. */
export const HOOK = { near: [9.6, 11.2, -1], far: [17, 7.6, 1] };
/** One eye is larger than the other. */
const EYES = [[1.62, 4.9, 1.22], [-1.6, 4.6, 0.9]];
/** The line of its grin. */
const grin = (x) => 0.9 + 0.13 * x * x;
const head = () => ({
  K: 2, box: [-21, 21, -4, 15.4, -7, 8], blend: 0.8, shell: 0.3, core: RAW[0],
  shapes: [
    ell('face', [0, 3.8, 1.2], [3.4, 4.6, 4]), ell('face', [0, 1.6, 3], [2.9, 1.9, 2.8]), pair(path('face', [[2.6, 3.2, 3.2], [3, 2, 2]], 0.9, 0.9)), path('face', [[0, -3, -0.6], [0, 0.6, 0]], 1.9, 2.2),
    path('face', [[-3, 6.3, 3.2], [-1.4, 6.5, 4.8], [0, 5.7, 5.2], [1.4, 6.9, 4.8], [3, 6.8, 3.2]], 0.62, 0.62),
    ...[-2.75, -2, -1.2, -0.4, 0.4, 1.2, 2, 2.75].map((x) => path('tooth', [[x, grin(x) + 1.5, 5.7 - 0.24 * x * x], [x * 1.02, grin(x) - 0.4, 5.9 - 0.24 * x * x]], 0.5, 0.36, { hard: true })),
    { tag: 'skin', hard: true, d: (x, y, z) => max(abs(HOOD.d(x, y, z) - 0.24 * sin(atan2(x, z) * 7 + y * 0.3) * ramp01(3, 0, y)) - 0.52, -3.2 - y, z > 0.4 ? -hole(x, y) * 4 : -9) },
    pair(path('horn', HORN, 1.95, 0.34, { hard: true, pow: 0.9 })),
    ...[HOOK.near, HOOK.far].flatMap(([x, y, z], i) => [-1, 1].map((s) => hoop('iron', [s * x, y + 0.9 - i * 0.3, z], 1.5 - i * 0.2, 0.4, 'x'))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'horn') return keratinC(q, 17, 0.12, 0.96);
    if (tag === 'iron') return gateC(q, 0.24, 0.8);
    if (tag === 'tooth') return boneC(q, 0.16);
    if (tag === 'skin') return skinC(q, x > 0, { u: atan2(x, z) * 7, rim: z > 0.4 ? hole(x, y) * 4 : 9, seam: abs(x), along: y + z });
    if (z > 2) {
      for (const [ex, ey, r] of EYES) {
        const e = hypot(x - ex, y - ey);
        // No lids to them. The pupils are pinpricks.
        if (e < 0.34) return 0x240406;
        if (e < r) return e > r - 0.36 ? HOT : PALE;
        if (e < r + 0.55) return RAW[0];
      }
      if (hypot((abs(x) - 0.55) * 1.2, (y - 3) * 0.7) < 0.5) return RAW[0];
      if (y < grin(x) + 0.5) return FIRE;
    }
    return meatC(q, x * 2.6 + sin(y * 1.1), 0.06);
  },
});
export const JAW = [0, 1.2, 0.8];
/** Its jaw, with a goat's beard on it. */
const jaw = () => ({
  K: 2.1, box: [-4.6, 4.6, -10.4, 3.4, -1.6, 7], blend: 0.8, core: RAW[0],
  shapes: [
    path('face', [[-3.1, 1, 0], [-2.6, -0.9, 2.6], [0, -1.9, 4.8], [2.6, -0.9, 2.6], [3.1, 1, 0]], 0.95, 0.95), ell('face', [0, -2.2, 4], [1.6, 1.3, 1.6]),
    ...[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((x) => path('tooth', [[x, grin(x) - 3.3, 4.8 - 0.26 * x * x], [x * 1.02, grin(x) - 1.75, 5 - 0.26 * x * x]], 0.46, 0.32, { hard: true })),
    ...[[0, -6.8, 5.9], [-0.9, -5.2, 5], [0.9, -5.8, 5.2]].map((to, i) => path('hair', [[to[0] * 0.6, -2.4, 4.4], [to[0], (to[1] - 2.4) / 2, 5.4], to], 1.05 - i * 0.1, 0.2, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? boneC(q, 0.12) : q.tag === 'hair' ? hairC(q, q.x * 2.4) : q.ny > 0.5 && q.z < 4.4 ? RAW[1] : meatC(q, q.x * 2.4 + q.z, 0.04)),
});

/* ------------------------------------------------------------ the heads ------------------------------------------------------------ */

/** How far a head hangs under the ring in its crown, and how big it is. */
export const HEAD_R = 2.5;
export const CROWN = 3.3;
/** Whose they were: 0 one of the hunters', 1 an orc's, 2 a dwarf's, still in his helmet. */
const socket = (k) => pair(ell('', [1, 0.15, 2.1], [0.78 + 0.1 * (k === 1), 0.8, 1.3]));
const skull = (k) => () => {
  const wide = k === 1 ? 1.1 : 1;
  const nose = { d: (x, y, z) => max(abs(x) - 0.42 * clamp01((0.1 - y) * 1.2), abs(y + 0.9) - 0.6, 1.8 - z) };
  const HELM = ell('', [0, 0.9, -0.3], [2.75, 2.5, 2.9]);
  return {
    K: 2.35, box: [-3.6, 3.6, -3, 4.6, -3.6, 3.6], blend: 0.7, shell: 0.2, core: FIRE & 0xffffff,
    shapes: [
      less(ell('bone', [0, 0.7, -0.4], [2.25 * wide, 2.15, 2.5]), socket(k)), less(ell('bone', [0, -0.9, 1.2], [1.7 * wide, 1.35, 1.3]), socket(k), nose), pair(less(path('bone', [[1.9 * wide, -0.3, 0.6], [1.5 * wide, -0.6, 1.8]], 0.55, 0.55), socket(k))),
      ...(k === 1 ? [path('bone', [[-2, 1.1, 1.5], [0, 0.95, 2.4], [2, 1.1, 1.5]], 0.6, 0.6)] : []),
      ...[-1.1, -0.37, 0.37, 1.1].map((x) => path('tooth', [[x * wide, -1.7, 2.1 - 0.3 * x * x], [x * wide, -2.4, 2.1 - 0.3 * x * x]], 0.36, 0.3, { hard: true })),
      ...(k === 2 ? [{ tag: 'helm', hard: true, d: (x, y, z) => max(HELM.d(x, y, z), 0.5 - y + 0.2 * abs(x) - (z > 1.6 && abs(x) < 0.42 ? 1.5 : 0)) }] : []),
      hoop('iron', [0, CROWN - 0.4, -0.2], 0.8, 0.34, 'z'),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'iron') return gateC(q, 0.2, 0.9);
      if (tag === 'helm') return y < 1.2 + 0.2 * abs(x) || abs(x) < 0.4 ? LEATHER[4] : toneAt(GATE, lit(q, 0.2, { mottle: 0.24 }));
      if (tag === 'tooth') return TEETH[4];
      // Something looks out.
      const s = hypot((abs(x) - 1) / 0.78, (y - 0.15) / 0.8);
      if (z > 0.6 && s < 0.98) return z < 1.35 ? PALE : z < 1.7 ? HOT : FIRE;
      if (z > 1 && nose.d(x, y, z + 0.5) < 0.2) return FIRE;
      // Cracked across the crown.
      if (y > 0.8 && abs(x - 0.5 - sin(z * 1.7 + k) * 0.5) < 0.22 && k !== 2) return TEETH[0];
      return boneC(q, 0.04 + (y < 0.4 ? -0.08 : 0));
    },
  };
};
/** Their jaws, that turn here. */
export const CHIN = [0, -1.5, -0.2];
const chin = (k) => () => ({
  K: 2.35, box: [-2.8, 2.8, -2.6, 2.6, -1.2, 3.4], blend: 0.4, core: TEETH[0],
  shapes: [
    path('bone', [[-1.75, 0.4, 0], [-1.45, -0.9, 1], [0, -1.35, 2.2], [1.45, -0.9, 1], [1.75, 0.4, 0]], 0.52, 0.52),
    ...[-0.75, 0, 0.75].map((x) => path('tooth', [[x, -1, 2.3 - 0.3 * x * x], [x, -0.3, 2.4 - 0.3 * x * x]], 0.36, 0.3, { hard: true })), ...(k === 1 ? [pair(path('tooth', [[1.3, -0.8, 1.9], [1.8, 0.6, 2.3], [1.7, 2, 2.1]], 0.45, 0.15, { hard: true }))] : []),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? TEETH[3] : boneC(q, -0.06)),
});
/** What one burns with once it has been spoken to. */
const crown = () => ({
  K: 2, box: [-4, 4, -2, 9.4, -5, 4], blend: 0.8, core: PALE & 0xffffff,
  shapes: [[0, 0.6, -1, 7.6, 1.9, 0.2, -1.4, 1], [-1.6, 0.2, -0.6, 5.2, 1.3, -1, -0.8, 2], [1.6, 0.2, -0.8, 5.8, 1.3, 1.1, -0.9, 3], [0, -0.6, -2, 4.6, 1.3, 0.2, -2, 4]].map((f) => cut(flame(...f), (x, y, z) => 2.35 - hypot(x, y - 0.6, z + 0.4))),
  paint: (q) => (q.d > 0 ? 0 : hellish(1.04 - q.shape.along(q.x, q.y, q.z) * 1.1 + (vnoise(q.x * 0.6, q.y * 0.3, q.z * 0.6, 655) - 0.5) * 0.5)),
});
/** Chain, from the hook down: `L` of it. */
const chain = (L) => () => ({ K: 2.2, box: [-1.2, 1.2, -L - 0.8, 0.8, -1.2, 1.2], blend: 0.1, core: GATE[0], shapes: links('iron', [0, 0, 0], [0, -L, 0], 0, 0.62), paint: (q) => gateC(q, 0.22, 0.78) });
/** How much chain there is to those on its horns, near and far, and to a length of the one in its hand. */
export const CHAIN = { near: 3.4, far: 4.6, link: 3.2 };

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

const PELVIS = loft('hide', 'y', [[-4, 0, -0.2, 2.8, 2.4, 2.4], [-1, 0, 0, 3.9, 3, 3], [1.6, 0, 0, 3, 2.5, 2.5]]);
const hips = () => ({
  K: 1.8, box: [-6.6, 6.6, -5, 2.8, -5.6, 5.8], blend: 0.8, shell: 0.4, core: RAW[0],
  shapes: [PELVIS, ...[0.6, -0.5].map((y, i) => ({ tag: 'rope', hard: true, i, d: (x, Y, z) => abs(hypot(PELVIS.d(x, Y, z) - 0.8, Y - y - 0.24 * z * (i ? -1 : 1) * 0.5)) - 0.62 })), path('rope', [[-2.4, 0, 4.2], [-2.8, -2.4, 4.8], [-2.6, -4.6, 4.7]], 0.55, 0.4)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rope' ? LEATHER[((atan2(q.x, q.z) * 5 + q.y * 1.3) % 1 + 1) % 1 < 0.4 ? 1 : 3] : meatC(q, q.x * 2)),
});
/** The skirts of the coat, cut in points like the collar. */
const FLAPS = 10;
const BELL = loft('skin', 'y', [[-14, 0, -0.4, 8.2, 6.6, 7.4], [-6, 0, -0.1, 6, 5, 5.2], [-1, 0, 0, 4.7, 3.9, 3.9], [1, 0, 0, 4.2, 3.4, 3.4]]);
const flapHem = (x, z) => { const [n, t] = dag(x, z, FLAPS); return -4.6 - (n % 2 ? 7.8 : 5.4) * t ** 0.9 - 0.8 * vnoise(n * 3.7, 0, 1, 656); };
const skirts = () => ({
  K: 1.7, box: [-9.4, 9.4, -14.4, 1.4, -8.4, 8], blend: 0.1, core: HIDE[0],
  shapes: [{ tag: 'skin', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.3 * sin(atan2(x, z) * FLAPS * 2)) - 0.52, y - 0.8, flapHem(x, z) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const [n, t] = dag(x, z, FLAPS);
    return BELL.d(x, y, z) < -0.35 ? RAW[1] : skinC(q, n % 2 === 0, { u: atan2(x, z) * FLAPS * 2, rim: y - flapHem(x, z), seam: y > -4.4 ? t * 3 : 9, along: y });
  },
});

/** A goat's legs. */
const tuft = (a, y, r, len, out = 1) => path('hair', [[sin(a) * r, y, cos(a) * r], [sin(a) * (r + out), y - len * 0.5, cos(a) * (r + out)], [sin(a) * (r + out * 0.9), y - len, cos(a) * (r + out * 0.9)]], 1.15, 0.25, { hard: true });
const thigh = (s) => ({
  K: 1.75, box: [-4.6, 4.6, -12, 3, -4.6, 5], blend: 1, core: HIDE[0],
  shapes: [loft('hair', 'y', [[-11, 0, 0.1, 1.9, 2.1, 2], [-6, s * 0.1, 0.4, 2.6, 3, 2.6], [-1, 0, 0.1, 2.9, 3.1, 3], [2, 0, 0, 2.2, 2.4, 2.4]]), ...[0.3, 1.5, 2.8, -2.2, -0.9].map((a, i) => tuft(a, -5 - (i % 3) * 1.3, 2, 3.6, 0.9))],
  paint: (q) => hairC(q, q.x * 1.7 + q.z * 1.3, q.y > -3 ? -0.04 : 0.02),
});
const shin = () => ({
  K: 1.85, box: [-3.4, 3.4, -10.8, 2.8, -5.6, 3.6], blend: 0.9, core: HIDE[0],
  shapes: [
    // Forward from the hock, as a beast's is.
    path('hair', [[0, 0.6, 0.3], [0, -2.4, -0.5], [0, -4.6, -1.7]], 2.1, 1.5), path('hide', [[0, -4.6, -1.7], [0, -7.4, -0.8], [0, -9.8, 0]], 1.35, 1.15), ell('hair', [0, 0.2, 1], [1.8, 1.9, 1.5]),
    ...[PI - 0.5, PI + 0.5, PI].map((a, i) => path('hair', [[sin(a) * 1, -3.8 - i * 0.4, -2.2], [sin(a) * 1.4, -5.8, -3.8], [sin(a) * 1.2, -7.6 - i * 0.6, -4]], 1.1, 0.2, { hard: true })), ...[-1.1, 1.1, 0].map((a) => tuft(a, -1.6, 1.4, 3.4, 0.6)),
  ],
  paint: (q) => (q.tag === 'hair' ? hairC(q, q.x * 1.9 + q.z * 1.1) : q.d > 0 ? 0 : toneAt(BLACKENED, lit(q, 0.06))),
});
const foot = (s) => ({
  K: 1.95, box: [-3.8, 3.8, -3, 2.4, -3.8, 5.4], blend: 0.4, core: KERATIN[0],
  shapes: [
    ell('hair', [0, 0.4, -0.1], [2, 1.7, 2.1]), ...[0.6, 2, 3.14, -2, -0.6].map((a) => tuft(a, 0.8, 1.1, 2.4, 0.8)),
    ...[-1, 1].map((k) => loft('hoof', 'y', [[-2.7, k * 1.36, 1.1, 1.2, 3.2, 2.3], [-1.2, k * 1.2, 0.8, 1.1, 2.7, 2.1], [0.6, k * 0.9, 0.4, 0.9, 1.7, 1.7]], { hard: true })),
  ].map((o) => cut(o, (x, y) => -2.61 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? hairC(q, q.x * 1.8 + q.z * s) : toneAt(KERATIN, clamp01(lit(q, 0.04, { top: 0.3 }) - (((q.y + 9) * 1.1) % 1 < 0.3 ? 0.1 : 0) + (q.y < -2.2 ? 0.14 : 0)))),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const SLEEVE = loft('skin', 'y', [[-7, 0, 0, 3.4, 3.4, 3.4], [-2, 0, 0, 3, 3, 3], [1.4, 0, 0, 2.6, 2.6, 2.6], [3, 0, 0, 1.4, 1.6, 1.6]]);
const cuff = (x, z) => { const [, t] = dag(x, z, 6); return -2.2 - 4 * t; };
const arm = (s) => ({
  K: 1.85, box: [-4, 4, -11.4, 3.4, -4, 4], blend: 0.8, core: RAW[0],
  shapes: [loft('raw', 'y', [[-10.6, 0, 0, 1.35, 1.4, 1.4], [-6, 0, 0.2, 1.7, 1.8, 1.7], [-1, 0, 0, 1.9, 1.9, 1.9], [1.6, 0, 0, 1.6, 1.6, 1.6]]), { tag: 'skin', hard: true, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z) - 0.2 * sin(atan2(x, z) * 12)) - 0.46, cuff(x, z) - y) }],
  paint: (q) => (q.tag === 'skin' ? skinC(q, (s > 0) !== (dag(q.x, q.z, 6)[0] % 2 === 1), { u: atan2(q.x, q.z) * 12, rim: q.y - cuff(q.x, q.z), more: 0.04 }) : meatC(q, atan2(q.x, q.z) * 4 + q.y * 0.3)),
});
/** Two long bones, and what works its fingers wound round them. */
const fore = (s) => ({
  K: 2, box: [-3, 3, -12, 2.4, -5, 3], blend: 0.4, core: RAW[0],
  shapes: [
    path('rib', [[0, 0, -0.7], [0.3 * s, -5, -0.9], [0, -10.6, -0.5]], 0.75, 0.6, { hard: true }), path('rib', [[0, 0, 0.7], [-0.3 * s, -5, 0.9], [0, -10.6, 0.5]], 0.7, 0.6, { hard: true }), ell('raw', [0, 0, 0], [1.6, 1.6, 1.7]),
    path('raw', [[0, -0.6, 0], [0.4, -3.6, 0.3], [0, -7.6, 0]], 1.35, 0.45), horn('spur', [0, 0.4, -1], [0, 0.5, -1], 3.2, 0.7, [0, 0.8, 0]),
    ...(s < 0 ? [hoop('iron', [0, -9.4, 0], 1.7, 0.5)] : [hoop('iron', [0, -8.6, 0], 1.7, 0.5), hoop('iron', [0, -9.9, 0], 1.6, 0.5)]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rib' ? boneC(q, -0.04) : q.tag === 'iron' ? gateC(q, 0.26, 0.8) : q.tag === 'spur' ? keratinC(q, 0, 0.1, 0.9) : meatC(q, q.x * 3 + q.y * 0.4)),
});
const fingerC = (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? keratinC(q, 0, 0.1, 1) : meatC(q, q.y * 1.7, -0.02 + q.crease * -0.1));
/** The right is shut on a chain; the left is open, and very long in the finger. */
export const KNUCKLES = [0, -2.8, 0];
const FINGERS = [-1.5, -0.5, 0.5, 1.5];
const hand = (s) => ({
  K: 2.3, box: [-3.4, 3.4, -6.4, 1.6, -3.4, 5], blend: 0.6, core: RAW[0],
  shapes: s < 0
    ? [ell('raw', [0, -1.5, 0], [0.95, 2.1, 1.95]), path('finger', [[0.2, -0.8, 1.4], [0.8, -2, 3], [1.5, -3.6, 3.9]], 0.68, 0.46, { hard: true }), path('claw', [[1.5, -3.5, 3.9], [2.2, -4.8, 4.2]], 0.42, 0.12, { hard: true })]
    : [ell('raw', [0.1, -1.6, 0], [1.1, 2, 1.95]), ...FINGERS.flatMap((z) => [path('finger', [[0.3, -3, z], [-0.7, -4.3, z], [-2, -3.7, z], [-1.9, -2.3, z]], 0.62, 0.5, { hard: true }), path('claw', [[-1.9, -2.4, z], [-1.5, -1.4, z]], 0.4, 0.12, { hard: true })]), path('finger', [[0, -1, 1.6], [-1.2, -2.2, 2.6], [-2, -3.2, 1.7]], 0.66, 0.5, { hard: true })],
  paint: fingerC,
});
const fingers = () => ({
  K: 2.3, box: [-2, 3.6, -7.6, 1, -3.4, 3.4], blend: 0.3, core: RAW[0],
  shapes: FINGERS.flatMap((z, i) => { const L = [5, 6, 5.8, 4.6][i]; return [path('finger', [[0, 0.2, z * 0.92], [-0.2, -L * 0.45, z * 1.15], [0.4, -L * 0.82, z * 1.3]], 0.64, 0.44, { hard: true }), path('claw', [[0.4, -L * 0.8, z * 1.3], [1.2, -L * 1.1, z * 1.34]], 0.42, 0.12, { hard: true })]; }),
  paint: fingerC,
});

/** Where the pieces that are its own hang. */
export const CALLER_AT = { jaw: JAW, heart: HEART_AT, cape: CAPE_AT, chin: CHIN, fingers: KNUCKLES };
const PIECES = {
  chest, heart, cape, head, jaw, hips, skirts, fingers, crown, chainNear: chain(CHAIN.near), chainFar: chain(CHAIN.far), link: chain(CHAIN.link),
  skull0: skull(0), skull1: skull(1), skull2: skull(2), chin0: chin(0), chin1: chin(1), chin2: chin(2), arm, fore, hand, thigh, shin, foot,
};
let form = null;
export function hellcallerForm() {
  return (form ||= joinCinder(PIECES, Object.keys(PIECES).filter((k) => !['arm', 'fore', 'hand', 'thigh', 'shin', 'foot'].includes(k))));
}
export { PIT_U };
