import { RNG, hash3, shade, mix, clamp } from '../engine/voxel.js';
import { J, smooth, leafColor } from './models.js';
import { Sprout, join } from './plantKit.js';
import * as K from './treeKit.js';

/**
 * Voxel trees for the woodcutting types that had no model of their own.
 * Each is grown from the shared kit (treeKit.js): a trunk at 0.125 voxels with roots, furrowed bark and
 * boughs that fork off it, and a crown at 0.25 voxels hung on those boughs. The style sets the habit:
 * a willow weeps, an acacia spreads flat, a baobab is a bottle with a tuft of twigs, a sporecap is a
 * mushroom, a stormcrown a tall conifer, a crystalheart grows shards. The Worldheart has its own,
 * much larger, builder.
 */

const SPECS = {
  willow: { bark: 0x6b5a44, dark: 0x54452f, leaves: [0x6f9e3e, 0x86b24a, 0x9cc25a, 0xb4d47a], h: 15, r: 2.1, style: 'droop' },
  frostwillow: { bark: 0xd8dde2, dark: 0xaab4be, leaves: [0x9cc4d8, 0xb8d8ea, 0xd2e8f4, 0xf2fbff], h: 15, r: 2, style: 'droop', glow: { c: 0xe8fbff, p: 0.06 } },
  acacia: { bark: 0x7a5a3a, dark: 0x5e432a, leaves: [0x6a8a30, 0x7f9c3a, 0x93ad48, 0xa8bf5a], h: 18, r: 1.6, style: 'flat' },
  baobab: { bark: 0x9a8270, dark: 0x7c6656, leaves: [0x5f8a34, 0x739e3e, 0x86b04a, 0x9ac05a], h: 22, r: 3.2, style: 'bottle' },
  emberwood: { bark: 0x2e1d16, dark: 0x1e1410, leaves: [0xb8361a, 0xd8541e, 0xf07a24, 0xffb03a], h: 16, r: 2.1, style: 'dome', cracks: 0xff6a1a, glow: { c: 0xffc24a, p: 0.12 } },
  ironbark: { bark: 0x5c6670, dark: 0x434b54, leaves: [0x2f5446, 0x3a6450, 0x47745c, 0x5a866a], h: 17, r: 2.4, style: 'dome', metal: true },
  sporecap: { bark: 0xd8cfb4, dark: 0xb8ad90, leaves: [0x6a2e7a, 0x7e3a8e, 0x9248a2, 0xa85ab4], h: 17, r: 2.3, style: 'cap', glow: { c: 0x9cff6a, p: 0.1 } },
  bloodthorn: { bark: 0x4a1a1a, dark: 0x2e0e10, leaves: [0x7a0e1c, 0x9a1424, 0xb8202e, 0xd2343a], h: 16, r: 2, style: 'sparse', thorns: 0xd8c8b0 },
  soulroot: { bark: 0x4e5a52, dark: 0x363f39, leaves: [0x3e5a52, 0x4a6a60, 0x5a7e72, 0x6e9486], h: 15, r: 2.1, style: 'sparse', roots: 0x6affd0, glow: { c: 0x8affe0, p: 0.05 } },
  stormcrown: { bark: 0x4a4a52, dark: 0x34343c, leaves: [0x1f4a5e, 0x285a70, 0x336c82, 0x447e94], h: 22, r: 1.8, style: 'cone', glow: { c: 0xaee6ff, p: 0.06 } },
  crystalheart: { bark: 0xe8e6f2, dark: 0xc4c0d8, leaves: [0x8ad8ff, 0xa8b8ff, 0xc89aff, 0xe0d4ff], h: 16, r: 1.9, style: 'shards', glow: { c: 0xb8f0ff, p: 0.4 } },
  voidshade: { bark: 0x17131e, dark: 0x0d0b12, leaves: [0x1e1528, 0x281c36, 0x332444, 0x3f2c54], h: 17, r: 2.1, style: 'dome', cracks: 0x9a4aff, glow: { c: 0xb46aff, p: 0.08 } },
};

export const NEW_TREE_TYPES = Object.keys(SPECS);

const U = 0.125; // SPECS give trunk height and radius in trunk voxels

function barkFn(s, seed) {
  return K.barkOf({
    base: s.bark, dark: shade(s.dark, 0.86), light: mix(s.bark, 0xffffff, 0.16), seed, run: s.metal ? 4 : 7, furrow: s.metal ? 0.2 : 0.36,
    // Ironbark: plates of grey bark with seams between them and a metal sheen on their edges.
    mark: s.metal
      ? (c, x, y, z) => {
          if ((y + (hash3(x >> 1, 0, z >> 1, seed + 3) > 0.5 ? 2 : 0)) % 5 === 0) return shade(s.dark, 0.7);
          if (hash3(x, y >> 1, z, seed + 3) > 0.8) return mix(c, 0xc8d4de, 0.55);
          return c;
        }
      : null,
  });
}

function leafFn(s, seed) {
  return (x, y, z, v, d, g, i) => shade(leafColor(s.leaves, x, y, z, seed, K.leafLight(v, g), d * 0.5), 0.95 + hash3(i, seed, 2, 41) * 0.1);
}

/** Light a share of the leaves that show: embers, spores, frost. */
function sparkle(F, s, seed, p = s.glow.p) {
  K.dress(F, (x, y, z) => (hash3(x, y, z, seed + 77) < p ? s.glow.c : null), true);
}

/** Glowing cracks in the bark (emberwood, voidshade): broken vertical seams of light. */
function cracks(T, s, seed) {
  K.dress(T, (x, y, z) => (y > 0 && hash3(x, y >> 2, z, seed + 11) > 0.87 && hash3(x, y, z, seed + 12) > 0.25 ? s.cracks : null), true);
}

/* -------------------------------- styles -------------------------------- */

/** Willow, frostwillow: a short stout trunk, boughs that arch out and over, and curtains of leaf let down from them. */
function growDroop(s, seed, rng) {
  const leaf = leafFn(s, seed);
  const H = 3.38;
  const tree = K.broadleaf(rng, {
    H, trunkH: s.h * U * 0.82, trunkR: s.r * U, crownR: 2.15, crownY: 2.05, lean: 0.34, flat: 0.5, topR: 0.5, heartR: 0.42, hang: 1.8,
    rootN: 5, rootReach: 0.6, plan: K.spreadPlan(rng, 6, { low: 0.36, high: 0.66, reach: 0.72, size: 0.4 }),
    seed, bark: barkFn(s, seed), limb: (x, y, z) => J(s.dark, x, y, z, seed, 0.06), leaf, under: 0.7,
  });
  const { T, F } = tree;
  const frost = !!s.glow;
  const G = new Sprout();
  const S = K.leafSprays(F, tree.masses, { seed, per: 5, len: 0.44, w: 0.15, droop: 1.5 });
  K.strands(F, rng, {
    count: 54, rMin: 0.7, rMax: 2.25, yMin: 0.3, step: 0.27, leaf: 0.2, out: S,
    len: (d) => 0.5 + d * 1.5 + rng.range(-0.2, 0.35),
    col: (t, h) => shade(mix(s.leaves[h > 0.5 ? 2 : 1], s.leaves[3], t * 0.8), 0.88 + h * 0.16),
    // Frost beads at the ends of a frostwillow's strands.
    end: frost ? (h, x, y, z, a) => h > 0.45 && G.prism([x, y + 0.02, z], [0, -1, 0], 0.17, 0.035, 0xe8fbff, { sides: 4, turn: a }) : null,
  });
  if (frost) sparkle(F, s, seed, 0.035);
  return { layers: [T, F], S, G };
}

/** Acacia: a lean trunk that forks into rising limbs under flat pads of leaf, with sky between the pads. */
function growFlat(s, seed, rng) {
  const a0 = rng.range(0, Math.PI * 2);
  const plan = [];
  for (let i = 0; i < 5; i++) {
    const inner = i >= 3;
    plan.push({ a: a0 + (inner ? (i - 3) * Math.PI + 1.1 : (i / 3) * Math.PI * 2) + rng.range(-0.25, 0.25), from: inner ? 1 : rng.range(0.62, 0.9), reach: (inner ? 0.36 : 0.66) * rng.range(0.9, 1.1), at: (inner ? 0.62 : 0.42) * rng.range(0.9, 1.1), size: (inner ? 0.36 : 0.4) * rng.range(0.9, 1.1), arch: 0.5, fork: !inner });
  }
  const tree = K.broadleaf(rng, {
    H: 3.5, trunkH: 2.2, trunkR: s.r * U, crownR: 3.2, crownY: 2.4, lean: 0.5, flat: 0.26, topR: 0.34, heart: false, under: 0.55, noise: 0.5,
    rootN: 4, rootReach: 0.48, boughR: 0.6, fineHalf: 1.3, plan,
    seed, bark: barkFn(s, seed), limb: (x, y, z) => J(s.dark, x, y, z, seed, 0.06), leaf: leafFn(s, seed),
  });
  return { layers: [tree.T, tree.F], S: K.leafSprays(tree.F, tree.masses, { seed, per: 7.5, len: 0.3, w: 0.17, droop: 0.8 }) };
}

/** Baobab: a swollen, fluted bottle of a trunk that ends in a crown of stubby boughs with a tuft of leaf each. */
function growBottle(s, seed, rng) {
  const th = s.h * U;
  const tr = s.r * U;
  const plan = [];
  const a0 = rng.range(0, Math.PI * 2);
  for (let i = 0; i < 7; i++) {
    const up = i % 2;
    plan.push({ a: a0 + (i / 7) * Math.PI * 2 + rng.range(-0.2, 0.2), from: rng.range(0.9, 1), reach: (up ? 0.5 : 0.8) * rng.range(0.9, 1.1), at: (up ? 0.66 : 0.36) * rng.range(0.9, 1.1), size: 0.3 * rng.range(0.85, 1.15), arch: 0.2, fork: false });
  }
  const tree = K.broadleaf(rng, {
    H: 4, trunkH: th, trunkR: tr, crownR: 2.2, crownY: 2.75, lean: 0.1, flat: 0.62, topR: 0.3, heart: false, noise: 0.45,
    trunkRad: (t) => tr * 0.95 + 0.34 * Math.sin(Math.PI * clamp(t * 1.12 + 0.06, 0, 1)) - (t > 0.82 ? (t - 0.82) * 1.2 : 0) + Math.max(0, 0.08 - t) * 2,
    flute: { n: 8, depth: 0.09, phase: seed }, fineHalf: 1.6, boughR: 0.5, rootN: 5, rootReach: 0.95, rootR: 0.6, rootRise: 0.3, plan,
    seed, bark: barkFn(s, seed), limb: (x, y, z) => J(s.dark, x, y, z, seed, 0.06), leaf: leafFn(s, seed),
  });
  return { layers: [tree.T, tree.F], S: K.leafSprays(tree.F, tree.masses, { seed, per: 7, len: 0.4, w: 0.2 }) };
}

/** Emberwood, ironbark, voidshade: full-crowned trees, each with its own bearing. */
function growDome(type, s, seed, rng) {
  const th = s.h * U;
  const tr = s.r * U;
  const base = { seed, bark: barkFn(s, seed), limb: (x, y, z) => J(s.dark, x, y, z, seed, 0.06), leaf: leafFn(s, seed), trunkH: th, trunkR: tr };
  let tree;
  if (type === 'ironbark') {
    // A straight grey column under a tall, close crown.
    tree = K.broadleaf(rng, { ...base, H: 4.88, crownR: 2.2, crownY: 2.0, lean: 0.06, flat: 0.8, topR: 0.5, heartR: 0.5, taper: 0.16, flare: 0.3, rootN: 6, rootReach: 0.6, plan: K.columnPlan(rng, 8, { reach: 0.74, size: 0.4, lo: 0.1, hi: 0.74 }) });
  } else if (type === 'voidshade') {
    // A twisted black stem; the crown leans off it and trails tendrils.
    tree = K.broadleaf(rng, { ...base, H: 5, crownR: 2.3, crownY: 2.1, lean: 0.6, flat: 0.6, topR: 0.5, heartR: 0.46, rootN: 5, rootReach: 0.62, hang: 1.2, plan: K.spreadPlan(rng, 5, { low: 0.3, high: 0.62, reach: 0.7, size: 0.44 }) });
  } else {
    // Emberwood: a charred stem under a crown that climbs like a flame.
    tree = K.broadleaf(rng, { ...base, H: 4.9, crownR: 2.3, crownY: 1.95, lean: 0.22, flat: 0.76, topR: 0.42, heartR: 0.5, rootN: 5, rootReach: 0.6, plan: K.spreadPlan(rng, 6, { low: 0.26, high: 0.6, reach: 0.68, size: 0.43 }) });
  }
  if (s.cracks) cracks(tree.T, s, seed);
  const G = new Sprout();
  const S = K.leafSprays(tree.F, tree.masses, type === 'ironbark' ? { seed, per: 6.5, len: 0.36, w: 0.2 } : { seed, per: 6.5 });
  if (type === 'voidshade') {
    K.strands(tree.F, rng, {
      count: 22, rMin: 0.5, rMax: 2.2, yMin: 1.2, len: () => rng.range(0.4, 1.4), w: 0.05, leaf: 0.13, out: S,
      col: (t, h) => shade(mix(s.leaves[1], s.leaves[3], t), 0.9 + h * 0.2),
      end: (h, x, y, z, a) => h > 0.4 && G.prism([x, y + 0.03, z], [0, -1, 0], 0.2, 0.05, s.glow.c, { sides: 4, turn: a }),
    });
  }
  if (s.glow) {
    sparkle(tree.F, s, seed, s.glow.p * 0.55);
    // Leaves lit from within, among the rest.
    K.leafSprays(tree.F, tree.masses, { seed: seed + 5, per: type === 'emberwood' ? 1.5 : 0.8, len: 0.34, w: 0.18, out: G, keep: () => true, color: s.glow.c });
  }
  return { layers: [tree.T, tree.F], S, G };
}

/** Bloodthorn, soulroot: gnarled stems under a thin crown of separate pads. */
function growSparse(type, s, seed, rng) {
  const th = s.h * U;
  const tr = s.r * U;
  const soul = !!s.roots;
  const plan = K.spreadPlan(rng, 5, { low: 0.3, high: 0.66, reach: 0.74, size: soul ? 0.36 : 0.34 });
  for (const b of plan) b.fork = false;
  const tree = K.broadleaf(rng, {
    H: soul ? 4.5 : 4.6, trunkH: th, trunkR: tr, crownR: 2, crownY: 2.25, lean: 0.55, flat: soul ? 0.62 : 0.6, topR: 0.38, heart: false, noise: 0.55,
    rootN: soul ? 0 : 5, rootReach: 0.6, boughR: 0.56, fineHalf: soul ? 1.4 : 1, hang: 1.1, plan,
    seed, bark: barkFn(s, seed), limb: (x, y, z) => J(s.dark, x, y, z, seed, 0.06), leaf: leafFn(s, seed),
  });
  const { T, F } = tree;
  const G = new Sprout();
  const S = K.leafSprays(F, tree.masses, { seed, per: 7, len: soul ? 0.38 : 0.34, w: soul ? 0.17 : 0.21, droop: soul ? 1.5 : 1.1 });
  if (soul) {
    // The roots are the tree: long, lit from within, with the dark bark still wrapped round their upper ends.
    K.roots(T, rng, { n: 6, r: tr, reach: 1.25, rise: 0.42, col: s.roots, glow: true, thick: 0.62 });
    K.tube(T, tree.trunkPts, (t) => tr * 0.72, tree.T && barkFn(s, seed), { t0: 0, t1: 0.2 });
    K.strands(F, rng, {
      count: 20, rMin: 0.4, rMax: 1.9, yMin: 1.2, len: () => rng.range(0.4, 1.3), w: 0.05, leaf: 0.14, out: S,
      col: (t, h) => shade(mix(s.leaves[1], s.leaves[3], t), 0.9 + h * 0.2),
      end: (h, x, y, z, a) => h > 0.35 && G.prism([x, y + 0.03, z], [0, -1, 0], 0.18, 0.045, s.glow.c, { sides: 4, turn: a }),
    });
    sparkle(F, s, seed);
  }
  if (s.thorns) {
    // Pale thorns up the stem and along the boughs.
    const spike = (p, a, up, len) => S.prism(p, [Math.cos(a) * len, up, Math.sin(a) * len], Math.hypot(len, up) * 1.3, 0.075, s.thorns, { sides: 4, shoulder: 0.3, neck: 0.8, foot: 0.62, tip: 0xf6ead4 });
    for (let i = 0; i < 14; i++) {
      const y = 0.4 + (i / 14) * (th - 0.3) + rng.range(0, 0.1);
      const p = tree.stemAt(y);
      const a = i * 2.4 + rng.range(-0.4, 0.4);
      const r0 = tr * (1 - 0.3 * (y / th));
      spike([p[0] + Math.cos(a) * r0 * 0.8, p[1], p[2] + Math.sin(a) * r0 * 0.8], a, 0.12, r0 * 0.4 + 0.26);
    }
    for (const tp of tree.tips) {
      for (const t of [0.3, 0.5]) {
        const p = K.along(tp.pts, t);
        spike(p, tp.a + (t > 0.4 ? 1.5 : -1.5), 0.16, 0.24);
      }
    }
  }
  return { layers: [T, F], S, G };
}

/** Sporecap: a giant mushroom. A swollen foot, a ring on the stalk, a domed cap with gills under it and lit spots on top. */
function growCap(s, seed, rng) {
  const th = s.h * U;
  const tr = s.r * U;
  const T = K.layer(U, -1.1, 1.1, 0, th + 0.4, -1.1, 1.1);
  const F = K.layer(0.25, -3, 3, 1.5, 3.5, -3, 3);
  const flesh = K.barkOf({ base: s.bark, dark: s.dark, light: mix(s.bark, 0xffffff, 0.3), seed, run: 10, furrow: 0.2, foot: 3 });
  const lx = rng.range(-0.15, 0.15);
  const lz = rng.range(-0.15, 0.15);
  const stalk = K.curve([0, 0, 0], [lx * 1.6, th * 0.5, lz * 1.6], [lx, th + 0.3, lz], 8);
  K.tube(T, stalk, (t) => tr * (0.78 + 0.5 * Math.max(0, 0.3 - t) / 0.3) + (t > 0.9 ? (t - 0.9) * 1.6 : 0), flesh);
  // The ring left on the stalk when the cap opened, and a skirt of torn veil under it.
  const ring = K.along(stalk, 0.62);
  for (let a = 0; a < Math.PI * 2; a += 0.12) {
    const rr = tr * 0.78 + 0.12;
    K.put(T, ring[0] + Math.cos(a) * rr, ring[1], ring[2] + Math.sin(a) * rr, J(mix(s.bark, 0xffffff, 0.35), Math.round(a * 9), 1, 2, seed, 0.04));
    if (hash3(Math.round(a * 9), seed, 0, 5) > 0.45) K.put(T, ring[0] + Math.cos(a) * rr, ring[1] - U, ring[2] + Math.sin(a) * rr, J(s.dark, Math.round(a * 9), 2, 2, seed, 0.04));
  }
  // The cap: a dome, hollow beneath.
  const cy = 2.2;
  const R = 2.7;
  const top = 1.18;
  const capCol = (x, y, z, v) => {
    const t = clamp(v * 0.5 + 0.5, 0, 1);
    return shade(leafColor(s.leaves, x, y, z, seed, t, 0), 1.02);
  };
  for (let z = 0; z < F.m.sz; z++)
    for (let y = 0; y < F.m.sy; y++)
      for (let x = 0; x < F.m.sx; x++) {
        const dx = K.wx(F, x) - lx;
        const dz = K.wz(F, z) - lz;
        const yy = K.wy(F, y) - cy;
        const d = Math.hypot(dx, dz);
        const ang = Math.atan2(dz, dx);
        const rim = R * (1 + 0.035 * Math.sin(ang * 5 + seed));
        if (yy < -0.3 || d > rim) continue;
        // Outer skin of the dome, and an inner one a voxel and a half below it: the flesh between is the cap.
        const outer = top * Math.sqrt(Math.max(0, 1 - (d / rim) ** 2.3));
        const inner = outer - 0.36 - (1 - d / rim) * 0.3;
        if (yy > outer) continue;
        if (yy >= inner) F.m.set(x, y, z, capCol(x, y, z, clamp((yy / top) * 2 - 0.6, -1, 1)));
        else if (yy >= inner - 0.25 && d > tr + 0.1 && d < rim - 0.2) {
          // Gills: pale blades radiating under the cap.
          const blade = Math.floor((ang / (Math.PI * 2)) * 44 + 44) % 2 === 0;
          F.m.set(x, y, z, J(blade ? 0xe9dfc4 : 0xb9a888, x, y, z, seed, 0.04));
        }
      }
  // Pale warts on the cap; some of them glow.
  K.dress(F, (x, y, z) => {
    if (F.m.has(x, y + 1, z) || K.wy(F, y) < cy) return null;
    const h = hash3(x >> 1, 0, z >> 1, seed + 6);
    return h > 0.93 || hash3(x, 1, z, seed + 8) > 0.965 ? 0xe8f0c8 : null;
  });
  K.dress(F, (x, y, z) => (!F.m.has(x, y + 1, z) && K.wy(F, y) > cy - 0.2 && hash3(x, y, z, seed + 77) < s.glow.p ? s.glow.c : null), true);
  // Two young caps at the foot.
  for (let i = 0; i < 2; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = tr + 0.42 + i * 0.1;
    const bx = Math.cos(a) * d;
    const bz = Math.sin(a) * d;
    const h = 0.3 + i * 0.22;
    K.tube(T, [[bx, 0, bz], [bx, h, bz]], 0.08, flesh);
    K.leafMass(T, bx, h, bz, 0.3, 0.24, 0.3, (x, y, z, v) => J(mix(s.leaves[1], s.leaves[3], clamp(v, 0, 1)), x, y, z, seed, 0.05), seed + i, { noise: 0.1, under: 0.3 });
  }
  // The torn edge of the veil round the rim, and spores shaken out on threads under it.
  const S = new Sprout();
  const G = new Sprout();
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const h = hash3(i, seed, 4, 11);
    const rim = R * (1 + 0.035 * Math.sin(a * 5 + seed)) - 0.12;
    const x = lx + Math.cos(a) * rim;
    const z = lz + Math.sin(a) * rim;
    S.leaf({ at: [x, cy - 0.2, z], yaw: a, up: -1.2, down: -1.62, len: 0.2 + h * 0.34, w: [0.34, 0.2], color: (t) => shade(mix(s.leaves[1], 0xe9dfc4, 0.25 + t * 0.6), 0.95) });
    if (i % 4 === 0) {
      const d = R * (0.5 + h * 0.38);
      const l = 0.35 + hash3(i, seed, 5, 11) * 0.55;
      const px = lx + Math.cos(a) * d;
      const pz = lz + Math.sin(a) * d;
      S.add(px, pz, cy - 0.12 - l, cy, 0.025, 0.025, 0xd8cfb4, { yaw: a, cap: false, foot: 1 });
      G.prism([px, cy - 0.1 - l, pz], [0, -1, 0], 0.15, 0.045, s.glow.c, { sides: 4, turn: a });
    }
  }
  return { layers: [T, F], S, G };
}

/** Stormcrown: a tall dark conifer, its boughs in whorls, their tips alive with charge, and a split, lit crown where the lightning comes down. */
function growCone(s, seed, rng) {
  const H = 8;
  const R0 = 1.7;
  const th = s.h * U;
  const tr = s.r * U;
  const T = K.layer(U, -0.75, 0.75, 0, th + 0.9, -0.75, 0.75);
  const F = K.layer(0.25, -R0 - 0.625, R0 + 0.625, 1.25, H, -R0 - 0.625, R0 + 0.625);
  const bark = barkFn(s, seed);
  // The stem is modelled finely where it shows; inside the crown one column of the coarse grid carries it on.
  K.tube(T, [[0, 0, 0], [0, th + 0.9, 0]], (t) => tr - 0.08 * t + Math.max(0, 0.12 - t) * 0.6, bark);
  K.tube(F, [[0, th + 0.6, 0], [0, H - 0.5, 0]], 0.1, (x, y, z) => J(s.dark, x, y, z, seed, 0.06));
  K.roots(T, rng, { n: 5, r: tr, reach: 0.55, rise: 0.3, col: bark });
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, Math.PI * 2);
    const y = 0.8 + i * 0.45 + rng.range(0, 0.15);
    K.tube(T, [[Math.cos(a) * 0.1, y, Math.sin(a) * 0.1], [Math.cos(a) * 0.46, y + 0.08, Math.sin(a) * 0.46]], 0.05, shade(s.dark, 0.85));
  }
  // The lightning scar: a seam of light down one side of the stem.
  const sa = rng.range(0, Math.PI * 2);
  for (let y = 0.5; y < th + 0.5; y += U) {
    const r = tr - 0.08 * (y / (th + 0.9)) + 0.03;
    if (hash3(Math.round(y * 8), seed, 0, 9) > 0.3) K.put(T, Math.cos(sa + y * 0.5) * r, y, Math.sin(sa + y * 0.5) * r, s.glow.c, true);
  }
  const n = 10;
  const tiers = [];
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const r = (R0 - 0.3) * (1 - f) ** 0.72 * rng.range(0.94, 1.05) + 0.3;
    tiers.push({ y: th + 0.5 + (H - 0.4 - th - 0.5) * f ** 0.9, r, droop: 0.14 + r * 0.3 });
  }
  tiers.push({ y: H - 0.1, r: 0.1, droop: 0 });
  K.whorls(
    F, tiers,
    (x, y, z, k, e, top) => {
      let c = s.leaves[Math.floor(hash3(x >> 1, k, z >> 1, seed + 3) * 4)];
      c = mix(c, s.leaves[3], (k / n) * 0.3);
      c = shade(c, (top ? 1.06 : 0.7) * (0.8 + e * 0.26));
      if (e > 0.82) c = mix(c, 0x8fd0e0, 0.1);
      return J(c, x, y, z, seed, 0.05);
    },
    { seed, lobes: 7, notch: 0.26, thick: 1.2, rag: 0.15 }
  );
  // Charge gathers on the bough tips, more of it toward the crown.
  K.dress(F, (x, y, z) => {
    const d = Math.hypot(K.wx(F, x), K.wz(F, z));
    const g = (K.wy(F, y) - th) / (H - th);
    return d > 0.5 && !F.m.has(x, y + 1, z) && hash3(x, y, z, seed + 77) < s.glow.p * (0.5 + g * 2.2) ? s.glow.c : null;
  }, true);
  return { layers: [T, F], S: K.boughTips(F, tiers, { seed, lobes: 7, len: 0.46, w: 0.24 }) };
}

/** Crystalheart: a pale, veined stem whose boughs end in clusters of cut crystal instead of leaves, round one tall spire. */
function growShards(s, seed, rng) {
  const th = s.h * U;
  const tr = s.r * U;
  const pal = s.leaves;
  const T = K.layer(U, -1.75, 1.75, 0, th + 1.5, -1.75, 1.75);
  const bark = K.barkOf({ base: s.bark, dark: s.dark, light: 0xffffff, seed, run: 9, furrow: 0.3, foot: 3 });
  const la = rng.range(0, Math.PI * 2);
  const fork = [Math.cos(la) * 0.15, th, Math.sin(la) * 0.15];
  const trunk = K.curve([0, 0, 0], [Math.cos(la + 2) * 0.12, th * 0.5, Math.sin(la + 2) * 0.12], fork, 8);
  K.tube(T, trunk, (t) => tr * (1 - 0.3 * t) + Math.max(0, 0.14 - t) * 0.7, bark);
  K.roots(T, rng, { n: 5, r: tr, reach: 0.6, rise: 0.3, col: bark });
  // Veins of light in the stem.
  K.dress(T, (x, y, z) => (y > 1 && hash3(x, y >> 2, z, seed + 11) > 0.9 ? pal[(x + z) & 3] : null), true);
  const S = new Sprout();
  const G = new Sprout();
  // A crystal: deep colour at its root, paling to a white point. `lit` ones give light.
  const crystal = (p, dir, len, r, ci, lit) => {
    const base = pal[ci % 4];
    const deep = mix(base, [0x1c6ed0, 0x3442c8, 0x7a2cd0, 0x6a4ae0][ci % 4], 0.62);
    (lit ? G : S).prism(p, dir, len, r, lit ? mix(base, 0xffffff, 0.12) : deep, { sides: 5 + (ci % 2), turn: ci * 1.3, shoulder: 0.7, neck: 0.84, foot: lit ? 0.72 : 0.5, tip: 0xffffff });
  };
  const out = (a, up) => [Math.cos(a), up, Math.sin(a)];
  // The spire, with splinters grown round its foot.
  crystal([fork[0], th - 0.2, fork[2]], [fork[0] * -0.1, 1, fork[2] * -0.1], 5.9 - th, 0.3, 1, false);
  for (let i = 0; i < 6; i++) {
    const a = la + i * 1.047;
    crystal([fork[0] + Math.cos(a) * 0.16, th - 0.15, fork[2] + Math.sin(a) * 0.16], out(a, 3.4 + (i % 3) * 1.6), rng.range(0.9, 2.3), 0.13, i, i % 3 === 0);
  }
  const nb = 5;
  const a0 = rng.range(0, Math.PI * 2);
  for (let i = 0; i < nb; i++) {
    const a = a0 + (i / nb) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const reach = rng.range(0.85, 1.35);
    const y0 = th * rng.range(0.72, 0.95);
    const p0 = [fork[0] * (y0 / th), y0, fork[2] * (y0 / th)];
    const tip = [p0[0] + Math.cos(a) * reach, y0 + rng.range(0.5, 1.1), p0[2] + Math.sin(a) * reach];
    const pts = K.curve(p0, [p0[0] + Math.cos(a) * reach * 0.6, y0 + 0.1, p0[2] + Math.sin(a) * reach * 0.6], tip, 6);
    K.tube(T, pts, (t) => Math.max(U * 0.5, tr * 0.5 * (1 - t * 0.7)), bark);
    // A cluster at the bough's end: one long crystal, and shorter ones splayed round it.
    const lit = i % 2 === 0;
    const at = [tip[0] - Math.cos(a) * 0.1, tip[1] - 0.12, tip[2] - Math.sin(a) * 0.1];
    crystal(at, out(a, 2.2), rng.range(1.7, 2.7), 0.23, i, lit);
    for (let k = 0; k < 6; k++) {
      const b = a + k * 1.047 + 0.4;
      crystal([at[0] + Math.cos(b) * 0.12, at[1], at[2] + Math.sin(b) * 0.12], [Math.cos(b) + Math.cos(a) * 0.4, 1.1 + (k % 3) * 0.7, Math.sin(b) + Math.sin(a) * 0.4], rng.range(0.5, 1.25), 0.1 + (k % 2) * 0.03, i + k + 1, k % 3 === (lit ? 1 : 0));
    }
    // Smaller ones broken out along the bough.
    for (const t of [0.42, 0.62]) crystal(K.along(pts, t), out(a + (t > 0.5 ? 2.2 : -1.8), 2.4), rng.range(0.4, 0.8), 0.09, i + (t > 0.5 ? 3 : 2), t > 0.5);
  }
  // Crystal buds pushing up between the roots.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + rng.range(0, 0.5);
    const d = tr + rng.range(0.2, 0.6);
    crystal([Math.cos(a) * d, -0.04, Math.sin(a) * d], out(a, 3), rng.range(0.24, 0.62), 0.07, i, i % 3 === 0);
  }
  return { layers: [T], S, G };
}

/** Parts for one tree of a type in SPECS, tagged with its woodcutting type. */
export function buildTree(type, seed = 1) {
  const s = SPECS[type];
  if (!s) throw new Error('No tree model for ' + type);
  const rng = new RNG(seed * 41 + type.length * 7);
  let grown;
  if (s.style === 'droop') grown = growDroop(s, seed, rng);
  else if (s.style === 'flat') grown = growFlat(s, seed, rng);
  else if (s.style === 'bottle') grown = growBottle(s, seed, rng);
  else if (s.style === 'cap') grown = growCap(s, seed, rng);
  else if (s.style === 'cone') grown = growCone(s, seed, rng);
  else if (s.style === 'shards') grown = growShards(s, seed, rng);
  else if (s.style === 'sparse') grown = growSparse(type, s, seed, rng);
  else grown = growDome(type, s, seed, rng);
  const { layers, S, G } = grown;
  const parts = join([...smooth(layers.map(K.entry), 14), ...(S && !S.empty ? [S.part()] : []), ...(G && !G.empty ? [G.part('glow')] : [])]);
  parts.treeType = type;
  return parts;
}

/** The colossal Worldheart Sapling: one landmark tree, golden leaves and drifting motes. */
export function buildWorldheart(seed = 1) {
  const rng = new RNG(seed * 97 + 5);
  const pal = [0x5a9a3a, 0x7ab44a, 0xa8cc5a, 0xe8d86a];
  const bark = K.barkOf({ base: 0x8a6a48, dark: 0x5f4630, light: 0xa88660, seed, run: 10, furrow: 0.4, foot: 5 });
  const leaf = (x, y, z, v, d, g, i) => shade(leafColor(pal, x, y, z, seed, K.leafLight(v, g, 0.6), d * 0.5), 0.94 + hash3(i, seed, 2, 41) * 0.12);
  const plan = K.spreadPlan(rng, 8, { low: 0.26, high: 0.6, reach: 0.72, size: 0.4 });
  const tr = 1.05;
  const tree = K.broadleaf(rng, {
    H: 18.5, trunkH: 10.6, trunkR: tr, crownR: 7.2, crownY: 10.6, lean: 0.5, flat: 0.62, topR: 0.5, heartR: 0.5,
    fine: 0.25, coarse: 0.5, fineHalf: 3.4, taper: 0.34, flare: 0.6, boughR: 0.42, leaderR: 0.3, hang: 1.5,
    rootN: 7, rootReach: 2.9, rootRise: 1.5, flute: { n: 7, depth: 0.1, fade: 12, twist: 0.18, phase: seed },
    plan, seed, bark, limb: (x, y, z) => J(0x5f4630, x, y, z, seed, 0.06), leaf, noise: 0.4,
  });
  const { T, F } = tree;
  // Veins of light spiralling up the trunk.
  for (let y = 0.5; y < 10.4; y += 0.125) {
    const p = tree.stemAt(y);
    const r = tr * (1 - 0.34 * (y / 10.6)) + (Math.max(0, 0.14 - y / 10.6) / 0.14) * tr * 0.6 + 0.06;
    for (const ph of [0, Math.PI]) {
      const a = y * 1.28 + ph;
      K.put(T, p[0] + Math.cos(a) * r, y, p[2] + Math.sin(a) * r, 0xffe48a, true);
    }
  }
  // Motes of light among the leaves, and threads of them let down from the boughs.
  K.dress(F, (x, y, z) => (hash3(x, y, z, seed + 31) < 0.07 ? 0xfff2b0 : null), true);
  const S = K.leafSprays(F, tree.masses, { seed, per: 1.7, len: 0.95, w: 0.46, droop: 1.1 });
  const G = K.leafSprays(F, tree.masses, { seed: seed + 5, per: 0.16, len: 0.8, w: 0.36, color: 0xffe48a });
  K.strands(F, rng, {
    count: 46, rMin: 1.5, rMax: 6.8, yMin: 7.4, len: () => rng.range(0.9, 3), w: 0.12, leaf: 0.36, step: 0.4, out: S,
    col: (t, h) => shade(mix(pal[h > 0.5 ? 1 : 0], pal[2], t), 0.92 + h * 0.16),
    end: (h, x, y, z, a) => G.prism([x, y + 0.05, z], [0, -1, 0], 0.42, 0.1, 0xfff2b0, { sides: 5, turn: a }),
  });
  const parts = join([...smooth([K.entry(T), K.entry(F)], 14), S.part(), G.part('glow')]);
  parts.treeType = 'worldheart';
  return parts;
}

/** Tag every model in a list (or a single model) with its woodcutting tree type. */
export function tagTrees(list, type) {
  if (!list) return list;
  const arr = Array.isArray(list[0]) ? list : [list];
  for (const parts of arr) if (parts) parts.treeType = type;
  return list;
}
