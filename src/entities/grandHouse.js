/**
 * The twenty houses of the two great instances: what each boss of Castle Hollowmere and the Loomdeep is made of, for
 * everything it leaves behind. A house has its colours, a hard surface (`plate`), a soft one (`soft`), a mark, a fire of
 * its own (`fire`) and the way it binds a grip, so that a boss's sword, helm, ring and trophy belong together.
 *
 *   weapons   src/entities/forgedGrand.js
 *   armour    src/entities/armorGrand.js
 *   trinkets  src/entities/grandTrinkets.js
 *   parts     src/entities/materialsGrand.js
 *
 * Surfaces are painted flat: `u` across and `z` along, both in forgeKit's units, and `k` to lighten or darken. They are
 * laid in cells and bands rather than speckled, which keeps a suit's faces few.
 */
import { hash3, clamp } from '../engine/voxel.js';
import { lit, met, tone, blend, horn, wraps } from './forgeKit.js';
import { wrapT } from './forgedBeasts.js';

export const cell = (u, z, s, seed = 1) => hash3(Math.floor(u / s), Math.floor(z / s), seed, 77);
export const at = (R, k) => R[clamp(Math.round(k * (R.length - 1)), 0, R.length - 1)];
const same = (c) => c;

/* ------------------------------ surfaces ------------------------------ */

export const TEX = {
  /** Beaten plate, a spot of rust or moss on it here and there. */
  beaten: (R, { metal = true, spot = null, much = 0.1, size = 3 } = {}) => (u, z, k = 1) => {
    if (spot !== null && Math.sin(u * 0.62 + Math.sin(z * 0.41) * 1.7) + Math.sin(z * 0.53 + Math.sin(u * 0.37 + 1) * 1.9) > 1.92 - much * 2.2) return tone(cell(u, z, 1.4, 3) > 0.5 ? spot : tone(spot, 0.8), k);
    const n = cell(u + Math.floor(z / size) * size * 0.5, z, size);
    return tone((metal ? met : same)(at(R, n > 0.8 ? 0.5 : 0.42)), n < 0.18 ? k * 0.9 : k);
  },
  /** Lames lapping downward, `pitch` deep, a bright lip and a dark seam to each. */
  lames: (R, { pitch = 5, metal = true, seam = null } = {}) => (u, z, k = 1) => {
    const v = wrapT(z, pitch), M = metal ? met : same;
    return v < 0.75 ? seam ?? M(at(R, 0.12)) : v < 1.6 ? M(tone(at(R, 0.8), k)) : tone(M(at(R, cell(u, z, 2.8) > 0.75 ? 0.56 : 0.44)), k);
  },
  /** Feathers or scales in rows, a quill down each. */
  feather: (R, { w = 3.4, h = 4, metal = false, quill = 0.72, tip = 0.05 } = {}) => (u, z, k = 1) => {
    const row = Math.floor(z / h), f = z / h - row, q = wrapT(u / w + (row & 1) * 0.5, 1) - 0.5, d = Math.hypot(q * 1.5, 1 - f), M = metal ? met : same;
    return d > 1.05 ? M(at(R, tip)) : d > 0.86 ? M(tone(at(R, 0.7), k)) : Math.abs(q) < 0.09 ? M(tone(at(R, quill), k)) : tone(M(at(R, 0.34 + (cell(u + (row & 1) * w * 0.5, z, w, 4) > 0.6 ? 0.14 : 0))), k * (1.1 - f * 0.18));
  },
  /** Shell in bands, `seam` showing in the cracks between. */
  shell: (R, { pitch = 5.4, seam = null, pit = 0.12, metal = false } = {}) => (u, z, k = 1) => {
    const v = wrapT(z + Math.cos(u * 0.42) * 0.8, pitch), M = metal ? met : same;
    if (v < 0.9) return seam ?? at(R, 0.05);
    if (v > pitch - 1) return M(tone(at(R, 0.86), k));
    return tone(M(at(R, cell(u, z, 1.9, 5) < pit ? 0.2 : 0.3 + (v / pitch) * 0.34)), k);
  },
  /** Blocks of cut stone, cracked, with moss in the joints and water shining in the cracks. */
  stone: (R, { moss, wet = null } = {}) => (u, z, k = 1) => {
    const row = Math.floor(z / 5.2), v = wrapT(z, 5.2), q = wrapT(u + (row & 1) * 4, 8), h = cell(u + (row & 1) * 4, z, 8, 6);
    const c = Math.abs(Math.sin(u * 0.55 + Math.sin(z * 0.6) * 1.3 + row) * 2.4);
    if (wet !== null && h > 0.6 && c < 0.24) return wet;
    if (v < 0.7 || q < 0.6) return cell(u, z, 3.2, 7) < 0.4 ? moss : at(R, 0.1);
    return cell(u, z, 2.7, 8) < 0.08 ? moss : tone(at(R, 0.36 + h * 0.26 + (v > 4.4 ? 0.14 : 0)), k);
  },
  /** Patches of different hide sewn edge to edge with cord. */
  patch: (Rs, { cord, size = 7 } = {}) => (u, z, k = 1) => {
    let a = 1e9, b = 1e9, id = 0;
    const cu = Math.floor(u / size), cz = Math.floor(z / size);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const x = cu + i, y = cz + j, d = Math.hypot(u / size - x - 0.2 - hash3(x, y, 1, 78) * 0.6, z / size - y - 0.2 - hash3(x, y, 2, 78) * 0.6);
      if (d < a) { b = a; a = d; id = hash3(x, y, 3, 78); } else if (d < b) b = d;
    }
    const e = (b - a) * size;
    if (e < 0.7) return at(Rs[0], 0);
    if (e < 2.1 && wrapT(u + z, 2.6) < 0.8) return cord;
    const R = Rs[Math.floor(id * Rs.length)];
    return tone(at(R, 0.5 + (cell(u, z, 2.6, 9) - 0.5) * 0.3), k);
  },
  /** Honeycomb, some of the cells full and lit. */
  comb: ({ wall, dark, full, size = 2.6, much = 0.42 }) => (u, z, k = 1) => {
    const c = hexAt(u, z, size);
    return c.e < 0.34 ? tone(wall, k) : c.id < much ? full(0.35 + c.id * 1.2) : dark;
  },
  /** Cloth hanging in folds, `line` to edge every so many of them. */
  folds: (R, { w = 0.8, hem = null } = {}) => (u, z, k = 1) => {
    const s = Math.sin(u * w + z * 0.05) + Math.sin(u * w * 0.43 + 2) * 0.4;
    return tone(at(R, s > 0.7 ? 0.66 : s > -0.2 ? 0.5 : s > -0.9 ? 0.36 : 0.22), hem !== null && z < hem ? k * 0.85 : k);
  },
  /** Leather, with an old crease or two in it. */
  leather: (R, { crease = 7 } = {}) => (u, z, k = 1) => (Math.abs(wrapT(z + Math.sin(u * 0.4) * 1.2, crease) - 1) < 0.32 && cell(u, z, 4, 11) > 0.4 ? at(R, 0.2) : tone(at(R, 0.4 + (cell(u, z, 2.8, 10) > 0.7 ? 0.16 : 0)), k)),
  /** Fur in hanging locks. */
  shag: (R, { w = 1.9, h = 5.2 } = {}) => (u, z, k = 1) => {
    const c = Math.floor(u / w), v = wrapT(z + hash3(c, 0, 5, 77) * h, h) / h, n = hash3(c, Math.floor((z + hash3(c, 0, 5, 77) * h) / h), 6, 77);
    return tone(at(R, v < 0.14 ? 0.04 : 0.18 + (1 - v) * 0.4 + n * 0.2), k);
  },
  /** Silk wound on in slanting turns. */
  wound: (R, { pitch = 3, slant = 0.5, thread = null, every = 5 } = {}) => (u, z, k = 1) => {
    const a = z + u * slant, n = Math.floor(a / pitch), v = wrapT(a, pitch) / pitch;
    if (thread !== null && wrapT(n, every) === 0 && v < 0.4) return thread;
    return tone(at(R, v < 0.2 ? 0.34 : v > 0.8 ? 0.9 : 0.56 + hash3(n, 3, 0, 77) * 0.2), k);
  },
  /** Moth's down: soft, banded, with a dust of light on it. */
  down: (R, { dust = null, pitch = 6 } = {}) => (u, z, k = 1) => {
    const v = wrapT(z + Math.sin(u * 1.4) * 0.7, pitch) / pitch;
    if (dust !== null && cell(u, z, 1.3, 12) > 0.965) return dust;
    return tone(at(R, v < 0.18 ? 0.24 : v < 0.4 ? 0.5 : cell(u, z, 2.2, 13) > 0.5 ? 0.76 : 0.64), k);
  },
  /** Figured cloth: a small device set out in a net over folds. */
  brocade: (R, { fig, w = 6, h = 8, r = 1.5 } = {}) => {
    const F = TEX.folds(R);
    return (u, z, k = 1) => {
      const row = Math.floor(z / h), a = wrapT(u + (row & 1) * w * 0.5, w) - w / 2, b = wrapT(z, h) - h / 2, d = Math.abs(a) / r + Math.abs(b) / (r * 1.6);
      return d < 1 && d > 0.45 ? tone(fig, k) : F(u, z, k);
    };
  },
};
/** The cell of a comb at (u, v): its number and how far in from the wall the point lies. */
export function hexAt(u, v, s) {
  const w = s * Math.sqrt(3), h = s * 1.5;
  let best = 1e9, next = 1e9, id = 0;
  const r0 = Math.round(v / h);
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const off = (r & 1) * 0.5, c0 = Math.round(u / w - off);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      const d = Math.hypot(u - (c + off) * w, v - r * h);
      if (d < best) { next = best; best = d; id = hash3(c, r, 0, 79); } else if (d < next) next = d;
    }
  }
  return { e: (next - best) / 2, id };
}

/* ------------------------------ marks ------------------------------ */

/** Devices worn on a breast, a pommel or a clasp: fn(a, b) over -1 to 1 gives 0 outside, 1 for the device, 2 for its light. */
const M = {
  coffin: (a, b) => { const w = b > 0.3 ? 0.62 - (b - 0.3) * 0.44 : 0.36 + (b + 1) * 0.2; const x = Math.abs(a); return Math.abs(b) > 1 || x > w ? 0 : x > w - 0.16 || Math.abs(b) > 0.86 ? 1 : x < 0.1 && b > -0.6 && b < 0.7 ? 2 : Math.abs(b - 0.34) < 0.1 && x < 0.32 ? 2 : 0; },
  rake: (a, b) => (Math.abs(b) < 0.95 && [-0.6, -0.1, 0.4].some((o, i) => Math.abs(a - o - b * 0.3) < 0.13 * (1 - Math.abs(b) * 0.7) + 0.03 * i) ? 2 : 0),
  axes: (a, b) => { const x = Math.abs(a); if (Math.hypot(a, b - 0.25) < 0.12) return 2; return Math.hypot(x - 0.2, b - 0.25) < 0.78 && Math.hypot(x - 0.16, b - 0.98) > 0.46 && Math.hypot(x - 0.16, b + 0.48) > 0.46 && x > 0.1 ? 1 : x < 0.1 && Math.abs(b) < 1 ? 1 : 0; },
  raven: (a, b) => { const x = Math.abs(a); if (x < 0.15 && b > -0.75 && b < 0.72) return x < 0.06 && b > 0.44 ? 2 : 1; const top = 0.62 - (x - 0.5) ** 2 * 0.9, low = 0.2 - x * 0.3 - Math.abs(wrapT(x, 0.26) - 0.13) * 2.2; return x < 1 && b < top && b > low ? 1 : 0; },
  drop: (a, b) => { const r = b < -0.2 ? Math.sqrt(Math.max(0, 0.36 - (b + 0.3) ** 2)) : Math.max(0, (1 - b) * 0.46); const x = Math.abs(a); return b < -0.92 || b > 1 || x > r ? 0 : x > r - 0.14 || b < -0.78 ? 1 : 2; },
  eye: (a, b) => { const lid = 0.62 * (1 - a * a); if (Math.abs(b) < lid && Math.abs(a) < 1) return Math.hypot(a, b) < 0.34 ? 2 : Math.abs(b) > lid - 0.16 ? 1 : 0; return Math.abs(Math.abs(a) - 0.42) < 0.1 && b < -0.5 && b > -1 ? 2 : 0; },
  serpent: (a, b) => (Math.abs(a) < 0.09 && Math.abs(b) < 1 ? 1 : Math.abs(a - Math.sin(b * 5) * 0.42) < 0.13 && b > -0.9 && b < 0.8 ? 2 : Math.hypot(a, b) > 0.86 && Math.hypot(a, b) < 1 ? 1 : 0),
  stitch: (a, b) => { const x = Math.abs(a), y = Math.abs(b); return Math.abs(x - y) < 0.15 && x < 0.8 ? 1 : Math.hypot(x, y) < 0.24 ? 2 : Math.abs(Math.hypot(x, y) - 0.9) < 0.08 ? 1 : 0; },
  vow: (a, b) => { const p = Math.hypot(a + 0.3, b), q = Math.hypot(a - 0.3, b); return Math.abs(p - 0.56) < 0.11 ? 1 : Math.abs(q - 0.56) < 0.11 ? 2 : 0; },
  sun: (a, b) => { const r = Math.hypot(a, b), w = Math.atan2(b, a) * (6 / Math.PI); const t = Math.abs(wrapT(w, 1) - 0.5) * 2; return r < 0.44 ? 0 : r < 0.6 ? 2 : r < 0.62 + t * 0.4 ? (r < 0.72 ? 2 : 1) : 0; },
  sting: (a, b) => { const r = Math.hypot(a - 0.05, b + 0.05), w = Math.atan2(b + 0.05, a - 0.05); if (w > -2.5 && w < 2.1 && Math.abs(r - 0.68) < 0.17) return wrapT(w * 1.6, 1) < 0.16 ? 0 : 1; return Math.abs(a + 0.42 - b * 0.1) < 0.24 * (0.9 - b) * 0.8 && b > -0.2 && b < 0.9 ? 2 : 0; },
  sickles: (a, b) => { const x = Math.abs(a); return Math.hypot(x - 0.1, b) < 0.9 && Math.hypot(x + 0.16, b - 0.1) > 0.78 ? (Math.hypot(x - 0.1, b) > 0.78 ? 2 : 1) : Math.hypot(a, b + 0.1) < 0.18 ? 2 : 0; },
  cap: (a, b) => { const x = Math.abs(a); return b > 0 && Math.hypot(a, b * 1.25) < 0.95 ? (Math.hypot(x - 0.4, b - 0.3) < 0.14 || Math.hypot(a, b - 0.56) < 0.15 ? 2 : 1) : b <= 0 && b > -0.14 && x < 0.86 ? 2 : x < 0.2 && b <= 0 && b > -0.95 ? 1 : 0; },
  hive: (a, b) => { const x = Math.abs(a), h = Math.max(x * 0.87 + Math.abs(b) * 0.5, Math.abs(b)); return h > 0.95 ? 0 : h > 0.8 ? 1 : wrapT(b * 2.6, 1) < 0.3 ? 1 : x < 0.2 && b < -0.3 ? 0 : 2; },
  wasp: (a, b) => { const w = 0.6 * Math.sqrt(Math.max(0, 1 - ((b - 0.2) / 0.8) ** 2)) * (b < 0.2 ? 0.7 + b * 0.5 + 0.2 : 1), x = Math.abs(a); return b < -0.55 && x < 0.1 && b > -1 ? 2 : x < w ? (wrapT(b * 3.4, 1) < 0.46 ? 2 : 1) : 0; },
  moth: (a, b) => { const x = Math.abs(a); if (x < 0.08 && Math.abs(b) < 0.7) return 1; const up = Math.hypot((x - 0.5) / 0.5, (b - 0.24 - x * 0.2) / 0.46), dn = Math.hypot((x - 0.36) / 0.34, (b + 0.42) / 0.36); return up < 1 ? (Math.hypot(x - 0.56, b - 0.36) < 0.16 ? 2 : 1) : dn < 1 ? 1 : 0; },
  maw: (a, b) => { const r = Math.hypot(a, b), t = Math.abs(wrapT(Math.atan2(b, a) * (5 / Math.PI), 1) - 0.5) * 2; return r > 0.98 ? 0 : r > 0.8 ? 1 : r > 0.78 - t * 0.44 ? 1 : 2; },
  legs: (a, b) => { const x = Math.abs(a); if (Math.abs(b) > 0.96) return 0; const v = wrapT(b * 3.2, 1); return x < 0.24 ? (v < 0.18 ? 0 : 1) : x < 0.8 && Math.abs(v - 0.5 - (x - 0.24) * 0.6) < 0.16 ? 2 : 0; },
  spindle: (a, b) => { const x = Math.abs(a); return Math.abs(b) < 0.98 && x < 0.08 ? 1 : Math.abs(b) < 0.6 && x < 0.44 * (1 - (b / 0.6) ** 2) ? (wrapT((a + b) * 3.2, 1) < 0.4 ? 2 : 1) : Math.abs(b + 0.68) < 0.08 && x < 0.3 ? 1 : 0; },
  web: (a, b) => { const r = Math.hypot(a, b), w = Math.atan2(b, a) * (4 / Math.PI), e = Math.abs(wrapT(w, 1) - 0.5); if (r > 1) return 0; if (r < 0.22) return 2; return (0.5 - e) * r < 0.05 ? 1 : wrapT(r * (1 + e * e * 0.7) * 3.6, 1) < 0.24 ? 1 : 0; },
};

/* ------------------------------ houses ------------------------------ */

const LEATHER = [0x17130f, 0x28211a, 0x3b3127, 0x504336, 0x695946, 0x85745e];
const IRON = [0x23232a, 0x3a3b46, 0x565866, 0x787c8e, 0xa2a8ba, 0xd6dce8];
const GOLD = [0x3a2210, 0x64401a, 0x946428, 0xc08c3e, 0xe4b860, 0xf8e0a0];
const BONE = [0x6a5a44, 0xa08c6a, 0xccb890, 0xf0e4c4];

/** hard, soft: ramps dark to light. trim: [low, high]. glow: [deep, mid, hot, white]. bone: horn and tooth, root to tip. */
const make = (o) => {
  const [g0, g1, g2, g3] = o.glow;
  const H = {
    ...o,
    fire: (h) => lit(h > 0.82 ? g3 : h > 0.55 ? g2 : h > 0.26 ? g1 : g0),
    flame: [g1, g2, g3],
    gem: [g1, g3, g0],
    ring: o.trim[1], h: o.h ?? 1.8, bevel: o.bevel ?? 3,
    tusk: horn(o.bone[0], o.bone[1], o.bone[3], 0),
    M: (c) => (o.metal === false ? c : met(c)),
    trimT: (c = 1) => met(tone(o.trim[1], c)), trimLo: met(o.trim[0]),
    teeth: () => [() => 0, () => 0],
  };
  /** The house's mark at (u, v), r across: `one` paints the device and `two` the light in it; null off it. */
  H.sign = (u, v, r, one = H.trimT(), two = H.fire(0.7)) => { const k = M[o.mark](u / r, v / r); return k === 1 ? one : k === 2 ? two : null; };
  H.edge = (d, w = 2.4) => met(d < 0.5 ? blend(o.steel[2], 0xffffff, 0.5) : blend(o.steel[2], o.steel[1], d / w));
  /** A blade of the house's steel: a bright ground edge on the side(s) cut, a line of light or trim down the flat. */
  H.skin = ({ cut = 0, body = null, vein = 0.55, veinAt = 0, from = 0.05, to = 0.86, wide = 2.6 } = {}) => (p) => {
    const keen = cut === 0 || p.side === cut;
    if (keen && p.d < wide) return p.d > wide - 0.5 ? met(o.steel[0]) : H.edge(p.d, wide);
    if (vein && p.t > from && p.t < to) { const v = Math.abs(p.s - (typeof veinAt === 'function' ? veinAt(p) : veinAt)); if (v < vein) return H.fire(1 - v / vein * 0.5 - p.t * 0.3); if (v < vein + 0.5) return tone(met(o.steel[0]), 0.7); }
    return body ? body(p) : p.d < 0.6 ? met(o.steel[1]) : H.plate(p.s, p.a);
  };
  return H;
};

const soulGlow = [0x0c6a62, 0x1aa898, 0x4af0d4, 0xe0fff8];
const gore = [0x6a0616, 0xb01026, 0xf0283e, 0xffc8c8];
const spark = [0x1c3c80, 0x3a78e8, 0x7ab8ff, 0xf0faff];
const bile = [0x3a6408, 0x6ab018, 0xb0f03a, 0xf6ffc8];
const honey = [0x9a4a06, 0xe88a14, 0xffc040, 0xfff2b0];
const spore = [0x5a1a78, 0xa838cc, 0xe07af4, 0xffe0ff];

export const HOUSE = {
  /* ------------------------------ Castle Hollowmere ------------------------------ */
  gravewright: make({
    glow: soulGlow, trim: [0x3c4038, 0x8a9088], steel: [0x4a4e4c, 0x868e8c, 0xd2dcd8], bone: BONE, mark: 'coffin', dark: 0x14100c,
    hard: IRON, soft: LEATHER, extra: [0x4a0c12, 0x7a141c, 0xa82630],
    plate: TEX.beaten(IRON, { spot: 0x6a4028, much: 0.16 }), soften: TEX.leather(LEATHER),
    wrap: wraps.rag(0x6e6654, 0x2c2014, 3), haft: (z, ang) => tone(0x5a4630, 0.92 + Math.sin(ang * 3 + z * 0.12) * 0.12),
  }),
  grimmaul: make({
    glow: [0x8a3a06, 0xe07a10, 0xffb43a, 0xfff0b0], trim: [0x4a4c56, 0xa8acb8], steel: [0x5a5248, 0xa89a80, 0xf0e4c4], bone: BONE, mark: 'rake', dark: 0x120e0d,
    hard: IRON, soft: [0x14100f, 0x2a211e, 0x43372f, 0x5e4e44, 0x7e6c5e, 0xa08e7c], extra: [0x4a0e14, 0x74161e, 0xa02830],
    plate: TEX.beaten(IRON, { spot: 0x5a3a28 }), soften: TEX.shag([0x14100f, 0x2a211e, 0x43372f, 0x5e4e44, 0x7e6c5e, 0xa08e7c]),
    wrap: wraps.wind(0x5a3a28, 0x1c1210, 2.6), haft: (z, ang) => tone(BONE[1], 0.94 + Math.sin(ang * 2 + z * 0.3) * 0.1), h: 2.1,
  }),
  headsman: make({
    glow: gore, trim: [0x4c4e5a, 0x9a9eac], steel: [0x4a4c58, 0x8c92a4, 0xe4e8f4], bone: BONE, mark: 'axes', dark: 0x180406,
    hard: [0x1e1e26, 0x32343e, 0x4c4e5c, 0x6c7080, 0x9298a8, 0xc6ccd8], soft: [0x2a060c, 0x4a0a12, 0x74121c, 0x9a1c26, 0xbe3238, 0xdc5a58], extra: [0x3a281a, 0x5c4028, 0x82603e],
    plate: TEX.beaten([0x1e1e26, 0x32343e, 0x4c4e5c, 0x6c7080, 0x9298a8, 0xc6ccd8], { spot: 0x7a1a20, much: 0.12 }), soften: TEX.folds([0x2a060c, 0x4a0a12, 0x74121c, 0x9a1c26, 0xbe3238, 0xdc5a58]),
    wrap: wraps.cross(0x7a5a38, 0x2c1a10, met(0x9a9eac), 5), haft: (z, ang) => tone(0x4c3220, 0.92 + Math.sin(ang * 3 + z * 0.1) * 0.12), h: 2,
  }),
  sercorvin: make({
    glow: soulGlow, trim: [0x5a6274, 0xc6cedc], steel: [0x2c3850, 0x7c8cac, 0xe4ecfa], bone: BONE, mark: 'raven', dark: 0x0c0f16,
    hard: [0x141a26, 0x232e42, 0x3a4862, 0x566688, 0x8294b6, 0xc4d2e6], soft: [0x0c0f16, 0x161c28, 0x242e3e, 0x36425a, 0x506080, 0x8294b6], extra: [0x0e3a40, 0x187078, 0x2ab0a4],
    plate: TEX.beaten([0x141a26, 0x232e42, 0x3a4862, 0x566688, 0x8294b6, 0xc4d2e6]), soften: TEX.feather([0x0c0f16, 0x161c28, 0x242e3e, 0x36425a, 0x506080, 0x8294b6]),
    wrap: wraps.wire(0x36425a, 0xc6cedc, 4, 4), haft: (z, ang) => met(tone(0x36425a, 0.92 + Math.sin(ang * 2) * 0.1)), h: 1.7,
  }),
  countess: make({
    glow: gore, trim: [0x946428, 0xf0c468], steel: [0x6a0e1e, 0xb02a3a, 0xffd0d0], bone: [0x86707e, 0xb09aa4, 0xeee0e2, 0xfff6f4], mark: 'drop', dark: 0x140a10,
    hard: GOLD, soft: [0x2a0510, 0x4c0a18, 0x741022, 0x9c182e, 0xc42e42, 0xe8646a], extra: [0x120a10, 0x221620, 0x3a2834],
    plate: TEX.beaten(GOLD), soften: TEX.brocade([0x2a0510, 0x4c0a18, 0x741022, 0x9c182e, 0xc42e42, 0xe8646a], { fig: 0xc08c3e }),
    wrap: wraps.cross(0x3a2834, 0x120a10, met(0xf0c468), 4), haft: (z, ang) => (wrapT(z * 0.13 + ang / 6.283, 1) < 0.14 ? met(0xe4b860) : 0x2a1620), h: 1.5, bevel: 2.4,
  }),
  vorgrath: make({
    glow: spark, trim: [0x525764, 0xaeb4c0], steel: [0x3a3e4a, 0x767c8c, 0xd0d8e8], bone: [0x3e424e, 0x666c7a, 0x9298a6, 0xd0d6e0], mark: 'eye', dark: 0x1c1f26, metal: false,
    hard: [0x23262e, 0x383c46, 0x525764, 0x6e7482, 0x8c92a0, 0xb4bac6], soft: [0x1a241a, 0x2a3a26, 0x3e5232, 0x566e42, 0x74905a, 0x9ab47c], extra: [0x24321c, 0x3a4c2a, 0x546a3a],
    plate: TEX.stone([0x23262e, 0x383c46, 0x525764, 0x6e7482, 0x8c92a0, 0xb4bac6], { moss: 0x465c34, wet: lit(0x4a9cf0) }), soften: TEX.shag([0x1a241a, 0x2a3a26, 0x3e5232, 0x566e42, 0x74905a, 0x9ab47c], { w: 2.4, h: 4 }),
    wrap: wraps.rag(0x4e5a3c, 0x23262e, 5), haft: (z, ang) => TEX.stone([0x23262e, 0x383c46, 0x525764, 0x6e7482, 0x8c92a0, 0xb4bac6], { moss: 0x465c34 })(ang * 2, z), h: 2.3, bevel: 2.4,
  }),
  doctorthorne: make({
    glow: bile, trim: [0x6e4a16, 0xd8a848], steel: [0x5a6460, 0x98a6a0, 0xeef6f0], bone: [0x7a6a48, 0xb8a474, 0xdccca0, 0xf6ecd0], mark: 'serpent', dark: 0x0c0e0d,
    hard: GOLD, soft: [0x0c0e0d, 0x1a201d, 0x2a332e, 0x3e4a42, 0x566458, 0x788878], extra: [0x948a74, 0xc8bea4, 0xf0eadc],
    plate: TEX.beaten(GOLD, { spot: 0x3a6a4a, much: 0.12 }), soften: TEX.leather([0x0c0e0d, 0x1a201d, 0x2a332e, 0x3e4a42, 0x566458, 0x788878], { crease: 9 }),
    wrap: wraps.wind(0xc8bea4, 0x8a7a5a, 2.4), haft: (z, ang) => tone(0x3a2a1e, 0.92 + Math.sin(ang * 3 + z * 0.1) * 0.1), h: 1.6,
  }),
  patchwork: make({
    glow: spark, trim: [0x54402c, 0xb08448], steel: [0x4a505c, 0x8a92a2, 0xe0e8f4], bone: BONE, mark: 'stitch', dark: 0x181414,
    hard: IRON, soft: [0x2e3a34, 0x48584e, 0x64786a, 0x849a8a, 0xa6baa8], extra: [0x4a3424, 0x745238, 0x9e7650],
    plate: TEX.beaten(IRON, { spot: 0x7a4a28, much: 0.18 }),
    soften: TEX.patch([[0x2e3a34, 0x48584e, 0x64786a, 0x849a8a, 0xa6baa8], [0x3e2a30, 0x5e424a, 0x7e5c64, 0x9e7a80, 0xbc9a9c], [0x34342a, 0x52523e, 0x727256, 0x929272, 0xb2b292], [0x262e40, 0x3c485e, 0x56647e, 0x74849e, 0x98a6bc]], { cord: 0x1a1210 }),
    wrap: wraps.cross(0x7e5c64, 0x3e2a30, 0xd8c8a0, 5), haft: (z, ang) => met(tone(wrapT(z, 11) < 1 ? 0xb08448 : 0x565866, 0.92 + Math.sin(ang * 2) * 0.1)), h: 2,
  }),
  evaine: make({
    glow: [0x123c5a, 0x2a86b8, 0x7ad4f8, 0xf0fcff], trim: [0x6c868e, 0xe8f2f2], steel: [0x345868, 0x74a4ae, 0xe8fafa], bone: [0x8a5a5c, 0xc88a86, 0xeec0b4, 0xfff0e8], mark: 'vow', dark: 0x1a3038,
    hard: [0x46626c, 0x6c868e, 0x92aab0, 0xb6cacc, 0xd6e4e4, 0xf4fafa], soft: [0x46626c, 0x6c868e, 0x92aab0, 0xb6cacc, 0xd6e4e4, 0xf4fafa], extra: [0x122a22, 0x1e4234, 0x2e5e48],
    plate: TEX.beaten([0x46626c, 0x6c868e, 0x92aab0, 0xb6cacc, 0xd6e4e4, 0xf4fafa], { spot: 0x3a6a5a, much: 0.1 }), soften: TEX.folds([0x46626c, 0x6c868e, 0x92aab0, 0xb6cacc, 0xd6e4e4, 0xf4fafa]),
    wrap: wraps.wind(0xd6e4e4, 0x6c868e, 2.2), haft: (z, ang) => (cell(ang * 2, z, 3) > 0.8 ? 0x2e5e48 : tone(0x6a7a78, 0.9 + Math.sin(ang * 3 + z * 0.2) * 0.12)), h: 1.5, bevel: 2.6,
  }),
  sunlessduke: make({
    glow: [0x8a0a14, 0xe0202c, 0xff6a30, 0xffe6a0], trim: [0x946428, 0xf0c468], steel: [0x3a1420, 0x8a2434, 0xff9a80], bone: [0x221b2a, 0x4e425a, 0x74667e, 0xe4b860], mark: 'sun', dark: 0x09070d,
    hard: [0x100c16, 0x1e1826, 0x30283c, 0x483c56, 0x6a5c78, 0xa89ab0], soft: [0x1e0410, 0x3a0818, 0x5e0c20, 0x86142a, 0xb02a3a, 0xd85a5c], extra: GOLD,
    plate: TEX.beaten([0x100c16, 0x1e1826, 0x30283c, 0x483c56, 0x6a5c78, 0xa89ab0]), soften: TEX.brocade([0x1e0410, 0x3a0818, 0x5e0c20, 0x86142a, 0xb02a3a, 0xd85a5c], { fig: 0xc08c3e, w: 7, h: 9 }),
    wrap: wraps.wire(0x30283c, 0xf0c468, 4, 4), haft: (z, ang) => met(wrapT(z * 0.1 + ang / 6.283, 1) < 0.16 ? 0xe4b860 : 0x30283c), h: 1.8,
  }),
  /* ------------------------------ the Loomdeep ------------------------------ */
  khezzik: make({
    glow: honey, trim: [0x7a3e0c, 0xeeae3a], steel: [0x8a4a08, 0xe08c1c, 0xffe49a], bone: [0x5a2c06, 0xd2841e, 0xffc850, 0xfff0b8], mark: 'sting', dark: 0x1c100a, metal: false,
    hard: [0x1c100a, 0x362214, 0x55381e, 0x78522c, 0xa0743e, 0xd0a45c], soft: [0x4a2408, 0x7a3e0c, 0xa85c14, 0xd2841e, 0xeeae3a, 0xffd878], extra: [0x4a2408, 0x8a4c10, 0xd2841e],
    plate: TEX.shell([0x1c100a, 0x362214, 0x55381e, 0x78522c, 0xa0743e, 0xd0a45c], { seam: lit(0xf0941c) }), soften: TEX.shell([0x4a2408, 0x7a3e0c, 0xa85c14, 0xd2841e, 0xeeae3a, 0xffd878], { pitch: 4 }),
    wrap: wraps.wind(0x6a4828, 0x1c100a, 2.4), haft: (z, ang) => { const v = wrapT(z, 8); return v < 0.8 ? lit(0xe88a14) : tone(blend(0x55381e, 0xa0743e, v / 10), 0.94 + Math.sin(ang * 2) * 0.08); }, h: 2,
  }),
  siccara: make({
    glow: [0x1a7a5a, 0x34c08c, 0x7af4c4, 0xe8fff4], trim: [0xb8708c, 0xf6c4d4], steel: [0xa89c84, 0xdcd2be, 0xffffff], bone: [0x968a76, 0xdcd2be, 0xf2ecde, 0xf2a4c0], mark: 'sickles', dark: 0x4a3a40, metal: false,
    hard: [0x8a7e6c, 0xaca08a, 0xc8bca6, 0xdcd2be, 0xf0e9da, 0xffffff], soft: [0x7a3e58, 0xa8607c, 0xcc8aa4, 0xe6b0c2, 0xf6d0da, 0xfff0f4], extra: [0x8a4a66, 0xb8708c, 0xdc9cb2],
    plate: TEX.shell([0x8a7e6c, 0xaca08a, 0xc8bca6, 0xdcd2be, 0xf0e9da, 0xffffff], { seam: 0xc07894, pitch: 6.4, pit: 0.05 }), soften: TEX.feather([0x7a3e58, 0xa8607c, 0xcc8aa4, 0xe6b0c2, 0xf6d0da, 0xfff0f4], { w: 4, h: 4.6 }),
    wrap: wraps.wind(0xcc8aa4, 0x7a3e58, 2.2), haft: (z, ang) => { const v = wrapT(z, 13); return v < 1 ? 0xb8708c : tone(blend(0xbcb09a, 0xf2ecde, v / 13), 0.95 + Math.sin(ang * 2) * 0.06); }, h: 1.6, bevel: 2.4,
  }),
  brannoch: make({
    glow: spore, trim: [0x5a5e74, 0xa0a4bc], steel: [0x2a4438, 0x6a8e7e, 0xd4ecdc], bone: [0x74604a, 0xa08a6a, 0xcab48e, 0xeadcbc], mark: 'cap', dark: 0x14201c,
    hard: [0x14201c, 0x22382f, 0x365448, 0x507464, 0x72968a, 0xa8c8b6], soft: [0x1a1830, 0x2a2850, 0x3c3a70, 0x524e90, 0x6e6ab0, 0x9a96d0], extra: [0x4a1c58, 0x7a3090, 0xb858cc],
    plate: TEX.beaten([0x14201c, 0x22382f, 0x365448, 0x507464, 0x72968a, 0xa8c8b6], { spot: 0x8a5a34, much: 0.15 }), soften: TEX.folds([0x1a1830, 0x2a2850, 0x3c3a70, 0x524e90, 0x6e6ab0, 0x9a96d0]),
    wrap: wraps.rag(0xa08a6a, 0x4a3a2e, 4), haft: (z, ang) => (Math.abs(wrapT(z * 0.08 + ang / 6.283, 1) - 0.5) < 0.09 ? 0xcab48e : met(tone(0x365448, 0.92 + Math.sin(ang * 2) * 0.1))),
  }),
  quillmarrow: make({
    glow: honey, trim: [0x84642a, 0xecca7c], steel: [0x5a5c64, 0x9ea2ac, 0xf2f0e4], bone: [0x5c4418, 0xac863c, 0xecca7c, 0xfff2c8], mark: 'hive', dark: 0x1c140a,
    hard: [0x5c4418, 0x84642a, 0xac863c, 0xd0aa58, 0xecca7c, 0xfff0b8], soft: [0x4a4030, 0x6a5c44, 0x8c7c5c, 0xae9c76, 0xccbc94, 0xe6dab6], extra: [0x2a1a0e, 0x4a3018, 0x6e4a28],
    plate: TEX.comb({ wall: 0xe0b058, dark: 0x6a3c0c, full: (h) => lit(h > 0.6 ? 0xffc040 : 0xe88a14) }), soften: TEX.leather([0x4a4030, 0x6a5c44, 0x8c7c5c, 0xae9c76, 0xccbc94, 0xe6dab6], { crease: 8 }),
    wrap: wraps.wire(0xac863c, 0xfff0b8, 3.4, 4), haft: (z, ang) => tone(0x6e4a28, 0.92 + Math.sin(ang * 3 + z * 0.14) * 0.12), metal: false,
  }),
  vesskir: make({
    glow: bile, trim: [0x7a5a10, 0xf0cc58], steel: [0x4a3a10, 0xc09a28, 0xfff0a8], bone: [0x5a4630, 0xa68c68, 0xe0cca8, 0xf6ecd4], mark: 'wasp', dark: 0x100c14, metal: false,
    hard: [0x100c14, 0x201828, 0x34283e, 0x4c3c58, 0x6c5a7a, 0x9a86a8], soft: [0x3e2a08, 0x6e4c10, 0xa0761c, 0xd0a42e, 0xf0cc58, 0xfff0a8], extra: [0x5a4630, 0xa68c68, 0xe0cca8],
    plate: (u, z, k = 1) => { const v = wrapT(z + Math.cos(u * 0.4) * 1.1, 6.4); return v < 0.7 ? lit(0x7ad020) : v < 3.2 ? tone(v < 1.4 ? 0xf0cc58 : 0xd0a42e, k) : tone(v > 5.6 ? 0x6c5a7a : 0x34283e, k); },
    soften: TEX.shag([0x3e2a08, 0x6e4c10, 0xa0761c, 0xd0a42e, 0xf0cc58, 0xfff0a8], { w: 1.6, h: 3.4 }),
    wrap: wraps.wind(0xa0761c, 0x201828, 2.6, 0.4), haft: (z, ang) => (wrapT(z, 9) < 2.4 ? tone(0xd0a42e, 0.95) : tone(0x34283e, 0.92 + Math.sin(ang * 2) * 0.12)), h: 1.7,
  }),
  lumivane: make({
    glow: [0x3a5ab8, 0x6a9cf4, 0xb4d8ff, 0xffffff], trim: [0x6c70a0, 0xc8ccec], steel: [0x5a6490, 0xa8b4e0, 0xffffff], bone: [0x3a3264, 0x7a6cb0, 0xb8b6d4, 0xf4f6ff], mark: 'moth', dark: 0x141226,
    hard: [0x3e3e66, 0x5e5e8c, 0x8484b0, 0xa8a8cc, 0xccccE4, 0xf4f6ff], soft: [0x4e4a6a, 0x706c92, 0x9490b6, 0xb8b6d4, 0xd8d8ec, 0xf4f6ff], extra: [0x241f42, 0x3a3264, 0x5e529a],
    plate: TEX.beaten([0x3e3e66, 0x5e5e8c, 0x8484b0, 0xa8a8cc, 0xcccce4, 0xf4f6ff]), soften: TEX.down([0x4e4a6a, 0x706c92, 0x9490b6, 0xb8b6d4, 0xd8d8ec, 0xf4f6ff], { dust: lit(0xb4d8ff) }),
    wrap: wraps.wind(0x9490b6, 0x3a3264, 2.2), haft: (z, ang) => met(tone(0x6e6e9c, 0.92 + Math.sin(ang * 2) * 0.12)), h: 1.5, bevel: 2.6,
  }),
  omm: make({
    glow: [0x4a7a08, 0x90c41c, 0xd4f850, 0xfbffd8], trim: [0x8a3a40, 0xe0948a], steel: [0xa2906a, 0xdccfa8, 0xffffff], bone: [0xb65c5c, 0xdccfa8, 0xf6efd4, 0xffffff], mark: 'maw', dark: 0x4a1a20, metal: false,
    hard: [0x7a6a4a, 0xa2906a, 0xc4b48c, 0xdccfa8, 0xf0e8c8, 0xfffbe6], soft: [0x5a2028, 0x8a3a40, 0xb65c5c, 0xd68880, 0xecb4a6, 0xffdcd0], extra: [0x8a3a40, 0xd06a30, 0xf08a48],
    plate: TEX.shell([0x7a6a4a, 0xa2906a, 0xc4b48c, 0xdccfa8, 0xf0e8c8, 0xfffbe6], { seam: 0xa04c50, pitch: 6.2, pit: 0.1 }), soften: TEX.wound([0x8a7a5a, 0xb0a078, 0xd0c49c, 0xe8deba, 0xf8f0d6, 0xffffff], { pitch: 3.4, slant: 0.34, thread: 0xd68880, every: 4 }),
    wrap: wraps.rag(0xe8deba, 0xb65c5c, 6), haft: (z, ang) => (wrapT(z, 7) < 0.8 ? 0xb65c5c : tone(0xdccfa8, 0.94 + Math.sin(ang * 2 + z * 0.2) * 0.08)), h: 2.1,
  }),
  skolath: make({
    glow: bile, trim: [0x8a6a14, 0xe8c040], steel: [0x5a1e0c, 0xc45c2a, 0xffd878], bone: [0x3a1a10, 0xa0761c, 0xf0cc58, 0xfff0a8], mark: 'legs', dark: 0x1c0a08, metal: false,
    hard: [0x240c08, 0x44160c, 0x6e2612, 0x9a3c1a, 0xc45c2a, 0xf0944e], soft: [0x3e2a08, 0x6e4c10, 0xa0761c, 0xd0a42e, 0xf0cc58, 0xfff0a8], extra: [0x32284a, 0x5a4a7a, 0x8a7aac],
    plate: TEX.shell([0x240c08, 0x44160c, 0x6e2612, 0x9a3c1a, 0xc45c2a, 0xf0944e], { seam: 0x5a4a7a, pitch: 4.6 }), soften: TEX.shell([0x3e2a08, 0x6e4c10, 0xa0761c, 0xd0a42e, 0xf0cc58, 0xfff0a8], { pitch: 3.4 }),
    wrap: wraps.wind(0x6e4c10, 0x240c08, 2.2), haft: (z, ang) => { const v = wrapT(z, 5); return v < 0.7 ? 0x5a4a7a : tone(blend(0x6e2612, 0xc45c2a, v / 5), 0.94 + Math.sin(ang * 2) * 0.08); }, h: 2,
  }),
  oletha: make({
    glow: [0x4a18a0, 0x8a40f0, 0xc48aff, 0xf6ecff], trim: [0x827e9a, 0xe6e2f2], steel: [0x74768e, 0xb8bcd4, 0xffffff], bone: [0x5c5872, 0xa8a4be, 0xe6e2f2, 0xffffff], mark: 'spindle', dark: 0x241640,
    hard: [0x5c5872, 0x827e9a, 0xa8a4be, 0xcac6dc, 0xe6e2f2, 0xffffff], soft: [0x5c5872, 0x827e9a, 0xa8a4be, 0xcac6dc, 0xe6e2f2, 0xffffff], extra: [0x2a1258, 0x4a209a, 0x7a3cd8],
    plate: TEX.wound([0x5c5872, 0x827e9a, 0xa8a4be, 0xcac6dc, 0xe6e2f2, 0xffffff], { pitch: 2.6, thread: 0x6a2cb8, every: 4 }), soften: TEX.folds([0x5c5872, 0x827e9a, 0xa8a4be, 0xcac6dc, 0xe6e2f2, 0xffffff]),
    wrap: wraps.wind(0x4a209a, 0xcac6dc, 2.2), haft: (z, ang) => (wrapT(z * 0.09 + ang / 6.283, 1) < 0.14 ? 0x7a3cd8 : tone(0xcac6dc, 0.94 + Math.sin(ang * 2) * 0.06)), h: 1.4, bevel: 2.4,
  }),
  ysmera: make({
    glow: [0x5a3ad0, 0x9a8cff, 0xd4dcff, 0xffffff], trim: [0x6a74a8, 0xc8d4ff], steel: [0x2a2240, 0x6e74b0, 0xf0f4ff], bone: [0x32283c, 0x6e5c80, 0xc8d4ff, 0xffffff], mark: 'web', dark: 0x0a080e,
    hard: [0x100c16, 0x1c1626, 0x2c2438, 0x44385a, 0x665882, 0x9a8cb8], soft: [0x0e0a14, 0x1a1424, 0x281f38, 0x3a2e50, 0x54466e, 0x8274a0], extra: [0xc8bca6, 0xe8e0d0, 0xffffff],
    plate: (u, z, k = 1) => { const v = Math.abs(wrapT(z + Math.abs(wrapT(u, 9) - 4.5) * 0.8, 7) - 0.4); return v < 0.32 ? met(tone(0xa8b8f4, k)) : tone(at([0x100c16, 0x1c1626, 0x2c2438, 0x44385a, 0x665882, 0x9a8cb8], cell(u, z, 2.6) > 0.75 ? 0.56 : 0.4), k); },
    soften: (u, z, k = 1) => { const a = wrapT(u, 10) - 5, b = wrapT(z + (Math.floor(u / 10) & 1) * 5, 10) - 5, r = Math.hypot(a, b); return r < 0.7 ? lit(0xc8d4ff) : r < 2.6 && (Math.abs(a) < 0.3 || Math.abs(b) < 0.3) ? 0x8a94d0 : TEX.folds([0x0e0a14, 0x1a1424, 0x281f38, 0x3a2e50, 0x54466e, 0x8274a0])(u, z, k); },
    wrap: wraps.wire(0x3a2e50, 0xc8d4ff, 4, 4), haft: (z, ang) => (wrapT(z, 12) < 1.6 ? met(0xc8d4ff) : tone(0x2c2438, 0.92 + Math.sin(ang * 2) * 0.14)), h: 1.7, bevel: 2.8,
  }),
};
for (const [id, H] of Object.entries(HOUSE)) H.id = id;
