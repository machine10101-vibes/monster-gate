/**
 * The smithed one-handed hammers: maces, one kind to a metal. Every head is the same from all four sides, so it lands
 * the same whichever way it is turned in the hand. The grip is at the origin, the head runs from z = 24 to 40 with a
 * finial at 42 and the butt ends at -10, in forgeKit.js units, as the fittings, palettes and wraps of forgedMetals.js.
 */
import { shade, hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, prof, line, wraps, ring } from './forgeKit.js';
import { PAL, LEATHER, G } from './forgedMetals.js';

/**
 * Fills what `fn(u, v, z, d, e)` paints between z0 and z1, out to `r`. (u, v) is the place folded into one quarter turn:
 * u out along the nearer axis and v off it; (d, e) is the same between the axes.
 */
const four = (f, z0, z1, r, fn) => f.fill(-r, -r, z0, r, r, z1 - 1e-6, (x, y, z) => {
  const a = Math.abs(x), b = Math.abs(y), u = Math.max(a, b), v = Math.min(a, b);
  return fn(u, v, z, (u + v) * Math.SQRT1_2, (u - v) * Math.SQRT1_2);
});
/** A flange: a plate standing out from the axis to `R(z)`, `w` half thick at the root and ground to an edge. paint(out, z, off). */
const flange = (u, v, z, R, w, paint, bevel = 2) => {
  const out = R(z) - u;
  if (out < 0) return null;
  return v < Math.max(0.24, w * Math.min(1, 0.25 + out / bevel)) ? paint(out, z, v) : null;
};
/** A cut stone on each of four faces: at height z, `at` out from the axis, r wide and rz high. */
const stones = (f, z, at, r, rz, c, { rim = null, glow = false, cut = 4, deep = 1.6 } = {}) => {
  const L = glow ? lit : (q) => q;
  const far = (v, h) => (cut === 4 ? v / r + Math.abs(h) / rz : Math.hypot(v / r, h / rz));
  if (rim) four(f, z - rz - 1, z + rz + 1, at + 1, (u, v, q) => (u > at - deep && u < at + 0.4 && far(v, q - z) < 1.34 + 0.3 / r ? met(far(v, q - z) > 1.24 ? shade(rim, 0.78) : rim) : null));
  four(f, z - rz, z + rz, at + 2.4, (u, v, q) => {
    const d = far(v, q - z);
    if (d > 1 || u < at - deep || u > at + 0.4 + Math.min(1, (1 - d) * 2.2) * 1.1) return null;
    return L(d < 0.4 ? (q > z ? blend(c[1], 0xffffff, 0.6) : c[1]) : q > z + v * 0.6 ? c[0] : c[2]);
  });
};
/** Haft from the hand to the head, with its collars. */
const shaft = (f, P, r, paint, rings = [14.4, 21.6]) => {
  f.lathe(12, 27, r, paint);
  for (const z of rings) ring(f, z, r, P.trimHi, { w: 0.9 });
};
const wood = (c) => (z, ang) => tone(c, 0.92 + Math.sin(ang * 4 + Math.sin(z * 0.22) * 1.2) * 0.13);

const MACES = {
  copper(f, P) {
    // Eight swelling ribs, cast in one piece, with blue-green in the hollows.
    G.grip(f, P, -6, 13, 2.2, wraps.wind(LEATHER.mid, LEATHER.lo, 2.4));
    shaft(f, P, 1.8, wood(0x6e4426));
    const R = prof([24, 2.8], [27, 6.2], [32.6, 8.8], [37.4, 6.6], [40.4, 2.4]);
    four(f, 23.6, 40.6, 9.4, (u, v, z, d, e) => {
      const a = Math.atan2(v, u) / (Math.PI / 4), rib = Math.abs(Math.cos(a * Math.PI)), r = R(z) * (0.8 + 0.2 * rib), q = Math.hypot(u, v) / r;
      void d; void e;
      if (q > 1) return null;
      if (rib < 0.24) return hash3(Math.floor(z), Math.floor(u), 0, 3) > 0.55 ? met(0x5a9c80) : met(P.lo);
      return met(rib > 0.95 ? P.edge : rib > 0.6 ? P.hi : P.base);
    });
    for (const z of [26.2, 38]) four(f, z - 0.7, z + 0.7, 8, (u, v) => { const r = Math.hypot(u, v) / R(z); return r < 0.94 ? met(r > 0.8 ? P.trimHi : P.trim) : null; });
    stones(f, 32.2, 7.9, 1.5, 1.5, [P.acc, P.accHi, shade(P.acc, 0.66)], { rim: P.edge, cut: 0 });
    f.lathe(39.6, 42.4, prof([39.6, 2.4], [40.6, 1.3], [41.4, 1.7], [42.4, 0.5]), (z) => met(z > 41 ? P.edge : P.trim));
    f.lathe(-10, -5.6, prof([-10, 1.4], [-8.6, 3.1], [-6.6, 2.8], [-5.6, 2]), (z, ang) => met(((ang / Math.PI) * 4 % 1 + 1) % 1 < 0.24 ? P.trimLo : z < -9.2 ? P.edge : P.trimHi));
  },
  iron(f, P) {
    // Plain work: four thick plates, four thin, and a brass band to hold them.
    G.grip(f, P, -6, 13, 2.2, wraps.cross(LEATHER.hi, LEATHER.lo, met(P.acc), 5));
    shaft(f, P, 1.8, (z) => met(z % 3 < 0.5 ? P.trimLo : P.trim));
    f.lathe(23.4, 41, prof([23.4, 2.2], [25, 3.4], [39, 3.4], [41, 2]), (z) => met(z > 30.6 && z < 33.4 ? P.acc : P.trim));
    const big = line([24.4, 4], [27.4, 9], [36.6, 9], [39.8, 4]), small = line([25.4, 3.4], [28, 7], [36, 7], [38.6, 3.4]);
    four(f, 24, 40, 9.4, (u, v, z, d, e) => {
      const plate = (o, h, off) => met(o < 0.5 ? P.edge : o < 1.7 ? P.hi : Math.abs(h - 32) < 0.35 || Math.abs(o - 2.6) < 0.22 ? P.lo : off > 0.6 ? P.base : shade(P.base, 0.9));
      return flange(u, v, z, big, 1.25, plate, 2.2) ?? flange(d, e, z, small, 0.85, plate, 1.8);
    });
    four(f, 30.8, 33.2, 6, (u, v, z) => (Math.hypot(u, v) < 4.6 ? met(Math.abs(z - 32) > 0.8 ? P.accHi : P.acc) : null));
    stones(f, 32, 6.6, 1, 1, [P.acc, P.accHi, shade(P.acc, 0.7)], { cut: 0, deep: 6 });
    f.lathe(40.4, 42.4, prof([40.4, 2], [41.4, 1.5], [42.4, 0.6]), (z) => met(z > 41.6 ? P.edge : P.trimHi), { sides: 8 });
    f.lathe(-10, -5.6, prof([-10, 2.4], [-9.2, 3.1], [-7, 3.1], [-5.6, 2]), (z) => met(Math.abs(z + 8.2) < 0.45 ? P.trimLo : z < -9.2 ? P.acc : P.trimHi), { sides: 8 });
  },
  steel(f, P) {
    // A knight's flanged mace: eight pierced blades, each drawn out to a cusp.
    G.grip(f, P, -6, 13, 2.05, wraps.cross(P.acc, shade(P.acc, 0.45), met(P.edge), 4.6));
    shaft(f, P, 1.7, (z, ang) => met(((ang / Math.PI) * 4 + z * 0.12) % 1 < 0.25 && ((ang / Math.PI) * 4 + z * 0.12) % 1 > 0 ? P.trimLo : P.trimHi));
    f.lathe(23.4, 41, prof([23.4, 2], [25, 2.8], [39, 2.6], [41, 1.6]), (z) => met(Math.abs(z % 4) < 0.6 ? P.trimLo : P.trim));
    const R = line([24.2, 2.6], [27.6, 5.6], [30.4, 6.2], [32.4, 9.7], [34, 6.8], [37.4, 5], [40.2, 2.2]);
    const blade = (o, z, off) => {
      const u = R(z) - o;
      if (Math.hypot((u - 4.5) * 1.1, (z - 29.2) * 0.62) < 1.05 || Math.hypot((u - 4.4) * 1.1, (z - 35) * 0.62) < 0.9) return null;
      if (Math.hypot((u - 4.5) * 1.1, (z - 29.2) * 0.62) < 1.5 || Math.hypot((u - 4.4) * 1.1, (z - 35) * 0.62) < 1.35) return met(P.edge);
      return met(o < 0.42 ? P.edge : o < 1.3 ? P.hi : off > 0.4 ? P.base : P.trim);
    };
    four(f, 24, 40.4, 10, (u, v, z, d, e) => flange(u, v, z, R, 0.75, blade, 1.8) ?? flange(d, e, z, R, 0.75, blade, 1.8));
    for (const z of [24, 40]) four(f, z - 0.6, z + 0.6, 4, (u, v) => (Math.hypot(u, v) < 3 ? met(P.edge) : null));
    f.lathe(40.4, 43, prof([40.4, 1.6], [41.4, 1.9], [43, 0.2]), (z) => met(z > 41.6 ? P.edge : P.trimHi), { sides: 4 });
    f.lathe(-10, -5.6, prof([-10, 0.9], [-9, 2.2], [-7.4, 2.9], [-5.6, 1.9]), (z, ang) => met(((ang / Math.PI) * 5 % 1 + 1) % 1 < 0.3 ? P.trimLo : z < -9.3 ? P.edge : P.trimHi));
  },
  mithril(f, P) {
    // Four leaves closed round a bud of crystal.
    const C = [P.acc, P.accHi, 0x0c5cb8];
    G.grip(f, P, -6, 13, 2, wraps.wire(0x2c5688, P.trimHi, 4.6, 5));
    shaft(f, P, 1.6, (z, ang) => met(((ang / Math.PI) * 2 + z * 0.16 + 9) % 1 < 0.3 ? P.trimLo : P.trimHi));
    f.lathe(25, 40, prof([25, 1.8], [28.6, 3.8], [33, 4.4], [37.6, 3], [40, 1.2]), (z, ang, q) => { const k = Math.floor(((ang / Math.PI + 1) * 4)) & 1; void q; return z % 4.2 < 0.5 ? C[1] : k ? C[0] : C[2]; }, { sides: 8 });
    const leaf = prof([24, 3], [27.4, 6.4], [32, 9], [36, 7.4], [40.4, 2.2]), inner = prof([24, 1.2], [27.6, 3.6], [32, 5.8], [36.4, 4.8], [40.4, 0]);
    four(f, 23.8, 40.4, 9.6, (u, v, z, d, e) => {
      const q = u + v * 0.35 * (v / 3);
      const wide = prof([24, 1.8], [30, 3.1], [35, 2.6], [40.4, 0.5])(z);
      const L = leaf(z), I = Math.max(inner(z), L - 2.2);
      if (v < wide && q < L && q > I) {
        const o = wide - v;
        return met(o < 0.45 ? P.edge : v < 0.3 ? P.trimLo : Math.abs((z + v * 1.3) % 2.6) < 0.4 ? P.base : o < 1.1 ? P.hi : P.base);
      }
      return flange(d, e, z, prof([25, 2], [28.4, 5], [31.6, 6.2], [35, 1.5]), 0.55, (o) => met(o < 0.45 ? P.edge : P.trim), 1.2);
    });
    f.lathe(39.6, 42.8, prof([39.6, 1.7], [40.8, 1.7], [42.8, 0.2]), (z, ang) => (((ang / Math.PI) * 4 + 9) % 1 < 0.5 ? C[1] : C[0]), { sides: 8 });
    f.lathe(-10, -5.6, prof([-10, 0.5], [-7.8, 2.3], [-5.6, 1.9]), (z, ang) => (z < -6.6 ? (((ang / Math.PI) * 3 + 9) % 1 < 0.5 ? C[1] : C[0]) : met(P.trimHi)), { sides: 6 });
  },
  adamite(f, P) {
    // A block of it, plated and studded.
    G.grip(f, P, -6, 13, 2.25, (z, ang) => (((z + 100) % 3) < 0.5 ? met(P.trimLo) : tone(0x24382a, ((ang / Math.PI) * 6 % 1 + 1) % 1 < 0.4 ? 0.8 : 1.25)), { swell: 0 });
    shaft(f, P, 2.1, () => met(P.trim), [14.4, 22]);
    four(f, 23.6, 40.6, 9, (u, v, z) => {
      const h = Math.abs(z - 32), side = h > 7.4 ? 5 : h > 6.2 ? 6.2 : h > 5.6 ? 5.6 : 7.2;
      // An eight-sided block, stepped at the ends, with a sunk panel on each face.
      if (u > side || u + v > side * 1.46) return null;
      const face = u > side - 0.7, chamfer = u + v > side * 1.46 - 0.8;
      if (h < 5.6 && face && v < 4 && h < 4.4 && !(v < 3.3 && h < 3.7)) return met(P.trimHi);
      if (h < 3.7 && v < 3.3 && u > side - 0.5) return 0;
      if (h < 3.7 && v < 3.3 && u > side - 1.2) return met(((z + 40) % 2.6 < 0.4) || v % 1.7 < 0.3 ? P.trimLo : P.lo);
      return met(h > 7.4 ? P.trimHi : h > 6.2 ? P.trim : h > 5.6 ? P.trimLo : chamfer ? P.edge : face ? (h > 5 ? P.hi : P.base) : P.base);
    });
    // A pyramid on every corner of each face.
    for (const z of [26.9, 37.1]) four(f, z - 1.6, z + 1.6, 10, (u, v, q) => { const s = Math.max(Math.abs(v - 4.1), Math.abs(q - z)); return u > 5 && s < 1.15 && u < 7.2 + (1.15 - s) * 1.5 ? met(s < 0.4 ? P.edge : q > z ? P.hi : P.trim) : null; });
    stones(f, 32, 6.6, 2.3, 2.7, [P.acc, P.accHi, 0x0e8a36], { rim: P.trimHi, deep: 2 });
    f.lathe(40.4, 42.4, prof([40.4, 3], [41.4, 2.6], [42.4, 1]), (z) => met(z > 41.6 ? P.edge : P.trim), { sides: 4 });
    f.block(0, 0, -7.9, 2.9, 2.9, 2.1, (x, y, z, e) => met(e < 0.6 ? P.trimHi : P.trim), 2);
  },
  titanium(f, P) {
    // A cage: eight bowed struts round a floating core.
    const C = [P.acc, P.accHi, 0x1a62ae];
    G.grip(f, P, -6, 13, 2.05, (z, ang) => { const u = ((ang / Math.PI) * 4 + (Math.floor((z + 40) / 1.6) & 1) * 0.5) % 1; return tone(0x2b3440, u < 0.25 && u > -0.75 ? 0.7 : 1.15); }, { swell: 0.1 });
    shaft(f, P, 1.7, (z) => (z > 16 && z < 20.4 && z % 1.5 < 0.7 ? C[0] : met(P.trimLo)));
    f.lathe(24, 41, 1.5, (z) => met(z % 2.4 < 0.5 ? P.trimLo : P.trim));
    f.lathe(27.6, 36.4, (z) => 3.6 * Math.sqrt(Math.max(0, 1 - ((z - 32) / 4.4) ** 2)), (z, ang) => C[(Math.floor((ang / Math.PI + 1) * 4 + 1e-9) + Math.floor(z / 2.2)) & 1 ? 0 : z > 32 ? 1 : 2], { sides: 8 });
    const R = prof([23.6, 3], [27, 7.6], [32, 9.4], [37, 7.6], [40.6, 3]);
    const strut = (o, z, off) => (o > 2.3 && z > 25.2 && z < 38.8 ? null : met(o < 0.5 ? P.edge : off > 0.55 ? P.hi : o > 1.7 ? P.trim : P.base));
    four(f, 23.6, 40.6, 9.8, (u, v, z, d, e) => flange(u, v, z, R, 1.05, strut, 1) ?? flange(d, e, z, (q) => R(q) * 0.93, 0.8, strut, 1));
    // Two hoops tie them; the heat of the weld is still on the metal.
    for (const z of [28, 36]) four(f, z - 0.6, z + 0.6, 9, (u, v) => { const r = Math.hypot(u, v), k = R(z) - 0.8; return r < k && r > k - 1.1 ? met(v < 1.7 ? 0x9a6ab8 : v < 3 ? 0x5a86d8 : P.trimHi) : null; });
    for (const z of [24.2, 39.8]) f.lathe(z - 0.9, z + 0.9, 3.4, (q) => met(Math.abs(q - z) < 0.35 ? P.trimLo : P.hi), { sides: 8 });
    f.lathe(40.6, 42.4, 1.2, (z) => (z > 41.6 ? C[1] : C[0]));
    f.lathe(-10, -5.6, prof([-10, 2.4], [-8, 2.7], [-5.6, 1.9]), (z) => (Math.abs(z + 8) < 0.6 ? C[0] : met(z < -9.3 ? P.edge : P.trim)), { sides: 8 });
  },
  platinum(f, P) {
    // A crowned sceptre, heavy enough to mean it.
    const RUBY = [0xc01c44, 0xff8098, 0x6e0c24];
    G.grip(f, P, -6, 13, 2.1, wraps.wire(P.trim, P.edge, 5, 4));
    shaft(f, P, 1.8, (z, ang) => met(((ang / Math.PI) * 4 + 9) % 1 < 0.3 ? P.trimLo : P.base), [14.4, 18, 21.6]);
    f.lathe(24, 40.4, prof([24, 2.4], [27.6, 5.4], [32, 6.6], [36.4, 5.4], [40.4, 2.4]), (z, ang) => met(Math.abs(z - 32) > 6.4 ? P.trimHi : ((ang / Math.PI) * 8 + 9) % 1 < 0.2 ? P.trim : P.base));
    // Fleurs between the faces, gilt along the rim.
    const R = line([24.6, 3], [28, 6.4], [30, 8], [32, 9.8], [34, 8], [36, 6.4], [39.4, 3]);
    four(f, 24.4, 39.8, 10.4, (u, v, z, d, e) => flange(d, e, z, R, 1.2, (o, q, off) => met(o < 0.5 ? P.edge : o < 1.3 ? P.trimHi : off > 0.55 ? P.trim : P.lo), 1.5));
    stones(f, 32, 6.5, 2.1, 3, RUBY, { rim: P.trimHi, cut: 0 });
    for (const z of [26.2, 37.8]) stones(f, z, z === 26.2 ? 4.4 : 4.4, 0.95, 0.95, [P.acc, P.accHi, 0x1450a0], { rim: P.trimHi, cut: 0 });
    // The crown: a band and eight points, pearls on four.
    four(f, 38.8, 42.6, 5, (u, v, z, d, e) => {
      const r = Math.hypot(u, v), point = v < 0.8 ? 42.4 - v * 1.6 : e < 0.6 ? 41.4 - e : 40.2;
      return r < 3.5 && r > 2.3 && z < point ? met(z < 39.6 ? P.trimHi : z > point - 0.7 ? P.edge : P.trim) : r <= 2.3 && z < 40.8 ? met(P.lo) : null;
    });
    f.lathe(40.4, 42.6, prof([40.4, 1.4], [41.6, 1.4], [42.6, 0.5]), (z) => (z > 41.8 ? RUBY[1] : RUBY[0]));
    f.lathe(-10, -5.6, prof([-10, 1], [-8.4, 3], [-6.6, 2.5], [-5.6, 2]), (z, ang) => met(Math.abs(z + 8.2) < 0.45 ? P.trimLo : ((ang / Math.PI) * 4 % 1 + 1) % 1 < 0.2 ? P.trim : P.trimHi));
  },
  rune(f, P) {
    // A cut crystal obelisk, a rune burning on each face, held by four shards of the same.
    G.grip(f, P, -6, 13, 2.05, wraps.cross(P.trimHi, P.trimLo, lit(P.acc), 5));
    shaft(f, P, 1.8, (z) => met(z % 2.4 < 0.5 ? P.trimLo : P.trim));
    const S = line([23.6, 3], [27, 6.2], [36, 7], [40.8, 2.6]);
    four(f, 23.6, 40.8, 8, (u, v, z) => {
      const s = S(z);
      if (u > s || u + v > s * 1.66) return null;
      if (u + v > s * 1.66 - 0.45) return lit(blend(P.edge, P.acc, 0.35));
      const h = z - 31.6;
      // The rune: a stem, two arms up and a bar, read the same on every side.
      if (u > s - 0.8 && ((v < 0.45 && Math.abs(h) < 4.6) || (Math.abs(h - 1.6 - (2.6 - v) * -0.9) < 0.55 && v < 2.7) || (Math.abs(h + 2.6) < 0.45 && v < 1.9))) return lit(h > 0 ? P.accHi : P.acc);
      return met(u > s - 0.8 && v > s * 0.52 ? P.hi : z > 36 ? P.hi : z < 27 ? P.lo : P.base);
    });
    four(f, 24, 38, 12, (u, v, z, d, e) => {
      const h = z - 24, lean = 5.6 + h * 0.24, w = h < 3 ? 0.6 + h * 0.35 : Math.max(0.1, 1.65 * (1 - (h - 3) / 10.6));
      const q = Math.abs(d - lean) + e;
      return q < w && h < 13.4 ? (q < w * 0.4 ? met(P.edge) : d > lean ? met(P.hi) : met(P.lo)) : d < lean && d > 2 && Math.abs(h - 2) < 0.9 && e < 0.8 ? met(P.trimHi) : null;
    });
    for (const z of [23.8]) f.lathe(z - 1, z + 1, 3.6, (q) => met(Math.abs(q - z) < 0.4 ? P.trimLo : P.trimHi), { sides: 8 });
    f.lathe(40.4, 43, prof([40.4, 1.4], [41.4, 1.6], [43, 0.2]), (z) => lit(z > 41.6 ? P.accHi : P.acc), { sides: 4 });
    f.lathe(-10, -5.6, prof([-10, 0.5], [-8, 2.3], [-5.6, 1.8]), (z, ang) => (z > -6.4 ? met(P.trimHi) : lit(((ang / Math.PI) * 2 + 9) % 1 < 0.5 ? P.acc : P.accHi)), { sides: 4 });
  },
  dragonite(f, P) {
    // Four talons closed on a coal.
    G.grip(f, P, -6, 13, 2.1, wraps.scale(met(P.trim), P.trimLo, met(P.trimHi), 2.4));
    shaft(f, P, 1.9, (z, ang) => met(((ang / Math.PI) * 3 + Math.floor(z / 1.6) * 0.5 + 9) % 1 < 0.2 || z % 1.6 < 0.35 ? P.trimLo : P.trimHi));
    f.lathe(23.6, 27.4, prof([23.6, 2.4], [25.4, 4.8], [27.4, 4]), (z, ang) => met(((ang / Math.PI) * 6 + 9) % 1 < 0.22 ? P.trimLo : P.trim));
    four(f, 26, 39.4, 7, (u, v, z) => {
      const r = Math.hypot(u, v, (z - 32.6) * 0.88);
      if (r > 5.7) return null;
      const c = Math.abs(Math.sin(u * 1.1 + z * 0.8) + Math.sin(v * 1.4 - z * 0.65));
      return r > 4.4 && c > 0.62 ? met(c > 1.3 ? 0x2a0e0a : 0x4a1610) : lit(c < 0.24 ? 0xffe89a : c < 0.45 ? P.accHi : P.acc);
    });
    const R = prof([24.4, 4], [28, 8.4], [32.6, 9.9], [37, 8], [41.6, 2.4]), I = prof([24.4, 1], [28, 5.4], [32.6, 7], [37, 5.2], [41.6, 0.6]);
    four(f, 24.2, 41.8, 10.4, (u, v, z, d, e) => {
      const w = prof([24.4, 2.2], [32, 1.7], [41.6, 0.8])(z);
      // A talon on each side, ringed at the root and pale at the point, a spur on its knuckle.
      if (v < w && u < R(z) - v * v * 0.35 && u > I(z)) return z > 39 ? met(0xffe49a) : met((z * 0.9) % 1.7 < 0.4 && z < 36 ? P.trimLo : R(z) - u < 0.6 ? P.edge : z > 36 ? blend(P.hi, P.edge, (z - 36) / 3) : v < 0.6 ? P.hi : P.base);
      if (e < 0.9 && d < line([25, 4.6], [27.6, 7.6], [30, 5.2])(z) && z > 25 && z < 30) return met(d > 6.4 ? P.edge : P.trimHi);
      return null;
    });
    four(f, 29.6, 35, 12, (u, v, z) => { const h = Math.abs(z - 31.8 - (u - 9) * 0.5), k = 1.1 - (u - 9) * 0.45; return u > 9 && h < k && v < k ? met(u > 10.4 ? 0xffe49a : P.edge) : null; });
    f.lathe(38, 42.6, prof([38, 2.2], [39.6, 1.8], [41, 1.3], [42.6, 0.2]), (z) => lit(z > 41.2 ? 0xffe89a : P.accHi));
    f.lathe(-10, -5.6, prof([-10, 0.6], [-8.2, 2.6], [-5.6, 2]), (z, ang) => (((ang / Math.PI) * 2 + 9.25) % 1 < 0.42 && z < -6.6 ? lit(P.acc) : met(z > -6.6 ? P.trimHi : P.trim)));
  },
};

/** { copperonehammer, irononehammer, ... } for the builder table. */
export const FORGED_MACES = Object.fromEntries(Object.entries(MACES).map(([id, draw]) => [`${id}onehammer`, () => {
  const f = forge({ K: 2.6, x: 13, y: 13, z: [-12, 45] });
  draw(f, PAL[id]);
  return f.done({ whole: true });
}]));
