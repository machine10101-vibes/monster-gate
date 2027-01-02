import { ell, hoop, loft, path, slab } from '../../giantForm.js';
import { chime, gather } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, BONE, KELP, SILK, glowing, lit, only, over, plain, toneAt, vnoise } from '../paint.js';
import { puppetMob } from '../puppet.js';
import { barnacled, barnacles, clears, skirt, slimed, strand } from '../reef.js';

/** The Drowned Singer: second row, third from the left. The water came in at the quiet part and there has been no cue to stop. The light is the note; it has been held for some time. */
const L = GIDRA_LOOKS.hymn;
const { abs, max, PI, sin } = Math;
const FLESH = [0x26302a, 0x46564a, 0x6a7c68, 0x8e9c80, 0xb0b898, 0xd4d6b8];
const CASSOCK = [0x14060a, 0x280c12, 0x42141c, 0x602028, 0x823438, 0xa85a54];
/** He has a bigger head than a man has: most of him is the note. So that much bigger than it is written, about the nape. */
const [NAPE, BIG] = [[0, 36, 0.8], 1.32];
const big = (p) => p.map((c, i) => NAPE[i] + (c - NAPE[i]) * BIG);
const swollen = (s) => { const own = (x, y, z) => [x, y, z].map((c, i) => NAPE[i] + (c - NAPE[i]) / BIG); return { ...s, d: (x, y, z) => s.d(...own(x, y, z)) * BIG, ...(s.along && { along: (x, y, z) => s.along(...own(x, y, z)) }) }; };
const joints = {
  hips: [null, [0, 20, 0]],
  chest: ['hips', [0, 24, 0]],
  neck: ['chest', [0, 33.6, 0]], head: ['neck', NAPE], jaw: ['head', big([0, 37.2, 1.4])],
  hair1: ['head', big([0, 42, -0.6])], hair2: ['hair1', big([0, 46.6, -2.4])],
  'arm*': ['chest', [4.8, 31.8, 0]], 'fore*': ['arm*', [6.2, 25.4, 0.2]], 'hand*': ['fore*', [6.6, 19, 1.4]], 'sleeve*': ['fore*', [6.4, 23.4, 0.6]],
  book: ['handL', [6.6, 18.6, 2.6]], 'page*': ['book', [6.6, 18.6, 2.8]],
  gown1: ['hips', [0, 21, 0]], gown2: ['gown1', [0, 13, -0.6]], gown3: ['gown2', [0, 6.6, -1.6]],
  'foot*': ['gown1', [1.7, 6, 0.4]],
};
const SWIRL = { folds: 9, deep: 0.7, thick: 0.5 };
const pieces = {
  hips: [loft('cassock', 'y', [[18, 0, 0, 3.4, 2.8, 2.8], [21, 0, 0, 3.1, 2.5, 2.5], [25, 0, 0, 2.8, 2.3, 2.3]]), hoop('cord', [0, 22, 0], 3.1, 0.55, 'y', { sq: 0.82 }), strand('cord', [1.6, 21.8, 2.7], [2.2, 11, 4], 0.55, { face: [0, 0, 1], seed: 2, thick: 0.45 }), strand('cord', [0.6, 21.8, 2.9], [0.4, 13, 4.2], 0.55, { face: [0, 0, 1], seed: 4, thick: 0.45 })],
  chest: { K: 1.35, shapes: [loft('surplice', 'y', [[22.6, 0, 0, 3.6, 3, 3], [26, 0, 0, 3.3, 2.8, 2.7], [30, 0, 0, 4.3, 3, 2.9], [32.6, 0, 0, 3.9, 2.4, 2.5], [33.8, 0, 0, 1.7, 1.6, 1.6]]), skirt('surplice', { y0: 26, y1: 16.6, a0: [3.5, 3], a1: [5.8, 5], folds: 8, deep: 0.5, torn: 3.4, thick: 0.45, seed: 1 }),
    // He was somebody's, once; they starched it.
    { tag: 'ruff', hard: true, d: (x, y, z) => { const r = Math.hypot(x, z * 1.05); const a = Math.atan2(x, z); return max(abs(y - 34 - 0.55 * sin(a * 13) * (r / 5) + 0.1 * (r - 2)) - 0.62, r - 5.2, 1.6 - r); } }, ...barnacles('barn', [[[-3, 30.6, 2], [-0.5, 0.2, 1], 1], [[-3.9, 29, 1.2], [-0.8, 0, 0.7], 0.8]])] },
  neck: [path('flesh', [[0, 33, 0], [0, 37, 0.8]], 1.3, 1.2)],
  head: { bounds: [-8, 8, 30, 52, -7, 10], shapes: [
    ell('flesh', [0, 40, 0.8], [2.7, 3.1, 2.9]), ell('flesh', [0, 38.4, 1.8], [2.1, 2, 1.9]), ell('gullet', [0, 37, 2.6], [1.45, 1.9, 1.7], { hard: true }), path('lip', [[-1.7, 37.6, 2.8], [0, 38.7, 3.9], [1.7, 37.6, 2.8]], 0.5, 0.5, { hard: true }),
    ...[-1, 1].flatMap((s) => [ell('pit', [s * 1.2, 40, 3.1], [0.85, 1, 0.8], { hard: true }), ell('eye', [s * 1.2, 39.9, 3.75], [0.42, 0.46, 0.45], { hard: true }), path('brow', [[s * 0.5, 41.9, 3.2], [s * 1.5, 41.3, 3.3], [s * 2.5, 40.3, 2.5]], 0.45, 0.35, { hard: true }), shard('flesh', [s * 2.6, 39.6, 0.6], [s, 0.3, -0.5], 1.8, 0.6, { n: 4, back: 0.5 })]), slab('flesh', [0, 39.3, 3.6], [0.4, 0.7, 0.4], 0.2),
    ell('hair', [0, 41.5, -1.2], [2.9, 2.6, 2.6]), strand('hair', [-2.5, 41, 1.4], [-3.4, 34.6, 2], 0.8, { face: [1, 0, 0], seed: 2 }),
  ].map(swollen) },
  jaw: { bounds: [-5, 5, 30, 40, -2, 8], shapes: [loft('flesh', 'z', [[1, 0, 35.6, 1.7, 0.7, 0.7], [3, 0, 35, 1.4, 0.7, 0.7], [3.9, 0, 34.9, 0.8, 0.6, 0.6]]), path('lip', [[-1.5, 36, 2.8], [0, 35.5, 4.1], [1.5, 36, 2.8]], 0.45, 0.45, { hard: true })].map(swollen) },
  // It stands up as it did in the water.
  hair1: { K: 1.45, bounds: [-12, 12, 38, 54, -12, 6], shapes: [[-2.4, -0.4, 1], [-1.3, -1.6, 2], [0, -0.4, 3], [1.2, -1.4, 4], [2.4, -0.2, 5], [0.2, -2.8, 6]].map(([x, z, s]) => swollen(strand('hair', [x, 41.4, z], [x * 2, 46.8, z - 2], 1.1, { face: [s % 2, 0, 1], seed: s, tip: 0.9, n: 1 }))) },
  hair2: { K: 1.45, bounds: [-16, 16, 46, 66, -18, 4], shapes: [[-4.6, -2.4, 1], [-2.6, -3.6, 2], [0, -2.4, 3], [2.5, -3.4, 4], [4.7, -2.2, 5]].map(([x, z, s]) => swollen(strand('hair', [x, 46.4, z], [x * 1.5 + sin(s * 2), 51.4 + (s * 3) % 4, z - 4.4], 1, { face: [s % 2, 0, 1], seed: s + 3, tip: 0.2, n: 1.6 }))) },
  'arm*': [path('surplice', [[4.6, 32, 0], [6.2, 25.4, 0.2]], 1.9, 1.7)],
  'fore*': [path('flesh', [[6.2, 25.4, 0.2], [6.6, 19.6, 1.3]], 0.95, 0.75), path('cassock', [[6.2, 25.6, 0.2], [6.4, 22, 0.8]], 1.5, 1.3)],
  'sleeve*': { K: 1.5, shapes: [skirt('surplice', { cx: 6.2, cz: 0.2, cz1: -1.6, y0: 27, y1: 13.6, a0: [1.8, 1.8], a1: [2.7, 4.2], folds: 6, deep: 0.4, torn: 2.6, thick: 0.45, seed: 3 })] },
  'hand*': [slab('flesh', [6.6, 18.5, 1.7], [0.85, 1.2, 1.1], 0.4), ...[-0.7, 0, 0.7].map((x) => path('flesh', [[6.6 + x, 17.8, 2.2], [6.6 + x * 1.2, 16.4, 3.4], [6.6 + x * 1.3, 15.6, 4.6]], 0.42, 0.34, { hard: true }))],
  // Carved lying open, face up, its foot to him.
  book: { at: [6.6, 18.6, 2.6], K: 2.1, shapes: [...[-1, 1].map((s) => slab('board', [6.6 + s * 2.5, 18.4, 5], [2.6, 0.34, 3.4], 0.15)), ...[-1, 1].map((s) => ({ tag: 'paper', hard: true, d: (x, y, z) => { const k = (x - 6.6) * s; return max(abs(y - 19.1 - 0.5 * sin(Math.min(1, max(0, k / 4.8)) * PI)) - 0.5, -k + 0.1, k - 4.8, abs(z - 5) - 3.1); } })), strand('kelp', [6.6, 18.8, 2], [7.4, 11, 1], 0.7, { face: [0, 0, 1], seed: 2 }), ...[-1, 1].flatMap((s) => [1.6, 8.4].map((z) => slab('cord', [6.6 + s * 4.9, 18.5, z], [0.5, 0.6, 0.6], 0.15)))] },
  gown1: { K: 1.3, shapes: [skirt('cassock', { y0: 21.4, y1: 12.4, a0: [3.3, 2.8], a1: [5, 4.6], ...SWIRL, torn: 0 })] },
  gown2: { K: 1.3, shapes: [skirt('cassock', { cz: 0, cz1: -1, y0: 13.4, y1: 6, a0: [4.9, 4.5], a1: [6, 5.6], ...SWIRL, torn: 0, seed: 0.5 })] },
  gown3: { K: 1.3, shapes: [skirt('cassock', { cz: -1, cz1: -2.6, y0: 7, y1: 0, a0: [5.9, 5.5], a1: [7, 7], ...SWIRL, torn: 4, seed: 1 }), strand('kelp', [3.6, 6.4, 3.4], [4.6, 1, 4], 0.9, { face: [0, 0, 1], seed: 3 }), ...barnacles('barn', [[[-4.6, 4.6, 2.4], [-0.6, 0.2, 0.7], 1.1]])] },
  'foot*': [path('flesh', [[1.7, 8, 0], [1.8, 3.4, 0.8], [1.9, 1.4, 2.6]], 0.9, 0.5)],
};
const paint = {
  flesh: slimed(KELP, plain(FLESH, -0.06, { mottle: 0.12 }), { much: 0.08, size: 2 }), brow: plain(FLESH, -0.14), lip: plain(CASSOCK, 0.04), gullet: glowing(AQUA_L, 0.14), pit: only(0x0a0c10), eye: glowing(AQUA_L, 0.3), hair: plain(KELP, -0.1, { mottle: 0.5, size: 1.1 }), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }), barn: barnacled(BONE),
  cassock: (q) => toneAt(CASSOCK, lit(q, -0.04, { base: 0.4, top: 0.16, front: 0.12, fold: 0.5, mottle: 0.1 })), surplice: slimed(KELP, over((q) => vnoise(q.x / 2, q.y / 3, q.z / 2, 4) > 0.7, plain(SILK, -0.44), plain(SILK, -0.2)), { much: 0.1, size: 2.2 }), ruff: plain(SILK, -0.1), cord: plain([0x30200a, 0x5a3c10, 0x8a6018, 0xb48428, 0xd4a848, 0xf0d084], -0.08),
  board: plain(CASSOCK, -0.1), paper: (q) => (q.ny > 0.5 && q.z > 2.8 && q.z < 7.4 && abs(abs(q.x - 6.6) - 2.5) < 1.7 && Math.floor(q.z * 1.05) % 2 ? AQUA_L[2] : toneAt(BONE, 0.6 + q.ny * 0.1)),
};
const READS = { 'handL>': [4.4, 27.4, 8.6], 'handL@': [-0.16, -0.16, 1] };
const moves = {
  // A breath, all the way up from the hem; and it comes out as it went in, cold.
  cast: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.3, { up: 0.1, pitch: -0.16, chest: [-0.24, 0, 0], head: [0.2, 0, 0], jaw: [0.06, 0, 0], ...READS, 'handL>': [6, 25, 6], 'handR>': [-7, 26, 6], glow: -0.4, gown1: [0.1, 0, 0] }, 'io'], [-0.08, { up: 0.24, pitch: -0.24, chest: [-0.34, 0, 0], head: [-0.3, 0, 0], jaw: [0.3, 0, 0], ...READS, 'handL>': [9, 30, 5], 'handR>': [-10, 38, 2], hair1: [0.3, 0, 0], glow: 0.9, gown1: [0.2, 0, 0] }, 'io'],
      [0.02, { up: 0.1, fwd: 0.2, pitch: 0.16, chest: [0.3, 0, 0], head: [-0.34, 0, 0], jaw: [0.84, 0, 0], ...READS, 'handL>': [8, 26, 8], 'handR>': [-7, 31, 12], hair1: [-0.5, 0, 0], hair2: [-0.5, 0, 0], glow: 1.4, gown1: [-0.1, 0, 0] }, 'in'], [0.34, { up: 0.08, fwd: 0.16, pitch: 0.12, chest: [0.24, 0, 0], head: [-0.3, 0, 0], jaw: [0.8, 0, 0], ...READS, 'handL>': [8, 26, 8], 'handR>': [-9, 31, 11], hair1: [-0.4, 0, 0], glow: 0.9, shake: 0.012 }], [0.9, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.65, joints, pieces, paint, bounds: [-16, 16, -2, 64, -14, 16],
  chains: [
    { joints: ['gown1', 'gown2', 'gown3'], sway: 0.05, lift: 0.07, rate: 1.1, lag: 0.9, trail: -0.2, weight: 0.5, stiff: 34, damp: 5 }, { joints: ['hair1', 'hair2'], sway: 0.16, lift: -0.2, rate: 1, lag: 1, stiff: 22, damp: 4, trail: 0.3, jolt: 0.5 },
    { joints: ['sleeveL'], sway: 0.06, lift: 0.1, rate: 1.3, weight: 0.4 }, { joints: ['sleeveR'], sway: 0.06, lift: 0.1, rate: 1.15, weight: 0.4 }, { joints: ['jaw'], sway: 0, lift: 0.07, rate: 2.3, turn: 0 }, { joints: ['footL'], sway: 0.05, lift: 0.14, rate: 0.9 }, { joints: ['footR'], sway: 0.05, lift: 0.14, rate: 1.1 },
  ],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 1 }],
  neck: [['chest', 0.3], ['head', 0.7]],
  gait: { hover: 0.2, drift: 0.05, lean: 0.9, sway: 0.6 },
  stand: { ...READS, 'handR>': [-7.4, 24, 7], head: [0.16, 0, 0], jaw: [0.34, 0, 0] }, going: { pitch: 0.06, gown1: [0.16, 0, 0] },
  hunt: { chest: [0.06, 0.1, 0], head: [-0.26, 0, 0.06], jaw: [0.2, 0, 0], ...READS, 'handL>': [7, 24, 7], 'handR>': [-8, 32, 8] },
  moves,
  habits: [
    // Turns the page. It is the same page.
    ['turns', [[0.3, null], [0.8, { 'handR>': [0, 28.6, 12], head: [0.3, 0.2, 0], chest: [0, 0.2, 0] }, 'io'], [1.2, { 'handR>': [6, 29.4, 12], head: [0.3, 0.24, 0], chest: [0, 0.3, 0] }, 'io'], [1.8, { 'handR>': [-7.4, 24, 7], head: [0.1, 0, 0] }, 'io'], [2.6, null, 'io']]],
    ['holds the note', [[0.3, null], [1, { chest: [-0.16, 0, 0], head: [-0.44, 0, 0], jaw: [0.5, 0, 0], 'handR>': [-10, 34, 6], up: 0.08, glow: 0.5 }, 'io'], [2.4, { chest: [-0.16, 0, 0], head: [-0.46, 0.1, 0.1], jaw: [0.56, 0, 0], 'handR>': [-11, 35, 6], up: 0.1, glow: 0.7, shake: 0.006 }], [3.1, null, 'io']]],
  ],
  tick(m) { clears(m, 0.05, [['gown3', [0, -5, 5], 0], ['gown3', [0, -5, -6], 0], ['footL', [0, -4, 2], 0], ['footR', [0, -4, 2], 0]]); },
  dies: {
    gone: 1.8, falls: 1,
    rows: [
      [0, null], [0.4, { up: 0.34, pitch: -0.3, chest: [-0.4, 0, 0], head: [-0.5, 0, 0], jaw: [0.9, 0, 0], 'handL>': [13, 32, 1], 'handL@': [0.6, 0.6, 0.4], 'handR>': [-13, 32, 1], glow: 1.4, shake: 0.02 }, 'out'], [0.62, { up: 0.3, pitch: -0.24, chest: [-0.3, 0, 0], head: [-0.4, 0, 0.1], jaw: [0.5, 0, 0], 'handL>': [13, 30, 1], 'handL@': [0.8, 0.4, 0.4], 'handR>': [-13, 30, 1], glow: -0.6 }, 'io'],
      // The note stops, and there is nothing holding him up.
      [1.04, { up: -0.8, pitch: 0.5, chest: [0.8, 0, 0.1], head: [0.6, 0.3, 0], jaw: [0.3, 0, 0], 'handL>': [9, 22, 8], 'handL@': [0.3, -0.2, 1], 'handR>': [-9, 23, 9], hair1: [-0.9, 0, 0], hair2: [-0.8, 0, 0], gown1: [-0.9, 0, 0], gown2: [-1.1, 0, 0], gown3: [0.5, 0, 0], glow: -0.7 }, 'in'], [1.8, { up: -0.82, pitch: 0.56, chest: [0.9, 0, 0.14], head: [0.7, 0.3, 0], jaw: [0.2, 0, 0], 'handL>': [9, 22, 8], 'handL@': [0.3, -0.2, 1], 'handR>': [-9, 23, 9], hair1: [-1.2, 0, 0], hair2: [-1, 0, 0], gown1: [-1, 0, 0], gown2: [-1.2, 0, 0], gown3: [0.5, 0, 0], glow: -0.9 }, 'io'],
    ],
    balls: [['chest', 0, 6, 1, 2.6], ['head', 0, 3, 1, 2.6], ['hips', 0, 0, 0, 2.6]],
  },
};
export default puppetMob('drownedsinger', SPEC, {
  look: L, height: 2.7, throws: { kind: 'dirgebolt', from: ['head', [0, 0.6, 2.6]] },
  tones: { cast: [392, 0.7, 'triangle', 0.1, 90] },
  land: { cast(m, { g, sfx }) { const p = m.model.parts.head.localToWorld(m.model.parts.head.position.clone().set(0, 0.04, 0.2)); g.vfx?.ring?.(p.x, p.y, p.z, { color: L.hue, r0: 0.15, r1: 1.1, life: 0.4, thick: 0.2 }); g.vfx?.flash?.(p.x, p.y, p.z, L.hi, 2, 0.14, 8); gather(m, L, p, { rate: 20, r: 1, size: 0.08 }); chime(g, 587, 0.05, 2); sfx?.(294, 0.6, 'triangle', 0.09, -30); } },
});
