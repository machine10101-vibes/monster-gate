import { VoxelModel, RNG, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { bundle, smooth, J } from './models.js';
import { Sprout, fade, join } from './plantKit.js';
import * as K from './treeKit.js';
import { fieldRock } from './rockSculpt.js';
import { buildDrift } from './driftModel.js';

/** Props for the four Arctic tiles: frosted pines, ice, drifts, igloos, bones and the yeti nest. */

const SNOW = [0xf4f8ff, 0xe8f0fa, 0xdce8f6, 0xffffff];
const ICE = [0xa9dcff, 0xcdeeff, 0x7fc4f0, 0xe6f9ff];
const ICE_DEEP = 0x4f8fc8;
const FROST_G = [0x1c5a45, 0x24684f, 0x1d4f48, 0x2a7456];
const snowCol = (x, y, z, s = 0) => jitter(SNOW[Math.floor(hash3(x, y, z, 700 + s) * SNOW.length)], 0.025, hash3(x, y, z, 701 + s));
const iceCol = (x, y, z, t = 0.5, s = 0) => jitter(t > 0.8 ? ICE[3] : t > 0.45 ? ICE[1] : hash3(x, y, z, 710 + s) > 0.5 ? ICE[0] : ICE[2], 0.03, hash3(x, y, z, 711 + s));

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

export function buildIceCluster(seed, scale = 1) {
  const rng = new RNG(seed * 29 + 11);
  const M = new VoxelModel(26, 34, 26);
  const n = rng.int(4, 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const rad = i === 0 ? 0 : rng.range(2, 6) * scale;
    const bx = 13 + Math.cos(a) * rad;
    const bz = 13 + Math.sin(a) * rad;
    const len = (i === 0 ? rng.range(17, 24) : rng.range(8, 17)) * scale;
    const tilt = i === 0 ? 0.1 : rng.range(0.2, 0.55);
    prism(M, bx, 0, bz, Math.cos(a) * tilt, 1, Math.sin(a) * tilt, len, (i === 0 ? 3.2 : rng.range(1.6, 2.6)) * scale, (x, y, z, t) => iceCol(x, y, z, t, seed));
  }
  blob(M, 13, 0.6, 13, 8, 1.5, 8, (x, y, z) => snowCol(x, y, z, seed), seed, 0.9);
  return bundle([[M, 0.125, 13, 0, 13]]);
}

export function buildIceSpire(seed) {
  const rng = new RNG(seed * 41 + 13);
  const M = new VoxelModel(34, 60, 34);
  prism(M, 17, 0, 17, 0.08, 1, 0.05, 50, 5.4, (x, y, z, t) => iceCol(x, y, z, t * 0.8, seed));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng.range(0, 1);
    prism(M, 17 + Math.cos(a) * 4, 0, 17 + Math.sin(a) * 4, Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4, rng.range(16, 32), rng.range(2.2, 3.4), (x, y, z, t) => iceCol(x, y, z, t, seed + 3));
  }
  for (let y = 4; y < 38; y += 3)
    for (let k = 0; k < 6; k++) {
      const x = 12 + Math.floor(hash3(y, k, seed, 6) * 10);
      const z = 12 + Math.floor(hash3(y, k, seed, 7) * 10);
      if (M.has(x, y, z) && !M.has(x, y, z + 1) && hash3(x, y, z, 9) > 0.6) M.set(x, y, z, ICE_DEEP);
    }
  blob(M, 17, 1, 17, 10, 2, 10, (x, y, z) => snowCol(x, y, z, seed), seed, 0.9);
  return bundle([[M, 0.125, 17, 0, 17]]);
}

export function buildIcicleRow(seed) {
  const M = new VoxelModel(40, 14, 8);
  for (let x = 1; x < 39; x++) {
    if (hash3(x, seed, 1, 4) < 0.28) continue;
    const len = 2 + Math.floor(hash3(x, seed, 2, 4) * 8);
    for (let y = 0; y < len; y++) M.set(x, 13 - y, 4, iceCol(x, y, 4, 1 - y / len, seed), y === len - 1);
  }
  M.box(0, 13, 3, 40, 14, 6, (x, y, z) => snowCol(x, y, z, seed));
  return bundle([[M, 0.125, 20, 0, 4]]);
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
const DRIFT = [0xd2e2f6, 0xd8e6f8, 0xcddef4, 0xdeebfa];
export function buildSnowMound(seed) {
  return buildDrift(seed, (x, y, z, s) => jitter(DRIFT[Math.floor(hash3(x >> 1, y, z >> 1, 702 + s) * DRIFT.length)], 0.012, hash3(x, y, z, 703 + s)));
}

export function buildCairn(seed) {
  const M = new VoxelModel(14, 16, 14);
  let y = 0;
  let r = 5.2;
  while (r > 1.3 && y < 14) {
    const h = 2 + Math.floor(hash3(y, seed, 1, 5) * 2);
    const ox = (hash3(y, seed, 2, 5) - 0.5) * 1.2;
    const oz = (hash3(y, seed, 3, 5) - 0.5) * 1.2;
    blob(M, 7 + ox, y + h / 2, 7 + oz, r, h / 2 + 0.2, r * 0.9, (x, yy, z) => J(mix(0x6f7b8a, 0x9aa8b8, hash3(x, yy, z, seed)), x, yy, z, seed, 0.06), seed + y, 0.2);
    y += h;
    r -= 1.0;
  }
  blob(M, 7, y + 0.2, 7, 2.2, 1, 2.2, (x, yy, z) => snowCol(x, yy, z, seed), seed, 0.5);
  return bundle([[M, 0.125, 7, 0, 7]]);
}

export function buildSnowman(seed) {
  const M = new VoxelModel(20, 34, 20);
  const body = (x, y, z) => snowCol(x, y, z, seed);
  blob(M, 10, 5.5, 10, 6.4, 5.6, 6.4, body, seed, 0.15);
  blob(M, 10, 15, 10, 4.9, 4.6, 4.9, body, seed + 1, 0.15);
  blob(M, 10, 23.5, 10, 3.8, 3.6, 3.8, body, seed + 2, 0.15);
  M.set(9, 24, 14, 0x15161a);
  M.set(11, 24, 14, 0x15161a);
  for (let k = 0; k < 4; k++) M.set(10, 22, 14 + (k < 2 ? k : 1), 0xff7a1a);
  M.set(10, 22, 15, 0xff7a1a);
  M.set(10, 22, 16, 0xff9a3a);
  for (const [dx, y] of [[-1, 21.2], [0, 20.6], [1, 21.2], [2, 22]]) M.set(10 + dx * 1.4, y, 14, 0x15161a);
  M.box(6, 13, 6, 14, 15, 14, (x, y, z) => (Math.hypot(x + 0.5 - 10, z + 0.5 - 10) < 5.2 && Math.hypot(x + 0.5 - 10, z + 0.5 - 10) > 4.1 ? J(0xc8402f, x, y, z, seed, 0.05) : null));
  M.box(12, 11, 13, 14, 15, 15, (x, y, z) => J(0xc8402f, x, y, z, seed, 0.05));
  M.box(7, 27, 7, 13, 28, 13, (x, y, z) => J(0x2a2a34, x, y, z, seed, 0.04));
  M.box(8, 28, 8, 12, 32, 12, (x, y, z) => J(0x2a2a34, x, y, z, seed, 0.04));
  M.box(8, 28, 8, 12, 29, 12, (x, y, z) => J(0xc8402f, x, y, z, seed, 0.04));
  M.line(5, 15, 10, -1, 21, 10, 0x5a3a22, 1);
  M.line(15, 15, 10, 21, 21, 10, 0x5a3a22, 1);
  for (const [dx, y] of [[9, 8], [9, 11]]) M.set(dx, y, 16, 0x15161a);
  return bundle([[M, 0.1, 10, 0, 10]]);
}

export function buildIgloo(seed) {
  const M = new VoxelModel(44, 28, 52);
  const R = 14;
  const cx = 22;
  const cz = 22;
  for (let y = 0; y <= R; y++)
    for (let z = 0; z < 52; z++)
      for (let x = 0; x < 44; x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const d = Math.sqrt(dx * dx + y * y + dz * dz);
        if (d > R || d < R - 3.2) continue;
        const row = Math.floor(y / 3);
        const off = row % 2 ? 3 : 0;
        const ang = Math.atan2(dz, dx);
        const col = Math.floor((ang * (R - row * 0.6) + off) / 5);
        const seam = y % 3 === 2 || Math.abs(((ang * (R - row * 0.6) + off) % 5 + 5) % 5) < 0.55;
        let c = snowCol(x, y, z, seed);
        if (seam) c = shade(c, 0.82);
        if (hash3(col, row, seed, 4) > 0.86) c = shade(c, 0.92);
        M.set(x, y, z, c);
      }
  const tx0 = cx - 4;
  const tx1 = cx + 4;
  for (let z = cz + 6; z < cz + 24; z++)
    for (let y = 0; y < 9; y++)
      for (let x = tx0 - 2; x < tx1 + 2; x++) {
        const dx = x + 0.5 - cx;
        const arch = Math.hypot(dx, y);
        if (arch > 6.8 || arch < 3.6 + (z > cz + 20 ? 0 : 0)) continue;
        if (y === 0 && Math.abs(dx) < 3.6) continue;
        let c = snowCol(x, y, z, seed + 2);
        if (y % 3 === 2 || (z + y) % 5 === 0) c = shade(c, 0.84);
        M.set(x, y, z, c);
      }
  for (let z = cz + 4; z < cz + 26; z++)
    for (let y = 0; y < 5; y++)
      for (let x = tx0 + 1; x < tx1 - 0; x++) {
        const dx = x + 0.5 - cx;
        if (Math.hypot(dx, y) < 3.6 && !(y === 0 && false)) M.clear(x, y, z);
      }
  for (let y = 0; y < 6; y++)
    for (let z = cz + 3; z < cz + 8; z++)
      for (let x = cx - 4; x < cx + 4; x++) {
        const dx = x + 0.5 - cx;
        if (Math.hypot(dx, y) < 3.6) M.clear(x, y, z);
      }
  for (let y = 0; y < 5; y++)
    for (let z = cz + 3; z < cz + 5; z++)
      for (let x = cx - 4; x < cx + 4; x++) if (Math.hypot(x + 0.5 - cx, y) < 3.4 && !M.has(x, y, z)) M.set(x, y, z, 0x1d2430);
  for (let x = cx - 4; x < cx + 4; x++) M.set(x, 0, cz + 6, 0xffb347, hash3(x, 0, 6, 1) > 0.5);
  return bundle([[M, 0.125, cx, 0, cz]]);
}

/* ------------------------------ bones & nest ------------------------------ */

const BONE = [0xe9e1cf, 0xdcd2bb, 0xf3ecdc, 0xcdbf9f];
const boneCol = (x, y, z, s = 0) => jitter(BONE[Math.floor(hash3(x, y, z, 740 + s) * BONE.length)], 0.03, hash3(x, y, z, 741 + s));

export function buildRibCage(seed) {
  const M = new VoxelModel(46, 30, 40);
  M.line(2, 3, 20, 44, 3, 20, (x, y, z) => boneCol(x, y, z, seed), 3);
  for (let i = 0; i < 7; i++) {
    const x = 8 + i * 5;
    const hh = 22 - Math.abs(i - 3) * 3.2;
    for (let s = -1; s <= 1; s += 2) {
      let px = x;
      let py = 3;
      let pz = 20;
      for (let k = 1; k <= 14; k++) {
        const t = k / 14;
        const nx = x + Math.sin(t * 0.6) * 1.5;
        const ny = 3 + Math.sin(t * Math.PI * 0.62) * hh * 0.85;
        const nz = 20 + s * Math.sin(t * Math.PI * 0.5) * (9 - Math.abs(i - 3) * 0.8);
        M.line(px, py, pz, nx, ny, nz, (xx, yy, zz) => boneCol(xx, yy, zz, seed), t < 0.7 ? 2 : 1);
        px = nx;
        py = ny;
        pz = nz;
      }
    }
  }
  for (let z = 0; z < 40; z++)
    for (let x = 0; x < 46; x++) for (let y = 29; y > 2; y--) if (M.has(x, y, z) && !M.has(x, y + 1, z)) { if (hash3(x, y, z, seed) > 0.55) M.set(x, y + 1, z, snowCol(x, y, z, seed)); break; }
  return bundle([[M, 0.125, 23, 0, 20]]);
}

export function buildTusk(seed) {
  const M = new VoxelModel(26, 34, 14);
  for (let k = 0; k < 30; k++) {
    const t = k / 29;
    const x = 4 + Math.sin(t * 1.7) * 14;
    const y = k;
    const r = Math.max(0.6, 2.4 * (1 - t * 0.85));
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) <= r) M.set(Math.round(x + a), y, 7 + b, boneCol(Math.round(x + a), y, b, seed));
  }
  return bundle([[M, 0.125, 5, 0, 7]]);
}

export function buildYetiNest(seed) {
  const rng = new RNG(seed * 61 + 5);
  const M = new VoxelModel(70, 22, 70);
  const c = 35;
  const furCol = (x, y, z) => jitter([0xdcecf8, 0xb4d0e6, 0xf2f9ff, 0x9bbbd6][Math.floor(hash3(x, y, z, 21) * 4)], 0.03, hash3(x, y, z, 22));
  for (let z = 0; z < 70; z++)
    for (let x = 0; x < 70; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      const edge = hash3(x, z, seed, 5) * 3;
      if (d > 28 + edge * 0.5) continue;
      const lip = d > 17 ? Math.min(6, (d - 17) * 0.55) : 0;
      const h = 2 + lip + (d > 24 ? -(d - 24) * 0.6 : 0) + hash3(x, z, seed, 6) * 1.4;
      for (let y = 0; y < h; y++) M.set(x, y, z, y > h - 1.6 ? furCol(x, y, z) : J(0x7a8aa0, x, y, z, seed, 0.06));
    }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const rad = 21 + rng.range(-1.5, 2);
    const bx = c + Math.cos(a) * rad;
    const bz = c + Math.sin(a) * rad;
    prism(M, bx, 2, bz, Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5, rng.range(8, 18), rng.range(1.4, 2.4), (x, y, z, t) => iceCol(x, y, z, t, seed));
  }
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(3, 12);
    const bx = c + Math.cos(a) * rad;
    const bz = c + Math.sin(a) * rad;
    M.line(bx, 4, bz, bx + rng.range(-7, 7), 4, bz + rng.range(-7, 7), (x, y, z) => boneCol(x, y, z, seed), 2);
    M.ellipsoid(bx, 5, bz, 2.4, 1.8, 2.2, (x, y, z) => boneCol(x, y, z, seed + 2));
  }
  blob(M, c, 4, c, 6, 2.4, 6, furCol, seed, 0.9);
  return bundle([[M, 0.125, c, 0, c]]);
}

export function buildFrozenLogs(seed) {
  const M = new VoxelModel(40, 12, 24);
  for (let i = 0; i < 3; i++) {
    const z0 = 4 + i * 7;
    const len = 24 + Math.floor(hash3(i, seed, 1, 3) * 14);
    for (let x = 0; x < len; x++)
      for (let y = 0; y < 6; y++)
        for (let z = 0; z < 6; z++) {
          const d = Math.hypot(y + 0.5 - 2.8, z + 0.5 - 3);
          if (d > 2.9) continue;
          let c = shade(J(0x5a4535, x, y, z + z0, seed, 0.1), hash3(x, y, z, seed) > 0.7 ? 0.82 : 1);
          if (y > 3 && hash3(x, y, z, seed + 3) > 0.25) c = snowCol(x, y, z, seed);
          M.set(x + 1, y, z + z0, c);
        }
  }
  return bundle([[M, 0.125, 20, 0, 12]]);
}

export function buildWindbreak(seed) {
  const M = new VoxelModel(34, 22, 12);
  for (let i = 0; i < 6; i++) {
    const x = 3 + i * 5;
    const h = 14 + Math.floor(hash3(i, seed, 1, 3) * 6);
    M.line(x, 0, 6, x + 1, h, 6, (xx, yy, zz) => J(0x5a4535, xx, yy, zz, seed, 0.08), 2);
  }
  for (const y of [6, 11]) M.line(2, y, 6, 31, y + 1, 6, (x, yy, z) => J(0x6a5440, x, yy, z, seed, 0.08), 2);
  for (let x = 2; x < 32; x++) for (let y = 3; y < 18; y++) if (M.has(x, y, 6) && !M.has(x, y + 1, 6) && hash3(x, y, 6, seed) > 0.3) M.set(x, y + 1, 6, snowCol(x, y, 6, seed));
  return bundle([[M, 0.125, 17, 0, 6]]);
}

/** Ice sheet laid over a pond, a slab with cracks and frozen bubbles. */
export function buildIceFloe(seed, r = 7) {
  const sz = Math.ceil(r * 2 + 4);
  const M = new VoxelModel(sz, 4, sz);
  const c = sz / 2;
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sz; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d > r + (hash3(x, z, seed, 3) - 0.5) * 2) continue;
      const crack = hash3(x >> 1, z >> 1, seed, 8) > 0.9;
      M.set(x, 0, z, crack ? ICE_DEEP : iceCol(x, 0, z, hash3(x, z, seed, 9), seed));
      if (hash3(x, z, seed, 11) > 0.93) M.set(x, 1, z, snowCol(x, 1, z, seed));
    }
  return bundle([[M, 0.125, c, 0, c]]);
}

/** A round hole cut through the ice: dark water inside a lip of chipped ice and shaved snow. */
export function buildIceHole(seed = 1) {
  const n = 32;
  const c = n / 2;
  const M = new VoxelModel(n, 4, n);
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c;
      const dz = z + 0.5 - c;
      const d = Math.hypot(dx, dz) + (hash3(x, z, seed, 21) - 0.5) * 1.3;
      if (d < 7) {
        const glint = hash3(x >> 1, z >> 1, seed, 22) > 0.86;
        M.set(x, 0, z, glint ? 0x2f78ae : hash3(x, z, seed, 23) > 0.5 ? 0x0c3a5e : 0x0a2f4e);
      } else if (d < 8.6) {
        M.set(x, 0, z, ICE_DEEP);
        M.set(x, 1, z, iceCol(x, 1, z, hash3(x, z, seed, 24), seed));
        if (hash3(x, z, seed, 25) > 0.55) M.set(x, 2, z, iceCol(x, 2, z, 0.9, seed));
      } else if (d < 12.5) {
        const k = hash3(x, z, seed, 26);
        if (k > 0.38) M.set(x, 0, z, k > 0.82 ? iceCol(x, 0, z, 0.9, seed) : snowCol(x, 0, z, seed));
        if (k > 0.78 && d < 11) M.set(x, 1, z, snowCol(x, 1, z, seed + 2));
      }
    }
  for (let k = 0; k < 5; k++) {
    const a = hash3(k, seed, 5, 27) * Math.PI * 2;
    const r = 9.6 + hash3(k, seed, 6, 28) * 2.2;
    const x = Math.round(c + Math.cos(a) * r);
    const z = Math.round(c + Math.sin(a) * r);
    M.box(x, 0, z, x + 2, 2, z + 2, (xx, yy, zz) => iceCol(xx, yy, zz, 0.7 + yy * 0.2, seed + 3));
  }
  return bundle([[M, 0.12, c, 0, c]]);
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

