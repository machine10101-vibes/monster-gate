import { archRing, offset } from './dwarfKit.js';
import { clip, curve, pane } from './drownedKit.js';
import { noise3, shell } from './formKit.js';
import {
  BONE, FLAME, SKIN, TAU, UP, WAX, Z,
  go, ivy, leaves, lerp3, links, mix, pieces, shade, shank, steps, string, sub, taper, trio, unit,
} from './castleKit.js';
import {
  ASHLAR, BLOOD, GOLD, IRON, IVY, JET, JOINT, MOSS, PURPLE, STONE, VELVET,
  dish, dressed, gargoyle, gothic, h1, laid, mossy, pick, rounded, rusty, sun, walled,
} from './hollowmereKit.js';

/** The fabric of Castle Hollowmere: its gates and bridge, its pillars, windows and walls, what lights them, and what has come down off them. */

/* ------------------------------------------------------------ pillars and walls ------------------------------------------------------------ */

/** The plan of a clustered pillar, a round core with a shaft at each corner: how far it reaches at each of its points, and how deep in shade each lies. */
const CLUSTER = [0, 1, 2, 3].flatMap((q) => [-0.785, -0.5, -0.43, -0.24, 0, 0.24, 0.43, 0.5].map((d) => {
  const a = q * (TAU / 4) + TAU / 8;
  const far = Math.abs(d) < 0.49 ? 0.62 * Math.cos(d) + Math.sqrt(0.09 - (0.62 * Math.sin(d)) ** 2) : 0.62;
  return [a + d, far, Math.abs(d) === 0.5 ? 0.55 : Math.abs(d) > 0.6 ? 0.9 : 1];
}));
/** A clustered pillar: four shafts round a core, its capital cut in leaves. `broken` > 0 snaps it off at that height. */
export function buildPillar(seed, tall = 9, broken = 0) {
  const [K] = trio(seed + 30);
  const top = tall - 1.5;
  const n = CLUSTER.length;
  // Green with damp at its foot, and in the runs the water left.
  const tone = (p, k, base) => {
    const w = Math.max(0, Math.min(1, (1.5 - p[1] + noise3(p[0] * 2, p[1] * 0.9, p[2] * 2, seed) * 2.4 - 1) * 0.8));
    return shade(mix(base, MOSS[noise3(p[0] * 5, p[1] * 3, p[2] * 5, seed + 3) > 0.5 ? 3 : 2], w * 0.75), CLUSTER[k][2]);
  };
  const course = (rows, base, o = {}) => shell(K, n, rows.length - 1, (i, j) => {
    const [y, e, up = null] = rows[j];
    const [a, r] = CLUSTER[i % n];
    return [Math.cos(a) * (r + e), up ? up(a, r) : y, Math.sin(a) * (r + e)];
  }, null, { stuff: SKIN.STONE, wrap: true, smooth: 0.5, paint: (i, j, p) => tone(p, i % n, base), ...o });
  // A square foot with its corners off, and the moulded base on it.
  dressed(K, -1.2, 0, -1.2, 1.2, 0.36, 1.2, STONE[3], { b: 0.1, foot: false });
  for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) if (h1(x + 2, seed, z) > 0.4) mossy(K, [x * 0.98, 0.35, z * 0.98], 0.24, seed + x + z * 3, 0.06);
  course([[0.36, 0.17], [0.5, 0.17], [0.58, 0.09], [0.66, 0.07], [0.74, 0.12], [0.82, 0.1], [0.88, 0]], STONE[4]);
  const end = broken || top;
  const drums = Math.max(1, Math.round((end - (broken ? 0.95 : 0) - 0.88) / 1.45));
  const step = ((broken ? end - 0.95 : end) - 0.88) / drums;
  // Where it broke: each shaft at a height of its own and aslant, the core between them.
  const tallest = Math.max(...[0, 1, 2, 3].map((q) => h1(q, seed, 2)));
  const snap = (a, r) => {
    const q = Math.floor((a / TAU) * 4 + 4) % 4;
    const d = a - (q * TAU) / 4 - TAU / 8;
    const shaft = Math.abs(d) < 0.49 && r > 0.5;
    const [h, slope] = shaft ? [Math.max(-0.8, 0.62 - (tallest - h1(q, seed, 2)) * 1.5), (h1(q, seed, 3) - 0.5) * 1.6] : [0.12, 0];
    return broken + h + d * slope + (noise3(Math.cos(a) * r * 5, 0, Math.sin(a) * r * 5, seed) - 0.5) * 0.36;
  };
  for (let k = 0; k < drums + (broken ? 1 : 0); k++) {
    const [y0, y1] = [0.88 + step * k, 0.88 + step * (k + 1)];
    const last = k === drums;
    const rows = [[y0, -0.014], [y0 + 0.02, 0], ...(last ? [[y1, 0, snap]] : [[y1 - 0.02, 0], [y1, -0.014]])];
    course(rows, mix(pick(ASHLAR, k, seed, 4), STONE[3], 0.4));
  }
  if (!broken) {
    for (const t of [0.42, 0.72]) course([[tall * t - 0.1, 0.004], [tall * t - 0.07, 0.07], [tall * t + 0.02, 0.08], [tall * t + 0.07, 0.004]], STONE[4]);
    // The bell of the capital, two rows of leaves on it, and the stone that carries the vault.
    K.turn([0, top, 0], 'y', [[0.94, -0.08], [1.0, -0.04, STONE[4]], [1.0, 0.04, STONE[5]], [0.9, 0.08, STONE[3]], [0.9, 0.5, STONE[2]], [1.12, 1.06, STONE[3]]], { sides: 16, stuff: SKIN.STONE });
    leaves(K, [0, top + 0.1, 0], 12, 0.89, 0.5, 0.17, STONE[4]);
    leaves(K, [0, top + 0.46, 0], 12, 0.92, 0.62, 0.26, STONE[5], { spin: 0.5 });
    string(K, 2.3, 2.3, top + 1.06, 0.14, 0.04, STONE[3], { slope: 0 });
    string(K, 2.42, 2.42, top + 1.2, 0.3, 0.05, STONE[4], { slope: 0.2, under: true });
  } else {
    shell(K, n / 2, 3, (i, j) => {
      const [a, r] = CLUSTER[(i * 2) % n];
      const q = [1, 0.78, 0.4, 0][j] * r;
      const [rim, core] = [snap(a, r), broken + (h1(i % (n / 2), seed, j) - 0.4) * 0.34];
      return [Math.cos(a) * q, rim + (core - rim) * [0, 0.7, 1, 1][j], Math.sin(a) * q];
    }, null, { stuff: SKIN.STONE, wrap: true, smooth: 0, paint: (i, j) => STONE[3 + ((i + j) % 2)] });
    // Pieces of it lying where they fell.
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; K.chunk([Math.cos(a) * 1.05, 0.44, Math.sin(a) * 1.05], [0.16 + h1(k, seed) * 0.12, 0.13, 0.14], pick(ASHLAR, k, seed), { n: 6, seed: seed * 3 + k, stuff: SKIN.STONE, under: 0.4 }); }
  }
  return pieces(K);
}

/** A buttress against a wall, stepped back twice, a niche in it with a candle or a little saint. */
export function buildButtress(seed, tall = 6.4) {
  const [K, G] = trio(seed + 36);
  const stage = [[0.92, 0.76, 0, tall * 0.4], [0.74, 0.52, tall * 0.4, tall * 0.72], [0.56, 0.24, tall * 0.72, tall - 0.3]];
  const back = -0.52;
  const y = tall * 0.45;
  const path = gothic(0.3, y + 1.2, y, 4, 2);
  const niche = (p) => p[2] > 0.5 && p[1] > y - 0.16 && p[1] < y + 1.36 && Math.abs(p[0]) < 0.46;
  stage.forEach(([hw, z, y0, y1], k) => {
    const foot = y0 + (k ? 0.24 : 0);
    walled(K, -hw, foot, back, hw, y1, z, seed + k, { sides: k === 1 ? 'xX' : 'xXZ', row: 0.46, long: 0.72, damp: 1 });
    // Each stage throws the water off it over a drip.
    const [w2, z2] = k < 2 ? stage[k + 1] : [0, 0];
    if (k < 2) {
      string(K, hw * 2, z - back, y1, 0.1, 0.07, STONE[4], { z: (z + back) / 2, slope: 0, under: true });
      const [A, B] = [y1 + 0.1, y1 + 0.24];
      K.next();
      K.of(SKIN.STONE).face([[-hw - 0.05, A, z + 0.05], [hw + 0.05, A, z + 0.05], [w2, B, z2], [-w2, B, z2]], [0, 1, 1], STONE[4], { rims: [1, 1, 0, 1] });
      for (const s of [-1, 1]) K.face([[s * (hw + 0.05), A, back], [s * (hw + 0.05), A, z + 0.05], [s * w2, B, z2], [s * w2, B, back]], [s, 1, 0], STONE[4], { rims: [1, 1, 0, 0] });
      K.of();
      mossy(K, [(h1(k, seed, 5) - 0.5) * hw * 1.4, B - 0.05, (z + z2) / 2], 0.2, seed + k, 0.05);
    }
  });
  // The front of the middle stage, and the niche in it.
  const [z, lo, hi] = [0.52, stage[1][2] + 0.24, stage[1][3]];
  laid(K, [-0.74, lo, z], [0.74, lo, z], [0.74, hi, z], [-0.74, hi, z], seed + 9, { row: 0.24, long: 0.42, hole: niche, bed: false });
  const wide = offset(path, 0.09);
  K.next();
  K.of(SKIN.STONE);
  for (let k = 0; k < wide.length - 1; k++) {
    const [a, b] = [wide[k], wide[k + 1]];
    if (a[0] > -0.01 && b[0] >= -0.01) K.face([[...a, z], [0.74, a[1], z], [0.74, b[1], z], [...b, z]], Z, JOINT);
    else K.face([[...a, z], [-0.74, a[1], z], [-0.74, b[1], z], [...b, z]], Z, JOINT);
  }
  K.face([[-0.74, lo, z], [0.74, lo, z], [0.74, y, z], [-0.74, y, z]], Z, JOINT);
  K.face([[-0.74, wide[(wide.length - 1) / 2][1], z], [0.74, wide[(wide.length - 1) / 2][1], z], [0.74, hi, z], [-0.74, hi, z]], Z, JOINT);
  archRing(K, path, 0.13, 0.2, 0.6, STONE[4], { proud: 0.012 });
  K.next();
  K.of(SKIN.STONE).face(path.map((p) => [...p, 0.2]), Z, STONE[1]);
  K.face([[-0.3, y, 0.2], [0.3, y, 0.2], [0.3, y, 0.58], [-0.3, y, 0.58]], UP, STONE[2]);
  K.hexa([[-0.4, y - 0.12, 0.52], [0.4, y - 0.12, 0.52], [0.4, y - 0.12, 0.58], [-0.4, y - 0.12, 0.58], [-0.46, y, 0.52], [0.46, y, 0.52], [0.46, y, 0.66], [-0.46, y, 0.66]], STONE[4], { skip: 'a', stuff: SKIN.STONE });
  if (seed % 2) {
    K.of(SKIN.BONE).mound(0, 0.34, 0.2, 0.05, [WAX[0], WAX[1]], { seed, rings: 2, sides: 8, y, hem: 0 });
    taper(K, G, [-0.11, y + 0.02, 0.3], 0.32, 0.05);
    taper(K, G, [0.12, y + 0.02, 0.36], 0.18, 0.045);
  } else {
    // The saint: a robe in long folds, hands together, the face gone, a ring of rays behind her head.
    K.turn([0, y, 0.34], 'y', [[0.17, 0], [0.16, 0.04, (j) => BONE[2 + (j % 2)]], [0.115, 0.42, (j) => BONE[3 - (j % 2)]], [0.145, 0.62, BONE[4]], [0.05, 0.7, BONE[4]], [0.045, 0.74, BONE[3]]], { sides: 12, stuff: SKIN.MARBLE });
    K.orb([0, y + 0.82, 0.35], [0.085, 0.11, 0.095], BONE[4], { rows: 5, sides: 8, stuff: SKIN.MARBLE });
    for (const s of [-1, 1]) K.line([[s * 0.13, y + 0.6, 0.34], [s * 0.15, y + 0.44, 0.42], [s * 0.015, y + 0.54, 0.49]], 0.036, BONE[3], { sides: 5, stuff: SKIN.MARBLE });
    sun(K, (u, v, d) => [u, y + 0.84 + v, 0.23 + d], 0.17, GOLD[3], { sides: 12, deep: 0.012 });
  }
  // Its head: a gable each way, and the finial.
  const [e, g, gz] = [tall - 0.3, tall + 0.1, (0.24 + back) / 2];
  string(K, 1.12, 0.24 - back, e, 0.09, 0.08, STONE[4], { z: gz, slope: 0 });
  K.next();
  K.of(SKIN.STONE);
  for (const s of [-1, 1]) K.face([[s * 0.63, e + 0.09, 0.32], [s * 0.63, e + 0.09, back], [0, g, back], [0, g, 0.32]], [s, 1, 0], STONE[3], { rims: [1, 1, 1, 1] });
  K.face([[-0.63, e + 0.09, 0.32], [0.63, e + 0.09, 0.32], [0, g, 0.32]], Z, STONE[4], { rims: [1, 1, 1] });
  K.of();
  return pieces(K, G);
}

/* ------------------------------------------------------------ glass and velvet ------------------------------------------------------------ */

const PANES = [[0x2a4a9a, 0x3c68c0, 0x6a9ae0, 0x24386e], [0x7a1024, 0xa81a30, 0xd8404a, 0x5c0e20], [0x5a2a8a, 0x8048b8, 0xb06a30, 0x40226a]];
/** A window of leaded glass, whatever is lit behind it still lit: `w` half its width, `tall` to its point. */
export function buildWindow(seed, w = 1.1, tall = 5.4) {
  const [K, G] = trio(seed + 20);
  const foot = 0.5;
  const path = gothic(w, tall, foot, 6, 4);
  // Dressed stones round it, a hood over its head to throw the rain off, and a hollow down to the glass.
  archRing(K, path, 0.27, -0.28, 0.3, ASHLAR, { proud: 0.02, gap: 0.005 });
  const head = gothic(w, tall, tall - w * 1.5 - 0.1, 6, 1);
  const hood = [[0.25, 0.3], [0.25, 0.42, STONE[5]], [0.33, 0.4, STONE[4]], [0.37, 0.28, STONE[2]]].map(([e, z, c]) => [offset(head, e), z, c]);
  K.next();
  K.of(SKIN.STONE);
  for (let q = 1; q < hood.length; q++) for (let k = 0; k < head.length - 1; k++) {
    const [[P, z0], [Q, z1, c]] = [hood[q - 1], hood[q]];
    const out = unit([P[k][0] + P[k + 1][0], P[k][1] + P[k + 1][1] - (tall - w) * 2, 0]);
    K.face([[...P[k], z0], [...P[k + 1], z0], [...Q[k + 1], z1], [...Q[k], z1]], q === 1 ? go([0, 0, 0], out, -1) : go(q === 2 ? Z : out, out, 0.4), c, { rims: [1, 0, 1, 0] });
  }
  for (const s of [-1, 1]) dressed(K, s * (w + 0.31) - 0.13, tall - w * 1.5 - 0.36, 0.28, s * (w + 0.31) + 0.13, tall - w * 1.5 - 0.09, 0.46, STONE[4], { b: 0.05 });
  const inn = offset(path, -0.1);
  K.next();
  K.of(SKIN.STONE);
  for (let k = 0; k < path.length - 1; k++) K.face([[...path[k], 0.3], [...path[k + 1], 0.3], [...inn[k + 1], 0.1], [...inn[k], 0.1]], Z, mix(STONE[3], STONE[4], (k % 2) * 0.6));
  // The leads and the glass: small quarries, and in the head a sun with the fire gone out of it.
  const field = [inn[0], ...inn.slice(4, -4), inn[inn.length - 1]];
  K.next();
  K.of(SKIN.IRON).face(field.map(([x, y]) => [x, y, 0.05]), Z, 0x0b0c12);
  const [sy, sr] = [tall * 0.63, w * 0.62];
  const [pw, ph] = [w * 0.33, w * 0.5];
  const tones = PANES[seed % 3];
  for (let j = 0; foot + (j * ph) / 2 < tall; j++) for (let i = -2; i <= 2; i++) {
    const [x, y] = [(i + (j % 2) / 2) * pw, foot + (j * ph) / 2];
    if (Math.abs(x) > w || Math.hypot(x, y - sy) < sr * 0.98) continue;
    pane(G, clip([[x - pw / 2, y], [x, y - ph / 2], [x + pw / 2, y], [x, y + ph / 2]], field), 0.06, shade(tones[Math.floor(h1(i + 5, j, seed) * 4)], 0.82 + h1(j, i + 5, seed + 9) * 0.3), 0.016);
  }
  const on = (r, a) => [Math.cos(a) * r, sy + Math.sin(a) * r];
  K.next();
  K.face(Array.from({ length: 18 }, (_, k) => [...on(sr, (k / 18) * TAU), 0.075]), Z, 0x0b0c12, { stuff: SKIN.IRON });
  for (let k = 0; k < 9; k++) {
    const [a, b] = [Math.PI / 2 + (k / 9) * TAU, Math.PI / 2 + ((k + 1) / 9) * TAU];
    // A ray of it, and the red between two rays.
    pane(G, [on(sr * 0.7, a - 0.13), on(sr * 0.97, a), on(sr * 0.7, a + 0.13)], 0.085, 0xffd890, 0.004);
    pane(G, [on(sr * 0.68, a + 0.17), on(sr * 0.94, a + 0.06), on(sr * 0.95, (a + b) / 2), on(sr * 0.94, b - 0.06), on(sr * 0.68, b - 0.17)], 0.085, k % 2 ? 0x8c1428 : 0x6c0e1e, 0.012);
    for (const q of [0, 0.5]) pane(G, [on(sr * 0.48, a + q * 0.7), on(sr * 0.64, a + q * 0.7), on(sr * 0.64, a + q * 0.7 + 0.35), on(sr * 0.48, a + q * 0.7 + 0.35)], 0.085, FLAME, 0.008);
  }
  // Stone bars before it: a mullion, the heads of two lights, the ring the sun is set in.
  const bar = (P, r) => K.line(P.map(([x, y]) => [x, y, 0.15]), r, STONE[4], { sides: 4, stuff: SKIN.STONE, ends: false });
  const [lw, ly] = [(w - 0.1) / 2, sy - sr - 0.05];
  K.bar([0, foot, 0.13], [0, ly + 0.02, 0.13], 0.13, 0.16, STONE[4], { up: Z, stuff: SKIN.STONE, skip: 'nf' });
  for (const s of [-1, 1]) bar(gothic(lw, lw * 1.5, 0, 4, 0).map(([x, y]) => [s * lw + x, ly - lw * 1.1 + y]), 0.055);
  K.turn([0, sy, 0], 'z', [[sr - 0.06, 0.09], [sr - 0.04, 0.2, STONE[5]], [sr + 0.05, 0.2, STONE[4]], [sr + 0.08, 0.09, STONE[3]]], { sides: 18, stuff: SKIN.STONE });
  for (const s of [-1, 1]) K.bar([s * (sr + 0.04), sy, 0.13], [s * (w - 0.08), sy, 0.13], 0.09, 0.1, STONE[4], { up: Z, stuff: SKIN.STONE, skip: 'nf' });
  for (let y = foot + 0.62; y < ly - lw; y += 0.62) K.bar([-w + 0.08, y, 0.1], [w - 0.08, y, 0.1], 0.035, 0.035, IRON[2], { stuff: SKIN.IRON, skip: 'nf' });
  // The sill, sloped to the weather, moss along it.
  const S = w + 0.6;
  K.hexa([[-S, 0.18, -0.3], [S, 0.18, -0.3], [S, 0.18, 0.58], [-S, 0.18, 0.58], [-S, 0.54, -0.3], [S, 0.54, -0.3], [S, 0.4, 0.68], [-S, 0.4, 0.68]], STONE[4], { skip: 'a', stuff: SKIN.STONE });
  for (let k = 0; k < 3; k++) mossy(K, [(h1(k, seed, 8) - 0.5) * S * 1.7, 0.44, 0.44 + h1(k, seed, 9) * 0.1], [0.3 + h1(k, seed, 10) * 0.24, 0.16], seed * 5 + k, 0.06);
  return pieces(K, G);
}

/** The Duke's banner, hung from y 0: velvet gone at the hem, a black sun on it in gold. */
export function buildBanner(seed) {
  const [K] = trio(seed + 60);
  const long = 3.4 + h1(1, seed) * 0.94;
  const ramp = seed % 2 ? VELVET : PURPLE;
  const X = [-0.94, -0.84, -0.76, -0.5, -0.25, 0, 0.25, 0.5, 0.76, 0.84, 0.94];
  const [nu, nv] = [X.length - 1, 15];
  const hang = (x, y) => 0.24 + Math.sin(x * 5 + seed + y * 0.5) * (0.035 + y * 0.018) + Math.sin(y * 1.9 + seed * 2) * 0.02;
  // It ends in a point, and has rotted up from that in tongues.
  const end = (i) => long - Math.abs(X[i]) * 0.7 - (i % 2 ? 0.1 : 0.75) * h1(i, seed, 3);
  const at = (i, j) => { const y = (end(i) * j) / nv; return [X[i] * (1 - 0.02 * (j / nv)), -y, hang(X[i], y)]; };
  const gone = (i, j) => j === nv - 2 - (i % 4) && i > 1 && h1(i, seed, 20) > 0.6;
  K.cloth(nu, nv, at, (i, j) => (gone(i, j) ? null : i === 1 || i === nu - 2 ? GOLD[j % 4 ? 3 : 2] : mix(ramp[2], ramp[3], 0.5 + Math.cos(((X[i] + X[i + 1]) / 2) * 5 + seed) * 0.5 + (j > nv - 4 ? -0.25 : 0))), { out: Z, thin: 0.012, seams: true });
  sun(K, (u, v, d) => [u, v - 1.5, hang(u, 1.5 - v) + 0.02 + d], 0.6, GOLD[4], { deep: 0, sides: 18, stuff: SKIN.CLOTH });
  // The threads that are left of the hem.
  for (let k = 0; k < 7; k++) { const i = 1 + Math.floor(h1(k, seed, 6) * (nu - 1)); const p = at(i, nv); K.line([p, [p[0] + 0.02, p[1] - 0.12, p[2] + 0.02], [p[0] - 0.01, p[1] - 0.18 - h1(k, seed, 7) * 0.14, p[2]]], 0.008, ramp[3], { sides: 3, ends: false }); }
  K.rod([-1.2, 0.02, 0.24], [1.2, 0.02, 0.24], 0.05, GOLD[3], { sides: 7, stuff: SKIN.BRASS, ends: '' });
  for (const s of [-1, 1]) K.turn([s * 1.18, 0.02, 0.24], [s, 0, 0], [[0.05, 0], [0.09, 0.03, GOLD[4]], [0.05, 0.07, GOLD[3]], [0.1, 0.12, GOLD[4]], [0.06, 0.19, GOLD[4]], [0, 0.23, GOLD[5]]], { sides: 7, stuff: SKIN.BRASS });
  for (let k = 0; k < 6; k++) K.box(-0.86 + k * 0.33, -0.05, 0.18, -0.79 + k * 0.33, 0.082, 0.3, ramp[1], { stuff: SKIN.CLOTH, skip: 'n' });
  return pieces(K);
}

/* ------------------------------------------------------------ candles ------------------------------------------------------------ */

/** An iron stand of candles as tall as a man, thick with old wax. The light of it is laid apart. */
export function buildCandles(seed, n = 7) {
  const [K, G] = trio(seed + 70);
  const I = { stuff: SKIN.IRON };
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.4;
    const on = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    K.line([on(0.04, 0.5), on(0.18, 0.44), on(0.3, 0.2), on(0.44, 0.05), on(0.56, 0.045), on(0.6, 0.12)], (t) => 0.045 - t * 0.02, rusty(seed + k), { sides: 4, ...I });
  }
  K.turn([0, 0.3, 0], 'y', [[0.02, 0], [0.09, 0.06, IRON[3]], [0.05, 0.14, IRON[3]], [0.045, 0.66, IRON[2]], [0.12, 0.72, IRON[4]], [0.12, 0.82, IRON[3]], [0.05, 0.9, IRON[3]], [0.04, 1.42, IRON[2]], [0.1, 1.48, IRON[4]], [0.14, 1.56, WAX[0], SKIN.BONE], [0.1, 1.58, WAX[1], SKIN.BONE]], { sides: 8, ...I });
  taper(K, G, [0, 1.86, 0], 0.46, 0.075, { sides: 7, run: false });
  const R = 0.55;
  K.turn([0, 1.76, 0], 'y', [[R - 0.05, 0], [R + 0.04, 0, IRON[2]], [R + 0.05, 0.045, IRON[4]], [R - 0.05, 0.045, IRON[3]], [R - 0.05, 0, IRON[1]]], { sides: 18, ...I });
  // Rays stand out of the ring between the candles, as they do in the Duke's sign.
  for (let k = 0; k < n - 1; k++) {
    const [a, b] = [(k / (n - 1)) * TAU, ((k + 0.5) / (n - 1)) * TAU];
    const [f, g] = [[Math.cos(a), 0, Math.sin(a)], [Math.cos(b), 0, Math.sin(b)]];
    K.line([[0, 1.5, 0], go([0, 1.56, 0], f, R * 0.5), go([0, 1.76, 0], f, R - 0.03)], 0.02, IRON[3], { sides: 4, ...I, ends: false });
    K.turn(go([0, 1.782, 0], g, R + 0.03), g, [[0.035, 0], [0, 0.11, GOLD[3], SKIN.BRASS]], { sides: 4, ...I });
    dish(K, G, go([0, 1.79, 0], f, R), h1(k, seed, 1) > 0.2 ? 0.16 + h1(k, seed, 2) * 0.28 : 0, { seed: seed * 9 + k, r: 0.045 });
  }
  return pieces(K, G);
}

/** Two candles on an iron arm out of a wall. Its back to -z at y 0. */
export function buildSconce() {
  const [K, G] = trio(75);
  const I = { stuff: SKIN.IRON };
  // The plate, drawn to a point each way, the Duke's sign on it.
  const P = [[0, -0.27], [0.15, -0.12], [0.16, 0.26], [0, 0.46], [-0.16, 0.26], [-0.15, -0.12]];
  K.next();
  K.of(SKIN.IRON);
  P.forEach((a, k) => { const b = P[(k + 1) % 6]; const q = ([x, y]) => [x * 0.74, 0.1 + (y - 0.1) * 0.82, 0.06]; K.face([[...a, 0.005], [...b, 0.005], q(b), q(a)], [a[0] + b[0], a[1] + b[1] - 0.2, 0.3], IRON[4], { rims: [1, 1, 1, 1] }); });
  K.face(P.map(([x, y]) => [x * 0.74, 0.1 + (y - 0.1) * 0.82, 0.06]), Z, IRON[2]);
  K.of();
  sun(K, (u, v, d) => [u, 0.12 + v, 0.06 + d], 0.115, GOLD[4], { sides: 10, deep: 0.014 });
  for (const s of [-1, 1]) {
    K.line([[0, -0.08, 0.05], [s * 0.1, -0.2, 0.22], [s * 0.26, -0.22, 0.36], [s * 0.36, -0.1, 0.4], [s * 0.36, 0.03, 0.4]], (t) => 0.032 - t * 0.008, rusty(75 + s), { sides: 4, ...I, ends: false });
    K.line([[s * 0.2, -0.22, 0.31], [s * 0.18, -0.1, 0.33], [s * 0.24, -0.07, 0.34]], (t) => 0.018 - t * 0.008, IRON[3], { sides: 3, ...I, ends: false });
    dish(K, G, [s * 0.36, 0.01, 0.4], 0.3 + s * 0.06, { seed: 75 + s, wide: 0.12, r: 0.05 });
  }
  return pieces(K, G);
}

/** A great wheel of candles that came down from the roof and was left where it fell, some of it still lit. */
export function buildFallenWheel(seed) {
  const [K, G] = trio(seed + 80);
  const I = { stuff: SKIN.IRON };
  const R = 1.7;
  const tip = Math.atan(0.24);
  const on = (a, r, y = 0) => { const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; return [x * Math.cos(tip) - y * Math.sin(tip), 0.42 + x * Math.sin(tip) + y * Math.cos(tip), z]; };
  K.in([0, 0.42, 0], { roll: tip }, () => {
    const n = 24;
    const rust = rusty(seed, IRON, 0.35);
    K.turn([0, 0, 0], 'y', [[R - 0.07, -0.1], [R + 0.06, -0.1, IRON[2]], [R + 0.08, -0.02, (j) => rust(0, j)], [R + 0.06, 0.09, IRON[4]], [R - 0.07, 0.09, IRON[3]], [R - 0.07, -0.1, IRON[1]]], { sides: n, ...I });
    for (let k = 0; k < 4; k++) {
      const a = k * (TAU / 4) + 0.1;
      K.bar([Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14], [Math.cos(a) * (R - 0.04), 0, Math.sin(a) * (R - 0.04)], 0.12, 0.09, IRON[3], { ...I, skip: 'nf' });
      // The rays of the sign stand between the spokes.
      for (const q of [0.3, 0.5, 0.7]) { const b = a + (q * TAU) / 4; K.turn([Math.cos(b) * (R + 0.05), 0, Math.sin(b) * (R + 0.05)], [Math.cos(b), 0, Math.sin(b)], [[0.05, 0], [0, 0.2, GOLD[3], SKIN.BRASS]], { sides: 4, ...I }); }
    }
    K.turn([0, -0.18, 0], 'y', [[0, 0], [0.12, 0.05, IRON[3]], [0.22, 0.14, IRON[4]], [0.22, 0.24, IRON[3]], [0.1, 0.34, IRON[4]], [0.07, 0.46, IRON[3]], [0, 0.5, IRON[4]]], { sides: 9, ...I });
  });
  for (let k = 0; k < 8; k++) {
    const a = ((k * 3 + 1.5) / 24) * TAU;
    dish(K, G, on(a, R, 0.08), h1(k, seed) > 0.4 ? 0.12 + h1(k, seed, 2) * 0.16 : 0, { seed: seed * 11 + k, wide: 0.15, r: 0.05 });
  }
  // The chain it hung by, in a heap over the rim.
  const C = curve([on(0.4, 0.06, 0.32), [0.14, 0.4, 0.5], [-0.34, 0.2, 0.92], [-0.9, 0.09, 1.12], [-1.4, 0.07, 1.3]], 2);
  for (let k = 0; k < C.length - 1; k++) links(K, C[k], C[k + 1], 0.23, k % 3 ? IRON[3] : 0x5e3a2a, { thick: 0.16 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ what has come down ------------------------------------------------------------ */

/** Blocks and broken mouldings off the roof. */
export function buildRubble(seed, w = 1.5) {
  const [K] = trio(seed + 90);
  K.of(SKIN.EARTH).mound(0, 0, w * 0.95, 0.09, [STONE[2], STONE[1], MOSS[1]], { seed, rings: 2, sides: 11, rough: 0.5, hem: 0 });
  K.of();
  for (let k = 0; k < 4; k++) mossy(K, [Math.cos(k * 1.7 + seed) * w * 0.8, 0.02, Math.sin(k * 1.7 + seed) * w * 0.8], 0.3, seed * 3 + k, 0.08);
  const turnOf = (k) => ({ yaw: k * 2.4 + h1(k, seed) * 1.4, pitch: (h1(k, seed, 2) - 0.5) * (k < 3 ? 0.9 : 0.4), roll: (h1(k, seed, 3) - 0.5) * (k < 3 ? 0.8 : 0.36) });
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4 + h1(k, seed);
    const o = w * Math.sqrt(k / 11) * 0.95;
    const s = 0.16 + h1(k, seed, 1) * 0.3 * (1.3 - k / 14);
    const at = [Math.cos(a) * o, s * 0.62 + (k < 3 ? 0.3 : 0), Math.sin(a) * o];
    const c = pick(ASHLAR, k, seed, 4);
    if (k % 4 === 0) K.in(at, turnOf(k), () => {
      // A length of string course, its mouldings on one side and broken at both ends.
      const P = [[-0.6, -0.8], [0.7, -0.8], [0.8, -0.3], [0.5, 0], [0.86, 0.36], [0.6, 0.8], [-0.6, 0.8]].map(([x, y]) => [x * s, y * s * 0.9]);
      K.next();
      K.of(SKIN.STONE);
      const e = (q, [x, y], i) => [x, y, (q * 1.5 + (h1(i, k, seed) - 0.5) * 0.5) * s];
      P.forEach((p, i) => { const j = (i + 1) % P.length; K.face([e(-1, p, i), e(-1, P[j], j), e(1, P[j], j), e(1, p, i)], [P[j][1] - p[1], p[0] - P[j][0], 0], STONE[4], { rims: [0, 1, 0, 1] }); });
      for (const q of [-1, 1]) K.face(P.map((p, i) => e(q, p, i)), [0, 0, q], STONE[3]);
      K.of();
    });
    else if (k % 4 === 2) K.in(at, turnOf(k), () => {
      // A drum off a shaft, split.
      K.turn([0, -s * 0.8, 0], 'y', [[s * 0.8, 0], [s, s * 0.08, c], [s, s * 1.5, c], [s * 0.86, s * 1.64, c]], { sides: 7, from: 0, to: 0.62, stuff: SKIN.STONE });
      const g = (q, y) => [Math.cos(q * TAU) * s * 0.86, y, Math.sin(q * TAU) * s * 0.86];
      K.next();
      K.of(SKIN.STONE).face([g(0, -s * 0.8), g(0, s * 0.84), g(0.62, s * 0.84), g(0.62, -s * 0.8)], sub([0, 0, 0], g(0.31, 0)), STONE[3]);
      K.face(steps(7, (t) => g(t * 0.62, s * 0.84)), UP, STONE[4]);
      K.of();
    });
    else {
      K.in(at, turnOf(k), () => dressed(K, -s * 1.3, -s * 0.9, -s, s * 1.3, s * 0.9, s, c, { b: s * 0.14 }));
      if (k > 2) mossy(K, [at[0], at[1] + s * 0.84, at[2]], s * 1.05, seed * 7 + k, s * 0.34);
    }
  }
  for (let k = 0; k < 9; k++) { const a = k * 2.4 + 1; const o = w * (0.4 + h1(k, seed, 11) * 0.7); K.chunk([Math.cos(a) * o, 0.05, Math.sin(a) * o], 0.05 + h1(k, seed, 12) * 0.07, pick(ASHLAR, k, seed, 13), { n: 5, seed: seed * 3 + k, stuff: SKIN.STONE }); }
  return pieces(K);
}

/** Candle stubs, broken plate and bones about a floor, flat enough to walk over. */
export function buildScraps(seed) {
  const [K] = trio(seed + 100);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + h1(k, seed);
    const o = 0.2 + h1(k, seed, 1) * 0.9;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const t = h1(k, seed, 2) * 6;
    if (k % 3 === 0) shank(K, [x, 0.04, z], [x + Math.cos(t) * 0.3, 0.045, z + Math.sin(t) * 0.3], 0.024, BONE[3], 3);
    else if (k % 3 === 1) {
      // Two shards of one plate, a blue line round its rim.
      for (const [q, far] of [[0, 0], [2.6, 0.07]]) {
        const on = (r, b, y) => [x + Math.cos(t + 1.2) * far + Math.cos(t + q + b) * r, y, z + Math.sin(t + 1.2) * far + Math.sin(t + q + b) * r];
        K.next();
        K.of(SKIN.MARBLE).face([on(0.02, 0.5, 0.018), on(0.1, 0, 0.018), on(0.1, 1.1, 0.018), on(0.1, 2.1, 0.018)], UP, 0xe0dcd2);
        for (const [b, c] of [[0, 1.1], [1.1, 2.1]]) K.face([on(0.1, b, 0.018), on(0.1, c, 0.018), on(0.16, c, 0.05), on(0.16, b, 0.05)], UP, b ? 0x3a5a9a : 0x46669e);
      }
    } else K.turn([x, 0, z], 'y', [[0.09 + h1(k, seed, 3) * 0.03, 0], [0.05, 0.022, WAX[0]], [0.036, 0.03, WAX[1]], [0.034, 0.05 + h1(k, seed, 4) * 0.05, WAX[2]], [0, 0.05 + h1(k, seed, 4) * 0.04, WAX[0]]], { sides: 5, stuff: SKIN.BONE });
  }
  K.of();
  return pieces(K);
}

/* ------------------------------------------------------------ the gates ------------------------------------------------------------ */

/** Half of a gate: a round tower's shoulder with a lamp on it, the haunch of the arch springing toward +x. Looks to -z. */
export function buildGateTower(seed) {
  const [K, G] = trio(seed + 110);
  const S = { stuff: SKIN.STONE };
  // The haunch: from the tower's side up to the crown of the way, its arch struck from under the middle of it.
  const [cx, cy, R, deep, crown, x1] = [5.45, 3.6, 5.2, 0.78, 9.3, 5.5];
  const arc = (r, x) => cy + Math.sqrt(Math.max(0, r * r - (x - cx) ** 2));
  const inHaunch = (a, y) => y > 5.5 && y < crown && Math.cos(a) > 0.82;
  rounded(K, (y) => 1.66 - Math.max(0, y - 0.7) * 0.07, 0, 1.4, seed, { row: 0.46, per: 9, out: 0.05, damp: 1 });
  K.turn([0, 0, 0], 'y', [[1.66, 1.38], [1.7, 1.42, STONE[4]], [1.68, 1.54, STONE[4]], [1.38, 1.7, STONE[3]]], { sides: 18, ...S });
  rounded(K, () => 1.36, 1.66, 8.58, seed + 3, { row: 0.6, per: 8, skip: inHaunch });
  K.turn([0, 5.26, 0], 'y', [[1.38, 0], [1.5, 0.06, STONE[4]], [1.5, 0.16, STONE[5]], [1.38, 0.3, STONE[4]]], { sides: 18, ...S });
  // The head of it, carried out on corbels, and its teeth.
  const n = 12;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * TAU;
    if (Math.cos(a) > 0.84) continue;
    K.in([0, 8.02, 0], -a, () => K.hexa([[1.3, 0, -0.13], [1.4, 0, -0.13], [1.4, 0, 0.13], [1.3, 0, 0.13], [1.3, 0.56, -0.13], [1.74, 0.56, -0.13], [1.74, 0.56, 0.13], [1.3, 0.56, 0.13]], pick(ASHLAR, k, seed, 7), { skip: 'fd', ...S }));
  }
  K.turn([0, 8.56, 0], 'y', [[1.36, 0], [1.78, 0, STONE[1]], [1.78, 0.14, STONE[4]], [1.7, 0.2, STONE[4]]], { sides: 18, ...S });
  rounded(K, () => 1.68, 8.74, 9.3, seed + 5, { row: 0.56, per: 9 });
  K.turn([0, 9.3, 0], 'y', [[1.72, -0.02], [1.72, 0.02, STONE[4]], [1.1, 0.02, STONE[3]], [0, 0.0, STONE[2]]], { sides: 18, ...S });
  for (let k = 0; k < 8; k++) K.in([0, 9.3, 0], -((k + 0.5) / 8) * TAU, () => {
    dressed(K, 1.16, 0, -0.33, 1.74, 0.64 - (k === seed * 2 ? 0.26 : 0), 0.33, pick(ASHLAR, k, seed, 8), { b: 0.05, foot: false });
    if (k !== seed * 2) K.hexa([[1.1, 0.62, -0.39], [1.8, 0.62, -0.39], [1.8, 0.62, 0.39], [1.1, 0.62, 0.39], [1.3, 0.82, -0.39], [1.42, 0.82, -0.39], [1.42, 0.82, 0.39], [1.3, 0.82, 0.39]], STONE[4], S);
  });
  // The arch stones, right through the wall, and the walling over them on both faces.
  const m = 11;
  const a0 = Math.PI - Math.asin((5.62 - cy) / R);
  const at = (t, r) => { const a = a0 + (Math.PI / 2 - a0) * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  K.of(SKIN.STONE);
  for (let k = 0; k < m; k++) {
    const [s, e] = [k / m + 0.0012, (k + 1) / m - 0.0012];
    const long = k % 2 ? 0.44 : 0.52;
    const P = [at(s, R), at(e, R), at(e, R + long), at(s, R + long)].map(([x, y]) => [Math.min(x, x1), Math.min(y, crown)]);
    const c = pick(ASHLAR, k, seed, 9);
    K.next();
    for (const z of [-1, 1]) K.face(P.map((p) => [...p, z * (deep + 0.05)]), [0, 0, z], c, { rims: [1, 1, 1, 1] });
    K.face([[...P[0], -deep - 0.05], [...P[1], -deep - 0.05], [...P[1], deep + 0.05], [...P[0], deep + 0.05]], [1, -1, 0], c, { rims: [1, 1, 1, 1] });
  }
  for (const z of [-1, 1]) {
    const Q = [[1.0, crown], ...steps(8, (t) => at(t, R + 0.4)).map(([x, y]) => [Math.max(1, Math.min(x, x1)), Math.min(y, crown)])];
    K.next();
    for (let k = 1; k < Q.length - 1; k++) K.face([[...Q[0], z * deep], [...Q[k], z * deep], [...Q[k + 1], z * deep]], [0, 0, z], JOINT);
    const [a, b] = z > 0 ? [1.2, 4.9] : [4.9, 1.2];
    laid(K, [a, 5.7, z * deep], [b, 5.7, z * deep], [b, crown, z * deep], [a, crown, z * deep], seed + z + 12, { row: 0.52, long: 0.85, ends: false, bed: false, hole: (p) => p[1] < arc(R + 0.42, p[0]) + 0.1 });
  }
  K.of();
  under(K, steps(m, (t) => at(t, R)), deep);
  string(K, x1 - 0.9, deep * 2, crown - 0.02, 0.2, 0.1, STONE[4], { x: (x1 + 1.1) / 2, slope: 0.3 });
  // A slit with somebody's light in it, and under it a beast.
  const fire = seed % 2 ? FLAME : BLOOD;
  K.in([0, 0, 0], Math.PI, () => {
    const path = gothic(0.13, 7.62, 6.2, 3, 3);
    archRing(K, path, 0.16, 1.2, 1.46, STONE[4], { proud: 0.015 });
    G.in([0, 0, 0], Math.PI, () => { G.next(); G.of(SKIN.BARE).face(path.map((p) => [...p, 1.4]), Z, fire); G.of(); });
    K.hexa([[-0.22, 4.0, 1.3], [0.22, 4.0, 1.3], [0.12, 4.02, 1.42], [-0.12, 4.02, 1.42], [-0.34, 4.42, 1.3], [0.34, 4.42, 1.3], [0.34, 4.42, 1.98], [-0.34, 4.42, 1.98]], STONE[4], { skip: 'a', ...S });
  });
  gargoyle(K, G, [0, 4.42, -1.68], Math.PI, 0.92, [STONE[0], STONE[1], STONE[2], STONE[3], STONE[4], STONE[5]], seed);
  // Ivy from the way's head, and moss where the rain lies.
  const vine = (x, y, z, l, k) => ivy(K, curve([[x, y, z], [x + 0.14, y - l * 0.4, z], [x - 0.06, y - l * 0.75, z], [x + 0.1, y - l, z]], 2), [0, 0, Math.sign(z)], 18, seed * 5 + k, { size: 0.24, tones: IVY, wide: 0.24 });
  vine(2.5, 9.24, -0.9, 1.9, 1);
  vine(3.6, 9.24, 0.9, 1.1, 2);
  for (const [x, z] of [[2.2, 0.3], [4.1, -0.3]]) mossy(K, [x, crown + 0.17, z], [0.6, 0.3], seed + Math.round(x), 0.07);
  for (let k = 0; k < 5; k++) { const a = k * 1.3 + seed; K.chunk([Math.cos(a) * 1.78, 0.08, Math.sin(a) * 1.78], [0.16, 0.12, 0.13], pick(ASHLAR, k, seed, 11), { n: 6, seed: seed * 3 + k, ...S }); }
  return pieces(K, G);
}

/** The stone over the way with the Duke's sun on it. Looks to -z, hung from its middle. */
export function buildKeystone() {
  const [K] = trio(120);
  const S = { stuff: SKIN.STONE };
  K.in([0, 0, 0], Math.PI, () => {
    // A boss of jet, stones set about its rim, the sign laid on its face.
    K.turn([0, 0, 0], 'z', [[1.14, -0.36], [1.26, -0.3, STONE[2]], [1.3, 0.12, STONE[3]], [1.24, 0.24, STONE[4]], [1.12, 0.3, STONE[4]]], { sides: 24, ...S, smooth: false });
    K.disc([0, 0, -0.36], [0, 0, -1], 1.14, STONE[2], { sides: 24, ...S });
    K.turn([0, 0, 0], 'z', [[1.14, 0.28], [1.1, 0.4, GOLD[3], SKIN.BRASS], [1.0, 0.4, GOLD[4], SKIN.BRASS], [0.98, 0.26, GOLD[2], SKIN.BRASS], [0, 0.26, JET[2], SKIN.MARBLE]], { sides: 24 });
    sun(K, (u, v, d) => [u, v, 0.265 + d], 0.84, GOLD[4], { deep: 0.07, sides: 24 });
    K.turn([0, 0, 0], 'z', [[0.42, 0.26], [0.4, 0.38, JET[2]], [0.28, 0.48, JET[3]], [0, 0.53, JET[4]]], { sides: 14, stuff: SKIN.MARBLE });
    // Eight gilt nails hold the ring.
    for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; K.orb([Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.4], [0.05, 0.05, 0.035], GOLD[5], { rows: 3, sides: 5, stuff: SKIN.BRASS }); }
  });
  return pieces(K);
}

/** The bars themselves, `span` across and `tall` high, hung from y 0 down. */
export function buildPortcullis(span, tall = 6) {
  const [K] = trio(Math.round(span * 10));
  const I = { stuff: SKIN.IRON };
  const n = Math.round(span / 0.72);
  const rust = rusty(Math.round(span * 10), IRON, 0.22);
  const X = steps(n, (t) => -span / 2 + span * t);
  const Y = [];
  for (let y = -0.4; y > -tall + 0.6; y -= 0.95) Y.push(y);
  X.forEach((x, k) => {
    // An upright, its foot drawn out to a spike.
    K.bar([x, 0, 0], [x, -tall + 0.5, 0], 0.17, 0.17, rust(k / 9, 1), { up: Z, ...I, skip: 'f' });
    K.turn([x, -tall + 0.5, 0], [0, -1, 0], [[0.12, 0], [0.15, 0.05, IRON[4]], [0, 0.5, IRON[4]]], { sides: 4, spin: 0.125, ...I, smooth: false });
  });
  for (const [r, y] of Y.entries()) {
    for (const s of [-1, 1]) K.box(-span / 2 - 0.05, y - 0.075, s * 0.12 - 0.025, span / 2 + 0.05, y + 0.075, s * 0.12 + 0.025, rust(r / 9, 2), { ...I, skip: s > 0 ? 'a' : 'c' });
    // A nail through every crossing.
    K.of(SKIN.IRON);
    for (const x of X) for (const s of [-1, 1]) {
      K.next();
      const c = [x, y, s * 0.19];
      for (let k = 0; k < 4; k++) { const [a, b] = [k, k + 1].map((q) => [x + Math.cos((q * TAU) / 4) * 0.055, y + Math.sin((q * TAU) / 4) * 0.055, s * 0.145]); K.face([a, b, c], sub(lerp3(a, b, 0.5), [x, y, 0]), IRON[k < 2 ? 5 : 4]); }
    }
    K.of();
  }
  // The lock: a plate with the Duke's sign, and it is shut.
  const y = -tall * 0.55;
  dressed(K, -0.6, y - 0.6, -0.2, 0.6, y + 0.6, 0.2, JET[2], { b: 0.08, stuff: SKIN.IRON });
  for (const s of [-1, 1]) {
    sun(K, (u, v, d) => [u * s, y + v, s * (0.2 + d)], 0.46, GOLD[4], { deep: 0.04, sides: 16, core: 0x08070a });
    for (const a of [-1, 1]) for (const b of [-1, 1]) K.orb([a * 0.48, y + b * 0.48, s * 0.2], 0.05, IRON[5], { rows: 3, sides: 5, ...I });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ the Drowned Road ------------------------------------------------------------ */

/** The bed of an arch's stones, seen in the joints of its under side alone: `V` its line, `z` its half depth. */
function under(K, V, z) {
  K.next();
  K.of(SKIN.STONE);
  for (let k = 0; k < V.length - 1; k++) K.face([[...V[k], -z], [...V[k + 1], -z], [...V[k + 1], z], [...V[k], z]].map(([x, y, w]) => [x, y + 0.02, w]), [0.2, -1, 0], JOINT);
  K.of();
}
/** A pier of the bridge that went out to the castle, `tall` of it left; the stub of an arch reaches for the next. */
export function buildBridgePier(seed, tall = 5) {
  const [K] = trio(seed + 130);
  // Its foot, drawn to a prow up the water and down it, and battered in to the shaft.
  const plan = (y) => { const e = y * 0.1; return [[1.3 - e, -1.25], [1.3 - e, 1.25], [0, 1.96 - e], [-1.3 + e, 1.25], [-1.3 + e, -1.25], [0, -1.96 + e]].map(([x, z]) => [x, y, z]); };
  const [P, Q] = [plan(0), plan(2.75)];
  for (let k = 0; k < 6; k++) { const i = (k + 1) % 6; laid(K, P[i], P[k], Q[k], Q[i], seed + k, { row: 0.55, long: 0.95, out: 0.045, damp: 1.3 }); }
  K.next();
  K.of(SKIN.STONE);
  const T = [[0.92, 3.05, -1.5], [0.92, 3.05, 1.5], [0, 3.05, 1.52], [-0.92, 3.05, 1.5], [-0.92, 3.05, -1.5], [0, 3.05, -1.52]];
  for (let k = 0; k < 6; k++) { const i = (k + 1) % 6; const O = Q.map((p) => [p[0] * 1.05, p[1], p[2] * 1.03]); K.face([O[k], O[i], T[i], T[k]], [T[k][0] + T[i][0], 2, T[k][2] + T[i][2]], STONE[4], { rims: [1, 1, 0, 1] }); }
  K.of();
  // The shaft, and the arch that sprang from it: broken where it broke.
  const reach = 2 + h1(1, seed);
  const [cx, cy, R] = [4, tall - 3.8, 3.4];
  const over = (x) => cy + Math.sqrt(Math.max(0, R * R - (x - cx) ** 2)) / 1.05;
  const end = (y, z) => reach + (noise3(0, y * 1.6, z * 1.6, seed) - 0.5) * 1.3 + 0.5;
  walled(K, -0.9, 3.0, -1.5, 0.9, tall - 0.14, 1.5, seed + 7, { sides: 'xzZ', row: 0.5, long: 0.8 });
  laid(K, [0.9, 3.0, 1.5], [0.9, 3.0, -1.5], [0.9, over(0.9), -1.5], [0.9, over(0.9), 1.5], seed + 8, { row: 0.5, long: 0.9 });
  const N = 7;
  const V = steps(N, (t) => { const x = 0.9 + (Math.min(3.4, reach + 0.35) - 0.9) * t; return [x, over(x)]; });
  K.of(SKIN.STONE);
  for (let k = 0; k < N; k++) {
    const [a, b] = [V[k], V[k + 1]];
    const c = pick(ASHLAR, k, seed, 21);
    const g = 0.012;
    const [n0, n1] = [a, b].map(([x, y]) => unit([x - cx, (y - cy) * 1.1, 0]));
    const long = k === N - 1 ? 0.34 : 0.5;
    const F = [[a[0] + g, a[1]], [b[0] - g, b[1]], [b[0] + n1[0] * long - g, Math.min(tall, b[1] + n1[1] * long)], [a[0] + n0[0] * long + g, Math.min(tall, a[1] + n0[1] * long)]];
    for (const z of [-1, 1]) {
      // One stone of the last ring is gone.
      if (k === N - 1 && z === (seed % 2 ? 1 : -1)) continue;
      K.next();
      K.face(F.map((p) => [...p, z * 1.56]), [0, 0, z], c, { rims: [1, 1, 1, 1] });
      K.face([[...F[0], z * 1.56], [...F[1], z * 1.56], [...F[1], 0], [...F[0], 0]], [0.4, -1, 0], c, { rims: [1, 1, 0, 1] });
      if (k === N - 1) K.face([[...F[1], z * 1.56], [...F[2], z * 1.56], [...F[2], 0], [...F[1], 0]], [1, 0, 0], STONE[3], { rims: [1, 1, 0, 1] });
    }
  }
  K.of();
  for (const z of [-1, 1]) {
    K.next();
    K.of(SKIN.STONE);
    for (let k = 0; k < N; k++) K.face([V[k], V[k + 1], [V[k + 1][0], tall - 0.14], [V[k][0], tall - 0.14]].map((p) => [...p, z * 1.44]), [0, 0, z], JOINT);
    K.of();
    // The walling over the arch, stepping back course by course to where it holds.
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const [y0, y1] = [3 + ((tall - 0.14 - 3) * r) / rows, 3 + ((tall - 0.14 - 3) * (r + 1)) / rows];
      const e = end((y0 + y1) / 2, z);
      const m = Math.max(1, Math.round((e - 0.9) / 0.75));
      for (let k = 0; k < m; k++) {
        const [a, b] = [0.9 + ((e - 0.9) * k) / m, 0.9 + ((e - 0.9) * (k + 1)) / m];
        if ((y0 + y1) / 2 < over((a + b) / 2) + 0.24) continue;
        dressed(K, a + 0.008, y0 + 0.008, z > 0 ? 1.12 : -1.53, b - 0.008, y1 - 0.008, z > 0 ? 1.53 : -1.12, pick(ASHLAR, k, seed, r + z + 30), { b: 0.02, foot: false });
      }
    }
    // The parapet, broken off shorter.
    const l = end(tall + 0.6, z) - 0.2;
    walled(K, -1.05, tall + 0.14, z * 1.4 - 0.2, l, tall + 0.94, z * 1.4 + 0.2, seed + 40 + z, { row: 0.4, long: 0.9 });
    for (let k = 0; k < 3; k++) { const w = (l + 1.15) / 3; dressed(K, -1.15 + w * k + 0.01, tall + 0.94, z * 1.4 - 0.27, -1.15 + w * (k + 1) - 0.01 - (k === 2 ? 0.25 : 0), tall + 1.1, z * 1.4 + 0.27, STONE[4], { b: 0.04, foot: false }); }
    ivy(K, curve([[-0.4 + z * 0.3, tall + 0.1, z * 1.56], [-0.2, tall - 0.8, z * 1.56], [-0.5, tall - 1.7, z * 1.56]], 2), [0, 0, z], 14, seed + z, { size: 0.26, tones: IVY });
  }
  // The road over it and the string it stands on, and the end where the rest came away.
  string(K, 2.0, 3.12, tall - 0.14, 0.28, 0.09, STONE[4], { slope: 0.3 });
  const xe = V[N][0];
  const torn = (i, j) => { const z = -1.42 + (i / 7) * 2.84; const y = [over(xe), over(xe) + 0.24, (over(xe) + tall) / 2 + 0.12, tall][j]; return [j < 2 ? xe - (j ? 0.1 : 0) : end(y, z) - 0.06, y, z]; };
  shell(K, 7, 3, torn, (i, j) => pick(ASHLAR, i, seed, j + 60), { stuff: SKIN.STONE, smooth: 0 });
  shell(K, 7, 1, (i, j) => (j ? torn(i, 3) : [1, tall, -1.42 + (i / 7) * 2.84]), (i) => STONE[i % 2 ? 2 : 3], { stuff: SKIN.STONE, smooth: 0, side: -1 });
  under(K, V, 1.5);
  for (let k = 0; k < 7; k++) { const a = h1(k, seed, 15) * TAU; K.chunk([Math.cos(a) * 1.5, 0.1, Math.sin(a) * 2.0], [0.24, 0.18, 0.2], pick(ASHLAR, k, seed, 16), { n: 7, seed: seed * 5 + k, stuff: SKIN.STONE }); }
  return pieces(K);
}
