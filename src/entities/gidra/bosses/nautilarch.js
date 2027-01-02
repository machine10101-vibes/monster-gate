import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, loft, path } from '../../giantForm.js';
import { boom, chime, drip, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { geyser } from '../../impactFx.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BONE, CORAL, GOLD, GUM, KELP, PEARL, RUST, SEA_L, SHELL, clamp01, glowing, lit, metal, only, over, plain, toneAt, vnoise, worn } from '../paint.js';
import { TAU, puppetBoss, ramp } from '../puppet.js';
import { barnacled, barnacles, clears, coral, coralled, scuttle, slimed, strand } from '../reef.js';

/**
 * The Old Nautilarch: it was here before the cathedral, and before the thing the cathedral is in. Every year of that is a stripe on its shell. It wears the crown of
 * some king who came down to ask it a question, and it would have answered him, only it likes to think a while first. It does not care to be hurried.
 */
const KIT = GRAND_KITS.nautilarch.kit;
const { abs, atan2, cos, exp, floor, hypot, log, max, min, PI, sin } = Math;
const [L, SEA, INK, BONEY] = [GIDRA_LOOKS.coldlight, GIDRA_LOOKS.tide, GIDRA_LOOKS.ink, GIDRA_LOOKS.bone];
const FLESH = [0x12070c, 0x260f1a, 0x42202e, 0x643446, 0x925a68, 0xcc9ea0];

/** The two colours of its house. */
const FLAME = [0x1a0a06, 0x3a140a, 0x642410, 0x8c381a, 0xb05a30, 0xd08a58];
const CREAM = [0x38302a, 0x5e5346, 0x877a66, 0xac9f88, 0xccc1aa, 0xe8e0cc];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
/** The shell, coiled about (0, 34, -5) in the plane it swims in: `R` its outermost reach, where it opens; each turn inside that `G` times smaller. */
const [CY, CZ, R, G, END] = [34, -6, 25, 3, -PI / 2 + 0.66];
/** How far along the coil a place is, in turns back from the mouth (0), and how far across the tube of it from its middle. */
const coilAt = (x, y, z) => {
  const r = hypot(y - CY, z - CZ);
  const a = atan2(y - CY, z - CZ);
  let best = null;
  for (let n = 0; n < 4; n++) {
    let back = ((END - a) / TAU) % 1;
    if (back < 0) back += 1;
    back += n;
    const out = R * exp(-log(G) * back);
    const [mid, half] = [out * (1 + 1 / G) * 0.5, out * (1 - 1 / G) * 0.5 * 1.34];
    const d = (hypot(x / (half * 1.3), (r - mid) / half) - 1) * half;
    if (!best || d < best.d) best = { d, back, across: (r - mid) / half, half };
  }
  return best;
};
const CRAWL = [[6, 17, 20], [12, 15, 11.6], [14.6, 14.6, 1.6], [10.4, 14.6, -8]];
const WHIPS = { a: [[4, 16.4, 15], [6.4, 11.4, 21], [8, 8.6, 27], [9, 9, 33], [8, 12.4, 38]], b: [[7.6, 17, 12.4], [13, 13, 17], [17.6, 10, 21.4], [21.4, 10, 26], [23, 13.4, 30.4]] };
const joints = {
  body: [null, [0, 22, 0]],
  shell: ['body', [0, 22, -2]],
  head: ['body', [0, 24, 9]],
  'lid*': ['head', [7.6, 27.4, 15.4]],
  siphon: ['head', [0, 15, 12]],
  beak: ['head', [0, 17, 17]],
  feelers1: ['head', [0, 20, 17]],
  'feelers2*': ['head', [5, 19, 15]],
  ...Object.fromEntries(Object.entries(WHIPS).flatMap(([n, p]) => [0, 1, 2, 3].map((i) => [`${n}${i}*`, [i ? `${n}${i - 1}*` : 'head', p[i]]]))),
  ...Object.fromEntries(CRAWL.flatMap(([w, y, z], i) => [[`hip${i}*`, ['body', [w * 0.56, y, z * 0.62 + 2]]], [`knee${i}*`, [`hip${i}*`, [w * 1.02, 8.6, z * 0.9 + 1]]], [`toe${i}*`, [`knee${i}*`, [w * 1.3, 1.5, z * 1.16]]]])),
};
/** A length of arm from `a` to `b`, with its suckers under it. */
const arm = (a, b, r0, r1, n = 3) => [path('arm', [a, b], r0, r1), ...Array.from({ length: n }, (_, i) => { const k = (i + 0.5) / n; const r = r0 + (r1 - r0) * k; return ell('sucker', [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - r * 0.82, a[2] + (b[2] - a[2]) * k], [r * 0.56, r * 0.5, r * 0.56], { hard: true }); })];
const feeler = (p, to, r = 0.85) => path('feeler', [p, [(p[0] + to[0]) / 2 + 0.6, (p[1] + to[1]) / 2 - 1, (p[2] + to[2]) / 2 + 1.4], to], r, r * 0.5, { hard: true });
const onShell = (back, x = 0, out = 1) => { const a = END - back * TAU; const r = R * exp(-log(G) * back) * out; return [x, CY + sin(a) * r, CZ + cos(a) * r]; };
const upFrom = (back, x = 0) => { const a = END - back * TAU; return [x, sin(a), cos(a)]; };
const pieces = {
  shell: { K: 1.2, bounds: [-16, 16, 6, 66, -36, 24], shapes: [
    { tag: 'shell', hard: true, turn: coilAt, d: (x, y, z) => coilAt(x, y, z).d * 0.9 },
    ...[-1, 1].map((s) => ell('navel', [s * 3.4, CY, CZ], [3, 2.4, 2.4], { hard: true })),
    // What has taken it for a rock.
    ...coral('reef', onShell(0.5, 2, 0.98), upFrom(0.5, 0.3), 11, 1.5, { n: 5, seed: 1 }), ...coral('reef', onShell(0.56, -4, 0.94), upFrom(0.56, -0.5), 8, 1.2, { n: 4, seed: 4 }), ...coral('tube', onShell(0.42, 4.6, 0.92), upFrom(0.42, 0.5), 7, 1.1, { n: 4, seed: 2, wide: 0.3 }), ...coral('reef', onShell(0.36, -3, 0.97), upFrom(0.36, -0.3), 6.4, 1.1, { n: 4, seed: 3 }),
    ...barnacles('barn', [[onShell(0.62, 3, 0.96), upFrom(0.62, 0.3), 2], [onShell(0.66, 0.4, 0.99), upFrom(0.66), 1.5], [onShell(0.64, 5.6, 0.9), upFrom(0.64, 0.8), 1.5], [onShell(0.28, 4, 0.95), upFrom(0.28, 0.4), 1.9], [onShell(0.25, 1.4, 0.98), upFrom(0.25), 1.4], [onShell(0.3, -5.4, 0.92), upFrom(0.3, -0.7), 1.7], [onShell(0.22, -3, 0.97), upFrom(0.22, -0.3), 1.3], [onShell(0.7, -4, 0.95), upFrom(0.7, -0.4), 1.6]]),
    strand('kelp', onShell(0.46, -6.6, 0.84), [-12.6, 30, -14], 1.3, { face: [-1, 0, 0], seed: 2, wave: 0.8 }), strand('kelp', onShell(0.52, 6.6, 0.84), [12.6, 31, -9], 1.2, { face: [1, 0, 0], seed: 4, wave: 0.8 }), strand('kelp', onShell(0.4, 0, 0.98), [2, 24, -25.4], 1.3, { face: [0, 0, -1], seed: 1, wave: 0.9 }),
  ] },
  // All of it that is not shell, where it goes in.
  body: { K: 1.25, shapes: [ell('flesh', [0, 21, 6], [10.6, 8, 9.6]), ell('flesh', [0, 17, 4], [9.6, 5.4, 10.4]), { tag: 'mantle', hard: true, d: (x, y, z) => max(abs(hypot(x / 11.4, (y - 21.6) / 9.6, (z - 6) / 11) - 1) * 9.6 - 1, abs(z - 9.6 - 0.26 * (y - 21)) - 1.6 - 0.5 * sin(atan2(x, y - 21) * 9)) }] },
  head: { K: 1.6, shapes: [
    ell('flesh', [0, 21.6, 12], [8.4, 7, 7.4]),
    // The hood: thick as a door, which is what it is for.
    loft('hood', 'z', [[3, 0, 31.6, 7.4, 3.4, 5], [8, 0, 31.2, 8.8, 3.6, 5], [13, 0, 29.6, 8.4, 3.2, 4.4], [17.4, 0, 27, 6.4, 2.4, 3.4], [20.6, 0, 24.6, 3.4, 1.4, 2]]), ...[[3.4, 33.4, 11, 1.2], [-4.6, 32.4, 13, 1], [1, 31.4, 16, 1], [-1.6, 34.4, 8, 1.3], [5.6, 31.8, 8, 1.1], [-6.4, 32, 8, 1], [4, 29.4, 16.4, 0.9]].map(([x, y, z, r]) => ell('hood', [x, y, z], r)),
    ...[-1, 1].flatMap((s) => [ell('flesh', [s * 7.4, 24, 13], [3.6, 4.1, 4.1]), { tag: 'eye', hard: true, d: (x, y, z) => hypot((x - s * 9.2) / 2.9, (y - 24) / 3.1, (z - 14.4) / 3.1) * 2.9 - 2.9, off: (x, y, z) => [y - 24, (x - s * 9.2) * 0.62 * s - (z - 14.4) * 0.78] }, ell('pouch', [s * 9.4, 20.6, 14.4], [2.3, 1.1, 2.6], { hard: true }), path('fold', [[s * 9, 19.4, 11.4], [s * 10, 19, 14.4], [s * 8.4, 19.2, 17.6]], 0.6, 0.5, { hard: true })]),
    hoop('gold', [0, 34.6, 7.4], 5.2, 1, 'y', { h: 1.8 }), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + 0.2; return i === 5 ? null : shard('gold', [sin(a) * 5.2, 35.6, 7.4 + cos(a) * 5.2], [sin(a) * 0.16, 1, cos(a) * 0.16], i % 2 ? 3 : 4.6, 0.95, { n: 4, back: 1, tip: 0.6, turn: i }); }).filter(Boolean), ...[0, 2, 4].map((i) => { const a = i * 0.9 - 1.8; return ell('gem', [sin(a) * 5.7, 34.7, 7.4 + cos(a) * 5.7], [0.9, 0.9, 0.9], { hard: true }); }),
  ] },
  'lid*': [{ tag: 'hood', d: (x, y, z) => max(hypot((x - 9.2) / 3.5, (y - 24) / 3.7, (z - 14.4) / 3.7) * 3.5 - 3.5, 25.4 - y + 0.16 * (z - 14)) }],
  siphon: [loft('flesh', 'z', [[6, 0, 14.6, 3.2, 2.6, 2.4], [12, 0, 13.4, 2.8, 2.3, 2.2], [17, 0, 12.4, 2.3, 2, 1.9], [18.6, 0, 12.2, 2.6, 2.3, 2.2]]), ell('maw', [0, 12.2, 18.9], [1.6, 1.4, 0.8], { hard: true })],
  beak: [shard('beak', [0, 20, 17], [0, -0.3, 1], 4.4, 2.1, { n: 5, back: 2, tip: 0.8 }), shard('beak', [0, 16.6, 17], [0, 0.3, 1], 3.2, 1.9, { n: 5, back: 2, tip: 0.8 })],
  feelers1: [[-3.6, 10.6, 24], [-1.4, 7.6, 22.6], [1, 9.4, 25], [3.2, 6.8, 23]].map(([x, y, z]) => feeler([x * 0.7, 19.6 - abs(x) * 0.3, 16.6], [x * 1.3, y, z])),
  'feelers2*': [[5.4, 9, 22.4], [8.4, 11.4, 21.4], [7.2, 6.4, 19]].map(([x, y, z], i) => feeler([5 + i, 19 - i * 0.6, 15 - i * 1.4], [x, y, z])),
  ...Object.fromEntries(Object.entries(WHIPS).flatMap(([n, p]) => [0, 1, 2, 3].map((i) => [`${n}${i}*`, { K: 1.7, shapes: [...arm(p[i], p[i + 1], 2.3 - i * 0.45, 1.85 - i * 0.45), ...(i === 3 ? [ell('club', p[4], [1.5, 2.1, 1.5]), ell('light', [p[4][0], p[4][1] + 1.3, p[4][2] - 0.6], [0.9, 1.1, 1], { hard: true })] : [])] }]))),
  ...Object.fromEntries(CRAWL.flatMap(([w, y, z], i) => { const a = [w * 0.56, y, z * 0.62 + 2]; const b = [w * 1.02, 8.6, z * 0.9 + 1]; const c = [w * 1.3, 1.5, z * 1.16]; const l = hypot(w, z); const d = [w / l, z / l]; return [
    [`hip${i}*`, [path('arm', [a, b], 3.1, 2.5)]], [`knee${i}*`, [ell('arm', b, 2.5), path('arm', [b, c], 2.4, 1.6)]], [`toe${i}*`, [path('arm', [c, [c[0] + d[0] * 2.8, 1.1, c[2] + d[1] * 2.8], [c[0] + d[0] * 5 + 0.8, 1.4, c[2] + d[1] * 5], [c[0] + d[0] * 5.6 + 1.6, 3.2, c[2] + d[1] * 5.2]], 1.5, 0.6)]],
  ]; })),
};
/** Cream, and flames of rust down it from the keel; near the mouth of it there are none, as is usual. Where it has worn through it is pearl. */
const striped = (q) => {
  const c = q.shape.turn(q.x, q.y, q.z);
  const s = lit(q, -0.04, { base: 0.44, top: 0.24, front: 0.1, fold: 0.4, mottle: 0.1 });
  const n = vnoise(q.x / 4, q.y / 4, q.z / 4, 23);
  if (n > 0.8 && c.back < 0.7) return toneAt(PEARL, s + 0.06);
  // How far from the keel, 0, to the navel of it.
  const side = abs(atan2(q.x / 1.3, c.across * c.half)) / PI;
  const wave = (c.back * 15 + 0.9 * side + 0.3 * sin(side * 9 + c.back * 20) + 100) % 1;
  const wide = 0.62 - 0.72 * side * (c.back < 0.9 ? 1 : 0.4) - 1.2 * max(0, 0.2 - c.back);
  if (wave < wide) return toneAt(FLAME, s + 0.04);
  if ((c.back * 60 + 100) % 1 < 0.2) return toneAt(CREAM, s - 0.1);
  return toneAt(CREAM, s + 0.06);
};
const eyed = (q) => { const [y, z] = q.shape.off(q.x, q.y, q.z); const r = hypot(y, z); if (abs(y) < 0.5 && r < 1.7) return 0x0a080c; return r < 1.2 ? SEA_L[3] : r < 2 ? SEA_L[1] : r < 2.5 ? 0x140c10 : toneAt(FLESH, 0.7); };
const banded = (ramp, more = 0) => (q) => toneAt(ramp, lit(q, more + (floor(vnoise(q.x / 2.6, q.y / 2.6, q.z / 2.6, 7) * 3) % 2 ? 0.14 : 0), { base: 0.44, top: 0.2, front: 0.1, fold: 0.4, mottle: 0.1 }));
const paint = {
  shell: slimed(KELP, striped, { much: 0.13, size: 3.4 }), navel: (q) => toneAt(RUST, 0.34 - 0.2 * ((hypot(q.y - CY, q.z - CZ) * 0.9) % 1) + q.nx * q.x * 0.03), reef: coralled(CORAL, 0.02), tube: coralled(GUM, 0.06), barn: barnacled(BONE), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }),
  flesh: banded(FLESH, -0.06), mantle: over((q) => q.ny > 0.2, plain(GUM, 0.06), plain(GUM, -0.1)), hood: (q) => (vnoise(q.x / 1.7, q.y / 1.7, q.z / 1.7, 3) > 0.72 ? toneAt(FLESH, 0.72 + q.ny * 0.1) : toneAt(RUST, lit(q, -0.06, { base: 0.46, top: 0.22, front: 0.1, fold: 0.5, mottle: 0.16 }))),
  eye: eyed, pouch: plain(FLESH, -0.16), fold: plain(FLESH, 0.1), beak: worn(GUM, -0.34), maw: only(0x0a0608), feeler: (q) => toneAt(FLESH, 0.3 + clamp01(q.shape.along?.(q.x, q.y, q.z) ?? 0.5) * 0.5 + (floor((q.shape.along?.(q.x, q.y, q.z) ?? 0) * 9) % 2 ? 0.14 : -0.08)),
  arm: (q) => (q.ny < -0.5 ? toneAt(FLESH, 0.66) : banded(FLESH, -0.02)(q)), sucker: plain(PEARL, -0.1), club: plain(GUM, 0.1), light: glowing(SEA_L, 0.14), gold: metal(GOLD, 0), gem: glowing(SEA_L, 0),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
const FEET = CRAWL.flatMap(([w, , z], i) => [['L', 1], ['R', -1]].map(([n, s]) => [`hip${i}${n}`, `knee${i}${n}`, `toe${i}${n}`, [s * w * 1.3, 1.5, z * 1.16]]));
/** One pair of its long arms: `x` up (less than 0) or down, `y` out to the side, more of it in the first joints or (`curl`) the last. */
const whip = (n, x, y = 0, curl = 0) => ({ [`${n}0*`]: [x * 0.45, y * 0.6, 0], [`${n}1*`]: [x * 0.3, y * 0.4, 0], [`${n}2*`]: [x * 0.2 + curl * 0.4, 0, 0], [`${n}3*`]: [x * 0.1 + curl, 0, 0] });
const arms = (x, y = 0, curl = 0) => ({ ...whip('a', x, y, curl), ...whip('b', x, y, curl) });
/** All of it in, and the door shut. */
const IN = { 'head+': [0, 2, -9], head: [0.1, 0, 0], 'lid*': [0.9, 0, 0], ...Object.fromEntries(['a', 'b'].flatMap((n) => [[`${n}0*`, [-0.5, -0.7, 0]], [`${n}1*`, [-1.3, -0.5, 0]], [`${n}2*`, [-1.4, 0, 0]], [`${n}3*`, [-1.3, 0, 0]]])), feelers1: [-0.9, 0, 0], 'feelers2*': [-0.8, -0.4, 0], siphon: [0.2, 0, 0] };
const TUCKED = Object.fromEntries(CRAWL.flatMap((_, i) => [[`hip${i}*`, [0, 0, 1.3]], [`knee${i}*`, [0, 0, -2.3]]]));
const LIMP = { ...TUCKED, free: 1, up: -0.5, a0L: [-0.5, 0.2, 0], a0R: [-0.2, -0.3, 0], b0L: [-0.7, -0.3, 0], b0R: [-0.3, 0.3, 0], 'a2*': [0.3, 0, 0], 'b2*': [0.4, 0, 0], head: [0.2, 0, 0.2] };
const moves = {
  // Up go the arms, one after another, as if it had just remembered something; and then it has.
  tentaclelash: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.6, { up: 0.1, pitch: -0.14, head: [-0.16, 0, 0], ...whip('a', -1.6, 0.2, 0.3), ...whip('b', -0.8, 0.4, 0.3) }, 'io'], [-0.2, { up: 0.16, fwd: -0.24, pitch: -0.26, head: [-0.24, 0, 0], ...whip('a', -2.1, 0.16, -0.1), ...whip('b', -2, 0.5, -0.1), feelers1: [-0.5, 0, 0], glow: 0.5 }, 'io'],
      [0, { up: -0.1, fwd: 0.44, pitch: 0.16, head: [0.16, 0, 0], ...whip('a', 0.5, 0.06, -0.3), ...whip('b', 0.44, 0.1, -0.3), sq: 0.3, glow: 0.7 }, 'in'], [0.1, { up: -0.12, fwd: 0.44, pitch: 0.16, head: [0.16, 0, 0], ...whip('a', 0.42, 0.06, -0.2), ...whip('b', 0.36, 0.1, -0.2), sq: 0.2, shake: 0.03 }, 'out'],
      [0.44, { up: -0.06, fwd: 0.34, pitch: 0.1, head: [0.1, 0, 0], ...arms(0.3, 0.2, 0.2) }, 'io'], [1, null, 'io'],
    ],
  },
  // It goes indoors, and sends the house.
  shellbarge: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.8, { up: 0.1, fwd: -0.2, pitch: -0.1, head: [-0.1, 0, 0], ...arms(-0.4, 0.4) }, 'io'], [-0.5, { ...IN, ...TUCKED, free: 1, up: -0.34, fwd: -0.3, sq: 0.2 }, 'in'], [-0.1, { ...IN, ...TUCKED, free: 1, up: -0.36, fwd: -0.6, pitch: -0.24, spin: -0.5, shake: 0.03, glow: -0.4 }, 'io'],
      [0.3, { ...IN, ...TUCKED, free: 1, up: -0.28, pitch: 0.16, roll: 0.2, spin: TAU * 0.9, gone: 0.66 }, 'in'], [0.6, { ...IN, ...TUCKED, free: 1, up: -0.3, pitch: 0.03, roll: -0.1, spin: TAU * 1.84, gone: 1 }, 'out'], [0.8, { ...IN, 'lid*': [0.2, 0, 0], 'head+': [0, 1, -5], up: -0.1, roll: 0.03, spin: TAU * 2, gone: 1 }, 'io'], [1.4, { spin: TAU * 2 }, 'io'],
    ],
  },
  // A question it does not intend to answer.
  inkcloud: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.6, { up: 0.1, fwd: -0.3, pitch: -0.1, head: [-0.14, 0, 0], siphon: [-0.3, 0, 0], ...arms(-0.5, 0.9, 0.3), sq: -0.2, 'lid*': [0.3, 0, 0] }, 'io'], [-0.16, { up: 0.16, fwd: -0.46, pitch: -0.2, head: [-0.2, 0, 0], siphon: [-0.44, 0, 0], ...arms(-0.7, 1.2, 0.4), sq: -0.4, 'siphon~': 0.3, 'lid*': [0.7, 0, 0], shake: 0.02 }, 'out'],
      [0, { up: -0.1, fwd: 0.1, pitch: 0.06, head: [0, 0, 0], siphon: [-0.2, 0, 0], ...arms(-0.3, 1.5, 0.5), sq: 0.5, 'siphon~': -0.1, feelers1: [-1, 0, 0], shake: 0.03 }, 'snap'], [0.4, { up: 0, fwd: -0.3, head: [0, 0, 0], siphon: [-0.2, 0, 0], ...arms(-0.3, 1.3, 0.4), sq: 0.1, 'siphon~': 0.16, feelers1: [-0.9, 0, 0], shake: 0.02 }, 'out'], [0.7, { fwd: -0.5, sq: 0, ...arms(-0.1, 0.6) }, 'io'], [1.3, null, 'io'],
    ],
  },
  // It draws it for you in the air, from the inside out. Nobody has ever been grateful.
  goldenspiral: {
    wind: 1.4,
    rows: [
      [-1.4, null], ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 1.1; const r = 0.2 + i * 0.1; return [-1.1 + i * 0.15, { up: 0.04 + i * 0.02, pitch: -0.1, head: [-0.1, 0, 0], a0L: [-1.3 + sin(a) * r, cos(a) * r, 0], a1L: [-0.3, cos(a) * r * 0.4, 0], a2L: [-0.1, 0, 0], a3L: [0.3, 0, 0], ...whip('b', -0.4, 0.5, 0.5), glow: 0.1 + i * 0.14 }, 'io']; }),
      [-0.1, { up: 0.24, pitch: -0.2, head: [-0.2, 0, 0], ...arms(-1.5, 0.5, -0.3), glow: 1.3, shake: 0.02 }, 'out'], [0, { up: -0.06, pitch: 0.06, head: [0.1, 0, 0], ...arms(-0.5, 0.7, 0.6), glow: 1.6, 'lid*': [-0.2, 0, 0] }, 'in'], [0.7, { up: 0, pitch: 0.04, head: [0.06, 0.1, 0], ...arms(-0.6, 0.6, 0.4), glow: 1, 'lid*': [-0.2, 0, 0] }], [1.3, null, 'io'],
    ],
  },
  // One breath in; and it does not go in for breathing out.
  jetpulse: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.5, { up: -0.2, sq: -0.3, head: [-0.1, 0, 0], ...arms(0.2, 0.7, 0.7), siphon: [0.9, 0, 0], glow: 0.3 }, 'io'], [-0.14, { up: -0.34, sq: 0.7, head: [0.1, 0, 0], ...arms(0.3, -0.1, 0.9), siphon: [1.3, 0, 0], 'siphon~': 0.3, 'lid*': [0.5, 0, 0], glow: 0.6, shake: 0.03 }, 'io'],
      [0, { up: 0.3, sq: -0.5, head: [0.1, 0, 0], ...arms(0.7, 0.3, 0.3), siphon: [1.3, 0, 0], glow: 1 }, 'snap'], [0.24, { up: 1.1, sq: -0.2, pitch: 0.1, head: [0.2, 0, 0], ...arms(0.9, 0.1, 0), siphon: [1.3, 0, 0], glow: 0.7, 'feelers2*': [0.5, 0, 0], feelers1: [0.6, 0, 0] }, 'out'], [0.36, { up: 1.12, sq: -0.1, head: [0.2, 0, 0], ...arms(0.8, 0.2, 0) }],
      [0.62, { up: -0.2, sq: 0.5, head: [0, 0, 0], ...arms(-0.3, 0.6, 0.3), shake: 0.02 }, 'drop'], [0.8, { up: 0.02, sq: 0 }, 'out'], [1.15, null, 'io'],
    ],
  },
};
const habits = [
  // Hm.
  ['ponders', [[0.3, null], [1.1, { head: [0.1, 0.1, 0.1], a0L: [-0.5, -0.5, 0], a1L: [-1.3, -0.4, 0], a2L: [-0.9, 0, 0], a3L: [-0.4, 0, 0], 'lid*': [0.5, 0, 0] }, 'io'], ...[1.6, 2.1, 2.6].map((t, i) => [t, { head: [0.1, 0.1, 0.1], a0L: [-0.5, -0.5, 0], a1L: [-1.3, -0.4, 0], a2L: [-0.9 - 0.3 * (i % 2 ? 0 : 1), 0, 0], a3L: [-0.4, 0, 0], 'lid*': [0.5 + 0.2 * (i % 2), 0, 0] }, 'io']), [3, { head: [-0.14, 0.1, 0], a0L: [-1.5, 0.1, 0], a1L: [-0.3, 0, 0], 'lid*': [-0.2, 0, 0], up: 0.08, glow: 0.4 }, 'out'], [3.5, { head: [-0.1, 0.1, 0], a0L: [-1.4, 0.1, 0], a1L: [-0.3, 0, 0], a3L: [0.4, 0, 0], 'lid*': [-0.2, 0, 0], up: 0.06, glow: 0.3 }], [3.9, { head: [0.2, 0, 0], 'lid*': [0.5, 0, 0], a0L: [-0.2, 0, 0] }, 'io'], [4.5, null, 'io']]],
  // It thought it heard something. It was something's dinner once, nearly.
  ['hides', [[0.3, null], [0.46, { ...IN, up: -0.14, shake: 0.03 }, 'snap'], [1.3, { ...IN, up: -0.14 }], [1.9, { ...IN, 'head+': [0, 1, -4.6], lidL: [-0.1, 0, 0], lidR: [0.7, 0, 0], head: [0, 0.3, 0], up: -0.1 }, 'io'], [2.5, { ...IN, 'head+': [0, 1, -4.6], lidL: [0.7, 0, 0], lidR: [-0.1, 0, 0], head: [0, -0.3, 0], up: -0.1 }, 'io'], [3.6, null, 'io']]],
  // And how many is that? It tells them off on its arms, and runs out, as ever.
  ['counts', [[0.3, null], [0.8, { a0L: [-1, 0, 0], a3L: [-0.5, 0, 0] }, 'io'], [1.2, { a0L: [-1, 0, 0], a3L: [-0.5, 0, 0], a0R: [-1, 0, 0], a3R: [-0.5, 0, 0], head: [0, 0.16, 0] }, 'io'], [1.6, { a0L: [-1, 0, 0], a0R: [-1, 0, 0], b0L: [-0.9, 0.2, 0], b3L: [-0.5, 0, 0], head: [0, -0.16, 0] }, 'io'], [2, { a0L: [-1, 0, 0], a0R: [-1, 0, 0], b0L: [-0.9, 0.2, 0], b0R: [-0.9, -0.2, 0], b3R: [-0.5, 0, 0], head: [0, 0.16, 0] }, 'io'], [2.5, { ...arms(-1.4, 0.3, 0.4), head: [-0.14, 0, 0], 'lid*': [-0.2, 0, 0] }, 'io'], [3, { ...arms(0.1), head: [0.24, 0, 0], 'lid*': [0.6, 0, 0], up: -0.06 }, 'io'], [3.7, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.5, joints, pieces, paint, bounds: [-30, 30, -1, 66, -36, 42],
  chains: [
    ...Object.keys(WHIPS).flatMap((n, j) => ['L', 'R'].map((s, i) => ({ joints: [0, 1, 2, 3].map((q) => `${n}${q}${s}`), sway: 0.1, lift: 0.14, rate: 1.1 + 0.17 * j + 0.11 * i, lag: 0.9, stiff: 50, damp: 6, jolt: 0.8 }))),
    { joints: ['feelers1'], sway: 0.14, lift: 0.2, rate: 1.7 }, { joints: ['feelers2L'], sway: 0.16, lift: 0.2, rate: 1.4 }, { joints: ['feelers2R'], sway: 0.16, lift: 0.2, rate: 1.55 }, { joints: ['siphon'], sway: 0.05, lift: 0.1, rate: 1.2 },
  ],
  neck: [['head', 0.5]],
  gait: { lean: 0.3, pace: 0.5 },
  stand: { 'lid*': [0.24, 0, 0] }, hunt: { head: [-0.06, 0, 0], 'lid*': [0.02, 0, 0], ...arms(-0.4, 0.2, -0.2), up: 0.04 },
  moves, habits,
  /** The shell lags behind whatever the rest of it does, being the weight of a chapel, and it blinks. */
  tick(m, dt, k) {
    const { p, t } = k;
    p.shell.rotation.z += 0.035 * sin(k.a) * (0.4 + k.pace) + 0.012 * sin(t * 0.9);
    p.shell.rotation.x += 0.02 * sin(t * 0.7);
    if (!k.dead) { const b = max(0, 1 - abs(((t * 0.23) % 1) - 0.5) * 60); for (const id of ['lidL', 'lidR']) p[id].rotation.x = max(p[id].rotation.x, 0.9 * b); }
    scuttle(m, dt, k, FEET, 0.05, { step: 5, high: 2.2, secs: 0.24 });
    clears(m, 0.05, Object.keys(WHIPS).flatMap((n) => ['L', 'R'].flatMap((s) => [[`${n}1${s}`, [0, -4, 6], 0], [`${n}3${s}`, [0, 2, 5], -7], [`${n}3${s}`, [0, -2, 0], 0]])).concat([['feelers1', [0, -12, 6], -12], ['feelers2L', [3, -12, 5], -12], ['feelers2R', [-3, -12, 5], -12], ['siphon', [0, -3, 6], -6], ...FEET.map(([, , id]) => [id, [0, -1.5, 0], 0])]));
  },
  light: { dead: 0.9 },
  dies: {
    gone: 3.2, falls: 1,
    rows: [
      [0, null], [0.4, { up: 0.2, pitch: -0.2, head: [-0.24, 0, 0], ...arms(-2, 0.6, -0.5), 'lid*': [-0.3, 0, 0], glow: 1 }, 'out'], [0.9, { up: 0.1, pitch: -0.1, roll: 0.1, head: [0, 0.2, 0.1], ...arms(-0.6, 0.6, 0.3), 'lid*': [0.4, 0, 0], glow: 0.3 }, 'io'],
      [1.4, { ...LIMP, roll: 1.3, 'head+': [0, 0, -2], 'lid*': [0.6, 0, 0], glow: 0 }, 'in'], [1.7, { ...LIMP, roll: 1.06, 'head+': [0, 0, -3], 'lid*': [0.7, 0, 0], glow: -0.1 }, 'out'], [2, { ...LIMP, roll: 1.4, 'head+': [0, 0, -4], 'lid*': [0.9, 0, 0], glow: -0.3 }, 'io'],
      [2.3, { ...LIMP, roll: 1.28, 'head+': [0, 0, -5], 'lid*': [1, 0, 0], glow: -0.7 }, 'io'], [3, { ...LIMP, roll: 1.34, 'head+': [0, 0, -6], 'lid*': [1, 0, 0], glow: -1 }, 'io'],
    ],
    balls: [['shell', 0, 12, -3, 9], ['shell', 9, 6, 4, 4], ['shell', -9, 6, 4, 4], ['shell', 0, -4, 4, 8], ['shell', 9, 12, -3, 3], ['head', 0, 0, 4, 7]],
    then(m, u, { fl }) { const g = m.game; if (u > 1.34 && !fl.down) { fl.down = true; boom(g, BONEY, m.x, m.y, m.z, 4.6, { k: 1 }); thud(g, 30, 110, 0.34); later(g, 0.5, () => boom(g, INK, m.x, m.y, m.z, 5, { k: 0.8, crack: false })); tone(g, 130, 2.2, 'sine', 0.18, -60); } },
  },
  strikers: [['a3L', 'claw'], ['a3R', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const mouthOf = (m) => m.model.parts.siphon.localToWorld(V.set(0, -0.14, 0.35)).clone();
/** Ink: billows of it that hang about. */
const billow = (g, x, y, z, r, n = 1) => g.vfx.plume(x, y, z, { color: INK.hue, r, h: r * 1.5, n: 10, life: 1.1 + 0.2 * n, size: r * 0.5 });
export default puppetBoss('nautilarch', SPEC, {
  look: SEA, rageText: 'I have remembered what I was going to do to you.', height: 2.9, flare: [0.1, 0.4, 0.5],
  tones: { tentaclelash: [150, 0.9, 'triangle'], shellbarge: [70, 1, 'sawtooth'], inkcloud: [98, 1.1, 'sine'], goldenspiral: [330, 1.3, 'sine'], jetpulse: [120, 1, 'sine'] },
  live(m, i) {
    drip(m, SEA, m.model.parts.shell.localToWorld(V.set(0.4, 0.1, 0.2)).clone(), { rate: 4, r: 1, size: 0.1 });
    if (i.wind === 'inkcloud') gather(m, INK, mouthOf(m), { rate: 30, r: 2.4, size: 0.14 });
    if (i.wind === 'jetpulse') gather(m, SEA, i.point(0.2, 0.5), { rate: 50, r: 5.4, size: 0.13 });
    if (i.wind === 'goldenspiral') rise(m, L, m.model.parts.a3L.localToWorld(V.set(0, 0.2, 0.25)).clone(), { rate: 60, r: 0.14, up: 0.1, size: 0.12, life: 1, key: 'pen' });
    if (i.hit === 'shellbarge' && i.at < 0.6) rise(m, SEA, i.point(0, 0.2), { rate: 90, r: 2, up: 3, size: 0.16, g: 8, key: 'spray' });
  },
  strikes: {
    tentaclelash(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, 0.03 * abs(n - 2), () => { lane(g, n % 2 ? SEA : BONEY, x, y, z, a, 1.6, s.l, s.w, { secs: 0.24, k: 0.5, streak: n % 2 === 0 }); sfx(240 - n * 18, 0.16, 'sawtooth', 0.07, -120); }));
      thud(g, 50, 210, 0.3);
      shake(0.6);
    },
    shellbarge(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, SEA, x, y, z, yaw, 0, s.l, s.w, { secs: 0.44, k: 0.6, tear: false });
      lane(g, BONEY, x, y, z, yaw, 1, s.l, s.w * 0.6, { secs: 0.46, k: 0.5, streak: false });
      for (let n = 0; n < 4; n++) later(g, n * 0.12, () => thud(g, 44 + n * 4, 130, 0.18));
      later(g, 0.48, () => { const d = s.l - 3.4; boom(g, BONEY, x + sin(yaw) * d, y, z + cos(yaw) * d, s.w * 0.56, { k: 1 }); shake(0.7); });
      sfx(90, 0.8, 'sawtooth', 0.14, 50);
      shake(0.6);
    },
    inkcloud(m, { g, marks: [q], yaw, sfx, shake }) {
      const h = mouthOf(m);
      g.vfx.streak(h, { x: q.x, y: q.y + 0.5, z: q.z }, { color: INK.hue, width: 1.4, life: 0.3 });
      boom(g, INK, q.x, q.y, q.z, q.r, { k: 1, crack: false, light: 0 });
      for (let n = 0; n < 8; n++) later(g, 0.03 * n, () => { const a = yaw + n * 2.4; const d = q.r * 0.66 * Math.sqrt((n + 0.5) / 8); billow(g, q.x + sin(a) * d, q.y + 0.2, q.z + cos(a) * d, q.r * 0.34, n % 3); });
      g.vfx.ring(q.x, q.y + 0.1, q.z, { color: INK.hue, r0: 0.6, r1: q.r, life: 0.5, thick: 0.5 });
      sfx(70, 1, 'sawtooth', 0.18, -20);
      later(g, 0.06, () => sfx(200, 0.7, 'triangle', 0.1, -150));
      shake(0.45);
    },
    goldenspiral(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('goldenspiral', x, z, yaw).forEach((q, n) => later(g, 0.045 * n, () => {
        boom(g, n % 2 ? SEA : L, q.x, y, q.z, q.r ?? s.r, { k: 0.8, light: 2 });
        geyser(g, q.x, y, q.z, (q.r ?? s.r) * 0.6, { color: SEA.hue, foam: SEA.hi, tall: 0.8 + n * 0.08 });
        sfx([294, 330, 392, 440, 523, 587, 659][n % 7], 0.8, 'sine', 0.11, 0);
      }));
      chime(g, 294, 0.06, 3);
      shake(0.5);
    },
    jetpulse(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 10; n++) { const a = yaw + (n / 10) * TAU; later(g, 0.01 * (n % 3), () => lane(g, SEA, x, y, z, a, s.r0, s.r, 2, { secs: 0.24, k: 0.35, tear: false })); }
      ringOf(g, SEA, x, y, z, s.r0, s.r, { secs: 0.24, n: 10, k: 0.5 });
      geyser(g, x, y, z, 2.2, { color: SEA.hue, foam: SEA.hi, tall: 1.2 });
      later(g, 0.62, () => { boom(g, BONEY, x, y, z, 3.4, { k: 0.7 }); thud(g, 38, 130, 0.26); });
      sfx(160, 0.8, 'sawtooth', 0.14, 160);
      scatter(g, x, y + 0.6, z, SEA.chips, 20, 7, 0.14, 0.9, 9, 4);
      shake(0.6);
    },
  },
});
