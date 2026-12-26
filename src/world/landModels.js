import { RNG, hash2, mix, shade } from '../engine/voxel.js';
import { PX, Sprout, fade } from './plantKit.js';
import { Cutter, outline, partsOf } from './cutKit.js';
import { fieldRock } from './rockSculpt.js';
import { buildCropRow, buildDryWall, buildEmberPost, buildHayRoll, buildIdolStone, buildMilestone, buildSandCairn, buildSnowPole, buildWoodLantern } from './roadsideKit.js';

export { buildCropRow, buildDryWall, buildEmberPost, buildHayRoll, buildIdolStone, buildMilestone, buildSandCairn, buildSnowPole, buildWoodLantern };

/**
 * The things that give each country of Noreldin its own look: the flowers its meadows are known for, the crops in its
 * fields, the walls and waymarks along its roads, the crags on its bare rock, and what the wind and the fire leave in
 * the desert, the snow and the ash.
 *
 * Flowers stand in hundreds, so they are made of long boxes (a stem is one box, not nine voxels) and leaves. What people
 * have sown and raised (crops, bales, walls, waymarks) is in roadsideKit.js.
 */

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
