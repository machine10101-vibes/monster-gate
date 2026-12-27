import { SKIN, TAU, UP, along, between, clamp, cross, dot, go, hash3, len3, lerp3, limb, mix, noise3, shade, shell, sub, unit, vein } from './formKit.js';
import { loft } from './dwarfKit.js';
import { aim, coals as bed, fill, lerp, line, plane, ring, round } from './tombKit.js';

/**
 * What the Pit is made of: black horn grown in rings, old bone and horned skulls, black iron and its chain, rock the fire
 * has split, and the mark everything there wears. The pieces of hellBones.js and hellWork.js are put together from these.
 * `K` draws what is solid, `G` what glows (Joiners, joinery.js); metres, y up; `seed` settles every choice.
 */

export const HORN = [0x18131a, 0x2a2128, 0x42343a, 0x605050, 0x86746c, 0xb4a294];
export const IRON = [0x201f28, 0x32313c, 0x494856, 0x646374, 0x868598, 0xb2b0c2];
export const BONE = [0x4e3e2e, 0x7a6448, 0xa28a66, 0xc6ae86, 0xe0cca4, 0xf2e6c8];
export const ROCK = [0x2c1a20, 0x44282e, 0x5e3a3e, 0x7c5250, 0x9a6e66];
export const RAG = [0x2a060c, 0x4a0c14, 0x741420, 0xa01e2a, 0xc83a3a];
export const BRASS = [0x3c240c, 0x644012, 0x92641e, 0xc08c32, 0xe8bc5a];
export const WOOD = [0x120c0c, 0x221614, 0x36221c, 0x4e3226];
export const [DEEP, FIRE, HOT, WHITE] = [0x7a0814, 0xff2a3c, 0xffa08a, 0xffe8d8];
export const PIT = 0x140a0c;

export const h1 = (i, s, k = 0) => hash3(i, k, s, 801);
/** A tone out of a list, `t` from its darkest (0) to its lightest (1). */
export const tone = (list, t) => {
  const v = clamp(t, 0, 0.999) * (list.length - 1);
  return mix(list[Math.floor(v)], list[Math.floor(v) + 1], v % 1);
};
/** Fire at `k` from its cool edge (0) to its heart (1). */
export const heat = (k) => (k > 0.75 ? mix(HOT, WHITE, clamp((k - 0.75) * 4, 0, 1)) : k > 0.4 ? mix(FIRE, HOT, (k - 0.4) * 2.86) : mix(DEEP, FIRE, clamp(k * 2.5, 0, 1)));
export const rock = (i, j, seed, t = 0.4) => tone(ROCK, t + (hash3(i, j, seed, 802) - 0.5) * 0.24);
export const iron = (i = 0, j = 0, seed = 1, t = 0.42) => tone(IRON, t + (hash3(i, j, seed, 803) - 0.5) * 0.16);

/** A smooth way through points: where it is at `t`, 0 to 1. */
export const bend = (P) => (t) => {
  const n = P.length - 1;
  const k = Math.min(n - 1, Math.max(0, Math.floor(t * n)));
  const u = t * n - k;
  const g = (i) => (i < 0 ? lerp3(P[1], P[0], 2) : i > n ? lerp3(P[n - 1], P[n], 2) : P[i]);
  const [a, b, c, d] = [g(k - 1), g(k), g(k + 1), g(k + 2)];
  return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u));
};

/* ------------------------------------------------------------ horn ------------------------------------------------------------ */

/**
 * A horn through points, `r` thick at its root: grown in rings, a keel winding up it (`twist` turns), black below and paler
 * to its point. `tones(t)` gives its shade for one that is not horn. Returns where the middle of it is at t.
 */
export function tusk(K, P, r, seed, { rings = 14, sides = 8, tones = null, twist = 0.35, keel = 0.13, blunt = 0.05, full = 0.72, stuff = SKIN.BONE, sink = 0 } = {}) {
  const at = bend(P);
  const thick = (t) => r * (1 - t) ** full + r * blunt;
  limb(K, along(at, rings, sink, 1), (t, q) => {
    const k = Math.round(t * rings);
    return thick(t) * (k % 2 ? 1.05 : 0.93) * (1 + keel * Math.cos(q - twist * TAU * t)) * (0.96 + hash3(k, seed, 1, 804) * 0.08);
  }, (t, q, n, k, j) => (tones ? tones(t, k, j) : tone(HORN, 0.1 + t * 0.66 + (k % 2 ? 0.05 : -0.05) + (hash3(k, j, seed, 805) - 0.5) * 0.12 + n[1] * 0.08)), { sides, stuff, smooth: 0.45 });
  return { at, thick };
}

/** A band shrunk on round a horn or a post, studs in it: `at` its way, `t` where on it, `r` how thick it is there. */
export function cuff(K, at, t, r, wide, color, { studs = 5, sides = 10, stuff = SKIN.IRON, out = 0.12 } = {}) {
  const f = unit(sub(at(Math.min(1, t + 0.02)), at(Math.max(0, t - 0.02))));
  const p = at(t);
  const R = r * (1 + out);
  K.turn(p, f, [[r * 0.94, -wide], [R, -wide * 0.8, color], [R * 1.04, -wide * 0.66, shade(color, 1.2)], [R, -wide * 0.5, color], [R, wide * 0.5, color], [R * 1.04, wide * 0.66, shade(color, 1.2)], [R, wide * 0.8, shade(color, 1.1)], [r * 0.94, wide, color]], { sides, stuff });
  const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : UP));
  const v = cross(f, u);
  for (let k = 0; k < studs; k++) {
    const a = ((k + 0.5) / studs) * TAU;
    const n = go(go([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
    stud(K, go(p, n, R * 0.99), n, f, wide * 0.3, shade(color, 1.35), stuff);
  }
}
/** The head of a rivet on a face that looks `n`; `u` any way along the face. */
export function stud(K, p, n, u, r, color, stuff = SKIN.IRON) {
  const v = cross(n, u);
  const P = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => go(go(p, u, a * r), v, b * r));
  const m = go(p, n, r * 0.7);
  K.next();
  P.forEach((a, k) => K.face([m, a, P[(k + 1) % 4]], go(n, sub(lerp3(a, P[(k + 1) % 4], 0.5), p), 1 / r), color, { stuff }));
}

/* ------------------------------------------------------------ bone ------------------------------------------------------------ */

/** A tooth hanging from `p`, `w` half its width and `h` long; its tip `lean` further out. */
const tooth = (K, [x, y, z], w, h, c, lean = 0.03) => {
  const T = [x, y - h, z + lean];
  const [a, b, m] = [[x - w, y, z - w * 0.5], [x + w, y, z - w * 0.5], [x, y, z + w * 0.9]];
  K.face([a, m, T], [-1, 0, 1], c, { stuff: SKIN.BONE });
  K.face([m, b, T], [1, 0, 1], shade(c, 1.08), { stuff: SKIN.BONE });
};

/**
 * The skull of a thing that was: a unit across its brow, looking +z, the underside of its jaw at y 0; put it in its place
 * with `aim`. `horns` how long they are (0 none), `lit` whether the fire is still in its eyes, `fine` for one that is
 * looked at, `back` how much of the back of its head there is.
 */
export function skull(K, G, { seed = 1, horns = 0, lit = true, jaw = true, fine = true, back = 1, tones = BONE, dim = 0 } = {}) {
  const S = SKIN.BONE;
  const nu = fine ? 12 : 8;
  // [y, half its width, how far to the front, how far behind].
  const R = fine ? [[0.24, 0.26, 0.34, 0.26], [0.4, 0.42, 0.44, 0.5], [0.56, 0.5, 0.46, 0.62], [0.74, 0.52, 0.45, 0.66], [0.92, 0.45, 0.34, 0.57], [1.05, 0.28, 0.16, 0.36], [1.12, 0, -0.06, 0.06]] : [[0.24, 0.28, 0.34, 0.26], [0.5, 0.49, 0.46, 0.58], [0.82, 0.5, 0.42, 0.62], [1.04, 0.28, 0.16, 0.36], [1.12, 0, -0.06, 0.06]];
  const t0 = 0.46 - dim;
  shell(K, nu, R.length - 1, (i, j) => {
    const q = (((i % nu) + nu) % nu / nu) * TAU + Math.PI / nu;
    const [y, w, f, b] = R[j];
    const [c, s] = [Math.cos(q), Math.sin(q)];
    return [Math.sign(c) * Math.abs(c) ** 0.85 * w, y, Math.sign(s) * Math.abs(s) ** 0.85 * (s > 0 ? f : b * back)];
  }, (i, j, n) => tone(tones, t0 + n[1] * 0.2 + (hash3(i, j, seed, 806) - 0.5) * 0.2 - (hash3(i, j, seed, 812) > 0.84 ? 0.12 : 0)), { wrap: true, stuff: S, smooth: 0.7 });
  // The muzzle, running down to the teeth.
  const muzzle = [[0.5, 0.3, 0.1, 0.46], [0.36, 0.33, 0.1, 0.52], [0.16, 0.27, 0.12, 0.55]].map(([y, w, a, b]) => [[-w, y, a], [w, y, a], [w * 0.62, y, b], [-w * 0.62, y, b]]);
  loft(K, muzzle, (k, j) => tone(tones, t0 + 0.06 - k * 0.12 - (j === 2 ? 0 : 0.1)), { stuff: S, ends: '' });
  for (const s of [-1, 1]) {
    const M = (x, y, z) => [s * x, y, z];
    // A socket, and in it what light there is; the brow over it and the cheekbone under it.
    K.next().face([M(0.08, 0.47, 0.5), M(0.17, 0.62, 0.49), M(0.34, 0.66, 0.44), M(0.45, 0.55, 0.33), M(0.36, 0.41, 0.42), M(0.2, 0.38, 0.5)], [s * 0.3, 0, 1], PIT, { stuff: SKIN.DARK });
    if (lit) {
      const e = [M(0.13, 0.48, 0.515), M(0.21, 0.57, 0.505), M(0.33, 0.6, 0.47), M(0.4, 0.55, 0.415), M(0.32, 0.45, 0.47), M(0.21, 0.43, 0.51)];
      const c = M(0.25, 0.51, 0.515);
      e.forEach((p, k) => G.next().face([c, p, e[(k + 1) % 6]], [s * 0.3, 0, 1], [HOT, WHITE, HOT, FIRE, FIRE, FIRE][k], { stuff: SKIN.BARE }));
    }
    limb(K, fine ? [M(0.03, 0.55, 0.51), M(0.18, 0.66, 0.53), M(0.36, 0.71, 0.46), M(0.5, 0.6, 0.26)] : [M(0.04, 0.56, 0.5), M(0.26, 0.7, 0.51), M(0.5, 0.6, 0.26)], (t) => 0.05 + Math.sin(t * Math.PI) * 0.035, (t, q, n) => tone(tones, t0 + 0.12 + n[1] * 0.16), { sides: fine ? 5 : 4, stuff: S });
    limb(K, fine ? [M(0.2, 0.33, 0.5), M(0.4, 0.36, 0.42), M(0.52, 0.42, 0.2), M(0.5, 0.46, -0.06)] : [M(0.2, 0.33, 0.49), M(0.46, 0.38, 0.32), M(0.5, 0.46, -0.02)], (t) => 0.075 - t * 0.035, (t, q, n) => tone(tones, t0 + 0.06 + n[1] * 0.16), { sides: fine ? 5 : 4, stuff: S });
    K.next().face([M(0.012, 0.42, 0.515), M(0.075, 0.27, 0.55), M(0.012, 0.25, 0.55)], [s * 0.2, 0, 1], PIT, { stuff: SKIN.DARK });
    const teeth = fine ? [[0.05, 0.09], [0.13, 0.19], [0.205, 0.1]] : [[0.1, 0.15]];
    for (const [x, h] of teeth) if (hash3(seed, s + 2, x * 100, 807) < 0.9) tooth(K, M(x, 0.17, 0.545 - x * x * 1.4), 0.036, h, tones.at(-1));
    if (horns) tusk(K, [[0.36, 0.78, -0.08], [0.72, 0.96, -0.2], [1, 1.32, -0.06], [0.94, 1.76, 0.2]].map(([x, y, z], k) => (k ? go(M(0.36, 0.78, -0.08), sub(M(x, y, z), M(0.36, 0.78, -0.08)), horns) : M(x, y, z))), 0.17, seed + s, { rings: fine ? 10 : 6, sides: fine ? 7 : 5, twist: 0.5 * s });
  }
  if (jaw) {
    const J = fine ? [[-0.44, 0.38, -0.04], [-0.4, 0.12, 0.06], [-0.24, 0.05, 0.36], [0, 0.04, 0.47], [0.24, 0.05, 0.36], [0.4, 0.12, 0.06], [0.44, 0.38, -0.04]] : [[-0.42, 0.34, -0.02], [-0.3, 0.06, 0.2], [0, 0.04, 0.46], [0.3, 0.06, 0.2], [0.42, 0.34, -0.02]];
    limb(K, J, (t, q) => 0.075 - Math.abs(Math.sin(q)) * 0.03, (t, q, n) => tone(tones, t0 - 0.08 + n[1] * 0.12), { sides: 4, stuff: S, from: Math.PI / 4 });
    if (fine) for (const x of [-0.17, -0.06, 0.06, 0.17]) tooth(K, [x, 0.08, 0.45 - x * x * 2.4], 0.032, -0.09, tones.at(-1), 0.01);
  }
}

/** A long bone from a to b, `r` thick at its middle, with its knuckles. */
export function bone(K, a, b, r, seed = 1, { sides = 5, tones = BONE, t0 = 0.55 } = {}) {
  const c = tone(tones, t0 + (hash3(seed, 1, 2, 808) - 0.5) * 0.24);
  limb(K, along((t) => lerp3(a, b, t), 4), (t) => r * [1.5, 1.9, 1, 1.8, 1.4][Math.round(t * 4)], (t, q, n) => shade(c, 0.94 + n[1] * 0.14), { sides, stuff: SKIN.BONE, capA: shade(c, 1.1), capB: shade(c, 1.1) });
}

/* ------------------------------------------------------------ iron ------------------------------------------------------------ */

/**
 * Chain along a way: oval links by turns flat and on edge, `size` long. `out(t)` is the way the first of them lies flat to;
 * without it the chain hangs free.
 */
export function chain(K, at, size, { out = null, seed = 1, r = size * 0.13, t0 = 0.44 } = {}) {
  const P = along(at, 40);
  const L = P.reduce((s, p, k) => s + (k ? len3(sub(p, P[k - 1])) : 0), 0);
  const n = Math.max(1, Math.round(L / (size * 0.76)));
  // Each link the same length, whatever the way does.
  const cut = [];
  let run = 0;
  for (let k = 1; k <= 40 && cut.length <= n; k++) {
    const d = len3(sub(P[k], P[k - 1]));
    while (cut.length <= n && run + d >= (L * cut.length) / n - 1e-6) cut.push((k - 1 + (d ? ((L * cut.length) / n - run) / d : 0)) / 40);
    run += d;
  }
  while (cut.length <= n) cut.push(1);
  for (let k = 0; k < n; k++) {
    const [p, q] = [at(clamp(cut[k], 0, 1)), at(clamp(cut[k + 1], 0, 1))];
    const f = unit(sub(q, p));
    const flat = out ? out((cut[k] + cut[k + 1]) / 2) : Math.abs(f[1]) > 0.9 ? [0.2, 0, 1] : UP;
    const side = unit(cross(f, flat));
    const u = k % 2 ? unit(cross(side, f)) : side;
    const c = lerp3(p, q, 0.5);
    K.line([[0.5, 0.15], [0.5, -0.15], [0, -0.3], [-0.5, -0.15], [-0.5, 0.15], [0, 0.3], [0.5, 0.15]].map(([x, y]) => go(go(c, f, x * size), u, y * size)), r, iron(k, seed, 3, t0), { sides: 3, stuff: SKIN.IRON, ends: false });
  }
}
/** Chain slung between two points, `sag` its middle's drop. */
export const slung = (K, a, b, size, o = {}) => chain(K, (t) => go(lerp3(a, b, t), UP, -4 * (o.sag ?? 0) * t * (1 - t)), size, o);
/** A flat hoop of iron round the upright through `c`, `r` out and `h` high. */
export const hoop = (K, c, r, h, color, { sides = 16, thick = 0.05, stuff = SKIN.IRON } = {}) => {
  K.turn(c, 'y', [[r - thick, h / 2], [r - thick, -h / 2, shade(color, 0.6)]], { sides, stuff, inside: true });
  K.turn(c, 'y', [[r - thick, -h / 2], [r, -h / 2 + 0.01, color], [r, h / 2 - 0.01, color], [r - thick, h / 2, shade(color, 1.15)]], { sides, stuff });
};

/* ------------------------------------------------------------ rock and fire ------------------------------------------------------------ */

/**
 * A hump of the Pit's rock where something has come up through it, on y 0 about `at`: `rx` by `rz` across and `h` high,
 * split from its middle, `splits` of the splits alight. Returns where it is, `between` the corners of its grid.
 */
export function burst(K, G, [rx, h, rz], seed, { n = 14, rings = 4, splits = 5, at = [0, 0, 0], t0 = 0.38, w = 0.06, from = 0, turn = TAU, hot = 0.9 } = {}) {
  const grid = (i, j) => {
    const q = from + ((turn < TAU ? i : ((i % n) + n) % n) / n) * turn;
    const o = 1 - j / rings;
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const edge = 0.86 + noise3(c * 1.6 + 5, 1, s * 1.6 + 5, seed) * 0.28;
    const up = j === rings ? 1 : (1 - o ** 1.9) * (0.7 + hash3(((i % n) + n) % n, j, seed, 809) * 0.6);
    return [at[0] + c * rx * o * edge, at[1] + (j ? up * h : -0.03), at[2] + s * rz * o * edge];
  };
  shell(K, n, rings, grid, (i, j, m) => rock(i, j, seed, t0 + m[1] * 0.12 - 0.06), { wrap: turn >= TAU, stuff: SKIN.CLAY, smooth: 0.15 });
  const spot = between(grid, rings);
  for (let k = 0; k < splits; k++) {
    const i0 = ((k + hash3(k, seed, 1, 810) * 0.6) / splits) * n;
    const path = Array.from({ length: 5 }, (_, q) => [i0 + (hash3(k, q, seed, 811) - 0.5) * 1.1, lerp(0.35, rings - 0.5, q / 4)]);
    vein(K, G, spot, path, (t) => w * [0.1, 0.55, 0.8, 1, 1.1][Math.round(t * 4)], (t) => heat(0.18 + t * hot * 0.7), { lip: ROCK[0], lift: 0.03 });
  }
  return spot;
}

/** A tongue of fire on `p`, `h` high and `r` thick. */
function tongue(G, p, h, r, seed = 1, { sides = 6, rows = 5, hot = 1 } = {}) {
  const lean = (t) => Math.sin(t * 3.2 + seed * 2.1) * r * 0.42 * t;
  limb(G, along((t) => [p[0] + lean(t), p[1] + h * t, p[2] + lean(t + 0.5) * 0.8], rows), (t) => r * (0.62 + 1.5 * t - 2.05 * t * t) * (t > 0.99 ? 0.2 : 1), (t) => heat(hot - t * 0.86), { sides, stuff: SKIN.BARE });
}
/** Tongues of fire that lean together over `p`, `w` across and `h` high. */
export function flames(G, [x, y, z], w, h, seed, n = 5) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.5 + seed;
    const o = k ? w * 0.52 : 0;
    tongue(G, [x + Math.cos(a) * o, y, z + Math.sin(a) * o], h * (k ? 0.42 + h1(k, seed, 6) * 0.26 : 1), w * (k ? 0.3 : 0.5), seed + k, { hot: k ? 0.86 : 1.02 });
  }
}
/** A bed of the Pit's coals. */
export const coals = (K, G, p, r, seed, o = {}) => bed(K, G, p, r, seed, { tones: (k) => heat(k * 0.95), crust: 0x241317, ...o });

/** A candle of red wax on `p` with hellfire on it, its runs down the side. */
export function candle(K, G, [x, y, z], h, r, seed = 1, high = h * 0.8) {
  const wax = 0x8a1a22;
  K.turn([x, y, z], 'y', [[r * 1.5, 0], [r * 1.2, h * 0.12, shade(wax, 0.8)], [r, h * 0.5, wax], [r * 0.94, h * 0.94, shade(wax, 1.15)], [r * 0.7, h, shade(wax, 1.4)], [0, h * 0.95, shade(wax, 1.5)]], { sides: 7, stuff: SKIN.MARBLE });
  for (let k = 0; k < 2; k++) {
    const a = k * 2.6 + seed;
    K.line([[x + Math.cos(a) * r * 0.86, y + h * 0.97, z + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r * 1.12, y + h * (0.5 - k * 0.2), z + Math.sin(a) * r * 1.12]], r * 0.26, shade(wax, 1.2), { sides: 3, stuff: SKIN.MARBLE });
  }
  tongue(G, [x, y + h, z], high, r * 0.8, seed, { sides: 5, rows: 4 });
}

/** The outline of one eye of the Tyrant's mask, slanted, round its middle; the other is its mirror. */
export const MASK_EYE = { mid: [0.52, 0.2, 0.88], rim: [[0.2, 0.09, 0.9], [0.42, 0.04, 0.875], [0.74, 0.18, 0.75], [0.84, 0.35, 0.69], [0.58, 0.32, 0.84], [0.28, 0.2, 0.9]] };

/** The mark of the Pit on a face `at(x, y, d)`: a ring, a stem run down out of it and two arms to its rim. Alight, in a groove. */
export function mark(K, G, at, r, color, { d = 0.03, n = 16, groove = PIT } = {}) {
  const Y = (S, w, e, c, o) => {
    ring(S, at, 0, 0, r, r * w, c, { n, ...o });
    fill(S, at, [[-w - e, 0.36], [-w * 0.92 - e, -1.1], [0, -1.62 - e * 2], [w * 0.92 + e, -1.1], [w + e, 0.36]].map(([x, y]) => [x * r, y * r]), c, o);
    for (const s of [-1, 1]) line(S, at, [[s * w * 0.4, 0.26], [s * 0.36, 0.6], [s * 0.62, 0.86]].map(([x, y]) => [x * r, y * r]), r * w * 0.95, c, o);
  };
  if (groove != null) Y(K.next(), 0.2, 0.06, groove, { d: d * 0.6, stuff: SKIN.DARK });
  Y(G.next(), 0.125, 0, color, { d, stuff: SKIN.BARE });
}

export { SKIN, TAU, UP, aim, along, between, clamp, cross, dot, fill, go, hash3, len3, lerp, lerp3, limb, line, loft, mix, noise3, plane, ring, round, shade, shell, sub, unit, vein };
