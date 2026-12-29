import { hash3 } from '../../engine/voxel.js';
import { both, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { wave } from './housePaint.js';

/**
 * Noctharyx, the Belfry Fiend, carved in pieces. It was cut out of the same stone as the tower and set on the corner of it, to keep worse things off and to carry the
 * rain clear of the wall, and three hundred years of that are on it: washed white where the rain runs and black where it never got to, lichen on what looks up, moss in the
 * creases, ivy up its left arm, iron cramps where it has been mended. Its tongue is the lead gutter that the water came out by. Its wings are windows: stone for the bones of
 * them, roofing slate hung on that, and where a slate has gone somebody has made it good with a piece out of the rose window. It has the tower's bell round its neck, and that is
 * cracked. It has a face for frightening pigeons; and there is a nest on its head.
 *
 * One unit is 0.034 m; +z is the way it looks, its right hand is on +x. How it goes about is src/entities/grand/noctharyx.js.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin } = Math;
export const NOCT_U = 0.034;
/** From its hock down: where its toes begin, and how thick they are. */
export const TOES = [0, -8.2, 2.8];
export const PAD = 1.9;
export const NOCT_BONES = { hip: 34.4, waist: 1.5, neck: [0, 17.4, 5], shoulder: [10.6, 14.4, 0.4], arm: 13.2, grip: 13.6, wrist: 13.6, leg: [5.2, 0, 0], thigh: 12.6, shin: 11.7, sole: PAD - TOES[1] };
export const JAW = [0, 3.6, 3.6];
export const TONGUE = [0, 0.9, 1.4];
export const EAR = [5.3, 7.6, 0.6];
export const EYES = [3, 7.1, 8];
export const LID = [0, 7.7, 6];
/** The nest, and what is in it. */
export const NEST = [0, 11.3, -0.4];
export const EGG = [1.5, 1.6, 0.4];
/** Where its fingers bend, below the wrist. */
export const FINGER = [0, -4.6, 0];
export const TAIL_AT = [0, 2, -5.4];
export const TAIL = [8, 8, 7.6, 7];
/** Where the ring is that the bell hangs by, on its breast; and in the bell: where the clapper hangs, how far down the lip is, and where one strikes it. */
export const RING = [0, 12.6, 9];
export const BELL = { crown: -4, clapper: -7, lip: -17.4, wide: 7, strikes: -14.6 };
/** The wings: from what they turn on at its back, to the bend, and on to the wrist; the three fingers of each, by how they lie when it is spread, and how long they are. */
export const WING = { at: [4.6, 13.6, -5.4], bend: [12.5, 8, 0], wrist: [10.5, 8.5, 0], fingers: [0.66, 0, -0.66], span: 0.62, long: [31, 30, 27], row: 4.4, tiles: 4 };
/** Where the slates are that come off: [finger, how far out, how far round from the bone of it]. */
export const LOOSE = WING.fingers.flatMap((_, f) => Array.from({ length: WING.tiles }, (_u, i) => { const k = (i + 0.5) / WING.tiles; return [f, WING.long[f] - WING.row - 1.8 - 3.4 * sin(k * PI), WING.span * k]; }));
const H = { hard: true };
const K = 1.7;
const FINE = 2.1;
const mod = (v, n) => ((v % n) + n) % n;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const STONE = [0x1b1d22, 0x2b2e35, 0x41454d, 0x5b6068, 0x787d84, 0x969a9e, 0xb4b6b4, 0xcfcfc8];
/** Where the rain has never been. */
const CRUST = [0x0d0d10, 0x17171b, 0x24242a, 0x33343a];
const LICHEN = [0x77682a, 0xa58e3a, 0x6f7f5c, 0x94a37c];
const MOSS = [0x1a2410, 0x2c3a18, 0x435524, 0x60753a];
const IVY = [0x0c1a10, 0x173019, 0x264a24, 0x3a6a32, 0x5e8f4a];
const SLATES = [[0x14181f, 0x222934, 0x343e4c, 0x4a5666, 0x677484], [0x17151f, 0x272433, 0x3a364a, 0x524d64, 0x716b84], [0x121a1a, 0x1f2c2c, 0x304241, 0x465b59, 0x637a76]];
const LEAD = [0x15171c, 0x262a31, 0x3e444d, 0x5b636d, 0x808a94, 0xaab4bc];
const IRON = [0x0c0a0a, 0x1a1615, 0x2c2523, 0x463a34, 0x6a4a36, 0x8a5a38];
const BRONZE = [0x1c1207, 0x33200b, 0x543610, 0x78521a, 0x9e722c, 0xcfa354];
const VERD = [0x173a35, 0x2a5a50, 0x458072, 0x6ea898];
const TWIG = [0x1c1409, 0x35260f, 0x54401e, 0x7a6234];
const EGGS = [0x8e9a94, 0xbac6be, 0xdce4da, 0xf2f6ee];
const DOVE = [0x1a1f2b, 0x2f3747, 0x495468, 0x6b778c, 0x95a1b3, 0xc4ccd8];
const THROAT = [0x0f0d11, 0x1c181c, 0x2c2529];
const EYE = [0xffc23a | GLOW, 0xffe486 | GLOW, 0xfff8d8 | GLOW];
const PANES = [0xd8283a, 0x2e62e0, 0xf0a828, 0x2ea862, 0x8a3ad0].map((c) => c | GLOW);
const WATER = [0x6fa6c8, 0xa8d4ea, 0xe2f6ff];

const LIGHT = { base: 0.47, top: 0.3, front: 0.05, fold: 0.42, mottle: 0.12, size: 3 };
/** The stone it is cut from, and what the weather has done to it. */
const rock = (q, more = 0, seed = 0) => {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const n = vnoise(x * 0.3, y * 0.3, z * 0.3, 1400 + seed);
  if (seed !== 6 && q.crease > 0.7 && n > 0.6) return MOSS[vnoise(x, y, z, 1401) > 0.55 ? 0 : 1];
  // What looks down has a crust on it, black; it runs out in streaks.
  if (q.ny < -0.42 - 0.4 * (n - 0.5)) return toneAt(seed === 5 || seed === 6 || seed === 7 ? STONE : CRUST, seed > 4 && seed < 8 ? lit(q, -0.12, LIGHT) : lit(q, 0.24, LIGHT));
  if (seed !== 6 && q.ny > 0.5 && vnoise(x * 0.32, y * 0.32, z * 0.32, 1402 + seed) > 0.76) return toneAt(MOSS, lit(q, 0, LIGHT));
  if (vnoise(x * 0.4, y * 0.4, z * 0.4, 1403 + seed) > 0.84) return LICHEN[vnoise(x * 1.4, y * 1.4, z * 1.4, 1404) > 0.6 ? 1 : seed % 2 ? 2 : 0];
  // A crack.
  if (abs(vnoise(x * 0.15, y * 0.15, z * 0.15, 1405 + seed) - 0.5) < 0.028 && vnoise(x * 0.09, y * 0.09, z * 0.09, 1424 + seed) > 0.6) return CRUST[1];
  const runs = vnoise(x * 0.9, y * 0.09, z * 0.9, 1406);
  return toneAt(STONE, clamp01(lit(q, more, LIGHT) + (runs > 0.7 ? 0.08 : runs < 0.28 ? -0.1 : 0)));
};
const cutIn = (q) => toneAt(CRUST, lit(q, 0.1, LIGHT));
const lead = (q, more = 0) => metal(LEAD, q, more);
const iron = (q, more = 0) => (vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 1407) > 0.62 ? toneAt(IRON, clamp01(lit(q, more + 0.14))) : metal(IRON.slice(0, 5), q, more - 0.06));
const bronze = (q, more = 0) => (q.crease > 0.5 || vnoise(q.x * 0.34, q.y * 0.2, q.z * 0.34, 1408) > 0.66 ? toneAt(VERD, lit(q, more)) : metal(BRONZE, q, more));
const leafy = (q) => toneAt(IVY, clamp01(lit(q, 0.02) + 0.16 * (vnoise(q.x, q.y, q.z, 1409) - 0.5)));
const nail = (q) => { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return toneAt(STONE, clamp01(0.12 + 0.78 * t ** 1.4 + 0.18 * q.ny)); };
const FANG = [0x3a3428, 0x5e563f, 0x8c8262, 0xb8ae8a, 0xd8d0b2];
const fang = (q) => toneAt(FANG, clamp01(0.2 + 0.66 * q.shape.along(q.x, q.y, q.z) + 0.12 * q.ny + 0.1 * q.nz));
const paints = (o, other) => (q) => { const f = o[q.tag]; return f ? (q.d > 0 ? 0 : f(q)) : other(q); };
/** An iron cramp, let into the stone across a crack: from `a` to `b`, `n` the way out of it. */
const cramp = (a, b, n) => [path('iron', [a, a.map((v, i) => v + n[i]), b.map((v, i) => v + n[i]), b], 0.5, 0.5, H)];
/** A leaf that hooks over, as they are cut up the edges of a spire. */
const crocket = (tag, [x, y, z], [dx, dy, dz], k = 1) => [path(tag, [[x, y, z], [x + dx * 2.4 * k, y + 1.3 * k + dy * 2, z + dz * 2.4 * k], [x + dx * 4 * k, y + 3.2 * k + dy * 2, z + dz * 4 * k], [x + dx * 3.2 * k, y + 4.7 * k + dy * 2, z + dz * 3.2 * k]], 1.5 * k, 0.8 * k), ell(tag, [x + dx * 3 * k, y + 4.4 * k + dy * 2, z + dz * 3 * k], 1.25 * k)];
/** Ivy: a stem by way of `pts`, and a leaf either side of it as it goes. */
const ivy = (pts, n, r = 1.2) => {
  const out = [path('vine', pts, 0.42, 0.26, H)];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (pts.length - 1.001);
    const j = floor(t);
    const [a, b] = [pts[j], pts[j + 1]];
    const p = a.map((v, c) => v + (b[c] - v) * (t - j));
    const h = (c) => hash3(i, c, round(p[1] * 3), 1410) - 0.5;
    out.push(ell('leaf', [p[0] + h(1) * 2, p[1] + h(2) * 2.2, p[2] + h(3) * 2], [r * (0.8 + 0.4 * h(4)), r, 0.62], { hard: true, rot: [h(5) * 1.6, h(6) * 2.4, h(7) * 2] }));
  }
  return out;
};

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const ROWS = [[-3.6, 0, 0, 5.2, 4.2, 4.2], [0.8, 0, 0, 5.2, 4.3, 4.3], [5, 0, 0.3, 7.2, 6.2, 5.4], [10, 0, 0.6, 9.8, 8.2, 6.8], [14.2, 0, 0.2, 9.8, 7.2, 7.8], [17.2, 0, 1, 7.4, 5.6, 7.2], [20, 0, 3, 4.9, 4.4, 5.6]];
const TRUNK = loft('rock', 'y', ROWS);
const YOKE = { at: [0, 17.8, 3], tilt: 0.42, r: 8 };
/** The chain it wears: round the root of its neck, lower before than behind. */
const yoked = (x, y, z) => { const [Y, Z] = [y - YOKE.at[1], z - YOKE.at[2]]; const [c, s] = [cos(YOKE.tilt), sin(YOKE.tilt)]; return [hypot(x, Z * c - Y * s), Y * c + Z * s, atan2(x, Z * c - Y * s)]; };
const LINKS = 13;
const chain = { tag: 'chain', hard: true, d: (x, y, z) => {
  const [r, v, a] = yoked(x, y, z);
  const k = mod(a / (PI * 2) * LINKS, 1);
  const j = floor(mod(a / (PI * 2) * LINKS, LINKS)) % 2;
  const u = (k - 0.5) * 3.9;
  const [p, w] = j ? [v, r - YOKE.r] : [r - YOKE.r, v];
  const e = max(0, abs(u) - 1.3);
  return hypot(hypot(e, p) - 1.25, w) - 0.62;
} };
const MARK = [-5.2, 12.6];
const chest = () => ({
  K, box: [-15, 15, -4.6, 25, -16, 12], blend: 1.3, shell: 0.3, core: STONE[2],
  shapes: [
    TRUNK, pair(ell('rock', [8.6, 14.6, 0], [4.8, 5, 5.2])), path('rock', [[0, 15, 1.6], [0, 20.4, 5]], 6, 5),
    // Big square muscles: it was blocked out with a point, and somebody ran out of time.
    pair(slab('rock', [4.1, 12.6, 6.6], [3.7, 3, 1.9], 1.5, { hard: false })), ...[0, 1, 2].map((i) => pair(slab('rock', [2, 7.6 - i * 3.3, 5.6 - i * 0.7], [1.75, 1.45, 1.2], 0.8, { hard: false }))),
    ...both((s) => [0, 1, 2].map((i) => path('rock', [[s * 4.6, 8.8 - i * 2.2, 5.6 - i * 0.6], [s * 8, 8 - i * 2.2, 1.6]], 0.9, 0.7))),
    ...[16.4, 12.4, 8.2, 4].flatMap((y, i) => crocket('crock', [0, y, [-6.4, -6.9, -5.4, -4][i]], [0, 0, -1], [1.15, 1.05, 0.9, 0.75][i])),
    ...both((s) => crocket('crock', [s * 5.4, 18.2, -2.6], [s * 0.5, 0, -0.8], 0.9)),
    chain, ell('chain', RING, [1.7, 1.7, 1.7], H),
    ...cramp([4.6, 5, 5], [8.6, 7, 3], [0.4, 0, 1.3]), ...cramp([-8.4, 10.6, -5], [-5.4, 6.4, -6.2], [-0.3, 0, -1.6]),
    ...ivy([[-8.6, 7, 4.4], [-9.8, 11, 4.2], [-10.2, 15.2, 4.8], [-8.6, 18.8, 3.6], [-6, 19.6, -0.6], [-3.6, 17.6, -6.8], [-2.8, 12, -7.6]], 26, 1.25),
  ],
  paint: paints({ chain: (q) => iron(q, 0.02), iron: (q) => iron(q, 0.1), vine: () => IVY[0], leaf: leafy, crock: (q) => rock(q, 0.08, 3) }, (q) => {
    // The mason's mark, like a crow's foot.
    const [mx, my] = [q.x - MARK[0], q.y - MARK[1] + 1.6];
    if (q.z > 7 && my > 0 && my < 3.6 && min(abs(mx), abs(abs(mx) - my * 0.6)) < 0.32) return CRUST[0];
    return rock(q, 0, 1);
  }),
});

/** Its hips, and the leaves that were cut round them, because there was a bishop to think of; and under it the mortar that it was set in. */
const hips = () => ({
  K, box: [-11, 11, -11, 5.4, -9.4, 9], blend: 1.3, shell: 0.3, core: STONE[2],
  shapes: [
    ell('rock', [0, -0.4, -0.4], [7.6, 5, 5.8]), ell('rock', [0, 2.4, 0], [5.6, 3.6, 4.7]), pair(ell('rock', [3.4, -2, -3.6], [3.8, 3.4, 3.4])),
    ...[-2, -1, 0, 1, 2].map((i) => { const a = i * 0.62; const long = i ? 6.4 - abs(i) * 0.7 : 8.4; return path('oak', [[sin(a) * 6.6, 1.4, cos(a) * 5.6 - 0.2], [sin(a) * 7.4, -long * 0.5, cos(a) * 6.6], [sin(a) * 7.2, -long, cos(a) * 6.6 + 0.8]], 2.1, 0.5, { flat: 1.15 }); }),
    hoop('band', [0, 2.2, 0], 5.7, 0.9, 'y'), ...both((s) => crocket('rock', [s * 6.6, 0.6, -1], [s, 0, -0.3], 0.8)),
  ],
  paint: paints({ band: (q) => lead(q, abs(mod(atan2(q.x, q.z) * 5.7, 2.4) - 1.2) < 0.4 ? 0.2 : -0.08), oak: (q) => (abs(mod(atan2(q.x, q.z) + 0.31, 0.62) - 0.31) < 0.045 ? CRUST[2] : rock(q, 0.1 + 0.1 * (wave(q.y - 9 * abs(mod(atan2(q.x, q.z) + 0.31, 0.62) - 0.31), 1.9) - 0.5), 2)) },
    (q) => (q.d <= 0 && q.ny < -0.45 && q.y < -2.6 && vnoise(q.x * 0.6, q.y, q.z * 0.6, 1411) > 0.36 ? toneAt([0x57503f, 0x7f7662, 0xa79d86], lit(q, 0.2)) : rock(q, -0.02, 2))),
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

/** A ram's: back, down, round under the ear and forward again. */
const RAM = (s) => Array.from({ length: 21 }, (_, i) => { const t = i / 20; const a = 0.42 + t * 6.5; const R = 6.6 - t * 3.3; return [s * (3 + 4.9 * sin(min(1, t * 1.7) * PI * 0.5) + t * 4), 8.6 + sin(a) * R, -1.8 + cos(a) * R]; });
const twigs = Array.from({ length: 34 }, (_, i) => {
  const h = (c) => hash3(i, c, 5, 1412) - 0.5;
  const a = (i / 34) * PI * 4 + h(1);
  const r = 3.7 + h(2) * 1.1;
  const [y, b] = [NEST[1] - 0.6 + (i / 34) * 2.6, a + 1.2 + h(3)];
  return path('twig', [[NEST[0] + sin(a) * r, y + h(4) * 0.5, NEST[2] + cos(a) * r], [NEST[0] + sin(b) * (r + 0.7 + h(5)), y + h(6) * 1.6 + 0.3, NEST[2] + cos(b) * (r + 0.7)]], 0.42, 0.3, H);
});
const head = () => ({
  K: FINE, box: [-14.6, 14.6, -3.6, 18, -10.6, 15.4], blend: 1, shell: 0.24, core: STONE[2],
  shapes: [
    ell('rock', [0, 6.6, 1], [5.8, 5, 5.6]), ell('rock', [0, 2.6, -0.4], [5, 4.4, 5]), slab('rock', [0, 4.3, 8.5], [3.3, 1.8, 3.8], 1.5, { hard: false }),
    path('rock', [[0, 9.8, 5.4], [0, 6.8, 9.8]], 1.5, 1.2), ell('snout', [0, 5.9, 12], [2.5, 1.45, 1.6]), horn('snout', [0, 6.4, 12], [0, 1, -0.2], 2.7, 1, [0, 0, -0.8]),
    ...both((s) => [
      ell('eye', [s * EYES[0], EYES[1], EYES[2] - 2], [1.75, 1.45, 1.9], H),
      // A brow like a shelf, to keep the rain out of its eyes.
      path('brow', [[s * 1, 8.4, 9.2], [s * 3.8, 10.2, 8], [s * 6.3, 10.6, 4]], 1.4, 1.1), ell('rock', [s * 4.6, 3.8, 5], [2.3, 2.2, 3.5]),
      path('lip', [[s * 4.6, 2.4, 6], [s * 4, 3.3, 9.6], [s * 1.6, 3.9, 12.4]], 0.95, 0.8), ...[0, 1].map((i) => path('rock', [[s * 1.6, 6.3 - i * 1.1, 10.8], [s * 3.6, 5.1 - i * 1.2, 9.6]], 0.55, 0.4)),
      path('tooth', [[s * 2.2, 3.6, 11.8], [s * 2.5, 1.2, 12.4], [s * 2.3, -1.9, 11.8]], 0.95, 0.2, H), ...[0, 1, 2].map((i) => path('tooth', [[s * (3.7 + i * 0.12), 3, 9 - i * 1.6], [s * (3.7 + i * 0.12), 1.5, 9 - i * 1.6]], 0.66, 0.24, H)),
      path('tooth', [[s * 0.75, 3.7, 12.3], [s * 0.75, 2.5, 12.5]], 0.5, 0.24, H),
      path('ram', RAM(s), 2.5, 0.75, H),
    ]),
    path('iron', [[-9.3, 14.2, -3.4], [-10.6, 13.6, -3], [-10.9, 11, -7], [-9.6, 11, -7.8]], 0.5, 0.5, H),
    ...twigs, less(ell('twig', [NEST[0], NEST[1] + 0.2, NEST[2]], [4.2, 1.7, 4.2], H), ell('', [NEST[0], NEST[1] + 2, NEST[2]], [3.2, 1.9, 3.2])), ell('egg', [NEST[0] - 1.4, NEST[1] + 1.5, NEST[2] - 0.6], [1, 1, 1.35], H),
  ],
  paint: paints({
    tooth: (q) => fang(q), iron: (q) => iron(q, 0.12), egg: (q) => toneAt(EGGS, lit(q, 0.14)),
    twig: (q) => toneAt(TWIG, clamp01(lit(q) + 0.3 * (hash3(round(q.x * 1.6), round(q.y * 2), round(q.z * 1.6), 1413) - 0.5))),
    ram: (q) => { const t = q.shape.along(q.x, q.y, q.z); const k = mod(t * 15 + 0.5, 1); return k < 0.26 ? toneAt(STONE, clamp01(lit(q, -0.34, LIGHT))) : rock(q, 0.06 + 0.1 * t - 0.12 * (k - 0.6), 4); },
    eye: (q) => { const e = hypot((abs(q.x) - EYES[0]) / 1.75, (q.y - EYES[1]) / 1.45); return q.nz < -0.1 ? CRUST[0] : EYE[e < 0.62 ? 1 : 0]; },
    brow: (q) => rock(q, 0.14, 6), snout: (q) => (q.nz > 0.1 && hypot(abs(q.x) - 1.2, q.y - 5.4) < 0.72 ? CRUST[0] : rock(q, 0.1, 6)),
  }, (q) => {
    if (q.d > 0) return 0;
    const ax = abs(q.x);
    const e = hypot((ax - EYES[0]) / 2, (q.y - EYES[1] - (ax - EYES[0]) * 0.25) / 1.5);
    if (q.z > 4 && q.z < 10 && ax > 0.9 && e < 1.24) return CRUST[0];
    // It has run from the corners of them, a long time.
    if (q.z > 4 && ax > 3 && ax < 4.1 && q.y < 6 && q.y > 0.6 + 2 * vnoise(q.x * 2, 0, 0, 1414)) return STONE[2];
    if (q.y < 3 && q.ny < -0.35 && q.z > 2.6) return THROAT[1];
    return rock(q, 0.05, 5);
  }),
});
const jaw = () => ({
  K: FINE, box: [-5.4, 5.4, -8, 5.4, -3, 11.4], blend: 0.8, shell: 0.2, core: THROAT[1],
  shapes: [
    less(path('rock', [[0, -0.7, 0], [0, -1.7, 4.6], [0, -1.4, 7.8]], 3.9, 2.8, { flat: 1.12 }), slab('', [0, 0.9, 5], [2.7, 1.6, 5.6], 0.5)), ell('rock', [0, -3, 7.8], [2.5, 1.9, 1.9]),
    ...both((s) => [path('tooth', [[s * 3.3, -0.8, 8.2], [s * 4.3, 1.4, 9], [s * 4.5, 4, 9.6]], 1, 0.2, H), ...[0, 1, 2].map((i) => path('tooth', [[s * 3.2, -0.2, 6 - i * 1.7], [s * 3.2, 1.2, 6 - i * 1.7]], 0.6, 0.24, H))]),
    ...[-1, 0, 1].map((i) => horn('lock', [i * 1.6, -3.4, 7.4 - abs(i) * 0.8], [i * 0.24, -1, 0.1], 6.4 - abs(i) * 1.7, 1.4, [0, 0, 1.4])),
  ],
  paint: paints({ tooth: (q) => fang(q), lock: (q) => (wave(q.x * 1.4 + q.y * 0.4, 1.3) > 0.7 ? cutIn(q) : rock(q, 0.06, 7)) },
    (q) => (q.d <= 0 && q.ny > 0.35 && q.y > -2 && abs(q.x) < 2.9 ? toneAt(THROAT, lit(q, 0.1)) : rock(q, 0.02, 7))),
});
/** The gutter: what the rain of the roof went out by. */
const tongue = () => ({
  K: FINE, box: [-2.4, 2.4, -1.8, 1.7, -2, 12], core: LEAD[1],
  shapes: [less(path('lead', [[0, 0, 0], [0, 0.1, 5], [0, -0.3, 9.4], [0, -0.9, 11]], 1.5, 1.35, { flat: 1.2, hard: true }), path('', [[0, 1, -3], [0, 1.1, 5], [0, 0.7, 9.4], [0, 0, 12.4]], 1.2, 1.1, { flat: 1.2 }))],
  paint: (q) => (q.d > 0 ? 0 : q.ny > 0.4 && abs(q.x) < 1 ? (vnoise(q.x, 0, q.z * 0.5, 1415) > 0.6 ? VERD[1] : LEAD[1]) : lead(q, abs(q.z - 8.8) < 0.5 || abs(q.z - 3) < 0.4 ? 0.2 : 0.02)),
});
const lids = () => ({ K: FINE, box: [-5.4, 5.4, -2.4, 2.4, 0, 4], blend: 0.2, core: STONE[1], shapes: [pair(ell('lid', [EYES[0], -0.5, 2.3], [2.1, 1.5, 0.95], { hard: true, rot: [0, 0, 0.24] }))], paint: (q) => (q.d > 0 ? 0 : rock(q, -0.02, 6)) });
/** The dark of them: when they go nearer to the middle it is looking at the end of its nose. */
const pupils = () => ({ K: 2.6, box: [-4, 4, -1.4, 1.4, -0.7, 0.7], core: CRUST[0], shapes: [pair(ell('p', [EYES[0] + 0.1, 0, 0], [0.42, 1, 0.5], H))], paint: (q) => (q.d > 0 ? 0 : 0x0a0608) });
const ear = (s) => () => ({
  K: FINE, box: s > 0 ? [-1.8, 9.4, -2.4, 7, -3.4, 2.4] : [-9.4, 1.8, -2.4, 7, -3.4, 2.4], blend: 0.5, shell: 0.2, core: STONE[1],
  // The right one was knocked off at the end, by a ladder.
  shapes: [less(path('rock', [[-s * 0.4, 0, 0], [s * 3.6, 1.6, -0.2], [s * 8.4, 5.4, -1.6]], 2.4, 0.3, { flat: 1 }), path('', [[s * 0.6, 0.4, 2], [s * 3.8, 1.9, 1.7], [s * 7, 4.4, 0.4]], 1.6, 0.3), ...(s > 0 ? [slab('', [9.4, 6, -1.6], [2.6, 3, 4], 0.2, { rot: [0, 0, 0.5] })] : []))],
  paint: (q) => (q.d > 0 ? 0 : q.nz > 0.3 && q.crease < 0.9 && abs(q.y - 0.44 * abs(q.x)) < 1.2 ? cutIn(q) : rock(q, 0.04, 8)),
});
const egg = () => ({ K: FINE, box: [-1.4, 1.4, -1.4, 1.4, -1.8, 1.8], core: EGGS[1], shapes: [ell('egg', [0, 0, 0], [1, 1, 1.35], H)], paint: (q) => (q.d > 0 ? 0 : hash3(round(q.x * 2), round(q.y * 2), round(q.z * 2), 1416) > 0.86 ? EGGS[0] : toneAt(EGGS, lit(q, 0.16))) });

/* ------------------------------------------------------------ the bell ------------------------------------------------------------ */

const PROF = [[0, 1.2], [0.7, 2.8], [2, 3.7], [6, 4.4], [9.6, 5.3], [12, 6.6], [13.2, 7]];
/** Where the crack goes up it, and how wide that is at `h` below the crown. */
const crack = (h) => 0.75 + sin(h * 1.4) * 0.1 + sin(h * 3) * 0.05;
const bell = () => ({
  K: 1.9, box: [-7.8, 7.8, -18.4, 1.8, -7.8, 7.8], core: BRONZE[0],
  shapes: [
    lathe('bell', [0, BELL.crown, 0], PROF, 'y', { wall: 0.95 }), hoop('iron', [0, -0.6, 0], 1.7, 0.6, 'x'), hoop('iron', [0, -2.9, 0], 1.5, 0.56, 'z'),
    ...both((s) => path('ear', [[s * 0.6, -3.4, 0], [s * 1.9, -3, 0], [s * 1.9, -5, 0]], 0.62, 0.62, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'iron') return iron(q, 0.08);
    if (q.tag === 'ear') return bronze(q, 0.1);
    const h = BELL.crown - q.y;
    const [a, r] = [atan2(q.x, q.z), hypot(q.x, q.z)];
    const off = abs(a - crack(h)) * r;
    if (h > 5 && off < 0.2 + (h - 5) * 0.045) return 0;
    if (h > 4 && off < 0.75 + (h - 5) * 0.045) return BRONZE[0];
    if (q.ny < -0.5 && r < 6 && h < 12.4) return BRONZE[0];
    if (abs(h - 3) < 0.34 || abs(h - 9.4) < 0.3 || abs(h - 10.4) < 0.3 || h > 12.6) return BRONZE[4];
    // Letters round the shoulder of it, that nobody can read any more.
    if (h > 4 && h < 6.4 && mod(a * 3.6, 1) < 0.6 && hash3(floor(a * 3.6), round((h - 4) * 1.6), round(mod(a * 3.6, 1) * 3), 1417) > 0.45) return BRONZE[1];
    return bronze(q, 0.02);
  },
});
const clapper = () => ({ K: 1.9, box: [-2.6, 2.6, -11.6, 1, -2.6, 2.6], core: IRON[1], shapes: [path('iron', [[0, 0.4, 0], [0, -8, 0]], 0.6, 0.75, H), ell('iron', [0, -8.8, 0], [2.1, 2.3, 2.1], H)], paint: (q) => (q.d > 0 ? 0 : iron(q, 0.06)) });

/* ------------------------------------------------------------ its wings ------------------------------------------------------------ */

/** A slate, or what somebody has put where there was one: which it is, by its row and its place in that. */
const which = (row, col, seed) => { const h = hash3(row, col, seed, 1420); return h < 0.05 ? 'gone' : h < 0.24 ? 'glass' : 'slate'; };
const tiled = (q, row, col, u, v, seed) => {
  const h = hash3(row, col, seed, 1421);
  const edge = u > 0.86 || v > 0.9 || v < 0.05;
  if (which(row, col, seed) === 'glass') return edge || abs(u - v) < 0.1 ? LEAD[1] : PANES[floor(h * PANES.length * 0.999)];
  const ramp = SLATES[floor(h * 2.999)];
  if (edge) return ramp[0];
  return toneAt(ramp, clamp01(0.42 + 0.3 * v + 0.24 * (hash3(row, col, seed, 1422) - 0.5) + (vnoise(q.x * 0.8, q.y * 0.8, 0, 1423) > 0.7 ? -0.12 : 0)));
};
/** Slates in rows, over what `place(x, y)` says is [how far down it, how far across (0 to 1), how wide it is there, how far that is from the edge of it]. */
const courses = (tag, place, seed) => {
  const find = (x, y) => {
    const [r, k, wide, out] = place(x, y);
    const row = floor(r / WING.row);
    const v = r / WING.row - row;
    const n = max(1, round(wide / 4.6));
    const c = k * n + (row % 2) * 0.5;
    const col = floor(c);
    return { row, col, v, u: abs(c - col - 0.5) * 2, out };
  };
  return {
    tag, hard: true, find,
    d(x, y, z) {
      const { row, col, v, u, out } = find(x, y);
      if (out > 0.6) return out;
      const kind = which(row, col, seed);
      if (kind === 'gone' && u < 0.84 && v > 0.08 && v < 0.88) return 0.8;
      // Each is over the next, and so the end of it stands out.
      return max(out, abs(z) - (kind === 'glass' ? 0.34 : 0.4 + 0.42 * v));
    },
  };
};
const bone = (pts, r0, r1) => { const p = path('bone', pts, r0, r1); return p; };
const boned = (q) => (mod(q.shape.along(q.x, q.y, q.z) * 5, 1) < 0.14 ? rock(q, 0.2, 9) : rock(q, 0.04, 9));
const winged = (seed) => paints({ slates: (q) => { const f = q.shape.find(q.x, q.y); return f.out > 0 ? 0 : tiled(q, f.row, f.col, f.u, f.v, seed); }, claw: nail, iron: (q) => iron(q, 0.1) }, (q) => (q.d > 0 ? 0 : q.tag === 'bone' ? boned(q) : rock(q, 0.04, 9)));
/** What hangs under a bone from the origin to `B`: `d0` deep at the one end, `d1` at the other. */
const apron = ([bx, by], d0, d1, seed) => courses('slates', (x, y) => {
  const k = x / bx;
  const deep = d0 + (d1 - d0) * k - 2.4 * sin(clamp01(k) * PI);
  const r = by * k - y;
  return [r + 0.01, clamp01(k), bx, max(-x, x - bx, r - deep, -r)];
}, seed);
const side = (s, shape) => ({ ...shape, d: (x, y, z) => shape.d(x * s, y, z), ...(shape.along && { along: (x, y, z) => shape.along(x * s, y, z) }), ...(shape.find && { find: (x, y) => shape.find(x * s, y) }) });
const boxed = (s, [x0, x1, ...rest]) => [s > 0 ? x0 : -x1, s > 0 ? x1 : -x0, ...rest];
const KW = 1.5;
const wingArm = (s) => () => { const [B, b] = [WING.bend, 11]; return { K: KW, box: boxed(s, [-3.4, B[0] + 3.4, -20, B[1] + 4, -3.4, 3.4]), blend: 0.8, core: STONE[1], shapes: [bone([[-0.6, -0.4, 0], [B[0] * 0.5, B[1] * 0.5 + 1.2, 0], B], 2.5, 1.9), ell('rock', B, [2.5, 2.5, 2.4]), apron(B, 16, 21, b + (s > 0 ? 0 : 5)), ...crocket('rock', [B[0] * 0.5, B[1] * 0.5 + 2, 0], [-0.4, 0, 0], 0.7)].map((o) => side(s, o)), paint: winged(b + (s > 0 ? 0 : 5)) }; };
const wingFore = (s) => () => { const [B, b] = [WING.wrist, 21]; return { K: KW, box: boxed(s, [-3, B[0] + 4, -24, B[1] + 11, -3, 5.4]), blend: 0.8, core: STONE[1], shapes: [bone([[0, 0, 0], [B[0] * 0.5, B[1] * 0.5 + 0.8, 0], B], 1.9, 1.6), ell('rock', B, [2.1, 2.1, 2]), apron(B, 21, 24, b + (s > 0 ? 0 : 5)), path('claw', [[B[0], B[1] + 1, 0], [B[0] - 0.4, B[1] + 5, 0.8], [B[0] + 1.4, B[1] + 9.6, 3.4]], 1.5, 0.2, H)].map((o) => side(s, o)), paint: winged(b + (s > 0 ? 0 : 5)) }; };
/** One of the fingers, along x, and the slates that hang from it round to the next. The last row of them is not here: it comes off. */
const wingFinger = (s, f) => () => {
  const long = WING.long[f];
  const seed = 31 + f + (s > 0 ? 0 : 5);
  const slates = courses('slates', (x, y) => {
    const r = hypot(x, y);
    const k = atan2(-y, x) / WING.span;
    const far = long - WING.row - 1.4 - 3.4 * sin(clamp01(k) * PI);
    return [r, clamp01(k), WING.span * r, max(r - far, 1.6 - r, (abs(k - 0.5) - 0.5) * WING.span * r)];
  }, seed);
  return {
    K: KW, box: boxed(s, [-2.2, long + 6, -long * sin(WING.span) - 0.6, 3, -2.4, 3]), blend: 0.7, core: STONE[1],
    shapes: [bone([[0, 0, 0], [long * 0.5, 0.9, 0], [long, 0, 0]], 1.45, 0.75), path('claw', [[long - 0.6, 0, 0], [long + 3, -0.2, 0.4], [long + 5.4, -1.6, 1.6]], 0.85, 0.14, H), ell('rock', [long * 0.52, 0.8, 0], [1.5, 1.5, 1.4]), slates].map((o) => side(s, o)),
    paint: winged(seed),
  };
};
/** One that comes off: it hangs from its nail, a unit under the top of it. */
const slate = () => ({ K: 2, box: [-2.6, 2.6, -5.8, 1, -0.8, 0.8], core: SLATES[0][1], shapes: [{ tag: 'slate', hard: true, d: (x, y, z) => max(abs(x) - 2.15, y - 0.5, -y - 5.2 + 0.36 * x * x * 0.7, abs(z) - 0.42 + 0.03 * y) }], paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y + 0.4) < 0.42 ? 0 : abs(q.x) > 1.8 || q.y < -4.6 + 0.2 * q.x * q.x ? SLATES[0][1] : toneAt(SLATES[0], clamp01(0.6 - 0.06 * q.y + 0.2 * (vnoise(q.x * 0.9, q.y * 0.5, 0, 1424) - 0.5)))) });

/* ------------------------------------------------------------ its limbs ------------------------------------------------------------ */

const limb = (rows, box, seed, more = [], tags = {}) => ({ K, box, blend: 1.1, shell: 0.3, core: STONE[2], shapes: [loft('rock', 'y', rows), ...more], paint: paints({ iron: (q) => iron(q, 0.1), vine: () => IVY[0], leaf: leafy, ...tags }, (q) => rock(q, 0, seed)) });
const ARM = [[-14.2, 0, 0, 2.5, 2.7, 2.8], [-9, 0, 0.2, 3.7, 3.9, 3.8], [-3.6, 0, 0, 4.6, 4.7, 4.6], [0.8, 0, 0, 4.1, 4.1, 4.3], [3.6, 0, 0, 1.8, 1.9, 2]];
const FORE = [[-13.6, 0, 0, 2.5, 2.5, 2.6], [-10, 0, 0, 2.8, 2.9, 3.1], [-4.4, 0, -0.1, 4, 3.9, 4.2], [-0.4, 0, 0, 3.6, 3.5, 3.9], [2, 0, 0, 2, 2, 2.2]];
const wrap = (r, y0, y1, turns, n = 13) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); const a = 0.4 + t * PI * 2 * turns; return [sin(a) * r(y0 + (y1 - y0) * t), y0 + (y1 - y0) * t, cos(a) * r(y0 + (y1 - y0) * t)]; });
const arm = (s) => () => limb(ARM, [-6.4, 6.4, -15.4, 5.4, -6.2, 6.2], 10, [
  slab('rock', [s * 2.4, -2.6, 0.4], [2.5, 3.2, 3.2], 1.7, { hard: false }), slab('rock', [0, -7.4, 2.2], [2.5, 3.4, 2.2], 1.6, { hard: false }),
  ...(s < 0 ? ivy(wrap((y) => 4.7 + 0.1 * y, 2.6, -12, 1.2), 22, 1.15) : cramp([4.4, -9.4, 0.6], [3.7, -12.4, 1], [1.4, 0, 0])),
]);
const fore = (s) => () => limb(FORE, [-6, 6, -14.8, 3.6, -8.4, 5.8], 11, [
  hoop('ring', [0, -11.4, 0], 3, 0.72, 'y'), hoop('ring', [0, -9.6, 0], 3.1, 0.5, 'y'), ...crocket('rock', [0, -3.4, -3.4], [0, 0, -1], 0.85), ...crocket('rock', [0, -7.2, -2.8], [0, 0, -1], 0.6),
  ...(s < 0 ? ivy(wrap((y) => 4.3 + 0.13 * y, 1.6, -8.6, -0.9), 15, 1.05) : []),
], { ring: (q) => rock(q, 0.14, 11) });
const ROW = [-2.5, 0, 2.5];
const hand = (s) => () => ({
  K: FINE, box: [-4.4, 4.4, -7.4, 2.4, -4.4, 6.8], blend: 0.7, shell: 0.2, core: STONE[2],
  shapes: [ell('rock', [0, -0.4, 0], [2.3, 2.5, 2.4]), slab('rock', [s * 0.2, -3, 0], [1.6, 2.4, 3.2], 1.2, { hard: false }), path('rock', [[-s * 0.3, -1.6, 2.2], [-s * 0.9, -3.4, 4.2], [-s * 1.1, -4.6, 4.8]], 1.15, 0.9), path('claw', [[-s * 1.1, -4.4, 4.7], [-s * 1.5, -6, 5.5], [-s * 2.6, -7, 5.6]], 0.8, 0.18, H)],
  paint: paints({ claw: nail }, (q) => rock(q, 0.04, 12)),
});
/** Three fingers, and a hook on each. */
const claws = (s) => () => ({
  K: FINE, box: boxed(-s, [-1.9, 5, -9.4, 1.6, -5, 5]), blend: 0.6, shell: 0.2, core: STONE[2],
  shapes: ROW.flatMap((z, i) => {
    const n = i === 1 ? 1 : 0.9;
    return [path('rock', [[s * 0.2, 0.5, z * 0.92], [s * 0.5, -2 * n, z * 1.1], [-s * 0.3, -4.3 * n, z * 1.24]], 1.28, 1), ell('rock', [s * 0.4, -2 * n, z * 1.1], 1.36), path('claw', [[-s * 0.2, -4 * n, z * 1.24], [-s * 0.5, -6.2 * n, z * 1.32], [-s * 1.8, -8 * n, z * 1.38], [-s * 3.4, -8.9 * n, z * 1.38]], 0.92, 0.16, H)];
  }),
  paint: paints({ claw: nail }, (q) => rock(q, 0.04, 12)),
});
const THIGH = [[-13.4, 0, 0.3, 2.4, 2.8, 2.5], [-8.4, 0, 0.5, 3.6, 4.5, 3.6], [-3, 0, 0.3, 4.7, 5.6, 5], [0.8, 0, 0, 4.5, 5, 5], [3.6, 0, 0, 2.4, 2.8, 2.8]];
const SHIN = [[-12.4, 0, 0, 1.9, 2, 2.1], [-8.4, 0, -0.1, 2.3, 2.3, 2.9], [-3.6, 0, -0.2, 3.1, 3, 4], [0, 0, 0, 3, 3.1, 3.2], [2, 0, 0.1, 2.1, 2.3, 2.1]];
const thigh = (s) => () => limb(THIGH, [-6.4, 6.4, -14.8, 5.2, -7.4, 7.4], 13, [slab('rock', [s * 0.4, -4.6, 3], [3.2, 4.8, 2.6], 2, { hard: false }), ...crocket('rock', [s * 3.6, -5.4, -1.4], [s * 0.7, 0, -0.7], 0.75)]);
const shin = (s) => () => limb(SHIN, [-5, 5, -13.6, 4.4, -8.4, 5.4], 14, [ell('rock', [0, 0, 2.2], [2.5, 2.7, 1.7]), ...crocket('rock', [0, -2.6, -3.2], [0, 0, -1], 0.8), ...(s > 0 ? cramp([2, -6, 2.2], [2, -9.4, 1.8], [0.9, 0, 1.2]) : [])]);
/** It goes on its toes, as a cat does. */
const foot = () => () => ({
  K: FINE, box: [-4, 4, -10.8, 2.8, -5.2, 6.2], blend: 0.8, shell: 0.2, core: STONE[2],
  shapes: [ell('rock', [0, 0, -0.5], [2.2, 2.4, 2.5]), path('rock', [[0, 0, -0.4], [0, -5, 0.8], TOES], 2.1, 2.3), ell('rock', [TOES[0], TOES[1], TOES[2]], [3.1, 2, 2.3]), horn('claw', [0, -4.6, -1], [0, -0.3, -1], 4, 0.95, [0, -0.5, 0])],
  paint: paints({ claw: nail }, (q) => (q.y < TOES[1] - PAD + 0.3 ? 0 : rock(q, 0, 15))),
});
const toes = () => () => ({
  K: FINE, box: [-6.4, 6.4, -PAD - 0.1, 2.8, -2.4, 11.4], blend: 0.6, shell: 0.15, core: STONE[2],
  shapes: [ell('rock', [0, -0.1, 0], [2.9, 1.7, 2]), ...[-1, 0, 1].flatMap((i) => { const a = i * 0.42; const n = i ? 0.88 : 1; const p = (r, y) => [i * 1.5 + sin(a) * r * n, y, cos(a) * r * n]; return [path('rock', [p(0, 0), p(3.2, 0.9), p(6, -0.3)], 1.5, 1.25), path('claw', [p(5.7, 0.1), p(8.2, 0.3), p(10.6, -1.5)], 1, 0.2, H)]; })],
  paint: (q) => (q.d > 0 || q.y < -PAD ? 0 : q.tag === 'claw' ? nail(q) : rock(q, 0.02, 15)),
});
const TAILS = [[3.2, 2.4], [2.4, 1.9], [1.9, 1.5], [1.5, 0.9]];
const tail = (i) => () => {
  const [a, b] = TAILS[i];
  const long = TAIL[i];
  const last = i === TAIL.length - 1;
  return {
    K, box: [-5.4, 5.4, -long - (last ? 9.6 : 1.9), a + 0.8, -a - 3.6, a + 2], blend: 1, shell: 0.2, core: STONE[2],
    // It ends as the top of a gable does.
    shapes: [path('rock', [[0, 0, 0], [0, -long, 0]], a, b), hoop('ring', [0, -long * 0.5, 0], a * 0.9, 0.5, 'y'), ...(i < 3 ? crocket('rock', [0, -long * 0.45, -a * 0.8], [0, 0, -1], 0.5) : []),
      ...(last ? [ell('rock', [0, -long - 0.4, 0], [1.9, 1, 1.9]), path('rock', [[0, -long, 0], [0, -long - 4, 0], [0, -long - 9, 0]], 1.8, 0.24), ...both((s) => path('rock', [[s * 0.4, -long - 1, 0], [s * 3.4, -long - 3.2, 0], [s * 3.9, -long - 5.4, 0], [s * 2.8, -long - 6, 0]], 1.2, 0.6))] : [])],
    paint: paints({ ring: (q) => rock(q, 0.14, 16) }, (q) => rock(q, 0, 16)),
  };
};

/* ------------------------------------------------------------ who lives there ------------------------------------------------------------ */

/** A pigeon; it is not frightened. It stands on the origin. */
const bird = () => ({
  K: 2.4, box: [-2.7, 2.7, 0, 9, -6.4, 4.6], blend: 0.7, core: DOVE[2],
  shapes: [
    path('dove', [[0, 3.4, 1.4], [0, 3, -2.2]], 2.3, 1.5), path('neck', [[0, 4, 1.6], [0, 6.2, 2]], 1.6, 1.15), ell('dove', [0, 7, 2.3], [1.15, 1.15, 1.35]), path('beak', [[0, 6.8, 3.3], [0, 6.5, 4.4]], 0.45, 0.2, H), ell('cere', [0, 7.15, 3.5], [0.5, 0.4, 0.4], H),
    path('tail', [[0, 2.8, -2.6], [0, 2, -6]], 1.1, 1, { flat: 1.4 }), ...both((s) => path('leg', [[s * 0.8, 1.6, 0], [s * 0.8, 0.3, 0.2], [s * 0.8, 0.3, 1.3]], 0.34, 0.3, H)),
  ],
  paint: paints({ beak: () => 0x2c2a30, cere: () => 0xe8ecf0, leg: () => 0xc45a58, tail: (q) => (q.z < -4.9 ? DOVE[0] : toneAt(DOVE, lit(q, 0.02))), neck: (q) => (q.y > 4.4 ? [0x1e5a4c, 0x2c7a62, 0x5a3a78, 0x7a5098][floor(clamp01(lit(q) + 0.3 * (vnoise(q.x * 1.4, q.y * 1.4, q.z, 1430) - 0.5)) * 3.99)] : toneAt(DOVE, lit(q, 0.02))) },
    (q) => (q.d > 0 ? 0 : q.y > 6.4 && abs(q.x) > 0.7 && hypot(q.y - 7.3, q.z - 2.6) < 0.46 ? 0xf08a28 : q.z < -2.2 && q.ny > 0.2 ? DOVE[5] : toneAt(DOVE, lit(q, 0.02)))),
});
/** Its wing, out flat to its right. */
const birdWing = (s) => () => ({
  K: 2.4, box: boxed(s, [-0.4, 8.4, -0.5, 0.5, -4.4, 2.2]), core: DOVE[2],
  shapes: [{ tag: 'w', hard: true, d: (x, y, z) => { const u = x * s; const back = -3.9 + 0.05 * u * u * 0.9 + 0.3 * wave(u, 1.4); return max(-u - 0.2, u - 8.2, z - 1.7 + 0.028 * u * u, back - z, abs(y) - 0.3); } }],
  paint: (q) => { if (q.d > 0) return 0; const u = abs(q.x); return u > 5.4 ? DOVE[q.z > 0 ? 1 : 0] : abs(q.z + 1.2) < 0.36 || abs(q.z + 2.8) < 0.36 ? DOVE[0] : DOVE[q.ny > 0 ? 4 : 5]; },
});
/** What comes out by the gutter. */
const drop = () => ({ K: 2.4, box: [-0.9, 0.9, -0.9, 0.9, -1.7, 1.2], core: WATER[1], shapes: [ell('w', [0, 0, -0.2], [0.7, 0.7, 1.3], H)], paint: (q) => (q.d > 0 ? 0 : WATER[q.ny > 0.4 ? 2 : q.ny < -0.3 ? 0 : 1] | GLOW) });

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, hips, head, jaw, tongue, lids, pupils, egg, bell, clapper, slate, bird, drop };
const SIDES = { arm, fore, hand, claws, thigh, shin, foot, toes, ear, birdWing, wingArm, wingFore };
let form = null;
export function noctharyxForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  TAIL.forEach((_, i) => list.push([`tail${i}`, () => carveForm(tail(i)())]));
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  for (const s of [1, -1]) WING.fingers.forEach((_, i) => list.push([`finger${i}${s > 0 ? 'R' : 'L'}`, () => carveForm(wingFinger(s, i)())]));
  return (form = joinForms([], NOCT_U, list));
}

/* ------------------------------------------------------------ what the tower lets go of ------------------------------------------------------------ */

const mortar = (q) => toneAt([0x57503f, 0x7f7662, 0xa79d86], lit(q, 0.1));
const block = (box, shapes, extra = {}) => () => carveForm({ K: 1.25, box, blend: 0.8, shell: 0.2, core: STONE[2], shapes, paint: paints({ mortar, ...extra }, (q) => rock(q, 0, 20)) });
const cusp = (n, R, r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2 + PI / 2; return ell('', [cos(a) * R, sin(a) * R, 0], [r, r, 9]); });
/** Seven, each different: a dressed block; a capital; a pinnacle; a quatrefoil out of a window; the boss of a vault; a voussoir; and one like itself, that never woke. They are about the origin, and thirty units across. */
const TOWER = {
  ashlar: block([-13, 13, -10, 10, -11, 11], [slab('rock', [0, 0, 0], [12, 8.4, 9.4], 0.9, { hard: false }), slab('mortar', [0, 8.8, 0], [11, 0.9, 8.6], 0.4), slab('rock', [-13, 7, 8], [5, 4, 4], 2, { hard: false })]),
  capital: block([-13.4, 13.4, -12, 12, -13.4, 13.4], [lathe('rock', [0, 11, 0], [[0, 11.6], [3, 11.6], [4, 10.4], [10, 8.4], [14, 7], [22, 7]], 'y'), hoop('ring', [0, -2.6, 0], 7.4, 1.2, 'y'), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * PI * 2; return crocket('rock', [sin(a) * 8, 0.6, cos(a) * 8], [sin(a), 0, cos(a)], 1.1); }).flat()], { ring: (q) => rock(q, 0.14, 20) }),
  pinnacle: block([-7, 7, -18, 17, -7, 7], [slab('rock', [0, -11, 0], [5.4, 5.8, 5.4], 0.6, { hard: false }), slab('mortar', [0, -16.7, 0], [4.7, 0.8, 4.7], 0.4), path('rock', [[0, -8, 0], [0, 15, 0]], 5.6, 0.8), ell('rock', [0, 14, 0], 2.4), ...[0, 1, 2].flatMap((j) => [0, 1, 2, 3].flatMap((i) => { const a = i * PI / 2 + PI / 4; const r = 4.6 - j * 1.2; return crocket('rock', [sin(a) * r, -5 + j * 6, cos(a) * r], [sin(a), 0, cos(a)], 0.7 - j * 0.1); }))]),
  foil: block([-14, 14, -14, 14, -4, 4], [less(lathe('rock', [0, 0, -3], [[0, 13], [1.4, 13.6], [4.6, 13.6], [6, 13]], 'z', { hard: false }), ...cusp(4, 5.2, 4.8), slab('', [11, 9, 0], [6, 5, 9], 0.4)), slab('glass', [-5, 0.4, 0], [4, 4, 0.4], 0.2)], { glass: (q) => (abs(q.y - 0.4) < 0.34 || abs(q.x + 5) < 0.34 ? LEAD[1] : PANES[q.y > 0.4 ? (q.x > -5 ? 0 : 1) : (q.x > -5 ? 2 : 0)]) }),
  boss: block([-12, 12, -10, 10, -12, 12], [ell('rock', [0, 0, 0], [9, 7.6, 9]), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * PI * 2; return ell('petal', [sin(a) * 6.4, -4.6, cos(a) * 6.4], [4.6, 3, 4.6]); }), ell('eye', [0, -7.4, 0], [3, 2, 3]), ...[0, 1].map((i) => path('rock', [[i ? 0 : -11.4, 3, i ? -11.4 : 0], [i ? 0 : 11.4, 3, i ? 11.4 : 0]], 2.8, 2.8))], { petal: (q) => rock(q, 0.12, 20), eye: (q) => toneAt(BRONZE, lit(q, 0.2)) }),
  voussoir: block([-13, 13, -10, 10, -9, 9], [{ tag: 'rock', hard: false, d: (x, y, z) => { const r = hypot(x, y + 26); return max(abs(r - 27) - 6.4, abs(atan2(x, y + 26)) * 27 - 11.4, abs(z) - 7.4 + (r > 29 ? 0 : 1.4)); } }, { tag: 'mortar', hard: true, d: (x, y, z) => { const r = hypot(x, y + 26); return max(abs(r - 27) - 5.6, abs(atan2(x, y + 26) * 27 - 11.9) - 0.7, abs(z) - 5.4); } }]),
  brother: block([-12, 12, -10, 12, -12, 12], [ell('rock', [0, 0, 0], [8.4, 7.6, 7.6]), slab('rock', [0, -2, 7.4], [4.4, 2.6, 4], 1.8, { hard: false }), slab('rock', [0, -1, -8], [7, 6.6, 3], 1, { hard: false }), ...both((s) => [path('rock', [[s * 1.4, 3, 7.2], [s * 6.4, 5, 5]], 1.7, 1.3), path('rock', [[s * 5, 6, 0], [s * 8.4, 10, -2], [s * 9, 10.4, -6]], 2.2, 0.8), ell('shut', [s * 3.4, 1.4, 6.6], [1.9, 0.9, 1.2])]), path('mouth', [[-3.4, -3.6, 10.4], [0, -4.2, 11.4], [3.4, -3.6, 10.4]], 0.8, 0.8, H)], { shut: cutIn, mouth: () => CRUST[0] }),
};
export const TUMBLED = Object.keys(TOWER);
let tower = null;
export const towerForm = () => (tower ||= joinForms([], NOCT_U, Object.entries(TOWER)));
