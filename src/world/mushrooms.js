import { RNG } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { TAU, clamp, go, hash3, limb, mix, polar, shade, shell } from './formKit.js';

const luck = (seed, salt) => (a, b = 0) => hash3(a, b, seed, salt);

/** Mushrooms: a stalk swollen at its foot, a torn veil, gills in blades under a cap that rolls in at the rim. */

const STALK = [0xb8a680, 0xe6dabc, 0xfaf4e4];
/** The young of a cap: its line from the lip under the rim up to the crown, as [out, up] shares of its breadth and height. */
export const DOME = [[0.88, -0.05], [0.99, -0.02], [1, 0.1], [0.93, 0.36], [0.76, 0.64], [0.5, 0.86], [0.24, 0.97], [0, 1]];
export const BELL = [[0.88, -0.06], [1, -0.03], [0.98, 0.07], [0.82, 0.24], [0.6, 0.44], [0.38, 0.68], [0.19, 0.93], [0, 1]];
export const PLATE = [[0.88, -0.02], [0.99, 0.06], [1, 0.2], [0.9, 0.5], [0.7, 0.78], [0.45, 0.95], [0.2, 1], [0, 0.97]];
export const BUN = [[0.84, -0.08], [0.98, -0.03], [1, 0.16], [0.92, 0.48], [0.73, 0.76], [0.47, 0.93], [0.22, 0.99], [0, 1]];

/** One mushroom standing at (x, z): `h` to where its cap sits, the cap `r` out and `tall` up. `P` its colours from the rim to the crown. */
export function mushroom(K, G, [x, z], { h, r, tall, stalk, line = DOME, P, gill, seed, sides = 14, warts = 0, band = 0, lean = 0, wave = 0.02, lit = false, ring = true, freckles = false }) {
  const s = luck(seed, 931);
  const a0 = s(1) * TAU;
  const [lx, lz] = [Math.cos(a0) * lean, Math.sin(a0) * lean];
  const top = [x + lx, h, z + lz];
  const big = sides > 16;
  // The stalk, thick where it comes out of the ground.
  const at = (t) => [x + lx * t * t, h * t - 0.02, z + lz * t * t];
  limb(K, [0, 0.1, 0.32, 0.7, 1.02].map(at), (t) => stalk * (1 + Math.max(0, 0.5 - t) ** 2 * 3.4 + Math.max(0, t - 0.75) * 0.7), null, {
    sides: big ? 11 : 7, stuff: SKIN.CLAY, smooth: 0.9,
    paint: (t, q, k, j) => mix(mix(STALK[1], STALK[2], s(j, 3) * 0.8), STALK[0], Math.max(0, 0.34 - t) * 1.6 + (j % 2 ? 0.1 : 0)),
  });
  if (ring) K.turn(at(0.72), 'y', [[stalk * 2, -h * 0.11, 0, SKIN.CLOTH], [stalk * 1.72, -h * 0.05, (j) => (j % 2 ? STALK[2] : STALK[1]), SKIN.CLOTH], [stalk * 1.02, h * 0.02, STALK[2], SKIN.CLOTH]], { sides: big ? 13 : 8 });
  // Its gills.
  K.turn(top, 'y', [[stalk * 1.1, tall * 0.12], [r * 0.9, -tall * 0.045, (j) => (j % 2 ? gill : shade(gill, 0.72)), SKIN.CLOTH]].reverse(), { sides: big ? sides * 2 : sides, smooth: false, inside: true });
  // The cap.
  const nu = sides;
  const nv = line.length - 1;
  const spot = (i, j) => {
    const a = ((i % nu) / nu) * TAU + seed;
    const [o, u] = line[j];
    const w = 1 + (Math.sin(a * 5 + seed) * wave + Math.sin(a * 3 + seed * 2.1) * wave * 0.7) * o;
    return go(top, [Math.cos(a) * r * o * w, u * tall + (Math.cos(a - a0) * lean * -0.4 + Math.sin(a * 4 + seed * 3) * wave * r) * o, Math.sin(a) * r * o * w], 1);
  };
  const S = lit ? G : K;
  shell(S, nu, nv, spot, null, {
    wrap: true, stuff: SKIN.CLAY, smooth: 0.95,
    paint: (i, j) => {
      const t = clamp(line[j][1], 0, 1);
      let c = t < 0.5 ? mix(P[0], P[1], t * 2) : mix(P[1], P[2], t * 2 - 1);
      if (j < 2) c = mix(c, gill, j ? 0.12 : 0.45);
      // Streaks run down from the crown.
      c = mix(c, i % 3 === 0 ? P[2] : P[0], (s(i % nu, 4) * 0.3 + 0.05) * (1 - t) * (j > 1 ? 1 : 0.3));
      if (band && j === 3) c = mix(c, P[0], 0.7);
      return c;
    },
  });
  // What is left of its veil: flakes, thick at the crown and thin toward the rim.
  const on = (a, f) => {
    let k = nv;
    while (k > 1 && line[k - 1][0] < f) k--;
    const [A, B] = [line[k], line[k - 1]];
    const t = clamp((f - A[0]) / (B[0] - A[0] || 1), 0, 1);
    const n = [Math.cos(a) * (A[1] - B[1]) * tall, (B[0] - A[0]) * r, Math.sin(a) * (A[1] - B[1]) * tall];
    const l = Math.hypot(...n) || 1;
    return [go(top, [Math.cos(a) * r * f, (A[1] + (B[1] - A[1]) * t) * tall - Math.cos(a - a0) * lean * 0.4 * f, Math.sin(a) * r * f], 1), n.map((v) => v / l)];
  };
  for (let k = 0; k < warts; k++) {
    const f = Math.sqrt((k + 0.3) / warts) * 0.88;
    const a = k * 2.399 + seed;
    const [p, n] = on(a, f);
    const w = r * (0.13 - f * 0.055) * (0.75 + s(k, 6) * 0.6);
    const u = [-Math.sin(a), 0, Math.cos(a)];
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const m = freckles ? 6 : 5;
    const rim = (q, y, z = 1) => go(go(go(p, u, Math.cos((q / m) * TAU + k) * w * z), v, Math.sin((q / m) * TAU + k) * w * z), n, y);
    const c = lit ? 0xeafffb : freckles ? P[2] : k % 3 ? 0xfff6e4 : 0xece0c8;
    S.next();
    if (freckles) S.face(Array.from({ length: m }, (_, q) => rim(q, r * 0.012)), n, c, { stuff: SKIN.CLAY });
    else for (let q = 0; q < m; q++) S.face([rim(q, -r * 0.02), rim(q + 1, -r * 0.02), rim(k, w * 0.62, 0.18)], n, q % 2 ? c : shade(c, 0.93), { stuff: SKIN.CLAY });
  }
}

/** A clump of two or three mushrooms, ankle high: red with white flakes, brown, purple, or `glow`, that lights itself. */
export function buildMushroom(seed, kind = 'red') {
  const [K, G] = [new Joiner(seed * 3 + 1), new Joiner(seed * 3 + 2)];
  const rng = new RNG(seed * 3 + 1);
  const P = { red: [0x9a1c18, 0xd63328, 0xff6a4a], brown: [0x6a3e22, 0x9a6238, 0xcf9860], purple: [0x54288c, 0x8a4ac8, 0xc894fa], glow: [0x14a08e, 0x34dcc4, 0xa0fff0] }[kind];
  const gill = { red: 0xf2e2c4, brown: 0xd8b98a, purple: 0xd8c0ec, glow: 0x1f8f86 }[kind];
  const a0 = rng.range(0, TAU);
  const n = 2 + (seed % 2);
  for (let i = 0; i < n; i++) {
    const a = a0 + i * 2.3;
    const r = [rng.range(0.31, 0.36), rng.range(0.2, 0.245), 0.13][i];
    const h = [rng.range(0.42, 0.5), rng.range(0.25, 0.31), 0.13][i];
    mushroom(K, G, [Math.cos(a) * (i ? 0.33 : -0.12), Math.sin(a) * (i ? 0.33 : -0.12)], {
      h, r, tall: r * { red: 0.62, brown: 0.56, purple: 0.95, glow: 0.7 }[kind], stalk: [0.072, 0.054, 0.042][i], line: { red: DOME, brown: BUN, purple: BELL, glow: DOME }[kind], P, gill,
      seed: seed * 7 + i, sides: [13, 10, 8][i], warts: { red: [9, 5, 3], glow: [7, 4, 0] }[kind]?.[i] ?? 0, freckles: kind === 'glow', band: kind === 'brown', lean: 0.03 + i * 0.03, lit: kind === 'glow', ring: i === 0 && kind !== 'glow',
    });
  }
  return pieces(K, G);
}

/** A mushroom as tall as a hunter, with its young and a little moss round its foot. */
export function buildBigMushroom(seed, kind = 'red') {
  const [K, G] = [new Joiner(seed * 17 + kind.length), new Joiner(seed * 17 + kind.length + 1)];
  const s = luck(seed * 17 + kind.length, 932);
  const P = { red: [0xa01e18, 0xda3a26, 0xfa7048], pink: [0xb83a7c, 0xe86aa8, 0xffb0d4], purple: [0x54249a, 0x8c50d8, 0xc098fa], blue: [0x1c62a4, 0x3f9ade, 0x90d6fc] }[kind];
  const gill = { red: 0xf2e4c4, pink: 0xfbe0dc, purple: 0xdccaf2, blue: 0xd2ecf4 }[kind];
  const line = { red: DOME, pink: PLATE, purple: BELL, blue: BUN }[kind];
  const tall = { red: 0.8, pink: 0.62, purple: 1.0, blue: 0.86 }[kind];
  mushroom(K, G, [0, 0], { h: 1.28, r: 1.25, tall, stalk: 0.235, line, P, gill, seed, sides: 26, warts: { red: 22, pink: 0, purple: 24, blue: 18 }[kind], freckles: kind !== 'red', lean: 0.07, wave: kind === 'pink' ? 0.045 : 0.022 });
  for (let k = 0; k < 3; k++) {
    const a = seed + k * 2.2;
    const r = 0.17 + k * 0.045;
    mushroom(K, G, [Math.cos(a) * (0.6 + k * 0.1), Math.sin(a) * (0.6 + k * 0.1)], { h: 0.2 + k * 0.12, r, tall: r * (tall * 0.95), stalk: 0.05 + k * 0.01, line, P, gill, seed: seed * 5 + k, sides: 10, warts: kind === 'red' ? 5 : 0, lean: 0.04, ring: false });
  }
  // Moss and a few blades where it came up.
  shell(K.of(SKIN.LEAF), 12, 2, (i, j) => polar((i / 12) * TAU, [0.56, 0.4, 0.2][j] * (0.86 + s(i, 1) * 0.3), [-0.01, 0.07, 0.11][j]), (i, j) => [0x3e6a2a, 0x558a36, 0x6da244][(i * 5 + j) % 3], { wrap: true, stuff: SKIN.LEAF, smooth: 0.6 });
  for (let k = 0; k < 14; k++) {
    const a = k * 2.4 + seed;
    K.of(SKIN.LEAF).leaf({ at: polar(a, 0.36 + s(k, 2) * 0.16, 0.03), yaw: a, up: 1.25, down: 0.3, len: 0.2 + s(k, 3) * 0.14, w: [0.03, 0.026, 0.008], color: k % 2 ? 0x5cae48 : 0x78c25a });
  }
  return pieces(K, G);
}
