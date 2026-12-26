import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { DARK } from '../data/darksycle.js';
import { vnoise } from '../data/denPlans.js';
import { SKIN, pieces } from './joinery.js';
import { trio } from './dwarfKit.js';
import { carve } from './carveKit.js';
import { longBone, skull } from './boneKit.js';
import { boneShade, carcass, fang } from './dragonBones.js';
import { lantern, shield, sword } from './furnish.js';
import { egg, melt, rod } from './tideKit.js';
import { TAU, UP, along, bedded, between, blobby, cross, go, lerp3, limb, polar, ribbon, shell, shoulder, stonesRound, sub, unit, vein, wander } from './formKit.js';

/**
 * What stands in the Darksycle Den (src/world/darksycleDen.js): dusk crystal, the scythe blades and horns the dragon has
 * shed, gloamcaps, the bones of an older dragon, the stone that holds the roof. Metres, y up; shaped by seed alone, so every
 * piece is the same on every screen.
 */

const ROCK = [0x2b2440, 0x4a3f66, 0x6a5c8a, 0x887ba8];
const DUSK = [0x2c1058, 0x6a30c4, 0xb070ff, 0xf6e4ff];
const COLD = [0x142a68, 0x3a6ede, 0x8cc4ff, 0xeefaff];
const BONE = { lo: 0x7d7392, mid: 0xb3a9c4, hi: 0xe6dff0, pit: 0x1a1426 };
const CAP = { deep: 0x3c1a78, lo: 0x6432b0, hi: 0xb078f4, pale: 0xe2c8ff, gill: 0x34cfc4, gillHi: 0xb4fff0, stem: 0xc4bad8, stemLo: 0x7e7298 };
const MOSS = [0x24504e, 0x2f6b66, 0x3a7f78];

const luck = (seed, salt) => (a, b = 0) => hash3(a, b, seed, salt);
/** A tone from a list of four, dark to light. */
const ramp = (P, t) => {
  const v = clamp(t, 0, 0.9999) * (P.length - 1);
  return mix(P[Math.floor(v)], P[Math.floor(v) + 1], v % 1);
};
const rock = (t) => ramp(ROCK, t);
const rubble = [rock(0.3), rock(0.5), rock(0.68), rock(0.16)];

/* ------------------------------------------------------------ crystal ------------------------------------------------------------ */

/** One spear of dusk crystal from p along d, dark at its root and near white at its point, a light caught along two edges. */
function spear(K, G, p, d, len, r, P, seed, lit = true) {
  const f = unit(d);
  K.of(SKIN.ICE).next().crystal(p, f, len, r, (t) => ramp(P, 0.03 + t ** 1.35 * 0.86), { sides: 6, bands: 3, seed, shoulder: 0.74, neck: 0.94, foot: 0.78 });
  if (!lit) return;
  const u = unit(cross(f, [0, 0, 1]));
  for (const q of [0.4, 2.7]) {
    const e = go(go([0, 0, 0], u, Math.cos(q + seed)), cross(f, u), Math.sin(q + seed));
    G.line([go(go(p, f, len * 0.12), e, r * 0.88), go(go(p, f, len * 0.7), e, r * 0.97)], (t) => 0.02 * (1 - t * 0.5), (t) => mix(P[1], P[3], t), { sides: 3, ends: false });
  }
}

/**
 * A cluster of dusk crystal: leaning six-sided spears out of split rock, `n` great ones, the highest `tall` (in tenths of a
 * metre). `cold` turns it the blue of the dragon's own horns.
 */
export function buildDuskCluster(seed, { cold = false, n = 6, tall = 27 } = {}) {
  const [K, G] = trio(seed);
  const s = luck(seed, 850);
  const P = cold ? COLD : DUSK;
  K.of(SKIN.STONE).mound(0, 0, 0.82, 0.2, [rock(0.3), rock(0.5), rock(0.2)], { seed, rings: 3, sides: 12, shape: (t) => 1 - t ** 1.9 });
  stonesRound(K, 0.8, 9, 0.24, rubble, seed, { tall: 0.7, spread: 0.2 });
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + (s(k, 1) - 0.5) * 0.8;
    const lean = k ? 0.26 + s(k, 3) * 0.34 : 0.07;
    const len = (k ? 0.34 + s(k, 4) * 0.36 : 1) * tall * 0.108;
    const d = [Math.cos(a) * lean, 1, Math.sin(a) * lean];
    const p = polar(a, k ? 0.26 + s(k, 2) * 0.3 : 0.05, 0.06);
    spear(K, G, p, d, len, 0.12 + len * 0.074, P, seed * 7 + k);
    // Its young, grown from the same root.
    if (k < 5) spear(K, G, go(p, [Math.cos(a + 0.9), 0, Math.sin(a + 0.9)], 0.2), [Math.cos(a + 0.5) * 0.7, 1, Math.sin(a + 0.5) * 0.7], 0.3 + s(k, 6) * 0.26, 0.07, P, seed * 11 + k, false);
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ what the dragon has shed ------------------------------------------------------------ */

/**
 * A scythe blade shed from the dragon's wing, driven into the ground: a crescent with a scaled spine, flats ground hollow
 * toward an edge that is nicked where it struck, and dusk still burning in the groove along it.
 */
export function buildShedBlade(seed) {
  const [K, G] = trio(seed);
  const s = luck(seed, 851);
  // The crescent lies between two circles: the edge on the outer one, the spine on the inner.
  const O = [-2.21, 2.04, 2.975];
  const I = [-3.145, 1.785, 2.85];
  const back = (q) => {
    const [dx, dy] = [O[0] - I[0], O[1] - I[1]];
    const b = dx * Math.cos(q) + dy * Math.sin(q);
    return -b + Math.sqrt(Math.max(0, b * b - (dx * dx + dy * dy) + I[2] ** 2));
  };
  const from = -0.8;
  const to = 1.76;
  const rows = 30;
  // Across it: [how far from the spine to the edge, how thick there].
  const SEC = [[0, 0.07], [0.07, 0.15], [0.2, 0.16], [0.27, 0.105], [0.36, 0.1], [0.42, 0.115], [0.72, 0.06], [1, 0.004]];
  const m = SEC.length;
  const place = (t, side, v, thick) => {
    const q = from + (to - from) * t ** 0.94;
    const r1 = O[2];
    const r0 = back(q) + (r1 - back(q)) * t ** 4;
    const nick = v > 0.9 && s(Math.round(t * rows), 1) > 0.8 && t < 0.93 ? 0.03 + s(Math.round(t * rows), 2) * 0.12 : 0;
    const r = r0 + (r1 - r0) * Math.min(v, 1 - nick);
    const slim = Math.min(1, (r1 - r0) / 0.6 + 0.12);
    return [O[0] + Math.cos(q) * r, O[1] + Math.sin(q) * r, side * thick * slim];
  };
  const tone = (v, j) => (v < 0.24 ? shade(j % 2 ? DARK.scaleHi : DARK.scale, 0.9 + s(j, 4) * 0.3) : v < 0.4 ? DARK.scaleLo : v > 0.95 ? DARK.edge : shade(mix(DARK.bladeDark, DARK.blade, (v - 0.4) * 1.7), 0.94 + s(j, 5) * 0.1));
  K.of(SKIN.BONE);
  for (const e of [1, -1]) shell(K, m - 1, rows, (i, j) => place(j / rows, e, SEC[i][0], SEC[i][1]), null, { side: -e, smooth: 0.35, stuff: SKIN.BONE, paint: (i, j) => tone(SEC[i][0], j) });
  // The back of the spine, and the plates that stand off it.
  shell(K, 1, rows, (i, j) => place(j / rows, i ? 1 : -1, 0, 0.07), (i, j) => shade(DARK.scaleLo, 0.9 + (j % 2) * 0.4), { side: -1, smooth: 0, stuff: SKIN.BONE });
  for (let k = 0; k < 9; k++) {
    const t = 0.12 + k * 0.088;
    const p = place(t, 0, 0.02, 0);
    const f = unit(sub(place(t + 0.03, 0, 0, 0), place(t, 0, 0, 0)));
    fang(K, p, go(go([0, 0, 0], [-f[1], f[0], 0], 0.2 + Math.sin(k) * 0.03), f, 0.2), 0.085, { lo: DARK.scaleLo, mid: DARK.scale, hi: DARK.scaleHi, pit: 0x0a0814 }, { rings: 2, sides: 5, seed: seed + k, root: 0.3 });
  }
  // The light in the groove, broken into strokes.
  for (const e of [1, -1]) for (let k = 0; k < 8; k++) {
    const pts = along((t) => place(t, e, 0.315, 0.106), 4, 0.1 + k * 0.1, 0.18 + k * 0.1);
    ribbon(G, pts, pts.map(() => [0, 0, e]), (t) => 0.03 * Math.sin(Math.PI * clamp(t, 0.08, 0.92)), mix(DARK.glow, DARK.glowHi, k % 2 ? 0.7 : 0.15), { lift: 0.006 });
  }
  K.of(SKIN.STONE).mound(-0.45, 0, 0.72, 0.2, [rock(0.3), rock(0.5), rock(0.2)], { seed, rings: 3, sides: 11, shape: (t) => 1 - t ** 1.7 });
  stonesRound(K, 0.62, 8, 0.3, rubble, seed, { at: [-0.45, 0, 0], squash: 0.72, tall: 0.9, spread: 0.24 });
  return pieces(K, G);
}

/**
 * Two great horns set either side of the way and meeting over it, ringed like a ram's: a pale ridge along the outside, dark
 * flanks, dusk alight in the furrow under them. Built for a way `2 * half` metres wide.
 */
export function buildHornArch(half, seed = 1) {
  const [K, G] = trio(seed);
  const rows = 46;
  const sides = 10;
  for (const e of [-1, 1]) {
    const at = (t) => {
      const a = t * Math.PI * 0.56;
      return [e * (Math.cos(a) * half * 1.02 - Math.max(0, t - 0.8) * 0.6), Math.sin(a) * 7.72 + (e > 0 ? 0.2 : 0) * t - 0.2, Math.sin(t * Math.PI) * 0.24 * e];
    };
    const thick = (t) => 0.98 * (1 - t) ** 0.72 + 0.1;
    // (The way out is told from the middle of the arch, so the ridge keeps to the outside all the way round.)
    const spot = (j, k) => {
      const t = Math.min(1, ((k >> 1) * 2 + (k % 2 ? 1.7 : 0.2)) / rows);
      const p = at(t);
      const f = unit(sub(at(Math.min(1, t + 0.01)), at(Math.max(0, t - 0.01))));
      const out = unit([f[1] * e, -f[0] * e, 0]);
      const q = (j / sides) * TAU;
      const c = Math.cos(q);
      const r = thick(t) * (k % 2 ? 0.86 : 1.06) * (c > 0.9 ? 1.16 : c < -0.9 ? 0.76 : 1);
      return go(go(p, out, c * r), [0, 0, 1], Math.sin(q) * r);
    };
    K.of(SKIN.BONE);
    shell(K, sides, rows, spot, null, {
      wrap: true, side: e, smooth: 0.45, stuff: SKIN.BONE,
      paint: (j, k) => {
        const t = k / rows;
        const c = Math.cos((j / sides) * TAU);
        const flank = mix(DARK.scale, DARK.scaleHi, clamp(0.35 + t * 0.9 + c * 0.3, 0, 1));
        return shade(mix(flank, DARK.blade, Math.max(clamp((c - 0.45) * 2.4, 0, 1), clamp((t - 0.7) / 0.28, 0, 1))), (k % 2 ? 0.66 : 1.08) * (0.92 + hash3(j, k, seed, 852) * 0.16));
      },
    });
    // The furrow under it: a stroke of light to each ring, some gone out.
    for (let k = 2; k < rows - 5; k += 2) {
      if (hash3(k, e, seed, 853) < 0.24) continue;
      const [a, b] = [spot(sides / 2, k), spot(sides / 2, k + 1)];
        ribbon(G, [lerp3(a, b, 0.06), lerp3(a, b, 0.5), lerp3(a, b, 0.98)], [0, 1, 2].map(() => go([0, 0, 0], sub(at((k + 1) / rows), a), -1)), (t) => (0.1 * (1 - k / rows) + 0.035) * Math.sin(Math.PI * clamp(t, 0.12, 0.88)), k % 3 ? DARK.glow : DARK.glowHi, { lift: 0.02 });
    }
    stonesRound(K, 0.98, 8, 0.62, rubble, seed * 3 + e, { at: [e * half * 1.02, -0.1, 0], tall: 1.05, spread: 0.2, squash: 0.9 });
    stonesRound(K, 1.42, 6, 0.24, rubble, seed * 5 + e, { at: [e * half * 1.02, 0, 0], tall: 0.7, spread: 0.2, squash: 0.76 });
  }
  return pieces(K, G);
}

/** Four gouges raked through stone by one claw, tapering out at both ends, their lips burst up, dusk caught in the deepest of them. Lies flat, facing up. */
export function buildClawMarks(seed) {
  const [K, G] = trio(seed);
  const s = luck(seed, 854);
  for (let k = 0; k < 4; k++) {
    const len = (30 + s(k, 1) * 24 - Math.abs(k - 1.4) * 4) * 0.062;
    const x0 = -1.65 + Math.abs(k - 1.5) * 0.18;
    const mid = (t) => [x0 + t * len, 0, -0.66 + k * 0.4 + Math.sin(t * 1.9 + seed) * 0.21];
    const w = (t) => 0.012 + Math.sin(clamp(t, 0, 1) ** 0.7 * Math.PI) * 0.1;
    const n = 12;
    // Across it: [out from its middle, up, tone]: a burst lip, the cut, its dark floor.
    const X = [[-1.7, 0, 0.4], [-1.05, 0.034, 0.72], [-0.7, 0.012, 0.1], [0.7, 0.012, 0.1], [1.05, 0.034, 0.6], [1.7, 0, 0.36]];
    K.of(SKIN.STONE);
    shell(K, n, 5, (i, j) => {
      const t = i / n;
      const torn = Math.abs(X[j][0]) > 1 ? 0.82 + hash3(i, j + k * 7, seed, 855) * 0.42 : 1;
      const p = mid(t);
      return [p[0], X[j][1] * Math.sin(Math.PI * clamp(t, 0.03, 0.97)) ** 0.5 * torn + 0.002, p[2] + X[j][0] * w(t) * torn];
    }, null, { side: 1, smooth: 0.2, stuff: SKIN.STONE, paint: (i, j) => (X[j][2] < 0.2 ? 0x1e1732 : shade(rock(X[j][2]), 0.88 + hash3(i, j, seed + k, 856) * 0.24)) });
    for (let q = 0; q < 3; q++) if (s(k, q + 5) > 0.24) {
      const [a, b] = [0.2 + q * 0.2, 0.36 + q * 0.2];
      const pts = along(mid, 3, a, b).map(([x, , z]) => [x, 0.018, z]);
      ribbon(G, pts, pts.map(() => UP), (t) => 0.026 * Math.sin(Math.PI * clamp(t, 0.1, 0.9)), q === 1 ? DARK.glow : 0x6a30b4, { lift: 0.002 });
    }
  }
  return pieces(K, G);
}

/** A scaled egg standing on p, `r` thick and `h` high: overlapping plates, darker at their roots. `hot` lights the seams between some. */
function duskEgg(K, G, p, r, h, tones, seed, hot) {
  const [nu, nv] = [14, 17];
  const at = (i, j) => {
    // (Each plate's lip laps the row above it, the rows set by turns.)
    const row = (j >> 1) + (j % 2 ? 0.98 : 0.02) + (i % 2 ? 0.24 : -0.24) * (j > 0 && j < nv ? 1 : 0);
    const a = clamp(row / ((nv + 1) / 2), 0, 1) * Math.PI;
    const w = j === 0 || j === nv ? 0 : Math.sin(a) ** 0.92 * (1 + Math.cos(a) * 0.17) * (j % 2 ? 0.955 : 1.05);
    const q = (i / nu) * TAU;
    return [p[0] + Math.cos(q) * r * w, p[1] + h * (0.5 - Math.cos(a) * 0.5), p[2] + Math.sin(q) * r * w];
  };
  K.of(SKIN.BONE);
  shell(K, nu, nv, at, null, { wrap: true, side: 1, smooth: 0.3, stuff: SKIN.BONE, paint: (i, j) => shade(mix(tones[0], tones[1], clamp((j / nv) * 1.1 - 0.1, 0, 1)), (j % 2 ? 1.2 : 0.7) * (0.94 + hash3(i >> 1, j >> 1, seed, 857) * 0.12)) });
  if (hot) for (let k = 0; k < 4; k++) vein(K, G, between(at, nv), wander(seed * 7 + k, k * 3.5 + 0.5, 3.6 + (k % 2), k % 2 ? 0.4 : -0.35, 1.9, 5, 0.5), (t) => 0.03 * Math.sin(Math.PI * clamp(t, 0.08, 0.95)) + 0.003, (t) => mix(0xff7ad0, 0xffe4f6, t), { lip: 0x1c1030, lift: 0.018 });
}

/** The dragon's clutch: scaled eggs bedded in a ring of splinters, shed plate and bone, warm light in the seams of one. */
export function buildDuskEggs(seed = 1) {
  const [K, G] = trio(seed);
  const s = luck(seed, 858);
  K.of(SKIN.EARTH).mound(0, 0, 1.36, 0.16, [0x2c2540, 0x3a3052, 0x221c34], { seed, rings: 4, sides: 14, shape: (t) => (t < 0.6 ? 0.3 + t : 1.9 - t * 1.75) });
  // Splinters laid round and round, each over the last.
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * TAU + (s(k, 1) - 0.5) * 0.24;
    const r = 1.0 + s(k, 2) * 0.36;
    const b = a + 1.42 + (s(k, 3) - 0.5) * 0.7;
    const p = polar(a, r, 0.07 + s(k, 4) * 0.16);
    const d = [Math.cos(b), 0.1 + s(k, 5) * 0.36, Math.sin(b)];
    const l = 0.5 + s(k, 6) * 0.42;
    if (k % 5 === 1) K.of(SKIN.BONE).tube([p, go(p, d, l * 0.5), go(go(p, d, l), UP, 0.05)], (t) => 0.045 - t * 0.02, (t, up) => mix(BONE.lo, BONE.hi, up * 0.5 + 0.5), { sides: 5, seed: k });
    else if (k % 5 === 3) {
      // A plate of its own hide.
      const u = unit(cross(d, UP));
      const n = unit(go(cross(u, unit(d)), u, 0.3));
      const f = unit(d);
      K.of(SKIN.BONE);
      shell(K, 4, 4, (i, j) => {
        const [x, y] = [i / 2 - 1, j / 4];
        const w = 0.17 * Math.sin(Math.PI * clamp(0.14 + y * 0.82, 0, 1));
        return go(go(go(p, f, y * 0.46), u, x * w), n, 0.07 - x * x * 0.05 - (y - 0.4) ** 2 * 0.12);
      }, (i, j) => mix(DARK.scale, DARK.trim, j * 0.2 + s(k, i) * 0.2), { side: cross(u, f)[1] * n[1] > 0 ? 1 : -1, smooth: 0.5, stuff: SKIN.BONE });
    } else limb(K.of(SKIN.ROUGH), [p, go(p, d, l * 0.5), go(go(p, d, l), UP, 0.06)], (t) => 0.05 * (1 - t * 0.8), (t, q) => shade(k % 2 ? 0x4a3d66 : DARK.bladeDark, 0.8 + Math.cos(q) * 0.2), { sides: 5, capA: 0x2c2440, smooth: 0.2 });
  }
  const eggs = [[-0.38, -0.21, 0.46, [DARK.scale, 0xb090f0], true], [0.41, -0.13, 0.43, [0x20305e, 0x78b0ff], false], [0.03, 0.44, 0.4, [DARK.scaleLo, 0x9a88dc], false]];
  eggs.forEach(([x, z, r, tones, hot], k) => duskEgg(K, G, [x, 0.02, z], r, r * 2.86, tones, seed * 3 + k, hot));
  return pieces(K, G);
}

/* ------------------------------------------------------------ gloamcaps ------------------------------------------------------------ */

/** One gloamcap at p: a stem that bends to `lean`, a cap `r` across its half with a rolled rim, gills alight under it. */
function gloamcap(K, G, p, h, r, thick, lean, seed, great) {
  const at = (t) => [p[0] + Math.sin(t * 1.5) * lean[0], p[1] + t * h, p[2] + Math.sin(t * 1.5) * lean[1]];
  const s = luck(seed, 859);
  K.of(SKIN.LEAF);
  limb(K, along(at, great ? 8 : 4), (t, q) => thick * (1.4 - t * 0.62 + Math.max(0, 0.12 - t) * 3.2) * (great && Math.round(q * 4) % 2 ? 0.94 : 1.04), null, { sides: great ? 9 : 6, smooth: 0.7, stuff: SKIN.LEAF, paint: (t, q, k, j) => shade(mix(CAP.stemLo, CAP.stem, clamp(t * 1.3 + 0.15, 0, 1)), j % 2 ? 0.88 : 1.04) });
  const c = at(1);
  const f = unit([sub(at(1), at(0.86))[0] * 0.8, 1 * h * 0.14, sub(at(1), at(0.86))[2] * 0.8]);
  K.in(c, { pitch: Math.atan2(f[2], f[1]), roll: -Math.atan2(f[0], f[1]) }, () => {
    const nu = great ? 18 : 11;
    // The dome from the rim over to its middle, its rim waved and rolled under.
    const D = great ? [[0.86, -0.1], [0.99, -0.085], [1.0, 0.0], [0.92, 0.17], [0.74, 0.35], [0.5, 0.49], [0.24, 0.57], [0, 0.59]] : [[0.84, -0.1], [1, -0.05], [0.93, 0.2], [0.62, 0.45], [0.26, 0.58], [0, 0.6]];
    const dome = (i, j) => {
      const q = (i / nu) * TAU;
      const wave = 1 + Math.sin(q * 3 + seed) * 0.035 + (hash3(i, 2, seed, 860) - 0.5) * 0.04;
      return [Math.cos(q) * r * D[j][0] * wave, r * D[j][1] + (j < 3 ? Math.sin(q * 3 + seed * 2) * r * 0.035 : 0), Math.sin(q) * r * D[j][0] * wave];
    };
    shell(K, nu, D.length - 1, dome, null, { wrap: true, side: 1, smooth: 0.75, stuff: SKIN.LEATHER, paint: (i, j) => (j < 2 ? CAP.pale : shade(mix(CAP.hi, CAP.lo, clamp((j - 1) / (D.length - 3), 0, 1)), (i % 2 ? 0.9 : 1.06) * (0.94 + hash3(i, j, seed, 861) * 0.12))) });
    // Freckles, alight.
    G.in(c, { pitch: Math.atan2(f[2], f[1]), roll: -Math.atan2(f[0], f[1]) }, () => {
      // The rim, lit all the way round.
      shell(G, nu, 1, (i, j) => go([0, 0, 0], dome(i, 1), 1 + (j ? 0.012 : -0.02)).map((v, q) => (q === 1 ? v + (j ? r * 0.03 : -r * 0.055) : v)), (i) => (i % 3 ? CAP.gill : CAP.gillHi), { wrap: true, side: 1, smooth: 0, stuff: SKIN.BARE });
      const spot = between(dome, D.length - 1);
      for (let k = 0; k < (great ? 13 : 4); k++) {
        const [i, j] = [(k * 5.3 + s(k, 1) * 2) % nu, 2.4 + s(k, 2) * (D.length - 4.4)];
        const o = spot(i, j);
        const n = unit([o[0], r * 0.42 + Math.max(0, o[1]) * 0.7, o[2]]);
        G.disc(go(o, n, 0.012), n, r * (0.05 + s(k, 3) * 0.05), s(k, 4) > 0.5 ? 0xf4e2ff : 0xd4a8ff, { sides: 5 });
      }
      // The gills: fins of light by turns with dark between, and the lit ring they end in.
      const m = great ? 22 : 11;
      for (let k = 0; k < m; k++) {
        const [a, b] = [(k / m) * TAU, ((k + 1) / m) * TAU];
        const [r0, r1] = [thick * 0.9, r * 0.87];
        G.face([[Math.cos(a) * r0, -r * 0.02, Math.sin(a) * r0], [Math.cos(a) * r1, -r * 0.1, Math.sin(a) * r1], [Math.cos(b) * r1, -r * 0.1, Math.sin(b) * r1], [Math.cos(b) * r0, -r * 0.02, Math.sin(b) * r0]], [0, -1, 0], k % 2 ? CAP.gill : CAP.gillHi);
      }
    });
    if (great) {
      // The torn skirt on its stem.
      const y = -h * 0.36;
      shell(K, 10, 2, (i, j) => {
        const q = (i / 10) * TAU;
        const o = thick * (0.95 + j * 0.85) + (j === 2 ? hash3(i, 3, seed, 862) * 0.05 : 0);
        return [Math.cos(q) * o - lean[0] * 0.2, y - j * 0.09 - (j === 2 ? hash3(i, 4, seed, 862) * 0.13 : 0), Math.sin(q) * o - lean[1] * 0.2];
      }, (i, j) => shade(CAP.stem, 1.05 - j * 0.12), { wrap: true, side: -1, smooth: 0.5, stuff: SKIN.LEAF });
    }
  });
}

/** Gloamcaps: pale stems with a torn skirt, broad violet caps freckled with light, and gills that glow sea-green. */
export function buildGloamcaps(seed, big = true) {
  const [K, G] = trio(seed);
  const s = luck(seed, 863);
  const R = big ? 1.1 : 0.82;
  K.of(SKIN.EARTH).mound(0, 0, R, 0.16, MOSS, { seed, rings: 3, sides: 12, shape: (t) => 1 - t ** 1.8 });
  const n = big ? 5 : 4;
  for (let k = 0; k < n; k++) {
    const main = big && k === 0;
    const a = k * 2.4 + s(k, 1) * 0.7 + seed;
    const o = main ? 0.08 : 0.5 + s(k, 2) * (big ? 0.42 : 0.2);
    const h = main ? 2.45 : big ? 0.55 + s(k, 3) * 0.85 : 0.42 + s(k, 3) * 0.6;
    const r = main ? 1.04 : 0.24 + h * 0.24;
    gloamcap(K, G, polar(a, main ? 0.1 : o, 0.06), h, r, main ? 0.2 : 0.05 + h * 0.045, [Math.cos(a) * (main ? 0.18 : 0.12 + s(k, 4) * 0.14), Math.sin(a) * (main ? 0.18 : 0.12 + s(k, 5) * 0.14)], seed * 9 + k, main);
  }
  // Buttons just come up.
  for (let k = 0; k < 5; k++) {
    const p = polar(k * 1.7 + seed * 2, R * (0.45 + s(k, 6) * 0.36), 0.04);
    const h = 0.1 + s(k, 7) * 0.12;
    K.of(SKIN.LEAF).turn(p, 'y', [[0.03, 0, CAP.stem], [0.024, h, CAP.stem], [0.065, h + 0.01, CAP.hi], [0.05, h + 0.05, CAP.lo], [0, h + 0.075, CAP.lo]], { sides: 6 });
  }
  stonesRound(K, R * 0.94, 6, 0.16, rubble, seed, { tall: 0.6, spread: 0.16 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the older dragon ------------------------------------------------------------ */

/** The ribs and spine of an older dragon, half sunk in the cave floor, lying along x with its neck toward +x; dusk has grown up between them. */
export function buildDragonRibs(seed = 1) {
  const [K, G] = trio(seed);
  carcass(K, seed, { ...BONE, pit: 0x6a5e7e });
  K.of(SKIN.STONE);
  for (let k = 0; k < 6; k++) K.mound(-4.2 + k * 1.65, (hash3(k, 1, 2, seed) - 0.5) * 1.1, 0.95 + hash3(k, 2, 2, seed) * 0.5, 0.2 + hash3(k, 3, 2, seed) * 0.1, [rock(0.24), rock(0.42), rock(0.14)], { seed: seed + k, rings: 3, sides: 10, shape: (t) => 1 - t ** 1.8 });
  for (let k = 0; k < 6; k++) {
    const p = [-3.9 + k * 1.5, 0.05, (k % 2 ? 1 : -1) * (0.55 + hash3(k, 4, 2, seed) * 0.8)];
    for (let q = 0; q < 3; q++) spear(K, G, go(p, [q - 1, 0, (q % 2) - 0.5], 0.13), [(q - 1) * 0.4, 1, (q % 2) * 0.4 - 0.2], 0.28 + hash3(k, q, 5, seed) * 0.6, 0.07, DUSK, seed * 13 + k * 3 + q, q === 1);
  }
  return pieces(K, G);
}

/**
 * That dragon's skull, fallen with its jaws apart: a long narrow snout rising to a heavy brow, a hollow socket slanted under
 * each with a spark left in it, fangs above and below, spines flared back from the cheeks and two pairs of scythe horns swept
 * up and away from the crown. Nose to +z.
 */
export function buildDragonSkull(seed = 1) {
  const [K, G] = trio(seed);
  // The skull from its nape (z -1.5) to its nose (z 3.0), the roof of its mouth lifted; one half of it, told of |x|.
  const crown = melt(0.14, melt(0.3, egg([0, 1.55, -0.55], [1.02, 0.86, 0.92]), rod([0, 1.62, 0.1], [0, 1.22, 2.55], 0.66, 0.38)), egg([0.2, 1.3, 2.68], [0.3, 0.27, 0.36]));
  // Cheek, and the brow that runs from the snout out over the eye into a spike; the keel along the top.
  const ridges = [rod([0.72, 1.02, -0.5], [0.4, 0.98, 1.35], 0.3, 0.16), rod([0.24, 1.86, 1.15], [0.82, 2.18, 0.05], 0.12, 0.22), rod([0.82, 2.18, 0.05], [1.3, 2.36, -1.0], 0.2, 0.03), rod([0, 2.0, -0.6], [0, 1.62, 1.9], 0.13, 0.05)];
  const whole = melt(0.12, crown, ...ridges);
  // Hollows: the eye, the opening behind it, the roof of the mouth.
  const hollows = [egg([0.78, 1.66, 0.5], [0.42, 0.25, 0.42]), egg([1.02, 1.46, -0.72], [0.3, 0.22, 0.34]), egg([0, 0.68, 1.6], [0.36, 0.44, 1.7])];
  const field = (px, y, z) => {
    const x = Math.abs(px);
    return Math.max(whole(x, y, z), ...hollows.map((h) => -h(x, y, z)), 0.62 + Math.max(0, z) * 0.13 - y);
  };
  K.of(SKIN.BONE);
  carve(K, field, [-1.5, 0.45, -1.62, 1.5, 2.72, 3.12], {
    step: 0.17, smooth: 0.45, stuff: SKIN.BONE, seed,
    color: (p, n) => {
      const eye = Math.hypot((Math.abs(p[0]) - 0.7) / 0.34, (p[1] - 1.66) / 0.24, (p[2] - 0.5) / 0.38);
      const back = Math.hypot((Math.abs(p[0]) - 0.92) / 0.3, (p[1] - 1.46) / 0.22, (p[2] + 0.72) / 0.32);
      if (Math.min(eye, back) < 0.92) return BONE.pit;
      return boneShade(BONE, Math.round(p[0] * 6), Math.round(p[2] * 6), seed, 0.42 + n[1] * 0.34 + (vnoise(p[0] * 2 + 9, p[2] * 1.6 + p[1], seed) - 0.5) * 0.4);
    },
  });
  // A suture down each side of it, and cracks from the eye.
  const P = (x, y, z) => [x, y, z];
  for (const e of [-1, 1]) {
    G.orb([e * 0.52, 1.64, 0.52], [0.05, 0.075, 0.1], DARK.glow, { rows: 4, sides: 7 });
    K.of(SKIN.DARK).orb([e * 0.27, 1.5, 2.72], [0.075, 0.05, 0.14], BONE.pit, { rows: 4, sides: 7 });
    K.of(SKIN.BONE);
    // Fangs, long at the front and in the middle of the jaw, hooked back; short ones between them.
    for (let k = 0; k < 9; k++) {
      const z = 0.55 + k * 0.265;
      const w = z < 1.3 ? 0.58 - (z - 0.55) * 0.14 : 0.47 - (z - 1.3) * 0.13;
      const long = k === 7 ? 0.62 : k === 5 || k === 3 ? 0.46 : 0.26;
      fang(K, P(e * w, 0.86 + z * 0.1, z), [e * 0.05, -long, -0.06], 0.06 + long * 0.09, BONE, { bow: [0, 0, -0.08], rings: 3, sides: 6, seed: seed + k, root: 0.5 });
    }
    // The lower jaw on the ground, its hinge under the cheek, its own teeth in it.
    limb(K, [[e * 0.9, 0.72, -0.55], [e * 0.9, 0.4, -0.28], [e * 0.82, 0.22, 0.2], [e * 0.68, 0.17, 1.0], [e * 0.5, 0.17, 1.8], [e * 0.38, 0.2, 2.4], [e * 0.16, 0.2, 2.68], [0, 0.18, 2.72]], (t, q) => (0.2 - t * 0.06) * (1 + 0.28 * Math.abs(Math.cos(q))), null, { sides: 7, smooth: 0.6, stuff: SKIN.BONE, capA: BONE.mid, paint: (t, q, k, j) => boneShade(BONE, k, j, seed + e, 0.35 + Math.cos(q) * 0.35) });
    for (let k = 0; k < 7; k++) {
      const z = 0.75 + k * 0.27;
      fang(K, P(e * (0.74 - z * 0.15), 0.26, z), [e * 0.03, k === 6 ? 0.46 : 0.2 + (k % 2) * 0.1, -0.05], 0.07, BONE, { bow: [0, 0, -0.06], rings: 2, sides: 5, seed: seed + k + 20, root: 0.5 });
    }
    // Three spines flared from the cheek, longest above.
    for (const [y, len, up] of [[1.5, 1.3, 0.34], [1.06, 1.05, 0.08], [0.72, 0.78, -0.14]]) fang(K, P(e * 0.82, y, -0.7), [e * len * 0.62, len * up, -len], 0.18, BONE, { bow: [e * 0.1, 0.12, -0.1], rings: 5, sides: 7, seed: seed + Math.round(y * 9), root: 0.3 });
    // The horns: a great pair up and back, a lesser pair out below them, bone at the root and dusk-blue at the point.
    for (const [ox, oy, r0, back, rise, out] of [[0.5, 2.1, 0.33, 2.6, 2.1, 1.45], [0.86, 1.74, 0.22, 1.85, 0.5, 1.25]]) {
      const rings = 22;
      const line = along((t) => [e * (ox + Math.sin(t * 2) * out), oy + t ** 1.35 * rise, -0.95 - Math.sin(t * 1.5) * back], rings);
      limb(K, line, (t) => (r0 * (1 - t) ** 0.7 + 0.02) * (Math.round(t * rings) % 2 ? 0.95 : 1.03), null, {
        sides: 8, stuff: SKIN.BONE, smooth: 0.45,
        paint: (t, q, k, j) => shade(mix(BONE.mid, t > 0.6 ? 0x8fa0e8 : DARK.blade, clamp(t * 1.25, 0, 1)), (k % 2 ? 0.78 : 1.08) * (0.92 + hash3(j, k, seed, 864) * 0.16)),
      });
    }
  }
  stonesRound(K, 1.3, 9, 0.24, rubble, seed, { at: [0, 0, 0.5], squash: 1.35, tall: 0.6, spread: 0.2 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ rock ------------------------------------------------------------ */

/** One of the stone columns that hold up the lair: waisted and bedded, split by glowing cracks, crystal and broken stone at its foot. */
export function buildLairColumn(seed, radius, height = 17) {
  const [K, G] = trio(seed);
  const s = luck(seed, 865);
  const beds = [];
  for (let y = 0, k = 0; y < height; k++) {
    const t = 0.5 + s(k, 1) * 0.95;
    beds.push([t, (k % 2 ? 0.07 : -0.06) + (s(k, 2) - 0.5) * 0.16, rock(0.16 + s(k, 3) * 0.36 + (y / height) * 0.26)]);
    y += t;
  }
  const R = (q, y) => {
    const t = y / height;
    const flare = Math.max(0, 1 - t / 0.13) ** 1.6 * 1.05 + Math.max(0, (t - 0.72) / 0.28) ** 1.7 * 1.3;
    return (radius * 0.84 + flare) * (1 + Math.sin(q * 5 + seed + y * 0.12) * 0.07 + (vnoise(Math.cos(q) * 1.8 + 9, Math.sin(q) * 1.8 + y * 0.4 + 9, seed) - 0.5) * 0.24);
  };
  K.of(SKIN.STONE);
  const { spot, nu, nv: n } = bedded(K, seed, { h: height, R, beds, nu: 15, top: rock(0.3), rough: 0.16, lap: 0.05, crown: 0.05, smooth: 0.2 });
  for (let k = 0; k < 7; k++) {
    const path = wander(seed * 9 + k, k * (nu / 7) + s(k, 4) * 2, 1 + s(k, 5) * n * 0.36, k % 2 ? 0.2 : -0.24, n / 22, 10, 0.5).map(([i, j]) => [i, clamp(j, 0.3, n * 0.74)]);
    vein(K, G, spot, path, (t) => 0.075 * Math.sin(Math.PI * clamp(t, 0.05, 0.96)) + 0.006, (t) => mix(DARK.glow, DARK.glowHi, t < 0.5 ? t : 1 - t), { lip: 0x120c20, lift: 0.045 });
  }
  const foot = radius * 0.84 + 0.95;
  stonesRound(K, foot, 11, 0.5, rubble, seed, { tall: 0.8, spread: 0.12 });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    for (let q = 0; q < 3; q++) spear(K, G, polar(a + q * 0.16, foot * (0.84 + q * 0.04), 0.05), [Math.cos(a + q * 0.5) * 0.45, 1, Math.sin(a + q * 0.5) * 0.45], 0.5 + s(k, q + 7) * 0.9, 0.1 + s(k, q + 7) * 0.05, k % 2 ? COLD : DUSK, seed * 17 + k * 3 + q, q === 0);
  }
  return pieces(K, G);
}

/** A shoulder of bedded rock that stands out of the cave wall, some of it split by a glowing vein. Its back is to -z. */
export function buildOutcrop(seed) {
  const [K, G] = trio(seed);
  shoulder(K, G, seed, { bed: (k, v) => rock(0.16 + v * 0.62), top: rock(0.6), ledge: mix(rock(0.55), MOSS[1], 0.6), stones: rubble, light: seed % 2 ? (t) => mix(DARK.glow, DARK.glowHi, t) : null, lip: 0x120c20 });
  return pieces(K, G);
}

/** Roots come down through the cave roof and trail over the wall's edge, a few buds alight on them. Hangs from y 0, back to -z. */
export function buildRootFall(seed) {
  const [K, G] = trio(seed);
  K.foot = 1;
  const s = luck(seed, 868);
  for (let k = 0; k < 7; k++) {
    const thick = k % 3 === 0;
    const len = (thick ? 2.1 : 1.1) + s(k, 1) * 1.35;
    const x0 = ((k + 0.2 + s(k, 2) * 0.6) / 7 - 0.5) * 1.6;
    const at = (t) => [x0 + (vnoise(t * 4.4 + 9, k * 3 + seed, 869) - 0.5) * 0.5 * Math.min(1, t * 3), 0.05 - t * len, 0.03 + (thick ? 0.06 : 0) + vnoise(t * 4 + 30, k * 3 + seed, 870) * 0.22];
    const n = Math.round(4 + len * 2);
    K.of(SKIN.ROUGH, UP);
    limb(K, along(at, n), (t, q) => ((thick ? 0.088 : 0.05) * (1 - t) ** 0.6 + 0.009) * (0.88 + hash3(Math.round(t * n), Math.round(q), k, 871) * 0.26), (t, q, f, j) => shade(mix(0x6a5688, 0x3a2e54, clamp(t + (hash3(j, k, seed, 872) - 0.5) * 0.3, 0, 1)), 0.86 + Math.max(0, Math.cos(q)) * 0.2), { sides: 5, up: [0, 0, 1], smooth: 0.4 });
    for (let q = 0; q < 2; q++) {
      const p = at(0.28 + q * 0.3 + s(k, 3 + q) * 0.14);
      const e = (q + k) % 2 ? 1 : -1;
      const tip = go(p, [e * 0.2, -0.44 - s(k, 5) * 0.24, 0.07], 1);
      limb(K, [p, go(p, [e * 0.13, -0.15, 0.05], 1), tip], (t) => 0.022 * (1 - t) + 0.005, 0x4c3e6c, { sides: 4 });
      bud(K, G, tip, 0.034, false);
    }
    // Buds down the root, and one at its end.
    if (k % 2 || thick) bud(K, G, go(at(0.5 + s(k, 7) * 0.2), [0, 0, 1], thick ? 0.08 : 0.05), 0.05, true);
    bud(K, G, at(1), 0.045, k % 2 === 0);
  }
  return pieces(K, G);
}
/** A bud hanging from p: a dark cup, a bead of sea-green or dusk alight in it. */
function bud(K, G, p, r, green) {
  const [lo, hi] = green ? [CAP.gill, CAP.gillHi] : [0xa060f0, 0xf0d4ff];
  G.next().turn(go(p, UP, -r * 2.2), 'y', [[0, -r * 0.6, hi], [r * 0.7, 0, hi], [r, r * 0.9, lo], [r * 0.6, r * 1.8, lo]], { sides: 6, smooth: false });
  K.of(SKIN.LEAF).turn(go(p, UP, -r * 1.1), 'y', [[r * 1.12, 0, 0x4a3a70], [r * 0.7, r * 0.9, 0x5a4a84], [0, r * 1.3, 0x5a4a84]], { sides: 5 });
}

/** The cleft high in the lair's back wall, a ragged round mouth of rock; the night sky is hung behind it. Faces +z. */
export function buildMoonCleft(radius = 4.6) {
  const [K, G] = trio(9);
  const nu = 34;
  const wild = (q, salt) => vnoise(Math.cos(q) * 2.6 + 9, Math.sin(q) * 2.6 + 9, salt) - 0.5;
  // From inside its throat, over the pale lip, out across the broken face to where it runs into the wall: [out, forward, tone].
  const ROW = [[-0.08, -0.35, 0.2], [0, 0.7, 0.8], [0.05, 1.5, 1], [0.32, 1.74, 0.95], [0.7, 1.55, 0.5], [0.78, 1.72, 0.6], [1.35, 1.35, 0.4], [1.42, 1.5, 0.55], [2.1, 0.92, 0.3], [2.18, 1.04, 0.48], [2.8, 0.4, 0.24], [3.1, -0.1, 0.2]];
  const at = (i, j) => {
    const q = (i / nu) * TAU;
    const [o, f] = ROW[j];
    const rag = 1 + wild(q, 94) * 0.9 * clamp((o - 0.4) / 2, 0, 1);
    const r = radius * (1 - wild(q, 93) * 0.22) + o * rag + (hash3(i % nu, j, 9, 873) - 0.5) * (j > 3 ? 0.26 : 0.1);
    return [Math.cos(q) * r, Math.sin(q) * r, f * (0.9 + wild(q * 1.7, 95) * 0.3) + (j > 3 ? (hash3(i % nu, j, 9, 874) - 0.5) * 0.24 : 0)];
  };
  K.foot = 1;
  K.of(SKIN.STONE);
  shell(K, nu, ROW.length - 1, at, null, { wrap: true, side: 1, smooth: 0.18, stuff: SKIN.STONE, paint: (i, j) => (j < 4 && j > 0 ? shade(mix(ROCK[3], 0xcfd6ff, 0.5 * ROW[j][2]), 0.9 + hash3(i, j, 9, 875) * 0.18) : rock(ROW[j][2] + (hash3(i, j, 9, 875) - 0.5) * 0.22)) });
  const spot = between(at, ROW.length - 1);
  for (let k = 0; k < 9; k++) vein(K, G, spot, wander(90 + k, k * 3.8 + 1, 3.6, k % 2 ? 0.45 : -0.4, 0.72, 9, 0.5).map(([i, j]) => [i, Math.min(j, ROW.length - 1.3)]), (t) => 0.075 * Math.sin(Math.PI * clamp(t, 0.05, 0.96)) + 0.006, (t) => mix(DARK.glowHi, DARK.glow, t), { lip: 0x120c20, lift: 0.05 });
  // Crystal that has grown out of the lip toward the moon.
  for (let k = 0; k < 11; k++) {
    const q = k * 0.57 + 0.2 + hash3(k, 1, 9, 876) * 0.3;
    const p = spot((q / TAU) * nu, 5);
    for (let e = 0; e < 2; e++) spear(K, G, go(p, [Math.cos(q + 1.6), Math.sin(q + 1.6), 0], e * 0.26), [Math.cos(q) * 0.5 + e * 0.3, Math.sin(q) * 0.5, 0.9], 0.55 + hash3(k, e, 9, 877) * 0.8, 0.12, k % 3 ? COLD : DUSK, k * 5 + e, e === 0);
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ those who came before ------------------------------------------------------------ */

/** What is left of a hunter who came before: bones sat against a stone, a notched sword, a split shield, a lantern still lit. */
export function buildFallenHunter(seed = 1) {
  const [K, G] = trio(seed);
  const dry = { lo: BONE.lo, mid: 0xc4bacc, hi: 0xf0eaf2, pit: BONE.pit };
  K.of(SKIN.STONE).mound(0.1, 0.1, 1.05, 0.08, [rock(0.3), rock(0.44), rock(0.2)], { seed, rings: 3, sides: 12, shape: (t) => 1 - t ** 1.8 });
  // The stone at their back.
  K.chunk([-0.05, 0.5, -0.5], [0.74, 0.86, 0.42], rock(0.5), { n: 11, seed: seed + 4 });
  K.chunk([-0.62, 0.24, -0.46], [0.36, 0.42, 0.34], rock(0.36), { n: 9, seed: seed + 9 });
  // Hips, spine and ribs; the head fallen to one side.
  const bone = { bone: dry, seed };
  K.of(SKIN.BONE);
  for (const e of [-1, 1]) blobby(K, [e * 0.11 - 0.05, 0.16, -0.04], [0.12, 0.1, 0.09], (i, j, n) => mix(dry.lo, dry.hi, n[1] * 0.4 + 0.5), { sides: 7, rows: 4, stuff: SKIN.BONE });
  const back = (t) => [-0.05 + Math.sin(t * 2) * 0.03, 0.2 + t * 0.66, -0.06 - t * 0.1];
  for (let k = 0; k < 9; k++) K.lump(back(k / 8), [0.05, 0.042, 0.05], (up) => mix(dry.lo, dry.hi, up * 0.5 + 0.5), { n: 6, seed: k });
  for (let r = 0; r < 5; r++) for (const e of [-1, 1]) {
    const c = back(0.36 + r * 0.13);
    const w = 0.21 - Math.abs(r - 1.6) * 0.022;
    limb(K, along((t) => [c[0] + e * Math.sin(t * 2.7) * w, c[1] - t * 0.09, c[2] + 0.02 + (1 - Math.cos(t * 2.7)) * 0.13], 6), (t) => 0.021 - t * 0.006, (t, q) => mix(dry.lo, dry.hi, 0.5 + Math.cos(q) * 0.4), { sides: 5, stuff: SKIN.BONE });
  }
  skull(K, [0.09, 1.03, -0.06], 0.17, 0.3, { bone: dry, seed, pitch: 0.24 });
  // Legs along the ground, one drawn up; an arm across the lap, the other fallen by the sword.
  for (const [a, b, r] of [[[-0.17, 0.15, 0.0], [-0.44, 0.13, 0.42], 0.05], [[-0.44, 0.13, 0.42], [-0.6, 0.08, 0.82], 0.042], [[0.08, 0.15, 0.0], [0.28, 0.48, 0.3], 0.05], [[0.28, 0.48, 0.3], [0.36, 0.08, 0.58], 0.042], [[-0.24, 0.82, -0.12], [-0.38, 0.5, 0.02], 0.036], [[-0.38, 0.5, 0.02], [-0.1, 0.3, 0.2], 0.03], [[0.17, 0.82, -0.12], [0.4, 0.54, -0.08], 0.036], [[0.4, 0.54, -0.08], [0.6, 0.28, 0.12], 0.03]]) longBone(K, a, b, r, bone);
  for (const [x, z, t] of [[-0.62, 0.92, 0.3], [0.38, 0.68, -0.1]]) for (let k = 0; k < 3; k++) K.tube([[x + (k - 1) * 0.04, 0.09, z - 0.06], [x + (k - 1) * 0.055 + t * 0.04, 0.06, z + 0.09]], 0.014, dry.mid, { sides: 4, seed: k });
  // The sword, driven in at a lean, and the shield, split.
  K.in([0.72, 1.5, -0.12], { yaw: 0.5, roll: Math.PI + 0.13 }, () => sword(K, { len: 1.5, wide: 0.12, blade: 0xb4bccc, hilt: 0xb8923c, grip: 0x5a3b26 }));
  const lie = { yaw: -0.35, pitch: -0.42, roll: 0.2 };
  K.in([-0.92, 0.42, 0.16], lie, () => {
    shield(K, { r: 0.44, paint: (k) => [0x4a3570, 0x3c2a60, 0x54407c][k % 3], rim: 0x7e8494, boss: 0xb8923c, boards: 6 });
    K.of(SKIN.DARK).face([[-0.05, 0.42, 0.036], [0.05, 0.42, 0.036], [0.02, 0.1, 0.036], [0.08, -0.08, 0.036], [0.0, -0.3, 0.036], [-0.03, 0.06, 0.036]], [0, 0, 1], 0x0c0914);
  });
  K.in([1.0, 0.0, 0.62], 0.4, () => G.in([1.0, 0.0, 0.62], 0.4, () => lantern(K, G, { w: 0.24, h: 0.34, metal: 0x3a3444, glass: 0xffc46a })));
  return pieces(K, G);
}
