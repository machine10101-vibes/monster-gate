/**
 * The weapons among the instance relics (relicModels.js draws the guardian's likeness each one carries). A relic is
 * made of what its dungeon is made of: a Sabre from the mine is a wedge of ore, one from the ice a splinter of it.
 * Shapes are in forgeKit.js units. The likeness is set on both faces, so it is seen from either side of the hunter.
 */
import { shade, hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, prof, line, saw, wraps, ring, horn, shard, bell, chain, gem, plume } from './forgeKit.js';

const mod = (a, n) => ((a % n) + n) % n;
const GOLD = 0xf1af48, IRON = 0x3a3c48, LEATHER = 0x583129;
/** Whether a jagged vein runs through (a, s): `every` apart along the weapon, `w` wide. */
const vein = (a, s, seed, every = 9, w = 0.42) => {
  const wander = Math.sin(a * 0.9 + seed) * 0.8 + Math.sin(a * 2.3 + seed * 2) * 0.45;
  return Math.abs(s - wander) < w || Math.abs(((a + s * (Math.floor(a / every) & 1 ? 1.3 : -1.1)) % every) - every / 2) < w * 0.7;
};
/** Cut faces of a crystal or a chipped stone: a tone for each, from 0.78 to 1.2. */
const cut = (a, s, seed, long = 6) => {
  const row = Math.floor(a / long + s * 0.18), side = s < 0 ? 0 : 1, over = (a / long + s * 0.18) % 1 > 0.55 ? 1 : 0;
  return 0.78 + hash3(row, side, over, seed) * 0.42;
};

/**
 * What a blade of each dungeon is: `path` (across and along, as shares of its length), widths `l` and `r` as shares of
 * its breadth, `h` its half thickness, `coat(p, c)` its colours, and `extra(f, z0, len, w)` what stands on it.
 */
const BLADES = {
  // Smoke gone hard: eaten through, and still leaking what lit it.
  sewers: (C) => ({
    path: [[0, 0], [-0.03, 0.4], [0.06, 0.75], [0.16, 1]],
    l: (t) => prof([0, 0.8], [0.4, 0.7], [0.8, 0.62], [1, 0])(t), r: (t, a) => prof([0, 0.9], [0.3, 1], [0.85, 0.8], [1, 0])(t) - (t > 0.1 && t < 0.9 ? saw(a, 5.2, 0.3, 0.2) * 0.22 : 0),
    h: 1.5, bevel: 2.4,
    coat: (p) => {
      if (p.t > 0.16 && p.t < 0.88 && Math.hypot(((p.a % 9) - 4.5) * 0.55, p.s + 0.8) < 0.9 * (1 - p.t * 0.4)) return null;
      if (Math.hypot(((p.a % 9) - 4.5) * 0.55, p.s + 0.8) < 1.45 && p.t > 0.12 && p.t < 0.92) return lit(C.eye);
      return p.d < 0.45 ? met(shade(C.ridge, 1.35)) : p.d < 1.5 ? met(C.ridge) : p.d < 1.9 ? C.dark : met(tone(C.body, 0.85 + Math.sin(p.a * 0.5 + p.s) * 0.16));
    },
  }),
  // A wedge of copper ore with the vein still in it.
  mine: (C) => ({
    path: [[0, 0], [0.02, 0.5], [-0.05, 1]], curve: false,
    l: line([0, 0.7], [0.14, 1], [0.3, 0.72], [0.52, 1.02], [0.66, 0.74], [0.84, 0.86], [1, 0]), r: line([0, 0.86], [0.2, 0.74], [0.4, 1.04], [0.58, 0.78], [0.76, 0.98], [1, 0]),
    h: 2, bevel: 3, grind: 1,
    coat: (p) => (p.t > 0.04 && p.t < 0.93 && Math.abs(p.s - Math.sin(p.a * 0.28) * 1.2) < 0.75 ? lit(cut(p.a, p.s, 3, 2.6) > 1 ? blend(C.eye, 0xffffff, 0.35) : C.eye)
      : p.d < 0.5 ? met(0xffd9b0) : p.d < 1.4 ? met(C.ridge) : tone(met(C.body), cut(p.a, p.s, 41, 5))),
    extra: (f, z, len) => { for (const [k, t, s] of [[-1, 0.3, 5], [1, 0.46, 4.2], [-1, 0.62, 3.4]]) shard(f, [k * 2, 0, z + len * t], [k * 8, 0, z + len * t + s * 1.6], 1.4, [C.eye, 0xd8fff8, shade(C.eye, 0.6)]); },
  }),
  // A splinter off the glacier, frozen to the hilt.
  ice: (C) => ({
    path: [[0, 0], [-0.05, 0.35], [-0.02, 0.7], [0.12, 1]],
    l: line([0, 0.9], [0.1, 0.72], [0.56, 0.7], [0.6, 0.5], [1, 0]), r: line([0, 0.9], [0.24, 1.05], [0.28, 0.86], [0.8, 0.8], [1, 0]),
    h: 1.9, bevel: 3.2, grind: 1,
    coat: (p) => (p.d < 0.45 ? 0xffffff : Math.abs(p.s) < 0.36 ? lit(C.eye) : p.d < 1.2 ? C.ridge : blend(C.body, C.ridge, cut(p.a, p.s, 8, 7) - 0.62)),
    extra: (f, z, len) => {
      for (const [k, t, up] of [[-1, 0.02, 9], [1, 0.05, 11], [-1, 0.16, 7], [1, 0.22, 6]]) shard(f, [k * 1.4, 0, z + len * t], [k * 7, 0, z + len * t + up], 1.5, [C.ridge, 0xffffff, C.body], { glow: false });
      // Icicles under the guard.
      for (const [x, d] of [[-5, 6], [-2.6, 4], [2.8, 4.6], [5.4, 7]]) f.tube([[x, 0, z - 1], [x * 1.04, 0, z - 1 - d]], [0.95, 0.2], horn(C.body, C.ridge, 0xffffff));
    },
  }),
  // White steel, gold down the middle, and the light of the oath let into it.
  dawnthrone: (C) => ({
    path: [[0, 0], [0, 1]], l: line([0, 0.95], [0.06, 0.95], [0.08, 0.78], [0.8, 0.86], [1, 0]), r: line([0, 0.95], [0.06, 0.95], [0.08, 0.78], [0.8, 0.86], [1, 0]),
    h: 1.8, bevel: 2.4, grind: 0.9,
    coat: (p) => {
      const s = Math.abs(p.s), arm = Math.abs(p.t - 0.66) < 0.016 && s < 2.6;
      if (((s < 0.5 && p.t < 0.8) || arm) && p.t > 0.12) return lit(C.eye);
      if ((s < 1 && p.t < 0.82) || (Math.abs(p.t - 0.66) < 0.026 && s < 3.1)) return met(GOLD);
      return p.d < 0.45 ? met(0xffffff) : p.d < 1.5 ? met(C.ridge) : p.d < 1.9 ? met(shade(C.body, 0.7)) : met(p.s < 0 ? shade(C.body, 0.92) : C.body);
    },
  }),
  // Amber chitin: one pincer, ridged, its inside edge toothed.
  varkarn: (C) => ({
    path: [[0, 0], [-0.1, 0.3], [-0.08, 0.68], [0.16, 1]],
    l: prof([0, 0.8], [0.4, 0.95], [0.8, 0.6], [1, 0]), r: (t, a) => prof([0, 0.8], [0.4, 0.8], [0.8, 0.5], [1, 0])(t) + (t > 0.14 && t < 0.84 ? saw(a, 4.6, 0.7) * 0.34 : 0),
    h: 2, bevel: 3, grind: 0.7,
    coat: (p) => (p.side > 0 && p.d < 0.6 ? 0xffe9b8 : p.d < 0.5 ? C.horn : p.a % 4.6 < 0.5 ? shade(C.body, 0.6) : Math.abs(p.s + 0.6) < 0.45 && p.t < 0.9 ? lit(C.eye) : blend(C.body, C.ridge, 0.2 + (p.a % 4.6) / 6 + p.d * 0.06)),
  }),
  // A long bone out of the barrow, the marrow burning green.
  morrow: (C) => ({
    path: [[0, 0], [-0.06, 0.4], [0, 0.72], [0.12, 1]],
    l: (t, a) => prof([0, 0.7], [0.5, 0.62], [0.85, 0.5], [1, 0])(t) + (t > 0.1 && t < 0.72 ? Math.max(0, Math.sin(a * 0.82)) * 0.2 : 0), r: prof([0, 0.8], [0.4, 0.95], [0.86, 0.7], [1, 0]),
    h: 1.9, bevel: 2.8, grind: 0.75,
    coat: (p) => (Math.abs(p.s) < 0.55 && p.t > 0.06 && p.t < 0.82 && p.a % 7.6 < 5.6 ? lit(C.eye) : Math.abs(p.s) < 1.05 && p.t < 0.86 ? shade(C.horn, 0.6) : p.side > 0 && p.d < 0.6 ? 0xffffff : p.a % 7.6 > 6.9 && p.side < 0 ? C.horn : tone(blend(C.body, C.ridge, 0.4 + p.d * 0.1), 0.94 + hash3(Math.floor(p.s * 1.4), Math.floor(p.a / 9), 0, 5) * 0.12)),
  }),
  // Bronze from under the sea, with the peal of it running down in rings.
  bellwarden: (C) => ({
    path: [[0, 0], [-0.04, 0.45], [0.1, 1]],
    l: prof([0, 0.7], [0.5, 0.62], [0.9, 0.5], [1, 0]), r: prof([0, 0.7], [0.45, 0.8], [0.76, 1.1], [1, 0]),
    h: 1.7, bevel: 2.6, grind: 0.85,
    coat: (p) => {
      const far = Math.hypot(p.s * 0.9, p.a - 6), wave = far % 7;
      if (p.d > 1.5 && p.t < 0.9 && wave < 0.6) return lit(C.eye);
      if (p.d > 1.4 && p.t < 0.9 && wave < 1.1) return met(shade(C.body, 0.6));
      return p.d < 0.45 ? met(0xffe9b8) : p.d < 1.4 ? met(C.ridge) : hash3(Math.floor(p.a / 1.5), Math.floor(p.s / 1.4), 0, 6) > 0.86 ? met(0x4c9a86) : met(tone(C.body, 0.92 + Math.min(p.d, 3) * 0.08));
    },
  }),
  // A reaping hook beaten out straight enough to swing, twine still on it.
  grimthresh: (C) => ({
    path: [[0, 0], [-0.06, 0.34], [-0.02, 0.68], [0.3, 1]],
    l: prof([0, 0.5], [0.5, 0.56], [0.8, 0.5], [1, 0]), r: prof([0, 0.6], [0.4, 0.92], [0.72, 1.06], [1, 0]),
    h: 1.5, bevel: 3, grind: 0.8,
    coat: (p) => {
      const stitch = Math.abs(p.s + 0.9), k = p.a % 5;
      if (p.t > 0.1 && p.t < 0.84 && ((stitch < 0.3) || (stitch < 1.2 && Math.abs(k - 2.5) < 0.42))) return stitch < 0.3 && k > 4 ? C.dark : 0xe8c890;
      if (p.side > 0 && p.d < 2.2) return p.d < 0.45 ? met(0xfff1d8) : met(blend(C.ridge, 0xffd9a0, 0.5 - p.d * 0.2));
      return met(hash3(Math.floor(p.a / 2), Math.floor(p.s / 1.4), 0, 12) > 0.8 ? 0x6e3a20 : tone(0x5c5a60, 0.9 + Math.sin(p.a * 0.4) * 0.14));
    },
    extra: (f, z, len) => { for (const [t, seed] of [[0.03, 1], [0.05, 2], [0.07, 3], [0.04, 4]]) f.tube([[0, 0, z + len * t], [(seed & 1 ? 1 : -1) * 6, (seed - 2.5) * 0.7, z + len * t + 3], [(seed & 1 ? 1 : -1) * (9 + seed), (seed - 2.5) * 1.2, z + len * t + 1]], [0.6, 0.25], 0xe0b060); },
  }),
  // Black iron out of the pit, barbed on the back, cracked through to the fire.
  hellmaw: (C) => ({
    path: [[0, 0], [0.04, 0.4], [-0.04, 0.75], [0.1, 1]],
    l: (t, a) => prof([0, 0.8], [0.6, 0.7], [1, 0])(t) + (t > 0.12 && t < 0.86 ? saw(a, 8.4, 0.2, 0.3) * 0.62 : 0), r: prof([0, 0.8], [0.3, 0.76], [0.74, 1.12], [1, 0]),
    h: 1.9, bevel: 2.6, grind: 0.9,
    coat: (p) => (p.t < 0.9 && p.d > 0.9 && vein(p.a, p.s, 2) ? lit(p.t < 0.5 ? 0xffb040 : C.eye) : p.d < 0.45 ? met(p.side > 0 ? 0xffb8a0 : 0x8a7a80) : p.d < 1.5 ? met(p.side > 0 ? C.ridge : 0x5a4c54) : met(tone(0x2a2026, cut(p.a, p.s, 9, 5)))),
  }),
  // A cavalry blade, slender and silver, with a thread of red glass in the fuller.
  sangrave: (C) => ({
    path: [[0, 0], [-0.07, 0.36], [-0.03, 0.7], [0.14, 1]],
    l: prof([0, 0.5], [0.9, 0.42], [1, 0]), r: prof([0, 0.56], [0.7, 0.62], [0.88, 0.56], [1, 0]),
    h: 1.6, bevel: 2.4, grind: 0.85,
    coat: (p) => {
      const g = Math.abs(p.s + 0.35);
      if (p.t > 0.05 && p.t < 0.8 && g < 0.45) return lit(p.a % 11 < 1 ? 0xffb0b0 : C.eye);
      if (p.t > 0.03 && p.t < 0.82 && g < 0.95) return C.body;
      return p.d < 0.45 ? met(0xffffff) : p.d < 1.3 ? met(C.horn) : met(tone(C.ridge, p.a % 14 < 0.6 ? 0.7 : 1.05));
    },
  }),
  // An eclipse drawn out to a point: black, and burning only at the rim.
  hollowmere: (C) => ({
    path: [[0, 0], [0.04, 0.4], [-0.02, 0.7], [0.08, 1]],
    l: (t, a) => prof([0, 0.84], [0.5, 0.7], [0.86, 0.6], [1, 0])(t) - (t > 0.2 && t < 0.8 ? saw(a + 3, 7.4, 0.86, 0.1) * 0.24 : 0), r: (t, a) => prof([0, 0.84], [0.5, 0.86], [0.86, 0.7], [1, 0])(t) - (t > 0.2 && t < 0.8 ? saw(a, 7.4, 0.86, 0.1) * 0.24 : 0),
    h: 1.8, bevel: 2.6, grind: 0.95,
    coat: (p) => (p.d < 0.45 ? lit(0xffd090) : p.d < 0.95 ? lit(C.eye) : p.d < 1.6 ? met(C.ridge) : Math.abs(p.s) < 1.7 && Math.abs((p.a % 13) - 6.5) < 1.7 && Math.hypot(p.s, (p.a % 13) - 6.5) < 1.7 && p.t < 0.86 ? (Math.hypot(p.s, (p.a % 13) - 6.5) > 1.15 ? lit(C.eye) : 0x050308) : met(tone(C.body, 0.8 + p.d * 0.1))),
  }),
  // The river's own jaw: two rows of teeth on a scaled hide.
  sobekar: (C) => ({
    path: [[0, 0], [-0.04, 0.5], [0.1, 1]],
    l: (t, a) => prof([0, 0.62], [0.6, 0.5], [1, 0.05])(t) + (t > 0.08 && t < 0.92 ? saw(a, 3.6, 0.55, 0.14) * 0.42 * (1.2 - t * 0.6) : 0), r: (t, a) => prof([0, 0.62], [0.6, 0.52], [1, 0.05])(t) + (t > 0.08 && t < 0.92 ? saw(a + 1.8, 3.6, 0.55, 0.14) * 0.42 * (1.2 - t * 0.6) : 0),
    h: 1.8, bevel: 1.8, grind: 0.7,
    coat: (p) => (p.d < 1.5 && Math.abs(p.s) > 2 * (1 - p.t * 0.8) ? (p.d < 0.5 ? 0xffffff : 0xf0e4c0) : Math.abs(p.s) < 0.4 ? lit(C.eye) : (p.a + Math.abs(p.s)) % 2.2 < 0.5 ? shade(C.body, 0.6) : blend(C.body, C.ridge, 0.3 + ((p.a + Math.abs(p.s)) % 2.2) * 0.22)),
    extra: (f, z, len) => { for (let i = 0; i < 6; i++) plume(f, -2, z + i * 1.5 - 1, -1.2 + i * 0.1, 7 - i * 0.6, 1, { lo: shade(C.horn, 0.7), mid: C.horn, hi: 0xffa890 }, { h: 0.5 }); void len; },
  }),
  // Shadow, sharpened.
  hellthrone: (C) => ({
    path: [[0, 0], [0.08, 0.25], [-0.08, 0.55], [0.04, 0.8], [0, 1]],
    l: line([0, 0.8], [0.3, 0.66], [0.34, 0.86], [0.7, 0.5], [1, 0]), r: line([0, 0.8], [0.44, 0.6], [0.48, 0.82], [0.8, 0.5], [1, 0]),
    h: 1.7, bevel: 2.4, grind: 1,
    coat: (p) => (p.d < 0.42 ? lit(0xe0b8ff) : p.d < 0.85 ? lit(C.eye) : Math.abs(p.s) < 0.35 && p.t < 0.8 ? lit(C.eye) : p.d < 1.5 ? met(C.horn) : met(tone(C.body, cut(p.a, p.s, 17, 4)))),
    extra: (f, z) => { for (const k of [-1, 1]) { shard(f, [k * 3, 0, z], [k * 9, 0, z + 7], 1.2, [C.ridge, 0xe0b8ff, C.dark], { glow: false }); shard(f, [k * 2, 0, z - 1], [k * 8, 0, z - 4], 1, [C.ridge, 0xe0b8ff, C.dark], { glow: false }); } },
  }),
  // A court dagger, for a court matter.
  sunlesscourt: (C) => ({
    path: [[0, 0], [0, 1]], l: line([0, 0.5], [0.1, 0.46], [1, 0]), r: line([0, 0.5], [0.1, 0.46], [1, 0]),
    h: line([0, 2], [1, 0.5]), bevel: 8, grind: 0.95,
    coat: (p) => (p.d < 0.4 ? met(0xffffff) : Math.abs(p.s) < 0.42 ? (p.a % 5 < 3.4 && p.t < 0.8 ? lit(C.eye) : met(C.horn)) : met(p.s < 0 ? C.ridge : blend(C.ridge, C.horn, 0.7))),
    extra: (f, z) => {
      for (const k of [-1, 1]) f.tube([[0, 0, z - 1], [k * 6, 0, z], [k * 8, 0, z + 5], [k * 5.4, 0, z + 9]], [1.2, 0.3], (t) => met(t > 0.8 ? 0xffffff : C.horn));
      f.tube([[-1.4, 0, z - 9], [-3.4, 0, z - 15], [-2.2, 0, z - 20]], [0.7, 0.3], lit(C.eye));
    },
  }),
  // Volcano glass, knapped, with the mountain's blood in the cracks.
  volcano: (C) => ({
    path: [[0, 0], [-0.08, 0.4], [0.02, 0.75], [0.2, 1]],
    l: line([0, 0.8], [0.2, 0.92], [0.28, 0.7], [0.5, 0.8], [0.56, 0.58], [0.8, 0.5], [1, 0]), r: line([0, 0.8], [0.14, 0.7], [0.36, 0.98], [0.44, 0.78], [0.72, 0.84], [1, 0]),
    h: 1.9, bevel: 2.8, grind: 1,
    coat: (p) => (p.t < 0.92 && p.d > 0.6 && vein(p.a, p.s, 5, 8) ? lit(Math.abs(p.s) < 0.7 ? 0xffd070 : C.eye) : p.d < 0.45 ? 0x9a8a98 : met(tone(blend(C.body, 0x120c12, 0.4), cut(p.a, p.s, 23, 4.4)))),
  }),
  // A bolt, caught.
  skyrend: (C) => ({
    path: [[0, 0], [-0.09, 0.24], [0.1, 0.36], [-0.05, 0.62], [0.12, 0.72], [0.02, 1]], curve: false,
    l: line([0, 0.6], [0.7, 0.52], [1, 0]), r: line([0, 0.6], [0.7, 0.52], [1, 0]),
    h: 1.6, bevel: 2, grind: 1,
    coat: (p) => (Math.abs(p.s) < 0.5 ? lit(0xe8fbff) : Math.abs(p.s) < 1.05 ? lit(C.eye) : p.d < 0.45 ? met(0xffffff) : p.d < 1.2 ? met(C.ridge) : met(C.body)),
    extra: (f, z) => { for (const k of [-1, 1]) for (let i = 0; i < 4; i++) plume(f, k * 1.6, z - 1 + i * 0.7, k * (1.7 - i * 0.3), 9 - i * 1.4, 1.3, { lo: C.body, mid: C.ridge, hi: 0xffffff, vein: C.horn }, { h: 1 - i * 0.12, bend: k }); },
  }),
  // A chip off a titan's doorstep, gold run into the joints.
  titanfold: (C) => ({
    path: [[0, 0], [0, 1]], curve: false,
    l: line([0, 0.95], [0.9, 0.8], [0.901, 0.8], [1, 0.62]), r: line([0, 0.95], [0.66, 0.84], [1, -0.4]),
    h: 2.3, bevel: 1.8, grind: 1.2,
    coat: (p) => {
      const row = Math.floor(p.a / 6), e = Math.min(p.a % 6, Math.abs(p.s - (row & 1 ? 1.4 : -1.2)));
      return p.d < 0.45 ? 0xf0dcc0 : e < 0.36 ? (p.t < 0.8 ? lit(C.eye) : met(GOLD)) : tone(C.body, 0.82 + hash3(Math.floor(p.a / 1.3), Math.floor(p.s / 1.3), row, 3) * 0.34);
    },
  }),
  // A snake with an edge on it, going side to side the way they do, water down the middle.
  drycistern: (C) => ({
    path: [[0, 0], [0.07, 0.16], [-0.06, 0.38], [0.06, 0.6], [-0.03, 0.8], [0.02, 1]],
    l: line([0, 0.86], [0.1, 0.72], [0.8, 0.66], [1, 0]), r: line([0, 0.86], [0.1, 0.72], [0.8, 0.66], [1, 0]),
    h: 1.9, bevel: 2.2, grind: 0.9,
    coat: (p) => {
      if (Math.abs(p.s) < 0.5 && p.t > 0.05 && p.t < 0.86) return p.a % 9 < 7.4 ? lit(p.a % 9 < 1.4 ? 0xe4faff : C.eye) : met(C.ridge);
      if (Math.abs(p.s) < 1.05 && p.t < 0.9) return met(shade(C.body, 0.5));
      if (p.d < 0.45) return met(0xffe9b0);
      if (p.d < 1.4) return met(C.ridge);
      const v = (p.a + Math.abs(p.s) * 0.9) % 2.6;
      return v < 0.5 ? met(shade(C.body, 0.55)) : hash3(Math.floor(p.a / 2.6), p.s > 0 ? 1 : 0, 0, 8) > 0.84 ? C.horn : met(tone(C.body, 1.25 - v * 0.14));
    },
    // Two small heads look out over the guard.
    extra: (f, z) => { for (const k of [-1, 1]) { f.tube([[k * 2, 0, z - 1], [k * 6.4, 0, z + 5], [k * 5, 0, z + 9.6], [k * 7.4, 0, z + 12]], [1.5, 1], (t) => met((t * 9) % 1 < 0.2 ? shade(C.body, 0.55) : C.ridge)); f.orb(k * 8.6, 0, z + 12.2, 2.4, 1.6, 1.5, met(C.ridge)); for (const y of [-1, 1]) f.orb(k * 8.8, y * 1.2, z + 12.8, 0.6, 0.6, 0.6, lit(C.eye)); } },
  }),
  // Straight out of the fire, and not going to cool.
  emberdeep: (C) => ({
    path: [[0, 0], [-0.04, 0.45], [0.1, 1]],
    l: prof([0, 0.76], [0.6, 0.68], [1, 0]), r: prof([0, 0.76], [0.5, 0.94], [0.84, 0.7], [1, 0]),
    h: 1.8, bevel: 2.4, grind: 0.9,
    coat: (p) => {
      const heat = p.t + (hash3(Math.floor(p.a), Math.floor(p.s), 0, 4) - 0.5) * 0.16 - p.d * 0.02;
      if (heat > 0.86) return lit(0xfff0b0);
      if (heat > 0.68) return lit(C.horn);
      if (heat > 0.5) return lit(C.eye);
      return vein(p.a, p.s, 8, 7, 0.36) ? lit(C.eye) : p.d < 0.45 ? met(C.ridge) : met(tone(C.body, cut(p.a, p.s, 31, 4)));
    },
  }),
  // A pen: the nib of one, cut for a large hand, with the small print up either side of the slit. It is not dry.
  storybook: (C) => ({
    path: [[0, 0], [0, 1]], curve: false,
    l: line([0, 0.62], [0.1, 0.5], [0.24, 0.98], [0.42, 1.04], [0.62, 0.66], [0.84, 0.24], [1, 0]), r: line([0, 0.62], [0.1, 0.5], [0.24, 0.98], [0.42, 1.04], [0.62, 0.66], [0.84, 0.24], [1, 0]),
    h: 1.7, bevel: 1.7, grind: 0.8,
    coat: (p) => {
      const s = Math.abs(p.s), hole = Math.hypot(p.s, p.a - 8.6);
      if (hole < 1.25) return null;
      if (hole < 2) return met(GOLD);
      if (p.a > 9 && s < 0.34) return p.t > 0.6 ? lit(C.eye) : 0x07080c;
      if (p.t > 0.72 + Math.sin(p.s * 2) * 0.03) return p.s < -0.4 && p.t < 0.84 ? 0xa8b8f0 : C.dark;
      if (p.d < 0.45) return met(0xfff0c8);
      if (p.d < 1.1) return met(GOLD);
      const row = mod(p.a, 1.5) < 0.62;
      return row && p.t > 0.06 && s > 0.9 && hash3(Math.floor(p.a / 1.5), Math.floor(p.s * 1.3), 0, 5) > 0.24 ? met(C.ridge) : met(tone(C.body, p.s < 0 ? 1.15 : 0.9));
    },
    // The drop it has been carrying about, and what it has run down and written on the way.
    extra: (f, z, len) => {
      f.orb(0, 0, z + len - 2.2, 1.5, 1.5, 2.4, (x, y, q) => (x < -0.2 && q > 0 && q < 0.6 ? 0xd8e4ff : q < -0.5 ? lit(C.eye) : C.dark));
      for (const s of [-1, 1]) f.tube([[s * 2.4, 0, z + 0.6], [s * 6.6, 0, z + 3.4], [s * 9, 0, z + 1.2], [s * 7.4, 0, z - 1.4], [s * 5.8, 0, z + 0.8]], [1.1, 0.7], (t, q, x, y, w, side) => (side > 0.5 ? 0xe0d8c4 : mod(t * 13, 1) < 0.4 ? 0x3c3840 : C.ridge));
    },
  }),
};

/** Hilt of a relic: bound grip, two collars and a pommel in the dungeon's stuff. */
function hilt(f, C, key, z0, z1, r) {
  const wrap = {
    dawnthrone: wraps.wire(GOLD, 0xffffff, 5, 4), hellthrone: wraps.cross(C.ridge, C.dark, lit(C.eye), 4.6), sangrave: wraps.wire(C.ridge, 0xffffff, 4, 5),
    varkarn: wraps.scale(C.body, C.dark, C.horn, 2.6), sobekar: wraps.scale(C.body, C.dark, C.ridge, 2.2), drycistern: wraps.scale(C.horn, C.dark, C.ridge, 2.3), hollowmere: wraps.cross(C.ridge, C.dark, met(C.horn), 4.8),
    ice: wraps.rag(0xe8f0f8, 0xa8bccc, 3), grimthresh: wraps.rag(0xc8a060, 0x7a5a30, 5), sewers: wraps.rag(0x4a4460, 0x1a1626, 7), morrow: wraps.rag(0x9a8a70, 0x4c4030, 2), storybook: wraps.rag(0xa89e88, 0x38353c, 4),
  }[key] ?? wraps.wind(LEATHER, shade(LEATHER, 0.5), 2.4);
  f.lathe(z0, z1, (z) => r + Math.sin(((z - z0) / (z1 - z0)) * Math.PI) * 0.25, wrap);
  ring(f, z0 + 0.3, r, C.metal, { w: 0.9 });
  ring(f, z1 - 0.3, r, C.metal, { w: 0.9 });
}
const pommel = (f, C, z) => {
  f.orb(0, 0, z, 2.6, 2.5, 2.4, (x, y, q) => met(Math.abs(q) < 0.16 ? shade(C.metal, 0.6) : q > 0.4 ? C.metal : tone(C.metal, 0.85)));
  gem(f, 0, z, 1.35, [C.eye, blend(C.eye, 0xffffff, 0.6), shade(C.eye, 0.6)], { rim: C.metal, h: 2.1 });
  f.lathe(z - 4.4, z - 1.8, prof([z - 4.4, 0.25], [z - 1.8, 1.5]), met(C.metal), { sides: 6 });
};

function blade(f, C, key, small, bust) {
  const top = small ? 36 : 66.6, z0 = small ? 8.6 : 11, len = top - z0, w = small ? 5 : 6.8;
  const B = BLADES[key](C);
  const R = (fn) => (t, a) => Math.max(0, (typeof fn === 'function' ? fn(t, a) : fn) * w);
  f.blade({ path: B.path.map(([x, t]) => [x * len * 0.62, z0 + t * len]), l: R(B.l), r: R(B.r), h: B.h, bevel: small ? B.bevel * 0.8 : B.bevel, grind: B.grind ?? 0.85, curve: B.curve ?? true }, B.coat);
  // The guard: two horns of the class's metal, swept as the dungeon's blades are.
  const up = { dawnthrone: 0, sangrave: 5, morrow: 5, hellmaw: -3.4, hollowmere: -2.4, sewers: 3, varkarn: 6 }[key] ?? 2.4, k = small ? 0.68 : 1;
  for (const s of [-1, 1]) {
    f.tube([[0, 0, z0 - 1], [s * 7 * k, 0, z0 - 1 + up * 0.2], [s * 12.6 * k, 0, z0 - 1 + up * k]], [2 * k + 0.3, 0.6], (t, q, x, y, z, side) => met(t > 0.9 ? 0xffffff : (t * 9) % 1 < 0.18 ? shade(C.metal, 0.6) : tone(C.metal, side > 0 ? 1.08 : 0.9)));
  }
  B.extra?.(f, z0, len, w);
  hilt(f, C, key, small ? -7.6 : -10.4, z0 - 2, small ? 1.65 : 1.9);
  pommel(f, C, small ? -9.4 : -12.6);
  bust(0, small ? 15.5 : 15.6, small ? 1.5 : 2, small ? 0.5 : 0.62);
}

/** A head laid across the haft: turned about x, from -hx to hx, `r(x)` round, squared off by `pow`. */
function drum(f, cz, hx, r, paint, { pow = 2, flat = 1 } = {}) {
  f.fill(-hx, -14, cz - 16, hx, 14, cz + 16, (x, y, z) => {
    const R = r(x), a = Math.abs(y) / (R * flat), b = Math.abs(z - cz) / R, d = (a ** pow + b ** pow) ** (1 / pow);
    return d <= 1 ? paint(x, Math.atan2(z - cz, y), d, y, z - cz) : null;
  });
}
const band = (f, cz, x, r, c, w = 0.9, o = {}) => drum(f, cz, 20, (q) => (Math.abs(q - x) < w ? r + 0.7 * Math.sqrt(Math.max(0, 1 - ((q - x) / w) ** 2)) : 0.01), (q, a, d) => (Math.abs(q - x) < w && d > 0.4 ? met(tone(c, 1.12 - Math.abs(q - x) / w * 0.4)) : null), o);

const HEADS = {
  // The nest: a clutch of green scales banded in ivory, an egg at each end.
  budge(f, C, z) {
    drum(f, z, 15, (x) => 8.6 - Math.abs(x) * 0.08, (x, a, d) => { const row = Math.floor(x / 2.4), u = ((a / Math.PI) * 5 + (row & 1) * 0.5 + 10) % 1, v = x / 2.4 - row; return d < 0.8 ? C.body : Math.hypot((u - 0.5) * 1.6, v - 0.1) > 0.78 ? shade(C.body, 0.55) : blend(C.body, C.ridge, 0.75 - v * 0.6); }, { flat: 0.8 });
    for (const s of [-1, 1]) { f.orb(s * 14.4, 0, z, 4.6, 5.4, 7, (x, y, q) => (hash3(Math.floor(y * 4), Math.floor(q * 4), s, 3) > 0.8 ? 0xc8a868 : x * s > 0.6 ? 0xffffff : C.horn)); band(f, z, s * 11.6, 8.2, C.metal, 1, { flat: 0.8 }); for (let i = -1; i < 2; i++) f.tube([[s * 6 + i * 3, 0, z + 7], [s * 7 + i * 3.6, 0, z + 12]], [1.3, 0.25], horn(0xc8b080, C.horn, 0xffffff)); }
  },
  // A drain cover and what comes up through it.
  sewers(f, C, z) {
    drum(f, z, 16, (x) => (Math.abs(x) > 12.6 ? 9.2 : 7.2), (x, a, d) => { const k = Math.abs(x); if (k > 12.6) return d > 0.86 && Math.abs(((a / Math.PI) * 6 + 12) % 1 - 0.5) < 0.18 ? met(0xc8c0e0) : k > 15.4 && Math.abs(((a / Math.PI) * 4 + 8) % 1 - 0.5) < 0.2 && d < 0.8 && d > 0.25 ? lit(C.eye) : met(d > 0.92 ? C.ridge : 0x3a3450); return Math.abs(((a / Math.PI) * 8 + 16) % 1 - 0.5) < 0.16 ? lit(C.eye) : met(tone(C.body, 0.9 + hash3(Math.floor(x / 2), Math.floor(a * 3), 0, 2) * 0.3)); }, { flat: 0.86 });
    for (const [x, d] of [[-9, 6], [-5, 3.4], [5.6, 4], [9.4, 7.4]]) f.tube([[x, 0, z - 6], [x + 0.5, 0, z - 7 - d]], [1.2, 0.35], lit(C.eye));
    for (const s of [-1, 1]) band(f, z, s * 9.6, 7.2, C.metal, 0.8, { flat: 0.86 });
  },
  // A powder keg hooped in gold, flukes of an anchor at either end.
  piratecove(f, C, z) {
    drum(f, z, 13, (x) => 9 - (x / 13) ** 2 * 2, (x, a, d) => { const u = ((a / Math.PI) * 9 + 18) % 1; return d < 0.82 ? 0x3a2014 : u < 0.12 ? 0x2a160c : tone(0x7a4a28, 0.86 + hash3(Math.floor((a / Math.PI) * 9), Math.floor(x / 5), 0, 4) * 0.3); }, { flat: 0.84 });
    for (const x of [-10.4, -4.6, 4.6, 10.4]) band(f, z, x, 9 - (x / 13) ** 2 * 2, x * x > 50 ? GOLD : IRON, 1, { flat: 0.84 });
    for (const s of [-1, 1]) { f.block(s * 14, 0, z, 2, 4.4, 5.4, (x, y, q, e) => met(e < 0.6 ? 0x9aa0ac : IRON), 1.6); f.tube([[s * 14, 0, z], [s * 18.4, 0, z + 5], [s * 16, 0, z + 11.4]], [2, 0.5], (t) => met(t > 0.82 ? 0xd8dce4 : 0x5a5e6a)); f.tube([[s * 14, 0, z], [s * 18.4, 0, z - 5], [s * 16, 0, z - 11.4]], [2, 0.5], (t) => met(t > 0.82 ? 0xd8dce4 : 0x5a5e6a)); }
    chain(f, [[-10, 6.4, z - 3], [0, 8, z - 8], [10, 6.4, z - 3]], GOLD, 0.9);
  },
  // Two great shells back to back, coral grown over the join.
  tide(f, C, z) {
    for (const s of [-1, 1]) drum(f, z, 18, (x) => { const t = (x * s) / 17; return t < 0 || t > 1 ? 0.01 : 5 + 5.6 * Math.sin(t * 2.2); }, (x, a, d) => { const t = (x * s) / 17; if (t < 0 || t > 1) return null; const rib = ((a / Math.PI) * 9 + 18) % 1; return d < 0.78 ? C.body : t > 0.93 ? 0xffffff : rib < 0.2 ? shade(C.body, 0.8) : blend(C.body, C.ridge, t * 0.9 + (rib > 0.5 ? 0.15 : 0)); }, { flat: 0.76 });
    for (let i = 0; i < 9; i++) { const a = i * 0.72 + 0.3, r = 6.6; f.tube([[Math.sin(i * 2.1) * 2.6, Math.cos(a) * r * 0.76, z + Math.sin(a) * r], [Math.sin(i * 1.3) * 4, Math.cos(a) * r * 1.1, z + Math.sin(a) * r * 1.4]], [1.2, 0.5], (t) => (t > 0.75 ? 0xffd8c8 : 0xf07a68)); }
    for (const [x, q] of [[-12, 6], [12, 6], [-13, -6], [13, -6]]) f.orb(x, 0, z + q, 1.7, 6.6, 1.7, (dx, dy, dz) => (dx < 0 && dz > 0.2 ? 0xffffff : 0xe8f4ff));
  },
  // A beetle's back split down the seam, its horns turned outward.
  varkarn(f, C, z) {
    drum(f, z, 16, (x) => 9.4 * Math.sqrt(Math.max(0.05, 1 - (Math.abs(x) / 19) ** 2.4)), (x, a, d) => { const k = Math.abs(x); return d < 0.8 ? shade(C.body, 0.6) : k < 0.5 ? lit(C.eye) : k % 3.2 < 0.5 ? shade(C.body, 0.55) : blend(C.body, C.ridge, 0.25 + (k % 3.2) / 5 + Math.max(0, Math.sin(a)) * 0.3); }, { flat: 0.82, pow: 2.4 });
    for (const s of [-1, 1]) {
      f.tube([[s * 13, 0, z + 2], [s * 20, 0, z + 6], [s * 17.6, 0, z + 13]], [2.6, 0.35], horn(shade(C.body, 0.7), C.ridge, C.horn, 7));
      f.tube([[s * 13, 0, z - 2], [s * 19, 0, z - 5], [s * 17, 0, z - 10.6]], [2.2, 0.35], horn(shade(C.body, 0.7), C.ridge, C.horn, 7));
      for (const y of [-1, 1]) f.tube([[s * 6, y * 6.6, z - 4], [s * 9.6, y * 9, z - 9], [s * 8, y * 7, z - 13]], [0.9, 0.3], C.ridge);
    }
  },
  // An anvil with the storm in it, wings folded back along the sides.
  skyrend(f, C, z) {
    f.block(0, 0, z, 15, 6.2, 7.4, (x, y, q, e) => { const zig = Math.abs(q - z - Math.abs(((x + 30) % 8) - 4) * 1.3 + 2.6); return zig < 0.55 && Math.abs(x) < 13 ? lit(0xe8fbff) : zig < 1.2 && Math.abs(x) < 13 ? lit(C.eye) : met(e < 0.6 ? 0xffffff : e < 1.3 ? C.ridge : C.body); }, 1.4);
    for (const s of [-1, 1]) {
      f.block(s * 15.4, 0, z, 2, 7.2, 8.6, (x, y, q, e) => met(e < 0.7 ? 0xffffff : C.horn), 1.8);
      for (const y of [-6.8, 6.8]) for (let i = 0; i < 5; i++) plume(f, s * 3, z + 5 - i * 1.7, s * (1.1 + i * 0.12), 13 - i * 1.4, 1.5, { lo: C.body, mid: C.ridge, hi: 0xffffff, vein: C.horn }, { y, h: 0.6, bend: s });
    }
  },
  // A stump bound in rope, sheaves tied on behind, and a grin cut in either end.
  grimthresh(f, C, z) {
    drum(f, z, 15, (x) => 8.8 + Math.sin(x * 0.7) * 0.3, (x, a, d, y, q) => {
      if (Math.abs(x) > 14) { const r = d * 8.8; return Math.abs(q + 2.4 - Math.abs(y) * 0.3) < 1 && Math.abs(y) < 5 && Math.floor(y + 20) & 1 ? lit(C.eye) : (Math.abs(y) > 2 && Math.abs(y) < 4.2 && q > 1 && q < 1 + (4.6 - Math.abs(y)) * 0.8) ? lit(C.eye) : r % 1.9 < 0.4 ? 0x8a4c1c : 0xd98a40; }
      const u = ((a / Math.PI) * 7 + 14) % 1; return d < 0.84 ? C.body : u < 0.14 ? shade(C.body, 0.5) : blend(C.body, C.ridge, Math.sin(u * Math.PI) * 0.8);
    }, { flat: 0.86 });
    for (const x of [-9, 9]) for (const o of [-1.1, 0.1, 1.3]) band(f, z, x + o, 8.8, 0xc8a060, 0.65, { flat: 0.86 });
    for (let i = 0; i < 12; i++) { const s = i & 1 ? 1 : -1, y = (i % 5) - 2; f.tube([[s * 2, y, z + 7], [s * (5 + i * 0.3), y * 1.4, z + 12], [s * (8 + i * 0.6), y * 1.8, z + 15 - (i % 3) * 2]], [0.6, 0.35], i % 3 ? 0xe0b060 : 0xf4d890); }
  },
};

function hammer(f, C, key, bust) {
  const z = 40;
  f.lathe(6, z, 2, key === 'tide' ? (q, a) => tone(0x8a7a6a, 0.9 + Math.sin(a * 2 + q * 0.4) * 0.16) : key === 'skyrend' ? (q) => met(q % 5 < 0.7 ? C.horn : 0x4a5878) : key === 'varkarn' ? (q) => (q % 4 < 0.6 ? shade(C.body, 0.6) : C.body) : (q, a) => tone(0x6e4426, 0.88 + Math.sin(a * 3 + Math.sin(q * 0.2)) * 0.16));
  for (const q of [14, 21, 28]) ring(f, q, 2, C.metal, { w: 1 });
  HEADS[key](f, C, z);
  hilt(f, C, key, -10.4, 11, 2.05);
  pommel(f, C, -12.6);
  bust(0, 52, key === 'tide' ? 9.4 : 8.4, 0.74);
}

/** A staff's rod, and what its crown is made of. `z` is the middle of the crown. */
const STAFFS = {
  mine(f, C, z) {
    f.lathe(-32, z - 8, 1.9, (q, a) => { const v = Math.abs((((a / Math.PI) * 1.5 + q * 0.06) % 1 + 1) % 1 - 0.5); return v < 0.09 ? lit(C.eye) : met(tone(C.body, 0.86 + hash3(Math.floor(q / 3), Math.floor(a * 2), 0, 3) * 0.32)); });
    for (const s of [-1, 1]) { f.tube([[0, 0, z - 14], [s * 11, 0, z - 8], [s * 13.4, 0, z + 4], [s * 8, 0, z + 15]], [2.6, 0.5], horn(C.body, C.ridge, 0xffe8d0, 8)); for (const [t, l] of [[-6, 5], [2, 6]]) shard(f, [s * 11.6, 0, z + t], [s * (16 + l * 0.4), 0, z + t + l], 1.3, [C.eye, 0xd8fff8, shade(C.eye, 0.6)]); }
  },
  deeps(f, C, z) {
    f.lathe(-32, z - 8, prof([-32, 1.6], [20, 2.1], [z - 8, 2.4]), (q, a) => tone(0x4a4660, 0.82 + hash3(Math.floor(q / 2.2), Math.floor(a * 2.4), 0, 9) * 0.4));
    for (const [y, x, up] of [[-5, -4, 5], [2, 5, 4], [14, -4.6, 5], [24, 4, 6]]) shard(f, [0, 0, y], [x, x * 0.4, y + up], 1.3, [C.eye, 0xffe0ff, C.body]);
    for (const [x, up, r] of [[-13, 9, 2.4], [13, 9, 2.4], [-9, 17, 2.8], [9, 17, 2.8], [0, 24, 3]]) shard(f, [x * 0.5, 0, z - 9], [x, 0, z + up], r, [C.ridge, 0xffe0ff, C.body], { glow: Math.abs(x) !== 13 });
  },
  tide(f, C, z) {
    f.lathe(-32, z - 8, 1.9, (q, a) => { const v = (((a / Math.PI) * 2 + q * 0.09) % 1 + 1) % 1; return v < 0.12 ? 0xffffff : v < 0.3 ? C.ridge : tone(C.body, 0.9 + Math.sin(q * 0.4) * 0.12); });
    for (const s of [-1, 1]) { f.tube([[0, 0, z - 14], [s * 10, 0, z - 11], [s * 15, 0, z], [s * 10.6, 0, z + 11], [s * 14.6, 0, z + 17]], [2.4, 0.4], horn(C.body, C.ridge, 0xffffff, 9)); for (let i = 0; i < 4; i++) plume(f, s * (11.6 + Math.sin(i * 0.9) * 2), z - 8 + i * 5, s * (1.5 - i * 0.22), 8 - i * 0.7, 1.9, { lo: C.body, mid: C.ridge, hi: C.horn, vein: C.eye }, { h: 0.5 }); }
    f.orb(0, 0, z + 16, 4.4, 4.4, 4.4, (x, y, q) => (x < -0.1 && q > 0.3 ? 0xffffff : q < -0.5 ? 0xa8c8d8 : 0xe8f8ff));
  },
  velthra(f, C, z) {
    f.lathe(-32, z - 6, (q) => 1.8 + Math.sin(q * 0.45) * 0.3, (q, a) => tone(0x5a3e2a, 0.8 + hash3(Math.floor(q / 4), Math.floor(a * 3), 0, 6) * 0.36));
    f.tube(Array.from({ length: 26 }, (_, i) => [Math.cos(i * 0.8) * 2.5, Math.sin(i * 0.8) * 2.5, -16 + i * 2.6]), 0.75, C.body);
    for (const [q, a] of [[4, 1.4], [16, -1.3], [28, 1.2], [37, -1.5]]) plume(f, Math.sign(a) * 2, q, a, 6.4, 1.8, { lo: shade(C.body, 0.8), mid: C.ridge, hi: 0xd8f08a });
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) plume(f, s * 3, z - 5 + i * 2.2, s * (2 - i * 0.42), 16 - Math.abs(i - 2), 4, { lo: shade(C.horn, 0.6), mid: C.horn, hi: 0xff9aa8, vein: shade(C.horn, 0.5) }, { h: 0.8, y: i & 1 ? 0.8 : -0.8, bend: s * 1.4 }); f.tube([[s * 3, 0, z - 10], [s * 13, 0, z - 8], [s * 18, 0, z + 2], [s * 13, 0, z + 9]], [1.5, 0.3], horn(shade(C.body, 0.7), C.body, C.ridge, 7)); }
  },
  bellwarden(f, C, z) {
    f.lathe(-32, z + 2, 1.9, (q, a) => (mod(q, 9) < 1 ? met(C.ridge) : met(hash3(Math.floor(q / 1.6), Math.floor(a * 2), 0, 2) > 0.8 ? 0x4c9a86 : tone(C.body, 0.86 + Math.sin(q * 0.7) * 0.1))));
    for (const s of [-1, 1]) { f.tube([[0, 0, z - 13], [s * 13, 0, z - 9], [s * 16.4, 0, z + 3], [s * 9, 0, z + 14], [0, 0, z + 17]], [1.9, 1.5], (t) => met((t * 14) % 1 < 0.14 ? shade(C.body, 0.6) : C.ridge)); bell(f, s * 15.6, 0, z - 13, 2.6, C.ridge, { clap: C.eye }); f.tube([[s * 14.8, 0, z - 7], [s * 15.6, 0, z - 11.4]], 0.5, met(C.metal)); }
    bell(f, 0, 0, z + 21, 3, C.ridge, { up: true, clap: C.eye });
  },
  quagmaw(f, C, z) {
    f.lathe(-32, z - 8, (q) => 1.9 + (mod(q, 11) < 1.4 ? 0.6 : 0), (q, a) => (mod(q, 11) < 1.4 ? shade(C.body, 1.3) : tone(blend(0x4a4a2c, C.body, 0.5), 0.84 + hash3(Math.floor(a * 3), Math.floor(q / 6), 0, 7) * 0.34)));
    for (const s of [-1, 1]) {
      // Two more necks, each with its lamp.
      f.tube([[0, 0, z - 15], [s * 9, 0, z - 13], [s * 14.6, 0, z - 3], [s * 11.6, 0, z + 7], [s * 15.6, 0, z + 12]], [2.9, 1.7], (t, q, x, y, w, side) => (side * s > 0.6 ? 0xc8cc7a : (t * 26) % 1 < 0.2 ? shade(C.body, 0.6) : C.body));
      f.orb(s * 16.6, 0, z + 13, 3.6, 2.7, 2.3, (x, y, q) => (q > 0.3 ? C.ridge : C.body)); f.orb(s * 17.8, 0, z + 14.4, 0.9, 2.9, 0.7, lit(C.eye));
      for (const t of [0.2, 0.7]) f.tube([[s * (18 + t), 0, z + 12], [s * (18.4 + t), 0, z + 9.8]], [0.5, 0.2], 0xfff4d0);
      f.tube([[s * 9, 0, z - 13], [s * 9.4, 0, z - 20]], 0.35, C.ridge); f.orb(s * 9.4, 0, z - 22, 2, 2, 2.4, (x, y, q) => (Math.abs(q) > 0.75 ? met(C.metal) : lit(C.eye)));
    }
  },
  blackrock(f, C, z) {
    f.lathe(-32, z - 7, 2, (q, a) => (mod(q, 12) < 2 ? met(C.metal) : met(tone(C.body, ((a / Math.PI) * 4 + 8) % 1 < 0.2 ? 0.65 : 1))), { sides: 8 });
    for (const q of [-20, -8, 4, 16, 28]) for (const y of [-1, 1]) f.orb(0, y * 2.1, q, 0.8, 0.5, 0.8, lit(C.eye));
// The crown stands behind the brow: five points leaning out, rivets round the band.
    const point = (k) => Math.max(17 - k * 2.6, 13 - Math.abs(k - 7) * 2.8, 17 - Math.abs(k - 14.6) * 2.4);
    f.slab(-22, z - 4, 22, z + 22, (x, q) => { const h = q - z, k = Math.abs(x) / (1 + Math.max(0, h) * 0.014); return Math.max(k - 14.6, -(h + 3), (h - Math.max(8, point(k))) * 0.4); }, 2.4, (d, y, x, q, h) => {
      const k = Math.abs(x) / (1 + Math.max(0, q - z) * 0.014), up = q - z;
      if (Math.abs(up - 6.4) < 0.5 && Math.abs(y) > h - 0.9) return lit(C.eye);
      if (up < 6.4 && up > 3 && Math.hypot(mod(k, 3.6) - 1.8, up - 4.7) < 0.8 && Math.abs(y) > h - 0.9) return met(C.metal);
      return d < 0.42 ? met(C.ridge) : d < 0.8 ? met(shade(C.body, 0.55)) : met(up > 7 ? C.body : shade(C.body, 1.25));
    });
  },
  riddletomb(f, C, z) {
    f.lathe(-32, z - 7, 1.9, (q, a) => { const k = Math.floor(q / 3); return mod(q, 12) < 0.9 ? met(0xffe9a6) : k & 1 ? tone(C.ridge, ((a / Math.PI) * 5 + 10) % 1 < 0.2 ? 0.7 : 1) : met(C.body); });
    // The winged sun: three ranks of feathers a side.
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) plume(f, s * (3 + i * 1.5), z + 16.6 - i * 0.5 - r * 0.9, s * (1.02 + i * 0.16 + r * 0.1), 17 - r * 4 - i * 0.7, 1.7, { lo: r === 1 ? shade(C.ridge, 0.8) : met(shade(C.body, 0.8)), mid: r === 1 ? C.ridge : met(C.body), hi: met(0xffe9a6), vein: r === 1 ? met(C.body) : C.ridge }, { h: 0.8 + r * 0.5 });
    f.slab(-8, z + 8, 8, z + 24, (x, q) => Math.hypot(x, q - z - 16) - 5, 1.6, (d) => (d < 1 ? met(0xffe9a6) : lit(d < 2 ? C.eye : 0xe8fffa)));
  },
  orrery(f, C, z) {
    f.lathe(-32, z - 7, 1.8, (q, a) => { const s = hash3(Math.floor(q * 1.2), Math.floor(a * 2.4), 0, 12); return mod(q, 13) < 1 ? met(C.horn) : s > 0.93 ? lit(0xfff4d0) : s > 0.88 ? lit(C.ridge) : tone(C.body, 0.95 + Math.sin(q * 0.2) * 0.12); });
    // Three hoops about the sun, each canted, with a planet on it.
    for (const [r, c, y, a] of [[16.6, C.horn, 0, 0.6], [14, C.metal, 3.4, 2.4], [18.6, 0xb87828, -3, 4.2]]) {
      f.tube(Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * Math.PI * 2; return [Math.sin(t) * r, Math.sin(t + a) * y, z + Math.cos(t) * r]; }), 0.62, met(c), { curve: false });
      f.orb(Math.sin(a) * r, Math.sin(a * 2) * y, z + Math.cos(a) * r, 2, 2, 2, (x, v, q) => (q > 0.3 ? 0xffffff : a < 1 ? C.ridge : a < 3 ? 0xe07a4a : 0x8ad0c0));
    }
    f.lathe(z + 15, z + 24, prof([z + 15, 1.4], [z + 18, 1.9], [z + 24, 0.2]), met(C.horn), { sides: 6 });
  },
  loomdeep(f, C, z) {
    f.lathe(-32, z - 7, 1.7, (q, a) => { const v = (((a / Math.PI) * 2 + q * 0.16) % 1 + 1) % 1, u = (((a / Math.PI) * 2 - q * 0.16) % 1 + 1) % 1; return v < 0.16 || u < 0.16 ? met(C.horn) : C.body; });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const y = z - 9 + i * 3; f.tube([[s * 2, 0, y], [s * (9 + i), 0, y - 5 + i * 5], [s * (17 - i), 0, y - 3 + i * 8], [s * (17.6 - i * 2.6), 0, y - 10 + i * 12]], [1.3, 0.3], (t) => ((t * 6) % 1 < 0.22 ? met(C.horn) : t > 0.9 ? lit(C.eye) : C.ridge)); }
      // Thread hung between the legs.
      for (let k = 1; k < 4; k++) f.tube([[s * 6, 0, z - 13 + k * 2], [s * (12 + k), 0, z - 7 + k * 6], [s * 7, 0, z + 4 + k * 5]], 0.3, 0xf0f4ff);
    }
    f.orb(0, 0, z - 14, 2.8, 2.6, 4, (x, y, q) => (Math.floor(q * 7 + x * 2) & 1 ? 0xffffff : C.horn));
  },
  // The ship herself, from the front: her mast for a rod, her hull for a cradle, her shields still along the rail.
  rimewake(f, C, z) {
    f.lathe(-32, z - 8, prof([-32, 1.7], [z - 8, 2.2]), (q, a) => { const g = Math.sin(a * 3 + Math.sin(q * 0.16) * 1.4); return mod(q, 14) < 3 ? (mod(q + a * 0.5, 1.1) < 0.4 ? 0x5a4a30 : 0xa08a5c) : tone(C.body, g > 0.6 ? 1.35 : g < -0.7 ? 0.7 : 1.08); });
    const hull = [[-15.6, 0, z + 21], [-20, 0, z + 9], [-14.6, 0, z - 8], [0, 0, z - 15], [14.6, 0, z - 8], [20, 0, z + 9], [15.6, 0, z + 21]];
    f.tube(hull, (t) => 1.5 + Math.sin(t * Math.PI) * 2.7, (t, q, x, y, w, side) => { const k = mod(q * 3 * Math.sign(side || 1) + 6, 1); return k < 0.2 ? shade(C.body, 0.5) : Math.abs(t * 34 % 1 - 0.5) < 0.09 ? met(C.metal) : tone(C.body, 0.86 + side * 0.16); });
    for (const s of [-1, 1]) {
      // The posts end in a curl, as they were carved.
      f.tube([[s * 15.6, 0, z + 21], [s * 13.4, 0, z + 26], [s * 8.8, 0, z + 26.4], [s * 7.6, 0, z + 22.6], [s * 10.4, 0, z + 21.6]], [1.6, 0.9], (t) => (mod(t * 9, 1) < 0.2 ? shade(C.body, 0.6) : t > 0.86 ? met(C.metal) : tone(C.body, 1.2)));
      for (const [x, up, c] of [[17.6, -2.4, C.eye], [11.4, -10.6, C.horn], [19.8, 7, C.ridge]]) for (const y of [-1, 1]) f.orb(s * x, y * 2.6, z + up, 2.9, 1.3, 2.9, (dx, dy, dz) => { const r = Math.hypot(dx, dz); return r < 0.34 ? met(0xd8e4ea) : r > 0.84 ? met(C.metal) : dx * dz > 0 ? shade(c, 0.72) : 0x2c3a44; });
      for (const [x, up, l, r] of [[4, -18, 6, 1.4], [8.6, -16, 9, 1.7], [13, -12, 6, 1.4], [16.8, -7, 10, 1.7], [20.6, 3, 6, 1.3]]) f.tube([[s * x, 0, z + up + 3], [s * x, 0, z + up - l]], [r, 0.25], (t, q, a, b, c, side) => (side > 0.5 || t > 0.8 ? 0xffffff : t > 0.35 ? C.horn : C.ridge));
      shard(f, [s * 18, 0, z + 12], [s * 24, 0, z + 21], 1.7, [C.ridge, 0xffffff, shade(C.ridge, 0.7)], { glow: false });
    }
  },
  // Sleight: a barber's pole, and five cards fanned out of the back of the hat. Pick one.
  carnival(f, C, z) {
    f.lathe(-32, z - 15, prof([-32, 1.8], [z - 15, 2.3]), (q, a) => { const v = mod(q / 11 + a / (Math.PI * 2), 1); return v < 0.06 || Math.abs(v - 0.5) < 0.03 ? met(GOLD) : v < 0.5 ? C.ridge : tone(C.horn, 0.8); });
    // His collar, with a bulb for a stud.
    f.lathe(z - 18, z - 8, prof([z - 18, 4], [z - 9, 6.4], [z - 8, 6]), (q, a) => (q < z - 17 || q > z - 9 ? met(GOLD) : tone(C.body, Math.sin(a * 9) > 0.3 ? 1.5 : 1.1)));
    for (const s of [-1, 1]) f.orb(0, s * 5.6, z - 13, 1.6, 1.6, 1.6, lit(C.eye));
    // The cards: a moon, a penny, a star, a rose and a joker, or so they say; their backs are all the same.
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.3, c = Math.cos(a), s = Math.sin(a), y0 = (i - 2) * 1.05;
      f.fill(-25, y0 - 0.5, z - 6, 25, y0 + 0.5, z + 30, (x, y, q) => {
        const u = x * c - (q - z + 5) * s, v = x * s + (q - z + 5) * c - 25.6, e = Math.min(5.4 - Math.abs(u), 8.6 - Math.abs(v));
        if (e < 0) return null;
        if (e < 0.7) return met(GOLD);
        if (y > y0) return Math.abs(mod(u + v, 4) - 2) < 0.4 || Math.abs(mod(u - v, 4) - 2) < 0.4 ? met(GOLD) : C.ridge;
        const r = Math.hypot(u, v);
        const on = [r < 4.2 && Math.hypot(u - 2, v - 0.6) > 3.6, r < 3.8 && r > 1.2, r < 4.6 && Math.cos(Math.atan2(u, v) * 5) * 1.3 + 2.8 > r, r < 3.9 && mod(r * 1.1 - Math.atan2(v, u) * 0.5, 1.6) > 0.6, Math.abs(u) + Math.abs(v) * 0.6 < 3.4][i];
        return on ? [0x2c4a88, 0x9a5a34, met(GOLD), C.ridge, C.body][i] : e < 1.5 ? C.ridge : 0xd8ceb6;
      });
    }
  },
  // A kettle wants a fire: a length of pipe, a burner at the head of it, and a flue up either side with the heat coming off.
  squibworks(f, C, z) {
    f.lathe(-32, z - 12, prof([-32, 1.7], [z - 12, 2.1]), (q, a) => { const v = mod(q + 1, 15); return met(v < 2.2 ? (v < 0.5 || v > 1.7 ? C.ridge : shade(C.body, 0.6)) : tone(C.body, hash3(Math.floor(q / 4), Math.floor(a * 1.4), 0, 7) > 0.7 ? 1.24 : 0.96)); });
    f.tube(Array.from({ length: 23 }, (_, i) => { const a = i * 0.72; return [Math.cos(a) * 2.9, Math.sin(a) * 2.9, 16 + i * 1.26]; }), 0.72, (t) => (mod(t * 34, 1) < 0.36 ? 0x3c3022 : 0xa08c60));
    f.lathe(z - 13, z - 5, prof([z - 13, 2.6], [z - 10, 4.6], [z - 6.6, 9], [z - 5, 9.4]), (q, a, v) => (q > z - 6 ? (v > 0.84 ? met(C.ridge) : mod(a * 2.55, 1) < 0.4 ? lit(C.eye) : 0x1c1512) : met(mod(a * 1.91, 1) < 0.14 ? shade(C.body, 0.5) : C.body)));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, h = i & 1 ? 7.4 : 5; f.tube([[Math.cos(a) * 7, Math.sin(a) * 6, z - 6], [Math.cos(a) * 8.6, Math.sin(a) * 7.4, z - 4 + h * 0.5], [Math.cos(a) * 7.6, Math.sin(a) * 6.6, z - 4 + h]], [1.9, 0.3], (t) => lit(t < 0.3 ? 0xfff0b0 : t < 0.66 ? 0xffb838 : 0xe8641a)); }
    for (const s of [-1, 1]) {
      const flue = [[s * 5, 0, z - 9], [s * 13, 0, z - 8], [s * 19, 0, z - 1], [s * 20, 0, z + 11], [s * 18.6, 0, z + 20]];
      f.tube(flue, (t) => 1.9 + (Math.abs(t - 0.34) < 0.03 || Math.abs(t - 0.7) < 0.03 || t > 0.95 ? 0.7 : 0), (t, q, x, y, w, side) => (t > 0.97 && q < 0.6 ? 0x1c1512 : met(Math.abs(t - 0.34) < 0.03 || Math.abs(t - 0.7) < 0.03 || t > 0.95 ? C.ridge : t > 0.84 ? 0x2c1c14 : tone(C.body, side > 0 ? 1.2 : 0.92))));
      // A brass tap to each, and a star or two up the chimney.
      f.tube([[s * 19.6, -3.6, z + 4], [s * 19.6, 3.6, z + 4]], 0.9, met(C.horn), { curve: false });
      for (const y of [-3.6, 3.6]) f.orb(s * 19.6, y, z + 4, 1.5, 1.1, 1.5, met(C.metal));
      f.tube([[s * 18.4, 0, z + 20], [s * 17.6, 0, z + 23], [s * 19, 0, z + 27]], [1.3, 0.3], (t) => lit(t < 0.4 ? 0xfff0b0 : C.eye));
    }
  },
};

function staff(f, C, key, bust) {
  const z = 56;
  STAFFS[key](f, C, z);
  f.lathe(-8, 14, 2.4, { bellwarden: wraps.rag(0x5a4638, 0x2c2018, 4), orrery: wraps.wire(C.metal, 0xffffff, 4.6, 4), rimewake: wraps.rag(0xa08a5c, 0x4a3c26, 9), squibworks: wraps.wind(0x9a2a1c, 0x2c0a08, 2.4), riddletomb: wraps.wind(C.ridge, 0xe2ab36, 2.6), velthra: wraps.rag(0x4a6a3a, 0x2a3c20, 2) }[key] ?? wraps.wind(LEATHER, shade(LEATHER, 0.5), 2.6));
  for (const q of [-8.4, 14.4, z - 18]) ring(f, q, 2.2, C.metal, { w: 1.1 });
  f.lathe(-37, -31, prof([-37, 0.3], [-34, 2.4], [-31, 1.9]), (q) => met(q > -32.4 ? shade(C.metal, 0.75) : C.metal), { sides: 6 });
  gem(f, 0, -32, 1.3, [C.eye, 0xffffff, shade(C.eye, 0.6)], { rim: C.metal, h: 1.9 });
  bust(0, 70, 3, 0.86);
}

/**
 * The limbs of a relic bow, one side at a time: `L(k, points, r, paint)` draws a tube through [back, up] points on the
 * side k (up is 1). The string runs behind, at -sweep.
 */
const cuff = (f, k, x, z, lean, R, r, paint) => {
  // A ring about the limb at (x, z), whose run leans `lean` back for each unit out.
  const n = Math.hypot(1, lean), ux = 1 / n, uz = lean / n;
  f.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [x + Math.cos(a) * R * ux, Math.sin(a) * R, k * (z + Math.cos(a) * R * uz)]; }), r, paint, { curve: false });
};
const BOWS = {
  darksycle(f, C, L, k) {
    for (let i = 0; i < 4; i++) L(k, [[2 - i * 0.6, 14 + i * 7], [9 - i, 20 + i * 7.6], [8 - i * 1.6, 27 + i * 7.6]], [1.3, 0.25], horn(C.body, C.horn, 0xffffff));
    f.slab(-18, k > 0 ? 12 : -46, 12, k > 0 ? 46 : -12, (x, z) => { const h = z * k; return Math.max(-(x - (h - 14) * -0.36) + 1.4, x - 8 + (h - 22) * 0.24 + Math.sin(h * 0.75) * 1.4, 13 - h, h - 42); }, 0.45, (d) => (d < 0.6 ? C.ridge : tone(C.body, 0.9)));
  },
  hellthrone(f, C, L, k) {
    for (let i = 0; i < 5; i++) shard(f, [2.4 - i * 1.5, 0, k * (15 + i * 6)], [9.4 - i * 2, 0, k * (22 + i * 6.6)], 1.5 - i * 0.12, [C.ridge, 0xe0b8ff, C.dark], { glow: i === 2 });
    L(k, [[1, 12], [3.4, 24], [-1, 36], [-10, 46]], 0.55, lit(C.eye), 2.2);
  },
  volcano(f, C, L, k) {
    for (let i = 0; i < 4; i++) L(k, [[2 - i, 16 + i * 7], [8 - i * 1.6, 19 + i * 7.4], [10 - i * 2.2, 25 + i * 7.6]], [1.8, 0.3], (t) => (t > 0.7 ? lit(t > 0.86 ? 0xffd070 : C.eye) : met(C.body)));
    for (const [x, z, d] of [[1, 20, 5], [-1, 33, 4]]) f.tube([[x - 2, 0, k * z], [x - 2.4, 0, k * z - d]], [0.8, 0.25], lit(C.eye));
  },
  sewers(f, C, L, k) {
    for (let i = 0; i < 6; i++) { const z = 13 + i * 5.6; L(k, [[1 - i, z], [5 - i * 1.2, z + 1.4], [7.6 - i * 1.4 + (i & 1) * 2, z - 2.4]], [0.9, 0.2], i & 1 ? C.ridge : lit(C.eye)); }
    for (const [x, z, lean] of [[4.1, 17, 0], [3, 27, 0.2], [-1.6, 36.4, 0.7]]) for (const o of [-1, 1]) cuff(f, k, x - lean * o, z + o, lean, 2.5, 0.75, met(o > 0 ? 0x5a5474 : 0x3a3450));
  },
  morrow(f, C, L, k) {
    // An antler: tines all along the back of it.
    for (const [x, z, a, b] of [[2.6, 16, 9, 21], [3, 25, 12, 34], [0.4, 34, 8, 44], [-5, 42, -1, 53]]) L(k, [[x, z], [(x + a) / 2 + 1.4, (z + b) / 2 - 1], [a, b]], [1.4, 0.3], horn(shade(C.horn, 0.8), C.body, 0xffffff));
    for (const z of [19, 29, 38]) f.orb(3 - Math.max(0, z - 26) * 0.4, 0, k * z, 1, 2.4, 1.6, lit(C.eye));
  },
  velthra(f, C, L, k) {
    L(k, Array.from({ length: 13 }, (_, i) => [2.6 - Math.max(0, i - 5) * 1.5 + Math.sin(i * 1.4) * 2.2, 11 + i * 3, Math.cos(i * 1.4) * 2.2]), 0.65, C.ridge);
    for (const [x, z, a] of [[4, 18, 1.1], [5, 27, 0.8], [1, 35, 0.6], [-6, 43, 0.3]]) { plume(f, x, k * z, k > 0 ? a : Math.PI - a, 6.4, 1.8, { lo: shade(C.body, 0.8), mid: C.body, hi: C.ridge }); }
    for (const [x, z, r] of [[4.4, 23, 2.8], [-1.4, 38, 2.2]]) for (let i = 0; i < 5; i++) f.orb(x + Math.cos(i * 1.256) * r * 0.62, 0, k * z + Math.sin(i * 1.256) * r * 0.62, r * 0.6, 1.9, r * 0.6, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.4 ? C.horn : i & 1 ? C.eye : shade(C.horn, 0.85)));
  },
  bellwarden(f, C, L, k) {
    for (const [x, z, r] of [[4.6, 19, 2.3], [2, 32, 2], [-6, 43, 1.7]]) { bell(f, x + 4.4, 0, k * z - 3.4, r, C.ridge, { clap: C.eye }); f.tube([[x, 0, k * z], [x + 4.4, 0, k * z], [x + 4.4, 0, k * z - 2.4]], 0.5, met(C.metal), { curve: false }); }
    for (const [x, z, lean] of [[2.6, 13, -0.3], [4.2, 22, 0], [2.7, 29, 0.3], [-1.2, 36, 0.7]]) for (const o of [-0.9, 0.9]) cuff(f, k, x - lean * o, z + o, lean, 2.5, 0.7, met(o > 0 ? C.ridge : shade(C.ridge, 0.75)));
  },
  // A hedge root with the village still on it: thatched caps one above another, a light under each.
  undercap(f, C, L, k) {
    for (const [x, z, dx, dz, r] of [[3.4, 15, 6.4, 3, 4.6], [3, 27, 6.6, 4.4, 4], [-1, 37, 6, 5.4, 3.3], [-9, 44, 2.6, 7.4, 2.7]]) {
      const cx = x + dx, cz = k * z + dz * (k > 0 ? 1 : 0.2);
      f.tube([[x, 0, k * z], [x + dx * 0.8, 0, k * z], [cx, 0, cz]], [1.5, 1.2], 0xa89468);
      f.fill(cx - r - 1, -r - 1, cz - 2, cx + r + 1, r + 1, cz + r + 1, (X, Y, Z) => {
        const q = Math.hypot(X - cx, Y) / r, h = Z - cz, a = Math.atan2(Y, X - cx);
        if (q > 1 || h > r * 0.95 * Math.sqrt(1 - q * q) + 0.5 || h < -0.9) return null;
        if (h < 0.3) return q > 0.86 ? C.ridge : mod(a * 2.2, 1) < 0.4 ? lit(shade(C.eye, 0.55)) : lit(C.eye);
        return q > 0.9 ? C.ridge : mod(a * 2.9 + Math.floor(q * 3) * 0.5, 1) < 0.3 ? shade(C.body, 0.6) : tone(C.body, 1.5 - q * 0.5);
      });
    }
    // Moss along the back of it, and ends of root.
    for (const [x, z, r] of [[1.6, 12, 2.2], [4.6, 21, 2.4], [1.4, 33, 2.1], [-6.6, 42, 1.8]]) f.orb(x - 1.4, 0, k * z, r, r * 1.15, r * 1.3, (dx, dy, dz, X, Y, Z) => { const n = hash3(Math.floor(X), Math.floor(Y), Math.floor(Z), 5); return Math.hypot(dx, dy, dz) > 0.76 && n < 0.34 ? null : n > 0.8 ? 0x8ea84e : n > 0.4 ? C.horn : shade(C.horn, 0.64); });
    for (const [x, z, a, b] of [[3, 24, -2.6, 28], [-3, 39, -6.6, 36]]) L(k, [[x, z], [(x + a) / 2, (z + b) / 2 + 1], [a, b]], [1.1, 0.3], shade(C.body, 1.5));
  },
  titanfold(f, C, L, k) {
    for (let i = 0; i < 5; i++) f.block(2.8 - i * i * 0.62, 0, k * (15.6 + i * 6.8), 3.3 - i * 0.3, 2.9 - i * 0.24, 3 - i * 0.14, (x, y, z, e) => (e < 0.5 ? 0xf0dcc0 : Math.abs(z * k - 15.6 - i * 6.8) < 0.45 ? lit(C.eye) : tone(C.body, 0.84 + hash3(Math.floor(x), Math.floor(z), Math.floor(y), 4) * 0.3)), 1);
  },
};

function bow(f, C, key, sweep, bust) {
  const L = (k, pts, r, paint, over = 0) => f.tube(pts.map(([x, z, y = 0]) => [x, y + over, k * z]), r, paint);
  const skin = {
    darksycle: (t, q, x, y, z) => ((Math.abs(z) + (Math.floor(x) & 1)) % 2.4 < 0.6 ? shade(C.body, 0.6) : blend(C.body, C.ridge, 0.4 + ((Math.abs(z) % 2.4) / 6))),
    hellthrone: (t, q, x, y, z) => met(tone(C.body, 0.8 + hash3(Math.floor(z / 3), y > 0 ? 1 : 0, 0, 3) * 0.6)),
    volcano: (t, q, x, y, z) => (vein(Math.abs(z), y, 3, 7, 0.4) ? lit(C.eye) : met(tone(C.body, 0.8 + hash3(Math.floor(z / 2.4), y > 0 ? 1 : 0, 0, 5) * 0.5))),
    sewers: (t, q, x, y, z) => (Math.abs(z) % 6 < 0.7 ? lit(C.eye) : met(tone(C.body, 0.9 + hash3(Math.floor(z / 2), Math.floor(y), 0, 5) * 0.4))),
    morrow: (t, q, x, y, z) => (Math.abs(z) % 5 < 0.5 ? shade(C.horn, 0.9) : blend(C.horn, C.ridge, 0.25 + t)),
    velthra: (t, q, x, y, z) => tone(0x5a3e2a, 0.8 + hash3(Math.floor(z / 4), Math.floor(y * 1.4), 0, 6) * 0.4),
    bellwarden: (t, q, x, y, z) => met(hash3(Math.floor(z / 1.6), Math.floor(y), 0, 2) > 0.8 ? 0x4c9a86 : tone(C.body, 0.9 + t * 0.2)),
    undercap: (t, q, x, y, z) => { const g = Math.sin(y * 2.2 + Math.sin(z * 0.3) * 1.8); return g > 0.6 ? 0x8a6c48 : g < -0.66 ? 0x2a1c10 : 0x583f28; },
    titanfold: (t, q, x, y, z) => tone(shade(C.body, 0.8), 0.86 + hash3(Math.floor(z / 2), Math.floor(x), 0, 4) * 0.3),
  }[key];
  for (const k of [-1, 1]) {
    // From the grip out: full in the belly, then drawn back to the nock and flicked forward past it.
    L(k, [[0, 7], [4.2, 19], [1.2, 33], [-sweep * 0.62, 43], [-sweep, 46.4], [-sweep + 2.6, 52]], prof([0, 2.7], [0.35, 2.3], [0.75, 1.5], [1, 0.35]), skin);
    BOWS[key](f, C, L, k);
    ring(f, k * 8.6, 2.3, C.metal, { w: 1.1 });
    f.orb(-sweep, 0, k * 46.2, 1.9, 1.8, 1.8, (x, y, z) => met(z > 0.2 ? C.metal : shade(C.metal, 0.75)));
  }
  f.lathe(-8, 8, 2.2, wraps.wind(LEATHER, shade(LEATHER, 0.5), 2.4));
  bust(5, 24, 3, 0.56);
}

/** Voxels to a unit: a small blade is looked at closer than a staff. */
const GRAIN = { onesword: 2.6, dagger: 3.4, hammer: 2.4, staff: 2.3, longbow: 2.4 };
const SIZE = { onesword: 0.0115, dagger: 0.009, hammer: 0.0115, staff: 0.012, longbow: 0.011 };
const BOUNDS = {
  onesword: { x: 20, y: 11, z: [-20, 72] }, dagger: { x: 15, y: 8, z: [-19, 42] }, hammer: { x: 24, y: 17, z: [-20, 64] },
  staff: { x: 25, y: 13, z: [-39, 86] }, longbow: { x: [-26, 22], y: 9, z: [-56, 56] },
};

/**
 * The model of a relic weapon. `C` holds the dungeon's colours; `likeness(f, k, side, x, y, z, s)` sets the guardian's face
 * on `f`, k units to one of its own, facing `side`. `K` is voxels to a unit.
 */
export function relicArm(type, key, seed, C, likeness, K = GRAIN[type]) {
  const k = SIZE[type] / 0.015, f = forge({ K, ...BOUNDS[type] });
  const bust = (...at) => { for (const side of [1, -1]) likeness(f, k, side, ...at); };
  let extra = {};
  if (type === 'longbow') {
    const sweep = 14.6 + (seed % 4) * 2.2;
    bow(f, C, key, sweep, bust);
    extra = { turn: true, bowString: { top: [0, 46.2 * 0.015, -sweep * 0.015], bottom: [0, -46.2 * 0.015, -sweep * 0.015], color: 0xffebbe } };
  } else if (type === 'staff') staff(f, C, key, bust);
  else if (type === 'hammer') hammer(f, C, key, bust);
  else blade(f, C, key, type === 'dagger', bust);
  return f.done({ whole: true, ...extra });
}
