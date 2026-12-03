import { VoxelModel, RNG, hash3, shade, mix, clamp } from '../engine/voxel.js';
import { J, bundle, cyl, blob } from './models.js';

/**
 * Voxel trees for the woodcutting types that had no model of their own.
 * One builder: a trunk (0.125 voxels, like the oak) and a canopy (0.25 voxels) in one of a few
 * styles, with per-type bark, leaves and glow. The Worldheart has its own, much larger, builder.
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

function barkFn(s, seed) {
  return (x, y, z) => {
    let c = shade(J(s.bark, x, y, z, seed, 0.08), hash3(x, 0, z, seed) > 0.62 ? 0.84 : 1);
    if (s.metal && hash3(x, y >> 1, z, seed + 3) > 0.8) c = mix(c, 0xc8d4de, 0.55);
    return c;
  };
}

function buildTrunk(s, seed, rng) {
  const H = s.h + 2;
  const W = s.style === 'bottle' ? 15 : 13;
  const c = W / 2;
  const T = new VoxelModel(W, H, W);
  const bark = barkFn(s, seed);
  for (let y = 0; y < s.h; y++) {
    const t = y / s.h;
    let r = s.r;
    if (s.style === 'bottle') r = s.r + 2.6 * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) - (t > 0.85 ? 1.4 : 0);
    else r = s.r * (1 - t * 0.25) + (y < 3 ? (3 - y) * 0.45 : 0);
    cyl(T, c, c, y, y + 1, r, bark);
  }
  // Glowing cracks (emberwood, voidshade): re-stamp a few bark voxels as light.
  if (s.cracks) {
    for (let y = 1; y < s.h - 1; y++)
      cyl(T, c, c, y, y + 1, s.r * (1 - (y / s.h) * 0.25) + (y < 3 ? (3 - y) * 0.45 : 0), (x, yy, z) => (hash3(x, yy >> 1, z, seed + 11) > 0.86 ? s.cracks : null), true);
  }
  // Limbs up into the canopy.
  const limb = (x, y, z) => J(s.dark, x, y, z, seed);
  const top = s.h - 1;
  const n = s.style === 'flat' ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(0, 1.5);
    const reach = s.style === 'flat' ? 5.5 : s.style === 'bottle' ? 4.5 : 3.5;
    T.line(c, top - 3, c, c + Math.cos(a) * reach, top + 2, c + Math.sin(a) * reach, limb, 2);
  }
  // Thorns: pale spikes poking out of the bark.
  if (s.thorns) {
    for (let i = 0; i < 16; i++) {
      const y = 3 + rng.int(0, s.h - 5);
      const a = rng.range(0, Math.PI * 2);
      const r0 = s.r * (1 - (y / s.h) * 0.25);
      T.line(c + Math.cos(a) * r0, y, c + Math.sin(a) * r0, c + Math.cos(a) * (r0 + 1.8), y + 1, c + Math.sin(a) * (r0 + 1.8), s.thorns, 1);
    }
  }
  // Root flare; soulroot's roots glow.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng.range(0, 0.8);
    const out = s.roots ? 6 : 3.2;
    T.line(c + Math.cos(a) * s.r, 2, c + Math.sin(a) * s.r, c + Math.cos(a) * Math.min(out + s.r, c - 0.5), 0, c + Math.sin(a) * Math.min(out + s.r, c - 0.5), s.roots || limb, 2, !!s.roots);
  }
  return { T, c };
}

function buildCanopy(s, seed, rng) {
  const pal = s.leaves;
  const colorFn = (x, y, z, d) => {
    const t = clamp(y / 12, 0, 1);
    const idx = clamp(Math.floor(t * 3.2 + (hash3(x, y, z, seed + 5) - 0.5) * 1.8 + (d || 0) * 0.4), 0, 3);
    return J(shade(pal[idx], 0.8 + t * 0.28), x, y, z, seed, 0.05);
  };
  const glow = s.glow;
  const leaf = (F, cx, cy, cz, rx, ry, rz, sd, noise = 0.5) => {
    blob(F, cx, cy, cz, rx, ry, rz, colorFn, sd, noise);
    if (glow) blob(F, cx, cy, cz, rx, ry, rz, (x, y, z) => (hash3(x, y, z, seed + 77) < glow.p ? glow.c : null), sd, noise, true);
  };
  let F;
  let base = 0; // canopy voxel row that sits at the trunk top
  if (s.style === 'droop') {
    F = new VoxelModel(22, 18, 22);
    base = 11;
    leaf(F, 11, 13, 11, 8, 3.6, 8, seed);
    leaf(F, 11, 16, 11, 5, 2, 5, seed + 1);
    // Hanging curtains of leaves down toward the ground.
    for (let i = 0; i < 46; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(4.5, 8.2);
      const x = Math.round(11 + Math.cos(a) * r);
      const z = Math.round(11 + Math.sin(a) * r);
      const len = rng.int(5, 11);
      for (let k = 0; k < len; k++) {
        const y = 11 - k;
        if (y < 6) break; // the trunk top is ~6.5 canopy rows up: stop the curtain just above the grass
        const g = glow && hash3(x, y, z, seed + 77) < glow.p;
        F.set(x, y, z, g ? glow.c : colorFn(x, y + 3, z, 0.6), g);
      }
    }
  } else if (s.style === 'flat') {
    F = new VoxelModel(28, 8, 28);
    base = 1;
    leaf(F, 14, 3.5, 14, 12, 1.8, 12, seed, 0.7);
    leaf(F, 14 + rng.range(-3, 3), 5, 14 + rng.range(-3, 3), 7, 1.4, 7, seed + 1, 0.7);
  } else if (s.style === 'bottle') {
    F = new VoxelModel(22, 10, 22);
    base = 2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rng.range(0, 1);
      leaf(F, 11 + Math.cos(a) * 6, 4 + rng.range(0, 2), 11 + Math.sin(a) * 6, 3.2, 2, 3.2, seed + i, 0.6);
    }
    leaf(F, 11, 5, 11, 3.5, 2.2, 3.5, seed + 9, 0.6);
  } else if (s.style === 'cap') {
    F = new VoxelModel(24, 10, 24);
    base = 3;
    // A mushroom cap: a flattened dome with a hollow underside.
    leaf(F, 12, 3, 12, 11, 6, 11, seed, 0.2);
    for (let y = 0; y < 3; y++) for (let z = 0; z < 24; z++) for (let x = 0; x < 24; x++) if (Math.hypot(x + 0.5 - 12, z + 0.5 - 12) < 9.5 - y) F.clear(x, y, z);
    for (let i = 0; i < 14; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(2, 9);
      const x = Math.round(12 + Math.cos(a) * r);
      const z = Math.round(12 + Math.sin(a) * r);
      for (let y = 9; y >= 0; y--) if (F.has(x, y, z)) { F.set(x, y, z, 0xe8f0c8, hash3(x, y, z, seed) > 0.5); break; }
    }
  } else if (s.style === 'cone') {
    F = new VoxelModel(18, 26, 18);
    base = 2;
    for (let y = 0; y < 24; y++) {
      const t = y / 24;
      const ring = (y % 5) / 5;
      const r = (1 - t) * 7.5 * (0.75 + ring * 0.35) + 0.6;
      cyl(F, 9, 9, y, y + 1, r, (x, yy, z) => colorFn(x, yy * 0.5, z, 0));
      if (glow) cyl(F, 9, 9, y, y + 1, r, (x, yy, z) => (hash3(x, yy, z, seed + 77) < glow.p * 0.5 ? glow.c : null), true);
    }
  } else if (s.style === 'shards') {
    F = new VoxelModel(22, 22, 22);
    base = 2;
    leaf(F, 11, 4, 11, 5, 3, 5, seed);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rng.range(0, 0.6);
      const r = rng.range(2.5, 7.5);
      const x1 = 11 + Math.cos(a) * r;
      const z1 = 11 + Math.sin(a) * r;
      const col = pal[i % 4];
      const len = rng.range(10, 19);
      F.line(11, 4, 11, x1, len, z1, col, 2, hash3(i, 0, 0, seed) > 0.4);
      F.set(Math.floor(x1), Math.floor(len) + 1, Math.floor(z1), 0xffffff, true);
    }
  } else if (s.style === 'sparse') {
    F = new VoxelModel(22, 16, 22);
    base = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(0, 1.2);
      leaf(F, 11 + Math.cos(a) * 5, 6 + rng.range(-1, 4), 11 + Math.sin(a) * 5, rng.range(2.4, 3.4), rng.range(1.8, 2.6), rng.range(2.4, 3.4), seed + i, 0.8);
    }
    leaf(F, 11, 11, 11, 3, 2.2, 3, seed + 9, 0.8);
  } else {
    F = new VoxelModel(22, 16, 22);
    base = 2;
    leaf(F, 11, 7.5, 11, 7.5, 5, 7.5, seed);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rng.range(0, 1);
      leaf(F, 11 + Math.cos(a) * 5.5, 5 + rng.range(-1, 2.5), 11 + Math.sin(a) * 5.5, rng.range(3.2, 4.5), rng.range(2.6, 3.4), rng.range(3.2, 4.5), seed + i);
    }
    leaf(F, 11 + rng.range(-2, 2), 11, 11 + rng.range(-2, 2), 4.6, 3.2, 4.6, seed + 9);
  }
  return { F, base };
}

/** Parts for one tree of a type in SPECS, tagged with its woodcutting type. */
export function buildTree(type, seed = 1) {
  const s = SPECS[type];
  if (!s) throw new Error('No tree model for ' + type);
  const rng = new RNG(seed * 41 + type.length * 7);
  const { T, c } = buildTrunk(s, seed, rng);
  const { F, base } = buildCanopy(s, seed, rng);
  const top = (s.h - 2) * 0.125; // world height where the canopy's base row sits
  const half = F.sx / 2;
  const parts = bundle([
    [T, 0.125, c, 0, c],
    [F, 0.25, half, base - top / 0.25, F.sz / 2],
  ]);
  parts.treeType = type;
  return parts;
}

/** The colossal Worldheart Sapling: one landmark tree, golden leaves and drifting motes. */
export function buildWorldheart(seed = 1) {
  const rng = new RNG(seed * 97 + 5);
  const T = new VoxelModel(20, 46, 20);
  const c = 10;
  const bark = (x, y, z) => {
    const ang = Math.atan2(z + 0.5 - c, x + 0.5 - c);
    const streak = Math.sin(ang * 7 + y * 0.18 + hash3(x >> 1, 0, z >> 1, seed) * 2) > 0.4 ? 0.8 : 1;
    return shade(J(0x8a6a48, x, y, z, seed, 0.08), streak);
  };
  for (let y = 0; y < 44; y++) {
    const flare = y < 6 ? (6 - y) * 0.7 : 0;
    cyl(T, c, c, y, y + 1, 4.2 + flare - y * 0.04, bark);
  }
  // Veins of light spiralling up the trunk.
  for (let y = 2; y < 42; y++) {
    const a = y * 0.32;
    const r = 4.3 + (y < 6 ? (6 - y) * 0.7 : 0) - y * 0.04;
    T.set(Math.floor(c + Math.cos(a) * r), y, Math.floor(c + Math.sin(a) * r), 0xffe48a, true);
    T.set(Math.floor(c + Math.cos(a + Math.PI) * r), y, Math.floor(c + Math.sin(a + Math.PI) * r), 0xffe48a, true);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng.range(0, 0.6);
    T.line(c + Math.cos(a) * 4, 4, c + Math.sin(a) * 4, c + Math.cos(a) * 9.4, 0, c + Math.sin(a) * 9.4, bark, 3);
  }
  const F = new VoxelModel(30, 20, 30);
  const pal = [0x5a9a3a, 0x7ab44a, 0xa8cc5a, 0xe8d86a];
  const colorFn = (x, y, z) => {
    const t = clamp(y / 16, 0, 1);
    const idx = clamp(Math.floor(t * 3.4 + (hash3(x, y, z, seed + 5) - 0.5) * 1.6), 0, 3);
    return J(shade(pal[idx], 0.82 + t * 0.25), x, y, z, seed, 0.05);
  };
  const motes = (x, y, z) => (hash3(x, y, z, seed + 31) < 0.07 ? 0xfff2b0 : null);
  const lobes = [[15, 9, 15, 12, 6, 12], [8, 7, 10, 7, 5, 7], [22, 7, 19, 7, 5, 7], [12, 8, 22, 7, 4.5, 6], [19, 8, 8, 6.5, 4.5, 7], [15, 14, 15, 8, 4, 8]];
  lobes.forEach(([x, y, z, rx, ry, rz], i) => {
    blob(F, x, y, z, rx, ry, rz, colorFn, seed + i, 0.5);
    blob(F, x, y, z, rx, ry, rz, motes, seed + i, 0.5, true);
  });
  const parts = bundle([
    [T, 0.25, c, 0, c],
    [F, 0.5, 15, 2 - 10.5 / 0.5, 15],
  ]);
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
