import { TALE } from '../../data/midCasBosses.js';
import { clamp01, toneAt, vnoise } from '../giantForm.js';
import { lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the people of the Unwritten Tale are made of, for the carving kit: paper, ink, pencil, wax and ribbon. Dark to light, and painted low: the
 * light of the game bleaches, and paper most of all. And the handwriting that is on everything, and the letters for the few words that are to be read.
 */
export const PAPER = [0x2e2618, 0x50442e, 0x756546, 0x94825e, 0xae9c76, 0xc6b690];
/** An old sheet, and the edge of one that has been in the fire or the damp. */
export const FOXED = [0x2a1e10, 0x49361e, 0x685030, 0x856a44, 0x9e825a, 0xb69c74];
export const INK = [0x040408, 0x080a12, 0x0e111e, 0x161d32, 0x25304e, 0x455680];
/** Ink let down with water, where it is thin. */
export const WASH = [0x0a0e18, 0x131a2a, 0x202c42, 0x34445e, 0x50627e, 0x7486a0];
export const WAX = [0x1e0608, 0x3c0c10, 0x5e1418, 0x801e22, 0xa23430, 0xc45c50];
export const RED = [0x2a0806, 0x52120c, 0x7c1e14, 0xa23020, 0xc04c36, 0xd87c60];
export const RIBBON = [0x1a0610, 0x340c1e, 0x52142e, 0x701e40, 0x8e3256, 0xac5678];
export const LEATHER = [0x140c07, 0x2a1a0f, 0x442c1a, 0x624228, 0x84603c, 0xa88558];
export const GRAPHITE = [0x141418, 0x24242a, 0x38383f, 0x50505a, 0x6c6c76, 0x8c8c96];
export const GILT = [0x241604, 0x503408, 0x7e5812, 0xa87c22, 0xcaa248, 0xecd090];
export const IRON = [0x0c0d12, 0x1c1e26, 0x313440, 0x4c5060, 0x707688, 0xa4aabc];
export const SHADE = 0x0a0a12;

const { abs, floor, hypot, max, min, sin } = Math;
const hash = (i, j, s) => vnoise(i * 7.31 + 0.5, j * 3.17 + 0.5, s * 1.93 + 0.5, 1201);

/** Wet ink: nearly black, with a long blue light along whatever of it faces up. `thin`: how much of it can be seen through, 0 to 1. */
export function ink(q, more = 0, thin = 0) {
  const l = lit(q, more, { base: 0.26, top: 0.3, front: 0.08, fold: 0.16, mottle: 0.2, size: 5 });
  const wet = q.ny > 0.25 ? vnoise(q.x * 0.34, q.y * 0.5, q.z * 0.2, 1203) : 0;
  const ramp = thin > 0 && vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 1205) < thin ? WASH : INK;
  return toneAt(ramp, l + (wet > 0.66 ? 0.3 : wet > 0.56 ? 0.14 : 0));
}

/** A sheet of paper, `u` and `v` on it: shaded by its folds, foxed in spots. */
export function paper(q, more = 0, ramp = PAPER) {
  const fox = vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 1207);
  return toneAt(fox > 0.76 ? FOXED : ramp, lit(q, more, { base: 0.5, top: 0.2, front: 0.06, fold: 0.34, mottle: 0.12 }));
}

/**
 * Whether there is writing at (u, v) of a page, `u` along the line and `v` up it, in units: lines `line` apart, in words of every length, with the
 * tall letters standing up out of them. `seed` is the page.
 */
export function written(u, v, { line = 2, seed = 0, tall = 0.5, ragged = 0 } = {}) {
  const n = floor(v / line);
  const at = v / line - n;
  const gap = vnoise(u * 0.62, n * 5.3, seed, 1211);
  if (gap > 0.66 || (ragged && vnoise(n * 3.1, seed, 2, 1213) * ragged > 1)) return false;
  if (at > 0.24 && at < 0.52) return vnoise(u * 2.3, n * 2.7, seed, 1215) > 0.3;
  return at >= 0.52 && at < 0.52 + tall * 0.5 && hash(floor(u * 1.7), n, seed) > 0.7;
}
/** Paper with writing on it. */
export const page = (q, u, v, o = {}, more = 0) => (written(u, v, o) ? toneAt(o.ink || INK, 0.34 + 0.3 * clamp01(q.ny)) : paper(q, more, o.ramp));

/** How deep in a fold `v` is, where there is one every `each`: 0 on the ridge of it, 1 at the bottom. */
export const pleat = (v, each) => abs(((v / each) % 1 + 1) % 1 - 0.5) * 2;

/** What gives its own light: the paper that shows through, and a candle. */
export const LIGHT = 0xe8e0c8 | GLOW;
export const FLAME = [0xd8701c | GLOW, 0xffb040 | GLOW, 0xffe8a0 | GLOW];

/* ------------------------------ the few words that are to be read ------------------------------ */

const LETTERS = {
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'], H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'], E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'], N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  h: ['#...', '#...', '#.#.', '##.#', '#..#', '#..#', '#..#'], a: ['....', '....', '.##.', '...#', '.###', '#..#', '.###'], n: ['....', '....', '#.#.', '##.#', '#..#', '#..#', '#..#'],
  d: ['...#', '...#', '.###', '#..#', '#..#', '#..#', '.###'], s: ['....', '....', '.###', '#...', '.##.', '...#', '###.'], o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  r: ['...', '...', '#.#', '##.', '#..', '#..', '#..'], y: ['....', '....', '#..#', '#..#', '.###', '...#', '.##.'], '?': ['.##.', '#..#', '...#', '..#.', '.#..', '....', '.#..'],
};
/** A word: { w, h } in strokes of the pen, and whether there is ink at (u, v), from its bottom left corner. */
export function word(text) {
  const at = [];
  let w = 0;
  for (const c of text) { at.push([w, LETTERS[c]]); w += LETTERS[c][0].length + 1; }
  w -= 1;
  return { w, h: 7, ink: (u, v) => { const row = 6 - floor(v); if (row < 0 || row > 6) return false; for (const [from, l] of at) if (u >= from && u < from + l[0].length) return l[row][floor(u - from)] === '#'; return false; } };
}

/* ------------------------------ what their attacks are made of (looks.js) ------------------------------ */

export const INK_LOOK = { stuff: 'splash', hi: 0x6a86d8, hue: 0x28345e, deep: 0x0c0e1a, chips: [TALE.ink, TALE.inkHi, TALE.inkDeep], dust: 0x3a4258, mark: 0x06070e };
export const PAPER_LOOK = { stuff: 'petals', hi: 0xfff2d0, hue: 0xd8c494, deep: 0x8a7450, chips: [TALE.paper, TALE.paperHi, TALE.paperDeep, TALE.edge], dust: 0xb8a888, mark: 0 };
export const PENCIL_LOOK = { stuff: 'spark', hi: 0xd0d0dc, hue: 0x8a8a98, deep: 0x3a3a44, chips: [TALE.graphite, TALE.graphiteHi, 0x2a2a30], dust: 0x6a6a74, mark: 0x101014 };
export const RED_LOOK = { stuff: 'splash', hi: 0xff8a70, hue: TALE.pencil, deep: 0x701410, chips: [TALE.pencil, TALE.wax, TALE.waxDeep], dust: 0x6a4038, mark: 0x3a0806 };

/** A round of it, spread flat: how far inside its edge (x, z) is. The edge is as ink leaves it, with arms to it, and the same on both sides. */
export const blot = (x, z, r, { arms = 9, seed = 0, deep = 0.3 } = {}) => {
  const a = Math.atan2(abs(x), z);
  const k = vnoise(a * arms * 0.32 + 3, seed, 1, 1221) * 0.6 + vnoise(a * arms * 0.9, seed, 2, 1223) * 0.4;
  return r * (1 - deep + deep * 1.5 * max(0, k - 0.1)) - hypot(x, z);
};
export const wobble = (u) => 0.5 + 0.5 * sin(u) * min(1, abs(u));
