import { clamp01, toneAt, vnoise } from '../giantForm.js';
import { hide, lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the people of the Unwritten Tale are made of, for the carving kit: sheets of paper with creases in them, card, printer's ink, sealing wax and a little
 * gilt; and the one shape that all folded things are, a body with flat faces and a sharp edge wherever two of them meet. Dark to light, and painted low:
 * white paper under the light of the game is the first thing to burn out, and what makes it paper is the shade on it.
 */
const { abs, cos, floor, hypot, max, min, sin, sqrt } = Math;

export const PAPER = [0x37312a, 0x564d41, 0x766b5a, 0x958874, 0xb0a38d, 0xc8bca6];
/** The side of it that was never printed on. */
export const BLANK = [0x322a20, 0x4c4133, 0x685b48, 0x83755f, 0x9c8d76, 0xb2a48c];
export const CARD = [0x403e46, 0x605d64, 0x807c80, 0x9d9996, 0xb6b1a8, 0xcbc5b8];
export const JET = [0x06060b, 0x0e0e18, 0x181826, 0x252538, 0x383850, 0x555572];
export const INK = [0x07070d, 0x10111d, 0x1b1d31, 0x2b2f4c, 0x454b74, 0x7480ae];
export const GILT = [0x2c1c06, 0x553a0e, 0x86601c, 0xb0852e, 0xd0a850, 0xf0d48c];
export const WAX = [0x26060a, 0x460c12, 0x6c141a, 0x901f26, 0xb43c3c, 0xd87468];
export const HIDE = [0x160d07, 0x2c1b10, 0x47301c, 0x66472b, 0x886342, 0xac875c];
export const PENCIL = 0x7c2a24;
export const LEAD = 0x56565e;

export const gilt = (q, more = 0) => metal(GILT, q, more);
export const wax = (q, more = 0) => toneAt(WAX, lit(q, more, { base: 0.5, top: 0.34, front: 0.14, fold: 0.3, mottle: 0.08 }));
export const ink = (q, more = 0) => toneAt(INK, lit(q, more, { base: 0.3, top: 0.3, front: 0.1, fold: 0.2, mottle: 0.06 }) + (q.ny > 0.72 && q.nz > 0 ? 0.3 : 0));
export const leather = (q, more = 0) => hide(HIDE, q, more);
export const shining = (c) => c | GLOW;
const wrap = (v) => v - floor(v);
/** There and back in straight lines, 0 to 1 to 0: how a thing is pleated. */
export const zig = (v) => abs(wrap(v) - 0.5) * 2;

/* ------------------------------------------------------------ things with flat faces ------------------------------------------------------------ */

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/**
 * The body with its corners at `pts`, and flat between them. `at(x, y, z)` tells the painter which face a point is on: { i, n } it and the way it looks, { edge } how far
 * in from the nearest crease, { u, v } where on the face, in units along and up it.
 */
export function folded(tag, pts) {
  const faces = [];
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) for (let c = b + 1; c < pts.length; c++) {
    const w = cross(less3(pts[b], pts[a]), less3(pts[c], pts[a]));
    if (hypot(...w) < 1e-5) continue;
    for (const s of [1, -1]) {
      const n = unit(w).map((v) => v * s);
      const far = dot(n, pts[a]);
      if (pts.every((p) => dot(n, p) < far + 1e-4) && !faces.some((f) => dot(f.n, n) > 0.9999)) faces.push({ n, far });
    }
  }
  for (const f of faces) {
    const flat = abs(f.n[1]) > 0.94;
    f.u = unit(flat ? [1, 0, 0] : cross([0, 1, 0], f.n));
    f.v = unit(cross(f.n, f.u));
  }
  const out = { i: 0, n: null, edge: 0, u: 0, v: 0, d: 0 };
  const find = (x, y, z) => {
    let [best, next, i, j] = [-1e9, -1e9, 0, 0];
    for (let k = 0; k < faces.length; k++) {
      const f = faces[k];
      const d = f.n[0] * x + f.n[1] * y + f.n[2] * z - f.far;
      if (d > best) { next = best; j = i; best = d; i = k; } else if (d > next) { next = d; j = k; }
    }
    const f = faces[i];
    const turn = dot(f.n, faces[j].n);
    Object.assign(out, { i, n: f.n, d: best, edge: (best - next) / sqrt(max(0.04, 1 - turn * turn)), u: f.u[0] * x + f.u[1] * y + f.u[2] * z, v: f.v[0] * x + f.v[1] * y + f.v[2] * z });
    return out;
  };
  return { tag, hard: true, d: (x, y, z) => { let d = -1e9; for (let k = 0; k < faces.length; k++) { const { n, far } = faces[k]; const e = n[0] * x + n[1] * y + n[2] * z - far; if (e > d) d = e; } return d; }, at: find };
}
/** The same corners on both sides of him. */
export const mirrored = (pts) => pts.flatMap(([x, y, z]) => (x ? [[x, y, z], [-x, y, z]] : [[0, y, z]]));
/** And all of them moved over, `x` the other way about for his other side. */
export const flip = (pts, s) => pts.map(([x, y, z]) => [x * s, y, z]);

/* ------------------------------------------------------------ what is on the page ------------------------------------------------------------ */

/** Whether there is print at (`u`, `v`): lines of words, `pitch` apart, and no two the same length. */
export function printed(u, v, seed = 1, pitch = 1.7, wide = 6) {
  const row = floor(v / pitch);
  if (wrap(v / pitch) > 0.42) return false;
  const ends = wide * (0.72 + 0.5 * vnoise(row * 3.7, seed, 0.5, 611));
  return abs(u) < ends && vnoise(u * 1.15, row * 9.1 + 0.5, seed * 5.3 + 0.5, 613) > 0.36;
}
/** A face of folded paper: lit by the way that it looks and no other, and darker into the crease. */
export const faceOf = (f, more = 0) => 0.52 + f.n[1] * 0.22 + f.n[2] * 0.12 + f.n[0] * 0.15 + (wrap(f.i * 0.618) - 0.5) * 0.26 - 0.1 * clamp01(1 - f.edge / 1.6) + more;
/**
 * The paint of a folded thing. `gold`: how broad the gilt is along its creases; `print`: how far in from them the words begin (none if it is 0), and each face has its own way up;
 * `ramp`: the colour of the sheet; `seed`: which page it was.
 */
export function sheetC(q, { gold = 0.24, print = 1, ramp = PAPER, seed = 1, more = 0, pitch = 1.7, wide = 6 } = {}) {
  const f = q.shape.at(q.x, q.y, q.z);
  if (gold && f.edge < gold) return toneAt(GILT, 0.4 + f.n[1] * 0.26 + f.n[2] * 0.1);
  if (print && f.edge > print && (f.i * 7 + seed) % 5 < 3) {
    const a = [0.16, -0.42, 0.72, -0.9, 1.5, -0.14, 0.4][(f.i * 5 + seed) % 7];
    if (printed(f.u * cos(a) + f.v * sin(a), f.v * cos(a) - f.u * sin(a), f.i + seed * 7, pitch, wide)) return INK[min(4, 2 + (f.n[1] > 0.3))];
  }
  // Foxed a little, where it has been held.
  return toneAt(ramp, faceOf(f, more) + (vnoise(q.x * 0.22, q.y * 0.22, q.z * 0.22, seed + 621) - 0.5) * 0.1);
}

/* ------------------------------------------------------------ what is written on it by hand ------------------------------------------------------------ */

/** Small letters, five high and four across (an M or a V five): rows from the top. */
const FONT = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'], B: ['###.', '#..#', '###.', '#..#', '###.'], D: ['###.', '#..#', '#..#', '#..#', '###.'], E: ['####', '#...', '###.', '#...', '####'], G: ['.###', '#...', '#.##', '#..#', '.###'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'], I: ['###', '.#.', '.#.', '.#.', '###'], K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], S: ['.###', '#...', '.##.', '...#', '###.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], V: ['#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
};
/** Whether there is a stroke at (`u`, `v`) of `lines` written one under another, the first of them at the top; `nib` is the size of the point it was written with. */
export function written(lines, u, v, nib) {
  const [col, row] = [floor(u / nib), floor(-v / nib)];
  const line = lines[floor(row / 7)];
  const r = row - floor(row / 7) * 7;
  if (!line || row < 0 || r > 4) return false;
  const size = [...line].reduce((n, k) => n + (FONT[k]?.[0].length ?? 2) + 1, -1);
  let at = -floor(size / 2);
  for (const k of line) {
    const glyph = FONT[k];
    const w = glyph?.[0].length ?? 2;
    if (glyph && col >= at && col < at + w) return glyph[r][col - at] === '#';
    at += w + 1;
  }
  return false;
}
