import { hash3 } from '../engine/voxel.js';
import { carveForm, clamp01, ell, joinForms, lathe, loft, path, ramp01, shine, slab, toneAt, vnoise } from './giantForm.js';
import { fur, tuft } from './coat.js';

/**
 * The farm cow, carved in pieces: a deep barrel slung between square hips and high withers, a dewlap, a long wedge of a
 * head with wide ears and short upturned horns, cloven hooves, an udder and a tasselled tail. She wears the farm's
 * leather collar, a brass bell and a yellow ear tag. The same beast comes in three coats: black and white in ragged
 * patches, russet with a white face, and fawn with a dark muzzle. How she goes is in src/entities/cow.js.
 *
 * One unit is 0.05 m; +z forward, x > 0 her left.
 */
const { sin, abs, floor, sqrt, atan2, hypot, max } = Math;
const K = 2;
const BLACK = [0x0b0909, 0x141111, 0x1f1a18, 0x2d2623, 0x3f3631];
const WHITE = [0x948b80, 0xbfb7ab, 0xdfd8cc, 0xf3eee5, 0xfffdf8];
const RUSSET = [0x35100a, 0x541a0c, 0x742810, 0x923a17, 0xad5226];
const FAWN = [0x54300f, 0x7a4a1f, 0x9d6630, 0xbb8446, 0xd6a566];
const DUN = [0x2a1a10, 0x43291a, 0x5f3d25, 0x7c5433];
const PINK = [0x8a4540, 0xb66a63, 0xd6918a, 0xecb4aa];
const SLATE = [0x120f0e, 0x201b19, 0x302926, 0x453b37];
const HORN = [0x3a2f25, 0x7a6850, 0xb7a684, 0xe0d3b4, 0xf6edd6];
const HOOF = [0x15100d, 0x261d18, 0x3b2f27, 0x57473b];
const STRAP = [0x2a1509, 0x4a2812, 0x6b3d1c, 0x8c572b];
const BRASS = [0x5a3a0e, 0x95651a, 0xcd9a30, 0xf2cb5c, 0xffeca4];
const TAG = [0xa87a10, 0xe0aa18, 0xffd43c];

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const COW_FORM = {
  chest: [0, 21.4, 6], rump: [0, 0.3, -11], neck: [0, 1.6, 8], nape: [0, 3, 5.2], head: [0, 3, 5.2], jaw: [0, -2, 1.4],
  ear: [2.4, 1.1, -0.4], bell: [0, -2.7, 3.3], fore: [3.9, -1, 2.4], upper: 11.3, shin: 7, sole: 2.3,
  thigh: [3.8, 1, -4.4], shank: 7.9, hock: 7.4, toes: [0, -6.2, 0.5], tail: [0, 5.4, -6.7], tails: [5.6, 5.6],
};
/** A loft (giantForm.js) with its rows given from whichever end is easier to think of. */
const tube = (tag, axis, rows, o) => loft(tag, axis, [...rows].sort((a, b) => a[0] - b[0]), o);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const F = COW_FORM;
const CHEST = F.chest;
const RUMP = add(CHEST, F.rump);
const NECK = add(CHEST, F.neck);
const NAPE = add(NECK, F.nape);
const THIGH = add(RUMP, F.thigh);
const FORE = add(CHEST, F.fore);

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.52, top: 0.24, fold: 0.3, mottle: 0.14, size: 2.6, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));
/** Short hair, lying down and back. */
const hide = (q, ramp, run, round, o = {}) => fur(q, run, round, { ramp, size: 2.2, wide: 0.9, lip: 0.14, seed: 8, tip: 0.07, light: { base: 0.5, top: 0.26, fold: 0.28, mottle: 0.16, size: 3.4 }, ...o, more: (o.more || 0) + (ramp === WHITE ? 0.1 : 0) });

/**
 * The three coats: what colour of hair is at a point of the whole beast as she stands (x, y, z), ragged by `rag` along
 * its edges; what her legs, her face, her muzzle, her tassel and her poll are.
 */
const COATS = {
  pied: {
    base: BLACK, lid: SLATE, muzzle: PINK, tassel: WHITE, poll: BLACK,
    body(x, y, z, rag) {
      // A patch over her shoulders, one over her loins and one or two smaller, not the same on both sides.
      const edge = (vnoise(z * 0.36, (y + x) * 0.34, 1, 28) - 0.5) * 3.2 + rag * 0.7;
      const s = x > 0 ? 0 : 1;
      const blot = (cz, cy, rz, ry) => 1 - hypot((z - cz) / rz, (y - cy) / ry) + edge * 0.11;
      return max(blot(9.4 - s * 0.8, 24 + s * 2, 5.4, 8.6), blot(-5.4 + s * 1.6, 27 - s, 6.2, 8.4 + s * 1.6), blot(-13.4, 20.5 + s * 3, 3.2, 3.4), blot(1.6 - s * 1.4, 17.6 + s, 2.1, 2.3)) > 0 ? BLACK : WHITE;
    },
    neck: (x, y, z, rag) => (z < 17.4 + rag * 1.4 + (vnoise(y * 0.3, x * 0.3, 2, 29) - 0.5) * 3 ? WHITE : BLACK),
    leg: (down, fore, rag) => (down < (fore ? 3.4 : 5.4) + rag * 1.6 ? BLACK : WHITE),
    face: (x, y, z, rag) => (y > -0.6 && x < 0.75 + ramp01(4, 0, z) * 1.1 + rag * 0.3 + (z > 7 ? 0.5 : 0) ? WHITE : z > 7.6 + rag * 0.5 ? WHITE : BLACK),
  },
  russet: {
    base: RUSSET, lid: PINK, muzzle: PINK, tassel: WHITE, poll: WHITE,
    body: (x, y, z, rag) => (y < 15.6 + rag * 1.4 + (vnoise(z * 0.24, x * 0.2, 3, 23) - 0.5) * 3.6 || (z > 11 && y < 19 + rag && abs(x) < 3.4) ? WHITE : RUSSET),
    neck: (x, y, z, rag, back, under) => (under > 2.35 + rag * 0.2 || (back < 0.3 && z > 17 + rag) ? WHITE : RUSSET),
    leg: (down, fore, rag) => (down < (fore ? 9.6 : 12.4) + rag * 1.6 ? RUSSET : WHITE),
    face: (x, y, z, rag) => (z < 0.6 + rag * 0.6 && y < 2 ? RUSSET : hypot(z - 3.3, y - 0.6) < 1.7 + rag * 0.3 ? RUSSET : WHITE),
  },
  fawn: {
    base: FAWN, lid: DUN, muzzle: SLATE, tassel: SLATE, poll: DUN,
    body: (x, y, z, rag) => (y < 15.4 + rag * 1.2 ? 'pale' : FAWN),
    neck: (x, y, z, rag, back) => (back < 0.24 + rag * 0.1 && z > 16 ? DUN : FAWN),
    leg: (down, fore, rag) => (down < (fore ? 6.4 : 9.4) + rag * 1.6 ? FAWN : DUN),
    face: (x, y, z, rag) => (z > 7.4 + rag * 0.4 ? WHITE : hypot(z - 3.4, (y - 0.6) * 1.1) < 1.35 + rag * 0.2 ? WHITE : z < 1.4 + rag && y > 0.6 ? DUN : FAWN),
  },
};
const PALE = [0x8d6a45, 0xb3905f, 0xd2b183, 0xe9cfa5, 0xf6e3c2];
const ramped = (r) => (r === 'pale' ? PALE : r);

/** Her trunk: `at` is where this piece hangs. */
const trunk = (T, at) => (q) => {
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  if (q.tag === 'udder') return q.d > 0 ? 0 : flat(q, PINK, q.y < -9.6 ? 0.06 : -0.04);
  if (q.tag === 'teat') return flat(q, PINK, -0.14);
  const round = atan2(abs(x), y - 20);
  const run = 60 - z + max(0, 20 - y) * 0.4;
  const rag = tuft(run / 2.2, (round * 6) / 0.9, 8).id - 0.5;
  // Her ribs show a little, and there is a hollow before the hip.
  const ribs = z < 5 && z > -4 && round > 0.9 && round < 2 ? sin(z * 1.9) * 0.035 : 0;
  return hide(q, ramped(T.body(x, y, z, rag)), run, round * 6, { more: ribs });
};
const chest = (T) => () => carveForm({
  K, box: [-8, 8, -11, 10, -10, 12], shell: 0.24, blend: 2.6, core: T.base[1],
  shapes: [
    tube('hide', 'z', [[-9.4, 0, 0, 7, 6.7, 7.7], [-5, 0, 0, 7.1, 6.9, 7.9], [-1, 0, 0, 6.5, 7.2, 7.6], [2.6, 0, 0, 5.6, 7.1, 7], [6, 0, 0, 4.5, 6.3, 6.1], [9, 0, 0.2, 3.4, 4.9, 4.4]]),
    // High withers, and the slope of the shoulder.
    ell('hide', [0, 6.3, 0.2], [1.9, 1.7, 4.4]),
    ...[1, -1].flatMap((s) => [ell('hide', [s * 4.4, 0.4, 2], [2.1, 6.4, 3.2], { rot: [0.24, 0, s * 0.1] }), ell('hide', [s * 4.1, -4.4, 2.6], [2.2, 3, 3])]),
    // The brisket hangs between the forelegs.
    ell('hide', [0, -6.6, 5.6], [2, 2.6, 3.4]),
  ],
  paint: trunk(T, CHEST),
});
const rump = (T) => () => carveForm({
  K, box: [-8, 8, -13.6, 8.6, -10, 8.4], shell: 0.24, blend: 2.2, core: T.base[1],
  shapes: [
    tube('hide', 'z', [[7.6, 0, 0, 6.9, 6.4, 7.5], [3.4, 0, 0, 7.2, 6.4, 8.2], [0, 0, 0, 6.9, 6.4, 7.8], [-3.4, 0, 0, 6.2, 6.4, 6], [-6.4, 0, 0.2, 5.1, 5.9, 4.6], [-8, 0, 0.6, 3.8, 4.9, 3.6]]),
    // Hook and pin bones: she is square behind.
    ...[1, -1].flatMap((s) => [ell('hide', [s * 4.8, 5, -0.4], [1.7, 1.5, 2]), ell('hide', [s * 2.3, 4.4, -7.2], [1.3, 1.4, 1.2])]),
    ell('hide', [0, 6, -4], [1.1, 1.1, 4.6]),
    ell('udder', [0, -7.9, -1.8], [3.1, 3, 3.4]),
    ...[1, -1].flatMap((s) => [1, -1].map((e) => path('teat', [[s * 1.35, -10, -1.8 + e * 1.3], [s * 1.5, -11.9, -1.8 + e * 1.4]], 0.52, 0.36))),
  ],
  paint: trunk(T, RUMP),
});

/** Her neck in two lengths, the upper with the farm's collar on it. */
const DIR = [3 / sqrt(9 + 27.04), 5.2 / sqrt(9 + 27.04)];
const neckPaint = (T, at, collar) => (q) => {
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const s = q.y * DIR[0] + q.z * DIR[1];
  const u = q.y * DIR[1] - q.z * DIR[0];
  const round = atan2(abs(q.x), u + 0.4);
  if (collar && abs(s - 2.6) < 0.95) {
    if (q.d > 0.56) return 0;
    const edge = abs(s - 2.6) > 0.68;
    // A brass buckle on her left, and studs all round.
    if (q.x > 1.4 && abs(u + 0.4) < 1 && q.d > 0.24) return hypot(u + 0.4, s - 2.6) < 0.5 ? 0 : flat({ ...q, d: 0 }, BRASS, 0.1);
    if (!edge && abs((round * 3.2) % 1 - 0.5) < 0.16 && abs(s - 2.6) < 0.26) return toneAt(BRASS, lit(q, 0.16));
    return toneAt(STRAP, lit(q, edge ? -0.12 : 0.06));
  }
  const run = 60 - z + max(0, -u) * 0.5;
  const rag = tuft(run / 2.2, (round * 4) / 0.9, 8).id - 0.5;
  // Folds in the skin of the dewlap.
  const fold = q.tag === 'lap' && (s * 0.72 + u * 0.2) % 1 < 0.3 ? -0.14 : 0;
  return hide(q, ramped(T.neck(x, y, z, rag, abs(q.x) / 2, round)), run, round * 4, { more: fold });
};
const neck = (T) => () => carveForm({
  K, box: [-5.4, 5.4, -8.6, 9, -5, 8], shell: 0.24, blend: 2, core: T.base[1],
  shapes: [
    tube('hide', 'z', [[-4.4, 0, -1.4, 3, 4.6, 4.6], [-1, 0, -0.2, 3.5, 5.2, 5.2], [2.4, 0, 1.4, 3.2, 4.3, 4.6], [5.6, 0, 3.2, 2.8, 3.5, 3.8], [7, 0, 4, 2.5, 3, 3.2]]),
    path('lap', [[0, -5.4, -1.8], [0, -3.6, 2.2], [0, -0.9, 6.2]], 1.5, 0.9, { flat: 0.62 }),
  ],
  paint: neckPaint(T, NECK, false),
});
const nape = (T) => () => carveForm({
  K, box: [-4.6, 4.6, -5.2, 8.2, -4, 8], shell: 0.6, blend: 1.6, core: T.base[1],
  shapes: [
    tube('hide', 'z', [[-2.6, 0, -1.5, 2.9, 3.5, 3.9], [0, 0, 0, 2.8, 3.3, 3.6], [3, 0, 1.7, 2.6, 2.9, 3.2], [5.6, 0, 3.2, 2.4, 2.5, 2.8], [7, 0, 3.8, 2.1, 2, 2.2]]),
    path('lap', [[0, -3.2, -0.6], [0, -1.2, 3], [0, 0.6, 5.6]], 0.9, 0.7, { flat: 0.62 }),
  ],
  paint: neckPaint(T, NAPE, true),
});

/** Her eye: |x| out, y up, z forward. */
const EYE = [2.4, 0.7, 3.4];
const head = (T) => () => carveForm({
  K: 2.7, box: [-5.6, 5.6, -4.6, 6.6, -3.2, 12.4], shell: 0.2, blend: 1.1, core: T.base[1],
  shapes: [
    tube('hide', 'z', [[-2, 0, 0.1, 2, 2.1, 2.1], [0.4, 0, 0.1, 2.5, 2.4, 2.7], [3.2, 0, 0, 2.4, 2.2, 2.5], [6, 0, -0.4, 1.9, 1.7, 1.7], [8.6, 0, -0.7, 1.75, 1.4, 1.15], [10.4, 0, -0.9, 1.7, 1.2, 0.95]]),
    ...[1, -1].flatMap((s) => [
      ell('hide', [s * 1.9, 1.35, 3], [0.95, 0.85, 1.4]),
      ell('hide', [s * 1.7, -1.1, 1.4], [1.15, 1.9, 2.3]),
      ell('muzzle', [s * 0.95, -0.75, 10.1], [1.35, 1.3, 1.35]),
      path('horn', [[s * 1.5, 2.1, -0.3], [s * 3.1, 2.7, -0.2], [s * 4.1, 3.7, 0.3], [s * 4.3, 5.2, 1]], 0.7, 0.2, { hard: true }),
    ]),
    // Curls on her poll.
    ell('poll', [0, 2.3, 0.2], [1.6, 1.1, 1.5]),
  ],
  paint(q) {
    const x = abs(q.x);
    const { y, z } = q;
    if (q.tag === 'horn') return q.d > 0 ? 0 : toneAt(HORN, clamp01(0.95 - q.shape.along(q.x, y, z) * 0.9 + (floor(q.shape.along(q.x, y, z) * 16) & 1 ? 0.05 : -0.04) + q.ny * 0.1));
    if (q.tag === 'muzzle' && z > 9.3 + (y > 0 ? 0.5 : 0)) {
      if (q.d > 0) return 0;
      if (hypot((x - 1.05) / 0.46, (y + 0.45 - (x - 1.05) * 0.4) / 0.36) < 1 && q.nz > 0.1) return 0x1a0c0b;
      if (x < 0.14 && z > 11) return toneAt(T.muzzle, 0.1);
      return flat(q, T.muzzle, 0.06 + (hash3(floor(x * 3), floor(y * 3), floor(z * 3), 4) - 0.5) * 0.12);
    }
    // The line of her mouth, and what is behind it.
    if (y < -1.5 && z > 4.6 && q.ny < -0.5) return flat(q, z > 9 ? T.muzzle : PINK, -0.4);
    // A big, dark, mild eye, wet at the top, with a heavy lid and lashes.
    const along = z - EYE[2];
    const up = y - EYE[1] - along * 0.16;
    const e = sqrt((along / 1.12) ** 2 + (up / 0.9) ** 2);
    if (x > 1.4 && e < 1) {
      if (q.d > 0.04) return 0;
      return hypot(along - 0.42, up - 0.36) < 0.3 ? 0xffffff : up < -0.34 ? 0x6b4326 : 0x0c0705;
    }
    if (x > 1.4 && e < 1.38) return q.d > (up > 0.2 ? 0.34 : 0.1) ? 0 : up > 0.3 ? toneAt(T.lid, 0.1) : toneAt(T.lid, 0.6);
    const run = z + 20;
    const round = atan2(x, y + 0.6) * 3;
    const f = tuft(run / 1.5, round / 0.7, 8);
    if (q.tag === 'poll') return fur(q, 20 - y * 1.2 + z * 0.4, q.x + 9, { ramp: ramped(T.poll), size: 1.1, wide: 0.8, lip: 0.42, seed: 3, tip: 0.14, more: T.poll === WHITE ? 0.1 : 0.04 });
    return hide(q, ramped(T.face(x, y, z, f.id - 0.5)), run, round, { size: 1.5, wide: 0.7, lip: 0.08 });
  },
});
const jaw = (T) => () => carveForm({
  K: 2.7, box: [-2.6, 2.6, -2.4, 1.4, -1.8, 9.4], shell: 0.12, blend: 0.8, core: T.base[1],
  shapes: [
    tube('hide', 'z', [[-1, 0, -0.2, 1.7, 0.7, 1.2], [2, 0, -0.2, 1.55, 0.6, 1.25], [5, 0, -0.1, 1.1, 0.5, 0.95], [7.4, 0, 0, 1.25, 0.5, 0.8]]),
    ell('muzzle', [0, -0.1, 7.9], [1.45, 0.7, 1]),
    path('tongue', [[0, 0.4, 2], [0, 0.55, 5], [0, 0.45, 7.6]], 0.6, 0.5, { flat: 1.4 }),
    ...[0.3, 0.8].map((x) => [x, -x]).flat().map((x) => ell('tooth', [x, 0.6, 8.3 - abs(x) * 0.3], [0.24, 0.36, 0.18], { hard: true })),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : 0xefe4c6;
    if (q.tag === 'tongue') return flat(q, PINK, 0);
    if (q.tag === 'muzzle') return flat(q, T.muzzle, q.y > 0.3 ? -0.2 : 0.02);
    if (q.ny > 0.6 && q.y > 0) return flat(q, PINK, -0.36);
    return hide(q, ramped(T.face(9, -2, q.z + 1.4, 0)), q.z + 20, atan2(q.x, -q.y) * 2.4 + 9, { size: 1.5, wide: 0.7, lip: 0.06, more: -0.04 });
  },
});

/** A wide soft ear, held out sideways, pink inside. The left one. */
const ear = (T) => () => carveForm({
  K: 2.7, box: [-1, 5.4, -2, 1.9, -1.4, 1.2], shell: 0.16, blend: 0.5, core: T.base[1],
  shapes: [path('hide', [[0, 0, 0], [0.9, 0, 0]], 0.62, 0.7), ell('hide', [2.4, -0.05, -0.05], [2.4, 1.3, 0.6], { rot: [0.25, 0, -0.1] })],
  paint(q) {
    if (q.nz > 0.1 && hypot((q.x - 2.4) / 2, (q.y + 0.05) / 0.95) < 1) return q.d > -0.2 ? 0 : flat(q, PINK, q.x < 1.6 ? -0.2 : -0.06);
    return hide(q, ramped(T.poll === DUN ? DUN : T.base), q.x * 1.2 + 9, q.y + 9, { size: 1.4, wide: 0.6, lip: q.y < -0.6 ? 0.3 : 0.12 });
  },
});
const tag = () => carveForm({
  K: 3.4, box: [1.4, 3.8, -2.7, -0.2, 0, 1.1], shell: 0, blend: 0.1, core: TAG[1],
  shapes: [slab('tag', [2.6, -1.35, 0.62], [0.66, 0.92, 0.2], 0.16), ell('pin', [2.6, -0.62, 0.72], [0.22, 0.22, 0.3], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pin' ? 0x8a6410 : abs(q.x - 2.6) < 0.34 && abs((q.y + 1.6) * 1.7) % 1 < 0.42 && q.y < -1.1 && q.nz > 0.3 ? 0x3a2a08 : toneAt(TAG, lit(q, 0.12))),
});
const bell = () => carveForm({
  K: 3.2, box: [-2.2, 2.2, -4.6, 0.9, -2, 2], shell: 0, blend: 0.1, core: BRASS[1],
  shapes: [
    lathe('bell', [0, -0.5, 0], [[0, 0.7], [0.35, 1.2], [1.9, 1.35], [2.7, 1.62], [3, 1.85], [3.2, 1.85]], 'y', { wall: 0.3 }),
    path('loop', [[-0.55, -0.6, 0], [-0.4, 0.3, 0], [0.4, 0.3, 0], [0.55, -0.6, 0]], 0.26, 0.26, { hard: true }),
    path('clap', [[0, -0.8, 0], [0, -3.4, 0]], 0.2, 0.2, { hard: true }), ell('clap', [0, -3.6, 0], 0.55, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'clap') return toneAt(BRASS, 0.12);
    if (q.tag === 'loop') return toneAt(BRASS, 0.3);
    // A band round its shoulder, a bright rim, and years of weather in between.
    const band = abs(q.y + 1.35) < 0.14 || q.y < -3.3;
    return toneAt(BRASS, clamp01(0.42 + q.nz * 0.2 + q.ny * 0.2 + q.nx * 0.12 + (band ? 0.26 : 0) + (vnoise(q.x, q.y, q.z, 6) - 0.5) * 0.3));
  },
});

/** A leg's piece, hanging straight down from its joint, `top` up the leg from where it is counted. */
const limb = (rows, box, top, fore, at, extra = []) => (T) => () => carveForm({
  K, box, shell: 0.2, blend: 1, core: T.base[1],
  shapes: [tube('hide', 'y', rows), ...extra],
  paint(q) {
    const a = abs(atan2(q.x, q.z));
    const down = top - q.y;
    const rag = tuft((down + 20) / 2, (a * 2.2 + (q.x < 0 ? 9 : 0)) / 0.8, 8).id - 0.5;
    const y = at[1] - down;
    // High up the coat of her body runs on down the leg.
    const own = T.leg(down - (fore ? 3.6 : 0), fore, rag);
    const ramp = own === T.base ? T.body(q.x + at[0], y, q.z + at[2], rag) : own;
    return hide(q, ramped(own === T.base && y < 15.4 ? T.base : ramp), down + 20, a * 2.2 + (q.x < 0 ? 9 : 0), { size: 2, wide: 0.8, lip: 0.12 });
  },
});
const upper = limb([[1.4, 0, 0, 1.6, 1.9, 1.9], [-3.4, 0, 0, 2.4, 3, 3], [-6.4, 0, 0, 2, 2.2, 2.3], [-9.2, 0, 0, 1.45, 1.55, 1.6], [-11.6, 0, 0, 1.45, 1.6, 1.4]], [-3.2, 3.2, -12.4, 2.4, -3.8, 3.8], 0, true, FORE);
const shin = limb([[1.2, 0, 0, 1.25, 1.3, 1.1], [0, 0, 0, 1.5, 1.65, 1.35], [-1.8, 0, 0, 1.15, 1.2, 1.1], [-4.8, 0, 0, 1.05, 1.05, 1.1], [-7.1, 0, 0.05, 1.3, 1.25, 1.4]], [-2, 2, -8, 1.8, -2, 2.1], 11.3, true, FORE);
const thigh = limb([[3.2, 0, 0, 2, 2.4, 2.6], [0, 0, 0, 3.1, 4, 4.1], [-3.4, 0, 0, 3, 3.9, 4], [-6.2, 0, 0, 2.2, 2.8, 2.8], [-8.6, 0, 0, 1.6, 1.9, 1.9]], [-3.6, 3.6, -9.6, 4.2, -4.8, 4.8], 0, false, THIGH);
const gaskin = limb([[1.8, 0, 0, 1.7, 2, 1.8], [0, 0, 0, 2, 2.5, 2.2], [-3, 0, -0.1, 1.65, 1.8, 2], [-5.8, 0, -0.2, 1.2, 1.25, 1.6], [-7.6, 0, -0.1, 1.25, 1.2, 1.5]], [-2.6, 2.6, -8.6, 2.6, -3, 3.1], 7.9, false, THIGH);
const cannon = limb([[1, 0, -0.3, 0.9, 0.9, 1.2], [0, 0, 0, 1.3, 1.3, 1.8], [-1.8, 0, 0, 1.15, 1.1, 1.3], [-4.2, 0, 0.2, 1.05, 1.05, 1.1], [-6.3, 0, 0.5, 1.3, 1.25, 1.35]], [-2, 2, -7.2, 1.8, -2.6, 2.4], 15.3, false, THIGH);

/** A cloven hoof under its pastern, with the two little claws behind. */
const hoof = (T) => () => carveForm({
  K: 2.7, box: [-2.3, 2.3, -F.sole, 1.6, -2.2, 3], shell: 0.14, blend: 0.6, core: HOOF[0],
  shapes: [
    path('hide', [[0, 0.3, 0], [0, -1, 0.35]], 1.2, 1.25),
    ...[1, -1].flatMap((s) => [
      tube('hoof', 'y', [[-F.sole, s * 0.82, 0.55, 0.74, 1.75, 1.3], [-1.5, s * 0.78, 0.4, 0.68, 1.4, 1.2], [-0.7, s * 0.66, 0.2, 0.56, 1, 0.95]], { hard: true }),
      ell('hoof', [s * 0.7, -0.1, -1.35], [0.42, 0.56, 0.42], { hard: true }),
    ]),
  ],
  paint(q) {
    if (q.y < -F.sole) return 0;
    if (q.tag === 'hoof') return q.d > 0 || abs(q.x) < 0.12 ? 0 : toneAt(HOOF, clamp01(0.34 + (q.y + 2.3) * 0.16 + q.nz * 0.14 + (floor(q.y * 3.4) & 1 ? 0.06 : -0.04) + (hash3(floor(q.x * 2), 0, floor(q.z * 2), 5) - 0.5) * 0.12));
    const own = T.leg(20, true, 0);
    return hide(q, ramped(own), 20 - q.y, atan2(q.x, q.z) * 1.4 + 9, { size: 1.3, wide: 0.6, lip: q.y < -0.6 ? 0.3 : 0.1 });
  },
});

/** Her tail: two lengths of it hanging straight down, and the tassel. */
const tail = (len, r0, r1, last) => (T) => () => carveForm({
  K: 2.4, box: [-1.8, 1.8, last ? -len - 6.4 : -len - 1, 1.3, -1.8, 1.8], shell: last ? 0.34 : 0.14, blend: 0.6, core: T.base[1],
  shapes: [
    path('hide', [[0, 0.1, 0], [0, -len, 0]], r0, r1),
    ...(last ? [tube('tassel', 'y', [[-len - 5.6, 0, 0, 0.3, 0.3, 0.3], [-len - 3.4, 0, 0, 1.15, 1, 1], [-len - 1, 0, 0, 1.05, 0.95, 0.95], [-len + 0.8, 0, 0, 0.6, 0.6, 0.6]])] : []),
  ],
  paint(q) {
    const a = atan2(q.x, q.z) * 1.1 + 9;
    if (q.tag === 'tassel') return fur(q, 30 - q.y, a, { ramp: T.tassel, size: 2.2, wide: 0.62, lip: 0.4, seed: 5, tip: 0.1, more: T.tassel === WHITE ? 0.06 : 0.1 });
    return hide(q, T.base, 30 - q.y, a, { size: 1.6, wide: 0.6, lip: 0.1 });
  },
});

const forms = {};
/** The pieces of one coat; the bell, the tag and the shapes are the same for all three. */
export function cowForm(coat = 'pied') {
  const id = COATS[coat] ? coat : 'pied';
  if (forms[id]) return forms[id];
  const T = COATS[id];
  const [a, b] = F.tails;
  return forms[id] = joinForms([], 0.05, [
    ['chest', chest(T)], ['rump', rump(T)], ['neck', neck(T)], ['nape', nape(T)], ['head', head(T)], ['jaw', jaw(T)],
    ['earL', ear(T), { twin: 'earR' }], ['earL', tag], ['bell', bell],
    ['upperL', upper(T), { twin: 'upperR' }], ['shinL', shin(T), { twin: 'shinR' }], ['hoofL', hoof(T), { twin: 'hoofR' }],
    ['thighL', thigh(T), { twin: 'thighR' }], ['gaskinL', gaskin(T), { twin: 'gaskinR' }], ['cannonL', cannon(T), { twin: 'cannonR' }],
    ['tailA', tail(a, 0.95, 0.7)(T)], ['tailB', tail(b, 0.7, 0.56, true)(T)],
  ]);
}
export const COATED = Object.keys(COATS);
