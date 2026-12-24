import { forge, lit, met, tone, blend, lerp, prof, saw, wraps } from '../../forgeKit.js';
import { noise, wrapT } from '../orreryKit.js';
import { necklace } from '../trinkets.js';

/**
 * What is made of Brachyon, the Tide Engine, and what he leaves (src/data/orreryGear.js): Low Water, Pump Head in one
 * hand and in two, High-Water Mark, Mooring and the Oyster Knife; the Tide Gate and the Tide Gauge. Green brass worn
 * bright where it is handled, barnacles up to where the water stood, tarred rope and black oak, and the sea still in it.
 */
const TAU = Math.PI * 2;
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt } = Math;

/** Brass that has stood in salt water: green, and the metal where it is rubbed. */
const V = { deep: 0x1d3f3c, lo: 0x2c5c54, green: 0x43806f, mid: 0x5c9f8a, hi: 0x8fcdb2, pale: 0xc6ecd6 };
const B = { deep: 0x4a2f10, lo: 0x7d571d, brass: 0xb5852f, hi: 0xeac66c, white: 0xfff1c0 };
/** Oak and rope, tarred. */
const T = { lo: 0x241c17, oak: 0x40332a, hi: 0x5f4c3c, rope: 0x5a452c, ropeHi: 0x8a6d44 };
const SHELL = [0x8c806a, 0xb9ac92, 0xe2d8c0, 0xfbf5e4];
const LEAD = [0x3a4150, 0x5c6577, 0x8b95a8, 0xc3ccda];

/** The sea with light through it, 0 at its edge to 1 in the middle. */
const sea = (h) => lit(h > 0.8 ? 0xe4fff6 : h > 0.55 ? 0x8ff0d8 : h > 0.3 ? 0x3fbfa8 : 0x1c7a74);
const verd = (x, y, z, k = 1) => { const n = noise(x, y, z, 5.2, 71); return met(tone(n > 0.8 ? V.mid : n < 0.2 ? V.lo : V.green, k)); };
const oak = (u, z, k = 1) => { const g = sin(u * 2.1 + sin(z * 0.11) * 1.4); return tone(g > 0.62 ? T.hi : g < -0.6 ? T.lo : T.oak, k); };
const rope = wraps.wind(T.ropeHi, T.rope, 2.2, 0.26);
/** A roll of bright brass across an axis, v from -1 to 1 over it. */
const roll = (v) => met(v > 0.35 ? B.white : v > -0.35 ? B.hi : B.lo);
const hoop = (f, z, r, w = 1.3, o = {}) => f.lathe(z - w, z + w, (q) => r + 0.8 * sqrt(max(0, 1 - ((q - z) / w) ** 2)), (q) => roll((q - z) / w), o);

/** A barnacle on whatever is at (x, y, z), standing out along `to`. */
function barnacle(f, x, y, z, r, to) {
  const l = hypot(...to), n = to.map((v) => v / l), h = r * 1.25;
  f.fill(x - r * 1.6, y - r * 1.6, z - r * 1.6, x + r * 1.6, y + r * 1.6, z + r * 1.6, (px, py, pz) => {
    const d = [px - x, py - y, pz - z], t = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / h;
    if (t < -0.8 || t > 1) return null;
    const o = d.map((v, i) => v - n[i] * t * h), q = hypot(...o), R = r * lerp(1.15, 0.6, max(0, t));
    if (q > R) return null;
    if (t > 0.6 && q < R * 0.5) return 0x4a4438;
    return SHELL[t > 0.68 ? 3 : (o[0] * 3 + o[1] * 5 + o[2] * 4 + 40) % 2.4 < 0.8 ? 0 : t > 0.1 ? 2 : 1];
  });
}
/** A valve wheel facing `axis` (0 x, 1 y), hung on whatever stands behind it: five spokes and a hub. */
function wheel(f, x, y, z, r, axis, thick = 1.3, cols = [B.lo, B.hi, B.white]) {
  const half = [thick, thick, r + thick]; half[1 - axis] = r + thick;
  f.fill(x - half[0], y - half[1], z - half[2], x + half[0], y + half[1], z + half[2], (px, py, pz) => {
    const n = axis ? py - y : px - x, u = axis ? px - x : py - y, v = pz - z, d = hypot(u, v), a = atan2(v, u);
    if (hypot(d - r, n) < thick) return met(d > r + thick * 0.3 ? cols[2] : d < r - thick * 0.4 ? cols[0] : cols[1]);
    if (d < r * 0.26) return met(d < r * 0.12 ? cols[0] : cols[2]);
    return d < r && abs(n) < thick * 0.6 && abs(wrapT((a / TAU) * 5 + 0.5, 1) - 0.5) * (TAU / 5) * d < max(0.7, r * 0.09) ? met(cols[1]) : null;
  });
}
/** A drop, hung from its top. */
const drop = (f, x, y, z, r) => f.lathe(z - r * 2.8, z + 0.4, prof([z - r * 2.8, r * 0.4], [z - r * 1.8, r], [z, r * 0.3]), (q, a, k, px) => sea(px < x ? 0.95 : 0.6), { cx: x, cy: y });

/** The dwarves' figures, 3 wide and 5 high. */
const BITS = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]];
/** Is (u, v) on figure `n`? u runs right 0 to 3 and v down 0 to 5. */
const figure = (n, u, v) => u >= 0 && u < 3 && v >= 0 && v < 5 && (BITS[((n % 10) + 10) % 10][floor(v)] >> (2 - floor(u))) & 1;

/** The rim of his shell: ribbed green, darker in the ribs, the brass coming through toward the edge. */
const shelled = (ribs) => (p) => {
  const v = wrapT(p.a / ribs + p.u * 0.22, 1);
  if (v < 0.13) return met(V.deep);
  return met(tone(p.u < -0.35 ? (v > 0.8 ? V.hi : V.green) : p.u < 0.3 ? (v > 0.8 ? V.pale : V.mid) : (v > 0.8 ? B.hi : B.brass), 1));
};

/** The drum of a pump lying along x through (0, 0, Z), `s` its size: fluted, a wheel behind, a flat face before. */
function pump(f, Z, s) {
  f.fill(-13 * s, -12.6 * s, Z - 12.6 * s, 15 * s, 12.6 * s, Z + 12.6 * s, (X, Y, zz) => {
    const x = X / s, y = Y / s, z = (zz - Z) / s, r = hypot(y, z), a = atan2(y, z);
    const flute = wrapT((a / TAU) * 14, 1);
    const collar = abs(x + 8.6) < 1.7 || abs(x - 6.4) < 1.7;
    const R = x > 12.6 ? 11 - (x - 12.6) * 1.1 : x > 8.1 ? 11 : collar ? 11.2 : x < -10.3 ? 8.4 : 9.4 + (flute > 0.24 ? 0.9 : 0);
    if (r > R) return null;
    if (r < R - 2.2 && x < 13) return met(V.deep);
    if (x > 13.6) return met(r > 8.8 ? B.hi : r > 7.8 ? B.lo : wrapT(r, 3.2) < 0.4 ? B.hi : B.white);
    if (x > 8.1) return wrapT((a / TAU) * 8 + 0.5, 1) < 0.1 ? met(B.lo) : met(x > 12 ? B.hi : B.brass);
    if (collar) { const v = x < 0 ? x + 8.6 : x - 6.4; return met(abs(v) > 1.1 ? B.hi : wrapT((a / TAU) * 12, 1) < 0.34 ? B.white : B.lo); }
    if (x < -10.3) return met(r > 7 ? B.hi : V.lo);
    return flute < 0.24 ? met(V.deep) : verd(floor((a / TAU) * 14) * 5, x, z, flute > 0.8 ? 1.24 : 1);
  });
  f.tube([[-12 * s, 0, Z], [-18 * s, 0, Z]], 2.2 * s, met(B.brass), { curve: false });
  wheel(f, -17.4 * s, 0, Z, 8 * s, 0, 1.25 * s);
  // What has grown on it, and where it leaks.
  for (const [x, a, r] of [[-5, 0.9, 1.7], [-2.6, 0.7, 2.2], [0.6, 0.95, 1.5], [-3.8, 1.3, 1.4], [2.6, -2, 1.9], [0, -2.3, 1.4], [-5, 3.6, 1.8], [-1.6, 3.9, 1.3], [3, 0.5, 1.2]]) barnacle(f, x * s, sin(a) * 10 * s, Z + cos(a) * 10 * s, r * s, [0, sin(a), cos(a)]);
  for (const y of [-1, 1]) { f.tube([[8.2 * s, y * 7 * s, Z - 8 * s], [8.2 * s, y * 6.4 * s, Z - 10.6 * s]], 0.8 * s, sea(0.6), { curve: false }); drop(f, 8.2 * s, y * 6.4 * s, Z - 10.4 * s, 1.1 * s); }
}

/** One of his walking legs along points: jointed, brass at the joints, thorned along the outside. `k` mirrors it. */
function leg(f, k, joints, widths) {
  for (let i = 1; i < joints.length; i++) {
    const [a, b] = [joints[i - 1], joints[i]], last = i === joints.length - 1, w0 = widths[i - 1], w1 = widths[i];
    f.blade({ path: [[a[0], a[1] * k], [b[0], b[1] * k]], curve: false, l: (t) => lerp(w0, w1, t ** 1.4) * (last ? 1 : 1 + 0.22 * sin(t * Math.PI)), r: (t) => lerp(w0, w1, t ** 1.4) * (last ? 1 : 1 + 0.22 * sin(t * Math.PI)), h: (t) => lerp(w0, w1, t) * 0.8, bevel: 2, grind: 0.7 }, (p) => {
      if (last && p.t > 0.72) return met(p.t > 0.86 ? B.white : B.hi);
      const out = p.s * k;
      return met(abs(out) < 0.5 ? V.pale : p.d < 0.6 ? V.hi : wrapT(p.a, 6.4) < 0.7 ? V.lo : out > 0 ? V.mid : V.green);
    });
    if (i > 1) { f.orb(a[0], 0, a[1] * k, w0 + 0.9, w0 + 0.3, w0 + 0.9, (dx, dy, dz) => (hypot(dx, dz) < 0.42 ? met(B.lo) : met(hypot(dx, dz) > 0.8 ? B.brass : B.hi))); }
    const d = [b[0] - a[0], b[1] - a[1]], l = hypot(...d);
    if (!last) for (const t of [0.4, 0.74]) { const x = a[0] + d[0] * t, z = a[1] + d[1] * t, n = [d[1] / l, -d[0] / l]; f.tube([[x + n[0] * w1 * 0.7, 0, z * k], [x + n[0] * (w1 + 3.4) + d[0] / l * 2, 0, (z + n[1] * (w1 + 3.4) + d[1] / l * 2) * k]], [1.4, 0.4], met(B.hi), { curve: false }); }
  }
}

const weapons = {
  // Low Water: cut from the edge of his shell, saw-backed, with a tap that nobody can turn off.
  tidesword() {
    const f = forge({ K: 2.5, x: [-20, 18], y: 8, z: [-20, 102] });
    const back = (t, a) => prof([0, 4.6], [0.5, 5.6], [0.84, 6], [1, 0])(t) + (t > 0.1 && t < 0.9 ? saw(a, 7.4, 0.72, 0.16) * 2.7 : 0);
    const skin = shelled(7.4);
    f.blade({ path: [[0, 9], [1.4, 40], [0.4, 72], [-4.6, 99]], l: back, r: prof([0, 4.8], [0.3, 5.4], [0.7, 6.6], [0.9, 4.6], [1, 0]), h: prof([0, 2.1], [0.7, 1.6], [1, 0.5]), bevel: (t, side) => (side > 0 ? 3 : 1.2) }, (p) => (p.side > 0 && p.d < 2.6 ? met(p.d < 0.6 ? 0xffffff : p.d < 1.7 ? B.white : B.hi) : p.side < 0 && p.d < 0.6 ? met(V.pale) : skin(p)));
    for (const [z, x, r] of [[17, -5, 1.6], [20.6, -4, 2.1], [25, -5.4, 1.5], [33, -4.2, 1.9], [36.6, -5, 1.3], [47, -4.4, 1.5], [57.4, -5, 1.2]]) for (const s of [-1, 1]) barnacle(f, x + s * 0.8, s * 1.2, z + s * 1.2, r, [-0.5, s, 0]);
    // The gauge at the root: a ring of figures.
    f.fill(-8, -3.6, 5, 8, 3.6, 21, (x, y, z) => { const d = hypot(x, z - 13); if (d > 7.4) return null; const a = atan2(x, z - 13), h = d > 6.2 ? 3.4 : 2.8; if (abs(y) > h) return null; if (d > 6.2) return met(abs(y) > 2.8 ? B.white : B.hi); return d > 3.6 ? (wrapT((a / TAU) * 12, 1) < 0.3 ? met(B.hi) : met(V.deep)) : sea(1 - d * 0.18); });
    // The cross: a length of pipe, stopped at one end and with the tap at the other.
    f.tube([[-9, 0, 5], [12, 0, 5]], 2.5, (t, q, x, y, z) => verd(x, y, z, z > 6 ? 1.3 : 1), { curve: false });
    f.fill(8, -4, 1, 11.6, 4, 9, (x, y, z) => (hypot(y, z - 5) < 3.6 ? roll((x - 9.8) / 1.8) : null));
    f.fill(-11, -4, 1, -7.6, 4, 9, (x, y, z) => (hypot(y, z - 5) < 3.6 ? roll((x + 9.3) / 1.7) : null));
    f.tube([[-10, 0, 5], [-14.6, 0, 5], [-15.6, 0, 1.4]], [2, 1.7], met(B.brass));
    hoop(f, 0.8, 1.6, 0.9, { cx: -15.6 }); drop(f, -15.6, 0, 0, 1.4);
    f.tube([[-13.4, 0, 6], [-13.4, 0, 10]], 1, met(B.hi), { curve: false }); f.tube([[-17.4, 0, 10], [-9.4, 0, 10]], 1.2, met(B.white), { curve: false });
    f.lathe(-9.4, 3, 2.1, rope); hoop(f, -9.6, 2.1, 1.2); hoop(f, 2.4, 2.1, 0.9);
    f.lathe(-16.4, -10.4, prof([-16.4, 1.4], [-14.6, 3.6], [-10.4, 2.2]), (z, a) => (wrapT(a * 0.955, 1) < 0.2 ? met(V.deep) : met(z < -14.6 ? B.hi : V.mid)));
    return f.done({ whole: true });
  },
  tidehammer() {
    const f = forge({ K: 2.2, x: [-21, 18], y: 15, z: [-17, 72] });
    f.lathe(-13, 48, 2, (z, a) => oak(a * 3, z)); f.lathe(-9, 8, 2.35, rope);
    for (const z of [-9.4, 8.4, 28]) hoop(f, z, 2.3, 1.1);
    f.lathe(37, 46, prof([37, 2.4], [46, 5]), (z) => met(wrapT(z, 3.4) < 0.7 ? B.lo : B.hi));
    pump(f, 54, 1);
    f.orb(0, 0, -13.4, 2.8, 2.8, 2.6, (dx, dy, dz) => met(dz > 0.4 ? LEAD[3] : LEAD[1 + (dx > 0)]));
    return f.done({ whole: true });
  },
  // In two hands there is the pump, the gauge that says what is in it, and the pipe it came off.
  tidehammer_twohand() {
    const K = 2, Z = 90, f = forge({ K, x: [-32, 26], y: 23, z: [-20, 124] });
    f.lathe(-14, Z - 8, 2.6, (z, a) => oak(a * 3, z));
    for (const [a, b] of [[-9, 14], [30, 50]]) { f.lathe(a, b, 3, rope); hoop(f, a, 3); hoop(f, b, 3); }
    f.lathe(Z - 24, Z - 13, prof([Z - 24, 3.2], [Z - 13, 7.4]), (z) => met(wrapT(z, 4) < 0.8 ? B.lo : B.hi));
    pump(f, Z, 1.42);
    // The pipe out of the top of it, broken off and still running.
    f.tube([[0, 0, Z + 12], [0, 0, Z + 22], [-5, 0, Z + 27], [-13, 0, Z + 26]], 3.4, (t, q, x, y, z, side) => (wrapT(t * 4 + 0.3, 1) < 0.2 ? met(side > 0 ? B.white : B.hi) : verd(x, y, z, side > 0 ? 1.2 : 1)));
    f.orb(-13.6, 0, Z + 25.6, 1.8, 3, 3, sea(0.8)); drop(f, -14.4, 0, Z + 23.6, 1.6);
    for (const s of [-1, 1]) f.fill(-6, s > 0 ? 12 : -18, Z - 6, 6, s > 0 ? 18 : -12, Z + 6, (x, y, z) => {
      const d = hypot(x, z - Z); if (d > 6) return null;
      if (abs(y) > (d > 4.8 ? 17.4 : 16.6)) return null;
      if (d > 4.8) return met(abs(y) > 16.6 ? B.white : B.brass);
      const a = atan2(x * s, z - Z); return abs(x * s * cos(0.9) - (z - Z) * sin(0.9)) < 0.5 && x * s > -0.6 && d < 3.8 ? 0x8c2418 : d > 3.2 && wrapT((a / TAU) * 10, 1) < 0.3 ? T.lo : SHELL[3];
    });
    f.orb(0, 0, -16, 4, 4, 3.6, (dx, dy, dz) => met(dz > 0.4 ? LEAD[3] : LEAD[1 + (dx > 0)]));
    return f.done({ whole: true, size: (0.015 / K) * 0.9 });
  },
  // High-Water Mark: a gauge board, and a ball of the sea at the top of the scale.
  tidestaff() {
    const f = forge({ K: 2, x: 17, y: 17, z: [-38, 140] }), Z = 121;
    f.block(0, 0, 34, 2.8, 2.8, 64, (x, y, z, e) => {
      if (e < 0.45) return T.lo;
      const face = abs(x) > abs(y), u = (face ? y * Math.sign(x) : -x * Math.sign(y)) + 2.4, foot = wrapT(z, 14), wet = z < 58;
      const mark = foot < 1 ? 1 : wrapT(z, 3.5) < 0.55 && u > 3.1 ? 1 : figure(floor(z / 14) + 3, (u - 0.6) * 1.05, (9 - foot) * 0.9) ? 2 : 0;
      const ground = floor(z / 14) & 1 ? SHELL[3] : 0xa8332a;
      return mark ? (floor(z / 14) & 1 ? T.lo : SHELL[3]) : wet ? blend(ground, V.lo, z < 40 ? 0.42 : 0.24) : ground;
    }, 0.6);
    f.lathe(-8, 11, 4, rope); for (const z of [-8.4, 11.4]) hoop(f, z, 3.8);
    f.lathe(-36, -29, prof([-36, 0.6], [-31, 3.6], [-29, 4]), (z) => met(z > -31 ? B.hi : z < -34 ? B.white : B.brass));
    for (const [x, y, z, r] of [[2.6, -1, 24, 1.6], [2.8, 1.2, 28, 1.3], [-1, 2.8, 33, 1.6], [-2.8, 0.4, 19, 1.7], [0.8, -2.8, 38, 1.3], [-2.8, -1.2, 44, 1.2], [1, 2.8, 50, 1.2]]) barnacle(f, x, y, z, r, [x, y, 0]);
    // The claw: a palm of green brass, three fingers and a thumb.
    f.lathe(97, 110, prof([97, 3.6], [103, 6.4], [110, 5]), (z, a) => (z < 98.6 ? met(B.hi) : wrapT(a * 1.91, 1) < 0.14 ? met(V.deep) : verd(a * 5, 0, z, 1.05)));
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.785, c = cos(a), s = sin(a);
      f.tube([[c * 4, s * 4, 104], [c * 11.4, s * 11.4, 109], [c * 13.6, s * 13.6, 119], [c * 9.6, s * 9.6, 130], [c * 3.6, s * 3.6, 134.4]], (t) => lerp(3, 0.6, t ** 1.7), (t, q, x, y, z, side) => met(t > 0.82 ? B.white : t > 0.68 ? B.hi : wrapT(t * 6, 1) < 0.16 ? V.deep : side > 0 ? V.mid : V.green));
      for (const t of [0.4, 0.6]) f.orb(c * 14, s * 14, 104 + t * 26, 1.3, 1.3, 1.3, met(B.hi));
    }
    f.orb(0, 0, Z, 10.6, 10.6, 10.6, (dx, dy, dz, x, y, z) => {
      const face = abs(dy) > abs(dx), u = face ? dx * Math.sign(dy) : dy * Math.sign(-dx), r = hypot(u, dz);
      // It keeps turning, so that it is always side on.
      const g = hypot((u - 0.06) / 0.34, (dz + 0.1) / 0.17), tail = u < -0.24 && u > -0.5 && abs(dz + 0.1) < (-0.18 - u) * 0.62;
      if (g < 1 || tail) return u > 0.18 && u < 0.27 && abs(dz + 0.05) < 0.05 ? 0x10201e : lit(g < 0.6 || tail ? 0xff9a3c : 0xffc877);
      if (hypot(u + 0.36, dz - 0.46) < 0.13) return lit(0xffffff);
      for (const [a, b, q] of [[0.42, 0.24, 0.06], [0.36, 0.44, 0.045], [0.44, 0.6, 0.035]]) if (hypot(u - a, dz - b) < q) return lit(0xe4fff6);
      return dz > 0.62 ? sea(0.6) : r > 0.72 ? sea(0.1) : wrapT(dz * 3 + sin(u * 5) * 0.25, 1) < 0.16 ? sea(0.6) : sea(0.4);
    });
    return f.done({ whole: true });
  },
  // Mooring: two of his legs on a cleat.
  tidebow() {
    const f = forge({ K: 2.1, x: [-22, 26], y: 7, z: [-76, 76] });
    for (const k of [-1, 1]) {
      leg(f, k, [[1.6, 6], [10.4, 23], [9.4, 43], [-11, 66]], [4.2, 3.8, 3.4, 1.2]);
      f.tube([[-9.6, 0, 64.4 * k], [-11.4, 0, 66 * k]], 1.7, T.rope, { curve: false });
      // The sinker, lashed on below the nock.
      f.orb(-13, 0, 68.4 * k, 2.5, 2.4, 3.6, (dx, dy, dz) => met(LEAD[dx < -0.3 ? 3 : dz * k > 0.5 ? 1 : 2]));
      // The cleat's horn, a turn of line round it.
      f.tube([[1.4, 0, 7 * k], [5.6, 0, 9 * k], [10.8, 0, 7.4 * k]], [2.6, 1.3], (t) => met(t > 0.75 ? B.white : t > 0.4 ? B.hi : B.brass), { flat: 1.2 });
      f.fill(3, -4, k > 0 ? 6 : -11, 7.4, 4, k > 0 ? 11 : -6, (x, y, z) => (hypot(y, z - 8.6 * k) < 3.2 ? (wrapT(x, 1.5) < 0.45 ? T.rope : T.ropeHi) : null));
    }
    f.lathe(-7.6, 7.6, 2.8, rope, { cx: 1.4 });
    f.block(4.6, 0, 0, 1.6, 2.6, 8.4, (x, y, z, e) => met(e < 0.6 ? B.hi : abs(abs(z) - 4.4) < 1 ? B.white : B.brass), 0.8);
    for (const [x, z, s] of [[12, 27, 1], [10.6, -34, -1], [11.6, 38, -1], [9, -19, 1]]) barnacle(f, x, s * 2, z, 1.5, [0.4, s, 0]);
    const n = [0, 64.6 * 0.015, -12.2 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0x6a5234, glow: false } });
  },
  // The Oyster Knife: short, stout and patient.
  tidedagger() {
    const f = forge({ K: 3, x: [-13, 13], y: 6, z: [-20, 44] });
    const skin = shelled(6);
    f.blade({ path: [[0, 5], [0.6, 20], [0, 31], [-5.4, 41]], l: prof([0, 3.4], [0.5, 4.2], [0.8, 3.2], [1, 0]), r: prof([0, 3.4], [0.55, 5], [0.8, 4.2], [1, 0]), h: prof([0, 2.2], [0.6, 1.8], [1, 0.5]), bevel: (t, side) => (side > 0 ? 2.8 : 1) }, (p) => (p.side > 0 && p.d < 2.2 ? met(p.d < 0.5 ? 0xffffff : p.d < 1.4 ? B.white : B.hi) : p.t > 0.88 ? met(B.white) : p.side < 0 && p.d < 0.5 ? met(V.pale) : skin(p)));
    f.lathe(-11.4, 3, prof([-11.4, 2], [-5, 2.35], [3, 2.1]), wraps.wind(T.ropeHi, T.rope, 1.9, 0.26));
    // A scallop for a guard, one valve to a side.
    for (const s of [-1, 1]) f.fill(-9.4, s > 0 ? 0 : -5, 0, 9.4, s > 0 ? 5 : 0, 13, (x, y, z) => {
      const a = atan2(x, z - 0.6), d = hypot(x, z - 0.6), rib = wrapT(a * 3.6 + 0.5, 1), R = 10.6 + abs(rib - 0.5) * -1.6, h = 1.6 + 3 * sqrt(max(0, 1 - (d / 11) ** 2)) - (rib < 0.2 || rib > 0.8 ? 0.7 : 0);
      if (abs(a) > 1.22 || d > R || abs(y) > h) return null;
      return d > R - 1 ? SHELL[3] : rib < 0.2 || rib > 0.8 ? SHELL[0] : wrapT(d, 3.4) < 0.6 ? 0xd99a86 : SHELL[d > 6 ? 2 : 1];
    });
    hoop(f, 1.4, 2.7, 1.2); hoop(f, -11.6, 2, 1);
    f.lathe(-16.6, -12.4, prof([-16.6, 1.4], [-14.8, 3], [-12.4, 2]), (z) => (z > -14 ? met(B.hi) : met(LEAD[z < -15.6 ? 1 : 2])));
    return f.done({ whole: true });
  },
};

/* ------------------------------ the Tide Gate ------------------------------ */

function brachyonshield() {
  const f = forge({ K: 2, x: 25, y: [-1, 17], z: [-44, 38] });
  // An arched door: the crown of the arch up (-z), the sill flat.
  const gate = (x, z) => max(abs(x) - 19, z - 34, z < -13 ? hypot(x, (z + 13) * 1.12) - 19 : -99);
  const water = (x) => 1.6 + sin(x * 0.42) * 1.2 + sin(x * 0.17 + 1) * 1.4;
  f.fill(-20, 0, -31, 20, 10, 35, (x, y, z) => {
    const d = -gate(x, z);
    if (d <= 0) return null;
    const bow = 2.6 + 3 * sqrt(max(0, 1 - (x / 24) ** 2)), frame = d < 3.4, strap = abs(z + 11.4) < 2 || abs(z - 21) < 2, joint = abs(wrapT(x + 4, 8) - 4) > 3.6;
    const h = bow + (frame ? 1.4 : strap ? 0.9 : joint ? -0.8 : 0);
    if (y > h) return null;
    if (h - y > 1.2) return T.lo;
    if (frame) return d < 0.9 ? met(B.hi) : d > 2.7 ? met(V.deep) : verd(x, 0, z, z > water(x) ? 0.9 : 1.1);
    if (strap) { const e = min(abs(abs(z + 11.4) - 2), abs(abs(z - 21) - 2)); return e < 0.6 ? met(B.hi) : verd(x, 0, z); }
    if (joint) return T.lo;
    // Wet below the line, and a pale tide mark at it.
    const w = z - water(x);
    return abs(w) < 0.6 ? V.hi : oak(x * 1.3 + floor((x + 4) / 8) * 7, z, w > 0 ? 0.8 : 1.12);
  });
  for (const [z, xs] of [[-11.4, [-13, -6.6, 6.6, 13]], [21, [-13, -5, 5, 13]]]) for (const x of xs) f.orb(x, 6.2 - abs(x) * 0.09, z, 1.4, 1.4, 1.4, met(B.white));
  // The wheel that opens it, on a boss of its own.
  f.fill(-7, 3, -2, 7, 10, 12, (x, y, z) => { const d = hypot(x, z - 5); return d > 6.6 || y > 9 - d * 0.34 ? null : d > 5.6 ? met(B.hi) : wrapT(atan2(z - 5, x) * 1.3, 1) < 0.16 ? met(V.deep) : verd(x, 0, z, 1.1); });
  f.tube([[0, 8, 5], [0, 12, 5]], 2.2, met(B.brass), { curve: false });
  wheel(f, 0, 12, 5, 9.6, 1, 1.5);
  // Barnacles, thick at the sill and thinning to the line.
  for (let i = 0; i < 30; i++) {
    const h = (k) => noise(i, k, 3, 1, 77), z = 33 - h(1) ** 1.5 * 29, side = i & 1 ? 1 : -1, x = side * (h(2) < 0.62 ? 15 + h(3) * 3.2 : 9 + h(3) * 6), r = 1.1 + h(4) * 1.5;
    barnacle(f, x, 2.4 + 3 * sqrt(1 - (x / 24) ** 2) + (abs(x) > 15.6 ? 1 : 0), z, r, [x * 0.02, 1, 0]);
  }
  // His claw, shut on the top edge: the palm behind the crown of the arch, two fingers down the face.
  f.orb(1, 5.4, -34.6, 11, 6.4, 8, (dx, dy, dz, x, y, z) => (wrapT(x * 0.8 + z * 0.5, 7) < 0.7 ? met(V.deep) : dz < -0.7 ? met(V.pale) : verd(x, y, z, 1 + dy * 0.2)), 2.3);
  for (const [pts, r] of [[[[-6, 7.4, -33], [-12.6, 9.6, -26], [-11.6, 9.8, -17], [-3.4, 8.6, -10.4]], 4.6], [[[7.6, 7.4, -33], [14, 9.4, -26], [11.8, 9.4, -18], [3, 8.6, -12.6]], 3.7]]) {
    f.tube(pts, (t) => lerp(r, 0.8, t ** 1.8), (t, q, x, y, z) => (t > 0.86 ? met(B.white) : t > 0.76 ? met(B.hi) : wrapT(t * 5, 1) < 0.12 ? met(V.deep) : verd(x, y, z, y > 10 ? 1.3 : 1.05)));
    for (const t of [0.5, 0.64, 0.78]) { const a = t * 3, i = floor(a), p = pts[i].map((v, e) => lerp(v, pts[min(3, i + 1)][e], a - i)), s = p[0] < 0 ? 1 : -1; f.orb(p[0] + s * 2.6, p[1], p[2], 1.8, 1.8, 1.5, SHELL[3]); }
  }
  for (const [x, z, y] of [[-5, -36, 11], [5.4, -37, 10.6], [0.6, -33, 11.6]]) f.orb(x, y, z, 1.7, 1.4, 1.7, met(B.hi));
  barnacle(f, 7, 10, -31.4, 2, [0.3, 1, 0]); barnacle(f, 3.6, 10.8, -30, 1.4, [0, 1, 0]);
  return f.done({ whole: true });
}

/** The Tide Gauge: a tube of the sea, stood upright on a cord, the float at whatever height it is where the sea is. */
const brachyonneck = (worn) => necklace(worn, (f) => {
  f.fill(-6, -20, -6, 6, 13, 6, (x, y, z) => {
    const r = hypot(x, z), a = atan2(x, z);
    if (r > 5) return null;
    const level = -1.4;
    if (abs(wrapT((a / TAU) * 3 + 0.5, 1) - 0.5) < 0.05 && r > 4.4) return met(B.hi);
    if (y > level) return y < level + 1 ? sea(0.95) : y > 11 ? V.lo : r > 4 ? (x < -1.4 && x > -3 ? lit(0xf4fffa) : 0xa9d8cc) : 0x7fb8ac;
    return x < -1.4 && x > -3 ? sea(0.9) : sea(0.36 + (wrapT(y + sin(x), 4) < 0.7 ? 0.24 : 0));
  });
  // The float, its red cap out of the water.
  f.orb(0.6, -1, 3.4, 2.7, 3, 2.7, (dx, dy) => (dy > 0.1 ? 0xd2402c : dy > -0.2 ? SHELL[3] : 0x8a2a20));
  f.tube([[0.6, 1, 4], [0.6, 6, 4]], 0.7, met(B.white), { curve: false });
  for (const [y, h, r] of [[-20.6, 4, 7], [12, 3.4, 6.6]]) f.fill(-8, y - h / 2, -8, 8, y + h / 2, 8, (x, py, z) => { const d = hypot(x, z), v = (py - y) / h; return d > r - abs(v) * 1.6 ? null : met(abs(v) > 0.3 ? B.hi : wrapT(atan2(x, z) * 1.6, 1) < 0.2 ? V.deep : V.green); });
  // Strokes up the side of it.
  for (let i = 0; i < 6; i++) f.tube([[2.4, -16 + i * 4.4, 4.6], [i % 3 ? 4 : 5.6, -16 + i * 4.4, i % 3 ? 3.8 : 2]], 0.6, met(B.white), { curve: false });
  f.fill(-4, 12, -2, 4, 21, 2, (x, y, z) => (abs(hypot(x, y - 17) - 2.6) < 1.1 ? met(z > 0.3 ? B.white : B.hi) : null));
  barnacle(f, 4, -18.6, 5.4, 1.8, [0.6, 0, 1]); barnacle(f, 1, -20.4, 6.4, 1.3, [0, 0, 1]);
}, { top: 18, r: 1.5, link: (t) => (wrapT(t * 90, 1) < 0.34 ? T.lo : wrapT(t * 90, 1) < 0.7 ? T.rope : T.ropeHi), low: 25 });

const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0x3fc9b0, hot: 0xe4fff6 });
export const tide = {
  weapons,
  shields: { brachyonshield },
  necks: { brachyonneck },
  trails: { tidesword: swing(0.4, 1.46), tidehammer: swing(0.62, 1), tidehammer_twohand: swing(1.02, 1.5), tidedagger: swing(0.12, 0.6) },
};
