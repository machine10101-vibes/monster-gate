import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, lerp, ease, prof, line, smooth } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { noise, wrapT } from '../castleKit.js';
import { finger, necklace } from '../trinkets.js';
import { AU, BRASS, INK as WET, P, PENCIL, WAX, crane, foldedshield, leaf, page, script, seal, weapons, words } from './taleArms.js';

/**
 * What is worn out of the Unwritten Tale (src/data/midCasGear.js): Sir Crease's plate, folded from one sheet and
 * lacquered till it rang; the robe its author walked up and down in, finished as far as one sleeve; and the leathers
 * made of the Paper Wyrm. The palette, the paper and the weapons are in taleArms.js.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI } = Math;
const TAU = PI * 2;
/** Ink that has dried, on cloth and on paper: blacker than what is still wet. */
const INK = { lo: 0x08080c, mid: 0x121319, hi: 0x22242f, edge: 0x3e4458, line: 0x47434c, glow: WET.glow };
const gold = (k = 0) => met(k > 0.6 ? AU.edge : k > 0.2 ? AU.hi : k > -0.4 ? AU.mid : AU.lo);
/** 0 at a fold to 1 at the next and back again, `w` from fold to fold. */
const zig = (v, w) => abs(wrapT(v, w * 2) / w - 1);
/** Where angle `a` (0 in front) falls on a body of `n` flat sides with a fold in front: [which side, units from the nearer fold at radius r, the share of r the side stands at]. */
const facet = (a, n, r) => { const w = TAU / n, k = floor(a / w), q = a - (k + 0.5) * w; return [k, (w / 2 - abs(q)) * r, cos(w / 2) / cos(q)]; };
/** A strip of paper along `pts`, `w` to each side of it in x; paint(t, u, s): along it, across it -1 to 1, and which face. */
function strip(f, pts, w, paint, h = 0.45) {
  const S = smooth(pts, 8), n = S.length - 1, W = typeof w === 'function' ? w : () => w;
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[i + 1], wa = W(i / n), wb = W((i + 1) / n);
    leaf(f, [[a[0] - wa, a[1], a[2]], [a[0] + wa, a[1], a[2]], [b[0] + wb, b[1], b[2]], [b[0] - wb, b[1], b[2]]], (e, u, v, s) => paint((i + 0.5) / n, u / wa - 1, s), h);
  }
}

/* ------------------------------ Foldplate ------------------------------ */

/** What is printed on the sheet: it runs across the folds and does not meet on the other side of one. */
const printed = (u, v, seed) => { const q = v + seed * 1.7, row = floor(q / 3.4), c = floor((u + seed * 5.3) / 0.84); return q - row * 3.4 < 0.84 && wrapT(c, 9) !== 3 + (row & 3) && wrapT(c + row * 5, 23) > 1 && hash3(row, floor(c / 23), seed, 8) > 0.2; };
/** A facet of it: `k` how it lies to the light, `e` the units to the nearest fold. */
const plate = (k, e, u, v, seed = 1, ink = true) => (e < 0.62 ? gold(k > 0 ? 0.7 : 0.1) : ink && e > 1.6 && printed(u, v, seed) ? 0x4c4a50 : page(k));

const foldplate = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-20, 20], [-33, 31], [-8, 53]);
    // Six folds to a point, a crease down the front of it.
    const R = line([-7, 17.4], [-3, 15.4], [15, 15.2], [23.6, 11.8], [31, 2.4]);
    f.fill(-20, -20, -7, 20, 20, 31, (x, y, z) => {
      const a = atan2(x, -y), r = hypot(x, y * 0.97), [k, e, cut] = facet(a, 6, r), rr = R(z), d = rr * 1.06 * cut - r;
      if (d < 0) return null;
      if (d > 2) return z > 27 ? P.lo : null;
      if (z < -5.6) return gold(0.5);
      if (abs(z - 15 - (abs(a) < 1.05 ? 2 : 0)) < 0.5) return gold(0.3);
      return plate([0.7, -0.35, 0.25, -0.5, 0.45, -0.1][((k % 6) + 6) % 6], e, a * 14, z, k + 9, z < 28 && abs(a) > 1);
    });
    // The visor: one fold drawn out to a beak, and a slit ruled along the edge of it.
    const out = line([-4, 2.6], [9.8, 14.2], [17.6, 2.2]), W = 14.6;
    f.fill(-16, -32, -4, 16, 0, 17.6, (x, y, z) => {
      const ax = abs(x), w = W - max(0, 4 - z) * 0.3;
      if (ax > w || y > -1) return null;
      const d = y + 15.2 * sqrt(max(0, 1 - (ax / (w + 0.6)) ** 2.6)) + max(0, 1 - ax / 13.4) * out(z);
      if (d < 0) return null;
      if (d > 2.4) return undefined;
      const s = z - 10.6 - ax * 0.05;
      if (abs(s) < 0.95 && ax > 1.2 && ax < 11.6) return d < 1 ? 0 : INK.deep;
      if (abs(s) < 1.7 && ax < 12.6) return INK.mid;
      if (ax < 0.6 || z > 16.6 || z < -2.9 || ax > w - 0.8) return gold(0.7);
      // Two more folds run back from the beak to the jaw.
      const c = z - (9.4 - ax * 0.92), c2 = z - (9.4 - ax * 0.34);
      if (z < 9 && (abs(c) < 0.55 || abs(c2) < 0.5)) return gold(0.2);
      // Breaths: a line of full stops.
      if (x > 3 && z < 4.6 && z > 1 && hypot(wrapT(x, 2.8) - 1.4, z - 2.8) < 0.72) return d < 1 ? 0 : INK.deep;
      return page(z > 10.6 ? (x < 0 ? 0.9 : 0.2) : c2 > 0 ? (x < 0 ? 0.3 : -0.3) : c > 0 ? (x < 0 ? -0.2 : -0.7) : x < 0 ? -0.6 : -1);
    });
    for (const k of [-1, 1]) f.orb(k * 14.8, -3, 11.6, 1.9, 3.3, 3.3, (dx, dy, dz) => (hypot(dy, dz) < 0.4 ? WAX.hi : gold(dz > 0 ? 0.8 : 0.1)));
    // The plume: one strip, slit in three and curled over a knife, red on the back of it.
    const curl = (x0, lean, h, r, turns, y0) => {
      const pts = [[x0 * 0.3, 1.6, 27.4], [x0 * 0.6, 1, h - 7], [x0 + lean * 0.3, 3.4, h - 1.4], [x0 + lean * 0.5, 9, h]];
      for (let i = 0; i <= turns * 8; i++) { const a = i / 8 * TAU, q = r * (1 - i / (turns * 8 + 4) * 0.78); pts.push([x0 + lean * (0.6 + i / (turns * 8) * 0.5), y0 + sin(a) * q, h - r * 1.06 + cos(a) * q - i * 0.18]); }
      strip(f, pts, (t) => lerp(2.7, 1.7, t), (t, u, s) => (abs(u) > 0.74 ? gold(0.3) : s > 0 ? (sin(t * 40) > 0.6 ? P.edge : P.hi) : sin(t * 40) > 0.4 ? WAX.hi : WAX.mid));
    };
    curl(0, 0, 46, 6.4, 1.5, 14.6);
    curl(-5.4, -5, 41, 5.2, 1.4, 14); curl(5.4, 5, 41, 5.2, 1.4, 14);
    f.lathe(25.4, 31, prof([25.4, 6.4], [28, 3.6], [31, 4.2]), (z, a) => gold(z > 30 || wrapT(a * 1.91, 1) < 0.24 ? 0.8 : 0), { cy: 1 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 26, [-34, 19], [-15, 50]);
    // The body of it, lapped plate over plate round the back.
    trunk(f, 0, 38, prof([0, 16.8], [9, 15.6], [25, 18], [34, 17.8], [38, 13.6]), prof([0, 15], [9, 14], [25, 16], [38, 11.6]), prof([0, 15], [9, 13.8], [26, 15], [38, 11.4]), (p) => {
      const ax = abs(p.u), z = p.z;
      if (z < 7.4) return z < 1 || z > 6.5 ? gold(0.5) : abs(wrapT(p.u, 6) - 3) < 0.5 ? gold(0) : INK.lo;
      if (ax > 15.4 && ax < 21) return (wrapT(p.u + z, 4) < 0.7 || wrapT(p.u - z, 4) < 0.7) ? INK.hi : INK.mid;
      if (p.front) return page(-0.6);
      const v = z + ax * 0.5, n = floor(v / 7.4), q = wrapT(v, 7.4);
      if (q > 6.7 || ax < 0.6) return gold(0.5);
      return q < 0.9 ? P.deep : plate((p.u < 0 ? 0.5 : -0.4) + q * 0.04, 3, p.u, z, n + 3, q > 2);
    }, { core: P.deep });
    // The front: pleats that run down to a ridge as sharp as a bow.
    const keel = prof([6.6, 15.4], [16, 19], [25, 23.4], [32, 21.6], [38, 14.4]);
    f.fill(-16.4, -28, 7, 16.4, -3, 38.4, (x, y, z) => {
      const ax = abs(x), v = z - 7 + ax * 0.62, n = floor(v / 7.6), q = wrapT(v, 7.6);
      const s = (keel(z) - ax * (0.3 + (ax / 16.4) * 0.42)) + (q / 7.6) * 2.2 - 0.7, d = y + s;
      if (ax > 16.2 - max(0, z - 31) * 0.5 || d < 0 || z > 37.4 - ax * 0.12) return null;
      if (d > 3.2) return undefined;
      if (ax < 0.62) return gold(0.9);
      if (q > 6.7 || ax > 15.4 - max(0, z - 31) * 0.5 || z > 36.4 - ax * 0.12) return gold(0.4);
      if (q < 0.9) return P.deep;
      return plate(x < 0 ? 0.8 - (q < 2 ? 0.5 : 0) : -0.4 - (q < 2 ? 0.35 : 0), 3, x, q, n + (x > 0 ? 20 : 0), q > 1.8 && q < 5.8);
    });
    // The fauld, in and out like the foot of a lantern.
    trunk(f, -11, 2, (z) => 17.4 - z * 0.3, (z) => 15.8 - z * 0.3, (z) => 15.6 - z * 0.26, (p) => {
      const q = zig(p.ang, TAU / 36), e = p.z + 10.4 - q * 1.8;
      if (e < 0 || p.d < (1 - q) * 1.5) return null;
      return e < 0.95 ? gold(0.4) : q > 0.88 ? gold(0.6) : wrapT(p.ang, TAU / 18) < TAU / 36 ? page(0.5) : page(-0.8);
    }, { inner: 3.2, pow: 2.5 });
    // A collar of two corners, turned out, and a paper ruff inside it.
    f.lathe(34, 42.4, (z) => 11.6 - (z - 34) * 0.06, (z, a, q) => { const k = zig(a, TAU / 30); return q < 0.72 ? null : z > 41.5 ? gold(0.5) : k > 0.8 ? P.lo : page(k > 0.4 ? 0.4 : -0.3); });
    for (const k of [-1, 1]) {
      leaf(f, [[k * 2, -15.4, 36.6], [k * 11.4, -11, 36], [k * 17.6, -12, 44.6], [k * 9, -17, 42.6]], (e) => (e < 0.9 ? gold(0.6) : page(k < 0 ? 0.8 : 0.1)), 0.75);
      leaf(f, [[k * 11.4, -11, 36], [k * 12.4, 6, 36.4], [k * 17.6, -12, 44.6]], (e) => (e < 0.9 ? gold(0.3) : page(k < 0 ? 0.1 : -0.6)), 0.75);
    }
    // The seal, a fist across, and the two ends of ribbon it was put down on.
    for (const [x0, x1, z1] of [[-2, -7.6, 8.6], [2, 5.4, 11]]) f.fill(-13, -30, z1 - 2, 13, -12, 27, (x, y, z) => {
      const t = (27 - z) / (27 - z1), c = lerp(x0, x1, t) + sin(t * 5) * 0.8, ax = abs(x), u = x - c, d = y + keel(z) - ax * 0.34 + 2.4;
      if (abs(u) > 2.1 || abs(d) > 0.75 || (t > 0.84 && abs(u) < (t - 0.84) * 12)) return null;
      return abs(u) > 1.5 ? WAX.deep : sin(t * 9) > 0.6 ? 0x6a1c30 : 0x4c1222;
    });
    seal(f, [0, -24, 26.6], 7.6, 2.6, (u, v) => (abs(u) < 0.74 && (abs(v + 0.42 - abs(u) * 0.95) < 0.2 || (abs(v - 0.62) < 0.13 && abs(u) < 0.5)) ? 1 : 0), { seed: 3 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-17, 29], [-25, 21], [-19, 34]);
    f.lathe(-18, -4, prof([-18, 10.4], [-4, 12]), (z, a, q, x, y) => (x < -9 || q < 0.8 ? null : (wrapT(a * 11 + z, 4) < 0.7 || wrapT(a * 11 - z, 4) < 0.7) ? INK.hi : INK.mid), { cx: 1, cy: 1 });
    // Three leaves to a side, each folded over the arm in flats and the front corner of each turned back.
    for (const [i, z0, z1, r0, r1] of [[0, -14, -3, 15.2, 13.6], [1, -7, 5, 17, 15], [2, 0.6, 13, 18.4, 14.8]]) {
      f.fill(-10, -21, z0, 21, 23, z1, (x, y, z) => {
        const X = x - 1, Y = y - 1, a = atan2(Y, X) + PI / 8, r = hypot(X, Y), [k, e, cut] = facet(a, 8, r), t = (z - z0) / (z1 - z0), d = lerp(r0, r1, t) * 1.04 * cut - r;
        const foot = z0 + abs(a - PI / 8) * 1.1;
        if (d < 0 || d > 1.9 || x < -8.6 || z < foot) return null;
        return z < foot + 1 ? gold(0.5) : plate([0.3, 0.8, -0.3, -0.8, -0.5, 0.1, 0.6, -0.1][((k % 8) + 8) % 8], e, a * 15, z, i * 7 + k, z > foot + 2);
      });
      const r = r0 * 0.99, A = [1 + r * 0.42, 1 - r * 0.98, z0 + 1], B = [1 + r * 1.02, 1 - r * 0.3, z0 + 0.6], T = [1 + r * 1.16, 1 - r * 1.12, z0 + 9.4 + i];
      leaf(f, [A, B, T], (e, u, v, s) => (e < 0.85 ? gold(0.8) : s > 0 ? WAX.mid : WAX.hi), 0.7);
    }
    // The top of it: eight folds to a point, leaning out.
    f.fill(-12, -17, 9, 18, 19, 20, (x, y, z) => {
      const t = (z - 10) / 9.4, X = x - 1 - t * 2.4, Y = y - 1, a = atan2(Y, X) + PI / 8, r = hypot(X, Y), [k, e, cut] = facet(a, 8, r), d = lerp(15.6, 0.8, max(0, t)) * 1.04 * cut - r;
      if (d < 0 || (d > 2.4 && z < 15) || x < -11) return null;
      return plate([0.5, 0.9, -0.1, -0.7, -0.4, 0.2, 0.8, 0.1][((k % 8) + 8) % 8], e, a * 12, z, k, false);
    });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-17, 19], [-17, 18], [-18, 11]);
    // Pleats down the arm, flaring at the wrist.
    const R = prof([-16.6, 12.6], [-13, 10.6], [-8, 9.9], [0, 10.4]);
    f.lathe(-16.6, 1, (z) => R(z) + 0.7, (z, a, q, x, y) => {
      const k = zig(a, TAU / 28), r = hypot(x, y - 1), d = R(z) + (k - 0.5) * 1.5 - r, e = z + 16.6 - k * 1.2;
      if (d < 0 || e < 0 || r < 7.6) return null;
      if (e < 1 || abs(z + 11.6) < 0.5 || z > 0) return gold(0.5);
      return k > 0.86 ? gold(0.3) : wrapT(a, TAU / 14) < TAU / 28 ? page(0.5) : page(-0.85);
    }, { cy: 1 });
    // The elbow: a square knot of folds, a corner out behind.
    f.orb(0.6, 3.2, 1.4, 11.6, 12.4, 9.4, (dx, dy, dz) => { const m = min(abs(dx), abs(dy), abs(dz)); return m < 0.06 ? gold(0.5) : page((dz > 0 ? 0.35 : -0.6) + (dx * dy > 0 ? 0.35 : -0.25)); }, 1.25);
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, [-12, 15], [-17, 4]);
    // A fold for every finger, and two for the knuckle.
    fingers(f, (t, i, e) => { const j = wrapT(t * 4 + 0.1, 1); return j < 0.1 ? gold(0.3) : e > 0.82 ? P.deep : page((j < 0.55 ? 0.6 : -0.5) - (i & 1) * 0.2); }, 2.25);
    f.fill(-2, -9, -9, 13, 11, 1.4, (x, y, z) => { const r = hypot(x, y - 1), a = atan2(y - 1, x), d = 10.4 + (z < -6 ? (-6 - z) * -0.5 : 0) - r, k = zig(a, 0.28); if (d < (1 - k) * 0.9 || d > 2.2 || x < 1.6) return null; return z > 0.4 || z < -7.8 ? gold(0.6) : k > 0.86 ? gold(0.2) : wrapT(a, 0.56) < 0.28 ? page(0.5) : page(-0.6); });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-15, 21], [-20, 16], [-31, 5]);
    // Plain plate on the leg, and the tasset over it, opening like a fan from the belt.
    f.lathe(-28, -3, prof([-28, 10], [-3, 11]), (z, a, q, x, y) => { const [k, e] = facet(a + PI / 2, 6, 10); return y > 6.4 ? null : z < -27 ? gold(0.5) : plate(k & 1 ? 0.2 : -0.5, e, a * 10, z, k, z > -25); }, { cx: 1, cy: 0.8 });
    f.fill(-16, -22, -23, 22, 8, 1, (x, y, z) => {
      const X = x - 2, Z = 3 - z, r = hypot(X, Z), a = atan2(X, Z), w = 0.235, k = zig(a - 0.24, w), long = 24 - abs(a - 0.2) * 3.4 - (1 - k) * 1.1;
      if (a < -0.7 || a > 1.18 || r < 3 || r > long) return null;
      const d = y + 13.6 + k * 2.2 * min(1, r / 14) + r * 0.035 - max(0, x - 5) ** 1.6 * 0.15 - max(0, -4 - x) * 0.4;
      if (abs(d) > 0.95) return null;
      if (r > long - 1.2) return gold(0.5);
      if (k > 0.9) return gold(0.3);
      const i = floor((a - 0.24) / w);
      return printed(r, i * 3.4 + 0.3, i + 30) && r > 9 ? 0x4c4a50 : i & 1 ? page(0.7) : page(-0.85);
    });
    f.orb(2, -13.8, 1.4, 3, 2, 3, (dx, dy, dz) => (hypot(dx, dz) < 0.5 ? WAX.hi : gold(dz - dx > 0 ? 0.8 : 0.1)));
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 17], [-20, 15], [-25, 12]);
    // The greave goes in and out down the shin, fold by fold.
    const R = prof([-24, 10.4], [-14, 11.2], [-4, 10.2]);
    f.lathe(-23.6, -2, 13.4, (z, a, q, x, y) => {
      const X = x - 1, Y = y - 0.6, r = hypot(X, Y), b = atan2(X, -Y), [k, e, cut] = facet(b, 8, r), w = zig(z + 23.6, 2.7), d = (R(z) + (w - 0.4) * 2) * 1.05 * cut - r;
      if (d < 0 || r < 8 || Y > 7.4) return null;
      if (w > 0.86 || z < -22.8) return gold(0.4);
      if (e < 0.5) return gold(-0.2);
      return page((wrapT(z + 23.6, 5.4) < 2.7 ? -0.75 : 0.5) + (X < 0 ? 0.15 : -0.15));
    }, { cx: 1, cy: 0.6 });
    // The knee, folded to a point.
    f.fill(-12, -19, -8, 14, 4, 11, (x, y, z) => { const X = (x - 1) / 11.4, Z = (z - 1) / 9.4, Y = (y + 5) / 12.4, m = abs(X) + abs(Z) * 0.8 + max(0, -Y); if (m > 1 || Y > 0.6) return null; const d = 1 - m; if (d > 0.3) return undefined; return abs(X) < 0.05 || abs(Z) < 0.055 ? gold(0.6) : page((Z > 0 ? 0.5 : -0.5) + (X < 0 ? 0.35 : -0.25)); });
    for (const k of [-1, 1]) leaf(f, [[1 + k * 9, -4, 7], [1 + k * 9, -4, -5], [1 + k * 12.4, 5, -3], [1 + k * 14.4, 5, 7]], (e) => (e < 0.9 ? gold(0.5) : page(k > 0 ? 0.3 : -0.3)), 0.8);
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-36, 17], [-9, 8]);
    // Fold over fold to a long point, the point turned up.
    f.fill(-11, -35, -8.4, 13, 12, 5, (x, y, z) => {
      const u = x - 1, ax = abs(u), t = max(0, (-6 - y) / 28), w = y > -6 ? 9.4 : 9.4 * (1 - t ** 1.25), up = t ** 2.4 * 6.4, foot = -8.2 + up;
      const lap = y + ax * 0.9, q = wrapT(lap, 4.8), ridge = (y > -4 ? 3.4 : 3.4 - t * 7) + up - ax * 0.52 + (q / 4.8) * 1.2;
      if (ax > w || z < foot || z > ridge || (y > 4 && ((y - 4) / 8) ** 2 + (u / 9.6) ** 2 > 1)) return null;
      if (z < foot + 1.1) return INK.lo;
      if (z < ridge - 2.2 && ax < w - 1.8) return P.deep;
      if (z < foot + 1.9) return gold(0.3);
      if (ax < 0.55 && y < 0) return gold(0.8);
      if (q > 4.1) return gold(0.4);
      return q < 0.7 ? P.deep : page(u < 0 ? 0.6 : -0.5);
    });
    f.lathe(1, 7, prof([1, 10.2], [7, 11.4]), (z, a, q) => { const k = zig(a, TAU / 24); return q < 0.76 ? null : z > 6 ? gold(0.5) : k > 0.86 ? gold(0.2) : page(wrapT(a, TAU / 12) < TAU / 24 ? 0.5 : -0.7); }, { cx: 1, cy: 0.6 });
    // A corner of it standing off the heel, where a spur would be.
    for (const k of [-1, 1]) leaf(f, [[1 + k * 7, 8, -3], [1, 11, -6], [1, 16, 4]], (e) => (e < 0.7 ? gold(0.6) : page(k < 0 ? 0.4 : -0.5)), 0.7);
    return stand(f);
  }]],
};
const quiltUnder = (x, y) => ((x + y) % 4 === 0 || (x - y + 64) % 4 === 0 ? INK.hi : INK.mid);

/* ------------------------------ the Manuscript ------------------------------ */

const LEAD = 0x2a2a31;
/**
 * A page of the book as it is so far: `u` across, `v` up, `low` the units down from the shoulder. It was written in the
 * light and corrected in the dark, and below the knee it is all ink. `k` is how it lies, `seed` whose draft it is.
 */
function draft(u, v, low, k = 0, seed = 1, { ink = 62, struck = 0.28, panel = 13 } = {}) {
  const d = low + sin(u * 0.42 + seed) * 2.6 + sin(u * 1.1 + seed * 2) * 1.5, wet = d > ink ? 3 : d > ink - 7 ? 2 : d > ink - 15 ? 1 : 0;
  const base = wet === 3 ? INK.mid : wet === 2 ? 0x2c2e38 : wet === 1 ? 0x686560 : page(k);
  const p = wrapT(u + seed * 3.7, panel);
  // Sewn page to page in black.
  if (p < 0.85) return wrapT(v, 4.1) < 1.2 ? INK.mid : wet > 1 ? INK.lo : tone(base, 0.84);
  if (p < 2 || p > panel - 1.2) return base;
  const row = floor(v / 4.1), q = v - row * 4.1, h = hash3(row, floor((u + seed * 3.7) / panel), seed, 5);
  if (h > 0.9) return base;
  if (q < 2) {
    if (h < struck && q >= 0.4 && q < 1.2 && p < panel - 1.4 - h * 7) return wet > 1 ? INK.edge : h < struck * 0.34 ? 0x7c2018 : 0x2c2930;
    if (script(u, q, { gap: 4.1, s: 0.85, seed: seed + row * 7 }) && (q < 0.85 || h < 0.3)) return wet > 1 ? INK.edge : wet ? INK.mid : INK.line;
  }
  return base;
}
/** A goose quill stuck in something: from `at` out along `dir`, its vane across `side`; `wet` is how far it was dipped. */
function quill(f, at, dir, side, long, w, [near, far, edge]) {
  const to = (t, u) => [0, 1, 2].map((i) => at[i] + dir[i] * t * long + side[i] * u);
  const skin = (k) => (e, u, v) => (wrapT(u * 0.8 + v * 0.9, 2.3) < 0.55 ? tone(k > 0 ? near : far, 0.76) : e < 0.7 ? edge : k > 0 ? near : far);
  for (const k of [-1, 1]) {
    const m = k > 0 ? w : w * 0.66, cut = k > 0 ? 0.62 : 0.5;
    leaf(f, [to(0.16, 0), to(0.27, k * m * 0.72), to(cut, k * m), to(cut + 0.03, 0)], skin(k), 0.5);
    leaf(f, [to(cut + 0.03, 0), to(cut + 0.06, k * m * 0.96), to(0.9, k * m * 0.72), to(1.08, 0)], skin(k), 0.5);
  }
  f.tube([to(-0.14, 0), to(1, 0)], [1.05, 0.4], (t) => (t < 0.12 ? INK.mid : 0xa69670), { curve: false });
}
/** Three turns of black ribbon tied in a bow, flat against the front at (x, y, z). */
function bow(f, x, y, z, s, c = INK) {
  for (const k of [-1, 1]) {
    f.tube([[x, y, z], [x + k * s * 0.7, y - 0.9, z + s * 0.5], [x + k * s * 1.2, y - 0.4, z + s * 0.1], [x + k * s * 0.7, y - 0.2, z - s * 0.3], [x, y, z]], s * 0.24, (t, q, X, Y, Z, d) => (d > 0 ? c.hi : c.lo), { flat: 0.8 });
    f.tube([[x, y, z], [x + k * s * 0.5, y - 0.6, z - s * 0.8], [x + k * s * 0.8, y + 0.2, z - s * 1.7]], [s * 0.26, s * 0.3], (t) => (sin(t * 7) > 0.5 ? c.hi : c.mid), { flat: 0.6 });
  }
  f.orb(x, y - 0.6, z, s * 0.34, s * 0.3, s * 0.32, c.hi);
}
/** A line in soft pencil, gone over once. */
const pencil = (f, pts, r = 0.34, c = LEAD) => f.tube(pts, r, (t, q, x, y, z) => (noise(x, y, z, 1.4, 4) > 0.8 ? PENCIL.lo : c));

const manuscript = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-29, 31], [-27, 36], [-13, 50]);
    const open = (x, z, w = 9.8) => hypot(x / w, (z - 8) / (z < 8 ? 19 : 9.6));
    // The cowl, folded out of pages that were not wanted: eight sides and a fold between each.
    dome(f, -11, 14, 31, 15.2, 16, 16.6, (p) => {
      const o = p.front ? open(p.u, p.z) : 9, [k, e] = facet(p.ang + PI / 8, 8, 15);
      if (o < 1) return null;
      if (o < 1.16) return o < 1.08 ? P.edge : P.lo;
      if (p.z < -9.8) return P.lo;
      if (e < 0.5) return P.lo;
      return draft(p.ang * 15, p.z, 6, [0.5, -0.3, 0.2, -0.6, 0.3, -0.2, 0.6, 0][((k % 8) + 8) % 8], k + 11, { panel: 40 });
    }, { core: INK.lo, crown: 1.7, flare: (z) => (z < 6 ? (6 - z) * 0.02 : 0) });
    f.fill(-10, -20, -11, 10, -2, 18, (x, y, z) => (open(x, z, 9.6) < 0.99 ? 0 : null));
    // Loose corners, down the back of it and over the brow.
    for (const [x, y, z, a, l, w, k] of [[-5, 14, 27, 0.5, 11, 6, 0.6], [6, 16, 22, 0.7, 12, 6.4, -0.2], [-6, 18, 14, 0.9, 12, 7, 0.1], [4, 18.6, 7, 1.1, 12, 7, -0.5], [-3, 18.6, -1, 1.2, 11, 7.4, 0.4]]) leaf(f, [[x - w, y - 2, z], [x + w, y - 2, z - 1], [x + w * 0.5, y + sin(a) * 3 + 3, z - l], [x - w * 0.9, y + sin(a) * 2 + 2.6, z - l * 0.8]], (e, u, v) => (e < 0.6 ? P.edge : script(u, v, { gap: 3.2, s: 0.68, seed: floor(z) }) && e > 1.4 ? INK.line : page(k)), 0.5);
    for (const k of [-1, 1]) leaf(f, [[0, -15.6, 20], [k * 9.4, -13.6, 17], [k * 13.4, -12, 23], [k * 1, -15.2, 29]], (e, u, v) => (e < 0.6 ? P.edge : script(u, v, { gap: 3, s: 0.68, seed: 5 + k }) && e > 1.3 ? INK.line : page(k < 0 ? 0.7 : 0)), 0.55);
    // His spectacles, pushed up and forgotten.
    for (const k of [-1, 1]) {
      const X = k * 5.3, Z = 22.4, y = -18;
      f.fill(X - 6, -21, Z - 6, X + 6, -13, Z + 6, (x, yy, z) => { const r = hypot(x - X, z - Z), d = abs(yy - y - (z - Z) * 0.22 - abs(x) * 0.12); if (r > 5 || d > 1) return null; return r > 3.9 ? met(z - Z + (x - X) * 0.5 > 0 ? BRASS.edge : BRASS.hi) : d > 0.5 ? null : abs(x - X + (z - Z) - 1.2) < 0.9 ? 0xd8e4ea : 0x8a9ca4; });
      f.tube([[k * 10, -16.6, 22.4], [k * 14.4, -10, 21], [k * 16, 0, 17], [k * 15.6, 6, 13]], 0.62, met(BRASS.hi));
    }
    f.tube([[-1.4, -17.8, 23.4], [0, -18.6, 24.6], [1.4, -17.8, 23.4]], 0.7, met(BRASS.edge));
    // Three quills through the back of it. One is not dry.
    const n3 = (v) => { const l = hypot(...v); return v.map((q) => q / l); };
    for (const [at, d, s, l, w, c] of [[[-8, 11, 24], [-0.56, 0.62, 0.62], [0.7, 0.1, 0.6], 31, 4.4, [0xb4afa2, 0x8c8f98, 0x5c616e]], [[1, 13, 26], [0.1, 0.66, 0.78], [1, 0, 0], 27, 4, [0x343848, 0x22242f, 0x585e78]], [[9, 11, 23], [0.6, 0.66, 0.52], [-0.6, 0.1, 0.72], 30, 4.4, [0xa08a64, 0x7c6444, 0x5c4a34]]]) quill(f, at, n3(d), n3(s), l, w, c);
    f.tube([[-8, 9, 24], [-12.6, 10.4, 17], [-15.6, 8.6, 15]], [1.1, 0.9], INK.mid);
    for (const [z, r] of [[10.6, 1.25], [5, 1.1], [-2, 1.4]]) f.orb(-16.4 - (12 - z) * 0.05, 7.6, z, r, r, r * 1.5, (x, y, q) => (x < -0.3 && q > 0.1 ? INK.edge : INK.mid));
    f.tube([[-15.4, 8.4, 15.4], [-16.6, 7.6, 8], [-17, 7.6, -2]], 0.7, INK.mid);
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 28, [-28, 24], [-24, 48]);
    // Three layers, the oldest inside, each with its pages' corners hanging.
    const layer = (z0, z1, a, b, c, folds, seed, o = {}) => trunk(f, z0, z1, a, b, c, (p) => {
      const k = zig(p.ang + (o.turn || 0), PI / folds), e = p.z - z0 - k * (o.cut ?? 4.6);
      if (e < 0) return null;
      if (p.front && o.part && abs(p.u - o.part(p.z)) < 0.45) return INK.lo;
      if (e < 0.9) return seed === 1 ? INK.hi : P.edge;
      return draft(p.u, p.z + 60, 38 - p.z, (floor((p.ang + 9) / (PI / folds)) & 1 ? 0.35 : -0.25) + (o.k || 0), seed, { panel: o.panel || 11.5 });
    }, { inner: o.inner ?? 0, core: INK.lo, pow: 2.5 });
    layer(-20, 9, (z) => 17 - z * 0.24, (z) => 15 - z * 0.24, (z) => 15 - z * 0.24, 8, 1, { inner: 1.9, k: -0.75 });
    layer(0, 38, prof([0, 17.4], [9, 16], [24, 17.6], [34, 17.2], [38, 13]), prof([0, 15.4], [9, 14.4], [24, 16], [38, 11.4]), prof([0, 15.4], [9, 14.2], [26, 15.2], [38, 11.4]), 7, 2, { cut: 0, k: -0.35, part: (z) => 1.6 - z * 0.06 });
    layer(-7, 7.4, (z) => 18.6 - z * 0.14, (z) => 16.6 - z * 0.14, (z) => 16.4 - z * 0.14, 6, 3, { inner: 1.5, turn: 0.3, k: 0 });
    layer(13, 36.6, prof([13, 21.6], [24, 20.4], [33, 18.4], [36.6, 13.6]), prof([13, 19], [24, 18.4], [33, 15.8], [36.6, 12]), prof([13, 18.4], [24, 17.6], [33, 15.2], [36.6, 12]), 5, 4, { inner: 2, turn: 0.2, k: 0.45, cut: 6.4, panel: 15 });
    // A sash of black ribbon, and two ties above it that are all that hold it shut.
    trunk(f, 5, 10.4, 18, 16.2, 16, (p) => (p.z < 5.9 || p.z > 9.5 ? INK.lo : wrapT(p.z + sin(p.ang * 3) * 0.6, 1.8) < 0.6 ? INK.lo : INK.hi), { inner: 2.2, pow: 2.5 });
    bow(f, 2, -17.4, 7.6, 5); bow(f, -0.6, -18.8, 20.4, 3.8); bow(f, -1, -17, 30, 3.4);
    // The collar: two pages, stood up.
    for (const k of [-1, 1]) {
      leaf(f, [[k * 1.4, -14, 34], [k * 11, -11.4, 33.6], [k * 15.4, -11.4, 43.4], [k * 6.4, -14.6, 41]], (e, u, v) => (e < 0.7 ? P.edge : script(u, v, { gap: 3, s: 0.84, seed: 3 + k }) && e > 1.4 ? INK.line : page(k < 0 ? 0.6 : 0)), 0.65);
      leaf(f, [[k * 11, -11.4, 33.6], [k * 12.4, 8, 34], [k * 14.6, 7, 45], [k * 15.4, -11.4, 43.4]], (e) => (e < 0.7 ? P.edge : page(k < 0 ? -0.1 : -0.5)), 0.65);
    }
    leaf(f, [[-12.4, 9, 34], [12.4, 9, 34], [14.6, 8, 45], [-14.6, 8, 45]], (e, u, v) => (e < 0.7 ? P.edge : script(u, v, { gap: 3.2, s: 0.84, seed: 8 }) && e > 1.4 ? INK.line : page(0.1)), 0.65);
    // The ink, on a cord, where he could get at it.
    f.tube([[6, -16, 32], [9, -19.6, 26], [10.4, -20.6, 22.4]], 0.6, INK.lo);
    f.block(10.6, -20.6, 15.6, 3.7, 3.3, 4, (x, y, z, e) => (z > 18 ? 0x8aa0a8 : z > 17 ? INK.glow : e < 0.5 ? 0x4a5a78 : x < 9 && z > 13 ? 0x7a8cc0 : INK.mid), 1.2);
    f.block(10.6, -23.6, 14.9, 2.3, 0.6, 1.7, (x, y, z) => (abs(z - 15) < 0.45 ? INK.line : P.hi), 0);
    f.lathe(19, 23.6, prof([19, 2.6], [20, 1.8], [21, 2.4], [23.6, 2.2]), (z) => (z > 21.6 ? 0x8a6238 : z > 20.6 ? 0xa8bcc4 : 0x6a7c88), { cx: 10.6, cy: -20.6 });
    f.tube([[8.4, -23.4, 19], [8, -23.8, 13], [8.2, -23.6, 8.6]], [0.9, 0.6], INK.mid); f.orb(8.2, -23.6, 7.6, 1, 1, 1.5, INK.mid);
    return stand(f);
  }]],
  arms: [['shoulderR', () => {
    const f = piece(GRAIN.body, [-15, 23], [-20, 22], [-21, 18]);
    // The sleeve that was finished.
    for (const [z0, r0, r1, s, k] of [[-19, 15.4, 13.4, 6, -0.2], [-11, 16.6, 13.6, 7, 0.3]]) f.lathe(z0, 12 + (z0 > -15 ? 2 : 0), prof([z0, r0], [0, (r0 + r1) / 2], [8, r1 - 1.4], [14, 3]), (z, a, q, x) => {
      const e = z - z0 - zig(a, 0.52) * 4;
      if (e < 0 || x < -9 || (q < 0.86 && z < 3)) return null;
      return e < 0.9 ? P.edge : draft(a * 14, z + 30, 14 - z, k + (floor((a + 9) / 0.52) & 1 ? 0.25 : -0.2), s, { panel: 12 });
    }, { cx: 1, cy: 1 });
    return stand(f);
  }], ['shoulderL', () => {
    const f = piece(1.8, [-23, 15], [-20, 22], [-22, 18]);
    // And the sleeve that was only meant: its outline, and some of the shading.
    const at = (a, z, o = 0) => { const r = prof([-19, 15], [0, 14.4], [8, 12], [14, 3])(z) + o; return [-1 + cos(a) * r, 1 + sin(a) * r, z]; };
    const round = (z, o, a0 = 0, a1 = TAU) => Array.from({ length: 33 }, (_, i) => { const a = lerp(a0, a1, i / 32); return at(a, z + sin(a * 2 + o * 3) * 0.7, o); });
    for (const [z, o] of [[-18, 0.2], [-17, -0.3], [-1, 0], [9.6, 0]]) pencil(f, round(z, o, 0.6 + o, TAU + 0.4));
    for (let i = 0; i < 9; i++) { const a = 1.3 + i * 0.47; pencil(f, [-18, -12, -5, 1, 7, 11, 13.6].map((z) => at(a + sin(z * 0.1) * 0.06, z))); }
    for (let i = 0; i < 9; i++) pencil(f, [at(3.5 + i * 0.13, -16 + i * 0.8), at(3.9 + i * 0.13, -2 + i * 0.6)], 0.3, PENCIL.lo);
    f.orb(-1, 1, 13, 4.4, 4.4, 1.6, page(0.3));
    return stand(f);
  }], ['forearmR', () => {
    const f = piece(GRAIN.limb, 23, [-21, 27], [-33, 4]);
    f.lathe(-15, 1, prof([-15, 8.9], [-1, 9.4], [1, 9.6]), (z, a) => (wrapT(a * 9, 3) < 0.5 ? INK.lo : INK.mid), { cy: 1 });
    // Wide enough to lose a pen in, and black as far as the elbow.
    f.lathe(-32, 2.6, prof([-32, 20], [-18, 15.4], [-8, 12], [2.6, 10]), (z, a, q) => {
      const foot = -18 - max(0, sin(a)) ** 1.4 * 11 + zig(a, 0.4) * 2.6, e = z - foot;
      if (e < 0 || (q < 0.87 && z < -6)) return null;
      if (q < 0.94 && z < -6) return P.mid;
      const tide = z + sin(a * 3) * 1.4 + sin(a * 7 + 1);
      if (e < 0.9) return INK.edge;
      if (tide > -0.4) return draft(a * 13, z + 30, 4, 0.1, 6);
      if (tide > -2.2) return 0x6e6b68;
      return script(a * 13, z + 40, { gap: 3.6, s: 0.8, seed: 12 }) && e > 3 ? INK.hi : INK.mid;
    }, { cy: 1.6 });
    return stand(f);
  }], ['forearmL', () => {
    const f = piece(1.8, 23, [-21, 27], [-33, 4]);
    f.lathe(-14.8, 1, prof([-14.8, 8.7], [-1, 9.2], [1, 9.4]), (z, a) => (wrapT(a * 9 + z * 0.9, 4.6) < 0.5 && sin(a) < 0.2 ? PENCIL.hi : page(0.5)), { cy: 1 });
    const foot = (a) => -18 - max(0, sin(a)) ** 1.4 * 11, at = (a, z, o = 0) => { const r = prof([-32, 20], [-18, 15.4], [-8, 12], [2.6, 10])(z) + o; return [cos(a) * r, 1.6 + sin(a) * r, z]; };
    const hem = (o) => Array.from({ length: 41 }, (_, i) => { const a = o + (i / 40) * (TAU + 0.5); return at(a, foot(a) + sin(a * 4 + o * 9) * 0.5, o * 0.4); });
    pencil(f, hem(0)); pencil(f, hem(1.1), 0.3, PENCIL.lo);
    for (const z of [1, -4.6]) pencil(f, Array.from({ length: 33 }, (_, i) => at((i / 32) * TAU, z + sin(i * 0.4) * 0.4, -0.2)));
    for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.2, F = foot(a); pencil(f, [at(a, 2), at(a + 0.05, -7), at(a - 0.03, lerp(-7, F, 0.5)), at(a, F)]); }
    // Shading, on the side away from the lamp.
    for (let i = 0; i < 13; i++) { const a = 2.7 + i * 0.11; pencil(f, [at(a, -4 - i * 0.5), at(a + 0.34, -12 - i * 0.55), at(a + 0.5, -17 - i * 0.2)], 0.3, PENCIL.lo); }
    return stand(f);
  }], ['handR', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    fingers(f, (t, i, e) => (t > 0.3 && t < 0.38 ? INK.hi : e > 0.8 ? INK.lo : INK.mid), 2.15);
    return stand(f);
  }], ['handL', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // A hand, drawn: four fingers, and a line round each.
    for (let i = 0; i < 4; i++) { const y = -5.2 + i * 4.3; f.tube([[-8.7, y, -2.6], [-9.5, y, -8.4], [-6.6, y, -12.4], [0, y, -13.2], [6.4, y, -12.2], [8.8, y, -8.2]], 2.15, (t, q, X, Y) => (abs(Y - y) / 2.15 > 0.72 || abs(t - 0.34) < 0.03 || abs(t - 0.62) < 0.03 || t > 0.97 ? LEAD : page(0.5)), { flat: 0.94 }); }
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(1.08, 32, [-31, 31], [-47, 8]);
    // Galley pages under, all ink; over them the last draft, every line of it struck out.
    trunk(f, -45, -14, (z) => 17 - z * 0.27, (z) => 14.8 - z * 0.22, (z) => 15.2 - z * 0.27, (p) => { const k = zig(p.ang, TAU / 48), e = p.z + 44.6 - k; return e < 0 ? null : e < 1 ? INK.edge : k > 0.84 ? INK.lo : wrapT(p.ang, TAU / 24) < TAU / 48 ? INK.hi : INK.mid; }, { inner: 1.9, pow: 2.3 });
    trunk(f, -43, 2.4, (z) => 17.6 - z * 0.29, (z) => 15.4 - z * 0.24, (z) => 15.8 - z * 0.29, (p) => {
      const n = 11, w = TAU / n, i = floor((p.ang + 9 * w) / w), q = wrapT(p.ang, w) / w, foot = -41 + hash3(i, 2, 0, 4) * 9 + abs(q - 0.3) * 3, e = p.z - foot, gap = p.z < -8 && abs(q - 0.5) > 0.47 - (-8 - p.z) * 0.0016;
      if (e < 0 || gap || (p.front && abs(p.u) < 1 && p.z < -12)) return null;
      if (e < 0.95) return INK.edge;
      return draft(p.ang * 18, p.z + 60, 38 - p.z, i & 1 ? 0.25 : -0.3, i + 20, { ink: 68, struck: 0.92, panel: 10.28 });
    }, { inner: 1.7, pow: 2.3 });
    // The place he had got to.
    f.fill(-6, -31, -46, 6, -12, 4, (x, y, z) => {
      const t = (3 - z) / 46, at = 17 - z * 0.25, u = x - sin(t * 6) * 1, w = 2.7;
      if (abs(u) > w || abs(-y - at) > 0.95 || z < -43 + abs(abs(u) - w * 0.5) * 2.4 || t < 0) return null;
      if (z < -37) return wrapT(u, 1.6) < 0.7 ? null : WAX.hi;
      return abs(u) > w - 0.9 ? WAX.lo : sin(t * 15) > 0.55 ? WAX.hi : WAX.mid;
    });
    return stand(f);
  }], ['thigh', () => {
    // What shows when a leg comes through the skirts: more of the book.
    const f = piece(GRAIN.limb, [-12, 15], [-13, 14], [-29, 1]);
    f.lathe(-28, -3, prof([-28, 11.4], [-3, 10.2]), (z, a, q) => { const e = z + 28 - zig(a, 0.4) * 2.4; return q < 0.84 || e < 0 ? null : e < 0.9 ? INK.edge : draft(a * 11, z + 60, 40 - z, floor((a + 9) / 0.8) & 1 ? 0.1 : -0.4, 9, { ink: 66, struck: 0.9 }); }, { cx: 1, cy: 0.8 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-26, 17], [-10, 6]);
    // Brown carpet with a pattern that was red once, a felt sole, and the heel of it trodden flat.
    const weave = (a, b) => { const m = abs(wrapT(a, 7) - 3.5) + abs(wrapT(b, 7) - 3.5); return m < 1.2 ? 0xa07a38 : m < 2.3 ? 0x6c2018 : m > 3 && m < 3.8 ? 0x8a6a42 : 0x4e3420; };
    f.fill(-10, -25, -8.6, 12, 14, 4, (x, y, z) => {
      const u = x - 1, w = y < -14 ? 9.4 * sqrt(max(0, 1 - ((-14 - y) / 9.4) ** 2)) : 9.4, back = y > 4 ? ((y - 4) / 8) ** 2 + (u / 9.4) ** 2 : 0;
      if (abs(u) > w || back > 1) return null;
      if (z < -6.6) return z < -7.8 ? 0x1c1410 : 0x7a6a50;
      const h = y > 3 ? -4.4 + (y - 3) * 0.16 + sin(u * 1.1) * 0.4 : y > -4 ? 2 - (y + 4) * 0.75 : 2.4 - ((-4 - y) / 20) ** 2 * 7.2;
      const top = h - (u / 9.6) ** 2 * 2.6;
      if (z > top) return null;
      if (z < top - 1.6 && abs(u) < w - 1.6 && y > -19 && back < 0.66) return 0x241812;
      // Ink, dropped on both toes.
      if (y < -11 + sin(u * 1.3) * 1.6 + sin(u * 3 + 1) * 0.8 && hypot(u - 1, y + 20) < 9 + sin(atan2(y + 20, u - 1) * 5) * 2) return z > top - 0.9 && u < -2 && y < -15 && y > -17 ? INK.edge : INK.mid;
      if (y > 3) return z > top - 0.9 ? 0x8a6a42 : wrapT(u + y, 3) < 0.7 ? 0x2e1e14 : 0x4e3420;
      if (z > top - 1 && y > -5.4 && y < -3.2) return 0x8a6a42;
      return abs(u) > w - 1.7 ? weave(z * 1.2, y) : weave(u, y);
    });
    return stand(f);
  }]],
};
const shirt = (x, y) => (y % 5 === 0 ? P.lo : page(0.1));

/* ------------------------------ Thousandfold Leathers ------------------------------ */

const GREY = { lo: 0x2c2e36, mid: 0x4a4d58, hi: 0x666a76, edge: 0x868a94 };
/** Folded feathers lapped like scales, `w` wide and `h` tall, pointed, each with its crease: `u` across, `v` up. Gives [colour, how far it stands out 0 to 1]. */
function plumage(u, v, w, h, { tip = null, k = 0 } = {}) {
  const at = (row) => { const a = wrapT(u + (row & 1) * w * 0.5, w) / w - 0.5; return [a, (v - row * h) / h + 0.62 * (1 - abs(a) * 2)]; };
  // The row above hangs down over this one, to a point, and throws a shadow on it.
  const j = floor(v / h), up = at(j + 1), [a, t] = up[1] > 0 ? up : at(j), gap = up[1] > 0 ? 1 : -up[1];
  const c = t < 0.17 ? tip ?? P.edge : gap < 0.16 ? P.lo : abs(a) < 0.06 ? P.mid : page((a < 0 ? 0.45 : -0.45) + k);
  return [c, max(0, 1 - t * 0.9)];
}
const TAPE = (t, q, x, y, z, s) => (s > 0 ? WAX.hi : WAX.mid);

const leathers = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-20, 20], [-43, 28], [-13, 40]);
    const open = (x, z, w = 9.6) => hypot(x / w, (z - 7.4) / (z < 7.4 ? 17 : 9));
    dome(f, -7, 14, 30.6, 14.6, 15.8, 16, (p) => {
      const o = p.front ? open(p.u, p.z) : 9, far = abs(p.ang);
      if (o < 1) return null;
      if (o < 1.13) return INK.mid;
      // A crane is black from the cheek down the back of the neck, and red on the crown.
      const nape = far > 2.1 - max(0, 9 - p.z) * 0.09 && p.z < 19 - (PI - far) * 7;
      if (hypot(p.x / 8.4, (p.y + 1) / 9.4) < 1 + sin(atan2(p.y, p.x) * 6) * 0.05 && p.z > 24) return (floor(atan2(p.y, p.x) * 2.55) & 1) ? WAX.mid : WAX.hi;
      if (nape) return plumage(p.ang * 15, p.z, 6, 5.4, { tip: INK.edge })[1] > 0.93 ? INK.edge : wrapT(p.ang * 15, 6) < 3 ? INK.mid : INK.hi;
      const [k, e] = facet(p.ang, 8, 15);
      return e < 0.45 ? P.lo : page([0.6, -0.1, -0.5, 0.1, 0, -0.4, 0.2, 0.9][((k % 8) + 8) % 8]);
    }, { core: INK.lo, crown: 1.9, flare: (z) => (z < 4 ? (4 - z) * 0.01 : 0) });
    f.fill(-10, -20, -12, 10, -2, 17, (x, y, z) => (open(x, z, 9.4) < 0.99 ? 0 : null));
    // The beak: the brow of the hood drawn forward and folded over, long and quite straight.
    const B = [0, -41, 13.4], top = [0, -9, 30], brow = [0, -16, 24];
    for (const k of [-1, 1]) {
      const s = k < 0 ? 0.25 : -0.1, side = [k * 12.6, -10, 19], low = [k * 5.4, -18, 15.6];
      leaf(f, [top, side, [k * 6.4, -19, 20.4], brow], (e) => (e < 0.6 ? P.lo : page(s + 0.5)), 0.9);
      leaf(f, [brow, [k * 6.4, -19, 20.4], [k * 1.3, -33, 16.4], [0, -33, 17.6]], (e, u) => (e < 0.5 ? P.lo : page(s + 0.3)), 0.9);
      leaf(f, [side, [k * 6.4, -19, 20.4], low, [k * 10.4, -12.4, 15]], (e) => (e < 0.55 ? P.lo : page(s - 0.35)), 0.9);
      leaf(f, [[k * 6.4, -19, 20.4], [k * 1.3, -33, 16.4], [k * 0.9, -33, 14.8], low], (e) => (e < 0.45 ? P.lo : page(s - 0.6)), 0.9);
      // Its eye, ruled: one thick stroke, one thin, and the full stop between them.
      const E = [k * 7.4, -18.6, 19.4];
      f.tube([[k * 11.4, -12.6, 18.4], [k * 9, -16.4, 20.4], [k * 5.6, -20.8, 19.6]], [0.5, 1.15], INK.mid);
      f.orb(...E, 1.7, 1.7, 1.5, INK.mid); f.orb(E[0] + k * 0.9, E[1] - 1.1, E[2] + 0.5, 0.55, 0.55, 0.55, 0xe8e4d8);
      f.tube([[k * 9.4, -15.4, 16.8], [k * 4.6, -21.4, 17]], [0.4, 0.5], INK.mid);
    }
    f.tube([[0, -31, 16.2], [0, -36, 15], B], [1.8, 0.35], (t, q, x, y, z) => (z < lerp(15.4, 13, t) ? INK.lo : t > 0.2 ? INK.hi : INK.mid), { curve: false });
    // The collar of the hood laps over the shoulders in feathers.
    trunk(f, -9.6, -2, (z) => 15 - z * 0.2, (z) => 16 - z * 0.14, (z) => 16.4 - z * 0.2, (p) => { const q = zig(p.ang, TAU / 22), e = p.z + 9.6 - q * 3.8; if (e < 0 || open(p.u, p.z) < 1.12 && p.front) return null; return e < 1 ? (abs(p.ang) > 1.7 ? INK.edge : P.edge) : q < 0.1 ? P.lo : abs(p.ang) > 1.7 ? INK.mid : page(wrapT(p.ang, TAU / 11) < TAU / 22 ? 0.5 : -0.5); }, { inner: 1.6 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 26, [-26, 26], [-16, 56]);
    const A = prof([0, 16.6], [9, 15], [25, 17.6], [34, 17.4], [38, 13.4]), F = prof([0, 14.8], [9, 13.4], [24, 16.6], [33, 15.4], [38, 11.4]), B = prof([0, 14.8], [9, 13.4], [26, 14.8], [38, 11.4]);
    trunk(f, 0, 38, (z) => A(z) + 1.1, (z) => F(z) + 1.1, (z) => B(z) + 1.1, (p) => {
      const ax = abs(p.u), z = p.z;
      if (p.front && ax < 2.6 && z > 7) return p.d < 1.1 ? null : P.deep;
      if (p.front && ax < 3.9 && z > 7) return ax < 3.2 ? P.lo : P.edge;
      const [c, o] = plumage(p.u, z, 8, 6.4, { k: abs(p.ang) > 1.4 ? -0.15 : 0.1 });
      return p.d < (1 - o) * 1.1 ? null : c;
    }, { core: P.deep, skin: 2.6 });
    // Red cord across it, hole to hole.
    for (let i = 0; i < 6; i++) { const z = 10 + i * 4.4; for (const k of [-1, 1]) f.tube([[-3.6 * k, -F(z) - 1, z], [0, -F(z + 2) - 1.6, z + 2.2], [3.6 * k, -F(z + 4) - 1, z + 4.4]], 0.72, TAPE); }
    for (const [x, l] of [[-2.4, 9], [2.2, 7]]) { f.tube([[0, -F(9) - 1.4, 10], [x * 0.7, -F(7) - 2.4, 10 - l * 0.5], [x, -F(4) - 2, 10 - l]], 0.66, TAPE); f.orb(x, -F(4) - 2, 9.4 - l, 1.2, 1.1, 1.5, WAX.hi); }
    // A belt of plain black, folded, and a tail of feathers below it, longest and blackest behind.
    trunk(f, 2, 7.4, 17.8, 16, 15.8, (p) => (p.z < 2.9 || p.z > 6.5 ? INK.hi : abs(p.z - 4.7) < 0.45 && wrapT(p.u, 3) < 1.6 ? WAX.mid : INK.lo), { inner: 2, pow: 2.5 });
    trunk(f, -15, 3, (z) => 17.4 - z * 0.3, (z) => 15.4 - z * 0.24, (z) => 15.4 - z * 0.34, (p) => {
      const far = abs(p.ang) / PI, w = TAU / 14, q = (wrapT(p.ang + w / 2, w) / w - 0.5) * 2, foot = -lerp(4, 14.6, far) + abs(q) ** 1.6 * 4.4, e = p.z - foot;
      if (e < 0 || p.d < abs(q) * 0.6) return null;
      const dark = far > 0.42 && p.z < -3;
      return e < 0.9 ? (dark ? INK.edge : P.edge) : abs(q) < 0.08 ? (dark ? INK.lo : P.lo) : dark ? (q < 0 ? INK.hi : INK.mid) : page(q < 0 ? 0.5 : -0.5);
    }, { inner: 2, pow: 2.5 });
    // The collar: longer ones, that stand.
    const ruff = (z0, tall, r0, out, n, off, low) => f.fill(-26, -26, z0, 26, 26, z0 + tall, (x, y, z) => {
      const a = atan2(x, -y), w = TAU / n, i = floor((a - off) / w), q = ((a - off) / w - i - 0.5) * 2, lift = low + (1 - low) * ease(0.5, 2, abs(a)), h = tall * lift * (1 - 0.55 * abs(q) ** 1.7), e = z0 + h - z;
      const t = max(0, (z - z0) / tall), r = r0 + out * t ** 1.3 + abs(q) * 0.9 + (i & 1) * 0.5;
      if (e < 0 || abs(a) < 0.34 || abs(hypot(x, y * 1.05) - r) > 0.8) return null;
      return e < 1 ? P.edge : abs(q) < 0.09 ? P.lo : e < 5.4 && abs(a) > 1.2 ? (q < 0 ? INK.hi : INK.mid) : page((q < 0 ? 0.6 : -0.4) - t * 0.2);
    });
    ruff(33, 19, 13, 10.4, 15, 0.1, 0.3); ruff(32, 13.4, 14, 9.6, 13, 0.3, 0.36);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 27], [-17, 48], [-29, 21]);
    f.lathe(-17, -4, prof([-17, 11], [-4, 12.4]), (z, a, q, x) => (x < -9 || q < 0.78 ? null : z < -14.6 ? (z < -16 || z > -15.4 ? INK.lo : WAX.hi) : wrapT(a * 10, 4) < 0.6 ? GREY.lo : GREY.mid), { cx: 1, cy: 1 });
    f.orb(1.4, 1, 3, 14.6, 14, 12.6, (dx, dy, dz, x, y, z) => { if (x < -9 || z < -6) return null; const [c, o] = plumage(atan2(dy, dx) * 13, z, 8.17, 6.2, { k: dy < 0 ? 0.2 : -0.1 }); return hypot(dx, dy, dz) > 0.92 + o * 0.08 ? null : c; }, 2.2);
    // The wing, shut: three long pleats from the front of the shoulder back past the elbow, black at the ends.
    for (const [i, z0, z1, l, x] of [[2, 3, -21, 27, 13.4], [1, 9, -12, 35, 15.4], [0, 14.6, -2, 42, 16.8]]) {
      const A = [x - 3.6, -10 + i * 1.6, z0], M = [x + 2.6, -5, z0 - 3.4], D = [x - 1, -7 + i, z0 - 8.6], E = [x - 1 + i, l, z1], Q = [x + 3.4 + i, l - 7, z1 - 4.6], G = [x + i * 0.6, l - 14, z1 - 7.4];
      const skin = (k, s) => (e, u, v) => { const dip = 0.66 + sin(v * 0.9 + i) * 0.03, t = u / (l + 10); return t > dip ? (e < 0.7 ? INK.edge : k > 0 ? INK.hi : INK.mid) : e < 0.65 ? P.edge : script(u, v, { gap: 3.2, s: 0.84, seed: s + i, short: 0.9 }) && e > 1.5 && t > 0.12 ? 0x7c776e : page(k); };
      leaf(f, [A, E, Q, M], skin(0.75, 2), 0.72); leaf(f, [M, Q, G, D], skin(-0.55, 8), 0.72);
    }
    f.orb(14.6, -9, 9, 3, 2.6, 3, (dx, dy, dz) => (abs(dx + dz) < 0.3 || abs(dx - dz) < 0.3 ? WAX.lo : WAX.hi));
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-14, 20], [-18, 9]);
    // Stiff paper, its edge lapped over, and red tape round and round it.
    f.lathe(-15.6, 1, prof([-15.6, 11], [-12.4, 9.7], [-6, 9.6], [1, 10.4]), (z, a, q) => {
      if (q < 0.76) return null;
      if (z > 0 || z < -14.8) return P.edge;
      const k = wrapT(z + (a / TAU) * 3.7, 3.7);
      if (k < 1.35) return q < 0.93 ? WAX.lo : k < 0.35 ? WAX.lo : WAX.hi;
      if (q > 0.93) return null;
      return abs(a + 1.1) < 0.06 ? P.lo : page(a > -1.1 && a < 1.6 ? 0.35 : -0.4);
    }, { cy: 1 });
    for (const [k, l, w] of [[0, 15, 5], [1, 11, 4.4]]) { const y = 9 + k * 0.6, z = -2 - k * 5; leaf(f, [[1 - w, y, z + 3], [1, y + 1.6, z + 4], [1, y + 6, z + 4 + l * 0.5], [1 - w * 0.5, y + 4, z + l * 0.4]], page(0.5), 0.7); leaf(f, [[1, y + 1.6, z + 4], [1 + w, y, z + 3], [1 + w * 0.5, y + 4, z + l * 0.4], [1, y + 6, z + 4 + l * 0.5]], page(-0.4), 0.7); }
    f.tube([[5, -9.4, -12], [7, -11, -14.6], [5.6, -11.4, -17.2]], 0.7, TAPE); f.tube([[5, -9.4, -12], [3.4, -11.4, -14], [1.8, -11.4, -16]], 0.7, TAPE);
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    fingers(f, (t, i, e) => (t > 0.66 ? page(e > 0.7 ? -0.4 : 0.5) : e > 0.82 ? GREY.lo : t > 0.3 && t < 0.38 ? WAX.mid : GREY.mid), 2.1);
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-14, 24], [-18, 20], [-31, 5]);
    f.lathe(-28.6, -2, prof([-28.6, 9.8], [-3, 10.8]), (z, a, q) => (q < 0.8 ? null : z < -27.6 ? GREY.lo : abs(wrapT(a * 10, 7.8) - 3.9) < 0.4 ? GREY.lo : abs(wrapT(z + sin(a * 4), 8) - 4) < 0.5 ? GREY.hi : GREY.mid), { cx: 1, cy: 0.8 });
    // Narrow pleats, hung at the hip, short in front and long behind.
    f.fill(-9, -18, -24, 23, 19, 3, (x, y, z) => {
      const X = x - 1, Y = y - 0.8, a = atan2(Y, X), k = zig(a, 0.125), r = hypot(X, Y), R = 12.6 - z * 0.22 + k * 1.5, foot = -14.6 - ease(-1.4, 1.5, a) * 7 + (1 - k) * 1.2, e = z - foot;
      if (abs(a) > 1.78 || e < 0 || abs(r - R) > 0.85) return null;
      if (z > 1.4) return INK.mid;
      if (e < 0.9) return INK.mid;
      if (e < 3.4) return wrapT(a, 0.25) < 0.125 ? WAX.hi : WAX.mid;
      return e < 4 ? P.lo : wrapT(a, 0.25) < 0.125 ? page(0.7) : page(-0.75);
    });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-17, 15], [-25, 8]);
    // Tall boots: white to the calf, black below, tied under the knee in red.
    f.lathe(-24, 1.4, prof([-24, 9], [-15, 9.9], [-6, 11], [1.4, 11.2]), (z, a, q) => {
      if (q < 0.76) return null;
      const top = 0.4 - zig(a, 0.45) * 3.4, split = -11 - zig(a + 0.2, 0.45) * 4;
      if (z > top) return null;
      if (z > top - 0.9) return P.edge;
      if (z > -7.4 && z < -5.8) return WAX.hi;
      if (z < split) return z > split - 0.9 ? INK.edge : wrapT(a, 0.9) < 0.45 ? INK.hi : INK.mid;
      return abs(wrapT(a, 0.9) - 0.45) < 0.05 ? P.lo : page(wrapT(a, 0.9) < 0.45 ? 0.5 : -0.4);
    }, { cx: 1, cy: 0.6 });
    for (const k of [-1, 1]) leaf(f, [[1, -11.4, 6], [1 + k * 7, -8.4, 1], [1, -12, -5]], (e) => (e < 0.6 ? P.edge : page(k < 0 ? 0.7 : -0.3)), 0.8);
    f.orb(11.6, -2, -6.6, 1.6, 1.6, 1.6, WAX.hi); for (const s of [0, 1]) f.tube([[11.8, -2, -6.6], [13 + s * 0.6, -3 + s * 3, -10], [12.4, -4 + s * 4, -13]], 0.7, TAPE);
    return stand(f);
  }], ['chest', () => {
    const f = piece(1.7, [4, 26], [-28, -12], [-43, 7]);
    // Seven cranes on a red thread. They turn to face the wind, so no two of them agree.
    f.tube([[11, -15.6, 4.8], [12.4, -18.4, 2], [13.4, -20.4, -6], [13.8, -21, -22], [13.8, -21, -40]], 0.42, TAPE);
    f.orb(11.2, -16.6, 4.6, 1.9, 1.7, 1.9, WAX.hi);
    for (let i = 0; i < 7; i++) { const a = sin(i * 2.3) * 0.95, z = -3 - i * 5.6; crane(f, [lerp(12.9, 13.8, min(1, i * 0.4)), i ? -21 : -20, z], 5.4, { ahead: [sin(a), -cos(a), 0], cols: i === 3 ? [WAX.hi, WAX.mid, WAX.lo, INK.mid] : [P.edge, P.hi, P.lo, INK.mid], lift: 0.5, h: 0.3 }); }
    f.orb(13.8, -21, -41, 1.1, 1.1, 1.5, WAX.hi);
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-29, 18], [-9, 5]);
    f.lathe(-8.2, 3, prof([-8.2, 8.8], [-2, 8.6], [3, 9.2]), (z, a, q) => (z < -7 ? INK.lo : q > 0.9 && wrapT(a, 0.9) < 0.45 ? INK.hi : INK.mid), { cx: 1, cy: 1 });
    f.orb(1, -6, -8.2, 9.3, 12.4, 8.6, (dx, dy, dz, x, y, z) => (z < -8.2 ? null : z < -7.2 ? INK.lo : abs(wrapT(x - 1 + 1.6, 3.2) - 1.6) < 0.4 ? INK.lo : wrapT(x + 0.6, 6.4) < 3.2 ? INK.hi : INK.mid));
    // Three toes, a fold down each, and one behind.
    for (const [a, l, w] of [[-0.42, 20, 3.5], [0, 24, 3.9], [0.42, 20, 3.5]]) {
      const tip = [1 + sin(a) * l, -cos(a) * l, -7.4], root = [1 + sin(a) * 4, -4, 1], sx = cos(a), sy = sin(a);
      for (const k of [-1, 1]) leaf(f, [root, [1 + sin(a) * 9 + k * w * sx, -cos(a) * 9 + k * w * sy, -7.2], tip], (e, u, v) => (e < 0.6 ? INK.edge : k < 0 ? INK.hi : INK.mid), 0.9);
      f.tube([[1 + sin(a) * 6, -cos(a) * 6, -6], [1 + sin(a) * (l - 2), -cos(a) * (l - 2), -7]], [w * 0.8, 0.9], INK.mid, { curve: false, flat: 0.9 });
      f.tube([[1 + sin(a) * (l - 3), -cos(a) * (l - 3), -6.6], [1 + sin(a) * (l + 2.4), -cos(a) * (l + 2.4), -7.6]], [1.3, 0.3], P.edge, { curve: false });
    }
    f.tube([[1, 8, -4], [1, 13, -5.4], [1, 16.6, -7.4]], [2.6, 0.4], (t) => (t > 0.7 ? P.edge : INK.mid));
    return stand(f);
  }]],
};
const greyUnder = (x, y) => (y % 6 === 0 ? GREY.lo : GREY.mid);

/* ------------------------------ what is hung about the neck ------------------------------ */

/** The Bookmark: a length of dark silk, her crown at one end and a pawn at the other. */
const paperqueenneck = (worn) => necklace(worn, (f) => {
  const silk = (t, u, e) => (e < 0.55 ? 0x2c0a14 : sin(t * 19) > 0.5 ? 0x7a1e34 : sin(t * 19) < -0.7 ? 0x3c0e1c : 0x5a1626);
  // Crossed once, and the two ends let down, one longer.
  for (const [k, l, y] of [[-1, 24, 0.6], [1, 14, 2.6]]) {
    const P0 = [[k * -6, 15, y - 0.6], [k * 0.4, 9, y], [k * 5.4, 1, y + 0.4], [k * 5, 8 - l, y]], S = smooth(P0, 10);
    for (let i = 1; i < S.length; i++) leaf(f, [[S[i - 1][0] - 2.9, S[i - 1][1] + k * 0.9, S[i - 1][2]], [S[i - 1][0] + 2.9, S[i - 1][1] - k * 0.9, S[i - 1][2]], [S[i][0] + 2.9, S[i][1] - k * 0.9, S[i][2]], [S[i][0] - 2.9, S[i][1] + k * 0.9, S[i][2]]], (e, u) => silk(i / S.length, u, min(u, 5.9 - u)), 0.62);
  }
  f.orb(0, 10.4, 2.4, 4.2, 3.2, 2.6, (dx, dy) => (abs(dx * 0.6 + dy) < 0.16 ? 0x2c0a14 : dy > 0 ? 0x7a1e34 : 0x5a1626));
  // The crown.
  f.fill(-11.6, -29, -5.6, 2, -14, 6.6, (x, y, z) => {
    const X = x + 5, Z = z - 0.6, r = hypot(X, Z), a = atan2(X, Z), R = 5 + (y + 24) * 0.12, t = abs(wrapT(a, TAU / 7) / (TAU / 7) - 0.5) * 2, top = -19.2 + (1 - t) * 4.2;
    if (r > R || y > top || y < -25.4 || r < R - 1.3) return null;
    if (y < -23.8) return wrapT(a * 1.4, 1) < 0.3 ? WAX.hi : gold(0.7);
    return y > top - 0.9 ? gold(0.9) : abs(y + 22.8) < 0.5 ? gold(-0.6) : gold(0.3);
  });
  for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * TAU; f.orb(-5 + sin(a) * 5.7, -14.6, 0.6 + cos(a) * 5.7, 1, 1, 1, 0xc8c0ae); }
  f.orb(-5, -19, 0.6, 3.4, 3.2, 3.4, (dx, dy) => (dy > 0.3 ? 0x7a1e34 : 0x5a1626));
  // The pawn, turned from the same bone as the rook.
  const R = prof([-23, 4.4], [-21.4, 4.5], [-20.4, 3.2], [-18.4, 2.2], [-14.8, 1.7], [-14, 2.9], [-13.2, 2.7], [-12.4, 1.6]);
  f.fill(0, -23, -4, 11, -6, 7.4, (x, y, z) => { const r = hypot(x - 5.2, z - 2), h = hypot(r, y + 10) < 3.3; if (!h && (y > -12.4 || r > R(y))) return null; return !h && (abs(y + 21) < 0.5 || abs(y + 13.2) < 0.4) ? 0x8a7c62 : x < 4.4 && (h ? y > -9.4 : true) ? 0xd2c8b2 : 0xaaa088; });
  f.tube([[5, -5.6, 2], [5.1, -7.4, 2]], 1.5, gold(0.5));
}, { top: 15, r: 1.9, low: 32, link: (t) => (wrapT(t * 30, 1) < 0.14 ? 0x2c0a14 : wrapT(t * 30, 1) > 0.7 ? 0x7a1e34 : 0x5a1626) });

/** The Full Stop: one round black drop on a gold chain. It is the last thing in the book. */
const unfinishedneck = (worn) => necklace(worn, (f) => {
  f.orb(0, -3.4, 2, 9.4, 9.4, 8.2, (dx, dy, dz) => {
    const g = hypot(dx + 0.36, dy - 0.42), q = hypot(dx, dy);
    if (g < 0.17) return 0xf0f4ff;
    if (g < 0.25) return WET.edge;
    // The light goes in at the top and comes round the bottom of it blue.
    if (dy < -0.3 && q > 0.68 && q < 0.84 && abs(dx) < 0.6) return lit(q > 0.74 ? 0x3a62d0 : 0x1c3488);
    return dz > 0 && hypot(dx - 0.3, dy + 0.3) < 0.28 ? WET.hi : WET.mid;
  });
  // Held in three gold claws, like something that might get away.
  for (const a of [PI / 2, PI / 2 + 2.3, PI / 2 - 2.3]) { const c = cos(a), d = sin(a); f.tube([[c * 7.4, -3.4 + d * 7.4, -2.6], [c * 10.2, -3.4 + d * 10.2, 1.4], [c * 8.4, -3.4 + d * 8.4, 6.4]], [1.5, 0.8], (t) => gold(t > 0.7 ? 0.9 : 0.1)); }
  f.orb(0, -3.4, -4.6, 7, 7, 2.2, (dx, dy) => (wrapT(atan2(dy, dx) * 2.865, 1) < 0.3 ? gold(-0.8) : gold(0.1)));
  for (const k of [0, 1]) f.tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [sin(a) * 2, 9.6 + k * 3.2 + cos(a) * 2.2, 1]; }), 0.8, gold(k ? 0.3 : 0.9), { curve: false });
  // The one that got away from it: a small dot beside the large one, and a smaller.
  f.tube([[0, -12.4, 2], [0, -15.4, 2]], [1.3, 0.55], WET.mid); f.orb(0, -17, 2, 1.7, 2.2, 1.7, (dx, dy) => (dx < -0.2 && dy > 0.1 ? 0xb0c0f4 : WET.mid));
}, { top: 14, r: 1.15, link: (t) => (wrapT(t * 44, 1) < 0.24 ? gold(-1) : wrapT(t * 22, 1) < 0.5 ? gold(0.9) : gold(0)) });

/* ------------------------------ rings ------------------------------ */

const VOW = words('PROMISE');
/** The Wax Seal: a heavy signet with the wax still on it, and his word round it the way a seal has to have it. */
const foldedring = () => finger((a, r, z) => {
  const u = a * 15, e = 5.4 - abs(z) - abs(a) * 0.5;
  if (abs(a) > 2.2 && abs(wrapT(a, 0.16) - 0.08) < 0.024) return gold(-0.8);
  if (e < 1 || r < 13.3) return gold(0.9);
  return e < 1.7 ? gold(-0.8) : abs(wrapT(u + z, 5) - 2.5) < 0.35 || abs(wrapT(u - z, 5) - 2.5) < 0.35 ? gold(-0.3) : gold(0.3);
}, (f) => {
  // The shoulders of it, and the table the wax sits on.
  f.fill(-15, 9, -13, 15, 22, 13, (x, y, z) => { const t = (y - 9) / 13, r = hypot(x, z * 1.06), R = 7.4 + t * 5.6; if (hypot(x, y) < 12.5 || r > R || abs(z) > 5 + t * 8.4) return null; return y > 20.4 ? gold(0.9) : y > 18.8 ? (wrapT(atan2(z, x) * 4.77, 1) < 0.4 ? gold(-0.8) : gold(0.5)) : abs(wrapT(atan2(z, x), TAU / 8) - TAU / 16) * r < 0.5 ? gold(-0.6) : gold(r > R - 1 ? 0.4 : 0); });
  const edge = (a) => 12.6 + sin(a * 3 + 1) * 0.9 + sin(a * 5) * 0.6;
  f.fill(-15, 21, -15, 15, 29.4, 15, (x, y, z) => {
    const r = hypot(x, z), a = atan2(x, z), R = edge(a), o = r / R;
    if (o > 1) return null;
    // Seen from above with its foot toward you: what is pressed is the fold, a corner turned down, and the word about it, backwards.
    const u = -x, v = -z, ring1 = r > 7 && r < 10, s = 0.62, w = wrapT(atan2(u, v) + 1.84, TAU) * 4.9;
    const letter = ring1 && VOW(w, r - 7.1, s), m = max(abs(u), abs(v)), fold = m < 4.5 && !(u + v > 5.4), flap = fold && u + v > 1.6 && u > -0.4 && v > -0.4;
    const top = o > 0.84 ? 27.4 + 1.6 * sqrt(max(0, 1 - ((o - 0.92) / 0.09) ** 2)) : 25.6 + (letter ? 1.2 : flap ? 1.9 : fold ? 0.9 : 0);
    if (y > top) return null;
    if (y < top - 1) return WAX.mid;
    return letter || flap ? WAX.edge : fold ? WAX.hi : o > 0.84 ? (x - z > 0 ? WAX.hi : WAX.edge) : abs(r - 6.1) < 0.35 ? WAX.lo : 0x701619;
  });
  // Where it ran, before it set.
  for (const [x, z, l] of [[9.6, 8.6, 7], [-11.4, 4.4, 5], [3, -12.6, 8]]) { f.tube([[x, 26, z], [x * 1.06, 22, z * 1.06], [x * 1.02, 25 - l, z * 1.02]], [2, 1.3], (t, q, X, Y, Z, s) => (s > 0 ? WAX.hi : WAX.mid)); f.orb(x * 1.02, 24.6 - l, z * 1.02, 1.8, 2, 1.8, (dx, dy) => (dx - dy < -0.4 ? WAX.edge : WAX.hi)); }
}, { half: (a) => 5.4 - abs(a) * 0.5, r1: (a) => 16.6 - abs(a) * 0.3, K: 2, high: 32 });

/** The Stain. Not a ring at all: a wet black mark round the finger, the same on both sides, with legs to it. */
const inkblotring = () => {
  const width = (a) => 2.6 + sin(abs(a) * 5) * 1.1 + sin(abs(a) * 9 + 1) * 0.7, R = (a, z) => 15.2 + cos((z / width(a)) * 1.4) * 1 + sin(abs(a) * 7) * 0.3;
  const wet = (x, y, z) => { const g = sin(abs(x) * 0.55 + y * 0.7 + abs(z) * 0.5); return g > 0.975 ? 0xa8b8f0 : g > 0.86 ? WET.edge : g < -0.6 ? WET.lo : WET.mid; };
  return finger((a, r, z) => wet(sin(a) * r, cos(a) * r, z), (f) => {
    // The blot itself lies on the back of the finger, folded once down the middle, and is very nearly a beetle.
    const L = [[0, 0, 5.4], [0, 6, 4.2], [0, 11, 3.2], [0, -6.4, 4.6], [3.4, 3, 3.6], [3.6, -4, 3.8], [2.2, 14, 1.5]];
    f.fill(-15, 11, -17, 15, 23, 17, (x, y, z) => {
      const ax = abs(x), base = sqrt(max(0, 15.4 ** 2 - min(x * x, 200)));
      let s = 0;
      for (const [lx, lz, r] of L) s += (r * r) / ((ax - lx) ** 2 + (z - lz) ** 2 + 1.2);
      if (s < 1.15) return null;
      const h = base + min(4.4, (s - 1.15) * 1.9 + 0.8);
      if (y > h || y < base - 2.4 || hypot(x, y) < 12.5) return null;
      // A pale seam down it, where the page was shut; two small lights where it would have eyes.
      if (ax < 0.4 && y > h - 0.8) return WET.edge;
      if (hypot(ax - 1.9, z - 10.6) < 0.95 && y > h - 1.2) return lit(0x8ab0ff);
      return hypot(ax - 2.6, z - 1.4) < 1.1 ? 0xb8c6f6 : wet(x, y, z);
    });
    // Six legs and two long drops, the one side the image of the other.
    for (const k of [-1, 1]) for (const [z0, z1, out, r] of [[7, 13.4, 13, 1], [1.6, 3.6, 15.4, 1.1], [-3.6, -6.6, 15, 1.1], [-7.4, -14, 11.4, 1]]) {
      const at = (d, z, up = 0) => { const a = d / 15.6; return [k * sin(a) * (15.6 + up), cos(a) * (15.6 + up), z]; };
      const end = at(out, z1);
      f.tube([at(3, z0, 1.2), at(out * 0.6, lerp(z0, z1, 0.4), 2.4), end], [1.7, r * 0.66], (t, q, x, y, z) => wet(x, y, z)); f.orb(...end, r * 1.5, r * 1.5, r * 1.7, (dx, dy) => (dy > 0.3 && dx * k < 0.1 ? 0xa8b8f0 : WET.mid));
    }
  }, { half: width, r1: R, K: 2.2, high: 30, wide: 24 });
};

/* ------------------------------ the thousandth crane ------------------------------ */

/** Cranes strung wing to wing on red thread, row under row, and one of them gold. */
function cranewyrmcape() {
  const f = forge({ K: 1.75, x: 31, y: [-70, 12], z: [-24, 16] });
  const wide = (d) => lerp(13.6, 21, (d / 64) ** 0.8), back = (x, d) => { const w = wide(d), u = min(1, abs(x) / w); return -3.2 - (1 - u * u) * 3.6 - sin(x * 0.4 + d * 0.02) * (0.6 + d * 0.022) - (d / 64) ** 2 * 1.6; };
  // The net they hang on: grey gauze, thin enough to forget, and the threads down it.
  f.fill(-24, -62, -18, 24, 0.5, 3, (x, y, z) => {
    const d = -y;
    if (abs(x) > wide(max(0, d)) - 0.6 || d > 61 - (abs(x) % 6.4) * 0.3) return null;
    const o = z - back(x, max(0, d)) - 0.6;
    if (abs(o) > 0.62) return null;
    return abs(wrapT(x, 3.05) - 1.52) < 0.36 ? WAX.mid : wrapT(x + d, 6) < 0.6 || wrapT(x - d, 6) < 0.6 ? 0x5c5a60 : 0x3a3a42;
  });
  const rows = 11;
  for (let j = rows - 1; j >= 0; j--) {
    const d = 4 + j * 5.5, w = wide(d), n = Math.round(w / 3.5) - (j & 1), step1 = (w * 2) / n;
    for (let i = 0; i < n; i++) {
      const x = -w + (i + 0.5) * step1, z = back(x, d) - 1.3, h = hash3(i, j, 0, 41), one = j === 4 && i === floor(n * 0.66), turn = (h - 0.5) * 0.4;
      // Every one a little different in the white, and a few cut from a page with writing on it.
      const cols = one ? [gold(0.9), gold(0.4), gold(-0.6), gold(-0.6)] : h > 0.9 ? [0xb0aca2, 0x8a8680, 0x5c5a58, INK.mid] : h > 0.55 ? [P.edge, P.mid, P.lo, INK.mid] : [0xddd6c2, 0xa89f88, 0x766c56, INK.mid];
      crane(f, [x, -d, z], one ? 4.4 : step1 * 0.6, { ahead: [turn, -0.94, -0.32], up: [0, 0.3, -0.95], cols, lift: 0.3, sweep: 0.62, chord: 0.5, h: 0.34 });
    }
  }
  for (const k of [-1, 0, 1]) f.tube([[k * 9, -60, back(k * 9, 60)], [k * 9.4, -65, back(k * 9, 60) - 0.6]], 0.5, WAX.hi);
  for (const k of [-1, 0, 1]) f.orb(k * 9.4, -65.6, back(k * 9, 60) - 0.6, 1.3, 1.7, 1.3, WAX.hi);
  // The collar: the red thread gathered to a cord, and a large crane on either shoulder to hold it.
  f.tube(Array.from({ length: 25 }, (_, i) => { const u = i / 12 - 1; return [u * 14.4, 0.8 + (1 - u * u) * 1.6, 3.6 - (1 - u * u) * 9]; }), 1.9, (t, q, x, y, z, s) => (wrapT(t * 26 + s * 0.12, 1) < 0.3 ? WAX.lo : s > 0 ? WAX.hi : WAX.mid));
  for (const k of [-1, 1]) crane(f, [k * 13.4, 1.8, 5.4], 9.4, { ahead: [k * 0.3, 0.1, 0.95], up: [0, 1, 0], cols: [0xddd6c2, P.hi, P.lo, INK.mid], lift: 0.42, h: 0.45 });
  f.tube([[-11, 0, 8.4], [-5, -3.4, 11], [0, -4.4, 11.6], [5, -3.4, 11], [11, 0, 8.4]], 0.9, (t) => (wrapT(t * 16, 1) < 0.3 ? WAX.lo : WAX.hi));
  return f.done();
}

/* ------------------------------ what lies in a bag ------------------------------ */

const PART = [words('AND IT WAS'), words('ONLY THEN'), words('THAT THE')];
/** A page as thick as hide, curling, with half of a sentence on it. */
function looseleaf() {
  const f = forge({ K: 2, x: 23, y: [-16, 16], z: [-4, 50] });
  const bend = (x, z) => sin((z - 4) * 0.085) * 3 + ((x - 4) / 18) ** 2 * 5 - 4, edge = (z) => 16.4 + sin(z * 0.5) * 0.3 - (z > 30 ? 0 : 0);
  f.fill(-20, -15, -1, 20, 14, 47, (x, y, z) => {
    const o = y - bend(x, z), torn = 15.6 - noise(z, 0, 0, 1.3, 3) * 2.6 - sin(z * 0.24) * 1.4, e = min(x + edge(z), z, 46 - z);
    if (abs(o) > 1.15 || e < 0 || x > torn || x - 2 + (z - 33) > 20) return null;
    if (o > -0.5 && o < 0.5 && (e < 0.6 || x > torn - 0.7)) return P.lo;
    if (x > torn - 1) return 0xe0d8c4;
    if (e < 0.7) return P.edge;
    // A hard fold either way across it.
    if (abs(z - 23) < 0.45 || abs(x + 1) < 0.4) return P.lo;
    const k = (x < -1 ? 0.35 : -0.15) + (z > 23 ? 0.15 : -0.2);
    if (o < 0) for (const [i, t] of PART.entries()) if (t(x + 12.6, z - 33.4 + i * 9.4, 0.98)) return INK.line - 0x141414;
    if (o < 0 && z < 10.4 && z > 3 && script(x + 30, z, { gap: 3, s: 0.5, seed: 3 })) return 0x6a655e;
    return page(k - (noise(x, z, 0, 4, 6) > 0.84 ? 0.2 : 0));
  });
  // The corner somebody turned down to come back to.
  leaf(f, [[6.6, bend(6.6, 45) - 1.4, 45.6], [15.4, bend(15.4, 37) - 1.4, 36.8], [7.4, bend(7, 36) - 3.8, 35.6]], (e) => (e < 0.7 ? P.edge : page(-0.7)), 0.8);
  return f.done({ whole: false });
}
/** A lump of the Blot. It has put out a few feelers, and begun a word. */
function livingink() {
  const f = forge({ K: 2.1, x: 24, y: 20, z: [-1, 36] });
  const B = [[0, 0, 11, 11.4], [-7.4, 2, 6.4, 7.4], [7.6, -1.6, 7, 7.6], [1, 1, 20, 7], [-3, -6, 6, 6.4]];
  f.fill(-22, -18, 0, 22, 18, 34, (x, y, z) => {
    let s = 0;
    for (const [a, b, c, r] of B) s += (r * r) / ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 + 0.5);
    if (s < 1.25) return null;
    // Split where it has been handled, and what is inside goes round and round, slowly, and is lit.
    const a = atan2(z - 12, x), r = hypot(x * 0.9, z - 12), c = abs(wrapT(r * 0.16 - a * 1.3 + sin(y * 0.2) * 0.4, PI) - PI / 2), skin = s < 1.72;
    if (y < 2 && c < 0.1 && r < 14 && r > 1.6) return skin ? 0 : lit(c < 0.05 ? 0x8ab0ff : WET.glow);
    if (!skin) return y < 4 && r < 14.4 ? lit(0x1c3488) : WET.lo;
    if (y < 2 && c < 0.17 && r < 15) return WET.edge;
    const g = sin(x * 0.3 + z * 0.24 + y * 0.2);
    return g > 0.94 ? 0x9aa8e0 : g > 0.7 ? WET.hi : noise(x, y, z, 3, 7) > 0.84 ? 0x23263a : WET.mid;
  });
  for (const [p, r] of [[[[-9, -2, 6], [-15, -6, 9], [-19, -8, 5], [-20, -9, 1]], 2], [[[9, -3, 8], [15, -7, 12], [18.4, -9, 7], [18, -10, 1]], 1.9], [[[2, 0, 24], [4, -1, 29], [8.6, -1, 31], [9.6, -1, 27.4]], 2]]) { f.tube(p, [r, r * 0.42], (t, q, x, y, z, s) => (s > r * 1.2 ? WET.edge : WET.mid)); const e = p[p.length - 1]; f.orb(e[0], e[1], max(1.2, e[2]), r * 0.95, r * 0.95, r * 1.05, (dx, dy, dz) => (dx < -0.1 && dz > 0.2 ? 0xa8b8f0 : WET.mid)); }
  f.fill(-20, -18, 0, 21, 14, 1.2, (x, y, z) => (hypot(x * 0.84, y * 1.1 + 2) < 13.4 + sin(atan2(y, x) * 7) * 2 + sin(atan2(y, x) * 4 + 1) * 1.4 ? (z > 0.6 && sin(x * 0.4 - y * 0.3) > 0.8 ? WET.hi : WET.mid) : null));
  return f.done();
}
/** A feather creased out of one square sheet, somebody's letter still legible along it. */
function cranefeather() {
  const f = forge({ K: 2.1, x: [-17, 19], y: 9, z: [-10, 50] });
  const spine = (t) => [lerp(-5, 6, t) + sin(t * PI) * -4.4, sin(t * PI) * 2.4 - 1.2, lerp(-6, 47, t)], n = 8;
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
    const t = 0.16 + (i / n) * 0.84, u = 0.16 + ((i + 1) / n) * 0.84, A = spine(t), B = spine(u), w = (q) => (k > 0 ? 10 : 7.6) * sin(min(1, q * 1.1 + 0.08) * PI) ** 0.5 * (q > 0.9 ? 0.5 : 1);
    const s = k * (i & 1 ? 1 : -1), D = [A[0] + k * w(t) * 0.9, A[1] - 1.5, A[2] + 7.4], E = [B[0] + k * w(u) * 0.9, B[1] + 1.9, B[2] + (i === n - 1 ? 2 : 6.6)];
    const black = i >= n - 2;
    leaf(f, [A, B, E, D], (e, a, v) => (e < 0.45 ? (black ? WET.edge : P.edge) : black ? (s > 0 ? INK.hi : INK.mid) : script(v + i * 7, a + 0.7, { gap: 2.5, s: 0.48, seed: 14 + i + k, short: 0.6 }) && e > 0.9 ? 0x5e5a5a : page(s > 0 ? 0.55 : -0.6)), 0.5);
  }
  const S = Array.from({ length: 17 }, (_, i) => spine(i / 16));
  f.tube(S, [1.25, 0.4], (t, q, x, y, z, s) => (t < 0.05 ? P.lo : s > 0 ? P.edge : P.mid), { curve: false });
  f.lathe(-1.4, 0.8, 1.8, (z) => (wrapT(z, 0.8) < 0.3 ? WAX.lo : WAX.hi), { cx: spine(0.1)[0] + 0.2, cy: spine(0.1)[1] });
  return f.done();
}

const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0xa8946c, hot: 0xfffaf0 });
export const tale = {
  regalia: { foldedset: foldplate, unfinishedset: manuscript, craneset: leathers },
  under: { foldedset: { helm: () => INK.lo, body: quiltUnder, arm: quiltUnder, legs: quiltUnder, boots: () => INK.lo }, unfinishedset: { helm: () => INK.lo, body: shirt, arm: shirt, legs: (x, y) => (x % 4 === 0 ? INK.lo : INK.hi), boots: (x, y) => (y % 2 ? 0x6a6258 : 0x7c7468), open: true }, craneset: { helm: () => INK.lo, body: greyUnder, open: true } },
  cover: { foldedset: { skin: quiltUnder, belt: (x, y, z, b) => (b ? AU.hi : INK.lo) }, unfinishedset: { skin: shirt, belt: () => INK.mid }, craneset: { skin: greyUnder, belt: () => INK.lo } },
  weapons,
  offhand: { unfinisheddual: 'unfinishedshear' },
  shields: { foldedshield },
  capes: { cranewyrmcape },
  necks: { paperqueenneck, unfinishedneck },
  rings: { foldedring, inkblotring },
  materials: { looseleaf, livingink, cranefeather },
  trails: {
    foldedsword: swing(0.3, 1.34), paperqueenhammer: swing(0.58, 0.94), paperqueendagger: swing(0.14, 0.72), unfinishedgreatsword: swing(0.5, 1.94), unfinisheddual: swing(0.3, 1.06),
    inkblotscythe: { b: [-0.1, 0, 1.4], t: [-0.58, 0, 1], col: 0x3a62d0, hot: 0xd0e0ff },
  },
};
