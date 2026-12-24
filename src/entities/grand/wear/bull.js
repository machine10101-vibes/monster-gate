import { forge, lit, met, tone, blend, lerp, ease, prof, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { O, cog, noise, plate, rivet, step, wrapT } from '../orreryKit.js';
import { finger } from '../trinkets.js';

/**
 * What is made of Korvaus, the Brass Bull of the Starfall Orrery, and what he leaves (src/data/orreryGear.js): Bullbrass
 * Plate, the maul that was his near fore hoof, and the ring out of his nose. Boiler plate, rivets and black iron, the
 * brass gone straw, violet and blue wherever the furnace has been at it, and the furnace still in.
 */
const TAU = Math.PI * 2;
const { abs, atan2, cos, hypot, max, min, sin } = Math;

/** Black iron, lifted off black so that it shows on a dark ground. */
const I = { lo: 0x1a1a20, iron: 0x2e2d36, mid: 0x413f4a, hi: 0x65626f, edge: 0x9a96a4 };
/** What brass turns as it is heated: straw, bronze, violet, blue. */
const TEMPER = [0xdca850, 0xb4682e, 0x84487e, 0x43509f, 0x6a94dc];
const HORN = [0x6e4a22, 0xb08a4a, 0xdcc692, 0xfff4da];
/** The blue leather under it. */
const H = { lo: 0x16203e, hide: 0x26376a, hi: 0x3f559a };
const STEAM = [0xa9b1c4, 0xd3d9e6, 0xf4f6fb];

/** Plate brass, in broad facets, worn no more than a boiler is. */
const brass = (x, y, z, k = 1) => met(tone(noise(x, y, z, 6.4, 60) > 0.7 ? O.brassMid : O.brass, k));
const iron = (x, y, z, k = 1) => { const n = noise(x, y, z, 4.2, 61); return met(tone(n > 0.78 ? I.mid : n < 0.16 ? I.lo : I.iron, k)); };
/** The fire by how hot it is, 0 dull red to 1 white. */
const fire = (h) => lit(h > 0.86 ? 0xfff2c0 : h > 0.62 ? 0xffd060 : h > 0.4 ? 0xff9a2c : h > 0.18 ? 0xe85a14 : 0x9a2c0a);
/** A bed of coals: lumps, hotter in the middle of the bed (`h`) and dark between. */
const coals = (x, y, z, h = 0.6) => { const n = noise(x + z * 0.4, y, z, 1.9, 62); return n < 0.14 ? 0x3a1408 : fire(h * 0.7 + n * 0.42 - 0.06); };
/** Boiler plate that has been hot: `h` from 0, cold brass, to 1, blue. */
const boiler = (x, y, z, h = 0, k = 1) => (h < 0.12 ? brass(x, y, z, k) : met(tone(TEMPER[h < 0.3 ? 0 : h < 0.46 ? 1 : h < 0.64 ? 2 : h < 0.86 ? 3 : 4], k)));
const leather = (u, z, seed = 0, k = 1) => { const n = noise(u, z, seed, 4.6, 63); return tone(n > 0.8 ? blend(H.hide, H.hi, 0.5) : n < 0.14 ? H.lo : H.hide, step(k)); };
/** A roll of bright brass, dark along its foot. */
const lip = (v, w = 1.2) => met(v < w * 0.3 ? O.brassLo : O.brassHi);
/** A bolt head, six-sided, standing out along `to`. */
const bolt = (f, x, y, z, r, to, { thick = 0.9, col = [O.brassLo, O.brassMid, O.brassHi] } = {}) => plate(f, x, y, z, r * 1.16, thick, to, (u, v, q, d, a) => {
  const w = TAU / 6, e = d * cos(wrapT(a, w) - w / 2) / r;
  return e > 1 ? null : met(e > 0.8 ? col[2] : q > 0.4 && e < 0.34 ? col[0] : col[1]);
});

/** A pressure gauge facing `to`: cream, marked three quarters of the way round, the needle well over in the red. */
const pressure = (f, x, y, z, r, to, thick = 1.4) => {
  const k = to[0] + to[1] > 0 ? 1 : -1, side = to[0] ? k : -k;
  plate(f, x, y, z, r, thick, to, (u, v, q, d) => {
    if (d > r * 0.82) return met(d > r * 0.93 ? O.brass : O.brassHi);
    if (q * 1 < -0.2) return met(O.brassLo);
    if (d < r * 0.15) return met(I.iron);
    // From the top, clockwise as it is read.
    const a = atan2(u * side, v), n = a - 1.72;
    if (abs(sin(n)) * d < max(0.5, r * 0.065) && cos(n) > 0 && d < r * 0.68) return I.lo;
    if (d > r * 0.52 && d < r * 0.76) { if (a > 1.3 && a < 2.4) return 0xc8281c; if (abs(a) < 2.4 && abs(wrapT(a / 0.52 + 0.5, 1) - 0.5) * 0.52 * d < max(0.36, r * 0.05)) return I.lo; }
    return d > r * 0.74 ? O.creamLo : O.creamHi;
  });
};
/** Pipe along points, hooped in brass every so often. */
const hosed = (f, pts, r, hoops, col = [O.copperLo, O.copper, O.copperHi]) => f.tube(pts, (t) => (wrapT(t * hoops + 0.5, 1) < 0.16 ? r + 0.6 : r), (t, q, x, y, z, side) => (wrapT(t * hoops + 0.5, 1) < 0.16 ? met(O.brassHi) : met(side > 0 ? col[2] : col[1])));

/** Runs paint(t, d, r) down a cone from `a` to `b`, R(t) across. */
function cone(f, a, b, R, paint) {
  const v = b.map((q, i) => q - a[i]), vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  let m = 0;
  for (let i = 0; i <= 12; i++) m = max(m, R(i / 12));
  const lo = a.map((q, i) => min(q, b[i]) - m), hi = a.map((q, i) => max(q, b[i]) + m);
  f.fill(...lo, ...hi, (x, y, z) => {
    const q = [x - a[0], y - a[1], z - a[2]];
    const t = (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) / vv;
    if (t < 0 || t > 1) return null;
    const d = hypot(q[0] - v[0] * t, q[1] - v[1] * t, q[2] - v[2] * t), r = R(t);
    return d > r ? null : paint(t, d, r, x, y, z);
  });
}
/** A chimney's bell: tempered to the lip, open, with the glow of the furnace down it. */
const funnel = (f, a, b, r0, r1) => cone(f, a, b, (t) => (t > 0.86 ? r1 + 0.7 : t < 0.08 ? r0 + 0.8 : lerp(r0, r1, ease(0.05, 1, t))), (t, d, r) => {
  if (d < r - 1.5) return t > 0.62 ? 0 : t > 0.5 ? fire(0.95 - (d / r) * 0.7) : I.lo;
  if (t > 0.86 || t < 0.08) return met(t > 0.9 || t < 0.05 ? O.brassHi : O.brass);
  if (d < r - 0.8) return I.lo;
  return boiler(0, 0, 0, 0.2 + t * 0.92);
});
/** A curl of steam along points: billows, whiter where they are thick. */
const steam = (f, pts, r) => f.tube(pts, (t) => prof([0, r * 0.5], [0.45, r], [0.8, r * 0.8], [1, r * 0.3])(t) * (1 + 0.24 * sin(t * 19)), (t, q, x, y, z) => STEAM[q > 0.86 && noise(x, y, z, 1.8, 64) > 0.5 ? 0 : t < 0.7 ? 2 : 1]);
/** One of his horns along points: shod in black iron at the root, hooped in brass, ivory to the tip. */
const hornOf = (f, pts, r, shoe = 0.42) => {
  const hoop = (t) => t > 0.1 && t < shoe + 0.03 && wrapT(t / shoe * 3 + 0.3, 1) < 0.3;
  f.tube(pts, (t) => prof([0, r], [0.4, r * 0.86], [0.75, r * 0.52], [1, 0.36])(t) + (hoop(t) ? 0.62 : 0), (t, q, x, y, z, side) => {
    if (hoop(t)) return met(O.brassHi);
    if (t < shoe) return iron(x, y, z, side > 0 ? 1.12 : 0.95);
    const s = (t - shoe) / (1 - shoe);
    const c = s < 0.16 ? HORN[0] : s < 0.36 ? HORN[1] : s < 0.72 ? HORN[2] : HORN[3];
    return tone(c, side > 0 ? 1.04 : 0.94);
  });
};
/** Where on a round belly the furnace has coloured the plate: `d` out from the edge of the door. */
const HEAT = (d) => (d < 1.4 ? 0.95 : d < 3 ? 0.76 : d < 4.8 ? 0.55 : d < 6.6 ? 0.4 : d < 8.8 ? 0.2 : 0);

/* ------------------------------ Bullbrass Plate ------------------------------ */

const plateSuit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-42, 42], [-35, 20], [-7, 51]);
    // The skull of it: boiler plate in gores, riveted to a hoop at the brow and a strap over the crown.
    dome(f, 0, 14, 29.6, 13.8, 14, 14.8, (p) => {
      const ax = abs(p.x);
      if (p.z < 1.6) return lip(p.z, 1.6);
      if (abs(p.z - 15.4) < 1.6) return met(abs(p.z - 15.4) > 1.1 ? I.lo : I.mid);
      if (ax < 2.8 && p.z > 15) return met(ax > 2.2 ? O.brassLo : TEMPER[1]);
      const a = atan2(p.x, -p.y);
      if (p.z > 15) return wrapT(a * 1.2732 + 0.5, 1) < 0.05 ? met(O.brassLo) : brass(a * 9, 2, p.z);
      return wrapT(p.z, 5) < 0.6 ? met(O.brassLo) : brass(p.u, 1, p.z, 0.94);
    }, { core: I.lo, flare: (z) => (z < 5 ? (5 - z) * 0.02 : 0) });
    // The gorget it locks to: two rolls of iron.
    trunk(f, -6, 0.6, (z) => 12.8 - z * 0.3, (z) => 13.4 - z * 0.3, (z) => 13.6 - z * 0.3, (p) => (wrapT(p.z + 6, 3.2) > 2.2 ? met(I.hi) : wrapT(p.z + 6, 3.2) < 0.7 ? met(I.lo) : iron(p.u, 0, p.z, 1.1)), { core: I.lo, inner: 3 });

    // The muzzle: down and out from the brow, a strap the colour of heat along the bridge, the nose of black iron.
    const A = [-6, 17.4], D = [-0.805, -0.593], N = [-0.593, 0.805], L = 24.6;
    const W = prof([0, 9.4], [8, 8.2], [15, 6.6], [20, 7.2], [L, 6]), Up = prof([0, 6.2], [9, 5.6], [17, 4.9], [L, 4]);
    f.fill(-11, -31, -6, 11, 2, 26, (x, y, z) => {
      const dy = y - A[0], dz = z - A[1], s = dy * D[0] + dz * D[1], v = dy * N[0] + dz * N[1];
      if (s < -2 || s > L) return null;
      const end = s > L - 5 ? Math.sqrt(1 - ((s - L + 5) / 5.4) ** 2) : 1;
      const w = W(s) * end, h = (v > 0 ? Up(s) : Up(s) * 1.34) * end;
      const q = ((abs(x) / w) ** 2.8 + (abs(v) / h) ** 2.8) ** (1 / 2.8);
      if (q > 1) return null;
      const d = (1 - q) * min(w, h), ax = abs(x);
      if (d > 2) return I.lo;
      if (s > 16.4) {
        // Two nostrils with the fire behind them.
        const n = hypot((ax - 3.3) / 1.9, (v - 0.4 - ax * 0.12) / 1.5);
        if (s > 20 && n < 1) return d < 1.1 ? 0 : fire(1 - n * 0.6);
        if (s > 20 && n < 1.5) return met(O.brassHi);
        return s < 17.6 ? met(O.brassHi) : iron(x, y, z, 1.1);
      }
      // The jaw parts from the muzzle along the side.
      if (v < -1.2 && v > -2.3 && ax > w * 0.5) return I.lo;
      if (v > 0 && ax < 2.8 - s * 0.03) return met(ax > 2.1 - s * 0.03 ? O.brassLo : TEMPER[s > 13 ? 2 : 1]);
      return s < 1 ? met(O.brassLo) : boiler(x, y, z, s > 13.8 ? 0.35 : s > 11.6 ? 0.2 : 0, v < -2 ? 0.92 : 1.04);
    });
    for (const s of [3, 7.4, 11.8]) for (const k of [-1, 1]) { const v = Up(s) - 0.6; rivet(f, k * 3.8, A[0] + D[0] * s + N[0] * v, A[1] + D[1] * s + N[1] * v, 0.95); }
    for (const [y, z] of [[-11.4, 20.6], [-6.4, 26.4], [1, 29.4], [9, 26.2]]) rivet(f, 0, y, z, 1.15, O.brassWhite, O.brassHi);

    // The ring through the nose of it.
    const loop = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU; loop.push([sin(a) * 4.6, -26.8 - cos(a) * 0.5, -1.8 + cos(a) * 4.6]); }
    f.tube(loop, 1.15, (t, q, x, y, z, side) => met(side > 0 ? O.brassWhite : O.brassHi), { curve: false });

    for (const k of [-1, 1]) {
      // An eye with the furnace behind it, under a brow like a girder.
      f.orb(k * 10, -11, 12.6, 3.9, 3.4, 3.4, met(I.lo));
      f.orb(k * 10.2, -11.7, 12.6, 2.8, 3.4, 2, (dx, dy, dz) => fire(1 - hypot(dx, dz) * 0.62));
      f.tube([[k * 3.4, -14.6, 19], [k * 9, -14.4, 17.2], [k * 14, -9, 15.2], [k * 15, -3.4, 14.4]], prof([0, 1.5], [0.5, 2.1], [1, 1.3]), (t, q, x, y, z, side) => met(q > 0.5 && side * k > 0 ? O.brassHi : O.brassMid));
      // The hinge of the jaw.
      bolt(f, k * 14, -3, 6.4, 3, [k, 0, 0], { thick: 1.4 });
      // Ears of brass, lying out under the horns.
      f.blade({ path: [[k * 12, 14], [k * 18.6, 12.6], [k * 25.6, 8]], l: prof([0, 1.6], [0.45, 3.2], [1, 0]), r: prof([0, 1.6], [0.45, 3.2], [1, 0]), h: 1.2, bevel: 1.4, cy: 3 }, (p) => met(p.d < 0.8 ? O.brassHi : abs(p.s) < 0.9 && p.t > 0.12 ? TEMPER[1] : O.brass));
      // His horns, out and up from the temples.
      plate(f, k * 13.2, 0.4, 19.4, 6.2, 2, [k, 0, 0], (u, v, q, d) => met(d > 4.8 ? (q > 0 ? O.brassHi : O.brass) : I.mid));
      hornOf(f, [[k * 12, 0.4, 19.4], [k * 20, 0.6, 18.8], [k * 29, -1, 21.4], [k * 35.6, -3.6, 29], [k * 36.4, -6, 39], [k * 32.4, -7.6, 49]], 4.5);
      // Breath: two jets, down and away.
      f.tube([[k * 3.4, -25.6, 3.2], [k * 7, -29.4, 0.4], [k * 12, -32, -4.4]], (t) => lerp(0.55, 2.5, t ** 1.3) + 0.45 * t * sin(t * 24), (t, q, x, y, z) => STEAM[t < 0.4 ? 2 : noise(x, y, z, 2.6, 64) > 0.62 ? 0 : 1]);
    }
    // Rivets round the hoop at the brow.
    for (let i = 0; i < 9; i++) { const a = -2.62 + (i / 8) * 2.1 * 2.5; const x = sin(a) * 14.1, y = -cos(a) * 14.4; if (y > -9) rivet(f, x, y + 0.2, 15.4, 1.05); }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, [-28, 28], [-29, 36], [-19, 68]);
    const wide = prof([0, 16.8], [8, 17], [17, 19], [27, 18.6], [34, 17.4], [39, 13.4]), fore = prof([0, 15.4], [7, 16.2], [16, 22], [23, 20.8], [31, 16.8], [36, 13.6], [39, 11.4]);
    const skin = (x, z) => -fore(z) * max(0, 1 - (abs(x) / wide(z)) ** 2.4) ** (1 / 2.4);
    // The door in the middle of him: square below, round above. How far (x, z) is inside it.
    const door = (x, z) => { const ax = abs(x); return z < 18 ? min(6.6 - ax, z - 10.4) : 6.6 - hypot(ax, z - 18); };
    trunk(f, 0, 39, wide, fore, prof([0, 15], [9, 14.4], [24, 15.8], [34, 14.6], [39, 11.4]), (p) => {
      const ax = abs(p.u), z = p.z;
      if (z < 8.4) return z < 1.1 || z > 7.3 ? met(O.brassHi) : iron(p.u, 3, z);
      if (z > 37.4) return met(O.brassHi);
      // Hoops round the drum, and a seam at each side.
      if (abs(z - 9.6) < 0.6 || abs(z - 32.6) < 0.5 || abs(z - 28.8) < 0.5) return met(O.brassLo);
      if (z > 28.8 && z < 32.6) return iron(p.u, 5, z, 1.12);
      if (abs(ax - 17.4) < 2) return abs(ax - 17.4) > 1.5 ? met(O.brassLo) : met(O.brass);
      if (!p.front) return ax < 0.5 ? met(O.brassLo) : boiler(p.u, 7, z, z > 24 && ax > 6 && ax < 16 ? 0.2 : 0);
      // Heat goes up: the colours stand higher over the door than under it.
      const e = -door(p.x, 17 + (z - 17) * (z > 17 ? 0.74 : 1.2)) - 1.6;
      return boiler(p.u, 9, z, HEAT(e + sin(p.u * 0.5 + 1) * 0.5), z > 32 ? 1.04 : 1);
    }, { core: I.lo, pow: 2.4 });
    // The door: a frame of iron, five bars, and what is behind them.
    f.fill(-10, -26, 7, 10, -8, 28, (x, y, z) => {
      const d = door(x, z), s = skin(x, z), o = s - y;
      if (d < -2 || o > 2 || o < -5) return null;
      if (d < 0) return o < -1 ? undefined : met(d > -0.5 || d < -1.5 ? I.lo : o > 1 ? I.hi : I.mid);
      const bar = abs(wrapT(x + 1.65, 3.3) - 1.65) < 0.62 || abs(z - 17.6) < 0.62;
      if (o > 1.2) return null;
      if (bar && o > -0.8) return met(o > 0.4 ? I.hi : I.iron);
      return o > -2.4 ? 0 : coals(x, y, z, 1 - hypot(x / 8, (z - 14.4) / 9));
    });
    for (const z of [12.4, 20.4]) f.block(-9.4, skin(-9.4, z) - 0.8, z, 2.2, 1.6, 1.2, (x, y, q, e) => met(e < 0.5 ? O.brassHi : O.brass), 0.8);
    f.tube([[8, skin(8, 16) - 0.4, 16.4], [9.4, skin(9, 16) - 3, 16.2], [10.4, skin(10, 14) - 2.4, 12.6]], 1.05, (t) => met(t > 0.86 ? O.brassWhite : O.brassHi));
    // Rivets, standing proud, round both hoops and up the seams.
    for (const k of [-1, 1]) {
      for (const x of [3.6, 9.6, 14.4]) rivet(f, k * x, skin(x, 30.6) + 0.2, 30.6, 1.35);
      for (const z of [13, 19.4, 25.6]) rivet(f, k * (wide(z) - 1.4), -8.6, z, 1.25);
      for (const x of [4.4, 12]) rivet(f, k * x, skin(x, 11.4) + 0.2, 11.4, 1.1);
      // A pipe from the furnace, up the breast and over the shoulder; behind it turns up into a chimney.
      bolt(f, k * 10, skin(10, 22) - 0.6, 22, 3.5, [0, -1, 0], { thick: 1.5 });
      hosed(f, [[k * 10, -17, 22], [k * 10, -21.4, 24.4], [k * 9.8, -20.6, 31], [k * 10.4, -17, 37], [k * 12.6, -10, 42.4], [k * 14, -1, 43.8], [k * 14.6, 10, 42.6], [k * 15, 17.4, 40.4]], 2.1, 6);
      f.tube([[k * 13.6, 13, 28], [k * 15, 18, 33], [k * 15.4, 20.4, 42], [k * 16.8, 22.6, 51]], 3.5, (t, q, x, y, z) => (wrapT(t * 3.4 + 0.12, 1) < 0.2 ? met(O.brassHi) : iron(x, y, z, 1.1)));
      funnel(f, [k * 16.6, 22.2, 49.6], [k * 20, 28.6, 64.6], 3.7, 6);
    }
    // A collar of iron to the chin, rolled in brass.
    f.lathe(34, 43.6, prof([34, 13.6], [38, 11.6], [43.6, 10.9]), (z, a, q) => (q < 0.74 ? null : z > 42.2 ? met(O.brassHi) : wrapT(a * 1.2732, 1) < 0.1 ? met(I.lo) : iron(a * 11, 0, z, 1.06)));
    // The skirt: a lame of boiler plate over straps of blue leather shod in brass.
    trunk(f, -17, 1, (z) => 17 - z * 0.13, (z) => 15.4 - z * 0.14, (z) => 15.2 - z * 0.12, (p) => {
      const w = 6.1, n = Math.floor((p.u + w / 2) / w), q = abs(wrapT(p.u + w / 2, w) - w / 2);
      if (q > w / 2 - 0.4) return null;
      const foot = -15.6 + (n & 1) * 1.5;
      if (p.z < foot) return null;
      if (p.z < foot + 3) return p.z < foot + 0.8 || q > w / 2 - 1.1 ? met(O.brassHi) : met(O.brass);
      return q > w / 2 - 1 ? H.hi : leather(p.u, p.z, 2);
    }, { inner: 1.4 });
    trunk(f, -7.4, 1.6, (z) => 18.2 - z * 0.16, (z) => 16.8 - z * 0.16, (z) => 16.2 - z * 0.14, (p) => {
      const g = abs(wrapT(p.u + 6.5, 13) - 6.5);
      if (g > 6.1) return null;
      return p.z < -6.2 || g > 5.2 ? met(p.z < -6.8 ? O.brassLo : O.brassHi) : boiler(p.u, 11, p.z, 0, 1.02);
    }, { inner: 1.8 });
    // The buckle has his face on it.
    f.fill(-6, -24, -7, 6, -14, 8, (x, y, z) => {
      const ax = abs(x), v = (7 - z) / 13, w = v < 0.62 ? lerp(5.2, 3, v / 0.62) : lerp(3, 3.6, (v - 0.62) / 0.38), out = -18.8 - sin(min(1, v * 1.15) * 2.6) * 2.4;
      if (v < 0 || v > 1 || ax > w || y < out + (ax / w) ** 3 * 2) return null;
      if (hypot((ax - 3.1) / 1.1, (z - 3) / 0.9) < 1) return fire(0.7);
      return v > 0.68 ? (hypot(ax - 1.7, z + 4.2) < 0.75 ? fire(0.35) : iron(x, y, z, 1.25)) : ax < 1.1 ? met(TEMPER[1]) : ax > w - 0.9 ? met(O.brassHi) : met(O.brassMid);
    });
    for (const k of [-1, 1]) f.tube([[k * 4, -19, 4.6], [k * 9, -20.6, 3.4], [k * 12.4, -20, 6], [k * 12.8, -19, 10.4]], [1.7, 0.45], (t) => (t < 0.24 ? met(I.mid) : t < 0.36 ? met(O.brassHi) : HORN[t > 0.75 ? 3 : 2]));
    const nose = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; nose.push([sin(a) * 2.7, -20.6, -6.8 + cos(a) * 2.7]); }
    f.tube(nose, 0.85, met(O.brassWhite), { curve: false });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 20, [10, 30], [8, 60]);
    // A drum of copper across the shoulder blades, and his rank of steam whistles standing on it.
    f.tube([[-12.6, 18.6, 25], [12.6, 18.6, 25]], 5.6, (t, q, x, y, z) => { const v = abs(x); return v > 11.6 ? met(O.brassHi) : abs(v - 4.6) < 0.8 ? met(O.brassMid) : met(q > 0.9 && z > 27 ? O.copperHi : O.copper); });
    for (const [x, h] of [[0, 23], [-4.6, 18.6], [4.6, 18.6], [-9, 14], [9, 14]]) {
      const top = 28 + h;
      f.lathe(28, top, 1.75, (z, a, q) => (z > top - 1.2 || z < 31 ? met(O.brassHi) : z > top - 6 && z < top - 3.6 && sin(a) > 0.2 ? I.lo : met(z > top - 3.6 ? O.brass : abs(z - 35) < 0.7 ? O.brassMid : O.copperHi)), { cx: x, cy: 19 });
      f.orb(x, 19, top + 0.6, 1.2, 1.2, 1.4, met(O.brassWhite));
    }
    pressure(f, 0, 23.8, 24.6, 5, [0, 1, 0]);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 27], [-21, 23], [-18, 26]);
    // Blue leather down the arm, a lame of plate, then the hump.
    f.lathe(-17, -5, prof([-17, 11.4], [-5, 12.6]), (z, a, q, x) => (x < -9 ? null : z < -15.8 ? met(O.brassHi) : leather(a * 11, z, 3)), { cx: 1, cy: 1 });
    f.lathe(-11.4, -1, prof([-11.4, 15.6], [-1, 14.8]), (z, a, q, x) => (x < -8 || q < 0.84 ? null : z < -10.2 ? met(z < -10.9 ? O.brassLo : O.brassHi) : wrapT(a * 1.2732 + 0.5, 1) < 0.06 ? met(O.brassLo) : brass(a * 12, 4, z)), { cx: 1, cy: 1 });
    f.orb(2.6, 0.8, 1.4, 18.4, 17.6, 17.4, (dx, dy, dz, x, y, z) => {
      if (z < -4.6 || x < -8.6) return null;
      if (z < -3) return met(z < -4 ? O.brassLo : O.brassHi);
      if (z < 0.4) return z > -0.2 || z < -2.6 ? met(I.lo) : iron(x, y, z, 1.12);
      const a = atan2(dy, dx), r = hypot(dx, dy);
      if (r < 0.3) return met(r > 0.24 ? O.brassLo : I.mid);
      if (abs(wrapT(a * 0.9549 + 0.5, 1) - 0.5) * r < 0.03) return met(O.brassLo);
      return boiler(a * 12, 3, z, dz > 0.86 ? 0.36 : dz > 0.74 ? 0.2 : 0);
    }, 2.3);
    for (let i = 0; i < 9; i++) { const a = -1.9 + i * 0.475; if (abs(a) > 0.5) rivet(f, 2.6 + cos(a) * 17.4, 0.8 + sin(a) * 16.8, -1.2, 1.3); }
    bolt(f, 2.6, 0.8, 18.6, 3, [0, 0, 1], { thick: 1.4 });
    // The wheel his leg turned on, and a gauge let into the middle of it.
    cog(f, 19.6, 0.8, 5.6, 9.6, { to: [1, 0, 0], thick: 2.2, teeth: 16, spokes: 0, hub: 0.2 });
    pressure(f, 21.8, 0.8, 5.6, 6.6, [1, 0, 0]);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-14, 19], [-13, 16], [-17, 11]);
    // A sleeve of iron between two brass collars.
    f.lathe(-15, 0.6, prof([-15, 10.8], [-12.4, 10.4], [-11.6, 9.2], [-3, 9.8], [-2.4, 11], [0.6, 10.6]), (z, a, q) => {
      if (z < -12 || z > -2.6) return met(abs(z + 13.4) < 0.5 || abs(z + 1) < 0.5 ? O.brassMid : z < -14.4 || (z > -2.6 && z < -2) ? O.brassLo : O.brassHi);
      return wrapT(a * 1.2732 + 0.5, 1) < 0.09 ? met(I.lo) : iron(a * 9, 2, z, 1.08);
    }, { cy: 1 });
    // The cop at the elbow turns on a wheel.
    f.orb(0.6, 3, 2, 10, 9.6, 7.4, (dx, dy, dz, x, y, z) => (abs(dz) > 0.84 ? met(O.brassHi) : brass(atan2(dy, dx) * 9, 5, z)), 2.4);
    cog(f, 11.6, 2, 2.4, 6.4, { to: [1, 0, 0], thick: 1.3, teeth: 11, spokes: 0, hub: 0.34 });
    // The piston: a cylinder of copper, a bright rod out of it, pinned at the wrist.
    f.tube([[13.6, 1.6, 2.4], [13.2, 1.2, -6.4]], 2.7, (t, q, x, y, z, side) => (t > 0.84 || t < 0.12 ? met(O.brassHi) : met(side > 0 ? O.copperHi : O.copper)), { curve: false });
    f.tube([[13.2, 1.2, -6], [12.4, 1, -13]], 1.2, met(O.steelHi), { curve: false });
    f.orb(12, 1, -13.2, 2.4, 2.4, 2, (dx, dy, dz) => met(dx > 0.4 ? O.brassHi : O.brassMid));
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, [-10, 13], [-17, 3]);
    // Iron fingers in lames, a bolt head for every knuckle.
    fingers(f, (t, i) => { const j = wrapT(t * 5 + 0.2, 1); return j < 0.16 ? met(I.lo) : j > 0.8 ? met(O.brass) : met(i & 1 ? I.iron : I.mid); });
    f.lathe(-7.4, 0.6, prof([-7.4, 7.6], [-4, 8.8], [0.6, 8.8]), (z, a, q, x) => (x < 1.4 ? null : z > -0.8 ? met(O.brassHi) : brass(x, a * 8, z, 1.04)), { cy: 1 });
    for (let i = 0; i < 4; i++) bolt(f, 11.6, -5.2 + i * 4.3, -5.6, 1.7, [1, 0, 0], { thick: 1 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-14, 19], [-19, 14], [-31, 4]);
    f.lathe(-29, -2, prof([-29, 10], [-2, 11]), (z, a) => (abs(wrapT(a * 1.6 + 0.2, 1) - 0.5) < 0.04 ? H.lo : leather(a * 10, z, 4)), { cx: 1, cy: 0.8 });
    // Two plates of boiler brass bent round the front and the outside of it, bolted at the corners.
    const bent = (z0, z1, r, a0, a1, heat) => {
      f.fill(-14, -18, z0, 18, 13, z1, (x, y, z) => {
        const a = atan2(y - 0.8, x - 1), d = hypot(x - 1, y - 0.8), R = r + (z - z0) * 0.02;
        if (z < z0 || z > z1 || a < a0 || a > a1 || d > R || d < R - 1.9) return null;
        const e = min(z - z0, z1 - z, (a - a0) * R, (a1 - a) * R);
        return e < 1.1 ? met(e < 0.5 ? O.brassLo : O.brassHi) : boiler(a * 12, 6, z, heat(z));
      });
      for (const a of [a0 + 0.2, a1 - 0.2]) for (const z of [z0 + 2.6, z1 - 2.6]) rivet(f, 1 + cos(a) * r, 0.8 + sin(a) * r, z, 1.45);
    };
    for (const z of [-22, -11.6]) {
      f.lathe(z - 1.7, z + 1.7, 11.8, (q, a) => (abs(q - z) > 1.1 ? met(I.lo) : met(I.mid)), { cx: 1, cy: 0.8 });
      f.block(4.4, 12, z, 2.4, 1.6, 2.6, (x, y, q, e) => (e < 1 ? met(O.brassHi) : met(I.lo)), 0.6);
    }
    bent(-27, -8, 13, -2.3, 0.5, (z) => (z < -23 ? 0.36 : z < -20 ? 0.2 : 0));
    bent(-12.6, 2, 14.8, -2.1, 0.64, () => 0);
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 17], [-21, 13], [-24, 12]);
    // The greave: a barrel of plate, an iron cuff at the foot of it.
    f.lathe(-23.4, -4, prof([-23.4, 10.6], [-18.6, 10.2], [-17.8, 9.8], [-9, 11], [-4, 10.4]), (z, a, q, x, y) => {
      if (z < -18.4) return z < -22.4 || z > -19.4 ? met(O.brassHi) : iron(x, y, z, 1.08);
      if (z > -5.2) return met(O.brassHi);
      const s = abs(wrapT(a * 0.6366 + 0.5, 1) - 0.5) / 0.6366 * 10;
      return s < 1.6 ? met(s > 1.1 ? O.brassLo : TEMPER[1]) : brass(a * 10, 3, z);
    }, { cx: 1, cy: 0.8 });
    for (const z of [-8, -12, -16]) rivet(f, 1, -10, z, 1);
    f.orb(1, -3.6, 1.4, 9.6, 8.6, 8.6, (dx, dy, dz, x, y, z) => (abs(dz) > 0.84 ? met(O.brassHi) : iron(x, y, z, 1.05)), 2.4);
    // The kneecap: a wheel, with a spoke out.
    plate(f, 1, -13.4, 1.4, 9, 1.5, [0, -1, 0], (u, v, q, d, a) => {
      const w = wrapT((a / TAU) * 14, 1), rim = w < 0.55 ? 9 : 7.8;
      if (d > rim) return null;
      if (d < 2.4) return met(d < 1.2 ? O.brassWhite : O.brassHi);
      if (d < 5.8) {
        const s = wrapT((a / TAU) * 6 + 0.25, 1), n = Math.floor(wrapT(a / TAU + 0.25 / 6, 1) * 6);
        if (n === 1 && d > 3.4 || abs(s - 0.5) * (TAU / 6) * d > 0.8) return null;
        return met(O.brassMid);
      }
      return met(d > 7.8 ? O.brassHi : d < 6.4 || d > 7.3 ? O.brassMid : O.brass);
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-27, 15], [-9, 7]);
    // Blue leather to the ankle and brass lames down the instep.
    f.fill(-9.4, -12, -8, 11.4, 11, 4, (x, y, z) => {
      const u = x - 1, h = y < -4 ? 3 + (y + 4) * 0.34 : 3;
      if (abs(u) > 9.4 || z > h || (y > 4 && ((y - 4) / 6.6) ** 2 + (u / 9.6) ** 2 > 1)) return null;
      if (z < -6.4) return met(I.iron);
      const v = wrapT(-y + 30, 4.4) / 4.4;
      return y > 3 ? iron(x, y, z, 1.05) : v > 0.8 ? met(O.brassHi) : v < 0.14 ? met(O.brassLo) : brass(x, 3, Math.floor(-y / 4.4) * 4);
    });
    // The hoof: two toes of black iron, a gap between them, on a shoe with the nails showing.
    for (const k of [-1, 1]) f.fill(-11, -26, -8.4, 13, -6, 2, (x, y, z) => {
      const u = (x - 1) * k, t = (-6 - y) / 18.6;
      if (u < 0.7 || t < 0 || t > 1) return null;
      const shoe = z < -6.2;
      const w = (shoe ? 11 : 10.6 - (z + 6.2) * 0.32) * Math.sqrt(max(0, 1 - max(0, (t - 0.44) / 0.56) ** 2.4)), h = lerp(1.6, -4.4, t ** 1.3);
      if (u > w || z > h) return null;
      if (shoe) return met(abs(z + 7.2) < 0.55 && wrapT(y, 4) < 1.2 && u > w - 1.2 ? O.brassHi : z > -6.8 ? I.lo : I.hi);
      // Ringed as a hoof is; worn bright along the outer edge and down the cleft.
      if (u > w - 1.1 && h - z < 1.2 || u < 1.6 && h - z < 1) return met(I.hi);
      return wrapT(t * 6, 1) < 0.2 ? met(I.lo) : iron(x, 5, 5, 1.12);
    });
    f.lathe(1.4, 6, prof([1.4, 11.6], [3.4, 12.2], [6, 11]), (z, a) => (z < 2.6 || z > 5 ? met(O.brassHi) : leather(a * 11, z, 5)), { cx: 1 });
    // The two small claws behind, that never touch the ground.
    for (const k of [-1, 1]) f.tube([[1 + k * 4, 9, -1], [1 + k * 5, 12.6, -3], [1 + k * 5, 13.4, -6]], [2.2, 0.6], (t, q, x, y, z) => (t < 0.24 ? met(O.brassHi) : iron(x, y, z, 1.15)));
    return stand(f);
  }]],
};

/* ------------------------------ Korvaus's Hoof ------------------------------ */

const weapons = {
  // His near fore hoof on a riveted pipe: the sole of it is the face of the maul, the ankle still turns.
  korvausmaul() {
    const f = forge({ K: 2, x: [-25, 34], y: 18, z: [-22, 124] });
    const Z = 94;
    // The haft: pipe, collared where the lengths join, bound where the hands go.
    f.lathe(-14, Z - 6, 2.5, (z, a) => (wrapT(z + 1, 9) < 0.7 ? met(O.brassLo) : met(wrapT(a * 0.955 + Math.floor(z / 9) * 0.4, 1) < 0.16 ? O.brassLo : wrapT(z + 1, 9) < 1.7 || wrapT(z + 1, 9) > 8 ? O.brassHi : O.brass)));
    for (const [a, c] of [[-10, 17], [30, 51]]) { f.lathe(a, c, 2.9, wraps.cross(H.hide, H.lo, met(O.brassHi), 5)); ring(f, a, 2.7, O.brassHi, { w: 1.2 }); ring(f, c, 2.7, O.brassHi, { w: 1.2 }); }
    for (const z of [22, 57, 70]) { f.lathe(z - 1.8, z + 1.8, 3.7, (q, a) => (wrapT(a * 0.955, 1) < 0.34 ? met(O.brassHi) : met(I.mid)), { sides: 6 }); }
    f.lathe(-20, -13, prof([-20, 1.6], [-18, 3.8], [-15, 3.8], [-13, 2.6]), (z) => (z < -16.4 ? iron(0, 0, z, 1.2) : met(O.brassHi)));
    // The ankle: iron cheeks either side of a wheel, a pin through all of it.
    f.lathe(Z - 26, Z - 9, prof([Z - 26, 3], [Z - 21, 5.4], [Z - 9, 6.4]), (z, a) => (z < Z - 24.6 || abs(z - Z + 16) < 0.8 ? met(O.brassHi) : wrapT(a * 0.955, 1) < 0.1 ? met(I.lo) : iron(a * 5, 0, z, 1.12)));
    plate(f, -1, 0, Z - 3, 12.6, 7.6, [0, 1, 0], (u, v, q, d) => (d > 11.4 ? met(abs(q) > 0.86 ? I.hi : I.lo) : iron(u, 0, v, 1.1)));
    for (const k of [-1, 1]) {
      cog(f, -1, k * 8.6, Z - 3, 10.6, { to: [0, k, 0], thick: 1.6, teeth: 15, spokes: 5, hub: 0.3, turn: 0.2 });
      bolt(f, -1, k * 10.6, Z - 3, 2.6, [0, k, 0], { thick: 1.6, col: [I.lo, I.hi, O.brassWhite] });
    }
    // The hoof, sole outward. s runs from the pastern to the sole, h across it from the heel to the toe.
    const half = prof([4, 9.6], [12, 12.6], [20, 14.6], [27.4, 16]), toe = prof([4, 9], [12, 14], [20, 18.4], [27.4, 21]), heel = prof([4, 9.4], [14, 13], [27.4, 14.6]);
    f.fill(3, -17, Z - 20, 32, 17, Z + 22, (x, y, z) => {
      const ay = abs(y), dz = z - Z + 1, shoe = x > 26;
      if (x < 4 || x > 31.4) return null;
      const w = half(x) * (shoe ? 1.05 : 1), h = (dz > 0 ? toe(x) : heel(x)) * (shoe ? 1.03 : 1);
      const q = ((ay / w) ** 2.7 + (abs(dz) / h) ** 2.7) ** (1 / 2.7);
      // Cloven: the split runs down from the toe, and across the sole.
      const split = 0.7 + max(0, dz) * 0.09;
      if (q > 1 || (ay < split && dz > -4 - (31 - x) * 0.2 && (x > 14 || dz > 6))) return null;
      const d = (1 - q) * min(w, h);
      if (d > 3 && x < 29.4) return I.lo;
      if (ay < split + 0.9 && dz > -4) return met(I.lo);
      if (shoe) {
        if (x > 30.6) return met(d < 1.2 ? I.edge : d < 4.6 ? I.hi : I.iron);
        return met(x < 26.7 ? I.lo : abs(x - 28.8) < 0.8 && wrapT(atan2(dz, y) * 2.86, 1) < 0.3 ? O.brassHi : I.hi);
      }
      // Ringed as a hoof is, and blue where it was nearest the fire.
      if (x < 5.6) return met(O.brassHi);
      if (x < 7) return met(O.brassLo);
      return wrapT(x, 6.6) < 0.6 ? met(O.brassLo) : boiler(x, y, z, x < 11 ? 0.95 : x < 14.6 ? 0.76 : x < 18 ? 0.55 : x < 21 ? 0.4 : x < 24 ? 0.2 : 0);
    });
    // The gauge in the side of it, well over in the red.
    for (const k of [-1, 1]) pressure(f, 17, k * (half(17) - 0.4), Z + 1, 8.6, [0, k, 0], 1.8);
    // The fetlock: two claws of iron, a relief valve, and steam off it.
    for (const k of [-1, 1]) f.tube([[-10, k * 4.4, Z - 8], [-16.4, k * 5, Z - 11], [-19.6, k * 5, Z - 18]], [3, 0.6], (t, q, x, y, z) => (t < 0.2 ? met(O.brassHi) : iron(x, y, z, 1.2)));
    hosed(f, [[-10, 0, Z + 2], [-16, 0, Z + 4], [-18.4, 0, Z + 10]], 2.3, 2);
    f.lathe(Z + 9, Z + 16, prof([Z + 9, 3.4], [Z + 12, 3.4], [Z + 13, 2.4], [Z + 16, 3.2]), (z) => (z > Z + 15 ? met(O.brassWhite) : z > Z + 12 ? met(O.brass) : met(O.brassHi)), { cx: -18.4 });
    steam(f, [[-18.4, 0, Z + 15], [-17, 0.4, Z + 20], [-20.4, -0.6, Z + 24], [-17.4, 0, Z + 29]], 2.7);
    // Held a little nearer its foot, where the other hand reaches it all the way round a swing.
    const r = f.done({ whole: true, size: (0.015 / 2) * 0.94 });
    return { ...r, oz: r.oz - 5 };
  },
};

/** Korvaus's Nose Ring: a heavy open band, a ball at each end of it, still hot on the inside. */
const korvausring = () => finger((a, r, z) => {
  if (abs(a) < 0.34) return null;
  const e = r + abs(z) * 0.16;
  if (r < 13.4) return fire(0.95 - abs(z) * 0.12 - (13.4 - r) * 0.1);
  if (r < 14.1) return met(TEMPER[3]);
  if (abs(z) > 3.7) return met(r < 15 ? TEMPER[2] : r < 16 ? TEMPER[0] : O.brass);
  // Worn bright where it hung, a groove either side of the crown.
  if (abs(abs(z) - 2.7) < 0.42 && e > 16) return met(O.brassLo);
  return met(abs(z) < 2 && r > 16 ? (abs(a) > 2.4 ? O.brassWhite : O.brassHi) : O.brassMid);
}, (f) => {
  for (const k of [-1, 1]) {
    const x = k * 8.6, y = 17.4;
    f.lathe(-6, 6, (z) => 4.4 * Math.sqrt(max(0.05, 1 - (z / 6.4) ** 2)), met(O.brassLo), { cx: k * 7, cy: 14.4 });
    f.orb(x, y, 0, 7, 7, 7, (dx, dy, dz) => {
      const s = dx * -k * 0.8 - dy * 0.6;
      if (abs(s - 0.52) < 0.07) return met(O.brassLo);
      if (s > 0.59) return met(TEMPER[s > 0.86 ? 3 : 0]);
      return met(dy > 0.62 && dz > 0 ? O.brassWhite : dy > 0.1 ? O.brassHi : O.brassMid);
    });
  }
}, { r0: 12.5, r1: (a, z) => 17.4 - (z / 5) ** 2 * 1.6 - max(0, 0.8 - abs(a)) * 1.4, half: () => 4.7 });

const hideUnder = (x, y) => (y % 6 === 0 ? H.lo : H.hide);
const ironUnder = (x, y) => (y % 5 === 4 ? I.mid : I.iron);
export const bull = {
  regalia: { brassbullset: plateSuit },
  under: { brassbullset: { helm: ironUnder, body: hideUnder, legs: hideUnder, boots: ironUnder } },
  cover: { brassbullset: { skin: hideUnder, belt: (x, y, z, b) => (b ? O.brassHi : I.iron) } },
  weapons,
  rings: { korvausring },
  trails: { korvausmaul: { b: [0, 0, 1.05], t: [0, 0, 1.65], col: 0xff7a20, hot: 0xfff0c0 } },
};
