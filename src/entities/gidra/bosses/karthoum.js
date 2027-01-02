import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, links, loft, pair, path, web } from '../../giantForm.js';
import { beam, boom, chime, drip, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { geyser, wave } from '../../impactFx.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, BONE, BRONZE, CORAL, GOLD, GUM, KELP, PATINA, RUST, SEA_L, VIOLET_L, clamp01, glowing, lit, metal, only, over, plain, toneAt, vnoise } from '../paint.js';
import { TAU, puppetBoss, ramp } from '../puppet.js';
import { barnacled, barnacles, bored, clears, coral, coralled, pointed, rib, slimed, strand, thing } from '../reef.js';

/**
 * Karthoum, the Dream of the Fourth Head. The fourth head of Gidra has slept longer than the rest, and dreamt that it drowned; that it was five; and that they built
 * a church on it. All three are so for as long as it sleeps. Its heads do not agree about anything, and each breathes what it drowned in. When they agree, run.
 */
const KIT = GRAND_KITS.karthoum.kit;
const { abs, cos, floor, hypot, max, min, PI, sin } = Math;
const [L, SEA, INK, CORALY, HYMN, BONEY] = ['coldlight', 'tide', 'ink', 'coral', 'hymn', 'bone'].map((n) => GIDRA_LOOKS[n]);
const SKIN = [0x080a0c, 0x10161a, 0x1b2629, 0x2a3a3a, 0x42544e, 0x6a7a6a];
const STONE = [0x14130f, 0x29261e, 0x443f32, 0x625c4a, 0x867e68, 0xaea58c];
const [ROSE_L, GOLD_L] = [[0x6a1626, 0xb83048, 0xf0686a, 0xffb0a0, 0xffe8dc], [0x6a4410, 0xb87a1c, 0xf0b840, 0xffe08c, 0xfff8dc]];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
/**
 * Its heads: the middle one, and then to the left of it and the right. `s` its side, `way` which way round the hall it breathes when they all do (fifths of a turn),
 * `q` its size, `at` where its neck goes, from the shoulders to the back of the skull, and `look` what it breathes.
 */
const HEADS = [
  { n: 'C', s: 1, way: 0, q: 1.12, look: L, hz: 196, at: [[0, 30, 13], [0, 38, 18.6], [0, 46.6, 20.4], [0, 54.6, 19], [0, 60.4, 20.4]] },
  { n: 'IL', s: 1, way: 2, q: 0.96, look: INK, hz: 147, at: [[4.8, 29, 12], [8.6, 36, 16.6], [13, 43.4, 18], [15.8, 50.4, 16.8], [17.2, 56, 18.4]] },
  { n: 'IR', s: -1, way: 3, q: 0.98, look: CORALY, hz: 165, at: [[-4.8, 29, 12], [-8.8, 35.6, 17], [-13, 41, 20], [-16, 46.4, 20.6], [-17.4, 50, 22.8]] },
  { n: 'OL', s: 1, way: 1, q: 0.9, look: SEA, hz: 220, at: [[8.6, 26.4, 9.6], [14.4, 31, 14.4], [21, 34.4, 17.4], [26.6, 38.4, 18], [30, 42, 20.4]] },
  { n: 'OR', s: -1, way: 4, q: 0.88, look: HYMN, hz: 294, at: [[-8.6, 26.4, 9.6], [-14.6, 32.4, 12.6], [-21, 38.6, 13.6], [-26, 45, 13], [-28.6, 50.4, 14.6]] },
];
const joints = {
  body: [null, [0, 24, 0]],
  heart: ['body', [0, 20, 4]],
  spire: ['body', [0, 32, -6]],
  rump: ['body', [0, 25, -12]],
  'weed*': ['body', [10.6, 21, 2]],
  ...Object.fromEntries(HEADS.flatMap(({ n, at, q }) => [
    ...[1, 2, 3, 4].map((i) => [`${n}${i}`, [i === 1 ? 'body' : `${n}${i - 1}`, at[i - 1]]]),
    [`${n}H`, [`${n}4`, at[4]]], [`${n}J`, [`${n}H`, [at[4][0], at[4][1] - 1.4 * q, at[4][2] + 1.6 * q]]],
  ])),
  'arm*': ['body', [9.6, 25, 7]], 'fore*': ['arm*', [11.4, 13.6, 4.6]], 'paw*': ['fore*', [11.4, 3, 7]],
  'thigh*': ['rump', [7.6, 24, -13]], 'shank*': ['thigh*', [9.4, 14.4, -9]], 'hock*': ['shank*', [9.4, 3, -14.6]],
  ...Object.fromEntries([[24, -18], [20.6, -25.6], [16.4, -33], [12.6, -40.6], [9.8, -48.4], [8.6, -56]].map(([y, z], i) => [`tail${i + 1}`, [i ? `tail${i}` : 'rump', [0, y, z]]])),
};
/** One of the bones of its necks and tail, at `p`, the next one being towards `d`. */
const vert = (p, d, q, spine = 4) => {
  const l = hypot(...d);
  const u = d.map((c) => c / l);
  const back = [0, u[2] > 0 ? u[2] : -u[2], u[2] > 0 ? -abs(u[1]) - 0.4 : -0.5];
  return [
    path('bone', [p.map((c, i) => c - u[i] * 1.5 * q), p.map((c, i) => c + u[i] * 1.5 * q)], 2.5 * q, 2.3 * q, { hard: true }),
    shard('bone', p.map((c, i) => c + back[i] * 1.6 * q), back, spine * q, 1 * q, { n: 4, back: 0.8, tip: 0.6 }),
    ...[-1, 1].map((s) => path('bone', [[p[0] + s * 1.4 * q, p[1], p[2]], [p[0] + s * 4 * q, p[1] + 0.2, p[2] - 0.9 * q]], 0.95 * q, 0.55 * q, { hard: true })),
  ];
};
const mix = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);
/** What is left of its hide, over whatever `d` is, where the noise of `seed` says. */
const hide = (d, seed, much, where = () => -9, big = 4.4) => ({ tag: 'skin', hard: true, d: (x, y, z) => max(d(x, y, z), (much - vnoise(x / big, y / big, z / big, seed)) * 6, where(x, y, z)) });
const neckPiece = (h, i) => {
  const [a, b] = [h.at[i], h.at[i + 1]];
  const d = b.map((c, j) => c - a[j]);
  const q = h.q * (1.18 - 0.1 * i);
  const tube = path('skin', [a, b], 3.5 * q, 3.3 * q);
  return { K: 1.18, shapes: [
    path(`light${h.n}`, [a, b], 1.8 * q, 1.8 * q, { hard: true }), ...vert(mix(a, b, 0.22), d, q), ...vert(mix(a, b, 0.72), d, q * 0.96),
    hide(tube.d, 5 + i * 3 + h.at[0][0], 0.6),
    // Sores of coral, and weed where it has had its neck through something.
    ...(i === 1 && h.n !== 'OR' ? coral('reef', mix(a, b, 0.4).map((c, j) => c + [h.s * 2, 1, -1][j]), [h.s * 0.7, 0.7, -0.6], 5.4, 1, { n: 3, seed: h.at[0][0] + 7 }) : []),
    ...(i === 2 ? [strand('kelp', [b[0] + 2.4, b[1] - 1, b[2]], [b[0] + 3, b[1] - 12, b[2] + 1], 1.1, { face: [1, 0, 0], seed: h.q * 9, wave: 0.7 }), strand('kelp', [b[0] - 2.2, b[1] - 2, b[2] + 1], [b[0] - 3, b[1] - 10, b[2] + 1.6], 1, { face: [1, 0, 0], seed: h.q * 7, wave: 0.7 })] : []),
  ] };
};
/** A skull, and the jaw to it: `long` how far out it goes, `wear` what it has on. */
const skull = ({ n, q, at }, { long = 1, horns = true, wear = () => [] } = {}) => {
  const [X, Y, Z] = at[4];
  const o = (x, y, z) => [X + x * q, Y + y * q, Z + z * q];
  const zs = (z) => Z + z * q * (z > 4 ? 1 + (long - 1) * ((z - 4) / 10) : 1);
  const p = (x, y, z) => [X + x * q, Y + y * q, zs(z)];
  const tooth = (x, y, z, dy, l) => shard('tooth', p(x, y, z), [x * 0.05, dy, 0.1], l * q, 0.62 * q, { n: 4, back: 0.7, tip: 0.8 });
  return [
    { K: 1.48, shapes: [
      loft('skull', 'z', [[zs(-2.6), X, Y + 1.4 * q, 2.4 * q, 2 * q, 2.2 * q], [zs(1), X, Y + 1.8 * q, 4 * q, 3 * q, 2.8 * q], [zs(4.4), X, Y + 1.7 * q, 4.1 * q, 2.8 * q, 2 * q], [zs(8), X, Y + 1 * q, 2.9 * q, 2.2 * q, 1.5 * q], [zs(12.6), X, Y + 0.5 * q, 2.3 * q, 1.7 * q, 1.1 * q], [zs(14.6), X, Y + 0.1 * q, 1.6 * q, 1.2 * q, 0.9 * q]]),
      ...[-1, 1].flatMap((s) => [
        ell('pit', o(s * 3.5, 2, 5.2), [1.2 * q, 1.7 * q, 1.9 * q], { hard: true }), ell(`eye${n}`, o(s * 3.9, 2, 5.5), [1.2 * q, 1.3 * q, 1.4 * q], { hard: true }),
        path('bone', [o(s * 2.2, 4.4, 1), o(s * 4.3, 4.2, 4.6), o(s * 3, 2.8, 8.4)], 1.05 * q, 0.7 * q, { hard: true }), path('bone', [o(s * 3.8, -0.4, 1), o(s * 4.6, -0.4, 4.6), o(s * 2.8, 0.2, 9)], 0.95 * q, 0.6 * q, { hard: true }),
        ell('pit', p(s * 1.1, 1.8, 13), [0.6 * q, 0.6 * q, 1 * q], { hard: true }), ...(horns ? [path('horn', [o(s * 2.6, 3.8, 0), o(s * 4.8, 7, -4), o(s * 4.4, 11, -7.4)], 1.35 * q, 0.4 * q, { hard: true }), path('horn', [o(s * 3.8, 1.4, -1), o(s * 6, 2.2, -4), o(s * 6.6, 4.6, -6.4)], 0.9 * q, 0.35 * q, { hard: true })] : []),
        ...[[2.6, 5.4, 2.2], [2.5, 7.6, 3.6], [2.2, 9.8, 2.4], [2, 12, 4.2], [1.2, 14, 2.8]].map(([x, z, l]) => tooth(s * x, -0.4, z, -1, l)),
      ]),
      shard('bone', p(0, 2.6, 10), [0, 1, 0.1], 3 * q, 1 * q, { n: 4, back: 1, tip: 0.6 }), ...wear({ o, p, q }),
    ] },
    { K: 1.4, shapes: [
      ...[-1, 1].flatMap((s) => [path('bone', [o(s * 3.6, -1, 1.4), o(s * 3.6, -3, 4), p(s * 2.4, -3, 9), p(s * 0.8, -2.8, 14)], 1.3 * q, 0.85 * q, { hard: true }), ...[[2.5, 8, 2.2], [2, 10.4, 3.2], [1.3, 13, 2.6]].map(([x, z, l]) => tooth(s * x, -2.6, z, 1, l))]),
      ell(`light${n}`, o(0, -1.8, 3.4), [2.2 * q, 1.2 * q, 3 * q], { hard: true }), path('tongue', [o(0, -2.4, 4), p(0, -1.8, 8), p(0.5, -2.2, 12)], 0.95 * q, 0.4 * q, { hard: true }),
      strand('kelp', p(1.6, -3.4, 9), p(2, -8.6, 8.6), 0.8 * q, { face: [1, 0, 0], seed: q * 11 }), strand('kelp', p(-1.4, -3.4, 11), p(-1.8, -7.6, 10.4), 0.7 * q, { face: [1, 0, 0], seed: q * 5 }),
    ] },
  ];
};
const WEARS = {
  // The crown, which grew.
  C: { wear: ({ o, q }) => [hoop('gold', o(0, 4, 1.4), 3.9 * q, 0.75 * q, 'y', { h: 1.5 * q }), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * TAU; return shard('gold', o(sin(a) * 3.9, 4.8, 1.4 + cos(a) * 3.9), [sin(a) * 0.3, 1, cos(a) * 0.3], (i ? 3.2 : 5.4) * q, 0.9 * q, { n: 4, back: 0.8, tip: 0.6 }); }), ell('lightC', o(0, 4.4, 5.3), [0.9 * q, 1.1 * q, 0.7 * q], { hard: true }), ...coral('reef', o(2, 5, -0.6), [0.5, 1, -0.5], 9 * q, 1.2 * q, { n: 5, seed: 3 }), ...coral('reef', o(-2, 5, -0.6), [-0.5, 1, -0.5], 10 * q, 1.2 * q, { n: 5, seed: 8 })] },
  // Hair, or what it has for it, and it will not put it out of its eyes.
  IL: { wear: ({ o }) => [[-3.6, 2], [-2.4, -1], [0, -2.6], [2.4, -1], [3.8, 1.6], [4, 4.4], [1.4, 5.8], [-1.4, -2.2]].map(([x, z], i) => strand('mane', o(x * 0.7, 4.6, z), o(x * 1.34, -9 - (i * 3) % 6, z * 1.3 + (i === 6 ? 2 : -1)), 1.7, { face: abs(x) > 2 ? [1, 0, 0] : [0, 0, 1], seed: i, wave: 0.8 })) },
  // It has been run into. That is some of a ship, and the ship had the worst of it.
  IR: { wear: ({ o, p, q }) => [path('wood', [o(3.4, 9.6, -5), o(-0.4, 1.4, 4.6), o(-3.8, -5, 11)], 1.1 * q, 0.8 * q, { hard: true, flat: 0.7 }), hoop('iron', o(1.4, 5.3, -0.3), 1.3 * q, 0.5 * q, 'y'), ...barnacles('barn', [[o(1.8, 4.2, 5), [0.3, 1, 0.2], 1.6 * q], [o(0.2, 3.4, 8), [0, 1, 0.3], 1.3 * q], [o(-3, 3, 7), [-0.7, 0.7, 0.2], 1.3 * q], [p(1.8, 1.2, 11), [0.7, 0.8, 0], 1 * q], [o(2.6, 4.6, 1.6), [0.5, 0.9, 0], 1.3 * q]]), ...coral('tube', o(-2, 4, 1), [-0.4, 1, -0.3], 6 * q, 1.1 * q, { n: 4, seed: 5, wide: 0.3 })] },
  // Vain of its frill.
  OL: { horns: false, wear: ({ o }) => [-1, 1].flatMap((s) => { const tips = [[3, 11, -4], [7, 9.4, -5], [9.4, 5, -5.6], [9.6, 0.4, -5], [7, -3.6, -4]].map(([x, y, z]) => o(s * x, y, z)); const root = o(s * 3, 1.6, -0.6); return [...tips.map((t) => path('ray', [root, t], 0.7, 0.4, { hard: true })), ...tips.slice(1).map((t, i) => web('frill', root, tips[i], root, t, 0.45, { dip: 0.24 }))]; }).concat([[0, 4.6, 3], [0, 4.4, 0]].map(([x, y, z]) => shard('ray', o(x, y, z), [0, 1, -0.8], 6, 0.9, { n: 4, back: 1, tip: 0.5 }))) },
  // The organ went down with the rest. This one got the trumpets.
  OR: { long: 1.34, horns: false, wear: ({ o, q }) => [[-2.3, 3.8, 9.4, 1], [0, 4.6, 12.6, 1.15], [2.3, 3.8, 8.6, 0.95]].flatMap(([x, y, l, r]) => { const end = o(x * 1.5, y + l * 0.72, -l * 0.66); return [path('brass', [o(x, y - 1, 1), end], 0.9 * r * q, 1.1 * r * q, { hard: true }), path('brass', [end, o(x * 1.66, y + l * 0.86, -l * 0.8)], 1.1 * r * q, 2.1 * r * q, { hard: true }), ell('pit', o(x * 1.69, y + l * 0.885, -l * 0.826), [1.5 * r * q, 1.1 * r * q, 1.3 * r * q], { hard: true })]; }).concat([hoop('brass', o(0, 2, -0.6), 4.2 * q, 0.6 * q, 'z')]) },
};
const shell = (x, y, z) => abs(hypot(x / 12.2, (y - 20.6) / 11.6, (z + 1) / 17) - 1) * 11.6 - 0.75;
const pieces = {
  body: { K: 1.1, bounds: [-20, 20, 4, 44, -20, 22], shapes: [
    path('bone', [[0, 29.4, 13], [0, 31, 4], [0, 30.6, -6], [0, 28, -15]], 2.9, 2.5, { hard: true }), ...[11, 7, 3, -1, -5, -9].map((z, i) => shard('bone', [0, 32 - abs(z - 3) * 0.1, z], [(i % 2 ? 0.1 : -0.1), 1, -0.5], 6.4 - abs(z - 4) * 0.2, 1.5, { n: 4, back: 1.6, tip: 0.6 })),
    // The nave.
    ...[10.6, 6.6, 2.6, -1.4, -5.4, -9.4].map((z, i) => { const r = [7.6, 9, 9.8, 9.8, 9, 7.4][i]; return pair(rib('rib', [1.8, 30, z], [1.6, 10.6 + [2, 0.4, 0, 0.6, 2, 4.6][i], z + 2.6], r, 1.9, { r1: 0.68, drop: 0.3 })); }),
    path('bone', [[0, 12.6, 14], [0, 10, 8], [0, 9.8, 0], [0, 13, -7]], 2.1, 1.5, { hard: true }), ...[11, 6, 1, -4].map((z) => shard('bone', [0, 9.6, z], [0, -1, 0.3], 3.6, 1.2, { n: 4, back: 1, tip: 0.6 })),
    // Shoulders, for five.
    ...[-1, 1].flatMap((s) => [loft('bone', 'y', [[23, s * 9.4, 7, 2, 3.4, 3.4], [28, s * 8.6, 5, 2.2, 5, 5.4], [33, s * 5.4, 2.4, 1.6, 4, 4.4]]), path('bone', [[s * 2, 29.4, 12], [s * 7, 28.6, 12.4], [s * 10.4, 25, 8.6]], 2.3, 2, { hard: true }), ell('bone', [s * 9.8, 25, 7], [3.1, 3.1, 3.1])]),
    hide(shell, 31, 0.56, (x, y, z) => max(25 - y, z - 11.5)), hide(shell, 12, 0.76, (x, y, z) => max(y - 26, 11 - y, z - 11)),
    ...coral('reef', [8.6, 32, 3], [0.7, 1, -0.2], 13, 1.9, { n: 6, seed: 2 }), ...coral('reef', [-9, 31, 1], [-0.7, 0.9, -0.5], 11, 1.7, { n: 5, seed: 6 }), ...coral('tube', [-7.6, 33, 5], [-0.6, 1, 0.3], 6.6, 1.5, { n: 5, seed: 4, wide: 0.3 }), ...coral('tube', [9.4, 27, -5], [1, 0.6, -0.3], 6, 1.4, { n: 4, seed: 9, wide: 0.3 }),
    ...barnacles('barn', [[[10.8, 27.6, 7.4], [0.8, 0.6, 0.3], 2], [[11.8, 24.6, 9], [0.9, 0, 0.4], 1.5], [[-11, 27.4, 6], [-0.8, 0.6, 0.2], 1.9], [[-11.4, 23.6, 9], [-0.8, 0, 0.5], 1.6], [[-5, 33.4, -2], [-0.3, 1, 0], 1.6]]),
  ] },
  heart: { K: 1.2, shapes: [ell('heart', [0, 20, 4], [5, 5.6, 6.2]), ell('heart', [1.6, 23, -5], [4.2, 4.4, 5.4]), ell('heart', [-1, 16.6, -1], [3.6, 3.4, 5])] },
  // They did build it.
  spire: { K: 1.35, bounds: [-9, 9, 28, 64, -16, 4], shapes: [
    { tag: 'stone', hard: true, d: (x, y, z) => max(abs(x) - 4.2, abs(z + 6) - 4.2, y - 44, 29 - y) }, ...[36.4, 43.6].map((y) => ({ tag: 'stone', hard: true, d: (x, q, z) => max(abs(x) - 4.9, abs(z + 6) - 4.9, abs(q - y) - 0.7) })), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => path('stone', [[i * 4.4, 29, -6 + j * 4.4], [i * 4.4, 46, -6 + j * 4.4], [i * 4.4, 49.4, -6 + j * 4.4]], 1.1, 0.5, { hard: true }))),
    { tag: 'slate', hard: true, d: (x, y, z) => max((max(abs(x), abs(z + 6)) + 0.27 * (y - 44) - 4) * 0.94, 44 - y, y - 57.6 + 1.4 * sin(x * 2 + z), 2.6 - hypot(x - 3, y - 50, z + 3.6)) },
    ...[[0, -1.6, 1], [0, -10.4, 1], [4.4, -6, 0], [-4.4, -6, 0]].flatMap(([x, z, flat]) => [{ tag: 'window', hard: true, d: (a, b, c) => { const u = flat ? a : c + 6; const w = flat ? c - z : a - x; return max(abs(w) - 0.6, abs(u) - 1.3 * min(1, max(0.02, (43 - b) / 2.4)), 37.8 - b, b - 43); } }]),
    path('iron', [[0, 56, -6], [0.5, 61.6, -6.4]], 0.5, 0.4, { hard: true }), hoop('gold', [0.5, 62, -6.4], 1.4, 0.5, 'x'),
    ...coral('reef', [4.4, 36, -3], [1, 0.8, 0.5], 6, 1.1, { n: 4, seed: 7 }), ...barnacles('barn', [[[-4.6, 40, -4], [-1, 0.2, 0.2], 1.4], [[-3, 45, -1.8], [-0.3, 0.6, 0.8], 1.2], [[2, 31, -1.4], [0.2, 0.2, 1], 1.5]]), strand('kelp', [-4.9, 43.6, -8], [-7, 31, -9], 1.3, { face: [-1, 0, 0], seed: 2 }), strand('kelp', [2, 43, -11], [3, 31, -12.6], 1.3, { face: [0, 0, -1], seed: 6 }),
  ] },
  rump: { K: 1.25, shapes: [path('bone', [[0, 28, -11], [0, 26.6, -15], [0, 24, -19]], 2.9, 2.6, { hard: true }), ...[-1, 1].flatMap((s) => [loft('bone', 'y', [[21, s * 6.4, -13, 2, 3, 3], [26, s * 5, -13, 2.2, 5, 4.4], [30, s * 2.4, -12, 1.4, 3, 3]]), ell('bone', [s * 7.6, 24, -13], [3, 3, 3])]), ...[-12.6, -16.4].map((z) => shard('bone', [0, 29 - (-12 - z) * 0.5, z], [0, 1, -0.6], 5.4, 1.4, { n: 4, back: 1.4, tip: 0.6 })), hide((x, y, z) => hypot(x / 8.6, (y - 24.6) / 5.4, (z + 13) / 6) * 5.4 - 5.4, 9, 0.5)] },
  'weed*': { K: 1.2, shapes: [[10.8, 21.6, 6.6, 12], [11.4, 21, 1, 9.6], [11, 21.4, -4, 11.4]].map(([x, y, z, l], i) => strand('kelp', [x, y, z], [x + 1, y - l, z - 1], 1.5, { face: [1, 0, 0], seed: i * 3 + 1, wave: 0.9 })) },
  ...Object.fromEntries(HEADS.flatMap((h) => { const [a, b] = skull(h, WEARS[h.n]); return [...[0, 1, 2, 3].map((i) => [`${h.n}${i + 1}`, neckPiece(h, i)]), [`${h.n}H`, a], [`${h.n}J`, b]]; })),
  'arm*': { K: 1.2, shapes: [path('bone', [[9.8, 25, 7], [11, 19, 5.4], [11.4, 13.6, 4.6]], 2.7, 2.1, { hard: true }), ell('bone', [11.4, 13.8, 4.6], [2.9, 2.6, 2.8]), hide(path('skin', [[9.8, 26, 7], [11.2, 15, 5]], 4.4, 3.2).d, 3, 0.58), shard('bone', [11.6, 13.4, 2.6], [0.2, 0.4, -1], 4.6, 1.3, { n: 4, back: 1, tip: 0.6 })] },
  'fore*': { K: 1.25, shapes: [path('bone', [[10.4, 13.4, 4.8], [10.6, 8, 5.6], [10.6, 3, 7]], 1.5, 1.4, { hard: true }), path('bone', [[12.6, 13, 4.6], [12.6, 8, 5], [12.2, 3.4, 6.6]], 1.4, 1.2, { hard: true }), hide(path('skin', [[11.4, 13.4, 4.7], [11.4, 4, 6.8]], 3.3, 2.6).d, 7, 0.62), hoop('iron', [11.4, 6.4, 6], 3.2, 0.9, 'y', { h: 1.3 })] },
  'paw*': { K: 1.25, shapes: [ell('bone', [11.4, 2.7, 7.6], [3.4, 2.4, 3.4]), ...[-0.5, 0, 0.5].flatMap((a) => [path('bone', [[11.4 + sin(a) * 2.4, 2.8, 9], [11.4 + sin(a) * 6, 2.6, 7 + cos(a) * 6.4], [11.4 + sin(a) * 7.6, 1.2, 7 + cos(a) * 8]], 1.5, 1.2, { hard: true }), shard('claw', [11.4 + sin(a) * 7.8, 1.4, 7 + cos(a) * 8.2], [sin(a), -0.24, cos(a)], 3.6, 1.1, { n: 4, back: 1 })])] },
  'thigh*': { K: 1.2, shapes: [path('bone', [[7.8, 24, -13], [9.2, 19, -10.4], [9.4, 14.4, -9]], 2.9, 2.2, { hard: true }), ell('bone', [9.4, 14.4, -9], [2.8, 2.6, 2.8]), hide(path('skin', [[7.8, 25, -13], [9.4, 15, -9.4]], 5, 3.3).d, 13, 0.56)] },
  'shank*': { K: 1.25, shapes: [path('bone', [[8.5, 14, -9], [8.6, 8.4, -12.4], [8.8, 3.2, -14.6]], 1.5, 1.3, { hard: true }), path('bone', [[10.6, 14, -9], [10.6, 8.4, -12], [10.2, 3.4, -14.4]], 1.3, 1.2, { hard: true }), hide(path('skin', [[9.4, 14, -9.2], [9.4, 4, -14]], 3.4, 2.4).d, 17, 0.62), shard('bone', [9.4, 4, -15.6], [0, 0.4, -1], 4, 1.1, { n: 4, back: 1, tip: 0.6 })] },
  'hock*': { K: 1.25, shapes: [ell('bone', [9.4, 2.7, -14], [3.2, 2.4, 3.2]), ...[-0.5, 0, 0.5].flatMap((a) => [path('bone', [[9.4 + sin(a) * 2.4, 2.8, -12.6], [9.4 + sin(a) * 6.4, 1.3, -14 + cos(a) * 7]], 1.5, 1.2, { hard: true }), shard('claw', [9.4 + sin(a) * 6.8, 1.4, -14 + cos(a) * 7.4], [sin(a), -0.24, cos(a)], 3.4, 1.05, { n: 4, back: 1 })])] },
};
const TAIL = [[24, -18], [20.6, -25.6], [16.4, -33], [12.6, -40.6], [9.8, -48.4], [8.6, -56]].map(([y, z]) => [0, y, z]);
TAIL.forEach((a, i) => {
  const b = TAIL[i + 1] || [0, 8.4, -62];
  const q = 1.14 - 0.13 * i;
  const d = b.map((c, j) => c - a[j]);
  pieces[`tail${i + 1}`] = { K: 1.25, shapes: [
    path('lightC', [a, b], 1.7 * q, 1.5 * q, { hard: true }), ...vert(mix(a, b, 0.24), d, q, 5), ...vert(mix(a, b, 0.76), d, q * 0.95, 4.6),
    ...(i < 4 ? [hide(path('skin', [a, b], 3.5 * q, 3.2 * q).d, 21 + i * 2, 0.55)] : []), ...(i % 2 ? [strand('kelp', [2 * q, a[1] - 0.4, a[2] - 3], [3, max(3, a[1] - 9), a[2] - 4.4], 1.1, { face: [1, 0, 0], seed: i })] : coral('reef', [0, a[1] + 2, a[2] - 4], [0.3, 1, -0.3], 5, 1, { n: 3, seed: i + 2 })),
    // And it has been dragging that for some time.
    ...(i === 5 ? [...links('iron', [0, 8.4, -61], [0, 7.6, -66], 4, 1.1, 0.5), path('iron', [[0, 7.8, -65], [0, 6.6, -77]], 1.3, 1.1, { hard: true }), path('iron', [[0, 11.2, -67], [0, 3.6, -67.6]], 0.9, 0.9, { hard: true }), path('iron', [[-7.4, 6.8, -70], [-5, 6.6, -75.6], [0, 6.4, -78], [5, 6.6, -75.6], [7.4, 6.8, -70]], 1.2, 1.2, { hard: true }), ...[-1, 1].map((s) => shard('iron', [s * 7.4, 6.8, -71], [s * 0.1, 0, 1], 5, 2, { n: 4, back: 1, flat: 0.5, tip: 0.5 })), ...barnacles('barn', [[[1, 7.8, -71], [0.4, 1, 0], 1.4], [[-3.6, 7.6, -76], [-0.3, 1, -0.2], 1.2]])] : []),
  ] };
});
const old = slimed(KELP, bored(BONE[0], plain(BONE, -0.08, { mottle: 0.18 }), { much: 0.1 }), { much: 0.18, size: 2.8 });
const rusty = over((q) => vnoise(q.x / 1.6, q.y / 1.6, q.z / 1.6, 3) > 0.6, plain(RUST, 0.1), plain(RUST, -0.14));
const LIGHTS = { C: AQUA_L, IL: VIOLET_L, IR: ROSE_L, OL: SEA_L, OR: GOLD_L };
const paint = {
  bone: old, skull: old, rib: slimed(KELP, over((q) => abs(sin(q.y * 1.1)) < 0.12, plain(BONE, -0.3), plain(BONE, 0, { mottle: 0.16 })), { much: 0.14, size: 3 }), horn: pointed(BONE, -0.18), claw: pointed(SKIN, 0.1), tooth: pointed(BONE, 0.14), pit: only(0x08080c), heart: glowing(AQUA_L, 0),
  skin: (q) => toneAt(SKIN, lit(q, 0.06, { base: 0.44, top: 0.24, front: 0.08, fold: 0.5, mottle: 0.2 }) + (vnoise(q.x / 1.5, q.y / 1.5, q.z / 1.5, 8) > 0.7 ? 0.2 : 0)), tongue: plain(GUM, 0), reef: coralled(CORAL, 0.02), tube: coralled(GUM, 0.06), barn: barnacled(BONE), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }), mane: plain(KELP, -0.06, { mottle: 0.5, size: 1.2 }),
  gold: metal(GOLD, 0), brass: over((q) => vnoise(q.x / 1.4, q.y / 1.4, q.z / 1.4, 5) > 0.66, plain(PATINA, 0), metal(BRONZE, 0.04)), iron: rusty, wood: (q) => toneAt(RUST, 0.3 + (floor(q.x * 2.4 + q.z) % 2 ? 0.08 : 0) + q.ny * 0.1), ray: pointed(GUM, 0.06), frill: (q) => toneAt(CORAL, 0.3 + 0.4 * clamp01(q.shape.along?.(q.x, q.y, q.z) ?? 0.5)),
  stone: slimed(KELP, (q) => toneAt(STONE, lit(q, (floor(q.y / 1.5) % 2 === floor((q.x + q.z) / 2.2) % 2 ? 0.05 : -0.05), { base: 0.42, top: 0.2, front: 0.08, fold: 0.4, mottle: 0.16 })), { much: 0.16, size: 2.4 }), slate: (q) => toneAt(PATINA, 0.28 + (floor(q.y * 0.8) % 2 ? 0.1 : 0) + q.nx * 0.06 + 0.16 * vnoise(q.x, q.y, q.z, 2)), window: glowing(GOLD_L, 0),
  ...Object.fromEntries(Object.entries(LIGHTS).flatMap(([n, l]) => [[`light${n}`, glowing(l, 0)], [`eye${n}`, glowing(l, 0.24)]])),
};


/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
/** One of its necks: thrown over by `lean` (radians; less than 0 is back) the way `out` (radians to its own side of straight ahead) says, its head brought level again but for `nod`, its jaws `gape` open. */
const neck = ({ n, s }, [lean = 0, out = 0, nod = 0, gape = 0]) => {
  const [x, z] = [lean * cos(out), -lean * sin(out) * s];
  const up = (nod - lean) / 3;
  return { [`${n}1`]: [x * 0.5, 0, z * 0.5], [`${n}2`]: [x * 0.5, out * 0.3 * s, z * 0.5], [`${n}3`]: [0, out * 0.7 * s, 0], [`${n}4`]: [up * 1.4, 0, 0], [`${n}H`]: [up * 1.6, 0, 0], [`${n}J`]: [gape, 0, 0] };
};
/** All five: what `f` says of each, or the one thing of them all. */
const five = (f) => Object.assign({}, ...HEADS.map((h, i) => neck(h, typeof f === 'function' ? f(h, i) : f)));
/** Its tail up (or down, as far as there is room for that), and round to its left. */
const tail = (x, y = 0) => Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`tail${i}`, [(x > 0 ? x : x * 0.16) / 6, y / 6, 0]]));
/** How far to its own side each lies when they are spread, and how high. */
const WIDE = { C: 0, IL: 0.3, IR: 0.3, OL: 0.6, OR: 0.6 };
/** The way each goes when they go all round: radians to its own side. */
const ROUND = { C: 0, IL: 2.3, IR: 2.3, OL: 1.25, OR: 1.25 };
const moves = {
  // Five opinions as to which of you it should be.
  fivebites: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.5, { up: -0.1, fwd: -0.5, pitch: -0.1, ...five((h) => [-0.34, WIDE[h.n] * 0.6, 0.1, 0.3]), glow: 0.3, ...tail(-0.3) }, 'io'], [-0.16, { up: -0.12, fwd: -0.7, pitch: -0.14, ...five((h) => [-0.54, WIDE[h.n] * 0.8, 0.14, 0.9]), glow: 0.7, shake: 0.02, ...tail(-0.5) }, 'out'],
      [-0.02, { up: -0.16, fwd: 0.5, pitch: 0.1, ...five((h, i) => [[1.24, 0.7, 0.7, 0.3, 0.3][i], WIDE[h.n], 0.24, 0.8]), glow: 0.8 }, 'in'], [0.05, { up: -0.18, fwd: 0.7, pitch: 0.12, ...five((h, i) => [[1.3, 1.24, 1.24, 0.9, 0.9][i], WIDE[h.n], 0.24, i ? 0.7 : 0]), glow: 0.8 }, 'lin'], [0.13, { up: -0.18, fwd: 0.74, pitch: 0.12, ...five((h, i) => [[1.1, 1.24, 1.24, 1.2, 1.2][i], WIDE[h.n], 0.24, 0]), shake: 0.03, glow: 0.5 }, 'lin'],
      [0.42, { up: -0.1, fwd: 0.5, ...five((h, i) => [[0.5, 0.7, 0.7, 0.9, 0.9][i], WIDE[h.n] * 0.8, 0.1, 0.1]) }, 'io'], [1.15, null, 'io'],
    ],
  },
  // For once all five of them mean the same thing.
  tidebreath: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.7, { up: 0.1, fwd: -0.6, pitch: -0.2, ...five((h) => [-0.5, -WIDE[h.n] * 0.5, -0.3, 0.1]), glow: 0.5, ...tail(0.3) }, 'io'], [-0.14, { up: 0.16, fwd: -0.9, pitch: -0.26, sq: -0.2, ...five((h) => [-0.66, -WIDE[h.n] * 0.7, -0.36, 0.4]), glow: 1.5, shake: 0.04, ...tail(0.5), 'hind*': [0.1, 0, 0.2, 0] }, 'io'],
      [0, { up: -0.24, fwd: 0.4, pitch: 0.12, ...five((h) => [0.72, -WIDE[h.n] * 0.9, 0.16, 1]), glow: 1.6, ...tail(-0.4), 'feet*': [0.12, 0, 0.2, 0] }, 'in'], [0.3, { up: -0.24, fwd: 0.24, pitch: 0.12, ...five((h) => [0.68, -WIDE[h.n] * 0.9 + 0.06, 0.14, 1.06]), shake: 0.04, glow: 1.5, ...tail(-0.3), 'feet*': [0.12, 0, 0.2, 0] }, 'io'], [0.7, { up: -0.22, fwd: 0.1, pitch: 0.1, ...five((h) => [0.66, -WIDE[h.n] * 0.9 - 0.04, 0.16, 0.98]), shake: 0.03, glow: 1, ...tail(-0.3), 'feet*': [0.12, 0, 0.2, 0] }, 'io'],
      [0.96, { up: -0.14, ...five((h) => [0.4, WIDE[h.n] * 0.3, 0.4, 0.3]), glow: -0.2 }, 'out'], [1.6, null, 'io'],
    ],
  },
  // It stands up; and it is a church, and it falls on you.
  bonequake: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.86, { up: -0.3, pitch: 0.06, ...five((h) => [0.3, WIDE[h.n] * 0.3, 0.2, 0]), ...tail(-0.2) }, 'io'], [-0.3, { up: 0.56, fwd: -0.9, pitch: -0.62, ...five((h) => [0.1, WIDE[h.n] * 0.8, 0.3, 0.5]), 'feet*': [0.1, 1.5, 0.3, 0.8], spire: [0.1, 0, 0], ...tail(0.7), glow: 0.5 }, 'io'], [-0.14, { up: 0.6, fwd: -0.9, pitch: -0.66, ...five((h) => [0, WIDE[h.n], 0.2, 0.9]), 'feet*': [0.1, 1.6, 0.4, 0.6], ...tail(0.7), glow: 0.9, shake: 0.02 }, 'out'],
      [0, { up: -0.34, fwd: 0.2, pitch: 0.16, sq: 0.5, ...five((h) => [0.72, WIDE[h.n] * 1.2, 0.4, 0.3]), spire: [0.12, 0, 0.05], ...tail(-0.5), glow: 1, 'feet*': [0.24, 0, 0.1, 0] }, 'in'], [0.1, { up: -0.36, fwd: 0.2, pitch: 0.16, sq: 0.3, ...five((h) => [0.64, WIDE[h.n] * 1.2, 0.3, 0.2]), spire: [-0.08, 0, -0.05], shake: 0.06, ...tail(0.2), 'feet*': [0.24, 0, 0.1, 0] }, 'out'],
      [0.46, { up: -0.2, pitch: 0.08, ...five((h) => [0.4, WIDE[h.n] * 0.8, 0.1, 0]), 'feet*': [0.2, 0, 0.1, 0] }, 'io'], [1.2, null, 'io'],
    ],
  },
  // A part each, and none of them the tune.
  drownedchorus: {
    wind: 1.4,
    rows: [
      [-1.4, null], [-0.9, { up: -0.16, ...five((h) => [0.2, ROUND[h.n] * 0.2, 0.9, 0]), glow: -0.3 }, 'io'], ...[0, 1, 2, 3, 4].map((t) => [-0.66 + t * 0.11, { up: -0.1 + t * 0.03, ...five((h, i) => (i <= t ? [-0.1, ROUND[h.n] * 0.8, -0.5, 0.6] : [0.1, ROUND[h.n] * 0.3, 0.6, 0])), glow: t * 0.25 }, 'io']), [-0.08, { up: 0.1, ...five((h) => [-0.2, ROUND[h.n], -0.6, 0.8]), glow: 1.3, shake: 0.02 }, 'io'],
      [0, { up: -0.1, sq: 0.2, ...five((h) => [0.56, ROUND[h.n], 0.3, 1]), glow: 1.6 }, 'snap'], [0.3, { up: -0.1, ...five((h) => [0.5, ROUND[h.n] - 0.08, 0.26, 1.04]), glow: 1.4, shake: 0.03 }, 'io'], [0.66, { up: -0.08, ...five((h) => [0.5, ROUND[h.n] + 0.08, 0.26, 0.96]), glow: 1, shake: 0.03 }, 'io'], [0.9, { ...five((h) => [0.1, ROUND[h.n] * 0.5, 0.2, 0.2]), glow: 0 }, 'io'], [1.5, null, 'io'],
    ],
  },
  // It stirs.
  whirlpool: {
    wind: 1.45,
    rows: [
      [-1.45, null], ...[0, 1, 2, 3, 4, 5, 6].map((t) => { const a = t * 1.5; return [-1.1 + t * 0.15, { up: -0.1 - t * 0.02, roll: 0.07 * sin(a), pitch: 0.06 * cos(a), ...five((h) => [0.3 + 0.3 * cos(a), h.s * 1.1 * sin(a) + WIDE[h.n] * 0.3, 0.4, 0.2]), ...tail(0, -0.4 - t * 0.24), glow: t * 0.14 }, 'lin']; }),
      [0, { up: -0.3, spin: 0, ...five((h) => [0.8, 0.9 * h.s + WIDE[h.n] * 0.2, 0.8, 0.9]), ...tail(0, 1.9), sq: 0.3, glow: 1.3, 'feet*': [0.2, 0, 0, 0], 'hind*': [0.2, 0, 0, 0] }, 'in'], [0.3, { up: -0.28, ...five((h) => [0.5, -0.2 * h.s + WIDE[h.n] * 0.4, 0.7, 0.7]), ...tail(0, 1.2), glow: 1, shake: 0.03, 'feet*': [0.2, 0, 0, 0], 'hind*': [0.2, 0, 0, 0] }, 'out'],
      [0.7, { up: -0.16, ...five((h) => [-0.2, WIDE[h.n], -0.2, 0.3]), ...tail(0, 0.3), glow: 0.2 }, 'io'], [1.45, null, 'io'],
    ],
  },
  // It takes hold of the roof. It is its own roof; it can do as it likes with it.
  fallingribs: {
    wind: 1.45,
    rows: [
      [-1.45, null], [-0.96, { up: 0.1, pitch: -0.14, ...five((h) => [-0.24, WIDE[h.n] * 0.7, -1, 0.9]), glow: 0.4 }, 'io'], [-0.66, { up: 0.36, pitch: -0.3, fwd: -0.3, ...five((h) => [-0.1, WIDE[h.n] * 0.9, -1.2, 1]), 'feet*': [0, 0.3, 0.1, 0.3], ...tail(0.4), glow: 0.7 }, 'out'], [-0.58, { up: 0.4, pitch: -0.3, fwd: -0.3, ...five((h) => [-0.1, WIDE[h.n] * 0.9, -1.2, 0]), 'feet*': [0, 0.3, 0.1, 0.3], ...tail(0.4), glow: 0.7, shake: 0.02 }, 'snap'],
      [-0.34, { up: -0.3, pitch: 0.12, ...five((h) => [0.6, WIDE[h.n] * 0.5, 0.5, 0]), ...tail(-0.5), glow: 0.9, shake: 0.05, 'feet*': [0.16, 0, 0, 0] }, 'in'], [0, { up: -0.28, pitch: 0.1, ...five((h) => [0.5, -WIDE[h.n] * 0.3, 0.9, 0.2]), ...tail(-0.3), glow: 1, shake: 0.03, 'feet*': [0.16, 0, 0, 0] }, 'io'],
      [0.44, { up: -0.3, pitch: 0.1, ...five((h) => [0.44, -WIDE[h.n] * 0.3, 0.8, 0.1]), glow: 0.4, 'feet*': [0.16, 0, 0, 0] }], [1.3, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -0.5 || s > 0.94) return;
      const o = m.windAt || m;
      const size = (m.baseScale || 2.7) * 1.1;
      KIT.spots('fallingribs', o.x, o.z, o.yaw).forEach((q, n) => {
        const t = s - 0.025 * n;
        const y = t < 0 ? 26 * (t / -0.42) ** 0.9 : -6 * ramp(0.56, 0.9, t);
        if (t > -0.42) put(`rib${n}`, fallen, q.x, m.y + y, q.z, { ry: n * 2.4, rx: 0.14 * sin(n * 2.3) + 0.06 * sin(t * 50) * max(0, 1 - t * 5) * (t > 0 ? 1 : 0), rz: 0.14 * cos(n * 3.1), s: size });
      });
    },
  },
};
const calm = (o) => five((h, i) => o[h.n] || [0, 0, 0.04 * i, 0]);
const habits = [
  // The two that sit next to the middle have never got on.
  ['quarrels', [[0.3, null], [0.9, calm({ IL: [0.1, -0.9, 0, 0.2], IR: [-0.3, -0.5, -0.1, 0.1], C: [-0.2, 0, -0.1, 0] }), 'io'], [1.1, calm({ IL: [0.5, -1.1, 0, 0.9], IR: [-0.5, -0.5, -0.2, 0.3], C: [-0.3, 0, -0.1, 0] }), 'in'], [1.3, calm({ IL: [0.2, -0.9, 0, 0], IR: [-0.3, -0.7, 0, 0.5], C: [-0.3, 0, -0.1, 0] }), 'out'], [1.6, calm({ IL: [-0.2, -0.7, 0, 0.2], IR: [0.5, -1.1, 0, 0.9], C: [-0.3, 0, -0.1, 0.1] }), 'in'], [1.9, calm({ IL: [-0.3, -0.5, 0, 0.4], IR: [0.2, -0.9, 0, 0], C: [-0.3, 0, -0.1, 0.1] }), 'out'],
    // Whereupon it has had enough of both.
    [2.3, calm({ C: [0.1, 0, 0.2, 1], IL: [0.3, 0.5, 0.7, 0], IR: [0.3, 0.5, 0.7, 0], OL: [0, 0.4, 0, 0], OR: [0, 0.4, 0, 0] }), 'snap'], [3, calm({ C: [0.1, 0, 0.2, 0.3], IL: [0.3, 0.6, 0.8, 0], IR: [0.3, 0.6, 0.8, 0] }), 'io'], [3.9, null, 'io']]],
  // A round. They come in one after another; somebody is always early.
  ['sings', [[0.3, null], ...[0, 1, 2, 3, 4, 5].map((t) => [0.8 + t * 0.4, { ...five((h, i) => (i === [0, 3, 1, 2, 4, 0][t] ? [-0.14, WIDE[h.n], -0.7, 0.8] : [0, WIDE[h.n] * 0.5, 0.1, 0.12])), glow: 0.2 + 0.1 * (t % 2) }, 'io']), [3.9, null, 'io']]],
  // It is a dream, and they are asleep in it; and one of them snores.
  ['dozes', [[0.3, null], [1.3, { up: -0.16, ...calm({ C: [0.1, 0, 0.7, 0], IL: [0.4, 0.2, 0.9, 0], IR: [0.5, 0, 0.9, 0], OL: [0.3, 0.4, 0.9, 0], OR: [0, 0, 0, 0] }), glow: -0.4 }, 'io'], [2, { up: -0.2, ...calm({ C: [0.1, 0, 0.8, 0], IL: [0.44, 0.2, 1, 0.3], IR: [0.54, 0, 1, 0], OL: [0.34, 0.4, 1, 0], OR: [0, -0.6, 0.1, 0] }), glow: -0.5 }, 'io'], [2.7, { up: -0.2, ...calm({ C: [0.1, 0, 0.8, 0], IL: [0.44, 0.2, 1, 0], IR: [0.54, 0, 1, 0], OL: [0.34, 0.4, 1, 0], OR: [0.2, -0.8, 0.1, 0] }), glow: -0.5 }, 'io'], [2.86, { up: 0.1, ...calm({ C: [-0.2, 0, -0.3, 0.3], IL: [-0.2, 0.3, -0.2, 0.3], IR: [-0.2, 0.3, -0.2, 0.2], OL: [-0.2, 0.5, -0.2, 0.3], OR: [0.1, -0.5, 0, 1] }), glow: 0.4 }, 'snap'], [3.4, { ...calm({ C: [0, -0.5, 0, 0], IL: [0, 0.3, 0, 0], IR: [0, -0.5, 0, 0], OR: [-0.2, 0.3, 0.2, 0] }) }, 'io'], [4.2, null, 'io']]],
];

/**
 * The Five Tides. They drink the hall dry; then each in its turn leans out its own way over the rest, who get down out of it; and then they look at one another,
 * and get up, all of them, as high as they go.
 */
const TURNS = [0, 1, 4, 3, 2];
const at = (t) => 0.1 + t * 0.28;
const turned = (t, blow) => {
  const who = TURNS[t];
  const h = HEADS[who];
  const a = ROUND[h.n] * (who ? h.s : 0);
  return {
    up: blow ? -0.1 : 0.1, side: (blow ? 0.5 : -0.3) * sin(a), fwd: (blow ? 0.5 : -0.3) * cos(a), roll: (blow ? -0.1 : 0.06) * sin(a), pitch: (blow ? 0.08 : -0.1) * cos(a), glow: blow ? 1.6 : 1, ...tail(blow ? -0.3 : 0.2, -0.8 * sin(a)),
    ...five((o, i) => (i === who ? (blow ? [0.9, ROUND[o.n], 0.3, 1.06] : [-0.34, ROUND[o.n], -0.4, 0.5]) : TURNS.indexOf(i) < t ? [0.14, WIDE[o.n] * 1.3, 0.7, 0.1] : [-0.1, WIDE[o.n] * 1.1, -0.2, 0.24])),
  };
};
const special = [
  [-1.35, null], [-0.8, { up: -0.46, pitch: 0.1, ...five((h) => [1.24, WIDE[h.n] * 1.3, 0.5, 0.4]), glow: -0.4, ...tail(-0.4), 'feet*': [0.3, 0, 0, 0], 'hind*': [0.2, 0, 0, 0] }, 'io'], [-0.4, { up: -0.46, pitch: 0.1, sq: -0.2, ...five((h) => [1.24, WIDE[h.n] * 1.3, 0.5, 0.6]), glow: 0.5, shake: 0.03, ...tail(-0.4), 'feet*': [0.3, 0, 0, 0], 'hind*': [0.2, 0, 0, 0] }, 'io'],
  [-0.06, { up: 0.2, pitch: -0.1, sq: -0.3, ...five((h, i) => [i ? -0.1 : -0.44, WIDE[h.n] * 1.1, -0.4, i ? 0.2 : 0.6]), glow: 1.3, ...tail(0.3) }, 'out'],
  ...TURNS.flatMap((_, t) => [...(t ? [[at(t) - 0.11, turned(t, false), 'io']] : []), [at(t), turned(t, true), 'in'], [at(t) + 0.13, turned(t, true)]]),
  [1.54, { up: 0.7, fwd: -0.7, pitch: -0.56, ...five((h) => [-0.1, WIDE[h.n] * 1.2, -0.3, 1]), 'feet*': [0.1, 1.5, 0.4, 0.5], spire: [0.14, 0, 0], ...tail(0.7), glow: 2, shake: 0.04 }, 'out'],
  [1.7, { up: -0.44, fwd: 0.1, pitch: 0.14, sq: 0.6, ...five((h) => [0.86, WIDE[h.n] * 1.9, 0.9, 1.1]), 'feet*': [0.3, 0, 0, 0], 'hind*': [0.2, 0, 0, 0], ...tail(-0.5), glow: 2.2 }, 'in'], [1.94, { up: -0.44, fwd: 0.1, pitch: 0.12, sq: 0.3, ...five((h) => [0.8, WIDE[h.n] * 1.9, 0.8, 1]), 'feet*': [0.3, 0, 0, 0], 'hind*': [0.2, 0, 0, 0], ...tail(-0.4), glow: 1.6, shake: 0.05 }, 'io'], [2.2, { up: -0.3, ...five((h) => [0.5, WIDE[h.n], 0.6, 0.2]), glow: -0.3, 'feet*': [0.2, 0, 0, 0] }, 'io'], [2.7, null, 'io'],
];

const DEAD = { C: [1.84, 0.1, 0.1, 0.3], IL: [2, 0.5, 0.1, 0.5], IR: [1.9, 0.6, 0.1, 0.2], OL: [1.66, 1.2, 0, 0.4], OR: [1.66, 1.1, 0.1, 0.3] };
const SPLAY = { 'feet*': [0.5, 0, 0.5, 0], 'hind*': [0.5, 0, -0.5, 0] };
/** Those of its heads that are in `down` are; the rest do what `f` says. */
const fallen5 = (down, f) => five((h, i) => (down.includes(h.n) ? DEAD[h.n] : typeof f === 'function' ? f(h, i) : f));
export const SPEC = {
  U: 0.05, K: 1.3, head: 'CH', joints, pieces, paint, bounds: [-40, 40, -1, 80, -84, 46],
  legs: [{ hip: 'arm*', knee: 'fore*', foot: 'paw*', bend: -1, sole: 3, toe: 12, heel: 3, wide: 1.2 }, { hip: 'thigh*', knee: 'shank*', foot: 'hock*', bend: 1, sole: 3, toe: 11, heel: 3, wide: 1.2 }],
  feet: { lift: 0.34 },
  chains: [
    // Every one of them in its own time.
    ...HEADS.map(({ n, s }, i) => ({ joints: [`${n}1`, `${n}2`, `${n}3`, `${n}4`, `${n}H`], sway: 0.055 + 0.008 * i, lift: 0.07, rate: [0.8, 1.13, 0.93, 1.37, 1.21][i], lag: 0.75 * s, stiff: 46, damp: 7, jolt: 0.25, turn: 0.3 })),
    { joints: [1, 2, 3, 4, 5, 6].map((i) => `tail${i}`), sway: 0.1, lift: 0.02, rate: 0.9, lag: 0.7, turn: 1, weight: 0.3 }, { joints: ['weedL'], axis: 'z', sway: 0.1, rate: 1.2, jolt: 0.7 }, { joints: ['weedR'], axis: 'z', sway: 0.1, rate: 1.05, jolt: 0.7 }, { joints: ['spire'], axis: 'z', sway: 0.014, rate: 0.7, stiff: 90 },
  ],
  neck: HEADS.map(({ n }, i) => [`${n}3`, [0.5, 0.36, 0.3, 0.6, 0.44][i]]),
  gait: { lean: 0.2, pace: 0.34, bob: 1.3, sway: 1.2 },
  stand: { ...five((h) => [0, WIDE[h.n] * 0.2, 0.06, 0.1]), spire: [-0.06, 0, 0.08] }, hunt: { ...five((h) => [0.26, WIDE[h.n] * 0.1, 0.02, 0.24]), up: -0.06 },
  moves, habits, special,
  tick(m, dt, k) {
    const { p, t } = k;
    const live = k.dead ? max(0, 1 - k.u) : 1;
    // None of them looks where another is looking, and it breathes, which is no use to it.
    HEADS.forEach(({ n }, i) => {
      const own = k.atk ? 0.3 : 1;
      p[`${n}3`].rotation.y += live * own * 0.2 * sin(t * (0.37 + 0.09 * i) + i * 2.1) * (0.4 + 0.6 * abs(sin(t * 0.23 + i)));
      p[`${n}H`].rotation.z += live * own * 0.14 * sin(t * (0.5 + 0.07 * i) + i * 1.3);
      p[`${n}J`].rotation.x += live * 0.05 * (1 + sin(t * (1.1 + 0.2 * i) + i));
    });
    // Its tail keeps off the floor when the rest of it sits down on that.
    p.tail1.rotation.x += live * (0.9 * max(0, -p.body.rotation.x) + 0.3 * max(0, -k.v('up')));
    p.heart.scale.setScalar(1 + (k.dead ? -0.3 * clamp01(k.u / 2.4) : 0.07 * max(0, sin(t * 1.9)) ** 4 + 0.05 * max(0, sin(t * 1.9 - 0.7)) ** 4));
    clears(m, 0.05, [['tail4', [0, -4, 0], 0], ['tail5', [0, -3, -7], 8], ['tail6', [0, -5, -20], 20], ['weedL', [0, -12, 4], 0], ['weedR', [0, -12, 4], 0], ...HEADS.map(({ n }) => [`${n}H`, [0, -5, 12], 0])]);
  },
  light: { dead: 0.9 },
  dies: {
    gone: 4, falls: 1.9,
    rows: [
      [0, null], [0.4, { up: 0.2, pitch: -0.16, ...five((h) => [-0.3, WIDE[h.n], -0.6, 1]), glow: 1.6, shake: 0.05 }, 'out'], [0.72, { up: 0.1, roll: 0.06, ...fallen5(['OL'], (h) => [0, WIDE[h.n], 0.1, 0.5]), glow: 0.8, 'feet*': [0.1, 0, 0, 0] }, 'in'], [1.02, { up: -0.1, roll: -0.08, ...fallen5(['OL', 'OR'], (h) => [0.1, WIDE[h.n] - 0.4, 0.1, 0.4]), glow: 0.5, 'feet*': [0.2, 0, 0, 0], shake: 0.02 }, 'in'],
      [1.34, { up: -0.24, pitch: 0.1, ...fallen5(['OL', 'OR', 'IR'], [0.1, 0.3, 0.2, 0.3]), glow: 0.3, 'feet*': [0.3, 0, 0.2, 0], shake: 0.02 }, 'in'], [1.56, { up: -0.3, pitch: 0.06, ...fallen5(['OL', 'OR', 'IR', 'IL'], [-0.1, 0, 0.1, 0.1]), glow: 0.2, ...SPLAY }, 'in'], [1.9, { up: -0.66, pitch: 0.04, roll: 0.05, ...fallen5(['OL', 'OR', 'IR', 'IL'], [0, 0, 0.3, 0.3]), spire: [0.1, 0, 0.3], ...tail(-2, 0.5), glow: 0.2, shake: 0.05, ...SPLAY }, 'in'],
      // The one in the middle has a last look at you; and there is nobody in it any more.
      [2.3, { up: -0.64, pitch: 0.04, roll: 0.05, ...fallen5(['OL', 'OR', 'IR', 'IL'], [-0.1, 0, 0.2, 0.1]), spire: [0.06, 0, 0.36], ...tail(-2, 0.5), glow: 0.1, ...SPLAY }, 'io'], [2.84, { up: -0.66, pitch: 0.04, roll: 0.05, ...fallen5(['OL', 'OR', 'IR', 'IL', 'C'], 0), spire: [0.1, 0, 0.5], ...tail(-2, 0.5), glow: -0.3, shake: 0.03, ...SPLAY }, 'in'], [3.7, { up: -0.68, pitch: 0.04, roll: 0.05, ...fallen5(['OL', 'OR', 'IR', 'IL', 'C'], 0), spire: [0.12, 0, 0.56], ...tail(-2, 0.5), glow: -0.9, ...SPLAY }, 'io'],
    ],
    balls: [['body', 0, -11, 3, 3]],
    then(m, u, { fl }) {
      const g = m.game;
      [['OL', 0.72], ['OR', 1.02], ['IR', 1.34], ['IL', 1.56], ['C', 2.84]].forEach(([n, s], i) => {
        if (u < s || (fl.heads || 0) > i) return;
        fl.heads = i + 1;
        const h = HEADS.find((o) => o.n === n);
        const o = m.model.parts[`${n}H`].getWorldPosition(V);
        boom(g, BONEY, o.x, m.y, o.z, 2.6, { k: 0.8 });
        boom(g, h.look, o.x, m.y, o.z, 1.8, { k: 0.7, crack: false });
        thud(g, 50, 170, 0.24);
        tone(g, h.hz, 1.8, 'triangle', 0.14, -h.hz * 0.4);
      });
      if (u > 1.88 && !fl.down) { fl.down = true; boom(g, BONEY, m.x, m.y, m.z, 6, { k: 1.2 }); geyser(g, m.x, m.y, m.z, 3, { color: L.hue, foam: L.hi, tall: 1.4 }); thud(g, 28, 120, 0.4); g.shake?.(0.5); }
      if (u > 3.2 && !fl.bell) { fl.bell = true; tone(g, 131, 3, 'sine', 0.2, -6); tone(g, 262, 2, 'sine', 0.07, -6); }
    },
  },
  strikers: HEADS.map(({ n }) => [`${n}J`, 'claw']),
};
/** One of the roof's. */
const fallen = thing(() => SPEC, 'fallen');
pieces.fallen = { at: [0, 0, 0], K: 1.3, shapes: [path('rib', [[0, -3, 0], [0.4, 3, 0], [3, 10, 0]], 0.5, 1.6, { hard: true, flat: 0.8 }), path('rib', [[3, 10, 0], [5, 18, 0], [2, 26, 0], [-7, 32, 0]], 1.7, 2.1, { hard: true, flat: 0.8 }), ell('bone', [-8, 32.4, 0], [2.8, 2.4, 2.4], { hard: true }), strand('kelp', [4.6, 21, 1.6], [5, 10, 2.4], 1.2, { face: [0, 0, 1], seed: 3 }), ...barnacles('barn', [[[5, 13, 0.6], [0.9, 0.2, 0.4], 1.5], [[3.6, 16, -1.6], [-0.3, 0, -1], 1.2]])] };

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
/** Where the mouth of its head `i` is, and `out` further along the way that it is looking. */
const mouth = (m, i, out = 0) => m.model.parts[`${HEADS[i].n}H`].localToWorld(V.set(0, -0.06, 0.5 + out)).clone();
/** Which of its heads has lane `n` of the five (left to right, or all the way round). */
const bites = [4, 2, 0, 1, 3];
export default puppetBoss('karthoum', SPEC, {
  look: L, rageText: 'ALL FIVE OF THEM ARE AWAKE', height: 3.9, flare: [0.2, 0.5, 0.56],
  tones: { fivebites: [90, 1, 'sawtooth'], tidebreath: [55, 1.3, 'sawtooth'], bonequake: [46, 1.2, 'triangle'], drownedchorus: [196, 1.4, 'triangle'], whirlpool: [70, 1.4, 'sine'], fallingribs: [110, 1.3, 'square'] },
  live(m, i) {
    drip(m, SEA, m.model.parts.body.localToWorld(V.set(0.5, -0.2, 0.1)).clone(), { rate: 6, r: 1.4, size: 0.12 });
    if (i.wind === 'tidebreath') { gather(m, L, m.model.parts.heart.getWorldPosition(V).clone(), { rate: 50, r: 5, size: 0.17 }); gather(m, SEA, mouth(m, 0), { rate: 30, r: 3.6, size: 0.14, key: 'mouth' }); }
    if (i.wind === 'drownedchorus') HEADS.forEach((h, n) => { if (i.at > -0.66 + n * 0.11) gather(m, h.look, mouth(m, n), { rate: 14, r: 2.2, size: 0.13, key: `choir${n}` }); });
    if (i.wind === 'whirlpool') for (let n = 0; n < 3; n++) { const a = i.at * 5 + (n * TAU) / 3; const d = 3 + 8 * max(0, -i.at / 1.45); rise(m, n ? SEA : L, { x: m.x + sin(a) * d, y: m.y + 0.2, z: m.z + cos(a) * d }, { rate: 40, r: 0.5, up: 1.4, size: 0.15, g: 1, key: `whirl${n}` }); }
    if (i.hit === 'tidebreath' && i.at < 0.8) HEADS.forEach((h, n) => rise(m, n % 2 ? SEA : L, mouth(m, n, 0.3), { rate: 24, r: 0.6, up: -0.6, size: 0.16, g: 4, key: `pour${n}` }));
  },
  strikes: {
    fivebites(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, [0.1, 0.05, 0, 0.05, 0.1][n], () => {
        const h = HEADS[bites[n]];
        lane(g, h.look, x, y, z, a, 2, s.l, s.w, { secs: 0.18, k: 0.6, streak: n !== 2 });
        const d = s.l * 0.62;
        boom(g, BONEY, x + sin(a) * d, y, z + cos(a) * d, 2.2, { k: 0.7 });
        for (const c of [-1, 1]) edge(g, h.look, x + sin(a) * (d - 1), y + 1, z + cos(a) * (d - 1), a + c * 0.6, 2.4, { sweep: -c * 1.4, thick: 0.3, life: 0.18 });
        sfx(h.hz * 0.6, 0.24, 'sawtooth', 0.1, -60); thud(g, 60 + n * 6, 220, 0.16);
      }));
      shake(0.8);
    },
    tidebreath(m, { g, s, x, y, z, yaw, sfx, shake }) {
      HEADS.forEach((h, n) => { for (const t of [0, 0.2, 0.44]) later(g, 0.03 * n + t, () => beam(g, n % 2 ? SEA : L, mouth(m, n), { x: x + sin(yaw) * (s.l - 2) + cos(yaw) * (h.s * (WIDE[h.n] * 4)), y: y + 0.6, z: z + cos(yaw) * (s.l - 2) - sin(yaw) * (h.s * (WIDE[h.n] * 4)) }, 1.1, 0.34)); });
      lane(g, SEA, x, y, z, yaw, 2, s.l, s.w, { secs: 0.36, k: 0.7 });
      for (const t of [0, 0.24, 0.5]) later(g, t, () => { wave(g, x, y, z, yaw, 3, s.l, { w: s.w * 0.9, color: SEA.hue, foam: SEA.hi, secs: 0.4, tall: 1.5 - t }); thud(g, 40, 140, 0.24); shake(0.7 - t * 0.6); });
      for (let n = 0; n < 8; n++) later(g, 0.05 * n, () => { const d = 4 + n * 3; const o = (n % 2 ? 1 : -1) * s.w * 0.42; geyser(g, x + sin(yaw) * d + cos(yaw) * o, y, z + cos(yaw) * d - sin(yaw) * o, 1, { color: L.hue, foam: L.hi, tall: 1.2 }); });
      sfx(60, 1.1, 'sawtooth', 0.2, 50);
      sfx(300, 1, 'triangle', 0.1, -200);
    },
    bonequake(m, { g, s, x, y, z, yaw, sfx, shake }) {
      boom(g, BONEY, x, y, z, s.r0, { k: 1.3, light: 4 });
      ringOf(g, BONEY, x, y, z, s.r0, s.r, { secs: 0.34, n: 16, k: 0.7, heave: true });
      // The rest of whatever this is the inside of comes up to see.
      for (let n = 0; n < 18; n++) { const a = yaw + (n / 18) * TAU; const d = n % 2 ? 9 : 14.6; later(g, 0.04 + d * 0.012, () => { g.vfx.prism(x + sin(a) * d, y, z + cos(a) * d, { color: BONEY.hue, core: BONEY.hi, w: 0.9, h: n % 2 ? 3.4 : 5, rise: 0.07, hold: 0.3, fall: 0.4, taper: 0.12 }); scatter(g, x + sin(a) * d, y + 0.4, z + cos(a) * d, BONEY.chips, 5, 5, 0.18, 0.8, 10, 4); }); }
      thud(g, 26, 100, 0.42);
      sfx(40, 1, 'square', 0.18, -14);
      later(g, 0.1, () => tone(g, 131, 1.8, 'sine', 0.18, -4));
      shake(1);
    },
    drownedchorus(m, { g, s, x, y, z, yaw, sfx, shake }) {
      HEADS.forEach((h, i) => later(g, 0.02 * i, () => {
        const a = yaw + (h.way / 5) * TAU;
        const far = { x: x + sin(a) * s.l, y: y + 0.6, z: z + cos(a) * s.l };
        for (const t of [0, 0.22, 0.44]) later(g, t, () => beam(g, h.look, mouth(m, i), far, 1.5 - t, 0.3));
        lane(g, h.look, x, y, z, a, 2.6, s.l, s.w, { secs: 0.3, k: 0.7, tear: i % 2 === 0 });
        for (let n = 0; n < 5; n++) later(g, 0.06 * n, () => { const d = 5 + n * 4.4; g.vfx.ring(x + sin(a) * d, y + 0.2, z + cos(a) * d, { color: h.look.hue, r0: 0.4, r1: s.w * 0.56, life: 0.5, thick: 0.3 }); });
        sfx(h.hz * 2, 1, 'triangle', 0.1, 0); sfx(h.hz, 1, 'sawtooth', 0.05, 0);
      }));
      thud(g, 44, 120, 0.24);
      shake(0.8);
    },
    whirlpool(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // In, and round, and in.
      for (let n = 0; n < 15; n++) later(g, 0.024 * n, () => { const d = s.r * (1 - (n / 15) * 0.8); for (let j = 0; j < 3; j++) { const a = yaw + n * 0.5 + (j / 3) * TAU; edge(g, j ? SEA : L, x, y + 0.3, z, a, d, { sweep: 1.1, thick: 0.5, life: 0.26 }); if (n % 3 === 0) geyser(g, x + sin(a) * d, y, z + cos(a) * d, 0.9, { color: SEA.hue, foam: SEA.hi, tall: 0.9 }); } });
      ringOf(g, SEA, x, y, z, s.r, 2, { secs: 0.36, n: 14, k: 0.6 });
      later(g, 0.4, () => { boom(g, L, x, y, z, 4.6, { k: 1.2, light: 4 }); geyser(g, x, y, z, 3, { color: SEA.hue, foam: SEA.hi, tall: 2 }); thud(g, 32, 130, 0.3); shake(0.6); });
      sfx(150, 1, 'sawtooth', 0.16, -110);
      shake(0.7);
    },
    fallingribs(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('fallingribs', x, z, yaw).forEach((q, n) => later(g, 0.025 * n, () => { boom(g, n % 3 ? BONEY : L, q.x, y, q.z, s.r, { k: 0.9, light: 2 }); thud(g, 50 + n * 5, 200, 0.14); if (n % 2) sfx(520 - n * 24, 0.2, 'square', 0.05, -220); }));
      chime(g, 196, 0.06, 2);
      shake(0.9);
    },
  },
});
