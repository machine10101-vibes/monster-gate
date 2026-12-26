import { hash3 } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { TAU, UP, along, clamp, go, limb, mix, polar, shade, shell } from './formKit.js';
import { luck } from './nestKit.js';
import { flame, skull } from './furnish.js';
import { block, dwarfHead, glyph, keyBand, loft, ngon, pole, rect, trio } from './dwarfKit.js';
import { drift, heatOf, lava } from './emberKit.js';

/**
 * What stands in the halls of the Blackrock Delve (src/world/blackrockDelve.js) and in their walls (delveFoundry.js): the
 * mountain's black stone cut square, scorched bronze, iron and forge fire. Metres, y up, facing +z, from fixed seeds.
 */

/** Black stone, dark to light; bronze; iron; gold; cloth; fire. */
export const B = [0x201d25, 0x322e39, 0x454050, 0x5a5466, 0x777083, 0x9a93a4];
export const Z = [0x4a2c14, 0x74481e, 0xa06a2c, 0xc48c42, 0xe6b468];
export const I = [0x1e1f24, 0x33353c, 0x4c4f58, 0x6c707c, 0x979ca8];
const AU = [0x7a4a12, 0xb8801e, 0xe2ae38, 0xffd868];
const RED = [0x3a0a0c, 0x62121a, 0x8a1e1e, 0xb23428];
const COAT = [0x17131a, 0x241e28, 0x352c38];
const OAK = [0x2c1e16, 0x4a3324, 0x694a32, 0x8a6644];
const HOT = [0x9a1e04, 0xe8480c, 0xff8a24, 0xffd070];
const front = [0, 0, 1];

const stone = (s, k, lift = 0) => mix(B[1 + lift], B[3 + lift], s(k, 91));
/** Rivets in a row from a to b, standing out along `n`. */
const studs = (K, a, b, n, count, r = 0.035, color = Z[4], stuff = SKIN.BRASS) => { for (let k = 0; k < count; k++) { const t = count > 1 ? k / (count - 1) : 0.5; K.of(stuff).orb([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], n.map((v) => (v ? r * 0.6 : r)), color, { rows: 3, sides: 6 }); } };
/** The King's sign, a hammer in fire, `s` high about `at`, on a face that looks +z. */
function hammer(S, [x, y, z], s, color, { d = 0.03, stuff = SKIN.BARE } = {}) {
  S.of(stuff);
  S.box(x - s * 0.36, y + s * 0.12, z, x + s * 0.36, y + s * 0.44, z + d, color, { skip: 'n' });
  S.box(x - s * 0.08, y - s * 0.5, z, x + s * 0.08, y + s * 0.12, z + d, color, { skip: 'n' });
}

/** A pillar of the halls, `h` tall on a square `w` wide: courses of black stone with their corners struck off, bronze round it, runes of fire down each face. */
export function buildDelvePillar(seed, h, w) {
  const [K, G] = trio(seed * 41 + 3);
  const s = luck(seed, 1001);
  const a = w / 2;
  block(K, -a * 1.42, 0, -a * 1.42, a * 1.42, 0.34, a * 1.42, stone(s, 1), { b: 0.07, all: true });
  loft(K, [rect(w * 1.28, w * 1.28, 0.34, 0.1), rect(w * 1.28, w * 1.28, 0.62, 0.1), rect(w * 1.02, w * 1.02, 0.86, 0.16)], stone(s, 2, 1));
  // The shaft in drums, each a little off the last.
  const [y0, y1] = [0.86, h - 1.15];
  const n = Math.max(3, Math.round((y1 - y0) / 1.25));
  for (let k = 0; k < n; k++) {
    const [p, q] = [y0 + ((y1 - y0) * k) / n + 0.012, y0 + ((y1 - y0) * (k + 1)) / n - 0.012];
    const o = 1 - (k / n) * 0.05 + (s(k, 3) - 0.5) * 0.012;
    loft(K, [rect(w * o - 0.05, w * o - 0.05, p, 0.17), rect(w * o, w * o, p + 0.03, 0.17), rect(w * o, w * o, q - 0.03, 0.17), rect(w * o - 0.05, w * o - 0.05, q, 0.17)], (b, j) => shade(stone(s, k + 5), j % 2 ? 1.14 : 1), { ends: 'ab' });
  }
  // Bronze: a wide band low down, a narrow one under the head.
  for (const [y, t, wide] of [[1.5, 0.46, 1.07], [y1 - 0.42, 0.24, 1.05]]) {
    loft(K, [rect(w * wide - 0.03, w * wide - 0.03, y, 0.17), rect(w * wide, w * wide, y + 0.03, 0.17), rect(w * wide, w * wide, y + t - 0.03, 0.17), rect(w * wide - 0.03, w * wide - 0.03, y + t, 0.17)], (b, j) => mix(Z[2], Z[1], hash3(b, j, seed, 5) * 0.6), { stuff: SKIN.BRASS, ends: '' });
    for (let q = 0; q < 4; q++) K.in([0, 0, 0], (q * Math.PI) / 2, () => { studs(K, [-a * 0.62, y + t / 2, a * wide], [a * 0.62, y + t / 2, a * wide], front, t > 0.3 ? 3 : 4, t > 0.3 ? 0.06 : 0.035); });
  }
  // A panel sunk in each face, runes cut through it to the fire behind.
  const [r0, r1] = [2.2, y1 - 0.7];
  const signs = Math.max(2, Math.floor((r1 - r0) / 0.72));
  for (let q = 0; q < 4; q++) K.in([0, 0, 0], (q * Math.PI) / 2, () => G.in([0, 0, 0], (q * Math.PI) / 2, () => {
    const z = a * 0.985;
    K.next().face([[-0.26, r0, z + 0.008], [0.26, r0, z + 0.008], [0.26, r1, z + 0.004], [-0.26, r1, z + 0.004]], front, B[0], { stuff: SKIN.DARK });
    for (const x of [-0.29, 0.29]) K.bar([x, r0, z], [x, r1, z], 0.055, 0.07, stone(s, q + 30, 1), { up: front });
    for (const y of [r0, r1]) K.bar([-0.32, y, z], [0.32, y, z], 0.07, 0.07, stone(s, q + 34, 1), { up: front });
    for (let k = 0; k < signs; k++) glyph(G, (x, y, d) => [x, r0 + ((k + 0.12) / signs) * (r1 - r0) + y, z + 0.014 + d], ((r1 - r0) / signs) * 0.72, Math.floor(s(q * 9 + k, 7) * 12), HOT[1 + (s(q * 9 + k, 8) > 0.6 ? 1 : 0)], { w: 0.16, d: 0.004 });
  }));
  // The head: corbels stepped out under a square slab, a boss of bronze on each side.
  loft(K, [rect(w * 0.98, w * 0.98, y1, 0.17), rect(w * 1.2, w * 1.2, y1 + 0.36, 0.14), rect(w * 1.2, w * 1.2, y1 + 0.52, 0.14), rect(w * 1.42, w * 1.42, y1 + 0.8, 0.12)], (b, j) => shade(stone(s, 40 + b, 1), j % 2 ? 1.1 : 1));
  block(K, -a * 1.5, y1 + 0.8, -a * 1.5, a * 1.5, h, a * 1.5, stone(s, 44, 1), { b: 0.07, all: true });
  for (let q = 0; q < 4; q++) K.in([0, y1 + 0.98, 0], (q * Math.PI) / 2, () => { K.of(SKIN.BRASS).turn([0, 0, a * 1.5], 'z', [[0.17, 0], [0.17, 0.03, Z[2]], [0.1, 0.08, Z[3]], [0, 0.09, Z[4]]], { sides: 8 }); });
  return pieces(K, G);
}

/** A war banner on an iron pole `h` high: black cloth, blood red at its heart, the hammer in fire on it, its hem burnt ragged. */
export function buildWarBanner(seed, h) {
  const [K, G] = trio(seed * 43 + 1);
  const s = luck(seed, 1002);
  K.of(SKIN.STONE); loft(K, [ngon(8, 0.3, 0), ngon(8, 0.28, 0.12), ngon(8, 0.14, 0.24)], B[2]);
  K.of(SKIN.IRON).turn([0, 0.2, 0], 'y', [[0.075, 0], [0.062, 0.1, I[2]], [0.058, h - 0.55, I[1]], [0.09, h - 0.5, Z[2], SKIN.BRASS], [0.09, h - 0.38, Z[3], SKIN.BRASS], [0.05, h - 0.32, Z[1], SKIN.BRASS]], { sides: 8 });
  loft(K, [ngon(4, 0.12, h - 0.13), ngon(4, 0.15, h + 0.06), ngon(4, 0.001, h + 0.52)], I[4], { stuff: SKIN.IRON });
  K.bar([-0.98, h - 0.24, 0.1], [0.98, h - 0.24, 0.1], 0.09, 0.09, I[2], { stuff: SKIN.IRON });
  for (const x of [-1, 1]) { loft(K, [[x * 0.96, 0.1], [x * 1.06, 0.13], [x * 1.28, 0.001]].map(([px, r]) => ngon(6, r, 0).map(([p, , q]) => [px, h - 0.24 + p, 0.1 + q])), Z[3], { stuff: SKIN.BRASS }); K.chain([[x * 0.9, h - 0.28, 0.13], [x * 0.93, h - 0.62, 0.15], [x * 0.9, h - 0.95, 0.13]], 0.09, I[3]); }
  const [nu, nv, w, long] = [10, 9, 1.56, h * 0.6];
  const top = h - 0.3;
  const at = (i, j) => { const u = i / nu - 0.5; const t = j / nv; const rag = j === nv ? (s(i, 4) - 0.35) * 0.34 : 0; return [u * w * (1 - t * 0.05), top - t * long - rag, 0.12 + Math.sin(u * 9 + t * 2.2 + seed) * 0.05 * (0.25 + t) + Math.sin(t * 3.1) * 0.07]; };
  K.cloth(nu, nv, at, (i, j) => (i === 0 || i === nu - 1 || j === 0 ? RED[2] : i === 1 || i === nu - 2 ? COAT[2] : j === nv - 1 ? COAT[0] : COAT[1]), { out: front, seams: true });
  // The hammer, sewn on: cloth of gold with fire laid along it.
  const on = (x, y) => { const u = x / w; const t = (top - y) / long; return 0.12 + Math.sin(u * 9 + t * 2.2 + seed) * 0.05 * (0.25 + t) + Math.sin(t * 3.1) * 0.07; };
  const patch = (S, x0, x1, y0, y1, c, lift, m) => { for (let k = 0; k < m; k++) { const [a, b] = [x0 + ((x1 - x0) * k) / m, x0 + ((x1 - x0) * (k + 1)) / m]; S.next().face([[a, y0, on(a, y0) + lift], [b, y0, on(b, y0) + lift], [b, y1, on(b, y1) + lift], [a, y1, on(a, y1) + lift]], front, c, { stuff: SKIN.CLOTH }); } };
  const c = top - long * 0.42;
  patch(K, -0.47, 0.47, c + 0.02, c + 0.5, AU[1], 0.035, 5);
  for (let k = 0; k < 4; k++) patch(K, -0.11, 0.11, c - 0.78 + k * 0.2, c - 0.58 + k * 0.2, AU[1], 0.035, 1);
  patch(G, -0.4, 0.4, c + 0.09, c + 0.43, HOT[1], 0.05, 5);
  for (let k = 0; k < 4; k++) patch(G, -0.055, 0.055, c - 0.7 + k * 0.2, c - 0.5 + k * 0.2, HOT[1], 0.05, 1);
  return pieces(K, G);
}

/** A cage of the thrall pens: straps and bars riveted square, a barred door with its lock, straw and what is left of someone on its floor. */
export function buildPenCage(seed) {
  const [K, G] = trio(seed * 47 + 9);
  const s = luck(seed, 1003);
  const [a, h] = [1.1, 2.4];
  const rust = (k) => mix(I[1 + Math.floor(s(k, 1) * 3)], 0x6e4028, s(k, 2) > 0.55 ? 0.55 : 0.12);
  K.of(SKIN.IRON);
  K.box(-a, 0.02, -a, a, 0.12, a, I[1]);
  for (let k = 0; k < 5; k++) K.bar([-a + 0.1, 0.125, -a + 0.3 + k * 0.4], [a - 0.1, 0.125, -a + 0.3 + k * 0.4], 0.26, 0.03, OAK[k % 3], { stuff: SKIN.WOOD, up: UP });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { K.bar([x * (a - 0.06), 0.1, z * (a - 0.06)], [x * (a - 0.06), h + 0.05, z * (a - 0.06)], 0.13, 0.13, rust(x + z * 3 + 9)); K.orb([x * (a - 0.06), h + 0.12, z * (a - 0.06)], 0.09, I[3], { rows: 4, sides: 6 }); }
  let k = 20;
  for (let q = 0; q < 4; q++) K.in([0, 0, 0], (q * Math.PI) / 2, () => {
    const z = a - 0.06;
    for (const y of [0.18, 1.24, h - 0.06]) { K.bar([-a, y, z], [a, y, z], 0.05, 0.14, rust(++k), { up: UP, stuff: SKIN.IRON }); studs(K, [-a + 0.14, y, z + 0.03], [a - 0.14, y, z + 0.03], front, 6, 0.028, I[4], SKIN.IRON); }
    for (let i = 0; i < 6; i++) {
      const x = -0.79 + i * 0.316;
      const bent = q === 1 && i === 2 && seed % 2 ? 0.16 : 0;
      K.line([[x, 0.16, z], [x + bent, 0.75, z + bent * 0.8], [x + bent * 0.4, 1.24, z], [x, h - 0.06, z]], 0.036, rust(++k), { sides: 6, stuff: SKIN.IRON });
    }
    if (q === 0) {
      // Its door: a frame of its own, a plate with the lock in it, a chain wound round.
      for (const x of [-0.5, 0.5]) K.bar([x, 0.18, z + 0.05], [x, h - 0.1, z + 0.05], 0.1, 0.05, rust(++k), { up: front, stuff: SKIN.IRON });
      K.box(0.28, 1.02, z + 0.04, 0.72, 1.46, z + 0.13, I[2]);
      studs(K, [0.34, 1.4, z + 0.13], [0.66, 1.4, z + 0.13], front, 3, 0.03, Z[3]);
      K.of(SKIN.DARK).disc([0.5, 1.24, z + 0.135], 'z', 0.05, 0x08070a, { sides: 8 });
      K.chain(along((t) => [0.5 + Math.cos(t * 9) * 0.13, 1.0 - t * 0.5, z + 0.1 + Math.abs(Math.sin(t * 9)) * 0.05], 9), 0.11, I[3]);
    }
  });
  for (const [x, z] of [[-0.5, 0], [0, 0], [0.5, 0], [0, -0.5], [0, 0.5]]) K.bar(x ? [x, h, -a] : [-a, h, z], x ? [x, h, a] : [a, h, z], 0.12, 0.05, rust(++k), { up: UP, stuff: SKIN.IRON });
  if (!seed || seed % 5 === 0) K.bar([0, h, -a], [0, h, a], 0.12, 0.05, rust(++k), { up: UP, stuff: SKIN.IRON });
  // Straw, a bowl, bones.
  for (let q = 0; q < 34; q++) { const [x, z] = [(s(q, 3) - 0.5) * 1.8, (s(q, 4) - 0.5) * 1.8]; const t = s(q, 5) * 6; K.of(SKIN.STRAW).bar([x, 0.16 + s(q, 6) * 0.05, z], [x + Math.cos(t) * 0.3, 0.16 + s(q, 7) * 0.06, z + Math.sin(t) * 0.3], 0.03, 0.012, mix(0x8a7038, 0xc4a860, s(q, 8)), { up: UP }); }
  if (seed % 2 === 0) for (let q = 0; q < 4; q++) { const t = q * 1.7 + seed; const c = [0.3 + (s(q, 9) - 0.5) * 0.6, 0.21, -0.3 + (s(q, 10) - 0.5) * 0.5]; const d = [Math.cos(t) * 0.22, 0, Math.sin(t) * 0.22]; K.of(SKIN.BONE).line([go(c, d, -1), go(c, d, 1)], 0.032, 0xcfc6ae, { sides: 6, stuff: SKIN.BONE }); for (const e of [-1, 1]) K.orb(go(c, d, e), 0.05, 0xdcd4bc, { rows: 3, sides: 6 }); }
  if (seed % 3 === 0) K.in([-0.42, 0.28, 0.34], { yaw: 0.6 + seed, pitch: 0.3 }, () => { K.of(SKIN.BONE); skull(K, { s: 0.24, bone: 0xcfc6ae }); });
  else K.of(SKIN.IRON).turn([-0.5, 0.14, 0.4], 'y', [[0.1, 0], [0.17, 0.08, I[3]], [0.15, 0.08, I[1]], [0.08, 0.02, I[0]]], { sides: 9 });
  return pieces(K, G);
}

/** A dwarf's anvil on its block, bound in iron, a bar still red across it and the smith's hammer by. The horn points +x. */
export function buildDelveAnvil(seed) {
  const [K, G] = trio(seed * 53 + 2);
  const s = luck(seed, 1004);
  K.of(SKIN.WOOD).turn([0, 0, 0], 'y', [[0.6, 0], [0.56, 0.1, OAK[1]], [0.53, 0.62, OAK[1]], [0.5, 0.68, OAK[2]], [0, 0.68, OAK[3], SKIN.END]], { sides: 11, staves: true });
  for (const y of [0.12, 0.46]) K.of(SKIN.IRON).turn([0, y, 0], 'y', [[0.555, 0], [0.585, 0.015, I[2]], [0.585, 0.1, I[3]], [0.54, 0.115, I[2]]], { sides: 11 });
  K.of(SKIN.IRON);
  loft(K, [rect(0.78, 0.6, 0.68, 0.05), rect(0.78, 0.6, 0.78, 0.05), rect(0.42, 0.34, 0.9, 0.06), rect(0.4, 0.32, 1.02, 0.06), rect(0.9, 0.5, 1.14, 0.04), rect(0.94, 0.52, 1.3, 0.03)], (b) => [I[2], I[2], I[1], I[2], I[3]][b], { stuff: SKIN.IRON, end: I[4] });
  // The horn and the heel, the hardie hole.
  shell(K, 9, 5, (i, j) => { const t = j / 5; const q = (i / 9) * TAU; const r = 0.2 * (1 - t) ** 0.6 + 0.012; return [0.46 + t * 0.62, 1.2 + t * 0.05 + Math.min(0.62, Math.sin(q)) * r * 0.8, Math.cos(q) * r * 1.1]; }, null, { wrap: true, side: 1, stuff: SKIN.IRON, smooth: 0.8, paint: (i, j) => mix(I[2], I[4], clamp(0.35 + Math.sin((i / 9) * TAU) * 0.4 + j * 0.05, 0, 1)) });
  K.box(-0.74, 1.14, -0.2, -0.46, 1.295, 0.2, I[3]);
  K.of(SKIN.DARK).box(-0.62, 1.29, -0.045, -0.53, 1.3, 0.045, 0x0a0a0c, { skip: 'n' });
  hammer(G, [0, 0.94, 0.166], 0.16, HOT[1], { d: 0.006 });
  // The work on it, white at one end.
  for (let k = 0; k < 6; k++) G.next().box(-0.2 + k * 0.13, 1.305, -0.05, -0.2 + (k + 1) * 0.13, 1.345, 0.05, heatOf(0.22 + k * 0.15));
  K.bar([-0.72, 1.33, 0], [-0.2, 1.325, 0], 0.09, 0.035, I[1], { up: UP });
  K.of(SKIN.WOOD).rod([0.2, 0.7, 0.62], [0.42, 1.52, 0.36], 0.03, OAK[2], { sides: 6 });
  K.in([0.43, 1.55, 0.35], { yaw: 0.5, roll: -0.26 }, () => { loft(K, [[-0.2, 0.08], [-0.17, 0.1], [0.17, 0.1], [0.2, 0.08]].map(([x, r]) => ngon(8, r, 0).map(([p, , q]) => [x, p, q])), I[3], { stuff: SKIN.IRON, ends: 'ab' }); });
  // Scale and sparks on the floor round the block.
  for (let k = 0; k < 14; k++) { const [x, , z] = polar(k * 2.4, 0.66 + s(k, 1) * 0.3); const hot = k % 4 === 0; (hot ? G : K).of(hot ? SKIN.BARE : SKIN.DARK).chunk([x, 0.02, z], [0.04 + s(k, 2) * 0.04, 0.02, 0.035], hot ? HOT[1] : 0x19161a, { n: 5, seed: seed + k, under: 0.2 }); }
  return pieces(K, G);
}

/** A crucible slung in its cradle, molten to the brim and running a little at the lip. The light of it is at 1.3 m. */
export function buildCrucible(seed) {
  const [K, G] = trio(seed * 59 + 4);
  const s = luck(seed, 1005);
  K.of(SKIN.STONE);
  for (let k = 0; k < 3; k++) { const [x, , z] = polar(k * 2.0944 + 0.5, 0.72); K.in([x, 0, z], -(k * 2.0944 + 0.5), () => block(K, -0.26, 0, -0.24, 0.24, 0.42 + s(k, 1) * 0.06, 0.24, stone(s, k + 2, 1), { b: 0.05, all: true })); }
  // The pot: thick iron, its ribs and rim, a spout to the front.
  K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0, 0.24], [0.5, 0.28, I[0]], [0.78, 0.44, I[1]], [0.93, 0.76, I[1]], [0.95, 0.8, I[2]], [1.0, 0.82, I[3]], [1.0, 0.92, I[3]], [0.95, 0.95, I[2]], [0.96, 1.12, I[1]], [1.05, 1.16, I[3]], [1.07, 1.3, I[3]], [0.99, 1.36, I[4]], [0.88, 1.34, I[2]], [0.86, 1.2, 0x5a2412]], { sides: 18 });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.17; const [x, , z] = polar(a, 0.98); K.in([x, 0.87, z], -a + Math.PI / 2, () => K.of(SKIN.BRASS).orb([0, 0, 0.02], [0.06, 0.06, 0.04], Z[3], { rows: 3, sides: 6 })); }
  K.of(SKIN.IRON);
  for (const x of [-0.16, 0.16]) K.next().hexa([[x - 0.05, 1.2, 0.96], [x + 0.05, 1.2, 0.96], [x * 0.7 + 0.04, 1.3, 1.3], [x * 0.7 - 0.04, 1.3, 1.3], [x - 0.05, 1.38, 0.96], [x + 0.05, 1.38, 0.96], [x * 0.7 + 0.04, 1.38, 1.3], [x * 0.7 - 0.04, 1.38, 1.3]], I[3]);
  // Trunnions and the yoke it is tipped by.
  for (const q of [-1, 1]) { K.rod([q * 0.98, 1.0, 0], [q * 1.24, 1.0, 0], 0.09, Z[2], { sides: 9, stuff: SKIN.BRASS }); K.bar([q * 1.16, 0, 0], [q * 1.16, 1.14, 0], 0.16, 0.24, I[2], { up: [1, 0, 0] }); K.box(q * 1.16 - 0.16, 0, -0.34, q * 1.16 + 0.16, 0.12, 0.34, I[1]); }
  lava(K, G, [0, 1.25, 0], [0.88, 0.88], seed + 2, { n: 14, rings: 3, crusted: 0.16 });
  G.next().face([[-0.1, 1.32, 0.86], [0.1, 1.32, 0.86], [0.07, 1.34, 1.32], [-0.07, 1.34, 1.32]], UP, HOT[2]);
  limb(G, [[0, 1.34, 1.3], [0, 1.2, 1.38], [0, 0.8, 1.4], [0, 0.42, 1.4]], (t) => 0.055 * (1 - t * 0.6), null, { sides: 5, stuff: SKIN.BARE, paint: (t) => heatOf(0.85 - t * 0.5) });
  for (let k = 0; k < 5; k++) { const p = [(s(k, 5) - 0.5) * 0.3, 0.02, 1.38 + (s(k, 6) - 0.5) * 0.24]; (k % 2 ? G : K).of(k % 2 ? SKIN.BARE : SKIN.STONE).chunk(p, [0.12 - k * 0.012, 0.035, 0.1], k % 2 ? HOT[0] : 0x2a1a18, { n: 7, seed: seed + k, under: 0.2 }); }
  return pieces(K, G);
}

/** A heap of slag tipped from the furnaces, still alight in its cracks; clinker and broken casts in it. About 1.3 m high. */
export function buildDelveSlag(seed) {
  const [K, G] = trio(seed * 61 + 6);
  const s = luck(seed, 1006);
  const high = (x, z) => { const r = Math.min(1, Math.hypot(x, z) / 1.12); return Math.max(0, 1.12 * (1 - r ** 1.5) * (1 + 0.24 * Math.sin(x * 4 + seed) * Math.cos(z * 3.4))); };
  const spot = drift(K, G, [1.12, 1.05], high, seed + 5, { n: 18, rings: 5, coals: 26, lit: 0.42, seams: 7, ash: { lo: 0x211c20, hi: 0x5a4c4c } });
  for (let k = 0; k < 11; k++) {
    const p = spot(k * 2.4 + s(k, 1), 0.34 + s(k, 2) * 0.62);
    const r = 0.12 + s(k, 3) * 0.13;
    K.of(SKIN.STONE).chunk([p[0], p[1] + r * 0.3, p[2]], [r * 1.25, r * 0.85, r], mix(0x2a2226, 0x5c4a48, s(k, 4)), { n: 9, seed: seed * 3 + k, under: 0.4, turn: k });
  }
  // A cast that cracked in the cooling, and a shovel left standing.
  if (seed % 2) { const p = spot(1.1, 0.5); K.in([p[0], p[1] + 0.12, p[2]], { yaw: 0.7, pitch: 0.5, roll: 0.3 }, () => { block(K, -0.32, 0, -0.12, 0.1, 0.16, 0.12, I[2], { b: 0.03, all: true, stuff: SKIN.IRON }); }); }
  else { const p = spot(2.3, 0.42); const q = [p[0] + 0.16, p[1] + 1.02, p[2] + 0.2]; K.of(SKIN.WOOD).rod([p[0], p[1] - 0.1, p[2]], q, 0.03, OAK[2], { sides: 6 }); K.bar([q[0] - 0.14, q[1], q[2] + 0.06], [q[0] + 0.14, q[1], q[2] - 0.06], 0.045, 0.045, OAK[1], { stuff: SKIN.WOOD }); }
  return pieces(K, G);
}

/** An axe's double head: both blades, their edges bright; `q` its half breadth. */
function axeHead(K, [x, y, z], q, c) {
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    const A = [[0.03, 0.09], [0.03, -0.09], [q, -0.24], [q * 1.12, -0.08], [q * 1.12, 0.08], [q, 0.24]];
    K.next().face(A.map(([p, r], k) => [x + e * p, y + r, z + (k < 2 ? f * 0.045 : f * 0.004)]), [0, 0, f], c, { stuff: SKIN.IRON, rims: [0, 0, 1, 1, 1, 0] });
  }
}
/** The armoury's rack: oak and iron, great axes, hammers and a shield hung on it, a helm on its end. Faces +z. */
export function buildDelveRack(seed) {
  const [K, G] = trio(seed * 67 + 8);
  const s = luck(seed, 1007);
  for (const x of [-1.3, 1.3]) {
    K.bar([x, 0.12, 0], [x, 2.24, 0], 0.18, 0.2, OAK[1], { stuff: SKIN.WOOD, end: OAK[3] });
    K.box(x - 0.16, 0, -0.4, x + 0.16, 0.14, 0.4, B[2], { stuff: SKIN.STONE });
    for (const y of [0.34, 1.9]) K.of(SKIN.IRON).box(x - 0.11, y, -0.12, x + 0.11, y + 0.1, 0.12, I[2]);
    loft(K, [rect(0.24, 0.26, 2.24, 0.04, x), rect(0.24, 0.26, 2.32, 0.04, x), rect(0.02, 0.02, 2.5, 0.004, x)], Z[2], { stuff: SKIN.BRASS });
  }
  for (const [y, d] of [[1.92, 0.08], [0.72, 0.1]]) { K.bar([-1.4, y, d], [1.4, y, d], 0.13, 0.12, OAK[2], { stuff: SKIN.WOOD, end: OAK[3] }); studs(K, [-1.0, y, d + 0.065], [1.0, y, d + 0.065], front, 6, 0.025, I[4], SKIN.IRON); }
  for (let k = -2; k <= 2; k++) {
    const x = k * 0.5;
    const steel = mix(I[3], I[4], s(k + 5, 1));
    if (k === 0) {
      // A round shield, its boss the hammer.
      K.of(SKIN.IRON).turn([0, 1.3, 0.17], 'z', [[0.5, 0], [0.5, 0.05, I[3]], [0.43, 0.07, I[4]], [0.41, 0.05, RED[1], SKIN.WOOD], [0.17, 0.1, RED[2], SKIN.WOOD], [0.16, 0.15, Z[2], SKIN.BRASS], [0, 0.22, Z[4], SKIN.BRASS]], { sides: 16 });
      for (let q = 0; q < 8; q++) { const [a, , b] = polar((q / 8) * TAU, 0.46); K.of(SKIN.BRASS).orb([a, 1.3 + b, 0.235], [0.03, 0.03, 0.018], Z[4], { rows: 3, sides: 5 }); }
      continue;
    }
    K.of(SKIN.WOOD).rod([x, 0.26, 0.24], [x, 2.3, 0.18], 0.036, k % 2 ? OAK[2] : OAK[0], { sides: 7 });
    for (const y of [0.9, 1.0, 1.1]) K.of(SKIN.LEATHER).rod([x, y, 0.223], [x, y + 0.07, 0.221], 0.043, 0x3a2218, { sides: 7 });
    if (k % 2) {
      axeHead(K, [x, 2.12, 0.185], 0.27, steel);
      K.of(SKIN.IRON).turn([x, 2.0, 0.187], 'y', [[0.05, 0], [0.062, 0.02, I[2]], [0.062, 0.22, I[3]], [0.03, 0.28, I[4]], [0, 0.42, I[4]]], { sides: 7 });
    } else {
      K.in([x, 2.14, 0.185], 0, () => loft(K, [[-0.27, 0.115], [-0.23, 0.15], [-0.1, 0.15], [-0.07, 0.115], [0.07, 0.115], [0.1, 0.15], [0.23, 0.15], [0.27, 0.115]].map(([p, r]) => ngon(8, r, 0, { spin: 0.5 }).map(([a, , b]) => [p, a, b])), (b) => [I[4], I[2], I[3], Z[2], I[3], I[2], I[4]][b], { stuff: SKIN.IRON, ends: 'ab' }));
      G.next().face([[x - 0.04, 2.08, 0.332], [x + 0.04, 2.08, 0.332], [x + 0.04, 2.2, 0.332], [x - 0.04, 2.2, 0.332]], front, HOT[1]);
    }
  }
  // A helm on the end post.
  const side = seed % 2 ? 1 : -1;
  K.in([side * 1.3, 2.42, 0.02], -side * 0.3, () => { K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0.2, -0.06], [0.215, 0.04, I[2]], [0.21, 0.07, Z[2], SKIN.BRASS], [0.21, 0.12, Z[3], SKIN.BRASS], [0.18, 0.22, I[3]], [0.1, 0.32, I[3]], [0, 0.36, I[4]]], { sides: 12 }); K.box(-0.03, -0.1, 0.17, 0.03, 0.1, 0.24, Z[2], { stuff: SKIN.BRASS }); for (const e of [-1, 1]) limb(K, along((t) => [e * (0.2 + Math.sin(t * 2.2) * 0.16), 0.08 + t * 0.3, 0], 6), (t) => 0.05 * (1 - t) + 0.006, null, { sides: 6, stuff: SKIN.BONE, paint: (t) => mix(0x6a5a48, 0xe4d8b8, t) }); });
  return pieces(K, G);
}

/** One trestle of a barricade: a log set with sharpened stakes shod in iron, chained to the next. 1.7 m along x. */
export function buildBarricade(seed) {
  const [K] = trio(seed * 71 + 5);
  const s = luck(seed, 1008);
  pole(K, [-0.95, 0.72, 0], [0.95, 0.72, 0], 0.15, OAK[1], { r1: 0.14, sides: 9 });
  for (const x of [-0.6, 0.6]) K.of(SKIN.IRON).turn([x - 0.05, 0.72, 0], 'x', [[0.15, 0], [0.18, 0.015, I[2]], [0.18, 0.1, I[3]], [0.15, 0.115, I[2]]], { sides: 9 });
  for (let k = 0; k < 7; k++) {
    const x = -0.75 + k * 0.25;
    const e = k % 2 ? 1 : -1;
    const up = 1.42 + s(k, 1) * 0.16;
    const d = [(s(k, 2) - 0.5) * 0.1, (up - 0.0) / 1.6, e * 0.62];
    const at = (t) => [x + d[0] * t, t * up, -e * 0.62 + e * 1.24 * t];
    K.of(SKIN.ROUGH); limb(K, along(at, 4, 0, 0.86), (t) => 0.058 - t * 0.008, null, { sides: 7, stuff: SKIN.ROUGH, paint: (t, q, m, j) => shade(OAK[1 + (j % 2)], 0.9 + s(k, 3) * 0.2) });
    limb(K, along(at, 3, 0.82, 1), (t) => 0.064 * (1 - t) + 0.004, null, { sides: 6, stuff: SKIN.IRON, paint: (t) => mix(I[2], I[4], t) });
    if (k % 3 === 0) for (let q = 0; q < 3; q++) K.of(SKIN.ROPE).rod(at(0.47 + q * 0.03), at(0.495 + q * 0.03), 0.07, 0x9a8456, { sides: 7 });
  }
  K.chain(along((t) => [-0.95 + t * 1.9, 0.56 - Math.sin(t * Math.PI) * 0.16, 0.16], 9), 0.13, I[3]);
  return pieces(K);
}

/* ------------------------------------------------ the gates ------------------------------------------------ */

const TALL = 6.2;
/** The stone of an iron gate across a tunnel `span` wide: two piers and a lintel, the seat of the ward stone in its middle (at y 7.4). The grille hangs at z 0. */
export function buildDelveGate(seed, span) {
  const [K, G] = trio(seed * 73 + 7);
  const s = luck(seed, 1009);
  for (const e of [-1, 1]) {
    const x = e * (span / 2 + 0.9);
    block(K, x - 1.12, 0, -1.12, x + 1.12, 0.62, 1.12, stone(s, e + 2), { b: 0.09, all: true });
    for (let k = 0; k < 6; k++) { const y = 0.62 + k * 0.96; const o = 0.9 - (k % 2) * 0.025; block(K, x - o, y + 0.012, -o, x + o, y + 0.95, o, stone(s, k + e * 9 + 20), { b: 0.055, all: true }); }
    // Straps of bronze and, on both faces, a guard's face cut in the stone over a rune.
    for (const y of [1.5, 4.36]) { loft(K, [rect(1.9, 1.9, y, 0.08, x), rect(1.94, 1.94, y + 0.05, 0.08, x), rect(1.94, 1.94, y + 0.25, 0.08, x), rect(1.9, 1.9, y + 0.3, 0.08, x)], Z[2], { stuff: SKIN.BRASS, ends: '' }); for (const z of [-1, 1]) studs(K, [x - 0.7, y + 0.15, z * 0.98], [x + 0.7, y + 0.15, z * 0.98], front, 5, 0.045); }
    for (const q of [0, 1]) K.in([x, 0, 0], q * Math.PI, () => G.in([x, 0, 0], q * Math.PI, () => {
      K.next().face([[-0.5, 1.95, 0.905], [0.5, 1.95, 0.905], [0.5, 4.2, 0.905], [-0.5, 4.2, 0.905]], front, B[0], { stuff: SKIN.DARK });
      for (const p of [-0.54, 0.54]) K.bar([p, 1.9, 0.9], [p, 4.25, 0.9], 0.08, 0.1, stone(s, q + 50, 1), { up: front });
      for (let k = 0; k < 3; k++) glyph(G, (a, b, d) => [a, 2.02 + k * 0.72 + b, 0.915 + d], 0.58, Math.floor(s(k + q * 3 + e * 7, 3) * 12), HOT[1], { w: 0.15, d: 0.004 });
    }));
  }
  // The lintel, cut from three stones, key-work along it.
  const W = span / 2 + 2;
  const y = TALL + 0.5;
  for (const [a, b, o] of [[-W, -0.86, 0.98], [0.86, W, 0.98], [-0.9, 0.9, 1.1]]) block(K, a + 0.012, o > 1 ? y - 0.16 : y, -o, b - 0.012, y + 1.42, o, stone(s, Math.round(a * 3) + 60, 1), { b: 0.08, all: true });
  block(K, -W - 0.16, y + 1.42, -1.14, W + 0.16, y + 1.7, 1.14, stone(s, 70, 1), { b: 0.08, all: true });
  for (const q of [0, 1]) K.in([0, 0, 0], q * Math.PI, () => {
    for (const e of [-1, 1]) keyBand(K, [e < 0 ? -W + 0.2 : 1.1, y + 0.16, 0.99], [1, 0, 0], front, W - 1.3, 0.36, Z[2], { out: 0.05, back: B[0] });
    K.of(SKIN.BRASS);
    const ring = (r, z) => ngon(8, r, 0, { spin: 0.5 }).map(([a, , b]) => [a, y + 0.7 + b, z]);
    loft(K, [ring(0.72, 1.08), ring(0.72, 1.16), ring(0.62, 1.2)], Z[2], { stuff: SKIN.BRASS, ends: '' });
    loft(K, [ring(0.62, 1.2), ring(0.5, 1.12)], I[0], { stuff: SKIN.IRON, end: 0x08070a });
  });
  for (const e of [-1, 1]) for (const z of [-0.6, 0.6]) limb(K, along((t) => [e * (W - 0.4 + Math.sin(t * 1.9) * 0.34), y + 1.66 + t * 1.0, z], 6), (t) => 0.17 * (1 - t) ** 0.8 + 0.01, null, { sides: 6, stuff: SKIN.STONE, paint: (t) => mix(B[1], B[5], t) });
  return pieces(K, G);
}

/** The grille: bars as thick as a wrist, straps riveted across them, a spike to the foot of each. Its foot is at y -0.35. */
export function buildDelveGrille(span) {
  const [K] = trio(83);
  K.foot = 1;
  const n = Math.round(span / 0.62);
  for (let k = 0; k <= n; k++) {
    const x = (k / n - 0.5) * span;
    loft(K, [ngon(6, 0.09, 0.02, { x }), ngon(6, 0.085, TALL, { x })], (b, j) => (j % 2 ? I[2] : I[3]), { stuff: SKIN.IRON });
    loft(K, [ngon(6, 0.13, 0.08, { x }), ngon(6, 0.12, 0, { x }), ngon(6, 0.004, -0.35, { x })], I[4], { stuff: SKIN.IRON, ends: '' });
  }
  for (const y of [0.9, 3, 5.1]) for (const z of [-1, 1]) {
    K.bar([-span / 2 - 0.1, y, z * 0.12], [span / 2 + 0.1, y, z * 0.12], 0.05, 0.26, I[1], { up: UP, stuff: SKIN.IRON });
    studs(K, [-span / 2, y, z * 0.15], [span / 2, y, z * 0.15], [0, 0, z], n + 1, 0.05, I[4], SKIN.IRON);
  }
  return pieces(K);
}

/* ------------------------------------------------ in the walls ------------------------------------------------ */

/** A furnace built into the wall, its mouth barred, its hood stepped up to a chimney (with a wheel to work the damper, if `high`); its face is at z 0, `w` narrows it. */
export function buildFurnace(high, w = 1) {
  const [K, G] = trio(high ? 91 : 92);
  const s = luck(high ? 3 : 4, 1010);
  const top = high ? 10 : 7.5;
  const X = (x) => x * w;
  // The breast of it in courses, the arch over its mouth.
  for (const e of [-1, 1]) for (let k = 0; k < 7; k++) { const y = 0.3 + k * 0.62; const o = k % 2 ? 0.05 : 0; block(K, Math.min(X(e * (1.62 + o)), X(e * 2.52)), y, -1.7, Math.max(X(e * (1.62 + o)), X(e * 2.52)), y + 0.6, 0.02 + s(k, e + 3) * 0.05, stone(s, k + e * 9 + 10), { b: 0.05, all: true }); }
  block(K, X(-2.7), 0, -1.7, X(2.7), 0.3, 0.34, stone(s, 1, 1), { b: 0.06, all: true });
  for (let k = 0; k < 7; k++) {
    const [a, b] = [Math.PI * (1 - k / 7), Math.PI * (1 - (k + 1) / 7)];
    const P = (q, r, z) => [X(Math.cos(q) * r), 3.12 + Math.sin(q) * r * 0.86, z];
    K.next().hexa([P(a, 1.62, -1.2), P(b, 1.62, -1.2), P(b, 1.62, 0.12), P(a, 1.62, 0.12), P(a, 2.24, -1.2), P(b, 2.24, -1.2), P(b, 2.24, 0.12), P(a, 2.24, 0.12)], stone(s, k + 30, 1), { stuff: SKIN.STONE });
  }
  block(K, X(-0.34), 4.42, -1, X(0.34), 5.14, 0.24, stone(s, 40, 1), { b: 0.05, all: true });
  // The hood.
  let y = 4.66;
  for (let k = 0; k < 4; k++) { const h = 0.52; const a = 2.7 - k * 0.3; block(K, X(-a), y, -1.7, X(a), y + h - 0.01, 0.0 - k * 0.14, stone(s, k + 50, k % 2), { b: 0.06, all: true }); y += h; }
  const chim = Math.ceil((top - y) / 0.75);
  for (let k = 0; k < chim; k++) { const h = (top - y) / chim; block(K, X(-1.7 + (k % 2) * 0.05), y + k * h, -1.7, X(1.7 - (k % 2) * 0.05), y + (k + 1) * h - 0.01, -0.5, stone(s, k + 60), { b: 0.05, all: true }); }
  block(K, X(-1.95), top, -1.75, X(1.95), top + 0.36, -0.3, stone(s, 70, 1), { b: 0.08, all: true });
  for (const [by, bh, bz, a] of [[5.76, 0.28, -0.34, 2.16], [top - 0.7, 0.24, -0.46, 1.74]]) { K.bar([X(-a), by, bz], [X(a), by, bz], 0.14, bh, Z[2], { up: UP, stuff: SKIN.BRASS }); studs(K, [X(-a + 0.2), by, bz + 0.07], [X(a - 0.2), by, bz + 0.07], front, 7, 0.045); }
  // The fire bed, its flames drawn as they lick the arch; the bars over it.
  const bedAt = (i, j) => { const x = (i / 8 - 0.5) * 3.2; return [X(x), 0.42 + (j / 3) * 0.7 + Math.sin(i * 2.1 + j) * 0.05, -0.1 - (j / 3) * 1.1]; };
  shell(G, 8, 3, bedAt, null, { side: 1, smooth: 0, stuff: SKIN.BARE, paint: (i, j) => heatOf(clamp(0.66 + (hash3(i, j, 7, 1011) - 0.5) * 0.7, 0, 1)) });
  for (let k = 0; k < 16; k++) { const p = [X((s(k, 5) - 0.5) * 2.9), 0.62 + s(k, 6) * 0.3, -0.2 - s(k, 7) * 0.7]; (k % 3 ? K.of(SKIN.STONE) : G.of(SKIN.BARE)).chunk(p, [0.16 + s(k, 8) * 0.1, 0.12, 0.14], k % 3 ? 0x231a1a : heatOf(0.6), { n: 7, seed: k, under: 0.4 }); }
  K.of(SKIN.DARK).next().face([[X(-1.62), 0.3, -1.24], [X(1.62), 0.3, -1.24], [X(1.62), 4.5, -1.24], [X(-1.62), 4.5, -1.24]], front, 0x2a0e08);
  for (let k = 0; k < 5; k++) { const x = -1.2 + k * 0.6; const h = 1.7 + Math.sin(k * 2.3) * 0.5; flame(G, [X(x), 0.7, -0.75 + (k % 2) * 0.2], h, 0.34 * w, [HOT[0], HOT[1], HOT[2]], { seed: k + 1, tongues: 3 }); }
  for (let k = -3; k <= 3; k++) K.of(SKIN.IRON).rod([X(k * 0.46), 0.3, 0.1], [X(k * 0.46), 3.0 + Math.sqrt(Math.max(0, 2.3 - (k * 0.46) ** 2)) * 0.9, 0.1], 0.07 * w, I[1 + ((k + 3) % 2)], { sides: 6 });
  for (const h of [0.72, 1.9, 3.1]) K.bar([X(-1.66), h, 0.15], [X(1.66), h, 0.15], 0.08, 0.17, I[2], { up: UP, stuff: SKIN.IRON });
  // The King's seal on the keystone.
  K.of(SKIN.BRASS).turn([0, 4.8, 0.24], 'z', [[0.42 * w, 0], [0.42 * w, 0.05, Z[2]], [0.32 * w, 0.09, Z[3]], [0.31 * w, 0.03, I[0], SKIN.IRON], [0, 0.03, I[0], SKIN.IRON]], { sides: 8 });
  hammer(G, [0, 4.8, 0.28], 0.42 * w, HOT[1], { d: 0.03 });
  if (high) {
    // The damper's wheel, chains down from it.
    const c = [0, 7.95, -0.4];
    K.of(SKIN.IRON).turn(c, 'z', [[1.22, 0], [1.36, 0.02, I[2]], [1.42, 0.12, Z[2], SKIN.BRASS], [1.36, 0.22, Z[1], SKIN.BRASS], [1.2, 0.24, I[2]], [1.18, 0.02, I[1]]], { sides: 20 });
    for (let k = 0; k < 8; k++) { const [a, , b] = polar((k / 8) * TAU, 1); K.bar([c[0] + a * 0.2, c[1] + b * 0.2, c[2] + 0.12], [c[0] + a * 1.24, c[1] + b * 1.24, c[2] + 0.12], 0.13, 0.12, I[3], { up: front, stuff: SKIN.IRON }); K.of(SKIN.BRASS).orb([c[0] + a * 1.32, c[1] + b * 1.32, c[2] + 0.26], [0.09, 0.09, 0.06], Z[4], { rows: 3, sides: 7 }); }
    K.of(SKIN.BRASS).turn(c, 'z', [[0.34, 0], [0.34, 0.22, Z[2]], [0.24, 0.32, Z[3]]], { sides: 10 });
    G.next().disc([c[0], c[1], c[2] + 0.31], 'z', 0.2, HOT[1], { sides: 8 });
    for (const e of [-1, 1]) K.chain([[e * 1.38, 7.9, -0.24], [e * 1.38, 6.6, -0.2], [e * 1.36, 5.2, 0.05]], 0.2, I[3]);
  } else for (let k = -1; k <= 1; k++) { K.of(SKIN.DARK).box(X(k * 0.62) - 0.16, 6.35, -0.52, X(k * 0.62) + 0.16, 7.05, -0.46, 0x140c0c); G.next().box(X(k * 0.62) - 0.1, 6.42, -0.47, X(k * 0.62) + 0.1, 6.98, -0.45, HOT[1]); }
  return pieces(K, G);
}

/** A panel let into a side hall's wall: the jail's hoist and shackles ('pens'), the armoury's great blades, the Watch's hammer. Its back is at z -0.7. */
export function buildDelveRelief(id) {
  const [K, G] = trio({ pens: 101, armoury: 102, watch: 103 }[id] ?? 104);
  const s = luck(5, 1012);
  block(K, -2.6, 0, -1.4, 2.6, 0.5, 0.26, stone(s, 1, 1), { b: 0.07, all: true });
  for (let r = 0; r < 8; r++) for (let q = 0; q < 3; q++) { const o = r % 2 ? 0.8 : 0; const [a, b] = [Math.max(-2.0, -2.0 + q * 1.6 - o), Math.min(2.0, -0.4 + q * 1.6 - o)]; if (b > a + 0.1) block(K, a + 0.01, 0.5 + r * 0.78, -1.2, b - 0.01, 0.5 + (r + 1) * 0.78 - 0.02, -0.02 + s(r * 3 + q, 2) * 0.03, stone(s, r * 3 + q + 9), { b: 0.04, all: true }); }
  if (id === 'watch' || id === 'throne' || id === 'armoury') for (const y of [0.5]) block(K, 1.2, y + 0, -1.2, 2.0, y + 0.76, 0, stone(s, 80), { b: 0.04, all: true });
  for (const e of [-1, 1]) {
    for (let k = 0; k < 5; k++) block(K, e * 2.3 - 0.33, 0.5 + k * 1.24, -1.3, e * 2.3 + 0.33, 0.5 + (k + 1) * 1.24 - 0.02, 0.24 - (k % 2) * 0.02, stone(s, k + e * 7 + 40, 1), { b: 0.06, all: true });
    for (const y of [1.6, 5.3]) { K.bar([e * 2.3 - 0.35, y, 0.25], [e * 2.3 + 0.35, y, 0.25], 0.07, 0.24, Z[2], { up: UP, stuff: SKIN.BRASS }); studs(K, [e * 2.3 - 0.2, y, 0.29], [e * 2.3 + 0.2, y, 0.29], front, 3, 0.04); }
  }
  block(K, -2.78, 6.72, -1.4, 2.78, 7.24, 0.34, stone(s, 90, 1), { b: 0.08, all: true });
  keyBand(K, [-1.9, 6.24, 0.02], [1, 0, 0], front, 3.8, 0.4, Z[2], { out: 0.06, back: B[0] });
  if (id === 'pens') {
    // The hoist that works the cages: a wheel and its chains, shackles on hooks.
    K.of(SKIN.IRON).turn([0, 4.7, 0.05], 'z', [[1.0, 0], [1.14, 0.04, I[2]], [1.18, 0.14, Z[2], SKIN.BRASS], [1.12, 0.22, I[3]], [0.96, 0.22, I[2]], [0.94, 0.04, I[1]]], { sides: 18 });
    for (let k = 0; k < 6; k++) { const [a, , b] = polar((k / 6) * TAU + 0.2, 1); K.bar([a * 0.16, 4.7 + b * 0.16, 0.16], [a * 1.0, 4.7 + b * 1.0, 0.16], 0.13, 0.1, OAK[2], { up: front, stuff: SKIN.WOOD }); }
    K.of(SKIN.BRASS).turn([0, 4.7, 0.05], 'z', [[0.26, 0], [0.26, 0.24, Z[2]], [0.16, 0.32, Z[3]], [0, 0.33, Z[4]]], { sides: 9 });
    for (const e of [-1, 1]) {
      K.chain([[e * 1.12, 4.7, 0.16], [e * 1.2, 3.2, 0.14], [e * 1.26, 1.7, 0.12]], 0.2, I[3]);
      K.line(along((t) => [e * 1.26 + Math.sin(t * TAU) * 0.2, 1.42 + Math.cos(t * TAU) * 0.2, 0.14], 10), 0.05, I[3], { sides: 6, stuff: SKIN.IRON });
      K.of(SKIN.IRON).orb([e * 0.6, 2.9, 0.06], [0.09, 0.09, 0.08], I[3], { rows: 3, sides: 6 }); K.chain([[e * 0.6, 2.86, 0.14], [e * 0.6, 2.3, 0.12]], 0.12, I[3]); K.line(along((t) => [e * 0.6 + Math.sin(t * TAU) * 0.13, 2.1 + Math.cos(t * TAU) * 0.13, 0.12], 9), 0.035, I[2], { sides: 5, stuff: SKIN.IRON });
    }
  } else {
    // Two great axes crossed behind the King's hammer.
    for (const e of [-1, 1]) K.in([0, 3.4, 0.06 + (e > 0 ? 0.06 : 0)], { roll: e * 0.62 }, () => {
      K.of(SKIN.WOOD).rod([0, -2.6, 0.03], [0, 2.4, 0.03], 0.08, OAK[1], { sides: 7 });
      for (const y of [-2.3, -1.6, 1.2]) K.of(SKIN.BRASS).rod([0, y, 0.03], [0, y + 0.16, 0.03], 0.1, Z[2], { sides: 7 });
      const q = id === 'armoury' ? 0.86 : 0.62;
      for (const f of [-1, 1]) { const A = [[0.06, 0.26], [0.06, -0.26], [q * 0.7, -0.66], [q, -0.5], [q * 1.1, 0], [q, 0.5], [q * 0.7, 0.66]]; for (const g of [-1, 1]) K.next().face(A.map(([p, r], k) => [f * p, 1.9 + r, 0.05 + (k < 2 ? g * 0.09 : g * 0.01)]), [0, 0, g], g > 0 ? I[3] : I[2], { stuff: SKIN.IRON, rims: [0, 0, 1, 1, 1, 1, 0] }); }
    });
    const ring = (r, z) => ngon(8, r, 0, { spin: 0.5 }).map(([a, , b]) => [a, 3.4 + b, z]);
    loft(K, [ring(1.02, 0.06), ring(1.02, 0.3), ring(0.88, 0.36)], Z[2], { stuff: SKIN.BRASS, ends: '' });
    loft(K, [ring(0.88, 0.36), ring(0.8, 0.28)], B[1], { end: B[0] });
    for (let k = 0; k < 8; k++) { const [a, , b] = polar(((k + 0.5) / 8) * TAU, 0.94); K.of(SKIN.BRASS).orb([a, 3.4 + b, 0.34], [0.06, 0.06, 0.05], Z[4], { rows: 3, sides: 6 }); }
    hammer(G, [0, 3.42, 0.29], 0.95, HOT[1], { d: 0.05 });
  }
  return pieces(K, G);
}

/** A spillway that empties over a lake of fire: black piers and a lip of bronze, `h` high, the fall in it down to y -0.5. Its foot is over the lava, its back at z `-deep`. */
export function buildSpillway(h, deep) {
  const [K, G] = trio(Math.round(h) + 110);
  const s = luck(Math.round(h), 1013);
  K.foot = 1;
  const rows = Math.round(h / 0.9);
  K.box(-1.4, -0.95, -deep, 1.4, h + 0.2, -0.32, B[0], { stuff: SKIN.STONE });
  for (const e of [-1, 1]) for (let k = 0; k < rows; k++) { const y = -0.95 + (k * (h + 1.2)) / rows; const o = (k % 2) * 0.05; block(K, Math.min(e * 1.16, e * (1.86 - o)), y, -deep, Math.max(e * 1.16, e * (1.86 - o)), y + (h + 1.2) / rows - 0.014, 0.28 - o, mix(stone(s, k + e * 20 + 30), 0x4a1a0c, clamp(0.5 - y * 0.16, 0, 0.5)), { b: 0.05, all: true }); }
  for (const e of [-1, 1]) for (const y of [0.9, h * 0.6]) { K.bar([e * 1.14, y, 0.29], [e * 1.9, y, 0.29], 0.09, 0.3, Z[2], { up: UP, stuff: SKIN.BRASS }); studs(K, [e * 1.3, y, 0.34], [e * 1.74, y, 0.34], front, 3, 0.045); }
  // The lip: a beast's jaw in bronze, the fire coming out between its teeth.
  block(K, -2.2, h, -deep, 2.2, h + 0.6, 0.42, stone(s, 90, 1), { b: 0.09, all: true });
  K.bar([-1.5, h - 0.06, 0.32], [1.5, h - 0.06, 0.32], 0.2, 0.2, Z[2], { up: UP, stuff: SKIN.BRASS });
  for (let k = 0; k < 6; k++) { const x = -1.05 + k * 0.42; loft(K, [ngon(5, 0.12, h - 0.12, { x, z: 0.36 }), ngon(5, 0.004, h - 0.62 - (k % 2) * 0.14, { x, z: 0.42 })], Z[3], { stuff: SKIN.BRASS, ends: '' }); }
  // The fall itself: ropes of it, white where it runs fastest.
  shell(G, 10, 12, (i, j) => { const t = j / 12; const u = i / 5 - 1; return [u * (1.08 - t * 0.06), h - 0.1 - t * (h + 0.4), -0.1 + Math.cos(u * 1.5) * 0.18 + Math.sin(i * 2.4 + j * 0.5) * 0.045 + t * 0.14]; }, null, { side: 1, smooth: 0.5, stuff: SKIN.BARE, paint: (i, j) => heatOf(clamp(0.92 - Math.abs(i / 5 - 1) * 0.62 + (hash3(i, j >> 2, Math.round(h), 1014) - 0.5) * 0.42 - j * 0.012, 0, 1)) });
  shell(G, 14, 2, (i, j) => { const a = (i / 14) * TAU; const r = [1.25, 0.9, 0][j] * (1 + 0.1 * Math.sin(i * 2.7)); return [Math.cos(a) * r, -0.4 + j * 0.05, 0.25 + Math.sin(a) * r * 0.5]; }, null, { wrap: true, smooth: 0.4, stuff: SKIN.BARE, paint: (i, j) => heatOf([0.45, 0.8, 1][j]) });
  return pieces(K, G);
}

/** A stack of the royal foundry behind the throne: `h` high on 2.3 by 3.2 m, fire behind three slots under its head. */
export function buildFoundryStack(seed, h) {
  const [K, G] = trio(seed * 79 + 120);
  const s = luck(seed, 1015);
  const n = Math.round(h / 1.1);
  for (let k = 0; k < n; k++) { const o = (k % 2) * 0.05 + (k / n) * 0.1; block(K, -1.12 + o, (k * h) / n, -1.6, 1.12 - o, ((k + 1) * h) / n - 0.014, 1.56 - o, stone(s, k), { b: 0.06, all: true }); }
  block(K, -1.24, h, -1.7, 1.24, h + 0.42, 1.68, stone(s, 40, 1), { b: 0.09, all: true });
  for (const y of [0.9, h - 0.55]) { K.bar([-1.16, y, 1.57], [1.16, y, 1.57], 0.1, 0.32, Z[2], { up: UP, stuff: SKIN.BRASS }); studs(K, [-0.9, y, 1.63], [0.9, y, 1.63], front, 5, 0.05); }
  for (let k = -1; k <= 1; k++) {
    const [a, b] = [h - 3.6 - (k ? 0 : 0.5), h - 1.15];
    K.of(SKIN.DARK).box(k * 0.56 - 0.2, a, 1.48, k * 0.56 + 0.2, b, 1.57, 0x120a0a);
    for (const e of [-1, 1]) K.bar([k * 0.56 + e * 0.21, a, 1.56], [k * 0.56 + e * 0.21, b, 1.56], 0.06, 0.09, stone(s, k + 50, 1), { up: front });
    for (let q = 0; q < 4; q++) G.next().box(k * 0.56 - 0.12, a + 0.08 + ((b - a) * q) / 4, 1.55, k * 0.56 + 0.12, a + ((b - a) * (q + 1)) / 4 - 0.03, 1.585, heatOf(0.72 - q * 0.17));
  }
  if (seed % 2) for (const x of [-0.6, 0.6]) loft(K, [ngon(8, 0.34, h + 0.42, { x }), ngon(8, 0.3, h + 1.5, { x }), ngon(8, 0.4, h + 1.56, { x }), ngon(8, 0.4, h + 1.8, { x })], (b) => [I[1], Z[1], I[2]][b], { stuff: SKIN.IRON, end: 0x100c0c });
  return pieces(K, G);
}

/* ------------------------------------------------ the throne ------------------------------------------------ */

/**
 * The Black Throne: three steps of black stone with a blood-red runner up them, a seat a giant could fill, its back cut to
 * points like the King's horned crown with his hammer burning in it, and wings of stone either side. Its middle is at the
 * origin, 13 by 8 m, 13 m high; the plinths of its two fires are at (±5.4, 2.4), 1 m up.
 */
export function buildBlackThrone() {
  const [K, G] = trio(131);
  const s = luck(9, 1016);
  // The steps, each laid in slabs, bronze along its nosing, runes in the riser.
  for (let k = 0; k < 3; k++) {
    const [w, d, z, y] = [6.5 - k * 1.2, 4 - k * 0.8, -k * 0.5, k * 0.4];
    const n = 8 - k;
    for (let q = 0; q < n; q++) block(K, -w + (q * 2 * w) / n + 0.01, y - (k ? 0 : 0.3), z - d, -w + ((q + 1) * 2 * w) / n - 0.01, y + 0.39, z + d - 0.03 - s(q, k + 1) * 0.02, stone(s, k * 9 + q, k === 2 ? 1 : 0), { b: 0.045, all: true });
    K.bar([-w, y + 0.34, z + d], [w, y + 0.34, z + d], 0.05, 0.1, Z[2], { up: UP, stuff: SKIN.BRASS });
    for (const e of [-1, 1]) {
      K.bar([e * w, y + 0.34, z - d], [e * w, y + 0.34, z + d], 0.05, 0.1, Z[2], { up: UP, stuff: SKIN.BRASS });
      studs(K, [e * 1.7, y + 0.34, z + d + 0.03], [e * (w - 0.2), y + 0.34, z + d + 0.03], front, 9 - k, 0.035);
      for (let q = 0; q < 6 - k; q++) glyph(G, (a, b, c) => [e * (2.2 + q * 0.72) + a, y + 0.03 + b, z + d - 0.022 + c], 0.24, Math.floor(s(q + k * 7, e + 3) * 12), HOT[1], { w: 0.13, d: 0.004 });
    }
  }
  // The runner: up the risers, over the treads, gold down its edges.
  const run = [[0.012, 6.2], [0.012, 4.03], [0.42, 4.03], [0.415, 2.73], [0.82, 2.73], [0.815, 1.43], [1.22, 1.43], [1.215, 0.1]];
  for (let k = 0; k < run.length - 1; k++) {
    const [[y0, z0], [y1, z1]] = [run[k], run[k + 1]];
    const out = Math.abs(y1 - y0) > 0.1 ? front : UP;
    const strip = (x0, x1, c, l) => { const q = out === UP ? [0, l, 0] : [0, 0, l]; K.next().face([[x0, y0 + q[1], z0 + q[2]], [x1, y0 + q[1], z0 + q[2]], [x1, y1 + q[1], z1 + q[2]], [x0, y1 + q[1], z1 + q[2]]], out, c, { stuff: SKIN.CLOTH }); };
    for (let q = 0; q < 6; q++) strip(-1.35 + q * 0.45, -0.9 + q * 0.45, mix(RED[1], RED[2], s(k, q + 11)), 0.012);
    for (const e of [-1, 1]) strip(Math.min(e * 1.22, e * 1.12), Math.max(e * 1.22, e * 1.12), AU[2], 0.02);
  }
  const top = 1.2;
  // The seat, a cushion on it, the hammer below.
  block(K, -1.7, top, -2.8, 1.7, top + 1.3, -0.02, stone(s, 40), { b: 0.07, all: true });
  block(K, -1.82, top + 1.02, -2.8, 1.82, top + 1.36, 0.1, stone(s, 41, 1), { b: 0.07, all: true });
  keyBand(K, [-1.5, top + 0.14, 0.0], [1, 0, 0], front, 3, 0.34, Z[2], { out: 0.05, back: B[0] });
  hammer(G, [0, top + 0.76, 0.0], 0.42, HOT[1], { d: 0.02 });
  shell(K, 12, 8, (i, j) => { const [u, v] = [i / 6 - 1, j / 4 - 1]; const e = Math.max(Math.abs(u) ** 4, Math.abs(v) ** 4); return [u * 1.42, top + 1.38 + 0.26 * (1 - e) ** 0.5 - 0.05 * Math.exp(-(u * u + v * v) * 6), -1.36 - v * 1.2]; }, null, { side: -1, stuff: SKIN.CLOTH, smooth: 0.8, paint: (i, j) => (i === 0 || j === 0 || i === 12 || j === 8 ? AU[1] : mix(RED[1], RED[3], 0.3 + Math.sin(i * 1.3) * Math.sin(j * 1.7) * 0.25)) });
  // Its arms, each ending in the stone head of a king before this one.
  for (const e of [-1, 1]) {
    const x = e * 1.98;
    block(K, x - 0.38, top, -2.9, x + 0.38, top + 2.62, 0.0, stone(s, e + 44, 0), { b: 0.07, all: true });
    block(K, x - 0.45, top + 2.62, -2.9, x + 0.45, top + 2.94, 0.16, stone(s, e + 47, 1), { b: 0.07, all: true });
    K.bar([x, top + 2.965, -2.7], [x, top + 2.965, 0.06], 0.5, 0.05, Z[3], { up: UP, stuff: SKIN.BRASS });
    studs(K, [x, top + 2.99, -2.4], [x, top + 2.99, -0.2], UP, 6, 0.05);
    K.in([x, top + 1.5, 0.02], { size: 1.02 }, () => dwarfHead(K, { stone: B[3], hair: B[4], metal: Z[3], helm: B[2], beard: 1.1, plaits: 3, relief: true }));
    for (let k = 0; k < 3; k++) glyph(G, (a, b, c) => [e * 2.375 + e * c, top + 0.6 + k * 0.62 + b, -1.4 - a * e], 0.48, Math.floor(s(k, e + 21) * 12), HOT[1], { w: 0.15, d: 0.006 });
  }
  // The back: slab on slab, narrowing to a point; the great seal in it and the hammer alight.
  const back = [[2.2, 0, 1.9], [2.14, 1.9, 3.7], [2.18, 3.7, 5.5], [2.1, 5.5, 7.1], [1.72, 7.1, 8.2], [1.06, 8.2, 9.3]];
  for (const [k, [w, y0, y1]] of back.entries()) for (const e of [-1, 1]) { const m = (k % 2 ? 0.34 : -0.34) * w; block(K, e < 0 ? -w : m + 0.01, top + y0, -3.32, e < 0 ? m - 0.01 : w, top + y1 - 0.02, -2.5, stone(s, k * 2 + e + 60, k % 2), { b: 0.06, all: true }); }
  loft(K, [rect(1.5, 0.7, top + 9.28, 0.06, 0, -2.9), rect(1.1, 0.6, top + 9.8, 0.06, 0, -2.9), rect(0.5, 0.36, top + 10.7, 0.04, 0, -2.9), rect(0.02, 0.02, top + 11.9, 0.004, 0, -2.9)], (b) => [B[3], Z[2], Z[4]][b], { stuff: SKIN.BRASS });
  const seal = (r, z) => ngon(8, r, 0, { spin: 0.5 }).map(([a, , b]) => [a, top + 5.1 + b, z]);
  loft(K, [seal(1.86, -2.52), seal(1.86, -2.36), seal(1.6, -2.26)], Z[2], { stuff: SKIN.BRASS, ends: '' });
  loft(K, [seal(1.6, -2.26), seal(1.5, -2.42)], I[1], { stuff: SKIN.IRON, end: 0x120c10 });
  for (let k = 0; k < 8; k++) { const [a, , b] = polar(((k + 0.5) / 8) * TAU, 1.72); K.of(SKIN.BRASS).orb([a, top + 5.1 + b, -2.3], [0.1, 0.1, 0.08], Z[4], { rows: 4, sides: 7 }); }
  hammer(K, [0, top + 5.14, -2.44], 2.0, AU[2], { d: 0.12, stuff: SKIN.BRASS });
  hammer(G, [0, top + 5.17, -2.33], 1.72, HOT[1], { d: 0.05 });
  K.of(SKIN.BRASS).turn([0, top + 8.6, -2.5], 'z', [[0.5, 0], [0.5, 0.08, Z[2]], [0.36, 0.16, Z[3]], [0.34, 0.08, I[0], SKIN.IRON], [0, 0.08, I[0], SKIN.IRON]], { sides: 8 });
  G.next().orb([0, top + 8.6, -2.4], [0.26, 0.26, 0.14], HOT[2], { rows: 5, sides: 8 });
  for (const y of [1.55, 7.2]) { K.bar([-2.1, top + y, -2.47], [2.1, top + y, -2.47], 0.07, 0.24, Z[2], { up: UP, stuff: SKIN.BRASS }); studs(K, [-1.9, top + y, -2.43], [1.9, top + y, -2.43], front, 9, 0.05); }
  // The wings, higher the further out, each blade bound in bronze and shod with a horn of gold.
  for (const e of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = e * (2.68 + k * 0.84);
    const h = 5.8 + k * 1.17;
    const lean = e * (0.12 + k * 0.1);
    const ring = (t, o) => rect(0.8 * o, 1.08 * o, top + h * t, 0.12, x + lean * t, -2.9 - k * 0.08);
    const m = 4;
    for (let q = 0; q < m; q++) loft(K, [ring((q + 0.006) / m, 0.93), ring((q + 0.03) / m, 1 - (q % 2) * 0.03), ring((q + 0.97) / m, 1 - (q % 2) * 0.03), ring((q + 0.994) / m, 0.93)], (b, j) => shade(stone(s, k * 4 + q + e * 13 + 90, k === 1 ? 1 : 0), j % 2 ? 1.1 : 1), { ends: 'ab' });
    loft(K, [ring(1, 1.05), ring(1.012, 1.14), ring(1.05, 1.14), ring(1.062, 1.02)], Z[2], { stuff: SKIN.BRASS, ends: 'ab' });
    limb(K, along((t) => [x + lean + e * Math.sin(t * 1.7) * (0.3 + k * 0.1), top + h * 1.05 + t * (1.5 + k * 0.2), -2.95 + Math.sin(t * 2.4) * 0.16], 9), (t) => 0.3 * (1 - t) ** 0.75 + 0.012, null, { sides: 7, stuff: SKIN.BRASS, smooth: 0.6, paint: (t, q, i) => mix(AU[1], AU[3], clamp(t * 0.8 + (i % 2) * 0.12, 0, 1)) });
    // A seam of fire up the front of each.
    for (let q = 0; q < 5; q++) { const [a, b] = [0.24 + q * 0.13, 0.35 + q * 0.13]; const z = -2.9 - k * 0.08 + 0.552; G.next().face([[x + lean * a - 0.055, top + h * a, z], [x + lean * a + 0.055, top + h * a, z], [x + lean * b + 0.055, top + h * b, z], [x + lean * b - 0.055, top + h * b, z]], front, HOT[q % 2 ? 1 : 0]); }
  }
  // Cloth down the front of the wings, his hammer on it in gold.
  for (const e of [-1, 1]) {
    const [cx, w, y1, long] = [e * 3.45, 1.24, top + 6.3, 4.9];
    const z = (u, t) => -2.2 + Math.sin(u * 9 + t * 2.6 + e) * 0.05 * (0.2 + t) + Math.sin(t * Math.PI) * 0.12;
    K.cloth(10, 12, (i, j) => { const [u, t] = [i / 10 - 0.5, j / 12]; const cut = j === 12 ? (0.5 - Math.abs(u)) * 0.9 : 0; return [cx + u * w, y1 - t * long - cut, z(u, t)]; }, (i, j) => (i === 0 || i === 9 ? AU[2] : j === 0 || j === 11 ? AU[1] : mix(RED[1], RED[2], 0.3 + s(i, 31) * 0.6)), { out: front, seams: true });
    K.bar([cx - 0.76, y1 + 0.04, -2.16], [cx + 0.76, y1 + 0.04, -2.16], 0.12, 0.12, Z[2], { stuff: SKIN.BRASS });
    for (const q of [-1, 1]) K.of(SKIN.BRASS).orb([cx + q * 0.78, y1 + 0.04, -2.16], 0.1, Z[4], { rows: 4, sides: 7 });
    hammer(K, [cx, y1 - 1.9, -2.06], 1.0, AU[3], { d: 0.03, stuff: SKIN.BRASS });
  }
  // The plinths of the fires.
  for (const e of [-1, 1]) { loft(K, [rect(1.9, 1.9, 0.36, 0.3, e * 5.4, 2.4), rect(1.9, 1.9, 0.72, 0.3, e * 5.4, 2.4), rect(1.6, 1.6, 0.8, 0.26, e * 5.4, 2.4), rect(1.6, 1.6, 1.0, 0.26, e * 5.4, 2.4)], (b) => [stone(s, 120, 1), Z[2], stone(s, 122, 1)][b], { end: B[3] }); }
  return pieces(K, G);
}

/** The ward stone in the lintel of a gate, cut in facets; lit or dark by the colour it is drawn with. */
export function buildWardStone() {
  const [K] = trio(141);
  K.of(SKIN.BARE);
  const ring = (r, y, o) => Array.from({ length: 6 }, (_, k) => [Math.cos(((k + o) / 6) * TAU) * r, y, Math.sin(((k + o) / 6) * TAU) * r]);
  loft(K, [ring(0.02, -0.5, 0), ring(0.3, -0.2, 0), ring(0.42, 0.02, 0.5), ring(0.3, 0.24, 0), ring(0.02, 0.5, 0)], (b, j) => shade(0xffffff, 0.62 + 0.38 * hash3(b, j, 1, 1017)), { stuff: SKIN.BARE });
  return pieces(K);
}
