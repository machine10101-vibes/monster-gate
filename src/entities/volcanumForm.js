import { GLOW } from './piratePaint.js';
import { carveEven, carveForm, clamp01, ell, joinForms, loft, path, plates, slab, toneAt, vnoise } from './giantForm.js';

/**
 * Volcanum, carved: a mountain that got up. His hide is lava gone cold, broken into plates of basalt, and the cracks
 * between them glow the nearer they come to the furnace in his chest, which burns behind a grate of stone ribs. Crags
 * stand down his back with their tips still hot; a bull's horns, ringed and pale at the points; a mace of rock for a tail.
 *
 * Units are the rig's own (U metres, before the monster's scale). Every joint is carved in a frame of its own: the neck
 * runs up +z, the tail down -z, a limb down -y and a wing out along +x; src/entities/dragonBody.js hangs them together.
 * Left limbs are carved and the right ones are their mirror image.
 */
const U = 0.05;

/** How long each bone is, joint to joint. */
const NECK = [5.6, 5.4, 5, 4.6, 4.4];
const TAIL = [8.4, 8.2, 7.8, 7.4, 6.8, 6.4, 6];
const FORE = { upper: 10.4, lower: 9.6, palm: 4.4, sole: 2.5 };
const HIND = { upper: 10.8, lower: 10.2, palm: 6.6, sole: 2.5 };
const WING = { arm: 15, fore: 21.5 };
/** How each bone of the neck and the tail lies when he stands at rest, from level: a thick neck carried low and forward. */
const NECK_LIE = [-0.52, -0.84, -1, -0.64, -0.16];
const TAIL_LIE = [-0.16, -0.34, -0.42, -0.38, -0.22, 0, 0.2, 0.3];
const NECK_R = [7, 6.4, 5.9, 5.5, 5.2, 5.1];
const TAIL_R = [5.8, 5.1, 4.4, 3.8, 3.2, 2.75, 2.4, 2.2];
/** Where the jaw hangs in the head. */
const JAW = [0, -2.8, 2];

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const BASALT = [0x0c0a0c, 0x151214, 0x1f1a1d, 0x2b2427, 0x393134, 0x4a4042, 0x5f5453, 0x7a6d69];
const GRATE = [0x120c0c, 0x1e1412, 0x2e1d19, 0x412822, 0x57362c, 0x70493a];
const HORN = [0x17110f, 0x2a1d17, 0x463025, 0x6d4c35, 0x9a7350, 0xc6a377, 0xe8d6ae];
const IVORY = [0x54402e, 0x836a4c, 0xb39a74, 0xdac8a2, 0xf2e8cc];
const MAW = [0x1c0706, 0x3a0f0a, 0x5e1c10];
/** Cooling: from black through the last dull red to orange. These are lit from within as his fire says. */
export const EMBER = [0x260906, 0x4a1206, 0x741c06, 0xa02c06, 0xc84208];
/** Molten: these glow whatever the light. */
export const MAGMA = [0xa82006, 0xe8430a, 0xff7d18, 0xffb83e, 0xffeaa0].map((c) => c | GLOW);
const CORE = 0x100b0b;

const { abs, hypot, sin, floor } = Math;
const frac = (v) => v - floor(v);
const h1 = (i, s) => frac(sin(i * 127.1 + s * 311.7) * 43758.5453);
const tone = (ramp, v) => toneAt(ramp, v < 0 ? 0 : v > 0.999 ? 0.999 : v);
const girth = (x, y, r) => Math.atan2(x, y) * r;

/** What shows in a crack, by how hot it is there: 0 stone cold to 1 molten. */
export const fire = (h) => (h < 0.16 ? CORE : h < 0.5 ? tone(EMBER, (h - 0.16) * 2.4) : tone(MAGMA, (h - 0.5) * 2));

const CRUST = plates(4.6, 31);
const FINE = plates(3, 47);
/** Cooled lava: broad plates of basalt, each its own flat tone, domed a little and lit along its edge, `heat` in the cracks. */
function crust(q, heat, { of = CRUST, lip = 0.75, lvl = 0, wide = 0.36 } = {}) {
  const { edge, id } = of(q.x + 40, q.y + 40, q.z + 40);
  if (edge < wide) return q.d > -0.3 ? 0 : fire(heat + (id - 0.5) * 0.24);
  if (q.d > lip * (0.35 + 0.65 * Math.min(1, (edge - wide) / 0.9))) return 0;
  const near = edge < wide + 0.5;
  // The rock beside a hot crack is hot itself.
  if (near && heat > 0.55) return tone(EMBER, 0.06 + (heat - 0.55) * 0.9);
  return tone(BASALT, 0.42 + lvl + q.ny * 0.22 + (id - 0.5) * 0.24 - q.crease * 0.1 + (near ? 0.1 : 0));
}

/** Scutes lapped toward the tail: `s` runs the way they lap and `w` across, `len` by `wide`, `lip` proud at the free edge. */
function scute(q, s, w, { len = 3.4, wide = 3.6, lip = 0.85, lvl = 0, heat = 0, seed = 0 } = {}) {
  let r = floor(s / len);
  let f = s / len - r;
  const side = (n) => w / wide + (n & 1) * 0.5;
  let c = side(r);
  let g = (frac(c) - 0.5) * 2;
  let end = 1 - 0.24 * g * g;
  const under = f > end;
  if (under) {
    r++;
    f = 0;
    c = side(r);
    g = (frac(c) - 0.5) * 2;
    end = 1;
  }
  const seam = (1 - abs(g)) * wide * 0.5 < 0.3;
  const up = f / end;
  if (seam || under) return q.d > (under ? 0 : -0.25) ? 0 : fire(heat + (h1(r * 7 + floor(c) * 13, 8) - 0.5) * 0.2);
  if (q.d > lip * (0.4 + 0.6 * up)) return 0;
  return tone(BASALT, 0.42 + lvl + q.ny * 0.25 + (h1(r * 7 + floor(c) * 13 + seed * 31, 5) - 0.5) * 0.2 - q.crease * 0.16 + (up > 0.78 ? 0.13 : up < 0.18 ? -0.12 : 0));
}

/** Ribs of stone across his throat, breast and belly, and the fire behind them. `s` runs across them, `heat` as in a crack. */
function grate(q, s, heat, { len = 3, gap = 0.3, lip = 0.95 } = {}) {
  const f = frac(s / len);
  if (f < gap) return q.d > -0.2 ? 0 : fire(heat);
  const u = (f - gap) / (1 - gap);
  if (q.d > lip * (0.55 + 0.45 * sin(u * Math.PI))) return 0;
  if (heat > 0.6 && (u < 0.2 || u > 0.86)) return tone(EMBER, 0.1 + (heat - 0.6) * 1.1);
  return tone(GRATE, 0.46 + q.ny * 0.2 + q.nz * 0.12 + (h1(floor(s / len), 3) - 0.5) * 0.14 + (u > 0.7 ? 0.12 : 0) - q.crease * 0.2);
}

/** A crag: basalt at the root, dull red above it, its point still hot. */
function crag(q, t) {
  if (q.d > 0) return 0;
  const face = (abs(q.nx) > 0.6 ? 0.04 : -0.05) + q.ny * 0.1 + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 6) - 0.5) * 0.1;
  return t < 0.5 ? tone(BASALT, 0.36 + t * 0.3 + face) : t < 0.8 ? tone(EMBER, 0.04 + (t - 0.5) * 1.9 + face * 0.6) : MAGMA[t < 0.91 ? 0 : 1];
}
/** Horn: dark and ringed at the root, smooth and pale at the point. */
const hornOf = (rings) => (q, t) => {
  const ring = t < 0.72 && frac(t * rings) < 0.3;
  if (q.d > (ring ? -0.28 : 0.12)) return 0;
  return tone(HORN, 0.1 + t * 0.84 + q.ny * 0.12 - (ring ? 0.16 : 0));
};
/** The lesser spikes down his neck and tail: rock, only just pale at the point. */
const thorn = (q, t) => (q.d > 0 ? 0 : tone(BASALT, 0.3 + t * 0.62 + q.ny * 0.16));
const claw = (q, t) => (q.d > 0 ? 0 : tone(HORN, 0.22 + t * 0.72 + q.ny * 0.1));
const tooth = (q, t) => (q.d > 0 ? 0 : tone(IVORY, 0.3 + t * 0.6 + q.ny * 0.15));
const rock = (q, lvl = 0) => {
  const { edge, id } = FINE(q.x + 40, q.y + 40, q.z + 40);
  if (q.d > (edge < 0.3 ? -0.1 : 0.3)) return 0;
  return tone(BASALT, 0.54 + lvl + q.ny * 0.28 + (id - 0.5) * 0.16 - (edge < 0.3 ? 0.22 : 0));
};

/** A crag standing at (x, y, z), `h` tall, its point trailing `back` to the tail and leaning out by `out`. */
const spire = (x, y, z, h, back, r, out = 0) => path('crag', [[x, y - 1.8, z + 0.6], [x + out * 0.4, y + h * 0.5, z - back * 0.35], [x + out, y + h, z - back]], r, 0.3, { hard: true, flat: 0.66 });
const spike = (tag, pts, r0, r1 = 0.32, o = {}) => path(tag, pts, r0, r1, { hard: true, ...o });
const RING7 = hornOf(7);
const RING5 = hornOf(5);

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** How hot he is at a place on the trunk, by how far it is from the furnace. */
const furnace = (q) => 1.14 - hypot(q.x / 13, (q.y - 3.5) / 11, (q.z - 14) / 17);
function trunk(q, { heat, belly }) {
  const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
  if (q.tag === 'crag') return crag(q, t);
  if (q.tag === 'horn') return RING7(q, t);
  if (q.tag === 'spur') return RING5(q, t);
  if (q.tag === 'rock') return rock(q);
  if (q.tag !== 'limb' && q.x < belly && q.ny < -0.42) return grate(q, 60 - q.z, heat + 0.12);
  return crust(q, heat - 0.1 - q.ny * 0.12);
}

function chest() {
  return carveEven({
    K: 1.85, box: [0, 18.6, -5.4, 27, -15, 23], pivot: [0, 5, -2], blend: 3.6, shell: 0.95, core: CORE,
    shapes: [
      ell('hide', [0, 6.4, 4.6], [8.6, 9, 11]), ell('hide', [0, 7.2, 12], [7.4, 8.8, 7.6]), ell('hide', [0, 6.4, -6.4], [6.8, 6.9, 7.6]),
      path('hide', [[0, 10, 9.4], [0, 14.6, 15.4]], 7.6, 6.8),
      ell('limb', [7.6, 6.6, 7.6], [4.1, 7, 5.8], { rot: [0.25, 0, 0] }), ell('limb', [5.4, 13.2, 4.6], [3.6, 3.6, 6]),
      // Three slabs of rock over each shoulder, one lapping the next, and what grows out of them.
      ell('rock', [10.1, 11.6, 8], [2.9, 3.4, 5], { hard: true }), ell('rock', [11, 7, 9], [2.4, 3, 4.2], { hard: true }), ell('rock', [10.8, 3, 9.6], [2, 2.5, 3.4], { hard: true }),
      spike('horn', [[10.4, 13, 8.6], [13.4, 16.6, 6.6], [15.8, 21.4, 1.6]], 2, 0.34), spike('horn', [[11.6, 8.6, 10.8], [14.4, 10, 9.6], [17, 13, 6]], 1.5),
      spire(0, 14.6, 12, 7, 5, 2.1), spire(0, 15.3, 6.6, 8.6, 6, 2.3), spire(0, 14.8, 1, 8.8, 6.2, 2.3), spire(0, 13.4, -4.6, 8, 5.8, 2.1), spire(0, 12.4, -9.6, 7.2, 5.4, 1.9),
      spire(3.6, 14.4, 9, 3.8, 3, 1.3, 1.4), spire(4, 14.2, 3.4, 4.2, 3.2, 1.35, 1.6), spire(3.8, 12.8, -2, 4, 3.2, 1.3, 1.6), spire(3.4, 11.8, -7.2, 3.6, 3, 1.2, 1.4),
    ],
    paint(q) {
      const heat = furnace(q);
      // The furnace: ribs of stone hooped over his breast, white hot between them low in the middle.
      if (q.tag === 'hide' && q.z > 8 && q.x < 7 && q.nz > 0.18 && q.y < 13.6) {
        const e = hypot(q.x / 7.2, (q.y - 4.6) / 9);
        return grate(q, 40 + q.y - q.x * 0.5, 1.22 - e * 0.72, { len: 3.1, gap: 0.36, lip: 0.95 });
      }
      return trunk(q, { heat, belly: 5.4 });
    },
  });
}

function haunch() {
  return carveEven({
    K: 1.85, box: [0, 13.4, -4, 22, -28, 5], blend: 3.4, shell: 0.95, core: CORE,
    shapes: [
      ell('hide', [0, 6, -3.4], [6.6, 6.8, 7.4]), ell('hide', [0, 6.4, -12.4], [7.2, 7.4, 8.4]), path('hide', [[0, 6.6, -14], [0, 6.5, -23]], 6.8, 5.6),
      ell('limb', [6.2, 6.2, -12.4], [4, 6.6, 6.6]),
      spike('spur', [[8.6, 9.8, -10.6], [11, 11.8, -12.6], [12.4, 13.6, -16.4]], 1.5),
      spire(0, 12.8, -8.6, 7, 5.4, 1.9), spire(0, 13, -13.8, 6.8, 5.2, 1.85), spire(0, 12, -19, 6.2, 4.8, 1.7),
      spire(3.4, 12.2, -11, 3.6, 3, 1.2, 1.4), spire(3, 11.6, -16.4, 3.4, 2.8, 1.1, 1.3),
    ],
    paint: (q) => trunk(q, { heat: furnace(q), belly: 5 }),
  });
}

/* ------------------------------------------------------------ neck and tail ------------------------------------------------------------ */

function neckPart(i) {
  const L = NECK[i];
  const [a, b] = [NECK_R[i], NECK_R[i + 1]];
  return carveEven({
    K: 1.8, box: [0, 10.4, -8.6, 14, -6.4, L + 5.6], blend: 1.8, shell: 0.95, core: CORE,
    shapes: [
      // Rounded ends reach into the joints either side, so the neck bends without opening.
      path('hide', [[0, 0, -0.6], [0, 0, L + 0.4]], a, b, { flat: 0.94 }),
      spire(0, a * 0.92, L * 0.6, 6.2 - i * 0.5, 4.4, 1.7 - i * 0.1),
      spike('spur', [[a * 0.74, a * 0.42, L * 0.5], [a * 1.12, a * 0.66, L * 0.1 - 0.6], [a * 1.4, a * 0.98, -3.4]], 1.15, 0.3),
    ],
    paint(q) {
      const t = q.tag === 'hide' ? 0 : q.shape.along(q.x, q.y, q.z);
      if (q.tag === 'crag') return crag(q, t);
      if (q.tag === 'spur') return thorn(q, t);
      // Past its joints it is drawn in, so that it never covers the fire in the next.
      if (q.z < -0.5 || q.z > L + 0.5) return q.d > -0.6 ? 0 : tone(BASALT, 0.2 + q.ny * 0.2);
      // The flue: his fire goes up the front of the neck, and shows between the ribs of his throat.
      if (q.x < a * 0.66 && q.y < -a * 0.3) return grate(q, 40 * L + L * 0.86 - q.z, 1 - (q.x / a) * 0.72, { len: L, gap: 0.34, lip: 1 });
      return scute(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2, wide: 3.4, heat: 0.3 - (q.y / a) * 0.34, seed: i });
    },
  });
}

function tailPart(i) {
  const L = TAIL[i];
  const [a, b] = [TAIL_R[i], TAIL_R[i + 1]];
  const h = 5.8 - i * 0.44;
  return carveEven({
    K: 1.8, box: [0, a + 5, -a - 1.4, a + h + 1.5, -L - 6, a + 0.8], blend: 1.4, shell: 0.85, core: CORE,
    shapes: [
      path('hide', [[0, 0, 0.6], [0, 0, -L - 0.3]], a, b),
      spire(0, a * 0.92, -L * 0.14, h, 4.2, 1.6 - i * 0.09), spire(0, (a + b) * 0.46, -L * 0.64, h * 0.92, 4, 1.5 - i * 0.09),
      spike('spur', [[a * 0.8, 0.3, -L * 0.3], [a * 1.2, 0.9, -L * 0.58], [a * 1.46, 1.8, -L * 0.95]], 1.1 - i * 0.06, 0.28),
    ],
    paint(q) {
      const t = q.tag === 'hide' ? 0 : q.shape.along(q.x, q.y, q.z);
      if (q.tag === 'crag') return crag(q, t);
      if (q.tag === 'spur') return thorn(q, t);
      if (q.z > 1 || q.z < -L - 1) return q.d > 0 ? 0 : tone(BASALT, 0.28 + q.ny * 0.2);
      if (q.x < a * 0.56 && q.y < -a * 0.45) return grate(q, 40 - q.z, 0.5 - i * 0.04, { len: L / 3, lip: 0.6 });
      return scute(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2, wide: Math.max(2.3, a * 0.72), lip: 0.75, heat: 0.34 - i * 0.03 - (q.y / a) * 0.2, seed: i + 7 });
    },
  });
}

/** What the tail ends in: a boulder on a neck of rock, cracked through with fire, horns standing out of it all round. */
function mace() {
  const z0 = -8.4;
  const spikes = [];
  for (let i = 0; i < 26; i++) {
    const dz = 1 - (2 * (i + 0.5)) / 26;
    const r = Math.sqrt(1 - dz * dz);
    const a = i * 2.39996;
    const d = [Math.cos(a) * r, sin(a) * r, -dz];
    // Half are carved and mirrored; none runs back into the tail.
    if (d[2] > 0.72 || d[0] < 0.18) continue;
    const l = 9.6 + h1(i, 2) * 2;
    spikes.push(spike('horn', [d.map((v, k) => v * 3.6 + (k === 2 ? z0 : 0)), d.map((v, k) => v * l * 0.6 + (k === 2 ? z0 - 0.3 : 0)), d.map((v, k) => v * l + (k === 2 ? z0 - 1.2 : 0))], 1.75, 0.3));
  }
  for (const [y, z] of [[10.6, -9.6], [-9.4, -9.4], [0.6, -20], [7.6, -16.6], [-7, -16.4]]) spikes.push(spike('horn', [[0, y * 0.3, z0 + (z - z0) * 0.3], [0, y, z]], 1.8, 0.3));
  const cracks = plates(3.7, 81);
  return carveEven({
    K: 1.8, box: [0, 12.6, -11, 12, -21, 3.4], blend: 1.2, shell: 0.7, core: CORE,
    shapes: [path('hide', [[0, 0, 0.8], [0, 0, -4]], 2.3, 2.6), ell('ball', [0, 0, z0], [5.4, 5.4, 5.4]), ...spikes],
    paint(q) {
      if (q.tag === 'horn') return RING5(q, clamp01((q.shape.along(q.x, q.y, q.z) - 0.1) / 0.9));
      if (q.tag === 'ball') return crust(q, 0.86, { of: cracks, lip: 0.6 });
      return scute(q, 40 - q.z, girth(q.x, q.y, 2.3), { len: 2.4, wide: 2.3, lip: 0.5, heat: 0.4 });
    },
  });
}

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const EYE = [5.2, 2.9, 11.4];

function skull() {
  const teeth = [8.6, 11, 13.4, 15.9, 18.4, 20.9, 23.4].map((z, i) => spike('tooth', [[4.6 - i * 0.22 - (i > 5 ? 0.5 : 0), -1.9, z], [4.7 - i * 0.24 - (i > 5 ? 0.6 : 0), -3.2 - [0.5, 1.1, 0.4, 1.3, 0.6, 2.7, 0.9][i], z + 0.1]], i === 5 ? 0.92 : 0.66, 0.16));
  return carveEven({
    K: 2.15, box: [0, 13.4, -6.6, 13.4, -11.6, 29], blend: 1.7, shell: 0.65, core: CORE,
    shapes: [
      loft('hide', 'z', [
        [-4, 0, 0.3, 4.8, 4.6, 4.4], [0, 0, 0.8, 6, 5.2, 4.4], [4.5, 0, 1, 6.4, 5.4, 3.7], [9, 0, 0.7, 5.8, 4.6, 3], [13.5, 0, 0.2, 4.9, 3.7, 2.6],
        [18, 0, 0, 4.4, 3.2, 2.5], [22.4, 0, -0.1, 4.2, 3.1, 2.5], [25.4, 0, -0.5, 3.4, 2.6, 2.3], [27.4, 0, -1, 1.9, 1.5, 1.6],
      ]),
      // Brow, cheek, nose and lip: the planes that make the face.
      path('brow', [[2.6, 3.9, 17.4], [5.3, 4.8, 11.8], [7, 6.4, 3.6]], 1.2, 2, { hard: true }),
      ell('hide', [5.5, -0.9, 4.4], [2.3, 3.4, 5.2]), ell('hide', [2.1, 1.9, 23.6], [1.6, 1.4, 2.6]),
      path('hide', [[4.6, -1.5, 9], [4.2, -1.6, 17], [3, -1.5, 25]], 1.1, 0.9),
      slab('ridge', [0, 3.7, 17.6], [1.15, 1, 4.6], 0.5, { rot: [0.07, 0, 0] }), slab('ridge', [0, 5.6, 9.4], [1.5, 1.1, 3.4], 0.5, { rot: [0.24, 0, 0] }),
      spike('horn', [[0, 2.6, 22.6], [0, 6.2, 23.4], [0, 10.6, 20.2]], 1.8, 0.3),
      spike('spur', [[5.8, 0.6, 3.6], [8.8, 0.4, -0.6], [11.2, 2.2, -7]], 1.7), spike('spur', [[5.6, -2.6, 4], [8, -3.8, 0.6], [9.6, -3.8, -4.8]], 1.3), spike('spur', [[6.4, 3.6, 2], [9.4, 5, -2.6], [11.4, 7.8, -8]], 1.5),
      spire(0, 5.8, 3.6, 4.4, 3.8, 1.4), spire(0, 5.2, -0.8, 5.4, 4.2, 1.5), spire(2.4, 5.6, 1, 3, 2.8, 1, 0.9),
      ell('eye', EYE, [1.5, 1.3, 2], { hard: true }),
      ...teeth,
    ],
    paint(q) {
      const { x, y, z } = q;
      const t = q.shape.along?.(x, y, z) ?? 0;
      if (q.tag === 'tooth') return tooth(q, t);
      if (q.tag === 'horn') return RING5(q, t);
      if (q.tag === 'spur') return RING5(q, t);
      if (q.tag === 'crag') return crag(q, t);
      if (q.tag === 'eye') {
        // A slit, burning: white round the pupil, amber out to the lids.
        if (q.d > 0) return 0;
        const off = abs(Math.atan2((z - EYE[2]) / 2, (x - EYE[0]) / 1.5) - 0.62);
        return off < 0.17 ? 0x120404 : off < 0.5 ? MAGMA[4] : y > EYE[1] + 0.4 ? MAGMA[2] : MAGMA[3];
      }
      if (hypot((y - EYE[1]) / 2, (z - EYE[2]) / 2.7) < 1 && x > 3 && q.tag !== 'brow') return q.d > 0 ? 0 : BASALT[0];
      if (q.tag === 'brow') return q.d > 0.2 ? 0 : tone(BASALT, 0.5 + q.ny * 0.3 + (frac(t * 5) > 0.8 ? -0.24 : 0.04));
      if (q.tag === 'ridge') return q.d > 0.2 ? 0 : tone(BASALT, 0.56 + q.ny * 0.25 + (frac(z * 0.36) > 0.78 ? -0.28 : 0));
      // The roof of the mouth, lit from the throat.
      if (y < -1.2 && q.ny < -0.55 && z > 2.6 && x < 4) return q.d > 0 ? 0 : z < 11 && x < 2.2 ? MAGMA[z < 6 ? 3 : 2] : tone(MAW, 0.5 + q.ny * 0.2 + (frac(z * 0.34) > 0.6 ? 0.3 : 0));
      // Nostrils, and the glow in them.
      if (hypot((y - 2) / 0.85, (z - 25) / 1.2) < 1 && x > 1.6) return q.d > -0.3 ? 0 : MAGMA[1];
      // Bare rock at the end of the nose, and scutes growing broader up the skull.
      if (z > 24.2) return q.d > 0.2 ? 0 : tone(BASALT, 0.46 + q.ny * 0.24 + (y > 0 ? 0.04 : -0.06));
      const fine = z > 13 ? 2.8 : 3.4;
      return scute(q, 40 - z, girth(x, y, 5), { len: fine, wide: fine, lip: 0.5, lvl: 0.02, heat: z < 9 && y < 1 ? 0.42 : 0.1 });
    },
  });
}

function jawbone() {
  const teeth = [8.4, 10.8, 13.2, 15.8, 18.4, 21].map((z, i) => spike('tooth', [[3.7 - i * 0.2, -0.3, z], [3.8 - i * 0.22, 1.2 + [0.4, 1, 0.3, 1.1, 0.5, 2.1][i], z + 0.1]], i === 5 ? 0.85 : 0.62, 0.15));
  return carveEven({
    K: 2.2, box: [0, 9.6, -8.6, 4, -6.6, 26.4], blend: 1.4, shell: 0.6, core: CORE,
    shapes: [
      loft('hide', 'z', [[-2, 0, -0.5, 5, 1.3, 2.6], [2.6, 0, -0.6, 5.5, 1.1, 3.6], [8, 0, -0.9, 4.7, 0.9, 3.4], [13, 0, -0.9, 4, 0.8, 2.9], [18, 0, -0.9, 3.5, 0.8, 2.7], [22, 0, -0.8, 2.8, 0.8, 2.4], [24.6, 0, -0.6, 1.4, 0.7, 1.5]]),
      ell('tongue', [0, 0.2, 10], [1.8, 0.8, 7.2]),
      spike('spur', [[0.9, -2.6, 20.6], [1.2, -5, 19.4], [1.1, -7.4, 16]], 1.15), spike('spur', [[2.4, -3, 14], [3, -5, 12.6], [3.2, -6.6, 9.4]], 1), spike('spur', [[4, -1.8, 7.6], [5.2, -3.4, 5], [6, -4.6, 1]], 1.1), spike('spur', [[4.6, -0.8, 2.6], [6.8, -1.6, -1], [8.4, -1.6, -5.4]], 1.2),
      ...teeth,
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'tooth') return tooth(q, t);
      if (q.tag === 'spur') return RING5(q, t);
      // The bed of the fire he spits.
      if (q.tag === 'tongue') return q.d > 0 ? 0 : q.z < 7 ? MAGMA[3] : q.z < 10.5 ? MAGMA[1] : tone(EMBER, 0.9 - (q.z - 10.5) * 0.09);
      if (q.ny > 0.5 && q.y > -0.8 && q.x < 3.6) return q.d > 0 ? 0 : q.z < 6 ? MAGMA[1] : tone(MAW, 0.62 + q.ny * 0.1);
      if (q.ny < -0.34 && q.x < 3) return grate(q, 40 - q.z + q.x * 0.4, 0.62 - q.z * 0.02, { len: 2.6, gap: 0.28, lip: 0.55 });
      return scute(q, 40 - q.z, q.y, { len: 2.6, wide: 2.2, lip: 0.45, lvl: 0.02, heat: 0.12 });
    },
  });
}

/** The left horn of the great pair: out from the brow, back, and up to a hooked point. */
function bullHorn() {
  const RING = hornOf(15);
  return carveForm({
    K: 1.9, box: [0, 19, 1, 25.6, -21.4, 6], pivot: [0, 0, 0], blend: 0.8, shell: 0.3, core: HORN[1],
    shapes: [path('horn', [[3.4, 4.8, 1.8], [8.6, 8, 0], [13, 10.2, -5.4], [15.4, 14.4, -11.8], [15, 19.6, -16.6], [12.6, 24, -19]], 3.2, 0.36, { hard: true })],
    paint: (q) => RING(q, q.shape.along(q.x, q.y, q.z)),
  });
}

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

/** One bone of a leg, hanging down -y: `r0` to `r1` thick, with its muscles, and the rock and horn that stand out of it. */
function bone(L, r0, r1, flesh, guard, spurs, { heat = 0.2, of = FINE } = {}) {
  const r = Math.max(r0, ...flesh.map((f) => Math.max(...f[1])));
  return carveForm({
    K: 1.95, box: [-r - 1.6, r + 1.6, -L - r1 - 1.6, r + 1.6, -r - 5, r + 5.6], blend: 2, shell: 0.75, core: CORE,
    shapes: [path('hide', [[0, 0.3, 0], [0, -L, 0]], r0, r1), ...flesh.map(([c, s]) => ell('hide', c, s)), ...guard.map(([c, s]) => ell('rock', c, s, { hard: true })), ...spurs.map(([at, w]) => spike('spur', at, w, 0.3))],
    paint(q) {
      if (q.tag === 'spur') return RING5(q, q.shape.along(q.x, q.y, q.z));
      if (q.tag === 'rock') return rock(q, 0.02);
      // Hottest where it bends.
      return crust(q, heat + 0.5 * clamp01(1 - abs(q.y + L) / 3.2) + 0.3 * clamp01(1 - abs(q.y) / 3), { of, lip: 0.65, wide: 0.3 });
    },
  });
}
const upperArm = () => bone(FORE.upper, 4.2, 3.1, [[[0.3, -2.8, 0.6], [4.4, 5.6, 5]]], [], [[[[0, -9, -2], [0, -8.4, -5.2], [0, -6.4, -8]], 1.5]], { of: CRUST });
const lowerArm = () => bone(FORE.lower, 3.3, 2.5, [[[0, -2.6, 0.5], [3.3, 4.2, 3.6]]], [[[0, -4.6, 2.5], [2.3, 4.2, 1.7]]], [[[[0, -4, -2.4], [0, -3, -5], [0, -0.8, -7]], 1.2]], { heat: 0.26 });
const palm = () => bone(FORE.palm, 2.6, 2.1, [], [[[0, -1.6, 1.9], [1.9, 2.2, 1.1]]], [], { heat: 0.3 });
const thigh = () => bone(HIND.upper, 5, 3.3, [[[0.3, -3.6, -0.2], [4.8, 7, 6.4]]], [[[0, -10.4, 2.4], [2.9, 2.6, 2.1]]], [[[[0, -9.8, 3.6], [0, -8.4, 6.4], [0, -5.8, 7.8]], 1.4]], { of: CRUST });
const shank = () => bone(HIND.lower, 3.4, 2.3, [[[0, -2.8, -0.9], [3.1, 4.6, 3.6]]], [[[0, -5.4, 1.9], [2.1, 4.2, 1.5]]], [], { heat: 0.26 });
const hock = () => bone(HIND.palm, 2.5, 2, [], [[[0, -3.2, 1.7], [1.8, 2.8, 1.1]]], [[[[0, -0.2, -1.4], [0, 1, -4.2], [0, 3.4, -6]], 1.3]], { heat: 0.3 });

/** A foot on its joint, `k` big: three broad toes and one behind, hooked claws whose points touch down. */
const CLAWS = [6.6, 9.6];
function foot(k) {
  const y0 = -FORE.sole / k;
  const toes = [[-2.1, 0.94], [0, 1.06], [2.1, 0.94]].flatMap(([x, l]) => [
    path('toe', [[x * 0.6, 0.2, 0.4], [x * 1.2, 0.5, 2.8 * l], [x * 1.46, -0.35, 5 * l]], 1.6, 1.25, { hard: true }),
    path('claw', [[x * 1.46, 0.2, 4.8 * l], [x * 1.62, 0.9, 7.2 * l], [x * 1.72, y0 + 0.3, 9.1 * l]], 1.08, 0.2, { hard: true, flat: 0.86 }),
  ]);
  const M = carveForm({
    K: 2.3, box: [-5.6, 5.6, y0, 4, -7.4, 10.6], blend: 1, shell: 0.45, core: CORE,
    shapes: [ell('hide', [0, 0, 0.2], [2.7, 2, 2.8]), ...toes, path('toe', [[0, 0.2, -1.2], [0, -0.1, -3]], 1.3, 1, { hard: true }), path('claw', [[0, 0.1, -2.8], [0, 0.7, -4.8], [0, y0 + 0.3, -6.3]], 0.9, 0.18, { hard: true })],
    paint(q) {
      if (q.tag === 'claw') return claw(q, q.shape.along(q.x, q.y, q.z));
      return scute(q, 20 + q.z, q.x + 20.9, { len: 1.9, wide: 1.9, lip: 0.42, lvl: 0.03, heat: 0.36, seed: 17 });
    },
  });
  M.res /= k;
  return M;
}
const FEET = { fore: 1.3, hind: 1.42 };

/* ------------------------------------------------------------ the wings ------------------------------------------------------------ */

function wingBone(L, r0, r1, spurs, seed) {
  return carveForm({
    K: 1.95, box: [-r0 - 1, L + r1 + 1, -4, 7, -8, 7], blend: 1, shell: 0.6, core: CORE,
    shapes: [path('hide', [[0, 0, 0], [L, 0, 0]], r0, r1), ...spurs.map(([pts, r]) => spike('spur', pts, r, 0.3))],
    paint(q) {
      if (q.tag === 'spur') return RING5(q, q.shape.along(q.x, q.y, q.z));
      // A vein of fire runs down the front of the bone.
      if (q.nz > 0.8 && q.ny > -0.3 && q.ny < 0.5 && q.x > 0 && q.x < L) return q.d > -0.1 ? 0 : MAGMA[1 + floor(h1(floor(q.x * 0.5), seed) * 2.4)];
      return scute(q, 40 + q.x, girth(q.z, q.y, (r0 + r1) / 2) + 20, { len: 3.2, wide: 2.6, lip: 0.55, lvl: 0.03, heat: 0.2, seed });
    },
  });
}
const wingArm = () => wingBone(WING.arm, 3.1, 2.3, [[[[13.4, 0.8, -0.8], [14.6, 2.6, -3.4], [15, 5.2, -6.8]], 1.4]], 21);
const wingFore = () => wingBone(WING.fore, 2.35, 1.75, [[[[4.6, 0.8, 1], [4, 2.8, 3], [2.4, 5.4, 4]], 1.05], [[[11.4, 0.7, 0.9], [10.8, 2.5, 2.7], [9.2, 4.8, 3.6]], 0.95], [[[17.4, 0.6, 0.8], [16.9, 2.1, 2.4], [15.4, 4, 3.2]], 0.85]], 22);
function wingHand() {
  return carveForm({
    K: 1.95, box: [-5, 9, -3.6, 8, -5, 13], blend: 1, shell: 0.5, core: CORE,
    shapes: [
      ell('hide', [0.4, 0, 0], [2.6, 2.2, 2.6]), path('hide', [[0.4, 0, 0], [4.4, 0, -1.2]], 1.75, 1.3),
      spike('claw', [[0.6, 0.3, 1.2], [2, 2, 5.4], [5, 1.4, 10]], 1.35, 0.22), spike('spur', [[-0.8, 1, 0.2], [-1.8, 3.4, 0.4], [-3.8, 6.4, 0]], 1.2),
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'claw') return claw(q, t);
      if (q.tag === 'spur') return RING5(q, t);
      return crust(q, 0.8, { of: FINE, lip: 0.45, wide: 0.3 });
    },
  });
}

/** The skin: violet, near black along the bones, and at its hem still burning. */
const SAIL = [0x12071f, 0x1f0b36, 0x30104f, 0x45186c, 0x5a2288];
const HEM = [0x3c1030, 0x5c1626, 0x82200f, MAGMA[0], MAGMA[1], MAGMA[2]];
const WINGS = {
  ...WING, long: [45, 43.4, 38.4, 31.6], wide: [0.02, 0.54, 1.08, 1.66], shut: [-0.05, 0.01, 0.07, 0.13], thick: (t) => 1.4 - 0.9 * t,
  flank: [6.4, 4.4, -14.5], web: [10, 20], apron: [15, 15], torn: 0.5,
  skin({ p, i, j, u, v }) {
    // The fire licks up between the bones in tongues.
    const lick = 0.5 + 0.5 * sin(i * 2.1 + p * 1.7) * sin(i * 0.9 + p * 4.1);
    const burn = (v - 0.76 + lick * 0.1 + (h1(i + j * 31 + p * 71, 46) - 0.5) * 0.07) / 0.25;
    if (burn > 0) return tone(HEM, burn);
    const lvl = 0.08 + 0.55 * sin(u * Math.PI) * (0.4 + 0.6 * v) + (h1((i >> 1) + (j >> 1) * 17 + p * 97, 43) - 0.5) * 0.36 + (h1(i + j * 23 + p * 61, 44) - 0.5) * 0.22;
    return tone(SAIL, lvl);
  },
  horn: ({ r, j, f }) => (j > 6 ? HEM[Math.min(4, j - 6 + (f === 0 ? 1 : 0))] : tone(BASALT, 0.22 + h1(r * 13 + j * 7 + f, 45) * 0.26 + (f === 0 ? 0.14 : 0))),
};

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

/** His skeleton, as src/entities/dragonBody.js hangs it and src/entities/dragonMoves.js moves it. */
export const VOLCANUM = {
  neck: NECK, neckLie: NECK_LIE, neckR: NECK_R, tail: TAIL, tailLie: TAIL_LIE, tailR: Object.assign(TAIL_R, { end: 9 }), fore: FORE, hind: HIND, wing: WINGS, jaw: JAW,
  at: { body: [0, 9.6, 0], chest: [0, 5, -2], neck: [0, 9.4, 16], tail: [0, 6.5, -22], fore: [7.4, 0.6, 9.6], hind: [6.4, 5.8, -12.6], wing: [6, 10.4, 7] },
  // He stands a metre under his root at scale 2.7.
  ground: 1 / (2.7 * U), stance: { fore: [9, 9.6], hind: [8.3, -11.8] },
  claws: { fore: CLAWS.map((v) => v * FEET.fore), hind: CLAWS.map((v) => v * FEET.hind) },
  skull: 11, throat: 6.6, wrist: 5, fall: 13.6, gape: 0.74,
};

let KIND = null;
/** The dragon's pieces, carved the first time one is needed and shared by all of them: `geos[id]` = { solid, glow }. */
export function volcanumForm() {
  KIND ||= joinForms([], U, [
    ['haunch', haunch], ['chest', chest],
    ...NECK.map((_, i) => [`neck${i}`, () => neckPart(i), { angle: NECK_LIE[i] }]),
    ['head', skull], ['head', bullHorn, { twin: 'head' }], ['jaw', jawbone],
    ...TAIL.map((_, i) => [`tail${i}`, () => tailPart(i), { angle: TAIL_LIE[i] }]), ['blade', mace, { angle: TAIL_LIE[7] }],
    ['upperArm', upperArm], ['lowerArm', lowerArm], ['palm', palm], ['paw', () => foot(FEET.fore)],
    ['thigh', thigh], ['shank', shank], ['hock', hock], ['foot', () => foot(FEET.hind)],
    ['wingArm', wingArm], ['wingFore', wingFore], ['wingHand', wingHand],
  ]);
  return KIND;
}
