import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { VARK } from '../data/varkarn.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN, pieces } from './joinery.js';
import { trio } from './dwarfKit.js';
import { TAU, UP, along, bedded, between, blobby, go, lerp3, limb, polar, ribbon, shell, shoulder, stonesRound, sub, vein, wander } from './formKit.js';
import { crate, lantern, pot, ropeCoil } from './furnish.js';
import { carcass, fang } from './dragonBones.js';

/**
 * What stands in the Ironhide Hollow (src/world/varkarnDen.js): amber crystal, the wing cases and tusks Varkarn has shed,
 * wind-cut sandstone, beetle clutches and burrows, the stones of the people who sealed it and the camp of the ones who dug
 * it open again. Every piece is shaped by its seed alone.
 */

const SAND = { lo: 0x7e4320, hi: 0xd09356 };
const DRIFT = [0xa4703a, 0xc09054, 0xd8ae74];
const AMBER = { lo: 0x8a3404, mid: 0xe8820e, hi: 0xffc24a, tip: 0xfff4cc };
const WOOD = { lo: 0x4a2f1a, mid: 0x7a5230, hi: 0x9c6e42 };
const BLEACHED = { lo: 0x9a7e54, mid: 0xc8b084, hi: 0xf2e2ba, pit: 0x4a3018 };

/** Sandstone, from its dark beds (0) to its pale ones (1). */
const sandstone = (t) => mix(SAND.lo, SAND.hi, clamp(t, 0, 1));
const RUBBLE = [0.25, 0.45, 0.6, 0.8].map(sandstone);
/** Sand the wind has laid down: a low heap about (x, z), `r` across each way, `h` high, that runs out into the ground. */
function drift(K, x, z, [rx, rz], h, seed, y = -0.04) {
  const nu = 11;
  K.of(SKIN.EARTH);
  shell(K, nu, 4, (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const t = 1 - j / 4;
    const a = (k / nu) * TAU + seed;
    const r = t * (0.86 + hash3(k, seed, 1, 679) * 0.28);
    return [x + Math.cos(a) * r * rx + (1 - t) * rx * 0.16, y + h * Math.cos((t * Math.PI) / 2) ** 1.4, z + Math.sin(a) * r * rz];
  }, null, { wrap: true, smooth: 1, paint: (i, j) => mix(DRIFT[0], DRIFT[2], clamp(j * 0.24 + (hash3(i, j, seed, 678) - 0.5) * 0.24, 0, 1)) });
}
/** The light in a vein of amber. */
const amberLight = (t) => (t < 0.55 ? VARK.crystalHi : VARK.crystal);

/** One prism of amber: burnt dark where it leaves the rock, clear at the tip, each of its faces with a depth of its own. */
function prism(G, p, d, len, r, seed) {
  G.next().crystal(p, d, len, r, (t, s) => shade(mix(AMBER.mid, AMBER.hi, 0.1), [1.06, 0.74, 0.94, 0.64, 1, 0.82][s % 6]), { sides: 6, bands: 2, seed, shoulder: 0.76, neck: 0.9, foot: 0.36, tip: mix(AMBER.hi, AMBER.mid, 0.2) });
}

/** Amber grown out of a boss of sandstone: one tall prism, the rest leaning away from it. `n` prisms, `tall` of 27 is about three metres. */
export function buildAmberCluster(seed, { n = 6, tall = 27, wide = 1 } = {}) {
  const [K, G] = trio(seed);
  const u = 0.109;
  const h = (k, q) => hash3(k, q, seed, 680);
  const beds = [[0.17, 0.05, sandstone(0.35)], [0.12, -0.06, sandstone(0.7)], [0.16, -0.02, sandstone(0.5)]];
  bedded(K, seed, { h: 0.36, R: (q, y) => (1.06 - y * 1.1) * wide * (0.82 + vnoise(Math.cos(q) * 1.6 + 7, Math.sin(q) * 1.6 + 7, seed) * 0.4), beds, nu: 11, top: sandstone(0.6), tops: DRIFT[2], rough: 0.12, lap: 0.04, crown: 0.1, smooth: 0.2 });
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + (h(k, 1) - 0.5) * 0.8;
    const out = (k ? 2.8 + h(k, 2) * 3.2 : 0.8) * wide * u;
    const lean = k ? 0.22 + h(k, 3) * 0.28 : 0.06;
    const len = (k ? tall * (0.34 + h(k, 4) * 0.38) : tall) * u;
    const r = (k ? 1.5 + h(k, 5) * 0.95 : 2.8 + h(k, 5) * 0.7) * wide * u * 1.12;
    const d = [Math.cos(a) * lean, 1, Math.sin(a) * lean];
    prism(G, polar(a, out, 0.1), d, len, r, seed * 7 + k);
    // A splinter beside it.
    if (k % 2) prism(G, polar(a + 0.4, out + r, 0.12), [d[0] * 1.8, 1, d[2] * 1.8], len * 0.42, r * 0.5, seed * 7 + k + 40);
  }
  return pieces(K, G);
}

/** The heart of the vein: a crown of amber prisms taller than Varkarn, bursting out of the sandstone. Its back is to -z. */
export function buildVeinHeart() {
  const [K, G] = trio(11);
  K.footHigh = 1.4;
  // [out along the wall, forward, height, half width, lean along, lean forward]
  const spires = [
    [0, 0, 12.6, 1.19, 0, 0.02], [-2.04, 0.34, 9.5, 0.95, -0.09, 0.03], [2.04, 0.17, 10.2, 0.99, 0.08, 0.02], [-3.74, 0.68, 6.8, 0.78, -0.19, 0.06],
    [3.74, 0.68, 7.5, 0.82, 0.17, 0.05], [-1.02, 1.53, 5.8, 0.68, -0.08, 0.16], [1.36, 1.7, 5.1, 0.65, 0.1, 0.18], [-4.93, 1.19, 3.74, 0.54, -0.3, 0.1],
    [5.1, 1.19, 4.25, 0.58, 0.28, 0.1], [-2.72, 2.04, 3.4, 0.51, -0.16, 0.26], [3.06, 2.21, 3.06, 0.48, 0.18, 0.28], [0.17, 2.72, 2.55, 0.44, 0.02, 0.36],
  ];
  // The rock it breaks out of: beds heaved up round the foot of each spire, in steps.
  const [nu, nv] = [28, 15];
  const at = (i, j) => {
    const [x, z] = [((i / nu) * 2 - 1) * 6.25 + (hash3(i, j, 1, 681) - 0.5) * 0.24, -2.35 + (j / nv) * 6.5 + (hash3(i, j, 2, 681) - 0.5) * 0.24];
    if (i === 0 || i === nu || j === nv) return [x * (j === nv ? 0.9 : 1), -0.1, z];
    const heave = Math.max(...spires.map(([sx, sz, , r]) => 1 - Math.hypot(x - sx, z - sz) / (r + 1.02)));
    const top = 0.75 + Math.max(0, heave) * 1.36 + vnoise(x * 0.94 + 20, z * 0.94 + 20, 9) * 0.85 - (Math.abs(x) / 6.3) ** 3 * 1.36 - Math.max(0, z - 1.4) * 0.52;
    const step = top / 0.42;
    return [x, Math.max(-0.08, (Math.floor(step) + clamp((step % 1) * 2.4 - 0.7, 0, 1)) * 0.42), z];
  };
  shell(K, nu, nv, at, null, { smooth: 0.15, paint: (i, j, p) => shade(sandstone(0.3 + hash3(Math.round(p[1] / 0.42), 4, 1, 682) * 0.55), 0.9 + hash3(i, j, 3, 682) * 0.2) });
  const spot = between(at, nv);
  for (let k = 0; k < 11; k++) vein(K, G, spot, wander(k + 3, 2 + k * 2.4, 14.2, (k - 5) * -0.05, -0.75, 8, 0.7), (t) => 0.09 * (1 - t * 0.7) * Math.min(1, t * 5 + 0.2), amberLight, { lift: 0.04, lip: 0x5a2c10 });
  spires.forEach(([x, z, h, r, dx, dz], k) => prism(G, [x, 0.3, z], [dx, 1, dz], h, r, k + 3));
  // Blocks thrown off it as it grew.
  for (let k = 0; k < 12; k++) {
    const x = -5.6 + k * 1.02;
    const s = 0.28 + hash3(k, 1, 5, 683) * 0.34;
    K.chunk([x, s * 0.3, 3.1 - (Math.abs(x) / 6) ** 2 * 1.3 + hash3(k, 2, 5, 683) * 0.7], [s, s * 0.7, s * 0.8], RUBBLE[k % 4], { n: 7, seed: k, turn: k, under: 0.45 });
  }
  return pieces(K, G);
}

/**
 * A pillar the wind has cut: narrow at the waist, flared at the foot and under the roof, its hard beds standing proud of
 * its soft ones, amber showing in the cracks low down. Its foot is at y 0.
 */
export function buildWindPillar(seed, radius, height = 13) {
  const [K, G] = trio(seed);
  K.footHigh = 1.8;
  const beds = Array.from({ length: 24 }, (_, n) => [0.48 + Math.floor(hash3(n, 1, 7, seed) * 5) * 0.24, (n % 2 ? -0.14 : 0.16) + hash3(n, 2, 7, seed) * 0.12, sandstone(0.05 + hash3(n, 3, 7, seed) * 0.7)]);
  const R = (q, y) => {
    const t = y / height;
    const flare = Math.max(0, 1 - t / 0.12) ** 1.7 * 1.2 + Math.max(0, (t - 0.74) / 0.26) ** 1.5 * 1.35 - Math.sin(t * Math.PI) * 0.18;
    return (radius * 0.86 + flare) * (1 + (vnoise(Math.cos(q) * 2 + 9, Math.sin(q) * 2 + 9 + y * 0.125, seed) - 0.5) * 0.26);
  };
  const { spot, nv } = bedded(K, seed, { h: height, R, beds, nu: 17, top: sandstone(0.7), tops: DRIFT[1], rough: 0.2, lap: 0.1, crown: 0.15, smooth: 0.55 });
  for (let k = 0; k < 7; k++) vein(K, G, spot, wander(seed * 3 + k, k * 2.45 + hash3(k, seed, 1, 684), hash3(k, seed, 2, 684) * nv * 0.26, 0.05, nv * 0.05, 7, 0.5), (t) => 0.1 * Math.sin(Math.PI * clamp(t, 0.05, 0.96)) + 0.006, amberLight, { lift: 0.05, lip: 0x5a2c10 });
  stonesRound(K, radius + 0.85, 11, 0.42, RUBBLE, seed, { spread: 0.16 });
  return pieces(K, G);
}

/**
 * A wing case Varkarn has shed, as big as a house: a long pointed shell, bowed both ways, grooved from root to tip,
 * rimmed and banded in old gold, horns down its keel, split where it tore loose with the vein's light in the splits.
 * It stands on its broad end, its outside to +z.
 */
export function buildShedCase(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 1.6;
  const tall = 7.75;
  const [nu, nv] = [22, 24];
  const broken = hash3(seed, 1, 1, 9) > 0.5 ? 1 : -1;
  const half = (v) => (v < 0.24 ? 0.8 + v * 0.83 : Math.max(0.03, Math.cos(((v - 0.24) / 0.76) ** 1.5 * 1.52))) * 3.3;
  // Its plates lap from the root up: six of them, each lip a little proud of the next.
  const lap = (u, v) => (v * 6 + Math.abs(u) * 0.8) % 1;
  const face = (u, v, off = 0) => {
    const w = half(v);
    // One lower corner is broken away.
    const lift = u * broken > 0.42 ? Math.max(0, 0.13 + (u * broken - 0.42) * 0.42 - v) * (1 - v * 6 > 0 ? 1 : 0) : 0;
    return [u * w, (v + lift) * tall, ((1 - u * u) * 11 + Math.sin(v * Math.PI) * 7) * 0.15 * (w / 3.3) ** 0.35 + off];
  };
  const at = (i, j) => {
    const [u, v] = [(i / nu) * 2 - 1, j / nv];
    const groove = i % 2 && Math.abs(u) > 0.1 && i > 0 && i < nu;
    return face(u, v, (groove ? -0.1 : 0.03) + lap(u, v) * 0.13);
  };
  K.of(SKIN.BONE);
  shell(K, nu, nv, at, null, {
    side: -1, smooth: 0.5,
    paint: (i, j) => {
      const [u, v] = [(i / nu) * 2 - 1, j / nv];
      const p = Math.floor(v * 6 + Math.abs(u) * 0.8);
      const c = mix(VARK.plate, VARK.plateHi, clamp(0.12 + lap(u, v) * 0.55 + (hash3(i, p, seed, 685) - 0.5) * 0.3 + (Math.abs(u) < 0.3 ? 0.2 : 0), 0, 1));
      return i % 2 && Math.abs(u) > 0.1 ? mix(c, VARK.plateLo, 0.6) : c;
    },
  });
  // Inside: smooth, dark, ribbed across where the plates join.
  shell(K, nu / 2, nv / 2, (i, j) => face((i / nu) * 4 - 1, (j / nv) * 2, -0.22), null, { smooth: 0.8, paint: (i, j) => shade(VARK.plateLo, 0.9 + (j % 2) * 0.35) });
  const spot = between(at, nv);
  // The gold: a band along the lip of every plate, and the rim all round.
  for (let k = 1; k < 6; k++) {
    const pts = [];
    for (let i = 1; i < nu; i++) {
      const u = (i / nu) * 2 - 1;
      const v = (k - Math.abs(u) * 0.8) / 6;
      if (v > 0.03 && v < 0.94) pts.push(go(spot(i, v * nv - 0.3), [0, 0, 1], 0.07));
    }
    if (pts.length > 2) ribbon(K, pts, pts.map((p) => [p[0] * 0.25, 0, 1]), (t, q) => 0.1 + (q % 2) * 0.025, (t, q) => (q % 2 ? VARK.gold : VARK.goldHi), { stuff: SKIN.BRASS, lift: 0.05 });
  }
  const rim = [...along((t) => face(-1, t, -0.08), 13), ...along((t) => face(1, 1 - t, -0.08), 13)];
  limb(K.of(SKIN.BRASS), rim, (t) => 0.17 * (1 - Math.exp(-(((t - 0.5) * 12) ** 2)) * 0.5), null, { sides: 6, up: [0, 0, 1], smooth: 0.6, paint: (t, q, k, j) => mix(VARK.goldLo, VARK.goldHi, clamp(0.45 + Math.cos(q) * 0.35 + (hash3(k, j, seed, 686) - 0.5) * 0.4, 0, 1)) });
  // Horns down the keel, hooked toward the tip.
  for (let k = 0; k < 6; k++) {
    const p = face(0, 0.13 + k * 0.135, 0.02);
    fang(K, p, [0, 0.28, 0.72 - k * 0.05], 0.24, { lo: VARK.tuskLo, mid: VARK.tusk, hi: VARK.tuskHi, pit: VARK.tuskLo }, { bow: [0, 0.75, 0], rings: 4, sides: 6, seed: k, root: 0.1 });
  }
  // The split, and lesser ones off it.
  const crack = along((t) => {
    const y = (0.12 + t * 0.7) * nv;
    return [(seed % 2 ? 14.6 : 7.4) + Math.sin(t * 7.5 + seed) * 2.6 + Math.sin(t * 21) * 0.5, y];
  }, 17);
  vein(K, G, spot, crack, (t) => 0.1 * Math.sin(Math.PI * clamp(t, 0.03, 0.98)) + 0.01, amberLight, { side: -1, lift: 0.12, lip: VARK.plateLo });
  for (let k = 0; k < 4; k++) {
    const [i, j] = crack[3 + k * 4];
    vein(K, G, spot, wander(seed + k, i, j, k % 2 ? 0.9 : -0.9, 0.5, 3, 0.4), (t) => 0.06 * (1 - t) + 0.004, amberLight, { side: -1, lift: 0.12, lip: VARK.plateLo });
  }
  // Sand drifted against its foot.
  for (let k = 0; k < 4; k++) drift(K, -2.02 + k * 1.35, 0.8 + (k === 1 || k === 2 ? 0.75 : 0), [1.3, 0.85], 0.46, seed + k);
  return pieces(K, G);
}

/** A beetle's clutch in its scrape of flung sand: amber eggs with a grub curled in each, webbed together with resin; one has hatched. */
export function buildEggClutch(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.EARTH);
  const nu = 20;
  const prof = [[1.7, -0.05], [1.5, 0.2], [1.24, 0.42], [1.0, 0.32], [0.72, 0.1], [0, 0.07]];
  shell(K, nu, 5, (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const [r, y] = prof[j];
    const n = hash3(k, j, seed, 687) - 0.5;
    return polar((k / nu) * TAU, r * (1 + n * 0.16), j ? y * (1 + n * 0.7) : y);
  }, null, { wrap: true, smooth: 0.6, paint: (i, j) => mix(DRIFT[0], DRIFT[2], clamp([0.0, 0.5, 0.95, 0.6, 0.2, 0.1][j] + (hash3(i, j, seed, 688) - 0.5) * 0.3, 0, 1)) });
  const middle = [0, 0.5, 0];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + seed;
    const r = ((k ? 3.5 : 5) + hash3(k, 3, seed, 2) * 0.9) * 0.1;
    const h = r * 1.4;
    const c = polar(a, k ? 0.68 : 0, h + 0.06);
    const [sides, rows] = [11, 8];
    if (k === 3) {
      // Hatched: a cup with a torn lip, the sheen of it still inside.
      const cup = (i, j, off = 0) => {
        const q = ((((i % sides) + sides) % sides) / sides) * TAU;
        const y = -0.98 + (j / 4) * (0.95 + hash3(((i % sides) + sides) % sides, 1, seed, 689) * 0.5);
        return go(c, [Math.cos(q), 0, Math.sin(q)], Math.sqrt(1 - y * y) * r - off).map((v, n) => (n === 1 ? c[1] + y * h : v));
      };
      shell(K, sides, 4, (i, j) => cup(i, j), (i, j) => mix(0xb0702c, 0xe8c080, j / 3), { stuff: SKIN.BONE, wrap: true });
      shell(K, sides, 4, (i, j) => cup(i, j, 0.02), (i, j) => mix(0x5a2a10, 0xc88a40, j / 3), { stuff: SKIN.BONE, wrap: true, side: -1 });
      continue;
    }
    const skin = (off) => (i, j) => {
      const q = (i / sides) * TAU;
      const v = -Math.cos((clamp(j, 0, rows) / rows) * Math.PI);
      const w = r * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.13) + off;
      return [c[0] + Math.cos(q) * w, c[1] + v * h, c[2] + Math.sin(q) * w];
    };
    const at = (i, j) => skin(0)(((i % sides) + sides) % sides, j);
    shell(G, sides, rows, at, null, { wrap: true, smooth: 0, paint: (i, j) => shade(mix(0xa03e04, 0xffb04a, clamp((j / rows) * 1.05 - 0.05, 0, 1)), 0.9 + hash3(i, j, seed + k, 690) * 0.2) });
    const spot = between(skin(0), rows);
    const web = (path, w, color) => vein(K, null, spot, path, w, 0, { lip: color, lift: 0.012 });
    // The grub shows through the shell as a dark curl, on the side away from the others.
    const o = (k ? a : 0.9) / TAU * sides + (k % 2 ? 1.2 : -1.2);
    web(along((t) => [o + Math.cos(0.7 + t * 4.4) * (1.5 - t * 0.6), 3.7 + Math.sin(0.7 + t * 4.4) * (1.55 - t * 0.6)], 11), (t) => 0.036 * (1 - t * 0.7), 0x8a3a0e);
    // Resin in a net over it, and drawn out between it and the rest.
    for (let q = 0; q < 4; q++) web(wander(seed * 5 + k * 7 + q, q * 2.8 + k, 0.6, 0.12 * (q % 2 ? 1 : -1), 0.95, 6, 0.8), 0.011, VARK.crystalLo);
    web(along((t) => [t * sides, 5 + Math.sin(t * TAU * 2 + k) * 0.6], 11), 0.011, VARK.crystalLo);
    if (k) limb(K, along((t) => go(lerp3(go(c, UP, h * 0.35), go(middle, UP, 0.1 + (k % 3) * 0.1), t), UP, -Math.sin(t * Math.PI) * 0.1), 4), (t) => 0.018 + 0.03 * Math.abs(t - 0.5), 0xc87820, { sides: 4, stuff: SKIN.ICE });
  }
  return pieces(K, G);
}

/** The signs of the ones who sealed the Hollow, each a few strokes in a square of 1. */
const SIGNS = [
  [[[0, 0.2], [0.2, 0.6], [0.4, 0.2], [0.6, 0.6], [0.8, 0.2], [1, 0.6]]],
  [[[0, 0.5], [0.5, 0.85], [1, 0.5], [0.5, 0.15], [0, 0.5]], [[0.42, 0.5], [0.58, 0.5]]],
  [[[0.2, 0], [0.2, 1], [0.7, 0.8], [0.2, 0.62]]],
  [[[0.1, 0], [0.5, 0.55], [0.9, 0]], [[0.5, 0.55], [0.5, 1]], [[0.2, 0.8], [0.8, 0.8]]],
  [[[0, 0.1], [0.35, 0.1], [0.35, 0.5], [0.7, 0.5], [0.7, 0.9], [1, 0.9]]],
  [[[0.1, 0.1], [0.9, 0.1]], [[0.1, 0.5], [0.9, 0.5]], [[0.5, 0.1], [0.5, 0.95]]],
  [[[0.5, 0], [0.5, 0.6], [0.15, 0.95]], [[0.5, 0.6], [0.85, 0.95]]],
];

/** A stele of the ones who sealed the Hollow, facing +z: a scarab under a sun, and signs no one reads any more. */
export function buildScarabStele(seed) {
  const [K, G] = trio(seed);
  const [deep, top] = [0.255, 3.9];
  // The stone: dressed square, rounded at its head, worn at the edges; the odd ones have lost a shoulder.
  const rows = [0.24, 0.8, 1.4, 2.0, 2.6, 2.86, 3.1, 3.32, 3.5, 3.66, 3.78, 3.88, 3.9];
  const half = (y) => (y < 3.3 ? 0.765 - y * 0.036 : 0.645 * Math.sqrt(Math.max(0.02, 1 - ((y - 3.3) / 0.62) ** 2)));
  const at = (i, j) => {
    const y = rows[j];
    const n = (q) => (hash3(q, j, seed, 691) - 0.5) * 0.035;
    const [L, R] = [-half(y) + n(1), Math.min(half(y), seed % 2 && y > 2.7 ? 0.62 - (y - 2.7) * 0.72 + hash3(j, 5, seed, 691) * 0.12 : 9) + n(2)];
    const d = deep * (1 - Math.max(0, y - 3.7) * 0.5);
    const b = Math.min(0.045, (R - L) * 0.2);
    return [[R, y, -d], [R, y, d - b], [R - b, y, d], [(L + R) / 2, y, d], [L + b, y, d], [L, y, d - b], [L, y, -d], [(L + R) / 2, y, -d]][((i % 8) + 8) % 8];
  };
  K.of(SKIN.STONE);
  shell(K, 8, rows.length - 1, at, null, { wrap: true, smooth: 0, paint: (i, j) => mix(0xb07840, 0xe8c084, clamp(rows[j] / 5 + 0.12 + (hash3(i, j, seed, 692) - 0.5) * 0.2 + (i === 2 || i === 4 ? 0.12 : 0), 0, 1)) });
  K.next().face(Array.from({ length: 8 }, (_, i) => at(i, rows.length - 1)), UP, 0xe4bc80);
  // Its plinth, three blocks of it.
  for (const [x0, x1, h] of [[-0.93, -0.3, 0.25], [-0.29, 0.34, 0.27], [0.35, 0.93, 0.24]]) K.next().box(x0, 0, -0.42, x1, h, 0.42, sandstone(0.35 + hash3(x0 * 100, 1, seed, 693) * 0.4));
  // The scarab: a round back split down the middle, a head, wings spread, and its forelegs lifted to the sun.
  K.of(SKIN.BRASS);
  blobby(K, [0, 2.58, deep], [0.26, 0.33, 0.1], null, { sides: 12, rows: 6, smooth: 1, paint: (i, j) => mix(VARK.gold, VARK.goldHi, j / 6) });
  blobby(K, [0, 2.94, deep], [0.17, 0.11, 0.085], VARK.gold, { sides: 9, rows: 4, smooth: 1 });
  const cut = (pts, w, c = 0x5a3a12) => ribbon(K, pts, pts.map(() => [0, 0, 1]), w, c);
  cut(along((t) => [0, 2.3 + t * 0.5, deep + 0.1 * Math.sqrt(Math.max(0, 1 - ((2.3 + t * 0.5 - 2.58) / 0.33) ** 2)) + 0.006], 6), 0.012);
  cut(along((t) => [-0.2 + t * 0.4, 2.8 + Math.sin(t * Math.PI) * 0.03, deep + 0.075 * Math.sin(t * Math.PI) + 0.012], 6), 0.012);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const [a, b] = [[s * 0.2, 2.42 + k * 0.085, deep + 0.01], [s * (0.665 - k * 0.022), 2.56 + k * 0.125, deep + 0.01]];
      if (seed % 2 && s > 0 && b[1] > 2.75) b[0] = 0.5;
      limb(K, along((t) => go(lerp3(a, b, t), UP, -Math.sin(t * Math.PI) * 0.05), 4), (t, q) => (0.03 + t * 0.02) * (Math.abs(Math.cos(q)) > 0.7 ? 1.25 : 0.7) * (t > 0.95 ? 0.6 : 1), k % 2 ? VARK.gold : VARK.goldHi, { sides: 6, up: UP, capB: VARK.goldLo });
    }
    limb(K, [[s * 0.12, 2.97, deep + 0.04], [s * 0.24, 3.06, deep + 0.05], [s * 0.2, 3.2, deep + 0.03]], 0.024, VARK.gold, { sides: 5, capB: VARK.goldLo });
    limb(K, [[s * 0.2, 2.42, deep + 0.03], [s * 0.33, 2.33, deep + 0.04], [s * 0.3, 2.2, deep + 0.02]], 0.022, VARK.gold, { sides: 5, capB: VARK.goldLo });
  }
  const sun = [0, 3.31, deep];
  K.turn(sun, 'z', [[0.205, 0], [0.205, 0.035, VARK.goldHi], [0.165, 0.04, VARK.gold], [0.16, 0.012, VARK.goldLo]], { sides: 14 });
  G.disc([0, 3.31, deep + 0.022], 'z', 0.162, VARK.crystal, { sides: 14 });
  G.disc([0, 3.31, deep + 0.026], 'z', 0.09, VARK.crystalHi, { sides: 10 });
  // Signs in rows below, a rule cut between.
  K.of(SKIN.DARK);
  for (let r = 0; r < 4; r++) {
    const y = 0.5 + r * 0.405;
    cut([[-0.56, y - 0.055, deep + 0.004], [0.56, y - 0.055, deep + 0.004]], 0.008, 0x7a4c24);
    for (let k = 0; k < 5; k++) {
      if (hash3(k, r, seed, 694) > 0.9) continue;
      for (const line of SIGNS[Math.floor(hash3(k, r, seed, 695) * SIGNS.length)]) cut(line.map(([a, b]) => [-0.545 + k * 0.224 + a * 0.17, y + b * 0.24, deep + 0.004]), 0.017, 0x4e2a12);
    }
  }
  for (let k = 0; k < 3; k++) drift(K, -0.62 + k * 0.6, 0.3, [0.46, 0.27], 0.2 + (k % 2) * 0.08, seed * 5 + k, -0.03);
  return pieces(K, G);
}

/** A slab of the fallen roof, tilted and half buried, sand banked against it. */
export function buildRoofSlab(seed) {
  const [K, G] = trio(seed);
  const tilt = 0.42 + hash3(seed, 2, 3, 1) * 0.24;
  const thick = 1.3;
  const beds = [[0.52, 0.02, 0.45], [0.2, -0.05, 0.8], [0.3, 0.03, 0.6], [0.4, 0, 0.35]].map(([t, out, c], k) => [t * (0.9 + hash3(k, 1, seed, 696) * 0.2), out, sandstone(c + (hash3(k, 3, seed, 696) - 0.5) * 0.3)]);
  const R = (q) => (((Math.abs(Math.cos(q)) / 1.92) ** 4 + (Math.abs(Math.sin(q)) / 1.34) ** 4) ** -0.25) * (0.86 + vnoise(Math.cos(q) * 2.2 + 9, Math.sin(q) * 2.2 + 9, seed) * 0.26);
  K.in([Math.sin(tilt) * thick * 0.5, 0.65 - Math.cos(tilt) * thick * 0.5, 0], { roll: tilt }, () => {
    const { spot, nu, nv } = bedded(K, seed, { h: thick, R, beds, nu: 18, top: sandstone(0.72), tops: DRIFT[1], rough: 0.24, lap: 0.035, crown: 0.05, smooth: 0 });
    // Its underside, where the raised end shows it.
    K.next().face(Array.from({ length: nu }, (_, i) => spot(i, 0)), [0, -1, 0], sandstone(0.1));
    // It cracked when it came down.
    const crack = (pts, w) => ribbon(K, pts, pts.map(() => UP), w, 0x4a2a16, { lift: 0.07 });
    crack(Array.from({ length: 7 }, (_, k) => [-0.35 + (hash3(k, 4, seed, 696) - 0.5) * 0.4, thick, -1.1 + k * 0.37]), (t) => 0.05 * Math.sin(Math.PI * clamp(t, 0.1, 0.95)));
    crack([spot(3, nv), [0.6, thick, 0.5], [0.1, thick, 0.35], [-0.3, thick, 0.1]], (t) => 0.035 * (1.1 - t));
  });
  for (let k = 0; k < 5; k++) drift(K, -1.75 + k * 0.85, [0.75, -0.7, 1.05, -0.2, 0.4][k], [0.95, 0.78], 0.36 + hash3(k, 2, 1, seed) * 0.3, seed * 3 + k);
  stonesRound(K, 1.6, 6, 0.2, RUBBLE, seed, { squash: 0.8, spread: 0.4 });
  return pieces(K, G);
}

/** Broken plates of beetle shell and old gold, lying where they fell. Nothing to trip on. */
export function buildShellShards(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.BONE);
  for (let k = 0; k < 7; k++) {
    const h = (n) => hash3(k, n, seed, 697);
    const [l, w] = [0.22 + h(1) * 0.24, 0.15 + h(2) * 0.13];
    K.in([(h(3) - 0.5) * 2.1, 0.02, (h(4) - 0.5) * 2.1], { yaw: h(5) * TAU, roll: (h(6) - 0.5) * 0.3 }, () => {
      const at = (i, j) => {
        const [u, v] = [(i / 5) * 2 - 1, (j / 3) * 2 - 1];
        // One end round, as it grew; the other torn.
        const torn = i === 5 ? (hash3(j, k, seed, 698) - 0.6) * 0.5 : 0;
        const wide = Math.sqrt(1 - Math.max(0, -u) ** 2.4 * 0.86);
        return [(u + torn) * l, 0.025 + (1 - v * v) * 0.09 + (1 - u * u) * 0.05 - (i % 2 ? 0.012 : 0), v * w * wide];
      };
      shell(K, 5, 3, at, null, { smooth: 0.6, paint: (i, j) => (j === 0 || j === 3 || i === 0 ? VARK.plateMid : mix(VARK.plate, VARK.plateHi, 0.15 + hash3(i, j, seed + k, 699) * 0.6)) });
      const edge = [...along((t) => at(5 - t * 5, 0), 5), ...along((t) => at(0, t * 3), 3).slice(1), ...along((t) => at(t * 5, 3), 5).slice(1)];
      ribbon(K, edge, edge.map((p) => [p[0] * 0.8, 0.12, p[2] * 1.4]), 0.028, (t, q) => (q % 3 ? VARK.gold : VARK.goldHi), { stuff: SKIN.BRASS, lift: 0.006 });
    });
  }
  return pieces(K, G);
}

/** A desert agave: thick blue-green leaves in a rosette, yellow at the edge, a dark spine at each tip. Some have put up a flower. */
export function buildAgave(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 0.35;
  for (let k = 0; k < 17; k++) {
    const h = (n) => hash3(k, n, seed, 700);
    const a = k * 2.4 + (h(1) - 0.5) * 0.4;
    const len = 0.66 + h(2) * 0.3;
    const lift = 0.35 + (k / 17) * 0.98;
    const [e, s] = [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
    const at = (i, j) => {
      const t = j / 6;
      const [r, y] = [len * t * Math.cos(lift * (1 - t * 0.25)), len * t * Math.sin(lift * (1 - t * 0.35))];
      const w = 0.085 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.8 * (t > 0.99 ? 0 : 1) * (i - 1);
      // Hollow along the middle, like a gutter.
      const up = Math.abs(i - 1) * 0.035 * (1 - t * 0.6);
      return [e[0] * (r + 0.02) + s[0] * w - e[0] * up, 0.05 + y + up, e[1] * (r + 0.02) + s[1] * w - e[1] * up];
    };
    const tone = shade(mix(0x3e6a50, 0x5e8a68, h(3)), 0.94 + h(4) * 0.12);
    for (const side of [1, -1]) shell(K, 2, 6, at, null, { stuff: SKIN.LEAF, side, smooth: 0.6, paint: (i, j) => (j === 6 ? 0x6a2f1c : shade(i === 1 ? mix(tone, 0x8fbe90, j / 7) : mix(tone, 0xb4bf74, 0.72), side > 0 ? 1 : 0.8)) });
  }
  if (seed % 2) {
    const stem = (t) => [Math.sin(t * 2 + seed) * 0.05 * t, 0.15 + t * 2.3, Math.cos(t * 2.4) * 0.04 * t];
    limb(K, along(stem, 7), (t) => 0.034 - t * 0.02, (t, q, n, j) => shade(0x8a9a54, j % 2 ? 0.92 : 1.06), { sides: 5, stuff: SKIN.LEAF });
    for (let k = 0; k < 7; k++) {
      const p = stem(0.62 + k * 0.058);
      const b = go(p, [Math.cos(k * 2.2), 0.34, Math.sin(k * 2.2)], 0.24 - k * 0.018);
      limb(K, [p, lerp3(p, b, 0.6), go(b, UP, 0.02)], 0.011, 0x8a9a54, { sides: 4, stuff: SKIN.LEAF });
      for (let q = 0; q < 4; q++) K.chunk(go(b, [Math.cos(q * 1.9 + k), 0.35 + (q % 2) * 0.5, Math.sin(q * 1.9 + k)], 0.06), [0.055, 0.07, 0.055], [0xffc438, 0xe8a020, 0xffd668][(q + k) % 3], { n: 6, seed: seed + k * 5 + q, stuff: SKIN.LEAF });
    }
  }
  return pieces(K, G);
}

/** What the desert left of the last great thing to walk in here: its ribs, bleached, on their backs in the sand. */
export function buildBeastRibs(seed) {
  const [K, G] = trio(seed);
  carcass(K, seed, BLEACHED);
  for (let k = 0; k < 8; k++) drift(K, -4.2 + k * 1.2, (hash3(k, 1, 2, seed) - 0.5) * 2.7, [1.2, 0.95], 0.3 + hash3(k, 2, 2, seed) * 0.16, seed * 3 + k);
  for (let k = 0; k < 5; k++) {
    const p = [-3.7 + k * 1.75, 0, (hash3(k, 3, 2, seed) - 0.5) * 2.7];
    for (let q = 0; q < 3; q++) prism(G, go(p, [q - 1, 0, (q % 2) - 0.5], 0.13), [(q - 1) * 0.35, 1, (q % 2) * 0.35], 0.3 + hash3(k, q, 4, seed) * 0.6, 0.08, seed + k * 3 + q);
  }
  return pieces(K, G);
}

/** What is left of the last dig: a crate with a lantern on it, a pick, a coil of rope, water jars, a torn awning on two poles. */
export function buildDigCamp(seed = 1) {
  const [K, G] = trio(seed);
  K.in([-0.3, 0, -0.04], 0, () => crate(K, { w: 0.92, h: 0.66, d: 0.84, wood: WOOD.hi, frame: WOOD.mid }));
  K.in([-0.34, 0.66, -0.04], 0.3, () => G.in([-0.34, 0.66, -0.04], 0.3, () => lantern(K, G, { w: 0.34, h: 0.44, metal: 0x3c2c1c, glass: 0xffd070 })));
  K.in([0.4, 0, 0.56], 0, () => ropeCoil(K, { r: 0.27, turns: 3, layers: 2, thick: 0.045, color: 0xc8a468 }));
  K.in([-1.2, 0, 0.53], 0.4, () => pot(K, { h: 0.82, r: 0.29, clay: 0xb06034, slip: 0x3a6a78 }));
  K.in([-1.98, 0.25, 0.02], { roll: -1.45, yaw: 0.25 }, () => pot(K, { h: 0.8, r: 0.27, clay: 0xa8582e, slip: 0x3a6a78 }));
  // The pick, stood up in the sand, its head drawn to a point at one end and a chisel at the other.
  const [foot, eye] = [[0.9, -0.05, -0.15], [1.2, 1.78, -0.36]];
  K.of(SKIN.WOOD).rod(foot, go(eye, sub(eye, foot), 0.05), [0.036, 0.044], WOOD.mid, { sides: 7 });
  K.of(SKIN.IRON);
  for (const s of [-1, 1]) limb(K, along((t) => [eye[0] + s * t * 0.68, eye[1] + 0.03 - t * t * 0.25, eye[2]], 5), (t, q) => (s > 0 ? 0.066 * (1 - t * 0.9) : 0.066 * (1 - t * 0.55) * (Math.abs(Math.cos(q)) > 0.5 ? 1 - t * 0.7 : 1 + t * 0.7)), (t, q, n) => shade(0x8a8f98, (t > 0.8 ? 1.2 : 0.95) + n[1] * 0.1), { sides: 6, capB: 0xb0b5be });
  K.box(eye[0] - 0.085, eye[1] - 0.06, eye[2] - 0.075, eye[0] + 0.085, eye[1] + 0.1, eye[2] + 0.075, 0x70757e);
  // The awning: two poles, one snapped, striped cloth hanging in rags between them.
  const [p1, p2] = [[-1.42, 2.5, -1.05], [1.27, 1.42, -0.9]];
  K.of(SKIN.WOOD).rod([-1.5, -0.05, -1.05], go(p1, UP, 0.1), [0.055, 0.045], WOOD.mid, { sides: 7 });
  K.rod([1.5, -0.05, -1.05], go(p2, UP, 0.03), [0.055, 0.047], WOOD.mid, { sides: 7, ends: '' });
  for (let k = 0; k < 4; k++) K.next().crystal(go(p2, [Math.cos(k * 1.6), 0, Math.sin(k * 1.6)], 0.022), [Math.cos(k * 1.6) * 0.2 - 0.14, 1, Math.sin(k * 1.6) * 0.2], 0.12 + (k % 3) * 0.07, 0.022, WOOD.hi, { sides: 4, bands: 1, shoulder: 0.3, seed: k });
  K.rod([0.85, 0.06, 0.66], [1.85, 0.1, 0.42], [0.046, 0.042], WOOD.mid, { sides: 7 });
  const [nu, nv] = [16, 5];
  K.cloth(nu, nv, (i, j) => {
    const [t, v] = [i / nu, j / nv];
    const edge = lerp3(p1, p2, t);
    const hang = 0.62 + vnoise(i * 0.8, 2, seed) * 0.72 - hash3(i, 1, 1, seed) * 0.3;
    return [edge[0], edge[1] - Math.sin(t * Math.PI) * 0.34 * (1 - v * 0.2) - v * hang, edge[2] + Math.sin(i * 1.1 + v * 2.4) * 0.09 * (0.3 + v) + v * 0.14];
  }, (i, j) => shade((i >> 1) % 2 ? 0x9a3a24 : 0xe4cfa0, 1 - j * 0.04), { out: [0, 0, 1] });
  for (const p of [p1, p2]) for (let k = 0; k < 2; k++) K.turn([p[0], p[1] - 0.05 - k * 0.045, p[2]], 'y', [[0.05, -0.02], [0.072, 0, 0xc8a468], [0.05, 0.02]], { sides: 7, stuff: SKIN.ROPE });
  for (let k = 0; k < 5; k++) drift(K, -1.5 + k * 0.75, -0.8 + (k % 2) * 1.35, [0.62, 0.5], 0.16, seed + k, -0.03);
  return pieces(K, G);
}

/** Sand that has run in through a crack and heaped against the wall. Its back is to -z. */
export function buildSandHeap(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.EARTH);
  const [nu, nv] = [22, 8];
  // It slid as it came: runnels down the face of it, and a skirt where the slides came to rest.
  const at = (i, j) => {
    const q = (i / nu) * Math.PI;
    const t = 1 - j / nv;
    const run = Math.sin(q * 9 + seed + vnoise(i * 0.4, j * 0.3, seed) * 3);
    const r = t * (1 + run * 0.035 + (vnoise(Math.cos(q) * 2 + 5, Math.sin(q) * 2 + 5, seed) - 0.5) * 0.12);
    const y = 1.86 * Math.cos((t * Math.PI) / 2) ** 1.25 + run * 0.06 * Math.sin(t * Math.PI);
    return [Math.cos(q) * r * 2.5, j ? y : -0.06, -0.23 + Math.sin(q) * r * 2.85];
  };
  shell(K, nu, nv, at, null, { smooth: 0.8, paint: (i, j) => mix(0xb8803f, 0xf4cf92, clamp(0.25 + (j / nv) * 0.6 + Math.sin((i / nu) * Math.PI * 9 + seed + vnoise(i * 0.4, j * 0.3, seed) * 3) * 0.14 + (hash3(i, j, seed, 702) - 0.5) * 0.14, 0, 1)) });
  const spot = between(at, nv);
  for (let k = 0; k < 6; k++) {
    const s = 0.12 + hash3(k, 3, seed, 703) * 0.14;
    K.chunk(go(spot(2 + hash3(k, 1, seed, 703) * 18, 0.7 + hash3(k, 2, seed, 703) * 3.4), UP, s * 0.2), [s * 1.2, s, s], RUBBLE[k % 4], { n: 7, seed: seed * 3 + k, stuff: SKIN.STONE, under: 0.5 });
  }
  return pieces(K, G);
}

/** A shoulder of sandstone that stands out of the wall in beds, sand on its ledges, some of it split with amber. Its back is to -z. */
export function buildSandOutcrop(seed) {
  const [K, G] = trio(seed);
  shoulder(K, G, seed, {
    bed: (k, v) => sandstone(0.02 + v * 0.7), top: 0xb8834a, ledge: 0xcf9c60, stones: RUBBLE,
    light: seed % 3 === 1 ? null : amberLight, lip: 0x5a2c10,
  });
  return pieces(K, G);
}

/** Thirsty desert roots that hang from y 0, a few beads of amber sap on them. Their back is to -z. */
export function buildDryRoots(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  K.of(SKIN.ROUGH, UP);
  for (let k = 0; k < 8; k++) {
    const h = (n) => hash3(k, n, seed, 704);
    const thick = k % 3 === 0;
    const len = 1.2 + h(1) * 2.2;
    const x0 = ((k + 0.2 + h(2) * 0.6) / 8 - 0.5) * 1.66;
    const at = (t) => [x0 + (vnoise(t * 5 + 9, k * 3, seed) - 0.5) * 0.4 * Math.min(1, t * 3), 0.03 - t * len, 0.02 + (thick ? 0.05 : 0.0) + vnoise(t * 4 + 30, k * 3, seed) * 0.24];
    const n = Math.round(4 + len * 2);
    limb(K, along(at, n), (t, q) => ((thick ? 0.085 : 0.05) * (1 - t) ** 0.6 + 0.009) * (0.86 + hash3(Math.round(t * n), Math.round(q), k, 705) * 0.3), (t, q, f, j) => shade(mix(0x8a5e36, 0x4a2e1a, clamp(t * 0.9 + (hash3(j, k, seed, 706) - 0.5) * 0.12, 0, 1)), 1 + f[2] * 0.08), { sides: thick ? 6 : 5, smooth: 0.6 });
    // Hair roots off it, feeling for water.
    for (let q = 0; q < 2; q++) {
      const p = at(0.3 + q * 0.3 + h(3 + q) * 0.12);
      const s = (q + k) % 2 ? 1 : -1;
      limb(K, [p, go(p, [s * 0.1, -0.16, 0.04], 1), go(p, [s * 0.15, -0.42 - h(5) * 0.2, 0.06], 1)], (t) => 0.02 * (1 - t) + 0.004, 0x5a3a20, { sides: 4 });
    }
    // Sap: beads down the root, and one hung from its tip.
    const bead = (p, r) => G.next().turn(p, 'y', [[0, -r * 1.3, AMBER.hi], [r * 0.8, -r * 0.5, AMBER.hi], [r * 0.85, 0, AMBER.mid], [0, r * 1.5, AMBER.lo]], { sides: 6, smooth: false });
    for (let q = 0; q < 1 + (k % 2); q++) bead(go(at(0.35 + q * 0.32 + h(7) * 0.15), [0, 0, 1], thick ? 0.075 : 0.045), 0.05);
    bead(go(at(1), UP, -0.03), 0.042);
  }
  return pieces(K, G);
}

/** A burrow in the wall: a collar of chewed sand round blackness; some of them look back. It faces +z, its floor at y 0. */
export function buildBurrowMouth(seed, eyes = false) {
  const [K, G] = trio(seed);
  K.of(SKIN.EARTH);
  const [cy, nu] = [0.92, 36];
  // From the throat out over the collar to the wall: [how far out, how far forward].
  const prof = [[0.7, 0.03], [1.0, 0.05], [1.16, 0.16], [1.24, 0.5], [1.42, 0.76], [1.62, 0.66], [1.78, 0.34], [1.9, -0.02]];
  const nv = prof.length - 1;
  const at = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const a = (k / nu) * TAU;
    // Every mouthful she took out of it left its own bite, and was pressed on as a lump.
    const bite = j > 1 && j < nv ? (k % 2 ? -0.07 : 0.07) * (0.6 + hash3(k, 1, seed, 707) * 0.8) : 0;
    const wild = 1 + (vnoise(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5, seed) - 0.5) * 0.2;
    const [r, z] = prof[j];
    return [Math.cos(a) * (r + bite * 0.6) * wild, Math.max(-0.12, cy + (Math.sin(a) * (r + bite * 0.6) * wild) / 1.12), z + (j > 2 && j < nv ? bite + (hash3(k, j, seed, 708) - 0.5) * 0.09 : 0)];
  };
  shell(K, nu, nv, at, null, {
    wrap: true, smooth: 0.45,
    paint: (i, j, p) => (j < 3 ? [0x070302, 0x120804, 0x4a260f][j] : mix(0x8a5226, 0xe0a864, clamp(p[2] * 0.75 + (p[1] > cy ? 0.25 : 0) + (hash3(i, j, seed, 709) - 0.5) * 0.35, 0, 1))),
  });
  K.of(SKIN.DARK).disc([0, cy, 0.03], 'z', 0.76, 0x050201, { sides: 12 });
  // Crumbs of it at the foot.
  K.of(SKIN.EARTH);
  for (let k = 0; k < 9; k++) {
    const s = 0.07 + hash3(k, 1, seed, 710) * 0.09;
    K.chunk([-1.5 + k * 0.37 + hash3(k, 2, seed, 710) * 0.2, s * 0.4 - 0.05, 0.42 + hash3(k, 3, seed, 710) * 0.36], [s * 1.2, s, s], DRIFT[k % 3], { n: 6, seed: seed + k, under: 0.4 });
  }
  if (eyes) for (const s of [-1, 1]) {
    G.next().turn([s * 0.35, cy - 0.02, 0.06], 'z', [[0.13, 0], [0.12, 0.05, VARK.eye], [0.075, 0.09, VARK.eyeHi], [0, 0.105, VARK.eyeHi]], { sides: 9, smooth: false });
    G.disc([s * 0.35 + 0.035, cy + 0.03, 0.17], 'z', 0.026, 0xffb0a0, { sides: 6 });
  }
  return pieces(K, G);
}

/**
 * Two of Varkarn's own tusks, shed and grown on, crossed over the way: ringed ivory cracked with amber, their roots
 * shod in chitin and gold. Built for a way `2 * half` metres wide.
 */
export function buildTuskArch(half, seed = 1) {
  const [K, G] = trio(seed);
  K.footHigh = 1.6;
  for (const side of [-1, 1]) {
    const at = (t) => {
      const a = t * Math.PI * 0.57;
      return [side * (Math.cos(a) * half * 1.02 - Math.max(0, t - 0.82) * 2.1), Math.sin(a) * 7 + (side > 0 ? 0.45 : 0) * t - 0.22, Math.sin(t * Math.PI) * 0.33 * side];
    };
    const m = 30;
    // Grown in rings, one swelling over the next.
    const r = (t) => 0.93 * (1 - t) ** 0.62 + 0.09;
    const grid = limb(K.of(SKIN.BONE), along(at, m), (t, q) => r(t) * (Math.round(t * m) % 2 ? 0.95 : 1.02) * (0.98 + hash3(Math.round(q * 3), Math.round(t * m), seed, 711) * 0.04), null, {
      sides: 11, up: [0, 0, 1], smooth: 0.65,
      paint: (t, q, k, j) => {
        const age = clamp((t - 0.13) / 0.5, 0, 1);
        const c = mix(mix(VARK.tuskLo, VARK.tusk, age), VARK.tuskHi, clamp(age * 0.5 + (hash3(k, j, seed + side, 712) - 0.5) * 0.25 + 0.1, 0, 1));
        return shade(c, k % 2 ? 0.8 : 1.04);
      },
    });
    const spot = between(grid, m);
    for (let k = 0; k < 7; k++) vein(K, G, spot, wander(seed * 5 + k + side, [1.6, 4.4, 7.4, 9.6, 2.8, 6, 0.4][k], [4.2, 4.6, 4.4, 5.5, 11, 13, 15][k], 0.12, 0.85, 7, 0.4), (t) => 0.06 * Math.sin(Math.PI * clamp(t, 0.06, 0.96)) + 0.005, amberLight, { side: -1, lift: 0.035, lip: 0x5a3414 });
    // The shoe of its root: three plates of chitin, a gold band at the lip of each.
    for (let k = 0; k < 3; k++) {
      const [t0, t1] = [k * 0.042, (k + 1) * 0.046];
      limb(K, along(at, 2, t0, t1), (t) => r(t0) + 0.07 - k * 0.012 + t * 0.03, null, { sides: 11, up: [0, 0, 1], smooth: 0.7, paint: (t, q, i, j) => mix(VARK.plateLo, VARK.plateHi, 0.2 + t * 0.5 + (hash3(j, k, seed, 713) - 0.5) * 0.3) });
      limb(K.of(SKIN.BRASS), along(at, 1, t1 - 0.009, t1 + 0.003), r(t0) + 0.125 - k * 0.012, (t, q, n, i, j) => (j % 3 ? VARK.gold : VARK.goldHi), { sides: 11, up: [0, 0, 1], smooth: 0.8, capB: VARK.goldLo });
      K.of(SKIN.BONE);
    }
    stonesRound(K, 0.92, 8, 0.42, RUBBLE, seed * 5 + side, { at: [side * half * 1.02, -0.2, 0], squash: 0.9 });
    for (let k = 0; k < 3; k++) drift(K, side * half * 1.02 + Math.cos(k * 2.1 + seed) * 0.62, Math.sin(k * 2.1 + seed) * 0.52, [0.85, 0.7], 0.42, seed + k, -0.18);
  }
  return pieces(K, G);
}
