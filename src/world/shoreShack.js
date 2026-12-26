import { IRON_C, IRON_DARK, SKIN, UP, go, hash3, lash, pieces, pole, sag, shade, sub, trio } from './dwarfKit.js';
import { crate, heap, sack, table } from './furnish.js';
import * as Q from './quayKit.js';

/** The beach shacks of the jungle coast: sea-bleached boards on poles, lashed rather than nailed, under a slope of palm thatch. */

const { WOOD, ROUGH, STRAW, CLOTH } = SKIN;
const X = [1, 0, 0];
const LOG = 0x5e4028;
const BLEACHED = [0x9a6c3f, 0x8a5e35, 0xa5774a, 0x8f7a5a, 0xa88f6c];
const lerp = (a, b, t) => a + (b - a) * t;

/** A wall of upright boards from a to b ([x, z] each), its top cut to `top(t)`, seen from both sides; `holes` are [t0, t1, y0, y1]. */
function boardWall(K, a, b, y0, top, seed, holes = []) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dz);
  const [f, n] = [[dx / len, 0, dz / len], [dz / len, 0, -dx / len]];
  // Boards run between the holes' own edges, so a frame always meets one.
  const cuts = [0, 1, ...holes.flatMap((h) => [h[0], h[1]])].sort((p, q) => p - q);
  const edges = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    const m = Math.max(1, Math.round(((cuts[k + 1] - cuts[k]) * len) / 0.29));
    for (let i = 0; i < m; i++) edges.push([lerp(cuts[k], cuts[k + 1], i / m), lerp(cuts[k], cuts[k + 1], (i + 1) / m)]);
  }
  edges.forEach(([t0, t1], k) => {
    const mid = (t0 + t1) / 2;
    const hole = holes.find((h) => mid > h[0] && mid < h[1]);
    const c = shade(BLEACHED[Math.floor(hash3(k, seed, 1, 860) * 5)], 0.84 + hash3(k, seed, 2, 860) * 0.2);
    const out = (hash3(k, seed, 3, 860) - 0.5) * 0.025;
    const drop = hash3(k, seed, 4, 860) * 0.05;
    const e = 0.008 / len;
    const piece = (lo, h0, h1) => {
      if (Math.min(h0, h1) - lo < 0.05) return;
      const at = (t, y, o) => [a[0] + dx * t + n[0] * (o + out), y, a[1] + dz * t + n[2] * (o + out)];
      const P = [at(t0 + e, lo, -0.03), at(t1 - e, lo, -0.03), at(t1 - e, lo, 0.03), at(t0 + e, lo, 0.03), at(t0 + e, h0, -0.03), at(t1 - e, h1, -0.03), at(t1 - e, h1, 0.03), at(t0 + e, h0, 0.03)];
      K.of(WOOD, UP);
      K.hexa(P, c);
      K.of();
    };
    if (!hole) piece(y0 + drop, top(t0), top(t1));
    else {
      piece(y0 + drop, hole[2], hole[2]);
      if (hole[3] < Math.min(top(t0), top(t1))) piece(hole[3], top(t0), top(t1));
    }
  });
  return { f, n };
}
/** A corner post: a pole with its lashings. */
function logPost(K, x, z, y1, r, ties) {
  pole(K, [x, 0, z], [x, y1, z], r, LOG, { sides: 8, ends: 'b' });
  for (const y of ties) lash(K, [x, y, z], UP, r * 1.02, 3, { thick: 0.055, sides: 7 });
}
/**
 * A slope of palm thatch from its high edge at the back [yb, zb] to its eave [yf, zf], x0 to x1: bundles in courses, each over
 * the head of the one below, a fringe at the eave, a roll bound along the top, and the poles that carry it.
 */
function thatch(K, x0, x1, yf, zf, yb, zb, courses, seed) {
  const at = (t, x, up) => [x, lerp(yf, yb, t) + up, lerp(zf, zb, t)];
  const len = Math.hypot(yb - yf, zb - zf);
  const nrm = [0, Math.abs(zb - zf) / len, (yb - yf) / len];
  // Under it: dark straw on purlins and rafters.
  K.next();
  K.face([at(0, x0 + 0.1, 0), at(0, x1 - 0.1, 0), at(1, x1 - 0.1, 0), at(1, x0 + 0.1, 0)], [0, -1, 0], 0x6a5a2e, { stuff: STRAW, grain: sub(at(1, 0, 0), at(0, 0, 0)) });
  const m = Math.round((x1 - x0) / 1.15);
  for (let k = 0; k <= m; k++) {
    const x = lerp(x0 + 0.22, x1 - 0.22, k / m);
    pole(K, at(-0.05, x, -0.09), at(1, x, -0.09), 0.055, shade(LOG, 1.15), { sides: 5, ends: 'a' });
  }
  for (const t of [0.07, 0.94]) pole(K, at(t, x0 + 0.06, -0.19), at(t, x1 - 0.06, -0.19), 0.07, LOG, { sides: 6 });
  const n = Math.round((x1 - x0) / 0.34);
  const tones = [0xb8a050, 0xc8b060, 0xa89a4a, 0x9a9a48, 0xb59a58];
  for (let c = 0; c < courses; c++) for (let k = 0; k < n; k++) {
    const h = (q) => hash3(k, c * 7 + q, seed, 861);
    const s = c % 2 ? 0.5 / n : 0;
    const [u0, u1] = [Math.max(0, k / n - s), Math.min(1, (k + 1) / n - s + (k === n - 1 ? s : 0))];
    const [xa, xb] = [lerp(x0, x1, u0), lerp(x0, x1, u1)];
    const lo = (q) => c / courses - 0.035 - h(q) * 0.055;
    const hi = Math.min(1, (c + 1) / courses + 0.03);
    const thick = 0.15 + h(3) * 0.06;
    const tone = shade(tones[Math.floor(h(4) * 5)], 0.86 + h(5) * 0.22 - (c ? 0 : 0.06));
    const [A, B, C, D] = [at(lo(1), xa, thick), at(lo(2), xb, thick), at(hi, xb, 0.07), at(hi, xa, 0.07)];
    const g = sub(D, A);
    K.next();
    K.face([A, B, C, D], nrm, tone, { stuff: STRAW, grain: g, tones: [1.06, 1.06, 0.72, 0.72], end: false });
    K.face([go(A, UP, -thick), go(B, UP, -thick), B, A], [0, 0, 1], shade(tone, 0.8), { stuff: STRAW, grain: UP, tones: [0.7, 0.7, 1.1, 1.1], end: false });
    if (!k || !u0) K.face([go(A, UP, -thick), A, D, go(D, UP, -0.07)], [-1, 0, 0], shade(tone, 0.76), { stuff: STRAW, grain: g, end: false });
    if (k === n - 1) K.face([go(B, UP, -thick), B, C, go(C, UP, -0.07)], X, shade(tone, 0.76), { stuff: STRAW, grain: g, end: false });
  }
  // The eave's fringe: tips of fronds hanging.
  const w = Math.round((x1 - x0) / 0.13);
  for (let k = 0; k < w; k++) {
    const x = lerp(x0 + 0.05, x1 - 0.05, (k + 0.5) / w);
    const [d, b] = [0.12 + hash3(k, 1, seed, 862) * 0.24, 0.05 + hash3(k, 2, seed, 862) * 0.03];
    const p = at(-0.045, x, 0.01);
    K.next();
    for (const s of [1, -1]) K.face([[p[0] - b, p[1], p[2]], [p[0] + b, p[1], p[2]], [p[0] + (hash3(k, 3, seed, 862) - 0.5) * 0.08, p[1] - d, p[2] + 0.03]], [0, 0, s], shade(tones[k % 5], s > 0 ? 0.92 : 0.6), { stuff: STRAW, grain: UP, end: false });
  }
  // The roll along the top.
  const r = 0.2;
  const y = yb + 0.12;
  K.turn([x0 - 0.02, y, zb], 'x', [[0, 0, 0x8a7a40], [r * 0.9, 0, 0x8a7a40], [r, (x1 - x0) * 0.3, 0xb8a050], [r * 0.96, (x1 - x0) * 0.7, 0xa89a4a], [r * 0.9, x1 - x0 + 0.04, 0xb8a050], [0, x1 - x0 + 0.04, 0x8a7a40]], { sides: 8, stuff: STRAW, grain: 'along', squash: 1 });
  for (let k = 0; k <= m; k++) lash(K, [lerp(x0 + 0.3, x1 - 0.3, k / m), y, zb], X, r * 0.98, 2, { thick: 0.024, sides: 8 });
}
/** Boards for a floor, and the beams at the edge of what they lie on. */
function platform(K, x, z, wx, wz, cz, seed) {
  for (const s of [-1, 1]) {
    K.box(-wx, 0, cz + s * wz, wx, 0.25, cz + s * (wz - 0.26), shade(0x6a5a40, 1 + s * 0.06), { stuff: ROUGH, grain: X });
    K.box(s * wx, 0, cz - wz + 0.26, s * (wx - 0.26), 0.25, cz + wz - 0.26, shade(0x6a5a40, 0.94), { stuff: ROUGH, grain: [0, 0, 1] });
  }
  K.boards([-x, 0.375, cz + z], [x * 2, 0, 0], [0, 0, -z * 2], Math.round((z * 2) / 0.36), 0.1, (k) => shade(BLEACHED[(k + seed) % 5], 0.86 + hash3(k, seed, 5, 860) * 0.18), { ragged: 0.05 });
}

/** The shack with a door: a bunk within, a window to seaward, kegs and a basket of fruit by the step. */
function shackBig() {
  const seed = 51;
  const [K, G, W] = trio(seed);
  const slope = (z) => lerp(3.02, 4.36, (2.5 - z) / 5);
  platform(K, 2.98, 2.48, 3.25, 2.75, 0, 1);
  const side = (t) => slope(-2.42 + 4.84 * t);
  boardWall(K, [-2.94, -2.42], [-2.94, 2.42], 0.34, side, seed + 1);
  // The window's wall, looking along +x.
  const at = (z) => (z + 2.42) / 4.84;
  boardWall(K, [2.94, -2.42], [2.94, 2.42], 0.34, side, seed + 2, [[at(-1), at(0.5), 1.5, 2.75]]);
  boardWall(K, [-2.94, -2.42], [2.94, -2.42], 0.34, () => 4.3, seed + 3);
  const u = (x) => (x + 2.94) / 5.88;
  boardWall(K, [-2.94, 2.42], [2.94, 2.42], 0.34, () => 3.02, seed + 4, [[u(-0.625), u(0.5), 0.36, 2.875]]);
  for (const x of [-3.0, 3.0]) {
    logPost(K, x, 2.5, 3.0, 0.17, [1.0, 2.6]);
    logPost(K, x, -2.5, 4.3, 0.17, [1.0, 3.6]);
  }
  for (const [z, y] of [[2.52, 1.3], [2.52, 2.92]]) for (const [a, b] of [[-3.0, -0.72], [0.6, 3.0]]) K.bar([a, y, z], [b, y, z], 0.1, 0.13, LOG, { up: UP, stuff: ROUGH });
  thatch(K, -3.62, 3.62, 3.1, 3.1, 4.62, -2.72, 7, seed);
  // The doorway: posts, a gilded lintel off some ship's stern, a curtain half drawn.
  for (const x of [-0.69, 0.565]) K.box(x - 0.075, 0.3, 2.34, x + 0.075, 2.94, 2.6, 0x4a3420, { stuff: WOOD });
  K.box(-0.86, 2.86, 2.32, 0.74, 3.02, 2.64, 0xd8a830, { stuff: WOOD, skip: '' });
  K.box(-0.72, 0.0, 2.72, 0.6, 0.2, 3.1, 0x7a6a4c, { stuff: ROUGH });
  K.cloth(6, 5, (i, j) => [-0.62 + i * 0.105 + (j / 5) ** 2 * -0.05 * i * 0.3, 2.84 - j * 0.46, 2.42 + Math.sin(i * 1.9 + j * 0.3) * 0.05], (i) => (i % 2 ? 0xa8442e : 0xc9a860), { out: [0, 0, 1], thin: 0.015 });
  // Window: a lit pane behind bars, shutters thrown back, a sill.
  W.face([[2.86, 1.5, 0.5], [2.86, 1.5, -1], [2.86, 2.75, -1], [2.86, 2.75, 0.5]], X, 0xffc860);
  for (const [y, z0, z1, out] of [[1.5, -1.12, 0.62, 0.12], [2.75, -1.08, 0.58, 0.05], [2.12, -1, 0.5, 0]]) K.box(2.88, y - 0.06, z0, 3.02 + out, y + 0.06, z1, 0x4a3420, { stuff: WOOD, skip: '' });
  for (const z of [-1.03, -0.25, 0.53]) K.box(2.88, 1.5, z - 0.04, 3.02, 2.75, z + 0.04, 0x4a3420, { stuff: WOOD, skip: 'ud' });
  for (const [z0, s] of [[-1.1, -1], [0.6, 1]]) K.in([3.05, 1.5, z0], s * -0.18, () => {
    for (let k = 0; k < 3; k++) K.box(-0.02, 0.02, s * (k * 0.2 + 0.005), 0.03, 1.22, s * (k * 0.2 + 0.19), shade(0x4f7f86, 0.9 + (k % 2) * 0.16), { stuff: WOOD, skip: '' });
    for (const y of [0.24, 0.94]) K.box(0.03, y, s * 0.02, 0.06, y + 0.1, s * 0.57, 0x3e646a, { stuff: WOOD, skip: '' });
  });
  // The lantern under the eave.
  Q.lamp(K, G, 1.19, 2.27, 3.0, 0.36);
  K.line([[1.19, 2.84, 3.0], [1.19, 3.02, 3.0]], 0.018, IRON_DARK, { sides: 4, ends: false, stuff: SKIN.IRON });
  // Inside: a bunk with its blanket.
  K.box(-2.5, 0.38, -2.1, -0.9, 0.86, -1.3, 0x7a5632, { stuff: WOOD });
  K.box(-2.56, 0.86, -2.16, -0.84, 0.98, -1.24, 0xd8c8a0, { stuff: CLOTH });
  K.box(-2.0, 0.98, -2.17, -0.83, 1.03, -1.23, 0xa8442e, { stuff: CLOTH });
  // Outside: two kegs, a crate, a basket of fruit, floats strung along the front, a pair of oars.
  Q.keg(K, 3.75, 0, 1.75, 0.63, 1.7, 1);
  Q.keg(K, -3.75, 0, 2.05, 0.6, 1.46, 2);
  K.in([-3.76, 0, 1.18], 0.06, () => crate(K, { w: 0.74, h: 0.98, d: 0.62, wood: 0xa87848, nails: false }));
  K.in([-1.88, 0.0, 3.1], 0, () => {
    K.turn([0, 0, 0], 'y', [[0.34, 0], [0.4, 0.14, 0x9a7a44], [0.45, 0.3, 0xb08e54], [0.47, 0.42, 0x9a7a44], [0.5, 0.46, 0xc2a264], [0.46, 0.5, 0xc2a264], [0.4, 0.42, 0x6a5430]], { sides: 11, stuff: STRAW });
    heap(K, { w: 0.76, d: 0.76, r: 0.13, tones: [0xf0d060, 0xe8b83a, 0xd8d458, 0xe89a3a], layers: 2, y: 0.38, seed: 3 });
  });
  const string = sag([-2.8, 2.72, 2.62], [-0.9, 2.78, 2.62], 0.26, 6);
  K.line(string, 0.018, 0xc2a878, { sides: 3, ends: false });
  string.slice(1, 6).forEach((p, k) => K.orb(go(p, UP, -0.12), [0.1, 0.12, 0.1], [0xe07a2a, 0xf2e9d0, 0x3f8fb0][k % 3], { rows: 4, sides: 7, stuff: WOOD }));
  for (const [x, l] of [[1.9, 2.62], [2.25, 2.5]]) {
    K.rod([x, 0.36, 2.86], [x - 0.2, l * 0.72, 2.62], 0.03, 0xb98a55, { sides: 5, stuff: WOOD });
    K.bar([x - 0.2, l * 0.72, 2.62], [x - 0.32, l + 0.12, 2.52], 0.17, 0.035, 0x3f7f86, { up: [0, 0, 1], stuff: WOOD, to: [1.15, 0.6] });
  }
  return pieces(K, G, W);
}

/** The open-fronted one: a bench along the back, goods on the floor, fish hung to dry, and a great cask outside. */
function shackSmall() {
  const seed = 52;
  const [K, G, W] = trio(seed);
  const cz = -0.125;
  platform(K, 2.48, 1.98, 2.75, 2.25, cz, 3);
  const slope = (z) => lerp(2.2, 3.42, (1.875 - z) / 4);
  const side = (t) => slope(-2.04 + 3.8 * t);
  boardWall(K, [-2.44, -2.04], [-2.44, 1.76], 0.34, side, seed + 1);
  boardWall(K, [2.44, -2.04], [2.44, 1.76], 0.34, side, seed + 2);
  boardWall(K, [-2.44, -2.04], [2.44, -2.04], 0.34, () => 3.34, seed + 3);
  for (const x of [-2.31, 0.19, 2.31]) logPost(K, x, 1.69, 2.42, 0.16, [0.82]);
  for (const x of [-2.44, 2.44]) logPost(K, x, -2.06, 3.36, 0.15, [2.9]);
  K.bar([-2.5, 2.24, 1.69], [2.5, 2.24, 1.69], 0.15, 0.17, LOG, { up: UP, stuff: ROUGH });
  thatch(K, -2.98, 2.98, 2.3, 2.32, 3.66, -2.36, 6, seed);
  // The lit slit in the back wall.
  W.face([[0.5, 1.85, -1.94], [1.0, 1.85, -1.94], [1.0, 2.68, -1.94], [0.5, 2.68, -1.94]], [0, 0, 1], 0xffc860);
  for (const y of [1.82, 2.71]) K.box(0.38, y - 0.05, -2.0, 1.12, y + 0.05, -1.88, 0x4a3420, { stuff: WOOD, skip: '' });
  for (const x of [0.45, 0.75, 1.05]) K.box(x - 0.035, 1.82, -2.0, x + 0.035, 2.71, -1.9, 0x4a3420, { stuff: WOOD, skip: 'ud' });
  // The bench, and what stands on it.
  K.in([-1.31, 0.375, -1.45], 0, () => table(K, { w: 1.8, d: 0.72, h: 0.75, wood: 0x7a5632, trestle: false }));
  for (const [x, z, h, c] of [[-1.9, -1.55, 0.3, 0x3f7a4c], [-1.72, -1.4, 0.26, 0x6a4a2c], [-1.52, -1.58, 0.32, 0x3a6a86], [-0.9, -1.5, 0.27, 0x7a3a30]]) K.turn([x, 1.12, z], 'y', [[0.06, 0], [0.066, h * 0.55, c], [0.024, h * 0.74, c], [0.024, h * 0.96, c], [0.034, h * 0.97, shade(c, 1.3)], [0, h, 0xc9a26a]], { sides: 7, stuff: SKIN.BARE });
  Q.pail(K, -1.2, 1.12, -1.4, 0.13, 0.22, 0x8a3a34);
  // Goods on the floor.
  for (let k = 0; k < 3; k++) K.in([0.34 + k * 0.74, 0.375, -1.32], (k - 1) * 0.08, () => crate(K, { w: 0.62, h: 0.62 + (k % 2) * 0.24, d: 0.62, wood: [0xa87848, 0x9a6b3d, 0xb08a58][k], nails: false }));
  for (const [x, z, r, s] of [[2.0, -0.62, 0.27, 1], [1.95, -0.05, 0.25, 2]]) K.in([x, 0.375, z], s, () => sack(K, { r, h: 0.62 - s * 0.06, cloth: s > 1 ? 0xb8a684 : 0xa89a80, seed: s }));
  // Fish split and hung along a line.
  pole(K, [-2.4, 1.5, -0.5], [-0.42, 1.5, -0.5], 0.04, LOG, { sides: 5 });
  pole(K, [-0.44, 0.38, -0.5], [-0.44, 1.62, -0.5], 0.05, LOG, { sides: 5, ends: 'b' });
  for (let k = 0; k < 5; k++) {
    const x = -2.12 + k * 0.36;
    const c = shade([0xc8b878, 0xb8a068, 0xd2c08c][k % 3], 0.95);
    K.next();
    const P = [[x, 1.47, -0.5], [x - 0.09, 1.36, -0.49], [x - 0.13, 1.14, -0.47], [x - 0.04, 0.88, -0.48], [x + 0.04, 0.88, -0.48], [x + 0.13, 1.14, -0.47], [x + 0.09, 1.36, -0.49]];
    for (const s of [1, -1]) K.face(P, [0, 0, s], s > 0 ? c : 0x8a7a5a, { stuff: SKIN.LEATHER });
    for (const s of [1, -1]) K.face([[x, 0.92, -0.48], [x - 0.12, 0.76, -0.48], [x, 0.82, -0.48], [x + 0.12, 0.76, -0.48]], [0, 0, s], 0x8a7a5a, { stuff: SKIN.LEATHER });
    K.line([[x - 0.1, 1.2, -0.45], [x + 0.1, 1.2, -0.45]], 0.012, 0x7a5a36, { sides: 3, stuff: WOOD });
  }
  // The great cask, a red band round it, a pump on its head.
  const [bx, bz] = [3.05, 1.25];
  Q.keg(K, bx, 0, bz, 0.7, 2.14, 1);
  K.turn([bx, 0, bz], 'y', [[0.68, 0.99], [0.712, 0.99, 0xb02a2a], [0.712, 1.15, 0xb02a2a], [0.68, 1.15, 0xb02a2a]], { sides: 10, stuff: WOOD });
  K.box(bx - 0.09, 2.0, bz - 0.09, bx + 0.09, 2.72, bz + 0.09, 0x4a3420, { stuff: WOOD });
  K.line([[bx + 0.05, 2.5, bz], [bx + 0.3, 2.5, bz], [bx + 0.34, 2.36, bz]], 0.035, 0xd8a830, { sides: 6, stuff: SKIN.BRASS });
  K.bar([bx - 0.36, 2.86, bz], [bx + 0.1, 2.68, bz], 0.05, 0.05, IRON_C, { up: UP, stuff: SKIN.IRON });
  K.rod([bx + 0.4, 0.34, bz + 0.5], [bx + 0.52, 0.34, bz + 0.65], 0.035, 0xd8a830, { sides: 6, stuff: SKIN.BRASS });
  // The lantern in the opening.
  Q.lamp(K, G, -0.94, 1.5, 1.98, 0.34);
  K.line([[-0.94, 2.03, 1.98], [-0.94, 2.26, 1.98]], 0.016, IRON_DARK, { sides: 4, ends: false, stuff: SKIN.IRON });
  // A net over the wall, on its landward side.
  Q.mesh(K, (u, v) => [-2.56 - v * 0.03, 2.06 + u * 0.5 - Math.sin(u * Math.PI) * 0.12 - v * (0.7 + 0.4 * Math.sin(u * Math.PI)), 1.3 - u * 2.1], [2.1, 1.1], 0x4a708a, { cell: 0.42, r: 0.013 });
  return pieces(K, G, W);
}

export const buildShacks = () => [shackBig(), shackSmall()];
