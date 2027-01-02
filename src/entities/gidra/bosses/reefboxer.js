import { Vector3 } from 'three';
import { ell, hoop, loft, path, web } from '../../giantForm.js';
import { beam, boom, chime, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, BONE, BRONZE, CORAL, GOLD, KELP, LACQUER, PEARL, SEA_L, glowing, lit, metal, only, over, plain, toneAt, vnoise, worn } from '../paint.js';
import { TAU, puppetBoss, ramp } from '../puppet.js';
import { barnacled, barnacles, clears, coral, coralled, pointed, scuttle, strand } from '../reef.js';

/**
 * Knuckles, the Reef Boxer: a mantis shrimp, undefeated, in a sport with nobody else in it. Two clubs that go faster than the water can get out of the way,
 * eyes that look two ways at once and like neither, a coat in every colour there is down there and a few it made up. The belt is real. The bell is in its head.
 */
const { abs, cos, floor, PI, sin } = Math;
const [L, SEA, BONEY, CORALY] = [GIDRA_LOOKS.coldlight, GIDRA_LOOKS.tide, GIDRA_LOOKS.bone, GIDRA_LOOKS.coral];
const MALACHITE = [0x03100c, 0x082219, 0x0e3a2a, 0x185a40, 0x2c8260, 0x66b890];
const COBALT = [0x050a1e, 0x0a1638, 0x102a5c, 0x1c4684, 0x3a70ac, 0x7cabd2];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
/** What it walks on, front to back: [how far along, how wide, how long a knee]. */
const LEGS = [[3, 13, 9.4], [-3, 14.4, 10], [-9, 13.4, 9.6]];
const FEET = LEGS.flatMap(([z, w], i) => [['L', 1], ['R', -1]].map(([n, s]) => [`hip${i}${n}`, `knee${i}${n}`, `toe${i}${n}`, [s * w, 1.2, z]]));
/** And the rest of it behind: rings of plate, each a bit narrower, [z, height, half width]. */
const RINGS = [[-10, 14.4, 8], [-16, 13.6, 7.8], [-22, 12.4, 7.3], [-28, 11, 6.7], [-34, 9.6, 6]];
const joints = {
  body: [null, [0, 15, -3]],
  torso: ['body', [0, 17, 1]],
  chest: ['torso', [0, 25, 2.4]],
  head: ['chest', [0, 34.6, 4]],
  'eye*': ['head', [2.4, 39.6, 8]],
  'scale*': ['head', [3.6, 37, 8]],
  'feeler*': ['head', [1.5, 38.6, 9.4]],
  mouth: ['head', [0, 34.6, 8]],
  'arm*': ['chest', [7.8, 31.4, 3]],
  'fore*': ['arm*', [12.6, 21.6, 3]],
  'hand*': ['fore*', [13, 11.4, 6.6]],
  belt: ['torso', [0, 19.4, 7]],
  ...Object.fromEntries(LEGS.flatMap(([z, w, k], i) => [[`hip${i}*`, ['body', [5.4, 12, z]]], [`knee${i}*`, [`hip${i}*`, [w - 3, k, z + 1]]], [`toe${i}*`, [`knee${i}*`, [w, 1.2, z]]]])),
  ...Object.fromEntries(RINGS.map(([z, y], i) => [`ring${i}`, [i ? `ring${i - 1}` : 'body', [0, y, z + 2.6]]])),
  fan: ['ring4', [0, 9, -37.4]],
  'blade*': ['fan', [3, 8.6, -38.4]],
};
/** One ring of plate about z: a shell with a lip that laps the next, and spines on the corners. */
const plate = (z, y, w, high = 1) => [
  loft('shell', 'z', [[z - 3.9, 0, y + 0.4, w * 1.04, w * 0.84 * high, w * 0.5], [z - 1.5, 0, y + 0.5, w, w * 0.84 * high, w * 0.56], [z + 2.4, 0, y + 0.3, w * 0.9, w * 0.72 * high, w * 0.52], [z + 3.6, 0, y, w * 0.8, w * 0.6 * high, w * 0.46]], { hard: true }),
  { tag: 'lip', hard: true, d: (x, q, c) => { const r = Math.hypot(x / (w * 1.08), (q - y - 0.4) / (q > y + 0.4 ? w * 0.9 * high : w * 0.52)); return Math.max((abs(r - 1) - 0.05) * w * 0.7, abs(c - z + 3.7) - 0.75, y - 1.4 - q); } },
  ...[-1, 1].map((s) => shard('spike', [s * w * 0.96, y - 1, z - 3.6], [s * 0.5, -0.5, -1], 3.4, 0.8, { n: 4, back: 1 })),
];
const paddles = (z, y, w) => [-1, 1].map((s) => path('paddle', [[s * w * 0.5, y - w * 0.4, z], [s * w * 0.72, y - w * 0.4 - 2.6, z - 1], [s * w * 0.66, y - w * 0.4 - 4.4, z - 2.6]], 1.15, 0.5, { hard: true }));
const pieces = {
  body: { K: 1.6, shapes: [
    loft('shell', 'z', [[-9.4, 0, 14.6, 8, 6.6, 4], [-5, 0, 15, 8.6, 7.4, 4.6], [0, 0, 15.4, 8.4, 8, 4.8], [4, 0, 15.8, 7, 7, 4.4], [6.4, 0, 16, 4.6, 4.4, 3]]), ...LEGS.flatMap(([z]) => [-1, 1].map((s) => ell('joint', [s * 6, 12.4, z], [2.6, 2.3, 2.3]))),
    ...[-7, -1.6].map((z) => ({ tag: 'lip', hard: true, d: (x, y, c) => Math.max((abs(Math.hypot(x / 9, (y - 15) / 7.9) - 1) - 0.05) * 6, abs(c - z) - 0.7, 14 - y) })),
  ] },
  torso: { K: 1.7, shapes: [
    loft('belly', 'y', [[14.6, 0, 1.6, 5.6, 5, 4], [18, 0, 2, 6.6, 5.6, 5], [22, 0, 2.2, 6.8, 5.4, 5.4], [26, 0, 2.6, 6.4, 5, 5]]),
    ...[17.4, 20.4, 23.4].map((y, i) => loft('shell', 'y', [[y - 1.6, 0, 0.6 + i * 0.2, 7.2, -0.6, 6], [y + 1.4, 0, 0.8 + i * 0.2, 6.8, -0.4, 5.6]], { hard: true })),
    // Somebody must have given it that.
    hoop('strap', [0, 19.2, 1.8], 7, 1, 'y', { sq: 0.86, h: 1.6 }),
  ] },
  belt: { K: 2.2, shapes: [
    ell('gold', [0, 19.4, 7.9], [3.6, 2.9, 0.9], { hard: true }), ell('gem', [0, 19.4, 8.7], [1.3, 1.3, 0.8], { hard: true }), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * TAU; return ell('pearl', [sin(a) * 2.5, 19.4 + cos(a) * 2, 8.6], 0.5, { hard: true }); }),
    ...[-1, 1].map((s) => ell('gold', [s * 5.1, 19.4, 6.2], [1.6, 1.9, 0.9], { hard: true })),
  ] },
  chest: { K: 1.7, shapes: [
    loft('belly', 'y', [[23.6, 0, 2.4, 6.2, 4.8, 4.6], [27, 0, 2.6, 7.4, 5.4, 5], [31, 0, 2.8, 7.6, 5.2, 5], [34, 0, 3.2, 5, 4, 4]]), ...[-1, 1].map((s) => ell('belly', [s * 3.4, 29.4, 6.6], [3.5, 2.8, 2.1], { hard: true })),
    loft('shell', 'y', [[24.6, 0, 1, 8, -0.4, 6.4], [28, 0, 1.2, 8.6, 0, 6.8], [32, 0, 1.6, 8.2, 0.4, 6.6], [35.4, 0, 2.4, 5.4, 1, 4.6]], { hard: true }),
    ...[-1, 1].flatMap((s) => [ell('shell', [s * 8.6, 32.6, 2.6], [4.2, 3.6, 4.2], { hard: true }), shard('spike', [s * 11.4, 34, 1.6], [s, 0.8, -0.3], 4.4, 1.1, { n: 4, back: 1 }), shard('spike', [s * 10, 35.4, 0], [s * 0.6, 1, -0.4], 3.6, 0.9, { n: 4, back: 1, turn: 1 })]),
    ...coral('reef', [-3.4, 34, -3.6], [-0.3, 0.8, -1], 6.4, 1, { n: 4, seed: 3 }), ...coral('reef', [2.6, 30, -5.4], [0.4, 0.5, -1], 5, 0.9, { n: 3, seed: 1 }), ...barnacles('barn', [[[3, 34.6, -2.4], [0.3, 1, -0.5], 1.4], [[5.4, 33.6, -2], [0.6, 0.8, -0.5], 1.1], [[-5.6, 28.4, -5], [-0.5, 0.1, -1], 1.5], [[-7.2, 26.4, -3.4], [-1, 0, -0.6], 1.1]]),
    // The towel. It has never been thrown in.
    strand('towel', [3.4, 35.8, 5.6], [5, 25.4, 8.8], 1.5, { face: [0.2, 0.3, 1], wave: 0.35, n: 1, tip: 0.9, thick: 0.5 }), strand('towel', [-3.4, 35.8, 5.6], [-5, 27, 8.6], 1.5, { face: [-0.2, 0.3, 1], wave: 0.35, n: 1, tip: 0.9, thick: 0.5, seed: 1 }), hoop('towel', [0, 35.4, 2.6], 4.5, 1.2, 'y', { sq: 1.05 }),
  ] },
  head: { K: 2, shapes: [
    loft('shell', 'z', [[-1.6, 0, 37, 3.6, 3, 2.6], [2, 0, 37.6, 5, 3.9, 3.2], [6, 0, 37.8, 4.9, 3.4, 3], [9, 0, 37.6, 3.4, 2.2, 2.2], [10.6, 0, 37.8, 1.6, 1.2, 1]], { hard: true }), shard('spike', [0, 39.6, 9.4], [0, 0.24, 1], 4.2, 1.2, { n: 4, back: 2, flat: 0.6 }), ...[-1, 1].flatMap((s) => [ell('cheek', [s * 4, 36, 5.6], [1.9, 2.1, 2.8], { hard: true }), shard('spike', [s * 5, 37.4, 1.6], [s, 0.1, -0.5], 2.8, 0.8, { n: 4, back: 1 })]),
    path('lip', [[-4.2, 39.6, 7], [0, 41.3, 4.4], [4.2, 39.6, 7]], 0.72, 0.72, { hard: true }), ...barnacles('barn', [[[2.6, 41.2, 2.4], [0.4, 1, 0], 1], [[-1, 41.6, 0.6], [-0.2, 1, -0.2], 1.2]]),
  ] },
  // A jaw full of little legs; and the grin is its own.
  mouth: { K: 2.2, shapes: [ell('belly', [0, 34.2, 7.4], [3.2, 1.7, 2.9]), ell('maw', [0, 35.2, 9.4], [2.4, 0.66, 1.2], { hard: true }), ...[-1.7, -0.6, 0.6, 1.7].map((x) => ell('tooth', [x, 35.3, 10.1 - abs(x) * 0.3], [0.45, 0.62, 0.44], { hard: true })), ...[-1, 1].flatMap((s) => [0, 1].map((i) => path('joint', [[s * (1.8 + i), 33.6, 9], [s * (2.6 + i), 31.6, 10.6], [s * (1.6 + i * 0.7), 30.2, 10.8]], 0.6, 0.34, { hard: true })))] },
  'eye*': { K: 2.4, shapes: [path('stalk', [[2.4, 39.2, 7.8], [3.4, 43, 9]], 0.95, 0.8, { hard: true }), ell('ball', [3.8, 45, 9.4], [2.5, 2.2, 2.2], { hard: true }), { tag: 'pupil', hard: true, d: (x, y, z) => Math.max(Math.hypot((x - 3.8) / 2.62, (y - 45) / 2.32, (z - 9.4) / 2.34) * 2.2 - 2.2, abs(y - 45) - 0.42, 9.6 - z) }] },
  'scale*': [ell('paddle', [8.2, 39.6, 9], [1, 3.4, 2.2], { rot: [0.3, 0, -0.9], hard: true }), path('joint', [[3.4, 37, 8], [6.4, 38.4, 8.8]], 0.85, 0.75, { hard: true })],
  'feeler*': [path('feeler', [[1.4, 38.4, 9.2], [3, 44.4, 14], [6, 50, 14], [9.4, 53.4, 10]], 0.6, 0.3, { hard: true }), path('feeler', [[1.2, 38, 9.4], [2, 41, 15.4], [4.4, 43, 20]], 0.55, 0.3, { hard: true })],
  'arm*': [path('joint', [[7.8, 31.4, 3], [12.6, 21.6, 3]], 2.3, 2.5), loft('limb', 'y', [[21.8, 12.4, 3, 2.9, 2.9, 2.9], [25, 11, 3, 3.2, 3.3, 3.2], [28.6, 9.2, 3, 2.8, 3, 3]], { hard: true })],
  'fore*': { K: 1.9, shapes: [
    path('limb', [[12.6, 21.8, 2.8], [13, 12.4, 6]], 2.5, 2.1), ell('joint', [12.6, 21.8, 2.6], [2.9, 2.7, 2.9], { hard: true }), shard('spike', [12.7, 22.4, 0.6], [0.1, 0.4, -1], 4.6, 1.2, { n: 4, back: 1 }), ...[19.4, 16.4].map((y, i) => shard('spike', [15, y, 3.8 + i], [1, 0.1, 0], 2.4, 0.7, { n: 4, back: 1 })),
    // Tape.
    ...[14.6, 13.2, 11.8].map((y) => hoop('tape', [13, y, 5.2 + (14.6 - y) * 0.35], 2.5, 0.8, 'y')),
  ] },
  'hand*': { K: 1.9, shapes: [
    ell('club', [13.1, 6.6, 8.6], [4.5, 5.2, 4.7]), ell('club', [13.1, 4.4, 10.4], [3.9, 3.8, 3.9]), ell('knuckle', [13.1, 2, 11.4], [3.2, 1.9, 3], { hard: true }), ell('cuff', [13, 10.6, 6.9], [3.3, 1.3, 3.3], { hard: true }),
    // The finger it keeps folded. It is a spear; it thinks spears are for the other sort of shrimp.
    path('spike', [[10.4, 8.4, 9.8], [9.2, 5, 12.6], [10.2, 2.2, 14]], 1.05, 0.5, { hard: true }), ...[0, 1, 2].map((i) => path('lace', [[11.8, 9 - i * 1.5, 13 + i * 0.6], [14.4, 8.5 - i * 1.5, 13.1 + i * 0.6]], 0.44, 0.44, { hard: true })),
  ] },
  ...Object.fromEntries(LEGS.flatMap(([z, w, k], i) => [
    [`hip${i}*`, [path('limb', [[5.4, 12, z], [w - 3, k, z + 1]], 1.7, 1.25, { hard: true })]], [`knee${i}*`, [ell('joint', [w - 3, k, z + 1], 1.55, { hard: true }), path('limb', [[w - 3, k, z + 1], [w, 1.6, z]], 1.3, 0.7, { hard: true })]], [`toe${i}*`, [shard('claw', [w, 1.9, z], [0.3, -0.3, 1], 2.8, 0.85, { n: 4, back: 1.2 })]],
  ])),
  ...Object.fromEntries(RINGS.map(([z, y, w], i) => [`ring${i}`, { K: 1.6, shapes: [...plate(z, y, w, 1 - i * 0.05), ...paddles(z, y, w), ...(i === 1 ? coral('reef', [2.4, y + 6.2, z], [0.4, 1, -0.3], 5, 0.9, { n: 3, seed: 5 }) : []), ...(i === 2 ? barnacles('barn', [[[-3, y + 5.2, z], [-0.5, 1, 0], 1.4], [[-4.8, y + 4, z + 1.2], [-1, 0.8, 0], 1.1]]) : [])] }])),
  fan: { K: 1.8, shapes: [loft('shell', 'z', [[-46, 0, 8.4, 3.2, 1.4, 1], [-42, 0, 8.8, 5, 2.4, 1.6], [-37, 0, 9.4, 5.2, 3.6, 2.4]], { hard: true }), path('lip', [[0, 11.8, -37.6], [0, 11.4, -42], [0, 9.8, -46.6]], 0.8, 0.6, { hard: true }), ...[-2.6, 0, 2.6].map((x) => shard('spike', [x, 8.6, -45.4], [x * 0.14, 0, -1], 3.4, 0.9, { n: 4, back: 1 }))] },
  'blade*': { K: 1.8, shapes: (() => { const c = [3.4, 8.8, -38.6]; const r = [[5.4, 8.6, -50.4], [9.6, 8.4, -49.4], [13, 8.2, -46.4], [14.8, 8, -42.2]]; return [...r.map((p) => path('spike', [c, p], 0.95, 0.55, { hard: true })), ...r.slice(1).map((p, i) => web('fan', c, r[i], c, p, 0.6, { dip: 0.12 }))]; })() },
};
/** Green, and blotched; blue down the sides of it, and a rim of fire. */
const coat = (q) => {
  const n = vnoise(q.x / 2.6, q.y / 2.6, q.z / 2.6, 33);
  const s = lit(q, -0.02, { base: 0.42, top: 0.26, front: 0.1, fold: 0.5, mottle: 0.1 });
  if (n > 0.72) return toneAt(COBALT, s + 0.08);
  return toneAt(MALACHITE, n < 0.24 ? s + 0.24 : s);
};
const fanned = (q) => { const t = q.shape.at ? q.shape.at(q.x, q.y, q.z).t : 0.5; return t > 0.86 ? CORAL[3] : t > 0.68 ? GOLD[3] : t > 0.58 ? COBALT[0] : toneAt(COBALT, 0.3 + t * 0.5 + (floor(t * 14) % 2 ? 0.1 : 0)); };
const paint = {
  shell: coat, lip: plain(CORAL, 0.04), spike: pointed(CORAL, 0.02), joint: plain(COBALT, 0.06), limb: over((q) => vnoise(q.x / 1.6, q.y / 1.6, q.z / 1.6, 9) > 0.68, plain(GOLD, 0), plain(COBALT, -0.06)), paddle: (q) => toneAt(q.ny > 0.3 ? GOLD : LACQUER, lit(q, 0.06)), cheek: plain(COBALT, 0.1),
  belly: over((q) => abs((q.y * 0.52) % 1) < 0.16, plain(GOLD, -0.24), plain(BONE, -0.14)), maw: only(0x140608), tooth: only(0xe0d8c0), stalk: plain(CORAL, 0), ball: (q) => toneAt(AQUA_L.slice(0, 4), 0.1 + 0.3 * q.ny + 0.26 * q.nz + (floor(q.y * 1.6 + q.x) % 2 ? 0.1 : 0)), pupil: only(0x08060c), feeler: pointed(LACQUER, 0.1),
  club: (q) => { const n = vnoise(q.x / 3, q.y / 3, q.z / 3, 17); return toneAt(LACQUER, lit(q, n > 0.66 ? 0.12 : -0.06, { base: 0.5, top: 0.16, front: 0.2, fold: 0.4, mottle: 0.06 })); }, knuckle: worn(PEARL, -0.06), cuff: plain(GOLD, 0), lace: only(0xd8d0b8), tape: plain(BONE, 0.06), claw: pointed(BONE, 0),
  strap: worn(LACQUER, -0.3), gold: metal(GOLD, 0.1), gem: glowing(SEA_L, 0.1), pearl: plain(PEARL, 0.2), towel: over((q) => abs(q.y - 27.6) < 0.7, plain(LACQUER, 0.06), plain(BONE, 0)), reef: coralled(CORAL, 0.06), barn: barnacled(BONE), fan: fanned, kelp: plain(KELP, 0.1),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
const clubOf = (m, id) => m.model.parts[id].localToWorld(V.set(0, -0.34, 0.16)).clone();
const GUARD = { 'handL>': [7, 29, 13], 'handR>': [-8, 26.6, 10] };
/** All of its tail at once: up (`x`), and round (`y`). */
const tail = (x, y = 0, last = x) => ({ ring0: [x * 0.4, y, 0], ring1: [x, y, 0], ring2: [x, y, 0], ring3: [x, y, 0], ring4: [x, y, 0], fan: [last, y, 0] });
const CURLED = Object.fromEntries(LEGS.flatMap((_, i) => [[`hip${i}*`, [0, 0, 0.5]], [`knee${i}*`, [0, 0, -1.3 - 0.2 * i]]]));
const moves = {
  // You will have seen the first one. Nobody has seen the second.
  onetwo: {
    wind: 0.7,
    rows: [
      [-0.7, null], [-0.36, { ...GUARD, up: -0.16, turn: -0.24, torso: [0, -0.2, 0], chest: [0.1, -0.2, 0], 'handR>': [-10, 30, 2], head: [0, 0.3, 0] }, 'io'],
      [-0.2, { ...GUARD, up: -0.16, turn: -0.3, torso: [0, -0.3, 0], chest: [0.1, -0.24, 0], 'handL>': [5.4, 32, 12], 'handR>': [-11, 30, 0], head: [0, 0.4, 0] }, 'out'],
      [-0.13, { ...GUARD, up: -0.1, fwd: 0.24, turn: -0.25, torso: [0.1, -0.2, 0], chest: [0.1, -0.25, 0], 'handL>': [14, 31, 18.5], 'handR>': [-11, 30, -2], head: [0, 0.4, 0] }, 'snap'],
      [-0.05, { ...GUARD, up: -0.14, fwd: 0.24, turn: -0.2, torso: [0.06, -0.2, 0], chest: [0.1, -0.2, 0], 'handL>': [5, 30, 12], 'handR>': [-11, 30, -3], head: [0, 0.4, 0] }, 'out'],
      [0, { ...GUARD, up: -0.16, fwd: 0.66, turn: 0.3, pitch: 0.1, torso: [0.16, 0.25, 0], chest: [0.16, 0.3, 0], 'handL>': [7, 31, 7], 'handR>': [-18, 28, 16.5], head: [-0.2, -0.5, 0], ...tail(0.1, 0.06) }, 'snap'],
      [0.12, { ...GUARD, up: -0.18, fwd: 0.66, turn: 0.32, pitch: 0.1, torso: [0.16, 0.25, 0], chest: [0.16, 0.3, 0], 'handL>': [7, 31, 7], 'handR>': [-18, 28, 16.5], head: [-0.2, -0.5, 0], shake: 0.03, ...tail(0.1, 0.06) }],
      [0.32, { ...GUARD, up: -0.1, fwd: 0.2 }, 'out'], [0.7, null, 'io'],
    ],
  },
  // So fast that the sea boils where it was; and it is the sea that hits you.
  cavitation: {
    wind: 0.9,
    rows: [
      [-0.9, null], [-0.5, { up: -0.3, turn: -0.5, torso: [0, -0.4, 0], chest: [0, -0.5, 0], head: [0, 0.9, 0], 'handL>': [6, 33, 15], 'handR>': [-15, 26, -6], ...tail(0.1, -0.08) }, 'io'],
      [-0.1, { up: -0.36, fwd: -0.2, turn: -0.7, torso: [0, -0.5, 0], chest: [-0.06, -0.6, 0], head: [0, 1.2, 0], 'handL>': [6, 33, 16], 'handR>': [-15, 24, -9], glow: 0.9, shake: 0.03, ...tail(0.14, -0.12) }, 'out'],
      [0, { up: -0.2, fwd: 0.56, turn: 0.35, pitch: 0.06, torso: [0.1, 0.25, 0], chest: [0.1, 0.35, 0], head: [-0.1, -0.6, 0], 'handL>': [13, 27, -2], 'handR>': [-20, 31, 16], glow: 1.6, ...tail(-0.06, 0.1) }, 'snap'],
      [0.1, { up: -0.2, fwd: 0.4, turn: 0.35, pitch: 0, torso: [0, 0.25, 0], chest: [0, 0.35, 0], head: [-0.1, -0.6, 0], 'handL>': [13, 27, -2], 'handR>': [-19.6, 33, 15], glow: 0.9, shake: 0.05, ...tail(-0.06, 0.1) }, 'out'],
      [0.44, { up: -0.16, fwd: 0.3, turn: 0.3, torso: [0, 0.2, 0], chest: [0, 0.3, 0], head: [-0.1, -0.5, 0], 'handL>': [12, 28, 0], 'handR>': [-17, 32, 16], glow: 0.3 }], [0.9, null, 'io'],
    ],
  },
  // Under, and in, and up into the ribs, if you have them.
  bodyblow: {
    wind: 1,
    rows: [
      [-1, null], [-0.66, { ...GUARD, side: 0.3, roll: -0.2, up: -0.26, chest: [0.2, 0, 0.1], 'handL>': [5, 33, 11], 'handR>': [-5, 33, 11] }, 'io'], [-0.38, { ...GUARD, side: -0.3, roll: 0.2, up: -0.3, chest: [0.24, 0, -0.1], 'handL>': [5, 33, 11], 'handR>': [-5, 33, 11] }, 'io'],
      [-0.14, { ...GUARD, up: -0.34, pitch: 0.24, turn: 0.4, torso: [0.1, 0.34, 0], chest: [0.3, 0.3, 0], head: [-0.4, -0.5, 0], 'handL>': [13, 17, 0], 'handR>': [-4, 33, 10], gone: 0.1, ...tail(0.14) }, 'io'],
      [0, { up: 0.12, pitch: -0.2, turn: -0.25, torso: [-0.1, -0.25, 0], chest: [-0.2, -0.25, 0], head: [0.1, 0.4, 0], 'handL>': [15, 36, 15], 'handR>': [-8, 31, 7], gone: 1, glow: 0.5, ...tail(-0.1) }, 'in'],
      [0.12, { up: 0.24, pitch: -0.24, turn: -0.3, torso: [-0.14, -0.25, 0], chest: [-0.24, -0.25, 0], head: [0.1, 0.4, 0], 'handL>': [12, 47, 10], 'handR>': [-8, 31, 7], gone: 1, ...tail(-0.14) }, 'out'],
      [0.4, { up: -0.1, chest: [0.1, 0, 0], ...GUARD, gone: 1 }, 'io'], [0.85, null, 'io'],
    ],
  },
  // Excuse its back.
  tailfan: {
    wind: 1,
    rows: [
      [-1, null], [-0.6, { ...GUARD, up: -0.14, turn: 0.3, chest: [0.1, 0.5, 0], head: [0, 0.4, 0], ...tail(0.2, 0.12) }, 'io'], [-0.44, { ...GUARD, up: 0.2, spin: -PI * 0.34, pitch: 0.16, chest: [0.1, 0, 0], ...tail(0.4, 0.16, 0.4) }, 'io'],
      [-0.26, { ...GUARD, up: 0.24, spin: -PI * 0.7, pitch: 0.34, torso: [0.1, 0, 0], chest: [0.1, -0.5, 0], head: [0, -0.7, 0], ...tail(0.5, 0.2, 0.4), 'blade*': [0, 0.3, 0] }, 'io'], [-0.1, { ...GUARD, up: 0.1, spin: -PI * 0.9, pitch: 0.36, torso: [0.1, 0, 0], chest: [0.1, -0.5, 0], head: [0, -0.7, 0], ...tail(0.56, 0.2, 0.4), 'blade*': [0, 0.3, 0] }],
      [0, { ...GUARD, up: -0.1, spin: -PI, pitch: -0.06, torso: [-0.1, 0, 0], chest: [-0.1, -0.4, 0], head: [0, -0.9, 0], ...tail(0.04, -0.06, -0.04), 'blade*': [0, 0.5, 0], shake: 0.03 }, 'in'],
      [0.16, { ...GUARD, up: -0.08, spin: -PI * 1.04, pitch: -0.04, chest: [-0.1, -0.5, 0], head: [0, -0.9, 0], ...tail(0.06, -0.24, 0), 'blade*': [0, 0.5, 0] }, 'out'], [0.34, { ...GUARD, up: -0.04, spin: -PI * 1.1, chest: [0, -0.5, 0], head: [0, -0.6, 0], ...tail(0.08, 0.1, 0.1), 'blade*': [0, 0.2, 0] }, 'io'],
      [0.56, { ...GUARD, up: 0.1, spin: -PI * 1.4, chest: [0, -0.4, 0], ...tail(0.2, 0.1, 0.2) }, 'io'], [0.76, { ...GUARD, up: 0.1, spin: -PI * 1.74, ...tail(0.14, 0.06, 0.1) }, 'lin'], [0.95, { spin: -TAU }, 'io'],
    ],
  },
  // Ding.
  roundbell: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.6, { up: -0.2, chest: [-0.1, 0, 0], head: [-0.2, 0, 0], 'handL>': [21, 33, 4], 'handR>': [-21, 33, 4], ...tail(0.1) }, 'io'],
      [-0.2, { up: 0.26, pitch: -0.2, torso: [-0.1, 0, 0], chest: [-0.2, 0, 0], head: [-0.3, 0, 0], 'handL>': [22, 42, 0], 'handR>': [-22, 42, 0], glow: 0.7, ...tail(0.3), 'feeler*': [-0.3, 0, 0] }, 'io'],
      [0, { up: -0.2, pitch: 0.1, torso: [0.1, 0, 0], chest: [0.2, 0, 0], head: [0, 0, 0], 'handL>': [5.4, 35, 17], 'handR>': [-5.4, 35, 17], glow: 1.5, sq: 0.3, ...tail(-0.04), 'feeler*': [0.5, 0, 0], shake: 0.04 }, 'in'],
      [0.1, { up: -0.1, chest: [0, 0, 0], head: [0, 0, 0], 'handL>': [11, 36, 15], 'handR>': [-11, 36, 15], glow: 0.8, shake: 0.05 }, 'out'], [0.24, { up: -0.16, chest: [0.16, 0, 0], head: [0.1, 0, 0], 'handL>': [5.4, 34, 17], 'handR>': [-5.4, 34, 17], glow: 1.2, shake: 0.03 }, 'in'],
      [0.44, { chest: [0, 0, 0], 'handL>': [13, 33, 12], 'handR>': [-13, 33, 12], glow: 0.4 }, 'out'], [0.95, null, 'io'],
    ],
  },
};
const jab = (t, id, x) => [[t, { ...GUARD, up: -0.1, chest: [0.1, 0, 0] }, 'io'], [t + 0.08, { ...GUARD, up: -0.08, fwd: 0.1, chest: [0.1, -0.4 * x, 0], head: [0, 0.3 * x, 0], [`hand${id}>`]: [x * 9, 32, 21] }, 'snap'], [t + 0.24, { ...GUARD, up: -0.04, chest: [0.1, 0, 0] }, 'out']];
const habits = [
  // Jab, jab, cross. The crowd, which is a crab, goes wild.
  ['spars', [[0.3, null], ...jab(0.8, 'L', 1), ...jab(1.16, 'L', 1), ...jab(1.5, 'R', -1), [2.1, { ...GUARD, side: 0.24, roll: -0.16, up: -0.2 }, 'io'], [2.5, { ...GUARD, side: -0.24, roll: 0.16, up: -0.2 }, 'io'], ...jab(2.8, 'R', -1), [3.7, null, 'io']]],
  // And still.
  ['poses', [[0.3, null], [1, { up: 0.06, chest: [-0.24, 0, 0], head: [-0.2, 0.3, 0], 'handL>': [17, 44, 4], 'handR>': [-17, 44, 4], ...tail(0.2) }, 'io'], [1.8, { up: 0.1, chest: [-0.28, 0.2, 0], head: [-0.2, 0.5, 0], 'handL>': [14, 45, 6], 'handR>': [-14, 45, 6], ...tail(0.24), 'blade*': [0, 0.3, 0] }, 'io'], [2.6, { up: 0.1, chest: [-0.28, -0.2, 0], head: [-0.2, -0.5, 0], 'handL>': [14, 45, 6], 'handR>': [-14, 45, 6], ...tail(0.24), 'blade*': [0, 0.3, 0] }, 'io'], [3.5, null, 'io']]],
  // It polishes an eye. Then the other, which was watching.
  ['polishes', [[0.3, null], [0.9, { 'handL>': [6.6, 38, 15.6], head: [0.14, 0.2, 0.1], eyeL: [0.4, 0, -0.2], eyeR: [0, 0.6, 0.3] }, 'io'], ...[1.1, 1.3, 1.5, 1.7].map((t, i) => [t, { 'handL>': [6.6 + (i % 2 ? 0.8 : -0.8), 38.6, 15.6], head: [0.14, 0.2, 0.1], eyeL: [0.4, 0, -0.1 - 0.2 * (i % 2)], eyeR: [0, 0.6, 0.3] }, 'io']), [2.2, { 'handR>': [-6.6, 38, 15.6], head: [0.14, -0.2, -0.1], eyeR: [0.4, 0, 0.2], eyeL: [0, -0.6, -0.3] }, 'io'], ...[2.4, 2.6, 2.8].map((t, i) => [t, { 'handR>': [-6.6 + (i % 2 ? 0.8 : -0.8), 38.6, 15.6], head: [0.14, -0.2, -0.1], eyeR: [0.4, 0, 0.1 + 0.2 * (i % 2)], eyeL: [0, -0.6, -0.3] }, 'io']), [3.6, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.8, joints, pieces, paint, bounds: [-22, 22, -1, 58, -56, 26],
  chains: [{ joints: ['ring0', 'ring1', 'ring2', 'ring3', 'ring4', 'fan'], sway: 0.05, lift: 0.03, lag: 0.5, weight: 0.16, stiff: 60 }, { joints: ['feelerL'], sway: 0.1, lift: 0.14, rate: 2.2, stiff: 30, damp: 3, trail: 0.2, jolt: 1 }, { joints: ['feelerR'], sway: 0.1, lift: 0.14, rate: 1.9, stiff: 30, damp: 3, trail: 0.2, jolt: 1 }, { joints: ['bladeL'], sway: 0.05 }, { joints: ['bladeR'], sway: 0.05 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'hand*', swing: 1, pole: [1, -0.9, -0.3] }],
  neck: [['chest', 0.3], ['head', 0.5]],
  gait: { lean: 0.6, pace: 1.4 },
  stand: { 'handL>': [11, 22.6, 12], 'handR>': [-11, 22.6, 12], chest: [0.04, 0, 0], ...tail(0.03, 0, 0.1) },
  hunt: { ...GUARD, chest: [0.16, -0.16, 0], head: [-0.06, 0.16, 0], up: -0.08, ...tail(0.08, 0, 0.2) },
  moves, habits,
  /** It never stands still, its eyes never agree, and a hunter in front of it has it up on its toes. */
  tick(m, dt, k) {
    const { p, t } = k;
    scuttle(m, dt, k, FEET, 0.05);
    if (k.dead) return;
    const on = k.move ? 0 : 1 - m.pup.calm;
    p.torso.position.y += 0.05 * on * abs(sin(t * 5.4));
    p.torso.rotation.z += 0.09 * on * sin(t * 2.7);
    p.chest.rotation.z += 0.07 * on * sin(t * 2.7 + 0.6);
    for (const [id, w, c] of [['eyeL', 1.1, 0], ['eyeR', 0.83, 2]]) { p[id].rotation.y += 0.5 * sin(t * w + c + 1.4 * sin(t * 0.37 + c)); p[id].rotation.x += 0.26 * sin(t * w * 1.3 + c); }
    clears(m, 0.05, [['ring4', [0, -5.4, -4], -14], ['fan', [0, -2, -10], -14], ['bladeL', [9, -1, -8], 0], ['bladeR', [-9, -1, -8], 0], ['ring2', [0, -6.4, -2], 0]]);
  },
  light: { dead: 0.9 },
  dies: {
    gone: 3, falls: 0.9,
    rows: [
      [0, null], [0.12, { chest: [-0.3, 0.5, 0], head: [-0.4, 0.9, 0.3], 'handL>': [14, 27, 8], 'handR>': [-14, 26, 6], shake: 0.06 }, 'snap'], [0.5, { side: 0.2, roll: -0.16, chest: [0.1, 0.1, 0.2], head: [0.2, 0.3, 0.3], 'handL>': [13, 19, 9], 'handR>': [-13, 18, 8] }, 'io'],
      [0.86, { side: -0.24, roll: 0.2, chest: [0.1, -0.1, -0.24], head: [0.2, -0.3, -0.3], 'handL>': [13, 20, 10], 'handR>': [-13, 18, 7], ...tail(0.1) }, 'io'], [1.16, { side: -0.1, pitch: -0.14, chest: [-0.24, 0, 0], head: [-0.4, 0, 0.1], 'handL>': [14, 20, 4], 'handR>': [-14, 20, 4], ...tail(0.2) }, 'io'],
      // Out on its feet; and then just out.
      [1.56, { up: -0.3, roll: 1.5, free: 1, chest: [-0.2, 0, 0.1], head: [-0.2, 0, 0.2], 'handL>': [17, 36, 4], 'handR>': [-12, 40, 8], ...tail(-0.1), ...CURLED, glow: 0 }, 'in'],
      [1.74, { up: -0.24, roll: 1.44, free: 1, chest: [-0.2, 0, 0.06], head: [-0.2, 0, 0.1], 'handL>': [17, 37, 4], 'handR>': [-12, 41, 8], ...tail(-0.06), ...CURLED, glow: -0.3 }, 'out'],
      [2, { up: -0.3, roll: 1.54, free: 1, chest: [-0.2, 0, 0.14], head: [-0.2, 0, 0.24], 'handL>': [17, 35, 5], 'handR>': [-12, 40, 8], ...tail(-0.08), ...CURLED, glow: -0.6 }, 'in'],
    ],
    balls: [['body', 0, 0, 0, 7.6], ['chest', 0, 4, 0, 7], ['head', 0, 3, 3, 4.6], ['handL', 0, -5, 3, 4.6], ['handR', 0, -5, 3, 4.6], ['ring2', 0, 0, -3, 6], ['fan', 0, 0, -4, 3]],
    then(m, u, { fl }) {
      const g = m.game;
      if (u > 1.5 && !fl.down) { fl.down = true; boom(g, SEA, m.x, m.y, m.z, 4, { k: 0.9 }); thud(g, 40, 130, 0.3); for (let n = 0; n < 3; n++) later(g, 0.5 + n * 0.32, () => { tone(g, 1046, 0.9, 'sine', 0.14, -4); tone(g, 1568, 0.6, 'sine', 0.06, -4); }); }
    },
  },
  strikers: [['handL', 'claw'], ['handR', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('reefboxer', SPEC, {
  look: SEA, rageText: 'Eye of the sea tiger!', height: 2.9, flare: [0.1, 0.5, 0.5],
  tones: { onetwo: [300, 0.4, 'square'], cavitation: [520, 0.8, 'sawtooth'], bodyblow: [170, 0.7, 'sawtooth'], tailfan: [140, 0.7, 'triangle'], roundbell: [1046, 1.1, 'sine'] },
  live(m, i) {
    if (i.wind === 'cavitation') { const c = clubOf(m, 'handR'); gather(m, L, c, { rate: 44, r: 2.4 }); rise(m, SEA, c, { rate: 30, r: 0.5, up: 1.6, size: 0.12, key: 'bubbles' }); }
    if (i.wind === 'roundbell') for (const id of ['handL', 'handR']) rise(m, L, clubOf(m, id), { rate: 14, r: 0.5, up: 1, size: 0.1, key: id });
    if (i.hit === 'bodyblow' && i.at < 0.2) rise(m, SEA, i.point(0.4, 0.3), { rate: 60, r: 1, up: 3, size: 0.14, g: 7, key: 'splash' });
  },
  strikes: {
    onetwo(m, { g, marks: [q], yaw, sfx, shake }) {
      const at = (k, s) => [q.x + sin(yaw) * k + cos(yaw) * s, q.z + cos(yaw) * k - sin(yaw) * s];
      const [ax, az] = at(-0.6, 1);
      boom(g, CORALY, ax, q.y, az, q.r * 0.6, { k: 0.5, crack: false });
      later(g, 0.06, () => { boom(g, SEA, q.x, q.y, q.z, q.r, { k: 0.9 }); g.vfx.ring(q.x, q.y + 1.6, q.z, { color: L.hi, r0: 0.2, r1: q.r, life: 0.24, thick: 0.3 }); thud(g, 64, 300, 0.26); });
      sfx(700, 0.07, 'square', 0.1, -300);
      shake(0.55);
    },
    cavitation(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const c = clubOf(m, 'handR');
      beam(g, L, c, { x: x + sin(yaw) * s.l, y: y + 1, z: z + cos(yaw) * s.l }, 1.5, 0.16);
      lane(g, SEA, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.1, k: 0.6 });
      // And then the hole it made falls in.
      for (let n = 1; n < 7; n++) later(g, 0.12 + n * 0.035, () => { const d = (n / 6) * (s.l - 1.4); const [ex, ez] = [x + sin(yaw) * d, z + cos(yaw) * d]; g.vfx.ring(ex, y + 1, ez, { color: L.hi, r0: s.w * 0.7, r1: 0.1, life: 0.2, thick: 0.3 }); boom(g, L, ex, y, ez, s.w * 0.5, { k: 0.5, crack: n % 2 === 0, light: 2 }); });
      sfx(1400, 0.1, 'square', 0.12, -1100);
      later(g, 0.14, () => { thud(g, 42, 260, 0.34); shake(0.6); });
      shake(0.5);
    },
    bodyblow(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, SEA, q.x, q.y, q.z, q.r, { k: 1 });
      boom(g, BONEY, q.x, q.y, q.z, q.r * 0.55, { k: 0.8 });
      g.vfx.prism(q.x, q.y, q.z, { color: SEA.hue, core: SEA.hi, w: q.r * 0.5, h: 7, rise: 0.05, hold: 0.08, fall: 0.3, taper: 0.5, alpha: 0.7, kind: 'light' });
      edge(g, CORALY, q.x - sin(yaw) * 2, q.y + 1.8, q.z - cos(yaw) * 2, yaw, 3, { sweep: 1.6, thick: 1 });
      thud(g, 44, 210, 0.34);
      sfx(240, 0.24, 'sawtooth', 0.12, 260);
      shake(0.85);
    },
    tailfan(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.04 * n, () => { lane(g, SEA, x, y, z, a, 1.6, s.l, s.w, { secs: 0.26, k: 0.6 }); edge(g, CORALY, x, y + 0.8, z, a, 6 + n, { sweep: 1, thick: 1.4 }); }));
      boom(g, BONEY, x + sin(yaw) * 3.4, y, z + cos(yaw) * 3.4, 2.6, { k: 0.8 });
      thud(g, 52, 170, 0.28);
      sfx(520, 0.26, 'sawtooth', 0.07, -400);
      shake(0.6);
    },
    roundbell(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const c = { x: x + sin(yaw) * 2, y: y + 3.4, z: z + cos(yaw) * 2 };
      for (const n of [0, 1]) later(g, n * 0.24, () => { g.vfx.ring(c.x, c.y, c.z, { color: L.hi, r0: 0.3, r1: 6, life: 0.4, thick: 0.2 }); g.vfx.flash?.(c.x, c.y, c.z, { color: L.hi, size: 1.6, life: 0.14 }); sfx(1046, 1.1, 'sine', 0.16, -3); sfx(1568, 0.8, 'sine', 0.08, -3); sfx(2637, 0.4, 'sine', 0.03, 0); });
      ringOf(g, SEA, x, y, z, s.r0, s.r, { secs: 0.22, n: 12, k: 0.5 });
      later(g, 0.24, () => ringOf(g, L, x, y, z, s.r0, s.r, { secs: 0.2, n: 7, k: 0.3, heave: false }));
      scatter(g, c.x, c.y, c.z, CORALY.chips, 12, 6, 0.12, 0.7, 8, 2);
      chime(g, 1046, 0.05, 2);
      shake(0.6);
    },
  },
});
