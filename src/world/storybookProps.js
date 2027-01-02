import { ShapeUtils, Vector2 } from 'three';
import { along, blobby, hash3, limb, pick, polar, shade, shell, SKIN, TAU, UP } from './formKit.js';
import { loft, ngon, pieces, pole, rect, trio } from './dwarfKit.js';
import { ropeCoil, sag } from './furnish.js';
import { go, lerp3 } from './cutKit.js';
import { LETTERS as FONT } from './glyphs.js';

/**
 * What stands between the covers of the Unwritten Tale and round its gate: cards cut with a knife and stood up on tabs, rolled
 * and folded paper, washes of colour that stop at a pen line, and the things somebody wrote it with, at the size they have to
 * the written. Metres, y up, each facing +z about its own foot. Where they stand, and what moves them, is in storybook.js.
 */

const PAPER = [0xb8aa8a, 0xaea080, 0xc2b494];
const WHITE = 0xccc2aa;
const EDGE = 0x8c7c5c;
const DEEP = 0x7c6c4c;
const INK = 0x181a2a;
const INK_HI = 0x343a5c;
const BLUE = [0x3c5a94, 0x34508a, 0x466aa4];
const SLATE = [0x5c6a80, 0x525f74, 0x68768c];
const GREEN = [0x5c7a4a, 0x527042, 0x688654];
const ROSE = [0x94404c, 0x883844, 0xa04c58];
const OCHRE = [0xa8803a, 0x9a7432, 0xb48c46];
const RUST = [0x9a5a34, 0x8c502e, 0xa8663e];
const PLUM = [0x5a4470, 0x503c66, 0x664e7c];
const GOLD = 0xa87c30;
const GOLD_HI = 0xcc9c44;
const GOLD_LO = 0x6c4c1c;
const BRASS = 0x94743a;
const WAX = [0x8a2026, 0x7a1a20, 0x9a2a30];
const WOOD = [0x64462e, 0x583c26, 0x705034];
const WOOD_LO = 0x3c2818;
const LEATHER = [0x6a3a2a, 0x2e4a4a, 0x4a3260, 0x5c4420, 0x2e3e64, 0x5a2430];
const GRAPH = 0x54545e;
const STRING = 0x9a8a6a;
const CANDLE = 0xffc060;
const CANDLE_HI = 0xffe8b0;
const PEN = 0x8ab0ff;
const CARD = SKIN.PLASTER;

const r1 = (seed, a, b = 0) => hash3(a, b, seed, 1401);
const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
/** Points round a closed line: `at(a)` is how far out it is at angle a. */
const round = (n, at, x = 0, y = 0, from = 0) => Array.from({ length: n }, (_, k) => { const a = from + (k / n) * TAU; const q = typeof at === 'number' ? at : at(a, k); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
const starPts = (n, r, k = 0.42, x = 0, y = 0, turn = 0) => round(n * 2, (a, j) => (j % 2 ? r * k : r), x, y, Math.PI / 2 + turn);
const heartPts = (s, x = 0, y = 0) => Array.from({ length: 22 }, (_, k) => { const t = (k / 22) * TAU; return [x + (s * 16 * Math.sin(t) ** 3) / 17, y + (s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 17]; });
const spadePts = (s, x = 0, y = 0) => [...heartPts(s * 0.86).slice(0, 11).map(([a, b]) => [x + a, y - b + s * 0.1]), [x + s * 0.06, y - s * 0.3], [x + s * 0.34, y - s * 0.98], [x - s * 0.34, y - s * 0.98], [x - s * 0.06, y - s * 0.3], ...heartPts(s * 0.86).slice(12).map(([a, b]) => [x + a, y - b + s * 0.1])];
const diamondPts = (s, x = 0, y = 0) => [[x, y + s], [x - s * 0.66, y], [x, y - s], [x + s * 0.66, y]];
const areaOf = (P) => P.reduce((s, p, k) => { const q = P[(k + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

/** A pen line `w` wide through points of the plane z, seen from in front (`side` 1) or behind. */
function stroke(K, pts, z, w, c, { closed = false, side = 1, lift = 0.006, taper = false } = {}) {
  const n = pts.length;
  const last = closed ? n : n - 1;
  const [L, R] = [[], []];
  for (let k = 0; k < n; k++) {
    const a = pts[closed ? (k + n - 1) % n : Math.max(0, k - 1)];
    const b = pts[closed ? (k + 1) % n : Math.min(n - 1, k + 1)];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy) || 1;
    const h = (w / 2) * (taper ? 0.25 + 0.75 * Math.sin((k / (n - 1)) * Math.PI) : 1);
    L.push([pts[k][0] - (dy / l) * h, pts[k][1] + (dx / l) * h, z + lift * side]);
    R.push([pts[k][0] + (dy / l) * h, pts[k][1] - (dx / l) * h, z + lift * side]);
  }
  for (let k = 0; k < last; k++) { const j = (k + 1) % n; K.face([L[k], R[k], R[j], L[j]], [0, 0, side], c, { stuff: CARD }); }
}
/** A line drawn in from the edge of a shape by `d`. */
const inset = (P, d) => { const s = Math.sign(areaOf(P)); return P.map((p, k) => { const a = P[(k + P.length - 1) % P.length]; const b = P[(k + 1) % P.length]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(dx, dy) || 1; return [p[0] - (dy / l) * d * s, p[1] + (dx / l) * d * s]; }); };
/** A card cut to shape in the plane z: both its faces, its cut edge, and the pen line round it. `c` is a tone or (x, y) => tone. */
function card(K, pts, c, { z = 0, t = 0.07, back = c, edge = EDGE, line = INK, lw = 0.05, by = 0.07 } = {}) {
  const tone = (f, P) => (typeof f === 'function' ? f(P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length) : f);
  K.next();
  for (const f of ShapeUtils.triangulateShape(pts.map((p) => new Vector2(p[0], p[1])), [])) {
    const P = f.map((k) => pts[k]);
    K.face(P.map((p) => [p[0], p[1], z + t / 2]), [0, 0, 1], tone(c, P), { stuff: CARD, end: false });
    K.face(P.map((p) => [p[0], p[1], z - t / 2]), [0, 0, -1], tone(back, P), { stuff: CARD, end: false });
  }
  const s = Math.sign(areaOf(pts));
  for (let k = 0; k < pts.length; k++) { const [a, b] = [pts[k], pts[(k + 1) % pts.length]]; K.face([[a[0], a[1], z - t / 2], [b[0], b[1], z - t / 2], [b[0], b[1], z + t / 2], [a[0], a[1], z + t / 2]], [(b[1] - a[1]) * s, -(b[0] - a[0]) * s, 0], edge, { stuff: CARD }); }
  if (line != null) for (const side of [1, -1]) stroke(K, inset(pts, by), z + (t / 2) * side, lw, line, { closed: true, side });
}
/** Lines of handwriting in a box of the plane z: words of up-and-down, `h` their height. */
function script(K, x0, y0, x1, y1, z, h, seed, c = INK, { side = 1, step = h * 2.1, w = h * 0.16 } = {}) {
  let n = 0;
  for (let y = y1 - h; y > y0; y -= step) { let x = x0; for (let i = 0; i < 40; i++) { const l = h * (1.4 + r1(seed, n, i) * 3); if (x + l > x1) break; const m = Math.max(3, Math.round(l / h * 2.2)); stroke(K, Array.from({ length: m + 1 }, (_, k) => [x + (l * k) / m, y + (k % 2 ? 0.5 : 0) * h * (0.5 + r1(seed + 3, n * 40 + i, k) * (r1(seed, k, i) > 0.8 ? 1.4 : 0.6))]), z, w, c, { side }); x += l + h * 0.8; } n++; }
}
/** Raised letters, their middle at (x, y), on the plane z. */
function sign(K, text, x, y, z, px, c, { deep = 0.03, stuff = CARD } = {}) {
  let w = -1;
  for (const ch of text) w += FONT[ch] ? FONT[ch][0].length + 1 : 3;
  K.letters(text, FONT, [x - (w * px) / 2, y - px * 3.5, z], [1, 0, 0], [0, 1, 0], px, c, { deep, stuff });
}
/** The tab a card is stood up by: folded back along its foot, a slot each side of it. */
function tab(K, x0, x1, z = 0, deep = 0.5) {
  K.face([[x0, 0.02, z], [x1, 0.02, z], [x1 - 0.14, 0.02, z + deep], [x0 + 0.14, 0.02, z + deep]], UP, PAPER[2], { stuff: CARD });
  for (let k = 0; k < 5; k++) { const t = x0 + 0.1 + ((x1 - x0 - 0.2) * (k + 0.25)) / 5; K.face([[t, 0.028, z + 0.05], [t + 0.08, 0.028, z + 0.05], [t + 0.08, 0.028, z + 0.09], [t, 0.028, z + 0.09]], UP, GRAPH, { stuff: CARD }); }
}
/** A string down from above to (x, y, z). */
const string = (K, x, y, z, up = 14) => K.line([[x, y, z], [x, up, z]], 0.014, STRING, { sides: 3 });
/** A feather: `len` long, up along y from the origin, curving over by `bow`; its vane is cut here and there. */
function feather(K, len, wide, bow, tones, seed = 1, { quill = WHITE, bare = 0.2 } = {}) {
  const at = (t) => [Math.sin(t * 1.7) * bow * t, t * len, 0];
  limb(K, along(at, 14), (t) => wide * 0.075 * (1.1 - t), quill, { sides: 5, stuff: SKIN.BONE });
  for (const s of [-1, 1]) shell(K, 18, 3, (i, j) => { const t = bare + (1 - bare) * (i / 18); const u = (i / 18); const w = wide * (s > 0 ? 0.78 : 1) * Math.sin(Math.min(1, u * 3.2) * 1.571) * Math.cos(Math.max(0, u - 0.35) * 2.2); const notch = j === 3 && r1(seed, i, s) > 0.74 ? 0.72 : 1; const p = at(Math.max(0, t - (j / 3) * 0.02)); return [p[0] + s * w * (j / 3) * notch, p[1] + (j / 3) * w * 0.7, (j / 3) ** 2 * w * 0.3]; }, (i, j) => (((i + j) % 5 === 0) ? shade(tones[0], 0.86) : pick(tones, i, j, seed)), { side: s, stuff: CARD, smooth: 0.6 });
  for (const s of [-1, 1]) shell(K, 18, 3, (i, j) => { const t = bare + (1 - bare) * (i / 18); const u = (i / 18); const w = wide * (s > 0 ? 0.78 : 1) * Math.sin(Math.min(1, u * 3.2) * 1.571) * Math.cos(Math.max(0, u - 0.35) * 2.2); const notch = j === 3 && r1(seed, i, s) > 0.74 ? 0.72 : 1; const p = at(Math.max(0, t - (j / 3) * 0.02)); return [p[0] + s * w * (j / 3) * notch, p[1] + (j / 3) * w * 0.7, (j / 3) ** 2 * w * 0.3 - 0.01]; }, (i, j) => shade(pick(tones, i, j, seed), 0.8), { side: -s, stuff: CARD, smooth: 0.6 });
}
/** One bound book lying flat, its middle at the origin: w along x, d along z, t thick; its spine looks to +z. */
function tome(K, w, d, t, seed, { title = true } = {}) {
  const c = LEATHER[seed % LEATHER.length];
  const b = Math.min(0.12, t * 0.16);
  K.box(-w / 2, 0, -d / 2, w / 2, b, d / 2, c, { stuff: SKIN.LEATHER });
  K.box(-w / 2, t - b, -d / 2, w / 2, t, d / 2, c, { stuff: SKIN.LEATHER });
  const n = Math.max(3, Math.round(t / 0.16));
  for (let k = 0; k < n; k++) { const e = 0.07 + r1(seed, k) * 0.06; K.box(-w / 2 + e, b + ((t - b * 2) * k) / n, -d / 2 + e, w / 2 - e, b + ((t - b * 2) * (k + 1)) / n, d / 2 - 0.06, PAPER[k % 3], { stuff: CARD }); }
  shell(K, 10, 4, (i, j) => [-w / 2 + (w * i) / 10, (t * j) / 4, d / 2 - 0.04 + Math.sin((j / 4) * Math.PI) * 0.16], () => c, { side: -1, stuff: SKIN.LEATHER, smooth: 0.8 });
  for (const u of [-0.38, -0.3, 0.3, 0.38]) shell(K, 1, 4, (i, j) => [w * u + (i - 0.5) * 0.09, (t * j) / 4, d / 2 - 0.02 + Math.sin((j / 4) * Math.PI) * 0.17], () => GOLD_HI, { side: -1, stuff: SKIN.BRASS });
  if (title) { const m = 3 + (seed % 3); for (let k = 0; k < m; k++) K.box(-w * 0.18 + (k * w * 0.36) / m, t * 0.34, d / 2 + 0.11, -w * 0.18 + ((k + 0.7) * w * 0.36) / m, t * 0.66, d / 2 + 0.15, GOLD, { stuff: SKIN.BRASS }); }
}

/* ------------------------------------------------------------------ all through the book ------------------------------------------------------------------ */

/** A lantern on a post that was drawn in one go: folded paper, lit from in it. */
export function buildPaperLantern(seed = 1, { h = 2.9 } = {}) {
  const [K, G, W] = trio(seed * 13 + 4);
  const s = seed % 2 ? 1 : -1;
  const pts = [[0, 0, 0], [0.03, h * 0.4, 0.02], [-0.04, h * 0.8, 0], [0.02 * s, h * 1.08, 0], [0.3 * s, h * 1.24, 0], [0.62 * s, h * 1.16, 0], [0.64 * s, h * 1.04, 0]];
  limb(K, pts, (t) => 0.085 * (1.25 - t * 0.7), INK, { sides: 6, stuff: SKIN.ICE });
  blobby(K, [0, 0.06, 0], [0.42, 0.1, 0.36], INK, { sides: 11, rows: 3, stuff: SKIN.ICE, bump: (a, b) => Math.sin(a * 5) * 0.12 });
  limb(K, along((t) => [0.02 - s * Math.sin(t * 4.6) * 0.3 * t, h * 0.74 + t * 0.24 - t * t * 0.3, 0], 8), (t) => 0.035 * (1.2 - t), INK, { sides: 5, stuff: SKIN.ICE });
  const [x, y] = [0.64 * s, h * 1.04 - 0.1];
  const R = [0.1, 0.34, 0.4, 0.34, 0.1];
  for (let k = 0; k < 4; k++) loft(W, [ngon(8, R[k], y - k * 0.2, { x, spin: 0.5 * (k % 2) }), ngon(8, R[k + 1], y - (k + 1) * 0.2, { x, spin: 0.5 * ((k + 1) % 2) })], (b, j) => (j % 2 ? CANDLE : CANDLE_HI), { ends: '' });
  for (const [dy, r] of [[0.03, 0.15], [-0.84, 0.15]]) K.turn([x, y + dy, 0], 'y', [[r, 0], [r * 1.1, 0.03, GOLD_HI, SKIN.BRASS], [0.02, 0.07, GOLD, SKIN.BRASS]], { sides: 8 });
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; K.line([[x + Math.cos(a) * 0.36, y - 0.2, Math.sin(a) * 0.36], [x + Math.cos(a) * 0.42, y - 0.4, Math.sin(a) * 0.42], [x + Math.cos(a) * 0.36, y - 0.6, Math.sin(a) * 0.36]], 0.012, EDGE, { sides: 3 }); }
  K.line([[x, y - 0.84, 0], [x + 0.02, y - 1.1, 0]], 0.03, ROSE[0], { sides: 4 });
  G.orb([x, y - 0.4, 0], 0.16, CANDLE_HI, { rows: 4, sides: 7 });
  return pieces(K, G, W);
}
/** Sheets that have come out: lying, curling, one folded into something. */
export function buildScraps(seed = 1) {
  const [K] = trio(seed * 17 + 9);
  for (let k = 0; k < 4; k++) { const a = k * 2.1 + seed; const [x, z] = [Math.cos(a) * 0.55 * (0.4 + r1(seed, k)), Math.sin(a) * 0.55 * (0.4 + r1(seed, k))]; K.in([x, 0.012 + k * 0.012, z], a * 1.7, () => { const curl = 0.1 + r1(seed, k, 4) * 0.22; shell(K, 5, 1, (i, j) => [-0.24 + i * 0.096, Math.max(0, (i - 3) / 2) ** 2 * curl, (j - 0.5) * 0.66], () => PAPER[k % 3], { stuff: CARD, smooth: 0.5 }); for (let i = 0; i < 7; i++) K.face([[-0.19, 0.008, -0.27 + i * 0.08], [0.02 + r1(seed, k, i) * 0.1, 0.008, -0.27 + i * 0.08], [0.02 + r1(seed, k, i) * 0.1, 0.008, -0.25 + i * 0.08], [-0.19, 0.008, -0.25 + i * 0.08]], UP, INK_HI, { stuff: CARD }); }); }
  return pieces(K);
}
/** A draft somebody thought better of. */
export function buildCrumple(seed = 1) {
  const [K] = trio(seed * 19 + 2);
  for (const [x, z, r] of [[0, 0, 0.5], [0.72, 0.3, 0.32], [-0.5, 0.5, 0.26]].slice(0, 1 + (seed % 3))) { K.chunk([x, r * 0.8, z], [r, r * 0.92, r], (n, k) => PAPER[k % 3], { n: 22, seed: seed * 7 + r * 30, stuff: CARD }); for (let k = 0; k < 5; k++) { const a = k * 1.3 + seed; K.face([[x + Math.cos(a) * r * 1.0, r * (0.8 + Math.sin(k) * 0.4), z + Math.sin(a) * r * 1.0], [x + Math.cos(a + 0.3) * r * 1.0, r * (0.84 + Math.sin(k) * 0.4), z + Math.sin(a + 0.3) * r], [x + Math.cos(a + 0.3) * r * 1.0, r * (0.9 + Math.sin(k) * 0.4), z + Math.sin(a + 0.3) * r], [x + Math.cos(a) * r, r * (0.86 + Math.sin(k) * 0.4), z + Math.sin(a) * r]], [Math.cos(a), 0, Math.sin(a)], INK_HI, { stuff: CARD }); } }
  return pieces(K);
}
/** Words lying on the page, `px` a dot of them; read from the south. */
export function buildWords(text, px = 0.3, c = INK) {
  const [K] = trio(41);
  let w = -1;
  for (const ch of text) w += FONT[ch] ? FONT[ch][0].length + 1 : 3;
  K.letters(text, FONT, [(-w * px) / 2, 0.005, px * 3.5], [1, 0, 0], [0, 0, -1], px, c, { deep: 0.025, stuff: SKIN.ICE });
  return pieces(K);
}
/** Pages of a library: books as high as a house, on their feet, one leaning. Back at z -0.9. */
export function buildBookRow(seed = 1) {
  const [K] = trio(seed * 23 + 6);
  let x = -2.3;
  for (let k = 0; x < 1.9; k++) {
    const [t, h, d] = [0.46 + r1(seed, k) * 0.5, 2.5 + r1(seed, k, 2) * 1.7, 1.3 + r1(seed, k, 3) * 0.3];
    const lean = k && r1(seed, k, 5) > 0.72 ? -0.16 : 0;
    K.in([x + t / 2 - (lean ? 0.3 : 0), 0, 0], { pitch: 0, roll: lean }, () => K.in([0, h / 2, 0], { roll: Math.PI / 2 }, () => K.in([0, -t / 2, -0.1], 0, () => tome(K, h, d, t, seed * 3 + k))));
    x += t + 0.05 + (lean ? 0.44 : 0);
  }
  return pieces(K);
}

/* ------------------------------------------------------------------ the first page ------------------------------------------------------------------ */

/** What is pasted inside a cover: EX LIBRIS and whose, back at z 0; and the pocket with the card that says when it is due. */
export function buildBookplate() {
  const [K] = trio(211);
  card(K, [[-1.5, 0.5], [1.5, 0.5], [1.5, 4.3], [-1.5, 4.3]], PAPER[2], { z: 0.06, t: 0.05, by: 0.14, lw: 0.07 });
  stroke(K, [[-1.24, 0.76], [1.24, 0.76], [1.24, 4.04], [-1.24, 4.04]], 0.085, 0.03, GOLD_LO, { closed: true });
  sign(K, 'EX LIBRIS', 0, 3.6, 0.085, 0.046, INK, { deep: 0.012 });
  // An open book, a quill over it, and a name struck out.
  for (const s of [-1, 1]) { card(K, [[0, 1.9], [s * 0.86, 2.1], [s * 0.86, 2.9], [0, 2.7]], WHITE, { z: 0.1, t: 0.03, lw: 0.03, by: 0.03 }); for (let k = 0; k < 4; k++) stroke(K, [[s * 0.14, 2.1 + k * 0.14], [s * 0.74, 2.24 + k * 0.14]], 0.118, 0.03, INK_HI); }
  K.in([0.3, 2.2, 0.16], { roll: -0.6 }, () => feather(K, 1.5, 0.24, 0.2, [ROSE[0], ROSE[2]], 3));
  script(K, -0.7, 1.2, 0.8, 1.66, 0.085, 0.2, 4); stroke(K, [[-0.8, 1.44], [0.9, 1.52]], 0.09, 0.06, WAX[2]);
  return pieces(K);
}
/** The library's date card in its pocket, as tall as two hunters; every stamp on it is late. Back at z 0. */
export function buildDueCard() {
  const [K] = trio(212);
  card(K, [[-0.95, 1.1], [0.95, 1.1], [0.95, 4.2], [-0.95, 4.2]], WHITE, { z: 0.1, t: 0.05, by: 0.1 });
  sign(K, 'DATE DUE', 0, 3.84, 0.125, 0.034, INK, { deep: 0.01 });
  for (let k = 0; k < 7; k++) { stroke(K, [[-0.82, 3.5 - k * 0.24], [0.82, 3.5 - k * 0.24]], 0.125, 0.018, BLUE[2]); if (k < 6) K.in([-0.38 + (k % 2) * 0.7, 3.37 - k * 0.24, 0.126], { roll: (r1(2, k) - 0.5) * 0.2 }, () => sign(K, k === 5 ? 'NEVER' : `${3 + k * 4} ${['MAY', 'JUN', 'OCT', 'DEC', 'MAR'][k]}`, 0, 0, 0, 0.018, k === 5 ? WAX[2] : PLUM[0], { deep: 0.008 })); }
  card(K, [[-1.2, 0.4], [1.2, 0.4], [1.2, 1.9], [0.5, 2.0], [0, 1.7], [-0.5, 2.0], [-1.2, 1.9]], OCHRE[0], { z: 0.17, t: 0.04, by: 0.1 });
  sign(K, 'OVERDUE', 0, 1.06, 0.19, 0.04, WAX[0], { deep: 0.012 });
  return pieces(K);
}
/** A cottage that stands up when the page is turned: a front, two gables, a roof, a light in its windows, and smoke on a wire. 5 by 3. */
export function buildPopCottage(seed = 1) {
  const [K, G] = trio(seed * 29 + 5);
  const wash = [OCHRE[2], ROSE[2], SLATE[2]][seed % 3];
  const roof = [RUST, SLATE, PLUM][seed % 3];
  const [w, d, h] = [2.1, 1.15, 2.1];
  // The walls: four cards, each on its fold.
  for (const s of [1, -1]) K.in([0, 0, s * d], s > 0 ? 0 : Math.PI, () => card(K, [[-w, 0], [w, 0], [w, h], [-w, h]], s > 0 ? PAPER[2] : PAPER[1], { by: 0.09 }));
  for (const s of [1, -1]) K.in([s * w, 0, 0], (s * Math.PI) / 2, () => { card(K, [[-d, 0], [d, 0], [d, h], [0, h + 1.5], [-d, h]], PAPER[0], { by: 0.09 }); stroke(K, [[-d + 0.1, h], [d - 0.1, h]], 0.036, 0.04, INK); });
  // The wash on the front stops short of its lines.
  card(K, [[-w + 0.16, 0.14], [-0.66, 0.1], [-0.66, h - 0.24], [-w + 0.22, h - 0.2]], wash, { z: d + 0.045, t: 0.02, line: null }); card(K, [[0.66, 0.12], [w - 0.2, 0.16], [w - 0.14, h - 0.22], [0.66, h - 0.18]], wash, { z: d + 0.045, t: 0.02, line: null });
  card(K, [[-0.5, 0], [0.5, 0], [0.5, 1.2], ...round(7, 0.5, 0, 1.2).slice(1, 4), [-0.5, 1.2]], RUST[0], { z: d + 0.09, t: 0.05, by: 0.06, lw: 0.04 }); K.orb([0.3, 0.75, d + 0.16], 0.06, GOLD_HI, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  for (const x of [-1.36, 1.36]) { G.box(x - 0.34, 0.86, d + 0.06, x + 0.34, 1.6, d + 0.075, CANDLE); K.box(x - 0.42, 0.78, d + 0.05, x + 0.42, 0.86, d + 0.14, WHITE, { stuff: CARD }); for (const u of [-0.4, 0, 0.4]) K.box(x + u * 0.94 - 0.03, 0.86, d + 0.06, x + u * 0.94 + 0.03, 1.64, d + 0.11, INK, { stuff: CARD }); for (const y of [1.22, 1.62]) K.box(x - 0.42, y, d + 0.06, x + 0.42, y + 0.05, d + 0.11, INK, { stuff: CARD }); }
  // The roof: two leaves over the ridge, tiles drawn on in rows.
  const slope = Math.hypot(d + 0.34, 1.5 + 0.2);
  for (const s of [1, -1]) K.in([0, h + 1.56, 0], { yaw: s > 0 ? 0 : Math.PI }, () => K.in([0, 0, 0], { pitch: -Math.atan2(d + 0.34, 1.7) }, () => { card(K, [[-w - 0.4, -slope], [w + 0.4, -slope], [w + 0.28, 0.02], [-w - 0.28, 0.02]], roof[0], { by: 0.07 }); for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) { const x = -w - 0.1 + ((i + (r % 2) * 0.5) * (w * 2)) / 8.6; if (x + 0.4 > w + 0.3) continue; stroke(K, along((t) => [x + t * 0.44, -slope + 0.32 + r * 0.34 - Math.sin(t * Math.PI) * 0.16], 5), 0.036, 0.035, INK); } }));
  K.box(0.86, h + 0.7, -0.5, 1.4, h + 2.2, 0, PAPER[1], { stuff: CARD }); K.box(0.8, h + 2.2, -0.56, 1.46, h + 2.34, 0.06, RUST[1], { stuff: CARD });
  limb(K, along((t) => [1.13 + Math.sin(t * 5) * 0.26 * t, h + 2.3 + t * 1.7, -0.25], 12), (t) => 0.02, INK, { sides: 4 });
  for (const [t, r] of [[0.4, 0.22], [0.7, 0.32], [1, 0.44]]) K.in([1.13 + Math.sin(t * 5) * 0.26 * t, h + 2.3 + t * 1.7, -0.22], 0, () => card(K, round(12, (a) => r * (1 + 0.16 * Math.cos(a * 4))), WHITE, { t: 0.04, by: 0.05, lw: 0.03 }));
  tab(K, -w, w, d + 0.02, 0.6); tab(K, -0.9, 0.9, -d - 0.5, 0.5);
  return pieces(K, G);
}
/** A clump of cut flowers, or a hedge of them, on a folded foot: `kind` 0 daisies, 1 tulips, 2 a toothed strip of grass. */
export function buildCutFlowers(seed = 1, kind = seed % 3) {
  const [K] = trio(seed * 31 + 7);
  if (kind === 2) { for (const [z, k] of [[0, 0], [0.3, 1]]) card(K, [[-1.2, 0], [1.2, 0], ...Array.from({ length: 15 }, (_, i) => [1.2 - (i + 0.5) * 0.16, i % 2 ? 0.2 : 0.55 + r1(seed, i, k) * 0.5])], GREEN[k], { z, t: 0.04, by: 0.045, lw: 0.028 }); tab(K, -1.1, 1.1, 0.3, 0.34); return pieces(K); }
  for (let k = 0; k < 5; k++) {
    const [x, z, h] = [(k - 2) * 0.36, (r1(seed, k) - 0.5) * 0.7, 0.75 + r1(seed, k, 2) * 0.6];
    const c = [ROSE, BLUE, OCHRE, PLUM][(k + seed) % 4];
    limb(K, [[x, 0, z], [x + 0.06, h * 0.5, z], [x, h, z]], 0.03, GREEN[1], { sides: 4, stuff: CARD });
    K.in([x, h * 0.34, z], 0, () => card(K, [[0, 0], [0.3, 0.16], [0.36, 0.4], [0.1, 0.26]], GREEN[2], { t: 0.03, line: null }));
    K.in([x, h, z + 0.04], { pitch: 0.35, yaw: (r1(seed, k, 5) - 0.5) * 0.8 }, () => { if (kind) card(K, [[-0.2, 0.34], [-0.1, 0.2], [0, 0.4], [0.1, 0.2], [0.2, 0.34], [0.19, 0], [0, -0.12], [-0.19, 0]], c[0], { t: 0.04, by: 0.035, lw: 0.024 }); else { card(K, round(20, (a) => 0.27 * (0.72 + 0.28 * Math.abs(Math.cos(a * 2.5)))), c[2], { t: 0.04, by: 0.035, lw: 0.024 }); card(K, round(8, 0.09), GOLD_HI, { z: 0.035, t: 0.03, line: null }); } });
  }
  card(K, [[-1, 0], [1, 0], [0.8, 0.26], [0.3, 0.16], [0, 0.32], [-0.4, 0.18], [-0.8, 0.3]], GREEN[0], { z: 0.4, t: 0.04, by: 0.04, lw: 0.026 }); tab(K, -0.9, 0.9, 0.42, 0.3);
  return pieces(K);
}
/** A tree of two cards slotted through one another: 0 round, 1 a fir, 2 a poplar. */
export function buildPopTree(seed = 1, kind = seed % 3) {
  const [K] = trio(seed * 37 + 8);
  const H = [5.2, 5.8, 6.2][kind];
  const crown = kind === 1 ? [[-1.6, 1.3], [1.6, 1.3], [0.9, 2.5], [1.3, 2.5], [0.62, 3.8], [0.9, 3.8], [0, H], [-0.9, 3.8], [-0.62, 3.8], [-1.3, 2.5], [-0.9, 2.5]] : round(22, (a, k) => (1.5 + 0.18 * Math.cos(a * 5 + seed)) * (kind === 2 ? 0.62 + 0.9 * Math.abs(Math.sin(a)) ** 3 : 1), 0, kind === 2 ? 3.7 : 3.5);
  for (const yaw of [0.3, 0.3 + Math.PI / 2]) K.in([0, 0, 0], yaw, () => {
    card(K, [[-0.5, 0], [0.5, 0], [0.24, 0.6], [0.2, 2.6], [-0.2, 2.6], [-0.24, 0.6]], RUST[1], { by: 0.05, lw: 0.035 });
    card(K, crown, (x, y) => GREEN[(Math.floor(y * 0.9) + 3) % 3], { t: 0.08, by: 0.09, lw: 0.05 });
    for (const side of [1, -1]) for (let k = 0; k < 7; k++) { const [x, y] = [(r1(seed, k, 2) - 0.5) * 1.5, kind === 1 ? 1.7 + k * 0.42 : 2.6 + r1(seed, k, 3) * 1.8]; if (kind === 1 && Math.abs(x) > 1.2 - k * 0.14) continue; stroke(K, along((t) => [x + t * 0.5, y + Math.sin(t * Math.PI) * 0.16], 5), side * 0.04, 0.035, INK, { side }); }
  });
  tab(K, -0.5, 0.5, 0.2, 0.5);
  return pieces(K);
}
/** The sun (or, `night`, the moon) in card, as wide as a hunter is tall twice over, hung by a string; its middle is the origin. */
export function buildHungSun(night = false) {
  const [K, G] = trio(night ? 223 : 222);
  string(K, 0, 1.3, -0.05, 9);
  if (night) { const o = along((t) => { const a = -2.1 + t * 4.2; return [Math.cos(a) * 1.9, Math.sin(a) * 1.9]; }, 18); const i = along((t) => { const a = 1.72 - t * 3.44; return [0.66 + Math.cos(a) * 1.66, Math.sin(a) * 1.66]; }, 16); const P = [...o, ...i].map(([x, y]) => [-x + 0.6, y]); card(K, P, OCHRE[2], { t: 0.1, by: 0.1 }); G.in([0, 0, 0.058], 0, () => card(G, inset(P, 0.18), 0xffdc90, { t: 0.01, line: null })); K.in([-0.85, 0.1, 0.07], 0, () => { stroke(K, along((t) => [-0.16 + t * 0.4, 0.3 + Math.sin(t * 3.14) * 0.1], 6), 0, 0.045, INK); stroke(K, along((t) => [0.1 + t * 0.36, -0.5 - Math.sin(t * 3.14) * 0.14], 6), 0, 0.05, INK); }); return pieces(K, G); }
  card(K, starPts(12, 2.1, 0.68), OCHRE[0], { z: -0.05, t: 0.06 }); card(K, starPts(12, 1.9, 0.7, 0, 0, 0.26), RUST[2], { z: -0.13, t: 0.06 });
  card(K, round(24, 1.2), OCHRE[2], { z: 0.04, t: 0.08 }); G.in([0, 0, 0.09], 0, () => card(G, round(24, 1.02), 0xffcc70, { t: 0.01, line: null }));
  for (const s of [-1, 1]) { stroke(K, along((t) => [s * (0.24 + t * 0.34), 0.24 + Math.sin(t * Math.PI) * 0.12], 6), 0.1, 0.06, INK); card(K, round(9, 0.17, s * 0.66, -0.16), ROSE[2], { z: 0.1, t: 0.02, line: null }); }
  stroke(K, along((t) => [-0.44 + t * 0.88, -0.3 - Math.sin(t * Math.PI) * 0.26], 9), 0.1, 0.06, INK); stroke(K, [[0, 0.16], [0.1, -0.12], [-0.02, -0.14]], 0.1, 0.045, INK);
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the folded keep ------------------------------------------------------------------ */

/** A corner turret, folded out of one sheet: eight sides, battlements, a hat with a pennant. 1.9 across the middle, eight metres high. */
export function buildFoldedTurret(seed = 1) {
  const [K, G] = trio(seed * 41 + 3);
  const n = 8;
  const ring = (r, y) => ngon(n, r, y, { spin: 0.5 });
  loft(K, [ring(1.95, 0), ring(1.7, 0.5), ring(1.55, 4.6), ring(1.95, 5.1), ring(1.95, 5.5)], (b, j) => (b === 3 ? BLUE[j % 3] : b === 0 ? PAPER[1] : j % 2 ? PAPER[0] : PAPER[2]), { stuff: CARD });
  for (let k = 0; k < n; k++) {
    const a = ((k + 1) / n) * TAU;
    K.in([Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42], Math.PI / 2 - a, () => {
      // Each face has its fold lines, its stones drawn on, and a slit or a window.
      for (let c = 0; c < 9; c++) if (r1(seed, k, c) > 0.45) { const y = 0.9 + c * 0.42; const x = (r1(seed, k, c + 20) - 0.5) * 0.5; stroke(K, [[x - 0.2, y], [x + 0.2, y], [x + 0.2, y + 0.24], [x - 0.2, y + 0.24]], 0.19 - y * 0.034, 0.028, GRAPH, { closed: true }); }
      if (k % 2) { G.box(-0.13, 3.1, 0.06, 0.13, 3.9, 0.1, CANDLE); stroke(K, [[-0.17, 3.05], [0.17, 3.05], [0.17, 3.9], [0, 4.1], [-0.17, 3.9]], 0.1, 0.06, INK, { closed: true }); }
      card(K, [[-0.5, 5.4], [0.5, 5.4], [0.5, 6.1], [-0.5, 6.1]], PAPER[2], { z: 0.34, t: 0.07, by: 0.06, lw: 0.04 });
    });
  }
  loft(K, [ring(1.5, 5.5), ring(1.56, 5.9), ring(0.02, 8.4)], (b, j) => (b ? BLUE[j % 3] : PAPER[0]), { stuff: CARD, ends: '' });
  for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * TAU; K.line([polar(a, 1.57, 5.9), [0, 8.42, 0]], 0.022, WHITE, { sides: 3 }); }
  K.rod([0, 8.2, 0], [0, 9.4, 0], 0.025, INK, { sides: 4 }); K.in([0, 9.05, 0], 0.6, () => card(K, [[0, -0.28], [1.1, 0], [0, 0.28]], ROSE[0], { t: 0.03, by: 0.05, lw: 0.03 }));
  for (let k = 0; k < 4; k++) K.in([0, 0, 0], (k / 4) * TAU, () => tab(K, -0.6, 0.6, 1.7, 0.5));
  return pieces(K, G);
}
/** A suit of armour that is only its front, held up by a strut: `k` whose arms it bears. */
export function buildCardKnight(k = 0) {
  const [K] = trio(k * 43 + 231);
  const c = [BLUE, ROSE, PLUM][k % 3];
  card(K, [[-0.62, 0], [-0.1, 0], [-0.06, 1.3], [0.06, 1.3], [0.1, 0], [0.62, 0], [0.48, 1.5], [0.62, 2.5], [0.9, 2.3], [1.0, 1.5], [1.2, 1.56], [1.1, 2.7], [0.5, 3.05], [-0.5, 3.05], [-1.1, 2.7], [-1.2, 1.56], [-1.0, 1.5], [-0.9, 2.3], [-0.62, 2.5], [-0.48, 1.5]], SLATE[k % 3], { by: 0.06 });
  card(K, [[-0.4, 3.0], [0.4, 3.0], [0.46, 3.7], [0.2, 4.06], [-0.2, 4.06], [-0.46, 3.7]], SLATE[(k + 1) % 3], { z: 0.06, t: 0.06, by: 0.05, lw: 0.04 }); stroke(K, [[-0.34, 3.56], [0.34, 3.56]], 0.094, 0.07, INK); for (const x of [-0.2, 0, 0.2]) stroke(K, [[x, 3.12], [x, 3.42]], 0.094, 0.04, INK);
  K.in([0, 4.04, 0.04], 0, () => card(K, [[0, 0], [0.3, 0.4], [0.9, 0.5], [0.4, 0.8], [-0.1, 0.5]], c[0], { t: 0.04, by: 0.05, lw: 0.03 }));
  K.in([-0.5, 1.7, 0.14], 0, () => { card(K, [[-0.62, 0.8], [0.62, 0.8], [0.58, 0.1], [0, -0.74], [-0.58, 0.1]], c[0], { t: 0.07, by: 0.08 }); card(K, [starPts(5, 0.34, 0.44, 0, 0.16), heartPts(0.3, 0, 0.12), diamondPts(0.42, 0, 0.14)][k % 3], GOLD_HI, { z: 0.06, t: 0.03, line: null }); });
  K.rod([1.1, 0, 0.1], [1.1, 4.6, 0.1], 0.045, WOOD[0], { sides: 6, stuff: SKIN.WOOD }); K.in([1.1, 4.5, 0.1], 0, () => card(K, [[-0.16, 0], [0.16, 0], [0, 0.66]], SLATE[2], { t: 0.05, by: 0.04, lw: 0.03 }));
  K.bar([0, 2.2, -0.04], [0, 0.05, -1.1], 0.3, 0.04, PAPER[1], { stuff: CARD }); tab(K, -0.6, 0.6, 0, 0.5);
  return pieces(K);
}
/** A banner with a hem cut by scissors: back at z 0, its pole at 4.6. */
export function buildCutBanner(k = 0) {
  const [K] = trio(k * 47 + 241);
  const c = [BLUE, ROSE, GREEN, PLUM][k % 4];
  K.rod([-0.95, 4.6, 0.14], [0.95, 4.6, 0.14], 0.05, WOOD[0], { sides: 6, stuff: SKIN.WOOD });
  card(K, [[-0.8, 4.56], [-0.8, 1.9], [-0.4, 2.3], [0, 1.7], [0.4, 2.3], [0.8, 1.9], [0.8, 4.56]], c[0], { z: 0.14, t: 0.04, by: 0.09 });
  card(K, [starPts(6, 0.5, 0.5, 0, 3.4), heartPts(0.46, 0, 3.4), spadePts(0.5, 0, 3.4), diamondPts(0.6, 0, 3.4)][k % 4], GOLD_HI, { z: 0.18, t: 0.03, by: 0.05, lw: 0.03 });
  return pieces(K);
}

/* ------------------------------------------------------------------ the river ------------------------------------------------------------------ */

/** A bridge drawn in a hurry, and true all the same: planks, two bowed rails, all in ink. 5.2 wide, 8 long, along z; its boards lie at y 0. */
export function buildDrawnBridge() {
  const [K] = trio(251);
  for (let k = 0; k < 17; k++) { const z = -4 + k * 0.5; const e = (r1(3, k) - 0.5) * 0.3; K.in([0, 0.02, z], (r1(3, k, 2) - 0.5) * 0.05, () => { K.box(-2.5 + e, 0, -0.2, 2.5 + e, 0.05, 0.2, k % 3 ? PAPER[k % 3] : OCHRE[2], { stuff: CARD }); for (const s of [-1, 1]) K.box(-2.5 + e, 0.045, s * 0.2 - 0.02, 2.5 + e, 0.062, s * 0.2 + 0.02, INK, { stuff: CARD }); }); }
  for (const s of [-1, 1]) { for (const [y, r] of [[1.0, 0.07], [0.55, 0.045]]) limb(K, along((t) => [s * 2.72 + Math.sin(t * 9) * 0.03, y + Math.sin(t * Math.PI) * 0.34, -4.4 + t * 8.8], 16), r, INK, { sides: 5, stuff: SKIN.ICE }); for (let k = 0; k < 7; k++) { const t = k / 6; limb(K, [[s * 2.72, -0.5, -4.2 + t * 8.4], [s * 2.76, 0.5, -4.2 + t * 8.4 + 0.06], [s * 2.72, 1.1 + Math.sin(t * Math.PI) * 0.34, -4.2 + t * 8.4]], 0.06, INK, { sides: 5, stuff: SKIN.ICE }); } }
  return pieces(K);
}
/** And one that was only ruled: the ruler itself, laid over from bank to bank. 4.2 wide, 9 long, along z. */
export function buildRulerBridge() {
  const [K] = trio(252);
  K.box(-2.1, -0.12, -4.6, 2.1, 0.04, 4.6, OCHRE[2], { stuff: SKIN.WOOD }); K.box(-2.1, 0.04, -4.6, -1.8, 0.09, 4.6, BRASS, { stuff: SKIN.BRASS });
  for (let k = 0; k <= 36; k++) { const z = 4.4 - k * 0.244; const l = k % 4 ? (k % 2 ? 0.3 : 0.5) : 0.84; K.box(2.08 - l, 0.04, z - 0.022, 2.08, 0.052, z + 0.022, INK, { stuff: CARD }); }
  for (let k = 1; k < 9; k++) K.letters(String(k), FONT, [0.66, 0.04, 4.4 - k * 0.976 + 0.21], [1, 0, 0], [0, 0, -1], 0.06, INK, { deep: 0.012, stuff: CARD });
  K.turn([-0.8, 0.03, -4.1], 'y', [[0.3, 0], [0.3, 0.03, GOLD_HI, SKIN.BRASS], [0.2, 0.035, INK, SKIN.DARK]], { sides: 14 });
  return pieces(K);
}
/** A rocker blotter as big as a cart, face up, with what it has soaked up written on it backwards. 4.4 by 2.6. */
export function buildBlotter(seed = 1) {
  const [K] = trio(seed * 53 + 4);
  for (const s of [1, -1]) shell(K, 14, 1, (i, j) => { const a = -1.15 + (i / 14) * 2.3; return [Math.sin(a) * 2.3, 2.3 - Math.cos(a) * 2.3 + (s > 0 ? 0 : 0.14) + 0.02, (j - 0.5) * 2.4]; }, (i) => (s > 0 ? PAPER[i % 3] : WOOD[0]), { side: -s, stuff: s > 0 ? CARD : SKIN.WOOD, smooth: 0.8 });
  for (const z of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -1.0 + i * 0.25; K.orb([Math.sin(a) * 2.27, 2.3 - Math.cos(a) * 2.27, z * 1.21], 0.1 + r1(seed, i, z) * 0.1, INK, { rows: 3, sides: 6, stuff: SKIN.ICE }); }
  K.box(-1.7, 1.28, -1.1, 1.7, 1.46, 1.1, WOOD[1], { stuff: SKIN.WOOD }); for (const s of [-1, 1]) K.bar([s * 1.5, 0.7, 0], [s * 1.5, 1.3, 0], 0.2, 1.8, WOOD[2], { stuff: SKIN.WOOD });
  K.turn([0, 1.46, 0], 'y', [[0.5, 0], [0.5, 0.06, GOLD_HI, SKIN.BRASS], [0.22, 0.14, GOLD, SKIN.BRASS], [0.2, 0.4, WOOD[0], SKIN.WOOD], [0.44, 0.62, WOOD[2], SKIN.WOOD], [0.4, 0.86, WOOD[2], SKIN.WOOD], [0.02, 0.96, WOOD[2], SKIN.WOOD]], { sides: 14 });
  return pieces(K);
}
/** A boat folded from a page with writing on it; looks +z, its keel at y 0. */
export function buildPaperBoat(seed = 1) {
  const [K] = trio(seed * 59 + 1);
  const c = PAPER[seed % 3];
  for (const s of [-1, 1]) {
    K.face([[0, 0.05, -1.5], [0, 0.05, 1.5], [s * 0.72, 0.9, 1.1], [s * 0.72, 0.9, -1.1]], [s, -0.3, 0], c, { stuff: CARD }); K.face([[0, 0.1, -1.5], [0, 0.1, 1.5], [s * 0.7, 0.9, 1.1], [s * 0.7, 0.9, -1.1]], [-s, 0.3, 0], shade(c, 0.8), { stuff: CARD });
    for (const e of [-1, 1]) { K.face([[0, 0.05, e * 1.5], [s * 0.72, 0.9, e * 1.1], [0, 1.3, e * 2.1]], [s, 0, e * 0.4], shade(c, 1.06), { stuff: CARD }); K.face([[0, 0.05, e * 1.5], [s * 0.71, 0.9, e * 1.1], [0, 1.3, e * 2.1]], [-s, 0, -e * 0.4], shade(c, 0.76), { stuff: CARD }); }
    K.face([[s * 0.2, 0.3, -0.9], [s * 0.2, 0.3, 0.9], [0, 1.9, 0]], [s, 0.2, 0], shade(c, s > 0 ? 1.1 : 0.94), { stuff: CARD });
    for (let k = 0; k < 4; k++) K.bar([s * (0.24 + k * 0.12), 0.34 + k * 0.14, -0.9], [s * (0.24 + k * 0.12), 0.34 + k * 0.14, 0.4 + r1(seed, k) * 0.5], 0.03, 0.03, INK_HI, { stuff: CARD });
  }
  K.in([0, 1.86, 0], Math.PI / 2, () => card(K, [[0, 0], [0.5, 0.16], [0, 0.34]], ROSE[seed % 3], { t: 0.02, by: 0.03, lw: 0.02 }));
  return pieces(K);
}
/** Quills for reeds: three to a clump, their nibs in the bank. */
export function buildQuills(seed = 1) {
  const [K] = trio(seed * 61 + 2);
  const C = [[WHITE, PAPER[2]], [BLUE[2], SLATE[2]], [INK_HI, 0x22263c], [ROSE[2], RUST[2]]];
  for (let k = 0; k < 3; k++) K.in([(k - 1) * 0.5, 0, (r1(seed, k) - 0.5) * 0.7], { yaw: k * 1.3 + seed, roll: (r1(seed, k, 2) - 0.5) * 0.5 }, () => feather(K, 2.7 + r1(seed, k, 3) * 1.5, 0.46, 0.5, C[(k + seed) % 4], seed + k));
  return pieces(K);
}

/* ------------------------------------------------------------------ the spill ------------------------------------------------------------------ */

/** The bottle that went over, lying on its side with its mouth to +z, and the ink still coming out of it. 5 long. */
export function buildSpiltBottle() {
  const [K] = trio(261);
  K.in([0, 1.3, -1.4], { pitch: 0.06, roll: 0.3 }, () => {
    loft(K, [rect(2.5, 2.5, 0, 0.4), rect(2.7, 2.7, 0.14, 0.5), rect(2.7, 2.7, 2.5, 0.5), rect(1.9, 1.9, 3.0, 0.5), rect(1.2, 1.2, 3.1, 0.34)].map((R) => R.map(([x, y, z]) => [x, z, y - 1.4])), (b, j) => [0x28344e, 0x2e3c5a, 0x34446a, 0x2a3854][(b + j) % 4], { stuff: SKIN.ICE, ends: 'a' });
    K.turn([0, 0, 1.66], 'z', [[0.58, 0], [0.58, 0.5, 0x34446a, SKIN.ICE], [0.74, 0.56, 0x3e5078, SKIN.ICE], [0.74, 0.8, 0x3e5078, SKIN.ICE], [0.46, 0.82, INK, SKIN.DARK]], { sides: 14 });
    for (const s of [0, 1]) K.in([0, 1.36, 0.1], { pitch: -Math.PI / 2, yaw: 0 }, () => { if (!s) card(K, [[-0.95, -0.8], [0.95, -0.8], [0.95, 0.8], [-0.95, 0.8]], PAPER[0], { t: 0.03, by: 0.1, lw: 0.05 }); else { sign(K, 'INK', 0, 0.2, 0.02, 0.1, INK, { deep: 0.01 }); sign(K, 'PERMANENT', 0, -0.44, 0.02, 0.03, WAX[0], { deep: 0.01 }); } });
  });
  // What has come out of it, heaped where it lands.
  blobby(K, [0, 0.1, 2.1], [1.5, 0.34, 1.3], INK, { sides: 16, rows: 5, stuff: SKIN.ICE, bump: (a, b) => Math.sin(a * 3) * 0.16 });
  limb(K, [[0, 1.16, 1.2], [0, 0.9, 1.5], [0, 0.3, 1.7]], (t) => 0.42 - t * 0.1, INK, { sides: 9, stuff: SKIN.ICE });
  K.in([2.0, 0.3, 1.2], { roll: 1.2, yaw: 0.6 }, () => K.turn([0, 0, 0], 'y', [[0.5, 0], [0.56, 0.1, WOOD[0], SKIN.WOOD], [0.46, 0.7, WOOD[2], SKIN.WOOD], [0.02, 0.72, WOOD[1], SKIN.WOOD]], { sides: 12 }));
  return pieces(K);
}
/** Ink that stands up where it has no business to: beads, a spike, a hand of it. */
export function buildInkStand(seed = 1) {
  const [K, G] = trio(seed * 67 + 9);
  blobby(K, [0, 0.02, 0], [1, 0.16, 0.8], INK, { sides: 14, rows: 3, stuff: SKIN.ICE, bump: (a) => Math.sin(a * (3 + (seed % 3))) * 0.2 });
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; const h = 0.6 + r1(seed, k) * 1.7; const [x, z] = [Math.cos(a) * 0.42, Math.sin(a) * 0.36]; limb(K, along((t) => [x + Math.cos(a) * t * 0.36 * Math.sin(t * 2), t * h, z + Math.sin(a) * t * 0.3], 8), (t) => 0.2 * (1 - t) ** 1.4 + 0.03, INK, { sides: 7, stuff: SKIN.ICE }); K.orb([x + Math.cos(a) * 0.34, h + 0.1, z + Math.sin(a) * 0.28], 0.1, INK_HI, { rows: 4, sides: 7, stuff: SKIN.ICE }); }
  for (const s of [-1, 1]) if (seed % 2) G.orb([s * 0.12, 0.17, 0.5], 0.045, PEN, { rows: 3, sides: 6 });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the chequered lawn ------------------------------------------------------------------ */

/** One of the pieces, 1.3 across the foot: 0 pawn, 1 rook, 2 knight, 3 bishop, 4 queen, 5 king; `dark` whose it is. */
export function buildChessman(kind = 0, dark = false) {
  const [K, G] = trio(kind * 7 + (dark ? 283 : 271));
  const [a, b, c] = dark ? [0x22263a, 0x2e3450, 0x181a2a] : [0xa89a7a, 0xbcae8e, 0x8c7c5c];
  const S = dark ? SKIN.ICE : SKIN.PLASTER;
  const t = (r, y, k = a, s = S) => [r, y, k, s];
  const foot = [[1.26, 0], t(1.26, 0.24, c), t(1.1, 0.34, GOLD, SKIN.BRASS), t(1.06, 0.44, GOLD, SKIN.BRASS), t(0.98, 0.62), t(0.72, 0.84, b)];
  const H = [2.2, 2.7, 1.5, 3.1, 3.7, 3.9][kind];
  const stem = [t(0.46, 1.3), t(0.38, H * 0.62), t(0.44, H * 0.78, b), t(0.72, H * 0.82, GOLD, SKIN.BRASS), t(0.72, H * 0.86, GOLD, SKIN.BRASS), t(0.42, H * 0.9)];
  if (kind === 2) {
    K.turn([0, 0, 0], 'y', [...foot, t(0.66, 1.2), t(0.8, 1.34, GOLD, SKIN.BRASS), t(0.02, 1.4)], { sides: 18 });
    const P = [[-0.62, 1.3], [0.66, 1.3], [0.5, 2.0], [0.2, 2.5], [0.62, 2.54], [1.0, 2.3], [1.26, 2.56], [1.16, 3.0], [0.62, 3.5], [0.5, 3.9], [0.24, 4.24], [0.1, 3.9], [-0.36, 3.72], [-0.74, 3.1], [-0.84, 2.3]];
    K.in([0, 0, 0], 0.3, () => { card(K, P, a, { t: 0.56, edge: b, line: c, lw: 0.07, by: 0.12 }); card(K, P.map(([x, y]) => [x * 0.84 - 0.02, (y - 2.7) * 0.86 + 2.7]), b, { t: 0.84, edge: a, line: null }); for (const s of [-1, 1]) { (dark ? G : K).orb([0.42, 3.22, s * 0.43], 0.09, dark ? PEN : INK, { rows: 4, sides: 7 }); stroke(K, [[0.98, 2.62], [1.16, 2.7]], s * 0.43, 0.06, c, { side: s }); } for (let k = 0; k < 6; k++) K.in([-0.5 - Math.sin(k * 0.5) * 0.24, 3.66 - k * 0.38, 0], { roll: 0.9 + k * 0.2 }, () => card(K, [[0, -0.2], [0.5, 0], [0, 0.2]], c, { t: 0.3, edge: c, line: null })); });
    return pieces(K, G);
  }
  K.turn([0, 0, 0], 'y', [...foot, ...stem, ...(kind === 1 ? [t(0.74, H), t(0.84, H + 0.5, b), t(0.62, H + 0.5, c), t(0.6, H + 0.3, c)] : [])], { sides: 20 });
  if (kind === 0) K.orb([0, H + 0.46, 0], 0.6, b, { rows: 9, sides: 16, stuff: S });
  if (kind === 1) for (let k = 0; k < 6; k++) { const q = (k / 6) * TAU; K.in(polar(q, 0.72, H + 0.5), Math.PI / 2 - q, () => K.box(-0.24, 0, -0.12, 0.24, 0.4, 0.12, a, { stuff: S })); }
  if (kind === 3) { K.turn([0, H * 0.9, 0], 'y', [[0.42, 0], t(0.6, 0.4, b), t(0.5, 0.86), t(0.16, 1.34, b), t(0.02, 1.36)], { sides: 16 }); K.orb([0, H * 0.9 + 1.44, 0], 0.15, GOLD_HI, { rows: 5, sides: 9, stuff: SKIN.BRASS }); K.in([0.3, H * 0.9 + 0.84, 0.3], { yaw: 0.78, roll: -0.7 }, () => K.box(-0.4, -0.05, -0.2, 0.4, 0.05, 0.14, c, { stuff: S })); }
  if (kind > 3) {
    K.turn([0, H * 0.9, 0], 'y', [[0.42, 0], t(0.74, 0.74, b), t(0.66, 0.8, GOLD, SKIN.BRASS), t(0.3, 0.96), t(0.02, 1.1)], { sides: 16 });
    if (kind === 4) for (let k = 0; k < 8; k++) { const q = (k / 8) * TAU; limb(K, [polar(q, 0.66, H * 0.9 + 0.76), polar(q, 0.84, H * 0.9 + 1.06), polar(q, 0.86, H * 0.9 + 1.2)], (u) => 0.1 * (1.1 - u * 0.7), GOLD_HI, { sides: 5, stuff: SKIN.BRASS }); K.orb(polar(q, 0.86, H * 0.9 + 1.26), 0.1, b, { rows: 4, sides: 7, stuff: S }); }
    else { K.box(-0.12, H * 0.9 + 1, -0.12, 0.12, H * 0.9 + 1.9, 0.12, GOLD_HI, { stuff: SKIN.BRASS }); K.box(-0.38, H * 0.9 + 1.34, -0.11, 0.38, H * 0.9 + 1.58, 0.11, GOLD_HI, { stuff: SKIN.BRASS }); }
    if (kind === 4) K.orb([0, H * 0.9 + 1.2, 0], 0.18, b, { rows: 5, sides: 9, stuff: S });
  }
  return pieces(K, G);
}
/** One that was taken, lying where it was put down beside the board. */
export function buildTakenPiece(seed = 1) {
  const [K, G] = trio(seed * 71 + 3);
  const dark = seed % 2 === 0;
  const [a, b] = dark ? [0x22263a, 0x2e3450] : [0xa89a7a, 0xbcae8e];
  const S = dark ? SKIN.ICE : SKIN.PLASTER;
  K.in([-1.2, 0.84, 0], { roll: -Math.PI / 2 + 0.16 }, () => { K.turn([0, 0, 0], 'y', [[0.84, 0], [0.84, 0.16, a, S], [0.72, 0.24, GOLD, SKIN.BRASS], [0.34, 0.8, b, S], [0.28, 1.5, a, S], [0.5, 1.58, GOLD, SKIN.BRASS], [0.3, 1.66, a, S]], { sides: 16 }); K.orb([0, 2.0, 0], 0.44, b, { rows: 7, sides: 13, stuff: S }); });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the paper court ------------------------------------------------------------------ */

/** A column of the court: a sheet of it rolled, bound in gold, a folded fan for a capital; seven metres. */
export function buildRolledColumn(seed = 1) {
  const [K] = trio(seed * 73 + 5);
  K.turn([0, 0, 0], 'y', [[1.05, 0], [1.05, 0.26, ROSE[0], CARD], [0.9, 0.34, GOLD_HI, SKIN.BRASS], [0.86, 0.46, GOLD, SKIN.BRASS]], { sides: 18 });
  // The roll, its free edge running up round it.
  shell(K, 26, 8, (i, j) => { const q = (i / 26) * TAU * 1.12 + j * 0.2; const r = 0.7 + (i / 26) * 0.07; return [Math.cos(q) * r, 0.46 + j * 0.7, Math.sin(q) * r]; }, (i, j) => PAPER[(i >> 2) % 3], { stuff: CARD, smooth: 0.9 });
  for (let k = 0; k < 12; k++) { const q = k * 2.4; const y = 0.9 + k * 0.42; const S = [heartPts, spadePts, diamondPts][k % 3]; K.in([Math.cos(q) * 0.8, y, Math.sin(q) * 0.8], Math.PI / 2 - q, () => card(K, S(0.2), k % 3 === 1 ? INK : ROSE[0], { t: 0.02, line: null })); }
  for (const y of [1.7, 4.3]) K.turn([0, y, 0], 'y', [[0.82, 0], [0.86, 0.05, GOLD_HI, SKIN.BRASS], [0.86, 0.2, GOLD, SKIN.BRASS], [0.8, 0.24, GOLD, SKIN.BRASS]], { sides: 18 });
  for (let k = 0; k < 20; k++) { const q = (k / 20) * TAU; const q2 = ((k + 1) / 20) * TAU; const [r, r2] = k % 2 ? [1.5, 1.24] : [1.24, 1.5]; K.face([polar(q, 0.7, 5.9), polar(q2, 0.7, 5.9), polar(q2, r2, 6.9), polar(q, r, 6.9)], [Math.cos(q), -0.4, Math.sin(q)], k % 2 ? ROSE[2] : WHITE, { stuff: CARD }); K.face([polar(q, 0.7, 5.92), polar(q2, 0.7, 5.92), polar(q2, r2, 6.92), polar(q, r, 6.92)], [-Math.cos(q), 0.4, -Math.sin(q)], ROSE[1], { stuff: CARD }); }
  K.turn([0, 5.8, 0], 'y', [[0.78, 0], [0.82, 0.05, GOLD_HI, SKIN.BRASS], [0.78, 0.16, GOLD, SKIN.BRASS]], { sides: 18 });
  return pieces(K);
}
/** A playing card on its edge, leaning back on a strut: suit `s` (0 hearts, 1 spades, 2 diamonds), `n` pips, 2.2 by 3.2. */
export function buildPlayingCard(s = 0, n = 5) {
  const [K] = trio(s * 11 + n + 301);
  const S = [heartPts, spadePts, diamondPts][s];
  const c = s === 1 ? INK : ROSE[0];
  K.in([0, 0, 0.3], { pitch: -0.16 }, () => {
    const q = 0.2;
    card(K, [[-1.1 + q, 0.02], [1.1 - q, 0.02], [1.1, q], [1.1, 3.2 - q], [1.1 - q, 3.2], [-1.1 + q, 3.2], [-1.1, 3.2 - q], [-1.1, q]], WHITE, { back: ROSE[0], t: 0.08, by: 0.11, lw: 0.035, line: INK_HI });
    const at = [[[0, 1.6]], [[0, 2.5], [0, 0.7]], [[0, 2.5], [0, 1.6], [0, 0.7]], [[-0.5, 2.4], [0.5, 2.4], [-0.5, 0.8], [0.5, 0.8]], [[-0.5, 2.4], [0.5, 2.4], [0, 1.6], [-0.5, 0.8], [0.5, 0.8]], [[-0.5, 2.5], [0.5, 2.5], [-0.5, 1.6], [0.5, 1.6], [-0.5, 0.7], [0.5, 0.7]]][Math.min(5, n - 1)];
    for (const [x, y] of at) card(K, S(n === 1 ? 0.62 : 0.3, x, y), c, { z: 0.05, t: 0.02, line: null });
    for (const [x, y] of [[-0.88, 2.94], [0.88, 0.28]]) card(K, S(0.12, x, y), c, { z: 0.05, t: 0.02, line: null });
    for (let a = -3; a <= 3; a++) for (let b = 1; b <= 9; b++) if ((a + b) % 2 === 0) K.in([a * 0.27, b * 0.32, -0.05], Math.PI, () => card(K, diamondPts(0.13), WHITE, { t: 0.01, line: null }));
  });
  K.bar([0, 2.1, -0.06], [0, 0.03, -0.9], 0.26, 0.04, ROSE[1], { stuff: CARD });
  return pieces(K);
}
/** The queen's seat: a fan of a hundred folds behind a chair of hearts. 4 wide, 5 high. */
export function buildFanThrone() {
  const [K, G] = trio(311);
  for (let k = 0; k < 3; k++) K.box(-2.0 + k * 0.3, k * 0.2, -1.3, 2.0 - k * 0.3, (k + 1) * 0.2, 1.7 - k * 0.36, [ROSE[1], GOLD, ROSE[0]][k], { stuff: k === 1 ? SKIN.BRASS : CARD });
  const n = 26;
  for (const f of [1, -1]) for (let k = 0; k < n; k++) { const at = (i) => { const a = Math.PI * (0.04 + (i / n) * 0.92); const r = 3.3 + (i % 2) * 0.12; const z = (i % 2 ? 0.13 : -0.13) - 0.6; return [[Math.cos(a) * 0.5, 1.5 + Math.sin(a) * 0.5, -0.6], [Math.cos(a) * 2.4, 1.5 + Math.sin(a) * 2.4, z * 1.0], [Math.cos(a) * r, 1.5 + Math.sin(a) * r, z]]; }; const [A, B] = [at(k), at(k + 1)]; for (const [i, c] of [[0, k % 2 ? ROSE[0] : ROSE[2]], [1, k % 2 ? WHITE : PAPER[1]]]) K.face([A[i], B[i], B[i + 1], A[i + 1]].map((p) => go(p, [0, 0, 1], f * 0.02)), [0, 0, f], c, { stuff: CARD }); }
  for (let k = 0; k < 9; k++) { const a = Math.PI * (0.1 + (k / 8) * 0.8); card(K, heartPts(0.26, Math.cos(a) * 2.9, 1.5 + Math.sin(a) * 2.9), GOLD_HI, { z: -0.4, t: 0.05, line: null }); }
  K.box(-0.95, 0.6, -0.6, 0.95, 1.3, 0.6, ROSE[0], { stuff: SKIN.CLOTH }); K.box(-0.8, 1.3, -0.4, 0.8, 1.44, 0.5, WHITE, { stuff: SKIN.CLOTH });
  for (const s of [-1, 1]) { K.box(s * 1.1 - 0.16, 0.6, -0.6, s * 1.1 + 0.16, 2.1, 0.6, GOLD, { stuff: SKIN.BRASS }); K.orb([s * 1.1, 2.26, 0.5], 0.22, GOLD_HI, { rows: 5, sides: 10, stuff: SKIN.BRASS }); G.orb([s * 1.1, 2.62, 0.5], 0.1, CANDLE_HI, { rows: 4, sides: 7 }); }
  card(K, heartPts(0.95, 0, 2.7), ROSE[0], { z: -0.44, t: 0.16, by: 0.1, line: GOLD_HI, edge: GOLD });
  return pieces(K, G);
}
/** A chain of paper rings from wall to wall, `len` long along x, its ends at the origin's height. */
export function buildPaperChain(len = 20, drop = 2, seed = 1) {
  const [K] = trio(seed * 79 + 7);
  const n = Math.round(len / 0.42);
  const C = [ROSE[0], WHITE, BLUE[0], OCHRE[2], GREEN[0], WHITE];
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; const p = [(t - 0.5) * len, -Math.sin(t * Math.PI) * drop, 0]; const a = Math.atan2(-Math.cos(t * Math.PI) * drop * Math.PI, len); K.in(p, { roll: a }, () => { const flat = k % 2; for (const s of [1, -1]) shell(K, 10, 1, (i, j) => { const q = (i / 10) * TAU; const e = (j - 0.5) * 0.15; return flat ? [Math.cos(q) * 0.27 * (1 - (s < 0) * 0.06), e, Math.sin(q) * 0.24] : [Math.cos(q) * 0.27 * (1 - (s < 0) * 0.06), Math.sin(q) * 0.24, e]; }, () => C[k % 6], { wrap: true, side: flat ? s : -s, stuff: CARD, smooth: 0.8 }); }); }
  return pieces(K);
}

/* ------------------------------------------------------------------ the forest of loose leaves ------------------------------------------------------------------ */

/** A tree whose trunk is a rolled sheet and whose leaves are pages; 1.1 across the trunk, seven metres or so. */
export function buildLeafTree(seed = 1) {
  const [K] = trio(seed * 83 + 6);
  const H = 5.2 + r1(seed, 1) * 1.2;
  const lean = (r1(seed, 2) - 0.5) * 0.8;
  const at = (t) => [Math.sin(t * 2) * lean, t * H, Math.cos(t * 2.4) * 0.2 - 0.2];
  limb(K, along(at, 9), (t) => 0.62 * (1.14 - t * 0.66) + (t < 0.06 ? 0.3 : 0), PAPER[1], { sides: 11, stuff: CARD, smooth: 0.9 });
  // Bark: lines of writing wound about it.
  for (let k = 0; k < 8; k++) { const t0 = 0.05 + k * 0.1; limb(K, along((t) => { const q = k * 1.9 + t * 4.4; const p = at(t0 + t * 0.09); const r = 0.62 * (1.14 - (t0 + t * 0.09) * 0.66) + 0.012; return [p[0] + Math.cos(q) * r, p[1] + Math.sin(t * 46) * 0.05, p[2] + Math.sin(q) * r]; }, 26), 0.022, INK_HI, { sides: 3 }); }
  for (let k = 0; k < 5; k++) { const q = (k / 5) * TAU + seed; limb(K, [[Math.cos(q) * 0.5, 0.4, Math.sin(q) * 0.5 - 0.0], [Math.cos(q) * 1.0, 0.1, Math.sin(q) * 1.0], [Math.cos(q) * 1.4, 0.02, Math.sin(q) * 1.4]], (t) => 0.2 * (1.1 - t), PAPER[1], { sides: 6, stuff: CARD }); }
  const C = [OCHRE[0], RUST[0], PAPER[2], OCHRE[2], GREEN[0], ROSE[2], PAPER[0]];
  for (let b = 0; b < 8; b++) {
    const q = (b / 8) * TAU * 1.6 + seed;
    const t0 = 0.5 + (b / 8) * 0.48;
    const p = at(t0);
    const tip = [p[0] + Math.cos(q) * (2.2 - b * 0.12), p[1] + 0.8 + r1(seed, b) * 0.7, p[2] + Math.sin(q) * (2.2 - b * 0.12)];
    const mid = go(lerp3(p, tip, 0.5), UP, 0.3);
    limb(K, [p, mid, tip], (t) => 0.13 * (1.15 - t), PAPER[1], { sides: 5, stuff: CARD });
    for (let k = 0; k < 11; k++) { const c = lerp3(mid, tip, r1(seed, b, k + 5) * 1.2); const u = [c[0] + (r1(seed, b, k + 20) - 0.5) * 1.5, c[1] + (r1(seed, b, k + 30) - 0.3) * 1.1, c[2] + (r1(seed, b, k + 40) - 0.5) * 1.5]; const s = 0.34 + r1(seed, b, k + 50) * 0.24; K.in(u, { yaw: r1(seed, b, k + 60) * 6.3, pitch: -0.9 + r1(seed, b, k + 70) * 1.2, roll: (r1(seed, b, k + 80) - 0.5) * 1.2 }, () => { const c0 = C[(b * 3 + k + seed) % 7]; if (k % 3 === 2) { K.face([[-s * 0.7, -s, 0], [s * 0.7, -s, 0], [s * 0.7, s, 0], [-s * 0.7, s, 0]], [0, 0, 1], c0, { stuff: CARD }); K.face([[-s * 0.7, -s, -0.01], [s * 0.7, -s, -0.01], [s * 0.7, s, -0.01], [-s * 0.7, s, -0.01]], [0, 0, -1], shade(c0, 0.8), { stuff: CARD }); for (let l = 0; l < 4; l++) stroke(K, [[-s * 0.5, s * (0.6 - l * 0.36)], [s * 0.45, s * (0.6 - l * 0.36)]], 0, 0.03, INK_HI); } else { const P = [[0, -s], [s * 0.6, -s * 0.2], [s * 0.46, s * 0.5], [0, s * 1.2], [-s * 0.46, s * 0.5], [-s * 0.6, -s * 0.2]]; K.face(P.map(([x, y]) => [x, y, 0]), [0, 0, 1], c0, { stuff: CARD }); K.face(P.map(([x, y]) => [x, y, -0.01]), [0, 0, -1], shade(c0, 0.8), { stuff: CARD }); stroke(K, [[0, -s], [0, s]], 0, 0.03, INK_HI); } }); }
  }
  return pieces(K);
}
/** A heap of leaves under one: some of oak, some of chapter nine. */
export function buildLeafHeap(seed = 1) {
  const [K] = trio(seed * 89 + 2);
  const C = [OCHRE[0], RUST[0], PAPER[2], OCHRE[2], GREEN[0], PAPER[0]];
  blobby(K, [0, 0.02, 0], [1.2, 0.34, 0.9], RUST[1], { sides: 11, rows: 3, stuff: CARD, bump: (a) => Math.sin(a * 3) * 0.12 });
  for (let k = 0; k < 46; k++) { const a = k * 2.4; const d = Math.sqrt(k / 46) * 1.35; const s = 0.16 + r1(seed, k) * 0.14; K.in([Math.cos(a) * d, 0.37 * Math.sqrt(Math.max(0.01, 1 - (d / 1.4) ** 2)) + 0.03, Math.sin(a) * d * 0.8], { yaw: a * 3, pitch: -1.57 + (r1(seed, k, 2) - 0.5) * 0.9 }, () => { const P = k % 4 === 0 ? [[-s, -s * 1.3], [s, -s * 1.3], [s, s * 1.3], [-s, s * 1.3]] : [[0, -s], [s * 0.6, 0], [0, s * 1.2], [-s * 0.6, 0]]; K.face(P.map(([x, y]) => [x, y, 0]), [0, 0, 1], C[(k + seed) % 6], { stuff: CARD }); if (k % 4 === 0) for (let l = 0; l < 3; l++) stroke(K, [[-s * 0.7, s * (0.8 - l * 0.7)], [s * 0.6, s * (0.8 - l * 0.7)]], 0, 0.022, INK_HI); }); }
  return pieces(K);
}
/** One of them on its way down: `k` 3 is a page. */
export function buildFallingLeaf(k = 0) {
  const [K] = trio(k + 401);
  const c = [OCHRE[2], RUST[2], ROSE[2], PAPER[2]][k % 4];
  const P = k % 4 === 3 ? [[-0.24, -0.34], [0.24, -0.34], [0.24, 0.34], [-0.24, 0.34]] : [[0, -0.34], [0.2, -0.06], [0.16, 0.18], [0, 0.4], [-0.16, 0.18], [-0.2, -0.06]];
  for (const f of [1, -1]) K.face(P.map(([x, y]) => [x, f * 0.006, y]), [0, f, 0], shade(c, f > 0 ? 1 : 0.82), { stuff: CARD });
  for (let l = 0; l < 4; l++) for (const f of [1, -1]) K.face(k % 4 === 3 ? [[-0.17, f * 0.012, -0.24 + l * 0.14], [0.15, f * 0.012, -0.24 + l * 0.14], [0.15, f * 0.012, -0.21 + l * 0.14], [-0.17, f * 0.012, -0.21 + l * 0.14]] : [[-0.012, f * 0.012, -0.3 + l * 0.16], [0.012, f * 0.012, -0.3 + l * 0.16], [0.012, f * 0.012, -0.16 + l * 0.16], [-0.012, f * 0.012, -0.16 + l * 0.16]], [0, f, 0], INK_HI, { stuff: CARD });
  return pieces(K);
}
/** Mushrooms cut out of a red cover, on tabs. */
export function buildCutMushrooms(seed = 1) {
  const [K] = trio(seed * 97 + 3);
  for (let k = 0; k < 4; k++) { const s = 0.5 + r1(seed, k) * 0.6; K.in([(k - 1.5) * 0.62, 0, (r1(seed, k, 2) - 0.5) * 0.8], (r1(seed, k, 3) - 0.5) * 0.9, () => { card(K, [[-0.13 * s, 0], [0.13 * s, 0], [0.11 * s, 0.9 * s], [-0.11 * s, 0.9 * s]], WHITE, { t: 0.05, by: 0.03, lw: 0.024 }); card(K, [[-0.66 * s, 0.8 * s], [0.66 * s, 0.8 * s], [0.56 * s, 1.14 * s], [0.26 * s, 1.4 * s], [-0.26 * s, 1.4 * s], [-0.56 * s, 1.14 * s]], [ROSE, PLUM, RUST][(k + seed) % 3][0], { z: 0.04, t: 0.05, by: 0.045, lw: 0.03 }); for (const [x, y, r] of [[-0.26, 1.02, 0.09], [0.12, 1.2, 0.11], [0.36, 0.96, 0.07]]) card(K, round(8, r * s, x * s, y * s), WHITE, { z: 0.075, t: 0.02, line: null }); tab(K, -0.2 * s, 0.2 * s, 0.04, 0.26); }); }
  return pieces(K);
}

/* ------------------------------------------------------------------ the paper sky ------------------------------------------------------------------ */

/** A cloud of three cards one behind another, down on the floor, its strings going up out of sight. 3 across. */
export function buildCardCloud(seed = 1, { hung = false } = {}) {
  const [K] = trio(seed * 101 + 4);
  for (const [z, s, c, y] of [[-0.5, 1.0, SLATE[2], 0.5], [0, 1.16, PAPER[0], 0.16], [0.5, 0.9, WHITE, 0]]) {
    const P = [[-1.7 * s, 0], ...Array.from({ length: 30 }, (_, k) => { const a = Math.PI * (1 - k / 29); const bump = 1 + 0.17 * Math.abs(Math.sin(a * 3.5 + seed + z)); return [Math.cos(a) * 1.7 * s * bump, 0.1 + Math.sin(a) * 1.5 * s * bump]; }), [1.7 * s, 0]].reverse();
    K.in([z * 0.5 * (seed % 2 ? 1 : -1), y, z], 0, () => { card(K, P, c, { t: 0.07, by: 0.09, lw: 0.04, line: c === WHITE ? GOLD : INK_HI }); for (let k = 0; k < 3; k++) stroke(K, along((t) => { const a = t * 4.6 + 0.4; const r = 0.34 * (1 - t * 0.74); return [(k - 1) * 0.94 * s + Math.cos(a) * r, 0.66 + (k % 2) * 0.24 + Math.sin(a) * r]; }, 12), 0.036, 0.04, c === WHITE ? GOLD : INK_HI); });
  }
  for (const x of [-0.9, 0.8]) string(K, x, hung ? 1.4 : 1.5, 0, hung ? 9 : 15);
  if (!hung) for (const x of [-0.9, 0.9]) tab(K, x - 0.5, x + 0.5, 0.52, 0.4);
  return pieces(K);
}
/** Stars cut from a sweet paper, on threads: `n` of them at different heights below the origin. */
export function buildHungStars(seed = 1, n = 5) {
  const [K, G] = trio(seed * 103 + 8);
  for (let k = 0; k < n; k++) { const [x, z, y] = [(r1(seed, k) - 0.5) * 4.6, (r1(seed, k, 2) - 0.5) * 3, -r1(seed, k, 3) * 3.4]; const s = 0.3 + r1(seed, k, 4) * 0.34; string(K, x, y + s, z, 5); both(K, G, [x, y, z], { yaw: (r1(seed, k, 5) - 0.5) * 1.2, roll: r1(seed, k, 6) }, () => { card(K, starPts(5, s, 0.46), GOLD_HI, { t: 0.06, line: null, edge: GOLD }); G.in([0, 0, 0.034], 0, () => card(G, starPts(5, s * 0.8, 0.46), 0xffe09a, { t: 0.004, line: null })); }); }
  return pieces(K, G);
}
/** A bird of one square of paper, looking +z; its wings are `buildCraneWing(side)`, each hinged at the origin. */
export function buildPaperBird(seed = 1) {
  const [K] = trio(seed * 107 + 3);
  const c = [WHITE, BLUE[2], ROSE[2], OCHRE[2]][seed % 4];
  for (const s of [-1, 1]) { const f = (P, k) => { K.face(P.map(([x, y, z]) => [x * s, y, z]), [s, 0.2, 0], shade(c, k), { stuff: CARD }); }; f([[0, -0.3, 0], [0.16, 0, 0.36], [0.16, 0, -0.36]], 0.9); f([[0.16, 0, 0.36], [0, -0.3, 0], [0, 0.5, 1.0]], 1); f([[0.16, 0, -0.36], [0, -0.3, 0], [0, 0.56, -1.1]], 0.94); f([[0, 0.5, 1.0], [0.05, 0.38, 0.92], [0, 0.34, 1.34]], 0.8); }
  K.face([[0.16, 0, 0.36], [-0.16, 0, 0.36], [-0.16, 0, -0.36], [0.16, 0, -0.36]], UP, shade(c, 1.06), { stuff: CARD });
  return pieces(K);
}
export function buildBirdWing(side = 1, seed = 1) {
  const [K] = trio(seed * 109 + 2);
  const c = [WHITE, BLUE[2], ROSE[2], OCHRE[2]][seed % 4];
  for (const f of [1, -1]) { K.face([[0, 0, 0.36], [0, 0, -0.34], [side * 0.7, 0.05, -0.3]].map((p) => go(p, UP, f * 0.006)), [0, f, 0], shade(c, f > 0 ? 1.05 : 0.8), { stuff: CARD }); K.face([[0, 0, 0.36], [side * 0.7, 0.05, -0.3], [side * 1.5, 0, -0.1]].map((p) => go(p, UP, f * 0.006)), [0, f, 0], shade(c, f > 0 ? 0.94 : 0.72), { stuff: CARD }); }
  return pieces(K);
}

/* ------------------------------------------------------------------ the last page ------------------------------------------------------------------ */

/** Books lying one on another, not straight: what holds the page flat. Two metres across, `h` of them. */
export function buildTomeStack(seed = 1, n = 5) {
  const [K, G] = trio(seed * 113 + 7);
  let y = 0;
  for (let k = 0; k < n; k++) { const t = 0.62 + r1(seed, k) * 0.5; K.in([(r1(seed, k, 2) - 0.5) * 0.4, y, (r1(seed, k, 3) - 0.5) * 0.3], (r1(seed, k, 4) - 0.5) * 0.7, () => tome(K, 3.2 - k * 0.16, 2.3 - k * 0.1, t, seed * 2 + k)); y += t; }
  // A candle at the top, in what has run off it.
  blobby(K, [0, y + 0.02, 0], [0.5, 0.14, 0.44], WHITE, { sides: 10, rows: 3, stuff: SKIN.ICE, bump: (a) => Math.sin(a * 4) * 0.14 });
  const h = 0.6 + r1(seed, 9) * 0.5;
  K.turn([0, y, 0], 'y', [[0.26, 0], [0.25, h, WHITE, SKIN.ICE], [0.2, h + 0.03, PAPER[2], SKIN.ICE], [0.02, h - 0.04, PAPER[0], SKIN.ICE]], { sides: 11 });
  for (let k = 0; k < 4; k++) { const a = k * 1.8; limb(K, [polar(a, 0.25, y + h), polar(a, 0.28, y + h * 0.6), polar(a, 0.27, y + h * (0.2 + r1(seed, k, 8) * 0.3))], (t) => 0.05 + t * 0.02, WHITE, { sides: 5, stuff: SKIN.ICE }); }
  limb(G, [[0, y + h, 0], [0.02, y + h + 0.24, 0], [0, y + h + 0.56, 0]], (t) => 0.13 * Math.sin(Math.min(1, t * 1.1 + 0.25) * Math.PI) + 0.01, CANDLE_HI, { sides: 7 });
  return pieces(K, G);
}
/** The pencil it was sketched out with, lying along x: nine metres, bitten. Its middle is the origin. */
export function buildGreatPencil(seed = 1) {
  const [K] = trio(seed * 127 + 5);
  const c = [OCHRE, BLUE, ROSE][seed % 3];
  const ring = (r, x) => Array.from({ length: 6 }, (_, k) => { const a = ((k + 0.5) / 6) * TAU; return [x, 0.5 + Math.sin(a) * r, Math.cos(a) * r]; });
  loft(K, [ring(0.56, -3.6), ring(0.56, 3.1)], (b, j) => c[j % 3], { stuff: SKIN.WOOD, ends: 'a' });
  loft(K, [ring(0.56, 3.1), ring(0.2, 4.3)], (b, j) => OCHRE[2], { stuff: SKIN.WOOD, ends: '' }); loft(K, [ring(0.2, 4.3), ring(0.02, 4.85)], GRAPH, { stuff: SKIN.IRON });
  K.turn([-4.3, 0.5, 0], 'x', [[0.57, 0], [0.6, 0.08, GOLD_HI, SKIN.BRASS], [0.57, 0.16, GOLD, SKIN.BRASS], [0.6, 0.32, GOLD_HI, SKIN.BRASS], [0.57, 0.46, GOLD, SKIN.BRASS], [0.58, 0.74, GOLD_HI, SKIN.BRASS]], { sides: 16 });
  K.turn([-4.9, 0.5, 0], 'x', [[0.02, 0], [0.46, 0.04, ROSE[2], SKIN.CLAY], [0.54, 0.2, ROSE[2], SKIN.CLAY], [0.54, 0.64, ROSE[1], SKIN.CLAY]], { sides: 14 });
  for (let k = 0; k < 5; k++) K.chunk([-2.9 + k * 0.5, 0.96, (k % 2 - 0.5) * 0.4], [0.2, 0.08, 0.14], OCHRE[2], { n: 7, seed: k + seed, stuff: SKIN.WOOD });
  K.in([0.9, 0.99, 0.0], { pitch: -Math.PI / 2 }, () => sign(K, 'HB', 0, 0, 0.0, 0.08, GOLD_HI, { deep: 0.012, stuff: SKIN.BRASS }));
  return pieces(K);
}
/** An india rubber, half gone, and the crumbs of what it has taken out. */
export function buildRubber(seed = 1) {
  const [K] = trio(seed * 131 + 6);
  K.in([0, 0, 0], 0.3, () => { loft(K, [rect(2.3, 1.3, 0, 0.2), rect(2.4, 1.4, 0.2, 0.26), rect(2.4, 1.4, 0.66, 0.26), rect(2.0, 1.1, 0.9, 0.3)], ROSE[2], { stuff: SKIN.CLAY }); K.box(-1.24, 0.02, -0.72, 0.2, 0.8, 0.72, BLUE[0], { stuff: CARD }); K.in([-0.5, 0.4, 0.725], 0, () => sign(K, 'SORRY', 0, 0, 0, 0.034, WHITE, { deep: 0.012 })); });
  for (let k = 0; k < 16; k++) { const a = k * 2.4; const d = 1.3 + r1(seed, k) * 1.1; K.in([Math.cos(a) * d, 0.05, Math.sin(a) * d], a, () => limb(K, [[-0.13, 0, 0], [0, 0.03, 0.03], [0.13, 0, 0]], 0.045, ROSE[1], { sides: 5 })); }
  return pieces(K);
}
/** What comes off a pencil: a curl of it, and another. */
export function buildShavings(seed = 1) {
  const [K] = trio(seed * 137 + 1);
  for (let k = 0; k < 3; k++) { const s = 0.5 + r1(seed, k) * 0.4; K.in([(k - 1) * 0.9, 0.02, (r1(seed, k, 2) - 0.5) * 1.1], k * 1.9 + seed, () => { for (const f of [1, -1]) shell(K, 20, 2, (i, j) => { const a = (i / 20) * TAU * 0.86; const r = s * (0.3 + (j / 2) * 0.7); return [Math.cos(a) * r, 0.03 + Math.abs(Math.sin(a * 3.5)) * 0.14 * (j / 2) + (i / 20) * 0.34 * s, Math.sin(a) * r]; }, (i, j) => (j ? [OCHRE, BLUE, ROSE][(seed + k) % 3][0] : OCHRE[2]), { side: f, stuff: SKIN.WOOD, smooth: 0.5 }); }); }
  return pieces(K);
}
/** The desk, from under it: a top eleven metres wide on two legs with their drawers, over the way through. Legs at x ±5.6; the top is at 7.4. */
export function buildGreatDesk() {
  const [K, G] = trio(341);
  for (const s of [-1, 1]) {
    K.box(s * 5.6 - 1.5, 0, -1.3, s * 5.6 + 1.5, 0.5, 1.3, WOOD_LO, { stuff: SKIN.WOOD }); K.box(s * 5.6 - 1.35, 0.5, -1.15, s * 5.6 + 1.35, 6.7, 1.15, WOOD[1], { stuff: SKIN.WOOD });
    for (let k = 0; k < 4; k++) { const y = 0.7 + k * 1.5; K.box(s * 5.6 - 1.16, y, 1.15, s * 5.6 + 1.16, y + 1.3, 1.24, WOOD[2], { stuff: SKIN.WOOD }); K.box(s * 5.6 - 0.98, y + 0.16, 1.24, s * 5.6 + 0.98, y + 1.14, 1.3, WOOD[0], { stuff: SKIN.WOOD }); K.turn([s * 5.6, y + 0.65, 1.3], 'z', [[0.1, 0], [0.1, 0.1, GOLD, SKIN.BRASS], [0.22, 0.2, GOLD_HI, SKIN.BRASS], [0.02, 0.3, GOLD_HI, SKIN.BRASS]], { sides: 10 }); }
    // One drawer has been left out, and its papers with it.
    if (s > 0) { K.box(4.5, 3.74, 1.2, 6.7, 4.2, 2.3, WOOD[0], { stuff: SKIN.WOOD }); for (let k = 0; k < 4; k++) K.in([5.1 + k * 0.34, 4.3, 1.9 - k * 0.1], { roll: (k - 1.5) * 0.3, pitch: 0.2 }, () => card(K, [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.6], [-0.3, 0.6]], PAPER[k % 3], { t: 0.02, by: 0.05, lw: 0.02 })); }
  }
  K.box(-7.6, 6.7, -1.9, 7.6, 7.1, 1.9, WOOD[0], { stuff: SKIN.WOOD }); K.box(-7.4, 7.1, -1.75, 7.4, 7.4, 1.75, WOOD[2], { stuff: SKIN.WOOD }); K.box(-4, 6.1, 1.3, 4, 6.7, 1.5, WOOD[1], { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) { limb(K, along((t) => { const a = t * 1.6; return [s * (4.05 - Math.sin(a) * 1.5), 6.4 - (1 - Math.cos(a)) * 1.5 + 0.1, 1.4]; }, 8), (t) => 0.16 * (1.1 - t * 0.6), GOLD, { sides: 6, stuff: SKIN.BRASS }); }
  K.letters('THE END', FONT, [-1.9, 6.22, 1.5], [1, 0, 0], [0, 1, 0], 0.095, GOLD_HI, { deep: 0.04, stuff: SKIN.BRASS });
  // On it: a lamp, a stack, a page hanging over, and nobody in the chair.
  card(K, [[-2.9, 5.0], [-0.2, 4.7], [-0.1, 7.44], [-2.9, 7.44]].map(([x, y]) => [x + 6.0, y]), PAPER[2], { z: 1.95, t: 0.04, by: 0.12, lw: 0.04 }); script(K, 3.3, 5.3, 5.5, 7.0, 1.975, 0.13, 7); stroke(K, [[3.3, 5.5], [5.4, 6.2]], 1.985, 0.09, WAX[2]); stroke(K, [[3.3, 6.2], [5.4, 5.5]], 1.985, 0.09, WAX[2]);
  for (const [x, n] of [[-5.9, 3], [6.2, 2]]) { let y = 7.4; for (let k = 0; k < n; k++) { K.in([x, y, 0], k * 0.3 - 0.2, () => tome(K, 2.2, 1.6, 0.46, k + n * 2)); y += 0.46; } }
  K.turn([-2.2, 7.4, 0], 'y', [[0.9, 0], [0.9, 0.12, GOLD, SKIN.BRASS], [0.2, 0.3, GOLD_HI, SKIN.BRASS], [0.12, 1.7, GOLD, SKIN.BRASS], [0.3, 1.8, GOLD_HI, SKIN.BRASS]], { sides: 14 }); K.turn([-2.2, 9.1, 0], 'y', [[1.2, 0], [1.22, 0.06, GOLD_HI, SKIN.BRASS], [0.7, 0.8, GREEN[1], SKIN.ICE], [0.3, 0.9, GOLD, SKIN.BRASS]], { sides: 18 }); G.orb([-2.2, 9.05, 0], 0.34, CANDLE_HI, { rows: 5, sides: 9 });
  return pieces(K, G);
}
/** A figure nobody got to: lines, a few balls for the joints, a strut of pencil holding it up. */
export function buildSketch(seed = 1) {
  const [K] = trio(seed * 139 + 2);
  const c = GRAPH;
  const ring = (x, y, z, r, o) => K.line(along((t) => { const a = t * TAU * 1.1 + o; return [x + Math.cos(a) * r * (1 + t * 0.06), y + Math.sin(a) * r, z + Math.sin(a * 2) * 0.03]; }, 18), 0.022, c, { sides: 3 });
  if (seed % 2) { // somebody
    ring(0, 3.1, 0, 0.42, 0); ring(0.03, 3.1, 0.02, 0.38, 2); K.line([[0, 3.5, 0.02], [0, 2.7, 0.02]], 0.014, c, { sides: 3 }); K.line([[-0.4, 3.1, 0.02], [0.4, 3.14, 0.02]], 0.014, c, { sides: 3 });
    ring(0, 2.0, 0, 0.5, 1); ring(0, 1.36, 0, 0.36, 2);
    for (const s of [-1, 1]) { K.line([[s * 0.5, 2.3, 0], [s * 0.94, 1.7, 0.1], [s * 0.8, 1.0, 0.24]], 0.03, c, { sides: 4 }); K.line([[s * 0.2, 1.1, 0], [s * 0.34, 0.56, 0.06], [s * 0.3, 0.02, 0]], 0.03, c, { sides: 4 }); ring(s * 0.94, 1.7, 0.1, 0.1, 0); ring(s * 0.34, 0.56, 0.06, 0.1, 0); }
  } else { // somewhere
    K.line([[-1.4, 0, 0], [-1.4, 2, 0], [0, 3.3, 0], [1.4, 2, 0], [1.4, 0, 0]], 0.03, c, { sides: 4 }); K.line([[-1.5, 2, 0], [1.5, 2, 0]], 0.022, c, { sides: 3 }); K.line([[-0.4, 0, 0], [-0.4, 1.2, 0], [0.4, 1.2, 0], [0.4, 0, 0]], 0.022, c, { sides: 3 }); K.line([[-2, 0.02, 0.1], [2, 0.02, 0.1]], 0.016, c, { sides: 3 }); ring(1.9, 3.4, 0, 0.4, 0);
  }
  K.bar([0, 2.0, -0.04], [0, 0.02, -1.0], 0.1, 0.03, PAPER[1], { stuff: CARD });
  return pieces(K);
}

/* ------------------------------------------------------------------ the inkwell ------------------------------------------------------------------ */

/** The rim of the well: brass, round the ink, `r` across its inside half. Its top is at y .6. */
export function buildWellRim(r = 6.6) {
  const [K] = trio(351);
  K.turn([0, 0, 0], 'y', [[r + 0.9, -0.3], [r + 0.9, 0.1, GOLD_LO, SKIN.BRASS], [r + 0.74, 0.3, GOLD, SKIN.BRASS], [r + 0.66, 0.52, GOLD_HI, SKIN.BRASS], [r + 0.3, 0.62, GOLD_HI, SKIN.BRASS], [r + 0.06, 0.5, GOLD, SKIN.BRASS], [r - 0.04, -1.2, GOLD_LO, SKIN.BRASS]], { sides: 48 });
  for (let k = 0; k < 32; k++) { const a = (k / 32) * TAU; K.in(polar(a, r + 0.8, 0.2), Math.PI / 2 - a, () => { if (k % 2) K.orb([0, 0.02, 0.04], 0.09, GOLD_HI, { rows: 4, sides: 7, stuff: SKIN.BRASS }); else K.in([0, 0.02, 0.06], 0, () => card(K, diamondPts(0.15), 0x2e4a7c, { t: 0.03, line: null, edge: GOLD })); }); }
  return pieces(K);
}
/** The quill that stands in it, by itself: thirteen metres, its nib at the origin. */
export function buildGreatQuill() {
  const [K, G] = trio(352);
  feather(K, 13, 1.9, 3.2, [WHITE, PAPER[2], PAPER[0]], 5, { bare: 0.26 });
  loft(K, [ngon(8, 0.02, -0.7), ngon(8, 0.2, 0.3), ngon(8, 0.17, 1.6)], (b, j) => (b ? GOLD : INK), { stuff: SKIN.BRASS, ends: '' });
  for (let k = 0; k < 3; k++) K.turn([0, 1.4 + k * 0.3, 0], 'y', [[0.17, 0], [0.24, 0.06, GOLD_HI, SKIN.BRASS], [0.17, 0.14, GOLD, SKIN.BRASS]], { sides: 10 });
  G.orb([0, 0.1, 0.16], 0.09, PEN, { rows: 4, sides: 7 });
  return pieces(K, G);
}
/** One letter on its way up out of the ink. */
export function buildLooseLetter(ch = 'A') {
  const [K, G] = trio(ch.charCodeAt(0));
  sign(G, ch, 0, 0, 0, 0.13, PEN, { deep: 0.05, stuff: SKIN.BARE }); sign(K, ch, 0, 0, -0.06, 0.14, INK, { deep: 0.05, stuff: SKIN.ICE });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ the seals ------------------------------------------------------------------ */

/** The heading of a chapter: books on their ends for its jambs, and a ribbon across with its name on. Posts x ±5.2, 8.4 high. */
export function buildChapterHead(text = 'CHAPTER ONE', k = 0) {
  const [K, G] = trio(k * 5 + 361);
  for (const s of [-1, 1]) {
    K.in([s * 5.2, 0, 0], 0, () => { K.box(-1, 0, -0.9, 1, 0.5, 0.9, WOOD_LO, { stuff: SKIN.WOOD }); K.in([0, 3.3, 0], { roll: Math.PI / 2 }, () => K.in([0, -0.66, -0.06], 0, () => tome(K, 5.6, 1.5, 1.32, k * 2 + (s > 0 ? 1 : 4)))); K.box(-0.9, 6.1, -0.9, 0.9, 6.4, 0.9, WOOD[2], { stuff: SKIN.WOOD }); });
    K.in([s * 5.2, 6.4, 0], s * 0.3, () => tome(K, 1.5, 1.2, 0.36, k + 3)); K.turn([s * 5.2, 6.76, 0], 'y', [[0.2, 0], [0.19, 0.7, WHITE, SKIN.ICE], [0.02, 0.72, PAPER[0], SKIN.ICE]], { sides: 10 }); limb(G, [[s * 5.2, 7.44, 0], [s * 5.2, 7.66, 0], [s * 5.2, 7.96, 0]], (t) => 0.11 * Math.sin(Math.min(1, t + 0.25) * Math.PI) + 0.01, CANDLE_HI, { sides: 7 });
  }
  // The ribbon: it waves as it goes over, and folds back behind at its ends.
  const at = (t, y, z = 0) => [(t - 0.5) * 9.4, y + Math.sin(t * Math.PI) * 0.9 + Math.sin(t * TAU) * 0.12, 0.3 + z + Math.cos(t * TAU) * 0.12];
  for (const f of [1, -1]) shell(K, 20, 1, (i, j) => at(i / 20, 5.9 + j * 1.5, f * 0.03), () => [ROSE, BLUE, PLUM, GREEN][k % 4][0], { side: -f, stuff: SKIN.CLOTH, smooth: 0.6 });
  for (const j of [0.12, 1.38]) for (let i = 0; i < 20; i++) K.bar(at(i / 20, 5.9 + j, 0.05), at((i + 1) / 20, 5.9 + j, 0.05), 0.02, 0.07, GOLD_HI, { stuff: SKIN.BRASS });
  const px = 0.098;
  let x = -((text.length * 6 - 1) * px) / 2;
  for (const ch of text) { if (ch !== ' ') { const t = (x + px * 2.5) / 9.4 + 0.5; const p = at(t, 6.65, 0.05); K.in(p, { roll: Math.atan2(Math.cos(t * Math.PI) * 0.9 * Math.PI, 9.4) }, () => sign(K, ch, 0, 0, 0, px, WHITE, { deep: 0.03 })); } x += px * 6; }
  for (const s of [-1, 1]) K.in([s * 4.7, 5.5, 0.1], 0, () => card(K, [[0, 0], [s * 0.9, 0.1], [s * 0.6, 0.7], [s * 0.9, 1.4], [0, 1.3]], [ROSE, BLUE, PLUM, GREEN][k % 4][1], { t: 0.04, line: null }));
  return pieces(K, G);
}
/** One leaf of the page that closes a way: 4.4 wide from its hinge at x 0 toward `side`, 5.4 high, written on both sides. */
export function buildPageLeaf(side = 1, seed = 1) {
  const [K] = trio(seed * 149 + (side > 0 ? 1 : 2));
  const torn = Array.from({ length: 13 }, (_, k) => [side * (4.4 - (k % 2) * 0.1 - r1(seed, k) * 0.06), 0.05 + (k * 5.3) / 12]);
  const P = [[0, 0.05], ...torn, [0, 5.35]];
  card(K, side > 0 ? P : P.slice().reverse(), PAPER[2], { t: 0.08, line: null, edge: DEEP });
  const [x0, x1] = side > 0 ? [0.5, 4.0] : [-4.0, -0.5];
  for (const f of [1, -1]) { script(K, x0, 0.5, x1, 4.9, f * 0.04, 0.2, seed * 3 + side + f, INK, { side: f, step: 0.46 }); stroke(K, [[side * 0.24, 0.3], [side * 0.24, 5.1]], f * 0.04, 0.04, ROSE[2], { side: f }); }
  return pieces(K);
}
/** The wax over the join of them, with the sign of a book pressed in it; a ribbon under. Its middle is the origin; faces both ways. */
export function buildWaxSeal(k = 0) {
  const [K, G] = trio(k + 371);
  for (const s of [-1, 1]) card(K, s > 0 ? [[0, 0], [1.0, -2.3], [0.55, -2.1], [0.3, -2.5], [-0.2, -0.3]] : [[0, 0], [0.2, -0.3], [-0.3, -2.4], [-0.6, -2.0], [-1.0, -2.2]], [ROSE, BLUE, PLUM, GREEN][k % 4][0], { t: 0.05, line: null });
  const P = round(26, (a) => 1.05 * (1 + 0.07 * Math.sin(a * 3 + k) + 0.05 * Math.sin(a * 7)));
  card(K, P, WAX[0], { t: 0.3, edge: WAX[1], line: null }); card(K, round(24, 0.86), WAX[1], { t: 0.34, edge: WAX[2], line: null });
  for (const f of [0, Math.PI]) both(K, G, [0, 0, 0], f, () => { K.in([0, 0, 0.18], 0, () => { for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; K.orb([Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0], 0.06, WAX[2], { rows: 3, sides: 6, stuff: SKIN.ICE }); } const S = [starPts(5, 0.6, 0.44), heartPts(0.56, 0, 0.06), spadePts(0.6, 0, 0.06), diamondPts(0.66)][k % 4]; card(K, S, WAX[2], { t: 0.08, edge: WAX[2], line: null }); }); G.in([0, 0, 0.226], 0, () => stroke(G, inset([starPts(5, 0.6, 0.44), heartPts(0.56, 0, 0.06), spadePts(0.6, 0, 0.06), diamondPts(0.66)][k % 4], 0.1), 0, 0.035, 0xff6a5a, { closed: true })); });
  return pieces(K, G);
}

/* ------------------------------------------------------------------ on the land: the Open Book ------------------------------------------------------------------ */

/** The book itself, lying open in the wood: each half 11 wide and 14 deep, its leaves bellied up from the gutter. Its spine runs along z; +z is the foot of the page. */
export function buildOpenBook() {
  const [K] = trio(381);
  const [W, D] = [11, 14];
  const rise = (x) => { const t = Math.min(1, Math.abs(x) / W); return 0.5 + Math.sin(Math.min(1, t * 2.2 + 0.12) * 1.571) * 0.95 - t * 0.62; };
  for (const s of [-1, 1]) {
    K.box(Math.min(0, s * (W + 0.6)), 0, -D / 2 - 0.5, Math.max(0, s * (W + 0.6)), 0.24, D / 2 + 0.5, LEATHER[0], { stuff: SKIN.LEATHER });
    for (const z of [-1, 1]) { card3(K, [[s * (W + 0.62), 0.26, z * (D / 2 + 0.52)], [s * (W - 1.1), 0.26, z * (D / 2 + 0.52)], [s * (W + 0.62), 0.26, z * (D / 2 - 1.2)]], GOLD_HI); }
    // The leaves: five lots of them, each a little shorter than the last, and the page that is open on top.
    for (let k = 0; k < 6; k++) { const e = k * 0.1; const lo = (x) => 0.24 + (rise(x) - 0.24) * (k / 6); const hi = (x) => 0.24 + (rise(x) - 0.24) * ((k + 1) / 6); for (const z of [-1, 1]) shell(K, 14, 1, (i, j) => { const x = s * ((i / 14) * (W - e)); return [x, j ? hi(x) : lo(x), z * (D / 2 - e * 0.5)]; }, () => PAPER[k % 3], { side: -s * z, stuff: CARD, smooth: 0 }); K.face([[s * (W - e), lo(W - e), -D / 2], [s * (W - e), lo(W - e), D / 2], [s * (W - e), hi(W - e), D / 2], [s * (W - e), hi(W - e), -D / 2]], [s, 0.1, 0], PAPER[(k + 1) % 3], { stuff: CARD }); }
    shell(K, 16, 8, (i, j) => { const x = s * ((i / 16) * W); return [x, rise(x) + 0.01, -D / 2 + (j / 8) * D]; }, (i, j) => PAPER[(i * 3 + j * 5) % 7 === 0 ? 0 : 2], { side: s, stuff: CARD, smooth: 0.9 });
    // Writing on it, in lines, bending with the page; a picture on the left one, and the right one stops in the middle of a sentence.
    for (let l = 0; l < 20; l++) { const z = -D / 2 + 1.4 + l * 0.58; if (s > 0 && l > 11) break; if (s < 0 && l < 9) continue; let x = 1.2; for (let i = 0; i < 20; i++) { const w = 0.3 + r1(l, i, s) * 0.8; if (x + w > W - 1 || (s > 0 && l === 11 && x > 5)) break; K.face([[s * x, rise(x) + 0.03, z], [s * (x + w), rise(x + w) + 0.03, z], [s * (x + w), rise(x + w) + 0.03, z + 0.17], [s * x, rise(x) + 0.03, z + 0.17]], UP, INK, { stuff: CARD }); x += w + 0.22; } }
  }
  // The ribbon that keeps the place.
  const rib = along((t) => [0.25 + Math.sin(t * 4) * 0.3, t < 0.86 ? 0.62 : 0.62 - (t - 0.86) * 3.6, -D / 2 + t * (D + 1.6)], 14);
  for (let k = 0; k < 14; k++) K.face([go(rib[k], [1, 0, 0], -0.22), go(rib[k], [1, 0, 0], 0.22), go(rib[k + 1], [1, 0, 0], 0.22), go(rib[k + 1], [1, 0, 0], -0.22)], UP, WAX[2], { stuff: SKIN.CLOTH });
  return pieces(K);
}
/** One flat three-cornered plate. */
const card3 = (K, P, c) => K.face(P, UP, c, { stuff: SKIN.BRASS });
/** The picture that stands up out of the left page: a hill, a castle on it, a moon. Nine wide. */
export function buildPopCastle() {
  const [K, G] = trio(382);
  card(K, [[-4.6, 0], [4.6, 0], [4.2, 1.6], [2.6, 2.8], [0.6, 3.3], [-1.8, 2.9], [-3.6, 1.7]], GREEN[1], { z: -0.9, t: 0.09 });
  card(K, [[-4.9, 0], [4.9, 0], [3.7, 1.1], [1.4, 1.7], [-1.2, 1.2], [-3.4, 1.5]], GREEN[2], { z: 0.9, t: 0.09 });
  const tower = (x, w, h, z, c) => { card(K, [[x - w, 2], [x + w, 2], [x + w, 2 + h], [x + w * 1.2, 2.3 + h], [x - w * 1.2, 2.3 + h], [x - w, 2 + h]], c, { z, t: 0.09, by: 0.08 }); card(K, [[x - w * 1.3, 2.3 + h], [x + w * 1.3, 2.3 + h], [x, 2.3 + h + w * 3]], BLUE[0], { z: z + 0.04, t: 0.09, by: 0.08 }); G.box(x - 0.12, 1.5 + h, z + 0.05, x + 0.12, 2 + h, z + 0.07, CANDLE); K.in([x, 2.2 + h + w * 3, z], 0, () => card(K, [[0, 0], [0.7, 0.24], [0, 0.5]], ROSE[0], { t: 0.03, line: null })); };
  card(K, [[-2.2, 2], [2.2, 2], [2.2, 4.2], [1.6, 4.2], [1.6, 4.6], [1, 4.6], [1, 4.2], [0.3, 4.2], [0.3, 4.6], [-0.3, 4.6], [-0.3, 4.2], [-1, 4.2], [-1, 4.6], [-1.6, 4.6], [-1.6, 4.2], [-2.2, 4.2]], PAPER[2], { z: -0.3, t: 0.09 });
  tower(-2.2, 0.62, 3.4, -0.5, PAPER[0]); tower(2.2, 0.62, 3.0, -0.5, PAPER[0]); tower(0.1, 0.8, 4.8, -0.66, PAPER[1]);
  card(K, [[-0.5, 2], [0.5, 2], [0.5, 3], [0, 3.5], [-0.5, 3]], INK, { z: -0.24, t: 0.05, line: null }); tab(K, -4, 4, 0.9, 0.5);
  return pieces(K, G);
}
/** The frame about the gate: a page of the book stood up on its hinge with the way cut out of it, and the title over that. 16 wide, 15 high. */
export function buildGatePage() {
  const [K, G] = trio(383);
  // Cut in pieces round the opening, so that it can be walked through.
  const [hw, hh, w, h] = [5.9, 11.4, 8.4, 15.4];
  for (const s of [-1, 1]) card(K, s > 0 ? [[hw, 0], [w, 0], [w, h - 0.6], [w - 0.5, h], [hw, h]] : [[-hw, h], [-w + 0.5, h], [-w, h - 0.6], [-w, 0], [-hw, 0]], PAPER[2], { t: 0.3, line: null });
  card(K, [[-hw, hh], [hw, hh], [hw, h], [-hw, h]], PAPER[2], { t: 0.3, line: null });
  for (const f of [1, -1]) { const z = f * 0.15; stroke(K, [[-w + 0.4, 0.2], [-w + 0.4, h - 0.5], [w - 0.4, h - 0.5], [w - 0.4, 0.2]], z, 0.1, INK, { side: f }); stroke(K, [[-w + 0.64, 0.2], [-w + 0.64, h - 0.74], [w - 0.64, h - 0.74], [w - 0.64, 0.2]], z, 0.05, WAX[0], { side: f }); stroke(K, [[-hw - 0.2, 0.1], [-hw - 0.2, hh + 0.2], [hw + 0.2, hh + 0.2], [hw + 0.2, 0.1]], z, 0.09, GOLD, { side: f });
    // A vine up either margin, as monks drew them.
    for (const s of [-1, 1]) { const at = (t) => [s * (7.1 + Math.sin(t * 15) * 0.42), 0.5 + t * 13]; stroke(K, along(at, 50), z, 0.11, GREEN[1], { side: f }); for (let k = 0; k < 13; k++) { const p = at((k + 0.5) / 13); const d = k % 2 ? 1 : -1; K.in([p[0], p[1], z + f * 0.03], f > 0 ? 0 : Math.PI, () => { card(K, [[0, 0], [d * 0.4, 0.06], [d * 0.62, 0.4], [d * 0.22, 0.34]], GREEN[k % 3], { t: 0.03, by: 0.04, lw: 0.025 }); if (k % 3 === 0) { card(K, round(15, (a) => 0.34 * (0.74 + 0.26 * Math.abs(Math.cos(a * 2.5))), -d * 0.32, 0.3), [ROSE, BLUE, OCHRE][(k / 3) % 3 | 0][0], { z: 0.03, t: 0.03, by: 0.04, lw: 0.025 }); card(K, round(8, 0.1, -d * 0.32, 0.3), GOLD_HI, { z: 0.05, t: 0.03, line: null }); } }); } } }
  sign(G, 'ONCE UPON A TIME', 0, 13.5, 0.15, 0.105, 0xffb84a, { deep: 0.05, stuff: SKIN.BARE }); sign(K, 'AND THEN', 0, 12.35, 0.15, 0.07, INK, { deep: 0.04 }); stroke(K, [[-3.2, 12.34], [-1.9, 12.34]], 0.15, 0.06, WAX[0]); stroke(K, [[1.9, 12.34], [3.2, 12.34]], 0.15, 0.06, WAX[0]);
  return pieces(K, G);
}
/** An inkpot with its quill, and pens in a jar: what was left beside the book. Two metres or so. */
export function buildWriterThings(seed = 1) {
  const [K] = trio(seed * 151 + 3);
  loft(K, [rect(1.5, 1.5, 0, 0.24), rect(1.6, 1.6, 0.1, 0.3), rect(1.6, 1.6, 1.1, 0.3), rect(0.9, 0.9, 1.4, 0.24), rect(0.8, 0.8, 1.6, 0.2)], (b, j) => (j % 2 ? 0x2e3c5a : 0x34446a), { stuff: SKIN.ICE }); K.turn([0, 1.58, 0], 'y', [[0.46, 0], [0.5, 0.06, GOLD_HI, SKIN.BRASS], [0.5, 0.16, GOLD, SKIN.BRASS], [0.3, 0.17, INK, SKIN.DARK]], { sides: 12 });
  K.in([0, 1.5, 0], { roll: -0.34, yaw: seed }, () => feather(K, 3.6, 0.6, 0.9, [[WHITE, PAPER[2]], [BLUE[2], SLATE[2]]][seed % 2], seed));
  blobby(K, [1.3, 0.02, 0.5], [0.6, 0.05, 0.4], INK, { sides: 12, rows: 2, stuff: SKIN.ICE, bump: (a) => Math.sin(a * 4) * 0.2 });
  return pieces(K);
}
