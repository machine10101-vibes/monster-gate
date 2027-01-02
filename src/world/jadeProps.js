import { along, blobby, hash3, limb, mix, noise3, pick, shade, shell, SKIN, stonesRound, TAU, UP } from './formKit.js';
import { block, loft, ngon, pieces, rect, trio } from './dwarfKit.js';
import { go } from './cutKit.js';

/**
 * What stands in the courts of the Jade Court: lacquer and glazed tile, bronze gone green, paper with a light in it, water
 * gardens that somebody still rakes. Metres, y up, each facing +z about its own foot. Where they stand is in jadeCourt.js.
 */
const LACQUER = [0x7a2420, 0x6c1e1c, 0x882c26];
const LACQUER_LO = 0x421412;
const BLACK = 0x241e22;
const GOLD = 0xa8803a;
const GOLD_HI = 0xc8a050;
const GOLD_LO = 0x6a4e22;
const JADE = [0x3c7458, 0x336650, 0x4a8666];
const JADE_HI = 0x7cb094;
const TILE = [0x2e5c50, 0x285248, 0x386a5c];
const TILE_HI = 0x54907c;
const STONE = [0x8a8a80, 0x7e7e76, 0x98988c];
const STONE_LO = 0x5c5e58;
const MOSS = [0x52683a, 0x465a32, 0x607846];
const BRONZE = 0x4e6a58;
const BRONZE_HI = 0x8a8050;
const WOOD = [0x6a4a30, 0x5c3e28, 0x785638];
const PAPER = [0xbcae8a, 0xb0a27e];
const SILK = { red: 0x8a2c2a, blue: 0x34546e, white: 0xb0aa9c, green: 0x3a6a50, plum: 0x5c3454 };
const WARM = 0xffb860;
const WARM_HI = 0xffe0a0;
const PEACH = [0xb86a5c, 0xc88070, 0xa85a50];
const BLOOM = [0xb88490, 0xa8707e, 0xc89aa2];
const r1 = (seed, a, b = 0) => hash3(a, b, seed, 1607);
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));

/** A hipped roof of glazed tile, `w` by `d` at its eaves, its corners turned up. */
function roof(K, w, d, y, h, { ridge = 0.34, up = 0.35, tone = TILE, lip = GOLD } = {}) {
  const at = (side) => (i, j) => {
    const [u, t] = [i / 12 - 0.5, j / 5];
    const long = side % 2 === 0;
    const [L, D] = long ? [w, d] : [d, w];
    const s = 1 - t * (1 - (long ? ridge : 0.02));
    const fall = (1 - t) ** 1.7;
    const edge = Math.abs(u * 2) ** 4 * (1 - t) * up;
    const [x, z] = [u * L * s, (D / 2) * (1 - t)];
    const Y = y + h * (1 - fall) + edge;
    return side === 0 ? [x, Y, z] : side === 1 ? [z, Y, -x] : side === 2 ? [-x, Y, -z] : [-z, Y, x];
  };
  for (let side = 0; side < 4; side++) {
    shell(K, 12, 5, at(side), (i, j) => (j === 0 ? shade(tone[1], 0.8) : i % 2 ? tone[0] : tone[2]), { side: -1, smooth: 0.2, stuff: SKIN.CLAY });
    shell(K, 12, 5, (i, j) => { const p = at(side)(i, j); return [p[0] * 0.98, p[1] - 0.06, p[2] * 0.98]; }, () => LACQUER_LO, { smooth: 0, stuff: SKIN.WOOD });
    for (let i = 0; i <= 12; i += 2) limb(K, along((t) => go(at(side)(i, t * 5), UP, 0.03), 5), 0.045, tone[2], { sides: 4, stuff: SKIN.CLAY });
    K.line(Array.from({ length: 13 }, (_, i) => at(side)(i, 0)), 0.05, lip, { sides: 4, stuff: SKIN.BRASS });
  }
  const [rx, ry] = [(w * ridge) / 2, y + h];
  K.bar([-rx - 0.1, ry + 0.05, 0], [rx + 0.1, ry + 0.05, 0], 0.2, 0.22, tone[1], { stuff: SKIN.CLAY });
  for (const s of [-1, 1]) limb(K, [[s * rx, ry + 0.05, 0], [s * (rx + 0.22), ry + 0.2, 0], [s * (rx + 0.24), ry + 0.48, 0]], (t) => 0.1 * (1.1 - t), lip, { sides: 5, stuff: SKIN.BRASS });
}
/** A paper lantern hung about its own middle: ribs, a gilt cap, a tassel. */
function lanternAt(K, W, p, r, { h = r * 1.9, silk = WARM, hi = WARM_HI, tassel = SILK.red } = {}) {
  const at = (i, j) => { const t = j / 6; const q = r * (0.55 + Math.sin(t * Math.PI) * 0.45); const a = (i / 10) * TAU; return [p[0] + Math.cos(a) * q, p[1] + (t - 0.5) * h, p[2] + Math.sin(a) * q]; };
  shell(W, 10, 6, at, (i, j) => (j > 1 && j < 4 ? hi : silk), { wrap: true, smooth: 0.7, stuff: SKIN.BARE });
  for (let i = 0; i < 10; i += 2) K.line(Array.from({ length: 7 }, (_, j) => go(p, go(at(i, j), p, -1), 1.02)), r * 0.03, LACQUER[0], { sides: 3, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.turn([p[0], p[1] + s * h * 0.5, p[2]], 'y', [[r * 0.6, -r * 0.08], [r * 0.6, r * 0.08, GOLD, SKIN.BRASS], [r * 0.2, r * 0.14, GOLD_LO, SKIN.BRASS]], { sides: 10 });
  K.line([[p[0], p[1] - h * 0.5, p[2]], [p[0], p[1] - h * 0.5 - r * 0.9, p[2]]], r * 0.1, tassel, { sides: 5 });
}

/* ------------------------------------------------------------ through all the courts ------------------------------------------------------------ */

/** A lantern on a lacquer post, hung from an arm like a cloud. */
export function buildLanternPost(seed = 1, { h = 3.3 } = {}) {
  const [K, , W] = trio(seed * 13 + 3);
  block(K, -0.3, 0, -0.3, 0.3, 0.24, 0.3, STONE[seed % 3], { b: 0.05 });
  loft(K, [rect(0.2, 0.2, 0.2, 0.03), rect(0.17, 0.17, h, 0.03)], LACQUER[seed % 3], { stuff: SKIN.WOOD });
  for (const y of [0.4, h - 0.12]) loft(K, [rect(0.26, 0.26, y, 0.03), rect(0.26, 0.26, y + 0.14, 0.03)], GOLD, { stuff: SKIN.BRASS, ends: 'ab' });
  limb(K, [[0, h - 0.2, 0], [0.36, h + 0.1, 0], [0.74, h + 0.16, 0], [0.96, h - 0.02, 0], [0.84, h - 0.14, 0]], (t) => 0.07 * (1.2 - t * 0.5), LACQUER_LO, { sides: 5, stuff: SKIN.WOOD });
  K.line([[0.74, h + 0.12, 0], [0.74, h - 0.1, 0]], 0.014, GOLD_LO, { sides: 3 });
  lanternAt(K, W, [0.74, h - 0.5, 0], 0.3);
  loft(K, [rect(0.3, 0.3, h, 0.02), rect(0.03, 0.03, h + 0.26, 0.01)], TILE[0], { stuff: SKIN.CLAY });
  return pieces(K, null, W);
}
/** A lantern cut out of one grey stone, moss on its cap. */
export function buildStoneLantern(seed = 1) {
  const [K, , W] = trio(seed * 17 + 5);
  const s = STONE[seed % 3];
  loft(K, [ngon(6, 0.5, 0), ngon(6, 0.46, 0.16), ngon(6, 0.2, 0.3), ngon(6, 0.17, 0.95), ngon(6, 0.38, 1.12), ngon(6, 0.38, 1.22)], s, { stuff: SKIN.STONE });
  for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * TAU; K.bar([Math.cos(a - 0.52) * 0.28, 1.22, Math.sin(a - 0.52) * 0.28], [Math.cos(a - 0.52) * 0.28, 1.64, Math.sin(a - 0.52) * 0.28], 0.08, 0.08, s, { stuff: SKIN.STONE }); }
  loft(W, [ngon(6, 0.21, 1.23), ngon(6, 0.21, 1.63)], WARM_HI, { stuff: SKIN.BARE });
  loft(K, [ngon(6, 0.3, 1.62), ngon(6, 0.66, 1.66), ngon(6, 0.62, 1.74), ngon(6, 0.22, 2.02), ngon(6, 0.08, 2.1)], (k, j) => (k > 1 && (j + seed) % 3 === 0 ? MOSS[j % 3] : s), { stuff: SKIN.STONE, ends: 'ab' });
  K.orb([0, 2.2, 0], [0.12, 0.16, 0.12], s, { rows: 5, sides: 6, stuff: SKIN.STONE });
  stonesRound(K, 0.55, 5, 0.16, [...MOSS, STONE[1]], seed);
  return pieces(K, null, W);
}
/** A great round pillar of lacquer with a river-dragon of jade wound up it. */
export function buildPillar(seed = 1) {
  const [K, G] = trio(seed * 19 + 7);
  K.turn([0, 0, 0], 'y', [[1.24, 0], [1.24, 0.3, STONE[0], SKIN.STONE], [1.06, 0.42, STONE[2], SKIN.STONE], [0.98, 0.6, GOLD_LO, SKIN.BRASS], [0.86, 0.72, GOLD, SKIN.BRASS], [0.78, 0.8, LACQUER_LO, SKIN.WOOD], [0.74, 5.9, LACQUER[0], SKIN.WOOD], [0.84, 6.0, GOLD, SKIN.BRASS], [0.9, 6.4, TILE[0], SKIN.CLAY], [0.84, 6.5, GOLD, SKIN.BRASS]], { sides: 14 });
  const pts = along((t) => { const a = t * TAU * 1.9 + seed; const r = 0.94 - t * 0.04; return [Math.cos(a) * r, 0.9 + t * 4.6, Math.sin(a) * r]; }, 44);
  limb(K, pts, (t, q) => 0.2 * Math.sin(Math.min(1, t * 3.4 + 0.12) * 1.57) * (1 + Math.max(0, Math.cos(q)) * 0.16) * (1 - t * 0.2), (t, q, n, k, j) => ((j === 0 || j === 7) ? JADE_HI : pick(JADE, k, j, seed)), { sides: 8, stuff: SKIN.MARBLE, up: [1, 0, 0] });
  const head = pts[44];
  const f = go(head, pts[42], -1);
  both(K, G, head, { yaw: Math.atan2(f[0], f[2]), pitch: -0.2 }, () => {
    blobby(K, [0, 0.06, 0.16], [0.24, 0.2, 0.36], JADE[2], { sides: 8, rows: 5, stuff: SKIN.MARBLE });
    blobby(K, [0, 0, 0.5], [0.16, 0.11, 0.24], JADE[0], { sides: 7, rows: 4, stuff: SKIN.MARBLE });
    for (const s of [-1, 1]) { limb(K, [[s * 0.1, 0.2, 0], [s * 0.2, 0.42, -0.2], [s * 0.16, 0.56, -0.44]], (t) => 0.05 * (1.15 - t), GOLD, { sides: 5, stuff: SKIN.BRASS }); G.orb([s * 0.17, 0.14, 0.34], 0.045, WARM_HI, { rows: 4, sides: 5 }); K.line([[s * 0.1, 0, 0.66], [s * 0.34, -0.06, 0.8], [s * 0.5, 0.1, 0.66]], 0.016, GOLD_HI, { sides: 3 }); }
  });
  return pieces(K, G);
}
/** A lion of grey stone on a plinth, one paw on a ball. */
export function buildStoneLion(seed = 1) {
  const [K] = trio(seed * 23 + 1);
  const s = (k) => STONE[k % 3];
  block(K, -0.72, 0, -0.95, 0.72, 0.5, 0.95, STONE_LO, { b: 0.06 });
  block(K, -0.62, 0.5, -0.85, 0.62, 0.72, 0.85, s(1), { b: 0.05 });
  blobby(K, [0, 1.22, -0.36], [0.46, 0.52, 0.5], (n, i) => s(i), { sides: 9, rows: 5, stuff: SKIN.STONE });
  blobby(K, [0, 1.54, 0.12], [0.42, 0.56, 0.38], (n, i) => s(i + 1), { sides: 9, rows: 5, stuff: SKIN.STONE });
  for (const x of [-1, 1]) { limb(K, [[x * 0.26, 1.5, 0.3], [x * 0.3, 1.1, 0.5], [x * 0.3, x === 1 ? 0.96 : 0.74, 0.58]], 0.13, s(0), { sides: 6, stuff: SKIN.STONE, capB: s(0) }); blobby(K, [x * 0.3, x === 1 ? 1 : 0.8, 0.64], [0.16, 0.1, 0.2], s(2), { sides: 7, rows: 3, stuff: SKIN.STONE }); blobby(K, [x * 0.42, 0.9, -0.3], [0.18, 0.28, 0.34], s(1), { sides: 7, rows: 4, stuff: SKIN.STONE }); }
  K.orb([0.3, 0.86, 0.68], 0.18, JADE[2], { rows: 6, sides: 9, stuff: SKIN.MARBLE });
  blobby(K, [0, 2.16, 0.3], [0.42, 0.4, 0.4], (n, i) => s(i), { sides: 9, rows: 5, stuff: SKIN.STONE });
  blobby(K, [0, 2.04, 0.66], [0.26, 0.2, 0.18], s(2), { sides: 8, rows: 4, stuff: SKIN.STONE });
  K.box(-0.2, 1.84, 0.62, 0.2, 1.94, 0.8, 0x3a3834, { stuff: SKIN.STONE });
  // The mane, in curls.
  for (let k = 0; k < 22; k++) { const a = k * 2.399; const y = 1.62 + (k / 22) * 0.92; const q = 0.4 + Math.sin((k / 22) * 3.1) * 0.12; const [x, z] = [Math.cos(a) * q, 0.14 + Math.sin(a) * q * 0.8]; if (z > 0.42 && y > 1.8) continue; K.orb([x, y, z], 0.12, s(k), { rows: 4, sides: 6, stuff: SKIN.STONE }); }
  for (const x of [-1, 1]) { K.orb([x * 0.18, 2.24, 0.66], 0.06, 0x34322e, { rows: 3, sides: 6, stuff: SKIN.STONE }); K.bar([x * 0.06, 2.34, 0.66], [x * 0.3, 2.38, 0.56], 0.1, 0.06, s(1), { stuff: SKIN.STONE }); }
  limb(K, [[0, 1.1, -0.84], [0, 1.6, -1], [0.1, 2, -0.8]], (t) => 0.13 * (1.2 - t * 0.6), s(2), { sides: 6, stuff: SKIN.STONE });
  return pieces(K);
}
/** A three-legged burner of green bronze, smoke going up out of it. */
export function buildBurner(seed = 1) {
  const [K, G] = trio(seed * 29 + 1);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; limb(K, [[Math.cos(a) * 0.34, 0.66, Math.sin(a) * 0.34], [Math.cos(a) * 0.54, 0.4, Math.sin(a) * 0.54], [Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46]], (t) => 0.1 * (1.15 - t * 0.5), BRONZE, { sides: 6, stuff: SKIN.BRASS }); }
  K.turn([0, 0, 0], 'y', [[0.14, 0.46], [0.48, 0.58, BRONZE, SKIN.BRASS], [0.6, 0.84, BRONZE_HI, SKIN.BRASS], [0.54, 1.04, BRONZE, SKIN.BRASS], [0.64, 1.1, GOLD, SKIN.BRASS], [0.64, 1.18, GOLD_LO, SKIN.BRASS], [0.5, 1.18, 0x2a2622, SKIN.DARK], [0.02, 1.08, 0x3a2e28, SKIN.DARK]], { sides: 14 });
  for (const s of [-1, 1]) limb(K, [[s * 0.56, 1.1, 0], [s * 0.78, 1.3, 0], [s * 0.72, 1.52, 0], [s * 0.58, 1.48, 0]], 0.055, BRONZE, { sides: 5, stuff: SKIN.BRASS });
  for (let k = 0; k < 5; k++) { const a = k * 1.3; const [x, z] = [Math.cos(a) * 0.2, Math.sin(a) * 0.2]; K.rod([x, 1.08, z], [x * 1.1, 1.66 + r1(seed, k) * 0.2, z * 1.1], 0.016, 0x7a4038, { sides: 4, stuff: SKIN.WOOD }); G.orb([x * 1.1, 1.68 + r1(seed, k) * 0.2, z * 1.1], 0.03, 0xff7030, { rows: 3, sides: 4 }); }
  return pieces(K, G);
}
/** Rock, set on its end by somebody who walked round it for a year first; moss about it. */
export function buildGardenRock(seed = 1, r = 1.9) {
  const [K] = trio(seed * 31 + 1);
  for (const [x, z, k, h] of [[0, 0, 1, 1.5], [0.95, 0.5, 0.5, 0.8], [-0.9, 0.6, 0.42, 0.6]]) blobby(K, [x * r * 0.6, h * r * 0.34, z * r * 0.6], [r * 0.6 * k, h * r * 0.56, r * 0.5 * k], (n, i, j) => (n[1] > 0.62 ? MOSS[(i + j) % 3] : mix(STONE_LO, STONE[2], noise3(i * 0.6, j * 0.8, seed, 61))), { sides: 10, rows: 7, smooth: 0.3, stuff: SKIN.STONE, bump: (d) => 0.8 + noise3(d[0] * 2.4 + seed, d[1] * 1.2, d[2] * 2.4, 62) * 0.46 });
  for (let k = 0; k < 9; k++) { const a = k * 0.7; blobby(K, [Math.cos(a) * r * 0.82, 0.03, Math.sin(a) * r * 0.74], [0.3, 0.13, 0.26], MOSS[k % 3], { sides: 7, rows: 3, stuff: SKIN.LEAF }); }
  return pieces(K);
}
/** An old peach tree held up on props, in flower and in fruit at once: nobody has told it that is not allowed. */
export function buildPeachTree(seed = 1, h = 4.2) {
  const [K, G] = trio(seed * 37 + 1);
  const bark = [0x5a4438, 0x4c382e, 0x685042];
  const lean = r1(seed, 1) * TAU;
  const trunk = along((t) => [Math.cos(lean) * Math.sin(t * 2.6) * 0.5, t * h * 0.56, Math.sin(lean) * Math.sin(t * 2.6) * 0.5], 9);
  limb(K, trunk, (t, q) => 0.46 * (1.16 - t * 0.56) * (1 + Math.sin(q * 3 + t * 6) * 0.13) + Math.max(0, 0.12 - t) * 1.8, (t, q, n, k, j) => bark[(k + j) % 3], { sides: 9, stuff: SKIN.ROUGH });
  for (let b = 0; b < 6; b++) {
    const a = lean + b * 1.05 + r1(seed, b, 2);
    const from = trunk[5 + (b % 4)];
    const far = 1.5 + r1(seed, b, 3) * 0.9;
    const pts = along((t) => [from[0] + Math.cos(a + Math.sin(t * 3) * 0.3) * far * t, from[1] + Math.sin(t * 2.2) * h * 0.25 + t * 0.16, from[2] + Math.sin(a + Math.sin(t * 3) * 0.3) * far * t], 6);
    limb(K, pts, (t) => 0.19 * (1.1 - t * 0.85), bark[b % 3], { sides: 6, stuff: SKIN.ROUGH });
    for (let c = 0; c < 4; c++) { const p = pts[3 + (c % 4)]; const s = 0.6 + r1(seed, b, c + 4) * 0.42; const at = go(p, [Math.cos(c * 2.1) * 0.34, 0.16 + r1(seed, c, b) * 0.34, Math.sin(c * 2.1) * 0.34], 1); blobby(K, at, [s, s * 0.52, s], (n, i, j) => (n[1] < -0.3 ? 0x6e4a54 : pick(BLOOM, i, j + b * 5, seed + c)), { sides: 8, rows: 5, smooth: 0.5, stuff: SKIN.LEAF, bump: (d) => 0.8 + noise3(d[0] * 3 + b, d[1] * 3, d[2] * 3 + c, 64) * 0.5 }); if (c % 2) { const q = go(at, [Math.cos(c + b) * s * 0.6, -s * 0.56, Math.sin(c + b) * s * 0.6], 1); K.orb(q, [0.15, 0.16, 0.15], PEACH[(b + c) % 3], { rows: 5, sides: 7, stuff: SKIN.LEAF }); if (b % 3 === 0) G.orb(go(q, UP, 0.02), 0.07, 0xffb070, { rows: 3, sides: 5 }); } }
  }
  stonesRound(K, 0.95, 9, 0.22, MOSS, seed, { stuff: SKIN.LEAF });
  return pieces(K, G);
}
/** A little pine, a hundred years old, in a dish on a stand. */
export function buildBonsai(seed = 1) {
  const [K] = trio(seed * 41 + 1);
  for (const [x, z] of [[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]]) K.bar([x, 0, z], [x * 0.94, 0.72, z * 0.94], 0.08, 0.08, LACQUER_LO, { stuff: SKIN.WOOD });
  block(K, -0.54, 0.72, -0.34, 0.54, 0.8, 0.34, LACQUER[1], { stuff: SKIN.WOOD });
  loft(K, [rect(0.66, 0.4, 0.8, 0.05), rect(0.86, 0.54, 1, 0.06)], SILK.blue, { stuff: SKIN.CLAY });
  blobby(K, [0, 1, 0], [0.36, 0.09, 0.2], MOSS[0], { sides: 9, rows: 3, stuff: SKIN.LEAF });
  const pts = [[-0.08, 1, 0], [0.16, 1.22, 0.04], [-0.06, 1.44, 0], [0.16, 1.66, -0.04], [0.1, 1.86, 0]];
  limb(K, pts, (t) => 0.09 * (1.15 - t * 0.7), WOOD[1], { sides: 6, stuff: SKIN.ROUGH });
  for (const [x, y, z, s] of [[0.42, 1.34, 0.08, 0.28], [-0.36, 1.5, 0, 0.3], [0.4, 1.72, -0.06, 0.24], [0.06, 1.96, 0, 0.3]]) { K.line([pts[2], [x * 0.6, y - 0.1, z], [x, y - 0.03, z]], 0.03, WOOD[1], { sides: 4, stuff: SKIN.ROUGH }); blobby(K, [x, y, z], [s, s * 0.38, s * 0.84], (n, i) => (n[1] > 0 ? [0x4a6a3e, 0x3e5c36, 0x587a48][i % 3] : 0x2c4028), { sides: 9, rows: 4, stuff: SKIN.LEAF, smooth: 0.4 }); }
  return pieces(K);
}
/** A folding screen of four leaves, painted in ink on gold paper: hills, a river, and a boat with nobody in it. */
export function buildScreen(seed = 1, tone = null) {
  const [K] = trio(seed * 43 + 1);
  const ground = tone ?? [0x9a8048, 0x88948a, 0xa09a88][seed % 3];
  const ink = 0x2e3434;
  for (let p = 0; p < 4; p++) K.in([(p - 1.5) * 0.82, 0, p % 2 ? 0.14 : -0.14], (p % 2 ? 1 : -1) * 0.34, () => {
    const [w, h] = [0.44, 2.2];
    K.box(-w, 0.12, -0.02, w, h, 0.02, ground, { stuff: SKIN.CLOTH });
    for (const s of [-1, 1]) K.bar([s * w, 0, 0], [s * w, h + 0.06, 0], 0.07, 0.07, BLACK, { stuff: SKIN.WOOD });
    for (const y of [0.14, 0.5, h]) K.bar([-w, y, 0], [w, y, 0], 0.07, 0.07, BLACK, { stuff: SKIN.WOOD });
    K.box(-w, 0.17, -0.03, w, 0.47, 0.03, LACQUER[1], { stuff: SKIN.WOOD });
    for (const y of [0.5, h]) for (const s of [-1, 1]) K.box(s * w - 0.05, y - 0.05, -0.05, s * w + 0.05, y + 0.05, 0.05, GOLD, { stuff: SKIN.BRASS });
    for (const z of [0.026, -0.026]) {
      const hill = (b, a, f, c) => { const P = [[-w + 0.04, b]]; for (let k = 0; k <= 8; k++) { const x = -w + 0.04 + ((w * 2 - 0.08) * k) / 8; P.push([x, b + a * (0.35 + 0.65 * noise3((x + p * 0.82) * f, seed, 3, 71))]); } P.push([w - 0.04, b]); for (let k = 1; k < P.length - 2; k++) K.face([[P[k][0], b, z], [P[k + 1][0], b, z], [P[k + 1][0], P[k + 1][1], z], [P[k][0], P[k][1], z]], [0, 0, Math.sign(z)], c, { stuff: SKIN.CLOTH }); };
      hill(1.2, 0.8, 2.6, mix(ground, ink, 0.3)); hill(0.9, 0.62, 3.4, mix(ground, ink, 0.55)); hill(0.56, 0.2, 5, mix(ground, ink, 0.78));
      if (p === 2) { K.face([[-0.2, 0.84, z * 1.3], [0.2, 0.84, z * 1.3], [0.1, 0.78, z * 1.3], [-0.12, 0.78, z * 1.3]], [0, 0, Math.sign(z)], ink, { stuff: SKIN.CLOTH }); }
      if (p === seed % 4) K.face(Array.from({ length: 10 }, (_, k) => [Math.cos((k / 10) * TAU) * 0.15, 1.9 + Math.sin((k / 10) * TAU) * 0.15, z * 1.2]), [0, 0, Math.sign(z)], LACQUER[2], { stuff: SKIN.CLOTH });
    }
  });
  return pieces(K);
}
/** A long silk banner on a lacquer pole: its colour, a gold border, and the mark of a mountain over water. */
export function buildCourtBanner(seed = 1, tone = SILK.red) {
  const [K] = trio(seed * 47 + 1);
  block(K, -0.36, 0, -0.36, 0.36, 0.26, 0.36, STONE[0], { b: 0.05 });
  K.rod([0, 0.2, 0], [0, 5, 0], [0.075, 0.055], LACQUER[0], { sides: 7, stuff: SKIN.WOOD });
  loft(K, [ngon(4, 0.11, 5), ngon(4, 0.17, 5.16), ngon(4, 0.02, 5.6)], GOLD_HI, { stuff: SKIN.BRASS });
  K.rod([-0.14, 4.74, 0.1], [1.16, 4.74, 0.1], 0.04, GOLD, { sides: 6, stuff: SKIN.BRASS });
  K.cloth(6, 16, (i, j) => { const [u, v] = [i / 6, j / 16]; return [u * 1.06, 4.7 - v * 3.5, 0.1 + Math.sin(v * 7 + u * 3 + seed) * 0.07 * v]; }, (i, j) => (i === 0 || i === 5 || j === 0 || j === 15 ? GOLD_LO : j > 3 && j < 8 && Math.abs(i - 2.5) < (j - 2) * 0.55 ? GOLD : j === 9 || j === 11 ? GOLD_LO : tone), { stuff: SKIN.CLOTH });
  for (let k = 0; k < 4; k++) K.line([[0.13 + k * 0.27, 1.2, 0.1], [0.13 + k * 0.27, 0.86, 0.13]], 0.03, GOLD_LO, { sides: 4 });
  return pieces(K);
}
/** A length of balustrade, a cloud cut through its panel, lotus buds on its posts. */
export function buildBalustrade(w = 2) {
  const [K] = trio(5003);
  for (const s of [-1, 1]) { block(K, s * w * 0.5 - 0.13, 0, -0.13, s * w * 0.5 + 0.13, 0.98, 0.13, STONE[2], { b: 0.03 }); loft(K, [ngon(8, 0.08, 0.98, { x: s * w * 0.5 }), ngon(8, 0.16, 1.1, { x: s * w * 0.5 }), ngon(8, 0.03, 1.32, { x: s * w * 0.5 })], STONE[0], { stuff: SKIN.MARBLE }); }
  block(K, -w * 0.5, 0.74, -0.08, w * 0.5, 0.86, 0.08, STONE[2], { b: 0.02 });
  block(K, -w * 0.5, 0, -0.1, w * 0.5, 0.16, 0.1, STONE[1], { b: 0.02 });
  K.box(-w * 0.5, 0.16, -0.035, w * 0.5, 0.5, 0.035, STONE[1], { stuff: SKIN.MARBLE });
  for (let k = 0; k < 3; k++) { const x = (k - 1) * w * 0.28; limb(K, along((t) => [x + Math.cos(t * 7) * 0.2 * (1 - t * 0.7), 0.5 + Math.sin(t * 7) * 0.16 * (1 - t * 0.7), 0], 12), 0.035, JADE_HI, { sides: 4, stuff: SKIN.MARBLE }); }
  return pieces(K);
}

/* ------------------------------------------------------------ one court and another ------------------------------------------------------------ */

/** A low table laid for nine: a kettle over a small fire, and the cups. */
export function buildTeaTable(seed = 1) {
  const [K, G] = trio(seed * 53 + 1);
  block(K, -1.15, 0.42, -0.6, 1.15, 0.54, 0.6, LACQUER[0], { stuff: SKIN.WOOD });
  for (const [x, z] of [[-1, -0.46], [1, -0.46], [-1, 0.46], [1, 0.46]]) limb(K, [[x, 0.44, z], [x * 1.08, 0.22, z * 1.1], [x * 0.98, 0, z]], 0.07, LACQUER_LO, { sides: 5, stuff: SKIN.WOOD });
  K.bar([-1.16, 0.5, 0.61], [1.16, 0.5, 0.61], 0.03, 0.03, GOLD, { stuff: SKIN.BRASS });
  both(K, G, [-0.25 + (seed % 3) * 0.24, 0.54, -0.1], seed, () => { K.turn([0, 0, 0], 'y', [[0.22, 0], [0.24, 0.1, 0x3a3636, SKIN.IRON], [0.18, 0.14, 0x2e2a2a, SKIN.IRON], [0.3, 0.26, 0x4a4444, SKIN.IRON], [0.26, 0.42, 0x3e3a3a, SKIN.IRON], [0.1, 0.5, 0x4a4444, SKIN.IRON], [0.05, 0.58, GOLD, SKIN.BRASS], [0.01, 0.62, GOLD, SKIN.BRASS]], { sides: 10 }); limb(K, [[0.26, 0.3, 0], [0.42, 0.38, 0], [0.46, 0.52, 0]], (t) => 0.06 - t * 0.03, 0x3e3a3a, { sides: 5, stuff: SKIN.IRON }); K.line([[-0.2, 0.42, 0], [-0.16, 0.76, 0], [0.16, 0.76, 0], [0.2, 0.42, 0]], 0.022, WOOD[1], { sides: 4 }); G.turn([0, 0.02, 0], 'y', [[0.225, 0.02], [0.235, 0.05, 0xff8a34, SKIN.BARE]], { sides: 10 }); });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; const [x, z] = [Math.cos(a) * 0.86, Math.sin(a) * 0.4]; K.turn([x, 0.54, z], 'y', [[0.05, 0], [0.085, 0.09, [SILK.white, SILK.blue, 0x7c9080][k % 3], SKIN.CLAY], [0.07, 0.085, 0x6a5a34, SKIN.CLAY], [0.01, 0.07, 0x74602e, SKIN.BARE]], { sides: 8 }); }
  for (const [x, z] of [[-0.8, 1.05], [0.1, 1.1], [0.9, 1.02], [-0.5, -1.05], [0.5, -1.08]]) loft(K, [rect(0.56, 0.56, 0, 0.1, x, z), rect(0.62, 0.62, 0.08, 0.1, x, z), rect(0.5, 0.5, 0.17, 0.1, x, z)], [SILK.red, SILK.green, SILK.plum][Math.abs(Math.round(x * 3)) % 3], { stuff: SKIN.CLOTH });
  return pieces(K, G);
}
/** Shelves of jars and pots, a ladder against them, all of it labelled. */
export function buildTeaShelves(seed = 1) {
  const [K, , W] = trio(seed * 59 + 1);
  const [w, h] = [1.5, 2.9];
  K.box(-w, 0, -0.34, w, h, -0.28, WOOD[1], { stuff: SKIN.WOOD });
  for (const x of [-w, -w / 3, w / 3, w]) K.bar([x, 0, 0], [x, h, 0], 0.09, 0.6, LACQUER[1], { stuff: SKIN.WOOD });
  for (let r = 0; r <= 4; r++) { const y = 0.14 + r * 0.66; K.box(-w, y, -0.3, w, y + 0.06, 0.3, LACQUER[0], { stuff: SKIN.WOOD }); if (r < 4) for (let k = 0; k < 9; k++) { const x = -w + 0.22 + k * 0.325; const q = r1(seed, r, k); if (q < 0.12) continue; const c = [SILK.blue, 0x7c9080, 0x6a4a34, 0x948a74, SILK.green, 0x8a5a3a][Math.floor(q * 48) % 6]; const s = 0.1 + r1(seed, k, r) * 0.045; K.turn([x, y + 0.06, 0], 'y', [[s * 0.7, 0], [s * 1.15, s * 1.4, c, SKIN.CLAY], [s * 0.9, s * 2.8, c, SKIN.CLAY], [s * 0.5, s * 3.1, shade(c, 0.7), SKIN.CLAY], [s * 0.6, s * 3.4, WOOD[2], SKIN.WOOD], [0.01, s * 3.6, WOOD[2], SKIN.WOOD]], { sides: 8 }); if (q > 0.5) K.box(x - 0.05, y + 0.06 + s, s * 1.05, x + 0.05, y + 0.06 + s * 2.2, s * 1.12 + 0.01, PAPER[0], { stuff: SKIN.PLASTER }); } }
  roof(K, w * 2 + 0.6, 1.1, h, 0.5, { up: 0.18 });
  W.box(-0.16, h - 0.1, 0.32, 0.16, h + 0.02, 0.36, WARM, { stuff: SKIN.BARE });
  return pieces(K, null, W);
}
/** Fans of white feathers as tall as a door, on gilt staves. */
export function buildFeatherFan(seed = 1) {
  const [K, G] = trio(seed * 61 + 1);
  K.turn([0, 0, 0], 'y', [[0.4, 0], [0.36, 0.14, LACQUER_LO, SKIN.WOOD], [0.12, 0.26, GOLD, SKIN.BRASS]], { sides: 8 });
  K.rod([0, 0.2, 0], [0, 1.9, 0], 0.055, GOLD_LO, { sides: 7, stuff: SKIN.BRASS });
  K.turn([0, 1.9, 0], 'y', [[0.07, 0], [0.2, 0.1, GOLD, SKIN.BRASS], [0.1, 0.24, GOLD_HI, SKIN.BRASS]], { sides: 8 });
  for (let k = 0; k < 11; k++) { const a = (k / 10 - 0.5) * 2.5; const L = 1.65 - Math.abs(a) * 0.28; K.in([0, 2, (k % 2) * 0.03 - 0.015], { roll: -a }, () => { shell(K, 6, 2, (i, j) => { const t = i / 6; return [(j / 2 - 0.5) * 0.36 * Math.sin(Math.min(1, t * 1.3 + 0.16) * Math.PI * 0.72), 0.16 + t * L, Math.sin(t * 1.5) * 0.05]; }, (i) => (i > 4 ? 0x3a3c44 : i % 2 ? 0xa8a498 : SILK.white), { smooth: 0.5, stuff: SKIN.CLOTH }); shell(K, 6, 2, (i, j) => { const t = i / 6; return [(j / 2 - 0.5) * 0.36 * Math.sin(Math.min(1, t * 1.3 + 0.16) * Math.PI * 0.72), 0.16 + t * L, Math.sin(t * 1.5) * 0.05 - 0.012]; }, (i) => (i > 4 ? 0x3a3c44 : SILK.white), { side: -1, smooth: 0.5, stuff: SKIN.CLOTH }); }); }
  G.orb([0, 2.1, 0.12], 0.07, JADE_HI, { rows: 4, sides: 7 });
  return pieces(K, G);
}
/** A crane of bronze, on one leg, looking at what it is about to do. */
export function buildBronzeCrane(seed = 1) {
  const [K] = trio(seed * 67 + 1);
  const s = seed % 2 ? 1 : -1;
  blobby(K, [0, 0.16, 0], [0.5, 0.2, 0.44], (n, i) => STONE[i % 3], { sides: 9, rows: 4, stuff: SKIN.STONE });
  K.rod([0, 0.3, 0], [0.02, 1.34, 0], 0.035, BRONZE_HI, { sides: 5, stuff: SKIN.BRASS });
  K.line([[0, 1.34, 0.02], [0.1, 1.02, 0.2], [0.02, 1, -0.06]], 0.03, BRONZE_HI, { sides: 5, stuff: SKIN.BRASS });
  blobby(K, [0, 1.56, -0.06], [0.24, 0.26, 0.5], (n, i) => (i % 2 ? BRONZE : shade(BRONZE, 0.86)), { sides: 9, rows: 6, stuff: SKIN.BRASS, spin: 0.3 });
  for (const x of [-1, 1]) for (let k = 0; k < 5; k++) K.in([x * 0.2, 1.68 - k * 0.05, 0.16 - k * 0.1], { yaw: x * 0.1, pitch: -2.0 + k * 0.1, roll: x * 0.1 }, () => K.face([[-0.06, 0, 0], [0.06, 0, 0], [0.05, 0.62, 0], [0, 0.76, 0], [-0.05, 0.62, 0]], [0, 0, 1], k % 2 ? BRONZE : BRONZE_HI, { stuff: SKIN.BRASS }));
  limb(K, [[0, 1.68, 0.3], [0, 2, 0.5], [0.06 * s, 2.3, 0.38], [0.1 * s, 2.56, 0.44], [0.12 * s, 2.6, 0.6]], (t) => 0.1 * (1.2 - t * 0.75), BRONZE, { sides: 7, stuff: SKIN.BRASS });
  limb(K, [[0.12 * s, 2.6, 0.56], [0.14 * s, 2.58, 0.72], [0.18 * s, 2.5, 1.04]], (t) => 0.07 * (1.05 - t), BRONZE_HI, { sides: 6, stuff: SKIN.BRASS });
  K.orb([0.12 * s, 2.68, 0.58], [0.06, 0.03, 0.08], LACQUER[2], { rows: 3, sides: 6, stuff: SKIN.BRASS });
  return pieces(K);
}
/** The frame that the great bell hung in, the bell on the ground beside it with a piece out of its lip. Or a smaller one, still hung. */
export function buildBellFrame(seed = 1) {
  const [K, G] = trio(seed * 71 + 1);
  for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) { block(K, x * 1.25 - 0.22, 0, z - 0.22, x * 1.25 + 0.22, 0.3, z + 0.22, STONE[0], { b: 0.04 }); K.bar([x * 1.25, 0.26, z], [x * 1.06, 3.1, z * 0.8], 0.19, 0.19, LACQUER[0], { stuff: SKIN.WOOD }); }
  for (const y of [1, 3]) for (const z of [-0.45, 0.45]) K.bar([-1.5, y, z], [1.5, y, z], 0.13, 0.16, LACQUER_LO, { stuff: SKIN.WOOD, skip: '' });
  K.bar([0, 3.06, -0.7], [0, 3.06, 0.7], 0.2, 0.22, LACQUER[1], { stuff: SKIN.WOOD });
  roof(K, 3.5, 2.1, 3.2, 0.85);
  K.turn([0, 1.14, 0], 'y', [[0.56, 0], [0.62, 0.06, GOLD_LO, SKIN.BRASS], [0.56, 0.3, BRONZE, SKIN.BRASS], [0.52, 1, BRONZE_HI, SKIN.BRASS], [0.46, 1.36, BRONZE, SKIN.BRASS], [0.3, 1.54, BRONZE, SKIN.BRASS], [0.08, 1.58, GOLD, SKIN.BRASS], [0.06, 1.84, GOLD, SKIN.BRASS]], { sides: 16 });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.orb([Math.cos(a) * (0.53 - r * 0.02), 2 + r * 0.14, Math.sin(a) * (0.53 - r * 0.02)], 0.035, GOLD, { rows: 3, sides: 5, stuff: SKIN.BRASS }); }
  K.rod([-0.3, 1.72, 1.1], [0.3, 1.72, 1.1], 0.09, WOOD[2], { sides: 8, stuff: SKIN.ROUGH });
  for (const x of [-0.22, 0.22]) K.line([[x, 1.78, 1.1], [x, 3, 0.5]], 0.018, 0x94825c, { sides: 3 });
  G.turn([0, 1.5, 0], 'y', [[0.565, 0], [0.57, 0.03, JADE_HI, SKIN.BARE]], { sides: 16 });
  return pieces(K, G);
}
/** A drum as high as a hunter on its stand, the skin of it worn pale in the middle. */
export function buildWarDrum(seed = 1) {
  const [K] = trio(seed * 73 + 1);
  for (const x of [-1, 1]) { K.bar([x * 0.94, 0, 0.5], [x * 0.94, 1.5, 0], 0.15, 0.15, LACQUER_LO, { stuff: SKIN.WOOD }); K.bar([x * 0.94, 0, -0.5], [x * 0.94, 1.5, 0], 0.15, 0.15, LACQUER_LO, { stuff: SKIN.WOOD }); K.bar([x * 0.94, 0.1, -0.7], [x * 0.94, 0.1, 0.7], 0.17, 0.16, LACQUER[1], { stuff: SKIN.WOOD }); }
  K.turn([0, 1.56, -0.6], 'z', [[0.76, 0], [0.9, 0.3, LACQUER[0], SKIN.WOOD], [0.93, 0.6, LACQUER[2], SKIN.WOOD], [0.9, 0.9, LACQUER[0], SKIN.WOOD], [0.76, 1.2, LACQUER[0], SKIN.WOOD]], { sides: 18, staves: true });
  for (const s of [-1, 1]) { K.disc([0, 1.56, s * 0.605], [0, 0, s], 0.76, PAPER[0], { sides: 18, stuff: SKIN.LEATHER }); K.disc([0, 1.56, s * 0.612], [0, 0, s], 0.34, 0xd0c29c, { sides: 14, stuff: SKIN.LEATHER }); for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; K.orb([Math.cos(a) * 0.78, 1.56 + Math.sin(a) * 0.78, s * 0.54], 0.035, GOLD, { rows: 3, sides: 5, stuff: SKIN.BRASS }); } }
  for (const s of [-1, 1]) K.rod([s * 0.5, 0.5, 0.74], [s * 0.1, 1.06, 0.9], 0.05, WOOD[2], { sides: 6, stuff: SKIN.WOOD });
  return pieces(K);
}
/** Halberds in a rack, one place empty. */
export function buildHalberdRack(seed = 1) {
  const [K] = trio(seed * 79 + 1);
  for (const x of [-1, 1]) { K.bar([x * 1.1, 0, 0.3], [x * 1.1, 1.6, -0.1], 0.13, 0.13, LACQUER[0], { stuff: SKIN.WOOD }); K.bar([x * 1.1, 0, -0.44], [x * 1.1, 1.6, -0.1], 0.13, 0.13, LACQUER[0], { stuff: SKIN.WOOD }); }
  for (const [y, z] of [[0.3, 0.12], [1.5, -0.06]]) K.bar([-1.3, y, z], [1.3, y, z], 0.12, 0.12, LACQUER_LO, { stuff: SKIN.WOOD });
  for (let k = 0; k < 6; k++) { if (k === seed % 6) continue; const x = -0.9 + k * 0.36; const top = [x, 2.7, -0.2]; K.rod([x, 0.02, 0.22], top, 0.028, WOOD[2], { sides: 5, stuff: SKIN.WOOD }); K.in(top, { pitch: -0.14 }, () => { K.face([[-0.03, 0, 0.008], [0.03, 0, 0.008], [0.02, 0.44, 0.008], [0, 0.56, 0.008], [-0.02, 0.44, 0.008]], [0, 0, 1], 0x9aa0a4, { stuff: SKIN.IRON }); K.face([[0.03, 0.02, 0.008], [0.24, 0.1, 0.008], [0.28, 0.3, 0.008], [0.2, 0.34, 0.008], [0.03, 0.2, 0.008]], [0, 0, 1], 0x7e868c, { stuff: SKIN.IRON }); K.face([[-0.03, 0, -0.008], [0.24, 0.1, -0.008], [0.28, 0.3, -0.008], [0, 0.56, -0.008]], [0, 0, -1], 0x6c747a, { stuff: SKIN.IRON }); K.line([[0, -0.02, 0], [0.05, -0.2, 0.06]], 0.05, SILK.red, { sides: 5 }); }); }
  return pieces(K);
}
/** A round gate of grey stone: the moon, and what can be seen through it. */
export function buildMoonGate() {
  const [K, G] = trio(5101);
  const n = 26;
  for (let k = 0; k < n; k++) { const [a, b] = [(k / n) * TAU, ((k + 0.94) / n) * TAU]; const P = (q, r, z) => [Math.cos(q) * r, 2.1 + Math.sin(q) * r, z]; if (Math.sin((a + b) / 2) < -0.93) continue; K.next(); K.of(SKIN.STONE); K.hexa([P(a, 1.9, 0.26), P(b, 1.9, 0.26), P(b, 2.4, 0.26), P(a, 2.4, 0.26), P(a, 1.9, -0.26), P(b, 1.9, -0.26), P(b, 2.4, -0.26), P(a, 2.4, -0.26)], pick(STONE, k, 2, 9), { stuff: SKIN.STONE }); }
  for (const s of [-1, 1]) { block(K, s > 0 ? 1.7 : -2.9, 0, -0.3, s > 0 ? 2.9 : -1.7, 0.9, 0.3, STONE[1], { b: 0.05 }); block(K, s * 2.66 - 0.24, 0.9, -0.24, s * 2.66 + 0.24, 3.4, 0.24, PAPER[0], { b: 0.03 }); loft(K, [rect(0.7, 0.8, 3.4, 0.04, s * 2.66), rect(0.1, 0.2, 3.8, 0.02, s * 2.66)], TILE[0], { stuff: SKIN.CLAY }); for (let k = 0; k < 4; k++) blobby(K, [s * (2 + k * 0.26), 0.94, 0.1], [0.24, 0.1, 0.22], MOSS[k % 3], { sides: 6, rows: 3, stuff: SKIN.LEAF }); }
  const ring = Array.from({ length: 23 }, (_, k) => { const a = -0.96 + (k / 22) * (Math.PI + 1.92); return [Math.cos(a) * 1.88, 2.1 + Math.sin(a) * 1.88, 0]; });
  limb(G, ring, 0.035, 0xd8ecff, { sides: 4, stuff: SKIN.BARE });
  return pieces(K, G);
}
/** Lotus on the water: pads, and a flower open and a flower shut. */
export function buildLotus(seed = 1) {
  const [K, G] = trio(seed * 83 + 1);
  for (let k = 0; k < 6; k++) { const a = k * 2.399 + seed; const d = 0.3 + Math.sqrt(k / 6) * 1.1; const r = 0.34 + r1(seed, k) * 0.28; const c = [Math.cos(a) * d, 0.02 + k * 0.006, Math.sin(a) * d]; const P = Array.from({ length: 12 }, (_, i) => { const q = a + 0.22 + (i / 11) * (TAU - 0.44); return [c[0] + Math.cos(q) * r, c[1] + 0.03, c[2] + Math.sin(q) * r]; }); for (let i = 0; i < 11; i++) K.face([c, P[i], P[i + 1]], UP, i % 2 ? 0x46704a : 0x3c6442, { stuff: SKIN.LEAF }); }
  for (let f = 0; f < 2; f++) { const a = seed * 1.3 + f * 2.6; const c = [Math.cos(a) * 0.5, 0.1 + f * 0.16, Math.sin(a) * 0.5]; K.rod([c[0], 0, c[2]], c, 0.03, 0x4a6e48, { sides: 4, stuff: SKIN.LEAF }); const open = f ? 0.35 : 0.95; for (let j = 0; j < 2; j++) for (let k = 0; k < 7; k++) { const q = ((k + j * 0.5) / 7) * TAU; K.in(c, { yaw: q, pitch: open * (1 - j * 0.4) }, () => K.face([[0, 0, 0], [0.1, 0.17, 0.02], [0, 0.4 - j * 0.07, 0], [-0.1, 0.17, 0.02]], [0, 0.2, 1], j ? 0xc09aa4 : 0xa8788a, { stuff: SKIN.LEAF })); } if (!f) G.orb(go(c, UP, 0.1), [0.08, 0.06, 0.08], 0xffd070, { rows: 3, sides: 7 }); }
  return pieces(K, G);
}
/** One of the Empress's people, a metre long, just under the top of the water. */
export function buildKoi(seed = 1) {
  const [K] = trio(seed * 89 + 1);
  const P = [[0xb0aca0, 0xa8482c], [0xa86a34, 0x3a3434], [0xb8b2a4, 0x9a3a2a]][seed % 3];
  limb(K, along((t) => [0, 0, 0.5 - t * 1.05], 8), (t, q) => 0.15 * Math.sin(Math.min(1, t * 2.6 + 0.3) * 1.57) * (1 - t * 0.86) * (1 + Math.cos(q) ** 2 * 0.25), (t, q, n, k, j) => (r1(seed, k, j) > 0.6 ? P[1] : P[0]), { sides: 8, stuff: SKIN.MARBLE });
  for (const s of [-1, 1]) { K.face([[0, 0, -0.5], [s * 0.2, 0.02, -0.84], [s * 0.05, 0.02, -0.72]], UP, P[1], { stuff: SKIN.CLOTH }); K.face([[s * 0.1, 0, 0.22], [s * 0.34, 0.02, 0.06], [s * 0.12, 0, 0.02]], UP, P[0], { stuff: SKIN.CLOTH }); }
  return pieces(K);
}
/** Petals lying where they came down, and a peach gone soft. */
export function buildPetals(seed = 1) {
  const [K] = trio(seed * 97 + 1);
  for (let k = 0; k < 14; k++) { const a = k * 2.4; const d = r1(seed, k) * 0.8; const s = 0.05 + r1(seed, k, 1) * 0.04; const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]; K.face([[x - s, 0.012, z], [x, 0.012, z - s * 1.5], [x + s, 0.02, z], [x, 0.012, z + s]], UP, BLOOM[k % 3], { stuff: SKIN.LEAF }); }
  if (seed % 2) K.orb([0.3, 0.1, 0.1], [0.13, 0.12, 0.13], PEACH[seed % 3], { rows: 5, sides: 7, stuff: SKIN.LEAF });
  return pieces(K);
}
/** Broken tile, a dropped scroll, a cup on its side. */
export function buildCourtLitter(seed = 1) {
  const [K] = trio(seed * 101 + 1);
  for (let k = 0; k < 4; k++) { const a = k * 1.9 + seed; K.in([Math.cos(a) * 0.4, 0.03, Math.sin(a) * 0.4], { yaw: a * 2, pitch: 0.1 }, () => K.turn([0, 0, -0.12], 'z', [[0.09, 0], [0.09, 0.24, TILE[k % 3], SKIN.CLAY]], { sides: 6, from: 0, to: 0.5 })); }
  if (seed % 2) { K.in([0.1, 0.05, 0], seed, () => { K.rod([-0.28, 0, 0], [0.28, 0, 0], 0.05, PAPER[0], { sides: 7, stuff: SKIN.PLASTER }); K.box(-0.24, -0.04, 0.02, 0.24, -0.03, 0.42, PAPER[1], { stuff: SKIN.PLASTER }); for (const s of [-1, 1]) K.orb([s * 0.31, 0, 0], 0.05, LACQUER[0], { rows: 3, sides: 6, stuff: SKIN.WOOD }); }); }
  return pieces(K);
}
/** The seat over the clouds, as wide as a cottage: seven steps, two stone rivers, a back like the sun going down, and nobody's name on it. */
export function buildCloudThrone() {
  const [K, G] = trio(5201);
  for (let k = 0; k < 5; k++) { const [w, d] = [13 - k * 1.5, 7.2 - k * 0.9]; block(K, -w / 2, k * 0.3, -d / 2 - 0.6, w / 2, (k + 1) * 0.3, d / 2 - 0.3, k % 2 ? STONE[2] : STONE[0], { b: 0.05, stuff: SKIN.MARBLE }); K.bar([-w / 2, (k + 1) * 0.3 - 0.05, d / 2 - 0.28], [w / 2, (k + 1) * 0.3 - 0.05, d / 2 - 0.28], 0.05, 0.06, k % 2 ? JADE_HI : GOLD, { stuff: SKIN.MARBLE }); }
  // The seat.
  block(K, -1.9, 1.5, -1.5, 1.9, 2.3, 0.5, LACQUER[0], { stuff: SKIN.WOOD });
  block(K, -2.05, 2.3, -1.6, 2.05, 2.46, 0.62, GOLD, { stuff: SKIN.BRASS });
  loft(K, [rect(3.5, 1.8, 2.46, 0.2, 0, -0.5), rect(3.6, 1.9, 2.62, 0.3, 0, -0.5), rect(3.2, 1.5, 2.76, 0.3, 0, -0.5)], SILK.green, { stuff: SKIN.CLOTH });
  for (const s of [-1, 1]) { limb(K, [[s * 2, 2.4, 0.5], [s * 2.2, 3, 0.3], [s * 2.1, 3.4, -0.6], [s * 2, 3.5, -1.4]], 0.15, GOLD, { sides: 7, stuff: SKIN.BRASS }); K.orb([s * 2.06, 2.62, 0.64], 0.25, JADE[2], { rows: 6, sides: 9, stuff: SKIN.MARBLE }); }
  // The back: a great disc, rays and cloud.
  const c = [0, 4.9, -1.75];
  K.disc([c[0], c[1], c[2] + 0.03], [0, 0, 1], 2.6, LACQUER[1], { sides: 32, stuff: SKIN.WOOD }); K.disc([c[0], c[1], c[2] - 0.16], [0, 0, -1], 2.6, LACQUER_LO, { sides: 32, stuff: SKIN.WOOD });
  const ring = (r, z = 0) => Array.from({ length: 33 }, (_, k) => [c[0] + Math.cos((k / 32) * TAU) * r, c[1] + Math.sin((k / 32) * TAU) * r, c[2] + z]);
  limb(K, ring(2.62), 0.17, GOLD, { sides: 7, stuff: SKIN.BRASS }); limb(K, ring(1.7, 0.08), 0.06, GOLD_HI, { sides: 5, stuff: SKIN.BRASS });
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; const [r0, rr] = [1.78, k % 2 ? 2.2 : 2.46]; const s = 0.07; const P = (q, r) => [c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r, c[2] + 0.07]; (k % 2 ? K : G).face([P(a - s, r0), P(a + s, r0), P(a, rr)], [0, 0, 1], k % 2 ? GOLD_HI : WARM, { stuff: k % 2 ? SKIN.BRASS : SKIN.BARE }); }
  // A river of jade, in at one side of the sun and out at the other.
  for (let b = 0; b < 3; b++) limb(K, along((t) => [(t - 0.5) * 3.2, c[1] - 0.3 + b * 0.34 + Math.sin(t * 7 + b) * 0.3, c[2] + 0.12], 18), (t) => 0.13 * Math.sin(t * Math.PI) + 0.02, JADE[b], { sides: 6, stuff: SKIN.MARBLE });
  // Two river-dragons, up either side, that look in over it.
  for (const s of [-1, 1]) {
    const pts = along((t) => [s * (3.6 - Math.sin(t * 3.4) * 0.7 + Math.sin(t * 11) * 0.3), 1.1 + t * 6.6, -1.5 + Math.cos(t * 9) * 0.5 + t * 0.8], 30);
    limb(K, pts, (t) => 0.42 * Math.sin(Math.min(1, t * 2.4 + 0.2) * 1.57) * (1 - t * 0.35), (t, q, n, k, j) => (j === 0 ? GOLD : pick(JADE, k, j, 7)), { sides: 9, stuff: SKIN.MARBLE });
    both(K, G, pts[30], { yaw: -s * 0.7, pitch: 0.34, size: 2.1 }, () => { blobby(K, [0, 0.05, 0.1], [0.24, 0.2, 0.36], JADE[2], { sides: 9, rows: 5, stuff: SKIN.MARBLE }); blobby(K, [0, 0.02, 0.46], [0.15, 0.1, 0.24], JADE[0], { sides: 8, rows: 4, stuff: SKIN.MARBLE }); blobby(K, [0, -0.12, 0.4], [0.12, 0.05, 0.22], JADE[1], { sides: 7, rows: 3, stuff: SKIN.MARBLE }); for (const e of [-1, 1]) { limb(K, [[e * 0.1, 0.18, 0], [e * 0.24, 0.44, -0.2], [e * 0.18, 0.6, -0.5]], (t) => 0.05 * (1.15 - t), GOLD, { sides: 5, stuff: SKIN.BRASS }); G.orb([e * 0.17, 0.14, 0.28], 0.05, WARM_HI, { rows: 4, sides: 6 }); K.line([[e * 0.08, 0.02, 0.66], [e * 0.4, -0.08, 0.84], [e * 0.6, 0.14, 0.6]], 0.02, GOLD_HI, { sides: 3 }); } for (let k = 0; k < 6; k++) limb(K, [[Math.cos(k) * 0.16, Math.sin(k) * 0.16, -0.1], [Math.cos(k) * 0.3, Math.sin(k) * 0.3 + 0.04, -0.44]], (t) => 0.07 * (1.1 - t), GOLD_LO, { sides: 4, stuff: SKIN.BRASS }); });
  }
  return pieces(K, G);
}
/** The posts and the two roofs of a ward's gate, `w` the half width of the way. */
export function buildCourtGate(w = 4.6) {
  const [K, G, W] = trio(5301);
  for (const s of [-1, 1]) { const x = s * (w + 0.5); K.turn([x, 0, 0], 'y', [[0.72, 0], [0.72, 0.34, STONE[0], SKIN.STONE], [0.56, 0.5, STONE[2], SKIN.STONE], [0.44, 0.56, GOLD, SKIN.BRASS], [0.42, 5.9, LACQUER[0], SKIN.WOOD]], { sides: 12 }); lanternAt(K, W, [x - s * 0.9, 4.1, 0.5], 0.36); K.line([[x - s * 0.9, 4.5, 0.5], [x - s * 0.9, 5.1, 0.5]], 0.02, GOLD_LO, { sides: 3 }); }
  for (const [y, h] of [[4.96, 0.3], [5.7, 0.34]]) K.bar([-w - 1.3, y, 0], [w + 1.3, y, 0], 0.36, h, LACQUER_LO, { stuff: SKIN.WOOD });
  for (let k = 0; k < 9; k++) { const x = (k - 4) * (w / 4.2); K.box(x - 0.12, 5.1, -0.16, x + 0.12, 5.56, 0.16, k % 2 ? JADE[2] : GOLD, { stuff: SKIN.WOOD }); }
  K.box(-1.1, 4.98, 0.2, 1.1, 5.7, 0.28, TILE[1], { stuff: SKIN.WOOD });
  for (const x of [-0.6, 0, 0.6]) { G.bar([x - 0.16, 5.5, 0.3], [x + 0.16, 5.5, 0.3], 0.05, 0.02, WARM_HI, { stuff: SKIN.BARE }); G.bar([x, 5.14, 0.3], [x, 5.58, 0.3], 0.05, 0.02, WARM_HI, { stuff: SKIN.BARE }); G.bar([x - 0.13, 5.28, 0.3], [x + 0.13, 5.28, 0.3], 0.05, 0.02, WARM_HI, { stuff: SKIN.BARE }); }
  roof(K, w * 2 + 3.8, 2.6, 5.9, 1.1, { ridge: 0.7, up: 0.5 });
  return pieces(K, G, W);
}
/** One leaf of it, hung at x 0 and reaching to +x, `w` wide: nine rows of gilt studs and a beast with a ring in its mouth. */
export function buildGateLeaf(w = 4.6, h = 4.8) {
  const [K, G] = trio(5303);
  K.boards([0, 0.05, -0.1], [0, h, 0], [w, 0, 0], 7, 0.2, LACQUER[0], { stuff: SKIN.WOOD });
  for (const y of [0.22, h * 0.5, h - 0.18]) K.box(0, y - 0.13, -0.15, w, y + 0.13, 0.15, GOLD_LO, { stuff: SKIN.BRASS });
  for (let r = 0; r < 7; r++) for (let k = 0; k < 6; k++) { const [x, y] = [0.44 + k * ((w - 0.88) / 5), 0.72 + r * ((h - 1.2) / 6.4)]; if (Math.abs(y - h * 0.5) < 0.24) continue; for (const s of [-1, 1]) K.orb([x, y, s * 0.11], [0.1, 0.1, 0.09], GOLD, { rows: 4, sides: 7, stuff: SKIN.BRASS }); }
  for (const s of [-1, 1]) both(K, G, [w - 0.62, h * 0.5, s * 0.16], s < 0 ? Math.PI : 0, () => { blobby(K, [0, 0.06, 0.06], [0.3, 0.3, 0.16], GOLD_HI, { sides: 9, rows: 5, stuff: SKIN.BRASS }); for (const e of [-1, 1]) G.orb([e * 0.12, 0.14, 0.2], 0.04, JADE_HI, { rows: 3, sides: 5 }); limb(K, Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * TAU) * 0.24, -0.24 + Math.sin((k / 12) * TAU) * 0.24, 0.16]), 0.035, GOLD, { sides: 5, stuff: SKIN.BRASS }); });
  return pieces(K, G);
}
/** A string of little lanterns from one wall to the other, `w` across, hung about the height it is put at. */
export function buildLanternString(w = 8, n = 5, seed = 1) {
  const [K, , W] = trio(5400 + seed);
  const sag = (x) => -0.9 * (1 - (x / (w / 2)) ** 2);
  K.line(Array.from({ length: 13 }, (_, k) => { const x = (k / 12 - 0.5) * w; return [x, sag(x), 0]; }), 0.018, 0x4a3a30, { sides: 3 });
  for (let k = 0; k < n; k++) { const x = ((k + 0.5) / n - 0.5) * w; lanternAt(K, W, [x, sag(x) - 0.3, 0], 0.19, { h: 0.34, silk: k % 2 ? WARM : 0xff8a60, hi: k % 2 ? WARM_HI : 0xffc090 }); }
  return pieces(K, null, W);
}
/** One lantern on a hook, for under an eave. */
export function buildEaveLantern(seed = 1) {
  const [K, , W] = trio(5450 + seed);
  K.line([[0, 0.3, -0.3], [0, 0.34, 0], [0, 0, 0]], 0.02, GOLD_LO, { sides: 4, stuff: SKIN.BRASS });
  lanternAt(K, W, [0, -0.34, 0], 0.24, seed % 2 ? {} : { h: 0.62, silk: 0xff9a60, hi: 0xffc890 });
  return pieces(K, null, W);
}
