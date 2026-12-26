/**
 * The smithed daggers. Each is the little brother of its metal's sword in forgedMetals.js and shares its palette and
 * fittings, but is a kind of dagger of its own: a copper leaf, an iron clip-pointed knife, a steel stiletto, a hooked
 * mithril crescent, a slab of adamite, a skeletonised titanium spike, a platinum falcon's beak, a rune-cut wave and a
 * dragonite fang. Built with forgeKit.js, whose units these are; a blade starts at about z = 12.
 */
import { shade, hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, prof, line, steel, groove, wraps, gem, shard, plume, horn, disc, bar, poly, less, twin } from './forgeKit.js';
import { PAL, LEATHER, G, cast, runes } from './forgedMetals.js';

const DAGGERS = {
  copper(f, P) {
    const w = prof([0, 5.4], [0.14, 4.6], [0.5, 6.6], [0.8, 4.6], [1, 0]);
    f.blade({ path: [[0, 12], [0, 46]], l: w, r: w, h: 1.6, bevel: 2.8, grind: 0.8 }, steel(P, {
      bevel: 1.8, ridge: false,
      coat: (p, c) => {
        const s = Math.abs(p.s);
        if (s < 0.95 && p.t < 0.9) return met(s < 0.45 ? P.edge : P.hi);
        if (s < 1.35 && p.t < 0.9) return met(P.lo);
        // Two lines cut to follow the edge, and the marks of the hammer between them.
        if (Math.abs(p.d - 2.5) < 0.2 && p.t < 0.86) return met(P.lo);
        if (p.d < 2.7) return null;
        const u = Math.floor(p.s / 1.4), h = hash3(u, Math.floor(p.a / 1.6 + (u & 1) * 0.5), 0, 15);
        return h > 0.9 && p.t < 0.5 ? met(0x5a9c80) : tone(c, 0.86 + h * 0.26);
      },
    }));
    f.fill(-1, -2.2, 12, 1, 2.2, 42, (x, y, z) => (Math.abs(x) < 1 - Math.max(0, z - 32) / 12 && Math.abs(y) < 2.1 - Math.abs(x) * 0.8 ? met(Math.abs(x) < 0.45 ? P.edge : P.base) : null));
    f.slab(-9, 6, 9, 16, less(disc(0, 17.4, 9), disc(0, 20.4, 8.9)), (d) => 1.7 + Math.min(1, d) * 0.6, cast(P));
    for (const x of [-4.4, 0, 4.4]) gem(f, x, 10 + x * x * 0.07, 0.75, [P.edge, 0xffe0b0, P.trim], { glow: false });
    G.grip(f, P, -4.6, 8.8, 1.85, wraps.wind(LEATHER.mid, LEATHER.lo, 2.1));
    f.slab(-4, -11.4, 4, -4, disc(0, -7.8, 3.3), (d) => 1.1 + Math.min(1, d * 0.8) * 1.1, (d, y, x, z, h) => {
      const r = Math.hypot(x, z + 7.8), a = Math.atan2(z + 7.8, x) / (Math.PI * 2);
      return Math.abs(y) < h - 0.6 ? met(P.trim) : met(d < 0.6 ? P.trimHi : ((r / 1.15 - a) % 1 + 1) % 1 < 0.42 ? P.trimLo : P.edge);
    });
  },
  iron(f, P) {
    // A knife: straight back clipped to the point, one bellied edge.
    const back = line([0, 3], [0.6, 3], [0.66, 2.7], [1, -2.2]), edge = prof([0, 3], [0.09, 3.1], [0.12, 4.4], [0.64, 5], [1, 2.4]);
    const F = { w: 0.8, from: 0.13, to: 0.62, at: () => -0.9 };
    f.blade({ path: [[0, 12], [0, 49]], l: back, r: edge, h: 1.5, bevel: (t, side) => (side > 0 ? 3.2 : t > 0.62 ? 1.6 : 0.4), grind: 0.85, hollow: groove(F, 0.7) }, (p) => {
      if (p.side < 0 && p.t < 0.6 && p.d < 0.9 && p.t > 0.14) return met(p.a % 2.2 < 0.9 ? P.trimLo : P.hi);
      return steel(P, { bevel: p.side > 0 ? 1.8 : 0.5, fuller: F })(p);
    });
    f.slab(-3, 13, 3, 17, twin(bar(0, 14.8, 1, 14.8, 0.4)), 1.6, met(P.acc));
    f.slab(-9, 7, 9, 13, (x, z) => bar(-6.4, 9.2, 7, 10.6, 1.25, 1.5)(x, z), (d) => 1.7 + Math.min(1, d) * 0.6, cast(P));
    f.orb(-6.8, 0, 9, 1.7, 1.7, 1.7, met(P.trimHi)); f.orb(7.4, 0, 10.6, 1.8, 1.8, 1.8, met(P.trimHi));
    f.slab(-3, 7, 3, 13, poly([[-2, 10], [0, 7.6], [2, 10], [0, 12.4]]), 2.6, (d) => met(d < 0.5 ? P.trimLo : P.acc));
    G.grip(f, P, -5, 8.4, 1.9, wraps.cross(LEATHER.hi, LEATHER.lo, met(P.acc), 4.4));
    f.lathe(-9.4, -5, prof([-9.4, 1.6], [-8.2, 2.9], [-6.4, 2.8], [-5, 1.9]), (z) => met(z < -8.8 ? P.acc : z > -6 ? P.trimHi : Math.abs(z + 7.4) < 0.35 ? P.trimLo : P.trim), { sides: 8 });
  },
  steel(f, P) {
    // Four-edged, for the gap between plates.
    const w = line([0, 2.7], [0.16, 2.5], [1, 0]);
    f.blade({ path: [[0, 17], [0, 54]], l: w, r: w, h: line([0, 2.2], [1, 0.5]), bevel: 9, grind: 0.95 }, (p) => {
      const s = Math.abs(p.s);
      if (p.d < 0.42) return met(P.edge);
      if (s < 0.4) return met(P.edge);
      return tone(met(Math.sin(p.a * 0.7 + s * 2) > 0.75 ? P.hi : P.base), p.s < 0 ? 0.88 : 1.08);
    });
    f.block(0, 0, 14.6, 3, 2.3, 2.9, (x, y, z, e) => (Math.abs(z - 14.6) < 0.4 ? met(P.trimLo) : e < 0.4 ? met(P.trimHi) : met(P.trim)), 1);
    for (const k of [-1, 1]) {
      f.tube([[0, 0, 10.6], [k * 4.6, 0, 10.2], [k * 7.8, 0, 11.4], [k * 9.6, 0, 14.4]], [1.4, 0.75], (t) => met(t > 0.86 ? P.edge : t % 0.24 < 0.05 ? P.trimLo : P.trimHi));
      f.orb(k * 9.8, 0, 15, 1.2, 1.2, 1.2, met(P.trimHi));
      // A ring for the thumb on either face.
      f.tube(Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * Math.PI) * 0, k * (2 + Math.sin((i / 12) * Math.PI) * 2.4), 10.6 + Math.cos((i / 12) * Math.PI) * 2.2]), 0.55, met(P.trimHi), { curve: false });
    }
    f.lathe(8.6, 12.6, (z) => 2.6 - Math.abs(z - 10.6) * 0.25, met(P.trim), { sides: 8 });
    G.grip(f, P, -5.4, 8.6, 1.7, wraps.cross(P.acc, shade(P.acc, 0.45), met(P.edge), 4));
    f.lathe(-11, -5.4, prof([-11, 0.8], [-10, 1.9], [-7.8, 2.6], [-6.2, 1.8], [-5.4, 1.6]), (z, ang) => met(((ang / Math.PI) * 4 % 1 + 1) % 1 < 0.3 ? P.trimLo : z < -10.2 ? P.edge : P.trimHi));
  },
  mithril(f, P) {
    // A crescent that hooks toward the edge.
    const path = [[-0.6, 12], [-3.4, 21], [-3.4, 30], [0, 39], [6.6, 46.4]];
    const F = { w: 0.6, from: 0.4, to: 0.88, at: () => -0.6 };
    const back = prof([0, 3], [0.3, 2.4], [0.7, 2], [1, 0]), edge = prof([0, 3], [0.14, 3.6], [0.5, 3.6], [0.8, 2.4], [1, 0]);
    f.blade({ path, l: back, r: edge, h: 1.4, bevel: 2.4, grind: 0.8, hollow: groove(F, 0.5) }, (p) => {
      const d = less(poly([[-2.4, 16.2], [-1.2, 20.6], [-3, 25], [-4, 20.6]]), () => 1)(p.x, p.z);
      if (d < 0) return null;
      if (d < 0.55) return met(P.edge);
      return steel(P, { bevel: 1.4, fuller: { ...F, col: (q, g) => (g < 0.6 && q.a % 7 < 4.8 ? lit(P.acc) : met(P.lo)) } })(p);
    });
    f.tube([[-2.3, 0, 16.6], [-1.9, 0, 19], [-3.4, 0, 22.2], [-3, 0, 24.6]], 0.42, lit(P.acc));
    for (const k of [-1, 1]) {
      f.blade({ path: [[0, 10.4], [k * 4.6, 10], [k * 8, 12.6], [k * 9, 17.4]], l: prof([0, 1.4], [0.4, 1.6], [1, 0]), r: prof([0, 1.4], [0.4, 1.6], [1, 0]), h: 1.5, bevel: 1.2 }, (p) => (p.d < 0.45 ? met(P.edge) : Math.abs(p.s) < 0.28 ? met(P.trimLo) : met(P.trimHi)));
      f.blade({ path: [[k * 2, 9.4], [k * 5.2, 7.4], [k * 6.6, 4.8]], l: prof([0, 1], [1, 0]), r: prof([0, 1], [1, 0]), h: 1, bevel: 0.9 }, (p) => (p.d < 0.42 ? met(P.edge) : met(P.trim)));
    }
    f.orb(0, 0, 10.6, 2.6, 2.4, 2.6, (x, y, z) => met(z > 0.4 ? P.trimHi : P.trim));
    gem(f, 0, 10.8, 1.3, [P.acc, P.accHi, 0x0c5cb8], { rim: P.edge, rz: 1.8, sides: 4 });
    G.grip(f, P, -4.8, 8.6, 1.65, wraps.wire(0x2c5688, P.trimHi, 4, 5));
    for (const k of [-1, 1]) f.tube([[0, 0, -4.4], [k * 2.3, 0, -6.8], [k * 1.3, 0, -9.6], [0, 0, -11]], [0.8, 0.45], met(P.trimHi));
    shard(f, [0, 0, -5], [0, 0, -10.8], 1.4, [P.acc, P.accHi, 0x0c5cb8]);
  },
  adamite(f, P) {
    // A chisel: broad, square-shouldered, and struck off at a slant.
    const l = line([0, 6.6], [0.16, 6.6], [0.165, 5.2], [0.99, 5.4], [1, 5]), r = line([0, 6.6], [0.16, 6.6], [0.165, 5.2], [0.68, 5.8], [1, -4.6]);
    const F = { w: 1.2, from: 0.24, to: 0.62 };
    f.blade({ path: [[0, 12], [0, 45]], l, r, h: 2, bevel: 2.8, grind: 1.1, hollow: (p) => (p.t > F.from && p.t < F.to && Math.abs(p.s) < F.w ? 0.9 : 0) }, (p) => {
      if (p.t > F.from && p.t < F.to && Math.abs(p.s) < F.w) return Math.abs(p.s) > F.w - 0.4 ? met(P.lo) : p.a % 6 < 3.6 && Math.abs(p.s) < 0.55 ? lit(P.acc) : met(shade(P.lo, 0.62));
      if (p.d < 0.45) return met(P.edge);
      if (p.d < 2.4) return blend(met(P.hi), met(P.edge), 0.25 - p.d * 0.08);
      if (p.d < 2.8) return met(P.lo);
      const row = Math.floor(p.a / 4.6), e = Math.min(p.a - row * 4.6, 4.6 - (p.a - row * 4.6));
      return met(e < 0.32 ? P.lo : row & 1 ? P.base : shade(P.base, 1.12));
    });
    f.slab(-9, 6, 9, 14, twin(poly([[0, 7.2], [3.4, 7.2], [4.4, 8.4], [7.4, 7.6], [8.8, 9.4], [8.2, 13.4], [5.4, 12], [0, 13]])), (d) => 2 + Math.min(1.2, d) * 0.6, (d, y, x, z, h) => (d < 0.5 ? met(P.trimHi) : Math.abs(y) > h - 0.6 && d < 1 ? met(P.trimLo) : met(P.trim)));
    gem(f, 0, 10.2, 1.7, [P.acc, P.accHi, 0x0e8a36], { rim: P.trimHi, sides: 6 });
    G.grip(f, P, -5, 7.8, 1.95, (z, ang) => (((z + 100) % 2.6) < 0.45 ? met(P.trimLo) : tone(0x24382a, ((ang / Math.PI) * 6 % 1 + 1) % 1 < 0.4 ? 0.8 : 1.25)), { swell: 0 });
    f.block(0, 0, -7.8, 2.9, 2.6, 2.4, (x, y, z, e) => met(e < 0.55 ? P.trimHi : P.trim), 1.9);
    gem(f, 0, -7.8, 1, [P.acc, P.accHi, 0x0e8a36], { sides: 4, h: 2.6 });
  },
  titanium(f, P) {
    // A spike of three rails with daylight between them.
    const w = line([0, 4.4], [0.12, 4.4], [0.16, 3.6], [0.72, 3.4], [1, 0]);
    f.blade({ path: [[0, 12], [0, 52]], l: w, r: w, h: 1.5, bevel: 1.8, grind: 1 }, (p) => {
      const s = Math.abs(p.s), open = p.t > 0.14 && p.t < 0.66 && (p.a - 5) % 7.4 > 1.5;
      if (open && s > 0.55 && s < 1.9) return null;
      if (p.t > 0.14 && p.t < 0.66 && s <= 0.55) return lit(p.a % 3.7 < 2.6 ? P.acc : P.accHi);
      const c = steel(P, { bevel: 1.2, ridge: false })(p);
      const heat = p.t < 0.14 ? [0xc8a060, 0x9a6ab8, 0x5a86d8][Math.min(2, Math.floor(p.t / 0.047))] : null;
      return heat && p.d > 1.2 ? blend(c, met(heat), 0.55) : p.t > 0.7 && s < 0.35 ? met(P.trim) : c;
    });
    f.slab(-9, 6, 9, 15, twin(poly([[0, 8.2], [4.4, 8.2], [8.6, 11.4], [8, 13.2], [4, 11.6], [2.4, 13.2], [0, 13.2]])), (d) => 1.5 + Math.min(1, d) * 0.6, (d, y, x, z, h) => (Math.abs(y) < h - 0.6 ? met(P.trimLo) : d < 0.45 ? met(P.edge) : Math.abs(Math.abs(x) - 5) < 0.3 ? met(P.trimLo) : met(P.base)));
    f.slab(-2, 8, 2, 13, bar(0, 9.4, 0, 11.8, 0.6), 2.3, lit(P.acc));
    G.grip(f, P, -5, 8.4, 1.8, (z, ang) => { const u = ((ang / Math.PI) * 4 + (Math.floor((z + 40) / 1.5) & 1) * 0.5) % 1; return tone(0x2b3440, u < 0.25 && u > -0.75 ? 0.7 : 1.15); }, { swell: 0.1 });
    f.slab(-4, -12, 4, -4, less(disc(0, -8, 3.2), disc(0, -8, 1.7)), (d) => 1 + Math.min(0.7, d), (d) => met(d < 0.45 ? P.trimHi : P.trim));
  },
  platinum(f, P) {
    // The beak of a falcon: full at the brow, hooked at the point.
    const path = [[0, 12], [1.6, 22], [0.8, 32], [-4, 41], [-8.2, 47]];
    const l = prof([0, 4], [0.25, 4.4], [0.6, 3], [1, 0]), r = prof([0, 4], [0.25, 4.8], [0.6, 4], [1, 0]);
    const F = { w: 1.1, from: 0.08, to: 0.66 };
    f.blade({ path, l, r, h: 1.6, bevel: 2.2, grind: 0.85, hollow: groove(F, 0.5) }, steel(P, {
      bevel: 1.3,
      fuller: { ...F, col: (p, g) => {
        const v = Math.abs(p.s - Math.sin(p.a * 0.8) * 0.6), leaf = Math.abs((p.a % 3.93) - 1.9) < 0.7 && Math.abs(p.s) < 0.85;
        return v < 0.34 || (leaf && v < 0.9) ? met(P.trimHi) : met(g > 0.8 ? shade(P.lo, 0.8) : P.trimLo);
      } },
    }));
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++)
      plume(f, k * (1.2 + i * 0.3), 9.8 + i * 0.6, k * (1.86 - i * 0.26), 8.4 - i * 1.1, 1.35, { lo: met(P.trim), mid: met(P.base), hi: met(P.edge), vein: met(P.trimLo) }, { h: 1.7 - i * 0.24, bend: k });
    f.slab(-5, 5, 5, 16, (x, z) => { const a = Math.atan2(z - 10.4, x); return Math.hypot(x, z - 10.4) - 2.7 - Math.abs(Math.cos(a * 6)) * 1.1; }, 2.3, (d) => met(d < 0.55 ? P.trimHi : P.trim));
    gem(f, 0, 10.4, 1.6, [P.acc, P.accHi, 0x1450a0], { rim: P.edge });
    G.grip(f, P, -5, 8, 1.8, wraps.wire(P.trim, P.edge, 4.4, 4));
    f.lathe(-11, -5, prof([-11, 0.8], [-10, 1.9], [-7.8, 2.8], [-5.8, 2], [-5, 1.7]), (z, ang) => met(Math.abs(z + 7.8) < 0.45 ? P.trimLo : ((ang / Math.PI) * 4 % 1 + 1) % 1 < 0.2 ? P.trim : P.trimHi));
    gem(f, 0, -7.8, 1.15, [P.acc, P.accHi, 0x1450a0], { h: 2.7 });
  },
  rune(f, P) {
    // Cut like a crystal, and set over to one side and back again.
    const path = [[0, 12], [0, 18], [-2, 25], [1.8, 34], [0, 41], [0, 51]];
    const w = line([0, 3.8], [0.08, 5.2], [0.14, 4], [0.74, 4], [0.79, 4.9], [1, 0]);
    f.blade({ path, l: w, r: w, h: 1.7, bevel: 2, grind: 1, curve: false }, (p) => {
      if (p.d < 0.42) return lit(blend(P.edge, P.acc, 0.35));
      if (p.d < 1.4) return blend(met(P.edge), met(P.hi), p.d / 1.4);
      if (p.d < 1.8) return met(P.lo);
      return blend(met(P.lo), met(P.base), 0.4 + Math.sin(p.a * 0.3) * 0.2);
    });
    runes(f, [[-0.6, 20, 0], [0.2, 28.4, 5], [0.6, 36, 2]], lit(P.acc), { size: 1.15, w: 0.4 });
    for (const k of [-1, 1]) {
      shard(f, [k * 2.6, 0, 10], [k * 9.6, 0, 13], 1.6, [P.base, P.edge, P.lo], { glow: false });
      shard(f, [k * 3.4, 0, 9], [k * 6.8, 0, 4.8], 1.15, [P.base, P.edge, P.lo], { glow: false });
      shard(f, [k * 8.4, 0, 12.6], [k * 10.4, 0, 17], 0.9, [P.acc, P.accHi, 0x0a7cb4]);
    }
    f.block(0, 0, 10.2, 3.2, 2.5, 2.4, (x, y, z, e) => met(e < 0.55 ? P.trimHi : P.trim), 1.2);
    gem(f, 0, 10.2, 1.5, [P.acc, P.accHi, 0x0a7cb4], { rim: P.edge, sides: 4, rz: 2 });
    G.grip(f, P, -4.8, 8.2, 1.75, wraps.cross(P.trimHi, P.trimLo, lit(P.acc), 4.4));
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.78; f.tube([[Math.cos(a) * 1.2, Math.sin(a) * 1.2, -5], [Math.cos(a) * 2.3, Math.sin(a) * 2.3, -7.4], [Math.cos(a) * 1.2, Math.sin(a) * 1.2, -10.2]], [0.7, 0.4], met(P.trimHi)); }
    shard(f, [0, 0, -5.4], [0, 0, -11.2], 1.45, [P.acc, P.accHi, 0x0a7cb4]);
  },
  dragonite(f, P) {
    // One fang: a heavy root, a hooked point, barbs down the back and fire in the marrow.
    const path = [[-1, 12], [-3, 22], [-1.6, 32], [3.2, 41], [9, 47.4]];
    const barb = (a) => (a > 5 && a < 27 ? Math.max(0, 1 - ((a - 5) % 5.5) / 3.4) * 1.9 : 0);
    const l = (t, a) => prof([0, 4.6], [0.3, 4], [0.7, 2.6], [1, 0])(t) + barb(a), r = prof([0, 4.6], [0.3, 4.4], [0.7, 3], [1, 0]);
    f.blade({ path, l, r, h: line([0, 2.3], [0.7, 1.7], [1, 0.8]), bevel: 2.6, grind: 0.8 }, (p) => {
      const v = Math.abs(p.s - Math.sin(p.a * 0.5) * 0.7), on = p.t > 0.06 && p.t < 0.86;
      if (on && v < 0.42) return lit(P.accHi);
      if (on && v < 0.85) return lit(P.acc);
      if (on && v < 1.25) return met(P.trimLo);
      if (p.d < 0.45) return met(0xffe49a);
      if (p.d < 1.3) return blend(met(P.edge), met(P.hi), p.d / 1.3);
      return tone(met(P.base), Math.floor(p.a / 2.4) & 1 ? 0.86 : 1.1);
    });
    for (const k of [-1, 1]) {
      f.tube([[0, 0, 11], [k * 4.6, 0, 11.6], [k * 9, 0, 15.8]], [1.5, 0.45], horn(P.trimLo, P.trimHi, P.edge, 6));
      f.tube([[0, 0, 10], [k * 4.6, 0, 9.2], [k * 8.4, 0, 5.8]], [1.2, 0.4], horn(P.trimLo, P.trimHi, P.edge, 6));
    }
    f.orb(0, 0, 10.6, 2.9, 2.7, 2.9, (x, y, z) => met(z > 0.4 ? P.trimHi : P.trim));
    gem(f, 0, 10.8, 1.45, [P.acc, P.accHi, 0xb82a0a], { rim: P.edge, rz: 1.9 });
    G.grip(f, P, -4.8, 8.4, 1.8, wraps.scale(met(P.trim), P.trimLo, met(P.trimHi), 2.1));
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; f.tube([[Math.cos(a) * 1.2, Math.sin(a) * 1.2, -5], [Math.cos(a) * 2.6, Math.sin(a) * 2.6, -7.2], [Math.cos(a), Math.sin(a), -11]], [0.85, 0.35], horn(P.trimLo, P.trimHi, P.edge)); }
    f.orb(0, 0, -7.6, 1.7, 1.7, 1.9, (x, y, z) => lit(z > 0.35 ? P.accHi : P.acc));
  },
};


/** { copperdagger, irondagger, ... } for the builder table. */
export const FORGED_METAL_DAGGERS = Object.fromEntries(Object.entries(DAGGERS).map(([id, draw]) => [`${id}dagger`, () => {
  const f = forge({ K: 3, x: 13, y: 6, z: [-14, 56] });
  draw(f, PAL[id]);
  return f.done({ whole: true });
}]));
