import { VoxelModel, RNG, hash3, mix, shade, clamp } from '../engine/voxel.js';
import { fieldRock } from './rockSculpt.js';
import { greedyBuild } from '../engine/greedyMesh.js';
import { PX, Sprout, fade, join } from './plantKit.js';
import * as K from './treeKit.js';

export { buildBeachFind, buildCrystal, buildDriftwood, buildShorePebbles } from './shoreModels.js';
export { buildTent } from './tentModel.js';
export { buildHouse } from './houseKit.js';
export {
  buildAnvil, buildBarrel, buildCauldron, buildChest, buildCrate, buildFencePiece, buildForestBridge, buildForge, buildGate,
  buildHay, buildPot, buildScarecrow, buildSignpost, buildStall, buildStreetLamp, buildTorch, buildWagon, buildWaygate,
  buildWell, buildWheat, buildWindmill,
} from './villageProps.js';
export {
  buildOrcBanner, buildOrcBones, buildOrcCross, buildOrcFire, buildOrcHideFrame, buildOrcHut, buildOrcLintel, buildOrcRack,
  buildOrcSpike, buildOrcTotem,
} from './orcCamp.js';

/**
 * The colour of a voxel. It used to be speckled a little, voxel by voxel, to stand in for grain; the grain is painted now
 * (src/engine/skins.js) and lies over whole pieces, so a piece is one colour.
 */
export const J = (c) => c;

/** Build one or more voxel models into a list of geometry parts: flat, evenly coloured faces are drawn as one piece. */
export function bundle(entries, tol = 9) {
  const parts = [];
  for (const [m, size, ox, oy, oz] of entries) {
    const g = greedyBuild(m, size, ox, oy, oz, tol);
    for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

/** The same, by the name the finely carved models know it by. */
export const smooth = bundle;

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


