import * as THREE from 'three';
import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN } from './joinery.js';
import { cross, dot, go, len3, lerp3, sub, unit } from './cutKit.js';

/**
 * Forms no tool has squared: melted rock, wind-cut rock, horn, bone and shell. Each is a bent surface over a grid, its
 * light rounded, or a limb drawn along a line; fire and amber lie on them as veins. Drawn with a Joiner (joinery.js),
 * `G` being the Joiner of what glows. Metres, y up; `seed` settles every choice.
 */

const lins = new Map();
const tint = new THREE.Color();
/** A tone as linear light. */
function linear(hex) {
  if (!lins.has(hex)) {
    if (lins.size > 4000) lins.clear();
    tint.setHex(hex);
    lins.set(hex, [tint.r, tint.g, tint.b]);
  }
  return lins.get(hex);
}

export const TAU = Math.PI * 2;
export const UP = [0, 1, 0];
const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);

/** Smooth noise in three directions, 0 to 1. */
export const noise3 = (x, y, z, seed) => (vnoise(x + y * 0.71 + 40, z - y * 0.53 + 40, seed) + vnoise(x - z * 0.4 + 70, y + 30, seed + 9)) / 2;
/** One of a list, by where it stands. */
export const pick = (list, a, b = 0, seed = 1) => list[Math.floor(hash3(a, b, seed, 640) * list.length) % list.length];
/** Round (0, 0) at height y: `a` in radians. */
export const polar = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];

/** Whether a bent four-cornered face, cut from its first corner, would fold one half under: then it is cut from the next. */
const folds = (q) => {
  if (q.length !== 4) return false;
  const [a, b, c] = [1, 2, 3].map((k) => sub(q[k], q[0]));
  return dot(cross(a, b), cross(b, c)) < 0;
};

/**
 * A bent surface of `nu` by `nv` cells. `at(i, j)` gives its corners; `color(i, j, n)` the tone of a cell that faces `n`:
 * a number, [number] for one that glows, or null for a gap. It faces up for i along x and j along z, and out for i a turn
 * from x to z and j up; `side` -1 turns it about. `smooth` rounds its light (0 to 1), `wrap` closes it along i. With
 * `paint(i, j, p)` each corner has its own tone and they run into one another; `color` then only tells gaps and glow.
 */
export function shell(K, nu, nv, at, color, { G = null, stuff = K.stuff ?? SKIN.STONE, smooth = 0.75, wrap = false, side = 1, paint = null } = {}) {
  K.next();
  const cols = wrap ? nu : nu + 1;
  const P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) P.push(at(i, j));
  const id = (i, j) => j * cols + (wrap ? (i + nu) % nu : i);
  const N = smooth ? P.map((p, k) => {
    const i = k % cols;
    const j = Math.floor(k / cols);
    const di = sub(P[id(wrap ? i + 1 : Math.min(nu, i + 1), j)], P[id(wrap ? i - 1 : Math.max(0, i - 1), j)]);
    const dj = sub(P[id(i, Math.min(nv, j + 1))], P[id(i, Math.max(0, j - 1))]);
    const n = cross(dj, di);
    return len3(n) < 1e-7 ? null : unit(go([0, 0, 0], n, side));
  }) : null;
  const [U, V] = [[0], [0]];
  const m = Math.floor(nv / 2);
  for (let i = 1; i <= nu; i++) U.push(U[i - 1] + len3(sub(P[id(i, m)], P[id(i - 1, m)])));
  for (let j = 1; j <= nv; j++) V.push(V[j - 1] + len3(sub(P[id(0, j)], P[id(0, j - 1)])));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
    let ks = q.map(([a, b]) => id(a, b));
    let uv = q.map(([a, b]) => [U[a], V[b]]);
    // Where the grid runs to a point, a cell has three corners.
    const keep = ks.map((k, n) => len3(sub(P[k], P[ks[(n + 1) % 4]])) > 1e-5);
    if (keep.includes(false)) {
      ks = ks.filter((_, n) => keep[n]);
      uv = uv.filter((_, n) => keep[n]);
      if (ks.length < 3) continue;
    }
    let n = [0, 0, 0];
    for (let k = 1; k < ks.length - 1; k++) n = go(n, cross(sub(P[ks[k]], P[ks[0]]), sub(P[ks[k + 1]], P[ks[0]])), 1);
    if (len3(n) < 1e-9) continue;
    if (folds(ks.map((k) => P[k]))) {
      ks.push(ks.shift());
      uv.push(uv.shift());
    }
    n = unit(go([0, 0, 0], n, side));
    const c = color ? color(i, j, n) : 0xffffff;
    if (c == null) continue;
    if (side < 0) {
      ks.reverse();
      uv.reverse();
    }
    const S = Array.isArray(c) ? G : K;
    const o = { uv, end: false, stuff: S === K ? stuff : SKIN.BARE };
    if (N && S === K) o.norms = ks.map((k) => (N[k] && dot(N[k], n) > 0 ? unit(lerp3(n, N[k], smooth)) : n));
    if (!paint) {
      S.cutFace(ks.map((k) => P[k]), n, S === K ? c : c[0], o);
      continue;
    }
    const from = S.c.length;
    S.cutFace(ks.map((k) => P[k]), n, 0xffffff, o);
    ks.forEach((k, m) => {
      const rgb = linear(paint(k % cols, Math.floor(k / cols), P[k]));
      for (let q = 0; q < 3; q++) S.c[from + m * 3 + q] *= rgb[q];
    });
  }
  return P;
}

/** The point at (i, j) of a surface's grid, between its corners too; j stays within 0 to `nv`. */
export const between = (at, nv = Infinity) => {
  const seen = new Map();
  const get = (i, j) => {
    const k = i * 512 + j;
    if (!seen.has(k)) seen.set(k, at(i, j));
    return seen.get(k);
  };
  return (i, h) => {
    const j = Math.max(0, Math.min(nv, h));
    const [a, b] = [Math.floor(i), Math.floor(j)];
    const [u, v] = [i - a, j - b];
    if (!u && !v) return get(a, b);
    return lerp3(lerp3(get(a, b), u ? get(a + 1, b) : get(a, b), u), v ? lerp3(get(a, b + 1), u ? get(a + 1, b + 1) : get(a, b + 1), u) : lerp3(get(a, b), u ? get(a + 1, b) : get(a, b), u), v);
  };
};

/** A ribbon that lies along points on a surface, `ns` the way the surface faces at each: a vein, a runnel, a crack. `w(t)` its half width. */
export function ribbon(S, pts, ns, w, color, { stuff = SKIN.BARE, lift = 0.012, tones = null } = {}) {
  const m = pts.length - 1;
  const rows = pts.map((p, k) => {
    const n = unit(ns[k]);
    const f = sub(pts[Math.min(m, k + 1)], pts[Math.max(0, k - 1)]);
    const s = unit(cross(f, n));
    const h = val(w, k / m, k);
    const o = go(p, n, lift);
    return [go(o, s, h), go(o, s, -h), h, n, o];
  });
  S.next();
  for (let k = 0; k < m; k++) {
    const [a, b] = [rows[k], rows[k + 1]];
    const q = [a[0], a[1], b[1], b[0]].filter((_, i) => (i < 2 ? a[2] > 1e-4 || i === 0 : b[2] > 1e-4 || i === 2));
    // Round a sharp bend its inner side is cut to one corner.
    if (q.length === 4) for (const [i, j] of [[0, 3], [1, 2]]) if (dot(sub(q[j], q[i]), sub(b[4], a[4])) < 0) q[i] = q[j] = lerp3(q[i], q[j], 0.5);
    if (folds(q)) q.push(q.shift());
    const c = val(color, (k + 0.5) / m, k);
    if (folds(q)) for (const h of [[0, 1, 2], [0, 2, 3]]) S.face(h.map((i) => q[i]), a[3], c, { stuff });
    else if (q.length > 2) S.face(q, a[3], c, { stuff, tones });
  }
}

/** A vein over a shell: `path` lists [i, j] on its grid, `spot` is `between(at)`. A dark lip and, in it, the light. */
export function vein(K, G, spot, path, w, color, { side = 1, lip = 0x2a1512, lift = 0.02 } = {}) {
  const e = 0.35;
  const pts = path.map(([i, j]) => spot(i, j));
  const ns = path.map(([i, j]) => {
    const n = cross(sub(spot(i, j + e), spot(i, j - e)), sub(spot(i + e, j), spot(i - e, j)));
    return len3(n) < 1e-9 ? UP : unit(go([0, 0, 0], n, side));
  });
  if (lip != null) ribbon(K, pts, ns, (t, k) => {
    const h = val(w, t, k);
    return h > 1e-4 ? h + Math.min(h * 0.35, 0.035) + 0.01 : h;
  }, lip, { lift: lift * 0.6 });
  if (G) ribbon(G, pts, ns, w, color, { lift });
}

/** A crooked way over a grid from (i, j), going (di, dj) a step. */
export const wander = (seed, i, j, di, dj, n, sway = 0.7) => Array.from({ length: n + 1 }, (_, k) => {
  const s = k ? (hash3(k, seed, 1, 641) - 0.5) * 2 * sway : 0;
  return [i + di * k + (Math.abs(dj) >= Math.abs(di) ? s : 0), j + dj * k + (Math.abs(dj) < Math.abs(di) ? s : 0)];
});

/**
 * A limb along points: a horn, a rib, a tusk, an arch of rock. `r(t, q)` is its half thickness at t (0 to 1) toward q
 * (radians from `up`, a turn round it), or a number; `color(t, q, n, k, j)` the tone of a
 * cell that faces `n`, or `paint(t, q, k, j)` of a corner. Its ends are closed with `capA`, `capB`.
 */
export function limb(K, pts, r, color, { sides = 7, up = UP, capA = null, capB = null, G = null, stuff = K.stuff ?? SKIN.STONE, smooth = 0.75, from = 0, paint = null } = {}) {
  const m = pts.length - 1;
  let u = null;
  const frames = pts.map((p, k) => {
    const f = unit(sub(pts[Math.min(m, k + 1)], pts[Math.max(0, k - 1)]));
    let w = go(u || up, f, -dot(u || up, f));
    if (len3(w) < 0.02) w = cross(f, Math.abs(f[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]);
    u = unit(w);
    return [f, u, cross(f, u)];
  });
  const angle = (j) => (((j % sides) + sides) % sides / sides) * TAU + from;
  const at = (j, k) => {
    const q = angle(j);
    const h = val(r, k / m, q);
    return go(go(pts[k], frames[k][1], Math.cos(q) * h), frames[k][2], Math.sin(q) * h);
  };
  shell(K, sides, m, at, color != null ? (j, k, n) => val(color, (k + 0.5) / m, angle(j) + Math.PI / sides, n, k, j) : null, { G, stuff, smooth, wrap: true, side: -1, paint: paint && ((j, k) => paint(k / m, angle(j), k, j)) });
  const ring = (k) => Array.from({ length: sides }, (_, j) => at(j, k));
  if (capA != null) K.face(ring(0), sub(pts[0], pts[1]), capA, { stuff });
  if (capB != null) K.face(ring(m), sub(pts[m], pts[m - 1]), capB, { stuff });
  return at;
}

/** `n` + 1 points of a line given by t from 0 to 1. */
export const along = (at, n, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, k) => at(from + ((to - from) * k) / n));

/** A closed round body about `c`, `r` its half sizes; `bump(d)` swells it toward the way `d`; `from` cuts off its underside (0 the bottom, 1 the top). */
export function blobby(K, c, r, color, { sides = 9, rows = 5, bump = null, from = 0, stuff = K.stuff ?? SKIN.STONE, smooth = 0.8, G = null, paint = null, spin = 0 } = {}) {
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  const at = (i, j) => {
    const a = (from + ((1 - from) * j) / rows) * Math.PI;
    const q = ((((i % sides) + sides) % sides) / sides) * TAU + spin;
    const s = j === rows || (j === 0 && !from) ? 0 : Math.sin(a);
    const d = [Math.cos(q) * s, -Math.cos(a), Math.sin(q) * s];
    const b = bump ? bump(d) : 1;
    return [c[0] + d[0] * rx * b, c[1] + d[1] * ry * b, c[2] + d[2] * rz * b];
  };
  shell(K, sides, rows, at, color != null ? (i, j, n) => val(color, n, i, j) : null, { G, stuff, smooth, wrap: true, paint });
  return at;
}

/** Broken stones heaped in a ring of radius `r` round the foot of something: `size` about how big, `tones` their shades. */
export function stonesRound(K, r, n, size, tones, seed, { at = [0, 0, 0], squash = 1, stuff = SKIN.STONE, tall = 0.8, spread = 0.18, from = 0, turn = TAU } = {}) {
  for (let k = 0; k < n; k++) {
    const a = from + ((k + (hash3(k, seed, 1, 642) - 0.5) * 0.7) / n) * turn;
    const o = r * (1 - spread / 2 + hash3(k, seed, 2, 642) * spread);
    const s = size * (0.65 + hash3(k, seed, 3, 642) * 0.7);
    const h = s * tall * (0.6 + hash3(k, seed, 4, 642) * 0.7);
    K.chunk([at[0] + Math.cos(a) * o, at[1] + h * 0.3, at[2] + Math.sin(a) * o * squash], [s, h, s * (0.7 + hash3(k, seed, 5, 642) * 0.5)], pick(tones, k, 3, seed), { stuff, seed: seed * 13 + k, n: 7, turn: a, under: 0.42 });
  }
}

/**
 * A tongue of lava that ran and set, lying on y 0: from `p` toward `yaw`, `len` long, `wide` and `high` across, its skin
 * drawn into ropes that bow the way it ran. `tones` [groove, rope]. Returns its grid, `between` corners (sides, rings).
 */
export function pillow(K, p, yaw, len, wide, high, tones, { seed = 1, ropes = Math.max(4, Math.round(len * 6)), sides = 8, stuff = SKIN.STONE, bow = 0.22, back = 0.5 } = {}) {
  const rings = ropes * 2;
  const [ex, ez] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (i, k) => {
    const s = (k / rings) * 2 - 1;
    // Blunt at its toe, longer drawn behind.
    const r = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** (s > 0 ? 2.6 : 2 + back)));
    const q = ((i / sides) * 1.1 - 0.05) * Math.PI;
    const swell = k % 2 ? 1.045 : 0.955;
    const n = 1 + (hash3(i, k >> 1, seed, 650) - 0.5) * 0.07;
    const across = -Math.cos(q) * wide * r * swell * n;
    const up = Math.sin(q) * high * r * swell * n;
    const on = (s * len) / 2 + (Math.sin(q) - 0.6) * bow * len * 0.5 * r;
    return [p[0] + ex * on - ez * across, p[1] + up, p[2] + ez * on + ex * across];
  };
  shell(K, sides, rings, at, null, { stuff, smooth: 0.6, side: -1, paint: (i, k) => shade(mix(tones[0], tones[1], k % 2 ? 0.9 : 0.1), 0.88 + hash3(i, k >> 1, seed, 651) * 0.24) });
  return between(at, rings);
}

/**
 * Rock in beds, hard ones standing proud of soft ones: from y 0 to `h`, `R(q, y)` how far out it reaches toward q. It runs
 * a whole turn, or from `q0` to `q1` for a shoulder that stands out of a wall. `beds` lists [thick, out, tone] from the
 * foot up. Returns its grid for veins: { spot, nu, rows }.
 */
export function bedded(K, seed, { h, R, beds, nu = 14, q0 = 0, q1 = TAU, top = null, stuff = SKIN.STONE, smooth = 0.45, rough = 0.12, lap = 0.06, crown = 0.35, squash = 1, tops = null }) {
  const whole = q1 - q0 > TAU - 0.01;
  // Two rings to a bed: its foot, drawn in under the lip of the one below, and its shoulder.
  const rows = [];
  let y = 0;
  for (let b = 0; y < h - 1e-3; b++) {
    const [thick, out, tone] = beds[b % beds.length];
    const t = Math.min(thick, h - y);
    rows.push({ y: y + (b ? lap * 0.35 : 0), out: out - (b ? lap * 0.5 : 0), b, tone, foot: true }, { y: y + Math.min(t * 0.3, lap * 2.4), out: out + 0.02, b, tone }, { y: y + t - lap * 0.4, out: out - lap * 0.3, b, tone });
    y += t;
  }
  const nv = rows.length - 1;
  const at = (i, j) => {
    const q = q0 + ((whole ? ((i % nu) + nu) % nu : i) / nu) * (q1 - q0);
    const w = rows[Math.min(nv, j)];
    const k = whole ? ((i % nu) + nu) % nu : i;
    // Joints part a bed into blocks, each pushed out or worn back by itself.
    const g = Math.floor((k + hash3(w.b, 1, seed, 643) * 3) / (2 + Math.floor(hash3(w.b, 2, seed, 643) * 2)));
    const out = w.foot && j ? lerp3([rows[j - 1].out, 0, 0], [w.out, 0, 0], 0.4 + hash3(g, w.b, seed, 649) * 1.1)[0] : w.out;
    const jag = (hash3(g, w.b, seed, 643) - 0.5) * rough * 1.7 + (hash3(k, j, seed, 644) - 0.5) * rough * 0.5;
    const r = Math.max(0.05, R(q, w.y) + out + jag);
    const lift = j && j < nv ? (hash3(g, w.b, seed, 645) - 0.5) * lap * 1.6 : 0;
    return [Math.cos(q) * r, w.y + lift, Math.sin(q) * r * squash];
  };
  const spot = between(at, nv);
  shell(K, nu, nv, at, null, {
    stuff, smooth, wrap: whole,
    paint(i, j) {
      const w = rows[j];
      const c = shade(w.tone, 0.92 + hash3(i >> 1, w.b, seed, 646) * 0.14);
      if (w.foot) return shade(c, 0.6);
      return rows[j + 1]?.foot ? (tops != null ? mix(c, tops, 0.6) : shade(c, 1.16)) : c;
    },
  });
  // Its crown: a cap that rises a little to its middle.
  if (top != null) {
    const c = [0, h + crown, 0];
    let m = [0, 0, 0];
    const ring = Array.from({ length: whole ? nu : nu + 1 }, (_, i) => at(i, nv));
    for (const p of ring) m = go(m, p, 1 / ring.length);
    c[0] = m[0];
    c[2] = m[2] * (whole ? 1 : 0.4);
    const mids = ring.map((p, i) => go(lerp3(p, c, 0.45), UP, (hash3(i, 1, seed, 647) - 0.3) * crown * 0.7));
    K.next();
    for (let i = 0; i < (whole ? nu : nu); i++) {
      const j = whole ? (i + 1) % nu : i + 1;
      const tone = shade(top, 0.92 + hash3(i, 2, seed, 648) * 0.16);
      K.face([ring[i], ring[j], mids[j], mids[i]], UP, tone, { stuff });
      K.face([mids[i], mids[j], c], UP, shade(tone, 1.05), { stuff });
    }
  }
  return { spot, nu, nv, rows };
}

/**
 * A shoulder of bedded rock that stands out of a wall, its back to -z, broken stones at its foot. `bed(k, v)` tones its beds
 * (`v` a chance of its own, 0 to 1), `top` its crown, `ledge` what lies on its ledges, `stones` the broken ones; `light(t)`
 * the veins in it, for those that have any.
 */
export function shoulder(K, G, seed, { bed, top, ledge, stones, light = null, lip = 0x2a1512 }) {
  const h = (17.5 + hash3(seed, 1, 2, 3) * 15) * 0.17;
  const beds = Array.from({ length: 9 }, (_, k) => {
    const v = hash3(k, seed, 1, 40);
    return [0.34 + hash3(k, seed, 2, 40) * 0.5, (k % 2 ? 0.1 : -0.1) + (v - 0.5) * 0.22, bed(k, v)];
  });
  const R = (q, y) => {
    const t = y / h;
    const [w, d] = [1.84 * (1 - t ** 2.2 * 0.62), 1.62 * (1 - t * 0.5)];
    const r = ((Math.abs(Math.cos(q)) / w) ** 2.6 + (Math.abs(Math.sin(q)) / d) ** 2.2) ** (-1 / 2.4);
    return r * (0.8 + vnoise(Math.cos(q) * 1.7 + 6, Math.sin(q) * 1.7 + y * 0.5, seed) * 0.34);
  };
  K.of(SKIN.STONE).in([0, -0.08, -0.5], 0, () => {
    const { spot, nu, nv } = bedded(K, seed, { h, R, beds, nu: 15, q0: -0.12, q1: Math.PI + 0.12, top, tops: ledge, rough: 0.3, lap: 0.1, crown: 0.24, smooth: 0.15 });
    if (light) G.in([0, -0.08, -0.5], 0, () => {
      for (let k = 0; k < 4; k++) {
        const path = wander(seed * 7 + k, 2 + k * 3.3 + hash3(k, seed, 3, 40), 0.3 + hash3(k, seed, 4, 40) * nv * 0.4, k % 2 ? 0.35 : -0.25, nv / 14, 6, 0.55).map(([i, j]) => [clamp(i, 0.4, nu - 0.4), j]);
        vein(K, G, spot, path, (t) => 0.05 * Math.sin(Math.PI * clamp(t, 0.06, 0.97)) + 0.006, light, { lift: 0.03, lip });
      }
    });
    stonesRound(K, 1.76, 7, 0.3, stones, seed, { from: 0.15, turn: Math.PI - 0.3, squash: 0.92, spread: 0.12 });
  });
}

export { SKIN, clamp, cross, dot, go, hash3, len3, lerp3, mix, shade, sub, unit, vnoise };
