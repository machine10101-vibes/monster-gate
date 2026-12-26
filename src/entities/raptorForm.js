import { hash3 } from '../engine/voxel.js';
import { both, carveForm, clamp01, ell, horn, joinForms, loft, path, ramp01, shine, toneAt, vnoise, web } from './giantForm.js';
import { scaled, scaleAt } from './scales.js';
import { GLOW } from './piratePaint.js';

/**
 * The Battle Raptor, carved in pieces: a lean hunter as long as two men, all neck and tail, in olive and khaki broken
 * with bark-brown bars and old red scars. Slabs of grey stone lie down its spine with spines standing out of them, a fan
 * of a crest opens on its skull, and it carries the great sickle of its foot up off the ground. How it goes is in
 * src/entities/raptor.js.
 *
 * One unit is 0.05 m; +z forward, x > 0 its left. Every piece is carved about the joint it hangs from.
 */
const { sin, cos, abs, floor, sqrt, atan2, hypot, max, min } = Math;
const K = 2;
const OLIVE = [0x181f0b, 0x2a3712, 0x3f5218, 0x576e22, 0x738a30, 0x90a648];
const KHAKI = [0x40300f, 0x65501c, 0x8a7030, 0xab8f48, 0xc9b06c];
const BARK = [0x120b06, 0x22140a, 0x36210f, 0x4e3218, 0x694626];
const PALE = [0x80653a, 0xa98a54, 0xceb079, 0xe8d3a0, 0xf7ebc6];
const STONE = [0x202329, 0x383d45, 0x565d67, 0x79818c, 0x9ea7b0, 0xc3cad0];
const SCAR = [0x3c0808, 0x6e100e, 0xa3211a, 0xcb3d2c];
const WEB = [0x4a0f0b, 0x7a1b12, 0xaa3018, 0xcf5024, 0xe57c3c];
const MOUTH = [0x2a0a10, 0x521520, 0x86303c, 0xb85560, 0xd97f84];
const TOOTH = [0xa08a5c, 0xd3bf92, 0xf0e4c2, 0xfffaea];
const CLAW = [0x0d0c0c, 0x1d1b1b, 0x34302e, 0x57504a, 0x8d847a];

/** Where the pieces hang, in units: over the ground for the hips, and from what each hangs on for the rest. */
export const RAPTOR_FORM = {
  hips: [0, 20.4, 0], chest: [0, 0.6, 7], neck: [0, 2.4, 8.2], nape: [0, 4.4, 3.4], head: [0, 3.1, 3.8], big: 1.5, jaw: [0, -1.3, 0.6], crest: [0, 2.7, -0.4],
  arm: [4.7, -2.4, 6], fore: 4.6, hand: 5, thigh: [4.5, 0.2, 0.6], shank: 8.4, hock: 9.2, toes: [0, -6.6, 4.4], pad: 1.4, sickle: [-1.7, 0.5, 0.6],
  tail: [0, 0.7, -6.6], tails: [8.6, 8.4, 8.2, 8.4],
};
const F = RAPTOR_FORM;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const HIPS = F.hips;
const CHEST = add(HIPS, F.chest);
const NECK = add(CHEST, F.neck);
const NAPE = add(NECK, F.nape);
const TAIL = [add(HIPS, F.tail)];
for (let i = 0; i < 3; i++) TAIL.push(add(TAIL[i], [0, 0, -F.tails[i]]));

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.52, top: 0.24, fold: 0.3, mottle: 0.14, size: 2.6, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** Which of its colours the hide is at a point of the whole beast: `v` 0 along its spine to 1 under its belly. */
function dapple(x, y, z, v) {
  const side = x >= 0 ? 0 : 5;
  const wob = (vnoise(z * 0.3, v * 3, side, 71) - 0.5) * 2.4;
  // Bars down from the spine, coming to points on the flank.
  const s = z * 0.98 + v * 3.4 + wob;
  const c = floor(s / 4.6);
  const end = 0.42 + hash3(c, side, 1, 72) * 0.34;
  if (v < end && abs(s - (c + 0.5) * 4.6) < 1.05 * sqrt(1 - v / end) + 0.12) return BARK;
  const n = vnoise(z * 0.21 + side, y * 0.24, x * 0.12, 73) + (vnoise(z * 0.7, y * 0.7, x * 0.7, 74) - 0.5) * 0.24;
  return n > 0.6 - v * 0.16 ? KHAKI : OLIVE;
}

/** Old wounds, as strokes from one point to another on a flank: [side, z, y, z, y, half as wide]. */
const WOUNDS = [
  [1, 12, 23.2, 7.6, 17.6, 0.5], [1, 8, 23, 11.6, 18.2, 0.42], [1, -3.4, 23.2, -7.6, 18.6, 0.46], [-1, 13.4, 22.6, 9, 17.4, 0.5], [-1, 10.8, 23.4, 7, 18.2, 0.42], [-1, 1, 24, -5.4, 20, 0.46],
  [-1, -3, 24.2, -1, 18.6, 0.4], [1, -15, 21.4, -19.6, 18.6, 0.4], [-1, -17, 22, -20.4, 18.8, 0.36],
];
function wound(x, y, z) {
  for (const [side, z0, y0, z1, y1, w] of WOUNDS) {
    if (x * side < 1) continue;
    const [a, b] = [z1 - z0, y1 - y0];
    const t = clamp01(((z - z0) * a + (y - y0) * b) / (a * a + b * b));
    const off = hypot(z - z0 - a * t, y - y0 - b * t);
    if (off < w * (0.5 + sqrt(t * (1 - t)) * 1.3)) return off < w * 0.42 ? 1 : 2;
  }
  return 0;
}

/** Its trunk and tail: stone down the spine, then hide, then the plates of its belly. `mid` is how high the middle of it is, `wide` how far the stone reaches round. */
const trunk = (at, mid, r, { wide = 0.72, spines = true } = {}) => (q) => {
  if (q.tag === 'spine') return flat(q, STONE, q.shape.along(q.x, q.y, q.z) * 0.36 - 0.1);
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const m = typeof mid === 'function' ? mid(z) : mid;
  const round = atan2(abs(x), y - m);
  const v = clamp01(round / 2.6);
  const run = 60 - z;
  if (spines) {
    // Slabs, a pair to each spine, their edges chipped.
    const edge = wide + (hash3(floor(run / 2.6), x > 0 ? 1 : 0, 2, 75) - 0.5) * 0.24;
    if (round < edge && q.ny > -0.2) {
      const s = scaleAt(run, round * r + (x < 0 ? 40 : 0), 2.6, r * 0.62, 7);
      const rim = min(s.at, 1 - s.at) * 2.6;
      if (q.d < (rim > 0.3 && s.side > 0.2 ? 0.62 : 0.16)) return toneAt(STONE, clamp01(lit(q, (s.id - 0.5) * 0.3 + (rim < 0.4 || s.side < 0.26 ? -0.26 : 0.02), { mottle: 0.3, size: 1.1 })));
      return 0;
    }
  }
  if (round > 2.18 + (vnoise(z * 0.4, x > 0 ? 1 : 4, 0, 76) - 0.5) * 0.3) return scaled(q, run, x + 9, { ramp: PALE, size: 1.7, wide: 40, lip: 0.12, seed: 3, more: ramp01(2.2, 2.6, round) * 0.08 });
  const w = wound(x, y, z);
  if (w) return q.d > 0 ? 0 : toneAt(SCAR, lit(q, w === 1 ? 0.12 : -0.2));
  return scaled(q, run, round * r, { ramp: dapple(x, y, z, v), seed: 5 });
};
/** Spines out of the slabs, longest over the shoulders. */
const spines = (zs, y, len) => zs.map((z, i) => horn('spine', [0, (typeof y === 'function' ? y(z) : y) - 0.5, z], [0, 0.9, -0.62], len[i], 0.72, [0, 0.4, 0.3]));

const hips = () => carveForm({
  K, box: [-7.6, 7.6, -7, 10, -10, 8.4], shell: 0.7, blend: 1.8, core: OLIVE[1],
  shapes: [
    loft('hide', 'z', [[-9, 0, 0.8, 3.08, 2.86, 2.64], [-6, 0, 0.4, 4.15, 3.74, 3.85], [-2, 0, 0, 5.36, 4.73, 4.95], [2, 0, 0, 5.49, 4.95, 5.17], [6, 0, 0.1, 5.36, 4.84, 5.17], [7.4, 0, 0.2, 4.96, 4.4, 4.73]]),
    ...both((s) => [ell('hide', [s * 3.6, 1.6, 0.4], [2.4, 3.1, 4.6])]),
    ...spines([5.2, 2.6, 0, -3.48, -5.72, -8.58], (z) => 4.8 - max(0, -z - 2) * 0.28, [4, 3.8, 3.6, 4.42, 3.3, 2.86]),
  ],
  paint: trunk(HIPS, 20.2, 5),
});
const chest = () => carveForm({
  K, box: [-7.8, 7.8, -8.6, 11, -7, 12], shell: 0.7, blend: 1.8, core: OLIVE[1],
  shapes: [
    loft('hide', 'z', [[-6, 0, -0.5, 5.09, 4.84, 4.84], [-2.4, 0, -0.4, 5.76, 5.06, 5.72], [1.6, 0, -0.3, 6.03, 5.06, 6.38], [5, 0, 0.4, 5.36, 4.62, 5.94], [8, 0, 1.6, 4.15, 3.74, 4.62], [10.4, 0, 2.8, 3.08, 2.86, 3.08]]),
    // The shoulder, and the keel of the breast.
    ...both((s) => [ell('hide', [s * 4.3, -1.4, 5.2], [2.2, 3.6, 3.2], { rot: [0.3, 0, 0] })]),
    ell('hide', [0, -3.8, 6.4], [2.4, 2.7, 3.2]), ell('hide', [0, 0.9, 9.4], [2.8, 3.4, 2.4]),
    ...spines([8.2, 5.6, 3, 0.54, -2.42, -5.28], (z) => 4.7 + max(0, z - 5) * 0.3, [3.6, 4.4, 4.8, 6.3, 4.95, 4.62]),
  ],
  paint: trunk(CHEST, (z) => 20.4 + ramp01(11, 18, z) * 3.4, 5.2),
});

/** Its neck in two lengths, bent like the neck of a jar. */
const neckPiece = (at, pts, r0, r1, box, sp) => () => carveForm({
  K, box, shell: 0.7, blend: 1.4, core: OLIVE[1],
  shapes: [path('hide', pts, r0, r1, { flat: 0.86 }), ...sp],
  paint(q) {
    if (q.tag === 'spine') return flat(q, STONE, q.shape.along(q.x, q.y, q.z) * 0.36 - 0.1);
    const t = q.shape.along(q.x, q.y, q.z);
    const run = 40 - (q.y + at[1]) - (q.z + at[2]) * 0.6;
    // Behind it is its back and before it its throat.
    const n = (q.nz * 0.8 - q.ny * 0.5);
    const round = atan2(abs(q.x), -(q.z - (pts[0][2] + (pts[pts.length - 1][2] - pts[0][2]) * t)) * 0.8 + (q.y - (pts[0][1] + (pts[pts.length - 1][1] - pts[0][1]) * t)) * 0.6);
    if (round < 0.8 && n < 0.3) {
      const s = scaleAt(run, round * 2.6 + (q.x < 0 ? 40 : 0), 2.2, 1.7, 7);
      const rim = min(s.at, 1 - s.at) * 2.2;
      return q.d < (rim > 0.3 && s.side > 0.2 ? 0.5 : 0.1) ? toneAt(STONE, clamp01(lit(q, (s.id - 0.5) * 0.3 + (rim < 0.4 || s.side < 0.26 ? -0.26 : 0.02)))) : 0;
    }
    if (round > 2.2) return scaled(q, run, q.x + 9, { ramp: PALE, size: 1.5, wide: 40, lip: 0.12, seed: 3 });
    return scaled(q, run, round * 2.6, { ramp: dapple(q.x + at[0], q.y + at[1], q.z + at[2] * 1.3 + q.y, clamp01(round / 2.6)), seed: 5, size: 1.4, wide: 1.3 });
  },
});
const neck = neckPiece(NECK, [[0, -1.6, -2.6], [0, 0, 0], [0, 2.4, 2.1], [0, 4.7, 3.6]], 4.3, 3.1, [-5, 5, -6.6, 9.4, -8.4, 8], [horn('spine', [0, 3.4, -1.9], [0, 0.72, -0.8], 3.4, 0.66, [0, 0.4, 0.3]), horn('spine', [0, 5.7, 0], [0, 0.72, -0.8], 3, 0.6, [0, 0.4, 0.3])]);
const nape = neckPiece(NAPE, [[0, -1, -0.8], [0, 1.6, 1.4], [0, 3, 3.2], [0, 3.3, 4.6]], 3.15, 2.8, [-4.2, 4.2, -5, 8, -5.6, 8], [horn('spine', [0, 3.3, -1.2], [0, 0.76, -0.8], 2.8, 0.55, [0, 0.4, 0.3])]);

const EYE = [2.3, 0.86, 3];
const teeth = (n, x, y, z0, z1, len, dir) => both((s) => Array.from({ length: n }, (_, i) => {
  const t = i / (n - 1);
  const z = z0 + (z1 - z0) * t;
  return horn('tooth', [s * x(z), y(z), z], [s * 0.12, dir, 0.1 - 0.2 * t], len * (0.72 + 0.5 * hash3(i, s, dir > 0 ? 1 : 2, 77)), 0.36, [0, 0, -0.2]);
}));
/** Its skull: long and narrow, a ridge over each eye, the mouth cut back past them. */
const head = () => carveForm({
  K: 3.1, box: [-4.6, 4.6, -4, 5.4, -3.4, 12.8], shell: 0.24, blend: 0.8, core: OLIVE[1],
  shapes: [
    loft('hide', 'z', [[-2.6, 0, 0.2, 1.74, 1.97, 1.97], [-0.6, 0, 0.2, 2.48, 2.44, 2.2], [1.6, 0, 0.2, 2.67, 2.44, 1.74], [4, 0, 0.1, 1.98, 2.03, 1.62], [7, 0, 0, 1.55, 1.57, 1.51], [9.6, 0, -0.1, 1.39, 1.45, 1.39], [11.2, 0, -0.3, 0.99, 1.1, 1.1]]),
    ...both((s) => [
      path('stone', [[s * 1.6, 2, 5.2], [s * 2.35, 2.4, 3.1], [s * 2.35, 2.7, 0.8]], 0.5, 0.72, { hard: true }),
      ell('hide', [s * 2.2, -0.8, 0.4], [0.95, 1.3, 1.8]),
      horn('stone', [s * 2.2, 2.5, 1], [s * 0.4, 0.5, -0.8], 2.2, 0.62),
    ]),
    // A bony boss on its nose.
    path('stone', [[0, 1.75, 5.6], [0, 1.55, 8.4], [0, 1.1, 10.4]], 0.62, 0.5, { hard: true }),
    ...teeth(6, (z) => 1.78 - (z - 3) * 0.08, () => -1.1, 2.6, 10.8, 1.5, -1),
  ],
  paint(q) {
    const x = abs(q.x);
    const { y, z } = q;
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.4 + q.shape.along(q.x, y, z) * 0.5 + q.nz * 0.1));
    if (q.tag === 'stone') return q.d > 0.06 ? 0 : toneAt(STONE, clamp01(lit(q, (hash3(floor(z * 0.9), floor(x), 3, 78) - 0.5) * 0.3)));
    if (y < -0.9 && q.ny < -0.45) return flat(q, MOUTH, z < 2 ? -0.3 : -0.06);
    // An amber eye round a tall pupil, in a dark socket.
    const [ez, ey] = [z - EYE[2], y - EYE[1]];
    const e = hypot(ez / 1.36, ey / 1.14);
    if (x > 1 && e < 1) {
      if (q.d > 0) return 0;
      if (hypot(ez / 0.36, ey / 0.72) < 1) return 0x080503;
      return hypot(ez - 0.62, ey - 0.4) < 0.3 ? 0xffe9a0 : (e > 0.74 ? 0xa84a04 : 0xf09010) | GLOW;
    }
    if (x > 1 && e < 1.44) return q.d > 0 ? 0 : 0x0c0a07;
    if (x > 0.5 && hypot((z - 10.2) / 0.5, (y - 0.35) / 0.32) < 1) return q.d > -0.1 ? 0 : 0x0c0806;
    // Lips, and a scar over one eye.
    if (y < -0.62) return flat(q, KHAKI, y < -0.95 ? -0.3 : 0);
    if (q.x > 0.6 && abs(z - 5.4 + (y - 0.4) * 1.1) < 0.24 && y > -0.4) return flat(q, SCAR, 0.1);
    if (q.x < -0.4 && (abs(z - 6.6 - (y - 0.4) * 1.2) < 0.22 || abs(z - 7.6 - (y - 0.4) * 1.2) < 0.2)) return flat(q, SCAR, 0.06);
    const v = clamp01(atan2(x, y) / 2.6);
    const bar = vnoise(z * 0.62, v * 2, q.x > 0 ? 1 : 5, 79) + (y < 0 ? 0.12 : 0);
    return scaled(q, z + 20, atan2(x, y) * 2.2, { ramp: bar > 0.66 ? KHAKI : bar < 0.3 ? BARK : OLIVE, size: 1, wide: 0.9, lip: 0.07, seed: 6 });
  },
});
const jaw = () => carveForm({
  K: 3.1, box: [-3, 3, -2.6, 2.4, -2.2, 11.4], shell: 0.14, blend: 0.6, core: PALE[1],
  shapes: [
    loft('hide', 'z', [[-1.4, 0, -0.2, 1.86, 0.88, 1.1], [1, 0, -0.3, 1.98, 0.77, 1.21], [4, 0, -0.3, 1.55, 0.66, 0.99], [7.4, 0, -0.2, 1.26, 0.61, 0.83], [10, 0, 0, 0.89, 0.55, 0.66]]),
    path('tongue', [[0, 0.25, 0.4], [0, 0.45, 4], [0, 0.4, 7.4]], 0.62, 0.36, { flat: 1.25 }),
    ...teeth(5, (z) => 1.6 - z * 0.075, () => 0.25, 2.6, 9.2, 1.1, 1),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.4 + q.shape.along(q.x, q.y, q.z) * 0.5));
    if (q.tag === 'tongue') return flat(q, MOUTH, 0.16);
    if (q.ny > 0.5 && q.y > -0.2) return flat(q, MOUTH, -0.2);
    if (q.y > -0.35) return flat(q, KHAKI, -0.1);
    return scaled(q, q.z + 20, q.x * 1.2 + 9, { ramp: PALE, size: 1.1, wide: 1.1, lip: 0.06, seed: 6, more: -0.04 });
  },
});
/** The fan on its skull, carved open: spines with a red skin between them. */
const crest = () => {
  const N = 7;
  const rib = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1);
    const a = 0.12 + t * 1.42;
    const len = 3.6 + sin(t * 2.5 + 0.35) * 1.9;
    const from = [0, -0.1 - t * 0.7, 2.4 - t * 4];
    return [from, [0, from[1] + cos(a) * len, from[2] - sin(a) * len]];
  });
  return carveForm({
    K: 3.1, box: [-1, 1, -2.6, 6.8, -9, 4], shell: 0, blend: 0.1, core: WEB[1],
    shapes: [
      ...rib.map(([a, b]) => path('rib', [a, b], 0.46, 0.2, { hard: true })),
      ...rib.slice(1).map(([a, b], i) => web('web', rib[i][0], rib[i][1], a, b, 0.4, { dip: 0.3 })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'rib') return toneAt(STONE, clamp01(0.36 + q.shape.along(q.x, q.y, q.z) * 0.5));
      const t = hypot(q.y + 0.4, q.z - 0.4) / 5.4;
      return t > 0.92 ? toneAt(BARK, 0.4) : toneAt(WEB, clamp01(0.1 + t * 0.8 + (vnoise(q.z * 0.9, q.y * 0.9, 0, 80) - 0.5) * 0.3));
    },
  });
};

/* Arms and legs: each hangs straight down from its joint. The left ones; the right are mirrored. */
const limb = (shapes, box, at, o = {}) => () => carveForm({
  K: o.K || K, box, shell: 0.5, blend: 0.9, core: OLIVE[1], shapes,
  paint(q) {
    if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(CLAW, clamp01(0.16 + q.shape.along(q.x, q.y, q.z) * 0.5 + q.ny * 0.24));
    if (q.y < (o.floor ?? -99)) return 0;
    const a = abs(atan2(q.x, q.z));
    const y = at[1] + q.y;
    if (o.plate) {
      // Stone down the front of the shin.
      const k = o.plate(q);
      if (k != null && k > 0) {
        const s = scaleAt(20 - q.y, a * 1.6 + (q.x < 0 ? 40 : 0), 2.1, 1.7, 9);
        const rim = min(s.at, 1 - s.at) * 2.1;
        return q.d < (rim > 0.3 && k > 0.3 ? 0.5 : 0.1) ? toneAt(STONE, clamp01(lit(q, (s.id - 0.5) * 0.3 + (rim < 0.4 ? -0.26 : 0.02)))) : 0;
      }
    }
    const inside = q.nx < -0.5 && q.y < 1;
    const cut = o.cut?.(q);
    if (cut) return flat(q, SCAR, 0.06);
    const own = inside ? (vnoise(y * 0.4, q.z * 0.4, 3, 81) > 0.42 ? PALE : KHAKI) : dapple(9 + at[0], y, q.z * 1.2 + at[2] + (at[1] - y) * 0.7, clamp01((HIPS[1] + 4 - y) / 20));
    return scaled(q, 40 - y, a * (o.r || 2) + (q.x < 0 ? 20 : 0), { ramp: own, size: o.size || 1.5, wide: o.wide || 1.3, lip: 0.14, seed: 5, more: inside ? -0.08 : 0 });
  },
});
const ARM = add(CHEST, F.arm);
const upper = limb([path('hide', [[0, 0.6, 0], [0.1, -2, -0.1], [0, -F.fore, 0]], 2, 1.35)], [-3, 3, -6.8, 3, -3, 3], ARM);
const fore = limb([path('hide', [[0, 0, 0], [0, -1.6, 0.1], [0, -F.hand, 0]], 1.45, 0.95), horn('claw', [0, 0.2, -1], [0, 0.4, -1], 1.6, 0.46)], [-2.2, 2.2, -6.6, 2, -3, 2.2], add(ARM, [0, -F.fore, 0]));
const hand = limb([
  ell('hide', [0, -0.5, 0.1], [1.05, 1.2, 1]),
  ...[[-0.95, 0.5], [0, 1], [0.95, 0.4]].flatMap(([x, z], i) => [
    path('hide', [[x * 0.6, -0.8, z * 0.4], [x, -2, z * 0.8], [x * 1.1, -2.9, z * 0.9]], 0.58, 0.46),
    horn('claw', [x * 1.1, -2.8, z * 0.9], [x * 0.1, -0.9, -0.1], [2.6, 3.1, 2.4][i], 0.5, [0, 0, -0.9]),
  ]),
], [-2.3, 2.3, -7, 1.4, -3, 2.6], add(ARM, [0, -F.fore - F.hand, 0]), { K: 2.7, size: 1, wide: 0.9 });
const THIGH = add(HIPS, F.thigh);
const thigh = limb([
  loft('hide', 'y', [[-9, 0, 0, 1.73, 1.77, 1.77], [-6, 0, 0.2, 2.3, 2.48, 2.6], [-3, 0, 0, 2.94, 3.54, 3.66], [0, -0.1, 0, 2.94, 4.13, 4.25], [2.6, -0.4, 0, 1.92, 3.07, 3.3]]),
], [-4.2, 4.2, -10.4, 4.4, -5.4, 5.4], THIGH, { r: 3.2, cut: (q) => q.nx > 0.2 && q.y < -0.4 && q.y > -5.4 && (abs(q.z - 0.4 + (q.y + 3) * 0.7) < 0.3 || abs(q.z - 0.2 - (q.y + 3) * 0.8) < 0.26) });
const shank = limb([
  loft('hide', 'y', [[-9.8, 0, 0, 1.27, 1.32, 1.32], [-6.6, 0, -0.1, 1.34, 1.39, 1.51], [-3, 0, -0.3, 2.01, 2.02, 2.65], [-0.6, 0, 0, 2.21, 2.14, 2.14], [1.2, 0, 0, 1.61, 1.51, 1.51]]),
], [-3, 3, -11, 2.6, -4, 3.2], add(THIGH, [0, -F.shank, 0]));
const meta = limb([
  path('hide', [[0, 0.2, -0.2], [0, -3.4, 2.1], [0, -6.6, 4.4]], 1.5, 1.45, { flat: 1.05 }), ell('hide', [0, 0, -0.5], [1.2, 1.5, 1.3]),
], [-2.6, 2.6, -8.6, 2.2, -3, 7], add(THIGH, [0, -F.shank - F.hock, -2]), { plate: (q) => (q.nz * 0.8 + q.ny * 0.55 > 0.35 && q.y > -5.8 && q.y < 0.4 ? 1 - abs(q.x) * 0.7 : null) });
/** Two long toes to run on; the third, inside them, carries the sickle and is a piece of its own. */
const toes = limb([
  ell('hide', [0.1, 0.1, 0], [1.9, 1.5, 1.8]),
  ...[[1.15, 0.26, 5.2], [-0.35, -0.06, 5.8]].flatMap(([x, out, len]) => [
    path('hide', [[x * 0.7, 0, 0.6], [x + out, -0.1, len * 0.5], [x + out * 2, -0.62, len]], 1.02, 0.78, { flat: 1.05 }),
    ell('hide', [x + out, 0.16, len * 0.5], [1.12, 0.95, 1.05]),
    horn('claw', [x + out * 2, -0.35, len + 0.2], [out * 0.2, -0.16, 1], 2.7, 0.66, [0, -0.5, 0]),
  ]),
  path('hide', [[0.2, 0, -0.8], [0.4, -0.4, -2.2]], 0.6, 0.4), horn('claw', [0.4, -0.4, -2.2], [0, -0.5, -1], 1.1, 0.34),
], [-3.2, 4, -F.pad, 2.2, -4.2, 9.8], [THIGH[0], F.pad, 2], { K: 2.7, size: 1.1, wide: 1, floor: -F.pad });
const sickle = limb([
  path('hide', [[0, 0, 0], [-0.1, 0.9, 1.1], [-0.1, 1.2, 2.3]], 0.86, 0.74),
  horn('claw', [-0.1, 1.3, 2.4], [0, 0.55, 1], 4.8, 0.9, [0, -2.1, 0.2]),
], [-1.5, 1.5, -2.2, 4.6, -1.4, 7.6], [THIGH[0], F.pad, 2], { K: 2.7, size: 1, wide: 0.9 });

/** Its tail, a length at a time, stiff toward the end. */
const RAD = [3.3, 2.6, 1.95, 1.3, 0.4];
const tail = (i) => () => carveForm({
  K, box: [-4.2, 4.2, -4.4, 6.4, -F.tails[i] - 1.4, 1.8], shell: 0.6, blend: 0.8, core: OLIVE[1],
  shapes: [path('hide', [[0, 0, 0.8], [0, 0, -F.tails[i]]], RAD[i] + 0.1, RAD[i + 1], { flat: 0.84 }), ...(i < 3 ? spines([-1.4, -4.2, -7], (z) => RAD[i] + (RAD[i + 1] - RAD[i]) * (-z / F.tails[i]), [2.5 - i * 0.5, 2.3 - i * 0.5, 2.1 - i * 0.5]) : [])],
  paint: trunk(TAIL[i], TAIL[i][1], RAD[i], { wide: 0.8 }),
});

let form = null;
export function raptorForm() {
  return form ||= joinForms([], 0.05, [
    ['hips', hips], ['chest', chest], ['neck', neck], ['nape', nape], ['head', head], ['jaw', jaw], ['crest', crest],
    ['armL', upper, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['metaL', meta, { twin: 'metaR' }], ['toesL', toes, { twin: 'toesR' }], ['sickleL', sickle, { twin: 'sickleR' }],
    ['tailA', tail(0)], ['tailB', tail(1)], ['tailC', tail(2)], ['tailD', tail(3)],
  ]);
}
