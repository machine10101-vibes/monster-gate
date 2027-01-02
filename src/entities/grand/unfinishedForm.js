import { carveForm, clamp01, ell, hoop, joinForms, loft, path, toneAt, vnoise } from '../giantForm.js';
import { cut, eyeC, fist, lit, sheet, skull, worked } from '../manForm.js';
import { FLAME, FOXED, GILT, GRAPHITE, INK, LEATHER, PAPER, RED, RIBBON, SHADE, WASH, blot, ink, page, paper, pleat, word, written } from './inkPaint.js';

/**
 * The Unfinished Author, carved in pieces. One half of them is done, on the side of the hand that they write with: the robe is the manuscript, in three layers, and every layer of it
 * corrected; its hem is in the ink, and the ink is going up it. The other half is only drawn. That is lines standing in the air, where the edge of something was going to be, and
 * some shading; so each piece that goes across the middle is two, one that is there and one that is pencil (`...Drawn`).
 *
 * In units of AUTHOR_U metres; they are on the man's rig, a good deal taller and thinner than one.
 */
export const AUTHOR_U = 0.04;
export const AUTHOR_BONES = { hip: 26, waist: 1.5, neck: [0, 15.6, 1.1], shoulder: [6.5, 12.6, -0.1], arm: 10, grip: 10.4, wrist: 9, leg: [2.4, 0, 0], thigh: 12.2, shin: 11.4, sole: 2.8 };
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const H = { hard: true };
const SKIN = [0x24160f, 0x44301f, 0x664a34, 0x886850, 0xa4846a, 0xbe9f86];
const HAIR = [0x242220, 0x403d3a, 0x5c5854, 0x7a756e, 0x98928a, 0xb4aea4];
const skin = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.54, top: 0.2, front: 0.1, fold: 0.5, mottle: 0.12, size: 1.6 }));
const hair = (q, more = 0) => toneAt(HAIR, lit(q, more + 0.16 * sin(q.x * 3.4 + q.y * 0.5 + q.z * 2), { fold: 0.4 }));

/* ------------------------------ where the one half stops ------------------------------ */

/** How far over to the drawn side what is there goes, at a height and a depth: it stops where they stopped. */
const edge = (y, z, seed = 0) => -0.5 + 1.5 * (vnoise(y * 0.45, z * 0.4, seed, 1501) - 0.5) + 0.7 * (vnoise(y * 1.3, z * 1.3, seed, 1503) - 0.5);
const there = (s, seed) => cut(s, (x, y, z) => edge(y, z, seed) - x);
const wanting = (s, seed) => ({ ...sheet(s, 0.36), d: (x, y, z) => max(abs(s.d(x, y, z)) - 0.36, x - edge(y, z, seed) + 0.5) });
/** The inside of what is there, where it stops: paper, and nothing on it but the shading. */
const bare = (q, seed = 0) => q.nx < -0.55 && q.x < edge(q.y, q.z, seed) + 0.9 && (pleat(q.y + q.z * 0.8, 1.5) > 0.62 ? GRAPHITE[2] : paper(q, -0.02));

/** One line of a pencil: at `v` near 0, as wide as that; and it is pressed harder in some places than in others. */
const line = (v, w = 0.3) => abs(v) < w;
const lead = (q, more = 0) => GRAPHITE[2 + floor(3.4 * clamp01(vnoise(q.x * 0.5, q.y * 0.34, q.z * 0.5, 1505) * 0.9 + more))];
const shaky = (q, by = 0.5) => by * (vnoise(q.y * 0.3, q.z * 0.2, 2, 1507) - 0.5) * 2;
/** Shading: strokes side by side, aslant, and only where it is dark. */
const hatch = (u, v, each = 1.5) => pleat(u + v * 0.9, each) > 0.66;

/* ------------------------------ the robe ------------------------------ */

const turn = (x, z) => atan2(x, z);
/** A page of it: which, how far across it (-0.5 to 0.5); `n` of them round, one layer not over the joins of the last. */
const pages = (a, n, layer) => { const t = (a / (2 * PI)) * n + layer * 0.5 + 0.25; return [floor(t), t - floor(t) - 0.5]; };
const hash = (i, j) => vnoise(i * 3.7 + 0.5, j * 5.3 + 0.5, 0.5, 1509);

const TRUNK = loft('robe', 'y', [[-3, 0, 0, 4.8, 3.9, 3.9], [0, 0, 0, 4.6, 3.7, 3.7], [4, 0, 0.1, 5, 4, 4], [9, 0, 0.1, 6, 4.3, 4.6], [12.4, 0, -0.2, 6.3, 4, 4.6], [14.6, 0, 0, 4.4, 3.4, 3.9], [16.4, 0, 0.6, 2.7, 2.7, 2.8]]);
/** The layers on their chest: [how far down it comes, how far out it is, how many pages to it]. */
const TIERS = [[9.4, 1.5, 9], [4, 0.9, 9], [-3.4, 0.3, 9]];
const tierEnd = (k, a) => { const [i, t] = pages(a, TIERS[k][2], k); return TIERS[k][0] + 1.5 * (hash(i, k) - 0.5) * 2 + 1.6 * t * (hash(i, k + 5) - 0.5); };
const chestShapes = () => TIERS.map(([, out, n], k) => ({
  tag: `tier${k}`, ...H,
  d: (x, y, z) => { const a = turn(x, z); const [, t] = pages(a, n, k); return max(TRUNK.d(x, y, z) - out - 0.3 * (0.5 - abs(t)) - (k < 2 ? 0.05 * (TIERS[k][0] + 5 - y) : 0), tierEnd(k, a) - y); },
}));
const TIES = [10.9, 7.2, 3.2];
const tied = (x, y, z) => { let best = 9; for (const t of TIES) best = min(best, abs(y - t - 0.3 * abs(x) * (z > 0 ? 1 : 0.2))); return best; };
const LINE = 2.5;
/** Paint for a page on them: written, and gone over in red; `soak`: how far the ink has got. */
const sheetC = (q, a, n, layer, r, { soak = 0, struck = false } = {}) => {
  const [i, t] = pages(a, n, layer);
  const wide = ((2 * PI) / n) * r;
  const u = (t + 0.5) * wide;
  if (soak > 0.62) return ink(q, 0.04, soak < 0.8 ? 0.3 : 0);
  if (soak > 0.46) return toneAt(INK, 0.66);
  if (abs(t) > 0.5 - 0.32 / wide) return toneAt(FOXED, 0.22);
  const old = hash(i, layer + 9);
  const at = ((q.y / LINE) % 1 + 1) % 1;
  const body = u > 0.9 && u < wide - 0.7;
  const red = hash(floor(q.y / LINE) + i * 7, layer + 20);
  if (body && red > (struck ? 0.5 : 0.78) && at > 0.24 && at < 0.45) return red > 0.62 ? RED[3] : WASH[2];
  return body && written(u + i * 30, q.y + LINE * 30, { line: LINE, seed: i + layer * 40, tall: 0.3 }) ? WASH[old > 0.5 ? 3 : 4] : body ? paper(q, 0.08 + (old - 0.5) * 0.2 - soak * 0.5, old > 0.66 ? FOXED : PAPER) : paper(q, 0.04 - soak * 0.5, old > 0.66 ? FOXED : PAPER);
};
/** A bottle of ink, with its cork out and hung round the neck of it. */
const bottle = ([x0, y0, z0], k) => [
  { tag: 'glass', ...H, d: (x, y, z) => { const r = hypot(x - x0, z - z0) / k, v = (y - y0) / k; return max(r - (v < 1.5 ? 1.7 : 1.7 - (v - 1.5) * 1.6), -v, v - 2.5) * k * 0.9; } },
  { tag: 'lip', ...H, d: (x, y, z) => max(abs(hypot(x - x0, z - z0) / k - 0.72) - 0.3, abs((y - y0) / k - 3) - 0.6) * k },
];
const glass = (q) => (q.tag === 'lip' ? (q.ny > 0.6 ? INK[5] : toneAt(INK, 0.66)) : q.ny > 0.5 ? INK[5] : ink(q, 0.16 + 0.2 * max(0, q.nx)));

const chest = () => ({
  K: 2, box: [-2.2, 9.6, -5.4, 18.4, -8, 9], blend: 0.3, core: PAPER[1],
  shapes: [
    ...chestShapes().map((s) => there(s, 1)),
    there({ tag: 'collar', ...H, d: (x, y, z) => { const a = turn(x, z - 0.4); return max(abs(hypot(x, z - 0.4) - 3.1 - 0.34 * (y - 14)) - 0.5, 14 - y, y - 16.6 - 1.4 * clamp01(abs(a) - 0.5)); } }, 1),
    there({ tag: 'tie', ...H, d: (x, y, z) => max(TRUNK.d(x, y, z) - 2.2 - 0.05 * max(0, 9 - y), tied(x, y, z) - 0.46) }, 1),
    ...[0.2, 1].map((s, i) => path('tie', [[1.2, TIES[1] + 0.4, 6.4], [2 + s, TIES[1] - 1.4, 7], [1.6 + s * 1.6, TIES[1] - 4 - i, 6.8]], 0.45, 0.4, H)), ell('tie', [1, TIES[1] + 0.4, 6.3], [0.9, 0.7, 0.8], H),
    ...bottle([4.4, 6.6, 5.2], 0.9), path('tie', [[4.4, 9.2, 5.6], [3.4, 12.4, 4.8], [2.4, 15, 3.4]], 0.34, 0.34, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'glass' || tag === 'lip') return glass(q);
    const off = bare(q, 1);
    if (off) return off;
    if (tag === 'tie') return toneAt(INK, lit(q, 0.02) * 0.8);
    if (tag === 'collar') return pleat(turn(x, z - 0.4) * 4, 1.6) > 0.8 ? toneAt(FOXED, 0.24) : paper(q, 0.02);
    const k = +tag[4];
    const a = turn(x, z);
    return y < tierEnd(k, a) + 0.45 ? toneAt(FOXED, 0.3) : sheetC(q, a, TIERS[k][2], k, 6.4, { soak: 0 });
  },
});
const chestDrawn = () => ({
  K: 2, box: [-9.6, 1.6, -5.4, 18.4, -8, 9], blend: 0.2, core: 0,
  shapes: [wanting({ tag: 'line', d: (x, y, z) => TRUNK.d(x, y, z) - 1 }, 1)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = turn(x, z);
    const s = shaky(q, 0.1);
    // The side of it; where the layers would have come to; the folds.
    if (line(a + 1.5 + s, 0.07) || line(y - 15.6, 0.34) || [9.6, 4.2, -2.4].some((v) => line(y - v - 0.9 * sin(a * 4 + v) - s * 4, 0.32))) return lead(q, 0.3);
    if (y < 9 && [-0.52, -1, -2.1, -2.7].some((v) => line(a - v - s - 0.03 * (y - 4), 0.05))) return vnoise(q.y * 0.3, v4(a), 0, 1511) > 0.3 ? lead(q) : 0;
    if (abs(tied(x, y, z)) < 0.3 && z > 0) return RED[3];
    if ((a < -2 || (a > -0.9 && y < 8 && y > 1)) && hatch(a * 6, y, 1.9) && vnoise(a * 2, y * 0.3, 3, 1513) > 0.42) return lead(q, -0.2);
    return 0;
  },
});
const v4 = (a) => floor(a * 2);

const hips = () => ({ K: 1.4, box: [-1, 5.4, -6, 2.8, -5, 5], blend: 0.4, core: PAPER[0], shapes: [there(loft('robe', 'y', [[-6, 0, 0, 4.4, 3.9, 4], [2.4, 0, 0, 4, 3.3, 3.3]]), 1)], paint: (q) => (q.d > 0 ? 0 : paper(q, -0.24)) });

const HEM = -24;
const BELL = loft('robe', 'y', [[HEM - 2, 0, -1.6, 10.8, 9.2, 12], [-18, 0, -1, 9, 7.9, 9.8], [-10, 0, -0.3, 7.1, 6.1, 7], [-3, 0, 0, 5.4, 4.6, 4.8], [1.6, 0, 0, 4.7, 3.9, 3.9]]);
const LONG = [[-6.6, 1.9, 9], [-14.6, 1.1, 10], [HEM, 0.2, 11]];
const longEnd = (k, a) => { const [i, t] = pages(a, LONG[k][2], k); return LONG[k][0] + (k < 2 ? 2.6 : 1) * (hash(i, k + 30) - 0.5) + 1.8 * t * (hash(i, k + 35) - 0.5); };
const SKIRT = LONG.map(([, out, n], k) => ({
  tag: `long${k}`, ...H,
  d: (x, y, z) => { const a = turn(x, z); const [i, t] = pages(a, n, k); return max(abs(BELL.d(x, y, z) - out * clamp01((1.6 - y) / 5) - 0.5 * cos(t * PI) - 0.5 * (hash(i, k + 40) - 0.3) * clamp01(-y / 12)) - 0.5, y - 1.3, longEnd(k, a) - y); },
}));
const marker = (y) => 2 + 0.7 * sin(y * 0.34);
const soaked = (x, y, z) => { const a = turn(x, z); return clamp01((-y - 8.4 + 7 * (vnoise(a * 3.4, y * 0.1, 1, 1515) - 0.5) + 3 * (vnoise(a * 9, y * 0.2, 2, 1517) - 0.5)) / 9); };
const skirts = () => ({
  K: 1.8, box: [-2.2, 13.6, HEM - 1.6, 2, -15, 12.4], blend: 0.2, core: PAPER[0],
  shapes: [
    ...SKIRT.map((s) => there(s, 2)),
    // A ribbon, to mark how far they had got.
    { tag: 'marker', ...H, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 2.6 - 0.05 * max(0, y + 12)) - 0.5, abs(x - marker(y)) - 0.95, -z, y - 1, -19 + abs(x - marker(y)) * 1.1 - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'marker') return toneAt(RED, lit(q, 0.06 + 0.1 * sin(y * 0.9)));
    const a = turn(x, z);
    const k = +tag[4];
    if (BELL.d(x, y, z) < -0.1 - 0.1 * k && k === 2) return y < -14 ? INK[1] : SHADE;
    if (q.nx < -0.7 && x < edge(y, z, 2) + 0.8) return GRAPHITE[3];
    const soak = soaked(x, y, z);
    if (y < longEnd(k, a) + 0.5) return soak > 0.4 ? INK[4] : toneAt(FOXED, 0.3);
    return sheetC(q, a, LONG[k][2], k + 3, 8 - y * 0.16, { soak, struck: true });
  },
});
const skirtsDrawn = () => ({
  K: 1.8, box: [-13.6, 1.6, HEM - 1.6, 2, -15, 12.4], blend: 0.2, core: 0,
  shapes: [wanting({ tag: 'line', d: (x, y, z) => max(BELL.d(x, y, z) - 0.9, HEM - y) }, 2)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = turn(x, z);
    const s = shaky(q, 0.06);
    const on = (v, seed, least) => vnoise(v * 0.2, seed, 1, 1519) > least;
    if (line(a + 1.56 + s, 0.045)) return lead(q, 0.4);
    if (line(y - HEM - 1 - 0.5 * sin(a * 7), 0.4)) return lead(q, 0.3);
    if (line(y + 6.4 - 0.8 * sin(a * 5), 0.34) || (line(y + 14.4 - 0.9 * sin(a * 6 + 1), 0.34) && on(a * 12, 3, 0.36))) return lead(q);
    // Folds: long lines, and they are not all finished.
    for (let i = 0; i < 8; i++) { const v = -0.34 - i * 0.37; if (i !== 3 && line(a - v - s - 0.02 * sin(y * 0.3 + i), 0.036) && y < -1 - (i % 3) * 4 && on(y, i, i % 2 ? 0.42 : 0.28)) return lead(q, i % 2 ? -0.1 : 0.2); }
    if (((a < -2.1 && y < -4) || (a > -1.1 && a < -0.5 && y < -15)) && hatch(a * 9, y, 2.2) && vnoise(a * 2, y * 0.2, 5, 1521) > 0.44) return lead(q, -0.2);
    // And a correction.
    if (z > 0 && line(hypot((a + 0.86) * 7, y + 10.6) - 2.4 - s * 4, 0.3)) return RED[3];
    return 0;
  },
});

/* ------------------------------ their head ------------------------------ */

const EYE = [1.55, 4.5, 3.9];
const HOOD = { c: [0, 5.3, -1.1], r: [5.3, 6, 6] };
const hoodD = (x, y, z) => { const t = max(0, y - 8); const k = hypot((x - HOOD.c[0]) / (HOOD.r[0] - t * 0.5), (y - HOOD.c[1]) / HOOD.r[1], (z - HOOD.c[2] + t * 0.5) / HOOD.r[2]); return (k - 1) * 5.2; };
const hooded = (x, y, z) => { const a = atan2(z + 1, y - 4); return hoodD(x, y, z) - 0.5 * abs(((a * 2.6) % 1 + 1) % 1 - 0.5); };
/** Open before the face, and down over their shoulders. */
const hood = { tag: 'hood', ...H, d: (x, y, z) => max(abs(hooded(x, y, z)) - 0.62, (z - 1.7 - 0.67 * max(0, y - 6)) * 0.8, 0.2 - y) };
const plume = (a, lean, long, n0) => { const [dx, dy, dz] = [a * 0.9, 0.8, -lean]; const n = hypot(dx, dy, dz); const d = [dx / n, dy / n, dz / n]; const p = [3.2, 9.4 - a, -3.6 + n0 * 1.6]; return { tag: `plume${n0}`, ...H, d: (x, y, z) => { const v = [x - p[0], y - p[1], z - p[2]]; const t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; const s = hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t); const w = t < 1.6 ? 0.42 : 1.5 * min(1, (t - 1.4) / 2, (long - t) / 5) + 0.3; const thin = abs((v[0] - d[0] * t) * d[1] - (v[1] - d[1] * t) * d[0]); return max((s - w) * 0.8, (w > 0.5 ? thin : 0) - 0.5, -2 - t, t - long); }, at: (x, y, z) => (x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2] }; };
const PLUMES = [plume(0.6, 2.4, 13, 0), plume(1.3, 0.9, 12, 1), plume(2.6, 0.3, 10, 2)];
const beard = loft('beard', 'y', [[-9, 0.4, 5.4, 0.3, 0.3, 0.3], [-5, 0.2, 5, 1.1, 0.8, 0.7], [-1, 0, 4, 2, 1.1, 1], [1.6, 0, 2.6, 2.5, 1.2, 1.4], [3, 0, 1.6, 2.6, 0.9, 1]]);
const head = () => ({
  K: 2.4, box: [-2, 7.4, -9.6, 21.5, -15, 7], blend: 0.5, core: SKIN[2],
  shapes: [
    ...skull({ nose: 1.5, brow: 1.2 }).map((s) => there(s, 3)), path('skin', [[0, -2, 0], [0, 3, 0]], 2, 2),
    ell('lid', [EYE[0], EYE[1] - 0.95, 3.3], [1, 0.42, 0.6], H),
    there(worked(beard, (x, y) => 0.26 * sin(x * 4 + y * 0.7)), 3), path('brows', [[0.5, 5.9, 3.5], [1.8, 6.2, 3.5], [3.1, 5.2, 2.6]], 0.55, 0.35, H), path('beard', [[0.3, 2.7, 4.1], [1.7, 2.1, 3.9], [2.7, 0.3, 3.3]], 0.62, 0.34, H),
    ...[0, 1, 2].map((i) => path('beard', [[3.1, 6.2 - i * 1.4, 0.8], [3.9, 4 - i * 1.3, 1.3], [3.7, 1.6 - i * 1.2, 2]], 0.6, 0.3, H)),
    there(hood, 3), ...PLUMES,
    hoop('wire', EYE, 1.45, 0.34, 'z', H), path('wire', [[EYE[0] - 1.4, EYE[1], 3.9], [0.1, EYE[1] + 0.3, 4.1]], 0.3, 0.3, H), path('wire', [[EYE[0] + 1.4, EYE[1], 3.9], [3.8, EYE[1] + 0.2, 0.6]], 0.3, 0.3, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'wire') return toneAt(GILT, lit(q, 0.16));
    if (/^plume/.test(tag)) { const t = PLUMES[+tag[5]].at(x, y, z); return t < 2 || q.d < -0.9 ? PAPER[4] : pleat(t * 1.3 + abs(x) * 0.8, 1.7) > 0.78 ? INK[1] : t > 8.6 ? toneAt(INK, 0.5) : toneAt(INK, lit(q, 0.3)); }
    if (tag === 'beard' || tag === 'brows') return hair(q, tag === 'brows' ? 0.1 : 0);
    const off = bare(q, 3);
    if (off) return off;
    if (tag === 'hood') {
      if (hooded(x, y, z) < -0.1) return SHADE;
      if (z > 1 + 0.66 * max(0, y - 6)) return toneAt(FOXED, 0.34);
      const a = atan2(z + 1, y - 4);
      return pleat(a * 2.6, 1) > 0.88 ? toneAt(FOXED, 0.2) : abs(x) > 2 && written(a * 8 + 40, x + 40, { line: 1.8, seed: 77 }) ? INK[3] : paper(q, 0.02);
    }
    if (tag === 'lid') return skin(q, -0.2);
    if (z > 1.6 && tag === 'skin') {
      const e = eyeC(x, y, { at: [EYE[0], EYE[1] - 0.1], wide: 0.85, high: 0.44, iris: 0x2a3448, white: 0xb8ac98 });
      if (e && x > 0) return e;
      // It has been a long time. Lines across the brow, and under the eye.
      if ((y > 6 && pleat(y + 0.1 * x * x, 0.95) > 0.66 && x < 2.6) || (abs(y - 3.3 + 0.2 * (x - 1.5) ** 2) < 0.2 && x > 0.6 && x < 2.7)) return skin(q, -0.3);
    }
    if (tag === 'nose') return skin(q, 0.1);
    return hypot(x - 2.6, (y - 2.4) * 1.4, z - 2.6) < 0.9 ? INK[3] : skin(q, 0.04);
  },
});
const headDrawn = () => ({
  K: 2.4, box: [-7.4, 1.4, -5, 12.6, -8, 6.6], blend: 0.2, core: 0,
  shapes: [wanting({ tag: 'face', d: (x, y, z) => max(hypot(x / 3.5, (y - 4.6) / 4.5, (z + 0.1) / 4) - 1, -9) * 3.6 }, 3), { ...wanting(hood, 3), tag: 'hood', d: (x, y, z) => max(abs(hooded(x, y, z)) - 0.36, (z - 1.7 - 0.67 * max(0, y - 6)) * 0.8, 0.2 - y, x - edge(y, z, 3) + 0.5) }, { ...wanting(beard, 3), tag: 'beard' }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'beard') return pleat(x * 1.1 + y * 0.16, 1.1) > 0.6 && z > 2.6 && y < 1 ? lead(q, -0.1) : 0;
    if (tag === 'hood') {
      if (line(z - 1.2 - 0.67 * max(0, y - 6), 0.5)) return lead(q, 0.4);
      const a = atan2(z + 1, y - 4);
      if (line(x + 5 + 0.1 * (y - 5) ** 2, 0.5) || (pleat(a * 2.6, 1) > 0.9 && vnoise(a * 2, x * 0.4, 1, 1523) > 0.36)) return lead(q, 0.1);
      return z < -2 && hatch(x, y, 1.6) && vnoise(x * 0.3, y * 0.3, z * 0.3, 1525) > 0.5 ? lead(q, -0.2) : 0;
    }
    if (z < 0) return 0;
    // How anybody starts on a face: an egg, and a line for the eyes, and one for the nose. They had got the eye as far as where it goes.
    if (line(y - 4.5, 0.24) || line(y - 2.6, 0.22) || line(z - 0.5, 0.34)) return lead(q, 0.1);
    const e = hypot(x + 1.6, (y - 4.5) * 1.3);
    if (line(e - 1.05, 0.24)) return lead(q, 0.5);
    return abs(y - 1.3 + 0.1 * x) < 0.2 && x > -1.6 ? lead(q, 0.2) : 0;
  },
});
/** What is in the spectacle: a candle, a long way in. */
export const WICK_AT = [EYE[0], EYE[1] - 0.75, EYE[2] + 0.1];
const wick = () => ({ K: 4, box: [-1, 1, -0.4, 2.2, -0.6, 0.8], shapes: [{ tag: 'f', ...H, d: (x, y, z) => hypot(x / (0.62 * max(0.1, 1 - max(0, y - 0.5) / 1.6)), (y - 0.5) / (y > 0.5 ? 1.5 : 0.6), z / 0.44) * 0.5 - 0.5 }], paint: (q) => (q.d > 0 ? 0 : q.y > 1.1 ? FLAME[0] : q.y > 0.45 ? FLAME[1] : FLAME[2]) });

/* ------------------------------ their arms ------------------------------ */

const armR = () => ({
  K: 2, box: [-4, 4.4, -11.6, 3.4, -4, 4], blend: 0.4, core: PAPER[1],
  shapes: [worked(loft('robe', 'y', [[-11.4, 0, 0, 2.7, 2.8, 2.9], [-5, 0.1, 0, 2.5, 2.6, 2.6], [0, 0.2, 0, 2.8, 2.9, 2.9], [2.4, 0, 0, 1.9, 2, 2]]), (x, y, z) => 0.24 * sin(y * 1.5 + turn(x, z) * 2)), ...[[-1.6, 3.4], [-5.2, 3.1]].map(([y, r]) => ({ tag: 'flap', ...H, d: (x, v, z) => max(abs(hypot(x - 0.2, z) - r - 0.16 * (y - v)) - 0.44, v - y - 2.4, y - 1.4 + 0.7 * sin(turn(x, z) * 4 + y) - v) }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'flap' && hypot(q.x - 0.2, q.z) < 3 ? SHADE : sheetC(q, turn(q.x, q.z), 5, 8, 2.9, { soak: clamp01((-q.y - 5 + 3 * vnoise(q.x, q.y * 0.3, q.z, 1527)) / 9) })),
});
/** A wide sleeve that hangs off their elbow, black where it has been in everything; and the hand out of it. */
const cuffAt = (z) => -6.6 - 4 * clamp01((1.6 - z) / 6);
const foreR = () => ({
  K: 2, box: [-5, 5, -13.4, 3, -7.4, 4.6], blend: 0.4, core: INK[0],
  shapes: [
    loft('skin', 'y', [[-9.8, 0, 0, 1, 1.15, 1.1], [-5, 0, 0, 1.4, 1.5, 1.45], [0.6, 0, 0, 1.6, 1.7, 1.7]]),
    { tag: 'sleeve', ...H, d: (x, y, z) => { const k = clamp01(-y / 10); const zz = z + 2.4 * k * k; const a = turn(x, zz); return max(abs(hypot(x, zz * (1 - 0.24 * k)) - 2.7 - 1.2 * k - 0.24 * sin(a * 7) * k) - 0.46, y - 1.6, cuffAt(z) - 0.4 * sin(a * 9) - y); } }, ell('sleeve', [0, 0.6, 0], [2.7, 1.9, 2.8], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return y < -6.4 + 1.6 * sin(x * 2 + z) ? ink(q, 0.1, 0.3) : skin(q);
    const k = clamp01(-y / 10);
    if (tag === 'sleeve' && hypot(x, (z + 2.4 * k * k) * (1 - 0.24 * k)) < 2.6 + 1.2 * k) return INK[0];
    return y < cuffAt(z) + 1 ? INK[4] : ink(q, 0.06, 0.26);
  },
});
const handR = () => ({ K: 2.4, box: [-2.6, 2.6, -5, 2.6, -3, 3], blend: 0.5, core: INK[0], shapes: fist(1, 1).map((f) => (f.tag === 'finger' ? f : { ...f, tag: 'skin' })), paint: (q) => (q.d > 0 ? 0 : q.y > 0.9 || vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 1529) > 0.6 ? skin(q, q.tag === 'finger' ? 0.1 : 0) : ink(q, 0.16, 0.3)) });

/** Where the other one ought to go: two sides to it, and how it would go round; and it stops before there is a hand. */
const limb = (rows, rings, long) => () => {
  const s = loft('line', 'y', rows);
  return {
    K: 2, box: [-5, 5, rows[0][0] - 0.6, 3.6, -5, 5], blend: 0.1, core: 0, shapes: [sheet(s, 0.36)],
    paint(q) {
      if (q.d > 0) return 0;
      const a = turn(q.x, q.z);
      const w = 0.12 * sin(q.y * 0.9 + 1);
      const r = hypot(q.x, q.z);
      const fades = vnoise(q.y * 0.5, v4(a), 7, 1531) > clamp01((-q.y - long) / 4) * 0.9;
      if (fades && [PI / 2, -PI / 2, 0.3].some((v, i) => line((a - v - w) * r, 0.34) && (i < 2 || vnoise(q.y * 0.4, 1, 1, 1533) > 0.4))) return lead(q, 0.36);
      if (rings.some((y) => line(q.y - y - 0.3 * q.z * 0.5, 0.28))) return lead(q, -0.1);
      return fades && (a < -1.7 || a > 2.6) && hatch(a * r, q.y, 1.7) ? lead(q, -0.2) : 0;
    },
  };
};
const armL = limb([[-10.6, 0, 0, 2.3, 2.4, 2.4], [-5, 0, 0, 2.4, 2.5, 2.5], [0, -0.2, 0, 2.8, 2.9, 2.9], [3, 0, 0, 1.5, 1.6, 1.6]], [-0.4, -5.4, -10.2], 20);
const foreL = limb([[-9.6, 0, 0, 2.9, 2.8, 3.8], [-4, 0, 0, 2.6, 2.6, 2.9], [1, 0, 0, 2.3, 2.4, 2.4]], [-3.8], 6);
/** And a ring, in dashes, round where that would be. */
const handL = () => ({ K: 2, box: [-3.4, 3.4, -4.4, 3.4, -0.6, 0.6], shapes: [{ tag: 'n', ...H, d: (x, y, z) => abs(z) - 0.3 }], paint: (q) => (q.d <= 0 && line(hypot(q.x, (q.y + 0.6) * 0.86) - 2.6, 0.36) && pleat(atan2(q.x, q.y), 0.7) > 0.4 ? RED[4] : 0) });
/** The note, and the arrow from it to where that would be. */
const NOTE = word('hand?');
const note = () => ({
  K: 2, box: [-15.4, 1.6, -8, 4, -0.6, 0.6], shapes: [{ tag: 'n', ...H, d: (x, y, z) => abs(z) - 0.3 }],
  paint(q) {
    if (q.d > 0) return 0;
    const [u, v] = [(q.x + 15) * 2, (q.y + 7) * 2];
    if (u > 0 && u < NOTE.w && v > 0 && v < 7) return NOTE.ink(u, v) ? RED[4] : 0;
    // (It goes up and round.)
    const c = hypot(q.x + 5.4, q.y + 2.6);
    if (line(c - 4.4, 0.34) && q.y > -2.4 && q.x < -1.6) return lead(q, 0.4);
    return (q.y > -0.4 && q.y < 2.4 && (line(q.x + 1.4 + (q.y - 1) * 0.4, 0.32) || line(q.y - 1.9 + (q.x + 2) * 0.1, 0.32)) && q.x > -3.4 && q.x < 0.4) ? lead(q, 0.4) : 0;
  },
});

/* ------------------------------ under it all ------------------------------ */

const leg = (drawn) => () => ({ K: 1.4, box: [-2.4, 2.4, -13.4, 2, -2.4, 2.4], blend: 0.4, core: INK[1], shapes: [loft('leg', 'y', [[-13, 0, 0, 1.3, 1.35, 1.35], [1, 0, 0, 1.9, 1.9, 1.9]])], paint: (q) => (q.d > 0 ? 0 : drawn ? GRAPHITE[2] : INK[2]) });
const SOLE = -2.5;
/** An old carpet slipper, trodden down at the heel; and a drawing of the other one. */
const SLIPPER = [loft('shoe', 'z', [[-3, 0, -1.5, 1.5, 0.7, 1], [-1, 0, -1.2, 1.9, 0.9, 1.3], [1, 0, -0.8, 2.1, 1.7, 1.7], [4, 0, -1, 2.2, 1.4, 1.5], [6.4, 0, -1.2, 1.3, 0.8, 1.2]])];
const sole = (s) => cut(s, (x, y) => SOLE - y);
const footR = () => ({
  K: 2, box: [-2.8, 2.8, -3, 2, -4, 7.4], blend: 0.4, core: LEATHER[1],
  shapes: [path('skin', [[0, 1.4, -0.4], [0, -1, -0.4]], 1.2, 1.3), ...SLIPPER.map(sole), ell('bob', [0, 0.9, 2.4], [0.9, 0.7, 0.8], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? skin(q, -0.1) : q.tag === 'bob' ? RIBBON[3] : q.y < SOLE + 0.5 ? LEATHER[0] : q.z > 4.4 + sin(q.x * 2) ? ink(q, 0.1) : pleat(q.x + q.z, 1.6) > 0.8 || pleat(q.x - q.z, 1.6) > 0.8 ? LEATHER[2] : toneAt(LEATHER, lit(q, 0.1))),
});
const footL = () => ({
  K: 2, box: [-2.8, 2.8, -3, 2, -4, 7.4], blend: 0.1, core: 0, shapes: SLIPPER.map((s) => sheet(sole(s), 0.36)),
  paint: (q) => (q.d > 0 ? 0 : q.y < SOLE + 0.6 || line(q.x, 0.3) || line(q.z - 1, 0.3) || (q.z > 3.4 && hatch(q.x, q.z, 1.3)) ? lead(q, 0.2) : 0),
});

/* ------------------------------ what they write with ------------------------------ */

/** A quill as long as a lance. The point of it, the end of the plume, and where the plume starts; held at 0, its point along +y. */
export const QUILL = { point: 21, end: -29, vane: -4.6, wide: 4.6 };
const bent = (y) => -0.011 * max(0, -y - 2) ** 1.9;
const vane = (y) => { const t = (QUILL.vane - y) / (QUILL.vane - QUILL.end); return min(1, t * 4.4) * min(1, (1 - t) * 2.4) ** 0.7; };
const quill = () => ({
  K: 2, box: [-1.6, 1.6, QUILL.end - 1, QUILL.point + 0.6, -12, 6.4], blend: 0.2, core: PAPER[1],
  shapes: [
    { tag: 'shaft', ...H, d: (x, y, z) => hypot(x, z - bent(y)) - (y > 0 ? 0.95 : 0.95 * max(0.3, 1 + y / 34)) },
    { tag: 'nib', ...H, d: (x, y, z) => { const t = clamp01((y - 12.4) / (QUILL.point - 12.4)); const w = 1.5 * (1 - t ** 1.7) + 0.16; return max(hypot(x, z + 0.3) - max(0.34, w), (z < -0.2 - 1.3 * (1 - t) ? -9 : z - 0.9 + 0.6 * t), 12.4 - y, y - QUILL.point); } },
    hoop('band', [0, 12.3, 0], 1.15, 0.4, 'y', { h: 1.2, hard: true }),
    { tag: 'vane', ...H, d: (x, y, z) => {
      const v = z - bent(y);
      // The barbs go back from the quill, and there are gaps in them, for it is an old one.
      const s = y + abs(v) * 0.9;
      const w = vane(s) * (v > 0 ? QUILL.wide : QUILL.wide * 0.78);
      const split = vnoise(s * 0.55, v > 0 ? 3 : 8, 1, 1535) > 0.7 ? 1.5 : 0;
      return max((abs(x + 0.03 * v * v) - 0.42), abs(v) - w + split * clamp01(abs(v) / 2), y - QUILL.vane - 2, QUILL.end - y);
    } },
    ...[0, 1, 2, 3].map((i) => ell('down', [(i % 2 ? 0.7 : -0.7), QUILL.vane + 1.6 + i * 0.5, i < 2 ? 1 : -1], [0.7, 1.2, 0.8], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band') return toneAt(GILT, lit(q, 0.1));
    if (tag === 'nib') return y > 17.6 + sin(z * 3) ? ink(q, 0.2) : line(x, 0.24) && z > -0.4 ? SHADE : toneAt(GILT, lit(q, 0.1));
    if (tag === 'down') return HAIR[4];
    if (tag === 'shaft') return y > 9 ? ink(q, 0.1, 0.4) : toneAt(PAPER, lit(q, 0.14));
    const v = z - bent(y);
    const s = y + abs(v) * 0.9;
    const far = clamp01((QUILL.vane - s) / 20);
    return pleat(s, 1.3) > 0.74 ? toneAt(INK, 0.2) : toneAt(INK, 0.4 + 0.3 * far + (abs(v) > vane(s) * QUILL.wide - 1 ? 0.22 : 0) + (v > 0 ? 0.06 : -0.04));
  },
});
/** The ink bottle. It is never far away. */
export const WELL = { r: 5.1, h: 9.6 };
const well = () => ({ K: 1.8, box: [-6, 6, -0.4, 12.4, -6, 6], blend: 0.2, core: INK[0], shapes: [...bottle([0, 0, 0], 3), { tag: 'label', ...H, d: (x, y, z) => max(abs(hypot(x, z) - 5) - 0.5, abs(y - 2.6) - 1.7, abs(turn(x, z)) - 0.7, -z) }, path('drip', [[1.6, 9.6, 2.2], [2.6, 7, 3.6], [3.2, 4.6, 4.2]], 0.7, 0.5, H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'label' ? (written(turn(q.x, q.z) * 5 + 20, q.y + 20, { line: 1.5, seed: 3 }) ? INK[3] : paper(q, 0.04, FOXED)) : q.tag === 'drip' ? INK[4] : glass(q)) });

/* ------------------------------ what they let loose ------------------------------ */

/** A page, screwed up. */
const ball = () => ({ K: 1.7, box: [-6.4, 6.4, -6.4, 6.4, -6.4, 6.4], blend: 0.1, core: PAPER[1], shapes: [{ tag: 'b', ...H, d: (x, y, z) => hypot(x, y, z) - 4.2 - 2.6 * abs(vnoise(x * 0.34, y * 0.34, z * 0.34, 1537) - 0.5) * 2 - 0.5 * vnoise(x, y, z, 1539) }], paint: (q) => (q.d > 0 ? 0 : q.crease > 0.3 ? toneAt(FOXED, 0.24) : written(q.x + q.z * 0.4 + 30, q.y * 0.9 + q.z * 0.3 + 30, { line: 1.9, seed: 9 }) ? INK[3] : paper(q, 0.02)) });
/** A loose one. */
const leaf = () => ({ K: 1.6, box: [-5, 5, -1.4, 1.6, -7, 7], blend: 0.1, core: PAPER[1], shapes: [{ tag: 'l', ...H, d: (x, y, z) => max(abs(y - 0.9 * sin(z * 0.34 + x * 0.1)) - 0.34, abs(x) - 4.5, abs(z) - 6.4) }], paint: (q) => (q.d > 0 ? 0 : page(q, q.x + 20, q.z + 30, { line: 1.9, seed: 4 }, 0.06)) });
/** What is written on the floor for The End: lines of it, and the four words that stand. A stroke of the pen is 0.17 m across, and longer than that from top to bottom. */
const PEN = 4.25;
export const WORDS = ['THIS', 'IS', 'THE', 'END'];
const standing = (text) => () => { const W = word(text); const w = W.w * PEN; const [tall, k] = [6.9, 0.5]; return { K: k, box: [-w / 2 - 2, w / 2 + 2, -1, 5, -25, 25], shapes: [{ tag: 'w', ...H, d: (x, y, z) => max(abs(y - 1) - 2, -y - 0.5) }], paint: (q) => (q.d <= 0 && W.ink((q.x + w / 2) / PEN, (24 - q.z) / tall * 1) ? (q.ny > 0.5 ? INK[3] : INK[1]) : 0) }; };
export const SCRAWL = 66;
const scrawl = () => ({ K: 0.6, box: [-SCRAWL / 2, SCRAWL / 2, -1, 3, -24, 24], shapes: [{ tag: 's', ...H, d: (x, y) => abs(y) - 1 }], paint: (q) => (q.d <= 0 && written(q.x * 0.3 + 40, q.z * 0.13 + 30, { line: 2, seed: 21, tall: 0.5 }) ? INK[4] : 0) });
const stroke = () => ({ K: 0.6, box: [-SCRAWL / 2 - 4, SCRAWL / 2 + 4, -1, 5, -9, 9], shapes: [{ tag: 's', ...H, d: (x, y, z) => max(abs(y - 0.6) - 2, abs(z - 1.6 * sin(x * 0.1)) - 5 + 1.6 * vnoise(x * 0.3, 1, 1, 1541) * 2) }], paint: (q) => (q.d > 0 ? 0 : ink(q, 0.1)) });
const drop = () => ({ K: 1, box: [-11, 11, -11, 20, -11, 11], shapes: [{ tag: 'd', ...H, d: (x, y, z) => { const r = y < 0 ? 10 : 10 * max(0, 1 - y / 19) ** 0.8; return y < 0 ? hypot(x, y, z) - 10 : (hypot(x, z) - r) * 0.8; } }], paint: (q) => (q.d > 0 ? 0 : ink(q, 0.1)) });
/** The full stop, a metre across for every 25 of them. */
const stop = () => ({ K: 1, box: [-21, 21, -1, 3, -21, 21], shapes: [{ tag: 's', ...H, d: (x, y, z) => max(-blot(x, z, 20, { arms: 11, seed: 6, deep: 0.12 }), abs(y) - 1 - 0.7 * clamp01(1 - hypot(x, z) / 20)) }], paint: (q) => (q.d > 0 ? 0 : ink(q, 0.06)) });

let form = null;
export function unfinishedForm() {
  return (form ||= joinForms([], AUTHOR_U, [
    ['chest', chest], ['chestDrawn', chestDrawn], ['hips', hips], ['skirts', skirts], ['skirtsDrawn', skirtsDrawn], ['head', head], ['headDrawn', headDrawn], ['wick', wick],
    ['armR', armR], ['armL', armL], ['foreR', foreR], ['foreL', foreL], ['handR', handR], ['handL', handL], ['note', note],
    ['thighR', leg(false)], ['thighL', leg(true)], ['shinR', leg(false)], ['shinL', leg(true)], ['footR', footR], ['footL', footL],
    ['quill', quill], ['well', well], ['ball', ball], ['leaf', leaf], ...WORDS.map((w) => [w, standing(w)]), ['scrawl', scrawl], ['stroke', stroke], ['drop', drop], ['stop', stop],
  ].map(([id, spec]) => [id, () => carveForm(spec())])));
}
