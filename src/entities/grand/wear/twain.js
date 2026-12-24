import { forge, lit, met, prof, steel, tone, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { O, noise, plate, starlight, step, sunlight, wrapT } from '../orreryKit.js';
import { finger } from '../trinkets.js';

/**
 * What Vaelis Twainblade of the Starfall Orrery wears and leaves (src/data/orreryGear.js): the harness of both halves,
 * his short swords Dusk and Dawn, the great sword Both Halves, and one half of a ring. Everything he has is in two: the
 * sun's on his right (+x), ivory and gold; the moon's on his left, midnight and silver; and up the middle, where they do
 * not quite meet, light. A limb's piece is sculpted twice over, `left` of it being the moon's (see `both`).
 */
const TAU = Math.PI * 2;

/* ------------------------------ the two of him ------------------------------ */

const DAY = {
  sun: true, hide: O.cream, hideHi: O.creamHi, hideLo: O.creamLo, strap: 0xb58a4c, strapLo: 0x7c5a2c, dark: 0x5e4526,
  lo: O.brassDim, metal: O.brassMid, hi: O.brassHi, edge: O.brassWhite, light: sunlight, seam: lit(0xfff0c0),
};
const DARK = {
  sun: false, hide: 0x1e2a5c, hideHi: 0x2c3c7c, hideLo: 0x121a40, strap: 0x141a38, strapLo: 0x0b1026, dark: 0x080c1e,
  lo: O.silverLo, metal: O.silver, hi: O.silverMid, edge: O.silverHi, light: starlight, seam: lit(0xc4e0ff),
};
const half = (x) => (x > 0 ? DAY : DARK);
/** A piece for a limb: the sun's for the right, and `left`, the moon's, made when it is first asked for. */
const both = (sculpt) => () => {
  const r = sculpt(DAY);
  let moon = null;
  Object.defineProperty(r, 'left', { get: () => (moon ||= sculpt(DARK)) });
  return r;
};

/** Leather in broad patches. */
const hide = (P, u, v, k = 1) => tone(noise(u, v, 0, 5.4, 51) > 0.64 ? P.hideHi : P.hide, step(k));

/** Lapped scales `w` by `h` over (u, v). Returns [in from the lip of the one this is on, below the lip of the one over it, across it -1 to 1]. */
const lapped = (u, v, w, h) => {
  const row = Math.floor(v / h);
  const at = (n) => { const o = wrapT(u / w + (n & 1) * 0.5, 1) * 2 - 1; return [v - (n * h - h * 0.62 * (1 - Math.abs(o) ** 1.8)), o]; };
  const [over, a] = at(row + 1);
  if (over >= 0) return [over, 9, a];
  const [own, b] = at(row);
  return [own, -over, b];
};
/** Those, painted: a lip of metal, the shadow under the one above, a keel. */
const scales = (P, u, v, w, h) => {
  const [lip, under, o] = lapped(u, v, w, h);
  if (lip < 0.95) return met(P.hi);
  if (lip < 1.7) return P.hideLo;
  if (under < 0.95) return P.dark;
  return tone(Math.abs(o) < 0.13 ? P.hideHi : P.hide, lip > h * 0.66 ? 1 : 1.06);
};

/** Where the two halves of him do not meet. `x` across, in units; null when it is past the edging. */
const seam = (x) => (Math.abs(x) < 0.72 ? half(x).seam : Math.abs(x) < 1.75 ? met(half(x).hi) : null);

/** Half a sun or half a moon, `r` to its rim, its flat side at u = 0. (u, v) from the middle of the flat; `u` runs out from it. */
const halfSun = (u, v, r) => {
  const d = Math.hypot(u, v), a = Math.atan2(v, u);
  const core = r * 0.6, w = Math.abs(wrapT((a / TAU) * 14, 1) - 0.5) * 2;
  if (d > core) { const e = core + (r - core) * (1 - (1 - w) ** 1.1); return d > e ? null : w > 0.72 ? met(O.brassWhite) : met(wrapT((a / TAU) * 14, 1) > 0.5 ? O.brassHi : O.brassMid); }
  if (d > core * 0.84) return met(O.brassHi);
  if (d > core * 0.72) return met(O.brassLo);
  return d < core * 0.42 ? sunlight(1 - d / core) : met(d < core * 0.52 ? O.brassWhite : O.brassMid);
};
const halfMoon = (u, v, r) => {
  const d = Math.hypot(u, v);
  if (d > r * 0.94) return null;
  const inner = Math.hypot(u + r * 0.3, v);
  if (inner > r * 0.84) return met(d > r * 0.84 ? O.silverHi : inner < r * 0.92 ? O.silverMid : O.silver);
  if (inner > r * 0.75) return DARK.strapLo;
  // A star in the arms of it.
  const [a, b] = [Math.abs(u - r * 0.16), Math.abs(v)];
  return a + b < r * 0.12 || (Math.min(a, b) < r * 0.05 && a + b < r * 0.3) ? starlight(0.9) : 0x1a2450;
};

/** A sleeve: a round-cornered section `a` by `b` about (cx, cy) from z0 to z1. paint(z, angle, d) with d in from the skin. */
const sleeve = (f, z0, z1, a, b, cx, cy, paint, pow = 2.9) => {
  const A = typeof a === 'function' ? a : () => a, B = typeof b === 'function' ? b : () => b;
  f.fill(cx - 15, cy - 15, z0, cx + 15, cy + 15, z1, (x, y, z) => {
    if (z < z0 || z > z1) return null;
    const u = Math.abs(x - cx) / A(z), v = Math.abs(y - cy) / B(z), q = (u ** pow + v ** pow) ** (1 / pow);
    return q > 1 ? null : paint(z, Math.atan2(y - cy, x - cx), (1 - q) * 11);
  });
};
/** Runs paint(a, b, h) in a frame of its own: `c` its middle, `h` out along (sin tip, 0, cos tip), `a` to the front, `b` out and down from there. */
const capped = (f, c, tip, r, h0, h1, paint) => {
  const [s, k] = [Math.sin(tip), Math.cos(tip)];
  const m = r + 1;
  f.fill(c[0] - m, c[1] - m, c[2] - m, c[0] + m, c[1] + m, c[2] + m, (x, y, z) => {
    const dx = x - c[0], dz = z - c[2], h = dx * s + dz * k;
    return h < h0 || h > h1 ? null : paint(c[1] - y, dx * k - dz * s, h);
  });
};

/* ------------------------------ the harness ------------------------------ */

const plates = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-31, 31], [-20, 22], [-9, 50]);
    const W = 12.2, F = 12.6, B = 13.4, top = 25.6;
    const swell = (z) => (z <= 13 ? 1 : Math.sqrt(Math.max(0, 1 - ((z - 13) / (top - 13)) ** 2)));
    // A tight hood, one colour to a side.
    dome(f, -4, 13, top, W, F, B, (p) => {
      const P = half(p.x);
      const s = seam(p.x);
      if (s !== null) return p.d < 0.7 && Math.abs(p.x) < 0.72 ? 0 : s;
      if (p.z < -2.8) return met(P.hi);
      if (p.z < -1.8) return P.hideLo;
      // Two gores to a side, sewn from the brow to the nape.
      const g = Math.abs(p.x) - 7.4 * swell(p.z) - 0.4;
      if (Math.abs(g) < 0.55 && p.z > 5) return P.hideLo;
      return tone(g > 0 ? P.hide : P.hideHi, p.z < 4 ? 0.92 : 1);
    }, { flare: (z) => (z < 3 ? (3 - z) * 0.012 : 0), pow: 2.3, core: DARK.strapLo });
    // The mask: one smooth face in two halves, that smiles on the one side only.
    const wide = prof([-7.6, 0.4], [-6, 2.8], [-2, 6.2], [4, 9], [11, 10.6], [17, 9.8], [21, 6.6], [23.4, 1.6]);
    const lift = (x, z) => {
      const ax = Math.abs(x);
      let h = 2;
      if (z > 4.4 && z < 15) h += Math.max(0, 1 - ax / 1.9) * 2.3 * Math.min(1, (15 - z) / 7) * (z < 6 ? (z - 4.4) / 1.6 : 1); // the nose
      h += 0.8 * Math.max(0, 1 - (Math.abs(z - 13.4 - ax * 0.12) / 1.3) ** 2) * (ax > 1 && ax < 9 ? 1 : 0); // the brow
      h += 0.7 * Math.max(0, 1 - Math.hypot((ax - 5.2) / 3.4, (z - 5.6) / 2.6)); // the cheek
      h += 0.6 * Math.max(0, 1 - Math.hypot(ax / 2.6, (z + 4.4) / 2)); // the chin
      return h;
    };
    f.fill(-12, -19, -8, 12, 0, 24, (x, y, z) => {
      const w = wide(z), ax = Math.abs(x);
      if (z < -7.6 || z > 23.4 || ax > w) return null;
      const k = z < -3 ? 1 : swell(z);
      const near = F * k * (1 - (ax / (W * Math.max(0.3, k))) ** 2.3) ** (1 / 2.3);
      if (!(near > 0)) return null;
      const out = near + lift(x, z), d = out + y;
      if (d < 0 || d > lift(x, z) + 1.2) return null;
      const P = half(x);
      const rim = Math.min(w - ax, z + 7.6, 23.4 - z);
      if (ax < 0.7) return d < 0.6 ? 0 : P.seam;
      if (ax < 1.5) return met(P.hi);
      if (rim < 1.05) return met(P.hi);
      if (rim < 1.8) return P.hideLo;
      if (P.sun) {
        // An open eye, and light in it; the rays of it are drawn on the brow and the cheek.
        const u = (x - 5.3) / 3.3, v = (z - 10.2 - (x - 5.3) * 0.16) / 1.75, e = Math.abs(v) + u * u * 0.9;
        if (e < 0.72) return d < 0.7 ? 0 : sunlight(e < 0.3 ? 1 : 0.6);
        if (e < 1.18) return met(O.brassLo);
        if (Math.abs(x - 5.3) / 1.5 + Math.abs(z - 10.2) / 7.6 < 1) return met(x < 5.3 ? O.brassMid : O.brass);
        const s = z - (0.7 + (Math.max(0, x - 1) / 5.4) ** 2 * 3.4);
        if (x < 6.8 && Math.abs(s) < 0.62 - Math.max(0, x - 5) * 0.12) return d < 0.7 ? 0 : O.brassLo;
        if (x < 6.4 && s < 0 && s > -1.5) return met(O.brassMid);
      } else {
        // A shut one, a crescent, and what has run from it.
        const u = -x - 5.3, v = z - 11.2, r = Math.hypot(u, v), q = Math.hypot(u, v - 2.3);
        if (r < 3.5 && q > 3.2) return d < 0.7 ? 0 : starlight(0.9);
        if (r < 4.2 && q > 2.6) return DARK.dark;
        if (Math.abs(u + 0.2) < 0.4 && z < 7 && z > 0.4) return met(O.silverHi);
        if (Math.hypot(u + 0.2, (z - 0.2) * 0.8) < 1.05) return starlight(0.8);
        const s = z - (0.7 - (Math.max(0, u + 4.3) / 5) ** 2 * 0.8);
        if (u < 0.2 && Math.abs(s) < 0.5) return d < 0.7 ? 0 : DARK.dark;
        if (u < -0.2 && s < 0 && s > -1.3) return met(O.silver);
      }
      return tone(P.hide, z > 15.4 ? 1.05 : z < -2 ? 0.94 : 1);
    });
    // The hood shows what is under it: long ears.
    for (const k of [-1, 1]) f.tube([[k * 11.4, -1.4, 7.4], [k * 15.4, 2, 10.4], [k * 20.6, 7.4, 15]], prof([0, 3.2], [0.4, 3], [1, 0.4]), (t, q, x, y, z, s) => (t > 0.8 ? met(half(k).hi) : q > 0.8 && s * k > 0 ? met(half(k).metal) : hide(half(k), t * 12, 0)), { flat: 0.5 });
    // Over the right brow the rays of a sun.
    const C = [3.4, 12.4];
    f.fill(0, -11, 12, 30, 4, 46, (x, y, z) => {
      const dx = x - C[0], dz = z - C[1], r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
      if (r < 8.6 || r > 32 || a < 0.3 || a > 1.86) return null;
      const lean = -8.4 + (r - 9) * 0.34;
      if (r < 11.6) return Math.abs(y + 8) > 1.7 - Math.max(0, r - 10.6) ? null : met(r > 10.8 ? O.brassWhite : r < 9.4 ? O.brassLo : O.brassHi);
      const n = (a - 0.46) / 0.216, i = Math.round(n);
      if (i < 0 || i > 6) return null;
      const long = i & 1 ? 20.4 : 27 + (i === 2 || i === 4 ? 3 : 0), t = (r - 11) / (long - 11);
      if (t > 1) return null;
      const o = (n - i) * 0.216 * r, w = (i & 1 ? 1.35 : 1.9) * (1 - t ** 1.5) + 0.2;
      if (Math.abs(o) > w || Math.abs(y - lean) > 1.15 - t * 0.55) return null;
      return i & 1 ? met(o > 0 ? O.brassMid : O.brass) : Math.abs(o) < 0.34 ? met(O.brassWhite) : met(o > 0 ? O.brassHi : O.brassMid);
    });
    // Over the left the horn of a moon.
    f.tube([[-6.6, -9, 16.6], [-14.6, -7.4, 22], [-19.6, -4.6, 31], [-17.4, -1.6, 41], [-10.6, 0.6, 47]], prof([0, 3], [0.3, 3.3], [0.66, 2.2], [1, 0.3]), (t, q, x, y, z, s) => {
      if (t < 0.6 && wrapT(t * 15, 1) < 0.2) return met(O.silverLo);
      return met(s > 0.5 ? O.silverHi : s < -0.9 ? O.silver : O.silverMid);
    }, { flat: 0.72 });
    f.tube([[-5.4, -9.6, 15.4], [-9.4, -8.6, 18]], 3.9, (t, q) => met(t > 0.7 ? O.silverHi : t < 0.3 ? O.silverLo : O.silver), { flat: 0.8 });
    f.orb(-8.2, -12, 17.6, 1.7, 1.4, 1.7, (dx, dy, dz) => starlight(1 - Math.hypot(dx, dz)));
    return stand(f);
  }]],

  chest: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-24, 21], [-14, 50]);
    const A = prof([0, 18], [8, 17.6], [15, 15.2], [26, 16.8], [34, 16], [38.6, 12.6]), F = prof([0, 15.4], [8, 15], [15, 12.6], [26, 14.8], [34, 13.2], [38.6, 10.6]), B = prof([0, 13.6], [9, 13.2], [15, 12.8], [27, 14], [38.6, 10.8]);
    trunk(f, 0, 38.6, A, F, B, (p) => {
      const P = half(p.x), s = seam(p.x);
      if (p.z < 8.4) return p.z < 1 || p.z > 7.4 ? met(P.hi) : p.z < 1.8 || p.z > 6.6 ? P.strapLo : wrapT(Math.abs(p.u), 6.2) < 1 ? met(P.edge) : P.strap;
      if (s !== null) return p.d < 0.75 && Math.abs(p.x) < 0.72 ? 0 : s;
      return scales(P, Math.abs(p.u) + 0.4, p.z, 9.4, 7.8);
    }, { core: DARK.strapLo });
    // The harness: from each shoulder in to the middle, and out from there to the hip.
    trunk(f, 8, 37.4, (z) => A(z) + 1.35, (z) => F(z) + 1.35, (z) => B(z) + 1.35, (p) => {
      const ax = Math.abs(p.x);
      if (ax < 1.75) return null;
      const m = 24.4, o = p.z > m ? ax - ((p.z - m) / 13) * 11.4 : ax - ((m - p.z) / 16) * 15;
      return Math.abs(o) > 2.9 ? null : Math.abs(o) > 1.9 ? met(half(p.x).hi) : half(p.x).strap;
    }, { inner: 2.2 });
    // Over the heart a sun and a moon, buckled together, and not quite touching.
    plate(f, 0, -F(24.4) - 1.9, 24.4, 9.6, 1.9, [0, -1, 0], (u, v, q, d) => {
      if (Math.abs(u) < 0.72) return d < 7.8 && q < 0.5 ? half(u).seam : null;
      return q > 1.1 - (d / 9.6) * 0.5 ? null : u > 0 ? halfSun(u - 0.72, v, 8.9) : halfMoon(-u - 0.72, v, 9.4);
    });
    // A collar in two leaves that stand up round the hood.
    f.fill(-20, -20, 33, 20, 20, 50, (x, y, z) => {
      if (z < 33.6) return null;
      const r = Math.hypot(x, y * 1.05), R = 13.6 + (z - 34) * 0.36, back = Math.max(0, Math.min(1, (y + 13) / 24));
      const lip = 39.6 + back * 8.6 + (Math.abs(x) > 11 ? (Math.abs(x) - 11) * 0.5 : 0);
      if (z > lip || r > R + 1 || r < R - 1 || Math.abs(x) < 2.6 + Math.max(0, -y) * 0.24 - 1.4) return null;
      const P = half(x);
      return z > lip - 1.05 || Math.abs(x) < 3.4 + Math.max(0, -y) * 0.24 - 1.4 ? met(P.hi) : z > lip - 1.9 ? P.hideLo : r < R - 0.2 ? half(-x).hide : P.hide;
    });
    // Its skirts, two each side, longer behind.
    trunk(f, -13, 1, (z) => 18 - z * 0.26, (z) => 15.4 - z * 0.26, (z) => 14.4 - z * 0.26, (p) => {
      const ax = Math.abs(p.x), P = half(p.x), t = -p.z / 13;
      if (ax < 0.9 + t * 4.4) return null;
      const foot = -(p.front ? 8 : 11.6) + Math.max(0, 5 - (ax - 0.9 - t * 4.4)) * 0.5;
      if (p.z < foot) return null;
      if (p.z < foot + 1 || ax < 1.9 + t * 4.4) return met(P.hi);
      return scales(P, Math.abs(p.u) + 0.4, p.z + 31.2, 9.4, 7.8);
    }, { inner: 1.7 });
    // The buckle of the belt: a hook of gold and a hook of silver.
    f.block(0, -16, 4.2, 5.4, 1.5, 4, (x, y, z, e) => (Math.abs(x) < 0.72 ? half(x).seam : e < 0.95 ? met(half(x).edge) : Math.abs(z - 4.2) < 0.6 ? met(half(x).lo) : met(half(x).metal)), 1.4);
    return stand(f);
  }], ['back', () => {
    // Two tails of cloth from the nape, one of each.
    const f = piece(GRAIN.body, 18, [6, 26], [-34, 42]);
    for (const k of [-1, 1]) f.fill(k > 0 ? 0 : -17, 8, -32, k > 0 ? 17 : 0, 25, 40, (x, y, z) => {
      const t = (39 - z) / 70, c = k * (5.2 + t * 4.8), w = 3.8 + t * 2, o = x - c;
      if (t < 0 || Math.abs(o) > w) return null;
      const foot = -31 + Math.abs(o + k * 1.6) * 1.5;
      if (z < foot) return null;
      const m = 17.2 + Math.sin(t * 2.6) * 2.4 + t * 1.6 + Math.sin(o * 0.9 + t * 7 + k) * 0.7;
      if (Math.abs(y - m) > 0.75) return null;
      const P = half(k), e = Math.min(w - Math.abs(o), z - foot);
      if (e < 1.05) return met(P.hi);
      if (e < 1.8) return P.hideLo;
      // A row of small suns down the one, and of moons down the other.
      const v = wrapT(z + 4, 13) - 6.5, r = Math.hypot(o, v);
      if (z < 22 && r < 2.4) return P.sun ? met(r < 1.2 ? O.brassWhite : O.brassMid) : Math.hypot(o - 1, v - 0.6) > 1.8 ? met(O.silverHi) : P.hideLo;
      const g = Math.sin(o * 1.1 + t * 7 + k);
      return tone(g > 0.5 ? P.hideHi : g < -0.6 ? P.hideLo : P.hide, step(1.02 - t * 0.08));
    });
    return stand(f);
  }]],

  arms: [['shoulder', both((P) => {
    const f = piece(GRAIN.body, [-18, 30], [-27, 27], [-27, 24]);
    // A long sleeve, close, bound twice.
    sleeve(f, -25.4, 11.4, prof([-25.4, 10.4], [-14, 11], [0, 11.8], [7, 11.6], [11.4, 7]), prof([-25.4, 10.4], [-14, 11], [0, 12.8], [7, 12.6], [11.4, 7]), 2.2, 0, (z, a) => {
      const v = z + a * 0.9;
      const o = Math.min(Math.abs(v + 9.4), Math.abs(v + 15.2));
      return o < 1.7 ? (o > 0.85 ? met(P.hi) : P.strapLo) : hide(P, a * 11, z);
    });
    // The cap of the shoulder, tipped out.
    const c = [2.2, 0, 0.6], tip = 0.52, R = 14.4;
    const cap = (r) => 11.6 * Math.sqrt(Math.max(0, 1 - (r / R) ** 2));
    capped(f, c, tip, 16, 0, 13, (a, b, h) => {
      const r = Math.hypot(a, b);
      if (r > R || h > cap(r)) return null;
      if (h < 1.1) return met(P.hi);
      if (h < 2.1) return P.hideLo;
      return h < cap(r) - 1.8 ? P.strapLo : P.hide;
    });
    if (P.sun) {
      // Rays, long and short, from the top of it out over the edge.
      const over = (r) => (r < 12 ? cap(r) + 1.5 : 7.9 - 1.2 * (r - 12) + 0.078 * (r - 12) ** 2);
      capped(f, c, tip, 27, -4, 15, (a, b, h) => {
        const r = Math.hypot(a, b), g = Math.atan2(a, b), n = (g / TAU) * 14, i = Math.round(n);
        if (r < 4.6 || Math.abs(i) > 5) return null;
        const long = i & 1 ? 17.6 : 25 - Math.abs(i) * 0.5, t = (r - 4) / (long - 4);
        if (t > 1) return null;
        const o = ((n - i) / 14) * TAU * r, w = (i & 1 ? 2.3 : 3) * Math.min(1, 0.6 + t * 1.4) * Math.min(1, (1 - t) * 1.8) + 0.2;
        const e = over(r) + (i & 1 ? -0.9 : 0.4) + Math.max(0, 0.9 - Math.abs(o) * 0.5);
        if (Math.abs(o) > w || h > e || h < e - 2.1) return null;
        return i & 1 ? met(o > 0 ? O.brass : O.brassDim) : Math.abs(o) < 0.5 ? met(O.brassWhite) : met(o > 0 ? O.brassHi : O.brassMid);
      });
      capped(f, c, tip, 8, 10, 16.4, (a, b, h) => { const r = Math.hypot(a, b); return r > 5.6 || h > 12.4 + 3.4 * Math.sqrt(1 - (r / 5.6) ** 2) ? null : r > 4.6 ? met(O.brassWhite) : r > 3.7 ? met(O.brassLo) : sunlight(1 - r / 4.4); });
    } else {
      // Three crescents, one within another, their horns up before and behind.
      for (const [i, [Ro, mid]] of [[20.4, 6.4], [15.6, 5.6], [10.8, 5]].entries()) {
        const Ri = Ro * 0.92, co = 1.6 - i * 0.9, ci = co + Ro - Ri - mid;
        capped(f, c, tip, 25, -5, 20, (a, b, h) => {
          const d = Ro - Math.hypot(a, b - co), q = Math.hypot(a, b - ci) - Ri, e = Math.min(d, q);
          if (e < 0) return null;
          const r = Math.hypot(a, b), up = Math.max(0, Math.abs(a) - 8) ** 2 * 0.07;
          const s = (r < 12 ? cap(r) + 0.9 : 7.3 - 1.05 * (r - 12) + 0.05 * (r - 12) ** 2) + up + i * 1.1 + Math.min(1, e * 0.7);
          if (h > s || h < s - 2.3) return null;
          return d < 1.2 ? met(O.silverHi) : met(d > mid * 0.56 ? O.silver : O.silverMid);
        });
      }
      capped(f, c, tip, 8, 9, 16, (a, b, h) => { const r = Math.hypot(a, b + 2.4); return r > 3.6 || h > 11.8 + 2.4 * Math.sqrt(1 - (r / 3.6) ** 2) ? null : r > 2.8 ? met(O.silverHi) : starlight(1 - r / 3.4); });
    }
    return stand(f);
  })], ['forearm', both((P) => {
    const f = piece(GRAIN.limb, [-15, 26], [-15, 18], [-17, 13]);
    // The glove runs to the elbow, and its cuff stands past it.
    f.lathe(-15.6, 1, prof([-15.6, 9.7], [-9, 9.6], [1, 11]), (z, a, q, x, y) => {
      if (z < -14) return z < -14.9 ? met(P.hi) : P.hideLo;
      // Laced up the inside.
      if (x < -5 && Math.abs(y - 1) < 3.4) return Math.abs(Math.abs(y - 1) - wrapT(z, 4.4) * 0.8) < 0.6 ? met(P.metal) : P.strapLo;
      return hide(P, a * 10, z);
    }, { cx: 0.6, cy: 1 });
    f.fill(-15, -13, -4, 15, 16, 12, (x, y, z) => {
      const u = x - 0.6, v = y - 1, r = Math.hypot(u, v), out = u / (r || 1), top = 3.2 + Math.max(0, out) ** 2 * 7, foot = -3.4 - Math.max(0, out) ** 2 * 2.4;
      const R = 11.8 + Math.max(0, z + 1) * 0.42;
      if (r > R || r < Math.max(10.4, R - 1.7) || z > top || z < foot) return null;
      const e = Math.min(top - z, z - foot);
      return e < 1 ? met(P.hi) : e < 1.8 ? P.strapLo : met(Math.abs(v) < 1 && out > 0 ? P.edge : v < 0 ? P.metal : P.lo);
    });
    // The catcher: a rail down the outside of the arm, and teeth that a blade does not come out of.
    f.tube([[10.8, 1, -15], [12.4, 1, -10], [13, 1, -2], [13.4, 1, 5]], [1.7, 1.9], (t, q, x, y, z, s) => met(s > 0 ? P.edge : P.metal), { flat: 1.2 });
    for (const [i, z] of [-13, -7.6, -2.2].entries()) {
      const n = 5.4 + i * 1.2;
      if (P.sun) f.tube([[12, 1, z], [15 + i * 0.4, 1, z + 1.4], [12.6 + n, 1, z + n * 0.9]], prof([0, 1.9], [0.4, 1.6], [1, 0.25]), (t, q, x, y, zz, s) => met(t > 0.75 ? O.brassWhite : s > 0 ? O.brassHi : O.brassMid), { flat: 0.8 });
      else f.tube([[12, 1, z], [16.4 + i * 0.5, 1, z - 0.4], [17.6 + i * 0.9, 1, z + 3.4], [15.6 + i * 0.8, 1, z + 6.4]], prof([0, 1.8], [0.5, 1.7], [1, 0.25]), (t, q, x, y, zz, s) => met(t > 0.75 ? O.silverHi : s > 0 ? O.silverMid : O.silver), { flat: 0.8 });
    }
    return stand(f);
  })], ['hand', both((P) => {
    const f = piece(GRAIN.limb, 16, [-11, 13], [-17, 3]);
    fingers(f, (t, i) => (t > 0.76 ? met(t > 0.94 ? P.edge : P.hi) : Math.abs(wrapT(t * 4, 1) - 0.5) > 0.42 ? P.hideLo : i & 1 ? P.hide : P.hideHi), 2.3);
    sleeve(f, -11.6, 2.4, 9.8, 10.6, 0.8, 0.6, (z, a) => (z > 1.5 ? P.hideLo : hide(P, a * 9, z)), 3.2);
    plate(f, 11.6, 1.2, -3.4, 5, 1.3, [1, 0, 0], (u, v, q, r) => {
      if (P.sun) { const c = halfSun(Math.abs(u) + 0.01, v, 5); return c; }
      const n = Math.hypot(u, v - 1.5);
      return n < 3.4 ? null : met(r > 4.2 ? O.silverHi : O.silverMid);
    });
    return stand(f);
  })]],

  legs: [['thigh', both((P) => {
    const f = piece(GRAIN.body, [-15, 20], [-20, 17], [-32, 6]);
    // Straps, each lapped over the one below it, wound the way the leg turns.
    f.lathe(-30, 2.4, prof([-30, 10.6], [-14, 11], [2.4, 11.2]), (z, a) => {
      const v = wrapT(z + a * 2.4, 6.6);
      return v < 1 ? met(P.hi) : v < 1.8 ? P.strapLo : v > 5.6 ? P.hideLo : hide(P, a * 11, Math.floor((z + a * 2.4) / 6.6) * 6);
    }, { cx: 1.2, cy: 0.2 });
    // Its half of the sash: a roll at the hip, and an end that hangs before the thigh.
    f.lathe(-1.6, 2.8, (z) => 12.4 + 1.2 * Math.sqrt(Math.max(0, 1 - ((z - 0.6) / 2.2) ** 2)), (z, a) => tone(Math.sin(a * 3 + z * 1.6) > 0.2 ? P.hideHi : P.hide, 1.02), { cx: 1.2, cy: 0.2 });
    f.fill(-6, -20, -29, 18, 2, 1, (x, y, z) => {
      const u = x - 1.2, v = y - 0.2, r = Math.hypot(u, v), a = Math.atan2(v, u) + 1.06, t = -z / 28;
      const R = 13 + t * 1.8 + Math.sin(a * 9 + 1) * 0.55, o = a * R, w = 7.4 - t * 0.8, foot = -28 + Math.abs(o - 1.6) * 1.25;
      if (Math.abs(o) > w || z < foot || r > R + 0.75 || r < R - 0.75) return null;
      const e = Math.min(w - Math.abs(o), z - foot);
      if (e < 1.05) return met(P.hi);
      if (e < 1.8) return P.hideLo;
      const m = Math.hypot(o - 0.6, z + 17.4);
      if (m < 3.6) return P.sun ? met(m < 1.6 ? O.brassWhite : m < 2.5 ? O.brassLo : O.brassMid) : Math.hypot(o - 1.8, z + 16.6) > 2.7 ? met(O.silverHi) : P.hide;
      return tone(Math.sin(a * 9 + 1) > 0.4 ? P.hideHi : P.hide, step(1.02 - t * 0.08));
    });
    f.orb(9.6, -9.4, 0.6, 2.8, 2.8, 2.8, (dx, dy, dz) => met(dz > 0.3 ? P.edge : dz < -0.4 ? P.lo : P.hi));
    return stand(f);
  })], ['knee', both((P) => {
    const f = piece(GRAIN.limb, [-14, 18], [-19, 14], [-25, 14]);
    f.orb(1, 0.5, 0, 10.8, 10.8, 7.4, (dx, dy, dz) => hide(P, dx * 10, dz * 8), 2.4);
    f.lathe(-24, 0, prof([-24, 10], [-16, 9.7], [-6, 10.6], [0, 10.4]), (z, a) => {
      const v = wrapT(z - a * 2.2, 6.6);
      return v < 1 ? met(P.hi) : v < 1.8 ? P.strapLo : hide(P, a * 10, Math.floor((z - a * 2.2) / 6.6) * 6);
    }, { cx: 1, cy: 0.5 });
    // A guard down the shin.
    f.fill(-8, -13.4, -17, 10, 0, -4, (x, y, z) => {
      const u = x - 1, r = Math.hypot(u, y - 0.5), w = 6.8 * Math.min(1, (z + 17) / 7), ridge = Math.max(0, 1 - Math.abs(u) / 2.2) * 1.2;
      if (Math.abs(u) > w || r > 11.6 + ridge || y > 0) return null;
      return w - Math.abs(u) < 1 ? met(P.edge) : Math.abs(u) < 0.5 ? met(P.edge) : met(u > 0 ? P.metal : P.lo);
    });
    // Half a disc on the knee, its straight side inward: with his feet together there is a whole one, and light down it.
    const X = -9.2, R = 13;
    plate(f, X, -13, 0.6, R, 1.9, [0, -1, 0], (u, v, q, r) => {
      if (u < 0) return null;
      const h = 1 - (r / R) ** 2 * 0.9;
      if (q > h) return null;
      if (u < 0.85) return r < R * 0.94 ? P.seam : null;
      if (q < -0.3) return met(P.lo);
      return P.sun ? halfSun(u, v, R) : halfMoon(u, v, R * 1.05);
    });
    return stand(f);
  })]],

  boots: [['foot', both((P) => {
    const f = piece(GRAIN.limb, [-13, 15], [-27, 25], [-9.5, 9]);
    // A long boot that turns up at the toe.
    const lift = (y) => (y < -12 ? ((-12 - y) / 12) ** 2 * 6 : 0);
    const T = prof([-24.6, -1.4], [-21, -2.2], [-15, -1], [-8, 2.2], [-2, 4.4], [11, 4.6]), wide = prof([-24.6, 0.5], [-20.6, 3.4], [-14.6, 7.4], [-8, 9.5], [0, 9.2], [11, 8.4]);
    f.fill(-10, -25, -8.6, 12, 11.4, 5, (x, y, z) => {
      if (y < -24.6 || y > 10.8) return null;
      const u = (x - 1) / wide(y), b = -8.3 + lift(y), t = T(y) + (y < -14 ? lift(y) * 0.5 : 0), v = (z - b) / (t - b);
      if (v < 0 || v > 1 || Math.abs(u) ** 2.6 + v ** 3.4 > 1 || (y > 8 && Math.hypot(u * 0.9, (y - 8) / 3) > 1)) return null;
      if (z < b + 1.5) return z > b + 0.9 ? met(P.lo) : P.strapLo;
      const cap = -10.6 - Math.abs(x - 1) * 0.5;
      if (y < cap) return y > cap - 1 ? met(P.edge) : met(Math.abs(x - 1) < 0.6 ? P.edge : x > 1 ? P.metal : P.hi);
      if (y < cap + 0.9) return P.strapLo;
      const o = Math.abs(y + 2.6 - z * 0.5);
      return o < 2.6 ? (o > 1.6 ? met(P.hi) : P.strapLo) : hide(P, x, y);
    });
    // The cuff, turned down.
    f.fill(-12, -12, 1, 14, 13, 8.6, (x, y, z) => {
      const u = x - 1, v = y - 0.4, r = Math.hypot(u, v), R = 10.8 + (z - 1.6) * 0.3, foot = 2 + Math.abs(Math.sin(Math.atan2(v, u) * 2)) * 1.6;
      if (r > R || r < 8.8 || z > 8 || z < foot) return null;
      return z > 7 || z < foot + 0.95 ? met(P.hi) : z < foot + 1.7 ? P.hideLo : P.hide;
    });
    // The spur: a ray on the one heel and a crescent on the other.
    if (P.sun) f.tube([[1, 9, -3.4], [1, 15, -3.6], [1, 20, -0.6], [1, 23.6, 5]], prof([0, 2.4], [0.4, 2], [1, 0.3]), (t, q, x, y, z) => met(t > 0.7 ? O.brassWhite : z > -2.8 + t * 6 ? O.brassHi : O.brassMid), { flat: 1 });
    else f.tube([[1, 9, -3.4], [1, 15.4, -5], [1, 20.6, -1.8], [1, 20.8, 4], [1, 17, 7.6]], prof([0, 2.3], [0.5, 2.2], [1, 0.3]), (t) => met(t > 0.7 ? O.silverHi : t > 0.4 ? O.silverMid : O.silver), { flat: 1 });
    f.orb(1, 10.4, -3.4, 4, 2.4, 3.4, (dx, dy, dz) => met(dz > 0.4 ? P.edge : dz < -0.4 ? P.lo : P.hi));
    return stand(f);
  })]],
};

/* ------------------------------ the blades ------------------------------ */

/** Dawn, or Dusk: the same blade cast twice, half a sun or half a moon at the guard and half a star cut in the back of each. */
const shortsword = (P) => {
  const f = forge({ K: 2.6, x: [-21, 15], y: 7, z: [-17, 76] });
  const pal = P.sun ? { lo: 0xb8bccc, base: 0xe2e6ee, hi: 0xffffff, edge: 0xffffff } : { lo: 0x10183c, base: 0x26346e, hi: 0x4a62b4, edge: 0xc8dcff };
  const paint = steel(pal, { bevel: (t, side) => (side > 0 ? 2.3 : 0.9), ridge: false, coat: (p) => {
    // An inlay follows the back of it up from the guard.
    if (p.t < 0.68 && Math.abs(p.s + 1) < 0.55) return met(P.hi);
    if (p.t < 0.62 && Math.abs(wrapT(p.a, 7) - 3.5 - (p.s + 1) * 0.6) < 0.5 && p.s > -1 && p.s < 1.2) return met(P.metal);
    return null;
  } });
  f.blade({ path: [[0, 11], [2.8, 27], [2, 44], [-4, 59], [-14, 72]], l: prof([0, 3.2], [0.6, 3.2], [0.8, 2.4], [1, 0]), r: prof([0, 3.2], [0.3, 4], [0.6, 5.2], [0.84, 3.8], [1, 0]), h: prof([0, 1.7], [0.7, 1.4], [1, 0.6]), bevel: (t, side) => (side > 0 ? 3.4 : 1.4) }, paint);
  // The half star in the back of it, that wants the other half.
  f.fill(-7, -2, 18, 2, 2, 34, (x, y, z) => {
    const u = x + 1.6, v = z - 26, d = Math.hypot(u, v), a = Math.atan2(v, u), w = Math.abs(wrapT((a / TAU) * 8 + 0.5, 1) - 0.5) * 2, edge = 1.7 + (Math.round((a / TAU) * 8) & 1 ? 2 : 5) * (1 - w) ** 2.2;
    if (u > 4.6 || d > edge) return null;
    return u < 0 ? 0 : Math.abs(y) > 1.8 ? null : P.light(1 - d / 7);
  });
  // The guard.
  f.fill(-3, -3, -7, 15, 3, 25, (x, y, z) => {
    const u = x + 1.6, v = z - 8.4, r = 14.6;
    if (u < 0) return null;
    const d = Math.hypot(u, v);
    // Room for the knuckles.
    if (v < -3 && u < 5) return null;
    const c = P.sun ? halfSun(u, v, r) : halfMoon(u, v, r * 1.02);
    if (c === null) return null;
    const h = P.sun ? (d < r * 0.6 ? 2.3 : 1.9 - (d / r - 0.6) * 2.6) : Math.hypot(u + r * 0.3, v) > r * 0.84 ? 2.2 : 1.3;
    return Math.abs(y) > h ? null : c;
  });
  f.block(0, 0, 8.8, 4, 2.9, 3, (x, y, z, e) => met(e < 0.8 ? P.edge : P.metal), 1);
  f.lathe(-12, 7, (z) => 2.2 + Math.sin(((z + 12) / 19) * Math.PI) * 0.35, wraps.wind(P.sun ? O.creamHi : 0x26346e, P.strapLo, 2.6, 0.22));
  ring(f, 5.6, 2.3, P.hi, { w: 1 });
  ring(f, -12, 2.2, P.hi, { w: 1 });
  if (P.sun) f.orb(0, 0, -14, 3, 2.6, 2.8, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.5 && Math.abs(dy) > 0.6 ? sunlight(0.9) : met(dz > 0.2 ? O.brassWhite : O.brassHi)));
  else f.tube([[-3.4, 0, -11.6], [-3, 0, -14.6], [0, 0, -16.2], [3, 0, -14.6], [3.4, 0, -11.6]], prof([0, 0.4], [0.5, 1.7], [1, 0.4]), (t, q, x, y, z, s) => met(s > 0 ? O.silverHi : O.silverMid));
  return f.done({ whole: true });
};

const weapons = {
  vaelisdual: () => shortsword(DAY),
  vaelisdusk: () => shortsword(DARK),

  // Both Halves: two half blades side by side and no wider apart than a coin, and what is in between is light.
  vaelisgreatsword() {
    const f = forge({ K: 2.2, x: 23, y: 8, z: [-37, 130] });
    const gap = 0.62;
    for (const P of [DAY, DARK]) {
      const k = P.sun ? 1 : -1;
      const pal = P.sun ? { lo: 0xb8bccc, base: 0xe2e6ee, hi: 0xffffff, edge: 0xffffff } : { lo: 0x10183c, base: 0x26346e, hi: 0x4a62b4, edge: 0xc8dcff };
      const paint = steel(pal, { bevel: 2, ridge: false });
      // Each half comes to its own side of the one point.
      const w = P.sun ? prof([0, 8.6], [0.05, 7], [0.16, 6.4], [0.7, 6.4], [0.86, 5.2], [1, 0]) : prof([0, 6.4], [0.1, 6], [0.2, 6.8], [0.7, 6.4], [0.86, 5.2], [1, 0]);
      f.blade({ path: [[k * gap, 14], [k * gap, 126]], curve: false, l: P.sun ? 0 : w, r: P.sun ? w : 0, h: prof([0, 2.7], [0.75, 2.1], [1, 0.8]), bevel: 2.6 }, (p) => {
        const s = Math.abs(p.s), d = w(p.t) - s;
        if (s < 1.1) return met(P.hi);
        if (s < 1.8 && p.t < 0.93) return met(P.lo);
        // Suns up the one and moons up the other, growing smaller as they go.
        if (p.t < 0.74) {
          const v = wrapT(p.a - 8, 15) - 7.5, r = 2.1 - p.t * 0.7, o = Math.hypot(s - 3.9, v);
          if (p.a > 8 && o < r) return P.sun ? (o < r * 0.5 ? sunlight(0.8) : met(O.brassMid)) : Math.hypot(s - 3.2, v - 0.8) > r * 0.8 ? met(O.silverHi) : null;
        }
        p.d = d;
        return paint(p);
      });
    }
    f.fill(-gap - 0.3, -1.1, 10, gap + 0.3, 1.1, 125, (x, y, z) => (f.has(x, y, z) ? null : (x > 0 ? sunlight : starlight)(z > 118 ? 0.5 : 0.95)));
    // The guard is a sun one way and a moon the other, and a star has them both by the middle.
    f.fill(-23, -4, -8, 23, 4, 28, (x, y, z) => {
      const ax = Math.abs(x) - gap, v = z - 9, r = x > 0 ? 20 : 17.4;
      if (ax < 0) return null;
      const d = Math.hypot(ax, v);
      const c = x > 0 ? halfSun(ax, v, r) : halfMoon(ax, v, r);
      if (c === null || (v < -4 && ax < 4.6)) return null;
      const h = x > 0 ? (d < r * 0.6 ? 3 : 2.5 - (d / r - 0.6) * 3.4) : Math.hypot(ax + r * 0.3, v) > r * 0.84 ? 2.9 : 1.7;
      return Math.abs(y) > h ? null : c;
    });
    f.fill(-7, -4.2, 2, 7, 4.2, 16, (x, y, z) => {
      const v = z - 9, d = Math.hypot(x, v), a = Math.atan2(v, x), n = (a / TAU) * 8, w = Math.abs(wrapT(n + 0.5, 1) - 0.5) * 2, edge = 1.8 + (Math.round(n) & 1 ? 1.6 : 4.8) * (1 - w) ** 2;
      return d > edge || Math.abs(y) > 4 - d * 0.35 ? null : (x > 0 ? sunlight : starlight)(1 - d / 8);
    });
    f.lathe(-27, 5, (z) => 2.2 + Math.sin(((z + 27) / 32) * Math.PI) * 0.35, (z, a, q, x) => { const P = half(x); return Math.abs(x) < 0.5 ? P.seam : wrapT(z + Math.abs(a) * 0.6, 3) < 0.7 ? P.strapLo : P.sun ? O.creamHi : 0x26346e; });
    for (const z of [-27, -11, 4]) f.lathe(z - 1.1, z + 1.1, (q) => 2.4 + 0.8 * Math.sqrt(Math.max(0, 1 - ((q - z) / 1.1) ** 2)), (q, a, s, x) => met(half(x).hi));
    f.fill(-6, -3.2, -36, 6, 3.2, -26, (x, y, z) => {
      const ax = Math.abs(x) - 0.4, v = z + 31, d = Math.hypot(ax, v);
      if (Math.abs(x) < 0.5) return Math.abs(v) < 4 && Math.abs(y) < 1.6 ? half(x).seam : null;
      return d > 4.8 || Math.abs(y) > 3 * Math.sqrt(1 - (d / 5.2) ** 2) ? null : met(d > 3.9 ? half(x).edge : half(x).metal);
    });
    return f.done({ whole: true });
  },
};

/** The Other Half: gold to one side and silver to the other. The band does not close, and neither do they. */
const vaelisring = () => finger((a, r, z) => {
  if (Math.abs(a) < 0.12) return null;
  const P = half(a), e = Math.min(4 - Math.abs(z), 9);
  if (Math.abs(a) < 0.2) return P.seam;
  if (e < 0.9) return met(P.edge);
  if (e < 1.5) return met(P.lo);
  // Rays cut into the one and little moons into the other.
  const n = wrapT(Math.abs(a) * 4.4, 1), v = Math.abs(z) / 2.5;
  if (r > 15.2 && (P.sun ? Math.abs(n - 0.5) < 0.42 * (1 - v) : Math.hypot((n - 0.5) * 3, z) < 1.7 && Math.hypot((n - 0.32) * 3, z) > 1.3)) return P.sun ? met(P.edge) : P.hide;
  return met(n > 0.5 ? P.metal : P.hi);
}, (f) => {
  f.fill(-15, 10, -4, 15, 42, 4, (x, y, z) => {
    const ax = Math.abs(x) - 0.9, v = y - 26, r = 13;
    if (ax < 0) return null;
    const d = Math.hypot(ax, v);
    const c = x > 0 ? halfSun(ax, v, r) : halfMoon(ax, v, r * 0.96);
    if (c === null) return null;
    const h = x > 0 ? (d < r * 0.6 ? 2.4 : 2 - (d / r - 0.6) * 3) : Math.hypot(ax + r * 0.3, v) > r * 0.8 ? 2.3 : 1.3;
    return Math.abs(z) > h ? null : ax < 0.6 ? half(x).seam : c;
  });
  // What holds each to its own end of the band.
  for (const k of [-1, 1]) f.tube([[k * 3.4, 15, 0], [k * 5, 18.4, 0], [k * 7.4, 20, 0]], [2.4, 1.6], (t, q, x, y, z, s) => met(s > 0 ? half(k).edge : half(k).metal));
});

/* ------------------------------ under it all ------------------------------ */

const seamUnder = (P, y) => (y % 6 === 0 ? P.hideLo : P.hide);
const dusky = (x, y) => (y % 6 === 0 ? 0x2a2838 : 0x3a3648);
export const twain = {
  regalia: { twainset: plates },
  under: { twainset: { helm: (x, y) => seamUnder(x >= 10 ? DAY : DARK, y), body: (x, y) => seamUnder(x >= 13 ? DAY : DARK, y), arm: dusky, legs: dusky, boots: dusky } },
  cover: { twainset: { skin: dusky, belt: (x, y, z, b) => (b ? O.brassHi : 0x2a2838) } },
  weapons,
  offhand: { vaelisdual: 'vaelisdusk' },
  rings: { vaelisring },
  trails: {
    vaelisdual: { b: [0, 0, 0.2], t: [-0.2, 0, 1.06], col: O.sun, hot: O.starHi },
    vaelisgreatsword: { b: [0, 0, 0.42], t: [0, 0, 1.86], col: O.sun, hot: O.starHi },
  },
};
