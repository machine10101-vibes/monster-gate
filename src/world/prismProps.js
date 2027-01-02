import { along, blobby, hash3, limb, mix, noise3, pick, polar, shade, shell, SKIN, TAU, UP } from './formKit.js';
import { loft, ngon, pieces, trio } from './dwarfKit.js';
import { go, lerp3 } from './cutKit.js';

/**
 * What grew in the Prism Vault and what was set down there: six-sided crystal in the seven colours that its light comes apart into, split stone,
 * geodes, lenses and looking-glasses. Metres, y up, each facing +z about its own foot. Where they stand is in prismVault.js.
 * `hue` is which of the seven halls a thing belongs to, 0 to 6, or 7 for the white heart of them.
 */

/** Each hall's colour: its dark side, its body, its bright side, its light. */
export const HUES = [
  [0x5a1c34, 0x94324c, 0xc05a6c, 0xff6a80],
  [0x62341c, 0x9c5a2c, 0xc88a4c, 0xffa04a],
  [0x5c5020, 0x96842e, 0xc0b052, 0xffe060],
  [0x1e4e30, 0x347c4c, 0x62ac74, 0x6aff9a],
  [0x1c4a58, 0x307c90, 0x60acbc, 0x62e8ff],
  [0x222e66, 0x3a50a0, 0x6a82c8, 0x6a94ff],
  [0x3a2264, 0x603a9c, 0x946cc4, 0xb47aff],
  [0x5c5874, 0x8c88a8, 0xbcb8d0, 0xf0e8ff],
];
const LILAC = [0x554c70, 0x4a4262, 0x62587e, 0x3e3754];
const PALE = [0x8e86a8, 0x7e7698, 0xa29ab8];
const SILVER = 0x9a9cb0;
const SILVER_LO = 0x565a70;
const r1 = (seed, a, b = 0) => hash3(a, b, seed, 1511);

/** One crystal standing on its frame's origin: six-sided, `len` long and `r` thick, its point a little to one side. */
function crystal(K, len, r, hue, seed, { G = null, lit = 0, clear = false } = {}) {
  const C = typeof hue === 'number' ? HUES[hue] : hue;
  const off = [(r1(seed, 1) - 0.5) * r * 0.7, (r1(seed, 2) - 0.5) * r * 0.7];
  const neck = len * (0.66 + r1(seed, 3) * 0.16);
  const wide = Array.from({ length: 6 }, (_, j) => 0.82 + r1(seed, 4, j) * 0.36);
  const ring = (y, k, dx = 0, dz = 0) => ngon(6, 1, y, { spin: r1(seed, 5) }).map(([x, , z], j) => [x * r * k * wide[j] + dx, y, z * r * k * wide[j] + dz]);
  // Each face takes the light its own way, and it is darkest at the root.
  const tone = (k, j) => {
    const face = r1(seed, 6, j);
    const c = face < 0.3 ? C[0] : face < 0.72 ? C[1] : C[2];
    return shade(k === 2 ? (r1(seed, 7, j) > 0.5 ? C[2] : C[1]) : c, (k === 0 ? 0.74 : 1) * (0.94 + r1(seed, 8, j) * 0.14));
  };
  const S = lit && G ? G : K;
  const glow = (k, j) => (r1(seed, 9, j) > 0.5 ? C[3] : shade(C[3], 0.8));
  loft(S, [ring(0, 1.04), ring(neck * 0.42, 1), ring(neck, 0.96), ring(len, 0.04, off[0], off[1])], lit && G ? glow : tone, { stuff: SKIN.ICE, ends: '' });
  // A line of light up two of its edges.
  if (G && !lit && !clear) for (const j of [Math.floor(r1(seed, 10) * 6), Math.floor(r1(seed, 11) * 6)]) {
    const [a, b] = [ring(neck * 0.1, 1.03)[j], ring(neck, 0.985)[j]];
    G.bar(a, b, 0.016 + r * 0.05, 0.016 + r * 0.05, shade(C[3], 0.85), { stuff: SKIN.BARE });
  }
}
/** A spray of crystals out of one root: `n` of them, the tallest `tall`, leaning out by `lean`. */
function spray(K, G, seed, hue, { n = 9, tall = 2, thick = 0.24, lean = 0.55, spread = 0.5, lit = 0.24 } = {}) {
  for (let k = 0; k < n; k++) {
    const q = k / n;
    const a = k * 2.399 + seed;
    const out = Math.sqrt(q) * spread;
    const len = tall * (1 - q * 0.62) * (0.8 + r1(seed, k, 1) * 0.34);
    const t = lean * Math.sqrt(q) * (0.7 + r1(seed, k, 2) * 0.5);
    const at = [Math.cos(a) * out, -0.1, Math.sin(a) * out];
    both(K, G, at, { yaw: Math.atan2(Math.cos(a), Math.sin(a)), pitch: t }, () => crystal(K, len, thick * (0.55 + (1 - q) * 0.6), hue, seed * 31 + k, { G, lit: k > 1 && r1(seed, k, 3) < lit }));
  }
}
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
/** Broken lilac stone heaped round a foot. */
const rootstone = (K, r, n, size, seed) => {
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r1(seed, k, 20); const s = size * (0.6 + r1(seed, k, 21) * 0.8); K.chunk([Math.cos(a) * r, s * 0.25, Math.sin(a) * r], [s, s * 0.7, s * 0.9], (m, j) => LILAC[(j + k) % 4], { n: 9, seed: seed + k, stuff: SKIN.STONE }); }
};

/* ------------------------------------------------------------ what grows everywhere ------------------------------------------------------------ */

/** A cluster, `size` 1 about as tall as a hunter. */
export function buildCluster(seed, hue, size = 1) {
  const [K, G] = trio(seed * 11 + hue);
  rootstone(K, 0.5 * size, 6, 0.3 * size, seed);
  spray(K, G, seed, hue, { n: 10, tall: 1.9 * size, thick: 0.21 * size, spread: 0.46 * size });
  return pieces(K, G);
}
/** A pillar of it, grown from the floor to where the light is: three great ones and a skirt of small. */
export function buildSpire(seed, hue) {
  const [K, G] = trio(seed * 13 + hue);
  rootstone(K, 1.25, 11, 0.5, seed);
  const tall = 5.6 + r1(seed, 1) * 1.2;
  crystal(K, tall, 0.72, hue, seed * 3, { G });
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; both(K, G, [Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58], { yaw: Math.atan2(Math.cos(a), Math.sin(a)), pitch: 0.12 + r1(seed, k, 2) * 0.16 }, () => crystal(K, tall * (0.72 - k * 0.11), 0.46 - k * 0.04, hue, seed * 5 + k, { G, lit: k === 2 })); }
  for (let k = 0; k < 9; k++) { const a = k * 0.72 + seed; both(K, G, [Math.cos(a) * 1.05, -0.1, Math.sin(a) * 1.05], { yaw: Math.atan2(Math.cos(a), Math.sin(a)), pitch: 0.4 + r1(seed, k, 3) * 0.4 }, () => crystal(K, 0.9 + r1(seed, k, 4) * 1.1, 0.17, hue, seed * 7 + k, { G, lit: k % 4 === 1 })); }
  return pieces(K, G);
}
/** Splinters on the floor. */
export function buildSplinters(seed, hue) {
  const [K, G] = trio(seed * 17 + hue);
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + seed; const d = 0.12 + r1(seed, k) * 0.5; both(K, G, [Math.cos(a) * d, 0.03, Math.sin(a) * d], { yaw: a * 2, pitch: 1.35 + r1(seed, k, 2) * 0.3 }, () => crystal(K, 0.2 + r1(seed, k, 3) * 0.4, 0.045 + r1(seed, k, 4) * 0.04, hue, seed + k * 3, { G, lit: k === 2, clear: true })); }
  return pieces(K, G);
}
/** A lamp: a prism hung in a ring of silver on a bent stem, turning what light there is into more. */
export function buildPrismLamp(seed, hue) {
  const [K, G] = trio(seed * 19 + hue);
  K.turn([0, 0, 0], 'y', [[0.42, 0], [0.4, 0.1, SILVER_LO, SKIN.IRON], [0.2, 0.18, SILVER, SKIN.IRON], [0.11, 0.42, SILVER_LO, SKIN.IRON]], { sides: 6 });
  const stem = along((t) => [Math.sin(t * 2.6) * 0.34 * t, 0.3 + t * 2.7, 0], 12);
  limb(K, stem, (t) => 0.07 * (1.3 - t * 0.6), SILVER, { sides: 6, stuff: SKIN.IRON });
  for (const t of [3, 7]) K.orb(stem[t], 0.13, SILVER_LO, { rows: 4, sides: 6, stuff: SKIN.IRON });
  const c = [stem[12][0], stem[12][1] + 0.44, 0];
  const ring = Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * TAU; return [c[0] + Math.cos(a) * 0.5, c[1] + Math.sin(a) * 0.5, 0]; });
  limb(K, ring, 0.05, SILVER, { sides: 5, stuff: SKIN.IRON });
  const C = HUES[hue];
  loft(G, [ngon(6, 0.02, c[1] - 0.42, { x: c[0] }), ngon(6, 0.26, c[1] - 0.06, { x: c[0] }), ngon(6, 0.24, c[1] + 0.1, { x: c[0] }), ngon(6, 0.02, c[1] + 0.42, { x: c[0] })], (k, j) => (j % 2 ? C[3] : shade(C[3], 0.78)), { stuff: SKIN.BARE, ends: '' });
  return pieces(K, G);
}
/** A slab of the lilac rock broken clean in two, the cut of it all light. The Split Hound leaves them so. */
export function buildSplitStone(seed, hue) {
  const [K, G] = trio(seed * 23 + hue);
  const C = HUES[hue];
  const h = 1.7 + r1(seed, 1) * 0.9;
  for (const s of [-1, 1]) both(K, G, [s * 0.2, 0, 0], { roll: -s * (0.16 + r1(seed, 2 + s) * 0.1) }, () => {
    shell(K, 9, 6, (i, j) => { const q = -Math.PI / 2 + (i / 9) * Math.PI; const t = j / 6; const r = (1 - t ** 3 * 0.72) * (0.86 + noise3(i * 0.7, j * 0.8, s + seed, 31) * 0.34); return [s * Math.cos(q) * 0.95 * r, t * h, Math.sin(q) * 0.9 * r]; }, (i, j, n) => mix(LILAC[3], LILAC[2], Math.max(0, Math.min(1, 0.3 + n[1] * 0.5 + (noise3(i * 0.6, j * 0.6, seed, 33) - 0.5) * 1.3))), { side: s, smooth: 0.3, stuff: SKIN.STONE });
    const rim = Array.from({ length: 9 }, (_, k) => { const t = k / 8; const a = t * Math.PI; return [0, Math.sin(a) * h * 0.97 + 0.02, -Math.cos(a) * 0.86 * (1 - Math.sin(a) * 0.12)]; });
    K.face(rim, [-s, 0, 0], C[1], { stuff: SKIN.ICE });
    for (let k = 0; k < 4; k++) { const z = -0.5 + k * 0.33; G.bar([-s * 0.012, 0.1 + r1(seed, k, s + 4) * 0.2, z], [-s * 0.012, h * (0.45 + r1(seed, k, 5) * 0.4), z * 0.6], 0.02, 0.05, C[3], { stuff: SKIN.BARE }); }
  });
  for (let k = 0; k < 5; k++) both(K, G, [(r1(seed, k, 6) - 0.5) * 0.5, 0, -0.6 + k * 0.3], { yaw: k, pitch: 0.3 }, () => crystal(K, 0.35 + r1(seed, k, 7) * 0.5, 0.08, hue, seed + k, { G, lit: k % 2 }));
  return pieces(K, G);
}
/** A geode as tall as a hunter and half as much again, its lid off: rind, bands, and a mouth full of teeth. */
export function buildGeode(seed, hue, r = 1.5) {
  const [K, G] = trio(seed * 29 + hue);
  const C = HUES[hue];
  both(K, G, [0, r * 0.84, 0], { pitch: 0.25 + r1(seed, 1) * 0.25 }, () => {
    const bump = (i, j) => 0.94 + noise3(i * 0.9, j * 0.9, seed, 41) * 0.16;
    // The half that is left, its mouth to +z.
    const cup = (k, side, tones, o) => shell(K, 16, 7, (i, j) => { const a = (i / 16) * TAU; const q = (j / 7) * 1.571; const b = k * (k > 0.95 ? bump(i % 16, j) : 1); return [Math.cos(a) * Math.cos(q) * r * b, Math.sin(a) * Math.cos(q) * r * b, -Math.sin(q) * r * b]; }, tones, { wrap: true, side, ...o });
    cup(1, -1, (i, j) => mix(LILAC[3], LILAC[2], noise3((i % 16) * 0.7, j * 0.8, seed, 43)), { smooth: 0.35, stuff: SKIN.STONE });
    cup(0.78, 1, (i, j) => (j < 1 ? C[2] : j < 3 ? C[1] : C[0]), { smooth: 0.2, stuff: SKIN.ICE });
    // The bands of its rind, seen on the cut.
    const rings = [[1.04, 0.97, LILAC[3]], [0.97, 0.92, PALE[0]], [0.92, 0.87, C[0]], [0.87, 0.82, PALE[2]], [0.82, 0.76, C[1]]];
    for (const [a, b, c] of rings) shell(K, 16, 1, (i, j) => { const q = (i / 16) * TAU; const k = (j ? b : a) * (j || a < 1 ? 1 : bump(i % 16, 0)); return [Math.cos(q) * r * k, Math.sin(q) * r * k, 0.01]; }, () => c, { wrap: true, side: 1, smooth: 0, stuff: SKIN.MARBLE });
    for (let k = 0; k < 30; k++) { const a = k * 2.399; const q = 0.12 + Math.sqrt(k / 30) * -0.02 + (k / 30) * 1.3; const d = [Math.cos(a) * Math.cos(q), Math.sin(a) * Math.cos(q), -Math.sin(q)]; const p = go([0, 0, 0], d, r * 0.8); both(K, G, p, { yaw: Math.atan2(-d[0], -d[2]), pitch: Math.acos(Math.max(-1, Math.min(1, -d[1]))) }, () => crystal(K, r * (0.24 + r1(seed, k, 3) * 0.3), r * 0.07, hue, seed + k * 7, { G, lit: r1(seed, k, 4) < 0.3, clear: true })); }
  });
  rootstone(K, r * 0.8, 7, r * 0.24, seed);
  return pieces(K, G);
}
/** A lens as wide as a door in a ring of silver, on three legs; what comes through it comes out narrower. */
export function buildLens(seed, hue, { h = 2.5 } = {}) {
  const [K, G, W] = trio(seed * 31 + hue);
  const C = HUES[hue];
  const c = [0, h, 0];
  const circle = (r, z = 0, n = 20) => Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * TAU; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z]; });
  limb(K, circle(1.14), (t, q) => 0.1 + Math.cos(q) * 0.02, SILVER, { sides: 7, stuff: SKIN.IRON });
  limb(K, circle(1.34, -0.06), 0.045, SILVER_LO, { sides: 5, stuff: SKIN.IRON });
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; K.rod([c[0] + Math.cos(a) * 1.14, c[1] + Math.sin(a) * 1.14, 0], [c[0] + Math.cos(a) * 1.36, c[1] + Math.sin(a) * 1.36, -0.06], 0.04, SILVER, { sides: 5, stuff: SKIN.IRON }); K.orb([c[0] + Math.cos(a) * 1.4, c[1] + Math.sin(a) * 1.4, -0.06], 0.075, C[1], { rows: 4, sides: 6, stuff: SKIN.ICE }); }
  // The glass: thick in the middle, each ring of it catching a different part of the light.
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const [a, b] = [1.06 * (1 - j / 5), 1.06 * (1 - (j + 1) / 5)]; const z = (r) => s * 0.24 * Math.sqrt(Math.max(0, 1 - (r / 1.1) ** 2)); for (let k = 0; k < 20; k++) { const [p, q] = [(k / 20) * TAU, ((k + 1) / 20) * TAU]; const pt = (r, t) => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, z(r)]; const f = b < 0.01 ? [pt(a, p), pt(a, q), pt(0, 0)] : [pt(a, p), pt(a, q), pt(b, q), pt(b, p)]; const t = (k + j * 2) % 20; const S = t < 4 || (t > 9 && t < 12) ? W : K; S.face(f, [0, 0, s], S === W ? shade(C[3], 0.7 + j * 0.06) : j < 1 ? C[0] : j < 3 ? C[1] : C[2], { stuff: S === W ? SKIN.BARE : SKIN.ICE }); } }
  for (const [x, z] of [[-0.9, 0.5], [0.9, 0.5], [0, -1]]) { limb(K, [[x * 0.5, h - 1.06, z * 0.1], [x * 0.85, h * 0.4, z * 0.7], [x * 1.1, 0, z]], (t) => 0.1 - t * 0.02, SILVER_LO, { sides: 6, stuff: SKIN.IRON }); K.orb([x * 1.1, 0.07, z], 0.13, SILVER, { rows: 4, sides: 7, stuff: SKIN.IRON }); }
  return pieces(K, G, W);
}
/** A tall looking-glass grown out of the floor, and in it, a little late, somebody. */
export function buildMirror(seed, hue) {
  const [K, G, W] = trio(seed * 37 + hue);
  const C = HUES[hue];
  const [w, h] = [0.92, 3.3 + r1(seed, 1) * 0.5];
  const P = [[-w, 0.3], [-w * 1.1, h * 0.72], [-w * 0.5, h], [w * 0.45, h * 1.04], [w * 1.12, h * 0.7], [w, 0.3]];
  K.face(P.map(([x, y]) => [x, y, -0.16]), [0, 0, -1], LILAC[0], { stuff: SKIN.STONE });
  // The glass in leaning bands.
  const n = 9;
  const span = (y) => (y < h * 0.7 ? w * (1 + (y / h) * 0.14) : w * 1.1 - (y - h * 0.7) * 1.9);
  for (let k = 0; k < n; k++) { const [a, b] = [0.3 + ((h * 0.95 - 0.3) * k) / n, 0.3 + ((h * 0.95 - 0.3) * (k + 1)) / n]; const t = (k * 3 + seed) % 7; K.face([[-span(a), a, 0], [span(a), a, 0], [span(b), b, 0], [-span(b), b, 0]], [0, 0, 1], t < 2 ? C[2] : t < 5 ? shade(C[1], 1.05) : C[0], { stuff: SKIN.ICE }); }
  // A figure, paler than the glass: head, shoulders, a long fall of cloak. It has no face.
  const who = [[-0.34, 0.5], [0.34, 0.5], [0.42, 1.55], [0.2, 1.84], [-0.2, 1.84], [-0.42, 1.55]];
  W.face(who.map(([x, y]) => [x, y, 0.012]), [0, 0, 1], shade(C[3], 0.42), { stuff: SKIN.BARE });
  W.face(Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * TAU) * 0.19, 2.06 + Math.sin((k / 8) * TAU) * 0.23, 0.014]), [0, 0, 1], shade(C[3], 0.5), { stuff: SKIN.BARE });
  G.bar([-w * 0.7, h * 0.3, 0.02], [w * 0.2, h * 0.9, 0.02], 0.05, 0.01, shade(C[3], 0.9), { stuff: SKIN.BARE });
  // Its frame is crystal that grew round it.
  const edge = [[-w - 0.1, 0], [-w * 1.1 - 0.12, h * 0.36], [-w * 1.1 - 0.06, h * 0.7], [w * 1.1 + 0.06, h * 0.68], [w * 1.1 + 0.12, h * 0.34], [w + 0.1, 0], [-w * 0.45, h * 0.94], [w * 0.4, h * 0.97]];
  edge.forEach(([x, y], k) => { for (let i = 0; i < 2; i++) both(K, G, [x, y, -0.06 + i * 0.1], { roll: -Math.sign(x) * (0.1 + (k > 5 ? 0.3 : 0.14) * i), pitch: i * 0.16 }, () => crystal(K, 0.9 + r1(seed, k, i) * 0.8, 0.15, hue, seed + k * 5 + i, { G, lit: k % 4 === 1 && i })); });
  rootstone(K, 0.9, 7, 0.28, seed);
  return pieces(K, G, W);
}
/** A cocoon slung between two thin spires on ropes of silk, and something asleep in it with its light on. */
export function buildCocoon(seed, hue) {
  const [K, G, W] = trio(seed * 41 + hue);
  const C = HUES[hue];
  const SILK = [0x9a98a4, 0x8a8896, 0xaeacb6];
  for (const s of [-1, 1]) both(K, G, [s * 1.25, 0, -0.1], { roll: s * 0.1 }, () => crystal(K, 3.6 + r1(seed, s + 1) * 0.6, 0.24, hue, seed * 3 + s, { G }));
  const c = [0, 1.95, 0];
  const at = (i, j) => { const t = j / 12; const r = Math.sin(t * Math.PI) ** 0.7 * 0.62 * (1 + Math.sin(t * 34) * 0.045); const q = (i / 12) * TAU; return [c[0] + Math.cos(q) * r, c[1] - 1.25 + t * 2.5, c[2] + Math.sin(q) * r * 0.92]; };
  shell(K, 12, 12, at, (i, j) => ((i * 5 + j * 3 + seed) % 11 === 0 ? null : pick(SILK, i, j, seed)), { wrap: true, smooth: 0.6, stuff: SKIN.CLOTH });
  shell(W, 12, 12, (i, j) => { const p = at(i, j); return [p[0] * 0.92, p[1], p[2] * 0.92]; }, (i, j) => shade(C[3], 0.55 + Math.sin((j / 12) * Math.PI) * 0.4), { wrap: true, smooth: 0.6, stuff: SKIN.BARE });
  for (let k = 0; k < 14; k++) { const s = k % 2 ? 1 : -1; const t = (k + 1) / 15; const a = at(s > 0 ? 0 : 6, t * 12); const top = [s * (1.25 - t * 0.1), 0.6 + t * 2.9 + r1(seed, k) * 0.5, -0.1]; const mid = lerp3(a, top, 0.5); mid[1] -= 0.14; K.line([a, mid, top], 0.016, SILK[k % 3], { sides: 4 }); }
  for (let k = 0; k < 5; k++) { const y = 0.9 + k * 0.5; K.line(Array.from({ length: 9 }, (_, i) => { const p = at((i / 8) * 12, ((y - 0.7) / 2.5) * 12); return [p[0] * 1.03, p[1] + Math.sin(i) * 0.05, p[2] * 1.03]; }), 0.02, SILK[2], { sides: 4 }); }
  rootstone(K, 1.2, 8, 0.24, seed);
  return pieces(K, G, W);
}
/** Where the Seam Worm came up: a ring of ground pushed back, and the seam bare in it. */
export function buildBurrow(seed, hue) {
  const [K, G] = trio(seed * 43 + hue);
  const C = HUES[hue];
  const at = (i, j) => { const q = (i / 18) * TAU; const t = j / 5; const lump = 0.84 + noise3(Math.cos(q) * 2 + seed, j * 0.7, Math.sin(q) * 2, 51) * 0.4; return [Math.cos(q) * (1.9 - t * 0.95) * lump, Math.sin(t * 2.5) * 0.72 * lump, Math.sin(q) * (1.9 - t * 0.95) * lump]; };
  shell(K, 18, 5, at, (i, j, n) => (j === 4 ? C[0] : mix(LILAC[3], LILAC[2], noise3((i % 18) * 0.8, j * 0.9, seed, 53))), { wrap: true, side: -1, smooth: 0.3, stuff: SKIN.STONE });
  K.face(Array.from({ length: 18 }, (_, k) => [Math.cos((k / 18) * TAU) * 0.96, 0.12, Math.sin((k / 18) * TAU) * 0.96]), UP, 0x14101e, { stuff: SKIN.BARE });
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + seed; G.line(along((t) => [Math.cos(a + t * 1.4) * (1.02 + t * 0.7), Math.sin(Math.min(1, 0.9 - t * 0.9) * 2.5) * 0.74 + 0.02, Math.sin(a + t * 1.4) * (1.02 + t * 0.7)], 6), 0.035, C[3], { sides: 4, stuff: SKIN.BARE }); }
  for (let k = 0; k < 12; k++) { const a = k * 0.55 + seed; both(K, G, [Math.cos(a) * 1.2, 0.5, Math.sin(a) * 1.2], { yaw: Math.atan2(Math.cos(a), Math.sin(a)), pitch: 0.5 + r1(seed, k) * 0.5 }, () => crystal(K, 0.4 + r1(seed, k, 1) * 0.6, 0.1, hue, seed + k, { G, lit: k % 3 === 0 })); }
  return pieces(K, G);
}
/** A vein of the living seam, standing up out of the floor like the back of something. */
export function buildSeamRidge(seed, hue) {
  const [K, G] = trio(seed * 47 + hue);
  for (let k = 0; k < 11; k++) { const t = k / 10; const x = (t - 0.5) * 3.6; const up = Math.sin(t * Math.PI) * 1.5 + 0.3; both(K, G, [x, -0.1, Math.sin(t * 5 + seed) * 0.34], { yaw: (r1(seed, k) - 0.5) * 2, pitch: (r1(seed, k, 1) - 0.5) * 0.5, roll: (0.5 - t) * 0.9 }, () => crystal(K, up * (0.8 + r1(seed, k, 2) * 0.4), 0.22, hue, seed + k * 3, { G, lit: k % 4 === 2 })); }
  for (let k = 0; k < 8; k++) { const x = (k / 7 - 0.5) * 4; K.chunk([x, 0.1, 0.4 * (k % 2 ? 1 : -1)], [0.42, 0.34, 0.36], (m, j) => LILAC[(j + k) % 4], { n: 9, seed: seed + k, stuff: SKIN.STONE }); }
  return pieces(K, G);
}
/** A branched light of crystal and silver, a hundred little flames that do not burn. */
export function buildCandleTree(seed, hue, h = 3) {
  const [K, G] = trio(seed * 53 + hue);
  const C = HUES[hue];
  K.turn([0, 0, 0], 'y', [[0.7, 0], [0.66, 0.1, SILVER_LO, SKIN.IRON], [0.34, 0.2, SILVER, SKIN.IRON], [0.14, 0.5, SILVER_LO, SKIN.IRON], [0.09, h * 0.9, SILVER, SKIN.IRON], [0.02, h, SILVER, SKIN.IRON]], { sides: 8 });
  const cup = (p, s = 1) => { K.turn(p, 'y', [[0.03, -0.05], [0.1 * s, 0.03, SILVER, SKIN.IRON], [0.06 * s, 0.05, SILVER_LO, SKIN.IRON]], { sides: 6 }); K.rod(go(p, UP, 0.04), go(p, UP, 0.26 * s), 0.035 * s, 0xa8a0b0, { sides: 6, stuff: SKIN.PLASTER }); loft(G, [ngon(5, 0.012, p[1] + 0.27 * s, { x: p[0], z: p[2] }), ngon(5, 0.05 * s, p[1] + 0.35 * s, { x: p[0], z: p[2] }), ngon(5, 0.006, p[1] + 0.56 * s, { x: p[0], z: p[2] })], C[3], { stuff: SKIN.BARE, ends: '' }); };
  for (let t = 0; t < 3; t++) { const y = h * (0.42 + t * 0.2); const R = 1.05 - t * 0.28; const n = 8 - t * 2; for (let k = 0; k < n; k++) { const a = ((k + t * 0.5) / n) * TAU; const d = [Math.cos(a), 0, Math.sin(a)]; limb(K, along((u) => [d[0] * R * u, y - Math.sin(u * 2.4) * 0.26 + u * 0.2, d[2] * R * u], 6), (u) => 0.045 - u * 0.016, SILVER, { sides: 5, stuff: SKIN.IRON }); cup([d[0] * R, y + 0.02, d[2] * R]); K.line([[d[0] * R * 0.7, y - 0.16, d[2] * R * 0.7], [d[0] * R * 0.7, y - 0.34, d[2] * R * 0.7]], 0.012, SILVER_LO, { sides: 3 }); loft(K, [ngon(4, 0.008, y - 0.6, { x: d[0] * R * 0.7, z: d[2] * R * 0.7 }), ngon(4, 0.055, y - 0.44, { x: d[0] * R * 0.7, z: d[2] * R * 0.7 }), ngon(4, 0.006, y - 0.33, { x: d[0] * R * 0.7, z: d[2] * R * 0.7 })], C[2], { stuff: SKIN.ICE, ends: '' }); } }
  cup([0, h, 0], 1.3);
  return pieces(K, G);
}
/** One of the great facets that hang over the heart, about its own middle: a double point, every face of it a different hall's colour. */
export function buildFacet(seed, size = 1) {
  const [K, G] = trio(seed * 59);
  const ring = (r, y) => ngon(7, r * size, y * size, { spin: 0.2 });
  loft(K, [ring(0.03, -1.9), ring(0.72, -0.5), ring(0.82, 0.3), ring(0.03, 1.4)], (k, j) => HUES[j % 7][k === 1 ? 1 : 2], { stuff: SKIN.ICE, ends: '' });
  ring(0.84, 0.3).forEach((p, j) => { const q = ring(0.84, 0.3)[(j + 1) % 7]; G.bar(p, q, 0.035, 0.035, HUES[j][3], { stuff: SKIN.BARE }); G.bar(p, [0, 1.42 * size, 0], 0.026, 0.026, shade(HUES[j][3], 0.8), { stuff: SKIN.BARE }); G.bar(ring(0.74, -0.5)[j], p, 0.026, 0.026, shade(HUES[j][3], 0.8), { stuff: SKIN.BARE }); });
  return pieces(K, G);
}
/** The bed of the first head: a half ring of leaning crystal as high as a house, the seven colours in order round it. */
export function buildCradle() {
  const [K, G] = trio(6007);
  for (let k = 0; k < 21; k++) { const t = k / 20; const a = Math.PI + 0.12 + t * (Math.PI - 0.24); const hue = Math.min(6, Math.floor(t * 7)); const mid = 1 - Math.abs(t - 0.5) * 1.5; for (let i = 0; i < 2; i++) { const R = 9.4 + i * 1.5; both(K, G, [Math.cos(a) * R, -0.2, Math.sin(a) * R * 0.62 + 1], { yaw: Math.atan2(Math.cos(a), Math.sin(a)), pitch: (i ? 0.34 : -0.16) + (r1(k, i) - 0.5) * 0.1 }, () => crystal(K, (3 + mid * 4.6) * (i ? 0.72 : 1) * (0.86 + r1(k, i, 2) * 0.28), 0.62 - i * 0.14, hue, 70 + k * 3 + i, { G, lit: (k * 2 + i) % 7 === 3 })); } }
  for (let k = 0; k < 26; k++) { const a = Math.PI + (k / 25) * Math.PI; const s = 0.6 + r1(k, 5) * 0.6; K.chunk([Math.cos(a) * 9.8, s * 0.3, Math.sin(a) * 6.2 + 1], [s, s * 0.8, s], (m, j) => LILAC[(j + k) % 4], { n: 9, seed: k, stuff: SKIN.STONE }); }
  return pieces(K, G);
}
/** The posts and the lintel of a ward: two spires that lean together over the way, silver bound where they cross. */
export function buildPrismGate(hue) {
  const [K, G] = trio(613 + hue);
  for (const s of [-1, 1]) {
    both(K, G, [s * 5.1, 0, 0], { roll: s * 0.24 }, () => { crystal(K, 7, 0.62, hue, 20 + s, { G }); K.turn([0, 0, 0], 'y', [[0.95, 0], [0.9, 0.4, SILVER_LO, SKIN.IRON], [0.74, 0.6, SILVER, SKIN.IRON]], { sides: 6 }); for (const y of [2.1, 4.1]) K.turn([0, y, 0], 'y', [[0.7, 0], [0.76, 0.08, SILVER, SKIN.IRON], [0.7, 0.2, SILVER_LO, SKIN.IRON]], { sides: 6 }); });
    for (let k = 0; k < 6; k++) both(K, G, [s * (5.1 + (k % 3) * 0.4), 0, (k - 2.5) * 0.42], { roll: -s * (0.3 + k * 0.07), pitch: (k - 2.5) * 0.2 }, () => crystal(K, 1.2 + r1(k, s + 2) * 1.5, 0.2, hue, k * 7 + s, { G, lit: k === 2 }));
  }
  both(K, G, [0, 6.3, 0], 0, () => { crystal(K, 1.5, 0.34, hue, 3, { G, lit: 1 }); crystal(K, 1.2, 0.36, 7, 5, { G }); });
  limb(K, along((t) => [(t - 0.5) * 7.2, 5.75 + Math.sin(t * Math.PI) * 0.7, 0], 10), 0.13, SILVER, { sides: 6, stuff: SKIN.IRON });
  return pieces(K, G);
}
