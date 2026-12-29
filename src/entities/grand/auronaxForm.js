import { carveEven, carveForm, clamp01, ell, hoop, joinForms, lathe, less, pair, path, sleeves, toneAt, vnoise } from '../giantForm.js';
import { cut, lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { STEEL, fract, helix, wheel } from './clockPaint.js';

/**
 * Auronax, the Sunwound Wyrm, carved in pieces. +z is the way he faces, +y up, x > 0 his left; one unit is 0.05 m at his own size, and the game
 * draws him larger (GRAND_BOSSES). His shoulders, his hips and his legs are carved where he stands and hang from the joints named for them in
 * AURONAX. All the length of him between and beyond them, neck, body and tail, is one link, carved once and drawn some seventy times along
 * whatever line he lies in (src/entities/grand/auronax.js): its back is up, its head end towards +z, and it is LINK.long from the next.
 *
 * He came to the light and wound himself round it, and the machine took him for a part. So the middle of him is a coil, two turns of it, and in the
 * coil the Sun Engine's own sun in what is left of its shell. The mainspring runs the length of his back, blue, with a ray of gold standing
 * out of every link. His belly is the enamel of a clock's face, and where one link leaves the next there is a furnace to be seen. His wings are
 * two fans of blades, made like the hands of a great clock; and behind his horns lie the rays of a sunrise, folded.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const TAU = PI * 2;
export const AURONAX_U = 0.05;

export const AURONAX = {
  chest: [0, 44, 31], hips: [0, 40, -31], sun: [0, 40, 0],
  arm: [17, 42, 32], fore: [17, 25, 25], paw: [17, 5.4, 33],
  thigh: [16, 39, -31], shank: [16, 26.6, -22.4], hock: [16, 13.4, -36.6], toes: [16, 4.2, -31.6],
  /** From the middle of his chest and of his hips: where the neck, the tail and the coil go in, and where each wing does. */
  neck: [0, 7.6, 8.4], tail: [0, 1.4, -9], fromChest: [0, 0.4, -8], fromHips: [0, 1, 7.6], wing: [7.6, 11.6, -3],
  sole: 5.4,
  /** In his head, from where the neck comes in. */
  jaw: [0, -3.4, 8.4], lid: [0, 6, 15.4], crown: [0, 4, 3], mouth: [0, -2, 26],
  /** The two bones of a wing. */
  long: 25, wrist: 29,
};
const V = AURONAX;

/* ------------------------------------------------------------ what he is made of ------------------------------------------------------------ */

const GILT = [0x241000, 0x4a2804, 0x804c04, 0xb67406, 0xdc9a0c, 0xfcca3a];
const BRONZE = [0x1e0c02, 0x3e1c04, 0x6a3606, 0x945008, 0xb8700e, 0xe0a02c];
const IRON = [0x0b0a0c, 0x17161a, 0x26252c, 0x3a3a44, 0x56566a];
const SPRING = [0x0a1440, 0x142a78, 0x2450b4, 0x4a84e4, 0x9ac4ff];
const NIGHT = [0x03051a, 0x060a30, 0x0a144c, 0x11226c, 0x24429c];
const IVORY = [0x6e5230, 0x9c7c4c, 0xc8a870, 0xe8d09c, 0xf8ecc8];

const cast = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.46, top: 0.36, front: 0.1, fold: 0.38, mottle: 0.1, size: 3 }));
const gilt = (q, more = 0) => cast(GILT, q, more);
const iron = (q, more = 0) => cast(IRON, q, more);
const enamel = (q, more = 0) => toneAt(NIGHT, lit(q, more, { base: 0.42, top: 0.3, front: 0.12, fold: 0.3, mottle: 0.05, size: 6 }));
/** Light by how hot it is: 0 a coal, 1 white. */
const fire = (h) => (h > 0.86 ? 0xfff0b8 : h > 0.64 ? 0xffce58 : h > 0.42 ? 0xff9a28 : h > 0.2 ? 0xe85c14 : 0xa03008) | GLOW;
const ember = (q, h) => fire(h + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 12) - 0.5) * 0.5);
const stuff = (q) => {
  switch (q.tag) {
    case 'steel': return cast(STEEL, q, 0.04);
    case 'iron': return iron(q);
    case 'ray': case 'claw': return toneAt(GILT, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.72));
    case 'talon': return toneAt(STEEL, clamp01(0.2 + q.shape.along(q.x, q.y, q.z) * 0.8));
    case 'tooth': return toneAt(IVORY, clamp01(0.4 + q.shape.along(q.x, q.y, q.z) * 0.6));
    case 'spring': return toneAt(SPRING, lit(q, 0, { base: 0.5, top: 0.42, fold: 0.3, mottle: 0 }));
    case 'light': return ember(q, 0.6);
    case 'night': return enamel(q);
    default: return gilt(q, 0.06);
  }
};
const solid = (paint) => (q) => (q.d > 0 ? 0 : paint(q));
const plain = solid(stuff);

/**
 * Lapped scales, `u` back along the way they lie and `v` across: how far a point is down the one it is on, from under the last to its tip (0 to 1),
 * left with how far it is from the middle of it, which row it is in and a number of its own.
 */
const S = { e: 0, a: 0, row: 0, id: 0 };
function lap(u, v, wide, long = wide) {
  const t = u / long;
  const one = (row) => {
    const w = v / wide + (row & 1) * 0.5;
    const col = floor(w + 0.5);
    S.a = w - col;
    S.row = row;
    S.id = fract(sin(row * 12.99 + col * 78.23) * 43758.5);
    S.e = t - row + 1.7 * S.a * S.a;
  };
  one(floor(t));
  if (S.e > 1) one(floor(t) + 1);
  S.e = clamp01(S.e);
  return S;
}
/** The colour of one where `lap` was last asked: dark where it goes in under the next, bright at the lip, a rib down it, some of them older than the rest. */
function scale(more = 0) {
  const ramp = S.id > 0.8 ? BRONZE : GILT;
  const rib = abs(S.a) < 0.07 && S.e > 0.3 ? 0.14 : 0;
  return toneAt(ramp, clamp01((S.e > 0.84 ? 0.9 : 0.22 + 0.5 * S.e + rib) + more));
}
/** A shape all in scales: they stand up from it by `lip`. `uv` says where on it a point is. */
const scaly = (s, uv, wide, lip, long = wide) => ({ ...s, uv, wide, long, d: (x, y, z) => { const [u, v] = uv(x, y, z); return s.d(x, y, z) - lip * lap(u, v, wide, long).e; } });
/** Painted: `more` lifts what the light falls on. */
const scales = (q, more = 0) => {
  const s = q.shape;
  const [u, v] = s.uv(q.x, q.y, q.z);
  lap(u, v, s.wide, s.long);
  return scale(q.ny * 0.13 - q.crease * 0.1 + more);
};
/** The enamel of his belly, in plates `long` deep: a gold lip to each, and light under it. */
function plate(q, u, across, long = 4) {
  const t = fract(u / long);
  if (t > 0.8) return GILT[4];
  if (t < 0.16) return ember(q, 0.5);
  // An hour is marked on every one.
  if (abs(across) < 0.5 && t > 0.36 && t < 0.64) return NIGHT[2];
  return toneAt(IVORY, 0.5 + t * 0.4 - q.crease * 0.2);
}

/* ------------------------------------------------------------ the links of him ------------------------------------------------------------ */

/** How far one is from the next, and how thick he is there. The tail is of a slighter kind. */
export const LINK = { long: 6.2, r: 5.5 };
export const SLIGHT = { long: 5, r: 3.4 };
const BELLY = 2.28;
const link = ({ long, r }, { wide, lip, ray, K }) => () => {
  const H = long / 2;
  const row = H;
  const hide = { tag: 'hide', hard: true, d(x, y, z) {
    const far = hypot(x, y);
    const w = abs(atan2(x, y));
    // The front of it is a drum that the last one's scales lie over.
    const drum = max(far - r + 0.5, z - H, -H - z);
    if (w > BELLY) return min(drum, max(far - r - (H - z) * 0.17, z - H + 0.7, -H - 1.2 - z, z < -H + 0.4 ? r - 0.9 - far : -9));
    const s = lap(H - z, atan2(x, y) * r, wide, row);
    if (s.row > 1) return max(drum, 0.02);
    const R = r - 0.1 + lip * s.e;
    return min(drum, max(far - R, z - H, z < -H ? R - 1.1 - far : -9));
  } };
  const h = r + 1.5;
  return carveEven({
    K, box: [-r - 3, r + 3, -r - 3, h + 4 + ray, -H - 4.6, H + 1], core: IRON[1],
    shapes: [
      hide, path('iron', [[0, h, -H], [0, h, H]], 0.9, 0.9, { hard: true }), helix('spring', [0, h, -H], [0, h, H], r * 0.36, 0.72, 2),
      path('ray', [[0, h, 0.8], [0, h + ray * 0.6, -0.6], [0, h + ray, -3.2]], r * 0.27, 0.22, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'hide') return stuff(q);
      const { x, y, z } = q;
      const far = hypot(x, y);
      if (z > H - 0.7 || (z < -H + 0.7 && far < r - 1)) return far < r - 0.9 ? ember(q, 0.66 - far * 0.04) : IRON[2];
      const w = abs(atan2(x, y));
      if (abs(w - BELLY) * r < 0.5) return far > r - 0.4 ? SPRING[1] : IRON[1];
      if (w > BELLY) return z > H - 1.5 ? IRON[1] : z < -H + 0.2 ? GILT[4] : abs(x) < 0.5 && abs(z) < 0.9 ? NIGHT[2] : toneAt(IVORY, 0.92 - (z + H) * 0.09 - abs(x) * 0.03);
      lap(H - z, atan2(x, y) * r, wide, row);
      return S.row > 1 ? IRON[1] : scale();
    },
  });
};

/* ------------------------------------------------------------ his shoulders and his hips ------------------------------------------------------------ */

/** The drum a leg goes into, with a round window in it where a wheel turns over the fire. */
export const WINDOW = { r: 6.6, fore: [14.4, 43, 32], hind: [13.4, 40.4, -31] };
const drum = ([x, y, z], r, deep) => {
  const at = (py, pz) => hypot(py - y, pz - z);
  return [
    pair({ ...less(lathe('drum', [x - deep, y, z], [[0, r + 0.4], [deep - 0.6, r + 2.2], [deep + 0.8, r + 2.2], [deep + 1.4, r + 1.2]], 'x'), { d: (px, py, pz) => max(at(py, pz) - r, x - 1.6 - px) }), c: [y, z], r, x }),
    pair(hoop('rim', [x + 0.8, y, z], r + 0.9, 0.9, 'x', { h: 1.3 })),
  ];
};
const window = (q) => {
  const { c, r, x } = q.shape;
  const far = hypot(q.y - c[0], q.z - c[1]);
  if (far < r + 0.3 && abs(q.x) < x) return far < r - 0.8 ? ember(q, 0.94 - far / r * 0.5) : IRON[0];
  return fract((atan2(q.z - c[1], q.y - c[0]) / TAU) * 12) < 0.2 ? IRON[2] : gilt(q, 0.02);
};
const round = (y0, r) => (x, y) => atan2(x, y - y0) * r;

const chest = () => {
  const [, cy, cz] = V.chest;
  const across = round(cy - 2, 11);
  const uv = (x, y, z) => [40 + cz - z + (y - cy) * 0.3, across(x, y)];
  const breast = (y, z) => 60 - y + (z - cz) * 0.55;
  return carveEven({
    K: 1.6, pivot: V.chest, box: [-20, 20, cy - 17, cy + 21, cz - 17, cz + 17], blend: 3.4, shell: 0.4, core: IRON[1],
    shapes: [
      scaly(ell('hide', V.chest, [11.4, 12.4, 11.6]), uv, 5.4, 1.2, 4.6), scaly(ell('hide', [0, cy - 4, cz + 5], [8.8, 9.6, 8]), uv, 5.4, 1.2, 4.6),
      scaly(path('hide', [[0, cy + 2, cz + 3], [0, cy + 7.6, cz + 8.4]], 9, 6.9), uv, 5.4, 1.1, 4.6),
      ...drum(WINDOW.fore, WINDOW.r, 7),
      // The neck stands in a ring of teeth; the coil comes out of another.
      { ...hoop('collar', [0, 0, 0], 7.1, 1, 'z', { h: 1.1 }), d: (x, y, z) => { const [a, b] = [y - cy - 7.6, z - cz - 8.4]; return max(hypot(hypot(x, a * 0.68 - b * 0.73) - 7, a * 0.73 + b * 0.68) - 1.15); } },
      hoop('collar', [0, cy + 0.4, cz - 10.6], 7, 1.15, 'z'),
      ell('light', [0, cy + 0.4, cz - 9], [6.2, 6.2, 3.4], { hard: true }),
      // Where the wings go in.
      pair(ell('iron', [V.wing[0], cy + V.wing[1] - 1.4, cz + V.wing[2]], [4.4, 3.6, 4.6], { hard: true })), pair(hoop('collar', [V.wing[0], cy + V.wing[1], cz + V.wing[2]], 3.6, 0.9, 'x')),
      path('iron', [[0, cy + 11.6, cz - 12], [0, cy + 13.4, cz - 4], [0, cy + 14, cz + 3]], 1, 1, { hard: true }), helix('spring', [0, cy + 12, cz - 11], [0, cy + 14, cz + 3], 2.2, 0.8, 5),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'drum') return window(q);
      if (q.tag === 'collar') return gilt(q, 0.16);
      if (q.tag !== 'hide') return stuff(q);
      const { x, y, z } = q;
      const wide = 6.2 - max(0, cy - 8 - y) * 0.2;
      if (abs(x) < wide && z > cz + 2 && y < cy + 5) return plate(q, breast(y, z), x, 4.4);
      if (abs(x) < wide + 1 && z > cz + 1 && y < cy + 6) return SPRING[1];
      if (y < cy - 9) return iron(q);
      return scales(q);
    },
  });
};

const hips = () => {
  const [, cy, cz] = V.hips;
  const across = round(cy - 2, 10);
  const uv = (x, y, z) => [60 + cz - z, across(x, y)];
  return carveEven({
    K: 1.6, pivot: V.hips, box: [-19, 19, cy - 15, cy + 17, cz - 19, cz + 14], blend: 3, shell: 0.4, core: IRON[1],
    shapes: [
      scaly(ell('hide', [0, cy, cz], [10.4, 11, 11.4]), uv, 5.4, 1.2, 4.6), scaly(path('hide', [[0, cy + 1, cz - 4], [0, cy + 1.4, cz - 11]], 8.2, 5.8), uv, 5.4, 1.1, 4.6),
      ...drum(WINDOW.hind, WINDOW.r, 6),
      hoop('collar', [0, cy + 1, cz + 10], 7, 1.15, 'z'), ell('light', [0, cy + 1, cz + 8.4], [6.2, 6.2, 3.4], { hard: true }),
      hoop('collar', [0, cy + 1.4, cz - 11.6], 6, 1.05, 'z'),
      path('iron', [[0, cy + 9.4, cz - 11], [0, cy + 12.4, cz - 2], [0, cy + 11.4, cz + 9]], 1, 1, { hard: true }), helix('spring', [0, cy + 10.6, cz - 9], [0, cy + 12, cz + 8], 2.2, 0.8, 6),
      // A plate over the root of the tail, and two rays out of it.
      ...[-1, 1].map((s) => path('ray', [[s * 5, cy + 8, cz - 6], [s * 8.4, cy + 11, cz - 11], [s * 9.6, cy + 11.4, cz - 17]], 1.7, 0.25, { hard: true })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'drum') return window(q);
      if (q.tag === 'collar') return gilt(q, 0.16);
      if (q.tag !== 'hide') return stuff(q);
      const { x, y, z } = q;
      if (y < cy - 5 && abs(x) < 6) return plate(q, cz - z + 40, x, 4.4);
      if (y < cy - 4.4 && abs(x) < 7) return SPRING[1];
      return scales(q);
    },
  });
};

/* ------------------------------------------------------------ his legs ------------------------------------------------------------ */

const limb = (pivot, box, shapes, paint = plain, o = {}) => () => carveForm({ K: 1.7, pivot, box, shapes, blend: 1.8, shell: 0.3, core: IRON[1], paint, ...o });
/** The meat of a leg: scales down the outside of it, over an elbow of steel with the light in it. */
const fleshy = (pts, r0, r1, out) => {
  const s = path('hide', pts, r0, r1);
  const [cx, , cz] = pts[0];
  return scaly(s, (x, y, z) => [60 - y, atan2(z - cz, (x - cx) * out + 0.01) * r0], 4.8, 1.1, 4.4);
};
const flesh = (q) => (q.d > 0 ? 0 : q.tag === 'hide' ? scales(q) : q.tag === 'cap' ? (fract(hypot(q.y - q.shape.c[1], q.z - q.shape.c[2]) / 2.6) < 0.36 ? GILT[2] : gilt(q, 0.14)) : stuff(q));
const cap = (c, r) => ({ ...ell('cap', c, r, { hard: true }), c });
const arm = limb(V.arm, [4, 25, 17, 54, 16, 44], [
  fleshy([[13.6, 41, 32], [15.8, 33, 29.4], [16.8, 27, 26]], 7.4, 4.8, 1), cap([18.4, 26, 23.6], [3.6, 4.4, 4.4]), ell('light', [17, 25, 25], [4.2, 3.9, 4], { hard: true }),
  path('ray', [[17.6, 26, 21.6], [18.4, 27, 18.6], [18.8, 30, 16.6]], 2, 0.3, { hard: true }),
], flesh);
/** From the elbow down there is a ram, the spring that carries him wound round it, and a greave of gold. */
const shaft = (a, b, { greave, turns = 5, spur = null }) => [
  path('light', [a, b], 1.5, 1.4, { hard: true }), helix('spring', a, b, 3, 0.86, turns), hoop('rim', a, 2.7, 1.1, 'y', { h: 1.4 }), hoop('rim', b, 2.7, 1.1, 'y', { h: 1.4 }),
  sleeves('greave', greave, 3, 2.2, 4, 0.8), ...(spur ? [path('ray', spur, 1.5, 0.25, { hard: true })] : []),
];
const shin = (q) => (q.d > 0 ? 0 : q.tag === 'greave' ? toneAt(GILT, clamp01(0.34 + 0.56 * fract(q.shape.along(q.x, q.y, q.z) * 4) + q.ny * 0.1)) : stuff(q));
const fore = limb(V.fore, [9, 25, 3, 31, 17, 43], [
  ell('iron', [17, 25, 25], [3.4, 3.4, 3.4], { hard: true }),
  ...shaft([17, 22.4, 26], [17, 8.4, 31.6], { greave: [[17, 25.4, 28.4], [17, 16, 32.4], [17, 8, 35]], spur: [[17, 11, 29.6], [17, 12, 25.4], [17, 14.6, 22.6]] }),
  ell('steel', [17, 6, 32.8], [3.2, 3, 3.2], { hard: true }),
], shin);
const thigh = limb(V.thigh, [3, 24, 17, 53, -46, -12], [
  fleshy([[12.6, 39, -31.6], [14.6, 32.6, -28], [15.8, 28, -23.4]], 8, 5, 1), cap([17.4, 27.6, -20.6], [3.6, 4.4, 4.2]), ell('light', [16, 26.6, -22.4], [4.2, 3.9, 4], { hard: true }),
], flesh);
const shank = limb(V.shank, [8, 24, 8, 32, -44, -15], [
  ell('iron', [16, 26.6, -22.4], [3.4, 3.4, 3.4], { hard: true }),
  ...shaft([16, 24.4, -24.6], [16, 15.6, -34.2], { greave: [[16, 27, -19.4], [16, 20.4, -24.4], [16, 13.6, -30.6]], turns: 4 }),
  ell('light', V.hock, [3.4, 3.2, 3.4], { hard: true }), path('ray', [[16, 14.4, -37.6], [16, 16.6, -41], [16, 20, -42.6]], 1.8, 0.25, { hard: true }),
], shin);
const cannon = limb(V.hock, [9, 23, 1, 18, -43, -26], [
  path('steel', [V.hock, [16, 5, -32]], 2.3, 2.7, { hard: true }), sleeves('greave', [[16, 15.4, -34.6], [16, 9, -30.6], [16, 5, -28.6]], 2.6, 2, 3, 0.8), hoop('rim', [16, 9.4, -34.4], 2.7, 0.9, 'y', { h: 1.3 }),
], shin);
/** Three talons in front and one behind, shod in steel: `at` where the leg comes down on it. */
const talons = ([x, y, z], r) => {
  const toe = (a, l) => {
    const p = (d, h) => [x + sin(a) * d * 1.05, h, z + cos(a) * d];
    return [
      { ...sleeves('hide', [p(1, 4.4), p(l * 0.55, 4.6), p(l, 2.8)], 2.7, 2, 3, 0.7), toe: true },
      path('talon', [p(l * 0.94, 3.2), p(l + 3, 3.8), p(l + 6.4, 0.5)], 1.6, 0.25, { hard: true }),
    ];
  };
  return [ell('hide', [x, 4.2, z], [r, 3.8, r]), ...toe(0, 8.2), ...toe(0.62, 7.4), ...toe(-0.62, 7.4), ...toe(PI, 4.4), hoop('rim', [x, y + 0.6, z], r * 0.7, 1, 'y')].map((s) => cut(s, (a, b) => -b));
};
const foot = (q) => (q.d > 0 ? 0 : q.tag !== 'hide' ? stuff(q) : q.shape.toe ? toneAt(GILT, clamp01(0.3 + 0.56 * fract(q.shape.along(q.x, q.y, q.z) * 3) + q.ny * 0.12)) : q.y < 1.2 ? IRON[1] : gilt(q));
const paw = limb(V.paw, [4, 30, 0, 10, 17, 50], talons([17, 5.4, 33], 4.8), foot, { blend: 1.2 });
const toes = limb(V.toes, [3, 29, 0, 10, -48, -14], talons([16, 4.2, -31.6], 4.6), foot, { blend: 1.2 });

/* ------------------------------------------------------------ the head of him ------------------------------------------------------------ */

const SKULL = (x, y, z) => [30 - z + abs(y) * 0.2, atan2(x, y + 2) * 7];
const EYE = [6.2, 5.2, 15.4];
const head = () => carveEven({
  K: 1.9, box: [-21, 21, -10, 24, -30, 35], blend: 2.2, shell: 0.3, core: IRON[1],
  shapes: [
    scaly(ell('hide', [0, 1.6, 7], [8, 7, 9.4]), SKULL, 3.6, 0.8), scaly(path('hide', [[0, 2.6, 11], [0, 1.6, 19], [0, 0.6, 28.4]], 6.4, 3.9), SKULL, 3.2, 0.6),
    ell('hide', [0, 0.8, 29.2], [4.2, 3.2, 3]), pair(ell('hide', [6, -1.6, 7.4], [3.4, 4.6, 6.2])), pair(path('hide', [[4.6, -0.6, 13], [3.6, -1.2, 27.6]], 2.3, 1.7)),
    // The sockets of his eyes, and what is in them.
    pair(ell('eye', [EYE[0] - 0.9, EYE[1], EYE[2]], [2.2, 1.9, 3.2], { hard: true })),
    // Brows like the hands of a clock, meeting over the bridge of his nose; and a keel down it with a jewel in.
    pair(path('brow', [[1.6, 6.2, 22.6], [4.8, 8, 18.6], [8, 9.2, 13], [9.8, 10.4, 6]], 1.4, 1.1, { hard: true })),
    path('brow', [[0, 9, 6], [0, 8.2, 14], [0, 6.4, 22], [0, 4.4, 29]], 1.5, 0.9, { hard: true }), ell('star', [0, 8.8, 12.6], [1.7, 1.7, 2.2], { hard: true }),
    path('ray', [[0, 3.6, 28], [0, 7, 29.4], [0, 10.4, 27.4]], 1.6, 0.25, { hard: true }), pair(ell('nostril', [2.7, 2.4, 30.4], [1.3, 1, 1.3], { hard: true })),
    // The great horns, back and out and up; the lesser under them; and a spur at the corner of his jaw.
    pair(path('horn', [[5, 7.4, 5], [9, 11.4, -2], [12.8, 13.4, -11], [14.6, 15.4, -20], [13.6, 20.4, -27.4]], 3, 0.35, { hard: true, pow: 1.3 })),
    pair(path('horn', [[8, 2.4, 3.6], [12.2, 3, -3.4], [14.6, 4.8, -11.4]], 2, 0.3, { hard: true })), pair(path('horn', [[8, -3, 4.6], [11, -5, -0.6], [12.4, -5.6, -6.4]], 1.5, 0.25, { hard: true })),
    // The hinge of the jaw is a wheel.
    pair({ ...wheel('cog', 4, 1, 11, 0, { deep: 1 }), d: (x, y, z) => wheel('cog', 4, 1, 11, 0, { deep: 1 }).d(x - 8.6, y + 3.4, z - 8.4) }),
    pair(path('tooth', [[2.7, -1.6, 29], [2.9, -5, 30], [2.7, -8, 29]], 1.15, 0.2, { hard: true })),
    ...[0, 1, 2, 3, 4].map((k) => pair(path('tooth', [[3.6 + k * 0.32, -1.8, 25.6 - k * 3], [3.9 + k * 0.32, -4.6 + (k % 2) * 0.9, 25.4 - k * 3]], 0.95, 0.18, { hard: true }))),
    ell('light', [0, 0, 0], [5.4, 5.4, 3], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = abs(x);
    if (tag === 'star') return (q.ny > 0.6 ? 0xffffff : 0xbfe0ff) | GLOW;
    if (tag === 'eye') {
      const u = (z - EYE[2]) * 0.96 + (y - EYE[1]) * 0.28;
      const r = hypot(u / 2.5, (y - EYE[1]) / 1.5);
      return r > 1 ? IRON[0] : abs(u) < 0.5 ? 0x140802 : fire(r < 0.62 ? 0.95 : 0.7);
    }
    if (tag === 'brow') return gilt(q, fract(z / 2.7) < 0.3 ? -0.14 : 0.16);
    if (tag === 'cog') return hypot(y + 3.4, z - 8.4) < 1.5 ? SPRING[3] : gilt(q, 0.12);
    if (tag === 'nostril') return hypot(a - 2.7, y - 2.4) < 0.9 && z > 30 ? fire(0.55) : IRON[1];
    if (tag === 'horn') {
      const t = q.shape.along(a, y, z);
      return t > 0.74 ? toneAt(GILT, 0.5 + (t - 0.74) * 1.9) : fract(t * 12) < 0.3 ? SPRING[1] : toneAt(NIGHT, 0.5 + t * 0.6 + q.ny * 0.2);
    }
    if (tag !== 'hide') return stuff(q);
    // The roof of his mouth, and the dark round his eyes.
    if (q.ny < -0.45 && a < 4.4 && z > 9) return ember(q, 0.94 - (z - 9) * 0.03);
    if (hypot((z - EYE[2]) / 4.6, (y - EYE[1]) / 3) < 1 && a > 3.6) return IRON[1];
    if (q.ny < -0.3 && z > 9) return IRON[2];
    return q.shape.uv ? scales(q) : gilt(q, 0.02);
  },
});
const JAW = V.jaw;
const jaw = () => carveEven({
  K: 1.9, pivot: JAW, box: [-10, 10, -15, 2, 4, 33], blend: 1.6, shell: 0.3, core: IRON[1],
  shapes: [
    path('hide', [[0, -5.4, 11], [0, -5.6, 18], [0, -4.6, 27.4]], 4.6, 2.7, { flat: 1.2 }), pair(ell('hide', [5.8, -4.6, 10], [2.6, 3, 4])),
    pair(path('tooth', [[2.3, -3.2, 27.4], [2.4, -0.2, 28.2]], 1, 0.2, { hard: true })), ...[0, 1, 2, 3].map((k) => pair(path('tooth', [[3 + k * 0.4, -3.4, 24.2 - k * 3], [3.2 + k * 0.4, -1, 24.2 - k * 3]], 0.85, 0.18, { hard: true }))),
    path('ray', [[0, -7, 26], [0, -10.4, 25.6], [0, -13.4, 22.6]], 1.5, 0.25, { hard: true }), pair(path('ray', [[3, -6.6, 20], [4.2, -9.4, 18.6], [4.6, -11.4, 15.6]], 1.2, 0.2, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'hide') return stuff(q);
    if (q.ny > 0.5) return abs(q.x) < 3 ? ember(q, 0.9 - (q.z - 10) * 0.03) : IRON[2];
    if (q.ny < -0.45) return plate(q, q.z + 0.6, q.x, 3.6);
    lap(34 - q.z, q.y * 1.1, 3.2);
    return scale(-0.04);
  },
});
/** What comes down over his eyes: two shutters of steel. */
const lids = () => carveEven({
  K: 2, pivot: V.lid, box: [-10, 10, 1, 10, 10, 21],
  shapes: [pair({ ...ell('lid', [EYE[0] - 0.7, EYE[1], EYE[2]], [2.8, 2.7, 4], { hard: true }), d: (x, y, z) => max(abs(ell('lid', [EYE[0] - 0.7, EYE[1], EYE[2]], [2.8, 2.7, 4]).d(x, y, z)) - 0.42, EYE[1] + 0.2 - y, 5 - x) })],
  paint: solid((q) => (q.y < EYE[1] + 0.9 ? GILT[5] : cast(BRONZE, q, 0.1))),
});
/** One of the rays of his crown, rooted at its origin and pointing along -z. */
export const RAY = 15;
const ray = () => carveForm({
  K: 1.9, box: [-3, 3, -3, 3, -RAY - 1, 2.4], core: GILT[2],
  shapes: [{ tag: 'ray', hard: true, d(x, y, z) {
    const t = clamp01(-z / RAY);
    const wide = 2.3 * (t < 0.2 ? 0.6 + t * 2 : (1 - (t - 0.2) / 0.8) ** 0.9) + 0.1;
    return max(abs(x) + abs(y) * 0.42 - wide, abs(y) - 1.2, z - 1.4, -RAY - z);
  } }],
  paint: solid((q) => {
    const t = clamp01(-q.z / RAY);
    if (abs(q.x) < 0.55 && t < 0.62) return fire(0.92 - t);
    return toneAt(GILT, clamp01(0.5 + t * 0.5 + (abs(q.x) > 1.3 ? 0.12 : -0.1)));
  }),
});

/* ------------------------------------------------------------ his wings ------------------------------------------------------------ */

/** A bone of one, from its joint back along -z. The plane of the wing is that of y and z. */
const bone = (len, r0, r1, n, end) => () => carveForm({
  K: 1.7, box: [-6.5, 6.5, -6.5, 6.5, -len - 7, 6], core: IRON[1], shell: 0.3,
  shapes: [
    sleeves('greave', [[0, 0, -3], [0, 0, -len + 3]], r0, r1, n, 0.9), path('steel', [[0, -r0 - 0.8, -2], [0, -r1 - 0.8, -len + 2]], 0.9, 0.9, { hard: true }),
    ell('light', [0, 0, 0], [r0 + 0.2, r0 + 0.5, r0 + 0.5], { hard: true }), pair(lathe('rim', [r0 - 0.8, 0, 0], [[0, r0 + 1], [1.4, r0 + 1], [2, r0 - 0.4]], 'x')),
    ...(end ? [pair(lathe('rim', [2.6, 0, -len], [[0, 5], [1.3, 5], [2.2, 3]], 'x')), path('claw', [[0, 3, -len - 1], [0, 7.4, -len - 2], [0, 10, -len + 2]], 1.8, 0.3, { hard: true })] : []),
  ].map((s) => (s.tag === 'claw' ? path('claw', [[0, 2, -len - 2], [0, 5, -len - 5]], 1.7, 0.3, { hard: true }) : s)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rim' ? (fract((atan2(q.y, q.z + (q.z < -len / 2 ? len : 0)) / TAU) * 10) < 0.24 ? GILT[2] : gilt(q, 0.12)) : shin(q)),
});
/** A blade like the hand of a great clock: gold at the edges, the flat of it blued, and cut through, with sunlight in the cuts. */
export const BLADE = 58;
const wide = (t) => 7.4 * (0.24 + 0.76 * sin(PI * min(1, 0.06 + t * 0.72)) ** 1.1) * (t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 1.6 : 1) + 0.1;
const blade = () => carveForm({
  K: 1.15, box: [-1.8, 1.8, -9, 9, -BLADE - 1, 4], core: NIGHT[1], shell: 0,
  shapes: [{ tag: 'blade', hard: true, d(x, y, z) {
    const t = clamp01(-z / BLADE);
    const w = wide(t);
    return max((abs(y) - w) * 0.9, abs(x) - 1.05 + (abs(y) / (w + 0.1)) * 0.5, z - 2, -BLADE - z);
  } }],
  paint: solid((q) => {
    const t = clamp01(-q.z / BLADE);
    const w = wide(t);
    const e = w - abs(q.y);
    if (e < 1.1 || t > 0.93) return GILT[q.y > 0 ? 5 : 4];
    if (abs(q.y) < 0.7) return GILT[4];
    // A ring near the end of it, as a clock's hands have; and the cuts, shorter as they go.
    const far = hypot(q.y, q.z + BLADE * 0.72);
    if (far < 4.6 && t > 0.6) return far > 3.4 ? GILT[4] : fire(0.9 - far * 0.08);
    const cutAt = fract((t * BLADE) / 8);
    if (t > 0.12 && t < 0.62 && cutAt > 0.2 && cutAt < 0.8 && abs(abs(q.y) - w * 0.5) < 0.85) return fire(0.86 - t * 0.7);
    return NIGHT[cutAt < 0.12 ? 4 : e < 2 ? 2 : 3];
  }),
});

/* ------------------------------------------------------------ the sun, and the end of his tail ------------------------------------------------------------ */

const SUN = 8.8;
const sun = () => carveForm({
  K: 1.5, box: [-10, 10, -10, 10, -10, 10], core: 0xffe9a0, shapes: [ell('sun', [0, 0, 0], SUN)],
  paint: solid((q) => {
    const n = vnoise(q.x / 3.6, q.y / 3.6, q.z / 3.6, 810) * 0.7 + vnoise(q.x / 1.7, q.y / 1.7, q.z / 1.7, 811) * 0.3;
    return fire(n > 0.5 ? 0.95 : n > 0.4 ? 0.78 : n > 0.33 ? 0.55 : 0.35);
  }),
});
/** Its shell of beaten brass, or what is left of that: broken open above and cracked through below. */
const shell = () => carveForm({
  K: 1.5, box: [-13, 13, -13, 13, -13, 13], core: GILT[1],
  shapes: [{ tag: 'shell', hard: true, d(x, y, z) {
    const R = hypot(x, y, z);
    const crack = 1.3 - abs(vnoise(x / 7, y / 7, z / 7, 815) - 0.5) * 15;
    const gone = y * 0.6 + 1 + (vnoise(x / 4.4, y / 4.4, z / 4.4, 816) - 0.5) * 9;
    return max(abs(R - 10.6) - 0.7, crack, gone);
  } }],
  paint: solid((q) => (hypot(q.x, q.y, q.z) < 10.4 ? 0xffa63c : GILT[1 + floor(vnoise(q.x / 5, q.y / 5, q.z / 5, 817) * 3.99)])),
});
/** The ring its hours are on, that turns the other way. */
const belt = () => carveForm({
  K: 1.6, box: [-14, 14, -2.4, 2.4, -14, 14], core: GILT[1],
  shapes: [{ tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 12.2) - 0.75, abs(y) - 1.7) }],
  paint: solid((q) => {
    if (abs(q.y) > 1) return GILT[5];
    const h = fract((atan2(q.x, q.z) / TAU) * 12 + 0.5);
    return abs(h - 0.5) < 0.08 ? NIGHT[2] : IVORY[3];
  }),
});
/** His tail ends in the sun again: half of one, with its rays out. It is rooted at its origin and points along -z. */
const sting = () => carveEven({
  K: 1.7, box: [-19, 19, -4, 4, -27, 4], core: GILT[1],
  shapes: [
    ell('disc', [0, 0, -4], [5, 2.4, 5], { hard: true }), hoop('rim', [0, 0, -4], 5, 0.9, 'y', { h: 1.4 }),
    ...[0, 0.5, 1, 1.5].map((a, i) => { const l = [22, 14, 17.4, 10][i]; const p = (d) => [sin(a) * d, 0, -4 - cos(a) * d]; return pair(path('ray', [p(4), p(l * 0.6), p(l)], [2.5, 1.7, 2.1, 1.6][i], 0.25, { hard: true })); }),
  ],
  paint: solid((q) => (q.tag === 'disc' ? (hypot(q.x, q.z + 4) < 3.4 ? ember(q, 0.8) : IRON[1]) : stuff(q))),
});
const cog = () => carveForm({
  K: 1.7, box: [-1.6, 1.6, -7, 7, -7, 7], shapes: [wheel('cog', 6, 0.75, 14, 5, { deep: 1.2 })], paint: solid((q) => (hypot(q.y, q.z) < 1.4 ? GILT[5] : SPRING[q.nx > 0.5 ? 3 : 2])),
});

let form = null;
export function auronaxForm() {
  return (form ||= joinForms([], AURONAX_U, [
    ['link', link(LINK, { wide: 5.4, lip: 1.3, ray: 4.4, K: 1.6 })], ['slight', link(SLIGHT, { wide: 4, lip: 0.95, ray: 3.6, K: 1.7 })], ['chest', chest], ['hips', hips],
    ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['pawL', paw, { twin: 'pawR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', cannon, { twin: 'hockR' }], ['toesL', toes, { twin: 'toesR' }],
    ['head', head], ['jaw', jaw], ['lids', lids], ['ray', ray], ['wingL', bone(V.long, 3, 2.5, 4, false), { twin: 'wingR' }], ['wristL', bone(V.wrist, 2.7, 2, 5, true), { twin: 'wristR' }], ['blade', blade],
    ['sun', sun], ['shell', shell], ['belt', belt], ['sting', sting], ['cog', cog],
  ]));
}

/* ------------------------------------------------------------ what falls in from the roof ------------------------------------------------------------ */

const turned = (s) => ({ ...s, d: (x, y, z) => s.d(z, y, x) });
/** Works of the Orrery, each about its own middle and some two dozen units across: a great wheel, a blued one, a clock's weight with its hook, and the bob off a pendulum. */
const THINGS = {
  great: { K: 1.3, box: [-13, 13, -13, 13, -2.4, 2.4], shapes: [turned(wheel('gilt', 12.4, 1.3, 22, 6, { deep: 2 })), hoop('rim', [0, 0, 0], 8.8, 1, 'z', { h: 1.9 }), hoop('rim', [0, 0, 0], 2.6, 1, 'z', { h: 2 })], paint: plain },
  blued: { K: 1.3, box: [-12, 12, -12, 12, -2.6, 2.6], shapes: [turned(wheel('spring', 11.6, 1.6, 16, 5, { deep: 2.2 })), hoop('rim', [0, 0, 0], 2.8, 1.1, 'z', { h: 2 })], paint: plain },
  weight: {
    K: 1.3, box: [-7, 7, -13, 16, -7, 7],
    shapes: [{ ...lathe('weight', [0, 9.6, 0], [[0, 3.4], [1.6, 5.6], [3.2, 5.6], [3.6, 4.9], [18.2, 4.9], [18.6, 5.6], [20.2, 5.6], [21.6, 4]], 'y') }, path('steel', [[0, 9, 0], [0, 12, 0], [2.8, 13.8, 0], [1, 15.4, 0]], 1.2, 0.9, { hard: true })],
    paint: solid((q) => (q.tag !== 'weight' ? stuff(q) : hypot(q.x, q.z) > 5.1 ? gilt(q, 0.2) : fract((q.y + 40) / 5) < 0.16 ? GILT[1] : gilt(q, fract((atan2(q.x, q.z) / TAU) * 8) < 0.2 ? 0.16 : -0.04))),
  },
  bob: {
    K: 1.3, box: [-13, 13, -13, 16, -4, 4], shapes: [ell('bob', [0, 0, 0], [11, 11, 3]), hoop('rim', [0, 0, 0], 11, 1.3, 'z'), path('steel', [[0, 11, 0], [0, 16, 0]], 1, 1, { hard: true })],
    // The sun's face, as every bob in the hall has it.
    paint: solid((q) => {
      if (q.tag !== 'bob') return stuff(q);
      const r = hypot(q.x, q.y);
      const beam = abs(fract((atan2(q.x, q.y) / TAU) * 12) - 0.5) * 2;
      return r < 4.4 ? GILT[5] : r < 5.2 ? NIGHT[1] : beam > r * 0.085 ? GILT[4] : NIGHT[r < 9.6 ? 3 : 2];
    }),
  },
};
const things = new Map();
/** One of them, by name: { solid, glow }. (None is carved before he is in a fight, and no two at once: it would be seen.) */
export function auronaxThing(id) {
  if (!things.has(id)) things.set(id, joinForms([], AURONAX_U, [[id, () => carveForm({ core: GILT[1], ...THINGS[id] })]]).geos[id]);
  return things.get(id);
}
/** The next of them that is not carved yet; whether there was one. */
export function readyThing() {
  const id = Object.keys(THINGS).find((k) => !things.has(k));
  if (id) auronaxThing(id);
  return !!id;
}
