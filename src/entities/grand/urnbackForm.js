import { carveForm, clamp01, ell, hoop, joinForms, lathe, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, lit, stud, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRICK, COPPER, GREEN, STONE, bricks, copper, stone, wave } from './viperPaint.js';

/**
 * Old Urnback, the Cistern Tortoise, carved in pieces: a tortoise so old that they built on him. There is a brick well-house on the top of his shell with
 * water in it, seven great urns are mortared in round that, a copper main runs down his side to a stopcock, and a spout stands out over his head. What
 * is not brick or tile on him is moss.
 *
 * One unit is URNBACK_U metres; +z is the way he faces. All these are where a thing is when he stands.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const URNBACK_U = 0.05;
const H = { hard: true };
export const URNS = 7;
/** Where the `i`th urn sits: none is in front, where the spout is. */
const urnAt = (i) => { const a = ((i + 0.5) / URNS) * TAU; return [13.6 * sin(a), 25.4 - 1.2 * abs(cos(a)), 14.6 * cos(a) - 1]; };
export const URNBACK = {
  body: [0, 14, 0], neck: [0, 13, 18], links: 8, head: [0, 20, 31], jaw: [0, -0.9, 2.6], lid: [3.6, 3.5, 5.5],
  spout: [0, 36, 8.4], mouth: [0, 2.2, 15], pool: [0, 39, -1], pail: [0, 46, -1], valve: [-21.6, 17.6, -5], urns: Array.from({ length: URNS }, (_, i) => urnAt(i)),
  legs: [
    { id: 'fore', hip: [16.4, 16.4, 10], knee: [16.4, 10.4, 15], foot: [16.4, 3.2, 11.6], bend: 1 },
    { id: 'hind', hip: [15.6, 16.4, -11.6], knee: [15.6, 10.4, -7], foot: [15.6, 3.2, -11.4], bend: 1 },
  ],
  tail: [0, 11.4, -21.6], under: 7.6,
};
const V = URNBACK;
const K = 1.32;

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const HIDE = [0x1a1710, 0x36301f, 0x5a5136, 0x7e7350, 0xa2966c, 0xc8bc90];
const HORN = [0x1a120a, 0x38260f, 0x5c421c, 0x84642e, 0xac8a48, 0xd0b474];
const WOOD = [0x20140c, 0x3e2818, 0x604228, 0x84603a, 0xa8845a];
const MOSS = [0x16240e, 0x2a4218, 0x456626, 0x6a8e38, 0x98b654];
const POT = [0x3a1a10, 0x6a321e, 0x964c2e, 0xb86c44, 0xd49066];
const GLAZE = [0x0c3038, 0x18525a, 0x2a7a80, 0x52a6a4, 0x96d4c8];
export const WATER = [0x1c7a86, 0x2ab0b8, 0x7ae0dc].map((c) => c | GLOW);
/** Skin that has been too big for him these two hundred years: folds across it at `v`, and scales as coarse as gravel. */
const hide = (q, v, more = 0) => {
  if (wave(v + 0.5 * vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 601), 2.1) < 0.16) return HIDE[1];
  const n = vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 607);
  return toneAt(HIDE, lit(q, more + (n > 0.62 ? 0.14 : 0), { base: 0.46, top: 0.32, front: 0.06, fold: 0.4, mottle: 0.16, size: 2.2 }));
};
const mossy = (q, more = 0) => toneAt(MOSS, lit(q, more + 0.24 * (vnoise(q.x * 1.6, q.y * 1.6, q.z * 1.6, 613) - 0.5)));
/** Whether moss has got hold here: where it is wet, and where it lies level. */
const damp = (q, over) => q.ny > 0.1 && vnoise(q.x * 0.24, q.y * 0.24, q.z * 0.24, 617) + 0.12 * q.ny > over;

/* ------------------------------------------------------------ his shell ------------------------------------------------------------ */

const DOME = ell('dome', [0, 13, 0], [21, 16, 24], H);
/** The plates of it, three rows of them: [how far in from the edge of one, which it is]. */
function plate(x, y, z) {
  const a = atan2(x / 21, z / 24) / TAU + 0.5;
  const [n, low, high, k] = y < 15.6 ? [22, 11, 15.6, 0] : y < 23.4 ? [10, 15.6, 23.4, 1] : [6, 23.4, 30, 2];
  const u = a * n + (k & 1) * 0.5;
  const round = (TAU * 22 * max(0.1, 1 - ((y - 13) / 16.4) ** 2) ** 0.5) / n;
  return [min((0.5 - abs(u - floor(u) - 0.5)) * round, y - low, high - y), floor(u) + k * 40];
}
const DRUM = [0, 28, -1];
const ring = (x, z) => hypot(x - DRUM[0], z - DRUM[2]);
const shell = () => ({
  K, box: [-27, 27, 5, 54, -29, 29], blend: 0.6, core: HORN[0], pivot: V.body,
  shapes: [
    { tag: 'dome', hard: true, d(x, y, z) { const [e] = plate(x, y, z); return max(DOME.d(x, y, z) + 0.9 - 1.1 * clamp01(e / 1.6), 11 - y, 5.4 - hypot(x, (y - 12) * 1.3, z > 0 ? (z - 27) * 0.8 : 99)) * 0.86; } },
    // The rim of it, turned up all round like a gutter, notched, and higher over his head and tail.
    { tag: 'rim', hard: true, d(x, y, z) {
      const a = atan2(x / 21, z / 24);
      const r = hypot(x / 21, z / 24);
      const lift = 1.6 * max(0, cos(a)) ** 6 + 1.2 * max(0, -cos(a)) ** 6;
      const notch = 0.05 * max(0, 1 - wave(a / TAU + 0.5, 1 / 22) * 3);
      return max(abs(y - 11.8 - lift - 5.6 * max(0, r - 1)) - 1.5 + 2.4 * max(0, r - 1), (r - 1.13 + notch) * 20, (0.8 - r) * 20) * 0.8;
    } },
    // What he lies on.
    { tag: 'under', hard: true, d: (x, y, z) => max(abs(y - 10) - 2.4 + 0.004 * (x * x + z * z), (hypot(x / 16.5, z / 22) - 1) * 16) * 0.8 },
    // The well-house.
    { tag: 'drum', hard: true, d(x, y, z) { const r = ring(x, z); return max(abs(r - 7.9) - 1.5, 22 - y, y - 40.4); } },
    { tag: 'kerb', hard: true, d(x, y, z) { const r = ring(x, z); const a = atan2(x, z + 1); return max(abs(r - 8) - 2.3 + 0.4 * max(0, 1 - wave(a, TAU / 12) * 5), abs(y - 41) - 0.9 + 0.7 * vnoise(x * 0.4, 3, z * 0.4, 619)) * 0.9; } },
    // What the bucket is wound up on, with a bit of a roof to that.
    pair(slab('post', [8.4, 46, -1], [0.95, 5, 0.95], 0.2)), path('axle', [[-8.6, 46, -1], [8.6, 46, -1]], 0.95, 0.95, H), path('axle', [[8, 46, -1], [11.4, 46, -1], [11.4, 43.4, -1]], 0.5, 0.5, H), hoop('coil', [0, 46, -1], 1.2, 0.7, 'x', { hard: true, h: 2.4 }),
    { tag: 'roof', hard: true, d: (x, y, z) => max(abs(y - 53 + 0.62 * abs(z + 1) - 0.3 * abs(sin(x * 0.8))) - 0.6 - 0.3 * (1 - wave(z + 1, 2.6)), abs(x) - 11.4, abs(z + 1) - 7.6) * 0.8 },
    { tag: 'foot', hard: true, d: (x, y, z) => max(abs(ring(x, z) - 9.6) - 1.1, abs(y - 28.4) - 0.7) },
    // Seven sockets for as many urns.
    ...V.urns.map(([x, y, z]) => ({ tag: 'socket', hard: true, at: [x, z], d: (a, b, c) => max(abs(hypot(a - x, c - z) - 4) - 1.05, abs(b - y + 1) - 3.6 + 0.4 * vnoise(a, 1, c, 631)) })),
    // The main, down his right side and into the rim, with a stopcock.
    path('pipe', [[-7, 34, -4], [-12, 34.4, -5], [-17.6, 28, -5], [-20.6, 21, -5], [-22.4, 14.6, -5], [-20.4, 13, -12], [-12, 13.6, -21]], 1.15, 1.15, H),
    ...[[-14.8, 32, -5], [-19.4, 24.4, -5], [-17.8, 13.2, -15.6]].map((c) => ell('joint', c, [1.8, 1.7, 1.7], H)), path('stem', [[-21.6, 17.6, -5], [-24.4, 18.8, -5]], 0.6, 0.6, H),
    // Somebody had to go up and see to it: steps.
    ...[0, 1, 2, 3, 4].map((i) => slab('step', [23 - i * 2.6 - 0.12 * i * i, 15.4 + i * 3.1, -1], [2.1, 0.8, 2.5], 0.2)),
    // And tiles where he was cracked once.
    ...[-1, 0, 1].flatMap((i) => [0, 1].map((j) => slab('tile', [6.4 + i * 3.3 + j * 1.6, 23.6 - j * 3.4 - 0.5 * abs(i), 17.2 + j * 2.4 - (i + 1) * 0.9], [1.55, 1.6, 0.7], 0.2, { rot: [-0.86 + j * 0.2, 0.3 + 0.12 * i, 0] }))),
    // Weed from under the rim.
    ...Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU + 0.31; const [x, z] = [22.4 * sin(a), 25.6 * cos(a)]; const l = 2.6 + 3.4 * vnoise(i * 3.7, 0, 0, 641); return path('weed', [[x, 11.4, z], [x * 1.01, 11 - l, z * 1.01]], 0.85, 0.3, H); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'weed') return mossy(q, 0.08);
    if (tag === 'pipe' || tag === 'joint' || tag === 'stem') return vnoise(x * 0.4, y * 0.4, z * 0.4, 643) > 0.6 ? toneAt(GREEN, lit(q)) : copper(q, tag === 'joint' ? 0.14 : 0.02);
    if (tag === 'tile') return (floor(x * 0.6 + y) & 1) ? toneAt(GLAZE, lit(q, 0.06)) : toneAt(POT, lit(q));
    if (tag === 'step') return damp(q, 0.7) ? mossy(q) : stone(q, 0.02);
    if (tag === 'kerb') return wave(atan2(x, z + 1), TAU / 12) < 0.05 ? STONE[0] : damp(q, 0.66) ? mossy(q) : stone(q, 0.06);
    if (tag === 'post' || tag === 'axle') return toneAt(WOOD, lit(q, 0.2 * (vnoise(x * 1.6, y * 0.2 + x * 0.3, z * 1.6, 645) - 0.5)));
    if (tag === 'coil') return wave(x, 0.9) < 0.3 ? WOOD[0] : 0x9c8c68;
    if (tag === 'roof') {
      if (damp(q, 0.74)) return mossy(q);
      if (wave(z + 1, 2.6) < 0.16) return POT[0];
      const k = floor((x + 20) / 1.95 + 0.5) * 7 + floor((z + 20) / 2.6) * 3;
      return vnoise(k * 1.7, 0, 0, 649) > 0.6 ? toneAt(GLAZE, lit(q, 0.02)) : toneAt(POT, lit(q, 0.3 * (vnoise(k * 2.3, 1, 0, 651) - 0.5)));
    }
    if (tag === 'foot') return stone(q, -0.02);
    if (tag === 'drum') {
      const r = ring(x, z);
      if (r < 7.4) return y < 39 ? GLAZE[1] : toneAt(BRICK, lit(q, -0.2));
      const u = atan2(x, z + 1) * 9.4;
      // Blind arches all round it, tiled; and a wet streak from the kerb down.
      const [g, v] = [abs(wave(atan2(x, z + 1) + TAU / 32, TAU / 8) * (TAU / 16) * 9.4), y - 35.4];
      const arch = hypot(g, max(0, v - 1.2));
      if (v > -1 && arch < 1.7) return arch > 1.2 ? STONE[4] : (floor(x + y) & 1 ? GLAZE[2] : GLAZE[0]);
      if (vnoise(u * 0.4, y * 0.1, 0, 647) > 0.68) return toneAt(MOSS, lit(q, -0.1));
      return bricks(q, u, y, 0, { w: 3, h: 1.36, mortar: 0.34 });
    }
    if (tag === 'socket') { const [sx, sz] = q.shape.at; return damp(q, 0.62) ? mossy(q, -0.04) : bricks(q, atan2(x - sx, z - sz) * 5, y, 0.02, { w: 2.6, h: 1.3, mortar: 0.34 }); }
    if (tag === 'under') return wave(x, 11) < 0.05 || wave(z + 3, 9) < 0.06 ? HORN[0] : toneAt(HORN, lit(q, 0.06));
    if (tag === 'rim') {
      if (wave(a, TAU / 22) < 0.07) return HORN[0];
      if (damp(q, 0.6)) return mossy(q);
      return vnoise(a * 9, y * 0.3, 0, 653) > 0.66 ? HORN[4] : toneAt(HORN, lit(q, 0.04));
    }
    const [e, n] = plate(x, y, z);
    if (e < 0.42) return HORN[0];
    if (damp(q, 0.56)) return mossy(q, -0.02);
    // A ring for every dry year, and no two plates the same brown.
    return toneAt(HORN, lit(q, 0.1 * (wave(e, 1.5) - 0.5) + 0.26 * (vnoise(n * 7.3, 0, 0, 659) - 0.5) + (e > 3.4 ? 0.14 : 0), { base: 0.46, top: 0.26, front: 0.04, mottle: 0.12 }));
  },
});
/** The water in it, which is all there is in the Cistern now. */
const pool = () => ({
  K: 1.2, box: [-7.4, 7.4, -1.4, 1.4, -7.4, 7.4], core: 0x1c7a86,
  shapes: [{ tag: 'water', hard: true, d: (x, y, z) => max(hypot(x, z) - 6.8, abs(y) - 0.7 + 0.16 * sin(x * 1.1 + z * 0.7)) }],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.z) > 5.9 || vnoise(q.x * 0.5, 0, q.z * 0.5, 661) > 0.7 ? WATER[2] : vnoise(q.x * 0.3, 4, q.z * 0.3, 661) > 0.5 ? WATER[1] : WATER[0]),
});
/** One of the seven, from the shoulder of it down. */
const urn = () => ({
  K: 1.7, box: [-5.6, 5.6, -5, 9.8, -5.6, 5.6], blend: 0.3, core: POT[0],
  shapes: [
    lathe('urn', [0, 8.8, 0], [[0, 2.9], [0.6, 3], [1.3, 2.1], [2.6, 2.2], [4.6, 4], [7, 4.5], [9.8, 3.6], [12.8, 1.9]], 'y', { wall: 0.7 }), hoop('band', [0, 4, 0], 4.05, 0.5, 'y', { hard: true, h: 1 }), hoop('lip', [0, 8.6, 0], 2.6, 0.55, 'y', H),
    pair(path('ear', [[2, 7.2, 0], [4, 7.4, 0], [4.4, 5.6, 0], [3.7, 4.2, 0]], 0.62, 0.62, H)), { tag: 'water', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.9, abs(y - 7) - 0.4) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'water') return WATER[1];
    const a = atan2(x, z);
    if (tag === 'band') return wave(a, TAU / 14) < 0.4 ? GLAZE[3] : GLAZE[1];
    if (tag === 'lip' || tag === 'ear') return toneAt(POT, lit(q, 0.12));
    if (q.nx * x + q.nz * z < 0 && y > 5) return POT[0];
    // Snakes round the belly of it, in glaze; and the salt that has come through.
    if (abs(y - 1.4 - 0.8 * sin(a * 6)) < 0.42) return toneAt(GLAZE, lit(q, 0.1));
    if (y < -0.6 + vnoise(a * 3, 0, 0, 673) * 2) return toneAt(STONE, lit(q, -0.04));
    return toneAt(POT, lit(q, 0.1 * (vnoise(x * 0.8, y * 0.8, z * 0.8, 677) - 0.5)));
  },
});
/** From the well-house out over his head: a copper snake with its mouth open, for the water to come out of. */
const spout = () => ({
  K: 1.7, box: [-4.6, 4.6, -3.4, 7.4, -3, 18], blend: 0.5, core: COPPER[1],
  shapes: [
    path('pipe', [[0, -0.6, -1.6], [0, 1.8, 3], [0, 3.4, 7], [0, 2.8, 11]], 1.7, 1.5, H), hoop('collar', [0, 0.2, 0.4], 1.9, 0.7, 'z', H), hoop('collar', [0, 3.5, 7.4], 1.7, 0.55, 'z', H),
    cut(loft('snake', 'z', [[9.4, 0, 2.8, 1.8, 1.7, 1.5], [12, 0, 2.7, 2.7, 2, 1.8], [14.2, 0, 2.6, 2.5, 1.6, 1.8], [16.6, 0, 2.4, 1.6, 1, 1.3]], H), (x, y, z) => -(max(abs(y - 2.1) - 0.32 * (z - 11), abs(x) - 2, 11.4 - z))),
    path('mane', [[0, 5, 7.6], [0, 5.6, 10], [0, 4.9, 12.6]], 0.6, 0.4, H), { tag: 'throat', hard: true, d: (x, y, z) => max(hypot(x, y - 2.2) - 1, abs(z - 11.4) - 0.6) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'throat') return WATER[1];
    if (tag === 'snake' && hypot(abs(x) - 2, y - 3.6, z - 13) < 0.8) return 0xe8b040 | GLOW;
    if (vnoise(x * 0.6, y * 0.6, z * 0.6, 683) > 0.58 || (tag === 'snake' && y < 1.6)) return toneAt(GREEN, lit(q, 0.02));
    return copper(q, tag === 'collar' || tag === 'mane' ? 0.18 : tag === 'snake' && wave(z, 1.3) < 0.24 ? -0.24 : 0.02);
  },
});
const valve = () => ({
  K: 2, box: [-4, 1.6, -4, 4, -4, 4], blend: 0.2, core: COPPER[1],
  shapes: [hoop('wheel', [-2.4, 0, 0], 2.7, 0.55, 'x', H), ...[0, 1, 2].map((i) => { const a = (i / 3) * PI; return path('spoke', [[-2.4, 2.6 * cos(a), 2.6 * sin(a)], [-2.4, -2.6 * cos(a), -2.6 * sin(a)]], 0.4, 0.4, H); }), ell('hub', [-2.6, 0, 0], [0.9, 0.9, 0.9], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hub' ? COPPER[5] : copper(q, 0.14)),
});

/* ------------------------------------------------------------ what comes out of it ------------------------------------------------------------ */

/** One fold of his neck; there are eight, one behind another, and they are drawn out like a telescope. */
const fold = () => ({
  K: 1.5, box: [-6, 6, -6, 6, -3, 3], blend: 0.6, core: HIDE[1],
  shapes: [worked(ell('skin', [0, 0, 0], [4.5, 4.7, 2.5]), (x, y) => 0.3 * sin(atan2(x, y) * 9)), ell('skin', [0, -4, 0], [1.7, 1.5, 1.7])],
  paint: (q) => (q.d > 0 ? 0 : abs(q.z) > 1.7 ? HIDE[1] : hide(q, atan2(q.x, q.y) * 4, q.y < -3 ? 0.12 : 0)),
});
const head = () => ({
  K: 2, box: [-7, 7, -5, 7.4, -4.4, 13.6], blend: 0.9, core: HIDE[1],
  shapes: [
    loft('skin', 'z', [[-3.4, 0, 0, 3.6, 3.4, 3.2], [0, 0, 0.4, 4.7, 4, 3], [4, 0, 0.7, 4.7, 3.8, 1.7], [7, 0, 0.3, 3.7, 3.1, 1.2], [9, 0, 0, 2.6, 2.2, 1.1]]),
    // His beak, which he has never had cause to blunt.
    loft('beak', 'z', [[6.4, 0, -0.2, 4, 2, 1.3], [9, 0, -0.2, 3.1, 1.9, 1.5], [11, 0, -0.6, 1.8, 1.5, 1.8], [12.3, 0, -1.5, 0.8, 0.9, 1.7]], H),
    pair(path('brow', [[2.2, 3.7, 8], [4.3, 3.9, 5.8], [4.9, 3.4, 2.2]], 0.95, 0.8)), pair(ell('skin', [4, 0.6, 0.6], [1.6, 2, 2.6])), ell('crown', [0, 4.2, 1.6], [2.8, 0.9, 3.4]),
    pair(ell('eye', [3.7, 2.2, 5.6], [1.35, 1.4, 1.6], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') { const r = hypot(y - 2.1, z - 6); return hypot((z - 6) * 1.8, (y - 2.1) * 0.8) < 0.56 ? 0x140c06 : r < 1.3 ? 0xe8a830 | GLOW : 0x2a1c0c; }
    if (tag === 'beak') {
      if (hypot(abs(x) - 1, y - 0.7, z - 10.8) < 0.5) return HORN[0];
      if (y < -1.4) return HORN[5];
      return toneAt(HORN, lit(q, 0.12 + 0.16 * (vnoise(x * 2, y * 0.6, z * 0.6, 691) - 0.5)));
    }
    if (tag === 'brow') return hide(q, z * 1.4, 0.1);
    // Plates on the crown of him, and lichen on those.
    if (y > 3.2 && abs(x) < 3.4) { const v = min(wave(x + 1.6, 3.2), wave(z, 2.8)); return v < 0.12 ? HIDE[0] : vnoise(x * 0.5, 0, z * 0.5, 701) > 0.6 ? mossy(q, 0.06) : toneAt(HIDE, lit(q, 0.14)); }
    if (abs(x) > 3.6 && hypot(y - 0.7, z - 0.2) < 1.5) return hypot(y - 0.7, z - 0.2) < 1 ? HIDE[2] : HIDE[0];
    return hide(q, z + y * 0.6, 0.04);
  },
});
const jaw = () => ({
  K: 2, box: [-5, 5, -8.4, 2, -3, 10], blend: 0.6, core: HIDE[0],
  shapes: [
    loft('skin', 'z', [[-2, 0, -0.4, 3.6, 0.8, 1.8], [2, 0, -0.4, 3.7, 0.6, 1.7], [4.6, 0, -0.3, 3, 0.6, 1.4]]), loft('beak', 'z', [[3.6, 0, -0.3, 3.1, 0.8, 1.4], [6.4, 0, -0.2, 2.2, 0.8, 1.3], [8, 0, 0, 1.1, 0.7, 1]], H),
    { tag: 'mouth', hard: true, d: (x, y, z) => max(hypot(x / 2.6, (z - 2) / 5) * 2.6 - 2.4, abs(y - 0.1) - 0.36) },
    // Two hundred years of beard, all moss.
    ...[[-2, 0.6, 2], [-0.7, 3, 3.2], [0.7, 3.4, 3.8], [2, 1, 2.4], [0, 0.4, 2.8], [-1.5, 4.6, 2], [1.6, 4.6, 1.8]].map(([x, z, l]) => path('beard', [[x, -1.6, z], [x * 1.1, -2 - l * 0.6, z + 0.2], [x * 0.9, -2 - l, z - 0.3]], 0.72, 0.25)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'beard' ? mossy(q, 0.06) : q.tag === 'mouth' ? (abs(q.x) < 1.2 && q.z > 0 ? 0xa8584e : 0x5a2622) : q.tag === 'beak' ? (q.y > 0.2 ? HORN[5] : toneAt(HORN, lit(q, 0.08))) : hide(q, q.z)),
});
/** What the water used to be fetched up in. */
const pail = () => ({
  K: 2, box: [-3, 3, -6.6, 0.6, -3, 3], blend: 0.2, core: WOOD[0],
  shapes: [path('cord', [[0, 0, 0], [0, -2.2, 0]], 0.3, 0.3, H), path('bail', [[-2, -3, 0], [0, -2, 0], [2, -3, 0]], 0.3, 0.3, H), lathe('pail', [0, 0, 0], [[2.8, 2.4], [6.2, 1.8]], 'y', { wall: 0.5 }), hoop('band', [0, -4.2, 0], 2.1, 0.42, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cord' ? 0x9c8c68 : q.tag === 'pail' ? (wave(atan2(q.x, q.z), TAU / 9) < 0.16 ? WOOD[0] : toneAt(WOOD, lit(q))) : copper(q)),
});
/** An eyelid: it is shut when it is let down. */
const lid = () => ({
  K: 2.6, box: [-2.4, 2.4, -3, 0.8, -2, 2.4], core: HIDE[1],
  shapes: [{ ...ell('lid', [-0.2, -1.1, 0.1], [1.6, 1.6, 1.85], H) }],
  paint: (q) => (q.d > 0 ? 0 : wave(q.y, 0.9) < 0.3 ? HIDE[2] : HIDE[4]),
});
const span = (a, b) => b.map((v, i) => v - a[i]);
/** His legs are pillars: they do for holding up a house. */
const thigh = (k, s) => () => {
  const [x, y, z] = span(V.legs[k].hip, V.legs[k].knee);
  return {
    K: 1.3, box: [-11, 11, -12, 6, -8, 8], blend: 1.4, core: HIDE[1],
    shapes: [path('skin', [[-s * 4, 0.6, 0], [s * 0.6, y * 0.5, z * 0.6], [s * x, y, z]], 5, 4.9), ell('skin', [s * x, y, z], [4.8, 4.6, 5])],
    paint: (q) => (q.d > 0 ? 0 : hide(q, q.y + 0.3 * q.x * s)),
  };
};
const shank = (k, s) => () => {
  const [x, y, z] = span(V.legs[k].knee, V.legs[k].foot);
  return {
    K: 1.4, box: [-7, 7, -11, 5, -8, 8], blend: 1, core: HIDE[1],
    shapes: [
      worked(path('skin', [[0, 0.6, 0], [s * x * 0.5, y * 0.5, z * 0.5], [s * x, y, z]], 4.7, 4.3), (a, b, c) => 0.3 * sin(b * 2.6 + atan2(a, c))),
      // Scales like roof-slates down the front of it.
      ...[[-1.8, -1.6], [1.7, -2.2], [0, -4.4], [-2.4, -5], [2.4, -5.6]].map(([a, b]) => { const u = (b / y); return ell('scute', [s * x * u + a, b, z * u + 4.1 - 0.12 * a * a], [1.3, 1.5, 0.9], H); }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'scute' ? toneAt(HORN, lit(q, 0.08)) : hide(q, q.y + 0.2 * q.x)),
  };
};
const foot = (k, s) => () => ({
  K: 1.6, box: [-7, 7, -3.4, 4, -6.4, 7.4], blend: 0.8, core: HIDE[1],
  shapes: [
    cut(ell('skin', [0, -0.6, 0.2], [5.3, 4, 5.2]), (x, y) => -3.1 - y),
    ...[-2, -1, 0, 1, 2].map((i) => cut(ell('nail', [4.5 * sin(i * 0.42 + s * 0.12), -2, 0.4 + 4.9 * cos(i * 0.42 + s * 0.12)], [1.15, 1.6, 1.4], H), (x, y) => -3.15 - y)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'nail' ? (q.y < -2.4 ? HORN[5] : toneAt(HORN, lit(q, 0.14))) : q.y < -2.5 ? HIDE[1] : stud(atan2(q.x, q.z) * 5, q.y, 1.9, 0.6) < 1 ? HIDE[4] : hide(q, q.y, -0.02)),
});
const tail = () => ({
  K: 1.6, box: [-3.4, 3.4, -6.4, 3, -9.4, 2.4], blend: 0.6, core: HIDE[1],
  shapes: [path('skin', [[0, 0, 0], [0, -1.4, -4], [0.3, -3.6, -7.4]], 2.4, 0.8), ell('nail', [0.3, -4, -7.8], [0.7, 0.8, 1.1], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'nail' ? HORN[4] : hide(q, q.z)),
});

let form = null;
export function urnbackForm() {
  if (form) return form;
  const list = Object.entries({ shell, pool, urn, spout, valve, pail, fold, head, jaw, lid, tail }).map(([k, f]) => [k, () => carveForm(f())]);
  V.legs.forEach(({ id }, k) => [1, -1].forEach((s) => Object.entries({ thigh, shank, foot }).forEach(([n, f]) => list.push([`${id}${n}${s > 0 ? 'L' : 'R'}`, () => carveForm(f(k, s)())]))));
  return (form = joinForms([], URNBACK_U, list));
}
