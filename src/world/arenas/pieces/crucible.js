import { hash3, shade } from '../../../engine/voxel.js';
import { LAVA } from '../../demonFortress.js';
import { Block, grain } from '../carve.js';
import { ashlar, BASALT, darkIron, gilt, oak, steel } from '../stone.js';

/** What stands on the floor of the Molten Crucible. */

const TAU = Math.PI * 2;
const basaltAt = grain(BASALT, 41, 3, 0.03);
const brick = ashlar(BASALT, 0x141216, 42, 7, 4);
const lava = (i, j, k) => LAVA[Math.floor(hash3(i >> 1, j >> 1, k >> 1, 43) * LAVA.length)];
const bright = grain([0x6b6f7a, 0x757a86, 0x616570], 44, 3, 0.02);

/** The anvil the coliseum was built round: a blade on it still white from the fire, the hammer standing by. */
export function anvil({ r }) {
  const B = new Block(r * 2 + 0.3, 5.9, r * 2 + 0.3, 0.08);
  B.turned([[0, r], [0.24, r], [0.24, r - 0.08], [0.32, r - 0.08]], (i, j, k, a, d) => (d < 0.14 && (a * 12) % 1 < 0.07 ? darkIron(i, j, k) : basaltAt(i, j, k)));
  // A gutter of fire runs round the step, under an iron grating.
  B.turned([[0.32, r - 0.14], [0.4, r - 0.14]], lava, { from: r - 0.36, glow: true });
  B.turned({ y0: 0.32, y1: 0.48, most: r - 0.1, r: (y, a) => ((a * 24) % 1 < 0.3 ? r - 0.1 : 0) }, darkIron, { from: r - 0.4 });
  B.turned([[0.32, r - 0.36], [0.72, r - 0.42]], (i, j, k, a, d) => (d > 0.1 ? basaltAt(i, j, k) : (a * 16) % 1 < 0.12 ? gilt(i, j, k) : darkIron(i, j, k)));
  B.turned([[0.72, r - 0.44], [0.8, r - 0.5]], (i, j, k, a, d) => (d < 0.16 ? gilt(i, j, k) : d > 0.3 && d < 0.38 ? 0x17151a : basaltAt(i, j, k)));
  // The anvil: a spread foot, a waist, a long face, the horn at one end and the heel cut square at the other.
  const iron = grain([0x4c4f58, 0x565a64, 0x44474f], 45, 3, 0.02);
  B.fill(-1, 0.8, -0.5, 1, 1.9, 0.5, (x, y, z, i, j, k) => {
    const t = (y - 0.8) / 1.1;
    const pinch = 1 - Math.sin(Math.min(1, t * 1.05) * Math.PI) * 0.5;
    return Math.abs(x) > 0.78 * pinch || Math.abs(z) > 0.44 * (0.4 + pinch * 0.6) ? null : iron(i, j, k);
  });
  B.fill(-1.05, 1.9, -0.4, 1.35, 2.5, 0.4, (x, y, z, i, j, k) => {
    const horn = Math.max(0, (x - 0.55) / 0.75);
    if (horn > 1) return null;
    const half = 0.34 * Math.sqrt(1 - horn ** 1.6);
    if (Math.abs(z) > half || y < 1.92 + horn * 0.34 + (x < -0.8 ? 0.16 : 0)) return null;
    return y > 2.42 ? bright(i, j, k) : iron(i, j, k);
  });
  for (const s of [-1, 1]) B.beam(0, 2.15, s * 0.35, 0.16, 0.16, 0.02, [0, 0, Math.PI / 4], gilt);
  // The blade: white at the heart, red at the ends, its tang still bare.
  B.fill(-1.25, 2.5, -0.12, 0.9, 2.62, 0.12, (x, y, z) => {
    const t = (x + 0.75) / 1.6;
    return t < 0 || t > 1 || Math.abs(z) > 0.11 * Math.min(1, (1 - t) * 6 + 0.2) ? null : [0xff8a24, 0xffc04a, 0xfff2c0, 0xffe08a, 0xffa030][Math.min(4, Math.floor(t * 5))];
  }, true);
  B.box(-1.22, 2.5, -0.05, -0.76, 2.6, 0.05, darkIron);
  B.box(-0.84, 2.5, -0.24, -0.74, 2.64, 0.24, bright);
  // The hammer, as tall as a house: head up, its haft bound in leather, runes burning in both faces.
  B.limb([0.2, 0.7, -0.95], [0.2, 4.2, -0.72], 0.12, 0.11, (i, j, k, t) => (t > 0.2 && t < 0.5 ? ((j + i) % 4 === 0 ? 0x2a1c12 : 0x5a3a22) : Math.abs(t - 0.2) < 0.02 || Math.abs(t - 0.52) < 0.02 ? gilt(i, j, k) : oak(i, j, k)));
  B.beam(0.2, 4.68, -0.7, 0.98, 0.44, 0.44, [0.07, 0, 0], (i, j, k, p) => {
    const e = [Math.abs(p[0]) / 0.98, Math.abs(p[1]) / 0.44, Math.abs(p[2]) / 0.44];
    if (e[1] + e[2] > 1.72) return null;
    if (e[0] > 0.72 && e[0] < 0.8) return gilt(i, j, k);
    if (e[0] < 0.26) return e[0] > 0.19 ? gilt(i, j, k) : shade(iron(i, j, k), 0.84);
    return e[0] > 0.92 ? bright(i, j, k) : iron(i, j, k);
  });
  // A flame let into either side of each face.
  for (const s of [-1, 1]) B.fill(-0.8, 4.3, -1.3, 1.2, 5.1, -0.1, (x, y, z, i, j, k) => {
    if (!B.M.has(i, j, k) || B.M.has(i, j, k + s)) return null;
    const [u, h] = [Math.abs(x - 0.2) - 0.48, (y - 4.4) / 0.56];
    if (h < 0 || h > 1) return null;
    const half = 0.19 * Math.sin((0.28 + 0.72 * h) * Math.PI) ** 0.8;
    return Math.abs(u - Math.sin(h * 5) * 0.03) > half ? null : h < 0.36 && Math.abs(u) < 0.07 ? 0xfff0b0 : lava(i, j, k);
  }, true);
  // Chains made fast round the drum.
  for (let q = 0; q < 40; q++) {
    const a = (q / 40) * TAU;
    const sag = 0.62 - Math.abs(Math.sin(a * 3)) * 0.2;
    B.ball(Math.cos(a) * (r - 0.34), sag, Math.sin(a) * (r - 0.34), q % 2 ? 0.09 : 0.06, q % 2 ? 0.05 : 0.08, q % 2 ? 0.09 : 0.06, bright);
  }
  return B;
}

/** Basalt as it cools: six-sided columns of every height, broken off level, with the fire still in the joints. */
export function basalt({ r }, seed = 1) {
  const B = new Block(r * 2 + 0.2, 6, r * 2 + 0.2, 0.1);
  const cells = [];
  const w = 0.48;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const [x, z] = [(i + (j & 1) * 0.5) * w, j * w * 0.866];
    if (Math.hypot(x, z) < r - 0.12) cells.push([x, z, 1 - Math.hypot(x, z) / r]);
  }
  const { M, v, cx, cz } = B;
  for (let k = 0; k < M.sz; k++) for (let i = 0; i < M.sx; i++) {
    const [x, z] = [(i + 0.5 - cx) * v, (k + 0.5 - cz) * v];
    if (Math.hypot(x, z) > r) continue;
    let [a, b, c] = [9, 9, 0];
    cells.forEach(([p, q], n) => { const d = Math.hypot(x - p, z - q); if (d < a) { b = a; a = d; c = n; } else if (d < b) b = d; });
    if (a > w * 0.62) continue;
    const tall = 0.7 + cells[c][2] * 3.1 + hash3(c, 1, seed, 2) * 1.5;
    const joint = b - a < 0.075;
    const top = Math.round((joint ? tall - 0.12 : tall) / v);
    const tone = 0.86 + hash3(c, 2, seed, 2) * 0.3;
    for (let j = 0; j < top; j++) {
      const hot = joint && hash3(i >> 1, j >> 2, k >> 1, seed + 5) > 0.3 + (j / 40) * 1.1;
      // Every so often a column has cracked across, as they do.
      const across = (j + Math.floor(hash3(c, 3, seed, 2) * 9)) % 11 === 0;
      M.set(i, j, k, hot ? lava(i, j, k) : joint ? 0x18151b : shade(basaltAt(i, j, k), (j === top - 1 ? 1.5 : across ? 0.66 : 1) * tone), hot);
    }
  }
  // Slabs that have come off it.
  for (let q = 0; q < 5; q++) {
    const a = hash3(q, seed, 1, 9) * TAU;
    B.beam(Math.cos(a) * (r - 0.2), 0.12, Math.sin(a) * (r - 0.2), 0.18, 0.12, 0.14, [0.2, q, 0.15], basaltAt);
  }
  return B;
}

/** Iron and gold just out of the mould, stacked in a cradle to cool. */
export function ingots({ hw, hd }) {
  const B = new Block(hw * 2 + 0.2, 1.8, hd * 2 + 0.2, 0.08);
  B.box(-hw, 0, -hd, hw, 0.12, hd, (i, j, k) => (i % 6 === 0 ? 0x26242a : darkIron(i, j, k)));
  for (const x of [-hw + 0.07, 0, hw - 0.07]) for (const z of [-hd + 0.07, hd - 0.07]) {
    B.box(x - 0.07, 0, z - 0.07, x + 0.07, 1.18, z + 0.07, darkIron);
    B.ball(x, 1.24, z, 0.1, 0.1, 0.1, gilt);
  }
  for (const z of [-hd + 0.07, hd - 0.07]) B.box(-hw, 0.96, z - 0.04, hw, 1.05, z + 0.04, darkIron);
  const gold = [0xd89a2e, 0xc78a24, 0xecb446];
  const iron = [0x6d717c, 0x5f636e, 0x7a7f8b];
  // A bar: wider at its foot than its face, as it came out of the mould.
  const bar = (x, y, z, along, q) => {
    const [l, w] = [0.34, 0.15];
    const heat = hash3(q, Math.round(y * 9), 3, 7);
    B.fill(x - l, y, z - l, x + l, y + 0.24, z + l, (px, py, pz, i, j, k) => {
      const [u, s] = along ? [px - x, pz - z] : [pz - z, px - x];
      const slope = (py - y) * 0.3;
      if (Math.abs(u) > l - slope - 0.02 || Math.abs(s) > w - slope) return null;
      const rim = py > y + 0.15 && (Math.abs(u) > l - slope - 0.1 || Math.abs(s) > w - slope - 0.07);
      if (heat > 0.74) return LAVA[Math.min(3, Math.floor((py - y) * 14 + hash3(i >> 1, j, k >> 1, 5)))];
      return shade((heat > 0.36 ? gold : iron)[q % 3], rim ? 1.18 : 1);
    }, heat > 0.74);
  };
  const lx = (hw - 0.2) * 2;
  const lz = (hd - 0.16) * 2;
  for (let layer = 0; layer < 5; layer++) {
    const y = 0.12 + layer * 0.24;
    const inset = Math.max(0, layer - 1) * 0.14;
    const along = layer % 2 === 0;
    const nx = Math.floor((lx - inset * 2) / (along ? 0.7 : 0.33));
    const nz = Math.floor((lz - inset * 2) / (along ? 0.33 : 0.7));
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      if (layer === 4 && hash3(a, b, 1, 9) > 0.55) continue;
      bar(((a + 0.5) / nx - 0.5) * (lx - inset * 2), y, ((b + 0.5) / nz - 0.5) * (lz - inset * 2), along, a * 5 + b * 3 + layer);
    }
  }
  return B;
}

/** A furnace with its mouth open, its chimney breathing, the smith's tools to hand on either side. The front is +z. */
export function forge({ r }) {
  const B = new Block(r * 2 + 0.2, 7, r * 2 + 0.2, 0.1);
  B.turned([[0, r], [0.3, r], [0.3, r - 0.08], [0.4, r - 0.08]], (i, j, k, a, d) => (j === 3 ? darkIron(i, j, k) : d < 0.12 && (a * 20) % 1 < 0.08 ? 0x17151a : basaltAt(i, j, k)));
  // The body: courses of black brick drawing in to the stack, bound in iron.
  B.turned({ y0: 0.4, y1: 3.4, most: r - 0.14, r: (y) => r - 0.16 - Math.max(0, y - 1.9) * 0.36 }, (i, j, k, a) => brick(Math.round(a * 78), j));
  for (const y of [1.9, 3.2]) B.turned([[y, r - 0.1 - Math.max(0, y - 1.9) * 0.36], [y + 0.18, r - 0.1 - Math.max(0, y - 1.8) * 0.36]], (i, j, k, a) => ((a * 16) % 1 < 0.2 ? gilt(i, j, k) : darkIron(i, j, k)));
  B.turned([[3.4, 0.62], [5.6, 0.5]], (i, j, k, a) => brick(Math.round(a * 34), j));
  B.turned([[5.5, 0.62], [5.8, 0.68]], darkIron);
  B.turned([[5.4, 0.36], [5.85, 0.36]], lava, { glow: true });
  B.turned([[5.8, 0.68], [6.1, 0.72]], (i, j, k, a) => ((a * 8) % 1 < 0.55 ? darkIron(i, j, k) : null), { from: 0.44 });
  // The mouth: an arch of iron teeth with the fire banked up behind them.
  B.fill(-0.62, 0.5, 0.2, 0.62, 1.75, r, (x, y, z, i, j, k) => {
    const h = y - 0.5;
    const half = h < 0.7 ? 0.5 : 0.5 * Math.sqrt(Math.max(0, 1 - ((h - 0.7) / 0.5) ** 2));
    if (Math.abs(x) <= half && h < 1.2) return -1;
    return Math.abs(x) <= half + 0.12 && h < 1.32 && B.M.has(i, j, k) && z > r - 0.5 ? gilt(i, j, k) : null;
  });
  B.fill(-0.56, 0.4, 0.05, 0.56, 1.7, 0.55, (x, y, z, i, j, k) => {
    const bed = 0.62 + Math.sin(x * 9) * 0.05 + (0.5 - z) * 1.3;
    return y > bed ? null : y > bed - 0.12 ? [0xffd060, 0xffb236, 0xffe69a][(i + k) % 3] : lava(i, j, k);
  }, true);
  B.box(-0.6, 0.5, 0.05, 0.6, 1.7, 0.15, (i, j, k) => (j < 11 ? 0xff7a1e : j < 14 ? 0xe04a10 : 0x8a2408), true);
  for (const x of [-0.36, -0.12, 0.12, 0.36]) B.fill(x - 0.06, 1.3, r - 0.36, x + 0.06, 1.75, r - 0.2, (u, y, z, i, j, k) => (y > 1.42 + Math.abs(x) * 0.5 ? darkIron(i, j, k) : null));
  // The hearth's lip with a pan of coals on it, tongs and a hammer hung on the brick, a trough to quench in.
  B.box(-0.7, 0.4, r - 0.36, 0.7, 0.56, r - 0.06, darkIron);
  for (const [s, len] of [[-1, 0.8], [1, 0.62]]) {
    B.limb([s * 0.82, 1.76, r - 0.52], [s * 0.86, 1.76 - len, r - 0.4], 0.04, 0.04, s < 0 ? steel : oak);
    if (s > 0) B.box(0.68, 0.98, r - 0.5, 1.02, 1.2, r - 0.28, bright);
    else B.ball(-0.86, 0.98, r - 0.38, 0.1, 0.1, 0.06, steel);
  }
  for (const s of [-1, 1]) for (let q = 0; q < 4; q++) B.box(s * 0.98 - 0.05, 2.1 + q * 0.24, -0.1, s * 0.98 + 0.05, 2.2 + q * 0.24, 0.1, darkIron);
  return B;
}
