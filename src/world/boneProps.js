import { along, blobby, hash3, limb, mix, noise3, pick, shade, shell, SKIN, stonesRound, TAU, UP } from './formKit.js';
import { block, loft, ngon, pieces, rect, trio } from './dwarfKit.js';
import { go } from './cutKit.js';

/**
 * What stands in the chapels of the Bone Choir: a church that was built out of whatever had died there, and that the reef has been
 * growing over ever since. Metres, y up, each facing +z about its own foot. Where they stand is in boneChoir.js.
 */
const BONE = [0xa89c80, 0x988c72, 0xb6aa8e];
const BONE_LO = 0x6a6250;
const BONE_HI = 0xc8bea2;
const STONE = [0x56646a, 0x4a585e, 0x647278];
const STONE_LO = 0x364248;
const WEED = [0x3a5a44, 0x2e4c3c, 0x4a6c4a];
const CORAL = [[0x9a4a44, 0xb86a58], [0x8a4a6c, 0xa86a88], [0x9a7434, 0xbc964e], [0x4a6c84, 0x6a90a4], [0x8c5a34, 0xac7a4c]];
const TEAL = 0x3adcc4;
const TEAL_HI = 0xaafff0;
const BRONZE = 0x56685a;
const WOOD = [0x54463a, 0x483c32, 0x625244];
const CLOTH = [0x8a8e88, 0x7c827e];
const r1 = (seed, a, b = 0) => hash3(a, b, seed, 1747);
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
const BARNACLE = [0x96948a, 0x84847c];

/** Barnacles where they have got hold: `list` of [x, y, z]. */
const barnacles = (K, list, seed = 1) => list.forEach((p, k) => K.orb(p, 0.05 + r1(seed, k) * 0.05, BARNACLE[k % 2], { rows: 3, sides: 5, stuff: SKIN.STONE }));
/** A long bone with knuckles to it. */
function bone(K, a, b, r, c = BONE[0]) {
  limb(K, [a, go(a, go(b, a, -1), 0.5), b], (t) => r * (0.72 + 0.5 * Math.abs(t * 2 - 1) ** 3), c, { sides: 6, stuff: SKIN.BONE });
  for (const p of [a, b]) blobby(K, p, [r * 1.45, r * 1.2, r * 1.45], c, { sides: 7, rows: 4, stuff: SKIN.BONE });
}
/** A hunter's skull, or whosever it was. */
function skull(K, p, s, yaw = 0, pitch = 0) {
  K.in(p, { yaw, pitch }, () => {
    blobby(K, [0, 0.12 * s, -0.02 * s], [0.15 * s, 0.15 * s, 0.18 * s], BONE[0], { sides: 8, rows: 5, stuff: SKIN.BONE });
    K.chunk([0, 0.02 * s, 0.1 * s], [0.18 * s, 0.1 * s, 0.13 * s], BONE[1], { stuff: SKIN.BONE });
    for (const x of [-1, 1]) K.orb([x * 0.06 * s, 0.12 * s, 0.145 * s], [0.04 * s, 0.045 * s, 0.03 * s], 0x24261f, { rows: 3, sides: 6, stuff: SKIN.DARK });
  });
}
/** A branch of coral that forks as it goes. */
function stag(K, p, dir, len, r, c, deep, seed) {
  const end = go(p, dir, len);
  limb(K, [p, go(go(p, dir, len * 0.5), [r1(seed, 1) - 0.5, 0.2, r1(seed, 2) - 0.5], len * 0.2), end], (t) => r * (1.1 - t * 0.35), (t) => mix(c[0], c[1], t), { sides: 5, stuff: SKIN.ROUGH, capB: c[1] });
  if (deep > 0) for (let k = 0; k < 2 + (seed % 2); k++) { const a = r1(seed, k, 3) * TAU; const d = [dir[0] + Math.cos(a) * 0.6, Math.abs(dir[1]) * 0.9 + 0.2, dir[2] + Math.sin(a) * 0.6]; const L = Math.hypot(...d); stag(K, k ? end : go(p, dir, len * 0.66), d.map((v) => v / L), len * 0.72, r * 0.74, c, deep - 1, seed * 3 + k + 1); }
}

/* ------------------------------------------------------------ through all the chapels ------------------------------------------------------------ */

/** A rib as thick as a tree, up out of the floor and over, leaning to +z. */
export function buildRib(seed = 1, h = 8) {
  const [K, G] = trio(seed * 13 + 3);
  const pts = along((t) => [Math.sin(t * 3 + seed) * 0.16, h * Math.sin(t * 1.72) * 0.98, -0.5 + (1 - Math.cos(t * 1.9)) * 2.9], 16);
  limb(K, pts, (t, q) => 0.74 * (1.06 - t * 0.78) * (1 + Math.cos(q * 2) * 0.14) * (0.94 + noise3(t * 9, q, seed, 21) * 0.14), (t, q, n, k, j) => (t < 0.16 ? mix(BONE_LO, WEED[0], noise3(k, j, seed, 22)) : pick(BONE, k, j, seed)), { sides: 9, stuff: SKIN.BONE, up: [1, 0, 0], capB: BONE[1] });
  blobby(K, [0, 0.1, -0.5], [1.3, 0.62, 1.15], (n, i, j) => (n[1] > 0.5 ? WEED[(i + j) % 3] : STONE[(i + j) % 3]), { sides: 10, rows: 5, stuff: SKIN.STONE, bump: (d) => 0.84 + noise3(d[0] * 3, d[1] * 3, d[2] * 3 + seed, 23) * 0.4 });
  barnacles(K, Array.from({ length: 16 }, (_, k) => { const a = k * 2.4; return [Math.cos(a) * 0.72, 0.5 + (k / 16) * 2.2, -0.42 + Math.sin(a) * 0.66 + (k / 16) ** 2 * 0.5]; }), seed);
  // Runes cut down the inside of it, still wet.
  for (let k = 0; k < 7; k++) G.orb(go(pts[4 + k], [0, -0.12, 1], 0.62 - k * 0.03), [0.06, 0.14, 0.05], TEAL, { rows: 3, sides: 5 });
  return pieces(K, G);
}
/** A hooked bone with a lamp on it that nobody has to light: something in the glass does that. */
export function buildBoneLamp(seed = 1) {
  const [K, G, W] = trio(seed * 17 + 1);
  blobby(K, [0, 0.08, 0], [0.42, 0.24, 0.42], (n, i) => STONE[i % 3], { sides: 8, rows: 4, stuff: SKIN.STONE });
  const pts = [[0, 0.1, 0], [0.04, 1.1, -0.06], [-0.04, 2.2, -0.04], [0, 3, 0.1], [0, 3.34, 0.5], [0, 3.16, 0.86]];
  limb(K, pts, (t) => 0.13 * (1.2 - t * 0.7), (t, q, n, k) => BONE[k % 3], { sides: 7, stuff: SKIN.BONE, capB: BONE[1] });
  for (const k of [1, 2]) K.orb(pts[k], 0.17, BONE[2], { rows: 4, sides: 7, stuff: SKIN.BONE });
  K.line([[0, 3.16, 0.84], [0, 2.9, 0.84]], 0.018, BRONZE, { sides: 3 });
  both(K, G, [0, 2.24, 0.84], 0, () => { K.turn([0, 0, 0], 'y', [[0.17, 0], [0.2, 0.05, BRONZE, SKIN.BRASS], [0.05, 0.07, BRONZE, SKIN.BRASS]], { sides: 8 }); K.turn([0, 0.5, 0], 'y', [[0.2, 0], [0.16, 0.08, BRONZE, SKIN.BRASS], [0.04, 0.18, BRONZE, SKIN.BRASS]], { sides: 8 }); for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; K.rod([Math.cos(a) * 0.19, 0.05, Math.sin(a) * 0.19], [Math.cos(a) * 0.19, 0.52, Math.sin(a) * 0.19], 0.016, BRONZE, { sides: 4, stuff: SKIN.BRASS }); } G.orb([0.03, 0.24, 0], 0.07, TEAL_HI, { rows: 4, sides: 6 }); });
  W.orb([0, 2.5, 0.84], [0.16, 0.2, 0.16], TEAL, { rows: 6, sides: 9 });
  K.line([[0.1, 2, 0], [0.24, 1.6, 0.06], [0.2, 1.1, 0.02]], 0.03, WEED[2], { sides: 4, stuff: SKIN.LEAF });
  return pieces(K, G, W);
}
/** Candles of something that burns under water, run together at their feet. */
export function buildTealCandles(seed = 1) {
  const [K, G] = trio(seed * 19 + 1);
  for (let k = 0; k < 8; k++) { const a = k * 2.399; const d = 0.07 + Math.sqrt(k / 8) * 0.42; const h = 0.2 + r1(seed, k) * 0.56 * (1.2 - d); const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]; K.turn([x, 0, z], 'y', [[0.13, 0], [0.08, 0.06, 0x9a9684, SKIN.CLAY], [0.066, h, 0xaaa692, SKIN.CLAY], [0.02, h - 0.02, 0x6a8a80, SKIN.CLAY]], { sides: 7 }); G.orb([x, h + 0.09, z], [0.035, 0.085, 0.035], TEAL, { rows: 4, sides: 5 }); G.orb([x, h + 0.06, z], 0.022, 0xffffff, { rows: 3, sides: 4 }); }
  if (seed % 2) skull(K, [0.34, 0, 0.34], 1.1, 0.6);
  return pieces(K, G);
}
/** Coral, in its kinds: 0 staghorn, 1 a fan, 2 brains, 3 tubes, 4 a table. */
export function buildCoral(seed = 1, kind = seed % 5, s = 1) {
  const [K, G] = trio(seed * 23 + kind);
  const c = CORAL[(seed + kind) % 5];
  if (kind === 0) for (let k = 0; k < 4; k++) { const a = k * 1.6 + seed; const d = [Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5]; stag(K, [Math.cos(a) * 0.12 * s, 0, Math.sin(a) * 0.12 * s], d, 0.5 * s, 0.1 * s, c, 2, seed * 7 + k); }
  else if (kind === 1) { for (let f = 0; f < 2; f++) K.in([f * 0.3 * s, 0, f * 0.34 * s], f * 0.7 + seed, () => { const w = (1.1 - f * 0.3) * s; limb(K, [[0, 0, 0], [0.03, w * 0.5, 0]], 0.07 * s, c[0], { sides: 5, stuff: SKIN.ROUGH }); for (let k = 0; k < 11; k++) { const a = (k / 10 - 0.5) * 2.5; const L = w * (1.2 - Math.abs(a) * 0.3); const P = along((t) => [Math.sin(a * t ** 0.7) * L * t, w * 0.28 + Math.cos(a * t) * L * t, Math.sin(t * 2.4 + k) * 0.03], 5); limb(K, P, (t) => 0.035 * s * (1.1 - t * 0.6), (t) => mix(c[0], c[1], t), { sides: 4, stuff: SKIN.ROUGH }); } for (let r = 1; r < 5; r++) K.line(Array.from({ length: 13 }, (_, k) => { const a = (k / 12 - 0.5) * 2.4; const t = r / 5; const L = w * (1.2 - Math.abs(a) * 0.3); return [Math.sin(a * t ** 0.7) * L * t, w * 0.28 + Math.cos(a * t) * L * t, 0]; }), 0.014 * s, c[1], { sides: 3, stuff: SKIN.ROUGH }); }); }
  else if (kind === 2) for (const [x, z, r] of [[0, 0, 0.62], [0.62, 0.3, 0.38], [-0.52, 0.42, 0.3]]) blobby(K, [x * s, r * s * 0.42, z * s], [r * s, r * s * 0.74, r * s], (n, i, j) => ((i + Math.floor(noise3(i * 0.5, j * 0.5, seed, 31) * 5)) % 2 ? c[0] : c[1]), { sides: 14, rows: 8, smooth: 0.5, stuff: SKIN.ROUGH, bump: (d) => 0.95 + 0.07 * Math.sin(noise3(d[0] * 3, d[1] * 3, d[2] * 3 + seed, 32) * 22) });
  else if (kind === 3) for (let k = 0; k < 8; k++) { const a = k * 2.399; const d = Math.sqrt(k / 8) * 0.46 * s; const h = (0.5 + r1(seed, k) * 0.8) * s; const r = 0.13 * s; const top = [Math.cos(a) * d * 1.5, h, Math.sin(a) * d * 1.5]; limb(K, [[Math.cos(a) * d, 0, Math.sin(a) * d], go([Math.cos(a) * d, 0, Math.sin(a) * d], top, 0.5), top], (t) => r * (0.74 + t * 0.4), (t) => mix(c[0], c[1], t), { sides: 8, stuff: SKIN.ROUGH }); K.orb(go(top, UP, -0.01), [r * 0.86, 0.02, r * 0.86], 0x2a2420, { rows: 2, sides: 8, stuff: SKIN.DARK }); if (k % 3 === 0) G.orb(go(top, UP, 0.03), 0.05 * s, TEAL_HI, { rows: 3, sides: 5 }); }
  else for (const [y, r, x] of [[0.5, 0.9, 0], [0.86, 0.62, 0.2]]) { limb(K, [[x * 0.4 * s, 0, 0], [x * s, y * s, 0]], (t) => (0.16 + t * 0.06) * s, c[0], { sides: 7, stuff: SKIN.ROUGH }); loft(K, [ngon(13, r * 0.3 * s, y * s, { x: x * s }), ngon(13, r * s, (y + 0.1) * s, { x: x * s }), ngon(13, r * 0.98 * s, (y + 0.17) * s, { x: x * s })], (b, j) => (j % 2 ? c[0] : c[1]), { stuff: SKIN.ROUGH }); }
  stonesRound(K, 0.5 * s, 6, 0.14 * s, STONE, seed);
  return pieces(K, G);
}
/** Kelp, as tall as a house if it is let. */
export function buildKelp(seed = 1, h = 4) {
  const [K, G] = trio(seed * 29 + 1);
  for (let s = 0; s < 4; s++) { const a = s * 1.7 + seed; const L = h * (0.66 + r1(seed, s) * 0.44); const at = (t) => [Math.cos(a) * 0.26 + Math.sin(t * 4 + s) * 0.24 * t, t * L, Math.sin(a) * 0.26 + Math.cos(t * 3.4 + s) * 0.24 * t]; limb(K, along(at, 9), (t) => 0.045 * (1.1 - t * 0.6), WEED[1], { sides: 4, stuff: SKIN.LEAF }); for (let k = 1; k < 9; k++) { const p = at(k / 9); K.in(p, { yaw: k * 2.3 + s, pitch: 0.9 - (k / 9) * 0.4 }, () => shell(K, 4, 2, (i, j) => { const t = i / 4; return [(j / 2 - 0.5) * 0.24 * Math.sin(Math.min(1, t + 0.12) * 2.9), t * 0.86, Math.sin(t * 3 + k) * 0.1 + Math.abs(j - 1) * 0.03]; }, (i) => WEED[(i + k) % 3], { smooth: 0.5, stuff: SKIN.LEAF })); if (k % 3 === 0) G.orb(go(p, UP, 0.04), 0.045, 0x7ad8a0, { rows: 3, sides: 5 }); } }
  stonesRound(K, 0.34, 5, 0.16, STONE, seed);
  return pieces(K, G);
}
/** An anemone, all its arms out. */
export function buildAnemone(seed = 1) {
  const [K, G] = trio(seed * 31 + 1);
  const c = CORAL[(seed * 2) % 5];
  K.turn([0, 0, 0], 'y', [[0.3, 0], [0.22, 0.14, c[0], SKIN.ROUGH], [0.26, 0.34, c[0], SKIN.ROUGH], [0.1, 0.38, 0x3a2a30, SKIN.DARK]], { sides: 10 });
  for (let k = 0; k < 18; k++) { const a = k * 2.399; const o = 0.1 + (k % 3) * 0.08; const P = along((t) => [Math.cos(a) * (0.12 + o * t * 2.4), 0.34 + Math.sin(t * 2.2) * (0.36 - o * 0.6), Math.sin(a) * (0.12 + o * t * 2.4)], 4); limb(K, P, (t) => 0.035 * (1.2 - t * 0.5), c[1], { sides: 4, stuff: SKIN.LEAF }); G.orb(P[4], 0.035, k % 2 ? TEAL_HI : 0xffb0c8, { rows: 3, sides: 4 }); }
  return pieces(K, G);
}
/** Shells, a star and a few small bones: what the tide puts down. */
export function buildTideLitter(seed = 1) {
  const [K] = trio(seed * 37 + 1);
  for (let k = 0; k < 4; k++) { const a = k * 1.8 + seed; const [x, z] = [Math.cos(a) * (0.2 + k * 0.1), Math.sin(a) * (0.2 + k * 0.1)]; if ((k + seed) % 3 === 0) for (let p = 0; p < 5; p++) { const q = (p / 5) * TAU + a; K.face([[x + Math.cos(q - 0.5) * 0.05, 0.03, z + Math.sin(q - 0.5) * 0.05], [x + Math.cos(q) * 0.19, 0.015, z + Math.sin(q) * 0.19], [x + Math.cos(q + 0.5) * 0.05, 0.03, z + Math.sin(q + 0.5) * 0.05], [x, 0.05, z]], UP, 0xa85a40, { stuff: SKIN.ROUGH }); } else if ((k + seed) % 3 === 1) bone(K, [x - 0.14, 0.04, z], [x + 0.14, 0.04, z + 0.1], 0.03, BONE[k % 3]); else K.turn([x, 0.06, z], 'x', [[0.01, 0], [0.07, 0.06, 0xa89484, SKIN.BONE], [0.09, 0.1, 0xb8a698, SKIN.BONE], [0.06, 0.16, 0x988474, SKIN.BONE], [0.01, 0.24, 0xa89484, SKIN.BONE]], { sides: 7 }); }
  return pieces(K);
}

/* ------------------------------------------------------------ one chapel and another ------------------------------------------------------------ */

/** A headstone: seed tells the shape of it, the lean and how much weed. */
export function buildHeadstone(seed = 1) {
  const [K, G] = trio(seed * 41 + 1);
  const c = STONE[seed % 3];
  both(K, G, [0, 0, 0], { yaw: (r1(seed, 1) - 0.5) * 0.3, pitch: (r1(seed, 2) - 0.4) * 0.34, roll: (r1(seed, 3) - 0.5) * 0.26 }, () => {
    const [w, h] = [0.46, 1.1 + r1(seed, 4) * 0.4];
    if (seed % 3 === 0) { K.bar([0, -0.2, 0], [0, h + 0.5, 0], 0.24, 0.2, c, { stuff: SKIN.STONE }); K.bar([-0.5, h, 0], [0.5, h, 0], 0.2, 0.24, c, { stuff: SKIN.STONE }); limb(K, Array.from({ length: 17 }, (_, k) => [Math.cos((k / 16) * TAU) * 0.34, h + Math.sin((k / 16) * TAU) * 0.34, 0]), 0.07, STONE[2], { sides: 5, stuff: SKIN.STONE }); }
    else { const P = [[-w, -0.2], [w, -0.2], [w, h * 0.72]]; for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; P.push(seed % 3 === 1 ? [Math.cos(a) * w, h * 0.72 + Math.sin(a) * w * 0.8] : [Math.cos(a) * w, h * 0.72 + (1 - Math.abs(Math.cos(a))) * w * 1.1]); } P.push([-w, h * 0.72]); const ring = (z) => P.map(([x, y]) => [x, y, z]); K.face(ring(0.1), [0, 0, 1], c, { stuff: SKIN.STONE }); K.face(ring(-0.1).reverse(), [0, 0, -1], STONE_LO, { stuff: SKIN.STONE }); for (let k = 0; k < P.length; k++) { const [a, b] = [P[k], P[(k + 1) % P.length]]; K.face([[a[0], a[1], 0.1], [b[0], b[1], 0.1], [b[0], b[1], -0.1], [a[0], a[1], -0.1]], [b[1] - a[1], a[0] - b[0], 0], STONE[2], { stuff: SKIN.STONE }); } for (let r = 0; r < 3; r++) K.box(-0.26 + r * 0.03, 0.72 - r * 0.15, 0.1, 0.26 - r * 0.05, 0.75 - r * 0.15, 0.108, STONE_LO, { stuff: SKIN.DARK }); K.in([0, h * 0.86, 0.08], 0, () => skull(K, [0, -0.1, 0], 0.9)); }
    barnacles(K, Array.from({ length: 9 }, (_, k) => [(r1(seed, k, 7) - 0.5) * 0.86, 0.1 + r1(seed, k, 8) * 0.5, 0.1]), seed);
  });
  blobby(K, [0, 0, 0.72], [0.56, 0.17, 0.96], (n, i, j) => pick([0x7a7460, 0x6a6654, 0x868068], i, j, seed), { sides: 9, rows: 4, stuff: SKIN.EARTH });
  if (seed % 2) { K.turn([0.3, 0.1, 0.5], 'y', [[0.06, 0], [0.05, 0.16, 0xa09c88, SKIN.CLAY], [0.01, 0.15, 0x6a8a80, SKIN.CLAY]], { sides: 6 }); G.orb([0.3, 0.33, 0.5], [0.03, 0.07, 0.03], TEAL, { rows: 4, sides: 5 }); }
  return pieces(K, G);
}
/** A bell in a frame of whale's bone, hung over nothing in particular. */
export function buildBoneBell(seed = 1) {
  const [K, G] = trio(seed * 43 + 1);
  for (const s of [-1, 1]) { limb(K, [[s * 1.3, 0, 0.2], [s * 1.5, 1.4, 0], [s * 0.96, 2.9, -0.06], [s * 0.1, 3.4, 0]], (t) => 0.2 * (1.2 - t * 0.5), (t, q, n, k) => BONE[k % 3], { sides: 8, stuff: SKIN.BONE }); blobby(K, [s * 1.3, 0.06, 0.2], [0.44, 0.26, 0.44], STONE[1], { sides: 8, rows: 4, stuff: SKIN.STONE }); }
  K.orb([0, 3.42, 0], [0.3, 0.2, 0.22], BONE[2], { rows: 5, sides: 8, stuff: SKIN.BONE });
  K.turn([0, 1.5, 0], 'y', [[0.5, 0], [0.64, 0.02, shade(BRONZE, 1.2), SKIN.BRASS], [0.56, 0.16, BRONZE, SKIN.BRASS], [0.42, 0.6, 0x4a6e62, SKIN.BRASS], [0.36, 1, BRONZE, SKIN.BRASS], [0.2, 1.2, 0x4a6e62, SKIN.BRASS], [0.05, 1.24, BRONZE, SKIN.BRASS], [0.05, 1.84, BRONZE, SKIN.BRASS]], { sides: 14 });
  K.orb([0, 1.44, 0], 0.13, 0x3c4a44, { rows: 5, sides: 8, stuff: SKIN.IRON });
  G.turn([0, 1.62, 0], 'y', [[0.575, 0], [0.57, 0.03, TEAL, SKIN.BARE]], { sides: 14 });
  barnacles(K, Array.from({ length: 10 }, (_, k) => [Math.cos(k * 2.4) * 0.5, 1.72 + (k % 4) * 0.1, Math.sin(k * 2.4) * 0.5]), seed);
  for (let k = 0; k < 3; k++) K.line([[(k - 1) * 0.5, 3.3, 0], [(k - 1) * 0.56, 2.7 - k * 0.2, 0.1]], 0.03, WEED[k], { sides: 4, stuff: SKIN.LEAF });
  return pieces(K, G);
}
/** A pew, a board gone out of it and the reef come in. */
export function buildPew(seed = 1) {
  const [K, G] = trio(seed * 47 + 1);
  both(K, G, [0, seed % 2 ? 0 : -0.06, 0], { roll: seed % 2 ? 0 : 0.07 }, () => {
    for (const x of [-1.15, 1.15]) { K.box(x - 0.06, 0, -0.34, x + 0.06, 0.94, -0.22, WOOD[1], { stuff: SKIN.ROUGH }); K.box(x - 0.06, 0, -0.34, x + 0.06, 0.44, 0.3, WOOD[0], { stuff: SKIN.ROUGH }); K.orb([x, 1, -0.28], 0.1, BONE[0], { rows: 4, sides: 7, stuff: SKIN.BONE }); }
    K.boards([-1.1, 0.44, -0.24], [0, 0, 0.5], [2.2, 0, 0], 3, 0.06, WOOD[2], { stuff: SKIN.ROUGH });
    for (let k = 0; k < 2; k++) if (k !== seed % 3) K.box(-1.1, 0.56 + k * 0.2, -0.32, 1.1, 0.72 + k * 0.2, -0.26, WOOD[k], { stuff: SKIN.ROUGH });
    barnacles(K, Array.from({ length: 9 }, (_, k) => [-1 + r1(seed, k) * 0.9, 0.52, -0.1 + r1(seed, k, 1) * 0.3]), seed);
    if (seed % 3 === 1) { const s = 0.6; K.in([0.66, 0.5, 0], 0, () => G.in([0.66, 0.5, 0], 0, () => { K.turn([0, 0, 0], 'y', [[0.14 * s, 0], [0.12 * s, 0.3, CORAL[1][0], SKIN.ROUGH], [0.05, 0.3, 0x2a2226, SKIN.DARK]], { sides: 8 }); for (let k = 0; k < 8; k++) { const a = k * 0.8; K.line([[Math.cos(a) * 0.07, 0.3, Math.sin(a) * 0.07], [Math.cos(a) * 0.2, 0.5, Math.sin(a) * 0.2]], 0.018, CORAL[1][1], { sides: 4, stuff: SKIN.LEAF }); } G.orb([0, 0.34, 0], 0.04, TEAL_HI, { rows: 3, sides: 4 }); })); }
  });
  return pieces(K, G);
}
/** An organ: pipes of bone, tallest in the middle, each with a mouth cut in it that has a light behind. */
export function buildBoneOrgan(seed = 1, n = 11) {
  const [K, G] = trio(seed * 53 + 1);
  const w = n * 0.34;
  block(K, -w / 2 - 0.3, 0, -0.55, w / 2 + 0.3, 1, 0.5, STONE[0], { b: 0.05 });
  for (const s of [-1, 1]) limb(K, [[s * (w / 2 + 0.2), 0.9, 0], [s * (w / 2 + 0.56), 2.6, 0], [s * (w / 2 + 0.2), 4.3, -0.1], [s * w * 0.2, 5.5, -0.16]], (t) => 0.22 * (1.15 - t * 0.6), BONE[1], { sides: 7, stuff: SKIN.BONE });
  for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.34; const h = 4.6 - Math.abs(k - (n - 1) / 2) * 0.42 + (k % 2) * 0.16; const r = 0.15 - (k % 2) * 0.025; const z = k % 2 ? 0.16 : 0; limb(K, [[x, 0.96, z], [x, 1.3, z], [x, 2.4, z], [x, h, z]], (t) => r * (0.8 + Math.min(1, t * 4) * 0.2 + (t > 0.96 ? 0.16 : 0)), (t, q, nn, i) => BONE[(i + k) % 3], { sides: 8, stuff: SKIN.BONE }); K.orb([x, h, z], [r * 0.86, 0.03, r * 0.86], 0x22241f, { rows: 2, sides: 8, stuff: SKIN.DARK }); K.box(x - r * 0.6, 1.6, z + r * 0.86, x + r * 0.6, 1.86, z + r * 1.06, 0x22241f, { stuff: SKIN.DARK }); G.box(x - r * 0.46, 1.66, z + r * 1.06, x + r * 0.46, 1.7 + (k % 3) * 0.03, z + r * 1.1, TEAL, { stuff: SKIN.BARE }); }
  // The keys: finger bones, and not all from the same hand.
  block(K, -1, 0.74, 0.5, 1, 0.84, 0.96, WOOD[0], { stuff: SKIN.ROUGH });
  for (let k = 0; k < 15; k++) K.bar([-0.9 + k * 0.128, 0.88, 0.54], [-0.9 + k * 0.128, 0.87, 0.92], 0.1, 0.05, k % 3 === 1 ? 0x2e302a : BONE_HI, { stuff: SKIN.BONE });
  for (const s of [-1, 1]) skull(K, [s * (w / 2 + 0.1), 1, 0.24], 1.5, s * 0.2);
  return pieces(K, G);
}
/** Shelves of the dead, sorted: skulls on one, long bones on the next. */
export function buildBoneShelf(seed = 1) {
  const [K, G] = trio(seed * 59 + 1);
  const w = 1.5;
  for (const s of [-1, 1]) { block(K, s * w - 0.2, 0, -0.42, s * w + 0.2, 2.7, 0.3, STONE[seed % 3], { b: 0.05 }); }
  K.box(-w, 0, -0.42, w, 2.7, -0.32, STONE_LO, { stuff: SKIN.STONE });
  for (let r = 0; r < 4; r++) { const y = r * 0.8; if (r < 4) K.box(-w, y, -0.36, w, y + 0.12, 0.3, STONE[2], { stuff: SKIN.STONE }); if (r === 3) break; if ((r + seed) % 2) for (let k = 0; k < 6; k++) skull(K, [-1.1 + k * 0.44, y + 0.12, 0.04 + r1(seed, k, r) * 0.06], 1.5, (r1(seed, r, k) - 0.5) * 0.7); else for (let q = 0; q < 3; q++) for (let k = 0; k < 9 - q; k++) K.orb([-1.12 + q * 0.13 + k * 0.28, y + 0.24 + q * 0.19, 0.16], [0.13, 0.11, 0.1], BONE[(k + q) % 3], { rows: 4, sides: 7, stuff: SKIN.BONE }); }
  const arch = Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI; return [Math.cos(a) * (w + 0.1), 2.66 + Math.sin(a) * 0.9, 0]; });
  limb(K, arch, 0.2, STONE[0], { sides: 6, stuff: SKIN.STONE });
  skull(K, [0, 2.72, 0.06], 2.4); for (const s of [-1, 1]) G.orb([s * 0.145, 3.02, 0.4], 0.05, TEAL, { rows: 3, sides: 5 });
  for (let k = 0; k < 3; k++) K.line([[-1 + k, 2.7, 0.3], [-0.96 + k, 2.2 - k * 0.1, 0.36]], 0.035, WEED[k], { sides: 4, stuff: SKIN.LEAF });
  return pieces(K, G);
}
/** Somebody of stone with a cloth of stone over them, which the water still moves. */
export function buildVeiled(seed = 1) {
  const [K, G] = trio(seed * 61 + 1);
  block(K, -0.5, 0, -0.5, 0.5, 0.56, 0.5, STONE[1], { b: 0.05 });
  const n = 20;
  shell(K, n, 9, (i, j) => { const t = j / 9; const a = (i / n) * TAU; const fold = 1 + Math.sin(a * 6 + seed + t * 1.4) * 0.11 * (1 - t) + Math.sin(a * 11 + seed) * 0.04 * (1 - t); const r = (t < 0.72 ? 0.5 - t * 0.28 : t < 0.8 ? 0.28 - (t - 0.72) * 1.4 : 0.17 + Math.sin((t - 0.8) * 15.7) * 0.05) * fold * (t > 0.99 ? 0.05 : 1); return [Math.cos(a) * r, 0.56 + t * 2.1, Math.sin(a) * r * 0.86 + t * 0.04]; }, (i, j) => (j === 0 ? shade(CLOTH[1], 0.7) : CLOTH[(i + (j > 6 ? 1 : 0)) % 2]), { wrap: true, smooth: 0.6, stuff: SKIN.MARBLE });
  for (const s of [-1, 1]) limb(K, [[s * 0.3, 1.94, 0.04], [s * 0.34, 1.5, 0.2], [s * 0.06, 1.44, 0.42]], (t) => 0.13 * (1.1 - t * 0.5), CLOTH[0], { sides: 7, stuff: SKIN.MARBLE, capB: CLOTH[0] });
  K.turn([0, 1.42, 0.46], 'y', [[0.06, 0], [0.13, 0.07, BRONZE, SKIN.BRASS], [0.03, 0.07, 0x2c3a34, SKIN.DARK]], { sides: 8 }); G.orb([0, 1.57, 0.46], [0.05, 0.1, 0.05], TEAL, { rows: 4, sides: 6 });
  barnacles(K, Array.from({ length: 12 }, (_, k) => [Math.cos(k * 2.4) * 0.48, 0.6 + r1(seed, k) * 0.6, Math.sin(k * 2.4) * 0.42]), seed);
  return pieces(K, G);
}
/** An anchor, leant where it came down. */
export function buildAnchor(seed = 1) {
  const [K] = trio(seed * 67 + 1);
  const c = [0x4c4a48, 0x6a4c3a];
  K.in([0, 0.5, 0], { roll: 0.5, pitch: -0.3 }, () => { limb(K, [[0, 0, 0], [0, 1.4, 0], [0, 2.9, 0]], 0.13, (t, q, n, k, j) => c[(k + j) % 2], { sides: 7, stuff: SKIN.IRON }); limb(K, [[-1.16, 0.62, 0], [-0.8, 0.1, 0], [0, -0.14, 0], [0.8, 0.1, 0], [1.16, 0.62, 0]], (t) => 0.15 * (1.15 - Math.abs(t * 2 - 1) * 0.5), (t, q, n, k, j) => c[(k + j) % 2], { sides: 7, stuff: SKIN.IRON }); for (const s of [-1, 1]) K.in([s * 1.16, 0.62, 0], { roll: s * -0.6 }, () => loft(K, [rect(0.5, 0.1, -0.16, 0.02), rect(0.03, 0.05, 0.42, 0.005)], c[1], { stuff: SKIN.IRON, ends: 'ab' })); K.bar([-0.8, 2.5, 0], [0.8, 2.5, 0], 0.15, 0.15, WOOD[0], { stuff: SKIN.ROUGH }); limb(K, Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * TAU) * 0.26, 3.12 + Math.sin((k / 12) * TAU) * 0.26, 0]), 0.055, c[0], { sides: 5, stuff: SKIN.IRON }); barnacles(K, Array.from({ length: 12 }, (_, k) => [(r1(seed, k) - 0.5) * 0.2, 0.2 + k * 0.2, 0.14]), seed); });
  K.chain([1.5, 3.1, -0.9], [2.2, 0.1, 0.4], { sag: 0.2, link: 0.2, r: 0.04, color: c[0] });
  return pieces(K);
}
/** A post of the ring, with a wrapping of old sail on it, and two ropes away to +x, `w` long; none if that is 0. */
export function buildRingRope(seed = 1, w = 4.2) {
  const [K] = trio(seed * 71 + 1);
  limb(K, [[0, -0.1, 0], [0.03, 0.9, 0], [0, 1.66, 0]], 0.18, (t, q, n, k) => BONE[k % 3], { sides: 8, stuff: SKIN.BONE, capB: BONE_HI });
  K.turn([0, 0.9, 0], 'y', [[0.2, 0], [0.24, 0.05, CORAL[0][0], SKIN.CLOTH], [0.25, 0.5, CORAL[0][1], SKIN.CLOTH], [0.2, 0.56, CORAL[0][0], SKIN.CLOTH]], { sides: 9 });
  if (!w) return pieces(K);
  for (const y of [0.74, 1.3]) limb(K, along((t) => [t * w, y - Math.sin(t * Math.PI) * 0.14, 0], 10), 0.05, (t, q, n, k, j) => ((k + j) % 2 ? 0x8a7c5c : 0x74684e), { sides: 6, stuff: SKIN.ROPE });
  for (let k = 1; k < 4; k++) K.line([[(k / 4) * w, 1.2, 0], [(k / 4) * w, 0.86 - r1(seed, k) * 0.3, 0.04]], 0.03, WEED[k % 3], { sides: 4, stuff: SKIN.LEAF });
  return pieces(K);
}
/** A nautilus shell with nobody home, `r` from side to side. */
export function buildNautilus(seed = 1, r = 1.4) {
  const [K, G] = trio(seed * 73 + 1);
  const turns_ = 2.1;
  const C = (t) => { const a = t * TAU * turns_ + 0.6; const q = r * 0.1 * Math.exp(t * 2.15); return [Math.cos(a) * q, r * 0.92 + Math.sin(a) * q, 0]; };
  limb(K, along(C, 46), (t, q) => r * 0.062 * Math.exp(t * 2.15) * (1 + Math.cos(q) * 0.04), (t, q, n, k, j) => (Math.sin(k * 1.35 + Math.cos(q * 2) * 1.1) > 0.15 && t > 0.36 && t < 0.9 ? 0x8a4c38 : t > 0.9 ? 0xa89a8a : mix(0xa89c88, 0xb8ac9a, (j % 3) / 2)), { sides: 12, stuff: SKIN.MARBLE, up: [0, 0, 1], smooth: 0.8 });
  const [e, d] = [C(1), C(0.985)]; const f = go(e, d, -1); const L = Math.hypot(...f); K.disc(go(e, f, 0.01 / L), f.map((v) => v / L), r * 0.062 * Math.exp(2.15) * 0.9, 0x2e2a2c, { sides: 12, stuff: SKIN.DARK }); G.orb(go(e, f, 0.02 / L), r * 0.1, TEAL, { rows: 4, sides: 7 });
  blobby(K, [0, 0, 0], [r * 0.9, 0.24, r * 0.6], (n, i) => STONE[i % 3], { sides: 10, rows: 4, stuff: SKIN.STONE });
  return pieces(K, G);
}
/** The head of a whale that came in to listen. */
export function buildWhaleSkull(seed = 1) {
  const [K, G] = trio(seed * 79 + 1);
  const c = (i, j) => pick(BONE, i, j, seed);
  blobby(K, [0, 0.9, -1.1], [1.05, 0.9, 0.95], (n, i, j) => c(i, j), { sides: 11, rows: 7, stuff: SKIN.BONE });
  limb(K, [[0, 1.06, -0.5], [0, 0.92, 0.9], [0, 0.56, 2.4], [0, 0.4, 3.1]], (t, q) => (0.72 - t * 0.56) * (1 + Math.abs(Math.cos(q)) * 0.3), (t, q, n, k, j) => c(k, j), { sides: 10, stuff: SKIN.BONE, capB: BONE[1] });
  for (const s of [-1, 1]) { limb(K, [[s * 0.9, 0.34, -1], [s * 1.25, 0.16, 0.4], [s * 0.86, 0.14, 1.9], [s * 0.16, 0.16, 3]], (t) => 0.2 * (1.15 - t * 0.5), BONE[1], { sides: 7, stuff: SKIN.BONE }); blobby(K, [s * 0.86, 1.02, -0.5], [0.3, 0.34, 0.36], 0x26282a, { sides: 8, rows: 4, stuff: SKIN.DARK }); G.orb([s * 1, 1.04, -0.38], 0.11, TEAL, { rows: 4, sides: 6 }); for (let k = 0; k < 12; k++) K.face([[s * (0.56 - k * 0.03), 0.66 - k * 0.012, 0.1 + k * 0.2], [s * (0.56 - k * 0.03), 0.66 - k * 0.012, 0.24 + k * 0.2], [s * (0.6 - k * 0.03), 0.2, 0.17 + k * 0.2]], [s, 0, 0], k % 2 ? 0x54503e : 0x625c48, { stuff: SKIN.BONE }); }
  barnacles(K, Array.from({ length: 18 }, (_, k) => [(r1(seed, k) - 0.5) * 1.2, 1.56 - r1(seed, k, 1) * 0.3, -1 + r1(seed, k, 2) * 1.2]), seed);
  return pieces(K, G);
}
/** One bone of a back: a drum with three wings to it. Somebody has been sitting on it. */
export function buildVertebra(seed = 1) {
  const [K, G] = trio(seed * 83 + 1);
  K.in([0, 0.5, 0], { yaw: seed, pitch: seed % 2 ? 0 : 0.5 }, () => { K.turn([0, 0, -0.34], 'z', [[0.4, 0], [0.5, 0.06, BONE[0], SKIN.BONE], [0.4, 0.34, BONE[1], SKIN.BONE], [0.5, 0.62, BONE[0], SKIN.BONE], [0.4, 0.68, BONE[2], SKIN.BONE]], { sides: 12 }); for (const s of [-1, 1]) { K.disc([0, 0, s * 0.35], [0, 0, s], 0.4, BONE[2], { sides: 12, stuff: SKIN.BONE }); limb(K, [[s * 0.4, 0.1, 0], [s * 0.9, 0.24, -0.06], [s * 1.2, 0.2, -0.16]], (t) => 0.15 * (1.2 - t * 0.6), BONE[1], { sides: 6, stuff: SKIN.BONE, capB: BONE[1] }); } limb(K, [[0, 0.4, 0], [0, 0.9, -0.12], [0, 1.3, -0.34]], (t) => 0.17 * (1.2 - t * 0.6), BONE[0], { sides: 6, stuff: SKIN.BONE, capB: BONE[0] }); });
  G.orb([0, 0.16, 0.5], 0.06, TEAL, { rows: 3, sides: 5 });
  barnacles(K, Array.from({ length: 6 }, (_, k) => [Math.cos(k) * 0.5, 0.2, Math.sin(k) * 0.5]), seed);
  return pieces(K, G);
}
/** What is left of a boat, bow up, that followed a light down. */
export function buildWreck(seed = 1) {
  const [K, G] = trio(seed * 89 + 1);
  K.in([0, 0, -0.4], { pitch: -0.34, roll: seed % 2 ? 0.2 : -0.2 }, () => { for (let k = 0; k < 5; k++) for (const s of [-1, 1]) limb(K, [[0, 0.1, k * 0.66], [s * (1.06 - k * 0.15), 0.5, k * 0.66], [s * (1.24 - k * 0.2), 1.5 + k * 0.1, k * 0.66]], 0.07, WOOD[k % 3], { sides: 5, stuff: SKIN.ROUGH }); limb(K, [[0, 0.06, -0.2], [0, 0.06, 2.6], [0, 0.7, 3.4], [0, 2.2, 3.8]], 0.13, WOOD[1], { sides: 6, stuff: SKIN.ROUGH }); for (let r = 0; r < 5; r++) for (const s of [-1, 1]) { if ((r + (s > 0 ? 1 : 0) + seed) % 4 === 0) continue; const P = (t, y) => [s * (1.1 + y * 0.14) * Math.cos(t * 1.5) ** 0.8 * (0.62 + y * 0.28), 0.34 + y * 0.9, t * 3.5]; for (let k = 0; k < 6; k++) { const [a, b] = [k / 6, (k + 0.96) / 6]; const [y0, y1] = [r * 0.25, r * 0.25 + 0.23]; const q = [P(a, y0), P(b, y0), P(b, y1), P(a, y1)]; K.face(q, [s, 0, 0], WOOD[(k + r) % 3], { stuff: SKIN.ROUGH }); K.face(q.map((p) => [p[0] - s * 0.04, p[1], p[2]]), [-s, 0, 0], WOOD[1], { stuff: SKIN.ROUGH }); } } });
  blobby(K, [0, 0, 0], [1.5, 0.3, 1.1], (n, i, j) => pick([0x74705e, 0x646252, 0x807a66], i, j, seed), { sides: 10, rows: 4, stuff: SKIN.EARTH });
  G.orb([0.3, 0.6, 0.3], 0.09, TEAL_HI, { rows: 4, sides: 6 });
  return pieces(K, G);
}
/** A lantern-flower of the trench: a stalk, and a drop of light at the end of it. */
export function buildLureStalk(seed = 1) {
  const [K, G, W] = trio(seed * 97 + 1);
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; const h = 0.9 + r1(seed, k) * 1.6; const P = along((t) => [Math.cos(a) * (0.1 + t * t * 0.9), Math.sin(t * 2.1) * h, Math.sin(a) * (0.1 + t * t * 0.9)], 8); limb(K, P, (t) => 0.05 * (1.2 - t * 0.7), 0x3a4450, { sides: 5, stuff: SKIN.LEAF }); W.orb(P[8], [0.12, 0.15, 0.12], 0x62c8ff, { rows: 5, sides: 7 }); G.orb(P[8], 0.055, 0xe0f8ff, { rows: 3, sides: 5 }); }
  stonesRound(K, 0.3, 6, 0.2, [0x343c44, 0x2c343c], seed);
  return pieces(K, G, W);
}
/** The font: a shell as wide as a cart on the backs of four who would rather not. */
export function buildFont() {
  const [K, G] = trio(6101);
  K.turn([0, 0, 0], 'y', [[1.5, 0], [1.5, 0.3, STONE[0], SKIN.STONE], [1.2, 0.42, STONE[2], SKIN.STONE], [0.5, 0.6, STONE[1], SKIN.STONE], [0.42, 1.5, BONE[1], SKIN.BONE]], { sides: 12 });
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.78; K.in([Math.cos(a) * 0.94, 0.42, Math.sin(a) * 0.94], -a + Math.PI / 2, () => { blobby(K, [0, 0.4, 0], [0.26, 0.44, 0.22], STONE[2], { sides: 8, rows: 5, stuff: SKIN.STONE }); skull(K, [0, 0.76, 0.06], 1.5, 0, 0.3); for (const s of [-1, 1]) limb(K, [[s * 0.22, 0.6, 0], [s * 0.4, 0.9, 0.08], [s * 0.26, 1.26, 0]], 0.07, STONE[2], { sides: 5, stuff: SKIN.STONE }); }); }
  const n = 22;
  for (const side of [1, -1]) shell(K, n, 5, (i, j) => { const a = (i / n) * TAU; const t = j / 5; const r = 0.3 + t * 1.66 + (i % 2) * 0.12 * t; return [Math.cos(a) * r, 1.46 + t ** 1.8 * 0.62 + (i % 2) * 0.1 * t + (side < 0 ? 0.05 : 0), Math.sin(a) * r]; }, (i, j) => (side < 0 ? mix(0xa08c88, 0xb8a8a0, j / 4) : BONE[i % 3]), { wrap: true, side, smooth: 0.3, stuff: SKIN.MARBLE });
  G.turn([0, 1.86, 0], 'y', [[1.5, 0], [0.02, 0.01, TEAL, SKIN.BARE]], { sides: 18 });
  return pieces(K, G);
}
/** The altar: a window of bones as high as a church, set up behind a table of one stone, and the candles of a great many people. */
export function buildBoneAltar() {
  const [K, G] = trio(6201);
  for (let k = 0; k < 3; k++) block(K, -6 + k * 0.8, k * 0.34, -3.4 + k * 0.3, 6 - k * 0.8, (k + 1) * 0.34, 3 - k * 0.8, STONE[k], { b: 0.06 });
  block(K, -2.2, 1.02, -0.6, 2.2, 2, 0.7, STONE[2], { b: 0.06 }); block(K, -2.5, 2, -0.8, 2.5, 2.24, 0.9, BONE[1], { b: 0.05, stuff: SKIN.BONE });
  for (let k = 0; k < 7; k++) skull(K, [-1.8 + k * 0.6, 1.3, 0.66], 1.7);
  // The window: spokes that were ribs, a ring of backbones, and between them the light.
  const c = [0, 6.4, -2.2];
  const P = (a, r, z = 0) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + z];
  for (const [r, w] of [[3.9, 0.36], [1.35, 0.2]]) limb(K, Array.from({ length: 41 }, (_, k) => P((k / 40) * TAU, r)), (t) => w * (0.9 + 0.2 * Math.abs(Math.sin(t * 62))), (t, q, n, k) => BONE[k % 3], { sides: 8, stuff: SKIN.BONE });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + Math.PI / 12; bone(K, P(a, 1.4), P(a, 3.7), 0.13, BONE[k % 3]); const b = a + Math.PI / 12; limb(K, along((t) => { const q = (t - 0.5) * 2; return P(b + q * 0.24, 2.5 + Math.cos(q * 1.57) * 1.1); }, 8), 0.08, BONE[2], { sides: 5, stuff: SKIN.BONE }); G.face([P(b, 1.55, -0.04), P(b - 0.2, 2.5, -0.04), P(b - 0.13, 3.2, -0.04), P(b, 3.5, -0.04), P(b + 0.13, 3.2, -0.04), P(b + 0.2, 2.5, -0.04)], [0, 0, 1], k % 3 === 0 ? 0x2a9ad0 : k % 3 === 1 ? TEAL : 0x2ab890, { stuff: SKIN.BARE }); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; G.face([P(a, 0.2, -0.04), P(a - 0.34, 0.8, -0.04), P(a, 1.2, -0.04), P(a + 0.34, 0.8, -0.04)], [0, 0, 1], k % 2 ? TEAL_HI : TEAL, { stuff: SKIN.BARE }); }
  K.orb(c, 0.24, BONE_HI, { rows: 5, sides: 9, stuff: SKIN.BONE });
  // The ribs that hold it, in and over like hands.
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -2.6 + k * 0.5; limb(K, along((t) => [s * (5.6 + k * 0.7 - (1 - Math.cos(t * 1.9)) * (2.6 + k * 0.1)), 0.5 + Math.sin(t * 1.66) * (11 - k * 1.5), z + t * k * 0.5], 14), (t, q) => (0.5 - k * 0.05) * (1.1 - t * 0.8) * (1 + Math.cos(q * 2) * 0.12), (t, q, n, i, j) => pick(BONE, i, j, k), { sides: 8, stuff: SKIN.BONE, capB: BONE[1] }); }
  // Candles, on every step.
  for (let k = 0; k < 44; k++) { const s = k % 2 ? 1 : -1; const st = k % 3; const x = s * (2.9 + r1(3, k) * (2.8 - st * 0.8)); const z = -2 + r1(4, k) * (4.6 - st * 0.8); const y = (st + 1) * 0.34; const h = 0.2 + r1(5, k) * 0.5; K.turn([x, y, z], 'y', [[0.12, 0], [0.08, 0.05, 0x9a9684, SKIN.CLAY], [0.07, h, 0xaaa692, SKIN.CLAY], [0.02, h - 0.01, 0x6a8a80, SKIN.CLAY]], { sides: 6 }); G.orb([x, y + h + 0.1, z], [0.04, 0.1, 0.04], k % 5 ? TEAL : TEAL_HI, { rows: 4, sides: 5 }); }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const b = CORAL[(k + 1) % 5]; stag(K, [s * (4.4 + k * 0.5), 0.5, 1.6 - k * 1.3], [s * 0.3, 0.95, 0.1], 0.8, 0.14, b, 2, 50 + k + (s > 0 ? 7 : 0)); }
  return pieces(K, G);
}
/** The jaws that a ward hangs in: two of them, stood on end and tied at the top, teeth to the inside. */
export function buildJawArch(w = 4.4) {
  const [K, G] = trio(6301);
  for (const s of [-1, 1]) {
    const pts = along((t) => [s * (w + 0.9 - (t ** 2.6) * (w + 0.75)), Math.sin(t * 1.57) * 7, Math.sin(t * 3.1) * 0.2], 20);
    limb(K, pts, (t, q) => 0.62 * (1.1 - t * 0.5) * (1 + Math.cos(q * 2) * 0.14), (t, q, n, k, j) => pick(BONE, k, j, s + 3), { sides: 9, stuff: SKIN.BONE, up: [0, 0, 1] });
    for (let k = 3; k < 17; k++) { const p = pts[k]; const t = k / 20; const dir = [-s * (0.9 - t * 0.6), -t * 0.9, 0]; const L = Math.hypot(...dir); const d = dir.map((v) => v / L); limb(K, [go(p, d, 0.38), go(p, d, 0.7), go(p, [d[0], d[1] - 0.16, 0], 1.02)], (q) => 0.13 * (1.1 - q), BONE_HI, { sides: 5, stuff: SKIN.BONE }); }
    blobby(K, [s * (w + 0.9), 0.1, 0], [1.05, 0.66, 0.95], (n, i, j) => (n[1] > 0.5 ? WEED[(i + j) % 3] : STONE[(i + j) % 3]), { sides: 10, rows: 5, stuff: SKIN.STONE });
    stag(K, [s * (w + 1.5), 0.5, 0.5], [s * 0.3, 0.95, 0.2], 0.56, 0.11, CORAL[s > 0 ? 0 : 1], 2, 91 + s);
    for (let k = 0; k < 4; k++) K.line([[s * (w * 0.7 - k * 0.7), 6.2 + k * 0.2, 0.2], [s * (w * 0.7 - k * 0.7), 5.4 - r1(7, k) * 0.7, 0.3]], 0.04, WEED[k % 3], { sides: 4, stuff: SKIN.LEAF });
  }
  K.orb([0, 7.05, 0], [0.6, 0.4, 0.5], BONE[0], { rows: 6, sides: 10, stuff: SKIN.BONE });
  skull(K, [0, 6.5, 0.44], 2.6); for (const s of [-1, 1]) G.orb([s * 0.156, 6.82, 0.84], 0.06, TEAL_HI, { rows: 3, sides: 5 });
  return pieces(K, G);
}
