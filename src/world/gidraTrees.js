import { RNG, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { J, leafColor } from './models.js';
import { Sprout, join } from './plantKit.js';
import { TAU, along, limb, polar } from './formKit.js';
import * as K from './treeKit.js';
import { grown as skinOf } from './grownMesh.js';
import { BELL, BUN, DOME, PLATE, mushroom } from './mushrooms.js';
import { buildTree } from './treeModels.js';

/**
 * The woods of Gidra: blossom and weeping blossom for Petalfall Vale, maples in three fires for Emberleaf Wood, pines and
 * rowans for the Heart's slopes, prism trees, the wind-bent thorns of the moor, and mushrooms the size of oaks. Each tree is
 * of one of the woodcutting types, so it is felled like any other. The four great trees are landmarks and are not.
 */

const KINDS = {
  blossom: { type: 'birch', leaves: [0xd878a0, 0xf09cbc, 0xfcc0d4, 0xfff0f4], bark: 0x5a3c3a, dark: 0x3e2828, H: 4.9, trunkH: 1.6, trunkR: 0.24, crownR: 2.5, crownY: 1.9, lean: 0.5, flat: 0.5, noise: 0.44 },
  blossomWhite: { type: 'birch', leaves: [0xe0b8c8, 0xf4d8e0, 0xfff0f2, 0xffffff], bark: 0x54403c, dark: 0x3a2a2a, H: 5.3, trunkH: 1.9, trunkR: 0.25, crownR: 2.3, crownY: 2.1, lean: 0.34, flat: 0.62, noise: 0.42 },
  blossomDeep: { type: 'birch', leaves: [0xb03a72, 0xd4568c, 0xec7aa6, 0xffa8c4], bark: 0x4c3030, dark: 0x342020, H: 4.3, trunkH: 1.4, trunkR: 0.22, crownR: 2.2, crownY: 1.7, lean: 0.6, flat: 0.56, noise: 0.44 },
  scarlet: { type: 'maple', leaves: [0x8e1e14, 0xc03018, 0xe04c20, 0xff7a34], bark: 0x5c4434, dark: 0x40302a, H: 5.6, trunkH: 1.8, trunkR: 0.28, crownR: 2.5, crownY: 1.9, lean: 0.2, flat: 0.76 },
  amber: { type: 'maple', leaves: [0xb05a14, 0xd8801c, 0xf2a42c, 0xffcf58], bark: 0x64503c, dark: 0x463828, H: 5.2, trunkH: 1.7, trunkR: 0.26, crownR: 2.3, crownY: 1.8, lean: 0.26, flat: 0.8 },
  rust: { type: 'oak', leaves: [0x6e3014, 0x984a1c, 0xbe6a28, 0xdc9140], bark: 0x54402e, dark: 0x3a2c22, H: 6.2, trunkH: 2.2, trunkR: 0.34, crownR: 2.8, crownY: 2.3, lean: 0.24, flat: 0.68 },
  rowan: { type: 'birch', leaves: [0x3f7a44, 0x549454, 0x6eac62, 0x98c678], bark: 0x80766a, dark: 0x5c544c, H: 4.0, trunkH: 1.5, trunkR: 0.17, crownR: 1.7, crownY: 1.5, lean: 0.34, flat: 0.84, berries: 0xe2371e },
  thorn: { type: 'oak', leaves: [0x4a5a34, 0x5e7040, 0x76884c, 0x93a45e], bark: 0x5c564e, dark: 0x403c38, H: 3.1, trunkH: 1.2, trunkR: 0.2, crownR: 2.0, crownY: 1.35, lean: 1.3, flat: 0.42, noise: 0.5, wind: true },
};

/** One of KINDS, as tall as a house or a little less. */
export function buildGidTree(kind, seed = 1) {
  const s = KINDS[kind];
  const rng = new RNG(seed * 53 + kind.length * 11);
  const plan = s.wind
    // The wind has combed every bough to one side.
    ? Array.from({ length: 5 }, (_, i) => ({ a: rng.range(-0.75, 0.75), from: 0.8 + i * 0.04, reach: 0.5 + i * 0.11, at: 0.3 + (i % 3) * 0.2, size: 0.42 - i * 0.03, arch: 0.5, fork: i < 3 }))
    : K.spreadPlan(rng, 6, { low: 0.3, high: 0.64, reach: 0.7, size: 0.43 });
  const tree = K.broadleaf(rng, {
    ...s, seed, plan, topR: s.wind ? 0.34 : 0.52, heartR: 0.48, rootN: 5, rootReach: s.trunkR * 2.1, coarse: 0.22,
    bark: K.barkOf({ base: s.bark, dark: s.dark, light: mix(s.bark, 0xffffff, 0.18), seed, run: 7, furrow: 0.34 }),
    limb: (x, y, z) => J(s.dark, x, y, z, seed, 0.06),
    leaf: (x, y, z, v, d, g, i) => shade(leafColor(s.leaves, x, y, z, seed, K.leafLight(v, g), d * 0.5), 0.94 + hash3(i, seed, 2, 41) * 0.12),
  });
  const S = K.leafSprays(tree.F, tree.masses, { seed, per: 4.6, len: 0.38, w: 0.26 });
  if (s.berries) for (const [k, t] of tree.masses.entries()) for (let q = 0; q < 5; q++) {
    const a = q * 1.3 + k;
    S.globe(t.c[0] + Math.cos(a) * t.rx * 0.9, t.c[1] - t.ry * 0.5, t.c[2] + Math.sin(a) * t.rx * 0.9, 0.11, 0.17, [s.berries, shade(s.berries, 0.8)]);
  }
  const parts = join([...skinOf([K.entry(tree.T), K.entry(tree.F)], [s.dark]), S.part()]);
  parts.treeType = s.type;
  return parts;
}

/** A weeping blossom: boughs that arch over and let their flowers down in curtains to the grass. */
export function buildWeeper(seed = 1) {
  const rng = new RNG(seed * 67 + 9);
  const P = [0xd47ca2, 0xee9cbe, 0xfcc4d8, 0xfff2f6];
  const tree = K.broadleaf(rng, {
    H: 5, trunkH: 2.3, trunkR: 0.28, crownR: 2.5, crownY: 2.7, lean: 0.4, flat: 0.48, topR: 0.5, heartR: 0.4, hang: 2.2, rootN: 5, rootReach: 0.7, coarse: 0.22,
    plan: K.spreadPlan(rng, 7, { low: 0.36, high: 0.66, reach: 0.76, size: 0.36 }), seed,
    bark: K.barkOf({ base: 0x5a4040, dark: 0x3c2a2a, light: 0x7c6060, seed, run: 7, furrow: 0.36 }),
    limb: (x, y, z) => J(0x3c2a2a, x, y, z, seed, 0.06), leaf: (x, y, z, v, d, g) => leafColor(P, x, y, z, seed, K.leafLight(v, g), d * 0.5),
  });
  const S = K.leafSprays(tree.F, tree.masses, { seed, per: 5, len: 0.36, w: 0.18, droop: 1.5 });
  K.strands(tree.F, rng, { count: 84, rMin: 0.8, rMax: 2.7, yMin: 0.35, step: 0.24, leaf: 0.2, w: 0.1, out: S, len: (d) => 0.7 + d * 2 + rng.range(-0.3, 0.5), col: (t, h) => shade(mix(P[h > 0.5 ? 1 : 0], P[3], t * 0.75), 0.9 + h * 0.14) });
  const parts = join([...skinOf([K.entry(tree.T), K.entry(tree.F)], [0x3c2a2a]), S.part()]);
  parts.treeType = 'willow';
  return parts;
}

/** A great tree, the one of its kind: `size` times a house, on buttress roots. */
function greatTree(seed, { P, bark, dark, light, H = 17, R = 8, flat = 0.5, hang = false, lean = 0.9, glow = null }) {
  const rng = new RNG(seed * 97 + 5);
  const th = H * 0.5;
  const tr = H * 0.066;
  const tree = K.broadleaf(rng, {
    H, trunkH: th, trunkR: tr, crownR: R, crownY: H * 0.5, lean, flat, topR: 0.46, heartR: 0.5, fine: 0.25, coarse: 0.5, fineHalf: R * 0.5, taper: 0.34, flare: 0.7, boughR: 0.44, leaderR: 0.3, hang: 2,
    rootN: 8, rootReach: H * 0.19, rootRise: 1.7, flute: { n: 7, depth: 0.12, fade: 12, twist: 0.2, phase: seed }, plan: K.spreadPlan(rng, 9, { low: 0.22, high: 0.62, reach: 0.76, size: 0.38 }), seed, noise: 0.42,
    bark: K.barkOf({ base: bark, dark, light, seed, run: 10, furrow: 0.42, foot: 5 }), limb: (x, y, z) => J(dark, x, y, z, seed, 0.06),
    leaf: (x, y, z, v, d, g, i) => shade(leafColor(P, x, y, z, seed, K.leafLight(v, g, 0.6), d * 0.5), 0.92 + hash3(i, seed, 2, 41) * 0.16),
  });
  if (glow) K.dress(tree.F, (x, y, z) => (hash3(x, y, z, seed + 31) < 0.05 ? glow : null), true);
  const S = K.leafSprays(tree.F, tree.masses, { seed, per: 1.9, len: 0.9, w: 0.5, droop: 1.1 });
  const G = new Sprout();
  if (hang) K.strands(tree.F, rng, { count: 130, rMin: 2, rMax: R * 1.04, yMin: 2.6, len: (d) => rng.range(1.6, 3) + d * 2.6, w: 0.14, leaf: 0.42, step: 0.42, out: S, col: (t, h) => shade(mix(P[h > 0.5 ? 1 : 0], P[3], t * 0.8), 0.92 + h * 0.14), end: glow ? (h, x, y, z, a) => h > 0.5 && G.prism([x, y + 0.05, z], [0, -1, 0], 0.4, 0.1, glow, { sides: 5, turn: a }) : null });
  return join([...skinOf([K.entry(tree.T), K.entry(tree.F)]), S.part(), ...(G.empty ? [] : [G.part('glow')])]);
}

/** The Bride Tree: white and rose, its curtains down almost to the ground. */
export const buildBrideTree = () => greatTree(3, { P: [0xe490b2, 0xf6b8ce, 0xffdce6, 0xffffff], bark: 0x6a4c48, dark: 0x453030, light: 0x8c6c66, H: 16.5, R: 9, hang: true, glow: 0xffe8f0, lean: 1.4 });
/** The Ember King: the first maple, red as a coal at the heart and gold at its edge. */
export const buildEmberKing = () => greatTree(7, { P: [0x9a1a10, 0xd23a18, 0xf47a22, 0xffcf4e], bark: 0x5a4030, dark: 0x3c2a20, light: 0x7c5c44, H: 19, R: 8.4, flat: 0.66, glow: 0xffb03a });

/** Grandmother Baobab: wider than a house, hollow on one side, with a tuft of leaf at the end of each stub. */
export function buildGreatBaobab() {
  const rng = new RNG(4411);
  const B = new Joiner(77);
  const S = new Sprout();
  const bark = [0x8c7462, 0xa68c78, 0xbea68e];
  const ring = (t) => 3.3 * (1.06 - 0.62 * t ** 1.5 + 0.34 * Math.max(0, 0.16 - t) / 0.16 + 0.1 * Math.sin(t * 7));
  limb(B, along((t) => [Math.sin(t * 2.2) * 0.4, t * 9.2 - 0.3, Math.cos(t * 1.7) * 0.3 - 0.3], 12), (t, q) => ring(t) * (1 + Math.sin(q * 7 + t * 1.4) * 0.07 + Math.sin(q * 3 + 1) * 0.06), null, {
    sides: 30, stuff: SKIN.STONE, smooth: 0.85, capB: bark[1], paint: (t, q, k, j) => shade(mix(bark[0], bark[(j + k) % 2 + 1], clamp(Math.sin(q * 7 + t * 1.4) * 0.5 + 0.5, 0, 1)), 0.86 + hash3(j, k, 5, 77) * 0.22 + t * 0.06),
  });
  // The hollow: a dark doorway in the south side.
  B.face([[-0.9, 0, 3.55], [0.95, 0, 3.55], [1.05, 1.5, 3.3], [0.5, 2.7, 3.22], [-0.3, 2.8, 3.22], [-0.95, 1.7, 3.3]], [0, 0, 1], 0x1e1512, { stuff: SKIN.BARE });
  for (const s of [-1, 1]) limb(B, [[s * 1.0, -0.1, 3.5], [s * 1.25, 1.5, 3.3], [s * 0.7, 2.9, 3.2], [0, 3.15, 3.15]], (t) => 0.34 - t * 0.12, null, { sides: 7, stuff: SKIN.STONE, paint: (t, q) => mix(bark[1], bark[2], Math.cos(q) * 0.5 + 0.5) });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + rng.range(-0.2, 0.2);
    const r = rng.range(3.4, 5.6);
    const up = rng.range(1.4, 3.3);
    const foot = polar(a, 1.1, 8.2);
    const tip = polar(a, r, 8.6 + up);
    const bend = polar(a + rng.range(-0.3, 0.3), r * 0.6, 8.7 + up * 0.3);
    limb(B, [foot, bend, tip], (t) => 0.72 * (1 - t * 0.74), null, { sides: 9, stuff: SKIN.STONE, paint: (t, q) => mix(bark[0], bark[2], Math.cos(q) * 0.5 + 0.5) });
    for (let n = 0; n < 4; n++) {
      const b = a + (n - 1.5) * 0.55 + rng.range(-0.2, 0.2);
      const e = [tip[0] + Math.cos(b) * rng.range(0.7, 1.5), tip[1] + rng.range(0.2, 1.2), tip[2] + Math.sin(b) * rng.range(0.7, 1.5)];
      limb(B, [tip, e], (t) => 0.19 * (1 - t * 0.6), null, { sides: 5, stuff: SKIN.STONE, paint: () => bark[1] });
      for (let q = 0; q < 26; q++) {
        const c = q * 2.4;
        S.leaf({ at: [e[0] + Math.cos(c) * 0.3 * (q % 3), e[1] + (q % 5) * 0.13 - 0.2, e[2] + Math.sin(c) * 0.3 * (q % 3)], yaw: c, up: 0.7 - (q % 4) * 0.3, down: -0.6, len: rng.range(0.6, 1), w: [0.26, 0.3, 0.16], color: [0x6c8c34, 0x86a640, 0x9cba50, 0xb6cc62][q % 4] });
      }
    }
  }
  return [...pieces(B), S.part()];
}

/* ------------------------------------------------ mushrooms ------------------------------------------------ */

const CAPS = {
  violet: { P: [0x3e1c80, 0x7440c4, 0xb48af6], gill: 0xc4a8f0, line: BELL },
  teal: { P: [0x0e5a72, 0x2298ac, 0x7ae4e6], gill: 0xa6f0ec, line: DOME },
  rose: { P: [0x8a1e68, 0xcc4a9c, 0xf89ad0], gill: 0xfad0e6, line: PLATE },
  indigo: { P: [0x1e2a7c, 0x4058c8, 0x94aaf8], gill: 0xbcccfc, line: BUN },
};

/** Lights hung under a cap and set in its skin. */
function capLights(G, [x, y, z], r, tall, color, seed, n = 16) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const d = r * (0.28 + 0.6 * ((k + 0.5) / n));
    const len = (0.12 + hash3(k, seed, 1, 71) * 0.34) * tall;
    G.prism([x + Math.cos(a) * d, y + 0.02, z + Math.sin(a) * d], [0, -1, 0], len, 0.014 * r + 0.02, color, { sides: 4, turn: a });
    G.globe(x + Math.cos(a) * d, y - len - 0.05, z + Math.sin(a) * d, 0.03 * r + 0.03, 0.05 * r + 0.05, [color, shade(color, 1.25)]);
  }
}

/** A mushroom as tall as an oak, lights hanging under its cap. A sporecap to the woodcutter. */
export function buildTowerCap(seed, kind = 'violet') {
  const [B, G] = [new Joiner(seed * 19 + kind.length), new Joiner(seed * 19 + kind.length + 1)];
  const c = CAPS[kind];
  const rng = new RNG(seed * 29 + kind.length);
  const h = rng.range(3.4, 5.2);
  const r = rng.range(2.1, 3.0);
  const tall = r * { violet: 1.0, teal: 0.62, rose: 0.4, indigo: 0.66 }[kind];
  mushroom(B, G, [0, 0], { h, r, tall, stalk: 0.34, line: c.line, P: c.P, gill: c.gill, seed, sides: 24, warts: 20, freckles: true, lean: rng.range(0.3, 0.9), wave: kind === 'rose' ? 0.06 : 0.03 });
  for (let k = 0; k < 3; k++) {
    const a = seed + k * 2.1;
    const q = rng.range(0.3, 0.62);
    mushroom(B, G, [Math.cos(a) * (0.9 + k * 0.25), Math.sin(a) * (0.9 + k * 0.25)], { h: rng.range(0.5, 1.5), r: q, tall: q * 0.7, stalk: 0.09, line: c.line, P: c.P, gill: c.gill, seed: seed * 5 + k, sides: 11, warts: 6, lean: 0.1, ring: false, freckles: true, lit: k === 2 });
  }
  capLights(G, [0, h - tall * 0.05, 0], r * 0.86, h * 0.5, c.P[2], seed, 11);
  const parts = pieces(B, G);
  parts.treeType = 'sporecap';
  return parts;
}

/** The Mother Cap: one mushroom over a whole clearing, her daughters round her foot. */
export function buildMotherCap() {
  const [B, G] = [new Joiner(801), new Joiner(802)];
  const V = CAPS.violet;
  const Q = CAPS.teal;
  mushroom(B, G, [0, 0], { h: 11.5, r: 10.5, tall: 6, stalk: 1.35, line: DOME, P: [0x2c1470, 0x6a38c0, 0xbc92ff], gill: 0x8ff0e6, seed: 3, sides: 40, warts: 54, freckles: true, lean: 0.8, wave: 0.035 });
  capLights(G, [0.4, 11.2, 0.3], 9.6, 6, 0x8ffff0, 5, 44);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + 0.3;
    const d = 4.2 + (k % 3) * 1.6;
    const c = k % 2 ? V : Q;
    const r = 1.1 + (k % 3) * 0.55;
    mushroom(B, G, [Math.cos(a) * d, Math.sin(a) * d], { h: 1.9 + (k % 4) * 0.9, r, tall: r * 0.8, stalk: 0.24, line: c.line, P: c.P, gill: c.gill, seed: 20 + k, sides: 18, warts: 10, freckles: true, lean: 0.3 });
  }
  // Shelves of fungus up her stalk.
  for (let k = 0; k < 15; k++) {
    const a = k * 2.2;
    const y = 1 + k * 0.52;
    const at = polar(a, 1.36 + Math.max(0, 2.6 - y) * 0.34, y);
    (k % 3 ? B : G).turn(at, 'y', [[0.5, 0, 0x54c8c0, SKIN.CLAY], [0.62, 0.07, 0x8af0e2, SKIN.CLAY], [0.05, 0.24, 0xc8fff6, SKIN.CLAY]], { sides: 9 });
  }
  return pieces(B, G);
}

/** A prism tree: pale bark and a crown of crystal (the woodcutter's crystalheart). */
export const buildPrismTree = (seed) => buildTree('crystalheart', seed + 10);
