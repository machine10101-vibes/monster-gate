import { VoxelModel, RNG, hash3, jitter, mix, shade, hex, clamp, lerp } from '../engine/voxel.js';
import { shelfPotionCell } from './potionModels.js';
import { fieldRock } from './rockSculpt.js';
import { greedyBuild } from '../engine/greedyMesh.js';
import { PX, Sprout, fade, join } from './plantKit.js';
import * as K from './treeKit.js';

export const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));

/** Build one or more voxel models into a list of geometry parts. */
export function bundle(entries) {
  const parts = [];
  for (const [m, size, ox, oy, oz] of entries) {
    const g = m.build(size, ox, oy, oz);
    for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

/** `bundle` for models carved small with broad areas of one tone: flat, evenly coloured faces are drawn as one. */
export function smooth(entries, tol = 9) {
  const parts = [];
  for (const [m, size, ox, oy, oz] of entries) {
    const g = greedyBuild(m, size, ox, oy, oz, tol);
    for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

export function cyl(m, cx, cz, y0, y1, r, color, glow = false) {
  const R = Math.ceil(r) + 1;
  for (let y = y0; y < y1; y++)
    for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++)
      for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        if (dx * dx + dz * dz <= r * r) {
          const c = typeof color === 'function' ? color(x, y, z) : color;
          if (c !== null && c !== undefined) m.set(x, y, z, c, glow);
        }
      }
}

function lathe(m, cx, cz, y0, radii, color, glow = false) {
  radii.forEach((r, i) => cyl(m, cx, cz, y0 + i, y0 + i + 1, r, color, glow));
}

export function blob(m, cx, cy, cz, rx, ry, rz, color, seed, noise = 0.35, glow = false) {
  for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d <= 1 + (hash3(x, y, z, seed) - 0.5) * noise) {
          const c = typeof color === 'function' ? color(x, y, z, d) : color;
          if (c !== null && c !== undefined) m.set(x, y, z, c, glow);
        }
      }
}

/* ------------------------------------------------------------------ */
/* Nature                                                              */
/* ------------------------------------------------------------------ */

/**
 * Foliage colour for one canopy voxel. Leaves gather in clumps of light and shade two and four voxels
 * across (a per-voxel pick read as static, not as leaves), the crown is sunlit and a touch warmer on
 * top and deep green underneath, and a few voxels glint or fall into shadow. `t` is 0 at the bottom of
 * the canopy and 1 at its crown; `d` is how far out from the middle of its blob the voxel sits.
 */
export function leafColor(pal, x, y, z, seed, t, d = 0) {
  const clump = hash3(x >> 1, y >> 1, z >> 1, seed + 5);
  const bough = hash3(x >> 2, y >> 2, z >> 2, seed + 6);
  const last = pal.length - 1;
  const idx = clamp(Math.floor(t * last * 0.86 + (clump - 0.5) * 2.2 + (bough - 0.5) * 1.3 + d * 0.5), 0, last);
  let c = shade(pal[idx], 0.68 + t * 0.44);
  c = mix(c, 0xfff0a8, t * t * 0.1);
  const h = hash3(x, y, z, seed + 7);
  if (h > 0.93) c = shade(c, 1.15);
  else if (h < 0.08) c = shade(c, 0.76);
  return J(c, x, y, z, seed, 0.04);
}

const PINE_G = [0x1f6a43, 0x287a4a, 0x226040, 0x2f8a52];
const PINE_BARK = { base: 0x7a5236, dark: 0x573722, light: 0x967050 };

/**
 * A pine: a straight, tapering trunk with the bark showing below the crown and between the whorls,
 * a couple of dead stubs where old boughs broke off, and tier on tier of drooping boughs, each tier a
 * star of separate boughs, dark at the heart and bright with new growth at the tips.
 */
export function buildPine(seed, snow = false) {
  const rng = new RNG(seed * 97 + 5);
  const R0 = rng.int(6, 7) * 0.25;
  const H = 3.8;
  const T = K.layer(0.125, -0.75, 0.75, 0, 1.75, -0.75, 0.75);
  // The crown's grid sits half a voxel off, so the trunk runs up the middle of a column and the tree ends in one tip.
  const F = K.layer(0.25, -R0 - 0.625, R0 + 0.625, 0.25, H, -R0 - 0.625, R0 + 0.625);
  const bark = K.barkOf({ ...PINE_BARK, seed, run: 6, furrow: 0.38, foot: 4 });
  // The stem is modelled finely where it shows; inside the crown one column of the coarse grid carries it on.
  K.tube(T, [[0, 0, 0], [0, 1.75, 0]], (t) => 0.225 - 0.09 * t + Math.max(0, 0.2 - t) * 0.45, bark);
  K.tube(F, [[0, 1.5, 0], [0, H - 0.5, 0]], 0.1, (x, y, z) => J(PINE_BARK.dark, x, y, z, seed, 0.06));
  K.roots(T, rng, { n: rng.int(4, 5), r: 0.24, reach: 0.5, rise: 0.26, col: bark });
  // Dead stubs under the crown, where the lowest boughs were shaded out and snapped.
  for (let i = 0; i < 2; i++) {
    const a = rng.range(0, Math.PI * 2);
    const y = 0.5 + i * 0.28 + rng.range(0, 0.1);
    K.tube(T, [[Math.cos(a) * 0.1, y, Math.sin(a) * 0.1], [Math.cos(a) * 0.42, y + 0.06, Math.sin(a) * 0.42]], 0.05, shade(PINE_BARK.dark, 0.9));
  }

  const n = 7;
  const tiers = [];
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const r = (R0 - 0.3) * (1 - f) ** 0.9 * rng.range(0.94, 1.05) + 0.3;
    tiers.push({ y: 1.3 + (H - 0.36 - 1.3) * f ** 0.86, r, droop: 0.12 + r * 0.2 });
  }
  tiers.push({ y: H - 0.1, r: 0.1, droop: 0 });
  const palette = PINE_G.map((p) => (rng.chance(0.5) ? p : shade(p, 0.95)));
  K.whorls(
    F, tiers,
    (x, y, z, k, e, top) => {
      const t = k / n;
      let col = palette[Math.floor(hash3(x >> 1, k, z >> 1, seed + 3) * palette.length)];
      col = mix(col, 0x3fa05a, t * 0.4);
      // Each bough is lit along its top, shaded underneath and darkest where it leaves the trunk.
      col = shade(col, (top ? 1.04 : 0.7) * (0.8 + e * 0.24));
      if (e > 0.8) col = mix(col, 0x9ad06a, 0.2);
      if (hash3(x, y, z, seed + 9) > 0.9) col = shade(col, 1.12);
      if (snow && top && e < 0.93 && hash3(x, y, z, seed + 5) > 0.16) col = mix(col, 0xf2f8ff, 0.9);
      return J(col, x, y, z, seed, 0.05);
    },
    { seed, lobes: 7, notch: 0.3, thick: 1.0, rag: 0.25 }
  );
  const S = K.boughTips(F, tiers, { seed, lobes: 7 });
  return join([...smooth([K.entry(T), K.entry(F)], 14), S.part()]);
}

const OAK_KINDS = {
  green: { pal: [0x2f8a3f, 0x3f9f47, 0x57b650, 0x76cc5c], bark: { base: 0x86603f, dark: 0x5f3f27, light: 0xa47c54 } },
  blossom: { pal: [0xf49ac1, 0xffb7d3, 0xe87fb0, 0xffd3e4], bark: { base: 0x7a584a, dark: 0x573a30, light: 0x97705e } },
  autumn: { pal: [0xa8662c, 0xc48432, 0xd69c3c, 0xe6b84e], bark: { base: 0x86603f, dark: 0x5f3f27, light: 0xa47c54 } },
  teal: { pal: [0x2a8a6a, 0x38a07a, 0x4fb88a, 0x7bd9a6], bark: { base: 0x7a624a, dark: 0x574330, light: 0x967c60 } },
  birch: { pal: [0x8fb84a, 0xc6dc62, 0x6a9a38, 0xd2e878], bark: { base: 0xf3eee4, dark: 0xddd6c6, light: 0xffffff } },
  maple: { pal: [0x8e3526, 0xae4428, 0xc6602e, 0xd88438], bark: { base: 0x885038, dark: 0x603422, light: 0xa56a4a } },
};

/**
 * A broadleaf tree: `green` oak, `birch`, `maple`, and the `blossom`, `autumn` and `teal` oaks.
 * Each has a trunk that flares into surface roots, boughs that fork off it and carry the leaves in
 * separate masses (lit on top, shaded underneath, with sky between them), and its own habit: the oak
 * broad and heavy-limbed, the maple a full round dome, the birch a slim white stem under an airy crown.
 */
export function buildOak(seed, kind = 'green') {
  const rng = new RNG(seed * 31 + 7);
  const spec = OAK_KINDS[kind] || OAK_KINDS.green;
  const birch = kind === 'birch';
  const maple = kind === 'maple';
  const blossom = kind === 'blossom';
  const pal = spec.pal;
  const bark = K.barkOf({
    ...spec.bark, seed,
    run: birch ? 9 : 7,
    furrow: birch ? 0.1 : 0.36,
    foot: birch ? 3 : 5,
    // Birch: dark lenticel dashes across the white bark, and a rough black foot on the old stem.
    mark: birch
      ? (c, x, y, z) => {
          if (y < 5 && hash3(x, y, z, seed + 21) > 0.35 + y * 0.12) return 0x3a332c;
          const row = hash3(0, y, 0, seed + 22);
          if (row > 0.62 && hash3(x >> 1, y, z >> 1, seed + 23) > 0.42) return 0x2a2622;
          if (hash3(x >> 1, y >> 1, z >> 1, seed + 24) > 0.93) return 0x4a4038;
          return c;
        }
      : null,
  });
  const limb = (x, y, z) => J(birch ? 0xd9d2c2 : spec.bark.dark, x, y, z, seed, 0.06);
  const leaf = (x, y, z, v, d, g, i) => {
    const t = K.leafLight(v, g);
    if (blossom && hash3(x >> 1, y, z >> 1, seed + 8) > 0.76) return J(shade(0x4aa84a, 0.7 + t * 0.34), x, y, z, seed, 0.05);
    return shade(leafColor(pal, x, y, z, seed, t, d * 0.5), 0.95 + hash3(i, seed, 2, 41) * 0.1);
  };
  const H = 4.88;
  let o;
  if (birch) {
    o = { H, coarse: 0.2, trunkH: 2.35, trunkR: 0.19, crownR: 1.9, crownY: 2.0, lean: 0.3, flat: 0.78, topR: 0.4, heartR: 0.34, taper: 0.4, flare: 0.3, rootN: 4, rootReach: 0.42, noise: 0.4, plan: K.columnPlan(rng, 8, { reach: 0.78, size: 0.4, lo: 0.18, hi: 0.74 }) };
  } else if (maple) {
    o = { H, coarse: 0.2, trunkH: 1.55, trunkR: 0.25, crownR: 2.25, crownY: 1.7, lean: 0.18, flat: 0.8, topR: 0.62, heartR: 0.56, rootN: 5, rootReach: 0.52, plan: K.spreadPlan(rng, 6, { low: 0.3, high: 0.6, reach: 0.64, size: 0.45 }) };
  } else if (blossom) {
    o = { H, trunkH: 1.6, trunkR: 0.23, crownR: 2.35, crownY: 1.9, lean: 0.32, flat: 0.52, topR: 0.5, rootN: 5, rootReach: 0.5, noise: 0.42, plan: K.spreadPlan(rng, 6, { low: 0.3, high: 0.64, reach: 0.72, size: 0.4 }) };
  } else {
    o = { H, trunkH: 1.75, trunkR: 0.27, crownR: 2.35, crownY: 1.8, lean: 0.24, flat: 0.72, topR: 0.62, heartR: 0.58, rootN: 5, rootReach: 0.56, plan: K.spreadPlan(rng, 6, { low: 0.26, high: 0.6, reach: 0.7, size: 0.47 }) };
  }
  const tree = K.broadleaf(rng, { ...o, seed, bark, limb, leaf });
  const { T, F } = tree;
  // A knot and a snapped stub on the trunk.
  const ka = rng.range(0, Math.PI * 2);
  const kp = tree.stemAt(o.trunkH * rng.range(0.4, 0.6));
  K.tube(T, [kp, [kp[0] + Math.cos(ka) * (o.trunkR + 0.14), kp[1] + 0.08, kp[2] + Math.sin(ka) * (o.trunkR + 0.14)]], 0.06, birch ? 0x2a2622 : shade(spec.bark.dark, 0.9));
  if (birch) {
    // Fine twigs weep from the tips of a birch's boughs.
    for (const tp of tree.tips) {
      for (let k = 0; k < 2; k++) {
        const a = tp.a + rng.range(-0.9, 0.9);
        const r = tp.rx * rng.range(0.5, 0.95);
        const x = tp.tip[0] + Math.cos(a) * r;
        const z = tp.tip[2] + Math.sin(a) * r;
        const len = rng.int(1, 2);
        for (let j = 0; j < len; j++) {
          const y = tp.tip[1] - tp.rx * 0.2 - j * 0.25;
          K.put(F, x, y, z, leaf(K.vx(F, x), K.vy(F, y), K.vz(F, z), -0.3 - j * 0.15, 0.9, 0.3, 0));
        }
      }
    }
  }
  const S = K.leafSprays(F, tree.masses, birch ? { seed, per: 7.5, len: 0.32, w: 0.19 } : maple ? { seed, per: 6.5, len: 0.36, w: 0.27, tip: 0.62 } : { seed, per: 6.5 });
  return join([...smooth([K.entry(T), K.entry(F)], 14), S.part()]);
}

/**
 * The redwood: a fluted red column on buttress roots, bare for half its height but for the stubs of
 * boughs long gone and the moss on its weather side, then a deep crown of heavy boughs, each carrying
 * its own flat pad of needles, widest low down and drawing in to the leader.
 */
export function buildGiant(seed) {
  const rng = new RNG(seed * 13 + 3);
  const H = 13.3;
  const pal = [0x1f7a58, 0x2a9068, 0x3fae7a, 0x66cf90];
  const raw = K.barkOf({ base: 0x985640, dark: 0x6a3826, light: 0xb47452, seed, run: 9, furrow: 0.4, foot: 4 });
  const bark = (x, y, z) => {
    // Moss climbs the weather side of the trunk and sits thick on the roots.
    const side = hash3(x >> 1, y >> 2, z >> 1, seed + 4) * 0.7 + (x > 15 ? 0.2 : 0) + (y < 6 ? 0.16 : 0) - y * 0.006;
    if (side > 0.72) return J(mix(0x3d8a3c, 0x59a04a, hash3(x, y, z, 1)), x, y, z, seed, 0.1);
    return raw(x, y, z);
  };
  const leaf = (x, y, z, v, d, g, i) => shade(leafColor(pal, x, y, z, seed, K.leafLight(v, g, 0.6), d * 0.5), 0.94 + hash3(i, seed, 2, 41) * 0.12);
  const plan = K.columnPlan(rng, 10, { reach: 0.92, size: 0.44, lo: 0.06, hi: 0.78 });
  const tree = K.broadleaf(rng, {
    H, trunkH: 7.4, trunkR: 0.86, crownR: 5.1, crownY: 6.7, lean: 0.35, flat: 0.5, topR: 0.4, heartR: 0.4,
    fine: 0.25, coarse: 1 / 3, fineHalf: 3.2, leaderR: 0.22, taper: 0.32, flare: 0.5, boughR: 0.4,
    rootN: 6, rootReach: 2.05, rootRise: 1.3, flute: { n: 9, depth: 0.1, fade: 9, phase: seed },
    plan, seed, bark, limb: (x, y, z) => J(0x532718, x, y, z, seed, 0.07), leaf, noise: 0.4, hang: 1,
  });
  // Stubs of the boughs it shed on the way up.
  for (let i = 0; i < 4; i++) {
    const a = rng.range(0, Math.PI * 2);
    const p = tree.stemAt(2.4 + i * 1.1 + rng.range(0, 0.5));
    K.tube(tree.T, [p, [p[0] + Math.cos(a) * 1.25, p[1] + 0.25, p[2] + Math.sin(a) * 1.25]], (t) => 0.2 - t * 0.08, raw);
  }
  const S = K.leafSprays(tree.F, tree.masses, { seed, per: 2.6, len: 0.6, w: 0.32, droop: 1 });
  return join([...smooth([K.entry(tree.T), K.entry(tree.F)], 14), S.part()]);
}

/** A tussock of grass: tall blades that rise from the middle and arch over, short ones splayed round the foot, and a few stalks gone to seed. */
export function buildGrassTuft(seed, palette = 'green') {
  const rng = new RNG(seed * 7 + 1);
  const pals = {
    green: { lo: [0x3f8a30, 0x4a9a35], hi: [0x86cf52, 0x74c048, 0x9ad85e], seed: 0xd9cf8c },
    forest: { lo: [0x2a7443, 0x2f7f4a], hi: [0x5cb878, 0x4ea86a, 0x74c888], seed: 0xc8d09a },
    gold: { lo: [0x8f9a38, 0x9c8f36], hi: [0xe8d25a, 0xdcbc4c, 0xf0de7c], seed: 0xf6e6a0 },
  };
  const pal = pals[palette];
  const S = new Sprout();
  const n = 11 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const inner = i < 5;
    const a = i * 2.399 + rng.range(-0.3, 0.3);
    const r = inner ? rng.range(0.02, 0.08) : rng.range(0.1, 0.2);
    const len = inner ? rng.range(0.55, 0.84) : rng.range(0.3, 0.52);
    const w = PX * (inner ? 1.5 : 1.35);
    S.leaf({
      at: [Math.cos(a) * r, -0.04, Math.sin(a) * r],
      yaw: a + rng.range(-0.35, 0.35),
      up: inner ? rng.range(1.25, 1.45) : rng.range(0.95, 1.2),
      down: inner ? rng.range(0.25, 0.8) : rng.range(-0.1, 0.4),
      curve: 1.6,
      len,
      w: [w * 0.8, w, w * 0.8, w * 0.42],
      roll: rng.range(-0.5, 0.5),
      color: fade(pal.lo[i % 2], pal.hi[i % 3], 1.25),
      dark: 0.72,
    });
  }
  // Seed heads stand above the blades.
  const heads = 1 + (seed % 3);
  for (let i = 0; i < heads; i++) {
    const a = rng.range(0, Math.PI * 2);
    const h = rng.range(0.66, 0.88);
    const lx = Math.cos(a) * 0.12;
    const lz = Math.sin(a) * 0.12;
    S.add(0, 0, -0.04, h, PX * 0.42, PX * 0.42, pal.hi[2], { yaw: a, lx, lz, foot: 0.6, cap: false });
    S.add(lx, lz, h - 0.02, h + 0.1, PX * 0.85, PX * 0.85, pal.seed, { yaw: a + 0.4, lx: lx * 0.25, lz: lz * 0.25, foot: 0.82 });
    S.add(lx * 1.25, lz * 1.25, h + 0.09, h + 0.16, PX * 0.5, PX * 0.5, shade(pal.seed, 1.08), { yaw: a, foot: 0.95 });
  }
  return [S.part()];
}

/** Meadow flowers: three on slender bending stems out of a rosette of leaves, one open wide, one turned aside, one still in bud. */
export function buildFlower(seed, head, center = 0xffd23f) {
  const rng = new RNG(seed * 11 + 2);
  const S = new Sprout();
  const green = 0x3c8f35;
  const petals = 5 + (seed % 3);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + seed;
    const w = PX * 1.25;
    S.leaf({ at: [Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03], yaw: a, up: rng.range(0.7, 1.0), down: -0.15, len: rng.range(0.24, 0.34), w: [w * 0.7, w, w * 0.6], color: fade(0x35802f, 0x5cb548), fold: 0.35 });
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + seed * 1.7;
    const h = [0.7, 0.54, 0.4][i] * rng.range(0.92, 1.08);
    const out = i === 0 ? 0.04 : 0.15;
    const top = [Math.cos(a) * out, h, Math.sin(a) * out];
    S.stem([[Math.cos(a) * 0.03, -0.03, Math.sin(a) * 0.03], [Math.cos(a) * out * 0.35, h * 0.55, Math.sin(a) * out * 0.35], top], PX * 0.55, fade(shade(green, 0.9), 0x62ad48), { w1: PX * 0.42 });
    // A leaf on the stem.
    S.leaf({ at: [Math.cos(a) * out * 0.35, h * 0.5, Math.sin(a) * out * 0.35], yaw: a + 1.6 + i, up: 0.9, down: 0.1, len: 0.13, w: [PX * 0.8, PX * 0.5], color: 0x4fa640 });
    if (i < 2) {
      const l = PX * (i ? 2.1 : 2.6);
      S.bloom(top[0], top[1], top[2], { petals, len: l, w: [PX * 1.2, PX * 1.7, PX * 1.0], color: (t) => shade(mix(head, center, t < 0.3 ? 0.22 : 0), 0.86 + t * 0.2), heart: center, up: 0.5, down: 0.02, yaw: a, tilt: i ? 0.3 : 0.1 });
    } else {
      S.add(top[0], top[2], h - PX * 0.2, h + PX * 0.7, PX * 1.0, PX * 1.0, 0x4fa640, { yaw: a, foot: 0.8 });
      S.add(top[0], top[2], h + PX * 0.6, h + PX * 1.7, PX * 0.8, PX * 0.8, head, { yaw: a + 0.6, foot: 0.85 });
    }
  }
  return [S.part()];
}

/** A fern: a shuttlecock of arching fronds, each with leaflets down both sides that shorten to the tip, and young fronds still curled in the heart. */
export function buildFern(seed) {
  const rng = new RNG(seed * 5 + 9);
  const S = new Sprout();
  const n = 8 + (seed % 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const low = i % 2;
    const len = rng.range(0.62, 0.78) * (low ? 1 : 0.86);
    const up = low ? rng.range(0.85, 1.0) : rng.range(1.15, 1.3);
    const down = low ? -0.55 : -0.25;
    const steps = 7;
    const lo = [0x257a42, 0x2d8a4a][low];
    const hi = [0x6ccb82, 0x58b872][low];
    let x = Math.cos(a) * 0.04;
    let y = 0;
    let z = Math.sin(a) * 0.04;
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const pitch = up + (down - up) * t;
      const d = len / steps;
      const nx = x + Math.cos(a) * Math.cos(pitch) * d;
      const ny = y + Math.sin(pitch) * d;
      const nz = z + Math.sin(a) * Math.cos(pitch) * d;
      const c = mix(lo, hi, t);
      S.leaf({ at: [x, y, z], yaw: a, up: pitch, down: pitch, len: d * 1.05, w: [PX * (0.6 - t * 0.25)], color: shade(c, 0.8) });
      if (k > 0) {
        const pl = 0.2 * Math.sin(Math.min(1, t * 1.5 + 0.12) * Math.PI * 0.62) * (1.12 - t * 0.72);
        for (const sd of [-1, 1]) {
          S.leaf({ at: [x, y + 0.004, z], yaw: a + sd * (1.22 - t * 0.35), up: 0.16 + pitch * 0.22, down: -0.32, len: pl, w: [d * 0.82, d * 0.5], color: (q) => shade(c, 0.92 + q * 0.16), dark: 0.66 });
        }
      }
      x = nx;
      y = ny;
      z = nz;
    }
    S.leaf({ at: [x, y, z], yaw: a, up: down, down: down - 0.2, len: 0.07, w: [PX * 0.7], color: hi });
  }
  // Fiddleheads.
  for (let i = 0; i < 2; i++) {
    const a = i * 3 + seed;
    const h = 0.26 + i * 0.09;
    S.add(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, h, PX * 0.55, PX * 0.55, 0x7fae4c, { yaw: a, foot: 0.6 });
    S.add(Math.cos(a) * 0.09, Math.sin(a) * 0.09, h - PX * 0.9, h + PX * 0.5, PX * 1.2, PX * 0.7, 0x96c25a, { yaw: -a, foot: 0.8 });
  }
  return [S.part()];
}

/**
 * A bush: woody stems showing at the foot, leaf masses heaped into an uneven crown with dark hollows between them, and
 * sprays of separate leaves standing out all over it, so its edge is leaves and not cubes. `berry` hangs it with red berries.
 */
export function buildBush(seed, berry = false) {
  const rng = new RNG(seed * 23 + 11);
  const pal = [0x24713c, 0x2f8a48, 0x43a556, 0x62c26c];
  const L = K.layer(0.125, -1, 1, 0, 1.25, -1, 1);
  const leaf = (x, y, z, v, d) => leafColor(pal, x, y, z, seed, clamp(0.12 + (v * 0.5 + 0.5) * 0.45 + (y / 10) * 0.4, 0, 1), d * 0.4);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + seed;
    K.tube(L, [[Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4]], 0.05, (x, y, z) => J(0x5b3d24, x, y, z, seed, 0.08));
  }
  const lumps = [[0, 0.64, 0, 0.54, 0.42]];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + rng.range(-0.25, 0.25) + seed;
    const r = rng.range(0.38, 0.48);
    lumps.push([Math.cos(a) * r, rng.range(0.34, 0.52), Math.sin(a) * r, rng.range(0.34, 0.42), rng.range(0.28, 0.35)]);
  }
  lumps.forEach(([x, y, z, r, h], i) => K.leafMass(L, x, y, z, r, h, r, leaf, seed * 7 + i, { noise: 0.3, under: 0.8 }));
  const S = new Sprout();
  lumps.forEach(([x, y, z, r, h], i) => {
    const m = i ? 12 : 18;
    for (let k = 0; k < m; k++) {
      const a = k * 2.399 + i;
      const v = 1 - ((k + 0.5) / m) * 1.25;
      const q = Math.sqrt(Math.max(0, 1 - v * v));
      const px = x + Math.cos(a) * r * q * 0.94;
      const pz = z + Math.sin(a) * r * q * 0.94;
      const py = y + h * v * 0.94;
      if (py < 0.12 || lumps.some(([lx, ly, lz, lr, lh], j) => j !== i && ((px - lx) / lr) ** 2 + ((py - ly) / lh) ** 2 + ((pz - lz) / lr) ** 2 < 0.72)) continue;
      const t = clamp(py / 1.05, 0, 1);
      const c = shade(mix(pal[2], 0x96e082, t * 0.85), rng.range(0.9, 1.12));
      const up = Math.asin(clamp(v, -0.4, 1)) * 0.7 + 0.25;
      const w = PX * rng.range(1.9, 2.6);
      S.leaf({ at: [px, py, pz], yaw: a + rng.range(-0.4, 0.4), up, down: up - 0.8, len: rng.range(0.2, 0.28), w: [w, w * 0.62], roll: rng.range(-0.5, 0.5), color: (e) => shade(c, 0.86 + e * 0.22), dark: 0.6 });
      if (berry && k % 3 === 1 && v < 0.75) S.add(px + Math.cos(a) * 0.05, pz + Math.sin(a) * 0.05, py - 0.06, py + 0.03, PX * 1.15, PX * 1.15, k % 2 ? 0xe03a52 : 0xc92a40, { yaw: a, foot: 0.72 });
    }
  });
  return [...bundle([K.entry(L)]), S.part()];
}

/**
 * Mushrooms in a troop: a big one, its smaller neighbour and a button just up. Each has a stem swollen at the foot with
 * a torn ring, a cap domed and rolled at the rim with gills under it, and its kind's own marks: white warts on the red,
 * rings of darker brown, a violet sheen, or light under the skin of the glowing one.
 */
export function buildMushroom(seed, kind = 'red') {
  const rng = new RNG(seed * 3 + 1);
  const size = 0.0625;
  const M = new VoxelModel(22, 17, 22);
  const caps = { red: [0xa8241e, 0xd9392f, 0xff6a4e], brown: [0x7a4a28, 0x9a6238, 0xc48a54], purple: [0x6a34a4, 0x8a4ac8, 0xbd86f4], glow: [0x24bca8, 0x39e0c8, 0xa8fff2] };
  const [dark, mid, light] = caps[kind];
  const gill = { red: 0xf2e2c4, brown: 0xd8b98a, purple: 0xd8c0ec, glow: 0x1f8f86 }[kind];
  const lit = kind === 'glow';
  const n = 2 + (seed % 2);
  const a0 = rng.range(0, Math.PI * 2);
  for (let i = 0; i < n; i++) {
    const a = a0 + i * 2.3;
    const cx = 11 + (i ? Math.cos(a) * 5.4 : Math.cos(a) * -2);
    const cz = 11 + (i ? Math.sin(a) * 5.4 : Math.sin(a) * -2);
    const r = [rng.range(5.0, 5.8), rng.range(3.2, 3.9), 2.0][i];
    const h = [rng.int(7, 8), rng.int(4, 5), 2][i];
    const st = [1.35, 1.05, 0.9][i];
    for (let y = 0; y < h + 1; y++) cyl(M, cx, cz, y, y + 1, y < 2 ? st + 0.55 : st, () => (y < 1 ? 0xcfc0a0 : y === h - 2 && i < 2 ? 0xfaf4e4 : 0xece2cc));
    // The torn ring under the cap.
    if (i === 0 && !lit) cyl(M, cx, cz, h - 2, h - 1, st + 0.8, (x, y, z) => (hash3(x, y, z, seed) > 0.3 ? 0xf6efdc : null));
    const R = Math.max(2, Math.round(r * 0.6));
    for (let y = 0; y <= R; y++) {
      const t = y / R;
      // The rim turns in below its widest ring.
      const rr = y === 0 ? r * 0.92 : r * Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.25) * 1.22) ** 2));
      cyl(M, cx, cz, h + y, h + y + 1, rr, (x, yy, z) => {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz) / r;
        if (y === 0 && d < 0.8) return Math.floor(Math.atan2(z + 0.5 - cz, x + 0.5 - cx) * 5) % 2 ? gill : shade(gill, 0.8);
        if (kind === 'red' && y > 0 && hash3((x + i) >> 1, yy >> 1, z >> 1, seed + i) > 0.85) return 0xfff6e6;
        if (kind === 'brown' && Math.abs(d - 0.62) < 0.12) return mix(dark, mid, 0.35);
        return y === 0 ? dark : t > 0.72 ? light : t > 0.35 ? mix(mid, light, 0.3) : mid;
      }, lit && y > 0);
    }
    if (lit) for (let k = 0; k < 7; k++) M.set(cx + Math.cos(k * 2.4) * r * 0.6, h + Math.round(R * 0.7), cz + Math.sin(k * 2.4) * r * 0.6, 0xeafffb, true);
  }
  return smooth([[M, size, 11, 0, 11]], 12);
}

/**
 * A mushroom as tall as a hunter: a stalk swollen at the foot under a torn ring, a wide cap with a rolled rim, gills set
 * out in blades beneath it, raised warts on top, and young ones coming up round its foot.
 */
export function buildBigMushroom(seed, kind = 'red') {
  const rng = new RNG(seed * 17 + kind.length);
  const caps = { red: [0xb8241f, 0xdc3a26, 0xf0583a], pink: [0xc84a8a, 0xe86aa8, 0xfa90c4], purple: [0x6a34b0, 0x8c50d8, 0xaa78ee], blue: [0x2478b8, 0x3f9ade, 0x6cbcf4] };
  const pal = caps[kind];
  const s = 0.125;
  const M = new VoxelModel(24, 20, 24);
  const c = 12;
  const lean = [rng.range(-0.6, 0.6), rng.range(-0.6, 0.6)];
  for (let y = 0; y < 11; y++) {
    const r = 2.1 + Math.max(0, 3 - y) ** 1.3 * 0.42 + (y > 8 ? (y - 8) * 0.35 : 0);
    const ox = c + (lean[0] * y) / 11;
    const oz = c + (lean[1] * y) / 11;
    cyl(M, ox, oz, y, y + 1, r, (x, yy, z) => (hash3(x, yy >> 2, z, seed) > 0.62 ? 0xeadcb8 : 0xfff2d8));
  }
  const cx = c + lean[0];
  const cz = c + lean[1];
  const R = 10.2;
  for (let y = 0; y < 8; y++) {
    for (let z = 0; z < 24; z++)
      for (let x = 0; x < 24; x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const d = Math.hypot(dx, dz);
        const rim = R * (1 + 0.03 * Math.sin(Math.atan2(dz, dx) * 5 + seed));
        const dome = 6.6 * Math.sqrt(Math.max(0, 1 - (d / rim) ** 2.4));
        if (d > rim || y > dome + 0.6 || y < dome - 2.6 - (1 - d / rim) * 2) continue;
        const t = clamp(y / 6 + (1 - d / rim) * 0.35, 0, 1);
        const mottle = (hash3(x >> 1, y >> 1, z >> 1, seed) - 0.5) * 0.4;
        M.set(x, y + 10, z, t + mottle > 0.78 ? pal[2] : t + mottle > 0.34 ? pal[1] : pal[0]);
      }
  }
  const S = new Sprout();
  const W = (x, z) => [(x - c) * s, (z - c) * s];
  const [px, pz] = W(cx, cz);
  // Gills, and the ring the cap tore from.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const co = Math.cos(a);
    const si = Math.sin(a);
    const A = [px + co * 0.3, 1.24, pz + si * 0.3];
    const B = [px + co * R * s * 0.93, 1.3, pz + si * R * s * 0.93];
    const C = [B[0], 1.4, B[2]];
    const D = [A[0], 1.52, A[2]];
    const g = i % 2 ? 0xf2e4c4 : 0xd9c49a;
    S.quad(A, B, C, D, [si, 0, -co], g, [0.72, 1, 0.9, 0.5]);
    S.quad(D, C, B, A, [-si, 0, co], g, [0.5, 0.9, 1, 0.72]);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    S.leaf({ at: [px * 0.7 + Math.cos(a) * 0.27, 0.94, pz * 0.7 + Math.sin(a) * 0.27], yaw: a, up: -0.35, down: -1.35, len: 0.2 + (i % 3) * 0.05, w: [0.19, 0.17], color: fade(0xf6eedc, 0xd8c8a4) });
  }
  // Warts: raised, crumbling flakes of the veil, larger toward the middle.
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399 + seed;
    const f = Math.sqrt((i + 0.4) / 22) * 0.9;
    const d = f * R;
    const y = 10 + 6.6 * Math.sqrt(Math.max(0, 1 - f ** 2.4));
    const w = 0.2 - f * 0.09 + (i % 3) * 0.02;
    const [x, z] = W(cx + Math.cos(a) * d, cz + Math.sin(a) * d);
    S.add(x, z, y * s - 0.05, y * s + 0.13, w, w, 0xfff4e0, { yaw: a, foot: 0.85, lx: -Math.cos(a) * f * 0.03, lz: -Math.sin(a) * f * 0.03 });
  }
  // The young, and the grass they push through.
  for (let i = 0; i < 3; i++) {
    const a = seed + i * 2.2;
    const d = 0.62 + i * 0.12;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 0.18 + i * 0.12;
    const r = 0.13 + i * 0.035;
    S.add(x, z, 0, h + 0.03, r * 0.62, r * 0.62, 0xf0e6cf, { yaw: a, foot: 0.75, cap: false });
    S.add(x, z, h, h + r * 0.55, r * 2, r * 2, pal[1], { yaw: a, foot: 0.8 });
    S.add(x, z, h, h + r * 0.55, r * 2, r * 2, pal[1], { yaw: a + 0.785, foot: 0.8 });
    S.add(x, z, h + r * 0.5, h + r * 1.05, r * 1.35, r * 1.35, pal[2], { yaw: a + 0.4, foot: 0.92 });
    S.add(x, z, h + r, h + r * 1.2, r * 0.5, r * 0.5, 0xfff4e0, { yaw: a });
  }
  for (let i = 0; i < 4; i++) sprigs(S, Math.cos(i * 1.6 + seed) * 0.42, 0, Math.sin(i * 1.6 + seed) * 0.42, 0.24, 4, i, 0x5cae48);
  return join([...smooth([[M, s, c, 0, c]], 8), S.part()]);
}

/**
 * A scattered rock, or with `big` a boulder-sized outcrop: faceted stone sculpted like the ore rocks, in a shape
 * chosen by its seed (rockSculpt.js). `tone` 'sand' is desert sandstone: warm, banded and bare (no moss or
 * lichen grows on it).
 */
export function buildRock(seed, big = false, tone = 'grey') {
  const rng = new RNG(seed * 17 + 2);
  const rx = rng.range(3.5, big ? 7 : 5);
  const rz = rng.range(3.5, big ? 7 : 5);
  const ry = rng.range(2.4, big ? 5.4 : 3.6);
  return fieldRock(seed, big, tone === 'sand' ? 'sand' : 'grey', rx * 0.25 + 0.06, rz * 0.25 + 0.06, ry * 0.225 + 0.05);
}

/** Bark, cut wood and what grows on it, shared by stumps and fallen logs. */
const LOG_BARK = { base: 0x7f5a3a, dark: 0x583a24, light: 0x9c744c };
const LOG_CUT = [0xe0bc86, 0xc79c62];

/** A bracket fungus: `n` half-round shelves one above another on an upright face, out along `a` from (x, y, z). */
function shelves(S, x, y, z, a, n, c = 0xd9a45c) {
  for (let k = 0; k < n; k++) {
    const r = 0.13 - k * 0.02;
    const yy = y + k * 0.1;
    for (let q = -1; q <= 1; q++) S.leaf({ at: [x, yy, z], yaw: a + q * 0.85, up: 0.12, down: -0.12, len: r * (q ? 0.92 : 1.05), w: [r * 0.7, r * 0.95], color: (t) => (t < 0.6 ? c : 0xf4e2bc), dark: 0.72 });
  }
}

/** A tuft of moss and small leaves, `r` across. */
function sprigs(S, x, y, z, r, n, seed, c = 0x5f9e44) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    S.leaf({ at: [x + Math.cos(a) * r * 0.3, y, z + Math.sin(a) * r * 0.3], yaw: a, up: 1.0 - (k % 2) * 0.35, down: -0.2, len: r * (0.8 + (k % 3) * 0.2), w: [r * 0.24, r * 0.3, r * 0.12], color: fade(shade(c, 0.8), shade(c, 1.25)) });
  }
}

/**
 * The stump of a felled tree: ridged bark drawn out into roots, growth rings on the cut, a splintered hinge, and moss, bracket fungus and toadstools moving in.
 * `wood` ({ bark, barkHi, cut, heart, ring }) is a tree newly felled by a hunter: its own colours, clean, with chips round its foot.
 */
export function buildStump(seed, wood = null) {
  const bark = wood ? { base: wood.bark, dark: mix(wood.bark, wood.ring, 0.6), light: wood.barkHi } : LOG_BARK;
  const cut = wood ? [wood.cut, shade(wood.cut, 0.86)] : LOG_CUT;
  const heart = wood ? wood.heart : 0x9a6c3c;
  const rng = new RNG(seed * 19 + 4);
  const s = 0.0625;
  const L = K.layer(s, -0.94, 0.94, 0, 0.9, -0.94, 0.94);
  const n = 9;
  const top = 0.56;
  const ha = rng.range(0, Math.PI * 2);
  const ridge = (dx, dz) => Math.cos(Math.atan2(dz, dx) * n + seed);
  // Bark in long ridges and furrows, one tone to a ridge, so it reads as bark and draws cheaply.
  const barkAt = (x, y, z) => {
    const w = ridge(K.wx(L, x), K.wz(L, z)) + (hash3(x >> 1, y >> 3, z >> 1, seed) - 0.5) * 0.9;
    const c = w > 0.45 ? bark.light : w > -0.35 ? bark.base : bark.dark;
    return shade(c, y < 2 ? 0.84 : 1);
  };
  K.tube(L, [[0, 0, 0], [0, top, 0]], (t) => 0.47 - t * 0.03 + Math.max(0, 0.34 - t) ** 1.5 * 0.7, barkAt, { flute: { n, depth: 0.05, phase: seed } });
  K.roots(L, rng, { n: 5, r: 0.5, reach: 0.86, rise: 0.27, col: barkAt, thick: 0.25 });
  const m = L.m;
  const ty = K.vy(L, top - 0.001);
  m.carve(0, ty + 1, 0, m.sx, m.sy, m.sz);
  for (let z = 0; z < m.sz; z++)
    for (let x = 0; x < m.sx; x++) {
      if (!m.has(x, ty, z)) continue;
      const dx = K.wx(L, x);
      const dz = K.wz(L, z);
      const d = Math.hypot(dx, dz) + Math.sin(Math.atan2(dz, dx) * 3 + seed) * 0.015;
      if (d > 0.4) {
        // The rim of bark stands a little proud of the cut.
        if (hash3(x >> 1, 4, z >> 1, seed) > 0.4) m.set(x, ty + 1, z, barkAt(x, ty, z));
        continue;
      }
      const crack = Math.abs(Math.sin(Math.atan2(dz, dx) * 1.5 + seed)) < 0.06 && d > 0.09;
      m.set(x, ty, z, d < (wood ? 0.09 : 0.05) || crack ? heart : cut[Math.floor(d / 0.066) % 2]);
      // The hinge: splinters standing where the trunk tore as it fell.
      if (dx * Math.cos(ha) + dz * Math.sin(ha) > 0.27) m.set(x, ty + 1, z, cut[1]);
    }
  const S = new Sprout();
  for (let i = 0; i < 7; i++) {
    const a = ha + (i - 3) * 0.22;
    S.prism([Math.cos(a) * 0.36, top - 0.02, Math.sin(a) * 0.36], [Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12], 0.13 + hash3(i, seed, 1, 2) * 0.22, 0.045, cut[i % 2], { sides: 4, shoulder: 0.3, turn: a, tip: shade(cut[0], 1.08) });
  }
  if (wood) {
    // Chips thrown by the axe.
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399 + seed;
      const d = 0.62 + (i % 4) * 0.08;
      S.leaf({ at: [Math.cos(a) * d, 0.025, Math.sin(a) * d], yaw: a * 1.7, up: 0.25, down: 0.1, len: 0.12, w: [0.07, 0.05], color: cut[i % 2] });
    }
    return join([...smooth([K.entry(L)], 8), S.part()]);
  }
  // Moss on the weather side.
  const ma = ha + 2.4;
  K.dress(L, (x, y, z) => {
    const side = K.wx(L, x) * Math.cos(ma) + K.wz(L, z) * Math.sin(ma);
    return side > 0.16 && hash3(x >> 2, y >> 2, z >> 2, seed + 7) > 0.42 ? (hash3(x >> 1, y >> 1, z >> 1, seed + 9) > 0.5 ? 0x4f8a3c : 0x66a24a) : null;
  });
  for (let i = 0; i < 4; i++) {
    const a = ma + (i - 1.5) * 0.5;
    sprigs(S, Math.cos(a) * 0.5, i % 2 ? 0.3 : 0.05, Math.sin(a) * 0.5, 0.17, 5, i + seed);
  }
  shelves(S, Math.cos(ha + 4.2) * 0.46, 0.22, Math.sin(ha + 4.2) * 0.46, ha + 4.2, 3);
  // Toadstools at the foot.
  for (let i = 0; i < 3; i++) {
    const a = ha + 3.4 + i * 0.5;
    const d = 0.66 + (i % 2) * 0.1;
    const h = 0.14 + i * 0.05;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const r = 0.1 + i * 0.02;
    S.add(x, z, 0, h, 0.045, 0.045, 0xf0e6d0, { yaw: a, cap: false });
    S.add(x, z, h - 0.02, h + 0.045, r * 2, r * 2, 0xd9402f, { yaw: a, foot: 0.8 });
    S.add(x, z, h + 0.04, h + 0.09, r * 1.3, r * 1.3, 0xe95a44, { yaw: a + 0.78, foot: 0.95 });
    S.add(x + r * 0.4, z + r * 0.2, h + 0.07, h + 0.105, 0.04, 0.04, 0xfff4e0, { yaw: a });
  }
  return join([...smooth([K.entry(L)], 8), S.part()]);
}

/** Heavy timber span with a plank deck, cross-beams, stone-height piles and raised rails. */
export function buildForestBridge(seed = 1) {
  const B = new VoxelModel(56, 18, 24);
  const dark = (x, y, z) => J(0x4b3020, x, y, z, seed, 0.06);
  const beam = (x, y, z) => J(0x694328, x, y, z, seed + 1, 0.07);
  const plank = (x, y, z) => {
    const palette = [0x9a6a3c, 0x85552f, 0xb27a48, 0x76502f];
    return J(palette[Math.floor(hash3(x >> 1, y, z, seed + 2) * palette.length)], x, y, z, seed + 2, 0.06);
  };
  B.box(0, 6, 3, 56, 9, 6, dark);
  B.box(0, 6, 18, 56, 9, 21, dark);
  for (let x = 4; x < 56; x += 8) {
    B.box(x, 5, 2, x + 2, 8, 22, beam);
  }
  for (let x = 0; x < 56; x += 3) {
    B.box(x, 8, 3, Math.min(56, x + 2), 10, 21, plank);
  }
  for (const x of [3, 51]) {
    B.box(x, 0, 4, x + 3, 8, 7, dark);
    B.box(x, 0, 17, x + 3, 8, 20, dark);
  }
  for (let x = 1; x < 56; x += 8) {
    B.box(x, 10, 1, x + 2, 16, 4, beam);
    B.box(x, 10, 20, x + 2, 16, 23, beam);
  }
  B.box(0, 12, 1, 56, 14, 3, beam);
  B.box(0, 12, 21, 56, 14, 23, beam);
  B.box(0, 15, 1, 56, 17, 3, dark);
  B.box(0, 15, 21, 56, 17, 23, dark);
  return bundle([[B, 0.375, 28, 0, 12]]);
}

/** A fallen trunk: ridged bark with a patch weathered bare, rings at both cut ends, a snapped bough, and a back of moss, ferns and bracket fungus. */
export function buildLog(seed) {
  const s = 0.0625;
  const N = 48;
  const M = new VoxelModel(N, 20, 18);
  const cz = 9;
  const bare = 14 + Math.floor(hash3(seed, 1, 2, 3) * 18);
  const at = (x) => 7.3 + Math.sin(x * 0.13 + seed) * 0.35 + (x < 5 ? (5 - x) * 0.12 : 0);
  const cy = 7.6;
  for (let x = 0; x < N; x++) {
    const r = at(x);
    for (let y = 0; y < 17; y++)
      for (let z = 0; z < 18; z++) {
        const dy = y + 0.5 - cy;
        const dz = z + 0.5 - cz;
        const ang = Math.atan2(dz, dy);
        const w = Math.cos(ang * 11 + seed + Math.sin(x * 0.09 + seed) * 0.5);
        const d = Math.hypot(dy, dz);
        if (d > r + w * 0.32) continue;
        const rough = w + (hash3(x >> 3, y >> 1, z >> 1, seed) - 0.5) * 0.9;
        let col = rough > 0.45 ? LOG_BARK.light : rough > -0.35 ? LOG_BARK.base : LOG_BARK.dark;
        if (y < 3) col = shade(col, 0.82);
        // Bark gone: pale, weathered sapwood, with a dark lip of bark round it.
        const off = Math.hypot((x - bare) / 5.5, (ang - 1.05) / 0.62) + (hash3(x >> 1, y >> 1, z >> 1, seed + 6) - 0.5) * 0.35;
        if (off < 0.82) {
          if (d > r - 0.75) continue;
          col = hash3(x >> 3, y, z, seed + 7) > 0.6 ? 0xc4a878 : 0xb0946a;
        } else if (off < 1) col = LOG_BARK.dark;
        else if (dy > r * 0.42 && hash3(x >> 2, 1, z >> 2, seed + 2) > 0.34) col = hash3(x >> 1, 2, z >> 1, seed + 9) > 0.5 ? 0x4f8a3c : 0x68a44c;
        if (x < 1 || x === N - 1) {
          if (d < r - 1.1) col = d < 0.9 ? 0x9a6c3c : LOG_CUT[Math.floor(d / 1.15) % 2];
        }
        M.set(x, y, z, col);
      }
  }
  const S = new Sprout();
  const X = (x) => (x - N / 2) * s;
  const top = (cy + 7) * s;
  // A bough snapped short, with its torn end, and two twigs that held on.
  const bx = 33 - Math.floor(hash3(seed, 2, 2, 3) * 16);
  S.prism([X(bx), top - 0.12, 0.02], [0.35, 1, 0.25], 0.42, 0.105, LOG_BARK.base, { sides: 6, shoulder: 0.94, neck: 0.8, tip: LOG_CUT[0] });
  S.prism([X(bx) + 0.07, top + 0.06, 0.06], [0.8, 0.75, 0.5], 0.3, 0.03, LOG_BARK.dark, { sides: 4, tip: LOG_BARK.light });
  // Moss along the back, with ferns and seedlings rooted in it.
  for (let i = 0; i < 7; i++) {
    const x = 4 + ((i * 6.3 + seed * 5) % 40);
    if (Math.abs(x - bx) < 3) continue;
    sprigs(S, X(x), top - 0.05, (hash3(i, seed, 3, 4) - 0.5) * 0.4, i % 3 ? 0.13 : 0.24, i % 3 ? 5 : 8, i, i % 3 ? 0x66a24a : 0x3f8f52);
  }
  shelves(S, X(bare > 24 ? 9 : 39), cy * s - 0.1, 0.44, Math.PI / 2, 3);
  shelves(S, X(bare > 24 ? 13 : 35), cy * s + 0.06, 0.43, Math.PI / 2, 2, 0xc98a4c);
  // Leaf litter banked against its foot.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    S.leaf({ at: [X(3 + i * 5.6), 0.02, side * (0.44 + hash3(i, seed, 5, 1) * 0.14)], yaw: i * 1.9, up: 0.2, down: -0.05, len: 0.16, w: [0.08, 0.1, 0.04], color: [0xb8763a, 0x9a8a3c, 0xc89a4a][i % 3] });
  }
  return join([...smooth([[M, s, N / 2, 0, cz]], 8), S.part()]);
}

/** Reeds: a handful of jointed canes standing out of the water, strap leaves breaking away from them, and soft brown plumes that hang to one side. */
export function buildReed(seed) {
  const rng = new RNG(seed + 4);
  const S = new Sprout();
  const wind = rng.range(0, Math.PI * 2);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.399 + seed;
    const r = 0.05 + (i % 3) * 0.07;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = rng.range(1.0, 1.6) * (i < 3 ? 1 : 0.72);
    const lx = Math.cos(a) * 0.08 + Math.cos(wind) * 0.07;
    const lz = Math.sin(a) * 0.08 + Math.sin(wind) * 0.07;
    const c = [0x5a9a3c, 0x6aa646, 0x4f8c38][i % 3];
    S.stem([[x, -0.05, z], [x + lx * 0.3, h * 0.5, z + lz * 0.3], [x + lx, h, z + lz]], PX * 0.62, fade(shade(c, 0.86), mix(c, 0xb8c070, 0.35)), { w1: PX * 0.42 });
    for (let k = 0; k < 2; k++) {
      const q = 0.35 + k * 0.28;
      S.leaf({ at: [x + lx * q * 0.6, h * q, z + lz * q * 0.6], yaw: a + 1.3 + k * 2.6, up: 1.15, down: -0.25, curve: 1.5, len: rng.range(0.36, 0.52), w: [PX * 0.7, PX * 0.85, PX * 0.42], color: fade(shade(c, 0.92), 0xa2cc68), roll: 0.25 });
    }
    if (i < 3) {
      // The plume: three soft tufts, drooping downwind.
      const at = [x + lx, h - 0.02, z + lz];
      S.add(at[0], at[2], h - 0.03, h + 0.13, PX * 1.1, PX * 1.1, 0x8a6238, { yaw: a, lx: Math.cos(wind) * 0.05, lz: Math.sin(wind) * 0.05, foot: 0.78 });
      for (let k = 0; k < 3; k++) S.leaf({ at: [at[0], h + 0.08 - k * 0.05, at[2]], yaw: wind + (k - 1) * 0.7, up: 0.7, down: -0.9, len: 0.2, w: [PX * 1.0, PX * 0.8, PX * 0.4], color: fade(0x8f6a40, 0xc9a874), dark: 0.8 });
    }
  }
  return [S.part()];
}

/** Lily pads: a broad leaf, notched, veined from its middle and turned up at the rim, a smaller one overlapping it, and on one shape a water lily open above them. */
export function buildLilyPad(seed, flower = false) {
  const size = 0.0625;
  const M = new VoxelModel(22, 4, 22);
  const pads = [[9.5, 9.5, 7.4, 0], [17, 15.4, 3.9, 1.9 + seed]];
  pads.forEach(([cx, cz, r, turn], i) => {
    const deep = i ? 0x4aa552 : 0x3c9446;
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const d = Math.hypot(dx, dz);
        let a = Math.atan2(dz, dx) - turn - seed;
        a -= Math.floor(a / (Math.PI * 2)) * Math.PI * 2;
        if (d > r + (hash3(Math.floor(a * 3), i, 1, seed) - 0.5) * 0.7) continue;
        if (a < 0.42 && d > 1.2) continue;
        const rim = d > r - 1.2;
        const vein = d > 1 && Math.abs(((a / (Math.PI * 2)) * 9) % 1 - 0.5) < 0.6 / Math.max(1.2, d);
        const c = rim ? mix(deep, 0xa8743c, hash3(x >> 1, 1, z >> 1, seed) > 0.7 ? 0.4 : 0.05) : vein ? shade(deep, 1.22) : d < 1.3 ? shade(deep, 1.3) : deep;
        M.set(x, i, z, c);
        if (rim && d > r - 0.7 && hash3(Math.floor(a * 4), 2, i, seed) > 0.35) M.set(x, i + 1, z, shade(deep, 1.18));
      }
  });
  const parts = smooth([[M, size, 11, 0, 11]], 6);
  if (flower) {
    const S = new Sprout();
    const [x, z] = [(9.5 - 11) * size, (9.5 - 11) * size];
    S.bloom(x, 0.08, z, { petals: 9, len: 0.24, w: [PX * 1.1, PX * 1.5, PX * 0.7], color: fade(0xffd9e6, 0xff8fbc), heart: null, up: 0.35, down: 0.75 });
    S.bloom(x, 0.1, z, { petals: 7, len: 0.18, w: [PX * 1.0, PX * 1.2, PX * 0.6], color: fade(0xffeef4, 0xffaccd), heart: 0xffd84a, up: 0.85, down: 1.2, yaw: 0.35, hw: PX * 1.3, hh: PX * 1.4 });
    parts.push(S.part());
  } else {
    // A bud on a stalk.
    const S = new Sprout();
    S.add(0.32, -0.3, 0, 0.14, PX * 0.5, PX * 0.5, 0x5a8f3c);
    S.add(0.32, -0.3, 0.13, 0.25, PX * 1.2, PX * 1.2, 0xf4a6c4, { foot: 0.66 });
    parts.push(S.part());
  }
  return parts;
}

/**
 * A stand of cattails: tall round stems carrying a velvet-brown seed head under a pale spike, and long strap leaves that
 * rise with them and fold over near the tip. `seed` picks the stand; the three stands differ in width and height.
 */
export function buildCattail(seed) {
  const rng = new RNG(seed * 13 + 5);
  const S = new Sprout();
  const stems = 4 + (seed % 3);
  for (let i = 0; i < stems; i++) {
    const a = i * 2.399 + seed;
    const r = 0.06 + Math.sqrt(i / stems) * 0.3;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = rng.range(1.25, 1.85);
    const lx = Math.cos(a) * rng.range(0.03, 0.12);
    const lz = Math.sin(a) * rng.range(0.03, 0.12);
    S.stem([[x, -0.05, z], [x + lx * 0.4, h * 0.5, z + lz * 0.4], [x + lx, h - 0.3, z + lz]], PX * 0.75, fade(0x3d6b2c, 0x86b04e), { w1: PX * 0.55 });
    const hx = x + lx;
    const hz = z + lz;
    // The head is an eight-sided roll: two boxes turned across each other.
    for (const t of [0, 0.785]) S.add(hx, hz, h - 0.32, h, PX * 1.55, PX * 1.55, t ? 0x6b4425 : 0x5c3a1f, { yaw: t + a, foot: 0.82, lx: lx * 0.12, lz: lz * 0.12 });
    S.add(hx + lx * 0.12, hz + lz * 0.12, h - 0.02, h + 0.2, PX * 0.5, PX * 0.5, 0xdcd29c, { yaw: a, foot: 0.8 });
    if (hash3(i, seed, 1, 9) > 0.6) S.leaf({ at: [hx, h - 0.1, hz], yaw: a + 2, up: 0.4, down: -0.8, len: 0.16, w: [PX * 1.2, PX * 0.8], color: 0xe4d8b8 });
  }
  const leaves = 8 + (seed % 3) * 2;
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.399 + seed * 2.1;
    const r = rng.range(0.08, 0.34);
    const w = PX * 1.0;
    S.leaf({ at: [Math.cos(a) * r, -0.05, Math.sin(a) * r], yaw: a + rng.range(-0.4, 0.4), up: 1.45, down: rng.range(-0.2, 0.8), curve: 3.2, len: rng.range(0.95, 1.55), w: [w, w, w * 0.95, w * 0.75, w * 0.4], color: fade(0x3f7430, 0xa0cc62, 1.05), roll: rng.range(-0.6, 0.6) });
  }
  return [S.part()];
}

/** Stones at a waterline: three to six rounded cobbles of different sizes, the low ones dark and wet, one or two mossed. */
export function buildShorePebbles(seed, tone = 'grey') {
  const rng = new RNG(seed * 29 + 3);
  const M = new VoxelModel(22, 7, 22);
  const n = 3 + (seed % 4);
  const base = tone === 'sand' ? [0xb9a27c, 0xa48a62, 0xcbb894] : tone === 'dark' ? [0x4a4a52, 0x5c5b63, 0x3a3940] : [0x8a8d92, 0x73777c, 0xa3a5a6];
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const r = i === 0 ? 0 : rng.range(3.5, 8);
    const cx = 11 + Math.cos(a) * r;
    const cz = 11 + Math.sin(a) * r;
    const rx = i === 0 ? rng.range(2.6, 3.6) : rng.range(1.3, 2.6);
    const rz = rx * rng.range(0.7, 1.25);
    const ry = Math.min(3.4, rx * rng.range(0.55, 0.8));
    const col = base[i % 3];
    const moss = tone === 'grey' && rng.next() < 0.3;
    blob(M, cx, ry * 0.35, cz, rx, ry, rz, (x, y, z) => {
      if (y < 0) return null;
      let c = shade(col, 0.9 + hash3(x >> 1, y, z >> 1, seed + i) * 0.2);
      if (y === 0) c = shade(c, 0.72);
      if (moss && y >= ry * 0.9 && hash3(x, y, z, seed + 40) > 0.35) c = mix(0x4f8a3c, 0x6aa24a, hash3(x, y, z, seed + 41));
      return c;
    }, seed + i * 7, 0.22);
  }
  return bundle([[M, 0.085, 11, 0, 11]]);
}

/**
 * Driftwood thrown up by the sea: a bare, salt-bleached limb, crooked, with a fork and the stubs of old branches,
 * silver-grey along the top and darker where it lies in the sand.
 */
export function buildDriftwood(seed) {
  const rng = new RNG(seed * 31 + 7);
  const M = new VoxelModel(34, 12, 16);
  const pale = (x, y, z, t) => {
    const grain = hash3(x >> 2, y, z, seed + 2);
    let c = grain < 0.25 ? 0x8f8676 : grain > 0.8 ? 0xd9d2c0 : 0xb9b09c;
    c = shade(c, 0.88 + t * 0.2);
    return J(c, x, y, z, seed, 0.04);
  };
  // The limb: a slow bend along its length, tapering to one end.
  const bend = rng.range(-0.012, 0.012);
  const rise = rng.range(0.02, 0.08);
  let fork = 10 + Math.floor(rng.next() * 8);
  for (let x = 1; x < 33; x++) {
    const r = 2.5 - (x / 33) * 1.4;
    const cz = 8 + bend * (x - 16) ** 2 - 2;
    const cy = 2.2 + rise * x * 0.5;
    for (let y = 0; y < 10; y++)
      for (let z = 0; z < 16; z++) {
        const d = Math.hypot(y + 0.5 - cy, z + 0.5 - cz);
        if (d <= r) M.set(x, y, z, pale(x, y, z, (y - cy + r) / (2 * r)));
      }
    if (x === 1 || x === 32) continue;
  }
  // The fork: a thinner arm leaving the limb at an angle and lifting off the sand.
  for (let k = 0; k < 13; k++) {
    const x = fork + k;
    const z = Math.round(8 + bend * (fork - 16) ** 2 - 2 + 1 + k * 0.62);
    const y = Math.round(2.6 + k * 0.42);
    if (x > 32 || z > 14 || y > 10) break;
    M.set(x, y, z, pale(x, y, z, 0.8));
    M.set(x, y - 1, z, pale(x, y - 1, z, 0.4));
    if (k < 7) M.set(x, y, z + 1, pale(x, y, z + 1, 0.6));
  }
  // Stubs.
  for (let k = 0; k < 3; k++) {
    const x = 5 + Math.floor(rng.next() * 22);
    const z = Math.round(8 + bend * (x - 16) ** 2 - 2);
    const top = Math.round(2.2 + rise * x * 0.5 + 2.2);
    M.set(x, top, z, 0x8f8676);
    M.set(x, top + 1, z, 0xd9d2c0);
  }
  return bundle([[M, 0.1, 17, 0, 8]]);
}

/**
 * What the tide leaves on a beach, by seed: 0 a fan shell, ribbed, cream to rose; 1 a starfish, five arms, orange
 * with a paler middle; 2 a whelk, a spiral cone banded brown and cream; 3 a scatter of small shells.
 */
export function buildBeachFind(seed) {
  const M = new VoxelModel(13, 5, 13);
  const kind = seed % 4;
  if (kind === 0) {
    for (let z = 2; z < 11; z++)
      for (let x = 1; x < 12; x++) {
        const dx = x + 0.5 - 6.5;
        const dz = z + 0.5 - 2;
        const r = Math.hypot(dx, dz);
        const a = Math.atan2(dz, dx);
        if (r > 8.2 || a < 0.5 || a > Math.PI - 0.5) continue;
        const rib = Math.floor((a / Math.PI) * 11) % 2 === 0;
        const c = mix(rib ? 0xf6e7d2 : 0xe9b9a6, 0xd98f8a, Math.min(1, r / 9) * (rib ? 0.2 : 0.6));
        M.set(x, 0, z, c);
        if (r > 2.5 && r < 6.5 && rib) M.set(x, 1, z, shade(c, 1.06));
      }
    M.set(6, 0, 2, 0xc98a72);
    M.set(6, 1, 2, 0xc98a72);
  } else if (kind === 1) {
    for (let arm = 0; arm < 5; arm++) {
      const a = (arm / 5) * Math.PI * 2 + 0.3;
      for (let k = 0; k < 6; k++) {
        const x = Math.round(6 + Math.cos(a) * k);
        const z = Math.round(6 + Math.sin(a) * k);
        const c = mix(0xf0a03c, 0xd9662a, k / 6);
        M.set(x, 0, z, c);
        if (k < 3) {
          M.set(Math.round(6 + Math.cos(a + 0.5) * k), 0, Math.round(6 + Math.sin(a + 0.5) * k), c);
          M.set(x, 1, z, mix(0xf7c46a, 0xf0a03c, k / 3));
        }
      }
    }
    M.set(6, 1, 6, 0xf7d58a);
  } else if (kind === 2) {
    for (let x = 2; x < 11; x++) {
      const r = 0.6 + (x - 2) * 0.3;
      for (let y = 0; y < 5; y++)
        for (let z = 3; z < 10; z++) {
          const d = Math.hypot(y + 0.5 - 1.6, z + 0.5 - 6.5);
          if (d > r) continue;
          M.set(x, y, z, J(x % 3 === 0 ? 0x8a5a3a : y > 1 ? 0xf2e2c6 : 0xd9c3a0, x, y, z, seed, 0.05));
        }
    }
    M.set(11, 1, 6, 0x5a3a2a);
  } else {
    const rng = new RNG(seed * 7 + 1);
    for (let i = 0; i < 6; i++) {
      const x = rng.int(1, 11);
      const z = rng.int(1, 11);
      const c = [0xf6e7d2, 0xe9b9a6, 0xcfd6dc, 0xf2d9a0][i % 4];
      M.set(x, 0, z, c);
      if (i % 2) M.set(x + 1, 0, z, shade(c, 0.9));
    }
  }
  return bundle([[M, 0.07, 6.5, 0, 6.5]]);
}

/** Wrack on the tide line: ribbons of kelp heaped over one another with crimped edges, olive, brown and wine red, strung with pale floats, and a holdfast still gripping its stone. */
export function buildSeaweed(seed) {
  const rng = new RNG(seed * 37 + 9);
  const S = new Sprout();
  const tones = [[0x3f4a1e, 0x7a7a34], [0x5a4420, 0x94733a], [0x2f3a1c, 0x5e6a2c], [0x5c2a26, 0x8e4638]];
  for (let i = 0; i < 15; i++) {
    const a = rng.range(-0.55, 0.55) + (i % 2 ? Math.PI : 0) + seed * 0.4;
    const x = (rng.next() + rng.next() - 1) * 0.7;
    const z = (rng.next() + rng.next() - 1) * 0.3;
    const w = PX * rng.range(1.2, 2.2);
    const [lo, hi] = tones[i % 4];
    const y = 0.02 + (i % 4) * 0.02;
    const tip = S.leaf({ at: [x, y, z], yaw: a, up: rng.range(0.15, 0.4), down: -0.35, turn: rng.range(-1.1, 1.1), len: rng.range(0.4, 0.78), w: [w * 0.5, w, w * 0.8, w * 1.05, w * 0.7, w * 0.4], roll: rng.range(-0.25, 0.25), color: (t) => shade(mix(lo, hi, t), hash3(i, Math.floor(t * 6), 0, seed) > 0.5 ? 1.12 : 0.92), dark: 0.8 });
    if (i % 3 === 0) S.add(tip[0], tip[2], 0.01, 0.01 + PX * 0.9, PX, PX, 0xc9c07a, { yaw: a, foot: 0.75 });
    if (i % 4 === 1) S.add(x + Math.cos(a) * 0.14, z + Math.sin(a) * 0.14, y + 0.03, y + 0.03 + PX, PX * 0.9, PX * 0.9, 0xb0a860, { yaw: a + 0.5, foot: 0.75 });
  }
  S.add(0.35, 0.14, 0, 0.11, 0.17, 0.14, 0x7c7f84, { yaw: 0.6, foot: 0.7 });
  S.add(0.35, 0.14, 0.09, 0.15, 0.08, 0.08, 0x5a4420, { yaw: 0.1, foot: 0.7 });
  return [S.part()];
}

/* ------------------------------------------------------------------ */
/* Village props                                                       */
/* ------------------------------------------------------------------ */

export function buildTorch(seed = 0, flameColors = [0xff7a1a, 0xffcf4a]) {
  const M = new VoxelModel(6, 34, 6);
  M.box(2, 0, 2, 4, 24, 4, (x, y, z) => J(0x6b4a2b, x, y, z, seed, 0.1));
  M.box(1, 22, 1, 5, 25, 5, (x, y, z) => J(0x3e4046, x, y, z, seed, 0.08));
  M.box(2, 25, 2, 4, 28, 4, flameColors[0], true);
  M.box(2, 28, 2, 4, 30, 4, flameColors[1], true);
  M.set(2, 30, 2, 0xfff1b0, true);
  return bundle([[M, 0.0625, 3, 0, 3]]);
}

export function buildPot(seed, kind = 0) {
  const M = new VoxelModel(16, 26, 16);
  const clay = [0xa5623a, 0xb4713f, 0x8f5230, 0x6e7c8a][kind % 4];
  const profile = [
    [3, 4, 5, 5.5, 6, 6, 6, 5.5, 5, 4, 3, 3, 4, 4],
    [4, 5, 6, 6, 5, 4, 3, 3, 3, 4, 5, 5],
    [3, 4, 4.5, 5, 5, 4.5, 4, 3, 2.4, 2.4, 3, 3.6, 3.6],
  ][kind % 3];
  lathe(M, 8, 8, 0, profile, (x, y, z) => {
    let c = J(clay, x, y, z, seed, 0.08);
    if (y === 4 || y === 5) c = shade(c, 0.75);
    if (y === profile.length - 1) c = shade(c, 1.2);
    return c;
  });
  return bundle([[M, 0.0625, 8, 0, 8]]);
}

export function buildCrate(seed) {
  const M = new VoxelModel(14, 14, 14);
  const wood = 0x9a6b3d;
  M.box(1, 0, 1, 13, 12, 13, (x, y, z) => {
    const edge = (x < 3 || x > 10 ? 1 : 0) + (y < 2 || y > 9 ? 1 : 0) + (z < 3 || z > 10 ? 1 : 0);
    if (edge >= 2) return J(0x6a4527, x, y, z, seed, 0.08);
    return J(y % 4 === 0 ? shade(wood, 0.82) : wood, x, y, z, seed, 0.07);
  });
  return bundle([[M, 0.0625, 7, 0, 7]]);
}

/** Timber market wagon. Long axis on x, wheels on z. */
export function buildWagon(seed = 1) {
  const M = new VoxelModel(30, 18, 16);
  const wood = (x, y, z) => J(y % 3 === 0 ? 0x7a4e2c : 0x8c5c34, x, y, z, seed, 0.08);
  const iron = (x, y, z) => J(0x3b3e46, x, y, z, seed + 1, 0.06);
  M.box(3, 6, 3, 27, 8, 13, wood);
  M.box(3, 8, 3, 27, 13, 5, wood);
  M.box(3, 8, 11, 27, 13, 13, wood);
  M.box(3, 8, 3, 5, 13, 13, wood);
  M.box(25, 8, 5, 27, 12, 11, wood);
  M.box(1, 8, 6, 3, 10, 10, iron);
  for (const [cx, cz] of [[8, 2], [22, 2], [8, 13], [22, 13]]) {
    for (let y = 1; y < 8; y++)
      for (let x = cx - 3; x <= cx + 3; x++) {
        const dx = x - cx;
        const dy = y - 4;
        if (dx * dx + dy * dy > 10) continue;
        M.set(x, y, cz, dx === 0 && dy === 0 ? 0xb8bcc6 : iron(x, y, cz));
      }
  }
  M.box(8, 8, 5, 16, 11, 11, (x, y, z) => J(0x6a4527, x, y, z, seed, 0.07));
  return bundle([[M, 0.0625, 15, 0, 8]]);
}

export function buildBarrel(seed) {
  const M = new VoxelModel(16, 20, 16);
  const rad = [4.4, 5.2, 5.8, 6.1, 6.2, 6.2, 6.2, 6.2, 6.1, 5.8, 5.2, 4.4];
  lathe(M, 8, 8, 0, rad, (x, y, z) => {
    if (y === 2 || y === 3 || y === 8 || y === 9) return J(0x3a3d44, x, y, z, seed, 0.08);
    const staves = Math.floor((Math.atan2(z + 0.5 - 8, x + 0.5 - 8) + Math.PI) * 4) % 2 === 0;
    return J(staves ? 0x8a5a30 : 0x764a28, x, y, z, seed, 0.07);
  });
  cyl(M, 8, 8, 11, 12, 4.2, (x, y, z) => J(0x9a6b3d, x, y, z, seed, 0.06));
  return bundle([[M, 0.0625, 8, 0, 8]]);
}

export function buildChest(seed) {
  const M = new VoxelModel(18, 14, 14);
  M.box(2, 0, 2, 16, 7, 12, (x, y, z) => {
    if (x < 4 || x > 13 || y < 1 || (y === 3 && false)) return J(0x3a3d44, x, y, z, seed, 0.06);
    return J(y % 3 === 0 ? 0x7d4c28 : 0x8f5b30, x, y, z, seed, 0.07);
  });
  for (let z = 2; z < 12; z++) {
    const h = Math.round(Math.sqrt(Math.max(0, 25 - (z - 7) * (z - 7))) * 0.62);
    for (let y = 7; y < 7 + h; y++)
      for (let x = 2; x < 16; x++) {
        const band = x < 4 || x > 13;
        M.set(x, y, z, band ? J(0x3a3d44, x, y, z, seed, 0.06) : J(0x8f5b30, x, y, z, seed, 0.07));
      }
  }
  M.box(8, 5, 12, 10, 8, 13, 0xe6b73c);
  return bundle([[M, 0.0625, 9, 0, 7]]);
}

export function buildHay(seed) {
  const M = new VoxelModel(20, 14, 14);
  M.box(1, 0, 1, 19, 11, 13, (x, y, z) => {
    if (x === 6 || x === 13) return J(0x7b5430, x, y, z, seed, 0.06);
    const stripe = (x * 3 + y * 5 + z) % 4 === 0 ? 0.88 : 1;
    return shade(J(0xe0bf55, x, y, z, seed, 0.1), stripe);
  });
  return bundle([[M, 0.0625, 10, 0, 7]]);
}

export function buildFencePiece(seed, withPost = true) {
  const M = new VoxelModel(18, 16, 4);
  const wood = (x, y, z) => J(0x7a4e2c, x, y, z, seed, 0.1);
  if (withPost) {
    M.box(0, 0, 0, 3, 14, 3, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.1));
    M.box(0, 14, 0, 3, 15, 3, (x, y, z) => J(0x8a5a33, x, y, z, seed, 0.08));
  }
  M.box(3, 3, 0, 18, 6, 2, wood);
  M.box(3, 8, 0, 18, 11, 2, wood);
  return bundle([[M, 0.0625, 0, 0, 0]]);
}

export function buildSignpost(seed) {
  const M = new VoxelModel(20, 30, 6);
  M.box(8, 0, 1, 11, 26, 4, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.08));
  M.box(2, 18, 2, 17, 24, 4, (x, y, z) => J(0x9a6b3d, x, y, z, seed, 0.06));
  M.box(3, 19, 4, 16, 20, 5, 0x3a2414);
  M.box(3, 21, 4, 12, 22, 5, 0x3a2414);
  M.box(1, 19, 2, 2, 23, 4, 0x9a6b3d);
  return bundle([[M, 0.0625, 10, 0, 3]]);
}

export function buildStreetLamp(seed) {
  const M = new VoxelModel(10, 46, 10);
  M.box(4, 0, 4, 6, 34, 6, (x, y, z) => J(0x2f3036, x, y, z, seed, 0.05));
  M.box(3, 0, 3, 7, 3, 7, 0x3c3d44);
  M.box(2, 34, 2, 8, 36, 8, 0x3c3d44);
  M.box(3, 36, 3, 7, 42, 7, 0xffd27a, true);
  M.box(2, 42, 2, 8, 44, 8, 0x2f3036);
  M.box(4, 44, 4, 6, 46, 6, 0x2f3036);
  return bundle([[M, 0.0625, 5, 0, 5]]);
}

export function buildWell(seed) {
  const M = new VoxelModel(28, 48, 28);
  const stone = (x, y, z) => {
    const row = Math.floor(y / 2);
    const a = Math.atan2(z + 0.5 - 14, x + 0.5 - 14);
    const col = Math.floor((a + Math.PI) * 5 + (row % 2) * 0.5);
    if (y % 2 === 0 && false) return 0x4d4d52;
    const c = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a][Math.abs(col + row * 3) % 4];
    return J(c, x, y, z, seed, 0.06);
  };
  for (let y = 0; y < 8; y++) {
    cyl(M, 14, 14, y, y + 1, 8.2, (x, yy, z) => {
      const d = Math.hypot(x + 0.5 - 14, z + 0.5 - 14);
      if (d < 5.6) return y < 5 ? (y === 4 ? 0x2b78b0 : null) : null;
      return stone(x, yy, z);
    });
  }
  cyl(M, 14, 14, 4, 5, 5.6, 0x3a8ac0);
  M.box(5, 8, 12, 8, 30, 15, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.08));
  M.box(20, 8, 12, 23, 30, 15, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.08));
  M.box(5, 28, 12, 23, 31, 15, (x, y, z) => J(0x7a4e2c, x, y, z, seed, 0.08));
  for (let i = 0; i < 9; i++) {
    const w = 11 - i;
    const roof = [0x3f7d79, 0x4a8c86, 0x356b68][i % 3];
    M.box(14 - w, 31 + i, 9, 14 + w, 32 + i, 19, (x, y, z) => J(roof, x, y, z, seed, 0.08));
    if (w <= 1) break;
  }
  M.box(13, 14, 13, 15, 28, 14, 0xb59a6a);
  M.box(11, 11, 12, 17, 15, 16, (x, y, z) => J(0x8a5a30, x, y, z, seed, 0.06));
  return bundle([[M, 0.0625, 14, 0, 14]]);
}

export function buildScarecrow(seed) {
  const M = new VoxelModel(24, 40, 8);
  M.box(11, 0, 3, 13, 28, 5, (x, y, z) => J(0x6b4325, x, y, z, seed));
  M.box(2, 22, 3, 22, 24, 5, (x, y, z) => J(0x6b4325, x, y, z, seed));
  M.box(8, 12, 2, 16, 24, 6, (x, y, z) => J(0x4f78b0, x, y, z, seed, 0.1));
  M.box(8, 17, 2, 16, 19, 6, (x, y, z) => J(0xc7503a, x, y, z, seed));
  M.box(8, 26, 1, 16, 34, 7, (x, y, z) => J(0xd9b87a, x, y, z, seed, 0.08));
  M.box(9, 29, 7, 11, 31, 8, 0x1a1410);
  M.box(13, 29, 7, 15, 31, 8, 0x1a1410);
  M.box(10, 27, 7, 14, 28, 8, 0x1a1410);
  M.box(6, 34, 0, 18, 36, 8, (x, y, z) => J(0x5a3a24, x, y, z, seed));
  M.box(9, 36, 2, 15, 40, 6, (x, y, z) => J(0x5a3a24, x, y, z, seed));
  for (let i = 0; i < 6; i++) {
    M.box(1 - (i % 2), 20 - i, 3, 2, 21 - i, 5, 0xe6cf55);
    M.box(22, 20 - i, 3, 23 + (i % 2), 21 - i, 5, 0xe6cf55);
  }
  return bundle([[M, 0.0625, 12, 0, 4]]);
}

export function buildWheat(seed, ripe = true) {
  const rng = new RNG(seed * 5 + 3);
  const M = new VoxelModel(10, 14, 10);
  for (let i = 0; i < 4; i++) {
    const bx = 1 + (i % 2) * 5 + rng.int(0, 2);
    const bz = 1 + Math.floor(i / 2) * 5 + rng.int(0, 2);
    const h = rng.int(8, 11);
    for (let y = 0; y < h; y++) M.set(bx, y, bz, J(ripe ? 0xb9b24a : 0x7ab04a, bx, y, bz, seed, 0.07));
    for (let y = h - 3; y < h + 1; y++) M.set(bx, y, bz, J(ripe ? 0xe8c64e : 0x9acb55, bx, y, bz, seed, 0.07));
    M.set(bx + 1, h - 2, bz, ripe ? 0xe8c64e : 0x9acb55);
    M.set(bx, h - 1, bz + 1, ripe ? 0xd9b440 : 0x8abb48);
  }
  return bundle([[M, 0.09, 5, 0, 5]]);
}

export function buildCrystal(seed, color = 0xb86bff) {
  const rng = new RNG(seed + 1);
  const M = new VoxelModel(12, 16, 12);
  for (let i = 0; i < 4; i++) {
    const bx = rng.int(2, 9);
    const bz = rng.int(2, 9);
    const h = rng.int(6, 14);
    for (let y = 0; y < h; y++) {
      const w = y > h - 3 ? 0 : y < h * 0.45 ? 1 : 0;
      for (let dx = 0; dx <= w; dx++)
        for (let dz = 0; dz <= w; dz++) M.set(bx + dx, y, bz + dz, mix(shade(color, 0.7), color, y / h), true);
    }
    M.set(bx, h, bz, 0xffffff, true);
  }
  return bundle([[M, 0.0625, 6, 0, 6]]);
}

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

const FONT = {
  G: ['.XXX.', 'X...X', 'X....', 'X.XXX', 'X...X', 'X...X', '.XXX.'],
  U: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  I: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
  L: ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
  D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  N: ['X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X', 'X...X', 'X...X'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
};

export function buildHouse(opts) {
  const {
    w = 5, d = 4, wh = 24, seed = 1,
    wall = 0x8a5a34, roof = [0x3f7d79, 0x4a8c86, 0x356b68, 0x59a19a, 0x8a4b38],
    sign = null, signOut = 0, bigDoor = false, chimney = true, pitch = 1.1, shutters = 0x3f7d79, flowers = true, stone = 0x8a8f96,
  } = opts;
  const W = w * 8;
  const D = d * 8;
  const rise = Math.round((W / 2 + 3) * pitch);
  const ox = 5;
  const oz = 5;
  const sx = W + 10;
  const sy = wh + rise + 8;
  const sz = D + 14;
  const M = new VoxelModel(sx, sy, sz);
  const xc = ox + W / 2;
  const front = oz + D - 1;
  const rng = new RNG(seed * 41 + 3);

  const beam = (x, y, z) => J(0x3a2415, x, y, z, seed, 0.08);
  const plank = (x, y, z) => {
    let c = wall;
    c = y % 4 === 0 ? shade(c, 0.8) : c;
    const off = Math.floor(y / 4) % 2 ? 7 : 0;
    if ((x + z + off) % 14 === 0) c = shade(c, 0.78);
    return J(c, x, y, z, seed, 0.07);
  };

  M.box(ox - 1, 0, oz - 1, ox + W + 1, 5, oz + D + 1, (x, y, z) => {
    const row = Math.floor(y / 2);
    const col = Math.floor((x + z + (row % 2) * 2) / 4);
    const c = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a][Math.abs(col * 7 + row) % 4];
    return J(y % 2 === 1 && false ? 0x4d4d52 : c, x, y, z, seed, 0.07);
  });
  M.box(ox, 5, oz, ox + W, wh, oz + D, (x, y, z) => {
    const lx = x - ox;
    const lz = z - oz;
    const edge = lx < 2 || lx >= W - 2 || lz < 2 || lz >= D - 2;
    if (edge && (lx < 2 || lx >= W - 2) && (lz < 2 || lz >= D - 2)) return beam(x, y, z);
    if (y >= wh - 3) return beam(x, y, z);
    if (y < 7) return beam(x, y, z);
    const onFront = z >= front - 1 || z <= oz;
    const onSide = x === ox || x === ox + W - 1;
    if (onFront && (lx % 16 === 0 || lx % 16 === 1)) return beam(x, y, z);
    if (onSide && (lz % 16 === 0 || lz % 16 === 1)) return beam(x, y, z);
    return plank(x, y, z);
  });

  const ry = (x) => wh + Math.round((W / 2 + 3 - Math.abs(x + 0.5 - xc)) * pitch);
  const shingle = (x, z, y) => {
    const s = Math.abs(x + 0.5 - xc);
    const row = Math.floor(s / 3);
    const col = Math.floor((z + (row % 2) * 2) / 4);
    let c = roof[Math.floor(hash3(col, row, 1, seed) * (roof.length - 0.001))];
    if (hash3(col, row, 2, seed) > 0.22) c = roof[Math.floor(hash3(col, row, 3, seed) * 4)];
    const rowPos = s - row * 3;
    if (rowPos < 1) c = shade(c, 0.72);
    else if (rowPos >= 2) c = shade(c, 1.12);
    if ((z + (row % 2) * 2) % 4 === 0) c = shade(c, 0.85);
    return J(c, x, y, z, seed, 0.05);
  };
  for (let x = ox - 3; x < ox + W + 3; x++) {
    const top = ry(x);
    for (let z = oz - 3; z < oz + D + 3; z++) {
      for (let y = Math.max(wh - 1, top - 3); y <= top; y++) M.set(x, y, z, y >= top - 1 ? shingle(x, z, y) : shade(0x4a3626, 0.9));
      if (z >= oz && z < oz + D && x >= ox && x < ox + W) {
        for (let y = wh; y < top - 3; y++) {
          const gx = z === oz || z === oz + D - 1;
          M.set(x, y, z, gx ? plank(x, y, z) : 0x3a2a20);
        }
      }
    }
  }
  const rt = ry(Math.floor(xc));
  for (let z = oz - 3; z < oz + D + 3; z++) {
    M.box(Math.floor(xc) - 1, rt + 1, z, Math.floor(xc) + 1, rt + 2, z + 1, (x, y, zz) => J(shade(roof[0], 0.8), x, y, zz, seed, 0.05));
  }
  for (const zEdge of [oz - 3, oz + D + 2]) {
    for (let x = ox - 3; x < ox + W + 3; x++) {
      const t = ry(x);
      M.set(x, t - 2, zEdge, beam(x, t - 2, zEdge));
      M.set(x, t - 3, zEdge, beam(x, t - 3, zEdge));
    }
  }

  const gableCy = wh + Math.floor(rise * 0.42);
  const diamond = (cx, cy, r, fz, glass) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= r) {
          const col = Math.abs(dx) + Math.abs(dy) === r ? 0x2d1c10 : 0x16100c;
          M.set(cx + dx, cy + dy, fz, col);
          if (glass && Math.abs(dx) + Math.abs(dy) < r) M.set(cx + dx, cy + dy, fz, 0xffc866, 2);
        }
      }
  };
  diamond(Math.floor(xc), gableCy + 2, 5, front, true);

  const doorW = bigDoor ? 16 : 12;
  const doorH = bigDoor ? 22 : 18;
  const dx0 = Math.floor(xc - doorW / 2);
  M.carve(dx0, 5, front - 1, dx0 + doorW, 5 + doorH, front + 1);
  M.box(dx0 - 2, 5, front, dx0, 5 + doorH + 2, front + 2, beam);
  M.box(dx0 + doorW, 5, front, dx0 + doorW + 2, 5 + doorH + 2, front + 2, beam);
  M.box(dx0 - 2, 5 + doorH, front, dx0 + doorW + 2, 5 + doorH + 2, front + 2, beam);
  M.box(dx0, 5, front - 1, dx0 + doorW, 5 + doorH, front, (x, y, z) => {
    const lx = x - dx0;
    if (bigDoor && (lx === doorW / 2 - 1 || lx === doorW / 2)) return 0x24160b;
    let c = lx % 4 === 0 ? 0x4a2c16 : 0x5f3a1e;
    if (y === 5 + 5 || y === 5 + doorH - 6) c = 0x3a3d44;
    return J(c, x, y, z, seed, 0.07);
  });
  M.box(dx0 + doorW - 3, 5 + 9, front, dx0 + doorW - 1, 5 + 11, front + 1, 0xe6b73c);
  if (bigDoor) M.box(dx0 + 2, 5 + 9, front, dx0 + 4, 5 + 11, front + 1, 0xe6b73c);
  M.box(dx0 - 3, 0, front + 1, dx0 + doorW + 3, 2, front + 4, (x, y, z) => J(0x8f949b, x, y, z, seed, 0.06));
  M.box(dx0 - 1, 2, front + 1, dx0 + doorW + 1, 4, front + 3, (x, y, z) => J(0x9aa0a6, x, y, z, seed, 0.06));

  const windowAt = (wx, wy, fz, axis = 'z', dir = 1, shutterColor = shutters) => {
    const ww = 8;
    const hh = 9;
    const P = (a, b, depth, col, glow = false) => {
      if (axis === 'z') M.set(wx + a, wy + b, fz + depth * dir, col, glow);
      else M.set(fz + depth * dir, wy + b, wx + a, col, glow);
    };
    const C = (a, b, depth) => {
      if (axis === 'z') M.clear(wx + a, wy + b, fz + depth * dir);
      else M.clear(fz + depth * dir, wy + b, wx + a);
    };
    for (let a = -1; a <= ww; a++)
      for (let b = -1; b <= hh; b++) {
        const edge = a < 0 || a >= ww || b < 0 || b >= hh;
        if (edge) {
          P(a, b, 0, 0x2d1c10);
          P(a, b, 1, 0x3a2415);
          continue;
        }
        const mullion = a === ww / 2 - 1 || a === ww / 2 || b === Math.floor(hh / 2);
        C(a, b, 0);
        if (mullion) P(a, b, -1, 0x2d1c10);
        else P(a, b, -1, J(0xffc866, a, b, wx, seed, 0.08), 2);
      }
    for (const lo of [-4, ww + 1]) {
      for (let a = 0; a < 3; a++)
        for (let b = -1; b <= hh; b++) {
          const col = J(b % 3 === 0 ? shade(shutterColor, 0.85) : shutterColor, a, b, wx, seed, 0.06);
          P(lo + a, b, 1, col);
        }
    }
    if (flowers) {
      for (let a = -1; a <= ww; a++) for (let b = -3; b <= -2; b++) for (let d2 = 1; d2 <= 2; d2++) P(a, b, d2, J(0x6b4325, a, b, d2, seed, 0.08));
      for (let a = -1; a <= ww; a++) {
        const fc = [0xff6f91, 0xffd23f, 0xffffff, 0xb678f0][Math.floor(hash3(a, wx, 1, seed) * 4)];
        P(a, -1, 1, hash3(a, wx, 2, seed) > 0.4 ? fc : 0x3f9a4a);
        P(a, -1, 2, hash3(a, wx, 3, seed) > 0.5 ? fc : 0x3f9a4a);
      }
    }
  };
  const sideGap = (W - doorW) / 2;
  if (sideGap >= 10) {
    windowAt(ox + Math.floor(sideGap / 2) - 3, 11, front, 'z', 1);
    windowAt(ox + W - Math.floor(sideGap / 2) - 5, 11, front, 'z', 1);
  }
  for (let k = 0; k < Math.max(1, Math.floor(D / 20)); k++) {
    const zz = oz + 6 + k * 18;
    if (zz + 8 < oz + D - 2) {
      windowAt(zz, 12, ox - 0, 'x', -1);
      windowAt(zz, 12, ox + W - 1, 'x', 1);
    }
  }

  if (sign) {
    const letters = sign.split('');
    const bw = letters.length * 6 + 5;
    const bx0 = Math.floor(xc - bw / 2);
    const by0 = 5 + doorH + 4;
    const at = front + signOut;
    M.box(bx0, by0, at + 1, bx0 + bw, by0 + 11, at + 3, (x, y, z) => J(y % 4 === 0 ? 0x4a2c16 : 0x5a3820, x, y, z, seed, 0.06));
    M.box(bx0 - 1, by0 - 1, at + 1, bx0 + bw + 1, by0, at + 4, 0x2d1c10);
    M.box(bx0 - 1, by0 + 11, at + 1, bx0 + bw + 1, by0 + 12, at + 4, 0x2d1c10);
    M.box(bx0 - 1, by0 - 1, at + 1, bx0, by0 + 12, at + 4, 0x2d1c10);
    M.box(bx0 + bw, by0 - 1, at + 1, bx0 + bw + 1, by0 + 12, at + 4, 0x2d1c10);
    letters.forEach((ch, i) => {
      const g = FONT[ch];
      if (!g) return;
      for (let r = 0; r < 7; r++)
        for (let cI = 0; cI < 5; cI++)
          if (g[r][cI] === 'X') {
            M.set(bx0 + 3 + i * 6 + cI, by0 + 9 - r, at + 3, J(0xe7d3a3, cI, r, i, seed, 0.06));
            M.set(bx0 + 3 + i * 6 + cI, by0 + 9 - r, at + 4, J(0xf0dfb2, cI, r, i, seed, 0.05));
          }
    });
  }

  if (chimney) {
    const cxh = Math.floor(xc) + Math.floor(W / 4);
    const czh = oz + 5;
    const top = ry(cxh) + 7;
    M.box(cxh, wh - 2, czh, cxh + 6, top, czh + 6, (x, y, z) => J([0x8a8f96, 0x777d84, 0x9aa0a6][Math.floor(hash3(x, y, z, 5) * 3)], x, y, z, seed, 0.06));
    M.box(cxh - 1, top, czh - 1, cxh + 7, top + 2, czh + 7, (x, y, z) => J(0x6d7178, x, y, z, seed, 0.06));
    M.box(cxh + 1, top, czh + 1, cxh + 5, top + 1, czh + 5, 0x1d1d20);
  }

  void rng;
  return bundle([[M, 0.125, ox + W / 2, 0, oz + D / 2]]);
}

export function buildTent(seed, main = 0x2f9a8e, accent = 0xf2ead3) {
  const L = 32;
  const Wd = 26;
  const H = 20;
  const M = new VoxelModel(Wd + 6, H + 8, L + 8);
  const xc = (Wd + 6) / 2;
  const z0 = 4;
  for (let z = z0; z < z0 + L; z++) {
    for (let y = 0; y < H; y++) {
      const half = ((H - y) / H) * (Wd / 2);
      for (let x = Math.floor(xc - half - 1); x <= Math.ceil(xc + half + 1); x++) {
        const dx = Math.abs(x + 0.5 - xc);
        if (dx > half + 0.3) continue;
        if (dx < half - 1.6 && y > 0) continue;
        let c = main;
        const along = Math.floor((z - z0) / 6) % 2 === 0;
        if (y < 3) c = shade(accent, 0.8);
        else if (along && false) c = accent;
        const ex = dx - half;
        const lz = z - z0;
        const dia = Math.abs(lz - L * 0.5) / 7 + Math.abs(y - H * 0.42) / 5.5;
        if (dia < 1.0 && dx > half - 1.8) c = dia > 0.62 ? accent : shade(accent, 1.0);
        if (dia < 0.5 && dx > half - 1.8) c = main;
        if (y === 3) c = shade(c, 0.85);
        void ex;
        M.set(x, y, z, J(c, x, y, z, seed, 0.06));
      }
    }
  }
  for (const zz of [z0 - 3, z0 + L + 2]) M.box(Math.floor(xc) - 1, H - 1, zz, Math.floor(xc) + 1, H + 3, zz + 2, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.08));
  M.box(Math.floor(xc) - 1, H, z0 - 2, Math.floor(xc) + 1, H + 1, z0 + L + 2, 0x6b4325);
  const fz = z0 + L - 1;
  for (let y = 0; y < H - 2; y++) {
    const half = ((H - y) / H) * (Wd / 2) * 0.62;
    for (let x = Math.floor(xc - half); x <= Math.ceil(xc + half); x++) {
      if (Math.abs(x + 0.5 - xc) <= half && y > 1) {
        M.clear(x, y, fz);
        M.clear(x, y, fz - 1);
        M.set(x, y, fz - 2, 0x1a1410);
      }
    }
  }
  for (const sx of [-1, 1]) {
    const px = Math.floor(xc + sx * (Wd / 2 + 2));
    for (const zz of [z0 + 2, z0 + L - 3]) M.box(px, 0, zz, px + 1, 4, zz + 1, 0x6b4325);
  }
  return bundle([[M, 0.125, xc, 0, z0 + L / 2]]);
}

export function buildStall(seed, awning = [0xc8402f, 0xf2ead3], goods = 'apple') {
  const M = new VoxelModel(40, 40, 28);
  const wood = (x, y, z) => J(0x7a4e2c, x, y, z, seed, 0.08);
  for (const [px, pz] of [[2, 2], [35, 2], [2, 23], [35, 23]]) M.box(px, 0, pz, px + 3, 26, pz + 3, wood);
  M.box(3, 0, 18, 37, 12, 25, (x, y, z) => {
    if (y > 9) return J(0x9a6b3d, x, y, z, seed, 0.06);
    return wood(x, y, z);
  });
  for (let x = 6; x < 34; x++) {
    for (let z = 19; z < 24; z++) {
      const k = Math.floor((x - 6) / 4);
      if (goods === 'potion') {
        shelfPotionCell(M, x, z, 6, 19, 12);
      } else if (goods === 'apple') M.set(x, 12, z, J(k % 2 ? 0xdc3a3a : 0xf0a030, x, 12, z, seed, 0.1));
      else if (goods === 'pumpkin') M.set(x, 12, z, J(k % 2 ? 0xe8821e : 0x6aa84a, x, 12, z, seed, 0.1));
      else if (goods === 'timber') {
        M.set(x, 12, z, J(k % 2 ? 0x8a5a34 : 0xc4a46a, x, 12, z, seed, 0.08));
        if (x % 6 === 0) {
          M.set(x, 13, z, J(0x6a4328, x, 13, z, seed, 0.06));
          M.set(x + 1 < 34 ? x + 1 : x, 14, z, J(0xb7bdc4, x, 14, z, seed, 0.05));
        }
      } else if (goods === 'pick') {
        M.set(x, 12, z, J(k % 2 ? 0x9aa3ab : 0x6e7680, x, 12, z, seed, 0.06));
        if (x % 6 === 0) {
          M.set(x, 13, z, J(0xc4a46a, x, 13, z, seed, 0.05));
          M.set(x, 14, z, J(0xd7dee6, x, 14, z, seed, 0.04));
        }
      } else M.set(x, 12, z, J(k % 2 ? 0x8aa8c0 : 0xd0d8e0, x, 12, z, seed, 0.1));
      if ((goods === 'apple' || goods === 'pumpkin') && (x + z) % 3 === 0) M.set(x, 13, z, J(k % 2 ? 0xdc3a3a : 0xf0a030, x, 13, z, seed, 0.1));
    }
  }
  for (let z = 0; z < 28; z++) {
    const y = 26 + Math.floor((27 - z) * 0.42);
    for (let x = 0; x < 40; x++) {
      const stripe = Math.floor(x / 4) % 2 === 0 ? awning[0] : awning[1];
      M.set(x, y, z, J(stripe, x, y, z, seed, 0.05));
      M.set(x, y - 1, z, J(shade(stripe, 0.85), x, y - 1, z, seed, 0.05));
    }
  }
  for (let x = 0; x < 40; x++) {
    const stripe = Math.floor(x / 4) % 2 === 0 ? awning[0] : awning[1];
    if (x % 4 < 3) M.set(x, 26 - 1 + 0, 27, shade(stripe, 0.9));
    M.set(x, 25 + (x % 4 === 1 || x % 4 === 2 ? -1 : 0), 27, shade(stripe, 0.9));
  }
  return bundle([[M, 0.0625 * 1.6, 20, 0, 14]]);
}

export function buildCauldron(seed = 6) {
  const M = new VoxelModel(18, 16, 18);
  const iron = (x, y, z) => J(0x3e424a, x, y, z, seed, 0.07);
  const rad = [3.4, 4.6, 5.6, 6.1, 6.0, 5.2];
  lathe(M, 9, 9, 1, rad, iron);
  cyl(M, 9, 9, 6, 7, 4.3, 0x2dff9a, true);
  cyl(M, 9, 9, 7, 8, 3.1, 0xc8ffe4, true);
  for (const [x, z] of [[4, 4], [12, 4], [4, 12], [12, 12]]) M.box(x, 0, z, x + 2, 2, z + 2, iron);
  M.box(1, 4, 8, 3, 6, 11, iron);
  M.box(15, 4, 8, 17, 6, 11, iron);
  return bundle([[M, 0.07, 9, 0, 9]]);
}

export function buildGate(seed = 3) {
  const M = new VoxelModel(60, 68, 20);
  const stoneC = (x, y, z) => {
    const row = Math.floor(y / 4);
    const col = Math.floor((x + (row % 2) * 4) / 8);
    const base = [0x4a4e5a, 0x555966, 0x434754, 0x5f6370][Math.abs(col * 5 + row * 3) % 4];
    let c = J(base, x, y, z, seed, 0.07);
    if (y % 4 === 0) c = shade(c, 0.85);
    if (hash3(x >> 1, y >> 1, z >> 1, seed + 9) > 0.82 && y < 22) c = J(0x4f7c43, x, y, z, seed, 0.1);
    return c;
  };
  const glowC = 0xc27bff;
  const pillar = (x0) => {
    M.box(x0 - 2, 0, 3, x0 + 14, 5, 17, stoneC);
    M.box(x0, 5, 4, x0 + 12, 40, 16, stoneC);
    M.box(x0 - 1, 40, 3, x0 + 13, 44, 17, stoneC);
    for (let i = 0; i < 4; i++) {
      const gy = 9 + i * 7;
      M.box(x0 + 5, gy, 16, x0 + 7, gy + 4, 17, glowC, true);
      if (i % 2 === 0) M.box(x0 + 3, gy + 1, 16, x0 + 9, gy + 2, 17, glowC, true);
      else M.box(x0 + 4, gy + 3, 16, x0 + 8, gy + 4, 17, glowC, true);
    }
  };
  pillar(6);
  pillar(42);
  const cx = 30;
  const cy = 44;
  for (let y = cy; y < 66; y++)
    for (let x = 4; x < 56; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= 20 && d >= 12) for (let z = 4; z < 16; z++) M.set(x, y, z, stoneC(x, y, z));
    }
  M.box(25, 60, 3, 35, 65, 17, stoneC);
  M.box(28, 61, 17, 32, 64, 18, glowC, true);
  M.box(29, 62, 17, 31, 63, 18, 0xffffff, true);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + i * 0.175);
    const gx = Math.round(cx - Math.cos(a) * 16);
    const gy = Math.round(cy + Math.sin(a) * 16);
    M.box(gx, gy, 16, gx + 2, gy + 2, 17, glowC, true);
  }
  M.box(12, 5, 16, 20, 8, 19, stoneC);
  M.box(40, 5, 16, 48, 8, 19, stoneC);
  return bundle([[M, 0.125, 30, 0, 10]]);
}

/** Man-made hunter waygate: ashlar, brass bands, and a side console. Opening faces +Z. */
export function buildWaygate(seed = 11) {
  const M = new VoxelModel(56, 58, 24);
  const stone = (x, y, z) => {
    const row = Math.floor(y / 4);
    const col = Math.floor((x + (row % 2) * 3) / 5);
    const base = [0x6e675e, 0x7d756b, 0x5c564e, 0x8b8276][Math.abs(col + row * 3) % 4];
    let c = J(base, x, y, z, seed, 0.055);
    if (y % 4 === 0) c = shade(c, 0.8);
    if (hash3(x >> 2, 0, z >> 2, seed) > 0.86) c = shade(c, 0.72);
    return c;
  };
  const brass = (x, y, z) => J((x + y) % 3 === 0 ? 0xd7a24a : 0xa87432, x, y, z, seed, 0.05);
  const copper = (x, y, z) => J(y % 2 ? 0xc46a3a : 0x8d4e2c, x, y, z, seed, 0.06);
  M.box(1, 0, 1, 54, 3, 22, stone);
  for (let a = 0; a < 28; a++) {
    const t = (a / 28) * Math.PI * 2;
    const ix = Math.round(28 + Math.cos(t) * 16);
    const iz = Math.round(12 + Math.sin(t) * 7);
    M.set(ix, 3, iz, brass(ix, 3, iz));
    M.set(ix, 3, iz + 1, brass(ix, 3, iz));
  }
  const pillar = (x0) => {
    M.box(x0, 3, 5, x0 + 11, 7, 18, stone);
    M.box(x0 + 1, 7, 6, x0 + 10, 38, 17, stone);
    M.box(x0, 38, 5, x0 + 11, 42, 18, stone);
    for (const gy of [12, 20, 28, 36]) M.box(x0, gy, 5, x0 + 11, gy + 2, 18, brass);
    M.box(x0 + 4, 16, 17, x0 + 7, 18, 20, brass);
    M.box(x0 + 4, 22, 17, x0 + 7, 27, 20, brass);
    M.set(x0 + 5, 24, 19, 0x7ef6ff, true);
    M.set(x0 + 5, 24, 20, 0xe9fbff, true);
    M.box(x0 + 3, 30, 17, x0 + 8, 33, 20, copper);
  };
  pillar(3);
  pillar(42);
  const cx = 28;
  const cy = 40;
  for (let y = 36; y < 56; y++) {
    for (let x = 2; x < 54; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > 20 || d < 15) continue;
      const band = d > 18.6 || d < 16.2;
      for (let z = 6; z < 17; z++) M.set(x, y, z, band ? brass(x, y, z) : stone(x, y, z));
    }
  }
  M.box(24, 52, 5, 32, 57, 18, brass);
  M.box(26, 53, 17, 30, 56, 20, 0xd8fbff, true);
  cyl(M, 8, 8, 7, 18, 2.1, copper);
  cyl(M, 48, 8, 7, 18, 2.1, copper);
  cyl(M, 8, 8, 16, 18, 2.4, brass);
  cyl(M, 48, 8, 16, 18, 2.4, brass);
  M.box(44, 3, 16, 54, 15, 23, stone);
  M.box(45, 15, 16, 53, 17, 23, brass);
  M.box(46, 16, 20, 52, 18, 23, 0x39e7ff, true);
  M.box(47, 8, 22, 51, 12, 23, 0x1a2428);
  for (let i = 0; i < 4; i++) M.set(47 + i, 10, 22, i === 1 ? 0x7ef6ff : 0xc9a15a, true);
  return M.build(0.068, 28, 0, 12);
}

export function buildWindmill(seed = 2) {
  const M = new VoxelModel(40, 80, 40);
  const c = 20;
  for (let y = 0; y < 52; y++) {
    const r = 13 - y * 0.12;
    cyl(M, c, c, y, y + 1, r, (x, yy, z) => {
      if (yy < 12) {
        const row = Math.floor(yy / 3);
        const a = Math.floor((Math.atan2(z + 0.5 - c, x + 0.5 - c) + Math.PI) * 6 + (row % 2) * 0.5);
        return J([0x8a8f96, 0x9aa0a6, 0x7c8288][Math.abs(a + row) % 3], x, yy, z, seed, 0.07);
      }
      const beamV = Math.floor((Math.atan2(z + 0.5 - c, x + 0.5 - c) + Math.PI) * 6) % 3 === 0;
      return J(beamV ? 0x5a3a24 : 0xe9dfc8, x, yy, z, seed, 0.05);
    });
  }
  const doorY = 0;
  M.carve(c - 3, doorY, c + 8, c + 3, doorY + 10, c + 14);
  M.box(c - 3, 0, c + 10, c + 3, 10, c + 12, (x, y, z) => J(0x5f3a1e, x, y, z, seed, 0.07));
  for (let y = 0; y < 18; y++) {
    const r = 15 - y * 0.85;
    if (r < 1) break;
    cyl(M, c, c, 52 + y, 53 + y, r, (x, yy, z) => {
      const a = Math.floor((Math.atan2(z + 0.5 - c, x + 0.5 - c) + Math.PI) * 5);
      const row = Math.floor(yy / 2);
      return J([0xa84a32, 0xb9553a, 0x93402c, 0xc66443][Math.abs(a + row) % 4], x, yy, z, seed, 0.06);
    });
  }
  M.box(c - 1, 70, c - 1, c + 1, 73, c + 1, 0x4a3626);
  M.box(c - 4, 38, c + 11, c + 4, 46, c + 13, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.06));
  M.box(c - 2, 40, c + 11, c + 2, 44, c + 12, 0xffc866, 2);

  const hub = new VoxelModel(14, 14, 24);
  hub.box(4, 4, 0, 10, 10, 8, (x, y, z) => J(0x4a3626, x, y, z, seed, 0.06));
  hub.box(5, 5, 8, 9, 9, 12, (x, y, z) => J(0x6b4325, x, y, z, seed, 0.06));
  const sails = new VoxelModel(60, 60, 4);
  const sc = 30;
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    for (let t = 2; t < 28; t++) {
      const px = sc + dx * t;
      const py = sc + dy * t;
      sails.set(Math.floor(px), Math.floor(py), 1, J(0x5a3a24, t, k, 0, seed, 0.08));
      sails.set(Math.floor(px + 1), Math.floor(py), 1, J(0x5a3a24, t, k, 1, seed, 0.08));
    }
    const nx = -dy;
    const ny = dx;
    for (let t = 8; t < 28; t++)
      for (let s = 1; s < 8; s++) {
        const px = sc + dx * t + nx * s;
        const py = sc + dy * t + ny * s;
        const lattice = t % 4 === 0 || s % 4 === 0;
        sails.set(Math.floor(px), Math.floor(py), 2, J(lattice ? 0x6b4a2b : 0xf0e6cf, t, s, k, seed, 0.05));
      }
  }
  return {
    body: bundle([[M, 0.125, c, 0, c]]),
    hub: bundle([[hub, 0.125, 7, 7, 0]]),
    sails: bundle([[sails, 0.125, sc, sc, 0]]),
  };
}

export function buildCloud(seed) {
  const rng = new RNG(seed * 5 + 1);
  const M = new VoxelModel(34, 10, 20);
  const n = rng.int(4, 7);
  for (let i = 0; i < n; i++) {
    const cx = 6 + i * 4 + rng.int(-2, 2);
    const cz = 10 + rng.int(-3, 3);
    const rx = rng.range(4, 7);
    const rz = rng.range(3.5, 6);
    const ry = rng.range(1.8, 3.4);
    blob(
      M, cx, 3 + ry * 0.4, cz, rx, ry, rz,
      (x, y, z) => mix(0x5a6578, 0xb8c4d4, clamp((y - 1) / 5, 0, 1)),
      seed + i, 0.15
    );
  }
  M.box(2, 1, 4, 32, 2, 16, (x, y, z) => (M.has(x, y + 1, z) ? 0xcfdcec : null));
  return bundle([[M, 1.0, 17, 0, 10]]);
}


export function buildForge(seed = 3) {
  const M = new VoxelModel(32, 40, 22);
  const stone = (x, y, z) => J(((x >> 1) + (y >> 1) + (z >> 1)) % 2 ? 0x7d7f86 : 0x6b6e75, x, y, z, seed, 0.08);
  const dark = (x, y, z) => J(0x2c2a2e, x, y, z, seed, 0.06);
  M.box(3, 0, 2, 29, 4, 20, stone);
  M.box(4, 4, 3, 28, 15, 19, stone);
  M.carve(9, 5, 11, 23, 12, 19);
  M.box(9, 5, 3, 23, 12, 11, dark);
  M.box(9, 4, 11, 23, 5, 19, dark);
  M.box(10, 5, 12, 22, 7, 19, (x, y, z) => ((x + z) % 3 === 0 ? 0xffb347 : (x * 7 + z) % 4 === 0 ? 0xff5a1a : 0xd92a0a), true);
  for (let i = 0; i < 9; i++) {
    const fx = 10 + ((i * 5) % 11);
    const fz = 12 + ((i * 3) % 6);
    const h = 3 + (i % 4);
    M.box(fx, 7, fz, fx + 2, 7 + h, fz + 2, (x, y) => (y > 8 ? 0xffe27a : 0xff8a1a), true);
  }
  M.box(7, 12, 18, 25, 14, 20, (x, y, z) => J(0x4b3220, x, y, z, seed, 0.08));
  M.box(5, 15, 4, 27, 19, 18, stone);
  M.box(7, 19, 6, 25, 24, 16, stone);
  M.box(11, 24, 8, 21, 40, 14, stone);
  M.box(10, 38, 7, 22, 40, 15, (x, y, z) => J(0x55575e, x, y, z, seed, 0.06));
  M.box(12, 39, 9, 20, 40, 13, 0x1a1618);
  M.box(0, 2, 7, 4, 8, 15, (x, y, z) => J(0x6a4527, x, y, z, seed, 0.07));
  M.box(0, 6, 8, 3, 8, 14, (x, y, z) => J(0x8a6a4a, x, y, z, seed, 0.07));
  M.box(-1 + 1, 3, 10, 1, 5, 12, 0x3a3d44);
  M.box(29, 4, 8, 32, 14, 10, 0x3a3d44);
  M.box(29, 12, 14, 32, 14, 16, 0x3a3d44);
  M.box(30, 11, 9, 32, 12, 15, 0x4a4e57);
  return bundle([[M, 0.0625, 16, 0, 11]]);
}

const orcLog = (seed) => (x, y, z) => {
  const n = hash3(x, y, z, seed);
  const c = n < 0.22 ? 0x2e1c10 : n < 0.5 ? 0x4a301c : n < 0.78 ? 0x5c3c24 : 0x6e4a30;
  return jitter(c, 0.08, n);
};
const orcHide = (seed) => (x, y, z) => {
  const n = hash3(x, y, z, seed + 9);
  const c = n < 0.28 ? 0x4a3424 : n < 0.58 ? 0x6e5040 : n < 0.82 ? 0x8a684c : 0x3e2a1c;
  return jitter(c, 0.07, n);
};
const orcFur = (x, y, z) => {
  const n = hash3(x, y, z, 21);
  return jitter(n < 0.4 ? 0x5a5046 : n < 0.75 ? 0x7a6e60 : 0x3e3832, 0.06, n);
};

/** Crude orc hut: uneven logs, a sagging hide roof, a skull over the door. */
export function buildOrcHut(seed = 1, kind = 'hut') {
  const long = kind === 'long';
  const lean = kind === 'lean';
  const W = long ? 54 : lean ? 32 : 38;
  const D = long ? 38 : lean ? 24 : 30;
  const wallH = lean ? 14 : long ? 20 : 17;
  const M = new VoxelModel(W + 10, wallH + 24, D + 10);
  const ox = 5;
  const oz = 5;
  const log = orcLog(seed);
  const skin = orcHide(seed);
  for (let x = ox - 1; x < ox + W + 1; x++) {
    for (let z = oz - 1; z < oz + D + 1; z++) {
      const h = 2 + Math.floor(hash3(x, 0, z, seed) * 3);
      for (let y = 0; y < h; y++) {
        const n = hash3(x, y, z, seed + 2);
        M.set(x, y, z, jitter(n < 0.5 ? 0x5c5954 : 0x3a3836, 0.07, n));
      }
    }
  }
  const doorX0 = ox + Math.floor(W / 2) - (long ? 4 : 3);
  const doorX1 = doorX0 + (long ? 8 : 6);
  const doorTop = lean ? 9 : 12;
  for (let y = 2; y < wallH; y++) {
    const jog = y & 1;
    for (let x = ox + jog; x < ox + W - jog; x++) {
      for (let z = oz; z < oz + D; z++) {
        const edgeX = x <= ox + 1 + jog || x >= ox + W - 2 - jog;
        const edgeZ = z <= oz + 1 || z >= oz + D - 2;
        if (!edgeX && !edgeZ) continue;
        if (z >= oz + D - 2 && x >= doorX0 && x < doorX1 && y < doorTop) continue;
        if (y % 3 === 2 && hash3(x, y, z, seed) > 0.55) continue;
        M.set(x, y, z, log(x, y, z));
      }
    }
  }
  for (const [px, pz] of [
    [ox - 1, oz - 1],
    [ox + W - 2, oz - 1],
    [ox - 1, oz + D - 2],
    [ox + W - 2, oz + D - 2],
  ]) {
    M.box(px, 1, pz, px + 3, wallH + 3, pz + 3, log);
  }
  const xc = ox + W / 2;
  for (let z = oz - 3; z < oz + D + 3; z++) {
    const along = (z - oz) / D;
    const sag = Math.sin(along * Math.PI) * (lean ? 1.2 : 3.2);
    for (let x = ox - 3; x < ox + W + 3; x++) {
      const dx = Math.abs(x + 0.5 - xc);
      const rise = (lean ? 5 : 11) - dx * (lean ? 0.28 : 0.4) + sag;
      const top = wallH + Math.max(1, Math.round(rise));
      for (let y = top - 2; y <= top; y++) {
        if (hash3(x, y, z, seed + 5) < 0.07) continue;
        M.set(x, y, z, y === top ? skin(x, y, z) : shade(0x3a2a1c, 0.9));
      }
      if (dx > W * 0.38 && hash3(x, 1, z, seed) > 0.35) M.set(x, top - 3, z, orcFur(x, top, z));
    }
  }
  for (let z = oz + 2; z < oz + D - 2; z += long ? 5 : 6) {
    const top = wallH + (lean ? 6 : 11);
    M.box(Math.floor(xc) - 1, top, z, Math.floor(xc) + 2, top + 4, z + 2, (x, y, z2) => jitter(0xe4d8c0, 0.04, hash3(x, y, z2, seed)));
  }
  const hx = doorX0 + 3;
  M.ellipsoid(hx + 0.5, doorTop + 2, oz + D - 0.2, 2.4, 2.1, 1.8, (x, y, z) => jitter(0xe6dcc4, 0.04, hash3(x, y, z, seed)));
  M.set(hx, doorTop + 2, oz + D, 0x16120e);
  M.set(hx + 2, doorTop + 2, oz + D, 0x16120e);
  M.set(hx + 1, doorTop + 1, oz + D, 0x16120e);
  M.box(doorX0, 3, oz + D - 1, doorX1, doorTop - 1, oz + D + 1, (x, y, z) => (hash3(x, y, z, seed) < 0.15 ? null : skin(x, y, z)));
  M.box(doorX0 - 1, doorTop, oz + D - 2, doorX1 + 1, doorTop + 2, oz + D + 1, log);
  if (long) {
    M.box(ox + 4, 6, oz - 1, ox + 8, 10, oz + 1, 0x1a1612);
    M.box(ox + W - 9, 6, oz - 1, ox + W - 5, 10, oz + 1, 0x1a1612);
  }
  return bundle([[M, 0.0625, ox + W / 2, 0, oz + D / 2]]);
}

/** One sharpened palisade log. The tip is the top of the model. */
export function buildOrcSpike(seed = 1) {
  const M = new VoxelModel(10, 40, 10);
  const log = orcLog(seed);
  for (let y = 0; y < 28; y++) {
    const r = y < 3 ? 4.2 : 3.15;
    for (let x = 0; x < 10; x++) {
      for (let z = 0; z < 10; z++) {
        const dx = x + 0.5 - 5;
        const dz = z + 0.5 - 5;
        if (dx * dx + dz * dz > r * r) continue;
        M.set(x, y, z, log(x, y, z));
      }
    }
  }
  for (let y = 28; y < 40; y++) {
    const r = 3.1 * (1 - (y - 28) / 12);
    for (let x = 0; x < 10; x++) {
      for (let z = 0; z < 10; z++) {
        const dx = x + 0.5 - 5;
        const dz = z + 0.5 - 5;
        if (dx * dx + dz * dz > r * r) continue;
        M.set(x, y, z, shade(log(x, y, z), 1.08));
      }
    }
  }
  for (const y of [6, 16]) {
    for (let x = 1; x < 9; x++) {
      for (let z = 1; z < 9; z++) {
        const dx = x - 5;
        const dz = z - 5;
        if (dx * dx + dz * dz < 7 || dx * dx + dz * dz > 16) continue;
        M.set(x, y, z, jitter(0x8a7048, 0.05, hash3(x, y, z, seed)));
      }
    }
  }
  return bundle([[M, 0.0625, 5, 0, 5]]);
}

/** Two lashed stakes crossed into a standing X. */
export function buildOrcCross(seed = 1) {
  const M = new VoxelModel(26, 30, 8);
  const log = orcLog(seed);
  M.line(2, 1, 3, 23, 27, 3, log, 2);
  M.line(23, 1, 4, 2, 27, 4, log, 2);
  M.box(10, 12, 1, 16, 17, 7, (x, y, z) => jitter(0x8a7048, 0.06, hash3(x, y, z, seed)));
  return bundle([[M, 0.0625, 13, 0, 4]]);
}

/** Gate header: a log with a short ragged banner hanging under it. */
export function buildOrcLintel(seed = 1) {
  const M = new VoxelModel(36, 18, 8);
  const log = orcLog(seed);
  M.box(0, 12, 2, 36, 16, 6, log);
  M.box(2, 16, 3, 6, 18, 5, log);
  M.box(30, 16, 3, 34, 18, 5, log);
  for (let y = 2; y < 13; y++) {
    for (let x = 8; x < 28; x++) {
      const n = hash3(x, y, 1, seed);
      if (y < 5 && n < 0.45) continue;
      if (n < 0.08) continue;
      const c = n < 0.5 ? 0x8a2a22 : n < 0.8 ? 0x6e1c16 : 0xa04432;
      M.set(x, y, 5, jitter(c, 0.05, n));
      if (n > 0.35) M.set(x, y, 6, jitter(shade(c, 0.8), 0.04, n));
    }
  }
  M.box(16, 6, 6, 20, 10, 7, 0x1a120e);
  M.box(17, 8, 6, 19, 9, 7, 0xe6dcc4);
  return bundle([[M, 0.0625, 18, 0, 4]]);
}

/** Camp standard. The cloth is painted as if the wind has it. */
export function buildOrcBanner(seed = 1) {
  const M = new VoxelModel(26, 62, 14);
  const log = orcLog(seed);
  M.box(11, 0, 4, 15, 58, 8, log);
  M.box(9, 0, 2, 17, 3, 10, (x, y, z) => jitter(0x5a5854, 0.06, hash3(x, y, z, seed)));
  M.ellipsoid(13, 4, 6, 3.2, 2.6, 2.4, (x, y, z) => jitter(0xe6dcc4, 0.04, hash3(x, y, z, seed)));
  M.set(12, 4, 8, 0x16120e);
  M.set(14, 4, 8, 0x16120e);
  M.box(4, 50, 4, 22, 54, 8, log);
  for (let y = 28; y < 51; y++) {
    const billow = Math.round((50 - y) * 0.12);
    for (let x = 3; x < 23; x++) {
      const n = hash3(x, y, 2, seed + 4);
      const hem = 30 + Math.floor(hash3(x, 0, 3, seed) * 6);
      if (y < hem) continue;
      if (n < 0.06) continue;
      const mark = Math.abs(x - 13) < 2 && y > 36 && y < 46;
      const c = mark ? 0x1a120e : n < 0.55 ? 0x92281e : n < 0.82 ? 0x6a1a14 : 0xb04430;
      const z = 8 + billow;
      M.set(x, y, z, jitter(c, 0.05, n));
      if (n > 0.4) M.set(x, y, z + 1, jitter(shade(c, 0.78), 0.04, n));
    }
  }
  for (let x = 5; x < 21; x++) {
    if (hash3(x, 9, 1, seed) < 0.4) continue;
    M.set(x, 54, 6, orcFur(x, 54, 6));
    M.set(x, 55, 6, orcFur(x, 55, 6));
  }
  M.box(12, 56, 5, 14, 62, 7, log);
  M.box(11, 60, 4, 15, 62, 8, (x, y, z) => jitter(0xe6dcc4, 0.04, hash3(x, y, z, seed)));
  return bundle([[M, 0.0625, 13, 0, 6]]);
}

/** The stone rim. The logs and flame are added when the ring is placed. */
export function buildOrcFire(seed = 1) {
  const M = new VoxelModel(22, 16, 22);
  for (let a = 0; a < 12; a++) {
    const x = 11 + Math.round(Math.cos((a / 12) * Math.PI * 2) * 7);
    const z = 11 + Math.round(Math.sin((a / 12) * Math.PI * 2) * 7);
    const h = 3 + (a % 3);
    M.box(x - 1, 0, z - 1, x + 2, h, z + 2, (px, py, pz) => jitter(0x5a5854, 0.08, hash3(px, py, pz, seed + a)));
  }
  const ring = bundle([[M, 0.0625, 11, 0, 11]]);
  ring.woodFireScale = 0.72;
  return ring;
}

/** Skulls stacked on a stake. */
export function buildOrcTotem(seed = 1) {
  const M = new VoxelModel(14, 36, 14);
  const log = orcLog(seed);
  M.box(6, 0, 6, 9, 22, 9, log);
  const skull = (cy, s) => {
    M.ellipsoid(7, cy, 7, 3.3, 2.8, 3.1, (x, y, z) => jitter(0xe6dcc4, 0.05, hash3(x, y, z, seed + s)));
    M.set(6, cy, 10, 0x16120e);
    M.set(8, cy, 10, 0x16120e);
    M.set(7, cy - 1, 10, 0x16120e);
    M.box(5, cy - 2, 9, 6, cy, 11, 0xf0e6d0);
    M.box(8, cy - 2, 9, 9, cy, 11, 0xf0e6d0);
  };
  skull(24, 1);
  skull(30, 2);
  M.box(4, 18, 6, 10, 20, 8, (x, y, z) => jitter(0x8a7048, 0.05, hash3(x, y, z, seed)));
  return bundle([[M, 0.0625, 7, 0, 7]]);
}

/** A rack of crude blades and a hide shield. */
export function buildOrcRack(seed = 1) {
  const M = new VoxelModel(28, 26, 10);
  const log = orcLog(seed);
  M.box(2, 0, 3, 5, 22, 7, log);
  M.box(23, 0, 3, 26, 22, 7, log);
  M.box(2, 18, 3, 26, 21, 7, log);
  M.box(6, 4, 4, 8, 20, 6, (x, y, z) => jitter(y > 14 ? 0x5a3a22 : 0x9aa0a8, 0.05, hash3(x, y, z, seed)));
  M.box(5, 16, 3, 10, 18, 7, 0x6a655c);
  M.box(12, 6, 4, 14, 20, 6, (x, y, z) => jitter(y > 15 ? 0x4a301c : 0xb0b4bc, 0.04, hash3(x, y, z, seed)));
  M.box(18, 8, 2, 23, 18, 8, orcHide(seed));
  M.box(20, 12, 7, 22, 15, 9, 0x8a2a22);
  return bundle([[M, 0.0625, 14, 0, 5]]);
}

/** A hide stretched on a crooked frame. */
export function buildOrcHideFrame(seed = 1) {
  const M = new VoxelModel(22, 24, 6);
  const log = orcLog(seed);
  M.box(1, 0, 1, 4, 22, 4, log);
  M.box(18, 0, 1, 21, 20, 4, log);
  M.box(1, 18, 1, 21, 21, 4, log);
  M.box(3, 4, 3, 19, 18, 5, orcHide(seed));
  for (let y = 6; y < 16; y += 3) M.box(4, y, 4, 18, y + 1, 5, 0x8a7048);
  return bundle([[M, 0.0625, 11, 0, 3]]);
}

/** Loose bones and a skull for the yard. */
export function buildOrcBones(seed = 1) {
  const M = new VoxelModel(16, 8, 14);
  const bone = (x, y, z) => jitter(0xe6dcc4, 0.05, hash3(x, y, z, seed));
  M.line(1, 1, 2, 12, 2, 6, bone, 1);
  M.line(3, 1, 10, 14, 2, 4, bone, 1);
  M.line(2, 1, 6, 8, 3, 12, bone, 1);
  M.ellipsoid(11, 3, 8, 2.4, 2, 2.2, bone);
  M.set(10, 3, 10, 0x16120e);
  M.set(12, 3, 10, 0x16120e);
  return bundle([[M, 0.0625, 8, 0, 7]]);
}

export function buildAnvil(seed = 4) {
  const M = new VoxelModel(18, 16, 10);
  const iron = (x, y, z) => J(0x474b54, x, y, z, seed, 0.07);
  M.box(5, 0, 2, 13, 3, 8, iron);
  M.box(6, 3, 3, 12, 7, 7, iron);
  M.box(3, 7, 2, 15, 10, 8, (x, y, z) => (y === 9 ? J(0x9298a4, x, y, z, seed, 0.05) : iron(x, y, z)));
  M.box(0, 8, 3, 3, 10, 7, iron);
  M.box(1, 9, 4, 3, 10, 6, iron);
  M.box(6, 10, 4, 13, 11, 6, 0xff7a2a, true);
  M.box(13, 10, 4, 15, 11, 6, 0xffb347, true);
  return bundle([[M, 0.0625, 9, 0, 5]]);
}
