import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { go, lerp3 } from './cutKit.js';
import { pot, shield, IRON_DARK } from './furnish.js';
import * as T from './tribeKit.js';

/**
 * Props for the two jungle tribe villages of the Northern Jungle: round mud huts,
 * huts raised on stilts, the chief's longhouse, carved totem poles, fire pits,
 * drying racks, palisade stakes, the village gate, pots and baskets, a log drum
 * and a dugout canoe. Built of barked poles, cane, cord, thatch and painted daub (tribeKit.js).
 */

const TAU = Math.PI * 2;
const { UP, ringAt, OCHRE, RED, CHALK, SOOT, TEAL, GOLD, CORD, BONE, FEATHER, POLE, CANE, THATCH } = T;

/** A round wattle-and-daub hut with a painted band, a doorway on +z and a cone of thatch; `stilt` raises it on a deck. */
function roundHut(seed, stilt) {
  const K = new Joiner(seed);
  const wall = 2.375;
  const y0 = stilt ? 1.875 : 0.25;
  const top = stilt ? 4.25 : 2.5;
  const doorH = 1.75;
  const paint = seed % 2 ? [OCHRE, CHALK] : [TEAL, CHALK];
  if (stilt) deck(K, seed);
  else {
    K.drum([0, 0, 0], 2.7, 0, 0.25, T.STONE, { row: 0.25, long: 0.6, out: 0.045, mortar: 0x4c4438, top: false, seed });
    K.disc([0, 0.24, 0], 'y', 2.7, 0x7a5c3c, { sides: 24, stuff: SKIN.EARTH });
  }
  // The daub: a round wall open at the door, a dark foot, a painted band standing a finger out of it.
  const [from, to] = [0.25 + 0.0345, 1.25 - 0.0345];
  const sides = 22;
  const arc = { sides, from, to, stuff: SKIN.PLASTER, vary: false };
  const v = (y) => y0 + y;
  K.turn([0, 0, 0], 'y', [[wall + 0.05, v(0)], [wall + 0.01, v(0.3), shade(T.EARTH, 1.12)], [wall, v(1.1), T.MUD], [wall, top, shade(T.MUD, 1.06)]], arc);
  K.turn([0, 0, 0], 'y', [[wall, v(1.1)], [wall + 0.03, v(1.12), SOOT], [wall + 0.03, v(1.2), SOOT], [wall + 0.03, v(1.68), paint[0]], [wall + 0.03, v(1.76), SOOT], [wall, v(1.78), SOOT]], arc);
  T.zigzag(K, wall + 0.042, v(1.22), v(1.66), sides, from, to, paint[1], { w: 0.13 });
  // Hands of chalk and dots pressed low on the wall.
  K.of(SKIN.PLASTER);
  for (let j = 1; j < sides; j += 2) for (const [e, y, r] of [[0, 0.72, 0.075], [0.18, 0.86, 0.035], [-0.18, 0.86, 0.035]]) {
    const a = (from + ((to - from) * (j + 0.5 + e)) / sides) * TAU;
    K.disc(ringAt(a, wall * Math.cos((e * TAU * 0.93) / sides) + 0.012, v(y)), [Math.cos((from + ((to - from) * (j + 0.5)) / sides) * TAU), 0, Math.sin((from + ((to - from) * (j + 0.5)) / sides) * TAU)], r, j % 4 === 1 ? CHALK : RED, { sides: 7, stuff: SKIN.PLASTER });
  }
  K.of();
  // Posts of the frame showing through the daub.
  for (let j = 0; j <= sides; j += 2) {
    const a = (from + ((to - from) * j) / sides) * TAU;
    if (j === 0 || j === sides) continue;
    T.pole(K, ringAt(a, wall, v(0)), ringAt(a, wall - 0.02, top), 0.085, j + seed, { sides: 6, ends: '' });
  }
  // The doorway: carved posts, a lintel with its ends standing out, dark within, a curtain of beads half across it.
  const dz = wall - 0.04;
  const dx = 0.56;
  K.next();
  K.of(SKIN.DARK).face([[-dx, v(0), dz - 0.42], [dx, v(0), dz - 0.42], [dx, v(doorH + 0.2), dz - 0.42], [-dx, v(doorH + 0.2), dz - 0.42]], [0, 0, 1], 0x1c140e);
  K.of(SKIN.EARTH).face([[-dx, v(0.012), dz - 0.42], [dx, v(0.012), dz - 0.42], [dx, v(0.012), dz + 0.1], [-dx, v(0.012), dz + 0.1]], UP, 0x4a3524, { tones: [0.4, 0.4, 1, 1] });
  for (const s of [-1, 1]) K.of(SKIN.PLASTER).face([[s * dx, v(0), dz - 0.42], [s * dx, v(doorH + 0.2), dz - 0.42], [s * dx, v(doorH + 0.2), dz], [s * dx, v(0), dz]], [-s, 0, 0], T.MUD, { tones: [0.4, 0.4, 0.9, 0.9] });
  K.of(SKIN.PLASTER).face([[-0.62, v(doorH), dz + 0.03], [0.62, v(doorH), dz + 0.03], [0.62, top, dz + 0.03], [-0.62, top, dz + 0.03]], [0, 0, 1], T.MUD);
  K.of();
  for (const s of [-1, 1]) T.painted(K, s * (dx + 0.06), dz + 0.06, v(0), v(doorH + 0.18), 0.1, [OCHRE, RED, TEAL], { band: 0.27, sides: 7, k: s > 0 ? 0 : 1 });
  T.pole(K, [-0.98, v(doorH + 0.1), dz + 0.12], [0.98, v(doorH + 0.14), dz + 0.12], 0.1, seed, { r1: 0.09 });
  for (const s of [-1, 1]) {
    T.knot(K, [s * (dx + 0.06), v(doorH + 0.11), dz + 0.21], 0.1);
    for (const e of [0.16, 0.3]) T.lash(K, [s * e, v(doorH + 0.12), dz + 0.12], [1, 0, 0], 0.095, 1, e > 0.2 ? RED : CHALK, { thick: 0.035 });
  }
  for (let k = 0; k < 9; k++) {
    const x = (k / 8 - 0.5) * 0.92;
    const len = 0.5 + Math.abs(k - 4) * 0.17;
    T.beads(K, [x, v(doorH), dz + 0.08], len, { r: 0.034, n: Math.round(len / 0.13), k, end: k % 2 ? null : 0.13 });
  }
  T.thatchCone(K, { y0: top - 0.26, y1: top + 3, r0: 3.2, wall, seed, tones: stilt ? THATCH.map((c) => shade(c, 0.95)) : THATCH });
  T.topknot(K, 0, top + 3.1, 0, seed);
  if (!stilt) {
    K.in([0.05, 0, 3.1], 0.08, () => T.mat(K, 1.0, 0.62));
    K.in([1.5, 0, 2.86], 0.4, () => pot(K, { h: 0.66, r: 0.3, clay: 0xb0623a, form: 1 }));
    K.in([-1.5, 0, 2.9], 0, () => T.basket(K, { r: 0.24, h: 0.36, fill: seed % 2 ? [0xffc23f, 0xe85a2a] : [0x7ab44a, 0xd8a83a], sides: 10 }));
  }
  return pieces(K);
}

/** What holds a hut over the wet: six trunks, a floor of split logs, a rail of cane, a ladder down the front. */
function deck(K, seed) {
  const y = 1.875;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const foot = ringAt(a, 2.42, 0);
    T.pole(K, foot, ringAt(a, 2.25, y - 0.2), 0.2, i + seed, { r1: 0.16, sides: 8, ends: '' });
    T.lash(K, ringAt(a, 2.35, 0.86), UP, 0.182, 3, CORD, { sides: 8, thick: 0.03 });
    T.footing(K, foot[0], foot[2], 0.26, 5, i + seed);
    const b = a + TAU / 6;
    T.pole(K, ringAt(a, 2.3, 0.5), ringAt(b, 2.2, y - 0.3), 0.06, i, { sides: 5, ends: '' });
  }
  for (let k = -1; k <= 1; k++) {
    const l = Math.sqrt(2.86 ** 2 - (k * 1.5) ** 2);
    T.pole(K, [k * 1.5, y - 0.24, -l], [k * 1.5, y - 0.24, l], 0.1, k + 5, { sides: 6 });
  }
  const r = 2.98;
  K.disc([0, y, 0], 'y', r, (k) => shade(0x8a6238, 0.9 + hash3(k, 2, seed, 730) * 0.24), { sides: 24, boards: 17, stuff: SKIN.WOOD, turn: 0 });
  K.disc([0, y - 0.14, 0], [0, -1, 0], r, 0x4e3620, { sides: 24, stuff: SKIN.WOOD });
  K.turn([0, 0, 0], 'y', [[r, y - 0.14], [r + 0.02, y - 0.07, 0x6b4a2c, SKIN.ROUGH], [r, y, 0x6b4a2c, SKIN.ROUGH]], { sides: 24, smooth: false });
  // The rail, open at the ladder.
  const n = 15;
  const [a0, a1] = [TAU * 0.25 + 0.27, TAU * 1.25 - 0.27];
  const at = (k, yy) => ringAt(a0 + ((a1 - a0) * k) / n, 2.87, yy);
  for (let k = 0; k <= n; k++) T.cane(K, at(k, y), at(k, y + 0.68 + (k === 0 || k === n ? 0.14 : 0)), k === 0 || k === n ? 0.055 : 0.04, k, { node: 0.34, sides: 5, ends: 'b' });
  for (const yy of [0.62, 0.32]) K.line(Array.from({ length: n + 1 }, (_, k) => at(k, y + yy)), 0.034, CANE[yy > 0.5 ? 0 : 1], { sides: 5, stuff: SKIN.WOOD });
  for (let k = 0; k < n; k++) K.bar(at(k, y + 0.05), at(k + 1, y + 0.6), 0.03, 0.03, CANE[2], { stuff: SKIN.WOOD, skip: 'nf' });
  for (const k of [0, n]) T.lash(K, at(k, y + 0.62), UP, 0.055, 2, RED, { thick: 0.024 });
  // The ladder leans on the deck's edge.
  const L = (x, t) => [x, (y + 0.1) * (1 - t), 2.98 + t * 0.86];
  for (const x of [-0.44, 0.44]) T.pole(K, go(L(x, 0), UP, 0.16), L(x, 1), 0.062, x > 0 ? 1 : 2, { sides: 6, ends: 'a' });
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    T.cane(K, go(L(-0.56, t), UP, 0.05), go(L(0.56, t), UP, 0.05), 0.045, k, { node: 0.36, sides: 5 });
    for (const x of [-0.44, 0.44]) T.lash(K, go(L(x, t), UP, 0.05), [1, 0, 0], 0.046, 1, CORD, { thick: 0.036, sides: 5 });
  }
}

/** The chief's longhouse: a saddle-backed thatch on carved porch posts, a painted frieze, crossed horn boards at the gables. */
function longhouse(seed) {
  const K = new Joiner(seed);
  const [X, Z, B] = [4.5, 2, 0.375];
  const top = 2.9;
  // The floor: beaten earth in a kerb of stones, the porch paved.
  K.masonry(-4.86, 0, -2.36, 4.86, B, 3.1, T.STONE, { row: 0.375, long: 0.7, out: 0.04, mortar: 0x4c4438, seed });
  K.of(SKIN.EARTH).face([[-4.86, B, -2.36], [-4.86, B, 3.1], [4.86, B, 3.1], [4.86, B, -2.36]], UP, 0x7a5c3c, { rims: [1, 1, 1, 1] });
  K.of();
  for (let k = 0; k < 16; k++) {
    const q = (n) => hash3(k, n, seed, 731);
    K.chunk([-4.3 + (k % 8) * 1.22 + q(1) * 0.3, B - 0.01, 2.42 + Math.floor(k / 8) * 0.42], [0.34 + q(2) * 0.16, 0.05, 0.19 + q(3) * 0.05], T.STONE[k % 4], { n: 7, seed: k, stuff: SKIN.STONE, under: 0.2 });
  }
  K.in([0, 0, 3.16], 0, () => K.box(-0.8, 0, -0.06, 0.8, 0.2, 0.34, T.STONE[1], { stuff: SKIN.STONE }));
  // Walls of daub in a frame of posts, each side open where the way or the light comes in.
  const daub = (a, b, o, holes = []) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (l, y, d = 0) => { const t = l / len; return [a[0] + (b[0] - a[0]) * t + o[0] * d, y, a[1] + (b[1] - a[1]) * t + o[2] * d]; };
    const cuts = [[0, holes[0]?.[0] ?? len], ...holes.map((h, k) => [h[1], holes[k + 1]?.[0] ?? len])];
    const field = (l0, l1, y0, y1, c, d, st = SKIN.PLASTER) => { K.next(); K.of(st).face([at(l0, y0, d), at(l1, y0, d), at(l1, y1, d), at(l0, y1, d)], o, c); };
    const span = (l0, l1, y0, y1) => {
      const bands = [[B, 0.7, shade(T.EARTH, 1.12), 0.04], [0.7, 1.36, T.MUD, 0], [1.36, 1.42, SOOT, 0.03], [1.42, 1.86, RED, 0.03], [1.86, 1.92, SOOT, 0.03], [1.92, top, shade(T.MUD, 1.06), 0]];
      for (const [p, q, c, d] of bands) if (q > y0 + 0.01 && p < y1 - 0.01) field(l0, l1, Math.max(p, y0), Math.min(q, y1), c, d);
      if (y0 > 1.36 || y1 < 1.92) return;
      // Chalk teeth along the frieze.
      const n = Math.max(2, Math.round((l1 - l0) / 0.36));
      for (let k = 0; k < n; k++) {
        const [u, w] = [l0 + ((l1 - l0) * k) / n, l0 + ((l1 - l0) * (k + 1)) / n];
        K.next();
        K.of(SKIN.PLASTER).face([at(u, 1.45, 0.042), at(w, 1.45, 0.042), at((u + w) / 2, 1.83, 0.042)], o, CHALK);
        K.face([at(u + (w - u) * 0.28, 1.45, 0.047), at(w - (w - u) * 0.28, 1.45, 0.047), at((u + w) / 2, 1.66, 0.047)], o, k % 2 ? OCHRE : TEAL);
      }
    };
    for (const [l0, l1] of cuts) span(l0, l1, B, top);
    for (const [l0, l1, y0, y1] of holes) {
      if (y0 > B) span(l0, l1, B, y0);
      span(l0, l1, y1, top);
      K.of(SKIN.DARK).face([at(l0, y0, -0.3), at(l1, y0, -0.3), at(l1, y1, -0.3), at(l0, y1, -0.3)], o, 0x1c140e);
      for (const [l, s] of [[l0, 1], [l1, -1]]) K.of(SKIN.PLASTER).face([at(l, y0, 0), at(l, y1, 0), at(l, y1, -0.3), at(l, y0, -0.3)], [s * (b[0] - a[0]), 0, s * (b[1] - a[1])], T.MUD, { tones: [0.9, 0.9, 0.4, 0.4] });
      K.face([at(l0, y0, 0), at(l1, y0, 0), at(l1, y0, -0.3), at(l0, y0, -0.3)], UP, T.EARTH, { tones: [1, 1, 0.4, 0.4] });
    }
    K.of();
    const n = Math.round(len / 1.3);
    for (let k = 0; k <= n; k++) {
      const l = (len * k) / n;
      if (holes.some((h) => l > h[0] - 0.12 && l < h[1] + 0.12)) continue;
      T.pole(K, at(l, B, 0.02), at(l, top, 0.02), 0.11, k + seed, { sides: 6, ends: '' });
    }
  };
  daub([-X, Z], [X, Z], [0, 0, 1], [[1.5, 2, 1.0, 1.36], [4, 5, B, 2.06], [7, 7.5, 1.0, 1.36]]);
  daub([X, -Z], [-X, -Z], [0, 0, -1]);
  daub([X, Z], [X, -Z], [1, 0, 0]);
  daub([-X, -Z], [-X, Z], [-1, 0, 0]);
  // The door: carved posts, a painted lintel, beads.
  for (const s of [-1, 1]) T.painted(K, s * 0.6, Z + 0.06, B, 2.3, 0.12, [OCHRE, TEAL, RED], { band: 0.3, k: s > 0 ? 1 : 0 });
  T.pole(K, [-1.0, 2.16, Z + 0.14], [1.0, 2.16, Z + 0.14], 0.12, 2, { r1: 0.12 });
  for (const s of [-1, 1]) for (const e of [0.12, 0.3]) T.lash(K, [s * e, 2.16, Z + 0.14], [1, 0, 0], 0.12, 1, e > 0.2 ? RED : CHALK, { thick: 0.045 });
  for (let k = 0; k < 9; k++) T.beads(K, [(k / 8 - 0.5) * 0.9, 2.05, Z + 0.1], 0.42 + Math.abs(k - 4) * 0.2, { r: 0.036, n: 4 + Math.abs(k - 4), k, end: k % 2 ? null : 0.14 });
  // Shields hung beside it.
  for (const s of [-1, 1]) K.in([s * 1.13, 1.42, Z + 0.09], 0, () => {
    shield(K, { r: 0.36, paint: s < 0 ? RED : TEAL, rim: 0x5e4026, boss: GOLD, boards: 5, sides: 12 });
    for (let k = 0; k < 3; k++) T.feather(K, [(k - 1) * 0.12, -0.32, 0.03], [(k - 1) * 0.3, -1, 0], 0.36, 0.12, FEATHER[(k + (s > 0 ? 1 : 0)) % 5], { tip: SOOT });
  });
  // The porch: six carved posts carrying a beam.
  for (const x of [-4.4, -2.66, -0.95, 0.95, 2.66, 4.4]) T.painted(K, x, 2.8, B, 2.42, 0.135, [OCHRE, TEAL, RED], { band: 0.34, k: x > 0 ? 1 : 0 });
  T.pole(K, [-4.95, 2.5, 2.8], [4.95, 2.5, 2.8], 0.1, 3, { r1: 0.1 });
  // The roof: a ridge that lifts toward both ends, thatch in courses, flatter over the porch.
  const RX = 5.1;
  const cols = 6;
  const ridge = (x) => 4.86 + 0.42 * Math.abs(x / RX) ** 2;
  const flare = (x, t) => x * (0.955 + 0.045 * t);
  const xs = Array.from({ length: cols + 1 }, (_, k) => -RX + (RX * 2 * k) / cols);
  const lift = (x) => 0.14 * Math.abs(x / RX) ** 2;
  const slope = (x, s, t) => {
    // t 0 at the ridge, 1 at the wall plate, 2 at the porch's eave (front only).
    if (t <= 1) return [flare(x, t === 0 ? 1.35 : 0.6), ridge(x) + (top + 0.06 + lift(x) - ridge(x)) * t, s * 2.18 * t];
    return [flare(x, 0.6), top + 0.06 + lift(x) + (2.52 + lift(x) - top - 0.06) * (t - 1), s * (2.18 + (s > 0 ? 1.06 : 0.5) * (t - 1))];
  };
  const X_ = (u) => -RX + RX * 2 * u;
  for (const s of [-1, 1]) {
    T.thatchSlope(K, (u, v) => slope(X_(u), s, 1.04 * (1 - v)), [0, 1, s], { rows: 7, cols: 17, seed: seed + s });
    T.thatchSlope(K, (u, v) => slope(X_(u), s, 2 - 1.04 * v), [0, 1, s * 0.3], { rows: s > 0 ? 3 : 2, cols: 17, seed: seed + s + 40 });
    // Its underside, and the ends that stand past the gables.
    K.of(SKIN.STRAW, [0, 1, 0]);
    for (let k = 0; k < cols; k++) {
      const [a, b] = [xs[k], xs[k + 1]];
      K.next();
      K.face([slope(a, s, 2), slope(b, s, 2), slope(b, s, 1), slope(a, s, 1)].map((p) => go(p, UP, -0.03)), [0, -1, 0], 0x6a5a30, { tones: [0.9, 0.9, 0.55, 0.55] });
      if (k === 0 || k === cols - 1) K.face([slope(a, s, 1), slope(b, s, 1), slope(b, s, 0), slope(a, s, 0)].map((p) => go(p, UP, -0.03)), [0, -1, -s * 0.6], 0x6a5a30);
    }
    K.of();
  }
  for (let k = 0; k <= 12; k++) {
    const x = -4.7 + (9.4 * k) / 12;
    K.bar(go(slope(x, 1, 1), UP, -0.12), go(slope(x, 1, 1.97), UP, -0.12), 0.07, 0.08, POLE[k % 4], { up: UP, stuff: SKIN.ROUGH });
  }
  // Fringe along the eaves.
  for (const s of [-1, 1]) for (let k = 0; k < 24; k++) {
    const p = slope(-RX + (RX * 2 * (k + 0.5)) / 24, s, 2);
    K.bar(p, go(p, [(hash3(k, 3, seed, 732) - 0.5) * 0.4, -1, s * 0.3], 0.14 + hash3(k, 4, seed, 732) * 0.14), 0.07, 0.02, T.THATCH_DARK[k % 3], { stuff: SKIN.STRAW, to: [0.3, 0.5], skip: 'nf' });
  }
  // The ridge: a roll of straw bound to its pole.
  const line = Array.from({ length: 9 }, (_, k) => { const x = -5.05 + (10.1 * k) / 8; return [flare(x, 1.35), ridge(x) + 0.1, 0]; });
  K.line(line, 0.17, THATCH[1], { sides: 7, stuff: SKIN.STRAW });
  K.line(line.map((p) => go(p, UP, 0.17)), 0.06, POLE[1], { sides: 6, stuff: SKIN.ROUGH });
  for (let k = 0; k < 8; k++) {
    const m = lerp3(line[k], line[k + 1], 0.5);
    for (const e of [-0.06, 0.06]) K.turn(go(m, [1, 0, 0], e), 'x', [[0.165, -0.022], [0.19, 0, CORD, SKIN.ROPE], [0.165, 0.022, CORD, SKIN.ROPE]], { sides: 8 });
  }
  // The gables: cane laid slantwise, a painted mask, and boards crossing over the peak like horns.
  for (const e of [-1, 1]) {
    const x = e * (X + 0.02);
    const P = ridge(X) - 0.12;
    K.next();
    K.of(SKIN.STRAW, [0, 1, 0]).face([[x, top - 0.02, -2.18], [x, top - 0.02, 2.18], [x, slope(X, 1, 1)[1], 2.18], [x, ridge(X), 0], [x, slope(X, 1, 1)[1], -2.18]], [e, 0, 0], 0x9a7c44);
    K.of();
    for (let k = -5; k <= 5; k++) {
      const z = k * 0.36;
      const h = (P - top) * (1 - Math.abs(z) / 2.05);
      if (h > 0.12) T.cane(K, [x + e * 0.04, top, z], [x + e * 0.04, top + h - 0.06, z], 0.055, k + 5, { node: 0.4, sides: 5, ends: '' });
    }
    T.pole(K, [x + e * 0.1, top + 0.02, -2.1], [x + e * 0.1, top + 0.02, 2.1], 0.09, 1);
    K.in([x + e * 0.13, top + 0.34, 0], { yaw: (e * Math.PI) / 2 }, () => mask(K, 0.62, e > 0 ? OCHRE : TEAL));
    // Boards along the thatch's end, crossing over the ridge.
        for (const s of [-1, 1]) {
      const [a, b] = [slope(e * RX, s, 1.1), slope(e * RX, s, 0)];
      const f = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...f);
      const d = f.map((q) => q / l);
      const A = [a[0] + e * 0.05 + s * 0.03, a[1] + 0.1, a[2]];
      const tip = go([b[0] + e * 0.05 + s * 0.03, b[1] + 0.16, b[2]], d, 0.86);
      K.bar(A, tip, 0.06, 0.24, s > 0 ? 0x7a3a22 : 0x6b4a2c, { up: [0, 1, 0], stuff: SKIN.WOOD, to: [1, 0.5] });
      const L = l + 0.86;
      for (let k = 0; k < 7; k++) {
        const p = go(A, d, ((k + 0.7) / 7.6) * L);
        K.bar(go(p, d, -0.07), go(p, d, 0.07), 0.07, 0.14 * (1 - k * 0.05), k % 2 ? CHALK : OCHRE, { up: [0, 1, 0], stuff: SKIN.PLASTER });
      }
    }
    T.topknot(K, e * 5.0, ridge(RX) + 0.44, 0, seed + e, { n: 7, size: 0.72 });
  }
  return pieces(K);
}

/** A painted mask facing +z, its chin at y = 0, `h` tall. */
function mask(K, h, color, plumes = true) {
  const w = h * 0.72;
  const O = [[0, 0], [0.34, 0.16], [0.5, 0.5], [0.42, 0.84], [0, 1], [-0.42, 0.84], [-0.5, 0.5], [-0.34, 0.16]].map(([x, y]) => [x * w, y * h]);
  const m = [0, h * 0.52, h * 0.2];
  O.forEach((p, k) => {
    const q = O[(k + 1) % 8];
    K.next();
    K.of(SKIN.WOOD, UP).face([[p[0], p[1], 0.02], [q[0], q[1], 0.02], m], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - h * 0.5, h * 0.4], shade(k < 4 ? color : mix(color, SOOT, 0.12), 1));
    if (plumes) K.face([[p[0], p[1], 0.02], [q[0], q[1], 0.02], [q[0], q[1], -0.04], [p[0], p[1], -0.04]], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - h * 0.5, 0], SOOT);
  });
  K.of();
  for (const s of [-1, 1]) {
    K.bar([s * w * 0.08, h * 0.66, h * 0.17], [s * w * 0.42, h * 0.74, h * 0.09], h * 0.09, h * 0.07, SOOT, { stuff: SKIN.WOOD, up: UP });
    K.disc([s * w * 0.23, h * 0.56, h * 0.15], [s * 0.35, 0.1, 1], h * 0.085, CHALK, { sides: 7, stuff: SKIN.BONE });
    K.disc([s * w * 0.23, h * 0.56, h * 0.156], [s * 0.35, 0.1, 1], h * 0.04, SOOT, { sides: 5, stuff: SKIN.DARK });
  }
  K.bar([0, h * 0.68, h * 0.16], [0, h * 0.38, h * 0.24], h * 0.09, h * 0.08, shade(color, 1.2), { stuff: SKIN.WOOD, up: [0, 0, 1], to: [1.5, 1.1] });
  K.box(-w * 0.26, h * 0.17, h * 0.05, w * 0.26, h * 0.3, h * 0.155, SOOT, { stuff: SKIN.DARK });
  K.of(SKIN.BONE);
  for (let k = 0; k < 4; k++) K.face([[(k - 2) * w * 0.12 + 0.012, h * 0.24, h * 0.162], [(k - 1) * w * 0.12 - 0.012, h * 0.24, h * 0.162], [(k - 1) * w * 0.12, h * 0.3, h * 0.166], [(k - 2) * w * 0.12, h * 0.3, h * 0.166]], [0, 0, 1], CHALK);
  K.of();
  if (plumes) for (const s of [-1, 0, 1]) T.feather(K, [s * w * 0.2, h * 0.95, 0], [s * 0.5, 1, 0], h * 0.46, h * 0.15, FEATHER[s + 1], { tip: SOOT });
}

const FUR = [TEAL, OCHRE, RED, 0x3a6a8a];

/** A carved totem: bear, raven, chief and frog one above the other, a thunderbird with its wings out at the top. */
function totem(seed) {
  const K = new Joiner(seed + 80);
  const r = 0.37;
  const part = (y0, h, kind) => {
    const base = FUR[(kind + seed) % 4];
    const low = shade(base, 0.72);
    const skin = mix(0x8a6238, base, 0.72);
    const Y = (t) => y0 + h * t;
    // The block itself: drawn in at its joints, full at the brow and jaw.
    K.turn([0, 0, 0], 'y', [[r * 0.9, Y(0)], [r * 0.96, Y(0.03), SOOT, SKIN.WOOD], [r * 1.0, Y(0.2), skin, SKIN.WOOD], [r * 0.94, Y(0.45), skin, SKIN.WOOD], [r * 0.95, Y(0.62), skin, SKIN.WOOD], [r * 1.02, Y(0.86), base, SKIN.WOOD], [r * 0.96, Y(0.96), base, SKIN.WOOD], [r * 0.9, Y(1), SOOT, SKIN.WOOD]], { sides: 12, grain: 'along' });
    const f = (a, y, d = 0) => [Math.sin(a) * (r + d), Y(y), Math.cos(a) * (r + d)];
    const eye = (a, y, s, ring = SOOT) => {
      const n = [Math.sin(a), 0, Math.cos(a)];
      for (const [k, c, st, q] of [[1.5, ring, SKIN.WOOD, 0.0], [1.12, CHALK, SKIN.BONE, 0.022], [0.55, SOOT, SKIN.DARK, 0.04]]) K.turn(f(a, y, -0.03), n, [[s * k, 0], [s * k * 0.92, 0.04 + q, c, st], [0, 0.046 + q, c, st]], { sides: 9, smooth: false });
    };
    const curve = (a0, a1, y, d, w, t, c, bend = 0, n = 5) => {
      for (let k = 0; k < n; k++) {
        const [p, q] = [k / n, (k + 1) / n].map((u) => f(a0 + (a1 - a0) * u, y + bend * Math.sin(u * Math.PI), d));
        K.bar(p, q, w, t, c, { up: UP, stuff: SKIN.WOOD });
      }
    };
    const teeth = (y, w, a, n, up = 1) => {
      for (let k = 0; k < n; k++) {
        const q = (k / (n - 1) - 0.5) * a * 2;
        K.bar(f(q, y, 0.035), f(q, y - up * 0.055, 0.045), w, 0.03, CHALK, { up: [Math.sin(q), 0, Math.cos(q)], stuff: SKIN.BONE, to: [0.55, 1] });
      }
    };
    // Brows in one heavy sweep to each side.
    for (const s of [-1, 1]) curve(s * 0.12, s * 1.15, 0.8, 0.012, 0.07, 0.085, SOOT, 0.045);
    for (const s of [-1, 1]) eye(s * 0.52, 0.66, kind === 3 ? 0.092 : 0.066, kind === 1 ? GOLD : low);
    // Side carving: a coil and three bars, so that it is worth walking round.
    for (const s of [-1, 1]) {
      const n = [s, 0, 0];
      K.turn([s * (r - 0.03), Y(0.62), -0.06], n, [[0.13, 0], [0.12, 0.045, low, SKIN.WOOD], [0.075, 0.045, CHALK, SKIN.PLASTER], [0.07, 0.03, SOOT, SKIN.WOOD], [0, 0.05, base, SKIN.WOOD]], { sides: 9, smooth: false });
      for (let k = 0; k < 3; k++) curve(s * 1.25, s * 2.3, 0.16 + k * 0.11, 0.004, 0.03, 0.055, [CHALK, OCHRE, SOOT][k], 0, 3);
    }
    if (kind === 0) {
      // Bear: a square snout with its nose, bared teeth, round ears.
      K.hexa([[-0.15, Y(0.3), 0.3], [0.15, Y(0.3), 0.3], [0.15, Y(0.58), 0.3], [-0.15, Y(0.58), 0.3], [-0.12, Y(0.32), 0.52], [0.12, Y(0.32), 0.52], [0.11, Y(0.52), 0.52], [-0.11, Y(0.52), 0.52]], shade(base, 1.12));
      K.box(-0.085, Y(0.46), 0.48, 0.085, Y(0.55), 0.555, SOOT, { stuff: SKIN.WOOD });
      curve(-0.72, 0.72, 0.17, 0.004, 0.03, 0.16, 0x6a1814, 0, 6);
      teeth(0.235, 0.05, 0.6, 7);
      teeth(0.105, 0.05, 0.6, 7, -1);
      for (const s of [-1, 1]) K.turn([s * 0.29, Y(0.97), 0.05], [s * 0.3, 0.2, 1], [[0.1, 0], [0.095, 0.07, base, SKIN.WOOD], [0.05, 0.05, RED, SKIN.WOOD], [0, 0.05, RED, SKIN.WOOD]], { sides: 8 });
    } else if (kind === 1) {
      // Raven: a hooked beak over a closed mouth, feathers cut down its cheeks.
      K.bar([0, Y(0.52), 0.3], [0, Y(0.44), 0.62], 0.15, 0.17, GOLD, { up: UP, to: [0.6, 0.72], stuff: SKIN.WOOD });
      K.bar([0, Y(0.455), 0.59], [0, Y(0.29), 0.6], 0.09, 0.1, shade(GOLD, 0.86), { up: [0, 0, 1], to: [0.4, 0.5], stuff: SKIN.WOOD });
      curve(-0.85, 0.85, 0.36, 0.01, 0.035, 0.04, SOOT, -0.03, 6);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.bar(f(s * (0.42 + k * 0.3), 0.3, 0.01), f(s * (0.36 + k * 0.3), 0.07, 0.03), 0.12, 0.03, [CHALK, base, OCHRE][k], { up: [Math.sin(s * 0.6), 0, Math.cos(s * 0.6)], stuff: SKIN.WOOD, to: [0.5, 1] });
    } else if (kind === 2) {
      // The chief: a long nose, an open mouth with its tongue out, stripes on his cheeks, a headband.
      K.bar([0, Y(0.76), 0.35], [0, Y(0.42), 0.46], 0.08, 0.08, shade(base, 1.25), { up: [0, 0, 1], to: [1.9, 1.3], stuff: SKIN.WOOD });
      K.turn([0, Y(0.24), 0.3], 'z', [[0.17, 0], [0.165, 0.1, SOOT, SKIN.WOOD], [0.115, 0.1, CHALK, SKIN.WOOD], [0, 0.08, 0x3a0c0a, SKIN.DARK]], { sides: 10, squash: 0.72, smooth: false });
      K.bar([0, Y(0.23), 0.385], [0, Y(0.08), 0.42], 0.11, 0.03, 0xd8504a, { up: [0, 0, 1], to: [0.8, 1], stuff: SKIN.WOOD });
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) curve(s * 0.68, s * 1.1, 0.5 - k * 0.09, 0.006, 0.02, 0.04, CHALK, 0, 2);
      for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 2.2; K.bar(f(a, 0.95, 0.0), f(a, 0.95, 0.03), 0.07, 0.07, [GOLD, TEAL, CHALK][k % 3], { up: UP, stuff: SKIN.WOOD }); }
    } else {
      // Frog: a mouth from cheek to cheek and hands folded under it.
      curve(-1.15, 1.15, 0.4, 0.02, 0.05, 0.05, SOOT, -0.05, 7);
      curve(-1.1, 1.1, 0.34, 0.012, 0.04, 0.05, 0xd8504a, -0.05, 7);
      for (const s of [-1, 1]) {
        curve(s * 1.3, s * 0.35, 0.14, 0.03, 0.06, 0.1, base, 0.03, 3);
        for (let k = 0; k < 3; k++) K.bar(f(s * (0.34 - k * 0.09), 0.15, 0.05), f(s * (0.3 - k * 0.11), 0.06, 0.055), 0.04, 0.035, shade(base, 1.2), { up: [0, 0, 1], stuff: SKIN.WOOD });
      }
      K.bar([-0.05, Y(0.52), 0.37], [-0.05, Y(0.5), 0.41], 0.03, 0.03, SOOT, { stuff: SKIN.WOOD });
      K.bar([0.05, Y(0.52), 0.37], [0.05, Y(0.5), 0.41], 0.03, 0.03, SOOT, { stuff: SKIN.WOOD });
    }
  };
  [[0.12, 1.36, 0], [1.48, 1.36, 1], [2.84, 1.36, 2], [4.2, 1.12, 3]].forEach((p) => part(...p));
  K.turn([0, 0, 0], 'y', [[0.42, 0], [0.4, 0.12, POLE[1], SKIN.ROUGH]], { sides: 10, grain: 'along' });
  T.footing(K, 0, 0, 0.42, 8, seed);
  // The wings: boards of feathers laid over each other, painted by row.
  const wing = FUR[(seed + 2) % 4];
  for (const s of [-1, 1]) {
    K.bar([s * 0.28, 5.0, -0.02], [s * 1.34, 5.42, -0.02], 0.09, 0.13, wing, { up: UP, to: [0.7, 0.5], stuff: SKIN.WOOD });
    K.disc([s * 0.4, 5.05, 0.035], 'z', 0.075, CHALK, { sides: 8, stuff: SKIN.BONE });
    K.disc([s * 0.4, 5.05, 0.042], 'z', 0.035, SOOT, { sides: 6, stuff: SKIN.DARK });
    for (let k = 0; k < 8; k++) {
      const t = k / 7;
      const p = [s * (0.34 + t * 0.95), 5.02 + t * 0.38, -0.02 + (k % 2) * 0.025];
      const l = 0.64 - t * 0.26;
      const c = [RED, CHALK, OCHRE, TEAL][(k + seed) % 4];
      const d = [s * (0.1 + t * 0.34), -1, 0];
      const e = go(p, d, l * 0.7);
      K.bar(p, e, 0.15, 0.03, c, { up: [0, 0, 1], stuff: SKIN.WOOD });
      K.bar(e, go(p, d, l), 0.15, 0.03, SOOT, { up: [0, 0, 1], stuff: SKIN.WOOD, to: [0.45, 1] });
    }
  }
  // The bird's head, looking out over the square.
  K.turn([0, 5.3, 0], 'y', [[0.3, 0], [0.25, 0.12, TEAL, SKIN.WOOD], [0.24, 0.36, TEAL, SKIN.WOOD], [0.17, 0.5, GOLD, SKIN.WOOD], [0, 0.55, GOLD, SKIN.WOOD]], { sides: 10 });
  K.bar([0, 5.52, 0.18], [0, 5.47, 0.5], 0.16, 0.17, GOLD, { up: UP, to: [0.55, 0.7], stuff: SKIN.WOOD });
  K.bar([0, 5.48, 0.47], [0, 5.32, 0.49], 0.085, 0.09, shade(GOLD, 0.84), { up: [0, 0, 1], to: [0.35, 0.45], stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    const n = [s * 0.75, 0, 0.66];
    K.turn([s * 0.16, 5.62, 0.14], n, [[0.075, 0], [0.07, 0.04, CHALK, SKIN.BONE], [0, 0.045, CHALK, SKIN.BONE]], { sides: 8, smooth: false });
    K.disc(go([s * 0.16, 5.62, 0.14], n, 0.05), n, 0.034, SOOT, { sides: 6, stuff: SKIN.DARK });
    T.feather(K, [s * 0.1, 5.78, -0.04], [s * 0.5, 1, -0.5], 0.3, 0.12, s > 0 ? RED : TEAL, { tip: CHALK });
  }
  T.feather(K, [0, 5.8, -0.04], [0, 1, -0.5], 0.34, 0.13, GOLD, { tip: RED });
  return pieces(K);
}

/** Stone-ringed fire pit with a cooking pot on a tripod over it. The logs and flame are added where the ring is placed. */
function firePit(seed) {
  const K = new Joiner(seed);
  const n = 12;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const q = (i) => hash3(k, i, seed, 733);
    K.chunk(ringAt(a, 0.7, 0.09), [0.17 + q(1) * 0.03, 0.12 + q(2) * 0.05, 0.13], T.STONE[k % 4], { n: 8, seed: k * 3 + seed, turn: a, stuff: SKIN.STONE });
    // Soot licked up the inside of the ring.
    if (k % 2) K.chunk(ringAt(a + 0.2, 0.6, 0.05), [0.08, 0.06, 0.07], 0x3a332e, { n: 6, seed: k, stuff: SKIN.DARK });
  }
  K.turn([0, 0.012, 0], 'y', [[0.6, 0], [0.3, 0.03, 0x3a322c, SKIN.EARTH], [0, 0.036, 0x1c1816, SKIN.EARTH]], { sides: 12 });
  const top = [0, 1.76, 0];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const foot = ringAt(a, 0.82, 0);
    const up = go(top, ringAt(a, 1, 0), 0.045);
    T.pole(K, foot, go(up, [-Math.cos(a) * 0.42, 1, -Math.sin(a) * 0.42], 0.2), 0.05, k + seed, { r1: 0.036, sides: 6 });
  }
  for (let k = 0; k < 4; k++) K.turn([0, 1.66 + k * 0.034, 0], 'y', [[0.07, -0.02], [0.098 - k * 0.006, 0, shade(CORD, 0.88 + (k % 2) * 0.12), SKIN.ROPE], [0.07, 0.02, shade(CORD, 0.88 + (k % 2) * 0.12), SKIN.ROPE]], { sides: 8 });
  K.chain([[0, 1.68, 0], [0, 1.36, 0]], 0.075, IRON_DARK);
  // The pot: black iron, a lip, three stub feet, stew in it.
  const c = 0x35383f;
  K.turn([0, 0.9, 0], 'y', [[0.06, 0], [0.19, 0.04, c], [0.27, 0.15, c], [0.265, 0.25, c], [0.215, 0.33, c], [0.24, 0.37, shade(c, 1.3)], [0.225, 0.385, shade(c, 1.3)], [0.19, 0.33, shade(c, 0.7)]], { sides: 12, stuff: SKIN.IRON });
  K.disc([0, 1.235, 0], 'y', 0.2, 0x9a5a2a, { sides: 12, stuff: SKIN.BARE });
  for (let k = 0; k < 5; k++) K.orb([Math.cos(k * 2.4) * 0.1, 1.236, Math.sin(k * 2.4) * 0.1], 0.03, [0xe0a03a, 0x6a8a3a, 0xc8482a][k % 3], { rows: 3, sides: 5, from: 0.5, stuff: SKIN.LEAF });
  K.line(Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * 0.225, 1.24 + Math.sin((k / 8) * Math.PI) * 0.14, 0]), 0.012, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
  for (let k = 0; k < 3; k++) K.bar(ringAt(k * 2.1, 0.16, 0.96), ringAt(k * 2.1, 0.19, 0.85), 0.04, 0.04, c, { stuff: SKIN.IRON });
  const pit = pieces(K);
  pit.woodFireScale = 0.98;
  return pit;
}

/** A drying rack: two pairs of crossed poles and a cane between them, hung with hides, split fish and herbs. */
function dryingRack(seed) {
  const K = new Joiner(seed);
  const y = 2.2;
  for (const [i, x] of [-1.81, 1.69].entries()) {
    for (const s of [-1, 1]) T.pole(K, [x + s * 0.34, 0, 0.05 + s * 0.045], [x - s * 0.05, 2.32, 0.05 + s * 0.03], 0.052, i * 2 + s + 1, { r1: 0.04, sides: 6 });
    T.knot(K, [x, y - 0.02, 0.13], 0.075);
    T.cane(K, [x - 0.26, 0.62, 0.05], [x + 0.26, 0.62, 0.05], 0.03, i, { sides: 5 });
    T.footing(K, x, 0.05, 0.36, 2, i + seed, [T.STONE[0], T.STONE[2]]);
  }
  T.cane(K, [-2.04, y, 0.05], [1.94, y, 0.05], 0.055, 1, { node: 0.5, fine: true });
  for (let i = 0; i < 9; i++) {
    const x = -1.47 + i * 0.372;
    const kind = (i + seed) % 3;
    const z = 0.05;
    T.lash(K, [x, y, z], [1, 0, 0], 0.056, 1, CORD, { sides: 6, thick: 0.034 });
    if (kind === 0) {
      // A hide laced to a stretcher, the shape of the beast still in it.
      K.line([[x, y - 0.05, z], [x, y - 0.34, z]], 0.012, CORD, { sides: 4 });
      T.cane(K, [x - 0.19, y - 0.36, z], [x + 0.19, y - 0.36, z], 0.018, 2, { sides: 4, node: 0.3 });
      const [nu, nv] = [4, 6];
      K.cloth(nu, nv, (a, b) => {
        const [u, w] = [(a / nu) * 2 - 1, b / nv];
        const wide = 0.165 * (0.82 + 0.26 * Math.cos(w * TAU));
        return [x + u * wide, y - 0.37 - w * (0.86 + Math.abs(u) * 0.12), z + 0.02 + (1 - u * u) * 0.035 + Math.sin(w * 6 + i) * 0.012];
      }, (a, b) => mix(0xc8a070, 0x7a5232, a === 0 || a === nu - 1 ? 0.5 : hash3(a, b, seed + i, 734) * 0.35), { stuff: SKIN.LEATHER, out: [0, 0, 1] });
    } else if (kind === 1) T.fish(K, x, y - 0.06, z + 0.01, 0.86, i);
    else {
      // Herbs tied by their stalks, heads down.
      K.line([[x, y - 0.05, z], [x, y - 0.42, z]], 0.012, CORD, { sides: 4 });
      T.lash(K, [x, y - 0.44, z], UP, 0.045, 2, RED, { sides: 6, thick: 0.02 });
      for (let k = 0; k < 8; k++) {
        const a = k * 2.4;
        const d = [Math.cos(a) * 0.34, -1, Math.sin(a) * 0.24];
        T.feather(K, [x + Math.cos(a) * 0.02, y - 0.38, z + Math.sin(a) * 0.02], d, 0.5 + (k % 3) * 0.07, 0.13, [0x4a8a36, 0x5ba03e, 0x7a9a46][k % 3], { face: [Math.cos(a), 0.3, Math.sin(a) + 0.2], tip: k % 4 === 0 ? 0xc87ad0 : null, bend: -0.12 });
      }
    }
  }
  return pieces(K);
}

/** A run of sharpened trunks and thick cane lashed to two rails, stones packed at its foot. Laid tangent to the village ring. */
function palisade(seed) {
  const K = new Joiner(seed);
  for (let i = 0; i < 12; i++) {
    const q = (n) => hash3(i, n, seed, 735);
    const x = -2.06 + i * 0.375;
    const h = 2.42 + q(0) * 0.55;
    const lean = (q(1) - 0.5) * 0.06;
    if (i % 3 !== 1) T.cane(K, [x, 0, 0], [x + lean, h, 0.02], 0.125 + q(2) * 0.02, i, { node: 0.84, sides: 5, ends: '', point: 0.24, color: CANE[Math.floor(q(3) * 4)] });
    else {
      const [r, c] = [0.155, POLE[i % 4]];
      K.turn([x, 0, 0], 'y', [[r * 1.08, 0], [r, 1.96, c, SKIN.ROUGH], [r * 1.03, 2.12, RED, SKIN.PLASTER], [r * 0.95, h, c, SKIN.ROUGH], [0, h + 0.32, T.CUT, SKIN.WOOD]], { sides: 6, grain: 'along', smooth: false });
    }
  }
  for (const [k, y] of [0.68, 1.8].entries()) {
    K.rod([-2.24, y, 0.2], [2.24, y + 0.03, 0.2], [0.078, 0.07], POLE[k + 1], { sides: 5, stuff: SKIN.ROUGH });
    for (let i = 0; i < 12; i++) {
      const [x, c] = [-2.06 + i * 0.375, i % 2 ? CORD : shade(CORD, 0.86)];
      const at = (a, yy, z) => [x + a - yy * 0.7, y + 0.02 + yy, z];
      K.of(SKIN.ROPE, [0.5, -1, 0]);
      K.next();
      K.face([at(-0.028, -0.08, 0.22), at(0.028, -0.08, 0.22), at(0.028, 0, 0.292), at(-0.028, 0, 0.292)], [0, -0.4, 1], c);
      K.face([at(-0.028, 0, 0.292), at(0.028, 0, 0.292), at(0.028, 0.08, 0.21), at(-0.028, 0.08, 0.21)], [0, 0.4, 1], c);
      K.face([at(-0.028, 0.08, 0.21), at(0.028, 0.08, 0.21), at(0.028, 0.1, 0.1), at(-0.028, 0.1, 0.1)], [0, 1, 0.2], c);
      K.of();
    }
  }
  for (let k = 0; k < 5; k++) {
    const q = (n) => hash3(k, n, seed, 736);
    K.chunk([-1.8 + k * 0.9 + q(1) * 0.2, 0.04, k % 2 ? 0.2 : -0.17], [0.19 + q(2) * 0.06, 0.12 + q(3) * 0.05, 0.13], T.STONE[k % 4], { n: 6, seed: k + seed, stuff: SKIN.STONE });
  }
  return pieces(K);
}

/** The village gate: two carved posts, a doubled crossbeam under a strip of thatch, a horned skull and hanging charms. */
function gate(seed) {
  const K = new Joiner(seed);
  for (const s of [-1, 1]) {
    const x = s * 2.5;
    T.painted(K, x, 0, 0, 4.3, 0.25, s > 0 ? [OCHRE, RED, TEAL] : [TEAL, OCHRE, RED], { band: 1.07, sides: 8, k: s > 0 ? 1 : 0, notch: false });
    T.footing(K, x, 0, 0.36, 2, s + 3, [T.STONE[0], T.STONE[2]], 5);
    // A face cut in each post at the height of a man's own.
    K.in([x, 1.42, 0.17], 0, () => mask(K, 0.78, s > 0 ? TEAL : OCHRE, false));
    T.lash(K, [x, 2.72, 0], UP, 0.25, 1, CORD, { sides: 8, thick: 0.08 });
    K.turn([x, 0, 0], 'y', [[0.42, 4.24], [0.1, 4.62, THATCH[2], SKIN.STRAW]], { sides: 8, grain: 'along', smooth: false });
    for (let k = 0; k < 4; k++) T.feather(K, [x, 4.52, 0], [Math.cos(k * 1.256 + 0.3) * 0.7, 1, Math.sin(k * 1.256 + 0.3) * 0.7], 0.42, 0.15, FEATHER[(k + (s > 0 ? 2 : 0)) % 5], { tip: k % 5 === 2 ? RED : CHALK, face: [Math.cos(k * 1.256 + 0.3), -0.7, Math.sin(k * 1.256 + 0.3)], bend: -0.2, flat: true });
  }
  // The beam: two trunks, one before and one behind the posts, bound through.
  for (const z of [-0.23, 0.23]) K.rod([-3.12, 3.88, z], [3.12, 3.92, z], [0.135, 0.125], POLE[z > 0 ? 1 : 2], { sides: 7, stuff: SKIN.ROUGH });
  for (const s of [-1, 1]) T.knot(K, [s * 2.5, 3.9, 0.36], 0.2);
  for (const x of [-1.56, 1.56]) K.turn([x, 3.9, 0], 'x', [[0.385, -0.06], [0.385, 0.06, RED, SKIN.ROPE]], { sides: 8, squash: 0.4 });
  // A strip of thatch along the top.
  for (const s of [-1, 1]) T.thatchSlope(K, (u, v) => [-2.2 + 4.4 * u, 4.0 + 0.42 * v, s * 0.44 * (1 - v)], [0, 1, s], { rows: 2, cols: 6, thick: 0.08, seed: seed + s, under: true });
  K.rod([-2.24, 4.44, 0], [2.24, 4.44, 0], 0.05, POLE[3], { sides: 5, stuff: SKIN.ROUGH });
  // The skull of a great beast at its middle, on a plaited disc.
  K.turn([0, 3.5, 0.38], 'z', [[0.5, 0], [0.48, 0.035, THATCH[0], SKIN.STRAW], [0.34, 0.045, RED, SKIN.STRAW], [0, 0.05, THATCH[2], SKIN.STRAW]], { sides: 9, smooth: false });
  K.in([0, 3.02, 0.42], { pitch: 0.06 }, () => T.beastSkull(K, 0.86, { mark: RED }));
  for (const s of [-1, 1]) K.line([[s * 0.14, 3.78, 0.48], [s * 0.5, 3.82, 0.5], [s * 0.84, 4.0, 0.5], [s * 0.98, 4.34, 0.44], [s * 0.86, 4.64, 0.36]], (t) => 0.1 * (1 - t) ** 0.8 + 0.008, (t) => (t > 0.2 && t < 0.4 ? RED : shade(BONE, 0.92)), { sides: 5, stuff: SKIN.BONE, ends: false });
  // Charms on cords: beads, feathers.
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.56 + (i > 2 ? 0.36 : -0.36);
    const len = 0.5 + (i % 3) * 0.24;
    K.line([[x, 3.8, 0.05], [x, 3.8 - len, 0.05]], 0.016, CORD, { sides: 3, ends: false });
    T.beads(K, [x, 3.8 - len * 0.62, 0.05], len * 0.38, { r: 0.055, n: 2, k: i });
    for (const s of [-1, 1]) T.feather(K, [x, 3.8 - len, 0.05], [s * 0.3, -1, 0.05], 0.4 - (s > 0 ? 0.07 : 0), 0.15, FEATHER[(i + s + 5) % 5], { tip: SOOT, flat: true });
  }
  return pieces(K);
}

/** Clay jars and woven baskets, gathered in a cluster by a doorway. */
function potsBaskets(seed) {
  const K = new Joiner(seed);
  K.in([-0.4, 0, -0.42], 0.3, () => pot(K, { h: 0.82, r: 0.33, clay: 0xb0623a, slip: CHALK, form: 0 }));
  K.in([0.3, 0, -0.6], 0.8, () => T.basket(K, { r: 0.3, h: 0.4, fill: [0xffd23f, 0xe85a2a, 0x7ad44a], sides: 9 }));
  K.in([0.56, 0, 0.13], 1.7, () => pot(K, { h: 0.74, r: 0.32, clay: 0x9a5a34, slip: RED, form: 2 }));
  K.in([-0.36, 0, 0.36], 2.4, () => {
    pot(K, { h: 0.6, r: 0.27, clay: 0xc07a48, slip: SOOT, form: 1 });
    // A lid of leaf tied over it.
    K.turn([0, 0.58, 0], 'y', [[0.25, -0.05], [0.235, 0.02, 0x5a8a3a, SKIN.LEAF], [0, 0.05, 0x6a9a46, SKIN.LEAF]], { sides: 9 });
    T.lash(K, [0, 0.545, 0], UP, 0.225, 1, CORD, { sides: 9 });
  });
  K.in([0.28, 0, 0.6], 0.2, () => T.basket(K, { r: 0.28, h: 0.34, band: TEAL, fill: [0x8a5a34, 0xa06a3c, 0x7a4e2c], seed: 3, sides: 9 }));
  // A gourd, a ladle and a few fruit rolled loose.
  K.turn([-0.02, 0, 0.02], 'y', [[0.08, 0], [0.15, 0.07, 0xd0a048], [0.13, 0.19, 0xd8aa50], [0.05, 0.27, 0xd0a048], [0.065, 0.35, 0xc89a44], [0.03, 0.4, 0x7a5a30]], { sides: 9, stuff: SKIN.CLAY });
  for (const [x, z, c] of [[-0.06, -0.34, 0xe85a2a], [-0.68, 0.02, 0x7ab44a]]) K.orb([x, 0.05, z], 0.055, c, { rows: 4, sides: 6, stuff: SKIN.LEAF });
  return pieces(K);
}

/** A log drum: a hollowed trunk carved round its belly, a hide laced over it, two beaters laid across. */
function drum(seed) {
  const K = new Joiner(seed);
  const wood = 0x7a4e2c;
  K.turn([0, 0, 0], 'y', [[0.42, 0], [0.45, 0.05, shade(wood, 0.8)], [0.41, 0.12, wood], [0.465, 0.34, wood], [0.49, 0.36, SOOT], [0.49, 0.78, OCHRE], [0.485, 0.8, SOOT], [0.5, 1.02, wood], [0.5, 1.1, wood]], { sides: 14, grain: 'along', stuff: SKIN.WOOD });
  T.zigzag(K, 0.502, 0.4, 0.75, 14, 0, 1, CHALK, { w: 0.09 });
  for (let k = 0; k < 14; k += 2) K.disc(ringAt(((k + 1) / 14) * TAU, 0.5, 0.47), ringAt(((k + 1) / 14) * TAU, 1, 0), 0.035, RED, { sides: 6, stuff: SKIN.PLASTER });
  // The head: hide drawn over the rim, held by a hoop, laced to pegs.
  K.turn([0, 0, 0], 'y', [[0.515, 0.98], [0.525, 1.1, 0xb89468], [0.5, 1.15, 0xc8a87c], [0.36, 1.165, 0xd8c4a0], [0, 1.168, 0xe2d0ae]], { sides: 14, stuff: SKIN.LEATHER });
  K.turn([0, 0, 0], 'y', [[0.51, 1.0], [0.545, 1.01, POLE[1]], [0.545, 1.06, POLE[1]], [0.52, 1.07, POLE[1]]], { sides: 14, stuff: SKIN.ROUGH, smooth: false });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    const b = ((k + 0.5) / 14) * TAU;
    const c = ((k + 1) / 14) * TAU;
    K.line([ringAt(a, 0.535, 1.0), ringAt(b, 0.475, 0.26), ringAt(c, 0.535, 1.0)], 0.013, CORD, { sides: 4, ends: false });
    K.bar(ringAt(b, 0.42, 0.27), ringAt(b, 0.52, 0.25), 0.04, 0.04, POLE[0], { stuff: SKIN.WOOD });
  }
  for (const [a, y] of [[0.5, 0.03], [2.6, 0.075]]) {
    const [p, q] = [ringAt(a, 0.55, 1.2 + y), ringAt(a + 2.7, 0.3, 1.2 + y)];
    K.rod(p, q, [0.02, 0.026], 0x9a6c3f, { sides: 6, stuff: SKIN.WOOD });
    K.orb(q, 0.062, 0xd8c4a0, { rows: 5, sides: 7, stuff: SKIN.LEATHER });
    T.lash(K, lerp3(p, q, 0.86), [q[0] - p[0], q[1] - p[1], q[2] - p[2]], 0.026, 2, RED, { sides: 5, thick: 0.014 });
  }
  return pieces(K);
}

/** A dugout canoe with painted prow and stern, two thwarts and a paddle, pulled up on a bank. */
function canoe(seed) {
  const K = new Joiner(seed);
  const L = 2.5;
  const n = 14;
  const m = 5;
  // Half-width, keel and gunwale at t from -1 (stern) to 1 (prow).
  const wide = (t) => 0.5 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)) + 0.012;
  const keel = (t) => 0.02 + Math.abs(t) ** 4 * 0.24;
  const rail = (t) => 0.5 + t * t * 0.14 + Math.abs(t) ** 7 * 0.18;
  const skin = (t, u, inner) => {
    // u from -1 to 1 across the hull, 0 at the keel.
    const w = wide(t) - (inner ? 0.05 : 0);
    const k = keel(t) + (inner ? 0.07 : 0);
    const a = (Math.abs(u) * Math.PI) / 2;
    return [Math.sign(u) * Math.sin(a) ** 0.72 * Math.max(0.004, w), k + (rail(t) - k) * (1 - Math.cos(a)) ** 0.9, t * L * (inner ? 0.95 : 1)];
  };
  const T0 = Array.from({ length: n + 1 }, (_, k) => Math.sin(((k / n) * 2 - 1) * Math.PI * 0.5) * 0.4 + ((k / n) * 2 - 1) * 0.6);
  K.cloth(n, m * 2, (i, j) => skin(T0[i], j / m - 1, false), (i, j) => {
    const edge = Math.min(j, m * 2 - 1 - j);
    const end = Math.min(i, n - 1 - i);
    if (end === 1 && edge < 3) return edge % 2 ? CHALK : RED;
    if (end === 2 && edge < 3) return SOOT;
    return edge === 0 ? OCHRE : shade(POLE[2], 0.92 + hash3(i >> 1, j, seed, 737) * 0.16);
  }, { stuff: SKIN.WOOD, thin: 0, out: [0, -1, 0], along: 'u' });
  K.cloth(n, m * 2, (i, j) => skin(T0[i], j / m - 1, true), (i, j) => shade(0x9a6c40, 0.8 + hash3(i, j, seed, 738) * 0.14 + (Math.abs(j - m + 0.5) > 3 ? 0.14 : 0)), { stuff: SKIN.WOOD, thin: 0, out: UP, along: 'u' });
  // The gunwale, bound with cord at the thwarts.
  for (const s of [-1, 1]) K.line(T0.map((t) => { const p = skin(t, s, false); return [p[0] - s * 0.02, p[1] + 0.012, p[2]]; }), 0.034, 0x5e3d22, { sides: 5, stuff: SKIN.WOOD });
  for (const e of [-1, 1]) {
    // Prow and stern: a carved horn with an eye to each side.
    const p = [0, rail(1) - 0.02, e * (L - 0.05)];
    K.bar(p, go(p, [0, 0.75, e * 0.4], 0.2), 0.08, 0.13, RED, { up: [0, 0, e], to: [0.7, 0.4], stuff: SKIN.WOOD });
    for (const s of [-1, 1]) {
      const q = skin(e * 0.86, s * 0.86, false);
      const o = [s, 0.1, e * 0.5];
      K.disc(go(q, o, 0.012), o, 0.06, CHALK, { sides: 8, stuff: SKIN.PLASTER });
      K.disc(go(q, o, 0.018), o, 0.028, SOOT, { sides: 6, stuff: SKIN.DARK });
    }
  }
  for (const z of [-0.95, 0.12, 1.1]) {
    const w = wide(z / L) - 0.03;
    K.boards([-w, rail(z / L) - 0.06, z + 0.11], [w * 2, 0, 0], [0, 0, -0.22], 1, 0.035, 0x8a6238);
    for (const s of [-1, 1]) K.turn([s * (w + 0.0), rail(z / L) - 0.02, z], 'z', [[0.04, -0.07], [0.052, -0.06, CORD, SKIN.ROPE], [0.052, 0.06, CORD, SKIN.ROPE], [0.04, 0.07, CORD, SKIN.ROPE]], { sides: 6 });
  }
  // The paddle, laid across the thwarts, and a coil and a basket in the well.
  const [a, b] = [[-0.3, 0.52, -1.05], [0.22, 0.55, 1.0]];
  K.rod(a, b, 0.024, 0x9a6c3f, { sides: 6, stuff: SKIN.WOOD });
  K.bar(b, go(b, [0.26, 0.02, 1], 0.5), 0.17, 0.028, OCHRE, { up: UP, to: [0.7, 0.6], stuff: SKIN.WOOD });
  K.in([0.02, 0.1, -0.42], 0.4, () => T.basket(K, { r: 0.18, h: 0.26, sides: 10, fill: [0xb8c4cc, 0xa8b8bc] }));
  return pieces(K);
}

/** A split log bench on two bolsters, worn smooth on top, a pattern burnt along its front. */
function logBench(seed) {
  const K = new Joiner(seed);
  const [X, y] = [1.29, 0.54];
  const r = 0.27;
  const n = 7;
  const arc = Array.from({ length: n + 1 }, (_, k) => [Math.cos(Math.PI * (1 + k / n)) * r, y - 0.035 + Math.sin(Math.PI * (1 + k / n)) * r * 0.86]);
  K.next();
  for (let k = 0; k < n; k++) {
    const [p, q] = [arc[k], arc[k + 1]];
    K.of(SKIN.ROUGH, [1, 0, 0]).face([[-X, p[1], p[0]], [X, p[1], p[0]], [X, q[1], q[0]], [-X, q[1], q[0]]], [0, (p[1] + q[1]) / 2 - y, (p[0] + q[0]) / 2], POLE[0], { norms: [p, p, q, q].map(([z, yy]) => { const l = Math.hypot(z, yy - y) || 1; return [0, (yy - y) / l, z / l]; }) });
  }
  K.of(SKIN.WOOD, [1, 0, 0]);
  const top = [[-r, y - 0.035], [-r + 0.05, y], [r - 0.05, y], [r, y - 0.035]];
  for (let k = 0; k < 3; k++) K.face([[-X, top[k][1], top[k][0]], [X, top[k][1], top[k][0]], [X, top[k + 1][1], top[k + 1][0]], [-X, top[k + 1][1], top[k + 1][0]]], [0, 1, k - 1], k === 1 ? 0xa87a4a : 0x8a5e36, { rims: [k === 1 ? 1 : 0, 1, k === 1 ? 1 : 0, 1] });
  for (const s of [-1, 1]) K.of(SKIN.END).face([...arc, ...top.slice(1, 3).reverse()].map(([z, yy]) => [s * X, yy, z]), [s, 0, 0], T.CUT, {});
  K.of();
  for (const x of [-0.82, 0.82]) {
    T.pole(K, [x, 0.13, -0.27], [x, 0.13, 0.27], 0.15, x > 0 ? 2 : 1, { r1: 0.15, sides: 8 });
    K.chunk([x + 0.17, 0.03, 0.12], [0.07, 0.07, 0.09], T.STONE[1], { n: 6, seed: 3, stuff: SKIN.STONE });
    // Cord round the seat, laid close to its shape.
    for (const e of [-0.055, 0, 0.055]) {
      const loop = [...arc, top[2], top[1], arc[0]].map(([z, yy]) => { const l = Math.hypot(z, yy - y + 0.1) || 1; return [x + e, yy + ((yy - y + 0.1) / l) * 0.014, z * 1.03 + (z / l) * 0.008]; });
      K.line(loop, 0.026, shade(CORD, e ? 0.9 : 1.04), { sides: 4, stuff: SKIN.ROPE, ends: false });
    }
  }
  // Marks burnt in the seat.
  K.of(SKIN.DARK);
  for (let k = 0; k < 7; k++) {
    const x = -0.45 + k * 0.15;
    const s = k % 2 ? 1 : -1;
    K.face([[x - 0.06, y + 0.002, s * 0.06 + 0.02], [x - 0.06, y + 0.002, s * 0.06 - 0.02], [x + 0.06, y + 0.002, -s * 0.06 - 0.02], [x + 0.06, y + 0.002, -s * 0.06 + 0.02]], UP, 0x4a2e1a);
  }
  K.of();
  return pieces(K);
}

/** Split firewood stacked between two posts under a strip of thatch, an axe left in the chopping block. */
function woodpile(seed) {
  const K = new Joiner(seed);
  for (const x of [-1.2, 1.18]) T.pole(K, [x, 0, -0.06], [x, 1.68, -0.06], 0.062, x > 0 ? 1 : 2, { sides: 6 });
  for (let row = 0; row < 5; row++) for (let i = 0; i < 8; i++) {
    const q = (n) => hash3(row, i, seed + n, 739);
    const x = -0.98 + i * 0.27 + (row % 2) * 0.12;
    if (x > 1.08) continue;
    const y = 0.13 + row * 0.235;
    const r = 0.125 + q(1) * 0.018;
    const [z0, z1] = [-0.4 - q(2) * 0.06, 0.32 + q(3) * 0.06];
    if (q(4) < 0.55) T.pole(K, [x, y, z0], [x, y, z1], r, row + i, { r1: r, sides: 7 });
    else {
      // A split quarter: bark behind, pale wood on its two cut sides.
      const a = q(5) * TAU;
      const P = [0, 1, 2].map((k) => [Math.cos(a + k * 2.09) * r * 1.12, Math.sin(a + k * 2.09) * r * 1.12]);
      K.next();
      for (let k = 0; k < 3; k++) {
        const [p, s] = [P[k], P[(k + 1) % 3]];
        K.of(k ? SKIN.WOOD : SKIN.ROUGH, [0, 0, 1]).face([[x + p[0], y + p[1], z0], [x + s[0], y + s[1], z0], [x + s[0], y + s[1], z1], [x + p[0], y + p[1], z1]], [p[0] + s[0], p[1] + s[1], 0], k ? 0xd0a468 : POLE[i % 4], { rims: [1, 1, 1, 1] });
      }
      for (const [z, o] of [[z1, 1], [z0, -1]]) K.of(SKIN.END).face(P.map((p) => [x + p[0], y + p[1], z]), [0, 0, o], 0xd8b070, { rims: [1, 1, 1] });
      K.of();
    }
  }
  for (const s of [-1, 1]) T.thatchSlope(K, (u, v) => [-1.34 + 2.66 * u, 1.36 + 0.3 * v, -0.05 + s * 0.52 * (1 - v)], [0, 1, s], { rows: 3, cols: 7, thick: 0.08, seed: seed + s, under: true });
  K.rod([-1.36, 1.7, -0.05], [1.34, 1.7, -0.05], 0.04, POLE[1], { sides: 5, stuff: SKIN.ROUGH });
  // The block and the axe.
  T.pole(K, [1.1, 0, 0.52], [1.1, 0.32, 0.52], 0.19, 1, { r1: 0.18, sides: 9, ends: 'b' });
  K.in([1.08, 0.33, 0.52], { roll: 0.5, yaw: 0.4 }, () => {
    K.rod([0, 0.06, 0], [0, 0.62, 0], [0.024, 0.02], 0x9a6c3f, { sides: 6, stuff: SKIN.WOOD });
    K.bar([0.05, 0.08, 0], [-0.13, 0.07, 0], 0.045, 0.09, 0x6a6e76, { up: UP, to: [0.2, 2], stuff: SKIN.IRON });
    T.lash(K, [0, 0.12, 0], UP, 0.024, 3, CORD, { sides: 6, thick: 0.014 });
  });
  for (let k = 0; k < 7; k++) K.box(0.8 + hash3(k, 1, seed, 740) * 0.5, 0, 0.26 + hash3(k, 2, seed, 740) * 0.34, 0.86 + hash3(k, 1, seed, 740) * 0.5, 0.014, 0.3 + hash3(k, 2, seed, 740) * 0.34, 0xe0c090, { stuff: SKIN.WOOD });
  return pieces(K);
}

export function buildTribeModels({ setLod: L }) {
  return {
    tribeHut: L('tribeHut', () => [roundHut(61, false), roundHut(62, false)]),
    tribeStiltHut: L('tribeStiltHut', () => [roundHut(63, true), roundHut(64, true)]),
    tribeLonghouse: L('tribeLonghouse', () => [longhouse(65)]),
    tribeTotem: L('tribeTotem', () => [totem(1), totem(2)]),
    tribeFirePit: L('tribeFirePit', () => [firePit(66)]),
    tribeRack: L('tribeRack', () => [dryingRack(67)]),
    tribePalisade: L('tribePalisade', () => [palisade(68)]),
    tribeGate: L('tribeGate', () => [gate(69)]),
    tribePots: L('tribePots', () => [potsBaskets(70)]),
    tribeDrum: L('tribeDrum', () => [drum(71)]),
    tribeCanoe: L('tribeCanoe', () => [canoe(72)]),
    tribeBench: L('tribeBench', () => [logBench(73)]),
    tribeWoodpile: L('tribeWoodpile', () => [woodpile(74)]),
  };
}
