import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { VARK } from '../data/varkarn.js';
import { vnoise } from '../data/denPlans.js';
import { ball, beddedRock, curveSolid, outcrop, prism, prismCluster, ribCage, rootFall, veined } from './denStone.js';
import { J, blob, bundle } from './models.js';

/**
 * What stands in the Ironhide Hollow (src/world/varkarnDen.js), as voxel models: amber crystal, the wing cases and
 * tusks Varkarn has shed, wind-cut sandstone, beetle clutches and burrows, the stones of the people who sealed it and
 * the camp of the ones who dug it open again. Every model is shaped by its seed alone.
 */

const SAND = { lo: 0x7e4320, hi: 0xd09356 };
const AMBER = { lo: 0x8a3404, mid: 0xe8820e, hi: 0xffc24a, tip: 0xfff4cc };
const WOOD = { lo: 0x4a2f1a, mid: 0x7a5230, hi: 0x9c6e42 };
const BONE = { lo: 0xa08458, hi: 0xf2e2ba };

const rockAt = beddedRock(SAND);

export const buildAmberCluster = (seed, shape = {}) => prismCluster(seed, AMBER, rockAt, shape);
export const buildSandOutcrop = (seed) => outcrop(seed, { rock: rockAt, glow: VARK.crystal, glowHi: VARK.crystalHi, cover: 0xf0cc88 });
/** Thirsty desert roots, a few beads of amber sap on them. */
export const buildDryRoots = (seed) => rootFall(seed, { from: 0x7a5230, to: 0x3e2614, bud: AMBER.mid, budHi: AMBER.hi, tip: AMBER.hi });
export const buildBeastRibs = (seed) => ribCage(seed, { ...BONE, worn: 0x8a6a40, drift: rockAt, sprout: [AMBER.lo, AMBER.tip] });

/** The heart of the vein: a crown of amber prisms taller than Varkarn, bursting out of the sandstone. Its back is to -z. */
export function buildVeinHeart() {
  const S = 74;
  const H = 78;
  const T = 40;
  const M = new VoxelModel(S, H, T);
  const c0 = S / 2;
  // [out along the wall, forward, height, half width, lean along, lean forward]
  const spires = [
    [0, 14, 74, 7, 0, 0.02], [-12, 16, 56, 5.6, -0.09, 0.03], [12, 15, 60, 5.8, 0.08, 0.02], [-22, 18, 40, 4.6, -0.19, 0.06],
    [22, 18, 44, 4.8, 0.17, 0.05], [-6, 23, 34, 4, -0.08, 0.16], [8, 24, 30, 3.8, 0.1, 0.18], [-29, 21, 22, 3.2, -0.3, 0.1],
    [30, 21, 25, 3.4, 0.28, 0.1], [-16, 26, 20, 3, -0.16, 0.26], [18, 27, 18, 2.8, 0.18, 0.28], [1, 30, 15, 2.6, 0.02, 0.36],
  ];
  // The rock it breaks out of, bedded, heaved up round the foot of each spire.
  for (let x = 0; x < S; x++) for (let z = 0; z < T; z++) {
    const heave = Math.max(...spires.map(([sx, sz, , r]) => 1 - Math.hypot(x - c0 - sx, z - sz) / (r + 6)));
    const top = 5 + Math.max(0, heave) * 8 + vnoise(x * 0.16, z * 0.16, 9) * 5 - (Math.abs(x - c0) / c0) ** 3 * 8 - Math.max(0, z - 22) * 0.55;
    for (let y = 0; y < top; y++) M.set(x, y, z, veined(x, y, z, 12, 0.03) ? VARK.crystal : rockAt(x, y, z, 11, 0.35 + y / 40), veined(x, y, z, 12, 0.03));
  }
  spires.forEach(([sx, sz, h, r, dx, dz], k) => prism(M, c0 + sx, 2, sz, { h, r, dx, dz, spin: k * 0.7, cut: 0.76 }, AMBER, k + 3));
  return bundle([[M, 0.17, c0, 0, 14]]);
}

/**
 * A wing case Varkarn has shed, as big as a house: a long pointed shell, bowed both ways, grooved from root to tip,
 * rimmed and banded in old gold, horns down its keel, split where it tore loose with the vein's light in the splits.
 * It stands on its broad end, its outside to +z.
 */
export function buildShedCase(seed) {
  const L = 46;
  const H = 52;
  const T = 26;
  const M = new VoxelModel(L, H, T);
  const c0 = L / 2;
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const half = (v < 0.24 ? 0.8 + v * 0.83 : Math.cos(((v - 0.24) / 0.76) ** 1.5 * 1.5)) * (c0 - 1);
    for (let x = 0; x < L; x++) {
      const u = (x + 0.5 - c0) / Math.max(1, half);
      if (Math.abs(u) > 1) continue;
      // Broken away along one lower corner.
      if (hash3(seed, 1, 1, 9) > 0.5 ? u > 0.45 && v < 0.16 + (u - 0.45) * 0.4 : u < -0.5 && v < 0.12 - (u + 0.5) * 0.5) continue;
      const bow = (1 - u * u) * 11 + Math.sin(v * Math.PI) * 7;
      const z0 = Math.floor(2 + bow);
      const rim = Math.abs(u) > 1 - 2.6 / half || y < 3;
      const groove = Math.abs(((u * 5.5 + 20) % 1) - 0.5) < 0.13 && Math.abs(u) > 0.1;
      const plate = Math.floor(v * 6 + Math.abs(u) * 0.8);
      const lap = (v * 6 + Math.abs(u) * 0.8) % 1;
      const split = Math.abs(Math.sin(y * 0.21 + seed) * 7 + Math.sin(y * 0.6) * 1.6 + (seed % 2 ? 8 : -9) - (x - c0)) < 0.7 && v > 0.12 && v < 0.82;
      for (let k = 0; k < 4; k++) {
        const z = z0 + k;
        if (groove && k === 3) continue;
        let c;
        if (rim) c = k > 1 ? (hash3(x, y, seed, 5) > 0.55 ? VARK.goldHi : VARK.gold) : VARK.goldLo;
        else if (k < 2) c = shade(VARK.plateLo, 0.9);
        else if (lap > 0.86) c = VARK.goldLo;
        else c = mix(VARK.plate, VARK.plateHi, clamp(0.2 + lap * 0.5 + (hash3(x >> 1, y >> 1, seed, plate) - 0.5) * 0.5 + (Math.abs(u) < 0.35 ? 0.2 : 0), 0, 1));
        const lit = split && k >= 2 && !rim;
        M.set(x, y, z, lit ? (hash3(x, y, 3, seed) > 0.6 ? VARK.crystalHi : VARK.crystal) : J(c, x, y, z, seed, 0.05), lit);
      }
      // Horns down the keel, hooked toward the tip.
      if (Math.abs(x + 0.5 - c0) < 1.5 && y % 8 === 3 && v > 0.1 && v < 0.86) {
        for (let s = 0; s < 7; s++) for (let w = 0; w < (s < 3 ? 2 : 1); w++) M.set(x, y + (s * s >> 4) + w, z0 + 4 + s, s > 4 ? VARK.tuskHi : s > 2 ? VARK.tusk : VARK.tuskLo);
      }
    }
  }
  return bundle([[M, 0.15, c0, 0, 6]]);
}

/** Shards of that shell trodden into the sand: maroon plates with a gold edge, a horn or two. */
export function buildShellShards(seed) {
  const M = new VoxelModel(34, 7, 34);
  const rng = new RNG(seed * 41 + 5);
  for (let k = 0; k < 7; k++) {
    const cx = rng.range(6, 28);
    const cz = rng.range(6, 28);
    const a = rng.range(0, 6.28);
    const l = rng.range(2.4, 5);
    const w = rng.range(1.6, 3);
    const tilt = rng.range(-0.3, 0.3);
    for (let z = 0; z < 34; z++) for (let x = 0; x < 34; x++) {
      const dx = (x - cx) * Math.cos(a) + (z - cz) * Math.sin(a);
      const dz = -(x - cx) * Math.sin(a) + (z - cz) * Math.cos(a);
      const e = Math.max(Math.abs(dx) / l, Math.abs(dz) / w + Math.abs(dx) * 0.05);
      if (e > 1) continue;
      const y = Math.round(1 + (1 - e * e) * 1.4 + dx * tilt);
      M.set(x, y, z, J(e > 0.78 ? VARK.gold : hash3(x >> 1, z >> 1, k, seed) > 0.5 ? VARK.plateMid : VARK.plate, x, y, z, seed, 0.07));
      M.set(x, y - 1, z, VARK.plateLo);
    }
  }
  return bundle([[M, 0.09, 17, 1, 17]]);
}

/**
 * Two of its cast tusks, set either side of the way and crossing over it: mammoth ivory ringed with every year of its
 * growth, dark and gold-shod at the root, polished at the point. Built for a way `2 * half` metres wide.
 */
export function buildTuskArch(half, seed = 1) {
  const V = 0.15;
  const reach = half / V;
  const L = Math.ceil((half + 1.7) / V);
  const top = Math.round(7.6 / V);
  const M = new VoxelModel(L * 2, top + 9, 19);
  for (const side of [-1, 1]) {
    const at = (t) => {
      const a = t * Math.PI * 0.57;
      return [L + side * (Math.cos(a) * reach * 1.02 - (t > 0.82 ? (t - 0.82) * 14 : 0)), Math.sin(a) * (top - 4) + (side > 0 ? 3 : 0) * t, 9.5 + Math.sin(t * Math.PI) * 2.2 * side];
    };
    curveSolid(M, at, (t) => 6.2 * (1 - t) ** 0.62 + 0.8, ({ x, y, z, t, d, r, dy }) => {
      const ring = (t * 34 + d * 0.05) % 1;
      if (d > r * (0.93 + ring * 0.08)) return null;
      // The root is shod in chitin and gold; cracks of amber run up from it.
      if (t < 0.13) return J(t > 0.1 || (t > 0.045 && t < 0.065) ? VARK.gold : VARK.plate, x, y, z, seed, 0.08);
      const crack = Math.abs(vnoise(t * 26, Math.atan2(dy, z - 9.5) * 1.6, seed + side) - 0.5) < 0.03;
      if (crack && t < 0.75) return [VARK.crystal, true];
      const age = clamp((t - 0.13) / 0.5, 0, 1);
      const c = mix(mix(VARK.tuskLo, VARK.tusk, age), VARK.tuskHi, clamp(age * 0.5 + (dy / r) * 0.45, 0, 1));
      return J(shade(c, ring < 0.2 ? 0.76 : 1), x, y, z, seed, 0.04);
    });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283;
      blob(M, L + side * reach + Math.cos(a) * 5, 1, 9.5 + Math.sin(a) * 4.6, 4.6, 3.6 + hash3(k, side + 2, 3, seed) * 4, 4.2, (x, y, z) => rockAt(x, y, z, seed + k, 0.5), seed + k, 0.5);
    }
  }
  return bundle([[M, V, L, 1.5, 9.5]]);
}

/** A pillar the desert wind cut before the dunes covered it: hard beds left standing proud of soft ones, amber in its cracks. */
export function buildWindPillar(seed, radius, height = 13) {
  const V = 0.24;
  const H = Math.round(height / V);
  const R = Math.ceil((radius + 1.6) / V);
  const S = R * 2 + 2;
  const M = new VoxelModel(S, H, S);
  const c0 = S / 2;
  const beds = [];
  for (let n = 0; beds.length < H; n++) {
    const thick = 2 + Math.floor(hash3(n, 1, 7, seed) * 5);
    const out = (n % 2 === 0 ? 0.16 : -0.14) + hash3(n, 2, 7, seed) * 0.12;
    for (let k = 0; k < thick; k++) beds.push({ out, band: hash3(n, 3, 7, seed), edge: k === 0 });
  }
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const flare = Math.max(0, 1 - t / 0.12) ** 1.7 * 1.2 + Math.max(0, (t - 0.74) / 0.26) ** 1.5 * 1.35 - Math.sin(t * Math.PI) * 0.18;
    const base = (radius * 0.86 + flare + beds[y].out) / V;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c0;
      const dz = z + 0.5 - c0;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      const r = base * (1 + (vnoise(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9 + y * 0.03, seed) - 0.5) * 0.22);
      if (d > r || (d < r - 2.8 && y < H - 2)) continue;
      const crack = d > r - 1.2 && t < 0.7 && Math.abs(vnoise(a * 1.6 + 20, y * 0.06, seed + 9) - 0.5) < 0.036 * (1.25 - t);
      const c = mix(SAND.lo, SAND.hi, clamp(beds[y].band * 0.8 + t * 0.2, 0, 1));
      M.set(x, y, z, crack ? (hash3(x, y, z, seed) > 0.7 ? VARK.crystalHi : VARK.crystal) : J(shade(c, beds[y].edge ? 0.7 : 1), x, y, z, seed, 0.08), crack);
    }
  }
  return bundle([[M, V, c0, 0, c0]]);
}

/** A Tusk Beetle's clutch: amber eggs with a grub curled in each, bound in resin to a scrape in the sand; one has hatched. */
export function buildEggClutch(seed) {
  const S = 34;
  const M = new VoxelModel(S, 20, S);
  const c0 = S / 2;
  // The scrape: a ring of flung sand.
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - c0, z + 0.5 - c0) + (vnoise(x * 0.3, z * 0.3, seed) - 0.5) * 4;
    if (d > 16) continue;
    const h = Math.round(1 + Math.max(0, 1 - Math.abs(d - 12.5) / 3.6) * 3.4);
    for (let y = 0; y < h; y++) M.set(x, y, z, J(mix(0xa8713c, 0xe6b878, y / 4), x, y, z, seed, 0.09));
  }
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + seed;
    const out = k === 0 ? 0 : 6.6;
    const cx = c0 + Math.cos(a) * out;
    const cz = c0 + Math.sin(a) * out;
    const r = (k === 0 ? 5 : 3.5) + hash3(k, 3, seed, 2) * 0.9;
    const h = r * 1.4;
    const open = k === 3;
    for (let y = 0; y < (open ? h * 0.9 : h * 2); y++) {
      const v = (y + 0.5 - h) / h;
      const rr = r * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.12);
      for (let z = Math.floor(cz - rr); z <= cz + rr; z++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const d = Math.hypot(dx, dz);
        if (d > rr || (open && (d < rr - 1.2 || y > h * 0.55 + hash3(x, z, k, seed) * 4))) continue;
        if (open) {
          M.set(x, y + 1, z, J(0xd8a860, x, y, z, seed, 0.1));
          continue;
        }
        // The grub shows through the shell as a dark curl, resin in a net over it.
        const curl = Math.abs(Math.hypot(dx * 0.9, (y - h * 0.8) * 0.7) - r * 0.36) < 0.55 && dx + (y - h) * 0.4 < r * 0.3;
        const net = Math.abs(vnoise(Math.atan2(dz, dx) * 2 + 7, y * 0.35, seed + k) - 0.5) < 0.03;
        const c = net ? VARK.crystalLo : curl ? 0x7a2c0c : mix(0xa84606, 0xffb04a, clamp((y / (h * 2)) * 0.95 + hash3(x >> 1, y >> 1, z >> 1, seed) * 0.12 - 0.05, 0, 1));
        M.set(x, y + 1, z, c, !net && !curl);
      }
    }
    // Resin drawn out between the eggs.
    if (k) M.line(cx, 4, cz, c0, 6 + (k % 3), c0, 0xc87820, 1);
  }
  return bundle([[M, 0.1, c0, 0, c0]]);
}

/** The mouth of a beetle's own tunnel, low in a wall: a collar of chewed sand packed with spit, blackness, sometimes eyes. Faces +z. */
export function buildBurrowMouth(seed, eyes = false) {
  const S = 34;
  const M = new VoxelModel(S, S - 6, 9);
  const cx = S / 2;
  const cy = 10;
  for (let y = 0; y < S - 6; y++) for (let x = 0; x < S; x++) {
    const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.12) + (vnoise(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5, seed) - 0.5) * 2.6;
    if (d < 10) {
      M.set(x, y, 0, mix(0x070302, 0x3a1c0c, clamp((d - 5) / 6, 0, 1)));
      if (d > 8.4) M.set(x, y, 1, J(0x4a260f, x, y, 1, seed, 0.1));
      continue;
    }
    if (d > 16) continue;
    const u = (d - 10) / 6;
    const deep = Math.round(Math.sin(clamp(u, 0.12, 1) * Math.PI) * 6) + 1;
    const lobe = Math.floor(((a + Math.PI) / 6.283) * 18) % 2;
    for (let z = 0; z < deep - lobe; z++) M.set(x, y, z, J(mix(0x8a5226, 0xd89c58, clamp(z / 6 + (y > cy ? 0.25 : 0), 0, 1)), x, y, z, seed, 0.1));
  }
  if (eyes) for (const s of [-1, 1]) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) M.set(cx + s * 3 + dx - 0.5, cy - 1 + dy, 1, dx && dy ? 0xffb0a0 : VARK.eyeHi, true);
  return bundle([[M, 0.115, cx, 2, 0]]);
}

/** A slab of the fallen roof, tilted where it struck and half drowned in the sand that came down with it. */
export function buildRoofSlab(seed) {
  const M = new VoxelModel(40, 30, 32);
  const tilt = 0.42 + hash3(seed, 2, 3, 1) * 0.24;
  for (let y = 0; y < 30; y++) for (let z = 0; z < 32; z++) for (let x = 0; x < 40; x++) {
    const dx = x - 20;
    const dz = z - 15;
    const along = dx * Math.cos(tilt) + (y - 6) * Math.sin(tilt);
    const up = -dx * Math.sin(tilt) + (y - 6) * Math.cos(tilt);
    const edge = vnoise(x * 0.3, z * 0.3, seed) * 4;
    if (Math.abs(up) > 5 || Math.abs(along) > 16 - edge || Math.abs(dz) > 11.5 - vnoise(along * 0.3 + 9, 3, seed) * 5) continue;
    const bed = Math.floor((up + 5) / 2.6);
    const crack = up > 2 && Math.abs(vnoise(along * 0.16 + 5, z * 0.16, seed + 3) - 0.5) < 0.025;
    M.set(x, y, z, J(shade(mix(SAND.lo, SAND.hi, 0.35 + hash3(bed, 2, 1, seed) * 0.6), crack ? 0.45 : (up + 5) % 2.6 < 1 ? 0.76 : 1), x, y, z, seed, 0.08));
  }
  for (let k = 0; k < 6; k++) blob(M, 6 + k * 5.6, 0, 15 + (hash3(k, 1, 1, seed) - 0.5) * 16, 6.5, 2.6 + hash3(k, 2, 1, seed) * 2, 6, (x, y, z) => J(mix(0xc08a4c, 0xf0c888, y / 5), x, y, z, seed, 0.07), seed + k, 0.4);
  return bundle([[M, 0.13, 20, 1, 15]]);
}

/** Sand heaped where it runs down the wall: a cone with slides down its face, a few stones that came with it. Back to -z. */
export function buildSandHeap(seed) {
  const S = 44;
  const M = new VoxelModel(S, 18, 26);
  for (let z = 0; z < 26; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot((x + 0.5 - S / 2) / 21, (z + 0.5) / 24);
    const h = (1 - d) * 16 + (vnoise(x * 0.2, z * 0.2, seed) - 0.5) * 2.4 + Math.sin(Math.atan2(z, x - S / 2) * 14 + seed) * 0.6 * (1 - d);
    for (let y = 0; y < h; y++) if (y > h - 3) M.set(x, y, z, J(mix(0xb27a40, 0xf4cf92, clamp(y / 14 + hash3(x >> 1, y, z >> 1, seed) * 0.25, 0, 1)), x, y, z, seed, 0.05));
  }
  for (let k = 0; k < 5; k++) blob(M, 8 + hash3(k, 1, 2, seed) * 28, 2, 9 + hash3(k, 2, 2, seed) * 13, 2.2, 2, 2.2, (x, y, z) => rockAt(x, y, z, seed + k, 0.4), seed + k, 0.4);
  return bundle([[M, 0.115, S / 2, 0.5, 2]]);
}

/** A stele of the people who sealed the burrow: a scarab in old gold over rows of cut signs, its edges eaten by sand. */
export function buildScarabStele(seed) {
  const Wd = 24;
  const H = 46;
  const M = new VoxelModel(Wd, H, 12);
  const c0 = Wd / 2;
  M.box(1, 0, 1, Wd - 1, 3, 11, (x, y, z) => rockAt(x, y, z, seed, 0.2));
  for (let y = 3; y < H; y++) {
    const half = 9 - (y / H) * 1.8 - (y > H - 6 ? (y - H + 6) * 1.1 : 0);
    for (let z = 3; z < 9; z++) for (let x = Math.ceil(c0 - half); x < c0 + half; x++) {
      if (hash3(x >> 1, y >> 1, z, seed) > 0.9 && (Math.abs(x + 0.5 - c0) > half - 1.2 || y > H - 3)) continue;
      if (y > H - 12 && x - c0 > 4 - (H - y) * 0.35 && seed % 2) continue; // a broken shoulder
      const front = z === 8;
      const dx = Math.abs(x + 0.5 - c0);
      const sy = y - 31;
      let c = J(mix(0xb07840, 0xe4b878, clamp(y / H + hash3(x, y, z, seed) * 0.2, 0, 1)), x, y, z, seed, 0.06);
      let glow = false;
      if (front) {
        // The scarab: round back split down the middle, head, wings spread, a sun held over it.
        const body = (dx / 3.2) ** 2 + (sy / 4.2) ** 2;
        const wing = sy > -2 && sy < 3 - (dx - 3) * 0.1 && dx > 3 && dx < 7.4 && Math.abs(sy - (dx - 3) * 0.5) < 2;
        const sun = Math.hypot(dx, y - 39) < 2.2;
        if (sun) {
          c = VARK.crystal;
          glow = true;
        } else if (body < 1) c = dx < 0.6 ? VARK.goldLo : VARK.goldHi;
        else if (wing) c = Math.floor(dx * 1.4 + sy) % 2 ? VARK.gold : VARK.goldLo;
        // Signs in rows below.
        else if (y < 25 && y > 6 && y % 5 > 1 && dx < 6 && hash3(x, Math.floor(y / 5) * 7 + (y % 5), 1, seed) > 0.5) c = 0x5a3216;
      }
      M.set(x, y, z, c, glow);
    }
  }
  for (let k = 0; k < 4; k++) blob(M, 3 + k * 6, 1, 9, 3.6, 2.4, 2.6, (x, y, z) => J(0xd8a868, x, y, z, seed, 0.08), seed + k, 0.5);
  return bundle([[M, 0.085, c0, 0, 6]]);
}

/** The camp of the last dig: a lantern still alight on a crate, a pick stood in the sand, rope, water jars and a torn awning. */
export function buildDigCamp(seed = 1) {
  const M = new VoxelModel(56, 40, 40);
  const wood = (x, y, z) => J(mix(WOOD.lo, WOOD.hi, hash3(x >> 2, y, z >> 2, seed)), x, y, z, seed, 0.08);
  // The crate, its lid off, a coil of rope over the corner.
  M.box(18, 0, 14, 30, 9, 25, (x, y, z) => (x === 18 || x === 29 || z === 14 || z === 24 || y === 0 ? (y % 4 === 3 ? shade(wood(x, y, z), 0.6) : wood(x, y, z)) : y < 6 ? 0x8a6a3c : null));
  for (const x of [18, 29]) M.box(x, 0, 14, x + 1, 9, 15, WOOD.lo);
  for (let a = 0; a < 44; a++) M.set(33 + Math.cos(a * 0.3) * (3.4 - (a % 3) * 0.3), Math.floor(a / 14), 27 + Math.sin(a * 0.3) * 3.2, J(0xc8a468, a, 1, 1, seed, 0.1));
  // The lantern on it.
  M.box(21, 9, 17, 26, 10, 22, 0x3c2c1c);
  M.box(22, 10, 18, 25, 14, 21, 0xffd070, true);
  M.box(21, 14, 17, 26, 15, 22, 0x3c2c1c);
  M.set(23, 15, 19, 0x3c2c1c);
  M.set(23, 16, 19, 0x3c2c1c);
  // The pick, stood on its head.
  M.line(40, 0, 18, 44, 24, 15, wood, 2);
  for (let k = -9; k <= 9; k++) M.box(44 + k, 24 - Math.round((k / 5) ** 2), 15, 45 + k, 26 - Math.round((k / 5) ** 2), 17, J(0x8a8f98, k, 1, 1, seed, 0.08));
  // Water jars, one on its side.
  const jar = (cx, cz, tip) => {
    for (let k = 0; k < 11; k++) {
      const r = [1.8, 2.8, 3.4, 3.7, 3.7, 3.4, 2.8, 2, 1.4, 1.6, 2][k];
      for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (a * a + b * b <= r * r) {
        const c = J(k === 4 ? 0x3a6a78 : k > 8 ? 0x7a3a1c : 0xb06034, a, k, b, seed, 0.06);
        if (tip) M.set(cx + k, 3 + a, cz + b, c);
        else M.set(cx + a, k, cz + b, c);
      }
    }
  };
  jar(12, 27, false);
  jar(2, 20, true);
  // The awning: two poles, one snapped, a striped cloth hanging in rags between them.
  M.line(8, 0, 6, 9, 34, 6, wood, 2);
  M.line(48, 0, 6, 45, 20, 8, wood, 2);
  for (let x = 9; x < 46; x++) {
    const t = (x - 9) / 37;
    const top = 33 - t * 14 - Math.sin(t * Math.PI) * 4;
    const hang = 7 + vnoise(x * 0.25, 2, seed) * 11 - (hash3(x >> 1, 1, 1, seed) > 0.86 ? 6 : 0);
    for (let y = 0; y < hang; y++) M.set(x, top - y, 6 + Math.sin(x * 0.4 + y * 0.3) * 1.2 + y * 0.12, J(Math.floor(x / 4) % 2 ? 0x9a3a24 : 0xe4cfa0, x, y, 3, seed, 0.07));
  }
  for (let k = 0; k < 5; k++) blob(M, 6 + k * 11, 0, 10 + (k % 2) * 16, 7, 1.8, 6, (x, y, z) => J(0xd8a868, x, y, z, seed, 0.08), seed + k, 0.6);
  return bundle([[M, 0.075, 28, 0.5, 20]]);
}

/** What the light through the roof has woken: a stiff blue-green agave, one of them in flower. */
export function buildAgave(seed) {
  const S = 34;
  const M = new VoxelModel(S, 40, S);
  const c0 = S / 2;
  const rng = new RNG(seed * 71 + 3);
  for (let k = 0; k < 17; k++) {
    const a = k * 2.4 + rng.range(-0.2, 0.2);
    const len = rng.range(9, 14);
    const lift = 0.35 + (k / 17) * 1.5;
    for (let q = 0; q < len; q++) {
      const t = q / len;
      const r = q * Math.cos(lift * (1 - t * 0.25));
      const y = q * Math.sin(lift * (1 - t * 0.35)) + 1;
      const w = t < 0.75 ? 1 : 0;
      for (let d = -w; d <= w; d++) {
        const x = c0 + Math.cos(a) * r - Math.sin(a) * d;
        const z = c0 + Math.sin(a) * r + Math.cos(a) * d;
        M.set(x, y, z, t > 0.92 ? 0x7a3a24 : J(d ? 0xa9b86a : mix(0x3e6a50, 0x7fae84, t), x, y, z, seed, 0.06));
      }
    }
  }
  if (seed % 2) {
    for (let y = 4; y < 34; y++) M.set(c0, y, c0, 0x8a9a54);
    for (let k = 0; k < 6; k++) ball(M, c0 + Math.cos(k * 2.2) * 3, 24 + k * 1.8, c0 + Math.sin(k * 2.2) * 3, 1.6, (x, y, z) => J(0xffc438, x, y, z, seed, 0.12));
  }
  return bundle([[M, 0.075, c0, 0, c0]]);
}
