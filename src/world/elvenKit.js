import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN } from './joinery.js';
import { cross, go, sub, unit } from './cutKit.js';

/**
 * What the elves of Silverleaf build with: pale marble cut in long smooth panels, lancet windows and doors with silver
 * mouldings, slender columns under leaf capitals, limbs of living wood trained up the walls, roofs that sweep to a needle
 * under rows of leaf-shaped tiles, and soft moon-blue light. All of it is laid with a Joiner: `K` takes the solid parts,
 * `G` what glows. Sizes are in metres, y up; `seed` settles every choice, so all players see the same piece.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];

export const MARBLE = [0xf6f5f0, 0xf0eee8, 0xfcfbf7, 0xeae8e0];
export const MARBLE_DK = [0xd8d5cc, 0xccc9c0, 0xe2dfd6];
export const SILVER = 0xdfe8f4;
export const SILVER_DK = 0xaab6c8;
/** Elven silver keeps its shine: it is drawn with the clear, cold skin, for the iron one rusts. */
export const BRIGHT = SKIN.ICE;
export const LIVING = [0xcdb88c, 0xbfa97c, 0xdac69c];
export const ROOF = [0x3e7a6a, 0x467f70, 0x35705f, 0x4a8676, 0x568f80];
export const ROOF_DK = 0x25503f;
export const GOLD = 0xd8b04a;
export const GLASS = 0xbfeaff;
export const LAMP = 0xdff6ff;
export const MOON = 0x8ad4ff;
export const MOON_HI = 0xc8f0ff;
export const LEAF = [0x3a8a4a, 0x4aa458, 0x2e7a40];
export const FLOWERS = [0xf0f0ff, 0xb8a0e8, 0x8ab8f0, 0xf0c8e0, 0xf6e27a];

const pick = (list, ...n) => list[Math.floor(hash3(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, 760) * list.length)];
export const marble = (a, b, c) => pick(MARBLE, a, b, c);
const at2 = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

/** Lay the same things in both benches, turned to look out along angle `a` (from +x toward +z), `d` from the middle. */
export function facing(K, G, a, d, y, fn) {
  const o = [Math.cos(a) * d, y, Math.sin(a) * d];
  const yaw = Math.PI / 2 - a;
  K.in(o, yaw, () => G.in(o, yaw, fn));
}

/** The right half of a pointed arch of half-width `w`, from its spring to its apex, as [x, y]. */
export function lancet(w, spring, top, n = 3) {
  const h = top - spring;
  // A wide low arch leans in along a bend instead of a quarter of a circle, so that it still comes to a point.
  if (h < w * 1.06) return bend([w, spring], [w * 0.97, spring + h * 0.72], [0, top], n);
  const c = (h * h - w * w) / (2 * w);
  const R = w + c;
  const q = Math.asin(Math.min(1, h / R));
  return Array.from({ length: n + 1 }, (_, k) => [k === n ? 0 : R * Math.cos((q * k) / n) - c, spring + R * Math.sin((q * k) / n)]);
}

/** The whole outline of a pointed opening, up the left side, over and down the right. */
const outline = (w, sill, spring, top, n) => {
  const r = lancet(w, spring, top, n);
  return [[-w, sill], ...r.map(([x, y]) => [-x, y]), ...r.slice(0, -1).reverse(), [w, sill]];
};

/**
 * A panel of marble standing at z = 0 and looking along +z, from y0 to y1, `h0` half as wide at its foot and `h1` at its
 * head, with a pointed opening cut in it: glass that glows, or (`door`) a leaf of pale wood. A silver moulding runs round it.
 */
export function pierced(K, G, { y0, y1, h0, h1 = h0, w, sill, spring, top, deep = 0.16, n = 3, trim = 0.07, proud = 0.05, metal = SILVER, stone = MARBLE[0], glass = GLASS, door = false, tracery = true, ledge = true }) {
  const half = (y) => h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
  const R = lancet(w, spring, top, n);
  K.next();
  K.of(SKIN.MARBLE, [1, 0, 0]);
  const P = (x, y, z = 0) => [x, y, z];
  if (sill > y0 + 0.005) K.face([P(-half(y0), y0), P(half(y0), y0), P(half(sill), sill), P(-half(sill), sill)], [0, 0, 1], stone);
  K.face([P(half(y1), y1), P(0, y1), ...R.slice().reverse().map(([x, y]) => P(x, y)), P(w, sill), P(half(sill), sill)], [0, 0, 1], stone);
  K.face([P(-half(y1), y1), P(-half(sill), sill), P(-w, sill), ...R.map(([x, y]) => P(-x, y)), P(0, y1)], [0, 0, 1], stone);
  // The moulding: its face, its outer edge, and the reveal going back to the glass.
  const I = outline(w, sill, spring, top, n);
  const O = outline(w + trim, sill, spring, top + trim * 1.7, n);
  K.next();
  for (let k = 1; k < I.length; k++) {
    const [a, b, c, d] = [I[k - 1], I[k], O[k], O[k - 1]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (spring + sill) / 2];
    K.of(BRIGHT).face([P(...a, proud), P(...b, proud), P(...c, proud), P(...d, proud)], [0, 0, 1], metal);
    K.face([P(...d, proud), P(...c, proud), P(...c, 0), P(...d, 0)], [m[0], m[1], 0], shade(metal, 0.86));
    K.of(SKIN.MARBLE).face([P(...a, proud), P(...b, proud), P(...b, -deep), P(...a, -deep)], [-m[0], -m[1], 0], MARBLE_DK[0], { tones: [1, 1, 0.62, 0.62] });
  }
  K.of(SKIN.MARBLE).face([P(-w, sill, proud), P(w, sill, proud), P(w, sill, -deep), P(-w, sill, -deep)], UP, MARBLE[2]);
  if (ledge) K.box(-w - trim * 1.5, sill - 0.07, 0, w + trim * 1.5, sill + 0.002, proud + 0.05, MARBLE[2], { stuff: SKIN.MARBLE, skip: 'n' });
  const z = -deep;
  if (door) {
    K.next();
    K.of(SKIN.WOOD, UP);
    const cuts = [-1, -0.34, 0.34, 1];
    for (let k = 0; k < 3; k++) {
      // Three boards, each cut to the arch at its head.
      const [a, b] = [cuts[k] * w, cuts[k + 1] * w];
      const head = (x) => { for (let j = 1; j < R.length; j++) if (R[j][0] <= Math.abs(x)) { const [p, q] = [R[j - 1], R[j]]; return p[1] + ((q[1] - p[1]) * (p[0] - Math.abs(x))) / (p[0] - q[0] || 1); } return top; };
      const hi = [];
      for (let j = 0; j <= 3; j++) hi.push([b + ((a - b) * j) / 3, 0]);
      K.next();
      K.face([P(a, sill, z), P(b, sill, z), ...hi.map(([x]) => P(x, head(x), z))], [0, 0, 1], shade(LIVING[k], 0.86), { rims: [0, 1, 0, 0, 0, 1] });
    }
    K.of(BRIGHT);
    // Hinges like leaves on a stem, and a ring to pull.
    for (const y of [0.24, 0.72]) {
      const Y = sill + (spring - sill) * y;
      K.bar([-w, Y, z + 0.012], [w * 0.55, Y + 0.03, z + 0.012], 0.03, 0.02, metal, { up: UP, to: [0.4, 1], skip: 'nf' });
      for (const s of [-1, 1]) leaf(K, [-w * 0.3, Y + 0.01, z + 0.016], [0.8, s * 0.6, 0], 0.17, 0.07, metal, { single: true });
    }
    K.of(BRIGHT).disc([w * 0.62, sill + (spring - sill) * 0.55, z + 0.03], [0, 0, 1], 0.045, GOLD, { sides: 7 });
    K.of();
    return;
  }
  G.next();
  G.face(I.map(([x, y]) => P(x, y, z)), [0, 0, 1], glass);
  if (tracery) {
    // A stem that parts under the arch, and a leaf of silver in the fork.
    const t = w * 0.1;
    const q = R[Math.max(1, n - 1)];
    K.next();
    K.of(BRIGHT);
    const strip = (a, b) => {
      const d = unit([b[0] - a[0], b[1] - a[1], 0]);
      const s = [-d[1] * t, d[0] * t];
      K.face([P(a[0] - s[0], a[1] - s[1], z + 0.03), P(b[0] - s[0], b[1] - s[1], z + 0.03), P(b[0] + s[0], b[1] + s[1], z + 0.03), P(a[0] + s[0], a[1] + s[1], z + 0.03)], [0, 0, 1], shade(metal, 0.9));
    };
    strip([0, sill], [0, spring - 0.02]);
    for (const s of [-1, 1]) strip([0, spring - 0.04], [s * q[0], q[1]]);
    strip([-w, sill + (spring - sill) * 0.5], [w, sill + (spring - sill) * 0.5]);
  }
  K.of();
}

/** A blank panel of marble like pierced()'s, with a slim tree of silver leaves inlaid when `inlay` gives its height. */
export function panel(K, { y0, y1, h0, h1 = h0, stone = MARBLE[0], inlay = 0, metal = SILVER, sprigs = 5 }) {
  K.next();
  K.of(SKIN.MARBLE, [1, 0, 0]).face([[-h0, y0, 0], [h0, y0, 0], [h1, y1, 0], [-h1, y1, 0]], [0, 0, 1], stone);
  if (inlay) {
    const foot = y0 + (y1 - y0 - inlay) / 2;
    K.next();
    K.of(BRIGHT).face([[-0.02, foot, 0.014], [0.02, foot, 0.014], [0.008, foot + inlay * 0.8, 0.014], [-0.008, foot + inlay * 0.8, 0.014]], [0, 0, 1], metal);
    for (let k = 0; k < sprigs; k++) for (const s of [-1, 1]) {
      const y = foot + inlay * (0.12 + (k / sprigs) * 0.7);
      leaf(K, [0, y, 0.016], [s * (0.95 - k * 0.09), 0.6 + k * 0.1, 0], h0 * (0.62 - (k / sprigs) * 0.36), h0 * 0.17, k % 2 ? shade(metal, 0.88) : metal, { single: true });
    }
    leaf(K, [0, foot + inlay * 0.76, 0.016], UP, inlay * 0.24, h0 * 0.18, metal, { single: true });
  }
  K.of();
}

/** A pointed leaf from `at` along `dir`, folded on its midrib, its face to `face`; `curl` bends its tip back over. */
export function leaf(K, at, dir, len, w, color, { face = [0, 0, 1], curl = 0, single = false, stuff = null } = {}) {
  const f = unit(dir);
  const s = unit(cross(f, face));
  const n = unit(cross(s, f));
  const old = [K.stuff, K.grain];
  if (stuff != null) K.stuff = stuff;
  K.grain = f;
  K.next();
  const P = (t, x, z) => go(go(go(at, f, len * t), s, x * w), n, z + curl * len * t * t);
  const [mid, tip] = [P(0.42, 0, w * 0.16), P(1, 0, 0)];
  for (const x of [-0.5, 0.5]) {
    const pts = [P(0, 0, 0), P(0.4, x, 0), tip, mid];
    const c = shade(color, x > 0 ? 1.04 : 0.88);
    K.face(pts, n, c);
    if (!single) K.face(pts, go([0, 0, 0], n, -1), shade(c, 0.74));
  }
  [K.stuff, K.grain] = old;
}

/** A limb of living wood along `pts`, thick at its foot (r0) and fine at its end (r1). */
export function limb(K, pts, r0, r1, k = 0, { sides = 5, color = LIVING[((k % 3) + 3) % 3], stuff = SKIN.WOOD } = {}) {
  K.line(pts, (t) => r0 + (r1 - r0) * t, color, { sides, stuff, ends: false });
}

/** Points along a smooth bend through a, b, c. */
export const bend = (a, b, c, n) => Array.from({ length: n + 1 }, (_, k) => {
  const t = k / n;
  return a.map((v, i) => v * (1 - t) ** 2 + b[i] * 2 * t * (1 - t) + c[i] * t * t);
});

/** A slender column of marble from y0 to y1 with a leaf capital; `fine` gives the leaves both faces. */
export function column(K, x, z, y0, y1, r, { sides = 8, leaves = 6, metal = SILVER, base = true, k = 0 } = {}) {
  const P = base ? [[r * 1.7, y0], [r * 1.7, y0 + r * 0.7, MARBLE_DK[2]], [r * 1.15, y0 + r * 1.2, metal, BRIGHT], [r, y0 + r * 1.5, MARBLE[1]]] : [[r, y0]];
  const cap = y1 - r * 3;
  K.turn([x, 0, z], 'y', [...P, [r * 0.8, cap, MARBLE[k % 4]], [r * 0.98, cap + r * 0.18, metal, BRIGHT], [r * 0.82, cap + r * 0.4, metal, BRIGHT], [r * 1.55, y1, MARBLE[2]]], { sides, stuff: SKIN.MARBLE, grain: 'along' });
  for (let j = 0; j < leaves; j++) {
    const a = ((j + 0.5) / leaves) * TAU;
    const o = [Math.cos(a), 0, Math.sin(a)];
    leaf(K, [x + o[0] * r * 0.84, cap + r * 0.4, z + o[2] * r * 0.84], [o[0] * 0.4, 1, o[2] * 0.4], r * 2.7, r * 1.15, j % 2 ? metal : LEAF[1], { face: o, curl: 0.2, stuff: j % 2 ? BRIGHT : SKIN.LEAF });
  }
}

/**
 * Rows of leaf-shaped tiles over the face `P(u, v)`, v from the eave (0) to the head (1), u along the eave. `cols(r, v)`
 * gives how many lie in a row, `out` is about which way the face looks ([x, y, z] or a function of u); `wrap` for round roofs.
 */
export function leafTiles(K, P, out, { rows = 8, cols = 12, seed = 1, tones = ROOF, thick = 0.06, wrap = false, over = 1.7 } = {}) {
  for (let r = 0; r < rows; r++) {
    const [v0, v1, vs] = [r / rows, Math.min(1, (r + over) / rows), (r + 0.5) / rows];
    const n = typeof cols === 'function' ? cols(r, v0) : cols;
    const off = (r % 2) * 0.5;
    const hold = (u) => (wrap ? u : Math.min(1, Math.max(0, u)));
    for (let k = wrap || !off ? 0 : -1; k < n; k++) {
      const [a, m, b] = [(k + off) / n, (k + off + 0.5) / n, (k + off + 1) / n];
      if (hold(a) >= 1 || hold(b) <= 0) continue;
      const u = Math.min(0.999, Math.max(0.001, m));
      const f = unit(sub(P(u, v1), P(u, v0)));
      const side = unit(sub(P(u + 0.002, vs), P(u - 0.002, vs)));
      let o = unit(cross(side, f));
      const w = typeof out === 'function' ? out(u) : out;
      if (o[0] * w[0] + o[1] * w[1] + o[2] * w[2] < 0) o = go([0, 0, 0], o, -1);
      const q = 0.82 + hash3(r, k + 1, seed, 761) * 0.36;
      const c = tones[Math.floor(hash3(r, k + 1, seed, 762) * tones.length)];
      const tip = go(P(hold(m), v0), o, thick * q * 1.15);
      const hM = go(P(hold(m), v1), o, 0.022);
      K.next();
      for (const [e, t] of [[a, 1.03], [b, 0.9]]) {
        const E = hold(e);
        if (Math.abs(E - hold(m)) < 1e-6) continue;
        const S = go(P(E, vs), o, thick * q * 0.7);
        const H = go(P(E, v1), o, 0.008);
        K.of(SKIN.LEAF, f).face([S, tip, hM, H], o, shade(c, t), { tones: [1, 1.12, 0.74, 0.7] });
        K.face([S, tip, go(P(hold(m), v0), o, -0.012), go(P(E, vs), o, -0.012)], go(go([0, 0, 0], f, -1), o, -0.2), ROOF_DK, { tones: [1, 1, 0.7, 0.7] });
      }
    }
  }
  K.of();
}

/**
 * A round roof about the middle: from an eave of radius r0 at y0 it sweeps in to a needle `h` higher. Silver ribs run down
 * it and curl up past the eave; a drop of moonlight stands in a cup of leaves at its point. `wall` closes it from below.
 */
export function sweptRoof(K, G, { y0, h, r0, wall = 0, rows = 12, wide = 0.44, ribs = 8, spin = 1 / 16, seed = 1, thick = 0.06, curl = 1, finial = 1, tones = ROOF, light = MOON_HI, soffit = 24, sleeve = 0.78 }) {
  const R = (t) => r0 * (1 - t) ** 1.75 + 0.035;
  const lip = 0.05 * r0 * curl;
  const Y = (t) => y0 + h * t + lip * Math.max(0, 1 - t / 0.07) ** 2;
  // Even steps along the slope, from the eave to where the silver sleeve takes over.
  const S = [0];
  const N = 48;
  for (let k = 1; k <= N; k++) S.push(S[k - 1] + Math.hypot(R(k / N) - R((k - 1) / N), Y(k / N) - Y((k - 1) / N)));
  const T = (v) => {
    const s = v * S[N] * sleeve;
    let k = 1;
    while (k < N && S[k] < s) k++;
    return (k - 1 + (s - S[k - 1]) / (S[k] - S[k - 1])) / N;
  };
  const P = (u, v) => { const t = T(v); return at2(u * TAU, R(t), Y(t)); };
  leafTiles(K, P, (u) => [Math.cos(u * TAU), 0.5, Math.sin(u * TAU)], { rows, cols: (r, v) => Math.max(6, Math.round((TAU * R(T(v))) / wide)), seed, tones, thick, wrap: true });
  // The sleeve and its rings.
  const [t0, tm] = [T(1), T(1) + (1 - T(1)) * 0.5];
  K.turn([0, 0, 0], 'y', [[R(t0) + 0.075, Y(t0) - 0.05], [R(t0) + 0.04, Y(t0) + 0.06, SILVER], [R(tm) + 0.018, Y(tm), SILVER_DK], [R(tm) + 0.05, Y(tm) + 0.03, SILVER], [R(tm) + 0.012, Y(tm) + 0.07, SILVER], [0.028, Y(1), SILVER_DK]], { sides: 7, stuff: BRIGHT });
  const tip = Math.min(0.3, r0 * 0.12) * curl;
  for (let k = 0; k < ribs; k++) {
    const a = (spin + k / ribs) * TAU;
    const n = Math.max(5, Math.round(rows * 0.55));
    const pts = [at2(a, r0 + tip * 0.75, y0 + tip * 1.55), at2(a, r0 + tip * 0.85, y0 + tip * 0.75), at2(a, r0 + tip * 0.3, y0 + lip * 0.7)];
    for (let j = 1; j <= n; j++) { const t = T(j / n); pts.push(at2(a, R(t) + thick * 0.9, Y(t) + thick * 0.7)); }
    const m = pts.length - 1;
    K.line(pts, (t) => Math.min(0.022 + t * m * 0.013, 0.048) * Math.min(1, 0.55 + r0 * 0.2), (t) => (t * m < 2 ? GOLD : SILVER), { sides: 4, stuff: BRIGHT, ends: false });
  }
  if (wall) K.turn([0, 0, 0], 'y', [[wall, y0 + 0.13], [r0 - 0.01, y0 + lip + 0.01, 0xb8ac90, SKIN.WOOD]], { sides: soffit, grain: 'along', smooth: false });
  if (finial) {
    const y = Y(1);
    const s = finial;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      leaf(K, [0, y - 0.05 * s, 0], [Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7], 0.42 * s, 0.15 * s, k % 2 ? GOLD : SILVER, { face: [Math.cos(a), -0.7, Math.sin(a)], curl: -0.3, stuff: BRIGHT });
    }
    drop(G, [0, y + 0.1 * s, 0], 0.17 * s, 0.72 * s, light);
  }
}

/** A drop of light, its foot at `o`, `r` at its fullest and `h` tall. */
export function drop(G, o, r, h, color = LAMP, { sides = 6, low = null } = {}) {
  G.turn(o, 'y', [[0, 0], [r * 0.8, h * 0.16, low ?? shade(color, 0.86)], [r, h * 0.36, color], [r * 0.5, h * 0.7, color], [0, h, 0xffffff]], { sides, smooth: true, vary: false });
}

/** A cut crystal standing on `o` along `dir`: six faces, a shoulder, a point. */
export function crystal(G, o, dir, r, h, tones, { sides = 6, spin = 0 } = {}) {
  G.turn(o, dir, [[r * 0.72, 0], [r, h * 0.2, (j) => tones[j % tones.length]], [r * 0.82, h * 0.72, (j) => tones[(j + 1) % tones.length]], [0, h, (j) => mix(tones[j % tones.length], 0xffffff, 0.4)]], { sides, smooth: false, spin });
}

/** Ivy trained up from `pts`' foot: a thin stem and leaves lying out along `n`. */
export function ivy(K, pts, n, count, seed, { size = 0.17, blossom = false, r = 0.02, sides = 3 } = {}) {
  K.line(pts, (t) => r * (1.2 - t * 0.7), 0x7a6a48, { sides, stuff: SKIN.ROUGH, ends: false });
  for (let k = 0; k < count; k++) {
    const t = ((k + 0.5) / count) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(t));
    const p = pts[i].map((v, j) => v + (pts[i + 1][j] - v) * (t - i));
    const o = unit(typeof n === 'function' ? n(p) : n);
    const f = unit(sub(pts[i + 1], pts[i]));
    const s = unit(cross(f, o));
    const q = hash3(k, 1, seed, 763);
    const e = k % 2 ? 1 : -1;
    const white = blossom && k % 4 === 3;
    leaf(K, go(p, o, r), [s[0] * e + f[0] * 0.5 + o[0] * 0.45, s[1] * e + f[1] * 0.5 + o[1] * 0.45 - 0.2, s[2] * e + f[2] * 0.5 + o[2] * 0.45], size * (0.8 + q * 0.5), size * 0.62, white ? FLOWERS[k % 3] : LEAF[k % 3], { face: o, single: true, stuff: SKIN.LEAF });
  }
}

/** A flower: a ring of petals open to `dir`, a gold eye. */
export function flower(K, p, dir, r, color, petals = 5) {
  const f = unit(dir);
  const u = unit(cross(Math.abs(f[1]) > 0.9 ? [1, 0, 0] : UP, f));
  const v = cross(f, u);
  K.next();
  K.of(SKIN.LEAF, f);
  for (let k = 0; k < petals; k++) {
    const at = (a, d, h) => go(go(go(p, u, Math.cos(a) * d), v, Math.sin(a) * d), f, h);
    const a = (k / petals) * TAU;
    const w = (TAU / petals) * 0.42;
    K.face([p, at(a - w, r * 0.72, r * 0.34), at(a, r, r * 0.3), at(a + w, r * 0.72, r * 0.34)], f, shade(color, k % 2 ? 1 : 0.92));
  }
  K.disc(go(p, f, r * 0.12), f, r * 0.24, 0xf0c850, { sides: 5, stuff: SKIN.LEAF });
  K.of();
}
