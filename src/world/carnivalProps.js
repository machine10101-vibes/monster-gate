import * as THREE from 'three';
import { along, blobby, hash3, limb, mix, pick, polar, shade, shell, SKIN, TAU, UP } from './formKit.js';
import { lash, loft, ngon, pieces, pole, rect, trio } from './dwarfKit.js';
import { barrel, crate, pennant, ropeCoil, sack, sag, wheel } from './furnish.js';
import { go, lerp3, sub } from './cutKit.js';
import { NOISE_GLSL } from './denCraft.js';
import { LETTERS as FONT } from './glyphs.js';

/**
 * What stands in the Midnight Carnival and round its gate: striped canvas, gilt that has been gilded over, bulbs of which a
 * third are out, and things that go round by themselves. Metres, y up, each facing +z about its own foot. Where they stand,
 * and what moves them, is in carnival.js.
 */

const RED = [0x8a2430, 0x7c1e2a, 0x983038];
const CREAM = [0xb4a07c, 0xa89470, 0xbeaa86];
const PLUM = [0x3e2850, 0x352144, 0x4a305e];
const TEAL = [0x1e6468, 0x185658, 0x287276];
const NAVY = 0x1a2244;
const GILT = 0xa4742c;
const GILT_HI = 0xc89640;
const GILT_LO = 0x6a4818;
const BRASS = 0x96743a;
const IRON = 0x44424c;
const IRON_HI = 0x686672;
const WOOD = [0x64462e, 0x583c26, 0x705034];
const PALE = [0x9a7c56, 0x8c6e4a, 0xa68860];
const ROPE = 0x94784e;
const WHITE = 0xc0b8a8;
const INK = 0x1c1622;
const VELVET = [0x7a1424, 0x6a101e, 0x8a1c2c];
const BULB = 0xffc45c;
const BULB_HI = 0xffe6a8;
const DEAD = 0x3a3438;
const MOON = 0xb8d8ff;
const PINK = 0xff5aa0;
const MINT = 0x4ae0cc;

const r1 = (seed, a, b = 0) => hash3(a, b, seed, 1201);
const wood = (k, seed = 1, dim = 1) => shade(WOOD[Math.floor(hash3(k, seed, 7, 1202) * 3)], dim * (0.9 + hash3(k, seed, 8, 1202) * 0.2));
/** The same frame for what is solid and what glows. */
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
/** Canvas in stripes: which of its two colours stripe `i` has. */
const striped = (a, b) => (i, k = 0) => ((i % 2 + 2) % 2 ? pick(a, i, k, 3) : pick(b, i, k, 5));
const redCream = striped(RED, CREAM);
const plumCream = striped(PLUM, CREAM);
const tealCream = striped(TEAL, CREAM);
const COATS = [redCream, plumCream, tealCream];

/** One bulb in its socket at p, its glass toward `d`; one in three is out. */
function bulb(K, G, p, k, { r = 0.07, d = UP, seed = 1, color = BULB, all = false } = {}) {
  const lit = all || r1(seed, k, 1) > 0.33;
  const c = go(p, d, r * 0.9);
  if (lit) G.orb(c, r, r1(seed, k, 2) > 0.6 ? BULB_HI : color, { rows: 3, sides: 5 });
  else K.orb(c, r, DEAD, { rows: 3, sides: 5, stuff: SKIN.ICE });
}
/** Bulbs along a line of points. */
const bulbs = (K, G, pts, o = {}) => pts.forEach((p, k) => bulb(K, G, p, k, o));
/** Raised letters with their middle at (x, y) on a board facing +z at z. Each `px` a dot. */
function sign(K, text, x, y, z, px, c, { deep = 0.03, stuff = SKIN.WOOD } = {}) {
  let w = -1;
  for (const ch of text) w += FONT[ch] ? FONT[ch][0].length + 1 : 3;
  K.letters(text, FONT, [x - (w * px) / 2, y - px * 3.5, z], [1, 0, 0], [0, 1, 0], px, c, { deep, stuff });
}
/** A scroll of gilt: a curl that runs in on itself, lying in the plane z, `s` its size and `turn` which way it goes. */
function scroll(K, x, y, z, s, { turn = 1, from = 0, c = GILT_HI, r = 0.1, rolls = 1.4 } = {}) {
  limb(K, along((t) => { const a = from + turn * t * rolls * TAU; const q = s * (1 - t * 0.84); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + t * s * 0.1]; }, 13), (t) => s * r * (1.1 - t * 0.5), c, { sides: 5, up: [0, 0, 1], stuff: SKIN.BRASS, smooth: 0.9, capA: c, capB: c });
}
/** A pole wound about with two colours, from y0 to y1. */
function barber(K, x, z, y0, y1, r, a = RED[0], b = CREAM[0], { turns = (y1 - y0) / 1.1, sides = 12, stuff = SKIN.WOOD } = {}) {
  const n = Math.max(4, Math.round((y1 - y0) * 3.4));
  shell(K, sides, n, (i, j) => { const q = ((i % sides) / sides) * TAU + (j / n) * turns * TAU; return [x + Math.cos(q) * r, y0 + (j / n) * (y1 - y0), z + Math.sin(q) * r]; }, (i) => ((i % sides) < sides / 2 ? a : b), { wrap: true, stuff, smooth: 0.9 });
}
/** A roof of striped canvas on a ring of `n` sides, from eaves `r` at y0 to a point at y1, sagging, a scalloped hem below it. */
function canopy(K, { n = 12, r = 2, rz = r, y0 = 2.4, y1 = 3.6, coat = redCream, hem = 0.34, dip = 0.16, top = 0.05, at = [0, 0, 0], spin = 0, trim = GILT } = {}) {
  const rows = 5;
  const P = (i, j) => { const a = ((i + spin) / n) * TAU; const t = j / rows; const s = 1 - t * (1 - top); const y = y0 + (y1 - y0) * (t * 0.5 + t * t * 0.5) - Math.sin(t * Math.PI) * dip * (i % 2 ? 1 : 0.4); return [at[0] + Math.cos(a) * r * s, at[1] + y, at[2] + Math.sin(a) * rz * s]; };
  shell(K, n, rows, P, (i, j) => coat(i % n, j >> 1), { wrap: true, stuff: SKIN.CLOTH, smooth: 0.35 });
  for (let i = 0; i < n; i++) {
    const [a, b] = [P(i, 0), P(i + 1, 0)];
    const out = [Math.cos(((i + 0.5 + spin) / n) * TAU), 0, Math.sin(((i + 0.5 + spin) / n) * TAU)];
    const c = coat(i + 1);
    const pts = along((t) => go(go(lerp3(a, b, t), UP, -hem * (0.5 + 0.5 * Math.sin(t * Math.PI))), out, 0.05), 4);
    K.cloth(4, 1, (u, v) => (v ? pts[u] : go(lerp3(a, b, u / 4), out, 0.03)), c, { out, thin: 0.012 });
    K.bar(go(a, out, 0.04), go(b, out, 0.04), 0.05, 0.06, trim, { stuff: SKIN.BRASS });
  }
  return P;
}
/** A horse's pole, standing person and the rest are made of these: a ball on a stalk. */
const finial = (K, p, s = 1, c = GILT_HI) => { K.turn(p, 'y', [[0.05 * s, 0], [0.11 * s, 0.04 * s, c, SKIN.BRASS], [0.05 * s, 0.1 * s, c, SKIN.BRASS], [0.13 * s, 0.24 * s, c, SKIN.BRASS], [0.1 * s, 0.36 * s, c, SKIN.BRASS], [0.03 * s, 0.44 * s, c, SKIN.BRASS], [0, 0.66 * s, c, SKIN.BRASS]], { sides: 8 }); };
/** Balloons on strings from (x, y, z), leaning together. */
function balloons(K, p, n, seed, h = 1.9) {
  const tones = [0x9c2c44, 0x2c7c86, 0xa87428, 0x6c3c88, 0xa8486c, 0x3c5ca0];
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + seed;
    const q = 0.12 + 0.14 * Math.sqrt(k) * 1.6;
    const c = go(p, [Math.cos(a) * q, h + 0.5 - q * 0.7 + r1(seed, k, 4) * 0.34, Math.sin(a) * q], 1);
    const s = 0.19 + r1(seed, k, 5) * 0.05;
    K.turn(go(c, UP, -s * 1.2), 'y', [[0, 0], [s * 0.5, s * 0.3, tones[(k + seed) % 6], SKIN.ICE], [s * 0.95, s * 0.95, tones[(k + seed) % 6], SKIN.ICE], [s, s * 1.4, tones[(k + seed) % 6], SKIN.ICE], [s * 0.72, s * 2.05, tones[(k + seed) % 6], SKIN.ICE], [0, s * 2.35, tones[(k + seed) % 6], SKIN.ICE]], { sides: 8 });
    K.line([p, lerp3(p, go(c, UP, -s * 1.2), 0.6), go(c, UP, -s * 1.2)], 0.006, WHITE, { sides: 3 });
  }
}
/** A painted star standing out of a board, `r` across. */
const starOn = (K, x, y, z, r, c, stuff = SKIN.BRASS) => { for (let k = 0; k < 5; k++) { const [a, b, d] = [(k / 5) * TAU + Math.PI / 2, ((k + 0.5) / 5) * TAU + Math.PI / 2, ((k - 0.5) / 5) * TAU + Math.PI / 2]; const P = (q, s, o = 0) => [x + Math.cos(q) * s, y + Math.sin(q) * s, z + o]; K.face([P(a, r), P(b, r * 0.42), P(a, 0, r * 0.2)], [Math.cos(a + 0.6), Math.sin(a + 0.6), 1.4], c, { stuff }); K.face([P(d, r * 0.42), P(a, r), P(a, 0, r * 0.2)], [Math.cos(a - 0.6), Math.sin(a - 0.6), 1.4], shade(c, 0.84), { stuff }); } };

/* ------------------------------------------------------------------ light ------------------------------------------------------------------ */

/** A lamp standard: a pole wound red and cream, three globes on gilt arms, one of them out. */
export function buildFairLamp(seed = 1, { h = 3 } = {}) {
  const [K, G] = trio(seed * 11 + 3);
  K.turn([0, 0, 0], 'y', [[0.34, 0], [0.34, 0.1, GILT_LO, SKIN.IRON], [0.22, 0.18, GILT, SKIN.BRASS], [0.24, 0.34, PLUM[0], SKIN.WOOD], [0.12, 0.46, GILT, SKIN.BRASS], [0.08, 0.5, GILT, SKIN.BRASS]], { sides: 10 });
  barber(K, 0, 0, 0.48, h - 0.5, 0.075, [RED[0], PLUM[0], TEAL[0]][seed % 3], CREAM[seed % 3]);
  K.turn([0, h - 0.5, 0], 'y', [[0.08, 0], [0.15, 0.05, GILT_HI, SKIN.BRASS], [0.07, 0.12, GILT_HI, SKIN.BRASS], [0.06, 0.4, GILT, SKIN.BRASS], [0.1, 0.46, GILT_HI, SKIN.BRASS]], { sides: 9 });
  const dead = seed % 3;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const top = k === 0 ? [0, h, 0] : go([0, h - 0.34, 0], d, 0.46);
    if (k) limb(K, along((t) => go(go([0, h - 0.4, 0], d, t * 0.46), UP, -Math.sin(t * Math.PI) * 0.14), 7), 0.025, GILT, { sides: 5, stuff: SKIN.BRASS });
    K.turn(top, 'y', [[0.03, -0.06], [0.1, 0, GILT_HI, SKIN.BRASS], [0.07, 0.05, GILT, SKIN.BRASS]], { sides: 8 });
    const s = k ? 0.15 : 0.19;
    (k === dead ? K : G).orb(go(top, UP, s + 0.02), s, k === dead ? DEAD : k ? BULB : BULB_HI, { rows: 5, sides: 9, ...(k === dead && { stuff: SKIN.ICE }) });
  }
  if (seed % 2) { K.in([0, h * 0.62, 0.09], 0, () => pennant(K, { len: 0.7, h: 0.34, color: RED[1], trim: GILT, seed })); }
  return pieces(K, G);
}

/** A festoon from (-len/2, y) to (len/2, y), bulbs and flags by turns. It hangs over heads. */
export function buildFestoon(len = 14, y = 6, drop = 1.5, seed = 1) {
  const [K, G] = trio(seed * 13 + 5);
  const n = Math.round(len / 0.62);
  const P = sag([-len / 2, y, 0], [len / 2, y, 0], drop, n);
  K.line(P, 0.022, INK, { sides: 4 });
  for (let k = 1; k < n; k++) {
    if (k % 2) { K.rod(P[k], go(P[k], UP, -0.1), 0.03, GILT, { sides: 5, stuff: SKIN.BRASS }); bulb(K, G, go(P[k], UP, -0.1), k, { r: 0.085, d: [0, -1, 0], seed, color: [BULB, BULB, PINK, MINT][Math.floor(r1(seed, k, 9) * 4)] }); } else { const c = [RED[0], CREAM[0], TEAL[0], GILT][(k / 2) % 4]; K.face([go(P[k], [0.16, 0, 0], 1), go(P[k], [-0.16, 0, 0], 1), go(P[k], UP, -0.4)], [0, 0, 1], c, { stuff: SKIN.CLOTH }); K.face([go(P[k], [-0.16, 0, 0], 1), go(P[k], [0.16, 0, 0], 1), go(P[k], UP, -0.4)], [0, 0, -1], shade(c, 0.8), { stuff: SKIN.CLOTH }); }
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the Midway ------------------------------------------------------------------ */

const STALLS = ['HOOPLA', 'TIN DUCKS', 'SWEETS'];
/** A stall 4.8 by 3.8, open on both long sides: `kind` 0 rings over bottles, 1 a shelf of tin ducks, 2 toffee and spun sugar. */
export function buildStall(kind = 0, seed = 1) {
  const [K, G] = trio(seed * 17 + kind * 5 + 1);
  const coat = COATS[kind];
  const [W, D] = [2.25, 1.7];
  // The counter: panels of painted board between gilt posts.
  for (let s = 0; s < 4; s++) both(K, G, [0, 0, 0], [0, Math.PI / 2, Math.PI, -Math.PI / 2][s], () => {
    const [w, d] = s % 2 ? [D, W] : [W, D];
    const n = s % 2 ? 5 : 7;
    for (let k = 0; k < n; k++) K.box(-w + (k * 2 * w) / n + 0.02, 0.06, d - 0.08, -w + ((k + 1) * 2 * w) / n - 0.02, 0.98, d, coat(k, s), { stuff: SKIN.WOOD });
    K.box(-w - 0.08, 0.98, d - 0.3, w + 0.08, 1.06, d + 0.14, wood(s, seed, 1.15), { stuff: SKIN.WOOD });
    K.box(-w, 0, d - 0.1, w, 0.08, d + 0.03, GILT_LO, { stuff: SKIN.BRASS });
    for (let k = 0; k < (s % 2 ? 3 : 4); k++) starOn(K, -w + ((k + 0.5) * 2 * w) / (s % 2 ? 3 : 4), 0.54, d + 0.004, 0.17, GILT_HI);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { barber(K, sx * W, sz * D, 0, 2.5, 0.07, RED[1], GILT); finial(K, [sx * (W + 0.1), 2.66, sz * (D + 0.1)], 0.6); }
  const P = canopy(K, { n: 16, r: W * 1.32, rz: D * 1.42, y0: 2.5, y1: 3.7, coat, spin: 0.5, hem: 0.36 });
  bulbs(K, G, along((t) => go(P(Math.round(t * 16), 0), UP, 0.05), 15), { r: 0.065, seed });
  finial(K, [0, 3.66, 0], 1.1);
  K.in([0, 4.2, 0], seed, () => pennant(K, { len: 0.9, h: 0.4, color: RED[0], trim: GILT, seed }));
  // The name over each side.
  for (const s of [0, Math.PI]) both(K, G, [0, 0, 0], s, () => {
    K.box(-1.35, 2.52, D * 1.42 - 0.02, 1.35, 3.0, D * 1.42 + 0.06, NAVY, { stuff: SKIN.WOOD });
    for (const y of [2.5, 3.0]) K.box(-1.42, y - 0.03, D * 1.42 - 0.03, 1.42, y + 0.03, D * 1.42 + 0.09, GILT_HI, { stuff: SKIN.BRASS });
    sign(G, STALLS[kind], 0, 2.76, D * 1.42 + 0.06, STALLS[kind].length > 7 ? 0.042 : 0.05, BULB, { deep: 0.02, stuff: SKIN.BARE });
  });
  if (kind === 0) {
    // Bottles on a stepped stand, rings about the necks of a few, and a prize nobody has won.
    for (let t = 0; t < 3; t++) K.box(-1.2 + t * 0.3, 0, -0.9 + t * 0.26, 1.2 - t * 0.3, 1.04 + t * 0.2, 0.9 - t * 0.26, t % 2 ? RED[0] : CREAM[1], { stuff: SKIN.CLOTH });
    for (let k = 0; k < 14; k++) { const t = k < 8 ? 0 : 1; const a = (k / (t ? 6 : 8)) * TAU; const p = [Math.cos(a) * (t ? 0.66 : 1.02), 1.04 + t * 0.2, Math.sin(a) * (t ? 0.44 : 0.76)]; const c = [0x2c5c40, 0x5a3a1c, 0x2c4c6c][k % 3]; K.turn(p, 'y', [[0.07, 0], [0.07, 0.22, c, SKIN.ICE], [0.025, 0.32, c, SKIN.ICE], [0.03, 0.42, c, SKIN.ICE], [0, 0.43, c, SKIN.ICE]], { sides: 7 }); if (k % 4 === 1) K.turn(go(p, UP, 0.24), 'y', [[0.09, -0.012], [0.115, 0, GILT_HI, SKIN.BRASS], [0.09, 0.012, GILT_HI, SKIN.BRASS]], { sides: 10 }); }
    blobby(K, [0, 1.78, 0], [0.26, 0.28, 0.24], 0x7a4a6c, { stuff: SKIN.CLOTH }); blobby(K, [0, 2.14, 0.03], [0.2, 0.19, 0.19], 0x7a4a6c, { stuff: SKIN.CLOTH }); for (const s of [-1, 1]) { blobby(K, [s * 0.15, 2.3, 0], 0.08, 0x7a4a6c, { stuff: SKIN.CLOTH, rows: 4, sides: 6 }); blobby(K, [s * 0.07, 2.17, 0.2], 0.03, INK, { rows: 3, sides: 5, stuff: SKIN.ICE }); }
  } else if (kind === 1) {
    // Three waves of tin, and ducks going along them.
    for (let t = 0; t < 3; t++) { const z = 0.5 - t * 0.55; const y = 0.9 + t * 0.34; for (let k = 0; k < 9; k++) { const x = -1.8 + k * 0.45; K.face([[x - 0.23, 0.4, z], [x + 0.23, 0.4, z], [x + 0.23, y, z], [x, y + 0.16, z], [x - 0.23, y, z]], [0, 0, 1], TEAL[(k + t) % 3], { stuff: SKIN.IRON }); } for (let k = 0; k < 4; k++) { const x = -1.5 + k * 0.95 + t * 0.2; if ((k + t) % 5 === 3) continue; const c = [0xa8862c, WHITE, 0x9c3c34][(k + t) % 3]; K.in([x, y + 0.2, z - 0.06], 0, () => { shell(K, 9, 2, (i, j) => { const a = ((i % 9) / 9) * TAU; return [Math.cos(a) * 0.2 * [1, 1, 0][j] + 0, Math.sin(a) * 0.12 * [1, 1, 0][j], [0, 0.05, 0.07][j]]; }, () => c, { wrap: true, side: -1, stuff: SKIN.IRON }); blobby(K, [0.15, 0.17, 0.03], [0.09, 0.08, 0.04], c, { rows: 4, sides: 7, stuff: SKIN.IRON }); K.face([[0.22, 0.19, 0.04], [0.33, 0.15, 0.04], [0.22, 0.13, 0.04]], [0, 0, 1], GILT_HI, { stuff: SKIN.BRASS }); }); } }
    for (const x of [-1, 0.2, 1.2]) { K.bar([x, 1.12, D + 0.05], [x + 0.1, 1.2, D - 0.75], 0.05, 0.07, wood(3, seed), { stuff: SKIN.WOOD }); K.rod([x + 0.06, 1.17, D - 0.4], [x + 0.14, 1.23, D - 1.05], 0.02, IRON_HI, { sides: 6, stuff: SKIN.IRON }); }
  } else {
    // A copper pan of spun sugar lit from in it, toffee apples in rows, jars.
    K.turn([-0.9, 1.0, 0], 'y', [[0.2, 0], [0.62, 0.3, 0x8e5230, SKIN.BRASS], [0.66, 0.34, 0xb47444, SKIN.BRASS], [0.56, 0.32, 0x8e5230, SKIN.BRASS], [0.2, 0.14, 0x6a3a20, SKIN.BRASS]], { sides: 14, inside: true });
    for (let k = 0; k < 5; k++) blobby(k < 2 ? G : K, [-0.9 + Math.cos(k * 1.4) * 0.22, 1.44 + (k % 2) * 0.1, Math.sin(k * 1.4) * 0.22], [0.26, 0.19, 0.26], k < 2 ? 0xd05a90 : 0xa85a80, { rows: 4, sides: 8, bump: (d) => 0.9 + hash3(d[0] * 9, d[1] * 9, k, 3) * 0.24, ...(k > 1 && { stuff: SKIN.CLOTH }) });
    K.box(0.1, 1.0, -0.9, 1.9, 1.34, 0.9, wood(2, seed, 1.1), { stuff: SKIN.WOOD });
    for (let k = 0; k < 12; k++) { const p = [0.34 + (k % 4) * 0.44, 1.34, -0.55 + Math.floor(k / 4) * 0.55]; if (k === 6) continue; K.orb(go(p, UP, 0.13), 0.13, k % 5 ? 0x8e1820 : 0x3c6c28, { rows: 5, sides: 9, stuff: SKIN.ICE }); K.rod(go(p, UP, 0.2), go(p, UP, 0.5), 0.014, PALE[0], { sides: 4, stuff: SKIN.WOOD }); }
    [0x9c6a2c, 0x3a7c5c].forEach((c, k) => K.turn([-1.8, 1.06, 1.0 - k * 0.5], 'y', [[0.13, 0], [0.14, 0.3, c, SKIN.ICE], [0.09, 0.36, WHITE, SKIN.ICE], [0.11, 0.38, GILT, SKIN.BRASS], [0, 0.46, GILT, SKIN.BRASS]], { sides: 9 }));
  }
  if (kind !== 1) balloons(K, [W - 0.1, 1.06, D - 0.1], 7, seed, 1.5);
  return pieces(K, G);
}

/** The box at the way in: ADMIT ONE, its shutter up and nobody behind it. */
export function buildTicketBooth(seed = 1) {
  const [K, G] = trio(seed * 19 + 2);
  const n = 8;
  const at = (k, r, y) => { const a = ((k + 0.5) / n) * TAU + Math.PI / 2 - TAU / n; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let k = 0; k < n; k++) {
    const [a, b] = [at(k - 1, 1.05, 0), at(k, 1.05, 0)];
    const out = go(lerp3(a, b, 0.5), [0, 0, 0], 0);
    const win = k === 1;
    const u = sub(b, a);
    for (let s = 0; s < 3; s++) { const [p, q] = [go(a, u, s / 3 + 0.01), go(a, u, (s + 1) / 3 - 0.01)]; K.face([p, q, go(q, UP, win ? 1.05 : 2.3), go(p, UP, win ? 1.05 : 2.3)], out, redCream(k * 3 + s), { stuff: SKIN.WOOD }); if (win) K.face([go(p, UP, 1.95), go(q, UP, 1.95), go(q, UP, 2.3), go(p, UP, 2.3)], out, redCream(s), { stuff: SKIN.WOOD }); }
    K.rod(at(k, 1.08, 0), at(k, 1.08, 2.36), 0.055, GILT, { sides: 7, stuff: SKIN.BRASS });
    if (win) { G.face([go(a, UP, 1.05), go(b, UP, 1.05), go(b, UP, 1.95), go(a, UP, 1.95)].map((p) => [p[0] * 0.8, p[1], p[2] * 0.8]), out, 0xc88434); K.in(go(lerp3(a, b, 0.5), UP, 1.05), Math.atan2(out[0], out[2]), () => { K.box(-0.46, -0.04, -0.1, 0.46, 0.04, 0.24, wood(1, seed, 1.2), { stuff: SKIN.WOOD }); for (const x of [-0.24, 0, 0.24]) K.rod([x, 0.04, 0], [x, 0.9, 0], 0.014, BRASS, { sides: 5, stuff: SKIN.BRASS }); K.turn([0.28, 0.04, 0.12], 'y', [[0.07, 0], [0.07, 0.07, PALE[0], SKIN.PLASTER], [0, 0.07, PALE[0], SKIN.PLASTER]], { sides: 9 }); }); }
  }
  const P = canopy(K, { n: 16, r: 1.46, y0: 2.36, y1: 3.9, spin: 0.5, hem: 0.3 });
  bulbs(K, G, along((t) => go(P(Math.round(t * 16), 0), UP, 0.05), 15), { r: 0.06, seed });
  finial(K, [0, 3.86, 0], 1.2);
  both(K, G, [0, 2.62, 1.44], { pitch: -0.1 }, () => { K.box(-1.15, -0.28, -0.05, 1.15, 0.34, 0.04, NAVY, { stuff: SKIN.WOOD }); for (const y of [-0.3, 0.36]) K.box(-1.2, y - 0.03, -0.06, 1.2, y + 0.03, 0.07, GILT_HI, { stuff: SKIN.BRASS }); sign(G, 'ADMIT ONE', 0, 0.03, 0.04, 0.038, BULB, { deep: 0.02, stuff: SKIN.BARE }); });
  return pieces(K, G);
}

/** A round tent `r` across its middle, its door hooked back on the dark. */
export function buildSideTent(seed = 1, { r = 1.9, h = 3.6 } = {}) {
  const [K, G] = trio(seed * 23 + 4);
  const coat = COATS[seed % 3];
  const n = 16;
  const wall = (i, j) => { const a = ((i + 0.5) / n) * TAU + Math.PI / 2; const q = r * (1 + (i % 2 ? 0.02 : -0.03) + (j ? 0 : 0.06)); return [Math.cos(a) * q, j * 1.7, Math.sin(a) * q]; };
  shell(K, n, 1, wall, (i) => ((i % n) === n - 1 ? null : coat(i % n)), { wrap: true, stuff: SKIN.CLOTH, smooth: 0.3 });
  K.face([[-0.5, 0, r * 0.7], [0.5, 0, r * 0.7], [0.5, 1.8, r * 0.7], [-0.5, 1.8, r * 0.7]], [0, 0, 1], INK, { stuff: SKIN.CLOTH });
  for (const s of [-1, 1]) { K.cloth(3, 4, (i, j) => [s * (0.3 + (i / 3) * 0.28 + (j > 1 ? (4 - j) * 0.02 : 0)), 1.72 - j * 0.42, r + 0.06 + Math.sin(i * 2) * 0.05], coat(1), { out: [0, 0, 1] }); }
  const P = canopy(K, { n, r: r * 1.12, y0: 1.72, y1: h, coat, spin: 0.5, hem: 0.28, dip: 0.24 });
  bulbs(K, G, along((t) => go(P(Math.round(t * 16), 0), UP, 0.04), 15), { r: 0.055, seed });
  finial(K, [0, h - 0.05, 0], 0.9);
  K.in([0, h + 0.55, 0], seed * 1.3, () => pennant(K, { len: 1, h: 0.42, color: GILT_LO, trim: RED[0], seed }));
  for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * TAU + Math.PI / 2 + Math.PI / 6; const [p, q] = [[Math.cos(a) * r * 1.12, 1.7, Math.sin(a) * r * 1.12], [Math.cos(a) * r * 1.42, 0, Math.sin(a) * r * 1.42]]; K.line([p, q], 0.016, ROPE, { sides: 4 }); K.rod(go(q, UP, -0.05), go(q, UP, 0.16), 0.035, wood(k, seed), { sides: 5, stuff: SKIN.WOOD }); }
  return pieces(K, G);
}

const BILLS = [['BOLO', 'STRONGEST', 'MAN ALIVE'], ['THE FLYING', 'FARROWS', 'NO NET'], ['MADAME', 'NINEPENCE', 'SEES ALL'], ['DAPPLEGRIN', 'RIDE HIM', 'IF YOU CAN'], ['ONE NIGHT', 'ONLY', 'NO MORNING'], ['ADMIT ONE', 'FOR EVER', '']];
/** A playbill pasted on a wall: `k` whose. Its back is at z 0. */
export function buildPlaybill(k = 0) {
  const [K, G] = trio(k * 29 + 6);
  const [W, H] = [0.72, 2.1];
  const paper = mix(CREAM[k % 3], 0x8a6a3a, 0.25);
  const curl = (i, j) => [(i / 6 - 0.5) * W * 2, 0.9 + (j / 6) * H, 0.02 + (j === 0 || j === 6 ? 0.05 * r1(k, i, j) : 0) + (i === 0 || i === 6 ? 0.03 : 0)];
  shell(K, 6, 6, curl, (i, j) => (i === 0 || i === 5 || j === 0 || j === 5 ? RED[k % 3] : paper), { side: -1, stuff: SKIN.PLASTER, smooth: 0 });
  const [a, b, c] = BILLS[k];
  const px = (t, max) => Math.min(max, (W * 1.5) / (t.length * 6));
  sign(K, a, 0, 2.5, 0.03, px(a, 0.036), INK, { deep: 0.006, stuff: SKIN.PLASTER });
  sign(K, b, 0, 1.52, 0.03, px(b, 0.032), RED[0], { deep: 0.006, stuff: SKIN.PLASTER });
  if (c) sign(K, c, 0, 1.3, 0.03, px(c, 0.022), INK, { deep: 0.006, stuff: SKIN.PLASTER });
  // The picture: what they are famous for.
  const z = 0.035;
  const P = (x, y) => [x, 2.02 + y, z];
  const flat = (pts, col) => K.face(pts.map(([x, y]) => P(x, y)), [0, 0, 1], col, { stuff: SKIN.PLASTER });
  const round = (x, y, r, col, n = 12) => flat(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]), col);
  round(0, 0, 0.33, [GILT, TEAL[1], PLUM[0], RED[1], NAVY, TEAL[0]][k], 18);
  if (k === 0) { flat([[-0.42, 0.1], [0.42, 0.1], [0.42, 0.14], [-0.42, 0.14]], INK); for (const s of [-1, 1]) round(s * 0.42, 0.12, 0.13, INK); flat([[-0.1, -0.3], [0.1, -0.3], [0.16, 0.02], [-0.16, 0.02]], RED[0]); round(0, 0.05, 0.08, 0xa87c5c); } else if (k === 1) { for (const s of [-1, 1]) { flat([[s * 0.24, 0.3], [s * 0.26, 0.3], [s * 0.1, -0.1], [s * 0.08, -0.1]], WHITE); round(s * 0.1, -0.13, 0.07, s > 0 ? RED[0] : CREAM[0]); flat([[s * 0.06, -0.3], [s * 0.15, -0.3], [s * 0.13, -0.14], [s * 0.08, -0.14]], s > 0 ? RED[0] : CREAM[0]); } } else if (k === 2) { flat([[-0.26, 0], [0, 0.15], [0.26, 0], [0, -0.15]], WHITE); round(0, 0, 0.11, TEAL[0]); round(0, 0, 0.05, INK); } else if (k === 3) { flat([[-0.2, -0.2], [0.05, -0.24], [0.16, 0.02], [0.06, 0.26], [-0.06, 0.2], [-0.04, 0.02]], WHITE); flat([[0.06, 0.26], [0.26, 0.1], [0.24, 0.02], [0.1, 0.06]], WHITE); round(0.11, 0.16, 0.02, INK, 6); } else if (k === 4) { round(0.06, 0.06, 0.17, WHITE); round(0.13, 0.1, 0.15, NAVY); } else for (let i = 0; i < 3; i++) flat([[-0.24 + i * 0.05, -0.14 + i * 0.1], [0.14 + i * 0.05, -0.2 + i * 0.1], [0.18 + i * 0.05, -0.04 + i * 0.1], [-0.2 + i * 0.05, 0.02 + i * 0.1]], i % 2 ? RED[0] : CREAM[0]);
  for (const s of [-1, 1]) for (const y of [0.98, 2.92]) K.rod([s * (W - 0.05), y, 0], [s * (W - 0.05), y, 0.06], 0.02, IRON_HI, { sides: 5, stuff: SKIN.IRON });
  return pieces(K, G);
}

/** Tubs, drums and balls from between the acts. */
export function buildActGoods(seed = 1) {
  const [K, G] = trio(seed * 31 + 7);
  const tub = (x, z, r, h, c) => { K.turn([x, 0, z], 'y', [[r * 1.12, 0], [r * 1.14, 0.06, GILT, SKIN.BRASS], [r * 1.08, 0.08, GILT, SKIN.BRASS], [r * 0.94, h - 0.08, (j) => (j % 2 ? c : CREAM[1]), SKIN.WOOD], [r * 1.02, h - 0.06, GILT_HI, SKIN.BRASS], [r * 1.0, h, GILT_HI, SKIN.BRASS], [0, h, shade(c, 0.8), SKIN.WOOD]], { sides: 12 }); };
  if (seed % 3 === 0) { tub(0, 0, 0.62, 0.5, RED[0]); tub(0.05, 0, 0.44, 1, TEAL[0]); K.orb([0.05, 1.42, 0], 0.42, (i) => [RED[0], CREAM[0], TEAL[0], CREAM[1]][i % 4], { rows: 7, sides: 12, stuff: SKIN.LEATHER }); tub(1.06, 0.4, 0.34, 0.36, PLUM[0]); } else if (seed % 3 === 1) {
    crate(K, { w: 0.9, h: 0.75, d: 0.75, wood: RED[1], frame: GILT });
    K.in([0.95, 0, 0.25], 0.5, () => crate(K, { w: 0.7, h: 0.6, wood: NAVY, frame: GILT }));
    K.in([0.05, 0.75, 0], 0.2, () => { K.turn([0, 0, 0], 'y', [[0.3, 0], [0.32, 0.03, CREAM[0], SKIN.WOOD], [0.32, 0.3, (j) => (j % 2 ? RED[0] : TEAL[0]), SKIN.WOOD], [0.33, 0.34, CREAM[0], SKIN.WOOD], [0, 0.34, WHITE, SKIN.LEATHER]], { sides: 12 }); });
    K.in([1.0, 0.6, 0.3], 0.2, () => { for (let k = 0; k < 3; k++) K.turn([0, k * 0.1, 0], 'y', [[0.16 - k * 0.02, 0], [0.19 - k * 0.02, 0.05, [0xa8862c, 0x8a2430, 0x1e6468][k], SKIN.LEATHER], [0.05, 0.1, [0xa8862c, 0x8a2430, 0x1e6468][k], SKIN.LEATHER]], { sides: 10 }); });
  } else { tub(0, 0, 0.5, 0.42, PLUM[0]); K.in([0, 0.42, 0], 0, () => { K.turn([0, 0.5, 0], 'z', [[0.44, -0.03], [0.5, 0, GILT_HI, SKIN.BRASS], [0.44, 0.03, GILT, SKIN.BRASS], [0.4, 0, GILT, SKIN.BRASS]], { sides: 20 }); for (let k = 0; k < 12; k++) G.orb([Math.cos((k / 12) * TAU) * 0.47, 0.5 + Math.sin((k / 12) * TAU) * 0.47, 0.05], 0.03, k % 3 ? PINK : DEAD, { rows: 3, sides: 4 }); }); for (const k of [0, 1, 2]) limb(K, [[0.75 + k * 0.16, 0.05, 0.3 - k * 0.1], [0.85 + k * 0.16, 0.24, 0.28 - k * 0.1], [1 + k * 0.16, 0.62, 0.2 - k * 0.1]], (t) => 0.03 + Math.sin(t * 2.4) * 0.05, [CREAM[0], RED[0], TEAL[0]][k], { sides: 7, stuff: SKIN.WOOD, capA: RED[0], capB: GILT }); }
  return pieces(K, G);
}
/** What the crowd dropped: torn tickets, sticks, a paper bag of something. Lies on y 0. */
export function buildFairLitter(seed = 1) {
  const [K] = trio(seed * 37 + 8);
  for (let k = 0; k < 9; k++) { const a = r1(seed, k, 1) * TAU; const q = 0.15 + r1(seed, k, 2) * 0.75; const c = [CREAM[0], 0xa8486c, 0x2c7c86, 0xa8862c][k % 4]; K.in([Math.cos(a) * q, 0.012 + k * 0.001, Math.sin(a) * q], r1(seed, k, 3) * 6, () => { K.box(-0.08, 0, -0.04, 0.08, 0.008, 0.04, c, { stuff: SKIN.PLASTER }); K.box(-0.02, 0.008, -0.03, -0.012, 0.01, 0.03, INK, { stuff: SKIN.PLASTER }); }); }
  if (seed % 2) { K.in([0.2, 0, 0.1], 0.7, () => { loft(K, [rect(0.1, 0.1, 0), rect(0.2, 0.2, 0.24)], (b, j) => (j % 2 ? RED[0] : CREAM[0]), { stuff: SKIN.PLASTER }); for (let k = 0; k < 7; k++) blobby(K, [(r1(seed, k, 5) - 0.5) * 0.17, 0.26, (r1(seed, k, 6) - 0.5) * 0.17], 0.04, CREAM[2], { rows: 3, sides: 5, stuff: SKIN.STRAW }); }); } else K.rod([-0.3, 0.02, 0.2], [0.05, 0.02, 0.36], 0.012, PALE[1], { sides: 4, stuff: SKIN.WOOD });
  return pieces(K);
}

/* ------------------------------------------------------------------ the High Striker ------------------------------------------------------------------ */

/** The tower of it, nine metres to the bell, each length of it with somebody's name for you; the puck is `buildPuck`. */
export function buildHighStriker() {
  const [K, G] = trio(2201);
  const H = 9;
  {
    loft(K, [rect(3, 2.2, 0), rect(3, 2.2, 0.28), rect(2.5, 1.8, 0.34), rect(2.4, 1.7, 0.56)], (b) => [GILT_LO, GILT, RED[0]][b] ?? RED[0], { stuff: SKIN.WOOD });
    // The pad, and the lever under it.
    K.turn([0, 0.56, 0.62], 'y', [[0.42, 0], [0.42, 0.1, IRON, SKIN.IRON], [0.36, 0.18, RED[2], SKIN.LEATHER], [0, 0.2, RED[2], SKIN.LEATHER]], { sides: 14 });
  }
  loft(K, [rect(1.5, 0.34, 0.5, 0, 0, -0.3), rect(1.16, 0.3, H - 0.5, 0, 0, -0.3)], (b, j) => (j % 2 ? GILT : PLUM[0]), { stuff: SKIN.WOOD });
  const RUNGS = ['LIAR', 'MILKSOP', 'BUTTERCUP', 'HALF A MAN', 'NEARLY', 'AGAIN', 'HERO'];
  const tones = [PLUM[2], TEAL[0], 0x3c6c34, 0x8a7a28, 0x94581c, RED[2], 0xa02424];
  RUNGS.forEach((t, k) => {
    const y = 1.35 + k * 1.02;
    const w = 0.68 - k * 0.02;
    K.box(-w, y - 0.46, -0.16, w, y + 0.46, -0.1, tones[k], { stuff: SKIN.WOOD });
    K.box(-w - 0.03, y + 0.46, -0.16, w + 0.03, y + 0.52, -0.06, GILT_HI, { stuff: SKIN.BRASS });
    for (const s of [-1, 1]) sign(K, `${(k + 1) * 10}`, s * (w - 0.17), y - 0.22, -0.1, 0.022, CREAM[0], { deep: 0.01 });
    sign(K, t, 0, y + 0.2, -0.1, Math.min(0.034, 1.1 / (t.length * 6)), CREAM[2], { deep: 0.014 });
  });
  // The rail the puck runs on, bulbs up both edges of it all.
  for (const s of [-1, 1]) { K.rod([s * 0.1, 0.9, -0.03], [s * 0.1, H - 0.4, -0.03], 0.02, IRON_HI, { sides: 5, stuff: SKIN.IRON }); bulbs(K, G, along((t) => [s * (0.8 - t * 0.17), 0.95 + t * (H - 1.7), -0.12], 15), { r: 0.06, d: [0, 0, 1], seed: 3 + s }); }
  // The bell, in a sunburst.
  both(K, G, [0, H + 0.3, -0.2], 0, () => {
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; const P = (q, r) => [Math.cos(q) * r, Math.sin(q) * r, 0]; K.face([P(a - 0.12, 0.5), P(a, k % 2 ? 1.05 : 1.4), P(a + 0.12, 0.5)], [0, 0, 1], k % 2 ? RED[0] : GILT_HI, { stuff: SKIN.BRASS }); K.face([P(a + 0.12, 0.5), P(a, k % 2 ? 1.05 : 1.4), P(a - 0.12, 0.5)], [0, 0, -1], GILT_LO, { stuff: SKIN.BRASS }); if (k % 2 === 0) bulb(K, G, P(a, 1.3), k, { r: 0.06, d: [0, 0, 1], seed: 9 }); }
    K.disc([0, 0, 0.02], 'z', 0.66, NAVY, { sides: 18, stuff: SKIN.WOOD });
    K.turn([0, 0.26, 0.1], 'y', [[0.5, -0.5], [0.46, -0.42, GILT_HI, SKIN.BRASS], [0.34, -0.2, GILT_HI, SKIN.BRASS], [0.28, 0.08, GILT_HI, SKIN.BRASS], [0.1, 0.24, GILT_HI, SKIN.BRASS], [0, 0.28, GILT_HI, SKIN.BRASS]], { sides: 14 });
  });
  for (const s of [-1, 1]) { K.line(sag([s * 0.5, H - 0.6, -0.4], [s * 3, 0, -1.4], 0.3, 5), 0.02, ROPE, { sides: 4 }); K.rod([s * 3, -0.1, -1.4], [s * 3.06, 0.24, -1.44], 0.05, wood(1), { sides: 5, stuff: SKIN.WOOD }); }
  return pieces(K, G);
}
/** The puck that runs up it: y 0 is its foot. */
export function buildPuck() {
  const [K, G] = trio(2203);
  K.box(-0.17, 0, -0.04, 0.17, 0.3, 0.12, RED[2], { stuff: SKIN.IRON });
  G.box(-0.1, 0.12, 0.12, 0.1, 0.18, 0.13, BULB_HI);
  return pieces(K, G);
}
/** Bolo's weights: a bar across a rack, balls in a row, a kettle with a number nobody would believe. */
export function buildWeights(seed = 1) {
  const [K] = trio(seed * 41 + 9);
  if (seed % 2) {
    for (const s of [-1, 1]) { K.bar([s * 0.8, 0, -0.35], [s * 0.66, 1.15, 0], 0.12, 0.12, RED[0], { stuff: SKIN.WOOD }); K.bar([s * 0.8, 0, 0.35], [s * 0.66, 1.15, 0], 0.12, 0.12, RED[0], { stuff: SKIN.WOOD }); }
    K.rod([-1.5, 1.24, 0], [1.5, 1.24, 0], 0.05, IRON_HI, { sides: 8, stuff: SKIN.IRON });
    for (const s of [-1, 1]) { K.orb([s * 1.5, 1.24, 0], 0.44, IRON, { rows: 8, sides: 14, stuff: SKIN.IRON }); K.turn([s * 1.5, 1.24, 0], 'x', [[0.44, -0.05], [0.47, -0.04, GILT, SKIN.BRASS], [0.47, 0.04, GILT, SKIN.BRASS], [0.44, 0.05, GILT, SKIN.BRASS]], { sides: 16 }); K.in([s * 1.5, 1.24, 0.44], 0, () => sign(K, '900', 0, 0, 0, 0.022, CREAM[0], { deep: 0.02 })); }
  } else for (let k = 0; k < 4; k++) { const r = 0.34 - k * 0.05; const x = -0.9 + k * 0.62; K.orb([x, r * 0.94, 0], r, IRON, { rows: 7, sides: 12, stuff: SKIN.IRON }); limb(K, along((t) => [x + Math.cos(t * Math.PI) * r * 0.5, r * 1.7 + Math.sin(t * Math.PI) * r * 0.6, 0], 6), r * 0.12, IRON_HI, { sides: 5, stuff: SKIN.IRON }); }
  return pieces(K);
}

/* ------------------------------------------------------------------ the Big Wheel ------------------------------------------------------------------ */

/** How far out its cars hang, how many, and how high its middle is. */
export const WHEEL = { r: 9.4, cars: 12, y: 14.4, foot: 7.4 };
/** What turns: rims, spokes, and bulbs along them. Its middle is at the origin, its axle along z. */
export function buildWheelRim() {
  const [K, G] = trio(2301);
  const { r: R, cars } = WHEEL;
  const P = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  for (const z of [-0.9, 0.9]) {
    for (const [r, w, c] of [[R, 0.13, RED[2]], [R * 0.72, 0.09, GILT], [R * 0.34, 0.08, TEAL[0]]]) for (let k = 0; k < 24; k++) K.bar(P((k / 24) * TAU, r, z), P(((k + 1) / 24) * TAU, r, z), w, w * 1.3, c, { stuff: SKIN.IRON });
    for (let k = 0; k < cars; k++) {
      const a = (k / cars) * TAU;
      K.bar(P(a, 0.5, z), P(a, R, z), 0.11, 0.1, k % 2 ? CREAM[1] : RED[1], { stuff: SKIN.WOOD });
      for (const s of [-1, 1]) K.bar(P(a, R * 0.72, z), P(a + (s * TAU) / cars / 2, R, z), 0.05, 0.05, GILT_LO, { stuff: SKIN.IRON });
    }
    const f = [0, 0, Math.sign(z)];
    bulbs(K, G, along((t) => go(P(t * TAU, R, z), f, 0.08), 47).slice(0, -1), { r: 0.1, d: f, seed: 4 });
    bulbs(K, G, along((t) => go(P(t * TAU, R * 0.72, z), f, 0.07), 23).slice(0, -1), { r: 0.08, d: f, seed: 5, color: PINK });
    for (let k = 0; k < cars; k += 1) bulbs(K, G, [0.28, 0.45, 0.58, 0.86].map((t) => go(P((k / cars) * TAU, R * t, z), f, 0.07)), { r: 0.07, d: f, seed: 6 + k, color: k % 2 ? BULB : MINT });
    K.turn([0, 0, z], 'z', [[0, -0.1], [0.9, -0.08, GILT, SKIN.BRASS], [0.95, 0, GILT_HI, SKIN.BRASS], [0.9, 0.08, GILT, SKIN.BRASS], [0, 0.1, GILT, SKIN.BRASS]], { sides: 16 });
    K.in([0, 0, 0], z < 0 ? Math.PI : 0, () => starOn(K, 0, 0, 1.0, 0.74, RED[2], SKIN.WOOD));
  }
  for (let k = 0; k < cars; k++) K.rod(P((k / cars) * TAU, R, -0.95), P((k / cars) * TAU, R, 0.95), 0.05, IRON_HI, { sides: 6, stuff: SKIN.IRON });
  return pieces(K, G);
}
/** A car of it, hung by the origin: a scalloped tub under a little striped roof. `k` picks its colours. */
export function buildWheelCar(k = 0) {
  const [K, G] = trio(2310 + k);
  const c = [RED, TEAL, PLUM][k % 3];
  for (const s of [-1, 1]) { K.bar([0, 0, s * 0.62], [0, -0.5, s * 0.66], 0.06, 0.06, GILT, { stuff: SKIN.BRASS }); for (const x of [-1, 1]) K.rod([0, -0.5, s * 0.62], [x * 0.62, -1.5, s * 0.58], 0.025, GILT, { sides: 5, stuff: SKIN.BRASS }); }
  canopy(K, { n: 12, r: 0.98, rz: 0.84, y0: -0.56, y1: -0.02, coat: COATS[k % 3], spin: 0.5, hem: 0.16, dip: 0.04 });
  shell(K, 14, 3, (i, j) => { const a = ((i % 14) / 14) * TAU; const q = [0.46, 0.74, 0.8, 0.86][j]; return [Math.cos(a) * q, [-2.18, -2.0, -1.6, -1.42 + (i % 2 ? 0.07 : 0)][j], Math.sin(a) * q * 0.82]; }, (i, j) => (j === 2 ? GILT_HI : i % 2 ? c[0] : CREAM[1]), { wrap: true, stuff: SKIN.WOOD });
  K.disc([0, -2.18, 0], [0, -1, 0], 0.46, c[1], { sides: 14, stuff: SKIN.WOOD });
  K.disc([0, -1.72, 0], 'y', 0.72, VELVET[0], { sides: 12, stuff: SKIN.CLOTH, squash: 0.8 });
  G.orb([0, -0.74, 0], 0.11, k % 4 === 1 ? 0x6a5a50 : BULB, { rows: 4, sides: 7 });
  // Somebody left their hat.
  if (k === 7) K.turn([0.2, -1.7, 0], 'y', [[0.26, 0], [0.26, 0.03, INK, SKIN.CLOTH], [0.15, 0.04, INK, SKIN.CLOTH], [0.16, 0.3, INK, SKIN.CLOTH], [0, 0.3, INK, SKIN.CLOTH]], { sides: 10 });
  return pieces(K, G);
}
/** What it turns on: four legs, two and two, from the blocks either side of the hall up to the axle. */
export function buildWheelFrame() {
  const [K, G] = trio(2330);
  const { y: Y, foot: F } = WHEEL;
  for (const z of [-2.1, 2.1]) {
    for (const s of [-1, 1]) {
      const [a, b] = [[s * F, 1.5, z], [s * 0.4, Y + 0.2, z * 0.72]];
      for (const o of [-0.42, 0.42]) K.bar(go(a, [o, 0, 0], 1), go(b, [o * 0.5, 0, 0], 1), 0.17, 0.17, PLUM[2], { stuff: SKIN.IRON });
      for (let k = 0; k < 9; k++) { const [p, q] = [lerp3(a, b, k / 9), lerp3(a, b, (k + 1) / 9)]; const w = (t) => 0.42 * (1 - t * 0.5); K.bar(go(p, [(k % 2 ? -1 : 1) * w(k / 9), 0, 0], 1), go(q, [(k % 2 ? 1 : -1) * w((k + 1) / 9), 0, 0], 1), 0.06, 0.06, GILT, { stuff: SKIN.IRON }); }
      bulbs(K, G, along((t) => go(lerp3(a, b, t), [0, 0, Math.sign(z)], 0.14), 11), { r: 0.085, d: [0, 0, Math.sign(z)], seed: 7 + s });
    }
    K.turn([0, Y, z * 0.72], 'z', [[0, -0.3], [0.62, -0.26, GILT, SKIN.BRASS], [0.7, 0, GILT_HI, SKIN.BRASS], [0.62, 0.26, GILT, SKIN.BRASS], [0, 0.3, GILT_HI, SKIN.BRASS]], { sides: 14 });
  }
  K.rod([0, Y, -2], [0, Y, 2], 0.24, IRON_HI, { sides: 10, stuff: SKIN.IRON });
  return pieces(K, G);
}
/** A foot of the wheel, 3.4 by 6: a painted house over the bolts, and on the near one the engine with its belt. `engine` tells which. */
export function buildWheelFoot(engine = false) {
  const [K, G] = trio(2340 + (engine ? 1 : 0));
  loft(K, [rect(3.5, 6.1, 0), rect(3.5, 6.1, 0.2), rect(3.2, 5.8, 0.26), rect(3.1, 5.7, 1.3), rect(3.5, 6.1, 1.42), rect(3.4, 6, 1.6)], (b, j) => [GILT_LO, GILT, j % 2 ? PLUM[0] : RED[0], GILT, GILT_HI][b], { stuff: SKIN.WOOD });
  for (let s = 0; s < 4; s++) both(K, G, [0, 0, 0], (s * Math.PI) / 2, () => { const [w, d] = s % 2 ? [2.85, 1.55] : [1.55, 2.85]; const n = s % 2 ? 4 : 2; for (let k = 0; k < n; k++) { const x = -w + ((k + 0.5) * 2 * w) / n; K.box(x - 0.62, 0.38, d, x + 0.62, 1.2, d + 0.05, CREAM[1], { stuff: SKIN.WOOD }); K.box(x - 0.54, 0.44, d + 0.05, x + 0.54, 1.14, d + 0.07, TEAL[1], { stuff: SKIN.WOOD }); for (const q of [-1, 1]) scroll(K, x + q * 0.24, 0.78, d + 0.09, 0.22, { turn: q, from: q > 0 ? 0 : Math.PI }); } bulbs(K, G, along((t) => [-w * 1.06 + t * w * 2.12, 1.51, d + 0.2], n * 4), { r: 0.065, d: [0, 0, 1], seed: s + 2 }); });
  for (const z of [-2.1, 2.1]) K.turn([0, 1.58, z], 'y', [[0.9, 0], [0.84, 0.14, IRON, SKIN.IRON], [0.5, 0.2, IRON_HI, SKIN.IRON], [0, 0.22, IRON_HI, SKIN.IRON]], { sides: 12 });
  if (engine) {
    K.rod([-0.3, 2.1, -1], [-0.3, 2.1, 1.1], 0.52, 0x3c5c4c, { sides: 14, stuff: SKIN.IRON });
    for (const z of [-0.7, 0, 0.7]) K.turn([-0.3, 2.1, z], 'z', [[0.5, -0.05], [0.55, -0.04, BRASS, SKIN.BRASS], [0.55, 0.04, BRASS, SKIN.BRASS], [0.5, 0.05, BRASS, SKIN.BRASS]], { sides: 14 });
    K.turn([-0.3, 2.55, 0.72], 'y', [[0.13, 0], [0.13, 0.9, IRON, SKIN.IRON], [0.24, 1.1, BRASS, SKIN.BRASS], [0.2, 1.12, INK, SKIN.IRON], [0, 1.0, INK, SKIN.IRON]], { sides: 10 });
    G.disc([-0.3, 2.1, 1.12], 'z', 0.34, 0xe8742c, { sides: 12 });
    K.in([0.75, 2.5, 0], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.85, wide: 0.12, spokes: 6, wood: RED[2], tyre: GILT }));
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the Gilded Roundabout ------------------------------------------------------------------ */

const COAT = [[WHITE, 0x8a2430], [0x4a4250, 0xa4742c], [0x8e6238, 0x1e6468], [0x9a8478, 0x4a305e]];
/** A galloper on its pole, its middle over the origin, looking along +x and carved on both sides: `k` which. y 0 is the boards. */
export function buildGalloper(k = 0) {
  const [K, G] = trio(2401 + k * 7);
  const [hide, tack] = COAT[k % 4];
  const mane = [0xa4742c, WHITE, 0x3a2418, 0x2a2030][k % 4];
  const w = SKIN.WOOD;
  // A body that leaps: barrel, neck, head, four legs thrown out.
  limb(K, [[-0.86, 1.36, 0], [-0.62, 1.44, 0], [-0.2, 1.36, 0], [0.24, 1.38, 0], [0.58, 1.5, 0], [0.74, 1.6, 0]], (t, q) => [0.16, 0.33, 0.31, 0.33, 0.3, 0.16][Math.min(5, Math.round(t * 5))] * (1 - 0.14 * Math.abs(Math.sin(q))), hide, { sides: 10, stuff: w, capA: hide, capB: hide, smooth: 0.9 });
  limb(K, [[0.5, 1.52, 0], [0.76, 1.86, 0], [0.9, 2.2, 0], [1.0, 2.42, 0]], (t, q) => (0.27 - t * 0.14) * (1 - 0.3 * Math.abs(Math.sin(q))), hide, { sides: 8, stuff: w, capB: hide });
  limb(K, [[0.94, 2.44, 0], [1.14, 2.36, 0], [1.38, 2.2, 0], [1.5, 2.1, 0]], (t) => 0.15 - t * 0.06, hide, { sides: 8, stuff: w, capA: hide, capB: shade(hide, 0.7) });
  for (const s of [-1, 1]) {
    blobby(K, [1.14, 2.42, s * 0.1], 0.03, INK, { rows: 3, sides: 6, stuff: SKIN.ICE });
    K.face([[0.95, 2.5, s * 0.07], [1.0, 2.74, s * 0.1], [1.05, 2.5, s * 0.05]], [0.3, 0, s], hide, { stuff: w }); K.face([[1.05, 2.5, s * 0.05], [1.0, 2.74, s * 0.1], [0.95, 2.5, s * 0.07]], [-0.3, 0, -s], shade(hide, 0.7), { stuff: w });
    const fore = s > 0 ? [[0.5, 1.28, 0.17], [0.94, 1.16, 0.19], [1.0, 0.82, 0.19], [0.86, 0.68, 0.19]] : [[0.48, 1.26, -0.17], [0.86, 1.0, -0.19], [1.16, 0.86, -0.19], [1.26, 0.7, -0.19]];
    const hind = s > 0 ? [[-0.66, 1.32, 0.18], [-0.84, 0.98, 0.2], [-1.16, 0.82, 0.2], [-1.3, 0.56, 0.2]] : [[-0.64, 1.3, -0.18], [-0.62, 0.92, -0.2], [-0.98, 0.72, -0.2], [-1.06, 0.48, -0.2]];
    for (const L of [fore, hind]) { limb(K, L, (t) => 0.14 - t * 0.085, hide, { sides: 6, stuff: w, capB: INK }); blobby(K, L[3], [0.08, 0.07, 0.07], GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS }); }
    // Reins and the roses on its chest.
    K.line([[1.4, 2.2, s * 0.08], [1.0, 2.0, s * 0.2], [0.5, 1.86, s * 0.16]], 0.016, tack, { sides: 4, stuff: SKIN.LEATHER });
    for (const [x, y] of [[0.72, 1.62], [0.56, 1.42], [0.34, 1.26]]) blobby(K, [x, y, s * 0.29], 0.065, RED[2], { rows: 3, sides: 6, stuff: SKIN.WOOD });
  }
  for (let j = 0; j < 7; j++) { const t = j / 6; const p = [0.54 + t * 0.4, 1.86 + t * 0.66, 0]; limb(K, [p, go(p, [-0.16, 0.02, 0.06 * (j % 2 ? 1 : -1)], 1), go(p, [-0.3, -0.14, 0.12 * (j % 2 ? 1 : -1)], 1)], (u) => 0.085 * (1 - u * 0.75), mane, { sides: 5, stuff: w }); }
  for (let j = 0; j < 4; j++) limb(K, along((t) => [-0.84 - t * 0.55 - Math.sin(t * 3) * 0.06, 1.44 - t * t * 0.62 + Math.sin(t * 5 + j) * 0.04, (j - 1.5) * 0.06 * (1 + t)], 6), (t) => 0.06 * (1 - t * 0.6), mane, { sides: 5, stuff: w });
  // Saddle: cloth, seat, jewels.
  shell(K, 6, 4, (i, j) => { const q = (i / 6 - 0.5) * 2.5; const x = -0.36 + (j / 4) * 0.66; return [x, 1.38 + Math.cos(q) * 0.36, Math.sin(q) * 0.36]; }, (i, j) => (i === 0 || i === 5 || j === 0 || j === 3 ? GILT_HI : tack), { stuff: SKIN.CLOTH, side: 1 });
  blobby(K, [-0.26, 1.78, 0], [0.1, 0.13, 0.17], RED[1], { rows: 4, sides: 8, stuff: SKIN.LEATHER });
  for (const s of [-1, 1]) for (const x of [-0.24, 0, 0.2]) G.orb([x, 1.3, s * 0.37], 0.035, [PINK, BULB, MINT][(k + Math.round(x * 5) + 9) % 3], { rows: 3, sides: 5 });
  return pieces(K, G);
}
/** The brass its horse goes up and down on, up to the crown, with the foot it stands in; `bare` has lost its horse. */
export function buildGallopPole(bare = false) {
  const [K, G] = trio(2441 + (bare ? 1 : 0));
  K.turn([0, 0, 0], 'y', [[0.8, 0], [0.8, 0.14, GILT, SKIN.BRASS], [0.72, 0.18, RED[0], SKIN.WOOD], [0.34, 0.22, RED[1], SKIN.WOOD], [0.16, 0.34, GILT_HI, SKIN.BRASS], [0.06, 0.4, GILT_HI, SKIN.BRASS]], { sides: 14 });
  barber(K, 0, 0, 0.36, 5.9, 0.058, GILT_HI, GILT_LO, { stuff: SKIN.BRASS, sides: 8, turns: 12 });
  if (bare) {
    // What is left where he tore himself off: splinters, and a strap.
    for (let k = 0; k < 6; k++) { const a = k * 1.05; K.bar([Math.cos(a) * 0.05, 1.3 + k * 0.09, Math.sin(a) * 0.05], [Math.cos(a) * 0.34, 1.36 + k * 0.1, Math.sin(a) * 0.34], 0.05, 0.03, shade(WHITE, 0.8), { stuff: SKIN.WOOD, to: [0.1, 0.1] }); }
    K.line([[0.05, 1.5, 0], [0.3, 1.1, 0.1], [0.2, 0.6, 0.22], [0.34, 0.3, 0.3]], 0.025, RED[0], { sides: 4, stuff: SKIN.LEATHER });
    K.in([0, 2.2, 0.1], { roll: 0.16 }, () => { K.box(-0.5, -0.22, 0, 0.5, 0.22, 0.05, CREAM[0], { stuff: SKIN.WOOD }); sign(K, 'GONE', 0, 0.06, 0.05, 0.03, INK, { deep: 0.01 }); sign(K, 'RIDING', 0, -0.12, 0.05, 0.016, INK, { deep: 0.01 }); });
  }
  return pieces(K, G);
}
/** How far out the crown's eaves are and how high. */
export const CROWN = { r: 16.6, y: 5.5 };
/** The crown of the roundabout, which goes round over the whole hall: a ring of rounding boards with looking-glasses and painted nights, bulbs, and lamps on brackets. Its middle is the origin. */
export function buildCrown() {
  const [K, G] = trio(2460);
  const n = 24;
  const R = CROWN.r;
  const P = (k, r, y) => { const a = (k / n) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let k = 0; k < n; k++) {
    const out = P(k + 0.5, 1, 0);
    for (const s of [1, -1]) {
      const r = s > 0 ? R : R - 0.3;
      const o = go([0, 0, 0], out, s);
      K.face([P(k, r, 0), P(k + 1, r, 0), P(k + 1, r, 1.5), P(k, r, 1.5)], o, k % 2 ? NAVY : RED[0], { stuff: SKIN.WOOD });
      const [a, b] = [lerp3(P(k, r + s * 0.03, 0), P(k + 1, r + s * 0.03, 0), 0.14), lerp3(P(k, r + s * 0.03, 0), P(k + 1, r + s * 0.03, 0), 0.86)];
      K.face([go(a, UP, 0.28), go(b, UP, 0.28), go(b, UP, 1.24), go(a, UP, 1.24)], o, k % 2 ? MOON_GLASS : CREAM[1], { stuff: k % 2 ? SKIN.ICE : SKIN.WOOD });
      const u = sub(b, a);
      if (!(k % 2)) { const c = go(lerp3(a, b, 0.5), UP, 0.76); const l = Math.hypot(...u); const at = (x, y) => go(go(go(c, u, x / l), UP, y), o, 0.03); K.face(Array.from({ length: 12 }, (_, i) => at(Math.cos((i / 12) * TAU) * 0.34, Math.sin((i / 12) * TAU) * 0.34)), o, GILT_HI, { stuff: SKIN.BRASS }); K.face([at(-1.1, -0.34), at(1.1, -0.34), at(1.1, -0.2), at(0, 0), at(-1.1, -0.2)], o, TEAL[1], { stuff: SKIN.WOOD }); }
      for (const [y, h] of [[0.06, 0.16], [1.42, 0.2]]) K.bar(go(go(P(k, r, 0), UP, y), o, 0.03), go(go(P(k + 1, r, 0), UP, y), o, 0.03), h, 0.12, GILT_HI, { stuff: SKIN.BRASS });
      if (s > 0) for (const t of [0.12, 0.37, 0.62, 0.87]) for (const y of [0.06, 1.42]) bulb(K, G, go(go(lerp3(P(k, r, 0), P(k + 1, r, 0), t), UP, y), o, 0.1), k * 8 + t * 10 + y, { r: 0.1, d: o, seed: 8 });
      else bulb(K, G, go(go(lerp3(P(k, r, 0), P(k + 1, r, 0), 0.5), UP, 0.06), o, 0.1), k, { r: 0.1, d: o, seed: 12 });
    }
    // Drops below, a crest above.
    const m = P(k + 0.5, R, 0);
    K.cloth(4, 1, (i, j) => { const q = lerp3(P(k, R, 0), P(k + 1, R, 0), i / 4); return j ? go(q, UP, -0.16 - Math.sin((i / 4) * Math.PI) * 0.5) : q; }, k % 2 ? CREAM[0] : RED[2], { out, thin: 0.02, stuff: SKIN.WOOD });
    K.in(go(m, UP, 1.5), Math.atan2(out[0], out[2]), () => { for (const s of [-1, 1]) scroll(K, s * 0.5, 0.3, 0, 0.42, { turn: -s, from: s > 0 ? Math.PI : 0, r: 0.12 }); finial(K, [0, 0.1, 0], 1.2); });
    // Brackets that curl in from it, a lamp on the end of each.
    if (k % 2 === 0) { const a = P(k, R - 0.3, 0.9); const d = P(k, -1, 0); const pts = along((t) => go(go(a, d, t * 2.4), UP, Math.sin(t * Math.PI) * 0.7), 9); limb(K, pts, (t) => 0.09 * (1.1 - t * 0.5), k % 4 ? GILT : GILT_HI, { sides: 5, stuff: SKIN.BRASS }); bulb(K, G, go(pts[9], UP, -0.05), k, { r: 0.15, d: [0, -1, 0], seed: 20, all: k % 4 === 0 }); }
  }
  return pieces(K, G);
}
const MOON_GLASS = 0x5c6c88;
/** A fairground organ: pipes, a drum with its sticks, a bandmaster who beats time. `buildBandmaster` is him. */
export function buildFairOrgan() {
  const [K, G] = trio(2480);
  loft(K, [rect(4.4, 1.7, 0), rect(4.4, 1.7, 0.22), rect(4.1, 1.4, 0.28), rect(4.1, 1.4, 1.3), rect(4.4, 1.7, 1.4), rect(4.4, 1.7, 1.54)], (b, j) => [GILT_LO, GILT, PLUM[0], GILT, GILT_HI][b], { stuff: SKIN.WOOD });
  K.box(-1.95, 1.54, -0.62, 1.95, 3.4, -0.1, RED[1], { stuff: SKIN.WOOD });
  for (let k = 0; k < 17; k++) { const x = -1.6 + k * 0.2; const h = 1.0 + Math.abs(k - 8) * 0.13; K.rod([x, 1.54, 0.04], [x, 1.54 + h, 0.04], 0.085, k % 2 ? BRASS : GILT_HI, { sides: 8, stuff: SKIN.BRASS }); K.box(x - 0.05, 1.68, 0.11, x + 0.05, 1.74, 0.13, INK, { stuff: SKIN.DARK }); }
  for (const s of [-1, 1]) { barber(K, s * 1.96, 0.1, 1.54, 3.5, 0.11, GILT_HI, CREAM[0]); scroll(K, s * 1.5, 3.9, -0.3, 0.6, { turn: -s, from: s > 0 ? Math.PI : 0, r: 0.13 }); K.in([s * 1.1, 0.8, 0.72], 0, () => { K.disc([0, 0, 0.02], 'z', 0.4, WHITE, { sides: 16, stuff: SKIN.LEATHER }); K.turn([0, 0, 0], 'z', [[0.4, -0.02], [0.46, 0, RED[0], SKIN.WOOD], [0.44, 0.1, GILT_HI, SKIN.BRASS], [0.38, 0.1, GILT_HI, SKIN.BRASS]], { sides: 16 }); K.bar([s * 0.2, 0.5, 0.16], [0, 0.1, 0.12], 0.04, 0.04, PALE[0], { stuff: SKIN.WOOD }); }); }
  loft(K, [rect(4.3, 0.9, 3.4, 0, 0, -0.3), rect(4.5, 1.1, 3.55, 0, 0, -0.3), rect(4.3, 0.9, 3.66, 0, 0, -0.3)], GILT_HI, { stuff: SKIN.BRASS, ends: 'ab' });
  shell(K, 12, 1, (i, j) => { const a = (i / 12) * Math.PI; return j ? [0, 3.66, 0.05] : [Math.cos(a) * 0.95, 3.66 + Math.sin(a) * 1.15, 0.0]; }, (i) => (i % 2 ? GILT_HI : TEAL[0]), { side: 1, stuff: SKIN.WOOD, smooth: 0 });
  bulbs(K, G, along((t) => [Math.cos(t * Math.PI) * 1.0, 3.66 + Math.sin(t * Math.PI) * 1.2, 0.04], 12), { r: 0.075, d: [0, 0, 1], seed: 9 });
  bulbs(K, G, along((t) => [-2.1 + t * 4.2, 1.47, 0.86], 14), { r: 0.065, d: [0, 0, 1], seed: 10 });
  return pieces(K, G);
}
/** The organ's bandmaster, as high as a forearm is long, standing on y 0 with his stick up. */
export function buildBandmaster() {
  const [K] = trio(2481);
  K.turn([0, 0, 0], 'y', [[0.2, 0], [0.2, 0.06, GILT_HI, SKIN.BRASS], [0.1, 0.08, RED[0], SKIN.WOOD], [0.13, 0.3, RED[0], SKIN.WOOD], [0.16, 0.52, RED[2], SKIN.WOOD], [0.06, 0.62, RED[0], SKIN.WOOD]], { sides: 10 });
  K.orb([0, 0.72, 0], 0.11, 0xa87c64, { rows: 6, sides: 9, stuff: SKIN.WOOD });
  K.turn([0, 0.79, 0], 'y', [[0.12, 0], [0.12, 0.16, NAVY, SKIN.WOOD], [0.05, 0.2, GILT, SKIN.BRASS], [0, 0.36, WHITE, SKIN.WOOD]], { sides: 9 });
  for (const s of [-1, 1]) { blobby(K, [s * 0.04, 0.74, 0.1], 0.014, INK, { rows: 3, sides: 4 }); limb(K, [[s * 0.14, 0.5, 0], [s * 0.28, 0.46, 0.1], [s * 0.26, 0.66, 0.2]], 0.04, RED[2], { sides: 5, stuff: SKIN.WOOD }); }
  K.rod([0.26, 0.66, 0.2], [0.34, 1, 0.3], 0.012, WHITE, { sides: 4, stuff: SKIN.WOOD });
  return pieces(K);
}

/* ------------------------------------------------------------------ the Tunnel of Love ------------------------------------------------------------------ */

/** A boat for two in the shape of a swan, lying on the water (y 0), looking along +z. */
export function buildSwanBoat(seed = 1) {
  const [K, G] = trio(seed * 43 + 10);
  const c = seed === 2 ? 0x3a3444 : WHITE;
  const rows = [[-1.7, 0.1, 0.5], [-1.3, 0.72, 0.62], [-0.5, 0.95, 0.52], [0.4, 0.92, 0.5], [1.1, 0.6, 0.6], [1.5, 0.12, 0.82]];
  for (const s of [-1, 1]) shell(K, 5, 3, (i, j) => { const [z, w, h] = rows[i]; return [s * w * [0.45, 0.86, 1, 0.92][j], -0.2 + (h + 0.2) * [0, 0.4, 0.8, 1][j], z]; }, (i, j) => (j === 2 ? GILT_HI : c), { side: s, stuff: SKIN.WOOD, smooth: 0.8 });
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) limb(K, along((t) => [s * (0.9 + Math.sin(t * 2.4) * 0.2), 0.28 + k * 0.1 + t * 0.34, 0.75 - k * 0.1 - t * (1.35 - k * 0.06)], 6), (t) => 0.13 * Math.sin(Math.PI * (0.18 + t * 0.8)), shade(c, 0.86 + k * 0.03), { sides: 5, stuff: SKIN.WOOD });
  const neck = along((t) => [0, 0.5 + t * 1.75 + Math.sin(t * Math.PI) * 0.12, 1.38 + Math.sin(t * 4.4) * 0.34], 10);
  limb(K, neck, (t) => 0.22 - t * 0.1, c, { sides: 8, stuff: SKIN.WOOD });
  const hd = neck.at(-1);
  blobby(K, go(hd, [0, 0.02, 0.1], 1), [0.15, 0.15, 0.23], c, { stuff: SKIN.WOOD });
  limb(K, [go(hd, [0, 0, 0.28], 1), go(hd, [0, -0.07, 0.48], 1), go(hd, [0, -0.13, 0.6], 1)], (t) => 0.08 * (1 - t * 0.7), 0xa85a24, { sides: 6, stuff: SKIN.WOOD, capB: INK });
  for (const s of [-1, 1]) G.orb(go(hd, [s * 0.13, 0.06, 0.16], 1), 0.034, 0xff5a48, { rows: 3, sides: 5 });
  K.turn(go(hd, [0, 0.13, 0.02], 1), 'y', [[0.1, 0], [0.13, 0.05, GILT_HI, SKIN.BRASS], [0.15, 0.14, GILT_HI, SKIN.BRASS]], { sides: 8 });
  K.box(-0.8, 0.16, -0.75, 0.8, 0.3, -0.2, VELVET[0], { stuff: SKIN.CLOTH }); K.box(-0.8, 0.3, -0.86, 0.8, 0.85, -0.72, VELVET[2], { stuff: SKIN.CLOTH });
  for (let k = 0; k < 5; k++) { const a = (k / 4 - 0.5) * 1.3; limb(K, [[Math.sin(a) * 0.3, 0.4, -1.3], [Math.sin(a) * 0.55, 0.95, -1.7], [Math.sin(a) * 0.72, 1.3, -1.62]], (t) => 0.13 * (1 - t * 0.6), shade(c, 0.9), { sides: 5, stuff: SKIN.WOOD }); }
  return pieces(K, G);
}
/** The mouth of the tunnel: a heart as high as a house, bulbs round it, the dark in it, standing at the water's edge. */
export function buildHeartMouth() {
  const [K, G] = trio(2501);
  const heart = (t, s) => { const a = t * TAU; return [16 * Math.sin(a) ** 3 * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s]; };
  const n = 36;
  const Y = 3.15;
  const P = (k, s, z) => { const [x, y] = heart(k / n, s); return [x, Math.max(0, Y + y), z]; };
  const [a, b] = [0.15, 0.2];
  shell(K, n, 3, (i, j) => P(i % n, [a, a, b, b][j], [-0.3, 0.3, 0.3, -0.3][j]), (i, j) => [shade(RED[0], 0.6), i % 2 ? RED[2] : 0xa04c68, GILT][j], { wrap: true, stuff: SKIN.WOOD, smooth: 0, side: -1 });
  K.face(Array.from({ length: n }, (_, k) => P(k, a, -0.2)), [0, 0, 1], 0x120a18, { stuff: SKIN.DARK });
  bulbs(K, G, Array.from({ length: n }, (_, k) => P(k, (a + b) / 2, 0.32)), { r: 0.1, d: [0, 0, 1], seed: 11, color: PINK });
  both(K, G, [0, 6.5, 0.1], 0, () => { K.box(-2.5, -0.42, -0.1, 2.5, 0.42, 0.06, NAVY, { stuff: SKIN.WOOD }); for (const y of [-0.45, 0.45]) K.box(-2.6, y - 0.05, -0.12, 2.6, y + 0.05, 0.1, GILT_HI, { stuff: SKIN.BRASS }); sign(G, 'TUNNEL OF LOVE', 0, 0, 0.06, 0.055, PINK, { deep: 0.02, stuff: SKIN.BARE }); });
  for (const s of [-1, 1]) { barber(K, s * 3.1, 0, 0, 6.2, 0.16, 0xa04c68, CREAM[0]); finial(K, [s * 3.1, 6.2, 0], 1.6); }
  return pieces(K, G);
}
/** A landing of boards with a chain across: PLEASE BE SEATED. */
export function buildLanding() {
  const [K, G] = trio(2511);
  K.boards([-1.7, 0.16, -1], [3.4, 0, 0], [0, 0, 2], 8, 0.06, PALE[1]);
  for (const s of [-1, 1]) { barber(K, s * 1.7, -0.9, 0, 1.3, 0.07, RED[0], CREAM[0]); finial(K, [s * 1.7, 1.28, -0.9], 0.7); K.turn([s * 1.7, 0, 0.9], 'y', [[0.1, 0], [0.09, 1.2, GILT, SKIN.BRASS], [0.14, 1.26, GILT_HI, SKIN.BRASS], [0, 1.4, GILT_HI, SKIN.BRASS]], { sides: 8 }); K.line(sag([s * 1.7, 1.15, -0.9], [s * 1.7, 1.15, 0.9], 0.3), 0.03, VELVET[2], { sides: 5 }); }
  K.in([0, 0, 0.94], 0, () => { K.rod([0, 0, 0], [0, 1.1, 0], 0.04, GILT, { sides: 6, stuff: SKIN.BRASS }); K.in([0, 1.35, 0.02], { pitch: -0.2 }, () => { K.box(-0.62, -0.28, 0, 0.62, 0.28, 0.05, CREAM[0], { stuff: SKIN.WOOD }); sign(K, 'NO ONE HAS', 0, 0.1, 0.05, 0.017, INK, { deep: 0.008 }); sign(K, 'COME OUT', 0, -0.1, 0.05, 0.02, RED[0], { deep: 0.008 }); }); });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the Hall of Mirrors ------------------------------------------------------------------ */

let glassMat = null;
/** Looking-glass that bends what it shows: the hall's lights drawn out and swimming, and somebody standing in it who does not stand before it. `uTime` runs on World 1's clock. */
export function mirrorGlass(time) {
  return (glassMat ||= new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: time },
    vertexShader: 'attribute vec3 aGlass; varying vec3 vG; varying vec3 vW; varying vec3 vN; void main(){ vG = aGlass; mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\n m = modelMatrix * instanceMatrix;\n#endif\n vec4 w = m * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec3 vG; varying vec3 vW; varying vec3 vN; uniform float uTime;
      ${NOISE_GLSL}
      float body(vec2 q){ float d = length((q - vec2(0.0, 1.62)) * vec2(1.0, 0.86)) - 0.15; d = min(d, max(abs(q.x) - 0.24 + abs(q.y - 1.1) * 0.12, abs(q.y - 1.02) - 0.44)); d = min(d, max(abs(abs(q.x) - 0.12) - 0.075, abs(q.y - 0.32) - 0.36)); d = min(d, max(abs(abs(q.x) - 0.31) - 0.055, abs(q.y - 1.0) - 0.36)); return d; }
      void main(){
        float seed = vG.z; vec2 q = vG.xy;
        // Each glass is bent its own way: pinched, swollen or in waves.
        float bend = sin(q.y * (1.6 + seed * 2.2) + uTime * 0.5 + seed * 20.0) * (0.1 + 0.12 * seed);
        vec2 b = vec2((q.x + bend) * (1.0 + 0.5 * sin(q.y * 1.3 + seed * 9.0)), q.y * (0.86 + 0.3 * seed) + 0.1 * sin(q.x * 3.0 + seed * 7.0));
        vec3 eye = normalize(vW - cameraPosition); vec3 r = reflect(eye, vN);
        float a = atan(r.x, r.z) * 1.9 + bend * 1.4; float y = r.y * 2.0 + b.y * 0.16;
        vec3 col = mix(vec3(0.035, 0.016, 0.06), vec3(0.16, 0.06, 0.17), smoothstep(-0.3, 0.9, y + 0.2 * vn(vec2(a * 2.0, y * 3.0))));
        // Canvas stripes of the walls across the way, and the lamps in rows.
        col = mix(col, vec3(0.24, 0.17, 0.13), 0.5 * step(0.5, fract(a * 1.5)) * smoothstep(0.1, 0.5, y) * smoothstep(1.3, 0.7, y));
        vec2 c = vec2(a * 5.0, y * 3.4 + 0.3 * sin(a * 3.0)); vec2 id = floor(c); vec2 f = fract(c) - 0.5; float on = step(0.52, h21(id + floor(seed * 50.0))); float l = length(f * vec2(1.0, 0.62)); col += vec3(1.0, 0.66, 0.26) * on * (smoothstep(0.2, 0.05, l) + 0.24 * smoothstep(0.5, 0.0, l));
        // Somebody. They breathe; now and then they are nearer.
        float near_ = 0.84 + 0.16 * sin(uTime * 0.21 + seed * 31.0); float sway = 0.07 * sin(uTime * 0.6 + seed * 11.0); vec2 s = vec2(b.x - sway + (seed - 0.5) * 0.5, b.y + 0.1) / near_; float d = body(s); float who = smoothstep(0.05, -0.05, d) * step(0.24, seed);
        col = mix(col, vec3(0.012, 0.008, 0.022), who * 0.9); vec2 e = vec2(abs(s.x) - 0.06, s.y - 1.66); float wink = step(0.06, fract(uTime * 0.13 + seed * 5.0)); col += vec3(1.0, 0.84, 0.5) * who * smoothstep(0.035, 0.012, length(e)) * wink * 1.4; col += vec3(0.7, 0.25, 0.16) * smoothstep(0.05, 0.0, abs(d)) * step(0.24, seed) * 0.22;
        // The silver going at the edges, and the sheen across it.
        col += vec3(0.3, 0.34, 0.44) * pow(max(1.0 - abs(dot(eye, vN)), 0.0), 3.0) * 0.6; col += vec3(0.5, 0.55, 0.7) * smoothstep(0.04, 0.0, abs(fract((q.x + q.y * 0.5) * 0.28 + seed) - 0.5) - 0.03) * 0.07;
        float spot = vn(q * 5.0 + seed * 40.0) * 0.6 + vn(q * 14.0) * 0.4; col = mix(col, vec3(0.05, 0.035, 0.03), smoothstep(0.66, 0.82, spot) * 0.6);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}
/** A glass `hw` metres half across, standing in gilt on two feet and silvered on both sides; `seed` how it bends, `broken` one that has been. */
export function buildBentMirror(hw = 3, seed = 1, time = null, { broken = false } = {}) {
  const [K, G] = trio(seed * 47 + 12);
  const H = 3.5;
  const c = [GILT, 0x7a7a88, GILT, PLUM[2]][seed % 4];
  const hi = [GILT_HI, 0xa0a0b0, GILT_HI, 0x7c5a98][seed % 4];
  // A frame like a wave that has set.
  const path = [[-hw, 0.35], ...along((t) => [-hw - Math.sin(t * 6.28) * 0.1, 0.35 + t * (H - 0.35)], 6).slice(1), ...along((t) => [-hw + t * 2 * hw, H + Math.sin(t * Math.PI) * 0.55 + Math.sin(t * Math.PI * 4) * 0.08], 10).slice(1), ...along((t) => [hw + Math.sin(t * 6.28) * 0.1, H - t * (H - 0.35)], 6).slice(1)];
  const ring = [...path, [0, 0.35]];
  limb(K, [...path, path[0]].map(([x, y]) => [x, y, 0]), (t, q) => 0.17 + 0.05 * Math.cos(q * 2), c, { sides: 7, up: [0, 0, 1], stuff: SKIN.BRASS });
  for (const s of [-1, 1]) {
    K.in([0, 0, 0], s > 0 ? 0 : Math.PI, () => { for (const t of [-1, 1]) { scroll(K, t * 0.55, H + 0.95, 0.06, 0.45, { turn: -t, from: t > 0 ? Math.PI : 0, c: hi, r: 0.13 }); scroll(K, t * (hw - 0.05), 0.5, 0.14, 0.3, { turn: t, from: Math.PI / 2, c: hi, r: 0.14 }); } starOn(K, 0, H + 0.78, 0.12, 0.3, hi); });
    loft(K, [rect(0.5, 1.15, 0, 0.08, s * hw * 0.8), rect(0.44, 1.0, 0.14, 0.08, s * hw * 0.8), rect(0.26, 0.36, 0.42, 0.05, s * hw * 0.8)], [c, hi][s > 0 ? 0 : 1], { stuff: SKIN.BRASS });
    K.orb([s * (hw + 0.06), H + 0.05, 0], 0.2, hi, { rows: 5, sides: 8, stuff: SKIN.BRASS });
  }
  bulbs(K, G, path.slice(7, 16).map(([x, y]) => [x, y, 0.2]), { r: 0.06, d: [0, 0, 1], seed });
  // The glass itself, both faces: in the shader `aGlass` is how far across and up it is, and how it bends.
  const pos = [];
  const nor = [];
  const gls = [];
  const idx = [];
  const bend = (r1(seed, 3, 3) * 0.98 + 0.01);
  for (const s of [1, -1]) {
    const base = pos.length / 3;
    const pts = [[0, H * 0.5], ...ring];
    for (const [x, y] of pts) { pos.push(x, y, s * 0.06); nor.push(0, 0, s); gls.push(x * s, y, s > 0 ? bend : 1 - bend); }
    for (let k = 1; k < pts.length; k++) { const j = k === pts.length - 1 ? 1 : k + 1; if (broken && r1(seed, k, 8) > 0.6) continue; idx.push(base, base + (s > 0 ? j : k), base + (s > 0 ? k : j)); }
  }
  if (broken) { K.box(-hw * 0.96, 0.4, -0.03, hw * 0.96, H - 0.1, 0.03, INK, { stuff: SKIN.WOOD }); for (let k = 0; k < 7; k++) K.crystal([(r1(seed, k, 1) - 0.5) * hw * 1.6, 0.02, 0.5 + r1(seed, k, 2) * 0.6], [r1(seed, k, 3) - 0.5, 0.3, r1(seed, k, 4) - 0.5], 0.4, 0.08, MOON_GLASS, { sides: 3, seed: k }); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aGlass', new THREE.Float32BufferAttribute(gls, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return [...pieces(K, G), ...(time ? [{ kind: 'solid', geo, mat: mirrorGlass(time) }] : [])];
}

/* ------------------------------------------------------------------ the Penny Arcade ------------------------------------------------------------------ */

const MACHINES = ['FATES', 'CLAW', 'KISSES', 'WHAT YOU DID'];
/** A penny machine 3 by 2.2: `kind` 0 a hand that turns cards, 1 a claw over a heap of prizes, 2 a dial that says how you kiss, 3 a peepshow with a horn to listen at. */
export function buildPennyMachine(kind = 0) {
  const [K, G] = trio(2601 + kind * 9);
  const c = [PLUM, TEAL, RED, [NAVY, NAVY, NAVY]][kind];
  const W = 1.3;
  loft(K, [rect(2.9, 2.2, 0), rect(2.9, 2.2, 0.16), rect(2.66, 1.96, 0.22), rect(2.6, 1.9, 1.15), rect(2.9, 2.2, 1.24), rect(2.8, 2.1, 1.34)], (b) => [GILT_LO, GILT, c[0], GILT, GILT_HI][b], { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) for (const z of [-1, 1]) K.rod([s * W, 1.34, z * 0.95], [s * W, 2.7, z * 0.95], 0.07, GILT_HI, { sides: 7, stuff: SKIN.BRASS });
  K.box(-W, 1.34, -0.98, W, 2.7, -0.86, shade(c[1], 0.8), { stuff: SKIN.WOOD });
  G.box(-W + 0.1, 2.58, -0.84, W - 0.1, 2.66, 0.8, BULB);
  loft(K, [rect(2.9, 2.2, 2.7), rect(3.1, 2.4, 2.82), rect(2.9, 2.2, 2.9), rect(2.2, 1.5, 3.3, 0.2), rect(1.2, 0.7, 3.5, 0.1)], (b, j) => [GILT_HI, GILT, redCream(j + b), c[2]][b], { stuff: SKIN.WOOD, ends: 'ab' });
  finial(K, [0, 3.48, 0], 1);
  both(K, G, [0, 2.98, 1.1], { pitch: -0.3 }, () => { K.box(-1.25, -0.02, -0.05, 1.25, 0.46, 0.04, INK, { stuff: SKIN.WOOD }); sign(G, MACHINES[kind], 0, 0.22, 0.04, MACHINES[kind].length > 8 ? 0.03 : 0.046, [PINK, MINT, PINK, BULB][kind], { deep: 0.02, stuff: SKIN.BARE }); });
  bulbs(K, G, along((t) => [-1.45 + t * 2.9, 2.84, 1.2], 9), { r: 0.055, d: [0, 0, 1], seed: kind + 2 });
  // The slot, the plate round it, the drawer.
  K.box(-0.3, 0.5, 0.95, 0.3, 1.0, 1.01, BRASS, { stuff: SKIN.BRASS }); K.box(-0.02, 0.68, 1.01, 0.02, 0.86, 1.02, INK, { stuff: SKIN.DARK }); sign(K, '1D', 0, 0.58, 1.01, 0.014, INK, { deep: 0.006 });
  for (const s of [-1, 1]) scroll(K, s * 0.78, 0.72, 1.0, 0.28, { turn: s, from: s > 0 ? 0 : Math.PI });
  if (kind === 0) {
    for (const s of [-1, 1]) { limb(K, [[s * 0.5, 1.34, -0.2], [s * 0.46, 1.6, 0.1], [s * 0.36, 1.62, 0.42]], (t) => 0.15 - t * 0.08, PLUM[2], { sides: 7, stuff: SKIN.CLOTH }); K.in([s * 0.34, 1.6, 0.5], s * -0.3, () => { blobby(K, [0, 0, 0], [0.09, 0.04, 0.12], 0xa88468, { rows: 4, sides: 7, stuff: SKIN.WOOD }); for (let f = 0; f < 4; f++) K.rod([-0.06 + f * 0.04, 0, 0.1], [-0.08 + f * 0.05, -0.03, 0.26], 0.017, 0xa88468, { sides: 5, stuff: SKIN.WOOD }); }); }
    for (let k = 0; k < 7; k++) K.in([-0.6 + k * 0.2, 1.36, 0.72 - Math.abs(k - 3) * 0.05], { yaw: (3 - k) * 0.12, pitch: -0.1 }, () => { K.box(-0.09, 0, -0.14, 0.09, 0.012, 0.14, k % 2 ? CREAM[0] : RED[0], { stuff: SKIN.PLASTER }); });
    G.orb([0, 1.78, -0.1], 0.27, 0x9a6ae0, { rows: 7, sides: 12 }); K.turn([0, 1.34, -0.1], 'y', [[0.24, 0], [0.16, 0.1, GILT_HI, SKIN.BRASS], [0.2, 0.2, GILT_HI, SKIN.BRASS]], { sides: 10 });
  } else if (kind === 1) {
    for (let k = 0; k < 22; k++) { const t = [0x9c2c44, 0x2c7c86, 0xa87428, 0x6c3c88, WHITE][k % 5]; blobby(K, [(r1(1, k, 1) - 0.5) * 2.1, 1.42 + r1(1, k, 2) * 0.24, (r1(1, k, 3) - 0.5) * 1.4], 0.15 + r1(1, k, 4) * 0.06, t, { rows: 4, sides: 7, stuff: k % 2 ? SKIN.CLOTH : SKIN.ICE }); }
    K.rod([0.1, 2.58, 0], [0.1, 2.2, 0], 0.03, IRON_HI, { sides: 6, stuff: SKIN.IRON }); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; limb(K, [[0.1, 2.2, 0], [0.1 + Math.cos(a) * 0.24, 2.1, Math.sin(a) * 0.24], [0.1 + Math.cos(a) * 0.2, 1.9, Math.sin(a) * 0.2], [0.1 + Math.cos(a) * 0.08, 1.82, Math.sin(a) * 0.08]], 0.03, IRON_HI, { sides: 5, stuff: SKIN.IRON }); }
  } else if (kind === 2) {
    K.disc([0, 2.0, -0.8], 'z', 0.58, CREAM[2], { sides: 20, stuff: SKIN.PLASTER }); for (let k = 0; k < 7; k++) { const a = Math.PI * (k / 6); K.in([Math.cos(a) * 0.46, 1.96 + Math.sin(a) * 0.46, -0.78], a - Math.PI / 2, () => K.box(-0.04, -0.04, 0, 0.04, 0.04, 0.02, [TEAL[0], TEAL[0], 0x3c6c34, 0x8a7a28, 0x94581c, RED[2], 0xa02424][6 - k], { stuff: SKIN.WOOD })); } K.bar([0, 1.94, -0.76], [-0.34, 2.2, -0.74], 0.03, 0.02, INK, { stuff: SKIN.IRON });
    for (const s of [-1, 1]) blobby(G, [s * 0.16, 1.62, 0], [0.24, 0.1, 0.16], 0xd8285a, { rows: 5, sides: 9 });
    for (const s of [-1, 1]) { K.rod([s * 0.9, 1.34, 0.4], [s * 0.9, 1.7, 0.4], 0.03, BRASS, { sides: 6, stuff: SKIN.BRASS }); K.rod([s * 0.9 - 0.16, 1.7, 0.4], [s * 0.9 + 0.16, 1.7, 0.4], 0.05, RED[2], { sides: 7, stuff: SKIN.WOOD }); }
  } else {
    K.box(-0.9, 1.34, -0.8, 0.9, 2.3, 0.4, shade(NAVY, 1.2), { stuff: SKIN.WOOD }); for (const s of [-1, 1]) { K.turn([s * 0.26, 1.9, 0.4], 'z', [[0.2, 0], [0.22, 0.16, BRASS, SKIN.BRASS], [0.16, 0.18, BRASS, SKIN.BRASS]], { sides: 12 }); G.disc([s * 0.26, 1.9, 0.5], 'z', 0.15, 0xf0c878, { sides: 10 }); }
    K.turn([0.95, 1.7, 0.1], [0.5, 0.45, 0.75], [[0.05, 0], [0.08, 0.3, BRASS, SKIN.BRASS], [0.2, 0.62, GILT_HI, SKIN.BRASS], [0.34, 0.74, GILT_HI, SKIN.BRASS], [0.1, 0.5, INK, SKIN.DARK]], { sides: 12, inside: true });
  }
  return pieces(K, G);
}
/** Coin in heaps and bags, and a stool somebody sat on till morning did not come. */
export function buildPennies(seed = 1) {
  const [K] = trio(seed * 53 + 13);
  sack(K, { r: 0.3, h: 0.56, cloth: PLUM[2], tie: GILT, seed });
  for (let k = 0; k < 26; k++) { const a = r1(seed, k, 1) * TAU; const q = 0.28 + r1(seed, k, 2) * 0.62; K.in([Math.cos(a) * q, 0.01 + r1(seed, k, 5) * 0.05, Math.sin(a) * q], { yaw: k, pitch: r1(seed, k, 3) * 0.5 }, () => K.turn([0, 0, 0], 'y', [[0.07, 0], [0.07, 0.016, k % 3 ? 0x8e5230 : GILT_HI, SKIN.BRASS], [0, 0.016, k % 3 ? 0x8e5230 : GILT_HI, SKIN.BRASS]], { sides: 8 })); }
  for (let k = 0; k < 5; k++) K.turn([0.55 + (k % 2) * 0.16, 0, -0.1 + k * 0.1], 'y', [[0.07, 0], [0.07, 0.08 + k * 0.05, (j) => (j % 2 ? 0x8e5230 : 0x7c4626), SKIN.BRASS], [0, 0.08 + k * 0.05, 0xb47444, SKIN.BRASS]], { sides: 8 });
  return pieces(K);
}

/* ------------------------------------------------------------------ the High Wire ------------------------------------------------------------------ */

/** How high the wire is over the floor. */
export const WIRE_Y = 9.2;
/** A mast of it: a ladder up, a platform with a rail, a drum of a light that is not lit, and a crown of flags. `yaw` turns its platform to the wire (+z). */
export function buildWireMast(seed = 1) {
  const [K, G] = trio(seed * 59 + 14);
  K.turn([0, 0, 0], 'y', [[1.1, 0], [1.1, 0.24, GILT_LO, SKIN.IRON], [0.9, 0.3, RED[0], SKIN.WOOD], [0.8, 0.9, RED[0], SKIN.WOOD], [0.9, 0.98, GILT_HI, SKIN.BRASS], [0.3, 1.1, GILT, SKIN.BRASS]], { sides: 12 });
  barber(K, 0, 0, 1, WIRE_Y + 3, 0.24, RED[2], CREAM[1], { turns: 7 });
  for (const s of [-1, 1]) K.rod([s * 0.24, 0.9, -0.34], [s * 0.24, WIRE_Y, -0.34], 0.03, PALE[1], { sides: 5, stuff: SKIN.ROPE });
  for (let y = 1.3; y < WIRE_Y; y += 0.42) K.rod([-0.24, y, -0.34], [0.24, y, -0.34], 0.025, PALE[0], { sides: 5, stuff: SKIN.WOOD });
  K.turn([0, WIRE_Y - 0.14, 0.3], 'y', [[0, -0.5], [0.3, -0.3, GILT, SKIN.BRASS], [1.0, 0, GILT_HI, SKIN.BRASS], [1.0, 0.12, GILT_HI, SKIN.BRASS], [0, 0.12, PALE[1], SKIN.WOOD]], { sides: 14 });
  for (let k = 0; k < 7; k++) { const a = Math.PI * (0.72 + (k / 6) * 1.56); K.rod([Math.cos(a) * 0.92, WIRE_Y, 0.3 + Math.sin(a) * 0.92], [Math.cos(a) * 0.92, WIRE_Y + 0.9, 0.3 + Math.sin(a) * 0.92], 0.022, GILT_HI, { sides: 5, stuff: SKIN.BRASS }); if (k) { const b = Math.PI * (0.72 + ((k - 1) / 6) * 1.56); K.rod([Math.cos(a) * 0.92, WIRE_Y + 0.9, 0.3 + Math.sin(a) * 0.92], [Math.cos(b) * 0.92, WIRE_Y + 0.9, 0.3 + Math.sin(b) * 0.92], 0.03, VELVET[2], { sides: 5, stuff: SKIN.ROPE }); } }
  bulbs(K, G, along((t) => [Math.cos(t * TAU) * 1.02, WIRE_Y - 0.1, 0.3 + Math.sin(t * TAU) * 1.02], 14).slice(0, -1), { r: 0.075, d: [0, -1, 0], seed });
  finial(K, [0, WIRE_Y + 3, 0], 1.8);
  for (const k of [0, 1]) K.in([0, WIRE_Y + 2.7 - k * 0.6, 0], k * 2 + seed, () => pennant(K, { len: 1.5, h: 0.5, color: k ? CREAM[0] : RED[0], trim: GILT, seed: seed + k }));
  return pieces(K, G);
}
/** The wire from the origin to (0, 0, len), with the sag it has always had. */
export function buildWire(len) {
  const [K] = trio(2701);
  K.line(sag([0, 0, 0], [0, 0, len], 0.24, 10), 0.03, IRON_HI, { sides: 4, stuff: SKIN.IRON });
  return pieces(K);
}
/** A little tin person on one wheel with a parasol, as the wire's own machine: y 0 is the wire, and it looks along +z. */
export function buildWireRider() {
  const [K, G] = trio(2711);
  K.in([0, 0.34, 0], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.34, wide: 0.06, spokes: 8, wood: GILT, tyre: IRON }));
  for (const s of [-1, 1]) { K.bar([s * 0.07, 0.34, 0], [s * 0.05, 0.9, -0.03], 0.035, 0.035, RED[0], { stuff: SKIN.IRON }); limb(K, [[s * 0.08, 0.98, 0], [s * 0.1, 0.8, 0.26], [s * 0.1, 0.44 + s * 0.1, 0.12 + s * 0.06]], 0.045, NAVY, { sides: 6, stuff: SKIN.IRON }); }
  K.turn([0, 0.92, 0], 'y', [[0.1, 0], [0.14, 0.1, RED[0], SKIN.IRON], [0.1, 0.3, CREAM[0], SKIN.IRON], [0.16, 0.5, RED[0], SKIN.IRON], [0.05, 0.6, RED[0], SKIN.IRON]], { sides: 10 });
  K.orb([0, 1.64, 0.02], 0.14, WHITE, { rows: 6, sides: 9, stuff: SKIN.IRON }); for (const s of [-1, 1]) K.orb([s * 0.08, 1.62, 0.13], 0.03, 0xa04858, { rows: 3, sides: 5, stuff: SKIN.IRON });
  K.turn([0, 1.72, 0], 'y', [[0.16, 0], [0.11, 0.06, RED[0], SKIN.CLOTH], [0, 0.34, RED[0], SKIN.CLOTH]], { sides: 9 }); K.orb([0, 2.07, 0], 0.04, GILT_HI, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  limb(K, [[0.14, 1.4, 0], [0.42, 1.3, 0.05], [0.56, 1.5, 0.08]], 0.04, RED[0], { sides: 6, stuff: SKIN.IRON }); limb(K, [[-0.14, 1.4, 0], [-0.4, 1.36, 0], [-0.62, 1.4, 0.04]], 0.04, RED[0], { sides: 6, stuff: SKIN.IRON });
  K.rod([0.56, 1.3, 0.08], [0.56, 2.4, 0.08], 0.016, GILT, { sides: 5, stuff: SKIN.BRASS }); canopy(K, { n: 10, r: 0.6, y0: 2.1, y1: 2.42, coat: tealCream, hem: 0.08, dip: 0, at: [0.56, 0, 0.08] });
  K.turn([-0.0, 1.16, -0.16], [0, 0, -1], [[0.02, 0], [0.02, 0.12, GILT_HI, SKIN.BRASS], [0.1, 0.13, GILT_HI, SKIN.BRASS], [0.1, 0.17, GILT_HI, SKIN.BRASS], [0, 0.17, GILT_HI, SKIN.BRASS]], { sides: 6 });
  return pieces(K, G);
}
/** A trapeze hung from the origin: ropes `len` long and a bar. */
export function buildTrapeze(len = 7) {
  const [K, G] = trio(2721);
  for (const s of [-1, 1]) { K.line([[s * 0.45, 0, 0], [s * 0.42, -len, 0]], 0.022, VELVET[2], { sides: 4 }); bulbs(K, G, along((t) => [s * 0.44, -len * t, 0], 8).slice(1), { r: 0.045, d: [s, 0, 0], seed: 5 + s }); }
  K.rod([-0.56, -len, 0], [0.56, -len, 0], 0.035, GILT_HI, { sides: 7, stuff: SKIN.BRASS });
  return pieces(K, G);
}
/** A trampoline nobody has mended, or a stack of hoops and clubs: what the flyers left about. */
export function buildFlyersGoods(seed = 1) {
  const [K, G] = trio(seed * 61 + 15);
  if (seed % 2) { const n = 14; for (let k = 0; k < n; k++) { const [a, b] = [polar((k / n) * TAU, 1.3, 0.6), polar(((k + 1) / n) * TAU, 1.3, 0.6)]; K.bar(a, b, 0.09, 0.09, TEAL[0], { stuff: SKIN.IRON }); K.line([go(a, [0, 0, 0], 0), [a[0] * 0.78, 0.54, a[2] * 0.78]], 0.012, IRON_HI, { sides: 3, stuff: SKIN.IRON }); if (k % 3 === 0) K.rod(a, [a[0] * 1.05, 0, a[2] * 1.05], 0.05, IRON, { sides: 6, stuff: SKIN.IRON }); } shell(K, n, 2, (i, j) => polar(((i % n) / n) * TAU, [1.02, 0.5, 0][j], [0.54, 0.46, 0.42][j]), (i, j) => ((i % n) === 3 ? null : striped(PLUM, TEAL)(i)), { wrap: true, stuff: SKIN.CLOTH }); } else { K.turn([0, 0, 0], 'y', [[0.55, 0], [0.55, 0.5, (j) => (j % 2 ? RED[0] : CREAM[0]), SKIN.WOOD], [0.6, 0.54, GILT_HI, SKIN.BRASS], [0.5, 0.56, INK, SKIN.DARK], [0, 0.4, INK, SKIN.DARK]], { sides: 12 }); for (let k = 0; k < 6; k++) { const a = k * 1.05; limb(K, [[Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0.8, Math.sin(a) * 0.32], [Math.cos(a) * 0.44, 1.24, Math.sin(a) * 0.44]], (t) => 0.03 + Math.sin(t * 2.7) * 0.06, [WHITE, RED[2], TEAL[2]][k % 3], { sides: 7, stuff: SKIN.WOOD, capB: GILT }); } K.in([0.9, 0, 0.3], 0.3, () => ropeCoil(K, { r: 0.34, color: ROPE })); }
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the Big Top ------------------------------------------------------------------ */

/** A king pole, sixteen metres: what the whole night hangs from. */
export function buildKingPole(seed = 1, { h = 16 } = {}) {
  const [K, G] = trio(seed * 67 + 16);
  K.turn([0, 0, 0], 'y', [[1.25, 0], [1.25, 0.3, GILT_LO, SKIN.IRON], [1.05, 0.38, GILT, SKIN.BRASS], [0.94, 1.3, (j) => (j % 2 ? RED[0] : PLUM[0]), SKIN.WOOD], [1.1, 1.4, GILT_HI, SKIN.BRASS], [1.06, 1.54, GILT_HI, SKIN.BRASS], [0.46, 1.7, GILT, SKIN.BRASS]], { sides: 12 });
  barber(K, 0, 0, 1.6, h, 0.36, RED[seed % 3], CREAM[1], { turns: 7, sides: 14 });
  for (const y of [4.6, 9]) { K.turn([0, y, 0], 'y', [[0.36, -0.2], [0.5, -0.12, GILT_HI, SKIN.BRASS], [0.5, 0.12, GILT_HI, SKIN.BRASS], [0.36, 0.2, GILT_HI, SKIN.BRASS]], { sides: 12 }); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; const d = [Math.cos(a), 0, Math.sin(a)]; bulb(K, G, go([0, y, 0], d, 0.5), k + y, { r: 0.1, d, seed }); } }
  // Flags on the slant, and a drum of rope.
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + seed; K.bar([0, 5.2, 0], [Math.cos(a) * 1.2, 6.2, Math.sin(a) * 1.2], 0.05, 0.05, GILT, { stuff: SKIN.BRASS }); K.in([Math.cos(a) * 1.2, 6.1, Math.sin(a) * 1.2], -a, () => pennant(K, { len: 0.9, h: 0.5, color: [RED, TEAL, PLUM][k][2], trim: GILT, seed: seed + k })); }
  lash(K, [0, 2.3, 0], UP, 0.38, 6, { color: ROPE, thick: 0.05 });
  return pieces(K, G);
}
const FACES = [0xa87c5c, 0x8a6044, 0xb08c70, 0x6c4a34];
/** A bank of benches 6 across with a house full of people painted on board: they have been clapping since it began. `bow` bends it to the ring. */
export function buildStands(seed = 1, { w = 6, bow = 0.06 } = {}) {
  const [K, G] = trio(seed * 71 + 17);
  for (let t = 0; t < 3; t++) {
    const z = -t * 0.72;
    const y = 0.5 + t * 0.62;
    const n = 9;
    K.box(-w / 2, 0, z - 0.36, w / 2, y, z + 0.36, t % 2 ? PLUM[1] : RED[1], { stuff: SKIN.WOOD }); K.box(-w / 2 - 0.05, y, z - 0.4, w / 2 + 0.05, y + 0.07, z + 0.4, PALE[t % 3], { stuff: SKIN.WOOD });
    for (let k = 0; k < n; k++) {
      const x = -w / 2 + ((k + 0.5) * w) / n + (r1(seed, k, t) - 0.5) * 0.12;
      if (r1(seed, k, t + 9) < 0.12) continue;
      const s = 0.92 + r1(seed, k, t + 3) * 0.2;
      const coat = [RED[0], TEAL[0], PLUM[2], GILT, NAVY, 0x3c5c34, 0x7a4a6c][Math.floor(r1(seed, k, t + 20) * 7)];
      const skin = FACES[Math.floor(r1(seed, k, t + 30) * 4)];
      const flat = (pts, c, o = 0) => { K.face(pts.map(([a, b]) => [x + a * s, y + 0.07 + b * s, z + o]), [0, 0, 1], c, { stuff: SKIN.WOOD }); };
      const hands = r1(seed, k, t + 40);
      flat([[-0.24, 0], [0.24, 0], [0.26, 0.5], [0.14, 0.66], [-0.14, 0.66], [-0.26, 0.5]], coat);
      K.face([[0.26, 0.5], [0.24, 0], [-0.24, 0], [-0.26, 0.5]].map(([a, b]) => [x + a * s, y + 0.07 + b * s, z - 0.03]), [0, 0, -1], WOOD[0], { stuff: SKIN.WOOD });
      flat(Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU) * 0.15, 0.82 + Math.sin((i / 10) * TAU) * 0.18]), skin, 0.01);
      for (const e of [-1, 1]) { flat([[e * 0.06 - 0.025, 0.85], [e * 0.06 + 0.025, 0.85], [e * 0.06 + 0.025, 0.9], [e * 0.06 - 0.025, 0.9]], INK, 0.018); if (hands > 0.3) flat([[e * 0.16, 0.34], [e * 0.24, 0.3], [e * 0.1, 0.6 + hands * 0.2], [e * 0.02, 0.56 + hands * 0.2]], skin, 0.03); }
      // All of them are smiling, and all of them the same smile.
      flat([[-0.07, 0.76], [0.07, 0.76], [0.04, 0.72], [-0.04, 0.72]], WHITE, 0.018);
      const hat = r1(seed, k, t + 50);
      if (hat > 0.66) flat([[-0.2, 0.94], [0.2, 0.94], [0.2, 0.97], [0.13, 0.97], [0.12, 1.2], [-0.12, 1.2], [-0.13, 0.97], [-0.2, 0.97]], INK, 0.02); else if (hat > 0.33) flat([[-0.17, 0.84], [-0.13, 1.0], [0, 1.06], [0.13, 1.0], [0.17, 0.84], [0.1, 0.96], [-0.1, 0.96]], [0x4a2c18, 0xa4742c, 0x2a2030][k % 3], 0.02); else flat([[-0.13, 0.94], [0.13, 0.94], [0, 1.26]], [RED[2], MINT_DULL][k % 2], 0.02);
    }
  }
  K.in([0, 0, 0], 0, () => { for (let k = 0; k < 8; k++) { const x = -w / 2 + ((k + 0.5) * w) / 8; K.cloth(4, 1, (i, j) => [x + (i / 4 - 0.5) * (w / 8), 0.56 - j * (0.16 + Math.sin((i / 4) * Math.PI) * 0.22), 0.42], redCream(k), { out: [0, 0, 1] }); } });
  bulbs(K, G, along((t) => [-w / 2 + t * w, 0.58, 0.44], 12), { r: 0.06, d: [0, 0, 1], seed });
  return pieces(K, G);
}
const MINT_DULL = 0x2c7c6c;
/** The cannon they fire somebody out of at the end, its mouth to +z and up; stars down it. */
export function buildShowCannon() {
  const [K, G] = trio(2801);
  for (const s of [-1, 1]) K.in([s * 0.82, 0.8, -0.2], { yaw: Math.PI / 2 }, () => wheel(K, { r: 0.8, wide: 0.16, spokes: 10, wood: RED[2], tyre: GILT }));
  K.rod([-0.9, 0.8, -0.2], [0.9, 0.8, -0.2], 0.09, IRON, { sides: 8, stuff: SKIN.IRON });
  const d = [0, 0.46, 0.89];
  K.turn(go([0, 1.25, 0], d, -1.3), d, [[0, -0.2], [0.34, -0.08, GILT_HI, SKIN.BRASS], [0.58, 0.14, GILT, SKIN.BRASS], [0.6, 0.3, GILT_HI, SKIN.BRASS], [0.56, 0.36, NAVY, SKIN.WOOD], [0.48, 2.5, NAVY, SKIN.WOOD], [0.56, 2.56, GILT_HI, SKIN.BRASS], [0.6, 2.84, GILT_HI, SKIN.BRASS], [0.44, 2.86, GILT, SKIN.BRASS], [0.4, 1.9, INK, SKIN.DARK]], { sides: 16, inside: true });
  for (let k = 0; k < 3; k++) { const c = go([0, 1.25, 0], d, -0.5 + k * 0.72); const u = [0, 0.89, -0.46]; K.face(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2; const q = i % 2 ? 0.09 : 0.24; return go(go(go(c, [1, 0, 0], Math.cos(a) * q), d, Math.sin(a) * q), u, 0.55 - Math.abs(Math.cos(a) * q) * 0.24); }), u, GILT_HI, { stuff: SKIN.BRASS }); }
  K.bar([0, 0.9, -0.4], [0, 0.1, -2], 0.24, 0.2, RED[0], { stuff: SKIN.WOOD });
  G.orb(go(go([0, 1.25, 0], d, -1.1), [0, 0.89, -0.46], 0.66), 0.07, 0xff8a3a, { rows: 3, sides: 6 });
  return pieces(K, G);
}
/** The round of cloth over the ring: eight swags from a hub over its middle out to the poles, and the great lamp. Hung from the origin; `r` to the poles. */
export function buildBigCanopy(r = 27.4, n = 8, spin = TAU / 16) {
  const [K, G] = trio(2811);
  const hub = 2.2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + spin;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const s = [-d[2], 0, d[0]];
    // A long tongue of canvas in three stripes, bellied between the hub and the head of its pole.
    K.cloth(6, 12, (i, j) => { const t = j / 12; const q = hub + t * (r - hub); const w = (0.7 + Math.sin(t * Math.PI) * 1.7) * (i / 6 - 0.5) * 2; return go(go([0, 1 - Math.sin(t * Math.PI) * 2.8 - t * 1.2 - Math.abs(i / 6 - 0.5) * 1.1, 0], d, q), s, w); }, (i, j) => (i === 0 || i === 5 ? GILT : i % 2 ? CREAM[1] : [RED, PLUM][k % 2][0]), { out: [0, -1, 0], thin: 0.02 });
    bulbs(K, G, along((t) => { const q = hub + t * (r - hub); return go([0, 0.9 - Math.sin(t * Math.PI) * 2.8 - t * 1.2, 0], d, q); }, 16), { r: 0.13, d: [0, -1, 0], seed: k + 3 });
  }
  K.turn([0, 0, 0], 'y', [[0, -1.9], [0.4, -1.7, GILT_HI, SKIN.BRASS], [0.5, -1.3, GILT, SKIN.BRASS], [1.9, -0.5, GILT_HI, SKIN.BRASS], [2.4, 0.3, GILT, SKIN.BRASS], [2.3, 1.2, RED[0], SKIN.CLOTH], [0, 2.4, RED[0], SKIN.CLOTH]], { sides: 18 });
  for (let j = 0; j < 2; j++) for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; const q = j ? 2.4 : 1.5; G.orb([Math.cos(a) * q, j ? 0.1 : -0.9, Math.sin(a) * q], 0.17, k % 5 === 2 ? 0x6a5030 : BULB_HI, { rows: 4, sides: 6 }); }
  return pieces(K, G);
}
/** A limelight on a stand: a brass drum with a lens, looking along +z and down. */
export function buildLimelight() {
  const [K, G] = trio(2821);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; K.bar([0, 1.5, 0], [Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55], 0.06, 0.06, IRON, { stuff: SKIN.IRON }); }
  both(K, G, [0, 1.75, 0], { pitch: 0.25 }, () => { K.turn([0, 0, -0.45], 'z', [[0, 0], [0.3, 0.03, BRASS, SKIN.BRASS], [0.34, 0.6, BRASS, SKIN.BRASS], [0.42, 0.82, GILT_HI, SKIN.BRASS], [0.36, 0.84, GILT_HI, SKIN.BRASS]], { sides: 14 }); G.disc([0, 0, 0.36], 'z', 0.36, 0xfff0c8, { sides: 14 }); K.turn([0, 0.3, -0.1], 'y', [[0.1, 0], [0.1, 0.24, IRON, SKIN.IRON], [0.16, 0.3, IRON, SKIN.IRON], [0, 0.34, IRON, SKIN.IRON]], { sides: 8 }); });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the wagon ------------------------------------------------------------------ */

/** His wagon, 8 long: carved lions' feet, a bow roof, its side let down as a stage, and the lit room in it. */
export function buildShowWagon() {
  const [K, G] = trio(2901);
  const [L, D] = [4, 1.5];
  for (const x of [-2.6, 2.6]) for (const z of [-1.5, 1.5]) K.in([x, 0.85, z], 0, () => { wheel(K, { r: 0.85, wide: 0.16, spokes: 12, wood: RED[2], tyre: IRON }); starOn(K, 0, 0, Math.sign(z) * 0.1, 0.34, GILT_HI); });
  loft(K, [rect(L * 2, D * 2, 0.95), rect(L * 2 + 0.3, D * 2 + 0.3, 1.15), rect(L * 2, D * 2, 1.3)], GILT, { stuff: SKIN.WOOD, ends: 'ab' });
  // Three walls; the near one is down.
  K.box(-L, 1.3, -D, L, 4.1, -D + 0.14, PLUM[0], { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) { K.box(s * L - (s > 0 ? 0.14 : 0), 1.3, -D, s * L + (s > 0 ? 0 : 0.14), 4.1, D, RED[0], { stuff: SKIN.WOOD }); K.in([s * (L + 0.01), 0, 0], (s * Math.PI) / 2, () => { K.turn([0, 2.7, 0], 'z', [[0.9, 0], [0.98, 0.06, GILT_HI, SKIN.BRASS], [0.9, 0.08, GILT_HI, SKIN.BRASS]], { sides: 20 }); K.disc([0, 2.7, 0.03], 'z', 0.9, NAVY, { sides: 20, stuff: SKIN.WOOD }); starOn(K, 0, 2.7, 0.05, 0.6, GILT_HI); for (const t of [-1, 1]) for (const y of [1.75, 3.65]) scroll(K, t * 1.0, y, 0.05, 0.34, { turn: t, from: t > 0 ? 0 : Math.PI }); }); barber(K, s * (L - 0.1), D - 0.05, 1.3, 4.1, 0.13, GILT_HI, GILT_LO, { stuff: SKIN.BRASS }); }
  for (let k = 0; k < 9; k++) K.box(-L + 0.14 + k * 0.86, 1.32, -D + 0.14, -L + 0.14 + k * 0.86 + 0.8, 4.0, -D + 0.17, k % 2 ? VELVET[1] : VELVET[0], { stuff: SKIN.CLOTH });
  // A bow roof in stripes, scalloped, with his name along it.
  shell(K, 16, 6, (i, j) => { const q = (j / 6 - 0.5) * 2; return [-L - 0.3 + (i / 16) * (L * 2 + 0.6), 4.1 + (1 - q * q) * 0.95, q * (D + 0.35)]; }, (i) => redCream(i), { side: 1, stuff: SKIN.CLOTH, smooth: 0.6 });
  for (const s of [-1, 1]) K.face(along((t) => [s * (L + 0.3), 4.1 + (1 - (t * 2 - 1) ** 2) * 0.95, (t * 2 - 1) * (D + 0.35)], 8), [s, 0, 0], GILT, { stuff: SKIN.WOOD });
  both(K, G, [0, 4.35, D + 0.36], 0, () => { K.box(-3.7, -0.36, -0.06, 3.7, 0.42, 0.06, NAVY, { stuff: SKIN.WOOD }); for (const y of [-0.38, 0.44]) K.box(-3.85, y - 0.05, -0.08, 3.85, y + 0.05, 0.12, GILT_HI, { stuff: SKIN.BRASS }); sign(G, 'THE MANAGEMENT', 0, 0.03, 0.06, 0.07, BULB, { deep: 0.02, stuff: SKIN.BARE }); bulbs(K, G, along((t) => [-3.8 + t * 7.6, 0.56, 0], 24), { r: 0.07, seed: 2 }); });
  // The side, let down for a stage, steps before it.
  K.boards([-L, 1.24, D], [L * 2, 0, 0], [0, -0.06, 1.3], 6, 0.08, PALE[1]);
  for (let k = 0; k < 3; k++) K.box(-0.9, 0, D + 1.3 + k * 0.34, 0.9, 0.9 - k * 0.3, D + 1.64 + k * 0.34, k % 2 ? RED[0] : GILT, { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.line([[s * L, 3.6, D], [s * L, 1.2, D + 1.25]], 0.03, IRON_HI, { sides: 4, stuff: SKIN.IRON });
  // In it: his desk, his chair, the ledger, lamps, trunks with other people's names on.
  K.box(-1.1, 2.0, -0.9, 1.1, 2.1, -0.2, WOOD[2], { stuff: SKIN.WOOD }); for (const s of [-1, 1]) K.box(s * 0.8 - 0.25, 1.3, -0.85, s * 0.8 + 0.25, 2.0, -0.25, WOOD[1], { stuff: SKIN.WOOD });
  K.box(-0.34, 2.1, -0.75, 0.34, 2.16, -0.3, CREAM[0], { stuff: SKIN.PLASTER }); K.rod([0.5, 2.1, -0.4], [0.62, 2.55, -0.46], 0.014, WHITE, { sides: 4, stuff: SKIN.BONE });
  for (const s of [-1, 1]) { K.turn([s * 0.85, 2.1, -0.5], 'y', [[0.12, 0], [0.04, 0.05, BRASS, SKIN.BRASS], [0.05, 0.24, BRASS, SKIN.BRASS]], { sides: 8 }); G.orb([s * 0.85, 2.46, -0.5], 0.14, BULB_HI, { rows: 5, sides: 8 }); }
  for (const [x, y, w, c] of [[-3, 1.3, 1.1, RED[1]], [2.9, 1.3, 1.2, TEAL[1]], [2.8, 1.96, 0.9, PLUM[2]]]) K.in([x, y, -0.8], (x + y) * 0.05, () => { K.box(-w / 2, 0, -0.35, w / 2, 0.64, 0.35, c, { stuff: SKIN.LEATHER }); for (const s of [-1, 1]) K.box(s * w * 0.3 - 0.05, -0.01, -0.37, s * w * 0.3 + 0.05, 0.66, 0.37, GILT, { stuff: SKIN.BRASS }); });
  return pieces(K, G);
}
/** The contract, framed, taller than a man, its last line still wet. Faces +z, its foot on y 0. */
export function buildContract() {
  const [K, G] = trio(2921);
  for (const s of [-1, 1]) { K.bar([s * 0.9, 0, 0.35], [s * 0.8, 3.1, 0], 0.14, 0.12, WOOD[1], { stuff: SKIN.WOOD }); K.bar([s * 0.5, 0, -0.9], [s * 0.3, 2.8, -0.05], 0.1, 0.1, WOOD[1], { stuff: SKIN.WOOD }); }
  both(K, G, [0, 1.95, 0.16], { pitch: -0.1 }, () => {
    K.box(-1.2, -1.4, -0.05, 1.2, 1.4, 0.02, CREAM[2], { stuff: SKIN.PLASTER });
    for (const s of [-1, 1]) { K.box(s * 1.28 - 0.14, -1.56, -0.08, s * 1.28 + 0.14, 1.56, 0.12, GILT_HI, { stuff: SKIN.BRASS }); K.box(-1.42, s * 1.5 - 0.14, -0.08, 1.42, s * 1.5 + 0.14, 0.13, GILT, { stuff: SKIN.BRASS }); for (const t of [-1, 1]) scroll(K, t * 1.28, s * 1.5, 0.16, 0.34, { turn: t * s, from: s > 0 ? 0 : Math.PI, r: 0.14 }); }
    sign(K, 'ONE NIGHT', 0, 1.08, 0.02, 0.035, INK, { deep: 0.008, stuff: SKIN.PLASTER });
    for (let k = 0; k < 11; k++) { const y = 0.72 - k * 0.12; let x = -0.95; for (let i = 0; x < 0.9; i++) { const w = 0.08 + r1(k, i, 4) * 0.2; if (x + w > 0.95) break; K.box(x, y, 0.02, x + w, y + 0.035, 0.026, INK, { stuff: SKIN.PLASTER }); x += w + 0.05; } }
    // The names of the house, and a line left for one more.
    for (let k = 0; k < 5; k++) G.line(along((t) => [-0.95 + (k % 2) * 1.0 + t * 0.7, -0.74 - Math.floor(k / 2) * 0.17 + Math.sin(t * 24 + k) * 0.03, 0.035], 14), 0.01, 0xd8344a, { sides: 3 });
    G.box(0.05, -1.14, 0.02, 0.95, -1.12, 0.03, 0xffb84a); sign(G, 'X', 0.02, -1.06, 0.02, 0.016, 0xffb84a, { deep: 0.012, stuff: SKIN.BARE });
    K.disc([-0.7, -1.1, 0.04], 'z', 0.2, 0x7a1420, { sides: 12, stuff: SKIN.BRASS }); starOn(K, -0.7, -1.1, 0.06, 0.13, 0xa02c34);
  });
  return pieces(K, G);
}
/** The clock that stands at a minute to twelve; its hands are `buildClockHands`. Faces +z. */
export function buildStoppedClock() {
  const [K, G] = trio(2931);
  loft(K, [rect(1.7, 1.1, 0), rect(1.7, 1.1, 0.3), rect(1.3, 0.8, 0.45), rect(1.2, 0.74, 2.7), rect(1.9, 1.1, 2.9), rect(1.9, 1.1, 3.06)], (b, j) => [GILT_LO, GILT, j % 2 ? PLUM[1] : PLUM[0], GILT, GILT_HI][b], { stuff: SKIN.WOOD });
  K.box(-0.36, 0.75, 0.38, 0.36, 2.45, 0.42, INK, { stuff: SKIN.DARK }); K.rod([0, 2.4, 0.44], [0.12, 1.2, 0.44], 0.02, GILT_HI, { sides: 5, stuff: SKIN.BRASS }); K.disc([0.13, 1.1, 0.46], 'z', 0.2, GILT_HI, { sides: 14, stuff: SKIN.BRASS });
  K.turn([0, 4.1, 0], 'z', [[0, -0.34], [1.12, -0.3, PLUM[0], SKIN.WOOD], [1.2, 0.26, GILT, SKIN.BRASS], [1.28, 0.38, GILT_HI, SKIN.BRASS], [1.04, 0.4, GILT_HI, SKIN.BRASS]], { sides: 24 });
  G.disc([0, 4.1, 0.34], 'z', 1.06, 0xd8b468, { sides: 24 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.bar([Math.sin(a) * 0.78, 4.1 + Math.cos(a) * 0.78, 0.36], [Math.sin(a) * 0.98, 4.1 + Math.cos(a) * 0.98, 0.36], k % 3 ? 0.05 : 0.1, 0.02, k ? INK : RED[2], { stuff: SKIN.IRON }); }
  for (const s of [-1, 1]) scroll(K, s * 0.95, 5.35, 0, 0.5, { turn: -s, from: s > 0 ? Math.PI : 0, r: 0.13 }); finial(K, [0, 5.36, 0], 1.4);
  return pieces(K, G);
}
export function buildClockHands(long = true) {
  const [K] = trio(2932);
  const l = long ? 0.92 : 0.6;
  K.face([[-0.05, -0.16, 0], [0.05, -0.16, 0], [long ? 0.045 : 0.08, l * 0.7, 0], [0, l, 0], [long ? -0.045 : -0.08, l * 0.7, 0]], [0, 0, 1], INK, { stuff: SKIN.IRON });
  return pieces(K);
}

/* ------------------------------------------------------------------ the ropes ------------------------------------------------------------------ */

/** The arch over each way: a proscenium of gilt and red boards, masks over it, `hw` to either side. */
export function buildProscenium(text = 'NEXT ACT') {
  const [K, G] = trio(3001 + text.length);
  const X = 5.1;
  for (const s of [-1, 1]) {
    loft(K, [rect(1.7, 1.7, 0, 0.1, s * X), rect(1.7, 1.7, 0.4, 0.1, s * X), rect(1.3, 1.3, 0.56, 0.1, s * X), rect(1.16, 1.16, 5.4, 0.1, s * X), rect(1.7, 1.7, 5.7, 0.1, s * X), rect(1.7, 1.7, 6, 0.1, s * X)], (b, j) => [GILT_LO, GILT, (j >> 1) % 2 ? RED[0] : PLUM[0], GILT, GILT_HI][b], { stuff: SKIN.WOOD });
    bulbs(K, G, along((t) => [s * (X - 0.36), 0.9 + t * 4.3, 0.64], 10), { r: 0.085, d: [0, 0, 1], seed: 3 + s }); bulbs(K, G, along((t) => [s * (X + 0.36), 0.9 + t * 4.3, 0.64], 10), { r: 0.085, d: [0, 0, 1], seed: 5 + s });
    for (const y of [1.6, 3, 4.4]) { starOn(K, s * X, y, 0.62, 0.26, GILT_HI); }
    finial(K, [s * X, 5.98, 0], 2.2);
  }
  // The head: a shallow bow, its board and its name.
  shell(K, 16, 3, (i, j) => { const t = i / 16; const x = (t - 0.5) * 2 * (X + 0.5); const up = Math.sin(t * Math.PI) * 0.9; return [x, [5.2, 5.2, 6.5, 6.5][j] + up, [-0.45, 0.5, 0.5, -0.45][j]]; }, (i, j) => (j === 1 ? (i % 2 ? RED[0] : RED[1]) : GILT), { side: -1, stuff: SKIN.WOOD, smooth: 0.2 });
  for (const y of [5.2, 6.5]) for (let i = 0; i < 16; i++) { const P = (t) => [(t - 0.5) * 2 * (X + 0.5), y + Math.sin(t * Math.PI) * 0.9, 0.5]; K.bar(P(i / 16), P((i + 1) / 16), 0.16, 0.16, GILT_HI, { stuff: SKIN.BRASS }); bulb(K, G, go(P((i + 0.5) / 16), [0, 0, 1], 0.08), i + y, { r: 0.1, d: [0, 0, 1], seed: 6 }); }
  both(K, G, [0, 6.75, 0.52], 0, () => { K.box(-2.5, -0.44, 0, 2.5, 0.44, 0.08, NAVY, { stuff: SKIN.WOOD }); sign(G, text, 0, 0, 0.08, Math.min(0.085, 4.4 / (text.length * 6)), BULB, { deep: 0.03, stuff: SKIN.BARE }); });
  // The two faces, one of each.
  for (const s of [-1, 1]) K.in([s * 1.1, 8.0, 0.1], { roll: s * 0.16, yaw: s * 0.2 }, () => { blobby(K, [0, 0, 0], [0.62, 0.78, 0.3], s > 0 ? GILT_HI : WHITE, { sides: 12, rows: 8, stuff: SKIN.BRASS }); for (const e of [-1, 1]) blobby(K, [e * 0.22, 0.16, 0.26], [0.13, 0.08, 0.05], INK, { rows: 3, sides: 7, stuff: SKIN.DARK }); limb(K, along((t) => [(t - 0.5) * 0.66, -0.3 + (s > 0 ? 1 : -1) * ((t - 0.5) ** 2 * 1.1 - 0.12), 0.27], 7), (t) => 0.06 * Math.sin(Math.PI * (0.15 + t * 0.7)), INK, { sides: 5, stuff: SKIN.DARK }); });
  return pieces(K, G);
}
/** Half of the curtain that is drawn across the way, 4.6 wide and hung from y 5.2, its edge at x 0; the other half is its like turned about. */
export function buildCurtain(side = 1) {
  const [K, G] = trio(3021 + side);
  const n = 22;
  K.cloth(n, 7, (i, j) => { const t = i / n; const x = side * t * 4.7; return [x, 5.4 - (j / 7) * 5.4, Math.sin(t * 44) * 0.17 * (0.6 + (j / 7) * 0.5) + Math.sin(t * 9 + j) * 0.05]; }, (i, j) => (j === 6 ? GILT_HI : i < 1 ? GILT : VELVET[i % 3]), { out: [0, 0, 1], thin: 0.05 });
  for (let k = 0; k < 15; k++) K.bar([side * (0.15 + k * 0.32), 0.02, 0.1], [side * (0.15 + k * 0.32), -0.02, 0.12], 0.1, 0.1, GILT, { stuff: SKIN.ROPE });
  return pieces(K, G);
}
/** The red rope itself on its two brass posts, across `w` metres. */
export function buildRopeLine(w = 7.6) {
  const [K, G] = trio(3031);
  const n = 4;
  for (let k = 0; k <= n; k++) { const x = -w / 2 + (k * w) / n; K.turn([x, 0, 0], 'y', [[0.3, 0], [0.28, 0.06, GILT, SKIN.BRASS], [0.06, 0.12, GILT_HI, SKIN.BRASS], [0.05, 1.05, GILT_HI, SKIN.BRASS], [0.12, 1.12, GILT_HI, SKIN.BRASS], [0.12, 1.2, GILT, SKIN.BRASS], [0, 1.32, GILT_HI, SKIN.BRASS]], { sides: 9 }); if (k) K.line(sag([x - w / n, 1.08, 0], [x, 1.08, 0], 0.34, 8), 0.055, VELVET[2], { sides: 6 }); }
  return pieces(K, G);
}
/** A turnstile with its arms, one of them lowered: the way in. */
export function buildTurnstile() {
  const [K, G] = trio(3041);
  K.box(-0.35, 0, -0.5, 0.35, 1.1, 0.5, RED[0], { stuff: SKIN.WOOD }); K.box(-0.4, 1.1, -0.55, 0.4, 1.2, 0.55, GILT_HI, { stuff: SKIN.BRASS }); K.turn([0, 1.2, 0], 'y', [[0.14, 0], [0.12, 0.2, IRON_HI, SKIN.IRON], [0, 0.26, IRON_HI, SKIN.IRON]], { sides: 9 });
  for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.5; K.rod([0, 1.3, 0], [Math.cos(a) * 0.85, 1.3, Math.sin(a) * 0.85], 0.03, IRON_HI, { sides: 6, stuff: SKIN.IRON }); }
  both(K, G, [0, 0.7, 0.5], 0, () => { K.box(-0.26, -0.16, 0, 0.26, 0.16, 0.03, CREAM[0], { stuff: SKIN.WOOD }); sign(K, 'IN', 0, 0, 0.03, 0.03, INK, { deep: 0.01 }); });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ over the gate ------------------------------------------------------------------ */

/** A corner of the big top come down in a field: a torn dome of stripes over two poles and the ropes, hollow, its mouth to +z. 24 across. */
export function buildTornTop() {
  const [K, G] = trio(3101);
  const n = 30;
  const rows = 9;
  const R = 12;
  const H = 12.5;
  // How much of each stripe has come away: the front is open, the rest is in tatters at its foot.
  const open = (i) => { const a = ((i + 0.5) / n) * TAU; const f = Math.cos(a - Math.PI / 2); return f > 0.78 ? 9 : f > 0.55 ? 4 : r1(5, i, 1) > 0.8 ? 3 : 0; };
  const P = (i, j) => { const a = ((i % n) / n) * TAU; const t = j / rows; const r = R * Math.sqrt(Math.max(0, 1 - t ** 1.7)) * (i % 2 ? 1 : 0.965) + 0.4 * (1 - t); const lean = t * 1.4; const sagg = Math.sin(t * Math.PI) * 0.8 * (0.5 + 0.5 * Math.sin(a * 2 + 1)); return [Math.cos(a) * r + lean, H * t - sagg * 0.5, Math.sin(a) * r * 0.86 - 1.5 * (1 - Math.abs(Math.cos(a)))]; };
  for (const side of [1, -1]) shell(K, n, rows, P, (i, j) => (j < open(i % n) ? null : shade(redCream(i % n, j >> 1), side > 0 ? 1 : 0.45)), { wrap: true, side, stuff: SKIN.CLOTH, smooth: 0.45 });
  // Rags along the tear.
  for (let i = 0; i < n; i++) { const o = open(i); if (!o || o >= rows) continue; const [a, b] = [P(i, o), P(i + 1, o)]; const out = [Math.cos(((i + 0.5) / n) * TAU), 0, Math.sin(((i + 0.5) / n) * TAU)]; const m = go(lerp3(a, b, 0.3 + r1(6, i, 2) * 0.4), UP, -0.9 - r1(6, i, 1) * 1.5); K.face([a, b, m], out, redCream(i), { stuff: SKIN.CLOTH }); K.face([b, a, m], go([0, 0, 0], out, -1), shade(redCream(i), 0.5), { stuff: SKIN.CLOTH }); }
  for (const [x, z, h, l] of [[-4.6, -3, 15, 0.05], [4.4, -2.4, 13.4, -0.08]]) K.in([x, -0.4, z], { roll: l }, () => { barber(K, 0, 0, 0, h, 0.28, RED[2], CREAM[1], { turns: 6 }); finial(K, [0, h, 0], 2.4); K.in([0, h + 0.2, 0], 0.4, () => pennant(K, { len: 3, h: 1.1, color: RED[2], trim: GILT, fork: true, seed: 2 })); });
  for (const i of [3, 12, 17, 21, 26]) { const p = P(i, 2); const a = (i / n) * TAU; const q = [Math.cos(a) * (R + 3.2), 0.1, Math.sin(a) * (R + 1.8) - 1]; K.line(sag(p, q, 0.5, 5), 0.05, ROPE, { sides: 4 }); K.rod(go(q, UP, -0.5), go(q, UP, 0.6), 0.1, WOOD[0], { sides: 6, stuff: SKIN.WOOD }); }
  return pieces(K, G);
}
/** The name over the way in, twelve metres of bulbs on two wound posts: THE MIDNIGHT CARNIVAL, and under it ONE NIGHT ONLY. Stands at y 0. */
export function buildCarnivalSign() {
  const [K, G] = trio(3121);
  for (const s of [-1, 1]) { K.turn([s * 5.6, 0, 0], 'y', [[0.7, 0], [0.7, 0.3, GILT_LO, SKIN.IRON], [0.5, 0.4, RED[0], SKIN.WOOD], [0.46, 1, RED[0], SKIN.WOOD], [0.56, 1.08, GILT_HI, SKIN.BRASS], [0.3, 1.2, GILT, SKIN.BRASS]], { sides: 12 }); barber(K, s * 5.6, 0, 1.1, 7.4, 0.24, RED[2], CREAM[0], { turns: 5 }); finial(K, [s * 5.6, 7.4, 0], 2.2); K.in([s * 5.6, 8.9, 0], s > 0 ? 0 : Math.PI, () => pennant(K, { len: 1.9, h: 0.8, color: TEAL[0], trim: GILT, seed: 3 + s })); }
  const arch = (t, y) => [(t - 0.5) * 11.2, y + Math.sin(t * Math.PI) * 1.5, 0];
  for (const z of [1, -1]) shell(K, 18, 1, (i, j) => go(arch(i / 18, j ? 7 : 5.1), [0, 0, 1], z * 0.16), (i) => (z > 0 ? NAVY : WOOD[1]), { side: -z, stuff: SKIN.WOOD, smooth: 0 });
  for (const y of [5.1, 7]) for (let i = 0; i < 18; i++) { K.bar(arch(i / 18, y), arch((i + 1) / 18, y), 0.2, 0.44, GILT_HI, { stuff: SKIN.BRASS }); for (const t of [0.25, 0.75]) bulb(K, G, go(arch((i + t) / 18, y), [0, 0, 1], 0.24), i * 2 + t + y, { r: 0.11, d: [0, 0, 1], seed: 4 }); }
  // Each letter stands on the bow by itself.
  const text = 'MIDNIGHT CARNIVAL';
  const px = 0.092;
  let x = -((text.length * 6 - 1) * px) / 2;
  for (const ch of text) { if (ch !== ' ') { const t = (x + px * 2.5) / 11.2 + 0.5; const p = arch(t, 6.02); const tilt = Math.atan2(Math.cos(t * Math.PI) * 1.5 * Math.PI, 11.2); G.in([p[0], p[1], 0.17], { roll: tilt }, () => sign(G, ch, 0, 0, 0, px, r1(3, x * 10, 1) > 0.12 ? BULB : 0x7a5228, { deep: 0.05, stuff: SKIN.BARE })); } x += px * 6; }
  both(K, G, [0, 5.0, 0.1], 0, () => { for (const s of [-1, 1]) K.line([[s * 1.6, 1.4, 0], [s * 1.6, 0.3, 0]], 0.02, IRON_HI, { sides: 4, stuff: SKIN.IRON }); K.box(-2.1, -0.34, -0.05, 2.1, 0.34, 0.06, RED[0], { stuff: SKIN.WOOD }); K.box(-2.16, 0.32, -0.07, 2.16, 0.4, 0.1, GILT_HI, { stuff: SKIN.BRASS }); K.box(-2.16, -0.4, -0.07, 2.16, -0.32, 0.1, GILT_HI, { stuff: SKIN.BRASS }); sign(K, 'ONE NIGHT ONLY', 0, 0, 0.06, 0.046, CREAM[2], { deep: 0.02 }); });
  return pieces(K, G);
}
/** A wagon wheel, a barrel organ, trunks: what came off the back of the last cart. */
export function buildFairLuggage(seed = 1) {
  const [K, G] = trio(seed * 73 + 18);
  for (const [x, z, w, h, c, y] of [[0, 0, 1.3, 0.8, RED[1], 0], [1.15, 0.3, 0.9, 0.66, TEAL[1], 0], [0.1, 0, 0.9, 0.56, PLUM[2], 0.8]]) K.in([x, y, z], x * 0.3 + seed * 0.1, () => { K.box(-w / 2, 0, -0.42, w / 2, h, 0.42, c, { stuff: SKIN.LEATHER }); for (const s of [-1, 1]) K.box(s * w * 0.3 - 0.05, -0.01, -0.44, s * w * 0.3 + 0.05, h + 0.02, 0.44, GILT, { stuff: SKIN.BRASS }); K.box(-0.08, h * 0.5, 0.42, 0.08, h * 0.74, 0.46, GILT_HI, { stuff: SKIN.BRASS }); });
  K.in([-1.1, 0.72, 0.3], { roll: 0.3, yaw: 0.4 }, () => wheel(K, { r: 0.72, wide: 0.1, spokes: 10, wood: RED[2], tyre: IRON }));
  if (seed % 2) balloons(K, [1.15, 0.66, 0.3], 8, seed, 1.9); else K.in([1.6, 0, -0.6], 0, () => barrel(K, { r: 0.34, h: 0.8, wood: RED[1], hoop: GILT }));
  return pieces(K, G);
}
