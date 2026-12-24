import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { LAVA_BUDGE } from '../data/budge.js';
import { vnoise } from '../data/denPlans.js';
import { ball, beddedRock, castCalm, curveSolid, outcrop, prism, ribCage } from './denStone.js';
import { J, blob } from './models.js';

/**
 * What stands in the Volcano Den (src/world/volcanoDen.js), as voxel models: red scoria and ropes of cooled lava, black
 * glass, brimstone vents, the bones of the dragon that held the crater before Volcanum, the clutches of the Lava Budge
 * Dragons, and what is left of the hunters who came for them. Every model is shaped by its seed alone.
 */

const SCORIA = { lo: 0x46201c, hi: 0xa85238 };
const CRUST = { lo: 0x221c20, hi: 0x6e6062 };
const BONE = { lo: 0x5c4a3a, hi: 0xe6d2a6 };
const IRON = { lo: 0x2a272c, hi: 0x7c7680 };
const GOLD = { lo: 0x8c5a10, mid: 0xe0a424, hi: 0xffe07a };
const SULPHUR = { lo: 0xa8801a, hi: 0xfff28a };
const GLASS = { lo: 0x120e1a, mid: 0x2b2038, hi: 0x64527c, tip: 0xc8b4e0, dull: true };
const [WHITE, HI, FIRE, DEEP] = [0xfff0b0, 0xffb030, 0xff5a12, 0xb42a08];

/** Fire at `k` from its cool edge (0) to its heart (1). */
const heatOf = (k) => (k > 0.85 ? WHITE : k > 0.6 ? HI : k > 0.3 ? FIRE : DEEP);
const scoria = beddedRock({ ...SCORIA, seam: 0.66, grain: 0.1 });
const crust = (x, y, z, seed, t = 0.5) => J(mix(CRUST.lo, CRUST.hi, clamp(hash3(x >> 1, y >> 1, z >> 1, seed) * 0.35 + t * 0.6, 0, 1)), x, y, z, seed, 0.08);
const iron = (x, y, z) => J(hash3(x, y, z, 5) > 0.88 ? 0x7a4326 : mix(IRON.lo, IRON.hi, hash3(x >> 1, y >> 1, z >> 1, 6)), x, y, z, 7, 0.06);
const gold = (x, y, z, k = 0.5) => J(k < 0.5 ? mix(GOLD.lo, GOLD.mid, k * 2) : mix(GOLD.mid, GOLD.hi, k * 2 - 1), x, y, z, 3, 0.06);
/** Old bone the fire has been over: pale where it is worn, black in its cracks, the crack alight here and there. */
const bone = (x, y, z, seed, t = 0.6) => {
  const v = Math.abs(vnoise((x + z * 0.8) * 0.17, y * 0.12, seed + 21) - 0.5);
  if (v < 0.018) return shade(BONE.lo, 0.5);
  return J(mix(BONE.lo, BONE.hi, clamp(t * 0.78 + hash3(x >> 1, y >> 1, z >> 1, seed) * 0.24, 0, 1)), x, y, z, seed, 0.05);
};

export const buildScoriaOutcrop = (seed) => outcrop(seed, { rock: scoria, glow: FIRE, glowHi: HI, cover: 0x9a8a86 });
export const buildDragonRibs = (seed) => ribCage(seed, { ...BONE, worn: DEEP, drift: (x, y, z, s) => crust(x, y, z, s, 0.5), sprout: [DEEP, WHITE] });

/** Lava that ran over the edge of a wall and froze there: black tongues hung with drips, the longest still alight at the tip. Hangs from y 0, back to -z. */
export function buildFrozenDrip(seed) {
  const Wd = 26;
  const H = 40;
  const M = new VoxelModel(Wd, H, 9);
  const rng = new RNG(seed * 43 + 9);
  for (let x = 1; x < Wd - 1; x++) {
    const lobe = vnoise(x * 0.34, 2, seed);
    const len = 4 + lobe * 22;
    for (let y = 0; y < len; y++) {
      const t = y / len;
      const deep = Math.round((1 - t * 0.7) * (2.4 + lobe * 2.6));
      for (let z = 0; z < deep; z++) M.set(x, H - 1 - y, z, crust(x, y >> 1, z, seed, 0.25 + lobe * 0.4 - t * 0.2));
      if (t > 0.3 && Math.abs(vnoise(x * 0.5, y * 0.16, seed + 4) - 0.5) < 0.05) M.set(x, H - 1 - y, deep - 1, heatOf(t * 0.7), true);
    }
  }
  for (let k = 0; k < 5; k++) {
    const x = rng.range(3, Wd - 4);
    const len = rng.range(16, H - 3);
    for (let y = 0; y < len; y++) {
      const r = 1.9 * (1 - y / len) + 0.5 + (y > len - 4 ? 0.7 : 0);
      const hot = y > len - 7;
      ball(M, x, H - 1 - y, 2.4, r, hot ? heatOf(0.35 + (y - len + 7) * 0.09) : (a, b, c) => crust(a, b, c, seed + k, 0.4), hot);
    }
  }
  return castCalm(M, 0.105, Wd / 2, H - 1, 1, { near: 26, clump: 3 });
}

/** A stretch of the lake's shore: lumps of crust heaped where the lava has splashed and set, fire in the cracks on the side of it. Bows round to -z, the lake. */
export function buildShoreCrust(seed) {
  const Wd = 40;
  const M = new VoxelModel(Wd, 9, 22);
  const c = Wd / 2;
  for (let z = 0; z < 22; z++) for (let x = 0; x < Wd; x++) {
    const u = (x + 0.5 - c) / c;
    const mid = 10 + u * u * 4.6 + (vnoise(x * 0.16, 3, seed) - 0.5) * 3;
    const d = Math.abs(z + 0.5 - mid) / (4 + vnoise(x * 0.2, 9, seed) * 5.4);
    if (d > 1) continue;
    const h = Math.max(1, Math.round((1 - d * d) * (3 + vnoise(x * 0.24, z * 0.24, seed + 2) * 6) * (1 - Math.max(0, Math.abs(u) - 0.8) * 3)));
    const seam = Math.abs(vnoise(x * 0.26, z * 0.26, seed + 5) - 0.5) < 0.035;
    for (let y = 0; y < h; y++) {
      const hot = (z < mid - 2.4 && y < 2) || (seam && y >= h - 2);
      M.set(x, y, z, hot ? heatOf(0.75 - y * 0.08 - hash3(x >> 1, y, z >> 1, seed) * 0.3) : crust(x, y, z, seed, 0.18 + y * 0.09), hot);
    }
  }
  return castCalm(M, 0.09, c, 0.4, 11, { near: 26, clump: 3 });
}

/** Pillows of lava, one squeezed out of another as they cooled: ropy skins, fire in the creases between them. */
export function buildPillows(seed) {
  const S = 40;
  const M = new VoxelModel(S, 17, S);
  const rng = new RNG(seed * 61 + 5);
  const lobes = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 8) * 6.283 + rng.range(-0.3, 0.3);
    const o = k ? rng.range(6, 11.5) : 0;
    return { x: 20 + Math.cos(a) * o, z: 20 + Math.sin(a) * o, r: k ? rng.range(4.2, 7) : 8.4, h: k ? rng.range(4, 8) : 12, a };
  });
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    let top = 0;
    let next = 0;
    let own = null;
    for (const l of lobes) {
      const d = Math.hypot(x + 0.5 - l.x, z + 0.5 - l.z) / l.r;
      if (d >= 1) continue;
      const h = Math.sqrt(1 - d * d) * l.h;
      if (h > top) {
        next = top;
        top = h;
        own = l;
      } else if (h > next) next = h;
    }
    if (!own) continue;
    const crease = top - next < 1 && next > 0.5;
    const rope = Math.sin(Math.hypot(x - own.x - Math.cos(own.a) * own.r * 1.6, z - own.z - Math.sin(own.a) * own.r * 1.6) * 1.5);
    const n = Math.max(1, Math.round(top + (rope > 0.35 ? 0.6 : 0)));
    for (let y = Math.max(0, n - 4); y < n; y++) {
      if (crease && y >= n - 1) M.set(x, y, z, heatOf(0.25 + hash3(x, y, z, seed) * 0.55), true);
      else M.set(x, y, z, crust(x, y, z, seed + Math.round(own.a * 9), rope > 0.35 ? 0.72 : 0.22));
    }
  }
  return castCalm(M, 0.1, 20, 0.4, 20, { near: 26, clump: 3 });
}

/** A brimstone vent: a crusted yellow mouth in the rock, needles of sulphur grown all round its lip, fire far down it. */
export function buildFumarole(seed) {
  const S = 36;
  const M = new VoxelModel(S, 26, S);
  const c = S / 2;
  const rng = new RNG(seed * 83 + 1);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) + (vnoise(Math.cos(a) * 3 + 8, Math.sin(a) * 3 + 8, seed) - 0.5) * 5;
    if (d > 17) continue;
    if (d < 6) {
      M.set(x, d < 3.6 ? 1 : 2, z, heatOf(1 - d / 7), true);
      continue;
    }
    const h = Math.max(1, Math.round(9 * Math.max(0, 1 - Math.abs(d - 7.4) / 10.4) ** 1.4));
    const y0 = d < 8 ? 0 : Math.max(0, h - 4);
    for (let y = y0; y < h; y++) {
      const s = clamp(1.3 - Math.abs(d - 6.5) / 7 + (vnoise(x * 0.4, z * 0.4, seed + 2) - 0.5) * 1.3, 0, 1);
      M.set(x, y, z, s > 0.42 ? J(mix(SULPHUR.lo, SULPHUR.hi, clamp(s * 0.7 + y / 26, 0, 1)), x, y, z, seed, 0.1) : crust(x, y, z, seed, 0.4 + y / 30));
    }
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283 + rng.range(-0.15, 0.15);
    const o = rng.range(8, 12);
    prism(M, c + Math.cos(a) * o, 3, c + Math.sin(a) * o, { h: rng.range(4, 11), r: rng.range(0.9, 1.7), dx: Math.cos(a) * 0.42, dz: Math.sin(a) * 0.42, spin: rng.range(0, 3), cut: 0.55 }, { lo: 0xa87a14, mid: 0xe8c22e, hi: 0xfff07a, tip: 0xfffcd8, dull: true }, seed + k);
  }
  return castCalm(M, 0.1, c, 0.4, c, { near: 26, clump: 3 });
}

/** A cone of spatter standing in the lake, its throat open to the fire: what the lava spouts are thrown out of. */
export function buildSpoutCone(seed) {
  const S = 40;
  const H = 24;
  const M = new VoxelModel(S, H + 3, S);
  const c = S / 2;
  for (let y = 0; y < H + 3; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    const t = y / H;
    const lump = (vnoise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + y * 0.18, seed) - 0.5) * 5;
    const r = 18 * (1 - Math.min(1, t)) ** 1.25 + 5 + lump * (1 - t * 0.5);
    const rim = H + (vnoise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, seed + 3) - 0.6) * 9;
    if (d > r || y > rim) continue;
    if (d < r - 2.4) {
      if (y === H - 5) M.set(x, y, z, heatOf(1.1 - d / 8), true);
      continue;
    }
    // Four runs of fire down its sides, each finding its own way.
    const run = Math.min(...[0, 1, 2, 3].map((k) => Math.abs((((a - k * 1.571 - Math.sin(y * 0.3 + k) * 0.2 - seed) % 6.2832) + 9.4248) % 6.2832 - 3.1416)));
    const lit = run < 0.13 + (1 - t) * 0.12 || y > rim - 2;
    M.set(x, y, z, lit ? heatOf(0.3 + t * 0.6 + (hash3(x, y, z, seed) - 0.5) * 0.3) : crust(x, y, z, seed, 0.2 + lump * 0.09), lit);
  }
  return castCalm(M, 0.13, c, 1.5, c, { near: 26, clump: 3 });
}

/** A bowl of coals held up in a dragon's claw of black iron, set in a knuckle of rock. */
export function buildClawBowl(seed) {
  const S = 36;
  const M = new VoxelModel(S, 36, S);
  const c = S / 2;
  // The wrist, scaled, twisting up out of the rock.
  curveSolid(M, (t) => [c + Math.sin(t * 2.2) * 1.4, t * 17, c - Math.sin(t * 3) * 1.6], (t) => 4.1 - Math.sin(t * 3.14) * 1.1, ({ x, y, z, d, r, dx, dz }) => {
    const row = Math.floor(y / 2.4);
    const scale = (Math.atan2(dz, dx) * 2.6 + row * 0.5 + 9) % 1;
    return J(shade(mix(IRON.lo, IRON.hi, scale < 0.24 || y % 2.4 < 0.8 ? 0.15 : 0.62), d > r * 0.9 ? 1.1 : 0.9), x, y, z, seed, 0.05);
  }, 60);
  // Four talons that close round the bowl.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + 0.785;
    curveSolid(M, (t) => {
      const o = 2.4 + Math.sin(Math.min(1, t * 1.25) * 1.9) * 10.4 - Math.max(0, t - 0.72) * 9;
      return [c + Math.cos(a) * o, 16 + t * 17.5, c + Math.sin(a) * o];
    }, (t) => 2.3 * (1 - t) ** 0.55 + 0.45, ({ x, y, z, t }) => (t > 0.6 ? J(mix(0x3a3036, 0xcdb894, clamp((t - 0.6) * 2.6, 0, 1)), x, y, z, seed, 0.05) : iron(x, y, z)), 60);
  }
  for (let y = 0; y < 8; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    const r = 3.4 + Math.sqrt(y) * 3;
    if (d > r) continue;
    if (d > r - 1.6 || y === 0) M.set(x, 18 + y, z, y === 7 ? 0x9a94a0 : iron(x, y, z));
    else if (y === 6) for (let q = 0; q < 1 + hash3(x >> 1, z >> 1, 1, seed) * 3.4; q++) {
      const lit = hash3(x >> 1, q, z >> 1, seed) > 0.36;
      M.set(x, 18 + y + q, z, lit ? heatOf(1.05 - d / 14) : 0x2a1a16, lit);
    }
  }
  for (let k = 0; k < 7; k++) blob(M, c + Math.cos(k * 0.9) * 6, 0, c + Math.sin(k * 0.9) * 6, 5, 3 + (k % 3), 5, (x, y, z) => crust(x, y, z, seed + k, 0.4), seed + k, 0.4);
  return castCalm(M, 0.088, c, 0.4, c, { near: 26, clump: 3 });
}

/** One egg of black scale at (cx, y0, cz), each scale lit along its edge by the fire inside. `open` leaves the cup of a hatched one. */
function egg(M, cx, y0, cz, r, h, seed, open = false) {
  const round = Math.max(8, Math.round(r * 1.5));
  for (let y = 0; y < h * 2; y++) {
    const v = (y + 0.5 - h) / h;
    const rr = r * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.17);
    const row = Math.floor(y / 4);
    const up = (y % 4) / 4;
    for (let z = Math.floor(cz - rr); z <= cz + rr; z++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
      const dx = x + 0.5 - cx;
      const dz = z + 0.5 - cz;
      const d = Math.hypot(dx, dz);
      const a = Math.atan2(dz, dx);
      if (d > rr || d < rr - 1.8 || (open && y > h * 0.72 + hash3(Math.floor(a * 2.4), 1, 1, seed) * h * 0.5)) continue;
      if (open && d < rr - 0.9) {
        M.set(x, y0 + y, z, y < 5 ? heatOf(0.75 - d / 18) : J(0x9a4a2c, x, y, z, seed, 0.1), y < 5);
        continue;
      }
      // Scales in rows, pointed downward: the fire shows between them, brightest low down where the heat pools.
      const across = Math.abs(((((a + 3.1416) / 6.2832) * round + (row % 2) * 0.5) % 1) - 0.5) * 2;
      const seam = across > 0.62 + up * 0.36;
      const warm = clamp(1.15 - y / (h * 1.5) + (vnoise(a * 2 + 7, y * 0.12, seed) - 0.5) * 0.9, 0, 1);
      if (seam && warm > 0.3) M.set(x, y0 + y, z, heatOf(warm), true);
      else M.set(x, y0 + y, z, seam ? 0x260b08 : J(mix(0x55160e, LAVA_BUDGE.scaleHi, clamp(up * 0.62 + (0.5 - across) * 0.3, 0, 1)), x, y, z, seed, 0.07));
    }
  }
}

/** A Lava Budge Dragon's clutch in its scrape of slag and burnt bone; one egg of it has hatched. */
export function buildEmberClutch(seed) {
  const S = 62;
  const M = new VoxelModel(S, 32, S);
  const c = S / 2;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) + (vnoise(x * 0.19, z * 0.19, seed) - 0.5) * 7;
    if (d > 30) continue;
    const h = Math.round(1 + Math.max(0, 1 - Math.abs(d - 24) / 6.5) * 7);
    for (let y = Math.max(0, h - 4); y < h; y++) {
      const lit = d < 19 && y === h - 1 && vnoise(x * 0.3, z * 0.3, seed + 5) > 0.52;
      M.set(x, y, z, lit ? heatOf(hash3(x, 1, z, seed) * 0.8) : crust(x, y, z, seed, 0.2 + y * 0.07), lit);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = k * 0.79 + seed;
    const r = 23.6;
    M.line(c + Math.cos(a) * r, 6, c + Math.sin(a) * r, c + Math.cos(a + 0.42) * r, 8 + (k % 2) * 3, c + Math.sin(a + 0.42) * r, (x, y, z) => bone(x, y, z, seed, 0.7), 3);
  }
  egg(M, c, 1, c, 8, 11.8, seed);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * 6.283 + seed * 1.3;
    const r = 5 + hash3(k, 3, 2, seed) * 0.9;
    egg(M, c + Math.cos(a) * 14.4, 1, c + Math.sin(a) * 14.4, r, r * 1.42, seed + k + 3, k === 2);
  }
  return castCalm(M, 0.07, c, 0.6, c, { near: 26, clump: 3 });
}

/** What is left of a hunter who came for the dragons: armour burnt black on its knees, or a blade and a shield stood in the slag. */
export function buildFallenHunter(seed) {
  const S = 34;
  const M = new VoxelModel(S, 34, S);
  const c = S / 2;
  const plate = (x, y, z) => J(mix(0x2c2a30, 0x868490, clamp(hash3(x >> 1, y >> 1, z >> 1, seed) * 0.5 + (y % 4 === 0 ? 0.42 : 0.1), 0, 1)), x, y, z, seed, 0.05);
  for (let k = 0; k < 8; k++) blob(M, c + Math.cos(k * 0.8) * 9, 0, c + Math.sin(k * 0.8) * 9, 6, 2 + (k % 3), 6, (x, y, z) => crust(x, y, z, seed + k, 0.45), seed + k, 0.4);
  const sword = (x, z, lean, tall) => {
    for (let y = 1; y < tall; y++) for (let d = -1; d <= 1; d++) M.set(x + lean * y + d, y + 1, z, J(d ? 0x8e8c96 : 0xc4c2cc, x + d, y, z, seed, 0.05));
    M.box(x + lean * tall - 4, tall + 1, z - 1, x + lean * tall + 5, tall + 3, z + 2, (a, b, e) => gold(a, b, e, 0.35));
    for (let y = tall + 3; y < tall + 8; y++) M.box(x + lean * y - 1, y, z - 1, x + lean * y + 1, y + 1, z + 1, 0x4a2c22);
    ball(M, x + lean * (tall + 8), tall + 8, z, 1.5, (a, b, e) => gold(a, b, e, 0.6));
  };
  const shield = (x, z, r) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r || (dx > r * 0.3 && dy > r * 0.4 && hash3(dx, dy, 1, seed) > 0.35)) continue;
      const lean = Math.round((dy + r) * -0.32);
      const rim = d > r - 1.6;
      for (let q = 0; q < 2; q++) M.set(x + dx, 2 + dy + r, z + lean + q, rim ? iron(dx, dy, q) : d < 2.2 ? 0xa8a4b0 : J((Math.floor(Math.atan2(dy, dx) * 1.28 + 4) % 2) ? 0x6a2a20 : 0x3c2a28, dx, dy, q, seed, 0.09));
    }
  };
  if (seed % 3 === 0) {
    // On its knees, the helm bowed over a spear that did not save it.
    for (const s of [-1, 1]) {
      M.box(c + s * 4 - 2, 2, c - 1, c + s * 4 + 3, 6, c + 8, plate);
      M.box(c + s * 4 - 2, 5, c - 2, c + s * 4 + 3, 11, c + 3, plate);
      ball(M, c + s * 7, 20, c + 1, 3.4, plate);
      M.line(c + s * 7, 18, c + 1, c + s * 4, 13, c + 9, plate, 3);
    }
    M.box(c - 5, 10, c - 3, c + 6, 21, c + 4, (x, y, z) => ((x === c - 5 || x === c + 5) && y > 18 ? null : plate(x, y, z)));
    M.box(c - 3, 20, c + 1, c + 4, 27, c + 8, (x, y, z) => (y === 26 && (x === c - 3 || x === c + 3) ? null : plate(x, y, z)));
    M.box(c - 2, 22, c + 7, c + 3, 24, c + 8, 0x0c0808);
    M.set(c - 1, 23, c + 7, FIRE, true);
    M.set(c + 1, 23, c + 7, FIRE, true);
    M.line(c, 1, c + 11, c + 1, 33, c + 9, 0x5a3826, 2);
    M.box(c - 1, 30, c + 8, c + 3, 34, c + 11, iron);
  } else if (seed % 3 === 1) {
    sword(c - 3, c - 1, 0.1, 19);
    shield(c + 6, c + 6, 7);
    ball(M, c - 7, 4, c + 7, 3.6, plate);
    M.box(c - 9, 4, c + 10, c - 4, 5, c + 11, 0x0c0808);
  } else {
    shield(c - 4, c + 2, 8);
    sword(c + 7, c + 4, -0.16, 15);
    M.line(c + 2, 2, c - 8, c + 14, 5, c - 3, 0x5a3826, 2);
    M.line(c + 12, 5, c - 4, c + 16, 6, c - 2, iron, 3);
  }
  for (let k = 0; k < 9; k++) M.set(c - 9 + hash3(k, 1, 1, seed) * 18, 4 + hash3(k, 2, 1, seed), c - 9 + hash3(k, 3, 1, seed) * 18, k % 3 ? DEEP : FIRE, true);
  return castCalm(M, 0.07, c, 1, c, { near: 26, clump: 3 });
}

/** Scales the dragons have shed, each as broad as a hunter's shield, curled at the edges. Nothing to trip on. */
export function buildShedScales(seed) {
  const S = 40;
  const M = new VoxelModel(S, 6, S);
  const rng = new RNG(seed * 23 + 11);
  for (let k = 0; k < 7; k++) {
    const cx = rng.range(7, S - 7);
    const cz = rng.range(7, S - 7);
    const a = rng.range(0, 6.283);
    const L = rng.range(3.6, 6);
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const u = ((x + 0.5 - cx) * Math.cos(a) + (z + 0.5 - cz) * Math.sin(a)) / L;
      const v = (-(x + 0.5 - cx) * Math.sin(a) + (z + 0.5 - cz) * Math.cos(a)) / (L * 0.72);
      const d = Math.hypot(u * (u > 0 ? 0.92 : 1.2), v);
      if (d > 1) continue;
      const y = Math.round(d ** 3 * 2.2);
      const rim = d > 0.8;
      M.set(x, y, z, rim ? (hash3(x, z, k, seed) > 0.6 ? FIRE : 0xd8501c) : J(mix(LAVA_BUDGE.scale, LAVA_BUDGE.scaleLo, clamp(0.4 + u * 0.6 + (Math.abs(v) < 0.1 ? 0.4 : 0), 0, 1)), x, y, z, seed + k, 0.08), rim && hash3(x, z, k, seed) > 0.6);
    }
  }
  return castCalm(M, 0.09, S / 2, 0, S / 2, { near: 26, clump: 3 });
}

/** A tunnel's own arch of cooled lava over the way, drips of it hung from the crown. Built for a way `2 * half` metres wide. */
export function buildTubeArch(half, seed = 1) {
  const V = 0.17;
  const reach = half / V + 5;
  const L = Math.ceil(reach + 12);
  const top = Math.round(7.4 / V);
  const T = 26;
  const M = new VoxelModel(L * 2, top + 12, T);
  const at = (t) => {
    const a = Math.PI * (1 - t);
    const sag = 1 + 0.1 * Math.sin(t * 9 + seed);
    return [L + Math.cos(a) * reach, Math.sin(a) ** 0.72 * top * sag, T / 2 + Math.sin(t * 5 + seed * 2) * 2.4];
  };
  curveSolid(M, at, (t) => 6 + 4.6 * Math.abs(t * 2 - 1) ** 2.2 + (vnoise(t * 14, 1, seed) - 0.5) * 3.4, ({ x, y, z, t, d, r }) => {
    if (d > r * (0.86 + vnoise(x * 0.24 + z * 0.2, y * 0.24, seed) * 0.3)) return null;
    const seam = Math.abs(vnoise((x + z * 0.6) * 0.15, y * 0.13, seed + 7) - 0.5);
    if (seam < 0.022 && d > r * 0.7) return [heatOf(0.72 - seam * 14), true];
    // Skins of it, one over another, redder where the air got in.
    const skin = Math.floor(d * 0.9 + vnoise(t * 20, z * 0.2, seed + 2) * 3);
    return skin % 3 === 0 ? scoria(x, y, z, seed, 0.5) : crust(x, y, z, seed, 0.25 + (skin % 2) * 0.35);
  }, 190);
  for (let k = 0; k < 11; k++) {
    const t = 0.24 + k * 0.052;
    const [x, y, z] = at(t);
    const len = 5 + hash3(k, 1, 1, seed) * 9;
    const y0 = y - 6;
    for (let q = 0; q < len; q++) ball(M, x + (hash3(k, 2, 1, seed) - 0.5) * 4, y0 - q, z + (hash3(k, 3, 1, seed) - 0.5) * 7, 1.9 * (1 - q / len) + 0.4, q > len - 3 ? heatOf(0.6) : (a, b, c) => crust(a, b, c, seed, 0.3), q > len - 3);
  }
  return castCalm(M, V, L, 1.5, T / 2, { near: 26, clump: 3 });
}

/** Two ribs of the old dragon's cage that meet over the way, `tall` metres high, knuckled where they left its spine. */
export function buildRibArch(half, tall, seed = 1) {
  const V = 0.15;
  const reach = half / V;
  const L = Math.ceil(reach + 10);
  const top = Math.round(tall / V);
  const M = new VoxelModel(L * 2, top + 16, 22);
  for (const side of [-1, 1]) {
    curveSolid(M, (t) => {
      const a = t * 1.42;
      return [L + side * Math.cos(a) * reach * (1.02 + Math.sin(t * 3.14) * 0.1), Math.sin(a) * top, 11 + Math.sin(t * 3.14) * 3];
    }, (t) => 3.3 - Math.sin(t * 3.14) * 1.1 + (t > 0.94 ? 1.2 : 0), ({ x, y, z, t, d, r }) => {
      if (d > r * (0.9 + vnoise(t * 30, z * 0.4, seed) * 0.2)) return null;
      const lit = t < 0.22 && Math.abs(vnoise(t * 40, (x + z) * 0.2, seed + side) - 0.5) < 0.05;
      return lit ? [heatOf(0.7 - t * 2), true] : bone(x, y, z, seed + side + 1, 0.3 + t * 0.6 - (d / r) * 0.1);
    }, 170);
    for (let k = 0; k < 5; k++) blob(M, L + side * reach + Math.cos(k * 1.26) * 4.4, 1, 11 + Math.sin(k * 1.26) * 4.4, 4.4, 3 + (k % 3), 4.4, (x, y, z) => crust(x, y, z, seed + k, 0.4), seed + k, 0.4);
  }
  // The knuckle of the spine they hang from, its thorn broken short.
  ball(M, L, top + 1, 11, 5.4, (x, y, z) => bone(x, y, z, seed, 0.8));
  for (let y = 0; y < 9; y++) ball(M, L, top + 5 + y, 11 - y * 0.4, 2.8 - y * 0.2, (x, yy, z) => bone(x, yy, z, seed, 0.95));
  for (const s of [-1, 1]) M.line(L, top + 1, 11, L + s * 9, top + 3, 9, (x, y, z) => bone(x, y, z, seed, 0.6), 3);
  return castCalm(M, V, L, 1.5, 11, { near: 26, clump: 3 });
}

/**
 * The skull of the dragon that held the crater before Volcanum, set over the way in as a gate: a hunter walks between the
 * teeth of its lower jaw and under its palate. Its face is to +z. `half` is half the width of the way in metres.
 */
export function buildSkullGate(half, seed = 1) {
  const V = 0.17;
  const reach = Math.round(half / V);
  const L = reach + 36;
  const H = 92;
  const T = 80;
  const M = new VoxelModel(L * 2, H, T);
  const hinge = 14;
  const palate = 31;
  const old = (x, y, z, t) => bone(x, y, z, seed, t);
  // The cranium: broad and low over the hinge, ridged down the middle, stepped back in plates.
  for (let z = 0; z < 38; z++) for (let y = palate; y < H; y++) for (let x = L - reach - 8; x < L + reach + 8; x++) {
    const dx = (x + 0.5 - L) / (reach + 5);
    const dy = (y + 0.5 - palate) / (25 - Math.max(0, z - 20) * 0.5 - Math.max(0, 8 - z) * 0.9);
    const dz = (z + 0.5 - 19) / 19.5;
    const d = Math.abs(dx) ** 2.6 + Math.max(0, dy) ** 2.4 + Math.abs(dz) ** 3;
    if (d > 1 || (d < 0.5 && y > palate + 1)) continue;
    const plate = (Math.abs(x + 0.5 - L) * 0.5 + z * 0.62) % 7 < 0.9;
    M.set(x, y, z, plate ? shade(BONE.lo, 0.8) : old(x, y, z, 0.42 + Math.max(0, dy) * 0.45 + (Math.abs(x + 0.5 - L) < 2.4 ? 0.25 : 0)));
  }
  // The snout: much narrower than the skull behind it, a keel along its top, flaring again at the nostrils.
  const noseW = (t) => reach * (0.74 - t * 0.34 + Math.max(0, t - 0.72) * 0.42) * (t > 0.93 ? 1 - (t - 0.93) * 4 : 1);
  const noseH = (t) => 17 - t * 9.5 + (t > 0.7 ? Math.sin((t - 0.7) * 10.4) * 3.4 : 0);
  for (let z = 26; z < T - 1; z++) {
    const t = (z - 26) / (T - 27);
    const w = noseW(t);
    const h = noseH(t);
    for (let x = Math.floor(L - w - 1); x <= L + w + 1; x++) for (let y = palate; y < palate + h + 3; y++) {
      const dx = Math.abs(x + 0.5 - L) / w;
      const dy = (y - palate) / h;
      const keel = Math.abs(x + 0.5 - L) < 2.6 && dy < 1.22;
      const d = dx ** 2.6 + dy ** 2.2;
      if ((d > 1 && !keel) || (d < 0.5 && y > palate + 2)) continue;
      // The seam where the cheek plate meets the nose, and the lip its teeth grow from.
      const seam = Math.abs(dy - 0.42 - t * 0.2) < 0.05 && dx > 0.5;
      M.set(x, y, z, seam ? shade(BONE.lo, 0.66) : old(x, y, z, 0.34 + dy * 0.5 + (keel ? 0.22 : 0)));
    }
  }
  const tooth = (x, y0, z, h, dir, fat, lean = 0) => {
    for (let q = 0; q < h; q++) ball(M, x + lean * q, y0 + dir * q, z + q * 0.09, fat * (1 - q / h) ** 0.8 + 0.5, (a, b, c) => J(mix(0xa88a5c, 0xfff4d8, clamp(q / h + 0.12, 0, 1)), a, b, c, seed, 0.05));
  };
  for (const s of [-1, 1]) {
    // Nostrils: slits bored through, coals far back in them.
    const nx = L + s * reach * 0.24;
    for (let z = T - 15; z < T - 3; z++) for (let y = palate + 5; y < palate + 16; y++) for (let x = Math.floor(nx - 5); x < nx + 5; x++) if (Math.hypot((x + 0.5 - nx) / 3, (y - palate - 9.5) / 3.6, (z - T + 9) / 6) < 1) M.clear(x, y, z);
    ball(M, nx, palate + 8, T - 15, 2.6, (x, y, z) => heatOf(0.4 + hash3(x, y, z, seed) * 0.3), true);
    // Eyes: great slanted sockets either side of the root of the snout, looking down the way at whoever comes up it.
    const ex = L + s * reach * 0.73;
    const ey = palate + 11.5;
    for (let z = 24; z < 46; z++) for (let y = Math.floor(ey - 9); y < ey + 9; y++) for (let x = Math.floor(ex - 10); x < ex + 10; x++) {
      const u = (x + 0.5 - ex) / 8.2;
      const v = (y + 0.5 - ey - (x - ex) * s * 0.42) / 5;
      if (u * u + v * v < 1) M.clear(x, y, z);
    }
    for (let z = 24; z < 27; z++) for (let y = Math.floor(ey - 9); y < ey + 9; y++) for (let x = Math.floor(ex - 10); x < ex + 10; x++) {
      const u = (x + 0.5 - ex) / 8.2;
      const v = (y + 0.5 - ey - (x - ex) * s * 0.42) / 5;
      const d = Math.hypot(u, v);
      if (d < 1.15) M.set(x, y, z, d < 0.72 ? heatOf(1.12 - d * 0.9) : 0x140a08, d < 0.72);
    }
    // The brow: a heavy ridge that comes down toward the nose, thorned.
    curveSolid(M, (t) => [L + s * (reach * 0.3 + t * (reach * 0.86)), palate + 14 + t * 9 - Math.sin(t * 3.14) * -1.4, 40 - t * 9], (t) => 3.2 + Math.sin(t * 3.14) * 1.3, ({ x, y, z }) => old(x, y, z, 0.86), 60);
    for (let k = 0; k < 3; k++) {
      const t = 0.35 + k * 0.26;
      tooth(L + s * (reach * 0.3 + t * reach * 0.86), palate + 17 + t * 9, 39 - t * 9, 6 + k * 2, 1, 2, s * 0.3);
    }
    // The great horns: up, back and out, then round to the front; ringed, black at the tip.
    curveSolid(M, (t) => [L + s * (reach * 0.66 + 34 * Math.sin(t * 1.75) ** 0.9), palate + 19 + 37 * t ** 1.15, 13 - Math.sin(t * 2.6) * 9 + t * t * 22], (t) => 6.6 * (1 - t) ** 0.62 + 0.7, ({ x, y, z, t, d, r }) => {
      const ring = (t * 22) % 1;
      if (d > r * (0.88 + ring * 0.13)) return null;
      return J(shade(mix(0x8c6e4c, 0x2a2026, clamp(t * 1.5 - 0.3, 0, 1)), ring < 0.24 ? 0.66 : 1.16), x, y, z, seed, 0.06);
    });
    // Lesser horns down the cheek.
    for (let k = 0; k < 3; k++) curveSolid(M, (t) => [L + s * (reach + 3 + t * (13 - k * 2.4)), palate + 13 - k * 8 + t * (6 - k * 3), 16 + k * 5 - t * 7], (t) => 2.9 * (1 - t) + 0.5, ({ x, y, z, t }) => J(mix(BONE.hi, 0x6a5038, t), x, y, z, seed, 0.06), 40);
    // The cheek and the hinge, down to the ground: what the skull stands on.
    curveSolid(M, (t) => [L + s * (reach + 2.4 + Math.sin(t * 3.14) * 2.4), (palate + 6) * (1 - t), hinge + 6 - t * 7], (t) => 5.6 - Math.sin(t * 3.14) * 1.6 + t * 1.6, ({ x, y, z, t, d, r }) => (d > r * (0.88 + vnoise(y * 0.3, z * 0.3, seed) * 0.2) ? null : old(x, y, z, 0.7 - t * 0.3)), 90);
    // The lower jaw lies along the side of the way, its teeth standing.
    curveSolid(M, (t) => [L + s * (reach + 3.4 - t * 3.8 - (t > 0.86 ? (t - 0.86) * 26 : 0)), 4.4 + Math.sin(t * 3.14) * 1.4, hinge + t * 54], (t) => 4.8 - t * 1.4, ({ x, y, z, d, r }) => (d > r * (0.88 + vnoise(z * 0.24, y * 0.3, seed + 4) * 0.2) ? null : old(x, y, z, 0.5 + (y / 10) * 0.3)), 90);
    for (let k = 0; k < 9; k++) {
      const t = 0.2 + k * 0.088;
      if (hash3(k, s + 5, 2, seed) < 0.12) continue;
      tooth(L + s * (reach + 3 - t * 3.6), 7, hinge + t * 54, k === 7 ? 16 : 7 + hash3(k, s + 2, 1, seed) * 4, 1, k === 7 ? 2.8 : 2.1, -s * 0.09);
    }
    // And the upper ones, hung down along the side of the snout, the fangs longest.
    for (let k = 0; k < 10; k++) {
      const t = 0.06 + k * 0.093;
      if (hash3(k, s + 9, 2, seed) < 0.08) continue;
      tooth(L + s * (noseW(t) - 1.8), palate + 1, 26 + t * (T - 27), k === 8 ? 15 : k === 3 ? 11 : 5 + hash3(k, s + 8, 1, seed) * 4, -1, k === 8 ? 2.9 : 1.9);
    }
  }
  // Fire still in the cracks of the crown.
  for (let z = 0; z < T; z++) for (let y = palate; y < H; y++) for (let x = L - reach - 5; x < L + reach + 5; x++) {
    if (!M.get(x, y, z)) continue;
    const v = Math.abs(vnoise((x + z * 0.7) * 0.085, (y - z * 0.3) * 0.085, seed + 13) - 0.5);
    if (v < 0.009) M.set(x, y, z, heatOf(0.72), true);
    else if (v < 0.022) M.set(x, y, z, shade(BONE.lo, 0.52));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) blob(M, L + s * (reach + 5 + hash3(k, 1, s + 2, seed) * 5), 0, 8 + k * 6, 6, 3 + hash3(k, 2, s + 2, seed) * 4, 6, (x, y, z) => crust(x, y, z, seed + k, 0.42), seed + k, 0.4);
  return castCalm(M, V, L, 1.5, hinge, { near: 26, clump: 3 });
}

/** A great talon of black glass that hooks in over the nest from the crater's foot, its edge alight. It hooks toward +z. */
export function buildTalon(seed, tall = 11) {
  const V = 0.19;
  const H = Math.round(tall / V);
  const S = 34;
  const T = Math.round(H * 0.72) + 18;
  const M = new VoxelModel(S, H + 6, T);
  const c = S / 2;
  const at = (t) => [c + Math.sin(t * 2.4 + seed) * 1.6, Math.sin(t * 1.85) * H * 0.97, 9 + (1 - Math.cos(t * 1.85)) * H * 0.52];
  curveSolid(M, at, (t) => 7.8 * (1 - t) ** 0.6 + 0.6, ({ x, y, z, t, dx, dz, r }) => {
    // Flat-sided, with a keen edge to the front.
    const e = Math.abs(dx) / (r * 0.7) + Math.max(0, dz) / (r * 1.2) + Math.max(0, -dz) / (r * 0.95);
    if (e > 1) return null;
    const edge = dz > r * 0.7 && Math.abs(dx) < r * 0.15;
    if (edge && t < 0.52) return [heatOf(0.72 - t * 0.9 + (hash3(x, y >> 1, z, seed) - 0.5) * 0.24), true];
    const v = Math.abs(vnoise((x + z) * 0.14, y * 0.08, seed + 3) - 0.5);
    if (v < 0.018 && t < 0.6) return [heatOf(0.6 - t * 0.5), true];
    const face = dx > 0 ? (dz > 0 ? 0.95 : 0.55) : dz > 0 ? 0.7 : 0.34;
    const chip = Math.floor(vnoise(x * 0.3, y * 0.13, seed + 6) * 4) / 4;
    return shade(mix(mix(GLASS.lo, GLASS.hi, clamp(face * 0.7 + chip * 0.3, 0, 1)), GLASS.tip, clamp(t * 2.4 - 1.95, 0, 0.6)), 0.92 + hash3(x >> 1, y >> 2, z >> 1, seed) * 0.16);
  }, 170);
  for (let k = 0; k < 8; k++) blob(M, c + Math.cos(k * 0.8) * 9, 0, 11 + Math.sin(k * 0.8) * 8, 6.4, 4 + (k % 3) * 2, 6, (x, y, z) => crust(x, y, z, seed + k, 0.35), seed + k, 0.45);
  return castCalm(M, V, c, 1, 9, { near: 26, clump: 3 });
}

/** Volcanum's hoard, run together in the heat of him: a drift of coin gone to a slab, gold in runnels, crowns and blades caught in it. */
export function buildMoltenHoard(seed) {
  const S = 56;
  const M = new VoxelModel(S, 30, S);
  const c = S / 2;
  const rng = new RNG(seed * 97 + 13);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot((x + 0.5 - c) * 0.94, z + 0.5 - c) / 26 + (vnoise(x * 0.13, z * 0.13, seed) - 0.5) * 0.34;
    if (d > 1) continue;
    const h = Math.max(1, Math.round((1 - d) ** 0.8 * 15 + (vnoise(x * 0.3, z * 0.3, seed + 1) - 0.4) * 2.6));
    const run = vnoise(x * 0.16, z * 0.16, seed + 5);
    const hot = run > 0.7;
    for (let y = Math.max(0, h - 4); y < h; y++) {
      if (hot && y === h - 1) M.set(x, y, z, run > 0.77 ? 0xffd25a : 0xff9a20, true);
      else {
        const coin = hash3(x >> 1, y, z >> 1, seed);
        M.set(x, y, z, coin > 0.93 ? [0xd23a3a, 0x3aa0d2, 0x4ac27a][Math.floor(coin * 1000) % 3] : gold(x, y, z, clamp(0.16 + coin * 0.72 + (y === h - 1 ? 0.14 : -0.1), 0, 1)));
      }
    }
  }
  const topAt = (x, z) => {
    for (let y = 29; y >= 0; y--) if (M.get(Math.floor(x), y, Math.floor(z))) return y;
    return 0;
  };
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + rng.range(0, 0.5);
    const o = rng.range(7, 17);
    const x = c + Math.cos(a) * o;
    const z = c + Math.sin(a) * o;
    const y = topAt(x, z);
    if (k % 3 === 0) {
      // A blade stood in it to the hilt.
      const lean = rng.range(-0.3, 0.3);
      for (let q = 0; q < 11; q++) for (let w = 0; w < 2; w++) M.set(x + lean * q + w, y + q, z, J(0xc2c4d0, w, q, 1, seed, 0.06));
      M.box(x + lean * 11 - 3, y + 11, z - 1, x + lean * 11 + 5, y + 13, z + 1, (p, q, r) => gold(p, q, r, 0.7));
      M.box(x + lean * 12, y + 13, z - 1, x + lean * 12 + 2, y + 17, z + 1, 0x5a2430);
    } else if (k % 3 === 1) {
      // A crown.
      for (let q = 0; q < 26; q++) {
        const b = (q / 26) * 6.283;
        for (let h = 0; h < (q % 5 < 2 ? 6 : 3); h++) M.set(x + Math.cos(b) * 3.8, y + 1 + h, z + Math.sin(b) * 3.8, gold(q, h, 1, 0.85));
        if (q % 5 === 0) M.set(x + Math.cos(b) * 3.8, y + 7, z + Math.sin(b) * 3.8, 0xe04444);
      }
    } else {
      // A goblet on its side.
      ball(M, x, y + 2, z, 2.6, (p, q, r) => gold(p, q, r, 0.8));
      M.line(x + 2, y + 2, z, x + 6, y + 1, z + 1, (p, q, r) => gold(p, q, r, 0.5), 1);
      ball(M, x + 6, y + 1, z + 1, 1.8, (p, q, r) => gold(p, q, r, 0.6));
    }
  }
  return castCalm(M, 0.085, c, 0.4, c, { near: 26, clump: 3 });
}

/** The edge of the great nest: charred trunks and dragon bone dragged into a wall, slag run between them. Its inside is to +z. */
export function buildNestWall(seed) {
  const Wd = 52;
  const T = 26;
  const M = new VoxelModel(Wd, 24, T);
  const rng = new RNG(seed * 37 + 17);
  for (let z = 0; z < T; z++) for (let x = 0; x < Wd; x++) {
    const d = Math.abs(z + 0.5 - 12) / 11 + Math.max(0, Math.abs(x + 0.5 - Wd / 2) - 19) / 9 + (vnoise(x * 0.18, z * 0.18, seed) - 0.5) * 0.5;
    if (d > 1) continue;
    const h = Math.max(1, Math.round((1 - d) * 11));
    for (let y = Math.max(0, h - 4); y < h; y++) {
      const lit = y === h - 1 && vnoise(x * 0.3, z * 0.3, seed + 4) > 0.68;
      M.set(x, y, z, lit ? heatOf(hash3(x, y, z, seed) * 0.8) : crust(x, y, z, seed, 0.24 + y * 0.035), lit);
    }
  }
  for (let k = 0; k < 9; k++) {
    const y = 6 + rng.range(0, 6);
    const x0 = rng.range(1, 18);
    const L = rng.range(20, 32);
    const z0 = rng.range(7, 17);
    const yaw = rng.range(-0.24, 0.24);
    const isBone = k % 3 === 2;
    const r = isBone ? 1.6 : rng.range(1.7, 2.7);
    for (let q = 0; q < L; q++) {
      const t = q / L;
      ball(M, x0 + q, y + Math.sin(t * 3.14) * 2 + rng.range(-0.1, 0.1), z0 + yaw * q, r * (isBone && (t < 0.08 || t > 0.92) ? 1.5 : 1), isBone ? (a, b, c) => bone(a, b, c, seed, 0.7) : (a, b, c) => J(mix(0x1a1412, 0x5a4034, clamp(hash3(a >> 2, b, c, seed + k) * 0.7 + (b > y ? 0.2 : 0), 0, 1)), a, b, c, seed, 0.09));
      if (!isBone && hash3(q, k, 4, seed) > 0.86) M.set(x0 + q, y + r, z0 + yaw * q, FIRE, true);
    }
  }
  for (let k = 0; k < 6; k++) {
    // Splinters and horns that stand out of it.
    const x = rng.range(5, Wd - 5);
    const h = rng.range(8, 15);
    const lean = rng.range(-0.4, 0.4);
    for (let q = 0; q < h; q++) ball(M, x + lean * q, 7 + q, 12 - q * 0.42, 1.7 * (1 - q / h) + 0.4, (a, b, c) => (k % 2 ? bone(a, b, c, seed, q / h) : J(mix(0x1c1512, 0x4c382e, q / h), a, b, c, seed, 0.08)));
  }
  return castCalm(M, 0.115, Wd / 2, 0.6, 12, { near: 26, clump: 3 });
}
