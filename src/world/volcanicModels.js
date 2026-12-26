import { VoxelModel, RNG, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { bundle, smooth } from './models.js';
import { Cutter, lerp3, outline, partsOf } from './cutKit.js';
import { BONES, longBone, ribCage, skull } from './boneKit.js';
import { Sprout, fade, join } from './plantKit.js';
import * as K from './treeKit.js';
import { fieldRock } from './rockSculpt.js';
import { buildDrift } from './driftModel.js';

/** Props for the volcanic wasteland: charred trees, obsidian, vents, bones and the battlefield between the two keeps. */

export const BASALT_C = [0x2b2b31, 0x34343b, 0x25252b, 0x3d3d45, 0x1f1f24];
export const LAVA_C = [0xff6a1a, 0xff8a24, 0xe04a0a, 0xffb236, 0xff4e10];
const ASH_C = [0x5a5a60, 0x4d4d53, 0x66666c, 0x44444a];
const CHAR_C = [0x1c1714, 0x241d19, 0x2c241f, 0x161210];
const OBS_C = [0x14141a, 0x1c1c25, 0x101015, 0x242432];
const BONE = [0xd8d0bc, 0xcbc2ac, 0xe4ddca, 0xbfb69e];
const STEEL = [0x9ca3ae, 0xb4bbc6, 0x848b97, 0xc8ced8];
const DARKSTEEL = [0x3a3a44, 0x2c2c34, 0x484852, 0x24242c];

const basalt = (x, y, z, s = 0) => jitter(BASALT_C[Math.floor(hash3(x >> 1, y >> 1, z >> 1, 900 + s) * BASALT_C.length)], 0.03, hash3(x, y, z, 901 + s));
const ash = (x, y, z, s = 0) => jitter(ASH_C[Math.floor(hash3(x, y, z, 910 + s) * ASH_C.length)], 0.03, hash3(x, y, z, 911 + s));
const charred = (x, y, z, s = 0) => jitter(CHAR_C[Math.floor(hash3(x, y, z, 920 + s) * CHAR_C.length)], 0.03, hash3(x, y, z, 921 + s));
const obsidian = (x, y, z, s = 0) => jitter(OBS_C[Math.floor(hash3(x, y, z, 930 + s) * OBS_C.length)], 0.03, hash3(x, y, z, 931 + s));
const lava = (x, y, z, s = 0) => LAVA_C[Math.floor(hash3(x, y, z, 940 + s) * LAVA_C.length)];
const bone = (x, y, z, s = 0) => jitter(BONE[Math.floor(hash3(x, y, z, 950 + s) * BONE.length)], 0.03, hash3(x, y, z, 951 + s));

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

/* -------------------------------- trees -------------------------------- */

export function buildAshTree(seed) {
  const rng = new RNG(seed * 61 + 5);
  // Burnt through: bark charred to scales, grey ash in the furrows' lee, and fire still alive deep in the cracks.
  const bark = (x, y, z) => {
    let c = charred(x, y, z, seed);
    const run = hash3(x, (y + Math.floor(hash3(x, 0, z, seed + 3) * 6)) >> 3, z, seed + 2);
    if (run > 0.72) c = shade(c, 1.55);
    else if (run < 0.2) c = shade(c, 0.7);
    if (hash3(x >> 1, y >> 2, z >> 1, seed + 5) > 0.86) c = mix(c, 0x6a6a70, 0.5);
    return c;
  };
  const tree = K.snag(rng, {
    H: 3.7, trunkR: 0.42, half: 2.5, top: 6.5, lean: 0.4, limbs: 6, len: [1.15, 1.9], rise: [1.0, 1.9], from: 0.5, to: 1, taper: 0.42,
    limbR: 0.2, bark, rootN: 6, rootReach: 0.95, twigs: 2, splinter: 0.6, flute: { n: 5, depth: 0.12, fade: 2.2, phase: seed },
  });
  const { L } = tree;
  // Embers: a seam of them up the trunk, and a live one on a twig end here and there.
  K.dress(L, (x, y, z) => (K.wy(L, y) < 3 && y > 1 && hash3(x >> 1, y >> 2, z >> 1, seed + 8) > 0.9 && hash3(x, y, z, seed + 9) > 0.45 ? (hash3(x, y, z, 3) > 0.5 ? 0xff5a14 : 0xff7a2a) : null), true);
  // Charred twigs, some still burning at the point.
  const G = new Sprout();
  const S = K.twigs(tree.ends, rng, {
    color: 0x3a322e, len: 0.72, r: 0.045,
    bud: (p, i) => hash3(i, seed, 0, 12) > 0.9 && G.prism([p[0], p[1] - 0.05, p[2]], [0, 1, 0], 0.13, 0.035, i % 2 ? 0xff5a14 : 0xff8a2a, { sides: 4, turn: i, tip: 0xffe08a }),
  });
  return join([...smooth([K.entry(L)], 14), S.part(), G.part('glow')]);
}

/** A thorn bush: charred canes that arch over one another out of a knot of root, set with long pale-tipped thorns, a few ember berries still alight. */
export function buildThornBush(seed) {
  const rng = new RNG(seed * 23 + 1);
  const S = new Sprout();
  const G = new Sprout();
  S.add(0, 0, -0.05, 0.13, 0.32, 0.28, 0x2c241f, { yaw: seed, foot: 0.7 });
  S.add(0.05, 0.04, 0.1, 0.21, 0.2, 0.2, 0x3a302a, { yaw: seed + 0.6, foot: 0.8 });
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628 + rng.range(-0.25, 0.25);
    const reach = rng.range(0.55, 1.02);
    const h = rng.range(0.5, 1.25) * (i % 3 ? 0.8 : 1.1);
    const pts = K.curve([Math.cos(a) * 0.06, 0.05, Math.sin(a) * 0.06], [Math.cos(a) * reach * 0.45, h * 1.5, Math.sin(a) * reach * 0.45], [Math.cos(a + 0.3) * reach, h * 0.72, Math.sin(a + 0.3) * reach], 5);
    const tone = 0.9 + (i % 3) * 0.14;
    for (let k = 0; k < 5; k++) {
      const p = pts[k];
      const q = pts[k + 1];
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const len = Math.hypot(d[0], d[1], d[2]);
      S.prism(p, d, len * 1.16, 0.052 * (1 - k * 0.13), shade(0x3a302b, tone), { sides: 4, shoulder: 0.86, neck: 0.85, turn: k, tip: 0x4a3e38, foot: 0.95 });
      if (k > 0) {
        for (let t = 0; t < 2; t++) {
          const b = a + (t ? 1.4 : -1.4) + k * 0.7;
          const m = [p[0] + d[0] * (0.25 + t * 0.45), p[1] + d[1] * (0.25 + t * 0.45), p[2] + d[2] * (0.25 + t * 0.45)];
          S.prism(m, [Math.cos(b), 0.55 - t * 0.5, Math.sin(b)], 0.19 - k * 0.014, 0.026, 0x5a4a40, { sides: 3, shoulder: 0.2, tip: 0xc8b49a, foot: 0.85 });
        }
      }
    }
    if (i % 3 === 0) {
      const e = pts[5];
      for (let k = 0; k < 3; k++) G.add(e[0] + Math.cos(k * 2.1) * 0.04, e[2] + Math.sin(k * 2.1) * 0.04, e[1] - 0.05 + k * 0.03, e[1] + 0.03 + k * 0.03, 0.07, 0.07, [0xff5a1a, 0xd8341a, 0xffa030][k], { yaw: k, foot: 0.8 });
    }
  }
  return [S.part(), G.part('glow')];
}

/** An ember bloom: a cinder-black stem and curled leaves with fire along their edges, and a cup of flame-shaped petals round a white-hot heart. */
export function buildEmberBloom(seed) {
  const S = new Sprout();
  const G = new Sprout();
  const [lo, hi] = [[0xe04a0a, 0xffb236], [0xff6a1a, 0xffd86a], [0xc8320a, 0xff8a24]][seed % 3];
  for (let i = 0; i < 3; i++) {
    const a = seed * 1.3 + i * 2.2;
    const h = [0.86, 0.6, 0.42][i];
    const off = i ? 0.17 : 0;
    const at = (t) => [Math.cos(a) * (off + t * t * 0.09), h * t, Math.sin(a) * (off + t * t * 0.09)];
    S.stem([at(0), at(0.5), at(1)], 0.055, fade(0x201a17, 0x4a3830), { w1: 0.04 });
    for (let k = 0; k < (i ? 2 : 4); k++) {
      const b = a + 0.8 + k * 1.7;
      const p = at(0.12 + k * 0.16);
      const len = 0.27 - k * 0.03;
      S.leaf({ at: p, yaw: b, up: 0.95, down: -0.75, len, w: [0.07, 0.1, 0.05], color: fade(0x2a2320, 0x5a463c), dark: 0.7 });
      G.leaf({ at: [p[0], p[1] + 0.006, p[2]], yaw: b, up: 0.95, down: -0.75, len: len * 1.03, w: [0.012, 0.016, 0.014], color: 0xff7a24, under: false });
    }
    const top = at(1);
    const l = [0.26, 0.19, 0.14][i];
    if (i < 2) {
      G.bloom(top[0], top[1], top[2], { petals: 5, len: l, w: [l * 0.42, l * 0.52, l * 0.18], color: (t) => mix(hi, lo, t), heart: null, up: 0.75, down: 1.25, yaw: a });
      G.bloom(top[0], top[1], top[2], { petals: 5, len: l * 1.1, w: [l * 0.36, l * 0.4, l * 0.12], color: (t) => mix(lo, shade(lo, 0.7), t), heart: null, up: 0.35, down: 0.95, yaw: a + 0.63 });
      G.prism([top[0], top[1], top[2]], [0, 1, 0], l * 0.85, l * 0.13, 0xffd060, { sides: 5, tip: 0xfff6d0 });
    } else G.prism([top[0], top[1] - 0.03, top[2]], [0, 1, 0], l * 1.3, l * 0.32, lo, { sides: 5, shoulder: 0.4, neck: 1.1, tip: hi });
  }
  return [S.part(), G.part('glow')];
}

/* ---------------------------- stone and glass ---------------------------- */

/** Obsidian: a black blade of glass and the splinters that broke round it, violet where the light catches a face, fire still in the cracks at its root. */
export function buildObsidianSpire(seed) {
  const rng = new RNG(seed * 41 + 13);
  const S = new Cutter();
  const G = new Cutter();
  const glass = (t, k) => mix(k % 3 === 0 ? 0x4c4270 : k % 3 === 1 ? 0x1b1826 : 0x2f2a46, 0x5a4e86, t * t * 0.4);
  const blade = (at, dir, len, r, s) => S.crystal(at, dir, len, r, glass, { sides: 5, bands: 4, seed: s, shoulder: 0.58, neck: 0.74, flat: 0.62, foot: 0.8, tip: 0x5c4f8e });
  blade([0, -0.1, 0], [0.07, 1, 0.05], 7.3, 0.82, seed);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + rng.range(0, 0.8);
    blade([Math.cos(a) * 0.6, -0.1, Math.sin(a) * 0.6], [Math.cos(a) * 0.46, 1, Math.sin(a) * 0.46], rng.range(2.1, 4.7), rng.range(0.32, 0.48), seed * 7 + i);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + rng.range(0, 0.5);
    const r = rng.range(0.95, 1.3);
    S.crystal([Math.cos(a) * r, -0.05, Math.sin(a) * r], [Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9], rng.range(0.4, 1.1), 0.15, glass, { sides: 4, bands: 1, seed: seed + i, flat: 0.6, tip: 0x5c4f8e });
    S.lump([Math.cos(a + 0.4) * r, 0.05, Math.sin(a + 0.4) * r], [0.2, 0.14, 0.17], i % 2 ? 0x3a3a44 : 0x2a2a32, { n: 7, seed: seed + i });
  }
  // Fire in the joints of its root.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + seed;
    const r = 0.86 + (i % 3) * 0.1;
    G.prism([Math.cos(a) * r, 0.06, Math.sin(a) * r], [Math.cos(a + 1.5), 0.3, Math.sin(a + 1.5)], 0.24, 0.035, i % 2 ? 0xff5a14 : 0xff9a30, { sides: 4, shoulder: 0.5, tip: 0xffd060, foot: 1 });
  }
  S.mound(0, 0, 1.42, 0.26, [0x2c2c34, 0x3a3a42, 0x24242b, 0x44444c], { seed, rings: 3, sides: 12 });
  return partsOf(S, G);
}

/** A basalt rock, or with `big` an outcrop: black faceted stone or columns, ash on top, a crack still glowing. */
export function buildBasaltRock(seed, big = false) {
  const rng = new RNG(seed * 17 + 2);
  const rx = rng.range(3.5, big ? 9 : 5.4);
  const rz = rng.range(3.5, big ? 9 : 5.4);
  const ry = rng.range(2.6, big ? 7 : 4);
  return fieldRock(seed, big, 'basalt', rx * 0.25 + 0.06, rz * 0.25 + 0.06, ry * 0.225 + 0.05);
}

/** Ash the wind has heaped, in the grey of the ashfield, with an ember or two still alive at its hem. */
const ASHES = [0x53555e, 0x585a63, 0x4f5159, 0x5d5f68];
export const buildAshMound = (seed) => buildDrift(seed, ASHES, 0xe04a0a);

/** A magma vent: a cone of welded cinder with a broken lip, lava standing in its throat and running down its flanks in cooling threads. */
export function buildMagmaVent(seed) {
  const S = new Cutter();
  const G = new Cutter();
  const sides = 14;
  const rings = [[0.42, 1.12], [0.62, 1.46], [0.86, 1.4], [1.06, 0.92], [1.34, 0.42], [1.85, -0.05]];
  const at = (k, j) => {
    const q = ((j % sides) + sides) % sides;
    const a = ((q + (hash3(k, q, seed, 5) - 0.5) * 0.4) / sides) * 6.283;
    const r = rings[k][0] * (1 + (hash3(k, q, seed, 6) - 0.5) * 0.16);
    const lip = k === 1 || k === 2 ? (hash3(q >> 1, seed, 1, 7) - 0.5) * 0.3 : 0;
    return [Math.cos(a) * r, rings[k][1] + lip * (k === 5 ? 0 : 1), Math.sin(a) * r];
  };
  const stone = [0x35333b, 0x2a2930, 0x44424c, 0x4a3a34];
  const runs = [seed % sides, (seed * 5 + 5) % sides, (seed * 3 + 9) % sides];
  S.sheet(sides, 5, (i, k) => at(k, i), (i, k) => (k === 0 ? 0x6a2414 : k === 1 ? 0x5a2c20 : stone[Math.floor(hash3(i, k, seed, 8) * 4)]), { out: (i, k) => (k === 0 ? [-Math.cos((i / sides) * 6.283), 0.4, -Math.sin((i / sides) * 6.283)] : [Math.cos((i / sides) * 6.283), 0.7, Math.sin((i / sides) * 6.283)]) });
  // The lava in its throat: plates of skin, brighter toward the middle.
  const pool = (r, y, c, n = 9, s = 0) => G.flat(outline(0, 0, r, n, seed + s, 0.2).map(([x, z]) => [x, y, z]), [0, 1, 0], c);
  pool(0.55, 1.29, 0xff5a14, 10);
  pool(0.42, 1.298, 0xff8a24, 8, 1);
  pool(0.24, 1.306, 0xffd060, 7, 2);
  for (let k = 0; k < 4; k++) S.lump([Math.cos(k * 1.7 + seed) * 0.32, 1.3, Math.sin(k * 1.7 + seed) * 0.28], [0.09, 0.025, 0.07], 0x3a1c14, { n: 6, seed: k, under: 1 });
  // Threads of it down the flanks, cooling as they go.
  for (const q of runs) {
    let w = 0.085;
    for (let k = 1; k < 5; k++) {
      const a = lerp3(at(k, q), at(k, q + 1), 0.5);
      const b = lerp3(at(k + 1, q), at(k + 1, q + 1), 0.5);
      const e = k === 4 ? lerp3(a, b, 0.5) : b;
      const an = ((q + 0.5) / sides) * 6.283;
      const s = [-Math.sin(an) * w, 0, Math.cos(an) * w];
      const o = [Math.cos(an) * 0.03, 0.035, Math.sin(an) * 0.03];
      const p = (v, m, f) => [v[0] + s[0] * m * f + o[0], v[1] + o[1], v[2] + s[2] * m * f + o[2]];
      G.flat([p(a, -1, 1), p(a, 1, 1), p(e, 1, 0.8), p(e, -1, 0.8)], [Math.cos(an), 0.8, Math.sin(an)], [0xffb236, 0xff8a24, 0xff6a1a, 0xe04410][k - 1]);
      w *= 0.8;
    }
  }
  // Clinker on the slopes, crusts of brimstone by the lip.
  for (let k = 0; k < 15; k++) {
    const a = k * 2.399 + seed;
    const t = 0.25 + hash3(k, seed, 2, 9) * 0.75;
    const r = 0.95 + t * 0.6;
    S.lump([Math.cos(a) * r, 1.16 - t * 1.05, Math.sin(a) * r], [0.12 + t * 0.09, 0.11 + t * 0.05, 0.12 + t * 0.06], stone[k % 4], { n: 7, seed: seed + k });
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed * 2;
    S.lump([Math.cos(a) * 0.8, 1.42, Math.sin(a) * 0.8], [0.08, 0.05, 0.08], k % 2 ? 0xc8a83a : 0xa88428, { n: 6, seed: k });
  }
  return partsOf(S, G);
}

/** Trunks the fire went through and left: charred to scales, split along the grain, still alight in the splits and at the ends. */
export function buildCharredLogs(seed) {
  const S = new Cutter();
  const G = new Cutter();
  const char = [0x2a2422, 0x1e1a19, 0x38302c, 0x4a4440];
  for (let i = 0; i < 3; i++) {
    const z = -0.78 + i * 0.74;
    const y = i === 1 ? 0.62 : 0.22;
    const len = 2.6 + hash3(i, seed, 1, 5) * 1.2;
    const x0 = -1.75 + hash3(i, seed, 2, 5) * 0.6;
    const r = 0.25 + hash3(i, seed, 3, 5) * 0.05;
    const skew = (i - 1) * 0.2;
    const pts = Array.from({ length: 9 }, (_, k) => [x0 + (k / 8) * len, y + Math.sin(k * 0.8 + i) * 0.02, z + (k / 8) * skew]);
    S.tube(pts, (t) => r * (1.04 - t * 0.14), (t, up, k, j) => (up > 0.7 && hash3(k, j, seed + i, 8) > 0.5 ? 0x77727a : char[Math.floor(hash3(k, j, seed + i, 9) * 4)]), { sides: 8, seed: seed + i, rough: 0.16, foot: 0.75 });
    for (const [e, d] of [[pts[0], -1], [pts[8], 1]]) {
      S.rings(e, [d, 0, 0], r * 0.92, { wood: 0x4a3024, bark: 0x1c1816, seed: seed + i, count: 2 });
      G.flat(outline(0, 0, r * 0.3, 6, seed + i + d, 0.5).map(([a, b]) => [e[0] + d * 0.018, e[1] + a, e[2] + b]), [d, 0, 0], 0xff7a24);
    }
    // Splits along the grain with coals in them.
    for (let k = 0; k < 6; k++) {
      const p = pts[1 + Math.floor(hash3(k, i, seed, 10) * 6)];
      const a = hash3(k, i, seed, 11) * 3.6 - 0.25;
      const n = [0, Math.sin(a), Math.cos(a)];
      const o = [p[0], p[1] + n[1] * r * 1.03, p[2] + n[2] * r * 1.03];
      const l = 0.12 + hash3(k, i, seed, 12) * 0.2;
      const s = [0, n[2] * 0.02, -n[1] * 0.02];
      G.flat([[o[0] - l, o[1], o[2]], [o[0], o[1] + s[1], o[2] + s[2]], [o[0] + l, o[1], o[2]], [o[0], o[1] - s[1], o[2] - s[2]]], n, [0xff5a14, 0xff8a24, 0xe03a0a][k % 3]);
    }
    if (i !== 1) S.prism([pts[3 + i][0], y + r * 0.6, pts[3 + i][2]], [0.3, 0.7, i ? 0.8 : -0.8], 0.42, 0.075, 0x2a2422, { sides: 5, shoulder: 0.8, tip: 0x5a5450 });
  }
  S.mound(0, 0, [1.9, 1.15], 0.13, [0x5c5c64, 0x4e4e56, 0x6a6a72], { seed, rings: 2, sides: 11 });
  for (let k = 0; k < 6; k++) {
    const a = k * 1.2 + seed;
    (k % 3 ? S : G).lump([Math.cos(a) * 1.3, 0.05, Math.sin(a) * 0.95], [0.08, 0.05, 0.07], k % 3 ? 0x2a2422 : 0xff6a1a, { n: 6, seed: k });
  }
  return partsOf(S, G);
}

/** Bones the fire picked clean: a spine and ribs, scorched brown at the root, ash heaped along them. */
export function buildBoneRibs(seed) {
  const S = new Cutter();
  ribCage(S, seed + 4, { bone: BONES.old, half: 2.6, tall: 2.5, wide: 1.12, y: 0.24 });
  for (let k = 0; k < 6; k++) S.mound(-2.2 + k * 0.88, (hash3(k, seed, 1, 6) - 0.5) * 0.8, [0.75, 0.5], 0.17, ASHES, { seed: seed + k, rings: 2, sides: 8 });
  return partsOf(S);
}

/** Skulls heaped in the ash, some with their jaws, one fallen on its side, an ember glowing behind an eye. */
export function buildSkullPile(seed) {
  const S = new Cutter();
  const G = new Cutter();
  const lit = { S: G, color: 0xff7a24 };
  skull(S, [-0.6, 0.42, 0.02], 0.4, -0.35, { bone: BONES.old, seed });
  skull(S, [0.32, 0.4, -0.42], 0.39, 0.5, { bone: BONES.burnt, seed: seed + 1, jaw: false, glow: seed % 2 ? lit : null });
  skull(S, [0.12, 0.38, 0.48], 0.38, 0.15, { bone: BONES.old, seed: seed + 2 });
  skull(S, [-0.17, 0.98, 0.02], 0.4, -0.1, { bone: BONES.fresh, seed: seed + 3, jaw: false, pitch: 0.12, glow: seed % 2 ? null : lit });
  skull(S, [0.86, 0.3, 0.3], 0.29, 1.3, { bone: BONES.burnt, seed: seed + 4, jaw: false });
  for (let k = 0; k < 5; k++) {
    const a = k * 1.35 + seed;
    longBone(S, [Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6], [Math.cos(a + 0.5) * 1.12, 0.1, Math.sin(a + 0.5) * 1.12], 0.055, { bone: k % 2 ? BONES.burnt : BONES.old, seed: seed + k });
  }
  S.mound(0, 0, 1.3, 0.2, ASHES, { seed, rings: 3, sides: 11 });
  return partsOf(S, G);
}

/* ------------------------------ battlefield ------------------------------ */

export function buildPlantedSword(seed, holy = false) {
  const M = new VoxelModel(18, 46, 18);
  const lean = (seed % 3) - 1;
  const blade = holy ? STEEL : DARKSTEEL;
  const trim = holy ? [0xe6b94a, 0xf3cf63] : [0x7a1010, 0xa01818];
  for (let y = 0; y < 30; y++) {
    const x = 9 + Math.round(lean * y * 0.08);
    const w = y < 26 ? 1 : 0;
    for (let a = -w; a <= w; a++) M.set(x + a, y, 9, jitter(blade[Math.floor(hash3(x, y, a, seed) * blade.length)], 0.03, hash3(x, y, a, 2)));
    M.set(x, y, 8, blade[2]);
    M.set(x, y, 10, blade[0]);
    if (holy && y > 6 && y % 5 === 0) M.set(x, y, 11, 0x7fc4ff, true);
    if (!holy && y > 6 && y % 6 === 0) M.set(x, y, 11, 0xff5a14, true);
  }
  const gx = 9 + Math.round(lean * 30 * 0.08);
  M.box(gx - 5, 30, 8, gx + 6, 32, 11, (x, y, z) => trim[(x + y) & 1]);
  M.box(gx - 1, 32, 9, gx + 1, 40, 10, (x, y, z) => (holy ? 0xdcd7c8 : 0x2a2230));
  M.box(gx - 2, 40, 8, gx + 3, 42, 11, (x, y, z) => trim[1]);
  blob(M, 9, 0.5, 9, 6, 1.4, 6, (x, y, z) => ash(x, y, z, seed), seed, 0.7);
  return bundle([[M, 0.125, 9, 0, 9]]);
}

export function buildBrokenShield(seed, holy = false) {
  const M = new VoxelModel(22, 22, 14);
  const body = holy ? [0xe8e5dc, 0xd8d4c8] : [0x2a2a30, 0x35353d];
  const rim = holy ? 0xe6b94a : 0x5a5a66;
  for (let y = 0; y < 18; y++) {
    const half = Math.round(8 - Math.max(0, y - 9) * 0.9);
    for (let x = -half; x <= half; x++) {
      if (hash3(x, y, seed, 3) > 0.94 && y > 11) continue;
      const edge = Math.abs(x) === half || y === 17 || y === 0;
      const c = edge ? rim : body[(x + y) & 1];
      M.set(11 + x, y + 2, 6 + Math.round(Math.abs(x) * 0.06), c);
    }
  }
  if (holy) {
    M.box(10, 6, 5, 13, 16, 6, 0x4a90e8, true);
    M.box(7, 11, 5, 16, 13, 6, 0x4a90e8, true);
  } else {
    M.box(8, 9, 5, 15, 12, 6, 0xff4a14, true);
    M.set(9, 13, 5, 0xff4a14, true);
    M.set(14, 13, 5, 0xff4a14, true);
  }
  for (let i = 0; i < 5; i++) M.line(11, 2 + i, 6, 11 + (i - 2) * 2, 0, 6, rim, 1);
  return bundle([[M, 0.125, 11, 0, 7]]);
}

export function buildBattleBanner(seed, holy = false) {
  const M = new VoxelModel(30, 80, 12);
  const pole = holy ? [0xd8d4c8, 0xe6b94a] : [0x2a2a30, 0x4a4a54];
  M.box(5, 0, 5, 7, 74, 7, (x, y) => pole[(y >> 2) & 1]);
  M.box(4, 74, 4, 8, 78, 8, holy ? 0xf3cf63 : 0xff5a14, !holy);
  M.box(3, 70, 5, 28, 72, 7, holy ? 0xe6b94a : 0x4a4a54);
  const cloth = holy ? [0xf2f0ea, 0xe0e0e8] : [0x6a0e12, 0x8a1218];
  const edge = holy ? 0xe6b94a : 0x2a0608;
  for (let y = 22; y < 70; y++) {
    const tatter = Math.floor(hash3(y, seed, 1, 4) * 2.2) + (y < 34 ? Math.floor((34 - y) * 0.35) : 0);
    for (let x = 7; x < 27 - tatter; x++) {
      const c = y === 22 + Math.floor(hash3(x, seed, 2, 4) * 3) ? edge : cloth[((x >> 1) + (y >> 3)) & 1];
      M.set(x, y, 6, c);
    }
  }
  if (holy) {
    M.box(15, 40, 6, 19, 62, 7, 0x4a90e8, true);
    M.box(10, 52, 6, 24, 56, 7, 0x4a90e8, true);
  } else {
    for (let k = 0; k < 8; k++) M.box(12 + (k < 4 ? k : 7 - k) * 0 + k, 40 + Math.abs(k - 3.5) * 2, 6, 13 + k, 62 - Math.abs(k - 3.5) * 2, 7, 0x1a0406);
    M.box(14, 48, 6, 18, 56, 7, 0xff5a14, true);
  }
  blob(M, 6, 0.5, 6, 4.5, 1.2, 4.5, (x, y, z) => ash(x, y, z, seed), seed, 0.6);
  return bundle([[M, 0.125, 6, 0, 6]]);
}

export function buildArmorPile(seed, holy = false) {
  const M = new VoxelModel(24, 14, 24);
  const pal = holy ? [0xd8d4c8, 0xc4c0b4, 0xe6b94a] : [0x2a2a32, 0x3a3a44, 0x5a1a1a];
  blob(M, 12, 3, 12, 8, 3, 8, (x, y, z) => pal[Math.floor(hash3(x >> 1, y, z >> 1, seed) * 3)], seed, 0.9);
  blob(M, 9, 5.5, 11, 3.4, 2.4, 3.4, (x, y, z) => pal[(x + z) & 1], seed + 1, 0.2);
  M.box(14, 4, 14, 17, 11, 15, pal[2]);
  blob(M, 12, 0.5, 12, 11, 1.4, 11, (x, y, z) => ash(x, y, z, seed), seed + 2, 0.7);
  return bundle([[M, 0.125, 12, 0, 12]]);
}

export function buildBrokenCatapult(seed) {
  const M = new VoxelModel(54, 40, 40);
  const wood = (x, y, z) => shade(charred(x, y, z, seed), hash3(x, y, z, 5) > 0.7 ? 1.7 : 1.3);
  M.box(6, 3, 8, 48, 6, 11, wood);
  M.box(6, 3, 29, 48, 6, 32, wood);
  M.box(10, 6, 8, 13, 22, 11, wood);
  M.box(10, 6, 29, 13, 22, 32, wood);
  M.box(10, 20, 8, 13, 23, 32, wood);
  M.line(12, 22, 20, 40, 30, 20, wood, 3);
  M.line(26, 4, 20, 46, 2, 20, wood, 3);
  blob(M, 42, 3, 20, 4, 2, 4, (x, y, z) => basalt(x, y, z, seed), seed, 0.5);
  for (const wx of [14, 40]) for (const wz of [6, 34]) blob(M, wx, 5, wz, 5, 5, 1.6, (x, y, z) => (Math.hypot(x - wx, y - 5) < 2 ? 0x4a4038 : wood(x, y, z)), seed, 0.1);
  M.box(24, 6, 22, 25, 12, 23, 0xff5a14, true);
  return bundle([[M, 0.125, 27, 0, 20]]);
}

export function buildBallista(seed, holy = false) {
  const M = new VoxelModel(40, 28, 40);
  const wood = holy ? [0xb9a07a, 0xa88f68] : [0x2c241f, 0x241d19];
  const trim = holy ? 0xe6b94a : 0x5a5a66;
  M.box(16, 0, 10, 24, 10, 30, (x, y, z) => wood[(x + z) & 1]);
  M.box(18, 10, 14, 22, 18, 26, wood[0]);
  M.box(8, 14, 18, 32, 17, 21, trim);
  M.line(8, 15, 20, 20, 15, 4, 0x6a604a, 1);
  M.line(32, 15, 20, 20, 15, 4, 0x6a604a, 1);
  M.line(20, 16, 6, 20, 16, 36, wood[1], 2);
  M.set(20, 16, 37, holy ? 0xdcd7c8 : 0xff5a14, !holy);
  return bundle([[M, 0.125, 20, 0, 20]]);
}

export function buildPikeStake(seed, holy = false) {
  const M = new VoxelModel(16, 62, 16);
  M.box(7, 0, 7, 9, 52, 9, (x, y, z) => shade(charred(x, y, z, seed), 1.6));
  for (let k = 0; k < 6; k++) M.box(7, 52 + k, 7, 9, 53 + k, 9, k > 3 ? 0x9ca3ae : DARKSTEEL[0]);
  blob(M, 8, 44, 8, 3.4, 3.6, 3.4, (x, y, z) => bone(x, y, z, seed), seed, 0.1);
  M.set(7, 45, 11, 0x1a1612);
  M.set(9, 45, 11, 0x1a1612);
  M.set(7, 45, 11, holy ? 0x4a90e8 : 0xff4a14, true);
  M.set(9, 45, 11, holy ? 0x4a90e8 : 0xff4a14, true);
  blob(M, 8, 0.5, 8, 5, 1.2, 5, (x, y, z) => ash(x, y, z, seed), seed, 0.7);
  return bundle([[M, 0.125, 8, 0, 8]]);
}

/* -------------------------------- brazier -------------------------------- */

export function buildBrazier(seed, holy = false) {
  const M = new VoxelModel(22, 40, 22);
  const iron = holy ? [0xd8d4c8, 0xc8c4b8] : [0x26262e, 0x30303a];
  const trim = holy ? 0xe6b94a : 0x6a1a14;
  const fire = holy ? [0x4a90e8, 0x7fc4ff, 0xbfe4ff] : [0xff4a14, 0xff7a24, 0xffb236];
  M.box(8, 0, 8, 14, 3, 14, (x, y, z) => iron[(x + z) & 1]);
  M.box(10, 3, 10, 12, 18, 12, (x, y, z) => iron[(y >> 1) & 1]);
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) M.line(11, 4, 11, 11 + dx * 5, 0, 11 + dz * 5, iron[0], 1);
  for (let y = 18; y < 24; y++) {
    const r = 3 + (y - 18) * 1.1;
    for (let z = 0; z < 22; z++)
      for (let x = 0; x < 22; x++) {
        const d = Math.hypot(x + 0.5 - 11, z + 0.5 - 11);
        if (d <= r && d > r - 1.4) M.set(x, y, z, y === 23 ? trim : iron[(x + z) & 1]);
        else if (y === 18 && d <= r) M.set(x, y, z, iron[0]);
      }
  }
  for (let y = 19; y < 36; y++) {
    const t = (y - 19) / 17;
    const r = Math.max(0.6, 5.2 * (1 - t) * (0.7 + 0.3 * Math.sin(y * 1.7 + seed)));
    for (let z = -6; z <= 6; z++)
      for (let x = -6; x <= 6; x++) {
        if (Math.hypot(x, z) > r) continue;
        const c = t < 0.35 ? fire[0] : t < 0.7 ? fire[1] : fire[2];
        if (hash3(x, y, z, seed) > 0.25 + t * 0.4) M.set(11 + x, y, 11 + z, c, true);
      }
  }
  return bundle([[M, 0.125, 11, 0, 11]]);
}

export function buildObelisk(seed, holy = false) {
  const M = new VoxelModel(24, 76, 24);
  const stone = holy ? [0xe9e6df, 0xd8d4cb, 0xf0eee8] : [0x23232a, 0x2c2c34, 0x1a1a20];
  const trim = holy ? 0xe6b94a : 0x5a5a66;
  const c = 12;
  for (let y = 0; y < 60; y++) {
    const r = 6.5 - y * 0.06;
    for (let z = 0; z < 24; z++)
      for (let x = 0; x < 24; x++)
        if (Math.max(Math.abs(x + 0.5 - c), Math.abs(z + 0.5 - c)) <= r) M.set(x, y, z, stone[Math.floor(hash3(x >> 1, y >> 2, z >> 1, seed) * 3)]);
  }
  for (let k = 0; k < 14; k++) {
    const r = 3.2 - k * 0.23;
    for (let z = 0; z < 24; z++)
      for (let x = 0; x < 24; x++) if (Math.max(Math.abs(x + 0.5 - c), Math.abs(z + 0.5 - c)) <= r) M.set(x, 60 + k, z, stone[(k & 1) + 1]);
  }
  for (let y = 6; y < 54; y += 2) {
    const wob = (y >> 1) % 4 === 0 ? 0 : 1;
    if (wob) continue;
    M.box(c - 1, y, c + 6, c + 1, y + 1, c + 7, holy ? 0x4a90e8 : 0xff5a14, true);
  }
  M.box(c - 8, 0, c - 8, c + 8, 4, c + 8, (x, y, z) => stone[(x + z) % 3]);
  M.box(c - 7, 4, c - 7, c + 7, 6, c + 7, trim);
  return bundle([[M, 0.125, c, 0, c]]);
}

export function buildVolcanicModels() {
  return {
    ashTrees: [1, 2, 3, 4].map((s) => buildAshTree(s)),
    thornBushes: [1, 2, 3].map((s) => buildThornBush(s)),
    emberBlooms: [1, 2, 3].map((s) => buildEmberBloom(s)),
    obsidianSpires: [1, 2, 3].map((s) => buildObsidianSpire(s)),
    rocks: [1, 2, 3, 4].map((s) => buildBasaltRock(s)),
    boulders: [1, 2].map((s) => buildBasaltRock(s + 10, true)),
    ashMounds: [1, 2, 3, 4].map((s) => buildAshMound(s)),
    vents: [1, 2].map((s) => buildMagmaVent(s)),
    logs: [1, 2].map((s) => buildCharredLogs(s)),
    ribs: [1, 2].map((s) => buildBoneRibs(s)),
    skulls: [1, 2].map((s) => buildSkullPile(s)),
    swordsHoly: [1, 2, 3].map((s) => buildPlantedSword(s, true)),
    swordsDemon: [1, 2, 3].map((s) => buildPlantedSword(s, false)),
    shieldsHoly: [1, 2].map((s) => buildBrokenShield(s, true)),
    shieldsDemon: [1, 2].map((s) => buildBrokenShield(s, false)),
    bannersHoly: [1, 2].map((s) => buildBattleBanner(s, true)),
    bannersDemon: [1, 2].map((s) => buildBattleBanner(s, false)),
    armorHoly: [1, 2].map((s) => buildArmorPile(s, true)),
    armorDemon: [1, 2].map((s) => buildArmorPile(s, false)),
    catapults: [1, 2].map((s) => buildBrokenCatapult(s)),
    ballistaHoly: [buildBallista(1, true)],
    ballistaDemon: [buildBallista(2, false)],
    stakesHoly: [1, 2].map((s) => buildPikeStake(s, true)),
    stakesDemon: [1, 2].map((s) => buildPikeStake(s, false)),
    brazierDemon: [buildBrazier(1, false)],
    brazierHoly: [buildBrazier(2, true)],
    obeliskDemon: [buildObelisk(1, false)],
    obeliskHoly: [buildObelisk(2, true)],
  };
}
