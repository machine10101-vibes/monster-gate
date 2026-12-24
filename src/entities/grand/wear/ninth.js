import { forge, lit, met, tone, blend, lerp, ease, prof, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, fingers, stand } from '../../regalia.js';
import { O, cog, coil, noise, plate, rivet, step, wrapT } from '../orreryKit.js';

/**
 * What is made of Regulon, the Clockwork Lion of the Starfall Orrery, and what he leaves (src/data/orreryGear.js): the
 * Ninth Lion Leathers, his eye tooth on a hilt, and his mane. Tawny plush piped with gold, brass quills in rings, blue
 * springs, and a round window with the wheels going behind it.
 */
const TAU = Math.PI * 2;
const { abs, atan2, cos, hypot, max, min, sin, sqrt } = Math;

const PLUSH = [0x6e4018, 0x98602a, 0xbd7f38, 0xd69c50, 0xe9bc74];
const PALE = [0xa87a48, 0xc89c68, 0xe2bf8c, 0xf2dcb2, 0xfbeed2];
const STRAP = { lo: 0x2a160c, hide: 0x4a2816, hi: 0x74452a };
const IVORY = [0xbfa878, 0xe2d2a8, 0xf4ebd2, 0xfffaf0];
/** Plush: a broad nap, brushed one way. `u` across it, `v` up it. */
const plush = (u, v, seed = 0, k = 0, ramp = PLUSH) => { const n = noise(u + v * 0.2, v * 0.5, seed, 6.6, 71); return ramp[max(0, min(4, 2 + k + (n > 0.78 ? 1 : n < 0.15 ? -1 : 0)))]; };
const pale = (u, v, seed = 0, k = 0) => plush(u, v, seed + 9, k, PALE);
const gold = (x, y, z, k = 1) => met(tone(noise(x, y, z, 5.6, 72) > 0.72 ? O.brassMid : O.brass, k));
const piping = met(O.brassHi);
const strap = (v, w) => (abs(v) > w - 0.55 ? STRAP.lo : STRAP.hide);
/** The light behind his windows and his eyes: 0 at its edge, 1 in the middle. */
const amber = (h) => lit(h > 0.74 ? 0xfff0b8 : h > 0.44 ? 0xffc850 : h > 0.18 ? 0xffa02c : 0xc8641a);
/** The metals of a quill from its root to its tip, in brass and in copper. */
const BRASS = [O.brassLo, O.brassDim, O.brass, O.brassMid, O.brassHi, O.brassWhite], COPPER = [0x4a2010, 0x7c3c1a, O.copper, 0xc4743c, O.copperHi, O.brassHi];
const shaft = (t, side, ramp = BRASS) => met(ramp[min(5, (t < 0.12 ? 0 : t < 0.42 ? 2 : t < 0.8 ? 3 : 4) + (side > 0 ? 1 : 0))]);
/** One quill of the mane along points, broad as a blade in the middle and thin through y. */
const quill = (f, pts, w, ramp = BRASS, flat = 0.5) => f.tube(pts, prof([0, w * 0.62], [0.36, w], [0.74, w * 0.72], [1, 0.32]), (t, q, x, y, z, side) => shaft(t, side, ramp), { flat });
/** A star of eight points in blue enamel, rimmed with brass, facing `to`. */
const badge = (f, x, y, z, r, to, thick = 1.2) => plate(f, x, y, z, r, thick, to, (u, v, q, d, a) => {
  if (d > r * 0.8) return met(d > r * 0.92 ? O.brassMid : O.brassHi);
  if (q > 0.55 && d > r * 0.24) return d < r * (0.2 + 0.52 * abs(cos(a * 4)) ** 3) ? met(O.brassHi) : null;
  return d < r * 0.24 ? met(O.brassWhite) : d < r * (0.2 + 0.52 * abs(cos(a * 4)) ** 3) ? met(O.brassMid) : O.night;
});
/** A buckle on a strap, square and open, facing `to` along y. */
const buckle = (f, x, y, z, w, h) => f.block(x, y, z, w, 1.1, h, (a, b, c) => (max(abs(a - x) / w, abs(c - z) / h) > 0.56 ? met(O.brassHi) : STRAP.lo), 0.6);

/** Nine, as it stands on the dial on his brow. */
const IX = ['X.X.X', 'X.X.X', 'X..X.', 'X.X.X', 'X.X.X'];

/**
 * His face in brass, looking out along +x with its middle at (x, y, z): a mask of a lion with a ring in its mouth. `s`
 * is its half breadth.
 */
function mask(f, x, y, z, s) {
  const n = 14;
  // The mane round it, a ray to every quill.
  f.fill(x - 2, y - s * 1.7, z - s * 1.7, x + 1.6, y + s * 1.7, z + s * 1.7, (px, py, pz) => {
    const u = (py - y) / s, v = (pz - z) / s, r = hypot(u, v), a = atan2(u, v);
    const q = abs(wrapT((a / TAU) * n + 0.5, 1) - 0.5) * 2, edge = 1.06 + (1 - q) * 0.56;
    if (r > edge) return null;
    return px > x + 1.4 - r * 0.6 ? null : met(q > 0.8 ? O.brassLo : r > edge - 0.12 ? O.brassHi : wrapT((a / TAU) * n, 1) > 0.5 ? O.copperHi : O.copper);
  });
  f.fill(x - 2, y - s * 1.1, z - s * 1.1, x + s, y + s * 1.1, z + s * 1.1, (px, py, pz) => {
    const u = (py - y) / s, v = (pz - z) / s, au = abs(u), r = hypot(u * 1.06, v * 0.98);
    if (r > 1) return null;
    // How far the face stands out: cheeks, brow, muzzle.
    const m = hypot(u / 0.46, (v + 0.34) / 0.36);
    let h = 0.42 * sqrt(1 - r * r);
    if (m < 1) h += 0.34 * sqrt(1 - m * m);
    if (abs(v - 0.34 - au * 0.16) < 0.13 && au > 0.12 && au < 0.8) h += 0.16;
    if (au < 0.17 && v > -0.3 && v < 0.4) h += 0.16 - v * 0.2;
    const d = (px - x) / s;
    if (d > h) return null;
    if (hypot((au - 0.42) / 0.19, (v - 0.12) / 0.13) < 1) return amber(0.6);
    if (au < 0.2 && v < -0.02 && v > -0.24 && m < 1.4) return met(O.brassLo);
    if (au < 0.4 && abs(v + 0.6 - au * 0.2) < 0.06) return met(O.brassLo);
    return met(m < 1 ? O.brassHi : v > 0.2 && h > 0.5 ? O.brassHi : r > 0.86 ? O.brass : O.brassMid);
  });
  const loop = [];
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; loop.push([x + s * 0.72 + cos(a) * 0.3, y + sin(a) * s * 0.52, z - s * 1.02 + cos(a) * s * 0.52]); }
  f.tube(loop, s * 0.13, (t, q, a, b, c, side) => met(side > 0 ? O.brassWhite : O.brassHi), { curve: false });
}

/* ------------------------------ the Ninth Lion Leathers ------------------------------ */

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-31, 31], [-29, 26], [-8, 45]);
    // The mane, in two rings from cheek to cheek over the crown: a long dark one lying back, a bright one round the face.
    const mane = (n, wide, y0, y1, r0, len, w, ramp, turn = 0) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + turn) / (n - 1) - 0.5) * wide, l = len * (1 - 0.3 * (abs(a) / (wide / 2)) ** 3) * (i & 1 ? 0.9 : 1), c = cos(a), s = sin(a);
        const at = (r, y) => [s * r, y, 14 + c * r * (c > 0 ? 1.06 : 0.9)];
        quill(f, [at(r0, y0), at(r0 + l * 0.42, lerp(y0, y1, 0.2)), at(r0 + l * 0.78, lerp(y0, y1, 0.56)), at(r0 + l, y1)], w, ramp);
      }
    };
    mane(15, 3.9, 5, 18, 11.6, 19, 2.9, COPPER);
    mane(14, 3.62, 2, 11.4, 11.6, 16, 2.7, BRASS);
    mane(13, 3.5, -3, 3, 12, 9.4, 2.4, BRASS);
    // The cowl, open over the face, its edge piped.
    f.fill(-16, -17, -7, 16, 17, 34, (x, y, z) => {
      const b = y < 0 ? 14.6 : 15, k = z > 19 ? sqrt(max(0, 1 - ((z - 19) / 13.6) ** 2.2)) : z < 3 ? 1 + (3 - z) * 0.018 : 1;
      const q = ((abs(x) / (13.6 * k)) ** 2.2 + (abs(y) / (b * k)) ** 2.2) ** (1 / 2.2);
      if (q > 1 || k <= 0.02) return null;
      const u = atan2(x, -y) * 14, ax = abs(x);
      if (y < 0) {
        const o = hypot(ax / 9.8, (z - 7.6) / (z < 7.6 ? 11 : 9.6));
        if (o < 1) return y < -1 ? 0 : PLUSH[0];
        if (o < 1.13) return piping;
      }
      if (q < 0.86) return PLUSH[0];
      if (z < -5.6) return piping;
      if (y > 0 && ax < 0.8) return piping;
      return plush(u, z, 1, y > 4 || z < 4 ? -1 : 0);
    });
    // His brow over it: the muzzle for a peak, the lip drawn back off the teeth.
    f.orb(0, -6, 23.6, 12.6, 11.4, 9.6, (dx, dy, dz, x, y, z) => (dy > 0.5 ? null : plush(x, z, 2, dz > 0.4 ? 1 : 0)), 2.3);
    f.fill(-10, -28, 14, 10, -6, 28, (x, y, z) => {
      const ax = abs(x), t = (-8 - y) / 17.4;
      if (t < 0 || t > 1) return null;
      const w = lerp(9.4, 6.4, t) * sqrt(1 - max(0, (t - 0.72) / 0.3) ** 2.4), top = lerp(26, 21.6, t) - (ax / w) ** 2.4 * 2.6, foot = 16.4 - (t > 0.5 ? 0 : (0.5 - t) * 2);
      if (ax > w || z > top || z < foot) return null;
      if (z < foot + 1.4 && ax < w - 1.5) return 0x6a2018;
      if (z < foot + 0.9) return 0x3a1a12;
      return z < foot + 5 && t > 0.36 ? (ax < 0.5 && t > 0.8 ? 0x4a2618 : pale(x + t * 9, z, 1, z > foot + 3 ? 1 : 0)) : plush(x, y, 3, ax < 2.6 ? 1 : 0);
    });
    f.orb(0, -25, 21.4, 3.2, 2, 1.9, (dx, dy, dz) => (dz > 0.2 ? 0x6a3a28 : 0x2c1410), 2.4);
    for (const k of [-1, 1]) {
      for (const [z, y] of [[19.6, -23.4], [18, -22.4], [19.4, -20.8]]) f.orb(k * 6, y, z, 0.8, 0.8, 0.7, PALE[0]);
      f.tube([[k * 5.2, -22, 17], [k * 5.5, -23, 13.6], [k * 5.2, -22.4, 10.4]], [1.55, 0.4], (t) => IVORY[t < 0.2 ? 1 : t < 0.6 ? 2 : 3]);
      for (const [x, y, l] of [[6.8, -18.6, 3.6], [7.6, -15.6, 3.2], [8.3, -12.6, 2.8]]) f.tube([[k * x, y, 16.6], [k * x, y - 0.3, 16.6 - l]], [1.15, 0.35], IVORY[2]);
      // An eye on either side of the nose, amber with a slit, and a heavy brow of brass over it.
      f.orb(k * 6.2, -15.6, 25.4, 3.3, 3, 2.7, 0x2c160c);
      f.orb(k * 6.3, -16.4, 25.4, 2.5, 3, 1.9, (dx, dy, dz) => (abs(dx) < 0.22 ? 0x1a0c06 : amber(1 - hypot(dx, dz) * 0.7)));
      f.tube([[k * 0.6, -17.6, 26.4], [k * 5.6, -17.2, 29], [k * 10.4, -13.4, 28.4], [k * 13, -8.6, 25]], prof([0, 1.7], [0.5, 2], [1, 1]), (t, q, x, y, z, side) => met(side * k < 0 ? O.brassHi : O.brassMid));
      // The hinge of his jaw.
      plate(f, k * 13.6, -5, 15.4, 3.2, 1.6, [k, 0, 0], (u, v, q, d) => met(d < 1.1 ? O.brassLo : d > 2.4 ? O.brassMid : O.brassHi));
      // Round ears, lined with cream.
      plate(f, k * 10.6, -3.6, 33.4, 5, 1.7, [0, -1, 0], (u, v, q, d) => (d > 3.7 ? (q > -0.3 ? piping : PLUSH[2]) : q > 0.3 ? null : q > -0.4 ? PALE[d < 2 ? 0 : 1] : PLUSH[1]));
    }
    // The dial on his brow, leaning back, and the hour on it.
    const L = 0.62, N = [-cos(L), sin(L)], Up = [sin(L), cos(L)];
    f.fill(-6, -20, 25, 6, -4, 41, (x, y, z) => {
      const dy = y + 12.6, dz = z - 32.6, n = dy * N[0] + dz * N[1], v = dy * Up[0] + dz * Up[1], e = min(5.2 - abs(x), 4.9 - abs(v));
      if (e < 0 || n > 1.4 || n < -3) return null;
      if (e < 1.1) return piping;
      if (n > 0.8) return null;
      return IX[2 - Math.round(v / 1.34)]?.[2 + Math.round(x / 1.34)] === 'X' ? met(O.brassWhite) : O.night;
    });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, [-31, 31], [-28, 30], [-20, 52]);
    const fore = prof([0, 14.8], [10, 13.8], [24, 16], [33, 14.4], [38, 11.2]);
    trunk(f, 0, 38, prof([0, 16.4], [10, 15.6], [24, 17.4], [34, 17], [38, 13.4]), fore, prof([0, 14.8], [11, 13.6], [26, 14.6], [38, 11.2]), (p) => {
      const ax = abs(p.u), z = p.z;
      if (z < 7.6) return abs(z - 3.8) > 3 ? STRAP.lo : wrapT(p.u + 2.5, 5) < 1.3 && abs(z - 3.8) < 0.9 ? met(O.brassHi) : STRAP.hide;
      // The hole behind the window.
      if (p.front && hypot(p.x, z - 25.4) < 8.4) return p.d < 4.6 ? null : amber(0.3);
      // Seams piped with gold: down from the arms to the belt, and round the back.
      if (abs(ax - 11 - max(0, z - 20) * 0.2) < 0.55) return piping;
      if (ax > 15.4 && ax < 20) { const v = wrapT(z, 4) / 4, w = (ax - 15.4) / 4.6; return abs(v - w) < 0.12 || abs(v - 1 + w) < 0.12 ? met(O.brassHi) : STRAP.hide; }
      if (abs(ax - 15) < 0.5 || abs(ax - 20.4) < 0.5) return STRAP.lo;
      if (!p.front) return ax < 0.6 ? piping : plush(p.u, z, 4, ax < 5 ? -1 : 0);
      // Laced in brass wire over a cream front.
      if (ax < 3 && z < 17.6) { const v = wrapT(z - 7.6, 3.4) / 3.4, w = (p.u + 3) / 6; return abs(v - w) < 0.15 || abs(v - 1 + w) < 0.15 ? met(O.brassHi) : PALE[1]; }
      if (ax < 3.9 && z < 17.6) return STRAP.lo;
      return ax < 10.6 - max(0, z - 16) * 0.1 ? pale(p.u, z, 2, 0) : plush(p.u, z, 5, 0);
    }, { core: PLUSH[0] });
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) rivet(f, k * 3.6, -fore(9.4 + i * 2.5) - 0.2, 9.4 + i * 2.5, 0.95);
    // The collar: quills in two rows, up off the neck and laid back over the shoulders.
    const ruff = (n, a0, l, up, w, ramp) => {
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / (n - 1)) * (TAU - a0 * 2), s = sin(a), c = -cos(a), b = max(0, c), r = l * (i & 1 ? 0.88 : 1) * (1 - b * 0.34);
        quill(f, [[s * 9.4, c * 9, 38.4 + up], [s * 14, c * 13, 46.2 + up - b * 4], [s * (14 + r * 0.55), c * (13 + r * 0.4), 48 + up - b * 7], [s * (14 + r), c * (13 + r * 0.6), 46.4 + up - b * 12]], w, ramp, 0.8);
      }
    };
    ruff(16, 0.92, 17.6, 0, 2.5, COPPER);
    ruff(15, 0.98, 12.8, 1.8, 2.3, BRASS);
    f.lathe(34, 43, prof([34, 13], [38, 11.2], [43, 10.8]), (z, a, q) => (q < 0.76 ? null : z > 41.8 ? piping : plush(a * 11, z, 6, -1)));
    // The skirts of the jerkin, cut in points, piped, open in front.
    trunk(f, -15, 1, (z) => 16.6 - z * 0.12, (z) => 15 - z * 0.12, (z) => 15 - z * 0.12, (p) => {
      const w = 11.6, q = abs(wrapT(p.u, w) - w / 2) / (w / 2), foot = -13.4 + q ** 1.6 * 7.4;
      if (p.z < foot || (p.front && abs(p.u) < 2.6 + p.z * -0.14)) return null;
      return p.z < foot + 1.4 || (p.front && abs(p.u) < 3.8 + p.z * -0.14) ? piping : plush(p.u, p.z, 7, p.z < -6 ? -1 : 0);
    }, { inner: 1.6 });
    badge(f, 0, -16, 3.8, 5.4, [0, -1, 0], 1.8);
    return stand(f);
  }], ['chest', () => {
    // The window at the breastbone, cut finer than the coat it is set in: a rim with the hours on it and a train of three.
    const f = piece(2.3, [-12, 12], [-21, -9], [13, 38]);
    const z = 25.4;
    plate(f, 0, -16.4, z, 10.2, 2.4, [0, -1, 0], (u, v, q, d, a) => {
      if (d < 7.8) return null;
      if (d > 9.5 || d < 8.4) return q > 0.55 ? null : met(O.brassMid);
      return q > 0.5 && wrapT((a / TAU) * 12 + 0.5, 1) > 0.36 && wrapT((a / TAU) * 12 + 0.5, 1) < 0.64 ? met(O.brassWhite) : met(q > 0.5 ? O.brassHi : O.brass);
    });
    plate(f, 0, -11.6, z, 8.4, 1.4, [0, -1, 0], (u, v, q, d) => (d > 6.9 ? amber(0.5) : d > 6.2 ? amber(0.1) : 0x2a1430));
    const steelCol = [O.steelLo, O.blued, O.bluedHi], copperCol = [O.copperLo, O.copper, O.copperHi];
    cog(f, -2.2, -13.8, z - 1.5, 5.5, { thick: 0.9, teeth: 13, spokes: 5, hub: 0.24, col: [O.brass, O.brassMid, O.brassHi] });
    cog(f, 4.1, -14.8, z + 3.5, 3.9, { thick: 0.9, teeth: 10, spokes: 4, hub: 0.3, col: copperCol, turn: 0.3 });
    cog(f, 3.7, -14.8, z - 4.3, 3, { thick: 0.9, teeth: 8, spokes: 0, hub: 0.36, col: steelCol });
    // The pins they turn on, each with a bright jewel to it.
    for (const [x, dz, r, c] of [[-2.2, -1.5, 1.2, lit(0xffa02c)], [4.1, 3.5, 0.9, met(O.brassWhite)], [3.7, -4.3, 0.8, met(O.brassWhite)]]) f.tube([[x, -10.8, z + dz], [x, -16.2, z + dz]], r, (t) => (t > 0.8 ? c : met(O.brassDim)), { curve: false });
    return stand(f);
  }], ['back', () => {
    // The key he was wound with.
    const f = piece(GRAIN.body, 15, [8, 30], [8, 42]);
    f.tube([[0, 11, 24], [0, 24, 24]], 2.2, (t) => met(wrapT(t * 4, 1) < 0.24 ? O.brassLo : O.brassMid), { curve: false });
    plate(f, 0, 14.4, 24, 5.4, 1.4, [0, 1, 0], (u, v, q, d) => met(d > 4.2 ? O.brassHi : O.brass));
    f.fill(-15, 22, 14, 15, 26.4, 34, (x, y, z) => {
      // Two broad wings, drawn in to the stem, with a slot in each.
      const ax = abs(x), d = min(hypot((ax - 7.6) / 6.8, (z - 24.4) / 8.4) - 1, max((ax - 7) / 6, (abs(z - 24) - 2.8) / 6)), hole = hypot((ax - 8.6) / 2.6, (z - 24.6) / 4.2);
      if (d > 0 || hole < 1 || abs(y - 24.2) > 1.5) return null;
      return met(d > -0.15 || hole < 1.36 ? O.brassHi : O.brassMid);
    });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-14, 19], [-17, 18], [-17, 16]);
    f.lathe(-16.4, -3, prof([-16.4, 11], [-3, 12.4]), (z, a, q, x) => (x < -9 ? null : z < -15.2 ? piping : plush(a * 11, z, 8, -1)), { cx: 1, cy: 1 });
    // A cap of plush, cut in scallops, one lapped under another.
    for (const [z0, r, k, turn] of [[-10.8, 13.2, -1, 0.5], [-6, 13.9, 0, 0]]) f.orb(1.4, 1, 1, r, r - 0.4, 11.2, (dx, dy, dz, x, y, z) => {
      const a = atan2(dy, dx), foot = z0 + abs(wrapT(a * 1.2732 + turn, 1) - 0.5) * 7;
      if (z < foot || x < -8.6) return null;
      return z < foot + 1.3 ? piping : plush(a * 13, z, 9 + k, k + (dz > 0.62 ? 1 : 0));
    }, 2.3);
    return stand(f);
  }], ['shoulder', () => {
    const f = piece(1.7, [11, 24], [-12, 13], [-11, 14]);
    mask(f, 14.2, 0.6, 1.4, 6.6);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 18, [-16, 18], [-17, 10]);
    f.lathe(-15.4, 0.4, prof([-15.4, 10.2], [-13.4, 9.6], [-6, 9], [0.4, 9.6]), (z, a) => (z < -14.2 || abs(z + 12.4) < 0.5 ? piping : z < -12.4 ? STRAP.hide : plush(a * 9, z, 10, -1)), { cy: 1 });
    // Quills laid up the arm, two rows, their points standing off the elbow.
    const row = (n, z0, z1, r0, r1, ramp, turn) => f.lathe(z0, z1, (z) => lerp(r0, r1, ((z - z0) / (z1 - z0)) ** 2), (z, a, q) => {
      const t = (z - z0) / (z1 - z0), s = wrapT((a / TAU) * n + turn, 1) - 0.5, w = 0.47 * min(1, (1 - t) * 1.7) ** 0.8;
      if (q * lerp(r0, r1, t * t) < lerp(r0, r1, t * t) - 1.3 || abs(s) > w) return null;
      return abs(s) > w - 0.07 && t < 0.72 ? met(ramp[0]) : shaft(t, abs(s) < 0.1 ? 1 : 0, ramp);
    }, { cy: 1 });
    row(8, -12, 8.6, 10, 15, COPPER, 0.5);
    row(8, -12.4, 3.6, 10.6, 14, BRASS, 0);
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, [-12, 21], [-11, 14], [-21, 3]);
    fingers(f, (t, i, e) => (t > 0.8 ? STRAP.hide : wrapT(t * 4 + 0.1, 1) < 0.12 ? PLUSH[0] : PLUSH[e < 0.4 ? 3 : 2]));
    f.lathe(-7.4, 0.6, prof([-7.4, 7.4], [-4, 8.6], [0.6, 8.6]), (z, a, q, x) => (x < 1.4 ? null : z > -0.6 ? piping : plush(x, a * 8, 12, 0)), { cy: 1 });
    // The bar across the knuckles, and four claws hinged on it.
    f.tube([[10.4, -7.6, -4.4], [10.8, 1.2, -4.4], [10.4, 10, -4.4]], 1.7, (t) => met(wrapT(t * 8 + 0.5, 1) < 0.2 ? O.brassLo : O.brassHi));
    for (let i = 0; i < 4; i++) {
      const y = -5.2 + i * 4.3;
      f.tube([[10.6, y, -4.6], [15.8, y, -7.4], [17.4, y, -12.6], [15.2, y, -18.6]], prof([0, 2], [0.3, 1.8], [1, 0.4]), (t, q, x, py, z, side) => met(t > 0.76 ? O.brassWhite : side > 0 ? O.brassHi : O.brassMid), { flat: 0.8 });
    }
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-13, 17], [-17, 13], [-30, 2]);
    f.lathe(-28, -2, prof([-28, 9.6], [-2, 10.8]), (z, a) => (abs(wrapT(a / TAU, 1) - 0.02) < 0.016 ? piping : plush(a * 10, z, 13, a > 0.6 && a < 2.6 ? -1 : 0)), { cx: 1, cy: 0.8 });
    // The greave: brass, beaten in the pattern of a quill, on two straps.
    for (const z of [-9.6, -20.4]) {
      f.lathe(z - 1.6, z + 1.6, 11.4, (q) => strap(q - z, 1.6), { cx: 1, cy: 0.8 });
      buckle(f, 5, 11.6, z, 2.2, 2.4);
    }
    f.fill(-9, -18, -28, 13, 2, 1, (x, y, z) => {
      const u = x - 1.6, au = abs(u), t = (z + 27) / 27, w = prof([0, 1], [0.22, 5], [0.66, 7.8], [0.9, 7], [1, 4.4])(t), c = -11.6 + (u / 9) ** 2 * 6, r = max(0, 1 - au / 2) * 1.2;
      if (t < 0 || t > 1 || au > w || y < c - r - 1 || y > c + 1.2) return null;
      if (w - au < 1.2 || t > 0.96) return met(O.brassHi);
      if (au < 0.8) return met(O.brassWhite);
      return wrapT(z - au * 1.2, 6.8) < 0.9 ? met(O.brassDim) : met(O.brassMid);
    });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 16], [-19, 12], [-24, 10]);
    f.lathe(-23, -3, prof([-23, 8.9], [-13, 9.8], [-3, 9.4]), (z, a) => {
      const p = 9.4, u = (a / TAU) * p * 2, k = min(wrapT(z - u, p), wrapT(z + u, p));
      return k < 1.3 ? (k < 0.4 ? STRAP.lo : STRAP.hide) : plush(a * 9.4, z, 14, a > 0.6 && a < 2.6 ? -1 : 0);
    }, { cx: 1, cy: 0.6 });
    f.orb(1, -4.4, 0.6, 9, 7.6, 8, (dx, dy, dz, x, y, z) => (abs(dz) > 0.8 ? piping : plush(x, z, 15, 1)), 2.3);
    badge(f, 1, -12.4, 0.8, 5.8, [0, -1, 0], 1.6);
    return stand(f);
  }], ['chest', () => {
    // The tail, off the back of the belt.
    const f = piece(GRAIN.body, [-8, 20], [8, 34], [-46, 10]);
    const line = [[0, 13, 3.6], [0.6, 20, 0], [3, 23.4, -9], [6.4, 22.4, -19], [10, 22, -28]];
    f.tube(line, [2.8, 2.1], (t, q, x, y, z) => (wrapT(t * 4 + 0.5, 1) < 0.12 ? piping : plush(x + y, z, 16, 0)));
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * TAU, r = i === 8 ? 0 : 3.6, c = cos(a) * r, s = sin(a) * r;
      f.tube([[9.4, 22, -26], [11.4 + c, 22.4 + s, -33.4], [13 + c * 0.5, 23.4 + s * 0.5, -43 + (i & 1) * 2]], prof([0, 1.5], [0.4, 2.1], [1, 0.4]), (t, q, x, y, z, side) => (t < 0.5 ? PLUSH[i & 1 ? 0 : 1] : shaft(t, side, i & 1 ? COPPER : BRASS)));
    }
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-29, 22], [-9, 13]);
    // A paw: plush over the instep, four cream toes, a brass claw out of each.
    f.fill(-10, -14, -8.2, 12, 11, 5, (x, y, z) => {
      const u = x - 1, h = 4 - max(0, -y - 2) * 0.24, w = 9.6 - max(0, z) * 0.1;
      const q = (abs(u) / w) ** 3 + (y > 3 ? ((y - 3) / 7.6) ** 2.6 : 0);
      if (q > 1 || z > h - (abs(u) / w) ** 4 * 3) return null;
      return z < -7 ? STRAP.lo : z < -6 ? piping : plush(u * 1.4, y - z, 17, z > 1 ? 1 : 0);
    });
    for (let i = 0; i < 4; i++) {
      const k = i - 1.5, x = 1 + k * 4.9, y = -14.6 + abs(k) * 1.6;
      f.orb(x, y, -4, 2.9, 5.6, 4.1, (dx, dy, dz, px, py, z) => (z < -7 ? STRAP.lo : pale(px, py, 3 + i, dz > 0.3 ? 1 : 0)), 2.3);
      f.tube([[x, y - 3.6, -2.4], [x + k * 0.3, y - 8, -1.8], [x + k * 0.4, y - 11, -6.6]], prof([0, 1.7], [0.4, 1.6], [1, 0.35]), (t, q, a, b, c, side) => met(t > 0.72 ? O.brassWhite : side > 0 ? O.brassHi : O.brassMid));
    }
    f.lathe(2, 7.4, prof([2, 10.8], [4.6, 11.6], [7.4, 10.4]), (z, a) => (z < 3.2 || z > 6.4 ? piping : wrapT(a * 1.2732, 1) < 0.14 ? met(O.brassLo) : gold(a * 10, 0, z)), { cx: 1 });
    // The coil of the Ninth Spring behind the heel, between two caps.
    coil(f, [[1, 15, -6.4], [1, 15.6, 10]], 3.6, 4.2, 1.15, (t, q, side) => met(side > 0 ? O.bluedHi : wrapT(t * 4.2, 1) < 0.5 ? O.blued : 0x3c62b4));
    for (const [z, h] of [[-7, 1.3], [10.4, 1.2]]) f.lathe(z - h, z + h, 5, (q, a, k) => met(k > 0.8 ? O.brassHi : O.brassMid), { cx: 1, cy: 15.2 });
    f.tube([[1, 9, -6], [1, 13, -7]], 2, met(O.brass)); f.tube([[1, 8, 5], [1, 12, 9.4], [1, 15, 10.4]], 1.7, met(O.brass));
    return stand(f);
  }]],
};

/* ------------------------------ Regulon's Fang ------------------------------ */

const weapons = {
  // His great eye tooth: white enamel over brass, hinged in a jaw of gold, a train of wheels up the back of it.
  regulongreatsword() {
    const f = forge({ K: 2, x: [-25, 25], y: 10, z: [-36, 128] });
    const path = [[-2, 14], [3, 42], [4.6, 70], [1, 98], [-9, 124]];
    const L = prof([0, 7.6], [0.2, 7.2], [0.55, 6.2], [0.85, 3.4], [1, 0]), R = prof([0, 8.4], [0.2, 8.6], [0.55, 7.6], [0.85, 4.6], [1, 0]);
    f.blade({ path, l: L, r: R, h: (t) => lerp(3.2, 1.5, t), bevel: 4.4, grind: 0.7 }, (p) => {
      const back = p.s + p.w;
      // The core shows along the back, and where the enamel has crazed at the root.
      if (back < 2.6 && p.t < 0.9) return met(back < 0.9 ? O.brassHi : back > 2 ? O.brassLo : O.brass);
      if (p.t < 0.05) return met(O.brassHi);
      if (p.t < 0.065) return met(O.brassLo);
      if (p.side > 0 && p.d < 1.1) return 0xffffff;
      if (p.side > 0 && p.d < 1.7) return IVORY[0];
      const n = p.t < 0.16 ? 1 : 2;
      if (p.t > 0.08 && p.t < 0.84 && abs(p.u - 0.1) < 0.07) return IVORY[1];
      return p.side > 0 ? IVORY[min(3, n + 1)] : IVORY[n];
    });
    // The train: each wheel turns the next, smaller and smaller to the point.
    const spots = [];
    for (let a = 0.17, r = 5.9, i = 0; i < 9 && a < 0.86; i++) { spots.push([a, r, i]); a += (r * 2 - 0.9) / 112; r *= 0.9; }
    const T = (t) => { const i = min(3, Math.floor(t * 4)), k = t * 4 - i, a = path[i], b = path[i + 1]; return [lerp(a[0], b[0], ease(0, 1, k) * 0.4 + k * 0.6), lerp(a[1], b[1], k)]; };
    for (const [t, r, i] of spots) {
      const [x, z] = T(t), at = x - L(t) - r * 0.16;
      cog(f, at, 0, z, r, { to: [0, 1, 0], thick: lerp(4.2, 2.4, t), teeth: Math.round(r * 2.3), spokes: 0, hub: 0.32, turn: i * 0.4, col: i % 3 === 1 ? [O.copperLo, O.copper, O.copperHi] : i % 3 === 2 ? [O.steelLo, O.blued, O.bluedHi] : [O.brassLo, O.brass, O.brassHi] });
      f.tube([[at, -lerp(4.8, 2.9, t), z], [at, lerp(4.8, 2.9, t), z]], r * 0.17, met(O.brassWhite), { curve: false });
    }
    // The jaw: gold, drawn back at the corners, four small teeth standing in it, the great one hinged in the middle. It
    // starts above z 4.6, clear of the fist under it.
    f.tube([[-21, 0, 19.4], [-17.4, 0, 11.8], [-8, 0, 9.6], [0, 0, 10.6], [8, 0, 9.6], [17.4, 0, 11.8], [21, 0, 19.4]], prof([0, 1.2], [0.14, 3.2], [0.5, 4.4], [0.86, 3.2], [1, 1.2]), (t, q, x, y, z, side) => met(side > 0 ? O.brassMid : O.brassHi), { flat: 1.05 });
    for (const k of [-1, 1]) for (const [x, h, r] of [[10.6, 14.6, 3], [16.4, 10.4, 2.4]]) {
      f.tube([[k * x, 0, 11.8], [k * (x + 0.8), 0, 11.8 + h * 0.6], [k * (x - 0.6), 0, 11.8 + h]], prof([0, r], [0.4, r * 0.86], [0.8, r * 0.4], [1, 0.7]), (t) => (t < 0.12 ? met(O.brassLo) : IVORY[t < 0.3 ? 1 : t < 0.6 ? 2 : 3]));
      ring(f, 12.6, r * 0.86, O.brassHi, { w: 1.1, cx: k * x });
    }
    for (const k of [-1, 1]) {
      f.block(0, k * 4, 15.4, 7, 1.6, 6.4, (x, y, z, e) => met(e < 0.8 ? O.brassHi : O.brassMid), 1.6);
      badge(f, 0, k * 5.6, 15.4, 5.4, [0, k, 0], 1.6);
    }
    f.lathe(-26, 8, (z) => 2.1 + sin(((z + 26) / 34) * Math.PI) * 0.35, wraps.cross(PLUSH[2], PLUSH[0], met(O.brassHi), 6.6));
    for (const z of [-26, -6.6, 5.2]) ring(f, z, 2.3, O.brassHi, { w: 1.1 });
    // The pommel: a knot, and a tuft of short quills.
    f.orb(0, 0, -28.4, 3.4, 3.4, 2.6, (dx, dy, dz) => met(dz > 0.1 ? O.brassHi : O.brassMid));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = cos(a), s = sin(a); f.tube([[c * 1.6, s * 1.6, -29], [c * 3.6, s * 3.6, -32], [c * 2.2, s * 2.2, -35.4]], [1.5, 0.4], (t, q, x, y, z, side) => shaft(0.2 + t * 0.8, side, i & 1 ? COPPER : BRASS)); }
    return f.done({ whole: true });
  },
};

/** The Mane of Regulon: a ruff of quills round the shoulders, tawny plush behind, drawn in to a tail with a tuft on it. */
function reguloncape() {
  const f = forge({ K: 2, x: 29, y: [-60, 14], z: [-22, 11] });
  const wide = prof([0, 13.6], [0.2, 16], [0.46, 13.4], [0.72, 6.6], [0.88, 3], [1, 2.6]);
  f.fill(-18, -48, -14, 18, 1, 4, (x, y, z) => {
    const t = -y / 47;
    if (t < 0 || t > 1) return null;
    const w = wide(t), u = x / w;
    if (abs(u) > 1) return null;
    const thick = 1 + (1 - u * u) * lerp(0.5, 1.8, t), at = -2.8 - (1 - u * u) * 3.6 - sin(x * 0.7 + t * 3) * 0.7 * (1 - t);
    if (abs(z - at) > thick) return null;
    const e = w - abs(x);
    if (z > at + thick * 0.4) return PLUSH[1];
    if (e < 1.2) return piping;
    // The dark stripe down the spine of him.
    if (abs(x) < 2 + sin(t * 26) * 0.5) return PLUSH[abs(x) < 1 ? 0 : 1];
    return plush(x, y, 21, abs(x) > w * 0.6 ? 1 : 0);
  });
  for (let i = 0; i < 13; i++) {
    const a = (i / 12) * TAU, r = i === 12 ? 0 : 5, c = cos(a) * r, s = sin(a) * r;
    f.tube([[c * 0.3, -44.6, -6.4 + s * 0.3], [c, -50, -7 + s], [c * 0.55, -59 + (i % 3) * 1.6, -7.4 + s * 0.6]], prof([0, 1.6], [0.45, 2.5], [1, 0.4]), (t, q, x, y, z, side) => (t < 0.46 ? PLUSH[i & 1] : shaft(t, side, i & 1 ? COPPER : BRASS)));
  }
  f.tube([[-3.4, -44, -6.6], [0, -44, -9.4], [3.4, -44, -6.6], [0, -44, -3.8], [-3.4, -44, -6.6]], 1.2, piping);
  // The ruff: three rows, each standing higher and shorter than the one under it.
  const row = (n, a1, r, len, up, y0, w, ramp) => {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * a1, s = sin(a), c = cos(a), l = len * (i & 1 ? 0.88 : 1);
      const at = (d, y) => [s * (r + d), y, 1.6 - c * (r * 0.52 + d * 0.72)];
      f.tube([at(0, y0), at(l * 0.36, y0 + up * 0.7), at(l * 0.76, y0 + up * 0.8), at(l, y0 + up * 0.3)], prof([0, w * 0.7], [0.36, w], [0.74, w * 0.74], [1, 0.4]), (t, q, x, y, z, side) => shaft(t, side, ramp));
    }
  };
  row(19, 3.7, 11.6, 16, -4, -1.6, 2.1, COPPER);
  row(18, 3.6, 11, 14, 4, 0, 2, BRASS);
  row(15, 3.3, 10.6, 9.6, 9, 1, 1.7, BRASS);
  f.tube([[-13, 0.6, 3.6], [-9, 1, -2.6], [0, 1.4, -5], [9, 1, -2.6], [13, 0.6, 3.6]], 2, (t, q, x, y, z) => plush(x, z, 22, -1));
  for (const k of [-1, 1]) badge(f, k * 12.4, 0.4, 5.6, 3.8, [0, 0, 1], 1.4);
  f.tube([[-10, -1, 6], [0, -4.4, 8], [10, -1, 6]], 0.75, (t) => met(wrapT(t * 15, 1) < 0.4 ? O.brassLo : O.brassHi));
  return f.done();
}

const furUnder = (x, y) => (y % 6 === 0 ? PLUSH[1] : PLUSH[2]);
export const ninth = {
  regalia: { ninthlionset: suit },
  under: { ninthlionset: { helm: furUnder, body: furUnder, legs: furUnder, boots: () => PLUSH[2], open: true } },
  cover: { ninthlionset: { skin: furUnder, belt: (x, y, z, b) => (b ? O.brassHi : STRAP.hide) } },
  weapons,
  capes: { reguloncape },
  trails: { regulongreatsword: { b: [0, 0, 0.42], t: [0, 0, 1.84], col: 0xe8a83c, hot: 0xfff6dc } },
};
void blend; void step;
