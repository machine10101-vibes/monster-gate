import { pieces, trio } from './dwarfKit.js';
import { shoulder, stonesRound } from './formKit.js';
import {
  BONE, BRASS, DEEP, FIRE, HORN, HOT, RAG, ROCK, SKIN, TAU, UP, WHITE, aim, along, bend, between, bone, burst, candle, chain, clamp, cross, cuff, go, h1, hash3, heat, iron, lerp, lerp3, limb, line,
  loft, mark, mix, noise3, plane, rock, shell, skull, slung, sub, tone, tusk, unit, vein,
} from './hellKit.js';

/**
 * What grew in the Hellmaw or died there: black horn that comes up through the floor, ribs and skulls, the jaws of the
 * gates, the split rock, and the seal that was broken over it. The shared forms are in hellKit.js. Metres, y 0 the floor.
 */

/* ------------------------------------------------------------ rock and horn ------------------------------------------------------------ */

/** A shoulder of the Pit's rock standing out of a wall, its back to -z, some of it split by the fire. */
export function buildPitOutcrop(seed) {
  const [K, G] = trio(seed + 500);
  K.vary = 0.05;
  shoulder(K, G, seed, {
    bed: (k, v) => (k % 3 === 1 ? tone(ROCK, 0.16 + v * 0.2) : tone(ROCK, 0.42 + v * 0.36)), top: ROCK[2], ledge: 0x5a4a4c, stones: [ROCK[1], ROCK[2], ROCK[3]],
    light: seed % 3 === 1 ? null : (t) => heat(0.3 + Math.sin(t * Math.PI) * 0.5), lip: ROCK[0],
  });
  // Thorns of horn that have worked out through it.
  for (let k = 0; k < 2; k++) {
    const x = (k ? 1 : -1) * (0.7 + h1(k, seed) * 0.5);
    const y = 0.5 + h1(k, seed, 1) * 1.1;
    tusk(K, [[x, y - 0.3, 0.3], [x * 1.16, y + 0.1, 0.86], [x * 1.24, y + 0.62, 1]], 0.17, seed + k, { rings: 8, sides: 6 });
  }
  return pieces(K, G);
}

/** Fangs of black horn come up through the floor, leaning out from one root, the fire showing where the floor split. */
export function buildFangs(seed, tall = 4.2, n = 6) {
  const [K, G] = trio(seed + 510);
  K.vary = 0.04;
  burst(K, G, [1.3, 0.46, 1.2], seed, { n: 16, rings: 4, splits: 6, w: 0.07 });
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + h1(k, seed) * 0.8;
    const h = tall * (k ? 0.34 + h1(k, seed, 1) * 0.42 : 1);
    const o = k ? 0.5 + h1(k, seed, 2) * 0.42 : 0.05;
    const lean = k ? 0.5 + h1(k, seed, 3) * 0.6 : 0.24;
    const P = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const r = 0.2 + h * 0.055;
    tusk(K, [P(o, -0.2), P(o + lean * 0.8, h * 0.4), P(o + lean * 0.6, h * 0.76), P(o + lean * 0.1, h)], r * 1.1, seed * 7 + k, { rings: Math.round(8 + h * 2.2), sides: k ? 7 : 9, sink: 0.05, twist: k % 2 ? 0.5 : -0.4 });
    // The floor thrown up round its foot.
    stonesRound(K, r * 1.5, k ? 3 : 5, r * 0.62, [ROCK[1], ROCK[2], ROCK[3]], seed + k, { at: [Math.cos(a) * o, k ? 0.16 : 0.34, Math.sin(a) * o], stuff: SKIN.CLAY });
  }
  return pieces(K, G);
}

/** One rib of something far bigger than the Tyrant, standing out of the wall's foot and curving in over the hall (+z). */
export function buildGiantRib(seed, tall = 11) {
  const [K, G] = trio(seed + 520);
  K.vary = 0.03;
  const f = tall / 11;
  const bow = 0.9 + h1(1, seed) * 0.3;
  const at = bend([[0, -0.4, 0.6 * f], [0.1, 3 * f, -0.9 * bow * f], [0, 6.6 * f, -0.7 * f], [-0.1, 9.4 * f, 1.2 * f], [0, 11 * f, 4.4 * f]]);
  const thick = (t) => f * (lerp(0.7, 0.2, t ** 0.9) + Math.exp(-((t / 0.075) ** 2)) * 0.46 + Math.exp(-(((t - 0.13) / 0.04) ** 2)) * 0.1);
  const n = 22;
  // A flat back, a round front, a channel down the inside of it, as ribs have.
  const spot = limb(K, along(at, n), (t, q) => thick(t) * (1 - 0.2 * Math.abs(Math.sin(q))) * (Math.abs(q - Math.PI) < 0.4 && t > 0.16 ? 0.76 : 1) * (0.97 + hash3(Math.round(t * n), Math.round(q * 3), seed, 820) * 0.07), (t, q, m, k, j) => tone(BONE, 0.24 + t * 0.3 + m[1] * 0.1 + (hash3(k, j, seed, 821) - 0.5) * 0.24 - (t < 0.1 ? 0.12 : 0)), { sides: 11, stuff: SKIN.BONE, smooth: 0.6, up: [0, 0, 1], capB: BONE[1] });
  // Where it has split along the grain.
  const on = between(spot, n);
  for (let k = 0; k < 5; k++) {
    const j = 9.2 + (k * 2.7) % 6.4;
    const i = 3 + k * 3.4 + h1(k, seed, 4) * 2;
    vein(K, null, on, Array.from({ length: 5 }, (_, q) => [j + (hash3(k, q, seed, 822) - 0.5) * 0.8, i + q * 0.75]), (t) => 0.035 * f * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) + 0.002, 0, { lip: BONE[0], side: -1, lift: 0.02 });
  }
  // Bands of iron where it was broken and mended, the end of a chain on them.
  const tOf = (y) => {
    let t = 0;
    while (t < 1 && at(t)[1] < y) t += 0.004;
    return t;
  };
  for (const y of [2.6, 7.2]) cuff(K, at, tOf(y * f), thick(tOf(y * f)) * 1.02, 0.2, iron(y, 1, seed), { studs: 6, sides: 12 });
  chain(K, bend([[0.52 * f, 7.1 * f, -0.6 * f], [0.62 * f, 5.6 * f, -0.7 * f], [0.7 * f, 4.2 * f, -0.7 * f], [0.62 * f, 2.8 * f, -0.7 * f]]), 0.44, { seed });
  // The mark burnt into the front of it.
  const t = tOf(4.4 * f);
  const s = unit(sub(at(t + 0.03), at(t - 0.03)));
  const N = unit(cross([1, 0, 0], s));
  const p = go(at(t), N, thick(t) * 1.0);
  const curve = plane(p, [1, 0, 0], s, N);
  mark(K, G, (x, y, d) => curve(x, y, d - (x * x) / (thick(t) * 1.7)), 0.3 * f, FIRE, { d: 0.05, groove: BONE[0] });
  return pieces(K, G);
}

/** A great horn banded in brass, set up on a plinth in the Reliquary: a trophy, and whose it was cut under it. */
export function buildTrophyHorn(seed) {
  const [K, G] = trio(seed + 530);
  K.vary = 0.03;
  const bend1 = 1.4 + h1(1, seed) * 1.2;
  const tall = 3.6 + h1(2, seed) * 1.8;
  const spin = h1(3, seed) * 0.3;
  const step = (w, d, y0, y1, c, b = 0.05) => loft(K, [[w, d, y0], [w, d, y1 - b], [w - b, d - b, y1]].map(([a, e, y]) => [[-a + 0.12, y, -e], [a - 0.12, y, -e], [a, y, -e + 0.12], [a, y, e - 0.12], [a - 0.12, y, e], [-a + 0.12, y, e], [-a, y, e - 0.12], [-a, y, -e + 0.12]]), c, { stuff: SKIN.CLAY });
  step(1.24, 1.04, 0, 0.28, (k, j) => rock(k, j, seed, 0.4));
  step(1, 0.8, 0.28, 0.9, (k, j) => rock(k + 4, j, seed, 0.56));
  step(1.06, 0.86, 0.84, 1.08, (k, j) => rock(k + 8, j, seed, 0.66));
  // Straps of brass at its corners; the mark on the face of it, letters either side.
  for (const x of [-0.86, 0.86]) {
    K.box(x - 0.05, 0.28, 0.79, x + 0.05, 0.86, 0.83, BRASS[3], { stuff: SKIN.BRASS, skip: 'nfa' });
    for (const y of [0.38, 0.74]) K.orb([x, y, 0.83], 0.03, BRASS[4], { rows: 3, sides: 5, stuff: SKIN.BRASS });
  }
  const face = plane([0, 0.6, 0.8]);
  mark(K, G, face, 0.17, FIRE, { d: 0.02 });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) rune(K, face, s * (0.36 + k * 0.17), -0.1, 0.2, k + seed + (s > 0 ? 3 : 0), ROCK[0], { d: 0.012, stuff: SKIN.DARK });
  const { at, thick } = tusk(K, [[-0.3, 0.98, 0], [-0.7, 1 + tall * 0.34, spin], [-0.4 + bend1 * 0.2, 1 + tall * 0.72, spin], [bend1 * 0.7, 1 + tall, 0]], 0.52, seed, { rings: 26, sides: 11, twist: 0.7, tones: (t, k, j) => tone(HORN, 0.12 + t * 0.7 + (k % 2 ? 0.06 : -0.06) + (hash3(k, j, seed, 823) - 0.5) * 0.12) });
  K.turn([-0.3, 1.06, 0], 'y', [[0.72, 0], [0.7, 0.1, BRASS[2]], [0.62, 0.16, BRASS[3]], [0.6, 0.26, BRASS[4]], [0.5, 0.3, BRASS[3]]], { sides: 14, stuff: SKIN.BRASS });
  for (const t of [0.36, 0.62]) cuff(K, at, t, thick(t), 0.14, BRASS[3], { stuff: SKIN.BRASS, sides: 12, studs: 5, out: 0.14 });
  // Its point capped.
  limb(K, along(at, 3, 0.9, 1), (t) => thick(0.9 + t * 0.1) * 1.3 + 0.012, (t) => BRASS[t < 0.4 ? 4 : 3], { sides: 8, stuff: SKIN.BRASS, capB: BRASS[4] });
  return pieces(K, G);
}

/** A letter of the Pit's: strokes of a claw. `k` which of them. */
const RUNES = [[[[0, 0], [0, 1]], [[0, 0.86], [0.44, 0.5], [0, 0.3]]], [[[0.04, 0], [0.2, 1], [0.4, 0]], [[0.1, 0.4], [0.5, 0.52]]], [[[0, 1], [0.06, 0.1], [0.44, 0]], [[0.4, 1], [0.24, 0.52]]], [[[0.22, 0], [0.22, 1]], [[0, 0.72], [0.22, 0.46], [0.46, 0.8]]], [[[0, 0.1], [0.44, 0.9]], [[0.02, 0.94], [0.26, 0.56]], [[0.3, 0.3], [0.46, 0.04]]]];
function rune(S, at, x, y, h, k, color, o) {
  for (const P of RUNES[((k % 5) + 5) % 5]) line(S.next(), at, P.map(([a, b]) => [x + (a - 0.22) * h, y + b * h]), (t) => h * (0.085 - t * 0.04), color, o);
}

/* ------------------------------------------------------------ bones ------------------------------------------------------------ */

/** A heap of skulls with candles of hellfire standing in it. */
export function buildSkullHeap(seed, w = 1.5) {
  const [K, G] = trio(seed + 540);
  K.vary = 0.04;
  const hump = (o) => 0.6 * w * Math.sqrt(Math.max(0, 1 - o * o));
  shell(K, 14, 4, (i, j) => {
    const q = (((i % 14) + 14) % 14 / 14) * TAU;
    const o = 1 - j / 4;
    return [Math.cos(q) * w * o, j ? hump(o) * (0.86 + hash3(i % 14, j, seed, 824) * 0.2) : 0, Math.sin(q) * w * o];
  }, (i, j) => tone(BONE, 0.02 + hash3(i, j, seed, 825) * 0.2), { wrap: true, stuff: SKIN.EARTH, smooth: 0.2 });
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4 + h1(k, seed) * 0.5;
    const o = w * (k < 1 ? 0 : k < 5 ? 0.42 : 0.92);
    const y = k < 1 ? 0.6 * w : k < 5 ? 0.4 * w : 0.02;
    const size = 0.58 + h1(k, seed, 1) * 0.2;
    aim(K, G, [Math.cos(a) * o, y, Math.sin(a) * o], { yaw: -a + Math.PI / 2 + (h1(k, seed, 2) - 0.5), pitch: k && k < 5 ? 0.12 : 0, roll: (h1(k, seed, 3) - 0.5) * 0.5, size }, () => skull(K, G, { seed: seed * 20 + k, horns: k % 4 === 0 ? 1 : 0, lit: false, fine: k === 0 && w > 1.3, jaw: k % 3 !== 1, dim: h1(k, seed, 4) * 0.14 }));
  }
  // Long bones between them.
  for (let k = 0; k < 7; k++) {
    const a = k * 0.95 + 0.4 + seed;
    const [p, q] = [[Math.cos(a) * w * 0.98, 0.1 + h1(k, seed, 5) * 0.14, Math.sin(a) * w * 0.98], [Math.cos(a + 0.4) * w * 0.52, 0.52 * w, Math.sin(a + 0.4) * w * 0.52]];
    bone(K, p, q, 0.05, seed * 9 + k);
  }
  for (let k = 0; k < 3; k++) {
    const a = 1 + k * 2.1;
    candle(K, G, [Math.cos(a) * w * 0.7, 0.52 * w, Math.sin(a) * w * 0.7], 0.52 + (k % 2) * 0.1, 0.1, seed + k, 0.32);
  }
  return pieces(K, G);
}

/** Bits of bone, broken chain and thorns, flat enough to walk over. */
export function buildLitter(seed) {
  const [K, G] = trio(seed + 550);
  K.foot = 1;
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + h1(k, seed) * 2;
    const o = 0.2 + h1(k, seed, 1) * 0.8;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const t = h1(k, seed, 2) * 6;
    const l = 0.18 + h1(k, seed, 3) * 0.22;
    const to = (r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
    if (k === 2) chain(K, (u) => [x + Math.cos(t + u) * u * 0.52, 0.035, z + Math.sin(t + u) * u * 0.52], 0.2, { out: () => UP, seed });
    else if (k === 5) burnt(K, [x, 0.05, z], 0.11, seed);
    else if (k % 3) bone(K, to(-l * 0.6, 0.05), to(l * 0.8, 0.055), 0.026, seed * 11 + k, { sides: 4 });
    else tusk(K, [to(-l * 0.6, 0.04), to(0, 0.07), [to(l, 0)[0] - Math.sin(t) * 0.1, 0.05, to(l, 0)[2] + Math.cos(t) * 0.1]], 0.055, seed + k, { rings: 5, sides: 4 });
  }
  return pieces(K, G);
}
const burnt = (K, p, r, seed) => K.chunk(p, [r, r * 0.6, r * 0.9], ROCK[1], { n: 6, seed, stuff: SKIN.CLAY, under: 0.4 });

/** A mouth in the wall the hellfire runs out of: a horned skull as wide as a cart, its jaw a basin. Back to -z. The fire is drawn apart. */
export function buildFirefall(seed) {
  const [K, G] = trio(seed + 560);
  K.vary = 0.03;
  const y = 4.62;
  aim(K, G, [0, y, 0.02], { size: 3.68 }, () => skull(K, G, { seed, jaw: false, back: 0.52, dim: 0.1 }));
  // The roof of its mouth, and the fire in it.
  const M = [[-0.98, y + 0.56, 0.36], [0.98, y + 0.56, 0.36], [0.86, y + 0.5, 1.3], [0.56, y + 0.42, 1.92], [-0.56, y + 0.42, 1.92], [-0.86, y + 0.5, 1.3]];
  M.forEach((p, k) => G.next().face([[0, y + 0.5, 1], p, M[(k + 1) % 6]], [0, -1, 0.2], k === 0 ? DEEP : [DEEP, FIRE, HOT, WHITE, HOT, FIRE][k], { stuff: SKIN.BARE }));
  for (const s of [-1, 1]) {
    tusk(K, [[1.5, 7.4, 0], [2.9, 7.9, 0.2], [3.4, 9.2, 0.8], [2.8, 10.2, 1.3]].map(([a, b, c]) => [a * s, b, c]), 0.52, seed + s, { rings: 22, sides: 9, twist: 0.6 * s });
    cuff(K, bend([[1.5, 7.4, 0], [2.9, 7.9, 0.2], [3.4, 9.2, 0.8], [2.8, 10.2, 1.3]].map(([a, b, c]) => [a * s, b, c])), 0.2, 0.48, 0.13, iron(1, 2, seed), { sides: 10 });
    // Tusks at the corners of its mouth, long enough to shut on the basin.
    for (const [x, h] of [[0.34, 0.8], [0.76, 1.15]]) tusk(K, [[s * x, y + 0.7, 1.84 - x * 0.2], [s * x * 1.04, y + 0.5 - h * 0.4, 2.0 - x * 0.2], [s * x * 0.98, y + 0.6 - h, 2.08 - x * 0.2]], 0.14, seed + x * 9, { rings: 6, sides: 6, tones: (t) => tone(BONE, 0.5 + t * 0.5) });
  }
  // The basin of iron, teeth set round it.
  K.turn([0, 0, 1.6], 'y', [[1.5, 0], [1.62, 0.16, iron(0, 0, seed)], [1.66, 0.4, iron(1, 0, seed)], [1.76, 0.48, iron(2, 0, seed, 0.6)], [1.76, 0.6, iron(3, 0, seed, 0.6)], [1.54, 0.62, iron(4, 0, seed, 0.7)], [1.42, 0.34, iron(5, 0, seed, 0.2)]], { sides: 22, stuff: SKIN.IRON });
  const pool = Array.from({ length: 22 }, (_, k) => [Math.cos((k / 22) * TAU) * 1.44, 0.4, 1.6 + Math.sin((k / 22) * TAU) * 1.44]);
  pool.forEach((p, k) => {
    const q = pool[(k + 1) % 22];
    const c = [0, 0.4, 1.6];
    const [a, b] = [lerp3(c, p, 0.62), lerp3(c, q, 0.62)];
    G.next().face([a, b, q, p], UP, heat(0.2 + hash3(k, 1, seed, 826) * 0.22), { stuff: SKIN.BARE });
    G.face([c, a, b], UP, heat(0.52 + hash3(k, 2, seed, 826) * 0.3), { stuff: SKIN.BARE });
  });
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * TAU;
    const P = (r, h) => [Math.cos(a) * r, h, 1.6 + Math.sin(a) * r];
    tusk(K, [P(1.64, 0.36), P(1.88, 0.62), P(1.86, 0.96 + (k % 2) * 0.3)], 0.15, seed + k, { rings: 5, sides: 5, tones: (t) => tone(BONE, 0.34 + t * 0.62) });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the jaws ------------------------------------------------------------ */

/** One row of the teeth that shut a way, `span` across, curving toward +z over the way. Its gums sit at the floor. */
export function buildJaw(seed, span) {
  const [K, G] = trio(seed + 570);
  K.vary = 0.03;
  const n = Math.round(span / 1.02);
  const half = span / 2 + 0.2;
  const nu = n * 4;
  // Gums, drawn up round every root.
  const gum = limb(K, along((t) => [lerp(-half, half, t), 0, 0], nu), (t, q) => {
    const at = lerp(-half, half, t);
    const near = 0.5 + 0.5 * Math.cos((((at + span / 2) / span) * n - 0.5) * TAU);
    return (0.5 + 0.16 * near + hash3(Math.round(t * nu), Math.round(q * 2), seed, 827) * 0.05) * (Math.cos(q) < -0.3 ? 0.3 : 1);
  }, (t, q, m, k, j) => tone(RAG, 0.2 + m[1] * 0.22 + (k % 4 === 0 || k % 4 === 3 ? 0.12 : -0.06) + hash3(k, j, seed, 828) * 0.12), { sides: 9, stuff: SKIN.LEATHER, smooth: 0.8, capA: RAG[1], capB: RAG[1] });
  const spot = between(gum, nu);
  for (let k = 0; k < n * 2; k++) {
    const i0 = (k + 0.2 + h1(k, seed, 5) * 0.6) * 2;
    const s = k % 2 ? 1 : -1;
    vein(K, G, spot, Array.from({ length: 5 }, (_, q) => [(s > 0 ? 9 : 0) + s * -1 * (0.3 + q * 0.62), clamp(i0 + (hash3(k, q, seed, 829) - 0.5) * 0.9, 0.4, nu - 0.4)]), (t) => 0.05 * (1 - t * 0.7), (t) => heat(0.62 - t * 0.5), { side: -1, lip: RAG[0], lift: 0.03 });
  }
  for (let k = 0; k < n; k++) {
    const x = -span / 2 + ((k + 0.5) * span) / n;
    const edge = Math.abs(x) / (span / 2);
    const h = 5.4 - edge * edge * 1.1 + (h1(k, seed) - 0.5) * 0.9 + (k % 2 ? 0 : 0.5);
    const rot = 0.32 + h1(k, seed, 1) * 0.12;
    const P = [[x, 0.06, 0], [x, h * 0.44, -0.5], [x * 0.97, h * 0.8, 0.1], [x * 0.95, h, 0.9]];
    // Ivory, gone black toward the root.
    const { at, thick } = tusk(K, P, 0.45, seed * 9 + k, { rings: 17, sides: 8, twist: 0.25, keel: 0.16, full: 0.62, tones: (t, i, j) => {
      const e = t - rot - (hash3(j, 3, seed + k, 830) - 0.5) * 0.12;
      return e < 0 ? tone(HORN, 0.18 + t * 0.5 + (i % 2 ? 0.05 : -0.05)) : tone(BONE, 0.3 + t * 0.6 + (i % 2 ? 0.04 : -0.08) - (e < 0.07 ? 0.2 : 0));
    } });
    // The fire of the Pit shines up through the root of it.
    for (const s of [-1, 1]) {
      const run = along((t) => [at(t * 0.27 + 0.05), s], 4);
      const w = [0.055, 0.05, 0.036, 0.022, 0.004];
      const N = run.map(([p], q) => unit([s * 0.5 + Math.sin(q * 2 + k) * 0.35, 0.1, 1]));
      const L = run.map(([p], q) => go(p, N[q], thick(0.05 + q * 0.0675) * 1.1));
      for (let q = 0; q < 4; q++) {
        const [u, v] = [unit(cross(UP, N[q])), unit(cross(UP, N[q + 1]))];
        G.next().face([go(L[q], u, w[q]), go(L[q], u, -w[q]), go(L[q + 1], v, -w[q + 1]), go(L[q + 1], v, w[q + 1])], N[q], heat(0.6 - q * 0.14), { stuff: SKIN.BARE });
      }
    }
  }
  return pieces(K, G);
}

/** Half of the gateway a jaw stands in: a tusk of black horn as thick as a man is tall, ringed in iron. Hooks toward +x, the skull on it looks to +z or (`face` -1) to -z. */
export function buildGateTusk(seed, face = 1) {
  const [K, G] = trio(seed + 580);
  K.vary = 0.03;
  burst(K, G, [1.7, 1, 1.7], seed, { n: 18, rings: 5, splits: 7, w: 0.09 });
  stonesRound(K, 1.5, 9, 0.32, [ROCK[1], ROCK[2], ROCK[3]], seed, { stuff: SKIN.CLAY });
  const { at, thick } = tusk(K, [[-0.2, -0.3, 0], [-1.3, 3.6, 0], [-0.6, 7.2, 0], [2.4, 9.6, 0]], 1.04, seed, { rings: 30, sides: 12, twist: 0.45, keel: 0.1, full: 0.66 });
  for (const t of [0.3, 0.52]) cuff(K, at, t, thick(t), 0.2, iron(t * 50, 1, seed), { sides: 14, studs: 7 });
  // Spines down the back of it.
  for (let k = 0; k < 5; k++) tusk(K, [[-1.1 + k * 0.1, 1.8 + k * 1.3, -0.1], [-2 + k * 0.16, 2.5 + k * 1.3, -0.2], [-2 + k * 0.2, 3.3 + k * 1.24, -0.14]], 0.3 - k * 0.024, seed * 5 + k, { rings: 9, sides: 7 });
  slung(K, [-0.5, 6.3, 0.76 * face], [-0.95, 3.2, 1.0 * face], 0.5, { sag: 0.5, seed });
  aim(K, G, [-0.1, 1, 0.98 * face], { yaw: face > 0 ? 0 : Math.PI, size: 1.16 }, () => skull(K, G, { seed, horns: 1 }));
  return pieces(K, G);
}

/** A ring of small fangs round a pool of hellfire four metres across. The fire is drawn apart. */
export function buildFangRim(seed) {
  const [K, G] = trio(seed + 590);
  K.vary = 0.05;
  const n = 34;
  const R = (q) => 2.46 + (noise3(Math.cos(q) * 2 + 5, 0, Math.sin(q) * 2 + 5, seed) - 0.5) * 0.34;
  const prof = [[-0.5, -0.06], [-0.36, 0.13], [-0.1, 0.3], [0.16, 0.26], [0.36, 0.1], [0.5, -0.03]];
  const grid = (i, j) => {
    const k = ((i % n) + n) % n;
    const q = (k / n) * TAU;
    const [o, y] = prof[j];
    const r = R(q) + o * (0.9 + hash3(k, j, seed, 831) * 0.24);
    return [Math.cos(q) * r, y * (0.7 + hash3(k, j, seed, 832) * 0.7), Math.sin(q) * r];
  };
  shell(K, n, 5, grid, (i, j, m) => rock(i, j, seed, (j === 0 ? 0.2 : 0.4) + m[1] * 0.12), { wrap: true, side: -1, stuff: SKIN.CLAY, smooth: 0.15 });
  // The fire has got into the inside of it.
  const spot = between(grid, 5);
  for (let k = 0; k < 11; k++) {
    const i = (k + h1(k, seed, 3) * 0.7) * (n / 11);
    vein(K, G, spot, Array.from({ length: 4 }, (_, q) => [i + (hash3(k, q, seed, 833) - 0.5) * 1.2, 0.25 + q * 0.68]), (t) => 0.05 * (1.05 - t), (t) => heat(0.66 - t * 0.5), { side: -1, lip: ROCK[0], lift: 0.025 });
  }
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * TAU + (h1(k, seed, 2) - 0.5) * 0.12;
    const h = 0.5 + h1(k, seed) * 0.8;
    const P = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    tusk(K, [P(2.46, 0.02), P(2.78, h * 0.6), P(2.52, h + 0.2)], 0.2 + h * 0.03, seed * 3 + k, { rings: 7 + Math.round(h * 2), sides: 6 });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Broken Seal, above ground ------------------------------------------------------------ */

const inside = (P, x, y, by) => P.every((a, k) => {
  const b = P[(k + 1) % P.length];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l > by;
});

/** A piece of the seal that was over the Pit: carved pale stone a metre thick, its letters still alight. Lies tilted. */
export function buildSealShard(seed) {
  const [K, G] = trio(seed + 600);
  K.vary = 0.03;
  const n = 5 + (seed % 3);
  const R = 2.1 + h1(9, seed);
  // Its edges, each a line it was broken along; the corners are where they meet.
  const cut = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU + h1(k, seed) * 0.6;
    return [Math.cos(a), Math.sin(a), R * (0.6 + h1(k, seed, 1) * 0.36)];
  });
  const tilt = 0.18 + h1(8, seed) * 0.34;
  let P = [[-9, -9], [9, -9], [9, 9], [-9, 9]];
  // The last of them is where it goes into the ground.
  for (const [c, s, r] of [...cut, [-1, 0, 0.72 / tilt]]) P = P.flatMap((p, k) => {
    const q = P[(k + 1) % P.length];
    const [a, b] = [r - p[0] * c - p[1] * s, r - q[0] * c - q[1] * s];
    const m = () => lerp3([...p, 0], [...q, 0], a / (a - b)).slice(0, 2);
    return a >= 0 ? (b >= 0 ? [p] : [p, m()]) : b >= 0 ? [m()] : [];
  });
  // Broken edges: each run of it knocked in and out a little.
  const edge = P.flatMap((p, k) => {
    const q = P[(k + 1) % P.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const m = Math.max(1, Math.round(l / 0.55));
    const nrm = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    return Array.from({ length: m }, (_, i) => {
      const d = i ? -hash3(k, i, seed, 834) * 0.13 : -0.02;
      return [lerp(p[0], q[0], i / m) + nrm[0] * d, lerp(p[1], q[1], i / m) + nrm[1] * d];
    });
  });
  const at = (x, z, y) => [x, 0.4 + x * tilt + y, z];
  const N = unit([-tilt, 1, 0]);
  const STONE = [0x5e554e, 0x7c7268, 0x9a8f82, 0xb8ac9c, 0xd0c5b2];
  const mid = edge.reduce((s, p) => [s[0] + p[0] / edge.length, s[1] + p[1] / edge.length], [0, 0]);
  const m = edge.length;
  const rows = [[0.98, -0.36], [1, -0.16], [0.985, 0.04], [1, 0.27], [0.965, 0.36]];
  const side = (i, j) => {
    const [x, z] = edge[((i % m) + m) % m];
    const [w, y] = rows[j];
    const k = w - (j === 2 || j === 1 ? hash3(((i % m) + m) % m, j, seed, 835) * 0.05 : 0);
    const p = at(mid[0] + (x - mid[0]) * k, mid[1] + (z - mid[1]) * k, y);
    return [p[0], Math.max(p[1], -0.02), p[2]];
  };
  const under = (i, j) => [side(i, j), side(i + 1, j), side(i, j + 1), side(i + 1, j + 1)].every((p) => p[1] < 0);
  shell(K, m, 4, side, (i, j, o) => (under(i, j) ? null : tone(STONE, [0.22, 0.34, 0.44, 0.74][j] + (hash3(i, j, seed, 836) - 0.5) * 0.12 + o[1] * 0.1)), { wrap: true, stuff: SKIN.PLASTER, smooth: 0.1 });
  const c = at(...mid, 0.36);
  K.next();
  for (let i = 0; i < m; i++) K.face([c, side(i, 4), side(i + 1, 4)], N, tone(STONE, 0.64 + (hash3(i, 7, seed, 836) - 0.5) * 0.08), { stuff: SKIN.PLASTER });
  // Rings of letters, as they ran round the whole of it: every one of them the same word.
  const [cx, cz] = [Math.cos(seed) * 5.4, Math.sin(seed) * 5.4];
  const Q = edge.map(([x, z]) => [mid[0] + (x - mid[0]) * 0.96, mid[1] + (z - mid[1]) * 0.96]);
  const top = (x, z, d) => go(at(x, z, 0.36), N, d);
  const spot = (r, a) => [Math.cos(a) * r - cx, Math.sin(a) * r - cz];
  for (const r of [4.1, 5.4, 6.7]) for (const e of [-0.09, 0.09]) {
    const s = 0.24 / r;
    for (let a = 0; a < TAU; a += s) {
      const S = [spot(r + e - 0.025, a), spot(r + e + 0.025, a), spot(r + e + 0.025, a + s), spot(r + e - 0.025, a + s)];
      if (S.every(([x, y]) => inside(Q, x, y, 0.02))) K.face(S.map(([x, y]) => top(x, y, 0.012)), N, 0x4e463f, { stuff: SKIN.DARK });
    }
  }
  for (const r of [4.75, 6.05]) {
    const s = 0.37 / r;
    for (let k = 0; k * s < TAU; k++) {
      const a = k * s;
      const [x, y] = spot(r, a);
      if (!inside(Q, x, y, 0.2) || k % 6 === 5) continue;
      const [u, v] = [[-Math.sin(a), Math.cos(a)], [Math.cos(a), Math.sin(a)]];
      const put = (p, q, d) => top(x + u[0] * p + v[0] * q, y + u[1] * p + v[1] * q, d);
      rune(G, put, 0, -0.25, 0.52, k % 6, hash3(k, r, seed, 837) > 0.25 ? 0xffd890 : 0xb4742c, { d: 0.02, stuff: SKIN.BARE });
    }
  }
  return pieces(K, G);
}

/** Where the ground split when the seal broke: a star of cracks nine metres across, lit from under. Flat enough to walk over. */
export function buildRift(seed) {
  const [K, G] = trio(seed + 610);
  K.foot = 1;
  K.vary = 0.05;
  const arms = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * TAU + h1(k, seed) * 0.4;
    const l = 2.6 + h1(k, seed, 1) * 2.2;
    const b = a + (h1(k, seed, 2) - 0.5) * 0.9;
    return { a, at: bend([[0, 0, 0], [Math.cos(a) * l * 0.5, 0, Math.sin(a) * l * 0.5], [Math.cos(b) * l, 0, Math.sin(b) * l]]) };
  });
  const m = 7;
  // Both banks of every arm, from where it leaves the middle to its end.
  const bank = arms.map(({ at }, k) => [-1, 1].map((s) => Array.from({ length: m + 1 }, (_, q) => {
    const t = 0.3 + (q / m) * 0.7;
    const f = unit(sub(at(Math.min(1, t + 0.02)), at(t - 0.02)));
    const w = 0.4 * (1 - q / m) ** 0.8 * (0.75 + hash3(k * 2 + s, q, seed, 838) * 0.5) + 0.02;
    return go(at(t), [-f[2] * s, 0, f[0] * s], w);
  })));
  arms.forEach((_, k) => {
    const n = arms[(k + 1) % 9];
    // Between this arm and the next the rock runs in to a point.
    const [L, R] = [bank[k][1], bank[(k + 1) % 9][0]];
    const mid = Math.atan2(Math.sin(arms[k].a) + Math.sin(n.a), Math.cos(arms[k].a) + Math.cos(n.a));
    const V = [Math.cos(mid) * 0.62, 0, Math.sin(mid) * 0.62];
    const line1 = [...L.slice().reverse(), V, ...R];
    for (let q = 0; q < line1.length - 1; q++) {
      const [a, b] = [line1[q], line1[q + 1]];
      const f = unit(sub(b, a));
      const o = (i) => {
        const p = line1[i];
        const g = unit(sub(line1[Math.min(line1.length - 1, i + 1)], line1[Math.max(0, i - 1)]));
        const high = 0.05 + (0.1 + hash3(k, i, seed, 839) * 0.13) * Math.min(1, Math.min(i, line1.length - 1 - i) / 3);
        const out = [g[2], 0, -g[0]];
        return [p, go(p, UP, high), go(go(p, out, 0.13 + hash3(k, i, seed, 840) * 0.1), UP, high * 0.82), go(p, out, 0.32 + hash3(k, i, seed, 841) * 0.14)];
      };
      const [A, B] = [o(q), o(q + 1)];
      const out = [f[2], 0, -f[0]];
      K.next();
      K.face([A[0], B[0], B[1], A[1]], go([0, 0, 0], out, -1), mix(ROCK[0], DEEP, 0.4), { stuff: SKIN.CLAY });
      K.face([A[1], B[1], B[2], A[2]], UP, rock(q, k, seed, 0.62), { stuff: SKIN.CLAY });
      K.face([A[2], B[2], B[3], A[3]], [out[0], 0.6, out[2]], rock(q, k + 20, seed, 0.4), { stuff: SKIN.CLAY });
    }
    // The fire in it.
    const [l, r] = bank[k];
    for (let q = 0; q < m; q++) G.next().face([l[q], r[q], r[q + 1], l[q + 1]].map((p) => go(p, UP, 0.03)), UP, heat(0.72 - (q / m) * 0.62 + (hash3(k, q, seed, 842) - 0.5) * 0.12), { stuff: SKIN.BARE });
    const W = [Math.cos(mid) * 0.62, 0.03, Math.sin(mid) * 0.62];
    const O = [0, 0.03, 0];
    G.face([O, go(r[0], UP, 0.03), W], UP, heat(0.92), { stuff: SKIN.BARE });
    G.face([O, W, go(bank[(k + 1) % 9][0][0], UP, 0.03)], UP, heat(0.92), { stuff: SKIN.BARE });
    G.face([O, go(l[0], UP, 0.03), go(r[0], UP, 0.03)], UP, heat(0.96), { stuff: SKIN.BARE });
  });
  return pieces(K, G);
}
