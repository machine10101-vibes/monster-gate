import { Joiner, SKIN, pieces } from './joinery.js';
import { IRON_C, IRON_DARK, OAK, OAK_DARK, ROPE_C, banner, book, column, crate, kite, lantern, sword } from './furnish.js';
import { FONT } from './houseKit.js';
import {
  Wall, archPts, archRing, ashlar, block, corbels, corners, course, falls, finial, fourWalls, hash3, onWall, paving, pool, shade, stoneWindow,
} from './falenstineKit.js';

/**
 * What stands on the Exchange's square, built in metres and facing +z: the trading hall, the coin fountain, the ledger
 * boards, the tenders' stalls with their wares, the road's arch, the pennants and the sacks. exchange.js sets them out.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const GOLD = 0xe2b443;
const CREAM = 0xf0e6cc;
const RED = 0x8a1e1e;
const TEAL = [0x2f6f73, 0x2a6468, 0x377a7e, 0x2c6a70];
const SAND = [0xe0d5bd, 0xd6cab0, 0xe8dec8, 0xcfc2a7];
const PALE = 0xece6d8;
const LETTERS = {
  ...FONT,
  X: ['X...X', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X', 'X...X'],
  C: ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
};

const trio = (seed) => {
  const [K, G, W] = [new Joiner(seed), new Joiner(seed), new Joiner(seed)];
  for (const J of [G, W]) {
    J.foot = 1;
    J.vary = 0;
  }
  return [K, G, W];
};
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));

/** The Exchange's coin, face on to z about its centre: a milled rim, a ring of beads, a four-pointed star that shines. */
function coin(K, G, r, t = r * 0.12, { two = true, beads = 12, sides = 20 } = {}) {
  for (const s of two ? [1, -1] : [1]) {
    K.turn([0, 0, 0], [0, 0, s], [[r * 0.99, two ? 0 : -t], [r, t * 0.75, shade(GOLD, 0.92)], [r * 0.95, t, GOLD], [r * 0.85, t, GOLD], [r * 0.82, t * 0.55, shade(GOLD, 0.8)], [0, t * 0.6, shade(GOLD, 0.92)]], { sides, stuff: SKIN.BRASS });
    for (let k = 0; k < beads; k++) {
      const a = (k / beads) * TAU;
      K.turn([Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, s * t * 0.55], [0, 0, s], [[r * 0.055, 0], [0, t * 0.4, shade(GOLD, 1.1)]], { sides: 4, stuff: SKIN.BRASS });
    }
    const P = Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * TAU) * r * (k % 2 ? 0.2 : 0.55), Math.sin((k / 8) * TAU) * r * (k % 2 ? 0.2 : 0.55), s * t * 0.7]);
    P.forEach((p, k) => {
      const q = P[(k + 1) % 8];
      G.next();
      G.face([p, q, [0, 0, s * t * 1.15]], [(p[0] + q[0]) * 0.3, (p[1] + q[1]) * 0.3, s * r], k % 2 ? 0xffe9a6 : 0xffd766, { rims: [0, 0, 0] });
    });
  }
}

/* ------------------------------------- the hall ------------------------------------- */

/** The Exchange Hall: a columned trading house of sandstone under teal tiles, the gold coin on its pediment. */
export function buildHall() {
  const [K, G, W] = trio(81);
  const [w, d, cz, y0, y1] = [11.22, 5.86, -0.975, 0.49, 5.6];
  // The plinth, its floor, and four broad steps.
  const base = fourWalls(12.68, 8.06, 0, 0, -0.61);
  for (const f of Object.values(base)) {
    ashlar(K, f, 0, 0.36, { row: 0.36, long: 1.3, tones: SAND.map((c) => shade(c, 0.84)), seed: 3 });
    block(K, f, 0, f.len, 0.36, y0, -0.3, 0.05, shade(PALE, 0.92), { skip: '' });
  }
  paving(K, -6.3, -4.6, 6.3, 3.4, y0 - 0.01, { size: 1.05, tones: [0xd8cdb4, 0xe2d8c2, 0xcfc3a8, 0xddd2bb], seed: 4 });
  for (let s = 0; s < 4; s++) for (let k = 0; k < 6; k++) {
    const x = 5.2 + s * 0.24;
    K.box(-x + (k * x) / 3 + 0.006, 0, 3.42, -x + ((k + 1) * x) / 3 - 0.006, y0 - s * 0.122, 3.66 + s * 0.243, shade(PALE, 0.88 + ((k + s) % 2) * 0.05), { stuff: SKIN.STONE, skip: 'an' });
  }
  // The body.
  const F = fourWalls(w, d, 0, 0, cz);
  const m = w / 2;
  const wins = [m - 2.47, m + 2.47];
  F.front.hole(m - 1.05, y0, m + 1.05, 3.55);
  for (const [i, f] of Object.values(F).entries()) {
    const spots = i === 0 ? wins : i === 1 ? [w * 0.2, w * 0.5, w * 0.8] : [d * 0.2, d * 0.5, d * 0.8];
    for (const l of spots) f.hole(l - 0.36, 2.2, l + 0.36, 4.15);
    ashlar(K, f, y0, y1, { row: 0.52, long: 1.15, tones: SAND, mortar: 0x9a8f78, seed: 11 + i });
    for (const [a, b] of i ? [[0, f.len]] : [[0, m - 1.05], [m + 1.05, f.len]]) block(K, f, a, b, y0, y0 + 0.34, 0, 0.12, shade(PALE, 0.94), { slope: 0.05, skip: 'an' });
    for (const l of spots) stoneWindow(K, W, f, l, 2.2, 0.72, 1.95, { head: 'round', t: 0.15, out: 0.12, color: PALE, mull: 1, trans: 2, key: true, n: 5, lead: 0x2f5a60 });
  }
  corners(K, w, d, y0 + 0.34, y1, { row: 0.52, long: 0.7, short: 0.42, tones: [PALE, shade(PALE, 0.95), shade(PALE, 1.02)], cx: 0, cz });
  // The doorway stands open on a lamplit hall: its leaves folded back, a carpet running in.
  const f = F.front;
  const pts = archPts(m, y0, 2.1, 3.06, 'flat');
  archRing(K, f, pts, { t: 0.2, out: 0.16, back: -0.05, color: GOLD, stuff: SKIN.BRASS });
  const D = 1.7;
  K.next();
  K.of(SKIN.PLASTER);
  K.face([f.at(m - 1.05, y0, -D), f.at(m + 1.05, y0, -D), f.at(m + 1.05, 3.55, -D), f.at(m - 1.05, 3.55, -D)], [0, 0, 1], 0x5e4a38);
  for (const s of [-1, 1]) K.face([f.at(m + s * 1.05, y0, 0), f.at(m + s * 1.05, y0, -D), f.at(m + s * 1.05, 3.55, -D), f.at(m + s * 1.05, 3.55, 0)], [-s, 0, 0], 0x4e3d2f);
  K.face([f.at(m - 1.05, 3.55, 0), f.at(m + 1.05, 3.55, 0), f.at(m + 1.05, 3.55, -D), f.at(m - 1.05, 3.55, -D)], [0, -1, 0], 0x33281f);
  K.of(SKIN.CLOTH, [0, 0, 1]);
  for (const [a, b, c, y] of [[-0.62, 0.62, RED, 0.014], [-0.72, -0.62, GOLD, 0.014], [0.62, 0.72, GOLD, 0.014]]) K.face([[a, y0 + y, 3.38], [b, y0 + y, 3.38], [b, y0 + y, 1.96 - D], [a, y0 + y, 1.96 - D]], UP, c, { rims: [0, 0, 0, 0] });
  K.of();
  // A counter at the back of it, a ledger open under a lamp.
  K.box(-0.85, y0, 0.42, 0.85, 1.42, 0.8, 0x7a4e2c, { stuff: SKIN.WOOD, skip: 'na' });
  K.box(-0.92, 1.42, 0.36, 0.92, 1.5, 0.88, 0x9a6b3d, { stuff: SKIN.WOOD, skip: 'a' });
  K.in([-0.1, 1.5, 0.66], 0.1, () => {
    for (const s of [-1, 1]) K.box(s * 0.01, 0, -0.13, s * 0.21, 0.035, 0.13, CREAM, { stuff: SKIN.PLASTER });
  });
  both(K, G, [0, 2.75, 1.0], 0, () => {
    K.rod([0, 0.4, 0], [0, 0.82, 0], 0.012, IRON_C, { sides: 4, stuff: SKIN.IRON, ends: '' });
    lantern(K, G, { w: 0.26, h: 0.36, metal: 0x8a6a2a });
  });
  for (const s of [-1, 1]) {
    const l = m + s * 1.52;
    block(K, f, l - 0.42, l + 0.42, y0 + 0.03, 3.5, 0.12, 0.2, 0x6a3a22, { stuff: SKIN.WOOD, grain: UP });
    for (const [a, b] of [[0.62, 1.7], [1.86, 2.5], [2.66, 3.36]]) block(K, f, l - 0.3, l + 0.3, a, b, 0.2, 0.235, 0x7d4a2c, { stuff: SKIN.WOOD, grain: UP });
    for (const y of [0.75, 1.78, 3.2]) block(K, f, l - 0.42, l + 0.42, y, y + 0.06, 0.2, 0.245, GOLD, { stuff: SKIN.BRASS });
  }
  // Six fluted columns under a beam with a gilt frieze.
  const zc = 2.98;
  for (const x of [-5.28, -3.4, -1.55, 1.55, 3.4, 5.28]) {
    K.in([x, y0, zc], 0, () => {
      column(K, { r: 0.27, h: 5.24, stone: PALE, stuff: SKIN.MARBLE, flutes: 9, drums: 2, sides: 9, cap: true });
      K.turn([0, 4.66, 0], 'y', [[0.24, 0], [0.31, 0.05, GOLD], [0.29, 0.13, GOLD], [0.37, 0.36, GOLD], [0.33, 0.4, GOLD]], { sides: 9, stuff: SKIN.BRASS });
    });
  }
  const B = fourWalls(12.2, 7.56, 0, 0, -0.37);
  K.box(-6.1, 5.73, -4.15, 6.1, 5.75, 3.41, shade(PALE, 0.9), { stuff: SKIN.STONE, skip: 'f' });
  for (const [i, b] of Object.values(B).entries()) {
    block(K, b, 0, b.len, 5.73, 6.02, -0.2, 0, PALE, { skip: 'n' });
    block(K, b, 0, b.len, 6.02, 6.2, -0.2, -0.04, i ? shade(PALE, 0.9) : 0xb8862a, { skip: 'na', stuff: i ? SKIN.STONE : SKIN.BRASS });
    course(K, b, 6.2, { h: 0.17, out: 0.1, color: PALE });
    if (i) corbels(K, b, 6.2, { step: 0.55, w: 0.2, h: 0.13, out: 0.07, color: PALE });
    else for (let k = 0; k < 15; k++) onWall(K, b, ((k + 0.5) / 15) * b.len, 6.11, -0.035, () => K.turn([0, 0, 0], 'z', [[0.075, 0], [0.06, 0.045, k % 2 ? GOLD : RED], [0, 0.05, k % 2 ? GOLD : RED]], { sides: 6, stuff: SKIN.BRASS }));
  }
  // The roof: teal tiles over both slopes, gables of stone, raking cornices, the coin.
  const [e, ey, ry, za, zb] = [6.34, 6.34, 9.02, -4.4, 3.62];
  for (const s of [-1, 1]) {
    K.tiles([s * e, ey, s > 0 ? zb : za], [s * e, ey, s > 0 ? za : zb], [0, ry, s > 0 ? za : zb], [0, ry, s > 0 ? zb : za], TEAL, { row: 0.52, wide: 0.5, thick: 0.05, seed: 86 + s });
    K.next();
    K.of(SKIN.WOOD).face([[s * e, ey - 0.03, za], [s * e, ey - 0.03, zb], [0, ry - 0.08, zb], [0, ry - 0.08, za]], [-s * 0.4, -1, 0], shade(TEAL[0], 0.5));
    for (const [z, o] of [[3.44, 1], [-4.2, -1]]) K.bar([s * (e - 0.02), ey - 0.02, z + o * 0.1], [0, ry + 0.02, z + o * 0.1], 0.24, 0.2, shade(PALE, 1.02), { up: UP, stuff: SKIN.STONE });
  }
  for (const [z, o] of [[3.32, 1], [-4.1, -1]]) {
    K.next();
    K.of(SKIN.STONE).face([[-6.1, 6.36, z], [6.1, 6.36, z], [0, ry - 0.1, z]], [0, 0, o], o > 0 ? SAND[2] : SAND[1]);
  }
  K.of();
  K.rod([0, ry + 0.02, za - 0.02], [0, ry + 0.02, zb + 0.02], 0.12, shade(TEAL[0], 0.8), { sides: 6, stuff: SKIN.CLAY });
  both(K, G, [0, 7.42, 3.36], 0, () => coin(K, G, 0.92, 0.14, { two: false }));
  // Laurels either side of it.
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
    const x = 1.25 + k * 0.3;
    K.in([s * x, 6.72 + (k < 3 ? 0.3 - k * 0.1 : 0) + (k % 2) * 0.1, 3.36], { roll: s * (k % 2 ? 0.5 : -0.3) }, () => K.orb([0, 0, 0], [0.2 - k * 0.008, 0.075, 0.05], GOLD, { rows: 3, sides: 6, stuff: SKIN.BRASS }));
  }
  finial(K, [0, 0, zb - 0.1], ry + 0.06, ry + 0.72, { r: 0.15 });
  finial(K, [0, 0, za + 0.1], ry + 0.06, ry + 0.6, { r: 0.13 });
  for (const s of [-1, 1]) finial(K, [s * 6.12, 0, 3.4], 6.4, 7, { r: 0.13 });
  // Red and gold banners between the outer columns.
  for (const s of [-1, 1]) K.in([s * 4.34, 5.55, 3.0], 0, () => {
    K.rod([-0.42, 0.02, 0], [0.42, 0.02, 0], 0.035, GOLD, { sides: 6, stuff: SKIN.BRASS });
    banner(K, { w: 0.72, h: 2.75, color: RED, trim: GOLD, pole: null, seed: s + 3, nu: 6, nv: 8, wave: 0.03 });
    K.turn([0, -1.2, 0.05], 'z', [[0.2, 0], [0.19, 0.03, GOLD], [0.13, 0.02, shade(GOLD, 0.8)], [0, 0.04, GOLD]], { sides: 12, stuff: SKIN.BRASS });
  });
  return pieces(K, G, W);
}

/* ------------------------------------- the square ------------------------------------- */

/** A round fountain, wished into: coins on its bed, a bowl on a stem, and the Exchange's gold coin standing over it. */
export function buildCoinFountain() {
  const [K, G] = trio(98);
  const O = [0, 0, 0];
  const S = { sides: 24, stuff: SKIN.STONE };
  const stone = 0xcfc5ae;
  K.turn(O, 'y', [[2.2, 0], [2.2, 0.12, shade(stone, 0.92)], [2.08, 0.16, stone], [2.06, 0.42, stone], [2.2, 0.5, PALE], [2.2, 0.58, PALE], [2.16, 0.62, PALE], [1.9, 0.62, PALE], [1.86, 0.58, PALE], [1.86, 0.3, shade(stone, 0.8)]], S);
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU;
    K.in([Math.cos(a) * 2.06, 0.16, Math.sin(a) * 2.06], Math.PI / 2 - a, () => K.box(-0.1, 0, -0.02, 0.1, 0.3, 0.07, PALE, { stuff: SKIN.STONE, skip: 'nfa' }));
  }
  pool(K, 1.87, 0.38, 5);
  // Coins that were wished on, shining in the water.
  for (let k = 0; k < 34; k++) {
    const [a, l] = [hash3(k, 1, 98, 710) * TAU, 0.72 + Math.sqrt(hash3(k, 2, 98, 710)) * 1.02];
    const t = hash3(k, 3, 98, 710) * TAU;
    G.turn([Math.cos(a) * l, 0.385, Math.sin(a) * l], [Math.cos(t) * 0.22, 1, Math.sin(t) * 0.22], [[0.07, 0], [0.064, 0.018, 0xffd257], [0, 0.02, 0xffe48a]], { sides: 6, smooth: false });
  }
  K.turn(O, 'y', [[0.62, 0.34], [0.6, 0.5, PALE], [0.42, 0.58, PALE], [0.3, 0.72, stone], [0.27, 1.02, stone], [0.36, 1.1, PALE], [0.62, 1.14, stone], [0.84, 1.26, stone], [0.92, 1.4, PALE], [0.86, 1.42, PALE], [0.8, 1.32, shade(stone, 0.85)]], { ...S, sides: 16 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    K.line([[Math.cos(a) * 0.4, 1.1, Math.sin(a) * 0.4], [Math.cos(a) * 0.76, 1.2, Math.sin(a) * 0.76], [Math.cos(a) * 0.93, 1.41, Math.sin(a) * 0.93]], (t) => 0.025 + t * 0.03, PALE, { sides: 4, stuff: SKIN.STONE });
  }
  pool(K, 0.82, 1.35, 6, 14);
  falls(K, 0.92, 1.41, 1.02, 0.36, 8, 0.5);
  // The stand and the great coin, struck alike on both faces.
  K.turn(O, 'y', [[0.42, 1.3], [0.4, 1.46, PALE], [0.3, 1.54, stone], [0.27, 1.76, stone], [0.38, 1.84, PALE], [0.38, 1.92, PALE], [0.1, 1.95, GOLD, SKIN.BRASS]], { ...S, sides: 12 });
  for (const s of [-1, 1]) K.line([[s * 0.12, 1.92, 0], [s * 0.46, 1.98, 0], [s * 0.62, 2.12, 0], [s * 0.68, 2.3, 0]], (t) => 0.06 - t * 0.03, GOLD, { sides: 5, stuff: SKIN.BRASS });
  both(K, G, [0, 2.82, 0], 0, () => coin(K, G, 0.88, 0.13, { beads: 14, sides: 24 }));
  return pieces(K, G);
}

/** A ledger board: a roofed notice wall covered with posted listings, a shelf with the pen under it. */
export function buildLedgerBoard() {
  const [K] = trio(91);
  const wood = 0x5a3a24;
  for (const s of [-1, 1]) {
    K.box(s * 1.94 - 0.11, 0, -0.11, s * 1.94 + 0.11, 3.5, 0.11, wood, { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
    K.box(s * 1.94 - 0.16, 0, -0.16, s * 1.94 + 0.16, 0.16, 0.16, 0x9a958a, { stuff: SKIN.STONE, skip: 'n' });
    K.bar([s * 1.94, 0.2, -0.12], [s * 1.94, 0.95, -0.12], 0.14, 0.08, shade(wood, 1.1), { up: [0, 0, -1], stuff: SKIN.WOOD });
    K.bar([s * 1.86, 3.0, 0.02], [s * 1.5, 3.42, 0.02], 0.08, 0.1, shade(wood, 1.15), { up: [0, 0, 1], stuff: SKIN.WOOD });
  }
  K.boards([-1.84, 1, 0.05], [3.68, 0, 0], [0, 2.36, 0], 7, 0.09, (k) => shade(0xa07a4a, 0.93 + ((k * 3) % 4) * 0.045), { warp: 0.004, both: true, skip: 'nf' });
  K.box(-1.86, 0.88, -0.09, 1.86, 1.02, 0.12, shade(wood, 1.1), { stuff: SKIN.WOOD });
  K.box(-1.86, 3.34, -0.09, 1.86, 3.48, 0.12, shade(wood, 1.1), { stuff: SKIN.WOOD });
  // A little roof of shakes, and the gilt plate over it.
  for (const s of [-1, 1]) {
    K.tiles([-s * 2.1, 3.5, s * 0.3], [s * 2.1, 3.5, s * 0.3], [s * 2.1, 3.72, 0], [-s * 2.1, 3.72, 0], [0x7a5232, 0x6d482b, 0x845a38], { row: 0.2, wide: 0.42, thick: 0.03, stuff: SKIN.WOOD, seed: 3 + s });
    K.next();
    K.of(SKIN.WOOD, [1, 0, 0]).face([[-2.1, 3.49, s * 0.3], [2.1, 3.49, s * 0.3], [2.1, 3.7, 0], [-2.1, 3.7, 0]], [0, -1, -s * 0.4], shade(wood, 0.8));
    K.box(s * 2.02 - 0.03, 3.44, -0.24, s * 2.02 + 0.03, 3.52, 0.24, wood, { stuff: SKIN.WOOD });
  }
  K.of();
  K.box(-0.72, 3.5, 0.2, 0.72, 3.94, 0.27, GOLD, { stuff: SKIN.BRASS });
  K.box(-0.64, 3.57, 0.27, 0.64, 3.87, 0.28, shade(GOLD, 0.78), { stuff: SKIN.BRASS, skip: 'a' });
  for (const x of [-0.42, 0, 0.42]) K.turn([x, 3.72, 0.28], 'z', [[0.12, 0], [0.11, 0.02, shade(GOLD, 1.1)], [0, 0.03, shade(GOLD, 1.1)]], { sides: 8, stuff: SKIN.BRASS });
  // The listings: each its own size and paper, a little askew, tacked and lettered.
  const spots = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) if (hash3(r, c, 93, 711) > 0.13) spots.push([c, r]);
  spots.forEach(([c, r], k) => {
    const q = (n) => hash3(c, r, n, 712);
    const [w, h] = [0.17 + q(1) * 0.045, 0.2 + q(2) * 0.055];
    const paper = [0xf0e6cc, 0xf6eeda, 0xe6d8b4, 0xf0e6cc, 0xdbe6ee, 0xf3d6aa][Math.floor(q(3) * 6)];
    K.in([-1.61 + c * 0.46 + (q(4) - 0.5) * 0.05, 3.03 - r * 0.55 + (q(5) - 0.5) * 0.05, 0.066 + (k % 3) * 0.006], { roll: (q(6) - 0.5) * 0.22 }, () => {
      K.next();
      // The foot of the sheet curls off the board.
      K.of(SKIN.PLASTER).face([[-w, -h * 0.55, 0], [w, -h * 0.55, 0], [w, h, 0], [-w, h, 0]], [0, 0, 1], paper, { rims: [0, 0, 0, 0] });
      K.face([[-w, -h, 0.04], [w, -h, 0.04], [w, -h * 0.55, 0], [-w, -h * 0.55, 0]], [0, 0.3, 1], shade(paper, 1.04), { rims: [0, 0, 0, 0] });
      K.of(SKIN.BARE);
      const ink = 0x5a4a3c;
      K.face([[-w * 0.5, h * 0.52, 0.005], [w * 0.5, h * 0.52, 0.005], [w * 0.5, h * 0.72, 0.005], [-w * 0.5, h * 0.72, 0.005]], [0, 0, 1], q(7) > 0.5 ? 0x9a2a2a : 0x2a4f9a, { rims: [0, 0, 0, 0] });
      for (let l = 0; l < 3; l++) K.face([[-w * 0.72, h * (0.26 - l * 0.24), 0.005], [w * (0.7 - (l === 2 ? 0.6 : q(8 + l) * 0.35)), h * (0.26 - l * 0.24), 0.005], [w * (0.7 - (l === 2 ? 0.6 : q(8 + l) * 0.35)), h * (0.33 - l * 0.24), 0.005], [-w * 0.72, h * (0.33 - l * 0.24), 0.005]], [0, 0, 1], ink, { rims: [0, 0, 0, 0] });
      K.turn([0, h * 0.87, 0], 'z', [[0.026, 0], [0.03, 0.02, q(7) > 0.5 ? 0xb02a2a : 0x2a5ab0], [0, 0.035, q(7) > 0.5 ? 0xb02a2a : 0x2a5ab0]], { sides: 5, stuff: SKIN.IRON });
      if (q(11) > 0.6) K.turn([w * 0.55, -h * 0.42, 0], 'z', [[0.05, 0], [0.045, 0.012, 0xa8262c], [0, 0.014, 0xa8262c]], { sides: 7, stuff: SKIN.CLAY });
      K.of();
    });
  });
  // The writing shelf: a pot of ink, a quill, the day's book.
  K.box(-0.62, 0.8, 0.1, 0.62, 0.86, 0.3, 0x8a5f38, { stuff: SKIN.WOOD });
  for (const x of [-0.5, 0.5]) K.bar([x, 0.56, 0.1], [x, 0.8, 0.26], 0.05, 0.05, wood, { stuff: SKIN.WOOD });
  K.in([-0.2, 0.86, 0.2], Math.PI / 2, () => book(K, { w: 0.18, h: 0.26, t: 0.05, cover: RED }));
  K.turn([0.3, 0.86, 0.2], 'y', [[0.045, 0], [0.05, 0.05, 0x2a3a50], [0.02, 0.07, 0x2a3a50]], { sides: 6, stuff: SKIN.CLAY });
  K.bar([0.3, 0.91, 0.2], [0.4, 1.12, 0.22], 0.035, 0.006, 0xf6f2e6, { up: [0, 0, 1], to: [0.4, 1], stuff: SKIN.CLOTH });
  return pieces(K);
}

/** A tall pennant pole; the flag streams toward +x. */
export function buildPennant(color, trim) {
  const [K] = trio(94);
  K.turn([0, 0, 0], 'y', [[0.17, 0], [0.15, 0.1, 0xb9ae98], [0.07, 0.14, 0xb9ae98]], { sides: 6, stuff: SKIN.STONE, smooth: false });
  K.rod([0, 0.1, 0], [0, 5.12, 0], [0.065, 0.045], 0x6a4328, { sides: 6, stuff: SKIN.WOOD, ends: '' });
  K.turn([0, 5.08, 0], 'y', [[0.05, 0], [0.1, 0.05, GOLD], [0.05, 0.12, GOLD], [0.09, 0.2, GOLD], [0, 0.32, GOLD]], { sides: 6, stuff: SKIN.BRASS });
  // A long swallow of cloth with a bright edge, rippling as it narrows.
  const n = 6;
  const at = (t, v) => [0.05 + t * 1.18, 4.36 + v * (0.73 - t * 0.56) - t * 0.06, Math.sin(t * 6.2 + 0.4) * 0.07 * (0.3 + t) - v * 0.02 * t];
  K.of(SKIN.CLOTH, [1, 0, 0]);
  for (const s of [1, -1]) for (let k = 0; k < n; k++) {
    const [a, b] = [k / n, (k + 1) / n];
    for (const [v0, v1, c] of [[-1, -0.78, trim], [-0.78, 0.78, k === n - 1 ? trim : color], [0.78, 1, trim]]) {
      K.face([at(a, v0), at(b, v0), at(b, v1), at(a, v1)], [0.1 * s, 0, s], s > 0 ? c : shade(c, 0.82), { rims: [0, 0, 0, 0] });
    }
  }
  K.of();
  for (const y of [3.64, 5.02]) K.box(-0.07, y - 0.03, -0.07, 0.09, y + 0.03, 0.07, shade(trim, 0.9), { stuff: SKIN.ROPE });
  return pieces(K);
}

/** The road arch at the fork: stone piers, a carved beam with the Exchange's name, its coin, two lanterns. */
export function buildArch() {
  const [K, G] = trio(95);
  const beam = 0x7a4e2c;
  for (const s of [-1, 1]) {
    const x = s * 2.78;
    K.box(x - 0.42, 0, -0.42, x + 0.42, 0.34, 0.42, shade(PALE, 0.9), { stuff: SKIN.STONE, skip: 'n' });
    K.box(x - 0.3, 0.3, -0.28, x + 0.3, 4.06, 0.28, shade(SAND[3], 0.72), { stuff: SKIN.STONE, skip: 'nf' });
    let y = 0.34;
    for (let k = 0; k < 6; k++) {
      const h = 0.62;
      const o = 0.33 - (k % 2) * 0.02;
      K.box(x - o, y, -o + 0.02, x + o, y + h - 0.02, o - 0.02, SAND[(k * 3 + (s > 0 ? 1 : 0)) % 4], { stuff: SKIN.STONE, skip: 'nf' });
      y += h;
    }
    K.box(x - 0.4, 4.04, -0.4, x + 0.4, 4.4, 0.4, PALE, { stuff: SKIN.STONE });
    K.bar([x - s * 0.3, 3.3, 0], [x - s * 1.05, 4.38, 0], 0.2, 0.2, shade(beam, 0.86), { up: [0, 0, 1], stuff: SKIN.WOOD });
    both(K, G, [x, 5.0, 0], 0, () => lantern(K, G, { w: 0.4, h: 0.58, metal: 0x3a2c1c, bars: false, ring: false }));
  }
  K.box(-3.2, 4.4, -0.24, 3.2, 4.86, 0.24, beam, { stuff: SKIN.WOOD, grain: [1, 0, 0] });
  K.box(-3.26, 4.86, -0.34, 3.26, 5, 0.34, GOLD, { stuff: SKIN.BRASS });
  // The board hangs under the beam from four straps, lettered on both sides.
  K.box(-1.62, 3.46, -0.07, 1.62, 4.2, 0.07, 0x2a3a50, { stuff: SKIN.WOOD, grain: [1, 0, 0] });
  for (const y of [3.4, 4.16]) K.box(-1.7, y, -0.1, 1.7, y + 0.1, 0.1, GOLD, { stuff: SKIN.BRASS, skip: '' });
  for (const x of [-1.3, 1.3]) K.box(x - 0.05, 4.2, -0.09, x + 0.05, 4.42, 0.09, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
  const px = 0.0605;
  const name = 'EXCHANGE';
  const wide = (name.length * 6 - 1) * px;
  // Flat gilt strokes: one face each.
  for (const s of [1, -1]) {
    K.of(SKIN.BRASS);
    [...name].forEach((ch, i) => {
      const g = LETTERS[ch];
      const used = new Set();
      for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) {
        if (g[r][q] !== 'X' || used.has(r * 5 + q)) continue;
        let [a, b] = [1, 1];
        while (q + a < 5 && g[r][q + a] === 'X' && !used.has(r * 5 + q + a)) a++;
        while (r + b < 7 && g[r + b][q] === 'X' && !used.has((r + b) * 5 + q)) b++;
        if (a >= b) b = 1;
        else a = 1;
        for (let k = 0; k < a * b; k++) used.add((r + (b > 1 ? k : 0)) * 5 + q + (a > 1 ? k : 0));
        const X = (n) => s * (-wide / 2 + (i * 6 + n) * px);
        const Y = (n) => 3.83 + (3.5 - n) * px;
        K.face([[X(q), Y(r + b), s * 0.085], [X(q + a), Y(r + b), s * 0.085], [X(q + a), Y(r), s * 0.085], [X(q), Y(r), s * 0.085]], [0, 0, s], 0xf0e0b0, { rims: [0, 0, 0, 0] });
      }
    });
    K.of();
  }
  both(K, G, [0, 5.3, 0], 0, () => coin(K, G, 0.5, 0.09, { beads: 0, sides: 14 }));
  return pieces(K, G);
}

/** A sack in few cuts: standing tied, or open with what it holds. */
function bag(K, r, h, cloth, open = null) {
  const o = { sides: 7, squash: 0.86, stuff: SKIN.CLOTH };
  if (open == null) {
    K.turn([0, 0, 0], 'y', [[r * 0.82, 0], [r, h * 0.3, cloth], [r * 0.86, h * 0.62, shade(cloth, 1.04)], [r * 0.2, h * 0.84, shade(cloth, 0.86)], [r * 0.46, h, shade(cloth, 1.08)], [0, h * 0.9, shade(cloth, 0.6)]], o);
  } else {
    K.turn([0, 0, 0], 'y', [[r * 0.82, 0], [r, h * 0.3, cloth], [r * 0.9, h * 0.72, shade(cloth, 1.04)], [r * 1.04, h * 0.84, shade(cloth, 1.1)], [r * 0.84, h * 0.82, shade(cloth, 0.85)], [0, h * 0.98, open, SKIN.EARTH]], o);
  }
}

/** Sacks of grain and spice heaped by a stall. */
export function buildSacks(seed) {
  const [K] = trio(seed + 60);
  const cloth = [0xd8c08a, 0xc8a060, 0xe0d0a0, 0xbfa67a];
  const spice = [0xb84a2a, 0xe0b040][seed % 2];
  K.in([-0.33, 0, -0.14], 0.3, () => bag(K, 0.32, 0.78, cloth[seed % 4]));
  K.in([0.34, 0, -0.12], 1.1, () => bag(K, 0.31, 0.7, cloth[(seed + 1) % 4]));
  K.in([0.06, 0, 0.24], 0.5, () => bag(K, 0.27, 0.5, cloth[(seed + 2) % 4], spice));
  return pieces(K);
}

/* ------------------------------------- the stalls ------------------------------------- */

const TOP = 1.2;
/** A tray with a low rim on the counter, lined in cloth. */
function tray(K, x, z, w, d, lining, wood = 0x8a5f38) {
  for (const s of [-1, 1]) {
    K.box(x - w, TOP, z + s * d - 0.02, x + w, TOP + 0.08, z + s * d + 0.02, wood, { stuff: SKIN.WOOD, skip: 'n' });
    K.box(x + s * w - 0.02, TOP, z - d, x + s * w + 0.02, TOP + 0.08, z + d, wood, { stuff: SKIN.WOOD, skip: 'n' });
  }
  K.next();
  K.of(SKIN.CLOTH).face([[x - w, TOP + 0.02, z + d], [x + w, TOP + 0.02, z + d], [x + w, TOP + 0.02, z - d], [x - w, TOP + 0.02, z - d]], UP, lining);
  K.of();
}
/** A cloth over the counter, its hem down the front. */
function drape(K, color, hem) {
  K.next();
  K.of(SKIN.CLOTH, [1, 0, 0]);
  K.face([[-1.42, TOP + 0.012, 1.02], [1.42, TOP + 0.012, 1.02], [1.42, TOP + 0.012, 0.42], [-1.42, TOP + 0.012, 0.42]], UP, color, { rims: [0, 0, 0, 0] });
  for (let k = 0; k < 8; k++) {
    const [a, b] = [-1.42 + k * 0.355, -1.42 + (k + 1) * 0.355];
    const y = TOP - 0.22;
    K.face([[a, y, 1.035], [(a + b) / 2, y - 0.14, 1.035], [b, y, 1.035], [b, TOP + 0.012, 1.025], [a, TOP + 0.012, 1.025]], [0, 0, 1], k % 2 ? hem : color, { rims: [0, 0, 0, 0, 0] });
  }
  K.of();
}
/** An upright pair of posts with a rail to lean things on, along the back of the counter. */
function rack(K, y = 0.62) {
  for (const x of [-1.38, 1.38]) K.box(x - 0.03, TOP, 0.44, x + 0.03, TOP + y, 0.5, OAK_DARK, { stuff: SKIN.WOOD, skip: 'n' });
  K.box(-1.42, TOP + y - 0.03, 0.44, 1.42, TOP + y + 0.03, 0.5, shade(OAK_DARK, 1.2), { stuff: SKIN.WOOD });
}
const chunkOf = (K, x, y, z, r, c, k, stuff) => K.chunk([x, y, z], [r, r * 0.8, r * 0.9], c, { n: 5, seed: k, stuff });

/** What lies on the counter, tray by tray; the counter's top is at TOP, from z 0.42 to 1.02. */
const GOODS = {
  blades(K) {
    drape(K, 0x4a2430, GOLD);
    rack(K, 0.6);
    for (let k = 0; k < 6; k++) K.in([-1.12 + k * 0.45, TOP + 1.02, 0.56], { roll: Math.PI, pitch: 0.06 }, () => sword(K, { len: 0.98, wide: 0.1, blade: [0xc4cad4, 0xb4bcc8, 0xd0c8b8][k % 3], hilt: k % 2 ? 0x8a8f98 : GOLD, grip: [0x5a3822, 0x2a3a5a, 0x6a2a2a][k % 3] }));
    for (const [k, x] of [-0.95, -0.1, 0.8].entries()) K.in([x - 0.3, TOP + 0.03, 0.86], { yaw: 0, roll: -Math.PI / 2 }, () => sword(K, { len: 0.62, wide: 0.09, hilt: k % 2 ? GOLD : 0x8a8f98 }));
  },
  helms(K, G, seed) {
    drape(K, 0x35506a, CREAM);
    [0x9aa3ab, 0xc0904a, 0x6a8ab0, 0x9aa3ab].forEach((c, k) => K.in([-1.02 + k * 0.68, TOP + 0.01, 0.72], 0.2 - k * 0.12, () => {
      K.turn([0, 0, 0], 'y', [[0.1, 0], [0.03, 0.03, OAK], [0.03, 0.1, OAK]], { sides: 6, stuff: SKIN.WOOD });
      K.turn([0, 0.1, 0], 'y', [[0.19, 0], [0.215, 0.02, shade(c, 0.8)], [0.205, 0.07, shade(c, 0.8)], [0.19, 0.08, c], [0.18, 0.2, c], [0.11, 0.31, shade(c, 1.08)], [0, k % 2 ? 0.4 : 0.35, shade(c, 1.12)]], { sides: 10, stuff: k === 1 ? SKIN.BRASS : SKIN.IRON });
      K.bar([0, 0.06, 0.2], [0, 0.32, 0.17], 0.045, 0.03, shade(c, 1.1), { up: [0, 0, 1], stuff: SKIN.IRON });
      for (const s of [-1, 1]) {
        K.bar([s * 0.17, 0.13, 0.08], [s * 0.15, -0.0, 0.12], 0.1, 0.02, shade(c, 0.92), { up: [s, 0, 0.3], stuff: SKIN.IRON });
        K.box(s * 0.09 - 0.045, 0.2, 0.14, s * 0.09 + 0.045, 0.225, 0.198, 0x14100e, { stuff: SKIN.DARK });
      }
      if (k % 2 === 0) K.line([[0, 0.42, 0.13], [0, 0.54, 0.02], [0, 0.48, -0.14], [0, 0.3, -0.22]], (t) => 0.045 - t * 0.015, [0xb02a2a, 0x2a5ab0][(k / 2 + seed) % 2], { sides: 5, stuff: SKIN.ROPE });
      else for (const s of [-1, 1]) K.line([[s * 0.17, 0.32, 0], [s * 0.28, 0.4, 0], [s * 0.29, 0.52, 0.03]], (t) => 0.04 * (1 - t * 0.8), 0xeadfc4, { sides: 5, stuff: SKIN.BONE });
    }));
  },
  hides(K) {
    const C = [0xa0703c, 0x7a5434, 0xd8c8a8, 0x5a4438, 0xb8875a];
    for (const [k, x] of [-1.02, -0.28, 0.98].entries()) for (let q = 0; q < 3 + (k % 2); q++) {
      // Folded hides, one on another, their edges uneven.
      const y = TOP + q * 0.085;
      const o = hash3(k, q, 7, 713) * 0.05;
      const c = C[(k * 2 + q) % 5];
      K.hexa([[x - 0.3 - o, y, 0.47], [x + 0.29, y, 0.46 + o], [x + 0.3 + o, y, 0.96], [x - 0.28, y, 0.98 - o], [x - 0.28, y + 0.08, 0.49], [x + 0.27, y + 0.08, 0.48], [x + 0.28, y + 0.07, 0.94], [x - 0.26, y + 0.07, 0.96]], c, { stuff: SKIN.LEATHER, skip: 'n' });
    }
    for (let k = 0; k < 3; k++) {
      const [x, y, c] = [0.27 + (k % 2) * 0.2 + (k > 1 ? 0.1 : 0), TOP + 0.1 + (k > 1 ? 0.17 : 0), C[(k + 2) % 5]];
      K.rod([x, y, 0.46], [x, y, 1.0], 0.1, c, { sides: 8, stuff: SKIN.LEATHER });
      for (const z of [0.6, 0.86]) K.turn([x, y, z], 'z', [[0.1, -0.02], [0.113, 0, 0x4a3626], [0.1, 0.02, 0x4a3626]], { sides: 8, stuff: SKIN.ROPE });
      K.disc([x, y, 1.003], 'z', 0.06, shade(c, 0.6), { sides: 7, stuff: SKIN.LEATHER });
    }
    // Two pelts hung from the front beam's ends, legs and all.
    for (const [s, c] of [[-1, 0x8a6240], [1, 0xc4b08c]]) K.in([s * 1.02, 2.48, 0.52], 0, () => {
      const P = [[0, 0.1], [0.16, 0.06], [0.34, 0.12], [0.3, -0.06], [0.2, -0.16], [0.21, -0.42], [0.36, -0.58], [0.3, -0.66], [0.13, -0.56], [0.03, -0.72]];
      for (const o of [1, -1]) {
        K.next();
        K.of(SKIN.LEATHER, UP);
        const col = o > 0 ? c : shade(c, 1.25);
        for (const m of [-1, 1]) for (const g of [[0, 1, 4, 5, 8, 9], [1, 2, 3, 4], [5, 6, 7, 8]]) K.face(g.map((i) => [m * P[i][0], P[i][1], Math.abs(P[i][0]) * 0.12]), [0, 0, o], shade(col, m > 0 ? 1.03 : 0.97), { rims: g.map(() => 0) });
      }
      K.of();
    });
  },
  scales(K, G) {
    const C = [0x3aa58a, 0x7a52c8, 0xd0503a, 0x4a8ad8];
    C.forEach((c, k) => {
      const x = -1.05 + k * 0.7;
      tray(K, x, 0.72, 0.31, 0.27, shade(c, 0.4));
      for (let r = 0; r < 3; r++) for (let q = 0; q < 4 - (r % 2); q++) {
        // Shield-shaped scales, laid like tiles.
        const [cx, z, y] = [x - 0.225 + q * 0.15 + (r % 2) * 0.075, 0.6 + r * 0.14, TOP + 0.07 - r * 0.012];
        const J = (r * 4 + q + k) % 5 === 0 ? G : K;
        const P = [[-0.075, -0.09], [0.075, -0.09], [0.085, 0.03], [0, 0.12], [-0.085, 0.03]];
        const mid = [cx, y + 0.055, z];
        J.next();
        if (J === K) K.of(SKIN.BRASS);
        P.forEach((p, i) => {
          const n = P[(i + 1) % 5];
          J.face([[cx + p[0], y - 0.02 + (p[1] < 0 ? 0.03 : 0), z + p[1]], [cx + n[0], y - 0.02 + (n[1] < 0 ? 0.03 : 0), z + n[1]], mid], [(p[0] + n[0]) * 3, 1, (p[1] + n[1]) * 3], shade(c, 0.86 + ((i * 2 + q) % 4) * 0.09), { rims: [1, 0, 0] });
        });
        if (J === K) K.of();
      }
    });
    rack(K, 0.5);
    for (let k = 0; k < 5; k++) {
      const x = -1.0 + k * 0.5;
      K.turn([x, TOP + 0.56, 0.52], [0, 0.35, 1], [[0.15, 0], [0.11, 0.05, C[(k + 1) % 4]], [0, 0.09, shade(C[(k + 1) % 4], 1.15)]], { sides: 6, squash: 1.25, stuff: SKIN.BRASS, smooth: false });
    }
  },
  gems(K, G) {
    const C = [0x5ad8ff, 0xff5a8a, 0x8aff7a, 0xffd23f];
    C.forEach((c, k) => {
      const x = -1.05 + k * 0.7;
      tray(K, x, 0.72, 0.31, 0.27, [0x3a2c4a, 0x2c2440][k % 2], 0x6a4328);
      for (let q = 0; q < 6; q++) {
        const [px, pz] = [x - 0.2 + (q % 3) * 0.2, 0.6 + Math.floor(q / 3) * 0.24];
        const r = 0.055 + hash3(q, k, 5, 714) * 0.03;
        const t = hash3(q, k, 6, 714) * TAU;
        G.turn([px, TOP + 0.02, pz], [Math.cos(t) * 0.18, 1, Math.sin(t) * 0.18], [[r * 0.7, 0], [r, r * 0.8, shade(c, 0.86)], [r * 0.55, r * 1.5, c], [0, r * 1.6, shade(c, 1.2)]], { sides: 6, smooth: false });
      }
    });
    // Two clusters stand behind on cushions, and a set of scales between.
    for (const [x, c, s] of [[-0.95, 0x5ad8ff, 0], [0.95, 0xc08aff, 3]]) {
      K.orb([x, TOP + 0.05, 0.46], [0.2, 0.06, 0.08], 0x6a1e4a, { rows: 3, sides: 8, stuff: SKIN.CLOTH });
      for (let q = 0; q < 4; q++) {
        const a = (q / 4) * TAU + s;
        G.turn([x + Math.cos(a) * 0.05, TOP + 0.08, 0.46 + Math.sin(a) * 0.03], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.2], [[0.035, 0], [0.05, 0.16 + q * 0.04, shade(c, 0.9)], [0, 0.26 + q * 0.05, shade(c, 1.15)]], { sides: 5, smooth: false });
      }
    }
    K.turn([0, TOP, 0.47], 'y', [[0.1, 0], [0.02, 0.04, GOLD], [0.015, 0.44, GOLD], [0, 0.5, GOLD]], { sides: 7, stuff: SKIN.BRASS });
    K.bar([-0.22, TOP + 0.4, 0.47], [0.22, TOP + 0.43, 0.47], 0.02, 0.025, GOLD, { stuff: SKIN.BRASS });
    for (const [s, y] of [[-1, 0.4], [1, 0.43]]) {
      for (const q of [-1, 1]) K.bar([s * 0.21, TOP + y, 0.47], [s * 0.21 + q * 0.07, TOP + y - 0.2, 0.47], 0.008, 0.008, 0x8a6a2a, { stuff: SKIN.BRASS, skip: 'nf' });
      K.turn([s * 0.21, TOP + y - 0.23, 0.47], 'y', [[0.03, 0], [0.085, 0.03, GOLD], [0, 0.012, shade(GOLD, 0.8)]], { sides: 8, stuff: SKIN.BRASS });
    }
  },
  ore(K) {
    const C = [[0xb87333, 0x5a6a5a], [0x9aa3ab, 0x5a5550], [0xe0c25a, 0x6a6258], [0x5a6470, 0x44424a]];
    C.forEach(([metal, rock], k) => {
      const x = -1.05 + k * 0.7;
      tray(K, x, 0.72, 0.31, 0.27, 0x4a3a2c);
      for (let q = 0; q < 7; q++) {
        const [px, pz, py] = [x - 0.19 + (q % 3) * 0.19, 0.6 + Math.floor((q % 6) / 3) * 0.23, TOP + (q > 5 ? 0.2 : 0.09)];
        chunkOf(K, q > 5 ? x : px, py, q > 5 ? 0.72 : pz, 0.105, q % 2 ? metal : rock, q + k * 7, q % 2 ? SKIN.BRASS : SKIN.STONE);
      }
    });
    // Ingots stacked behind.
    for (let k = 0; k < 4; k++) for (let q = 0; q < 3; q++) {
      const [x, y, c] = [-1.05 + k * 0.7 + (q === 2 ? 0 : q ? 0.12 : -0.12), TOP + (q === 2 ? 0.1 : 0), C[k][0]];
      K.hexa([[x - 0.1, y, 0.34], [x + 0.1, y, 0.34], [x + 0.1, y, 0.44], [x - 0.1, y, 0.44], [x - 0.075, y + 0.09, 0.355], [x + 0.075, y + 0.09, 0.355], [x + 0.075, y + 0.09, 0.425], [x - 0.075, y + 0.09, 0.425]], c, { stuff: k % 2 ? SKIN.IRON : SKIN.BRASS, skip: 'n' });
    }
  },
  potion(K, G) {
    K.box(-1.4, TOP, 0.44, 1.4, TOP + 0.2, 0.62, 0x6a4328, { stuff: SKIN.WOOD, skip: 'n' });
    const B = [0xff3a5c, 0x3fb8ff, 0xff8a1e, 0xc848ff, 0xffc21a, 0x5ae07a];
    for (let k = 0; k < 13; k++) {
      const back = k < 6;
      const [x, y, z] = back ? [-1.15 + k * 0.46, TOP + 0.2, 0.53] : [-1.2 + (k - 6) * 0.4, TOP, 0.82];
      const c = B[(k * 5 + (back ? 0 : 2)) % 6];
      const s = back ? 1.15 : 0.95;
      const slim = k % 3 === 1;
      const r = (slim ? 0.075 : 0.105) * s;
      const h = (slim ? 0.22 : 0.16) * s;
      const glass = 0xd4e6ee;
      G.turn([x, y, z], 'y', [[r * 0.8, 0.01], [r, h * 0.4, shade(c, 0.72)], [r * 0.82, h * 0.86, c], [r * 0.4, h, shade(c, 1.15)]], { sides: 8 });
      K.turn([x, y, z], 'y', [[r * 0.44, h * 0.98], [r * 0.34, h * 1.12, glass, SKIN.ICE], [r * 0.32, h * 1.5, glass, SKIN.ICE], [r * 0.5, h * 1.54, glass, SKIN.ICE], [r * 0.3, h * 1.6, 0x9a6a3a, SKIN.WOOD], [r * 0.26, h * 1.86, 0x9a6a3a, SKIN.WOOD], [0, h * 1.87, 0x9a6a3a, SKIN.WOOD]], { sides: 7 });
      if (!slim) K.turn([x, y, z], 'y', [[r * 1.01, h * 0.34], [r * 1.05, h * 0.36, 0xeadcb4, SKIN.PLASTER], [r * 0.97, h * 0.66, 0xeadcb4, SKIN.PLASTER]], { sides: 6, from: 0.1, to: 0.4 });
    }
  },
  bows(K) {
    drape(K, 0x3a4a34, CREAM);
    rack(K, 0.55);
    for (let k = 0; k < 5; k++) {
      const x = -1.1 + k * 0.55;
      const c = [0x8a5a34, 0x6a3f26, 0xa8763e][k % 3];
      const P = Array.from({ length: 9 }, (_, j) => {
        const t = j / 8 - 0.5;
        return [x + 0.13 - Math.cos(t * 2.6) * 0.17 + (Math.abs(t) > 0.45 ? 0.05 : 0), TOP + 0.62 + t * 1.12, 0.54];
      });
      K.line(P, (t) => 0.024 - Math.abs(t - 0.5) * 0.024, c, { sides: 5, stuff: SKIN.WOOD });
      K.bar(P[0], P[8], 0.008, 0.008, 0xefe8d6, { stuff: SKIN.ROPE, skip: 'nf' });
      K.turn(P[4], 'y', [[0.024, -0.08], [0.035, -0.07, 0x4a2a1c], [0.035, 0.07, 0x4a2a1c], [0.024, 0.08, 0x4a2a1c]], { sides: 6, stuff: SKIN.LEATHER });
    }
    // A quiver on its side, and sheaves of arrows tied by the dozen.
    for (const [x, fl] of [[-0.8, 0xb02a2a], [0.05, 0x2a5a9a], [0.85, 0x3a7a3a]]) {
      for (let k = 0; k < 5; k++) {
        const [y, z] = [TOP + 0.04 + (k > 2 ? 0.05 : 0), 0.74 + (k % 3) * 0.055 + (k > 2 ? 0.027 : 0)];
        K.bar([x - 0.3, y, z], [x + 0.26, y, z], 0.014, 0.014, 0xc8a06a, { stuff: SKIN.WOOD, skip: 'nf' });
        K.bar([x - 0.32, y, z], [x - 0.18, y, z], 0.05, 0.05, fl, { from: [0.6, 0.6], stuff: SKIN.CLOTH });
        K.bar([x + 0.25, y, z], [x + 0.34, y, z], 0.03, 0.03, 0xb4bcc8, { to: [0.05, 0.05], stuff: SKIN.IRON });
      }
      K.box(x - 0.04, TOP + 0.015, 0.7, x + 0.02, TOP + 0.12, 0.9, ROPE_C, { stuff: SKIN.ROPE });
    }
  },
  shields(K) {
    drape(K, 0x3a3a44, GOLD);
    rack(K, 0.4);
    const C = [0x8a1e1e, 0x1e4a8a, 0x2a6a3a, 0xc89a3a];
    for (let k = 0; k < 4; k++) K.in([-1.05 + k * 0.7, TOP + 0.02, 0.66], { pitch: -0.22 }, () => {
      if (k % 2) kite(K, { w: 0.52, h: 0.72, paint: C[k], rim: GOLD, badge: GOLD });
      else K.in([0, 0.31, 0.03], 0, () => {
        const S = { sides: 14, stuff: SKIN.WOOD };
        K.turn([0, 0, 0], 'z', [[0.29, -0.02], [0.3, 0.02, IRON_C, SKIN.IRON], [0.26, 0.03, IRON_C, SKIN.IRON], [0.25, 0.022, C[k]], [0.16, 0.042, C[k]], [0.15, 0.044, CREAM], [0.09, 0.052, CREAM], [0.08, 0.06, GOLD, SKIN.BRASS], [0.05, 0.1, GOLD, SKIN.BRASS], [0, 0.11, GOLD, SKIN.BRASS]], S);
        K.disc([0, 0, -0.02], [0, 0, -1], 0.29, 0x7a5232, { sides: 14, stuff: SKIN.WOOD });
      });
    });
    for (const [k, x] of [-0.7, 0.02, 0.7].entries()) K.in([x, TOP + 0.02, 0.9], { pitch: -1.35, yaw: k * 0.2 }, () => K.turn([0, 0, 0.02], 'z', [[0.13, -0.015], [0.135, 0.01, IRON_C, SKIN.IRON], [0.11, 0.02, C[(k + 1) % 4]], [0.04, 0.03, GOLD, SKIN.BRASS], [0, 0.05, GOLD, SKIN.BRASS]], { sides: 10, stuff: SKIN.WOOD }));
  },
  scrolls(K) {
    const paper = [0xeee0bc, 0xe4d2a4, 0xf4ead0];
    const roll = (x, y, z, l, c, ribbon) => {
      K.rod([x - l, y, z], [x + l, y, z], 0.048, c, { sides: 7, stuff: SKIN.PLASTER, ends: '' });
      for (const s of [-1, 1]) K.turn([x + s * l, y, z], [s, 0, 0], [[0.048, 0], [0.02, -0.012, shade(c, 0.6), SKIN.PLASTER], [0.028, 0.0, OAK_DARK], [0.03, 0.05, OAK_DARK], [0, 0.06, OAK_DARK]], { sides: 7, stuff: SKIN.WOOD });
      if (ribbon) K.turn([x, y, z], 'x', [[0.048, -0.03], [0.056, -0.025, ribbon], [0.056, 0.025, ribbon], [0.048, 0.03, ribbon]], { sides: 7, stuff: SKIN.CLOTH });
    };
    // A pyramid of scrolls at one end, an open book on a rest, a stack of tomes, one sheet unrolled.
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3 - r; q++) roll(-1.05, TOP + 0.05 + r * 0.085, 0.6 + q * 0.1 + r * 0.05, 0.24, paper[(q + r) % 3], [0xb02a2a, 0x2a5ab0, 0x2a6a3a][(q + r * 2) % 3]);
    K.next();
    K.of(SKIN.PLASTER).face([[-0.62, TOP + 0.012, 0.98], [-0.18, TOP + 0.012, 0.98], [-0.18, TOP + 0.012, 0.56], [-0.62, TOP + 0.012, 0.56]], UP, paper[0]);
    K.of(SKIN.BARE);
    for (let k = 0; k < 5; k++) K.face([[-0.56, TOP + 0.017, 0.92 - k * 0.07], [-0.24 - (k % 3) * 0.05, TOP + 0.017, 0.92 - k * 0.07], [-0.24 - (k % 3) * 0.05, TOP + 0.017, 0.9 - k * 0.07], [-0.56, TOP + 0.017, 0.9 - k * 0.07]], UP, 0x5a4a3c, { rims: [0, 0, 0, 0] });
    K.of();
    for (const z of [0.55, 0.99]) K.rod([-0.64, TOP + 0.04, z], [-0.16, TOP + 0.04, z], 0.032, paper[1], { sides: 7, stuff: SKIN.PLASTER });
    K.hexa([[0.04, TOP, 0.52], [0.62, TOP, 0.52], [0.62, TOP, 0.98], [0.04, TOP, 0.98], [0.04, TOP + 0.24, 0.52], [0.62, TOP + 0.24, 0.52], [0.62, TOP + 0.05, 0.98], [0.04, TOP + 0.05, 0.98]], 0x7a4e2c, { skip: 'n' });
    K.in([0.33, TOP + 0.145, 0.75], { pitch: 0.39 }, () => {
      K.box(-0.27, 0, -0.2, 0.27, 0.02, 0.2, RED, { stuff: SKIN.LEATHER });
      for (const s of [-1, 1]) {
        K.hexa([[0, 0.02, -0.18], [s * 0.25, 0.02, -0.18], [s * 0.25, 0.02, 0.18], [0, 0.02, 0.18], [0, 0.035, -0.18], [s * 0.25, 0.055, -0.18], [s * 0.25, 0.055, 0.18], [0, 0.035, 0.18]], 0xf2ead2, { skip: 'n' });
        for (let k = 0; k < 4; k++) K.box(s * 0.05, 0.056, -0.13 + k * 0.075, s * 0.21, 0.06, -0.115 + k * 0.075, k ? 0x5a4a3c : 0x9a2a34, { stuff: SKIN.BARE, skip: 'nabcd' });
      }
    });
    for (let k = 0; k < 4; k++) K.in([1.06, TOP + k * 0.075, 0.74], Math.PI / 2 + (k % 2 ? 0.12 : -0.1), () => book(K, { w: 0.3 - k * 0.02, h: 0.4 - k * 0.02, t: 0.074, cover: [0x2a4a7a, 0x7a2e34, 0x3a6a42, 0x5b3d86][k] }));
  },
  claws(K) {
    drape(K, 0x4a3a2c, 0xb84a2a);
    rack(K, 0.5);
    // Claws hung by size from the rail, teeth in a bowl, a horned skull for show.
    for (let k = 0; k < 9; k++) {
      const x = -1.2 + k * 0.3;
      const s = 0.8 + ((k * 5) % 4) * 0.18;
      K.line([[x, TOP + 0.48, 0.53], [x + 0.05 * s, TOP + 0.36, 0.57], [x + 0.03 * s, TOP + 0.24 - s * 0.03, 0.58], [x - 0.06 * s, TOP + 0.13 - s * 0.03, 0.56]], (t) => 0.048 * s * (1 - t * 0.92), [0xeae0c8, 0xd8ccb0, 0x5a4a44][k % 3], { sides: 6, stuff: SKIN.BONE });
      K.turn([x, TOP + 0.46, 0.53], 'y', [[0.045 * s, 0], [0.052 * s, 0.03, 0x7a3a24], [0.03, 0.07, 0x7a3a24]], { sides: 6, stuff: SKIN.LEATHER });
    }
    K.turn([-0.85, TOP + 0.012, 0.8], 'y', [[0.1, 0], [0.2, 0.08, OAK], [0.23, 0.13, shade(OAK, 1.1)], [0.17, 0.09, shade(OAK, 0.6)], [0, 0.08, shade(OAK, 0.6)]], { sides: 10, stuff: SKIN.WOOD });
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4;
      const l = k ? 0.1 : 0;
      K.turn([-0.85 + Math.cos(a) * l, TOP + 0.1, 0.8 + Math.sin(a) * l], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], [[0.035, 0], [0, 0.14, k % 2 ? 0xeae0c8 : 0xf4ecd8]], { sides: 5, stuff: SKIN.BONE });
    }
    K.in([0.05, TOP + 0.02, 0.76], 0, () => {
      const bone = 0xe6dcc4;
      K.orb([0, 0.16, -0.03], [0.15, 0.13, 0.16], bone, { rows: 5, sides: 9, stuff: SKIN.BONE });
      K.hexa([[-0.075, 0.01, 0.06], [0.075, 0.01, 0.06], [0.055, 0.01, 0.28], [-0.055, 0.01, 0.28], [-0.09, 0.17, 0.08], [0.09, 0.17, 0.08], [0.05, 0.1, 0.27], [-0.05, 0.1, 0.27]], shade(bone, 1.03), { stuff: SKIN.BONE });
      for (const s of [-1, 1]) {
        K.orb([s * 0.08, 0.17, 0.095], [0.035, 0.03, 0.035], 0x17110c, { rows: 3, sides: 6, stuff: SKIN.DARK });
        K.line([[s * 0.11, 0.24, -0.04], [s * 0.26, 0.31, -0.06], [s * 0.34, 0.45, 0.02]], (t) => 0.05 * (1 - t * 0.9), 0x5a4a3c, { sides: 6, stuff: SKIN.BONE });
        K.turn([s * 0.04, 0.03, 0.26], [0, -1, 0.1], [[0.014, 0], [0, 0.05, 0xf4ecd8]], { sides: 4, stuff: SKIN.BONE });
      }
    });
    for (let k = 0; k < 5; k++) {
      const x = 0.6 + k * 0.17;
      K.line([[x, TOP + 0.05, 0.6], [x + 0.02, TOP + 0.09, 0.76], [x - 0.02, TOP + 0.03, 0.95]], (t) => 0.045 * (1 - t * 0.9), [0xeae0c8, 0x4a4240][k % 2], { sides: 6, stuff: SKIN.BONE });
    }
  },
};
export const STALL_GOODS = Object.keys(GOODS);

/** A tender's stall: a boarded counter of wares under a striped awning, stock on the shelves behind, the coin on its sign. */
export function buildTenderStall(seed, awning, goods) {
  const [K, G] = trio(seed);
  const wood = 0x7a4e2c;
  const [hi, lo] = [3.62, 2.62];
  const roofY = (z) => lo + ((1.4 - z) / 2.8) * (hi - lo);
  for (const x of [-1.66, 1.66]) for (const z of [-1.06, 1.06]) K.box(x - 0.075, 0, z - 0.075, x + 0.075, roofY(z) - 0.04, z + 0.075, shade(wood, x * z > 0 ? 0.9 : 0.98), { stuff: SKIN.WOOD, grain: UP, skip: 'nf' });
  for (const z of [-1.06, 1.06]) K.bar([-1.86, roofY(z) - 0.11, z], [1.86, roofY(z) - 0.11, z], 0.1, 0.11, shade(wood, 0.86), { up: UP, stuff: SKIN.WOOD });
  for (const x of [-1.66, 1.66]) {
    K.bar([x, roofY(-1.3) - 0.09, -1.3], [x, roofY(1.34) - 0.09, 1.34], 0.08, 0.09, shade(wood, 1.05), { up: UP, stuff: SKIN.WOOD });
    K.bar([x, 1.95, -1.06], [x, 2.55, -0.45], 0.06, 0.08, shade(wood, 1.1), { up: [1, 0, 0], stuff: SKIN.WOOD });
  }
  // The awning, sagging between its rails, with a scalloped hem before and behind.
  const n = 10;
  const tone = (i) => awning[i % 2];
  K.cloth(n, 3, (i, j) => {
    const z = -1.4 + (j / 3) * 2.8;
    return [-2 + i * 0.4, roofY(z) + 0.05 - (j % 3 ? 0.05 : 0), z];
  }, tone, { out: UP, seams: true });
  for (const [z, s] of [[1.405, 1], [-1.405, -1]]) for (let i = 0; i < n; i++) {
    const [a, b, y] = [-2 + i * 0.4, -1.6 + i * 0.4, roofY(z) + 0.05];
    const P = [[a, y, z], [a, y - 0.2, z + s * 0.01], [a + 0.11, y - 0.3, z + s * 0.015], [b - 0.11, y - 0.3, z + s * 0.015], [b, y - 0.2, z + s * 0.01], [b, y, z]];
    K.next();
    K.of(SKIN.CLOTH, UP).face(P, [0, 0, s], shade(tone(i), 0.95), { rims: [0, 0, 1, 0, 0, 0] });
    K.face(P, [0, 0, -s], shade(tone(i), 0.7), { rims: [0, 0, 0, 0, 0, 0] });
  }
  K.of();
  // The counter: boards between posts, a panel in the awning's colour, a worn top.
  const front = new Wall([-1.55, 0, 1.0], [1, 0, 0], 3.1);
  K.boards(front.at(0, 0.06), [3.1, 0, 0], [0, 1.04, 0], 4, 0.05, (k) => (k === 2 ? shade(awning[0], 0.86) : shade(0x8a5f38, 0.92 + (k % 2) * 0.1)), { skip: 'nf' });
  for (const l of [0.06, 1.05, 2.05, 3.04]) block(K, front, l - 0.055, l + 0.055, 0, 1.12, 0, 0.045, shade(wood, 0.9), { stuff: SKIN.WOOD, grain: UP, skip: 'anf' });
  for (const s of [-1, 1]) K.boards(s > 0 ? [1.55, 0.06, 1] : [-1.55, 0.06, 0.4], [0, 0, -s * 0.6], [0, 1.04, 0], 3, 0.04, (k) => shade(0x855a35, 0.92 + (k % 2) * 0.1), { skip: 'nf' });
  K.boards([-1.64, TOP, 1.12], [3.28, 0, 0], [0, 0, -0.78], 4, 0.07, (k) => shade(0x9a6b3d, 0.93 + ((k * 3) % 4) * 0.05), { ragged: 0.015 });
  // Shelves at the back, open to the tender, boarded toward the square.
  K.boards([1.6, 0.05, -1.0], [-3.2, 0, 0], [0, 1.55, 0], 6, 0.04, (k) => shade(0x7a5232, 0.92 + ((k * 3) % 4) * 0.05), { both: true, skip: 'nf' });
  for (const x of [-1.56, 0, 1.56]) K.box(x - 0.03, 0, -0.99, x + 0.03, 1.6, -0.66, shade(wood, 0.95), { stuff: SKIN.WOOD, grain: UP, skip: 'n' });
  for (const y of [0.52, 1.06, 1.6]) K.box(-1.6, y - 0.045, -1.0, 1.6, y, -0.64, shade(0x9a6b3d, y > 1.5 ? 1.05 : 0.95), { stuff: SKIN.WOOD });
  // The stock: bales, boxes and jars in the stall's own colours.
  const stock = [awning[0], 0xc8a060, shade(awning[0], 1.2), 0x8a6a4a, awning[1]];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
    const q = hash3(k, r, seed, 715);
    if (q < 0.16) continue;
    const [x, y, c] = [-1.28 + k * 0.512, 0.52 * r + 0.52 + (r === 2 ? 0.04 : 0), stock[Math.floor(hash3(k, r, seed, 716) * 5)]];
    if (q < 0.5) K.box(x - 0.17, y, -0.92, x + 0.17, y + 0.16 + q * 0.3, -0.68, c, { stuff: r % 2 ? SKIN.WOOD : SKIN.CLOTH, skip: 'na' });
    else if (q < 0.76) K.turn([x, y, -0.8], 'y', [[0.09, 0], [0.13, 0.12, c], [0.11, 0.24, c], [0.07, 0.28, shade(c, 0.8)], [0.08, 0.32, 0x9a6a3a], [0, 0.34, 0x9a6a3a]], { sides: 7, stuff: SKIN.CLAY });
    else for (const [dx, dy] of [[-0.09, 0.08], [0.09, 0.08], [0, 0.22]]) K.rod([x + dx, y + dy, -0.94], [x + dx, y + dy, -0.66], 0.082, shade(c, 0.95 + dy * 0.5), { sides: 6, stuff: SKIN.CLOTH });
  }
  GOODS[goods]?.(K, G, seed);
  // The sign, hung out from the right front post: a board with the Exchange's coin.
  K.box(1.68, 2.3, 1.1, 2.0, 2.36, 1.16, IRON_DARK, { stuff: SKIN.IRON });
  K.box(1.3, 1.84, 1.33, 1.98, 2.26, 1.38, 0x5a3a24, { stuff: SKIN.WOOD });
  K.box(1.27, 2.24, 1.32, 2.0, 2.29, 1.39, shade(GOLD, 0.8), { stuff: SKIN.BRASS });
  K.turn([1.64, 2.05, 1.38], 'z', [[0.15, 0], [0.145, 0.02, GOLD], [0.11, 0.012, shade(GOLD, 0.82)], [0, 0.03, shade(GOLD, 1.08)]], { sides: 12, stuff: SKIN.BRASS });
  for (const x of [1.4, 1.88]) K.bar([x, 2.28, 1.355], [x, roofY(1.355) + 0.02, 1.355], 0.015, 0.015, IRON_DARK, { stuff: SKIN.IRON, skip: 'nf' });
  if (goods === 'ore' || goods === 'hides') K.in([-1.35, 0, 1.24], 0.12, () => crate(K, { w: 0.34, h: 0.3, d: 0.24, brace: false, nails: false }));
  return pieces(K, G);
}
