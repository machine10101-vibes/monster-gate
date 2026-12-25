import { clamp01, ell, loft, path, shine, slab, toneAt, vnoise } from './giantForm.js';

/**
 * A man (or an elf, or whatever else is made like one) for the carving kit: the bones he is hung on, the shapes of his body
 * and how cloth, leather, skin and metal are painted. What he wears is carved over these by each monster's own form
 * (src/entities/pirateForm.js is the first). One unit is 0.04 m; +z is the way he faces, his weapon's hand is on +x.
 */
const { abs, sin, max, sqrt, atan2, floor } = Math;
export const MAN_U = 0.04;

/** Each joint from the one it hangs on. The fist and what it holds turn about the middle of the grip. */
export const BONES = {
  hip: 24, waist: 1.5, neck: [0, 14.6, 0.1], shoulder: [7, 11.9, -0.1], arm: 8, grip: 9.3, wrist: 7.7, leg: [2.9, 0, 0], thigh: 11, shin: 10.2, sole: 2.8,
};

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

export const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.5, top: 0.22, front: 0.05, fold: 0.34, mottle: 0.14, size: 2.2, seed: 7, ...o }) + more);
/** Cloth: broad soft tones that run with its folds. */
export const cloth = (ramp, q, more = 0, o = {}) => toneAt(ramp, lit(q, more + (vnoise(q.x * 0.9, q.y * 0.16, q.z * 0.9, 21) - 0.5) * 0.16, { mottle: 0.1, ...o }));
/** Worn leather: scuffed where it stands out, dark where it is creased. */
export const hide = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + (vnoise(q.x * 1.3, q.y * 1.3, q.z * 1.3, 33) > 0.68 ? 0.12 : 0), { mottle: 0.2, size: 1.3 }));
/** Metal catches the light along its upper edges and is dark beneath. */
export const metal = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.46, top: 0.4, front: 0.12, fold: 0.4, mottle: 0.1, size: 1.1 }));
export const skinC = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.56, top: 0.16, front: 0.1, fold: 0.42, mottle: 0.1, size: 1.8 }));

/* ------------------------------------------------------------ shapes ------------------------------------------------------------ */

/** The shape with `f(x, y, z)` added all over it: folds in a sleeve, a belly over a belt. */
export const worked = (s, f) => ({ ...s, d: (x, y, z) => s.d(x, y, z) - f(x, y, z) });
/** Only that part of a shape for which `f` is below zero. */
export const cut = (s, f) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), f(x, y, z)) });
/** A shape hollowed out to a sheet `w` thick either way of its skin. */
export const sheet = (s, w = 0.3) => ({ ...s, hard: true, d: (x, y, z) => abs(s.d(x, y, z)) - w });
/** Creases round a limb where it bends, `at` along it. */
export const rucked = (s, at, wide = 2.4, amp = 0.2, turn = 0.5) => worked(s, (x, y, z) => amp * max(0, 1 - abs(y - at) / wide) * sin((y + x * turn + z * 0.35) * 2.9));

/** A chest and shoulders from the waist (y 0) to the neck, `w` as broad and `d` as deep as an ordinary strong man's. */
export const trunk = (tag, w = 1, d = 1, belly = 0) => [
  loft(tag, 'y', [
    [-2.5, 0, 0, 4.9 * w, 3.4 * d + belly * 0.4, 3.4 * d], [0, 0, 0.1, 4.8 * w, 3.5 * d + belly, 3.2 * d], [3, 0, 0.1, 5.1 * w, 3.8 * d + belly, 3.4 * d], [6.5, 0, 0, 6.1 * w, 4.2 * d + belly * 0.4, 3.9 * d],
    [9.5, 0, -0.1, 6.8 * w, 4.4 * d, 4.2 * d], [11.6, 0, -0.3, 6.6 * w, 3.7 * d, 4 * d], [13.1, 0, -0.4, 4.6 * w, 2.7 * d, 3.2 * d], [14.4, 0, -0.3, 2.6, 2.2, 2.4],
  ]),
  ell(tag, [2.7 * w, 9.3, 2.4 * d], [2.9 * w, 2.2, 1.7]), ell(tag, [-2.7 * w, 9.3, 2.4 * d], [2.9 * w, 2.2, 1.7]),
];
export const neck = (r = 2.05) => path('skin', [[0, 12.6, -0.4], [0, 16.4, 0.2]], r * 1.12, r);

/** The upper arm from the shoulder down, `side` 1 or -1. */
export const upperArm = (tag, side, r = 1) => [
  ell(tag, [side * 0.35, -0.7, 0], [2.7 * r, 3 * r, 2.7 * r]),
  loft(tag, 'y', [[-8.6, 0, 0, 1.85 * r, 1.9 * r, 1.9 * r], [-6, 0, 0, 1.95 * r, 2.05 * r, 2 * r], [-3.4, side * 0.15, 0.1, 2.2 * r, 2.4 * r, 2.2 * r], [0, side * 0.2, 0, 2.3 * r, 2.4 * r, 2.4 * r]]),
];
/** The forearm from the elbow to the wrist. */
export const foreArm = (tag, r = 1) => [
  loft(tag, 'y', [[-7.9, 0, 0, 1.15 * r, 1.3 * r, 1.2 * r], [-5.5, 0, 0.05, 1.5 * r, 1.6 * r, 1.5 * r], [-2.6, 0, 0.1, 2 * r, 2.05 * r, 1.95 * r], [0, 0, 0, 1.9 * r, 1.9 * r, 1.95 * r], [1.2, 0, 0, 1.5 * r, 1.5 * r, 1.6 * r]]),
];
/** A fist closed on something that goes through it from back to front; its middle is at the origin. */
export const fist = (side = 1, r = 1) => [
  path('hand', [[0, 1.9, -0.1], [0, 0.7, 0]], 1.05 * r, 1.25 * r),
  slab('hand', [side * 0.62 * r, -0.05, 0.05], [0.72 * r, 1.25 * r, 1.45 * r], 0.55),
  // Four fingers round the grip, and the thumb over them.
  ...[-1.12, -0.38, 0.36, 1.08].map((z, i) => ({ ...path('finger', [[side * 0.95 * r, -0.95 * r, z * r], [-side * 0.15 * r, -1.42 * r, z * r], [-side * 1.02 * r, -0.85 * r, z * r], [-side * 1.02 * r, 0.05 * r, z * r]], 0.46 * r, 0.4 * r, { hard: true }), i })),
  path('finger', [[side * 0.2 * r, 0.95 * r, 1 * r], [-side * 0.75 * r, 0.85 * r, 1.25 * r], [-side * 1.15 * r, 0.25 * r, 0.8 * r]], 0.52 * r, 0.42 * r, { hard: true }),
];
/** A hand that hangs open, its fingers a little curled: from the wrist down. */
export const palm = (side = -1, r = 1) => [
  path('hand', [[0, 1.6, 0], [0, 0.2, 0]], 1.05 * r, 1.15 * r),
  slab('hand', [0, -0.6 * r, 0.05], [0.72 * r, 1.35 * r, 1.4 * r], 0.55),
  ...[-1.08, -0.36, 0.36, 1.06].map((z, i) => path('finger', [[0, -1.7 * r, z * r], [-side * 0.1, (-2.7 + abs(i - 1.6) * 0.16) * r, z * 1.06 * r], [-side * 0.62, (-3.5 + abs(i - 1.6) * 0.3) * r, z * r]], 0.44 * r, 0.36 * r, { hard: true })),
  path('finger', [[-side * 0.1, 0, 1.1 * r], [-side * 0.5, -1, 1.85 * r], [-side * 0.8, -1.9, 1.7 * r]], 0.52 * r, 0.4 * r, { hard: true }),
];

/** The leg to the knee, and from the knee to the ankle. */
export const thigh = (tag, side, r = 1) => [
  loft(tag, 'y', [[-11.8, 0, 0.1, 1.95 * r, 2.1 * r, 1.9 * r], [-9, side * 0.05, 0.1, 2.1 * r, 2.3 * r, 2.1 * r], [-5, side * 0.15, 0.1, 2.6 * r, 2.8 * r, 2.6 * r], [-1, side * 0.1, 0, 2.9 * r, 3.1 * r, 3.2 * r], [1.6, 0, 0, 2.5 * r, 2.8 * r, 3 * r]]),
];
export const shin = (tag, r = 1) => [
  loft(tag, 'y', [[-10.6, 0, 0, 1.35 * r, 1.4 * r, 1.45 * r], [-8, 0, 0, 1.45 * r, 1.45 * r, 1.6 * r], [-4, 0, -0.1, 1.9 * r, 1.75 * r, 2.25 * r], [-1, 0, 0, 1.95 * r, 2 * r, 1.95 * r], [1, 0, 0.1, 1.75 * r, 1.9 * r, 1.7 * r]]),
];
/** A boot from the ankle down: `sole` thick beneath, a heel under the back of it. */
export const boot = (side, { toe = 4.4, wide = 1 } = {}) => [
  path('boot', [[0, 1.2, 0], [0, -0.6, -0.1]], 1.6 * wide, 1.75 * wide),
  loft('boot', 'z', [[-2.1, 0, -1.1, 1.2 * wide, 1.3, 1.1], [-0.8, 0, -0.9, 1.7 * wide, 1.7, 1.3], [1.2, side * 0.1, -1.1, 1.8 * wide, 1.4, 1.1], [toe - 1.2, side * 0.25, -1.35, 2 * wide, 1.05, 0.9], [toe, side * 0.2, -1.5, 1.2 * wide, 0.6, 0.7]]),
  slab('sole', [side * 0.12, -2.45, 1.25], [1.95 * wide, 0.35, 3.3], 0.3), slab('sole', [0, -2.4, -1.4], [1.75 * wide, 0.42, 1.1], 0.3),
];

/** A skull with a face on it: brow, cheekbones, nose, ears. `y` 0 is where the head turns. */
export const skull = ({ nose = 1, brow = 1, ears = true, wide = 1 } = {}) => [
  ell('skin', [0, 5.4, -0.35], [3.3 * wide, 3.7, 3.75]),
  ell('skin', [0, 3.3, 0.9], [2.75 * wide, 2.7, 2.7]),
  path('skin', [[-1.9 * wide, 5.15, 2.75], [0, 5.35, 3.3], [1.9 * wide, 5.15, 2.75]], 0.62 * brow, 0.62 * brow),
  ell('skin', [1.75 * wide, 3.55, 2.35], [1, 0.8, 0.95]), ell('skin', [-1.75 * wide, 3.55, 2.35], [1, 0.8, 0.95]),
  path('nose', [[0, 4.95, 3.3], [0, 4.1, 3.9], [0, 3.25, 4.15 + 0.3 * nose]], 0.5 * nose, 0.72 * nose), ell('nose', [0, 3.05, 3.65], [1 * nose, 0.5, 0.6]),
  ...(ears ? [-1, 1].map((s) => ell('ear', [s * 3.35 * wide, 4, -0.3], [0.5, 1.15, 0.8], { rot: [0.15, s * 0.35, 0] })) : []),
];

/**
 * An eye, as paint on the front of the head: the colour at (x, y), or 0 where there is none. `at` its middle, looking out of
 * the lids; the white, the iris, and the dark line of the lashes above it.
 */
export function eyeC(x, y, { at = [1.45, 4.32], wide = 0.78, high = 0.36, white = 0xe4dcc8, iris = 0x3a2a1c, lid = 0x2a1812 } = {}) {
  const u = (abs(x) - at[0]) / wide;
  const v = (y - at[1]) / high;
  if (abs(u) > 1.12 || v > 1.75 || v < -1.1) return 0;
  if (v > 0.72 - u * u * 0.4) return lid;
  if (u * u + v * v * 0.55 > 1.15) return 0;
  return abs(u + 0.12) < 0.42 ? iris : white;
}

/** Which way round a limb a point is: 0 in front, positive toward +x. */
export const around = (q) => atan2(q.x, q.z);
/** How near to a stud in a row of them, `step` apart: under 1 on the stud. */
export const stud = (u, v, step, r) => sqrt(((u / step - floor(u / step) - 0.5) * step) ** 2 + v * v) / r;
