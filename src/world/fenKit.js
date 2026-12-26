import { SKIN } from './joinery.js';
import { AMBER, TAU, WEED, curve, go, hash3, mix, pick, shade, shipLamp, strand, weed } from './drownedKit.js';
import { limb, noise3, shell } from './formKit.js';

/** What the pieces of the Drowned Fen share (fenProps.js): bog oak, moss and what hangs from it, reeds, wicker, foxfire, lanterns. */

/** Bog oak, black from the peat, and where its bark is gone; boards bleached grey; what has lain in the water. */
export const OAK = [0x33271b, 0x443425, 0x584531];
export const PALE = 0x8a7653;
export const SODDEN = 0x211b15;
export const BOARD = [0x7d6749, 0x8c7554, 0x6e5a3f, 0x9b8662];
export const MOSS = [0x4a692b, 0x618038, 0x7a9446, 0x3a5426];
/** The grey-green moss that hangs in beards. */
export const BEARD = [0x6b8546, 0x829a57, 0x97a96d, 0x567038];
export const ROPE = 0xae9869;
export const RUST = 0x7c5230;
export const WICKER = [0x7a5a34, 0x94703f, 0x5f4527];
export const WISP = [0x1fae90, 0x4af0c4, 0xc4fff0];
export const REED = [0x667430, 0x8b9a42, 0xaab255, 0xb7a565];
export const BONE = 0xcfc6a4;
export const WAX = 0xdcd6ba;

const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** The pieces' own dice: `luck(seed, salt)(k, i)`, 0 to 1. */
export const luck = (seed, salt) => (k, i = 0) => hash3(k, i, seed, salt);

/**
 * A root or a trunk of bog oak through `P`, `r0` thick to `r1`: fluted where the roots that made it have grown together, moss on
 * what looks up, slimed below `water`. `flare` is how much wider it stands at its foot. Returns the points it runs through.
 */
export function bough(K, P, r0, r1, seed, { sides = 8, twist = 5, ridge = 0.15, water = -9, mossy = 0.5, n = 3, flare = 0, tones = OAK, cap = null, bare = 0.06 } = {}) {
  const pts = curve(P, n);
  const lobe = (t, q) => Math.sin(q * 3 + t * twist + seed) + 0.45 * Math.sin(q * 5 - t * twist * 1.6 + seed * 2);
  const wide = Math.max(r0, 0.12);
  limb(K, pts, (t, q) => (r0 + (r1 - r0) * t + flare * Math.max(0, 1 - t * 7) ** 2) * (1 + ridge * lobe(t, q)), (t, q, out, k, j) => {
    const p = go(pts[k], out, wide);
    const luck_ = hash3(j, k, seed, 811);
    // Bark in long streaks, bare and pale where it has come away; slime under the water line; moss where it can lie.
    const streak = noise3(q * 1.6 + seed, p[0] * 0.22 + p[1] * 0.22, p[2] * 0.22, 812);
    let c = mix(tones[0], tones[2], 0.42 + lobe(t, q) * 0.26 + (streak - 0.5) * 0.7);
    c = mix(c, PALE, sat((streak - 0.8 + bare) * 9) * 0.62);
    c = mix(c, sat((water - p[1]) * 3 + 0.5) > 0.5 && luck_ > 0.72 ? WEED[2] : SODDEN, sat((water - p[1]) * 3 + 0.5) * 0.8);
    const damp = noise3(p[0] * 0.9, p[1] * 0.9, p[2] * 0.9, 813);
    const grown = sat((out[1] * 0.75 + (damp - 0.5) * 1.5 + mossy * 0.8 - 0.72) * 3.4) * (pts[k][1] < water ? 0.3 : 1);
    return shade(mix(c, pick(MOSS, k + (j >> 1), seed), grown * 0.88), 0.9 + luck_ * 0.18);
  }, { sides, stuff: SKIN.ROUGH, smooth: 0.55, capB: cap });
  return pts;
}
/** The way round another way (`pts`), `off` from its middle, in `turns`. */
export function woundRound(pts, off, turns, { from = 0, to = 1, start = 0 } = {}) {
  const m = pts.length - 1;
  const [a, b] = [Math.round(from * m), Math.round(to * m)];
  const P = [];
  for (let k = a; k <= b; k += 2) {
    const f = [0, 1, 2].map((i) => pts[Math.min(m, k + 1)][i] - pts[Math.max(0, k - 1)][i]);
    const l = Math.hypot(...f) || 1;
    // Round the run, by two ways square to it.
    const u = Math.abs(f[1] / l) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    const d = (u[0] * f[0] + u[1] * f[1] + u[2] * f[2]) / l / l;
    const e = [0, 1, 2].map((i) => u[i] - f[i] * d);
    const el = Math.hypot(...e) || 1;
    const v = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]].map((c) => c / l / el);
    const q = start + ((k - a) / (b - a || 1)) * turns * TAU;
    const w = typeof off === 'function' ? off(k / m) : off;
    P.push(go(go(pts[k], e, (Math.cos(q) * w) / el), v, Math.sin(q) * w));
  }
  return P;
}
/** A thinner root that winds round the way another runs (`pts`, from `bough`), `off` from its middle. */
export function winding(K, pts, off, turns, r0, r1, seed, { from, to, start, ...o } = {}) {
  const P = woundRound(pts, off, turns, { from, to, start });
  return bough(K, P, r0, r1, seed, { sides: 6, n: 2, ridge: 0.1, ...o });
}
/** Moss hanging in a beard. */
export const beard = (K, at, len, seed, o = {}) => weed(K, at, { n: 5, len, w: 0.07, wide: 0.34, seed, back: true, tones: BEARD, off: 0, ...o });
/** A cushion of moss on a level place. */
export function cushion(K, [x, y, z], r, h = 0.12, seed = 1, tones = MOSS) {
  K.next();
  K.of(SKIN.LEAF).mound(x, z, r, h, [tones[2], tones[1], tones[3]], { seed, rings: 2, sides: 8, y: y - 0.02, rough: 0.42, hem: 0.03, shape: (t) => Math.sqrt(Math.max(0, 1 - t * t)) });
  K.of();
}
/** Shelves of fungus out of a trunk or a bank at p, facing `yaw`: tan with a pale rim, or (with G) foxfire, alight. */
export function shelves(K, G, p, yaw, size, n, seed) {
  const q = luck(seed, 813);
  const out = [Math.sin(yaw), 0, Math.cos(yaw)];
  const side = [Math.cos(yaw), 0, -Math.sin(yaw)];
  for (let k = 0; k < n; k++) {
    const s = size * (1 - k * 0.16) * (0.8 + q(k, 1) * 0.4);
    const o = go(go(p, [0, 1, 0], (k - (n - 1) / 2) * size * 0.95), side, (q(k, 2) - 0.5) * size * 1.2);
    const N = 6;
    const rim = (r, y) => Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI;
      return go(go(go(o, side, Math.cos(a) * s * r), out, Math.sin(a) * s * 0.86 * r - 0.02), [0, 1, 0], y * s);
    });
    const [top, mid, low] = [rim(0.55, 0.2), rim(1, 0.04), rim(0.7, -0.14)];
    const S = G || K;
    const c = G ? WISP : [0x8a6238, 0xb98f5a, 0xe0cda0];
    S.next();
    const old = S.stuff;
    S.stuff = G ? SKIN.BARE : SKIN.LEATHER;
    S.face([...top].reverse(), [0, 1, 0.01], G ? WISP[2] : c[0]);
    for (let i = 0; i < N; i++) {
      const d = go(go([0, 0.9, 0], side, Math.cos(((i + 0.5) / N) * Math.PI)), out, Math.sin(((i + 0.5) / N) * Math.PI));
      S.face([top[i], top[i + 1], mid[i + 1], mid[i]], d, i % 2 ? c[1] : shade(c[1], 0.92));
      K.face([mid[i], mid[i + 1], low[i + 1], low[i]], go(d, [0, 1, 0], -1.7), G ? 0x9ad8c0 : c[2], { stuff: SKIN.LEATHER });
    }
    S.stuff = old;
  }
}
/** A toadstool of foxfire standing at p: a pale stem that leans, a lit cap over dim gills. */
export function toadstool(K, G, [x, y, z], h, r, seed) {
  const q = luck(seed, 814);
  const top = [x + (q(1) - 0.5) * h * 0.4, y + h, z + (q(2) - 0.5) * h * 0.4];
  K.line([[x, y - 0.03, z], [x * 0.7 + top[0] * 0.3, y + h * 0.5, z * 0.7 + top[2] * 0.3], top], (t) => r * (0.26 - t * 0.09), (t) => (t < 0.5 ? 0x9fb8a0 : 0xc4dcc4), { sides: 5, stuff: SKIN.LEATHER, ends: false });
  K.turn(top, 'y', [[r * 0.16, -r * 0.1], [r * 0.94, -r * 0.16, 0x4a9a84, SKIN.LEATHER]], { sides: 8 });
  G.turn(top, 'y', [[r * 0.94, -r * 0.16], [r, -r * 0.02, 0x35b895], [r * 0.8, r * 0.26, 0x55e2b8], [r * 0.42, r * 0.46, 0x8cf6d8], [0, r * 0.52, WISP[2]]], { sides: 8 });
}
/** A drowned lantern hung from p on a bit of chain: rusted brass, its candle (or a wisp) still alight. */
export function hungLamp(K, G, p, h = 0.62, drop = 0.3, tones = AMBER) {
  if (drop) K.chain([p, [p[0], p[1] - drop, p[2]]], 0.11, 0x4a3a2c);
  shipLamp(K, G, [p[0], p[1] - drop, p[2]], h, tones, { metal: RUST, sides: 7 });
}
/** Reeds and cattails standing in a bed about (x, z) from height y: `n` blades, `m` cattails, up to `h` high over `r`. */
export function reeds(K, [x, y, z], r, n, m, h, seed) {
  const q = luck(seed, 815);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + q(k, 1) * 0.8;
    const f = [Math.cos(a), 0, Math.sin(a)];
    const o = go([x, y - 0.05, z], f, Math.sqrt(q(k, 2)) * r);
    const l = h * (0.55 + q(k, 3) * 0.45);
    const bent = q(k, 4) > 0.84;
    const reach = l * (0.1 + q(k, 5) * 0.2);
    const P = bent ? [[0, 0], [0.12, 0.5], [0.3, 0.72], [1.5, 0.5]] : [[0, 0], [0.12, 0.42], [0.45, 0.78], [1.15, 1]];
    strand(K, P.map(([u, v]) => go(go(o, f, u * reach), [0, 1, 0], v * l)), 0.06 + q(k, 6) * 0.05, bent ? REED[3] : pick(REED, k, seed), go(f, [0, 1, 0], 0.5), { side: [-f[2], 0, f[0]] });
  }
  for (let k = 0; k < m; k++) {
    const a = q(k, 7) * TAU;
    const o = [x + Math.cos(a) * r * 0.7 * q(k, 8), y, z + Math.sin(a) * r * 0.7 * q(k, 8)];
    const l = h * (0.8 + q(k, 9) * 0.25);
    const top = [o[0] + Math.cos(a) * l * 0.09, y + l, o[2] + Math.sin(a) * l * 0.09];
    K.line([[o[0], y - 0.05, o[2]], [o[0] * 0.7 + top[0] * 0.3, y + l * 0.5, o[2] * 0.7 + top[2] * 0.3], top], (t) => 0.02 - t * 0.008, (t) => (t < 0.4 ? REED[0] : REED[2]), { sides: 3, stuff: SKIN.LEAF, ends: false });
    K.turn([top[0], top[1] - 0.34, top[2]], 'y', [[0.012, 0], [0.046, 0.03, 0x6b4222, SKIN.ROUGH], [0.05, 0.26, 0x7d5029, SKIN.ROUGH], [0.012, 0.3, 0x8c6238, SKIN.ROUGH], [0.008, 0.46, 0xb09a5c, SKIN.STRAW]], { sides: 5 });
  }
}
/**
 * An eel-trap of wicker, lying along z about p: a long basket, hooped, its funnel mouth at +z; `gone(i, j)` (0 to 1 round it from
 * its right side and along it) says where the weave is stove in.
 */
export function eelTrap(K, [x, y, z], L, R, seed, gone = () => false) {
  const NU = 16;
  const NV = 13;
  const r = (v) => R * (v < 0.2 ? 0.42 + v * 2.9 : v > 0.8 ? 1 - (v - 0.8) * 1.5 : 1);
  const at = (k) => (i, j) => {
    const a = (i / NU) * TAU;
    const b = r(j / NV) * k * (1 + ((i + j) % 2 ? 0.035 : -0.02));
    return [x + Math.cos(a) * b, y + Math.sin(a) * b * 0.9, z - L / 2 + (j / NV) * L];
  };
  const tone = (dim) => (i, j) => (gone((i + 0.5) / NU, (j + 0.5) / NV) || (hash3(i, j, seed, 816) > 0.93) ? null : shade(WICKER[(i + j) % 2], dim * (0.86 + hash3(i, j, seed, 817) * 0.3)));
  shell(K, NU, NV, at(1), tone(1), { stuff: SKIN.ROPE, smooth: 0.3, wrap: true });
  shell(K, NU, NV, at(0.95), tone(0.5), { stuff: SKIN.ROPE, smooth: 0.3, wrap: true, side: -1 });
  for (const v of [0, 0.36, 0.72, 1]) {
    const b = r(v) * 1.03;
    K.line(Array.from({ length: 13 }, (_, k) => [x + Math.cos((k / 12) * TAU) * b, y + Math.sin((k / 12) * TAU) * b * 0.9, z - L / 2 + v * L]), 0.022, WICKER[2], { sides: 4, stuff: SKIN.ROUGH, ends: false });
  }
  // The funnel inside its mouth, that lets an eel in and not out.
  shell(K, 10, 2, (i, j) => {
    const a = (i / 10) * TAU;
    const b = R * (0.7 - j * 0.26);
    return [x + Math.cos(a) * b, y + Math.sin(a) * b * 0.9, z + L / 2 - 0.02 - j * L * 0.16];
  }, (i, j) => shade(WICKER[(i + j) % 2], 0.72), { stuff: SKIN.ROPE, smooth: 0.3, wrap: true, side: 1 });
}
