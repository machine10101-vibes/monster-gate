import { hash3, mix, shade } from '../../../engine/voxel.js';
import { Block, grain } from '../carve.js';
import { BONE, darkIron, gilt, ICE, oak, SNOW, steel } from '../stone.js';

/** What stands on the ice of Frostfang Rink. */

const TAU = Math.PI * 2;
const snow = grain(SNOW, 52, 3, 0.012);
const crust = (i, j, k) => shade(snow(i, j, k), 0.93);
const FACET = [0.1, 0.45, 0.95, 0.75, 0.3, 0];

/** A drift heaped round the foot of things, soft at its edge. */
function drift(B, r, h, seed) {
  B.fill(-r, 0, -r, r, h + 0.3, r, (x, y, z, i, j, k) => {
    const d = Math.hypot(x, z) / r;
    const top = h * (1 - d ** 2.2) + (hash3(i >> 2, 0, k >> 2, seed) - 0.5) * 0.12;
    return d > 1 || y > top ? null : y > top - 0.1 ? snow(i, j, k) : crust(i, j, k);
  });
}

/** A crystal: six flat faces, each with its own light, coming to a point cut on the slant, paler where the light gets in. */
function crystal(B, x, z, h, r, lx, lz, turn, heart = false) {
  const deep = ICE[4];
  B.fill(x - r - Math.abs(lx) * h - 0.1, 0, z - r - Math.abs(lz) * h - 0.1, x + r + Math.abs(lx) * h + 0.1, h, z + r + Math.abs(lz) * h + 0.1, (px, y, pz, i, j, k) => {
    const dx = px - x - lx * y;
    const dz = pz - z - lz * y;
    const a = (Math.atan2(dz, dx) + turn + TAU * 2) % TAU;
    const f = Math.floor((a / TAU) * 6) % 6;
    const mid = ((f + 0.5) / 6) * TAU - turn;
    const out = dx * Math.cos(mid) + dz * Math.sin(mid);
    const t = y / h;
    const tip = 0.66 + (f % 3) * 0.05;
    const rr = r * (1 - t * 0.12) * (t > tip ? 1 - (t - tip) / (1 - tip) : 1);
    if (out > rr * 0.9) return null;
    const edge = Math.abs(((a / TAU) * 6) % 1 - 0.5) > 0.4;
    const c = mix(deep, 0xeafaff, Math.min(1, FACET[f] * 0.7 + t * 0.28 + (edge ? 0.22 : 0) + (hash3(i >> 2, j >> 3, k >> 2, 9) - 0.5) * 0.08));
    return t < 0.2 ? mix(c, 0x3a86b8, (0.2 - t) * 1.6) : c;
  });
  if (heart) for (let y = 0.6; y < h * 0.62; y += 0.1) B.box(x + lx * y - 0.1, y, z + lz * y - 0.1, x + lx * y + 0.1, y + 0.1, z + lz * y + 0.1, 0xd8f8ff, true);
}

export function spire({ r }, seed = 1) {
  const B = new Block(r * 2 + 1.1, 5.4, r * 2 + 1.1, 0.1);
  drift(B, r, 0.5, seed);
  const n = 7;
  for (let q = 0; q < n; q++) {
    const a = (q / n) * TAU + seed * 1.3;
    const d = r * (0.42 + hash3(q, 2, seed, 1) * 0.16);
    const h = 1.5 + hash3(q, 1, seed, 1) * 1.7;
    crystal(B, Math.cos(a) * d, Math.sin(a) * d, h, r * (0.2 + hash3(q, 3, seed, 1) * 0.1), Math.cos(a) * 0.12, Math.sin(a) * 0.12, q);
  }
  crystal(B, 0, 0, 5.1, r * 0.46, 0.012, -0.02, seed);
  crystal(B, r * 0.3, -r * 0.2, 3.7, r * 0.33, 0.05, -0.04, seed + 1);
  // Snow that has settled on every ledge.
  const { M } = B;
  for (let k = 0; k < M.sz; k++) for (let i = 0; i < M.sx; i++) {
    const j = B.top(i, k);
    if (j > 4 && j < 34 && hash3(i >> 1, 0, k >> 1, seed + 3) > 0.45) M.set(i, j, k, snow(i, j, k));
  }
  return B;
}

/** The tusks the place is named for, frozen where the beast went down, with something still cold burning between them. */
export function fang({ r }) {
  const B = new Block(r * 2 + 1, 6.4, r * 2 + 1, 0.09);
  drift(B, r, 0.62, 5);
  // Slabs of lake ice thrown up as it fell.
  for (let q = 0; q < 9; q++) {
    const a = (q / 9) * TAU + 0.2;
    B.beam(Math.cos(a) * (r - 0.35), 0.3, Math.sin(a) * (r - 0.35), 0.3, 0.42, 0.09, [0.5, Math.PI / 2 - a, 0], (i, j, k, p) => (p[1] > 0.33 ? 0xeafaff : p[2] > 0.02 ? ICE[3] : ICE[1]));
  }
  const ivory = (t, i, j, k) => {
    const c = mix(0x8f7750, 0xf0e6ca, Math.min(1, t * 2.4 + 0.1));
    // Rings of growth, close together at the root, and the long cracks of old ivory.
    const ring = Math.sin(t * 90 * (1.2 - t * 0.6)) > 0.86;
    return shade(t > 0.86 ? 0xfdf9ec : c, (ring ? 0.84 : 1) * (0.95 + hash3(i >> 1, j >> 2, k >> 1, 6) * 0.08));
  };
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU + 0.6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const tall = q % 2 ? 4.5 : 6;
    B.bend([c * r * 0.6, 0.1, s * r * 0.6], [c * r * 1.46, tall * 0.62, s * r * 1.46], [c * r * 0.22, tall, s * r * 0.22], 0.36, 0.06, (i, j, k, t) => ivory(t, i, j, k), false, 14);
    // The jaw it is set in, banded in black iron by whoever claimed it.
    B.ball(c * r * 0.62, 0.34, s * r * 0.62, 0.46, 0.4, 0.46, (i, j, k, d) => (d > 0.72 ? shade(BONE[(i + k) % 3], 0.78) : null));
    B.limb([c * r * 0.86, 1.25, s * r * 0.86], [c * r * 0.9, 1.42, s * r * 0.9], 0.4, 0.39, (i, j, k) => ((i + j + k) % 7 === 0 ? gilt(i, j, k) : darkIron(i, j, k)));
  }
  // The heart: one tall crystal lit from inside, and splinters round it.
  crystal(B, 0, 0, 3.7, 0.42, 0, 0, 0.3);
  B.fill(-0.5, 0.5, -0.5, 0.5, 3.1, 0.5, (x, y, z, i, j, k) => (Math.abs(x) + Math.abs(z) < 0.5 - y * 0.06 && (Math.abs(x) < 0.1 || Math.abs(z) < 0.1) ? (hash3(i, j >> 1, k, 3) > 0.35 ? 0xc8f4ff : 0x7fe0ff) : null), true);
  for (let q = 0; q < 5; q++) { const a = q * 1.26; crystal(B, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 1.2 + (q % 3) * 0.4, 0.17, Math.cos(a) * 0.14, Math.sin(a) * 0.14, q); }
  return B;
}

/** A wall of packed snow, cut in blocks and rounded by the wind, with stakes and a claw-marked shield driven into it. */
export function snowwall({ hw, hd }) {
  const B = new Block(hw * 2 + 0.3, 2.1, hd * 2 + 0.3, 0.08);
  const [bw, bh] = [0.62, 0.36];
  B.fill(-hw, 0, -hd, hw, 1.5, hd, (x, y, z, i, j, k) => {
    const row = Math.floor(y / bh);
    const u = x / bw + (row % 2) * 0.5 + 40;
    const col = Math.floor(u);
    const end = Math.max(0, Math.abs(x) - hw + 0.4) / 0.4;
    const most = 1.02 + (Math.floor((x + hw) / 1.24) % 2 ? 0.26 : 0) + Math.sin(x * 2.1) * 0.05;
    const half = hd * (1 - (y / most) ** 3 * 0.42) * Math.sqrt(Math.max(0, 1 - end ** 2)) + (hash3(col, row, 0, 8) - 0.5) * 0.09;
    if (y > most - end * 0.4 || Math.abs(z) > half) return null;
    const joint = (u - col) * bw < 0.09 || y - row * bh < 0.08;
    if (joint && Math.abs(z) > half - 0.09 && y < most - 0.2) return 0xa9cbe6;
    return y > most - 0.18 ? snow(i, j, k) : shade(snow(i, j, k), 0.88 + hash3(col, row, 1, 8) * 0.1);
  });
  for (let q = 0; q < 4; q++) {
    const x = -hw + 0.6 + q * ((hw * 2 - 1.2) / 3);
    const s = q % 2 ? 1 : -1;
    B.limb([x, 0.7, 0], [x + 0.12, 1.86, s * 0.34], 0.075, 0.06, (i, j, k, t) => (t > 0.82 ? 0xf0dcb4 : shade(oak(i, j, k), 0.85)));
    B.box(x - 0.05, 1.3, s * 0.18 - 0.12, x + 0.17, 1.42, s * 0.18 + 0.12, q % 2 ? 0x2a5aa4 : 0xa83a30);
  }
  for (const s of [-1, 1]) B.beam(s * hw * 0.42, 0.62, s * (hd - 0.06), 0.34, 0.34, 0.06, [s * -0.2, 0, 0], (i, j, k, p) => {
    const d = Math.hypot(p[0], p[1]);
    if (d > 0.34) return null;
    if (d > 0.27) return darkIron(i, j, k);
    const claw = Math.abs(((p[0] + p[1] * 0.35) * 8 + 40.5) % 1 - 0.5) < 0.16 && Math.abs(p[0]) < 0.19;
    return claw ? 0xe8f2fa : 0x2f5f9c;
  });
  return B;
}

/** Blocks sawn out of the lake for the ice house, each with whatever the lake had in it. */
export function iceblocks({ hw, hd }) {
  const B = new Block(hw * 2 + 0.2, 1.9, hd * 2 + 0.2, 0.08);
  const block = (x0, y0, z0, x1, y1, z1, n, inside) => B.box(x0, y0, z0, x1, y1, z1, (i, j, k) => {
    const [x, y, z] = [(i + 0.5 - B.cx) * B.v, (j + 0.5) * B.v, (k + 0.5 - B.cz) * B.v];
    const near = [Math.min(x - x0, x1 - x), Math.min(y - y0, y1 - y), Math.min(z - z0, z1 - z)];
    if (near.filter((d) => d < 0.085).length > 1) return 0xe8f8ff;
    if (y1 - y < 0.09) return hash3(i >> 2, 0, k >> 2, n) > 0.3 ? snow(i, j, k) : ICE[3];
    const [u, w] = [near[0] < near[2] ? z - (z0 + z1) / 2 : x - (x0 + x1) / 2, y - (y0 + y1) / 2];
    const held = inside?.(u, w);
    if (held) return held;
    // Light goes in at the top and is lost lower down; saw marks run across.
    const t = (y - y0) / (y1 - y0);
    return shade(mix(ICE[4], ICE[3], 0.15 + t * 0.7), j % 5 === 0 ? 0.94 : 1);
  });
  const fish = (u, w) => (Math.hypot(u / 0.3, w / 0.11) < 1 ? (Math.abs(u - 0.17) < 0.05 && w > 0 ? 0x10243a : w > 0 ? 0x3f6f94 : 0x7fa8c0) : u < -0.24 && u > -0.44 && Math.abs(w) < (-u - 0.22) * 0.8 ? 0x35628a : null);
  const sword = (u, w) => { const p = u * 0.8 + w * 0.6; const q = -u * 0.6 + w * 0.8; return Math.abs(p) < 0.42 && Math.abs(q) < 0.05 ? (p < -0.24 ? 0x4a3424 : 0x52708c) : Math.abs(p + 0.22) < 0.05 && Math.abs(q) < 0.16 ? 0xa88430 : null; };
  block(-hw, 0, -hd, hw, 0.8, -0.06, 1, fish);
  block(-hw, 0, 0.02, hw - 0.12, 0.88, hd, 2, sword);
  block(-hw + 0.24, 0.8, -hd + 0.3, hw - 0.08, 1.44, 0.24, 3, null);
  // The saw, left in the last of them, and the tongs.
  B.beam(0.1, 1.1, 0.86, 0.04, 0.42, 0.17, [0.3, 0, 0], (i, j, k, p) => (p[2] > 0.12 && j % 2 ? null : steel(i, j, k)));
  B.limb([0.1, 1.5, 0.72], [0.1, 1.62, 0.95], 0.06, 0.06, oak);
  return B;
}
