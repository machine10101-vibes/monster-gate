import { ShapeUtils, Vector2 } from 'three';
import { shade } from '../engine/voxel.js';
import { SKIN } from './joinery.js';

/** The riding stable's two emblems, drawn as outlines facing +u and cut out of one plate each. */
const MARKS = {
  /** A horse at full gallop, about 0.9 long: from its ear round the head, the forelegs, the belly, the hind legs, the tail, the back and the mane. */
  gallop: [
    [0.265, 0.298], [0.3, 0.245], [0.36, 0.185], [0.428, 0.128], [0.435, 0.1], [0.41, 0.078], [0.385, 0.09], [0.34, 0.125], [0.305, 0.138], [0.28, 0.125], [0.265, 0.07], [0.262, 0.015], [0.25, -0.03],
    [0.285, -0.065], [0.335, -0.085], [0.38, -0.062], [0.405, -0.05], [0.425, -0.075], [0.4, -0.098], [0.345, -0.118], [0.28, -0.118], [0.205, -0.085],
    [0.205, -0.12], [0.225, -0.16], [0.275, -0.178], [0.305, -0.17], [0.312, -0.2], [0.275, -0.215], [0.205, -0.2], [0.165, -0.15], [0.14, -0.095], [0.05, -0.092], [-0.05, -0.075], [-0.12, -0.062],
    [-0.145, -0.1], [-0.16, -0.14], [-0.2, -0.185], [-0.255, -0.212], [-0.31, -0.23], [-0.325, -0.205], [-0.3, -0.188], [-0.245, -0.17], [-0.215, -0.135], [-0.2, -0.095],
    [-0.235, -0.115], [-0.275, -0.165], [-0.34, -0.188], [-0.395, -0.195], [-0.4, -0.165], [-0.35, -0.155], [-0.305, -0.125], [-0.275, -0.075], [-0.262, -0.01],
    [-0.275, 0.02], [-0.33, 0.035], [-0.385, 0], [-0.42, -0.06], [-0.478, -0.075], [-0.46, -0.02], [-0.425, 0.045], [-0.365, 0.095], [-0.3, 0.1], [-0.25, 0.09],
    [-0.2, 0.112], [-0.11, 0.105], [-0.02, 0.075], [0.06, 0.082], [0.12, 0.11], [0.12, 0.145], [0.09, 0.175], [0.145, 0.178], [0.13, 0.215], [0.185, 0.215], [0.175, 0.252], [0.225, 0.25], [0.24, 0.27],
  ],
  /** A horse's head and neck, about 0.7 tall, its mane in locks. */
  head: [
    [0.04, 0.32], [0.082, 0.215], [0.112, 0.15], [0.142, 0.07], [0.19, -0.02], [0.242, -0.1], [0.276, -0.145], [0.284, -0.18], [0.262, -0.212], [0.236, -0.206], [0.208, -0.226], [0.176, -0.202], [0.13, -0.155], [0.085, -0.126], [0.03, -0.122], [-0.008, -0.1],
    [-0.018, -0.17], [-0.004, -0.25], [0.03, -0.325], [0.075, -0.385], [-0.05, -0.357], [-0.17, -0.355], [-0.3, -0.39],
    [-0.285, -0.31], [-0.33, -0.26], [-0.268, -0.225], [-0.31, -0.155], [-0.24, -0.125], [-0.272, -0.05], [-0.2, -0.03], [-0.215, 0.05], [-0.142, 0.06], [-0.142, 0.13], [-0.075, 0.13], [-0.056, 0.19], [-0.03, 0.205], [-0.03, 0.318], [0.008, 0.215],
  ],
};

/** The outline with two points added along each side that is not between corners, on a curve through its neighbours. */
function eased(P) {
  const n = P.length;
  const sharp = P.map((p, k) => {
    const [a, b] = [P[(k + n - 1) % n], P[(k + 1) % n]];
    const [u, v] = [Math.atan2(p[1] - a[1], p[0] - a[0]), Math.atan2(b[1] - p[1], b[0] - p[0])];
    return Math.cos(v - u) < 0.5;
  });
  return P.flatMap((p, k) => {
    const j = (k + 1) % n;
    const q = P[j];
    // At a corner the curve runs straight in.
    const a = sharp[k] ? p : P[(k + n - 1) % n];
    const b = sharp[j] ? q : P[(k + 2) % n];
    if (sharp[k] && sharp[j]) return [p];
    return [p, ...[1 / 3, 2 / 3].map((t) => [0, 1].map((i) => 0.5 * (2 * p[i] + (q[i] - a[i]) * t + (2 * a[i] - 5 * p[i] + 4 * q[i] - b[i]) * t * t + (3 * p[i] - a[i] - 3 * q[i] + b[i]) * t ** 3)))];
  });
}

/**
 * One of the marks cut out of a sheet, from z0 to z1 (z1 its face), `s` times its size about the origin; `flip` turns it
 * to face -x. With `back` it is seen from both sides, and with `ease` its outline is rounded for looking at closely.
 */
export function cutMark(K, name, s, z0, z1, color, { flip = false, back = false, ease = false, stuff = SKIN.WOOD } = {}) {
  const f = flip ? -1 : 1;
  const P = (ease ? eased(MARKS[name]) : MARKS[name]).map(([u, v]) => [u * s * f, v * s]);
  K.next();
  K.of(stuff, [1, 0, 0]);
  const rims = [0, 0, 0];
  for (const t of ShapeUtils.triangulateShape(P.map((p) => new Vector2(...p)), [])) {
    K.face(t.map((i) => [...P[i], z1]), [0, 0, 1], color, { rims });
    if (back) K.face(t.map((i) => [...P[i], z0]), [0, 0, -1], color, { rims });
  }
  // The outlines run clockwise, so their left is outside; turned about they run the other way.
  P.forEach((p, k) => {
    const q = P[(k + 1) % P.length];
    K.face([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], [(p[1] - q[1]) * f, (q[0] - p[0]) * f, 0], shade(color, 0.86), { rims: [0, 0, 1, 0], end: false });
  });
  K.of();
}
