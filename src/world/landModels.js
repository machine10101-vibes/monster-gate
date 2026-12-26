import { VoxelModel, RNG, hash2, hash3, jitter, mix, shade, valueNoise } from '../engine/voxel.js';
import { bundle } from './models.js';
import { PX, Sprout, fade } from './plantKit.js';
import { Cutter, outline, partsOf } from './cutKit.js';
import { fieldRock } from './rockSculpt.js';

/**
 * The things that give each country of Noreldin its own look: the flowers its meadows are known for, the crops in its
 * fields, the walls and waymarks along its roads, the crags on its bare rock, and what the wind and the fire leave in
 * the desert, the snow and the ash.
 *
 * Flowers and crops stand in hundreds, so they are made of long boxes (a stem is one box, not nine voxels) on the
 * same small grid as the voxel models. Everything else is carved from voxels like the rest of the world.
 */

const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));
/* ------------------------------------------------ flowers ------------------------------------------------ */

/**
 * How each flower is built: its stem's height, how many stand in a clump, its head and its colours. `petals`, `long` and
 * `wide` (texels) shape an open flower; `leaves` is the shape of the leaves at its foot: `strap`, `broad`, `fine` or `grey`.
 */
export const FLOWERS = {
  poppy: { form: 'cup', h: [0.34, 0.58], n: 8, petals: 5, long: 2.3, wide: 2.3, open: 0.95, head: [0xe23a26, 0xd42c20, 0xf0502c], heart: 0x2a1a1c, leaf: 0x5f9a48, leaves: 'fine' },
  daisy: { form: 'daisy', h: [0.26, 0.46], n: 9, petals: 8, long: 2, wide: 0.95, head: [0xf6f3e6, 0xfffaf0], heart: 0xf2b928, leaf: 0x57953f, leaves: 'broad' },
  buttercup: { form: 'cup', h: [0.2, 0.4], n: 11, petals: 5, long: 2.1, wide: 1.9, open: 0.8, head: [0xf8cf2c, 0xffdf4a, 0xf0bc1c], heart: 0xd99a12, leaf: 0x5c9c3c, leaves: 'fine' },
  goldenrod: { form: 'plume', h: [0.5, 0.82], n: 7, head: [0xf0b522, 0xe2a018, 0xffce44], heart: 0xffce44, leaf: 0x5f8f3a, leaves: 'strap' },
  cornflower: { form: 'daisy', h: [0.32, 0.56], n: 9, petals: 8, long: 2, wide: 1.15, head: [0x4a6be8, 0x3b58d2, 0x6a88f6], heart: 0x2b2f86, leaf: 0x6d9a62, leaves: 'grey' },
  foxglove: { form: 'bells', h: [0.62, 1.02], n: 5, head: [0xc65aa8, 0xd878bc, 0xb0468e], heart: 0xf0c8e2, leaf: 0x4c8a44, leaves: 'broad' },
  lupin: { form: 'spire', h: [0.48, 0.8], n: 6, head: [0x6c56c8, 0x8a70e0, 0x5644ac], heart: 0xd8c8f8, leaf: 0x58964a, leaves: 'palm' },
  bluebell: { form: 'nod', h: [0.28, 0.46], n: 9, head: [0x5566d8, 0x6e7eea, 0x4452b8], heart: 0x9aa8f8, leaf: 0x3f8a46, leaves: 'strap' },
  ramsons: { form: 'star', h: [0.24, 0.38], n: 8, head: [0xf2f6ee, 0xe4ecdc], heart: 0xffffff, leaf: 0x3f8f42, leaves: 'broad' },
  thrift: { form: 'puff', h: [0.16, 0.3], n: 10, head: [0xf08cb4, 0xe474a0, 0xf8a8c8], heart: 0xffc4da, leaf: 0x5c8c58, leaves: 'fine' },
  heather: { form: 'sprig', h: [0.26, 0.42], n: 9, head: [0xa85aa8, 0xb870b4, 0x8c468e], heart: 0xd49ad0, leaf: 0x4e6e40, leaves: 'fine' },
  lantana: { form: 'puff', h: [0.28, 0.5], n: 9, head: [0xff8a2c, 0xf8602c, 0xffb43c], heart: 0xffd85c, leaf: 0x2f8a3c, leaves: 'broad' },
  gentian: { form: 'cup', h: [0.14, 0.26], n: 11, petals: 5, long: 2.4, wide: 1.6, open: 0.9, head: [0x3c5ce0, 0x2f48c0, 0x5c7cf4], heart: 0xe8f0ff, leaf: 0x5a8c62, leaves: 'broad' },
  moonstar: { form: 'daisy', h: [0.26, 0.46], n: 9, petals: 6, long: 2.4, wide: 1.1, head: [0xdfe8fa, 0xc8d6f4], heart: 0x9ab4f0, leaf: 0x4e8e68, leaves: 'strap' },
  // Casindora's own: the fen's marsh marigold and cotton grass, the high meadows' edelweiss, the desert's verbena.
  kingcup: { form: 'cup', h: [0.18, 0.36], n: 9, petals: 6, long: 2.3, wide: 2.1, open: 0.7, head: [0xffc21c, 0xffd23e, 0xf2ae10], heart: 0xffe680, leaf: 0x2f7a34, leaves: 'broad' },
  cottongrass: { form: 'tuft', h: [0.42, 0.74], n: 9, head: [0xf7f5ee, 0xffffff, 0xe8e4d8], heart: 0xffffff, leaf: 0x7c8a4c, leaves: 'strap' },
  edelweiss: { form: 'daisy', h: [0.12, 0.24], n: 9, petals: 7, long: 2, wide: 1, head: [0xf0f2ea, 0xdfe6dc], heart: 0xe6d27a, leaf: 0x8aa08a, leaves: 'grey' },
  verbena: { form: 'puff', h: [0.1, 0.22], n: 10, head: [0xd84fa8, 0xc23c96, 0xec7cc4], heart: 0xf8c8e8, leaf: 0x7c8a56, leaves: 'fine' },
};

/** The leaves at a flower's foot: [length, width in texels at each step, rise, droop]. */
const FOOT = {
  strap: [0.3, [0.9, 0.7], 1.25, 0.3],
  broad: [0.24, [1.9, 1.6], 0.8, -0.1],
  fine: [0.17, [0.8, 0.6], 1.0, 0.1],
  grey: [0.2, [1.1, 0.7], 1.15, 0.5],
  palm: [0.2, [1.5, 1.1], 0.75, -0.2],
};

/** A clump of one flower, about a metre and a third across: some full out, some half open, all leaning their own way. */
export function buildFlowerClump(kind, seed) {
  const F = FLOWERS[kind];
  const rng = new RNG(seed * 131 + kind.length * 17 + 5);
  const B = new Sprout();
  const [ll, lw, lu, ld] = FOOT[F.leaves];
  for (let k = 0; k < F.n; k++) {
    const a = k * 2.399 + seed;
    const r = Math.sqrt((k + 0.4) / F.n) * 0.62;
    const x = Math.cos(a) * r + rng.range(-0.06, 0.06);
    const z = Math.sin(a) * r + rng.range(-0.06, 0.06);
    const h = rng.range(F.h[0], F.h[1]);
    const yaw = rng.range(0, 1.57);
    const lx = rng.range(-0.06, 0.06);
    const lz = rng.range(-0.06, 0.06);
    const head = F.head[k % F.head.length];
    const next = F.head[(k + 1) % F.head.length];
    B.add(x, z, -0.05, h, PX * 0.55, PX * 0.55, F.leaf, { yaw, lx, lz, foot: 0.5, cap: false });
    // The leaves at the foot.
    const la = rng.range(0, 6.28);
    const lt = shade(F.leaf, k % 2 ? 0.92 : 1.06);
    B.leaf({ at: [x, -0.02, z], yaw: la, up: lu, down: ld, len: ll * rng.range(0.85, 1.15), w: lw.map((v) => v * PX), color: (t) => shade(lt, 0.84 + t * 0.26) });
    const hx = x + lx;
    const hz = z + lz;
    const o = { yaw, foot: 0.8 };
    const tilt = rng.range(0.05, 0.32);
    if (F.form === 'daisy') {
      B.bloom(hx, h, hz, { petals: F.petals, len: PX * F.long, w: [PX * F.wide], color: head, heart: F.heart, up: k % 4 === 3 ? 0.8 : 0.22, down: k % 4 === 3 ? 0.8 : 0.08, yaw, tilt, hw: PX * 1.15, hh: PX * 0.75 });
    } else if (F.form === 'cup') {
      const open = F.open + (k % 3 === 2 ? 0.3 : 0);
      B.bloom(hx, h - PX * 0.2, hz, { petals: F.petals, len: PX * F.long, w: [PX * F.wide], color: head, heart: null, up: open, down: open, yaw, tilt: tilt * 0.6 });
      B.add(hx, hz, h - PX * 0.2, h + PX * 0.75, PX * 0.95, PX * 0.95, F.heart, o);
    } else if (F.form === 'spire') {
      // Whorls of florets, each turned across the last, pale at the lip and darker toward the tip.
      const from = h * 0.4;
      const top = h + PX * 1.6;
      for (let q = 0; q < 5; q++) {
        const t = q / 5;
        const y = from + (top - from) * t;
        const w = PX * (2.5 - t * 1.6);
        B.add(x + lx * (0.4 + t * 0.6), z + lz * (0.4 + t * 0.6), y, y + ((top - from) / 5) * 0.86, w, w, q % 2 ? next : head, { yaw: yaw + q * 0.785, foot: q < 3 ? 1.18 : 0.86 });
      }
      B.leaf({ at: [x, h * 0.2, z], yaw: la + 2.6, up: 0.6, down: -0.2, len: 0.17, w: [PX * 1.4, PX * 0.9], color: F.leaf });
    } else if (F.form === 'bells') {
      // Foxglove: bells down one side of the stem, open below and closing to buds at the tip.
      for (let q = 0; q < 6; q++) {
        const t = q / 6;
        const y = h * (0.4 + t * 0.58);
        const s = PX * (1.75 - t * 0.95);
        const side = yaw + (q % 2 ? 0.75 : -0.75);
        B.add(x + lx * t + Math.cos(side) * s * 0.75, z + lz * t + Math.sin(side) * s * 0.75, y - s * 0.7, y + s * 0.55, s, s, q % 3 ? head : next, { yaw: -side, lx: -Math.cos(side) * s * 0.4, lz: -Math.sin(side) * s * 0.4, foot: 1.25 });
      }
      B.add(hx, hz, h - 0.01, h + PX * 1.1, PX * 0.6, PX * 0.6, mix(head, F.leaf, 0.5), o);
      B.leaf({ at: [x, 0, z], yaw: la + 2.3, up: 0.7, down: -0.25, len: 0.26, w: [PX * 1.8, PX * 2, PX * 1.1], color: (t) => shade(F.leaf, 0.82 + t * 0.24) });
    } else if (F.form === 'plume') {
      // Goldenrod: sprays of tiny flowers that arch out from the top of the stem.
      for (let q = 0; q < 4; q++) {
        const y = h * (0.62 + q * 0.11);
        B.leaf({ at: [x + lx * 0.7, y, z + lz * 0.7], yaw: yaw + q * 1.75, up: 0.95, down: -0.25, len: 0.23 - q * 0.03, w: [PX * 1.35, PX * 0.9], color: (t) => shade(q % 2 ? head : next, 0.9 + t * 0.2), dark: 0.82 });
      }
      B.add(hx, hz, h - 0.05, h + PX * 1.8, PX * 1.15, PX * 1.15, head, { ...o, yaw: yaw + 0.5 });
    } else if (F.form === 'sprig') {
      // Heather: a wiry stem beaded with bells, close-set, fading toward the tip.
      for (let q = 0; q < 3; q++) {
        const t = q / 3;
        const y = h * (0.38 + t * 0.6);
        B.add(x + lx * t, z + lz * t, y, y + h * 0.17, PX * (1.55 - t * 0.6), PX * (1.55 - t * 0.6), q === 2 ? F.heart : q ? next : head, { yaw: yaw + q * 0.785, foot: 0.78 });
      }
      B.add(hx + PX, hz, h * 0.5, h * 0.8, PX * 0.8, PX * 0.8, head, { yaw, lx: PX * 0.5, foot: 0.75, cap: false });
    } else if (F.form === 'nod') {
      // The stem nods and the bells hang along one side of it, flared at the mouth.
      const dx = Math.cos(yaw);
      const dz = -Math.sin(yaw);
      B.leaf({ at: [hx, h - 0.01, hz], yaw: -yaw, up: 0.35, down: -0.7, len: 0.13, w: [PX * 0.5], color: F.leaf });
      for (let q = 0; q < 3; q++) {
        const px = hx + dx * PX * (0.5 + q * 0.85);
        const pz = hz + dz * PX * (0.5 + q * 0.85);
        const y = h - PX * (0.1 + q * q * 0.35);
        const c = F.head[(k + q) % F.head.length];
        B.add(px, pz, y - PX * 1.7, y, PX * 1.35, PX * 1.35, c, { yaw: yaw + q * 0.4, foot: 1.16 });
      }
    } else if (F.form === 'star') {
      // Ramsons: a loose ball of six-pointed white stars, seen as a ring and one on top.
      for (let q = 0; q < 3; q++) {
        const fa = yaw + q * 2.09;
        const px = hx + Math.cos(fa) * PX * 1.0;
        const pz = hz + Math.sin(fa) * PX * 1.0;
        for (let m = 0; m < 3; m++) B.leaf({ at: [px, h + PX * (0.1 + (q % 2) * 0.5), pz], yaw: fa + m * 2.09, up: 0.45, down: 0.45, len: PX * 1.15, w: [PX * 0.95], color: q ? head : F.heart, dark: 0.86 });
      }
    } else if (F.form === 'tuft') {
      // Cotton grass: silk that has blown to one side of the stem.
      B.add(hx, hz, h - PX * 0.5, h + PX * 1.1, PX * 1.5, PX * 1.5, head, { yaw, lx: PX * 0.7, foot: 0.86 });
      for (let q = 0; q < 3; q++) B.leaf({ at: [hx, h + PX * 0.3, hz], yaw: 0.5 + (q - 1) * 0.8, up: 0.25, down: -1.0, len: PX * 3, w: [PX * 1.3, PX * 0.8], color: (t) => shade(q % 2 ? head : F.heart, 0.94 + t * 0.06), dark: 0.88 });
    } else {
      // A dome of small florets, each on its own side of the stem, the youngest in the middle.
      for (let q = 0; q < 3; q++) {
        const fa = yaw + q * 2.094;
        const c = q % 2 ? head : next;
        B.add(hx + Math.cos(fa) * PX * 0.95, hz + Math.sin(fa) * PX * 0.95, h - PX * 0.45, h + PX * (0.6 + (q % 2) * 0.25), PX * 1.5, PX * 1.4, c, { yaw: fa + 0.4, foot: 0.7 });
      }
      B.add(hx, hz, h, h + PX * 1.15, PX * 1.25, PX * 1.25, F.heart, { yaw: yaw + 0.8, foot: 0.85 });
    }
  }
  return [B.part()];
}

/* ------------------------------------------------ crops ------------------------------------------------ */

/** Two metres of one row of a crop, running along x. */
export function buildCropRow(kind, seed) {
  const rng = new RNG(seed * 71 + kind.length * 29);
  const B = new Sprout();
  const L = 2;
  if (kind === 'barley' || kind === 'wheat') {
    const straw = kind === 'wheat' ? [0xd9a83c, 0xe6bb50, 0xc99632] : [0xb9b04c, 0xcfc262, 0xa8a244];
    const ear = kind === 'wheat' ? [0xf0ca62, 0xe2b448] : [0xdcd488, 0xccc474];
    for (let x = 0.06; x < L; x += 0.135) {
      const z = rng.range(-0.17, 0.17);
      const h = rng.range(0.56, 0.78);
      const lx = rng.range(0.02, 0.14);
      const lz = rng.range(-0.07, 0.07);
      const yaw = rng.range(0, 1.57);
      B.add(x - L / 2, z, -0.05, h, PX * 0.75, PX * 0.75, straw[rng.int(0, 2)], { lx, lz, yaw, foot: 0.5, cap: false });
      B.add(x - L / 2 + lx, z + lz, h - 0.03, h + 0.2, PX * 1.35, PX * 1.35, ear[rng.int(0, 1)], { lx: lx * 0.5, lz: lz * 0.5, yaw, foot: 0.82 });
    }
  } else if (kind === 'maize') {
    for (let x = 0.2; x < L; x += 0.42) {
      const h = rng.range(1.15, 1.5);
      const cx = x - L / 2;
      const z = rng.range(-0.06, 0.06);
      B.add(cx, z, -0.05, h, PX * 1.1, PX * 1.1, 0x5f9438, { foot: 0.55 });
      for (let q = 0; q < 5; q++) {
        const a = q * 2.4 + x * 9;
        const y = 0.2 + q * 0.2;
        B.add(cx + Math.cos(a) * 0.1, z - Math.sin(a) * 0.1, y, y + 0.24, PX * 3.6, PX * 0.7, q % 2 ? 0x6aa53c : 0x4f8a34, { yaw: a, lx: Math.cos(a) * 0.17, lz: -Math.sin(a) * 0.17, foot: 0.75 });
      }
      B.add(cx + 0.09, z + 0.03, h * 0.5, h * 0.5 + 0.26, PX * 1.9, PX * 1.9, 0xf2c637, { lx: 0.05, foot: 0.8 });
      B.add(cx, z, h, h + 0.2, PX * 1.7, PX * 0.8, 0xd8b45c, { yaw: x * 5, lx: 0.05, foot: 0.85 });
    }
  } else if (kind === 'cabbage') {
    for (let x = 0.33; x < L; x += 0.66) {
      const cx = x - L / 2 + rng.range(-0.05, 0.05);
      const z = rng.range(-0.05, 0.05);
      const s = rng.range(0.85, 1.12);
      const tone = rng.range(0, 1) > 0.3 ? [0x5f9a52, 0x86bb62, 0xb4d888] : [0x5b4a7e, 0x7d62a0, 0xa888c4];
      for (let q = 0; q < 4; q++) {
        const a = q * 1.57 + 0.3 + x;
        B.add(cx + Math.cos(a) * 0.13 * s, z - Math.sin(a) * 0.13 * s, 0, 0.15 * s, 0.24 * s, 0.24 * s, tone[0], { yaw: a, lx: Math.cos(a) * 0.09, lz: -Math.sin(a) * 0.09, foot: 0.6 });
      }
      B.add(cx, z, 0, 0.27 * s, 0.27 * s, 0.27 * s, tone[1], { yaw: x, foot: 0.7 });
      B.add(cx, z, 0.24 * s, 0.32 * s, 0.17 * s, 0.17 * s, tone[2], { yaw: x + 0.7, foot: 0.95 });
    }
  } else {
    // Beans: bushy plants with leaves held out on every side, flowering white.
    for (let x = 0.16; x < L; x += 0.31) {
      const cx = x - L / 2 + rng.range(-0.04, 0.04);
      const z = rng.range(-0.05, 0.05);
      const h = rng.range(0.24, 0.42);
      B.add(cx, z, -0.04, h, 0.1, 0.1, 0x3a7a34, { yaw: x * 3, foot: 0.55 });
      for (let q = 0; q < 6; q++) {
        const a = q * 2.399 + x * 7;
        const y = h * (0.25 + (q % 3) * 0.3);
        B.add(cx + Math.cos(a) * 0.07, z - Math.sin(a) * 0.07, y, y + 0.09, 0.13, 0.12, [0x4c9a40, 0x62ae4c, 0x3f8838][q % 3], { yaw: a, lx: Math.cos(a) * 0.06, lz: -Math.sin(a) * 0.06, foot: 0.68 });
      }
      if (rng.range(0, 1) > 0.4) B.add(cx + 0.06, z + rng.range(-0.08, 0.08), h - 0.02, h + 0.05, PX * 0.9, PX * 0.9, 0xf4f0e2, { yaw: x });
    }
  }
  return [B.part()];
}

/** A mown meadow's round bale, lying on its side. */
export function buildHayRoll(seed) {
  const M = new VoxelModel(16, 19, 19);
  const c = 9;
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 19; y++)
      for (let z = 0; z < 19; z++) {
        const r = Math.hypot(y + 0.5 - 9.2, z + 0.5 - 9.5);
        const rough = hash3(x >> 1, y, z, seed) * 0.7;
        if (r > 8.7 + rough) continue;
        const end = x === 0 || x === 15;
        // Wound straw: rings on its ends, strands round its side, two bands of twine.
        const ring = Math.floor(r + Math.atan2(y - 9.2, z - 9.5) / 6.28) % 2;
        let col = end ? (ring ? 0xc79a42 : 0xdcb45a) : (Math.floor(hash2(x, 3, seed) * 3) ? 0xd8ae52 : 0xc4963e);
        if (!end && (x === 4 || x === 11) && r > 7.6) col = 0x8a6a36;
        M.set(x, y, z, J(col, x, y, z, seed, 0.09));
      }
  void c;
  return bundle([[M, 0.075, 8, 0.6, 9.5]]);
}

/* ------------------------------------------------ along the roads ------------------------------------------------ */

const FIELDSTONE = [0x9a968c, 0x86847e, 0xaba698, 0x75757a, 0x8f8a7a, 0xb4ad9c];

/** A metre and a half of dry-stone wall along x: coursed fieldstone, a row of cope stones on edge, moss and lichen. */
export function buildDryWall(seed, broken = false) {
  const W = 21;
  const M = new VoxelModel(W, 14, 9);
  const courses = [0, 3, 5, 8, 10];
  for (let q = 0; q < 4; q++) {
    const y0 = courses[q];
    const y1 = courses[q + 1];
    let x = -Math.floor(hash2(q, 1, seed) * 4);
    let k = 0;
    while (x < W) {
      const len = 3 + Math.floor(hash2(q, k, seed + 3) * 4);
      const tone = FIELDSTONE[Math.floor(hash2(q, k, seed + 5) * FIELDSTONE.length)];
      const out = hash2(q, k, seed + 7) > 0.62 ? 1 : 0;
      const gone = broken && q > 1 && hash2(q, k, seed + 9) > 0.5;
      const inset = q > 1 ? 2 : 1;
      if (!gone)
        for (let xx = Math.max(0, x); xx < Math.min(W, x + len); xx++)
          for (let y = y0; y < y1; y++)
            for (let z = inset - out; z < 9 - inset + out; z++) {
              const joint = (xx === x || y === y0) && (z <= inset || z >= 8 - inset);
              if (joint && z !== inset + 1 && (z < inset || z > 8 - inset)) continue;
              let c = joint ? shade(tone, 0.62) : tone;
              if (!joint && y === y1 - 1) c = shade(c, 1.08);
              M.set(xx, y, z, J(c, xx, y, z, seed, 0.06));
            }
      x += len;
      k++;
    }
  }
  if (!broken) {
    let x = 0;
    let k = 0;
    while (x < W) {
      const len = 2 + Math.floor(hash2(9, k, seed) * 2);
      const top = 12 + Math.floor(hash2(8, k, seed) * 2.2);
      const tone = FIELDSTONE[Math.floor(hash2(7, k, seed) * FIELDSTONE.length)];
      for (let xx = x; xx < Math.min(W, x + len); xx++)
        for (let y = 10; y < top; y++) for (let z = 2; z < 7; z++) M.set(xx, y, z, J(xx === x ? shade(tone, 0.72) : tone, xx, y, z, seed, 0.06));
      x += len;
      k++;
    }
  }
  mossOver(M, seed, 0.6);
  return bundle([[M, 0.0725, W / 2, 0.8, 4.5]]);
}

/** Moss (or snow, or sand) in soft patches on whatever faces up. */
function mossOver(M, seed, from, tones = [0x5f8a3c, 0x6f9c46, 0x4c7432]) {
  for (let x = 0; x < M.sx; x++)
    for (let z = 0; z < M.sz; z++)
      for (let y = M.sy - 1; y >= 0; y--) {
        if (!M.has(x, y, z)) continue;
        if (valueNoise(x * 0.23 + seed * 7, z * 0.23 + y * 0.1, seed + 77) > from) {
          M.set(x, y, z, J(tones[(x + z * 3) % tones.length], x, y, z, seed, 0.08));
          if (y > 0 && M.has(x, y - 1, z) && hash3(x, y, z, seed + 5) > 0.55) M.set(x, y - 1, z, J(tones[2], x, y, z, seed, 0.08));
        }
        break;
      }
}

/** A milestone: a round-headed slab, a painted band and cut strokes for the miles, sunk in a ring of cobbles. */
export function buildMilestone(seed, style = 'lea') {
  const M = new VoxelModel(13, 17, 11);
  const body = style === 'elven' ? 0xe4e6ec : style === 'jungle' ? 0x7c8478 : 0xb9b3a4;
  for (let x = 3; x < 10; x++)
    for (let y = 0; y < 15; y++)
      for (let z = 4; z < 8; z++) {
        const cx = Math.abs(x - 6);
        if (y > 11 && cx * cx + (y - 11) * (y - 11) > 12) continue;
        const edge = cx === 3 && (z === 4 || z === 7);
        if (edge && hash3(x, y, z, seed) > 0.75) continue;
        M.set(x, y, z, J(y > 12 ? shade(body, 1.08) : body, x, y, z, seed, 0.06));
      }
  // The band and the strokes.
  const band = style === 'elven' ? 0x7fa8e0 : style === 'jungle' ? 0xc88a2c : 0xb04a34;
  for (let x = 3; x < 10; x++) if (M.has(x, 10, 7)) M.set(x, 10, 7, band);
  const miles = 1 + (seed % 4);
  for (let k = 0; k < miles; k++) for (let y = 5; y < 9; y++) M.set(4 + k + (miles < 3 ? 1 : 0), y, 7, shade(body, 0.45));
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 6.28 + seed;
    const x = Math.round(6 + Math.cos(a) * 4.6);
    const z = Math.round(5.5 + Math.sin(a) * 3.8);
    const c = FIELDSTONE[(k + seed) % FIELDSTONE.length];
    M.box(x - 1, 0, z - 1, x + 1, 1 + (k % 2), z + 1, (a1, b1, c1) => J(c, a1, b1, c1, seed, 0.07));
  }
  mossOver(M, seed, 0.62, style === 'elven' ? [0x8fa890, 0x9db8a0, 0x7e9a84] : undefined);
  return bundle([[M, 0.07, 6.5, 0.6, 5.5]]);
}

/** A tall pole that marks a road under snow: banded red, a rag at its head, a drift at its foot. */
export function buildSnowPole(seed) {
  const M = new VoxelModel(17, 40, 13);
  for (let y = 0; y < 36; y++) {
    const c = y > 26 && y < 34 ? (Math.floor((y - 26) / 2) % 2 ? 0xc8352c : 0xe8e4da) : 0x74543a;
    M.box(5, y, 5, 7, y + 1, 7, (a, b, d) => J(c, a, b, d, seed, 0.07));
  }
  M.box(4, 36, 4, 8, 38, 8, (a, b, d) => J(0xf0f4fa, a, b, d, seed, 0.03));
  for (let k = 0; k < 8; k++) {
    const y = 32 - Math.floor(k * 0.35) + Math.round(Math.sin(k * 0.9 + seed) * 0.8);
    for (let h = 0; h < 4 - (k > 5 ? k - 5 : 0); h++) M.set(7 + k, y - h, 6, J(k % 3 === 2 ? 0x9e2622 : 0xc8352c, k, h, 0, seed, 0.07));
  }
  drift(M, 6, 6, 5.4, 4, seed);
  return bundle([[M, 0.0625, 6, 0.8, 6]]);
}

/** A soft mound of snow round (cx, cz). */
function drift(M, cx, cz, r, h, seed, tones = [0xe4edf8, 0xf2f7fd, 0xd2e0f0]) {
  for (let x = 0; x < M.sx; x++)
    for (let z = 0; z < M.sz; z++) {
      const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz) / r;
      const top = Math.round((1 - d * d) * h + (hash2(x >> 1, z >> 1, seed) - 0.5) * 1.2);
      for (let y = 0; y < top; y++) if (!M.has(x, y, z)) M.set(x, y, z, J(tones[y === top - 1 ? 1 : (x + z) % 2 ? 0 : 2], x, y, z, seed, 0.03));
    }
}

/** A cairn of flat stones with a cloth pennant: how a road is followed over sand. */
export function buildSandCairn(seed) {
  const M = new VoxelModel(24, 34, 18);
  const tones = [0xc08a54, 0xad7844, 0xd09c64, 0x9c6a3c, 0xdcae78];
  let y = 0;
  let r = 7.4;
  let k = 0;
  while (y < 15 && r > 2.2) {
    const h = 2 + Math.floor(hash2(k, 1, seed) * 2);
    const cx = 9 + (hash2(k, 2, seed) - 0.5) * 2.2;
    const cz = 9 + (hash2(k, 3, seed) - 0.5) * 2.2;
    const tone = tones[Math.floor(hash2(k, 4, seed) * tones.length)];
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const a = Math.atan2(z - cz, x - cx);
        const rr = r * (0.86 + 0.16 * Math.sin(a * 3 + k * 2) + 0.05 * Math.sin(a * 7 + seed));
        if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > rr) continue;
        for (let q = 0; q < h; q++) M.set(x, y + q, z, J(q === h - 1 ? shade(tone, 1.1) : q === 0 ? shade(tone, 0.7) : tone, x, y + q, z, seed, 0.06));
      }
    y += h;
    r -= 0.9 + hash2(k, 5, seed) * 0.7;
    k++;
  }
  for (let q = 0; q < 31; q++) M.set(9, q, 9, J(0x7a5a3c, 0, q, 0, seed, 0.1));
  const cloth = [0xb8402e, 0x2f8a8c, 0xe0a030][seed % 3];
  for (let q = 0; q < 12; q++) {
    const yy = 29 + Math.round(Math.sin(q * 0.7 + seed) * 0.9 - q * 0.12);
    const w = q < 8 ? 5 : 9 - q + 4;
    for (let h = 0; h < Math.max(1, w); h++) M.set(10 + q, yy - h, 9, J(h === 0 ? shade(cloth, 1.15) : cloth, q, h, 0, seed, 0.07));
  }
  drift(M, 9, 9, 9, 2.4, seed, [0xd8b878, 0xe4c88c, 0xc8a868]);
  return bundle([[M, 0.0625, 9, 0.7, 9]]);
}

/** An iron waymark of the burnt country: a crooked post of dark stone with an ember lantern hung from its arm. */
export function buildEmberPost(seed) {
  const M = new VoxelModel(15, 34, 11);
  const stone = [0x3a3740, 0x2c2a32, 0x4a4650];
  for (let y = 0; y < 31; y++) {
    const w = y < 5 ? 2.6 : y < 10 ? 1.9 : 1.3;
    const ox = 5 + Math.sin(y * 0.16 + seed) * 0.7;
    for (let x = 0; x < 12; x++)
      for (let z = 0; z < 11; z++) {
        if (Math.abs(x + 0.5 - ox) > w || Math.abs(z + 0.5 - 5.5) > w) continue;
        const crack = y < 22 && hash3(x, y >> 1, z, seed + 3) > 0.94;
        if (crack) M.set(x, y, z, 0xff7a22, true);
        else M.set(x, y, z, J(stone[(x + (y >> 2) + z) % 3], x, y, z, seed, 0.08));
      }
  }
  M.box(5, 27, 5, 13, 28, 6, (x, y, z) => J(0x54505a, x, y, z, seed, 0.08));
  M.set(12, 26, 5, 0x54505a);
  M.box(10, 25, 4, 14, 26, 7, (x, y, z) => J(0x2a2830, x, y, z, seed, 0.08));
  M.box(11, 21, 4, 13, 25, 6, (x, y) => (y > 23 ? 0xffc04a : 0xff7a1e), true);
  for (const [x, z] of [[10, 3], [13, 3], [10, 6], [13, 6]]) for (let y = 20; y < 25; y++) M.set(x, y, z, 0x2a2830);
  M.box(10, 20, 3, 14, 21, 7, (x, y, z) => J(0x2a2830, x, y, z, seed, 0.08));
  drift(M, 5.5, 5.5, 5.4, 3, seed, [0x55525a, 0x68656c, 0x434048]);
  return bundle([[M, 0.0665, 5.5, 0.6, 5.5]]);
}

/** A jungle waymark: a leaning slab with a face cut in it, half taken by moss, a vine over its shoulder. */
export function buildIdolStone(seed) {
  const M = new VoxelModel(15, 24, 11);
  const body = 0x7e867c;
  for (let y = 0; y < 21; y++) {
    const w = 4.4 - (y > 16 ? (y - 16) * 0.5 : 0) + Math.sin(y * 0.9 + seed) * 0.25;
    const lean = y * 0.08 * (seed % 2 ? 1 : -1);
    for (let x = 0; x < 15; x++)
      for (let z = 2; z < 9; z++) {
        if (Math.abs(x + 0.5 - 7.5 - lean) > w || (Math.abs(z + 0.5 - 5.5) > 2.6)) continue;
        M.set(x, y, z, J(y % 7 === 0 ? shade(body, 0.72) : body, x, y, z, seed, 0.07));
      }
  }
  const o = Math.round(14 * 0.08 * (seed % 2 ? 1 : -1));
  const cut = (x, y) => {
    for (let z = 8; z >= 6; z--) if (M.has(x + o, y, z)) {
      M.set(x + o, y, z, 0x3a4038);
      break;
    }
  };
  for (const x of [5, 6, 9, 10]) for (const y of [14, 15]) cut(x, y);
  for (const x of [7, 8]) for (const y of [11, 12]) cut(x, y);
  for (let x = 5; x < 11; x++) cut(x, 9);
  for (const x of [5, 7, 9]) cut(x, 8);
  mossOver(M, seed, 0.38, [0x4f8a34, 0x63a03e, 0x3c7230]);
  for (let y = 19; y > 5; y--) {
    const x = 4 + o + Math.round(Math.sin(y * 0.6 + seed) * 1.3);
    M.set(x, y, 8, J(0x3f8a34, x, y, 8, seed, 0.12));
    if (y % 3 === 0) M.set(x + 1, y, 8, J(0x62b048, x, y, 8, seed, 0.1));
  }
  return bundle([[M, 0.0725, 7.5, 1.2, 5.5]]);
}

/** A post with a lantern under a little shingle roof, for roads through deep woods. */
export function buildWoodLantern(seed) {
  const M = new VoxelModel(13, 32, 11);
  const bark = [0x5e4028, 0x6e4c30, 0x503622];
  for (let y = 0; y < 27; y++) M.box(3, y, 4, 6, y + 1, 7, (x, yy, z) => J(bark[(x + (yy >> 2) + z) % 3], x, yy, z, seed, 0.09));
  M.box(3, 24, 5, 12, 25, 6, (x, y, z) => J(0x6e4c30, x, y, z, seed, 0.08));
  M.set(7, 23, 5, 0x6e4c30);
  M.set(6, 22, 5, 0x6e4c30);
  M.box(8, 18, 4, 11, 22, 7, (x, y) => (y === 20 ? 0xffe08a : 0xffc258), true);
  for (const [x, z] of [[7, 3], [11, 3], [7, 7], [11, 7]]) for (let y = 17; y < 23; y++) M.set(x, y, z, J(0x3c2a1c, x, y, z, seed, 0.08));
  M.box(7, 17, 3, 12, 18, 8, (x, y, z) => J(0x3c2a1c, x, y, z, seed, 0.08));
  M.box(6, 23, 2, 13, 24, 9, (x, y, z) => J(0x5c7a3a, x, y, z, seed, 0.1));
  M.box(2, 27, 3, 7, 28, 8, (x, y, z) => J(0x5c7a3a, x, y, z, seed, 0.1));
  mossOver(M, seed, 0.55);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * 6.28 + seed;
    const x = Math.round(4.5 + Math.cos(a) * 3);
    const z = Math.round(5.5 + Math.sin(a) * 3);
    M.box(x - 1, 0, z - 1, x + 1, 1 + (k % 2), z + 1, (p, q, r) => J(FIELDSTONE[(k + seed) % 6], p, q, r, seed, 0.08));
  }
  return bundle([[M, 0.07, 4.5, 0.6, 5.5]]);
}

/* ------------------------------------------------ rock, sand, ice, fire ------------------------------------------------ */

/** Marram: a tussock of long blades that arch over on the side the wind blows, old straw at the foot and pale seed heads standing above. */
export function buildDuneGrass(seed, tones = [0xb9a65a, 0xcfbd70, 0x9c9448]) {
  const rng = new RNG(seed * 37 + 3);
  const B = new Sprout();
  // The wind comes from one side: blades leaning into it stand up, those leaning with it lie over.
  const wind = 0.5;
  for (let k = 0; k < 30; k++) {
    const a = k * 2.399 + seed;
    const r = Math.sqrt(k / 30) * 0.3;
    const lee = Math.cos(a - wind);
    const straw = k % 7 === 6;
    const c = straw ? 0xcdb67c : tones[k % 3];
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    B.leaf({
      at: [x, -0.04, z], yaw: a + (wind - a % 6.283) * 0.12, up: straw ? 0.6 : 1.5 - r * 1.3 - lee * 0.14, down: straw ? -0.4 : 0.85 - r * 3.2 - lee * 0.5, curve: 1.4, len: rng.range(0.62, 1.02) * (straw ? 0.6 : 1),
      w: [PX * 0.8, PX * 0.84, PX * 0.6, PX * 0.16], color: fade(shade(c, 0.74), shade(c, 1.2)), under: k % 2 === 0,
    });
  }
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    const h = rng.range(0.72, 0.98);
    const x = Math.cos(a) * 0.1;
    const z = Math.sin(a) * 0.1;
    const lx = Math.cos(a) * 0.14 + Math.cos(wind) * 0.12;
    const lz = Math.sin(a) * 0.14 + Math.sin(wind) * 0.12;
    B.add(x, z, 0, h, PX * 0.24, PX * 0.24, shade(tones[1], 0.95), { yaw: a, lx, lz, cap: false });
    // The seed head: a loose plume that nods downwind.
    for (let q = 0; q < 2; q++) B.leaf({ at: [x + lx, h - 0.03, z + lz], yaw: wind + (q ? 0.5 : -0.4), up: 1.25 - q * 0.3, down: 0.1, len: 0.27 - q * 0.05, w: [PX * 0.5, PX * 0.8, PX * 0.3], color: fade(0xdcbc74, 0xf6e4aa), dark: 0.9, soft: 0.85 });
  }
  return [B.part()];
}

/** Desert glass: sand fused by lightning into leaning blades, sea green, clear at the edge and lit from inside, beads and crusts of it melted into the sand about their feet. */
export function buildGlassShards(seed, big = false) {
  const S = new Cutter();
  const G = new Cutter();
  const n = big ? 9 : 6;
  const H = big ? 2.95 : 1.22;
  const glass = (t, k) => mix(mix(0x2a8a80, 0x74d4be, (k % 3) * 0.3 + t * 0.4), 0xdcfff4, t * t * 0.7);
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + seed;
    const r = k === 0 ? 0 : (big ? 2.4 : 1.4) * (0.13 + hash2(k, 1, seed) * 0.17);
    const h = H * (k === 0 ? 1 : 0.32 + hash2(k, 2, seed) * 0.42);
    const w = (big ? 0.26 : 0.15) * (k === 0 ? 1.2 : 0.7 + hash2(k, 3, seed) * 0.4);
    const lean = k === 0 ? 0.1 : 0.3 + hash2(k, 4, seed) * 0.16;
    const f = [Math.cos(a) * lean, 1, Math.sin(a) * lean];
    const T = S.crystal([Math.cos(a) * r, -0.04, Math.sin(a) * r], f, h, w, glass, { sides: 5, bands: big ? 4 : 3, seed: seed * 7 + k, shoulder: 0.6, neck: 0.76, flat: 0.55, tip: 0xe6fff6 });
    // Light held in the thin of it.
    const l = Math.hypot(f[0], 1, f[2]);
    if (k % 2 === 0) G.prism([T[0] - (f[0] / l) * h * 0.2, T[1] - (1 / l) * h * 0.2, T[2] - (f[2] / l) * h * 0.2], f, h * 0.21, w * 0.32, 0x9affdc, { sides: 4, shoulder: 0.3, tip: 0xf2fffa, foot: 1 });
  }
  const R = big ? 1.12 : 0.66;
  for (let k = 0; k < (big ? 10 : 6); k++) {
    const a = k * 1.9 + seed;
    const r = R * (0.5 + hash2(k, 5, seed) * 0.42);
    S.lump([Math.cos(a) * r, 0.06, Math.sin(a) * r], [0.07 + hash2(k, 6, seed) * 0.06, 0.05, 0.07], k % 2 ? 0x5cb8a6 : 0x8fdcc8, { n: 6, seed: seed + k });
  }
  S.mound(0, 0, R, big ? 0.24 : 0.16, [0xd8b878, 0xe4c88c, 0xc2a468], { seed, rings: 2, sides: 11 });
  return partsOf(S, G);
}

/** Sastrugi: a long low blade of packed snow lying along x, scooped in steps up its windward side, its crest sharp and hung over a blue shadow. */
export function buildSastrugi(seed) {
  const S = new Cutter();
  const NX = 12;
  const rows = [[-1.02, -0.04], [-0.7, 0.1], [-0.36, 0.34], [-0.08, 0.72], [0.1, 1], [0.13, 0.62], [0.24, 0.2], [0.44, -0.04]];
  const at = (i, j) => {
    const t = i / NX;
    const along = Math.sin(t * Math.PI) ** 0.7;
    const crest = 0.17 + Math.sin(t * 7.3 + seed) * 0.2;
    const [v, h] = rows[j];
    const y = h < 0 ? h : along * 0.52 * h * (0.86 + hash2(i, seed, 71) * 0.28) - (along < 0.02 ? 0.04 : 0);
    return [(t - 0.5) * 3.72, y, crest + v * (0.5 + along * 0.5)];
  };
  S.sheet(NX, 7, at, (i, j) => (j < 4 ? [0xe6eef8, 0xeef4fb, 0xf4f8fd, 0xfbfdff][j] : j === 4 ? 0xb8cfec : j === 5 ? 0xc4d8f0 : 0xdae7f6), { out: (i, j) => (j === 4 ? [0, 0.1, 1] : [0, 1, 0]) });
  // The scoops: short crescents cut across its back.
  for (let k = 0; k < 6; k++) {
    const i = 2 + Math.floor(hash2(k, seed, 72) * (NX - 4));
    const a = at(i, 1 + (k % 2));
    const b = at(i + 1, 1 + (k % 2));
    const c = at(i, 2 + (k % 2));
    const o = (p, q) => [p[0], p[1] + q, p[2]];
    const m = [(a[0] + b[0]) / 2, (a[1] + c[1]) / 2 + 0.03, (a[2] + c[2]) / 2 + 0.05];
    S.flat([o(a, 0.012), m, o(b, 0.012), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.03, (a[2] + b[2]) / 2 + 0.03]], [0, 1, -0.4], 0xc8daf0);
  }
  return partsOf(S);
}

/** A pressure ridge: slabs of lake ice shoved up over one another, white on their backs, blue through their broken edges, snow lodged between them. */
export function buildIceRidge(seed) {
  const S = new Cutter();
  for (let k = 0; k < 9; k++) {
    const cx = -1.25 + k * 0.32 + (hash2(k, 1, seed) - 0.5) * 0.16;
    const cz = (hash2(k, 2, seed) - 0.5) * 0.34;
    const tilt = 0.4 + hash2(k, 3, seed) * 0.62;
    const w = 0.32 + hash2(k, 4, seed) * 0.24;
    const l = 0.44 + hash2(k, 5, seed) * 0.34;
    const dir = k % 2 ? 1 : -1;
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    const yaw = (hash2(k, 6, seed) - 0.5) * 0.9;
    const place = ([x, y, z]) => {
      const z1 = z * c - y * s;
      const y1 = z * s + y * c;
      return [cx + x * Math.cos(yaw) + z1 * dir * Math.sin(yaw), 0.16 + l * s * 0.62 + y1, cz + (-x * Math.sin(yaw) + z1 * Math.cos(yaw)) * dir];
    };
    S.slab(outline(0, 0, [w, l], 7, seed * 9 + k, 0.36), -0.07, 0.07, [0xe6f6ff, 0xd2ecfb, 0xf2fbff][k % 3], (q) => (q % 2 ? 0x63aade : 0x8fcaf0), { place, bevel: 0.022, under: 0x6fb0e0 });
  }
  for (let k = 0; k < 7; k++) {
    const x = -1.3 + k * 0.42;
    const z = (k % 2 ? 0.42 : -0.42) + (hash2(k, 7, seed) - 0.5) * 0.2;
    S.mound(x, z, [0.42, 0.32], 0.17, [0xf4f8ff, 0xe6eff9, 0xdce8f6], { seed: seed + k, rings: 1, sides: 7 });
    S.lump([x + 0.16, 0.08, z * 1.24], [0.11, 0.09, 0.1], k % 2 ? 0xa9d8f6 : 0xe4f6ff, { n: 7, seed: seed + k });
  }
  return partsOf(S);
}

/** A crack in the burnt ground, lying along x: plates of cooled crust tipped back from what still runs in it, bright at the middle and dull at the lips. */
export function buildLavaCrack(seed) {
  const S = new Cutter();
  const G = new Cutter();
  const N = 14;
  const path = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    const ends = Math.sin(t * Math.PI) ** 0.8;
    return { x: (t - 0.5) * 3.5, z: Math.sin(t * 9.6 + seed) * 0.27 + Math.sin(t * 25 + seed * 3) * 0.1, w: 0.02 + ends * (0.11 + hash2(i, 1, seed) * 0.11), lip: 0.05 + ends * 0.24, ends };
  });
  const P = (i, d, y) => [path[i].x, y, path[i].z + d];
  const crust = [0x47434c, 0x3a363f, 0x54505a, 0x2f2c34];
  for (let i = 0; i < N; i++) {
    const [a, b] = [path[i], path[i + 1]];
    G.flat([P(i, -a.w, 0.02), P(i + 1, -b.w, 0.02), P(i + 1, b.w, 0.02), P(i, a.w, 0.02)], [0, 1, 0], [0xff6a1a, 0xf0540f, 0xff7a24][i % 3]);
    G.flat([P(i, -a.w * 0.42, 0.026), P(i + 1, -b.w * 0.42, 0.026), P(i + 1, b.w * 0.42, 0.026), P(i, a.w * 0.42, 0.026)], [0, 1, 0], i % 2 ? 0xffd25a : 0xffb236);
    for (const s of [-1, 1]) {
      const ha = 0.05 + a.ends * (0.1 + hash2(i, s, seed) * 0.12);
      const hb = 0.05 + b.ends * (0.1 + hash2(i, s, seed) * 0.12);
      // The wall, still red; the plate leaning back from it; its broken outer edge.
      S.flat([P(i, s * a.w, 0.0), P(i + 1, s * b.w, 0.0), P(i + 1, s * (b.w + 0.03), hb), P(i, s * (a.w + 0.03), ha)], [0, 0.2, -s], 0x9a3418, [1.3, 1.3, 0.7, 0.7]);
      const c = crust[Math.floor(hash2(i, s + 5, seed) * 4)];
      S.flat([P(i, s * (a.w + 0.03), ha), P(i + 1, s * (b.w + 0.03), hb), P(i + 1, s * (b.w + b.lip), hb * 0.52), P(i, s * (a.w + a.lip), ha * 0.52)], [0, 1, 0], c);
      S.flat([P(i, s * (a.w + a.lip), ha * 0.52), P(i + 1, s * (b.w + b.lip), hb * 0.52), P(i + 1, s * (b.w + b.lip * 1.9), -0.03), P(i, s * (a.w + a.lip * 1.9), -0.03)], [0, 1, s], shade(c, 0.84));
      S.flat([P(i, s * (a.w + 0.03), ha), P(i, s * (a.w + a.lip), ha * 0.52), P(i, s * (a.w + a.lip), 0)], [-1, 0, 0], shade(c, 0.7));
    }
  }
  // Loose plates and clinker, and threads of heat running off to the sides.
  for (let k = 0; k < 9; k++) {
    const i = 1 + Math.floor(hash2(k, 9, seed) * (N - 2));
    const s = k % 2 ? 1 : -1;
    const q = path[i];
    S.lump(P(i, s * (q.w + q.lip * (0.9 + hash2(k, 8, seed) * 0.8)), 0.06), [0.13, 0.07, 0.1], crust[k % 4], { n: 7, seed: seed + k, turn: k });
    if (k < 4) {
      const p = P(i, s * (q.w + 0.05), 0.135);
      const e = [p[0] + (k % 2 ? 0.12 : -0.1), 0.05, p[2] + s * 0.3];
      G.flat([[p[0] - 0.018, p[1], p[2]], [p[0] + 0.018, p[1], p[2]], e], [0, 1, 0], 0xff7a24);
    }
  }
  return partsOf(S, G);
}

/** A crag of living rock with turf and moss on its ledges, four to seven metres across. */
export function buildCrag(seed, look, w, d, h, shape) {
  return fieldRock(seed, true, look, w, d, h, { shape, vox: 0.125 });
}

export function buildLandModels() {
  const flowers = {};
  for (const kind of Object.keys(FLOWERS)) flowers[kind] = [1, 2, 3].map((s) => buildFlowerClump(kind, s));
  const crops = {};
  for (const kind of ['wheat', 'barley', 'maize', 'cabbage', 'beans']) crops[kind] = [1, 2, 3].map((s) => buildCropRow(kind, s));
  return {
    flowers,
    crops,
    hayRoll: [1, 2].map((s) => buildHayRoll(s)),
    wall: [1, 2, 3, 4].map((s) => buildDryWall(s)),
    wallEnd: [5, 6].map((s) => buildDryWall(s, true)),
    milestone: [1, 2, 3, 4].map((s) => buildMilestone(s)),
    milestoneElven: [1, 2, 3].map((s) => buildMilestone(s, 'elven')),
    snowPole: [1, 2, 3].map((s) => buildSnowPole(s)),
    sandCairn: [1, 2, 3].map((s) => buildSandCairn(s)),
    emberPost: [1, 2, 3].map((s) => buildEmberPost(s)),
    idolStone: [1, 2, 3].map((s) => buildIdolStone(s)),
    woodLantern: [1, 2].map((s) => buildWoodLantern(s)),
    duneGrass: [1, 2, 3].map((s) => buildDuneGrass(s)),
    marram: [1, 2].map((s) => buildDuneGrass(s + 5, [0x7fa054, 0x9ab868, 0x6a8a48])),
    glass: [1, 2, 3].map((s) => buildGlassShards(s)),
    glassBig: [4, 5].map((s) => buildGlassShards(s, true)),
    sastrugi: [1, 2, 3].map((s) => buildSastrugi(s)),
    iceRidge: [1, 2, 3].map((s) => buildIceRidge(s)),
    lavaCrack: [1, 2, 3].map((s) => buildLavaCrack(s)),
    crags: [
      buildCrag(21, 'grey', 6.2, 4.6, 3.6, 'outcrop'),
      buildCrag(22, 'grey', 5.0, 4.4, 3.0, 'ledges'),
      buildCrag(23, 'grey', 5.8, 4.4, 2.4, 'ledges'),
      buildCrag(24, 'grey', 4.2, 3.6, 2.8, 'outcrop'),
    ],
  };
}
