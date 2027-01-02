import { RNG, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { Cutter, arc, go, partsOf } from './cutKit.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { TAU, along, blobby, limb, noise3, polar, shell, stonesRound } from './formKit.js';
import { carve } from './carveKit.js';
import { buildCoral } from './gidraGrowth.js';

/**
 * The great things of Gidra, one of each: what a hunter steers by. The four great trees and the Mother Cap are in
 * gidraTrees.js. Each is built where its own middle is, standing on y 0 and rooted below it.
 */

/** The Heartstone: a heart of red crystal held in a claw of black rock, on the isle in the mountain's lake. */
export function buildHeartstone() {
  const B = new Joiner(901);
  const S = new Cutter();
  const G = new Cutter();
  const R = [0x2c2a34, 0x484654, 0x6c6a7c];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    const h = 5.2 + (k % 3) * 1.5;
    limb(B, [polar(a, 3.2, -1), polar(a + 0.1, 3.9, h * 0.34), polar(a + 0.24, 3.0, h * 0.74), polar(a + 0.34, 1.5, h)], (t, q) => 1.0 * (1 - t) ** 0.8 * (1 + Math.sin(q * 3 + k) * 0.12) + 0.04, null, { sides: 9, smooth: 0.45, paint: (t, q, i, j) => shade(mix(R[0], R[2], Math.cos(q) * 0.4 + 0.4), 0.86 + hash3(i, j, k, 902) * 0.28) });
  }
  const P = [0x9c0e2a, 0xe63a4a, 0xffb0a0];
  const at = [0, 5.4, 0];
  for (let k = 0; k < 15; k++) {
    const y = k === 0 ? 1 : k === 1 ? -1 : 0.86 - (k / 15) * 1.7;
    const a = k * 2.399;
    const w = Math.sqrt(Math.max(0.02, 1 - y * y));
    const d = [Math.cos(a) * w, y, Math.sin(a) * w];
    (k % 2 ? S : G).crystal(go(at, d, 0.2), d, k < 2 ? 3.1 : 2.0 + hash3(k, 1, 3, 903) * 0.7, k < 2 ? 1.0 : 0.72, (t, s) => mix(mix(P[0], P[1], t * 1.3), P[2], clamp(t * 1.5 - 0.7, 0, 1) + (s === 1 ? 0.18 : 0)), { seed: 30 + k, bands: 3, tip: P[2] });
  }
  for (let k = 0; k < 11; k++) {
    const a = k * 2.3;
    (k % 2 ? G : S).crystal(polar(a, 4.3 + (k % 3) * 0.5, -0.2), [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.7 + (k % 4) * 0.34, 0.2, (t) => mix(P[0], P[1], t), { seed: 60 + k, tip: P[2] });
  }
  stonesRound(B, 4.6, 16, 0.6, R, 904);
  return [...pieces(B), ...partsOf(S, G)];
}

/** The First Prism: a spire of lilac crystal seen from every corner of the Reach, its fallen brother beside it. */
export function buildFirstPrism() {
  const S = new Cutter();
  const G = new Cutter();
  const P = [0x5c3cb8, 0x9278e8, 0xe0d4ff];
  const I = [0x3a6cc0, 0x7cb8f0, 0xdcf4ff];
  const tone = (Q) => (t, s) => mix(mix(Q[0], Q[1], clamp(t * 1.6, 0, 1)), Q[2], clamp(t * 1.5 - 0.62, 0, 1) * 0.86 + (s === 2 ? 0.18 : 0));
  S.crystal([0, -2, 0], [0.06, 1, -0.05], 25, 3.1, tone(P), { seed: 5, bands: 9, tip: P[2], sides: 7 });
  G.crystal([2.2, -1.5, 1.4], [0.28, 1, 0.2], 14, 1.5, tone(I), { seed: 6, bands: 6, tip: I[2] });
  S.crystal([-2.5, -1.5, 1.2], [-0.34, 1, 0.16], 15.5, 1.8, tone(P), { seed: 7, bands: 6, tip: P[2] });
  G.crystal([-1.2, -1.5, -2.6], [-0.14, 1, -0.4], 11, 1.3, tone(P), { seed: 8, bands: 5, tip: P[2] });
  S.crystal([2.3, -1.5, -2.2], [0.42, 1, -0.3], 10.5, 1.4, tone(I), { seed: 9, bands: 5, tip: I[2] });
  // The brother, broken across the clearing.
  S.crystal([7.5, 0.7, 5.5], [0.8, 0.07, -0.66], 9, 1.35, tone(P), { seed: 12, bands: 5, tip: P[2] });
  for (let k = 0; k < 26; k++) {
    const a = k * 2.399;
    const r = 4.2 + (k % 5) * 1.5;
    const len = 1 + hash3(k, 1, 7, 905) * 3.2 * (1 - (r - 4) / 10);
    (k % 3 ? S : G).crystal(polar(a, r, -0.3), [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], len, len * 0.15 + 0.06, tone(k % 2 ? P : I), { seed: 20 + k, bands: 3, tip: k % 2 ? P[2] : I[2] });
    S.lump(polar(a + 0.5, r * 0.96, 0), 0.4 + hash3(k, 2, 7, 905) * 0.5, k % 2 ? 0x9088ac : 0xb4a8d0, { n: 8, seed: k });
  }
  return partsOf(S, G);
}

/** The Jade Gate: an arch the river left behind, as high as the towers round it, gone green. */
export function buildJadeGate() {
  const B = new Joiner(911);
  const C = [0x6c7a6c, 0x93a090, 0xbcc6b4];
  const M = [0x2f6e36, 0x4f9444, 0x78b45a];
  const field = (x, y, z) => {
    const n = (noise3(x * 0.34, y * 0.3, z * 0.34, 912) - 0.5) * 2.4 + Math.sin(y * 2.1 + x * 0.3) * 0.16;
    // An arch in the x-y plane: an ellipse's ring, thick at its feet and thin over the top.
    const e = Math.hypot(x / 7.6, Math.max(0, y) / 10.4);
    const thick = 2.3 - clamp(y / 11, 0, 1) * 0.7;
    const ring = Math.abs(e - 1) * 8.6 - thick;
    return Math.hypot(Math.max(0, ring), Math.abs(z) * 0.9) - (ring < 0 ? thick * 0.95 : 1.1) + n * 0.5 + (ring < 0 ? ring * 0.2 : 0);
  };
  carve(B, field, [-12, -1.2, -4.4, 12, 14.4, 4.4], {
    step: 0.72, smooth: 0.45, seed: 913, stuff: SKIN.STONE,
    color: (p, n) => {
      const c = mix(C[0], C[2], clamp(0.34 + p[1] * 0.035 + (noise3(p[0], p[1] * 2.4, p[2], 914) - 0.5) * 0.9, 0, 1));
      const green = n[1] * 0.9 + (noise3(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5, 915) - 0.5) * 1.3;
      return green > 0.34 ? M[Math.floor(hash3(Math.round(p[0] * 2), Math.round(p[1] * 2), Math.round(p[2] * 2), 916) * 3)] : c;
    },
  });
  // Vines let down from its crown.
  const L = B.of(SKIN.LEAF);
  for (let k = 0; k < 30; k++) {
    const x = (hash3(k, 1, 1, 917) - 0.5) * 11;
    const z = (hash3(k, 2, 1, 917) - 0.5) * 3;
    let y = 10.4 * Math.sqrt(Math.max(0, 1 - (x / 7.6) ** 2)) - 1.7;
    const end = y - 1.4 - hash3(k, 3, 1, 917) * 4;
    for (let q = 0; y > Math.max(0.6, end); q++, y -= 0.34) {
      const a = q * 2.4 + k;
      L.leaf({ at: [x + Math.sin(q * 0.6 + k) * 0.08, y, z], yaw: a, up: -0.4, down: -1.3, len: 0.5, w: [0.1, 0.17, 0.06], color: M[(q + k) % 3] });
    }
  }
  stonesRound(B, 8.2, 20, 0.7, C, 918, { squash: 0.5 });
  return pieces(B);
}

/** Old Breath: the cone of a great spring, ringed in every colour hot water paints stone. Its steam is in gidraAir.js. */
export function buildOldBreath() {
  const B = new Joiner(921);
  const G = new Joiner(922);
  const C = [0xb8482c, 0xe2803a, 0xf0c070, 0xf8ecd4, 0xffffff];
  const line = [[6.4, -0.4], [5.4, 0.3], [4.5, 0.55], [4.3, 1.0], [3.3, 1.35], [3.1, 1.95], [2.2, 2.4], [1.9, 3.3], [1.3, 3.7], [1.15, 4.3], [0.86, 4.35], [0.6, 3.5], [0.4, 2.6]];
  shell(B, 26, line.length - 1, (i, j) => {
    const a = (i / 26) * TAU;
    const w = line[j][0] * (1 + Math.sin(a * 5 + j * 0.3) * 0.08 + Math.sin(a * 11 + j) * 0.035);
    return [Math.cos(a) * w, line[j][1] + Math.sin(a * 3) * 0.07 * j * 0.3, Math.sin(a) * w];
  }, null, {
    wrap: true, smooth: 0.65, stuff: SKIN.STONE,
    paint: (i, j) => shade(mix(C[clamp(Math.floor(j / 2.6), 0, 4)], C[clamp(Math.floor(j / 2.6) + 1, 0, 4)], ((j / 2.6) % 1) * 0.8 + hash3(i, j, 1, 923) * 0.3), j > 10 ? 0.5 : 0.94 + (i % 3) * 0.05),
  });
  // Pools caught on its ledges.
  for (let k = 0; k < 9; k++) {
    const a = k * 0.72;
    const r = k % 2 ? 4.0 : 2.86;
    const y = k % 2 ? 1.04 : 1.99;
    G.face(Array.from({ length: 9 }, (_, i) => go(polar(a, r, y), polar((i / 9) * TAU, 0.44 + (k % 3) * 0.08), 1)), [0, 1, 0], k % 2 ? 0x2fb4cc : 0x7ee0dc, { stuff: SKIN.BARE });
  }
  stonesRound(B, 6.5, 22, 0.34, [C[3], C[4], C[2]], 924);
  return pieces(B, G);
}

/** The Anvil: columns of black basalt drawn together into one block, flat as a smith left it. */
export function buildAnvil() {
  const S = new Cutter();
  const G = new Cutter();
  const rad = 0.82;
  for (let q = -9; q <= 9; q++) for (let r = -9; r <= 9; r++) {
    const x = rad * 1.74 * (q + r / 2);
    const z = rad * 1.51 * r;
    const j = hash3(q, r, 5, 931);
    // An anvil from above: a long block with a horn to the east.
    const body = Math.max(Math.abs(x + 1.5) / 7.4, Math.abs(z) / 4.1);
    const horn = x > 4 ? Math.hypot((x - 5) / 7, z / (3.3 - (x - 5) * 0.34)) : 9;
    const d = Math.min(body, horn);
    if (d > 1.45 + j * 0.16) continue;
    const top = d < 1 ? (x > 6 ? 8.6 - (x - 6) * 0.16 : 9.4) + (j - 0.5) * 0.5 : (1.6 - d) * 9 * j + 0.3;
    const c = mix(0x343a44, 0x5c636f, hash3(q, r, 6, 931));
    const hex = Array.from({ length: 6 }, (_, k) => [x + Math.cos((k + 0.5) * (TAU / 6)) * rad * 0.98, z + Math.sin((k + 0.5) * (TAU / 6)) * rad * 0.98]);
    let y = -1;
    while (y < top - 0.05) {
      let y1 = Math.min(top, y + 1.1 + hash3(q * 7, r + Math.round(y * 5), 7, 931) * 1.5);
      if (top - y1 < 0.4) y1 = top;
      const end = y1 >= top - 0.05;
      S.slab(hex, y, y1, end ? (d < 0.9 ? mix(0x8c94a0, 0xb4bcc6, j) : j > 0.5 ? 0x6e8a48 : shade(c, 1.4)) : shade(c, 0.6), (k) => shade(c, [1.16, 0.84, 0.66, 0.78, 1, 1.24][k % 6]), { bevel: 0.07 });
      y = y1;
    }
    // Fire still in the seams, low down.
    if (j > 0.87 && d > 0.9 && d < 1.2) G.flat([0, 1, 2, 3].map((k) => [x + Math.cos(k * 1.57 + 0.78) * rad * 0.5, top + 0.02, z + Math.sin(k * 1.57 + 0.78) * rad * 0.5]), [0, 1, 0], 0xff8a3a);
  }
  return partsOf(S, G);
}

const OLD = { lo: 0xa4946e, mid: 0xd2c4a0, hi: 0xf2e8d0, pit: 0x2c241c };
const bone = (seed) => (t, q, k, j) => mix(mix(OLD.lo, OLD.hi, Math.cos(q) * 0.42 + 0.5), 0x7c7a5c, hash3(j, k, seed, 941) > 0.84 ? 0.32 : 0.04);

/** The Fifth Head: the skull of a hydra half out of the dunes, its jaw on the sand, big enough to walk through. Faces +z. */
export function buildHydraSkull() {
  const B = new Joiner(942);
  const nu = 22;
  // From the back of the skull to the nose: how wide, how high its roof and floor, and where along.
  const ribs = [[-7, 1.6, 3.4, 1.6], [-6, 3.2, 5.1, 1.0], [-4.4, 4.2, 6.4, 0.8], [-2.6, 4.5, 6.9, 0.9], [-0.8, 4.1, 6.5, 1.4], [1.0, 3.3, 5.5, 1.7], [3.0, 2.7, 4.7, 1.8], [5.2, 2.4, 4.1, 1.8], [7.2, 2.1, 3.7, 1.8], [8.8, 1.4, 3.1, 1.9], [9.5, 0.3, 2.5, 2.1]];
  const at = (i, j) => {
    const [z, w, hi, lo] = ribs[j];
    const a = (i / nu) * TAU;
    const s = Math.sin(a);
    const brow = j >= 3 && j <= 5 ? Math.max(0, Math.cos((a - 0.95) * 3)) * 0.5 * (Math.cos(a) > 0 ? 1 : 0) + Math.max(0, Math.cos((Math.PI - a - 0.95) * 3)) * 0.5 * (Math.cos(a) < 0 ? 1 : 0) : 0;
    return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * w, (hi + lo) / 2 + ((hi - lo) / 2) * Math.sign(s) * Math.abs(s) ** 0.85 + brow, z + Math.sin(a * 2) * 0.14];
  };
  const eye = (i, j) => (j === 4 || j === 5) && [1, 2, nu / 2 - 3, nu / 2 - 2].includes(i);
  const cheek = (i, j) => (j === 2 || j === 3) && [0, nu - 1, nu / 2 - 1, nu / 2].includes(i);
  const nose = (i, j) => j === 8 && [3, 4, nu / 2 - 5, nu / 2 - 4].includes(i);
  const hole = (i, j) => eye(i, j) || cheek(i, j) || nose(i, j);
  const paint = (i, j, p) => shade(mix(mix(OLD.lo, OLD.hi, clamp((p[1] - 1) / 5, 0, 1)), 0x8a866a, hash3(i, j, 1, 943) > 0.8 ? 0.34 : 0), 0.9 + hash3(i, j, 2, 943) * 0.16);
  shell(B, nu, ribs.length - 1, at, (i, j) => (hole(i, j) ? null : 0xffffff), { wrap: true, smooth: 0.6, side: -1, paint });
  shell(B, nu, ribs.length - 1, (i, j) => {
    const p = at(i, j);
    const m = (ribs[j][2] + ribs[j][3]) / 2;
    return [p[0] * 0.88, m + (p[1] - m) * 0.86, p[2] * 0.97];
  }, (i, j) => (hole(i, j) ? null : 0xffffff), { wrap: true, smooth: 0.6, side: 1, paint: (i, j, p) => shade(OLD.pit, 1 + clamp(p[1] / 7, 0, 1) * 0.9) });
  // Rims round the eyes, cheekbones, and horns swept back.
  for (const s of [-1, 1]) {
    limb(B, arc([s * 3.5, 4.3, -1.3], [s * 4.5, 6.2, 0.2], [s * 2.6, 5.7, 2.3], 7), (t) => 0.42 - Math.abs(t - 0.4) * 0.3, null, { sides: 7, paint: bone(3) });
    limb(B, arc([s * 4.3, 2.6, -3.6], [s * 4.9, 2.2, -0.6], [s * 3, 2.6, 2.4], 7), (t) => 0.46 - t * 0.12, null, { sides: 7, paint: bone(4) });
    limb(B, arc([s * 2.9, 6.1, -4.2], [s * 6.0, 9.6, -7.2], [s * 5.4, 10.6, -12.4], 13), (t, q) => 0.95 * (1 - t) ** 0.75 * (1 + Math.sin(t * 40) * 0.05) + 0.03, null, { sides: 10, paint: (t, q, k, j) => shade(mix(0x4c4434, 0xc0ac84, t * 0.8 + Math.cos(q) * 0.16), k % 2 ? 0.9 : 1.05) });
    limb(B, arc([s * 4.1, 4.9, -5.2], [s * 6.4, 5.6, -7], [s * 6.9, 6.6, -9.6], 9), (t) => 0.52 * (1 - t) ** 0.8 + 0.03, null, { sides: 8, paint: (t, q, k) => shade(mix(0x54492e, 0xc8b48c, t), k % 2 ? 0.9 : 1.05) });
    // Teeth of the upper jaw.
    for (let k = 0; k < 9; k++) {
      const z = 0.4 + k * 1.0;
      const w = 3.1 - k * 0.2 - (k > 6 ? (k - 6) * 0.5 : 0);
      const len = k === 6 || k === 3 ? 2.1 : 0.9 + (k % 3) * 0.24;
      limb(B, arc([s * w, 2.1, z], [s * (w + 0.16), 2.0 - len * 0.5, z + 0.1], [s * (w - 0.1), 2.0 - len, z - 0.14], 4), (t) => (len > 2 ? 0.36 : 0.24) * (1 - t) ** 0.7 + 0.02, null, { sides: 6, paint: (t) => mix(0xe0d2ac, 0xfffaf0, t) });
    }
    // The jaw, lying open on the sand.
    limb(B, arc([s * 4.2, 1.4, -4.6], [s * 4.0, 0.1, 2], [s * 1.5, 0.3, 11.2], 11), (t, q) => (0.72 - t * 0.28) * (1 + Math.abs(Math.cos(q)) * 0.3), null, { sides: 9, paint: bone(5) });
    for (let k = 0; k < 7; k++) {
      const t = 0.34 + k * 0.1;
      const p = [s * (4.2 * (1 - t) ** 2 + 2 * 4.0 * t * (1 - t) + 1.5 * t * t), 0.75, -4.6 * (1 - t) ** 2 + 4 * t * (1 - t) + 11.2 * t * t];
      limb(B, [p, go(p, [s * 0.1, 0.6, 0], 1), go(p, [0, 1 + (k % 3) * 0.34, -0.14], 1)], (q) => 0.24 * (1 - q) ** 0.7 + 0.02, null, { sides: 6, paint: (q) => mix(0xe0d2ac, 0xfffaf0, q) });
    }
  }
  limb(B, [[-1.6, 0.3, 11], [0, 0.45, 11.9], [1.6, 0.3, 11]], 0.5, null, { sides: 8, paint: bone(6) });
  stonesRound(B, 7.2, 12, 0.5, [0xd8c8a0, 0xe8dcc0], 944);
  return pieces(B);
}

/** The Long Ribs: the spine and ribs of the same beast, a hall of bone to walk down. It lies along x. */
export function buildLongRibs() {
  const B = new Joiner(951);
  const n = 11;
  for (let k = -2; k < n + 3; k++) {
    const x = (k - (n - 1) / 2) * 3.0;
    const end = 1 - Math.abs(k - (n - 1) / 2) / 12;
    const y = 7.6 * (k < 0 || k >= n ? end * 0.5 : end) - (k % 4 === 3 ? 0.3 : 0);
    const c = [x, k < 0 || k >= n ? y * 0.4 : y, Math.sin(k * 0.8) * 0.3];
    blobby(B, c, [1.1, 0.74 * end + 0.14, 0.72 * end + 0.12], null, { sides: 11, rows: 6, smooth: 0.6, paint: (i, j) => shade(mix(OLD.lo, OLD.hi, j / 6), 0.92 + hash3(i, j, k + 5, 952) * 0.14) });
    limb(B, [go(c, [0, 0.5, 0], 1), go(c, [0.5, 1.9 * end + 0.4, 0], 1)], (t) => 0.4 * (1 - t * 0.66), null, { sides: 7, paint: bone(7) });
    if (k < 0 || k >= n) continue;
    for (const s of [-1, 1]) {
      const cut = hash3(k, s, 3, 953) > 0.82 ? 0.56 : 1;
      const w = 5.6 * end;
      const at = (t) => [x + Math.sin(t * 2) * 0.5, y * (1 - t ** 2.2) - t ** 6 * 0.9 + Math.sin(t * Math.PI) * 0.6, c[2] + s * (0.4 + Math.sin(t * 2.0) * w)];
      limb(B, along((t) => at(t * cut), 12), (t, q) => 0.44 * end * (1 - t * 0.5) * (1 + Math.abs(Math.cos(q)) * 0.3), null, { sides: 8, paint: bone(8 + k), capB: OLD.pit });
    }
  }
  return pieces(B);
}

/** The Leaning Tors: four stacks of granite on one hill, each leaning on the next. */
export function buildLeaningTors() {
  const B = new Joiner(961);
  const rock = [0x858084, 0xa8a29e, 0xcac4ba];
  const rng = new RNG(962);
  for (const [X, Z, n, w, lean] of [[0, 0, 8, 2.8, [0.2, 0.06]], [6, 2.6, 6, 2.3, [-0.34, -0.1]], [-5.4, 3.4, 6, 2.2, [0.26, -0.22]], [0.8, -6.2, 7, 2.3, [-0.04, 0.3]]]) {
    let [x, y, z] = [X, -0.6, Z];
    for (let k = 0; k < n; k++) {
      const r = w * (1 - (k / n) * 0.3) * rng.range(0.84, 1.14);
      const t = w * rng.range(0.36, 0.56);
      blobby(B, [x, y + t / 2, z], [r, t * 0.6, r * rng.range(0.7, 0.9)], null, {
        sides: 15, rows: 7, spin: rng.range(0, 6), smooth: 0.5, bump: (d) => Math.min(1.14, 0.84 / Math.max(0.62, Math.abs(d[1]))) * (1 + Math.sin(d[0] * 5 + k) * 0.05 + Math.sin(d[2] * 9) * 0.02),
        paint: (i, j) => {
          const c = mix(rock[0], rock[2], clamp(j / 7 + (hash3(i, j, k, 963) - 0.5) * 0.5, 0, 1));
          return j > 5 && hash3(i, k, 1, 964) > 0.46 ? mix(c, 0x84944c, 0.6) : j < 2 ? shade(c, 0.72) : c;
        },
      });
      y += t * 0.94;
      x += lean[0] * w * 0.5 + rng.range(-0.16, 0.16) * w;
      z += lean[1] * w * 0.5 + rng.range(-0.16, 0.16) * w;
    }
  }
  stonesRound(B, 8, 20, 0.7, rock, 965);
  return pieces(B);
}

/** The Coral Throne: a seat the sea grew, under a fan as wide as a sail, with every kind of coral at its arms. */
export function buildCoralThrone() {
  const B = new Joiner(971);
  const P = [0xc84c6a, 0xf08898, 0xffd8d2];
  const at = (i, j) => {
    const a = (i / 30 - 0.5) * 2.9;
    const r = 2.0 + (j / 9) * (6.2 + Math.sin(i * 1.7) * 0.5 + Math.sin(i * 0.6) * 0.8);
    return [Math.sin(a) * r, Math.cos(a) * r + 1.2, -1.6 - (j / 9) ** 2 * 1.3 + Math.sin(i * 0.9) * 0.24];
  };
  for (const side of [1, -1]) shell(B, 30, 9, at, (i, j) => (j > 2 && hash3(i, j, 4, 972) < 0.13 ? null : 0xffffff), { side, smooth: 0.5, paint: (i, j) => shade(mix(mix(P[0], P[1], j / 5), P[2], clamp(j / 4.5 - 1, 0, 1)), i % 2 ? 0.8 : 1.06) });
  for (let k = 0; k < 11; k++) limb(B, along((t) => go(at(k * 3, t * 9), [0, 0, 0.1], 1), 6), (t) => 0.24 * (1 - t * 0.66), null, { sides: 6, paint: (t) => mix(P[0], P[2], t * 0.9) });
  // The seat and its steps.
  for (const [y, r, d] of [[0.1, 4.6, 0.9], [0.8, 3.5, 0.8], [1.5, 2.3, 0.8]]) blobby(B, [0, y, 0.4], [r, d, r * 0.84], null, { sides: 22, rows: 8, smooth: 0.6, bump: (q) => Math.min(1.1, 0.8 / Math.max(0.66, Math.abs(q[1]))) * (1 + Math.sin(q[0] * 9) * 0.04 + Math.sin(q[2] * 11) * 0.03), paint: (i, j) => mix(0xe0a090, 0xffeade, clamp(j / 8 + (i % 2) * 0.1, 0, 1)) });
  return pieces(B);
}

/** What stands round the throne: placed beside it, so each is its own small model. */
export const throneCorals = () => [buildCoral(31, 'branch', 'flame', 3.2), buildCoral(32, 'pipes', 'violet', 2.6), buildCoral(33, 'brain', 'sea', 2.2), buildCoral(34, 'branch', 'white', 3.4), buildCoral(35, 'fan', 'violet', 3)];

/* ------------------------------------------------------------ the ways into the raids ------------------------------------------------------------ */
// Each has a rune gate standing in it, twelve metres wide and ten high, with its middle five metres behind the landmark's own.

/** The Cracked Brow: a brow of pale rock as big as a hill, split from the top to the ground, and all seven colours in the split. */
export function buildCrackedBrow() {
  const B = new Joiner(951);
  const S = new Cutter();
  const G = new Cutter();
  const C = [0x6c6288, 0x9a90b8, 0xcac2de];
  const field = (x, y, z) => {
    const n = (noise3(x * 0.3, y * 0.34, z * 0.3, 952) - 0.5) * 2.2 + (noise3(x * 0.9, y * 0.9, z * 0.9, 953) - 0.5) * 0.7;
    const dome = (Math.hypot(x / 14.4, Math.max(0, y) / 12.6, (z + 10) / 6.4) - 1) * 6.4;
    // The ridge over each eye, and the eye, shut.
    const ridge = Math.hypot((Math.abs(x) - 9.8) * 0.4, (y - 7.4 + (Math.abs(x) - 9) ** 2 * 0.07) * 0.8, z + 5.2) - 1.5;
    const join = Math.max(0, 2.2 - Math.abs(dome - ridge)) ** 2 / 8.8;
    const split = 6.7 - y * 0.16 + Math.sin(y * 1.1) * 0.5 - Math.abs(x + Math.sin(y * 0.6) * 0.5);
    const back = z + 11.4 - Math.max(0, y - 6) * 0.3;
    return Math.max(Math.min(dome, ridge) - join + n * 0.5, Math.min(split, back + 2));
  };
  carve(B, field, [-16, -1.2, -17, 16, 14.6, -2.4], {
    step: 0.78, smooth: 0.3, seed: 954, stuff: SKIN.STONE,
    color: (p, n) => {
      const c = mix(C[0], C[2], clamp(0.26 + p[1] * 0.04 + n[1] * 0.26 + (noise3(p[0] * 0.7, p[1] * 2, p[2] * 0.7, 955) - 0.5) * 0.8, 0, 1));
      return Math.abs(p[0]) < 7.6 && p[2] > -12 ? mix(c, 0x54407c, 0.4) : c;
    },
  });
  const HUE = [[0x8c2230, 0xe85a5a, 0xffc0b0], [0x9a4a18, 0xf0964a, 0xffdca8], [0x94741c, 0xe8c04c, 0xfff0b4], [0x2a6c3c, 0x62c478, 0xcaf4c8], [0x28608c, 0x60b4e4, 0xd0f0ff], [0x343c94, 0x7480e8, 0xd4d8ff], [0x5e2c90, 0xa86ae4, 0xecd0ff]];
  for (let k = 0; k < 42; k++) {
    const s = k % 2 ? 1 : -1;
    const y = (k / 42) * 7.6;
    const P = HUE[k % 7];
    const x = s * (7 - y * 0.16 + hash3(k, 1, 5, 956) * 0.7);
    const len = 1.1 + hash3(k, 2, 5, 956) * 1.5;
    (k % 3 === 0 ? G : S).crystal([x, y - 0.1, -6.2 - hash3(k, 3, 5, 956) * 5], [-s * 0.42, 0.72, 0.42], len, len * 0.17 + 0.06, (t) => mix(mix(P[0], P[1], t * 1.4), P[2], clamp(t * 1.5 - 0.7, 0, 1)), { seed: 200 + k, bands: 3, tip: P[2] });
  }
  for (let k = 0; k < 9; k++) {
    const P = HUE[(k * 2) % 7];
    G.crystal([(k - 4) * 1.5, -0.4, -12.6 + Math.abs(k - 4) * 0.3], [(k - 4) * 0.08, 1, 0.1], 4 + (4 - Math.abs(k - 4)) * 1.5, 0.62, (t) => mix(mix(P[0], P[1], t * 1.4), P[2], clamp(t * 1.5 - 0.7, 0, 1)), { seed: 260 + k, bands: 5, tip: P[2] });
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) S.crystal([s * (9.4 + k * 1.9), 8.6 - k * 1.2, -8.6], [s * (0.3 + k * 0.2), 1, -0.2], 4.6 - k * 1, 0.8 - k * 0.14, (t) => mix(C[0], 0xe8e0ff, t), { seed: 280 + k, bands: 5, tip: 0xf4f0ff });
  stonesRound(B, 13, 15, 0.7, C, 957, { squash: 0.5 });
  return [...pieces(B), ...partsOf(S, G)];
}

/** The Cloud Stair: a gate house of lacquer and tile, and behind it a stair that goes up, and goes on going up after the stone has stopped. */
export function buildCloudStair() {
  const B = new Joiner(961);
  const G = new Joiner(962);
  const RED = [0x8c2c26, 0x9c342c];
  const JADE = [0x2f6a58, 0x3c7c66, 0x54967c];
  const STONE = [0xa09e90, 0xb4b2a2, 0xc6c4b2];
  for (const s of [-1, 1]) for (const z of [-5, -9.4]) {
    B.turn([s * 8.2, -0.6, z], 'y', [[1.24, 0], [1.24, 1.1, STONE[1], SKIN.STONE], [0.96, 1.3, STONE[2], SKIN.STONE], [0.8, 1.4, 0xb8903e, SKIN.BRASS], [0.72, 12.2, RED[0], SKIN.WOOD], [0.9, 12.4, 0xb8903e, SKIN.BRASS], [0.9, 12.8, JADE[0], SKIN.CLAY]], { sides: 12 });
    limb(B, along((t) => [s * 8.2 + Math.cos(t * 11 + s) * 0.9, 1.4 + t * 9.6, z + Math.sin(t * 11 + s) * 0.9], 40), (t) => 0.24 * Math.sin(Math.min(1, t * 3 + 0.14) * 1.57) * (1 - t * 0.3), (t, q, n, k, j) => (j === 0 ? 0xb8903e : JADE[(k + j) % 3]), { sides: 7, stuff: SKIN.MARBLE, up: [1, 0, 0] });
  }
  // Two roofs, one over the other, corners up.
  const roof = (w, d, y, h, ridge) => {
    for (let side = 0; side < 4; side++) {
      const long = side % 2 === 0;
      const [L, D] = long ? [w, d] : [d, w];
      const at = (i, j) => {
        const [u, t] = [i / 16 - 0.5, j / 6];
        const k = 1 - t * (1 - (long ? ridge : 0.02));
        const Y = y + h * (1 - (1 - t) ** 1.7) + Math.abs(u * 2) ** 4 * (1 - t) * 1.1;
        const [x, z] = [u * L * k, (D / 2) * (1 - t)];
        return side === 0 ? [x, Y, z - 7.2] : side === 1 ? [z, Y, -x - 7.2] : side === 2 ? [-x, Y, -z - 7.2] : [-z, Y, x - 7.2];
      };
      shell(B, 16, 6, at, (i, j) => (j === 0 ? 0xb8903e : JADE[(i * 2 + j) % 3]), { side: -1, smooth: 0.2, stuff: SKIN.CLAY });
      shell(B, 16, 6, (i, j) => { const p = at(i, j); return [p[0], p[1] - 0.16, p[2]]; }, () => 0x5a201c, { smooth: 0, stuff: SKIN.WOOD });
      for (let i = 0; i <= 16; i += 2) limb(B, along((t) => go(at(i, t * 6), [0, 1, 0], 0.04), 6), 0.09, JADE[2], { sides: 4, stuff: SKIN.CLAY });
    }
    B.bar([(-w * ridge) / 2, y + h + 0.1, -7.2], [(w * ridge) / 2, y + h + 0.1, -7.2], 0.5, 0.5, JADE[0], { stuff: SKIN.CLAY });
    for (const s of [-1, 1]) limb(B, [[(s * w * ridge) / 2, y + h, -7.2], [s * (w * ridge * 0.5 + 0.6), y + h + 0.5, -7.2], [s * (w * ridge * 0.5 + 0.5), y + h + 1.3, -7.2]], (t) => 0.3 * (1.1 - t), 0xb8903e, { sides: 6, stuff: SKIN.BRASS });
  };
  for (const y of [11.6, 12.5]) for (const z of [-5, -9.4]) B.bar([-9.8, y, z], [9.8, y, z], 0.5, 0.5, y < 12 ? RED[1] : JADE[0], { stuff: SKIN.WOOD });
  roof(22, 9.4, 12.8, 2.3, 0.62);
  for (const s of [-1, 1]) for (const z of [-6, -8.4]) B.bar([s * 5, 14.4, z], [s * 5, 16.4, z], 0.5, 0.5, RED[0], { stuff: SKIN.WOOD });
  roof(14.6, 6.6, 16.2, 2.1, 0.55);
  // The stair: whole to begin with, then a step here and a step there.
  for (let k = 0; k < 26; k++) {
    const gone = Math.max(0, k - 11);
    const [x, y, z] = [Math.sin(k * 0.24) * gone * 0.34, 0.2 + k * 0.62, -9.6 - Math.min(k, 9) * 0.5 - gone * 0.14];
    const w = 3.6 - gone * 0.14;
    B.in([x, y, z], { yaw: gone * 0.12, roll: gone ? (hash3(k, 1, 1, 963) - 0.5) * 0.14 : 0 }, () => {
      B.box(-w, -0.5, -0.9, w, 0, 0.9, STONE[k % 3], { stuff: SKIN.MARBLE });
      for (const s of [-1, 1]) if (!gone || k % 3 === 0) B.box(s * w - 0.2, 0, -0.24, s * w + 0.2, 0.9, 0.24, STONE[2], { stuff: SKIN.MARBLE });
    });
    if (gone && k % 3 === 0) G.orb([x + w, y + 1.2, z], 0.2, 0xffd890, { rows: 5, sides: 8 });
  }
  for (let k = 0; k < 7; k++) B.box(-5.4, -0.5, -2.6 + k * 2, 5.4, 0.05 - (k % 2) * 0.02, -0.7 + k * 2, STONE[k % 3], { stuff: SKIN.STONE });
  return pieces(B, G);
}

/** The Open Throat: the jaws of the thing whose bones the whole strand is, propped open, and the ribs of its throat going back behind them. */
export function buildOpenThroat() {
  const B = new Joiner(971).of(SKIN.BONE);
  const G = new Joiner(972);
  const TEAL = [0x3adcc4, 0xb0fff0];
  for (let r = 0; r < 4; r++) {
    const [w, h, z] = [8.4 - r * 0.8, 14.4 - r * 2, -4.6 - r * 3];
    for (const s of [-1, 1]) {
      const pts = along((t) => [s * (w - t ** 2.5 * (w - 0.3)), -1 + Math.sin(t * 1.57) * h, z + Math.sin(t * 3.1) * (r ? -0.3 : 1.6)], 22);
      limb(B, pts, (t, q) => (r ? 0.8 : 1.36) * (1.08 - t * 0.5) * (1 + Math.cos(q * 2) * 0.16), null, { sides: 11, up: [0, 0, 1], stuff: SKIN.BONE, paint: bone(973 + r) });
      if (r) continue;
      // The teeth: every one as long as a hunter, and all pointing in.
      for (let k = 3; k < 19; k++) {
        const t = k / 22;
        const p = pts[k];
        const d = [-s * (0.92 - t * 0.66), -t * 0.96, 0.24];
        const L = Math.hypot(...d);
        const u = d.map((v) => v / L);
        const len = 1.5 + (k % 3) * 0.5;
        limb(B, [go(p, u, 0.7), go(p, u, 0.7 + len * 0.55), go(p, [u[0], u[1] - 0.16, u[2] + 0.1], 0.8 + len)], (q) => 0.36 * (1.06 - q), null, { sides: 7, stuff: SKIN.BONE, paint: (q) => mix(0xb8a880, 0xf4ecd6, q) });
      }
    }
  }
  // The chin it rests on, sunk in the sand, and the roof of the mouth between the jaws.
  for (const s of [-1, 1]) {
    blobby(B, [s * 8.8, 0, -4.4], [2.6, 1.7, 2.6], (n, i, j) => mix(OLD.lo, OLD.hi, hash3(i, j, 975, 1) * 0.5 + n[1] * 0.3 + 0.2), { sides: 12, rows: 6, stuff: SKIN.BONE });
    blobby(B, [s * 2.6, 14, -6.6], [2.7, 1.5, 4.4], (n, i, j) => mix(OLD.lo, OLD.hi, hash3(i, j, 976, 1) * 0.5 + n[1] * 0.3 + 0.2), { sides: 12, rows: 6, stuff: SKIN.BONE });
    blobby(B, [s * 4.1, 14.5, -4.6], [0.9, 0.9, 0.7], 0x2a2620, { sides: 9, rows: 5, stuff: SKIN.DARK });
    G.orb([s * 4.15, 14.5, -3.94], 0.32, TEAL[0], { rows: 5, sides: 9 });
    for (let k = 0; k < 4; k++) limb(B, [[s * (2.2 + k * 0.7), 14.3 - k * 0.24, -5.6 - k * 1.1], [s * (4.4 + k * 1.1), 16.4 - k * 0.6, -7.6 - k * 0.9], [s * (6 + k * 1.3), 18.6 - k * 1.2, -10 - k * 0.6]], (t) => 0.56 * (1.1 - t), null, { sides: 7, stuff: SKIN.BONE, paint: bone(980 + k) });
  }
  for (let k = 0; k < 16; k++) { const s = k % 2 ? 1 : -1; G.orb([s * (6.9 - (k % 4) * 0.5), 0.4 + k * 0.42, -7 - (k % 5) * 1.5], 0.1, TEAL[k % 2], { rows: 3, sides: 6 }); }
  stonesRound(B, 11.5, 13, 0.7, [OLD.lo, OLD.mid, OLD.hi], 977, { squash: 0.5 });
  return pieces(B, G);
}
