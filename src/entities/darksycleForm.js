import { mix } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { carveEven, carveForm, clamp01, ell, joinForms, loft, path, slab, toneAt, vnoise } from './giantForm.js';

/**
 * The Darksycle Dragon, carved after docs/reference/darksycle-dragon.jpg: graphite plates laid like slates, each lapping
 * the next toward the tail; a deep chest with a blue crystal heart broken through it; crystal antlers, crest and tail
 * blade; four burning eyes a side; ivory claws.
 *
 * Units are the rig's own (U metres, before the monster's scale). Every joint is carved in a frame of its own: the neck
 * runs up +z, the tail down -z, a limb down -y and a wing out along +x; src/entities/darksycle.js hangs them together.
 * Left limbs are carved and the right ones are their mirror image.
 */
export const U = 0.05;

/** How long each bone is, joint to joint. */
export const NECK = [6, 5.8, 5.4, 5, 4.6];
export const TAIL = [7.6, 7.6, 7.4, 7, 6.6, 6.2, 5.8];
export const FORE = { upper: 10, lower: 9.6, palm: 4.4, sole: 1.7 };
export const HIND = { upper: 10.8, lower: 10.2, palm: 6.6, sole: 1.7 };
export const WING = { arm: 13.5, fore: 19 };
/** How each bone of the neck and the tail lies when he stands at rest, from level: the neck an S, the tail a long sag. */
export const NECK_LIE = [-0.76, -1.2, -1.46, -1.1, -0.44];
export const TAIL_LIE = [-0.12, -0.3, -0.42, -0.42, -0.28, -0.02, 0.2, 0.32];

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const SLATE = [0x0c0b12, 0x14131b, 0x1d1b27, 0x272533, 0x343141, 0x454155, 0x5c566c, 0x7b758a];
const BELLY = [0x14111f, 0x1d182e, 0x28213f, 0x352c52, 0x453a68, 0x584c80];
const CRYSTAL = [0x04164e, 0x082c8a, 0x0f4abc, 0x1c6ade, 0x358cf0, 0x62b0fa];
const VIOLET = [0x1c0838, 0x300e5e, 0x481788, 0x6022b0];
const IVORY = [0x3d3833, 0x635b53, 0x8b8277, 0xb2a99b, 0xd6cebf];
const MAW = [0x120720, 0x24103c, 0x3c1a5c];
const HEART = [0x0838c0, 0x1464f4, 0x3a98ff, 0x9cd8ff].map((c) => c | GLOW);
const CORE = 0x0f0e16;

const { abs } = Math;
const frac = (v) => v - Math.floor(v);
const h1 = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);
const tone = (ramp, v) => toneAt(ramp, v < 0 ? 0 : v > 0.999 ? 0.999 : v);

/**
 * Slates over a surface: `s` runs the way they lap and `w` across, each `len` by `wide`, its free edge standing `lip`
 * proud and catching the light. Returns 0 outside them. `gem` of them, here and there, are violet.
 */
function slate(q, s, w, { len = 3, wide = 3, lip = 0.55, lvl = 0, gem = 0, seed = 0 } = {}) {
  let r = Math.floor(s / len);
  let f = s / len - r;
  let c = w / wide + (r & 1) * 0.5;
  let i = Math.floor(c);
  let g = (c - i - 0.5) * 2;
  // The free edge is a very shallow curve: past it the next row shows, in its shadow.
  let end = 1 - 0.1 * g * g;
  let under = false;
  if (f > end) {
    under = true;
    r++;
    f = 0;
    c = w / wide + (r & 1) * 0.5;
    i = Math.floor(c);
    g = (c - i - 0.5) * 2;
    end = 1 - 0.1 * g * g;
  }
  const up = f / end;
  const seam = (1 - abs(g)) * wide * 0.5;
  const cut = seam < 0.26 || under;
  if (q.d > (cut ? 0 : lip * (0.5 + 0.5 * up))) return 0;
  const id = r * 7 + i * 13 + seed * 31;
  const v = 0.4 + lvl + q.ny * 0.24 + (h1(id, 5) - 0.5) * 0.17 - q.crease * 0.2 + (under ? -0.26 : up > 0.76 ? 0.14 : up < 0.2 ? -0.07 : 0) - (seam < 0.26 ? 0.2 : 0);
  // Violet shows through in patches, where a few plates together have worn thin.
  if (gem && !cut && vnoise(q.x * 0.17, q.y * 0.17, q.z * 0.17, 31 + seed) > gem && h1(id, 9) < 0.72) return tone(VIOLET, v + 0.24 + (h1(id, 11) - 0.5) * 0.3);
  return tone(SLATE, v);
}
/** The broad plates across the throat, the belly and under the tail. */
function band(q, s, { len = 2.6, lip = 0.45 } = {}) {
  const f = s / len - Math.floor(s / len);
  if (q.d > (f < 0.16 ? 0 : lip * (0.4 + 0.6 * f))) return 0;
  return tone(BELLY, 0.46 + q.ny * 0.12 + q.nz * 0.16 + (f > 0.76 ? 0.2 : f < 0.16 ? -0.4 : 0) + (h1(Math.floor(s / len), 3) - 0.5) * 0.12 - q.crease * 0.2);
}
/** Cut crystal: flat faces, each its own tone, dark in the root and pale at the point. */
function crystal(q, t) {
  const face = abs(q.nx) > abs(q.nz) ? (q.nx > 0 ? 0.1 : -0.05) : q.nz > 0 ? 0.03 : -0.1;
  const step = Math.floor(t * 7 + 0.35 * Math.sign(q.nx)) / 7;
  return tone(CRYSTAL, 0.22 + step * 0.6 + face + q.ny * 0.12 + (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 4) - 0.5) * 0.12);
}
const claw = (q, t) => tone(IVORY, 0.42 + t * 0.4 + q.ny * 0.2);
const spike = (q, t) => tone(SLATE, 0.3 + t * 0.5 + q.ny * 0.2);
const girth = (x, y, r) => Math.atan2(x, y) * r;

/** A fin of the crest, leaning back from (0, y, z): `h` tall, `back` how far its point trails, `dir` which way back is. */
const fin = (y, z, h, back, dir = -1, r = 1.15) => path('fin', [[0, y - 1.2, z], [0, y + h * 0.55, z + dir * back * 0.4], [0, y + h, z + dir * back]], r, 0.42, { hard: true, flat: 0.62 });

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const bodyAxis = (z) => 6 + clamp01((z - 4) / 12) * 1.5;

function paintBody(q, { gem = 0, belly = -0.35 } = {}) {
  if (q.tag === 'fin') return q.d > 0 ? 0 : crystal(q, q.shape.along(q.x, q.y, q.z));
  if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, q.shape.along(q.x, q.y, q.z));
  const y = q.y - bodyAxis(q.z);
  if (abs(q.x) < 5.2 && y < 0 && q.ny < belly && q.tag !== 'limb') return band(q, 60 - q.z);
  return slate(q, 60 - q.z, girth(q.x, y, 7), { gem: q.tag === 'limb' ? gem : 0, len: 3.5, wide: 3.5, seed: q.tag === 'limb' ? 3 : 0 });
}

function chest() {
  return carveEven({
    K: 2, box: [0, 13, -5, 21, -13, 21], pivot: [0, 5, -2], blend: 3.4, shell: 0.65, core: CORE,
    shapes: [
      ell('hide', [0, 6.2, 4.6], [6.5, 7.7, 10.4]),
      ell('hide', [0, 7, 11.2], [5.2, 6.8, 6.6]),
      ell('hide', [0, 6, -5.5], [4.7, 5.5, 6.6]),
      path('hide', [[0, 9.4, 10], [0, 14.4, 14.8]], 5.4, 4.7),
      ell('limb', [5.7, 6.4, 7.2], [3.1, 5.8, 4.7], { rot: [0.25, 0, 0] }),
      ell('limb', [4.2, 12.4, 5.4], [2.7, 2.9, 5]),
      slab('heart', [0, 6.4, 16.9], [2.1, 2.1, 2], 0.7, { rot: [0.1, 0, 0.785] }),
      fin(13.4, 9.2, 4.6, 3.4), fin(13.9, 5, 5.2, 3.8), fin(13.4, 0.8, 5, 3.7), fin(12.2, -3.4, 4.6, 3.4),
      path('spike', [[6.6, 9, 9.6], [9.4, 11.4, 7.6], [11.4, 14.4, 3.6]], 1.6, 0.35, { hard: true }),
      path('spike', [[7.4, 5.6, 9.4], [9.9, 6.8, 7.4], [11.8, 8.4, 4]], 1.3, 0.3, { hard: true }),
    ],
    paint(q) {
      // The heart stands in the middle of his breast, and round it the plates themselves have turned to crystal: white
      // hot by it, then blue, and at the edge only just lit.
      if (q.tag === 'heart') {
        if (q.d > 0) return 0;
        const e = abs(q.x) + abs(q.y - 6.4);
        return HEART[e < 1.3 ? 3 : e < 2.4 ? 2 : 1];
      }
      if (q.z > 10 && q.tag !== 'spike') {
        const [i, j] = [Math.floor(q.x / 1.7 + (Math.floor(q.y / 1.9) & 1) * 0.5), Math.floor(q.y / 1.9)];
        const e = Math.hypot(q.x / 5.4, (q.y - 6.6) / (q.y > 6.6 ? 9.4 : 7)) + (h1(i + j * 19, 21) - 0.5) * 0.42;
        if (e < 1) {
          const [u, v] = [frac(q.x / 1.7 + (j & 1) * 0.5), frac(q.y / 1.9)];
          const seam = u < 0.16 || v < 0.16;
          if (q.d > (seam ? 0 : 0.3 + h1(i + j * 19, 22) * 0.75 * (1.2 - e))) return 0;
          if (e < 0.3) return HEART[seam ? 1 : 2];
          if (e < 0.56) return HEART[seam ? 0 : h1(i + j * 19, 23) < 0.4 ? 2 : 1];
          if (e < 0.76) return seam ? CRYSTAL[1] : h1(i + j * 19, 23) < 0.35 ? HEART[0] : CRYSTAL[3];
          return seam ? CRYSTAL[0] : CRYSTAL[h1(i + j * 19, 23) < 0.5 ? 1 : 2];
        }
      }
      return paintBody(q, { gem: 0.62 });
    },
  });
}

function haunch() {
  return carveEven({
    K: 2, box: [0, 11, -4, 19, -26, 4], blend: 3.2, shell: 0.65, core: CORE,
    shapes: [
      ell('hide', [0, 6, -3.4], [4.6, 5.3, 6.4]),
      ell('hide', [0, 6.5, -11.6], [5.4, 6.3, 7.6]),
      path('hide', [[0, 6.7, -13], [0, 6.5, -21.6]], 5.2, 3.9),
      ell('limb', [4.4, 6.2, -11.6], [2.9, 5.4, 5.6]),
      fin(11.4, -5.6, 4.4, 3.3), fin(12, -9.8, 4.6, 3.4), fin(11.8, -14, 4.4, 3.3), fin(10.8, -18, 4, 3),
    ],
    paint: (q) => paintBody(q, { gem: 0.66 }),
  });
}

/* ------------------------------------------------------------ neck and tail ------------------------------------------------------------ */

export const NECK_R = [5, 4.55, 4.15, 3.8, 3.55, 3.5];
function neckPart(i) {
  const L = NECK[i];
  const [a, b] = [NECK_R[i], NECK_R[i + 1]];
  return carveEven({
    K: 2, box: [0, 6.5, -7, 10, -5, L + 5], blend: 1.6, shell: 0.6, core: CORE,
    shapes: [
      // Rounded ends reach into the joints either side, so the neck bends without opening.
      path('hide', [[0, 0, -0.6], [0, 0, L + 0.4]], a, b, { flat: 0.9 }),
      fin(a * 0.92, L * 0.62, 3.9 - i * 0.28, 2.9, -1, 0.95),
      path('spike', [[a * 0.7, a * 0.55, L * 0.5], [a * 1.02, a * 0.95, L * 0.1], [a * 1.2, a * 1.15, -2]], 0.8, 0.28, { hard: true }),
    ],
    paint(q) {
      const t = q.tag === 'hide' ? 0 : q.shape.along(q.x, q.y, q.z);
      if (q.tag === 'fin') return q.d > 0 ? 0 : crystal(q, t);
      if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, t);
      if (q.z < -0.8 || q.z > L + 0.8) return q.d > 0 ? 0 : tone(SLATE, 0.3 + q.ny * 0.2);
      if (abs(q.x) < 2.9 && q.y < -1.4) return band(q, 40 - q.z, { len: L / 3, lip: 0.55 });
      return slate(q, 40 - q.z, girth(q.x, q.y, 4), { len: L / 3, wide: 2.5, seed: i });
    },
  });
}

export const TAIL_R = [3.9, 3.45, 3, 2.6, 2.2, 1.85, 1.5, 1.2];
function tailPart(i) {
  const L = TAIL[i];
  const [a, b] = [TAIL_R[i], TAIL_R[i + 1]];
  const h = 3.7 - i * 0.22;
  return carveEven({
    K: 2, box: [0, 5.5, -5, 9, -L - 5, 4.5], blend: 1.4, shell: 0.55, core: CORE,
    shapes: [
      path('hide', [[0, 0, 0.6], [0, 0, -L - 0.3]], a, b),
      fin(a * 0.88, -L * 0.18, h, 2.9, -1, 0.95), fin((a + b) * 0.44, -L * 0.68, h * 0.94, 2.8, -1, 0.9),
      path('spike', [[a * 0.8, 0.2, -L * 0.3], [a * 1.15, 0.5, -L * 0.55], [a * 1.3, 0.8, -L * 0.8]], 0.7, 0.25, { hard: true }),
    ],
    paint(q) {
      const t = q.tag === 'hide' ? 0 : q.shape.along(q.x, q.y, q.z);
      if (q.tag === 'fin') return q.d > 0 ? 0 : crystal(q, t);
      if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, t);
      if (q.z > 0.8 || q.z < -L - 0.8) return q.d > 0 ? 0 : tone(SLATE, 0.3 + q.ny * 0.2);
      if (abs(q.x) < a * 0.62 && q.y < -a * 0.4) return band(q, 40 - q.z, { len: L / 3, lip: 0.4 });
      return slate(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 3, wide: Math.max(1.7, a * 0.72), lip: 0.5, seed: i + 7 });
    },
  });
}

/** The blade the tail ends in: a long shard with others broken out beside, above and below it. */
function tailBlade() {
  const S = (pts, r, flat = 0.6) => path('shard', pts, r, 0.32, { hard: true, flat });
  return carveEven({
    K: 2, box: [0, 7, -7, 9, -20, 4], blend: 1, shell: 0.4, core: 0x1048c0,
    shapes: [
      path('hide', [[0, 0, 0.6], [0, 0, -3.6]], 1.35, 1.25),
      S([[0, 0, -2], [0, 0.4, -10], [0, 0, -19.4]], 2.5, 0.42),
      S([[0, 0.9, -1.4], [0, 4.2, -5], [0, 7, -9.4]], 1.6), S([[0, 0.8, -6.4], [0, 3.2, -9.4], [0, 5, -13]], 1.25),
      S([[0, -0.9, -2], [0, -3.4, -5.4], [0, -5.4, -9.2]], 1.45), S([[0, -0.6, -7], [0, -2.4, -10], [0, -3.4, -13.4]], 1.1),
      S([[0.7, 0, -1.6], [3.4, 0.5, -4.8], [5.8, 0.9, -8.8]], 1.35, 1),
    ],
    paint(q) {
      const t = q.shape.along(q.x, q.y, q.z);
      if (q.tag === 'shard') return q.d > 0 ? 0 : crystal(q, 0.12 + t * 0.85);
      return slate(q, 40 - q.z, girth(q.x, q.y, 1.3), { len: 1.8, wide: 1.6, lip: 0.35 });
    },
  });
}

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const EYES = [[3.05, 1.5, 10.1, 0.72], [3.45, 2.6, 8.1, 0.76], [3.85, 0.9, 7.6, 0.62], [4.15, 2, 5.7, 0.66]];
/** Where the jaw hangs in the head. */
export const JAW = [0, -2, 1.6];

function skull() {
  const S = (tag, pts, r0, r1 = 0.28, o = {}) => path(tag, pts, r0, r1, { hard: true, ...o });
  const teeth = [6.6, 8.6, 10.6, 12.8, 15, 17, 18.7].map((z, i) => S('tooth', [[3.5 - i * 0.29, -1.5, z], [3.6 - i * 0.29, -2.5 - (i === 5 ? 1.1 : i % 2 ? 0.7 : 0.25), z + 0.15]], 0.48, 0.12));
  return carveEven({
    K: 3, box: [0, 9.4, -4.2, 9.6, -12, 23], blend: 1.5, shell: 0.45, core: CORE,
    shapes: [
      loft('hide', 'z', [
        [-3, 0, 0.2, 3.4, 3, 3], [0, 0, 0.6, 4.3, 3.8, 3.2], [3.5, 0, 0.8, 4.7, 4, 2.7], [7, 0, 0.6, 4.2, 3.3, 2.2],
        [10.5, 0, 0.3, 3.3, 2.5, 1.9], [14, 0, 0, 2.7, 2.1, 1.7], [17.5, 0, -0.1, 2.3, 2, 1.6], [20, 0, -0.3, 1.8, 1.6, 1.5], [21.4, 0, -0.5, 1, 0.9, 0.9],
      ]),
      // Brow, cheek and nose: the planes that make the face.
      path('brow', [[2, 3.3, 11.6], [3.7, 4, 7.4], [4.7, 4.5, 2.6]], 0.85, 1.25, { hard: true }),
      ell('hide', [4, -0.6, 3.4], [1.5, 2.1, 3.6]),
      ell('hide', [1.35, 1.6, 18.6], [0.95, 0.8, 1.5]),
      slab('ridge', [0, 3.1, 13.4], [0.7, 0.75, 4.4], 0.4, { rot: [0.12, 0, 0] }),
      // Swept back from the cheeks and the crown, dark as the hide.
      S('spike', [[4, 0.4, 3], [6.4, 0.6, -1.6], [8.6, 1.8, -7]], 1.15), S('spike', [[3.8, -1.2, 3.4], [5.8, -2, -0.4], [7.6, -2.2, -5]], 0.9),
      S('spike', [[4.4, 2.8, 2], [6.6, 4.4, -2.6], [8.2, 6.8, -8]], 1.05), S('spike', [[1.6, 4, 5.6], [2.2, 6, 2.6], [2.4, 7.8, -1.2]], 0.8),
      S('spike', [[1.1, 3.4, 9], [1.3, 4.8, 7], [1.4, 6, 4.4]], 0.6),
      fin(3.8, 0.4, 3.4, 3.2, -1, 0.85), fin(3, -2.6, 3, 3, -1, 0.8),
      ...EYES.map(([x, y, z, r]) => slab('eye', [x, y, z], [0.8, r, r * 1.15], 0.12, { rot: [0, 0.16, 0] })),
      ...teeth,
    ],
    paint(q) {
      const { x, y, z } = q;
      const t = q.shape.along?.(x, y, z) ?? 0;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : claw(q, 0.4 + t * 0.6);
      if (q.tag === 'fin') return q.d > 0 ? 0 : crystal(q, t);
      if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, t);
      for (let i = 0; i < EYES.length; i++) {
        const [ex, ey, ez, r] = EYES[i];
        const e = Math.max(abs(y - ey) / r, abs(z - ez) / (r * 1.15));
        if (q.tag === 'eye') {
          if (e < 1.05) return q.d > 0 ? 0 : HEART[e < 0.55 ? 3 : 2];
          if (e < 1.3) return 0;
        } else if (x > ex - 1.6 && e < 1.75) return q.d > 0 ? 0 : SLATE[0];
      }
      if (q.tag === 'brow') return q.d > 0.1 ? 0 : tone(SLATE, 0.4 + q.ny * 0.3 + (frac(t * 6) > 0.8 ? -0.2 : 0.06));
      if (q.tag === 'ridge') return q.d > 0.1 ? 0 : tone(SLATE, 0.5 + q.ny * 0.25 + (frac(z * 0.5) > 0.78 ? -0.25 : 0));
      // The roof of the mouth, lit from the throat.
      if (y < -0.9 && q.ny < -0.55 && z > 2) return q.d > 0 ? 0 : z < 8 && x < 1.4 ? HEART[0] : tone(MAW, 0.5 + q.ny * 0.2 + (frac(z * 0.4) > 0.6 ? 0.3 : 0));
      // Nostrils.
      if (Math.hypot((y - 1.1) / 0.62, (z - 19.6) / 0.9) < 1 && x > 1.1) return q.d > -0.25 ? 0 : 0x050409;
      const fine = z > 11 ? 1.5 : 2.1;
      return slate(q, 40 - z, girth(x, y, 3.4), { len: fine, wide: fine, lip: 0.38, lvl: 0.03 });
    },
  });
}

function jawbone() {
  const S = (tag, pts, r0, r1 = 0.25) => path(tag, pts, r0, r1, { hard: true });
  const teeth = [6.4, 8.4, 10.6, 12.8, 14.8, 16.6].map((z, i) => S('tooth', [[2.9 - i * 0.27, -0.2, z], [3 - i * 0.27, 0.9 + (i === 5 ? 1.2 : i % 2 ? 0.6 : 0.2), z + 0.1]], 0.46, 0.12));
  return carveEven({
    K: 3, box: [0, 7, -5.6, 3.4, -5, 20], blend: 1.2, shell: 0.4, core: CORE,
    shapes: [
      loft('hide', 'z', [[-1.4, 0, -0.4, 3.4, 1, 1.4], [2, 0, -0.5, 3.8, 0.8, 1.8], [6, 0, -0.7, 3.1, 0.7, 1.7], [10, 0, -0.7, 2.5, 0.6, 1.5], [14, 0, -0.7, 2, 0.6, 1.3], [17, 0, -0.6, 1.5, 0.6, 1.1], [18.6, 0, -0.5, 0.8, 0.5, 0.7]]),
      ell('tongue', [0, 0.1, 7.6], [1.3, 0.55, 5.4]),
      S('spike', [[0.6, -1.4, 15.6], [0.8, -2.9, 14.4], [0.8, -4.6, 12.2]], 0.75), S('spike', [[2.6, -1.4, 6], [3.6, -2.6, 3.4], [4.4, -3.8, 0.2]], 0.8),
      S('spike', [[3.3, -0.8, 2], [4.9, -1.5, -0.8], [6.2, -1.9, -4]], 0.85),
      ...teeth,
    ],
    paint(q) {
      const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : claw(q, 0.4 + t * 0.6);
      if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, t);
      if (q.tag === 'tongue') return q.d > 0 ? 0 : tone(VIOLET, 0.4 + q.ny * 0.3 - (abs(q.x) < 0.3 ? 0.3 : 0));
      if (q.ny > 0.5 && q.y > -0.7 && q.x < 2.7) return q.d > 0 ? 0 : q.z < 5 ? HEART[0] : tone(MAW, 0.55);
      if (q.ny < -0.3 && q.x < 2.4) return band(q, 40 - q.z, { len: 1.9, lip: 0.35 });
      return slate(q, 40 - q.z, q.y, { len: 1.9, wide: 1.6, lip: 0.35, lvl: 0.02 });
    },
  });
}

/** The left antler: one beam swept up and back, four tines standing from it. */
function antler() {
  const S = (pts, r0, r1 = 0.36) => path('shard', pts, r0, r1, { hard: true });
  return carveForm({
    K: 2.2, box: [0, 17, 1.6, 27, -17, 4], pivot: [0, 0, 0], blend: 0.8, shell: 0, core: 0x1a62e0,
    shapes: [
      S([[2.2, 2.8, 1.4], [3.9, 7, -1.6], [6.4, 11.6, -5.6], [9.4, 16.6, -9.8], [12.8, 22.8, -14]], 1.6, 0.6),
      S([[3.6, 6.2, -1], [3.6, 9.4, 0.4], [3.9, 12.4, 0.8]], 1.05), S([[5.2, 9.6, -3.8], [5, 13.2, -3.6], [5.2, 17, -4.2]], 1.08),
      S([[7.6, 13.6, -7.2], [7.6, 17, -7.8], [8.2, 20.6, -9.4]], 1.02), S([[8.2, 14.8, -8], [11.2, 16.4, -11], [15, 18.4, -14.2]], 1.02),
    ],
    paint: (q) => (q.d > 0 ? 0 : crystal(q, clamp01((q.y - 3) / 18 + (q.shape.along(q.x, q.y, q.z) - 0.5) * 0.24))),
  });
}

/* ------------------------------------------------------------ limbs ------------------------------------------------------------ */

const limbSlate = (q, r, o) => slate(q, 40 - q.y, girth(q.x, q.z, r), { len: 2.5, wide: 2.3, lip: 0.5, ...o });
const boneBox = (r, L, more = 0) => [-r - 1.4, r + 1.4, -L - r - 1, r + 3, -r - 2 - more, r + 2 + more];
/** One bone of a leg, hanging down -y: `r0` to `r1` thick, with its muscles and what stands out of it. */
function bone(L, r0, r1, flesh, spikes, { gem = 0, seed = 0, more = 4 } = {}) {
  return carveForm({
    K: 2, box: boneBox(Math.max(r0, ...flesh.map((f) => f.r || 0)), L, more), blend: 1.8, shell: 0.55, core: CORE,
    shapes: [path('hide', [[0, 0.3, 0], [0, -L, 0]], r0, r1), ...flesh.map((f) => ell('hide', f.c, f.s)), ...spikes.map((s) => path(s.lit ? 'fin' : 'spike', s.at, s.r, 0.28, { hard: true }))],
    paint(q) {
      if (q.tag === 'fin' || q.tag === 'spike') return q.d > 0 ? 0 : (q.tag === 'fin' ? crystal : spike)(q, q.shape.along(q.x, q.y, q.z));
      return limbSlate(q, (r0 + r1) / 2, { gem, seed });
    },
  });
}
const upperArm = () => bone(FORE.upper, 3.1, 2.3, [{ c: [0.3, -2.6, 0.5], s: [3.1, 4.8, 3.6], r: 3.6 }], [{ at: [[0, -8.6, -1.4], [0, -8.2, -4], [0, -6.8, -7]], r: 1.1 }], { gem: 0.64, seed: 11 });
const lowerArm = () => bone(FORE.lower, 2.35, 1.7, [{ c: [0, -2.4, 0.4], s: [2.4, 3.6, 2.7] }], [{ at: [[0, -2.4, -1.6], [0, -1.8, -3.8], [0, -0.2, -6]], r: 0.9 }, { at: [[0, -5.6, -1.2], [0, -5, -3.2], [0, -3.6, -5]], r: 0.75 }], { gem: 0.76, seed: 12 });
const palm = () => bone(FORE.palm, 1.8, 1.35, [], [], { seed: 13, more: 0 });
const thigh = () => bone(HIND.upper, 3.9, 2.5, [{ c: [0.2, -3.4, -0.2], s: [3.5, 6, 4.9], r: 4.9 }], [{ at: [[0, -10.6, 1.4], [0, -10.4, 3.4], [0, -8.8, 5.6]], r: 1.05, lit: true }], { gem: 0.66, seed: 14 });
const shank = () => bone(HIND.lower, 2.55, 1.6, [{ c: [0, -2.8, -0.9], s: [2.3, 4.2, 2.8] }], [{ at: [[0, -6.2, -1], [0, -5.8, -3], [0, -4.4, -5]], r: 0.75 }], { seed: 15 });
const hock = () => bone(HIND.palm, 1.75, 1.35, [], [{ at: [[0, -0.2, -1], [0, 0.6, -3.2], [0, 2.2, -5]], r: 0.95 }], { seed: 16, more: 2 });

/** A foot on its joint, `k` big: three long toes and one behind, ivory claws arched so that their points touch down. */
function foot(k) {
  const y0 = -1.7 / k;
  const toes = [[-1.75, 0.92], [0, 1.08], [1.75, 0.92]].flatMap(([x, l]) => [
    path('toe', [[x * 0.6, 0.1, 0.4], [x * 1.25, 0.5, 2.8 * l], [x * 1.55, -0.45, 5 * l]], 1.2, 0.95, { hard: true }),
    path('claw', [[x * 1.55, 0, 4.9 * l], [x * 1.75, 0.35, 7.2 * l], [x * 1.86, y0 + 0.25, 9.2 * l]], 0.8, 0.16, { hard: true, flat: 0.8 }),
  ]);
  const M = carveForm({
    K: 2.4, box: [-5, 5, y0, 3.6, -7, 11], blend: 1, shell: 0.4, core: CORE,
    shapes: [ell('hide', [0, 0, 0.3], [2.2, 1.7, 2.4]), ...toes, path('toe', [[0, 0.2, -1], [0, -0.1, -2.8]], 1, 0.8, { hard: true }), path('claw', [[0, 0.1, -2.6], [0, 0.4, -4.6], [0, y0 + 0.25, -6]], 0.68, 0.14, { hard: true })],
    paint(q) {
      if (q.tag === 'claw') return q.d > 0 ? 0 : claw(q, q.shape.along(q.x, q.y, q.z));
      return slate(q, 20 + q.z, q.x + 20, { len: 1.7, wide: 1.7, lip: 0.36, lvl: 0.02, seed: 17 });
    },
  });
  M.res /= k;
  return M;
}

/* ------------------------------------------------------------ the wing's bones ------------------------------------------------------------ */

function wingBone(L, r0, r1, spikes, seed) {
  return carveForm({
    K: 2, box: [-r0 - 1, L + r1 + 1, -4, 6, -7, 6], blend: 1, shell: 0.5, core: CORE,
    shapes: [path('hide', [[0, 0, 0], [L, 0, 0]], r0, r1), ...spikes.map(([pts, r]) => path('spike', pts, r, 0.28, { hard: true }))],
    paint(q) {
      if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, q.shape.along(q.x, q.y, q.z));
      return slate(q, 40 + q.x, girth(q.z, q.y, (r0 + r1) / 2) + 20, { len: 2.7, wide: 2, lip: 0.45, lvl: 0.03, seed });
    },
  });
}
const wingArm = () => wingBone(WING.arm, 2.5, 1.8, [[[[12, 0.6, -0.6], [13, 1.9, -2.8], [13.4, 4, -5.6]], 1.05]], 21);
const wingFore = () => wingBone(WING.fore, 1.85, 1.35, [[[[4, 0.6, 0.8], [3.4, 2.1, 2.4], [2, 4, 3.4]], 0.75], [[[10, 0.5, 0.7], [9.4, 1.9, 2.2], [8, 3.6, 3]], 0.7]], 22);
function wingHand() {
  return carveForm({
    K: 2, box: [-4, 7, -3, 6, -5, 10], blend: 1, shell: 0.45, core: CORE,
    shapes: [
      ell('hide', [0.4, 0, 0], [2, 1.7, 2]), path('hide', [[0.4, 0, 0], [3.6, 0, -1]], 1.35, 1),
      path('claw', [[0.6, 0.3, 1], [1.8, 1.6, 4.2], [4, 1.2, 7.6]], 0.95, 0.18, { hard: true }), path('spike', [[-0.6, 0.8, 0.2], [-1.4, 2.6, 0.4], [-3, 4.6, 0]], 0.85, 0.28, { hard: true }),
    ],
    paint(q) {
      if (q.tag === 'claw') return q.d > 0 ? 0 : claw(q, q.shape.along(q.x, q.y, q.z));
      if (q.tag === 'spike') return q.d > 0 ? 0 : spike(q, q.shape.along(q.x, q.y, q.z));
      return slate(q, 20 + q.x, girth(q.z, q.y, 1.7) + 20, { len: 1.8, wide: 1.7, lip: 0.4, lvl: 0.04, seed: 23 });
    },
  });
}

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

let KIND = null;
/** The dragon's pieces, carved the first time one is needed and shared by all of them: `geos[id]` = { solid, glow }. */
export function darksycleForm() {
  KIND ||= joinForms([], U, [
    ['haunch', haunch], ['chest', chest],
    ...NECK.map((_, i) => [`neck${i}`, () => neckPart(i), { angle: NECK_LIE[i] }]),
    ['head', skull], ['head', antler, { twin: 'head' }], ['jaw', jawbone],
    ...TAIL.map((_, i) => [`tail${i}`, () => tailPart(i), { angle: TAIL_LIE[i] }]), ['blade', tailBlade, { angle: TAIL_LIE[7] }],
    ['upperArm', upperArm], ['lowerArm', lowerArm], ['palm', palm], ['paw', () => foot(1)],
    ['thigh', thigh], ['shank', shank], ['hock', hock], ['foot', () => foot(1.12)],
    ['wingArm', wingArm], ['wingFore', wingFore], ['wingHand', wingHand],
  ]);
  return KIND;
}
/** What his wings are made of (src/entities/dragonSail.js): violet skin in panes, dark along the bones, between slate fingers. */
const MEMBRANE = [0x1a0730, 0x2a0c4c, 0x40146e, 0x581e94, 0x722cba];
const FINGER = [SLATE[2], SLATE[3], SLATE[4], SLATE[5], mix(SLATE[5], IVORY[1], 0.3)];
const WINGS = {
  ...WING, long: [40, 38.5, 34, 28], wide: [0.02, 0.56, 1.12, 1.7], shut: [-0.05, 0.01, 0.07, 0.13], thick: (t) => 1.02 - 0.66 * t,
  flank: [4.7, 4.4, -13.5], web: [9, 15], apron: [13, 11], torn: 0.42,
  skin({ p, i, j, u, v }) {
    const lvl = 0.06 + 0.5 * Math.sin(u * Math.PI) * (0.45 + 0.55 * v) + (h1((i >> 1) + (j >> 1) * 17 + p * 97, 43) - 0.5) * 0.44 + (h1(i + j * 23 + p * 61, 44) - 0.5) * 0.3;
    return MEMBRANE[Math.max(0, Math.min(MEMBRANE.length - 1, Math.floor(lvl * MEMBRANE.length)))];
  },
  horn: ({ r, j, f }) => FINGER[Math.max(0, Math.min(4, Math.floor(1 + h1(r * 13 + j * 7 + f, 45) * 2.4 + (f === 0 ? 1 : 0))))],
};

/** His skeleton, as src/entities/dragonBody.js hangs it and src/entities/dragonMoves.js moves it. */
export const DARKSYCLE = {
  neck: NECK, neckLie: NECK_LIE, neckR: NECK_R, tail: TAIL, tailLie: TAIL_LIE, tailR: TAIL_R, fore: FORE, hind: HIND, wing: WINGS, jaw: JAW,
  // Where each part hangs: the body over the root, then from the body the chest, tail and hind legs, and the rest from the chest.
  at: { body: [0, 7, 0], chest: [0, 5, -2], neck: [0, 8.4, 15.4], tail: [0, 6.5, -20.6], fore: [6, 0.2, 9.5], hind: [5.2, 5.8, -12], wing: [4.4, 8, 8] },
  // How far the ground is below the root, where each pair of feet stands on it, and how far their claws reach, back and front.
  ground: 10, stance: { fore: [6.7, 8.6], hind: [6.3, -11.2] }, claws: { fore: [6.4, 9.6], hind: [6.4 * 1.12, 9.6 * 1.12] },
  // How thick the head lies on the floor, and how far down his body comes.
  skull: 7, throat: 4.4, fall: 15.4,
};
