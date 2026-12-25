import { ell, less, loft, path, slab, toneAt, vnoise } from './giantForm.js';
import { lit } from './manForm.js';

/**
 * A man's bones, for the carving kit: what is left of the kit's man (src/entities/manForm.js) when the rest of him has
 * gone. Each goes on the same joints as the flesh it was under, in the same units; +z is the way he faces.
 */
const { abs, floor, hypot } = Math;
const H = { hard: true };

/** Old bone: pale where it stands out, stained in its hollows, and cracked. */
export const boneC = (ramp, q, more = 0, fold = 0.42) => {
  const { x, y, z } = q;
  const crack = abs(vnoise(x * 0.6, y * 0.6, z * 0.6, 81) - 0.5) < 0.014 && vnoise(x * 0.3, y * 0.3, z * 0.3, 82) > 0.58;
  return toneAt(ramp, lit(q, more + 0.12 - (crack ? 0.34 : 0) - (vnoise(x * 0.4, y * 0.4, z * 0.4, 83) > 0.7 ? 0.1 : 0), { mottle: 0.05, size: 1.4, fold }));
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** Where his eyes and his nose were. */
export const SOCKET = [1.5, 4.35, 3.2];
const HOLES = [-1, 1].map((s) => ell('hole', [s * SOCKET[0], SOCKET[1], SOCKET[2]], [1.2, 1.12, 1.9], { rot: [0.05, s * 0.12, s * -0.16] })).concat(ell('hole', [0, 2.75, 3.7], [0.55, 0.85, 1.1]), ell('hole', [0, 2.35, 3.7], [0.78, 0.45, 1]));
export const skullBone = () => [
  ell('bone', [0, 5.7, -0.5], [3.35, 3.65, 3.9]), ell('bone', [0, 3.6, 0.9], [2.5, 2.2, 2.6]),
  // Brow, cheekbones, and the arch that runs back from them.
  path('bone', [[-2.9, 5, 1.7], [-1.5, 5.75, 3], [0, 5.3, 3.35], [1.5, 5.75, 3], [2.9, 5, 1.7]], 0.62, 0.62),
  ...[-1, 1].flatMap((s) => [ell('bone', [s * 2.15, 3.05, 2.2], [0.95, 0.72, 1]), path('bone', [[s * 2.5, 3.1, 1.9], [s * 3.15, 3.15, 0.2], [s * 2.9, 3.3, -1]], 0.5, 0.42)]),
  // The jaw his upper teeth stand in.
  loft('bone', 'y', [[0.75, 0, 2.05, 1.65, 1.35, 1.6], [1.9, 0, 1.9, 1.75, 1.75, 1.6], [3, 0, 1.9, 1.5, 1.6, 1.6]]),
].map((s) => less(s, ...HOLES));
/** 0 outside his sockets and his nose, 1 at the bottom of them. */
export const hollow = (q) => (q.z > 0.6 && (hypot((abs(q.x) - SOCKET[0]) / 1.26, (q.y - SOCKET[1]) / 1.18) < 1 || hypot(q.x / 0.85, (q.y - 2.65) / 1) < 0.95) ? 1 : 0);
/** His upper teeth, as paint: which tooth, with the gaps between; one or two gone. */
export const teethC = (ramp, x, lost = [2]) => {
  const n = floor(x * 1.5 + 20.5);
  const f = x * 1.5 + 20.5 - n;
  return lost.includes(n - 20) ? 0x1a120e : f < 0.24 ? ramp[0] : ramp[ramp.length - 1 - (n & 1)];
};
/** His jaw, that hangs where the flesh one did, its teeth along the top of it. */
export const jawBone = () => [
  path('bone', [[-2.75, 1.7, -1.6], [-2.6, -0.6, -0.6], [-1.7, -1.35, 2], [0, -1.55, 2.85]], 0.62, 0.72),
  path('bone', [[2.75, 1.7, -1.6], [2.6, -0.6, -0.6], [1.7, -1.35, 2], [0, -1.55, 2.85]], 0.62, 0.72),
  slab('teeth', [0, -0.55, 2.55], [1.5, 0.5, 0.42], 0.25), slab('teeth', [-1.75, -0.55, 1.4], [0.36, 0.45, 0.9], 0.2), slab('teeth', [1.75, -0.55, 1.4], [0.36, 0.45, 0.9], 0.2),
];

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

/** The bones of his back from `y0` up to `y1`, each with its spur, `z` behind the middle of him. */
export const spine = (y0, y1, z = -2.1, r = 1) => {
  const out = [];
  for (let y = y0; y <= y1; y += 1.7 * r) out.push(ell('spine', [0, y, z], [1.15 * r, 0.72 * r, 1.05 * r], H), path('spine', [[0, y, z - 0.6 * r], [0, y - 0.5 * r, z - 2 * r]], 0.42 * r, 0.26 * r, H), path('spine', [[-1.7 * r, y, z - 0.4], [1.7 * r, y, z - 0.4]], 0.32 * r, 0.32 * r, H));
  return out;
};
/** Seven pairs of ribs hung from the spine and joined before him, the lowest short; collarbones, shoulder blades. */
export const ribs = (w = 1, d = 1) => {
  const out = [slab('bone', [0, 8.9, 3.25 * d], [0.72, 2.7, 0.4], 0.3), ell('bone', [0, 11.6, 2.75 * d], [1.1, 0.7, 0.55])];
  for (let i = 0; i < 7; i++) {
    const y = 12 - i * 1.42;
    const W = [3.9, 5, 5.6, 5.8, 5.6, 5.1, 4.3][i] * w;
    const D = [2.4, 3.1, 3.5, 3.7, 3.6, 3.4, 3][i] * d;
    const short = i > 4 ? (i - 4) * 1.5 : 0.7;
    for (const s of [-1, 1]) out.push(path('rib', [[s * 0.8, y + 0.7, -2.5 * d], [s * W * 0.72, y + 0.55, -2.7 * d], [s * W, y - 0.35, -0.1], [s * W * 0.76, y - 1.1, D * 0.8], [s * short, y - 1.2 + (i > 4 ? -0.4 : 0.2), D]], 0.5, 0.44, H));
  }
  for (const s of [-1, 1]) out.push(path('bone', [[s * 0.8, 12, 2.6], [s * 3.6, 12.7, 1.9], [s * 6.6 * w, 12.2, -0.2]], 0.55, 0.62, H), slab('bone', [s * 4.3 * w, 9.6, -3 * d], [1.7, 2.3, 0.35], 0.3, { rot: [0.1, s * 0.35, s * 0.2], hard: true }));
  return out;
};
/** His hips: two broad wings, and what joins them. */
export const pelvis = () => [
  ...[-1, 1].flatMap((s) => [ell('bone', [s * 3, 1.5, -0.6], [2.3, 2.3, 0.85], { rot: [-0.35, s * 0.75, s * -0.3] }), path('bone', [[s * 3.6, -0.4, 0.5], [s * 2, -2.2, 1.4], [s * 0.4, -1.9, 1.8]], 0.95, 0.6), ell('bone', [s * 3.1, -0.4, 0.1], [1.35, 1.3, 1.3])]),
  ell('bone', [0, 0.6, -1.7], [1.7, 2.5, 0.95]),
];

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

/** A long bone from the joint down, `L` long, knobbed at either end. */
export const shaft = (L, r = 0.82, o = {}) => [
  path('bone', [[0, -0.4, 0], [(o.bow || 0), -L * 0.5, 0], [0, -L + 0.5, 0]], r * 1.12, r),
  ell('bone', [0.45, -0.1, 0], [r * 1.15, r * 1.25, r * 1.4]), ell('bone', [-0.45, -0.1, 0], [r * 1.15, r * 1.25, r * 1.4]),
  ell('bone', [0.55, -L + 0.3, 0], [r * 1.05, r * 1.05, r * 1.25]), ell('bone', [-0.55, -L + 0.3, 0], [r * 1.05, r * 1.05, r * 1.25]),
];
/** Two that lie side by side, in a forearm or a shin; `apart` which way. */
export const twinned = (L, r = 0.6, apart = 'z') => {
  const at = (s, y) => (apart === 'z' ? [0, y, s] : [s, y, 0]);
  return [
    path('bone', [at(0.62, 0), at(1, -L * 0.45), at(0.62, -L + 0.2)], r * 1.1, r), path('bone', [at(-0.62, 0), at(-0.95, -L * 0.5), at(-0.6, -L + 0.2)], r * 0.85, r * 0.8),
    ell('bone', [0, 0, 0], [1, 0.95, 1.15]), ell('bone', [0, -L + 0.2, 0], [1.05, 0.72, 1.15]),
  ];
};
/** A finger, or a toe, of `n` bones laid end to end along `pts`. */
const bones = (pts, r) => pts.slice(1).flatMap((p, i) => [path('bone', [pts[i], p], r * (1 - i * 0.1), r * (0.9 - i * 0.1), H), ell('bone', p, [r * 1.18, r * 1.18, r * 1.18], H)]);
/** A hand of bones: closed on what goes through it from back to front, or hanging with its fingers hooked. */
export const boneFist = (side = 1, r = 1) => [
  ell('bone', [0, 1.5, 0], [0.95 * r, 0.7 * r, 1.05 * r]),
  ...[-1.05, -0.35, 0.35, 1.05].flatMap((z) => bones([[side * 0.2, 1.4, z * 0.7], [side * 1.05, -0.1, z * 1.1], [side * 0.75, -1.35, z * 1.1], [-side * 0.6, -1.35, z * 1.05], [-side * 1.05, -0.2, z * 1.05]].map((p) => p.map((v) => v * r)), 0.36 * r)),
  ...bones([[0, 1.3, 0.7], [-side * 0.8, 0.75, 1.3], [-side * 1.15, -0.1, 1.05]].map((p) => p.map((v) => v * r)), 0.38 * r),
];
export const bonePalm = (side = -1, r = 1) => [
  ell('bone', [0, 0.9, 0], [0.8 * r, 0.7 * r, 1.05 * r]),
  ...[-1.05, -0.35, 0.35, 1.05].flatMap((z, i) => bones([[0, 0.7, z * 0.75], [0, -1.1, z * 1.15], [-side * 0.25, -2.4 + abs(i - 1.6) * 0.2, z * 1.45], [-side * 0.95, -3.4 + abs(i - 1.6) * 0.35, z * 1.5]].map((p) => p.map((v) => v * r)), 0.37 * r)),
  ...bones([[0, 0.6, 0.8], [-side * 0.4, -0.5, 1.85], [-side * 0.85, -1.5, 2]].map((p) => p.map((v) => v * r)), 0.38 * r),
];
/** A bare foot of bones, its sole `sole` under the ankle. */
export const boneFoot = (side = 1, sole = 2.8) => [
  ell('bone', [0, -0.3, -0.1], [1.05, 1, 1.2]), path('bone', [[0, -0.6, -0.4], [0, -sole + 0.75, -1.9]], 0.85, 0.72),
  ...[-1.3, -0.65, 0, 0.65, 1.3].flatMap((x, i) => bones([[x * 0.55, -0.8, 0.8], [x * 1.05, -sole + 0.85, 2.7], [x * 1.25, -sole + 0.42, 4.3 - abs(x + side * 0.6) * 0.5]], 0.42 + (i === (side > 0 ? 0 : 4) ? 0.12 : 0))),
];
