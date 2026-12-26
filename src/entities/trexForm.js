import { hash3 } from '../engine/voxel.js';
import { both, carveForm, clamp01, ell, horn, joinForms, loft, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { scaled } from './scales.js';
import { GLOW } from './piratePaint.js';

/**
 * The Tyrant Rex, carved in pieces: a skull as long as a man is tall on a neck like a bull's, two fingers on arms it has
 * hardly any use for, a barrel of a body on legs like tree trunks and as much tail behind as there is beast before. Moss
 * green going to black along the back, where rows of dark studs stand out of it, slashed with crimson, and tan under the
 * jaw and belly. How it goes is in src/entities/trex.js.
 *
 * One unit is 0.05 m of the model, which is shown three times as large; +z forward, x > 0 its left. Every piece is
 * carved about the joint it hangs from.
 */
const { sin, abs, floor, sqrt, atan2, hypot, min, max } = Math;
const K = 2.3;
const DEEP = [0x0b1007, 0x161f0c, 0x243214, 0x34481c, 0x496228];
const MOSS = [0x141e0a, 0x25350f, 0x3a5016, 0x526e1f, 0x6d8c2e, 0x8ba848];
const TAN = [0x54391a, 0x7d5b2a, 0xa58042, 0xc8a462, 0xe3c890];
const PALE = [0x7a6038, 0xa58858, 0xcbb080, 0xe6d3a8, 0xf6ebcb];
const CRIMSON = [0x250405, 0x48090a, 0x700f0e, 0x961c16, 0xb83426];
const STUD = [0x10100e, 0x23221f, 0x3b3a35, 0x5a5850, 0x858176];
const MOUTH = [0x27090d, 0x4d141b, 0x80303a, 0xb0565c, 0xd48083];
const TOOTH = [0x94794a, 0xccb482, 0xeedfb8, 0xfffaea];
const CLAW = [0x26241f, 0x4a4740, 0x78746a, 0xa8a498, 0xd6d2c4];

/** Where the pieces hang, in units: over the ground for the hips, and from what each hangs on for the rest. */
export const TREX_FORM = {
  hips: [0, 23, 0], chest: [0, 0.6, 8.4], neck: [0, 3, 8.6], head: [0, 4.4, 5.8], big: 1.34, jaw: [0, -2.4, 0.6],
  arm: [6.3, -4, 8.8], fore: 2.8, hand: 2.6, thigh: [6.4, 0, 0.4], shank: 9.2, hock: 9.6, toes: [0, -5.4, 4], pad: 2,
  tail: [0, 1, -7.4], tails: [9.4, 9.4, 9.2, 9, 8.6], sway: 2.2,
};
const F = TREX_FORM;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const HIPS = F.hips;
const CHEST = add(HIPS, F.chest);
const NECK = add(CHEST, F.neck);
const TAIL = [add(HIPS, F.tail)];
for (let i = 0; i < 4; i++) TAIL.push(add(TAIL[i], [0, 0, -F.tails[i]]));

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.5, top: 0.25, fold: 0.32, mottle: 0.14, size: 3, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));
const saw = (v) => abs((v - floor(v)) * 2 - 1);

/** A crimson slash down from its spine, ragged as a torn edge: 2 inside one, 1 on its black rim, 0 off it. `v` is 0 at the spine, 1 under it. */
function slash(z, v, side) {
  const P = 7.6;
  const s = z - v * 5 + (saw(v * 5.2 + hash3(floor(z / P), side, 4, 81)) - 0.5) * 2 + (vnoise(z * 0.2, v * 3, side, 82) - 0.5) * 2.4;
  const c = floor(s / P);
  const from = 0.1 + hash3(c, side, 1, 83) * 0.12;
  const to = 0.5 + hash3(c, side, 2, 83) * 0.3;
  if (v < from || v > to) return 0;
  const t = (v - from) / (to - from);
  const w = (0.62 + hash3(c, side, 3, 83) * 0.62) * sqrt(t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8);
  const off = abs(s - (c + 0.5) * P);
  return off < w ? 2 : off < w + 0.42 ? 1 : 0;
}

/** Old claw marks, long healed: [side, z, y, z, y]. */
const MARKS = [[1, 9.4, 27.6, 5.2, 20.4], [1, 11.2, 27, 7, 19.8], [1, 13, 26.4, 8.8, 19.2], [-1, -6, 26.6, -11.4, 21], [-1, -8, 27, -13.4, 21.6]];
function mark(x, y, z) {
  for (const [side, z0, y0, z1, y1] of MARKS) {
    if (x * side < 1) continue;
    const [a, b] = [z1 - z0, y1 - y0];
    const t = clamp01(((z - z0) * a + (y - y0) * b) / (a * a + b * b));
    if (hypot(z - z0 - a * t, y - y0 - b * t) < 0.46 * sqrt(t * (1 - t)) * 2) return true;
  }
  return false;
}

/** The hide at a point of the whole beast. `v` is 0 along its back and 1 under it. */
function hide(q, x, y, z, v, run, round, o = {}) {
  const side = x >= 0 ? 1 : 6;
  if (v > (o.belly ?? 0.8) + (vnoise(z * 0.3, side, 0, 84) - 0.5) * 0.1) return scaled(q, run, x + 9, { ramp: PALE, size: 2, wide: 60, lip: 0.14, seed: 3 });
  if (mark(x, y, z)) return q.d > -0.12 ? 0 : toneAt(TAN, lit(q, 0.1));
  const cut = o.slash === false ? 0 : slash(z, v, side);
  if (cut === 2) return q.d > 0 ? 0 : toneAt(CRIMSON, lit(q, -0.02, { mottle: 0.3, size: 1.2 }));
  const n = (vnoise(z * 0.19, y * 0.22, x * 0.2 + side, 85) - 0.5) * 0.36 + (vnoise(z * 0.6, y * 0.6, x * 0.6, 86) - 0.5) * 0.16;
  const ramp = cut === 1 ? DEEP : v + n < 0.26 ? DEEP : v + n > (o.tan ?? 0.72) ? TAN : MOSS;
  return scaled(q, run, round, { ramp, size: o.size || 1.7, wide: o.wide || 1.6, lip: 0.18, seed: 5, more: cut === 1 ? -0.1 : 0 });
}

/** Its trunk and tail. `mid` is how high the middle of it is and `r` how far it is round. */
const trunk = (at, mid, r) => (q) => {
  if (q.tag === 'stud') return q.d > 0 ? 0 : toneAt(STUD, clamp01(lit(q) - 0.06));
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const round = atan2(abs(x), y - (typeof mid === 'function' ? mid(z) : mid));
  return hide(q, x, y, z, clamp01(round / 2.7), 80 - z, round * r + (x < 0 ? 60 : 0));
};
/** Studs along the back: one row down the middle and a lower one either side of it. `top` is how high the back is there. */
const studs = (from, to, top, wide, size = 1) => {
  const out = [];
  for (let z = from, i = 0; z > to; z -= 2.5, i++) {
    const k = size * (0.86 + hash3(i, floor(from), 1, 87) * 0.3);
    out.push(horn('stud', [0, top(z) - 0.4, z], [0, 1, -0.5], 1.9 * k, 1.05 * k));
    if (wide > 1) out.push(...both((s) => [horn('stud', [s * wide, top(z) - 0.42 - wide * 0.16, z - 1.2], [s * 0.36, 1, -0.4], 1.2 * k, 0.8 * k)]));
  }
  return out;
};

const hips = () => carveForm({
  K, box: [-10.6, 10.6, -9.8, 10.6, -10, 9], shell: 0.4, blend: 2.2, core: MOSS[1],
  shapes: [
    loft('hide', 'z', [[-8.8, 0, 1, 4.8, 4.75, 4.54], [-5.4, 0, 0.7, 6.24, 6.05, 6.26], [-1.6, 0, 0.3, 7.8, 7.13, 7.78], [2.4, 0, 0.1, 8.28, 7.45, 8.32], [6.2, 0, 0.2, 8.04, 7.45, 8.21], [7.8, 0, 0.3, 7.44, 6.91, 7.56]]),
    ...both((s) => [ell('hide', [s * 5.6, 1.6, 0], [3.4, 5, 6.2])]),
    ...studs(7.4, -9, (z) => 7.5 - max(0, 1 - z) * 0.18, 2.6),
  ],
  paint: trunk(HIPS, 22, 7.6),
});
const chest = () => carveForm({
  K, box: [-10.8, 10.8, -10.4, 11.4, -7.6, 12.6], shell: 0.4, blend: 2.2, core: MOSS[1],
  shapes: [
    loft('hide', 'z', [[-6.6, 0, -0.4, 7.56, 7.21, 7.84], [-2.6, 0, -0.3, 8.28, 7.42, 8.69], [1.6, 0, 0, 8.28, 7.42, 8.9], [5.4, 0, 0.8, 7.44, 7.1, 8.06], [8.6, 0, 2, 6.24, 6.36, 6.57], [11.2, 0, 3, 5.04, 5.3, 5.09]]),
    ...both((s) => [ell('hide', [s * 5.8, -1.6, 6.6], [3, 5.6, 4.2], { rot: [0.3, 0, 0] })]),
    ell('hide', [0, -4.4, 7.4], [3.6, 3.4, 3.8]),
    ...studs(9.6, -7, (z) => 7.5 + max(0, z - 4) * 0.22, 2.7, 1.1),
  ],
  paint: trunk(CHEST, (z) => 22.2 + ramp01(12, 20, z) * 3, 7.8),
});
const neck = () => carveForm({
  K, box: [-8.4, 8.4, -9, 13, -7.4, 10.6], shell: 0.4, blend: 2, core: MOSS[1],
  shapes: [
    path('hide', [[0, -1.6, -3.4], [0, 0.4, 0.4], [0, 2.8, 3.6], [0, 4, 7]], 6.3, 5.6, { flat: 1 }),
    // The cords of it, that swing the skull.
    ...both((s) => [path('hide', [[s * 2.6, 1.4, -2.4], [s * 3.2, 3.6, 1.6], [s * 3.2, 6.6, 5.4]], 2.9, 2.6)]),
    ell('hide', [0, -1.4, 5.2], [3, 3.2, 3.4]),
    ...studs(4, -4.6, (z) => 7.9 + z * 0.62, 2.2, 1.1),
  ],
  paint(q) {
    if (q.tag === 'stud') return q.d > 0 ? 0 : toneAt(STUD, clamp01(lit(q) - 0.06));
    const [x, y, z] = [q.x, q.y + NECK[1], q.z + NECK[2]];
    const round = atan2(abs(x), (q.y - 1.2 - q.z * 0.62) * 0.85 - q.z * 0.1);
    return hide(q, x, y, z, clamp01(round / 2.7), 80 - q.z * 0.85 - q.y * 0.4, round * 5 + (x < 0 ? 60 : 0), { belly: 0.72, tan: 0.66 });
  },
});

const EYE = [3.7, 2.1, 5];
const teeth = (list, dir, r) => list.flatMap(([x, y, z, len], i) => both((s) => [horn('tooth', [s * x, y, z], [s * 0.14, dir, 0.12 - 0.02 * i], len * (0.86 + 0.28 * hash3(i, s, dir + 3, 88)), r, [0, 0, -0.5])]));
const head = () => carveForm({
  K: 2.7, box: [-6.6, 6.6, -6.2, 8.2, -5.8, 18.6], shell: 0.24, blend: 1.3, core: MOSS[1],
  shapes: [
    loft('hide', 'z', [[-4.4, 0, 0.6, 3.39, 3.89, 3.46], [-1.6, 0, 0.6, 4.98, 4.86, 3.89], [2, 0, 0.6, 5.19, 4.75, 3.24], [5.4, 0, 0.5, 3.82, 4.21, 3.02], [9, 0, 0.3, 3.18, 3.78, 2.81], [13, 0, 0.2, 2.86, 3.35, 2.7], [16, 0, 0, 2.23, 2.7, 2.38], [17.4, 0, -0.3, 1.48, 1.84, 1.73]]),
    // The muscles of the jaw, bulging at the back of the skull.
    ...both((s) => [
      ell('cheek', [s * 4, -1.2, 0.6], [1.7, 2.7, 3.2]),
      // A shelf over each eye, up into a blunt horn.
      path('stud', [[s * 2.5, 4, 8.2], [s * 3.7, 4.4, 5.8], [s * 4.4, 4.9, 3]], 0.9, 1.15, { hard: true }),
      horn('stud', [s * 4.4, 5, 3], [s * 0.5, 0.35, -1], 1.9, 1),
    ]),
    // Bosses down its nose.
    ...[15.2, 12.8, 10.4, 8].map((z, i) => ell('stud', [(i & 1 ? 0.5 : -0.4), 3.6 + (12 - z) * 0.09, z], [1.1, 0.95, 1.2], { hard: true })),
    ...teeth([[1, -1.6, 16.6, 2], [2, -1.8, 15, 2.9], [2.5, -2, 12.8, 3.5], [2.75, -2, 10.4, 3.1], [3, -2.1, 8, 2.8], [3.3, -2.1, 5.8, 2.2]], -1, 0.72),
  ],
  paint(q) {
    const { y, z } = q;
    const x = abs(q.x);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.34 + q.shape.along(q.x, y, z) * 0.55 + q.nz * 0.1));
    if (q.tag === 'stud') return q.d > 0 ? 0 : toneAt(STUD, clamp01(lit(q, (hash3(floor(z), floor(q.x), 3, 89) - 0.5) * 0.24)));
    if (y < -1.7 && q.ny < -0.5 && z > 1) return flat(q, MOUTH, z < 5 ? -0.26 : -0.02);
    // The eye, deep under its shelf.
    const [ez, ey] = [z - EYE[2], y - EYE[1]];
    const e = hypot(ez / 1.5, ey / 1.2);
    if (x > 2 && e < 1) {
      if (q.d > 0) return 0;
      if (hypot(ez / 0.4, ey / 0.82) < 1) return 0x080402;
      return hypot(ez - 0.6, ey - 0.46) < 0.36 ? 0xffeeb0 : (e > 0.74 ? 0xb04c02 : 0xf79a10) | GLOW;
    }
    if (x > 2 && e < 1.5) return q.d > 0 ? 0 : 0x0b0906;
    if (x > 0.8 && hypot((z - 15.8) / 0.8, (y - 1.3) / 0.55) < 1) return q.d > -0.14 ? 0 : 0x090705;
    // Gums, and the tan of its lips and cheeks.
    if (y < -1.5 && z > 2.4) return flat(q, MOUTH, 0.1);
    const s = q.x > 0 ? 1 : 5;
    const v = clamp01((3.6 - y) / 5.6);
    // Two slashes across the cheek and one over the snout.
    for (const [z0, lean, w, far] of [[8.6, 0.7, 0.62, 0.16], [11.6, 0.55, 0.5, 0.1], [1.4, -0.4, 0.7, 0.2]]) {
      const off = abs(z - z0 - (y - 0.6) * lean - (saw(y * 0.7 + z0) - 0.5) * 0.7);
      const long = w * sqrt(max(0, 1 - ((v - 0.42 - far * 0.4) / 0.42) ** 2));
      if (off < long) return flat(q, CRIMSON, 0, { mottle: 0.3, size: 1.2 });
      if (off < long + 0.36 && long > 0.1) return flat(q, DEEP, -0.1);
    }
    const n = (vnoise(z * 0.4, y * 0.4, s, 90) - 0.5) * 0.3;
    const ramp = v + n > 0.62 ? TAN : v + n < 0.24 ? DEEP : MOSS;
    return scaled(q, 30 - z, atan2(x, y) * 4, { ramp, size: 1.4, wide: 1.3, lip: 0.12, seed: 6 });
  },
});
const jaw = () => carveForm({
  K: 2.7, box: [-5.2, 5.2, -4, 3.8, -4, 17], shell: 0.16, blend: 1, core: TAN[1],
  shapes: [
    loft('hide', 'z', [[-2.6, 0, -0.2, 3.2, 1.7, 1.8], [0.8, 0, -0.4, 3.8, 1.5, 2.2], [4.6, 0, -0.5, 3.1, 1.1, 2], [9, 0, -0.4, 2.7, 1, 1.8], [13, 0, -0.2, 2.2, 1, 1.6], [15.6, 0, 0, 1.4, 0.8, 1.2]]),
    path('tongue', [[0, 0.7, 0], [0, 1, 5], [0, 0.9, 10.4], [0, 1.3, 12.4]], 1.3, 0.9, { flat: 1.3 }),
    ...teeth([[1, 0.5, 15.2, 1.8], [1.9, 0.5, 13.4, 2.2], [2.3, 0.4, 11, 2.4], [2.6, 0.3, 8.6, 2.2], [2.8, 0.2, 6.4, 1.8]], 1, 0.62),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.34 + q.shape.along(q.x, q.y, q.z) * 0.55));
    if (q.tag === 'tongue') return flat(q, MOUTH, 0.2);
    if (q.ny > 0.5 && q.y > -0.4) return flat(q, MOUTH, -0.16);
    if (q.y > -0.1 && q.z > 2) return flat(q, MOUTH, 0.06);
    const under = q.y < -1.4 || q.ny < -0.5;
    return scaled(q, 30 - q.z, q.x * 1.3 + 9, { ramp: under ? PALE : TAN, size: 1.5, wide: 1.4, lip: 0.1, seed: 6 });
  },
});

/* Arms and legs: each hangs straight down from its joint. The left ones; the right are mirrored. */
const limb = (shapes, box, at, o = {}) => () => carveForm({
  K: o.K || K, box, shell: 0.4, blend: 1.2, core: MOSS[1], shapes,
  paint(q) {
    if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(CLAW, clamp01(0.14 + q.shape.along(q.x, q.y, q.z) * 0.6 + q.ny * 0.2));
    if (q.y < (o.floor ?? -99)) return 0;
    const a = abs(atan2(q.x, q.z));
    const y = at[1] + q.y;
    const inside = q.nx < -0.5 && q.y < 1;
    const v = clamp01((HIPS[1] + 7 - y) / 44 + (inside ? 0.28 : 0));
    if (o.front && q.nz > 0.45 && q.y > (o.floor ?? -99) && abs(q.x) < o.front) {
      // Broad scutes down the front of the foot.
      return scaled(q, 40 - q.y + q.z * 0.6, q.x + 9, { ramp: TAN, size: 1.6, wide: 40, lip: 0.24, seed: 7 });
    }
    return hide(q, 9 + at[0], y, q.z * 1.1 + at[2] + (at[1] - y) * 0.5, v, 60 - y, a * (o.r || 3), { belly: 2, tan: o.tan ?? 0.78, slash: o.slash, size: o.size, wide: o.wide });
  },
});
const ARM = add(CHEST, F.arm);
const upper = limb([path('hide', [[0, 0.8, 0], [0.1, -1.2, -0.1], [0, -F.fore, 0]], 2, 1.35)], [-2.8, 2.8, -5, 3.2, -2.8, 2.8], ARM, { K: 2.7, size: 1.2, wide: 1.2, slash: false });
const fore = limb([path('hide', [[0, 0, 0], [0, -1.2, 0.1], [0, -F.hand, 0]], 1.4, 1.05)], [-1.9, 1.9, -4.2, 1.8, -1.9, 1.9], ARM, { K: 2.7, size: 1.2, wide: 1.2, slash: false });
const hand = limb([
  ell('hide', [0, -0.4, 0], [0.95, 1.1, 0.95]),
  ...[[0, 0.75, 2.4], [0, -0.6, 2]].flatMap(([x, z, len]) => [path('hide', [[x, -0.7, z * 0.5], [x, -1.9, z]], 0.56, 0.46), horn('claw', [x, -1.8, z], [0, -1, 0.1], len, 0.54, [0, 0, -0.8])]),
], [-1.6, 1.6, -5.4, 1.2, -2.6, 2.2], ARM, { K: 2.9, size: 1.2, wide: 1.2, slash: false });
const THIGH = add(HIPS, F.thigh);
const thigh = limb([
  loft('hide', 'y', [[-9.6, 0, 0.2, 3.17, 3.13, 3.13], [-6.4, 0.1, 0.4, 4.03, 4.41, 4.52], [-2.6, 0.1, 0.2, 4.64, 6.03, 6.03], [1, -0.4, 0, 4.15, 6.26, 6.26], [4.4, -1.2, -0.2, 2.44, 4.41, 4.41]]),
], [-6, 6, -11.8, 7, -7.4, 7.4], THIGH, { r: 5 });
const shank = limb([
  loft('hide', 'y', [[-10.2, 0, 0, 2.21, 2.27, 2.27], [-6.8, 0, -0.1, 2.47, 2.65, 2.77], [-3, 0, -0.4, 3.38, 3.4, 4.28], [-0.4, 0, 0, 3.51, 3.53, 3.53], [1.6, 0, 0, 2.86, 2.77, 2.77]]),
], [-4.4, 4.4, -12, 3.8, -5.6, 4.6], add(THIGH, [0, -F.shank, 0]), { r: 3 });
const meta = limb([
  path('hide', [[0, 0.3, -0.2], [0, -2.8, 1.9], [0, -5.4, 4]], 2.6, 2.8, { flat: 1.1 }), ell('hide', [0, 0.1, -0.8], [2.1, 2.5, 2.3]),
], [-4.4, 4.4, -9, 3.6, -4.4, 7.8], add(THIGH, [0, -F.shank - F.hock, -2]), { front: 2.1, slash: false, floor: F.toes[1] - F.pad + 0.1 });
const toes = limb([
  ell('hide', [0, 0.5, -0.2], [3.2, 2.5, 3]),
  ...[[2, 1.3, 4.8], [0, 0, 6.2], [-2, -1.2, 4.8]].flatMap(([x, out, len]) => [
    path('hide', [[x * 0.7, 0.3, 0.8], [x + out * 0.6, 0.2, len * 0.55], [x + out, -0.7, len]], 1.85, 1.4, { flat: 1.1 }),
    ell('hide', [x + out * 0.6, 0.5, len * 0.6], [1.85, 1.6, 1.6]),
    horn('claw', [x + out, -0.5, len + 0.5], [out * 0.22, -0.1, 1], 3.2, 1.12, [0, -0.8, 0]),
  ]),
  path('hide', [[-1, 0, -1.4], [-1.4, -0.5, -3]], 1, 0.7), horn('claw', [-1.4, -0.5, -3], [0, -0.4, -1], 1.7, 0.6),
], [-6, 6, -F.pad, 3.8, -6.4, 11.4], [THIGH[0], F.pad, 2], { K: 2.5, floor: -F.pad, front: 2.6, slash: false });

/** Its tail, a length at a time. */
const RAD = [5.4, 4.4, 3.4, 2.4, 1.5, 0.55];
const tail = (i) => () => carveForm({
  K, box: [-6.6, 6.6, -6.4, 8, -F.tails[i] - 1.6, 2.6], shell: 0.4, blend: 1, core: MOSS[1],
  shapes: [path('hide', [[0, 0, 1], [0, 0, -F.tails[i]]], RAD[i] + 0.12, RAD[i + 1], { flat: 0.86 }), ...(i < 4 ? studs(-0.6, -F.tails[i], (z) => (RAD[i] + (RAD[i + 1] - RAD[i]) * (-z / F.tails[i])) * 1.12, i < 2 ? 1.6 - i * 0.4 : 0, 1 - i * 0.16) : [])],
  paint: trunk(TAIL[i], TAIL[i][1], RAD[i] + 0.4),
});

let form = null;
export function trexForm() {
  return form ||= joinForms([], 0.05, [
    ['hips', hips], ['chest', chest], ['neck', neck], ['head', head], ['jaw', jaw],
    ['armL', upper, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', hand, { twin: 'handR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['metaL', meta, { twin: 'metaR' }], ['toesL', toes, { twin: 'toesR' }],
    ['tailA', tail(0)], ['tailB', tail(1)], ['tailC', tail(2)], ['tailD', tail(3)], ['tailE', tail(4)],
  ]);
}
