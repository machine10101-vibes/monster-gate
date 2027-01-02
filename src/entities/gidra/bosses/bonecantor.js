import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, loft, path, slab } from '../../giantForm.js';
import { beam, boom, chime, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BONE, BRONZE, CORAL, GUM, KELP, LACQUER, SEA_L, SILK, cloth, glowing, lit, metal, only, over, plain, toneAt, veins, vnoise } from '../paint.js';
import { TAU, puppetBoss, ramp } from '../puppet.js';
import { barnacled, barnacles, bored, clears, coral, coralled, fist, skirt, slimed, strand, thing } from '../reef.js';

/**
 * The Bone Cantor: choirmaster to a cathedral that is mostly ribs. The organ went down with the rest, so he grew another, out of his own back and whatever
 * else was lying about. He keeps time with the spine of a soloist who would not. Nobody has ever come in late twice.
 */
const KIT = GRAND_KITS.bonecantor.kit;
const { abs, cos, max, PI, sin } = Math;
const [L, BONEY, CORALY] = [GIDRA_LOOKS.hymn, GIDRA_LOOKS.bone, GIDRA_LOOKS.coral];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  hips: [null, [0, 23, 0]],
  chest: ['hips', [0, 28, 0]],
  'ribs*': ['chest', [4.6, 35, 0.4]],
  neck: ['chest', [0, 43, 0.6]],
  head: ['neck', [0, 48, 1.8]],
  jaw: ['head', [0, 49.2, 2.6]],
  pipes: ['chest', [0, 33, -5]],
  'bank*': ['pipes', [4.4, 33, -5]],
  'cope*': ['chest', [6, 42, -1]],
  'arm*': ['chest', [7.6, 40.4, 0]],
  'fore*': ['arm*', [10.4, 31.6, 0.6]],
  'hand*': ['fore*', [11, 22.6, 2.6]],
  fingers: ['handL', [11, 20.4, 3]],
  'sleeve*': ['fore*', [10.6, 29, 1]],
  crozier: ['handR', [-11, 21.6, 3]],
  'thigh*': ['hips', [3.2, 22, 0]],
  'shin*': ['thigh*', [3.6, 12.4, 1]],
  'foot*': ['shin*', [3.8, 2.4, -0.4]],
  alb1: ['hips', [0, 23, 0]],
  alb2: ['alb1', [0, 13, -0.6]],
  stole: ['hips', [0, 24, 4.4]],
};
/** An organ pipe that was somebody's shin: hollow at the top, a mouth cut in it, and the cold light in the mouth. */
const pipe = (x, y1, lean, r, n) => {
  const foot = [x * 0.72, 30 + abs(x) * 0.28, -5.4];
  const top = [x + lean, y1, -8.6 - abs(x) * 0.12];
  const at = (k) => foot.map((c, i) => c + (top[i] - c) * k);
  const m = at(0.64);
  return [
    path('pipe', [foot, at(0.5), top], r, r * 0.94, { hard: true }), ell('pipe', at(0.98), [r * 1.5, r * 0.95, r * 1.4], { hard: true }), ell('pipe', at(0.05), [r * 1.35, r * 1.3, r * 1.35], { hard: true }), ell('hollow', at(1.012), [r * 0.92, r * 0.8, r * 0.9], { hard: true }),
    slab('mouth', [m[0], m[1], m[2] + r * 0.86], [r * 0.64, r * 0.75, r * 0.5], 0.1), slab('pipe', [m[0], m[1] + r * 1.1, m[2] + r * 0.9], [r * 0.85, r * 0.3, r * 0.6], 0.1), hoop('brass', at(0.3 + 0.05 * (n % 2)), r * 1.06, 0.42, 'y'),
  ];
};
const vertebra = (tag, [x, y, z], r, s = 1) => [ell(tag, [x, y, z], [r, r * 0.72, r], { hard: true }), path(tag, [[x, y, z - r * 0.5], [x, y - r * 0.5, z - r * 1.9 * s]], r * 0.34, r * 0.24, { hard: true }), path(tag, [[x - r * 1.5, y - r * 0.2, z], [x + r * 1.5, y - r * 0.2, z]], r * 0.3, r * 0.3, { hard: true })];
/** Hinged at his side: the front half of five ribs, and what they end in. */
const cage = [[38.8, 4.6, 6], [36.6, 5.2, 6.6], [34.3, 5.3, 6.7], [32, 5, 6.3], [29.9, 4.3, 5.4]].map(([y, w, z], i) => path('rib', [[w - 0.2, y + 0.6, -0.6], [w + 0.5, y - 0.4, 2.6], [w * 0.72, y - 1.3, z * 0.86], [0.7, y - 1.5 + 0.2 * i, z]], 0.86, 0.66, { hard: true }));
/** His staff lies away from him as it is carved, crook and all; z runs up it. */
const shaft = Array.from({ length: 21 }, (_, i) => -17 + i * 2.05);
const crookAt = (k) => { const a = -PI / 2 + k * TAU * 0.86; const r = 6 - 2.9 * k; return [-11, 21.6 + 6 + sin(a) * r, 27 + cos(a) * r * 1.05]; };
const pieces = {
  hips: [
    loft('rib', 'y', [[20.4, 0, 0, 2.2, 1.8, 2], [22.4, 0, 0, 4, 2.2, 2.6], [24.6, 0, -0.2, 3.6, 1.6, 2.4]]), ...[25.8, 27.6].flatMap((y) => vertebra('rib', [0, y, -1.6], 1.4)),
    hoop('belt', [0, 24.6, 0], 4.6, 0.95, 'y', { sq: 0.86, h: 1.2 }), ell('brass', [0, 24.6, 4.2], [1.5, 1.5, 0.7], { hard: true }), ell('light', [0, 24.6, 4.8], [0.6, 0.6, 0.5], { hard: true }),
  ],
  chest: { K: 1.45, shapes: [
    ...[29.6, 31.8, 34, 36.2, 38.4, 40.6].flatMap((y) => vertebra('rib', [0, y, -2.2], 1.5)),
    ...[38.8, 36.6, 34.3, 32, 29.9].flatMap((y, i) => [-1, 1].map((s) => { const w = [4.6, 5.2, 5.3, 5, 4.3][i]; return path('rib', [[s * 0.6, y + 1.8, -2.4], [s * w * 0.7, y + 1.6, -3.4], [s * w, y + 0.8, -1], [s * w, y + 0.4, 0]], 0.8, 0.84, { hard: true }); })),
    // Where he keeps it.
    ell('light', [0, 34.6, 1.2], [2.1, 2.9, 2], { hard: true }), ...[[-2.6, 31.6], [2.4, 37.4], [2.8, 32.6]].map(([x, y]) => ell('light', [x * 0.8, y, 0.8], [0.7, 0.7, 0.7], { hard: true })),
    path('rib', [[-8, 41.4, 0.2], [-3, 41, 2.8], [0, 40.4, 3.4], [3, 41, 2.8], [8, 41.4, 0.2]], 0.9, 0.9, { hard: true }), ell('rib', [7.6, 40.8, 0], [2, 1.9, 2]), ell('rib', [-7.6, 40.8, 0], [2, 1.9, 2]),
    // The cope: off the shoulders and down his back, and the collar of it a good high fence of bone.
    skirt('cope', { cz: -0.6, cz1: -1.6, y0: 43, y1: 31, a0: [4.6, 3.6], a1: [10.4, 6.6], open: 1.24, folds: 7, deep: 0.5, torn: 2.4, thick: 0.66, pow: 0.6, seed: 2 }),
    ...[-1, 1].map((s) => path('orphrey', [[s * 3.9, 43, 2.4], [s * 6.2, 39.4, 4], [s * 7.8, 34.6, 3.6], [s * 8.2, 31.4, 2.8]], 0.95, 0.9, { hard: true })),
    ...Array.from({ length: 11 }, (_, i) => { const a = PI + (i - 5) * 0.34; return shard('ruff', [sin(a) * 3.8, 42.4, cos(a) * 3.2 - 0.6], [sin(a) * 0.55, 1, cos(a) * 0.5 - 0.1], 8.6 - abs(i - 5) * 0.62, 0.95, { n: 4, back: 1, tip: 0.6, turn: i }); }),
  ] },
  'ribs*': { K: 2, shapes: [...cage, path('rib', [[0.9, 38, 6], [0.9, 34, 6.8], [0.9, 29, 5.5]], 0.8, 0.5, { hard: true })] },
  neck: [...[43.4, 45.2, 47].flatMap((y, i) => vertebra('rib', [0, y, 0.2 + i * 0.5], 1.15, 0.7)), ...[-1, 0, 1].map((x) => path('light', [[x * 0.7, 43.4, 1.6], [x * 0.5, 47.4, 2.7]], 0.4, 0.34, { hard: true }))],
  head: { K: 2.2, shapes: [
    ell('skull', [0, 53.2, 1.4], [4.1, 4.4, 4.9]), ell('skull', [0, 51.2, 3.6], [3.3, 2.7, 3.3]), ell('skull', [0, 55.4, -0.6], [3.6, 3.2, 3.8]),
    path('skull', [[-3.5, 53.4, 4.8], [-1.7, 53.9, 6.2], [0, 53.2, 6.5], [1.7, 53.9, 6.2], [3.5, 53.4, 4.8]], 0.8, 0.8, { hard: true }), ...[-1, 1].flatMap((s) => [ell('socket', [s * 1.8, 52, 5.6], [1.4, 1.35, 1.5], { hard: true }), ell('eye', [s * 1.75, 51.9, 6.6], [0.8, 0.7, 0.9], { hard: true }), path('skull', [[s * 3.3, 51.4, 4.9], [s * 3.6, 50.4, 3.6], [s * 3, 49.6, 2]], 0.66, 0.5, { hard: true })]),
    { tag: 'socket', hard: true, d: (x, y, z) => max(abs(x) * 1.6 + abs(y - 50.3) * 0.7 - 0.85, abs(z - 6.6) - 0.7) }, path('skull', [[0, 52.6, 6.6], [0, 51.5, 7.1]], 0.42, 0.34, { hard: true }),
    loft('skull', 'z', [[1.6, 0, 49.4, 2.5, 1, 0.5], [5, 0, 49.2, 2.5, 1, 0.5], [6.8, 0, 49.2, 1.5, 0.8, 0.4]]), ...[-2, -1.2, -0.4, 0.4, 1.2, 2].map((x) => slab('tooth', [x, 48.3, 6.7 - abs(x) * 0.5], [0.34, 0.72, 0.4], 0.1)),
    ell('light', [0, 49.6, 2.4], [1.7, 0.7, 2], { hard: true }),
    // The great man's hair: two tufts of coral, never cut.
    ...coral('hair', [3.4, 53.6, 0], [1, 0.34, -0.3], 5.6, 0.78, { n: 4, seed: 1, wide: 0.66 }), ...coral('hair', [-3.4, 53.6, 0], [-1, 0.34, -0.3], 5.6, 0.78, { n: 4, seed: 4, wide: 0.66 }), ...coral('hair', [0, 54.6, -4], [0, 0.3, -1], 4.6, 0.74, { n: 4, seed: 2, wide: 0.7 }),
    ...barnacles('barn', [[[2.2, 57, 2.4], [0.4, 1, 0.5], 0.9], [[3.3, 55.8, 2.2], [1, 0.8, 0.4], 0.7]]),
  ] },
  jaw: { K: 2.2, shapes: [
    path('skull', [[-2.9, 49.6, 1.8], [-2.8, 46.8, 3.4], [-1.5, 45.6, 6.2], [0, 45.4, 6.8], [1.5, 45.6, 6.2], [2.8, 46.8, 3.4], [2.9, 49.6, 1.8]], 0.72, 0.72, { hard: true }), ell('skull', [0, 44.9, 6.6], [1.4, 1, 1], { hard: true }), ...[-1.9, -1.15, -0.4, 0.4, 1.15, 1.9].map((x) => slab('tooth', [x, 46.9, 6.5 - abs(x) * 0.6], [0.32, 0.66, 0.38], 0.1)),
    ell('light', [0, 46, 4], [1.7, 0.5, 2], { hard: true }),
    // A beard of a kind.
    strand('kelp', [-0.7, 44.6, 7], [-1, 38, 8], 0.55, { seed: 1, wave: 0.4 }), strand('kelp', [0.7, 44.6, 7], [0.8, 36.4, 8.2], 0.55, { seed: 3, wave: 0.4 }),
  ] },
  pipes: { K: 1.7, shapes: [...pipe(-2.9, 66, 0, 1.5, 0), ...pipe(0.1, 70, 0, 1.7, 1), ...pipe(3.1, 67, 0, 1.5, 0), path('pipe', [[-4, 33.4, -5], [0, 32.4, -5.6], [4, 33.4, -5]], 1.5, 1.5, { hard: true }), ...barnacles('barn', [[[1.2, 50, -6.2], [0.3, 0.1, 1], 1.1], [[-3.6, 47, -6.4], [-0.5, 0, 1], 0.9]])] },
  'bank*': { K: 1.7, shapes: [...pipe(5.9, 61.6, 1, 1.4, 1), ...pipe(8.5, 56.4, 2, 1.25, 0), ...pipe(10.9, 51, 3, 1.1, 1), path('pipe', [[3.4, 33.6, -5.2], [6, 34.4, -5.6], [9, 35.4, -5.6]], 1.4, 1, { hard: true }), ...coral('hair', [8.8, 36, -6.6], [0.8, 0.3, -0.5], 5, 0.8, { n: 3, seed: 2 })] },
  'cope*': { K: 1.35, shapes: [skirt('cope', { cx: 0.4, cz: -1, cz1: -3, y0: 33.4, y1: 8, a0: [10, 6.2], a1: [13.4, 9], open: 1.94, at: PI * 1.637, folds: 7, deep: 0.8, torn: 6, thick: 0.62, seed: 4 })] },
  'arm*': [path('rib', [[7.6, 40.4, 0], [10.4, 31.6, 0.6]], 1.05, 0.9, { hard: true }), ell('rib', [10.4, 31.8, 0.6], [1.5, 1.4, 1.5]), skirt('alb', { cx: 9, cz: 0.3, y0: 41.6, y1: 31.4, a0: [2, 2.2], a1: [2.7, 2.7], folds: 5, deep: 0.3, torn: 1.4, thick: 0.5, seed: 1 })],
  'fore*': [path('rib', [[10.3, 31.4, 0.4], [10.9, 23, 2.4]], 0.72, 0.62, { hard: true }), path('rib', [[11.2, 31.2, 1], [11.6, 23.2, 3]], 0.62, 0.52, { hard: true })],
  'sleeve*': [skirt('alb', { cx: 10.8, cz: 1, cz1: 0.4, y0: 30, y1: 20, a0: [2.2, 2.4], a1: [3, 4.6], folds: 6, deep: 0.5, torn: 3.4, thick: 0.5, seed: 3 }), hoop('orphrey', [10.7, 29.6, 1], 2.5, 0.7, 'y', { h: 1.5 })],
  handL: { K: 2.2, at: [11, 22.6, 2.6], shapes: [ell('rib', [11.1, 21.6, 2.8], [1.3, 1.3, 1.7]), path('rib', [[10.4, 21.6, 4], [9.6, 20, 5.4], [9.4, 18.4, 5.8]], 0.46, 0.34, { hard: true })] },
  // Very long fingers, and all of them say something.
  fingers: { K: 2.2, shapes: [-1.5, -0.5, 0.5, 1.5].flatMap((k, i) => [path('rib', [[11.1, 21, 3 + k * 0.9], [11.5, 18, 3.2 + k * 1.3], [11, [14.6, 13.4, 13.6, 15][i], 3.2 + k * 1.5]], 0.48, 0.32, { hard: true }), ell('rib', [11.5, 18, 3.2 + k * 1.3], [0.66, 0.6, 0.66], { hard: true })]) },
  handR: { K: 2, at: [-11, 22.6, 2.6], shapes: fist('rib', [-11, 21.6, 3], 1.6, -1) },
  crozier: { K: 1.75, bounds: [-24, 2, 10, 42, -26, 40], shapes: [
    ...shaft.map((z, i) => ell('spine', [-11, 21.6, z], [1.25 - 0.012 * i, 1.25 - 0.012 * i, 0.82], { hard: true })), path('spine', [[-11, 21.6, -19], [-11, 21.6, 26]], 0.72, 0.72, { hard: true }),
    ...shaft.filter((z) => z > 5 || z < -3).map((z, i) => path('spine', [[-11, 21.6, z], [-11 + (i % 2 ? 0.9 : -0.9), 19.4, z - 1]], 0.4, 0.26, { hard: true })), shard('spine', [-11, 21.6, -17], [0, 0, -1], 4, 1.1, { n: 4, back: 1 }),
    // The crook of it is a tail, curled up, with a light asleep inside.
    ...Array.from({ length: 17 }, (_, i) => ell('spine', crookAt(i / 16), [1.35 - i * 0.045, 1.25 - i * 0.045, 1.25 - i * 0.045], { hard: true })), ...[1, 3, 5, 7, 9].map((i) => { const k = i / 16; const p = crookAt(k); const c = [-11, 27.6, 27]; return shard('spine', p, [0, p[1] - c[1], p[2] - c[2]], 2.9 - i * 0.14, 0.7, { n: 4, back: 0.5 }); }),
    ell('light', [-11, 27.4, 27], [1.5, 1.6, 1.6], { hard: true }), hoop('brass', [-11, 21.6, 22], 1.4, 0.6, 'z', { h: 1.4 }), hoop('brass', [-11, 21.6, 8], 1.3, 0.5, 'z', { h: 1.4 }),
  ] },
  'thigh*': [path('rib', [[3.2, 22, 0], [3.6, 12.4, 1]], 1.15, 0.95, { hard: true }), ell('rib', [3.6, 12.6, 1.2], [1.6, 1.5, 1.6])],
  'shin*': [path('rib', [[3.4, 12.2, 0.9], [3.6, 3, -0.4]], 0.85, 0.75, { hard: true }), path('rib', [[4.4, 11.6, 0.6], [4.5, 3.2, -0.6]], 0.5, 0.45, { hard: true })],
  'foot*': { K: 2, shapes: [ell('rib', [3.9, 1.6, -0.8], [1.5, 1.5, 2]), ...[-1, 0, 1].map((k) => path('rib', [[3.9 + k * 0.6, 1.6, 0], [4 + k * 1.2, 1.3, 2.8], [4.1 + k * 1.7, 0.6, 5.6 - abs(k) * 0.6]], 0.62, 0.42, { hard: true }))] },
  alb1: { K: 1.45, shapes: [skirt('alb', { cz: 0, cz1: 0.2, y0: 24.6, y1: 11.6, a0: [4.5, 3.9], a1: [7, 6.2], folds: 10, deep: 0.55, torn: 2, thick: 0.55, seed: 1 })] },
  alb2: { K: 1.5, shapes: [skirt('alb', { cz: 0.2, y0: 15, y1: 3, a0: [6.5, 5.7], a1: [8.4, 7.8], folds: 10, deep: 0.85, torn: 6, thick: 0.55, seed: 2 })] },
  stole: [-1, 1].flatMap((s) => [strand('cope', [s * 2.4, 24, 4.8], [s * 3, 7.6, 8], 1.25, { wave: 0.3, n: 1, thick: 0.5, tip: 1 }), slab('orphrey', [s * 3, 9.4, 8.2], [1.5, 0.7, 0.7], 0.1)]),
  // One that has come down.
  fallen: { at: [0, 0, 0], K: 1.5, bounds: [-4, 4, -3, 26, -4, 4], shapes: [path('pipe', [[0, 2, 0], [0, 22, 0]], 1.7, 1.6, { hard: true }), ell('pipe', [0, 22.4, 0], [2.5, 1.6, 2.4], { hard: true }), ell('hollow', [0, 23.4, 0], [1.5, 1, 1.5], { hard: true }), shard('pipe', [0, 3, 0], [0, -1, 0], 5, 1.9, { n: 5, back: 1 }), slab('mouth', [0, 14, 1.5], [1, 1.2, 0.7], 0.1), slab('pipe', [0, 15.8, 1.6], [1.4, 0.5, 1], 0.1), hoop('brass', [0, 8, 0], 1.8, 0.5, 'y')] },
};
const old = bored(BONE[1], (q) => toneAt(BONE, lit(q, -0.08, { base: 0.46, top: 0.24, front: 0.14, fold: 0.5, mottle: 0.24, size: 2 })), { much: 0.16 });
const red = (q) => { const a = sin(q.x * 0.9 + q.z * 0.5) * sin(q.y * 0.62 + q.x * 0.2); return a > 0.72 ? toneAt(BRONZE, lit(q, -0.06)) : cloth(LACQUER, -0.26, 0.6)(q); };
const paint = {
  rib: old, skull: (q) => toneAt(BONE, lit(q, 0, { base: 0.5, top: 0.22, front: 0.16, fold: 0.5, mottle: 0.14 })), spine: slimed(KELP, old, { much: 0.16, size: 1.6 }), pipe: over((q) => q.y > 60 && vnoise(q.x / 2, q.y / 3, q.z / 2, 4) > 0.62, plain(CORAL, -0.08), old), ruff: plain(BONE, -0.06),
  tooth: only(0xb8a878), socket: only(0x0a0c0e), eye: glowing(SEA_L, 0.3), light: glowing(SEA_L, 0.08), mouth: () => SEA_L[2], hollow: only(0x0c0e10), brass: metal(BRONZE, 0.1), belt: plain(LACQUER, -0.1), barn: barnacled(BONE),
  hair: coralled(CORAL, 0.04), kelp: plain(KELP, 0.1, { mottle: 0.4, size: 1.2 }),
  cope: slimed(KELP, red, { much: 0.14, size: 2.2 }), orphrey: veins(BRONZE[1], metal(BRONZE, 0.14), { size: 1.4, wide: 0.1 }), alb: over((q) => q.y < 8 + 3 * sin(q.x * 0.7), cloth(GUM, -0.16), cloth(SILK, -0.36)),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
const crookOf = (m) => m.model.parts.crozier.localToWorld(V.set(0, 0.3, 1.2)).clone();
const fallen = thing(() => SPEC, 'fallen');
/** His staff stood on the floor beside him, and his left hand doing the talking. */
const STAFF = { 'handR>': [-12.6, 31, 6], 'handR@': [-0.05, 1, 0.04] };
const moves = {
  // The basses, please. He brings them in from the floor.
  lownote: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.66, { up: 0.04, chest: [-0.14, 0, 0], head: [-0.3, 0, 0], ...STAFF, 'handL>': [13, 46, 6], fingers: [-0.5, 0, 0], 'bank*': [0, 0, -0.1] }, 'io'],
      [-0.24, { up: 0.06, pitch: -0.1, chest: [-0.24, 0, 0], head: [-0.4, 0, 0], jaw: [0.2, 0, 0], ...STAFF, 'handL>': [14, 48, 3], fingers: [-0.7, 0, 0], 'bank*': [0, 0, -0.2], 'ribs*': [0, 0.16, 0], glow: 0.6 }, 'out'],
      [0, { up: -0.5, pitch: 0.2, chest: [0.34, 0, 0], head: [0.1, 0, 0], jaw: [0.72, 0, 0], 'handR>': [-14, 37, 2], 'handR@': [-0.1, 1, 0.1], 'handL>': [14, 17, 9], fingers: [0.4, 0, 0], 'bank*': [0, 0, -0.44], 'ribs*': [0, 0.3, 0], glow: 1.4, shake: 0.03, 'feet*': [0.12, 0, 0, 0] }, 'in'],
      [0.5, { up: -0.46, pitch: 0.18, chest: [0.3, 0, 0], head: [0.06, 0, 0], jaw: [0.66, 0, 0], 'handR>': [-14, 37, 2], 'handR@': [-0.1, 1, 0.1], 'handL>': [15, 18, 9], fingers: [-0.2, 0, 0], 'bank*': [0, 0, -0.36], 'ribs*': [0, 0.24, 0], glow: 0.9, shake: 0.03, 'feet*': [0.12, 0, 0, 0] }], [1.15, null, 'io'],
    ],
  },
  // And up, and up, and there: pinched between two fingers.
  highnote: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.66, { up: -0.2, chest: [0.16, -0.2, 0], head: [0.24, 0, 0], ...STAFF, 'handL>': [6, 31, 11] }, 'io'],
      [-0.16, { up: 0.16, fwd: -0.16, pitch: -0.16, chest: [-0.24, 0.1, 0], head: [-0.34, 0, 0], jaw: [0.14, 0, 0], ...STAFF, 'handL>': [6, 60, 7], fingers: [0.5, 0, 0], glow: 0.9, 'foot0': [0, 0.06, 0, 0.5], 'bank*': [0, 0, 0.1] }, 'io'],
      [0, { up: 0.02, fwd: 0.34, pitch: 0.16, chest: [0.16, 0, 0], neck: [0.3, 0, 0], head: [-0.44, 0, 0], jaw: [0.94, 0, 0], ...STAFF, 'handL>': [5, 47, 16], fingers: [0.9, 0, 0], glow: 1.7, foot0: [0, 0, 0.5, 0], foot1: [0, 0, -0.1, 0.4], 'bank*': [0, 0, 0.14] }, 'in'],
      [0.44, { up: 0.02, fwd: 0.34, pitch: 0.14, chest: [0.14, 0, 0], neck: [0.3, 0, 0], head: [-0.42, 0, 0], jaw: [0.9, 0, 0], ...STAFF, 'handL>': [5, 49, 16], fingers: [0.9, 0, 0], glow: 1.2, shake: 0.02, foot0: [0, 0, 0.5, 0], foot1: [0, 0, -0.1, 0.4], 'bank*': [0, 0, 0.14] }],
      [0.58, { up: 0, fwd: 0.2, jaw: [0.1, 0, 0], ...STAFF, 'handL>': [12, 42, 12], fingers: [-0.3, 0, 0], foot0: [0, 0, 0.5, 0] }, 'out'], [1.1, null, 'io'],
    ],
  },
  // He has seven notes in him, and opens the cage to let them out.
  chordofribs: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.7, { chest: [0.3, 0, 0], head: [0.5, 0, 0], 'handL>': [3, 33, 10], 'handR>': [-9, 31, 9], 'handR@': [-0.4, 1, 0.2], up: -0.16, glow: 0.3 }, 'io'], [-0.2, { chest: [0.36, 0, 0], head: [0.56, 0, 0], 'handL>': [2, 34, 9], 'handR>': [-8, 31, 9], 'handR@': [-0.4, 1, 0.2], up: -0.22, glow: 1, shake: 0.03, 'ribs*': [0, 0.1, 0] }, 'io'],
      [0, { chest: [-0.36, 0, 0], pitch: -0.06, head: [-0.3, 0, 0], jaw: [0.5, 0, 0], 'handL>': [19, 42, 1], fingers: [-0.5, 0, 0], 'handR>': [-19, 38, 1], 'handR@': [-0.5, 1, -0.1], up: 0.06, fwd: 0.1, glow: 1.9, 'ribs*': [0, 1.3, 0], 'bank*': [0, 0, -0.3], 'cope*': [0.2, 0, 0.3], foot0: [0.06, 0, 0.3, 0] }, 'snap'],
      [0.5, { chest: [-0.3, 0, 0], pitch: -0.04, head: [-0.26, 0, 0], jaw: [0.4, 0, 0], 'handL>': [19, 41, 2], fingers: [-0.3, 0, 0], 'handR>': [-19, 37, 2], 'handR@': [-0.5, 1, -0.1], up: 0.04, fwd: 0.1, glow: 1.2, 'ribs*': [0, 1.2, 0], 'bank*': [0, 0, -0.26], foot0: [0.06, 0, 0.3, 0] }],
      [0.72, { chest: [0.1, 0, 0], 'ribs*': [0, -0.06, 0], 'handL>': [13, 31, 7], 'handR>': [-13, 31, 6], 'handR@': [-0.2, 1, 0], foot0: [0.06, 0, 0.3, 0] }, 'in'], [1.2, null, 'io'],
    ],
  },
  // Full organ. He bends so as not to be in the way of it.
  pipefall: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { up: -0.1, chest: [-0.16, 0, 0], head: [-0.4, 0, 0], ...STAFF, 'handL>': [14, 50, 2], fingers: [-0.5, 0, 0], glow: 0.4 }, 'io'],
      [-0.5, { up: -0.44, pitch: 0.3, chest: [0.44, 0, 0], head: [-0.2, 0, 0], jaw: [0.3, 0, 0], 'handR>': [-13, 39, 8], 'handR@': [-0.1, 1, 0.3], 'handL>': [13, 22, 14], pipes: [0.1, 0, 0], 'pipes+': [0, 2.4, 0], 'bank*': [0, 0, -0.2], glow: 1.4, shake: 0.05, 'feet*': [0.12, 0, 0, 0] }, 'in'],
      [-0.3, { up: -0.4, pitch: 0.28, chest: [0.42, 0, 0], head: [-0.2, 0, 0], jaw: [0.2, 0, 0], 'handR>': [-13, 39, 8], 'handR@': [-0.1, 1, 0.3], 'handL>': [13, 24, 14], 'pipes+': [0, -1, 0], glow: 1, shake: 0.03, 'feet*': [0.12, 0, 0, 0] }, 'io'],
      [-0.12, { up: -0.1, chest: [-0.1, 0, 0], head: [-0.3, 0, 0], ...STAFF, 'handL>': [14, 53, 6], fingers: [-0.4, 0, 0] }, 'out'],
      [0, { up: -0.24, pitch: 0.1, chest: [0.24, 0, 0], head: [0.1, 0, 0], jaw: [0.4, 0, 0], ...STAFF, 'handL>': [14, 26, 15], fingers: [0.5, 0, 0], glow: 1 }, 'in'],
      [0.4, { up: -0.2, pitch: 0.08, chest: [0.2, 0, 0], ...STAFF, 'handL>': [15, 28, 14], fingers: [0.1, 0, 0], glow: 0.4 }], [1.1, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -0.5 || s > 0.84) return;
      const o = m.windAt || m;
      const size = (m.baseScale || 2.2) * 1.2;
      KIT.spots('pipefall', o.x, o.z, o.yaw).forEach((q, n) => {
        const t = s - n * 0.02;
        const y = t < 0 ? 24 * (t / -0.4) ** 0.9 : -3 * size * 0.05 * 7 * ramp(0.5, 0.8, t);
        put(`pipe${n}`, fallen, q.x, m.y + y + 0.1, q.z, { ry: n * 2.1, rx: 0.16 * sin(n * 2.3) * ramp(-0.1, 0, t), rz: 0.16 * cos(n * 3.1) * ramp(-0.1, 0, t), s: size });
      });
    },
  },
  // A rap on the floor for attention; only the floor is you.
  crozier: {
    wind: 0.95,
    rows: [
      [-0.95, null], [-0.54, { turn: -0.4, chest: [0, -0.5, 0], head: [0, 0.7, 0], 'handR>': [-12, 44, -6], 'handR@': [-0.4, 0.6, -1], 'handL>': [10, 36, 12], foot0: [0, 0, 0.2, 0] }, 'io'],
      [-0.18, { up: 0.1, turn: -0.5, chest: [-0.2, -0.5, 0], head: [-0.1, 0.8, 0], 'handR>': [-8, 54, -5], 'handR@': [-0.2, 0.3, -1], 'handL>': [9, 40, 12], fingers: [-0.4, 0, 0], foot0: [0, 0, 0.3, 0], glow: 0.4 }, 'io'],
      [0, { up: -0.34, fwd: 0.4, turn: 0.3, pitch: 0.24, chest: [0.3, 0.3, 0], head: [-0.3, -0.5, 0], 'handR>': [-7, 32, 15], 'handR@': [0.12, -0.46, 1], 'handL>': [17, 34, -4], fingers: [-0.5, 0, 0], foot0: [0, 0, 0.6, 0], foot1: [0, 0, -0.2, 0.3], glow: 0.8, 'cope*': [0.5, 0, 0] }, 'in'],
      [0.14, { up: -0.36, fwd: 0.4, turn: 0.3, pitch: 0.25, chest: [0.3, 0.3, 0], head: [-0.3, -0.5, 0], 'handR>': [-7, 32, 15], 'handR@': [0.12, -0.44, 1], 'handL>': [17, 34, -4], foot0: [0, 0, 0.6, 0], foot1: [0, 0, -0.2, 0.3], shake: 0.03, glow: 0.4 }, 'out'],
      [0.36, { up: -0.3, fwd: 0.36, turn: 0.26, pitch: 0.2, chest: [0.26, 0.3, 0], head: [-0.3, -0.5, 0], 'handR>': [-7, 32, 15], 'handR@': [0.12, -0.42, 1], 'handL>': [17, 33, -3], foot0: [0, 0, 0.6, 0], foot1: [0, 0, -0.2, 0.3] }], [0.9, null, 'io'],
    ],
  },
};
const beatAt = (t, x, y, more = {}) => [t, { ...STAFF, 'handL>': [x, y, 11], chest: [0.02, 0.05 * (x - 11), 0], head: [0.1, 0.06 * (x - 11), 0.04 * (x - 11)], ...more }, 'io'];
const habits = [
  // Four in a bar.
  ['conducts', [[0.3, null], beatAt(0.8, 11, 46), ...[0, 1].flatMap((b) => [beatAt(1.1 + b * 1.6, 11, 29, { fingers: [0.4, 0, 0], glow: 0.3 }), beatAt(1.5 + b * 1.6, 6, 35), beatAt(1.9 + b * 1.6, 17, 35), beatAt(2.3 + b * 1.6, 12, 46)]), [4.9, null, 'io']]],
  // Somebody, somewhere, is flat.
  ['listens', [[0.3, null], [1, { ...STAFF, side: 0.1, chest: [0.16, 0.2, -0.1], head: [0.1, 0.5, -0.3], 'handL>': [8, 50, 5], fingers: [0.3, 0, 0], foot0: [0.05, 0, 0.1, 0] }, 'io'], [2, { ...STAFF, side: 0.1, chest: [0.18, 0.24, -0.1], head: [0.14, 0.5, -0.34], 'handL>': [8, 50.6, 5.4], fingers: [0.4, 0, 0], foot0: [0.05, 0, 0.1, 0] }], [2.3, { ...STAFF, chest: [0.1, -0.2, 0], head: [0.1, -0.5, 0], 'handL>': [9, 40, 14], fingers: [-0.2, 0, 0] }, 'out'], [2.6, { ...STAFF, chest: [0.1, -0.2, 0], head: [0.1, -0.3, 0], 'handL>': [9, 42, 14] }, 'io'], [2.9, { ...STAFF, chest: [0.1, -0.2, 0], head: [0.1, -0.64, 0], 'handL>': [9, 40, 14] }, 'io'], [3.7, null, 'io']]],
  ['clears', [[0.3, null], [0.9, { ...STAFF, 'handL>': [3, 42, 11], fingers: [0.9, 0, 0], head: [0.3, 0, 0] }, 'io'], ...[1.1, 1.4].flatMap((t) => [[t, { ...STAFF, 'handL>': [3, 42, 12], fingers: [0.9, 0, 0], chest: [0.16, 0, 0], head: [0.5, 0, 0], jaw: [0.3, 0, 0], glow: 0.6, 'pipes+': [0, 1.2, 0] }, 'snap'], [t + 0.16, { ...STAFF, 'handL>': [3, 42, 11], fingers: [0.9, 0, 0], head: [0.3, 0, 0] }, 'out']]), [2.1, { ...STAFF, 'handL>': [13, 38, 9], chest: [-0.1, 0, 0], head: [-0.24, 0, 0] }, 'io'], [3, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.8, joints, pieces, paint, bounds: [-22, 22, -1, 74, -18, 18],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.4, toe: 5.4, heel: 2.6 }],
  chains: [
    { joints: ['alb1', 'alb2'], sway: 0.05, trail: -0.16, lift: 0.03, weight: 0.7, stiff: 40 }, { joints: ['stole'], sway: 0.05, weight: 0.9, stiff: 40 }, { joints: ['copeL'], sway: 0.05, trail: -0.2, lift: 0.05, weight: 0.8, stiff: 36 }, { joints: ['copeR'], sway: 0.05, trail: -0.2, lift: 0.05, weight: 0.8, stiff: 36 },
    { joints: ['sleeveL'], axis: 'z', sway: 0.06, weight: 0.3 }, { joints: ['sleeveR'], axis: 'z', sway: 0.06, weight: 0.3 }, { joints: ['bankL'], axis: 'z', sway: 0.02, stiff: 90, damp: 6, jolt: 0.4 }, { joints: ['bankR'], axis: 'z', sway: 0.02, stiff: 90, damp: 6, jolt: 0.4 },
  ],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 3, pole: [1, -0.8, -0.6] }],
  neck: [['chest', 0.2], ['neck', 0.3], ['head', 0.4]],
  gait: { sway: 0.8, bob: 0.8, lean: 0.5, pace: 0.9 },
  stand: { ...STAFF, 'handL>': [9, 31, 9], fingers: [0.2, 0, 0], chest: [0.06, 0, 0], head: [0.1, 0, 0] },
  hunt: { 'handR>': [-12, 32, 8], 'handR@': [-0.2, 1, 0.5], 'handL>': [14, 36, 9], fingers: [-0.3, 0, 0], chest: [0.1, 0, 0], jaw: [0.14, 0, 0], glow: 0.2 },
  moves, habits,
  tick(m) { clears(m, 0.05, [['alb2', [0, -10, 8], 0], ['alb2', [0, -10, -8], 0], ['alb2', [8, -10, 0], 0], ['alb2', [-8, -10, 0], 0], ['stole', [3, -17, 3], 16], ['copeL', [5, -34, -8], 30], ['copeL', [7, -32, -3], 30], ['copeR', [-5, -34, -8], 30], ['copeR', [-7, -32, -3], 30], ['sleeveL', [0, -9, -4], 0], ['sleeveR', [0, -9, -4], 0], ['fingers', [0, -8, 0], 0]]); },
  light: { dead: 0.9 },
  dies: {
    gone: 3.2, falls: 0.9,
    rows: [
      [0, null], [0.3, { chest: [-0.3, 0, 0], head: [-0.6, 0, 0], jaw: [0.9, 0, 0], 'handL>': [16, 48, 2], fingers: [-0.6, 0, 0], 'handR>': [-15, 34, 4], 'handR@': [-0.2, 1, 0], 'ribs*': [0, 0.9, 0], 'bank*': [0, 0, -0.3], glow: 1.6, shake: 0.03 }, 'out'],
      [0.9, { up: -0.1, chest: [-0.24, 0.1, 0], head: [-0.5, 0.2, 0], jaw: [0.9, 0, 0], 'handL>': [16, 46, 2], fingers: [-0.2, 0, 0], 'handR>': [-15, 34, 4], 'handR@': [-0.24, 1, 0], 'ribs*': [0, 1, 0], bankL: [0, 0, -0.5], bankR: [0, 0, 0.3], glow: 1.2, shake: 0.06 }],
      // And off: the cut, with a closed hand.
      [1.04, { up: -0.1, chest: [0.1, 0, 0], head: [0.3, 0, 0], jaw: [-0.02, 0, 0], 'handL>': [9, 44, 9], fingers: [1.4, 0, 0], 'handR>': [-14, 32, 5], 'handR@': [-0.2, 1, 0.1], glow: -0.6 }, 'snap'], [1.3, { up: -0.1, chest: [0.1, 0, 0], head: [0.34, 0, 0], jaw: [-0.02, 0, 0], 'handL>': [9, 43, 9], fingers: [1.4, 0, 0], 'handR>': [-14, 32, 5], 'handR@': [-0.2, 1, 0.1], glow: -0.8 }],
      [1.8, { up: -0.92, pitch: 0.3, chest: [0.5, 0, 0], neck: [0.5, 0, 0], head: [0.5, 0, 0.2], jaw: [0.3, 0, 0], 'handL>': [12, 20, 12], 'handR>': [-16, 25, 9], 'handR@': [-0.9, 0.2, 0.6], 'pipes+': [0, -6, 0], pipes: [0.3, 0, 0], 'bank*': [0.1, 0, -0.9], 'cope*': [0.2, 0, 0], 'feet*': [0.14, 0, -0.5, 0.6], free: 1, glow: -0.9 }, 'in'],
      [2.3, { up: -1, pitch: 0.66, chest: [0.7, 0, 0.1], neck: [0.5, 0, 0], head: [0.5, 0.2, 0.3], jaw: [0.5, 0, 0], 'handL>': [14, 20, 15], 'handR>': [-17, 26, 12], 'handR@': [-1, 0.1, 0.5], 'pipes+': [0, -9, 0], pipes: [0.4, 0, 0.1], 'bank*': [0.2, 0, -1.3], 'feet*': [0.14, 0, -0.6, 0.7], free: 1, glow: -1 }, 'in'],
      [3.2, { up: -1, pitch: 0.68, chest: [0.7, 0, 0.1], neck: [0.5, 0, 0], head: [0.5, 0.2, 0.3], jaw: [0.5, 0, 0], 'handL>': [14, 20, 15], 'handR>': [-17, 26, 12], 'handR@': [-1, 0.1, 0.5], 'pipes+': [0, -9, 0], pipes: [0.4, 0, 0.1], 'bank*': [0.2, 0, -1.34], 'feet*': [0.14, 0, -0.6, 0.7], free: 1, glow: -1 }],
    ],
    balls: [['hips', 0, 0, 0, 3.6], ['chest', 0, 4, 0, 4.4], ['head', 0, 3, 2, 3.8], ['handL', 0, 0, 0, 1.4], ['handR', 0, 0, 0, 1.4], ['crozier', 0, 6, 28, 5], ['crozier', 0, 0, -20, 1.2], ['footL', 0, 0, 2, 1.6], ['footR', 0, 0, 2, 1.6]],
    then(m, u, { fl }) {
      const g = m.game;
      if (!fl.sings) { fl.sings = true; for (const [hz, v] of [[147, 0.14], [220, 0.1], [294, 0.1], [370, 0.07]]) tone(g, hz, 1, 'triangle', v, 0); }
      if (u > 1.74 && !fl.down) { fl.down = true; boom(g, BONEY, m.x, m.y, m.z, 4.4, { k: 1 }); scatter(g, m.x, m.y + 1.4, m.z, BONEY.chips, 20, 5, 0.18, 1.1, 10, 4); for (let n = 0; n < 6; n++) later(g, n * 0.09, () => tone(g, 700 - n * 70, 0.2, 'triangle', 0.08, -60)); }
    },
  },
  strikers: [['crozier', 'blade']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const CHORD = [147, 175, 220, 262, 294, 349, 440];
export default puppetBoss('bonecantor', SPEC, {
  look: L, rageText: 'Louder! They cannot hear you in the sea!', height: 2.9, flare: [0.2, 0.6, 0.5],
  tones: { lownote: [73, 1.1, 'sawtooth'], highnote: [440, 1, 'triangle'], chordofribs: [147, 1, 'triangle'], pipefall: [98, 1.2, 'sawtooth'], crozier: [196, 0.6, 'triangle'] },
  live(m, i) {
    const p = m.model.parts;
    rise(m, L, p.pipes.localToWorld(V.set(0, 1.7, -0.16)).clone(), { rate: 5, r: 0.8, up: 0.9, size: 0.07 });
    if (i.wind === 'lownote' || i.wind === 'highnote') gather(m, L, i.head(), { rate: 34, r: 3 });
    if (i.wind === 'chordofribs') gather(m, L, p.chest.localToWorld(V.set(0, 0.32, 0.1)).clone(), { rate: 44, r: 3.4 });
    if (i.wind === 'pipefall' && i.at > -0.56 && i.at < -0.2) rise(m, BONEY, p.pipes.localToWorld(V.set(0, 1.8, -0.16)).clone(), { rate: 60, r: 1.4, up: 8, size: 0.16, key: 'pipes' });
    if (i.wind === 'crozier') gather(m, L, crookOf(m), { rate: 24, r: 1.8 });
  },
  strikes: {
    lownote(m, { g, s, x, y, z, sfx, shake }) {
      ringOf(g, L, x, y, z, s.r0, s.r, { secs: 0.3, n: 12, k: 0.45 });
      for (let n = 0; n < 4; n++) later(g, n * 0.13, () => { g.vfx.ring(x, y + 0.24 + n * 0.3, z, { color: n % 2 ? L.hi : L.hue, r0: 1.4, r1: s.r, life: 0.55, thick: 0.16 }); if (n) ringOf(g, BONEY, x, y, z, s.r0, s.r, { secs: 0.24, n: 5, k: 0.25, heave: false }); });
      for (const hz of [49, 73, 98]) sfx(hz, 1.4, 'sawtooth', 0.11, -4);
      shake(0.8);
    },
    highnote(m, { g, s, x, y, z, yaw, head, sfx, shake }) {
      const h = head();
      const e = { x: x + sin(yaw) * s.l, y: y + 0.4, z: z + cos(yaw) * s.l };
      beam(g, L, h, e, s.w * 0.42, 0.5);
      lane(g, L, x, y, z, yaw, 1.4, s.l, s.w, { secs: 0.2, k: 0.6 });
      for (let n = 1; n < 8; n++) later(g, n * 0.03, () => { const k = n / 8; g.vfx.ring(h.x + (e.x - h.x) * k, h.y + (e.y - h.y) * k, h.z + (e.z - h.z) * k, { color: L.hi, r0: 0.3, r1: s.w * 0.6, life: 0.3, thick: 0.2 }); });
      for (const hz of [880, 1320]) sfx(hz, 0.9, 'triangle', 0.1, 30);
      shake(0.45);
    },
    chordofribs(m, { g, s, x, y, z, lines, sfx, shake }) {
      const c = m.model.parts.chest.localToWorld(V.set(0, 0.32, 0.1)).clone();
      lines.forEach((a, n) => later(g, 0.035 * n, () => {
        beam(g, L, c, { x: x + sin(a) * s.l, y: y + 0.3, z: z + cos(a) * s.l }, 0.55, 0.3);
        lane(g, n % 2 ? L : BONEY, x, y, z, a, 1.5, s.l, s.w, { secs: 0.2, k: 0.5, tear: n % 2 === 0, streak: false });
        sfx(CHORD[n % 7], 1.1, 'triangle', 0.1, 0);
      }));
      shake(0.5);
    },
    pipefall(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('pipefall', x, z, yaw).forEach((q, n) => later(g, 0.02 * n, () => {
        boom(g, BONEY, q.x, y, q.z, s.r, { k: 0.8, light: 1 });
        g.vfx.ring(q.x, y + 0.5, q.z, { color: L.hue, r0: 0.4, r1: s.r, life: 0.4, thick: 0.18 });
        sfx(CHORD[(n * 3) % 7] / 2, 0.7, 'triangle', 0.1, -6);
      }));
      thud(g, 44, 150, 0.26);
      shake(0.7);
    },
    crozier(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, BONEY, q.x, q.y, q.z, q.r, { k: 0.9 });
      boom(g, L, q.x, q.y, q.z, q.r * 0.7, { k: 0.6, crack: false });
      edge(g, L, q.x - sin(yaw) * 2, q.y + 1.2, q.z - cos(yaw) * 2, yaw, 3.4, { sweep: 1.4, thick: 0.9 });
      chime(g, 587, 0.12, 2);
      thud(g, 52, 190, 0.26);
      scatter(g, q.x, q.y + 0.4, q.z, CORALY.chips, 10, 5, 0.14, 0.8, 10, 4);
      shake(0.6);
    },
  },
});
