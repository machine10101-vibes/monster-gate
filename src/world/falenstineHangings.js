import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { go, unit } from './cutKit.js';
import { IRON_C, IRON_DARK, OAK, OAK_DARK, book, candle, kite, pot, shield, sword } from './furnish.js';
import { DEVICE, GOLD, crownOn } from './falenstineKit.js';
import { trio } from './falenstineWalls.js';

/**
 * What hangs on the walls of Castle Falenstine: candles, tapestries, portraits, arms, pans, books, maps and dials. Every piece has
 * its back to the wall at z = 0, looks along +z and stands out from it by no more than a hand or two; y 0 is the floor.
 */

const Z = [0, 0, 1];
const BRASS = SKIN.BRASS;
const TAU = Math.PI * 2;

/** A flat figure `d` before the wall. */
function flat(K, pts, d, color, stuff = SKIN.CLOTH, rims = 0) {
  K.next();
  K.of(stuff).face(pts.map(([x, y]) => [x, y, d]), Z, color, { rims: pts.length < 5 ? pts.map(() => rims) : undefined });
  K.of();
}
const oval = (x, y, rx, ry, n = 12, from = 0, to = 1) => Array.from({ length: to - from < 1 ? n + 1 : n }, (_, k) => [x + Math.cos((from + ((to - from) * k) / n) * TAU) * rx, y + Math.sin((from + ((to - from) * k) / n) * TAU) * ry]);

/** A moulded frame round x0..x1, y0..y1, `t` broad, a boss on each corner. */
function frame(K, x0, y0, x1, y1, t, color = GOLD, { stuff = BRASS, d = 0.12, boss = true } = {}) {
  const P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const O = [[x0 - t, y0 - t], [x1 + t, y0 - t], [x1 + t, y1 + t], [x0 - t, y1 + t]];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const at = ([x, y], z) => [x, y, z];
    const m = (q) => [(P[q][0] + O[q][0]) / 2, (P[q][1] + O[q][1]) / 2];
    const out = [(O[k][0] + O[j][0] - P[k][0] - P[j][0]) / 2, (O[k][1] + O[j][1] - P[k][1] - P[j][1]) / 2, 0];
    K.next();
    K.of(stuff, [P[j][0] - P[k][0], P[j][1] - P[k][1], 0]);
    K.face([at(P[k], d * 0.4), at(P[j], d * 0.4), at(m(j), d), at(m(k), d)], go([0, 0, 1], out, -4), shade(color, 0.92), { rims: [1, 0, 1, 0] });
    K.face([at(m(k), d), at(m(j), d), at(O[j], d * 0.55), at(O[k], d * 0.55)], go([0, 0, 1], out, 4), color, { rims: [1, 0, 1, 0] });
    K.face([at(O[k], d * 0.55), at(O[j], d * 0.55), at(O[j], 0), at(O[k], 0)], out, shade(color, 0.72));
    K.of();
    if (boss) K.turn([...m(k), d * 0.8], 'z', [[t * 0.62, 0], [t * 0.56, 0.03, shade(color, 1.05)], [t * 0.2, 0.05, color], [0, 0.07, shade(color, 1.1)]], { sides: 8, stuff });
  }
}

/** Three candles on a brass bracket before a crowned plate. */
export function buildWallLight(seed = 1) {
  const [K, G] = trio(seed);
  K.next();
  const plate = [[0, -0.52], [0.2, -0.34], [0.25, 0.1], [0.17, 0.4], [0, 0.5], [-0.17, 0.4], [-0.25, 0.1], [-0.2, -0.34]];
  K.of(BRASS);
  plate.forEach((p, k) => {
    const q = plate[(k + 1) % 8];
    K.face([[...p, 0], [...q, 0], [q[0] * 0.74, q[1] * 0.8, 0.07], [p[0] * 0.74, p[1] * 0.8, 0.07]], [p[0] + q[0], (p[1] + q[1]) * 0.5, 0.35], shade(GOLD, 0.86), { rims: [1, 0, 1, 0] });
  });
  K.face(plate.map(([x, y]) => [x * 0.74, y * 0.8, 0.07]), Z, GOLD);
  K.of();
  K.in([0, 0.16, 0.07], 0, () => crownOn(K, () => 0.02, 0, 0.2, 0xfff0b8));
  K.line([[0, -0.2, 0.06], [0, -0.3, 0.18], [0, -0.22, 0.3], [0, -0.06, 0.32]], 0.032, GOLD, { sides: 5, stuff: BRASS });
  for (const s of [-1, 1]) K.line([[0, -0.24, 0.16], [s * 0.2, -0.32, 0.27], [s * 0.36, -0.22, 0.3], [s * 0.4, -0.02, 0.3]], (t) => 0.03 - t * 0.008, GOLD, { sides: 5, stuff: BRASS });
  for (const [x, y, h] of [[-0.4, -0.02, 0.26], [0, -0.06, 0.34], [0.4, -0.02, 0.22 + hash3(seed, 1, 1, 915) * 0.1]]) {
    K.turn([x, y, x ? 0.3 : 0.32], 'y', [[0.03, 0], [0.1, 0.04, GOLD], [0.085, 0.07, GOLD], [0, 0.06, shade(GOLD, 0.7)]], { sides: 8, stuff: BRASS });
    candle(K, G, [x, y + 0.06, x ? 0.3 : 0.32], { h, r: 0.042, flameH: 0.15 });
  }
  return pieces(K, G);
}

/* ------------------------------------ woven and painted ------------------------------------ */

/** What the weavers drew: for a spot u, v (0..1, v from the foot up) the colour of its thread. */
const SCENES = [
  // The first ship coming home over the tide, the sun behind it.
  (u, v) => {
    const [x, y] = [u * 1.6, v];
    const wave = 0.27 + Math.sin(x * 19) * 0.018;
    if (y < wave) return Math.sin((y - Math.sin(x * 19) * 0.018) * 68) > 0.2 ? 0x2f7f98 : y < 0.12 ? 0x123a5c : 0x1f5c80;
    const hull = Math.abs(x - 0.8) < 0.34 + (y - 0.3) * 0.5 && y < 0.4 && y > 0.27 + Math.abs(x - 0.8) ** 2 * 0.35;
    if (hull) return y > 0.37 ? 0xd8a23c : 0x6b3a22;
    if (Math.abs(x - 0.8) < 0.012 && y < 0.9) return 0x4a2c1a;
    for (const [c, w, y0, y1] of [[0.8, 0.2, 0.46, 0.66], [0.8, 0.14, 0.69, 0.82], [0.54, 0.09, 0.48, 0.66], [1.06, 0.09, 0.48, 0.66]]) if (y > y0 && y < y1 && Math.abs(x - c) < w * (1.1 - (y - y0) * 0.9)) return Math.abs(x - c) < w * 0.3 && y0 < 0.6 && w > 0.1 ? 0xc23a2c : 0xf0e4c4;
    if (y > 0.86 && y < 0.92 && x > 0.8 && x < 0.98 - (y - 0.86)) return 0xc23a2c;
    const r = Math.hypot(x - 1.2, y - 0.62);
    if (r < 0.17) return 0xf2c65a;
    if (r < 0.42 && Math.sin(Math.atan2(y - 0.62, x - 1.2) * 14) > 0.35) return 0xe89a4a;
    return y < 0.5 ? 0xe0a874 : y < 0.75 ? 0xb98a8e : 0x6c7aa0;
  },
  // A white stag among the trees, hounds after it.
  (u, v) => {
    const [x, y] = [u * 1.6, v];
    const el = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
    if (el(0.98, 0.42, 0.17, 0.085) || el(1.14, 0.55, 0.045, 0.1) || el(1.2, 0.64, 0.065, 0.035)) return 0xf4ecd6;
    for (const l of [0.86, 0.92, 1.06, 1.11]) if (Math.abs(x - l) < 0.014 && y > 0.18 && y < 0.4) return 0xe0d4b8;
    if (y > 0.66 && y < 0.84 && (Math.abs(x - 1.15 + (y - 0.66) * 0.5) < 0.014 || Math.abs(x - 1.2 - (y - 0.66) * 0.5) < 0.014 || (Math.abs(((y * 20) % 1) - 0.5) < 0.2 && Math.abs(x - 1.175) < 0.12))) return 0xc9a25c;
    for (const h of [0.3, 0.6]) if (el(h, 0.26, 0.095, 0.042) || el(h + 0.1, 0.31, 0.04, 0.032) || (Math.abs(x - h) > 0.05 && Math.abs(x - h) < 0.075 && y > 0.14 && y < 0.26)) return h > 0.5 ? 0x7c4a2a : 0xb98a55;
    if (y < 0.16 + Math.sin(x * 9) * 0.02) return hash3(Math.floor(x * 16), Math.floor(y * 20), 3, 916) > 0.82 ? 0xd8706c : 0x3c6a34;
    for (const [t, w] of [[0.08, 0.05], [0.45, 0.035], [0.76, 0.03], [1.42, 0.055]]) { if (Math.abs(x - t) < w && y < 0.72) return 0x5a3a24; if (Math.hypot(x - t, (y - 0.82) * 1.1) < 0.12 + w * 2) return hash3(Math.floor(x * 14), Math.floor(y * 14), 5, 916) > 0.55 ? 0x4f8a44 : 0x2f6236; }
    return y > 0.6 ? 0x8fb0a8 : 0x5c8a5c;
  },
  // The city on its rock over the sea, under the moon and the tide's star.
  (u, v) => {
    const [x, y] = [u * 1.6, v];
    if (y < 0.2) return Math.sin(y * 90 + Math.sin(x * 12)) > 0.4 ? 0x3c7ca4 : 0x1c4670;
    const rock = 0.2 + Math.max(0, 0.16 - Math.abs(x - 0.8) * 0.2);
    if (y < rock) return 0x5c5a66;
    for (const [c, w, h, roof] of [[0.8, 0.075, 0.44, 0x3c6aa8], [0.6, 0.055, 0.3, 0xa8443a], [1, 0.055, 0.32, 0xa8443a], [0.42, 0.045, 0.2, 0x3c6aa8], [1.18, 0.045, 0.2, 0x3c6aa8]]) {
      const b = 0.2 + Math.max(0, 0.16 - Math.abs(c - 0.8) * 0.2);
      if (Math.abs(x - c) < w && y < b + h) return Math.abs(x - c) < 0.014 && ((y * 11) % 1) < 0.45 ? 0xffd27a : x < c ? 0xe2dac8 : 0xc4bcae;
      if (y >= b + h && Math.abs(x - c) < (w + 0.02) * (1 - (y - b - h) / 0.18)) return roof;
    }
    if (y < 0.42 && Math.abs(x - 0.8) < 0.46) return ((x * 16) % 1) < 0.5 || y < 0.38 ? 0xb0a898 : 0x24305c;
    const [mx, my] = [x - 1.36, y - 0.8];
    if (Math.hypot(mx, my) < 0.1 && Math.hypot(mx + 0.045, my - 0.02) > 0.085) return 0xf6ecc0;
    if (hash3(Math.floor(x * 24), Math.floor(y * 24), 7, 916) > 0.95) return 0xf2dc98;
    return y > 0.7 ? 0x1c2654 : 0x34407c;
  },
  // A knight against the red wyrm.
  (u, v) => {
    const [x, y] = [u * 1.6, v];
    const el = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
    const neck = Math.abs(x - (1.16 - Math.sin((y - 0.3) * 5) * 0.12)) < 0.055 && y > 0.3 && y < 0.72;
    if (el(1.0, 0.76, 0.1, 0.05) || el(0.92, 0.735, 0.06, 0.028)) return el(1.01, 0.775, 0.016, 0.014) ? 0xf2d060 : 0xb8302a;
    if (y > 0.68 && y < 0.79 && x > 0.62 && x < 0.87 && Math.abs(y - 0.735) < (0.87 - x) * 0.24) return x < 0.72 ? 0xe8702c : 0xf6c04a;
    if (neck || el(1.2, 0.3, 0.2, 0.12)) return Math.abs(((y * 18) % 1) - 0.5) < 0.18 ? 0xe0a04a : 0xa82a26;
    if (x > 1.1 && x < 1.56 && y > 0.4 && y < 0.92 - Math.abs(x - 1.3) * 0.9 && y > 0.4 + Math.abs(Math.sin(x * 14)) * 0.14) return Math.abs(Math.sin(x * 14)) < 0.16 ? 0x5c1a1c : 0x8a3a30;
    if (el(0.42, 0.62, 0.05, 0.06)) return Math.abs(y - 0.62) < 0.012 ? 0x24262e : 0xc8ced8;
    if (el(0.42, 0.72, 0.03, 0.05)) return 0xc23a2c;
    if (Math.abs(x - 0.42) < 0.075 && y > 0.32 && y < 0.57) return Math.abs(x - 0.42) < 0.018 || Math.abs(y - 0.47) < 0.02 ? 0xe6b73c : 0x2c5a9c;
    if ((Math.abs(x - 0.385) < 0.025 || Math.abs(x - 0.46) < 0.025) && y > 0.16 && y < 0.34) return 0x9aa2ae;
    if (Math.abs(y - 0.5 - (x - 0.42) * 0.3) < 0.012 && x > 0.44 && x < 0.86) return 0xe4e8ee;
    if (y < 0.18 + Math.sin(x * 7) * 0.02) return 0x4a5a34;
    return y > 0.62 ? 0xd8b478 : 0xb88e5c;
  },
];

/** A woven picture, `w` by `h`, in a border of its own, hung by loops from a rod: its rod is at y = h + 0.1. */
export function buildTapestry(kind = 0, w = 5, h = 3.1) {
  const [K] = trio(600 + kind);
  const [nu, nv] = [40, 25];
  const border = [0x7a2028, 0x2c4a2c, 0x6a4a1c, 0x24305c][kind % 4];
  const z = (x, y) => 0.09 + Math.sin(x * 3.1 + kind) * 0.022 + Math.sin(y * 2 + x) * 0.01;
  const at = (i, j) => { const x = (i / nu - 0.5) * w; const y = h - (j / nv) * h; return [x, y, z(x, y)]; };
  K.cloth(nu, nv, at, (i, j) => {
    const e = Math.min(i, nu - 1 - i, j, nv - 1 - j);
    if (e === 0) return GOLD;
    if (e < 3) return (i + j) % 4 === 0 ? (e === 1 ? 0xd8b050 : 0xe8d8a8) : border;
    if (e === 3) return 0xc89a3c;
    return SCENES[kind % 4]((i - 3.5) / (nu - 8), 1 - (j - 3.5) / (nv - 8));
  }, { out: Z });
  K.rod([-w / 2 - 0.25, h + 0.12, 0.1], [w / 2 + 0.25, h + 0.12, 0.1], 0.055, OAK_DARK, { sides: 8, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.orb([s * (w / 2 + 0.3), h + 0.12, 0.1], 0.12, GOLD, { rows: 6, sides: 10, stuff: BRASS });
  for (let k = 0; k < 9; k++) { const x = ((k + 0.5) / 9 - 0.5) * w; K.box(x - 0.09, h - 0.04, 0.03, x + 0.09, h + 0.19, 0.165, shade(border, 1.1), { stuff: SKIN.CLOTH }); }
  for (let k = 0; k < 44; k++) { const x = ((k + 0.5) / 44 - 0.5) * w; K.box(x - 0.028, -0.17, z(x, 0) - 0.015, x + 0.028, 0.01, z(x, 0) + 0.015, k % 2 ? GOLD : 0xd8a848, { stuff: SKIN.ROPE, skip: 'f' }); }
  return pieces(K);
}

const SKINS = [0xf0c8a0, 0xd8a078, 0x9a6040, 0xe8b890, 0x6e4230, 0xc88a60];
const HAIR = [0x3a2418, 0xc8953c, 0x1c1614, 0x8a3c1c, 0xd8d4cc, 0x5a3a22];
const ROBES = [0x8a2028, 0x24487a, 0x2f6a44, 0x5c2a80, 0xc8a040, 0x2a2c38];

/** One of the royal house, painted to the waist, in a gilt frame. Its foot is at y 0, and it is 2 by 2.7 m. */
export function buildPortrait(seed = 1) {
  const [K] = trio(620 + seed);
  const h = (k) => hash3(seed, k, 5, 917);
  const [skin, hair, robe] = [SKINS[seed % 6], HAIR[(seed * 5 + 1) % 6], ROBES[(seed * 7 + 2) % 6]];
  const [w, tall] = [0.78, 2.14];
  // The ground: a window on the sea, or a curtain drawn aside.
  const back = [0x3c3a30, 0x2a3a48, 0x4a2c28][seed % 3];
  flat(K, [[-w, 0.28], [w, 0.28], [w, 0.28 + tall], [-w, 0.28 + tall]], 0.035, back);
  if (seed % 2) { flat(K, [[0.12, 1.35], [w, 1.35], [w, 2.2], [0.12, 2.2]], 0.037, 0x9cc0d8); flat(K, [[0.12, 1.35], [w, 1.35], [w, 1.62], [0.12, 1.62]], 0.039, 0x3c7894); flat(K, [[0.4, 1.6], [0.62, 1.6], [0.5, 1.95]], 0.041, 0xf0e8d0); } else { flat(K, [[-w, 1.1], [-0.3, 1.5], [-0.12, 2.42], [-w, 2.42]], 0.037, shade(robe, 0.62)); flat(K, [[-w, 1.05], [-0.5, 1.4], [-0.42, 2.42], [-w, 2.42]], 0.039, shade(robe, 0.8)); }
  const long = h(1) > 0.45;
  if (long) flat(K, [[-0.29, 1.2], [0.29, 1.2], [0.31, 1.78], [0.2, 2.02], [-0.2, 2.02], [-0.31, 1.78]], 0.042, shade(hair, 0.85));
  // Shoulders, sleeves, the front of the robe and a chain of office.
  flat(K, [[-0.66, 0.28], [0.66, 0.28], [0.56, 1.02], [0.3, 1.27], [-0.3, 1.27], [-0.56, 1.02]], 0.046, robe);
  for (const s of [-1, 1]) flat(K, [[s * 0.66, 0.28], [s * 0.42, 0.28], [s * 0.4, 0.9], [s * 0.56, 1.02]], 0.05, shade(robe, 0.8));
  flat(K, [[-0.15, 0.28], [0.15, 0.28], [0.2, 1.24], [-0.2, 1.24]], 0.052, h(2) > 0.5 ? 0xf0e6cc : shade(robe, 1.35));
  if (h(3) > 0.4) { flat(K, [[-0.62, 0.86], [-0.24, 1.3], [0, 1.16], [0.24, 1.3], [0.62, 0.86], [0.34, 1.02], [0, 0.9], [-0.34, 1.02]], 0.055, 0xf4efe4); for (const [x, y] of [[-0.46, 0.98], [-0.26, 1.12], [0.26, 1.12], [0.46, 0.98], [0, 1.02]]) flat(K, [[x - 0.02, y], [x, y - 0.045], [x + 0.02, y], [x, y + 0.03]], 0.058, 0x24202a); }
  for (let k = 0; k < 7; k++) { const a = Math.PI * (1.12 + (k / 6) * 0.76); flat(K, oval(Math.cos(a) * 0.3, 1.24 + Math.sin(a) * 0.36, 0.038, 0.038, 6), 0.06, GOLD, BRASS); }
  flat(K, oval(0, 0.8, 0.085, 0.1, 8), 0.062, [0xc23a2c, 0x3c8ad0, 0x3aa06a][seed % 3], SKIN.ICE);
  // Neck, face, and what is on it.
  flat(K, [[-0.085, 1.2], [0.085, 1.2], [0.08, 1.42], [-0.08, 1.42]], 0.054, shade(skin, 0.82), SKIN.PLASTER);
  flat(K, [[-0.13, 1.38], [0, 1.31], [0.13, 1.38], [0.185, 1.58], [0.17, 1.8], [0, 1.88], [-0.17, 1.8], [-0.185, 1.58]], 0.066, skin, SKIN.PLASTER);
  flat(K, [[0.02, 1.32], [0.13, 1.38], [0.185, 1.58], [0.17, 1.8], [0.09, 1.82], [0.12, 1.58]], 0.068, shade(skin, 0.86), SKIN.PLASTER);
  for (const s of [-1, 1]) { flat(K, [[s * 0.05, 1.635], [s * 0.115, 1.635], [s * 0.115, 1.665], [s * 0.05, 1.665]], 0.071, 0xf4efe4, SKIN.PLASTER); flat(K, [[s * 0.07, 1.632], [s * 0.098, 1.632], [s * 0.098, 1.668], [s * 0.07, 1.668]], 0.073, 0x24303c, SKIN.PLASTER); flat(K, [[s * 0.04, 1.695], [s * 0.125, 1.7], [s * 0.125, 1.722], [s * 0.04, 1.715]], 0.072, shade(hair, 0.8)); }
  flat(K, [[-0.012, 1.535], [0.035, 1.535], [0.014, 1.655]], 0.072, shade(skin, 0.74), SKIN.PLASTER);
  flat(K, [[-0.055, 1.46], [0, 1.447], [0.055, 1.46], [0, 1.478]], 0.072, 0xa04a42, SKIN.PLASTER);
  if (!long && h(4) > 0.35) flat(K, [[-0.16, 1.5], [-0.07, 1.475], [0, 1.43], [0.07, 1.475], [0.16, 1.5], [0.1, 1.33], [0, 1.24], [-0.1, 1.33]], 0.07, hair);
  flat(K, [[-0.2, 1.62], [-0.155, 1.76], [0, 1.8], [0.155, 1.76], [0.2, 1.62], [0.215, 1.84], [0.1, 1.95], [-0.1, 1.95], [-0.215, 1.84]], 0.074, hair);
  if (seed % 3 !== 2) K.in([0, 1.93, 0.075], 0, () => crownOn(K, () => 0.015, 0, 0.34, GOLD));
  else flat(K, [[-0.24, 1.84], [0.24, 1.84], [0.3, 1.98], [0.05, 2.1], [-0.27, 2.02]], 0.078, shade(robe, 0.7));
  frame(K, -w, 0.28, w, 0.28 + tall, 0.17);
  // A shell at the head of the frame, a name under it.
  for (let k = 0; k < 7; k++) { const a = Math.PI * (0.12 + k * 0.127); K.bar([0, 2.6, 0.1], [Math.cos(a) * 0.32, 2.6 + Math.sin(a) * 0.28, 0.08], 0.075, 0.05, k % 2 ? GOLD : shade(GOLD, 1.12), { up: Z, stuff: BRASS }); }
  K.box(-0.3, 0.09, 0.04, 0.3, 0.22, 0.14, 0xf0dc9c, { stuff: BRASS });
  return pieces(K);
}

/** A tall glass in a gilt frame: the light of the ballroom stands in it in bars. 1.5 by 3.2 m, its foot at y 0. */
export function buildMirror(seed = 1) {
  const [K] = trio(640 + seed);
  const [w, h] = [0.68, 2.9];
  const T = [0xb8d0dc, 0xd4e4ea, 0x9cb8c8, 0xc8dce4];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) {
    const [x0, x1, y0, y1] = [-w + i * w, -w + (i + 1) * w, 0.2 + (j * h) / 5, 0.2 + ((j + 1) * h) / 5];
    flat(K, [[x0 + 0.006, y0 + 0.006], [x1 - 0.006, y0 + 0.006], [x1 - 0.006, y1 - 0.006], [x0 + 0.006, y1 - 0.006]], 0.05, T[(i + j + seed) % 4], SKIN.ICE, 1);
    flat(K, [[x0 + w * 0.12, y0 + 0.03], [x0 + w * 0.34, y0 + 0.03], [x0 + w * 0.74, y1 - 0.03], [x0 + w * 0.52, y1 - 0.03]], 0.053, 0xeef6f8, SKIN.ICE);
  }
  frame(K, -w, 0.2, w, 0.2 + h, 0.14);
  K.in([0, 3.42, 0.08], 0, () => crownOn(K, () => 0.04, 0, 0.5, GOLD));
  for (const s of [-1, 1]) K.line([[s * 0.24, 3.28, 0.08], [s * 0.45, 3.42, 0.09], [s * 0.66, 3.36, 0.08], [s * 0.6, 3.24, 0.08]], (t) => 0.05 - t * 0.02, GOLD, { sides: 5, stuff: BRASS });
  return pieces(K);
}

/* ------------------------------------ arms ------------------------------------ */

/** A shield with blades crossed behind it: 0 swords and a blue kite, 1 axes and a red round one, 2 spears with pennons. Its middle is at y 0. */
export function buildTrophy(kind = 0) {
  const [K] = trio(650 + kind);
  for (const s of [-1, 1]) K.in([s * -0.62, kind ? -0.95 : 0.92, 0.07 + (s > 0 ? 0.03 : 0)], { roll: kind ? s * -0.6 : Math.PI + s * 0.6 }, () => {
    if (kind === 0) { sword(K, { len: 2.2, wide: 0.13, gem: 0xc23a2c }); return; }
    K.rod([0, -0.1, 0], [0, 2.35, 0], 0.035, OAK, { sides: 6, stuff: SKIN.WOOD });
    if (kind === 1) {
      for (const [q, r] of [[1, 0.36], [-1, 0.2]]) { const pts = [[0.03, 1.86], [r * 0.5, 1.9], [r, 1.62], [r * 1.08, 1.98], [r, 2.34], [r * 0.5, 2.14], [0.03, 2.14]]; K.next(); K.of(SKIN.IRON).face(pts.map(([x, y]) => [q * x * s, y, 0.03]), Z, 0xb4bcc8, { rims: pts.map(() => 1) }); K.of(); }
      K.rod([0, 1.8, 0], [0, 2.22, 0], 0.05, IRON_C, { sides: 6, stuff: SKIN.IRON });
    } else {
      K.turn([0, 2.3, 0], 'y', [[0.045, 0], [0.05, 0.12, IRON_C], [0.1, 0.2, 0xc4cad4], [0, 0.62, 0xd8dee6]], { sides: 4, stuff: SKIN.IRON, smooth: false });
      K.cloth(5, 3, (i, j) => [s * (0.03 + (i / 5) * 0.62), 2.22 - (j / 3) * 0.4 * (1 - i / 6) - i * 0.012, 0.04 + Math.sin(i * 1.4) * 0.03], (i) => (i ? 0x24487a : GOLD), { out: Z });
    }
  });
  if (kind === 1) K.in([0, 0, 0.17], 0, () => shield(K, { r: 0.52, paint: 0x9a2428, rim: IRON_C, boss: GOLD, badge: GOLD }));
  else K.in([0, -0.62, 0.17], 0, () => kite(K, { w: 0.86, h: 1.18, paint: kind ? 0x8a2028 : 0x24487a, badge: GOLD }));
  return pieces(K);
}

/** Two rails of arms against a wall, 3.2 m of them: 0 swords and maces, 1 pole arms, 2 bows, quivers and bolts. */
export function buildArmsRack(kind = 0) {
  const [K] = trio(660 + kind);
  const l = 1.6;
  K.boards([-l, 0.42, 0.05], [l * 2, 0, 0], [0, 2.1, 0], 7, 0.05, (k) => shade(OAK_DARK, 0.86 + (k % 3) * 0.07), { both: false });
  for (const y of [0.75, 2.1]) K.box(-l - 0.1, y, 0.05, l + 0.1, y + 0.13, 0.2, shade(OAK, 0.92), { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.box(s * l - 0.1, 0.05, 0.02, s * l + 0.1, 2.75, 0.16, OAK, { stuff: SKIN.WOOD, skip: '' });
  K.box(-l - 0.16, 0.05, 0, l + 0.16, 0.22, 0.36, shade(OAK, 0.84), { stuff: SKIN.WOOD });
  const n = kind === 1 ? 7 : 8;
  for (let k = 0; k < n; k++) {
    const x = -l + ((k + 0.5) / n) * l * 2;
    const q = hash3(k, kind, 3, 918);
    for (const y of [0.88, 2.23]) K.box(x - 0.09, y - 0.13, 0.18, x + 0.09, y, 0.28, IRON_C, { stuff: SKIN.IRON });
    if (kind === 0) {
      if (k % 4 === 3) {
        K.rod([x, 0.5, 0.24], [x, 2.1, 0.24], 0.034, OAK, { sides: 6, stuff: SKIN.WOOD });
        K.orb([x, 2.24, 0.24], 0.13, 0x8d939e, { rows: 5, sides: 8, stuff: SKIN.IRON });
        for (let e = 0; e < 6; e++) { const a = (e / 6) * TAU; K.turn([x + Math.cos(a) * 0.11, 2.24, 0.24 + Math.sin(a) * 0.11], [Math.cos(a), 0, Math.sin(a)], [[0.04, 0], [0, 0.1, 0xb4bcc8]], { sides: 4, stuff: SKIN.IRON, smooth: false }); }
      } else K.in([x, 2.62, 0.25], { roll: Math.PI }, () => sword(K, { len: 1.72 + q * 0.3, wide: 0.1 + q * 0.03, hilt: k % 2 ? GOLD : IRON_C, gem: k % 3 ? null : 0x3c8ad0 }));
    } else if (kind === 1) {
      K.rod([x, 0.24, 0.24], [x, 2.95, 0.24], 0.034, shade(OAK, 0.9 + q * 0.2), { sides: 6, stuff: SKIN.WOOD });
      K.turn([x, 2.9, 0.24], 'y', [[0.045, 0], [0.05, 0.1, IRON_C], [0.09, 0.2, 0xc4cad4], [0, 0.6, 0xd8dee6]], { sides: 4, stuff: SKIN.IRON, smooth: false });
      if (k % 2) { const pts = [[0.03, 2.7], [0.26, 2.62], [0.34, 2.86], [0.26, 3.1], [0.03, 2.98]]; K.next(); K.of(SKIN.IRON).face(pts.map(([a, b]) => [x + a, b, 0.26]), Z, 0xb4bcc8, { rims: pts.map(() => 1) }); K.of(); }
      for (let t = 0; t < 5; t++) K.line([[x, 2.86, 0.27], [x + (t - 2) * 0.03, 2.62, 0.29]], 0.013, 0x9a2428, { sides: 4 });
    } else if (k % 4 === 3) {
      K.turn([x, 0.9, 0.22], 'y', [[0.09, 0], [0.12, 0.06, 0x6a4024], [0.13, 0.9, 0x7a4a2a], [0.145, 0.98, GOLD, BRASS]], { sides: 8, stuff: SKIN.LEATHER });
      for (let t = 0; t < 7; t++) { const a = t * 2.4; const [ax, az] = [x + Math.cos(a) * 0.07, 0.22 + Math.sin(a) * 0.07]; K.rod([ax, 1.8, az], [ax, 2.14, az], 0.01, 0xc4a46a, { sides: 4, stuff: SKIN.WOOD }); K.box(ax - 0.028, 2.02, az - 0.004, ax + 0.028, 2.16, az + 0.004, t % 2 ? 0xc8402f : 0xe8e2d0, { stuff: SKIN.CLOTH }); }
    } else K.in([x, 1.62, 0.24], 0, () => DEVICE.bow(K, 2, shade(0x8a5a2e, 0.85 + q * 0.3)));
  }
  return pieces(K);
}

/** The arms of the crown over the high seat: a great shield of the tide between a lion's paws of gilt leaf, and the crown on it. Its middle is at y 0. */
export function buildRoyalArms() {
  const [K] = trio(670);
  K.in([0, -1.5, 0.12], 0, () => kite(K, { w: 2.3, h: 2.7, paint: 0x24487a, rim: GOLD }));
  // Three ribbons of tide and the star over them, standing on the ridge of the shield.
  const z = (x) => 0.33 - Math.abs(x) * 0.17;
  for (let q = 0; q < 3; q++) for (let k = 0; k < 10; k++) {
    const at = (i, up) => { const x = (i / 10 - 0.5) * (1.5 - q * 0.3); return [x, -0.12 - q * 0.33 + (i % 2 ? 0.07 : -0.05) + up, z(x)]; };
    K.next();
    K.of(BRASS).face([at(k, 0), at(k + 1, 0), at(k + 1, 0.12), at(k, 0.12)], Z, q === 1 ? 0xf4e2a0 : GOLD, { rims: [1, 0, 1, 0] });
    K.of();
  }
  const star = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * TAU + Math.PI / 2; const r = k % 2 ? 0.12 : k % 4 ? 0.24 : 0.36; return [Math.cos(a) * r, 0.62 + Math.sin(a) * r]; });
  for (let k = 0; k < 16; k++) { const [a, b] = [star[k], star[(k + 1) % 16]]; K.next(); K.of(BRASS).face([[...a, 0.3], [...b, 0.3], [0, 0.62, 0.42]], [a[0] + b[0], a[1] + b[1] - 1.24, 0.8], k % 2 ? 0xf8e8b0 : GOLD, { rims: [1, 1, 1] }); K.of(); }
  K.in([0, 1.95, 0.24], 0, () => crownOn(K, () => 0.06, 0, 1.5, GOLD));
  // Leaves of gilt that curl out from behind it.
  for (const s of [-1, 1]) for (const [y, a, l] of [[0.9, 0.5, 1.5], [0.3, 0.1, 1.7], [-0.4, -0.3, 1.5], [-1, -0.8, 1.1]]) {
    const P = Array.from({ length: 7 }, (_, k) => { const t = k / 6; const b = a + t * t * 1.5; return [s * (0.9 + Math.cos(b) * l * t * 0.8), y + Math.sin(b) * l * t * 0.7, 0.1 + Math.sin(t * 3) * 0.1]; });
    K.line(P, (t) => 0.13 - t * 0.09, shade(GOLD, 0.94), { sides: 5, stuff: BRASS });
    K.orb(P[6], 0.1, GOLD, { rows: 4, sides: 7, stuff: BRASS });
    for (let k = 1; k < 5; k++) { const d = unit([P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1], 0]); K.next(); K.of(BRASS).face([P[k], go(go(P[k], d, 0.2), [-d[1] * s, d[0] * s, 0.2], 0.3), P[k + 1]], Z, shade(GOLD, 1.08), { rims: [1, 1, 1] }); K.of(); }
  }
  return pieces(K);
}

/* ------------------------------------ the household ------------------------------------ */

/** A kitchen wall: a rail of copper pans and ladles over a shelf of crocks. 3.4 m broad. */
export function buildPanRail() {
  const [K] = trio(680);
  const C = [0xc8703c, 0xb8622e, 0xd8844c];
  K.rod([-1.7, 3.15, 0.2], [1.7, 3.15, 0.2], 0.035, IRON_C, { sides: 7, stuff: SKIN.IRON });
  for (const x of [-1.6, 0, 1.6]) K.line([[x, 3.32, 0.02], [x, 3.32, 0.2], [x, 3.12, 0.22]], 0.028, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
  for (let k = 0; k < 8; k++) {
    const x = -1.5 + k * 0.43;
    const r = [0.25, 0.2, 0.16, 0.23, 0.13, 0.21, 0.17, 0.24][k];
    const c = C[k % 3];
    if (k === 4 || k === 6) { K.rod([x, 3.1, 0.22], [x, 2.5, 0.22], 0.018, 0x9aa0a8, { sides: 5, stuff: SKIN.IRON }); K.orb([x, 2.42, 0.24], [0.09, 0.09, 0.06], 0x9aa0a8, { rows: 5, sides: 8, stuff: SKIN.IRON }); continue; }
    K.bar([x, 3.12, 0.2], [x, 3.08 - r * 0.9 - 0.18, 0.2], 0.045, 0.022, IRON_C, { stuff: SKIN.IRON });
    K.turn([x, 2.86 - r * 2, 0.08], 'z', [[r * 0.84, 0], [r, 0.02, c], [r * 1.02, 0.14, c], [r * 0.96, 0.15, shade(c, 1.2)], [r * 0.86, 0.05, shade(c, 0.6)], [0, 0.05, shade(c, 0.72)]], { sides: 14, stuff: BRASS });
  }
  K.box(-1.7, 1.62, 0, 1.7, 1.72, 0.42, OAK, { stuff: SKIN.WOOD });
  for (const x of [-1.3, 0, 1.3]) K.bar([x, 1.2, 0.03], [x, 1.62, 0.34], 0.09, 0.08, shade(OAK, 0.85), { stuff: SKIN.WOOD });
  [0xb05a34, 0xe0d4b8, 0x4a7a9a, 0xb8864a, 0x6a8a4a, 0xe0d4b8, 0xb05a34].forEach((c, k) => K.in([-1.45 + k * 0.48, 1.72, 0.21], 0, () => pot(K, { h: 0.3 + (k % 3) * 0.08, r: 0.15, clay: c, form: k % 3, sides: 10 })));
  // Garlic and herbs on strings at one end.
  for (let k = 0; k < 6; k++) K.orb([1.9 + (k % 2 ? 0.05 : -0.05), 2.95 - k * 0.15, 0.12], 0.075, 0xf0e6d4, { rows: 4, sides: 7, stuff: SKIN.BONE });
  for (let k = 0; k < 9; k++) K.bar([-1.95, 3.05, 0.1], [-1.95 + (k - 4) * 0.045, 2.45 - (k % 3) * 0.06, 0.12 + (k % 2) * 0.05], 0.05, 0.02, k % 2 ? 0x5a8a44 : 0x7a9a54, { stuff: SKIN.LEAF });
  return pieces(K);
}

/** Pegs along a board, and what the household has hung on them: aprons, a hat, keys, a broom. 3 m broad. */
export function buildPegRail(kind = 0) {
  const [K] = trio(684 + kind);
  K.box(-1.5, 2.1, 0, 1.5, 2.3, 0.07, shade(OAK, 0.9), { stuff: SKIN.WOOD });
  const cloth = kind ? [0x24487a, 0x8a2028, 0x6a5a40] : [0xe6dcc4, 0x5a7a9a, 0xe6dcc4];
  for (let k = 0; k < 7; k++) {
    const x = -1.3 + k * 0.433;
    K.rod([x, 2.2, 0.05], [x, 2.25, 0.22], 0.026, OAK_DARK, { sides: 6, stuff: SKIN.WOOD });
    if (k % 2 === 0) {
      const c = cloth[(k / 2) % 3];
      const long = kind ? 1.45 : 1.15;
      K.cloth(6, 6, (i, j) => { const t = j / 6; const w = 0.05 + 0.25 * Math.min(1, t * 1.8); return [x + (i / 3 - 1) * w, 2.24 - t * long, 0.13 + Math.sin(i * 2.1 + k) * 0.05 * (0.3 + t)]; }, (i, j) => (j === 5 ? shade(c, 0.75) : c), { out: Z });
    } else if (k === 1) {
      K.turn([x, 2.12, 0.12], Z, [[0.24, 0], [0.24, 0.02, 0xc8a45a], [0.12, 0.04, 0xc8a45a], [0.11, 0.15, 0xc8a45a], [0, 0.17, 0xd8b46a]], { sides: 12, stuff: SKIN.STRAW });
    } else if (k === 3) {
      K.turn([x, 2.05, 0.2], 'z', [[0.09, -0.01], [0.11, -0.01, IRON_C], [0.11, 0.01, IRON_C], [0.09, 0.01, IRON_C]], { sides: 10, stuff: SKIN.IRON, smooth: false });
      for (let q = -1; q < 2; q++) { K.bar([x + q * 0.05, 1.96, 0.2], [x + q * 0.12, 1.72, 0.2], 0.022, 0.022, GOLD, { stuff: BRASS }); K.box(x + q * 0.12, 1.7, 0.19, x + q * 0.12 + 0.06, 1.76, 0.21, GOLD, { stuff: BRASS }); }
    } else {
      K.rod([x, 2.15, 0.16], [x + 0.04, 0.72, 0.16], 0.022, 0xb98a55, { sides: 6, stuff: SKIN.WOOD });
      K.turn([x + 0.04, 0.2, 0.16], 'y', [[0.17, 0], [0.13, 0.3, 0xc8a45a], [0.05, 0.54, 0xb8944a], [0.03, 0.56, 0x8a2028]], { sides: 9, stuff: SKIN.STRAW });
    }
  }
  return pieces(K);
}

/** Books let into the wall from the floor up, 2.6 m broad and as high as the wall allows. */
export function buildBookWall(seed = 1) {
  const [K] = trio(690 + seed);
  const [w, h, d] = [1.3, 4.05, 0.42];
  K.next();
  K.of(SKIN.DARK).face([[-w, 0.1, 0.03], [w, 0.1, 0.03], [w, h, 0.03], [-w, h, 0.03]], Z, 0x2a1a10);
  K.of();
  for (const s of [-1, 1]) { K.box(s * w - 0.09, 0, 0, s * w + 0.09, h, d + 0.03, OAK, { stuff: SKIN.WOOD, skip: 'n' }); K.turn([s * w, 0.3, d + 0.05], 'y', [[0.06, 0], [0.05, h - 0.6, shade(OAK, 1.12)]], { sides: 6, stuff: SKIN.WOOD }); }
  K.box(-w - 0.16, h, 0, w + 0.16, h + 0.17, d + 0.12, shade(OAK, 1.1), { stuff: SKIN.WOOD });
  K.box(-w, 0, 0.02, w, 0.24, d, shade(OAK, 0.85), { stuff: SKIN.WOOD, skip: 'n' });
  K.in([0, h + 0.42, 0.26], 0, () => crownOn(K, () => 0.03, 0, 0.4, GOLD));
  const TONES = [0x8a2830, 0x24487a, 0x2f6a44, 0x6a4a28, 0x5c2a70, 0xb08a48, 0x3a3a46];
  for (let r = 0; r < 6; r++) {
    const y = 0.24 + r * 0.635;
    if (r) K.box(-w + 0.08, y - 0.05, 0.03, w - 0.08, y, d, shade(OAK, 0.98), { stuff: SKIN.WOOD });
    let x = -w + 0.13;
    let k = 0;
    while (x < w - 0.2) {
      const q = hash3(r, k, seed, 919);
      const [bw, bh] = [0.055 + hash3(k, r, seed, 920) * 0.06, 0.36 + q * 0.17];
      if (q > 0.93 && x < w - 0.55) { K.in([x + 0.16, y, d - 0.18], 0, () => { for (let b = 0; b < 3; b++) K.in([0, b * 0.07, 0], { yaw: b * 0.4 }, () => book(K, { w: 0.24, h: 0.3, t: 0.065, cover: TONES[(k + b) % 7] })); }); x += 0.4; } else {
        const c = shade(TONES[Math.floor(hash3(k, r, seed, 921) * 7)], 0.85 + q * 0.3);
        K.box(x, y, 0.06, x + bw - 0.006, y + bh, d - 0.05 - q * 0.05, c, { stuff: SKIN.LEATHER, skip: 'n' });
        if (k % 2) K.box(x + 0.004, y + bh * 0.72, d - 0.055 - q * 0.05, x + bw - 0.01, y + bh * 0.8, d - 0.045 - q * 0.05, GOLD, { stuff: BRASS, skip: 'n' });
        x += bw;
      }
      k++;
    }
  }
  return pieces(K);
}

/** A cage in the treasury's wall, coin and cups heaped behind its bars. 2.6 m broad. */
export function buildStrongNiche(seed = 1) {
  const [K, G] = trio(700 + seed);
  const [w, y0, y1] = [1.2, 0.5, 2.9];
  K.next();
  K.of(SKIN.DARK).face([[-w, y0, 0.02], [w, y0, 0.02], [w, y1, 0.02], [-w, y1, 0.02]], Z, 0x1c1814);
  K.of();
  for (const [q, y] of [[0, y0], [1, 1.7]]) {
    if (q) K.box(-w, y - 0.09, 0.02, w, y, 0.3, shade(OAK, 0.8), { stuff: SKIN.WOOD });
    for (let k = 0; k < 46; k++) {
      const t = hash3(k, q, seed, 922);
      const x = -w * 0.92 + t * w * 1.84;
      const top = 0.42 * (0.55 + 0.45 * Math.sin(t * 7 + seed + q));
      const r = 0.05 + hash3(k, q + 3, seed, 922) * 0.03;
      K.turn([x, y + hash3(k, q + 5, seed, 922) * top, 0.1 + hash3(k, q + 7, seed, 922) * 0.15], unit([hash3(k, 1, seed, 923) - 0.5, 0.9, hash3(k, 2, seed, 923)]), [[r, 0], [r, 0.018, k % 5 ? GOLD : 0xf6dc80], [0, 0.018, k % 5 ? 0xf0c850 : 0xd8dee6]], { sides: 8, stuff: BRASS, smooth: false });
    }
    for (let k = 0; k < 3; k++) K.turn([-0.75 + k * 0.72 + q * 0.16, y + 0.24, 0.18], 'y', [[0.1, 0], [0.03, 0.06, GOLD], [0.03, 0.2, GOLD], [0.12, 0.3, GOLD], [0.14, 0.46, k % 2 ? 0xd8dee6 : GOLD], [0.11, 0.45, 0x6a4a1c]], { sides: 9, stuff: BRASS });
    for (let k = 0; k < 5; k++) G.orb([-0.95 + k * 0.47, y + 0.33 + (k % 2) * 0.1, 0.24], 0.045, [0xe03848, 0x38a0e8, 0x3ac070, 0xb060f0, 0xf0a030][k], { rows: 3, sides: 6 });
  }
  frame(K, -w, y0, w, y1, 0.2, 0x4c5058, { stuff: SKIN.IRON, d: 0.34 });
  for (let k = 1; k < 9; k++) { const x = -w + (k * w * 2) / 9; K.rod([x, y0, 0.33], [x, y1, 0.33], 0.026, IRON_C, { sides: 6, stuff: SKIN.IRON }); }
  for (const y of [1.05, 2.3]) K.box(-w, y, 0.31, w, y + 0.09, 0.36, IRON_DARK, { stuff: SKIN.IRON });
  K.box(-0.17, 1.45, 0.3, 0.17, 1.85, 0.42, GOLD, { stuff: BRASS });
  K.box(-0.03, 1.55, 0.41, 0.03, 1.68, 0.425, 0x1c1814, { stuff: SKIN.DARK });
  return pieces(K, G);
}

/** The observatory's dial: the sun's round and the moon's, the twelve signs, and a hand for each. 3.4 m across, its middle at y 0. */
export function buildStarDial() {
  const [K, G] = trio(710);
  const ringOf = (r0, r1, d0, d1, c, st = BRASS) => K.turn([0, 0, 0], 'z', [[r0, d0 - 0.04], [r0, d1, shade(c, 0.8), st], [r1, d1, c, st], [r1, 0, shade(c, 0.75), st]], { sides: 36, smooth: false, stuff: st });
  K.disc([0, 0, 0.05], 'z', 1.62, 0x3f74c0, { sides: 36, stuff: SKIN.PLASTER });
  K.disc([0, 0, 0.055], 'z', 1.05, 0xe6dcc0, { sides: 30, stuff: SKIN.PLASTER });
  K.disc([0, 0, 0.06], 'z', 0.58, 0x2c549c, { sides: 24, stuff: SKIN.PLASTER });
  ringOf(1.5, 1.7, 0.05, 0.14, GOLD);
  ringOf(1.02, 1.1, 0.05, 0.1, 0xc89a3c);
  ringOf(0.56, 0.62, 0.05, 0.1, 0xc89a3c);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; K.bar([c * 1.53, s * 1.53, 0.145], [c * (k % 2 ? 1.6 : 1.67), s * (k % 2 ? 1.6 : 1.67), 0.145], 0.03, 0.02, 0x3a2a10, { up: Z, stuff: SKIN.DARK }); }
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    const [x, y] = [Math.cos(a) * 1.3, Math.sin(a) * 1.3];
    const m = 3 + (k % 5);
    const pts = Array.from({ length: m }, (_, q) => [x + (hash3(k, q, 1, 924) - 0.5) * 0.3, y + (hash3(k, q, 2, 924) - 0.5) * 0.3, 0.07]);
    pts.forEach((p, q) => { K.orb(p, 0.026, 0xf6ecc0, { rows: 3, sides: 6, stuff: BRASS }); if (q) K.bar(pts[q - 1], p, 0.012, 0.01, 0xc89a3c, { up: Z, stuff: BRASS }); });
    const b = (k / 12) * TAU;
    K.bar([Math.cos(b) * 1.1, Math.sin(b) * 1.1, 0.06], [Math.cos(b) * 1.5, Math.sin(b) * 1.5, 0.06], 0.025, 0.03, 0xc89a3c, { up: Z, stuff: BRASS });
  }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; const p = [Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.09]; K.orb(p, 0.1, k % 2 ? 0xc8a868 : 0x3a4468, { rows: 5, sides: 9, stuff: SKIN.BONE }); }
  // The sun in the middle, a face of gilt with its rays; the hands for sun and moon.
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; const at = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r, 0.1]; K.next(); K.of(BRASS).face([at(0.24, -0.16), at(k % 2 ? 0.4 : 0.53, 0), at(0.24, 0.16), [0, 0, 0.2]], Z, k % 2 ? GOLD : 0xf6dc80, { rims: [1, 1, 0, 0] }); K.of(); }
  K.orb([0, 0, 0.12], [0.24, 0.24, 0.12], 0xf2c650, { rows: 6, sides: 14, stuff: BRASS });
  for (const [a, r, c] of [[1.0, 1.45, 0xf6dc80], [2.6, 0.98, 0xd8e2f0]]) { const d = [Math.cos(a), Math.sin(a), 0]; K.bar([d[0] * -0.3, d[1] * -0.3, 0.27], [d[0] * r, d[1] * r, 0.27], 0.06, 0.03, c, { up: Z, stuff: BRASS }); G.orb([d[0] * (r - 0.12), d[1] * (r - 0.12), 0.28], 0.075, c === 0xf6dc80 ? 0xffb040 : 0x9cc4ff, { rows: 4, sides: 8 }); }
  K.orb([0, 0, 0.28], 0.07, GOLD, { rows: 4, sides: 8, stuff: BRASS });
  return pieces(K, G);
}

/** The realm drawn on hide, framed in oak, with the war's pins and threads in it. 5 by 2.9 m, its foot at y 0. */
export function buildWarMap() {
  const [K] = trio(720);
  const [w, h, nu, nv] = [2.4, 2.6, 44, 24];
  // The two lands of the realm and the isles between.
  const land = (x, y) => {
    const n = Math.sin(x * 5.1 + 1) * 0.09 + Math.sin(y * 7.3 + x * 3) * 0.08 + Math.sin(x * 13 + y * 9) * 0.04;
    const a = 1 - ((x + 1.15) / 0.95) ** 2 - ((y - 0.18) / 0.82) ** 2;
    const b = 1 - ((x - 1.2) / 0.85) ** 2 - ((y + 0.12) / 0.78) ** 2;
    return Math.max(a, b, 0.42 - Math.hypot((x - 0.02) * 2.4, (y + 0.5) * 2.4)) + n * 1.6;
  };
  const tone = (x, y) => {
    const v = land(x, y);
    if (v < 0) return v > -0.12 ? 0xa8c0b4 : Math.sin(y * 26 + Math.sin(x * 6)) > 0.93 ? 0x8aa8a8 : 0x9ab4b0;
    if (v < 0.09) return 0x8a6a3c;
    const t = Math.sin(x * 4 + 2) + Math.sin(y * 5 + x * 2);
    return t > 1 ? 0xb8a878 : t > 0.2 ? 0x9cb070 : t > -0.8 ? 0xd8c490 : 0xd0a870;
  };
  for (let j = 0; j < nv; j++) {
    let i = 0;
    while (i < nu) {
      const at = (q) => tone(((q + 0.5) / nu - 0.5) * 4.6, ((j + 0.5) / nv - 0.5) * 2.4);
      const c = at(i);
      let e = i + 1;
      while (e < nu && at(e) === c) e++;
      flat(K, [[-w + (i / nu) * w * 2, 0.15 + (j / nv) * h], [-w + (e / nu) * w * 2, 0.15 + (j / nv) * h], [-w + (e / nu) * w * 2, 0.15 + ((j + 1) / nv) * h], [-w + (i / nu) * w * 2, 0.15 + ((j + 1) / nv) * h]], 0.04, c, SKIN.LEATHER);
      i = e;
    }
  }
  const S = ([x, y]) => [(x / 4.6) * w * 2, 0.15 + h / 2 + (y / 2.4) * h, 0.06];
  const PINS = [[-1.5, 0.4], [-1.1, 0.6], [-0.8, -0.1], [-1.3, -0.25], [0.95, 0.2], [1.35, -0.3], [1.6, 0.25], [1.1, -0.55]];
  PINS.forEach((p, k) => {
    const q = S(p);
    K.rod(q, go(q, Z, 0.09), 0.009, 0xc4cad4, { sides: 4, stuff: SKIN.IRON });
    K.orb(go(q, Z, 0.1), 0.038, k % 3 === 0 ? 0xc23a2c : k % 3 === 1 ? 0x2c5a9c : GOLD, { rows: 4, sides: 7, stuff: SKIN.CLAY });
    if (k && k !== 4) K.line([go(S(PINS[k - 1]), Z, 0.07), go(q, Z, 0.07)], 0.008, 0xb03030, { sides: 4 });
    // A small tower drawn at each.
    flat(K, [[q[0] - 0.05, q[1] + 0.05], [q[0] + 0.05, q[1] + 0.05], [q[0] + 0.05, q[1] + 0.17], [q[0], q[1] + 0.24], [q[0] - 0.05, q[1] + 0.17]], 0.045, 0x5a3a22);
  });
  // The rose in the corner, and a name on a ribbon.
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; const c = S([1.95, 0.8]); const r = k % 2 ? 0.13 : 0.24; flat(K, [[c[0], c[1]], [c[0] + Math.cos(a - 0.35) * r * 0.35, c[1] + Math.sin(a - 0.35) * r * 0.35], [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], [c[0] + Math.cos(a + 0.35) * r * 0.35, c[1] + Math.sin(a + 0.35) * r * 0.35]], 0.046, k % 2 ? 0x24487a : 0x9a2428); }
  flat(K, [[-0.8, 0.27], [0.8, 0.27], [0.95, 0.38], [0.8, 0.49], [-0.8, 0.49], [-0.95, 0.38]], 0.046, 0xf0e2bc, SKIN.LEATHER);
  frame(K, -w, 0.15, w, 0.15 + h, 0.14, shade(OAK, 0.95), { stuff: SKIN.WOOD });
  return pieces(K);
}

/** Shields of the ten houses in two rows, each its own colours: 5 m of wall. Their middle is at y 0. */
export function buildHouseShields() {
  const [K] = trio(730);
  const P = [[0x9a2428, GOLD], [0x24487a, 0xe8e2d0], [0x2f6a44, GOLD], [0x2a2c38, 0xc23a2c], [0xc8a040, 0x24487a], [0xe8e2d0, 0x5c2a80], [0x5c2a80, GOLD]];
  P.forEach(([paint, badge], k) => K.in([(k % 4) * 1.15 - (k < 4 ? 1.72 : 1.15), k < 4 ? 0.12 : -1.05, 0.04], 0, () => kite(K, { w: 0.78, h: 1.02, paint, rim: k % 2 ? GOLD : IRON_C, badge })));
  return pieces(K);
}

/** Curtains drawn to either side of a wall behind a bed: `w` broad, hung from a gilt rod at y = 4. */
export function buildDrapes(color = 0x5c2a80, w = 4.4) {
  const [K] = trio(740);
  for (const s of [-1, 1]) K.cloth(14, 12, (i, j) => {
    const t = j / 12;
    const tie = 1 - 0.55 * Math.exp(-(((t - 0.62) / 0.16) ** 2));
    const x = s * (w / 2 - (i / 14) * w * 0.3 * tie);
    return [x, 3.95 - t * 3.8, 0.13 + Math.sin(i * 1.9) * 0.055 * (0.6 + t * 0.5)];
  }, (i, j) => (j === 11 || i === 13 ? GOLD : i % 4 === 1 ? shade(color, 0.82) : color), { out: Z });
  for (const s of [-1, 1]) { K.box(s * w * 0.5 + s * 0.04, 1.5, 0.05, s * w * 0.35, 1.62, 0.24, GOLD, { stuff: SKIN.ROPE }); K.turn([s * w * 0.36, 1.2, 0.22], 'y', [[0.08, 0], [0.055, 0.22, GOLD, SKIN.ROPE], [0.08, 0.28, GOLD, SKIN.ROPE], [0, 0.36, GOLD, SKIN.ROPE]], { sides: 7 }); }
  K.cloth(22, 4, (i, j) => { const u = i / 22; return [(u - 0.5) * w * 1.04, 4.02 - (j / 4) * (0.42 + 0.22 * Math.abs(Math.sin(u * Math.PI * 4))), 0.2 + Math.sin(i * 1.3) * 0.02 + j * 0.008]; }, (i, j) => (j === 3 ? GOLD : mix(color, 0xffffff, 0.08)), { out: Z });
  K.rod([-w / 2 - 0.25, 4.05, 0.16], [w / 2 + 0.25, 4.05, 0.16], 0.05, GOLD, { sides: 8, stuff: BRASS });
  for (const s of [-1, 1]) K.orb([s * (w / 2 + 0.3), 4.05, 0.16], 0.12, GOLD, { rows: 6, sides: 10, stuff: BRASS });
  return pieces(K);
}
