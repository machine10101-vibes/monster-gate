import { hash3 } from '../../engine/voxel.js';
import { BRASS } from '../../data/grandBosses.js';
import { lit, met, tone, blend, lerp, smooth, horn } from '../forgeKit.js';
import { wrapT } from '../forgedBeasts.js';

/**
 * What the Starfall Orrery's armour, weapons and engines are made of (src/data/orreryGear.js has the brief of each):
 * dwarven brass, elven enamel the blue of midnight with the stars pricked through it, blued steel, and the light the
 * Sun Engine left in things. The shapes are forgeKit.js's and the frames regalia.js's; metal paints in broad steps, so
 * that a whole suit stays light. A shape that faces somewhere takes `to`, one of the axes: [0, -1, 0] is forward on armour.
 */
export const O = {
  brassLo: 0x55360f, brassDim: 0x8a601f, brass: 0xb07c2c, brassMid: 0xc8943c, brassHi: 0xeec878, brassWhite: 0xfff0c0,
  copperLo: 0x5a2a14, copper: 0xa85a2c, copperHi: 0xe09a5c, verdigris: 0x4a8a78, verdigrisHi: 0x86c4aa, verdigrisLo: 0x2a5648,
  nightLo: 0x0e1534, night: 0x1c2a5e, nightMid: 0x2a3e80, nightHi: 0x4866b4, cream: 0xe8dcc0, creamHi: 0xfaf3df, creamLo: 0xb4a688,
  steelLo: 0x2a3140, steel: 0x5a6578, steelMid: 0x7d899c, steelHi: 0xc4cedd, blued: 0x2e4a8a, bluedHi: 0x6a94e0, straw: 0xd8a860,
  silverLo: 0x565e74, silver: 0x98a2ba, silverMid: 0xb4bdd2, silverHi: 0xe6ecf8,
  hideLo: 0x141c3c, hide: 0x223060, hideHi: 0x3a4e90, woodLo: 0x2c1a10, wood: 0x4a2e1c, woodHi: 0x7a5232,
  star: BRASS.star, starHi: BRASS.starHi, starDeep: BRASS.starDeep, sun: BRASS.sun, sunHi: BRASS.sunHi, sunDeep: BRASS.sunDeep,
  ember: 0xff7a2a, soot: 0x1a1512, venom: 0xb070ff, venomHi: 0xe8ccff, venomLo: 0x4a1c7a,
};
const TAU = Math.PI * 2;
export const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);
/** A shade in steps, so that neighbours fall in with each other and mesh into few faces. */
export const step = (v, by = 0.08) => Math.round(v / by) * by;

/* ------------------------------ light, by heat: 0 at its edge, 1 in the middle ------------------------------ */

export const starlight = (h) => lit(h > 0.75 ? O.starHi : h > 0.4 ? O.star : h > 0.15 ? 0x7aaef0 : O.starDeep);
export const sunlight = (h) => lit(h > 0.8 ? 0xfffbe6 : h > 0.5 ? O.sunHi : h > 0.2 ? O.sun : O.sunDeep);
export const lamplight = (h) => lit(h > 0.7 ? 0xffffff : h > 0.35 ? 0xcfe6ff : 0x8fc4ff);
export const venomlight = (h) => lit(h > 0.7 ? O.venomHi : h > 0.3 ? O.venom : 0x7a3ad0);

/* ------------------------------ metal ------------------------------ */

/** Plain brass, in broad facets of two tones. */
export const brass = (x, y, z, k = 1) => { const n = noise(x, y, z, 4, 21); return met(tone(n > 0.74 ? O.brassMid : n < 0.12 ? O.brassDim : O.brass, k)); };
/** Brass with old water in its seams. `z` below `foot` goes greener. */
export const tarnished = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.4, 22); return n > 0.62 ? tone(n > 0.84 ? O.verdigrisHi : O.verdigris, k) : brass(x, y, z, k * 0.92); };
/** Brass lames `every` tall, each lapped over the next, with a bright lip. */
export const lames = (z, u, every, k = 1) => {
  const v = wrapT(z, every) / every;
  return v > 0.84 ? met(tone(O.brassHi, k)) : v < 0.14 ? met(O.brassLo) : brass(u, Math.floor(z / every) * 4, 0, (v > 0.5 ? 1.05 : 0.94) * k);
};
export const steelwork = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.8, 23); return met(tone(n > 0.76 ? O.steelMid : n < 0.14 ? O.steelLo : O.steel, k)); };
export const steelLames = (z, u, every, k = 1) => {
  const v = wrapT(z, every) / every;
  return v > 0.85 ? met(tone(O.steelHi, k)) : v < 0.14 ? met(O.steelLo) : steelwork(u, Math.floor(z / every) * 4, 0, (v > 0.5 ? 1.06 : 0.94) * k);
};
/** Steel that has been hot: straw, then violet, then blue as `h` goes from 0 to 1. */
export const heated = (h, k = 1) => met(tone(h > 0.75 ? O.bluedHi : h > 0.45 ? O.blued : h > 0.25 ? 0x7a4a8a : O.straw, k));
export const silver = (x, y, z, k = 1) => met(tone(noise(x, y, z, 4, 24) > 0.72 ? O.silverMid : O.silver, k));
export const rivet = (f, x, y, z, r = 1.1, hi = O.brassHi, lo = O.brassMid) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => met(dx + dz < -0.2 ? lo : hi));

/* ------------------------------ enamel, cloth and hide ------------------------------ */

/**
 * Midnight enamel over (u, v), units along a surface: deep blue in broad cells, with stars pricked through it, one here
 * and there bright enough to cast light. `many` how thick they lie (0 to 1).
 */
export const enamel = (u, v, seed = 0, many = 0.5, k = 1) => {
  const cu = Math.floor(u / 3.2), cv = Math.floor(v / 3.2);
  const h = hash3(cu, cv, seed, 25);
  if (h < many * 0.34) {
    const x = (cu + 0.2 + hash3(cu, cv, seed, 26) * 0.6) * 3.2, y = (cv + 0.2 + hash3(cu, cv, seed, 27) * 0.6) * 3.2;
    const r = h < many * 0.07 ? 0.85 : 0.5;
    if (Math.abs(u - x) < r && Math.abs(v - y) < r) return h < many * 0.12 ? starlight(0.8) : O.silverHi;
  }
  const n = noise(u, v, seed, 6.4, 28);
  return tone(n > 0.7 ? O.nightMid : n < 0.18 ? O.nightLo : O.night, step(k));
};
/** Cloth the blue of an hour after sunset, in folds: `u` across it, `t` 0 at the top to 1 at the hem. */
export const dusk = (u, t = 0.4, k = 1, folds = 0.95) => {
  const f = Math.sin(u * folds + Math.sin(t * 5) * 0.8);
  return tone(f > 0.55 ? O.nightHi : f < -0.6 ? O.nightLo : O.nightMid, step((1.08 - t * 0.24) * k));
};
export const linen = (u, t = 0.4, k = 1, folds = 0.95) => {
  const f = Math.sin(u * folds + Math.sin(t * 5 + 1) * 0.8);
  return tone(f > 0.6 ? O.creamHi : f < -0.55 ? O.creamLo : O.cream, step((1.04 - t * 0.14) * k));
};
/** Midnight leather: supple, a crease here and there. */
export const nighthide = (u, z, seed = 0, k = 1) => {
  const crease = Math.abs(wrapT(z + Math.sin(u * 0.5 + seed) * 1.3, 9) - 4.5) < 0.3 && noise(u, z, seed, 5, 29) > 0.6;
  const n = noise(u, z, seed, 4, 30);
  return tone(crease ? O.hideLo : n > 0.8 ? blend(O.hide, O.hideHi, 0.45) : O.hide, step(k));
};
export const wood = (x, y, z, k = 1) => { const g = Math.sin((x * 0.6 + y) * 2.4 + z * 0.16); return tone(g > 0.6 ? O.woodHi : g < -0.5 ? O.woodLo : O.wood, step(k)); };

/* ------------------------------ clockwork ------------------------------ */

/** Two directions in the face of something that looks along `to`, and a point `n` out from it. */
const faceOf = (to) => {
  const [nx, ny, nz] = to;
  const a = Math.abs(nz) > 0.5 ? [1, 0, 0] : Math.abs(nx) > 0.5 ? [0, 1, 0] : [1, 0, 0];
  const b = Math.abs(nz) > 0.5 ? [0, 1, 0] : [0, 0, 1];
  return { a, b, n: to };
};
/** Runs paint(u, v, n, r, angle) over a round plate: u, v in its face (v up where it can be), n through it from -1 to 1. */
export function plate(f, x, y, z, r, thick, to, paint) {
  const { a, b, n } = faceOf(to);
  const h = [0, 1, 2].map((i) => Math.abs(a[i]) * r + Math.abs(b[i]) * r + Math.abs(n[i]) * thick);
  f.fill(x - h[0], y - h[1], z - h[2], x + h[0], y + h[1], z + h[2], (px, py, pz) => {
    const d = [px - x, py - y, pz - z];
    const u = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
    const v = d[0] * b[0] + d[1] * b[1] + d[2] * b[2];
    const q = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / thick;
    if (Math.abs(q) > 1) return null;
    const rr = Math.hypot(u, v);
    return rr > r ? null : paint(u, v, q, rr, Math.atan2(v, u));
  });
}
/** A gear wheel: `teeth` round it, `spokes` in it (0 is solid), a hub, turned by `turn`. */
export function cog(f, x, y, z, r, { to = [0, -1, 0], thick = 0.9, teeth = Math.max(8, Math.round(r * 2.2)), spokes = r > 4 ? 5 : 0, turn = 0, hub = 0.26, col = [O.brassLo, O.brass, O.brassHi], glow = null } = {}) {
  const deep = Math.min(1.6, r * 0.2);
  plate(f, x, y, z, r, thick, to, (u, v, q, d, ang) => {
    const w = wrapT(((ang + turn) / TAU) * teeth, 1);
    const rim = r - (w < 0.5 ? 0 : deep);
    if (d > rim) return null;
    if (d < r * hub) return glow && d < r * hub * 0.6 ? glow(1 - d / (r * hub)) : met(d > r * hub - 0.6 ? col[2] : col[1]);
    const inner = r - deep - Math.max(1, r * 0.2);
    if (spokes && d < inner) {
      const s = wrapT(((ang + turn) / TAU) * spokes, 1);
      if (Math.min(s, 1 - s) * (TAU / spokes) * d > Math.max(0.7, r * 0.09)) return null;
    }
    if (Math.abs(q) > 0.55 && d > r - deep - 0.55 && d < r - deep) return met(col[0]);
    return met(d > r - deep ? col[2] : d < inner + 0.5 && spokes ? col[2] : tone(col[1], q < 0 ? 0.92 : 1.04));
  });
}
/** A clock face: enamel (or cream) in a brass rim, twelve marks, and hands at `h` and `m` (turns from the top). */
export function dial(f, x, y, z, r, { to = [0, -1, 0], thick = 1, h = 0.83, m = 0.08, dark = true, glow = true, marks = 12 } = {}) {
  plate(f, x, y, z, r, thick, to, (u, v, q, d, ang) => {
    if (d > r * 0.84) return met(d > r * 0.94 ? O.brassMid : O.brassHi);
    if (q < 0.1) return met(O.brassLo);
    const up = wrapT(0.25 - ang / TAU, 1);
    const on = (at, len, w) => { const a = (at * TAU); const s = u * Math.sin(a) + v * Math.cos(a); return s > -r * 0.08 && s < len * r && Math.abs(u * Math.cos(a) - v * Math.sin(a)) < w; };
    if (d < r * 0.1) return met(O.brassHi);
    if (on(h, 0.46, Math.max(0.45, r * 0.06)) || on(m, 0.7, Math.max(0.36, r * 0.04))) return glow ? sunlight(0.7) : met(dark ? O.brassHi : O.steelLo);
    if (d > r * 0.66 && d < r * 0.78) { const w = wrapT(up * marks + 0.5, 1); if (Math.abs(w - 0.5) * (TAU / marks) * d < Math.max(0.36, r * 0.04)) return dark ? (glow ? starlight(0.6) : O.silverHi) : O.nightLo; }
    return dark ? tone(O.night, d > r * 0.6 ? 0.82 : 1) : tone(O.cream, d > r * 0.6 ? 0.94 : 1);
  });
}
/** A pressure gauge: a cream dial with its needle well over. */
export const gauge = (f, x, y, z, r, o = {}) => dial(f, x, y, z, r, { dark: false, glow: false, h: 0.36, m: 0.36, marks: 9, ...o });

/** A pipe along points, with a collar at each end and every so often between. */
export function pipe(f, pts, r, { every = 9, col = [O.brassLo, O.brass, O.brassHi], collars = true } = {}) {
  f.tube(pts, r, (t, q, x, y, z, side) => met(tone(side > 0 ? col[2] : col[1], q > 0.9 ? 1 : 0.94)));
  if (!collars) return;
  const P = smooth(pts, 10);
  let acc = every;
  for (let i = 0; i < P.length; i++) {
    if (i) acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
    if (acc < every && i < P.length - 1) continue;
    acc = 0;
    f.orb(...P[i], r * 1.42, r * 1.42, r * 1.42, (dx, dy, dz) => met(dz > 0.25 ? col[2] : dz < -0.45 ? col[0] : col[1]), 3);
  }
}
/** A spring wound round a line of points: `r` across, `turns` in all, of wire `w` thick. */
export function coil(f, pts, r, turns, w = 0.7, paint = (t, q, side) => heated(0.4 + 0.5 * Math.abs(wrapT(t * 3, 1) - 0.5) * 2, side > 0 ? 1.15 : 0.95)) {
  const P = smooth(pts, 10);
  const n = Math.max(24, Math.round(turns * 14));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const q = t * (P.length - 1), j = Math.min(P.length - 2, Math.floor(q)), k = q - j;
    const c = P[j].map((v, e) => lerp(v, P[j + 1][e], k));
    const d = P[j + 1].map((v, e) => v - P[j][e]);
    const l = Math.hypot(...d) || 1;
    const e = d.map((v) => v / l);
    const ref = Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let u = [e[1] * ref[2] - e[2] * ref[1], e[2] * ref[0] - e[0] * ref[2], e[0] * ref[1] - e[1] * ref[0]];
    const ul = Math.hypot(...u) || 1;
    u = u.map((v) => v / ul);
    const v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
    const a = t * turns * TAU;
    out.push(c.map((p, i2) => p + (u[i2] * Math.cos(a) + v[i2] * Math.sin(a)) * r));
  }
  f.tube(out, w, (t, q, x, y, z, side) => paint(t, q, side), { curve: false });
}

/* ------------------------------ the sky ------------------------------ */

/** A star with `points` rays facing `to`, `r` to the tips; lit unless `metal`. `thick` at its heart; it thins to the tips. */
export function star(f, x, y, z, r, { to = [0, -1, 0], points = 4, thick = 1.2, metal = false, turn = 0, waist = 0.24, cols = [O.silver, O.silverMid, O.silverHi] } = {}) {
  plate(f, x, y, z, r, thick, to, (u, v, q, d, ang) => {
    const w = Math.abs(wrapT(((ang - Math.PI / 2 + turn) / TAU) * points + 0.5, 1) - 0.5) * 2;
    // Rays drawn in to a waist between them, every other pair the longer when there are more than five.
    const edge = r * (waist + (1 - waist) * (1 - w) ** 2.4);
    if (d > edge) return null;
    const e = d / edge;
    if (Math.abs(q) > 1 - e * 0.8) return null;
    if (metal) return met(w < 0.12 ? cols[2] : wrapT(((ang + turn) / TAU) * points, 1) < 0.5 ? cols[1] : cols[0]);
    return starlight(1 - e * 0.7);
  });
}
/** A crescent moon facing `to`, its horns up (`turn` leans it), silver or lit. */
export function moon(f, x, y, z, r, { to = [0, -1, 0], thick = 1, turn = 0, metal = true, fat = 0.36 } = {}) {
  const [cx, cv] = [Math.sin(turn) * r * fat, Math.cos(turn) * r * fat];
  plate(f, x, y, z, r, thick, to, (u, v, q, d) => {
    const inner = Math.hypot(u - cx, v - cv);
    if (inner < r * 0.86) return null;
    const e = Math.min(r - d, inner - r * 0.86);
    if (Math.abs(q) > 0.45 + e * 0.5) return null;
    return metal ? met(e < 0.55 ? O.silverHi : u < 0 ? O.silver : O.silverMid) : starlight(Math.min(1, 0.3 + e * 0.4));
  });
}
/** A sun facing `to`: a domed disc in a ring of rays, straight and waved by turns. Gold, its heart lit when `glow`. */
export function sun(f, x, y, z, r, { to = [0, -1, 0], thick = 1.4, rays = 12, glow = true, face = null, half = 0 } = {}) {
  plate(f, x, y, z, r, thick, to, (u, v, q, d, ang) => {
    if (half && u * half < 0) return null;
    const core = r * 0.52;
    if (d < core) {
      if (Math.abs(q) > Math.sqrt(1 - (d / core) ** 2 * 0.7)) return null;
      const own = face?.(u / core, v / core);
      if (own) return own;
      return glow && d < core * 0.62 ? sunlight(1 - d / core) : met(d > core * 0.84 ? O.brassHi : O.brassMid);
    }
    const n = wrapT((ang / TAU) * rays, 1), odd = Math.floor((wrapT(ang / TAU, 1)) * rays) & 1;
    const t = (d - core) / (r - core);
    const w = (1 - t) * 0.42;
    const c = 0.5 + (odd ? Math.sin(t * 6) * 0.1 : 0);
    if (Math.abs(n - c) > w || Math.abs(q) > 0.6 - t * 0.3) return null;
    return met(Math.abs(n - c) < w * 0.3 ? O.brassWhite : n < c ? O.brassMid : O.brassHi);
  });
}
/** The heavens' own rings round a point: [radius, how far it is turned over, and round, wire] each, with an optional bead. */
export function armillary(f, x, y, z, rings, { col = [O.brass, O.brassHi], at = null } = {}) {
  for (const [r, tip, spin, w = 0.6, bead = null] of rings) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
      const [px, py, pz] = [u, v * Math.cos(tip), v * Math.sin(tip)];
      pts.push([x + px * Math.cos(spin) - py * Math.sin(spin), y + px * Math.sin(spin) + py * Math.cos(spin), z + pz]);
    }
    f.tube(pts, w, (t, q, a, b, c, side) => met(side > 0 ? col[1] : col[0]), { curve: false });
    if (bead) f.orb(...pts[Math.round(bead[0] * 40)], bead[1], bead[1], bead[1], bead[2] || ((dx, dy, dz) => (dz > 0.2 ? O.nightHi : O.nightMid)));
  }
  at?.(f);
}
/** Lines from star to star of a constellation: `pts` of [x, y, z], lit points with a thread between those in `links`. */
export function constellation(f, pts, links, { r = 1, w = 0.4, thread = O.silverHi, h = 0.9 } = {}) {
  for (const [a, b] of links) f.tube([pts[a], pts[b]], w, met(thread), { curve: false });
  pts.forEach((p, i) => f.orb(...p, r * (i % 3 ? 1 : 1.35), r * (i % 3 ? 1 : 1.35), r * (i % 3 ? 1 : 1.35), (dx, dy, dz) => starlight(h - Math.hypot(dx, dy, dz) * 0.4)));
}

/**
 * A feather along `pts`, `w` wide at its broadest and flat along `flat` (0 x, 1 y, 2 z is the thin way), barred when
 * `bars`. cols [shaft, vane, edge].
 */
export function feather(f, pts, w, { flat = 1, thin = 0.5, cols = [O.silverHi, O.nightMid, O.nightHi], metal = false, bars = 0, tip = null, notch = 0.4 } = {}) {
  const M = metal ? met : (c) => c;
  const P = smooth(pts, 10);
  const len = [0];
  for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(...P[i].map((v, k) => v - P[i - 1][k])));
  const total = len[len.length - 1];
  const wide = (t) => w * Math.min(1, t * 4 + 0.3) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2.2));
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]];
    const d = b.map((v, k) => v - a[k]);
    const l2 = d.reduce((s, v) => s + v * v, 0) || 1;
    const m = wide(len[i] / total) + 0.6;
    const lo = [0, 1, 2].map((k) => Math.min(a[k], b[k]) - (k === flat ? thin + 0.3 : m)), hi = [0, 1, 2].map((k) => Math.max(a[k], b[k]) + (k === flat ? thin + 0.3 : m));
    f.fill(...lo, ...hi, (x, y, z) => {
      const p = [x, y, z];
      const k = Math.max(0, Math.min(1, p.reduce((s, v, e) => s + (v - a[e]) * d[e], 0) / l2));
      const t = (len[i - 1] + (len[i] - len[i - 1]) * k) / total;
      const off = p.map((v, e) => v - a[e] - d[e] * k);
      if (Math.abs(off[flat]) > thin) return null;
      off[flat] = 0;
      const o = Math.hypot(...off);
      const ww = wide(t);
      if (o > ww) return null;
      if (notch && o > ww * 0.6 && noise(len[i - 1] + o, i, 0, 1.6, 31) < notch * 0.3) return null;
      if (o < 0.42) return M(cols[0]);
      if (tip && t > 0.86) return tip(t);
      if (bars && wrapT(t * bars, 1) > 0.72) return M(cols[2]);
      return M(o > ww * 0.76 ? cols[2] : tone(cols[1], step(0.92 + t * 0.16)));
    });
  }
}
/** A lamp-cage of brass wire round a light: a hook, a cap, `sides` ribs and a foot. Hangs from (x, y, z). */
export function lampcage(f, x, y, z, r, { h = r * 2.4, ribs = 6, light = lamplight, col = [O.brass, O.brassHi] } = {}) {
  f.tube([[x, y, z], [x, y, z - r * 0.7]], 0.5, met(col[1]));
  const top = z - r * 0.7;
  f.lathe(top - r * 0.5, top, (q) => r * (0.35 + ((top - q) / (r * 0.5)) * 0.75), (q) => met(q < top - r * 0.38 ? col[1] : col[0]), { cx: x, cy: y });
  f.orb(x, y, top - r * 0.5 - h * 0.46, r * 0.62, r * 0.62, h * 0.4, (dx, dy, dz) => light(1 - Math.hypot(dx, dy, dz) * 0.9));
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU + 0.26;
    const p = (k, q) => [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, top - r * 0.5 - h * q];
    f.tube([p(0.9, -0.02), p(1.02, 0.45), p(0.72, 0.96)], 0.45, met(i & 1 ? col[0] : col[1]));
  }
  f.lathe(top - r * 0.5 - h * 1.06, top - r * 0.5 - h * 0.88, r * 0.82, (q) => met(q > top - r * 0.5 - h * 0.95 ? col[1] : col[0]), { cx: x, cy: y });
}
export { wrapT, horn };
