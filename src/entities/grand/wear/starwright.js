import { any, bar, blend, disc, forge, less, lit, met, poly, prof, ring, tone } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { O, cog, noise, plate, rivet, starlight, step, sunlight, wrapT } from '../orreryKit.js';
import { finger } from '../trinkets.js';

/**
 * What Orsolen, the Mad Starwright, works in and leaves (src/data/orreryGear.js): his Vestments, the Armillary, the
 * Master Spanner and the Smallest Orrery. Midnight velvet with the constellations sewn on in brass, as far as he got; a
 * leather apron over it; a toothed wheel for a collar; and a good many tools he has not put down yet.
 */
const TAU = Math.PI * 2;
/** Velvet, darker than the rest of the Orrery's blue: the brass is to be seen on it. */
const V = { lo: 0x131b48, mid: 0x1f2e6c, hi: 0x30489a, lining: 0x0c112e };
/** The apron and everything strapped to it: leather, oiled a good many times. */
const HIDE = { lo: 0x3e2414, mid: 0x74492a, hi: 0x98673c, thread: 0xd0a870 };
const CHALK = 0xd8e0ee, INK = 0x9a2a1c;
const GLASS = { amber: [0xffc45a, 0xfff0c4], rose: [0xff8a9a, 0xffe0e4], sea: [0x7ae0b4, 0xe4fff2], sky: [0x9accff, 0xffffff] };
export const GOLD = [O.brassDim, O.brassMid, O.brassHi], RED = [O.copperLo, O.copper, O.copperHi], STEEL = [O.steelLo, O.steelMid, O.steelHi];

/** Velvet in `n` broad folds to a turn: `a` the angle round it, `t` how far down its fall. */
export const velvet = (a, t = 0.4, k = 1, n = 8) => {
  const f = Math.sin(a * n + Math.sin(t * 4) * 0.5);
  return tone(f > 0.7 ? V.hi : f < -0.62 ? V.lo : V.mid, step((1.05 - t * 0.16) * k));
};
/** Leather in broad cells; `d` in from the edge of it, sewn along there with waxed thread (`s` the way along). */
export const leather = (u, v, seed = 0, k = 1, d = 9, s = 0) => (d > 1.6 && d < 2.3 && wrapT(s, 2.8) < 1.7 ? HIDE.thread : tone(noise(u, v, seed, 7, 51) > 0.72 ? blend(HIDE.mid, HIDE.hi, 0.4) : HIDE.mid, step(k)));

/**
 * Stars sewn on cloth and the thread from one to the next: `stars` of [u, v, r], `lines` of [from, to]. Gives what is
 * sewn at (u, v), or null. From star `chalk` on they were only ever chalked: a ring and a broken line.
 */
export const sewn = (stars, lines, chalk = 99) => (u, v) => {
  for (let i = 0; i < stars.length; i++) {
    const [a, b, r = 1.3] = stars[i], du = Math.abs(u - a), dv = Math.abs(v - b);
    if (du > r * 2.4 || dv > r * 2.4) continue;
    const d = Math.hypot(du, dv);
    if (i >= chalk) { if (d < r && d > r - 0.8) return CHALK; continue; }
    if (d < r * 0.62) return starlight(0.85);
    if (d < r || (r > 1.5 && Math.min(du, dv) < 0.45 && d < r * 2.3)) return met(O.brassWhite);
  }
  for (const [i, j] of lines) {
    const [ax, ay] = stars[i], [bx, by] = stars[j], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
    const t = ((u - ax) * dx + (v - ay) * dy) / (l * l);
    if (t < 0 || t > 1 || Math.abs((u - ax) * dy - (v - ay) * dx) / l > 0.46) continue;
    if (i >= chalk || j >= chalk) return wrapT(t * l, 3) < 1.7 ? CHALK : null;
    return met(O.brassHi);
  }
  return null;
};

const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
/** Where a hoop round `c`, `r` across to the middle, has got to at `a`: 0 along U, a quarter turn along W. */
export const round = (c, r, U, W, a) => add(add(c, U, Math.cos(a) * r), W, Math.sin(a) * r);
/** A flat hoop like the rings of an armillary, `w` broad and `thick` deep, from `a0` to `a1` round it, marked off in degrees. */
export function hoop(f, c, r, U, W, { w = 2.8, thick = 1.6, a0 = -Math.PI, a1 = Math.PI, marks = 40, col = GOLD, edge = 0.7 } = {}) {
  const N = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]];
  const m = [0, 1, 2].map((i) => (r + thick) * Math.hypot(U[i], W[i]) + (w / 2) * Math.abs(N[i]));
  f.fill(c[0] - m[0], c[1] - m[1], c[2] - m[2], c[0] + m[0], c[1] + m[1], c[2] + m[2], (x, y, z) => {
    const p = [x - c[0], y - c[1], z - c[2]], h = Math.abs(dot(p, N));
    if (h > w / 2) return null;
    const u = dot(p, U), v = dot(p, W), d = Math.hypot(u, v) - r, a = Math.atan2(v, u);
    if (Math.abs(d) > thick / 2 || a < a0 || a > a1) return null;
    return met(w / 2 - h < edge ? col[2] : marks && d > 0 && wrapT((a / TAU) * marks, 1) < 0.3 ? col[0] : col[1]);
  });
}
/** A lens in its rim, `r` across the outside of it, looking along -y. */
const lens = (f, x, y, z, r, [hue, hi], { thick = 1, wide = 1 } = {}) => plate(f, x, y, z, r, thick, [0, -1, 0], (u, v, q, d) => {
  if (d > r - wide) return met(d > r - wide * 0.5 ? O.brassMid : O.brassHi);
  if (q < -0.2 || q > 0.55) return null;
  const g = Math.hypot(u + r * 0.24, v - r * 0.26);
  return lit(g < r * 0.24 ? 0xffffff : d > r * 0.62 ? hue : blend(hue, hi, g < r * 0.6 ? 0.75 : 0.3));
});
/** A small world: seas and land, a cap of ice, a band of brass round its middle when `band`. */
export const world = (f, x, y, z, r, { sea = O.nightHi, land = O.brassHi, cap = O.creamHi, seed = 1, band = false } = {}) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => {
  if (band && Math.abs(dz) < 0.16) return met(O.brassWhite);
  if (dz > 0.82) return cap;
  const n = Math.sin(dx * 3.1 + seed) + Math.sin(dy * 2.7 + seed * 2.3) + Math.sin(dz * 3.4 + seed * 1.7);
  return n > 0.7 ? met(land) : tone(sea, dz > 0.1 ? 1.08 : 0.92);
});
const bead = (f, p, r) => f.orb(...p, r, r, r, (dx, dy, dz) => met(dz > 0 ? O.brassWhite : O.brassMid));
const wire = (t, q, x, y, z, side) => met(side > 0 ? O.brassHi : O.brass);
/** A key on its loop, hanging from (x, y, z), flat across y. */
function key(f, x, y, z, s, [, mid, hi]) {
  const at = (u, v) => [x, y + u * s, z - v * s];
  const loop = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU; loop.push(at(Math.cos(a) * 1.6, 1.8 + Math.sin(a) * 1.6)); }
  f.tube(loop, 0.66 * s, met(hi), { curve: false });
  f.tube([at(0, 3.2), at(0, 9.6)], 0.8 * s, met(mid), { curve: false });
  for (const v of [7, 9]) f.tube([at(0, v), at(2.3, v)], 0.66 * s, met(hi), { curve: false });
}

/* ------------------------------ what is sewn on it ------------------------------ */

/** The Plough and the Crown down the front of the robe, the Swan across the back of it, the Lyre on each sleeve. */
const FRONT = sewn([[-20, 33, 1.5], [-17, 27], [-20.4, 21, 1.6], [-17.4, 14], [17, 32, 1.3], [20.4, 26, 1.6], [17.4, 19], [20, 13, 1.4]], [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7]], 7);
const BEHIND = sewn(
  [[0, 34.6, 1.4], [0, 12, 1.6], [-9, 30.4, 1.3], [-13.4, 24, 1.8], [9, 30.4, 1.3], [13.4, 24, 1.8], [-11.6, 15], [11.6, 14]],
  [[0, 2], [2, 3], [0, 4], [4, 5], [3, 6], [6, 1], [5, 7], [7, 1]], 7);
const LYRE = sewn([[0, -2.4, 1.7], [-3.6, -6.4], [3.8, -7.4], [-2.6, -11.6, 1.2], [3.6, -12.4, 1.2]], [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4]]);
/** Round the skirts, once for each tier: so far round, and so far down. The lowest is hardly begun. */
const TIERS = [
  sewn([[-31, -7, 1.5], [-25, -11], [-41, -11.6, 1.3], [31, -7.4, 1.5], [25, -11.4], [41, -11, 1.3], [-50, -7.4, 1.6], [50, -7, 1.6], [-60, -12.6], [60, -12.2]], [[1, 0], [0, 2], [2, 6], [6, 8], [4, 3], [3, 5], [5, 7], [7, 9]]),
  sewn([[-33, -22, 1.8], [-42, -26], [-51, -21.6, 1.5], [-60, -26.4, 1.6], [34, -23, 1.8], [43, -26.6], [51, -21.6, 1.5], [60, -26, 1.6]], [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7]]),
  sewn([[-36, -36, 1.8], [-44, -33.4], [-52, -38, 1.6], [-61, -34, 1.7], [37, -36.6, 1.8], [45, -33.6], [53, -38, 1.7], [61, -34, 1.7]], [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7]], 5),
];

/* ------------------------------ the vestments ------------------------------ */

const vestments = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-25, 26], [-27, 26], [-5, 42]);
    // The cap: eight gores of velvet, a brass cord down every seam and a button on the top.
    dome(f, 12.4, 16.6, 30, 13.9, 14.8, 14.6, (p) => {
      const a = Math.atan2(p.x, -p.y), g = Math.abs(wrapT((a * 8) / TAU + 0.5, 1) - 0.5), r = Math.hypot(p.x, p.y);
      return g > 0.5 - 0.95 / Math.max(3, r) ? met(O.brassMid) : tone(g < 0.2 ? V.hi : V.mid, step(0.92 + p.h * 0.24));
    }, { core: V.lining });
    f.orb(0, 0, 30.2, 3, 3, 1.5, (dx, dy, dz) => met(dz > 0.1 ? O.brassHi : O.brassMid));
    // Down over the ears and the nape: the same velvet, bound in brass.
    trunk(f, -3, 13, (z) => 13.7 + Math.max(0, 6 - z) * 0.1, 13.6, (z) => 14.4 + Math.max(0, 6 - z) * 0.14, (p) => {
      const hem = p.y > 3 ? -2.4 : -2.4 + ((3 - p.y) / 9) * 9;
      if (p.y < -6.4 || p.z < hem) return null;
      if (p.d > 1.7) return V.lining;
      return p.z < hem + 1.1 || p.y < -5.4 ? met(O.brassMid) : wrapT(p.ang * 5.1 + 0.5, 1) < 0.13 ? V.lo : V.mid;
    }, { pow: 2.2 });
    // The band: a wheel lying on its side, twenty teeth to it.
    f.fill(-19, -19, 12.4, 19, 19, 18.4, (x, y, z) => {
      const q = Math.hypot(x / 14.6, y / 15.4), h = Math.abs(z - 15.4), n = wrapT((Math.atan2(x, -y) / TAU) * 20, 1);
      if (q < 0.9 || h > 2.6) return null;
      if (q > 1) return q < 1.12 && h < 1.8 && n < 0.54 ? met(h > 0.9 ? O.brassHi : O.brassMid) : null;
      return met(h > 1.9 ? O.brassHi : n < 0.54 ? O.brassMid : O.brassLo);
    });
    // Two for the eyes, one swung down before the left, one up over the brow and one out to the side.
    for (const k of [-1, 1]) {
      lens(f, k * 6, -16.4, 10.8, 5.2, GLASS.sky, { thick: 1.1, wide: 1.15 });
      f.tube([[k * 11, -15.8, 11.4], [k * 14.8, -11, 12], [k * 15.4, -3, 12]], 0.8, wire);
      cog(f, k * 15.6, -1.6, 12, 4.4, { to: [k, 0, 0], thick: 1.1, teeth: 9, spokes: 0, col: GOLD });
      f.orb(k * 16.6, -1.6, 12, 1, 1.6, 1.6, met(O.brassWhite));
    }
    f.tube([[-1.4, -16.6, 11.6], [0, -17.2, 12.6], [1.4, -16.6, 11.6]], 0.9, met(O.brassHi));
    lens(f, 7.2, -20, 9.4, 3.9, GLASS.amber);
    f.tube([[16.4, -2, 13.4], [17, -11, 14.6], [13.6, -19, 13.2], [10.2, -20, 11.6]], 0.75, wire);
    lens(f, -9.6, -18.4, 20, 4.1, GLASS.sea);
    f.tube([[-16.4, -2, 13.4], [-17.6, -10, 17], [-13.6, -18, 20]], 0.75, wire);
    lens(f, 18.4, -13.6, 19.4, 3.3, GLASS.rose);
    f.tube([[16.4, -1.6, 13.4], [18.6, -6, 17], [18.4, -13, 17]], 0.7, wire);
    for (const p of [[17, -11, 14.6], [-17.6, -10, 17], [18.6, -6, 17]]) bead(f, p, 1.3);
    // The wire that goes round the whole of it, and the world on the wire with a hoop of its own.
    const at = [0, 0, 24], U = [0.88, 0.47, 0], W = [-0.46, 0.86, -0.22].map((v, _, a) => v / Math.hypot(...a)), R = 20.4;
    const pts = []; for (let i = 0; i <= 44; i++) pts.push(round(at, R, U, W, (i / 44) * TAU));
    f.tube(pts, 0.72, (t, q, x, y, z, side) => met(side > 0 ? O.silverHi : O.silver), { curve: false });
    for (const a of [0.35, 2.45, 4.5]) { const p = round(at, R, U, W, a), q = Math.hypot(p[0], p[1]); f.tube([p, [(p[0] / q) * 14, (p[1] / q) * 14.4, 18]], 0.7, met(O.silver), { curve: false }); }
    const w = round(at, R, U, W, 3.62), own = [[1, 0, 0], [0, 0.8, 0.6]];
    hoop(f, w, 6.2, ...own, { w: 1.2, thick: 1.2, marks: 0, col: [0, O.silver, O.silverHi], edge: 0.1 });
    f.tube([round(w, 6, ...own, 0.2), round(w, 6, ...own, 0.2 + Math.PI)], 0.6, met(O.silverMid), { curve: false });
    world(f, ...w, 4.2, { sea: O.brassMid, land: O.brassWhite, cap: O.brassHi, seed: 2.2 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 21, [-22, 19], [-9, 43]);
    trunk(f, 0, 39, prof([0, 16.9], [9, 16.2], [25, 17.4], [34, 17], [39, 13.4]), prof([0, 14.9], [9, 14.4], [25, 15.8], [34, 15], [39, 11.6]), prof([0, 14.9], [9, 14], [26, 15], [39, 11.6]), (p) => {
      if (p.z < 8) return p.z < 1 || p.z > 7 ? met(O.brassMid) : leather(p.u, p.z, 1, 0.9);
      return (p.front ? FRONT(p.u, p.z) : BEHIND(p.x, p.z)) ?? velvet(p.ang, 0.2);
    }, { core: V.lining });
    // The skirt of the robe, no further than the hip.
    trunk(f, -7.4, 1.4, 17.6, 15.6, 15.6, (p) => (p.z < -6.2 ? met(O.brassHi) : p.z < -5 ? met(O.brassDim) : velvet(p.ang, 0.4)), { core: V.lining });
    // The bib of the apron, plates on its corners, and the straps up over the shoulders and across behind.
    trunk(f, 1, 34, prof([0, 18.2], [9, 17.6], [25, 18.8], [34, 18.2]), prof([0, 16.6], [9, 16], [25, 17.6], [34, 16.6]), 10, (p) => {
      const ax = Math.abs(p.x), w = 12.2 - Math.max(0, p.z - 14) * 0.18;
      if (!p.front || p.y > -4 || ax > w) return null;
      const d = Math.min(w - ax, 34 - p.z);
      if (d < 1) return met(O.brassMid);
      if (34 - p.z + (w - ax) < 7.4) return met(d < 2 ? O.brassHi : O.brassMid);
      return leather(p.u, p.z, 2, 1.04, d, w - ax < 34 - p.z ? p.z : p.x);
    }, { inner: 3 });
    for (const k of [-1, 1]) {
      f.tube([[k * 8.6, -16, 32.6], [k * 9.4, -13, 38], [k * 9.4, 0, 41], [k * 6, 12.6, 37.6], [k * -2, 16.4, 26], [k * -9.6, 16.2, 9]], 2.1, (t, q) => (q > 0.78 ? HIDE.lo : leather(t * 60, 0, 3, 1.1)), { flat: 0.5 });
      rivet(f, k * 6.6, -17.6, 30.8, 1.3, O.brassWhite); rivet(f, k * 10, -17.2, 9.8, 1.3, O.brassWhite);
    }
    // A pocket at the foot of the bib: a folding rule, and the dividers.
    f.block(-5.8, -17.8, 12.8, 4.8, 1.6, 4.4, (x, y, z, e) => (z > 15.4 ? (e < 0.8 ? met(O.brassMid) : HIDE.hi) : e < 0.8 ? HIDE.lo : leather(x, z, 4, 1.12)), 1);
    f.block(-8.4, -17.6, 18.4, 1.2, 0.9, 4, (x, y, z) => (wrapT(z, 2.5) < 0.8 ? 0x6a5020 : 0xe8c878), 0.4);
    for (const k of [-1, 1]) f.tube([[-3.6, -17.8, 22.8], [-3.6 + k * 1.8, -17.8, 16]], [1.05, 0.7], met(k > 0 ? O.steelHi : O.steelMid), { curve: false });
    f.orb(-3.6, -17.8, 23.2, 1.5, 1.2, 1.5, met(O.brassHi));
    return stand(f);
  }], ['chest', () => {
    // The dial at his breast, open: a ring of hours and the wheels going round behind it. Its hands go the wrong way.
    const K = 1.9, f = piece(K, [-11, 11], [-23, -14], [13, 36]);
    const [cx, cz] = [1.6, 24.2], y = -18.6;
    plate(f, cx, y + 1.4, cz, 9, 1, [0, -1, 0], (u, v, q, d) => (d > 7.6 ? met(O.brassDim) : V.lining));
    cog(f, cx - 2.4, y + 0.2, cz + 1.2, 4.6, { thick: 0.7, teeth: 13, spokes: 5, col: GOLD });
    cog(f, cx + 3.5, y + 0.1, cz - 1.9, 3.1, { thick: 0.7, teeth: 9, spokes: 4, turn: 0.4, col: RED });
    cog(f, cx + 2.8, y + 0.4, cz + 3.9, 2.3, { thick: 0.6, teeth: 8, spokes: 0, col: STEEL });
    plate(f, cx, y, cz, 9.6, 1.7, [0, -1, 0], (u, v, q, d, ang) => {
      if (d < 6.3) return null;
      if (d > 8.9) return wrapT((ang / TAU) * 24, 1) < 0.5 || d < 9.2 ? met(O.brassMid) : null;
      if (d < 6.8 || d > 8.5) return met(O.brassHi);
      if (q < 0.2) return met(O.brassLo);
      return Math.abs(wrapT((ang / TAU) * 12 + 0.5, 1) - 0.5) * (TAU / 12) * d < 0.42 ? V.lining : O.creamHi;
    });
    const hand = (a, l, w) => f.tube([[cx - Math.sin(a) * 1.8, y - 2, cz - Math.cos(a) * 1.8], [cx + Math.sin(a) * l, y - 2, cz + Math.cos(a) * l]], [w, w * 0.45], () => sunlight(0.7), { curve: false });
    hand(-0.9, 5, 0.75); hand(-2.4, 7.4, 0.6);
    f.orb(cx, y - 2, cz, 1.2, 1, 1.2, met(O.brassWhite));
    return stand(f);
  }], ['chest', () => {
    // The collar: velvet stiffened with brass, cut as a wheel, lying out over the shoulders and tipped up behind.
    const f = piece(1.25, 25, [-26, 26], [33, 56]);
    f.fill(-25, -26, 33, 25, 26, 56, (x, y, z) => {
      const r = Math.hypot(x, y), w = z - 45 - y * 0.2, a = Math.atan2(x, -y);
      if (r < 13.6 || r > 24.6) return null;
      // Up from the neck of the robe to the hub of it.
      if (r < 15.4 && w > -8.6 && w < 0.4 && z > 36) return r < 14.4 ? V.lining : wrapT((a / TAU) * 20, 1) < 0.24 ? met(O.brassMid) : V.mid;
      if (Math.abs(w) > (r > 19.8 ? 1.3 : 0.95)) return null;
      const n = wrapT((a / TAU) * 24, 1);
      if (r > 22.2) return n < 0.54 ? met(O.brassMid) : null;
      if (r > 19.8) return met(r > 21.5 || r < 20.5 ? O.brassHi : O.brassMid);
      if (r < 15.4) return met(O.brassHi);
      return Math.abs(wrapT((a / TAU) * 12 + 0.13, 1) - 0.5) * (TAU / 12) * r < 0.8 ? met(O.brassMid) : tone(V.mid, w > 0 ? 1.1 : 0.8);
    });
    return stand(f);
  }], ['back', () => {
    // Where the straps cross: a wheel, and a smaller one that it drives.
    const f = piece(1.4, 14, [12, 22], [8, 36]);
    cog(f, 0, 18, 23, 7.6, { to: [0, 1, 0], thick: 1.4, teeth: 14, spokes: 5, col: GOLD });
    cog(f, 8.6, 17.4, 15, 4.4, { to: [0, 1, 0], thick: 1.2, teeth: 9, spokes: 4, turn: 0.2, col: RED });
    f.tube([[0, 14, 23], [0, 20.4, 23]], [2.2, 1.6], met(O.brassWhite), { curve: false });
    f.tube([[8.6, 14, 15], [8.6, 19.4, 15]], [1.5, 1.1], met(O.copperHi), { curve: false });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-14, 25], [-23, 23], [-22, 23]);
    // The sleeve, easy at the shoulder and full where it bends.
    f.lathe(-21, 10, prof([-21, 10.4], [-12, 11.4], [2, 11.6], [10, 8]), (z, a, q, x) => (x < -9 ? null : velvet(a, 0.3 - z * 0.012, 1, 6)), { cx: 1, cy: 1 });
    // Half a globe of the night on the point of the shoulder, enamel in brass ribs; round it three hoops from pivot to
    // pivot, and the worlds stopped on them where he left them.
    f.orb(2, 1, 4, 11.4, 11.4, 9.8, (dx, dy, dz) => {
      if (dz < 0) return null;
      const n = Math.abs(wrapT((Math.atan2(dy, dx) / TAU) * 6 + 0.5, 1) - 0.5), r = Math.hypot(dx, dy);
      if (dz < 0.2 || r < 0.22 || (0.5 - n) * r < 0.075) return met(dz < 0.2 && dz > 0.1 ? O.brassLo : O.brassMid);
      return Math.hypot((0.27 - n) * r * 12, (dz - 0.6) * 9) < 0.95 ? starlight(0.8) : O.nightHi;
    });
    const c = [2, 1, 1], W = [0, 1, 0], arc = (e, r, w) => { const U = [Math.cos(e), 0, Math.sin(e)]; hoop(f, c, r, U, W, { w, a0: -Math.PI / 2, a1: Math.PI / 2 }); return (a) => round(c, r, U, W, a); };
    const low = arc(-0.16, 17.4, 3), mid = arc(0.6, 17, 2.4), top = arc(1.38, 17.4, 3);
    for (const k of [-1, 1]) { f.tube([[2, 1 + k * 10, 4], [2, 1 + k * 19.4, 1]], 1.3, met(O.brassMid), { curve: false }); bead(f, [2, 1 + k * 17.4, 1], 2.9); }
    world(f, ...low(-0.72), 4, { seed: 4, band: true });
    world(f, ...low(0.86), 3, { sea: O.verdigris, land: O.verdigrisHi, seed: 1.1 });
    world(f, ...mid(0.1), 2.8, { sea: O.copper, land: O.copperHi, cap: O.brassWhite, seed: 5 });
    world(f, ...top(-0.5), 2.7, { sea: O.cream, land: O.creamHi, seed: 2 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-15, 18], [-32, 4]);
    f.lathe(-16, 3.6, prof([-16, 9.4], [-13, 12.6], [-8, 13.2], [0, 12.4], [3.6, 11.2]), (z, a, q) => (q < 0.8 ? V.lining : LYRE(a * 12.6, z) ?? velvet(a, 0.44, 1.04, 6)), { cy: 1 });
    // The cuff: a drum of brass with a wheel's teeth cut on it, where the sleeve is gathered in.
    f.lathe(-19, -14.4, prof([-19, 10.4], [-17, 9.8], [-14.4, 10.6]), (z, a, q) => {
      if (q < 0.76) return null;
      if (z < -17.4) return wrapT((a / TAU) * 16, 1) < 0.54 ? met(O.brassHi) : null;
      return met(z > -15.4 || z < -16.6 ? O.brassHi : O.brassDim);
    }, { cy: 1 });
    // Keys, for a good many doors.
    for (const [a, s, col, d] of [[0.62, 0.95, GOLD, 0], [-0.1, 1.15, STEEL, 1.4], [-0.8, 0.85, RED, 0.2]]) {
      const [co, si] = [Math.cos(a), Math.sin(a)], x = 1 + co * 11.4, y = 1 + si * 11.4;
      f.tube([[x - co * 2, y - si * 2, -15.4], [x + co * 1.2, y + si * 1.2, -15.8], [x, y, -17.6 - d]], 0.75, met(col[2]));
      key(f, x, y, -16.8 - d, s, col);
    }
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // Work gloves, a thimble on every finger.
    fingers(f, (t, i, e) => (t > 0.7 ? met(t > 0.95 ? O.brassHi : wrapT(t * 24, 1) < 0.4 && wrapT(e * 2.4, 1) < 0.5 ? O.brassLo : O.brassMid) : Math.abs(t - 0.68) < 0.03 ? met(O.brassLo) : wrapT(t * 5, 1) < 0.14 ? HIDE.lo : HIDE.mid));
    f.lathe(-7.4, 0.6, prof([-7.4, 7.6], [-4, 8.6], [0.6, 8.6]), (z, a, q, x) => (x < 1.4 ? null : z > -0.6 ? met(O.brassMid) : Math.abs(z + 5) < 0.5 ? HIDE.lo : HIDE.hi), { cy: 1 });
    // On the back of it a little wheel, for turning other wheels.
    cog(f, 10, 1, -3.4, 4.2, { to: [1, 0, 0], thick: 1, teeth: 8, spokes: 0, col: GOLD });
    f.orb(10.8, 1, -3.4, 1, 1.5, 1.5, met(O.brassWhite));
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(GRAIN.body, 31, [-27, 31], [-46, 8]);
    // Three skirts one under another, each cut away in front so that a man can get up a ladder. Only what shows is there.
    const wide = (tier, by) => (z) => by + (2 - tier) * 0.8 - Math.min(2, Math.round(z / 2.5) * 2.5) * 0.34;
    const hem = (a, tier) => [-17, -30, -43][tier] + [5, 12, 20][tier] * Math.max(0, Math.cos(a)) ** 1.6;
    for (const tier of [2, 1, 0]) trunk(f, [-17, -30, -43][tier], tier ? hem(0, tier - 1) + 4 : 2, wide(tier, 16.6), wide(tier, 14.6), wide(tier, 14.8), (p) => {
      const h = p.z - hem(p.ang, tier);
      if (h < 0 || (tier && p.z > hem(p.ang, tier - 1) + 3.4)) return null;
      if (p.d > 1) return V.lining;
      if (h < 2.2) return met(h < 1.1 ? O.brassHi : O.brassDim);
      return TIERS[tier](p.ang * 21, p.z) ?? velvet(p.ang, 0.2 + tier * 0.25, 1.05, 9);
    }, { pow: 2.3 });
    // The apron, parted in the middle, and its pockets.
    for (const k of [-1, 1]) f.fill(k > 0 ? 2 : -19, -26, -23, k > 0 ? 19 : -2, -8, 3, (x, y, z) => {
      const ax = Math.abs(x), t = -z / 27, s = -16.4 - t * 7.4 + ((ax - 9) / 10) ** 2 * 1.4 + Math.max(0, ax - 13) * 0.7, foot = -21.4 + Math.max(0, ax - 12) * 0.9 + Math.max(0, 6 - ax) * 0.5;
      const o = y - s, d = Math.min(ax - 3, 17.4 - ax, z - foot);
      if (d < 0 || o < -1 || o > 1) return null;
      return d < 0.9 ? met(O.brassMid) : leather(x, z, 5 + k, 1, d, z - foot < 2.4 ? x : z);
    });
    for (const k of [-1, 1]) {
      f.block(k * 10.4, -20.6, -12, 5, 2, 5, (x, y, z, e) => (z > -9.6 ? (e < 0.8 ? met(O.brassMid) : HIDE.hi) : e < 0.8 ? HIDE.lo : leather(x, z, 7, 1.14)), 1.2);
      rivet(f, k * 10.4, -22.8, -10, 1.3, O.brassWhite);
    }
    // What will not go into them: a world, and the ends of some plans.
    world(f, 10.4, -20.8, -5.4, 3.3, { seed: 3, band: true });
    for (const [x, h, c] of [[-12.6, 2.2, O.cream], [-8.9, 4.2, O.creamHi]]) f.tube([[x, -20.6, -9], [x - 0.6, -21, h - 5]], 1.7, (t, q) => (t > 0.96 && q < 0.5 ? O.creamLo : c), { curve: false });
    // The belt of tools: broad, slung low in front, and more on it than it was made for.
    const sag = (a) => 1.8 - Math.max(0, Math.cos(a)) * 2.2;
    trunk(f, -5, 7, 18.8, 16.8, 16.8, (p) => { const h = Math.abs(p.z - sag(p.ang)); return h > 2.6 ? null : h > 1.8 ? met(O.brassMid) : leather(p.u, 0, 8, 0.84); }, { inner: 2.4 });
    const at = (a, z, o = 1.2) => { const s = Math.max(0, -z - 2) * 0.33 + o; return [Math.sin(a) * (18.8 + s), -Math.cos(a) * (16.8 + s), z]; };
    const loop = (a, w = 2) => f.orb(...at(a, sag(a), 0.8), w, w, 3.2, (dx, dy, dz) => (Math.abs(dz) > 0.7 ? met(O.brassHi) : HIDE.lo), 3);
    const hang = (a, z0, z1, r, col, o) => f.tube([at(a, z0, o), at(a, (z0 + z1) / 2, o), at(a, z1, o)], r, col);
    // Behind him on the right a hammer and a turnscrew, on the left pliers and calipers, and across the small of his
    // back the case that his charts go in.
    hang(2.1, 6, -13, 1.2, (t) => (t < 0.25 ? met(O.steelMid) : O.woodHi)); { const [x, y] = at(2.1, 8); f.block(x, y, 7.4, 4.6, 2, 2.2, (X, Y, Z, e) => met(e < 0.7 ? O.steelHi : O.steelMid), 0.8); } loop(2.1);
    hang(2.52, -2, -12.6, 0.95, met(O.steelHi)); hang(2.52, 7, 0, 1.8, (t) => (wrapT(t * 3.4, 1) < 0.3 ? O.copperLo : O.copperHi)); loop(2.52);
    for (const k of [-1, 1]) { const b = -2.1 + k * 0.1; f.tube([at(-2.1, 7), at(-2.1, 2), at(b, -4, 1.6), at(-2.1 + k * 0.07, -14, 1.4)], [1.1, 1.2], (t) => (t < 0.42 ? met(O.steelHi) : INK)); }
    loop(-2.1);
    for (const k of [-1, 1]) f.tube([at(-2.52, 5), at(-2.52 + k * 0.15, -3, 1.4), at(-2.52 + k * 0.03, -13)], [1.2, 0.6], met(k > 0 ? O.steelHi : O.steelMid));
    bead(f, at(-2.52, 5.6), 2); loop(-2.52);
    f.tube([[-9.4, 20.6, -5], [9.4, 20.6, -1.6]], 3.6, (t, q, x) => (Math.min(t, 1 - t) < 0.08 || Math.abs(t - 0.5) < 0.05 ? met(O.brassMid) : leather(x, 0, 9, 1.08)), { curve: false });
    f.tube([[9, 20.6, -1.7], [13.4, 20.6, -0.9]], 2.4, (t, q) => (t > 0.94 && q < 0.6 ? O.creamLo : O.creamHi), { curve: false });
    f.orb(-10.4, 20.6, -5.2, 1.6, 2.4, 2.4, met(O.brassHi));
    for (const x of [-5, 5]) f.tube([[x, 16.6, 3], [x, 20.6, 3.2 + x * 0.18], [x, 24.4, -3 + x * 0.18], [x, 20, -7.4 + x * 0.18]], 1.1, HIDE.lo, { flat: 0.6 });
    // An oil can on the left hip and a bag of odd nuts on the right.
    { const [x, y] = at(-1.35, -5, 3); f.orb(x, y, -5.4, 3.8, 3.8, 5, (dx, dy, dz) => met(dz > 0.7 || dx < -0.4 ? O.copperHi : O.copper), 2.6); f.tube([[x, y, -1], [x, y - 0.6, 2], [x - 2.4, y - 1.4, 5.6]], [1.6, 0.6], met(O.copperHi)); }
    { const [x, y] = at(1.35, -4, 2.4); f.block(x, y, -3, 3.6, 4.6, 5, (X, Y, Z, e) => (Z > -0.6 ? (e < 0.8 ? met(O.brassMid) : HIDE.hi) : e < 0.8 ? HIDE.lo : leather(Y, Z, 9, 1.1)), 1.4); }
    // The buckle is a wheel.
    cog(f, 0, -18.6, -0.4, 5.4, { thick: 1.4, teeth: 11, spokes: 0, col: GOLD });
    f.orb(0, -19.4, -0.4, 2, 1.4, 2, met(O.brassWhite));
    return stand(f);
  }], ['chest', () => {
    // The chart, let down from the belt on a brass rod; it has not finished unrolling.
    const K = 1.6, f = piece(K, 9, [-31, -14], [-42, 0]);
    const y = (z) => -19.6 + (z + 2) * 0.17 - Math.max(0, -z - 26) ** 2 * 0.012;
    const S = [[-3.6, -7, 1.1], [1.8, -10.4, 0.9], [3.8, -16, 1.1], [-1.6, -19, 1.4], [-4.2, -25, 0.9], [2.6, -27.6, 1.1]], L = [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]];
    f.fill(-7.2, -30, -36, 7.2, -14, -3, (x, py, z) => {
      if (Math.abs(x) > 6.4 || z < -35 || Math.abs(py - y(z)) > 0.62) return null;
      const d = 6.4 - Math.abs(x);
      if (d < 0.8) return O.creamLo;
      for (const [u, v, r] of S) { const e = Math.hypot(x - u, z - v); if (e < r) return e < r * 0.5 ? O.creamHi : INK; }
      for (const [i, j] of L) { const [ax, az] = S[i], [bx, bz] = S[j], l = Math.hypot(bx - ax, bz - az), t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l); if (t > 0 && t < 1 && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l < 0.34) return INK; }
      const g = Math.hypot(x - 0.6, z + 17);
      if (Math.abs(g - 6) < 0.32 || Math.abs(g - 11.6) < 0.32 || (Math.abs(x - 0.6) < 0.28 && g < 14)) return O.nightHi;
      return d < 1.5 ? O.nightMid : O.cream;
    });
    f.tube([[-7.4, y(-35) - 0.4, -36], [7.4, y(-35) - 0.4, -36]], 2.5, (t, q, x, py, z) => (q < 0.3 ? O.creamLo : tone(O.creamHi, z > -36 ? 1 : 0.88)), { curve: false });
    for (const k of [-1, 1]) f.tube([[k * 7, y(-35) - 0.4, -36], [k * 8.6, y(-35) - 0.4, -36]], [1.5, 1.1], met(O.brassHi), { curve: false });
    f.tube([[-7, y(-3), -3], [7, y(-3), -3]], 1, met(O.brassHi), { curve: false });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 20], [-20, 13], [-24, 11]);
    // Stockings, gartered, and over the knee a wheel with a smaller one riding on it.
    trunk(f, -19.4, 5, prof([-19.4, 9.4], [-10, 10.4], [5, 9.8]), prof([-19.4, 10], [-10, 10.8], [5, 10.4]), prof([-19.4, 10], [-10, 11.6], [5, 10.2]), (p) => {
      const g = Math.abs(p.z + 9.6);
      return g < 1.8 ? (g > 1.1 ? met(O.brassMid) : V.mid) : wrapT(p.ang * 1.91 + 0.5, 1) < 0.16 ? O.cream : O.creamHi;
    }, { core: O.creamLo });
    f.orb(0, -5.4, 0.6, 9, 7.4, 8.6, (dx, dy, dz) => (dy > 0.1 ? null : met(Math.hypot(dx, dz) > 0.8 ? O.brassMid : O.brassLo)), 2.4);
    cog(f, 0, -13, 0.6, 9, { thick: 1.4, teeth: 13, spokes: 5, col: GOLD });
    f.orb(0, -13.4, 0.6, 2.8, 2.6, 2.8, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.5 ? starlight(0.8) : met(O.brassWhite)));
    cog(f, 12.4, -4.4, 1.4, 5.4, { to: [1, 0, 0], thick: 1.2, teeth: 10, spokes: 0, col: RED });
    f.orb(13.4, -4.4, 1.4, 1.2, 1.8, 1.8, met(O.copperHi));
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-26, 14], [-10, 8]);
    // The shoe, round in the toe; the sole under it is brass, cut across in ridges to hold a rung.
    f.fill(-9, -22, -8.4, 11, 11, 4, (x, y, z) => {
      const u = x - 1, w = y > -8 ? 8.8 : 8.8 * Math.sqrt(Math.max(0, 1 - ((-8 - y) / 12.6) ** 2)), h = y < -4 ? 1.2 + (y + 4) * 0.34 : y < 4 ? 1.2 + (y + 4) * 0.2 : 2.8;
      if (Math.abs(u) > w || z > h || (y > 5 && ((y - 5) / 5.4) ** 2 + (u / 8.9) ** 2 > 1)) return null;
      if (z < -4.8) return z < -6.6 && wrapT(y, 3.6) < 1.5 ? null : met(z > -5.7 ? O.brassHi : wrapT(y, 3.6) < 1.5 ? O.brassLo : O.brassMid);
      if (z > h - 0.9 && y > -3) return met(O.brassMid);
      // The oil. It was there when he bought them.
      const oil = Math.hypot((u - 3) / 3.8, (y + 14.4) / 3.2) + Math.sin(u * 1.4 + y) * 0.16;
      if (oil < 1) return met(oil < 0.4 ? 0x4a4460 : 0x16131e);
      return Math.abs(y + 8.6) < 0.5 && z > -4 ? HIDE.lo : tone(HIDE.hi, z < -3.6 ? 0.84 : 1);
    });
    // The tongue, a square buckle on it, and the top of the shoe.
    f.fill(-6, -14, -3, 8, -8, 8.6, (x, y, z) => { const s = -12.2 + (z + 1) * 0.12, u = Math.abs(x - 1); return u > 6 - Math.max(0, z - 6) * 0.8 || Math.abs(y - s) > 1.2 ? null : u > 5 || z > 7.6 ? met(O.brassMid) : HIDE.mid; });
    f.fill(-5, -15, -2.4, 7, -11, 6, (x, y, z) => { const s = -13.8 + (z + 1) * 0.12, u = Math.abs(x - 1), v = Math.abs(z - 2.2); if (u > 5 || v > 3.2 || Math.abs(y - s) > 0.8) return null; return u < 3.2 && v < 1.6 ? (u < 0.7 ? met(O.brassHi) : null) : met(u > 4.1 || v > 2.4 ? O.brassHi : O.brassMid); });
    trunk(f, -1, 6.4, 10.6, 11.4, 11, (p) => (p.z > 5.2 ? met(O.brassMid) : tone(HIDE.hi, 0.94)), { core: HIDE.lo });
    return stand(f);
  }]],
};

/* ------------------------------ what he works with ------------------------------ */

/** Midnight lacquer: a wire of brass let into it as it climbs, and a star here and there between the turns. */
const lacquer = (z, a) => {
  const v = wrapT(z - (a / TAU) * 13, 13);
  if (v < 1) return met(O.brassHi);
  if (v < 1.7) return V.lo;
  const s = noise(Math.floor(z / 3.4), Math.floor(a * 1.3), 0, 1, 54);
  return s > 0.86 && v > 3 && v < 11.6 && Math.abs(wrapT(z, 3.4) - 1.7) < 0.5 && Math.abs(wrapT(a * 1.3, 1) - 0.5) < 0.24 ? starlight(0.8) : v > 8 ? V.hi : V.mid;
};
/** The names of a hundred years of wheels, scratched small along (a, s), and most of them struck out. */
const names = (a, s, k) => {
  const row = Math.floor((s + 8) / 1.7), v = wrapT(s + 8, 1.7), at = a + noise(row, k, 0, 1, 55) * 9, word = Math.floor(at / 6.4), u = wrapT(at, 6.4), l = 3 + noise(word, row, k, 1, 56) * 2.6;
  if (u > l) return 0;
  if (noise(word, row, k, 1, 57) > 0.42 && Math.abs(v - 0.8) < 0.3) return 2;
  return v > 0.35 && v < 1.35 && noise(Math.floor(u / 0.62), word, row * 3 + k, 1, 58) > 0.42 ? 1 : 0;
};

const weapons = {
  // The Armillary: three rings, one inside another, round a sun, and seven worlds on wires.
  orsolenstaff() {
    const f = forge({ K: 1.6, x: [-30, 30], y: 27, z: [-34, 146] });
    f.lathe(-28, 88, prof([-28, 1.7], [-6, 2.1], [60, 2.2], [88, 2.8]), (z, a) => (z > -9 && z < 26 ? (Math.abs(wrapT(z - a * 0.48, 3) - 0.4) < 0.4 ? HIDE.lo : HIDE.mid) : lacquer(z, a)));
    f.tube([[0, 0, -27], [0, 0, -33.6]], [2.6, 0.5], met(O.brassMid), { curve: false });
    for (const [z, r, w] of [[-27, 2.3, 1.2], [-9.4, 2.2, 1.2], [26.4, 2.3, 1.2], [56, 2.4, 1.6], [84, 2.9, 1.6]]) ring(f, z, r, O.brassHi, { w });
    // The wheel it is turned by, and the fork that carries the outermost ring.
    cog(f, 0, 0, 78, 8, { to: [0, 0, 1], thick: 1.4, teeth: 14, spokes: 5, col: GOLD });
    cog(f, 8.8, 0, 73.4, 3.8, { to: [0, 0, 1], thick: 1.1, teeth: 8, spokes: 0, col: RED });
    f.tube([[0, 0, 68], [7, 0, 70.4], [8.8, 0, 76]], 0.8, met(O.copper));
    f.lathe(86, 92, prof([86, 2.8], [89, 4.4], [92, 2.6]), (z) => met(z > 89 ? O.brassHi : O.brassMid));
    const c = [0, 0, 114];
    for (const k of [-1, 1]) {
      f.tube([[0, 0, 90], [k * 10, 0, 91], [k * 20.6, 0, 99], [k * 24.6, 0, 112]], prof([0, 2.2], [0.6, 1.9], [1, 1.6]), wire);
      f.orb(k * 24.4, 0, 114, 2.6, 3, 3, (dx, dy, dz) => met(dz > 0 ? O.brassWhite : O.brassMid));
      f.tube([[k * 10, 0, 91], [k * 12.4, 0, 86.6], [k * 9, 0, 85]], [1.5, 0.7], met(O.brassHi));
    }
    // The outermost hangs in the fork, the next in that one, the last in the next, each across the one before.
    const X = [1, 0, 0], tip = (a) => [0, Math.cos(a), Math.sin(a)], W1 = tip(1.36), W2 = tip(0.42), N2 = tip(0.42 + Math.PI / 2);
    hoop(f, c, 21.4, X, W1, { w: 4.4, thick: 1.8, marks: 48, edge: 0.9 });
    hoop(f, c, 16.6, X, W2, { w: 3.6, thick: 1.7, marks: 36, edge: 0.8 });
    const U3 = [Math.cos(1.1), N2[1] * Math.sin(1.1), N2[2] * Math.sin(1.1)];
    hoop(f, c, 12, U3, W2, { w: 2.8, thick: 1.6, marks: 24, col: RED });
    for (const k of [-1, 1]) {
      f.tube([add(c, X, k * 24), add(c, X, k * 16)], 1, met(O.brassWhite), { curve: false });
      f.tube([add(c, W2, k * 17.4), add(c, W2, k * 11.6)], 1, met(O.copperHi), { curve: false });
      f.tube([add(c, U3, k * 11.6), c], 0.8, met(O.brassHi), { curve: false });
    }
    // The sun, the size of an egg and warm to the hand.
    f.orb(...c, 5.2, 5.2, 6, (dx, dy, dz, x, y, z) => sunlight(0.5 + noise(x, y, z, 2, 59) * 0.55));
    // Seven worlds: two between the inner rings, and five that hang round the outside of them from the pin at the top.
    for (const [a, e, r, s, o] of [[0.5, 0.9, 8.6, 1.8, { sea: O.ember, land: O.brassWhite, cap: O.ember, seed: 1 }], [3.5, -0.9, 8.8, 1.6, { sea: O.verdigris, land: O.verdigrisHi, seed: 2 }]]) {
      const p = [c[0] + Math.cos(a) * Math.cos(e) * r, c[1] + Math.sin(a) * Math.cos(e) * r, c[2] + Math.sin(e) * r];
      f.tube([c, p], 0.6, met(O.silverHi), { curve: false });
      world(f, ...p, s, o);
    }
    const crown = round(c, 21.4, X, W1, Math.PI / 2), pin = [0, 0, crown[2] + 6.4];
    f.tube([crown, [0, crown[1] * 0.7, crown[2] + 3.4], pin], [1.7, 1.3], met(O.brassHi));
    for (const [a, r, z, s, o, k] of [[0.5, 25, 125, 3.4, { seed: 3, band: true }], [2.1, 23, 121, 2.8, { sea: O.copper, land: O.copperHi, cap: O.brassWhite, seed: 5 }], [3.5, 24.4, 128, 3, { sea: O.cream, land: O.brassMid, seed: 7 }, 1], [4.6, 23.4, 118, 2.7, { sea: O.verdigris, land: O.verdigrisHi, seed: 9 }], [5.6, 20, 132, 2.3, { sea: 0x8a3a5a, land: 0xd88aa0, seed: 11 }]]) {
      const p = [Math.cos(a) * r, Math.sin(a) * r, z];
      f.tube([pin, [p[0] * 0.5, p[1] * 0.5, pin[2] + 1.4], [p[0] * 0.92, p[1] * 0.92, z + 7], p], 0.75, met(O.silverMid));
      world(f, ...p, s, o);
      if (k) hoop(f, p, s * 1.75, [0.94, 0, 0.34], [0, 1, 0], { w: 1.2, thick: 1.6, marks: 0, col: [0, O.brassHi, O.brassHi] });
    }
    bead(f, pin, 2.4);
    return f.done({ whole: true });
  },

  // Master Spanner: an open jaw at one end, a ring at the other, and a bar as thick as a wrist between them.
  orsolenhammer() {
    const f = forge({ K: 2.5, x: [-18, 18], y: 8, z: [-24, 74] });
    // The bar, sunk along both faces, where the names are.
    f.slab(-6, 6, 6, 48, bar(0, 6, 0, 48, 4.4, 5.4), (d, x) => (Math.abs(x) < 3.1 ? 2.3 : 3.4 - Math.max(0, 1 - d) * 0.8), (d, y, x, z, h) => {
      if (Math.abs(x) >= 3.1) return met(d < 0.9 ? O.steelHi : Math.abs(x) < 3.7 ? O.steelLo : O.steelMid);
      const n = Math.abs(y) > h - 0.5 && z > 11 && z < 43 ? names(z, x, y > 0 ? 1 : 0) : 0;
      return n === 1 ? met(O.steelHi) : n === 2 ? met(O.brassHi) : met(O.steelLo);
    });
    // The jaw, a little askew as they are, and worn bright where it bites.
    const lean = 0.26, cs = Math.cos(lean), sn = Math.sin(lean), o = 57;
    const turned = (g) => (x, z) => g(x * cs + (z - o) * sn, -x * sn + (z - o) * cs);
    const mouth = turned(poly([[-5.6, 20], [-5.6, 1.4], [-3, -3.4], [3, -3.4], [5.6, 1.4], [5.6, 20]]));
    const jaw = less(any(turned(disc(0, 0, 13)), turned(poly([[-13, 0], [-12.4, 11], [-8.4, 15.4], [8.4, 15.4], [12.4, 11], [13, 0]])), bar(0, 44, 0, 52, 5.4, 9)), mouth);
    f.slab(-18, 40, 18, 74, jaw, (d) => 4.4 - Math.max(0, 1.8 - d) * 0.9, (d, y, x, z, h) => {
      const bite = mouth(x, z);
      if (bite < 1.3) return met(bite < 0.7 ? 0xffffff : O.steelHi);
      if (d < 1) return met(O.steelHi);
      if (Math.abs(y) < h - 0.5) return met(O.steelMid);
      return met(bite < 3.4 ? O.steelMid : bite < 4.1 ? O.steelLo : noise(x, z, 0, 5, 60) > 0.7 ? O.steelMid : O.steel);
    });
    // A plate let into each cheek with the maker's wheel on it, and the screw that takes up the slack.
    for (const k of [-1, 1]) {
      const [x, z] = [sn * 8.4, o - cs * 8.4];
      cog(f, x, k * 4.4, z, 4.8, { to: [0, k, 0], thick: 1.2, teeth: 10, spokes: 0, col: GOLD });
      f.orb(x, k * 5.4, z, 1.7, 0.9, 1.7, () => starlight(0.85));
    }
    f.tube([[-7.4, 0, 43], [7.4, 0, 43]], 3.9, (t, q, x) => met(Math.min(t, 1 - t) < 0.14 ? O.brassHi : wrapT(x, 1.6) < 0.6 ? O.brassLo : O.brassMid), { curve: false });
    // Brass where the hands go, cut in diamonds so it will not turn.
    f.lathe(-11, 9, prof([-11, 3], [-1, 3.5], [9, 3]), (z, a) => met(wrapT(a * 1.2732 + z * 0.4, 1) < 0.2 || wrapT(a * 1.2732 - z * 0.4, 1) < 0.2 ? O.brassLo : O.brassMid));
    for (const z of [-11, 9]) ring(f, z, 3.4, O.brassHi, { w: 1.2 });
    // The ring at the other end, six-sided within.
    const hex = (x, z) => { const a = Math.atan2(z + 16.4, x), k = wrapT(a, Math.PI / 3) - Math.PI / 6; return Math.hypot(x, z + 16.4) * Math.cos(k) - 2.7; };
    f.slab(-7, -23, 7, -9, less(disc(0, -16.4, 5.8), hex), (d) => 2.6 - Math.max(0, 1.2 - d) * 0.8, (d, y, x, z) => met(hex(x, z) < 0.8 || d < 0.9 ? O.steelHi : O.steelMid));
    return f.done({ whole: true });
  },
};

const rings = {
  // The Smallest Orrery: a sun for a stone, and three worlds going round it on rings of their own.
  orsolenring: () => finger((a, r, z) => {
    const e = Math.abs(z);
    if (r > 15.2 && Math.abs(a) > 0.5 && e < 2.6) return wrapT(a * 5.4, 1) < 0.16 ? met(O.brassLo) : wrapT(a * 5.4 + 0.5, 1) < 0.14 ? starlight(0.7) : V.mid;
    return met(e > 3 ? O.brassHi : O.brassMid);
  }, (f) => {
    const c = [0, 31, 0], X = [1, 0, 0];
    f.orb(0, 15.6, 0, 6.4, 2.4, 5, (dx, dy) => met(dy > 0.3 ? O.brassHi : O.brassMid), 3);
    cog(f, 0, 18, 0, 6, { to: [0, 1, 0], thick: 0.9, teeth: 12, spokes: 0, col: GOLD });
    for (const k of [-1, 1]) f.tube([[k * 4, 17, 0], [k * 11, 18.4, 0], [k * 15.4, 24, 0], [k * 15.4, 31, 0]], [1.6, 1.2], wire);
    f.tube([[0, 17, 0], [0, 28, 0]], [1.6, 1], met(O.brassWhite), { curve: false });
    f.orb(...c, 4.4, 4.4, 4.4, (dx, dy, dz, x, y, z) => sunlight(0.5 + noise(x, y, z, 1.6, 61) * 0.55));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; f.tube([[Math.cos(a) * 4, 31 + Math.sin(a) * 4, 0], [Math.cos(a) * 6.4, 31 + Math.sin(a) * 6.4, 0]], [1, 0.3], () => sunlight(0.4), { curve: false }); }
    [[8.4, 0.35, 2.4, 2.3, { sea: O.ember, land: O.brassWhite, cap: O.ember, seed: 1 }], [11, -0.5, 0.5, 2.7, { seed: 3, band: true }], [14, 1.2, 4, 2.4, { sea: O.verdigris, land: O.verdigrisHi, seed: 9 }]].forEach(([r, e, a, s, o], i) => {
      const W = [0, Math.sin(e), Math.cos(e)];
      hoop(f, c, r, X, W, { w: 1.6, thick: 1.2, marks: 0, col: [0, i & 1 ? O.brassHi : O.brassMid, O.brassHi], edge: 0.2 });
      world(f, ...round(c, r, X, W, a), s, o);
    });
    f.tube([[-15.6, 31, 0], [15.6, 31, 0]], 0.75, met(O.brassHi), { curve: false });
    for (const k of [-1, 1]) f.orb(k * 15.8, 31, 0, 1.8, 1.8, 1.8, (dx, dy) => met(dy > 0 ? O.brassWhite : O.brassMid));
  }, { r1: (a) => 16 + Math.max(0, 1 - Math.abs(a) / 0.6) * 0.8, half: (a) => 3.6 + Math.max(0, 1 - Math.abs(a) / 0.9) * 1.6, high: 51, wide: 20 }),
};

export const starwright = {
  regalia: { starwrightset: vestments },
  under: { starwrightset: { helm: () => V.mid, body: () => V.mid, arm: () => V.mid, legs: () => V.lo, boots: () => O.creamHi, open: true } },
  cover: { starwrightset: { skin: () => V.mid, belt: (x, y, z, b) => (b ? O.brassHi : HIDE.mid) } },
  weapons,
  rings,
  trails: { orsolenhammer: { b: [0, 0, 0.6], t: [0, 0, 1.06], col: O.brassHi, hot: 0xfff4d0 } },
};
