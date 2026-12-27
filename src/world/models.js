import { VoxelModel, RNG, hash3, mix, shade, clamp } from '../engine/voxel.js';
import { fieldRock } from './rockSculpt.js';
import { greedyBuild } from '../engine/greedyMesh.js';
import { PX, Sprout, fade, join } from './plantKit.js';
import * as K from './treeKit.js';
import { grown, grownAll } from './grownMesh.js';
import { Joiner, SKIN } from './joinery.js';
import { limb } from './formKit.js';
import { moss } from './nestKit.js';
import { conifer, crown, sprays, stem } from './coniferKit.js';

export { buildBeachFind, buildCrystal, buildDriftwood, buildShorePebbles } from './shoreModels.js';
export { buildBigMushroom, buildMushroom } from './mushrooms.js';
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
const PINE_BARK = { base: 0x7a5236, dark: 0x4c3020, light: 0xa07a56 };

/**
 * A pine: a tapering, furrowed stem that grips the ground, dead stubs where old boughs broke off, and whorl upon whorl of
 * drooping fir boughs, dark at the heart and bright with new growth at the tips. `snow` lays snow along most of them.
 */
export function buildPine(seed, snow = false) {
  const rng = new RNG(seed * 97 + 5);
  const R0 = rng.int(6, 7) * 0.25;
  const H = 3.8;
  const K = conifer();
  stem(K, { top: H - 0.2, r: 0.2, bark: PINE_BARK, seed, n: rng.int(4, 5), bare: 1.05, lean: 0.04 });
  const n = 7;
  const tiers = [];
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const r = (R0 - 0.26) * (1 - f) ** 0.92 * rng.range(0.94, 1.06) + 0.3;
    tiers.push({ y: 1.24 + (H - 0.3 - 1.24) * f ** 0.88, r, droop: 0.1 + r * 0.26 });
  }
  tiers.push({ y: H, r: 0.1, droop: 0 });
  const palette = PINE_G.map((c) => shade(c, rng.range(0.94, 1.06)));
  const tone = (k, f, t, s, q, luck) => {
    const c = mix(palette[Math.floor(luck * 3.99)], 0x3fa05a, f * 0.4 + t * 0.18);
    return shade(mix(c, 0x9ad06a, clamp((t - 0.55) * 0.6, 0, 0.3)), 0.8 + t * 0.32 + (q % 2) * 0.05);
  };
  const boughs = crown(K, tiers, { seed, tone, snow: snow ? (k, i) => hash3(i, k, seed, 5) > 0.22 : null });
  sprays(K, boughs, seed, (b, h) => mix(0x46a058, 0x8ccc68, h));
  return [K.part()];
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
  return join([...grown([K.entry(T), K.entry(F)]), S.part()]);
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
  return join([...grown([K.entry(tree.T), K.entry(tree.F)]), S.part()]);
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
  return join([...grownAll([K.entry(L)]), S.part()]);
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
    return join([...grownAll([K.entry(L)], { ease: 1, flat: 0.45 }), S.part()]);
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
  return join([...grownAll([K.entry(L)], { ease: 1, flat: 0.45 }), S.part()]);
}

/** A fallen trunk: ridged bark with a patch weathered bare, rings at both cut ends, a snapped bough, and a back of moss, ferns and bracket fungus. */
export function buildLog(seed) {
  const S = new Joiner(seed);
  const h = (x, y) => hash3(x, y, seed, 960);
  const HALF = 1.5;
  const y0 = 0.46;
  const bare = 0.3 + h(1, 2) * 0.4;
  const at = (t) => [(t * 2 - 1) * HALF, y0 + Math.sin(t * 5 + seed) * 0.03, Math.sin(t * 3.4 + seed * 2) * 0.05];
  // How far a spot is from the middle of the bare patch: under 1 is bare wood.
  const off = (t, q) => Math.hypot((t - bare) / 0.13, Math.atan2(Math.sin(q - 1.05), Math.cos(q - 1.05)) / 0.6) + (h(Math.round(t * 12), Math.round(q * 3)) - 0.5) * 0.4;
  const r = (t, q) => 0.43 + Math.max(0, 0.1 - t) * 0.5 + Math.cos(q * 9 + seed + Math.sin(t * 6 + seed) * 0.7) * 0.022 + (h(Math.round(t * 12) + 20, Math.round(q * 3)) - 0.5) * 0.02 - (off(t, q) < 0.85 ? 0.035 : 0);
  limb(S.of(SKIN.ROUGH, [1, 0, 0]), Array.from({ length: 13 }, (_, i) => at(i / 12)), r, null, {
    sides: 18, stuff: SKIN.ROUGH, smooth: 0.7,
    paint: (t, q) => {
      const e = off(t, q);
      if (e < 0.85) return mix(0xc4a878, 0xa88a60, h(Math.round(q * 5), 7));
      const ridge = Math.cos(q * 9 + seed + Math.sin(t * 6 + seed) * 0.7);
      const c = e < 1.1 ? LOG_BARK.dark : mix(LOG_BARK.dark, LOG_BARK.light, clamp(0.5 + ridge * 0.45 + (h(Math.round(t * 12), Math.round(q * 3) + 40) - 0.5) * 0.4, 0, 1));
      return shade(c, 0.8 + 0.24 * clamp(0.5 + Math.cos(q) * 0.7, 0, 1));
    },
  });
  for (const e of [0, 1]) S.rings(at(e), [e ? 1 : -1, 0, 0], 0.42 + (e ? 0 : 0.05), { wood: LOG_CUT[0], bark: LOG_BARK.dark, seed: seed + e, sides: 18, count: 5 });
  // A bough snapped short, with its torn end, and a twig that held on.
  const bt = bare > 0.5 ? 0.24 : 0.74;
  const [bx, by, bz] = at(bt);
  limb(S.of(SKIN.ROUGH), [[bx, by + 0.3, bz], [bx + 0.07, by + 0.52, bz + 0.05], [bx + 0.17, by + 0.72, bz + 0.12]], (t) => 0.12 * (1 - t * 0.35), null, { sides: 7, stuff: SKIN.ROUGH, paint: (t, q, k, j) => shade(LOG_BARK.base, 0.85 + h(j, k) * 0.3), capB: LOG_CUT[0] });
  limb(S, [[bx + 0.1, by + 0.55, bz + 0.07], [bx + 0.3, by + 0.66, bz + 0.2], [bx + 0.42, by + 0.8, bz + 0.22]], (t) => 0.034 * (1 - t * 0.7), shade(LOG_BARK.dark, 1.1), { sides: 4, stuff: SKIN.ROUGH });
  // Moss along the back in cushions that run together, with ferns and seedlings rooted in it.
  for (let i = 0; i < 9; i++) {
    const t = 0.05 + (i / 8.6) * 0.9 + (h(i, 11) - 0.5) * 0.05;
    if (Math.abs(t - bt) < 0.05 || h(i, 12) < 0.18) continue;
    const q = (h(i, 13) - 0.5) * 1.1;
    const p = at(t);
    moss(S, [p[0], p[1] + Math.cos(q) * 0.41, p[2] + Math.sin(q) * 0.41], [0.2 + h(i, 14) * 0.1, 0.17 + h(i, 15) * 0.07], seed * 7 + i, { tall: 0.42, tails: 3, sides: 7, tones: [0x35602a, 0x558f3c, 0x86bc54] });
    if (i % 2) sprigs(S, p[0], p[1] + 0.45, p[2] + Math.sin(q) * 0.3, i % 4 === 1 ? 0.24 : 0.14, i % 4 === 1 ? 8 : 5, i, i % 4 === 1 ? 0x3f8f52 : 0x66a24a);
  }
  const fx = bare > 0.5 ? -0.95 : 0.95;
  shelves(S, fx, y0 - 0.1, 0.42, Math.PI / 2, 3);
  shelves(S, fx * 0.72, y0 + 0.06, 0.41, Math.PI / 2, 2, 0xc98a4c);
  // Leaf litter banked against its foot.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    S.leaf({ at: [-1.3 + i * 0.36, 0.02, side * (0.44 + h(i, 16) * 0.14)], yaw: i * 1.9, up: 0.2, down: -0.05, len: 0.16, w: [0.08, 0.1, 0.04], color: [0xb8763a, 0x9a8a3c, 0xc89a4a][i % 3], dark: 0.7 });
  }
  return [S.part()];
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

/** Lily pads: a broad leaf, notched, ribbed from its middle and turned up at the rim, two smaller ones beside it, and on one shape a water lily open above them. */
export function buildLilyPad(seed, flower = false) {
  const S = new Joiner(seed);
  const h = (x, y) => hash3(x, y, seed, 961);
  const pad = (cx, cz, r, turn, color, y) => {
    const N = 13;
    S.next().of(SKIN.LEAF);
    const edge = (k) => 1 + (h(k % N, Math.round(r * 90)) - 0.5) * 0.09;
    const p = (k, t, up) => {
      const q = turn + 0.17 + (k / N) * (Math.PI * 2 - 0.34);
      const e = r * t * (t > 0.5 ? edge(k) : 1);
      return [cx + Math.cos(q) * e, y + up, cz + Math.sin(q) * e];
    };
    const at = [cx + Math.cos(turn) * r * 0.1, y + 0.012, cz + Math.sin(turn) * r * 0.1];
    for (let k = 0; k < N; k++) {
      const c = shade(color, (k % 2 ? 1.07 : 0.94) + (h(k, 3) - 0.5) * 0.06);
      const lift = (i) => 0.02 + Math.max(0, h(i, 5) - 0.35) * 0.07;
      // Pale at the middle, a rib between every two folds, and a rim that curls up and reddens.
      S.face([at, p(k + 1, 0.52, 0.004), p(k, 0.52, 0.004)], [0, 1, 0], mix(c, 0xb4d878, 0.22), { stuff: SKIN.LEAF, tones: [1.12, 0.95, 1.02] });
      S.face([p(k, 0.52, 0.004), p(k + 1, 0.52, 0.004), p(k + 1, 0.9, 0.012), p(k, 0.9, 0.012)], [0, 1, 0], c, { stuff: SKIN.LEAF, tones: [1.02, 0.95, 0.94, 1.02] });
      S.face([p(k, 0.9, 0.012), p(k + 1, 0.9, 0.012), p(k + 1, 1, lift(k + 1)), p(k, 1, lift(k))], [0, 1, 0], mix(c, h(k, 4) > 0.72 ? 0xa86a3c : 0xc8dc7c, 0.32), { stuff: SKIN.LEAF, tones: [0.9, 0.9, 1.1, 1.1] });
      S.face([p(k, 1, lift(k)), p(k + 1, 1, lift(k + 1)), p(k + 1, 0.97, lift(k + 1) - 0.022), p(k, 0.97, lift(k) - 0.022)], [Math.cos(turn + (k / N) * 6), 0, Math.sin(turn + (k / N) * 6)], 0x6a4a3c, { stuff: SKIN.LEAF });
    }
  };
  pad(-0.09, -0.09, 0.46, seed * 1.3, 0x3f9648, 0.012);
  pad(0.36, 0.27, 0.25, 1.9 + seed * 2.1, 0x57aa52, 0.026);
  pad(-0.32, 0.38, 0.16, 4 + seed, 0x6cb45a, 0.02);
  S.of(SKIN.CLOTH);
  if (flower) {
    const [x, z] = [-0.09, -0.09];
    const w = [0.055, 0.105, 0.085, 0.03];
    S.bloom(x, 0.06, z, { petals: 10, len: 0.26, w, color: fade(0xffd9e6, 0xff8fbc), heart: null, up: 0.3, down: 0.8 });
    S.bloom(x, 0.08, z, { petals: 8, len: 0.21, w: w.map((v) => v * 0.9), color: fade(0xffeef4, 0xffaccd), heart: null, up: 0.8, down: 1.15, yaw: 0.35 });
    S.bloom(x, 0.09, z, { petals: 6, len: 0.14, w: w.map((v) => v * 0.7), color: fade(0xfff8ee, 0xffd0e0), heart: 0xffd84a, up: 1.2, down: 1.45, yaw: 0.8, hw: PX * 1.2, hh: PX * 1.2 });
  } else {
    // A bud on a stalk, its sepals still about it.
    S.stem([[0.3, 0, -0.28], [0.32, 0.08, -0.3], [0.33, 0.15, -0.3]], 0.03, 0x5a8f3c, { w1: 0.025 });
    S.prism([0.33, 0.13, -0.3], [0.05, 1, 0], 0.15, 0.045, 0xf4a6c4, { sides: 6, shoulder: 0.45, neck: 1.1, foot: 0.8, tip: 0xffe0ec });
    for (let k = 0; k < 3; k++) S.leaf({ at: [0.33, 0.135, -0.3], yaw: k * 2.09, up: 1.0, down: 1.5, len: 0.1, w: [0.04, 0.045, 0.02], color: 0x6a9c44 });
  }
  return [S.part()];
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


