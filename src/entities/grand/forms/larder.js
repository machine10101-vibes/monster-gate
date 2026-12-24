import { hash3 } from '../../../engine/voxel.js';
import { carveAt } from '../../giantBody.js';
import { both, carveForm, clamp01, ell, hoop, lathe, lerp, path, ramp01, slab, vnoise } from '../../giantForm.js';
import { GLOW } from '../../piratePaint.js';
import { bodyKind, legOf, raise, thing } from './twoLegs.js';

/**
 * Gristle, the Larder Thing, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is its left. A design
 * unit is S metres at its own size; the game scales it up (GRAND_BOSSES).
 *
 * Everything that was hanging in the cold room of Castle Sangrave, sewn together with silver wire and stood up. Four
 * kinds of hide and a bit of tablecloth; a butcher's apron, and sacking where that does not reach; the rail it all hung
 * from still across its back, with things on the hooks. The grating off the larder door is let into its chest, and there
 * are three jars with a light in them behind it. The right arm was an ox's. The left was not. The hat is the cook's.
 */
export const S = 0.021;

/* ------------------------------------------------------------ colours ------------------------------------------------------------ */

const OX = [0x33211b, 0x50342a, 0x6f4b39, 0x8c654d];
const PIG = [0x77504a, 0x976c60, 0xb48a7a, 0xcba893];
const WOOL = [0x857a66, 0xa3987f, 0xbfb498, 0xd8cfb6];
const BRISTLE = [0x1e191b, 0x322a2b, 0x4a3f3e, 0x625551];
const CHECK = [0xcfc4ae, 0xb06a64, 0x842c34];
const LINEN = [0x7d7260, 0x9d917b, 0xbdb199, 0xd6ccb5, 0xeae2ce];
const STAIN = [0x6a4a2c, 0x855f38, 0xa07c4c];
const SACK = [0x4a3c29, 0x67543a, 0x84704f, 0xa08b66];
const TWINE = [0x6a5636, 0x927a50, 0xb89f72];
const IRON = [0x17161c, 0x262530, 0x3a3945, 0x565463, 0x8f8c9c];
const WIRE = [0x5c6276, 0x8b92a8, 0xbcc3d6];
const TIN = [0x5a5f6c, 0x868c9a, 0xb4bac6, 0xdfe3ea];
const COPPER = [0x5a2c1a, 0x8c4a2a, 0xb8683a, 0xe09a62];
const TALLOW = [0xa89a72, 0xcabd92, 0xe6dcb8];
const HOOF = [0x1c1716, 0x322a27, 0x4c423c];
const LIGHT = [0xd8541c | GLOW, 0xff9a3c | GLOW, 0xffd88a | GLOW];
const METALS = new Set([...IRON, ...TIN, ...COPPER]);

const mod = (v, n) => ((v % n) + n) % n;
const pick = (ramp, i) => ramp[i < 0 ? 0 : i >= ramp.length ? ramp.length - 1 : Math.floor(i)];
const die = (i, j, s) => hash3(i, j, 0, 660 + s);
/** One tone of a thing, worn in broad patches. */
const worn = (ramp, q, lvl, seed = 0, size = 6.4, swing = 1.2) => pick(ramp, lvl + 0.5 + (vnoise(q.x / size, q.y / size, q.z / size, 670 + seed) - 0.5) * swing * 1.6 - (q.crease > 0.6 ? 0.8 : 0));
const iron = (q, k = 0) => pick(IRON, 1.6 + k + (q.ny > 0.5 ? 0.9 : 0) + (vnoise(q.x / 3, q.y / 3, q.z / 3, 61) - 0.5) * 1.2);

/** The box round a limb from `a` to `b`: `pad` below it on each axis, and then above (the same if not given). */
const around = (a, b, pad) => {
  const lo = a.map((v, i) => Math.min(v, b[i]) - pad[i]);
  const hi = a.map((v, i) => Math.max(v, b[i]) + (pad[i + 3] ?? pad[i]));
  return [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]];
};

/**
 * Which of the scattered pieces a point belongs to, how far it is from the seam with the next, and where the seam lies:
 * `out` { id, edge, m the way across it, c a point it goes by }.
 */
function pieces(size, seed) {
  const cache = new Map();
  const at = (i, j, k) => {
    const key = (i + 64) * 16384 + (j + 64) * 128 + (k + 64);
    let p = cache.get(key);
    if (!p) cache.set(key, (p = [i + 0.14 + hash3(i, j, k, seed) * 0.72, j + 0.14 + hash3(i, j, k, seed + 1) * 0.72, k + 0.14 + hash3(i, j, k, seed + 2) * 0.72, hash3(i, j, k, seed + 3)]));
    return p;
  };
  const out = { id: 0, edge: 0, m: [0, 0, 0], c: [0, 0, 0] };
  return (x, y, z) => {
    const [px, py, pz] = [x / size, y / size, z / size];
    const [I, J, L] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    let [d1, d2, a, b] = [1e9, 1e9, null, null];
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = at(I + i, J + j, L + k);
      const d = (px - c[0]) ** 2 + (py - c[1]) ** 2 + (pz - c[2]) ** 2;
      if (d < d1) { d2 = d1; b = a; d1 = d; a = c; } else if (d < d2) { d2 = d; b = c; }
    }
    const [mx, my, mz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
    out.id = a[3];
    out.edge = ((d2 - d1) / (2 * l)) * size;
    // The same way across it from either side.
    const w = mx + my * 0.31 + mz * 0.17 > 0 ? 1 / l : -1 / l;
    out.m[0] = mx * w;
    out.m[1] = my * w;
    out.m[2] = mz * w;
    for (let i = 0; i < 3; i++) out.c[i] = ((a[i] + b[i]) / 2) * size;
    return out;
  };
}

/**
 * The patchwork: which hide a spot of it is, and the wire where one is sewn to the next. `size` is how big the pieces are.
 * `out(x, y, z)` is roughly which way is out of the part there. The painter calls it with `q`; it may build out to 1.2
 * units (a stitch), and leaves the rest empty.
 */
function patchwork(size, seed, facing, only = null) {
  const cells = pieces(size, seed);
  return (q) => {
    const { x, y, z, d } = q;
    const p = cells(x, y, z);
    const id = p.id;
    let edge = p.edge;
    if (edge < 2) {
      const [m, c] = [p.m, p.c];
      const n = facing(x, y, z);
      const l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
      const [nx, ny, nz] = [n[0] / l, n[1] / l, n[2] / l];
      // The way along the seam, and how far off it a point is as the hide goes.
      const [tx, ty, tz] = [ny * m[2] - nz * m[1], nz * m[0] - nx * m[2], nx * m[1] - ny * m[0]];
      const tl = Math.max(0.3, Math.sqrt(tx * tx + ty * ty + tz * tz));
      edge /= tl;
      // Stitches: short bars of silver wire across it, over a pucker in the hide.
      const run = mod(((x - c[0]) * tx + (y - c[1]) * ty + (z - c[2]) * tz) / tl, 6.6);
      if (edge < 2.2 && run < 1.2) return d > 0.9 ? 0 : d > -0.2 ? WIRE[edge < 1.1 ? 2 : 1] : IRON[1];
      if (edge < 0.62) return d > -0.4 ? 0 : IRON[0];
    }
    const kind = only ? only[Math.floor(id * only.length * 0.9999)] : id;
    const lift = edge < 1.6 ? 0.6 : 0;
    if (kind < 0.3) return d > 0 ? 0 : worn(OX, q, 1.6 + lift, seed);
    if (kind < 0.54) return d > 0 ? 0 : worn(PIG, q, 1.5 + lift, seed + 1);
    if (kind < 0.7) {
      // Fleece: tight curls standing off it.
      const c = vnoise(x / 3, y / 3, z / 3, seed + 2);
      return d > (c > 0.52 && edge > 1.6 ? 0.8 : 0) ? 0 : pick(WOOL, 1 + c * 2.6);
    }
    if (kind < 0.86) return d > 0 ? 0 : pick(BRISTLE, 1.6 + (vnoise(x / 1.8, y / 8, z / 1.8, seed + 3) - 0.5) * 2.6);
    // And a bit of tablecloth.
    if (d > 0) return 0;
    const u = Math.floor(mod(x + z * 0.4, 6) / 3) + Math.floor(mod(y + z * 0.2, 6) / 3);
    return CHECK[u];
  };
}

/* ------------------------------------------------------------ where the joints are ------------------------------------------------------------ */

const HIPS = [0, 37, -1];
const CHEST = [0, 45, -2];
const NECK = [0, 85, 9];
const HEAD = [0, 88, 13];
const JAW = [0, 87.4, 16];
/** The right shoulder is an ox's; the left belonged to somebody who carved. */
const ARMS = {
  R: { side: -1, s: [-24.5, 77, -1], e: [-33.5, 52, -2.5], w: [-35, 27.6, 1.5], r: [11.6, 8.8, 7] },
  L: { side: 1, s: [22, 74, 0.5], e: [28.6, 54.6, -1.6], w: [30, 36.4, 1.4], r: [6.2, 4.4, 3.4] },
};
const LEG = { hip: [12.4, 35, -1], knee: [14.6, 19.6, 4], paw: [14.8, 6, 0] };
const at = (s, [x, y, z]) => [s * x, y, z];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const fromMiddle = (cx, cy, cz, ky = 1) => (x, y, z) => [x - cx, (y - cy) * ky, z - cz];
/** Out of a limb that runs from `a` to `b`. */
const fromBone = (a, b) => {
  const v = b.map((q, i) => q - a[i]);
  const ll = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
  return (x, y, z) => {
    const k = clamp01(((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / ll);
    return [x - a[0] - v[0] * k, y - a[1] - v[1] * k, z - a[2] - v[2] * k];
  };
};
const hides = patchwork(23, 611, fromMiddle(0, 60, 0, 0.8));
/** Where the grating is, and the three jars behind it. */
const GRATE = { x: 0, y: 66, z: 20.6, w: 11.6, h: 9.6 };
const JARS = [[-6.6, 63.2, 18.4], [0.4, 67.6, 19], [6.8, 62.8, 18.2]];
/** The hole they stand in, cut out of whatever is there. */
const hollowed = (s) => ({ ...s, d: (x, y, z) => Math.max(s.d(x, y, z), Math.min(GRATE.w - Math.abs(x - GRATE.x), GRATE.h - Math.abs(y - GRATE.y), z - 13.8)) });
function barrel() {
  const shapes = [
    ell('body', [0, 62, 1.6], [25.4, 23, 21.6]),
    ell('body', [0, 51.6, 5], [24.4, 14.6, 20.6]),
    ell('body', [0, 78, -4.4], [22.6, 13.6, 16.4]),
    ell('body', [-20, 77, -1], [11.6, 11.4, 12]),
    ell('body', [18.6, 74.6, 0], [9, 9, 9.6]),
    path('fold', [[-20, 48, 17], [-6, 43.6, 25.4], [8, 43.6, 25.4], [21, 48.6, 16]], 5.6, 5.2),
    // The rail across its back: iron, let in at each shoulder.
    path('rail', [[-27.4, 84, -9], [-17, 92.6, -13.6], [0, 95.6, -15.4], [15, 91.6, -13], [23.4, 82.6, -8.6]], 1.7, 1.7, { hard: true }),
    ...[[-27.4, 84, -9], [23.4, 82.6, -8.6]].map((c) => ell('boss', c, [3.3, 3.3, 3.3], { hard: true })),
    slab('frame', [GRATE.x, GRATE.y, GRATE.z - 1.4], [GRATE.w + 1.8, GRATE.h + 1.8, 4], 1.4),
  ].map(hollowed);
  return carveForm({
    K: 1, pivot: CHEST, box: [-33, 29, 34, 100, -24, 30], shapes, shell: 1.4, blend: 5, core: OX[0], paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'rail') return d > 0 ? 0 : iron(q, 0.6);
      if (tag === 'boss') return d > 0 ? 0 : iron(q, 1);
      const [u, v] = [Math.abs(x - GRATE.x), Math.abs(y - GRATE.y)];
      // The hole the jars stand in: black at the back, and a shelf.
      if (z > 11.6 && u < GRATE.w + 0.6 && v < GRATE.h + 0.6 && z < GRATE.z + 1.4) return d > 0 ? 0 : y < GRATE.y - GRATE.h + 1 ? 0x4a3420 : IRON[0];
      if (tag === 'frame') {
        if (z < GRATE.z - 4.4) return hides(q);
        // Its frame, bolted on through the hide.
        if (d > 0) return 0;
        const bolt = u > GRATE.w ? mod(y - GRATE.y, 6.4) - 3.2 : mod(x - GRATE.x, 6.4) - 3.2;
        return z > GRATE.z + 1.6 && Math.abs(bolt) < 1.1 ? IRON[4] : iron(q, 0.4);
      }
      return hides(q);
    },
  });
}
/** The bars, in front of the jars. */
const grate = () => carveForm({
  K: 1.6, pivot: [GRATE.x, GRATE.y, GRATE.z], box: [-13, 13, GRATE.y - 11, GRATE.y + 11, GRATE.z, GRATE.z + 4.4], core: IRON[1], shapes: [
    ...[-7.8, -2.6, 2.6, 7.8].map((x) => path('bar', [[x, GRATE.y - 10.4, GRATE.z + 1.8], [x + (x > 5 ? 0.9 : 0), GRATE.y, GRATE.z + 2.1], [x, GRATE.y + 10.4, GRATE.z + 1.8]], 0.95, 0.95, { hard: true })),
    ...[-4.6, 4.2].map((y) => path('bar', [[-12, GRATE.y + y, GRATE.z + 1.2], [12, GRATE.y + y, GRATE.z + 1.2]], 0.95, 0.95, { hard: true })),
    // A padlock, which is on the outside.
    slab('lock', [2.6, GRATE.y - 5, GRATE.z + 2.9], [2.2, 2.3, 1.1], 0.6), hoop('shackle', [2.6, GRATE.y - 2.4, GRATE.z + 2.9], 1.5, 0.5, 'z'),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lock' ? (Math.hypot(q.x - 2.6, q.y - GRATE.y + 5) < 0.8 ? IRON[0] : COPPER[2]) : q.tag === 'shackle' ? TIN[1] : iron(q, 0.9)),
});
/** A jar with a light in it. It beats. */
const jar = (i) => () => carveForm({
  K: 1.9, pivot: JARS[i], box: [JARS[i][0] - 5, JARS[i][0] + 5, JARS[i][1] - 6, JARS[i][1] + 7, JARS[i][2] - 5, JARS[i][2] + 5], core: LIGHT[2], shapes: [
    ell('glass', JARS[i], [3.7, 4.5, 3.4], { hard: true }), lathe('lid', [JARS[i][0], JARS[i][1] + 6.2, JARS[i][2]], [[0, 2.2], [2.4, 2.5]], 'y'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lid') return TIN[mod(Math.atan2(q.x - JARS[i][0], q.z - JARS[i][2]) * 2.4, 1) < 0.4 ? 1 : 2];
    const r = Math.hypot(q.x - JARS[i][0], q.y - JARS[i][1] + 0.6) + (vnoise(q.x, q.y, q.z, 70 + i) - 0.5) * 1.6;
    return r < 1.7 ? LIGHT[2] : r < 3 ? LIGHT[1] : LIGHT[0];
  },
});

function hips() {
  const shapes = [
    ell('hip', [0, 38, -1], [21.4, 9.6, 17.4]), ell('hip', [0, 33, -2], [16, 7, 13]),
    ...both((s) => ell('seat', [s * 8.6, 35.6, -11.4], [8.4, 8, 7.4])),
    // The belt: rope, twice round.
    ...[42.4, 45].map((y) => ({ ...hoop('rope', [0, y, 0], 21.8, 1.5, 'y', { sq: 0.84 }), h: y })),
    // The small tail it kept.
    path('tail', [[0, 38, -18.6], [0, 38.6, -22.6], [2.4, 41, -23.6], [2, 43.4, -21.8], [-0.6, 42.6, -22.4], [-0.4, 40.4, -24.6]], 1.4, 0.7),
  ];
  return carveForm({
    K: 1, pivot: HIPS, box: [-26, 26, 24, 50, -27, 22], shapes, shell: 1.4, blend: 3, core: OX[0], paint(q) {
      const { x, y, z, d, tag } = q;
      if (tag === 'rope') return d > 0 ? 0 : TWINE[mod(Math.atan2(x, z) * 9 + (y - q.shape.h) * 1.1, 2) < 0.9 ? 0 : q.ny > 0.2 ? 2 : 1];
      if (tag === 'tail') return d > 0 ? 0 : PIG[2];
      return hides(q);
    },
  });
}

/** The apron: hung from the belt in front, stiff with years of it, with a pocket and what is in the pocket. */
const APRON = [0, 45.4, 20.6];
const apron = () => carveAt(1.25, [-19, 19, -36, 4, -6, 5], (x, y, z) => {
  const t = clamp01(-y / 34);
  const w = 12.6 + t * 4.4 - (t > 0.9 ? (t - 0.9) * 22 : 0);
  const ax = Math.abs(x);
  if (y > 1.6 || y < -34.4 + Math.sin(x * 0.42) * 0.9 || ax > w) return 0;
  const wave = Math.sin(x * 0.52 + 0.4) * (0.3 + t * 1.2);
  const mid = -ax * ax * 0.021 + wave - t * 1.6;
  const e = (z - mid) / 0.85;
  const q = { x, y, z, crease: 0, nx: 0, ny: 0, nz: 1 };
  // The pocket stands off it, with a ladle and a spoon in it.
  const pocket = ax < 7.6 && y < -9 && y > -20.5;
  if (pocket && e > 1 && z < mid + 2.6) return y > -10.6 ? LINEN[3] : (ax > 6.8 || y < -19.6) && mod(x + y, 2) < 1 ? TWINE[1] : worn(LINEN, q, 1.7, 5);
  if (y < -5 && y > -12 && z > mid && z < mid + 2.6) {
    if (Math.abs(x + 3) < 0.75) return TIN[2];
    if (Math.hypot(x - 2.4 + (y + 9) * 0.2, 0) < 0.8) return 0x7a5a38;
  }
  if (Math.abs(e) > 1) return 0;
  if (w - ax < 1.3 || y < -32.6) return mod(x + y, 2.2) < 1 ? TWINE[1] : LINEN[2];
  // Gravy, mostly.
  const s = vnoise(x / 6, y / 7, 0, 75) * 0.7 + vnoise(x / 2.4, y / 3, 0, 76) * 0.3 + t * 0.12;
  if (s > 0.63) return STAIN[s > 0.74 ? 0 : s > 0.68 ? 1 : 2];
  return pick(LINEN, 2.4 - wave * 0.8 + (vnoise(x / 5, y / 8, 1, 77) - 0.5) * 1.6);
});
/** Sacking behind, where the apron does not reach: stencilled, upside down. */
const SACKING = [0, 44, -17];
const sacking = () => carveAt(1.2, [-20, 20, -32, 3, -6, 6], (x, y, z) => {
  const t = clamp01(-y / 30);
  const ax = Math.abs(x);
  if (y > 1.6 || ax > 14 + t * 3.6) return 0;
  const hem = -28.6 + Math.sin(x * 0.9) * 1.2 + (hash3(Math.floor(x / 3.4), 0, 0, 78) - 0.5) * 6;
  if (y < hem) return 0;
  const wave = Math.sin(x * 0.46 + 1) * (0.4 + t * 1.3);
  const mid = ax * ax * 0.026 + wave + t * 0.8;
  const e = (z - mid) / 0.85;
  if (Math.abs(e) > 1) return 0;
  if (ax < 7 && y < -8 && y > -17 && e < 0 && (mod(x, 3.6) < 1.3 || mod(y, 4.4) < 1.2) && mod(x + 3, 7) > 1) return 0x3a2c26;
  return pick(SACK, 1.7 + wave * 0.6 + (mod(Math.floor(x * 1.35) + Math.floor(y * 1.35), 2) ? 0.3 : -0.2) + (vnoise(x / 4, y / 5, 0, 79) - 0.5) * 1.4);
});

/* ------------------------------------------------------------ the head, such as it is ------------------------------------------------------------ */

function head() {
  const skin = patchwork(16, 641, fromMiddle(0, 89, 14), [0.4, 0.4, 0.1, 0.45]);
  const shapes = [
    ell('skull', [0, 92, 14.6], [9.4, 8.2, 8.8]),
    ell('skull', [0, 88, 18.4], [8, 5.4, 6.6]),
    // Jowls and a snout that has been somebody's.
    ...both((s) => [
      ell('jowl', [s * 7, 86.6, 16.6], [4.4, 5.6, 5.4]),
      path('brow', [[s * 1.8, 96.6, 21.6], [s * 4.8, 95.2, 22], [s * 8, 91.8, 19.6]], 1.6, 1.9),
      ell('bag', [s * 4.4, 90.4, 22.2], [2.5, 1.4, 1.4]),
      ell('nostril', [s * 1.5, 89, 26.4], [0.8, 0.9, 0.7], { hard: true }),
    ]),
    path('snout', [[0, 89.6, 21], [0, 88.8, 25.6]], 3.6, 3.1),
    // Two ears that do not match.
    ell('ear', [11, 94, 12.4], [4.6, 2.2, 3.2], { hard: true, rot: [0, 0.3, -0.5] }),
    path('earR', [[-8.4, 96, 13], [-12.4, 98, 12.6], [-14, 95.4, 14]], 2.6, 1.2, { hard: true }),
  ];
  return carveForm({
    K: 1.55, pivot: HEAD, box: [-18, 18, 80, 104, 3, 30], shapes, shell: 1.3, blend: 2, core: PIG[0], paint(q) {
      const { x, y, z, d, tag } = q;
      const ax = Math.abs(x);
      if (tag === 'nostril') return d > 0 ? 0 : IRON[0];
      if (tag === 'ear') return d > 0 ? 0 : q.nz > 0.3 ? OX[3] : OX[1];
      if (tag === 'earR') return d > 0 ? 0 : q.nz > 0.4 ? PIG[3] : PIG[2];
      // Small, wet, and sorry.
      if (z > 18 && ax > 2.4 && ax < 6.8) {
        const [u, v] = [(ax - 4.5) / 1.6, (y - 92.3 + (ax - 4.5) * 0.42) / 1.35];
        const r = u * u + v * v;
        if (r < 1) return d > 0.4 ? 0 : u < 0.1 && u > -0.75 && v < 0.2 ? 0x24140e : 0xffcf7a | GLOW;
        if (r < 2) return d > 0 ? 0 : IRON[0];
      }
      if (tag === 'snout') return d > 0 ? 0 : z > 27.6 ? PIG[1] : worn(PIG, q, 2.2, 6);
      if (tag === 'bag') return d > 0 ? 0 : PIG[1];
      if (tag === 'brow') return d > 0 ? 0 : worn(PIG, q, 2.4, 7);
      // Laced down the middle, from the hat to the nose.
      if (ax < 1.7 && y > 90 && z > 14) return mod(y, 2.7) < 1.1 ? (d > 1 ? 0 : WIRE[2]) : ax < 0.5 ? (d > -0.2 ? 0 : IRON[0]) : d > 0 ? 0 : PIG[2];
      return skin(q);
    },
  });
}
/** The jaw: too big for it, and hung on wire. */
const jaw = () => carveForm({
  K: 1.55, pivot: JAW, box: [-12, 12, 77, 93, 12, 31], shell: 0, blend: 1.6, core: PIG[0], shapes: [
    path('jaw', [[-7.4, 85.6, 16.6], [-5.4, 82.8, 23], [0, 82.2, 26.4], [5.4, 82.8, 23], [7.4, 85.6, 16.6]], 3.3, 3.3),
    ell('jaw', [0, 82.6, 20.4], [6.6, 3, 5.6]),
    // Two tusks, off two boars.
    path('tooth', [[-6.2, 84.4, 23.6], [-8, 87.4, 25.2], [-8.4, 90.6, 24.8]], 1.6, 0.4, { hard: true }),
    path('tooth', [[5, 84.4, 25], [6.2, 86.8, 26.6], [6.4, 88.4, 26.8]], 1.3, 0.4, { hard: true }),
    ...[-2.4, -0.6, 1.4, 3].map((x, i) => slab('tooth', [x, 85.2 + (i % 2) * 0.5, 26.4 - Math.abs(x) * 0.2], [0.75, 1.3 + (i % 3) * 0.3, 0.8], 0.3)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? (q.y > 88 ? 0xefe6cc : 0xd2c3a0) : q.ny > 0.55 && q.y > 84 ? 0x3a1a1c : mod(q.x, 3.4) < 1 && q.nz > 0.3 && q.y < 83.4 ? WIRE[1] : worn(PIG, q, 1.6, 8)),
});
/** The cook's hat. Nobody has liked to take it off. */
const HAT = [0, 98.6, 12];
const hat = () => carveForm({
  K: 1.35, pivot: HAT, box: [-13, 14, 94, 118, -1, 24], shell: 0, blend: 1.8, core: LINEN[1], shapes: [
    lathe('band', [0.4, 104, 12.4], [[0, 7.6], [5.4, 8]], 'y'),
    ell('puff', [1.6, 108.4, 11], [10, 5.6, 9.4], { rot: [-0.14, 0, -0.24] }),
    ...[...Array(7)].map((_, i) => ell('puff', [1.6 + Math.sin(i * 0.9) * 7, 108.4 - Math.sin(i * 0.9) * 1.6 + (i % 2) * 1.6, 11 + Math.cos(i * 0.9) * 6.4], [4.2, 4.4, 4.2])),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? (q.y > 103 || q.y < 99.4 ? LINEN[2] : worn(LINEN, q, 3, 9)) : vnoise(q.x / 5, q.y / 5, q.z / 5, 81) > 0.7 ? STAIN[2] : pick(LINEN, 3.6 - q.crease * 2.2 + q.ny * 0.6)),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const upperArm = (n) => () => {
  const { side: s, s: A, e: B, r } = ARMS[n];
  const skin = n === 'R' ? patchwork(24, 651, fromBone(A, B), [0.1, 0.8, 0.1, 0.6]) : patchwork(17, 652, fromBone(A, B), [0.4, 0.95, 0.4]);
  return carveForm({
    K: n === 'R' ? 1.12 : 1.25, pivot: A, box: around(A, B, [r[0] + 3, r[1] + 1, r[0] + 3, r[0] + 3, r[0] * 1.2 + 2, r[0] + 3]), shell: 1.4, blend: 2.4, core: OX[0], shapes: [
      path('arm', [A, B], r[0] * 0.92, r[1]),
      ell('delt', [A[0] + s * r[0] * 0.12, A[1] - 1.4, A[2]], [r[0] * 1.06, r[0] * 1.2, r[0] * 1.06]),
      ell('bicep', [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2 + r[1] * 0.4], [r[1] * 1.06, r[1] * 1.4, r[1] * 0.96]),
    ],
    paint: (q) => skin(q),
  });
};
const foreArm = (n) => () => {
  const { e: A, w: B, r } = ARMS[n];
  const skin = n === 'R' ? patchwork(23, 653, fromBone(A, B), [0.1, 0.4, 0.1]) : patchwork(12, 654, fromBone(A, B), [0.4, 0.4, 0.1]);
  const len = A[1] - B[1];
  return carveForm({
    K: n === 'R' ? 1.2 : 1.35, pivot: A, box: around(A, B, [r[1] + 3.4, 3, r[1] + 3.4, r[1] + 3.4, r[1] + 2, r[1] + 3.4]), shell: 1.4, blend: 2.2, core: OX[0], shapes: [
      path('arm', [A, B], r[1] * 0.96, r[2]),
      ell('brach', [A[0], A[1] - len * 0.3, A[2] + 0.8], [r[1] * 1.2, len * 0.36, r[1] * 1.16]),
      ...(n === 'R' ? [0.72, 0.84] : [0.3, 0.46, 0.62]).map((t, i) => ({ ...hoop(n === 'R' ? 'strap' : 'chain', A.map((v, k) => lerp(v, B[k], t)), n === 'R' ? r[2] * (1.24 - t * 0.12) : 5.4 - t * 0.9, 1.25, 'y'), i })),
    ],
    paint(q) {
      if (q.tag === 'strap') return q.d > 0 ? 0 : TWINE[mod(Math.atan2(q.x - B[0], q.z - B[2]) * 5, 1.6) < 0.6 ? 0 : 2];
      // The end of its chain that is not in use.
      if (q.tag === 'chain') { const k = mod(Math.atan2(q.x - B[0], q.z - B[2]) * 2.4 + q.shape.i, 1.9); return q.d > (k < 0.5 ? -0.5 : 0) ? 0 : IRON[k < 0.5 ? 1 : k < 1.2 ? 3 : 4]; }
      // The left is bandaged to the elbow, by somebody who had not done it before.
      if (n === 'L') {
        const h = A[1] - q.y;
        const wrap = mod(h + (q.x - A[0]) * 0.34, 3.6);
        if (h > 3.4) return q.d > (wrap < 0.6 ? 0.2 : 1) ? 0 : wrap < 0.6 ? LINEN[0] : worn(LINEN, q, 2.4, 10);
      }
      return skin(q);
    },
  });
};
/** A fist of `u` size at `w`, closed on something that runs through it front to back. Its palm is to the inside. */
const fist = (s, [x, y, z], u, ramp, gap, K) => {
  const p = (a, b, c) => [x - s * a * u, y - 1.6 * u + b * u, z + c * u];
  return {
    K, pivot: [x, y, z], box: [x - 5.4 * u, x + 5.4 * u, y - 8 * u, y + 3.4 * u, z - 5.6 * u, z + 5.6 * u], shell: 0, blend: 0.9, core: ramp[0], shapes: [
      ell('hand', p(-0.9, 0.2, 0), [2.6 * u, 3.2 * u, 3.9 * u]),
      ...[0, 1, 2, 3].map((i) => path('finger', [p(-2, -1.4, (i - 1.5) * 2.05), p(-1.6, -3.7, (i - 1.5) * 2.05), p(0.9, -4.6, (i - 1.5) * 2.05), p(2.5, -3, (i - 1.5) * 2.05), p(2.3, -1.2, (i - 1.5) * 2.05)], 1.2 * u, 1.05 * u)),
      path('thumb', [p(0.4, 1, 3), p(2.6, 0, 3.6), p(3, -1.8, 2.6)], 1.3 * u, 1.05 * u),
    ],
    paint: (q) => (q.d > 0 || Math.hypot(q.x - x + s * 0.5 * u, q.y - y + 3.4 * u) < gap ? 0 : q.tag === 'finger' && q.crease > 0.75 ? ramp[0] : worn(ramp, q, q.tag === 'hand' ? 1.5 : 2, 11)),
  };
};
const handR = () => carveForm(fist(-1, ARMS.R.w, 1.75, OX, 1.7, 1.3));
const handL = () => carveForm(fist(1, ARMS.L.w, 1.05, PIG, 1, 1.6));

/** The cleaver: black iron, a bright belly, a hole in the corner to hang it by. It lies along z, its edge down. */
const cleaver = () => carveAt(1.5, [-3, 3, -14, 9, -14, 36], (x, y, z) => {
  // The grip, bound in twine; a ring behind it.
  if (z < 8.6) {
    const r = Math.hypot(x * 1.15, y);
    if (z > -10.4) return r < 1.75 ? TWINE[mod(z + Math.atan2(x, y) * 0.5, 1.9) < 0.7 ? 0 : 1] : 0;
    return Math.hypot(Math.hypot(y, z + 11.8) - 1.6, x) < 0.75 ? IRON[3] : 0;
  }
  if (z < 11) return Math.abs(x) < 1.7 && Math.abs(y) < 2.6 - (z - 8.6) * 0.2 ? IRON[3] : 0;
  // The blade: straight along its back, bellied along its edge.
  const t = (z - 11) / 23.4;
  if (t > 1) return 0;
  const top = 5.6 + t * 1.4;
  const low = -9.4 - Math.sin(Math.min(1, t * 1.06) * Math.PI) * 2.2 + (t > 0.93 ? (t - 0.93) * 26 : 0) + (t < 0.06 ? (0.06 - t) * 60 : 0);
  if (y > top || y < low) return 0;
  if (Math.hypot(z - 30.6, y - 3) < 1.7) return 0;
  const bevel = y - low;
  const thick = 1.7 * clamp01(bevel / 4.6) + 0.42;
  if (Math.abs(x) > thick) return 0;
  // Two bites out of the edge.
  if (Math.hypot(z - 22.4, y - low) < 1 || Math.hypot(z - 16.4, y - low) < 0.75) return 0;
  if (bevel < 3.4) return bevel < 1.2 ? 0xe4e8f2 : TIN[2];
  if (top - y < 1.2) return IRON[3];
  if (Math.hypot(z - 30.6, y - 3) < 2.7) return IRON[3];
  return IRON[vnoise(z / 5, y / 5, 0, 83) > 0.6 ? 2 : 1];
});

/** A butcher's hook the length of a man's arm, hung from the end of its chain. It hangs down -y. */
const hookShape = (x, y, z) => {
  const c = [0, -15.4];
  const r = Math.hypot(z - c[1] * 0 + 0, y + 15.4);
  const a = Math.atan2(z, y + 15.4);
  // The eye, the shank, the bend, the point.
  if (y > -3) return Math.hypot(Math.hypot(z, y + 1) - 1.7, x) < 0.85 ? IRON[3] : 0;
  if (y > -15.4 && Math.abs(z - 5.4 * ramp01(-4, -13, y)) < 1.15 && Math.abs(x) < 1.15) return IRON[2];
  if (y <= -15.4 || (z < 0 && y < -10.6)) {
    const thick = z < 0 && y > -15.4 ? 1.1 * clamp01((y + 10.6) / -4.8) + 0.25 : 1.2;
    if (Math.hypot(r - 5.4, x) < thick) return a < -1.2 || (z < 0 && y > -17) ? WIRE[2] : IRON[y < -19 ? 3 : 2];
  }
  return 0;
};
const hook = () => carveAt(1.8, [-3, 3, -23, 2.4, -8, 8], hookShape);
/** One link of its chain, lying along z. */
const link = () => carveAt(1.5, [-2.8, 2.8, -1.4, 1.4, -4.6, 4.6], (x, y, z) => (Math.hypot(Math.hypot(x, Math.max(0, Math.abs(z) - 1.9)) - 1.75, y) < 0.95 ? IRON[y > 0.3 ? 4 : 3] : 0));

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

const thigh = (s) => () => {
  const [A, B] = [at(s, LEG.hip), at(s, LEG.knee)];
  const skin = patchwork(23, 661 + s, fromBone(A, B), s > 0 ? [0.1, 0.6, 0.4] : [0.8, 0.1, 0.9]);
  return carveForm({
    K: 1.08, pivot: A, box: around(A, B, [12, 8, 13, 12, 8, 12]), shell: 1.4, blend: 2.4, core: OX[0],
    shapes: [path('leg', [A, B], 10.4, 7.8), ell('ham', [A[0] + s * 1, 29, -3], [9.4, 9, 10]), ell('knee', B, [7.6, 7, 7.6])], paint: (q) => skin(q),
  });
};
const shin = (s) => () => {
  const [A, B] = [at(s, LEG.knee), at(s, LEG.paw)];
  const skin = patchwork(20, 664 + s, fromBone(A, B), s > 0 ? [0.1, 0.1] : [0.4, 0.1]);
  return carveForm({
    K: 1.2, pivot: A, box: around(A, B, [9.6, 3, 9.6, 9.6, 6, 9]), shell: 1.3, blend: 2, core: OX[0],
    shapes: [path('leg', [A, B], 7.2, s > 0 ? 4.6 : 6), ell('calf', [A[0], 14, 1], [7, 6.6, 6.8])],
    paint(q) {
      // Its right leg ends in a sack, tied round and round.
      if (s < 0 && q.y < 14.6) { const w = mod(q.y + q.x * 0.24, 3.4); return q.d > (w < 0.9 ? 1.2 : 0.5) ? 0 : w < 0.9 ? TWINE[2] : worn(SACK, q, 1.7, 12); }
      return skin(q);
    },
  });
};
/** The left is an ox's hoof, the right whatever is in the sack. */
const foot = (s) => () => {
  const [x, y, z] = at(s, LEG.paw);
  if (s < 0) {
    return carveForm({
      K: 1.45, pivot: [x, y, z], box: [x - 11, x + 11, 0, 12, z - 9, z + 17], shell: 0, blend: 2, core: SACK[0], shapes: [
        ell('sack', [x, 4.4, z + 3.6], [8.8, 5.4, 11]), ell('sack', [x, 6.6, z - 1], [6.6, 5, 6.4]), ell('sack', [x - 2.6, 3.4, z + 10], [4.4, 3.6, 4.4]), ell('sack', [x + 3.4, 3.2, z + 9.4], [4, 3.4, 4.2]),
        { ...hoop('tie', [x, 6.4, z + 1], 7.6, 1, 'y', { sq: 1.05 }) }, path('tie', [[x + 1, 9, z + 5], [x + 3.6, 8.4, z + 9.6]], 0.9, 0.6, { hard: true }), path('tie', [[x + 1, 9, z + 5], [x - 3, 8.2, z + 10]], 0.9, 0.6, { hard: true }),
      ],
      paint: (q) => (q.d > 0 || q.y < 0 ? 0 : q.tag === 'tie' ? TWINE[2] : q.y < 1.2 ? SACK[0] : worn(SACK, q, 1.9 - q.crease, 13)),
    });
  }
  return carveForm({
    K: 1.5, pivot: [x, y, z], box: [x - 10, x + 10, 0, 12, z - 8, z + 14], shell: 0, blend: 1.4, core: HOOF[0], shapes: [
      path('pastern', [[x, y, z], [x, 6.6, z + 2]], 5.2, 5.8), lathe('coronet', [x, 8.2, z + 2.4], [[0, 6], [2.2, 6.8]], 'y'),
      ...both((k) => ({ tag: 'hoof', hard: true, d(px, py, pz) {
        const u = (px - x) * k;
        return Math.max(0.6 - u, u - 7.6 + py * 0.32 + Math.max(0, pz - z - 4) * 0.4, py - 6.6, -py, z - 4.6 - pz, pz - z - 11 + py * 0.6 + u * 0.42);
      } })),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hoof' ? HOOF[q.y < 1.4 ? 0 : q.ny > 0.4 || q.y > 5 ? 2 : 1] : q.tag === 'coronet' ? pick(BRISTLE, 1.4 + vnoise(q.x, q.y / 3, q.z, 84) * 2) : worn(OX, q, 1.4, 14)),
  });
};

/* ------------------------------------------------------------ what it carries ------------------------------------------------------------ */

/** A ham in a net, off the first hook. Each of these hangs from 0 down. */
const ham = () => carveForm({
  K: 1.3, pivot: [0, 0, 0], box: [-8, 8, -30, 3, -8, 8], shell: 0.7, blend: 1.4, core: PIG[0], shapes: [
    { ...hoop('hook', [0, -2.6, 0], 2.2, 0.8, 'x') }, path('string', [[0, -4.6, 0], [0, -9, 0]], 0.8, 0.8, { hard: true }),
    path('ham', [[0, -10.4, 0], [0, -15, 0], [0, -21, 0.4]], 2.8, 6.6), ell('ham', [0, -21, 0.4], [6.8, 6.6, 6]),
  ],
  paint(q) {
    if (q.tag === 'hook') return q.d > 0 ? 0 : IRON[3];
    if (q.tag === 'string') return q.d > 0 ? 0 : TWINE[1];
    const a = Math.atan2(q.x, q.z) * 5;
    const net = Math.min(mod(a + q.y * 0.9, 3.8), mod(a - q.y * 0.9 + 1.7, 3.8)) < 0.85;
    return q.d > (net ? 0.7 : 0) ? 0 : net ? TWINE[2] : q.y < -24.6 ? TALLOW[1] : worn([0x5e2c22, 0x7d4030, 0x9a5740, 0xb4745a], q, 1.6, 15);
  },
});
/** A string of sausages, all of a length. */
const sausages = () => carveForm({
  K: 1.5, pivot: [0, 0, 0], box: [-6, 6, -32, 3, -5, 5], shell: 0, blend: 0.6, core: 0x5a2a20, shapes: [
    { ...hoop('hook', [0, -2.4, 0], 2, 0.8, 'x') },
    ...[...Array(8)].map((_, i) => { const k = i % 2 ? 1 : -1; const y = -5 - Math.floor(i / 2) * 6.2; return path('link', [[k * 0.6, y, 0], [k * 3.2, y - 3, (i % 3) - 1], [k * 1.2, y - 6, 0]], 1.8, 1.7, { hard: true }); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hook' ? IRON[3] : q.crease > 0.7 ? 0x4a2018 : worn([0x6a3024, 0x8a4430, 0xa85c40], q, 1.4, 16, 3)),
});
/** A copper pan, off the last. */
const pan = () => carveForm({
  K: 1.5, pivot: [0, 0, 0], box: [-9, 9, -33, 3, -4, 5], shell: 0, core: COPPER[0], shapes: [
    { ...hoop('hook', [0, -2.4, 0], 2, 0.8, 'x') }, path('grip', [[0, -4.4, 0], [0, -16, 0]], 0.9, 1.5, { hard: true, flat: 1.5 }),
    { tag: 'pan', hard: true, d(x, y, z) { const r = Math.hypot(x, y + 24); return Math.max(r - 8.2 + (z + 2) * 0.24, Math.abs(z) - 2.4, r < 6.6 ? z + 1 : -9); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hook' ? IRON[3] : q.tag === 'grip' ? IRON[2] : q.z > 1.6 ? COPPER[3] : Math.hypot(q.x, q.y + 24) < 6.6 ? TIN[2] : worn(COPPER, q, 1.8, 17)),
});
/** Tins and an onion or two on the belt. */
const tins = () => carveForm({
  K: 1.5, pivot: [0, 0, 0], box: [-7, 7, -16, 2, -5, 5], shell: 0, core: TIN[0], shapes: [
    path('cord', [[-3, 0, 0], [-3, -4, 0]], 0.6, 0.6, { hard: true }), path('cord', [[3, 0, 0], [3, -7, 0]], 0.6, 0.6, { hard: true }),
    lathe('tin', [-3, -3.6, 0], [[0, 3], [7.6, 3]], 'y'), ell('onion', [3, -9.6, 0], [3, 3, 3], { hard: true }), path('sprout', [[3, -6.6, 0], [3, -5, 0]], 1, 0.4, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cord' ? TWINE[1] : q.tag === 'tin' ? (q.y > -4.4 || q.y < -10.4 ? TIN[3] : q.y > -9 && q.y < -5.6 ? (Math.abs(q.x + 3) < 1.2 && Math.abs(q.y + 7.3) < 0.8 ? 0x2a2018 : 0xb8a070) : TIN[1]) : q.tag === 'onion' ? (mod(Math.atan2(q.x - 3, q.z) * 3, 1.2) < 0.3 ? 0x9a5a28 : 0xc88a48) : 0x8a9a4a),
});

/* ------------------------------------------------------------ what it throws and what it pulls down ------------------------------------------------------------ */

/** For the stage, in metres: the hook and a link of its chain, and the contents of the pantry. */
const G = 0.05;
export const castHook = () => thing(() => carveAt(1.8, [-3, 3, -23, 2.4, -8, 8], hookShape), G * 1.15, METALS);
/** Six links of it, lying along z. */
export const CAST = 6 * 6.6 * G;
export const castLink = () => thing(() => carveAt(1.5, [-2.8, 2.8, -2.8, 2.8, -20, 20], (x, y, z) => {
  const i = Math.floor((z + 19.8) / 6.6);
  const w = mod(z + 19.8, 6.6) - 3.3;
  // Links overlap: a point may be on this one or on either next to it.
  for (const k of [0, -1, 1]) {
    if (i + k < 0 || i + k > 5) continue;
    const [u, v] = (i + k) % 2 ? [y, x] : [x, y];
    if (Math.hypot(Math.hypot(u, Math.max(0, Math.abs(w - k * 6.6) - 2.1)) - 1.75, v) < 0.95) return IRON[v > 0.3 ? 4 : 3];
  }
  return 0;
}), G, METALS);
/** The rail out of the ceiling, with nothing much left on it. */
export const rail = () => thing(() => carveForm({
  K: 1.1, pivot: [0, 0, 0], box: [-42, 42, -9, 12, -3, 3], shell: 0, core: IRON[0], shapes: [
    path('bar', [[-40, 0, 0], [40, 0, 0]], 1.8, 1.8, { hard: true }), ...both((s) => path('bar', [[s * 26, 0, 0], [s * 26, 11, 0]], 1.2, 1.2, { hard: true })),
    ...[-34, -18, -4, 12, 32].map((x) => hoop('hook', [x, -4.6, 0], 2.6, 0.9, 'x')),
  ],
  paint: (q) => (q.d > 0 ? 0 : iron(q, q.tag === 'hook' ? 1.2 : 0.4)),
}), G, METALS);
const barrelThing = () => thing(() => carveForm({
  K: 1.15, pivot: [0, 0, 0], box: [-11, 11, -14, 14, -11, 11], shell: 0.8, core: 0x3a2616, shapes: [{ tag: 'cask', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, z) - 9.4 + (y / 12.6) ** 2 * 2.2, Math.abs(y) - 12.6) }],
  paint(q) {
    const r = Math.hypot(q.x, q.z);
    const band = Math.min(Math.abs(Math.abs(q.y) - 10), Math.abs(Math.abs(q.y) - 5)) < 1;
    if (Math.abs(q.y) > 12 && r < 6.4) return q.d > -1.2 ? 0 : [0x6a4a2a, 0x7d5a36][Math.floor(mod(q.x / 2.6, 2))];
    return q.d > (band ? 0.7 : 0) ? 0 : band ? IRON[3] : [0x5a3c22, 0x71502f, 0x86643e][Math.floor(hash3(Math.floor(Math.atan2(q.x, q.z) * 3), 0, 0, 91) * 2.99)];
  },
}), G, METALS);
const cheese = () => thing(() => carveForm({
  K: 1.15, pivot: [0, 0, 0], box: [-12, 12, -6, 6, -12, 12], shell: 0, core: 0xe0b860, shapes: [{ tag: 'wheel', hard: true, d(x, y, z) { const a = Math.atan2(x, z); return Math.max(Math.hypot(x, z) - 11, Math.abs(y) - 5, 0.35 - Math.abs(a - 0.7) > 0 ? 1 : -9); } }],
  paint: (q) => (q.d > 0 ? 0 : Math.hypot(q.x, q.z) > 9.9 || Math.abs(q.y) > 4.4 ? (vnoise(q.x / 3, q.y / 3, q.z / 3, 92) > 0.66 ? 0xb07a34 : 0xc8923e) : vnoise(q.x / 1.8, q.y / 1.8, q.z / 1.8, 93) > 0.7 ? 0xb8904a : 0xecc878),
}), G, METALS);
const pot = () => thing(() => carveForm({
  K: 1.15, pivot: [0, 0, 0], box: [-12, 12, -10, 10, -10, 10], shell: 0, core: COPPER[0], shapes: [
    lathe('pot', [0, 8, 0], [[0, 9], [1.4, 9], [2, 8.2], [14, 7.6], [16, 5.6]], 'y', { wall: 0 }), ...both((s) => hoop('ear', [s * 9.4, 5, 0], 2, 0.8, 'z')),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ear' ? IRON[3] : q.y > 6.6 ? COPPER[3] : worn(COPPER, q, 1.7, 18)),
}), G, METALS);
const hamThing = () => thing(ham, G * 1.05, METALS);
/** One to a mark, in the order the marks come. */
export const STORES = [hamThing, barrelThing, cheese, pot, barrelThing, hamThing, cheese];

/* ------------------------------------------------------------ putting it together ------------------------------------------------------------ */

const SIDES = [['R', -1], ['L', 1]];
/** What hangs from the rail: where on it, and what. */
const HANGING = [['ham', [-19.4, 89.6, -14.4], ham], ['sausages', [-4, 94, -19], sausages], ['pan', [12, 91.6, -19.6], pan]];
export const HOOK_LINKS = 7;
const SPEC = [
  { id: 'hips', parent: null, pivot: HIPS, make: hips },
  { id: 'chest', parent: 'hips', pivot: CHEST, make: barrel },
  { id: 'grate', parent: 'chest', pivot: [GRATE.x, GRATE.y, GRATE.z], make: grate },
  ...JARS.map((p, i) => ({ id: `jar${i}`, parent: 'chest', pivot: p, make: jar(i) })),
  { id: 'neck', parent: 'chest', pivot: NECK },
  { id: 'head', parent: 'neck', pivot: HEAD, make: head },
  { id: 'jaw', parent: 'head', pivot: JAW, make: jaw },
  { id: 'hat', parent: 'head', pivot: HAT, make: hat },
  ...HANGING.map(([id, p, make]) => ({ id, parent: 'chest', pivot: p, make })),
  { id: 'apron', parent: 'hips', pivot: APRON, make: apron },
  { id: 'sacking', parent: 'hips', pivot: SACKING, make: sacking },
  { id: 'tins', parent: 'hips', pivot: [19.6, 41, 9.4], make: tins },
  ...SIDES.flatMap(([n, s]) => [
    { id: `u${n}`, parent: 'chest', pivot: ARMS[n].s, make: upperArm(n) },
    { id: `f${n}`, parent: `u${n}`, pivot: ARMS[n].e, make: foreArm(n) },
    { id: `h${n}`, parent: `f${n}`, pivot: ARMS[n].w, make: n === 'R' ? handR : handL },
    { id: `lu${n}`, parent: 'hips', pivot: at(s, LEG.hip), make: thigh(s) },
    { id: `ll${n}`, parent: `lu${n}`, pivot: at(s, LEG.knee), make: shin(s) },
    { id: `lp${n}`, parent: `ll${n}`, pivot: at(s, LEG.paw), make: foot(s) },
  ]),
  { id: 'cleaver', parent: 'hR', pivot: [ARMS.R.w[0] + 0.9, ARMS.R.w[1] - 6, ARMS.R.w[2]], make: cleaver },
  { id: 'grip', parent: 'hL', pivot: [ARMS.L.w[0] - 0.5, ARMS.L.w[1] - 3.6, ARMS.L.w[2]] },
  ...Array.from({ length: HOOK_LINKS }, (_, i) => ({ id: `link${i}`, parent: null, pivot: [0, 0, 0], make: link })),
  { id: 'hook', parent: null, pivot: [0, 0, 0], make: hook },
];

let KIND = null;
export function buildGristle() {
  KIND ||= bodyKind(SPEC, S, METALS);
  const { root, groups: g, mat } = raise(KIND);
  const leg = (n, s) => legOf({ side: s, hip: at(s, LEG.hip), knee: at(s, LEG.knee), paw: at(s, LEG.paw) }, { u: g[`lu${n}`], l: g[`ll${n}`], p: g[`lp${n}`] }, HIPS);
  const parts = {
    unit: S, root, at: [HIPS[1], HIPS[2]], hips: g.hips, chest: g.chest, neck: g.neck, head: g.head, jaw: g.jaw, eyes: g.head,
    arms: Object.fromEntries(SIDES.map(([n, s]) => [n, { u: g[`u${n}`], f: g[`f${n}`], h: g[`h${n}`], side: s }])),
    legs: { r: leg('R', -1), l: leg('L', 1) }, jars: [g.jar0, g.jar1, g.jar2], hat: g.hat, hung: HANGING.map(([id]) => g[id]),
    apron: g.apron, sacking: g.sacking, tins: g.tins, cleaver: g.cleaver, grip: g.grip, links: Array.from({ length: HOOK_LINKS }, (_, i) => g[`link${i}`]), hook: g.hook,
    strikers: [{ node: g.cleaver, kind: 'blade' }],
  };
  return { root, mat, parts, tris: KIND.tris };
}
