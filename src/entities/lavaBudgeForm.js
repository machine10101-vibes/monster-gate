import { carveEven, carveForm, clamp01, ell, joinForms, less, loft, path, plates, slab, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { blade, dragonPaint, fan, frac, girth, h1, spike, tone } from './dragonPaint.js';
import { EMBER, MAGMA, fire } from './volcanumForm.js';

/**
 * The Lava Budge Dragon, carved: one of the brood (src/entities/budgeForm.js) that hatched in the wrong mountain. What
 * is green and in leaf on the others is burnt on this one: the blades down its back are charred leaves with the fire
 * still in their veins, its wings are ash with a burning hem, and the lava it sleeps in has set on its back in slabs.
 * Two chimneys of rock stand up behind its shoulders and one over its hips, and it smokes from all of them; its belly
 * smoulders, and there is a blunt anvil of a jaw under a bull's forward horns.
 *
 * Units are the rig's own (U metres). Every joint is carved in a frame of its own: the neck runs up +z, the tail down -z,
 * a limb down -y and a wing out along +x; src/entities/dragonBody.js hangs them together.
 */
const U = 0.05;

/** How long each bone is, joint to joint. */
const NECK = [3, 2.8, 2.6, 2.4, 2.2];
const TAIL = [4.6, 4.5, 4.3, 4, 3.6, 3.2, 2.8];
const FORE = { upper: 6.3, lower: 5.7, palm: 2.4, sole: 1.6 };
const HIND = { upper: 7, lower: 6.3, palm: 3.4, sole: 1.6 };
const WING = { arm: 7.8, fore: 10.2 };
/** How each bone of the neck and the tail lies at rest, from level: carried lower than its sisters carry theirs. */
const NECK_LIE = [-0.4, -0.66, -0.72, -0.42, -0.06];
const TAIL_LIE = [-0.12, -0.3, -0.34, -0.2, 0.04, 0.24, 0.34, 0.3];
const NECK_R = [5.7, 5.2, 4.8, 4.6, 4.5, 4.5];
const TAIL_R = [4.5, 3.9, 3.3, 2.8, 2.3, 1.95, 1.7, 1.5];
const JAW = [0, -2.1, 1.2];
const EYE = [4.5, 2.4, 6.6];
/** The mouths of its chimneys: on the chest, one either side, and one on the haunch. [where, which way it points] */
const VENTS = [[[3.6, 17.6, -2.6], [0.16, 0.95, -0.26]], [[0, 15, -9.4], [0, 0.88, -0.48]]];

const { abs, hypot, sin, floor, max, min } = Math;

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const HIDE = [0x1c0608, 0x2b090a, 0x3c0c0b, 0x4f100c, 0x65160e, 0x7d2010, 0x9a3214, 0xb84e1c];
const PLATE = [0x6a1a06, 0x9c3208, 0xc8500e, 0xe87a1e, 0xf8a63e, 0xffd484];
const HORN = [0x0b090b, 0x141014, 0x201a20, 0x31282e, 0x4a3e42, 0x71605f, 0xa8958a];
const TEETH = [0x8a6238, 0xc89c62, 0xf0d6a2, 0xfff4dc];
const CHAR = [0x0c0809, 0x170d0c, 0x26110d, 0x3e160d, 0x641f0c, 0x98340c];
const CRUST = [0x070607, 0x0e0b0c, 0x171315, 0x231c1e, 0x322a2c, 0x483d3e, 0x685a57];
const CORE = 0x140606;
const { scales, ladder, hornOf, claw, tooth } = dragonPaint({ HIDE, HORN, PLATE, TEETH, LEAF: CHAR, RIM: MAGMA[2] });
const RING5 = hornOf(5, 0.12);
const RING9 = hornOf(9, 0.16);

/** Its hide, with the lava running under it: thin branching veins, white in the middle where it is hottest. */
function hide(q, s, w, o) {
  const heat = o.heat ?? 0;
  if (heat > 0.2) {
    const off = abs(vnoise(q.x * 0.13 + 9, q.y * 0.13, q.z * 0.13, 77) - 0.5);
    const wide = heat * 0.036;
    if (off < wide) return q.d > -0.1 ? 0 : fire(0.56 + heat * 0.3 + (1 - off / wide) * 0.2);
    if (off < wide + 0.012) return q.d > 0.1 ? 0 : tone(EMBER, 0.3 + heat * 0.4);
  }
  return scales(q, s, w, o);
}
/** The slabs that have set on it, cracked right through. */
const CRUSTS = plates(3.7, 63);
function slabOf(q, heat) {
  const { edge, id } = CRUSTS(q.x + 40, q.y + 40, q.z + 40);
  if (edge < 0.3) return q.d > -0.25 ? 0 : fire(heat + (id - 0.5) * 0.24);
  if (q.d > 0.5 * min(1, edge / 0.9)) return 0;
  return tone(CRUST, 0.42 + q.ny * 0.26 + (id - 0.5) * 0.22 - q.crease * 0.1 + (edge < 0.75 ? 0.12 : 0));
}
/**
 * The same piece without lights of its own: they come in packs, and every piece that glows is drawn twice. What was
 * molten in it is lit by the hide's own material (litFrom, src/entities/dragonBody.js), which finds it by its colour.
 */
const cool = (form) => ({ ...form, paint: (q) => { const c = form.paint(q); return c >= GLOW ? 0xb83408 : c; } });
/** A horn whose point has never cooled. */
const hot = (ring, at = 0.8) => (q, t) => (t < at ? ring(q, t * 0.86) : q.d > 0 ? 0 : t < at + 0.08 ? tone(EMBER, 0.7) : MAGMA[t < 0.95 ? 0 : 1]);
const HOT5 = hot(RING5);
const HOT9 = hot(RING9, 0.86);

/** A burnt leaf on its back: ash, with the fire still in its midrib and its veins, and its edge eaten away. */
function charred(q) {
  const { y, h, z, back } = q.shape;
  const t = clamp01((q.y - y) / h);
  const off = q.z - z + back * t * 1.1;
  if (t > 0.5 && vnoise(3, q.y * 0.9, q.z * 0.9, 14) < (t - 0.5) * 0.66) return 0;
  const rib = abs(off) < 0.4;
  const veined = frac((q.y - abs(off) * 0.9) / 1.8) < 0.24;
  if (q.d > (rib ? 0.22 : veined ? -0.15 : 0)) return 0;
  if ((rib || (veined && abs(off) < 1.5)) && t < 0.8) return fire(0.9 - t * 0.55 - abs(off) * 0.12);
  return tone(CHAR, 0.3 + t * 0.34 + (h1(floor(q.y * 0.7), 15) - 0.5) * 0.14);
}
/** What the skin of its frill and of its tail's leaf looks like: ash between the ribs, and a hem that burns. */
function ash(q, seed) {
  const { s, t, edge } = q.shape.at(q.x, q.y, q.z);
  if (t > 0.72 && vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 19 + seed) < 0.34) return 0;
  if (edge < 0.3) return MAGMA[t > 0.6 ? 2 : 1];
  if (q.d > 0) return 0;
  if (abs(s - 0.5) < 0.1 && t < 0.8) return fire(0.7 - t * 0.4);
  return tone(CHAR, 0.1 + t * 0.6 + (h1(floor(t * 9) + seed, 17) - 0.5) * 0.16);
}

/** A chimney of rock whose throat glows. */
function chimney([at, dir], h, r) {
  const foot = at.map((v, i) => v - dir[i] * h);
  const cone = path('vent', [foot, at.map((v, i) => v - dir[i] * h * 0.4 - (i === 2 ? 0.25 : 0)), at], r, r * 0.74, { hard: true });
  const throat = path('vent', [at.map((v, i) => v - dir[i] * 1.4), at.map((v, i) => v + dir[i] * 3)], r * 0.42, r * 0.5);
  return { ...less(cone, throat), at, dir, r: r * 0.74 };
}
function vent(q) {
  const { at, dir, r } = q.shape;
  const [x, y, z] = [q.x - at[0], q.y - at[1], q.z - at[2]];
  const up = x * dir[0] + y * dir[1] + z * dir[2];
  const off = hypot(x - up * dir[0], y - up * dir[1], z - up * dir[2]);
  if (up > 0.3 + vnoise(x * 1.4, 3, z * 1.4, 7) * 0.9) return 0;
  if (off < r * 0.82 && up < 0.1) return q.d > 0 ? 0 : MAGMA[up > -1 ? 1 : up > -1.8 ? 2 : 3];
  return slabOf(q, 0.62 + clamp01(1 + up / 5) * 0.24);
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

function trunk(q, wide, hot0) {
  if (q.tag === 'blade') return charred(q);
  if (q.tag === 'vent') return vent(q);
  if (q.tag === 'spur') return HOT5(q, q.shape.along(q.x, q.y, q.z));
  if (q.tag === 'slab') return slabOf(q, hot0 + 0.12);
  if (q.x < wide && q.ny < -0.4 && q.tag !== 'limb') return belly(q, 60 - q.z, 0.8);
  const back = clamp01((q.y + 1) / 9);
  return hide(q, 60 - q.z, girth(q.x, q.y - 3.8, 5.4), { len: 2.7, wide: 2.9, lip: 0.55, lvl: 0.16 - back * 0.26, band: 0.1, seed: q.tag === 'limb' ? 3 : 0, heat: hot0 * (1 - back * 0.6) });
}
/** The plates of its belly, and between them the fire that keeps them warm. */
function belly(q, s, heat, len = 2.1) {
  const f = frac(s / len);
  if (f < 0.2) return q.d > -0.2 ? 0 : fire(heat - q.x * 0.05);
  return ladder(q, s, { len, lip: 0.5 });
}

const chest = () => carveEven({
  K: 1.6, box: [0, 11, -4.8, 19.6, -9.6, 13.8], pivot: [0, 3, -1.4], blend: 2.4, shell: 0.8, core: CORE,
  shapes: [
    ell('hide', [0, 3.6, 2.8], [6, 6, 6.8]), ell('hide', [0, 4, 6.6], [5.5, 5.7, 4.6]), ell('hide', [0, 3, -2.8], [5.6, 5.4, 5.6]),
    path('hide', [[0, 5.4, 4.8], [0, 7.4, 7.6]], 5.6, 5.5),
    ell('limb', [5, 3.8, 4.6], [3, 4.6, 3.8], { rot: [0.22, 0, 0] }), ell('limb', [3.8, 7.4, 2.6], [2.6, 2.6, 4]),
    // Lava that has set over its shoulders and down its ribs, one slab lapping the next.
    ell('slab', [6, 8.2, 4.8], [2.9, 1.9, 2.7], { hard: true, rot: [0.1, 0, -0.62] }), ell('slab', [7.3, 5.2, 5.4], [2, 2.6, 2.5], { hard: true, rot: [0.1, 0, -0.2] }),
    ell('slab', [4.7, 8.9, 0.4], [2.7, 1.6, 2.5], { hard: true, rot: [0, 0, -0.5] }), ell('slab', [5.9, 6, 0], [1.7, 2.4, 2.3], { hard: true, rot: [0, 0, -0.24] }),
    ell('slab', [4.6, 7.4, -4], [2.2, 1.7, 2.2], { hard: true, rot: [0, 0, -0.5] }),
    chimney(VENTS[0], 10, 2.9),
    spike('spur', [[7.4, 7.4, 6.6], [9, 8.8, 6], [10.2, 11, 4.2]], 1.15, 0.28),
    blade(9.3, 6.6, 5.2, 2.3), blade(9.2, 2.6, 6.6, 2.9), blade(8.8, -2, 7, 3), blade(8.2, -6, 6, 2.8),
  ],
  paint(q) {
    if (q.tag === 'hide' && q.z > 5.4 && q.nz > 0.24 && q.x < 4.4 - clamp01((q.y - 4) / 5) * 0.8 && q.y < 9) return belly(q, 60 + q.y - q.x * 0.24, 0.98);
    return trunk(q, 4.2, 0.62);
  },
});
const haunch = () => carveEven({
  K: 1.6, box: [0, 9.6, -3.4, 17.4, -16.6, 4.6], blend: 2.2, shell: 0.8, core: CORE,
  shapes: [
    ell('hide', [0, 3.2, -1.6], [5.4, 5.2, 5]), ell('hide', [0, 3.8, -6.8], [5.4, 5.2, 5.4]), path('hide', [[0, 4, -7.4], [0, 3.6, -12.8]], 5, 4.4),
    ell('limb', [4.6, 3.8, -6.8], [3.2, 4.9, 4.7]),
    ell('slab', [4.8, 7.6, -5.4], [2.5, 1.7, 2.6], { hard: true, rot: [0, 0, -0.5] }), ell('slab', [6.7, 5.2, -6.8], [1.7, 2.6, 2.7], { hard: true, rot: [0, 0, -0.16] }), ell('slab', [3.9, 7, -10], [2, 1.5, 2.2], { hard: true, rot: [0, 0, -0.5] }),
    chimney(VENTS[1], 8.4, 2.9),
    blade(8.4, -3.8, 5, 2.4), blade(7, -13.2, 5.4, 2.6),
  ],
  paint: (q) => trunk(q, 4, 0.46),
});

/* ------------------------------------------------------------ neck and tail ------------------------------------------------------------ */

function neckPart(i) {
  const L = NECK[i];
  const [a, b] = [NECK_R[i], NECK_R[i + 1]];
  return carveEven({
    K: 1.65, box: [0, 7.4, -6.6, 10.4, -4.4, L + 4.6], blend: 1.2, shell: 0.65, core: CORE,
    shapes: [
      // Rounded ends reach into the joints either side, so the neck bends without opening.
      path('hide', [[0, 0, -0.4], [0, 0, L + 0.3]], a, b, { flat: 0.96 }),
      ell('slab', [a * 0.6, a * 0.7, L * 0.5], [1.9, 1.3, L * 0.62], { hard: true, rot: [0, 0, -0.66] }),
      blade(a * 0.92, L * 0.55, 4.8 - i * 0.24, 2.2 - i * 0.1),
    ],
    paint(q) {
      if (q.tag === 'blade') return charred(q);
      if (q.z < -0.5 || q.z > L + 0.5) return q.d > -0.3 ? 0 : HIDE[2];
      if (q.tag === 'slab') return slabOf(q, 0.75);
      if (q.x < a * 0.66 && q.y < -a * 0.28) return belly(q, 40 * L + L * 0.86 - q.z, 1 - (q.x / a) * 0.3, L / 2 + 0.3);
      return hide(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2 + 0.7, wide: 2.6, lip: 0.45, lvl: 0.08 - (q.y / a) * 0.14, band: 0.1, seed: i, heat: 0.36 - (q.y / a) * 0.3 });
    },
  });
}
function tailPart(i) {
  const L = TAIL[i];
  const [a, b] = [TAIL_R[i], TAIL_R[i + 1]];
  const h = 5.2 - i * 0.42;
  return carveEven({
    K: 1.7, box: [0, a + 1.4, -a - 1, a + h + 1, -L - 4, a + 0.6], blend: 0.9, shell: 0.6, core: CORE,
    shapes: [
      path('hide', [[0, 0, 0.4], [0, 0, -L - 0.2]], a, b), ell('slab', [a * 0.62, a * 0.62, -L * 0.5], [a * 0.42, 1.05, L * 0.46], { hard: true, rot: [0, 0, -0.7] }),
      blade(a * 0.9, -L * 0.24, h, 2 - i * 0.12), blade((a + b) * 0.45, -L * 0.74, h * 0.9, 1.9 - i * 0.12),
    ],
    paint(q) {
      if (q.tag === 'blade') return charred(q);
      if (q.z > 0.7 || q.z < -L - 0.7) return q.d > 0 ? 0 : HIDE[2];
      if (q.tag === 'slab') return slabOf(q, 0.7 - i * 0.03);
      if (q.x < a * 0.6 && q.y < -a * 0.42) return belly(q, 40 - q.z, 0.72 - i * 0.05, L / 3);
      return hide(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2, wide: max(1.8, a * 0.75), lip: 0.45, lvl: 0.06 - (q.y / a) * 0.12, band: 0.2, seed: i + 7, heat: 0.3 - i * 0.03 });
    },
  });
}
/** What its tail ends in: a clot of lava, cracked and hot, and the leaf that grew there burning round it. */
function torch() {
  const ribs = [
    [[0, 0, -2.4], [0, 0.4, -8.4], [0, 0.2, -13.4]], [[0.8, 0, -2.4], [3.2, 0.6, -7.4], [4.6, 0.7, -11.6]],
    [[1.2, 0, -2], [5, 0.6, -5], [7.2, 0.6, -8]], [[1.2, 0, -1.4], [4.4, 0.4, -2.4], [6.8, 0, -3.8]],
  ];
  return carveEven({
    K: 1.8, box: [0, 8.6, -4.6, 7.4, -14.8, 2.6], blend: 0.8, shell: 0.45, core: CORE,
    shapes: [
      path('hide', [[0, 0, 0.6], [0, 0, -2.4]], 1.5, 1.7), ell('ball', [0, 0, -3.2], [3, 2.9, 3.3]), ...fan(ribs, 0.72, 0.26, 0.2),
      spike('spur', [[0, 1.6, -2.4], [0, 4.4, -3.6], [0, 6.4, -6.4]], 1.15, 0.26), spike('spur', [[1.6, 1.4, -2.2], [3.2, 3, -3], [4, 4.8, -5]], 0.95, 0.26), spike('spur', [[0.9, -1.8, -2.6], [1.6, -3.2, -3.6], [1.8, -4, -5.6]], 0.9, 0.26),
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'rib') return HOT5(q, 0.2 + t * 0.8);
      if (q.tag === 'spur') return HOT5(q, 0.1 + t * 0.9);
      if (q.tag === 'leaf') return ash(q, 1);
      if (q.tag === 'ball') return slabOf(q, 0.92);
      return scales(q, 40 - q.z, girth(q.x, q.y, 1.5), { len: 1.4, wide: 1.4, lip: 0.35, seed: 15 });
    },
  });
}

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

function skull() {
  const teeth = [[5.2, 4.6, 0.8], [5.1, 6.2, 1.3], [4.9, 7.8, 0.8], [4.6, 9.4, 1.9], [4.2, 11, 0.9], [3.4, 12.6, 1.3], [1.6, 13.6, 0.9]].map(([x, z, l]) => spike('tooth', [[x - 0.6, -1.2, z], [x, -2 - l * 0.4, z + 0.1], [x - 0.25, -2 - l, z]], 0.5 + l * 0.1, 0.18));
  return carveEven({
    K: 1.95, box: [0, 11.4, -6.4, 9.6, -8, 16.4], blend: 1.2, shell: 0.5, core: CORE,
    shapes: [
      loft('hide', 'z', [
        [-3, 0, 0.4, 4.2, 4, 3.4], [0, 0, 0.8, 5.5, 4.8, 3.6], [3.2, 0, 1, 5.9, 4.8, 3], [6.2, 0, 0.6, 5.5, 4, 2.6],
        [9, 0, 0.1, 4.9, 3, 2.3], [11.6, 0, -0.1, 4.5, 2.7, 2.2], [13.4, 0, -0.4, 3.7, 2.3, 2], [14.7, 0, -0.8, 2.2, 1.4, 1.5],
      ]),
      // A brow like an anvil's edge, down over the eye.
      path('brow', [[1.9, 3.5, 10.8], [4.4, 4, 8], [6.2, 5.6, 3.4], [6.4, 6.2, 0.2]], 1, 1.7, { hard: true }),
      ell('hide', [4.8, -0.6, 2.8], [2.1, 2.9, 3.8]), ell('hide', [2.4, 1.6, 12.2], [1.6, 1.4, 1.8]),
      path('hide', [[4.8, -0.8, 5], [4.6, -1, 9.8], [3.2, -0.9, 13.2]], 0.95, 0.8),
      slab('slab', [0, 3.2, 10], [1.3, 0.7, 2.6], 0.4, { rot: [0.14, 0, 0] }), slab('slab', [0, 4.9, 5.4], [1.8, 0.9, 2.4], 0.4, { rot: [0.24, 0, 0] }), slab('slab', [0, 5.6, 0.6], [2.2, 0.9, 2.4], 0.4),
      spike('spur', [[0, 1.6, 12.4], [0, 3.8, 13.4], [0, 6, 12.6]], 1.3, 0.28),
      blade(5.4, -1.6, 3.4, 1.8),
      spike('spur', [[5.2, 0.4, 1.8], [7.6, 0.2, -0.4], [9.2, 0.8, -3.4]], 1.15), spike('spur', [[4.9, -2, 2.2], [6.6, -3.2, 0.4], [7.8, -3.4, -2.6]], 0.95),
      // The frill, burnt back to its ribs.
      ...fan([[[3.8, 3.2, -0.8], [6, 5.8, -3], [7.4, 8, -5.2]], [[4.2, 1.8, -0.8], [7.4, 3.4, -4], [9.8, 5, -6.6]], [[4.2, 0.2, -0.8], [7.6, 0.4, -4], [10.4, 1, -7]], [[4, -1.4, -0.6], [6.8, -2.6, -3], [8.8, -3.4, -5.6]]], 0.68, 0.26, 0.3),
      ell('eye', EYE, [1.3, 1.25, 1.75], { hard: true }),
      ...teeth,
    ],
    paint(q) {
      const { x, y, z } = q;
      const t = q.shape.along?.(x, y, z) ?? 0;
      if (q.tag === 'tooth') return tooth(q, t);
      if (q.tag === 'spur') return HOT5(q, 0.1 + t * 0.9);
      if (q.tag === 'rib') return HOT5(q, 0.08 + t * 0.9);
      if (q.tag === 'leaf') return ash(q, 5);
      if (q.tag === 'blade') return charred(q);
      if (q.tag === 'eye') {
        if (q.d > 0) return 0;
        const off = abs(Math.atan2((z - EYE[2]) / 1.75, (x - EYE[0]) / 1.3) - 0.62);
        return off < 0.16 ? 0x120404 : off < 0.55 ? MAGMA[4] : y > EYE[1] + 0.35 ? MAGMA[2] : MAGMA[3];
      }
      if (hypot((y - EYE[1]) / 1.8, (z - EYE[2]) / 2.4) < 1 && x > 2.8 && q.tag !== 'brow') return q.d > 0 ? 0 : CRUST[0];
      if (q.tag === 'brow') return q.d > 0.15 ? 0 : frac(t * 4.4) > 0.86 ? fire(0.6) : tone(CRUST, 0.42 + q.ny * 0.3 + (h1(floor(t * 4.4), 9) - 0.5) * 0.12);
      if (q.tag === 'slab') return slabOf(q, 0.5);
      // The roof of its mouth, lit from the throat, and its nostrils.
      if (y < -0.9 && q.ny < -0.55 && z > 1.6 && x < 3.8) return q.d > 0 ? 0 : z < 6 ? MAGMA[3] : z < 9 ? MAGMA[1] : tone(EMBER, 0.6 + (frac(z * 0.5) > 0.6 ? 0.2 : 0));
      if (hypot((y - 1.8) / 0.75, (z - 13.3) / 0.95) < 1 && x > 1.3) return q.d > -0.3 ? 0 : MAGMA[2];
      if (y < -0.5 && y > -1.9 && q.nx > 0.4 && z > 3) return q.d > 0.2 ? 0 : tone(HIDE, 0.8 + (frac(z * 0.55) > 0.8 ? -0.24 : 0));
      const s = z > 8.6 ? 1.5 : 1.9;
      return hide(q, 40 - z, girth(x, y, 4.4), { len: s, wide: s, lip: 0.32, lvl: 0.06 - (y / 5) * 0.14, seed: 21, heat: z < 6 ? 0.34 : 0 });
    },
  });
}
/** Broad and under-hung, a bed of coals in it, and what ran out of it set hanging from the chin. */
function jawbone() {
  const teeth = [4.8, 6.4, 8, 9.6].map((z, i) => spike('tooth', [[3.9 - i * 0.12, -0.3, z], [4.1 - i * 0.12, 0.8 + [0.3, 0.8, 0.3, 0.7][i], z + 0.1]], 0.48, 0.15));
  return carveEven({
    K: 1.9, box: [0, 7.6, -7, 4.4, -4.8, 15.4], blend: 1, shell: 0.45, core: CORE,
    shapes: [
      loft('hide', 'z', [[-1.4, 0, -0.4, 4.6, 1, 2.1], [1.8, 0, -0.5, 5.3, 0.9, 2.9], [5, 0, -0.7, 5, 0.8, 2.8], [8.2, 0, -0.7, 4.6, 0.8, 2.6], [11, 0, -0.5, 4.2, 0.9, 2.5], [13, 0, -0.3, 3.4, 0.9, 2.2], [14.2, 0, -0.2, 1.9, 0.8, 1.5]]),
      ell('tongue', [0, 0.3, 5.8], [2.1, 0.8, 5]),
      // Two tusks up out of the lower jaw, outside the lip.
      spike('tusk', [[3.7, -0.6, 11.4], [4.8, 1.2, 12], [4.7, 3.6, 11.4]], 0.98, 0.22),
      spike('spur', [[1.3, -2.4, 12], [1.5, -4.4, 12.2], [1.4, -6.2, 11.4]], 0.95, 0.24), spike('spur', [[3, -2.4, 9.4], [3.4, -4, 9.2], [3.4, -5.4, 8.2]], 0.85, 0.24), spike('spur', [[4, -1.6, 5.6], [4.8, -3.2, 4.8], [5, -4.4, 3.2]], 0.85, 0.24), spike('spur', [[4.4, -1.2, 2.6], [5.8, -2.4, 0.8], [6.6, -3, -2]], 0.9),
      ...teeth,
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'tooth' || q.tag === 'tusk') return tooth(q, t);
      if (q.tag === 'spur') return HOT5(q, 0.1 + t * 0.9);
      if (q.tag === 'tongue') return q.d > 0 ? 0 : q.z < 5 ? MAGMA[3] : q.z < 8 ? MAGMA[1] : tone(EMBER, 0.96 - (q.z - 8) * 0.12);
      if (q.ny > 0.5 && q.y > -0.8 && q.x < 3.8) return q.d > 0 ? 0 : q.z < 6 ? MAGMA[1] : tone(EMBER, 0.4);
      if (q.y > -1.3 && q.nx > 0.4 && q.z > 2) return q.d > 0.2 ? 0 : tone(HIDE, 0.8 + (frac(q.z * 0.55) > 0.8 ? -0.24 : 0));
      if (q.ny < -0.34 && q.x < 3.4) return belly(q, 40 - q.z, 0.8, 1.9);
      return hide(q, 40 - q.z, q.y, { len: 1.7, wide: 1.6, lip: 0.3, lvl: 0.1, seed: 23 });
    },
  });
}
/** Its horns: out of the brow, forward like a bull's and up, with the tine that all the brood have. */
const horns = () => carveEven({
  K: 1.9, box: [0, 14.6, 1.4, 17.6, -5, 9.6], blend: 0.7, shell: 0.45, core: HORN[1],
  shapes: [
    spike('horn', [[3.2, 4.6, 0.6], [6.4, 6.6, -1.4], [9.4, 8.2, -0.8], [11.2, 10.8, 2], [11, 13.8, 4.6], [9.6, 16.6, 5.6]], 2.15, 0.3),
    spike('tine', [[8.6, 7.8, -1.2], [11.4, 8.4, -2.4], [13.4, 10.4, -3.4]], 1.15, 0.26),
  ],
  paint: (q) => HOT9(q, q.shape.along(q.x, q.y, q.z)),
});

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

function bone(L, r0, r1, flesh, guard, spurs, seed, lit = false) {
  const r = max(r0, ...flesh.map((f) => max(...f[1])));
  const form = {
    K: 1.65, box: [-r - 1.4, r + 1.4, -L - r1 - 1, r + 1.2, -r - 3, r + 3], blend: 1.3, shell: 0.6, core: CORE,
    shapes: [path('hide', [[0, 0.2, 0], [0, -L, 0]], r0, r1), ...flesh.map(([c, s]) => ell('hide', c, s)), ...guard.map(([c, s]) => ell('guard', c, s, { hard: true })), ...spurs.map(([at, w]) => spike('spur', at, w, 0.26))],
    paint(q) {
      if (q.tag === 'spur') return HOT5(q, q.shape.along(q.x, q.y, q.z));
      if (q.tag === 'guard') return slabOf(q, 0.72);
      // Hottest where it bends.
      const heat = 0.2 + 0.4 * clamp01(1 - abs(q.y + L) / 2.6) + 0.2 * clamp01(1 - abs(q.y) / 2.4);
      return hide(q, 40 - q.y, girth(q.x, q.z, (r0 + r1) / 2), { len: 2.3, wide: 2.3, lip: 0.45, lvl: 0.04 + (q.y / L) * 0.2, band: 0.14, seed, heat });
    },
  };
  return carveForm(lit ? form : cool(form));
}
function foot(k) {
  const y0 = -FORE.sole / k;
  const toes = [[-2.3, 0.94], [0, 1.06], [2.3, 0.94]].flatMap(([x, l]) => [
    path('toe', [[x * 0.6, 0.2, 0.4], [x * 1.2, 0.6, 2.6 * l], [x * 1.42, -0.2, 4.5 * l]], 1.75, 1.55, { hard: true }),
    path('claw', [[x * 1.42, 0.3, 4.2 * l], [x * 1.52, 1, 6 * l], [x * 1.56, y0 + 0.36, 7.4 * l]], 1.2, 0.26, { hard: true, flat: 0.9 }),
  ]);
  const M = carveForm({
    K: 1.6, box: [-5.8, 5.8, y0, 4, -5.8, 8.6], blend: 1, shell: 0.45, core: CORE,
    shapes: [ell('hide', [0, 0, 0.2], [3.1, 2.2, 3]), ...toes, path('toe', [[0, 0.2, -1.2], [0, -0.1, -2.4]], 1.3, 1.1, { hard: true }), path('claw', [[0, 0.1, -2.2], [0, 0.6, -3.7], [0, y0 + 0.34, -4.7]], 0.95, 0.22, { hard: true })],
    paint(q) {
      if (q.tag === 'claw') return claw(q, q.shape.along(q.x, q.y, q.z) * 0.8);
      // It has stood in it: the soles are still hot.
      if (q.y < y0 + 0.7) return q.d > 0 ? 0 : tone(EMBER, 0.5 + h1(floor(q.x) + floor(q.z) * 9, 3) * 0.5);
      return slabOf(q, 0.62);
    },
  });
  M.res /= k;
  return M;
}

/* ------------------------------------------------------------ the wings ------------------------------------------------------------ */

function wingBone(L, r0, r1, spurs, seed) {
  return carveForm(cool({
    K: 1.7, box: [-r0 - 0.8, L + r1 + 0.8, -2.8, 4.4, -4.6, 4.6], blend: 0.7, shell: 0.45, core: CORE,
    shapes: [path('hide', [[0, 0, 0], [L, 0, 0]], r0, r1), ...spurs.map(([pts, r]) => spike('spur', pts, r, 0.24))],
    paint(q) {
      if (q.tag === 'spur') return HOT5(q, q.shape.along(q.x, q.y, q.z));
      return hide(q, 40 + q.x, girth(q.z, q.y, (r0 + r1) / 2) + 20, { len: 1.9, wide: 1.6, lip: 0.32, lvl: -0.04, seed, heat: 0.4 });
    },
  }));
}
const wingHand = () => carveForm(cool({
  K: 1.7, box: [-3, 5.6, -2.6, 4.6, -3.4, 7.4], blend: 0.7, shell: 0.4, core: CORE,
  shapes: [ell('hide', [0.2, 0, 0], [1.7, 1.45, 1.7]), path('hide', [[0.2, 0, 0], [2.5, 0, -0.7]], 1.15, 0.9), spike('claw', [[0.4, 0.2, 0.7], [1.2, 1.2, 3], [2.9, 0.8, 5.4]], 0.98, 0.2)],
  paint: (q) => (q.tag === 'claw' ? HOT5(q, q.shape.along(q.x, q.y, q.z)) : hide(q, 20 + q.x, girth(q.z, q.y, 1.4) + 20, { len: 1.4, wide: 1.4, lip: 0.3, lvl: 0, seed: 23, heat: 0.6 })),
}));

/** The skin: ash by the bones, dull red further out, a hem that burns and is half gone. */
const SAIL = [0x140708, 0x270a08, 0x400e08, 0x601708, 0x8a270a, 0xb8420e];
const WINGS = {
  ...WING, long: [21.6, 21, 18.6, 15.4], wide: [0.02, 0.56, 1.12, 1.7], shut: [-0.05, 0.12, 0.3, 0.5], thick: (t) => 0.92 - 0.55 * t,
  flank: [4.6, 2.6, -8.4], web: [7.4, 12.4], apron: [8.6, 8.6], torn: 0.62,
  skin({ p, i, j, u, v }) {
    // Holes burnt in it, each with a glowing rim: what is through them is only darker.
    const n = vnoise(i * 0.62 + p * 7, j * 0.62, p, 44);
    if (v > 0.94 || (v > 0.3 && n > 0.74)) return MAGMA[h1(i + j * 5 + p * 13, 48) < 0.4 ? 2 : 1];
    if (v > 0.84) return tone(EMBER, 0.6 + h1(i + j * 7, 4) * 0.4);
    const veined = (i + floor(v * 6)) % 4 === 0;
    if (veined && v > 0.12) return tone(EMBER, 0.5 + v * 0.4);
    return tone(SAIL, 0.06 + v * 0.68 + sin(u * Math.PI) * 0.12 + (h1((i >> 1) + (j >> 1) * 17 + p * 97, 43) - 0.5) * 0.22);
  },
  horn: ({ r, j, f }) => (j > 7 ? tone(EMBER, 0.7) : tone(HORN, min(0.6, 0.16 + j * 0.04 + h1(r * 13 + j * 7 + f, 45) * 0.1 + (f === 0 ? 0.1 : 0)))),
};

/** How big its paws are, beside its mother's, and how far the claws reach before and behind the joint. */
const FEET = { fore: 0.96, hind: 1 };
const CLAWS = [5, 7.9];

export const LAVA_BUDGE = {
  neck: NECK, neckLie: NECK_LIE, neckR: NECK_R, tail: TAIL, tailLie: TAIL_LIE, tailR: Object.assign(TAIL_R, { end: 1.8 }), fore: FORE, hind: HIND, wing: WINGS, jaw: JAW,
  at: { body: [0, 10.4, 0], chest: [0, 3, -1.4], neck: [0, 4.4, 8.6], tail: [0, 3.6, -12.4], fore: [4.9, 0.2, 5.8], hind: [4.7, 3.2, -6.8], wing: [4.2, 6, 3.4] },
  ground: 0, stance: { fore: [5.8, 6.8], hind: [5.8, -8.4] },
  claws: { fore: CLAWS.map((v) => v * FEET.fore), hind: CLAWS.map((v) => v * FEET.hind) },
  skull: 8.8, throat: 5.2, wrist: 2.8, fall: 8.4, gape: 0.8, vents: VENTS,
};

let KIND = null;
/** Its pieces, carved the first time one is needed and shared: { geos: { id: { solid, glow } } }. */
export function lavaBudgeForm() {
  KIND ||= joinForms([], U, [
    ['haunch', haunch], ['chest', chest], ...NECK.map((_, i) => [`neck${i}`, () => neckPart(i), { angle: NECK_LIE[i] }]),
    ['head', skull], ['head', horns], ['jaw', jawbone],
    ...TAIL.map((_, i) => [`tail${i}`, () => tailPart(i), { angle: TAIL_LIE[i] }]), ['blade', torch, { angle: TAIL_LIE[7] }],
    ['upperArm', () => bone(FORE.upper, 3, 2.3, [[[0.2, -1.6, 0.2], [3.2, 3.7, 3.4]]], [[[1.7, -2, 0.4], [1.9, 2.5, 2.2]]], [[[[0, -5.2, -1.4], [0, -4.9, -3.4], [0, -3.8, -5]], 0.95]], 11, true)],
    ['lowerArm', () => bone(FORE.lower, 2.5, 2, [[[0, -1.4, 0.2], [2.6, 2.7, 2.6]]], [[[0, -2.6, 1.7], [1.6, 2.4, 1.2]]], [], 12)],
    ['palm', () => bone(FORE.palm, 2.1, 1.4, [], [[[0, -0.9, 1.4], [1.3, 1.2, 0.8]]], [], 13)],
    ['thigh', () => bone(HIND.upper, 3.6, 2.5, [[[0.2, -2.1, -0.1], [3.6, 4.4, 4.3]]], [[[0, -6.6, 1.8], [2, 1.7, 1.4]], [[2.2, -2.2, 0.4], [1.8, 2.8, 2.6]]], [[[[0, -6.3, 2.6], [0, -5.5, 4.2], [0, -4.1, 5.1]], 0.9]], 14, true)],
    ['shank', () => bone(HIND.lower, 2.5, 1.9, [[[0, -1.5, -0.5], [2.4, 2.9, 2.6]]], [[[0, -3, 1.35], [1.5, 2.5, 1.05]]], [], 15)],
    ['hock', () => bone(HIND.palm, 2, 1.4, [], [[[0, -1.7, 1.3], [1.25, 1.5, 0.8]]], [[[[0, -0.1, -0.9], [0, 0.6, -2.6], [0, 1.9, -3.7]], 0.82]], 16)],
    ['paw', () => foot(FEET.fore)], ['foot', () => foot(FEET.hind)],
    ['wingArm', () => wingBone(WING.arm, 2.1, 1.6, [[[[7, 0.5, -0.5], [7.6, 1.6, -2], [7.9, 3.1, -3.8]], 0.92]], 21)],
    ['wingFore', () => wingBone(WING.fore, 1.6, 1.15, [[[[2.8, 0.5, 0.6], [2.4, 1.6, 1.8], [1.4, 3.1, 2.5]], 0.74], [[[7, 0.4, 0.5], [6.6, 1.4, 1.6], [5.7, 2.7, 2.2]], 0.62]], 22)],
    ['wingHand', wingHand],
  ]);
  return KIND;
}
