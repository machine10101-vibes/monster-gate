import { GLOW } from './piratePaint.js';
import { carveEven, carveForm, clamp01, ell, joinForms, lock, loft, path, slab, toneAt, vnoise, web } from './giantForm.js';

/**
 * The Giant Budge Dragon, carved: the mother of the nest, so old that the forest has settled on her. A barrel of a body
 * on short thick legs, a broad blunt head under a stag's crown, scales the green of deep woods with the sap showing
 * bright in them, and over her shoulders a mantle of moss with ferns and toadstools rooted in it. Leaves of bone stand
 * down her back, some long since broken; her wings are the red of autumn, and so is the leaf at the end of her tail.
 *
 * Units are the rig's own (U metres, before the monster's scale). Every joint is carved in a frame of its own: the neck
 * runs up +z, the tail down -z, a limb down -y and a wing out along +x; src/entities/dragonBody.js hangs them together.
 * Left limbs are carved and the right ones are their mirror image.
 */
const U = 0.05;

/** How long each bone is, joint to joint. */
const NECK = [4.6, 4.4, 4.2, 4, 3.8];
const TAIL = [7.6, 7.4, 7, 6.6, 6, 5.4, 5];
const FORE = { upper: 9.8, lower: 9, palm: 3.8, sole: 2.3 };
const HIND = { upper: 11, lower: 10.2, palm: 5.4, sole: 2.3 };
const WING = { arm: 11.6, fore: 15.6 };
/** How each bone of the neck and the tail lies when she stands at rest, from level: a short thick neck, a heavy tail. */
const NECK_LIE = [-0.44, -0.74, -0.88, -0.52, -0.1];
const TAIL_LIE = [-0.2, -0.36, -0.42, -0.34, -0.16, 0.04, 0.2, 0.3];
const NECK_R = [7.3, 6.8, 6.3, 5.9, 5.6, 5.4];
const TAIL_R = [6.2, 5.4, 4.6, 3.9, 3.3, 2.7, 2.2, 1.8];
/** Where the jaw hangs in the head. */
const JAW = [0, -2.6, 1.6];

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const HIDE = [0x08241f, 0x0d3527, 0x144a30, 0x1e6540, 0x2f824a, 0x4b9f50, 0x74b85a, 0xa6d06c];
const HORN = [0x2a1a10, 0x4a2d18, 0x6e4a26, 0x98703c, 0xc09a5c, 0xe2c88e, 0xfff0cc];
const PLATE = [0x5e4022, 0x86602f, 0xb08444, 0xd2a75c, 0xe8c888, 0xf6e2ae];
const MOSS = [0x24401a, 0x35581f, 0x4c7a2a, 0x6a9434, 0x8db448, 0xb4d062];
const MAW = [0x3a0f16, 0x64202a, 0x94343c, 0xc2545a];
const TEETH = [0x8a6c3e, 0xc8ac72, 0xecd8a8, 0xfff8e4];
const LEAF = [0x3a1526, 0x5a1c2c, 0x7e2a34, 0xa8433a, 0xc8603a, 0xdc7f3c];
const CAP = [0x6a1a18, 0x96261e, 0xc23c28, 0xe05a34];
const STEM = [0x9a8a68, 0xcabb92, 0xeee2be];
const RIM = 0xffc864;
/** The sap in her: these glow whatever the light. */
const SAP = [0x3aa82c, 0x6fe03c, 0xb4ff6a, 0xe6ffb0].map((c) => c | GLOW);
const IRIS = [0x4f9a10, 0x7ec41a, 0xc4f22c, 0xf0ff8a].map((c) => c | GLOW);
const CORE = 0x0a2018;

const { abs, hypot, sin, cos, floor, min, max } = Math;
const frac = (v) => v - floor(v);
const h1 = (i, s) => frac(sin(i * 127.1 + s * 311.7) * 43758.5453);
const tone = (ramp, v) => toneAt(ramp, v < 0 ? 0 : v > 0.999 ? 0.999 : v);
const girth = (x, y, r) => Math.atan2(x, y) * r;

/**
 * Scales lapped toward the tail: `s` runs the way they lap and `w` across, `len` by `wide`, round at the free edge and
 * `lip` proud there. `lvl` lightens them, `band` darkens every so many rows across her back.
 */
function scales(q, s, w, { len = 3, wide = 3, lip = 0.7, lvl = 0, seed = 0, band = 0 } = {}) {
  let r = floor(s / len);
  let f = s / len - r;
  const side = (n) => w / wide + (n & 1) * 0.5;
  let c = side(r);
  let g = (frac(c) - 0.5) * 2;
  // The free edge is a half round: past it the next row shows, in its shadow.
  let end = 1 - 0.46 * g * g;
  const under = f > end;
  if (under) {
    r++;
    f = 0;
    c = side(r);
    g = (frac(c) - 0.5) * 2;
    end = 1;
  }
  const up = f / end;
  if (q.d > (under ? 0 : lip * (0.3 + 0.7 * up))) return 0;
  const id = r * 7 + floor(c) * 13 + seed * 31;
  const dark = band ? band * (0.5 + 0.5 * sin(r * 1.15 + seed)) ** 2 : 0;
  return tone(HIDE, 0.5 + lvl - dark + q.ny * 0.16 + (h1(id, 5) - 0.5) * 0.2 - q.crease * 0.2 + (under ? -0.22 : up > 0.72 ? 0.13 : up < 0.2 ? -0.08 : 0));
}

/** The broad plates down her throat and belly, one lapped on the next. `s` runs across them. */
function ladder(q, s, { len = 3, lip = 0.7 } = {}) {
  const f = frac(s / len);
  if (q.d > (f < 0.14 ? -0.15 : lip * (0.45 + 0.55 * f))) return 0;
  if (f < 0.14) return PLATE[0];
  return tone(PLATE, 0.5 + q.ny * 0.16 + q.nz * 0.12 + (h1(floor(s / len), 3) - 0.5) * 0.14 + (f > 0.76 ? 0.18 : 0) - q.crease * 0.2);
}

/** Moss, thick where it lies level and thin at its edge, `deep` at most. 0 where there is none: then the hide shows. */
function moss(q, much, { deep = 1.2, seed = 0 } = {}) {
  const n = vnoise(q.x * 0.21 + 9, q.y * 0.21, q.z * 0.21, 60 + seed) * 0.62 + vnoise(q.x * 0.6 + 3, q.y * 0.6, q.z * 0.6, 61 + seed) * 0.38;
  const on = much + q.ny * 0.34 - 0.34 - n;
  if (on < 0) return -1;
  if (q.d > deep * min(1, 0.24 + on * 3.4)) return 0;
  const i = h1(floor(q.x / 1.1) + floor(q.y / 1.1) * 17 + floor(q.z / 1.1) * 71, 62);
  return tone(MOSS, 0.2 + min(0.3, on * 1.3) + q.ny * 0.16 + (i - 0.5) * 0.42);
}

/** Where the sap runs under her scales: long lines that wander, about a finger wide. */
const vein = (q, seed = 0) => abs(vnoise(q.x * 0.17 + 5, q.y * 0.13, q.z * 0.13, 70 + seed) - 0.5) * 2;
/** Bare skin with the sap in it, or -1 where none runs. */
function sap(q, wide = 0.055, seed = 0) {
  const v = vein(q, seed);
  if (v > wide * 1.9) return -1;
  if (v > wide) return q.d > 0.1 ? 0 : HIDE[1];
  return q.d > 0 ? 0 : SAP[v < wide * 0.5 ? 2 : 1];
}

/** Horn, ringed at the root and pale at the point. */
const hornOf = (rings, from = 0.06) => (q, t) => {
  const ring = t < 0.74 && frac(t * rings) < 0.26;
  if (q.d > (ring ? -0.22 : 0.12)) return 0;
  return tone(HORN, from + t * 0.9 + q.ny * 0.1 - (ring ? 0.14 : 0));
};
const RING5 = hornOf(5);
const RING9 = hornOf(9);
const claw = (q, t) => (q.d > 0 ? 0 : tone(HORN, 0.3 + t * 0.66 + q.ny * 0.1));
const tooth = (q, t) => (q.d > 0 ? 0 : tone(TEETH, 0.3 + t * 0.6 + q.ny * 0.15));
const spike = (tag, pts, r0, r1 = 0.32, o = {}) => path(tag, pts, r0, r1, { hard: true, ...o });

/** A leaf of bone standing on her back at (y, z), `h` tall and leaning `back`; `snap` is how much of it is left. */
function blade(y, z, h, back, snap = 1) {
  const w = 0.42 + h * 0.05;
  const s = loft('blade', 'y', [
    [y - 2, 0, z, 0.95 + w, h * 0.2, h * 0.22], [y + h * 0.12, 0, z - back * 0.1, 0.8 + w, h * 0.3, h * 0.32], [y + h * 0.42, 0, z - back * 0.42, 0.45 + w, h * 0.3, h * 0.36],
    [y + h * 0.74, 0, z - back * 0.8, w * 0.9, h * 0.15, h * 0.2], [y + h, 0, z - back * 1.12, 0.3, 0.3, 0.35],
  ], { hard: true });
  return { ...s, y, h, z, back, top: y + h * snap };
}
/** The blade's face: brown in the root and cream at the tip, with a midrib and veins running up from it like a leaf's. */
function bladeOf(q) {
  const { y, h, z, back, top, h: tall } = q.shape;
  if (top < y + h && q.y > top + (vnoise(0, q.y * 0.4, q.z * 1.1, 14) - 0.5) * tall * 0.34) return 0;
  const t = clamp01((q.y - y) / h);
  const off = q.z - z + back * t * 1.1;
  const rib = abs(off) < 0.42;
  const veined = frac((q.y - abs(off) * 0.8) / 1.7) < 0.28;
  if (q.d > (rib ? 0.25 : veined ? -0.2 : 0)) return 0;
  return tone(HORN, 0.24 + t * 0.62 + (rib ? 0.1 : veined ? -0.14 : 0) + (h1(floor(q.y * 0.6), 15) - 0.5) * 0.08);
}

/* ------------------------------------------------------------ what grows on her ------------------------------------------------------------ */

/** A frond of fern from `p`, reaching `len` out toward `way` (radians from ahead, to the left) and arching `rise` high. */
function frond(p, way, len, rise, wide = 1.7) {
  const [sx, cz] = [sin(way), cos(way)];
  return {
    tag: 'fern', hard: true,
    d(x, y, z) {
      const [dx, dz] = [x - p[0], z - p[2]];
      const u = dx * sx + dz * cz;
      const v = dx * cz - dz * sx;
      const t = u / len;
      const arc = p[1] + rise * (2.6 * t - 2.1 * t * t);
      const leaf = wide * Math.sqrt(max(0, sin(min(1, 0.1 + t * 0.9) * Math.PI))) * (frac(t * 7 - abs(v) * 0.22) < 0.34 && abs(v) > 0.35 ? 0.3 : 1);
      return max(abs(y - arc - abs(v) * 0.16) * 0.8 - 0.36, abs(v) - leaf, -u, u - len);
    },
    along: (x, y, z) => ((x - p[0]) * sx + (z - p[2]) * cz) / len,
  };
}
/** A toadstool at `p`, `h` tall, its cap `r` across. */
const toadstool = (p, h, r) => [path('stem', [[p[0], p[1] - 1, p[2]], [p[0], p[1] + h, p[2]]], r * 0.34, r * 0.26, { hard: true }), { ...ell('cap', [p[0], p[1] + h + r * 0.1, p[2]], [r, r * 0.72, r], { hard: true }), at: [p[0], p[1] + h, p[2]], r }];
function growth(q) {
  const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
  if (q.tag === 'fern') return q.d > 0 ? 0 : tone(MOSS, 0.34 + t * 0.5 + (frac(t * 7) < 0.5 ? 0.06 : -0.1));
  if (q.tag === 'lock') return q.d > 0.1 ? 0 : tone(MOSS, 0.12 + t * 0.62 + (h1(floor(q.x * 0.9) + floor(q.z * 0.9) * 13, 63) - 0.5) * 0.3);
  if (q.tag === 'stem') return q.d > 0 ? 0 : tone(STEM, 0.4 + t * 0.4 + q.nx * 0.15);
  if (q.tag === 'cap') {
    const { at, r } = q.shape;
    if (q.d > 0 || q.y < at[1] - r * 0.16) return 0;
    if (q.ny < -0.25) return STEM[1];
    // Pale spots, and at night they are what is seen of her first.
    const spot = vnoise(q.x * 1.25 + at[0], q.y * 1.1, q.z * 1.25 + at[2], 16) > 0.68;
    return spot ? SAP[3] : tone(CAP, 0.4 + q.ny * 0.4);
  }
  return q.tag === 'moss' ? moss(q, 2) : 0;
}
const mound = (c, r) => ell('moss', c, r);

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

function trunk(q, { belly = -0.4, wide = 6 } = {}) {
  const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
  if (q.tag === 'blade') return bladeOf(q);
  if (q.tag === 'spur') return RING5(q, t);
  const y = q.y - 6;
  if (q.x < wide && q.ny < belly && q.tag !== 'limb') return ladder(q, 60 - q.z, { len: 3.2 });
  if (q.y > 9.6) {
    const m = moss(q, 0.62 + clamp01((q.y - 10) / 5) * 0.34);
    if (m >= 0) return m;
  }
  if (q.y > 2 && q.y < 12.5) {
    const s = sap(q, q.tag === 'limb' ? 0.056 : 0.042);
    if (s >= 0) return s;
  }
  // Dark along the back, paler down her sides.
  return scales(q, 60 - q.z, girth(q.x, y, 8), { len: 3.5, wide: 3.7, lip: 0.85, lvl: 0.12 - clamp01((q.y + 1) / 15) * 0.2, band: 0.2, seed: q.tag === 'limb' ? 3 : 0 });
}

function chest() {
  return carveEven({
    K: 1.8, box: [0, 15, -6.4, 23.6, -14.4, 20.6], pivot: [0, 5, -2], blend: 3.6, shell: 1.2, core: CORE,
    shapes: [
      ell('hide', [0, 5.8, 4.2], [8.6, 9, 10.4]), ell('hide', [0, 6.6, 10.6], [7.6, 8.4, 7]), ell('hide', [0, 4.6, -4.4], [8.6, 8.4, 8.6]),
      path('hide', [[0, 9, 7.6], [0, 13, 12.6]], 7.7, 7.2),
      ell('limb', [7.4, 6, 6.8], [4, 6.8, 5.4], { rot: [0.22, 0, 0] }), ell('limb', [5.2, 12.2, 3.6], [3.6, 3.6, 5.8]),
      spike('spur', [[9.6, 9.8, 7.8], [12.2, 12, 5.8], [13.8, 15.2, 2]], 1.5, 0.3),
      blade(14, 10.6, 6.4, 3.2), blade(14.4, 5.2, 8, 3.8), blade(14, -0.8, 8.8, 4.2, 0.62), blade(12.6, -6.8, 8.6, 4.2),
    ],
    paint(q) {
      // The plates of her breast run round her under the throat.
      if (q.tag === 'hide' && q.z > 9 && q.nz > 0.24 && q.x < 6.4 - clamp01((q.y - 6) / 8) * 1.4 && q.y < 14) return ladder(q, 60 + q.y - q.x * 0.24, { len: 3.2, lip: 0.85 });
      return trunk(q);
    },
  });
}

/** The garden on her shoulders. It is not the same on both sides. */
function garden() {
  return carveForm({
    K: 1.75, box: [-13.4, 13.4, 6, 23.6, -14, 14.6], pivot: [0, 5, -2], blend: 1.4, shell: 0.3, core: MOSS[0],
    shapes: [
      mound([5.6, 14.6, 5.6], [4, 1.9, 4.6]), mound([-5.8, 14.8, 2.4], [4.2, 2, 5]), mound([5.2, 13.2, -5], [3.8, 1.8, 4.4]), mound([-5, 12.8, -7.4], [3.4, 1.7, 3.8]), mound([-3.6, 15.4, 8.6], [2.8, 1.5, 3]),
      frond([5.4, 15.6, 6.4], 1.2, 7, 4.6), frond([5.6, 15.6, 5.4], 1.9, 6.6, 4.2), frond([5, 15.8, 6.8], 0.4, 5.6, 4.4, 1.5), frond([5.6, 15.4, 4.4], 2.6, 6.4, 3.6),
      frond([-6, 15.6, 0.6], -1.3, 7.2, 4.4), frond([-5.6, 15.6, -0.4], -2.1, 6.8, 4), frond([-6, 15.8, 1.6], -0.5, 5.8, 4.4, 1.5),
      frond([4.6, 14, -6.6], 1.8, 5.6, 3.6, 1.5), frond([-4.6, 13.6, -9], -2, 5.4, 3.4, 1.5),
      ...toadstool([-5.4, 16.2, 5.2], 3, 2.8), ...toadstool([-8.4, 15, 4], 1.8, 1.8), ...toadstool([-3.8, 16.4, 8.4], 1.6, 1.5),
      ...toadstool([7, 15.4, 8.2], 2.6, 2.3), ...toadstool([9, 14.4, 6.4], 1.4, 1.5), ...toadstool([6.4, 14.2, -4.6], 2.2, 2), ...toadstool([4.4, 14.6, -2.8], 1.3, 1.3),
      // It hangs down her sides in ropes.
      ...[[9.6, 11.4, 3.4, 5], [10, 10.6, 0.6, 4], [9.4, 10.8, -4.4, 4.6], [8.8, 10.2, -8, 3.6]].map(([x, y, z, l]) => lock([x, y + 1, z], l, 0.85, 0.6, 0)),
      ...[[9.8, 11, 2, 4.2], [9.9, 11, -1.4, 5.4], [9, 10.4, -5.8, 3.8], [8.6, 10, -9, 4.4]].map(([x, y, z, l]) => lock([-x, y + 1, z], l, 0.85, -0.6, 0)),
    ],
    paint: growth,
  });
}

function haunch() {
  return carveEven({
    K: 1.8, box: [0, 13, -4.6, 21.4, -26, 6], blend: 3.4, shell: 1.2, core: CORE,
    shapes: [
      ell('hide', [0, 5, -2.6], [8.2, 8, 7.8]), ell('hide', [0, 6, -11], [7.8, 7.8, 8.2]), path('hide', [[0, 6.3, -12], [0, 6.2, -20.4]], 7, 6),
      ell('limb', [6.6, 6, -11], [4.4, 7, 6.8]),
      blade(13.2, -8.8, 7.4, 3.8), blade(13, -14.2, 6.6, 3.6, 0.7), blade(12, -19, 5.8, 3.2),
    ],
    paint: (q) => trunk(q, { wide: 5.6 }),
  });
}

/* ------------------------------------------------------------ neck and tail ------------------------------------------------------------ */

function neckPart(i) {
  const L = NECK[i];
  const [a, b] = [NECK_R[i], NECK_R[i + 1]];
  return carveEven({
    K: 1.75, box: [0, 10.4, -9, 14, -7, L + 6], blend: 1.8, shell: 1, core: CORE,
    shapes: [
      // Rounded ends reach into the joints either side, so the neck bends without opening.
      path('hide', [[0, 0, -0.6], [0, 0, L + 0.4]], a, b, { flat: 0.96 }),
      blade(a * 0.92, L * 0.55, 5 - i * 0.42, 2.6 - i * 0.2, i === 2 ? 0.62 : 1),
      ...(i % 2 ? [] : [spike('spur', [[a * 0.78, a * 0.3, L * 0.5], [a * 1.14, a * 0.5, 0], [a * 1.36, a * 0.84, -3]], 1.1, 0.28)]),
      // Moss hangs from her neck in a ragged mane.
      ...[0.2, 0.75].map((k, j) => lock([a * 0.86, -a * 0.2 - j, L * k], 3.6 + h1(i * 2 + j, 64) * 2.6, 0.75, 0.5, -0.4)),
    ],
    paint(q) {
      const t = q.tag === 'hide' ? 0 : q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'blade') return bladeOf(q);
      if (q.tag === 'spur') return RING5(q, t);
      if (q.tag === 'lock') return growth(q);
      if (q.z < -0.6 || q.z > L + 0.6) return q.d > -0.4 ? 0 : HIDE[1];
      if (q.x < a * 0.66 && q.y < -a * 0.3) return ladder(q, 40 * L + L * 0.86 - q.z, { len: L / 2 + 0.6, lip: 0.85 });
      if (q.y > a * 0.4) {
        const m = moss(q, 0.86 - i * 0.05, { seed: i, deep: 0.95 });
        if (m >= 0) return m;
      }
      return scales(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2 + 0.4, wide: 3.2, lvl: 0.06 - (q.y / a) * 0.1, band: 0.12, seed: i });
    },
  });
}

function tailPart(i) {
  const L = TAIL[i];
  const [a, b] = [TAIL_R[i], TAIL_R[i + 1]];
  const h = 5.4 - i * 0.46;
  return carveEven({
    K: 1.85, box: [0, a + 3.4, -a - 1.4, a + h + 1.4, -L - 6, a + 0.8], blend: 1.4, shell: 0.95, core: CORE,
    shapes: [
      path('hide', [[0, 0, 0.6], [0, 0, -L - 0.3]], a, b),
      blade(a * 0.9, -L * 0.24, h, 2.7 - i * 0.2, i === 1 ? 0.6 : 1), blade((a + b) * 0.45, -L * 0.74, h * 0.9, 2.5 - i * 0.2, i === 3 ? 0.62 : 1),
      ...(i > 3 ? [spike('spur', [[a * 0.8, 0.2, -L * 0.3], [a * 1.3, 0.6, -L * 0.6], [a * 1.7, 1.2, -L * 0.98]], 0.85, 0.26)] : []),
    ],
    paint(q) {
      const t = q.tag === 'hide' ? 0 : q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'blade') return bladeOf(q);
      if (q.tag === 'spur') return RING5(q, t);
      if (q.z > 1 || q.z < -L - 1) return q.d > 0 ? 0 : HIDE[1];
      if (q.x < a * 0.6 && q.y < -a * 0.42) return ladder(q, 40 - q.z, { len: L / 3, lip: 0.6 });
      if (i < 3 && q.y > a * 0.3) {
        const m = moss(q, 0.78 - i * 0.12, { seed: i + 9, deep: 0.9 });
        if (m >= 0) return m;
      }
      if (i < 4 && abs(q.y) < a * 0.6) {
        const s = sap(q, 0.034, i + 3);
        if (s >= 0) return s;
      }
      return scales(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 3, wide: max(2.1, a * 0.62), lip: 0.7, lvl: 0.06 - (q.y / a) * 0.1, band: 0.26, seed: i + 7 });
    },
  });
}

/** What a leaf's skin looks like between two ribs: dark in the heart of it, bright toward the hem, gold along the edge. */
function leafSkin(q, seed) {
  const { s, t, edge } = q.shape.at(q.x, q.y, q.z);
  if (edge < 0.36) return RIM;
  if (q.d > 0) return 0;
  const veined = frac((t * 9 - abs(s - 0.5) * 3)) < 0.2;
  return tone(LEAF, 0.16 + t * 0.62 + abs(s - 0.5) * 0.24 + (h1(floor(t * 9) + seed, 17) - 0.5) * 0.16 - (veined ? 0.2 : 0));
}
/** Ribs fanned out of one place, with the skin drawn between each and the next. */
const fan = (ribs, r0, r1, dip) => [
  ...ribs.map(([a, m, b]) => spike('rib', [a, m, b], r0, r1)),
  ...ribs.slice(1).map(([a, , b], i) => web('leaf', ribs[i][0], ribs[i][2], a, b, 0.42, { dip })),
];

/** The leaf her tail ends in, lying level, its ribs longer than its skin. */
function tailLeaf() {
  const ribs = [
    [[0, 0, -1], [0, 0.6, -10], [0, 0.2, -20]], [[0.4, 0, -1.4], [3.6, 0.8, -9.4], [6, 0.8, -17.4]],
    [[0.8, 0, -1.4], [5.6, 0.8, -6.8], [9.6, 0.6, -12.6]], [[1, 0, -1.2], [5.4, 0.7, -4], [9.6, 0.2, -7]], [[1, 0, -0.8], [3.8, 0.4, -1.6], [6.6, -0.4, -2.4]],
  ];
  return carveEven({
    K: 1.9, box: [0, 11, -3, 4.4, -21.6, 3], blend: 1, shell: 0.5, core: CORE,
    shapes: [path('hide', [[0, 0, 0.8], [0, 0, -4]], 1.9, 1.5), ...fan(ribs, 0.95, 0.3, 0.26), blade(1.2, -3.2, 3, 1.6)],
    paint(q) {
      if (q.tag === 'rib') return RING5(q, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.7);
      if (q.tag === 'leaf') return leafSkin(q, 1);
      if (q.tag === 'blade') return bladeOf(q);
      return scales(q, 40 - q.z, girth(q.x, q.y, 1.8), { len: 1.9, wide: 1.9, lip: 0.45, seed: 15 });
    },
  });
}

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const EYE = [5.7, 3.1, 9.4];

function skull() {
  // They stand outside her lower lip, shut or open.
  const teeth = [[6.9, 6.4, 0.9], [6.8, 8.6, 1.9], [6.6, 10.8, 1.1], [6.4, 13, 2.5], [6.1, 15.2, 1.3], [5.7, 17.5, 3.6], [4.6, 19.8, 1.4], [2.8, 21.4, 1.9], [0.9, 22, 1.1]].map(([x, z, l]) => spike('tooth', [[x - 0.7, -1.5, z], [x + 0.1, -2.7 - l * 0.4, z + 0.2], [x - 0.3, -2.7 - l, z]], 0.62 + l * 0.12, 0.2));
  return carveEven({
    K: 2.1, box: [0, 14.4, -7.6, 13, -12.4, 25], blend: 1.8, shell: 0.75, core: CORE,
    shapes: [
      // Broad and blunt: more toad than lizard about the mouth.
      loft('hide', 'z', [
        [-4, 0, 0.3, 5, 4.8, 4.4], [0, 0, 0.8, 6.6, 5.6, 4.4], [4, 0, 1.1, 7.2, 5.8, 3.8], [8, 0, 0.9, 6.9, 5, 3.2], [11.6, 0, 0.3, 6, 3.9, 2.9],
        [15.4, 0, 0, 5.6, 3.4, 2.7], [18.8, 0, 0, 5.3, 3.3, 2.7], [21.4, 0, -0.4, 4.2, 2.7, 2.4], [23, 0, -0.9, 2.3, 1.6, 1.8],
      ]),
      path('brow', [[3, 4.2, 14.4], [5.8, 5.2, 10], [7.7, 6.2, 3.4]], 1.25, 1.95, { hard: true }),
      ell('hide', [6, -1, 4], [2.4, 3.4, 4.8]), ell('hide', [2.7, 2.3, 19.4], [1.8, 1.5, 2.5]),
      path('hide', [[5.8, -1, 7], [5.5, -1.2, 14], [4, -1.1, 21]], 1.15, 0.95),
      slab('ridge', [0, 3.9, 15.2], [1.3, 0.8, 4], 0.5, { rot: [0.07, 0, 0] }), slab('ridge', [0, 5.8, 8], [1.7, 1, 3], 0.5, { rot: [0.2, 0, 0] }),
      // The tooth she broke her own egg with, never shed; and thorns behind her cheeks.
      spike('horn', [[0, 2.2, 20], [0, 5, 21], [0, 7.6, 19.6]], 1.5, 0.3),
      spike('spur', [[1.5, 5.6, 6.4], [1.8, 8, 5], [1.7, 9.8, 2.4]], 1, 0.28),
      spike('spur', [[6.4, 0.6, 3], [9.2, 0.4, 0], [11.2, 1.4, -4.4]], 1.4), spike('spur', [[6.2, -2.4, 3.4], [8.4, -3.6, 1], [10, -4, -3]], 1.15),
      // Her frill: a fan of red skin behind each cheek.
      ...fan([[[5, 3.4, -1], [8.4, 6.4, -4.4], [11, 9.6, -7.6]], [[5.4, 1.4, -1], [9.6, 2.8, -5.4], [13, 4.6, -9.6]], [[5.4, -0.6, -1], [9.6, -1, -5.4], [13, -1, -9.6]], [[5, -2.6, -0.6], [8.4, -4.4, -4], [11, -6, -7.4]]], 0.85, 0.28, 0.3),
      ell('eye', EYE, [1.7, 1.8, 2.3], { hard: true }),
      ...teeth,
    ],
    paint(q) {
      const { x, y, z } = q;
      const t = q.shape.along?.(x, y, z) ?? 0;
      if (q.tag === 'tooth') return tooth(q, t);
      if (q.tag === 'horn') return RING5(q, 0.3 + t * 0.7);
      if (q.tag === 'spur') return RING5(q, t);
      if (q.tag === 'rib') return RING5(q, 0.2 + t * 0.8);
      if (q.tag === 'leaf') return leafSkin(q, 5);
      if (q.tag === 'eye') {
        // A slit in a great lime eye, brighter at the bottom where it catches the light of her own sap.
        if (q.d > 0) return 0;
        const off = abs(Math.atan2((z - EYE[2]) / 2.3, (x - EYE[0]) / 1.7) - 0.52);
        return off < 0.16 ? 0x0c1604 : off < 0.4 ? IRIS[3] : y > EYE[1] + 0.7 ? IRIS[1] : off > 0.95 ? IRIS[1] : IRIS[2];
      }
      if (hypot((y - EYE[1]) / 2.4, (z - EYE[2]) / 3) < 1 && x > 3.4 && q.tag !== 'brow') return q.d > 0 ? 0 : HIDE[0];
      if (q.tag === 'brow') {
        const m = moss(q, 0.78 + (z < 7 ? 0.2 : 0), { deep: 0.6, seed: 4 });
        return m >= 0 ? m : q.d > 0.2 ? 0 : tone(HIDE, 0.34 + q.ny * 0.24 + (frac(t * 5) > 0.8 ? -0.16 : 0.04));
      }
      if (q.tag === 'ridge') return q.d > 0.2 ? 0 : tone(PLATE, 0.34 + q.ny * 0.24 + (frac(z * 0.42) > 0.76 ? -0.3 : 0));
      // The roof of her mouth.
      if (y < -1.1 && q.ny < -0.55 && z > 2.2 && x < 4.8) return q.d > 0 ? 0 : tone(MAW, 0.34 + q.ny * 0.1 + (frac(z * 0.38) > 0.6 ? 0.28 : 0));
      if (hypot((y - 2.5) / 0.9, (z - 21) / 1.15) < 1 && x > 1.7) return q.d > -0.4 ? 0 : 0x06120d;
      // Her lip is a pale rim along both sides of the smile.
      if (y < -0.6 && y > -2.4 && q.nx > 0.4 && z > 4) return q.d > 0.3 ? 0 : tone(HIDE, 0.8 + (frac(z * 0.4) > 0.8 ? -0.2 : 0));
      if (z < 6 && y > 3.6) {
        const m = moss(q, 0.8, { deep: 0.7, seed: 6 });
        if (m >= 0) return m;
      }
      const fine = z > 12 ? 2.3 : 2.9;
      return scales(q, 40 - z, girth(x, y, 5.6), { len: fine, wide: fine, lip: 0.45, lvl: 0.04 - (y / 6) * 0.08, seed: 21 });
    },
  });
}

function jawbone() {
  const teeth = [6.6, 8.8, 11, 13.2, 15.4].map((z, i) => spike('tooth', [[4.4 - i * 0.12, -0.4, z], [4.5 - i * 0.12, 0.9 + [0.3, 0.9, 0.3, 0.9, 0.4][i], z + 0.1]], 0.6, 0.15));
  return carveEven({
    K: 2.2, box: [0, 9.6, -14.4, 5.4, -6, 22.4], blend: 1.4, shell: 0.65, core: CORE,
    shapes: [
      loft('hide', 'z', [[-2, 0, -0.5, 5.4, 1.2, 2.6], [2.4, 0, -0.6, 6.2, 1, 3.6], [7, 0, -0.9, 5.7, 0.9, 3.5], [11.4, 0, -0.9, 5, 0.8, 3.1], [15.4, 0, -0.9, 4.6, 0.8, 2.9], [18.6, 0, -0.8, 3.7, 0.8, 2.5], [20.6, 0, -0.6, 1.9, 0.7, 1.6]]),
      ell('tongue', [0, 0.2, 8.8], [2.6, 0.9, 7]),
      // Two tusks stand up outside her lip.
      spike('tusk', [[4.2, -1.4, 16.6], [5.4, 1.2, 17.4], [5.5, 4.4, 16.4]], 1.15, 0.24),
      spike('spur', [[4.8, -1.8, 5.4], [6.4, -3.2, 3], [7.4, -4.2, -0.8]], 1.1), spike('spur', [[1, -3, 18], [1.3, -5, 18.4], [1.2, -6.8, 17]], 0.9),
      // Her beard.
      ...[[0.6, 15.4, 8.6], [2.4, 14, 7], [0.7, 11.8, 10.6], [3, 10.4, 8.4], [1.2, 8, 9.8], [4, 7, 6.6], [2.4, 4.6, 8], [0.7, 4, 7]].map(([x, z, l], i) => lock([x, -2.4, z], l * 0.82, 1, 0.3, -1.4 - (i % 3) * 0.6)),
      ...teeth,
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'tooth' || q.tag === 'tusk') return tooth(q, t);
      if (q.tag === 'spur') return RING5(q, t);
      if (q.tag === 'lock') return growth(q);
      if (q.tag === 'tongue') return q.d > 0 ? 0 : tone(MAW, 0.7 + q.ny * 0.2 - (q.x < 0.5 ? 0.3 : 0));
      if (q.ny > 0.5 && q.y > -0.8 && q.x < 4.4) return q.d > 0 ? 0 : tone(MAW, 0.24 + q.ny * 0.1);
      if (q.y > -1.6 && q.nx > 0.4 && q.z > 3) return q.d > 0.3 ? 0 : tone(HIDE, 0.8 + (frac(q.z * 0.4) > 0.8 ? -0.2 : 0));
      if (q.ny < -0.34 && q.x < 4) return ladder(q, 40 - q.z, { len: 2.6, lip: 0.55 });
      return scales(q, 40 - q.z, q.y, { len: 2.4, wide: 2.2, lip: 0.4, lvl: 0.08, seed: 23 });
    },
  });
}

/** The left half of her crown: a stag's beam swept out, back and up with four tines on it, and the ram's horn curled under it. */
function crown() {
  const T = (pts, r0, r1 = 0.34) => spike('tine', pts, r0, r1);
  return carveForm({
    K: 2, box: [0, 23, -7, 27, -14, 9], pivot: [0, 0, 0], blend: 0.9, shell: 0.55, core: HORN[1],
    shapes: [
      T([[2.9, 4.6, 1.2], [5.6, 9, -1.8], [9.4, 12.8, -5.2], [13.2, 17.6, -6.6], [15, 23.6, -5.2]], 2.15, 0.4),
      T([[4, 6.8, -0.2], [4.8, 9.8, 3], [4.8, 13.6, 5]], 1.35), T([[7.4, 10.8, -3.4], [7.2, 15.2, -2], [7.8, 19.8, -1]], 1.35),
      T([[11, 14.8, -6], [15.6, 16, -8], [19.6, 19.4, -9.2]], 1.3), T([[13.2, 17.6, -6.6], [11.8, 21.6, -8.8], [11.4, 25.4, -9.6]], 1.15),
      spike('horn', [[5.4, 4.4, 1], [9.4, 6.4, -2.4], [12.4, 4.2, -5.4], [12.8, 0.2, -5], [11.4, -2.6, -1.8], [10.6, -3.2, 1.6]], 2.3, 0.34),
      // Moss grows on the beams, and trails from them.
      lock([8.6, 11.8, -4.6], 5, 0.75, 0.2, -0.3), lock([10.6, 14, -5.8], 6.2, 0.8, 0.3, -0.2), lock([14.4, 15.6, -7.6], 4.6, 0.7, 0.2, 0), lock([5.6, 8.6, -1.6], 3.2, 0.65, 0.3, 0),
    ],
    paint(q) {
      const t = q.shape.along(q.x, q.y, q.z);
      if (q.tag === 'horn') return RING9(q, t);
      if (q.tag === 'lock') return growth(q);
      const m = q.y < 17 ? moss(q, 0.74 - q.y * 0.012, { deep: 0.5, seed: 8 }) : -1;
      if (m >= 0) return m;
      // Bark brown, grooved along its length, bone at the tips.
      const groove = frac(girth(q.nx, q.nz, 1.1)) < 0.2;
      return q.d > (groove ? -0.15 : 0.12) ? 0 : tone(HORN, 0.2 + clamp01((q.y - 4) / 21) * 0.34 + t * 0.34 + q.ny * 0.08 - (groove ? 0.1 : 0));
    },
  });
}

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

/** One bone of a leg, hanging down -y: `r0` to `r1` thick, with its muscles, its guards of horn, and what stands out of it. */
function bone(L, r0, r1, flesh, guard, spurs, { mossy = 0, sappy = 0, seed = 0 } = {}) {
  const r = max(r0, ...flesh.map((f) => max(...f[1])));
  return carveForm({
    K: 2, box: [-r - 1.6, r + 1.6, -L - r1 - 1.6, r + 1.8, -r - 4.6, r + 4.6], blend: 2, shell: 0.85, core: CORE,
    shapes: [path('hide', [[0, 0.3, 0], [0, -L, 0]], r0, r1), ...flesh.map(([c, s]) => ell('hide', c, s)), ...guard.map(([c, s]) => ell('guard', c, s, { hard: true })), ...spurs.map(([at, w]) => spike('spur', at, w, 0.3))],
    paint(q) {
      if (q.tag === 'spur') return RING5(q, q.shape.along(q.x, q.y, q.z));
      if (q.tag === 'guard') return ladder(q, 40 - q.y, { len: 2, lip: 0.35 });
      if (mossy && q.y > -L * 0.7) {
        const m = moss(q, mossy + 0.14 + q.y * 0.05, { deep: 0.8, seed });
        if (m >= 0) return m;
      }
      if (sappy) {
        const s = sap(q, sappy, seed);
        if (s >= 0) return s;
      }
      return scales(q, 40 - q.y, girth(q.x, q.z, (r0 + r1) / 2), { len: 2.6, wide: 2.6, lip: 0.6, lvl: 0.1 + (q.y / L) * 0.1, seed });
    },
  });
}
const upperArm = () => bone(FORE.upper, 4, 3.1, [[[0.4, -2.4, 0.4], [4.4, 5.2, 4.8]]], [], [[[[0, -8.2, -2], [0, -7.6, -5], [0, -5.8, -7.4]], 1.35]], { mossy: 0.5, sappy: 0.06, seed: 11 });
const lowerArm = () => bone(FORE.lower, 3.3, 2.6, [[[0, -2.2, 0.4], [3.4, 3.8, 3.6]]], [[[0, -3.8, 2.4], [2.2, 3.6, 1.6]]], [[[[0, -3.2, -2.4], [0, -2.4, -4.6], [0, -0.6, -6.4]], 1.05]], { seed: 12 });
const palm = () => bone(FORE.palm, 2.7, 1.5, [], [[[0, -1.4, 2], [1.8, 1.9, 1]]], [], { seed: 13 });
const thigh = () => bone(HIND.upper, 4.9, 3.4, [[[0.4, -3.2, -0.2], [4.9, 6.4, 6.2]]], [[[0, -10.4, 2.6], [2.7, 2.4, 1.9]]], [[[[0, -10, 3.6], [0, -8.8, 6], [0, -6.6, 7.4]], 1.2]], { mossy: 0.44, sappy: 0.06, seed: 14 });
const shank = () => bone(HIND.lower, 3.5, 2.5, [[[0, -2.4, -0.8], [3.2, 4, 3.6]]], [[[0, -4.6, 1.9], [2, 3.6, 1.4]]], [], { seed: 15 });
const hock = () => bone(HIND.palm, 2.6, 1.5, [], [[[0, -2.6, 1.8], [1.7, 2.3, 1]]], [[[[0, -0.2, -1.4], [0, 0.8, -3.8], [0, 2.8, -5.4]], 1.1]], { seed: 16 });

/** A foot on its joint, `k` big: three broad toes and one behind, blunt digging claws whose points touch down. */
const CLAWS = [6.2, 8.8];
function foot(k) {
  const y0 = -FORE.sole / k;
  const toes = [[-2.2, 0.94], [0, 1.06], [2.2, 0.94]].flatMap(([x, l]) => [
    path('toe', [[x * 0.6, 0.2, 0.4], [x * 1.2, 0.5, 2.6 * l], [x * 1.42, -0.3, 4.7 * l]], 1.65, 1.4, { hard: true }),
    path('claw', [[x * 1.42, 0.2, 4.4 * l], [x * 1.56, 0.8, 6.6 * l], [x * 1.62, y0 + 0.36, 8.3 * l]], 1.16, 0.26, { hard: true, flat: 0.9 }),
  ]);
  const M = carveForm({
    K: 2.1, box: [-5.8, 5.8, y0, 4, -7, 9.8], blend: 1, shell: 0.45, core: CORE,
    shapes: [ell('hide', [0, 0, 0.2], [2.9, 2.1, 2.9]), ...toes, path('toe', [[0, 0.2, -1.2], [0, -0.1, -2.8]], 1.3, 1.05, { hard: true }), path('claw', [[0, 0.1, -2.6], [0, 0.7, -4.4], [0, y0 + 0.34, -5.8]], 0.95, 0.22, { hard: true })],
    paint(q) {
      if (q.tag === 'claw') return claw(q, q.shape.along(q.x, q.y, q.z));
      return scales(q, 20 + q.z, q.x + 20.9, { len: 1.9, wide: 1.9, lip: 0.4, lvl: 0.12, seed: 17 });
    },
  });
  M.res /= k;
  return M;
}
const FEET = { fore: 1.26, hind: 1.34 };

/* ------------------------------------------------------------ the wings ------------------------------------------------------------ */

function wingBone(L, r0, r1, spurs, seed, mossy = 0) {
  return carveForm({
    K: 2, box: [-r0 - 1, L + r1 + 1, -4, 6.6, -7, 6.6], blend: 1, shell: 0.65, core: CORE,
    shapes: [path('hide', [[0, 0, 0], [L, 0, 0]], r0, r1), ...spurs.map(([pts, r]) => spike('spur', pts, r, 0.28))],
    paint(q) {
      if (q.tag === 'spur') return RING5(q, q.shape.along(q.x, q.y, q.z));
      if (mossy && q.x < L * 0.8) {
        const m = moss(q, mossy - q.x * 0.02, { deep: 0.6, seed });
        if (m >= 0) return m;
      }
      return scales(q, 40 + q.x, girth(q.z, q.y, (r0 + r1) / 2) + 20, { len: 2.8, wide: 2.4, lip: 0.5, lvl: 0.04, seed });
    },
  });
}
const wingArm = () => wingBone(WING.arm, 2.9, 2.2, [[[[10.4, 0.7, -0.8], [11.4, 2.3, -3], [11.8, 4.6, -5.8]], 1.2]], 21, 0.84);
const wingFore = () => wingBone(WING.fore, 2.2, 1.6, [[[[4, 0.7, 0.9], [3.4, 2.4, 2.6], [2, 4.6, 3.6]], 0.95], [[[10.4, 0.6, 0.8], [9.8, 2.1, 2.3], [8.4, 4, 3.2]], 0.85]], 22);
function wingHand() {
  return carveForm({
    K: 2, box: [-4.6, 8.4, -3.4, 7, -4.8, 11.6], blend: 1, shell: 0.5, core: CORE,
    shapes: [
      ell('hide', [0.4, 0, 0], [2.4, 2, 2.4]), path('hide', [[0.4, 0, 0], [4, 0, -1.1]], 1.65, 1.2),
      spike('claw', [[0.6, 0.3, 1.1], [1.9, 1.9, 4.8], [4.6, 1.3, 8.8]], 1.25, 0.22), spike('spur', [[-0.7, 0.9, 0.2], [-1.6, 3, 0.4], [-3.4, 5.6, 0]], 1.05),
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'claw') return claw(q, t);
      if (q.tag === 'spur') return RING5(q, t);
      return scales(q, 20 + q.x, girth(q.z, q.y, 2) + 20, { len: 2, wide: 2, lip: 0.42, lvl: 0.06, seed: 23 });
    },
  });
}

/** Autumn: red by the bones, amber at the hem, a moth's eye on each broad panel, and holes where the years have been at it. */
const EYES = { 0: [0.5, 0.56, 0.17], 1: [0.5, 0.5, 0.2], 2: [0.5, 0.54, 0.17] };
const WINGS = {
  ...WING, long: [33, 32, 28.6, 24], wide: [0.02, 0.56, 1.12, 1.7], shut: [-0.05, 0.12, 0.3, 0.5], thick: (t) => 1.3 - 0.84 * t,
  flank: [6.6, 4.2, -13], web: [12, 20], apron: [14, 14], torn: 0.62,
  skin({ p, i, j, u, v }) {
    const eye = EYES[p];
    if (eye) {
      const far = hypot((u - eye[0]) * 0.62, v - eye[1]) / eye[2];
      if (far < 0.34) return 0x2a0f1c;
      if (far < 0.62) return 0xc4f22c;
      if (far < 0.84) return 0x2a0f1c;
      if (far < 1.06) return RIM;
    }
    if (v > 0.93) return h1(i + p * 13, 48) < 0.7 ? RIM : LEAF[5];
    // Its veins run out from the bones to the hem.
    const veined = (i + floor(v * 6)) % 4 === 0;
    return tone(LEAF, 0.1 + v * 0.66 + sin(u * Math.PI) * 0.14 + (h1((i >> 1) + (j >> 1) * 17 + p * 97, 43) - 0.5) * 0.26 + (h1(i + j * 23 + p * 61, 44) - 0.5) * 0.14 - (veined ? 0.16 : 0));
  },
  horn: ({ r, j, f }) => tone(HORN, 0.04 + j * 0.07 + h1(r * 13 + j * 7 + f, 45) * 0.1 + (f === 0 ? 0.1 : 0)),
};

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

/** Her skeleton, as src/entities/dragonBody.js hangs it and src/entities/dragonMoves.js moves it. She stands on her own root. */
export const GIANT_BUDGE_FRAME = {
  neck: NECK, neckLie: NECK_LIE, neckR: NECK_R, tail: TAIL, tailLie: TAIL_LIE, tailR: Object.assign(TAIL_R, { end: 2 }), fore: FORE, hind: HIND, wing: WINGS, jaw: JAW,
  at: { body: [0, 15.4, 0], chest: [0, 5, -2], neck: [0, 8.2, 13.4], tail: [0, 6.2, -19.8], fore: [7, 0.6, 8.6], hind: [6.6, 5.6, -11], wing: [5.6, 9, 5.6] },
  ground: 0, stance: { fore: [8.4, 10.8], hind: [8.4, -13.4] },
  claws: { fore: CLAWS.map((v) => v * FEET.fore), hind: CLAWS.map((v) => v * FEET.hind) },
  skull: 12, throat: 7, wrist: 4, fall: 12, gape: 0.7,
};

let KIND = null;
/** Her pieces, carved the first time one is needed and shared: `geos[id]` = { solid, glow }. */
export function giantBudgeForm() {
  KIND ||= joinForms([], U, [
    ['haunch', haunch], ['chest', chest], ['chest', garden],
    ...NECK.map((_, i) => [`neck${i}`, () => neckPart(i), { angle: NECK_LIE[i] }]),
    ['head', skull], ['head', crown, { twin: 'head' }], ['jaw', jawbone],
    ...TAIL.map((_, i) => [`tail${i}`, () => tailPart(i), { angle: TAIL_LIE[i] }]), ['blade', tailLeaf, { angle: TAIL_LIE[7] }],
    ['upperArm', upperArm], ['lowerArm', lowerArm], ['palm', palm], ['paw', () => foot(FEET.fore)],
    ['thigh', thigh], ['shank', shank], ['hock', hock], ['foot', () => foot(FEET.hind)],
    ['wingArm', wingArm], ['wingFore', wingFore], ['wingHand', wingHand],
  ]);
  return KIND;
}
