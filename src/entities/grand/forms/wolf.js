import { hash3 } from '../../../engine/voxel.js';
import { carveAt, ragged } from '../../giantBody.js';
import { both, carveForm, clamp01, ell, hoop, path, ramp01, vnoise } from '../../giantForm.js';
import { GLOW } from '../../piratePaint.js';
import { bodyKind, legOf, raise } from './twoLegs.js';

/**
 * Lupharr, the Moonbound, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is his left. A design
 * unit is S metres at his own size; the game scales him up (GRAND_BOSSES).
 *
 * He was master of the hunt, and he is still in the coat: scarlet gone to oxblood, split down the back by what came up
 * through it, one sleeve left and half the buttons. Under it a wolf the height of a house, all rib and shoulder, grey
 * gone silver at the tips. The silver collar they had on him is broken at the throat; the chain that went with it is
 * wound on his right arm, and he has learned to use it.
 */
export const S = 0.021;

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const PELT = [0x23252f, 0x3a3e4c, 0x565b6c, 0x757b8e, 0x979db0, 0xbcc2d2, 0xe0e4ee];
const PALE = [0x646a7c, 0x8a91a5, 0xafb5c6, 0xcfd4e2, 0xeceff7];
const COAT = [0x2a0a12, 0x47101a, 0x6a1a22, 0x8a2830, 0xa8403f];
const LINING = [0x1c1420, 0x2e2234];
const BUFF = [0x2e2722, 0x463b32, 0x62554a, 0x7f7163];
const STRAP = [0x20140f, 0x3a241a, 0x593a28, 0x7a5439];
const SILVER = [0x34384a, 0x575d76, 0x7f86a0, 0xabb2ca, 0xdfe3f0];
const CLAW = [0x16141b, 0x2a2731, 0x4a4754, 0xc8ccdc];
const TOOTH = [0xbdb197, 0xe6dcc4, 0xfaf4e4];
const GUM = [0x3a1420, 0x6e2434, 0x9a4450];
const NOSE = [0x121118, 0x24222c, 0x3d3a47];
const EYE = [0x6fa8ff | GLOW, 0xd6ecff | GLOW, 0xffffff | GLOW];
const METALS = new Set([...SILVER]);

const mod = (v, n) => ((v % n) + n) % n;
const pick = (ramp, i) => ramp[i < 0 ? 0 : i >= ramp.length ? ramp.length - 1 : Math.floor(i)];

/** Fur, painted in strokes that run down: `lvl` a place in the ramp, `run` how long a stroke is. */
const fur = (q, lvl, ramp = PELT, seed = 0, run = 9) => {
  const n = vnoise(q.x / 2.3, q.y / run, q.z / 2.3, 900 + seed);
  return pick(ramp, lvl + 0.5 + (n > 0.64 ? 1 : n < 0.3 ? -1 : 0) - (q.crease > 0.6 ? 0.8 : 0));
};
/** A lock of it: dark at the root and silver at the tip. */
const lockTone = (q, lvl, ramp = PELT) => {
  const t = q.shape.along(q.x, q.y, q.z);
  const k = q.shape.k || 0;
  return pick(ramp, lvl + 0.4 + (k > 0.55 ? 1 : 0) + (t < 0.2 + k * 0.12 ? -1 : t > 0.6 + k * 0.1 ? 1.6 : 0));
};
/** Cloth: folds as given, worn along `edge` (how far in from it), threadbare in patches. */
const cloth = (q, fold = 0, edge = 9, seed = 0) => pick(COAT, 2.4 + fold * 1.3 - q.crease * 1.2 + (edge < 0.8 ? 1.2 : 0) + (vnoise(q.x / 3.4, q.y / 5, q.z / 3.4, 940 + seed) - 0.5) * 1.5);
const silver = (q, k = 0) => pick(SILVER, 2.6 + k + q.ny * 0.9 - q.crease * 1.4);
const strap = (q, e = 9) => pick(STRAP, (e < 0.5 ? 2.9 : 1.5) + (vnoise(q.x / 2, q.y / 2, q.z / 2, 31) - 0.5) * 1.4);

/** A tuft of fur from `p`, along `d`, `len` long and `r` thick at the root, its tip bent by `bend`. `k` lifts its tone. */
function tuft(p, d, len, r, bend = [0, 0, 0], k = 0) {
  const l = Math.hypot(...d) || 1;
  const at = (t, o = 1) => p.map((v, i) => v + (d[i] / l) * len * t + bend[i] * t * t * o);
  const s = path('lock', [at(0), at(0.45), at(1)], r, 0.3, { hard: true, pow: 1.35 });
  s.k = k;
  return s;
}
/** Shared dice for a row of them: 0 to 1. */
const die = (i, j, s) => hash3(i, j, 0, 960 + s);

/** The box round a limb from `a` to `b`: `pad` below it on each axis, and then above (the same if not given). */
export const around = (a, b, pad) => {
  const lo = a.map((v, i) => Math.min(v, b[i]) - pad[i]);
  const hi = a.map((v, i) => Math.max(v, b[i]) + (pad[i + 3] ?? pad[i]));
  return [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]];
};

/* ------------------------------------------------------------ where the joints are ------------------------------------------------------------ */

const HIPS = [0, 47, -3];
const CHEST = [0, 56, -2];
const NECK = [0, 80, 5];
const HEAD = [0, 90, 13];
const JAW = [0, 88.2, 15.5];
const EAR = [5, 97.2, 11];
const SHOULDER = [15.4, 76, 0.4];
const ELBOW = [18.6, 55, -1.4];
const WRIST = [19.6, 34, 0.6];
const LEG = { hip: [7.6, 46, -3], knee: [9.8, 29.6, 8], hock: [10, 14.4, -7], paw: [10, 4.2, 0] };
const TAIL = [[0, 48.4, -11], [0, 42.6, -19], [0, 34.6, -24.4], [0, 25.4, -26.6], [0, 13.4, -25.4]];
const at = (s, [x, y, z]) => [s * x, y, z];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** Whether a point of the coat is there at all: open down the front, torn away over the right shoulder and up the back. */
function chest() {
  const shapes = [
    ell('rib', [0, 69, 0.4], [13.6, 12.6, 11.4]),
    ell('rib', [0, 60.4, -0.6], [9.8, 9, 8.4]),
    path('keel', [[0, 78, 8.6], [0, 70, 11.2], [0, 62, 9.4]], 2.8, 1.9),
    // The hump between the shoulder blades, where the coat has split.
    ell('hump', [0, 77, -6.4], [10, 7.6, 7]),
    ...both((s) => [
      ell('pec', [s * 6.2, 74.4, 6.4], [6.6, 5.4, 5.8], { rot: [0, 0, s * 0.22] }),
      ell('front', [s * 13.4, 76.4, 0.4], [5.6, 6, 6.8]),
      path('trap', [[s * 3, 84, 1.6], [s * 13, 79.4, -1]], 5, 4),
      ell('lat', [s * 10.4, 66, -3], [4.6, 9.6, 7]),
      // Four ribs a side, standing out under the hide.
      ...[0, 1, 2, 3].map((i) => path('ribs', [[s * 3.4, 60.4 + i * 3.4, 9.6 - (3 - i) * 0.9], [s * 9, 60 + i * 3.7, 7.4], [s * 12, 62.4 + i * 3.7, 1.4], [s * 11.6, 65 + i * 3.6, -4.4]], 1.25, 1, { flat: 1 })),
    ]),
    // The breast: pale fur in locks down the middle of it.
    ...[[0, 80, 10.4, 11, 2.7], [-3.4, 80.4, 9.6, 10, 2.5], [3.4, 80.4, 9.6, 10, 2.5], [-1.9, 74, 12, 9.6, 2.3], [2, 74.4, 12, 9.4, 2.3], [0.2, 68.6, 12, 9.4, 2.1], [-5.8, 77.6, 9, 8.6, 2.1], [5.8, 77.6, 9, 8.6, 2.1], [-1.4, 63.6, 10.2, 8, 1.8], [1.6, 63.2, 10.2, 7.4, 1.7]].map(([x, y, z, l, r], i) => tuft([x, y, z], [x * 0.05, -1, 0.2], l, r, [x * 0.12, 0, -0.6], 1.2 + die(i, 0, 1) * 0.9)),
    // The ridge down his back, up through the split in the coat.
    ...[...Array(9)].map((_, i) => tuft([(die(i, 1, 2) - 0.5) * 2.4, 84.6 - i * 3.3, -8.6 - Math.sin(i * 0.4) * 2.8 + i * 0.35], [(die(i, 2, 2) - 0.5) * 0.5, -0.5, -1], 8.4 - i * 0.34, 2.7 - i * 0.09, [0, -2.4, 0], -0.2 + die(i, 3, 2) * 0.8)),
    // Tufts out of the seams at the shoulder that has no sleeve.
    ...[0, 1, 2, 3].map((i) => tuft([-14.6 - i * 0.7, 81.6 - i * 1.1, 3.6 - i * 2.8], [-1, 0.1 - i * 0.1, 0.3 - i * 0.22], 6.4, 2, [-0.6, -2.6, 0], 0.3 + die(i, 4, 2) * 0.7)),
    ...[0, 1, 2, 3].map((i) => ell('button', [6.9 + i * 0.5, 73.4 - i * 4.3, 12.2 - i * 0.9], [1.05, 1.05, 0.9], { hard: true })),
  ];
  return carveForm({
    K: 1.4, pivot: CHEST, box: [-22, 22, 52, 90, -21, 17], shapes, shell: 1.5, blend: 2.2, core: PELT[1], paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'lock') return d > 0 ? 0 : z > 6 ? lockTone(q, 1.4, PALE) : lockTone(q, 3.2);
      if (tag === 'button') return d > 0 ? 0 : silver(q, 0.6);
      // The coat: its two edges run down from the collar, the right one torn back to the ribs.
      const a = Math.atan2(x, z + 1.5);
      const left = 0.5 + (84 - y) * 0.004;
      const right = -0.86 - 0.2 * Math.sin(y * 0.8) - (y > 72 ? (y - 72) * 0.05 : 0);
      const split = 0.16 + ramp01(58, 80, y) * 0.24 + 0.05 * Math.sin(y * 1.7);
      const back = Math.PI - Math.abs(a);
      const on = (a > left || a < right) && back > split && y > 54;
      const top = 82.6 - Math.abs(x) * 0.12;
      if (on && y < top) {
        const e = Math.min(a > 0 ? (a - left) * 11 : (right - a) * 11, (back - split) * 11, top - y);
        if (d > (e < 1.5 ? 1.5 : 1)) return 0;
        if (d > -0.2) {
          const fold = Math.sin(a * 13 + y * 0.12 + Math.sin(y * 0.3) * 0.8);
          // Piping of tarnished silver down the edge that is whole.
          if (a > 0 && a < 1.6 && e < 1.3 && e > 0.3) return SILVER[1];
          return cloth(q, fold * 0.7, e, 1);
        }
      }
      if (d > 0) return 0;
      if (tag === 'ribs') return fur(q, 3.6, PELT, 2);
      return a > -1.2 && a < 1.2 ? fur(q, 2.4 - q.crease * 0.6, PELT, 3) : fur(q, 2.2, PELT, 4);
    },
  });
}

/** The hips: breeches, a broad belt with a crescent for its buckle, and the coat gathered under it. */
function hips() {
  const shapes = [
    ell('hip', [0, 46.4, -3.2], [10.6, 8, 8.8]),
    ell('waist', [0, 54, -1.6], [8.8, 7, 7.4]),
    ell('rump', [0, 44.6, -7], [8, 6.6, 5.4]),
    { ...hoop('buckle', [0, 51.6, 7.6], 2.5, 0.8, 'z', { h: 0.9 }), tag: 'buckle' },
    ...[[-8.4, 1.7], [-6.2, 3.8], [6.4, 3.8], [8.6, 1.7]].map(([x, z]) => ell('stud', [x, 51.4, z + 2.2], [0.95, 0.95, 0.95], { hard: true })),
  ];
  return carveForm({
    K: 1.4, pivot: HIPS, box: [-14, 14, 36, 62, -15, 11], shapes, shell: 1.5, blend: 2, core: BUFF[0], paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'buckle') return d > 0 || (x > 0.9 && Math.abs(y - 51.6) < 1.5) ? 0 : silver(q, 0.8);
      if (tag === 'stud') return d > 0 ? 0 : silver(q, 0.4);
      const tilt = y - 51.4 - x * 0.05;
      if (Math.abs(tilt) < 2.3) return d > 1.3 ? 0 : strap(q, 2.3 - Math.abs(tilt));
      if (y > 53) {
        const a = Math.atan2(x, z + 1.5);
        if (a > 0.62 || a < -1.1) return d > 1.1 ? 0 : cloth(q, Math.sin(a * 13), 9, 2);
        return d > 0 ? 0 : fur(q, 3, PELT, 5);
      }
      // Hunting breeches, buff once.
      return d > 0.5 ? 0 : pick(BUFF, 1.8 + Math.sin(x * 0.8 + y * 0.5) * 0.5 - q.crease + (vnoise(x / 3, y / 3, z / 3, 41) - 0.5) * 1.6);
    },
  });
}

/** A tail of the coat, hung from the back of the belt: two pleats, and a hem that has been through a good many hedges. */
const coatTail = (s) => () => {
  const hem = ragged(35, 6.4, 15, 61 + s);
  return carveAt(1.4, s > 0 ? [-4, 14, -37, 1.5, -7, 8] : [-14, 4, -37, 1.5, -7, 8], (x, y, z) => {
    const u = x * s;
    const t = -y / 35;
    if (y > 1 || u < -2 - t * 1 || u > 9.8 + t * 3) return 0;
    const wave = Math.sin(u * 0.95 + 0.4);
    const fold = wave * (0.3 + t * 1.2);
    // Round the hip at the side, and a little out behind at the hem.
    const mid = -t * 2.6 + u * u * 0.034 + fold;
    const e = (z - mid) / 0.8;
    if (Math.abs(e) > 1) return 0;
    const len = hem((u - 4) * 0.36 * s);
    if (-y > len) return 0;
    const q = { x, y, z, crease: 0 };
    if (e > 0.25) return LINING[wave > 0 ? 1 : 0];
    return -y > len - 1.1 ? COAT[1] : cloth(q, -wave * 0.9, Math.min(u + 2.6 + t, 10 + t * 3 - u), 5);
  });
};

/* ------------------------------------------------------------ neck and head ------------------------------------------------------------ */

function neck() {
  const shapes = [path('neck', [[0, 77, 1.4], [0, 85, 7], [0, 90, 11]], 8.6, 6.8)];
  // The ruff: rows of locks round the neck, each over the root of the next.
  const rows = [
    // [how far up the neck, how many, length, thickness, out, down]
    [0.98, 13, 9, 2.4, 0.95, 0.75], [0.72, 16, 11, 2.8, 0.95, 0.95], [0.44, 18, 13, 3, 0.9, 1.05], [0.16, 19, 13.5, 3.1, 0.85, 1.15],
  ];
  rows.forEach(([t, n, len, r, out, down], j) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2;
      const [cx, cz] = [Math.sin(a), Math.cos(a)];
      const [y, z] = [77.4 + 11.6 * t, 1.6 + 8.4 * t];
      const R = 7.2 - t * 1.1;
      // Under the chin they are short, or he could not put his head down.
      const chin = 1 - ramp01(0.55, 0.98, cz) * (0.24 + t * 0.34);
      const back = Math.max(0, -cz);
      const k = die(i, j, 7);
      shapes.push(tuft([cx * R, y - cz * R * 0.42, z + cz * R * 0.86], [cx * out, -down * (1 - back * 0.32), cz * out * (cz < 0 ? 1.25 : 0.7)], len * chin * (0.86 + die(i, j, 8) * 0.3) * (1 + back * 0.45 + Math.abs(cx) * 0.16), r * (1 + back * 0.18), [0, -2.2 - back * 2.4, 0], k + (cz > 0.3 ? 0.6 : 0)));
    }
  });
  return carveForm({
    K: 1.35, pivot: NECK, box: [-22, 22, 58, 100, -26, 24], shapes, blend: 1.6, core: PELT[1], paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? lockTone(q, 3) : fur(q, 1.8, PELT, 6)),
  });
}

/** The collar they had on him: a band of silver, hinged, burst at the throat, with the stub of its ring. */
const COLLAR = [0, 85, 7.4];
const collar = () => {
  const [sn, cs] = [Math.sin(0.62), Math.cos(0.62)];
  return carveForm({
    K: 1.7, pivot: COLLAR, box: [-13, 13, 73, 95, -6, 20], core: SILVER[0], shapes: [
      { tag: 'band', hard: true, d(x, y, z) {
        const v = (y - 85) * cs + (z - 7.4) * sn;
        const w = -(y - 85) * sn + (z - 7.4) * cs;
        const r = Math.hypot(x, w * 0.96);
        const a = Math.atan2(x, w);
        return Math.max(Math.abs(r - 11.2) - 0.8, Math.abs(v) - 2.1, (0.2 + v * 0.05 - Math.abs(a - 0.1)) * 11);
      } },
      ...[-2.4, -0.9, 0.9, 2.4].flatMap((a) => [ell('spike', [Math.sin(a) * 12.2, 85 - Math.cos(a) * 12 * sn, 7.4 + Math.cos(a) * 12 * cs], 1.3, { hard: true })]),
      ...both((s) => ell('hinge', [s * 2.8 + 1, 85 - 12 * sn, 7.4 + 12 * cs], [1, 2.6, 1.1], { hard: true, rot: [-0.62, 0, s * 0.25] })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'band') return silver(q, 0.8);
      const v = (q.y - 85) * cs + (q.z - 7.4) * sn;
      return Math.abs(v) > 1.4 ? SILVER[3] : mod(Math.atan2(q.x, q.z - 7.4) * 11, 3.2) < 0.7 ? SILVER[0] : silver(q, -0.8);
    },
  });
};

function head() {
  const shapes = [
    ell('skull', [0, 93.2, 13], [7.6, 6.4, 8.2]),
    path('muzzle', [[0, 92.2, 18], [0, 90.8, 25], [0, 90, 31.4]], 4.5, 2.9, { flat: 1.06 }),
    path('bridge', [[0, 96.6, 18.4], [0, 93.8, 24.6], [0, 92.2, 31]], 1.9, 1.5),
    ell('nose', [0, 91.6, 33.6], [2.3, 1.7, 1.7], { hard: true }),
    ...both((s) => [
      ell('cheek', [s * 5.4, 90.6, 14.6], [3.4, 4.6, 5]),
      path('brow', [[s * 1.8, 96.4, 20.2], [s * 4.8, 96.8, 18.6], [s * 7.2, 95, 15]], 1.7, 1.2),
      // The lip, drawn up off the teeth.
      path('lip', [[s * 3.9, 89.4, 17], [s * 3.3, 88.4, 24], [s * 2.1, 88.2, 31]], 1.6, 1.2),
      // Fangs, and the small teeth between.
      path('tooth', [[s * 2.3, 88.2, 30.6], [s * 2.5, 85.6, 30.8], [s * 2.2, 83.2, 30]], 1.05, 0.2, { hard: true }),
      ...[0, 1, 2, 3].map((i) => path('tooth', [[s * (2.7 + i * 0.3), 88, 27.4 - i * 2.5], [s * (2.7 + i * 0.32), 86, 27.2 - i * 2.5]], 0.8, 0.25, { hard: true })),
      path('tooth', [[s * 0.8, 88, 32.2], [s * 0.8, 86.4, 32.2]], 0.7, 0.3, { hard: true }),
      // The ruff of the cheeks: it runs back from the jaw.
      ...[[6.8, 93, 13, 1, 0.1, -0.7, 9, 2.2], [7.2, 90, 13.4, 1, -0.35, -0.7, 10.4, 2.4], [6.4, 87.4, 13.6, 0.85, -0.8, -0.55, 9.6, 2.3], [4.4, 86.4, 13.6, 0.5, -1, -0.4, 8.6, 2.1], [5.6, 96.4, 9.6, 0.7, 0.45, -1, 8, 2]].map(([x, y, z, dx, dy, dz, l, r], i) => tuft([s * x, y, z], [s * dx, dy, dz], l, r, [0, -1.4, -1], die(i, s, 9) * 0.9)),
    ]),
    // The crest between the ears.
    ...[0, 1, 2, 3].map((i) => tuft([(i % 2 ? 1 : -1) * (0.6 + i * 0.4), 98 - i * 0.7, 14 - i * 3.6], [(i % 2 ? 0.3 : -0.3), 0.55 - i * 0.16, -1], 7.6, 1.9, [0, -0.8, -0.6], 0.2 + die(i, 9, 9))),
  ];
  return carveForm({
    K: 1.95, pivot: HEAD, box: [-17, 17, 78, 105, -3, 37], shapes, shell: 0, blend: 1.7, core: PELT[1], paint(q) {
      const { x, y, z, d, tag } = q;
      if (d > 0) return 0;
      const ax = Math.abs(x);
      if (tag === 'tooth') return y > 87.4 ? TOOTH[0] : TOOTH[y < 85 ? 2 : 1];
      if (tag === 'nose') return NOSE[q.ny > 0.45 ? 2 : Math.abs(ax - 1.1) < 0.5 && q.nz > 0.5 ? 0 : 1];
      if (tag === 'lock') return lockTone(q, 3);
      // The eyes: narrow, set under the brow, with a dark rim.
      if (z > 14 && z < 21.5 && ax > 2.4 && ax < 7.4) {
        const u = (ax - 4.9) / 1.95;
        const v = (y - 94.1 - (ax - 4.9) * 0.34) / 0.92;
        const r = u * u + v * v;
        if (r < 0.3) return EYE[2];
        if (r < 1) return EYE[r < 0.62 ? 1 : 0];
        if (r < 2.5) return PELT[0];
      }
      if (tag === 'lip') return q.ny < -0.35 ? GUM[1] : y < 88.3 ? NOSE[1] : fur(q, 3.4, PELT, 7, 4);
      if (y < 88.4 && q.ny < -0.4) return GUM[0];
      if (tag === 'bridge') return fur(q, 2.2 + (z < 20 ? 0.6 : 0), PELT, 8, 5);
      if (tag === 'brow') return fur(q, 4, PELT, 8, 4);
      if (tag === 'muzzle') return z > 21 && y < 91.4 ? fur(q, 2.3, PALE, 8, 4) : fur(q, 3.2, PELT, 8, 4);
      if (tag === 'cheek') return fur(q, 1.8, PALE, 8, 5);
      return fur(q, 2.7, PELT, 8, 5);
    },
  });
}
const jaw = () => carveForm({
  K: 1.95, pivot: JAW, box: [-7, 7, 79, 91, 11, 34], shell: 0, blend: 1.2, core: GUM[0], shapes: [
    path('jaw', [[0, 87, 15.4], [0, 85.4, 22], [0, 85.6, 29.6]], 3.5, 2.2, { flat: 1.16 }),
    path('chin', [[0, 84.4, 18], [0, 84, 26], [0, 84.8, 30.4]], 2.4, 1.6),
    path('tongue', [[0, 87.2, 17], [0, 87.5, 24], [0, 87.2, 28.8]], 1.7, 1.2, { flat: 1.5, hard: true }),
    ...both((s) => [
      path('tooth', [[s * 1.95, 86.6, 29.2], [s * 2.05, 88.8, 29.2], [s * 1.8, 90.4, 28.6]], 0.95, 0.2, { hard: true }),
      ...[0, 1, 2].map((i) => path('tooth', [[s * (2.4 + i * 0.3), 86.8, 26 - i * 2.7], [s * (2.4 + i * 0.3), 88.5, 25.8 - i * 2.7]], 0.75, 0.2, { hard: true })),
    ]),
    ...[-1, 0, 1].map((i) => tuft([i * 1.6, 83.8, 20 + Math.abs(i)], [i * 0.3, -1, -0.5], 5, 1.5, [0, 0, -1], 1)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return TOOTH[q.y > 88 ? 2 : 1];
    if (q.tag === 'tongue') return Math.abs(q.x) < 0.4 ? GUM[1] : GUM[2];
    if (q.tag === 'lock') return lockTone(q, 1.4, PALE);
    if (q.ny > 0.5 && q.y > 85.6) return GUM[1];
    return q.y > 86 && q.z > 16 ? NOSE[1] : fur(q, 1.8, PALE, 9, 4);
  },
});
const ear = (s) => () => carveForm({
  K: 1.8, pivot: at(s, EAR), box: s > 0 ? [0, 14, 93, 111, 3, 16] : [-14, 0, 93, 111, 3, 16], core: PELT[1], shell: 0, shapes: [
    { tag: 'ear', hard: true, d(x, y, z) {
      // A leaf standing up and out, hollow in front.
      const t = (y - 95.4) / 13.4;
      const mx = s * x - 5.2 - t * 3.4;
      const mz = z - 10.8 + t * 1.4;
      const w = 3.9 * Math.sqrt(Math.max(0, 1 - t)) * (0.72 + 0.6 * Math.max(0, t) ** 0.5) + 0.2;
      const r = Math.hypot(mx / w, mz / (w * 0.6)) - 1;
      return Math.max(r * w * 0.6, (t - 1) * 12, (-0.12 - t) * 12);
    } },
    tuft([s * 5.4, 96.6, 13.4], [s * 0.2, 1, 0.1], 7, 1.3, [0, 0, 0], 1.6), tuft([s * 7.2, 96.4, 13], [s * 0.5, 1, 0.1], 6, 1.2, [0, 0, 0], 1.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lock') return lockTone(q, 1.6, PALE);
    const t = (q.y - 95.4) / 13.4;
    const mx = s * q.x - 5.2 - t * 3.4;
    if (q.nz > 0.45 && Math.abs(mx) < 2.5 * (1 - t) + 0.3 && t < 0.82) return q.d > -0.8 ? GUM[Math.abs(mx) < 1.1 ? 0 : 1] : PELT[0];
    return t > 0.8 ? PELT[1] : fur(q, 2.9, PELT, 10, 5);
  },
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const upperArm = (s) => () => {
  const [A, B] = [at(s, SHOULDER), at(s, ELBOW)];
  const sleeve = s > 0;
  const hem = ragged(17.4, 9, 6.4, 71);
  const shapes = [
    path('arm', [A, B], 5.4, 3.7),
    ell('delt', [A[0] + s * 1.6, A[1] - 1.4, A[2]], [5.8, 7.6, 6.6]),
    ell('bicep', [A[0] + s * 1, A[1] - 9.6, A[2] + 2], [4, 6.8, 4]),
    ell('tricep', [A[0] + s * 1.8, A[1] - 9, A[2] - 2.6], [4.2, 7.6, 4]),
    ...[0, 1, 2].map((i) => tuft([B[0] + s * (i - 1) * 1.6, B[1] + 4.4 - i * 1.2, B[2] - 2.4], [s * (i - 1) * 0.3, -0.8, -1], 8.4, 2.2, [0, -2, 0], 0.3 + die(i, s, 12))),
    ...(sleeve ? [] : [0, 1, 2, 3].map((i) => tuft([A[0] + s * (4.4 - i * 0.3), A[1] + 2.4 - i * 3.2, A[2] + (i % 2 ? 2.2 : -2)], [s * 0.7, -1, i % 2 ? 0.2 : -0.4], 8.6, 2.5, [s * -0.8, -1.4, 0], 0.2 + die(i, 5, 12)))),
  ];
  return carveForm({
    K: 1.45, pivot: A, box: around(A, B, [9, 6, 9, 10, 9, 9]), shapes, shell: sleeve ? 1.7 : 0, blend: 1.8, core: PELT[1], paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'lock') return d > 0 ? 0 : lockTone(q, 3.2);
      if (sleeve) {
        const a = Math.atan2(x - A[0], z);
        const len = hem(a);
        const h = A[1] + 3 - y;
        if (h < len) {
          const fold = Math.sin(h * 1.05 + Math.sin(a * 2) * 1.4);
          if (d > 1 + fold * 0.55 + (h > len - 1.4 ? 0.3 : 0)) return 0;
          if (d > -0.6) return h > len - 1.2 ? COAT[1] : cloth(q, fold * 0.8, 9, 7);
        }
      }
      return d > 0 ? 0 : fur(q, tag === 'delt' ? 3.2 : 2.6, PELT, 11);
    },
  });
};

/** The forearm; on the right one the chain is wound three times over a cuff of old iron-grey silver. */
const foreArm = (s) => () => {
  const [A, B] = [at(s, ELBOW), at(s, WRIST)];
  const chained = s < 0;
  const line = (t) => A.map((v, i) => v + (B[i] - v) * t);
  const shapes = [
    path('arm', [A, line(0.5), B], 4.3, 2.9),
    ell('brach', [A[0] + s * 0.8, A[1] - 5.6, A[2] + 1], [4.8, 7.6, 4.8]),
    ...[0, 1, 2, 3, 4].map((i) => tuft([A[0] + s * ((i % 2) * 1.6 - 0.2), A[1] - 1 - i * 3.7, A[2] - 2.6 + i * 0.5], [s * 0.15, -1, -0.8], 9.4 - i * 0.7, 2.3 - i * 0.12, [0, -1, 0.8], 0.2 + die(i, s, 13))),
  ];
  if (chained) {
    // Links lying round the arm, turned one way and the other.
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      const a = t * Math.PI * 2 * 3;
      const [cx, cy, cz] = line(0.42 + t * 0.34);
      const R = 5.7 - t * 1.4;
      shapes.push(ell('link', [cx + Math.sin(a) * R, cy, cz + Math.cos(a) * R], i % 2 ? [1.3, 1.5, 1.3] : [1.75, 0.95, 1.75], { hard: true }));
    }
  }
  return carveForm({
    K: 1.55, pivot: A, box: around(A, B, [9, 3.4, 10, 9, 5, 9]), shapes, shell: 1.4, blend: 1.6, core: PELT[1], paint(q) {
      const { d, tag, y } = q;
      if (tag === 'lock') return d > 0 ? 0 : lockTone(q, 3.2);
      if (tag === 'link') return d > 0 ? 0 : silver(q, 0.3);
      if (chained) {
        const h = y - B[1] - 0.6;
        if (h > 0 && h < 4.4) return d > (h < 0.9 || h > 3.5 ? 1.4 : 0.9) ? 0 : h < 0.9 || h > 3.5 ? SILVER[3] : mod(Math.atan2(q.x - B[0], q.z - B[2]) * 4, 2.1) < 0.5 ? SILVER[0] : silver(q, -0.6);
      }
      return d > 0 ? 0 : fur(q, tag === 'brach' ? 3 : 2.3, PELT, 12);
    },
  });
};

/** The hand hangs with its palm to the back: so it is the right way up when he reaches out. */
const palm = (s) => () => {
  const [x, y, z] = at(s, WRIST);
  return carveForm({
    K: 1.7, pivot: [x, y, z], box: [x - 7, x + 7, y - 11, y + 4, z - 6, z + 6], shell: 0, blend: 1.5, core: PELT[0], shapes: [
      ell('wrist', [x, y, z], [3, 3, 2.9]),
      ell('palm', [x, y - 5, z + 0.3], [4.6, 4.8, 2.7]),
      ...[-1.5, -0.5, 0.5, 1.5].map((i) => ell('knuckle', [x + i * 2.3, y - 8.4 + Math.abs(i) * 0.5, z + 1], [1.5, 1.6, 1.9])),
      ...[-1, 0, 1].map((i) => tuft([x + i * 2, y - 0.4, z + 1.8], [i * 0.2, -1, 0.3], 7, 1.7, [0, 0, -0.6], 0.4 + die(i + 2, s, 14))),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? lockTone(q, 3) : q.tag === 'palm' && q.nz < -0.5 ? NOSE[2] : q.tag === 'knuckle' ? NOSE[q.nz > 0.2 ? 2 : 1] : fur(q, 2.4, PELT, 13, 4)),
  });
};
/** Four fingers and their claws: sickles, silver along the edge that cuts. */
const fingers = (s) => () => {
  const [x, y0, z] = at(s, WRIST);
  const y = y0 - 8.6;
  const shapes = [-1.5, -0.5, 0.5, 1.5].flatMap((i) => {
    // One of them is the longest: it is the one the light runs from.
    const l = 6.6 - Math.abs(i) * 0.7 + (i === s * 0.5 ? 0.9 : 0);
    const X = x + i * 2.4;
    const dx = i * 0.42;
    return [
      path('finger', [[X, y, z + 1], [X + dx, y - l * 0.6, z + 1.3], [X + dx * 1.6, y - l, z + 0.2]], 1.7, 1.35),
      path('claw', [[X + dx * 1.5, y - l + 0.6, z + 0.7], [X + dx * 2.1, y - l - 4, z + 0.6], [X + dx * 2.4, y - l - 7.6, z - 2], [X + dx * 2.4, y - l - 9.4, z - 5.2]], 1.25, 0.18, { hard: true, flat: 0.72 }),
    ];
  });
  return carveForm({
    K: 1.85, pivot: [x, y, z + 0.6], box: [x - 8, x + 8, y - 18, y + 2, z - 7, z + 4], shell: 0, blend: 1, core: CLAW[0], shapes,
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? (q.shape.along(q.x, q.y, q.z) > 0.72 || (q.nz < -0.6 && q.shape.along(q.x, q.y, q.z) > 0.25) ? CLAW[3] : CLAW[q.nz > 0.3 ? 2 : 1]) : NOSE[q.nz > 0.2 ? 2 : 1]),
  });
};
const thumb = (s) => () => {
  const [x, y, z] = at(s, WRIST);
  const X = x - s * 3.4;
  return carveForm({
    K: 1.85, pivot: [X, y - 3.6, z - 1], box: [X - 5, X + 5, y - 17, y - 1, z - 8, z + 3], shell: 0, blend: 1, core: CLAW[0], shapes: [
      path('finger', [[X, y - 3.6, z - 1], [X - s * 1.2, y - 6.4, z - 2.4], [X - s * 1.4, y - 8.6, z - 2.6]], 1.7, 1.3),
      path('claw', [[X - s * 1.4, y - 8.2, z - 2.6], [X - s * 1.6, y - 11.6, z - 2], [X - s * 1.4, y - 14.6, z - 0.4]], 1.2, 0.2, { hard: true, flat: 0.75 }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? CLAW[q.shape.along(q.x, q.y, q.z) > 0.7 ? 3 : 1] : NOSE[1]),
  });
};

/* ------------------------------------------------------------ legs and tail ------------------------------------------------------------ */

const thigh = (s) => () => {
  const [A, B] = [at(s, LEG.hip), at(s, LEG.knee)];
  const hem = ragged(18, 11, 6, 81 + s);
  return carveForm({
    K: 1.35, pivot: A, box: around(A, B, [8.6, 6, 12, 9.6, 7, 6]), shell: 1.5, blend: 2, core: BUFF[0], shapes: [
      path('leg', [A, B], 7, 4.4),
      ell('quad', [s * 9.4, 38.6, 3.6], [6, 10.4, 6.6], { rot: [0.5, 0, 0] }),
      ell('ham', [s * 9, 38.4, -4], [5.6, 9, 6]),
      ell('knee', B, [4, 4.2, 4]),
      ...[0, 1, 2].map((i) => tuft([s * (8.4 + i * 1.4), 33.6 - i * 1, -5 + i * 1.6], [s * 0.1, -1, -0.7], 9, 2.4, [0, -1, 0], 0.2 + die(i, s, 15))),
    ],
    paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'lock') return d > 0 ? 0 : lockTone(q, 3.1);
      const a = Math.atan2(x - s * 9, z);
      const h = A[1] + 3 - y;
      const len = hem(a);
      if (h < len) {
        const fold = Math.sin(x * 0.7 * s + h * 0.55 + Math.sin(a * 2));
        if (d > 0.9 + fold * 0.4) return 0;
        if (d > -0.8) return pick(BUFF, 1.8 + fold * 0.6 + (h > len - 1.3 ? -1.4 : 0) + (vnoise(x / 3, y / 3, z / 3, 42) - 0.5) * 1.5);
      }
      return d > 0 ? 0 : fur(q, 2.8, PELT, 14);
    },
  });
};
const shin = (s) => () => {
  const [A, B] = [at(s, LEG.knee), at(s, LEG.hock)];
  return carveForm({
    K: 1.45, pivot: A, box: around(A, B, [7, 5, 9, 7, 5.4, 6]), shell: 0, blend: 1.6, core: PELT[1], shapes: [
      path('leg', [A, B], 4.2, 2.3),
      ell('calf', [s * 10, 24.4, 2.4], [4.2, 6.6, 5], { rot: [0.72, 0, 0] }),
      ell('hock', B, [2.7, 3, 3]),
      ...[0, 1, 2, 3].map((i) => tuft([s * (9.6 + (i % 2) * 1), 25 - i * 2.9, 0.6 - i * 2.7], [s * 0.1, -0.6, -1], 7.6 - i * 0.5, 2 - i * 0.1, [0, -2.2, 0], 0.2 + die(i, s, 16))),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? lockTone(q, 3) : fur(q, q.tag === 'calf' ? 3 : 2.3, PELT, 15)),
  });
};
const cannon = (s) => () => {
  const [A, B] = [at(s, LEG.hock), at(s, LEG.paw)];
  return carveForm({
    K: 1.5, pivot: A, box: around(A, B, [5, 3, 6, 5, 4, 5]), shell: 0, blend: 1.2, core: PELT[1], shapes: [
      path('leg', [A, B], 2.6, 2.7), path('tendon', [[A[0], A[1] + 1.4, A[2] - 2.4], [B[0], B[1] + 2, B[2] - 2.6]], 1.2, 1),
      tuft([A[0], A[1] - 2, A[2] - 1.6], [0, -1, -0.5], 7, 1.8, [0, 0, 1], 0.6),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? lockTone(q, 3) : fur(q, 2.4, PELT, 16, 5)),
  });
};
const paw = (s) => () => {
  const [x, y, z] = at(s, LEG.paw);
  return carveForm({
    K: 1.6, pivot: [x, y, z], box: [x - 8.4, x + 8.4, 0, 9, z - 6, z + 18], shell: 0, blend: 1.2, core: PELT[0], shapes: [
      ell('pad', [x, 3.4, z + 2.6], [4.9, 3.4, 6]), ell('heel', [x, 3, z - 1.6], [3.4, 2.9, 3]),
      ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => [
        ell('toe', [x + i * 2.7, 2.3, z + 9 - Math.abs(i) * 1.2], [1.8, 2.3, 3.3]),
        path('claw', [[x + i * 2.8, 2.6, z + 11.4 - Math.abs(i) * 1.2], [x + i * 2.95, 2.4, z + 14.2 - Math.abs(i) * 1.2], [x + i * 3, 0.5, z + 16.4 - Math.abs(i) * 1.2]], 1.15, 0.25, { hard: true }),
      ]),
      ...[-1, 0, 1].map((i) => tuft([x + i * 2, 5.4, z + 2], [i * 0.3, -0.5, 1], 5.4, 1.5, [0, -1, 0], 0.5 + die(i + 2, s, 17))),
    ],
    paint: (q) => (q.d > 0 || q.y < 0 ? 0 : q.tag === 'claw' ? CLAW[q.shape.along(q.x, q.y, q.z) > 0.66 ? 3 : q.ny > 0.3 ? 2 : 1] : q.tag === 'lock' ? lockTone(q, 3.2) : q.y < 0.9 ? NOSE[1] : fur(q, q.tag === 'toe' ? 2.6 : 3, PELT, 17, 4)),
  });
};
/** The brush: it is thickest two thirds of the way down, and white at the end. */
const brush = (i) => () => {
  const [A, B] = [TAIL[i], TAIL[i + 1]];
  const r = [2.6, 3.9, 4.6, 3.9, 1.2];
  const n = [5, 7, 7, 6][i];
  const dir = B.map((v, k) => v - A[k]);
  return carveForm({
    K: 1.35, pivot: A, box: around(A, B, [10, 10, 10, 10, 5, 8]), shell: 0, blend: 1.2, core: PELT[1], shapes: [
      path('core', [A, B], r[i], r[i + 1]),
      ...Array.from({ length: n }, (_, k) => {
        const a = ((k + (i % 2) * 0.5) / n) * Math.PI * 2;
        const f = 0.1 + die(k, i, 18) * 0.55;
        const c = A.map((v, m) => v + dir[m] * f);
        const R = (r[i] + (r[i + 1] - r[i]) * f) * 0.72;
        const o = [Math.cos(a), Math.sin(a) * 0.55, Math.sin(a) * 0.85];
        return tuft(c.map((v, m) => v + o[m] * R), dir.map((v, m) => v / 9 + o[m] * 0.62), 9.6 - (i === 3 ? 1 : 0), 2.5, [0, -0.8, 0], die(k, i, 19) * 0.9 + (i === 3 ? 0.8 : 0));
      }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? lockTone(q, 2.9 + i * 0.25) : fur(q, 2 + i * 0.4, PELT, 18)),
  });
};

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** One link of the chain: a ring drawn long, thick enough to be seen for what it is. It lies along z. */
export const LINK = 8.4;
export const chainLink = () => carveAt(1.5, [-3, 3, -1.4, 1.4, -5.4, 5.4], (x, y, z) => {
  const w = Math.max(0, Math.abs(z) - 2.4);
  const d = Math.hypot(Math.hypot(x, w) - 1.95, y) - 1;
  return d > 0 ? 0 : SILVER[y > 0.3 ? 3 : Math.abs(x) < 1.2 ? 1 : 2];
});
/** The last one: twisted open where it broke. */
const lastLink = () => carveAt(1.5, [-4, 4, -1.6, 1.6, -5.4, 7], (x, y, z) => {
  const w = Math.max(0, Math.abs(z) - 2.4);
  if (z > 1 && x > 0.4) return Math.hypot(x - 2.4 - (z - 1) * 0.3, y, 0) < 1.05 && z < 4.6 ? SILVER[3] : 0;
  const d = Math.hypot(Math.hypot(x, w) - 1.95, y) - 1;
  return d > 0 ? 0 : SILVER[y > 0.3 ? 4 : 2];
});
/** His horn: it still hangs at his side. */
const huntHorn = () => carveForm({
  K: 1.7, pivot: [0, 0, 0], box: [-4, 5, -22, 2, -4, 14], core: 0x2a2018, shell: 0.6, shapes: [
    path('horn', [[1, -5, 11.6], [1, -12, 9], [1, -16.4, 3], [1, -15.4, -2]], 0.8, 3.2, { hard: true }),
    path('cord', [[0, 0.6, 0], [0.4, -5, 5], [1, -7.4, 10.6]], 0.55, 0.55, { hard: true }), path('cord', [[0, 0.6, 0], [0.8, -6, -1], [1, -12.6, -1]], 0.55, 0.55, { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'cord') return q.d > 0 ? 0 : STRAP[2];
    const t = q.shape.along(q.x, q.y, q.z);
    if (t < 0.12 || t > 0.9 || Math.abs(t - 0.5) < 0.05) return q.d > 0.5 ? 0 : silver(q, 0.3);
    return q.d > 0 ? 0 : [0x3a2c20, 0x5c4530, 0x86684a][Math.floor(clamp01(0.3 + t * 0.5 + (vnoise(q.x, q.y / 3, q.z / 3, 51) - 0.5) * 0.5) * 2.99)];
  },
});

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

const SIDES = [['R', -1], ['L', 1]];
export const LINKS = 26;
const SPEC = [
  { id: 'hips', parent: null, pivot: HIPS, make: hips },
  { id: 'chest', parent: 'hips', pivot: CHEST, make: chest },
  { id: 'neck', parent: 'chest', pivot: NECK, make: neck },
  { id: 'collar', parent: 'neck', pivot: COLLAR, make: collar },
  { id: 'head', parent: 'neck', pivot: HEAD, make: head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: jaw },
  ...SIDES.flatMap(([n, s]) => [
    { id: `ear${n}`, parent: 'head', pivot: at(s, EAR), make: ear(s) },
    { id: `u${n}`, parent: 'chest', pivot: at(s, SHOULDER), make: upperArm(s) },
    { id: `f${n}`, parent: `u${n}`, pivot: at(s, ELBOW), make: foreArm(s) },
    { id: `h${n}`, parent: `f${n}`, pivot: at(s, WRIST), make: palm(s) },
    { id: `g${n}`, parent: `h${n}`, pivot: [s * WRIST[0], WRIST[1] - 8.6, WRIST[2] + 0.6], make: fingers(s) },
    { id: `t${n}`, parent: `h${n}`, pivot: [s * (WRIST[0] - 3.4), WRIST[1] - 3.6, WRIST[2] - 1], make: thumb(s) },
    { id: `lu${n}`, parent: 'hips', pivot: at(s, LEG.hip), make: thigh(s) },
    { id: `ll${n}`, parent: `lu${n}`, pivot: at(s, LEG.knee), make: shin(s) },
    { id: `lc${n}`, parent: `ll${n}`, pivot: at(s, LEG.hock), make: cannon(s) },
    { id: `lp${n}`, parent: `lc${n}`, pivot: at(s, LEG.paw), make: paw(s) },
    { id: `coat${n}`, parent: 'hips', pivot: [s * 3, 51.4, -9.4], make: coatTail(s) },
  ]),
  ...[0, 1, 2, 3].map((i) => ({ id: `tail${i}`, parent: i ? `tail${i - 1}` : 'hips', pivot: TAIL[i], make: brush(i) })),
  { id: 'horn', parent: 'hips', pivot: [11.4, 50, 0], make: huntHorn },
  ...Array.from({ length: LINKS }, (_, i) => ({ id: `link${i}`, parent: null, pivot: [0, 0, 0], make: i === LINKS - 1 ? lastLink : chainLink })),
];

let KIND = null;
export function buildLupharr() {
  KIND ||= bodyKind(SPEC, S, METALS);
  const { root, groups: g, mat } = raise(KIND);
  const leg = (n, s) => legOf({ side: s, hip: at(s, LEG.hip), knee: at(s, LEG.knee), hock: at(s, LEG.hock), paw: at(s, LEG.paw) }, { u: g[`lu${n}`], l: g[`ll${n}`], c: g[`lc${n}`], p: g[`lp${n}`] }, HIPS);
  const arms = Object.fromEntries(SIDES.map(([n, s]) => [n, { u: g[`u${n}`], f: g[`f${n}`], h: g[`h${n}`], g: g[`g${n}`], th: g[`t${n}`], side: s }]));
  const parts = {
    unit: S, root, at: [HIPS[1], HIPS[2]], hips: g.hips, chest: g.chest, neck: g.neck, head: g.head, jaw: g.jaw, eyes: g.head,
    ears: SIDES.map(([n, s]) => ({ g: g[`ear${n}`], side: s })), arms, legs: { r: leg('R', -1), l: leg('L', 1) }, tail: [0, 1, 2, 3].map((i) => g[`tail${i}`]),
    coat: SIDES.map(([n]) => g[`coat${n}`]), horn: g.horn, chain: Array.from({ length: LINKS }, (_, i) => g[`link${i}`]),
    strikers: [{ node: g.gR, kind: 'claw' }, { node: g.gL, kind: 'claw' }],
  };
  return { root, mat, parts, tris: KIND.tris };
}
