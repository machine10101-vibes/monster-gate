/**
 * The Yeti King's greataxe, sculpted once and used twice: the Ravenous Snow Yeti King carries it, and
 * a hunter who is lucky enough to take it from him wields the same model. A long haft of rimed black
 * wood bound in ice, a fur-wrapped grip, and a double-bitted head of glacier ice: deep blue at the core,
 * paling to a white edge that glows, with icicle teeth along both edges, frost runes burning in the
 * cheeks, and a crown of ice spikes on top. The haft runs along +z and the head lies flat in the x-z
 * plane, like a sword blade, so the catalog shows its face; held, it is stood on edge like a sword
 * (EDGE_HOLD) and swings edge first.
 */
import { hash3, jitter } from '../engine/voxel.js';

const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));

export const KING_AXE = {
  core: 0x102651,
  mid: 0x235e99,
  pale: 0x53bae6,
  frost: 0xd6eefc,
  edge: 0xd8fbff,
  rune: 0x53faff,
  wood: 0x2a2f38,
  woodHi: 0x3c4450,
  fur: 0xe8eef2,
  furLo: 0xb8c6d2,
  leather: 0x4a3a30,
  iron: 0x2a3a4e,
  ironHi: 0x51677f,
};
const P = KING_AXE;

/** Where the head sits on the haft, in voxels from the grip. */
const HEAD0 = 104;
const HEAD1 = 156;

export function kingAxeVoxels(K) {
  const c = K.ctx();
  // A spike of ice for a pommel.
  for (let z = -22; z < -8; z++) {
    const r = 0.6 + ((z + 22) / 14) * 2.2;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      if (Math.hypot(x + 0.5, y + 0.5) > r) continue;
      const tip = z < -18;
      c.set(x, y, z, tip ? P.edge : J(z < -14 ? P.pale : P.mid, x, y, z, 801), tip);
    }
  }
  // Fur-wrapped grip with leather bands.
  for (let z = -8; z < 34; z++) {
    const band = z % 10 === 0 || z % 10 === 1;
    const r = band ? 3 : 2.7;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      if (Math.hypot(x + 0.5, y + 0.5) > r) continue;
      c.set(x, y, z, band ? J(P.leather, x, y, z, 802, 0.06) : J(hash3(x, y, z >> 1, 803) > 0.5 ? P.fur : P.furLo, x, y, z, 804, 0.04));
    }
  }
  // The haft: black wood, rimed, with a spiral of ice wound up it toward the head.
  for (let z = 34; z < HEAD1 + 4; z++) {
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      if (Math.hypot(x + 0.5, y + 0.5) > 2.4) continue;
      const rimed = hash3(x, y, z >> 2, 805) > 0.78;
      c.set(x, y, z, rimed ? J(P.frost, x, y, z, 806) : J(hash3(x, y >> 1, z >> 3, 807) > 0.5 ? P.wood : P.woodHi, x, y, z, 808, 0.05));
    }
    const a = z * 0.24;
    const sx = Math.cos(a) * 2.9;
    const sy = Math.sin(a) * 2.9;
    c.set(sx, sy, z, J(z > 70 ? P.pale : P.frost, z, 0, 0, 809, 0.03));
    if (z > 80 && z % 3 === 0) c.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4, z, P.rune, true);
  }
  // Frost crystals growing out of the haft below the head, as if the cold creeps down it.
  for (let k = 0; k < 7; k++) {
    const z0 = 82 + k * 3;
    const a = k * 2.1;
    for (let s = 0; s < 6 - (k % 3); s++) {
      const r = 3 + s * 0.9;
      c.set(Math.cos(a) * r, Math.sin(a) * r, z0 + s * 0.8, s > 3 ? P.edge : P.pale, s > 3);
    }
  }
  // Socket: an iron collar with rivets, holding the head.
  for (let z = HEAD0 + 6; z < HEAD1 - 8; z++) {
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x + 0.5, (y + 0.5) * 0.7);
      if (d > 5) continue;
      const ring = z === HEAD0 + 6 || z === HEAD1 - 9;
      c.set(x, y, z, ring || (d > 4.3 && (z + y) % 9 === 0) ? J(P.ironHi, x, y, z, 810) : J(P.iron, x, y, z, 811, 0.05));
    }
  }
  // Ferrules straddle the frozen grip, away from the hand sockets.
  for (const z of [31, 35, 81, 104, 109, 146]) {
    const r = z < 100 ? 4 : 6;
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
      if (Math.hypot(x, y) > r) continue;
      c.set(x, y, z, 0xdda557);
      c.set(x, y, z + 1, P.iron);
    }
  }
  // Two crescent bits of glacier ice, one either side of the haft.
  for (const side of [-1, 1]) {
    for (let z = HEAD0; z <= HEAD1; z++) {
      const t = (z - HEAD0) / (HEAD1 - HEAD0);
      // A convex cutting edge with horns that sweep past the neck at both ends.
      const outer = 15 + 23 * Math.pow(Math.sin(Math.PI * t), 0.64) + 6 * Math.abs(2 * t - 1) ** 12;
      for (let a = 4; a <= outer + 4; a++) {
        const tooth = a > outer && z % 7 < 3 && a - outer < 4 - (z % 7);
        if (a > outer && !tooth) continue;
        // The neck only joins the socket across the middle of the head; the horns stand free.
        if (a < 10 + 10 * Math.abs(2 * t - 1) ** 3 && (t < 0.2 || t > 0.8)) continue;
        const y = side * a;
        const d = outer - a;
        const thick = tooth || d < 2.5 ? 0 : a < 16 ? 2 : 1;
        for (let x = -thick; x <= thick; x++) {
          if (tooth || d < 1.4) c.set(x, y, z, P.edge, true);
          else if (d < 5) c.set(x, y, z, d < 3 ? P.frost : P.core);
          else if (d < 6) c.set(x, y, z, J(P.frost, x, y, z, 812, 0.03));
          else {
            const band = hash3(Math.floor((a + z * 0.4) / 5), Math.floor(z / 7), side + 2, 813);
            const col = band > 0.72 ? P.pale : band > 0.4 ? P.mid : P.core;
            c.set(x, y, z, J(Math.abs(x) === thick && thick > 0 ? col : P.core, x, y, z, 814, 0.04));
          }
        }
      }
      // A frost rune burning in each cheek: a ring crossed by a spike.
      const ry = side * 22;
      const rz = (HEAD0 + HEAD1) / 2;
      for (let a = 14; a <= 30; a++) {
        const dy = side * a - ry;
        const dz = z - rz;
        const ring = Math.abs(Math.hypot(dy, dz) - 6) < 0.7;
        const spike = Math.abs(dz) < 0.6 && Math.abs(dy) < 8;
        if (ring || spike) for (const x of [-2, 2]) c.set(x, side * a, z, P.rune, true);
      }
    }
  }
  // The same frostheart and radiating spokes as the throne on both cheeks.
  for (const face of [-1, 1]) for (let u = -16; u <= 16; u++) for (let v = -19; v <= 19; v++) {
    const d = Math.abs(u) + Math.abs(v) * 0.8;
    if (d > 15) continue;
    const spoke = Math.abs(Math.abs(u) - Math.abs(v)) < 1 || v === 0 || u === 0;
    const lit = d < 5 || (d < 12 && spoke);
    const col = d > 13 ? 0xeabb75 : d > 12 ? P.iron : lit ? (u < 0 ? P.rune : P.edge) : d < 7 ? P.mid : P.core;
    const height = d < 7 ? 9 - d * 0.45 : 6 - Math.abs(u) * 0.19;
    for (let k = 2; k <= height; k++) c.set(face * k, u, 130 + v, col, lit);
  }
  // A crown of ice spikes on top of the head.
  for (const [px, py, len] of [[0, 0, 22], [0, 5, 12], [0, -5, 12]]) {
    for (let s = 0; s < len; s++) {
      const r = 3.2 * (1 - s / len) + 0.4;
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        if (Math.hypot(x + 0.5 - px, y + 0.5) > r) continue;
        const tip = s > len - 4;
        c.set(x, y + py + Math.sign(py) * s * 0.35, HEAD1 - 8 + s, tip ? P.edge : J(s > len * 0.5 ? P.pale : P.mid, x, y, s, 815), tip);
      }
    }
  }
  // Sculpted with the bits along y; lay the head flat (bits along x) by swapping the two axes. The haft,
  // collar and crown are round, so only the head turns.
  const flat = K.ctx();
  c.each((x, y, z, col, glow) => flat.set(y, x, z, col, glow));
  return flat.done();
}
