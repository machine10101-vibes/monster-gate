import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, fist, lit, palm, skull, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Lady Evaine, the Drowned Bride, carved in pieces over the kit's man. The lake gave her back and did not let go of her: she hangs in the air
 * as she hung in the water, with her hair standing up round her and the veil out behind it, over the floor by the height of a hand, and what
 * keeps her there is the anchor of the wedding barge, on a chain, on her ankle. White lace over grey silk; pearls where her eyes were; the
 * orange-blossom in her hair is coral now. She has the candlestick off the altar in one hand and the flowers in the other, and there is
 * something blue in the flowers. One unit is EVAINE_U metres; +z is the way she faces.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, round, sin, sqrt } = Math;
const TAU = PI * 2;
export const EVAINE_U = 0.036;
/** `hip` is how high she hangs: her feet do not come down to the floor. */
export const EVAINE_BONES = { hip: 35, waist: 1.4, neck: [0, 14.2, -0.2], shoulder: [5.3, 11.6, -0.2], arm: 9.2, grip: 9.8, wrist: 9.8, leg: [2.3, 0, 0], thigh: 13.2, shin: 12.4, sole: 2.8 };
const H = { hard: true };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SKIN = [0x2e4654, 0x4e6c7a, 0x7a98a2, 0xa8c0c4, 0xcfdedc, 0xeaf4f0];
const LACE = [0x344c58, 0x567280, 0x829ca6, 0xaec4c8, 0xd6e4e4, 0xf6fbf9];
const SILK = [0x142c3a, 0x224656, 0x386474, 0x588694, 0x84aab2];
const WEED = [0x10261c, 0x1c3e2c, 0x2e5c3e, 0x4a7f50, 0x7aa862];
const CORAL = [0x5a141e, 0x8e262c, 0xc4443e, 0xe87462, 0xffb8a0];
const PEARL = [0x8c8698, 0xc6bfcc, 0xefe9ec, 0xffffff];
const HAIR = [0x050f15, 0x0c202a, 0x173642, 0x28525e, 0x457a82];
const VERDIGRIS = [0x142c2a, 0x265048, 0x457a68, 0x74a88a, 0xaed4ae];
const BRONZE = [0x3c2814, 0x6a4a24, 0x9c743a, 0xd0a85c];
const IRON = [0x10181a, 0x1f2c2c, 0x34463f, 0x547062, 0x82a08a];
const LIPS = [0x14303e, 0x234c5c, 0x3a6c7c];
const BLUSH = [0x5a3040, 0x8a5060, 0xb87484, 0xdc9ca4, 0xf4c8c8, 0xffeae4];
const IRIS = [0x24304e, 0x3a4c78, 0x5a70a4, 0x8498c8, 0xb0c0e4, 0xe0e8fa];
const DARK = 0x060f14;
/** Light, under water: 0 is the heart of it. */
export const SEA = [0xeafff8, 0x9af6e2, 0x38d6c8, 0x12929c, 0x0a5668, 0x07303e].map((c) => c | GLOW);
const BLUE = [0xd8f0ff, 0x78c4ff, 0x2a78e8, 0x1440a0].map((c) => c | GLOW);

const wrap = (v, n) => ((v % n) + n) % n;
const silver = { base: 0.5, top: 0.3, front: 0.08, fold: 0.42, mottle: 0.08, size: 1.4 };
const laceC = (q, more = 0) => toneAt(LACE, lit(q, more, { base: 0.62, top: 0.22, front: 0.08, fold: 0.5, mottle: 0.06 }));
const silkC = (q, more = 0) => cloth(SILK, q, more, { base: 0.5, top: 0.24, front: 0.06, fold: 0.42 });
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.6, top: 0.2, front: 0.08, fold: 0.36, mottle: 0.06 }));
const pearlC = (q) => PEARL[q.ny > 0.5 ? 3 : q.ny > -0.3 ? 2 : 1];
const coralC = (q, t) => toneAt(CORAL, clamp01(0.16 + 0.62 * t + 0.22 * q.ny - 0.2 * q.crease));
const hairC = (q, a, more = 0) => toneAt(HAIR, lit(q, more + (sin(a) > 0.45 ? 0.24 : sin(a * 0.37 + 1) > 0.6 ? 0.1 : -0.04), { base: 0.42, top: 0.2, fold: 0.4 }));

/** Off a chart of `rows`, `k` voxels to the unit: is there anything at (u, v)? It repeats both ways, every other row half way along. */
const figure = (rows, k) => (u, v) => {
  const [w, h] = [rows[0].length, rows.length];
  const y = floor(v * k + 600);
  const x = floor(u * k + 600) + (floor(y / h) % 2) * floor(w / 2);
  return rows[h - 1 - wrap(y, h)][wrap(x, w)] === 'x';
};
/** What is worked in her lace: a rose, and a leaf either side of it. */
const ROSE = figure(['......................', '....xxx...............', '...x...x..............', '..x.xx..x.............', '..x.x.x.x.............', '..x..xx.x.............', '...x...x..x...........', 'x...xxx..xx...........', '.xx..x.xxx............', '..xxxx.x..............', '....xx................', '.....x................', '......................', '......................', '......................', '......................', '......................', '......................'], 1.5);

/* ------------------------------------------------------------ cloth that is a sheet ------------------------------------------------------------ */

/**
 * A sheet that goes along `pts` ([y, z] each, in the plane she is cut down the middle by) and out to `wide(s)` either side, `s` how far along it is,
 * 0 to 1; `fold(x, s)` how far it stands off that line. `find` gives the way across it, `s`, and how far in from its edge a point lies.
 */
function sheetOf(tag, pts, wide, { thick = 0.5, fold = () => 0, hem = () => 0 } = {}) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [[ay, az], [by, bz]] = [pts[i], pts[i + 1]];
    const len = hypot(by - ay, bz - az);
    seg.push({ ay, az, vy: (by - ay) / len, vz: (bz - az) / len, len, from: total });
    total += len;
  }
  const out = { off: 0, s: 0, side: 0, end: 0 };
  const find = (x, y, z) => {
    let best = 1e9;
    for (const [i, g] of seg.entries()) {
      const [py, pz] = [y - g.ay, z - g.az];
      const k = py * g.vy + pz * g.vz;
      const c = max(i ? 0 : -9, min(i < seg.length - 1 ? g.len : 1e9, k));
      const [dy, dz] = [py - g.vy * c, pz - g.vz * c];
      const d = dy * dy + dz * dz;
      if (d < best) {
        best = d;
        out.off = sqrt(d) * (dy * g.vz - dz * g.vy > 0 ? 1 : -1);
        out.s = (g.from + c) / total;
      }
    }
    out.side = wide(clamp01(out.s)) - abs(x);
    out.end = (1 - out.s) * total - hem(x);
    return out;
  };
  return { tag, hard: true, find, fold, total, d: (x, y, z) => { const f = find(x, y, z); return max(abs(f.off - fold(x, f.s)) - thick, -f.side, -f.end, -f.s * total); } };
}
/** Lace, that far (`e`) in from its edge, `u` along the edge, (a, b) on the face of it: pearls, a scalloped border, and roses. 0 is a hole in it. */
function laceAt(q, e, u, a, b, fold = 0, hole = false) {
  const w = wrap(u, 3.4) - 1.7;
  if (e < 1.1) return hypot(w * 0.9, e - 0.5) < 0.72 ? PEARL[3] : LACE[4];
  const arch = hypot(w, e - 1.4);
  if (abs(arch - 2.1) < 0.42 && e < 4) return LACE[5];
  if (hole && arch < 1.05) return 0;
  if (e > 4 && e < 4.7) return LACE[2];
  // Flat, but for how it is folded.
  return e > 5 && ROSE(a, b) ? LACE[5] : toneAt(LACE, 0.56 + fold + 0.1 * q.ny + 0.06 * (vnoise(a * 0.3, b * 0.2, 1, 1405) - 0.5));
}

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const TRUNK = loft('bodice', 'y', [[-3.6, 0, 0, 4.9, 3.8, 3.4], [-1, 0, 0, 3.8, 3, 2.8], [1.4, 0, 0, 3.2, 2.6, 2.4], [5, 0, 0, 3.9, 3.3, 2.7], [8, 0, 0, 4.7, 4, 2.9], [10, 0, 0, 5, 3.6, 2.9], [12, 0, 0, 4.4, 2.6, 2.5], [13.4, 0, -0.1, 2.4, 1.9, 1.9]]);
/** How high the lace of it comes, before and behind. */
const TOP = (x, z) => (z > 0 ? 9.2 + 0.08 * x * x : 8.6);
/** What has grown on her: from where, which way, how long. The one shoulder of it, and her crown. */
const branch = (tag, p, d, len, r) => {
  const l = hypot(...d);
  const n = d.map((v) => v / l);
  const at = (t, a = 0, b = 0) => [p[0] + n[0] * len * t + a * n[1] + b * 0.4, p[1] + n[1] * len * t - a * n[0], p[2] + n[2] * len * t + b];
  const w = len * 0.24;
  return [
    path(tag, [at(-0.06), at(0.4, w * 0.24), at(0.72, -w * 0.1), at(1, w * 0.3)], r, r * 0.55, H),
    path(tag, [at(0.36, w * 0.2), at(0.58, w * 1.1, w * 0.3), at(0.86, w * 1.5, w * 0.2)], r * 0.8, r * 0.5, H),
    path(tag, [at(0.5, 0), at(0.68, -w, -w * 0.4), at(0.98, -w * 1.25, -w * 0.5)], r * 0.75, r * 0.48, H),
  ];
};
const SHOULDER = [[[-5.8, 12.6, 0.2], [-0.5, 1, 0.1], 6.6, 0.85], [[-6.8, 11.6, 1.2], [-1, 0.5, 0.5], 5.2, 0.75], [[-6.4, 11.8, -1.6], [-0.8, 0.7, -0.7], 5.4, 0.75], [[-4.4, 12.8, -1], [-0.1, 1, -0.5], 4.6, 0.7]];
const chest = () => ({
  K: 1.8, box: [-14.4, 7.4, -5.4, 21.4, -7, 6.8], blend: 0.7, shell: 0.3, core: SILK[0],
  shapes: [
    TRUNK, path('skin', [[0, 12.6, -0.4], [0, 15.4, -0.1]], 1.55, 1.35), pair(path('skin', [[1.4, 13, -0.2], [5, 11.9, -0.3]], 1.4, 1.6)),
    { tag: 'lace', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) - 0.6, y - TOP(x, z), -4 - y) },
    { tag: 'edge', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.6) - 0.6, abs(y - TOP(x, z)) - 0.7) },
    // A string of pearls round her waist, twice; and the end of it hangs.
    { tag: 'sash', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) - 1.15, abs(y - 1.3 - 0.12 * x) - 1.15) },
    hoop('choker', [0, 14, -0.2], 1.6, 0.5, 'y', { hard: true, h: 0.56 }), ell('drop', [0, 12.5, 2.35], [0.62, 1.05, 0.5], H),
    ...SHOULDER.flatMap((b) => branch('coral', ...b)), ell('weed', [-6, 11.6, 0], [2.1, 1.5, 2.3], H), ...[[-4.6, 13.2, 1.8], [-7.4, 12.6, -0.4], [-6.4, 12.2, 2.4]].map((c) => ell('pearl', c, 0.78, H)),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'coral') return coralC(q, q.shape.along(x, y, z));
    if (tag === 'pearl') return pearlC(q);
    if (tag === 'weed') return toneAt(WEED, lit(q, wrap(x * 1.3 + y, 1.6) < 0.5 ? 0.2 : 0));
    if (tag === 'drop') return BLUE[q.ny > 0.3 ? 0 : q.nz > 0.4 ? 1 : 2];
    if (tag === 'choker') return wrap(atan2(x, z) * 3, 1) < 0.62 ? PEARL[3] : PEARL[0];
    const a = atan2(x, z);
    if (tag === 'edge') return wrap(a * 4.4, 1.5) < 1 ? PEARL[q.ny > 0 ? 3 : 2] : LACE[2];
    if (tag === 'sash') return hypot(wrap(a * 3.6 + (y > 1.3 ? 0.5 : 0), 1) - 0.5, wrap(y - 1.3 - 0.12 * x, 1.15) - 0.57) < 0.42 ? PEARL[q.ny > -0.2 ? 3 : 2] : SILK[2];
    if (tag === 'lace') {
      // Boned, and laced up the front of it with ribbon that has gone green.
      if (z > 0 && abs(x) < 1.5) return abs(abs(x) - abs(wrap(y, 2.6) - 1.3) * 1.05) < 0.3 ? WEED[4] : silkC(q, 0);
      if (abs(abs(x) - 1.75) < 0.3 && z > 0) return LACE[5];
      return ROSE(a * 4.2 + 1.5, y * 1.1) ? LACE[5] : wrap(a * 2.4, 1) < 0.12 ? LACE[2] : laceC(q, -0.08);
    }
    return tag === 'skin' || y > 9 ? skinC(q, y > 13 ? -0.02 : 0.08) : silkC(q);
  },
});
const hips = () => ({
  K: 1.5, box: [-5.6, 5.6, -5.4, 2.4, -4.8, 4.8], blend: 0.7, core: SILK[0],
  shapes: [loft('silk', 'y', [[-5, 0, 0, 4.4, 3.3, 3.5], [-1, 0, 0, 4.2, 3, 3.1], [2, 0, 0, 3.3, 2.5, 2.4]])],
  paint: (q) => (q.d > 0 ? 0 : silkC(q, -0.06)),
});

/* ------------------------------------------------------------ the gown ------------------------------------------------------------ */

/** Where the gown ends: over her feet, and never twice at the same height. */
const HEM = -25;
export const BELL_TOP = -1.2;
const PLEATS = 9;
const GOWN = loft('silk', 'y', [[-33, 0, -1.4, 12.6, 11, 13], [-27, 0, -1.1, 12.3, 10.4, 12.2], [-19, 0, -0.6, 10.9, 8.8, 10], [-12, 0, -0.2, 9.2, 7, 7.6], [-6, 0, 0, 7.4, 5.2, 5.4], [-2.4, 0, 0, 5.4, 4, 4], [0.6, 0, 0, 3.7, 3, 2.9], [2, 0, 0, 3.4, 2.8, 2.7]]);
const PLEATED = worked(GOWN, (x, y, z) => (0.95 * sin(atan2(x, z) * PLEATS) + 0.35 * sin(atan2(x, z) * 4 + 1)) * clamp01((-y - 1) / 14));
const tatter = (a) => HEM - 2.4 * abs(sin(a * 2.5 + 0.7)) - 3 * vnoise(sin(a) * 5, 2, cos(a) * 5, 1401) - 1.2 * abs(sin(a * 13));
/** The lace over it is in two falls, each cut in points. */
const FALLS = [[-9.5, 1.15], [-18, 0.62]].map(([at, out]) => ({ at, out, edge: (a) => at - 2.4 * abs(cos(a * 4)) }));
/** Weed that has got into it, by which way round her: how far down each piece of it goes. */
const RIBBONS = [[0.5, -24, 0.9], [-0.7, -19, 0.7], [1.9, -27, 0.8], [-2.1, -25, 0.9], [2.9, -18, 0.7]];
const gown = () => ({
  K: 1.36, box: [-14.4, 14.4, -33.4, 2, -15.8, 12.8], blend: 0.2, core: SILK[0],
  shapes: [
    { tag: 'silk', hard: true, d: (x, y, z) => max(abs(PLEATED.d(x, y, z)) - 0.55, y - 1.4, (tatter(atan2(x, z)) - y) * 0.7) },
    ...FALLS.map((f, i) => ({ tag: 'fall', i, hard: true, d: (x, y, z) => max(abs(PLEATED.d(x, y, z) - f.out) - 0.5, y - 1.3 + i * 6, (f.edge(atan2(x, z)) - y) * 0.8) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    const r = hypot(x, z);
    const inside = PLEATED.d(x, y, z) < -0.15;
    const pleat = 0.1 * sin(a * PLEATS);
    for (const [at, to, w] of RIBBONS) {
      const off = (wrap(a - at - 0.05 * sin(y * 0.7) + PI, TAU) - PI) * r;
      if (!inside && abs(off) < w * (1 - 0.5 * clamp01(y / to)) && y > to && y < -1) return toneAt(WEED, 0.5 + 0.3 * sin(y * 1.4) + pleat);
    }
    if (tag === 'fall') {
      const e = y - FALLS[q.shape.i].edge(a);
      return laceAt(q, e, a * 13.6, a * 10, y, 0.17 * sin(a * PLEATS) + 0.02 * y / 9);
    }
    // The hem of it is still in the lake.
    const e = y - tatter(a);
    if (e < 0.7) return SEA[wrap(a * 13, 3) < 1.6 ? 2 : 3];
    if (inside) return y > FALLS[1].at ? LACE[2] : SILK[e < 7 ? 1 : 0];
    if (e < 6 + 2 * sin(a * 5)) return vnoise(a * 7, y * 0.4, 1, 1403) > 0.62 ? SEA[4] & 0xffffff : toneAt(SILK, 0.14 + e * 0.05 + pleat);
    return silkC(q, pleat - 0.05);
  },
});

/** The train, from the small of her back down to the floor and along it: its own middle is on the floor under where it is sewn on. */
export const TRAIN = { high: EVAINE_BONES.hip + 0.6, from: -3, long: 46 };
const TRAIN_LINE = [[TRAIN.high, 0], [32.4, -3.6], [24, -7.8], [15, -11.6], [8, -15.6], [3.4, -21], [1.3, -28], [0.72, -36], [0.72, -TRAIN.long]];
const TRAILS = sheetOf('train', TRAIN_LINE, (s) => 3.4 + 12.6 * ramp01(0.05, 0.86, s), { thick: 0.44, hem: (x) => 1.2 + 0.034 * x * x + 1.1 * abs(sin(x * 0.92)), fold: (x, s) => 0.62 * sin(x * 1.05) * ramp01(0.02, 0.3, s) * (1 - 0.7 * ramp01(0.6, 0.85, s)) });
const train = () => ({
  K: 1.26, box: [-16.6, 16.6, 0, 38, -46.4, 2.4], blend: 0.1, core: SILK[0],
  shapes: [TRAILS],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const f = TRAILS.find(x, y, z);
    const [side, end, s] = [f.side, f.end, f.s];
    // Under it, it is only wet.
    if (f.off - q.shape.fold(x, s) > 0.12) return SILK[1];
    const e = min(side, end);
    if (end < 0.8) return SEA[wrap(x, 2.6) < 1.3 ? 1 : 2];
    const v = s * TRAILS.total;
    return laceAt(q, e, end < side ? x : v, x, v, 0.16 * sin(x * 1.05) * (1 - 0.6 * ramp01(0.6, 0.85, s)));
  },
});

/** Her veil, off the back of the crown, out behind her as it would be in the water. */
const VEIL_LINE = [[8, -2.6], [9.6, -6], [8.6, -11], [4.6, -16], [-1, -20], [-6.4, -24.6], [-9.4, -30]];
export const VEIL_LONG = 30;
const VEILS = sheetOf('veil', VEIL_LINE, (s) => 4.2 + 10.4 * ramp01(0, 0.8, s), { thick: 0.42, hem: (x) => 0.05 * x * x + 1.3 * abs(sin(x * 0.7)), fold: (x, s) => -0.05 * x * x * (1 - 0.4 * s) + 0.7 * sin(x * 0.9) * s });
const veil = () => ({
  K: 1.3, box: [-15, 15, -13, 12, -32, -1], blend: 0.1, core: LACE[1],
  shapes: [VEILS],
  paint(q) {
    if (q.d > 0) return 0;
    const f = VEILS.find(q.x, q.y, q.z);
    const v = f.s * VEILS.total;
    const e = min(f.side, f.end);
    if (e > 5 && hypot(wrap(q.x + (floor(v / 3.4) % 2) * 1.7, 3.4) - 1.7, wrap(v, 3.4) - 1.7) < 0.6) return 0;
    return laceAt(q, e, f.end < f.side ? q.x : v, q.x, v, 0.14 * sin(q.x * 0.9) * (0.4 + f.s) + 0.05, true);
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const BASE = skull({ nose: 0.6, brow: 0.36, wide: 0.86 });
export const JAW_AT = [0, 2.7, 0.2];
/** Where her mouth opens. */
const LIP = (x) => 1.92 + 0.05 * x * x;
const EYE = [1.4, 4.22];
const facing = (q, y) => {
  const { x, z } = q;
  const u = abs(x);
  if (z < 1) return 0;
  if (hypot((u - EYE[0]) / 1.02, (y - EYE[1]) / 0.84) < 1) return 0x24404e;
  if (hypot((u - EYE[0]) / 1.36, (y - EYE[1]) / 1.16) < 1) return SKIN[2];
  if (u > 0.6 && u < 2.7 && abs(y - 5.75 - 0.2 * u + 0.05 * u * u) < 0.22) return HAIR[1];
  if (u < 1.05 - abs(y - LIP(x)) * 0.7 && abs(y - LIP(x)) < 0.62) return LIPS[y > LIP(x) ? 0 : 1];
  // Barnacles, on the one cheek; and what ran down the other is the lake.
  if (x < -1.7 && hypot(x + 2.3, (y - 2.7) * 0.8) < 0.95) return wrap(x * 2.2, 1) < 0.5 ? LACE[4] : LACE[1];
  if (x > 1.1 && x < 1.5 && y < 3.6 && y > 0.8) return SKIN[2];
  return 0;
};
const head = () => ({
  K: 2.3, box: [-4.6, 4.6, -2.8, 9.4, -5, 5.2], blend: 0.6, core: DARK,
  shapes: [
    path('neck', [[0, -2.4, -0.2], [0, 1.6, -0.2]], 1.3, 1.25),
    ...[...BASE, path('skin', [[-0.8, 2.3, 3.1], [0, 2.3, 3.45], [0.8, 2.3, 3.1]], 0.4, 0.4)].map((s) => cut(s, (x, y, z) => (z > 0.4 ? LIP(x) - y : -9))),
    ...both((s) => [ell('pearl', [s * EYE[0], EYE[1], 3], [0.7, 0.62, 0.62], H), ell('earring', [s * 3.05, 2.1, 0], 0.62, H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'pearl') return q.ny > 0.25 && x * q.nx < 0.9 ? 0xffffff | GLOW : PEARL[q.ny > -0.2 ? 2 : 1];
    if (tag === 'earring') return pearlC(q);
    // Up behind her teeth.
    if (z > 0.5 && q.ny < -0.6 && y < LIP(x) + 0.5) return hypot(x / 1.2, (z - 1.6) / 1.5) < 1 ? DARK : z > 2.4 && abs(x) < 1.2 ? 0xdce8e2 : SKIN[1];
    return facing(q, y) || skinC(q, tag === 'neck' ? -0.12 : 0.22);
  },
});
const jaw = () => {
  const [, oy, oz] = JAW_AT;
  return {
    K: 2.3, box: [-3.4, 3.4, -3.6, 0, -1.6, 4.4], blend: 0.6, core: DARK,
    shapes: [...BASE, ell('skin', [0, 0.95, 2.6], [0.95, 0.75, 0.9]), path('skin', [[-0.7, 1.6, 3.1], [0, 1.55, 3.4], [0.7, 1.6, 3.1]], 0.42, 0.42)].map((s) => ({ ...s, hard: false, along: undefined, d: (x, y, z) => max(s.d(x, y + oy, z + oz), y + oy - LIP(x) + 0.02, 0.3 - z - oz) })),
    paint(q) {
      if (q.d > 0) return 0;
      const { x, z } = q;
      const y = q.y + oy;
      if (q.ny > 0.6 && y > LIP(x) - 0.5) return hypot(x / 1.15, (z + oz - 1.5) / 1.4) < 1 ? DARK : z + oz > 2.3 ? 0xdce8e2 : SKIN[1];
      return facing({ x, z: z + oz }, y) || skinC(q, 0.2);
    },
  };
};
/** What comes out of her eyes when she has begun to say it. */
const tears = () => ({
  K: 2.3, box: [-2.4, 2.4, -0.8, 5.2, 1.6, 4.4], blend: 0.1, skin: 99, core: SEA[2],
  shapes: both((s) => [ell('eye', [s * EYE[0], EYE[1], 3.1], [0.78, 0.7, 0.66], H), path('tear', [[s * 1.4, 3.7, 3.2], [s * 1.62, 2.6, 3.05], [s * 1.5, 1.4, 2.9], [s * 1.3, 0.2, 2.7]], 0.34, 0.24, H)]),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? SEA[0] : SEA[q.shape.along(q.x, q.y, q.z) > 0.6 ? 2 : 1]),
});

/** Her hair: what is left of how it was put up, and the rest of it standing in the water. Each lock's own way, for the bending of it. */
export const SCALP = [0, 6, -1];
const LOCKS = [
  [[-2.8, 8, 0], [-6.4, 12, -1.6], [-8.6, 18, -3.4], [-6.4, 24, -5]], [[3, 8, -0.4], [6.8, 11.4, -2.4], [10, 16.4, -4.4], [9.4, 22.4, -7.4]],
  [[0, 9, -3.4], [-1.6, 15, -6.4], [1.4, 21.6, -9.4], [-0.6, 27.6, -10.6]], [[-1.8, 9, -2.4], [-4.8, 15, -7], [-4, 21, -12], [-7, 25, -15.6]], [[1.8, 9, -2.6], [4.6, 13.6, -7.6], [4.4, 18.6, -13], [7.6, 22, -16.6]],
  [[-3.2, 5, -1], [-8, 5.4, -3], [-12.6, 9, -4.6], [-14.4, 14.6, -5]], [[3.2, 5, -1.2], [8.4, 6.2, -3.4], [12.6, 10.6, -5], [15.6, 15, -4.2]],
  [[-3, 5.6, 1], [-5.4, 3, 2.2], [-6.4, -2, 3.2], [-5.4, -7, 2.8]], [[3, 5.6, 0.8], [5.8, 4.4, 2.2], [8, 1, 3.4], [10.6, 0.2, 2.6]],
];
const hair = () => ({
  K: 1.66, box: [-17, 17, -8.4, 29.4, -18.6, 5], blend: 0.8, core: HAIR[0],
  shapes: [
    less(ell('hair', [0, 5.9, -1], [3.7, 4.3, 4.3]), { tag: '', d: (x, y, z) => max(-(z - 0.7), y - 7.6 + 0.13 * x * x) }), ell('hair', [0, 8.4, -3.4], [4.2, 4.2, 3.6]), ell('hair', [0.4, 12.4, -6], [4.4, 4.2, 3.4], { rot: [-0.5, 0, 0] }),
    ...LOCKS.map((pts, i) => ({ ...path('lock', pts, i < 5 ? 2.7 : i < 7 ? 2.1 : 1.3, 0.3, { pow: 1.25 }), i })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag !== 'lock') return hairC(q, atan2(x, z) * 15 + y * 0.4);
    const t = q.shape.along(x, y, z);
    return t > 0.94 ? HAIR[4] : hairC(q, atan2(q.nx, q.nz) * 5 + t * 5 + q.shape.i, 0.06 + 0.1 * t);
  },
});
export const CROWN_AT = [0, 8.5, -1.1];
/** Orange-blossom, once: a ring of weed, and coral up out of it, the tallest before; pearls, and a drop of the lake. */
const CORALS = [[0, 6.6, 0.95], [0.62, 5.6, 0.85], [-0.62, 6, 0.85], [1.25, 5, 0.8], [-1.3, 4.6, 0.8], [1.95, 4, 0.7], [-2, 4.2, 0.7]];
const crown = () => ({
  K: 2, box: [-7.6, 7.6, -1.6, 9.4, -6.4, 7.4], blend: 0.2, core: CORAL[0],
  shapes: [
    hoop('weed', [0, 0, 0], 3.75, 0.72, 'y', { hard: true, h: 0.8 }),
    ...CORALS.flatMap(([a, len, r]) => branch('coral', [sin(a) * 3.8, 0.3, cos(a) * 3.9], [sin(a) * 0.55, 1, cos(a) * 0.5], len, r)),
    ...[-0.31, 0.31, -0.96, 0.94, -1.65, 1.6].map((a) => ell('pearl', [sin(a) * 4.3, 0.2, cos(a) * 4.4], 0.86, H)), ell('drop', [0, -0.7, 4.4], [0.6, 0.9, 0.5], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'pearl') return pearlC(q);
    if (q.tag === 'drop') return BLUE[q.ny > 0.3 ? 0 : q.nz > 0.4 ? 1 : 2];
    if (q.tag === 'coral') return coralC(q, q.shape.along(q.x, q.y, q.z));
    return toneAt(WEED, lit(q, wrap(atan2(q.x, q.z) * 5 + q.y, 1) < 0.4 ? 0.24 : 0));
  },
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K: 1.8, box: [-3.8, 3.8, -10.6, 3, -3.6, 3.6], blend: 0.4, shell: 0.2, core: SILK[0],
  shapes: [
    loft('skin', 'y', [[-10, 0, 0, 1.2, 1.3, 1.3], [-5, 0, 0, 1.4, 1.5, 1.5], [0, 0, 0, 1.6, 1.8, 1.8], [2, 0, 0, 1.3, 1.5, 1.5]]),
    // It stops short of her shoulder: a fall of lace round the top of the arm, and the sleeve out from under it.
    worked(loft('lace', 'y', [[-6.6, s * 0.3, 0, 2.7, 2.9, 2.9], [-4, s * 0.2, 0, 2.2, 2.4, 2.4], [-1.4, s * 0.1, 0, 1.9, 2.1, 2.1]], H), (x, y, z) => 0.24 * cos(atan2(x, z) * 8) * clamp01((-y - 1) / 4)),
    loft('silk', 'y', [[-10, 0, 0, 1.6, 1.7, 1.7], [-5, 0, 0, 1.7, 1.8, 1.8]], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'silk') return silkC(q, 0.1);
    if (tag === 'lace') return y < -5.9 ? (wrap(atan2(x, z) * 3.4, 1) < 0.5 ? PEARL[3] : LACE[3]) : y > -1.9 ? PEARL[2] : ROSE(atan2(x, z) * 2.6, y) ? LACE[5] : laceC(q, -0.02);
    return skinC(q, 0.06);
  },
});
const fore = () => () => ({
  K: 1.9, box: [-2.4, 2.4, -10.6, 2, -2.4, 2.4], blend: 0.5, core: SKIN[1],
  shapes: [loft('skin', 'y', [[-10, 0, 0, 0.82, 0.9, 0.9], [-6, 0, 0, 1.02, 1.1, 1.1], [-2.4, 0, 0, 1.3, 1.4, 1.4], [0.8, 0, 0, 1.4, 1.5, 1.5]]), hoop('pearl', [0, -8.8, 0], 1.05, 0.36, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pearl' ? (wrap(atan2(q.x, q.z) * 3, 1) < 0.6 ? PEARL[3] : PEARL[0]) : skinC(q, 0.04)),
});
/** The sleeve, from her elbow: wide, and longest on the underside. */
export const CUFF = { top: -0.6, low: -15 };
const SLEEVE = loft('silk', 'y', [[-16, 0, -4.6, 3.2, 3, 4], [-11, 0, -2.6, 3, 2.7, 3.5], [-6, 0, -1, 2.6, 2.4, 2.7], [-2, 0, -0.2, 2, 1.9, 2], [1, 0, 0, 1.8, 1.8, 1.8]]);
const ends = (x, z) => -7.2 + 0.72 * min(0, z) - 0.6 * abs(sin(atan2(x, z + 3) * 5));
const cuff = () => () => ({
  K: 1.5, box: [-5.4, 5.4, -15.6, 1, -11.4, 4.6], blend: 0.2, core: SILK[0],
  shapes: [{ tag: 'silk', hard: true, d: (x, y, z) => max(abs(SLEEVE.d(x, y, z)) - 0.42, y - 0.6, (ends(x, z) - y) * 0.76) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (SLEEVE.d(x, y, z) < -0.14) return SILK[y - ends(x, z) < 1.2 ? 2 : 0];
    const a = atan2(x, z + 2);
    return laceAt(q, (y - ends(x, z)) * 0.8, a * 4.6, a * 4.4, y, 0.12 * sin(a * 7));
  },
});
/** Long, and cold, and the nails of it blue. */
const hand = (s) => () => ({
  K: 2.3, box: [-2.4, 2.4, -2.6, 2.2, -2.6, 2.8], blend: 0.5, core: SKIN[1], shapes: fist(s, 0.78),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? LIPS[2] : skinC(q, 0.1)),
});

const thigh = () => () => ({ K: 1.3, box: [-3, 3, -14, 2.4, -3, 3], blend: 0.8, core: SKIN[0], shapes: [loft('skin', 'y', [[-13.4, 0, 0, 1.5, 1.6, 1.6], [-6, 0, 0, 1.9, 2, 2], [1, 0, 0, 2.3, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : skinC(q, -0.1)) });
const shin = () => () => ({ K: 1.6, box: [-2.4, 2.4, -13, 2, -2.6, 2.6], blend: 0.8, core: SKIN[1], shapes: [loft('skin', 'y', [[-12.4, 0, 0, 0.82, 0.9, 0.95], [-7, 0, -0.1, 1.15, 1.15, 1.55], [0.8, 0, 0, 1.45, 1.55, 1.45]])], paint: (q) => (q.d > 0 ? 0 : skinC(q, 0)) });
const foot = (s) => () => ({
  K: 2.1, box: [-2, 2, -2.9, 2, -2.2, 5.4], blend: 0.4, core: SKIN[1],
  shapes: [path('skin', [[0, 1, 0], [0, -0.6, 0]], 0.85, 1), path('skin', [[0, -1.2, -0.9], [s * 0.06, -1.1, 1], [s * 0.1, -1.9, 3]], 1.05, 0.95), ...[-0.86, -0.3, 0.22, 0.66, 1.02].map((x, i) => path('toe', [[-s * x, -2.05, 3], [-s * x * 1.08, -2.2, 4.6 - 0.24 * i]], 0.42 - 0.03 * i, 0.32, H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'toe' && q.z > 4.1 && q.ny > 0.2 ? LIPS[2] : skinC(q, 0.06)),
});

/* ------------------------------------------------------------ what she has with her ------------------------------------------------------------ */

/** The candlestick, up from the middle of her fist: where the candles stand, and how high the wax is. */
export const CANDLES = [[0, 20, 0], [5.8, 16.4, 0], [-5.8, 16.4, 0], [0, 16.4, 5.8], [0, 16.4, -5.8]];
export const WAX = [4.6, 3.6, 5, 3, 4.2];
const candles = () => ({
  K: 1.7, box: [-8, 8, -11.4, 25.6, -8, 8], blend: 0.4, core: VERDIGRIS[0],
  shapes: [
    path('haft', [[0, -8, 0], [0, 19, 0]], 0.78, 0.7, H), ell('knop', [0, 5.4, 0], [1.7, 1.3, 1.7], H), ell('knop', [0, 10.6, 0], [1.9, 2.2, 1.9], H), hoop('knop', [0, -7.6, 0], 1.7, 0.7, 'y', { hard: true, h: 0.7 }), ell('knop', [0, -9.4, 0], [1.4, 1.6, 1.4], H),
    ...CANDLES.slice(1).map(([x, y, z]) => path('arm', [[x * 0.1, 10.8, z * 0.1], [x * 0.5, 9.4, z * 0.5], [x * 0.96, 11.6, z * 0.96], [x, y - 0.6, z]], 0.72, 0.6, H)),
    ...CANDLES.flatMap(([x, y, z], i) => [ell('cup', [x, y - 0.2, z], [1.75, 0.8, 1.75], H), path('wax', [[x, y, z], [x, y + WAX[i], z]], 0.92, 0.84, H), path('wax', [[x + 0.8, y + WAX[i] - 0.4, z + 0.3], [x + 1, y + 0.4, z + 0.4]], 0.34, 0.3, H)]),
    // Weed, over two of the arms of it.
    path('weed', [[5.4, 12.4, 0.6], [5.8, 9, 1], [5.2, 5, 0.4], [6, 1.4, 0.8]], 0.7, 0.24, H), path('weed', [[-3, 9.8, 0.8], [-3.6, 6.4, 1.2], [-2.8, 3, 0.8]], 0.62, 0.22, H), path('weed', [[0, 11, 3], [0.6, 7.6, 3.6], [0, 4.4, 3.2]], 0.56, 0.2, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'wax') return toneAt([0x8a9a94, 0xbccac2, 0xe4ece4, 0xffffff], lit(q, 0.2));
    if (tag === 'weed') return toneAt(WEED, lit(q, 0.1 + 0.2 * sin(y * 1.6)));
    if (tag === 'haft' && y < 3.4 && y > -6) return wrap(y + atan2(x, z) * 0.6, 1.8) < 0.5 ? BRONZE[3] : toneAt(BRONZE, lit(q, -0.06, silver));
    // Green, except where it is handled and along the tops of things.
    return q.ny > 0.62 && vnoise(x, y, z, 1409) > 0.4 ? BRONZE[2] : toneAt(VERDIGRIS, lit(q, 0.04, silver));
  },
});
const flame = () => ({
  K: 1.9, box: [-1.4, 1.4, -0.6, 6.4, -1.4, 1.4], blend: 0.3, skin: 99, core: SEA[1],
  shapes: [path('flame', [[0, 0.4, 0], [0, 1.6, 0], [0.1, 3.6, 0], [0, 5.8, 0]], 0.95, 0.18, { pow: 1.3 }), ell('flame', [0, 1.4, 0], [1.1, 1.4, 1.1])],
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.7 ? SEA[3] : hypot(q.x, q.z) < 0.6 && q.y < 3.4 ? SEA[0] : q.y > 4.2 ? SEA[2] : SEA[1]),
});
/** The flowers, up from the middle of her other fist: lilies and roses, tied with what was there. */
export const BLOOMS = 6.4;
const HEADS = [[0, 7.4, 0.4, 2.5], [2.9, 6.2, 1.2, 2], [-2.9, 6, 0.8, 2.1], [0.6, 5.8, 3.4, 2.1], [-1, 6, -2.9, 2], [2.4, 5.4, -2.2, 1.7], [-2.3, 4.6, 3, 1.7]];
const flowers = () => ({
  K: 1.8, box: [-6.4, 6.4, -13, 11, -6.4, 7], blend: 0.3, core: WEED[0],
  shapes: [
    path('stem', [[0, -4.6, 0], [0, 1, 0], [0, 4.4, 0]], 0.8, 1.5, H), ...HEADS.map(([x, y, z, r], i) => ({ ...worked(ell('bloom', [x, y, z], [r, r * 0.86, r], H), (a, b, c) => 0.24 * sin(atan2(a - x, c - z) * 3 + hypot(a - x, c - z) * 3.4)), i })),
    ...[0, 1.25, 2.5, 3.8, 5].map((a) => path('leaf', [[sin(a) * 1.4, 3.6, cos(a) * 1.4], [sin(a) * 3.8, 4.6, cos(a) * 3.8], [sin(a) * 5.4, 3.4, cos(a) * 5.4]], 0.95, 0.3, H)),
    path('ribbon', [[0.6, -1.6, 0.8], [1.8, -5, 1.8], [0.8, -8.6, 2.2], [2, -12.4, 1.8]], 0.62, 0.3, H), path('ribbon', [[-0.6, -1.6, 0.8], [-1.8, -4.4, 1.4], [-1, -7.6, 1.2]], 0.56, 0.3, H), path('ribbon', [[0, -1.6, -0.8], [0.4, -5, -1.8], [-0.6, -9.4, -1.4]], 0.5, 0.26, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bloom') {
      const [cx, cy, cz, r] = HEADS[q.shape.i];
      const w = hypot(x - cx, z - cz) / r;
      const turn = wrap(atan2(x - cx, z - cz) / TAU + w * 1.7, 1);
      if (w < 0.24 && y > cy) return q.shape.i % 2 ? 0xe8d48a : CORAL[4];
      const ramp = q.shape.i % 3 === 1 ? BLUSH : q.shape.i % 3 === 2 ? IRIS : LACE;
      return turn < 0.2 ? ramp[2] : toneAt(ramp, lit(q, 0.16));
    }
    if (tag === 'ribbon') return q.shape.along(x, y, z) > 0.9 ? LACE[5] : laceC(q, 0);
    return toneAt(WEED, lit(q, tag === 'leaf' ? 0.12 : -0.06));
  },
});
/** Something blue: it was hidden in the flowers. Up along y, from the guard of it. */
export const BLUE_LONG = 13;
const blue = () => ({
  K: 2, box: [-2.4, 2.4, -4.4, 13.4, -1.4, 1.4], blend: 0.2, core: BLUE[2],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = 1.35 * (1 - clamp01((y - 1) / (BLUE_LONG - 1)) ** 1.7); return max(abs(x) - w, abs(z) - 0.5 * w - 0.12, -y, y - BLUE_LONG); } },
    path('guard', [[-1.9, 0.5, 0], [0, 0, 0], [1.9, 0.5, 0]], 0.5, 0.5, H), path('grip', [[0, 0, 0], [0, -4, 0]], 0.55, 0.62, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'guard' ? CORAL[3] : q.tag === 'grip' ? SILK[2] : abs(q.x) < 0.45 ? BLUE[2] : abs(q.x) < 0.85 ? BLUE[1] : BLUE[0]),
});

/** The anchor off the barge, lying as it lies: the ring of it at the front, the flukes behind. */
export const ANCHOR = { ring: 1.4, long: 17 };
const anchor = () => ({
  K: 1.4, box: [-8.6, 8.6, 0, 6.6, -19.4, 2.8], blend: 0.5, core: IRON[0],
  shapes: [
    hoop('ring', [0, 1.1, ANCHOR.ring], 1.5, 0.5, 'y', H), path('iron', [[0, 1.3, -0.4], [0, 1.4, -15.4]], 0.95, 1.25), path('iron', [[-6, 1.2, -3], [0, 1.4, -3], [6, 1.2, -3]], 0.7, 0.7), ...both((s) => ell('iron', [s * 6.2, 1.2, -3], 1.1)),
    path('iron', [[-7, 1.6, -10.6], [-5, 1.4, -14.4], [0, 1.3, -16.4], [5, 1.4, -14.4], [7, 1.6, -10.6]], 1.1, 1.1),
    ...both((s) => ({ tag: 'iron', hard: true, d: (x, y, z) => max(abs(s * x - 6.7) + 0.62 * abs(z + 10.4) - 2.1, abs(y - 1.6) - 0.62) })),
    path('weed', [[-2.4, 2.4, -3.4], [0.6, 2.9, -5.6], [2.2, 2.2, -8], [1.2, 1.4, -11]], 0.8, 0.4, H), path('weed', [[-1, 2.6, -13.6], [-3.6, 2.6, -14.6], [-6, 2.4, -12]], 0.8, 0.4, H), path('weed', [[5.2, 2.2, -13.4], [6.6, 1.2, -16], [6, 0.7, -18.6]], 0.7, 0.3, H),
    ...[[0.9, 2.6, -12.4], [-0.6, 2.7, -15.4], [3.4, 2.5, -15], [-4.4, 2.6, -14]].map((c) => ell('pearl', c, 0.8, H)),
  ].map((o) => cut(o, (x, y) => 0.02 - y)),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'pearl') return pearlC(q);
    if (tag === 'weed') return toneAt(WEED, lit(q, 0.12));
    const n = vnoise(x * 0.7, y * 0.7, z * 0.7, 1411);
    return n > 0.68 ? toneAt([0x4a2a18, 0x7a4424, 0xa8683a], lit(q)) : toneAt(IRON, lit(q, 0.06, silver));
  },
});
/** A link of the chain, its long way along z; and what it is made fast to her with. */
export const LINK = 2.5;
const link = () => ({
  K: 1.9, box: [-1.3, 1.3, -0.62, 0.62, -2, 2], blend: 0.1, core: IRON[0],
  shapes: [{ tag: 'iron', hard: true, d: (x, y, z) => hypot(hypot(max(0, abs(z) - 0.85), x) - 0.78, y) - 0.42 }],
  paint: (q) => (q.d > 0 ? 0 : toneAt(IRON, lit(q, vnoise(q.x, q.y, q.z, 1413) > 0.6 ? 0.2 : 0.08, silver))),
});
const shackle = () => ({
  K: 2, box: [-2.4, 2.4, -1.2, 1.2, -3.8, 2.2], blend: 0.2, core: IRON[0],
  shapes: [hoop('iron', [0, 0, 0], 1.35, 0.5, 'y', { hard: true, h: 0.9 }), hoop('ring', [0, 0, -2.4], 0.85, 0.36, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : abs(q.y) > 0.6 && q.tag === 'iron' ? IRON[4] : toneAt(IRON, lit(q, 0.08, silver))),
});

/* ------------------------------------------------------------ what there is many of ------------------------------------------------------------ */

/** Gold ones, out of the pond in the castle garden. */
const fish = () => ({
  K: 2, box: [-0.9, 0.9, -1.6, 1.8, -3.6, 2.8], blend: 0.3, core: 0x8aa4b4,
  shapes: [ell('fish', [0, 0, 0.3], [0.68, 1.15, 2.3]), { tag: 'fin', hard: true, d: (x, y, z) => max(abs(x) - 0.26, abs(y) - 0.3 - 0.75 * (-z - 1.6), z + 1.5, -3.5 - z) }, { tag: 'fin', hard: true, d: (x, y, z) => max(abs(x) - 0.26, y - 1.7 - 0.4 * z, 0.6 - y, abs(z) - 1) }],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fin') return 0xf6c466;
    if (q.z > 1.2 && abs(q.y - 0.2) < 0.34 && abs(q.nx) > 0.5) return DARK;
    return q.y > 0.5 ? 0xb8541c : q.y < -0.6 ? 0xffe6b0 : 0xf08a2c;
  },
});
/** One of those that went down with her: what there is of her above the floor, standing at its own foot. */
export const REACH = 18;
const up = (s) => ({ ...s, d: (x, y, z) => s.d(x, REACH - 4.4 - y, -z), ...(s.along && { along: (x, y, z) => s.along(x, REACH - 4.4 - y, -z) }) });
const grasp = () => ({
  K: 1.5, box: [-3.8, 3.8, 0, 18.6, -3.6, 3.6], blend: 0.5, core: SKIN[1],
  shapes: [
    ...palm(1, 1.05).map(up), loft('skin', 'y', [[0, 0, 0, 1.7, 1.7, 1.7], [6, 0, 0, 1.55, 1.6, 1.6], [12.4, 0, 0, 1.05, 1.1, 1.1]]), hoop('pearl', [0, 11.2, 0], 1.25, 0.42, 'y', H),
    worked(loft('lace', 'y', [[0, 0, 0, 3.2, 3.2, 3.2], [3, 0, 0, 2.6, 2.6, 2.6], [6.6, 0, 0, 1.9, 1.9, 1.9]], H), (x, y, z) => 0.3 * sin(atan2(x, z) * 7)),
  ].map((o) => cut(o, (x, y) => 0.02 - y)),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'pearl') return PEARL[2];
    if (q.tag === 'lace') return q.y > 5.8 ? LACE[5] : q.y < 1.6 ? SILK[2] : laceC(q, -0.1);
    return q.tag === 'finger' && q.y > 16.6 ? LIPS[2] : skinC(q, 0.06);
  },
});
/** A piece of a wave, breaking toward +z. */
export const CREST = { wide: 7, high: 7.4 };
const CURL = sheetOf('water', [[-0.4, -5.6], [1, -3.6], [3.4, -1.8], [5.8, -0.6], [7, 1.2], [6.9, 3], [5.6, 4.1], [4.4, 3.9]], (s) => CREST.wide * (1 - 0.5 * ramp01(0.55, 1, s)), { thick: 0.72, fold: (x, s) => 0.4 * sin(x * 1.4 + s * 5) });
const crest = () => ({
  K: 1.12, box: [-7.4, 7.4, 0, 9, -7, 5.6], blend: 0.1, skin: 99, core: SEA[4],
  shapes: [cut(CURL, (x, y) => 0.02 - y)],
  paint(q) {
    if (q.d > 0) return 0;
    const f = CURL.find(q.x, q.y, q.z);
    const n = vnoise(q.x * 0.5, f.s * 7, 1, 1417);
    if (f.s > 0.72 + 0.16 * n) return SEA[n > 0.6 ? 0 : 1];
    return n > 0.7 ? SEA[2] : n > 0.44 ? SEA[3] : SEA[4];
  },
});
/** A ring going out: of water, or of what she is saying. As wide as one unit; it is stretched. */
const ring = () => ({
  K: 1, box: [-11, 11, 0, 1, -11, 11], blend: 0.1, skin: 99, core: SEA[2],
  shapes: [{ tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 10) - 0.62, abs(y - 0.5) - 0.5) }],
  paint: (q) => (q.d > 0 ? 0 : wrap(atan2(q.x, q.z) * 5, 1) < 0.24 ? 0 : hypot(q.x, q.z) > 10.1 ? SEA[1] : SEA[2]),
});
/** The top of the water, from under it. */
export const LIGHT = 15;
const surface = () => ({
  K: 1.2, box: [-15.8, 15.8, 0, 0.84, -15.8, 15.8], blend: 0.1, skin: 99, core: SEA[2],
  shapes: [{ tag: 'light', hard: true, d: (x, y, z) => max(y - 0.8, hypot(x, z) - LIGHT * (0.9 + 0.1 * sin(atan2(x, z) * 5))) }],
  paint(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.x, q.z);
    const n = abs(vnoise(q.x * 0.34, 1, q.z * 0.34, 1419) - 0.5) + abs(vnoise(q.x * 0.21 + 9, 1, q.z * 0.21, 1421) - 0.5) * 0.7;
    if (r > 6 && n > 0.16 + 0.1 * (r / LIGHT)) return n > 0.34 ? 0 : SEA[3];
    return n < 0.07 ? SEA[0] : SEA[r < 7 ? 1 : 2];
  },
});

const ONCE = { chest, hips, gown, train, veil, head, jaw, tears, hair, crown, candles, flame, flowers, blue, anchor, link, shackle, fish, grasp, crest, ring, surface };
const SIDES = { arm, fore, cuff, hand, thigh, shin, foot };
let form = null;
export function evaineForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], EVAINE_U, list));
}
