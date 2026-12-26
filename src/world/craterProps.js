import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { LAVA_BUDGE } from '../data/budge.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN, pieces } from './joinery.js';
import { trio } from './dwarfKit.js';
import { outline } from './cutKit.js';
import { longBone } from './boneKit.js';
import { TAU, UP, along, between, cross, go, lerp3, limb, pillow, polar, ribbon, shell, shoulder, stonesRound, sub, unit, vein, wander } from './formKit.js';
import { shield, sword } from './furnish.js';
import { boneShade, carcass, fang, skullGate } from './dragonBones.js';

/**
 * What stands in the Volcano Den (src/world/volcanoDen.js): red scoria and ropes of cooled lava, black glass, brimstone
 * vents, the bones of the dragon that held the crater before Volcanum, the clutches of the Lava Budge Dragons, and what is
 * left of the hunters who came for them. Every piece is shaped by its seed alone.
 */

const SCORIA = { lo: 0x46201c, hi: 0xa85238 };
const CRUST = { lo: 0x221c20, hi: 0x6e6062 };
const IRON = { lo: 0x2a272c, hi: 0x7c7680 };
const GOLD = { lo: 0x8c5a10, mid: 0xe0a424, hi: 0xffe07a };
const SULPHUR = { lo: 0xa8801a, hi: 0xfff28a };
const GLASS = { lo: 0x120e1a, mid: 0x2b2038, hi: 0x64527c, tip: 0xc8b4e0 };
const [WHITE, HI, FIRE, DEEP] = [0xfff0b0, 0xffb030, 0xff5a12, 0xb42a08];

/** Fire at `k` from its cool edge (0) to its heart (1). */
const heatOf = (k) => (k > 0.85 ? WHITE : k > 0.6 ? HI : k > 0.3 ? FIRE : DEEP);
const lerp = (a, b, t) => a + (b - a) * t;

/** Cooled lava: `t` from the black of its joints (0) to the grey of its worn skin (1). */
const crust = (i, j, seed, t = 0.5) => mix(CRUST.lo, CRUST.hi, clamp(t * 0.75 + hash3(i, j, seed, 30) * 0.25, 0, 1));

/** Old bone the fire has been over. */
const BURNT = { lo: 0x6a5844, mid: 0xa8946e, hi: 0xe2cea2, pit: 0x2a1c16 };

/** A shoulder of red scoria that stands out of the wall in beds, ash on its ledges, some of it split with fire. Its back is to -z. */
export function buildScoriaOutcrop(seed) {
  const [K, G] = trio(seed);
  shoulder(K, G, seed, {
    bed: (k, v) => mix(crust(k, 1, seed, 0.5), mix(SCORIA.lo, SCORIA.hi, v), k % 3 === 2 ? 0.25 : 0.8),
    top: 0x7c4a3c, ledge: 0x8a7068, stones: [0x5a2a20, 0x4c4246, 0x7c4234, 0x3a3236],
    light: seed % 3 === 1 ? null : (t) => heatOf(0.72 - t * 0.5),
  });
  return pieces(K, G);
}

/** Lava that ran over the edge of a wall and froze there: black tongues hung with drips, the longest still alight at the tip. Hangs from y 0, back to -z. */
export function buildFrozenDrip(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  K.of(SKIN.STONE);
  // The lip it ran over.
  const lip = along((t) => [(t - 0.5) * 2.5, -0.1 + Math.sin(t * 9 + seed) * 0.05, 0.08], 8);
  limb(K, lip, (t, q) => (0.17 + 0.05 * Math.sin(t * 13 + seed * 2)) * (Math.cos(q) > 0.4 ? 0.8 : 1), null, { sides: 7, up: UP, paint: (t, q, k, j) => crust(k, j, seed, 0.35 + 0.4 * Math.cos(q)), capA: CRUST.lo, capB: CRUST.lo });
  const n = 9;
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5 + (hash3(k, 1, seed, 41) - 0.5) * 0.6) / n - 0.5) * 2.5;
    const long = hash3(k, 2, seed, 41);
    const len = k % 2 ? 2 + long * 2 : 0.8 + long * 1.2;
    const fat = 0.13 + hash3(k, 3, seed, 41) * 0.09;
    const z = 0.06 + (k % 2 ? 0.08 : 0) + hash3(k, 4, seed, 41) * 0.06;
    const at = (t) => [x + Math.sin(t * 4 + k * 2) * 0.05 * t, -0.08 - t * len, z + 0.09 * Math.sin(Math.min(1, t * 3) * Math.PI) - t * 0.04];
    const hot = k % 2 && len > 1.9;
    // Drawn thin as it ran out, a bead at the end of it.
    const r = (t) => fat * (1 - t) ** 0.7 + 0.034 + 0.05 * Math.exp(-(((t - 0.93) * len) ** 2) * 60);
    const cut = hot ? 1 - 0.55 / len : 1;
    limb(K, along(at, 6, 0, cut), (t, q) => r(t * cut) * (1 + 0.12 * Math.sin(q * 2 + k + t * 5)), null, { sides: 6, up: [0, 0, 1], paint: (t, q, m) => (hot && t > 0.85 ? 0x5a2014 : crust(m, k, seed, m % 2 ? 0.6 : 0.2)), capB: hot ? null : CRUST.lo });
    if (!hot) continue;
    limb(G, along(at, 4, cut, 1), (t) => r(cut + t * (1 - cut)) * (t > 0.99 ? 0.3 : 1), null, { sides: 6, up: [0, 0, 1], smooth: 0, G, paint: (t) => mix(DEEP, HI, clamp(t * 1.25, 0, 1)), capB: WHITE });
  }
  return pieces(K, G);
}

/** A stretch of the lake's shore: lumps of crust heaped where the lava has splashed and set, fire in the cracks on the side of it. Bows round to -z, the lake. */
export function buildShoreCrust(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.STONE);
  const nu = 15;
  const prof = [0, 0.16, 0.36, 0.6, 0.82, 1];
  const high = [-0.05, 0.62, 1, 0.8, 0.34, -0.05];
  const bow = (x) => -0.09 + (x / 1.8) ** 2 * 0.42;
  const at = (i, j) => {
    const x = ((i / nu) * 2 - 1) * 1.88 + (hash3(i, j, seed, 22) - 0.5) * 0.14;
    const u = Math.abs(x) / 1.88;
    const half = (0.42 + vnoise(x * 1.8 + 9, 9, seed) * 0.5) * (1 - Math.max(0, u - 0.7) * 1.6);
    const h = (0.3 + vnoise(x * 2 + 5, 4, seed + 2) * 0.55) * (1 - u ** 5);
    return [x, high[j] * h * (0.78 + hash3(i, j, seed, 23) * 0.44), bow(x) + (prof[j] * 2 - 1) * half];
  };
  // The side to the lake glazed and hot, the top grey with ash.
  shell(K, nu, 5, at, null, { smooth: 0.4, paint: (i, j) => (j < 2 ? mix([0x8a2c12, 0x4a201a][j], 0x2c1a18, hash3(i, 1, seed, 24) * 0.7) : crust(i, j, seed, 0.05 + hash3(i, j, seed, 25) * 0.8)) });
  const spot = between(at, 5);
  for (let k = 0; k < 6; k++) vein(K, G, spot, wander(seed * 5 + k, 1.2 + k * 2.5, 0.12, 0.12, 0.62, 6, 0.6), (t) => 0.05 * (1 - t) + 0.006, (t) => heatOf(0.86 - t * 0.6), {});
  ribbon(G, Array.from({ length: 13 }, (_, k) => spot(1.5 + k, 0.16)), Array.from({ length: 13 }, () => [0, 1, -0.7]), (t, k) => 0.04 + hash3(k, 2, seed, 24) * 0.05, (t, k) => heatOf(0.4 + hash3(k, 3, seed, 24) * 0.5), { lift: 0.03 });
  // Tongues that ran back over it and set.
  for (let k = 0; k < 4; k++) {
    const i = 2.2 + k * 3.3 + hash3(k, 1, seed, 26) * 1.4;
    const p = spot(i, 2.2);
    const s = 0.24 + hash3(k, 2, seed, 26) * 0.14;
    pillow(K, [p[0], p[1] - 0.12, p[2]], 1.57 * (k % 2 ? 1 : -1) + (hash3(k, 3, seed, 26) - 0.5), s * 2.6, s, 0.24 + s * 0.3, [crust(k, 1, seed, 0.08), crust(k, 2, seed, 0.8)], { seed: seed + k * 5, sides: 5, ropes: 4 });
  }
  // Plates of skin the splashes have tilted and stacked.
  for (let k = 0; k < 6; k++) {
    const i = 1.8 + k * 2.2 + hash3(k, 4, seed, 24);
    const p = spot(i, 2 + hash3(k, 5, seed, 24) * 1.6);
    const s = 0.2 + hash3(k, 6, seed, 24) * 0.16;
    K.next().in(go(p, UP, 0.02), { yaw: hash3(k, 7, seed, 24) * 6, pitch: (hash3(k, 8, seed, 24) - 0.5) * 0.9, roll: (hash3(k, 9, seed, 24) - 0.5) * 0.7 }, () => K.slab(outline(0, 0, [s, s * 0.7], 6, seed + k, 0.35), -0.05, 0.05, crust(k, 1, seed, 0.6), crust(k, 2, seed, 0.2), { bevel: 0.02 }));
  }
  return pieces(K, G);
}

/** Pillows of lava, one squeezed out of another as they cooled: ropy skins, fire in the creases between them. */
export function buildPillows(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.STONE);
  const lobes = Array.from({ length: 9 }, (_, k) => {
    const h = (n) => hash3(k, n, seed, 20);
    const a = (k / 8) * TAU + (h(1) - 0.5) * 0.6;
    const o = k ? 0.6 + h(2) * 0.5 : 0;
    return { x: Math.cos(a) * o, z: Math.sin(a) * o * 0.84 - (k ? 0.16 : 0.1), r: k ? 0.44 + h(3) * 0.26 : 0.86, h: k ? 0.4 + h(4) * 0.38 : 1.16, a, k };
  });
  const top = (l, x, z) => Math.sqrt(Math.max(0, 1 - ((x - l.x) ** 2 + (z - l.z) ** 2) / l.r ** 2)) * l.h;
  for (const l of lobes) pillow(K, [l.x, 0, l.z], l.a, l.r * 2, l.r, l.h, [crust(l.k, 1, seed, 0.05), crust(l.k, 2, seed, 0.75)], { seed: seed * 9 + l.k, sides: l.k ? 7 : 9, ropes: l.k ? 5 : 7, bow: 0.12, back: 0.1 });
  // Where two of them meet, the inside of the flow still shows.
  for (let m = 0; m < lobes.length; m++) for (let n = m + 1; n < lobes.length; n++) {
    const [p, q] = [lobes[m], lobes[n]];
    const D = Math.hypot(q.x - p.x, q.z - p.z);
    if (D > p.r + q.r - 0.1) continue;
    const [fx, fz] = [(q.x - p.x) / D, (q.z - p.z) / D];
    let run = [];
    const flush = () => {
      if (run.length > 2) {
        const heat = 0.35 + hash3(m, n, seed, 21) * 0.5;
        ribbon(G, run.map((e) => e.p), run.map((e) => e.n), (t) => 0.05 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) + 0.008, (t) => heatOf(heat + Math.sin(t * Math.PI) * 0.2), { lift: 0.06 });
      }
      run = [];
    };
    for (let s = -12; s <= 12; s++) {
      const e = (s / 12) * Math.min(p.r, q.r);
      const at = (t) => [p.x + fx * t - fz * e, p.z + fz * t + fx * e];
      let [lo, hi] = [0, D];
      for (let k = 0; k < 12; k++) {
        const c = (lo + hi) / 2;
        if (top(p, ...at(c)) > top(q, ...at(c))) lo = c;
        else hi = c;
      }
      const [x, z] = at(lo);
      const y = top(p, x, z);
      if (y > 0.05 && Math.abs(y - top(q, x, z)) < 0.05 && !lobes.some((l) => l !== p && l !== q && top(l, x, z) > y)) run.push({ p: [x, y, z], n: unit([x * 0.4, 1, z * 0.4]) });
      else flush();
    }
    flush();
  }
  stonesRound(K, 1.36, 7, 0.13, [0x3a3236, 0x4c4246, 0x2c2628], seed, { at: [0, 0, -0.14], squash: 0.84, spread: 0.24 });
  return pieces(K, G);
}

/** A brimstone vent: a crusted yellow mouth in the rock, needles of sulphur grown all round its lip, fire far down it. */
export function buildFumarole(seed) {
  const [K, G] = trio(seed);
  const nu = 20;
  const prof = [[1.74, -0.05], [1.5, 0.16], [1.22, 0.4], [0.98, 0.7], [0.78, 0.86], [0.62, 0.74], [0.56, 0.42], [0.5, 0.14]];
  const at = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const [r, y] = prof[j];
    const a = (k / nu) * TAU;
    const w = 1 + (vnoise(Math.cos(a) * 1.6 + 8, Math.sin(a) * 1.6 + 8, seed) - 0.5) * (j < 3 ? 0.36 : 0.24) + (hash3(k, j, seed, 16) - 0.5) * 0.09;
    return polar(a, r * w, y * (0.8 + vnoise(Math.cos(a) * 1.3 + 3, Math.sin(a) * 1.3 + 3, seed + 2) * 0.4));
  };
  K.of(SKIN.STONE);
  // Grey rock at its hem, brimstone in lobes that thicken to the lip, burnt orange down the throat.
  shell(K, nu, 7, at, null, {
    wrap: true, smooth: 0.5,
    paint(i, j) {
      const s = clamp([0, 0.24, 0.62, 0.95, 1.1, 0.9, 0.3, 0][j] + (hash3(i, j, seed, 17) - 0.5) * 0.5, 0, 1);
      if (j >= 5) return mix(0xc87a1c, 0x5a2414, (j - 5) / 2 + hash3(i, 2, seed, 17) * 0.2);
      return mix(crust(i, j, seed, 0.3 + s * 0.5), mix(SULPHUR.lo, 0xf6dc4c, hash3(i, j, seed, 18) * 0.5 + s * 0.4), clamp((s - 0.28) * 3, 0, 1));
    },
  });
  G.disc([0, 0.17, 0], 'y', 0.56, DEEP, { sides: 12 });
  G.disc([0.03, 0.185, 0.02], 'y', 0.38, FIRE, { sides: 10 });
  G.disc([0.05, 0.2, 0], 'y', 0.2, HI, { sides: 7 });
  // Needles: a few long ones and sprays of short, all leaning off the heat.
  const tone = (t) => mix(mix(0xa87a14, 0xe8c22e, Math.min(1, t * 2)), 0xffec70, Math.max(0, t * 2 - 1));
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * TAU + (hash3(k, 1, seed, 19) - 0.5) * 0.4;
    const o = 0.8 + hash3(k, 2, seed, 19) * 0.42;
    const len = 0.42 + hash3(k, 3, seed, 19) ** 2 * 0.72;
    K.of(SKIN.ICE);
    for (let q = 0; q < (k % 3 ? 2 : 3); q++) {
      const b = a + (q - 0.7) * 0.5;
      const l = len * (q ? 0.55 : 1);
      K.next().crystal(polar(a + q * 0.12, o, q ? 0.36 : 0.42), [Math.cos(b) * (0.42 + q * 0.3), 1, Math.sin(b) * (0.42 + q * 0.3)], l, 0.055 + l * 0.05, tone, { sides: 5, bands: 1, seed: seed * 7 + k * 3 + q, shoulder: 0.6, neck: 0.8, foot: 0.7 });
    }
  }
  // Crumbs of it fallen on the rock.
  stonesRound(K, 1.42, 9, 0.12, [0xd8b43a, 0x4c4246, 0xa8862a, 0x3a3236], seed, { at: [0, 0.12, 0], spread: 0.3 });
  return pieces(K, G);
}

/** A cone of spatter standing in the lake, its throat open to the fire: what the lava spouts are thrown out of. */
export function buildSpoutCone(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 1.2;
  const [nu, nv] = [20, 9];
  const H = 2.95;
  const lip = (i) => (vnoise(polar((i / nu) * TAU, 2)[0] + 5, polar((i / nu) * TAU, 2)[2] + 5, seed + 3) - 0.45) * 0.9;
  // Flows that stopped halfway: the flanks are lobed, each lobe thick at its toe.
  const flank = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const t = j / nv;
    const a = (k / nu) * TAU;
    const lobe = Math.max(0, Math.sin(t * 9 + hash3(k >> 1, 1, seed, 3) * 6)) * 0.16 * (1 - t);
    const r = 2.2 * (1 - t) ** 1.45 + 0.6 + lobe + (hash3(k, j, seed, 4) - 0.5) * 0.14 * (1.1 - t);
    return polar(a, r, -0.18 + (H + lip(k)) * t);
  };
  K.of(SKIN.STONE);
  shell(K, nu, nv, flank, null, { wrap: true, smooth: 0.55, paint: (i, j) => mix(crust(i >> 1, j, seed, 0.12 + hash3(i >> 1, j >> 1, seed, 5) * 0.4), 0x6a2c20, clamp((j - 5) / 5 + hash3(i, 3, seed, 5) * 0.2, 0, 0.7)) });
  // The throat, hotter the deeper it goes, and what stands in it.
  const throat = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const top = flank(k, nv);
    const t = j / 3;
    return [top[0] * (0.86 - t * 0.12), lerp(top[1], 2.16, t), top[2] * (0.86 - t * 0.12)];
  };
  shell(K, nu, 1, (i, j) => (j ? throat(i, 0) : flank(i, nv)), () => 0x5a2a20, { wrap: true, smooth: 0.3 });
  shell(K, nu, 3, throat, (i, j) => [mix(DEEP, HI, (j + hash3(i, j, seed, 6) * 0.6) / 3)], { G, wrap: true, side: 1 });
  G.disc([0, 2.2, 0], 'y', 0.46, HI, { sides: 10 });
  G.disc([0.05, 2.215, -0.04], 'y', 0.26, WHITE, { sides: 8 });
  // Four runs of fire down its sides, each finding its own way, wider where it slows.
  const spot = between(flank, nv);
  for (let k = 0; k < 4; k++) {
    const i0 = ((k + 0.3 + hash3(k, seed, 1, 7) * 0.4) / 4) * nu;
    const path = Array.from({ length: 19 }, (_, q) => [i0 + Math.sin(q * 0.5 + k * 2 + seed) * 0.55 * (0.3 + q / 19), nv * (1 - q / 18) * 0.999]);
    vein(K, G, spot, path, (t) => 0.075 + t * 0.11 + Math.sin(t * 23 + k) * 0.02, (t, q) => heatOf(0.98 - t * 0.62 + (hash3(q, k, seed, 8) - 0.5) * 0.16), { lift: 0.035, lip: 0x1c0f0e });
  }
  // Old flows that set on the way down, a rope of lava each, thickest at the toe.
  for (let k = 0; k < 9; k++) {
    const i0 = ((k + hash3(k, 5, seed, 9) * 0.8) / 9) * nu;
    const [t0, t1] = [0.92 - hash3(k, 6, seed, 9) * 0.34, 0.03 + hash3(k, 7, seed, 9) * 0.4];
    const pts = along((t) => go(spot(i0 + Math.sin(t * 5 + k) * 0.4, (t0 + (t1 - t0) * t) * nv), UP, -0.03), 6);
    limb(K, pts, (t) => 0.02 + 0.13 * Math.sin(Math.min(1, t * 1.06) ** 1.6 * Math.PI * 0.86) + (hash3(k, Math.round(t * 6), seed, 9) - 0.5) * 0.03, null, { sides: 6, up: [pts[3][0], 1, pts[3][2]], paint: (t, q, n) => crust(n, k, seed, n % 2 ? 0.75 : 0.25) });
  }
  // Clots thrown out of it that landed soft and hung where they fell.
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4 + seed;
    const t = 0.18 + hash3(k, 1, seed, 9) * 0.74;
    const p = spot((a / TAU) * nu, t * nv);
    const s = 0.13 + (1 - t) * 0.17;
    K.chunk(p, [s, s * 0.7, s], t > 0.75 ? 0x6a3226 : crust(k, 3, seed, 0.5), { stuff: SKIN.STONE, seed: seed + k, n: 7, turn: a, under: 0.6 });
  }
  return pieces(K, G);
}

/** A bowl of coals held up in a dragon's claw of black iron, set in a knuckle of rock. */
export function buildClawBowl(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.STONE);
  K.mound(0, 0, 1, 0.42, [crust(1, 1, seed, 0.3), crust(2, 1, seed, 0.5), crust(3, 1, seed, 0.2)], { seed, rings: 3, sides: 11, shape: (t) => 1 - t ** 1.6 });
  stonesRound(K, 0.72, 8, 0.24, [0x3a3236, 0x4c4246, 0x2c2628, 0x574c4e], seed, { tall: 1 });
  // The wrist: scales of iron laid row over row, turning as it comes up out of the rock.
  const wrist = (t) => [Math.sin(t * 2.2) * 0.12, 0.2 + t * 1.32, -Math.sin(t * 3) * 0.13];
  const thick = (t) => 0.34 - Math.sin(t * Math.PI) * 0.1;
  K.of(SKIN.IRON);
  const rows = 9;
  for (let k = 0; k < rows; k++) {
    const [a, b] = [wrist(k / rows), wrist((k + 1) / rows)];
    const r = thick((k + 0.5) / rows);
    const n = 8;
    for (let j = 0; j < n; j++) {
      const q = ((j + (k % 2) / 2) / n + k * 0.03) * TAU;
      const w = TAU / n / 2;
      const out = polar(q, 1);
      const p = (c, ang, rr, y = 0) => [c[0] + Math.cos(ang) * rr, c[1] + y, c[2] + Math.sin(ang) * rr];
      const c = shade(j % 3 ? 0x4c4a52 : 0x5c5a62, 0.86 + hash3(k, j, seed, 10) * 0.28);
      K.next();
      // Each scale stands off the one above it at its lower edge, cut to a point.
      K.face([p(a, q - w, r * 1.02), p(a, q, r * 1.16, -0.05), p(b, q, r * 1.02), p(b, q - w, r * 0.94)], [out[0], 0.1, out[2]], c, { rims: [1, 0, 0, -1] });
      K.face([p(a, q, r * 1.16, -0.05), p(a, q + w, r * 1.02), p(b, q + w, r * 0.94), p(b, q, r * 1.02)], [out[0], 0.1, out[2]], shade(c, 0.9), { rims: [1, -1, 0, 0] });
    }
  }
  // The palm, and the bowl it holds: a cast dish with a rolled rim and rivets.
  K.of(SKIN.IRON).turn([0, 0, 0], 'y', [[0.24, 1.44], [0.36, 1.52], [0.3, 1.6], [0.5, 1.7, IRON.lo], [0.78, 1.9, 0x38353c], [0.94, 2.1, 0x44414a], [1.0, 2.14, 0x5e5a64], [1.02, 2.2, 0x827c88], [0.95, 2.23, 0x9a94a0], [0.9, 2.18, 0x55505a], [0.86, 2.06, 0x3a2a28]], { sides: 16, color: 0x3a373e });
  for (let k = 0; k < 12; k++) K.orb(polar((k / 12) * TAU, 0.965, 2.0), 0.035, 0x827c88, { rows: 2, sides: 5, from: 0.3 });
  // Four talons that close round it: three joints of iron and a claw of horn.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + 0.785;
    const at = (t) => {
      const o = 0.26 + Math.sin(Math.min(1, t * 1.25) * 1.9) * 0.9 - Math.max(0, t - 0.72) * 0.8;
      return polar(a, o, 1.42 + t * 1.54);
    };
    const joint = (t) => 0.105 + 0.045 * Math.cos(t * TAU * 5) ** 2 - t * 0.05;
    const up = [Math.cos(a), 0, Math.sin(a)];
    K.of(SKIN.IRON);
    limb(K, along(at, 11, 0, 0.62), (t) => joint(t * 0.62), (t) => (t > 0.94 ? 0x2a272c : mix(0x3c3940, 0x625e68, 0.5 + 0.5 * Math.cos(t * 0.62 * TAU * 5))), { sides: 7, up });
    K.of(SKIN.BONE);
    limb(K, along(at, 6, 0.6, 1), (t, q) => (0.125 * (1 - t) ** 0.7 + 0.004) * (1 + 0.25 * Math.cos(q)), (t) => mix(0x3a3036, 0xd8c49c, clamp(t * 1.5 - 0.1, 0, 1)), { sides: 6, up, capA: 0x2a272c });
    K.of(SKIN.IRON).orb(at(0.6), 0.15, 0x6a6670, { rows: 4, sides: 7 });
  }
  // The coals, some of them out.
  G.disc([0, 2.09, 0], 'y', 0.86, 0xe8480e, { sides: 14 });
  for (let k = 0; k < 24; k++) {
    const r = Math.sqrt((k + 0.4) / 24) * 0.78;
    const p = polar(k * 2.4 + seed, r, 2.12 + (1 - r) * 0.12);
    const lit = hash3(k, 2, seed, 11) > 0.4;
    const s = 0.1 + hash3(k, 3, seed, 11) * 0.07;
    (lit ? G : K).of(lit ? SKIN.BARE : SKIN.STONE).chunk(p, [s, s * 0.8, s], lit ? heatOf(1 - r * 0.62 + (hash3(k, 4, seed, 11) - 0.5) * 0.3) : 0x2a1a16, { n: 6, seed: seed + k, under: 0.4 });
  }
  return pieces(K, G);
}

/**
 * One egg of black scale at `p`, `r` across its half and `h` its half height: scales laid in rows, pointing down, with the
 * fire inside showing between them. `open` leaves the cup of a hatched one.
 */
function egg(K, G, p, r, h, seed, open = false) {
  const wide = (v) => r * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.17);
  const at = (q, y, off = 0) => {
    const w = wide((y - h) / h) + off;
    return [p[0] + Math.cos(q) * w, p[1] + y, p[2] + Math.sin(q) * w];
  };
  const n = Math.max(7, Math.round(r * 18));
  const rows = Math.max(5, Math.round(h * 7.5));
  const top = open ? h * 0.95 : h * 2;
  // The skin under the scales, alight, cooling toward the top.
  const sides = n;
  const skin = open ? 3 : 6;
  shell(K, sides, skin, (i, j) => at((i / sides) * TAU, 0.02 + (j / skin) * (top - 0.04), -0.012), (i, j) => [mix(HI, DEEP, clamp((j / skin) * 1.5 - 0.1, 0, 1))], { G, wrap: true });
  K.of(SKIN.DARK);
  for (let k = 0; k < rows; k++) {
    const [y0, y1] = [(k / rows) * h * 2, ((k + 1.25) / rows) * h * 2];
    if (y0 > top) break;
    for (let j = 0; j < n; j++) {
      const q = ((j + (k % 2) * 0.5) / n) * TAU;
      const w = (TAU / n) * 0.44;
      const jag = open ? hash3(j, 1, seed, 12) * h * 0.5 : 0;
      if (open && y1 > top - 0.05 + jag) continue;
      const ym = y0 + (y1 - y0) * 0.55;
      const cap = Math.min(y1, h * 2 - 0.004);
      const c = mix(0x4a1410, LAVA_BUDGE.scaleHi, clamp(0.12 + (k / rows) * 0.3 + hash3(j, k, seed, 13) * 0.35, 0, 1));
      const out = [Math.cos(q), (k / rows - 0.5) * 1.2, Math.sin(q)];
      const [a, b, t, d] = [at(q, Math.max(0.01, y0), 0.034), at(q + w, ym, 0.012), at(q, cap, 0.004), at(q - w, ym, 0.012)];
      K.next();
      K.face([a, b, t], out, c, { rims: [1, 0, 0] });
      K.face([a, t, d], out, shade(c, 0.86), { rims: [0, 0, 1] });
    }
  }
  if (!open) return;
  // The cup of it: the pale inside of the shell, and the warmth it was left with.
  shell(K, n, 3, (i, j) => at((i / n) * TAU, 0.05 + (j / 3) * (top - 0.05 + hash3(((i % n) + n) % n, 1, seed, 12) * h * 0.3 * (j / 3)), -0.03), (i, j) => (j ? 0x9a4a2c : 0x6a2a18), { wrap: true, side: -1, stuff: SKIN.BONE });
  G.disc([p[0], p[1] + 0.09, p[2]], 'y', r * 0.6, FIRE, { sides: 8 });
}

/** A Lava Budge Dragon's clutch in its scrape of slag and burnt bone; one egg of it has hatched. */
export function buildEmberClutch(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.STONE);
  const nu = 22;
  // The scrape: a dish with a thick broken edge.
  const prof = [[2.12, -0.04], [1.96, 0.2], [1.74, 0.5], [1.52, 0.46], [1.3, 0.16], [0.9, 0.08], [0, 0.05]];
  const dish = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const [r, y] = prof[j];
    const n = hash3(k, j, seed, 14);
    return polar((k / nu) * TAU, r * (1 + (j < 5 ? (n - 0.5) * 0.12 : 0)), y * (j ? 0.7 + n * 0.6 : 1));
  };
  shell(K, nu, 6, dish, null, { wrap: true, smooth: 0.4, paint: (i, j) => crust(i, j, seed, [0.2, 0.5, 0.85, 0.7, 0.2, 0.05, 0][j]) });
  stonesRound(K, 1.7, 13, 0.2, [0x3a3236, 0x544a4c, 0x2c2628, 0x4a2a22], seed, { at: [0, 0.22, 0], tall: 0.9, spread: 0.16 });
  // Coals raked in round the eggs.
  for (let k = 0; k < 18; k++) {
    const p = polar(k * 2.4 + seed, 0.62 + hash3(k, 5, seed, 15) * 0.66, 0.1);
    const lit = k % 3 !== 0;
    const s = 0.06 + hash3(k, 6, seed, 15) * 0.05;
    (lit ? G : K).of(lit ? SKIN.BARE : SKIN.STONE).chunk(p, s, lit ? heatOf(hash3(k, 7, seed, 15) * 0.8) : 0x2a1a16, { n: 5, seed: k });
  }
  const spot = between(dish, 6);
  for (let k = 0; k < 6; k++) vein(K, G, spot, wander(seed + k, k * 3.7 + seed, 5.9, 0, -0.55, 6, 0.8), (t) => 0.035 * (1 - t), (t) => heatOf(0.8 - t * 0.7));
  // Bones of what she brought them, laid along the edge.
  K.of(SKIN.BONE);
  for (let k = 0; k < 8; k++) {
    const a = k * 0.79 + seed;
    const [p, q] = [polar(a, 1.68, 0.46 + (k % 3) * 0.05), polar(a + 0.44 + (k % 2) * 0.1, 1.6, 0.5 + (k % 2) * 0.16)];
    longBone(K, p, q, 0.07 + (k % 3) * 0.012, { bone: BURNT, seed: seed + k });
  }
  egg(K, G, [0, 0.05, 0], 0.56, 0.8, seed);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + seed * 1.3;
    const r = 0.35 + hash3(k, 3, 2, seed) * 0.063;
    egg(K, G, polar(a, 1.0, 0.05), r, r * 1.42, seed + k + 3, k === 2);
  }
  // The pieces of the hatched one's crown lie where they fell.
  const a2 = (2 / 5) * TAU + seed * 1.3;
  for (let k = 0; k < 4; k++) {
    const c = polar(a2 + (k - 1.5) * 0.17, 1.38 + (k % 2) * 0.1, 0.3 + (k % 2) * 0.05);
    K.of(SKIN.DARK).in(c, { yaw: k * 2, pitch: 0.5 }, () => K.slab(outline(0, 0, 0.11, 5, seed + k, 0.4), -0.012, 0.012, 0x7a2a1c, 0x4a1410));
  }
  return pieces(K, G);
}

/** What is left of a hunter who came for the dragons: armour burnt black on its knees, or a blade and a shield stood in the slag. */
export function buildFallenHunter(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.STONE);
  K.mound(0, 0, 1, 0.2, [crust(1, 1, seed, 0.35), crust(2, 1, seed, 0.6), crust(3, 1, seed, 0.15)], { seed, rings: 3, sides: 12, shape: (t) => 1 - t ** 1.7 });
  stonesRound(K, 0.8, 7, 0.17, [0x3a3236, 0x544a4c, 0x2c2628], seed, { tall: 0.7, spread: 0.3 });
  /** A round shield stood at `at`, raked by claws. */
  const stood = (at, r, yaw, back) => {
    const turn = { yaw, pitch: back, roll: 0.3 };
    K.in(at, turn, () => {
      shield(K, { r, paint: (k) => [0x6a2a20, 0x3c2622, 0x5a241c, 0x2c1e1c, 0x74301f][(k * 3 + seed) % 5], rim: 0x4a4850, boss: 0x8a868e, boards: 7 });
      for (let k = 0; k < 3; k++) K.of(SKIN.DARK).face([[-0.62 + k * 0.16, 0.42, 0], [-0.58 + k * 0.16, 0.45, 0], [0.16 + k * 0.2, -0.5, 0], [0.12 + k * 0.2, -0.44, 0]].map(([x, y]) => [x * r * 1.2, y * r * 1.2, 0.024]), [0, 0, 1], 0x120c0a);
    });
    G.in(at, turn, () => {
      for (let k = 0; k < 2; k++) G.face([[-0.2 + k * 0.17, -0.02], [-0.185 + k * 0.17, 0], [0.13 + k * 0.19, -0.44], [0.12 + k * 0.19, -0.42]].map(([x, y]) => [x * r * 1.2, y * r * 1.2, 0.028]), [0, 0, 1], DEEP);
    });
  };
  const planted = (at, lean, len) => K.in(at, { yaw: 0.3, roll: Math.PI + lean }, () => sword(K, { len, wide: 0.17, blade: 0xa8a6b0, hilt: 0xb0801c, grip: 0x4a2c22 }));
  if (seed % 3 === 0) {
    // On its knees, the helm bowed over a spear that did not save it.
    K.of(SKIN.IRON);
    const P = (a, b, r0, r1, c = PLATE[0], o = {}) => limb(K, along((t) => lerp3(a, b, t), 3), (t) => (r0 + (r1 - r0) * t) * (1 + 0.1 * Math.sin(t * Math.PI)), (t, q, n, k) => shade(c, k === 1 ? 1.12 : 0.94), { sides: 8, capA: shade(c, 0.6), capB: shade(c, 0.7), ...o });
    for (const s of [-1, 1]) {
      const [hip, knee, foot] = [[s * 0.2, 0.62, -0.18], [s * 0.27, 0.27, 0.3], [s * 0.25, 0.2, -0.42]];
      P(foot, go(knee, [0, 0, 1], -0.12), 0.09, 0.13);
      P(hip, go(knee, UP, 0.06), 0.17, 0.13, PLATE[2]);
      K.orb(go(knee, UP, 0.02), [0.13, 0.14, 0.14], 0x6e6c76, { rows: 4, sides: 8 });
      K.box(s * 0.25 - 0.09, 0.1, -0.62, s * 0.25 + 0.09, 0.27, -0.4, PLATE[1]);
      // Shoulder: three lames, one over another.
      const sh = [s * 0.38, 1.33, 0.05];
      for (let k = 0; k < 3; k++) K.in([sh[0] + s * k * 0.045, sh[1] - k * 0.085, sh[2]], { roll: -s * (0.35 + k * 0.16) }, () => K.orb([0, 0, 0], [0.19 - k * 0.012, 0.15, 0.2 - k * 0.012], k === 1 ? PLATE[1] : PLATE[2], { rows: 3, sides: 9, from: 0.52 }));
      const [elbow, hand] = [[s * 0.46, 0.98, 0.34], [s * 0.05, s > 0 ? 1.2 : 1.02, 0.66]];
      P(sh, elbow, 0.1, 0.085, PLATE[1]);
      P(elbow, hand, 0.09, 0.07, PLATE[0]);
      K.orb(elbow, 0.105, 0x6e6c76, { rows: 3, sides: 7 });
      K.chunk(hand, [0.085, 0.09, 0.085], PLATE[2], { n: 8, seed: seed + s, under: 0.9 });
    }
    // The cuirass bent forward, a skirt of plates under it, dented where the claw came in.
    K.in([0, 0.6, -0.12], { pitch: 0.24 }, () => {
      K.turn([0, 0, 0], 'y', [[0.33, -0.12], [0.35, -0.1, PLATE[2]], [0.29, 0.02, PLATE[0]], [0.3, 0.04, PLATE[2]], [0.25, 0.14, PLATE[1]], [0.25, 0.18, 0x3a2a20, SKIN.LEATHER], [0.28, 0.34, PLATE[0]], [0.33, 0.56, PLATE[0]], [0.3, 0.72, PLATE[2]], [0.16, 0.8, PLATE[1]], [0.14, 0.88, PLATE[2]]], { sides: 12, squash: 0.76 });
      K.bar([0, 0.2, 0.2], [0, 0.66, 0.255], 0.03, 0.02, PLATE[2], { up: [0, 0, 1] });
      for (let k = 0; k < 3; k++) K.of(SKIN.DARK).face([[-0.2 + k * 0.1, 0.6, 0.243], [-0.17 + k * 0.1, 0.61, 0.25], [-0.02 + k * 0.1, 0.32, 0.232], [-0.05 + k * 0.1, 0.34, 0.225]], [0, 0, 1], 0x0c0808);
      K.of(SKIN.IRON);
    });
    const look = { pitch: 0.55, yaw: 0.12 };
    K.in([0.01, 1.6, 0.22], look, () => G.in([0.01, 1.6, 0.22], look, () => helm(K, G, true)));
    // A cloak, burnt to rags.
    K.cloth(6, 5, (i, j) => {
      const t = j / 5;
      const a = (i / 6 - 0.5) * (1.7 + t * 0.5);
      const r = 0.31 + t * 0.2 + Math.sin(i * 2.4 + seed) * 0.03 * t;
      return [Math.sin(a) * r, 1.4 - t * (0.95 + hash3(i, 1, seed, 68) * 0.28), 0.0 - Math.cos(a) * r - t * 0.1];
    }, (i, j) => (j > 2 && hash3(i, j, seed, 69) > 0.62 ? null : mix(0x5a1e18, 0x1c1412, clamp(j * 0.2 + hash3(i, j, seed, 70) * 0.4, 0, 1))), { out: [0, 0, -1] });
    // The spear.
    K.of(SKIN.WOOD).rod([0, 0.1, 0.76], [0.05, 2.0, 0.63], [0.034, 0.028], 0x5a3826, { sides: 6, ends: '' });
    K.of(SKIN.IRON).rod([0.049, 1.94, 0.634], [0.052, 2.04, 0.627], [0.045, 0.03], PLATE[2], { sides: 6 });
    K.crystal([0.052, 2.02, 0.628], [0.027, 1, -0.07], 0.32, 0.075, (t, s) => (s % 2 ? 0x9a98a2 : 0x74727c), { sides: 4, bands: 1, shoulder: 0.34, neck: 1.05, flat: 0.4 });
  } else if (seed % 3 === 1) {
    planted([-0.05, 1.86, -0.05], 0.1, 1.85);
    stood([0.42, 0.56, 0.4], 0.5, 0.35, -0.3);
    K.in([-0.5, 0.36, 0.5], { yaw: -0.5, pitch: 0.25, roll: 0.5 }, () => helm(K, G, false));
  } else {
    stood([-0.26, 0.62, 0.12], 0.56, -0.2, -0.32);
    planted([0.34, 1.5, 0.26], -0.17, 1.55);
    // A spear, snapped.
    const [a, b] = [[0.12, 0.2, -0.56], [0.92, 0.34, -0.24]];
    K.of(SKIN.WOOD).rod(a, b, 0.032, 0x5a3826, { sides: 6, ends: '' });
    K.crystal(a, sub(a, b), 0.16, 0.03, 0x7a5236, { sides: 4, bands: 1, shoulder: 0.2, seed });
    K.of(SKIN.IRON).crystal(b, sub(b, a), 0.3, 0.075, (t, s) => (s % 2 ? 0x9a98a2 : 0x74727c), { sides: 4, bands: 1, shoulder: 0.34, neck: 1.05, flat: 0.45, seed });
  }
  for (let k = 0; k < 9; k++) {
    const p = polar(k * 2.4 + seed, 0.35 + hash3(k, 1, 1, seed) * 0.45, 0.14);
    G.chunk(p, 0.028 + hash3(k, 2, 1, seed) * 0.018, k % 3 ? DEEP : FIRE, { n: 5, seed: k });
  }
  return pieces(K, G);
}

/** Scales the dragons have shed, each as broad as a hunter's shield, curled at the edges. Nothing to trip on. */
export function buildShedScales(seed) {
  const [K, G] = trio(seed);
  K.of(SKIN.BONE);
  for (let k = 0; k < 7; k++) {
    const h = (n) => hash3(k, n, seed, 66);
    const [x, z] = [(h(1) - 0.5) * 2.0, (h(2) - 0.5) * 2.0];
    const L = 0.33 + h(3) * 0.21;
    const sides = 10;
    // Rounded at the root and drawn to a point, its growth in rings from the root, a keel down it. One in three lies on its back.
    const back = k % 3 === 1;
    const at = (i, j) => {
      const q = ((((i % sides) + sides) % sides) / sides) * TAU;
      const t = 1 - j / 4;
      const point = 1 + 0.38 * Math.max(0, Math.cos(q)) ** 6;
      const y = back ? t ** 3 * (0.09 + h(4) * 0.05) * (1 + 0.3 * Math.sin(q * 2 + k)) : (1 - t ** 1.7) * (0.12 + h(4) * 0.05) + (j % 2 ? 0.012 : 0) + (i % 5 === 0 ? 0.022 : 0);
      return [Math.cos(q) * L * t * point - (1 - t) * L * 0.42, 0.025 + y, Math.sin(q) * L * 0.74 * t];
    };
    K.in([x, 0, z], { yaw: h(5) * TAU, pitch: (h(6) - 0.5) * 0.16 }, () => {
      shell(K, sides, 4, at, null, { wrap: true, smooth: 0.7, paint: (i, j) => (j === 0 ? 0xc0481c : mix(LAVA_BUDGE.scaleLo, LAVA_BUDGE.scale, [0, 0.2, 0.9, 0.1, 0.5][j] + (hash3(i, j, seed + k, 67) - 0.5) * 0.3)) });
      // Its thick edge, seen from without.
      shell(K, sides, 1, (i, j) => (j ? at(i, 0) : go(lerp3(at(i, 0), [0, 0, 0], 0.05), UP, -0.03)), () => 0x4a140c, { wrap: true, smooth: 0.5 });
    });
    if (k % 3) continue;
    G.in([x, 0, z], h(5) * TAU, () => ribbon(G, along((t) => at(-2 + t * 5, 0.45), 7), Array(8).fill(UP), (t) => 0.02 * Math.sin(Math.PI * clamp(t, 0.05, 0.95)) + 0.003, (t) => heatOf(0.35 + t * 0.3), { lift: 0.02 }));
  }
  return pieces(K, G);
}

/** A tunnel's own arch of cooled lava over the way, drips of it hung from the crown. Built for a way `2 * half` metres wide. */
export function buildTubeArch(half, seed = 1) {
  const [K, G] = trio(seed);
  K.footHigh = 1.6;
  const reach = half + 0.85;
  const at = (t) => {
    const a = Math.PI * (1 - t);
    return [Math.cos(a) * reach, Math.sin(a) ** 0.72 * 7.4 * (1 + 0.1 * Math.sin(t * 9 + seed)) - 0.25, Math.sin(t * 5 + seed * 2) * 0.41];
  };
  const m = 30;
  const sides = 12;
  // Skins of it, one over another, redder where the air got in: each a long lobe that ends in a thick edge.
  const lobe = (t, q) => Math.sin(q * 3 + Math.sin(t * 7 + seed) * 1.4 + t * 6);
  const r = (t, q) => (1.02 + 0.76 * Math.abs(t * 2 - 1) ** 2.2 + (vnoise(t * 14 + 3, 1, seed) - 0.5) * 0.5) * (0.92 + 0.07 * lobe(t, q) + (hash3(Math.round(t * m), Math.round(q * 2), seed, 42) - 0.5) * 0.09);
  K.of(SKIN.STONE);
  const pts = along(at, m);
  const grid = limb(K, pts, r, null, {
    sides, up: [0, 0, 1], smooth: 0.45,
    paint: (t, q, k, j) => mix(crust(k, j, seed, lobe(t, q) > 0.2 ? 0.7 : 0.1), mix(SCORIA.lo, SCORIA.hi, hash3(k, j, seed, 43)), lobe(t, q) < -0.4 ? 0.75 : 0.12),
  });
  const spot = between(grid, m);
  for (let k = 0; k < 7; k++) {
    // From `j` round its section, along the arch.
    const path = wander(seed * 3 + k, [2.2, 4.4, 1, 8.6, 3.1, 0.4, 10.4][k], 2 + k * 3.6, 0.12, 0.7, 9, 0.55);
    vein(K, G, spot, path, (t) => 0.075 * Math.sin(Math.PI * clamp(t, 0.05, 0.97)) + 0.006, (t, q) => heatOf(0.35 + hash3(k, q, seed, 44) * 0.55), { side: -1, lift: 0.045 });
  }
  for (let k = 0; k < 11; k++) {
    const t = 0.24 + k * 0.052;
    const c = at(t);
    const len = 0.85 + hash3(k, 1, 1, seed) * 1.5;
    const p = [c[0] + (hash3(k, 2, 1, seed) - 0.5) * 0.6, c[1] - r(t, 0) * 0.82, c[2] + (hash3(k, 3, 1, seed) - 0.5) * 1.1];
    const fat = 0.2 + hash3(k, 4, 1, seed) * 0.12;
    const drop = (s) => [p[0] + Math.sin(s * 3 + k) * 0.05, p[1] - s * len, p[2]];
    limb(K, along(drop, 4, 0, 0.72), (s) => fat * (1 - s * 0.72) ** 0.8 + 0.03, null, { sides: 6, up: [0, 0, 1], paint: (s, q, i) => crust(i, k, seed, i % 2 ? 0.55 : 0.15) });
    limb(G, along(drop, 2, 0.72, 1), (s) => (fat * 0.36 + 0.03) * (1 - s) ** 0.6 + 0.006, null, { sides: 6, up: [0, 0, 1], smooth: 0, G, paint: (s) => mix(FIRE, HI, s) });
  }
  for (const s of [-1, 1]) stonesRound(K, 1.75, 9, 0.5, [0x4c4246, 0x5a2a20, 0x3a3236, 0x6e6062], seed * 5 + s, { at: [s * reach, -0.2, at(s < 0 ? 0 : 1)[2]] });
  return pieces(K, G);
}

/** Two ribs of the dragon that lived here before, met over the way, the knuckle of its spine still between them. The way is `2 * half` wide, its crown `tall` high. */
export function buildRibArch(half, tall, seed = 1) {
  const [K, G] = trio(seed);
  K.footHigh = 1.5;
  const m = 15;
  for (const side of [-1, 1]) {
    const at = (t) => {
      const a = t * 1.5 - 0.02;
      return [side * Math.cos(a) * half * (1.02 + Math.sin(t * Math.PI) * 0.1), Math.sin(a) * tall - 0.2, Math.sin(t * Math.PI) * 0.45];
    };
    // Flat as a blade, a ridge down its back, thick at the foot and where it hung from the spine.
    const r = (t, q) => (0.52 - Math.sin(t * Math.PI) * 0.17 + (t > 0.93 ? 0.16 : 0)) * (1 + 0.3 * Math.sin(q) ** 2) * (Math.abs(q - Math.PI) < 0.1 ? 0.8 : 1) * (0.95 + hash3(Math.round(q * 2), Math.round(t * m), seed + side, 71) * 0.1);
    const grid = limb(K.of(SKIN.BONE), along(at, m), r, null, { sides: 8, up: [side, 0.2, 0], smooth: 0.6, paint: (t, q, k, j) => boneShade(BURNT, k, j, seed + side, 0.22 + t * 0.55 + Math.cos(q) * 0.2) });
    const spot = between(grid, m);
    for (let k = 0; k < 5; k++) {
      const low = k < 3;
      vein(K, low ? G : null, spot, wander(seed * 5 + k + side, [2, 6.3, 0.6, 1.4, 7][k], [0.5, 0.8, 2.2, 7, 10][k], 0.05, 0.36, 6, 0.34), (t) => (low ? 0.05 : 0.035) * Math.sin(Math.PI * clamp(t, 0.05, 0.96)) + 0.004, (t) => heatOf(0.72 - t * 0.5), { side: -1, lip: BURNT.pit, lift: 0.035 });
    }
    stonesRound(K, 0.78, 8, 0.36, [0x4c4246, 0x3a3236, 0x5e5254, 0x5a2a20], seed * 3 + side, { at: [side * half * 1.02, -0.18, 0] });
  }
  // The knuckle: a drum of bone drawn in at its waist, wings to either side, its thorn broken short.
  K.of(SKIN.BONE);
  const y = tall - 0.02;
  limb(K, along((t) => [0, y, 0.98 - t * 1.7], 5), (t) => [0.74, 0.82, 0.62, 0.6, 0.8, 0.7][Math.round(t * 5)], null, { sides: 9, paint: (t, q, k, j) => boneShade(BURNT, k, j, seed, 0.5 + Math.cos(q) * 0.3 - (k === 2 || k === 3 ? 0.2 : 0)), capA: BURNT.mid, capB: BURNT.lo });
  K.disc([0, y, 0.985], 'z', 0.42, BURNT.lo, { sides: 9 });
  fang(K, [0, y + 0.45, 0.1], [0, 1.35, -0.55], 0.5, BURNT, { rings: 4, sides: 7, seed, root: 0.55 });
  for (const s of [-1, 1]) fang(K, [s * 0.4, y + 0.3, 0.05], [s * 1.2, 0.35, -0.3], 0.36, BURNT, { bow: [0, 0.25, 0], rings: 3, sides: 6, seed: seed + s, root: 0.5 });
  return pieces(K, G);
}

/**
 * The gate of the arena: the skull of the dragon that held the crater before Volcanum, jaws open over the way. It faces +z,
 * its hinge at the origin; the way runs under its palate and out between the teeth of its lower jaw. `half` is how far the
 * way reaches to either side of the middle.
 */
export function buildSkullGate(half, seed = 1) {
  const [K, G] = trio(seed);
  K.footHigh = 1.8;
  skullGate(K, G, half, BURNT, heatOf, [0xa07e58, 0x2a2026], seed);
  K.of(SKIN.STONE);
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
    const h = (n) => hash3(k, n, s + 2, seed);
    const r = 0.62 + h(2) * 0.4;
    K.chunk([s * (half + 0.95 + h(1) * 0.95), 0.12, -0.9 + k * 1.02], [r, 0.42 + h(3) * 0.5, r * 0.95], crust(k, s, seed, 0.15 + h(4) * 0.6), { n: 8, seed: seed * 9 + k + s, turn: k, under: 0.3 });
  }
  return pieces(K, G);
}

/** A great talon of black glass that hooks in over the nest from the crater's foot, its edge alight. It hooks toward +z. */
export function buildTalon(seed, tall = 11) {
  const [K, G] = trio(seed);
  K.footHigh = 1.4;
  const at = (t) => [Math.sin(t * 2.4 + seed) * 0.3, Math.sin(t * 1.85) * tall * 0.97 - 0.2, (1 - Math.cos(t * 1.85)) * tall * 0.52];
  const m = 15;
  const sides = 8;
  // Flat-sided, with a keen edge to the front; struck, not turned: every flake left its own hollow.
  const cut = [1.2, 0.66, 0.7, 0.68, 0.95, 0.68, 0.7, 0.66];
  const r = (t, q) => {
    const j = Math.round((q / TAU) * sides) % sides;
    return (1.42 * (1 - t) ** 0.6 + 0.02) * cut[j] * (0.93 + hash3(j, Math.round(t * m), seed, 45) * 0.14);
  };
  K.of(SKIN.DARK);
  const grid = limb(K, along(at, m), r, (t, q, n, k, j) => {
    // Long flakes, each a face of its own.
    const face = [0.95, 0.55, 0.3, 0.12, 0.2, 0.36, 0.62, 1][j];
    return mix(mix(GLASS.lo, GLASS.hi, clamp(face * 0.8 + (hash3((k + j * 2) >> 2, j, seed, 46) - 0.5) * 0.3, 0, 1)), GLASS.tip, clamp(t * 2.4 - 1.95, 0, 0.5));
  }, { sides, up: [0, 0, 1], smooth: 0.12 });
  const spot = between(grid, m);
  // The edge of it, chipped, glowing from the root; and the cracks that feed it.
  ribbon(G, along((t) => spot(0, t * m), 16, 0, 0.55), along((t) => spot(0, t * m), 16, 0, 0.55).map((p, k) => sub(p, at((k / 16) * 0.55))), (t, k) => (0.085 + hash3(k, 1, seed, 48) * 0.05) * (1 - t) ** 0.6 + 0.004, (t, k) => heatOf(0.8 - t * 0.62 + (hash3(k, 2, seed, 48) - 0.5) * 0.2), { lift: 0.03 });
  for (let k = 0; k < 5; k++) {
    const path = Array.from({ length: 6 }, (_, q) => [(k % 2 ? 7.8 : 0.2) + (k % 2 ? -1 : 1) * q * (0.34 + hash3(k, 3, seed, 48) * 0.2), 0.6 + k * 1.5 + q * 0.32 + hash3(k, q, seed, 49) * 0.3]);
    vein(K, G, spot, path, (t) => 0.04 * (1 - t) + 0.003, (t) => heatOf(0.62 - t * 0.5), { side: -1, lip: null, lift: 0.03 });
  }
  // The rock it burst out of, and splinters struck from it.
  stonesRound(K, 1.12, 9, 0.66, [0x4c4246, 0x3a3236, 0x574c4e, 0x2c2628], seed, { at: [at(0)[0], -0.12, 0.05], tall: 1.05 });
  stonesRound(K, 2.25, 11, 0.4, [0x3a3236, 0x4c4246, 0x2c2628], seed + 7, { at: [at(0)[0], -0.06, 0.1], squash: 0.66, tall: 0.7, spread: 0.5 });
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed;
    K.of(SKIN.DARK).next().crystal([at(0)[0] + Math.cos(a) * 1.3, -0.1, 0.05 + Math.sin(a) * 1.15], [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.5], 0.6 + hash3(k, 4, seed, 48) * 0.8, 0.16, (t, s) => mix(s % 3 ? GLASS.lo : GLASS.mid, GLASS.hi, t * 0.7), { sides: 5, bands: 1, seed: seed * 3 + k, flat: 0.6, shoulder: 0.5, tip: GLASS.hi });
  }
  return pieces(K, G);
}

/** Volcanum's hoard, run together in the heat of him: a drift of coin gone to a slab, gold in runnels, crowns and blades caught in it. */
export function buildMoltenHoard(seed) {
  const [K, G] = trio(seed);
  const [nu, nv] = [20, 6];
  // Melted down, it lies in lobes, each a run of gold that set over the last.
  const at = (i, j) => {
    const k = ((i % nu) + nu) % nu;
    const a = (k / nu) * TAU;
    const t = 1 - j / nv;
    const r = t * (2.02 + Math.sin(a * 3 + seed) * 0.16 + (hash3(k, 1, seed, 60) - 0.5) * 0.2);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    return [x, j ? 1.24 * (1 - t) ** 0.8 * (0.8 + vnoise(x * 1.3 + 9, z * 1.3 + 9, seed) * 0.45) + (hash3(k, j, seed, 61) - 0.5) * 0.17 : -0.05, z];
  };
  const spot = between(at, nv);
  K.of(SKIN.BRASS);
  shell(K, nu, nv, at, null, { wrap: true, smooth: 0.85, paint: (i, j) => mix(0x7a4c0c, mix(GOLD.mid, GOLD.hi, 0.35), clamp(0.2 + hash3(i, j, seed, 62) * 0.75 + (j - 3) * 0.06, 0, 1)) });
  for (let k = 0; k < 6; k++) {
    const path = Array.from({ length: 12 }, (_, q) => [k * 3.4 + seed + Math.sin(q * 0.8 + k) * 0.5, 5.4 - q * (0.24 + hash3(k, 2, seed, 63) * 0.2)]);
    vein(K, G, spot, path, (t) => 0.03 + 0.06 * Math.sin(t * Math.PI) + 0.022 * Math.sin(t * 17 + k), (t, q) => mix(0xffe078, 0xff8a18, clamp(t + (hash3(q, k, seed, 63) - 0.5) * 0.3, 0, 1)), { lip: 0xa86a10, lift: 0.03 });
  }
  // Coin the heat has not reached yet, lying as it slid.
  for (let k = 0; k < 150; k++) {
    const i = hash3(k, 3, seed, 64) * nu;
    const j = 0.1 + hash3(k, 4, seed, 64) ** 1.5 * 5;
    const p = spot(i, j);
    const r = 0.07 + hash3(k, 5, seed, 64) * 0.03;
    coin(K, go(p, UP, 0.012), [Math.cos(i / nu * TAU) * 0.3 + hash3(k, 6, seed, 64) - 0.5, 1, Math.sin(i / nu * TAU) * 0.3 + hash3(k, 7, seed, 64) - 0.5], r, [GOLD.hi, GOLD.mid, 0xf0c040, 0xd8d4d0][k % 9 === 0 ? 3 : k % 3]);
  }
  for (let k = 0; k < 11; k++) {
    const p = spot(k * 1.9 + 0.7, 1 + hash3(k, 8, seed, 64) * 3.6);
    const c = [0xd23a3a, 0x3aa0d2, 0x4ac27a, 0xb05ad8][k % 4];
    K.of(SKIN.ICE).next().crystal(go(p, UP, -0.02), [hash3(k, 9, seed, 64) - 0.5, 1, hash3(k, 10, seed, 64) - 0.5], 0.17, 0.075, c, { sides: 6, bands: 1, shoulder: 0.5, neck: 0.95, seed: seed + k, tip: shade(c, 1.3) });
  }
  for (let k = 0; k < 6; k++) {
    const h = (n) => hash3(k, n, seed, 65);
    const p = spot(((k * 1.05 + h(1) * 0.5) / TAU) * nu, 2 + h(2) * 2.4);
    if (k % 3 === 0) {
      // A blade stood in it to the hilt.
      K.in([p[0], p[1] + 1.18, p[2]], { yaw: h(3) * 6, roll: Math.PI + (h(4) - 0.5) * 0.5 }, () => sword(K, { len: 1.6, wide: 0.16, blade: 0xc2c4d0, hilt: GOLD.mid, grip: 0x5a2430, gem: 0xd23a3a }));
    } else if (k % 3 === 1) {
      // A crown, its points still sharp.
      K.of(SKIN.BRASS).in([p[0], p[1] + 0.02, p[2]], { yaw: h(3) * 6, pitch: (h(4) - 0.5) * 0.7, roll: 0.24 }, () => {
        K.turn([0, 0, 0], 'y', [[0.3, 0], [0.31, 0.02, GOLD.hi], [0.3, 0.06, GOLD.mid], [0.31, 0.2, GOLD.mid], [0.325, 0.22, GOLD.hi]], { sides: 15 });
        K.turn([0, 0, 0], 'y', [[0.285, 0.22], [0.28, 0, 0x9a6a18]], { sides: 15, inside: false });
        for (let q = 0; q < 5; q++) {
          const a = (q / 5) * TAU;
          const e = (d, r, y) => polar(a + d, r, y);
          K.next();
          for (const s of [1, -1]) K.face([e(-0.4, 0.305, 0.2), e(0.4, 0.305, 0.2), e(0, 0.35, 0.52)], polar(a, s), s > 0 ? GOLD.hi : 0x9a6a18, { rims: [0, 1, 1] });
          K.of(SKIN.BRASS).orb(e(0, 0.35, 0.54), 0.035, GOLD.hi, { rows: 3, sides: 5 });
          K.of(SKIN.ICE).orb(e(0, 0.32, 0.12), [0.04, 0.05, 0.04], q % 2 ? 0x3aa0d2 : 0xe04444, { rows: 3, sides: 6 });
          K.of(SKIN.BRASS);
        }
      });
    } else {
      // A goblet on its side.
      K.of(SKIN.BRASS).in([p[0], p[1] + 0.13, p[2]], { yaw: h(3) * 6, roll: -1.4 }, () => K.turn([0, 0, 0], 'y', [[0.13, 0], [0.12, 0.03, GOLD.mid], [0.03, 0.07, GOLD.mid], [0.035, 0.2, GOLD.hi], [0.12, 0.27, GOLD.mid], [0.17, 0.4, GOLD.mid], [0.175, 0.47, GOLD.hi], [0.155, 0.47, GOLD.hi], [0.13, 0.36, 0x8c5a10], [0, 0.3, 0x6a3f0c]], { sides: 10 }));
    }
  }
  return pieces(K, G);
}

/** The edge of the great nest: charred trunks and dragon bone dragged into a wall, slag run between them. Its inside is to +z. */
export function buildNestWall(seed) {
  const [K, G] = trio(seed);
  K.footHigh = 0.9;
  K.of(SKIN.STONE);
  const [nu, nv] = [16, 7];
  const at = (i, j) => {
    const z = ((j / nv) * 2 - 1) * 1.3 - 0.03;
    const x = ((i / nu) * 2 - 1) * (2.98 - (Math.abs(z) / 1.3) ** 3 * 0.95);
    const d = Math.abs(z + 0.03) / 1.26 + Math.max(0, Math.abs(x) - 2.18) / 1.03 + (vnoise(x * 1.5 + 9, z * 1.5 + 9, seed) - 0.5) * 0.4;
    const edge = i === 0 || j === 0 || i === nu || j === nv;
    return [x + (hash3(i, j, seed, 54) - 0.5) * 0.2, edge ? -0.08 : Math.max(0, 1 - d) ** 0.85 * 1.2 + 0.03 + (hash3(i, j, seed, 58) - 0.4) * 0.16, z + (hash3(j, i, seed, 54) - 0.5) * 0.16];
  };
  shell(K, nu, nv, at, null, { smooth: 0.25, paint: (i, j, p) => crust(i, j, seed, 0.05 + p[1] * 0.45 + hash3(i, j, seed, 55) * 0.3) });
  const spot = between(at, nv);
  for (let k = 0; k < 7; k++) vein(K, G, spot, wander(seed * 3 + k, 1.6 + k * 2, k % 2 ? 0.4 : 6.6, 0.1, k % 2 ? 0.4 : -0.4, 7, 0.6), (t) => 0.06 * (1 - t) + 0.006, (t) => heatOf(0.8 - t * 0.6), { lift: 0.03 });
  for (let k = 0; k < 9; k++) {
    const h = (n) => hash3(k, n, seed, 56);
    const len = 2.4 + h(1) * 1.3;
    const x0 = -2.85 + h(2) * (5.7 - len);
    const yaw = (h(3) - 0.5) * 0.48;
    const [y, z] = [0.62 + h(4) * 0.72, (h(5) - 0.5) * 1.1 - yaw * len * 0.5];
    const [a, b] = [[x0, y - 0.12, z], [x0 + len, y + (h(6) - 0.4) * 0.35, z + yaw * len]];
    if (k % 3 === 2) longBone(K.of(SKIN.BONE), a, b, 0.17, { bone: BURNT, seed: seed + k, sides: 7 });
    else burntTrunk(K, G, a, b, 0.19 + h(7) * 0.11, seed * 11 + k);
  }
  // Splinters and horns that stand out of it, leaning away from the nest.
  for (let k = 0; k < 7; k++) {
    const h = (n) => hash3(k, n, seed, 57);
    const x = -2.4 + (k + h(1) * 0.7) * 0.72;
    const tall = 0.95 + h(2) * 0.75;
    const lean = (h(3) - 0.5) * 0.7;
    const p = [x, 0.72, 0.05 - h(4) * 0.3];
    if (k % 2) limb(K.of(SKIN.BONE), along((t) => [p[0] + lean * tall * t, p[1] + tall * Math.sin(t * 1.45), p[2] - tall * 0.62 * t * t], 6), (t) => 0.17 * (1 - t) ** 0.7 + 0.005, null, { sides: 6, paint: (t, q, i) => shade(mix(BURNT.lo, BURNT.hi, t * 0.9), i % 2 ? 1 : 0.86) });
    else K.of(SKIN.ROUGH, UP).next().crystal(p, [lean, 1, -0.42], tall, 0.13, (t, s) => mix(0x1c1512, 0x5a4438, t * 0.6 + (s % 2) * 0.2), { sides: 5, bands: 2, shoulder: 0.5, neck: 0.7, seed: seed + k, flat: 0.6 });
  }
  return pieces(K, G);
}

/** A trunk the fire has been through, from a to b: burnt to blocks along its grain, alight in the splits, broken off ragged at its ends. */
function burntTrunk(K, G, a, b, r, seed) {
  const d = unit(sub(b, a));
  const at = (t) => go(go(a, sub(b, a), t), UP, Math.sin(t * Math.PI) * r * 0.5);
  const m = 7;
  K.of(SKIN.ROUGH, d);
  const grid = limb(K, along(at, m), (t, q) => r * (1.06 - t * 0.2) * (0.9 + hash3(Math.round(q * 3), 1, seed, 50) * 0.18 + (hash3(Math.round(q * 3), Math.round(t * m), seed, 50) - 0.5) * 0.06), null, {
    sides: 8, smooth: 0.45,
    paint: (t, q, k, j) => mix(mix(0x1c1614, 0x54402f, hash3(j, 1, seed, 51) * 0.7 + hash3(k, j, seed, 51) * 0.3), 0x8c8480, Math.max(0, Math.cos(q) - 0.55) * hash3(j, k, seed, 52) * 1.4),
  });
  for (const [k, s] of [[0, -1], [m, 1]]) {
    // Its end: charred round, with the heartwood standing out in splinters.
    const c = at(k / m);
    const ring = Array.from({ length: 8 }, (_, j) => grid(j, k));
    K.of(SKIN.END).face(ring, go([0, 0, 0], d, s), 0x2a1d18);
    for (let q = 0; q < 3; q++) {
      const p = lerp3(c, ring[(q * 3 + seed) % 8], 0.5);
      K.of(SKIN.ROUGH, d).next().crystal(p, go([(hash3(q, 1, seed, 53) - 0.5) * 0.5, 0.1, (hash3(q, 2, seed, 53) - 0.5) * 0.5], d, s), r * (0.7 + hash3(q, 3, seed, 53)), r * 0.3, 0x3a2a22, { sides: 4, bands: 1, shoulder: 0.3, seed: seed + q, flat: 0.5 });
    }
  }
  const spot = between(grid, m);
  for (let k = 0; k < 3; k++) {
    const j = (hash3(k, 4, seed, 53) - 0.5) * 3.4;
    const i = 0.6 + k * 2 + hash3(k, 5, seed, 53);
    vein(K, G, spot, wander(seed + k, j, i, 0, 0.32, 5, 0.12), (t) => 0.035 * Math.sin(Math.PI * clamp(t, 0.05, 0.97)) + 0.003, (t) => heatOf(0.3 + Math.sin(t * Math.PI) * 0.45), { side: -1, lift: 0.02, lip: 0x120c0a });
  }
}

/** A coin lying at `p`, tipped toward `n`. */
function coin(K, p, n, r, color) {
  K.next();
  const f = unit(n);
  const u = unit(cross(f, Math.abs(f[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]));
  const v = cross(f, u);
  const ring = (d) => Array.from({ length: 7 }, (_, k) => go(go(go(p, u, Math.cos((k / 7) * TAU) * r), v, Math.sin((k / 7) * TAU) * r), f, d));
  const [a, b] = [ring(0), ring(r * 0.24)];
  K.face(b, f, color, { rims: Array(7).fill(1) });
  for (let k = 0; k < 7; k++) K.face([a[k], a[(k + 1) % 7], b[(k + 1) % 7], b[k]], sub(a[k], p), shade(color, 0.78));
}

const PLATE = [0x4a4850, 0x3c3a42, 0x5a5862];
/** A knight's helm burnt black, its brow at y 0: a ridged skull, a slit for the eyes, breaths punched under it. `lit` puts two coals in the slit. */
function helm(K, G, lit) {
  K.of(SKIN.IRON);
  K.turn([0, 0, 0], 'y', [[0.17, -0.3], [0.19, -0.27, PLATE[2]], [0.195, -0.06, PLATE[0]], [0.2, 0.0, PLATE[1]], [0.19, 0.09, PLATE[0]], [0.13, 0.19, PLATE[0]], [0, 0.24, PLATE[2]]], { sides: 12, squash: 1.12 });
  // The visor drawn to an edge down the front.
  const v = (x, y, z) => [x, y, z];
  for (const s of [-1, 1]) {
    K.next().face([v(0, -0.06, 0.3), v(s * 0.2, -0.05, 0.1), v(s * 0.185, -0.26, 0.09), v(0, -0.3, 0.27)], [s * 0.7, 0, 1], PLATE[2], { rims: [1, 1, 1, 0] });
    K.next().face([v(0, 0.1, 0.26), v(s * 0.2, 0.08, 0.1), v(s * 0.202, 0.0, 0.1), v(0, 0.0, 0.29)], [s * 0.7, 0.2, 1], PLATE[0], { rims: [1, 1, 1, 0] });
    K.face([v(0, 0, 0.255), v(s * 0.19, 0, 0.085), v(s * 0.19, -0.06, 0.085), v(0, -0.06, 0.255)], [s * 0.7, 0, 1], 0x0c0808, { stuff: SKIN.DARK });
    if (lit) G.face([v(s * 0.035, -0.012, 0.236), v(s * 0.1, -0.008, 0.178), v(s * 0.1, -0.046, 0.178), v(s * 0.035, -0.046, 0.236)], [s * 0.7, 0, 1], FIRE);
    for (let k = 0; k < 3; k++) {
      const [x, y] = [s * (0.05 + k * 0.04), -0.15 - (k % 2) * 0.05];
      const z = 0.292 - Math.abs(x) * 0.95 + (y + 0.06) * 0.1;
      K.face([v(x - 0.009, y, z), v(x + 0.009, y, z), v(x + 0.009, y - 0.03, z), v(x - 0.009, y - 0.03, z)].map((p) => [p[0], p[1], p[2] + 0.012 * 1]), [s * 0.7, 0, 1], 0x0c0808, { stuff: SKIN.DARK });
    }
  }
  K.bar([0, 0.09, 0.265], [0, 0.245, 0.02], 0.03, 0.03, PLATE[2], { up: [0, 1, 1] });
  K.bar([0, 0.245, 0.03], [0, 0.06, -0.21], 0.03, 0.03, PLATE[2], { up: [0, 1, -1] });
}

/** The dragon that held the crater before Volcanum: its ribs, on their backs in the ash. */
export function buildDragonRibs(seed) {
  const [K, G] = trio(seed);
  carcass(K, seed, BURNT);
  for (let k = 0; k < 7; k++) {
    const [x, z] = [-4.2 + k * 1.35, (hash3(k, 1, 2, seed) - 0.5) * 3.2];
    pillow(K, [x, -0.05, z], hash3(k, 5, 2, seed) * TAU, 1.5 + hash3(k, 6, 2, seed) * 0.7, 0.62, 0.3, [crust(k, 1, seed, 0.1), crust(k, 2, seed, 0.7)], { seed: seed + k, ropes: 5, sides: 6 });
  }
  // Fire that has found a way up between the bones.
  for (let k = 0; k < 5; k++) {
    const p = [-3.7 + k * 1.75, 0, (hash3(k, 3, 2, seed) - 0.5) * 2.7];
    for (let q = 0; q < 3; q++) G.next().crystal(go(p, [q - 1, 0, (q % 2) - 0.5], 0.11), [(q - 1) * 0.3, 1, (q % 2) * 0.3], 0.26 + hash3(k, q, 4, seed) * 0.55, 0.07, (t, s) => mix(s % 2 ? DEEP : FIRE, HI, t), { sides: 5, bands: 2, seed: k * 3 + q, tip: WHITE });
  }
  return pieces(K, G);
}
