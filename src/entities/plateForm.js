import { carveForm, horn, joinForms, loft, toneAt } from './giantForm.js';
import { cut as trimmed, fist, lit, sheet, worked } from './manForm.js';

/**
 * Plate armour for the carving kit's man (src/entities/manForm.js), for those who fight the eternal war: the Demon Knight
 * (src/entities/demonKnightForm.js) and those who come after him. It has the bones of a man half as tall again as other
 * men, and the ways a plate is cut, lapped, edged and painted. One unit is KNIGHT_U metres; +z is the way he faces.
 */
const { abs, floor, max, hypot } = Math;
export const KNIGHT_U = 0.0615;
export const KNIGHT_BONES = {
  hip: 25, waist: 1.5, neck: [0, 15.2, 0.3], shoulder: [8.6, 12.2, -0.1], arm: 8.8, grip: 9.8, wrist: 8.2, leg: [3.9, 0, 0], thigh: 11.6, shin: 10.6, sole: 2.8,
};

const part = (v) => v - floor(v);

/** A plate `th` thick either way, `at` outside the shape `s`, kept where `f` is below zero; `edge` is how far in from its rim a point lies. */
export const plate = (tag, s, at, th, f) => ({ tag, hard: true, d: (x, y, z) => max(abs(s.d(x, y, z) - at) - th, f(x, y, z)), edge: (x, y, z) => -f(x, y, z) });
/** The same with nothing hollow behind it; `deep` is how far under its face a point lies, where it has been cut across. */
export const solid = (tag, s, at, f) => ({ tag, hard: true, d: (x, y, z) => max(s.d(x, y, z) - at, f(x, y, z)), edge: (x, y, z) => -f(x, y, z), deep: (x, y, z) => at - s.d(x, y, z) });
/** The shape with a sharp fold down the front of it, `h` high and `w` wide. */
export const keeled = (s, h = 0.6, w = 1.6, back = false) => worked(s, (x, y, z) => (z > 0 || back ? h * max(0, 1 - abs(x) / w) : 0));
/** Lames lapped one over the next, `step` deep each and standing out by `lip` at their lower edge; `at(q)` is how far up its lame a point is. */
export const lapped = (s, step, lip, { from = 0, dip = 0, axis = 'y' } = {}) => {
  const at = (x, y, z) => part((axis === 'y' ? y + (z > 0 ? abs(x) * -dip : 0) - from : from - z + abs(x) * dip) / step);
  return { ...worked(s, (x, y, z) => lip * (1 - at(x, y, z))), hard: true, lame: at };
};
/** Rows of teeth: 0 to 1 and back, `step` apart. */
export const teeth = (u, step) => 1 - 2 * abs(part(u / step) - 0.5);

/** Polished or blackened metal: it catches the light from above and from his weapon's side, and goes dark underneath. */
export const steel = (ramp, q, more = 0) => {
  const l = q.nx * 0.28 + q.ny * 0.72 + q.nz * 0.5;
  return toneAt(ramp, lit(q, more + max(0, l - 0.55) * 0.55, { base: 0.4, top: 0.26, front: 0.12, fold: 0.42, mottle: 0.12, size: 1.5, seed: 13 }));
};
/**
 * A plate with its rim turned over in another metal, `w` broad, with a dark line inside it. Where it has been cut across it
 * is dark, as if it were hollow.
 */
export function edged(q, face, rim, w = 0.55) {
  if (q.shape.deep?.(q.x, q.y, q.z) > 0.8) return face(q, -0.5);
  const e = q.shape.edge ? q.shape.edge(q.x, q.y, q.z) : 9;
  if (e < w) return rim(q, 0.04);
  return face(q, e < w + 0.45 ? -0.2 : 0);
}
/** Mail: rows of rings, light and dark by turns. */
export const mail = (ramp, q, more = 0) => {
  const row = floor(q.y * 1.1 + 60);
  const u = floor((Math.atan2(q.x, q.z) * hypot(q.x, q.z) + (row % 2) * 0.45) * 1.1 + 60);
  return toneAt(ramp, lit(q, more + ((u + row) % 2 ? 0.12 : -0.08), { base: 0.42, top: 0.26, mottle: 0.04 }));
};

/** How far a point on a flat face is from a crack that runs through `pts` = [[u, v]...], over how wide the crack is there. */
export function crackAt(list, u, v) {
  let best = 9;
  for (const { pts, w0, w1 } of list) {
    let run = 0;
    const all = pts.length - 1;
    for (let i = 0; i < all; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
      const k = Math.min(1, max(0, ((u - a[0]) * vx + (v - a[1]) * vy) / (vx * vx + vy * vy)));
      const w = w0 + ((w1 - w0) * (run + k)) / all;
      best = Math.min(best, hypot(u - a[0] - vx * k, v - a[1] - vy * k) / w);
      run++;
    }
  }
  return best;
}

/** A gauntlet closed on a grip, its cuff flared over the wrist. `spikes` over the knuckles. */
export const gauntlet = (side, r = 1.3, spikes = 0) => [
  ...fist(side, r),
  trimmed(sheet(loft('cuff', 'y', [[0.9, 0, 0, 1.75, 1.8, 1.8], [2.4, 0, 0, 2.1, 2.2, 2.2], [3.8, 0, 0, 2.7, 2.8, 2.9]]), 0.42), (x, y) => max(0.9 - y, y - 3.7)),
  ...(spikes ? [-1.1, 0, 1.1].map((z) => horn('spike', [side * 1.35 * r, -0.55 * r, z * r], [side, -0.05, z * 0.18], spikes, 0.62)) : []),
];

/** A cross whose arms widen toward their ends, `r` from its middle to each: below zero inside it. */
export const cross = (u, v, r) => {
  const [a, b] = [abs(u), abs(v)];
  return Math.min(max(a - 0.2 * r - 0.24 * b, b - r), max(b - 0.2 * r - 0.24 * a, a - r));
};

/**
 * A knight's pieces carved and put together. `once`: the pieces there is one of; the rest are made for either side
 * (`arm(side)`), but the shoulder caps and the plates over the thighs, which are carved for his left and turned over.
 */
const cut = (f) => () => carveForm(f());
export function joinKnight(P, once) {
  const list = once.map((k) => [k, cut(P[k])]);
  for (const k of ['pauldron', 'tasset']) if (P[k]) list.push([`${k}R`, cut(P[k]), { twin: `${k}L` }]);
  for (const k of ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot']) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, cut(P[k](s))]);
  return joinForms([], KNIGHT_U, list);
}
