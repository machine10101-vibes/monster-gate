import { RNG, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { grownAll } from './grownMesh.js';
import { Cutter, lerp3, outline, partsOf } from './cutKit.js';
import { BONES, longBone, ribCage, skull } from './boneKit.js';
import { Sprout, fade, join } from './plantKit.js';
import * as K from './treeKit.js';
import { fieldRock } from './rockSculpt.js';
import { ASH_SHEET, ASH_TONES, buildDrift } from './driftModel.js';
import { buildArmorPile, buildBallista, buildBattleBanner, buildBrazier, buildBrokenCatapult, buildBrokenShield, buildObelisk, buildPikeStake, buildPlantedSword } from './warGear.js';

export { buildArmorPile, buildBallista, buildBattleBanner, buildBrazier, buildBrokenCatapult, buildBrokenShield, buildObelisk, buildPikeStake, buildPlantedSword };

/** Props for the volcanic wasteland: charred trees, obsidian, vents and bones. The battlefield's are in warGear.js. */

const CHAR_C = [0x1c1714, 0x241d19, 0x2c241f, 0x161210];

const charred = (x, y, z, s = 0) => jitter(CHAR_C[Math.floor(hash3(x, y, z, 920 + s) * CHAR_C.length)], 0.03, hash3(x, y, z, 921 + s));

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
  return join([...grownAll([K.entry(L)]), S.part(), G.part('glow')]);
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
export const buildAshMound = (seed) => buildDrift(seed, ASH_TONES, ASH_SHEET, 0xe04a0a);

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
