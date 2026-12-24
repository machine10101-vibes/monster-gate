import { forge, lit, met, tone, lerp, ease, prof, poly, smooth, steel, groove, wraps, ring, chain } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { O, brass, feather, linen, noise, star, step, wrapT } from '../orreryKit.js';
import { necklace } from '../trinkets.js';

/**
 * What Ilvane, the Lantern Maiden of the Starfall Orrery, wears and leaves (src/data/orreryGear.js): the Vestments of the
 * Lantern House, her staff, one half of her lamp shears and the littlest of the lanterns. Cloth that goes from white at
 * the throat to midnight at the hem, the wings of a great moth laid over it, and a light in everything that will hold one.
 */
const TAU = Math.PI * 2;
/** Blue glass with a flame behind it, by heat: 0 at the lead, 1 in the flame. */
const glass = (h) => lit(h > 0.86 ? 0xffffff : h > 0.66 ? 0xc4e4ff : h > 0.42 ? 0x7ab8ff : h > 0.2 ? 0x3f86ee : 0x2458c0);
/** White at the throat (t 0) to midnight at the hem (1), let down in steps with a wavering edge, in folds across `u`. */
const STOPS = [0xf6f2ea, 0xe4e6ee, 0xbfcbe4, 0x91a6d0, 0x667eb4, 0x485d94, 0x334676, 0x243258, 0x18213e];
const robe = (u, t, k = 1, folds = 0.62) => {
  const f = Math.sin(u * folds + Math.sin(t * 4) * 0.5);
  const v = Math.max(0, Math.min(0.999, t + (f > 0 ? 0.02 : -0.02))) * (STOPS.length - 1);
  return tone(STOPS[Math.round(v)], step((f < -0.55 ? 0.82 : 1) * k));
};
const DARK = 0x141b34;
/** An eye of the wing: `d` out from its middle, 1 at the outer ring; null beyond it. */
const eyed = (d) => (d > 1 ? null : d > 0.84 ? DARK : d > 0.62 ? O.creamHi : d > 0.46 ? met(O.brassHi) : d > 0.26 ? DARK : glass(0.8));
/** The wing itself: `d` units in from its margin, `u` across it, `t` 0 at the root to 1 at the margin. */
const wing = (d, u, t, k = 1) => {
  const w = d + Math.sin(u * 0.8) * 0.4;
  if (d < 1) return O.creamHi;
  if (w < 3) return DARK;
  if (w > 5.4 && w < 7.4) return O.cream;
  const vein = wrapT(u, 5.2) < 0.8;
  return tone(vein ? 0x6c84bc : t < 0.34 ? 0x566ca6 : t < 0.66 ? 0x40548a : 0x334676, step(k));
};
/** Down: a lock of it, pale at the tip. */
const lock = (i) => (t, q) => (t > 0.66 ? 0xfdfaf2 : q > 0.8 && t < 0.5 ? 0xc9bda2 : i & 1 ? 0xf1e9d6 : 0xe2d8c0);
const fluff = (x, y, z) => (wrapT(x * 0.4 + z * 0.24, 1) < 0.3 ? 0xd6cbb0 : 0xf0e8d6);
/** Eight sides about (a, b): how far out a point lies as the flats see it. */
const eight = (a, b) => Math.max(Math.abs(a), Math.abs(b), (Math.abs(a) + Math.abs(b)) * 0.7071);
/** A moth with its wings folded, in a pane: across -1 to 1, v 0 at its head to 1 at its tail. */
const asleep = (a, v) => {
  const s = Math.abs(a);
  if (v < 0.2) return Math.abs(s - (0.2 - v) * 1.7) < 0.09 ? 0.7 : 0;
  const half = v < 0.34 ? 0.16 : 0.16 + 0.56 * Math.sin(Math.min(1, (v - 0.34) / 0.6) * 1.9) ** 0.8;
  return v < 0.96 && s < half ? (s < 0.08 ? 0.7 : s > half - 0.1 ? 0.75 : 1) : 0;
};

/**
 * Her lantern: eight panes of blue glass under a cap like a little temple, and a moth folded up inside. It hangs from
 * (x, y, z) along -z (or -y, `down` 1), `r` across the flats and `h` the height of the glass.
 */
export function hangLamp(f, x, y, z, r, { h = r * 1.7, down = 2, moth = r > 4, rim = r * 1.34 } = {}) {
  const cap = r * 1.5, foot = r * 0.95, all = cap + h + foot;
  const p = (a, b, d) => (down === 2 ? [x + a, y + b, z - d] : [x + a, y - d, z + b]);
  const lo = p(-rim, -rim, all), hi = p(rim, rim, 0);
  f.fill(...lo.map((v, i) => Math.min(v, hi[i])), ...lo.map((v, i) => Math.max(v, hi[i])), (px, py, pz) => {
    const a = px - x, b = down === 2 ? py - y : pz - z, d = down === 2 ? z - pz : y - py;
    const e = eight(a, b), ang = Math.atan2(b, a), w = Math.abs(wrapT((ang / TAU) * 8, 1) - 0.5), rib = w < 0.13;
    if (d < cap) {
      const t = d / cap;
      // A bead, a small roof, a drum with lights in it, and the great roof with its eaves turned out.
      const out = t < 0.14 ? r * 0.2 : t < 0.42 ? r * (0.16 + ((t - 0.14) / 0.28) ** 1.5 * 0.62) : t < 0.56 ? r * 0.44 : t < 0.94 ? r * 0.5 + (rim - r * 0.5) * ((t - 0.56) / 0.38) ** 1.35 : rim;
      if ((t < 0.14 ? Math.hypot(a, b) : e) > out) return null;
      if (t > 0.42 && t < 0.56) return rib ? met(O.brass) : glass(0.75);
      return met(t > 0.94 ? O.brassHi : rib ? O.brassHi : t > 0.88 || (t > 0.36 && t < 0.42) ? O.brassMid : w > 0.42 ? O.brassDim : O.brass);
    }
    if (d < cap + h) {
      const v = (d - cap) / h;
      const lead = v < 0.09 || v > 0.92;
      if (e > (lead ? r * 1.06 : rib ? r * 1.02 : r * 0.94)) return null;
      if (lead) return met(v < 0.045 || v > 0.96 ? O.brassHi : O.brassMid);
      if (rib && e > r * 0.86) return met(w < 0.06 ? O.brassHi : O.brass);
      const q = Math.floor(((ang / TAU) * 8 + 8.5) % 8);
      const c = (q / 8) * TAU, s = (-a * Math.sin(c) + b * Math.cos(c)) / (r * 0.38);
      const m = moth && !(q & 1) ? asleep(s, (v - 0.09) / 0.83) : 0;
      if (m) return glass(m);
      return glass(moth && !(q & 1) ? 0.36 - Math.abs(v - 0.55) * 0.5 : 1.04 - Math.hypot(s * 0.5, (v - 0.58) * 1.7));
    }
    const t = (d - cap - h) / foot;
    const out = t < 0.18 ? r * 1.06 : t < 0.55 ? r * (0.82 - (t - 0.18) * 1.4) : t < 0.86 ? r * 0.26 : r * 0.14;
    if ((t > 0.55 ? Math.hypot(a, b) : e) > out) return null;
    return met(t < 0.18 || t > 0.55 ? O.brassHi : rib ? O.brassMid : O.brass);
  });
  // The ring it hangs by.
  const c = p(0, 0, -r * 0.12), pts = [];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, s = Math.sin(a) * r * 0.3, t = Math.cos(a) * r * 0.3; pts.push(down === 2 ? [c[0] + s, c[1], c[2] + t] : [c[0] + s, c[1] + t, c[2]]); }
  f.tube(pts, Math.max(0.42, r * 0.1), met(O.brassHi), { curve: false });
}

/** A moth's feathered antenna along `pts`, its barbs `w` long at the widest, spread square to `face`. */
function antenna(f, pts, w, face, n = 13) {
  const P = smooth(pts, 10), at = (t) => { const q = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)); return P[i].map((v, k) => lerp(v, P[i + 1][k], q - i)); };
  f.tube(pts, (t) => lerp(0.95, 0.42, t), (t) => (t < 0.08 ? met(O.brassHi) : wrapT(t * 12, 1) < 0.3 ? O.creamLo : O.cream));
  for (let i = 1; i <= n; i++) {
    const t = 0.06 + (i / n) * 0.92, a = at(t), b = at(Math.min(1, t + 0.02)), c = at(Math.max(0, t - 0.02));
    const d = b.map((v, k) => v - c[k]), l = Math.hypot(...d) || 1, e = d.map((v) => v / l);
    const on = face.reduce((s, v, k) => s + v * e[k], 0), s = face.map((v, k) => v - e[k] * on), m = Math.hypot(...s) || 1;
    const long = w * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)) ** 0.8;
    for (const k of [-1, 1]) {
      const tip = a.map((v, j) => v + (s[j] / m) * k * long + e[j] * long * 0.62);
      f.tube([a, a.map((v, j) => v + (s[j] / m) * k * long * 0.6 + e[j] * long * 0.18), tip], [0.62, 0.4], (q) => (q > 0.72 ? 0xaebfe8 : i & 1 ? O.creamHi : O.cream));
    }
  }
}

const cloth = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 30, [-32, 34], [-12, 48]);
    // A deep hood, edged in white, its point soft and fallen behind.
    const open = (ax, z) => Math.hypot(ax / 9.8, (z - 9.6) / (z < 9.6 ? 15.6 : 8.6));
    dome(f, -9, 14, 30.4, 14.2, 16.4, 15.8, (p) => {
      const o = open(Math.abs(p.x), p.z);
      if (p.front && o < 1) return null;
      if (p.front && o < 1.2) return O.creamHi;
      if (p.front && o < 1.28) return DARK;
      return robe(p.u, 0.88 - ease(0, 1, p.h) * 0.16, 1, 0.5);
    }, { core: DARK, crown: 1.8, flare: (z) => (z < 8 ? (8 - z) * 0.016 : 0) });
    f.fill(-10, -19, -9, 10, -2, 19, (x, y, z) => (open(Math.abs(x), z) < 0.99 ? 0 : null));
    f.tube([[0, 7, 25.4], [0, 15, 24], [0, 20, 17], [0, 20.4, 7], [0, 18.6, 0]], [7.4, 1.2], (t, q, x) => robe(x, 0.74 + t * 0.16, 1, 0.8));
    f.orb(0, 18.4, -2, 1.7, 1.7, 2.2, (dx, dy, dz) => (dz > 0.4 ? met(O.brassHi) : glass(0.9 - Math.hypot(dx, dy) * 0.4)));
    // The circlet: a band of brass set with blue glass, rising to a peak that holds the hook.
    trunk(f, 18, 21.6, 14.5, 16.8, 16, (p) => (Math.abs(p.z - 19.8) > 1.1 ? met(O.brassHi) : wrapT(p.u + 2.6, 5.2) < 1.6 ? glass(0.6) : brass(p.u, 0, p.z)), { pow: 2.1, core: O.brassLo });
    f.fill(-9, -19, 20, 9, -8, 33, (x, y, z) => {
      const ax = Math.abs(x), top = 32.4 - ax * 1.36 - Math.sin(Math.min(1, ax / 4) * Math.PI) * 1.3, c = -16.6 + (ax / 9) ** 2 * 3.4 + (z - 20) * 0.1;
      if (z > top || Math.abs(y - c) > 1) return null;
      return top - z < 1.1 ? met(O.brassHi) : Math.hypot(x, z - 24.4) < 2 ? glass(0.95 - Math.hypot(x, z - 24.4) * 0.2) : Math.hypot(x, z - 24.4) < 2.8 ? met(O.brassWhite) : brass(x, 0, z);
    });
    f.tube([[0, -15.4, 29], [0, -16, 36], [0, -20, 40.4], [0, -25, 39], [0, -25.6, 35.4]], (t) => lerp(1.25, 0.75, t), (t, q, x, y, z, side) => met(side > 0 ? O.brassHi : O.brassMid));
    hangLamp(f, 0, -25.4, 35.4, 4, { h: 6.4 });
    // The antennae, from the temples.
    for (const k of [-1, 1]) {
      f.orb(k * 11.6, -11.4, 20.6, 2.6, 2.6, 2.8, (dx, dy, dz) => met(dz > 0.1 ? O.brassHi : O.brassMid));
      antenna(f, [[k * 11.6, -11.6, 21], [k * 14, -10, 30], [k * 18.4, -1, 38.6], [k * 22, 13, 42], [k * 23.4, 26, 38]], 5.6, [k * 0.78, 0.1, 0.62]);
    }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(1, 29, [-29, 25], [-36, 42]);
    // White to the breast, dusk at the girdle, midnight at the hem.
    const t = (z) => (z > 14 ? (38 - z) * 0.008 : 0.19 + (14 - z) * 0.0172);
    trunk(f, 0, 38, prof([0, 16.6], [8, 15.8], [24, 17], [34, 17], [38, 13]), prof([0, 15], [8, 14.4], [16, 14.8], [25, 16.8], [33, 15], [38, 11.8]), prof([0, 15], [8, 13.9], [26, 14.8], [38, 11.4]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      // White linen at the breast, between two edges sewn in brass.
      const lap = ax - (z - 13) * 0.42;
      if (p.front && z > 9 && Math.abs(lap) < 0.8) return met(O.brassHi);
      if (p.front && z > 9 && lap < 0) return linen(p.u, 0.1, 1.04, 0.9);
      return robe(p.u, t(z));
    }, { core: 0x91a6d0 });
    // The skirts of it, cut open before, and the hem scalloped like a wing's.
    trunk(f, -36, 1, (z) => 16.6 - z * 0.3, (z) => 15 - z * 0.25, (z) => 15 - z * 0.3, (p) => {
      const back = p.front ? 0 : 1 - Math.abs(p.x) / p.a;
      const foot = -28.6 - back * 5 - Math.abs(Math.sin(p.ang * 5)) * 2.2, e = p.z - foot;
      const slit = p.front ? Math.abs(p.x) - 3.4 + p.z * 0.38 : 9;
      if (e < 0 || slit < 0) return null;
      if (slit < 1) return met(O.brassHi);
      if (e < 1.1) return O.creamHi;
      if (e < 3) return DARK;
      if (e > 4.6 && e < 6.4) return O.cream;
      if (p.d > 1.1) return 0x91a6d0;
      return robe(p.ang * 15, t(p.z));
    }, { inner: 1.7, pow: 2.3 });
    // The mantle: the fore wings, brought over the shoulders and down to a point on each breast.
    trunk(f, 14, 41, (z) => lerp(21, 12, ease(18, 41, z) ** 1.5), (z) => lerp(18.4, 11.4, ease(18, 41, z) ** 1.5), (z) => lerp(17.4, 10.8, ease(18, 41, z) ** 1.5), (p) => {
      const ax = Math.abs(p.x);
      const foot = p.front ? 19 + Math.abs(ax - 12.6) * 0.9 : 21 - Math.abs(Math.sin(p.ang * 5)) * 1.4;
      const inside = p.front ? ax - 6.4 : 9;
      const d = Math.min(p.z - foot, inside);
      return d < 0 ? null : wing(d, p.u, ease(38, 18, p.z), 1.04);
    }, { inner: 1.9, pow: 2.3 });
    return stand(f);
  }], ['chest', () => {
    const f = piece(1.3, 26, [-28, 23], [10, 50]);
    // The collar of pale down, open at the throat, and two locks of it falling to the lamp.
    const round = (i, n, r) => { const g = -Math.PI / 2 + 0.4 + (i / (n - 1)) * (TAU - 0.8), b = Math.sin(g); return [Math.cos(g) * 17 * r, b * 15.4 * r, 36.6 + b * 3.4]; };
    f.tube(Array.from({ length: 15 }, (_, i) => round(i, 15, 1)), (t) => 3.4 + Math.sin(t * Math.PI) * 1.2, 0xe2d8c0);
    for (const [n, r, up, out, s, odd] of [[15, 1.06, -4, 1.36, 3.3, 0], [14, 1, 4.4, 1.26, 3, 1]]) for (let i = 0; i < n; i++) {
      const p = round(i, n, r), e = round(i, n, r * out);
      f.tube([p, [e[0] * 0.92, e[1] * 0.92, p[2] + up * 0.5 + 0.8], [e[0], e[1], p[2] + up * 1.5]], (t) => lerp(s, 0.5, t ** 1.5), lock(i + odd));
    }
    for (const k of [-1, 1]) for (const [x, z, l] of [[9.4, 33, 9], [6.6, 29.6, 8]]) f.tube([[k * x, -15.6, z], [k * (x - 1), -19, z - l * 0.4], [k * (x - 2.6), -18.6, z - l]], [3.2, 0.5], lock(z > 30 ? 0 : 1));
    // At the breastbone, a lamp in a burst of brass.
    star(f, 0, -17.4, 24.4, 8.6, { points: 8, metal: true, thick: 1.4, waist: 0.4, cols: [O.brass, O.brassMid, O.brassHi] });
    f.tube([[0, -16.4, 30.6], [0, -20, 32.4], [0, -21.8, 31.2]], 0.8, met(O.brassHi));
    hangLamp(f, 0, -21.8, 31.4, 3.2, { h: 6 });
    return stand(f);
  }], ['back', () => {
    const f = piece(1.1, 27, [8, 30], [-46, 42]);
    // The hind wings, folded down the back: an eye on each, and a long tail, as the pale ones have.
    const edge = poly([[-1, 38], [7, 39.4], [13.6, 35], [18.8, 25], [21.6, 12], [22.2, -1], [19.8, -11], [15.8, -18], [14.6, -28], [15.4, -37], [13.4, -43], [10.4, -42], [9.4, -35], [9.8, -26], [8.4, -17], [4.4, -10], [1.4, 0], [-1, 6]]);
    f.fill(-24, 9, -45, 24, 28, 41, (x, y, z) => {
      const ax = Math.abs(x), d = -edge(ax, z);
      if (d <= 0) return null;
      const s = 17.2 + Math.max(0, 8 - z) * 0.11 - (ax / 22) ** 2 * 3.6 + (ax < 1.2 ? 0.8 : 0) + Math.sin(ax * 0.55) * 0.35;
      if (Math.abs(y - s) > 1) return null;
      const own = eyed(Math.hypot(ax - 12.4, (z - 5) * 0.92) / 6.2);
      if (own !== null) return own;
      return wing(d, Math.atan2(ax - 1, 42 - z) * 26, ease(36, -16, z), z < -14 ? 0.9 : 1.05);
    });
    f.orb(0, 17.6, 29.4, 3.4, 2.6, 7, (dx, dy, dz, x, y, z) => (wrapT(z, 3.2) < 1 ? 0xb8ab8e : 0xf1e9d6));
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(1, [-17, 21], [-18, 20], [-20, 15]);
    // A full sleeve gathered in brass, and over it the root of the wing.
    f.lathe(-19, 8, prof([-19, 9.8], [-17, 11.6], [-10, 12.4], [8, 11.4]), (z, a, q, x) => (x < -9 || (q < 0.8 && z < -3) ? null : z < -17.6 ? met(O.brassHi) : robe(a * 11, 0.78, 1, 0.9)), { cx: 1, cy: 1 });
    f.lathe(-16, 13, prof([-16, 15.8], [-4, 15], [5, 13], [10, 8.6], [13, 2.6]), (z, a, q, x) => {
      const foot = -14.6 + Math.abs(a) ** 1.3 * 3.4, d = z - foot;
      if (d < 0 || x < -9 || (q < 0.86 && z < 6)) return null;
      const own = eyed(Math.hypot(a * 14, z + 2.6) / 4.6);
      return own ?? wing(d, a * 12, ease(12, -14, z), 1.04);
    }, { cx: 1, cy: 1 });
    return stand(f);
  }], ['shoulder', () => {
    const f = piece(1.45, [-5, 13], [-8, 10], [8, 34]);
    // The lamp that sits on it.
    f.lathe(8.6, 13, prof([8.6, 6.6], [11, 5.4], [12, 4.2], [13, 4.2]), (z) => met(z > 12 || z < 9.8 ? O.brassHi : O.brass), { cx: 4, cy: 1 });
    hangLamp(f, 4, 1, 32, 4.6, { h: 8.4, moth: false, rim: 6.2 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(1.1, [-20, 24], [-18, 26], [-32, 8]);
    // Brass wire, wound close from the wrist to the elbow.
    f.lathe(-15, 0, prof([-15, 9], [-13, 8.7], [0, 9.2]), (z, a, q) => (q < 0.72 ? null : z < -13.8 || z > -1.2 ? met(O.brassHi) : met(wrapT(z + a * 0.3, 2) < 0.7 ? O.brassLo : wrapT(z + a * 0.3, 2) > 1.4 ? O.brassHi : O.brassMid)), { cy: 1 });
    // The sleeve: cut like a wing, long behind, where it hangs when she lifts her arm.
    f.fill(-19, -17, -31, 23, 25, 5, (x, y, z) => {
      const dx = x - 0.6, dy = y - 1, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
      const lean = Math.max(0, Math.cos(a - 1.2));
      const R = 9.6 + (4 - z) * (0.13 + 0.42 * lean ** 1.4), foot = -11.4 - 13 * lean ** 2 - Math.abs(Math.sin(a * 4)) * 1.4;
      const d = z - foot;
      if (d < 0 || r > R || r < R - 2.6) return null;
      if (r < R - 1.3) return d < 1 ? O.creamHi : 0xc8d2e6;
      const own = eyed(Math.hypot(wrapT(a - 0.95 + Math.PI, TAU) - Math.PI, (z + 9.6) / 14.5) * 14.5 / 5.6);
      if (own !== null) return own;
      return z > 3 ? met(O.brassHi) : wing(d, a * 13, ease(3, foot, z), 1.05);
    });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // White gloves, a thimble of brass on every finger, for wicks.
    fingers(f, (t, i, e) => (t > 0.84 ? met(O.brassHi) : Math.abs(t - 0.36) < 0.04 ? O.creamLo : e > 0.8 ? O.creamLo : O.creamHi), 2.15);
    f.lathe(-7.4, 0.6, prof([-7.4, 7.2], [-4, 8.2], [0.6, 8.2]), (z, a, q, x) => (x < 1.4 ? null : z > -0.6 ? met(O.brassHi) : linen(a * 8, 0.1, 1.04, 1.2)), { cy: 1 });
    star(f, 8.8, 1, -4, 3.4, { to: [1, 0, 0], metal: true, thick: 0.9, cols: [O.brass, O.brassMid, O.brassHi] });
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(1.4, 24, [-25, 21], [-27, 7]);
    // A girdle of brass chain, low on the hips, and a lamp hung from it at either side.
    const at = (a, dip = 0) => [Math.sin(a) * 18.6, -Math.cos(a) * 17.2 - (Math.cos(a) > 0 ? 0.6 : 0), 0.6 - dip];
    const loop = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU; loop.push(at(a, 2 + Math.max(0, Math.cos(a)) * 3 + Math.cos(a * 4) * 0.6)); }
    chain(f, loop, O.brassHi, 1.5);
    for (const k of [-1, 1]) {
      chain(f, [at(k * 0.1, 5), [k * 7, -19.6, -8.4], at(k * 0.78, 4)], O.brassMid, 1.1);
      const [x, y] = at(k * 0.8);
      f.orb(x, y, -3, 2.4, 2.4, 2.4, (dx, dy, dz) => met(dz > 0 ? O.brassHi : O.brassMid));
      hangLamp(f, x * 1.06, y * 1.08, -4.6, 3.8, { h: 7.4, rim: 5 });
    }
    star(f, 0, -18.8, -4.6, 5, { points: 8, metal: true, thick: 1.2, waist: 0.42, cols: [O.brass, O.brassMid, O.brassHi] });
    f.orb(0, -19.6, -4.6, 1.7, 1.3, 1.7, (dx, dy, dz) => glass(1 - Math.hypot(dx, dz) * 0.6));
    return stand(f);
  }], ['thigh', () => {
    const f = piece(1, [-15, 18], [-17, 17], [-32, 4]);
    f.lathe(-31, 2, prof([-31, 12.8], [-12, 10.8], [2, 10]), (z, a, q) => (q < 0.8 ? null : panel(a, z, -31, 0.74 + (2 - z) / 200)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(1, [-17, 20], [-19, 18], [-25, 6]);
    // White beneath to the ankle, and the long panels over it.
    f.lathe(-22.6, 3, prof([-22.6, 14], [-8, 12.6], [3, 11.6]), (z, a, q) => (q < 0.8 ? null : z < -21.8 ? met(O.brassMid) : linen(a * 12, 0.3, 1, 0.75)), { cx: 1, cy: 0.6 });
    f.lathe(-19, 4, prof([-19, 15.6], [4, 12.8]), (z, a, q) => (q < 0.89 ? null : panel(a, z, -18.6, 0.9 + (4 - z) / 240, true)), { cx: 1, cy: 0.6 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 17], [-23, 17], [-9, 17]);
    // A soft slipper, a brass toe turned up, a feather of down at the ankle.
    f.fill(-9, -20, -8.2, 11, 10, 3, (x, y, z) => {
      const u = x - 1, h = y < -4 ? 1.4 + (y + 4) * 0.46 : 1.8;
      const q = (Math.abs(u) / 8.5) ** 3 + (y < -9 ? ((y + 9) / 9.6) ** 2 : y > 5 ? ((y - 5) / 4.4) ** 2 : 0);
      if (q > 1 || z > h) return null;
      if (z < -7.2) return O.creamLo;
      if (y < -12.4) return met(y > -13.4 ? O.brassHi : z > h - 1 ? O.brassHi : O.brassMid);
      return z > h - 1 ? O.creamHi : robe(x * 1.2, 0.62, z > -4 ? 1.06 : 0.94, 0.7);
    });
    f.tube([[1, -17, -5], [1, -20.4, -4], [1, -20.6, -0.6]], [2.4, 0.8], (t) => met(t > 0.6 ? O.brassHi : O.brassMid));
    f.lathe(1, 5, prof([1, 10], [3, 10.8], [5, 10]), (z, a) => fluff(0, 0, 0, a * 11, 0, z), { cx: 1, cy: 0.6 });
    feather(f, [[10.4, 2, 1], [13.2, 4.4, 7], [13, 9, 14]], 2.9, { flat: 0, thin: 0.6, cols: [0xcfc3a6, 0xf6f0e0, 0xffffff], notch: 0.3 });
    feather(f, [[10.4, 4, 0], [12.6, 8, 4], [12.4, 12.6, 8]], 2.3, { flat: 0, thin: 0.6, cols: [0xcfc3a6, 0xe6dcc6, 0xffffff], notch: 0.3 });
    return stand(f);
  }]],
};
/** One of the three long panels to a leg, the first of them before: midnight, edged in cream, sewn with small brass stars. */
function panel(a, z, foot, t, cut = false) {
  const n = a * 0.4775 + 1.25, w = (wrapT(n, 1) - 0.5) * 27, ax = Math.abs(w), half = 9.2, up = foot + (cut ? ax * 0.5 - 2 : 0);
  if (z < Math.max(foot, up)) return null;
  if (ax > half) return cut ? null : linen(a * 12, 0.4, 1, 0.75);
  const e = Math.min(half - ax, cut ? (z - up) * 0.9 : 9);
  if (e < 1) return O.creamHi;
  if (e < 2.2) return DARK;
  const row = Math.floor(z / 8.4), s = wrapT(z, 8.4) - 4.2, o = Math.abs(w + (row & 1 ? 2.8 : -2.8));
  if (o + Math.abs(s) < 2.7 && Math.min(o, Math.abs(s)) < 0.8) return met(O.brassHi);
  return robe(w, t, 1, 0.6);
}

/* ------------------------------ what she carries ------------------------------ */

const ash = (z, a) => { const g = Math.sin(a * 2 + z * 0.05); return g > 0.72 ? 0xdadfe8 : g < -0.72 ? 0x7f8798 : 0xaeb5c4; };
/** Wire wound round a line of points on a haft: [z0, z1, turns, radius]. */
const wound = (f, z0, z1, n, r, w = 0.62) => {
  const pts = [], m = Math.round(n * 12);
  for (let i = 0; i <= m; i++) { const a = (i / 12) * TAU; pts.push([Math.cos(a) * r, Math.sin(a) * r, lerp(z0, z1, i / m)]); }
  f.tube(pts, w, (t, q, x, y, z, side) => met(side > 0 ? O.brassHi : O.brassMid), { curve: false });
};
const weapons = {
  // Ilvane's Lantern: a crook of silvered ash, wound in wire, and the lantern hung in the curl of it.
  ilvanestaff() {
    const f = forge({ K: 2, x: [-25, 26], y: 13, z: [-37, 140] });
    f.lathe(-31, 82, prof([-31, 1.7], [0, 2], [60, 2.1], [82, 2.6]), (z, a, q) => (z > -9 && z < 26 ? wraps.wind(0x40548a, DARK, 3, 0.2)(z, a) : ash(z, a)));
    // The crook: back, up, over, and round on itself.
    const C = [[0, 80], [-3.6, 88], [-12.6, 96], [-18.4, 108], [-16.4, 121.4], [-6, 130.6], [6.6, 131], [16.6, 123.6], [20, 112], [16.8, 101.6], [10.6, 98.4]];
    f.tube(C.map(([x, z]) => [x, 0, z]), prof([0, 2.7], [0.3, 3.3], [0.7, 2.6], [1, 1.1]), (t, q, x, y, z, side) => (side > 0 ? 0xdadfe8 : wrapT(t * 11, 1) < 0.5 ? 0x9aa2b2 : 0xaeb5c4));
    f.orb(10, 0, 98.6, 2, 2, 2, (dx, dy, dz) => met(dz > 0.1 ? O.brassHi : O.brassMid));
    // Collars, and the wire that is wound up the whole of it.
    for (const z of [-9.4, 26.4, 58, 80]) ring(f, z, 2.3, O.brassHi, { w: 1.3 });
    wound(f, 29, 56, 2.5, 2.4); wound(f, 60, 78, 3, 2.7);
    wound(f, -29, -11, 2, 2.1);
    const P = smooth(C.map(([x, z]) => [x, 0, z]), 10);
    for (const [k0, k1] of [[0.18, 0.4], [0.66, 0.86]]) {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const q = lerp(k0, k1, i / 60) * (P.length - 1), j = Math.min(P.length - 2, Math.floor(q)), e = [P[j + 1][0] - P[j][0], P[j + 1][2] - P[j][2]], l = Math.hypot(...e) || 1;
        const a = (i / 60) * TAU * 2.5, c = P[j];
        pts.push([c[0] + (e[1] / l) * Math.cos(a) * 3.5, Math.sin(a) * 3.5, c[2] - (e[0] / l) * Math.cos(a) * 3.5]);
      }
      f.tube(pts, 0.62, (t, q, x, y, z, side) => met(side > 0 ? O.brassHi : O.brassMid), { curve: false });
    }
    // Two leaves of brass where the crook leaves the shaft, cut like wings.
    for (const k of [-1, 1]) f.fill(-14, k > 0 ? 0 : -5, 74, 12, k > 0 ? 5 : 0, 98, (x, y, z) => {
      const u = (z - 76) / 20, w = 5.6 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.06)) ** 0.8, c = -1 - u * u * 6, d = w - Math.abs(x - c);
      if (u < 0 || u > 1 || d < 0 || Math.abs(y - k * 3.1) > 0.8) return null;
      return met(d < 0.8 ? O.brassHi : wrapT(z + Math.abs(x - c), 3.4) < 0.8 ? O.brassLo : O.brassMid);
    });
    // The lantern, from a hook under the top of the curl.
    f.tube([[0, 0, 130], [0, 0, 126]], 1, met(O.brassHi), { curve: false });
    hangLamp(f, 0, 0, 125.4, 8, { h: 13, rim: 11.2 });
    // What hangs from the outside of it: a small star on a wire.
    f.tube([[19.6, 0, 110], [23, 0, 103], [22, 0, 92]], 0.55, met(O.brassHi));
    for (const [z, r] of [[101, 1.2], [96, 1.2]]) f.orb(22.6, 0, z, r, r, r, met(O.brassMid));
    star(f, 21.8, 0, 88, 4.6, { to: [0, 1, 0], thick: 1.3, points: 4 });
    f.tube([[0, 0, -30], [0, 0, -36.4]], [2.2, 0.5], met(O.brassHi), { curve: false });
    ring(f, -30.6, 2, O.brassMid, { w: 1.2 });
    return f.done({ whole: true });
  },

  // Wicktrimmer: half a pair of lamp shears, ground to a point.
  ilvanedagger() {
    const f = forge({ K: 3, x: [-14, 14], y: 6, z: [-26, 56] });
    const F = { from: 0.05, to: 0.72, w: 1.05, at: () => -0.7 };
    f.blade({ path: [[0.6, 11], [1.6, 26], [0.6, 40], [-4.4, 54]], l: prof([0, 2.6], [0.4, 2.5], [0.85, 1.4], [1, 0]), r: prof([0, 3.2], [0.12, 4.4], [0.5, 3.8], [0.86, 2], [1, 0]), h: 1.5, bevel: 2.6, hollow: groove(F, 0.8) }, steel({ lo: O.steelLo, base: O.blued, hi: O.bluedHi, edge: 0xd8ecff }, {
      bevel: 1.5,
      fuller: { ...F, col: (p, g) => (g < 0.8 ? tone(O.soot, noise(p.a, p.s, 0, 1.4, 5) > 0.6 ? 1.5 : 1) : met(O.steelLo)) },
      coat: (p) => (p.s > 0 && p.d < 0.75 ? glass(p.t > 0.1 ? 0.95 : 0.5) : p.s > 0 && p.d < 1.4 && p.t > 0.06 ? glass(0.5) : null),
    }));
    // The heel: a boss with the pin of the other half still in it, and the ring for the thumb.
    f.lathe(6.6, 12.4, prof([6.6, 2.6], [9, 4], [12.4, 3.2]), (z) => met(wrapT(z, 2.9) < 0.6 ? O.brassLo : O.brass), { flat: 0.62 });
    f.orb(0.6, 0, 13, 3.6, 2.7, 3.6, (dx, dy, dz) => { const r = Math.hypot(dx, dz); return met(r < 0.26 ? O.steelLo : r < 0.5 ? O.steelHi : r > 0.84 ? O.brassHi : O.brassMid); });
    const hoop = (cx, cz, a, b, w) => { const pts = []; for (let i = 0; i <= 24; i++) { const g = (i / 24) * TAU; pts.push([cx + Math.cos(g) * a, 0, cz + Math.sin(g) * b]); } f.tube(pts, w, (t, q, x, y, z, side) => met(q > 0.8 && side > 0 ? O.brassHi : side > 0 ? O.brassMid : O.brass), { curve: false, flat: 1.1 }); };
    hoop(-7.4, 11.4, 4.4, 4.4, 1.35);
    f.lathe(-8, 7, (z) => 1.95 + Math.sin(((z + 8) / 15) * Math.PI) * 0.4, wraps.wind(0x40548a, DARK, 2.4, 0.2));
    for (const z of [-8.4, 7]) ring(f, z, 2, O.brassHi, { w: 0.9 });
    // The bow of the shears for a pommel, a little lamp hung in it.
    hoop(0.6, -13.4, 4.6, 4.1, 1.25);
    f.tube([[0, 0, -8.6], [0.4, 0, -9.8]], [2.2, 1.6], met(O.brassMid), { curve: false });
    f.tube([[0.6, 0, -9.8], [0.6, 0, -11.4]], 0.5, met(O.brassHi), { curve: false });
    f.orb(0.6, 0, -13.5, 1.8, 1.8, 2.5, (dx, dy, dz) => (Math.abs(dz) > 0.72 ? met(O.brassHi) : glass(0.95 - Math.abs(dx) * 0.4)));
    return f.done({ whole: true });
  },
};

/** The Littlest Lantern, on its chain of brass links. */
const ilvaneneck = (worn) => necklace(worn, (f) => {
  hangLamp(f, 0, 12.6, 0, 7.4, { h: 12, down: 1, rim: 9.8 });
  f.orb(0, 15.2, 0, 2, 2.4, 1.8, met(O.brassHi));
  // A pair of small brass wings on the eaves.
  for (const k of [-1, 1]) feather(f, [[k * 8, 1.6, 0], [k * 13, 4.4, 0], [k * 16.6, 2, 0]], 2.6, { flat: 2, thin: 0.8, metal: true, cols: [O.brassHi, O.brass, O.brassHi], notch: 0 });
}, { r: 1.15, link: (t, q, x, y, z) => met(wrapT(t * 60, 1) < 0.34 ? O.brassLo : wrapT(t * 60, 1) > 0.7 ? O.brassHi : O.brassMid), beads: 6, bead: (f, p) => f.orb(...p, 2, 2, 2, (dx, dy, dz) => (dy > 0.5 ? met(O.brassHi) : glass(0.55 + dz * 0.3))) });

const hood = () => 0x243258;
const pale = (x, y) => (y < 7 ? 0x91a6d0 : 0xe4e6ee);
const dark = () => 0x334676;
export const lantern = {
  regalia: { lanternset: cloth },
  under: { lanternset: { helm: hood, body: pale, arm: (x, y) => (y < 5 ? O.cream : 0x334676), legs: () => O.cream, boots: dark, open: true } },
  cover: { lanternset: { skin: () => O.cream, belt: (x, y, z, b) => (b ? O.brassHi : 0x667eb4) } },
  weapons,
  necks: { ilvaneneck },
  trails: { ilvanedagger: { b: [0, 0, 0.2], t: [0, 0, 0.78], col: 0x7ab8ff, hot: 0xffffff } },
};
