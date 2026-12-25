import { hash3, mix, shade } from '../../../engine/voxel.js';
import { Block, grain } from '../carve.js';
import { ashlar, gilt, MOSSROCK } from '../stone.js';

/** What the jungle has left standing in the Verdant Ruins. */

const TAU = Math.PI * 2;
const MOSS = [0x5f8f3a, 0x4e7d33, 0x74a446, 0x86b552];
const LEAF = [0x2f7a3a, 0x3f9146, 0x56a84c, 0x7cc456];
const mossy = grain(MOSS, 65, 2, 0.03);
const leafy = grain(LEAF, 66, 1, 0.03);
const stone = grain(MOSSROCK, 64, 3, 0.02);
const ruin = ashlar(MOSSROCK, 0x46503c, 61, 9, 6);
const bark = grain([0x6b4c30, 0x5a3f28, 0x7a583a, 0x4c3521], 62, 2, 0.03);
const fungus = grain([0x7affc8, 0x58e8b0, 0xa8ffe0], 67, 1, 0);

/** Moss: a cushion on what faces up, running a little way down the sides, thinner toward the top of things. */
function moss(B, seed, much = 0.6, hang = 3) {
  const { M } = B;
  for (let k = 0; k < M.sz; k++) for (let i = 0; i < M.sx; i++) {
    if (hash3(i >> 2, 0, k >> 2, seed) * 0.7 + hash3(i, 0, k, seed) * 0.3 > much) continue;
    let run = 0;
    for (let j = M.sy - 1; j >= 0; j--) {
      const has = M.has(i, j, k);
      if (!has) { run = 0; continue; }
      const glow = M.data[M.idx(i, j, k)] & (1 << 25);
      if (run <= hash3(i, 1, k, seed) * hang && !glow) M.set(i, j, k, shade(mossy(i, j, k), run ? 0.8 : 1.05));
      run++;
    }
  }
}

/** Creepers let down from whatever ledge they started on, a leaf every few hands, a flower here and there. */
function creepers(B, seed, n, longest, from = 1) {
  const { M } = B;
  let made = 0;
  for (let q = 0; q < n * 30 && made < n; q++) {
    const i = 1 + Math.floor(hash3(q, 1, seed, 5) * (M.sx - 2));
    const k = 1 + Math.floor(hash3(q, 2, seed, 5) * (M.sz - 2));
    const top = B.top(i, k);
    if (top < from / B.v) continue;
    // Outward, to the open side of the ledge.
    const d = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => !M.has(i + a, top, k + b) && !M.has(i + a, top - 3, k + b) && i + a >= 0 && k + b >= 0 && i + a < M.sx && k + b < M.sz);
    if (!d) continue;
    const len = Math.round((0.4 + hash3(q, 3, seed, 5) * 0.6) * longest / B.v);
    for (let j = 0; j < len && top - j > 1; j++) {
      const [x, z] = [i + d[0], k + d[1]];
      if (M.has(x, top - j, z)) break;
      M.set(x, top - j, z, leafy(x, top - j, z));
      if (j % 3 === 1) { const s = j % 2 ? 1 : -1; const [a, b] = [x + d[1] * s, z + d[0] * s]; if (a >= 0 && b >= 0 && a < M.sx && b < M.sz && !M.has(a, top - j, b)) M.set(a, top - j, b, hash3(a, j, b, seed) > 0.86 ? 0xf0a0c8 : leafy(a, j, b)); }
    }
    made++;
  }
}

/** A bough's worth of leaves, in layers: each a flat cloud, dark under and lit on top, ragged at the edge. */
function crown(C, x, y, z, r, seed) {
  for (let q = 0; q < 6; q++) {
    const a = q * 2.4 + seed;
    const out = q ? r * (0.42 + hash3(q, 0, seed, 1) * 0.25) : 0;
    const [cx, cy, cz] = [x + Math.cos(a) * out, y + (q ? (hash3(q, 1, seed, 1) - 0.62) * r * 0.75 : r * 0.12), z + Math.sin(a) * out];
    const w = r * (q ? 0.5 + hash3(q, 2, seed, 1) * 0.16 : 0.66);
    C.ball(cx, cy, cz, w, w * 0.46, w, (i, j, k, d) => {
      if (d > 0.45 && hash3(i, j, k, seed) > 0.66) return null;
      const up = ((j + 0.5) * C.v - cy) / (w * 0.46);
      return shade(mix(LEAF[0], LEAF[3], Math.max(0, Math.min(1, 0.36 + up * 0.45 + (hash3(i >> 1, j, k >> 1, seed) - 0.5) * 0.7))), up < -0.3 ? 0.72 : 1);
    });
  }
}

/** One very old tree: a bole like a tower, roots that broke the flags, a hollow in it where somebody keeps a light. */
export function oldtree({ r }) {
  const B = new Block(r * 2 + 3.6, 7.6, r * 2 + 3.6, 0.1);
  const C = new Block(r * 2 + 5.4, 9.4, r * 2 + 5.4, 0.18);
  B.also = C;
  B.turned({ y0: 0, y1: 5.6, most: r, r: (y, a) => {
    const flare = 0.5 + 0.44 * Math.exp(-y / 0.75) - y * 0.018;
    return r * flare * (1 + 0.13 * Math.sin(a * TAU * 5 + y * 0.7) + 0.05 * Math.sin(a * TAU * 13 - y * 1.1));
  } }, (i, j, k, a, d) => {
    const y = j * B.v;
    // Broken off at the top, long ago, on the slant.
    if (y > 4.9 + Math.sin(a * TAU + 1) * 0.5 + (hash3(Math.floor(a * 22), 0, 0, 4) - 0.5) * 0.6) return null;
    if (y > 4.2 && d > 0.34) return null;
    const rib = Math.sin(a * TAU * 26 + Math.sin(y * 2.2) * 1.4 + y * 0.9);
    return shade(bark(i, j >> 2, k), rib < -0.35 ? 0.62 : rib > 0.7 ? 1.14 : 0.95);
  });
  // Roots, over the flags and under them again.
  for (let q = 0; q < 9; q++) {
    const a = (q / 9) * TAU + 0.3;
    const far = r * (0.94 + hash3(q, 1, 0, 9) * 0.05);
    const b = a + (hash3(q, 2, 0, 9) - 0.5) * 0.7;
    B.bend([Math.cos(a) * r * 0.42, 1.2, Math.sin(a) * r * 0.42], [Math.cos(a) * r * 0.78, 0.5, Math.sin(a) * r * 0.78], [Math.cos(b) * far, 0.04, Math.sin(b) * far], 0.27, 0.1, (i, j, k, t, d) => shade(bark(i, j, k), d > 0.16 && (i + k) % 4 === 0 ? 0.72 : 1));
  }
  for (const [a, y, len, up, thick] of [[0.4, 3.7, 1.7, 2.7, 0.3], [2.5, 4.2, 1.6, 2.9, 0.3], [4.5, 3.2, 1.75, 1.9, 0.26], [5.5, 4.4, 1.2, 2.6, 0.2]]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const end = [c * (r * 0.4 + len), y + up, s * (r * 0.4 + len)];
    B.bend([c * r * 0.25, y, s * r * 0.25], [c * (r * 0.55 + len * 0.8), y + 0.5, s * (r * 0.55 + len * 0.8)], end, thick, 0.09, (i, j, k) => shade(bark(i, j, k), (i + j) % 5 ? 1 : 0.75), false, 12);
    B.bend([c * (r * 0.4 + len * 0.6), y + up * 0.35, s * (r * 0.4 + len * 0.6)], [c * (r * 0.4 + len), y + up * 0.4, s * (r * 0.4 + len)], [Math.cos(a + 0.6) * (r * 0.5 + len * 0.8), y + up * 0.85, Math.sin(a + 0.6) * (r * 0.5 + len * 0.8)], 0.12, 0.05, bark);
    crown(C, end[0] * 0.95, end[1], end[2] * 0.95, 1.35, Math.round(a * 10));
    crown(C, Math.cos(a + 0.5) * (r * 0.5 + len * 0.75), y + up * 0.86, Math.sin(a + 0.5) * (r * 0.5 + len * 0.75), 0.85, Math.round(a * 10) + 1);
  }
  // The hollow, its lip healed over, candles on the floor of it. One each side, so neither gate has the better view.
  for (const s of [-1, 1]) {
    B.fill(-0.5, 0.7, s > 0 ? 0.1 : -r, 0.5, 2.3, s > 0 ? r : -0.1, (x, y, z, i, j, k) => {
      const e = Math.hypot(x / 0.36, (y - 1.4) / 0.62);
      if (e < 1 && Math.abs(z) > 0.42) return -1;
      return e < 1.32 && B.M.has(i, j, k) ? shade(bark(i, j, k), 1.32) : null;
    });
    B.fill(-0.36, 0.8, Math.min(s * 0.32, s * 0.46), 0.36, 2.1, Math.max(s * 0.32, s * 0.46), (x, y) => (Math.hypot(x / 0.36, (y - 1.4) / 0.62) < 1 ? (y < 1.2 ? 0xffd27a : y < 1.6 ? 0xf09a38 : 0x9a4a18) : null), true);
  }
  // Shelves of fungus climbing one side, each lit from under.
  for (let q = 0; q < 10; q++) {
    const y = 0.9 + q * 0.36;
    const a = 3.5 + q * 0.34;
    let d = r;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    while (d > 0.3 && !B.M.has(Math.floor(c * d / B.v + B.cx), Math.floor(y / B.v), Math.floor(s * d / B.v + B.cz))) d -= 0.05;
    const w = 0.2 + (q % 3) * 0.05;
    B.ball(c * d, y, s * d, w, 0.06, w, 0xe8d8a8);
    B.ball(c * d, y - 0.08, s * d, w * 0.8, 0.06, w * 0.8, (i, j, k) => (B.M.has(i, j, k) ? null : fungus(i, j, k)), true);
  }
  moss(B, 7, 0.5, 4);
  creepers(B, 5, 12, 1.9, 2);
  return B;
}

/** A length of wall with its top gone: carved serpents along it, a window, and the jungle well into all of it. */
export function ruinwall({ hw, hd }, seed = 1) {
  const B = new Block(hw * 2 + 0.6, 4.9, hd * 2 + 0.8, 0.1);
  const top = (x) => 2.75 + Math.sin(x * 1.5 + seed) * 0.7 + (hash3(Math.floor(x / 0.45 + 40), 0, seed, 2) - 0.3) * 1.1;
  B.box(-hw, 0, -hd, hw, 0.3, hd, (i, j, k) => shade(ruin(i, j, k > B.cz ? 1 : 0), j === 2 ? 1.12 : 0.95));
  const at = hw * (seed % 2 ? -0.4 : 0.4);
  B.fill(-hw + 0.08, 0.3, -hd, hw - 0.08, 4.9, hd, (x, y, z, i, j, k) => {
    if (y > top(x) - (hash3(i >> 1, 1, k >> 1, seed) > 0.75 ? 0.14 : 0)) return null;
    const deep = Math.abs(z);
    const band = y > 1.3 && y < 1.94;
    if (deep > hd - (band ? 0.02 : 0.12)) return null;
    // A window with a pointed head, blind on the far side of the middle.
    const wx = Math.abs(x - at);
    if (wx < 0.3 && y > 2.0 && y < 2.86 - wx * 1.2 && top(x) > 3) return deep > 0.1 ? null : 0x232a20;
    if (band && deep > hd - 0.13) {
      // The serpent: a wave with its scales cut in, an eye to every length of it.
      const u = x * 2.1 + seed;
      const wave = 1.62 + Math.sin(u) * 0.15;
      const off = Math.abs(y - wave);
      if (y < 1.4 || y > 1.84) return shade(stone(i, j, k), 1.16);
      if (off < 0.1) return Math.abs(((u / TAU) % 1) - 0.25) < 0.02 ? 0xe0a83c : shade(0x4f7f6a, (i + j) % 3 ? 1.05 : 0.8);
      return deep > hd - 0.05 ? null : shade(stone(i, j, k), 0.58);
    }
    return ruin(i + 60, j, z > 0 ? 1 : 0);
  });
  // The blocks that came off the top, lying where they fell.
  for (let q = 0; q < 8; q++) {
    const s = q % 2 ? 1 : -1;
    const w = 0.13 + hash3(q, 3, seed, 4) * 0.09;
    B.beam((hash3(q, 1, seed, 4) - 0.5) * hw * 1.9, w * 0.8, s * (hd - 0.02), w * 1.4, w, w, [hash3(q, 2, seed, 4) * 0.8, q, 0.2], stone);
  }
  moss(B, seed + 3, 0.62, 5);
  creepers(B, seed + 4, 13, 1.8, 1.8);
  return B;
}

/** A boulder under a root, moss on its back and toadstools round its foot. */
export function boulder({ r }) {
  const B = new Block(r * 2 + 0.2, 1.7, r * 2 + 0.2, 0.08);
  // Cut by planes, so it has faces and edges and not the roundness of a ball.
  const planes = [[0.1, 1, 0.1, 0.8], [0.75, 0.62, 0.2, 0.86], [-0.7, 0.55, 0.45, 0.82], [0.1, 0.6, 0.8, 0.84], [0.05, 0.7, -0.75, 0.8], [1, 0.1, -0.35, 0.92], [-1, 0.12, -0.2, 0.93], [0.6, 0.05, 0.85, 0.94], [-0.5, 0.05, 0.9, 0.92], [0.45, 0.1, -0.95, 0.92], [-0.6, 0.1, -0.85, 0.94]].map(([x, y, z, d]) => { const n = Math.hypot(x, y, z); return [x / n, y / n, z / n, d]; });
  B.fill(-r, 0, -r, r, 1.4, r, (x, y, z, i, j, k) => {
    const p = [x / r, (y - 0.1) / 1.25, z / r];
    let [most, face] = [-9, 0];
    planes.forEach((n, q) => { const d = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - n[3]; if (d > most) { most = d; face = q; } });
    if (most > 0 || Math.hypot(x, z) > r) return null;
    const vein = Math.abs(Math.sin(x * 3.1 + y * 4.4 + z * 1.7)) < 0.05;
    return vein ? 0xb4bea8 : shade(stone(i, j, k), 0.84 + hash3(face, 1, 0, 6) * 0.3);
  });
  moss(B, 9, 0.4, 2);
  B.bend([-r * 0.9, 0.05, 0.3], [0, 2.3, 0.15], [r * 0.9, 0.05, -0.25], 0.11, 0.07, bark, false, 14);
  for (let q = 0; q < 5; q++) { const a = q * 1.26 + 0.5; B.limb([Math.cos(a) * r * 0.86, 0, Math.sin(a) * r * 0.86], [Math.cos(a) * r * 0.9, 0.24, Math.sin(a) * r * 0.9], 0.035, 0.035, 0xf0e8d4); B.ball(Math.cos(a) * r * 0.88, 0.28, Math.sin(a) * r * 0.88, 0.11, 0.07, 0.11, (i, j, k) => (hash3(i, j, k, 3) > 0.8 ? 0xf8ecd8 : 0xd8503a)); }
  return B;
}

/** A trunk down across the flags, hollow at one end, ferns and mushrooms living on it. */
export function log({ hw, hd }) {
  const R = hd - 0.03;
  const B = new Block(hw * 2 + 0.2, R * 2 + 0.75, hd * 2 + 0.3, 0.08);
  B.fill(-hw, 0, -hd, hw, R * 2, hd, (x, y, z, i, j, k) => {
    const [dy, dz] = [y - R, z];
    const d = Math.hypot(dy, dz);
    const a = Math.atan2(dy, dz);
    const skin = R - 0.05 + Math.sin(a * 9 + x * 0.8) * 0.035;
    if (d > skin) return null;
    // Splintered at the far end, and rotted out from the near one.
    if (x < -hw + 0.12 + hash3(Math.floor(a * 5), 0, 0, 7) * 0.3) return null;
    if (x > hw - 1.1 && d < R * 0.66) return null;
    if (d < skin - 0.1) return Math.floor(d * 14) % 2 ? 0xc9a06a : 0xb08850;
    const bald = Math.sin(x * 1.9 + 1) + Math.sin(a * 2 + 0.6) > 1.45;
    return bald ? shade(0xc09a68, 0.9 + hash3(i >> 2, j, k, 8) * 0.16) : shade(bark(i >> 1, j, k), Math.sin(a * 22 + Math.sin(x * 3) * 1.2) < -0.2 ? 0.66 : 1.02);
  });
  B.limb([-hw * 0.4, R * 1.7, 0], [-hw * 0.28, R * 2 + 0.55, 0.12], 0.13, 0.09, (i, j, k, t) => (t > 0.92 ? 0xc9a06a : bark(i, j, k)));
  moss(B, 12, 0.56, 4);
  for (const [x, z, h] of [[-hw + 0.7, 0.3, 0.22], [-hw + 0.95, 0.38, 0.14], [hw - 1.3, -0.34, 0.2], [hw * 0.2, -0.3, 0.16]]) {
    const y = R + Math.sqrt(Math.max(0, R * R - z * z)) - 0.06;
    B.limb([x, y, z], [x, y + h, z * 1.1], 0.04, 0.04, 0xf0e8d4);
    B.ball(x, y + h + 0.02, z * 1.1, 0.14, 0.08, 0.14, (i, j, k) => (hash3(i, j, k, 3) > 0.82 ? 0xf8ecd8 : 0xe0553c));
  }
  for (let q = 0; q < 7; q++) { const a = (q / 7) * TAU; const x = hw * 0.55; B.bend([x, R * 1.9, 0], [x + Math.cos(a) * 0.26, R * 1.9 + 0.44, Math.sin(a) * 0.2], [x + Math.cos(a) * 0.5, R * 1.9 + 0.14, Math.sin(a) * 0.42], 0.05, 0.03, leafy); }
  return B;
}

/** A god nobody remembers, still watching: a great head on a stepped altar, its crown of feathers half there. */
export function idol({ r }) {
  const B = new Block(r * 2 + 0.2, 4.4, r * 2 + 0.2, 0.08);
  const s = (k) => (i, j, l) => shade(stone(i, j, l), k);
  B.box(-r, 0, -r * 0.94, r, 0.24, r * 0.94, (i, j, k) => ruin(i, j, k > B.cz ? 1 : 0));
  B.box(-r + 0.1, 0.24, -r * 0.84, r - 0.1, 0.46, r * 0.84, s(1.08));
  // The head: a block with its corners taken off, brow, cheeks and jaw cut proud of it.
  B.fill(-0.8, 0.46, -0.62, 0.8, 2.9, 0.62, (x, y, z, i, j, k) => (Math.abs(x) ** 4 / 0.41 + Math.abs(z) ** 4 / 0.148 > 1 ? null : j % 10 === 0 ? 0x59634f : stone(i, j, k)));
  const proud = (x0, y0, x1, y1, z1, k = 1.06, z0 = 0.4) => B.box(x0, y0, z0, x1, y1, z1, s(k));
  proud(-0.78, 2.2, 0.78, 2.46, 0.78, 1.12);
  proud(-0.13, 1.4, 0.13, 2.24, 0.88, 1.1);
  proud(-0.27, 1.32, 0.27, 1.56, 0.86, 1.04);
  for (const q of [-1, 1]) {
    B.ball(q * 0.55, 1.5, 0.52, 0.2, 0.28, 0.22, s(1.04));
    B.box(Math.min(q * 0.2, q * 0.62), 1.74, 0.5, Math.max(q * 0.2, q * 0.62), 2.18, 0.72, 0x20271c);
    B.box(Math.min(q * 0.27, q * 0.55), 1.84, 0.5, Math.max(q * 0.27, q * 0.55), 2.06, 0.7, (i, j, k) => ((i + j) % 5 === 0 ? 0xffe6a0 : 0xffb83c), true);
    // Ears with gold drops through them.
    B.box(Math.min(q * 0.74, q * 0.96), 1.36, -0.16, Math.max(q * 0.74, q * 0.96), 2.24, 0.24, s(0.95));
    B.ball(q * 0.88, 1.24, 0.06, 0.12, 0.16, 0.12, gilt);
  }
  // A mouth with teeth, and the tongue put out.
  B.box(-0.5, 0.84, 0.44, 0.5, 1.26, 0.72, s(1.08));
  B.box(-0.4, 0.94, 0.5, 0.4, 1.17, 0.76, 0x20271c);
  for (const x of [-0.32, -0.16, 0.16, 0.32]) B.box(x - 0.05, 1.05, 0.56, x + 0.05, 1.17, 0.74, 0xe6dfca);
  B.box(-0.1, 0.62, 0.6, 0.1, 1.05, 0.82, s(0.9));
  // The crown: a gold band, and feathers of stone in a fan, one of them gone.
  B.box(-0.86, 2.62, -0.66, 0.86, 2.94, 0.76, (i, j, k) => (i % 7 < 2 && k > B.cz + 6 ? 0x2f8f8a : gilt(i, j, k)));
  for (let q = -3; q <= 3; q++) {
    if (q === 2) continue;
    const lean = q * 0.2;
    B.limb([q * 0.2, 2.9, 0.1], [q * 0.2 + Math.sin(lean) * 1.1, 2.9 + Math.cos(lean) * (1.3 - Math.abs(q) * 0.1), 0], 0.13, 0.1, (i, j, k, t, d) => (t > 0.78 ? (t > 0.94 ? 0xd8b040 : 0x2f8f8a) : d < 0.05 ? 0x59634f : stone(i, j, k)));
  }
  for (const x of [-0.42, 0.42]) { B.box(x - 0.08, 0.46, 0.66, x + 0.08, 0.62, 0.82, 0xe8dcc0); B.box(x - 0.04, 0.62, 0.7, x + 0.04, 0.72, 0.78, 0xffd27a, true); }
  moss(B, 14, 0.5, 4);
  creepers(B, 15, 6, 1.4, 2.4);
  return B;
}
