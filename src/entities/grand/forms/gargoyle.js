import { hash3 } from '../../../engine/voxel.js';
import { both, carveForm, ell, horn, lathe, path, slab, vnoise } from '../../giantForm.js';
import { GLOW } from '../../piratePaint.js';
import { bodyKind, legOf, raise, thing } from './twoLegs.js';

/**
 * Noctharyx, the Belfry Fiend, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is its left. A
 * design unit is S metres at its own size; the game scales it up (GRAND_BOSSES).
 *
 * It was cut out of the same grey stone as the tower, to keep worse things off it, and in time there were no worse
 * things. The mason's blocking is still in it: big square muscles, a ram's horns, a face for frightening pigeons.
 * Lichen has the creases, and candle soot the cuts, and somebody has stood candles on its shoulder. The wings are slate,
 * leaded like a window, and a good deal of them is missing. The bell it wears was the tower's, and is cracked.
 */
export const S = 0.021;

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const STONE = [0x24262c, 0x3a3d45, 0x545861, 0x6e737c, 0x8a8f97, 0xa7abb0, 0xc6c8c8];
const LICHEN = [0x5c6438, 0x868a48, 0xb4ae62, 0x8c9c84];
const SLATE = [0x1e222b, 0x2d343f, 0x404955, 0x566170, 0x707c8a, 0x8e99a5];
const LEAD = [0x33363f, 0x565b66, 0x7f8590, 0xaab0ba];
const BRONZE = [0x33220f, 0x5c3f1a, 0x8c6428, 0xb98a3c, 0xe2b864, 0xf8e0a0];
const VERDIGRIS = [0x2e5a50, 0x4c8474];
const WAX = [0xa89a78, 0xd8cca4, 0xf4ecd0];
const EYE = [0xff9a2a | GLOW, 0xffd070 | GLOW, 0xfff4cc | GLOW];
const SOOT = 0x16171b;
const METALS = new Set([...LEAD, ...BRONZE]);

const mod = (v, n) => ((v % n) + n) % n;
const pick = (ramp, i) => ramp[i < 0 ? 0 : i >= ramp.length ? ramp.length - 1 : Math.floor(i)];
const die = (i, j, s) => hash3(i, j, 0, 1200 + s);
const at = (s, [x, y, z]) => [s * x, y, z];
const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** The stone: lit from above, black where rain never reaches, lichen in the folds, and a crack here and there. */
const stone = (q, lvl = 3.2, seed = 0) => {
  const { x, y, z } = q;
  const n = vnoise(x / 6, y / 7, z / 6, 1210 + seed);
  if (q.crease > 0.5 && vnoise(x / 5, y / 5, z / 5, 1220 + seed) > 0.6) return LICHEN[vnoise(x / 3, y / 3, z / 3, 1230) > 0.62 ? 1 : vnoise(x / 3, y / 3, z / 3, 1230) > 0.4 ? 3 : 0];
  const c = Math.abs(vnoise(x / 8, y / 10, z / 8, 1240 + seed) - 0.5);
  if (c < 0.01 && n > 0.5) return STONE[1];
  // A patch of lichen in the open, round, on what faces up.
  if (q.ny > 0.2 && vnoise(x / 4.4, y / 4.4, z / 4.4, 1250 + seed) > 0.79) return LICHEN[vnoise(x, y, z, 1251) > 0.5 ? 3 : 1];
  return pick(STONE, lvl + q.ny * 1.15 + q.nz * 0.25 - q.crease * 1.7 + (n - 0.5) * 1.3);
};
const lead = (q, k = 0) => pick(LEAD, 1.6 + k + q.ny * 0.8);
const bronze = (q, k = 0) => (q.crease > 0.5 || vnoise(q.x / 3, q.y / 5, q.z / 3, 1260) > 0.74 ? VERDIGRIS[vnoise(q.x, q.y, q.z, 1261) > 0.5 ? 1 : 0] : pick(BRONZE, 2.7 + k + q.ny * 0.9));

/** The box round a limb from `a` to `b`, `pad` out from it on each axis: below, then above. */
const around = (a, b, pad) => {
  const lo = a.map((v, i) => Math.min(v, b[i]) - pad[i]);
  const hi = a.map((v, i) => Math.max(v, b[i]) + (pad[i + 3] ?? pad[i]));
  return [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]];
};

/**
 * A feather cut out of slate, from `a` to `b` across the xy plane, `w` half wide and `th` half thick; `cut` is how much
 * of the end of it is gone. at() tells the painter how far along it a point is, and how far to one side.
 */
function plume(tag, a, b, w, th = 0.75, cut = 0) {
  const [dx, dy, dz] = b.map((v, i) => v - a[i]);
  const len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  const find = (x, y) => [((x - a[0]) * ux + (y - a[1]) * uy) / len, (x - a[0]) * -uy + (y - a[1]) * ux];
  return {
    tag, hard: true, at: find,
    d(x, y, z) {
      const [t, u] = find(x, y);
      const tt = t < 0 ? 0 : t > 1 ? 1 : t;
      const half = w * (0.62 + 0.38 * Math.sin(Math.min(1, tt * 1.5) * Math.PI * 0.5)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (tt - 0.72) / 0.28) ** 2));
      // Broken off across, in a step or two, as slate goes.
      const end = 1 - cut - (cut ? (Math.floor(u * 0.8 + 40) % 2) * 0.05 + u * 0.012 : 0);
      const mid = a[2] + dz * tt + u * u * 0.012;
      return Math.max(Math.abs(u) - half, (t - end) * len, -t * len - 1, Math.abs(z - mid) - th);
    },
  };
}
/** Its colour: a leaded quill, barbs cut on the slant either side of it, worn pale along the edge. */
const slate = (q, k = 0) => {
  const [t, u] = q.shape.at(q.x, q.y);
  const au = Math.abs(u);
  if (au < 0.55 && t < 0.9) return LEAD[2];
  const barb = mod(t * 40 + au * 0.9, 3.4) < 0.75;
  return pick(SLATE, 2.6 + k + (barb ? -0.9 : 0) + (t > 0.86 ? 1 : 0) + (vnoise(q.x / 9, q.y / 9, 0, 1270) - 0.5) * 1.2);
};

/* ------------------------------------------------------------ where the joints are ------------------------------------------------------------ */

const HIPS = [0, 45, -3];
const CHEST = [0, 54, -2];
const NECK = [0, 80, 4];
const HEAD = [0, 89, 12];
const JAW = [0, 87.6, 15];
const SHOULDER = [18, 76, 0];
const ELBOW = [22.6, 55, -1.4];
const WRIST = [23.4, 34, 0.6];
const LEG = { hip: [8.8, 44, -3], knee: [11.6, 28.4, 7.6], hock: [12, 14, -6.8], paw: [12, 4.4, 0] };
const TAIL = [[0, 44, -10], [0, 35, -20], [0, 22, -27], [0, 9.6, -36], [0, 5, -49]];
const WING = [7, 79, -10];
const BEND = [27, 96, -13];
const TIP = [43, 107, -14];
const BELL = [0, 75.4, 17.6];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

function chest() {
  // The chain it wears: from behind its neck down to the bell, bronze, link over link.
  const chain = both((s) => Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const p = [s * (11.4 * Math.cos(t * Math.PI * 0.5) ** 0.8), 87.4 - 10.4 * t ** 1.5, -2.6 + 19 * Math.sin(t * Math.PI * 0.5)];
    return ell('chain', p, i % 2 ? [1.2, 1.9, 1.9] : [2, 1.5, 1.2], { hard: true });
  }));
  // Candles, on its left shoulder, burned down to different heights.
  const candles = [[12.6, 85, 3, 7], [15.6, 83.6, 0.4, 4.6], [11.6, 85.4, -1.6, 5]].flatMap(([x, y, z, h]) => [
    path('wax', [[x, y - 2, z], [x, y + h, z]], 1.5, 1.35, { hard: true }), ell('wax', [x, y - 1, z], [2.5, 1.6, 2.5], { hard: true }),
    path('wax', [[x + 1.2, y + h * 0.7, z + 0.8], [x + 1.7, y - 3.4, z + 1.6]], 0.6, 0.8, { hard: true }), path('flame', [[x, y + h + 0.6, z], [x, y + h + 3.6, z]], 0.95, 0.2, { hard: true }),
  ]);
  return carveForm({
    K: 1.32, pivot: CHEST, box: [-24, 24, 49, 98, -18, 20], blend: 1.5, core: STONE[1], shapes: [
      ell('rib', [0, 69, 0], [15.4, 13, 11.6]), ell('waist', [0, 57, -1], [10.6, 8, 8.4]), ell('hump', [0, 78, -6], [12, 7.4, 7.4]),
      ...both((s) => [
        slab('pec', [s * 7, 74.4, 8], [6.4, 4.8, 3.6], 2.6), ell('front', [s * 15.4, 77, 0], [7, 6.4, 7.6]),
        path('trap', [[s * 3, 85, 1], [s * 14.6, 80, -1]], 5.4, 4.4), ell('lat', [s * 12, 66, -3], [4.6, 9.6, 7.4]),
        ...[0, 1].map((i) => slab('ab', [s * 3.5, 64.4 - i * 6.2, 8.8 - i * 1.4], [2.7, 2.4, 2], 1.2)),
        ...[0, 1, 2].map((i) => path('ribs', [[s * 8, 67 - i * 3.6, 9.2 - i], [s * 12.6, 66 - i * 3.6, 3.6]], 1.2, 0.9)),
      ]),
      ...chain, ...candles,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'chain') return bronze(q);
      if (q.tag === 'flame') return EYE[q.shape.along(q.x, q.y, q.z) < 0.5 ? 2 : 1];
      if (q.tag === 'wax') return pick(WAX, 1.5 + q.ny * 0.9 - q.crease);
      // Wax on the stone under them, and the soot that goes up it.
      if (q.x > 8.6 && q.x < 18.6 && q.z > 0 && q.z < 9.6 && q.y < 86 && q.y > 74 + 6 * vnoise(q.x / 1.6, 0, 0, 1280)) return WAX[1];
      // The mason's mark, on its breast: three strokes of a chisel, like a crow's foot.
      const [mx, my] = [q.x + 8, q.y - 72];
      if (q.z > 9 && my > 0 && my < 5 && Math.min(Math.abs(mx), Math.abs(Math.abs(mx) - my * 0.62)) < 0.42) return STONE[0];
      return stone(q, q.tag === 'pec' || q.tag === 'ab' ? 3.7 : 3, 1);
    },
  });
}

/** Its hips; and leaves cut round them, because there was a bishop to think of. */
function hips() {
  const leaves = [[0, 46, 7.4, 19, 5.4], [-7.6, 47, 5.6, 15.6, 4.6], [7.6, 47, 5.6, 15.6, 4.6]].map(([x, y, z, l, w]) => plume('leaf', [x, y + 5, z + 1], [x * 1.16, y + 5 - l, z + 2.6], w, 1.1));
  return carveForm({
    K: 1.36, pivot: HIPS, box: [-17, 17, 29, 60, -15, 14], blend: 1.5, core: STONE[1], shapes: [
      ell('hip', [0, 45, -3], [12, 8.4, 9]), ell('waist', [0, 53, -1.6], [10, 6.6, 7.8]), ell('rump', [0, 42.6, -7], [9, 6.6, 5.6]),
      ...both((s) => horn('spur', [s * 11, 50, -2], [s, 0.5, -0.4], 5.4, 1.7, [0, 1, 0])),
      ...[-2, -1, 0, 1, 2].map((i) => slab('band', [i * 5, 51.6 - Math.abs(i) * 0.1, 7 - i * i * 1.5], [2.2, 1.7, 1.4], 0.5)), ...leaves,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'band') return lead(q, 0.4);
      if (q.tag !== 'leaf') return stone(q, 2.9, 2);
      const [t, u] = q.shape.at(q.x, q.y);
      return Math.abs(u) < 0.6 ? STONE[1] : mod(t * 17 - Math.abs(u) * 0.8, 3.2) < 0.8 ? STONE[2] : stone(q, 3.9, 3);
    },
  });
}

function neck() {
  return carveForm({
    K: 1.36, pivot: NECK, box: [-14, 14, 70, 100, -12, 20], blend: 1.6, core: STONE[1], shapes: [
      path('neck', [[0, 76, 0], [0, 84, 5], [0, 90, 10]], 9.4, 7),
      ...both((s) => path('cord', [[s * 4.6, 80, 8.4], [s * 5.4, 86, 11]], 1.8, 1.6)),
      // A mane, cut in flat locks.
      ...[0, 1, 2, 3, 4].flatMap((i) => [-1, 0, 1].map((j) => horn('lock', [j * (4.4 + i * 0.5), 95 - i * 4, 2.4 - i * 2.2 - Math.abs(j)], [j * 0.6, -0.5, -1], 7.4, 2.5, [0, -2.4, 0]))),
    ],
    paint: (q) => (q.d > 0 ? 0 : stone(q, q.tag === 'lock' ? 3.5 - q.shape.along(q.x, q.y, q.z) : 2.6, 4)),
  });
}

/** A ram's horn: back, down, round under the ear and forward again, ringed as they are. */
const ramHorn = (s) => path('horn', Array.from({ length: 19 }, (_, i) => {
  const t = i / 18;
  const a = 1.05 + t * 6.1;
  const R = 9.6 - t * 5.4;
  return [s * (4.6 + 7.4 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5) + t * 5), 94.4 + Math.sin(a) * R, 6.4 + Math.cos(a) * R];
}), 3.9, 0.9, { hard: true });

function head() {
  return carveForm({
    K: 1.85, pivot: HEAD, box: [-21, 21, 78, 109, -6, 30], blend: 1.3, core: STONE[0], shapes: [
      ell('skull', [0, 94, 11.6], [7.4, 6.6, 7.8]), slab('muzzle', [0, 91.6, 20.6], [4.4, 3, 4.8], 2),
      ell('nose', [0, 94, 25], [3.1, 1.9, 2]), path('bridge', [[0, 98, 17.6], [0, 95.4, 23]], 2, 1.7),
      ...both((s) => [
        // A brow like a shelf, to keep the rain out of its eyes; cheeks to match; a lip lifted for four hundred years.
        path('brow', [[s * 1.4, 97.4, 19.6], [s * 5, 99.4, 18], [s * 8.4, 98.8, 13]], 2, 1.5), ell('cheek', [s * 6, 91.4, 15.4], [2.8, 3.4, 4]),
        path('lip', [[s * 5, 89, 16], [s * 4.8, 90, 22], [s * 2.4, 90.8, 26]], 1.4, 1.1),
        path('tooth', [[s * 3.4, 89.6, 24], [s * 3.8, 86.6, 24.6], [s * 3.6, 84, 24]], 1.25, 0.25, { hard: true }),
        ...[0, 1, 2].map((i) => path('tooth', [[s * (4.1 + i * 0.2), 89.4, 21 - i * 2.2], [s * (4.1 + i * 0.2), 87.4, 21 - i * 2.2]], 0.9, 0.35, { hard: true })),
        path('tooth', [[s * 1.2, 89.6, 25.4], [s * 1.2, 87.8, 25.4]], 0.9, 0.4, { hard: true }),
        path('ear', [[s * 6.8, 93.4, 9.4], [s * 12, 94.8, 9.6], [s * 18, 98, 7.4]], 2.8, 0.4, { flat: 0.55 }),
        ramHorn(s),
      ]),
      horn('crest', [0, 100, 12], [0, 1, -0.4], 6, 1.8, [0, 0, -2]), horn('crest', [0, 99.4, 7], [0, 0.8, -0.8], 6, 1.8, [0, 0, -1]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const ax = Math.abs(x);
      if (tag === 'tooth') return STONE[y > 88.6 ? 4 : 6];
      if (tag === 'horn') {
        const t = q.shape.along(x, y, z);
        return t > 0.03 && mod(t * 26, 1) < 0.24 ? STONE[1] : stone(q, 4.1 - t * 0.8, 5);
      }
      // The eyes: deep under the brow, and somebody is in.
      if (z > 14 && z < 22 && ax > 2 && ax < 7.4) {
        const r = ((ax - 4.7) / 2.1) ** 2 + ((y - 95.4 - (ax - 4.7) * 0.26) / 1.15) ** 2;
        if (r < 0.28) return EYE[2];
        if (r < 1) return EYE[r < 0.62 ? 1 : 0];
        if (r < 2.4) return SOOT;
      }
      if (tag === 'nose' && q.nz > 0.2 && Math.hypot(ax - 1.4, y - 93.6) < 0.75) return SOOT;
      if (y < 90 && q.ny < -0.4) return 0x3a2420;
      // Soot has run from the corners of its eyes.
      if (ax > 4 && ax < 5.6 && y < 94 && y > 89.4 && z > 14 && vnoise(x, y / 4, 0, 1290) > 0.34) return STONE[0];
      return stone(q, tag === 'brow' || tag === 'bridge' ? 4 : tag === 'ear' ? 3 : 3.5, 6);
    },
  });
}
const jaw = () => carveForm({
  K: 1.85, pivot: JAW, box: [-7, 7, 74, 91, 10, 28], blend: 1.2, core: 0x3a2420, shapes: [
    path('jaw', [[0, 86.4, 14], [0, 84.6, 19], [0, 85, 24]], 4, 2.9, { flat: 1.3 }), ell('chin', [0, 83.6, 23.6], [3, 2.4, 2.2]),
    path('tongue', [[0, 87.2, 16], [0, 87.8, 21], [0, 87, 25.4]], 1.8, 1.3, { flat: 1.4, hard: true }),
    ...both((s) => [path('tooth', [[s * 2.8, 86, 24.2], [s * 3, 89, 24.6], [s * 2.7, 91, 24]], 1.15, 0.25, { hard: true }), ...[0, 1, 2].map((i) => path('tooth', [[s * 3.8, 86, 21 - i * 2.2], [s * 3.8, 88, 21 - i * 2.2]], 0.85, 0.3, { hard: true }))]),
    // A beard, carved in three.
    ...[-1, 0, 1].map((i) => horn('lock', [i * 2, 83.4, 21.6 - Math.abs(i)], [i * 0.3, -1, 0.1], 8.4 - Math.abs(i) * 2, 1.9, [0, 0, 1.6])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return STONE[q.y > 87.6 ? 6 : 4];
    if (q.tag === 'tongue') return 0x6a3c34;
    return q.ny > 0.5 && q.y > 85.4 ? 0x3a2420 : stone(q, 3.4, 7);
  },
});

/* ------------------------------------------------------------ the bell ------------------------------------------------------------ */

const PROF = [[0, 1.4], [1, 4], [3, 5.8], [9, 6.8], [14, 8.6], [17, 10.8], [18.4, 11.2]];
/** The tower's own, with a crack in it that can be heard from the road. */
const bell = () => carveForm({
  K: 1.9, pivot: [0, 0, 0], box: [-12, 12, -23, 4, -12, 12], core: BRONZE[0], shapes: [
    lathe('bell', [0, -3, 0], PROF, 'y', { wall: 1.3 }),
    ...both((s) => path('ear', [[0, 2, 0], [s * 2.2, 0, 0], [s * 1.6, -3.4, 0]], 1, 1, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ear') return bronze(q, 0.6);
    const h = -3 - q.y;
    const a = Math.atan2(q.x, q.z);
    const r = Math.hypot(q.x, q.z);
    // The crack: up from the lip, and it forks.
    const zig = 0.5 + Math.sin(h * 1.1) * 0.07 + Math.sin(h * 2.3) * 0.04;
    if (h > 6 && Math.abs(a - zig) * r < 0.35 + (h - 6) * 0.07) return 0;
    if (h > 5 && Math.abs(a - zig) * r < 1.2 + (h - 6) * 0.07) return BRONZE[0];
    if (r < 9.6 && q.ny < -0.5 && h < 17) return BRONZE[0];
    if (Math.abs(h - 4.4) < 0.5 || Math.abs(h - 13) < 0.5 || Math.abs(h - 14.6) < 0.4 || h > 17.4) return BRONZE[4];
    if (h > 6.4 && h < 10.6 && mod(a * 3.2 + 0.5, 1) < 0.5 && Math.abs(h - 8.5) < 1.5) return BRONZE[1];
    return bronze(q, 0.2);
  },
});
const clapper = () => carveForm({
  K: 1.8, pivot: [0, 0, 0], box: [-4, 4, -22, 1, -4, 4], core: LEAD[0], shapes: [path('rod', [[0, 0, 0], [0, -16, 0]], 0.9, 1.1, { hard: true }), ell('ball', [0, -17.4, 0], [3, 3.2, 3], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : lead(q, q.tag === 'ball' ? 0.6 : -0.4)),
});

/* ------------------------------------------------------------ wings ------------------------------------------------------------ */

/** The arm of it, from the shoulder to the bend, with the five that hang from there and what covers the roots of them. */
const wingArm = (s) => () => {
  const [A, B] = [at(s, WING), at(s, BEND)];
  const hang = [0, 1, 2, 3, 4].map((i) => {
    const r = lerp3(A, B, 0.12 + i * 0.2);
    return plume('plume', [r[0], r[1] - 1, r[2] - 0.8 + (i % 2) * 1.1], [r[0] + s * (1 + i * 1.7), r[1] - 26 - i * 3.8, r[2] - 3], 4.4, 0.8, [0.1, 0, 0.22, 0.06, 0][i]);
  });
  const cover = [0, 1, 2, 3, 4, 5].map((i) => {
    const r = lerp3(A, B, 0.06 + i * 0.18);
    return plume('cover', [r[0], r[1], r[2] + 1.8], [r[0] + s * (0.6 + i * 0.7), r[1] - 12.6 - i * 0.6, r[2] + 0.8], 2.9, 0.8);
  });
  return carveForm({
    K: 1.1, pivot: A, box: [Math.min(A[0], B[0]) - 7 - (s < 0 ? 6 : 0), Math.max(A[0], B[0]) + 7 + (s > 0 ? 6 : 0), 36, 101, -20, -5], blend: 1, core: STONE[1], shapes: [
      path('bone', [A, lerp3(A, B, 0.55).map((v, i) => v + [0, 1.4, 0][i]), B], 4.2, 3), ell('knot', B, [3.8, 3.8, 3.4]), ...hang, ...cover,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'plume') return slate(q);
      if (q.tag === 'cover') return slate(q, 1);
      if (q.tag === 'bone' && mod(q.shape.along(q.x, q.y, q.z) * 5, 1) < 0.16) return lead(q, 0.6);
      return stone(q, 3.4, 8);
    },
  });
};
/** And the hand of it: a thumb with a hook, and seven long ones, not all as long as they were. */
const wingHand = (s) => () => {
  const [A, B] = [at(s, BEND), at(s, TIP)];
  const fan = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const r = lerp3(A, B, 0.04 + i * 0.155);
    const a = -1.5 + i * 0.262;
    const l = 36 + i * 1.6 - (i > 4 ? (i - 4) * 5 : 0);
    return plume('plume', [r[0], r[1] - 0.6, r[2] - 0.8 + (i % 2) * 1.1], [r[0] + s * Math.cos(a) * l, r[1] + Math.sin(a) * l, r[2] - 3], 4.3, 0.8, (s > 0 ? [0, 0.16, 0, 0.3, 0.05, 0, 0.12] : [0.24, 0, 0.08, 0, 0.36, 0.1, 0])[i]);
  });
  const cover = [0, 1, 2, 3, 4].map((i) => {
    const r = lerp3(A, B, 0.05 + i * 0.2);
    const a = -1.45 + i * 0.3;
    return plume('cover', [r[0], r[1], r[2] + 1.8], [r[0] + s * Math.cos(a) * 14, r[1] + Math.sin(a) * 14, r[2] + 0.8], 3, 0.8);
  });
  const far = A[0] + s * 53;
  return carveForm({
    K: 1.05, pivot: A, box: [Math.min(far, A[0] - 6), Math.max(far, A[0] + 6), 54, 118, -22, -7], blend: 1, core: STONE[1], shapes: [
      path('bone', [A, B], 3, 1.6), horn('hook', [A[0], A[1] + 2, A[2] + 1], [s * -0.2, 1, 0.5], 11, 2.1, [s * 2, 0, 3]), ...fan, ...cover,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'plume') return slate(q, -0.2);
      if (q.tag === 'cover') return slate(q, 1);
      if (q.tag === 'hook') return STONE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 5 : 3];
      return mod(q.shape.along(q.x, q.y, q.z) * 4, 1) < 0.18 ? lead(q, 0.6) : stone(q, 3.4, 9);
    },
  });
};

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const upperArm = (s) => () => {
  const [A, B] = [at(s, SHOULDER), at(s, ELBOW)];
  return carveForm({
    K: 1.36, pivot: A, box: around(A, B, [11, 6, 10, 11, 9, 10]), blend: 1.5, core: STONE[1], shapes: [
      path('arm', [A, B], 6, 4.4), ell('delt', [A[0] + s * 2, A[1] - 1.4, A[2]], [6.6, 8, 7.4]),
      slab('bicep', [A[0] + s * 1.6, A[1] - 11, A[2] + 3], [3.6, 5.2, 2.6], 2.2), ell('tricep', [A[0] + s * 2.4, A[1] - 10, A[2] - 3], [4.6, 8, 4.2]),
      // Three short feathers off the shoulder, like a plate.
      ...[-1, 0, 1].map((i) => horn('scale', [A[0] + s * 6.6, A[1] + 3.4 - Math.abs(i) * 0.8, A[2] + i * 4.4], [s * 0.7, -1, i * 0.2], 10.4, 2.8, [s * -1.6, 0, 0])),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'scale' ? pick(SLATE, 4.4 - q.shape.along(q.x, q.y, q.z) * 2 + q.ny) : stone(q, q.tag === 'delt' ? 3.6 : 3.1, 10 + s)),
  });
};
const foreArm = (s) => () => {
  const [A, B] = [at(s, ELBOW), at(s, WRIST)];
  const h = (q) => (A[1] - q.y) / (A[1] - B[1]);
  return carveForm({
    K: 1.42, pivot: A, box: around(A, B, [9, 4, 13, 9, 5, 9]), blend: 1.5, core: STONE[1], shell: 1, shapes: [
      path('arm', [A, lerp3(A, B, 0.5), B], 5, 3.7), ell('brach', [A[0] + s * 1, A[1] - 6, A[2] + 1], [5.6, 7.8, 5.4]),
      ...[0, 1, 2].map((i) => horn('spur', [A[0] + s * 1.4, A[1] - 1.6 - i * 5, A[2] - 3.4], [s * 0.2, -0.5, -1], 8.6 - i * 1.4, 2.2, [0, 1.4, 0])),
    ],
    paint(q) {
      // A band of lead round each wrist, where it was cramped to the wall.
      const t = h(q);
      if (t > 0.72 && t < 0.9 && q.tag !== 'spur') return q.d > 0.9 ? 0 : lead(q, t < 0.75 || t > 0.87 ? 1.2 : 0);
      return q.d > 0 ? 0 : stone(q, q.tag === 'spur' ? 4 : 3.2, 12 + s);
    },
  });
};
const palm = (s) => () => {
  const [x, y, z] = at(s, WRIST);
  return carveForm({
    K: 1.6, pivot: [x, y, z], box: [x - 8, x + 8, y - 12, y + 4, z - 6, z + 6], blend: 1.4, core: STONE[0], shapes: [
      ell('wrist', [x, y, z], [3.7, 3.2, 3.4]), slab('palm', [x, y - 5.4, z + 0.3], [5.2, 4.2, 2.8], 2), ...[-1.5, -0.5, 0.5, 1.5].map((i) => ell('knuckle', [x + i * 2.8, y - 9.2 + Math.abs(i) * 0.5, z + 1.2], [1.8, 1.8, 2.2])),
    ],
    paint: (q) => (q.d > 0 ? 0 : stone(q, q.tag === 'knuckle' ? 3.8 : 3, 14)),
  });
};
/** Its talons: pale at the points, where they have been sharpened on the parapet. */
const talon = (q) => STONE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 6 : q.shape.along(q.x, q.y, q.z) > 0.3 ? 4 : 1];
const fingers = (s) => () => {
  const [x, y0, z] = at(s, WRIST);
  const y = y0 - 9.2;
  return carveForm({
    K: 1.7, pivot: [x, y, z + 0.6], box: [x - 10, x + 10, y - 19, y + 2, z - 8, z + 5], blend: 1, core: STONE[0], shapes: [-1.5, -0.5, 0.5, 1.5].flatMap((i) => {
      // One of them is the longest: it is the one the light runs from.
      const l = 7 - Math.abs(i) * 0.7 + (i === s * 0.5 ? 0.9 : 0);
      const X = x + i * 2.9;
      const dx = i * 0.5;
      return [
        path('finger', [[X, y, z + 1.2], [X + dx, y - l * 0.6, z + 1.5], [X + dx * 1.6, y - l, z + 0.2]], 2, 1.7),
        path('claw', [[X + dx * 1.5, y - l + 0.6, z + 0.8], [X + dx * 2.1, y - l - 4, z + 0.8], [X + dx * 2.4, y - l - 7.6, z - 1.8], [X + dx * 2.4, y - l - 9.6, z - 5.4]], 1.6, 0.25, { hard: true, flat: 0.78 }),
      ];
    }),
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? talon(q) : stone(q, 3.4, 15)),
  });
};
const thumb = (s) => () => {
  const [x, y, z] = at(s, WRIST);
  const X = x - s * 4;
  return carveForm({
    K: 1.7, pivot: [X, y - 3.6, z - 1], box: [X - 5, X + 5, y - 18, y - 1, z - 8, z + 3], blend: 1, core: STONE[0], shapes: [
      path('finger', [[X, y - 3.6, z - 1], [X - s * 1.4, y - 6.6, z - 2.4], [X - s * 1.6, y - 9, z - 2.6]], 2, 1.6), path('claw', [[X - s * 1.6, y - 8.6, z - 2.6], [X - s * 1.8, y - 12, z - 2], [X - s * 1.6, y - 15.2, z - 0.4]], 1.5, 0.25, { hard: true, flat: 0.8 }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? talon(q) : stone(q, 3.2, 16)),
  });
};

/* ------------------------------------------------------------ legs and tail ------------------------------------------------------------ */

const thigh = (s) => () => {
  const [A, B] = [at(s, LEG.hip), at(s, LEG.knee)];
  return carveForm({
    K: 1.3, pivot: A, box: around(A, B, [10, 6, 13, 11, 8, 8]), blend: 1.6, core: STONE[1], shapes: [
      path('leg', [A, B], 7.8, 5), slab('quad', [s * 11, 37.6, 4.4], [4.6, 8, 4.4], 3.2, { rot: [0.5, 0, 0] }), ell('ham', [s * 10.4, 37.4, -4.4], [6.2, 9, 6.4]), ell('knee', B, [4.8, 4.8, 4.8]),
      horn('spur', [B[0], B[1] + 1, B[2] + 3], [0, 0.4, 1], 5.4, 2.2, [0, 1.4, 0]),
    ],
    paint: (q) => (q.d > 0 ? 0 : stone(q, q.tag === 'quad' ? 3.6 : q.tag === 'spur' ? 4.2 : 3, 17 + s)),
  });
};
const shin = (s) => () => {
  const [A, B] = [at(s, LEG.knee), at(s, LEG.hock)];
  return carveForm({
    K: 1.36, pivot: A, box: around(A, B, [8, 5, 9, 8, 5.4, 6]), blend: 1.5, core: STONE[1], shapes: [
      path('leg', [A, B], 4.8, 3), ell('calf', [s * 11.8, 24, 2.4], [4.8, 7, 5.6], { rot: [0.72, 0, 0] }), ell('hock', B, [3.3, 3.5, 3.5]), horn('spur', [B[0], B[1] + 1, B[2] - 2], [0, 0.5, -1], 6.4, 1.9, [0, 1.6, 0]),
    ],
    paint: (q) => (q.d > 0 ? 0 : stone(q, q.tag === 'calf' ? 3.4 : 2.9, 19)),
  });
};
const cannon = (s) => () => {
  const [A, B] = [at(s, LEG.hock), at(s, LEG.paw)];
  return carveForm({
    K: 1.42, pivot: A, box: around(A, B, [6, 3, 6, 6, 4, 6]), blend: 1.2, core: STONE[1], shapes: [path('leg', [A, B], 3.3, 3.5), path('tendon', [[A[0], A[1] + 1.4, A[2] - 2.6], [B[0], B[1] + 2, B[2] - 3]], 1.4, 1.2)],
    paint: (q) => (q.d > 0 ? 0 : stone(q, 3, 20)),
  });
};
const paw = (s) => () => {
  const [x, y, z] = at(s, LEG.paw);
  return carveForm({
    K: 1.5, pivot: [x, y, z], box: [x - 10, x + 10, 0, 10, z - 13, z + 19], blend: 1.2, core: STONE[0], shapes: [
      ell('pad', [x, 3.6, z + 2.4], [5.4, 3.6, 6]),
      // Three toes ahead and one behind, as an eagle has.
      ...[-1, 0, 1].flatMap((i) => [
        path('toe', [[x + i * 2.6, 3.2, z + 4], [x + i * 5, 3.2, z + 8.6 - Math.abs(i)], [x + i * 6.2, 2.2, z + 12 - Math.abs(i) * 2]], 2.5, 1.9),
        path('claw', [[x + i * 6.2, 2.6, z + 12 - Math.abs(i) * 2], [x + i * 6.8, 2.8, z + 15 - Math.abs(i) * 2], [x + i * 7.2, 0.4, z + 17.6 - Math.abs(i) * 2]], 1.6, 0.3, { hard: true }),
      ]),
      path('toe', [[x, 3, z - 3], [x, 2.6, z - 6.6]], 2.2, 1.7), path('claw', [[x, 2.6, z - 6.6], [x, 2.8, z - 9], [x, 0.5, z - 11.6]], 1.4, 0.3, { hard: true }),
    ],
    paint: (q) => (q.d > 0 || q.y < 0 ? 0 : q.tag === 'claw' ? talon(q) : stone(q, q.tag === 'toe' ? 3.6 : 3.1, 21)),
  });
};
/** The tail, in lapped rings; the end of it was a leaf, before the lightning. */
const tail = (i) => () => {
  const [A, B] = [TAIL[i], TAIL[i + 1]];
  const r = [5, 3.8, 2.9, 2.2, 1.5];
  const last = i === 3;
  return carveForm({
    K: 1.3, pivot: A, box: around(A, B, last ? [9, 6, 12, 9, 6, 5] : [7, 6, 6]), blend: 1, core: STONE[1], shapes: [
      path('tail', [A, B], r[i], r[i + 1]), ...[0.2, 0.7].map((t) => horn('spur', lerp3(A, B, t), [0, 1, -0.3], 6 - i, 1.8, [0, 0, -1.6])),
      ...(last ? [path('blade', [B, [B[0] + 5.6, B[1], B[2] + 2], [B[0] + 1, B[1], B[2] - 10]], 2.6, 0.5, { flat: 0.6 }), path('blade', [B, [B[0] - 4.4, B[1], B[2] - 0.6], [B[0] - 3.8, B[1], B[2] - 4.4]], 2.6, 1.6, { flat: 0.6 })] : []),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'tail' && mod(q.shape.along(q.x, q.y, q.z) * 4, 1) < 0.17 ? STONE[1] : stone(q, q.tag === 'tail' ? 3 : 3.9, 22)),
  });
};

/* ------------------------------------------------------------ what it throws and pulls down ------------------------------------------------------------ */

const K1 = 1.1;
const prop = (make) => () => thing(make, S * 2.4, METALS);
/** One of its feathers, on its own, flying along +z. */
export const quill = prop(() => carveForm({
  K: 1.2, pivot: [0, 0, 0], box: [-4, 4, -2, 2, -16, 17], core: SLATE[1], shapes: [{ tag: 'q', hard: true, d(x, y, z) { const t = (z + 15) / 31; const w = 3.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)) ** 0.7); return Math.max(Math.abs(x) - w, Math.abs(y - x * x * 0.04) - 0.8, Math.abs(z - 0.5) - 15.5); } }],
  paint: (q) => (q.d > 0 ? 0 : Math.abs(q.x) < 0.5 ? LEAD[2] : mod(q.z + Math.abs(q.x) * 0.9, 3) < 0.7 ? SLATE[1] : SLATE[q.z > 9 ? 5 : 3]),
}));
/** What there is in the roof: an ashlar, a drum of a column, a finial, a boss with a face on it. Each about its middle. */
const ashlar = (x, y, z, seed) => prop(() => carveForm({
  K: K1, pivot: [0, 0, 0], box: [-x - 2, x + 2, -y - 2, y + 2, -z - 2, z + 2], core: STONE[2], shapes: [slab('block', [0, 0, 0], [x, y, z], 0.8)],
  paint(q) {
    // A corner off it, and mortar on its bed.
    const chip = vnoise(q.x / 7, q.y / 7, q.z / 7, 1300 + seed) * 9 + (x + y + z) - Math.abs(q.x) - Math.abs(q.y) - Math.abs(q.z);
    if (q.d > 0 || chip < 5.4) return 0;
    if (chip < 7) return STONE[5];
    if (Math.abs(q.ny) > 0.7) return vnoise(q.x / 3, 0, q.z / 3, seed) > 0.4 ? 0xb8b09a : STONE[4];
    const e = Math.min(x - Math.abs(q.x) + (Math.abs(q.nx) > 0.6 ? 9 : 0), y - Math.abs(q.y), z - Math.abs(q.z) + (Math.abs(q.nz) > 0.6 ? 9 : 0));
    return e < 1.4 ? STONE[5] : e < 2 ? STONE[2] : stone(q, 3.4, 23 + seed);
  },
}));
const drum = prop(() => carveForm({
  K: K1, pivot: [0, 0, 0], box: [-13, 13, -12, 12, -13, 13], core: STONE[2], shapes: [lathe('drum', [0, 11, 0], [[0, 12], [3, 12], [4, 10.4], [22, 10.4]], 'y')],
  paint: (q) => (q.d > 0 || (q.y < -6 && vnoise(q.x / 6, 0, q.z / 6, 1310) * 9 > q.y + 14) ? 0 : q.y < 7 && Math.abs(q.ny) < 0.6 && mod(Math.atan2(q.x, q.z) * 1.91, 1) < 0.3 ? STONE[2] : stone(q, 3.6, 25)),
}));
const finial = prop(() => carveForm({
  K: K1, pivot: [0, 0, 0], box: [-13, 13, -17, 18, -13, 13], core: STONE[2], blend: 1, shapes: [
    slab('foot', [0, -13, 0], [8, 3, 8], 0.8), lathe('spire', [0, 17, 0], [[0, 0.6], [8, 3.4], [28, 6.4]], 'y'), ...[0, 1, 2, 3].flatMap((i) => { const a = (i * Math.PI) / 2; return [0, 1].map((k) => horn('crocket', [Math.sin(a) * (4 + (1 - k) * 1.4), -4 + k * 10, Math.cos(a) * (4 + (1 - k) * 1.4)], [Math.sin(a), 0.5, Math.cos(a)], 6.4 - k * 1.6, 2.2, [0, 2.4, 0])); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : stone(q, q.tag === 'crocket' ? 4 : 3.3, 26)),
}));
const mask = prop(() => carveForm({
  K: 1.25, pivot: [0, 0, 0], box: [-14, 14, -13, 14, -9, 13], core: STONE[1], blend: 1.2, shapes: [
    ell('face', [0, 0, 0], [11, 11.4, 8]), ell('nose', [0, 0, 9], [2.4, 3.4, 2.6]), ...both((s) => [path('brow', [[s * 1.4, 4, 8.4], [s * 8, 6, 4.6]], 1.9, 1.5), ell('cheek', [s * 5, -2.4, 6.4], [3, 2.8, 2.6]), horn('leaf', [s * 8, 6, 0], [s, 0.8, 0], 8, 3, [0, 2, 0]), horn('leaf', [s * 9, -4, 0], [s, -0.6, 0], 7, 3)]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.z > 3 && ((Math.abs(q.x) - 4.4) / 2) ** 2 + ((q.y - 2) / 1.3) ** 2 < 1 ? SOOT : q.z > 4 && Math.hypot(q.x / 4, (q.y + 6.4) / 1.9) < 1 ? SOOT : stone(q, 3.6, 27)),
}));
/** One for each mark, in the order of them. */
export const MASONRY = [ashlar(13, 8, 9, 1), drum, finial, mask, ashlar(9, 9, 12, 2), drum, ashlar(11, 7, 8, 3)];

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const SIDES = [['R', -1], ['L', 1]];
const SPEC = [
  { id: 'hips', parent: null, pivot: HIPS, make: hips },
  { id: 'chest', parent: 'hips', pivot: CHEST, make: chest },
  { id: 'neck', parent: 'chest', pivot: NECK, make: neck },
  { id: 'head', parent: 'neck', pivot: HEAD, make: head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: jaw },
  { id: 'bell', parent: 'chest', pivot: BELL, make: bell },
  { id: 'clapper', parent: 'bell', pivot: [BELL[0], BELL[1] - 4, BELL[2]], make: clapper },
  ...SIDES.flatMap(([n, s]) => [
    { id: `u${n}`, parent: 'chest', pivot: at(s, SHOULDER), make: upperArm(s) },
    { id: `f${n}`, parent: `u${n}`, pivot: at(s, ELBOW), make: foreArm(s) },
    { id: `h${n}`, parent: `f${n}`, pivot: at(s, WRIST), make: palm(s) },
    { id: `g${n}`, parent: `h${n}`, pivot: [s * WRIST[0], WRIST[1] - 9.2, WRIST[2] + 0.6], make: fingers(s) },
    { id: `t${n}`, parent: `h${n}`, pivot: [s * (WRIST[0] - 4), WRIST[1] - 3.6, WRIST[2] - 1], make: thumb(s) },
    { id: `lu${n}`, parent: 'hips', pivot: at(s, LEG.hip), make: thigh(s) },
    { id: `ll${n}`, parent: `lu${n}`, pivot: at(s, LEG.knee), make: shin(s) },
    { id: `lc${n}`, parent: `ll${n}`, pivot: at(s, LEG.hock), make: cannon(s) },
    { id: `lp${n}`, parent: `lc${n}`, pivot: at(s, LEG.paw), make: paw(s) },
    { id: `wa${n}`, parent: 'chest', pivot: at(s, WING), make: wingArm(s) },
    { id: `wh${n}`, parent: `wa${n}`, pivot: at(s, BEND), make: wingHand(s) },
  ]),
  ...[0, 1, 2, 3].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'hips', pivot: TAIL[i], make: tail(i) })),
];

let KIND = null;
export function buildNoctharyx() {
  KIND ||= bodyKind(SPEC, S, METALS);
  const { root, groups: g, mat } = raise(KIND);
  const leg = (n, s) => legOf({ side: s, hip: at(s, LEG.hip), knee: at(s, LEG.knee), hock: at(s, LEG.hock), paw: at(s, LEG.paw) }, { u: g[`lu${n}`], l: g[`ll${n}`], c: g[`lc${n}`], p: g[`lp${n}`] }, HIPS);
  const arms = Object.fromEntries(SIDES.map(([n, s]) => [n, { u: g[`u${n}`], f: g[`f${n}`], h: g[`h${n}`], g: g[`g${n}`], th: g[`t${n}`], side: s }]));
  const parts = {
    unit: S, root, at: [HIPS[1], HIPS[2]], hips: g.hips, chest: g.chest, neck: g.neck, head: g.head, jaw: g.jaw, eyes: g.head,
    arms, legs: { r: leg('R', -1), l: leg('L', 1) }, tail: [0, 1, 2, 3].map((i) => g[`tail${i}`]),
    wings: SIDES.map(([n, s]) => ({ a: g[`wa${n}`], h: g[`wh${n}`], side: s })), bell: g.bell, clapper: g.clapper,
    strikers: [{ node: g.gR, kind: 'claw' }, { node: g.gL, kind: 'claw' }],
  };
  return { root, mat, parts, tris: KIND.tris };
}
