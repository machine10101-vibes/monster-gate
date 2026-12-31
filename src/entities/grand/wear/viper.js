import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, ease, prof, line, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { drape, noise, step, wrapT } from '../castleKit.js';
import { finger, necklace } from '../trinkets.js';

/**
 * What came up out of the Dry Cistern (src/data/lowGear.js): the coat Nazreth shed and what she spat venom with, what
 * Harrat broke the well with, and a plate of the tortoise. Copper scale over dark green leather, plum silk, sand cloth
 * and gilding, all of it a long time underground: the copper has gone green wherever nobody was looking.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI } = Math;
const TAU = PI * 2;
const COP = { lo: 0x1e0c05, dark: 0x3a1c0c, mid: 0x552812, hi: 0x6f3a19, edge: 0x99602f };
const GILT = { lo: 0x2c1b06, mid: 0x583a0c, hi: 0x805614, edge: 0xb48428 };
const LEAF = { lo: 0x0e160d, mid: 0x1c2c1a, hi: 0x2e4226 };
const SKIN = { lo: 0x0a1a12, mid: 0x173322, hi: 0x254a2f, edge: 0x456a3a };
const BELLY = { lo: 0x4a3a20, mid: 0x7a6238, hi: 0x988050, edge: 0xb69e6c };
const PLUM = { lo: 0x1c0916, mid: 0x3a142e, hi: 0x5a2047, edge: 0x7c3465 };
const SAND = { lo: 0x43351f, mid: 0x6c5738, hi: 0x8c744e };
const VERD = { lo: 0x1a3c36, mid: 0x2c5a50, hi: 0x487c6e };
const WOOD = { lo: 0x1a100a, mid: 0x32211a, hi: 0x4c3426 };
const ROPE = { lo: 0x4a3a22, hi: 0x8a744c };
/** Her venom, 0 to 1. It is the only light down there that is hers. */
const venom = (h) => lit(h > 0.8 ? 0xe8ffb0 : h > 0.5 ? 0xa4e03c : h > 0.25 ? 0x62a01e : 0x2e5c12);

/* ------------------------------ surfaces ------------------------------ */

/**
 * Overlapping scales, points down: `u` across and `v` up, each `w` by `h`. Under 0 is the gap at a scale's corner, where
 * the one below shows; from there it climbs to 1 at the root. The second figure is the scale's own number.
 */
const lap = (u, v, w, h) => {
  const row = floor(v / h), a = u / w + (row & 1) * 0.5, col = floor(a), x = (a - col - 0.5) * 2;
  return [v / h - row - 0.5 * x * x * abs(x), hash3(col, row, 0, 17), x];
};
/** Those scales in a ramp, cut into the piece: `d` is how deep the voxel is. Null carves. */
const scaled = (R, u, v, d, { w = 3.6, h = 3.4, M = met, green = 0.05, k = 1 } = {}) => {
  const [e, n, x] = lap(u, v, w, h);
  if (e < 0) return d < 0.7 ? null : M(R.lo);
  if (n < green) return M(tone(e < 0.2 ? VERD.hi : e < 0.66 ? VERD.mid : VERD.lo, k));
  if (e < 0.16) return M(tone(R.edge, k));
  if (e > 0.72) return M(tone(R.lo === COP.lo ? R.dark : R.lo, k));
  return M(tone(e < 0.42 ? R.hi : R.mid, k * (0.9 + n * 0.22) * (abs(x) < 0.14 ? 1.12 : 1)));
};
const copper = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.2, 12); return n > 0.88 ? tone(noise(x, y, z, 1, 4) > 0.5 ? VERD.mid : VERD.lo, k) : met(tone(n > 0.6 ? COP.hi : n < 0.14 ? COP.dark : COP.mid, k)); };
const gilt = (t, q, x, y, z, side) => met(side > 0.6 ? GILT.edge : side > -0.6 ? GILT.hi : GILT.mid);
const leather = (u, z, k = 1) => { const n = noise(u, z, 0, 4.4, 8); return tone(n > 0.8 ? LEAF.hi : n < 0.16 ? LEAF.lo : LEAF.mid, step(k)); };
const silk = (u, k = 1) => { const s = sin(u); return tone(s > 0.75 ? PLUM.edge : s > 0.1 ? PLUM.hi : s > -0.6 ? PLUM.mid : PLUM.lo, step(k)); };
const linen = (u, z, k = 1) => { const s = sin(u); return tone(s > 0.55 ? SAND.hi : s > -0.55 ? SAND.mid : SAND.lo, step(k * (noise(u * 3, z, 0, 1.4, 6) > 0.8 ? 0.92 : 1))); };
const wood = (u, z, k = 1) => { const g = sin(u * 2.3 + sin(z * 0.1) * 1.6); return tone(g > 0.62 ? WOOD.hi : g < -0.6 ? WOOD.lo : WOOD.mid, k); };
/** The broad plates of a belly, one below another: `v` along it. */
const plates = (v, x = 0, every = 3.2, k = 1) => { const t = wrapT(v + x * x * 0.02, every) / every; return tone(t < 0.16 ? BELLY.lo : t < 0.36 ? BELLY.edge : t < 0.7 ? BELLY.hi : BELLY.mid, k); };

/** Three ways out of `at`: forward, up and to the side, `s` units to one. */
function frame(at, fwd, up, s) {
  const n = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
  const e = n(fwd), d = e.reduce((q, v, i) => q + v * up[i], 0), u = n(up.map((v, i) => v - e[i] * d));
  const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
  return (a, b, c = 0) => at.map((v, i) => v + (e[i] * a + u[i] * b + w[i] * c) * s);
}
const GOLDEN = [GILT.lo, GILT.mid, GILT.hi, GILT.edge], COPPERY = [COP.lo, COP.mid, COP.hi, COP.edge], GREENS = [SKIN.lo, SKIN.mid, SKIN.hi, SKIN.edge];
/**
 * A snake's head, its nose along `fwd`: flat, broad at the jaw. `cols` [lo, mid, hi, edge]; `gape` opens the mouth and
 * shows the fangs, `hood` spreads one behind it that many units to a side, `tongue` puts that out.
 */
function serpent(f, at, fwd, up, s, { cols = GOLDEN, M = met, eye = venom(0.6), gape = 0, hood = 0, tongue = false, pale = BELLY.hi } = {}) {
  const P = frame(at, fwd, up, s), T = (pts, r, paint, o) => f.tube(pts.map((p) => P(...p)), typeof r === 'function' ? (t) => r(t) * s : r.map((v) => v * s), paint, o);
  const skin = (t, q, x, y, z, side) => M(side > 0 ? cols[2] : cols[1]);
  if (hood) for (let i = 0; i < 9; i++) {
    const t = i / 8, w = hood * sin(PI * min(1, 0.2 + t * 0.78)) ** 0.7, a = -1.6 - t * hood * 1.5;
    for (const c of [-1, 1]) T([[a, -0.5, 0], [a + 0.5, -0.9, c * w * 0.6], [a + 1.4, 0.2, c * w]], [1.5, 0.85], (v) => M(v > 0.86 ? cols[3] : i & 1 ? cols[1] : cols[2]));
  }
  for (const c of [-1, 1]) {
    T([[-3.6, 0, c * 0.5], [-1.4, 0.3, c * 1.5], [1.8, 0.4, c * 1.1], [5, 0, c * 0.4]], prof([0, 1.4], [0.3, 1.9], [0.7, 1.6], [1, 0.9]), skin);
    f.orb(...P(1.5, 1.2, c * 2), 0.8 * s, 0.8 * s, 0.8 * s, eye);
    T([[-1, 1.7, c * 1.7], [1.4, 2.2, c * 1.8], [3.4, 1.4, c * 1.2]], [0.7, 0.4], M(cols[3]));
    if (gape) T([[3.8, -0.4, c * 0.9], [4, -1.6, c * 0.9], [3.4, -3, c * 0.9]], [0.55, 0.2], 0xf0e6c8);
  }
  T([[-3, -1, 0], [0, -1.2 - gape * 0.4, 0], [4, -0.9 - gape * 1.6, 0]], prof([0, 1.6], [0.6, 1.4], [1, 0.7]), (t, q, x, y, z, side) => (side > 0.4 && gape ? 0x5c1a24 : pale === null ? M(cols[1]) : pale));
  if (tongue) { T([[4.6, -0.6, 0], [7, -0.9, 0]], [0.4, 0.35], 0x8c1c30); for (const c of [-1, 1]) T([[7, -0.9, 0], [8.8, -0.6, c * 0.9]], [0.35, 0.2], 0x8c1c30); }
}

/* ------------------------------ the Scales of the Viper Queen ------------------------------ */

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-25, 25], [-24, 24], [-13, 43]);
    // The hood behind the head: scale outside, belly within, the edges drawn a little forward.
    const W = prof([-13, 8.4], [-4, 15], [8, 21.4], [20, 23], [30, 18.4], [37, 9.6], [41.4, 0.6]), at = (x, z) => 18.4 - (x / 23) ** 2 * 7.4 - ease(24, 42, z) * 5;
    f.fill(-24, 2, -13, 24, 22, 42, (x, y, z) => {
      const w = W(z), ax = abs(x), d = y - at(x, z), e = (w - ax) * 0.8, thick = min(1.7, 0.7 + e * 0.4);
      if (ax > w || abs(d) > thick) return null;
      if (e < 1.5) return met(e < 0.7 ? GILT.edge : GILT.hi);
      if (d < 0) return e < 2.6 ? SKIN.lo : plates(z, x * 0.8, 3.4, 0.94 - ax * 0.008);
      // The eyes painted on the back of it, for whoever comes up behind.
      const u = ax - 9.6, v = z - 20 - u * 0.34, r = hypot(u / 6.6, v / 4.6) + abs(u) * 0.012, slit = hypot(u / 1.1, v / 3.6);
      if (r < 1) return r > 0.82 ? met(GILT.edge) : r > 0.68 ? 0x0c0608 : slit < 1 ? 0x0c0608 : v > 1.2 ? PLUM.edge : BELLY.edge;
      if (r < 1.16) return SKIN.lo;
      // The mark between them, that a cobra has.
      if (abs(hypot(x, (z - 6.4) * 0.8) - 3.6) < 0.7 || (ax < 0.8 && z > 10 && z < 27)) return met(GILT.hi);
      return scaled(SKIN, x, z, thick - d, { w: 3.6, h: 3.2, M: (c) => c, green: 0 });
    });
    // The cap: copper scales, coming to a peak over the brow and down in front of the ears.
    const rim = (p) => (p.front ? 16.4 - (1 - min(1, abs(p.x) / 9.4) ** 2) * 1.6 - ease(8.6, 12.4, abs(p.x)) * 15 : 1.4 - ease(0, 13, p.y) * 9);
    dome(f, -8, 16, 29.4, 13.2, 14.2, 14.4, (p) => {
      const v = p.z - rim(p);
      if (v < 0) return null;
      if (v < 1.7) return met(v < 0.7 ? GILT.mid : GILT.edge);
      return scaled(COP, p.u * (1 - p.h * 0.42), p.z + p.h * 5, p.d, { w: 4.2, h: 3.8 });
    }, { inner: 2.2, core: null });
    // A gold snake over the brow, both ways round, and up at the middle.
    const brow = (x) => [x, -15.4 * max(0.05, 1 - (abs(x) / 14.4) ** 2.2) ** (1 / 2.2) - 0.4, 16.6 + sin(abs(x) * 0.72) * 1.1];
    for (const k of [-1, 1]) f.tube([brow(0), brow(k * 4), brow(k * 8), brow(k * 11.6), [k * 14.4, -4, 15], [k * 15, 3, 13.4], [k * 14, 8, 15]], [1.5, 0.6], (t, q, x, y, z, side) => met(wrapT(t * 18, 1) < 0.24 ? GILT.lo : side > 0 ? GILT.edge : GILT.hi));
    f.tube([[0, -15.6, 16], [0, -18, 19.4], [0, -16.6, 23], [0, -18.6, 26]], [1.8, 1.4], (t, q, x, y, z, side) => (y < -17 && abs(x) < 0.9 ? met(GILT.edge) : wrapT(t * 7, 1) < 0.2 ? met(GILT.lo) : met(GILT.hi)));
    f.fill(-6, -21, 16, 6, -15, 27.4, (x, y, z) => { const w = prof([16, 1.4], [20, 4.6], [23.4, 5], [27.4, 1.8])(z), q = abs(x) / w; return q > 1 || abs(y + 18 + q * q * 0.9) > 1 ? null : q > 0.78 ? met(GILT.edge) : y < -17.6 && hypot(x / 1.1, (z - 22) / 1.9) < 1 ? venom(0.5) : wrapT(z, 1.8) < 0.5 ? met(GILT.lo) : met(GILT.mid); });
    serpent(f, [0, -19.4, 28.4], [0, -1, -0.16], [0, 0, 1], 0.74, { pale: null });
    // Cheek straps, and a drop at the end of either.
    for (const k of [-1, 1]) { f.orb(k * 12.6, -7.4, 0.2, 1.7, 1.7, 1.7, met(GILT.edge)); f.tube([[k * 12.6, -7.6, -1], [k * 12.4, -8, -4.4]], [0.7, 1.4], (t) => (t > 0.5 ? met(COP.edge) : met(GILT.hi))); }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-28, 24], [-13, 50]);
    const A = prof([-9, 18], [0, 15.8], [9, 15.2], [25, 17.8], [34, 17.4], [38, 13.6]), Y = prof([-9, 16], [0, 14.4], [9, 14], [25, 17.2], [32, 16.2], [38, 12]), B = prof([-9, 16], [0, 14.6], [9, 13.6], [26, 14.8], [38, 11.6]);
    // Leather under all of it, showing at the sides where it laces.
    trunk(f, -9, 38, A, Y, B, (p) => {
      const ax = abs(p.u), side = p.front && ax > 17 && ax < 21.4;
      if (side) return abs(wrapT(p.z, 4) - 2) < 0.6 && ax > 17.6 && ax < 20.8 ? met(GILT.hi) : leather(p.u, p.z);
      if (p.front && ax < 7.4) return leather(p.u, p.z, 0.8);
      const v = p.z + 8.8 - (p.z < -3 ? abs(sin(p.u * 0.42)) * 1.8 : 0);
      return v < 0 ? null : v < 1.1 ? met(GILT.hi) : scaled(COP, p.u, p.z, p.d, { w: 4.9, h: 4.5, k: 0.92 + ease(6, 34, p.z) * 0.14 });
    }, { core: LEAF.lo });
    // The belly: pale plates down the front, each lapped over the next, narrow at the belt and broad at the breast.
    trunk(f, 5, 37, (z) => A(z) + 0.9, (z) => Y(z) + 1.7, (z) => B(z), (p) => {
      const w = lerp(5.4, 10.4, ease(6, 30, p.z)) - ease(31, 37, p.z) * 3.4, ax = abs(p.x);
      if (!p.front || ax > w) return null;
      if (ax > w - 1.5) return met(ax > w - 0.7 ? GILT.mid : GILT.edge);
      const t = wrapT(p.z + ax * ax * 0.03, 3.9) / 3.9;
      return t > 0.72 && p.d < 0.9 ? null : plates(p.z + ax * ax * 0.03, 0, 3.9, 0.96);
    }, { inner: 2.6 });
    // The collar: gilded, standing up and out, open at the throat.
    f.lathe(33, 47.6, prof([33, 14.6], [38, 13], [43, 14.6], [47.6, 18]), (z, a, q, x, y) => {
      if (q < 0.86) return null;
      const off = abs(wrapT(a + PI / 2 + PI, TAU) - PI), lip = 47.4 - (1 - ease(0.5, 1.7, off)) * 9;
      if (off < 0.34 + max(0, z - 36) * 0.03 || z > lip) return null;
      if (z > lip - 1.2) return met(GILT.edge);
      if (q < 0.93) return silk(a * 9, 1.05);
      return wrapT(a * 5, 1) < 0.14 ? met(GILT.lo) : abs(z - 42) < 1.5 && abs(wrapT(a * 2.5, 1) - 0.5) < 0.12 ? venom(0.3) : met(z < 36.4 ? GILT.mid : GILT.hi);
    }, { cy: -0.4 });
    // The sash, wound twice and knotted at the hip, its ends hanging.
    trunk(f, -2, 9, (z) => A(z) + 1.8, (z) => Y(z) + 1.9, (z) => B(z) + 1.8, (p) => {
      const v = p.z - 3.4 + p.x * 0.1;
      return abs(v) > 4 - (p.front ? 0 : 0.8) ? null : abs(abs(v) - 3.6) < 0.4 ? met(GILT.hi) : silk(v * 1.7 + p.u * 0.09 + sin(p.u * 0.2) * 0.9);
    }, { inner: 3 });
    f.orb(-10.4, -14.6, 3.4, 3.4, 2.8, 3.2, (dx, dy, dz) => silk(dx * 4 + dz * 3, 1.1));
    for (const [x, l, s] of [[-11.6, 13, 0], [-8.4, 10, 2]]) f.tube([[x + 1, -16, 2], [x, -17.8, -3], [x - 0.6, -17.6, 3 - l]], [1.8, 2.7], (t, q, X, y, z) => (t > 0.94 ? met(GILT.hi) : silk(X * 1.6 + s + sin(z * 0.4) * 0.5)), { flat: 0.6 });
    // The gold snake that does for a brooch.
    f.tube([[-9.4, -16.6, 34], [-5, -18.8, 31.6], [0, -19.6, 33], [5, -18.8, 31.6], [9.4, -16.6, 34]], 1.2, (t, q, x, y, z, side) => met(wrapT(t * 14, 1) < 0.22 ? GILT.lo : side > 0 ? GILT.edge : GILT.hi));
    f.orb(0, -20, 31.4, 2.2, 1.6, 2.8, (dx, dy, dz) => venom(dz > 0.3 && dx < 0 ? 0.9 : dz < -0.4 ? 0.3 : 0.55));
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 14, [10, 24], [4, 40]);
    // Down the spine, diamonds of gold, as she had them.
    for (let i = 0; i < 4; i++) f.fill(-7, 12, 5 + i * 8, 7, 20, 14.6 + i * 8, (x, y, z) => { const q = abs(x) / 5.6 + abs(z - 9.6 - i * 8) / 4.8; return q > 1 || y > 17.4 - q * 1.6 ? null : q > 0.74 ? met(GILT.edge) : q > 0.6 ? met(GILT.lo) : q < 0.24 ? met(GILT.edge) : SKIN.hi; });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-17, 26], [-21, 22], [-21, 24]);
    f.lathe(-18, 9, prof([-18, 10.6], [-6, 12], [9, 11.8]), (z, a, q, x) => (x < -9 ? null : z < -16.8 ? met(GILT.hi) : leather(a * 12, z)), { cx: 0.6, cy: 1 });
    // Three scales, each as broad as a hand, the lowest first.
    for (const [cz, r, c] of [[-10.6, 12.6, COP], [-3, 13.8, COP], [5.4, 14.4, SKIN]]) f.orb(1.4, 1, cz, r, r, 11.4, (dx, dy, dz, x, y, z) => {
      const a = atan2(dy, dx), foot = -0.62 + (a / 1.5) ** 2 * 0.5 + (c === SKIN ? -0.12 : 0), v = dz - foot;
      if (dx < -0.35 && c !== SKIN || dx < -0.7 || v < 0) return null;
      if (v < 0.1) return met(GILT.edge);
      if (v < 0.17) return met(c.lo);
      // A keel down the middle and the growth of it either side.
      if (abs(a) < 0.055) return met(c.edge);
      const g = wrapT(v * 9 + abs(a) * 1.6, 1);
      return met(tone(g < 0.18 ? c.lo : noise(y, z, x, 2.4, 9) > 0.93 ? VERD.mid : v < 0.5 ? c.hi : c.mid, 1 - abs(a) * 0.08));
    }, 2.2);
    f.orb(14.8, 1, 9.4, 2.2, 2.6, 2.6, (dx) => (dx > 0.3 ? venom(0.55) : met(GILT.hi)));
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-15, 17], [-19, 7]);
    // Long bracers, laced inside, scaled along the outside.
    f.lathe(-16, 4, prof([-16, 9.2], [-10, 8.8], [-2, 9.6], [4, 10.6]), (z, a, q, x, y) => {
      if (z < -15 || z > 2.8) return met(z > 3.4 || z < -15.5 ? GILT.mid : GILT.edge);
      const d = (1 - q) * 9.4;
      if (abs(a) < 1.1) return scaled(COP, a * 9.4, z, d, { w: 3.5, h: 3.2 });
      if (abs(a) < 1.22) return met(GILT.mid);
      return abs(abs(a) - PI) < 0.3 && abs(wrapT(z + (abs(a) - PI) * (a > 0 ? 6 : -6), 3.4) - 1.7) < 0.5 ? BELLY.mid : leather(a * 9, z);
    }, { cy: 1 });
    // The snake, wrist to elbow, twice round.
    const coil = Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = 2.4 - t * TAU * 1.9; return [cos(a) * (10.4 + t), 1 + sin(a) * (10.4 + t), -14 + t * 14.4]; });
    f.tube(coil, prof([0, 0.5], [0.14, 1.3], [1, 1.7]), (t, q, x, y, z, side) => met(wrapT(t * 40, 1) < 0.24 ? GILT.lo : side > 0 ? GILT.edge : GILT.hi));
    const end = coil[39], back = coil[36];
    serpent(f, end.map((v, i) => v + (v - back[i]) * 0.5), end.map((v, i) => v - back[i]), [end[0], end[1], 2], 0.7, { pale: null });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    fingers(f, (t, i, e) => (t < 0.06 ? met(GILT.hi) : t > 0.94 ? met(GILT.edge) : t > 0.55 ? leather(t * 20, i * 3, 1.05) : wrapT(t * 13, 1) < 0.2 ? LEAF.lo : e < 0.3 ? LEAF.hi : LEAF.mid), 2.35);
    f.lathe(-8, 0.6, prof([-8, 7.4], [-4, 8.5], [0.6, 8.6]), (z, a, q, x) => (z > -0.6 ? met(GILT.hi) : x < 1 ? leather(a * 8, z) : scaled(COP, a * 8.4, z, (1 - q) * 8.4, { w: 3.1, h: 2.8 })), { cy: 1 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-15, 19], [-18, 17], [-31, 4]);
    // Loose breeches, in folds.
    f.lathe(-30, -8, prof([-30, 12.4], [-20, 12.2], [-8, 11]), (z, a, q) => { const u = a * 7 + sin(z * 0.16 + a) * 1.1; return q > 0.9 && sin(u) < -0.72 ? null : linen(u, z, 0.96 + (z + 30) * 0.004); }, { cx: 1, cy: 0.6 });
    // Strips of scale hung from the belt, each to a point.
    f.lathe(-23, 1, prof([-23, 14.6], [-8, 13], [1, 11.8]), (z, a, q) => {
      if (q < 0.87) return null;
      const n = 7, u = (wrapT(a * n / TAU + 0.5, 1) - 0.5) * (TAU / n) * 13, wide = 5.1, long = -21.6 + abs(u) * 0.9 + hash3(floor(a * n / TAU + 0.5), 0, 0, 5) * 2.4;
      if (abs(u) > wide || z < long) return null;
      if (abs(u) > wide - 0.9 || z < long + 1.4) return met(GILT.mid);
      return scaled(COP, u, z, (1 - q) * 13.4, { w: 3.6, h: 3.4 });
    }, { cx: 1, cy: 0.6 });
    f.lathe(-1.6, 3.4, 12.6, (z, a, q) => (q < 0.84 ? null : z > 2.5 || z < -0.8 ? met(GILT.edge) : abs(wrapT(a * 4, 1) - 0.5) < 0.17 ? met(GILT.edge) : met(GILT.mid)), { cx: 1, cy: 0.6 });
    // The sash, let go at the hip.
    f.tube([[13.4, -3, 1], [15.4, -4.4, -9], [14.6, -3.4, -19], [15.6, -4.6, -27.6]], [2.4, 3.6], (t, q, x, y, z) => (t > 0.95 ? met(GILT.hi) : silk(y * 1.7 + sin(z * 0.24) * 0.9, 1.05)), { flat: 1 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-18, 15], [-24, 10]);
    // The breeches bag over the top of the boot and are tied there.
    f.lathe(-11, 9, prof([-11, 9.4], [-8, 12.2], [0, 12.8], [9, 12.2]), (z, a, q) => { const u = a * 7 + sin(z * 0.2) * 0.8; return q > 0.9 && sin(u) < -0.72 ? null : linen(u, z); }, { cx: 1, cy: 0.5 });
    f.lathe(-23, -10, prof([-23, 9.4], [-16, 10.4], [-10, 10.4]), (z, a, q) => { const off = abs(wrapT(a + PI / 2 + PI, TAU) - PI); return off < 1.2 ? scaled(COP, off * (a > -PI / 2 ? 10 : -10) + 1.8, z, (1 - q) * 10, { w: 3.6, h: 3.3 }) : off < 1.34 ? met(GILT.mid) : leather(a * 10, z); }, { cx: 1, cy: 0.5 });
    for (const [z, r] of [[-11, 11], [-22, 10.2]]) f.lathe(z - 1, z + 1, r, (q, a, k) => (k < 0.84 ? null : met(abs(q - z) > 0.6 ? GILT.mid : GILT.edge)), { cx: 1, cy: 0.5 });
    // One scale for the knee, green, edged in gold.
    f.fill(-8, -18, -9, 10, -8, 9, (x, y, z) => {
      const v = (z - 0.6) / 7.6, u = (x - 1) / (v < 0 ? 5.8 * (1 + v * 0.62) : 5.8), r = v < 0 ? max(abs(u), -v) : hypot(u, v), top = -13.4 - (1 - min(1, r) ** 2) * 2;
      return r > 1 || y < top ? null : r > 0.86 ? met(GILT.edge) : r > 0.76 ? met(SKIN.lo) : abs(u) < 0.07 ? met(SKIN.edge) : met(wrapT(r * 3.4, 1) < 0.2 ? SKIN.lo : r < 0.36 ? SKIN.edge : SKIN.hi);
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-29, 15], [-10, 8]);
    f.fill(-9, -23, -8.2, 11, 10, 3, (x, y, z) => {
      const u = x - 1, w = y > -9 ? 8.4 : 8.4 * sqrt(max(0, 1 - ((-9 - y) / 13) ** 1.9)), h = y < -5 ? 1.6 + (y + 5) * 0.36 : 2.4;
      if (abs(u) > w || z > h || (y > 4.6 && ((y - 4.6) / 5) ** 2 + (u / 8.6) ** 2 > 1)) return null;
      if (z < -6.6) return z < -7.4 ? WOOD.lo : WOOD.hi;
      if (z < -5.8) return met(GILT.mid);
      return y > -14 && y < 1 && h - z < 1.8 && abs(u) < 5 ? scaled(COP, u, -y, h - z, { w: 3.2, h: 3 }) : leather(y, z + x * 0.4, 1.12);
    });
    // The toe, turned up and over.
    f.tube([[1, -18, -4.6], [1, -23, -4], [1, -26, -0.4], [1, -24.6, 3], [1, -22.4, 2]], [3.4, 1], (t, q, x, y, z, side) => (t > 0.86 ? met(GILT.edge) : wrapT(t * 8, 1) < 0.12 ? LEAF.lo : side > 0 ? LEAF.hi : LEAF.mid));
    f.orb(1, -21.8, 1.8, 1.4, 1.4, 1.4, met(GILT.edge));
    f.lathe(-1, 5.4, prof([-1, 9.6], [5.4, 10.4]), (z, a, q) => (q < 0.7 ? null : z > 4 ? met(GILT.hi) : silk(a * 9, 0.95)), { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
};

/* ------------------------------ what they fought with ------------------------------ */

const STONE = { lo: 0x595447, mid: 0x706a5b, hi: 0x837c6b, edge: 0x968d79 };
const GLASS = { lo: 0x0e3a1c, mid: 0x1f7a34, hi: 0x6ad060 };
const RED = { lo: 0x2c080a, mid: 0x5c1214, hi: 0x86221e };
/** Copper hide, turned about a body: `a` round it (in units) and `v` along it, belly plates where `under`. */
const body = (a, v, k = 1, R = COP) => scaled(R, a, v, 1, { w: 2.5, h: 2.4, k });
/** Stone out of the rim of a well: grains in it, darker where the damp stood. */
const stone = (x, y, z, k = 1) => { const n = noise(x, y, z, 0.8, 21), v = sin(z * 0.5 + sin(x * 0.17) * 2.4 + y * 0.1); return tone(n > 0.93 ? STONE.edge : n < 0.06 ? STONE.lo : blend(STONE.mid, STONE.hi, 0.4 + v * 0.4), step(k)); };
/** Green bronze, brown where hands and water have been at it. */
const bronze = (x, y, z, k = 1) => { const n = 0.5 + 0.26 * sin(x * 0.55 + sin(z * 0.13) * 2.2) + 0.24 * sin(z * 0.31 + sin(x * 0.4) * 1.7) + (noise(x, y, z, 0.9, 28) - 0.5) * 0.34; return n > 0.74 ? tone(blend(VERD.mid, VERD.hi, 0.5), k) : n > 0.3 ? tone(VERD.mid, k) : n > 0.16 ? met(tone(0x40412a, k)) : met(tone(0x64502a, k)); };

const weapons = {
  // Venom Crescents: gilded copper, a green edge, and a cobra standing up between the hand and everybody else.
  nazrethdual() {
    const f = forge({ K: 2.9, x: [-17, 20], y: 11, z: [-21, 74] });
    f.blade({ path: [[-0.4, 8], [5.6, 20], [8.4, 34], [5.4, 49], [-3.4, 62], [-13.6, 70]], l: line([0, 2.6], [0.1, 3.4], [0.45, 4.8], [0.8, 3], [1, 0]), r: line([0, 2.6], [0.1, 3.2], [0.45, 5], [0.8, 3.4], [1, 0]), h: prof([0, 2], [0.7, 1.5], [1, 0.5]), bevel: 2.8, hollow: (p) => (p.t > 0.08 && p.t < 0.88 && abs(p.s + 1.9) < 0.8 ? 0.8 : 0) }, (p) => {
      if (p.side > 0 && p.d < 2.4 && p.t > 0.06) return p.d < 0.5 ? met(0xd8e8b8) : met(p.d < 1.4 ? 0x7da05a : 0x3f6a3c);
      // The groove, and what runs in it.
      if (p.t > 0.08 && p.t < 0.88 && abs(p.s + 1.9) < 0.8) return noise(p.a, 1, 0, 2.6, 31) > 0.52 ? venom(noise(p.a, 2, 0, 1.3, 32)) : met(COP.lo);
      if (p.d < 0.6) return met(GILT.edge);
      if (abs(p.s + 1.9) < 1.3 && p.t < 0.9) return met(GILT.lo);
      const v = wrapT(p.a + abs(p.s) * 0.8, 7);
      return met(v < 0.7 ? GILT.lo : p.t < 0.42 && v > 3 && v < 4 && abs(p.s) < 0.9 ? GILT.edge : noise(p.s, 0, p.a, 4, 6) > 0.7 ? COP.edge : v < 3.6 ? GILT.hi : COP.hi);
    });
    f.lathe(-13.6, 7, (z) => 2 + sin(((z + 13.6) / 20.6) * PI) * 0.35, wraps.scale(LEAF.hi, LEAF.lo, LEAF.mid, 2.2));
    for (const z of [-13.4, 7]) ring(f, z, 2.2, GILT.hi, { w: 1.2 });
    f.orb(-0.2, 0, 9, 4.2, 2.8, 2.6, (dx, dy, dz) => met(dz > 0.3 ? GILT.edge : abs(dz) < 0.2 ? GILT.lo : GILT.hi));
    // The snake: out of the pommel, up in front of the knuckles, and its hood spread there.
    f.tube([[0, 0, -14.6], [3.6, 0, -17.4], [8.4, 0, -15], [10.8, 0, -8], [11.4, 0, 0], [10.6, 0, 7], [11, 0, 11]], prof([0, 1.8], [0.5, 2.1], [1, 1.7]), (t, q, x, y, z, side) => (abs(y) < 1 && side < 0 ? BELLY.hi : met(wrapT(t * 22, 1) < 0.22 ? COP.lo : side > 0 ? COP.edge : COP.hi)));
    f.fill(4, -9.6, -12, 14.6, 9.6, 10.4, (x, y, z) => {
      const w = prof([-12, 1.6], [-6, 6.4], [1, 9], [6, 6.8], [10.4, 1.8])(z), q = abs(y) / w, at = lerp(10.4, 11.6, ease(-12, 0, z)) - q * q * 3.4;
      if (q > 1 || abs(x - at) > 1.15) return null;
      return q > 0.84 ? met(GILT.edge) : x < at ? plates(z, y, 2.6) : hypot((abs(y) - w * 0.44) / 1.9, (z - 1) / 1.9) < 1 ? (hypot((abs(y) - w * 0.44) / 1.9, (z - 1) / 1.9) < 0.45 ? venom(0.4) : met(GILT.lo)) : body(y, z);
    });
    serpent(f, [11.4, 0, 12.6], [1, 0, 0.16], [-0.1, 0, 1], 1.02, { cols: COPPERY, gape: 1, pale: BELLY.hi });
    f.orb(0, 0, -14.8, 2.7, 2.7, 2.2, (dx, dy, dz) => met(dz < -0.3 ? GILT.edge : GILT.hi));
    return f.done({ whole: true });
  },

  // Queen's Whisper: a dark staff and a copper snake the whole way up it, with something to say at the top.
  nazrethstaff() {
    const f = forge({ K: 1.9, x: 18, y: 13, z: [-58, 134] });
    f.lathe(-54, 92, prof([-54, 1.7], [-20, 2.2], [60, 2.3], [92, 1.6]), (z, a) => wood(a * 3, z, 1.15));
    f.lathe(-57.6, -50, prof([-57.6, 0.4], [-55, 2.4], [-50, 2.5]), (z) => met(z > -51.4 ? GILT.edge : z < -56 ? GILT.edge : GILT.hi));
    const N = 150, coil = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, z = -47 + t * 135, a = t * TAU * 8.2 + 0.4, r = 3 + ease(0.05, 0.3, t) * 0.5 + ease(0.62, 1, t) * 0.7; return [cos(a) * r, sin(a) * r, z]; });
    f.tube(coil, prof([0, 0.4], [0.12, 1.4], [0.5, 1.7], [1, 2.4]), (t, q, x, y, z) => { const out = hypot(x, y), v = t * 250; return out < 3.2 ? plates(v, 0, 2.4, 0.8) : scaled(COP, atan2(y, x) * 5 - z * 0.5, v, 1, { w: 2.4, h: 2.2, green: 0.07 }); }, { curve: false });
    // It leaves the wood and stands up.
    const [ex, ey, ez] = coil[N];
    f.tube([[ex, ey, ez], [ex * 0.5, ey * 0.7 - 1.6, 92], [0, -2, 96], [0, -1, 100]], [2.4, 2.9], (t, q, x, y, z, side) => (y < -2.4 ? plates(z, x, 2.4) : body(x, z)));
    const W = prof([95, 2.6], [101, 9], [109, 13.6], [116, 12.4], [122, 7], [127, 2.4]), hole = (x, z) => hypot(x / 6.2, (z - 108.4) / (z > 108.4 ? 9.6 : 7.2)) - ease(108, 119, z) * -0.36;
    f.fill(-14, -9, 95, 14, 5, 127, (x, y, z) => {
      const w = W(z), q = abs(x) / w, at = -q * q * 4.4 + 0.4;
      if (q > 1 || abs(y - at) > 1.5 - q * 0.4) return null;
      const h = hole(x, z);
      if (h < 1) return 0;
      if (h < 1.14) return met(GILT.edge);
      if (q > 0.88) return met(q > 0.94 ? GILT.edge : GILT.lo);
      return y < at ? plates(z + x * x * 0.03, 0, 2.7) : body(x, z);
    });
    // The drop, hung from its own chin.
    f.lathe(100.6, 119, prof([100.6, 0.6], [103, 3.4], [106.4, 4.5], [110, 3.6], [115, 1.3], [119, 0.8]), (z, a, q, x, y) => (z > 116 ? met(GILT.hi) : q < 0.45 ? lit(0xc8f46a) : x < -1.2 && z > 106 && z < 109.4 && y ? lit(0xf4ffd8) : lit(blend(GLASS.mid, GLASS.hi, (z - 101) / 14 + (q < 0.75 ? 0.3 : 0)))));
    f.tube([[0, 0.4, 120], [0, 1.4, 125], [0, -0.6, 128.6], [0, -3, 129]], [2.4, 2.2], (t, q, x, y, z, side) => (side > 0 ? met(COP.hi) : met(COP.mid)));
    serpent(f, [0, -4.6, 128.4], [0, -1, -0.2], [0, 0, 1], 1.36, { cols: COPPERY, gape: 1, tongue: true });
    for (const z of [90.4, -8, 14]) ring(f, z, z > 50 ? 3 : 2.4, GILT.hi, { w: 1.2 });
    return f.done({ whole: true });
  },

  // Hoodspread: two snakes, tail to tail in the hand, hoods up, and the string between their teeth.
  nazrethbow() {
    const f = forge({ K: 2.1, x: [-22, 16], y: 12, z: [-72, 72] });
    const LIMB = [[1.4, 3], [5.6, 12], [7.4, 24], [4.4, 37], [-3, 47], [-8.4, 55], [-7.4, 62.6]];
    for (const k of [-1, 1]) {
      f.tube(LIMB.map(([x, z]) => [x, 0, z * k]), prof([0, 2.9], [0.3, 3], [0.7, 2.1], [1, 2]), (t, q, x, y, z, side) => {
        const v = t * 74;
        // Horn along the belly of it, copper scales over the back.
        if (abs(y) < 1.5 && side * 1 < 0.3 && (noise(x, 0, z, 90, 1), q > 0.6) && x < lerp(0, 8, ease(70, 10, abs(z))) - 0.4) return plates(v, y, 2.8);
        return q < 0.66 ? COP.lo : scaled(COP, y * 1.4 + (side > 0 ? 9 : 0), v, 1, { w: 2.6, h: 2.5, green: 0.08 });
      }, { flat: 1.06 });
      for (const [t, r] of [[0.5, 2.9], [0.86, 2.4]]) { const j = t * 6, i = floor(j), a = LIMB[i], b = LIMB[i + 1], c = [lerp(a[0], b[0], j - i), 0, lerp(a[1], b[1], j - i) * k], d = [b[0] - a[0], 0, (b[1] - a[1]) * k], l = hypot(...d); f.tube([c.map((v, n) => v - (d[n] / l) * 0.9), c.map((v, n) => v + (d[n] / l) * 0.9)], r, met(GILT.edge), { curve: false }); }
      // The hood: belly to the archer, drawn back at the edges.
      f.fill(-4, -11.4, k > 0 ? 7 : -29, 13, 11.4, k > 0 ? 29 : -7, (x, y, z) => {
        const h = z * k, w = prof([7, 3], [12, 8.6], [17, 10.8], [23, 8], [29, 2.2])(h), q = abs(y) / w, at = prof([7, 3.6], [15, 6.8], [22, 7.8], [29, 7])(h) - q * q * 5;
        if (q > 1 || abs(x - at) > 1.3 - q * 0.4) return null;
        if (q > 0.87) return met(GILT.edge);
        const eye = hypot((abs(y) - 5.2) / 2.3, (h - 17) / 2.6);
        return x < at ? plates(h, y, 2.6) : eye < 0.45 ? met(0x140a08) : eye < 1 ? met(GILT.hi) : body(y, h);
      });
      serpent(f, [-8.4, 0, 63.6 * k], [-1, 0, -0.08 * k], [0, 0, k], 1.16, { cols: COPPERY, gape: 0.6, pale: BELLY.mid });
    }
    f.lathe(-7.6, 7.6, prof([-7.6, 2.9], [0, 3.3], [7.6, 2.9]), wraps.cross(PLUM.hi, PLUM.lo, met(GILT.hi), 4.4), { cx: 1.7 });
    for (const z of [-7.4, 7.4]) ring(f, z, 3.2, GILT.edge, { w: 1.3, cx: 1.9 });
    const n = [0, 61 * 0.015, -14.6 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xc8b878, glow: false } });
  },

  // Wellbreaker: some of the well, on a stick.
  harratmaul() {
    const f = forge({ K: 1.8, x: 25, y: 15, z: [-24, 122] }), Zc = 98;
    // Palm wood: the stubs of old fronds all the way down it.
    f.lathe(-14, 112, (z) => 2.9 + (wrapT(z, 5.2) / 5.2) * 0.9, (z, a) => { const v = wrapT(z, 5.2), n = floor(z / 5.2); return v < 0.8 ? WOOD.lo : tone(sin(a * 7 + n * 2) > 0.6 ? 0x3a2b1c : 0x55402b, 0.8 + v * 0.07 + hash3(floor(a * 3), n, 0, 2) * 0.16); }, { flat: 0.94 });
    // The block, a little bent, as it went round the well; four grooves over the lip where the rope ran.
    const bend = (x) => (x / 20) ** 2 * 4.4 - 1.6;
    f.fill(-21, -13, Zc - 13, 21, 14, Zc + 13, (x, y, z) => {
      const Y = y - bend(x), chip = noise(x, Y, z, 4.6, 5) > 0.86 ? 0.9 : 0;
      const run = Math.min(...[-14.6, -5.4, 3.4, 13].map((g, i) => hypot(x - g - (z - Zc) * 0.08 * (i - 1.5), 0) / (2.1 + (i & 1) * 0.5)));
      const worn = run < 1 ? 3.4 * sqrt(1 - run * run) * ease(Zc - 4, Zc + 10, z) : 0;
      const ex = 19.4 - abs(x), ey = 9.2 - abs(Y) - (Y < 0 ? worn : 0), ez = (z > Zc ? Zc + 11 - z - worn * 1.2 : z - Zc + 10.4);
      const round = min(ex, ey, ez), two = min(ex + ey, ey + ez, ex + ez) - 1.6;
      if (round < chip || two < chip) return null;
      if (worn > 0.7) return tone(wrapT(z + Y, 2.2) < 0.4 ? STONE.mid : STONE.edge, 0.96);
      if (Y > 6 && z < Zc - 4 && noise(x, Y, z, 2.6, 8) > 0.6) return noise(x, Y, z, 1, 9) > 0.5 ? 0x3a5026 : 0x2a3c1c;
      return stone(x, Y, z, min(round, two) < 1 ? 1.12 : z < Zc - 5 ? 0.86 : 1);
    });
    // Two hoops of copper to keep it a block.
    for (const c of [-10, 8.4]) f.fill(c - 2.2, -14, Zc - 13, c + 2.2, 15, Zc + 13, (x, y, z) => {
      const Y = abs(y - bend(x)), h = abs(z - Zc - 0.3), out = max(Y - 9.2, h - 10.7), corner = Y + h - 18.6;
      if (max(out, corner) > 1.1 || (max(out, corner) < -1)) return null;
      const v = abs(x - c);
      return v > 1.5 ? met(COP.edge) : abs(wrapT(Y > 9 ? h : Y, 5) - 2.5) < 0.8 && v < 0.8 ? met(GILT.edge) : copper(x, y, z, 1.1);
    });
    for (const z of [Zc - 13, Zc + 12.4]) f.lathe(z - 1.6, z + 1.6, 4.8, (q, a) => (abs(q - z) > 1 ? met(COP.edge) : copper(a * 4, 0, q, 1.05)));
    f.orb(0, 0, 114, 4, 3.8, 3, (dx, dy, dz) => (dz > 0.3 ? 0x7c6446 : 0x5a462e));
    // The rope: a turk's head for each hand, the long knot between them, and its end hanging.
    const strand = (t, q, x, y, z) => (wrapT((x + y) * 0.5 + z * 0.8 + t * 20, 1.7) < 0.5 ? ROPE.lo : ROPE.hi);
    for (const [a, b] of [[-10, 10], [34, 50]]) f.lathe(a, b, 3.9, wraps.wind(ROPE.hi, ROPE.lo, 2.3, 0.28));
    for (const z of [-9.4, 10, 34, 50]) for (const o of [0, PI]) f.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [cos(a) * 4.5, sin(a) * 4.3, z + sin(a * 3 + o) * 1]; }), 1.05, strand, { curve: false });
    f.tube([[3.6, -2.4, 50], [7.4, -3.4, 46], [6.6, -3, 36], [8.4, -3.6, 27], [7, -3, 20]], [1.35, 1.25], strand);
    f.orb(7, -3, 20.6, 2.2, 2.2, 1.9, (dx, dy, dz, x, y, z) => strand(0, 0, x, y, z));
    for (const [dx, dy] of [[-1.4, 0], [1.2, 0.8], [0.2, -1.2]]) f.tube([[7, -3, 19.6], [7 + dx, -3 + dy, 14.6]], [0.8, 0.4], ROPE.hi);
    f.lathe(-16.6, -11.6, prof([-16.6, 2.6], [-14.6, 4.2], [-11.6, 4]), (z) => met(z > -12.8 || z < -15.6 ? COP.edge : COP.hi));
    return f.done({ whole: true });
  },

  // Dune Shamshir: bright in front, brown behind, and a snake for a pommel.
  harratsword() {
    const f = forge({ K: 2.5, x: [-21, 16], y: 11, z: [-23, 92] });
    f.blade({ path: [[0, 8], [2.4, 26], [2.6, 44], [-1.4, 62], [-9, 77], [-17, 87]], l: line([0, 2.3], [0.5, 2.1], [0.8, 2.2], [1, 0]), r: line([0, 2.6], [0.5, 2.8], [0.76, 3.2], [1, 0]), h: prof([0, 1.7], [0.7, 1.2], [1, 0.4]), bevel: 2.6, grind: 0.9 }, (p) => {
      if (p.side > 0 && p.d < 2.7) return p.d < 0.45 ? met(0xf2f4ee) : met(p.d < 1.3 ? 0xb4b8b0 : p.d < 2.3 ? 0x84867e : 0x4e4a40);
      if (p.d < 0.5) return met(0x7a6a52);
      // Watered steel, gone brown along the back; three words let into it in gold near the hilt.
      if (p.t > 0.06 && p.t < 0.27 && abs(p.s + 0.3) < 0.9) { const v = wrapT(p.a, 5.4); if (v < 4.4 && (abs(p.s + 0.3 - sin(v * 1.9 + floor(p.a / 5.4) * 2) * 0.6) < 0.3 || (v > 2 && v < 2.5))) return met(GILT.edge); }
      const w = wrapT(p.s * 1.3 + sin(p.a * 0.5 + p.s) * 0.9 + sin(p.a * 0.17) * 1.4, 1.9) / 1.9;
      return met(w < 0.3 ? 0x33281c : w < 0.7 ? 0x4c3d2a : 0x65533a);
    });
    // Straight quillons, a drop at the end of either, and the tongue up the blade.
    for (const k of [-1, 1]) { f.tube([[0, 0, 7.4], [k * 5, 0, 7.4], [k * 9.4, 0, 7.8]], [1.7, 1.15], gilt); f.orb(k * 10.6, 0, 7.8, 2, 1.8, 1.8, (dx, dy, dz) => met(dz > 0.1 ? GILT.edge : GILT.hi)); }
    f.fill(-3.4, -2.8, 2, 3.4, 2.8, 16, (x, y, z) => { const w = z > 7.4 ? 2.9 * (1 - ((z - 7.4) / 8.6) ** 1.6) : 2.7 - (7.4 - z) * 0.14; return abs(x) > w || abs(y) > 2.6 ? null : abs(x) > w - 0.8 ? met(GILT.edge) : abs(hypot(x, z - 8) - 1.1) < 0.5 ? met(GILT.edge) : met(GILT.mid); });
    // The sash: wound on the grip, and the rest of it blowing about.
    f.tube([[0, 0, -11.4], [0.4, 0, -4], [0, 0, 4]], prof([0, 1.9], [0.5, 2.3], [1, 2]), (t, q, x, y, z) => { const v = wrapT(z * 0.62 + atan2(y, x) * 0.32, 1.6); return v < 0.34 ? RED.lo : v < 1 ? RED.mid : RED.hi; });
    for (const [x, y, dx, l, w] of [[-1.6, -1.6, -5, 15, 2], [-1.4, 1.8, -8, 11.6, 1.7]]) f.tube([[x * 0.6, y * 0.7, 3.6], [x - 2.6, y * 1.7, 2.6], [x + dx * 0.7, y * 1.6, 2 - l * 0.4], [x + dx * 0.6, y * 1.9, 2 - l * 0.7], [x + dx, y * 1.6, 2.6 - l]], (t) => 0.9 + w * t * 0.62, (t, q, X, Y, z) => (t > 0.93 ? met(GILT.hi) : sin(X * 2.2 + z * 0.5) > 0.3 ? RED.hi : t < 0.2 ? RED.lo : RED.mid), { flat: 0.5 });
    ring(f, -11.4, 2.2, GILT.hi, { w: 1.2 });
    // The pommel looks forward, as they do.
    f.tube([[0, 0, -11.6], [0, 0, -15], [2.4, 0, -17.4]], [2, 2.1], (t, q, x, y, z, side) => (wrapT(t * 5, 1) < 0.24 ? met(GILT.lo) : met(side > 0 ? GILT.edge : GILT.hi)));
    serpent(f, [4, 0, -17.6], [1, 0, -0.18], [-0.1, 0, -1], 1.1, { eye: lit(0xff5a30), gape: 0.7, pale: null });
    return f.done({ whole: true });
  },

  // The Sluice Key: it is a key, and it is as long as a hunter.
  cisternkey() {
    const f = forge({ K: 1.95, x: [-15, 23], y: 9, z: [-46, 128] });
    const cutOut = (x, z) => hypot(x, max(0, abs(z - 84) - 5.4)) < 1.9 || hypot(x, z - 70) < 1.9;
    f.fill(-9, -4, 10, 21, 4, 124, (x, y, z) => {
      const w = z > 116 ? 6.6 - (z - 116) * 0.42 : z < 20 ? 6.4 - (20 - z) * 0.08 : 6.6;
      // Two teeth, square, one of them slotted for the ward.
      const tooth = (a, b, l) => x > 0 && x < l && z > a && z < b && !(l > 17 && x > 11 && x < 14 && z > a + 3.4);
      const near = [[94, 103.4, 16.4], [107, 117, 19]].map(([a, b, l]) => (tooth(a, b, l) ? min(l - x, z - a, b - z, l > 17 && z > a + 2.6 ? max(abs(x - 12.5) - 1.5, 0) : 9) : -1));
      const inBlade = abs(x) < w ? min(w - abs(x), 124 - z) : -1, d = max(inBlade, ...near);
      if (d < 0 || cutOut(x, z)) return null;
      const h = 2.5 * min(1, 0.26 + d * 0.3) - (inBlade > 3 && inBlade < 5 && z > 26 && z < 62 ? 0.7 : 0);
      if (abs(y) > h) return null;
      if (d < 0.6) return met(0xa89a62);
      if (d < 1.4) return bronze(x, y, z, 1.12);
      if (hypot(x, max(0, abs(z - 84) - 5.4)) < 2.7 || hypot(x, z - 70) < 2.7) return met(0x7c6a38);
      // Courses scratched down the middle, for how far to turn it.
      if (inBlade > 3 && z > 26 && z < 62) return inBlade < 3.5 ? VERD.lo : wrapT(z, 6) < 0.6 || (abs(wrapT(x + (floor(z / 6) & 1) * 1.8, 3.6) - 1.8) < 0.24) ? VERD.lo : bronze(x, y, z, 0.92);
      return bronze(x, y, z);
    });
    // The collar: three rings and a pair of lugs to set the wrench to.
    f.block(0, 0, 9, 10.4, 3.6, 2.6, (x, y, z, e) => (e < 0.7 ? met(COP.edge) : abs(wrapT(x, 5) - 2.5) < 0.9 && abs(z - 9) < 0.9 ? met(GILT.edge) : copper(x, y, z, 1.1)), 0.9);
    for (const k of [-1, 1]) f.orb(k * 11, 0, 9, 2.8, 3, 3.4, (dx, dy, dz) => (abs(dz) < 0.2 ? met(COP.lo) : met(dz > 0 ? COP.edge : COP.hi)));
    for (const [z, r] of [[13.6, 4.4], [6.8, 3.2]]) f.lathe(z - 1.2, z + 1.2, r + 2.2, (q) => (abs(q - z) > 0.7 ? VERD.mid : met(0x8a7844)), { flat: 0.62 });
    f.lathe(-21, 6, (z) => 2.3 + sin(((z + 21) / 27) * PI) * 0.3, wraps.scale(COP.hi, COP.lo, COP.edge, 2.4));
    for (const z of [-21, -9.4, 4]) ring(f, z, 2.4, GILT.hi, { w: 1.1 });
    // The bow of the key, and the scute in it.
    f.fill(-12, -5, -43.2, 12, 5, -20, (x, y, z) => {
      const r = hypot(x, z + 32), a = atan2(z + 32, x);
      if (r > 11.2) return null;
      if (r > 8) return hypot(r - 9.6, y * 0.9) > 1.7 ? null : r > 10.6 ? met(0xa89a62) : bronze(a * 9, y, r, 1.05);
      const hex = max(abs(x), abs(x) * 0.5 + abs(z + 32) * 0.866), g = wrapT(hex, 1.7);
      if (hex > 7.1) return abs(y) > 1 ? null : VERD.lo;
      return abs(y) > 1.6 + (7.1 - hex) * 0.2 ? null : hex > 6.3 ? met(GILT.edge) : g < 0.45 ? 0x2e2412 : hex < 1.9 ? 0x9a8450 : tone(0x6a5630, 0.86 + (7 - hex) * 0.07);
    });
    return f.done({ whole: true });
  },
};

/* ------------------------------ the scute, the slough, the bucket and the drip ------------------------------ */

const hexed = (x, z) => max(abs(x), abs(x) * 0.5 + abs(z) * 0.866);
const MOSS = { lo: 0x1e2e12, mid: 0x35491e, hi: 0x587034 };
/** Shell: horn-brown, a ring for every wet year. `h` is how far out from the middle. */
const shell = (h, x, z, k = 1) => { const g = wrapT(h + (noise(x, z, 0, 3, 3) - 0.5) * 0.5, 2.7) / 2.7; return tone(g < 0.2 ? 0x241a0c : g < 0.36 ? 0x7c6436 : noise(x, 0, z, 2.6, 13) > 0.72 ? 0x5e4a24 : 0x4c3b1d, k * (0.92 + g * 0.16)); };
/** A tuft of moss. */
const moss = (f, x, y, z, r) => f.orb(x, y, z, r, r * 0.62, r, (dx, dy, dz, X, Y, Z) => { const n = noise(X, Y, Z, 0.8, 5); return hypot(dx, dy, dz) > 0.72 && n < 0.3 ? null : n > 0.7 ? MOSS.hi : n > 0.35 ? MOSS.mid : MOSS.lo; });

/** Old Urnback's Scute: six sides, green copper, a course of the cistern's own tile, and the shell. */
function urnbackshield() {
  const f = forge({ K: 1.85, x: 30, y: [-2, 18], z: [-33, 33] }), A = 26.4;
  f.fill(-28, -2, -32, 28, 17, 32, (x, y, z) => {
    const h = hexed(x, z), side = floor(wrapT(atan2(z, x) / TAU * 6 + 0.5, 6)), along = atan2(z, x);
    if (h > A) return null;
    if (h > 22) {
      // The frame: rolled at the edge, a strap and two nails at every corner.
      const e = (h - 22) / (A - 22), top = 3.4 + sin(e * PI) * 1.9, corner = abs(wrapT(along / TAU * 6, 1) - 0.5) > 0.4;
      if (y > top + (corner ? 0.8 : 0)) return null;
      if (corner) return abs(e - 0.5) < 0.16 && abs(wrapT(along / TAU * 6 + 0.5, 1) - 0.5) < 0.03 ? met(COP.edge) : copper(x, y, z, 1.15);
      return e < 0.16 || e > 0.88 ? met(COP.hi) : bronze(x * 0.8, side, z * 0.8, 1);
    }
    if (h > 17.4) {
      // Tile: blue, every one a little different, one or two gone.
      const cell = (along / TAU * 6 - floor(along / TAU * 6)) * 7, n = floor(along / TAU * 6 + 6) * 7 + floor(cell), r = (h - 17.4) / 4.6, gone = hash3(n, 0, 0, 6) > 0.92;
      const grout = wrapT(cell, 1) < 0.12 || r < 0.1 || r > 0.9;
      if (y > (grout ? 3 : gone ? 2.4 : 3.8)) return null;
      if (grout || gone) return y > 1.6 ? 0x6c614a : 0x4a4232;
      const u = wrapT(cell, 1) - 0.56, star = abs(u) * 2 + abs(r - 0.5) * 2;
      return star < 0.36 ? 0x9cb8b4 : star < 0.5 ? 0x0f2c4c : [0x1c4f7c, 0x1a5e80, 0x24447a][floor(hash3(n, 1, 0, 6) * 2.99)];
    }
    // The scute, humped, each ring a step.
    const step1 = floor(h / 2.7) * 2.7, top = 12.6 - (step1 / 17.4) ** 1.7 * 7.4 - wrapT(h, 2.7) * 0.18;
    if (y > top) return null;
    if (h < 2.7) return h < 1.4 ? 0x8c7440 : 0x6a5630;
    return hash3(floor(along * 7), floor(h / 2.7), 0, 8) > 0.9 && wrapT(h, 2.7) > 1.2 ? 0x8a7244 : shell(h, x, z);
  });
  // The crack, mended long ago with a copper staple or two.
  const over = (x, z) => 12.9 - (hexed(x, z) / 17.4) ** 1.7 * 7.4;
  const crack = [[-15, -4], [-10.6, -6.6], [-7, -4], [-2.4, -7.6], [1.6, -5.6], [5.4, -9.6]];
  for (let i = 1; i < crack.length; i++) f.tube([crack[i - 1], crack[i]].map(([x, z]) => [x, over(x, z) - 0.2, z]), 0.55, 0x140e06, { curve: false });
  for (const [x, z, a] of [[-8.8, -5.2, 1.2], [-0.4, -6.6, 1.1]]) f.tube([-3, -1.4, 1.4, 3].map((t) => { const X = x + cos(a) * t, Z = z + sin(a) * t; return [X, over(X, Z) + (abs(t) < 2 ? 0.9 : -0.2), Z]; }), 0.75, met(COP.edge));
  for (const [x, z, r] of [[-14.6, 18.4, 3.4], [-10.6, 20.4, 2.8], [-17.6, 14.6, 2.6], [-8, 15.6, 2.3], [-14, 13.4, 2.1], [17.6, -12.6, 2.6], [19.4, -9.4, 2]]) moss(f, x, hexed(x, z) > 17 ? 4 : over(x, z), z, r);
  return f.done({ whole: true });
}

/** Queen's Slough: the whole skin, belly side cut away, silk where that was. */
function viperqueencape() {
  const f = forge({ K: 1.75, x: 27, y: [-72, 14], z: [-20, 14] });
  const L = 68, len = (x) => 38 + (1 - min(1, abs(x) / 17)) * 9 + 21 * max(0, 1 - abs(x) / 9.4) ** 1.4 + sin(x * 1.45) * 0.9;
  const o = { top: 14, bot: 18, length: L, folds: 0.42, deep: 1.2, curve: 3.8 };
  drape(f, {
    ...o, len,
    paint: (p) => {
      if (p.inner) return p.edge < 1.2 ? BELLY.mid : silk(p.x * 0.9 + sin(p.d * 0.1) * 0.8, 0.9);
      if (p.edge < 1.5) return p.edge < 0.8 ? BELLY.edge : BELLY.mid;
      const every = 10.4, v = wrapT(p.d - 3, every) - every / 2, big = 1 - min(1, p.d / L) * 0.52, q = abs(p.x) / (5.2 * big) + abs(v) / 4.9;
      if (q < 1) return q > 0.78 ? met(GILT.edge) : q > 0.62 ? 0x0a140c : q < 0.22 ? met(GILT.edge) : met(GILT.hi);
      if (q < 1.14) return SKIN.lo;
      // The scales grow smaller toward the tail, and paler down the sides.
      const [e, n] = lap(p.x, -p.d, 3.3, 3), side = ease(9, 16, abs(p.x));
      const c = e < 0 ? SKIN.lo : e < 0.16 ? SKIN.edge : e > 0.72 ? SKIN.lo : e < 0.42 ? SKIN.hi : SKIN.mid;
      return tone(blend(c, e < 0 ? BELLY.lo : BELLY.mid, side * 0.55), step((0.96 + n * 0.14 + p.fold * 0.14)));
    },
  });
  // A roll of the skin at the neck, belly plates outward.
  const neck = Array.from({ length: 15 }, (_, i) => { const u = i / 7 - 1; return [u * 14.4, 0.6 + abs(u) ** 2 * 1.2, 4 - (1 - u * u) * 9.6]; });
  f.tube(neck, prof([0, 2.4], [0.5, 3.6], [1, 2.4]), (t, q, x, y, z, side) => (wrapT(t * 17, 1) < 0.16 ? BELLY.lo : side > 0.6 ? BELLY.edge : BELLY.hi));
  f.tube(neck.map(([x, y, z]) => [x * 1.02, y - 2.8, z - 1.4]), prof([0, 1.6], [0.5, 2.4], [1, 1.6]), (t) => (wrapT(t * 26, 1) < 0.2 ? SKIN.lo : SKIN.hi));
  // The fangs, set in gold, with a chain across.
  for (const k of [-1, 1]) {
    f.orb(k * 13.4, 1.4, 5, 3, 3, 2.6, (dx, dy) => met(hypot(dx, dy) < 0.4 ? COP.hi : GILT.hi));
    f.tube([[k * 13.2, 2.4, 6.4], [k * 12.6, 0.6, 9.4], [k * 10.4, -4.6, 9.8], [k * 7.6, -9.6, 8]], prof([0, 2.3], [0.4, 1.9], [1, 0.25]), (t, q, x, y, z, side) => (t < 0.26 ? met(wrapT(t * 22, 1) < 0.4 ? GILT.lo : GILT.edge) : t > 0.9 ? met(GILT.edge) : met(side > 0 ? GILT.edge : GILT.hi)));
  }
  for (let i = 0; i <= 12; i++) { const u = i / 6 - 1; f.orb(u * 11, -0.6 - (1 - u * u) * 5, 9 + (1 - u * u) * 1.6, 0.95, i & 1 ? 0.7 : 1.1, i & 1 ? 1.1 : 0.7, met(i & 1 ? GILT.hi : GILT.edge)); }
  return f.done();
}

/** The Well Bucket: copper, four staves of it, and a thimbleful. */
const wellbreakerneck = (worn) => necklace(worn, (f) => {
  const R = (y) => 5 + ((y + 13) / 13.4) * 2.4;
  f.fill(-9, -14, -9, 9, 1, 9, (x, y, z) => {
    const r = hypot(x, z), a = atan2(x, z), hoop = y > -1.2 || abs(y + 5) < 0.9 || abs(y + 10.4) < 0.9, out = R(y) + (hoop ? 0.7 : 0);
    if (y < -13 || y > 0.4 || r > out) return null;
    if (r < R(y) - 1.4 && y > -2.6) return null;
    if (r < R(y) - 1.4) return y > -3.6 ? lit(noise(x, z, 0, 1.8, 3) > 0.6 ? 0xa8e4f4 : 0x3c96b8) : 0x163c50;
    if (hoop) return met(abs(y + 5) < 0.4 || abs(y + 10.4) < 0.4 || y > -0.3 ? COP.edge : COP.mid);
    return wrapT(a * 2.55, 1) < 0.1 ? met(COP.lo) : noise(a * 6, y, 0, 1.6, 9) > 0.86 ? VERD.mid : met(a < -0.4 && a > -0.8 ? 0xc08048 : noise(a * 6, y, 0, 1.4, 5) > 0.6 ? COP.edge : 0x824a22);
  });
  // The bail and the eye it hangs by; a drop on the outside that it did not lose here.
  for (const k of [-1, 1]) f.orb(k * 7.8, -1.6, 0, 1.4, 1.8, 1.8, met(COP.edge));
  f.tube([[-7.8, -1.6, 0], [-7.6, 5, 0], [-3.4, 10.6, 0], [0, 11.8, 0], [3.4, 10.6, 0], [7.6, 5, 0], [7.8, -1.6, 0]], 0.95, (t, q, x, y, z, side) => met(side > 0 ? GILT.edge : GILT.hi));
  f.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [0, 14.2 + cos(a) * 2.8, sin(a) * 2.8]; }), 1, met(COP.edge), { curve: false });
  f.orb(0, 13, 0, 2.6, 2, 2.2, (dx, dy, dz, x, y) => (wrapT(x + y, 1.6) < 0.5 ? ROPE.lo : ROPE.hi));
  f.orb(3.6, -8, 5.6, 1.1, 1.7, 1, lit(0x8adcf0));
}, { top: 16, r: 1.7, link: (t, q, x, y, z) => { const a = atan2(y - 16, hypot(x, z)); return wrapT(t * 46 + a * 0.7, 1) < 0.28 ? ROPE.lo : wrapT(t * 46 + a * 0.7, 1) > 0.8 ? tone(ROPE.hi, 1.16) : ROPE.hi; } });

/** Ring of the Slow Drip: a turn of old pipe, a bad join, and the drop that proves it. */
const urnbackring = () => finger((a, r, z) => {
  const u = abs(a), lug = abs(u - 0.62) < 0.1 || abs(u - 2.2) < 0.07;
  if (r > 16.4 && !lug) return null;
  if (r < 13) return met(COP.dark);
  if (lug) return r > 17.2 ? met(COP.edge) : met(COP.hi);
  const n = 0.5 + 0.3 * sin(a * 5 + sin(z) * 0.9) + (noise(a * 15, z, r, 1.1, 9) - 0.5) * 0.6;
  return n > 0.72 ? VERD.hi : n > 0.36 ? VERD.mid : n > 0.2 ? met(0x64502a) : met(COP.hi);
}, (f) => {
  // The pipe goes on up out of the join and turns over.
  const pipe = (t, q, x, y, z) => { const n = noise(x, y, z, 1.7, 12); return n > 0.62 ? VERD.hi : n > 0.24 ? VERD.mid : met(COP.hi); };
  f.orb(-4, 17.4, 0, 5.4, 3.6, 5, (dx, dy, dz, x, y, z) => (abs(dy) < 0.16 ? met(COP.lo) : pipe(0, 0, x, y, z)));
  f.tube([[-4, 17, 0], [-4.6, 24, 0], [-2.4, 30, 0], [3.4, 31.4, 0], [6.4, 28.4, 0], [6.6, 26, 0]], [2.6, 2.4], pipe);
  for (const [x, y, d] of [[-4.6, 22, [0, 1, 0]], [6.6, 26.4, [0, 1, 0]], [0.6, 31.4, [1, 0.1, 0]]]) f.tube([[x - d[0], y - d[1], 0], [x + d[0], y + d[1], 0]], 3.5, (t, q) => met(t < 0.25 || t > 0.75 ? COP.edge : q > 0.8 ? COP.hi : COP.mid), { curve: false });
  // A wheel to shut it with, which does not.
  f.tube([[0.6, 32, 0], [0.6, 37, 0]], 1.2, met(COP.hi), { curve: false });
  f.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [0.6 + cos(a) * 4.6, 37.4, sin(a) * 4.6]; }), 1.05, (t) => met(wrapT(t * 5, 1) < 0.16 ? GILT.lo : GILT.edge), { curve: false });
  for (const a of [0.3, 0.3 + PI / 2]) f.tube([[0.6 - cos(a) * 4.4, 37.4, -sin(a) * 4.4], [0.6 + cos(a) * 4.4, 37.4, sin(a) * 4.4]], 0.8, met(GILT.hi), { curve: false });
  // The drop.
  f.tube([[6.6, 25.6, 0], [6.6, 23.6, 0], [6.6, 20, 0], [6.6, 17.4, 0]], prof([0, 0.9], [0.24, 0.8], [0.7, 2.7], [0.9, 2.5], [1, 1.6]), (t, q, x, y, z) => lit(x < 5.9 && z > 0.6 && y < 21.4 && y > 19 ? 0xf4ffff : t < 0.4 ? 0x9ce0f0 : 0x46aed0));
}, { r0: 12.5, half: 3.6, r1: (a, z) => 16.2 - (z / 3.6) ** 2 * 1.7 + (abs(abs(a) - 0.62) < 0.1 || abs(abs(a) - 2.2) < 0.07 ? 1.8 : 0), K: 2.1 });

/* ------------------------------ what goes to the forge ------------------------------ */

/** A strip of the coat, its end curled over: copper at the one side, grown at the other. */
function viperscale() {
  const f = forge({ K: 2, x: 17, y: 16, z: [-1, 47] });
  // Along it, as it stands: up, back, and over at the top.
  const P = [[-3, 0], [-6, 9], [-4.6, 20], [0, 30], [6, 37], [9.4, 33.6], [7.4, 29.4]], long = 60, n = 120, way = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * (P.length - 1), j = min(P.length - 2, floor(t)), u = t - j, at = (q) => P[max(0, min(P.length - 1, q))], h = (c) => 0.5 * (2 * at(j)[c] + (at(j + 1)[c] - at(j - 1)[c]) * u + (2 * at(j - 1)[c] - 5 * at(j)[c] + 4 * at(j + 1)[c] - at(j + 2)[c]) * u * u + (3 * at(j)[c] - at(j - 1)[c] - 3 * at(j + 1)[c] + at(j + 2)[c]) * u ** 3); way.push([h(0), h(1)]); }
  f.fill(-15, -12, 0, 15, 14, 44, (x, y, z) => {
    let best = 9, bi = 0;
    for (let i = 0; i <= n; i += 1) { const d = hypot(y - way[i][0], z - way[i][1]); if (d < best) { best = d; bi = i; } }
    if (best > 1.7) return null;
    const a = way[max(0, bi - 1)], b = way[min(n, bi + 1)], face = (y - way[bi][0]) * (b[1] - a[1]) - (z - way[bi][1]) * (b[0] - a[0]) < 0, v = (bi / n) * long;
    const w = 12.4 - ease(44, 60, v) * 4 + sin(v * 0.5) * 0.5 - (v < 3 ? hash3(floor(x / 2.6), 1, 0, 3) * 0 : 0);
    if (abs(x) > w || v < 1.2 + hash3(floor((x + 20) / 3.2), 1, 0, 3) * 3) return null;
    if (!face) return noise(x, v, 0, 2.4, 4) > 0.7 ? 0x4a3420 : 0x38261a;
    const [e, h, q] = lap(x, v, 4.6, 4.3), coin = h > 0.5 - x * 0.034, R = coin ? COP : SKIN, M = coin ? met : (c) => c;
    if (e < 0) return best > 0.9 ? null : M(R.lo);
    if (coin && hypot(q, (e - 0.72) * 2.4) < 0.24) return 0x140a06;
    return e < 0.17 ? M(tone(coin ? 0xb87a44 : 0x6c8c48, 1)) : e > 0.82 ? M(R.lo) : M(tone(e < 0.44 ? R.edge : R.hi, 0.86 + h * 0.2));
  });
  return f.done({ whole: true });
}

/** A piece of the shell, and half a brick that has been on it longer than anyone has been counting. */
function urnshell() {
  const f = forge({ K: 1.95, x: 22, y: [-18, 12], z: [-1, 42] });
  f.fill(-20, -6, 0, 20, 10, 40, (x, y, z) => {
    const h = hexed(x + 1, z - 17.4), brk = 14 - x * 0.7 + (noise(x, z, 0, 3.2, 7) - 0.5) * 7;
    if (h > 18.4 || z > 21 + brk || z < 0) return null;
    const hump = -0.4 - (1 - (h / 18.4) ** 1.8) * 4.6 + (floor(h / 2.7) & 1 ? 0.35 : 0), edge = 21 + brk - z;
    if (y < hump || y > hump + 5.4) return null;
    if (y > hump + 1.6) return edge < 1.4 || y > hump + 4.6 ? 0xa08c62 : 0x7c683f;
    if (edge < 1.1) return 0xb09c70;
    return h > 17 ? 0x2a1e0e : shell(h, x, z, 1.1);
  });
  // The brick, the mortar squeezed out round it, and the name.
  const bx = 3, bz = 12.4;
  f.fill(-14, -16, 2, 20, 0, 24, (x, y, z) => { const e = max(abs(x - bx) - 11.4, abs(z - bz) - 7) + (noise(x, y, z, 2, 11) - 0.5) * 2.4 + max(0, -y - 5.6) * 1.2; return e > 0.4 || y > 0 ? null : noise(x, y, z, 1.1, 12) > 0.7 ? 0x958a70 : 0x7a7059; });
  f.fill(-14, -16, 4, 20, -3, 20, (x, y, z) => {
    const end = x - bx - 7.6 - (noise(y, z, 0, 2.6, 4) - 0.5) * 6, e = min(x - bx + 10.4, bz + 5.2 - z, z - bz + 5.2, y + 13.4);
    if (end > 0 || e < 0 || (e < 0.8 && noise(x, y, z, 2, 6) > 0.8)) return null;
    if (end > -1.2) return noise(x, y, z, 1, 2) > 0.5 ? 0x8c4c30 : 0x6c3420;
    const u = x - bx + 6, v = z - bz;
    // His mark: a scrawl and a line under it.
    if (y < -11.8 && u > 0 && u < 10.6 && (abs(v - 0.4 - sin(u * 1.9) * (2.2 - u * 0.14)) < 0.5 || (abs(v + 2.9 - u * 0.05) < 0.36 && u > 1))) return y < -12.6 ? null : 0x2c140c;
    return tone(noise(x, y, z, 1.2, 3) > 0.84 ? 0x8a5a40 : noise(x, y, z, 3.6, 5) > 0.55 ? 0x74402a : 0x623220, z > bz + 4.4 ? 1.12 : 1);
  });
  for (const [x, y, z, r] of [[-11, -3, 7, 2.6], [-13, -1.6, 11.6, 2], [10, -9, 18.4, 2], [-7.6, -4, 4.4, 2]]) moss(f, x, y, z, r);
  return f.done({ whole: true });
}

const scaleUnder = (x, y) => { const r = y >> 1; return (x + (r & 1) * 2) % 4 === 0 ? COP.lo : y & 1 ? COP.mid : COP.dark; };
const leafUnder = (x, y) => (y % 6 === 0 ? LEAF.lo : LEAF.mid);
const sandUnder = (x) => (x % 5 === 0 ? SAND.lo : SAND.mid);
const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0x9cc84a, hot: 0xfaffdc });
export const viper = {
  regalia: { viperqueenset: suit },
  under: { viperqueenset: { helm: () => LEAF.lo, body: scaleUnder, arm: leafUnder, legs: sandUnder, boots: leafUnder, open: true } },
  cover: { viperqueenset: { skin: scaleUnder, belt: (x, y, z, b) => (b ? GILT.hi : PLUM.mid) } },
  weapons,
  shields: { urnbackshield },
  capes: { viperqueencape },
  necks: { wellbreakerneck },
  rings: { urnbackring },
  materials: { viperscale, urnshell },
  trails: {
    nazrethdual: swing(0.3, 1.02), harratmaul: swing(1.15, 1.6), harratsword: swing(0.34, 1.28), cisternkey: swing(0.44, 1.82),
  },
};
