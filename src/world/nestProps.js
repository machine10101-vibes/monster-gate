import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN, pieces } from './joinery.js';
import { trio } from './dwarfKit.js';
import { carve } from './carveKit.js';
import { carcass, fang, horn } from './dragonBones.js';
import { egg, melt, rod } from './tideKit.js';
import { TAU, UP, along, blobby, cross, go, lerp3, limb, pick, polar, ribbon, shell, shoulder, stonesRound, sub, unit } from './formKit.js';
import { BARK, HORN, JADE, MOSS, bough, down, flower, luck, moss, needles, plume, ramp, scale, scatter, tuft, twigs } from './nestKit.js';

/**
 * What stands on the Budge Nest's mountain: the nest itself, woven of whole trees, its eggs and the horns over its
 * mouth; wind-bent pines, stone lanterns and claw-marked rock along the climb; the ranges beyond the cloud.
 * Metres, y up; everything is drawn from fixed seeds, so it is the same for every hunter.
 */

const ROCK = [0x565a60, 0x82868a, 0xa8a69c, 0xc0beb4];
const rock = (t) => ramp(ROCK, t);
const rubble = [rock(0.2), rock(0.42), rock(0.66), 0x8e8474];
const SHELL = [0xd8c08a, 0xecdcae, 0xfff8e0];
const CORD = 0x6a5230;

/* ------------------------------------------------------------ the nest ------------------------------------------------------------ */

/**
 * A length of the nest's wall: whole boughs wound over and under one another round a core of packed twigs, mossed on
 * top, broken ends and feathers standing out of it. Runs along x with its bow outward, to +z; `R` is the ring's radius in metres.
 */
export function buildNestRun(seed, R = 11.5) {
  const [K] = trio(seed);
  const s = luck(seed, 890);
  const L = 3.25;
  const bow = (x) => -(x * x) / (2 * R);
  const tall = (x) => 1.75 + (vnoise(x * 0.72 + 9, 2, seed) - 0.5) * 0.36;
  /** A point round the wall: x along it, `a` turning up from its outer side, `o` metres out from the core. */
  const round = (x, a, o = 0) => [x, 1.25 + Math.sin(a) * (tall(x) + o), bow(x) + Math.cos(a) * (1.42 + o)];
  // The core: twigs and mud, dark, so nothing shows through the weave.
  const [nu, nv] = [10, 12];
  const core = (i, j) => round(-L + (i / nu) * L * 2, -0.7 + (j / nv) * (Math.PI + 1.4), -0.12 + s(i, j) * 0.16);
  shell(K.of(SKIN.ROUGH), nu, nv, core, null, { stuff: SKIN.ROUGH, smooth: 0.3, side: -1, paint: (i, j) => pick([0x2e2016, 0x3a2a1a, 0x4a3422, 0x5a4228], i, j, seed) });
  for (const [i, d] of [[0, -1], [nu, 1]]) K.face(Array.from({ length: nv + 1 }, (_, j) => core(i, j)), [d, 0, 0], 0x33241a, { stuff: SKIN.ROUGH });
  // The boughs, wound both ways, each cut where it goes into the ground.
  for (let k = 0; k < 17; k++) {
    const start = (k / 17) * TAU + s(k, 101) * 0.3;
    const turn = (k % 2 ? 1 : -1) * (1.5 + s(k, 102) * 1.3);
    const fat = 0.26 + s(k, 103) * 0.22;
    const over = 0.08 + (k % 3) * 0.17;
    const n = 12;
    const pts = along((t) => round((t * 2 - 1) * (L + 0.2), start + t * turn, over + Math.sin(t * Math.PI * 3 + k) * 0.1), n);
    for (let a = 0; a <= n; a++) {
      let b = a;
      while (b <= n && pts[b][1] > -0.3) b++;
      if (b - a > 2) bough(K, pts.slice(a, b), (t) => fat * (0.86 + Math.sin((a + t * (b - a)) * 0.75 + k) * 0.14), seed * 20 + k, { sides: 8, tone: s(k, 104) });
      a = b;
    }
  }
  // Butts of logs and sticks fill its ends.
  for (const e of [-1, 1]) for (let k = 0; k < 13; k++) {
    const a = k * 2.4 + seed;
    const o = Math.sqrt((k + 0.5) / 13);
    const p = [e * (L - 0.4), 1.2 + Math.sin(a) * o * 1.35, bow(L) + Math.cos(a) * o * 1.15];
    if (p[1] > 0.05) bough(K, [p, go(p, [e * (0.62 + s(k, 120 + e) * 0.4), (s(k, 122 + e) - 0.5) * 0.3, (s(k, 124 + e) - 0.5) * 0.3], 1)], 0.15 + s(k, 126 + e) * 0.19, seed * 53 + k + e, { sides: 7, tone: s(k, 128 + e), cut: 'b' });
  }
  // Lighter stuff pushed in between them.
  for (let k = 0; k < 18; k++) {
    const x = (s(k, 105) - 0.5) * 5;
    const a = 0.1 + s(k, 106) * 2.9;
    const len = 0.9 + s(k, 107) * 1.1;
    const da = (s(k, 108) - 0.5) * 1.5;
    bough(K, along((t) => round(x + (t - 0.5) * len * 1.8, a + (t - 0.5) * da, 0.34 + Math.sin(t * Math.PI) * 0.26), 4), (t) => (0.06 + s(k, 109) * 0.06) * (1 - t * 0.45), seed * 31 + k, { sides: 5, tone: 0.3 + s(k, 110) * 0.7 });
  }
  // Broken ends, some still in leaf.
  for (let k = 0; k < 12; k++) {
    const x = -2.8 + (k / 11) * 5.6 + (s(k, 111) - 0.5) * 0.4;
    const green = k % 4 === 1;
    const a = green ? 0.25 + s(k, 112) * 0.7 : 0.4 + s(k, 112) * 2.3;
    const p = round(x, a, 0.1);
    const d = unit([(s(k, 113) - 0.5) * 1.3, Math.sin(a) + 0.3, Math.cos(a)]);
    const len = 0.65 + s(k, 114) * 0.6;
    const tip = go(p, d, len);
    bough(K, [p, go(lerp3(p, tip, 0.5), UP, 0.08), tip], (t) => 0.13 * (1 - t * 0.5), seed * 43 + k, { sides: 6, tone: 0.5, cut: 'b' });
    twigs(K, tip, d, 0.45, 0.035, seed * 9 + k, green ? 4 : 2);
    if (green) needles(K, go(tip, d, 0.1), 0.5, 0.4, seed * 7 + k, { high: 0.2, sprays: 12, len: 0.3 });
  }
  // Moss along its back.
  for (let k = 0; k < 9; k++) {
    const x = -2.8 + (k / 8) * 5.6;
    const a = Math.PI / 2 + (s(k, 115) - 0.5) * 1.5;
    moss(K, round(x, a, 0.3), 0.32 + s(k, 116) * 0.3, seed * 5 + k, { tails: 5 });
  }
  for (let k = 0; k < 3; k++) {
    const x = -2.2 + k * 2.1 + s(k, 117);
    K.in(round(x, 1.25 + k * 0.35, 0.62), { yaw: s(k, 118) * TAU, pitch: -1.0 }, () => plume(K, 1.15 + s(k, 119) * 0.4, 0.34, { seed: seed + k, under: true, n: 6 }));
  }
  return pieces(K);
}

/** A whole tree torn up and laid into the nest: root plate and all, broken boughs, its crown gone to a few green sprays. Leans along +z and up. */
export function buildUproot(seed) {
  const [K] = trio(seed + 10);
  const s = luck(seed, 891);
  const at = (t) => [Math.sin(t * 3 + seed) * 0.22, t * 5.05, -0.1 + t * 2.2 + Math.sin(t * 3.1) * 0.33];
  bough(K, along(at, 11), (t) => 0.46 - t * 0.27 + Math.max(0, 0.12 - t) * 1.4, seed + 3, { sides: 10, tone: 0.45, cut: 'b', rough: 0.26 });
  // Slivers where the top of it snapped.
  for (let k = 0; k < 4; k++) fang(K, go(at(1), polar(k * 1.6, 0.08), 1), [(s(k, 1) - 0.5) * 0.2, 0.34 + s(k, 2) * 0.3, 0.14], 0.07, { lo: BARK.hi, mid: BARK.pale, hi: 0xe4cfa4, pit: BARK.hi }, { rings: 2, sides: 4 });
  // The root plate, earth and stones still in it.
  K.of(SKIN.EARTH);
  blobby(K, [0, -0.12, -0.12], [0.86, 0.42, 0.74], null, { sides: 11, rows: 5, stuff: SKIN.EARTH, smooth: 0.4, bump: (d) => 0.78 + vnoise(d[0] * 3 + 9, d[2] * 3 + 9, seed) * 0.46, paint: (i, j) => mix(0x3a2a1c, 0x6a5038, s(i, j + 20)) });
  for (let k = 0; k < 4; k++) K.chunk([Math.cos(k * 1.9 + seed) * 0.62, -0.2 + s(k, 3) * 0.2, Math.sin(k * 1.9 + seed) * 0.52], 0.13, pick(rubble, k), { n: 7, seed: seed * 7 + k, stuff: SKIN.STONE });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + s(k, 4) * 0.3;
    const len = 0.95 + s(k, 5) * 0.62;
    const drop = s(k, 6) * 0.5 - 0.28;
    const p = (t) => [Math.cos(a) * len * t, -0.08 + drop * t * t + Math.sin(t * 5 + k) * 0.07, -0.08 + Math.sin(a) * len * 0.72 * t];
    bough(K, along(p, 5), (t) => 0.19 * (1 - t) ** 0.8 + 0.018, seed * 17 + k, { sides: 6, tone: 0.2, cut: '' });
    twigs(K, p(0.62), sub(p(0.8), p(0.4)), 0.5, 0.04, seed * 19 + k, 2);
  }
  // Boughs snapped short, a spray of needles on some.
  for (let k = 0; k < 7; k++) {
    const p = at(0.3 + k * 0.1);
    const a = k * 2.4 + seed;
    const len = 1.32 - k * 0.09;
    const d = unit([Math.cos(a), 0.45, Math.sin(a) * 0.8]);
    const tip = go(p, d, len);
    bough(K, [p, go(lerp3(p, tip, 0.5), UP, -0.06), tip], (t) => 0.13 * (1 - t * 0.6), seed * 23 + k, { sides: 6, tone: 0.5, cut: 'b' });
    if (k % 2) needles(K, tip, 0.62, 0.56, seed * 29 + k, { high: 0.3, sprays: 15 });
    else twigs(K, tip, d, 0.5, 0.04, seed * 31 + k, 3);
  }
  for (const [t, r] of [[0.2, 0.26], [0.42, 0.3], [0.66, 0.2]]) moss(K, go(at(t), [0, 0.12, -0.3], 1), r, seed * 37 + t * 10, { tails: 3 });
  return pieces(K);
}

/** One egg of the clutch, standing in a cup of straw and down: `state` 0 whole, 1 cracked and lit from inside, 2 hatching. */
export function buildClutchEgg(seed, state = 0) {
  const [K, G] = trio(seed + 20);
  const s = luck(seed, 892);
  // Straw, wound round.
  K.of(SKIN.STRAW).mound(0, 0, 1.18, 0.2, [0x7a5a2c, 0x9a7436, 0xb08c48], { seed, rings: 4, sides: 16, shape: (t) => (t < 0.8 ? 0.7 + t * 0.35 : 1 - (t - 0.8) * 4.6) });
  for (let k = 0; k < 34; k++) {
    const a = s(k, 1) * TAU;
    const lay = k % 3;
    const r = 0.88 + lay * 0.15 + s(k, 2) * 0.08;
    const y = 0.1 + (2 - lay) * 0.05 + s(k, 3) * (0.26 - lay * 0.06);
    const arc = 0.9 + s(k, 4) * 0.8;
    const rise = (s(k, 5) - 0.5) * 0.16;
    K.line(along((t) => polar(a + (t - 0.5) * arc, r + (t - 0.5) * (s(k, 6) - 0.5) * 0.3, Math.max(0.03, y + (t - 0.5) * rise)), 5), (t) => (0.032 + s(k, 7) * 0.02) * (1 - t * 0.4), pick([0x9a7436, 0xc09a4e, 0xe0c074, 0xd0ac5e, 0xecd294], k, 1, seed), { sides: 4, stuff: SKIN.STRAW });
  }
  for (let k = 0; k < 9; k++) {
    const p = polar(s(k, 8) * TAU, 1.0, 0.16);
    K.line([p, go(p, [p[0] * 0.2 + s(k, 9) * 0.1, 0.12 * s(k, 10), p[2] * 0.2 - s(k, 9) * 0.1], 1)], 0.018, 0xe0c074, { sides: 3, stuff: SKIN.STRAW });
  }
  for (let k = 0; k < 8; k++) down(K, polar(k * 0.8 + seed, 0.86 + s(k, 11) * 0.14, 0.24), 0.17, seed * 3 + k);

  /* ---- the shell ---- */
  const HALF = 1.375;
  const foot = 0.08;
  const girth = (t) => 0.852 * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) * (1 - (t * 2 - 1) * 0.16);
  const on = (a, t, o = 0) => {
    const v = t * 2 - 1;
    return [Math.cos(a) * (girth(t) + o * Math.sqrt(1 - v * v)), foot + t * HALF * 2 + o * v, Math.sin(a) * (girth(t) + o * Math.sqrt(1 - v * v))];
  };
  const normal = (a, t) => unit([Math.cos(a) * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) / 0.852, (t * 2 - 1) / HALF, Math.sin(a) * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)) / 0.852]);
  const teeth = 11;
  /** Where it breaks: a ragged line round it. */
  const jag = (a) => {
    const f = ((a / TAU) * teeth + 20) % 1;
    return 0.58 + (Math.abs(f - 0.5) - 0.25) * 0.2 * (0.3 + hash3(Math.floor((a / TAU) * teeth + 20) % teeth, seed, 1, 893) * 1.3) + (vnoise(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9, seed + 4) - 0.5) * 0.12;
  };
  const open = state === 2;
  const nu = 22;
  const nv = open ? 8 : 13;
  const cream = (a, t) => ramp(SHELL, clamp(t * 0.9 + (vnoise(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + t * 3 + 9, seed) - 0.5) * 0.9, 0, 1));
  const spot = (i, j, o = 0) => {
    const a = (i / nu) * TAU;
    return on(a, open ? jag(a) * (0.03 + (j / nv) * 0.97) : (1 - Math.cos((j / nv) * Math.PI)) / 2, o);
  };
  shell(K.of(SKIN.BONE), nu, nv, (i, j) => spot(i, j), null, { stuff: SKIN.BONE, wrap: true, smooth: 1, paint: (i, j) => cream((i / nu) * TAU, open ? j / nv / 2 : (1 - Math.cos((j / nv) * Math.PI)) / 2) });
  if (open) {
    shell(K, nu, nv, (i, j) => spot(i, j, -0.05), null, { stuff: SKIN.PLASTER, wrap: true, side: -1, smooth: 1, paint: (i, j) => shade(0xe8d4a0, 0.45 + (j / nv) * 0.5) });
    for (let i = 0; i < nu; i++) K.face([spot(i, nv), spot(i, nv, -0.05), spot(i + 1, nv, -0.05), spot(i + 1, nv)], UP, 0xfffbec, { stuff: SKIN.BONE });
  }
  // Plates of jade in rows round the foot of it, thinning to flecks: a dark bed, the plate, a light along its point.
  const cells = 14;
  for (let r = 0; r < 10; r++) for (let c = 0; c < cells; c++) {
    if (hash3(c, r, 5, seed) <= r * 0.15 - 0.2) continue;
    const a0 = ((c + (r % 2) * 0.5) / cells) * TAU;
    const size = clamp(1.12 - r * 0.075, 0.4, 1) * (0.86 + s(c, r + 30) * 0.24);
    const [w, h] = [(0.5 * size * TAU) / cells, 0.118 * size];
    const t0 = 0.035 + r * 0.094;
    if (open && t0 + h > jag(a0) - 0.03) continue;
    const pt = (u, v, o) => on(a0 + u * w, t0 + v * h, o);
    const shape = [[-0.86, 0.06], [-0.94, 0.42], [-0.6, 0.76], [0, 1.02], [0.6, 0.76], [0.94, 0.42], [0.86, 0.06]];
    const n = normal(a0, t0 + h * 0.4);
    const out = shape.map(([u, v]) => normal(a0 + u * w, t0 + v * h));
    K.next().face(shape.map(([u, v]) => pt(u * 1.08, v * 1.06 - 0.03, 0.006)), n, JADE[0], { stuff: SKIN.BONE, norms: out });
    const hue = 0.24 + s(c, r + 50) * 0.3;
    for (const e of [-1, 1]) K.face([[0, 0.06], [e * 0.76, 0.1], [e * 0.84, 0.42], [e * 0.54, 0.72], [0, 0.94]].map(([u, v]) => pt(u, v, u ? 0.02 : 0.04)), go(n, [Math.sin(a0) * -e, 0, Math.cos(a0) * e], 0.3), ramp(JADE, hue + (e > 0 ? 0.14 : 0)), { stuff: SKIN.BONE, tones: [1.05, 0.86, 0.95, 1.1, 1.24] });
  }
  if (state) {
    // Light through the cracks: a ragged line round the whole one, runs up and down from it.
    const lit = (path, w) => {
      const pts = path.map(([a, t]) => on(a, t, 0.024));
      const ns = path.map(([a, t]) => normal(a, t));
      ribbon(K, pts, ns, (t) => w(t) * 1.7 + 0.004, 0x8a6a34, { lift: 0.006 });
      ribbon(G, pts, ns, w, (t) => mix(0xffe25a, 0xf4f0a0, Math.abs(t - 0.5)), { lift: 0.014 });
    };
    if (state === 1) lit(Array.from({ length: teeth * 2 + 1 }, (_, k) => [(k / (teeth * 2)) * TAU, jag((k / (teeth * 2)) * TAU + 1e-4)]), (t) => 0.012 + 0.014 * Math.abs(Math.sin(t * 9 + seed)));
    for (let k = 0; k < (open ? 5 : 7); k++) {
      const a0 = k * 1.05 + seed;
      const dir = !open && k % 2 ? 1 : -1;
      const from = open ? jag(a0) - 0.02 : jag(a0);
      lit(Array.from({ length: 6 }, (_, q) => [a0 + (s(k * 7 + q, 70) - 0.5) * 0.3 * Math.min(1, q), from + dir * q * (0.045 + s(k, 71) * 0.03)]), (t) => 0.016 * (1 - t) + 0.001);
    }
  }
  if (open) hatchling(K, G, seed);
  return pieces(K, G);
}

/** A Budge Dragon on its first day: head and paws over the edge of its shell, a piece of it still on its crown. Looks to +z. */
function hatchling(K, G, seed) {
  const hide = (x, y, z, t) => shade(ramp(JADE, t), 0.86 + hash3(Math.round(x * 11), Math.round(y * 11), Math.round(z * 11), 894) * 0.26);
  const hy = 2.3;
  // Its neck and chest, banded buff down the front.
  limb(K.of(SKIN.LEATHER), along((t) => [0, 1.1 + t * 1.12, -0.06 + t * 0.2], 7), (t) => 0.44 - t * 0.12 - Math.sin(t * Math.PI) * 0.04, null, {
    sides: 11, up: [0, 0, 1], stuff: SKIN.LEATHER, smooth: 0.9, paint: (t, q, k, j) => (Math.abs(Math.cos(q)) > 0.8 && Math.cos(q) > 0 ? shade(0xf0dca0, k % 2 ? 0.86 : 1.04) : hide(j, k, 0, 0.34 + t * 0.2)),
  });
  // Head, cheeks and a blunt snout; a brow over either eye.
  const mirror = (f) => (x, y, z) => f(Math.abs(x), y, z);
  const head = mirror(melt(0.1, egg([0, hy + 0.02, 0.1], [0.43, 0.38, 0.4]), egg([0, hy - 0.13, 0.5], [0.29, 0.2, 0.3]), egg([0.24, hy - 0.1, 0.26], [0.2, 0.2, 0.24]), rod([0.14, hy + 0.27, 0.42], [0.42, hy + 0.24, 0.14], 0.055, 0.075), egg([0.1, hy - 0.02, 0.72], [0.09, 0.08, 0.08])));
  carve(K, head, [-0.62, hy - 0.5, -0.42, 0.62, hy + 0.52, 0.94], {
    step: 0.082, smooth: 0.9, stuff: SKIN.LEATHER, seed,
    color: (p, n) => {
      if (p[1] < hy - 0.2 - Math.max(0, 0.4 - p[2]) * 0.2) return shade(0xf0dca0, 0.94 + hash3(Math.round(p[0] * 9), Math.round(p[2] * 9), seed, 895) * 0.1);
      return hide(p[0], p[1], p[2], 0.42 + n[1] * 0.26 + (vnoise(p[0] * 5 + 9, p[2] * 5 + 9, seed) - 0.5) * 0.3);
    },
  });
  for (const e of [-1, 1]) {
    // Great round eyes with the light in them.
    const c = [e * 0.29, hy + 0.09, 0.42];
    const f = unit([e * 0.52, 0.06, 1]);
    G.orb(c, [0.135, 0.15, 0.115], 0xffd23c, { rows: 6, sides: 10 });
    K.of(SKIN.BARE).orb(go(c, f, 0.066), [0.05, 0.108, 0.07], 0x120e08, { rows: 5, sides: 7, stuff: SKIN.BARE });
    G.orb(go(go(c, f, 0.125), [e * -0.02, 0.055, 0], 1), 0.021, 0xffffff, { rows: 3, sides: 5 });
    limb(K.of(SKIN.LEATHER), along((t) => go(go(c, f, 0.03 - Math.abs(t - 0.5) * 0.06), [Math.cos(Math.PI * (0.06 + t * 0.88)) * 0.15 * -e, Math.sin(Math.PI * (0.06 + t * 0.88)) * 0.15, 0], 1), 6), (t) => 0.036 * Math.sin(Math.PI * clamp(t, 0.12, 0.88)), JADE[1], { sides: 5, stuff: SKIN.LEATHER });
    K.orb([e * 0.085, hy - 0.0, 0.785], [0.024, 0.018, 0.02], 0x0c2a22, { rows: 3, sides: 6 });
    // Horn buds, ears like the fins its elders fly with.
    horn(K, (t) => [e * (0.2 + t * 0.16), hy + 0.3 + t * 0.34 - t * t * 0.06, 0.0 - t * 0.26], 0.085, [0xb27a3e, 0xfff2d2], { rings: 8, sides: 7, seed });
    const root = [e * 0.38, hy + 0.06, 0.0];
    const rays = [0, 1, 2, 3].map((k) => go(root, [e * (0.4 - k * 0.06), 0.3 - k * 0.17, -0.12 - k * 0.05], k === 0 ? 1 : 0.92));
    for (let k = 0; k < 3; k++) {
      const low = lerp3(lerp3(rays[k], rays[k + 1], 0.5), root, 0.16);
      for (const side of [1, -1]) K.face([root, rays[k], low, rays[k + 1]], [e * 0.2, 0, side], [0x43c4ae, 0x1f8f96, 0x1f8f96][k], { stuff: SKIN.LEATHER, tones: [0.8, 1.2, 1.1, 1.2] });
    }
    for (const r of rays) K.line([root, r], (t) => 0.026 * (1 - t) + 0.006, JADE[2], { sides: 4, stuff: SKIN.LEATHER });
    // Paws hooked over the shell.
    const paw = [e * 0.44, 1.72, 0.66];
    limb(K.of(SKIN.LEATHER), [[e * 0.4, 1.42, 0.3], [e * 0.45, 1.68, 0.46], go(paw, [0, 0.03, 0], 1)], (t) => 0.13 - t * 0.02, hide(e, 1, 1, 0.42), { sides: 7, stuff: SKIN.LEATHER });
    blobby(K, paw, [0.15, 0.1, 0.15], null, { sides: 8, rows: 5, stuff: SKIN.LEATHER, paint: (i, j) => hide(i, j, e, 0.4 + j * 0.08) });
    for (let k = -1; k <= 1; k++) fang(K, go(paw, [k * 0.09, 0.0, 0.11], 1), [k * 0.02, -0.12, 0.07], 0.034, { lo: 0xb27a3e, mid: 0xe6c587, hi: 0xfff4da, pit: 0xb27a3e }, { rings: 2, sides: 5, bow: [0, -0.03, -0.02] });
  }
  // The line of its mouth, and an egg tooth.
  ribbon(K.of(SKIN.BARE), along((t) => { const a = (t - 0.5) * 2.5; return [Math.sin(a) * 0.285, hy - 0.2 + Math.abs(t - 0.5) * 0.1, 0.5 + Math.cos(a) * 0.3]; }, 8), along((t) => { const a = (t - 0.5) * 2.5; return [Math.sin(a), -0.1, Math.cos(a)]; }, 8), (t) => 0.014 * Math.sin(Math.PI * clamp(t, 0.1, 0.9)) + 0.004, 0x0c2a22, { lift: 0.022 });
  for (const x of [-0.16, -0.06, 0.06, 0.16]) fang(K, [x, hy - 0.19, 0.79 - Math.abs(x) * 0.42], [0, -0.055, 0], 0.019, { lo: 0xf6e8c4, mid: 0xffffff, hi: 0xffffff, pit: 0xf6e8c4 }, { rings: 1, sides: 4 });
  // A crest of soft spines down its nape.
  for (let k = 0; k < 4; k++) fang(K, [0, hy + 0.2 - k * 0.2, -0.28 - k * 0.02], [0, 0.1, -0.16], 0.055, { lo: 0x135c78, mid: 0x1f8f96, hi: 0x9fffea, pit: 0x0c3350 }, { rings: 2, sides: 4 });
  // The cap of its egg.
  K.of(SKIN.BONE).in([0.03, hy + 0.25, 0.06], { roll: 0.14, pitch: 0.1 }, () => {
    const n = 14;
    const at = (o) => (i, j) => {
      const q = ((i % n) / n) * TAU;
      const r = (0.36 + (i % 2 ? 0.05 : -0.02)) * Math.cos((j / 3) * Math.PI * 0.5) - o;
      return [Math.cos(q) * r, (i % 2 && !j ? -0.045 : 0) + Math.sin((j / 3) * Math.PI * 0.5) * (0.24 - o), Math.sin(q) * r];
    };
    shell(K, n, 3, at(0), null, { wrap: true, stuff: SKIN.BONE, smooth: 1, paint: (i, j) => ramp(SHELL, 0.35 + j * 0.2) });
    shell(K, n, 2, at(0.025), () => 0xc8b080, { wrap: true, side: -1, stuff: SKIN.PLASTER });
  });
}

/** The mouth of the nest: two horns shed by a Giant Budge Dragon, set to meet over the way and bound with vine and feather. `half` in metres. */
export function buildHornGate(half, seed = 1) {
  const [K, G] = trio(seed + 30);
  const s = luck(seed, 896);
  const rows = 44;
  const sides = 11;
  for (const e of [-1, 1]) {
    const at = (t) => [e * (half + 0.75 + Math.sin(t * 2.5) * 1.35 - t ** 1.7 * (half + 0.9)), 0.08 + Math.sin(t * 1.66) * 8.7, Math.sin(t * 3.1 + e) * 0.36];
    const thick = (t) => 1.08 * (1 - t) ** 0.55 + 0.1;
    const frame = (t) => {
      const f = unit(sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01))));
      const u = unit(cross([0, 0, 1], f));
      return [f, u, cross(f, u)];
    };
    // Ringed as a ram's is: each ring swells to a worn lip and is drawn in under the next.
    const spot = (j, k) => {
      const t = Math.min(1, ((k >> 1) * 2 + (k % 2 ? 1.72 : 0.15)) / rows);
      const [, u, v] = frame(t);
      const q = (j / sides) * TAU;
      const r = thick(t) * (k % 2 ? 0.87 : 1.05) * (0.97 + hash3(j % sides, k >> 1, seed, 897) * 0.06);
      return go(go(at(t), u, Math.cos(q) * r), v, Math.sin(q) * r);
    };
    shell(K.of(SKIN.BONE), sides, rows, spot, null, {
      wrap: true, side: -1, smooth: 0.45, stuff: SKIN.BONE,
      paint: (j, k) => {
        const t = k / rows;
        return shade(mix(mix(0x4a3a26, HORN.lo, clamp(t * 4, 0, 1)), HORN.hi, clamp(t * 1.5 - 0.2, 0, 1)), (k % 2 ? 0.62 : 1.06) * (0.9 + hash3(j, k >> 1, seed, 898) * 0.2));
      },
    });
    // Vine wound up it, in leaf, small fires of blossom on it.
    const wind = (t, o = 0) => {
      const [, u, v] = frame(t * 0.7);
      const q = t * 24;
      const r = thick(t * 0.7) * 1.05 + 0.06 + o;
      return go(go(at(t * 0.7), u, Math.cos(q) * r), v, Math.sin(q) * r);
    };
    K.of(SKIN.ROUGH).line(along(wind, 66), (t) => 0.12 * (1 - t * 0.6), (t, j) => mix(0x4a3420, 0x7a6236, ((j * 7) % 5) / 5), { sides: 5, stuff: SKIN.ROUGH });
    for (let k = 0; k < 40; k++) {
      const t = (k + s(k, 1)) / 40;
      const p = wind(t, 0.08);
      const out = unit(sub(p, at(t * 0.7)));
      const yaw = Math.atan2(out[2], out[0]);
      const big = 0.56 + s(k, 2) * 0.26;
      for (let q = -2; q <= 2; q++) K.leaf({ at: p, yaw: yaw + q * 0.62, up: 0.35 + s(k, 5 + q) * 0.6, down: -0.9, len: big * (1 - Math.abs(q) * 0.14), w: [big * 0.26, big * 0.3], color: (v) => ramp(MOSS, 0.24 + s(k, 6) * 0.3 + v * 0.42), point: true });
      if (k % 5 === 2) K.bloom(...go(p, out, 0.12), { petals: 5, len: 0.24, w: [0.07, 0.1, 0.05], color: (v) => mix(0xffe08a, 0xf08a2a, v), heart: 0xfff0b0, hw: 0.04, hh: 0.03, up: 0.5, down: -0.2, yaw });
      // Tails of it that hang free.
      if (k % 6 === 4) for (let q = 1; q < 5; q++) K.leaf({ at: go(p, [out[0] * 0.05, -q * 0.17, out[2] * 0.05], 1), yaw: yaw + (q % 2 ? 1 : -1), up: -0.1, down: -1.3, len: 0.2, w: [0.05, 0.06], color: ramp(MOSS, 0.7 - q * 0.1), point: true });
    }
    for (let k = 0; k < 8; k++) {
      const t = 0.12 + k * 0.085;
      const [, u] = frame(t);
      moss(K, go(at(t), u, thick(t) * (u[1] > 0 ? 0.95 : -0.95)), 0.34 + s(k, 7) * 0.26, seed * 3 + k + e * 40, { tails: 5 });
    }
    // Feathers and claws hung from the tips.
    for (let k = 0; k < 4; k++) {
      const t = 0.6 + k * 0.09;
      const p = go(at(t), UP, -thick(t) * 0.9);
      const drop = 0.9 + ((k * 5 + seed) % 7) * 0.15;
      const low = go(p, UP, -drop);
      K.of(SKIN.ROPE).line([go(p, UP, 0.12), low], 0.024, CORD, { sides: 4 });
      K.turn(go(low, UP, 0.1), 'y', [[0, -0.09], [0.075, -0.03], [0.075, 0.03], [0, 0.09]], { sides: 7, color: k % 2 ? 0xc8502e : 0xe8b04a, stuff: SKIN.BONE });
      if (k % 2) for (const q of [-0.5, 0.45]) K.in(go(low, UP, -0.62), { yaw: q * 2 + e, pitch: Math.PI / 2 }, () => plume(K, 1.25, 0.34, { seed: k + e, under: true, n: 7, curl: 0.05 }));
      else for (const q of [-1, 0, 1]) fang(K, go(low, [q * 0.1, 0.05, 0], 1), [q * 0.12, -0.62 - (q ? 0 : 0.2), 0.05], 0.085, { lo: 0x7a5632, mid: 0xd9b67c, hi: 0xfff4da, pit: 0x7a5632 }, { bow: [e * 0.18, 0, 0], rings: 4, sides: 6, seed: k + q });
    }
    stonesRound(K, 1.15, 9, 0.52, rubble, seed * 3 + e, { at: [e * (half + 0.9), -0.05, 0], tall: 0.95, spread: 0.24 });
    for (let k = 0; k < 4; k++) moss(K, go([e * (half + 0.9), 0.32, 0], polar(k * 1.7 + 0.4, 1.2), 1), 0.26, seed * 11 + k + e, { tails: 3 });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ along the climb ------------------------------------------------------------ */

/** A pine that has leaned away from the wind all its life: a bent bare trunk and flat clouds of needles. Its crown is to +x. */
export function buildCloudPine(seed, tall = 5) {
  const [K] = trio(seed + 40);
  const s = luck(seed, 899);
  const lean = 0.9 + s(1, 1) * 0.8;
  const spine = (t) => [Math.sin(t * 2.2 + seed) * 0.34 - Math.sin(seed) * 0.34 + lean * t * t, t * tall * (1 - t * 0.08), Math.sin(t * 3 + seed * 2) * 0.3 * t];
  bough(K, along(spine, 12), (t) => 0.3 * (1 - t) ** 0.7 + 0.07 + Math.max(0, 0.1 - t) * 1.6, seed * 3, { sides: 9, tone: 0.3, cut: '', rough: 0.28 });
  // Roots that grip the rock.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + s(k, 2);
    const reach = 0.62 + s(k, 3) * 0.4;
    bough(K, along((t) => polar(a + t * 0.4, 0.16 + reach * t, 0.24 * (1 - t) ** 1.6 - 0.05 * t), 4), (t) => 0.13 * (1 - t) + 0.02, seed * 5 + k, { sides: 6, tone: 0.2, cut: '' });
  }
  const pads = [[1, 0.35, 0, 1.45]];
  for (let k = 0; k < 5; k++) pads.push([0.4 + k * 0.12, 0.6 + s(k, 4) * 0.9 - (k === 0 ? 1.4 : 0), (k % 2 ? 1 : -1) * (0.8 + s(k, 5) * 0.7), 0.88 + s(k, 6) * 0.42]);
  pads.forEach(([t, ox, oz, r], n) => {
    const p = spine(t);
    const q = [p[0] + ox, p[1] + 0.16 + Math.abs(oz) * 0.16, p[2] + oz];
    if (t < 1) {
      bough(K, [p, go(p, [ox * 0.35, -0.08, oz * 0.4], 1), go(p, [ox * 0.75, 0.02, oz * 0.8], 1), q], (u) => 0.12 * (1 - u) + 0.045, seed * 7 + n, { sides: 6, tone: 0.3, cut: '' });
      twigs(K, lerp3(p, q, 0.75), sub(q, p), 0.55, 0.035, seed * 9 + n, 2);
    }
    needles(K, go(q, UP, 0.12), r, r * 0.88, seed * 11 + n, { high: 0.4, sprays: 20 + Math.round(r * 8) });
  });
  // A dead snag, and moss on the weather side.
  const p = spine(0.3);
  bough(K, [p, go(p, [-0.4, 0.22, 0.12], 1), go(p, [-0.72, 0.2, 0.2], 1)], (t) => 0.075 * (1 - t * 0.7), seed * 13, { sides: 5, tone: 0.9, cut: 'b' });
  twigs(K, go(p, [-0.7, 0.2, 0.2], 1), [-1, 0.3, 0.2], 0.35, 0.022, seed * 15, 2);
  moss(K, [-0.14, 0.2, 0.16], 0.24, seed, { tails: 3 });
  return pieces(K);
}

/** A lantern of old stone, mossed on its roof, a flame behind its lattice. The light is 1.35 m up. */
export function buildStoneLantern(seed) {
  const [K, G] = trio(seed + 50);
  const s = luck(seed, 900);
  const six = (rows, tone, more) => K.next().turn([0, 0, 0], 'y', rows.map(([r, y, t = tone]) => [r, y, rock(t)]), { sides: 6, smooth: false, stuff: SKIN.STONE, ...more });
  // Plinth, a collar of lotus, the shaft with its band, the platform.
  six([[0.5, -0.05], [0.5, 0.13], [0.46, 0.17, 0.7], [0.4, 0.17]], 0.36);
  K.next().turn([0, 0, 0], 'y', [[0.41, 0.16], [0.4, 0.24], [0.3, 0.33], [0.22, 0.35]], { sides: 12, smooth: false, color: rock(0.52), stuff: SKIN.STONE });
  K.next().turn([0, 0, 0], 'y', [[0.22, 0.33], [0.185, 0.4], [0.18, 0.58], [0.235, 0.61], [0.235, 0.68], [0.18, 0.71], [0.18, 0.88], [0.24, 0.96]], { sides: 10, color: rock(0.48), stuff: SKIN.STONE });
  six([[0.24, 0.94], [0.42, 1.04, 0.6], [0.44, 1.1, 0.66], [0.4, 1.13, 0.8], [0.2, 1.13]], 0.4);
  // The light box: six posts, a lattice across each window, the flame behind it.
  const corner = (k, r, y) => polar(((k + 0.0) / 6) * TAU, r, y);
  G.turn([0, 0, 0], 'y', [[0.235, 1.14, 0xffe08a], [0.235, 1.3, 0xffc04c], [0.235, 1.5, 0xff8a2e], [0.235, 1.62, 0xd85a1a]], { sides: 6, smooth: false });
  for (let k = 0; k < 6; k++) {
    K.of(SKIN.STONE).rod(corner(k, 0.3, 1.11), corner(k, 0.3, 1.64), 0.04, rock(0.55), { sides: 5, ends: '' });
    const [a, b] = [corner(k, 0.29, 0), corner(k + 1, 0.29, 0)];
    const m = lerp3(a, b, 0.5);
    K.of(SKIN.WOOD).bar(go(m, UP, 1.13), go(m, UP, 1.62), 0.02, 0.02, 0x3a2a1c);
    for (const y of [1.29, 1.46]) K.bar(go(a, UP, y), go(b, UP, y), 0.018, 0.018, 0x3a2a1c);
  }
  six([[0.36, 1.61], [0.37, 1.67]], 0.5, {});
  // The roof: a broad cap, hollow in its slopes, that turns up at its corners.
  const nu = 24;
  const roof = (i, j) => {
    const q = (i / nu) * TAU;
    const f = Math.abs((((i % 4) + 4) % 4) - 2) / 2; // 1 at a corner, 0 between them
    const t = j / 5;
    const hex = Math.cos(Math.PI / 6) / Math.cos(((((i % 4) + 4) % 4) / 4) * (Math.PI / 3) - Math.PI / 6);
    const r = (0.13 + 0.56 * t ** 0.9) * hex * (1 + f * t * t * 0.07);
    return [Math.cos(q) * r, 1.98 - 0.29 * t ** 0.62 + f ** 2 * t ** 4 * 0.13 - (j === 5 ? 0.015 : 0), Math.sin(q) * r];
  };
  const wild = (i, j) => vnoise(Math.cos((i / nu) * TAU) * 1.6 + 9, Math.sin((i / nu) * TAU) * 1.6 + 9 + j * 0.3, seed + 5);
  shell(K.of(SKIN.STONE), nu, 5, roof, null, { wrap: true, side: -1, smooth: 0.5, stuff: SKIN.STONE, paint: (i, j) => (wild(i, j) > 0.52 ? ramp(MOSS, 0.2 + s(i, j) * 0.6) : rock(0.4 + s(i, j) * 0.3 + (i % 4 === 0 ? 0.2 : 0))) });
  shell(K, nu, 1, (i, j) => (j ? go(go([0, 0, 0], roof(i, 5), 0.62), UP, 0.62) : go(roof(i, 5), UP, -0.055)), () => rock(0.16), { wrap: true, side: 1, smooth: 0.2, stuff: SKIN.STONE });
  for (let i = 0; i < nu; i++) K.face([roof(i, 5), roof(i + 1, 5), go(roof(i + 1, 5), UP, -0.055), go(roof(i, 5), UP, -0.055)], roof(i + 0.5, 0).map((v, a) => (a === 1 ? 0 : v)), rock(0.62), { stuff: SKIN.STONE });
  for (let k = 0; k < 5; k++) {
    const i = Math.floor(s(k, 9) * nu);
    const j = 1.5 + s(k, 10) * 2.6;
    moss(K, go(lerp3(roof(i, Math.floor(j)), roof(i, Math.ceil(j)), j % 1), UP, 0.01), 0.11 + s(k, 11) * 0.08, seed * 7 + k, { tails: k % 2 ? 3 : 0, sides: 7 });
  }
  K.of(SKIN.STONE).next().turn([0, 1.95, 0], 'y', [[0.15, 0], [0.12, 0.06], [0.07, 0.09], [0.12, 0.15], [0.125, 0.21], [0.08, 0.29], [0, 0.37]], { sides: 9, color: rock(0.68), stuff: SKIN.STONE });
  moss(K, [-0.42, 0.02, 0.36], 0.24, seed + 3, { tails: 5 });
  tuft(K, [0.44, 0, 0.3], 0.24, 7, seed);
  return pieces(K, G);
}

/** A pole for the prayer flags hunters string across the climb: bound with cord, a carved Budge Dragon's head on top. The cords tie on 5 m up. */
export function buildFlagPole(seed) {
  const [K, G] = trio(seed + 60);
  const s = luck(seed, 901);
  const at = (t) => [Math.sin(t * 4 + seed) * 0.04, t * 5.06, 0];
  limb(K.of(SKIN.WOOD, UP), along(at, 9), (t) => 0.128 - t * 0.034, null, { sides: 9, stuff: SKIN.WOOD, smooth: 0.9, paint: (t, q, k, j) => shade(mix(0x6a4428, 0x9a6c40, s(j, k >> 1)), 0.9 + t * 0.14) });
  // Cord bound round it, a gold thread under each, the ends left hanging.
  for (let k = 0; k < 5; k++) {
    const y = 0.5 + k * 1.06;
    const p = at(y / 5.06);
    const r = 0.13 - (y / 5.06) * 0.034;
    for (let q = 0; q < 3; q++) K.of(SKIN.ROPE).turn([p[0], y + q * 0.05, 0], 'y', [[r, -0.026], [r + 0.028, 0], [r, 0.026]], { sides: 9, color: [0xc8502e, 0xa83c22, 0xd8683a][q], stuff: SKIN.ROPE });
    K.of(SKIN.BRASS).turn([p[0], y + 0.145, 0], 'y', [[r, -0.018], [r + 0.02, 0], [r, 0.018]], { sides: 9, color: 0xf0c860, stuff: SKIN.BRASS });
    const f = [Math.cos(k * 2 + seed), 0, Math.sin(k * 2 + seed)];
    for (const d of [0.22, 0.3]) K.line([go([p[0], y, 0], f, r + 0.02), go([p[0], y - d * 0.5, 0], f, r + 0.07), go([p[0] + (d - 0.26), y - d, 0], f, r + 0.05)], 0.013, 0xc8502e, { sides: 4 });
  }
  // The ring the cords are tied to.
  K.of(SKIN.IRON).turn([at(1)[0], 4.98, 0], 'y', [[0.1, -0.03], [0.135, -0.03], [0.135, 0.03], [0.1, 0.03]], { sides: 9, color: 0x6a6c72, stuff: SKIN.IRON });
  // The head: carved of one block, painted jade, its paint worn off along the brow.
  const top = at(1)[0];
  const field = melt(0.05, egg([0, 5.16, 0.12], [0.17, 0.16, 0.22]), rod([0, 5.12, 0.25], [0, 5.08, 0.56], 0.125, 0.085), rod([0, 5.0, 0.02], [0, 5.1, 0.06], 0.1, 0.12), egg([0, 5.13, 0.58], [0.085, 0.05, 0.07]));
  carve(K.of(SKIN.WOOD), (x, y, z) => Math.max(field(Math.abs(x - top), y, z), -Math.max(Math.abs(y - 5.03 + (z - 0.5) * 0.12) - 0.014, 0.3 - z)), [top - 0.26, 4.9, -0.16, top + 0.26, 5.4, 0.74], {
    step: 0.062, smooth: 0.6, stuff: SKIN.WOOD, seed, color: (p, n) => (n[1] > 0.86 && s(Math.round(p[2] * 14), 5) > 0.6 ? 0x9a7a50 : shade(ramp(JADE, 0.42 + n[1] * 0.24), 0.9 + s(Math.round(p[0] * 20), Math.round(p[2] * 20)) * 0.2)),
  });
  for (const e of [-1, 1]) {
    G.orb([top + e * 0.125, 5.215, 0.25], [0.034, 0.036, 0.04], 0xffd23c, { rows: 4, sides: 7 });
    K.of(SKIN.WOOD).line([[top + e * 0.05, 5.27, 0.33], [top + e * 0.14, 5.285, 0.24], [top + e * 0.17, 5.25, 0.12]], 0.022, 0xf0c860, { sides: 4, stuff: SKIN.WOOD });
    horn(K, (t) => [top + e * (0.09 + t * 0.13), 5.27 + t * 0.26 - t * t * 0.03, 0.05 - t * 0.3], 0.042, [0xb27a3e, 0xfff2d2], { rings: 8, sides: 6, seed });
    for (const side of [1, -1]) K.face([[top + e * 0.15, 5.2, 0.04], [top + e * 0.34, 5.3, -0.14], [top + e * 0.28, 5.16, -0.12], [top + e * 0.3, 5.06, -0.1], [top + e * 0.14, 5.08, 0.03]], [0.3 * e, 0, side], 0x1f8f96, { stuff: SKIN.WOOD });
  }
  stonesRound(K, 0.27, 7, 0.19, rubble, seed, { tall: 0.95, spread: 0.3 });
  moss(K, [0.24, 0.12, 0.1], 0.13, seed, { tails: 3, sides: 7 });
  tuft(K, [-0.3, 0, 0.2], 0.26, 6, seed);
  return pieces(K, G);
}

/** A shoulder of mountain rock for the foot of a cliff, mossed on its ledges, grass and a few flowers rooted in it. Its back is to -z. */
export function buildAlpineOutcrop(seed) {
  const [K, G] = trio(seed + 70);
  const s = luck(seed, 902);
  shoulder(K, G, seed, { bed: (k, v) => (v > 0.8 ? 0x9a8c78 : rock(0.14 + v * 0.7)), top: MOSS[1], ledge: mix(rock(0.6), MOSS[1], 0.62), stones: rubble });
  for (let k = 0; k < 4; k++) {
    const p = polar(0.4 + k * 0.76 + s(k, 1) * 0.3, 1.6 + s(k, 2) * 0.16, 0.02);
    p[2] = p[2] * 0.86 - 0.5;
    if (k % 2) tuft(K, p, 0.3, 7, seed * 3 + k);
    else moss(K, p, 0.24 + s(k, 3) * 0.12, seed * 5 + k, { tails: 3 });
  }
  return pieces(K, G);
}

/** Vines and roots that trail over an edge, small flowers alight on them. Hangs from y 0, back to -z. */
export function buildVineFall(seed) {
  const [K] = trio(seed + 80);
  K.foot = 1;
  const s = luck(seed, 903);
  const [petal, heart] = seed % 2 ? [0xffa84a, 0xffe08a] : [0x7aa4ff, 0xe4eeff];
  for (let k = 0; k < 6; k++) {
    const thick = k % 3 === 0;
    const len = (thick ? 2.1 : 1.2) + s(k, 1) * 1.2;
    const x0 = ((k + 0.2 + s(k, 2) * 0.6) / 6 - 0.5) * 1.6;
    const at = (t) => [x0 + (vnoise(t * 4.4 + 9, k * 3 + seed, 904) - 0.5) * 0.5 * Math.min(1, t * 3), 0.05 - t * len, 0.04 + (thick ? 0.05 : 0) + vnoise(t * 4 + 30, k * 3 + seed, 905) * 0.18];
    limb(K.of(SKIN.ROUGH, UP), along(at, Math.round(3 + len * 1.6)), (t) => (thick ? 0.075 : 0.042) * (1 - t) ** 0.6 + 0.009, (t) => mix(0x5a4628, 0x6a8a3a, clamp(t * 1.3, 0, 1)), { sides: 5, stuff: SKIN.ROUGH });
    const n = Math.round(len * 6.5);
    for (let q = 0; q < n; q++) {
      const t = 0.08 + (q / n) * 0.92;
      const e = q % 2 ? 1 : -1;
      const l = (0.23 + s(q, k + 20) * 0.13) * (1.1 - t * 0.4);
      K.leaf({ at: at(t), yaw: Math.PI / 2 - e * (0.75 + s(q, k + 40) * 0.5), up: 0.1 + s(q, k + 60) * 0.4, down: -1.25, len: l, w: [l * 0.3, l * 0.36], color: (v) => ramp([0x2f5a26, 0x5c9a3e, 0xa4cc5a], 0.2 + s(q, k + 80) * 0.4 + v * 0.35), point: true });
    }
    for (let q = 0; q < (thick ? 4 : 2); q++) {
      const p = go(at(0.3 + q * 0.2 + s(k, 4) * 0.12), [(s(q, k + 100) - 0.5) * 0.12, 0, 0.07], 1);
      K.bloom(...p, { petals: 5, len: 0.12, w: [0.036, 0.05, 0.026], color: (v) => mix(heart, petal, clamp(v * 1.8, 0, 1)), heart, hw: 0.016, hh: 0.012, up: 0.7, down: 0.0, yaw: q + k });
    }
  }
  return pieces(K);
}

/** What is left of something large that was carried up here, grass grown through it. */
export function buildOldBones(seed) {
  const [K, G] = trio(seed + 90);
  const s = luck(seed, 906);
  carcass(K, seed, { lo: 0x8a7a5c, mid: 0xd0c09a, hi: 0xf6eeda, pit: 0x6a5c44 });
  for (let k = 0; k < 7; k++) moss(K, [-4.3 + k * 1.42, 0.05, (s(k, 1) - 0.5) * 1.3], [0.7 + s(k, 2) * 0.3, 0.5 + s(k, 3) * 0.24], seed * 3 + k, { tall: 0.34, tails: 6, sides: 10 });
  for (let k = 0; k < 16; k++) tuft(K, [-4.4 + k * 0.58, 0.02, (k % 2 ? 1 : -1) * (0.4 + s(k, 4) * 1.1)], 0.42 + s(k, 5) * 0.3, 7, seed * 5 + k);
  for (let k = 0; k < 9; k++) flower(K, [-3.9 + k * 0.95, 0.02, (k % 2 ? -1 : 1) * (0.5 + s(k, 6) * 0.9)], 0.42 + s(k, 7) * 0.2, k % 3, seed * 7 + k);
  return pieces(K, G);
}

/** A boulder a dragon has kept its claws keen on: four long gouges down its face (to +z), dark in the pale stone. */
export function buildClawStone(seed) {
  const [K] = trio(seed + 100);
  const s = luck(seed, 907);
  const TALL = 2.3;
  const nv = 11;
  // Its grid stands close where the gouges run: [angle from the front, which gouge, depth]. Four gouges, each a lip, a pit and a lip.
  const cols = [];
  for (let g = 0; g < 4; g++) {
    const q = -0.66 + g * 0.44;
    cols.push([q - 0.115, g, -0.3], [q - 0.035, g, 1], [q + 0.03, g, 0.92], [q + 0.1, g, -0.3]);
  }
  for (let k = 0; k < 9; k++) cols.push([1.12 + (k / 8) * (TAU - 2.24), -1, 0]);
  const cut = (g, t) => (g < 0 ? 0 : clamp(Math.sin(Math.PI * clamp((t - 0.16 - g * 0.02) / (0.72 - Math.abs(g - 1.5) * 0.05), 0, 1)) * 1.7, 0, 1));
  const at = (i, j) => {
    const [q0, g, d] = cols[i];
    const t = j / nv;
    // The gouges lean over as they go down.
    const q = q0 + (g < 0 ? 0 : (0.5 - t) * 0.22);
    const [c, z] = [Math.sin(q), Math.cos(q)];
    const w = (1.0 - t * 0.24) * (1 - t ** 5 * 0.55);
    const r = ((Math.abs(c) / w) ** 2.5 + (Math.abs(z) / (w * 0.78)) ** 2.3) ** (-1 / 2.4) * (0.86 + vnoise(c * 1.8 + 6, z * 1.8 + t * 2.4, seed) * 0.3) + (g < 0 ? (s(i, j) - 0.5) * 0.18 : (s(g, j) - 0.5) * 0.07);
    const o = r - cut(g, t) * d * 0.19;
    return [c * o, t * TALL - 0.06, z * o - t * 0.14];
  };
  shell(K.of(SKIN.STONE), cols.length, nv, at, null, {
    wrap: true, side: -1, smooth: 0.12, stuff: SKIN.STONE,
    paint: (i, j) => {
      const [, g, d] = cols[i];
      const k = cut(g, j / nv);
      const base = rock(clamp(0.22 + (j / nv) * 0.4 + (vnoise(i * 0.7, j * 0.55, seed) - 0.5) * 0.7, 0, 1));
      return d > 0 && k > 0.2 ? mix(base, 0x16181c, k * 0.96) : d < 0 && k > 0.3 ? mix(base, 0xdcd8cc, 0.6) : base;
    },
  });
  const crown = cols.map((_, i) => at(i, nv));
  const peak = [0, TALL + 0.02, -0.16];
  for (let i = 0; i < cols.length; i++) K.face([crown[i], crown[(i + 1) % cols.length], peak], UP, i % 3 ? ramp(MOSS, 0.4) : rock(0.7), { stuff: i % 3 ? SKIN.LEAF : SKIN.STONE });
  // Moss over its back and shoulders, chips lying under the gouges.
  for (let k = 0; k < 6; k++) {
    const i = 17 + Math.round(s(k, 21) * 6);
    moss(K, go(at(i, 9 + (k % 3)), UP, 0.0), 0.24 + s(k, 22) * 0.16, seed * 3 + k, { tails: 5 });
  }
  moss(K, [0.1, TALL - 0.02, -0.26], [0.46, 0.34], seed * 5, { tall: 0.36, tails: 6 });
  for (let k = 0; k < 8; k++) K.chunk([(s(k, 23) - 0.5) * 1.5, 0.03, 0.78 + s(k, 24) * 0.34], 0.05 + s(k, 25) * 0.07, pick([rock(0.8), rock(0.55), 0xd8d4c8], k), { n: 6, seed: seed * 7 + k, stuff: SKIN.STONE });
  tuft(K, [-0.92, 0, 0.4], 0.32, 7, seed);
  tuft(K, [0.96, 0, 0.1], 0.28, 6, seed + 1);
  return pieces(K);
}

/** Scales, down and long feathers a Budge Dragon has dropped, lying flat. */
export function buildDragonLitter(seed) {
  const [K] = trio(seed + 110);
  const s = luck(seed, 908);
  scatter(6, 0.92, seed).forEach((p, k) => K.in(p, { yaw: s(k, 1) * TAU, pitch: (s(k, 2) - 0.5) * 0.3, size: 0.8 + s(k, 3) * 0.4 }, () => scale(K, 0.36, seed + k, k % 3 ? JADE : [0x0d5148, 0x22a566, 0x9fe08e])));
  for (let k = 0; k < 2; k++) K.in(polar(s(k, 4) * TAU, 0.3 + k * 0.35, 0.05 + k * 0.03), s(k, 5) * TAU, () => plume(K, 0.92, 0.24, { seed: seed + k, n: 7, curl: 0.12 }));
  for (let k = 0; k < 3; k++) down(K, polar(k * 2 + seed, 0.62, 0.02), 0.13, seed * 3 + k);
  return pieces(K);
}

/** A cushion of alpine flowers: `kind` 0 firebells, 1 gentians, 2 edelweiss. */
export function buildAlpineFlowers(seed, kind = 0) {
  const [K] = trio(seed + 120 + kind);
  const s = luck(seed * 3 + kind, 909);
  scatter(15, 0.46, seed).forEach((p, k) => {
    const a = Math.atan2(p[2], p[0]) + (s(k, 1) - 0.5);
    const len = 0.2 + s(k, 2) * 0.16;
    K.leaf({ at: p, yaw: a, up: 0.95 - s(k, 3) * 0.4, down: -0.35, len, w: [0.036, 0.05, 0.03], color: (t) => mix(kind === 2 ? 0x5a7a58 : 0x2a5a2e, kind === 2 ? 0xb4c8a0 : 0x8cbc4c, t * 0.7 + s(k, 4) * 0.3), point: true });
  });
  scatter(9, 0.5, seed + 0.8).forEach((p, k) => K.in(p, { size: kind === 2 ? 1.15 : 1.4 }, () => flower(K, [0, 0, 0], kind === 0 ? 0.34 + s(k, 5) * 0.24 : 0.16 + s(k, 5) * 0.14, kind, seed * 11 + k)));
  return pieces(K);
}

/* ------------------------------------------------------------ the ranges beyond ------------------------------------------------------------ */

/** A mountain of the range beyond: ridges running down from its peaks, snow lying in the gullies, dark woods round its foot. About 68 m across and as high at scale 1. */
export function buildFarPeak(seed) {
  const [K] = trio(seed + 130);
  const peaks = [[0, -0.5, 66, 30], [-20 + (seed % 3) * 3, -4 + (seed % 2) * 7.5, 40, 18], [19.5 - (seed % 2) * 6, 4.5, 49, 19.5], [9, -13.5 + (seed % 2) * 4.5, 36, 16.5]];
  const height = (x, z) => {
    let h = -3;
    for (const [px, pz, ph, pr] of peaks) {
      const a = Math.atan2(z - pz, x - px);
      const d = Math.hypot(x - px, (z - pz) * 1.15);
      const ridge = 1 - Math.abs(vnoise(Math.cos(a) * 1.9 + 7, Math.sin(a) * 1.9 + 7 + ph, seed) - 0.5) * 3.4;
      const run = 1 - d / (pr * (0.74 + Math.max(0, ridge) * 0.56));
      if (run > 0) h = Math.max(h, ph * run ** 1.24);
    }
    return h > 0 ? h + (vnoise(x * 0.16 + 40, z * 0.16 + 40, seed + 2) - 0.5) * 6 * Math.min(1, h / 12) : h;
  };
  const [nu, nv] = [34, 26];
  const P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const x = (i / nu - 0.5) * 69 + (hash3(i, j, seed, 910) - 0.5) * 1.5;
    const z = (j / nv - 0.5) * 51 + (hash3(i, j, seed, 911) - 0.5) * 1.5;
    P.push([x, height(x, z), z]);
  }
  // The peaks themselves stand where they should, not where the grid falls.
  for (const [px, pz, ph] of peaks) {
    const near = P.reduce((b, p, k) => (Math.hypot(p[0] - px, p[2] - pz) < Math.hypot(P[b][0] - px, P[b][2] - pz) ? k : b), 0);
    P[near] = [px, Math.max(P[near][1], ph), pz];
  }
  // (Snow, rock or wood is told for both halves of a cell together, by how the whole of it lies: `lie`.)
  const facet = (a, b, c, k, lie, mid) => {
    if (Math.max(a[1], b[1], c[1]) < 0.4) return;
    let n = cross(sub(b, a), sub(c, a));
    if (n[1] < 0) n = n.map((v) => -v);
    n = unit(n);
    const [x, h, z] = mid;
    const q = hash3(k, 3, seed, 912);
    const line = 25 + (vnoise(x * 0.12 + 30, z * 0.12 + 30, seed + 6) - 0.5) * 18;
    const wood = 15 + (vnoise(x * 0.12 + 60, z * 0.12 + 60, seed + 9) - 0.5) * 14;
    const snow = h > line && lie > 0.34 - (h - line) * 0.012;
    const trees = !snow && h < wood && lie > 0.28;
    // Beds of rock run level through the whole of it.
    const bed = hash3(Math.floor((h + vnoise(x * 0.05 + 9, z * 0.05, seed) * 10) / 3.4), 1, seed, 913);
    const c0 = snow ? shade(0xeaf1f8, 0.93 + q * 0.09) : trees ? mix(0x24483a, 0x426a48, q) : shade(mix(0x5a626e, 0x969ba2, bed * 0.8 + q * 0.2), 0.86 + n[1] * 0.24);
    K.face([a, b, c], n, c0, { stuff: snow ? SKIN.PLASTER : trees ? SKIN.LEAF : SKIN.STONE, uv: [a, b, c].map((p) => [(Math.abs(n[0]) > Math.abs(n[2]) ? p[2] : p[0]) / 6, (n[1] > 0.75 ? p[2] : p[1]) / 6]), end: false });
    // Spires of the wood stand up out of it.
    if (trees && h > 0.6) for (let m = 0; m < 3; m++) {
      const [u, v] = [hash3(k, m, seed, 915), hash3(k, m, seed, 916)];
      const at = go(go(a, sub(b, a), u + v > 1 ? 1 - u : u), sub(c, a), u + v > 1 ? 1 - v : v);
      const t = 1.3 + hash3(k, m, seed, 917) * 1.5;
      const tone = mix(0x1f4034, 0x44704a, hash3(k, m, seed, 914));
      for (let e = 0; e < 3; e++) {
        const [f, g] = [polar(e * 2.094 + q * 6, t * 0.26), polar((e + 1) * 2.094 + q * 6, t * 0.26)];
        K.face([go(at, f, 1), go(at, g, 1), go(at, UP, t)], [f[0] + g[0], t * 0.4, f[2] + g[2]], shade(tone, 0.82 + e * 0.12), { stuff: SKIN.LEAF, end: false });
      }
    }
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const o = j * (nu + 1) + i;
    const [a, b, d, e] = [P[o], P[o + 1], P[o + nu + 2], P[o + nu + 1]];
    const lie = Math.abs(unit(cross(sub(d, a), sub(e, b)))[1]);
    const mid = [0, 1, 2].map((q) => (a[q] + b[q] + d[q] + e[q]) / 4);
    // Cut along the ridge, not across it.
    const cut = Math.abs(a[1] - d[1]) < Math.abs(b[1] - e[1]) ? [[a, b, d], [a, d, e]] : [[a, b, e], [b, d, e]];
    cut.forEach((t, q) => facet(...t, o * 2 + q, lie, mid));
  }
  return pieces(K);
}
