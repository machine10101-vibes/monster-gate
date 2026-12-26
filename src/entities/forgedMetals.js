/**
 * The smithed one-handed swords and spears. Every metal has a pattern of its own, in keeping with its greatsword and
 * maul: a copper leaf blade, a plain iron arming sword, a slim swept steel, a mithril willow leaf, a slab of adamite,
 * skeletonised titanium, gilded platinum, rune-cut violet and a dragonite flame. Built with forgeKit.js.
 */
import { shade, hash3 } from '../engine/voxel.js';
import { METALS } from '../data/metals.js';
import {
  forge, lit, met, ease, tone, blend, prof, line, steel, groove, wraps, ring, gem, shard, plume, horn,
  disc, bar, poly, any, less, twin,
} from './forgeKit.js';

export const LEATHER = { mid: 0x6a4325, lo: 0x3c2413, hi: 0x8a5a30 };
/** Sets apart what the theme leaves close together, so the bevel, the flat and the fuller each read. */
export const PAL = {
  copper: { lo: 0x7a3812, base: 0xc26a2c, hi: 0xe08a42, edge: 0xffc07a, trim: 0x8a4a1c, trimLo: 0x57290c, trimHi: 0xd98a48, acc: 0x4fae92, accHi: 0xa8e6cc },
  iron: { lo: 0x4c545e, base: 0x8b95a0, hi: 0xaeb8c2, edge: 0xe4ebf2, trim: 0x59626c, trimLo: 0x353c44, trimHi: 0x8c96a2, acc: 0xc9a24a, accHi: 0xf0d080 },
  steel: { lo: 0x33465c, base: 0x6d8096, hi: 0x95a9be, edge: 0xe2edf8, trim: 0x44566c, trimLo: 0x26323f, trimHi: 0x90a6bc, acc: 0x9c2a32, accHi: 0xd85a5a },
  mithril: { lo: 0x2e5c96, base: 0x86b6e4, hi: 0xb4d8f8, edge: 0xf2faff, trim: 0x3d6ca6, trimLo: 0x1d3c66, trimHi: 0xa8d0f4, acc: 0x1c9cff, accHi: 0x9fdcff },
  adamite: { lo: 0x164826, base: 0x3a9450, hi: 0x5cb870, edge: 0xb0f0be, trim: 0x1e5230, trimLo: 0x0d2a17, trimHi: 0x4e9c62, acc: 0x22e464, accHi: 0x9cffb4 },
  titanium: { lo: 0x4a5866, base: 0xc2ccd6, hi: 0xe4ebf2, edge: 0xffffff, trim: 0x5c6a7a, trimLo: 0x2b343e, trimHi: 0xa6b4c2, acc: 0x2c9cf4, accHi: 0xa8dcff },
  platinum: { lo: 0x9c7a3a, base: 0xe6d6a4, hi: 0xf6ecc8, edge: 0xffffff, trim: 0xb8892e, trimLo: 0x6c4a14, trimHi: 0xffdc84, acc: 0x2a94ee, accHi: 0xa8dcff },
  rune: { lo: 0x2a1a56, base: 0x6a48c8, hi: 0x9474ea, edge: 0xdccfff, trim: 0x3c2676, trimLo: 0x1a0f38, trimHi: 0x8a6ce0, acc: 0x12ccff, accHi: 0x9af0ff },
  dragonite: { lo: 0x5a120c, base: 0xa82a1c, hi: 0xd04a2c, edge: 0xffc85a, trim: 0x6a1810, trimLo: 0x2e0906, trimHi: 0xc8442a, acc: 0xff5a10, accHi: 0xffc648 },
};

export const G = {
  /** Grip from z0 to z1 with a swell in the middle, a collar at each end. */
  grip(f, P, z0, z1, r, wrap, { swell = 0.25 } = {}) {
    f.lathe(z0, z1, (z) => r + Math.sin(((z - z0) / (z1 - z0)) * Math.PI) * swell, wrap);
    ring(f, z0 + 0.4, r, P.trimHi, { w: 0.9 });
    ring(f, z1 - 0.4, r, P.trimHi, { w: 0.9 });
  },
};
/** Colour of cast fittings: bright on the crown, dark in the turn. */
export const cast = (P) => (d, y, x, z, h) => (d < 0.5 ? met(P.trimLo) : d < 1.1 ? met(P.trimHi) : Math.abs(y) > h - 0.5 ? met(P.trim) : met(shade(P.trim, 0.8)));

/** Angular runes, drawn as strokes on the flat of a blade: [x0, z0, x1, z1] in a cell 2 wide and 3 high. */
const RUNES = [
  [[0, 0, 0, 3], [0, 3, 1.6, 2.2], [0, 1.6, 1.6, 0.9]],
  [[-0.9, 0, -0.9, 3], [0.9, 0, 0.9, 3], [-0.9, 2.2, 0.9, 0.8]],
  [[0, 0, 0, 3], [-1.1, 2.1, 0, 3], [1.1, 2.1, 0, 3]],
  [[-0.9, 0, 0.9, 1.5], [0.9, 1.5, -0.9, 3], [-0.9, 0, -0.9, 3]],
  [[0, 0, 0, 3], [-1.1, 1, 1.1, 2]],
  [[-1, 0, 0, 1.5], [0, 1.5, -1, 3], [1, 0, 0, 1.5], [0, 1.5, 1, 3]],
];
export function runes(f, cells, col, { size = 1, w = 0.3, deep = 1 } = {}) {
  for (const [x, z, n] of cells) {
    const strokes = RUNES[n % RUNES.length].map(([a, b, c, d]) => bar(x + a * size, z + b * size, x + c * size, z + d * size, w));
    const all = any(...strokes);
    f.face(x - 2 * size, z - 1, x + 2 * size, z + 4 * size, (px, pz) => (all(px, pz) < 0 ? col : null), deep);
  }
}

const SWORDS = {
  copper(f, P) {
    const shape = prof([0, 6.4], [0.1, 5.6], [0.3, 5], [0.62, 7.8], [0.84, 6], [1, 0]);
    const rib = { w: 1, from: 0.02, to: 0.93 };
    f.blade({ path: [[0, 13], [0, 86]], l: shape, r: shape, h: 1.7, bevel: 3.2, grind: 0.8 }, steel(P, {
      bevel: 2.1, ridge: false,
      coat: (p, c) => {
        const s = Math.abs(p.s);
        // A raised midrib between two engraved lines, the flats left as they came off the hammer.
        if (s < rib.w && p.t < rib.to) return met(s < 0.45 ? P.edge : P.hi);
        if (s < 1.45 && p.t < rib.to) return met(P.lo);
        if (p.d > 2.6) {
          const u = Math.floor(p.s / 1.7), v = Math.floor(p.a / 1.9 + (u & 1) * 0.5), h = hash3(u, v, 0, 5);
          if (h > 0.9 && p.t < 0.5) return met(0x5a9c80);
          return tone(c, 0.88 + h * 0.24);
        }
        return null;
      },
    }));
    f.fill(-1.1, -2.3, 13, 1.1, 2.3, 78, (x, y, z) => (Math.abs(x) < 1.05 * (1 - Math.max(0, z - 60) / 20) && Math.abs(y) < 2.2 - Math.abs(x) * 0.8 ? met(Math.abs(x) < 0.5 ? P.edge : P.base) : null));
    // Crescent guard hugging the shoulders, four rivets through it.
    f.slab(-13, 8, 13, 19, less(disc(0, 21.5, 12.4), disc(0, 25, 12.2)), (d) => 1.9 + Math.min(1, d) * 0.7, cast(P));
    for (const x of [-6.4, -3, 3, 6.4]) gem(f, x, 11 + x * x * 0.075, 0.75, [P.edge, 0xffe0b0, P.trim], { glow: false });
    G.grip(f, P, -5, 9.5, 1.9, wraps.wind(LEATHER.mid, LEATHER.lo, 2.3));
    // A disc pommel with a spiral on it, as the old smiths cast them.
    f.slab(-5, -13, 5, -3, disc(0, -8.6, 4.3), (d) => 1.2 + Math.min(1, d * 0.7) * 1.3, (d, y, x, z, h) => {
      const r = Math.hypot(x, z + 8.6), a = Math.atan2(z + 8.6, x) / (Math.PI * 2);
      if (Math.abs(y) < h - 0.6) return met(P.trim);
      return met(d < 0.7 ? P.trimHi : ((r / 1.35 - a) % 1 + 1) % 1 < 0.42 ? P.trimLo : P.edge);
    });
  },
  iron(f, P) {
    const F = { w: 1.9, from: 0.03, to: 0.7 };
    const w = line([0, 7], [0.8, 5.6], [0.9, 4.2], [1, 0]);
    f.blade({ path: [[0, 13], [0, 87]], l: w, r: w, h: 1.7, bevel: 3, grind: 0.85, hollow: groove(F, 0.8) }, steel(P, { bevel: 1.7, fuller: F }));
    // Maker's mark, struck over the fuller.
    f.slab(-3, 16, 3, 21, twin(bar(0, 18.4, 1.3, 18.4, 0.45)), 1.9, met(P.acc));
    // Straight bar guard, flared at the ends.
    f.slab(-13, 9, 13, 15, twin(poly([[0, 10.2], [3, 10.2], [8, 10.9], [11.6, 9.8], [12.2, 12.2], [11.6, 14.6], [8, 13.5], [3, 14.6], [0, 14.6]])), (d, x) => 2 + Math.min(1, d) * 0.6 - Math.abs(x) * 0.05, cast(P));
    f.slab(-3, 9, 3, 16, poly([[-2.4, 12.4], [0, 9.6], [2.4, 12.4], [0, 15.2]]), 3.1, (d) => met(d < 0.5 ? P.trimLo : P.acc));
    G.grip(f, P, -6, 9.8, 2, wraps.cross(LEATHER.hi, LEATHER.lo, met(P.acc), 5.2));
    // Wheel pommel with a brass boss.
    f.slab(-5, -15, 5, -5, disc(0, -9.6, 4.2), (d) => 1.3 + Math.min(1, d * 0.6) * 1.2, (d, y, x, z, h) => (Math.abs(y) < h - 0.6 ? met(P.trim) : d < 0.8 ? met(P.trimHi) : d < 1.5 ? met(P.trimLo) : met(P.trim)));
    gem(f, 0, -9.6, 1.5, [P.acc, P.accHi, shade(P.acc, 0.7)], { glow: false });
    f.lathe(-14.6, -13.4, 1, met(P.trimHi));
  },
  steel(f, P) {
    const F1 = { w: 0.75, from: 0.1, to: 0.62, at: () => 1.7 }, F2 = { ...F1, at: () => -1.7 };
    const w = line([0, 5.2], [0.5, 4.8], [0.86, 3.4], [1, 0]);
    const a = groove(F1, 0.7), b = groove(F2, 0.7), s = steel(P, { bevel: 1.5, ridge: false });
    f.blade({ path: [[0, 13], [0, 89]], l: w, r: w, h: 1.7, bevel: 2.6, grind: 0.85, hollow: (p) => a(p) + b(p) }, (p) => {
      if (p.t > 0.1 && p.t < 0.62) { const k = Math.abs(Math.abs(p.s) - 1.7); if (k < 0.75) return met(P.lo); if (k < 1.05) return met(P.hi); }
      // Folded steel: the grain of the weld runs down the flat in waves.
      const c = s(p), g = Math.sin(p.a * 0.55 + Math.sin(p.s * 1.7 + p.a * 0.16) * 2.1);
      return p.d > 1.7 && g > 0.72 ? tone(c, 1.16) : p.d > 1.7 && g < -0.8 ? tone(c, 0.86) : c;
    });
    // A leather-lined ricasso, then quillons swept toward the point.
    f.block(0, 0, 16.4, 4.4, 2.1, 1.9, (x, y, z, e) => (e < 0.4 ? met(P.trimHi) : met(P.trim)));
    for (const k of [-1, 1]) {
      f.tube([[0, 0, 11.6], [k * 5, 0, 11.4], [k * 9.4, 0, 13], [k * 12, 0, 17]], [1.7, 0.85], (t) => met(t > 0.86 ? P.edge : t % 0.24 < 0.05 ? P.trimLo : P.trimHi));
      f.orb(k * 12.2, 0, 17.6, 1.35, 1.35, 1.35, met(P.trimHi));
    }
    f.lathe(9.4, 13.8, (z) => 3 - Math.abs(z - 11.6) * 0.3, met(P.trim), { sides: 8 });
    gem(f, 0, 11.6, 1.3, [P.acc, P.accHi, shade(P.acc, 0.6)], { rim: P.trimHi, h: 2.8, glow: false });
    G.grip(f, P, -6, 9.4, 1.85, wraps.cross(P.acc, shade(P.acc, 0.45), met(P.edge), 4.6));
    // Fluted scent-stopper pommel.
    f.lathe(-13.6, -6.2, prof([-13.6, 1.2], [-12.4, 2.4], [-9.6, 3.2], [-7.4, 2.4], [-6.2, 1.9]), (z, ang) => met(((ang / Math.PI) * 5 % 1 + 1) % 1 < 0.3 ? P.trimLo : z < -12.8 ? P.edge : P.trimHi));
  },
  mithril(f, P) {
    const w = prof([0, 3], [0.14, 4.6], [0.34, 3.7], [0.6, 5.8], [0.82, 4.2], [1, 0]);
    const F = { w: 0.7, from: 0.3, to: 0.9 };
    // A willow leaf, pierced above the guard so the light comes through.
    const hole = less(poly([[0, 18], [1.9, 24], [0, 31], [-1.9, 24]]), () => 1);
    f.blade({ path: [[0, 14], [0, 88]], l: w, r: w, h: 1.5, bevel: 2.8, grind: 0.8, hollow: groove(F, 0.6) }, (p) => {
      const d = hole(p.x, p.z);
      if (d < 0) return null;
      if (d < 0.6) return met(P.edge);
      return steel(P, { bevel: 1.6, fuller: { ...F, col: (q, g) => (g < 0.5 && (q.a % 9) < 6 ? lit(P.acc) : met(P.lo)) } })(p);
    });
    f.tube([[0, 0, 19], [0.8, 0, 22], [-0.8, 0, 26], [0, 0, 30]], 0.45, lit(P.acc));
    // Crescent guard: two long leaves turned up round the blade.
    for (const k of [-1, 1]) {
      f.blade({ path: [[0, 12], [k * 6, 11.4], [k * 11, 15], [k * 12.6, 22]], l: prof([0, 1.7], [0.4, 2], [1, 0]), r: prof([0, 1.7], [0.4, 2], [1, 0]), h: 1.8, bevel: 1.4 }, (p) => (p.d < 0.5 ? met(P.edge) : Math.abs(p.s) < 0.3 ? met(P.trimLo) : met(P.trimHi)));
      f.blade({ path: [[k * 3, 11], [k * 7.4, 8.6], [k * 9.6, 5.4]], l: prof([0, 1.2], [1, 0]), r: prof([0, 1.2], [1, 0]), h: 1.2, bevel: 1 }, (p) => (p.d < 0.45 ? met(P.edge) : met(P.trim)));
    }
    f.orb(0, 0, 12.4, 3, 2.7, 3, (x, y, z) => met(z > 0.5 ? P.trimHi : P.trim));
    gem(f, 0, 12.6, 1.5, [P.acc, P.accHi, 0x0c5cb8], { rim: P.edge, rz: 2.1, sides: 4 });
    G.grip(f, P, -5.4, 10, 1.75, wraps.wire(0x2c5688, P.trimHi, 4.6, 5));
    for (const k of [-1, 1]) f.tube([[0, 0, -5], [k * 2.8, 0, -8], [k * 1.6, 0, -11.6], [0, 0, -13.4]], [0.9, 0.5], met(P.trimHi));
    shard(f, [0, 0, -6], [0, 0, -13], 1.7, [P.acc, P.accHi, 0x0c5cb8]);
  },
  adamite(f, P) {
    // A slab: straight flanks, two steps cut in each shoulder and a point struck off at an angle.
    const l = line([0, 8.4], [0.13, 8.4], [0.132, 6.9], [0.8, 7.4], [1, 0]), r = line([0, 8.4], [0.13, 8.4], [0.132, 6.9], [0.9, 7.6], [1, 0]);
    const F = { w: 1.5, from: 0.2, to: 0.72 };
    f.blade({ path: [[0, 13], [0, 86]], l, r, h: 2.1, bevel: 3.4, grind: 1.1, hollow: (p) => (p.t > F.from && p.t < F.to && Math.abs(p.s) < F.w ? 1 : 0) }, (p) => {
      if (p.t > F.from && p.t < F.to && Math.abs(p.s) < F.w) return Math.abs(p.s) > F.w - 0.45 ? met(P.lo) : (p.a % 8.2) < 4.6 && Math.abs(p.s) < 0.6 ? lit(P.acc) : met(shade(P.lo, 0.62));
      if (p.d < 0.5) return met(P.edge);
      if (p.d < 3) return blend(met(P.hi), met(P.edge), 0.25 - p.d * 0.08);
      if (p.d < 3.5) return met(P.lo);
      // Hexagonal plates cut into the flat.
      const row = Math.floor(p.a / 6), e = Math.min(p.a - row * 6, 6 - (p.a - row * 6));
      return met(e < 0.35 ? P.lo : row & 1 ? P.base : shade(P.base, 1.12));
    });
    f.slab(-12, 7, 12, 17, twin(poly([[0, 8.6], [4, 8.6], [5.4, 10], [9.4, 9], [11.8, 11.2], [11, 16.2], [7.4, 14.4], [0, 15.6]])), (d) => 2.2 + Math.min(1.4, d) * 0.7, (d, y, x, z, h) => (d < 0.55 ? met(P.trimHi) : Math.abs(y) > h - 0.6 && d < 1.1 ? met(P.trimLo) : met(P.trim)));
    gem(f, 0, 12.2, 2.1, [P.acc, P.accHi, 0x0e8a36], { rim: P.trimHi, sides: 6 });
    G.grip(f, P, -6, 9, 2.05, (z, ang) => (((z + 100) % 3) < 0.5 ? met(P.trimLo) : tone(0x24382a, ((ang / Math.PI) * 6 % 1 + 1) % 1 < 0.4 ? 0.8 : 1.25)), { swell: 0 });
    f.block(0, 0, -9.6, 3.4, 2.9, 3, (x, y, z, e) => met(e < 0.6 ? P.trimHi : P.trim), 2.2);
    gem(f, 0, -9.6, 1.2, [P.acc, P.accHi, 0x0e8a36], { sides: 4, h: 2.9 });
  },
  titanium(f, P) {
    const l = line([0, 5.6], [0.7, 5.2], [1, 0.2]), r = line([0, 5.6], [0.16, 5.6], [0.2, 4.6], [0.82, 5.8], [1, 0]);
    // Slots milled down the middle: nothing there but a strut every few inches.
    const slot = (p) => p.t > 0.12 && p.t < 0.74 && Math.abs(p.s) < 1.15 && (p.a - 8) % 13 > 2.2;
    f.blade({ path: [[0, 13], [0, 88]], l, r, h: 1.6, bevel: 2.4, grind: 1 }, (p) => {
      if (slot(p)) return Math.abs(p.y) < 0.35 ? met(P.trimLo) : null;
      const near = p.t > 0.12 && p.t < 0.74 && Math.abs(p.s) < 1.65;
      if (near) return met(P.trim);
      // Heat colours where the tang was welded: straw, then violet, then blue.
      const c = steel(P, { bevel: 1.5, ridge: false })(p);
      const heat = p.t < 0.13 ? [0xc8a060, 0x9a6ab8, 0x5a86d8][Math.min(2, Math.floor(p.t / 0.044))] : null;
      return heat && p.d > 1.5 ? blend(c, met(heat), 0.55) : c;
    });
    f.slab(-12, 8, 12, 17, twin(poly([[0, 9.6], [6, 9.6], [11.6, 12.6], [11.2, 14], [5.4, 13.4], [3, 15.6], [0, 15.6]])), (d) => 1.7 + Math.min(1, d) * 0.7, (d, y, x, z, h) => (Math.abs(y) < h - 0.7 ? met(P.trimLo) : d < 0.5 ? met(P.edge) : Math.abs(x) > 6.8 && Math.abs(x) < 7.5 ? met(P.trimLo) : met(P.base)));
    f.slab(-2, 9, 2, 16, bar(0, 11, 0, 14.4, 0.7), 2.6, lit(P.acc));
    G.grip(f, P, -6, 9.8, 1.9, (z, ang) => { const u = ((ang / Math.PI) * 4 + (Math.floor((z + 40) / 1.6) & 1) * 0.5) % 1; return tone(0x2b3440, u < 0.25 && u > -0.75 ? 0.7 : 1.15); }, { swell: 0.1 });
    // Ring pommel.
    f.slab(-5, -15, 5, -5, less(disc(0, -9.8, 3.9), disc(0, -9.8, 2.1)), (d) => 1.1 + Math.min(0.8, d), (d) => met(d < 0.5 ? P.trimHi : P.trim));
  },
  platinum(f, P) {
    const F = { w: 1.5, from: 0.06, to: 0.76 };
    const w = line([0, 6.6], [0.08, 6.6], [0.1, 5.8], [0.84, 5.2], [1, 0]);
    f.blade({ path: [[0, 13], [0, 88]], l: w, r: w, h: 1.7, bevel: 2.6, grind: 0.85, hollow: groove(F, 0.55) }, steel(P, {
      bevel: 1.6,
      fuller: { ...F, col: (p, g) => {
        // A gilt vine climbs the fuller, with a leaf at each turn.
        const v = Math.abs(p.s - Math.sin(p.a * 0.62) * 0.8), leaf = Math.abs((p.a % 5.06) - 2.5) < 0.9 && Math.abs(p.s) < 1.1;
        return v < 0.36 || (leaf && v < 1) ? met(P.trimHi) : met(g > 0.8 ? shade(P.lo, 0.8) : P.trimLo);
      } },
    }));
    // Guard of two folded wings with a sun between them.
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++)
      plume(f, k * (1.5 + i * 0.4), 11.4 + i * 0.7, k * (1.72 - i * 0.24), 11.4 - i * 1.5, 1.7, { lo: met(P.trim), mid: met(P.base), hi: met(P.edge), vein: met(P.trimLo) }, { h: 2 - i * 0.28, bend: k * 1.2 });
    f.slab(-6, 6, 6, 19, (x, z) => { const a = Math.atan2(z - 12.4, x); return Math.hypot(x, z - 12.4) - 3.4 - Math.abs(Math.cos(a * 6)) * 1.4; }, 2.6, (d) => met(d < 0.6 ? P.trimHi : P.trim));
    gem(f, 0, 12.4, 1.9, [P.acc, P.accHi, 0x1450a0], { rim: P.edge });
    G.grip(f, P, -6, 9.4, 1.9, wraps.wire(P.trim, P.edge, 5, 4));
    f.lathe(-13.4, -6.2, prof([-13.4, 0.9], [-12.2, 2.2], [-9.4, 3.3], [-7, 2.3], [-6.2, 1.8]), (z, ang) => met(Math.abs(z + 9.4) < 0.5 ? P.trimLo : ((ang / Math.PI) * 4 % 1 + 1) % 1 < 0.2 ? P.trim : P.trimHi));
    gem(f, 0, -9.4, 1.4, [P.acc, P.accHi, 0x1450a0], { h: 3.1 });
  },
  rune(f, P) {
    // Parallel flanks, a notch to each side, and a point like a cut crystal.
    const w = line([0, 5], [0.1, 6.6], [0.16, 5.2], [0.8, 5.8], [0.84, 6.8], [1, 0]);
    f.blade({ path: [[0, 13], [0, 88]], l: w, r: w, h: 1.8, bevel: 2.4, grind: 1 }, (p) => {
      if (p.d < 0.45) return lit(blend(P.edge, P.acc, 0.35));
      if (p.d < 1.7) return blend(met(P.edge), met(P.hi), p.d / 1.7);
      if (p.d < 2.2) return met(P.lo);
      return Math.abs(p.s) < 2.4 ? blend(met(P.lo), met(P.base), 0.35 + Math.sin(p.a * 0.21) * 0.15) : met(P.base);
    });
    runes(f, [[0, 23, 0], [0, 32, 1], [0, 41, 2], [0, 50, 3], [0, 59, 5], [0, 68, 4]], lit(P.acc), { size: 1.35, w: 0.42 });
    for (const k of [-1, 1]) {
      shard(f, [k * 3.4, 0, 12], [k * 12.6, 0, 15.4], 1.9, [P.base, P.edge, P.lo], { glow: false });
      shard(f, [k * 4.6, 0, 10.8], [k * 9, 0, 5.6], 1.4, [P.base, P.edge, P.lo], { glow: false });
      shard(f, [k * 13.6, 0, 16.4], [k * 15.4, 0, 19.4], 0.9, [P.acc, P.accHi, 0x0a7cb4]);
    }
    f.block(0, 0, 12.2, 4, 2.9, 2.8, (x, y, z, e) => met(e < 0.6 ? P.trimHi : P.trim), 1.4);
    gem(f, 0, 12.2, 1.8, [P.acc, P.accHi, 0x0a7cb4], { rim: P.edge, sides: 4, rz: 2.4 });
    G.grip(f, P, -5.6, 9.6, 1.85, wraps.cross(P.trimHi, P.trimLo, lit(P.acc), 5));
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.78; f.tube([[Math.cos(a) * 1.4, Math.sin(a) * 1.4, -6], [Math.cos(a) * 2.7, Math.sin(a) * 2.7, -9], [Math.cos(a) * 1.4, Math.sin(a) * 1.4, -12.4]], [0.8, 0.4], met(P.trimHi)); }
    shard(f, [0, 0, -6.4], [0, 0, -13.6], 1.75, [P.acc, P.accHi, 0x0a7cb4]);
  },
  dragonite(f, P) {
    const wave = (k) => (t, a) => prof([0, 6.4], [0.1, 5.4], [0.85, 4.6], [1, 0])(t) + Math.sin(a * 0.46 + k) * 1.25 * ease(0.02, 0.14, t) * (1 - ease(0.88, 1, t));
    const vein = (p) => Math.abs(p.s - Math.sin(p.a * 0.46) * 0.9);
    f.blade({ path: [[0, 13], [0, 88]], l: wave(Math.PI), r: wave(0), h: 1.9, bevel: 2.6, grind: 0.9 }, (p) => {
      const v = vein(p), on = p.t > 0.05 && p.t < 0.9;
      if (on && v < 0.5) return lit(p.t < 0.45 ? P.accHi : blend(P.accHi, P.acc, (p.t - 0.45) * 2));
      if (on && v < 1) return lit(P.acc);
      if (on && v < 1.5) return met(P.trimLo);
      if (p.d < 0.5) return met(0xffe49a);
      if (p.d < 1.5) return blend(met(P.edge), met(P.hi), p.d / 1.5);
      if (p.d < 1.95) return met(P.lo);
      // Scales lapping down the blade.
      const row = Math.floor(p.a / 2.2), q = p.a / 2.2 - row, u = ((p.s / 2.2 + (row & 1) * 0.5) % 1 + 1) % 1;
      return met(Math.hypot((u - 0.5) * 1.5, q) > 0.8 ? P.lo : tone(P.base, 1.25 - q * 0.45));
    });
    // Wings for a guard: two fingers of horn to a side with skin between them.
    for (const k of [-1, 1]) {
      f.slab(-15, 8, 15, 22, (x, z) => (k * x < 1 ? 9 : Math.max(poly([[0, 14.6], [k * 12.6, 20.4], [k * 11, 15.2], [k * 12.4, 10.4], [k * 6, 11], [0, 9.6]])(x, z), 0) || poly([[0, 14.6], [k * 12.6, 20.4], [k * 11, 15.2], [k * 12.4, 10.4], [k * 6, 11], [0, 9.6]])(x, z)), 0.8, (d) => (d < 0.6 ? P.acc : P.trim));
      f.tube([[0, 0, 13], [k * 6, 0, 15.6], [k * 12.8, 0, 20.8]], [1.6, 0.6], horn(P.trimLo, P.trimHi, P.edge, 7));
      f.tube([[0, 0, 12], [k * 6.4, 0, 12.6], [k * 12.6, 0, 10.2]], [1.4, 0.5], horn(P.trimLo, P.trimHi, P.edge, 7));
    }
    f.orb(0, 0, 12.4, 3.2, 3, 3.2, (x, y, z) => met(z > 0.4 ? P.trimHi : P.trim));
    gem(f, 0, 12.6, 1.7, [P.acc, P.accHi, 0xb82a0a], { rim: P.edge, rz: 2.2 });
    G.grip(f, P, -5.6, 9.6, 1.9, wraps.scale(met(P.trim), P.trimLo, met(P.trimHi), 2.4));
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; f.tube([[Math.cos(a) * 1.4, Math.sin(a) * 1.4, -6], [Math.cos(a) * 3.1, Math.sin(a) * 3.1, -8.6], [Math.cos(a) * 1.2, Math.sin(a) * 1.2, -13]], [1, 0.4], horn(P.trimLo, P.trimHi, P.edge)); }
    f.orb(0, 0, -9.2, 2, 2, 2.2, (x, y, z) => lit(z > 0.35 ? P.accHi : P.acc));
  },
};

/* -------------------------------- spears -------------------------------- */

/** Haft, grips, butt and bands. The head stands on it from z = 104. */
function haft(f, P, { wood = 0x6e4426, r = 1.9, bands = [48, 76], wrap, butt }) {
  f.lathe(-31, 106, r, (z, ang) => tone(wood, 0.92 + Math.sin(ang * 3 + Math.sin(z * 0.11) * 1.4) * 0.12));
  f.lathe(-6, 30, r + 0.35, wrap);
  for (const z of [-6.4, 30.4]) ring(f, z, r + 0.3, P.trimHi, { w: 1 });
  for (const z of bands) { ring(f, z - 1.5, r, P.trimHi, { w: 0.8 }); ring(f, z + 1.5, r, P.trimHi, { w: 0.8 }); f.lathe(z - 1.2, z + 1.2, r + 0.35, met(P.trim)); }
  if (butt) butt(); else f.lathe(-36, -29, prof([-36, 0.3], [-32.6, 2], [-30.8, 2.7], [-29, 2]), (z) => met(z > -30.4 ? P.trimHi : P.trim), { sides: 4 });
}
/** Socket the head is forged on, from z0 to z1. */
const socket = (f, P, z0, z1, r = 3, sides = 0) => {
  f.lathe(z0, z1, prof([z0, r - 0.7], [z0 + 2, r], [z1 - 2, r - 0.5], [z1, 1.7]), (z, ang) => met(z < z0 + 1 ? P.trimHi : sides ? P.trim : ((ang / Math.PI) * 4 % 1 + 1) % 1 < 0.16 ? P.trimLo : P.trim), { sides });
  ring(f, z0 + 0.6, r - 0.4, P.trimHi, { w: 0.9 });
};

const SPEARS = {
  copper(f, P) {
    haft(f, P, { wrap: wraps.wind(LEATHER.mid, LEATHER.lo, 2.6), bands: [92] });
    socket(f, P, 98, 111, 2.9);
    const w = prof([0, 1.8], [0.3, 7.6], [0.55, 6.2], [1, 0]);
    f.blade({ path: [[0, 108], [0, 150]], l: w, r: w, h: 1.7, bevel: 3 }, steel(P, { bevel: 2, ridge: false, coat: (p, c) => {
      const s = Math.abs(p.s);
      if (s < 0.95) return met(s < 0.45 ? P.edge : P.hi);
      if (s < 1.4) return met(P.lo);
      const u = Math.floor(p.s / 1.7), v = Math.floor(p.a / 1.9), h = hash3(u, v, 0, 5);
      return p.d > 2.4 ? (h > 0.9 ? met(0x5a9c80) : tone(c, 0.88 + h * 0.24)) : null;
    } }));
    f.tube([[0, 0, 108], [0, 0, 145]], [2.1, 0.5], met(P.hi));
    // Rawhide lashing under the socket.
    f.lathe(88, 97, 2.5, wraps.cross(0xc8a878, LEATHER.lo, null, 3.4));
  },
  iron(f, P) {
    haft(f, P, { wrap: wraps.cross(LEATHER.hi, LEATHER.lo, met(P.acc), 5.2) });
    socket(f, P, 97, 111, 3.1);
    // A winged boar spear: a broad head and a crossbar to stop what is on it.
    const w = line([0, 2], [0.16, 6.6], [0.3, 6.6], [1, 0]);
    const F = { w: 1.1, from: 0.12, to: 0.72 };
    f.blade({ path: [[0, 109], [0, 151]], l: w, r: w, h: 1.8, bevel: 2.8, hollow: groove(F, 0.7) }, steel(P, { bevel: 1.7, fuller: F }));
    f.slab(-12, 100, 12, 109, twin(poly([[0, 102], [6, 102.6], [10.6, 106.6], [8.6, 107.6], [5, 105.6], [0, 106.4]])), (d) => 1 + Math.min(1, d) * 0.7, cast(P));
    for (const z of [100.4, 106.8]) for (const y of [-1, 1]) f.orb(0, y * 2.9, z, 0.9, 0.7, 0.9, met(P.acc));
  },
  steel(f, P) {
    haft(f, P, { wood: 0x53301c, wrap: wraps.cross(P.acc, shade(P.acc, 0.45), met(P.edge), 4.6) });
    socket(f, P, 96, 112, 3, 8);
    // A partisan: long point, two flukes swept forward from its foot.
    const w = line([0, 2.4], [0.1, 4.6], [0.9, 2.4], [1, 0]);
    f.blade({ path: [[0, 110], [0, 152]], l: w, r: w, h: 1.9, bevel: 3.6, grind: 1 }, (p) => {
      const c = steel(P, { bevel: 1.4 })(p), g = Math.sin(p.a * 0.6 + Math.sin(p.s * 1.7) * 2);
      return p.d > 1.6 && g > 0.7 ? tone(c, 1.15) : c;
    });
    for (const k of [-1, 1]) f.blade({ path: [[k * 1.6, 108.6], [k * 7.6, 110.6], [k * 9.2, 120]], l: prof([0, 2], [0.5, 2], [1, 0]), r: prof([0, 2], [0.5, 2], [1, 0]), h: 1.4, bevel: 1.6 }, steel(P, { bevel: 0.9 }));
    // A tassel of red horsehair at the socket.
    for (let i = 0; i < 9; i++) { const a = i * 0.7; f.tube([[Math.cos(a) * 2.4, Math.sin(a) * 2.4, 97], [Math.cos(a) * 4.2, Math.sin(a) * 4.2, 93], [Math.cos(a) * 3.6, Math.sin(a) * 3.6, 85 - (i % 3) * 2]], [0.9, 0.35], i & 1 ? P.acc : P.accHi); }
  },
  mithril(f, P) {
    haft(f, P, { wood: 0x4a5a78, wrap: wraps.wire(0x2c5688, P.trimHi, 4.6, 5), butt: () => shard(f, [0, 0, -29], [0, 0, -37], 1.9, [P.acc, P.accHi, 0x0c5cb8]) });
    socket(f, P, 98, 110, 2.8);
    const w = prof([0, 1.8], [0.28, 5.6], [0.6, 4], [1, 0]);
    const hole = poly([[0, 114], [1.7, 119], [0, 127], [-1.7, 119]]);
    f.blade({ path: [[0, 108], [0, 152]], l: w, r: w, h: 1.5, bevel: 2.6 }, (p) => {
      const d = hole(p.x, p.z);
      return d < 0 ? null : d < 0.6 ? met(P.edge) : steel(P, { bevel: 1.6, fuller: { w: 0.6, from: 0.5, to: 0.88, col: () => lit(P.acc) } })(p);
    });
    f.tube([[0, 0, 115], [0.7, 0, 118], [-0.7, 0, 122], [0, 0, 126]], 0.45, lit(P.acc));
    for (const k of [-1, 1]) {
      f.blade({ path: [[k, 106], [k * 7, 106], [k * 10.4, 112], [k * 9, 121]], l: prof([0, 1.5], [0.5, 1.5], [1, 0]), r: prof([0, 1.5], [0.5, 1.5], [1, 0]), h: 1.2, bevel: 1.2 }, (p) => (p.d < 0.5 ? met(P.edge) : met(P.trimHi)));
      f.blade({ path: [[k * 1.6, 104], [k * 6, 101], [k * 7.4, 96]], l: prof([0, 1.1], [1, 0]), r: prof([0, 1.1], [1, 0]), h: 1, bevel: 1 }, (p) => (p.d < 0.5 ? met(P.edge) : met(P.trim)));
    }
    gem(f, 0, 104, 1.3, [P.acc, P.accHi, 0x0c5cb8], { rim: P.edge, rz: 1.9, sides: 4 });
  },
  adamite(f, P) {
    haft(f, P, { wood: 0x24382a, wrap: (z, ang) => (((z + 60) % 3) < 0.5 ? met(P.trimLo) : tone(0x1e2e23, ((ang / Math.PI) * 6 % 1 + 1) % 1 < 0.4 ? 0.8 : 1.3)), butt: () => f.block(0, 0, -32, 2.7, 2.7, 3.4, (x, y, z, e) => met(e < 0.6 ? P.trimHi : P.trim), 1.8) });
    f.block(0, 0, 103, 3.4, 3.2, 5, (x, y, z, e) => met(e < 0.6 ? P.trimHi : P.trim), 1.8);
    // A broad glaive head with one shoulder dropped, stepped like the sword.
    const l = line([0, 5], [0.12, 5], [0.125, 3.6], [0.74, 4.6], [1, 0]), r = line([0, 5], [0.06, 7.6], [0.3, 7.6], [0.32, 6], [0.86, 5.4], [1, 0]);
    f.blade({ path: [[0, 107], [0, 151]], l, r, h: 2, bevel: 3, grind: 1.1 }, (p) => {
      if (p.t > 0.2 && p.t < 0.66 && Math.abs(p.s) < 1.1) return Math.abs(p.s) < 0.5 && p.a % 7 < 4 ? lit(P.acc) : met(shade(P.lo, 0.62));
      return p.d < 0.5 ? met(P.edge) : p.d < 2.6 ? met(P.hi) : p.d < 3.05 ? met(P.lo) : met(P.base);
    });
    gem(f, 0, 103, 1.9, [P.acc, P.accHi, 0x0e8a36], { rim: P.trimHi, sides: 6 });
  },
  titanium(f, P) {
    haft(f, P, { wood: 0x343e4a, wrap: (z, ang) => { const u = ((ang / Math.PI) * 4 + (Math.floor((z + 40) / 1.6) & 1) * 0.5) % 1; return tone(0x2b3440, u < 0.25 && u > -0.75 ? 0.7 : 1.2); } });
    socket(f, P, 97, 110, 2.8, 6);
    // Two blades with daylight between them, tied at the tip.
    for (const k of [-1, 1]) f.blade({ path: [[k * 2, 106], [k * 4.6, 113], [k * 3.8, 134], [0, 152]], l: k < 0 ? prof([0, 1.6], [0.3, 2.3], [1, 0.1]) : () => 1.1, r: k > 0 ? prof([0, 1.6], [0.3, 2.3], [1, 0.1]) : () => 1.1, h: 1.5, bevel: 1.6 }, (p) => (p.d < 0.45 ? met(P.edge) : p.side === k ? met(P.hi) : met(P.trim)));
    f.blade({ path: [[0, 143], [0, 153]], l: line([0, 1.8], [1, 0]), r: line([0, 1.8], [1, 0]), h: 1.3, bevel: 1.4 }, met(P.edge));
    for (const z of [115, 126, 136]) f.block(0, 0, z, 3, 0.9, 0.8, met(P.trim), 0.2);
    f.tube([[0, 0, 108], [0, 0, 142]], [1.1, 0.4], lit(P.acc));
    f.slab(-8, 98, 8, 108, twin(poly([[0, 100], [3, 100], [7.4, 105], [6.6, 106.4], [0, 104.6]])), 1.6, (d) => met(d < 0.5 ? P.edge : P.base));
  },
  platinum(f, P) {
    haft(f, P, { wood: 0xe0d6bc, wrap: wraps.wire(P.trim, P.edge, 5, 4) });
    socket(f, P, 98, 111, 2.9);
    const w = prof([0, 2], [0.2, 5.4], [0.5, 4.8], [1, 0]);
    const F = { w: 1.2, from: 0.1, to: 0.7 };
    f.blade({ path: [[0, 109], [0, 152]], l: w, r: w, h: 1.7, bevel: 2.6, hollow: groove(F, 0.5) }, steel(P, { bevel: 1.6, fuller: { ...F, col: (p) => { const v = Math.abs(p.s - Math.sin(p.a * 0.62) * 0.6); return v < 0.36 ? met(P.trimHi) : met(P.trimLo); } } }));
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++)
      plume(f, k * 1.6, 105 + i * 0.9, k * (1.5 - i * 0.3), 10.6 - i * 1.1, 1.6, { lo: met(P.trim), mid: met(P.base), hi: met(P.edge), vein: met(P.trimLo) }, { h: 1.7 - i * 0.22, bend: -k * 1.6 });
    gem(f, 0, 105.4, 1.7, [P.acc, P.accHi, 0x1450a0], { rim: P.trimHi });
  },
  rune(f, P) {
    haft(f, P, { wood: 0x2c2050, wrap: wraps.cross(P.trimHi, P.trimLo, lit(P.acc), 5), butt: () => shard(f, [0, 0, -29], [0, 0, -37], 2, [P.acc, P.accHi, 0x0a7cb4]) });
    socket(f, P, 97, 110, 2.9, 6);
    const w = line([0, 2], [0.2, 5.4], [0.72, 4.4], [0.78, 5.4], [1, 0]);
    f.blade({ path: [[0, 108], [0, 152]], l: w, r: w, h: 1.8, bevel: 2.2, grind: 1 }, (p) => (p.d < 0.45 ? lit(blend(P.edge, P.acc, 0.35)) : p.d < 1.6 ? blend(met(P.edge), met(P.hi), p.d / 1.6) : p.d < 2.05 ? met(P.lo) : met(P.base)));
    runes(f, [[0, 116, 0], [0, 123.4, 2], [0, 130.8, 5]], lit(P.acc), { size: 1.2, w: 0.4 });
    for (const k of [-1, 1]) {
      shard(f, [k * 2, 0, 104], [k * 9, 0, 112], 1.7, [P.base, P.edge, P.lo], { glow: false });
      shard(f, [k * 10, 0, 114], [k * 11.4, 0, 120], 1, [P.acc, P.accHi, 0x0a7cb4]);
    }
    for (const z of [58, 64, 70]) ring(f, z, 1.6, P.trim, { w: 0.7 });
  },
  dragonite(f, P) {
    haft(f, P, { wood: 0x3c1510, wrap: wraps.scale(met(P.trim), P.trimLo, met(P.trimHi), 2.6), butt: () => f.tube([[0, 0, -29], [0, 0, -33], [1.6, 0, -38]], [2.4, 0.3], horn(P.trimLo, P.trimHi, P.edge, 5)) });
    socket(f, P, 97, 110, 3);
    const wave = (k) => (t, a) => prof([0, 2], [0.2, 5], [0.7, 3.4], [1, 0])(t) + Math.sin(a * 0.5 + k) * 1.1 * ease(0.08, 0.25, t) * (1 - ease(0.8, 1, t));
    f.blade({ path: [[0, 108], [0, 152]], l: wave(Math.PI), r: wave(0), h: 1.9, bevel: 2.4, grind: 0.9 }, (p) => {
      const v = Math.abs(p.s - Math.sin(p.a * 0.5) * 0.8);
      if (p.t > 0.04 && p.t < 0.88 && v < 0.9) return lit(v < 0.42 ? P.accHi : P.acc);
      if (v < 1.35 && p.t < 0.88) return met(P.trimLo);
      return p.d < 0.5 ? met(0xffe49a) : p.d < 1.4 ? blend(met(P.edge), met(P.hi), p.d / 1.4) : met(P.base);
    });
    // The jaw the blade comes out of: horns back, fangs forward.
    for (const k of [-1, 1]) {
      f.tube([[k * 2, 0, 105], [k * 6.6, 0, 107.6], [k * 8.6, 0, 115.6]], [1.6, 0.35], horn(P.trimLo, P.trimHi, P.edge, 6));
      f.tube([[k * 2, 0, 102], [k * 7, 0, 100], [k * 10.4, 0, 94]], [1.5, 0.35], horn(P.trimLo, P.trimHi, P.edge, 6));
    }
    gem(f, 0, 104, 1.5, [P.acc, P.accHi, 0xb82a0a], { rim: P.edge, rz: 2 });
  },
};

const make = (draw, id, opts) => () => { const f = forge(opts); draw(f, PAL[id]); return f.done(); };
/** { copperspear, coppersword, ... } for the builder table. */
export const FORGED_METALS = Object.fromEntries(METALS.filter((m) => SWORDS[m.id]).flatMap((m) => [
  [`${m.id}sword`, make(SWORDS[m.id], m.id, { x: 17, y: 5, z: [-17, 92] })],
  [`${m.id}spear`, make(SPEARS[m.id], m.id, { x: 14, y: 6, z: [-40, 156] })],
]));
