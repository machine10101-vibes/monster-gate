import { VoxelModel, RNG, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { smooth, J } from './models.js';
import { Sprout, fade, join } from './plantKit.js';
import { Cutter, arc, lerp3, outline, partsOf } from './cutKit.js';
import { BONES, longBone, ribCage, skull } from './boneKit.js';
import * as K from './treeKit.js';
import { fieldRock } from './rockSculpt.js';
import { buildDrift } from './driftModel.js';

/** Props for the four Arctic tiles: frosted pines, ice, drifts, igloos, bones and the yeti nest. */

const SNOW = [0xf4f8ff, 0xe8f0fa, 0xdce8f6, 0xffffff];
/** Cut ice from its deep root to its thin edge, and the tones snow lies in. */
const ICE_CUT = { lo: 0x5aa2dc, mid: 0x9ad4f6, hi: 0xdaf3ff };
const SNOWS = [0xf6faff, 0xeaf2fc, 0xdfeaf8, 0xfdfeff];
const FROST_G = [0x1c5a45, 0x24684f, 0x1d4f48, 0x2a7456];
const snowCol = (x, y, z, s = 0) => jitter(SNOW[Math.floor(hash3(x, y, z, 700 + s) * SNOW.length)], 0.025, hash3(x, y, z, 701 + s));

function blob(m, cx, cy, cz, rx, ry, rz, color, seed, noise = 0.35, glow = false) {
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

/** A tapering prism that leans: the crystal building block. */
function prism(m, bx, by, bz, dx, dy, dz, len, r0, colorFn, glowTip = true) {
  const n = Math.hypot(dx, dy, dz) || 1;
  for (let k = 0; k <= len; k++) {
    const t = k / len;
    const r = Math.max(0.5, r0 * (1 - t * t * 0.9));
    const cx = bx + (dx / n) * k;
    const cy = by + (dy / n) * k;
    const cz = bz + (dz / n) * k;
    const R = Math.ceil(r);
    for (let a = -R; a <= R; a++)
      for (let c = -R; c <= R; c++) {
        if (Math.max(Math.abs(a), Math.abs(c)) > r + 0.3 && Math.hypot(a, c) > r) continue;
        const x = Math.round(cx + a);
        const y = Math.round(cy);
        const z = Math.round(cz + c);
        const tip = glowTip && t > 0.86;
        m.set(x, y, z, tip ? 0xf2fcff : colorFn(x, y, z, t), tip && hash3(x, y, z, 5) > 0.3);
      }
  }
}

/* -------------------------------- trees -------------------------------- */

const FROST_BARK = { base: 0x6c4e38, dark: 0x4a3427, light: 0x886750 };

/**
 * A frost pine: a tall bare stem with snapped stubs, then whorls of drooping boughs with snow lying
 * along the top of every one and icicles let down from their tips.
 */
export function buildFrostPine(seed, tiers = 5, r0 = 6) {
  const rng = new RNG(seed * 131 + 7);
  const trunkH = (10 + tiers * 2) * 0.125;
  const y0 = (trunkH * 2 + 0.9) * 0.25;
  const H = y0 + (tiers * 2 + 5) * 0.25;
  const R0 = (r0 + 0.5) * 0.25;
  const T = K.layer(0.125, -0.75, 0.75, 0, y0 + 0.75, -0.75, 0.75);
  const F = K.layer(0.25, -R0 - 0.625, R0 + 0.625, 0.5, H, -R0 - 0.625, R0 + 0.625);
  const bark = K.barkOf({ ...FROST_BARK, seed, run: 6, furrow: 0.38, foot: 4 });
  // The stem is modelled finely where it shows; inside the crown one column of the coarse grid carries it on.
  K.tube(T, [[0, 0, 0], [0, y0 + 0.75, 0]], (t) => 0.235 - 0.09 * t + Math.max(0, 0.1 - t) * 0.9, bark);
  K.tube(F, [[0, y0 + 0.5, 0], [0, H - 0.5, 0]], 0.1, (x, y, z) => J(FROST_BARK.dark, x, y, z, seed, 0.06));
  K.roots(T, rng, { n: rng.int(4, 5), r: 0.24, reach: 0.5, rise: 0.26, col: bark });
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, Math.PI * 2);
    const y = 0.5 + (i / 3) * (y0 - 0.5) + rng.range(0, 0.1);
    K.tube(T, [[Math.cos(a) * 0.1, y, Math.sin(a) * 0.1], [Math.cos(a) * 0.44, y + 0.07, Math.sin(a) * 0.44]], 0.05, shade(FROST_BARK.dark, 0.9));
  }
  // Snow banked against the foot of the stem and lying on the stubs.
  K.cap(T, (x, y, z) => snowCol(x, y, z, seed), (x, y, z) => y < 3 || (Math.abs(K.wx(T, x)) > 0.2 || Math.abs(K.wz(T, z)) > 0.2 ? hash3(x, y, z, seed + 4) > 0.3 : false), { raise: true });
  const n = tiers + 1;
  const list = [];
  for (let k = 0; k < n; k++) {
    const f = k / (n - 1);
    const r = (R0 - 0.3) * (1 - f) ** 0.9 * rng.range(0.94, 1.05) + 0.3;
    list.push({ y: y0 + 0.45 + (H - 0.36 - y0 - 0.45) * f ** 0.88, r, droop: 0.14 + r * 0.24 });
  }
  list.push({ y: H - 0.1, r: 0.1, droop: 0 });
  K.whorls(
    F, list,
    (x, y, z, k, e, top) => {
      let col = FROST_G[Math.floor(hash3(x >> 1, k, z >> 1, seed + 3) * FROST_G.length)];
      col = shade(col, (top ? 1.02 : 0.72) * (0.82 + e * 0.22));
      // Snow lies in drifts along the boughs, thinning to bare needles at their tips.
      if (top && e < 0.96 && hash3(x >> 1, k, z >> 1, seed + 5) > 0.16 + e * 0.3) col = snowCol(x, y, z, seed);
      return J(col, x, y, z, seed, 0.04);
    },
    { seed, lobes: 6, notch: 0.26, thick: 1.0, rag: 0.1 }
  );
  const S = K.boughTips(F, list, { seed, lobes: 6, len: 0.42, w: 0.27, bright: 1.08 });
  K.icicles(F, rng, { count: 6 + tiers, rMin: R0 * 0.3, rMax: R0, out: S });
  return join([...smooth([K.entry(T), K.entry(F)], 14), S.part()]);
}

/** A bare snag. `snow` caps its limbs (the arctic); without it `wood` sets the bark, e.g. sun-bleached in the desert. */
export function buildDeadTree(seed, snow = true, wood = 0x5a4a42) {
  const rng = new RNG(seed * 53 + 3);
  const bark = K.barkOf({
    base: wood, dark: shade(wood, 0.68), light: shade(wood, 1.16), seed, run: 9, furrow: 0.36, foot: 4,
    // Where the bark has fallen away the wood underneath has weathered silver.
    mark: (c, x, y, z) => (hash3(x >> 1, y >> 3, z >> 1, seed + 6) > 0.8 ? mix(c, 0xb8b0a4, 0.45) : c),
  });
  const tree = K.snag(rng, {
    H: 3.55, trunkR: 0.27, half: 1.75, top: 4.5, lean: 0.34, limbs: 5, len: [0.85, 1.4], rise: [0.5, 1.0], from: 0.42, to: 0.9,
    limbR: 0.13, bark, rootN: 5, rootReach: 0.55, twigs: 1,
  });
  const { L } = tree;
  // A hollow where a limb rotted out.
  const hp = tree.stemAt(1.3 + rng.range(0, 0.5));
  const ha = rng.range(0, Math.PI * 2);
  for (const [dy, w] of [[0, 1], [0.125, 1], [0.25, 0]]) {
    for (let k = -w; k <= w; k++) {
      const a = ha + k * 0.35;
      const x = K.vx(L, hp[0] + Math.cos(a) * 0.24);
      const z = K.vz(L, hp[2] + Math.sin(a) * 0.24);
      const y = K.vy(L, hp[1] + dy);
      if (L.m.has(x, y, z)) L.m.set(x, y, z, 0x1c1512);
    }
  }
  if (snow) K.cap(L, (x, y, z) => snowCol(x, y, z, seed), (x, y, z) => y > 3 && hash3(x, y, z, seed + 4) > 0.3, { raise: true });
  const S = K.twigs(tree.ends, rng, { color: snow ? mix(wood, 0xd8e4f0, 0.35) : wood });
  if (snow) K.icicles(L, rng, { count: 7, rMin: 0.6, rMax: 1.6, len: [0.12, 0.34], out: S });
  else {
    // Strips of bark that have come away and hang from the stem.
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      const q = tree.stemAt(0.9 + i * 0.5);
      S.leaf({ at: [q[0] + Math.cos(a) * 0.2, q[1] + 0.2, q[2] + Math.sin(a) * 0.2], yaw: a, up: -0.9, down: -1.5, len: 0.46, w: [0.1, 0.08, 0.05], color: fade(shade(wood, 0.8), shade(wood, 1.1)) });
    }
  }
  return join([...smooth([K.entry(L)], 14), S.part()]);
}

/** A holly bush under snow: heaped green leaf with a white cap slumped over each heap, stiff leaves pushing out through it, and red berries in threes. */
export function buildFrostBush(seed) {
  const rng = new RNG(seed * 41 + 3);
  const L = K.layer(0.125, -0.95, 0.95, 0, 1.2, -0.95, 0.95);
  const greens = [0x24543a, 0x2f6a46, 0x3b7d52, 0x4c9262];
  const masses = [{ c: [0, 0.52, 0], rx: 0.5, ry: 0.4, i: 0 }];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + rng.range(-0.3, 0.3) + seed;
    masses.push({ c: [Math.cos(a) * 0.38, rng.range(0.28, 0.44), Math.sin(a) * 0.38], rx: rng.range(0.3, 0.4), ry: rng.range(0.25, 0.32), i: i + 1 });
  }
  masses.forEach((M, i) => K.leafMass(L, M.c[0], M.c[1], M.c[2], M.rx, M.ry, M.rx, (x, y, z, v) => J(greens[Math.min(3, Math.floor(K.leafLight(v, y / 8, 0.6) * 3 + hash3(x >> 1, y >> 1, z >> 1, seed) * 1.2))], x, y, z, seed, 0.03), seed * 7 + i, { noise: 0.24, under: 0.8 }));
  const S = K.leafSprays(L, masses, { seed, per: 26, len: 0.22, w: 0.11, droop: 0.9, bright: 1.16, tip: 0.5 });
  // Snow, thickest in the middle of each heap.
  K.cap(L, (x, y, z) => snowCol(x >> 1, y, z >> 1, seed), (x, y, z) => {
    const px = K.wx(L, x);
    const pz = K.wz(L, z);
    return y > 1 && masses.some((M) => Math.hypot(px - M.c[0], pz - M.c[2]) < M.rx * (0.62 + hash3(x, 0, z, seed + 6) * 0.3) && K.wy(L, y) > M.c[1]);
  }, { raise: true });
  for (let i = 0; i < 16; i++) {
    const M = masses[i % masses.length];
    const a = i * 2.399 + seed;
    const p = [M.c[0] + Math.cos(a) * M.rx * 0.95, M.c[1] + M.ry * 0.3, M.c[2] + Math.sin(a) * M.rx * 0.95];
    if (masses.some((O) => O !== M && Math.hypot(p[0] - O.c[0], p[2] - O.c[2]) < O.rx * 0.7)) continue;
    for (let k = 0; k < 3; k++) {
      const b = a + k * 2.09;
      S.add(p[0] + Math.cos(b) * 0.045, p[2] + Math.sin(b) * 0.045, p[1] - 0.04 + (k % 2) * 0.04, p[1] + 0.05 + (k % 2) * 0.04, 0.085, 0.085, k ? 0xd8313b : 0xf04a52, { yaw: b, foot: 0.78 });
    }
  }
  return join([...smooth([K.entry(L)], 10), S.part()]);
}

/** Frost flowers: blooms of clear blue ice on dark stems, standing up through a small drift. Their petals give a little light. */
export function buildFrostFlower(seed) {
  const M = new VoxelModel(12, 3, 12);
  blob(M, 6, 0.1, 6, 5, 1.5, 5, (x, y, z) => snowCol(x >> 1, y, z >> 1, seed), seed, 0.5);
  const S = new Sprout();
  const G = new Sprout();
  for (let i = 0; i < 4; i++) {
    const a = i * 1.75 + seed;
    const r = i ? 0.24 : 0.03;
    const h = [0.62, 0.48, 0.4, 0.3][i];
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const top = [x + Math.cos(a) * 0.06, h, z + Math.sin(a) * 0.06];
    S.stem([[x, 0, z], [x + Math.cos(a) * 0.01, h * 0.55, z + Math.sin(a) * 0.01], top], 0.038, fade(0x2f6a58, 0x6fb4b8), { w1: 0.026 });
    for (let k = 0; k < 2; k++) S.leaf({ at: [x, h * (0.1 + k * 0.22), z], yaw: a + 1.2 + k * 2.6, up: 0.9, down: -0.1, len: 0.2, w: [0.06, 0.07, 0.03], color: fade(0x35786a, 0x9ad8dc) });
    if (i < 3) {
      const l = i ? 0.15 : 0.2;
      for (let k = 0; k < 6; k++) G.prism(top, [Math.cos(a + k * 1.047), 0.45, Math.sin(a + k * 1.047)], l, 0.034, 0x6cc4f4, { sides: 4, shoulder: 0.55, neck: 1.35, turn: 0.785, tip: 0xdff8ff, foot: 0.8 });
      for (let k = 0; k < 3; k++) G.prism(top, [Math.cos(a + 0.5 + k * 2.09) * 0.5, 1, Math.sin(a + 0.5 + k * 2.09) * 0.5], l * 0.62, 0.026, 0xa8e4ff, { sides: 4, shoulder: 0.5, neck: 1.2, tip: 0xffffff, foot: 0.9 });
    } else G.prism(top, [Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2], 0.16, 0.036, 0x8ad4fa, { sides: 5, shoulder: 0.5, neck: 1.2, tip: 0xffffff });
  }
  return join([...smooth([[M, 0.125, 6, 0, 6]], 10), S.part(), G.part('glow')]);
}

/* ---------------------------------- ice --------------------------------- */

/** Tones along a blade of ice: deep blue at the root, clear in the middle, white at the edge. */
export function iceTone(t, k = 0) {
  return t < 0.5 ? mix(ICE_CUT.lo, ICE_CUT.mid, Math.min(1, t * 2 + (k % 3) * 0.12)) : mix(ICE_CUT.mid, ICE_CUT.hi, (t - 0.5) * 2);
}

/** A blade of ice: `lit` ones hold light in their upper end. */
export function iceBlade(S, G, at, dir, len, r, seed, lit = false, bands = 3) {
  const T = S.crystal(at, dir, len, r, iceTone, { seed, bands, tip: 0xeefaff });
  // A thin inner edge, white with air, runs up one face.
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  const f = dir.map((v) => v / l);
  if (lit) G.prism([T[0] - f[0] * len * 0.13, T[1] - f[1] * len * 0.13, T[2] - f[2] * len * 0.13], f, len * 0.145, r * 0.3, 0xbfeaff, { sides: 4, shoulder: 0.3, tip: 0xffffff, foot: 1 });
  return T;
}

/** A cluster of ice: leaning crystals of every size crowding out of one root, frost heaped round their feet, the tips alight. */
export function buildIceCluster(seed, scale = 1) {
  const rng = new RNG(seed * 29 + 11);
  const S = new Cutter();
  const G = new Cutter();
  const n = rng.int(5, 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + rng.range(-0.4, 0.4);
    const rad = i === 0 ? 0 : rng.range(0.2, 0.62) * scale;
    const len = (i === 0 ? rng.range(2.1, 2.9) : rng.range(0.9, 1.9)) * scale;
    const tilt = i === 0 ? 0.1 : rng.range(0.25, 0.6);
    const r = (i === 0 ? 0.4 : rng.range(0.2, 0.31)) * scale;
    const at = [Math.cos(a) * rad, -0.05, Math.sin(a) * rad];
    const dir = [Math.cos(a) * tilt, 1, Math.sin(a) * tilt];
    iceBlade(S, G, at, dir, len, r, seed * 7 + i, i % 2 === 0);
    // Young ones round its foot.
    for (let k = 0; k < 2; k++) {
      const b = a + (k ? 0.9 : -0.8);
      S.crystal([at[0] + Math.cos(b) * r * 1.1, -0.04, at[2] + Math.sin(b) * r * 1.1], [Math.cos(b) * 0.7, 1, Math.sin(b) * 0.7], len * rng.range(0.18, 0.3), r * 0.38, iceTone, { sides: 5, bands: 1, seed: seed + i * 3 + k, tip: 0xf2fbff });
    }
  }
  S.mound(0, 0, 0.98 * scale, 0.2, SNOWS, { seed, rings: 2, sides: 9 });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    S.lump([Math.cos(a) * 0.8 * scale, 0.05, Math.sin(a) * 0.8 * scale], [0.13, 0.1, 0.11], ICE_CUT.hi, { n: 6, seed: seed + k });
  }
  return partsOf(S, G);
}

/** A great spire of ice, banded and scored, with lesser blades leaning away from it and rime at its foot. */
export function buildIceSpire(seed) {
  const rng = new RNG(seed * 41 + 13);
  const S = new Cutter();
  const G = new Cutter();
  iceBlade(S, G, [0, -0.1, 0], [0.08, 1, 0.05], 6.3, 0.7, seed, true, 7);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + rng.range(0, 0.9);
    iceBlade(S, G, [Math.cos(a) * 0.5, -0.1, Math.sin(a) * 0.5], [Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42], rng.range(1.7, 4), rng.range(0.26, 0.42), seed * 11 + i, i % 2 === 1, 4);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.399 + seed;
    S.crystal([Math.cos(a) * 0.95, -0.04, Math.sin(a) * 0.95], [Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8], rng.range(0.4, 0.95), 0.14, iceTone, { sides: 5, bands: 1, seed: seed + i, tip: 0xf2fbff });
  }
  S.mound(0, 0, 1.45, 0.3, SNOWS, { seed, rings: 3, sides: 11 });
  return partsOf(S, G);
}

/** A low ledge of frozen rock, undercut, a lip of snow along it and a row of icicles let down in front: thick ones and thin, a drop of light in the tip of each. */
export function buildIcicleRow(seed) {
  const S = new Cutter();
  const G = new Cutter();
  const stone = [0x74808e, 0x667482, 0x8492a0, 0x5c6878];
  for (let k = 0; k < 8; k++) {
    const x = -2.2 + k * 0.63 + (hash3(k, seed, 1, 42) - 0.5) * 0.2;
    const end = Math.min(1, Math.min(k + 1, 8 - k) * 0.42);
    const c = stone[(k + seed) % 4];
    S.lump([x, 0.42 * end, -0.5 - hash3(k, seed, 2, 42) * 0.12], [0.46, 0.66 * end + 0.1, 0.4], (up) => (up > 0.6 ? SNOWS[k % 4] : c), { n: 10, seed: seed * 9 + k, under: 0.75 });
    S.lump([x + 0.1, 1.24, -0.3], [0.48, 0.32, 0.42], (up) => (up > 0.55 ? SNOWS[(k + 1) % 4] : shade(c, 1.08)), { n: 10, seed: seed * 11 + k, under: 0.7, foot: 0.7 });
    if (k % 2) S.lump([x - 0.2, 0.06, 0.02 + hash3(k, seed, 3, 42) * 0.2], [0.17, 0.13, 0.15], stone[(k + 2) % 4], { n: 7, seed: seed + k });
  }
  for (let k = 0; k < 9; k++) S.lump([-2.3 + k * 0.57 + (hash3(k, seed, 1, 41) - 0.5) * 0.2, 1.6, -0.18 + (k % 2) * 0.08], [0.36, 0.11, 0.34], SNOWS[k % 4], { n: 8, seed: seed + k, under: 0.7 });
  for (let k = 0; k < 6; k++) S.mound(-2.2 + k * 0.88, -0.5 + (k % 2) * 0.4, [0.62, 0.5], 0.16, SNOWS, { seed: seed + k, rings: 1, sides: 7 });
  for (let x = 0; x < 26; x++) {
    if (hash3(x, seed, 1, 4) < 0.16) continue;
    const len = 0.22 + hash3(x, seed, 2, 4) ** 1.6 * 1;
    const r = 0.045 + len * 0.055;
    const px = -2.38 + x * 0.19;
    const pz = 0.06 + (hash3(x, seed, 3, 4) - 0.5) * 0.14;
    const tip = S.crystal([px, 1.56, pz], [0.02, -1, 0.01], len, r, (t) => mix(0xcfeaff, 0x86c6f2, t), { sides: 5, bands: 2, shoulder: 0.45, neck: 0.7, seed: seed + x, foot: 1, tip: 0xe8f8ff });
    if (len > 0.5) G.add(tip[0], tip[2], tip[1] - 0.01, tip[1] + 0.05, 0.028, 0.028, 0xf4fcff, { foot: 1 });
  }
  return partsOf(S, G);
}

/* ------------------------------ rocks & drifts ---------------------------- */

/** A snow-capped rock, or with `big` an outcrop: blue-grey faceted stone under a crust of snow, ice at its edge. */
export function buildSnowRock(seed, big = false) {
  const rng = new RNG(seed * 17 + 2);
  const rx = rng.range(3.5, big ? 7.5 : 5.2);
  const rz = rng.range(3.5, big ? 7.5 : 5.2);
  const ry = rng.range(2.6, big ? 6 : 3.8);
  return fieldRock(seed, big, 'snow', rx * 0.25 + 0.06, rz * 0.25 + 0.06, ry * 0.225 + 0.05);
}

/** A snowdrift, in the snowfield's own white. */
export const buildSnowMound = (seed) => buildDrift(seed, [0xd2e2f6, 0xd8e6f8, 0xcddef4, 0xdeebfa]);

/** A way-cairn: flat stones laid one on another, no two alike, each set across the joint below, a cap of snow on the last and small stones chocking the foot. */
export function buildCairn(seed) {
  const S = new Cutter();
  const stone = [0x74808e, 0x8b98a6, 0x667482, 0x9aa6b2, 0x7e7f86];
  let y = 0;
  for (let k = 0; k < 7; k++) {
    const w = 0.66 - k * 0.075;
    const h = 0.25 - k * 0.008;
    const a = hash3(k, seed, 1, 5) * 6.283;
    const c = stone[(k * 2 + seed) % 5];
    S.lump([Math.cos(a) * 0.05, y + h * 0.42, Math.sin(a) * 0.05], [w, h * 0.62, w * 0.82], (up) => (up > 0.6 ? shade(c, 1.12) : c), { n: 9, seed: seed * 10 + k, turn: a, under: 0.8, foot: 0.7 });
    if (k < 5) for (let q = 0; q < 2; q++) {
      const b = a + 2 + q * 2.6;
      S.lump([Math.cos(b) * w * 0.86, y + h * 0.74, Math.sin(b) * w * 0.7], [0.13, 0.055, 0.11], SNOWS[q], { n: 6, seed: seed + k + q });
    }
    y += h * 0.93;
  }
  S.lump([0, y + 0.02, 0], [0.24, 0.12, 0.22], (up) => (up > 0 ? 0xf6faff : 0xd6e4f4), { n: 8, seed, under: 0.7 });
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + seed;
    S.lump([Math.cos(a) * 0.74, 0.04, Math.sin(a) * 0.66], [0.15, 0.11, 0.13], k % 3 ? stone[(k + seed) % 5] : SNOWS[1], { n: 7, seed: seed + k * 3 });
  }
  return partsOf(S);
}

/** A snowman: three rolled balls, coal eyes and buttons, a carrot, twig arms with fingers, a knitted scarf and a battered hat with a sprig in its band. */
export function buildSnowman(seed) {
  const S = new Cutter();
  const snow = (t, j) => mix(0xd4e2f4, 0xfafdff, Math.min(1, 0.35 + t * 0.7 + (j % 3) * 0.06));
  S.ball([0, 0.52, 0], [0.66, 0.6, 0.66], snow, { rows: 6, sides: 10, seed });
  S.ball([0, 1.44, 0], [0.5, 0.48, 0.5], snow, { rows: 6, sides: 9, seed: seed + 1 });
  S.ball([0, 2.28, 0], [0.4, 0.4, 0.4], snow, { rows: 6, sides: 9, seed: seed + 2 });
  S.mound(0, 0, 0.92, 0.16, SNOWS, { seed, rings: 2, sides: 10, shape: (t) => 1 - t * 0.6 });
  // Face.
  for (const s of [-1, 1]) S.lump([s * 0.145, 2.38, 0.365], [0.05, 0.055, 0.04], 0x1c1d22, { n: 6, seed: seed + s, under: 1 });
  S.crystal([0, 2.27, 0.36], [0.06, -0.06, 1], 0.36, 0.062, (t) => mix(0xff7a1e, 0xffa04a, t), { sides: 6, bands: 2, seed, shoulder: 0.5, neck: 0.7, foot: 0.9 });
  for (let k = 0; k < 5; k++) {
    const a = (k - 2) * 0.27;
    S.lump([Math.sin(a) * 0.38, 2.1 - Math.cos(a) * 0.04 + Math.abs(k - 2) * 0.022, Math.cos(a) * 0.36], [0.026, 0.026, 0.022], 0x1c1d22, { n: 5, seed: k, under: 1 });
  }
  for (let k = 0; k < 3; k++) S.lump([0, 1.66 - k * 0.2, 0.44 + (k === 1 ? 0.055 : k * 0.02)], [0.045, 0.045, 0.035], 0x24252c, { n: 6, seed: k + 3, under: 1 });
  // Scarf: a thick turn round the neck and two fringed ends, one blown aside.
  const wool = (t, up, k) => (k % 2 ? 0xb8362a : 0xd9543e);
  S.tube(Array.from({ length: 11 }, (_, k) => [Math.cos(k * 0.6283) * 0.36, 1.92 + Math.sin(k * 0.6283 * 2) * 0.02, Math.sin(k * 0.6283) * 0.36]), 0.095, wool, { sides: 6, seed });
  for (const [x, z, dx, l] of [[0.2, 0.36, 0.05, 0.62], [0.32, 0.28, 0.22, 0.46]]) {
    S.beam([x, 1.92, z], [x + dx, 1.92 - l, z + 0.14], 0.15, 0.05, (t) => (Math.floor(t * 5) % 2 ? 0xf0dcc0 : 0xc8402f), { up: [0, 0, 1], seed, grain: 1, step: 0.13 });
    for (let k = 0; k < 4; k++) S.add(x + dx - 0.055 + k * 0.037, z + 0.14, 1.85 - l, 1.94 - l, 0.022, 0.022, 0xf0dcc0, { foot: 0.9 });
  }
  // Hat.
  const felt = (t, up) => (up > 0.5 ? 0x4a4a58 : 0x33333f);
  S.tube([[0, 2.6, 0], [0, 2.66, 0]], 0.42, felt, { sides: 10, cap: 0x3c3c49, rough: 0.05 });
  S.tube([[0, 2.66, 0], [0, 2.78, 0], [0.01, 2.95, 0], [0.03, 3.18, -0.01]], (t) => 0.265 + t * 0.02, (t, up, k) => (k === 0 ? 0xc8402f : 0x33333f), { sides: 10, cap: 0x44444f, rough: 0.05 });
  for (let k = 0; k < 3; k++) S.leaf({ at: [0.2, 2.72, 0.2], yaw: 0.5 + k * 0.5, up: 1.2 - k * 0.3, down: 0.6, len: 0.2, w: [0.06, 0.07, 0.03], color: 0x3f8a4a });
  S.lump([0.24, 2.74, 0.21], [0.035, 0.035, 0.035], 0xe8402f, { n: 6, seed: 5, under: 1 });
  S.mound(0, 0, 0.36, 0.06, SNOWS, { seed: seed + 4, rings: 1, sides: 8, y: 2.66 });
  // Arms.
  for (const s of [-1, 1]) {
    const pts = arc([s * 0.42, 1.52, 0], [s * 0.8, 1.7, 0.06], [s * 1.12, 2.08 + s * 0.05, 0.02], 4);
    S.tube(pts, (t) => 0.042 - t * 0.016, (t, up) => (up > 0 ? 0x7a5638 : 0x553821), { sides: 5, seed, rough: 0.3 });
    for (const [q, l] of [[0.55, 0.24], [1.1, 0.27], [1.75, 0.2]]) S.prism(pts[4], [Math.cos(q) * s, Math.sin(q), 0.2], l, 0.024, 0x6a4a30, { sides: 4, tip: 0x8a6644 });
    S.prism(pts[2], [s * 0.4, 1, -0.3], 0.2, 0.022, 0x6a4a30, { sides: 4 });
  }
  return partsOf(S);
}

/** An igloo: courses of cut snow blocks leaning in to a key block, a passage of the same before the door, blue shade in the joints and firelight inside. */
export function buildIgloo(seed) {
  const S = new Cutter();
  const G = new Cutter();
  const R = 1.75;
  const at = (a, e, r) => [Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r];
  // The dark behind the joints.
  S.ball([0, 0, 0], R - 0.1, 0x7fa4c8, { rows: 10, sides: 14, seed: 0, rough: 0, foot: 1, from: 5 });
  const rows = 6;
  const block = (a0, a1, e0, e1, c, r = R) => {
    const g = 0.022;
    const q = [[a0 + g / Math.max(0.25, Math.cos(e0)), e0 + g], [a1 - g / Math.max(0.25, Math.cos(e0)), e0 + g], [a1 - g / Math.max(0.25, Math.cos(e1)), e1 - g], [a0 + g / Math.max(0.25, Math.cos(e1)), e1 - g]];
    const base = q.map(([a, e]) => at(a, e, r - 0.12));
    const top = q.map(([a, e]) => at(a + (((a0 + a1) / 2 - a) * 0.12), e + ((e0 + e1) / 2 - e) * 0.16, r));
    const out = at((a0 + a1) / 2, (e0 + e1) / 2, 1);
    S.flat(top, out, c);
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      const m = [0, 1, 2].map((i) => (top[k][i] + top[j][i]) / 2 - (top[0][i] + top[1][i] + top[2][i] + top[3][i]) / 4);
      S.flat([base[k], base[j], top[j], top[k]], m, k === 2 ? 0xffffff : 0xbcd4ec);
    }
  };
  for (let k = 0; k < rows; k++) {
    const e0 = (k / rows) * 1.4;
    const e1 = ((k + 1) / rows) * 1.4;
    const n = Math.max(6, Math.round(Math.cos((e0 + e1) / 2) * 17));
    for (let j = 0; j < n; j++) {
      const a0 = ((j + (k % 2) * 0.5) / n) * 6.283;
      const a1 = a0 + 6.283 / n;
      const m = (a0 + a1) / 2;
      const door = Math.cos(m - 1.5708) * Math.cos(e0) * R;
      if (door > 0 && Math.abs(Math.cos(m)) * Math.cos(e0) * R < 0.7 && Math.sin(e0) * R < 0.72 && Math.sin(m) > 0) continue;
      block(a0, a1, e0, e1, SNOWS[Math.floor(hash3(k, j, seed, 4) * 4)]);
    }
  }
  S.mound(0, 0, 0.42, 0.1, SNOWS, { seed, rings: 1, sides: 7, y: R - 0.07, hem: 0.02 });
  // The passage: three rings of wedge blocks.
  const wedge = 5;
  for (let q = 0; q < 4; q++) {
    const z0 = 1.12 + q * 0.47;
    const z1 = z0 + 0.45;
    const lip = q === 3 ? 0.05 : 0;
    for (let j = 0; j < wedge; j++) {
      const a0 = (j / wedge) * Math.PI + 0.025;
      const a1 = ((j + 1) / wedge) * Math.PI - 0.025;
      const p = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r * 1.02, z];
      const o = p((a0 + a1) / 2, 1, 0);
      const ro = 0.86 + lip;
      const c = SNOWS[Math.floor(hash3(q, j, seed + 3, 4) * 4)];
      S.flat([p(a0, ro, z0), p(a1, ro, z0), p(a1, ro, z1), p(a0, ro, z1)], o, c);
      S.flat([p(a0, 0.5, z0), p(a1, 0.5, z0), p(a1, 0.5, z1), p(a0, 0.5, z1)], [-o[0], -o[1], 0], 0x86a6c6);
      S.flat([p(a0, 0.5, z1), p(a1, 0.5, z1), p(a1, ro, z1), p(a0, ro, z1)], [0, 0, 1], q === 3 ? 0xf4f9ff : 0xb0cae4);
      S.flat([p(a0, ro, z0), p(a0, ro, z1), p(a0, ro - 0.1, z1), p(a0, ro - 0.1, z0)], [Math.sin(a0), -Math.cos(a0), 0], 0xbcd4ec);
      S.flat([p(a1, ro, z0), p(a1, ro, z1), p(a1, ro - 0.1, z1), p(a1, ro - 0.1, z0)], [-Math.sin(a1), Math.cos(a1), 0], 0xbcd4ec);
    }
    S.tube([[0, 0, z0 - 0.03], [0, 0, z1 - 0.02]], 0.8, 0x7fa4c8, { sides: 12, rough: 0, seed: 0 });
  }
  // The way in: dark, with the fire's light far back in it, a fur on the floor.
  S.flat([[-0.5, 0, 1.5], [0.5, 0, 1.5], [0.42, 0.34, 1.5], [0, 0.52, 1.5], [-0.42, 0.34, 1.5]], [0, 0, 1], 0x232c3c);
  G.flat([[-0.3, 0.01, 1.52], [0.3, 0.01, 1.52], [0.2, 0.2, 1.52], [0, 0.3, 1.52], [-0.2, 0.2, 1.52]], [0, 0, 1], 0xff9a3a);
  G.flat([[-0.15, 0.01, 1.53], [0.15, 0.01, 1.53], [0.06, 0.14, 1.53], [-0.07, 0.13, 1.53]], [0, 0, 1], 0xffd888);
  S.slab(outline(0, 2.55, [0.42, 0.62], 9, seed, 0.3), 0, 0.03, 0x8a6a4c, 0x5f4632, { bevel: 0.015 });
  // Snow banked against the foot, and the shovel left in it.
  for (let k = 0; k < 9; k++) {
    const a = 1.5708 + 0.75 + (k / 8) * (6.283 - 1.5);
    S.mound(Math.cos(a) * 1.72, Math.sin(a) * 1.72, [0.42, 0.42], 0.2, SNOWS, { seed: seed + k, rings: 1, sides: 6 });
  }
  S.beam([1.32, 0, 1.52], [1.42, 1.05, 1.44], 0.05, 0.05, 0x7a5638, { seed, grain: 1 });
  S.slab([[-0.13, -0.02], [0.13, -0.02], [0.13, 0.02], [-0.13, 0.02]], 0, 0.3, 0xa8b4c0, 0x8c98a6, { place: ([x, y, z]) => [1.32 + x, y - 0.02, 1.52 + z] });
  return partsOf(S, G);
}

/* ------------------------------ bones & nest ------------------------------ */

/** What the cold left of something great: a spine and its ribs standing out of the snow, snow lying along every one. */
export function buildRibCage(seed) {
  const S = new Cutter();
  ribCage(S, seed, { bone: BONES.fresh, half: 2.6, tall: 2.5, wide: 1.12, y: 0.26, lying: (k) => SNOWS[k % 4] });
  for (let k = 0; k < 5; k++) S.mound(-2.1 + k * 1.05, (hash3(k, seed, 1, 6) - 0.5) * 0.7, [0.8, 0.5], 0.22, SNOWS, { seed: seed + k, rings: 2, sides: 8 });
  return partsOf(S);
}

/** A mammoth's tusk standing out of the ice: ringed, stained dark at the root, split near the point, snow in the crook of it. */
export function buildTusk(seed) {
  const S = new Cutter();
  const pts = Array.from({ length: 13 }, (_, k) => {
    const t = k / 12;
    return [(-1 + Math.sin(t * 1.7) * 14) * 0.125, -0.1 + t * 3.85, Math.sin(t * 2.2) * 0.12];
  });
  const r = (t) => 0.3 * (1 - t * 0.9) + 0.012;
  S.tube(pts, r, (t, up, k, j) => {
    const c = t < 0.22 ? mix(0x8a7250, 0xc9b88e, t / 0.22) : mix(0xd8c9a4, 0xf6efdc, (t - 0.22) * 1.2);
    return shade(c, (k % 3 === 0 ? 0.88 : 1.02) * (j === 2 ? 0.9 : 1));
  }, { sides: 7, seed, rough: 0.08, foot: 0.86, capB: 0xfaf4e4 });
  // Rings of growth, and a split.
  for (const k of [2, 4, 5]) S.tube([pts[k], lerp3(pts[k], pts[k + 1], 0.22)], r(k / 12) * 1.07, 0xb8a47c, { sides: 7, seed, rough: 0.05 });
  S.lying(pts.slice(8), (t) => r(0.66 + t * 0.34), (k) => SNOWS[k % 4], { thick: 0.035, seed, gap: 0.2 });
  S.mound(-0.12, 0, 0.72, 0.28, SNOWS, { seed, rings: 2, sides: 9 });
  for (let k = 0; k < 4; k++) S.lump([-0.12 + Math.cos(k * 1.7 + seed) * 0.5, 0.08, Math.sin(k * 1.7 + seed) * 0.45], [0.14, 0.12, 0.12], ICE_CUT.hi, { n: 6, seed: seed + k });
  return partsOf(S);
}

/** A yeti's nest: a bowl trodden in the snow and lined with torn fur and fir, walled with blades of ice, the bones of old meals in it. */
export function buildYetiNest(seed) {
  const rng = new RNG(seed * 61 + 5);
  const S = new Cutter();
  const G = new Cutter();
  const rings = [0, 0.9, 1.7, 2.35, 2.85, 3.25, 3.75];
  const high = [0.3, 0.28, 0.34, 0.66, 0.98, 0.72, -0.05];
  const sides = 22;
  const at = (k, j) => {
    const q = j % sides;
    const a = ((q + (hash3(k, q, seed, 5) - 0.5) * 0.5) / sides) * 6.283;
    const r = rings[k] * (1 + (hash3(k, q, seed, 6) - 0.5) * 0.07);
    return [Math.cos(a) * r, high[k] * (k === 6 ? 1 : 0.86 + hash3(k, q, seed, 7) * 0.28), Math.sin(a) * r];
  };
  const fur = [0xdcecf8, 0xb4d0e6, 0xf2f9ff, 0x9bbbd6];
  S.sheet(sides, 6, (i, k) => at(k, i), (i, k) => (k < 3 ? fur[Math.floor(hash3(i, k, seed, 8) * 4)] : k === 3 ? 0xe4eef8 : SNOWS[Math.floor(hash3(i, k, seed, 9) * 4)]));
  // Tufts of fur trodden into the bowl, and fir boughs under them.
  for (let k = 0; k < 46; k++) {
    const a = k * 2.399;
    const r = Math.sqrt(k / 46) * 2.35;
    const y = r < 1.7 ? 0.29 : 0.32 + (r - 1.7) * 0.5;
    const c = k % 6 === 5 ? 0x4a7a5c : fur[k % 4];
    for (let q = 0; q < 3; q++) S.leaf({ at: [Math.cos(a) * r, y, Math.sin(a) * r], yaw: a * 2 + q * 2.1, up: 0.75, down: -0.4, len: rng.range(0.26, 0.42), w: [0.09, 0.1, 0.05], color: fade(shade(c, 0.86), c), point: true });
  }
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * 6.283 + rng.range(-0.12, 0.12);
    const rad = 2.82 + rng.range(-0.15, 0.2);
    iceBlade(S, G, [Math.cos(a) * rad, 0.4, Math.sin(a) * rad], [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], rng.range(0.9, 2.1), rng.range(0.17, 0.3), seed * 5 + i, i % 3 === 0, 2);
    if (i % 2) S.crystal([Math.cos(a + 0.14) * (rad + 0.1), 0.45, Math.sin(a + 0.14) * (rad + 0.1)], [Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9], 0.62, 0.11, iceTone, { sides: 5, bands: 1, seed: i, tip: 0xf2fbff });
  }
  for (let i = 0; i < 6; i++) {
    const a = rng.range(0, 6.283);
    const rad = rng.range(0.5, 1.6);
    const b = rng.range(0, 6.283);
    const l = rng.range(0.35, 0.55);
    const c = [Math.cos(a) * rad, 0.42, Math.sin(a) * rad];
    longBone(S, [c[0] - Math.cos(b) * l, 0.38, c[2] - Math.sin(b) * l], [c[0] + Math.cos(b) * l, 0.46, c[2] + Math.sin(b) * l], 0.075, { seed: seed + i });
  }
  skull(S, [0.7, 0.62, 0.9], 0.3, 0.6, { seed, horns: 0x6a5a44, pitch: -0.1 });
  skull(S, [-1.15, 0.58, -0.3], 0.24, -1.1, { seed: seed + 1, jaw: false });
  return partsOf(S, G);
}

/** Felled logs left to the frost: barked, ring-ended, a branch stub or two, snow lying thick along them and icicles let down where they overhang. */
export function buildFrozenLogs(seed) {
  const S = new Cutter();
  const bark = [0x6a5240, 0x5a4535, 0x7a6250, 0x4c3a2c];
  for (let i = 0; i < 3; i++) {
    const z = -0.62 + i * 0.875 * 0.82;
    const len = 3.1 + hash3(i, seed, 1, 3) * 1.6;
    const x0 = -2.3 + hash3(i, seed, 2, 3) * 0.4;
    const r = 0.33 + hash3(i, seed, 4, 3) * 0.05;
    const yaw = (hash3(i, seed, 5, 3) - 0.5) * 0.08;
    const pts = Array.from({ length: 8 }, (_, k) => [x0 + (k / 7) * len, r * 0.86, z + (k / 7) * len * yaw]);
    S.tube(pts, (t) => r * (1.03 - t * 0.12), (t, up, k, j) => bark[Math.floor(hash3(k, j, seed + i, 9) * 4)], { sides: 9, seed: seed + i, rough: 0.09, foot: 0.7 });
    S.rings(pts[0], [-1, 0, 0], r * 0.99, { wood: 0xc99c68, bark: 0x4c3a2c, seed: seed + i });
    S.rings(pts[7], [1, 0, 0], r * 0.88, { wood: 0xc99c68, bark: 0x4c3a2c, seed: seed + i + 3 });
    S.lying(pts, (t) => r * (1.03 - t * 0.12), (k) => SNOWS[(k + i) % 4], { thick: 0.09, seed: seed + i, gap: 0.14 });
    const q = pts[2 + i];
    S.tube([q, [q[0] + 0.1, q[1] + 0.2, q[2] + 0.36], [q[0] + 0.16, q[1] + 0.34, q[2] + 0.5]], (t) => 0.09 - t * 0.03, bark[1], { sides: 5, seed, capB: 0xc99c68 });
    for (let k = 0; k < 4; k++) {
      const p = pts[1 + k];
      const s = k % 2 ? 1 : -1;
      if (hash3(k, i, seed, 10) > 0.35) S.prism([p[0] + 0.2, p[1] + r * 0.32, p[2] + s * r * 0.98], [0, -1, 0], 0.16 + hash3(k, i, seed, 11) * 0.16, 0.03, 0xbfe4fc, { sides: 4, shoulder: 0.2, tip: 0xffffff });
    }
  }
  for (let k = 0; k < 4; k++) S.mound(-1.7 + k * 1.1, -0.75 + (k % 2) * 1.6, [0.55, 0.3], 0.14, SNOWS, { seed: seed + k, rings: 1, sides: 7 });
  return partsOf(S);
}

/** A windbreak: pointed stakes driven in side by side, lashed to two rails, a hide laced over part of it and snow drifted against its foot. */
export function buildWindbreak(seed) {
  const S = new Cutter();
  const wood = [0x6e5440, 0x5e4635, 0x7e624a];
  for (let i = 0; i < 9; i++) {
    const x = -1.95 + i * 0.49;
    const h = 1.72 + hash3(i, seed, 1, 3) * 0.7;
    const lean = (hash3(i, seed, 2, 3) - 0.5) * 0.12;
    const r = 0.1 + hash3(i, seed, 3, 3) * 0.03;
    const c = wood[i % 3];
    S.tube([[x, -0.06, 0], [x + lean * 0.4, h * 0.4, 0], [x + lean, h, 0]], (t) => r * (1.05 - t * 0.16), (t, up, k, j) => shade(c, j % 2 ? 0.88 : 1.06), { sides: 6, seed: seed + i, rough: 0.14, foot: 0.9, cap: 0xc09468 });
    S.prism([x + lean, h - 0.01, 0], [lean * 0.4, 1, 0], 0.26, r * 0.92, 0xc09468, { sides: 6, shoulder: 0.05, neck: 1, tip: 0xe0bc8c, foot: 0.95 });
    if (i % 2) S.lump([x + lean * 0.9, h + 0.09, 0.02], [0.09, 0.05, 0.08], SNOWS[i % 4], { n: 6, seed: i });
  }
  for (const y of [0.72, 1.42]) {
    const pts = [[-2.12, y - 0.02, 0.14], [-0.7, y + 0.03, 0.16], [0.7, y - 0.02, 0.15], [2.12, y + 0.05, 0.14]];
    S.tube(pts, 0.065, (t, up) => (up > 0 ? 0x86694e : 0x5a4434), { sides: 6, seed, cap: 0xc09468 });
    S.lying(Array.from({ length: 9 }, (_, k) => lerp3([-2.1, y, 0.14], [2.1, y + 0.03, 0.15], k / 8)), 0.066, (k) => SNOWS[k % 4], { thick: 0.045, seed: seed + y * 10, gap: 0.3 });
    for (let i = 0; i < 9; i += 2) {
      const x = -1.95 + i * 0.49;
      for (const d of [-0.035, 0.035]) S.tube([[x + d - 0.09, y + 0.11, 0.1], [x + d, y + 0.02, 0.235], [x + d + 0.09, y - 0.1, 0.1]], 0.02, 0xd8c49a, { sides: 4, seed });
    }
  }
  // The hide, laced at its corners.
  const hide = (i, j) => [-1.5 + i * 0.36, 1.5 - j * 0.33 + Math.sin(i * 1.1 + seed) * 0.05 - (j === 3 ? hash3(i, seed, 4, 3) * 0.16 : 0), 0.24 + Math.sin(i * 1.9 + j) * 0.03];
  S.sheet(4, 3, hide, (i, j) => [0x9a7654, 0x8a6848, 0xa88664][Math.floor(hash3(i, j, seed, 12) * 3)], { out: [0, 0, 1], both: true });
  for (const [i, j] of [[0, 0], [2, 0], [4, 0], [0, 2], [4, 2]]) {
    const p = hide(i, j);
    S.add(p[0], p[2] + 0.01, p[1] - 0.05, p[1] + 0.05, 0.035, 0.03, 0xe8d8b0, { yaw: 0.6, foot: 1 });
  }
  for (let k = 0; k < 6; k++) S.mound(-1.8 + k * 0.72, -0.12 + (k % 2) * 0.16, [0.6, 0.44], 0.24 + hash3(k, seed, 5, 3) * 0.14, SNOWS, { seed: seed + k, rings: 2, sides: 8 });
  return partsOf(S);
}

/** A floe: a thick plate of ice with a broken edge, blue in its depth and in its cracks, a smaller plate riding up on it, snow blown over. */
export function buildIceFloe(seed, r = 7) {
  const S = new Cutter();
  const R = r * 0.125;
  const n = 10;
  const edge = outline(0, 0, R * 1.04, n, seed, 0.3);
  S.slab(edge, -0.12, 0.12, 0xc4e6fa, (k) => (k % 2 ? 0x7fbdea : 0x98cef2), { bevel: 0.035 });
  // Its top in plates of slightly different ice.
  for (let k = 0; k < n; k++) {
    const a = edge[k];
    const b = edge[(k + 1) % n];
    const c = [0xd4eefc, 0xb8def6, 0xc8e8fb, 0xe2f5ff][Math.floor(hash3(k, seed, 1, 9) * 4)];
    S.flat([[0, 0.124, 0], [a[0] * 0.9, 0.124, a[1] * 0.9], [b[0] * 0.9, 0.124, b[1] * 0.9]], [0, 1, 0], c);
  }
  // Cracks.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    let p = [Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86];
    for (let q = 0; q < 4; q++) {
      const b = a + Math.PI + (hash3(k, q, seed, 10) - 0.5) * 1.5;
      const e = [p[0] + Math.cos(b) * R * 0.26, p[1] + Math.sin(b) * R * 0.26];
      const w = 0.018 * (1 - q * 0.2);
      const s = [-Math.sin(b) * w, Math.cos(b) * w];
      S.flat([[p[0] - s[0], 0.129, p[1] - s[1]], [p[0] + s[0], 0.129, p[1] + s[1]], [e[0] + s[0], 0.129, e[1] + s[1]], [e[0] - s[0], 0.129, e[1] - s[1]]], [0, 1, 0], q % 2 ? 0x4f97d4 : 0x6fb2e6);
      p = e;
    }
  }
  const a = seed * 2.1;
  const t = 0.34;
  S.slab(outline(0, 0, R * 0.42, 7, seed + 5, 0.4), 0, 0.09, 0xe6f7ff, 0x8cc8f0, { bevel: 0.02, under: 0x5c9ed4, place: ([x, y, z]) => [Math.cos(a) * R * 0.42 + x * Math.cos(t) - y * Math.sin(t), 0.2 + x * Math.sin(t) + y, Math.sin(a) * R * 0.42 + z] });
  for (let k = 0; k < 4; k++) {
    const b = a + 1.4 + k * 1.25;
    S.mound(Math.cos(b) * R * 0.52, Math.sin(b) * R * 0.52, R * (0.18 + hash3(k, seed, 2, 9) * 0.14), 0.07, SNOWS, { seed: seed + k, rings: 1, sides: 7, y: 0.125, hem: 0 });
  }
  return partsOf(S);
}

/** A round hole cut through the ice: dark water in a well of blue ice, a lip of sawn and broken pieces, the slush and shavings thrown out round it. */
export function buildIceHole(seed = 1) {
  const S = new Cutter();
  const n = 14;
  const ring = (r, y, rough = 0.06, salt = 0) => Array.from({ length: n }, (_, k) => {
    const a = (k / n) * 6.283;
    const w = r * (1 - rough / 2 + hash3(k, seed, salt, 21) * rough);
    return [Math.cos(a) * w, y, Math.sin(a) * w];
  });
  const W = ring(0.84, 0.035, 0.05, 1);
  S.flat(W, [0, 1, 0], 0x0c3352);
  // Light on the water: long broken glints.
  for (let k = 0; k < 7; k++) {
    const a = hash3(k, seed, 2, 22) * 6.283;
    const r = hash3(k, seed, 3, 22) * 0.55;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const w = 0.08 + hash3(k, seed, 4, 22) * 0.12;
    S.flat([[x - w, 0.04, z - 0.018], [x + w, 0.04, z - 0.026], [x + w * 1.2, 0.04, z + 0.02], [x - w * 0.8, 0.04, z + 0.026]], [0, 1, 0], k % 3 ? 0x2f78ae : 0x7fc0e8);
  }
  const lip = ring(0.86, 0.19, 0.05, 1);
  const out = ring(1.06, 0.2, 0.12, 2);
  const slush = ring(1.26, 0.1, 0.12, 3);
  const hem = ring(1.5, -0.03, 0.18, 4);
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    const mid = [(W[k][0] + W[j][0]) / 2, 0, (W[k][2] + W[j][2]) / 2];
    S.flat([W[k], W[j], lip[j], lip[k]], [-mid[0], 0, -mid[2]], k % 2 ? 0x4f97d4 : 0x66acdf, [0.7, 0.7, 1.1, 1.1]);
    S.flat([lip[k], lip[j], out[j], out[k]], [0, 1, 0], [0xcfecfd, 0xb4dcf6, 0xe4f6ff][k % 3]);
    S.flat([out[k], out[j], slush[j], slush[k]], [mid[0], 1.6, mid[2]], SNOWS[k % 4]);
    S.flat([slush[k], slush[j], hem[j], hem[k]], [mid[0], 4, mid[2]], SNOWS[(k + 2) % 4]);
  }
  // Broken plates standing in the lip, and the blocks that were sawn out.
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + hash3(k, seed, 5, 27) * 0.5;
    S.lump([Math.cos(a) * 0.99, 0.21, Math.sin(a) * 0.99], [0.15, 0.1 + hash3(k, seed, 6, 27) * 0.08, 0.1], (up) => (up > 0.4 ? 0xe8f8ff : 0x8fcaf0), { n: 7, seed: seed + k, turn: a });
  }
  for (let k = 0; k < 4; k++) {
    const a = seed + k * 1.6;
    const c = [Math.cos(a) * 1.3, 0.05, Math.sin(a) * 1.3];
    const q = a * 2.3;
    const s = 0.14 + (k % 2) * 0.04;
    S.slab([[-s, -s * 0.8], [s, -s * 0.8], [s, s * 0.8], [-s, s * 0.8]], 0, 0.23, 0xe2f5ff, (i) => (i % 2 ? 0x8fcaf0 : 0xa8d8f6), { bevel: 0.02, place: ([x, y, z]) => [c[0] + x * Math.cos(q) - z * Math.sin(q), c[1] + y + x * (k % 2 ? 0.35 : 0), c[2] + x * Math.sin(q) + z * Math.cos(q)] });
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 2.399 + seed;
    const r = 1.16 + hash3(k, seed, 7, 28) * 0.26;
    S.lump([Math.cos(a) * r, 0.09, Math.sin(a) * r], [0.09, 0.06, 0.08], SNOWS[k % 4], { n: 6, seed: k });
  }
  return partsOf(S);
}

export function buildArcticModels() {
  return {
    frostPines: [buildFrostPine(1, 5, 6), buildFrostPine(2, 6, 7), buildFrostPine(3, 4, 5), buildFrostPine(4, 7, 7)],
    deadTrees: [1, 2, 3].map((s) => buildDeadTree(s)),
    frostBushes: [1, 2, 3].map((s) => buildFrostBush(s)),
    frostFlowers: [1, 2, 3].map((s) => buildFrostFlower(s)),
    iceClusters: [1, 2, 3, 4].map((s) => buildIceCluster(s, s === 4 ? 1.3 : 1)),
    iceSpires: [1, 2, 3].map((s) => buildIceSpire(s)),
    icicleRows: [1, 2].map((s) => buildIcicleRow(s)),
    snowRocks: [1, 2, 3].map((s) => buildSnowRock(s)),
    snowBoulders: [1, 2].map((s) => buildSnowRock(s + 10, true)),
    snowMounds: [1, 2, 3, 4].map((s) => buildSnowMound(s)),
    cairn: [1, 2].map((s) => buildCairn(s)),
    snowman: [1, 2].map((s) => buildSnowman(s)),
    igloo: [1, 2].map((s) => buildIgloo(s)),
    ribCage: [1, 2].map((s) => buildRibCage(s)),
    tusks: [1, 2].map((s) => buildTusk(s)),
    yetiNest: [1, 2].map((s) => buildYetiNest(s)),
    frozenLogs: [1, 2].map((s) => buildFrozenLogs(s)),
    windbreak: [1].map((s) => buildWindbreak(s)),
    floes: [buildIceFloe(1, 5), buildIceFloe(2, 8)],
    iceHoles: [buildIceHole(1), buildIceHole(2)],
  };
}

