import { RNG, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN, pieces } from './joinery.js';
import { trio } from './dwarfKit.js';
import { TAU, UP, along, between, blobby, go, lerp3, limb, polar, shell, stonesRound, sub, unit } from './formKit.js';
import { carcass, fang } from './dragonBones.js';
import { skull, sword } from './furnish.js';
import { longBone } from './boneKit.js';
import { boulder, hewn, menhir, stroke } from './foldKit.js';
import { ASH, CHAR, CRUMBS, CRUST, DEEP, FIRE, GLASS, HI, IRON, SULPHUR, WHITE, blade, column, crack, crust, drift, heat, heatOf, heave, iron, lava, lerp, rim, tusk } from './emberKit.js';

/**
 * What stands in the Emberdeep (src/world/emberdeep.js): basalt that cooled in columns with the fire still in its joints,
 * black glass, brimstone, ash, and the iron the cinderkin have hung in it. Shaped by seed alone.
 */

/** A shoulder of basalt that stands out of the wall in beds, ash on its ledges, most of them split by the fire. Its back is to -z. */
export function buildEmberOutcrop(seed) {
  const [K, G] = trio(seed);
  const h = (i) => hash3(seed, i, 1, 820);
  const tall = [3.4, 3.9, 3.5, 5.4, 3.4, 3.9][(seed - 1) % 6];
  const s = h(1) > 0.5 ? 1 : -1;
  const back = -0.5;
  const light = seed % 3 === 1 ? null : (b, i) => heatOf(0.82 - b * 0.16 + (hash3(b, i, seed, 821) - 0.5) * 0.3);
  const o = { rock: CRUST, moss: 0, back, G, light };
  boulder(K, [s * 0.3, tall * 0.42, -0.32], [1.62 - tall * 0.05, tall * 0.74, 1.14], seed * 43 + 1, { ...o, cuts: 24, beds: 4 + (tall > 5 ? 2 : 0), flat: 0.76 });
  boulder(K, [-s * 0.98, tall * (0.2 + h(2) * 0.1), -0.18], [1.16, tall * 0.36, 1.06], seed * 43 + 2, { ...o, cuts: 20, beds: 2, flat: 0.66 });
  boulder(K, [s * 1.26, tall * 0.12, -0.1], [0.92, tall * (0.2 + h(3) * 0.1), 0.94], seed * 43 + 3, { ...o, light: null, cuts: 16, beds: 1, flat: 0.7 });
  for (let k = 0; k < 5; k++) {
    const r = 0.14 + hash3(seed, k, 2, 822) * 0.14;
    K.chunk([lerp(-1.75, 1.75, (k + hash3(seed, k, 3, 822)) / 5), r * 0.5, 0.84 + hash3(seed, k, 4, 822) * 0.16], [r * 1.2, r * 0.8, r], CRUMBS[k % 4], { n: 8, seed: seed * 9 + k, stuff: SKIN.STONE });
  }
  return pieces(K, G);
}

/** What the fire left of a great beast: its ribs, black at the root and grey at the tip, ash drifted between them. */
export function buildCharredRibs(seed) {
  const [K, G] = trio(seed);
  carcass(K, seed, CHAR);
  for (let k = 0; k < 4; k++) {
    const h = (i) => hash3(k, i, seed, 823);
    drift(K, G, [1.1 + h(1) * 0.5, 0.8 + h(2) * 0.3], (x, z) => 0.34 * Math.max(0, 1 - Math.hypot(x / 1.3, z / 0.95)) ** 0.8 * (0.7 + h(3) * 0.6), seed * 5 + k, { n: 13, rings: 3, coals: 7, lit: 0.5, seams: 2, at: [-3.9 + k * 2.6, (h(4) - 0.5) * 2.4] });
  }
  // Bone that still smoulders where the marrow was.
  for (let k = 0; k < 7; k++) {
    const x = -4.2 + k * 1.38;
    const pts = along((t) => [x + (t - 0.5) * 0.6, 0.62 + Math.sin(((x + 5.1) / 10.2) * 2.6) * 0.42 + (hash3(k, Math.round(t * 4), seed, 824) - 0.5) * 0.08, 0.36], 4);
    crack(K, G, pts, pts.map(() => [0, 0.5, 1]), (t) => 0.03 * Math.sin(Math.PI * clamp(t, 0.05, 0.95)) + 0.004, (t) => 0.2 + 0.2 * Math.sin(t * 3));
  }
  return pieces(K, G);
}

/** A stand of basalt columns, the tallest in the middle, broken steps of them round it. */
export function buildBasalt(seed, tall = 7) {
  const [K, G] = trio(seed);
  K.footHigh = 1.2;
  const h = (k, i) => hash3(k, i, seed, 825);
  const r = 0.625;
  const turn = 0;
  column(K, G, 0, 0, r, -0.08, tall, seed * 13, { turn });
  // They cooled against one another: each stands in the next one's lap.
  for (let k = 0; k < 6; k++) {
    const a = turn + ((k + 0.5) / 6) * TAU;
    column(K, G, Math.cos(a) * 1.13, Math.sin(a) * 1.13, r, -0.08, tall * (0.2 + h(k, 1) * 0.62), seed * 13 + 1 + k, { turn });
  }
  for (let k = 0; k < 5; k++) {
    const a = ((k + h(k, 2) * 0.8) / 5) * TAU;
    column(K, G, Math.cos(a) * 1.84, Math.sin(a) * 1.84, 0.46, -0.08, Math.max(0.3, tall * (0.05 + h(k, 3) * 0.09)), seed * 13 + 8 + k, { fire: 0, turn: h(k, 4), drum: 0.6 });
  }
  stonesRound(K, 2.05, 9, 0.2, CRUMBS, seed, { spread: 0.24 });
  return pieces(K, G);
}

/** A smoking chimney of crust: a cone built up out of its own spatter, fire in its throat and running down its side. */
export function buildVent(seed, tall = 1.9) {
  const [K, G] = trio(seed);
  const [nu, nv] = [18, 7];
  const lip = (k) => (hash3(k >> 1, 1, seed, 826) - 0.6) * 0.42;
  const flank = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const t = j / nv;
    const a = (k / nu) * TAU;
    const lobe = Math.max(0, Math.sin(t * 8 + hash3(k >> 1, 2, seed, 826) * 6)) * 0.2 * (1 - t);
    const r = 1.27 * (1 - t) ** 1.35 + 0.42 + lobe + (vnoise(Math.cos(a) * 1.5 + 6, Math.sin(a) * 1.5 + 6 + t, seed) - 0.5) * 0.34 * (1.1 - t);
    return polar(a, r, -0.05 + (tall + lip(k) + 0.05) * t);
  };
  K.of(SKIN.STONE);
  shell(K, nu, nv, flank, null, { wrap: true, smooth: 0.15, paint: (i, j) => mix(crust(i, j, seed, 0.1 + hash3(i >> 1, j, seed, 827) * 0.75 - (j / nv) * 0.1), 0x6a2c1c, clamp((j - 4) / 5, 0, 0.6)) });
  // The throat, hotter the deeper it goes.
  const pit = tall * 0.8;
  const throat = (i, j) => {
    const top = flank(i, nv);
    return [top[0] * (0.8 - j * 0.08), lerp(top[1] - 0.02, pit, j / 2), top[2] * (0.8 - j * 0.08)];
  };
  shell(K, nu, 1, (i, j) => (j ? throat(i, 0) : flank(i, nv)), (i) => (hash3(i, 3, seed, 826) > 0.55 ? null : 0x5a2a20), { wrap: true, smooth: 0.3 });
  shell(G, nu, 1, (i, j) => (j ? throat(i, 0) : flank(i, nv)), (i) => (hash3(i, 3, seed, 826) > 0.55 ? heatOf(0.8 - hash3(i, 4, seed, 826) * 0.4) : null), { wrap: true, smooth: 0 });
  shell(G, nu, 2, throat, null, { wrap: true, smooth: 0, paint: (i, j) => heat(0.3 + j * 0.3) });
  G.disc([0, pit + 0.01, 0], 'y', 0.3, WHITE, { sides: 9 });
  // It has boiled over on one side.
  const spot = between(flank, nv);
  const i0 = hash3(seed, 1, 1, 1) * nu;
  const path = Array.from({ length: 15 }, (_, q) => [i0 + Math.sin(q * 0.6 + seed) * 0.5 * (q / 15), nv * (1 - q / 14) * 0.998]);
  const N = path.map(([i]) => { const a = (i / nu) * TAU; return unit([Math.cos(a), 0.9, Math.sin(a)]); });
  crack(K, G, path.map(([i, j]) => spot(i, j)), N, (t) => 0.06 + t * 0.1 + Math.sin(t * 21) * 0.016, (t) => 0.92 - t * 0.6, { lift: 0.035, core: 0.35 });
  // Runs that set on the way down, clots that hung where they fell.
  for (let k = 0; k < 7; k++) {
    const h = (i) => hash3(k, i, seed, 828);
    const i1 = i0 + 1.6 + ((k + h(1) * 0.7) / 7) * (nu - 3);
    const [t0, t1] = [0.95 - h(2) * 0.3, 0.05 + h(3) * 0.4];
    const pts = along((t) => go(spot(i1 + Math.sin(t * 5 + k) * 0.3, lerp(t0, t1, t) * nv), UP, -0.02), 5);
    limb(K, pts, (t) => 0.02 + 0.095 * Math.sin(Math.min(1, t * 1.06) ** 1.6 * Math.PI * 0.86), null, { sides: 5, up: [pts[2][0], 1, pts[2][2]], paint: (t, q, n) => crust(n, k, seed, n % 2 ? 0.8 : 0.3) });
  }
  for (let k = 0; k < 9; k++) {
    const t = 0.1 + hash3(k, 5, seed, 828) * 0.7;
    const s = 0.08 + (1 - t) * 0.12;
    K.chunk(spot(k * 2.4 * (nu / TAU), t * nv), [s, s * 0.7, s], crust(k, 3, seed, 0.6), { stuff: SKIN.STONE, seed: seed + k, n: 7, turn: k, under: 0.6 });
  }
  return pieces(K, G);
}

/** Tall thin chimneys standing together, each built of rings of its own spatter, a coal in its mouth. */
export function buildSmokers(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 1;
  for (let k = 0; k < 6; k++) {
    const h = (i) => hash3(k, i, seed, 829);
    const a = k * 1.05 + h(1);
    const o = k ? 0.66 + h(2) * 0.5 : 0;
    const tall = k ? 1.3 + h(3) * 2.34 : 4.45;
    const lean = (h(4) - 0.5) * 0.16;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const n = Math.round(tall * 4);
    const at = (t) => [x + lean * t * tall + Math.sin(t * 6 + k) * 0.05, -0.1 + t * (tall + 0.1), z - lean * 0.7 * t * tall];
    const r = (t) => 0.5 * (1 - t) ** 0.85 + 0.2;
    // Each ring sagged a little over the one below it.
    const grid = limb(K, along(at, n), (t, q) => { const m = Math.round(t * n); return r(t) * (0.86 + hash3(m, k, seed, 872) * 0.3 + (hash3(m * 9 + Math.round(q * 1.4), k, seed, 873) - 0.5) * 0.18); }, null, { sides: 9, smooth: 0.25, up: [0, 0, 1], paint: (t, q, m, j) => mix(crust(j, m >> 1, seed + k, 0.15 + t * 0.45 + (m % 2 ? 0.2 : 0)), 0xa89a94, t > 0.93 ? 0.5 : 0) });
    const top = at(1);
    const ring = Array.from({ length: 9 }, (_, j) => grid(j, n));
    const inner = ring.map((p) => [top[0] + (p[0] - top[0]) * 0.72, top[1] - 0.05, top[2] + (p[2] - top[2]) * 0.72]);
    ring.forEach((p, j) => {
      const i = (j + 1) % 9;
      K.next().face([p, ring[i], inner[i], inner[j]], go([top[0] - p[0], 0, top[2] - p[2]], UP, 0.5), 0x4a2a22);
      G.next().face([inner[j], inner[i], [top[0], top[1] + 0.05, top[2]]], UP, j % 3 ? HI : WHITE);
    });
    // Leaks in its side.
    for (let q = 0; q < Math.round(tall); q++) {
      if (hash3(k, q, seed, 830) > 0.55) continue;
      const t = 0.15 + hash3(k, q, seed, 831) * 0.6;
      const b = hash3(k, q, seed, 832) * TAU;
      const c = at(t);
      const pts = along((s) => go(polar(b + (s - 0.5) * 0.5, r(t) * 1.06, c[1] + (s - 0.5) * 0.34), [c[0], 0, c[2]], 1), 3);
      crack(K, G, pts, pts.map(() => polar(b, 1)), (s) => 0.035 * Math.sin(Math.PI * clamp(s, 0.05, 0.95)) + 0.004, () => 0.45, { lift: 0.03 });
    }
  }
  stonesRound(K, 1.3, 8, 0.16, CRUMBS, seed, { spread: 0.3 });
  return pieces(K, G);
}

/** Blades of obsidian taller than a hunter, splayed from one root, fire caught in the thick of them. */
export function buildObsidian(seed, tall = 4.6) {
  const [K, G] = trio(seed);
  for (let k = 0; k < 9; k++) {
    const h = (i) => hash3(k, i, seed, 833);
    const a = (k / 8) * TAU + (h(1) - 0.5) * 0.6;
    const c = [Math.cos(a), Math.sin(a)];
    const main = k === 0;
    const lean = main ? [0.05, 0.02] : [c[0] * (0.2 + h(2) * 0.32), c[1] * (0.2 + h(3) * 0.32)];
    const up = main ? tall : tall * (0.3 + h(4) * 0.42);
    blade(K, G, [main ? 0 : c[0] * 0.48, -0.05, main ? 0 : c[1] * 0.48], [lean[0], 1, lean[1]], (up + 0.05) * Math.hypot(1, ...lean), main ? 0.52 : 0.24 + h(5) * 0.13, GLASS, seed * 9 + k, { fire: main ? 0.9 : 0.55, sides: main ? 6 : 5, flat: main ? 0.8 : 0.62 });
  }
  // Flakes that have come off it.
  for (let k = 0; k < 6; k++) {
    const h = (i) => hash3(k, i, seed, 834);
    const a = k * 1.05 + h(1);
    blade(K, G, polar(a, 1.0 + h(2) * 0.3, 0.05), [Math.cos(a + h(3) * 2), 0.2, Math.sin(a + h(3) * 2)], 0.3 + h(4) * 0.2, 0.07, GLASS, seed * 9 + 20 + k, { sides: 4, flat: 0.4 });
  }
  heave(K, 1.3, seed, { n: 9, high: 0.34 });
  return pieces(K, G);
}

/** A tree of black glass: the garden's own growth, its boughs all facets and its leaves live coals. */
export function buildGlassTree(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 1;
  let id = 0;
  const grow = (p, d, r, len, deep) => {
    const me = id++;
    const h = (i) => hash3(me, i, seed, 835);
    const n = deep > 1 ? 5 : 3;
    // It grew by fits: straight a while, then a knee.
    const pts = [p];
    let [dir, q] = [d, p];
    for (let k = 0; k < n; k++) {
      q = go(q, dir, len / n);
      pts.push(q);
      dir = [dir[0] + (hash3(me, k, seed, 836) - 0.5) * 0.44, dir[1], dir[2] + (hash3(me, k, seed, 837) - 0.5) * 0.44];
    }
    const sides = deep > 1 ? 7 : 5;
    limb(K, pts, (t, b) => r * (1 - t * 0.42) * (0.88 + hash3(me, Math.round(b * 3), seed, 838) * 0.24) * (deep > 1 && t < 0.1 ? 1.35 : 1), (t, b, m, k, j) => mix(mix(GLASS.lo, GLASS.hi, clamp(hash3(me + j * 3, k, seed, 839) * 0.8 + (2 - deep) * 0.06, 0, 1)), GLASS.tip, hash3(j, me + k, seed, 874) > 0.84 ? 0.35 : 0), { sides, smooth: 0, stuff: SKIN.ICE });
    // The fire that feeds it, up through the wood.
    if (deep) {
      const b = h(2) * TAU;
      const S = pts.slice(0, n).map((c, k) => [c, r * (1 - (k / n) * 0.42), b + (hash3(me, k, seed, 840) - 0.5) * 0.9]);
      crack(K, G, S.map(([c, w, e]) => go(c, polar(e, 1), w * 1.02)), S.map(([, , e]) => polar(e, 1)), (t) => 0.045 * r * 2 * Math.sin(Math.PI * clamp(t * 0.9 + 0.1, 0, 0.97)) + 0.004, (t) => 0.6 - t * 0.2, { lift: 0.03 });
      const m = deep > 1 ? 4 : 3;
      for (let k = 0; k < m; k++) {
        const a = (k / m) * TAU + (hash3(me, k, seed, 841) - 0.5) + me;
        grow(q, [Math.cos(a) * 0.72, 0.42 + hash3(me, k, seed, 842) * 0.42, Math.sin(a) * 0.72], r * 0.52, len * (0.5 + hash3(me, k, seed, 843) * 0.2), deep - 1);
      }
      return;
    }
    // Leaves: slivers of it gone red at the edge, a coal at the heart.
    for (let k = 0; k < 10; k++) {
      const a = k * 2.4 + me;
      const dir1 = [Math.cos(a), 0.9 - k * 0.15, Math.sin(a)];
      G.next().crystal(go(q, dir1, 0.03), dir1, 0.46 + hash3(me, k, seed, 844) * 0.26, 0.105, (t) => heat(k % 3 ? 0.42 - t * 0.35 : 0.75 - t * 0.4), { sides: 4, bands: 1, shoulder: 0.42, neck: 1.25, flat: 0.45, seed: me * 7 + k, tip: k % 3 ? DEEP : FIRE });
    }
    blobby(G, q, 0.1, HI, { sides: 5, rows: 3, stuff: SKIN.BARE, smooth: 0 });
  };
  grow([0, 0, 0], [0.05, 1, -0.03], 0.42, 2.4, 2);
  for (let k = 0; k < 6; k++) {
    const h = (i) => hash3(k, i, seed, 845);
    const a = k * 1.05 + 0.4 + (h(1) - 0.5) * 0.4;
    limb(K, [polar(a, 0.26, 0.62), polar(a + 0.1, 0.62, 0.24), polar(a - 0.1 + h(2) * 0.3, 1.18, -0.05)], (t) => 0.2 * (1 - t * 0.75), (t, q, n, m, j) => mix(GLASS.lo, GLASS.hi, hash3(j + k * 5, m, seed, 846) * 0.7), { sides: 5, smooth: 0, stuff: SKIN.ICE });
  }
  heave(K, 1.15, seed, { n: 7, high: 0.24 });
  return pieces(K, G);
}

/** Brimstone: crystals of it standing thick on a crust, yellow at the point and rust at the root, the thick ones alight at heart. `tall` counts in hands of 0.115 m. */
export function buildBrimstone(seed, tall = 26) {
  const [K, G] = trio(seed);
  const hot = (k) => mix(0xff7a14, 0xffd040, clamp(k * 1.1, 0, 1));
  const rng = new RNG(seed * 59 + 3);
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const o = Math.sqrt(k) * 0.325;
    const len = (tall * (1 - (Math.sqrt(k) * 2.9) / 15) * rng.range(0.6, 1.05) + 3) * 0.115;
    blade(K, G, [Math.cos(a) * o, -0.02, Math.sin(a) * o], [Math.cos(a) * o * 0.34, 1, Math.sin(a) * o * 0.34], len, rng.range(1.5, 3) * 0.115 * (k ? 1 : 1.2), SULPHUR, seed * 17 + k, { sides: 6, flat: 0.9, fire: 0.42 - k * 0.02, hot, rows: [0, 0.34, 0.8] });
    rng.next();
  }
  // Needles between them, and what has crumbled off.
  for (let k = 0; k < 9; k++) {
    const h = (i) => hash3(k, i, seed, 848);
    const a = k * 0.7 + h(1);
    blade(K, G, polar(a, 0.9 + h(2) * 0.42, 0.05), [Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7], 0.3 + h(3) * 0.36, 0.06, SULPHUR, seed * 17 + 20 + k, { sides: 4, flat: 1 });
  }
  const yellow = { lo: 0x6a4a1a, mid: 0xa88424, hi: 0xe0be4a };
  heave(K, 1.38, seed, { n: 11, high: 0.32, tones: [CRUST, yellow, CRUST, yellow, yellow] });
  stonesRound(K, 1.6, 8, 0.1, [0xd8b43a, 0x4c4246, 0xa8862a], seed, { spread: 0.2 });
  return pieces(K, G);
}

/** A drift of ash as high as a hunter's knee or his head, coals winking in it, burnt bones and a burnt hunter's blade. */
export function buildAshHeap(seed) {
  const [K, G] = trio(seed);
  const tall = 0.74 + hash3(seed, 1, 1, 1) * 0.5;
  const high = (x, z) => Math.max(0, 1 - Math.hypot(x / 1.9, z / 1.8)) ** 0.9 * tall * (0.8 + vnoise(x * 1.4 + 9, z * 1.4 + 9, seed) * 0.4);
  drift(K, G, [1.9, 1.8], high, seed, { n: 20, rings: 6, coals: 20, lit: 0.6, seams: 8 });
  const bone = (k, j, t) => mix(CHAR.lo, CHAR.hi, clamp(t + (hash3(k, j, seed, 849) - 0.5) * 0.3, 0, 1));
  if (seed % 2) {
    // A burnt beast's ribs, its back in the ash.
    const y = tall * 0.6;
    for (let k = 0; k < 9; k++) blobby(K, [-0.78 + k * 0.2, y + 0.05 + Math.sin(k * 0.4) * 0.06, 0], [0.11, 0.1, 0.12], null, { sides: 6, rows: 3, stuff: SKIN.BONE, paint: (i, j) => bone(k, j, 0.15 + j * 0.2) });
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
      const long = hash3(k, s + 2, seed, 850) > 0.8 ? 0.55 : 1;
      limb(K, along((t) => { const a = t * long * 2.2; return [-0.66 + k * 0.32 + t * 0.12, y + Math.sin(a) * 0.92 * (1 - Math.abs(k - 2) * 0.06), s * (0.05 + Math.sin(a * 0.75 + 0.2) * 0.48)]; }, 6), (t) => 0.055 * (1 - t * 0.55), null, { sides: 5, stuff: SKIN.BONE, paint: (t, q, m) => bone(k, m, 0.2 + t * 0.7), capB: CHAR.pit });
    }
  } else {
    K.in([0.05, 2.18, -0.12], { roll: Math.PI + 0.14, pitch: -0.1, size: 1.75 }, () => sword(K, { len: 1.02, wide: 0.12, blade: 0x5a5862, hilt: 0x55504e, grip: 0x2a2220 }));
    longBone(K.of(SKIN.BONE), [0.55, high(0.55, 0.9) + 0.03, 0.9], [1.15, high(1.15, 0.5) + 0.06, 0.45], 0.06, { bone: CHAR, seed });
  }
  K.in([-0.74, high(-0.74, 0.74) - 0.06, 0.78], { yaw: -0.15, pitch: 0.12, roll: 0.12 }, () => G.in([-0.74, high(-0.74, 0.74) - 0.06, 0.78], { yaw: -0.15, pitch: 0.12, roll: 0.12 }, () => skull(K, { s: 0.62, bone: 0x6e6052, eyes: DEEP, G })));
  return pieces(K, G);
}

/** The rim of a pool of fire four metres across: slabs of crust heaved up round it. The fire is drawn apart. */
export function buildPoolRim(seed) {
  const [K, G] = trio(seed);
  rim(K, G, 15, (k, h) => 1.55 + h(1) * 0.22, (k, h) => 2.72 + h(2) * 0.56, (k, h) => 0.36 + h(3) * 0.44, seed);
  stonesRound(K, 2.85, 13, 0.17, CRUMBS, seed, { spread: 0.16 });
  return pieces(K, G);
}

/** Ash and cinders on the floor, flat enough to walk over. */
export function buildCinders(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  for (let k = 0; k < 44; k++) {
    const h = (i) => hash3(k, i, seed, 851);
    const [x, z] = [Math.cos(k * 2.4 + h(1)) * Math.sqrt((k + 0.5) / 44) * 1.3, Math.sin(k * 2.4 + h(1)) * Math.sqrt((k + 0.5) / 44) * 1.3];
    const s = 0.05 + h(2) * 0.09;
    const lit = h(3) > 0.8;
    // A flake lies flat, a cinder is a crumb of it.
    if (!lit && k % 2) {
      const n = 5;
      const y = 0.02 + h(4) * 0.02;
      const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + h(5) * 6; const r = s * 1.5 * (0.7 + hash3(k, i, seed, 852) * 0.6); return [x + Math.cos(a) * r, y + (hash3(k, i, seed, 853) - 0.3) * 0.03, z + Math.sin(a) * r]; });
      K.of(SKIN.EARTH).next();
      for (let i = 0; i < n; i++) K.face([pts[i], pts[(i + 1) % n], [x, y + 0.025, z]], UP, mix(ASH.lo, ASH.hi, hash3(k, i, seed, 854)));
    } else (lit ? G : K).of(lit ? SKIN.BARE : SKIN.STONE).chunk([x, s * 0.3, z], lit ? [s * 0.8, s * 0.5, s * 0.7] : [s, s * 0.7, s * 0.85], lit ? heatOf(h(6) * 0.8) : mix(k % 3 ? ASH.lo : 0x2a2426, ASH.hi, h(7) * 0.6), { n: 6, seed: seed + k, under: 0.3, turn: k });
  }
  return pieces(K, G);
}

/* The marks of the cinderkin: strokes on a square two by two, (0, 0) its middle. */
const MARKS = [
  [[[-1, 1], [-1, -1]], [[-1, 0.9], [1, 0.1], [-1, -0.2]]],
  [[[0, 1.1], [0, -1.1]], [[-1, 0.5], [0, 0], [1, 0.5]], [[-0.8, -0.9], [0.8, -0.9]]],
  [[[-1, -1], [0, 1], [1, -1]], [[-0.5, -0.2], [0.5, -0.2]]],
  [[[-1, 1], [1, 1], [-1, -1], [1, -1]]],
  [[[-1, 1], [-1, -0.4], [0, -1.1], [1, -0.4], [1, 1]], [[0, 0.8], [0, 0]]],
  [[[1, 1], [-0.8, 0.3], [0.8, -0.3], [-1, -1]]],
];

/** Strokes on what `at(x, y, lift)` tells, the lines of a mark `w` and `h` its half sizes. */
const mark = (S, at, out, lines, [w, h], thick, color, lift) => lines.forEach((l) => l.slice(1).forEach(([x1, y1], k) => stroke(S, at, out, [[l[k][0] * w, l[k][1] * h], [x1 * w, y1 * h]], thick, color, lift)));

/** A standing stone of basalt split by the fire from foot to crown, the marks of the cinderkin burning on it. Faces +z. */
export function buildMonolith(seed, tall = 9) {
  const [K, G] = trio(seed);
  K.footHigh = 1.4;
  const plan = [[Math.PI / 2, 0.86], [Math.PI * 0.22, 1.2], [Math.PI * 0.78, 1.2], [0, 1.2], [Math.PI, 1.2], [-Math.PI * 0.24, 1.12], [-Math.PI * 0.76, 1.12], [-Math.PI / 2, 0.86]];
  const beds = [0.24 + hash3(seed, 1, 1, 855) * 0.06, 0.55 + hash3(seed, 2, 1, 855) * 0.06, 0.82].map((t) => t * tall);
  const stone = menhir(K, seed * 5 + 2, { tall, w: 1.2, d: 0.86, plan, taper: 0.36 / tall, lean: 0.018, crown: 0.5, beds, moss: 0, rock: CRUST, wear: 0.06 });
  const out = [0, 0.02, 1];
  const mid = (t) => (vnoise(t * tall * 1.0, 2, seed) - 0.5) * 0.9 * (1 - t * 0.3);
  const n = Math.round(tall * 2.2);
  const pts = along((t) => { const s = 0.05 + t * 0.88; return stone.front(mid(s) + (hash3(Math.round(t * n), 3, seed, 856) - 0.5) * 0.12, s * tall, 0.01); }, n);
  crack(K, G, pts, pts.map(() => out), (t, k) => (0.17 - t * 0.09) * (0.7 + hash3(k, 4, seed, 856) * 0.6) * Math.min(1, t * 8 + 0.25, (1 - t) * 6), (t) => 0.62 - Math.abs(t - 0.4) * 0.5, { core: 0.42 });
  // Side cracks run off it.
  for (let k = 0; k < 5; k++) {
    const t = 0.16 + k * 0.16 + hash3(k, 5, seed, 856) * 0.06;
    const s = k % 2 ? 1 : -1;
    const side = along((u) => stone.front(mid(t) + s * u * 0.42, (t + u * 0.035 + (hash3(k, Math.round(u * 3), seed, 857) - 0.5) * 0.016) * tall, 0.012), 3);
    crack(K, G, side, side.map(() => out), (u) => 0.045 * (1 - u) + 0.004, (u) => 0.55 - u * 0.5);
  }
  // Marks burnt either side of the split.
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const m = MARKS[(k + seed + (s > 0 ? 2 : 0)) % 6];
    const y = tall * (0.21 + k * 0.14);
    const x = s * (0.62 - (y / tall) * 0.14);
    const at = (a, b, l) => stone.front(x + a, y + b, l + 0.012);
    mark(K, at, out, m, [0.17, 0.21], 0.05, 0x17100f, 0.004);
    mark(G, at, out, m, [0.17, 0.21], 0.032, k % 2 ? FIRE : HI, 0.012);
  }
  // Horns of crust at the crown.
  for (const s of [-1, 1]) tusk(K, (t) => [s * (0.52 + Math.sin(t * 2.47) * 0.9 - t * 0.38), tall - 0.55 + t * 2.4, 0], 0.4, seed + s, { rings: 13 });
  heave(K, 1.5, seed, { n: 9, high: 0.42, squash: 0.84 });
  return pieces(K, G);
}

/** A hoop of iron bar about (x, y, z), lying flat. */
const hoop = (K, [x, y, z], r, w, color, sides = 14) => K.turn([x, y, z], 'y', [[r - w, -w], [r + w, -w * 0.8, color], [r + w, w * 0.8, color], [r - w, w, shade(color, 1.15)], [r - w, -w, color]], { sides, stuff: SKIN.IRON, smooth: false });

/** A cage on a chain from a crook of iron, what was left in it still smouldering. It hangs to +z. */
export function buildGibbet(seed) {
  const [K, G] = trio(seed);
  heave(K, 0.86, seed, { n: 8, high: 0.46 });
  // The post: a horn of iron, bent over at the top, hooped where it was forged together.
  const post = (t) => (t < 0.7 ? [0, t * 9.0 - 0.1, -Math.sin(t * 3) * 0.16] : [0, 6.2 + Math.sin((t - 0.7) * 5.2) * 0.72, -0.14 + (t - 0.7) * 7.5]);
  const thick = (t) => 0.27 - t * 0.14;
  K.of(SKIN.IRON);
  limb(K, along(post, 18), thick, null, { sides: 7, up: [1, 0, 0], stuff: SKIN.IRON, smooth: 0.6, paint: (t, q, k, j) => iron(j, k, seed) });
  for (const t of [0.13, 0.36, 0.58, 0.72, 0.9]) {
    const [p, q] = [post(t - 0.012), post(t + 0.012)];
    K.rod(p, q, thick(t) + 0.045, 0x7a7884, { sides: 8, stuff: SKIN.IRON });
  }
  const tip = post(1);
  K.line(along((t) => [0, tip[1] - 0.02 + Math.cos(t * 4.4) * 0.16 - 0.16, tip[2] + 0.02 + Math.sin(t * 4.4) * 0.16], 6), 0.045, IRON.hi, { sides: 5, stuff: SKIN.IRON });
  const z = 2.07;
  K.chain([[0, tip[1] - 0.3, z], [0, 4.92, z]], 0.34, 0x5c5a64);
  // The cage: ten bars bellied out between three hoops, drawn together under a ring.
  const belly = [[4.86, 0.08], [4.62, 0.44], [4.36, 0.78], [3.7, 0.9], [3.0, 0.92], [2.3, 0.78], [1.82, 0.68]];
  for (let k = 0; k < 10; k++) {
    const a = k * 0.628;
    K.line(belly.map(([y, r]) => [Math.cos(a) * r, y, z + Math.sin(a) * r]), 0.034, (t) => iron(k, Math.round(t * 6), seed), { sides: 4, stuff: SKIN.IRON, ends: false });
  }
  for (const [y, r] of [[4.36, 0.79], [3.0, 0.93], [1.84, 0.7]]) hoop(K, [0, y, z], r, 0.055, 0x5c5a64);
  K.turn([0, 0, z], 'y', [[0, 4.8], [0.12, 4.8, IRON.hi], [0.12, 4.94, IRON.hi], [0, 5.0, IRON.hi]], { sides: 8, stuff: SKIN.IRON });
  K.turn([0, 0, z], 'y', [[0.68, 1.8], [0.7, 1.86, IRON.mid], [0, 1.86, IRON.lo]], { sides: 14, stuff: SKIN.IRON, smooth: false });
  // Who was in it: sat down against the bars, head sunk forward.
  const bone = { lo: 0x5a4c40, mid: 0x94826c, hi: 0xc2ae92, pit: 0x1c1410 };
  K.of(SKIN.BONE);
  const back = (t) => [Math.sin(t * 2) * 0.05, 2.0 + t * 1.36, z - 0.3 + Math.sin(t * 2.2) * 0.12];
  for (let k = 0; k < 9; k++) blobby(K, back(k / 8), [0.065, 0.075, 0.075], bone.mid, { sides: 5, rows: 3, stuff: SKIN.BONE });
  blobby(K, [0, 1.98, z - 0.24], [0.25, 0.13, 0.17], bone.mid, { sides: 7, rows: 3, stuff: SKIN.BONE });
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const o = back(0.42 + k * 0.115);
    limb(K, along((t) => [o[0] + s * Math.sin(t * 2.6) * (0.27 - Math.abs(k - 2) * 0.02), o[1] - t * 0.14, o[2] + (1 - Math.cos(t * 2.6)) * 0.17], 4), 0.026, null, { sides: 4, stuff: SKIN.BONE, paint: () => bone.hi });
  }
  for (const s of [-1, 1]) {
    const sh = [s * 0.3, 3.22, z - 0.18];
    const elbow = [s * 0.52, 2.72, z + 0.1];
    longBone(K, back(0.93), sh, 0.05, { bone, seed });
    longBone(K, sh, elbow, 0.05, { bone, seed: seed + s });
    longBone(K, elbow, [s * 0.36, 2.36, z + 0.5], 0.042, { bone, seed: seed + 2 + s });
    const knee = [s * 0.34, 2.36, z + 0.46];
    longBone(K, [s * 0.16, 2.0, z - 0.18], knee, 0.062, { bone, seed: seed + 4 + s });
    longBone(K, knee, [s * 0.3, 1.32, z + 0.6], 0.052, { bone, seed: seed + 6 + s });
  }
  K.of();
  const head = [[0, 3.36, z - 0.1], { pitch: 0.28, roll: 0.14 }];
  K.in(...head, () => G.in(...head, () => skull(K, { s: 0.52, bone: bone.hi, eyes: FIRE, G })));
  G.next().chunk([0.05, 2.98, z - 0.02], [0.08, 0.1, 0.07], DEEP, { n: 7, seed });
  return pieces(K, G);
}

/** A great iron bowl on three clawed legs, chains slung between them, coals heaped in it. The flame is drawn apart, at 2 m. */
export function buildBrazier(seed) {
  const [K, G] = trio(seed);
  const y = 0.095;
  for (let k = 0; k < 3; k++) {
    const a = k * 2.0944 + 0.5236;
    const c = [Math.cos(a), 0, Math.sin(a)];
    const side = [-c[2], 0, c[0]];
    const leg = (t) => { const o = y * (12 - Math.sin(t * 3) * 4.5 - t * 3); return [c[0] * o, 0.1 + t * 1.42, c[2] * o]; };
    limb(K, along(leg, 9), (t, q) => (0.15 - t * 0.03 + (t < 0.12 ? 0.04 : 0)) * (1 + 0.22 * Math.cos(q)), null, { sides: 6, up: c, stuff: SKIN.IRON, smooth: 0.6, paint: (t, q, m, j) => iron(j, m + k * 9, seed) });
    // Three toes, the claws on them worn bright.
    for (const s of [-1, 0, 1]) {
      const d = unit(go(c, side, s * 0.8));
      const p = go(go(leg(0), c, -0.14), d, 0.02);
      limb(K, [p, go(go(p, d, 0.1), UP, 0.03), go(go(p, d, 0.18), UP, -0.04)], (t) => 0.07 - t * 0.02, null, { sides: 5, stuff: SKIN.IRON, paint: () => IRON.mid });
      fang(K, go(go(p, d, 0.16), UP, -0.02), [d[0] * 0.15, -0.07, d[2] * 0.15], 0.052, { lo: IRON.mid, mid: 0x8a8894, hi: 0xb4b2bc }, { rings: 2, seed: k });
    }
    // A chain slung to the next leg.
    const b = a + 2.0944;
    const r = 0.7;
    K.chain(along((t) => { const q = [lerp(c[0], Math.cos(b), t) * r, 0.9 - Math.sin(t * Math.PI) * 0.34, lerp(c[2], Math.sin(b), t) * r]; return q; }, 6), 0.16, 0x5c5a64);
    // A horned face on the bowl over each leg.
    K.in([c[0] * 0.98, 1.62, c[2] * 0.98], { yaw: Math.PI / 2 - a, pitch: 0.18 }, () => G.in([c[0] * 0.98, 1.62, c[2] * 0.98], { yaw: Math.PI / 2 - a, pitch: 0.18 }, () => {
      K.of(SKIN.IRON);
      K.next().hexa([[-0.13, -0.24, -0.06], [0.13, -0.24, -0.06], [0.23, 0.2, -0.06], [-0.23, 0.2, -0.06], [-0.07, -0.2, 0.13], [0.07, -0.2, 0.13], [0.15, 0.14, 0.16], [-0.15, 0.14, 0.16]], 0x6e6c78, { skip: 'n' });
      K.bar([-0.2, 0.13, 0.13], [0, 0.07, 0.2], 0.07, 0.07, 0x8a8894);
      K.bar([0.2, 0.13, 0.13], [0, 0.07, 0.2], 0.07, 0.07, 0x8a8894);
      K.bar([0, 0.08, 0.17], [0, -0.09, 0.2], 0.05, 0.06, 0x7a7884);
      for (const s of [-1, 1]) {
        G.next().face([[s * 0.035, 0.0, 0.172], [s * 0.125, 0.06, 0.168], [s * 0.12, -0.01, 0.166], [s * 0.05, -0.04, 0.168]], [0, 0, 1], HI);
        tusk(K, (t) => [s * (0.17 + Math.sin(t * 2) * 0.17), 0.14 + t * 0.44, 0.04], 0.062, seed + k, { rings: 6, sides: 5, tones: [IRON.mid, 0xa8a6b0], stuff: SKIN.IRON });
      }
      for (let q = 0; q < 3; q++) fang(K, [(q - 1) * 0.05, -0.17, 0.14], [0, -0.1, 0.02], 0.022, { lo: 0x8a8894, mid: 0x9a98a4, hi: 0xc4c2cc }, { rings: 2, sides: 4 });
    }));
  }
  // The bowl, beaten out of one sheet, its rim rolled over and riveted.
  K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0, 1.32], [0.4, 1.34, IRON.lo], [0.66, 1.44, IRON.lo], [0.86, 1.6, IRON.mid], [0.99, 1.8, IRON.mid], [1.03, 1.84, 0x6a6874], [1.09, 1.9, 0x7e7c88], [1.09, 1.98, 0x908e9a], [1.0, 2.01, 0x8a8894], [0.95, 1.95, 0x55535c], [0.86, 1.8, 0x3a2a28]], { sides: 20 });
  for (let k = 0; k < 14; k++) K.orb(polar(((k + 0.5) / 14) * TAU, 1.0, 1.73), 0.034, 0x8a8894, { rows: 2, sides: 5, from: 0.3 });
  G.disc([0, 1.83, 0], 'y', 0.93, 0xe8480e, { sides: 16 });
  for (let k = 0; k < 54; k++) {
    const r = Math.sqrt((k + 0.4) / 54) * 0.86;
    const p = polar(k * 2.4 + seed, r, 1.88 + (1 - r) * 0.18);
    const lit = hash3(k, 2, seed, 858) > 0.44;
    const s = 0.07 + hash3(k, 3, seed, 858) * 0.06;
    (lit ? G : K).of(lit ? SKIN.BARE : SKIN.STONE).chunk(p, [s * 1.2, s * 0.8, s], lit ? heatOf(0.94 - r * 0.72 + (hash3(k, 4, seed, 858) - 0.5) * 0.3) : 0x2a1a16, { n: 6, seed: seed + k, under: 0.4 });
  }
  return pieces(K, G);
}

/** The Magma Lord's anvil: a block a hunter could not see over, a blade on it still white from the fire, his hammer leant on it. */
export function buildAnvil(seed) {
  const [K, G] = trio(seed);
  for (const [x, z, r] of [[-0.95, -0.3, 0.72], [0.1, 0.36, 0.78], [1.05, -0.2, 0.7], [0, -0.55, 0.66]]) boulder(K, [x, 0.22, z], [r, 0.56, r * 0.84], seed * 23 + Math.round(x * 10), { rock: CRUST, moss: 0, cuts: 14, beds: 0, flat: 0.8, G });
  K.of(SKIN.IRON);
  // Foot, waist and face, as it was cast: each drawn in to the next.
  const bed = (y0, y1, a, b, tone) => K.next().hexa([[-a[0], y0, a[1]], [a[0], y0, a[1]], [a[0], y0, -a[1]], [-a[0], y0, -a[1]], [-b[0], y1, b[1]], [b[0], y1, b[1]], [b[0], y1, -b[1]], [-b[0], y1, -b[1]]], tone, { stuff: SKIN.IRON, skip: 'n' });
  bed(0.56, 0.84, [1.1, 0.74], [1.1, 0.74], 0x3e3c44);
  bed(0.84, 1.0, [1.06, 0.7], [0.78, 0.5], 0x45434b);
  bed(1.0, 1.34, [0.74, 0.46], [0.7, 0.44], 0x3a3840);
  bed(1.34, 1.6, [0.74, 0.48], [1.28, 0.82], 0x45434b);
  bed(1.6, 2.1, [1.32, 0.85], [1.32, 0.85], 0x55535d);
  bed(2.1, 2.16, [1.32, 0.85], [1.26, 0.79], 0x7e7c88);
  for (const x of [-0.9, 0.9]) for (const s of [-1, 1]) K.orb([x, 0.7, s * 0.74], [0.07, 0.07, 0.04], 0x8a8894, { rows: 3, sides: 6 });
  // The brand of the forge cast into its side, still hot.
  const at = (a, b, l) => [a, 1.84 + b, 0.85 + l];
  mark(G, at, [0, 0, 1], MARKS[4], [0.15, 0.14], 0.022, FIRE, 0.012);
  // The horn, and the step before it.
  shell(K, 9, 5, (i, j) => {
    const t = j / 5;
    const q = ((((i % 9) + 9) % 9) / 9) * TAU;
    const w = 0.62 * (1 - t) ** 0.62 + 0.03;
    return [1.3 + t * 1.32, 1.8 + t * 0.2 + Math.max(-1, Math.min(0.55, Math.sin(q))) * w * 0.55, Math.cos(q) * w];
  }, null, { wrap: true, stuff: SKIN.IRON, smooth: 0.7, paint: (i, j) => mix(0x4a4852, 0x8a8894, clamp(0.2 + Math.sin((i / 9) * TAU) * 0.4 + j * 0.06, 0, 1)) });
  // The blade: white at the point, red at the tang, scale knocked off it all round.
  const edge = (x) => 0.27 - Math.max(0, x - 0.6) * 0.32;
  const xs = [-1.74, -1.2, -0.6, 0, 0.6, 1.1, 1.44];
  for (let k = 0; k < xs.length - 1; k++) {
    const [a, b] = [xs[k], xs[k + 1]];
    const [wa, wb] = [edge(a), k === xs.length - 2 ? 0.01 : edge(b)];
    const c = heat(clamp((k + 1) / 6, 0.12, 1));
    for (const s of [-1, 1]) G.next().face([[a, 2.26, 0], [b, 2.26, 0], [b, 2.17, s * wb], [a, 2.17, s * wa]], [0, 1, s * 0.4], s > 0 ? c : shade(c, 0.9));
  }
  K.next().bar([-2.5, 2.24, 0], [-1.7, 2.23, 0], 0.13, 0.08, 0x3a3038, { stuff: SKIN.IRON });
  for (let k = 0; k < 18; k++) {
    const h = (i) => hash3(k, i, seed, 859);
    const p = [-1.2 + h(1) * 2.4, 2.17, (h(2) > 0.5 ? 1 : -1) * (0.34 + h(3) * 0.38)];
    const s = 0.03 + h(4) * 0.03;
    (k % 2 ? G : K).of(k % 2 ? SKIN.BARE : SKIN.DARK).chunk(p, [s * 1.4, s * 0.5, s], k % 2 ? FIRE : 0x1c1818, { n: 5, seed: k, under: 0.2, turn: k });
  }
  // The tongs that hold it.
  for (const s of [-1, 1]) K.line([[-2.46, 2.3, 0.62 + s * 0.12], [-1.96, 2.27, 0.3 + s * 0.03], [-1.66, 2.26, 0.14 - s * 0.1], [-1.4, 2.25, 0.02 - s * 0.05]], 0.034, IRON.hi, { sides: 5, stuff: SKIN.IRON });
  // The hammer leant on it, one face of it lit by what it has struck.
  K.rod([-1.68, 0.02, 1.08], [-1.2, 2.24, 0.84], 0.085, 0x5a3a28, { sides: 8, stuff: SKIN.WOOD });
  for (const t of [0.72, 0.8, 0.88]) { const p = lerp3([-1.68, 0.02, 1.08], [-1.2, 2.24, 0.84], t - 0.08); K.rod(p, go(p, unit([0.48, 2.22, -0.24]), 0.05), 0.1, 0x2a2220, { sides: 8, stuff: SKIN.LEATHER }); }
  K.in([-1.16, 2.34, 0.84], { roll: -0.2, pitch: -0.08 }, () => G.in([-1.16, 2.34, 0.84], { roll: -0.2, pitch: -0.08 }, () => {
    const oct = (x, r) => Array.from({ length: 8 }, (_, k) => [x, Math.cos(((k + 0.5) / 8) * TAU) * r, Math.sin(((k + 0.5) / 8) * TAU) * r]);
    K.of(SKIN.IRON);
    const run = [[-0.56, 0.3], [-0.5, 0.36], [-0.24, 0.36], [-0.18, 0.29], [0.18, 0.29], [0.24, 0.36], [0.5, 0.36]];
    for (let k = 0; k < run.length - 1; k++) {
      const [A, B] = [oct(...run[k]), oct(...run[k + 1])];
      K.next();
      for (let q = 0; q < 8; q++) { const a = ((q + 1) / 8) * TAU; K.face([A[q], A[(q + 1) % 8], B[(q + 1) % 8], B[q]], [run[k][1] > run[k + 1][1] ? 0.5 : run[k][1] < run[k + 1][1] ? -0.5 : 0, Math.cos(a), Math.sin(a)], [0x5a5862, 0x4a4852, 0x66646e][k % 3], { rims: [1, 0, 1, 0] }); }
    }
    K.face(oct(-0.56, 0.3), [-1, 0, 0], 0x7e7c88);
    G.next().face(oct(0.505, 0.34), [1, 0, 0], HI);
  }));
  return pieces(K, G);
}

/** Chains as thick as a hunter's arm, hung over a wall's edge with hooks on them. Hangs from y 0, its back to -z. */
export function buildChains(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  for (let k = 0; k < 3; k++) {
    const h = (i) => hash3(k, i, seed, 860);
    const x = -0.7 + k * 0.7;
    // So many links, and what hangs in the last of them.
    const links = Math.round((2.1 + h(1) * 2.5) / 0.265);
    const len = links * 0.265 + 0.08;
    // The staple it hangs by, driven over the edge.
    K.bar([x, 0.06, -0.06], [x, 0.06, 0.2], 0.1, 0.07, IRON.mid, { stuff: SKIN.IRON });
    const lean = (h(2) - 0.5) * 0.06;
    K.chain([[x, 0.05, 0.17], [x + lean * len, 0.05 - len, 0.17]], 0.34, [0x5c5a64, 0x504e57, 0x66646e][k]);
    const end = [x + lean * len, -len + 0.1, 0.17];
    if (k % 2) {
      // A weight, a band of it kept hot by what is under it.
      K.of(SKIN.IRON).turn(end, 'y', [[0, -0.66], [0.17, -0.64, IRON.lo], [0.25, -0.54, IRON.mid], [0.25, -0.38, IRON.mid], [0.21, -0.37, IRON.lo], [0.21, -0.29, IRON.lo], [0.25, -0.28, IRON.mid], [0.23, -0.1, IRON.hi], [0.1, -0.02, IRON.hi], [0, 0.02, IRON.hi]], { sides: 9, smooth: false });
      G.turn(end, 'y', [[0.235, -0.38], [0.235, -0.28, HI]], { sides: 9, smooth: false });
    } else {
      const at = (t) => { const a = t * 4.1; return [end[0] + Math.sin(a) * 0.24 * (t < 0.1 ? t * 10 : 1), end[1] - 0.2 - (1 - Math.cos(a)) * 0.22 + (t < 0.1 ? 0.2 - t * 2 : 0), 0.17]; };
      limb(K, along(at, 10), (t) => 0.05 * (1 - t ** 3 * 0.85), null, { sides: 6, up: [0, 0, 1], stuff: SKIN.IRON, paint: (t, q, m, j) => mix(iron(j, m + k * 5, seed), 0xa8a6b0, t > 0.8 ? 0.6 : 0) });
    }
  }
  return pieces(K, G);
}

/** One horn of a fire curtain's gateway: columns of basalt grown up into a hooked tusk, bands of fire round it. Hooks toward +x, looks to -z. */
export function buildWardHorn(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 1.4;
  for (let k = 0; k < 7; k++) {
    const a = k * 0.898;
    column(K, G, Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.6, -0.1, 1.44 + hash3(k, 1, seed, 861) * 2.6, seed * 5 + k, { turn: 0.2 });
  }
  const at = (t) => [Math.sin(t * 1.7) ** 3 * 2.4, 0.2 + t * 8.64 - t * t * 0.64, 0];
  const r = (t) => (6.6 * (1 - t) ** 0.72 + 0.7) * 0.16;
  // The bands of fire part it into lengths.
  const bands = [0.12, 0.26, 0.44, 0.6, 0.74, 1];
  const sides = 10;
  for (let b = 0; b < bands.length - 1; b++) {
    const [t0, t1] = [bands[b] + (b ? 0.011 : 0), bands[b + 1] - (b < 4 ? 0.011 : 0)];
    const n = b === 4 ? 7 : 5;
    limb(K, along(at, n, t0, t1), (s, q) => {
      const t = lerp(t0, t1, s);
      return r(t) * (s < 0.01 || (s > 0.99 && b < 4) ? 0.95 : 1.03) * (Math.round(s * n) % 2 ? 1.05 : 0.97) * (0.94 + hash3(Math.round(q * 3), b, seed, 862) * 0.1);
    }, null, { sides, smooth: 0.35, up: [0, 0, 1], paint: (s, q, k, j) => crust(j, k + b * 6, seed, 0.18 + (k % 2) * 0.24 + lerp(t0, t1, s) * 0.36), capB: b < 4 ? 0x1c1614 : null });
    if (b < 4) limb(G, along(at, 1, t1 - 0.004, bands[b + 1] + 0.016), r(bands[b + 1]) * 0.95, null, { sides, smooth: 0, up: [0, 0, 1], stuff: SKIN.BARE, paint: (s, q, k, j) => heat(0.78 - bands[b + 1] * 0.45 + (hash3(j, b, seed, 863) - 0.5) * 0.24) });
  }
  // Seams on the side of it that looks out over the way.
  for (let k = 0; k < 5; k++) {
    const pts = [];
    const ns = [];
    for (let q = 0; q <= 6; q++) {
      const t = lerp(bands[k] + 0.012, bands[k + 1] - 0.014, q / 6) * (k === 4 ? 0.94 : 1);
      const a = -Math.PI / 2 + (hash3(q, k, seed, 864) - 0.5) * 0.34 + Math.sin(k * 2.1 + q * 0.75) * 0.3;
      pts.push(go(at(t), [Math.cos(a), 0, Math.sin(a)], r(t) * 1.085));
      ns.push([Math.cos(a), 0, Math.sin(a)]);
    }
    crack(K, G, pts, ns, (t) => 0.07 * (1 - k * 0.12) * (0.5 + 0.5 * Math.sin(Math.PI * t)), (t) => 0.66 - k * 0.09 - t * 0.12, { lift: 0.03, core: 0.4 });
  }
  // Thorns of black glass up its back.
  for (let k = 0; k < 5; k++) {
    const t = 0.36 + k * 0.11;
    const p = at(t);
    for (const s of k % 2 ? [1] : [-1, 0.4]) blade(K, G, [p[0] - r(t) * 0.72, p[1], p[2] + s * r(t) * 0.4], [-0.86, 0.72, s * 0.24], (s === 0.4 ? 0.6 : 1.06) - k * 0.06, 0.19 - k * 0.014, GLASS, seed * 9 + k * 2 + (s > 0 ? 1 : 0), { sides: 5, flat: 0.7 });
  }
  heave(K, 1.42, seed, { n: 9, high: 0.4 });
  return pieces(K, G);
}

/** The skull hung between the horns: basalt, tusked, fire in its eyes and behind its teeth. Looks to -z; hangs from its middle. */
export function buildWardSkull(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  const tone = (a, b, t) => crust(a, b, seed, t);
  // It is drawn looking to +z and turned about.
  K.in([0, 0, 0], Math.PI, () => G.in([0, 0, 0], Math.PI, () => {
    // The dome, a seam of fire down it.
    const dome = blobby(K, [0, 0.46, -0.16], [1.14, 1.02, 1.16], null, { sides: 12, rows: 7, smooth: 0.35, bump: (d) => 0.94 + (vnoise(d[0] * 2 + 7, d[1] * 2 + d[2] * 2 + 7, seed) - 0.5) * 0.16, paint: (i, j) => tone(i % 12, j, 0.28 + j * 0.07) });
    const spot = between(dome, 7);
    for (const [i, w] of [[3, 0.05], [1.7, 0.03], [4.4, 0.03]]) {
      const path = Array.from({ length: 6 }, (_, q) => [i + (hash3(q, Math.round(i * 9), seed, 865) - 0.5) * 0.7, 6.4 - q * 0.36]);
      const pts = path.map(([a, b]) => spot(a, b));
      crack(K, G, pts, pts.map((p) => sub(p, [0, 0.46, -0.16])), (t) => w * Math.sin(Math.PI * clamp(t, 0.06, 0.95)) + 0.004, (t) => 0.3 + t * 0.35, { lift: 0.03 });
    }
    // The dark behind the face.
    K.next().hexa([[-0.86, -0.62, 0.2], [0.86, -0.62, 0.2], [0.98, 0.4, 0.2], [-0.98, 0.4, 0.2], [-0.72, -0.62, 0.72], [0.72, -0.62, 0.72], [0.86, 0.4, 0.74], [-0.86, 0.4, 0.74]], 0x17100f, { stuff: SKIN.DARK, skip: 'n' });
    for (const s of [-1, 1]) {
      // A brow like a ledge, lower at the nose.
      const [p0, p1, p2] = [[s * 0.02, 0.1, 1.02], [s * 0.56, 0.26, 1.04], [s * 1.12, 0.52, 0.42]];
      limb(K, along((t) => lerp3(lerp3(p0, p1, t), lerp3(p1, p2, t), t), 6), (t, q) => (0.21 - t * 0.02) * (Math.cos(q) > 0.3 ? 1.15 : 0.9), null, { sides: 7, smooth: 0.3, paint: (t, q, k, j) => tone(j, k, 0.42 + Math.cos(q) * 0.36), capB: CRUST.mid });
      // Cheekbone, and the bone between it and the nose.
      limb(K, [[s * 1.08, 0.3, 0.3], [s * 0.98, -0.22, 0.66], [s * 0.66, -0.44, 0.96], [s * 0.34, -0.46, 1.02]], (t) => 0.2 - t * 0.04, null, { sides: 6, smooth: 0.3, paint: (t, q, k, j) => tone(j, k + 9, 0.36 + Math.cos(q) * 0.34), capB: CRUST.mid });
      limb(K, [[s * 0.1, 0.1, 1.0], [s * 0.2, -0.16, 1.1], [s * 0.3, -0.5, 1.04]], (t) => 0.13 + t * 0.03, null, { sides: 6, smooth: 0.3, paint: (t, q, k, j) => tone(j, k + 18, 0.4 + Math.cos(q) * 0.3) });
      // The eye: a coal in the slant of the socket.
      const E = [[0.2, -0.02], [0.5, 0.12], [0.84, 0.2], [0.82, -0.04], [0.6, -0.24], [0.34, -0.2]];
      const eye = (k) => E.map(([x, y]) => [s * (0.54 + (x - 0.54) * k), -0.02 + (y + 0.02) * k, 0.8 + (1 - k) * 0.06]);
      [[1.12, DEEP], [0.94, FIRE], [0.7, HI], [0.38, WHITE]].forEach(([k, c]) => G.next().face(eye(k), [0, 0, 1], c));
      // The nose, a slit either side.
      G.next().face([[s * 0.03, -0.2, 1.06], [s * 0.12, -0.4, 1.07], [s * 0.03, -0.42, 1.07]], [0, 0, 1], DEEP);
      // The jaw comes round from under the ear.
      limb(K, [[s * 1.0, 0.1, 0.0], [s * 0.96, -0.66, 0.2], [s * 0.78, -1.06, 0.66], [s * 0.36, -1.14, 0.99], [-s * 0.07, -1.15, 1.03]], (t, q) => 0.2 * (Math.cos(q) > 0 ? 0.95 : 1.1), null, { sides: 7, smooth: 0.3, paint: (t, q, k, j) => tone(j, k + 27, 0.3 + Math.cos(q) * 0.3), capA: CRUST.lo });
      // A tusk up out of the corner of it.
      fang(K, [s * 0.74, -1.0, 0.94], [s * 0.2, 0.98, 0.1], 0.18, { lo: 0x6a5c52, mid: 0xa8988a, hi: 0xdccfbc }, { bow: [s * 0.16, 0, 0.12], rings: 5, sides: 7, seed: seed + s, root: 0.3 });
      // Horns out to the side and up.
      tusk(K, (t) => [s * (0.9 + Math.sin(t * 2.2) * 1.2), 0.86 + t * 1.1 - Math.sin(t * 3) * 0.36, -0.12 + t * 0.5], 0.36, seed + s, { rings: 14, sides: 8, tones: [0x2c2426, 0x7a6a62] });
    }
    // The upper jaw, teeth in both, the fire behind them.
    K.next().hexa([[-0.62, -0.68, 0.5], [0.62, -0.68, 0.5], [0.6, -0.42, 0.5], [-0.6, -0.42, 0.5], [-0.5, -0.68, 1.06], [0.5, -0.68, 1.06], [0.46, -0.42, 1.08], [-0.46, -0.42, 1.08]], crust(1, 40, seed, 0.5), { stuff: SKIN.STONE, skip: 'n' });
    G.next().face([[-0.62, -1.02, 0.84], [0.62, -1.02, 0.84], [0.62, -0.66, 0.84], [-0.62, -0.66, 0.84]], [0, 0, 1], HI);
    const TOOTH = { lo: 0x5a4e46, mid: 0x9a8c7e, hi: 0xd0c2b0 };
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 0.15;
      fang(K, [x, -0.66, 1.04 - Math.abs(x) * 0.12], [0, k % 2 ? -0.2 : -0.31, 0.02], 0.062, TOOTH, { rings: 2, sides: 5, seed: k });
      if (k < 6) fang(K, [x + 0.075, -1.02, 1.03 - Math.abs(x) * 0.14], [0, k % 2 ? 0.26 : 0.18, 0.02], 0.056, TOOTH, { rings: 2, sides: 5, seed: k + 9 });
    }
  }));
  return pieces(K, G);
}

/**
 * The Crucible: a basin of basalt eleven metres across, stepped and ribbed, teeth of crust round its lip and channels
 * cut through it for the fire to run out by. The fire in it is drawn apart, at 1.5 m. Faces +z.
 */
export function buildCrucible() {
  const seed = 5;
  const [K, G] = trio(seed);
  const n = 24;
  const [rx, rz] = [5.55, 4.54];
  const P = (d, a, y) => [Math.cos(a) * rx * d, y, Math.sin(a) * rz * d];
  // The blocks are parted where the channels go: each of those is a wide gap between two of them.
  const spouts = [0.5, 1.1, Math.PI / 2, Math.PI - 1.1, Math.PI - 0.5];
  const cut = (k) => {
    const a = -Math.PI + (k / n) * TAU;
    const s = spouts.find((q) => Math.abs(q - a) < 0.08);
    return s === undefined ? [a, 0.012] : [s, 0.058];
  };
  const steps = [[1, 0.93, -0.07, 0.44], [0.945, 0.85, 0.38, 1.12], [0.87, 0.72, 0.9, 1.84]];
  for (let k = 0; k < n; k++) {
    const [[a, ga], [b, gb]] = [cut(k), cut(k + 1 === n ? 0 : k + 1).map((v, i) => (k + 1 === n && !i ? v + TAU : v))];
    steps.forEach(([d1, d0, y0, y1], q) => {
      const h = (i) => hash3(k, i + q * 10, seed, 866);
      const [a0, a1] = [a + ga, b - gb];
      const top = y1 + (q === 2 ? (k % 2) * 0.15 : (h(1) - 0.5) * 0.06);
      const D = d1 + (h(2) - 0.5) * 0.014;
      const e = 0.018;
      const c = crust(k, q, seed, 0.24 + (k % 2) * 0.16 + q * 0.08);
      const cap = mix(c, CRUST.hi, 0.55);
      const out = P(1, (a0 + a1) / 2, 0);
      const inn = [-out[0], 0, -out[2]];
      K.of(SKIN.STONE).next();
      K.face([P(D, a0, y0), P(D, a1, y0), P(D, a1, top - 0.08), P(D, a0, top - 0.08)], out, c, { rims: [0, 1, 0, 1], tones: [0.7, 0.7, 1, 1] });
      K.face([P(D, a0, top - 0.08), P(D, a1, top - 0.08), P(D - e, a1, top), P(D - e, a0, top)], [out[0], 4, out[2]], shade(cap, 1.14));
      K.face([P(D - e, a0, top), P(D - e, a1, top), P(d0, a1, top), P(d0, a0, top)], UP, cap, { rims: [0, 1, q === 2 ? 1 : 0, 1] });
      for (const [s, w] of [[a0, -1], [a1, 1]]) K.face([P(D, s, y0), P(D - e, s, top), P(d0, s, top), P(d0, s, y0)], [-Math.sin(s) * w, 0, Math.cos(s) * w], shade(c, 0.7));
      if (q === 2) K.face([P(d0, a0, 1.2), P(d0, a1, 1.2), P(d0, a1, top), P(d0, a0, top)], inn, mix(c, 0x8a3416, 0.4), { tones: [1.5, 1.5, 0.9, 0.9] });
      // The channel of a joint is chased with a groove on the block's face.
      if (q === 1) stroke(K, (x, y, l) => { const p = P(D, lerp(a0, a1, 0.5 + x), y0 + 0.36 + y); const u = unit(out); return go(p, u, l); }, unit(out), MARKS[(k * 5) % 6][0].map(([x, y]) => [x * 0.2, y * 0.16]), 0.035, 0x1c1514, 0.006);
    });
    // What stands in the joints: fire, here and there, and always at the foot of the lip.
    if (ga < 0.03) for (const [d, y0, y1, i] of [[0.975, -0.05, 0.42, 1], [0.92, 0.4, 1.08, 2], [0.845, 0.96, 1.78, 3]]) {
      if (hash3(k, i, seed, 867) < 0.4) continue;
      G.next().face([P(d, a - 0.014, y0), P(d, a + 0.014, y0), P(d, a + 0.014, y1), P(d, a - 0.014, y1)], P(1, a, 0), heatOf(0.2 + hash3(k, i, seed, 868) * 0.5));
    }
    if (hash3(k, 7, seed, 867) > 0.3) G.next().face([P(0.875, a + ga, 1.13), P(0.875, b - gb, 1.13), P(0.885, b - gb, 1.17), P(0.885, a + ga, 1.17)], [Math.cos((a + b) / 2), 0.7, Math.sin((a + b) / 2)], heatOf(0.25 + hash3(k, 8, seed, 868) * 0.5));
  }
  // The fire runs out over the lip and down the steps, and has set at its edges.
  for (const s of spouts) {
    const run = [[0.7, 1.46], [0.8, 1.4], [0.872, 1.32], [0.885, 1.1], [0.94, 1.03], [0.952, 0.5], [0.99, 0.42], [1.004, 0.2], [1.012, 0.0]];
    const row = (w, lift) => run.map(([d, y], k) => [-1, 1].map((e) => go(P(d, s + e * w * (0.9 + hash3(k, Math.round(s * 9), seed, 869) * 0.2), y + lift), [Math.cos(s), 0, Math.sin(s)], lift * 0.6)));
    const sheet = (S, w, lift, color) => { const R = row(w, lift); S.next(); for (let k = 0; k < R.length - 1; k++) { const [[p, q], [t, u]] = [R[k], R[k + 1]]; S.face([p, q, u, t], [Math.cos(s) * 0.8, 1, Math.sin(s) * 0.8], color(k)); } };
    sheet(K.of(SKIN.STONE), 0.062, 0, () => 0x2a1814);
    sheet(G, 0.048, 0.025, (k) => heatOf(0.72 - k * 0.05 + (hash3(k, 3, seed, 869) - 0.5) * 0.2));
    sheet(G, 0.022, 0.045, (k) => heatOf(1 - k * 0.04));
  }
  // Teeth of crust round its lip, bent in over the fire.
  for (let k = 0; k < n; k++) {
    const a = -Math.PI + ((k + 0.5) / n) * TAU;
    if (spouts.some((s) => Math.abs(a - s) < 0.17)) continue;
    const c = [Math.cos(a), Math.sin(a)];
    const tall = k % 2 ? 1.75 : 2.5;
    const [bx, bz] = [c[0] * rx * 0.795, c[1] * rz * 0.795];
    const at = (t) => { const o = Math.sin(t * 2) * 0.56 - t * t * 0.68; return [bx + c[0] * o, 1.7 + t * tall, bz + c[1] * o]; };
    const r = (t) => 0.4 * (1 - t) ** 0.8 + 0.04;
    const out = [c[0], 0, c[1]];
    limb(K, along(at, 2, 0, 0.17), (t) => r(t * 0.17) * (t > 0.9 ? 0.92 : 1.06), null, { sides: 7, up: out, smooth: 0.3, paint: (t, q, m, j) => crust(j, k + m, seed, 0.4), capB: 0x1c1614 });
    limb(G, along(at, 1, 0.165, 0.225), r(0.2) * 0.94, null, { sides: 7, up: out, smooth: 0, stuff: SKIN.BARE, paint: (t, q, m, j) => heatOf(0.45 + (hash3(j, k, seed, 870) - 0.5) * 0.4) });
    limb(K, along(at, 8, 0.22, 1), (t) => r(0.22 + t * 0.78) * (Math.round(t * 8) % 2 ? 1.07 : 0.95), null, { sides: 7, up: out, smooth: 0.4, paint: (t, q, m, j) => shade(crust(j, k * 3 + m, seed, 0.28 + t * 0.55), m % 2 ? 1.06 : 0.76) });
  }
  return pieces(K, G);
}

/** Where slag comes down: a buttress of crust split from lip to foot, a basin under it. Its back is to -z; the fall is drawn apart. */
export function buildSlagChute(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 1.6;
  const H = 8.05;
  const h = (a, b) => hash3(a, b, seed, 871);
  const groove = (y) => 1.04 - (y / H) * 0.25;
  // The floor of the split, glazed red by what has run down it.
  K.of(SKIN.STONE);
  shell(K, 6, 11, (i, j) => { const y = -0.05 + (j / 11) * 7.45; const u = i / 3 - 1; return [u * (groove(y) + 0.14), y, 0.5 + Math.abs(u) ** 3 * 0.3 + (h(i, j + 20) - 0.5) * 0.14]; }, null, { side: -1, smooth: 0.3, paint: (i, j) => mix(0x3a1a14, 0x6e2c18, clamp(h(i, j + 60) * 0.8 + (1 - Math.abs(i / 3 - 1)) * 0.3, 0, 1)) });
  // A pier of it to either side, in beds, each worn and slipped by itself.
  const lean = 0.075;
  const front = (y) => 1.52 - lean * y;
  for (const s of [-1, 1]) {
    let y = -0.08;
    for (let b = 0; y < H - 0.3; b++) {
      const v = (i) => h(b * 7 + i, s + 3);
      const top = Math.min(H + (s > 0 ? 0.1 : -0.12), y + 0.6 + v(1) ** 2 * 1.7);
      const end = top > H - 0.7 ? H + (s > 0 ? 0.1 : -0.12) : top;
      const [out, wide, corner] = [front(y) + (v(2) - 0.5) * 0.2, 2.82 - (y / H) * 0.95 + (v(3) - 0.5) * 0.24, 0.3 + v(4) * 0.34];
      const put = (n, p, kind) => { const N = unit(n); return { n: N, d: N[0] * p[0] + N[1] * p[1] + N[2] * p[2], kind }; };
      hewn(K, [
        put([0, lean, 1], [0, y, out]),
        put([-s, -0.03, 0.06], [s * (groove(y) + v(5) * 0.05), y, out - 0.3]),
        put([s, 0.12, 0.12], [s * wide, y, 0.5]),
        put([s * (0.7 + v(6) * 0.5), 0.12, 1], [s * (wide - corner), y, out - 0.05]),
        put([s * -0.8, 0, 1], [s * (groove(y) + 0.16), y, out]),
        put([(v(7) - 0.5) * 0.16, 1, 0.05], [s * 1.8, end - 0.03, 0.5]),
        put([0, -1, 0], [0, y + 0.03, 0], b ? 0 : 9),
        { n: [0, 0, -1], d: 0.3, kind: 9 },
      ], seed * 31 + b * 2 + s, { rock: CRUST, wear: 0.055, tall: 2.4 });
      y = end;
      if (end >= H - 0.3) break;
    }
  }
  // The lips of the split burn.
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) {
    const [y0, y1] = [0.5 + q * 1.42 + h(q, s + 5) * 0.4, 1.5 + q * 1.42 + h(q, s + 8) * 0.4];
    const pts = along((t) => { const y = lerp(y0, y1, t); return [s * (groove(y) + 0.19 + (h(q * 9 + Math.round(t * 5), s + 11) - 0.5) * 0.16), y, front(y) + 0.05]; }, 5);
    crack(K, G, pts, pts.map(() => [-s * 0.3, 0, 1]), (t) => 0.1 * Math.sin(Math.PI * clamp(t, 0.06, 0.95)) + 0.01, (t) => 0.62 - (y0 + t) * 0.05, { lift: 0.05, core: 0.4 });
  }
  // What comes to the lip and goes over it.
  shell(G, 8, 4, (i, j) => { const x = (i / 8 - 0.5) * 1.56; const t = j / 4; return [x, 7.42 - t * t * 0.52 + Math.cos(x * 1.6) * 0.03, -0.1 + t * 1.02 + (i % 2 ? 0.03 : 0)]; }, null, { smooth: 0, stuff: SKIN.BARE, paint: (i, j) => heat(0.85 - j * 0.1 + (h(i, j + 80) - 0.5) * 0.3) });
  // The basin it falls in, crusted at the rim.
  const c = [0, 1.98];
  lava(K, G, [c[0], 0.34, c[1]], [2.0, 1.74], seed, { n: 18, rings: 4, crusted: 0.2 });
  rim(K, G, 13, () => 1.82 + 0, (k, v) => 2.36 + v(2) * 0.3, (k, v) => 0.52 + v(3) * 0.46, seed, { at: c, squash: 0.86, from: -0.32, turn: Math.PI + 0.64, glow: 0.3 });
  stonesRound(K, 2.5, 11, 0.24, CRUMBS, seed, { at: [0, 0, c[1]], squash: 0.88, from: -0.2, turn: Math.PI + 0.4, spread: 0.12 });
  return pieces(K, G);
}
