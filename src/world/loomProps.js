import { bough, cushion, winding } from './fenKit.js';
import { BONES, skull } from './boneKit.js';
import { noise3, shoulder } from './formKit.js';
import { candle, lantern } from './furnish.js';
import {
  AMBER, BARK, BONE, CHITIN, CUT, DYE, GLEAM, GOLD, HONEY, IRON, JADE, LEAF, LINEN, MOSS, PALE, PAPER, PURPLE, SILK, SKIN, STONE, STRAW, TAU, UP, VELVET, VINE, WOOD,
  along, ball, bench, both, bundle, clamp, cross, dice, egg, go, hash3, lerp3, limb, mix, polar, ribbon, rubble, shade, shell, stay, sub, tape, thread, through, times, tone, unit, upright, weave,
  weaveFlat, weaveRound, web, wound,
} from './loomKit.js';

/**
 * What stands in the Loomdeep (src/world/loomdeep.js) and round the Silent Well above it: roots, silk by the acre, wax,
 * paper, amber and what has been put by in them, and the work of the first weavers under all of it. Its colours, its silk
 * and the weavers' bands are src/world/loomKit.js's: a unit is a metre, y 0 the floor, and what stands against a wall has
 * its back to -z.
 */

const Z = [0, 0, 1];
const SIDES = [-1, 1];
const bark = { tones: BARK, mossy: 0.12 };

/* ------------------------------------------------------------ roots, stone and silk ------------------------------------------------------------ */

/** A root as thick as an ox come down through the roof and gone on through the floor, silk to a man's height on it. */
export function buildRootPillar(seed, tall = 9) {
  const [K, , done] = bench(seed * 31 + 7);
  const h = dice(seed, 10);
  const mid = (y) => [Math.sin(y * 0.5 + seed) * 0.5, Math.cos(y * 0.43 + seed * 2) * 0.44];
  const pts = bough(K, times(7, (k) => { const y = (k / 6) * tall; const [x, z] = mid(y); return [x, y, z]; }), 1.1, 0.84, seed, { sides: 13, n: 2, ridge: 0.12, twist: 3, cap: 0x1c1510, ...bark });
  // Thinner roots have grown round it on their way down.
  for (let k = 0; k < 4; k++) winding(K, pts, (t) => 0.96 - t * 0.16, 0.55 + h(k, 1) * 0.3, 0.38, 0.24, seed * 5 + k, { start: k * 1.57 + h(k), ...bark, mossy: 0.3 });
  const [fx, fz] = mid(0);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + h(k, 2);
    bough(K, [[0.8, 1.25], [1.3, 0.42], [2.1, -0.08]].map(([r, y]) => [fx * (1.4 - r * 0.6) + Math.cos(a) * r, y, fz * (1.4 - r * 0.6) + Math.sin(a) * r]), 0.34, 0.12, seed * 7 + k, { sides: 6, n: 2, ...bark });
  }
  const top = (q) => 2.5 + Math.sin(q * TAU * 2 + seed) * 0.6 + Math.sin(q * TAU * 5 + seed * 2) * 0.35;
  const skin = upright(mid, (q, y) => 1.36 + Math.max(0, 1 - y / 1.2) ** 2 * 0.42 + Math.sin(q * TAU * 4 + y * 0.8 + seed) * 0.05, -0.02, top);
  wound(K, 16, 13, skin, seed, { tuck: 0.34, lift: 0.028 });
  // It is made fast higher up, and to the floor.
  for (let k = 0; k < 5; k++) {
    const q = (k + h(k, 3)) / 5;
    const [x, z] = mid(top(q) + 1.4);
    thread(K, [skin(q, 0.8, 0.03), skin(q + 0.03, 1, 0.03), [x + Math.cos(q * TAU + 0.3) * 1.2, top(q) + 1.4 + h(k, 4), z + Math.sin(q * TAU + 0.3) * 1.2]], (t) => 0.04 - t * 0.02);
    stay(K, skin(q + 0.1, 0.5), polar((q + 0.1) * TAU, 2.05, 0), 0.045);
  }
  return done();
}
/** A pillar of the old temple, wound to the capital, the weavers' band still to be read where the silk has slipped. */
export function buildWoundPillar(seed, tall = 8) {
  const [K, , done] = bench(seed * 37 + 11);
  const h = dice(seed, 11);
  const O = [0, 0, 0];
  const neck = tall - 1.12;
  K.of(SKIN.STONE).box(-1.05, 0, -1.05, 1.05, 0.26, 1.05, JADE[2]);
  K.turn(O, 'y', [[1.02, 0.26], [1.03, 0.36, JADE[3]], [0.94, 0.46, JADE[3]], [0.84, 0.5, JADE[1]], [0.86, 0.58, JADE[3]], [0.76, 0.66, JADE[2]]], { sides: 16 });
  const drums = times(5, (k) => 0.66 + ((neck - 0.66) * k) / 4);
  const thick = (y) => 0.74 - ((y - 0.3) / (tall - 1)) * 0.08;
  for (let k = 0; k < 4; k++) K.turn(O, 'y', [[thick(drums[k]) - 0.012, drums[k]], [thick(drums[k]), drums[k] + 0.03, STONE[1]], [thick(drums[k + 1]), drums[k + 1] - 0.03, STONE[2 + (k % 2)]], [thick(drums[k + 1]) - 0.012, drums[k + 1], STONE[1]]], { sides: 16 });
  // Eight leaves under its cap, their tips curled over.
  K.turn(O, 'y', [[0.68, neck], [0.76, neck + 0.05, GOLD[2], SKIN.BRASS], [0.76, neck + 0.12, GOLD[3], SKIN.BRASS], [0.68, neck + 0.16, JADE[1]], [0.74, neck + 0.5, JADE[1]], [0.98, neck + 0.84, JADE[2]]], { sides: 16 });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const [out, across] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
    const leaf = [[0.72, 0.14, 0.2], [0.8, 0.4, 0.3], [0.92, 0.66, 0.26], [1.1, 0.82, 0.18], [1.17, 0.7, 0.05]];
    shell(K, 2, 4, (i, j) => go(go([0, neck + leaf[j][1], 0], out, leaf[j][0] + (i === 1 ? 0.05 : 0)), across, (1 - i) * leaf[j][2]), (i, j) => tone(JADE, 0.5 + j * 0.1 - i * 0.06), { smooth: 0.5 });
  }
  K.of(SKIN.STONE).box(-1.06, tall - 0.3, -1.06, 1.06, tall + 0.02, 1.06, JADE[3], { skip: '' });
  // The silk, and what can be read where it has slipped: a tear that wanders down one side, held together here and there.
  const bare = (q, t) => {
    const off = Math.abs(((q - 0.3 * seed - 0.22 - Math.sin(t * 4 + seed) * 0.08 + 9.5) % 1) - 0.5);
    return t > 0.1 && t < 0.9 && Math.sin(t * 15 + seed * 2) > -0.62 && off < 0.09 + noise3(q * 6, t * 9, seed, 1311) * 0.07;
  };
  const skin = upright(() => [0, 0], (q, y) => thick(y) + 0.07, 0.6, neck + 0.02);
  wound(K, 16, 26, skin, seed, { bare, lift: 0.024 });
  for (let y = 2.2; y < neck - 0.9; y += 2.2) weaveRound(K, [0, 0], thick(y + 0.5) + 0.004, y, y + 0.95, 9, VINE, { stuff: SKIN.STONE, worn: (k) => ![-0.4, 0, 0.5, 1, 1.4].some((e) => [0, 0.45, 0.95].some((d) => bare(((k + e) / 9 + 1) % 1, (y + d - 0.6) / (neck - 0.58)))) });
  for (let k = 0; k < 7; k++) {
    // Loose turns across the gaps, and cords to the floor.
    const [q, t0] = [h(k, 1), 0.12 + h(k, 2) * 0.6];
    thread(K, along((t) => skin(q + t * 0.8, t0 + t * 0.16, 0.05), 8), 0.018, SILK[5]);
    if (k < 5) stay(K, skin(((k + h(k, 3) * 0.6) / 5) % 1, 0.24 + h(k, 4) * 0.4, 0.02), polar(((k + h(k, 3) * 0.6) / 5) * TAU, 1.62, 0), 0.06, { sag: 0.3, n: 6 });
  }
  return done();
}
/** A face of the old temple in jade, `w` by `t` its half sizes, about y 0 and looking along +z: asleep, or near it. */
function stoneFace(K, w, t, seed) {
  const [N, M] = [14, 18];
  const bump = (d, s) => Math.exp(-((d / s) ** 2));
  const deep = (u, v) => 0.3 * Math.sqrt(Math.max(0, 1 - u * u * 0.9)) * (1 - Math.abs(v) ** 3 * 0.45) + 0.05 * bump(v - 0.3, 0.09) * bump(u, 0.8)
    - SIDES.reduce((s, k) => s + 0.1 * bump(u - k * 0.4, 0.2) * bump(v - 0.14, 0.11) - 0.055 * bump(u - k * 0.4, 0.15) * bump(v - 0.1, 0.05), 0)
    + 0.13 * bump(u, 0.11) * clamp((0.34 - v) * 2.2, 0, 1) * clamp((v + 0.26) * 12, 0, 1) + 0.045 * bump(u, 0.26) * (bump(v + 0.44, 0.05) + bump(v + 0.58, 0.06)) - 0.05 * bump(u, 0.28) * bump(v + 0.51, 0.025) + 0.05 * bump(u, 0.24) * bump(v + 0.84, 0.12);
  shell(K, N, M, (i, j) => {
    const [u, v] = [1 - (2 * i) / N, (2 * j) / M - 1];
    const wide = Math.sqrt(Math.max(0.06, 1 - Math.max(0, Math.abs(v) - 0.1) ** 2 * (v < 0 ? 0.9 : 0.62)));
    return [u * w * wide, v * t, i % N === 0 || j % M === 0 ? 0 : deep(u, v)];
  }, null, { stuff: SKIN.STONE, side: 1, smooth: 0.8, paint: (i, j, p) => {
    const [u, v] = [1 - (2 * i) / N, (2 * j) / M - 1];
    const hollow = SIDES.reduce((s, k) => s + bump(u - k * 0.4, 0.22) * bump(v - 0.16, 0.12), 0) + bump(u, 0.3) * bump(v + 0.51, 0.04);
    return mix(tone(JADE, 0.42 + p[2] * 1.1 + (hash3(i >> 1, j >> 1, seed, 1312) - 0.5) * 0.16), JADE[0], clamp(hollow * 0.75, 0, 0.8));
  } });
}
/** A pilaster grown into the rock: root, silk and an old face of the temple by turns. Its back to -z. */
export function buildRootWall(seed, tall = 6) {
  const [K, , done] = bench(seed * 41 + 13);
  const h = dice(seed, 12);
  const old = seed % 2;
  // They part round the face, where there is one.
  const roots = times(5, (k) => ({
    r: 0.24 + h(k, 3) * 0.12,
    pts: old
      ? [[-1 + k * 0.5, tall, 0], [[-1.2, -0.8, 0, 0.84, 1.24][k], tall * 0.74, k === 2 ? -0.1 : 0.16], [[-1.44, -1.02, 0.1, 1.04, 1.4][k], tall * 0.47, k === 2 ? -0.3 : 0.24], [[-1.34, -0.72, 0.06, 0.8, 1.36][k], tall * 0.2, 0.28], [-1.6 + k * 0.8, -0.12, 0.5 + h(k, 2) * 0.4]]
      : [[-1 + k * 0.5, tall, 0], [-0.9 + k * 0.45 + (h(k) - 0.5) * 0.5, tall * 0.55, 0.3 + h(k, 1) * 0.3], [-1.3 + k * 0.65, tall * 0.2, 0.3], [-1.6 + k * 0.8, -0.12, 0.5 + h(k, 2) * 0.4]],
  }));
  roots.forEach(({ r, pts }, k) => bough(K, pts, r, r + 0.1, seed * 9 + k, { sides: 8, n: old ? 3 : 4, ridge: 0.13, twist: 2, ...bark, mossy: 0.02 }));
  for (let k = 0; k < 3; k++) bough(K, old ? [[-0.9 + k * 0.9, tall * 0.98, 0.2], [[-1.1, 1.0, 1.24][k], tall * 0.62, 0.42], [[-1.16, 0.98, 1.1][k], tall * 0.34, 0.46], [-1.2 + k * 1.2, 0, 0.9]] : [[-0.9 + k * 0.8 + h(k, 4) * 0.3, tall * 0.98, 0.16], [-0.5 + h(k, 5) * 1.2, tall * 0.6, 0.5], [-1.1 + k * 0.9 + h(k, 6) * 0.4, tall * 0.26, 0.56], [-1.2 + k * 1.2, 0, 0.9]], 0.08, 0.05, seed * 11 + k, { sides: 5, n: 3, ...bark });
  if (old) {
    K.of(SKIN.STONE).box(-0.86, tall * 0.27, -0.2, 0.86, tall * 0.74, 0.24, JADE[1], { skip: 'na' });
    weaveFlat(K, [-0.8, tall * 0.65, 0.245], [1.6, 0, 0], [0, tall * 0.075, 0], 4, VINE, { stuff: SKIN.STONE });
    K.in([0, tall * 0.46, 0.22], 0, () => stoneFace(K, 0.64, tall * 0.165, seed));
  }
  // Silk drawn over the roots: how far out they lie at (x, y).
  const line = (pts, y) => {
    const j = Math.max(1, pts.findIndex((p, i) => i && p[1] <= y));
    const [a, b] = [pts[j - 1], pts[j]];
    return lerp3(a, b, clamp((a[1] - y) / (a[1] - b[1]), 0, 1));
  };
  const front = (x, y) => Math.max(0.05, ...roots.map(({ r, pts }) => { const [c, , z] = line(pts, y); return z + Math.sqrt(Math.max(0, (r + 0.14) ** 2 - ((x - c) * 0.8) ** 2)); }));
  // One swath wound about its foot, another slung across it higher up.
  const swaths = old ? [[0, tall * 0.2, 0.3, 0.42], [tall * 0.8, tall * 0.93, -0.6, 0.4]] : [[0, tall * 0.27, -0.5, 0.6], [tall * 0.52, tall * 0.67, 1.1, 0.42]];
  swaths.forEach(([y0, y1, slope, torn], s) => {
    const [N, M] = [15, Math.round((y1 - y0) * 4.4) + 1];
    const at = (i, j) => {
      const [u, v] = [i / N - 0.5, j / M];
      const x = u * (3.1 + (1 - clamp(y0 / tall, 0, 1)) * 0.5);
      const rag = (e) => (h(i, 30 + s * 4 + e) - 0.5) * torn + Math.sin(i * 1.3 + seed + e) * torn * 0.3;
      const y = clamp(y0 + (y0 ? rag(0) * 0.6 : 0) + (y1 - y0 + rag(1) - (y0 ? rag(0) * 0.6 : 0)) * v + slope * u * (y0 ? 1 : v), -0.03, tall);
      const edge = i % N === 0 || j === M || (j === 0 && y0);
      return [x, y, (front(x, y) + 0.04) * (edge ? 0.8 : 1) + (h(7, j + (i >> 2) + s * 20) - 0.5) * 0.07];
    };
    shell(K, N, M, (i, j) => at(N - i, j), (i, j) => tone(SILK, 0.56 + (h(9, j + (((N - i) / 5) | 0) + s * 20) - 0.5) * 0.4), { stuff: SKIN.CLOTH, smooth: 0.8 });
    for (let k = 0; k < 6; k++) {
      const p = at(2 + k * 2, y0 && k % 2 ? 0 : M);
      const y = clamp(p[1] + (y0 && k % 2 ? -0.5 - h(k, 14) * 0.6 : 0.5 + h(k, 14) * 0.7), 0, tall);
      const x = p[0] + (h(k, 15) - 0.5) * 0.5;
      thread(K, [go(p, Z, 0.02), [(p[0] + x) / 2, (p[1] + y) / 2, Math.max(p[2], front(x, y)) + 0.03], [x, y, front(x, y) - 0.1]], (t) => 0.026 - t * 0.012);
    }
  });
  cushion(K, [-0.7 + h(2) * 0.5, 0, 0.72], [0.5, 0.34], 0.18, seed, MOSS);
  cushion(K, [1.1, 0, 0.62], [0.42, 0.36], 0.22, seed + 3, MOSS);
  return done();
}
/** A web as wide as a door between two roots, drops of light along it. It stands in its own frame, looking along z. */
export function buildWeb(seed, r = 2.4) {
  const [K, G, done] = bench(seed * 43 + 17);
  const h = dice(seed, 13);
  for (const k of SIDES) {
    const P = [[k * r, -0.1, 0], [k * (r + 0.16), r * 0.6, 0.06], [k * (r + 0.2), r * 1.1, 0.1], [k * r * 0.7, r * 2 + 0.1, 0]];
    const pts = bough(K, P, 0.2, 0.09, seed * 3 + k, { sides: 7, n: 3, ridge: 0.12, ...bark });
    winding(K, pts, 0.15, 1.4 * k, 0.07, 0.04, seed * 5 + k, { sides: 4, ...bark });
    for (let q = 0; q < 2; q++) bough(K, [[k * r, 0.34, 0], [k * (r + 0.2 - q * 0.44), 0.08, 0.16 - q * 0.3], [k * (r + 0.42 - q * 0.86), -0.06, 0.24 - q * 0.44]], 0.1, 0.04, seed * 7 + q, { sides: 5, n: 1, ...bark });
  }
  const reach = (a) => {
    // To the roots on either side; to the floor and as high as they go between them.
    const [c, s] = [Math.abs(Math.cos(a)), Math.sin(a)];
    const side = (r * (s > 0 ? 1.08 - s * 0.3 : 1.04)) / Math.max(c, 0.05);
    return Math.min(side, r * (s > 0 ? 1.02 : 0.99) + (c > 0.5 ? r * 0.2 : 0));
  };
  web(K, G, (u, v, l) => [u, r + v, 0.03 + l + (u * u + v * v) * 0.004], Z, reach, seed, { n: 15, gap: r * 0.14, w: 0.036, drops: 0.16 });
  if (seed % 2) {
    // Something small, put by for later.
    const [x, y] = [r * 0.4, r * 1.3 - 0.42];
    bundle(K, [x, y, 0.12], 0.86, [0.02, 0.12, 0.2, 0.22, 0.17, 0.12, 0.02], seed, { nu: 8, nv: 9 });
    for (const [dx, dy] of [[-0.3, 1.1], [0.32, 1.06], [0.1, -0.4]]) thread(K, [[x, y + (dy > 0 ? 0.8 : 0.08), 0.12], [x + dx, y + dy, 0.05]], 0.018);
  }
  return done();
}
/** Something the brood put by, wound and stood on end: a hunter by the boots, a knight by the visor, or worse. */
export function buildCocoon(seed, tall = 2.3) {
  const [K, , done] = bench(seed * 47 + 19);
  const h = dice(seed, 14);
  const kind = seed % 4;
  const w = 0.5 + h(1) * 0.12;
  // Feet, knees, hips, the arms bound in, shoulders and a head.
  const skin = bundle(K, [0, 0, 0], tall, [0.62, 0.7, 0.78, 0.84, 0.94, 0.9, 0.95, 1.02, 0.92, 0.66, 0.6, 0.5, 0.06].map((v) => v * w), seed, { nu: 14, nv: 22, deep: 0.84, laps: 5 });
  for (let k = 0; k < 7; k++) {
    const q = (k + h(k, 2) * 0.5) / 7;
    stay(K, skin(q, 0.2 + h(k, 3) * 0.5), polar(q * TAU, w * (1.75 + h(k, 4) * 0.4), 0), 0.026, { sag: 0.24, foot: 1.2 });
  }
  if (kind === 0) {
    for (const s of SIDES) {
      // The soles worn through, the straps still done up.
      K.of(SKIN.LEATHER).in([s * 0.17, 0, 0.42], { yaw: s * 0.24 }, () => {
        limb(K, [[0, 0.3, -0.16], [0, 0.17, -0.12], [0, 0.1, 0.02], [0, 0.08, 0.16], [0, 0.06, 0.25]], (t) => 0.1 - t * 0.035, (t) => (t < 0.22 ? 0x6a4630 : 0x4a3020), { sides: 7, capB: 0x4a3020, stuff: SKIN.LEATHER });
        K.box(-0.09, 0, -0.18, 0.09, 0.035, 0.27, 0x2c1c12);
        K.bar([-0.1, 0.17, 0.02], [0.1, 0.17, 0.02], 0.04, 0.03, 0x2c1c12);
      });
    }
  } else if (kind === 1) {
    K.in([0, tall * 0.8, w * 0.16], { pitch: 0.12 }, () => {
      K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0.17, -0.2], [0.235, -0.08, IRON[1]], [0.24, 0.1, IRON[2]], [0.19, 0.22, IRON[2]], [0.09, 0.29, IRON[3]], [0, 0.31, IRON[3]]], { sides: 12 });
      K.bar([0, 0.3, -0.1], [0, -0.16, 0.25], 0.035, 0.05, IRON[3], { stuff: SKIN.IRON });
      for (const s of SIDES) K.of(SKIN.DARK).face([[s * 0.02, 0.05, 0.252], [s * 0.15, 0.06, 0.2], [s * 0.15, 0.015, 0.2], [s * 0.02, 0.005, 0.252]], [s * 0.4, 0, 1], 0x08080c);
      for (let k = 0; k < 3; k++) for (const s of SIDES) K.of(SKIN.DARK).face([[s * 0.05, -0.05 - k * 0.035, 0.248], [s * 0.1, -0.05 - k * 0.035, 0.232], [s * 0.1, -0.066 - k * 0.035, 0.232], [s * 0.05, -0.066 - k * 0.035, 0.248]], [s * 0.4, 0, 1], 0x08080c);
    });
    // The point of a sword out through the side of it.
    const [a, b] = [[w * 0.6, tall * 0.56, 0.24], [w * 1.25, tall * 0.1, 0.52]];
    K.of(SKIN.IRON).bar(a, b, 0.09, 0.024, IRON[2], { up: [0.5, 0.3, 1], to: [0.9, 1] });
    K.bar(b, lerp3(a, b, 1.12), 0.081, 0.024, IRON[3], { up: [0.5, 0.3, 1], to: [0.04, 0.5] });
  } else if (kind === 2) skull(K, [0, tall * 0.8, w * 0.52], 0.22, 0.1, { bone: BONE, seed, pitch: 0.2 });
  else {
    const o = [0.24, tall * 0.7, 0.5];
    limb(K, [[0.16, tall * 0.6, 0.22], [0.22, tall * 0.65, 0.4], o], (t) => 0.07 - t * 0.02, (t) => (t < 0.5 ? 0x5a4a6a : 0xb08a70), { sides: 6, stuff: SKIN.LEATHER });
    for (let k = 0; k < 4; k++) thread(K, [go(o, [1, 0, 0], (k - 1.5) * 0.03), go(o, [(k - 1.5) * 0.05, 0.1, 0.05], 1), go(o, [(k - 1.5) * 0.06, 0.17 - Math.abs(k - 1.4) * 0.02, 0.02], 1)], (t) => 0.02 - t * 0.008, 0xb08a70, 4);
    thread(K, [go(o, [0.04, -0.02, 0], 1), go(o, [0.1, 0.03, 0.05], 1), go(o, [0.11, 0.08, 0.06], 1)], 0.018, 0xb08a70, 4);
  }
  K.of();
  return done();
}
/** Bundles hung in a row from a thread between two posts. */
export function buildHungBundles(seed) {
  const [K, , done] = bench(seed * 53 + 23);
  const h = dice(seed, 15);
  for (const s of SIDES) {
    const pts = bough(K, [[s * 2, -0.1, 0], [s * 2.12, 1.8, 0.1], [s * 1.98, 2.8, 0.04], [s * 1.7, 3.45, 0]], 0.2, 0.09, seed * 3 + s, { sides: 7, n: 3, ridge: 0.12, ...bark });
    winding(K, pts, 0.14, 1.6 * s, 0.06, 0.035, seed * 5 + s, { sides: 4, ...bark });
    wound(K, 8, 4, upright(() => [s * 1.78, 0], () => 0.15, 3.12, 3.36), seed + s, { lift: 0.014 });
  }
  const rope = (x) => 3.32 - (1 - (x / 1.7) ** 2) * 0.24;
  for (const d of [0, 0.045]) thread(K, along((t) => [-1.75 + t * 3.5, rope(-1.75 + t * 3.5) + d, Math.sin(t * 9 + d * 60) * 0.03], 10), 0.03, SILK[d ? 5 : 4], 4);
  const forms = [[0.02, 0.5, 0.82, 1, 0.9, 0.62, 0.3, 0.02], [0.02, 0.4, 0.7, 0.8, 1, 0.94, 0.5, 0.42, 0.02], [0.02, 0.7, 1, 1.02, 0.8, 0.4, 0.02]];
  for (let k = 0; k < 4; k++) {
    const x = -1.2 + k * 0.8;
    const l = 0.5 + h(k) * 0.6;
    const y = 2.7 - h(k, 1) * 0.5;
    const r = 0.24 + l * 0.12;
    const foot = Math.max(0.24, y - l * 1.7);
    bundle(K, [x, foot, 0], y + l * 0.3 - foot, forms[(k + seed) % 3].map((v) => v * r), seed * 7 + k, { nu: 9, nv: Math.round((y - foot) * 7) });
    for (const s of SIDES) thread(K, [[x + s * 0.12, rope(x + s * 0.12), 0], [x, y + l * 0.28, 0]], 0.022);
    if (k % 2) {
      // What a leg, or a hand, comes to.
      const at = [x + 0.06, foot + 0.18, 0.1];
      thread(K, [at, go(at, [0.1, -0.2, 0.06], 1), go(at, [0.13, -0.4, 0.05], 1)], (t) => 0.034 - Math.sin(t * Math.PI) * 0.012, BONE.mid, 5);
      for (let q = 0; q < 3; q++) thread(K, [go(at, [0.13, -0.4, 0.05], 1), go(at, [0.13 + (q - 1) * 0.05, -0.54, 0.09], 1)], (t) => 0.014 - t * 0.006, BONE.hi, 4);
    }
  }
  return done();
}
/** Eggs in a clutch, some lit from inside with something turning over in them, one or two hatched. */
export function buildEggs(seed, w = 1.1) {
  const [K, G, done] = bench(seed * 59 + 29);
  const h = dice(seed, 16);
  K.next();
  K.of(SKIN.CLOTH).mound(0, 0, w * 1.26, 0.24, [SILK[2], SILK[3], SILK[1]], { seed, rings: 3, sides: 14, rough: 0.24, hem: 0.02 });
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4;
    const o = w * Math.sqrt(k / 11);
    const r = 0.2 + h(k) * 0.17;
    const y = (k < 3 ? 0.36 : 0.1) - (o / w) * 0.06;
    const torn = k === 4 + (seed % 5) || k === 10;
    egg(K, G, [Math.cos(a) * o, y, Math.sin(a) * o], r, seed * 13 + k, { lit: !torn && k % 3 === seed % 3, look: k ? Math.atan2(Math.sin(a) * o + 0.5, Math.cos(a) * o) : 1.2, torn });
  }
  // Threads that hold them together, and to the floor.
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + h(k, 2) * 0.4;
    thread(K, [polar(a, w * 0.55, 0.46 + h(k, 3) * 0.14), polar(a + 0.1, w * 0.95, 0.42), polar(a + 0.12, w * (1.24 + h(k, 4) * 0.12), 0.0)], (t) => 0.024 - t * 0.008);
  }
  return done();
}
/** Mushrooms out of the damp, their gills alight. */
export function buildShrooms(seed, tall = 1.8) {
  const [K, G, done] = bench(seed * 61 + 31);
  const h = dice(seed, 17);
  const hue = [[0x1c5a6a, 0x2c8a98, 0x54c4cc, 0xa8f4ec], [0x6a4a1a, 0x9a722a, 0xd0a040, 0xffe08a], [0x4a2a72, 0x6e44a4, 0x9a6cd4, 0xd4b4ff]][seed % 3];
  cushion(K, [0, 0, 0], 0.86, 0.15, seed, MOSS);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + seed;
    const o = k ? 0.3 + h(k) * 0.5 : 0;
    const high = tall * (k ? 0.24 + h(k, 1) * 0.5 : 1);
    const r = high * 0.4 + 0.08;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const top = [x * 1.1, high, z * 1.1];
    const n = k ? 10 : 14;
    K.line([[x * 0.7, -0.02, z * 0.7], [x * 0.9, high * 0.3, z * 0.9], [x, high * 0.55, z], [x * 1.1, high * 0.82, z * 1.1]], (t) => 0.05 + high * (0.06 - t * 0.025) + (t === 0 ? 0.03 : 0), (t) => tone(PAPER, 0.62 + t * 0.3), { sides: 6, stuff: SKIN.BONE, ends: false });
    // The ring its veil left on it.
    K.turn([x * 1.02, high * 0.6, z * 1.02], 'y', [[0.05 + high * 0.09, -high * 0.04], [0.03 + high * 0.04, high * 0.02, PAPER[4], SKIN.CLAY]], { sides: 7 });
    G.turn(top, 'y', [[r * 0.16, -high * 0.19], [r * 0.98, -high * 0.26, (j) => (j % 2 ? hue[3] : hue[2])]], { sides: n * 2, smooth: false });
    G.turn(top, 'y', [[r * 0.98, -high * 0.26], [r * 1.02, -high * 0.225, hue[3]]], { sides: n });
    const lip = (j) => shade(hue[1], j % 2 ? 1 : 1.06);
    K.turn(top, 'y', [[r * 1.02, -high * 0.225], [r * 0.96, -high * 0.17, lip, SKIN.CLAY], [r * 0.74, -high * 0.09, hue[1], SKIN.CLAY], [r * 0.4, -high * 0.02, mix(hue[1], hue[2], 0.5), SKIN.CLAY], [0, 0, hue[2], SKIN.CLAY]], { sides: n });
    // Warts of the same light on its cap.
    for (let q = 0; q < (k ? 4 : 8); q++) {
      const [b, t] = [h(q, k + 20) * TAU, 0.24 + h(q, k + 40) * 0.6];
      const y = -high * (0.002 + t * t * 0.15);
      const p = go(top, [Math.cos(b) * r * t, y + 0.012, Math.sin(b) * r * t], 1);
      G.next();
      G.face(times(5, (i) => go(p, polar((i / 5) * TAU, r * (0.05 + h(q, k + 60) * 0.05), -Math.cos((i / 5) * TAU - b) * t * r * 0.05), 1)).reverse(), [Math.cos(b) * t * 0.5, 1, Math.sin(b) * t * 0.5], hue[3]);
    }
  }
  return done();
}
/** Ferns and a flower that has never seen the sun. */
export function buildFern(seed) {
  const [K, G, done] = bench(seed * 67 + 37);
  const h = dice(seed, 18);
  cushion(K, [0, 0, 0], 0.36, 0.12, seed, MOSS);
  for (let k = 0; k < 9; k++) {
    const a = k * 0.698 + h(k) * 0.4;
    const l = 0.86 + h(k, 1) * 0.56;
    const at = (t, w = 0, d = 0) => [Math.cos(a) * l * t - Math.sin(a) * w, Math.sin(t * 2.3) * (0.62 + h(k, 2) * 0.24) + d, Math.sin(a) * l * t + Math.cos(a) * w];
    const up = [-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3];
    tape(K, along((t) => at(t), 4), (t) => 0.034 - t * 0.022, up, LEAF[1], { stuff: SKIN.LEAF });
    K.of(SKIN.LEAF);
    for (let i = 1; i < 9; i++) for (const s of SIDES) {
      const t = i / 9.4;
      const w = 0.3 * Math.sin(Math.min(1, t * 1.5 + 0.16) * Math.PI * 0.62) * (1 - t * 0.62);
      const P = [at(t - 0.035), at(t + 0.09, s * w, -0.05), at(t + 0.045)];
      const c = tone(LEAF, 0.42 + t * 0.4 + (h(k, i + 9) - 0.5) * 0.3);
      K.next();
      K.face(P, up, c, { tones: [0.8, 1.1, 0.9] });
      K.face(P, go([0, 0, 0], up, -1), shade(c, 0.62));
    }
  }
  // Two that are still rolled up.
  for (let k = 0; k < 2; k++) {
    const a = 1.1 + k * 2.6 + seed;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const roll = along((t) => (t < 0.5 ? [t * 0.3, t * 1.16] : [0.15 + Math.sin((t - 0.5) * 11) * 0.09 * (1.4 - t), 0.67 - (Math.cos((t - 0.5) * 11) - 1) * -0.09 * (1.4 - t)]), 11).map(([o, y]) => [c * o, y, s * o]);
    K.line(roll, (t) => 0.026 - t * 0.014, LEAF[3], { sides: 4, stuff: SKIN.LEAF, ends: false });
  }
  const glow = [0xffc8f0, 0xb4f0ff, 0xfff0a0][seed % 3];
  K.line([[0, 0, 0], [0.03, 0.5, 0.02], [0.05, 0.93, 0]], 0.022, LEAF[2], { sides: 4, stuff: SKIN.LEAF, ends: false });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + seed;
    const f = (r, y, w) => go(go([0.05, 0.93 + y, 0], [Math.cos(a), 0, Math.sin(a)], r), [-Math.sin(a), 0, Math.cos(a)], w);
    const P = [f(0.02, 0, 0), f(0.1, 0.06, 0.055), f(0.2, 0.15, 0), f(0.1, 0.06, -0.055)];
    G.next();
    G.face(P, [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4], k % 2 ? glow : shade(glow, 0.9));
    G.face(P, [Math.cos(a) * 0.4, -1, Math.sin(a) * 0.4], shade(glow, 0.72));
  }
  G.orb([0.05, 0.97, 0], [0.04, 0.05, 0.04], 0xfffbe8, { rows: 3, sides: 5 });
  return done();
}
/** Leaves, moults and thread about a floor, flat enough to walk over. */
export function buildLint(seed) {
  const [K, , done] = bench(seed * 71 + 41);
  const h = dice(seed, 19);
  K.foot = 1;
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4 + h(k);
    const o = 0.2 + h(k, 1);
    const [x, z, t] = [Math.cos(a) * o, Math.sin(a) * o, h(k, 2) * 6];
    if (k % 3 === 1) {
      // A length of thread, let fall as it would.
      const [r0, turns] = [0.1 + h(k, 3) * 0.16, 2 + h(k, 4) * 4];
      thread(K, along((s) => [x + Math.cos(t + s * turns) * r0 * (1 + s) + Math.cos(t) * s * 0.3, 0.018 + Math.abs(Math.sin(s * 5)) * 0.022, z + Math.sin(t + s * turns) * r0 * (1 + s * 0.4) + Math.sin(t) * s * 0.3], 9), 0.016, k % 2 ? SILK[4] : DYE[seed % 4]);
    } else if (k % 3 === 2) {
      // A leaf, curled as it dried.
      const f = [Math.cos(t), 0, Math.sin(t)];
      const s = [-f[2], 0, f[0]];
      const c = [0x7a5a34, 0x8c7040, 0x5a5a3a][k % 4 % 3];
      const spot = (l, w, y) => go(go([x, y, z], f, l), s, w);
      for (const d of SIDES) {
        const P = [spot(-0.16, 0, 0.02), spot(-0.04, d * 0.085, 0.055), spot(0.08, d * 0.065, 0.05), spot(0.19, 0, 0.035), spot(0.02, 0, 0.012)];
        K.next();
        K.of(SKIN.LEAF).face(P, go(UP, s, -d * 0.5), d > 0 ? c : shade(c, 0.88), { rims: [0, 0, 0, 0, 0] });
      }
    } else {
      // A husk: three rings of a back that nobody is in now, and a leg or two.
      K.in([x, 0, z], t, () => {
        for (let q = 0; q < 3; q++) shell(K, 4, 1, (i, j) => {
          const b = (i / 4) * Math.PI;
          const r = [0.085, 0.1, 0.08][q] * (j ? 1 : 0.86);
          return [Math.cos(b) * r, Math.sin(b) * r * 0.9 + 0.004, (q - 1.4 + j * 0.9) * 0.11];
        }, () => tone(CHITIN, 0.6 + q * 0.12), { stuff: SKIN.BONE, side: -1 });
        for (const s of SIDES) thread(K, [[s * 0.08, 0.05, 0], [s * 0.17, 0.09, 0.04], [s * 0.23, 0.012, 0.09]], 0.012, CHITIN[3]);
      });
    }
  }
  K.of();
  return done();
}
/** Stones of the old way in, half gone under moss. */
export function buildTempleBlocks(seed) {
  const [K, , done] = bench(seed * 73 + 43);
  const h = (k, i = 0) => hash3(k, i, seed, 1201);
  cushion(K, [0, 0, 0], [1.68, 1.38], 0.16, seed, MOSS);
  for (let k = 0; k < 5; k++) {
    const a = k * 1.4 + h(k);
    const s = 0.36 + h(k, 1) * 0.3;
    const [x, y, z] = [s * 1.4, s, s * 0.96];
    K.in([Math.cos(a) * 0.85, s * 0.7, Math.sin(a) * 0.7], { yaw: a, pitch: h(k, 2) * 0.4, roll: h(k, 3) * 0.6 - 0.3 }, () => {
      const stone = tone(STONE, 0.5 + h(k, 4) * 0.4);
      // One corner is gone from it: cut there, its break paler than its face.
      const c = 0.26 + h(k, 5) * 0.2;
      const P = [[-x, -z], [x, -z], [x, z * (1 - c * 1.4)], [x * (1 - c), z], [-x, z]];
      K.next();
      K.of(SKIN.STONE);
      K.face(P.map(([u, v]) => [u, y, v]), UP, stone, { rims: [1, 1, 1, 1, 1] });
      P.forEach(([u, v], i) => {
        const [p, q] = P[(i + 1) % 5];
        K.face([[u, -y, v], [p, -y, q], [p, y, q], [u, y, v]], [(u + p) / 2 / x, 0, (v + q) / 2 / z], i === 2 ? STONE[4] : shade(stone, 0.94), { rims: [1, 1, 1, 1] });
      });
      const lie = { stuff: SKIN.STONE };
      weaveFlat(K, [-x * 0.94, -y * 0.62, z], [x * (1.94 - c) * 0.96, 0, 0], [0, y * 1.24, 0], 3, CUT, lie);
      weaveFlat(K, [x * 0.94, -y * 0.62, -z], [-x * 1.88, 0, 0], [0, y * 1.24, 0], 3, CUT, lie);
      weaveFlat(K, [-x, -y * 0.62, -z * 0.94], [0, 0, z * 1.88], [0, y * 1.24, 0], 2, CUT, lie);
      weaveFlat(K, [x, -y * 0.62, z * (1 - c * 1.4)], [0, 0, -z * (1.94 - c * 1.4)], [0, y * 1.24, 0], 2, CUT, lie);
      if (h(k, 6) > 0.3) cushion(K, [(h(k, 7) - 0.5) * x, y, (h(k, 8) - 0.5) * z], [x * (0.4 + h(k, 9) * 0.3), z * 0.6], 0.1, seed * 3 + k, MOSS);
    });
  }
  K.of();
  rubble(K, times(6, (k) => { const a = k * 1.05 + h(k, 10); return [Math.cos(a) * 1.35, Math.sin(a) * 1.1, 0.1 + h(k, 11) * 0.12, 0.09 + h(k, 12) * 0.1]; }), [STONE[2], STONE[1], STONE[3]], seed);
  return done();
}
/** The Vine's own idol, a woman with a spindle, and no head on her. Looks along +z. */
export function buildIdol(seed) {
  const [K, , done] = bench(seed * 79 + 47);
  const h = dice(seed, 20);
  K.of(SKIN.STONE).box(-1.2, 0, -1, 1.2, 0.94, 1, STONE[1]);
  K.box(-1.28, 0, -1.08, 1.28, 0.13, 1.08, STONE[2]);
  K.box(-1.26, 0.92, -1.06, 1.26, 1.03, 1.06, STONE[3], { skip: 'n' });
  const P = [STONE[1], GOLD[3], JADE[3], STONE[0]];
  for (const s of SIDES) {
    weaveFlat(K, [-s * 1.16, 0.17, s * 1.0], [s * 2.32, 0, 0], [0, 0.72, 0], 5, P, { stuff: SKIN.STONE });
    weaveFlat(K, [s * 1.2, 0.17, s * 0.96], [0, 0, -s * 1.92], [0, 0.72, 0], 4, P, { stuff: SKIN.STONE });
  }
  // Her robe falls in folds from the shoulder to the stone.
  const form = through([0.84, 0.78, 0.7, 0.62, 0.54, 0.48, 0.46, 0.53, 0.58, 0.42, 0.2]);
  const N = 22;
  shell(K, N, 12, (i, j) => {
    const [a, t] = [(i / N) * TAU, j / 12];
    const fold = Math.sin(a * 11 + Math.sin(t * 5 + seed) * 0.6) * 0.055 * (1 - t) ** 0.7;
    const r = form(t) + fold + (j === 0 ? 0.05 : 0);
    return [Math.cos(a) * r, 1.02 + t * 2.52, Math.sin(a) * r * 0.86];
  }, null, { stuff: SKIN.STONE, wrap: true, paint: (i, j, p) => {
    const damp = noise3(p[0] * 1.3 + seed, p[1] * 1.1, p[2] * 1.3, 1313);
    const c = tone(JADE, 0.46 + Math.sin(((i % N) / N) * TAU * 11) * 0.16 * (1 - j / 12) + (j / 12) * 0.2);
    return mix(c, tone(MOSS, damp), clamp((damp - 0.6) * 7, 0, 0.9));
  } });
  K.turn([0, 2.52, 0], 'y', [[0.5, 0], [0.53, 0.02, GOLD[3], SKIN.BRASS], [0.53, 0.1, GOLD[3], SKIN.BRASS], [0.49, 0.12, GOLD[2], SKIN.BRASS]], { sides: 18, squash: 0.86 });
  for (const s of SIDES) {
    // Her sleeves hang open from the elbow.
    limb(K, [[s * 0.4, 3.3, 0], [s * 0.62, 2.96, 0.06], [s * 0.68, 2.54, 0.26], [s * 0.48, 2.42, 0.56], [s * 0.3, 2.42, 0.74]], (t, q) => (t < 0.5 ? 0.17 : 0.16 + (t - 0.5) * 0.14) * (1 + Math.sin(q * 3) * 0.08), (t, q, n) => tone(JADE, 0.58 + n[1] * 0.24), { sides: 8, stuff: SKIN.STONE, capB: JADE[0] });
    shell(K, 2, 3, (i, j) => [s * (0.3 + j * 0.13), 2.3 - i * (0.34 - j * 0.09) - 0.02, 0.74 - j * 0.14], (i, j) => tone(JADE, 0.5 + j * 0.08), { stuff: SKIN.STONE, side: s });
    shell(K, 2, 3, (i, j) => [s * (0.3 + j * 0.13) - s * 0.02, 2.3 - i * (0.34 - j * 0.09) - 0.02, 0.74 - j * 0.14], (i, j) => tone(JADE, 0.3 + j * 0.08), { stuff: SKIN.STONE, side: -s });
    K.orb([s * 0.12, 2.42 + s * 0.14, 0.84], [0.11, 0.085, 0.085], JADE[3], { rows: 4, sides: 7, stuff: SKIN.STONE });
    limb(K, [[s * 0.32, 2.42, 0.74], [s * 0.14, 2.42 + s * 0.13, 0.83]], 0.07, JADE[3], { sides: 6, stuff: SKIN.STONE });
  }
  // The spindle: a gold staff, its whorl, and silk on it that is still white.
  K.of(SKIN.BRASS).rod([0, 1.44, 0.84], [0, 3.16, 0.84], [0.045, 0.035], GOLD[3], { sides: 7 });
  K.turn([0, 3.16, 0.84], 'y', [[0.05, -0.06], [0.09, 0.0, GOLD[4], SKIN.BRASS], [0.05, 0.07, GOLD[4], SKIN.BRASS], [0, 0.13, GOLD[4], SKIN.BRASS]], { sides: 8 });
  K.turn([0, 1.78, 0.84], 'y', [[0.06, 0], [0.19, 0.02, GOLD[2], SKIN.BRASS], [0.19, 0.08, GOLD[3], SKIN.BRASS], [0.06, 0.1, GOLD[3], SKIN.BRASS]], { sides: 12 });
  wound(K, 9, 8, (q, t, out) => [Math.cos(q * TAU) * (Math.sin(t * Math.PI) * 0.19 + 0.05 + out), 1.88 + t * 0.44, 0.84 + Math.sin(q * TAU) * (Math.sin(t * Math.PI) * 0.19 + 0.05 + out)], seed, { lift: 0.014 });
  thread(K, along((t) => [Math.sin(t * 2.4) * 0.92, 2.06 - t * 1.02 - Math.sin(t * Math.PI) * 0.1, 0.96 + t * 0.12], 8), 0.016, SILK[5]);
  if (seed % 2) {
    // Her hood, drawn close about what the weather has left of her face.
    K.in([0, 3.93, 0.1], { pitch: 0.12 }, () => stoneFace(K, 0.27, 0.37, seed));
    const rows = [[3.14, 0.56, 0.5], [3.36, 0.5, 0.52], [3.56, 0.37, 0.66], [3.78, 0.35, 0.78], [4.02, 0.37, 0.74], [4.24, 0.34, 0.6], [4.42, 0.23, 0.42], [4.52, 0.04, 0.3]];
    const hood = (i, j) => {
      const [y, r, open] = rows[j];
      const a = (i / 14 - 0.5) * 2 * (Math.PI - open);
      const o = r + (j < 5 ? Math.sin(a * 5) * 0.02 : 0);
      return [Math.sin(a) * o, y, -Math.cos(a) * o * 1.04 + 0.05];
    };
    const damp = (i, j) => (h(i, j + 5) > 0.84 ? 0.75 : 0);
    shell(K, 14, 7, (i, j) => hood(14 - i, j), null, { stuff: SKIN.STONE, side: -1, smooth: 0.8, paint: (i, j) => mix(tone(JADE, 0.46 + j * 0.05 + (i % 2) * 0.12), MOSS[1], damp(i, j)) });
    // The roll of its hem.
    limb(K, [...times(8, (j) => hood(0, j)), ...times(7, (j) => hood(14, 6 - j))], 0.04, JADE[3], { sides: 5, stuff: SKIN.STONE });
  } else {
    // The break at her neck is a paler green than the rest.
    K.of(SKIN.STONE).turn([0, 3.48, 0], 'y', [[0.21, 0], [0.19, 0.16, JADE[2]]], { sides: 9 });
    const ring = times(9, (k) => [Math.cos((k / 9) * TAU) * 0.19, 3.64 + (h(k, 9) - 0.5) * 0.12, Math.sin((k / 9) * TAU) * 0.19]);
    ring.forEach((p, k) => K.face([p, ring[(k + 1) % 9], [0.03, 3.62, 0]], UP, shade(JADE[4], 0.86 + h(k, 10) * 0.2)));
  }
  cushion(K, [-0.86, 1.03, 0.6], [0.4, 0.34], 0.1, seed, MOSS);
  cushion(K, [0.9, 1.03, -0.5], [0.34, 0.46], 0.09, seed + 5, MOSS);
  K.of();
  return done();
}
/** A lamp of the weavers: a paper globe on a bent staff. The light of it is laid apart. */
export function buildSilkLamp(seed) {
  const [K, G, done] = bench(seed * 83 + 53);
  cushion(K, [0, 0, 0], 0.38, 0.12, seed, MOSS);
  bough(K, [[0, -0.05, 0], [-0.13, 1, 0.02], [-0.12, 1.9, -0.02], [0.08, 2.74, 0], [0.42, 3.0, 0], [0.74, 2.97, 0]], 0.085, 0.032, seed, { sides: 6, n: 2, ridge: 0.14, ...bark });
  wound(K, 7, 4, upright(() => [-0.115, 0], () => 0.1, 1.5, 1.74), seed, { lift: 0.012 });
  const [x, y] = [0.68, 2.26];
  for (const s of SIDES) thread(K, [[x + s * 0.02, 2.97, 0], [x + s * 0.07, 2.62, 0]], 0.012, SILK[4]);
  // Paper over hoops of split cane, brightest where the flame is.
  const [lo, hi] = seed % 2 ? [0xf0b468, 0xffecc4] : [0xb494ea, 0xeee2ff];
  const r = (v) => 0.12 + 0.2 * Math.sin(clamp(v, 0, 1) * Math.PI) ** 0.7;
  const n = 12;
  G.turn([x, y - 0.35, 0], 'y', times(7, (k) => [r(k / 6), (k / 6) * 0.7, (j) => mix(lo, hi, clamp(Math.sin(((k - 0.5) / 6) * Math.PI) * 1.1 - (j % 2) * 0.14, 0, 1))]), { sides: n });
  for (let k = 1; k < 6; k++) K.turn([x, y - 0.35 + (k / 6) * 0.7, 0], 'y', [[r(k / 6), -0.009], [r(k / 6) + 0.012, 0, PURPLE[3], SKIN.ROUGH], [r(k / 6), 0.009, PURPLE[3], SKIN.ROUGH]], { sides: n });
  K.turn([x, y + 0.34, 0], 'y', [[0.145, 0], [0.13, 0.05, GOLD[3], SKIN.BRASS], [0, 0.09, GOLD[4], SKIN.BRASS]], { sides: 10 });
  K.turn([x, y - 0.38, 0], 'y', [[0, -0.01], [0.09, 0, GOLD[2], SKIN.BRASS], [0.13, 0.035, GOLD[3], SKIN.BRASS]], { sides: 10 });
  // Its tassel, in the weavers' mauve.
  K.turn([x, 1.6, 0], 'y', [[0.05, 0], [0.034, 0.17, (j) => (j % 2 ? DYE[3] : shade(DYE[3], 0.8)), SKIN.ROPE], [0.044, 0.2, GOLD[3], SKIN.ROPE], [0.014, 0.23, DYE[3], SKIN.ROPE], [0.01, 0.3, DYE[3], SKIN.ROPE]], { sides: 7 });
  return done();
}

/* ------------------------------------------------------------ amber, and the reaping floor ------------------------------------------------------------ */

/**
 * A lump of amber standing on y 0: facets of dull gum, brightest where it is thin, half round and half broken. `prof` is its
 * half breadth from foot to tip. Gives back its skin: (q, t, out) a point on it.
 */
function gum(G, at, tall, prof, seed, { sides = 8, rows = 6, lean = [0, 0], deep = 0.86, P = AMBER, light = 0 } = {}) {
  const h = dice(seed, 21);
  const r = through(prof);
  const skin = (q, t, out = 0) => {
    const o = r(t) + (t < 0.995 ? out : 0);
    return [at[0] + Math.cos(q * TAU + seed) * o + lean[0] * t, at[1] + t * tall, at[2] + Math.sin(q * TAU + seed) * o * deep + lean[1] * t];
  };
  shell(G, sides, rows, (i, j) => skin(((i % sides) + (h(i % sides, 1) - 0.5) * 0.5) / sides, clamp((j + (j && j < rows ? (h(i % sides, j + 2) - 0.5) * 0.6 : 0)) / rows, 0, 1), (h(i % sides, 11) * 0.7 + h(i % sides, j + 12) * 0.3 - 0.6) * r(0.4) * 0.34), (i, j) => tone(P, 0.34 + light + (j / rows) * 0.3 + (h(i, 29) - 0.5) * 0.34 + (h(i, j + 30) - 0.5) * 0.26), { smooth: 0, wrap: true });
  return skin;
}
/** Bright cracks and a wet edge in amber: threads run down its skin. */
function flaws(G, skin, n, seed, c = AMBER[5]) {
  const h = dice(seed, 22);
  for (let k = 0; k < n; k++) {
    const [q, t0, l] = [h(k, 1), 0.24 + h(k, 2) * 0.44, 0.16 + h(k, 3) * 0.2];
    const P = along((t) => skin(q + (h(k, 4) - 0.5) * 0.12 * t + (hash3(Math.round(t * 4), k, seed, 1314) - 0.5) * 0.05, t0 + t * l, 0.03), 4);
    ribbon(G, P, P.map((p, i) => sub(skin(q, t0 + (i / 4) * l, 1), skin(q, t0 + (i / 4) * l, 0))), (t) => 0.022 * Math.sin(clamp(t, 0.05, 0.96) * Math.PI) + 0.002, c, { lift: 0.004 });
  }
}
/** Amber with something in it: seeds by threes a spider, a leaf, a hand. */
export function buildAmber(seed, tall = 3.2) {
  const [K, G, done] = bench(seed * 89 + 59);
  const h = dice(seed, 23);
  const w = 0.62 + h(1) * 0.16;
  const kind = seed % 3;
  const skin = gum(G, [0, 0.1, 0], tall * 0.94, [w * 1.2, w * 1.3, w * 1.22, w * 1.12, w * 0.98, w * 0.74, w * 0.36, 0.05], seed, { sides: 9, rows: 7, lean: [-0.3 + (seed % 2) * 0.5, -0.1], deep: 0.8, light: 0.08 });
  flaws(G, skin, 6, seed);
  // Smaller lumps have run out at its foot.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6 + h(k, 2) * 0.6 + 0.9;
    gum(G, polar(a, w * (1.4 + h(k, 3) * 0.24), 0), 0.34 + h(k, 4) * 0.5, [0.2, 0.24, 0.17, 0.02], seed * 5 + k, { sides: 6, rows: 3, light: -0.06 });
  }
  // What is in it lies on the side that looks into the room, a hand's depth down.
  const spot = (u, v) => {
    const t = clamp(0.5 + v / (tall * 0.94), 0, 1);
    const q = (Math.PI / 2 - seed - u / (w * 1.1)) / TAU;
    return skin(q, t, 0.05);
  };
  const out = (u) => { const q = Math.PI / 2 - u / (w * 1.1); return [Math.cos(q), 0.12, Math.sin(q)]; };
  const dark = 0x2c1204;
  const line = (P, r) => ribbon(K, P.map(([u, v]) => spot(u, v)), P.map(([u]) => out(u)), r, dark, { stuff: SKIN.BARE, lift: 0.012 });
  const blot = (u, v, a, b, c = dark, n = 10) => {
    K.next();
    K.of(SKIN.BARE);
    for (let k = 0; k < n; k++) {
      const [p, e] = [(k / n) * TAU, ((k + 1) / n) * TAU];
      K.face([[0, 0], [Math.cos(p) * a, Math.sin(p) * b], [Math.cos(e) * a, Math.sin(e) * b]].map(([x, y]) => go(spot(u + x, v + y), out(u + x), 0.02)), out(u), c, { rims: [0, 0, 0] });
    }
  };
  if (kind === 0) {
    blot(0, 0.3, 0.17, 0.23);
    blot(0, -0.04, 0.13, 0.13);
    for (const s of SIDES) for (let k = 0; k < 4; k++) line([[s * 0.1, -0.02 + k * 0.03], [s * 0.36, 0.26 - k * 0.12], [s * 0.42, 0.06 - k * 0.2], [s * 0.36, -0.12 - k * 0.2]], (t) => 0.026 - t * 0.017);
    for (const s of SIDES) line([[s * 0.05, -0.14], [s * 0.09, -0.24], [s * 0.03, -0.3]], (t) => 0.018 - t * 0.012);
  } else if (kind === 1) {
    line([[0.02, 0.02], [0.05, -0.34], [0.06, -0.68], [0.1, -0.86]], (t) => 0.075 + t * 0.03);
    blot(0.02, 0.1, 0.125, 0.15);
    for (let k = 0; k < 4; k++) line([[-0.085 + k * 0.062, 0.16], [-0.12 + k * 0.094, 0.32], [-0.14 + k * 0.106, 0.42 + (k === 1 || k === 2 ? 0.06 : 0)]], (t) => 0.026 - t * 0.012);
    line([[0.11, 0.06], [0.2, 0.14], [0.22, 0.25]], (t) => 0.028 - t * 0.014);
  } else {
    const c = 0x4a2a08;
    for (const s of SIDES) {
      const rim = times(7, (k) => [s * Math.sin((k / 6) * Math.PI) ** 0.8 * 0.25 * (1 - (k / 6) * 0.3), -0.4 + k * 0.145]);
      K.next();
      for (let k = 0; k < 6; k++) K.of(SKIN.BARE).face([[0, rim[k][1]], rim[k], rim[k + 1], [0, rim[k + 1][1]]].filter((p, i, l) => i === 0 || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-4).map(([u, v]) => go(spot(u, v), out(u), 0.016)), out(0), k % 2 ? c : shade(c, 0.8), { rims: [0, 0, 0, 0] });
      for (let k = 1; k < 5; k++) line([[0, -0.32 + k * 0.13], [s * 0.13, -0.2 + k * 0.13]], 0.008);
    }
    line([[0, -0.62], [0, 0], [0, 0.42]], (t) => 0.02 - t * 0.012);
  }
  K.of();
  rubble(K, times(9, (k) => { const a = (k / 9) * TAU + h(k, 5) * 0.4; return [Math.cos(a) * w * (1.4 + h(k, 6) * 0.4), Math.sin(a) * w * (1.16 + h(k, 6) * 0.3), 0.2 + h(k, 7) * 0.14, 0.16 + h(k, 8) * 0.2]; }), [STONE[1], STONE[2], STONE[0]], seed);
  return done();
}
/** Amber that ran down and set, tall as a doorway, in a row like teeth. */
export function buildAmberTeeth(seed) {
  const [K, G, done] = bench(seed * 97 + 61);
  const h = dice(seed, 24);
  const skin = gum(G, [0, 0, 0], 2.2, [0.44, 0.5, 0.42, 0.28, 0.14, 0.03], seed, { sides: 9, rows: 7, lean: [0.12, 0.02] });
  flaws(G, skin, 4, seed);
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + h(k) * 0.4;
    const o = 0.56 + h(k, 1) * 0.24;
    const high = 0.86 + h(k, 2) * 0.72;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    if (k % 2) gum(G, [x, 0, z], high, [0.27, 0.27, 0.18, 0.08, 0.02], seed * 5 + k, { sides: 7, rows: 4, lean: [x * 0.24, z * 0.24] });
    else K.of(SKIN.STONE).crystal([x, -0.02, z], [x * 0.3, 1, z * 0.3], high, 0.24, (t) => tone(STONE, 0.24 + t * 0.5), { sides: 6, seed: seed * 7 + k, bands: 2, flat: 0.8 });
  }
  K.of();
  rubble(K, times(8, (k) => { const a = (k / 8) * TAU + h(k, 5) * 0.5; return [Math.cos(a) * (0.72 + h(k, 6) * 0.24), Math.sin(a) * (0.72 + h(k, 6) * 0.24), 0.22 + h(k, 7) * 0.12, 0.14 + h(k, 8) * 0.12]; }), [STONE[1], STONE[2], STONE[0]], seed);
  return done();
}
const HUSK = [0x4a2006, 0x74380e, 0x9c5218, 0xbe6e26, 0xd89444];
/** The husk of something with a tail, split down its back and light as paper. It lies along z, its tail toward -z. */
export function buildShell(seed) {
  const [K, , done] = bench(seed * 101 + 67);
  const h = dice(seed, 25);
  const [LO, HI] = [0.42, 0.86];
  // The plates of its back, each lapping the next; the split between their halves gapes at the middle.
  const back = [[0.5, 0.36, 1.06], [0.62, 0.44, 0.74], [0.66, 0.48, 0.36], [0.66, 0.5, -0.02], [0.6, 0.48, -0.4], [0.5, 0.42, -0.76], [0.38, 0.35, -1.08]];
  back.forEach(([w, t, z], k) => {
    const gap = 0.05 + Math.sin((k / 6) * Math.PI) * 0.16;
    for (const s of SIDES) for (const inner of [0, 1]) shell(K, 5, 2, (i, j) => {
      const a = (i / 5) * (Math.PI / 2 + 0.34) + gap;
      const o = 1 + (j === 2 ? 0.07 : j * 0.03) - inner * 0.04;
      return [s * Math.sin(a) * w * o, 0.5 + Math.cos(a) * t * o + gap * 0.3 * (1 - i / 5), z + (j - 1) * 0.22 * (j === 2 ? 1.15 : 1)];
    }, (i, j) => tone(HUSK, (inner ? 0.2 : LO) + j * 0.16 + (i === 0 ? 0.24 : 0) + (h(k, i) - 0.5) * 0.12), { stuff: SKIN.BONE, side: inner ? s : -s, smooth: 0.6 });
  });
  // Belly, and its blunt head with a row of empty eyes.
  limb(K, [[0, 0.3, 1.1], [0, 0.26, 0.2], [0, 0.32, -1.1]], (t, q) => 0.26 + Math.abs(Math.cos(q)) * 0.2, (t, q, n, k) => tone(HUSK, 0.24 + (k % 2) * 0.1), { sides: 7, stuff: SKIN.BONE });
  limb(K, [[0, 0.46, 1.04], [0, 0.46, 1.34], [0, 0.4, 1.52]], (t, q) => (0.42 - t * 0.14) * (1 - Math.abs(Math.sin(q)) * 0.36), (t, q, n) => tone(HUSK, LO + n[1] * 0.3), { sides: 8, stuff: SKIN.BONE, capB: HUSK[1] });
  for (const s of SIDES) for (let k = 0; k < 2; k++) K.orb([s * (0.09 + k * 0.12), 0.58 - k * 0.05, 1.44 - k * 0.06], 0.05, 0x1a0c06, { rows: 3, sides: 6, stuff: SKIN.DARK });
  const joint = (P, r, n = 4) => {
    K.line(P, r, (t, j) => tone(HUSK, 0.5 + (j % 2) * 0.12 + t * 0.12), { sides: n, stuff: SKIN.BONE, ends: false });
    P.slice(1, -1).forEach((p) => K.orb(p, (typeof r === 'function' ? r(0.4) : r) * 1.4, HUSK[4], { rows: 3, sides: 5, stuff: SKIN.BONE }));
  };
  for (const s of SIDES) {
    // Claws held out in front of it, still open.
    joint([[s * 0.36, 0.46, 1.16], [s * 0.92, 0.72, 1.14], [s * 1.2, 0.5, 1.4]], (t) => 0.09 - t * 0.02, 6);
    limb(K, [[s * 1.14, 0.47, 1.34], [s * 1.26, 0.46, 1.56], [s * 1.2, 0.46, 1.78], [s * 1.04, 0.44, 1.92]], through([0.12, 0.17, 0.1, 0.015]), (t) => tone(HUSK, HI - t * 0.4), { sides: 6, stuff: SKIN.BONE });
    limb(K, [[s * 1.12, 0.45, 1.5], [s * 1.0, 0.45, 1.68], [s * 0.94, 0.44, 1.84]], through([0.07, 0.06, 0.012]), (t) => tone(HUSK, 0.7 - t * 0.4), { sides: 5, stuff: SKIN.BONE });
    for (let k = 0; k < 4; k++) {
      const z = 0.7 - k * 0.42;
      const fold = h(k, 7 + s) * 0.24;
      joint([[s * 0.46, 0.38, z], [s * (1.04 + fold), 0.82 - fold, z + 0.1 - k * 0.14], [s * (1.52 + k * 0.08), 0.42, z + 0.16 - k * 0.24], [s * (1.84 + k * 0.05), 0.02, z + 0.2 - k * 0.3]], (t) => 0.075 - t * 0.05);
    }
  }
  // Its tail, curled up over nothing; the sting is a tooth's length still.
  const tail = [[0, 0.42, -1.2], [0, 0.4, -1.72], [0, 0.66, -2.3], [0, 1.24, -2.66], [0, 1.82, -2.52], [0, 2.14, -2.1]];
  for (let k = 0; k < 5; k++) {
    const r = 0.27 - k * 0.026;
    limb(K, [tail[k], lerp3(tail[k], tail[k + 1], 0.5), lerp3(tail[k], tail[k + 1], 0.98)], (t) => r * (0.8 + Math.sin(t * Math.PI) * 0.22 + t * 0.08), (t, q, n, i, j) => tone(HUSK, LO + n[1] * 0.16 + (j % 2) * 0.1 + t * 0.14), { sides: 7, stuff: SKIN.BONE, capA: HUSK[1], capB: HUSK[1] });
  }
  limb(K, [[0, 2.12, -2.14], [0, 2.3, -1.98], [0, 2.4, -1.72], [0, 2.2, -1.46], [0, 1.98, -1.4]], through([0.12, 0.17, 0.12, 0.05, 0.006]), (t) => tone(HUSK, t > 0.5 ? 0.16 : HI), { sides: 6, stuff: SKIN.BONE });
  return done();
}
/** Grass cut at the height of a waist, by somebody who was not cutting grass. The cut stalks lie at +z. */
export function buildReapedGrass(seed) {
  const [K, , done] = bench(seed * 103 + 71);
  const h = dice(seed, 26);
  K.of(SKIN.EARTH).mound(0, 0, 1.12, 0.14, [0x3a4430, 0x46543a, 0x322c26], { seed, rings: 2, sides: 11, rough: 0.3 });
  const green = [0x5c6a24, 0x9c8a30, 0xdcc65e];
  const blade = (x, z, tall, lean, a, w, stood) => {
    const f = [Math.cos(a), 0, Math.sin(a)];
    const s = [-f[2], 0, f[0]];
    const at = (t, e) => go(go([x, 0.05 + tall * t * (1 - lean * t * 0.2), z], f, lean * t * t * tall), s, e * w * (stood ? 1 - t * 0.92 : 1 - t * 0.2));
    K.next();
    K.of(SKIN.STRAW);
    // A cut one ends on the slant, and is pale there.
    const n = stood ? 3 : 2;
    for (let j = 0; j < n; j++) for (const d of [1, -1]) {
      const [t, e] = [j / n, (j + 1) / n];
      const slant = !stood && j === n - 1 ? 0.06 / tall : 0;
      K.face([at(t, -1), at(t, 1), at(e + slant, 1), at(e - slant, -1)], go([0, 0.2, 0], f, d), mix(green[0], green[2], clamp(0.2 + t * 0.7 + h(x * 31, z * 17) * 0.3, 0, 1)), { tones: [0.74, 0.74, 1, 1], rims: [0, 0, 0, 0] });
    }
    if (!stood) K.face([at(1 - 0.06 / tall, -1), at(1 + 0.06 / tall, 1), go(at(1, 0), f, -0.03)], UP, 0xd8cc88, { rims: [0, 0, 0] });
  };
  for (let k = 0; k < 58; k++) {
    const a = k * 2.4;
    const o = Math.sqrt(k / 58) * 1.0;
    const stood = k % 9 === 4;
    blade(Math.cos(a) * o, Math.sin(a) * o, stood ? 1.6 + h(k) * 0.66 : 0.84 + h(k, 1) * 0.2, stood ? 0.3 + h(k, 2) * 0.24 : 0.1 + h(k, 2) * 0.16, h(k, 3) * TAU, 0.032 + h(k, 4) * 0.018, stood);
  }
  for (let k = 0; k < 13; k++) {
    // As they fell: all one way.
    const [x, z] = [-0.85 + k * 0.14, 1.02 + h(k, 5) * 0.3];
    const l = 0.7 + h(k, 6) * 0.5;
    const a = Math.PI / 2 - 0.4 + (h(k, 7) - 0.5) * 0.7;
    tape(K, [[x - Math.cos(a) * 0.2, 0.05, z - Math.sin(a) * 0.2], [x + Math.cos(a) * l * 0.5, 0.09 + (k % 3) * 0.03, z + Math.sin(a) * l * 0.4], [x + Math.cos(a) * l, 0.03, Math.min(2, z + Math.sin(a) * l * 0.8)]], (t) => 0.06 - t * 0.045, UP, mix(green[1], green[2], h(k, 8)), { stuff: SKIN.STRAW });
  }
  K.of();
  return done();
}
/** A sheaf bound and stood by the gleaners. There is no corn in the Loomdeep; it is spears. */
export function buildStook(seed) {
  const [K, , done] = bench(seed * 107 + 73);
  const h = dice(seed, 27);
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const o = Math.sqrt((k + 0.4) / 13) * 0.62;
    const tall = 1.75 + h(k) * 0.6;
    const foot = [Math.cos(a) * o, 0, Math.sin(a) * o];
    const neck = [Math.cos(a) * o * 0.3, 1.2, Math.sin(a) * o * 0.3];
    const top = lerp3(foot, neck, tall / 1.2);
    K.of(SKIN.WOOD).rod(foot, top, [0.03, 0.025], tone(PALE, 0.2 + h(k, 1) * 0.7), { sides: 5, ends: k % 3 === 1 ? 'b' : '' });
    const d = unit(sub(top, foot));
    if (k % 3 === 0) {
      // A leaf-shaped head, a rib down it.
      const s = unit(cross(d, [Math.cos(k), 0.1, Math.sin(k)]));
      const n = cross(s, d);
      const c = tone(IRON, 0.5 + h(k, 2) * 0.5);
      K.of(SKIN.IRON).turn(go(top, d, -0.05), d, [[0.034, 0], [0.036, 0.1, IRON[1]]], { sides: 6 });
      K.next();
      for (const e of SIDES) for (const f of SIDES) K.face([go(top, d, 0.05), go(go(top, d, 0.14), s, e * 0.062), go(top, d, 0.36), go(go(top, d, 0.14), n, f * 0.018)], go(go([0, 0, 0], n, f), s, e * 0.3), shade(c, e * f > 0 ? 1.06 : 0.84), { rims: [1, 1, 0, 0] });
    } else if (k % 3 === 1) for (let q = 0; q < 3; q++) K.of(SKIN.WOOD).crystal(go(top, [Math.cos(q * 2.1), 0, Math.sin(q * 2.1)], 0.012), d, 0.09 + h(k, q + 3) * 0.1, 0.012, 0xd8c49a, { sides: 3, bands: 1, seed: k + q });
  }
  // Silk round the neck of it, and a knot.
  wound(K, 12, 5, upright(() => [0, 0], (q, y) => 0.215 + ((y - 1.18) / 0.12) ** 2 * 0.03, 1.06, 1.3), seed, { lift: 0.016, laps: 1, light: 0.1, tuck: 0.12 });
  for (const s of SIDES) thread(K, [[0, 1.18, 0.22], [s * 0.1, 1.26, 0.28], [s * 0.15, 1.14, 0.28], [s * 0.13, 0.96, 0.28]], 0.018, SILK[5]);
  // Half a shield, sheared through on the slant.
  K.in([0.36, 0.42, 0.62], { yaw: 0.44, pitch: -0.44, roll: 0.3 }, () => {
    // Its rim, as far as the cut leaves it: `d` is how far the cut lies from the middle.
    const [n, d, way] = [18, 0.13, -1.1];
    const r = (a) => { const c = Math.cos(a - way); return c > d / 0.4 ? d / c : 0.4; };
    const p = (a, o, z) => [Math.cos(a) * o, Math.sin(a) * o, z];
    K.next();
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
      const m = (a + b) / 2;
      const cut_ = Math.cos(m - way) > d / 0.4;
      const [ra, rb] = [r(a), r(b)];
      const c = Math.abs(Math.cos(m)) * 0.4 < 0.09 ? GOLD[3] : tone(VELVET, 0.5 + (k % 3) * 0.12);
      K.of(SKIN.WOOD).face([p(a, 0.1, 0.07), p(a, ra, 0.07 - ra * 0.1), p(b, rb, 0.07 - rb * 0.1), p(b, 0.1, 0.07)], Z, c, { rims: [0, 0, 0, 0] });
      K.face([p(a, 0.1, 0.02), p(a, ra, 0.02 - ra * 0.1), p(b, rb, 0.02 - rb * 0.1), p(b, 0.1, 0.02)], [0, 0, -1], WOOD[1 + (k % 2)], { rims: [0, 0, 0, 0] });
      if (cut_) K.of(SKIN.END).face([p(a, ra, 0.07 - ra * 0.1), p(a, ra, 0.02 - ra * 0.1), p(b, rb, 0.02 - rb * 0.1), p(b, rb, 0.07 - rb * 0.1)], p(way, 1, 0), 0xd8b888);
      else K.line([p(a, 0.405, 0.01), p(b, 0.405, 0.01)], 0.026, IRON[2], { sides: 5, stuff: SKIN.IRON, ends: false });
    }
    K.of(SKIN.IRON).turn([0, 0, 0.05], Z, [[0.13, 0], [0.12, 0.05, IRON[2]], [0.07, 0.09, IRON[3]], [0, 0.105, IRON[3]]], { sides: 9 });
  });
  // Whose they were.
  K.in([-0.44, 0, 0.62], { yaw: -0.5, roll: 0.24 }, () => {
    K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0.2, 0], [0.21, 0.05, IRON[1]], [0.17, 0.06, IRON[2]], [0.17, 0.16, IRON[2]], [0.12, 0.27, IRON[2]], [0, 0.34, IRON[3]]], { sides: 11 });
    K.bar([0, 0.18, 0.17], [0, 0.02, 0.2], 0.04, 0.02, IRON[1], { up: Z });
  });
  K.of();
  return done();
}
/** Two hooked blades crossed over a way, each as long as a cart. They were on somebody. */
export function buildScythes(seed) {
  const [K, G, done] = bench(seed * 109 + 79);
  const h = dice(seed, 28);
  K.of(SKIN.EARTH).mound(0, 0, [1.4, 0.62], 0.42, [0x32281e, 0x3c3226, 0x2a221c], { seed, rings: 3, sides: 13, rough: 0.26 });
  for (let k = 0; k < 5; k++) bough(K, [[-1.2 + k * 0.6, 0.2, -0.3 + (k % 2) * 0.5], [-0.8 + k * 0.42, 0.52, 0.1 * (k % 3) - 0.1], [-0.3 + k * 0.32, 0.06, 0.4 - (k % 2) * 0.8]], 0.14, 0.07, seed * 3 + k, { sides: 6, n: 2, ...bark });
  const green = [0x22361a, 0x35522a, 0x4c743a, 0x6e9a4c, 0x9ec86a];
  for (const s of SIDES) {
    const z = s * 0.13;
    const P = [[s * 0.3, 0.1, z], [s * 0.78, 1.2, z], [s * 0.86, 2.4, z], [s * 0.4, 3.6, z], [-s * 0.5, 4.44, z], [-s * 1.35, 4.56, z], [-s * 2.14, 4.0, z]];
    const r = through([0.2, 0.17, 0.2, 0.25, 0.22, 0.13, 0.012]);
    // Flat as a blade, thick on its back, and saw-toothed like a mantis's.
    const pts = along((t) => { const v = t * 6; const i = Math.min(5, Math.floor(v)); const f = v - i; const g = (a, b, c, d) => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); const q = (n) => P[clamp(n, 0, 6)]; return [0, 1, 2].map((m) => g(q(i - 1)[m], q(i)[m], q(i + 1)[m], q(i + 2)[m])); }, 18);
    const side = pts.map((p, i) => { const f = unit(sub(pts[Math.min(18, i + 1)], pts[Math.max(0, i - 1)])); return [f[1] * s, -f[0] * s, 0]; });
    // `side` points off the back of the hook; the edge is inside the bend.
    const ring = (i, t) => [[0.62, 0], [0.4, 0.3], [-0.3, 0.17], [-1, 0], [-0.3, -0.17], [0.4, -0.3]].map(([a, b]) => go(go(pts[i], side[i], a * r(t)), Z, b * r(t)));
    shell(K, 6, 18, (i, j) => ring(j, j / 18)[s > 0 ? i % 6 : (6 - i) % 6], (i, j) => { const e = s > 0 ? i : 5 - i; return tone(green, (e === 2 || e === 3 ? 0.7 : e === 1 || e === 4 ? 0.44 : 0.2) + (h(j, e) - 0.5) * 0.16 + (j / 18) * 0.14); }, { stuff: SKIN.BONE, wrap: true, smooth: 0.3 });
    for (const j of [1, 4, 7]) K.orb(go(pts[j], side[j], r(j / 18) * 0.5), r(j / 18) * 0.5, green[1], { rows: 3, sides: 6, stuff: SKIN.BONE });
    for (let j = 2; j < 16; j++) K.of(SKIN.BONE).crystal(go(lerp3(pts[j], pts[j + 1], 0.5), side[j], -r(j / 18) * 0.9), go([0, 0, 0], side[j], -1), 0.12, 0.034, green[4], { sides: 3, bands: 1, seed: j });
    // Its edge has kept a light of its own.
    for (const d of SIDES) {
      const E = pts.slice(3).map((p, i) => go(go(p, side[i + 3], -0.78 * r((i + 3) / 18)), Z, d * 0.07 * r((i + 3) / 18)));
      ribbon(G, E, E.map(() => [0, 0, d]), (t) => 0.016 * (1 - t * 0.6), 0xd8ffb0, { lift: 0.012 });
    }
  }
  K.of();
  return done();
}
/** The end of a rope of the old weavers', for a handrail nobody has needed since. Its rope runs along +x to `far`. */
export function buildRopePost(far = 3) {
  const [K, , done] = bench(131);
  const O = [0, 0, 0];
  K.of(SKIN.WOOD).turn(O, 'y', [[0.17, 0], [0.16, 0.12, WOOD[0]], [0.12, 0.18, WOOD[1]], [0.14, 0.8, WOOD[2]], [0.11, 0.86, WOOD[1]], [0.11, 1.5, WOOD[2]]], { sides: 8 });
  K.turn(O, 'y', [[0.15, 1.49], [0.15, 1.54, GOLD[2], SKIN.BRASS], [0.08, 1.58, GOLD[1], SKIN.BRASS], [0.13, 1.65, GOLD[3], SKIN.BRASS], [0.08, 1.72, GOLD[3], SKIN.BRASS], [0, 1.74, GOLD[4], SKIN.BRASS]], { sides: 8 });
  // Three turns of it round the post, one over the other.
  for (let k = 0; k < 3; k++) thread(K, along((t) => [Math.cos(t * TAU + k) * 0.152, 1.16 + k * 0.066 + Math.sin(t * TAU + k * 2) * 0.012, Math.sin(t * TAU + k) * 0.152], 8), 0.036, SILK[3 + (k % 2)], 4);
  const n = 6 + Math.round(far * 0.8);
  const at = (t) => [0.12 + (far - 0.12) * t, 1.2 - Math.sin(t * Math.PI) * 0.34, 0];
  // Two strands laid round each other.
  for (const s of SIDES) K.line(along((t) => { const a = t * n * 2.2 + (s > 0 ? 0 : Math.PI); return go(at(t), [0, Math.cos(a), Math.sin(a)], t > 0.99 ? 0 : 0.026); }, n * 2), 0.036, s > 0 ? SILK[4] : SILK[3], { sides: 3, stuff: SKIN.ROPE, ends: false });
  return done();
}
/** Where a bridge of silk is made fast: a block cut with the weavers' band, cords going up out of the light. */
export function buildAnchor(seed, tall = 10) {
  const [K, , done] = bench(seed * 113 + 83);
  const h = dice(seed, 30);
  K.of(SKIN.STONE).box(-0.9, 0, -0.9, 0.9, 0.16, 0.9, STONE[2]);
  K.box(-0.84, 0.16, -0.84, 0.84, 1.04, 0.84, STONE[1], { skip: 'na' });
  K.box(-0.9, 1.04, -0.9, 0.9, 1.2, 0.9, STONE[3], { skip: '' });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    const [u, n] = [[Math.cos(a), 0, -Math.sin(a)], [Math.sin(a), 0, Math.cos(a)]];
    weaveFlat(K, go(go([0, 0.24, 0], u, -0.8), n, 0.84), u.map((v) => v * 1.6), [0, 0.72, 0], 3, CUT, { stuff: SKIN.STONE });
  }
  K.of(SKIN.BRASS).turn([0, 1.2, 0], 'y', [[0.54, 0], [0.54, 0.09, GOLD[2]], [0.48, 0.15, GOLD[3]], [0.38, 0.16, GOLD[3]], [0.33, 0.06, GOLD[0]]], { sides: 18 });
  for (let k = 0; k < 8; k++) K.orb([Math.cos(k * 0.785) * 0.45, 1.37, Math.sin(k * 0.785) * 0.45], 0.036, GOLD[4], { rows: 3, sides: 5 });
  const N = 15;
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + seed;
    // Each is three strands, laid up together at the ring and coming apart as it climbs.
    for (let q = 0; q < 2; q++) K.line(along((t) => {
      const o = 0.24 + t * 0.4 + t * t * 0.76;
      const b = t * 17 + q * Math.PI + h(k) * 6;
      return [Math.cos(a) * o + Math.cos(b) * 0.055, 1.22 + (tall - 1.22) * t, Math.sin(a) * o + Math.sin(b) * 0.055];
    }, N), (t) => 0.078 - t * 0.02, (t, j) => SILK[3 + ((j + q) % 2)], { sides: 4, stuff: SKIN.ROPE, ends: false });
  }
  for (let k = 0; k < 6; k++) stay(K, polar(k * 1.05 + 0.3, 0.3, 1.9 + h(k, 2) * 0.8), polar(k * 1.05 + 0.3, 0.8, 1.21), 0.028, { sag: 0.1, n: 4 });
  // Turns taken round all of them where they part.
  wound(K, 11, 5, upright(() => [0, 0], (q, y) => 0.36 + (y - 2.6) ** 2 * 0.3, 2.3, 2.9), seed, { lift: 0.022, laps: 1, tuck: 0.14 });
  return done();
}

/* ------------------------------------------------------------ honey, and paper ------------------------------------------------------------ */

/**
 * Six-sided cells `r` across the flats' half, laid over a field: `on(u, v, lift)` puts them, `out` the way they face, `keep(u, v)`
 * where there are any, `what(u, v, k)` what each is: 'open', 'full' (honey, alight), or 'shut'. `C` its colours: wall, pit, lid, full.
 */
function cells(K, G, on, out, [u0, u1, v0, v1], r, keep, what, C, seed, { high = 0.05 } = {}) {
  const N = typeof out === 'function' ? out : () => out;
  const [dx, dy] = [r * Math.sqrt(3), r * 1.5];
  const hexes = times(6, (i) => [Math.sin((i / 6) * TAU), Math.cos((i / 6) * TAU)]);
  for (let j = 0, v = v0; v <= v1; j++, v += dy) for (let i = 0, u = u0 + (j % 2 ? dx / 2 : 0); u <= u1; i++, u += dx) {
    if (!keep(u, v)) continue;
    const luck = hash3(i, j, seed, 1320);
    const kind = what(u, v, hash3(j, i, seed, 1321));
    const P = (o, l) => hexes.map(([a, b]) => on(u + a * r * o, v + b * r * o, l));
    const n = N(u, v);
    K.next();
    if (kind === 'shut') {
      // Capped: a lid a little domed.
      const [rim, c] = [P(1, high * 0.7), on(u, v, high * 1.2)];
      rim.forEach((p, q) => K.face([p, rim[(q + 1) % 6], c], n, shade(C.lid, 0.86 + luck * 0.2 + (q % 2) * 0.05), { rims: [0.6, 0, 0] }));
      continue;
    }
    const [rim, lip] = [P(1, high), P(0.8, high)];
    const wall = shade(C.wall, 0.9 + luck * 0.2);
    rim.forEach((p, q) => K.face([p, rim[(q + 1) % 6], lip[(q + 1) % 6], lip[q]], n, wall, { rims: [0, 0, 0.5, 0] }));
    if (kind === 'full') G.next().face(P(0.8, high * 0.6), n, typeof C.full === 'function' ? C.full(luck) : shade(C.full, 0.84 + luck * 0.24));
    else {
      const pit = P(0.7, 0.004);
      lip.forEach((p, q) => { if (q % 6 < 4) K.face([p, lip[(q + 1) % 6], pit[(q + 1) % 6], pit[q]], go([0, 0, 0], sub(on(u, v, 0), p), 1), shade(C.wall, 0.56), { rims: [0, 0, 0, 0] }); });
      K.face(pit, n, C.pit, { rims: [0, 0, 0, 0, 0, 0] });
    }
  }
}
/** Honey on its way down, `r` thick: darkest where it is thickest. */
const honey = (G, P, r, sides = 6) => limb(G, P, r, (t, q, n, k, j) => tone(HONEY, 0.5 + n[1] * 0.2 + (n[0] + n[2]) * 0.14 + ((k + j) % 2) * 0.06), { sides, capB: HONEY[3] });
/** A pool of it on the floor, `rx` by `rz`. */
function pool(G, [x, y, z], [rx, rz], high, seed) {
  const h = dice(seed, 33);
  const edge = times(14, (k) => 0.82 + h(k) * 0.3);
  shell(G, 14, 2, (i, j) => { const a = (i / 14) * TAU; const o = edge[i % 14] * [1, 0.86, 0][j]; return [x + Math.cos(a) * rx * o, y + [0, 0.7, 1][j] * high, z + Math.sin(a) * rz * o]; }, (i, j) => tone(HONEY, j ? 0.52 + h(i, 3) * 0.12 : 0.34 + h(i, 2) * 0.1), { wrap: true, smooth: 0 });
}
/** A skep of straw as high as a hut, honey at its door. */
export function buildSkep(seed, s = 1) {
  const [K, G, done] = bench(seed * 127 + 89);
  const h = dice(seed, 31);
  for (const k of SIDES) K.of(SKIN.WOOD).box(k * 0.66 - 0.09, 0, -0.62, k * 0.66 + 0.09, 0.25, 0.62, WOOD[0]);
  K.boards([-0.94, 0.38, 0.8], [1.88, 0, 0], [0, 0, -1.6], 6, 0.12, (k) => tone(PALE, 0.4 + h(k) * 0.4), { ragged: 0.03 });
  // Straw rope coiled up to a point, sewn at every turn.
  const r = through([0.75, 0.78, 0.75, 0.68, 0.55, 0.37, 0.15].map((v) => v * s));
  const n = s < 0.9 ? 11 : 13;
  const rope = (1.38 * s) / n;
  const prof = [[r(0) - 0.02, 0]];
  for (let k = 0; k < n; k++) {
    const [y, o] = [k * rope, r((k + 0.4) / n)];
    const c = (j) => tone(STRAW, 0.4 + ((j * 7 + k * 3) % 5) * 0.09 + (h(k, 2) - 0.5) * 0.3);
    prof.push([o + rope * 0.12, y + rope * 0.3, c, SKIN.STRAW], [o + rope * 0.1, y + rope * 0.72, c, SKIN.STRAW], [r((k + 0.94) / n) - rope * 0.24, y + rope, 0x5a4018, SKIN.STRAW]);
  }
  K.turn([0, 0.38, 0], 'y', prof, { sides: 20, smooth: true });
  K.turn([0, 0.38 + 1.38 * s, 0], 'y', [[r(1) * 0.9, -0.03], [r(1) * 0.8, 0.03 * s, STRAW[1], SKIN.STRAW], [0, 0.05 * s, STRAW[2], SKIN.STRAW]], { sides: 9 });
  for (let k = 0; k < 15; k++) {
    // Stitches of split bramble.
    const [a, t] = [k * 2.4 + 0.4, 0.06 + (k / 15) * 0.8];
    const f = (e) => polar(a + e * 0.05, r(t + e * 0.05) + rope * 0.18, 0.38 + (t + e * 0.05) * 1.38 * s);
    thread(K, [f(-1), f(0), f(1)], 0.012, WOOD[1]);
  }
  // The door, a ring of rope about it, and what runs out of it.
  const [z, y] = [0.755 * s, 0.4];
  const arch = (o) => times(9, (k) => [Math.cos((k / 8) * Math.PI) * 0.17 * o, y + Math.sin((k / 8) * Math.PI) * 0.27 * o, z + 0.06]);
  K.of(SKIN.DARK).face([...arch(1)], Z, 0x120c06);
  K.line(arch(1.14).map((p, k) => (k % 8 ? p : [p[0], 0.385, p[2]])), 0.036, STRAW[2], { sides: 5, stuff: SKIN.STRAW });
  const brink = Math.max(0.845, z + 0.12);
  const run = [[0.05, 0.43, z + 0.05], [0.07, 0.41, (z + 0.05 + brink) / 2], [0.1, 0.385, brink], [0.11, 0.26, brink + 0.01], [0.11, 0.12, brink]];
  honey(G, run, through([0.05, 0.085, 0.06, 0.035, 0.05]));
  K.of();
  return done();
}
/** Comb hung in slabs, back to -z, honey going down from it to the floor. */
export function buildComb(seed, tall = 5) {
  const [K, G, done] = bench(seed * 131 + 97);
  const h = dice(seed, 34);
  const C = { wall: 0xd8b060, pit: 0x4a2a08, lid: 0xe6c886, full: (l) => tone(HONEY, 0.52 + l * 0.34) };
  for (let k = 0; k < 3; k++) {
    const [cx, z] = [(k - 1) * 1.1, 0.12 + k * 0.12];
    const low = tall * (0.14 + h(k) * 0.34);
    // A slab: straight where it hangs from the roof, a tongue where it ends.
    const hang = (u) => low + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 0.9;
    const top = (u) => tall - Math.abs(u) * 0.4;
    const edge = [...times(9, (i) => { const u = -1 + i / 4; return [cx + u * 0.9, hang(u)]; }), ...times(5, (i) => { const u = 1 - i / 2; return [cx + u * 0.9, top(u)]; })];
    const deep = 0.42;
    K.next();
    K.of(SKIN.BONE);
    edge.forEach((p, i) => {
      const q = edge[(i + 1) % edge.length];
      // Its edge is thinner than its middle, and rounded over.
      const c = [cx, tall * 0.6];
      const f = (e, z0, o) => [c[0] + (e[0] - c[0]) * o, c[1] + (e[1] - c[1]) * o, z0];
      K.face([f(p, z - deep, 1), f(q, z - deep, 1), f(q, z - 0.09, 1), f(p, z - 0.09, 1)], [q[1] - p[1], p[0] - q[0], 0], shade(0xb48c4c, 0.86 + (i % 3) * 0.06), { rims: [0, 0, 0, 0] });
      K.face([f(p, z - 0.09, 1), f(q, z - 0.09, 1), f(q, z, 0.95), f(p, z, 0.95)], [(q[1] - p[1]) * 1.2, (p[0] - q[0]) * 1.2, 0.6], 0xcca25a, { rims: [0, 0, 0, 0] });
    });
    const lit = edge.map(([x, y]) => [cx + (x - cx) * 0.95, tall * 0.6 + (y - tall * 0.6) * 0.95, z]);
    for (let i = 0; i < 4; i++) K.face([lit[i], lit[i + 1], lit[7 - i], lit[8 - i]], Z, 0xb48c4c, { rims: [0, 0, 0, 0] });
    K.face([lit[8], lit[9], lit[10], lit[11], lit[12], lit[13], lit[0]], Z, 0xb48c4c, { rims: [0, 0, 0, 0, 0, 0, 0] });
    const room = (x, y) => { const u = (x - cx) / 0.9; return Math.abs(u) < 0.88 && y > hang(clamp(u, -1, 1)) + 0.17 && y < top(u) - 0.18; };
    // Old cells above are shut; those that are being filled lie in a band that sags; the rest wait.
    const band = (x, y) => (y - hang(clamp((x - cx) / 0.9, -1, 1))) / (tall - low);
    cells(K, G, (u, v, l) => [u, v, z + l], Z, [cx - 0.86, cx + 0.86, low + 0.18, tall], 0.168, (x, y) => room(x, y) && !(k < 2 && (x - cx) > 0.44 && y > tall * (0.14 + h(k + 1) * 0.34) + 0.5), (x, y, l) => { const b = band(x, y) + (l - 0.5) * 0.34; return b > 0.6 ? 'shut' : b > 0.26 ? 'full' : 'open'; }, C, seed * 3 + k);
  }
  for (let k = 0; k < 4; k++) {
    const x = -1.2 + k * 0.8;
    const y = tall * (0.02 + h(k, 3) * 0.14);
    const z = 0.18 + clamp(Math.round((x + 1.1) / 1.1), 0, 2) * 0.12;
    honey(G, [[x, tall * 0.42, z], [x + 0.02, tall * 0.34, z + 0.05], [x + 0.03, tall * 0.2, z + 0.09], [x + 0.02, y + 0.18, z + 0.1], [x + 0.02, y, z + 0.1]], through([0.03, 0.08, 0.045, 0.05, 0.085]));
  }
  pool(G, [0, 0, 0.5], [1.4, 0.64], 0.13, seed);
  K.of();
  return done();
}
/** Where the honey is put by: a trestle, jars under linen, a smoker left smoking. */
export function buildHoneyTable(seed) {
  const [K, G, done] = bench(seed * 137 + 101);
  const h = dice(seed, 35);
  K.boards([-1.4, 1.02, 0.6], [2.8, 0, 0], [0, 0, -1.2], 5, 0.08, (k) => tone(WOOD, 0.5 + h(k) * 0.4), { ragged: 0.03 });
  for (const s of SIDES) {
    for (const d of SIDES) K.bar([s * 1.2, 0, d * 0.48], [s * 1.2, 0.94, d * 0.36], 0.12, 0.1, WOOD[1], { up: [1, 0, 0], stuff: SKIN.WOOD });
    K.bar([s * 1.2, 0.3, -0.42], [s * 1.2, 0.3, 0.42], 0.08, 0.08, WOOD[0], { stuff: SKIN.WOOD });
  }
  for (const [x, z, s] of [[-1.1, -0.2, 1], [-0.72, -0.3, 0.8], [-0.9, 0.2, 0.7]]) {
    // Honey behind glass, darkest at the foot; linen tied over it.
    G.turn([x, 1.03, z], 'y', [[0, 0], [0.13 * s, 0.0, HONEY[1]], [0.155 * s, 0.04 * s, HONEY[2]], [0.16 * s, 0.24 * s, HONEY[4]], [0.12 * s, 0.33 * s, HONEY[3]]], { sides: 11 });
    K.turn([x, 1.03 + 0.33 * s, z], 'y', [[0.185 * s, -0.05 * s], [0.125 * s, 0.005, (j) => (j % 2 ? LINEN[3] : LINEN[1]), SKIN.CLOTH], [0.15 * s, 0.04 * s, LINEN[4], SKIN.CLOTH], [0, 0.062 * s, LINEN[4], SKIN.CLOTH]], { sides: 11 });
    K.turn([x, 1.03 + 0.33 * s, z], 'y', [[0.126 * s, -0.012], [0.142 * s, 0.004, DYE[3], SKIN.ROPE], [0.126 * s, 0.02, DYE[3], SKIN.ROPE]], { sides: 9 });
  }
  // The smoker: a tin fire box, its spout, a bellows on its back.
  const O = [0.9, 1.02, -0.1];
  K.turn(O, 'y', [[0.19, 0], [0.2, 0.03, GOLD[1], SKIN.BRASS], [0.185, 0.05, GOLD[2], SKIN.BRASS], [0.185, 0.32, GOLD[2], SKIN.BRASS], [0.2, 0.34, GOLD[3], SKIN.BRASS], [0.1, 0.46, GOLD[2], SKIN.BRASS], [0.05, 0.6, GOLD[3], SKIN.BRASS], [0.03, 0.58, 0x201408, SKIN.BRASS]], { sides: 13 });
  K.in([1.14, 1.05, -0.1], { roll: 0.1 }, () => {
    for (const x of [0, 0.12]) K.box(x, 0, -0.12, x + 0.025, 0.34, 0.12, WOOD[2]);
    for (let k = 0; k < 3; k++) K.box(0.025 + k * 0.033, 0.03, -0.1 + (k % 2) * 0.02, 0.05 + k * 0.033, 0.31, 0.1 - (k % 2) * 0.02, 0x5c3a24, { stuff: SKIN.LEATHER });
  });
  K.line(along((t) => [0.9 + Math.sin(t * 7) * 0.08 * (0.3 + t), 1.6 + t * 0.66, -0.1 + Math.cos(t * 6) * 0.05 * t], 9), (t) => 0.045 * Math.sin(clamp(t * 0.9 + 0.08, 0, 1) * Math.PI) + 0.002, (t) => mix(0x9a968e, 0xd0ccc4, t), { sides: 5, stuff: SKIN.BARE, ends: false });
  // The tally of it, in a neat hand.
  for (let k = 0; k < 4; k++) K.in([0.1 + (k % 2) * 0.2 - k * 0.05, 1.022 + k * 0.007, 0.16 - k * 0.08], { yaw: 0.3 - k * 0.24 }, () => {
    K.of(SKIN.CLOTH).face([[-0.12, 0, 0.16], [0.12, 0.008, 0.16], [0.12, 0, -0.16], [-0.12, 0.006, -0.16]], UP, LINEN[4]);
    for (let q = 0; q < 5; q++) K.of(SKIN.BARE).face([[-0.09, 0.011, -0.1 + q * 0.05], [0.02 + h(k, q) * 0.07, 0.011, -0.1 + q * 0.05], [0.02 + h(k, q) * 0.07, 0.011, -0.09 + q * 0.05], [-0.09, 0.011, -0.09 + q * 0.05]], UP, 0x4a3a50, { rims: [0, 0, 0, 0] });
  });
  candle(K, G, [0.42, 1.02, -0.32], { h: 0.24, r: 0.045, flameH: 0.13 });
  K.in([0.4, 0, 0.06], 0, () => {
    // A crate under it, half its lid off.
    for (const s of SIDES) K.boards([-0.42, 0.06, s * 0.3], [0.84, 0, 0], [0, 0.44, 0], 3, 0.03, (k) => tone(PALE, 0.3 + h(k, s + 4) * 0.4), { ragged: 0 });
    for (const s of SIDES) K.box(s * 0.42 - 0.03, 0, -0.33, s * 0.42 + 0.03, 0.53, 0.33, PALE[1], { stuff: SKIN.WOOD });
    K.boards([-0.46, 0.55, 0.3], [0.92, 0, 0], [0, 0, -0.42], 3, 0.03, (k) => tone(PALE, 0.5 + h(k, 6) * 0.3), { ragged: 0.03 });
  });
  K.of();
  return done();
}
/** The great paper nest: walls of it lapped one over another, and somebody at two of the doors. */
export function buildPaperNest(seed, tall = 5.4) {
  const [K, G, done] = bench(seed * 139 + 103);
  const h = dice(seed, 36);
  const r = through([0.72, 0.98, 1.16, 1.32, 1.38, 1.36, 1.26, 1.1, 0.86, 0.58, 0.18]);
  const at = (a, t, out = 0) => { const o = r(t) * (1 + Math.sin(a * 2 + t * 5 + seed) * 0.03) + out; return [Math.cos(a) * o, t * tall, Math.sin(a) * o]; };
  const doors = times(6, (k) => ({ a: k * 1.9 + seed, t: 0.16 + k * 0.12 }));
  // Skirts of paper from the foot up, each in scallops over the head of the one below, streaked with what it was chewed from.
  const [N, M] = [24, 17];
  for (let j = 0; j < M; j++) {
    const spin = j * 0.7;
    const lip = (i) => Math.abs(Math.sin(((i % N) / N) * TAU * 3 + spin)) ** 0.6;
    const streak = (i, b) => tone(PAPER, 0.16 + noise3(i * 0.5, j * 1.7 + b, seed, 1322) * 0.9);
    shell(K, N, 2, (i, b) => {
      const a = ((i % N) / N) * TAU + spin * 0.05;
      const t = clamp((j + [-0.36 * lip(i) - 0.06, 0.4, 1.06][b]) / M, 0, 1);
      return at(a, t, [0.1, 0.075, -0.02][b] * (j < M - 1 ? 1 : 0.5));
    }, (i, b) => shade(streak(i, b), b ? 0.86 : 1.06), { stuff: SKIN.CLOTH, wrap: true, smooth: 0.7 });
  }
  K.turn([0, tall * 0.985, 0], 'y', [[r(0.985) + 0.02, 0], [0.1, 0.06, PAPER[2], SKIN.CLOTH], [0, 0.09, PAPER[1], SKIN.CLOTH]], { sides: 9 });
  doors.forEach(({ a, t }, k) => {
    // A door is a short sleeve of the same paper.
    const [out, side] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
    const c = at(a, t, 0.02);
    const ring = (o, d) => times(10, (q) => go(go(go(c, side, Math.cos((q / 10) * TAU) * o), UP, Math.sin((q / 10) * TAU) * o * 0.94), out, d));
    const rings = [ring(0.42, 0), ring(0.35, 0.17), ring(0.27, 0.19), ring(0.24, 0.07)];
    for (let b = 0; b < 3; b++) for (let q = 0; q < 10; q++) K.next().face([rings[b][q], rings[b][(q + 1) % 10], rings[b + 1][(q + 1) % 10], rings[b + 1][q]], go(go(go([0, 0, 0], side, Math.cos(((q + 0.5) / 10) * TAU) * [1, 0.2, -1][b]), UP, Math.sin(((q + 0.5) / 10) * TAU) * [1, 0.2, -1][b]), out, [0.4, 1, 0.3][b]), tone(PAPER, [0.5, 0.94, 0.2][b] + (h(k, q + b) - 0.5) * 0.24), { stuff: SKIN.CLOTH, rims: [0, 0, 0, 0] });
    K.of(SKIN.DARK).face(rings[3], out, 0x100c0a, { rims: times(10, () => 0) });
    if (k % 2) for (const s of SIDES) G.next().face(times(6, (q) => go(go(go(c, side, s * 0.085 + Math.cos((q / 6) * TAU) * 0.036), UP, 0.03 + Math.sin((q / 6) * TAU) * 0.05), out, 0.085)), out, 0xff7a30);
  });
  K.of();
  return done();
}
/** A comb of paper on its stalk, grubs in some of the cells of it. */
export function buildPaperComb(seed) {
  const [K, G, done] = bench(seed * 149 + 107);
  const h = dice(seed, 37);
  K.turn([0, 0, 0], 'y', [[0.42, 0], [0.24, 0.14, PAPER[1], SKIN.CLOTH], [0.13, 0.4, PAPER[2], SKIN.CLOTH], [0.1, 1.4, PAPER[1], SKIN.CLOTH], [0.1, 2.72, PAPER[2], SKIN.CLOTH], [0.05, 2.9, PAPER[3], SKIN.CLOTH], [0, 2.92, PAPER[3], SKIN.CLOTH]], { sides: 8 });
  const C = { wall: PAPER[4], pit: 0x241c16, lid: PAPER[5], full: (l) => mix(0xe8b83a, 0xffe070, l) };
  [[0.9, 1.4], [1.7, 1.14], [2.5, 0.8]].forEach(([y, r], k) => {
    const n = 18;
    const edge = (q) => r * (0.94 + hash3(((q % n) + n) % n, k, seed, 1323) * 0.08);
    const face = (o) => y + 0.112 - (o / r) * 0.037;
    const turn = (j) => ((q) => tone(PAPER, 0.3 + j * 0.16 + (h(q, j + k * 5) - 0.5) * 0.3));
    // Its rim, in three thicknesses of paper; its under side, going in to the stalk; its face, with the cells on it.
    const rows = [[0.1, -0.16], [0.7, -0.14], [0.97, -0.1], [1.0, 0], [0.965, 0.075]];
    shell(K, n, 4, (i, j) => { const a = (i / n) * TAU; const o = edge(i) * rows[j][0]; return [Math.cos(a) * o, y + rows[j][1], Math.sin(a) * o]; }, (i, j) => turn(j)(i), { stuff: SKIN.CLOTH, wrap: true, smooth: 0.5 });
    const rim = times(n, (i) => { const a = (i / n) * TAU; const o = edge(i) * 0.965; return [Math.cos(a) * o, y + 0.075, Math.sin(a) * o]; });
    K.next();
    rim.forEach((p, i) => K.of(SKIN.CLOTH).face([p, rim[(i + 1) % n], [0, y + 0.11, 0]], UP, PAPER[2], { rims: [0, 0, 0] }));
    cells(K, G, (u, v, l) => [u, face(Math.hypot(u, v)) + l, -v], UP, [-r, r, -r, r], 0.158, (u, v) => { const o = Math.hypot(u, v); return o < r * 0.86 && o > 0.2; }, (u, v, l) => (l < 0.12 ? 'full' : l < 0.34 ? 'shut' : 'open'), C, seed * 3 + k);
  });
  K.of();
  return done();
}

/* ------------------------------------------------------------ the grotto, and what is laid up in it ------------------------------------------------------------ */

/** A stone the moon got into, growing in a fan; moths asleep on it. */
export function buildMoonstone(seed, tall = 3.4) {
  const [K, G, done] = bench(seed * 151 + 109);
  const h = dice(seed, 38);
  const blue = [0x3c5cb0, 0x5a7ed4, 0x86aef2, 0xb8d8ff, 0xf0f8ff];
  const stems = [[0, 0, 0, tall, 0.52, 0], ...times(5, (k) => { const a = k * 1.257 + h(k) * 0.4; return [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.36 + h(k, 1) * 0.2, tall * (0.4 + h(k, 2) * 0.26), 0.3 + h(k, 3) * 0.1, a]; })];
  const tops = stems.map(([x, z, lean, l, r, a], k) => {
    const d = unit([Math.cos(a) * lean, 1, Math.sin(a) * lean]);
    const from = [x, -0.02, z];
    G.crystal(from, d, l, r, (t, q) => tone(blue, 0.2 + t * 0.34 + [0.34, 0, 0.14, 0.42, 0.06, 0.22][q % 6] * 0.9), { sides: 6, seed: seed * 5 + k, bands: 3, shoulder: 0.78, foot: 0.86, flat: 0.86, tip: blue[4] });
    return [from, d, l, r];
  });
  // Smaller ones about their feet.
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + h(k, 6);
    G.crystal(polar(a, 0.84 + h(k, 7) * 0.2, 0), [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.3 + h(k, 8) * 0.34, 0.09, (t, q) => tone(blue, 0.34 + t * 0.4 + (q % 2) * 0.2), { sides: 5, seed: k, bands: 2 });
  }
  rubble(K, times(11, (k) => { const a = (k / 11) * TAU + h(k, 9) * 0.3; return [Math.cos(a) * (0.84 + h(k, 10) * 0.24), Math.sin(a) * (0.84 + h(k, 10) * 0.24), 0.2 + h(k, 11) * 0.12, 0.13 + h(k, 12) * 0.14]; }), [0x2a303e, 0x3a4252, 0x4c566a], seed);
  for (let k = 0; k < 4; k++) {
    const [from, d, l, r] = tops[[0, 1, 0, 3][k]];
    const a = k * 2.2 + seed;
    const side = unit(cross(d, [Math.sin(a), 0, -Math.cos(a)]));
    const p = go(go(from, d, l * (0.4 + h(k, 13) * 0.3)), side, r * 0.84);
    const across = unit(cross(d, side));
    // Wings laid open on the stone, dusted, with a dark eye on each.
    K.in([0, 0, 0], 0, () => {
      const f = (u, v, w) => go(go(go(p, across, u), d, v), side, w);
      for (const s of SIDES) for (const [P, c] of [[[[0.01, 0.06, 0.03], [0.17, 0.15, 0.06], [0.21, 0.06, 0.05], [0.1, -0.03, 0.03]], PAPER[5]], [[[0.01, 0, 0.025], [0.12, 0.0, 0.045], [0.14, -0.1, 0.04], [0.05, -0.14, 0.03]], PAPER[4]]]) {
        const W = P.map(([u, v, w]) => f(u * s, v, w));
        K.next().face(W, side, c, { stuff: SKIN.CLOTH });
        K.face(W, go([0, 0, 0], side, -1), shade(c, 0.6), { stuff: SKIN.CLOTH });
        const e = P.reduce((m, q) => m.map((v, i) => v + q[i] / 4), [0, 0, 0]);
        K.face(times(5, (q) => f(e[0] * s + Math.cos(q * 1.257) * 0.018, e[1] + Math.sin(q * 1.257) * 0.018, e[2] + 0.012)), side, PURPLE[2], { stuff: SKIN.CLOTH, rims: [0, 0, 0, 0, 0] });
      }
      K.line([f(0, 0.09, 0.035), f(0, 0, 0.045), f(0, -0.1, 0.03)], (t) => 0.022 - t * 0.012, PAPER[2], { sides: 5, stuff: SKIN.LEATHER });
      for (const s of SIDES) thread(K, [f(0, 0.09, 0.04), f(s * 0.05, 0.16, 0.05)], 0.005, PAPER[1]);
    });
  }
  return done();
}
/** Moths before they are moths, hung along a root; two of them are nearly done. */
export function buildPupae(seed) {
  const [K, G, done] = bench(seed * 157 + 113);
  const h = dice(seed, 39);
  const pts = bough(K, [[-1.7, -0.1, 0], [-1.62, 1.2, 0.05], [-1.1, 2.1, 0], [0, 2.46, 0], [1, 2.2, 0.02], [1.6, 1.3, 0], [1.78, -0.1, 0.1]], 0.26, 0.19, seed, { sides: 8, n: 3, ridge: 0.14, twist: 4, ...bark, mossy: 0.2 });
  winding(K, pts, 0.18, 2.2, 0.08, 0.05, seed * 3, { sides: 5, ...bark });
  for (const s of SIDES) for (let k = 0; k < 2; k++) bough(K, [[s * 1.66, 0.5, 0], [s * (1.5 + k * 0.34), 0.16, 0.24 - k * 0.5], [s * (1.42 + k * 0.5), -0.04, 0.4 - k * 0.8]], 0.12, 0.05, seed * 5 + k, { sides: 5, n: 1, ...bark });
  const root = (x) => pts.reduce((b, p) => (p[1] > 1 && Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b), [9, 2.2, 0]);
  for (let k = 0; k < 6; k++) {
    const x = -1.25 + k * 0.5;
    const l = 0.56 + h(k) * 0.24;
    const [, ry, rz] = root(x);
    const y = ry - 0.24 - l * 0.24;
    const z = rz + (k % 2 ? 0.07 : -0.05);
    const lit = k === seed % 6 || k === (seed + 3) % 6;
    const r = (0.15 + h(k, 1) * 0.04) * 1.05;
    // Rings on its tail, wing cases folded over its breast; the ripe ones show a light through.
    const prof = [0.26, 0.86, 1, 1.02, 0.94, 0.98, 0.82, 0.84, 0.64, 0.66, 0.44, 0.44, 0.02];
    const S = lit ? G : K;
    const pale = lit ? [0x9a78c4, 0xe4ccff, 0xfaf2ff] : [0x5a4630, 0x8c7048, 0xc0a270];
    shell(S, 9, 12, (i, j) => { const a = (i / 9) * TAU + k; const t = j / 12; return [x + Math.cos(a) * r * prof[12 - j], y - l + t * l * 1.0, z + Math.sin(a) * r * prof[12 - j]]; }, (i, j) => tone(pale, 0.3 + (j % 2 && j < 8 ? 0 : 0.4) + (h(i, j + k * 13) - 0.5) * 0.2), { stuff: lit ? SKIN.BARE : SKIN.BONE, wrap: true, smooth: 0.6 });
    for (const s of SIDES) {
      const a = Math.PI / 2 + s * 0.5;
      const W = along((t) => [x + Math.cos(a - s * t * 0.5) * r * (1.05 - t * 0.12), y - 0.1 - t * l * 0.44, z + Math.sin(a - s * t * 0.5) * r * (1.05 - t * 0.12)], 4);
      ribbon(K, W, W.map((p) => [p[0] - x, 0, p[2] - z]), (t) => 0.036 * Math.sin(clamp(t * 0.8 + 0.16, 0, 1) * Math.PI), lit ? 0x6a4a94 : 0x4a3826, { stuff: SKIN.BONE, lift: 0.006 });
    }
    wound(K, 6, 3, upright(() => [x, z], (q, v) => 0.03 + Math.max(0, (y + 0.06 - v)) * 0.7, y - 0.05, ry - 0.12), seed + k, { lift: 0.008, laps: 0 });
  }
  return done();
}
/** A lily that has got used to the dark. */
export function buildLily(seed) {
  const [K, G, done] = bench(seed * 163 + 127);
  const h = dice(seed, 40);
  // The pad: a notch out of it, its rim turned up, its ribs running out from the stalk.
  const [N, open] = [22, 0.3];
  const way = (u) => open + u * (TAU - open * 2) + 0.9 + seed * 0.8;
  const pad = (i, j, l = 0) => {
    const o = [0.02, 0.4, 0.78, 1.0, 1.12, 1.17][j] * (1.02 + Math.sin(way(i / N) * 3 + seed) * 0.035);
    return [Math.cos(way(i / N)) * o, [0.035, 0.05, 0.045, 0.055, 0.12, 0.23][j] + Math.sin(way(i / N) * 5) * 0.012 * j * 0.4 + l, Math.sin(way(i / N)) * o];
  };
  shell(K, N, 5, (i, j) => pad(N - i, j), null, { stuff: SKIN.LEAF, side: 1, smooth: 0.7, paint: (i, j) => mix(tone(LEAF, 0.4 + j * 0.07 + (h(N - i, j) - 0.5) * 0.2), 0x7a3a5a, j === 5 ? 0.6 : 0) });
  shell(K, N, 2, (i, j) => pad(i, 3 + j, -0.012), (i, j) => mix(LEAF[1], 0x6a2c4a, 0.3 + j * 0.3), { stuff: SKIN.LEAF });
  for (let k = 0; k < 9; k++) {
    const i = 1 + Math.round((k / 8) * (N - 2));
    const P = [0, 1, 2, 3, 4].map((j) => pad(i, j, 0.006));
    ribbon(K, P, P.map(() => UP), (t) => 0.02 - t * 0.014, LEAF[4], { stuff: SKIN.LEAF, lift: 0.004 });
  }
  const glow = seed % 2 ? [0x7aa4e8, 0xb8d8ff, 0xeaf6ff] : [0xc870c0, 0xf0a8e8, 0xffe4fa];
  const c = [-0.3, 0.07, 0];
  [[9, 0.36, 0.2, 0.1], [8, 0.3, 0.34, 0.09], [6, 0.18, 0.38, 0.07]].forEach(([n, out, up, w], q) => times(n, (k) => {
    const a = ((k + q * 0.5) / n) * TAU + seed;
    const [f, s] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
    const at = (o, y, e) => go(go(go(c, f, o), UP, y), s, e);
    const [root, l, r, tip, mid] = [at(0.03, 0, 0), at(out * 0.62, up * 0.36, w), at(out * 0.62, up * 0.36, -w), at(out, up, 0), at(out * 0.66, up * 0.28, 0)];
    G.next();
    for (const [P, d] of [[[root, l, mid], 0.4], [[root, mid, r], -0.4], [[l, tip, mid], 0.4], [[mid, tip, r], -0.4]]) {
      const v = P.includes(tip) ? 1 : 0.5;
      G.face(P, go(go([0, 1, 0], f, -0.7), s, -d), mix(glow[v > 0.6 ? 1 : 0], glow[2], d > 0 ? 0.5 : 0.14));
      G.face(P, go(go([0, -1, 0], f, 0.7), s, d), mix(glow[0], glow[1], v * 0.6));
    }
  }));
  // Its heart, a thimble of gold threads.
  for (let k = 0; k < 9; k++) { const a = k * 0.7; G.crystal(go(c, UP, 0.03), [Math.cos(a) * (k ? 0.4 : 0), 1, Math.sin(a) * (k ? 0.4 : 0)], 0.17 + (k % 2) * 0.03, 0.02, k % 2 ? 0xffb040 : 0xffd070, { sides: 3, bands: 1, seed: k }); }
  return done();
}
/** The skin of a spider, stood where she stepped out of it, `s` times a big one. It looks along +z. */
export function buildMoult(seed, s = 1) {
  const [K, , done] = bench(seed * 167 + 131);
  const h = dice(seed, 41);
  const hide = (t) => tone(PALE, 0.24 + t * 0.7);
  K.in([0, 0, 0], { size: s }, () => {
    // Abdomen and head: skins with nobody in them, each split along its back, the edges curled out.
    const hull = (c, [rx, ry, rz], gap, n, m, band) => {
      const skin = (o) => (i, j) => {
        const v = j / m;
        const z = Math.cos(v * Math.PI);
        const wide = Math.sin(clamp(v, 0.03, 0.97) * Math.PI) ** 0.8;
        const open = gap * Math.sin(clamp(v * 1.1 - 0.05, 0, 1) * Math.PI);
        const a = Math.PI / 2 + open + (i / n) * (TAU - open * 2);
        const lip = Math.max(0, 1 - Math.min(i, n - i)) * open * 0.16;
        return [c[0] + Math.cos(a) * rx * (wide * o + lip), c[1] + Math.sin(a) * ry * (wide * o + lip * 1.4), c[2] - z * rz * o];
      };
      shell(K, n, m, skin(1), (i, j) => hide(band(i, j) + (h(i, j) - 0.5) * 0.2), { stuff: SKIN.LEATHER, side: -1, smooth: 0.7 });
      shell(K, n, m, skin(0.95), (i, j) => tone(PALE, 0.12 + (h(i, j + 40) - 0.5) * 0.1), { stuff: SKIN.LEATHER, side: 1, smooth: 0.7 });
    };
    hull([0, 1.2, -0.9], [0.84, 0.7, 0.98], 0.5, 16, 10, (i, j) => 0.46 + (j % 2) * 0.16 + Math.sin((i / 16) * TAU) * -0.1);
    hull([0, 1.1, 0.36], [0.55, 0.42, 0.62], 0.42, 14, 7, (i, j) => 0.6 + (j % 2) * 0.08);
    // The waist between them, and the bald windows her eyes were behind.
    limb(K, [[0, 1.08, -0.22], [0, 1.1, 0.1]], 0.16, hide(0.3), { sides: 7, stuff: SKIN.LEATHER });
    for (const [x, y, r] of [[0.1, 1.24, 0.075], [0.25, 1.2, 0.055], [0.12, 1.08, 0.04], [0.34, 1.1, 0.036]]) for (const k of SIDES) {
      const z = 0.36 + 0.62 * Math.sqrt(Math.max(0, 1 - (x / 0.55) ** 2 - ((y - 1.1) / 0.42) ** 2));
      K.orb([k * x, y, z], r, 0x1a1410, { rows: 3, sides: 6, stuff: SKIN.DARK });
      K.turn([k * x, y, z - 0.01], [k * x, (y - 1.1) * 0.6, 0.6], [[r * 1.5, -0.02], [r * 1.24, 0.024, hide(0.94)], [r * 0.9, 0.02, hide(0.7)]], { sides: 7, stuff: SKIN.LEATHER });
    }
    for (const k of SIDES) {
      limb(K, [[k * 0.15, 0.96, 0.86], [k * 0.2, 0.76, 1.08], [k * 0.17, 0.58, 1.12]], through([0.1, 0.13, 0.08]), hide(0.5), { sides: 7, stuff: SKIN.LEATHER });
      limb(K, [[k * 0.17, 0.6, 1.12], [k * 0.14, 0.45, 1.13], [k * 0.08, 0.34, 1.04]], (t) => 0.06 - t * 0.055, 0x3a2418, { sides: 6, stuff: SKIN.BONE });
      thread(K, [[k * 0.26, 0.98, 0.84], [k * 0.42, 0.86, 1.18], [k * 0.36, 0.5, 1.4]], (t) => 0.05 - t * 0.03, hide(0.6), 5);
      for (let i = 0; i < 4; i++) {
        // Legs still standing on their own joints; one has gone at the knee.
        const a = -0.8 + i * 0.52;
        const hip = [k * 0.42, 1.08, 0.3 - (i - 1.5) * 0.16];
        const knee = [k * (0.94 + Math.cos(a) * 0.36), 1.92 + h(i, k + 5) * 0.14, -Math.sin(a) * 0.86 + 0.2];
        const heel = [k * (1.46 + Math.cos(a) * 0.4), 0.72, -Math.sin(a) * 1.42 + 0.2];
        const toe = [k * (1.68 + Math.cos(a) * 0.4), 0, -Math.sin(a) * 1.7 + 0.2];
        const gone = i === 2 && k > 0;
        const part = (p, q, r0, r1, c) => limb(K, [p, lerp3(p, q, 0.3), q], through([r0 * 0.8, r0, r1]), (t, u, n) => hide(c + n[1] * 0.18 + t * 0.1), { sides: 6, stuff: SKIN.LEATHER });
        part(hip, knee, 0.12, 0.075, 0.5);
        K.orb(knee, 0.088, hide(0.9), { rows: 4, sides: 6, stuff: SKIN.LEATHER });
        if (gone) {
          part([toe[0] - 0.5 * k, 0.07, toe[2] + 0.3], [toe[0] + 0.1 * k, 0.05, toe[2] - 0.5], 0.07, 0.035, 0.5);
          continue;
        }
        part(knee, heel, 0.082, 0.055, 0.6);
        K.orb(heel, 0.064, hide(0.9), { rows: 3, sides: 6, stuff: SKIN.LEATHER });
        part(heel, toe, 0.052, 0.018, 0.4);
        for (let q = 0; q < 3; q++) { const p = lerp3(knee, heel, 0.2 + q * 0.26); thread(K, [p, go(p, [k * 0.1, 0.05, (q - 1) * 0.05], 1)], 0.006, hide(0.2)); }
      }
    }
    // Threads that held it still while she worked.
    for (let q = 0; q < 5; q++) { const a = Math.PI + 0.5 + q * 0.55; thread(K, [[Math.cos(a) * 0.5, 1.0, -0.9 + Math.sin(a) * 0.7], [Math.cos(a) * 0.9, 0, -0.9 + Math.sin(a) * 1.0]], 0.014); }
  });
  return done();
}
/** Somebody who sat down for a moment, their pack beside them and their lamp still lit. */
export function buildRemains(seed) {
  const [K, G, done] = bench(seed * 173 + 137);
  const h = dice(seed, 42);
  K.of(SKIN.CLOTH).mound(0, 0, [1.06, 0.86], 0.09, [SILK[2], SILK[3], SILK[1]], { seed, rings: 2, sides: 13, rough: 0.2, hem: 0.01 });
  const old = BONES.old;
  const bone = (P, r) => limb(K, P, through([r * 1.5, r * 0.9, r * 0.8, r * 1.4]), (t, q, n) => mix(old.lo, old.hi, 0.5 + n[1] * 0.4), { sides: 5, capA: old.mid, capB: old.mid, stuff: SKIN.BONE });
  // Ribs over a spine, a skull rolled off the end of it, and the long bones where they fell.
  K.in([-0.1, 0.03, 0.04], 0.24, () => {
    for (let k = 0; k < 6; k++) K.orb([-0.36 + k * 0.14, 0.06, 0], [0.06, 0.04, 0.045], old.mid, { rows: 3, sides: 5, stuff: SKIN.BONE });
    for (let k = 0; k < 5; k++) for (const s of SIDES) {
      const [x, w] = [-0.28 + k * 0.13, 0.19 + Math.sin((k + 0.6) * 0.6) * 0.07];
      const n = h(k, s + 3) > 0.76 ? 3 : 5;
      thread(K, along((t) => [x + t * 0.05, 0.06 + Math.sin(t * 2.7) * w * 1.1, s * Math.sin(t * 2.2) * w], 5).slice(0, n + 1), (t) => 0.022 - t * 0.008, mix(old.mid, old.hi, h(k, 4)));
    }
  });
  skull(K, [0.5, 0.15, 0.14], 0.14, 0.9, { bone: old, seed, pitch: 0.2 });
  for (const [a, b, r] of [[[-0.42, 0.1, 0.16], [-0.86, 0.06, 0.3], 0.03], [[-0.42, 0.1, 0.0], [-0.84, 0.06, -0.06], 0.03], [[0.24, 0.09, 0.3], [0.02, 0.06, 0.6], 0.024], [[0.26, 0.09, -0.12], [0.52, 0.07, -0.2], 0.022]]) bone([a, lerp3(a, b, 0.2), lerp3(a, b, 0.8), b], r);
  // What it had with it: a pack with its flap buckled, a blanket on top of it.
  const cloth = [[0x4a6a3a, 0x6a8a50], [0x8a3a28, 0xb0563c], [0x8a7048, 0xb09468]][seed % 3];
  K.in([-0.5, 0.02, -0.46], { yaw: 0.5, pitch: -0.12 }, () => {
    shell(K, 10, 5, (i, j) => { const a = (i / 10) * TAU + 0.31; const v = j / 5; const q = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.6; const w = [0.8, 1, 1.02, 0.98, 0.84, 0.1][j]; return [Math.cos(a) * 0.2 * q * w, v * 0.42, Math.sin(a) * 0.14 * q * w]; }, (i, j) => mix(cloth[0], cloth[1], 0.3 + j * 0.14 + (h(i, j) - 0.5) * 0.3), { stuff: SKIN.CLOTH, wrap: true });
    shell(K, 4, 3, (i, j) => [(0.5 - i / 4) * (0.42 - j * 0.03), [0.43, 0.45, 0.32, 0.2][j], [-0.12, 0.1, 0.175, 0.18][j]], (i, j) => shade(cloth[1], 1.06 - j * 0.05), { stuff: SKIN.CLOTH, side: 1 });
    for (const s of SIDES) { K.bar([s * 0.09, 0.4, 0.155], [s * 0.09, 0.12, 0.182], 0.03, 0.012, 0x3a2418, { up: Z, stuff: SKIN.LEATHER }); K.box(s * 0.09 - 0.024, 0.2, 0.176, s * 0.09 + 0.024, 0.25, 0.194, GOLD[3], { stuff: SKIN.BRASS }); }
    K.turn([-0.24, 0.47, -0.05], [1, 0, 0], [[0, 0], [0.085, 0.0, cloth[1], SKIN.CLOTH], [0.085, 0.48, (j) => (j % 2 ? 0x9a8a74 : 0x847460), SKIN.CLOTH], [0, 0.48, 0x6a5c4c, SKIN.CLOTH]], { sides: 9 });
  });
  both(K, G, [0.2, 0.05, -0.5], 0.4, () => lantern(K, G, { w: 0.2, h: 0.32 }));
  for (let k = 0; k < 4; k++) thread(K, [[-0.2 + k * 0.16, 0.27 + (k % 2) * 0.03, 0.05], [-0.3 + k * 0.24, 0.05, 0.42 + h(k, 5) * 0.2]], 0.01);
  return done();
}
/** Great jars of the larder, silk tied over them, the makers' band about each. */
export function buildLarderJars(seed) {
  const [K, , done] = bench(seed * 179 + 139);
  const h = dice(seed, 43);
  for (let k = 0; k < 4; k++) {
    const s = 0.86 + h(k) * 0.34;
    const [x, z] = [-1 + k * 0.7, (k % 2) * 0.56 - 0.2];
    const clay = [[0x5c3826, 0x7c5038, 0x9a6a4a], [JADE[1], JADE[2], JADE[3]], [PURPLE[1], PURPLE[2], PURPLE[3]]][(k + seed) % 3];
    const r = through([0.27, 0.37, 0.42, 0.42, 0.38, 0.27, 0.24].map((v) => v * s));
    const c = (a) => (j) => tone(clay, a + ((j * 5) % 7) * 0.05);
    K.turn([x, 0, z], 'y', [[r(0), 0], ...[0.17, 0.34, 0.5, 0.67, 0.84, 0.94].map((t, j) => [r(t), t * s, c(0.2 + j * 0.1), SKIN.CLAY])], { sides: 14, smooth: true });
    // The band is cut through the glaze, below its shoulder.
    weaveRound(K, [x, z], (v) => r(0.52 + v * 0.16) + 0.008, 0.52 * s, 0.68 * s, 8, DYE, { stuff: SKIN.CLAY });
    K.turn([x, 0.16 * s, z], 'y', [[r(0.16) + 0.004, -0.02], [r(0.16) + 0.016, 0, GOLD[2], SKIN.CLAY], [r(0.18) + 0.004, 0.02, GOLD[2], SKIN.CLAY]], { sides: 14 });
    // Its lid of silk, puckered where it is tied.
    K.turn([x, 0.9 * s, z], 'y', [[0.33 * s, -0.1 * s], [0.25 * s, 0.0, (j) => (j % 2 ? SILK[4] : SILK[2]), SKIN.CLOTH], [0.3 * s, 0.06 * s, (j) => (j % 2 ? SILK[4] : SILK[3]), SKIN.CLOTH], [0.22 * s, 0.13 * s, SILK[4], SKIN.CLOTH], [0, 0.15 * s, SILK[5], SKIN.CLOTH]], { sides: 14 });
    K.turn([x, 0.9 * s, z], 'y', [[0.252 * s, -0.024], [0.28 * s, 0, DYE[3], SKIN.ROPE], [0.252 * s, 0.024, DYE[3], SKIN.ROPE]], { sides: 12 });
    const a = 0.8 + h(k, 2) * 1.4;
    for (const e of SIDES) thread(K, [0, 1, 2, 3].map((q) => [x + Math.cos(a + e * q * 0.07) * (0.27 + [0, 0.05, 0.08, 0.09][q]) * s, 0.9 * s + [0, 0.03, -0.05, -0.16][q], z + Math.sin(a + e * q * 0.07) * (0.27 + [0, 0.05, 0.08, 0.09][q]) * s]), 0.012, DYE[3]);
  }
  return done();
}
/** Where the way knots: a stake, and thread from it to everything near. */
export function buildTangle(seed, tall = 4.4) {
  const [K, G, done] = bench(seed * 181 + 149);
  const h = dice(seed, 44);
  const dye = DYE[seed % 4];
  const lit = [0xf0c860, 0xc090ff, 0x8ae0c8][seed % 3];
  const pts = bough(K, [[0, -0.05, 0], [0.06, tall * 0.4, 0.04], [-0.05, tall * 0.8, -0.03], [0, tall, 0]], 0.24, 0.14, seed, { sides: 8, n: 3, ridge: 0.14, cap: PALE[2], ...bark });
  winding(K, pts, 0.17, 1.6, 0.06, 0.04, seed * 3, { sides: 4, ...bark });
  const knots = [[tall * 0.8, 0.68, 0.6], [tall * 0.42, 0.39, 0.42]];
  knots.forEach(([y, r, t], q) => {
    const at = (u, v, out) => { const a = u * TAU; const s = Math.sin(clamp(v, 0.02, 0.98) * Math.PI) ** 0.7; return [Math.cos(a) * (r * s + out + 0.06), y - Math.cos(v * Math.PI) * t, Math.sin(a) * (r * s + out + 0.06)]; };
    wound(K, 13, 9 - q * 2, at, seed + q, { lift: 0.034, laps: 4 - q });
    // Dyed thread among the white.
    for (let k = 0; k < 5 - q; k++) thread(K, along((u) => at(h(k, 1 + q) + u * 0.6, 0.3 + h(k, 3 + q) * 0.4 + Math.sin(u * 5 + k) * 0.08, 0.06), 9), 0.028, k % 2 ? dye : shade(dye, 1.12), 4);
  });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + seed;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const from = [c * 0.56, tall * 0.8 + (h(k) - 0.5) * 0.6, s * 0.56];
    if (k % 4 === 1) {
      const P = along((t) => go(lerp3(from, [c * 2.3, 0, s * 2.3], t), UP, -Math.sin(t * Math.PI) * 0.3), 7);
      G.line(P, (t) => 0.036 - Math.sin(t * Math.PI) * 0.01, (t, j) => shade(lit, 0.8 + ((j + 1) % 2) * 0.2), { sides: 4, ends: false });
    } else stay(K, from, [c * 2.3, 0, s * 2.3], 0.046, { sag: 0.34, n: 6 });
    // Cross threads from each to the next, slack.
    if (k % 2) {
      const b = a + TAU / 9;
      const t = 0.3 + h(k, 2) * 0.3;
      const p = (q, e) => go(lerp3([Math.cos(q) * 0.56, tall * 0.8, Math.sin(q) * 0.56], [Math.cos(q) * 2.3, 0, Math.sin(q) * 2.3], e), UP, -Math.sin(e * Math.PI) * 0.32);
      thread(K, [p(a, t), go(lerp3(p(a, t), p(b, t + 0.1), 0.5), UP, -0.16), p(b, t + 0.1)], 0.014);
    }
  }
  return done();
}

/* ------------------------------------------------------------ the cloister of the first weavers ------------------------------------------------------------ */

/** An arch of the cloister, bound in white, the weavers' band let into its edge and a gem at the top of it. */
export function buildSilkArch(seed) {
  const [K, G, done] = bench(seed * 191 + 151);
  const [W, SPRING, R] = [1.35, 2.775, 2.194];
  // Where it is `d` out from its opening, `f` of the way from the floor to its point, on side `s`.
  const at = (s, f, d, z) => {
    if (f < 0.46) return [s * (W + d), (f / 0.46) * SPRING, z];
    const a = ((f - 0.46) / 0.54) * Math.acos((R - W) / (R + d));
    return [s * (W - R + Math.cos(a) * (R + d)), SPRING + Math.sin(a) * (R + d), z];
  };
  const fat = (q) => { const [c, s] = [Math.cos(q), Math.sin(q)]; const k = Math.max(Math.abs(c), Math.abs(s)) ** 0.62; return [c / k, s / k]; };
  wound(K, 12, 34, (q, t, out) => {
    const s = t < 0.5 ? 1 : -1;
    const f = 1 - Math.abs(t * 2 - 1);
    const [c, z] = fat(q * TAU);
    const foot = Math.max(0, 1 - f * 9) * 0.07;
    return at(s, f, 0.37 + c * (0.33 + out + foot), z * (0.36 + out + foot));
  }, seed, { lift: 0.02, laps: 0, light: 0.1 });
  for (const d of SIDES) for (const s of SIDES) weave(K, 11, (u, v, l) => at(s, 0.04 + (u / 11) * 0.955, 0.14 + v * 0.36, d * (0.385 + l)), [0, 0, d], DYE, { stuff: SKIN.CLOTH });
  for (const s of SIDES) {
    for (let k = 0; k < 2; k++) K.of(SKIN.BRASS).turn([s * 1.72, 2.62 + k * 0.12, 0], 'y', [[0.47, 0], [0.54, 0.03, GOLD[2]], [0.54, 0.07, GOLD[3]], [0.47, 0.1, GOLD[3]]], { sides: 4, spin: 0.125, smooth: false });
    // Its shoe, and thread gone slack from it.
    K.of(SKIN.STONE).box(s * 1.72 - 0.46, 0, -0.47, s * 1.72 + 0.46, 0.14, 0.47, SILK[1]);
    for (let k = 0; k < 2; k++) thread(K, along((t) => [s * (2.08 - t * 0.02), 2.6 - t * (1.1 + k * 0.6), 0.3 - k * 0.5 + Math.sin(t * 4) * 0.05], 4), 0.014);
  }
  // The gem, in a gold eye with rays.
  for (const d of [1]) {
    K.of(SKIN.BRASS).turn([0, 5.2, 0.38 * d], [0, 0, d], [[0.31, 0], [0.3, 0.05, GOLD[2]], [0.2, 0.09, GOLD[3]], [0.18, 0.05, GOLD[1]]], { sides: 12, squash: 0.8 });
    const lit = [0xc890ff, 0x8ae8d0][seed % 2];
    const ring = times(8, (k) => [Math.cos((k / 8) * TAU) * 0.18, 5.2 + Math.sin((k / 8) * TAU) * 0.21, 0.42]);
    ring.forEach((p, k) => G.next().face([p, ring[(k + 1) % 8], [0, 5.2, 0.52]], [Math.cos(((k + 0.5) / 8) * TAU) * 0.5, Math.sin(((k + 0.5) / 8) * TAU) * 0.5, 1], shade(lit, [1, 1.16, 1.1, 0.94, 0.82, 0.74, 0.8, 0.9][k])));
  }
  K.of();
  return done();
}
/** A stool, a hand loom, a lamp: one Sister's whole house. Its back to -z. */
export function buildCell(seed) {
  const [K, G, done] = bench(seed * 193 + 157);
  const h = dice(seed, 45);
  const wood = { stuff: SKIN.WOOD };
  for (const s of SIDES) {
    K.box(s * 0.8 - 0.07, 0.1, -0.07, s * 0.8 + 0.07, 2.58, 0.07, WOOD[2], wood);
    K.bar([s * 0.8, 0.07, -0.34], [s * 0.8, 0.07, 0.78], 0.15, 0.13, WOOD[1], wood);
    K.bar([s * 0.8, 0.1, 0.42], [s * 0.8, 0.62, 0.05], 0.09, 0.05, WOOD[1], { up: [1, 0, 0], ...wood });
    K.of(SKIN.WOOD).crystal([s * 0.8, 2.57, 0], UP, 0.12, 0.06, WOOD[3], { sides: 5, seed: 3 });
  }
  for (const y of [0.5, 2.46]) K.turn([-0.92, y, 0], [1, 0, 0], [[0, 0], [0.07, 0, WOOD[1]], [0.07, 1.84, WOOD[2]], [0, 1.84, WOOD[1]]], { sides: 8, stuff: SKIN.WOOD });
  // The cloth so far, its pattern her own; over it the threads it has still to climb.
  const fell = 1.2 + h(1) * 0.8;
  const P = [PURPLE, JADE, VELVET][seed % 3];
  const rows = Math.round((fell - 0.56) / 0.36);
  const tall = (fell - 0.56) / rows;
  for (let j = 0; j < rows; j++) weaveFlat(K, [-0.68, 0.56 + j * tall, 0.03], [1.36, 0, 0], [0, tall, 0], 5, [P[1], P[4], P[3], j % 2 ? GOLD[2] : P[2]]);
  K.of(SKIN.CLOTH).face([[0.68, 0.56, 0.02], [-0.68, 0.56, 0.02], [-0.68, fell, 0.02], [0.68, fell, 0.02]], [0, 0, -1], P[1]);
  for (let k = 0; k < 15; k++) { const x = -0.66 + (k / 14) * 1.32; tape(K, [[x, fell - 0.02, 0.026], [x, 2.44, (k % 2) * 0.05 - 0.02]], 0.018, Z, SILK[4]); }
  // The rod that parts them, the batten, the shuttle where she left it.
  K.rod([-0.78, 2.06, 0.02], [0.78, 2.06, 0.02], 0.024, GOLD[2], { sides: 6 });
  K.bar([-0.74, fell + 0.07, 0.05], [0.74, fell + 0.07, 0.05], 0.05, 0.07, WOOD[3], wood);
  limb(K, [[0.12, fell + 0.14, 0.07], [0.26, fell + 0.14, 0.09], [0.44, fell + 0.14, 0.07]], through([0.008, 0.045, 0.008]), PALE[3], { sides: 6, stuff: SKIN.WOOD });
  K.turn([0, 0, 0.9], 'y', [[0.2, 0.42], [0.24, 0.44, PALE[2], SKIN.WOOD], [0.24, 0.5, PALE[3], SKIN.WOOD], [0.2, 0.55, SILK[3], SKIN.CLOTH], [0, 0.57, SILK[4], SKIN.CLOTH]], { sides: 11 });
  for (let k = 0; k < 3; k++) K.rod([Math.cos(k * 2.1 + 0.5) * 0.13, 0.44, 0.9 + Math.sin(k * 2.1 + 0.5) * 0.13], [Math.cos(k * 2.1 + 0.5) * 0.25, 0, 0.9 + Math.sin(k * 2.1 + 0.5) * 0.25], [0.03, 0.04], PALE[1], { sides: 5, ends: '' });
  for (let k = 0; k < 3; k++) ball(K, [1.1 - (k === 2 ? 0.02 : 0), 0.17 + (k === 2 ? 0.27 : 0), 0.3 + (k % 2) * 0.34 + (k === 2 ? 0.17 : 0)], 0.17, [DYE[(seed + 1) % 4], DYE[(seed + 3) % 4], shade(DYE[(seed + 1) % 4], 1.1)], seed * 3 + k, { sides: 7, rows: 3, laps: 1 });
  K.turn([-1.1, 0, 0.4], 'y', [[0.15, 0], [0.16, 0.03, GOLD[1], SKIN.BRASS], [0.1, 0.04, GOLD[2], SKIN.BRASS]], { sides: 9 });
  candle(K, G, [-1.1, 0.03, 0.4], { h: 0.47, r: 0.065, flameH: 0.17 });
  K.of();
  return done();
}
/** A hammock of web, slung between two posts along z; seeds by twos have somebody in it, wound up like the rest. */
export function buildHammock(seed) {
  const [K, , done] = bench(seed * 197 + 163);
  const h = dice(seed, 46);
  for (const s of SIDES) {
    const pts = bough(K, [[0, -0.08, s * 1.6], [0.1, 1, s * 1.78], [0.02, 1.7, s * 1.68], [0, 2.08, s * 1.5]], 0.14, 0.08, seed * 3 + s, { sides: 7, n: 2, ridge: 0.14, cap: PALE[1], ...bark });
    winding(K, pts, 0.1, 1.2 * s, 0.045, 0.03, seed * 5 + s, { sides: 4, ...bark });
    wound(K, 8, 3, upright(() => [0.03, s * 1.68], () => 0.12, 1.56, 1.76), seed + s, { lift: 0.012, laps: 0 });
  }
  // The bed of it: narrow and high where it is tied, wide and low between.
  const bed = (u, v, off = 0) => {
    const z = (v - 0.5) * 2 * 1.42;
    const w = 0.62 - (z / 1.5) ** 2 * 0.46;
    const x = (u - 0.5) * 2 * w;
    return [x + 0.03, 0.5 + (z / 1.5) ** 2 * 1.06 + (x / 0.7) ** 2 * 0.42 + off, z];
  };
  const [N, M] = [8, 16];
  const rag = (i, j) => (i % N === 0 ? (h(j, i) - 0.4) * 0.05 : 0);
  shell(K, N, M, (i, j) => bed(1 - i / N, j / M, 0.02 + rag(i, j) + (h(8, (j + (i >> 1)) | 0) - 0.5) * 0.03), (i, j) => tone(SILK, 0.56 + (h(9, (j + (i >> 1)) | 0) - 0.5) * 0.36), { stuff: SKIN.CLOTH, side: -1 });
  shell(K, N, M, (i, j) => bed(i / N, j / M, -0.03 + rag(i, j)), (i, j) => tone(SILK, 0.4 + (h(i, j + 40) - 0.5) * 0.3), { stuff: SKIN.CLOTH, side: -1 });
  for (const s of SIDES) for (let k = 0; k < 6; k++) thread(K, [bed(0.06 + k * 0.176, s > 0 ? 0.985 : 0.015), [0.03, 1.66, s * 1.66]], 0.016);
  for (let k = 0; k < 7; k++) { const v = 0.18 + k * 0.105; const s = k % 2; thread(K, [bed(s, v), go(bed(s, v), [s ? 0.03 : -0.03, -0.2 - h(k, 3) * 0.2, 0.04], 1)], (t) => 0.014 - t * 0.006); }
  if (seed % 2) {
    const r = through([0.05, 0.15, 0.14, 0.2, 0.24, 0.26, 0.15, 0.16, 0.13, 0.03]);
    wound(K, 10, 18, (q, t, out) => { const z = -0.86 + t * 1.72; const o = r(1 - t) + (t > 0.02 && t < 0.98 ? out : 0); return [0.03 + Math.cos(q * TAU) * o * 1.1, 0.78 + (z / 1.5) ** 2 * 0.7 + Math.sin(q * TAU) * o * 0.84, z]; }, seed, { lift: 0.02, laps: 3, light: 0.1 });
  } else {
    K.cloth(5, 4, (i, j) => { const [u, v] = [i / 5 - 0.5, j / 4 - 0.5]; const full = Math.sqrt(Math.max(0, (1 - (u * 2) ** 4) * (1 - (v * 2) ** 4))); return [0.03 + u * 0.56, 0.78 + full * 0.11 + v * -0.18, -0.74 + v * 0.36]; }, () => LINEN[4], { stuff: SKIN.CLOTH, thin: 0.05 });
    shell(K, 5, 6, (i, j) => go(bed(0.92 - (i / 5) * 0.84, 0.46 + j * 0.06), [0, 0.07 + h(i, j + 60) * 0.03, 0], 1), (i, j) => (j % 3 === 1 ? GOLD[3] : PURPLE[2 + (i % 2)]), { stuff: SKIN.CLOTH, side: -1 });
  }
  return done();
}
/** A spinning wheel with nobody at it. */
export function buildWheel() {
  const [K, , done] = bench(199);
  const wood = { stuff: SKIN.WOOD };
  const HUB = [-0.4, 1.36, 0];
  K.bar([-0.7, 0.69, 0], [1.1, 0.51, 0], 0.44, 0.1, WOOD[2], { up: UP, ...wood, skip: '' });
  for (const s of SIDES) {
    K.line([[0.88, 0.5, s * 0.14], [0.98, 0.26, s * 0.25], [1.1, 0, s * 0.36]], (t) => 0.036 + Math.sin(t * Math.PI) * 0.022, WOOD[1], { sides: 6, ...wood });
    K.line([[-0.42, 0.62, s * 0.14], [-0.5, 0.32, s * 0.25], [-0.6, 0, s * 0.36]], (t) => 0.036 + Math.sin(t * Math.PI) * 0.022, WOOD[1], { sides: 6, ...wood });
    K.line([[-0.4, 0.68, s * 0.17], [-0.4, 1.02, s * 0.165], [-0.4, 1.46, s * 0.16]], (t) => 0.052 - Math.sin(t * Math.PI) * 0.014, WOOD[2], { sides: 6, ...wood });
  }
  // The rim, a groove in it for the band; eight gold spokes, turned; the hub on its pin.
  const rim = [[0.72, -0.05], [0.84, -0.06], [0.84, -0.03], [0.815, 0], [0.84, 0.03], [0.84, 0.06], [0.72, 0.05]];
  const n = 24;
  shell(K, n, 6, (i, j) => { const a = (i / n) * TAU; return [HUB[0] + Math.cos(a) * rim[j][0], HUB[1] + Math.sin(a) * rim[j][0], rim[j][1]]; }, (i, j) => tone(WOOD, (i % 6 < 3 ? 0.6 : 0.76) - (j === 2 || j === 3 ? 0.4 : 0)), { ...wood, wrap: true, side: -1, smooth: 0.3 });
  shell(K, n, 1, (i, j) => { const a = (i / n) * TAU; return [HUB[0] + Math.cos(a) * 0.72, HUB[1] + Math.sin(a) * 0.72, 0.05 - j * 0.1]; }, () => WOOD[1], { ...wood, wrap: true, side: -1, smooth: 0.3 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const at = (o) => [HUB[0] + Math.cos(a) * o, HUB[1] + Math.sin(a) * o, 0];
    K.of(SKIN.BRASS).line([at(0.08), at(0.3), at(0.46), at(0.73)], (t) => [0.024, 0.02, 0.044, 0.02][Math.round(t * 3)], GOLD[2 + (k % 2)], { sides: 4, stuff: SKIN.BRASS, ends: false });
  }
  K.turn([HUB[0], HUB[1], -0.2], Z, [[0, 0], [0.04, 0, IRON[1], SKIN.IRON], [0.04, 0.1, IRON[1], SKIN.IRON], [0.1, 0.12, GOLD[2], SKIN.BRASS], [0.12, 0.2, GOLD[3], SKIN.BRASS], [0.1, 0.28, GOLD[2], SKIN.BRASS], [0.04, 0.3, IRON[1], SKIN.IRON], [0.04, 0.4, IRON[1], SKIN.IRON], [0, 0.4, IRON[2], SKIN.IRON]], { sides: 10 });
  // The distaff and the silk on it, the band, the thread as far as it had got.
  K.turn([0.9, 0.56, 0], 'y', [[0.07, 0], [0.05, 0.1, WOOD[2]], [0.06, 0.3, WOOD[3]], [0.035, 0.36, WOOD[2]], [0.035, 1.0, WOOD[2]], [0.05, 1.03, GOLD[3], SKIN.BRASS], [0, 1.1, GOLD[4], SKIN.BRASS]], { sides: 7, ...wood });
  wound(K, 9, 8, (q, t, out) => { const o = Math.sin(clamp(t * 0.94 + 0.04, 0, 1) * Math.PI) ** 0.8 * 0.15 + 0.035 + out; return [0.9 + Math.cos(q * TAU) * o, 1.12 + t * 0.42, Math.sin(q * TAU) * o]; }, 5, { lift: 0.012, laps: 1 });
  thread(K, along((t) => [0.9 - t * 0.98, 1.4 + t * 0.74 - Math.sin(t * Math.PI) * 0.07, 0.02], 6), 0.014, GOLD[4]);
  // The flyer that takes it up, and the treadle under it.
  K.bar([0.56, 0.58, -0.12], [0.56, 0.98, -0.12], 0.05, 0.04, WOOD[1], wood);
  K.bar([0.56, 0.58, 0.12], [0.56, 0.98, 0.12], 0.05, 0.04, WOOD[1], wood);
  K.turn([0.56, 0.94, -0.17], Z, [[0, 0], [0.02, 0.0, IRON[2], SKIN.IRON], [0.02, 0.09, IRON[2], SKIN.IRON], [0.07, 0.1, WOOD[3]], [0.05, 0.12, SILK[4], SKIN.ROPE], [0.055, 0.22, SILK[3], SKIN.ROPE], [0.07, 0.24, WOOD[3]], [0.02, 0.25, IRON[2], SKIN.IRON], [0, 0.36, IRON[2], SKIN.IRON]], { sides: 8, ...wood });
  K.bar([-0.52, 0.08, 0], [0.42, 0.16, 0], 0.16, 0.03, WOOD[3], { up: UP, ...wood });
  K.rod([-0.3, 0.1, 0.13], [-0.4, 1.3, 0.13], 0.014, WOOD[0], { sides: 4, ends: '' });
  K.of();
  return done();
}
/** Spindles as tall as a man, full of thread, set down like skittles. */
export function buildSpindles(seed) {
  const [K, , done] = bench(seed * 211 + 167);
  const h = dice(seed, 47);
  [[-0.8, 0.1, 2.6], [0.1, -0.4, 3], [0.75, 0.4, 2.2]].forEach(([x, z, tall], k) => {
    const P = [SILK, PURPLE, GOLD, JADE][(k + seed) % 4];
    const lean = [0.06, (h(k) - 0.5) * 0.08];
    const wood = { sides: 12, stuff: SKIN.WOOD };
    K.turn([x, 0, z], 'y', [[0.3, 0], [0.34, 0.05, WOOD[1]], [0.34, 0.14, WOOD[2]], [0.3, 0.18, WOOD[3]], [0.13, 0.22, WOOD[1]], [0.1, tall * 0.16, WOOD[2]]], wood);
    // Its load, laid on slantwise, turn over turn.
    const r = through([0.15, 0.33, 0.43, 0.41, 0.33, 0.22, 0.09]);
    const at = (q, t, out = 0) => [x + lean[0] * t + Math.cos(q * TAU) * (r(t) + out), tall * (0.15 + t * 0.64), z + lean[1] * t + Math.sin(q * TAU) * (r(t) + out)];
    const n = 14;
    shell(K, 13, n + 2, (i, j) => { const t = clamp((j - 2 + (2 * i) / 13) / n, 0, 1); return at(i / 13, t, t > 0.01 && t < 0.99 ? (j % 2 ? 0.014 : -0.01) : 0); }, (i, j) => tone(P, 0.42 + (j % 2) * 0.24 + (h(j >> 1, k + 5) - 0.5) * 0.16 + (h(i, j + k * 30) - 0.5) * 0.06), { stuff: SKIN.ROPE, smooth: 0.8 });
    for (let e = 0; e < 3; e++) thread(K, along((t) => at(h(k, e + 8) + t * 0.7 * (e % 2 ? 1 : -1), 0.12 + e * 0.2 + t * 0.34, 0.022), 7), 0.018, P[4]);
    // The shaft over it, a whorl, and a knob to spin it by.
    const top = [x + lean[0], tall * 0.78, z + lean[1]];
    K.turn(top, 'y', [[0.07, 0], [0.06, tall * 0.1, WOOD[2]], [0.09, tall * 0.115, GOLD[2], SKIN.BRASS], [0.09, tall * 0.135, GOLD[3], SKIN.BRASS], [0.055, tall * 0.15, WOOD[2]], [0.05, tall * 0.19, WOOD[3]], [0.075, tall * 0.205, WOOD[3]], [0, tall * 0.222, WOOD[3]]], { ...wood, sides: 9 });
    const loose = at(h(k, 12), 0.3, 0.02);
    const a = h(k, 12) * TAU;
    thread(K, [loose, [loose[0] + Math.cos(a) * 0.1, loose[1] * 0.5, loose[2] + Math.sin(a) * 0.1], polar(a, 0.52, 0.02).map((v, i) => v + [x, 0, z][i]), polar(a + 0.7, 0.56, 0.014).map((v, i) => v + [x, 0, z][i])], 0.014, P[3]);
  });
  return done();
}
/** Vats of dye, their colour up the stones round them, a skein on the pole over each. */
export function buildVats(seed) {
  const [K, G, done] = bench(seed * 223 + 173);
  const h = dice(seed, 48);
  for (const k of SIDES) {
    const c = (seed + (k > 0 ? 1 : 0)) % 3;
    const [lo, hi] = [[0x8a3ad0, 0xb870ff], [0xd89a20, 0xffd060], [0x1c8a70, 0x58d8b0]][c];
    const P = [PURPLE, GOLD, JADE][c];
    const x = k * 1.05;
    const N = 14;
    // Three courses of dressed stone, joint over stone, stained from the lip down.
    const r = (y) => 0.8 + (y / 0.94) * 0.16;
    K.turn([x, 0, 0], 'y', [[r(0) - 0.03, 0], [r(0.8) - 0.03, 0.8, STONE[0], SKIN.STONE]], { sides: N });
    for (let j = 0; j < 3; j++) for (let i = 0; i < N / 2; i++) {
      const [a0, a1] = [((i * 2 + j + 0.06) / N) * TAU, ((i * 2 + j + 1.94) / N) * TAU];
      const [y0, y1] = [j * 0.27 + 0.012, j * 0.27 + 0.258];
      const m = (a0 + a1) / 2;
      const stone = mix(tone(STONE, 0.3 + h(i, j + (k > 0 ? 9 : 3)) * 0.4), P[2], clamp(j * 0.2 + h(i, j + 20) * 0.34 - 0.1, 0, 0.6));
      const p = (a, y, o = 0) => [x + Math.cos(a) * (r(y) + o), y, Math.sin(a) * (r(y) + o)];
      K.next();
      K.of(SKIN.STONE);
      for (const [a, b] of [[a0, m], [m, a1]]) K.face([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], stone, { rims: [1, 0, 1, 1] });
    }
    K.of(SKIN.STONE).turn([x, 0, 0], 'y', [[0.92, 0.79], [1.0, 0.82, STONE[2]], [0.99, 0.92, STONE[3]], [0.94, 0.95, (j) => mix(STONE[3], P[3], (j % 3) * 0.24)], [0.84, 0.95, (j) => mix(STONE[3], P[3], 0.3 + (j % 4) * 0.14)], [0.8, 0.78, P[1]]], { sides: N });
    // The dye itself: rings where the last skein dripped.
    G.turn([x, 0.78, 0], 'y', [[0.82, 0], [0.62, 0.004, (j) => mix(lo, hi, 0.1 + (j % 3) * 0.12)], [0.42, 0.012, (j) => mix(lo, hi, 0.4 + (j % 2) * 0.12)], [0.2, 0.004, (j) => mix(lo, hi, 0.2 + (j % 2) * 0.1)], [0, 0.014, hi]], { sides: N, smooth: false });
    // A skein, wet to the elbow.
    for (let q = 0; q < 6; q++) {
      const s = (q - 2.5) * 0.07;
      const low = 1.36 + Math.abs(q - 2.5) * 0.07 + h(q, 4) * 0.06;
      K.line([[x + s * 1.8, 2.54, -0.09], [x + s * 1.9, 2.68, 0], [x + s * 1.8, 2.54, 0.09], [x + s * 1.3, 2.0, 0.08], [x + s, low, 0.03], [x + s * 1.2, 2.0, -0.06], [x + s * 1.8, 2.52, -0.09]], 0.048, (t) => tone(P, 0.5 + ((q % 2) * 0.24) + (t > 0.4 && t < 0.86 ? -0.1 : 0.1)), { sides: 4, stuff: SKIN.ROPE, ends: false });
    }
    K.turn([x, 2.1, 0.01], 'y', [[0.17, 0], [0.18, 0.03, P[1], SKIN.ROPE], [0.17, 0.07, P[1], SKIN.ROPE]], { sides: 8, squash: 0.62 });
    for (let q = 0; q < 2; q++) G.crystal([x + (q - 0.5) * 0.12, 1.32 - q * 0.2, 0.03], [0, -1, 0], 0.07, 0.022, hi, { sides: 4, bands: 1, seed: q });
    // The post, crutched to take the pole.
    K.of(SKIN.WOOD).box(k * 2.05 - 0.08, 0, -0.08, k * 2.05 + 0.08, 2.52, 0.08, WOOD[1]);
    for (const d of SIDES) K.bar([k * 2.05, 2.4, d * 0.03], [k * 2.05, 2.76, d * 0.13], 0.1, 0.05, WOOD[1], { up: [1, 0, 0], stuff: SKIN.WOOD });
    K.bar([k * 2.05, 0.05, -0.36], [k * 2.05, 0.05, 0.36], 0.13, 0.1, WOOD[0], { stuff: SKIN.WOOD });
  }
  K.rod([-2.2, 2.61, 0], [2.2, 2.61, 0], 0.062, WOOD[3], { sides: 7 });
  K.of();
  return done();
}
/** Bales of it, folded, more than anybody could have worn. */
export function buildBales(seed) {
  const [K, , done] = bench(seed * 227 + 179);
  const h = dice(seed, 49);
  for (let k = 0; k < 5; k++) {
    const P = [SILK, PURPLE, JADE, VELVET, GOLD][(k + seed) % 5];
    const up = k > 2 ? 0.5 : 0;
    const [W, D] = [0.4, 0.54];
    K.in([(k % 3) * 0.86 - 0.86 + (k > 2 ? 0.2 : 0), up, (h(k) - 0.5) * 0.3], (h(k, 1) - 0.5) * 0.4, () => {
      // Four folds, each a round nose to the front and its layers showing at the sides.
      for (let f = 0; f < 4; f++) {
        const [y0, y1] = [0.01 + f * 0.122, 0.01 + f * 0.122 + 0.118];
        const m = (y0 + y1) / 2;
        const [w, d] = [W - h(k, f + 3) * 0.03, D - h(k, f + 8) * 0.04];
        const ring = [[-w, y0 + 0.02, -d], [-w, y0, d * 0.94], [-w, m, d], [-w, y1, d * 0.94], [-w, y1 - 0.01, -d]];
        const c = tone(P, 0.5 + (h(k, f + 13) - 0.5) * 0.3);
        K.next();
        K.of(SKIN.CLOTH);
        const n = 3;
        const bow = (u) => Math.sin(u * Math.PI) * 0.016;
        for (let i = 0; i < n; i++) {
          const [u, v] = [i / n, (i + 1) / n];
          const at = (p, e) => [-w + e * 2 * w, p[1] + (p[1] > m ? bow(e) : 0), p[2]];
          for (let q = 1; q < (f === 3 ? 4 : 3); q++) K.face([at(ring[q], u), at(ring[q], v), at(ring[q + 1], v), at(ring[q + 1], u)], [[0, -0.5, 1], [0, 0.5, 1], [0, 1, 0]][q - 1], shade(c, q === 1 ? 0.9 : 1.04), { rims: [0, 0, 0, 0] });
        }
        for (const s of SIDES) {
          K.face(ring.map(([, y, z]) => [s * w, y, z]), [s, 0, 0], shade(c, 0.86), { rims: [1, 0, 0, 1, 0] });
          K.face([[s * (w + 0.002), m - 0.006, -d], [s * (w + 0.002), m - 0.006, d * 0.9], [s * (w + 0.002), m + 0.006, d * 0.9], [s * (w + 0.002), m + 0.006, -d]], [s, 0, 0], P[0], { rims: [0, 0, 0, 0] });
        }
        K.face([[-w, y0 + 0.02, -d], [w, y0 + 0.02, -d], [w, y1 - 0.01, -d], [-w, y1 - 0.01, -d]], [0, 0, -1], shade(c, 0.8));
      }
      // Tied both ways in gold cord, a bow on top; a border of the weavers' on the last fold.
      const o = 0.008;
      const rope = GOLD[3];
      for (const x of [-0.2, 0.2]) thread(K, [[x, 0.0, D + o], [x, 0.24, D + 0.02], [x, 0.49, D * 0.95], [x, 0.51, 0], [x, 0.49, -D]], 0.014, rope, 4);
      if (k > 0 && k !== 1) thread(K, [[-W - o, 0.02, 0.1], [-W - o, 0.49, 0.1], [0, 0.515, 0.1], [W + o, 0.49, 0.1], [W + o, 0.02, 0.1]], 0.014, rope, 4);
      if (k !== 1) for (const s of SIDES) thread(K, [[0.2, 0.52, 0.1], [0.2 + s * 0.08, 0.56, 0.14], [0.2 + s * 0.12, 0.52, 0.18], [0.2, 0.52, 0.1]], 0.009, GOLD[4]);
    });
  }
  return done();
}

/* ------------------------------------------------------------ the ways between, and the Loom ------------------------------------------------------------ */

/** One root of a gate's arch: it leans in over the way from x 0 toward +x, bound in silk, and meets its twin at the top. */
export function buildGateRoot(seed) {
  const [K, , done] = bench(seed * 229 + 181);
  const h = dice(seed, 50);
  const line = [[-0.4, -0.3, 0], [-0.9, 3, 0], [-0.3, 6.2, 0], [2, 8.4, 0], [6.04, 9, 0]];
  const pts = bough(K, line, 0.98, 0.42, seed, { sides: 11, n: 4, ridge: 0.13, twist: 4, cap: 0x1c1510, ...bark });
  for (let k = 0; k < 4; k++) winding(K, pts, (t) => 0.84 - t * 0.44, 1.1 + h(k) * 0.5, 0.34, 0.14, seed * 5 + k, { start: k * 1.57 + h(k, 1), ...bark, mossy: 0.3 });
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + h(k, 2);
    bough(K, [[-0.6 + Math.cos(a) * 0.6, 1.1, Math.sin(a) * 0.6], [-0.4 + Math.cos(a) * 1.15, 0.34, Math.sin(a) * 1.1], [-0.35 + Math.cos(a) * 1.7, -0.08, Math.sin(a) * 1.55]], 0.32, 0.1, seed * 7 + k, { sides: 6, n: 2, ...bark });
  }
  const m = pts.length - 1;
  const mid = (t) => { const v = clamp(t, 0, 1) * m; const i = Math.min(m - 1, Math.floor(v)); return lerp3(pts[i], pts[i + 1], v - i); };
  // Silk round its foot, and again wherever it was made fast.
  const lap = (t0, t1, fat, rag, s) => {
    wound(K, 14, Math.max(4, Math.round((t1 - t0) * 34)), (q, t, out) => {
      const e = 1 - Math.abs(t * 2 - 1);
      const w = clamp(t0 + (t1 - t0) * (0.5 + (t - 0.5) * (1 + Math.sin(q * TAU * 3 + s) * rag)), 0, 1);
      const p = mid(w);
      const f = unit(sub(mid(w + 0.03), mid(w - 0.03)));
      const u = unit(cross(f, Z));
      const r = fat * (1.22 - w * 0.62) + (s === 1 ? Math.max(0, 1 - w * 9) ** 2 * 0.5 : 0) + out - (e < 0.04 && !(s === 1 && t < 0.5) ? 0.2 : 0);
      return go(go(p, u, Math.cos(q * TAU) * r), Z, Math.sin(q * TAU) * r);
    }, seed * 3 + s, { lift: 0.03, laps: s === 1 ? 3 : 1 });
  };
  lap(0.03, 0.2, 1.1, 0.3, 1);
  lap(0.42, 0.52, 1.14, 0.3, 2);
  lap(0.68, 0.76, 1.12, 0.36, 3);
  for (let k = 0; k < 7; k++) {
    // Lengths of it hang from the lintel; one or two have dust and a leaf on the end.
    const x = 0.9 + k * 0.62;
    const p = pts.reduce((b, q) => (Math.abs(q[0] - x) < Math.abs(b[0] - x) && q[1] > 6 ? q : b), [99, 8, 0]);
    const l = 1.6 + h(k, 5) * 2.6;
    const z = (k % 2 ? 0.2 : -0.2);
    const y = p[1] - 0.4;
    thread(K, along((t) => [x + Math.sin(t * 3 + k) * 0.12, y - t * l, z + Math.cos(t * 2.4 + k) * 0.08], 5), (t) => 0.05 - t * 0.024, SILK[k % 3 ? 4 : 3], 4);
    if (k % 3 === 1) K.crystal([x + Math.sin(3 + k) * 0.12, y - l, z + Math.cos(2.4 + k) * 0.08], [0, -1, 0], 0.2, 0.07, SILK[3], { sides: 5, bands: 1, seed: k, stuff: SKIN.CLOTH });
    if (k < 5) thread(K, [[x, y + 0.1, z], [x + 0.32, y - 0.44 - h(k, 6) * 0.3, z * 0.4], [x + 0.62, y + 0.12, -z]], 0.022);
  }
  // Something tied against it, high enough to be out of the way.
  bundle(K, [-0.6, 2.7, -1.12], 1.8, [0.02, 0.2, 0.34, 0.4, 0.38, 0.42, 0.3, 0.24, 0.02], seed, { nu: 10, nv: 14 });
  for (const s of SIDES) thread(K, [[-0.6 + s * 0.3, 3.4, -1.1], [-0.7 + s * 0.8, 3.7, -0.6], [-0.8 + s * 0.9, 3.8, 0]], 0.026);
  return done();
}
/** The weavers' sign over a gate: a spider of jade and gold, a stone in her back that looks at whoever comes. Looks to -z. */
export function buildSpiderSign() {
  const [K, G, done] = bench(233);
  const jade = (a) => (t, q, n) => tone(JADE, a + n[1] * 0.26 + t * 0.16);
  K.of(SKIN.STONE);
  const flat = (list, d) => (t, q) => through(list)(t) * (1 - d * Math.cos(q) ** 2);
  limb(K, [[0, -0.94, 0], [0, -0.78, 0], [0, -0.42, 0], [0, -0.1, 0], [0, 0.1, 0]], flat([0.03, 0.3, 0.52, 0.4, 0.16], 0.46), jade(0.44), { sides: 14, up: [0, 0, -1], stuff: SKIN.MARBLE });
  limb(K, [[0, 0.06, 0], [0, 0.24, 0], [0, 0.46, 0], [0, 0.68, 0], [0, 0.78, 0]], flat([0.13, 0.28, 0.34, 0.25, 0.04], 0.24), jade(0.54), { sides: 11, up: [0, 0, -1], stuff: SKIN.MARBLE });
  // Gold let into her back in a web, and a collar at her waist.
  K.turn([0, 0.02, 0], 'y', [[0.17, 0], [0.21, 0.03, GOLD[2], SKIN.BRASS], [0.21, 0.08, GOLD[3], SKIN.BRASS], [0.16, 0.11, GOLD[3], SKIN.BRASS]], { sides: 11 });
  for (const s of SIDES) {
    for (const [y, x] of [[0.6, 0.09], [0.52, 0.18]]) K.orb([s * x, y, -0.24 + x * 0.3], 0.045 - x * 0.06, GOLD[4], { rows: 3, sides: 6, stuff: SKIN.BRASS });
    limb(K, [[s * 0.08, 0.66, -0.16], [s * 0.13, 0.82, -0.2], [s * 0.05, 0.92, -0.18]], through([0.06, 0.055, 0.008]), GOLD[3], { sides: 5, stuff: SKIN.BRASS });
    for (const [y0, x1, y1] of [[0.9, 1.2, 1.4], [0.6, 1.4, 0.5], [0.1, 1.4, -0.5], [-0.2, 1.1, -1.3]]) {
      const P = [[s * 0.24, 0.32 + y0 * 0.2, 0], [s * 0.5, 0.32 + y0 * 0.42, -0.06], [s * x1 * 0.76, (y0 + y1) * 0.5 + 0.34, -0.06], [s * (x1 * 0.94), (y0 + 3 * y1) / 4 + 0.12, -0.02], [s * x1, y1, 0]];
      limb(K, P, through([0.075, 0.085, 0.07, 0.05, 0.012]), (t, q, n) => tone(GOLD, 0.5 + n[1] * 0.24 - n[2] * 0.2), { sides: 6, stuff: SKIN.BRASS });
      K.orb(P[2], 0.095, GOLD[4], { rows: 4, sides: 7, stuff: SKIN.BRASS });
    }
    for (let k = 0; k < 3; k++) {
      const a = 0.5 + k * 0.56;
      const Q = along((t) => { const y = -0.42 + Math.cos(a) * (0.26 + t * 0.2); const x = Math.sin(a) * (0.2 + t * 0.22); return [s * x, y, -0.27 * Math.sqrt(Math.max(0.04, 1 - (x / 0.5) ** 2 - ((y + 0.42) / 0.6) ** 2))]; }, 4);
      ribbon(K, Q, Q.map((p) => [p[0], (p[1] + 0.42) * 0.6, p[2]]), 0.016, GOLD[4], { stuff: SKIN.BRASS, lift: 0.014 });
    }
  }
  // The stone in its setting, cut in facets.
  const c = [0, -0.3];
  const ring = (rx, ry, z) => times(10, (k) => [Math.sin((k / 10) * TAU) * rx, c[1] + Math.cos((k / 10) * TAU) * ry, z]);
  const rings = [ring(0.3, 0.38, -0.2), ring(0.26, 0.33, -0.36), ring(0.2, 0.27, -0.35)];
  for (let j = 0; j < 2; j++) for (let k = 0; k < 10; k++) K.next().face([rings[j][k], rings[j][(k + 1) % 10], rings[j + 1][(k + 1) % 10], rings[j + 1][k]], [Math.sin(((k + 0.5) / 10) * TAU) * (j ? -0.4 : 1), Math.cos(((k + 0.5) / 10) * TAU) * (j ? -0.4 : 1), j ? -1 : -0.3], GOLD[2 + j], { stuff: SKIN.BRASS, rims: [0, 0, 1, 0] });
  const [edge, table] = [ring(0.2, 0.27, -0.35), ring(0.12, 0.16, -0.42)];
  edge.forEach((p, k) => G.next().face([p, edge[(k + 1) % 10], table[(k + 1) % 10], table[k]], [Math.sin(((k + 0.5) / 10) * TAU), Math.cos(((k + 0.5) / 10) * TAU), -0.9], shade(0xd8a8ff, 0.72 + ((k * 3) % 5) * 0.09)));
  G.next().face(table, [0, 0, -1], 0xf0dcff);
  K.of();
  return done();
}
/** Half of the curtain across a way: `span` the whole of it, gathered at the edge it is drawn to. Hangs over x 0 to span / 2. */
export function buildCurtain(seed, span, tall = 6.4) {
  const [K, G, done] = bench(seed * 239 + 191);
  const h = dice(seed, 51);
  const half = span / 2 + 0.1;
  const LENGTHS = 7;
  const lilac = [0x4e4480, 0x7468a8, 0x9a8ecc, 0xc0b6e4, 0xe0daf4];
  // Rows from the cord to the foot; the narrow ones are the tie at the waist, and the hems of a band of the weavers' purple.
  const rows = [0, 0.05, 0.17, 0.32, 0.342, 0.5, 0.63, 0.74, 0.755, 0.845, 0.86, 1];
  for (let k = 0; k < LENGTHS; k++) {
    // One length of silk, in folds: gathered at the cord, drawn in at the waist, torn off along its foot.
    const c = ((k + 0.5) / LENGTHS) * half;
    const wide = (half / LENGTHS) * (0.58 + h(k, 1) * 0.12);
    const foot = k % 3 === 1 ? 0.5 + h(k, 2) * 0.9 : 0.03;
    const deep = k % 2 ? 0.13 : -0.05;
    const at = (i, j) => {
      const t = rows[j];
      const u = i / 3 - 1;
      const w = wide * (1 - (0.22 + h(k, 3) * 0.2) * Math.exp(-(((t - 0.33) / 0.17) ** 2)) + (t < 0.03 ? -0.1 : 0) + t * 0.12);
      const lift = j === rows.length - 1 ? h(k * 9 + i, 4) * 0.42 + (i % 2) * 0.12 : 0;
      return [clamp(c + u * w + Math.sin(t * 3 + k * 1.7) * 0.07, 0, half), tall - t * (tall - foot) + lift, deep + (i % 2 ? 0.1 : -0.06) * (0.5 + t * 0.6) + Math.sin(t * 5 + k) * 0.03];
    };
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < 6; i++) {
      const hem = j === 7 || j === 9 || (j === 3 && k % 3 !== 1);
      const c0 = hem ? tone(GOLD, 0.6 + (i % 2) * 0.2) : j === 8 ? tone(PURPLE, i % 2 ? 0.7 : 0.35) : tone(lilac, 0.62 + (i % 2 ? 0.16 : -0.14) - rows[j] * 0.24 + (h(k, i * 11 + j) - 0.5) * 0.1);
      const P = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)];
      K.next();
      for (const d of SIDES) K.face(P, [0, 0, d], d > 0 ? c0 : shade(c0, 0.86), { stuff: SKIN.CLOTH, rims: [0, 0, 0, 0] });
    }
  }
  // The web behind them, that shuts the gaps: threads down it, rounds hanging between them.
  const N = 8;
  const M = 11;
  const net = (i, j) => [clamp((i + (i && i < N ? (h(i, j + 200) - 0.5) * 0.24 : 0)) / N, 0, 1) * half, (j / M) * tall * (1 - Math.sin((i / N) * Math.PI) * 0.05), 0.02];
  for (let i = 0; i <= N; i++) tape(G, times(M + 1, (j) => net(i, j)), 0.034, Z, shade(GLEAM, 0.78 + h(i, 90) * 0.22), { back: 0.9 });
  for (let j = 1; j <= M; j++) for (let i = 0; i < N; i++) {
    const [a, b] = [net(i, j), net(i + 1, j)];
    tape(G, [a, go(lerp3(a, b, 0.5), UP, -0.13), b], 0.024, Z, shade(GLEAM, 0.62 + h(i, j + 120) * 0.34), { back: 0.9 });
  }
  // The cord they hang from, knotted at each.
  K.line(times(LENGTHS * 2 + 1, (k) => [(k / (LENGTHS * 2)) * half, tall + (k % 2 ? 0 : 0.07), 0.04]), 0.07, (t, j) => SILK[3 + (j % 2)], { sides: 6, stuff: SKIN.ROPE });
  for (let k = 0; k < LENGTHS; k++) K.orb([((k + 0.5) / LENGTHS) * half, tall, 0.04], [0.13, 0.12, 0.13], SILK[4], { rows: 4, sides: 6, stuff: SKIN.ROPE });
  if (seed % 2) {
    bundle(K, [half * 0.6, tall * 0.44 - 0.62, 0.34], 1.24, [0.02, 0.14, 0.24, 0.28, 0.29, 0.24, 0.16, 0.02], seed, { nu: 9, nv: 11, deep: 0.8 });
    for (const s of SIDES) thread(K, [[half * 0.6, tall * 0.44 + 0.58, 0.34], [half * 0.6 + s * 0.3, tall * 0.44 + 1.3, 0.2]], 0.024);
  }
  return done();
}

/** One of the figures of the cloth, in a field one unit across about (0, 0): each a list of outlines. */
const FIGURES = [
  // Somebody in a long coat, a staff in their hand.
  [times(6, (k) => [Math.cos(k * 1.047) * 0.09, 0.26 + Math.sin(k * 1.047) * 0.1]), [[-0.07, 0.15], [0.07, 0.15], [0.15, -0.36], [-0.15, -0.36]], [[0.07, 0.12], [0.24, -0.02], [0.22, -0.07], [0.06, 0.03]], [[0.22, 0.34], [0.25, 0.34], [0.25, -0.36], [0.22, -0.36]]],
  // A tree.
  [[[-0.035, 0], [0.035, 0], [0.06, -0.36], [-0.06, -0.36]], ...[[0, 0.26, 0.15], [-0.17, 0.1, 0.13], [0.17, 0.1, 0.13]].map(([x, y, r]) => times(6, (k) => [x + Math.cos(k * 1.047) * r, y + Math.sin(k * 1.047) * r * 0.86]))],
  // A stag, looking back.
  [[[-0.26, 0.02], [-0.22, 0.12], [0.18, 0.12], [0.24, 0.02], [0.18, -0.08], [-0.2, -0.08]], ...[-0.22, -0.12, 0.1, 0.19].map((x) => [[x - 0.025, -0.06], [x + 0.03, -0.06], [x + 0.015, -0.36], [x - 0.015, -0.36]]), [[0.12, 0.1], [0.22, 0.08], [0.28, 0.24], [0.2, 0.26]], [[0.18, 0.25], [0.29, 0.29], [0.36, 0.22], [0.27, 0.19]], [[0.2, 0.26], [0.23, 0.27], [0.17, 0.42], [0.14, 0.4]], [[0.25, 0.27], [0.28, 0.27], [0.33, 0.42], [0.3, 0.43]]],
  // The sun, or somebody's idea of it.
  [times(8, (k) => [Math.cos(k * 0.785) * 0.13, Math.sin(k * 0.785) * 0.13]), ...times(8, (k) => { const a = k * 0.785 + 0.39; const f = (o, w) => [Math.cos(a) * o - Math.sin(a) * w, Math.sin(a) * o + Math.cos(a) * w]; return [f(0.18, -0.045), f(0.36, 0), f(0.18, 0.045)]; })],
  // Her, in the middle of a ring.
  [...times(12, (k) => { const [a, b] = [(k / 12) * TAU, ((k + 1) / 12) * TAU]; return [[Math.cos(a) * 0.32, Math.sin(a) * 0.32], [Math.cos(b) * 0.32, Math.sin(b) * 0.32], [Math.cos(b) * 0.27, Math.sin(b) * 0.27], [Math.cos(a) * 0.27, Math.sin(a) * 0.27]]; }), times(6, (k) => [Math.cos(k * 1.047) * 0.07, Math.sin(k * 1.047) * 0.09 - 0.02]), ...[-1, 1].flatMap((s) => [0.7, 0.2, -0.3, -0.8].map((a) => { const [c, d] = [Math.cos(a) * s, Math.sin(a)]; return [[c * 0.05, d * 0.05 + 0.02], [c * 0.2, d * 0.2 + 0.02], [c * 0.19, d * 0.2 - 0.01], [c * 0.05, d * 0.05 - 0.01]]; }))],
];
/**
 * The Loom of Names, as wide as a barn: two roots for its posts, a beam over them, everybody who is in the cloth on it so far,
 * and bare warp above. It looks along +z.
 */
export function buildLoom() {
  const [K, G, done] = bench(241);
  const [HW, TOP, REED] = [6.6, 12.4, 7.7];
  const h = dice(9, 52);
  const wood = { stuff: SKIN.WOOD };
  for (const k of SIDES) {
    const pts = bough(K, [[k * HW, -0.3, 0], [k * (HW + 0.5), 4, 0.2], [k * (HW - 0.1), 8.4, 0], [k * (HW + 0.4), 13.6, -0.2]], 0.86, 0.5, k + 3, { sides: 11, n: 4, ridge: 0.13, twist: 5, cap: PALE[2], ...bark });
    for (let i = 0; i < 4; i++) winding(K, pts, (t) => 0.74 - t * 0.2, 1.3 + i * 0.2, 0.32, 0.17, 7 + i + k, { start: i * 1.57, ...bark, mossy: 0.2 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; bough(K, [[k * HW + Math.cos(a) * 0.6, 1.2, Math.sin(a) * 0.6], [k * HW + Math.cos(a) * 1.2, 0.34, Math.sin(a) * 1.1], [k * HW + Math.cos(a) * 1.7, -0.1, Math.sin(a) * 1.45]], 0.3, 0.1, i + k * 7, { sides: 6, n: 2, ...bark }); }
    const mid = (y) => { const i = Math.max(1, pts.findIndex((p) => p[1] > y)); const [a, b] = [pts[i - 1], pts[i]]; const p = lerp3(a, b, (y - a[1]) / (b[1] - a[1])); return [p[0], p[2]]; };
    // Silk to the knee of each, and a swathe of it higher up.
    wound(K, 15, 10, upright(mid, (q, y) => 1.16 + Math.max(0, 1 - y / 1.3) ** 2 * 0.5, -0.02, (q) => 1.9 + Math.sin(q * TAU * 3 + k) * 0.4), 11 + k, { lift: 0.034, tuck: 0.3 });
    wound(K, 14, 9, upright(mid, (q, y) => 1.02 + Math.sin(q * TAU * 2 + y) * 0.03, (q) => 5.2 + Math.sin(q * TAU * 2 + k) * 0.3, (q) => 6.9 + Math.sin(q * TAU * 3) * 0.3), 17 + k, { lift: 0.034 });
    // Gold bands round it, studded.
    for (const [y, r] of [[3.4, 1.12], [8.4, 0.94]]) {
      const [x, z] = mid(y);
      K.turn([x, y - 0.17, z], 'y', [[r - 0.04, 0], [r + 0.03, 0.03, GOLD[1]], [r + 0.06, 0.1, GOLD[2]], [r + 0.06, 0.24, GOLD[3]], [r + 0.03, 0.31, GOLD[2]], [r - 0.04, 0.34, GOLD[4]]], { sides: 18, stuff: SKIN.BRASS });
      for (let i = 0; i < 9; i++) K.orb([x + Math.cos((i / 9) * TAU) * (r + 0.07), y, z + Math.sin((i / 9) * TAU) * (r + 0.07)], 0.06, GOLD[4], { rows: 3, sides: 5, stuff: SKIN.BRASS });
    }
    // The wheels its beams turn on, toothed, a pawl in each.
    for (const [x, y, z, r] of [[HW + 0.72, TOP, 0, 0.62], [HW + 0.62, 1.5, 0.1, 0.62]]) {
      K.turn([k * x, y, z], [k, 0, 0], [[r * 0.8, -0.1], [r * 0.8, 0.02, GOLD[1]], [r * 0.7, 0.06, GOLD[2]], [r * 0.3, 0.06, GOLD[3]], [r * 0.26, 0.16, GOLD[3]], [0, 0.18, GOLD[4]]], { sides: 14, stuff: SKIN.BRASS });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const f = (o, e, d) => [k * x + d, y + Math.sin(a + e) * o, z + Math.cos(a + e) * o]; for (const s of SIDES) K.next().face([f(r * 0.76, -0.2, s * 0.05), f(r, 0.16, s * 0.05), f(r * 0.76, 0.2, s * 0.05)], [s, 0, 0], GOLD[3], { stuff: SKIN.BRASS }); }
    }
    for (let i = 0; i < 3; i++) stay(K, [k * (HW + 0.1), 9 - i * 1.4, 0.5 + i * 0.1], [k * (HW + 2.3 - i * 0.7), 0, 2.1 + i * 0.3], 0.085, { sag: 0.5, n: 8, sides: 5 });
  }
  // The beams: one with the bare warp on it, one with the cloth that is done.
  K.rod([-HW - 0.6, TOP, 0], [HW + 0.6, TOP, 0], 0.34, WOOD[1], { sides: 12, ...wood });
  K.turn([-HW + 0.8, TOP, 0], [1, 0, 0], times(17, (i) => [0.42 + (i % 2) * 0.03, (i / 16) * (2 * HW - 1.6), i % 2 ? SILK[3] : SILK[2], SKIN.ROPE]), { sides: 12 });
  K.rod([-HW - 0.5, 1.5, 0.1], [HW + 0.5, 1.5, 0.1], 0.3, WOOD[1], { sides: 12, ...wood });
  K.turn([-HW + 0.8, 1.5, 0.1], [1, 0, 0], [[0.3, 0], [0.5, 0, PURPLE[1], SKIN.CLOTH], ...times(11, (i) => [0.5, ((i + 1) / 11) * (2 * HW - 1.6), i % 2 ? PURPLE[1] : PURPLE[2], SKIN.CLOTH]), [0.3, 2 * HW - 1.6, PURPLE[1], SKIN.CLOTH]], { sides: 14 });
  // The cloth: eight fields a row, five rows, a band of the weavers' between each; a slow wave in it.
  const wide = HW - 0.9;
  const on = (x, y, l) => [x, y, 0.15 + Math.sin(x * 0.9) * 0.06 + l];
  const HUES = [[0x6a34a8, 0x4a2280], [0xb07a24, 0x8a5a16], [0x2c8a70, 0x1c6450], [0xa83048, 0x7c2034], [0x3c5cb0, 0x2a4286]];
  const [CELLS, tall, step] = [8, 1.22, (wide * 2) / 8];
  for (let row = 0; row < 5; row++) {
    const y0 = 1.6 + row * tall;
    for (let c = 0; c < CELLS; c++) {
      const x0 = -wide + c * step;
      const [ground, edge] = HUES[(c * 2 + row * 3) % 5];
      const top = y0 + tall * 0.8;
      const put = (S, P, l, col, o) => S.face(P.map(([x, y]) => on(x, y, l)), Z, col, o);
      K.next();
      for (let q = 0; q < 2; q++) { const [a, b] = [x0 + (q / 2) * step, x0 + ((q + 1) / 2) * step]; put(K, [[a, y0], [b, y0], [b, top], [a, top]], 0, edge, { stuff: SKIN.CLOTH, rims: [0, 0, 0, 0] }); }
      // The field in its border, its corners cut.
      const [l, r, b, t, n] = [x0 + 0.09, x0 + step - 0.09, y0 + 0.07, top - 0.07, 0.14];
      put(K, [[l + n, b], [r - n, b], [r, b + n], [r, t - n], [r - n, t], [l + n, t], [l, t - n], [l, b + n]], 0.008, ground, { stuff: SKIN.CLOTH, rims: [0, 0, 0, 0, 0, 0, 0, 0] });
      const [cx, cy] = [(l + r) / 2, (b + t) / 2];
      const kind = Math.floor(h(c, row) * 5);
      const flip = h(c, row + 9) > 0.5 ? 1 : -1;
      G.next();
      FIGURES[kind].forEach((P, q) => put(G, P.map(([u, v]) => [cx + u * flip * 1.16, cy + v * 1.02]), 0.016, shade(0xffe8b0, 0.84 + ((q + c) % 3) * 0.08)));
      for (const [u, v] of [[l + 0.1, b + 0.1], [r - 0.1, b + 0.1], [l + 0.1, t - 0.1], [r - 0.1, t - 0.1]]) put(K, [[u - 0.05, v], [u, v - 0.05], [u + 0.05, v], [u, v + 0.05]], 0.014, GOLD[3], { stuff: SKIN.CLOTH, rims: [0, 0, 0, 0] });
    }
    weave(K, 24, (u, v, l) => on(-wide + (u / 24) * wide * 2, y0 + tall * (0.8 + v * 0.2), l), Z, DYE);
  }
  K.next();
  for (let c = 0; c < CELLS; c++) K.face([[-wide + c * step, 1.6], [-wide + (c + 1) * step, 1.6], [-wide + (c + 1) * step, REED], [-wide + c * step, REED]].map(([x, y]) => go(on(x, y, -0.03), Z, 0)), [0, 0, -1], c % 2 ? PURPLE[1] : PURPLE[0], { stuff: SKIN.CLOTH });
  // The warp, alight all the way up to the beam, the odd threads before the even.
  for (let k = 0; k < 47; k++) {
    const x = -wide + 0.06 + (k / 46) * (wide * 2 - 0.12);
    tape(G, [on(x, REED - 0.05, 0.01), [x, 10, 0.16 + (k % 2 ? 0.07 : -0.07)], [x, TOP - 0.2, k % 2 ? 0.42 : 0.3]], 0.034, Z, shade(0xcbbcf4, 0.78 + h(k, 60) * 0.26));
  }
  // The rods that part it, the reed, and the shuttle where the last name stopped.
  for (const [y, z] of [[9.3, 0.02], [10.1, 0.3]]) K.rod([-HW + 0.4, y, z], [HW - 0.4, y, z], 0.055, WOOD[3], { sides: 7, ...wood });
  K.rod([-HW, REED + 0.06, 0.5], [HW, REED + 0.06, 0.5], 0.09, GOLD[2], { sides: 9, stuff: SKIN.BRASS });
  K.rod([-HW, REED + 0.62, 0.5], [HW, REED + 0.62, 0.5], 0.065, GOLD[2], { sides: 8, stuff: SKIN.BRASS });
  for (let k = 0; k < 48; k++) { const x = -wide + (k / 47) * wide * 2; K.next().face([[x - 0.016, REED + 0.1, 0.5], [x + 0.016, REED + 0.1, 0.5], [x + 0.016, REED + 0.58, 0.5], [x - 0.016, REED + 0.58, 0.5]], Z, GOLD[3], { stuff: SKIN.BRASS, rims: [0, 0, 0, 0] }); }
  limb(K, [[2.5, REED + 0.24, 0.8], [2.9, REED + 0.22, 0.82], [3.4, REED + 0.2, 0.84], [3.9, REED + 0.22, 0.82], [4.3, REED + 0.24, 0.8]], through([0.02, 0.15, 0.2, 0.15, 0.02]), (t, q, n) => tone(PALE, 0.6 + n[1] * 0.3), { sides: 8, ...wood });
  wound(K, 8, 7, (q, t, out) => [3.05 + t * 0.7, REED + 0.24 + Math.cos(q * TAU) * (0.17 + out), 0.84 + Math.sin(q * TAU) * (0.17 + out)], 23, { lift: 0.014, laps: 0, light: 0.1 });
  G.line([[3.05, REED + 0.3, 0.98], [1.7, REED + 0.42, 1.0], [-0.4, REED + 0.06, 0.8], [-2.4, REED - 0.3, 0.34]], 0.026, 0xffe08a, { sides: 4, ends: false });
  // What it is woven from, rolled out over the floor.
  [-5, -3.2, 3, 5.2].forEach((x, k) => {
    const P = [PURPLE, GOLD, JADE, VELVET][k];
    const r = 0.44 + (k % 2) * 0.12;
    const c = [x, r - 0.02, 1.7 + (k % 3) * 0.4];
    ball(K, c, r, [P[2], P[3], P[4]], 31 + k, { sides: 13, rows: 7 });
    thread(K, along((t) => [x + t * 1.1 * (k < 2 ? 1 : -1), 0.03, c[2] + 0.3 + Math.sin(t * 5) * 0.16 - t * 0.3], 7), 0.028, P[3], 4);
  });
  K.of();
  return done();
}
/** The well-head of the Silent Well, up in the jungle: a ring of the weavers' stones, webbed across, nothing to be heard under it. */
export function buildWellHead() {
  const [K, G, done] = bench(251);
  const h = dice(6, 53);
  const r = (y) => 2.5 - (y / 0.9) * 0.08;
  const N = 28;
  // Two courses under the band, one over; the coping in twelve stones, each settled its own way.
  K.of(SKIN.STONE).turn([0, 0, 0], 'y', [[r(0) - 0.05, 0], [r(1.2) - 0.05, 1.2, STONE[0]]], { sides: N });
  for (const [j, y0, y1] of [[0, 0, 0.27], [1, 0.94, 1.2]]) for (let i = 0; i < N / 2; i++) {
    const [a0, a1] = [((i * 2 + j + 0.05) / N) * TAU, ((i * 2 + j + 1.95) / N) * TAU];
    const m = (a0 + a1) / 2;
    const p = (a, y) => [Math.cos(a) * (r(y) + h(i, j) * 0.03), y, Math.sin(a) * (r(y) + h(i, j) * 0.03)];
    const c = mix(tone(STONE, 0.36 + h(i, j + 3) * 0.5), MOSS[1 + (i % 2)], h(i, j + 6) > 0.72 ? 0.62 : 0);
    K.next();
    for (const [a, b] of [[a0, m], [m, a1]]) K.face([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], c, { rims: [1, 0, 1, 1] });
  }
  weaveRound(K, [0, 0], (v) => r(0.29 + v * 0.62), 0.29, 0.91, 22, CUT, { stuff: SKIN.STONE });
  for (let k = 0; k < 12; k++) {
    const [a0, a1] = [((k + 0.04) / 12) * TAU, ((k + 0.96) / 12) * TAU];
    const [sink, out] = [(h(k, 9) - 0.5) * 0.07, 2.6 + (h(k, 10) - 0.5) * 0.1];
    const c = mix(tone(STONE, 0.5 + h(k, 11) * 0.4), MOSS[2], h(k, 12) > 0.8 ? 0.5 : 0);
    const n = 3;
    const p = (q, o, y) => { const a = a0 + ((a1 - a0) * q) / n; return [Math.cos(a) * o, y + sink, Math.sin(a) * o]; };
    K.next();
    K.of(SKIN.STONE);
    for (let q = 0; q < n; q++) {
      const a = a0 + ((a1 - a0) * (q + 0.5)) / n;
      const [cs, sn] = [Math.cos(a), Math.sin(a)];
      const end = [q === 0 ? 1 : 0, q === n - 1 ? 1 : 0];
      for (const [A, B, nrm, tn] of [[[out, 1.18], [out + 0.02, 1.34], [cs, 0, sn], 0.94], [[out + 0.02, 1.34], [out - 0.08, 1.42], [cs * 0.7, 0.8, sn * 0.7], 1.06], [[out - 0.08, 1.42], [1.86, 1.42], [0, 1, 0], 1], [[1.86, 1.42], [1.79, 1.36], [-cs * 0.7, 0.8, -sn * 0.7], 1.06], [[1.79, 1.36], [1.8, 1.14], [-cs, 0, -sn], 0.8]]) K.face([p(q, ...A), p(q + 1, ...A), p(q + 1, ...B), p(q, ...B)], nrm, shade(c, tn), { rims: [1, end[1], 1, end[0]] });
    }
    for (const q of [0, n]) { const a = q ? a1 : a0; K.face([p(q, out, 1.18), p(q, out, 1.38), p(q, 1.86, 1.42), p(q, 1.8, 1.16)], [Math.sin(a) * (q ? -1 : 1), 0, Math.cos(a) * (q ? 1 : -1)], shade(c, 0.7)); }
  }
  // Inside: its lining going down, black at the bottom, her net drawn over that.
  shell(K, N, 3, (i, j) => { const a = -(i / N) * TAU; return [Math.cos(a) * 1.8, 0.16 + j * 0.34, Math.sin(a) * 1.8]; }, (i, j) => shade(tone(STONE, 0.3 + h(i >> 1, j + 20) * 0.4), 0.36 + j * 0.2), { stuff: SKIN.STONE, wrap: true, smooth: 0.4 });
  K.of(SKIN.DARK).disc([0, 0.17, 0], 'y', 1.8, 0x06050a, { sides: 20 });
  web(G, null, (u, v, l) => [u, 0.62 - (1 - Math.hypot(u, v) / 1.8) * 0.22 + l, -v], UP, 1.8, 3, { n: 14, gap: 0.24, w: 0.034, color: (k) => shade(GLEAM, 0.7 + (k % 4) * 0.1), frame: false });
  // Silk that came up over the lip, and has taken hold of the ground.
  for (let k = 0; k < 7; k++) {
    const a = 0.4 + (k / 7) * TAU;
    for (let q = 0; q < 3; q++) {
      const w = (o, s) => a + ((q - 1) * s + (h(k, q + 30) - 0.5) * 0.05) / o;
      K.line([[1.72, 0.7, 0.1], [1.76, 1.3, 0.14], [1.98, 1.47, 0.18], [2.5, 1.47, 0.2], [2.68, 1.3, 0.2], [2.7, 0.7, 0.24], [2.8, 0, 0.4]].map(([o, y, s]) => polar(w(o, s), o, y)), (t) => 0.05 - Math.abs(t - 0.5) * 0.03, SILK[3 + (q % 2)], { sides: 4, stuff: SKIN.ROPE, ends: false });
    }
    // Where the strands lie side by side they have been spun into one.
    shell(K, 4, 5, (i, j) => { const [o, y, s] = [[1.8, 1.2, 0.17], [1.9, 1.445, 0.2], [2.2, 1.455, 0.22], [2.54, 1.445, 0.2], [2.67, 1.28, 0.16], [2.66, 0.94, 0.07]][j]; const lie = a - ((i / 4 - 0.5) * 2 * s * (1 + h(k, i + j * 4) * 0.3)) / o; return polar(lie, o + 0.005, y + h(i, k + j) * 0.012); }, (i, j) => tone(SILK, 0.52 + h(i, j + k * 6) * 0.26), { stuff: SKIN.CLOTH });
  }
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.9; const p = polar(a, 2.28 + h(k, 40) * 0.1, 1.41); cushion(K, p, [0.24 + h(k, 41) * 0.14, 0.2 + h(k, 42) * 0.1], 0.08, k, MOSS); cushion(K, polar(a + 0.5, 2.56, 0), [0.3, 0.26], 0.16 + h(k, 43) * 0.14, k + 9, MOSS); }
  K.of();
  return done();
}
/** A prayer post of the weavers: a strip of cloth for everyone who went down and did not come up. */
export function buildPrayerPost(seed) {
  const [K, , done] = bench(seed * 257 + 193);
  const h = dice(seed, 54);
  K.turn([0, 0, 0], 'y', [[0.15, 0], [0.12, 0.1, WOOD[0]], [0.09, 3.0, WOOD[2]], [0.11, 3.04, GOLD[2], SKIN.BRASS], [0.11, 3.1, GOLD[3], SKIN.BRASS], [0, 3.24, WOOD[3]]], { sides: 8, stuff: SKIN.WOOD });
  K.bar([-0.86, 2.9, 0], [0.86, 2.9, 0], 0.09, 0.09, WOOD[2], { stuff: SKIN.WOOD, skip: '' });
  thread(K, along((t) => [0.13 * Math.cos(t * 9), 2.8 + t * 0.2, 0.11 * Math.sin(t * 9)], 6), 0.018);
  for (let k = 0; k < 6; k++) {
    const x = -0.7 + k * 0.28;
    const l = 0.8 + h(k) * 0.9;
    const P = [VELVET, GOLD, JADE, PURPLE, LINEN][(k + seed) % 5];
    const w = 0.09 + h(k, 1) * 0.02;
    // Tied over the bar, torn at its foot, a name down it nobody reads now.
    const at = (i, j) => { const t = j / 6; const y = 2.96 - t * (l + 0.06); return [x + (i / 2 - 0.5) * 2 * w * (1 - t * 0.12) + Math.sin(t * 4 + k) * 0.03, y - (j === 6 ? [0.05, 0, 0.09][i] : 0), 0.055 + Math.sin(y * 3 + k) * 0.08 * t + (i - 1) * 0.02 * Math.sin(t * 6 + k)]; };
    for (const d of SIDES) shell(K, 2, 6, at, (i, j) => tone(P, (j % 3 === 2 ? 0.2 : 0.66) + (h(k, i + j * 2) - 0.5) * 0.2 - (d > 0 ? 0 : 0.2)), { stuff: SKIN.CLOTH, side: -d });
    K.box(x - w - 0.01, 2.84, -0.06, x + w + 0.01, 2.965, 0.062, tone(P, 0.5), { stuff: SKIN.CLOTH, skip: '' });
  }
  rubble(K, times(4, (k) => { const a = k * 1.57 + h(k, 9); return [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.1 + h(k, 10) * 0.05, 0.08 + h(k, 11) * 0.05]; }), [STONE[2], STONE[3], STONE[1]], seed);
  return done();
}
/** Silk let down over a brink in skeins: hangs from y 0. */
export function buildSilkFall(seed) {
  const [K, , done] = bench(seed * 263 + 197);
  const h = dice(seed, 55);
  for (let k = 0; k < 7; k++) {
    const x = -1.1 + k * 0.36;
    const l = 2 + h(k) * 2.8;
    const [d1, d2] = [(h(k, 1) - 0.5) * 0.4, (h(k, 2) - 0.5) * 0.5];
    const way = (t) => [x + (t < 0.5 ? d1 * t * 2 : d1 + (d2 - d1) * (t * 2 - 1)), -l * t, 0.15 + Math.sin(t * 2.4) * 0.26];
    // Each is a hank of threads: gathered, let go, gathered again, and fraying at the end.
    wound(K, 7, Math.round(l * 3.4), (q, t, out) => { const p = way(1 - t); const o = 0.12 * (0.72 + Math.sin((1 - t) * l * 2.6 + k) * 0.24) * (0.4 + Math.min(1, t * 2.4) * 0.6) + out * 0.7; return [p[0] + Math.cos(q * TAU) * o, p[1], p[2] + Math.sin(q * TAU) * o * 0.8]; }, seed * 7 + k, { lift: 0.014, laps: 0 });
    for (let q = 0; q < 3; q++) { const e = way(1); thread(K, [way(0.8), go(e, [(q - 1) * 0.05, 0, 0.03], 1), go(e, [(q - 1) * 0.12, -0.16 - h(k, q + 4) * 0.16, 0.02], 1)], (t) => 0.018 - t * 0.012); }
    if (k < 6) thread(K, [way(0.2 + h(k, 8) * 0.2), go(way(0.4), [0.18, -0.1, 0.02], 1), go(way(0.34 + h(k, 9) * 0.2), [0.36, 0, 0], 1)], 0.014);
  }
  // One sheet behind them, torn at its foot, where they come over the edge.
  shell(K, 9, 4, (i, j) => [-1.28 + (i / 9) * 2.56, -(j / 4) * (0.9 + h(i, 12) * 0.9) + 0.0, 0.05 + Math.sin(i * 1.7) * 0.04 + j * 0.03], (i, j) => tone(SILK, 0.36 + h(i, j + 14) * 0.24), { stuff: SKIN.CLOTH });
  return done();
}
/** A shoulder of the rock down here, slate gone violet, stood out of a wall with its back to -z; there is a light in some. */
export function buildLoomShoulder(seed) {
  const [K, G, done] = bench(seed * 269 + 199);
  const rock = [0x2e2840, 0x3a3350, 0x4a4264, 0x5c547a, 0x726a92];
  shoulder(K, G, seed, { bed: (k, v) => tone(rock, 0.24 + (k % 3) * 0.2 + v * 0.24), top: rock[3], ledge: 0x46406a, stones: [rock[1], rock[2], rock[3]], light: seed % 3 !== 1 ? (t) => mix(0x7a4ac0, 0xc8a8ff, t) : null, lip: 0x1c1628 });
  return done();
}
