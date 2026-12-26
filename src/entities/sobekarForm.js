import { hash3 } from '../engine/voxel.js';
import { both, carveForm, clamp01, ell, horn, joinForms, loft, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { scaled } from './scales.js';
import { GLOW } from './piratePaint.js';

/**
 * Sobekar, the River King, carved in pieces: a spinosaur, a thing half dragon and half crocodile. A skull as long as a boat,
 * low and narrow, pinched behind its tip where the longest teeth stand; a throat that fills like a pelican's; a deep body
 * carried level, long arms with a hook on each thumb, and as much tail again behind. River green going to black along the
 * back, barred, with rows of keeled plates in it, and ochre under. The sail along his back and the paddle of his tail are
 * living skin, drawn over him in src/entities/sobekar.js, which is also how he goes.
 *
 * One unit is SOBEK_U metres of the model, which is shown SOBEKAR_SCALE times as large; +z forward, x > 0 his left. Every
 * piece is carved about the joint it hangs from.
 */
const { sin, abs, floor, sqrt, atan2, hypot, min, max, PI } = Math;
export const SOBEK_U = 0.068;
/** Eighteen strides from his snout to the end of his tail. */
export const SOBEKAR_SCALE = 2.2;

const K = 2.15;
export const DEEP = [0x070c0c, 0x0f1817, 0x182624, 0x243632, 0x344b44];
const RIVER = [0x12201b, 0x1e342a, 0x2e4c39, 0x426649, 0x5c825a, 0x7c9e70];
const SILT = [0x2c3420, 0x4a5430, 0x6c7443, 0x8f945c, 0xb0b27c];
const OCHRE = [0x4e3a1e, 0x765a30, 0xa08048, 0xc6a86c, 0xe4cd98];
const THROAT = [0x4c1f16, 0x7a3a28, 0xa85c40, 0xcf8a64, 0xecbd94];
const PLATE = [0x0d1211, 0x1b2422, 0x303c37, 0x4e5e54, 0x788a78];
const MOUTH = [0x25070c, 0x4a1019, 0x7c2a35, 0xae5058, 0xd68084];
const TOOTH = [0x8a6e40, 0xc4aa74, 0xeadbb0, 0xfffae8];
const HOOK = [0x1d1812, 0x40331f, 0x75603a, 0xb0976a, 0xe2d0a4];
/** What the sail is dyed with, from its root to its rim. */
export const FLUSH = [0x1c2f2c, 0x2e3a2c, 0x5c2d16, 0x8a3a14, 0xb44d14, 0xd66a1c, 0xeb8f30];
export const RIM = 0x9c1512;

/** Where the pieces hang, in units: over the ground for the hips, and from what each hangs on for the rest. */
export const SOBEK_FORM = {
  hips: [0, 27.4, 0], chest: [0, -0.3, 12], neck: [0, 1.8, 12.6], nape: [0, 6.8, 6], head: [0, 6.6, 4.6], big: 1.22, jaw: [0, -1.9, 0.4],
  arm: [5.9, -5, 8.4], fore: 7.6, hand: 7, thigh: [6.2, -0.4, 0.4], shank: 10.8, hock: 10.6, toes: [0, -7.8, 4.8], pad: 1.8, pouch: [0, 1.2, 3.4],
  tail: [0, 0.6, -8.6], tails: [11.4, 11, 10.6, 10, 9.4, 8.6], sway: 2.2,
};
const F = SOBEK_FORM;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const HIPS = F.hips;
const CHEST = add(HIPS, F.chest);
const NECK = add(CHEST, F.neck);
const NAPE = add(NECK, F.nape);
const TAIL = [add(HIPS, F.tail)];
for (let i = 0; i < 5; i++) TAIL.push(add(TAIL[i], [0, 0, -F.tails[i]]));

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.5, top: 0.26, fold: 0.34, mottle: 0.14, size: 3, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** A dark bar down him, broad over the spine and drawn out to a point before it is under him: 2 inside one, 1 on its edge, 0 off it. */
function bar(z, v, side) {
  const P = 8.4;
  const s = z + sin(v * 4.6 + side) * 1.2 + (vnoise(z * 0.16, v * 2.4, side, 82) - 0.5) * 2.2;
  const c = floor(s / P);
  const to = 0.56 + hash3(c, side, 2, 83) * 0.24;
  if (v > to) return 0;
  const w = (1.7 + hash3(c, side, 3, 83) * 0.8) * (1 - (v / to) ** 1.6) + 0.2;
  const off = abs(s - (c + 0.5) * P);
  return off < w ? 2 : off < w + 0.55 ? 1 : 0;
}
/** What the river has seen of him: [side, z, y, z, y], long healed. */
const MARKS = [[1, 17, 30, 11.4, 21.6], [1, 19.4, 29, 13.8, 20.8], [1, 21.6, 28, 16.2, 20.2], [-1, 4, 30, -3.4, 24], [-1, 1.4, 31, -6, 24.6]];
function mark(x, y, z) {
  for (const [side, z0, y0, z1, y1] of MARKS) {
    if (x * side < 1) continue;
    const [a, b] = [z1 - z0, y1 - y0];
    const t = clamp01(((z - z0) * a + (y - y0) * b) / (a * a + b * b));
    if (hypot(z - z0 - a * t, y - y0 - b * t) < 0.5 * sqrt(t * (1 - t)) * 2) return true;
  }
  return false;
}

/** The hide at a point of the whole beast. `v` is 0 along his back and 1 under him. */
function hide(q, x, y, z, v, run, round, o = {}) {
  const side = x >= 0 ? 1 : 6;
  if (v > (o.belly ?? 0.76) + (vnoise(z * 0.3, side, 0, 84) - 0.5) * 0.08) return scaled(q, run, x + 9, { ramp: o.throat ? THROAT : OCHRE, size: 1.9, wide: 60, lip: 0.16, seed: 3 });
  if (mark(x, y, z)) return q.d > -0.12 ? 0 : toneAt(SILT, lit(q, 0.16));
  const n = (vnoise(z * 0.14, y * 0.16, x * 0.15 + side, 85) - 0.5) * 0.26 + (vnoise(z * 0.5, y * 0.5, x * 0.5, 86) - 0.5) * 0.08;
  const cut = o.bars === false ? 0 : bar(z, v, side);
  const ramp = cut === 2 ? DEEP : v + n < 0.16 ? DEEP : v + n > (o.silt ?? 0.64) ? SILT : RIVER;
  return scaled(q, run, round, { ramp, size: o.size || 1.5, wide: o.wide || 1.5, lip: 0.16, seed: 5, more: cut === 1 ? 0.2 : 0 });
}
const plated = (q) => (q.d > 0 ? 0 : toneAt(PLATE, clamp01(lit(q, -0.02) + (q.shape.along ? (q.shape.along(q.x, q.y, q.z) - 0.4) * 0.34 : 0))));
const clawed = (q) => (q.d > 0 ? 0 : toneAt(HOOK, clamp01(0.06 + q.shape.along(q.x, q.y, q.z) * 0.66 + q.ny * 0.16)));

/** His trunk and tail. `mid` is how high the middle of it is and `r` how far it is round. */
const trunk = (at, mid, r, o) => (q) => {
  if (q.tag === 'plate') return plated(q);
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const round = atan2(abs(x), y - (typeof mid === 'function' ? mid(z) : mid));
  return hide(q, x, y, z, clamp01(round / 2.7), 80 - z, round * r + (x < 0 ? 60 : 0), o);
};
/** Keeled plates in rows down both sides of the spine. `on(z, k)` is where the `k`th row lies: [x, y, how far it leans out]. */
const plates = (from, to, step, rows, on) => {
  const out = [];
  for (let z = from, i = 0; z > to; z -= step, i++) for (let k = 0; k < rows; k++) out.push(...both((s) => {
    const [x, y, lean] = on(z - (k & 1) * step * 0.5, k);
    const big = (1 - k * 0.14) * (0.86 + hash3(i, k, s, 88) * 0.3);
    return [horn('plate', [s * x, y, z - (k & 1) * step * 0.5], [s * lean, 1 - lean * 0.5, -1.1], 1.9 * big, 1.05 * big)];
  }));
  return out;
};

const hips = () => carveForm({
  K, box: [-10.4, 10.4, -9.6, 10.4, -11.4, 9.4], shell: 0.4, blend: 2.2, core: RIVER[1],
  shapes: [
    loft('hide', 'z', [[-10, 0, 0.6, 4.7, 4.9, 5], [-6.4, 0, 0.5, 5.7, 5.9, 6.4], [-2, 0, 0.2, 6.9, 6.7, 7.6], [2.6, 0, 0.1, 7.2, 6.8, 8], [6.6, 0, 0, 7, 6.8, 8], [8.4, 0, 0, 6.6, 6.5, 7.6]]),
    ...both((s) => [ell('hide', [s * 5.2, 1.2, 0], [3.1, 4.9, 6])]),
    // What the sail is rooted in.
    path('hide', [[0, 5.8, 9], [0, 6.2, 2], [0, 5.2, -7]], 1.9, 1.3),
    ...plates(7.6, -9.6, 3, 2, (z, k) => [3.2 + k * 2.1, 6 - k * 1.5 - max(0, -z) * 0.13, 0.4 + k * 0.3]),
  ],
  paint: trunk(HIPS, HIPS[1] - 0.6, 7),
});
const chest = () => carveForm({
  K, box: [-10.6, 10.6, -11.6, 10.4, -10.8, 15.8], shell: 0.4, blend: 2.2, core: RIVER[1],
  shapes: [
    loft('hide', 'z', [[-9.8, 0, 0.2, 6.7, 6.6, 7.8], [-5, 0, 0, 7.4, 6.8, 9], [0, 0, 0, 7.8, 6.9, 9.7], [4.6, 0, 0.2, 7.5, 6.8, 9.3], [8.8, 0, 0.9, 6.3, 6.3, 7.8], [12.2, 0, 1.8, 5, 5.2, 5.6], [14.4, 0, 2.6, 3.9, 4, 4.2]]),
    ...both((s) => [ell('hide', [s * 5.4, -2, 7.8], [3, 5.8, 4.6], { rot: [0.3, 0, 0] }), ell('hide', [s * 2.8, -4.6, 6], [3, 3.2, 5])]),
    ell('hide', [0, -6.2, 6], [3, 3, 6]),
    path('hide', [[0, 6.6, 10], [0, 6.3, 2], [0, 6.1, -9]], 1.5, 1.9),
    ...plates(10.6, -9.4, 3, 2, (z, k) => [3.3 + k * 2.2, 6.2 - k * 1.5 + max(0, z - 6) * 0.1, 0.4 + k * 0.3]),
  ],
  paint: trunk(CHEST, (z) => CHEST[1] - 1 + ramp01(18, 27, z) * 3.4, 7.6),
});
/** A length of his neck: round, with the plates of his nape down it and the skin of his throat under. */
const neckPiece = (at, pts, r0, r1, box, more, lean) => () => carveForm({
  K, box, shell: 0.4, blend: 1.8, core: RIVER[1],
  shapes: [path('hide', pts, r0, r1, { flat: 0.88 }), ...more],
  paint(q) {
    if (q.tag === 'plate') return plated(q);
    const [x, y, z] = [q.x, q.y + at[1], q.z + at[2]];
    const up = q.y - lean[0] - q.z * lean[1];
    const round = atan2(abs(x), up);
    return hide(q, x, y, z - (y - 29) * 0.6, clamp01(round / 2.7), 80 - q.z * 0.7 - q.y * 0.7, round * r0 + (x < 0 ? 60 : 0), { belly: 0.66, throat: true, silt: 0.6 });
  },
});
const nuchal = (list) => list.flatMap(([y, z, k, x = 1.5]) => both((s) => [horn('plate', [s * x, y, z], [s * 0.42, 1, -0.8], 2.1 * k, 1.2 * k)]));
const neck = neckPiece(NECK, [[0, -2, -4.2], [0, 0.4, 0], [0, 4, 3.6], [0, 7, 6]], 5.3, 4, [-6.6, 6.6, -8.4, 13, -9.8, 10.6], [
  ...both((s) => [path('hide', [[s * 2, 0, -4], [s * 2.4, 3.4, 0.4], [s * 2, 7, 4]], 2.6, 2.1)]),
  ...nuchal([[4.8, -3.2, 1.1], [6.8, -0.6, 1.1], [9, 1.6, 1]]),
], [-0.4, 1]);
const nape = neckPiece(NAPE, [[0, -1.4, -1.2], [0, 2, 1.2], [0, 5, 3], [0, 6.4, 4.8]], 4.1, 3.3, [-5.6, 5.6, -6.4, 11.4, -6.4, 9.4], nuchal([[3.6, -2.2, 0.96, 1.4], [6, -0.8, 0.92, 1.3], [8, 0.6, 0.84, 1.2]]), [-0.2, 1.2]);
/** The skin under his jaw: slack, and as big as he needs it. */
const pouch = () => carveForm({
  K, box: [-3.8, 3.8, -5, 3.4, -4.4, 7.6], shell: 0.3, blend: 1.4, core: THROAT[1],
  shapes: [ell('hide', [0, -0.6, 1.4], [2.5, 3, 5]), ell('hide', [0, 0.6, -1.4], [2.3, 2.6, 2.6])],
  paint(q) {
    const fold = abs(((q.x * 1.15 + 20) % 1) - 0.5);
    return flat(q, THROAT, (fold < 0.16 ? -0.2 : 0.04) + (q.y < -2 ? 0.1 : 0));
  },
});

const EYE = [2.95, 2.3, 4.7];
const teeth = (list, dir, r) => list.flatMap(([x, y, z, len, out = 0.16], i) => both((s) => [horn('tooth', [s * x, y, z], [s * out, dir, 0.1], len * (0.88 + 0.24 * hash3(i, s, dir + 3, 89)), r * (0.8 + len * 0.1), [-s * out * 0.8, 0, -0.3])]));
const head = () => carveForm({
  K: 2.8, box: [-5.8, 5.8, -5.4, 8.4, -5, 23.4], shell: 0.24, blend: 1.1, core: RIVER[1],
  shapes: [
    loft('hide', 'z', [[-3.6, 0, 0.6, 2.9, 2.9, 2.7], [-1, 0, 0.7, 4, 3.5, 3], [2, 0, 0.7, 4.05, 3.5, 2.6], [5, 0, 0.5, 3, 2.9, 2.1], [8, 0, 0.3, 2.25, 2.2, 1.8], [12, 0, 0, 1.85, 1.8, 1.55], [15.4, 0, -0.2, 1.42, 1.45, 1.2], [18, 0, -0.6, 2.25, 1.6, 1.5], [20.2, 0, -0.9, 2, 1.4, 1.35], [21.6, 0, -1.1, 1.1, 0.9, 0.9]]),
    ...both((s) => [
      // The muscles that shut it.
      ell('hide', [s * 3.3, -0.9, 0.2], [1.6, 2.6, 3.2]),
      // A brow like a gable over each eye, and the ridges that run from it down his snout.
      path('plate', [[s * 1.9, 3.1, 7.6], [s * 2.8, 3.6, 5], [s * 3.1, 3.5, 2.2], [s * 2.8, 3, 0]], 0.62, 0.7, { hard: true }),
      path('ridge', [[s * 1.5, 2.6, 8.6], [s * 1.2, 1.9, 12.6], [s * 0.8, 1.2, 15.4]], 0.6, 0.4, { hard: true }),
      ell('ridge', [s * 0.9, 1.4, 14], [0.5, 0.5, 0.9], { hard: true }),
      // Where the longest teeth are rooted the lip swells round them.
      ...[[2, -1.1, 17.4], [1.9, -1.3, 19.4], [2.3, -0.9, 9.6], [3, -0.9, 6]].map(([x, y, z]) => ell('hide', [s * x, y, z], [0.8, 0.8, 1])),
    ]),
    // A fluted crest between them.
    ...[[8.2, 3, 2], [6.6, 3.6, 3], [5, 3.9, 3.7], [3.4, 4, 3.6], [1.8, 3.9, 3]].map(([z, y, len]) => horn('crest', [0, y - 0.6, z], [0, 1, -0.45], len, 0.82, [0, 0, -0.5])),
    ...teeth([[1, -2, 21, 2.6, 0.1], [1.9, -2.1, 19.6, 3.9, 0.24], [2.15, -2, 17.8, 3.4, 0.24], [1.45, -1.3, 15.4, 1.5], [1.65, -1.3, 13.6, 1.9], [1.8, -1.4, 11.8, 2.4], [2, -1.5, 9.9, 3.1, 0.2], [2.3, -1.5, 8, 2.3], [2.7, -1.6, 6.2, 2.8, 0.2], [3.1, -1.7, 4.4, 1.9]], -1, 0.5),
  ],
  paint(q) {
    const { y, z } = q;
    const x = abs(q.x);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.2 + q.shape.along(q.x, y, z) * 0.62 + q.nz * 0.1));
    if (q.tag === 'plate') return plated(q);
    if (q.tag === 'ridge') return flat(q, PLATE, 0.1);
    if (q.tag === 'crest') {
      const t = q.shape.along(q.x, y, z);
      return q.d > 0 ? 0 : t > 0.86 ? RIM : toneAt(FLUSH, clamp01(0.2 + t * 0.8 + (x > 0.4 ? -0.1 : 0.06)));
    }
    if (y < -1.3 && q.ny < -0.5 && z > 1) return flat(q, MOUTH, z < 5 ? -0.24 : -0.04);
    // The eye, amber and slit, under its gable.
    const [ez, ey] = [z - EYE[2], y - EYE[1]];
    const e = hypot(ez / 1.35, ey / 1.05);
    if (x > 1.7 && e < 1) {
      if (q.d > 0) return 0;
      if (hypot(ez / 0.34, ey / 0.86) < 1) return 0x060504;
      return hypot(ez - 0.6, ey - 0.4) < 0.34 ? 0xfff2ba : (e > 0.72 ? 0xb06204 : 0xf5a814) | GLOW;
    }
    if (x > 1.7 && e < 1.5) return q.d > 0 ? 0 : 0x090b0a;
    if (x > 0.4 && x < 1.6 && hypot((z - 11.6) / 1, (y - 1.4) / 0.6) < 1) return q.d > -0.16 ? 0 : 0x070808;
    // Gums, where the lip has drawn off his teeth.
    if (y < -1.15 && z > 2.6) return flat(q, MOUTH, 0.06);
    const s = q.x > 0 ? 1 : 5;
    const v = clamp01((3.4 - y) / 5.4);
    // A scar over his snout.
    if (abs(z - 13.2 - q.x * 0.9) < 0.34 && y > -0.2) return q.d > -0.14 ? 0 : toneAt(SILT, lit(q, 0.2));
    const n = (vnoise(z * 0.4, y * 0.4, s, 90) - 0.5) * 0.3;
    const dark = z > 3 && sin(z * 1.25 + y * 0.6) > 0.72 && v < 0.62;
    const ramp = v + n > 0.7 ? OCHRE : dark || v + n < 0.22 ? DEEP : v + n > 0.52 ? SILT : RIVER;
    return scaled(q, 30 - z, atan2(x, y) * 3.4, { ramp, size: 1.15, wide: 1.1, lip: 0.12, seed: 6 });
  },
});
const jaw = () => carveForm({
  K: 2.8, box: [-4.6, 4.6, -4, 4.2, -4, 22], shell: 0.18, blend: 1, core: OCHRE[1],
  shapes: [
    loft('hide', 'z', [[-2.8, 0, -0.2, 2.8, 1.5, 1.8], [0.8, 0, -0.5, 3.35, 1.2, 2.1], [5, 0, -0.5, 2.4, 0.95, 1.7], [10, 0, -0.4, 1.7, 0.85, 1.3], [14.8, 0, -0.5, 1.25, 0.8, 1.05], [17.4, 0, -0.7, 1.9, 0.95, 1.2], [19.6, 0, -0.8, 1.35, 0.85, 1]]),
    path('tongue', [[0, 0.5, 0], [0, 0.7, 5], [0, 0.6, 11]], 1.1, 0.6, { flat: 1.3 }),
    ...teeth([[0.9, 0, 19.4, 2, 0.1], [1.7, 0.1, 17.9, 3, 0.26], [1.7, 0.1, 16.3, 2.4, 0.24], [1.3, 0.2, 13.6, 1.3], [1.5, 0.2, 11.7, 1.6], [1.75, 0.2, 9.7, 1.9], [2, 0.2, 7.6, 1.8], [2.4, 0.2, 5.6, 1.5]], 1, 0.46),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.2 + q.shape.along(q.x, q.y, q.z) * 0.62));
    if (q.tag === 'tongue') return flat(q, MOUTH, 0.24);
    if (q.ny > 0.5 && q.y > -0.4) return flat(q, MOUTH, -0.14);
    if (q.y > -0.25 && q.z > 2) return flat(q, MOUTH, 0.06);
    const under = q.y < -1.2 || q.ny < -0.5;
    return scaled(q, 30 - q.z, q.x * 1.2 + 9, { ramp: under ? (q.z < 7 ? THROAT : OCHRE) : SILT, size: 1.25, wide: 1.2, lip: 0.1, seed: 6 });
  },
});

/* Arms and legs: each hangs straight down from its joint. The left ones; the right are mirrored. */
const limb = (shapes, box, at, o = {}) => () => carveForm({
  K: o.K || K, box, shell: 0.4, blend: 1.2, core: RIVER[1], shapes,
  paint(q) {
    if (q.tag === 'claw') return clawed(q);
    if (q.tag === 'plate') return plated(q);
    if (q.y < (o.floor ?? -99)) return 0;
    if (q.tag === 'skin') return flat(q, SILT, (hypot(q.x, q.z) * 1.4) % 1 < 0.3 ? -0.16 : 0.02);
    const a = abs(atan2(q.x, q.z));
    const y = at[1] + q.y;
    const inside = q.nx < -0.5 && q.y < 1;
    const v = clamp01((HIPS[1] + 7 - y) / 50 + (inside ? 0.26 : 0));
    if (o.front && q.nz > 0.45 && abs(q.x) < o.front) return scaled(q, 40 - q.y + q.z * 0.6, q.x + 9, { ramp: SILT, size: 1.5, wide: 40, lip: 0.24, seed: 7 });
    return hide(q, 9 + at[0], y, q.z * 1.1 + at[2] + (at[1] - y) * 0.5, v, 60 - y, a * (o.r || 3), { belly: 2, silt: o.silt ?? 0.74, bars: o.bars, size: o.size, wide: o.wide });
  },
});
const ARM = add(CHEST, F.arm);
const upper = limb([
  loft('hide', 'y', [[-8.2, 0, 0, 1.75, 1.8, 1.8], [-5, 0.1, 0.1, 2.1, 2.2, 2.4], [-1.8, 0, 0, 2.7, 3, 3], [1.6, -0.3, 0, 2.4, 2.9, 2.9]]),
], [-4, 4, -9.8, 4.6, -4.2, 4.2], ARM, { K: 2.5, size: 1.2, wide: 1.2 });
const fore = limb([
  loft('hide', 'y', [[-7.4, 0, 0, 1.35, 1.45, 1.45], [-4.6, 0, 0, 1.75, 1.9, 1.8], [-1.4, 0, 0, 2.15, 2.2, 2.2], [0.8, 0, 0, 1.8, 1.8, 1.8]]),
  // A row of plates down the outside of it.
  ...[-0.6, -2.6, -4.6].map((y, i) => horn('plate', [0.7, y, -1.5 + i * 0.12], [0.5, 0.5, -1], 1.7 - i * 0.2, 0.8)),
], [-3.4, 3.6, -9, 3, -4.4, 3.4], add(ARM, [0, -F.fore, 0]), { K: 2.5, size: 1.2, wide: 1.2 });
/** Three fingers: two that grip, and the thumb with its hook, as long as his forearm, on the inside of the hand. */
const hand = limb([
  ell('hide', [0, -1, 0.2], [1.5, 1.8, 1.7]),
  ...[[0.9, -0.5, 3.2], [0.2, -1.5, 2.8]].flatMap(([x, z, len]) => [
    path('hide', [[x * 0.6, -1.6, z * 0.6], [x, -3.4, z + 0.3], [x, -5, z + 0.1]], 0.92, 0.7),
    horn('claw', [x, -4.8, z + 0.1], [0, -1, 0.2], len, 0.66, [0, 0, -1.4]),
  ]),
  path('hide', [[-0.5, -0.8, 1.2], [-1, -2.2, 2.4], [-1.1, -3.4, 2.9]], 1.2, 1),
  path('claw', [[-1.1, -3, 2.8], [-1.2, -5, 3.5], [-1.2, -7, 3.3], [-1.1, -8.8, 2], [-1, -9.7, 0.6]], 1.08, 0.2, { hard: true }),
], [-3, 3, -10.6, 2, -4.2, 5.4], add(ARM, [0, -F.fore - F.hand, 0]), { K: 2.7, size: 1.1, wide: 1.1, bars: false });
const THIGH = add(HIPS, F.thigh);
const thigh = limb([
  loft('hide', 'y', [[-11.4, 0, 0.2, 2.8, 2.8, 2.8], [-7.8, 0.1, 0.4, 3.5, 3.9, 4], [-3, 0.1, 0.2, 4.3, 5.6, 5.7], [1, -0.4, 0, 3.9, 6, 6], [4.4, -1.2, -0.2, 2.3, 4.2, 4.2]]),
], [-5.8, 5.8, -13.6, 7, -7.2, 7.2], THIGH, { r: 5 });
const shank = limb([
  loft('hide', 'y', [[-11.8, 0, 0, 1.8, 1.9, 1.9], [-8, 0, -0.1, 2, 2.2, 2.3], [-3.4, 0, -0.4, 2.9, 2.9, 3.9], [-0.4, 0, 0, 3.1, 3.1, 3.1], [1.6, 0, 0, 2.6, 2.5, 2.5]]),
], [-4.2, 4.2, -13.6, 3.8, -5.4, 4.4], add(THIGH, [0, -F.shank, 0]), { r: 3 });
const meta = limb([
  path('hide', [[0, 0.3, -0.2], [0, -4, 2.2], [0, -7.8, 4.8]], 1.75, 2.1, { flat: 1.12 }), ell('hide', [0, 0.1, -0.8], [1.7, 2.2, 1.9]),
], [-4.4, 4.4, -11, 3.6, -4.4, 8.2], add(THIGH, [0, -F.shank - F.hock, -2]), { front: 2, bars: false, floor: F.toes[1] - F.pad + 0.1 });
/** Long flat toes with skin between them: he swims as well as he walks. */
const toes = limb([
  ell('hide', [0, 0.4, -0.2], [2.7, 2, 2.6]),
  ...[[2, 1.9, 5.4], [0, 0, 7], [-2, -1.8, 5.4]].flatMap(([x, out, len]) => [
    path('hide', [[x * 0.7, 0.2, 0.8], [x + out * 0.6, 0, len * 0.55], [x + out, -0.7, len]], 1.45, 1.1, { flat: 1.1 }),
    ell('hide', [x + out * 0.6, 0.3, len * 0.6], [1.45, 1.2, 1.3]),
    horn('claw', [x + out, -0.6, len + 0.5], [out * 0.2, -0.1, 1], 3, 1.02, [0, -0.7, 0]),
  ]),
  ...both((s) => [ell('skin', [s * 1.9, -1.1, 3.4], [1.7, 0.5, 2.6], { rot: [0, s * 0.3, 0], hard: true })]),
  path('hide', [[-1, 0, -1.4], [-1.4, -0.5, -3]], 0.95, 0.66), horn('claw', [-1.4, -0.5, -3], [0, -0.4, -1], 1.6, 0.56),
], [-6.4, 6.4, -F.pad, 3.6, -6.2, 12], [THIGH[0], F.pad, 2], { K: 2.5, floor: -F.pad, front: 2.4, bars: false });

/** Half how thick his tail is, from its root to its end: deep, and narrow from side to side. */
export const TAIL_R = [5.3, 4.5, 3.7, 2.9, 2.1, 1.3, 0.5];
const NARROW = 0.74;
const tail = (i) => () => {
  const at = (z) => TAIL_R[i] + (TAIL_R[i + 1] - TAIL_R[i]) * (-z / F.tails[i]);
  return carveForm({
    K, box: [-6, 6, -6.4, 8, -F.tails[i] - 1.6, 2.6], shell: 0.4, blend: 1, core: RIVER[1],
    shapes: [
      path('hide', [[0, 0, 1], [0, 0, -F.tails[i]]], TAIL_R[i] + 0.1, TAIL_R[i + 1], { flat: NARROW }),
      ...(i < 5 ? plates(-0.8, -F.tails[i] + 0.6, 2.8 - i * 0.2, i < 3 ? 2 : 1, (z, k) => [at(z) * (0.36 + k * 0.28) * NARROW * 1.2, at(z) * (0.86 - k * 0.24), 0.5 + k * 0.4]).map((s) => s) : []),
    ],
    paint: trunk(TAIL[i], TAIL[i][1], TAIL_R[i] + 0.4, { belly: 0.82 }),
  });
};

let form = null;
export function sobekarForm() {
  return form ||= joinForms([], SOBEK_U, [
    ['hips', hips], ['chest', chest], ['neck', neck], ['nape', nape], ['pouch', pouch], ['head', head], ['jaw', jaw],
    ['armL', upper, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['metaL', meta, { twin: 'metaR' }], ['toesL', toes, { twin: 'toesR' }],
    ['tailA', tail(0)], ['tailB', tail(1)], ['tailC', tail(2)], ['tailD', tail(3)], ['tailE', tail(4)], ['tailF', tail(5)],
  ]);
}

/* ------------------------------------------------------------ the sail ------------------------------------------------------------ */

/** The spines of his sail: [the piece it stands on (0 hips, 1 chest), where along it, how high the back is there, how tall it is]. */
export const SPINES = 19;
export const SAIL = Array.from({ length: SPINES }, (_, r) => {
  const t = r / (SPINES - 1);
  const z = 25 - t * 36;
  const fore = z > 6;
  // Highest over his shoulders and again over his hips, with a dip between.
  const tall = 29 * sin(PI * min(1, 0.07 + t * 0.89)) ** 0.62 * (1 - 0.15 * Math.exp(-(((t - 0.52) / 0.1) ** 2)));
  return [fore ? 1 : 0, fore ? z - CHEST[2] : z, 6.1 + (z > 20 ? (z - 20) * 0.28 : z < -4 ? (z + 4) * 0.2 : 0), max(3, tall)];
});
/** The rays of the paddle on his tail, along the top of it and under: [which length, where along it, how far out, how long]. */
export const PADDLE = Array.from({ length: 23 }, (_, r) => {
  const t = r / 22;
  const far = t * F.tails.reduce((a, b) => a + b, 0);
  let i = 0;
  let z = far;
  while (i < 5 && z > F.tails[i]) z -= F.tails[i++];
  const R = TAIL_R[i] + (TAIL_R[i + 1] - TAIL_R[i]) * min(1, z / F.tails[i]);
  return [i, -z, R, 3 + 8.4 * sin(PI * min(1, 0.02 + t * 0.94)) ** 1.3 * (0.66 + t * 0.6)];
});
