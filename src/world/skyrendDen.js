import * as THREE from 'three';
import { ClockBits, seedHash, seededRng } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE, toonMaterial } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { bundle } from './models.js';
import { greedyGeometry } from '../entities/beastKit.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { SKYREND_DEN as V } from '../data/skyrendDen.js';
import { SKY } from '../data/skyrend.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

/** Chalk and flint, turf on the cliff tops, sticks and bones in the nests, scorch where the lightning fell. */
const ROCK = {
  chalkLo: 0xb8b2a2,
  chalk: 0xd8d4c6,
  chalkMid: 0xe4e0d4,
  chalkHi: 0xf4f2ea,
  flint: 0x4c5260,
  flintHi: 0x6e7688,
  turf: 0x6a8a4a,
  turfLo: 0x4c6a38,
  turfHi: 0x8aa860,
  scorch: 0x3a3a46,
  scorchHi: 0x5a5868,
  stick: 0x6a5236,
  stickLo: 0x4a3a28,
  stickHi: 0x8a6e4a,
  drift: 0x9a9488,
  bone: 0xe8dcc0,
  boneLo: 0xbcae90,
  shell: 0xcfe0ea,
  shellHi: 0xeef6fa,
  cloth: 0x3c5170,
  clothLo: 0x26344a,
  trim: 0xc89a2c,
  red: 0x8a2a2a,
  soot: 0x24222a,
  down: 0xc9cfdc,
  egg: 0xbcd3e2,
  eggLo: 0x7f9db8,
  eggHi: 0xe6f1f7,
};

/**
 * The aerie's own light, the same at every hour: a cold blue-grey storm light from the whole sky, a pale hard key
 * for form and shadow, and weather instead of darkness in the distance. Handed to the sky each frame the aerie is on
 * screen (the warm notes come from the braziers).
 */
const MOOD = { fog: 0x3a4458, bg: 0x3a4458, near: 26, far: 128, sky: 0xa8bee4, ground: 0x4a4c5a, hemi: 0.9, sun: 0xf4ecdc, sunI: 0.7 };

/** How far below the floor the ground lies where the cliff has fallen away. */
const DROP = -14;
/**
 * The two places where the arena's cliff wall has fallen away, east and west: 0 where the wall stands, rising to 1
 * in the middle of each gap. dx, dz are measured from the middle of the arena.
 */
function cliffGap(dx, dz) {
  const a = Math.atan2(dz, Math.abs(dx));
  return Math.max(0, Math.min(1, (0.42 - Math.abs(a + 0.08)) / 0.14));
}

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The aerie's floor plan: open ground (the chalk galleries, their roosts, the nest arena and the entry hall), with
 * the chalk spires standing in the arena, and the shallow rain pools. Pure, so tests can check it.
 */
export function planSkyrendDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const pool = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 191);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) hall[i] = 0;
      for (const [px, pz, pr] of V.pools) if (isOpen && Math.hypot(cx - px, cz - pz) < pr) pool[i] = 1;
    }
  }
  return { open, hall, pool };
}

/* ------------------------------- voxel helpers ------------------------------- */

/** A round solid swept along points [x, y, z] (voxel units); r(t) radius, col(t, d, x, y, z) colour or null. */
function tubeM(M, pts, r, col, glow = false) {
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    const [cx, cy, cz] = pts[i];
    const rr = typeof r === 'function' ? r(t) : r;
    const m = Math.ceil(rr) + 1;
    for (let z = Math.floor(cz - m); z <= cz + m; z++)
      for (let y = Math.floor(cy - m); y <= cy + m; y++)
        for (let x = Math.floor(cx - m); x <= cx + m; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz);
          if (d > rr) continue;
          const v = col(t, d / rr, x, y, z);
          if (v == null) continue;
          if (typeof v === 'object') M.set(x, y, z, v.c, !!v.g);
          else M.set(x, y, z, v, glow);
        }
  }
}

/** Builds a voxel model into parts with neighbouring faces of one colour joined: for props painted in flat tones. */
function bundleJoined(M, size, ox, oy, oz, ao = 0.7) {
  const g = greedyGeometry(M, size, ox, oy, oz, ao);
  const parts = [];
  for (const kind of ['solid', 'glow']) if (g[kind]) parts.push({ geo: g[kind], kind });
  return parts;
}

const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * (i / n)));

/**
 * Chalk: creamy white, laid down in beds a hand or two thick that differ a little in tone, each parted from the
 * next by a grey seam, with a course of dark flint nodules every so often.
 */
function chalk(x, y, z, seed = 1) {
  const bed = y + Math.round(Math.sin(x * 0.19 + z * 0.13 + seed) * 1.6) + 220;
  const m = bed % 11;
  if (m === 0 && hash3(x >> 1, bed, z >> 1, seed) > 0.3) return J(hash3(x, y, z, seed + 1) > 0.6 ? ROCK.flintHi : ROCK.flint, x, y, z, seed + 2, 0.05);
  if (m === 5 && hash3(x >> 2, bed, z >> 2, seed + 6) > 0.35) return J(ROCK.chalkLo, x, y, z, seed + 4, 0.04);
  const tone = hash3(Math.floor(bed / 5.5), seed, 7, seed + 5);
  const h = hash3(x >> 1, y >> 1, z >> 1, seed + 3);
  const base = tone > 0.62 ? ROCK.chalkHi : tone > 0.28 ? ROCK.chalkMid : ROCK.chalk;
  return J(h > 0.88 ? ROCK.chalkHi : h < 0.1 ? ROCK.chalkLo : base, x, y, z, seed + 4, 0.035);
}

/** A zigzag scorch mark of lightning running down a surface, from (x, y) at depth z. */
function scorchStreak(M, x, y, z, len, seed) {
  let cx = x;
  for (let k = 0; k < len; k++) {
    cx += Math.round((hash3(k, seed, 1, 801) - 0.5) * 2.4);
    M.set(cx - 1, y - k, z, ROCK.scorch);
    M.set(cx + 1, y - k, z, ROCK.scorch);
    // Fulgurite: the glassy core still holds a little of the strike near the top.
    if (k < len * 0.45 && k % 4 !== 3) M.set(cx, y - k, z, k % 3 ? SKY.bolt : SKY.boltHi, true);
    else M.set(cx, y - k, z, k % 5 === 0 ? ROCK.scorchHi : ROCK.soot);
  }
}

/** A copper lightning rod: a verdigrised stem with copper coils, three prongs and a crackling blue-white tip. */
function copperRod(M, x, y, z, len, seed) {
  for (let k = 0; k < len; k++) {
    const c = k % 6 === 2 ? SKY.copperHi : k < len * 0.25 && hash3(k, seed, 2, 802) > 0.5 ? SKY.verdigris : SKY.copper;
    M.set(x, y + k, z, c);
    if (k % 6 === 2) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) M.set(x + dx, y + k, z + dz, SKY.copperLo);
  }
  const top = y + len;
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, 0]]) {
    M.set(x + dx, top, z + dz, SKY.copperHi);
    M.set(x + dx * 2, top + 1, z + dz, SKY.copper);
    M.set(x + dx * 2, top + 2, z + dz, SKY.bolt, true);
  }
  M.set(x, top + 1, z, SKY.copperHi);
  M.set(x, top + 2, z, SKY.boltHi, true);
  M.set(x, top + 3, z, SKY.boltHi, true);
}

/** A torn banner hanging from (x, y, z) across x: slate cloth with a gold border, frayed and holed. */
function tornBanner(M, x, y, z, w, h, seed, axis = 'x') {
  for (let a = 0; a < w; a++) {
    const len = h - Math.round(hash3(a, seed, 3, 803) * h * 0.45) - (a === 0 || a === w - 1 ? 2 : 0);
    for (let k = 0; k < len; k++) {
      if (hash3(a, k, seed, 804) > 0.93) continue;
      const edge = a === 0 || a === w - 1 || k < 2;
      const sway = Math.round(Math.sin(k * 0.3 + a * 0.2 + seed) * 0.8);
      const c = edge ? ROCK.trim : (a + k) % 9 === 0 ? ROCK.clothLo : J(ROCK.cloth, a, k, seed, 805, 0.06);
      if (axis === 'x') M.set(x + a, y - k, z + sway, c);
      else M.set(x + sway, y - k, z + a, c);
    }
  }
}

/** A storm-blue egg, speckled darker, at (x, y, z) on its base; `whole` 0 leaves a hatched cup with a jagged rim. */
function eggM(M, x, y, z, r, hgt, whole, seed) {
  for (let dy = 0; dy <= hgt * 2; dy++)
    for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++)
      for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        const t = (dy + 0.5) / (hgt * 2);
        // Blunt at the bottom, narrower toward the top.
        const rr = r * Math.sin(Math.PI * Math.pow(t, 0.82)) * 0.98 + 0.25;
        const d = Math.hypot(dx, dz);
        if (d > rr) continue;
        if (!whole) {
          if (t > 0.5 + (hash3(dx, seed, dz, 846) - 0.5) * 0.35) continue;
          if (d < rr - 1.1 && dy > 0) continue;
        }
        const n = hash3(x + dx, dy, z + dz, 847 + seed);
        M.set(x + dx, y + dy, z + dz, n > 0.86 ? ROCK.eggLo : n < 0.2 || dx + dz < -r * 0.6 ? ROCK.eggHi : ROCK.egg);
      }
}

/** A shed feather lying at (x, y, z), pointing along angle a: a gold quill, a slate vane barred white, a dark tip. */
function plumeM(M, x, y, z, a, len) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  for (let k = 0; k < len; k++) {
    const w = k < 2 ? 0 : k > len - 2 ? 0 : 1;
    for (let q = -w; q <= w; q++) {
      const c = k < 2 ? SKY.goldLo : q === 0 ? SKY.whiteHi : k > len - 3 ? SKY.slateLo : (k >> 1) % 2 ? SKY.white : SKY.slateMid;
      M.set(x + ca * k - sa * q, y, z + sa * k + ca * q, c);
    }
  }
}

/* ------------------------------- voxel props ------------------------------- */

/**
 * A wind-carved chalk arch over the gallery: two weathered legs rise from either side and meet in a heavy span,
 * holed by the wind and banded with flint, turf on its back, a copper rod on top and a torn banner hanging under it.
 */
function buildChalkArch(seed) {
  const L = 76;
  const H = 54;
  const T = 16;
  const M = new VoxelModel(L, H + 14, T);
  const cx = L / 2;
  const zc = T / 2;
  const holes = Array.from({ length: 3 }, (_, k) => [10 + hash3(k, seed, 1, 811) * (L - 20), H - 8 - hash3(k, seed, 2, 812) * 6, zc, 2.2 + hash3(k, seed, 3, 813) * 1.6]);
  for (let z = 0; z < T; z++)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < L; x++) {
        const e = vnoise(x * 0.18 + seed * 3, y * 0.18 + z * 0.3, 814) - 0.5;
        const ox = (x + 0.5 - cx) / (L / 2 - 1);
        const oy = (y + 0.5) / (H - 1);
        const outer = ox * ox + oy * oy < 1 + e * 0.18;
        const ix = (x + 0.5 - cx) / (L / 2 - 14);
        const iy = (y + 0.5) / (H - 15);
        const inner = ix * ix + iy * iy < 1 + e * 0.12;
        if (!outer || inner) continue;
        // Thinner at the top, as the wind wears it, and pinched at the waist of each leg.
        const thick = T / 2 - 1 - (oy > 0.8 ? 2 : 0) - (Math.abs(ox) > 0.7 && oy > 0.35 && oy < 0.6 ? 1.5 : 0) + e * 3;
        if (Math.abs(z + 0.5 - zc) > thick) continue;
        if (holes.some(([hx, hy, hz, hr]) => Math.hypot(x - hx, (y - hy) * 1.3, (z - hz) * 0.4) < hr)) continue;
        M.set(x, y, z, chalk(x, y, z, 815 + seed));
      }
  // Turf and tufts on its back.
  for (let z = 0; z < T; z++)
    for (let x = 0; x < L; x++)
      for (let y = H - 1; y > H * 0.55; y--) {
        if (!M.get(x, y, z)) continue;
        if (Math.abs(x - cx) < L * 0.42) {
          M.set(x, y, z, J(hash3(x, y, z, 816) > 0.7 ? ROCK.turfHi : ROCK.turf, x, y, z, 817));
          if (hash3(x, z, seed, 818) > 0.86) M.set(x, y + 1, z, ROCK.turfHi);
        }
        break;
      }
  // Lightning scorch down the legs.
  for (const sx of [12, L - 14]) scorchStreak(M, sx + (seed % 3), H - 18, 1, 22, seed * 7 + sx);
  // A copper rod on the crown, and a torn banner hanging from under the span.
  let top = H - 1;
  while (top > 0 && !M.get(Math.round(cx + seed * 2), top, zc)) top--;
  copperRod(M, Math.round(cx + seed * 2), top + 1, zc, 10, seed);
  let under = 0;
  while (under < H && !M.get(Math.round(cx - 7), under + 1, zc) && under < H - 1) under++;
  tornBanner(M, Math.round(cx - 12), under, zc, 9, 18, seed);
  return bundle([[M, 0.16, cx, 0, zc]]);
}

/**
 * A chalk spire in the arena: a weathered column banded with flint, tufted with turf on its ledges, scored by
 * lightning, and crowned with a copper rod whose tip crackles.
 */
function buildSpire(seed, rU) {
  const R = Math.round(rU / 0.2) + 1;
  const HH = 92 + seed * 6;
  const S = R * 2 + 4;
  const M = new VoxelModel(S, HH + 14, S);
  const c = S / 2;
  for (let y = 0; y < HH; y++) {
    const t = y / HH;
    const r = R * (1 - t * 0.45) + Math.sin(y * 0.21 + seed) * 0.9 + (y % 23 < 3 ? -1.2 : 0);
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        const a = Math.atan2(z - c, x - c);
        const rr = r + (vnoise(a * 2 + seed, y * 0.12, 821) - 0.5) * 2.4;
        if (Math.hypot(x + 0.5 - c, z + 0.5 - c) > rr) continue;
        M.set(x, y, z, chalk(x, y, z, 822 + seed));
      }
  }
  // Turf on the ledges where the column steps in.
  for (let y = 2; y < HH; y++)
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) if (M.get(x, y, z) && !M.get(x, y + 1, z) && hash3(x, y, z, 823) > 0.35) M.set(x, y, z, J(ROCK.turf, x, y, z, 824));
  // Its crown is burnt black by the strikes, and a copper strap winds down it from the rod to earth the lightning.
  for (let y = HH - 12; y < HH; y++)
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        if (!M.get(x, y, z)) continue;
        const burn = (y - (HH - 12)) / 12 + (hash3(x, y, z, 825) - 0.5) * 0.5;
        if (burn > 0.45) M.set(x, y, z, J(burn > 0.8 ? ROCK.soot : ROCK.scorch, x, y, z, 826, 0.05));
      }
  for (let y = 6; y < HH - 2; y++) {
    const a = y * 0.16 + seed * 2;
    for (let r = R + 3; r > 0; r -= 0.5) {
      const x = Math.floor(c + Math.cos(a) * r);
      const z = Math.floor(c + Math.sin(a) * r);
      if (!M.get(x, y, z)) continue;
      const px = Math.floor(c + Math.cos(a) * (r + 1));
      const pz = Math.floor(c + Math.sin(a) * (r + 1));
      const live = y % 17 === 0;
      M.set(px, y, pz, live ? SKY.boltHi : y % 9 === 4 ? SKY.verdigris : y % 3 ? SKY.copper : SKY.copperHi, live);
      break;
    }
  }
  scorchStreak(M, Math.round(c), HH - 2, Math.round(c + R * 0.55), 40, seed * 11);
  copperRod(M, Math.round(c), HH, Math.round(c), 12, seed);
  return { parts: bundle([[M, 0.2, c, 0, c]]), tip: (HH + 15) * 0.2 };
}

/** A banner on a pole, driven into the chalk: torn slate cloth with a gold border, flapping in the wind. */
function buildBannerPole(seed) {
  const M = new VoxelModel(18, 48, 6);
  for (let y = 0; y < 44; y++) M.set(2, y, 3, y % 7 === 0 ? ROCK.stickHi : ROCK.stick);
  for (let x = 2; x < 15; x++) M.set(x, 42, 3, ROCK.stickHi);
  M.set(2, 44, 3, SKY.gold);
  M.set(2, 45, 3, SKY.goldHi);
  tornBanner(M, 3, 41, 3, 11, 24, seed);
  return bundle([[M, 0.16, 2, 0, 3]]);
}

/** A nest ledge against the gallery wall: a heap of sticks and drift, bones and feathers in the bowl of it. */
function buildNestLedge(seed) {
  const L = 44;
  const T = 30;
  const M = new VoxelModel(L, 16, T);
  const cx = L / 2;
  const cz = T / 2;
  for (let k = 0; k < 90; k++) {
    const a = hash3(k, seed, 1, 831) * Math.PI * 2;
    const r = 8 + hash3(k, seed, 2, 832) * 10;
    const y = 1 + hash3(k, seed, 3, 833) * 7;
    const len = 6 + hash3(k, seed, 4, 834) * 8;
    const tA = a + Math.PI / 2 + (hash3(k, seed, 5, 835) - 0.5) * 0.9;
    const p0 = [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r * 0.7];
    const p1 = [p0[0] + Math.cos(tA) * len, y + (hash3(k, seed, 6, 836) - 0.5) * 3, p0[2] + Math.sin(tA) * len * 0.7];
    const col = hash3(k, seed, 7, 837) > 0.75 ? ROCK.drift : hash3(k, seed, 8, 838) > 0.5 ? ROCK.stickHi : ROCK.stick;
    for (const [x, yy, z] of line(p0, p1, Math.ceil(len))) M.set(x, yy, z, J(col, x, yy, z, 839, 0.05));
  }
  // The bowl: down and feathers, and the bones of what was brought up here.
  for (let z = 0; z < T; z++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot((x - cx) / 9, (z - cz) / 6.5);
      if (d > 1) continue;
      M.set(x, 1, z, hash3(x, 1, z, 840) > 0.6 ? SKY.whiteLo : J(SKY.cloudHi, x, 1, z, 841));
      if (hash3(x, 2, z, 842) > 0.93) M.set(x, 2, z, hash3(x, 3, z, 843) > 0.5 ? SKY.slateHi : SKY.white);
    }
  for (let k = 0; k < 4; k++) {
    const bx = cx - 6 + k * 4;
    const bz = cz - 2 + (k % 2) * 4;
    for (let a = 0; a < 7; a++) M.set(bx + a * (k % 2 ? 1 : 0.7), 2, bz + a * (k % 2 ? 0.3 : -0.4), ROCK.bone);
    M.set(bx, 3, bz, ROCK.boneLo);
    M.set(bx + 1, 3, bz, ROCK.bone);
  }
  // A clutch of storm-blue eggs in the down, one of them hatched.
  for (const [ex, ez, whole] of [[cx - 5, cz - 1, 1], [cx - 1, cz + 2, 1], [cx - 3, cz - 4, 0]]) eggM(M, ex, 2, ez, 2.4, 3.2, whole, seed + ex);
  // Shed pin feathers.
  for (let k = 0; k < 5; k++) plumeM(M, cx - 8 + k * 4.2, 2 + (k % 2), cz + 5 - (k % 3) * 5, k * 1.9 + seed, 6);
  // A skull.
  for (let y = 2; y < 5; y++) for (let z = 0; z < 3; z++) for (let x = 0; x < 4; x++) if (!(y === 3 && z === 0 && (x === 1 || x === 2))) M.set(cx + 4 + x, y, cz + 2 + z, y === 2 ? ROCK.boneLo : ROCK.bone);
  return bundle([[M, 0.16, cx, 0, cz]]);
}

/**
 * Skyrend's great nest: a ring of torn-up trees and drift woven into a wall, its bowl lined with storm-grey down,
 * the bones of its kills and the banners and shields of hunters who came before. Shards of a pale egg lie in it, and
 * copper rods stand round it, crackling.
 */
function buildGreatNest() {
  const S = 96;
  const M = new VoxelModel(S, 46, S);
  const c = S / 2;
  const R = 36;
  const WOOD = [ROCK.stick, ROCK.stickHi, ROCK.stickHi, 0xa08a66, ROCK.drift];
  const bark = (k) => {
    const col = WOOD[Math.floor(hash3(k, 1, 7, 857) * WOOD.length)];
    return (t, d, x, y, z) => J(d > 0.8 && (x + y + z) % 3 === 0 ? ROCK.stick : (t < 0.04 || t > 0.96) && d < 0.6 ? ROCK.bone : col, x, y, z, 860, 0.05);
  };
  // The side that faces the arena (+z) is a low lip a hunter can see over; the wall climbs high behind.
  const lip = (a) => Math.max(0, Math.sin(a) - 0.35) / 0.65;
  // The woven wall: coil on coil of branches laid round the ring, each one riding in and out over the next, the
  // wall bellying out at its middle.
  const COILS = 8;
  let n = 0;
  for (let j = 0; j < COILS; j++) {
    const segs = 20 + (j % 3);
    for (let k = 0; k < segs; k++) {
      n++;
      const a0 = ((k + (j % 2) * 0.5) / segs) * Math.PI * 2;
      if (j > COILS - 1 - Math.round(lip(a0 + 0.2) * 5)) continue;
      const span = 0.42 + hash3(k, j, 1, 851) * 0.3;
      const belly = Math.sin(((j + 0.5) / COILS) * Math.PI) * 4.5;
      const r0 = R - 3.5 + belly + (hash3(k, j, 2, 852) - 0.5) * 3;
      const y0 = 1.5 + j * 2.5 + (hash3(k, j, 3, 853) - 0.5) * 1.6;
      const weave = (k + j) % 2 ? 1.6 : -1.6;
      const pts = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const a = a0 + span * t;
        const r = r0 + Math.sin(t * Math.PI) * weave;
        return [c + Math.cos(a) * r, y0 + t * 1.8 + Math.sin(t * Math.PI) * weave * 0.3, c + Math.sin(a) * r];
      });
      const thick = 1.5 + hash3(k, j, 4, 854) * 1.1;
      tubeM(M, pts, (t) => thick * (1 - t * 0.35), bark(n));
    }
  }
  // Broken ends stick out of it every way, bristling, pale where they snapped.
  for (let k = 0; k < 46; k++) {
    const a = hash3(k, 3, 1, 855) * Math.PI * 2;
    const up = 1 - lip(a);
    const y = 3 + hash3(k, 3, 2, 856) * (6 + 12 * up);
    const r = R + 1;
    const len = 6 + hash3(k, 3, 3, 858) * 8;
    const skew = (hash3(k, 3, 4, 859) - 0.5) * 1.6;
    const p0 = [c + Math.cos(a) * (r - 4), y, c + Math.sin(a) * (r - 4)];
    const p1 = [c + Math.cos(a + skew * 0.2) * (r + len * 0.55), y + len * (0.35 + up * 0.5), c + Math.sin(a + skew * 0.2) * (r + len * 0.55)];
    tubeM(M, line(p0, p1, Math.ceil(len * 1.4)), (t) => 1.3 - t * 0.7, (t, d, x, yy, z) => J(t > 0.9 ? ROCK.bone : t > 0.8 ? ROCK.stickHi : hash3(k, 4, 4, 861) > 0.6 ? ROCK.drift : ROCK.stick, x, yy, z, 862, 0.05));
  }
  // Whole trees torn up by the roots, built into the high back of the rim with their roots in the air.
  for (let k = 0; k < 4; k++) {
    const a = -2.5 + k * 0.62;
    const p0 = [c + Math.cos(a) * (R - 1), 13, c + Math.sin(a) * (R - 1)];
    const p1 = [c + Math.cos(a + 0.8) * (R + 6), 25 + (k % 2) * 4, c + Math.sin(a + 0.8) * (R + 6)];
    tubeM(M, line(p0, p1, 34), (t) => 2.8 - t * 1.6, (t, d, x, y, z) => J(d > 0.8 ? ROCK.stick : (y + x) % 5 === 0 ? ROCK.drift : ROCK.stickHi, x, y, z, 863, 0.05));
    for (let r = 0; r < 7; r++) {
      const ra = r * 0.9;
      const q = [p1[0] + Math.cos(ra) * 6, p1[1] + 3 + Math.sin(ra) * 5, p1[2] + Math.sin(ra * 1.3) * 6];
      tubeM(M, line(p1, q, 9), (t) => 1.2 - t * 0.7, (t, d, x, y, z) => J(t > 0.7 ? ROCK.stickHi : ROCK.stick, x, y, z, 863, 0.06));
    }
  }
  // The bowl: a deep bed of storm-grey down heaped toward the wall, darker where it is packed, strewn with moulted
  // flight feathers.
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d > R - 3) continue;
      const y = 1 + Math.round(Math.pow(d / (R - 3), 2) * 5 + vnoise(x * 0.2, z * 0.2, 864) * 1.6);
      const packed = vnoise(x * 0.13, z * 0.13, 865);
      for (let yy = 0; yy <= y; yy++) {
        if (M.get(x, yy, z) && yy > 1) continue;
        const h = hash3(x, yy, z, 864);
        M.set(x, yy, z, J(packed < 0.35 ? (h > 0.5 ? SKY.cloudMid : SKY.cloudHi) : h > 0.8 ? SKY.white : h > 0.4 ? ROCK.down : SKY.cloudHi, x, yy, z, 865, 0.04));
      }
    }
  const bedY = (x, z) => {
    for (let y = 12; y > 0; y--) if (M.get(x | 0, y, z | 0)) return y + 1;
    return 1;
  };
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const r = 6 + hash3(k, 5, 1, 866) * (R - 13);
    const x = c + Math.cos(a) * r;
    const z = c + Math.sin(a) * r;
    plumeM(M, x, bedY(x, z), z, hash3(k, 5, 2, 867) * Math.PI * 2, 9 + (k % 3) * 2);
  }
  // Bones: ribcages and long bones of oxen, deer and hunters.
  for (let k = 0; k < 8; k++) {
    const a = 0.9 + k * 0.82;
    const r = 15 + hash3(k, 2, 2, 872) * (R - 24);
    const bx = c + Math.cos(a) * r;
    const bz = c + Math.sin(a) * r;
    const by = bedY(bx, bz);
    if (k % 3 === 0) {
      // A ribcage: a spine with arched ribs.
      for (let q = 0; q < 14; q++) {
        M.set(bx + q, by, bz, ROCK.boneLo);
        if (q % 2 === 0 && q > 1 && q < 13)
          for (let e = 0; e < 9; e++) {
            const ang = (e / 8) * Math.PI;
            M.set(bx + q, by + Math.sin(ang) * 5, bz + Math.cos(ang) * 4.5, e % 4 === 0 ? ROCK.boneLo : ROCK.bone);
          }
      }
    } else {
      const ang = hash3(k, 2, 3, 873) * Math.PI;
      for (let q = 0; q < 11; q++) {
        const end = q < 2 || q > 8;
        M.set(bx + Math.cos(ang) * q, by, bz + Math.sin(ang) * q, end ? ROCK.boneLo : ROCK.bone);
        if (end) M.set(bx + Math.cos(ang) * q, by + 1, bz + Math.sin(ang) * q, ROCK.bone);
      }
    }
  }
  // The clutch in the middle: two great storm-blue eggs, and the shell of one that has hatched.
  eggM(M, c - 7, bedY(c - 7, c - 3) - 1, c - 3, 5, 6.5, 1, 1);
  eggM(M, c + 5, bedY(c + 5, c - 6) - 1, c - 6, 5, 6.5, 1, 2);
  eggM(M, c + 1, bedY(c + 1, c + 7) - 1, c + 7, 5, 6.5, 0, 3);
  for (let k = 0; k < 6; k++) {
    const x = c + 4 + Math.cos(k * 1.3) * 8;
    const z = c + 9 + Math.sin(k * 1.3) * 6;
    const y = bedY(x, z);
    for (let q = 0; q < 3; q++) for (let e = 0; e < 2 + (k % 2); e++) M.set(x + q, y, z + e, (q + e + k) % 3 ? ROCK.egg : ROCK.eggHi);
  }
  // Hunters' shields lying in the down, and their banners driven into the rim beside copper rods that draw the storm.
  for (let k = 0; k < 3; k++) {
    const a = 2.2 + k * 1.9;
    const sx = c + Math.cos(a) * 20;
    const sz = c + Math.sin(a) * 20;
    const y = bedY(sx, sz);
    for (let z = -4; z <= 4; z++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.hypot(x, z);
        if (d > 4.4) continue;
        M.set(sx + x, y + (d < 1.5 ? 1 : 0), sz + z, d > 3.4 ? SKY.goldLo : d < 1.5 ? SKY.gold : x === 0 || z === 0 ? ROCK.trim : k === 1 ? ROCK.red : SKY.slateMid);
      }
  }
  for (let k = 0; k < 4; k++) {
    const a = -2.4 + k * 0.55;
    const px = Math.round(c + Math.cos(a) * (R - 4));
    const pz = Math.round(c + Math.sin(a) * (R - 4));
    for (let y = 0; y < 38; y++) M.set(px, y, pz, y % 9 === 0 ? ROCK.stickHi : ROCK.stickLo);
    M.set(px, 38, pz, SKY.gold);
    tornBanner(M, px + 1, 37, pz, 8, 16, k + 3, 'x');
  }
  for (const a of [-0.35, Math.PI + 0.35]) copperRod(M, Math.round(c + Math.cos(a) * (R - 2)), 16, Math.round(c + Math.sin(a) * (R - 2)), 22, 9);
  return bundle([[M, 0.2, c, 0, c]]);
}

/** Chalk for things seen from far off: the same beds and flint in a few flat tones, so whole courses mesh as one. */
function chalkFar(x, y, z, seed = 1) {
  const bed = y + 220;
  const m = bed % 9;
  if (m === 0) return hash3(x >> 2, bed, z >> 2, seed) > 0.5 ? ROCK.flint : ROCK.chalkLo;
  const tone = hash3(Math.floor(bed / 4.5), seed, 7, seed + 5);
  return tone > 0.6 ? ROCK.chalkMid : tone > 0.25 ? ROCK.chalk : ROCK.chalkLo;
}

/** Turf, a few tufts and a drift of thrift on whatever chalk in M lies open to the sky above `from`. */
function turfCap(M, from, seed, sx, sy, sz) {
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sx; x++)
      for (let y = sy - 2; y >= from; y--) {
        if (!M.get(x, y, z)) continue;
        const n = hash3(x, y, z, 961 + seed);
        M.set(x, y, z, n > 0.7 ? ROCK.turfHi : n > 0.25 ? ROCK.turf : ROCK.turfLo);
        if (n > 0.8) M.set(x, y + 1, z, hash3(x, z, seed, 962) > 0.7 ? 0xd98aa8 : ROCK.turfHi);
        break;
      }
}

/** White streaks of droppings down the side of a rock in M from (x, y, z), `len` long, clinging to its surface. */
function guanoRun(M, x, y, z, len, seed, sx, sz) {
  const c = [sx / 2, sz / 2];
  for (let k = 0; k < len; k++) {
    // Walk in from outside toward the middle until rock is met, at each height.
    const dx = c[0] - x;
    const dz = c[1] - z;
    const d = Math.hypot(dx, dz) || 1;
    for (let s = 0; s < d; s++) {
      const px = Math.round(x + (dx / d) * s);
      const pz = Math.round(z + (dz / d) * s);
      if (!M.get(px, y - k, pz)) continue;
      if (hash3(px, k, pz, 963 + seed) > 0.25) M.set(px, y - k, pz, k % 4 === 3 ? ROCK.chalkHi : 0xf2f0e8);
      break;
    }
  }
}

/**
 * A chalk stack left standing off the fallen edge: a weathered tower rising out of the cloud, cut in at its waist
 * by the wind, stepped where the hard bands hold, leaning a little, with a cap of turf, a roost and its white
 * streaks. `tall` in voxels of 0.4.
 */
function buildStack(seed, tall, R) {
  const S = R * 2 + 12;
  const M = new VoxelModel(S, tall + 8, S);
  const c = S / 2;
  const lean = [Math.cos(seed * 2.1) * 4, Math.sin(seed * 2.1) * 4];
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    const waist = Math.exp(-(((t - 0.66) / 0.1) ** 2));
    const head = Math.exp(-(((t - 0.88) / 0.07) ** 2));
    let r = R * (0.72 + 0.34 * (1 - t)) * (1 - 0.42 * waist) * (1 + 0.2 * head);
    // The hard bands stand out as ledges; the brow breaks away to one side.
    if ((y + seed * 3) % 11 < 2) r += 1.1;
    const cx = c + lean[0] * t * t;
    const cz = c + lean[1] * t * t;
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
        const rr = r + (vnoise(a * 1.9 + seed * 5, Math.floor(y / 3) * 0.33, 951) - 0.5) * 3.4;
        if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > rr) continue;
        if (y > tall - 7 - Math.cos(a - seed) * 3 - vnoise(x * 0.3, z * 0.3, 953) * 3) continue;
        M.set(x, y, z, chalkFar(x, y, z, 954 + seed));
      }
  }
  turfCap(M, Math.floor(tall * 0.8), seed, S, tall + 8, S);
  for (let k = 0; k < 3; k++) {
    const a = seed + k * 2.2;
    guanoRun(M, c + Math.cos(a) * (R + 5), Math.floor(tall * (0.86 - k * 0.07)), c + Math.sin(a) * (R + 5), 12 + k * 5, seed + k, S, S);
  }
  return bundleJoined(M, 0.4, c, 0, c, 0.5);
}

/**
 * A natural arch of chalk off the fallen edge: two legs out of the cloud and a span the wind has worn thin, turf on
 * its back.
 */
function buildSeaArch(seed) {
  const L = 44;
  const HH = 50;
  const T = 13;
  const M = new VoxelModel(L, HH + 6, T);
  const cx = L / 2;
  const zc = T / 2;
  const SPRING = 26;
  for (let z = 0; z < T; z++)
    for (let y = 0; y < HH; y++)
      for (let x = 0; x < L; x++) {
        const e = vnoise((x >> 1) * 0.4 + seed * 3, Math.floor(y / 3) * 0.6 + (z >> 1) * 0.6, 955) - 0.5;
        const ox = (x + 0.5 - cx) / (L / 2 - 1);
        const oy = Math.max(0, y + 0.5 - SPRING) / (HH - SPRING - 1);
        const ix = (x + 0.5 - cx) / (L / 2 - 10 + (y < SPRING ? (SPRING - y) * 0.06 : 0));
        const iy = Math.max(0, y + 0.5 - SPRING) / (HH - SPRING - 9);
        if (ox * ox + oy * oy > 1 + e * 0.2 || ix * ix + iy * iy < 1 + e * 0.14) continue;
        const thick = T / 2 - 1 - (y > SPRING + 14 ? 2 : 0) + e * 3 - (ox < 0 ? 0 : 1);
        if (Math.abs(z + 0.5 - zc) > thick) continue;
        if ((y + 3) % 11 >= 2 && Math.abs(z + 0.5 - zc) > thick - 0.9 && e > 0.1) continue;
        M.set(x, y, z, chalkFar(x, y, z, 956 + seed));
      }
  turfCap(M, SPRING + 12, seed, L, HH + 6, T);
  guanoRun(M, cx + 8, HH - 5, -2, 14, seed, L, T);
  guanoRun(M, cx - 11, HH - 9, T + 2, 10, seed + 1, L, T);
  return bundleJoined(M, 0.4, cx, 0, zc, 0.5);
}

/** An old hunters' brazier: three iron legs, a copper-rimmed bowl of coals, and the fire the storm has not put out. */
function buildBrazier() {
  const M = new VoxelModel(13, 22, 13);
  const c = 6;
  const IRON = 0x2c2a30;
  const IRON_HI = 0x4a484e;
  for (const [lx, lz] of [[c - 4, c - 3], [c + 4, c - 3], [c, c + 4]])
    for (let y = 0; y < 9; y++) M.set(lx + Math.sign(c - lx) * (y > 4 ? 1 : 0), y, lz + Math.sign(c - lz) * (y > 4 ? 1 : 0), y > 4 ? IRON_HI : IRON);
  for (let y = 8; y <= 11; y++) {
    const r = 2.2 + (y - 8) * 0.95;
    for (let z = 0; z < 13; z++)
      for (let x = 0; x < 13; x++) {
        const d = Math.hypot(x - c, z - c);
        if (d > r + 0.4) continue;
        if (d > r - 0.9 || y === 8) M.set(x, y, z, y === 11 ? SKY.copper : IRON);
        else if (y === 11) M.set(x, y, z, (x * 3 + z * 5) % 7 < 2 ? 0xffd060 : 0xff8a2a, true);
      }
  }
  // The fire: three tongues of it, yellow at the root, orange above, a red tip.
  for (const [fx, fz, hgt] of [[c, c, 8], [c - 2, c + 1, 5], [c + 2, c - 1, 6]])
    for (let y = 0; y < hgt; y++) {
      const t = y / hgt;
      const col = t < 0.4 ? 0xffe890 : t < 0.75 ? 0xffb040 : 0xff6a20;
      M.set(fx + (t > 0.6 ? 1 : 0), 12 + y, fz, col, true);
      if (t < 0.4) M.set(fx + 1, 12 + y, fz, 0xffb040, true);
    }
  return bundleJoined(M, 0.1, c + 0.5, 0, c + 0.5);
}

/** A fledgling's roost on a ledge: a rough ring of sticks, a bed of down, an egg, and white streaks down its front. */
function buildPerchNest() {
  const M = new VoxelModel(12, 6, 12);
  const c = 6;
  for (let z = 0; z < 12; z++)
    for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d < 3) M.set(x, 0, z, ROCK.down);
      else if (d < 5.2) {
        // The wall of sticks, laid in a few long runs.
        const a = Math.floor(((Math.atan2(z + 0.5 - c, x + 0.5 - c) + Math.PI) / (Math.PI * 2)) * 7);
        const hgt = 1 + ((a * 3) % 2) + (d < 4.2 ? 1 : 0);
        for (let y = 0; y < hgt; y++) M.set(x, y, z, (a + y) % 3 === 0 ? ROCK.stickHi : (a + y) % 3 === 1 ? ROCK.stick : ROCK.stickLo);
      }
    }
  for (const [x, y, z, col] of [[1, 2, 5, ROCK.drift], [10, 3, 7, ROCK.stickHi], [6, 2, 10, ROCK.stick], [4, 3, 1, ROCK.drift]]) for (let k = 0; k < 3; k++) M.set(x + (x < c ? -k : k) * 0.5, y + k * 0.4, z, col);
  for (let y = 1; y < 4; y++) for (let z = c - 1; z <= c; z++) for (let x = c - 2; x <= c - 1; x++) if (!(y === 3 && x === c - 2 && z === c)) M.set(x, y, z, y === 3 ? ROCK.eggHi : ROCK.egg);
  return bundleJoined(M, 0.12, c, 0, c);
}

/** A tuft of cliff-top grass bent by the wind, with a few heads of thrift. */
function buildThrift() {
  const M = new VoxelModel(12, 9, 12);
  for (let k = 0; k < 7; k++) {
    const x = 2 + Math.floor(hash3(k, 1, 2, 991) * 8);
    const z = 2 + Math.floor(hash3(k, 2, 2, 992) * 8);
    const hgt = 2 + Math.floor(hash3(k, 3, 2, 993) * 4);
    const col = k % 3 === 0 ? ROCK.turfHi : k % 3 === 1 ? ROCK.turf : ROCK.turfLo;
    for (let y = 0; y < hgt; y++) M.set(x, y, z, col);
    if (k % 3 === 0) {
      M.set(x, hgt, z, 0xe7a0bc);
      M.set(x + 1, hgt, z, 0xd98aa8);
    }
  }
  return bundleJoined(M, 0.09, 6, 0, 6, 0);
}

/** Blocks fallen from the cliff: a split slab of chalk on its side with a seam of flint, and the shards beside it. */
function buildFallenBlock() {
  const M = new VoxelModel(16, 8, 14);
  const slab = (x0, z0, sx, sy, sz, skew, seed) => {
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++)
        for (let x = 0; x < sx; x++) {
          // One corner sheared off, the top sloping.
          if (x + z * 0.5 < y * skew - 1 || y > sy - 1 - Math.floor(x * 0.25)) continue;
          const flint = z === Math.floor(sz * 0.4) && (x >> 1) % 2 === seed % 2;
          M.set(x0 + x, y, z0 + z, flint ? ROCK.flint : y === 0 ? ROCK.chalkLo : y >= sy - 2 - Math.floor(x * 0.25) ? ROCK.chalkHi : ROCK.chalkMid);
        }
  };
  slab(1, 2, 8, 6, 7, 0.9, 1);
  slab(10, 6, 5, 4, 5, 1.1, 2);
  slab(8, 0, 4, 2, 3, 0.5, 3);
  return bundleJoined(M, 0.14, 8, 0, 7);
}

/** A small loose feather for the wind to carry: a pale shaft, a slate vane with one white bar. */
function buildWindFeather() {
  const M = new VoxelModel(3, 1, 11);
  for (let z = 0; z < 11; z++) {
    M.set(1, 0, z, z < 2 ? SKY.goldLo : SKY.whiteHi);
    if (z >= 2 && z < 10) for (const x of [0, 2]) M.set(x, 0, z, z === 6 || z === 7 ? SKY.white : z > 8 ? SKY.slateLo : SKY.slateMid);
  }
  return bundleJoined(M, 0.2, 1.5, 0.5, 5.5, 0);
}

/** Where lightning struck the chalk: a star of soot with cracks running out of it, the glass in them still alight. */
function buildStrike(seed) {
  const S = 34;
  const M = new VoxelModel(S, 1, S);
  const c = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c;
      const dz = z + 0.5 - c;
      const d = Math.hypot(dx, dz) / c;
      const a = Math.atan2(dz, dx);
      const ray = Math.abs(Math.sin(a * 3.5 + seed + Math.sin(d * 9 + seed) * 0.5));
      const reach = 0.34 + Math.pow(1 - ray, 5) * 0.66;
      if (d > reach) continue;
      const h = hash3(x, seed, z, 843);
      // Soot thins to bare chalk at its edge.
      if (d > reach * 0.55 && h < (d / reach - 0.55) * 1.8 && ray > 0.12) continue;
      const vein = ray < 0.06 && d > 0.08 && d < 0.42 && (x + z) % 3 !== 0;
      if (vein) M.set(x, 0, z, d < 0.2 ? SKY.bolt : SKY.boltLo, true);
      else M.set(x, 0, z, J(d < 0.14 ? ROCK.scorch : d < 0.3 ? ROCK.scorchHi : 0x7c7a80, x, 0, z, 844, 0.06));
    }
  return bundle([[M, 0.14, c, 0, c]]);
}

/* ------------------------------- painted chalk ------------------------------- */

/** A fast fixed hash of two whole numbers and a salt, 0..1: the dice for every painted texel. */
function ih(x, z, s) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth noise 0..1 on those dice. */
function sn(x, z, s) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = ih(x0, z0, s);
  const b = ih(x0 + 1, z0, s);
  const c = ih(x0, z0 + 1, s);
  const d = ih(x0 + 1, z0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (a, b, v) => sat((v - a) / (b - a));

/** How much of the cliff one turn of its picture covers: 16 m along the wall, 32 m of height, 16 texels to the metre. */
const CLIFF_U = 16;
const CLIFF_V = 32;
/**
 * The beds of the chalk, bottom to top over those 32 m: soft beds a stride or so thick in three tones, and between
 * them thin hard bands that the weather has left standing proud as ledges. Painted on the cliff's picture and cut
 * into its faces from the same list, so paint and relief agree.
 */
const CLIFF_BEDS = (() => {
  const beds = [];
  let y = 0;
  for (let k = 0; y < CLIFF_V - 0.01; k++) {
    const hard = k % 5 === 2;
    let t = hard ? 0.3125 + Math.floor(seedHash(0xc11f, k, 1) * 3) * 0.0625 : 0.5 + Math.floor(seedHash(0xc11f, k, 1) * 14) * 0.0625;
    if (y + t > CLIFF_V - 0.4) t = CLIFF_V - y;
    const r = seedHash(0xc11f, k, 3);
    beds.push({ y0: y, y1: y + t, hard, tone: seedHash(0xc11f, k, 2), proud: hard ? 0.26 + r * 0.16 : r > 0.9 ? 0.16 : 0.08, flint: !hard && k % 5 === 1 });
    y += t;
  }
  return beds;
})();
const BED_AT = (() => {
  const a = new Uint8Array(CLIFF_V * 16);
  CLIFF_BEDS.forEach((b, k) => {
    for (let i = Math.round(b.y0 * 16); i < Math.round(b.y1 * 16); i++) a[i] = k;
  });
  return a;
})();
const bedAt = (y) => CLIFF_BEDS[BED_AT[Math.floor((((y % CLIFF_V) + CLIFF_V) % CLIFF_V) * 16) % BED_AT.length]];

function dataTexture(data, w, h, repeat) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * The picture every cliff face wears: the beds in cream, buff and grey-white, a dark seam between them, courses of
 * flint nodules, joints running down through a bed or two, rain-streaks and rust weeping from the flint.
 */
function paintCliff() {
  const TW = CLIFF_U * 16;
  const TH = CLIFF_V * 16;
  const data = new Uint8Array(TW * TH * 4);
  const wrap = (u) => ((u % TW) + TW) % TW;
  // Smooth noise that comes round to where it began after one turn of the picture.
  const round = (u, f, s) => {
    const t = u / TW;
    return sn(u * f, s, 3) * (1 - t) + sn((u - TW) * f, s, 3) * t;
  };
  const TONES = [[0xa9, 0xa0, 0x8a], [0xc6, 0xbe, 0xa7], [0xdc, 0xd6, 0xc5], [0xee, 0xea, 0xde]];
  // Joints: cracks that run down through a few beds.
  const joints = [];
  for (let k = 0; k < 46; k++) {
    const b0 = Math.floor(seedHash(0xc12a, k) * CLIFF_BEDS.length);
    const b1 = Math.min(CLIFF_BEDS.length - 1, b0 + (seedHash(0xc12a, k, 1) > 0.6 ? 2 : 0));
    joints.push({ u: Math.floor(seedHash(0xc12a, k, 2) * TW), v0: Math.round(CLIFF_BEDS[b0].y0 * 16), v1: Math.round(CLIFF_BEDS[b1].y1 * 16), s: k });
  }
  const jointAt = new Uint8Array(TW * TH);
  for (const j of joints) {
    let u = j.u;
    for (let v = j.v1 - 1; v >= j.v0; v--) {
      if (ih(v, j.s, 77) > 0.72) u += ih(v, j.s, 78) > 0.5 ? 1 : -1;
      jointAt[v * TW + wrap(u)] = 1;
    }
  }
  for (let v = 0; v < TH; v++) {
    const bed = CLIFF_BEDS[BED_AT[v]];
    const k = BED_AT[v];
    const inBed = v - Math.round(bed.y0 * 16);
    const thick = Math.round((bed.y1 - bed.y0) * 16);
    for (let u = 0; u < TW; u++) {
      // Tone: each bed has its own, drifting a little along the wall, lighter in the hard bands.
      const drift = round(u, 0.045, k * 3 + 1);
      let tone = bed.hard ? 2.4 + drift * 0.6 : 0.1 + bed.tone * 2.2 + (drift - 0.5) * 0.8;
      // Thin partings inside a thick bed.
      const part = !bed.hard && thick > 14 && (inBed === Math.round(thick * 0.4) || inBed === Math.round(thick * 0.72)) && ih(u >> 3, k, 61) > 0.35;
      tone = Math.max(0, Math.min(2.999, tone));
      const a = TONES[Math.floor(tone)];
      const b2 = TONES[Math.floor(tone) + 1];
      const f = tone - Math.floor(tone);
      let r = a[0] + (b2[0] - a[0]) * f;
      let g = a[1] + (b2[1] - a[1]) * f;
      let bl = a[2] + (b2[2] - a[2]) * f;
      // Chalk is soft: rounded lumps two or three texels across, shadowed below.
      const lump = ih(u >> 1, v >> 1, 62);
      let m = 0.95 + lump * 0.1 + (ih(u, v, 63) - 0.5) * 0.05;
      if (part) m *= 0.86;
      // The seam under each bed, heavier under a hard band (its own shadow).
      if (inBed === 0) m *= bed.hard ? 0.62 : ih(u >> 2, k, 64) > 0.18 ? 0.74 : 0.9;
      else if (inBed === 1 && bed.hard) m *= 0.84;
      else if (inBed === thick - 1 && bed.hard) m *= 1.07;
      // Rain streaks: grey weeping down the face, and paler runs where it has washed clean.
      const streak = round(u, 0.11, 7) * 0.7 + round(u, 0.31, 9) * 0.3;
      if (streak > 0.66) m *= 1 - (streak - 0.66) * 0.75 * (0.6 + 0.4 * sn(u * 0.2, v * 0.03, 11));
      else if (streak < 0.24) m *= 1 + (0.24 - streak) * 0.35;
      r *= m;
      g *= m;
      bl *= m;
      // Flint: a course of dark nodules low in the bed, each with a pale rind and rust weeping below it.
      if (bed.flint && inBed >= 2 && inBed <= 4) {
        const cell = u >> 2;
        const has = ih(cell, k, 65) > 0.42;
        const w = 2 + Math.floor(ih(cell, k, 66) * 3);
        const at = (u & 3) + (ih(cell, k, 67) > 0.5 ? 0 : 1);
        if (has && at < w && inBed - 2 < (w > 2 ? 2 : 1) + (ih(cell, k, 68) > 0.6 ? 1 : 0)) {
          const hi = inBed === 4 || at === 0;
          r = hi ? 0x6e : 0x45;
          g = hi ? 0x76 : 0x4b;
          bl = hi ? 0x88 : 0x5a;
        }
      } else if (bed.flint && inBed < 2 && ih(u >> 2, k, 65) > 0.6 && ih(u, v, 69) > 0.4) {
        r *= 0.93;
        g *= 0.84;
        bl *= 0.7;
      }
      if (jointAt[v * TW + u]) {
        r *= 0.6;
        g *= 0.6;
        bl *= 0.62;
      } else if (jointAt[v * TW + wrap(u - 1)]) {
        r *= 1.06;
        g *= 1.06;
        bl *= 1.06;
      }
      // Pits and pocks.
      if (ih(u, v, 70) > 0.988) {
        r *= 0.7;
        g *= 0.7;
        bl *= 0.72;
      }
      const o = (v * TW + u) * 4;
      data[o] = Math.min(255, r);
      data[o + 1] = Math.min(255, g);
      data[o + 2] = Math.min(255, bl);
      data[o + 3] = 255;
    }
  }
  return dataTexture(data, TW, TH, true);
}

/** Texels to the metre of the painted ground (the props' voxels are about this size). */
const PX = 8;

/**
 * The picture the whole den's ground wears, floor and cliff tops both: worn chalk slabs and their joints, scree and
 * shadow at the foot of the walls, the scoured ring where Skyrend fights and the litter swept to its edge, turf,
 * thrift and bare chalk on the tops, old scorch stars, bones, feathers, guano, and rain puddles (marked in the alpha
 * channel so the ground's material can make them catch the sky).
 */
function* paintGround(open, hall, H, seen, puddles, sites) {
  const TW = W * PX;
  const TH = D * PX;
  const data = new Uint8Array(TW * TH * 4);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const rx = V.ring.x - OX;
  const rz = V.ring.z - OZ;
  const ex = V.eyrie.x - OX;
  const ez = V.eyrie.z - OZ;
  const cell = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? z * W + x : -1);
  // Which puddle a cell may be under.
  const wet = new Int16Array(W * D).fill(-1);
  puddles.forEach(([px, pz, pr], k) => {
    for (let z = Math.floor(pz - pr - 1); z <= pz + pr + 1; z++)
      for (let x = Math.floor(px - pr - 1); x <= px + pr + 1; x++) {
        const i = cell(x, z);
        if (i >= 0) wet[i] = k;
      }
  });
  // The slow noises are worked out once at each corner of the cells and eased across them.
  const VW = W + 1;
  const grid = (fn) => {
    const g = new Float32Array(VW * (D + 1));
    for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) g[z * VW + x] = fn(x, z);
    return g;
  };
  const ease = (g, i, u, v) => g[i] + (g[i + 1] - g[i]) * u + (g[i + VW] - g[i]) * v + (g[i] - g[i + 1] - g[i + VW] + g[i + VW + 1]) * u * v;
  const gBroad = grid((x, z) => sn(x * 0.11, z * 0.11, 31));
  const gMid = grid((x, z) => sn(x * 0.45, z * 0.45, 32));
  const gWarp = grid((x, z) => sn(x * 0.45, z * 0.45, 34));
  const gDamp = grid((x, z) => sn(x * 0.2 + 9, z * 0.2, 35));
  const gGreen = grid((x, z) => sn(x * 0.33, z * 0.33, 36));
  const gTurf = grid((x, z) => sn(x * 0.27, z * 0.27, 38));
  const gDrift = grid((x, z) => sn(x * 0.3 + 4, z * 0.3, 73));
  const gOut = grid((x, z) => sn(x * 0.21 + 7, z * 0.21, 76));
  const gWorn = grid((x, z) => {
    let worn = 0;
    for (let k = 0; k < V.path.length - 1; k++) worn = Math.max(worn, 1 - segDist(x, z, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]) / 3.4);
    return worn;
  });
  const vor = { e: 0, id: 0 };
  const slabs = (x, z, G, seed) => {
    const gx = Math.floor(x / G);
    const gz = Math.floor(z / G);
    let d1 = 99;
    let d2 = 99;
    let id = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const cx = gx + i;
        const cz = gz + j;
        const dx = Math.abs(x - (cx + 0.18 + ih(cx, cz, seed) * 0.64) * G);
        const dz = Math.abs(z - (cz + 0.18 + ih(cx, cz, seed + 1) * 0.64) * G);
        // Squarer than a true Voronoi cell: slabs, not soap bubbles.
        const d = Math.max(dx, dz) * 0.55 + (dx + dz) * 0.32;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = ih(cx, cz, seed + 2);
        } else if (d < d2) d2 = d;
      }
    vor.e = d2 - d1;
    vor.id = id;
  };
  const near = [];
  for (let cz = 0; cz < D; cz++) {
    // (Painted a few rows at a time: see the den's `paintSome`.)
    if (cz % 3 === 0) yield;
    for (let cx = 0; cx < W; cx++) {
      const ci = cz * W + cx;
      const h = H[ci];
      if (h < FLOOR - 6 || !seen[ci]) {
        // Never drawn, but the far-off copies of the picture blend it in: turf out of sight, chalk down the drop.
        const far = h < FLOOR - 6 ? [138, 134, 122] : [84, 106, 62];
        for (let tz = 0; tz < PX; tz++)
          for (let tx = 0; tx < PX; tx++) {
            const o = ((cz * PX + tz) * TW + cx * PX + tx) * 4;
            data[o] = far[0];
            data[o + 1] = far[1];
            data[o + 2] = far[2];
          }
        continue;
      }
      const gi = cz * VW + cx;
      const isFloor = open[ci] === 1;
      const inArena = Math.hypot(cx + 0.5 - hx, cz + 0.5 - hz) < V.hall.r - 3;
      // The cells round this one that shape its paint: walls for a floor, drops and steps up for a top.
      near.length = 0;
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          if (!i && !j) continue;
          const ni = cell(cx + i, cz + j);
          const nh = ni < 0 ? WALL : H[ni];
          const kind = isFloor ? (ni < 0 || !open[ni] ? 1 : 0) : nh < h - 1.001 ? 1 : nh > h + 1.001 ? 2 : 0;
          if (kind) near.push(cx + i, cz + j, kind);
        }
      for (let tz = 0; tz < PX; tz++)
        for (let tx = 0; tx < PX; tx++) {
          const px = cx * PX + tx;
          const pz = cz * PX + tz;
          const x = cx + (tx + 0.5) / PX;
          const z = cz + (tz + 0.5) / PX;
          let dA = 2.5;
          let dB = 2.5;
          for (let n = 0; n < near.length; n += 3) {
            const ddx = Math.max(near[n] - x, 0, x - near[n] - 1);
            const ddz = Math.max(near[n + 1] - z, 0, z - near[n + 1] - 1);
            const d = Math.hypot(ddx, ddz);
            if (near[n + 2] === 1) {
              if (d < dA) dA = d;
            } else if (d < dB) dB = d;
          }
          const dice = ih(px, pz, 5);
          const gu = (tx + 0.5) / PX;
          const gv = (tz + 0.5) / PX;
          const broad = ease(gBroad, gi, gu, gv);
          const mid = ease(gMid, gi, gu, gv);
          let r;
          let g;
          let b;
          let alpha = 0;
          if (isFloor) {
            // ------------------------------------------------------------------ the floor
            const dWall = dA;
            const worn = Math.max(0, ease(gWorn, gi, gu, gv));
            const rr = Math.hypot(x - rx, z - rz) + (sn(Math.atan2(z - rz, x - rx) * 5, 3, 33) - 0.5) * 1.3;
            const dNest = Math.hypot(x - ex, z - ez);
            const ring = hall[ci] ? ramp(23.2, 21.6, rr) : 0;
            const scoured = Math.max(worn * 0.8, ring);
            slabs(x + (mid - 0.5) * 0.6, z + (ease(gWarp, gi, gu, gv) - 0.5) * 0.6, 2.3, 41);
            const tone = vor.id;
            const edge = vor.e;
            // One slab in three has shattered into smaller pieces.
            let hair = 9;
            if (tone > 0.76) {
              slabs(x, z, 0.85, 57);
              hair = vor.e;
            }
            let v = 0.82 + tone * 0.2 + (broad - 0.5) * 0.14 + scoured * 0.1;
            r = 212 * v;
            g = 200 * v;
            b = 174 * v;
            // The joints between slabs; fewer and finer where feet and talons have ground the chalk smooth.
            if (edge < 0.1 && ih(Math.floor(tone * 9999), 1, 42) > scoured * 0.5) {
              const m = edge < 0.05 ? 0.56 : 0.76;
              r *= m;
              g *= m;
              b *= m * 1.03;
            } else if (hair < 0.05) {
              r *= 0.85;
              g *= 0.85;
              b *= 0.87;
            } else if (edge < 0.22 && dice > 0.5) {
              r *= 1.035;
              g *= 1.035;
              b *= 1.035;
            }
            // Damp: darker, bluer blotches in the lee.
            const damp = ramp(0.56, 0.74, ease(gDamp, gi, gu, gv)) * (1 - scoured * 0.7);
            r *= 1 - damp * 0.2;
            g *= 1 - damp * 0.15;
            b *= 1 - damp * 0.08;
            // Lichen and algae creep out from the foot of the walls.
            const green = ramp(0.5, 0.8, ease(gGreen, gi, gu, gv)) * ramp(2.3, 0.5, dWall) * (1 - scoured);
            if (green > 0 && dice < green * 0.8) {
              const y = ih(px >> 1, pz >> 1, 43) > 0.75;
              r = r * 0.5 + (y ? 168 : 112) * 0.5;
              g = g * 0.5 + (y ? 160 : 132) * 0.5;
              b = b * 0.5 + (y ? 96 : 100) * 0.5;
            }
            let turf = 0;
            if (hall[ci]) {
              // Inside the ring: scuffs running round with the fight.
              const scuff = Math.sin(rr * 2.6 + sn(x * 0.3, z * 0.3, 37) * 5);
              if (ring > 0.5 && scuff > 0.82 && ih(px >> 2, pz >> 1, 44) > 0.45) {
                r *= 0.93;
                g *= 0.93;
                b *= 0.94;
              }
              // Its edge: a trampled, dirty band, then the litter swept out of it.
              const band = ramp(21.2, 22.4, rr) * ramp(25.6, 24.2, rr);
              r *= 1 - band * 0.3;
              g *= 1 - band * 0.31;
              b *= 1 - band * 0.29;
              const berm = ramp(23.4, 24.6, rr) * ramp(27.6, 25.6, rr);
              if (berm > 0 && ih(px >> 1, pz >> 1, 45) < berm * 0.46) {
                const lit = ih(px >> 1, pz >> 1, 46);
                const top = (pz & 1) === 0;
                const c = lit > 0.8 ? [232, 220, 192] : lit > 0.45 ? [236, 232, 220] : [120, 116, 104];
                r = top ? c[0] : c[0] * 0.55;
                g = top ? c[1] : c[1] * 0.55;
                b = top ? c[2] : c[2] * 0.58;
              }
              // Beyond it, thin wet turf, thrift and lichen out to the cliffs; none round the nest or on the way in.
              turf = ramp(25.6, 27.6, rr + (mid - 0.5) * 2.6) * ramp(8.5, 11, dNest) * (1 - ramp(0.25, 0.6, worn)) * ramp(0.2, 0.75, dWall + mid * 0.4);
              // Round the nest: down and droppings.
              const mess = ramp(12, 7.5, dNest);
              if (mess > 0 && dice < mess * 0.2) {
                const w = 0.75 + ih(px, pz, 47) * 0.25;
                r = 238 * w;
                g = 238 * w;
                b = 232 * w;
              }
            } else {
              // In the galleries turf holds on only in corners out of the wind.
              turf = ramp(0.62, 0.78, ease(gTurf, gi, gu, gv)) * ramp(1.5, 0.5, dWall) * (1 - ramp(0.1, 0.4, worn));
            }
            if (turf > 0 && ih(px, pz, 48) < turf * 1.15) {
              const t = ih(px >> 1, pz, 49);
              const c = t > 0.8 ? [128, 146, 88] : t > 0.4 ? [98, 120, 72] : [78, 100, 62];
              r = c[0];
              g = c[1];
              b = c[2];
              if (ih(px >> 1, pz >> 1, 50) > 0.965 && ease(gDrift, gi, gu, gv) > 0.55) {
                r = 222;
                g = 146;
                b = 172;
              }
            }
            // Scree at the foot of the walls: pale chips, each with its shadow under it.
            const scree = ramp(1.5, 0.2, dWall) * (0.35 + mid * 0.65);
            if (scree > 0 && ih(px >> 1, pz >> 1, 51) < scree * 0.42) {
              const lit = ih(px >> 1, pz >> 1, 52);
              const top = (pz & 1) === 0;
              const c = lit > 0.86 ? [84, 90, 104] : lit > 0.4 ? [226, 222, 208] : [188, 182, 166];
              r = top ? c[0] : c[0] * 0.56;
              g = top ? c[1] : c[1] * 0.56;
              b = top ? c[2] : c[2] * 0.6;
            }
            // Loose grit everywhere, thinner where it is swept.
            if (dice > 0.985 - (1 - scoured) * 0.012) {
              r *= 0.72;
              g *= 0.72;
              b *= 0.74;
            } else if (dice < 0.012) {
              r = Math.min(255, r * 1.12);
              g = Math.min(255, g * 1.12);
              b = Math.min(255, b * 1.12);
            }
            // The shadow of the wall on the ground at its foot.
            const ao = 0.6 + 0.4 * ramp(0, 1.25, dWall);
            r *= ao;
            g *= ao;
            b *= ao * 1.02;
            // Rain puddles: a pale wet rim, then water that darkens toward the middle and holds the sky.
            const wk = wet[ci];
            if (wk >= 0) {
              const [qx, qz, qr, qs] = puddles[wk];
              const d = Math.hypot(x - qx, z - qz) + (sn(x * 1.1, z * 1.1, 60 + qs) - 0.5) * qr * 0.9;
              if (d < qr + 0.3) {
                r *= 0.8;
                g *= 0.82;
                b *= 0.86;
              }
              if (d < qr) {
                const deep = ramp(qr, qr * 0.35, d);
                r = 92 - deep * 50;
                g = 106 - deep * 50;
                b = 122 - deep * 42;
                if (ih(px >> 2, pz, 53) > 0.9 && deep > 0.3) {
                  r += 60;
                  g += 66;
                  b += 70;
                }
                alpha = 110 + deep * 145;
              }
            }
          } else {
            // ------------------------------------------------------------------ the cliff tops
            const dEdge = dA;
            const dUp = dB;
            const low = h < FLOOR + 1.2;
            const lee = sn(x * 0.9 + z * 0.45, (z - x * 0.5) * 0.22, 71);
            const t = lee * 0.6 + mid * 0.4 + (dice - 0.5) * 0.25;
            const c = t > 0.66 ? [116, 134, 80] : t > 0.47 ? [92, 114, 68] : t > 0.3 ? [76, 98, 60] : [62, 82, 54];
            r = c[0];
            g = c[1];
            b = c[2];
            // Tussocks: a dark root and a pale wind-bent top.
            const tus = ih(px >> 1, (pz + (px >> 1)) >> 2, 72);
            if (tus > 0.86) {
              const k = (pz + (px >> 1)) & 3;
              const m = k === 0 ? 1.28 : k === 3 ? 0.66 : 1;
              r *= m;
              g *= m;
              b *= m;
            }
            // Thrift in drifts, a few white campion and yellow vetch.
            const drift = ease(gDrift, gi, gu, gv);
            if (drift > 0.6 && ih(px >> 1, pz >> 1, 74) > 0.86) {
              const k = ih(px >> 1, pz >> 1, 75);
              if (k > 0.3) {
                r = (px + pz) & 1 ? 226 : 204;
                g = (px + pz) & 1 ? 150 : 118;
                b = (px + pz) & 1 ? 178 : 152;
              } else if (k > 0.12) {
                r = 236;
                g = 236;
                b = 222;
              } else {
                r = 222;
                g = 200;
                b = 96;
              }
            }
            // Bare chalk: along every edge where the turf has slumped away, on outcrops, and on low broken ground.
            const out = ease(gOut, gi, gu, gv);
            let bare = Math.max(ramp(0.5 + mid * 0.55, 0.12 + mid * 0.3, dEdge), ramp(0.69, 0.76, out) * 0.95);
            if (low || inArena) bare = Math.max(bare, 0.75 + mid * 0.5);
            const soil = bare > 0.02 && bare < 0.5;
            if (bare >= 0.5 || (soil && dice < bare * 1.3)) {
              slabs(x, z, 1.5, 81);
              const v = 0.9 + vor.id * 0.16 + (dice - 0.5) * 0.06;
              r = 214 * v;
              g = 208 * v;
              b = 190 * v;
              if (vor.e < 0.08) {
                r *= 0.64;
                g *= 0.64;
                b *= 0.66;
              }
              if (ih(px >> 1, pz >> 1, 82) > 0.9) {
                const top = (pz & 1) === 0;
                r *= top ? 1.1 : 0.6;
                g *= top ? 1.1 : 0.6;
                b *= top ? 1.1 : 0.62;
              }
            } else if (soil) {
              r = 122;
              g = 108;
              b = 84;
            }
            // A slump crack running along behind the edge.
            if (dEdge > 0.64 && dEdge < 0.76 && ease(gWarp, gi, gu, gv) > 0.56 && bare < 0.5 && ih(px >> 2, pz >> 2, 78) > 0.3) {
              r *= 0.62;
              g *= 0.6;
              b *= 0.6;
            }
            // Shadow at the foot of the step up behind.
            const ao = 0.62 + 0.38 * ramp(0, 1.1, dUp);
            r *= ao;
            g *= ao;
            b *= ao * 1.02;
          }
          const o = (pz * TW + px) * 4;
          data[o] = r > 255 ? 255 : r;
          data[o + 1] = g > 255 ? 255 : g;
          data[o + 2] = b > 255 ? 255 : b;
          data[o + 3] = alpha;
        }
    }
  }
  yield;

  /* Things lying on it, drawn over the ground a texel at a time. `on` 1 keeps to the floor, 0 to the tops. */
  const dot = (fx, fz, r, g, b, a, on) => {
    const px = Math.floor(fx * PX);
    const pz = Math.floor(fz * PX);
    if (px < 0 || pz < 0 || px >= TW || pz >= TH) return;
    const ci = (pz >> 3) * W + (px >> 3);
    if (H[ci] < FLOOR - 6 || open[ci] !== on) return;
    const o = (pz * TW + px) * 4;
    if (data[o + 3] > 0 && on) return;
    data[o] += (r - data[o]) * a;
    data[o + 1] += (g - data[o + 1]) * a;
    data[o + 2] += (b - data[o + 2]) * a;
  };
  const T = 1 / PX;
  for (const s of sites) {
    const { x, z, seed: sd } = s;
    const on = s.on ?? 1;
    if (s.kind === 'feather') {
      // A shed feather: a pale shaft, a slate vane barred white, a dark tip, and its shadow.
      const ca = Math.cos(s.a);
      const sa = Math.sin(s.a);
      const len = s.len;
      for (let k = 0; k < len; k++) {
        const w = k < 2 || k > len - 2 ? 0 : 1;
        for (let q = -w; q <= w; q++) {
          const fx = x + (ca * k - sa * q) * T;
          const fz = z + (sa * k + ca * q) * T;
          if (q === 0) dot(fx + T, fz + T, 40, 40, 48, 0.4, on);
          const c = k < 2 ? [200, 168, 96] : q === 0 ? [236, 240, 244] : k > len - 3 ? [38, 52, 74] : (k >> 1) % 2 ? [208, 216, 228] : [70, 92, 126];
          dot(fx, fz, c[0], c[1], c[2], 1, on);
        }
      }
    } else if (s.kind === 'bone') {
      // An old bone, knuckled at both ends, or a few ribs; some lie in the dark stain of what they were.
      // (A rib cage lies square to the texels: turned, its close-set ribs would break up into a checker.)
      const turn = s.ribs ? Math.round(s.a / (Math.PI / 2)) * (Math.PI / 2) : s.a;
      const ca = s.ribs ? Math.round(Math.cos(turn)) : Math.cos(turn);
      const sa = s.ribs ? Math.round(Math.sin(turn)) : Math.sin(turn);
      if (s.stain)
        for (let j = -7; j <= 7; j++)
          for (let i = -7; i <= 7; i++) {
            const d = Math.hypot(i, j) / 7 + (ih(i + sd, j, 91) - 0.5) * 0.5;
            if (d < 1) dot(x + i * T, z + j * T, 96, 70, 60, 0.42 * (1 - d * 0.6), on);
          }
      if (s.ribs) {
        for (let rb = 0; rb < 4; rb++)
          for (let k = -4; k <= 4; k++) {
            const bx = rb * 2 - 3;
            const bz = k;
            const bow = Math.round((1 - (k * k) / 16) * 1.4);
            const fx = x + (ca * (bx + bow * 0.3) - sa * bz) * T;
            const fz = z + (sa * (bx + bow * 0.3) + ca * bz) * T;
            dot(fx + T, fz + T, 50, 46, 44, 0.45, on);
            dot(fx, fz, 232, 222, 196, 1, on);
          }
      } else {
        for (let k = 0; k < s.len; k++) {
          const end = k < 1 || k > s.len - 2;
          for (let q = end ? -1 : 0; q <= (end ? 1 : 0); q++) {
            const fx = x + (ca * k - sa * q) * T;
            const fz = z + (sa * k + ca * q) * T;
            dot(fx + T, fz + T, 50, 46, 44, 0.45, on);
            dot(fx, fz, end ? 210 : 236, end ? 198 : 226, end ? 170 : 200, 1, on);
          }
        }
      }
    } else if (s.kind === 'scorch') {
      // Where lightning fell long ago: a star of soot the rain has half washed out.
      const R = Math.ceil(s.r * PX);
      for (let j = -R; j <= R; j++)
        for (let i = -R; i <= R; i++) {
          const d = Math.hypot(i, j) / R;
          const a = Math.atan2(j, i);
          const ray = Math.abs(Math.sin(a * 3.5 + sd + Math.sin(d * 7 + sd) * 0.5));
          const reach = 0.3 + (1 - ray) * (1 - ray) * (1 - ray) * 0.7;
          if (d > reach) continue;
          const n = ih(i + sd * 7, j, 92);
          if (n < d / reach - 0.35) continue;
          dot(x + i * T, z + j * T, 52, 50, 58, s.strength * (1 - (d / reach) * 0.55), on);
        }
    } else if (s.kind === 'rake') {
      // Three talon gouges, side by side.
      const ca = Math.cos(s.a);
      const sa = Math.sin(s.a);
      for (let q = -1; q <= 1; q++)
        for (let k = 0; k < s.len - Math.abs(q) * 2; k++) {
          const bend = Math.round(Math.sin(k * 0.25) * 1.2);
          const fx = x + (ca * (k + Math.abs(q)) - sa * (q * 2.4 + bend * 0.5)) * T;
          const fz = z + (sa * (k + Math.abs(q)) + ca * (q * 2.4 + bend * 0.5)) * T;
          dot(fx, fz, 104, 98, 88, 0.8, on);
          dot(fx + T * 0.8, fz + T * 0.8, 240, 236, 224, 0.5, on);
        }
    } else if (s.kind === 'guano') {
      // White droppings splashed under a roost: a thick middle and thrown streaks.
      const R = Math.ceil(s.r * PX);
      for (let j = -R; j <= R; j++)
        for (let i = -R; i <= R; i++) {
          const d = Math.hypot(i, j) / R;
          const a = Math.atan2(j, i);
          const reach = 0.4 + Math.abs(Math.sin(a * 2.5 + sd)) * 0.6;
          if (d > reach || ih(i + sd * 3, j, 93) < d * 0.9) continue;
          const w = 0.8 + ih(i, j + sd, 94) * 0.2;
          dot(x + i * T, z + j * T, 240 * w, 240 * w, 230 * w, 0.92, on);
        }
    } else if (s.kind === 'nest') {
      // A fledgling's scrape on the turf: a ring of sticks, a bed of down, a blue egg or two.
      for (let j = -6; j <= 6; j++)
        for (let i = -6; i <= 6; i++) {
          const d = Math.hypot(i, j);
          if (d > 6.2) continue;
          const n = ih(i + sd * 5, j, 95);
          if (d > 3.6) {
            if (n > 0.2) dot(x + i * T, z + j * T, n > 0.7 ? 138 : n > 0.45 ? 106 : 74, n > 0.7 ? 110 : n > 0.45 ? 82 : 58, n > 0.7 ? 74 : n > 0.45 ? 54 : 40, 1, on);
          } else dot(x + i * T, z + j * T, n > 0.5 ? 214 : 188, n > 0.5 ? 220 : 194, n > 0.5 ? 230 : 208, 1, on);
        }
      for (const [i, j] of [[-1, 0], [1, 1]]) {
        if (sd % 3 === 0 && i > 0) continue;
        for (const [a2, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(x + (i * 1.6 + a2) * T, z + (j * 1.4 + b2) * T, a2 + b2 === 0 ? 230 : 150, a2 + b2 === 0 ? 242 : 190, a2 + b2 === 0 ? 248 : 214, 1, on);
      }
    } else if (s.kind === 'burn') {
      // Turf burnt brown and black round a strike.
      const R = Math.ceil(s.r * PX);
      for (let j = -R; j <= R; j++)
        for (let i = -R; i <= R; i++) {
          const d = Math.hypot(i, j) / R + (ih(i + sd, j, 96) - 0.5) * 0.4;
          if (d > 1) continue;
          const c = d < 0.3 ? [40, 38, 42] : d < 0.65 ? [78, 66, 50] : [112, 104, 64];
          dot(x + i * T, z + j * T, c[0], c[1], c[2], 0.85, on);
        }
    }
  }
  return dataTexture(data, TW, TH, false);
}

/**
 * Makes a lit material answer the storm: far lightning washes over whatever stands high (cliff faces and tops, not
 * the floor a hunter fights on) from the side it flashed on, and painted puddles (the map's alpha) hold a moving
 * piece of sky and wink with every flash.
 */
function stormLit(material, storm, hasMap) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uStormFlash = storm.flash;
    shader.uniforms.uStormDir = storm.dir;
    shader.uniforms.uStormT = storm.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStormWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvStormWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vStormWorld;
uniform float uStormFlash;
uniform vec3 uStormDir;
uniform float uStormT;
float stormHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float stormNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(stormHash(i), stormHash(i + vec2(1.0, 0.0)), f.x), mix(stormHash(i + vec2(0.0, 1.0)), stormHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float high = smoothstep(${(FLOOR + 1.2).toFixed(1)}, ${(FLOOR + 7).toFixed(1)}, vStormWorld.y);
  float toward = max(dot(normal, uStormDir), 0.0);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.62, 0.78, 1.0) * uStormFlash * high * (0.3 + 0.7 * toward);
  ${hasMap ? `#ifdef USE_MAP
  float wet = texture2D(map, vMapUv).a;
  if (wet > 0.02) {
    vec2 q = floor(vStormWorld.xz * 8.0) / 8.0;
    float sky = stormNoise(q * 0.9 + vec2(uStormT * 0.35, uStormT * 0.2)) * 0.6 + stormNoise(q * 2.3 - vec2(uStormT * 0.5, 0.0)) * 0.4;
    // Rain rings: each patch of water is struck in its own time.
    vec2 cellId = floor(q * 1.6);
    float ph = fract(uStormT * 0.9 + stormHash(cellId));
    float ringD = abs(length(fract(q * 1.6) - 0.5) - ph * 0.5);
    float ring = (1.0 - smoothstep(0.0, 0.09, ringD)) * (1.0 - ph);
    totalEmissiveRadiance += wet * (vec3(0.30, 0.38, 0.52) * (0.02 + 0.42 * sky * sky * sky) + vec3(0.5, 0.58, 0.7) * ring * 0.3 + vec3(0.62, 0.78, 1.0) * uStormFlash * 0.22);
  }
  #endif` : ''}
}`);
  };
  material.customProgramCacheKey = () => `aerie-storm-${hasMap ? 'map' : 'plain'}`;
  return material;
}

/** Where the terrain really puts the corner (vx, vz) of the cell (cx, cz): it welds a top down to a neighbour up to a stride lower. */
function weldY(H, cx, cz, vx, vz) {
  const wh = H[cz * W + cx];
  let y = wh;
  for (const [ax, az] of [[vx - 1, vz - 1], [vx - 1, vz], [vx, vz - 1], [vx, vz]]) {
    if ((ax === cx && az === cz) || ax < 0 || az < 0 || ax >= W || az >= D) continue;
    const drop = wh - H[az * W + ax];
    if (drop <= 0 || drop > 1.001) continue;
    y = Math.min(y, H[az * W + ax]);
  }
  return y;
}

/** How far the beds have dipped at a column of rock: gently across the den, so courses run on from face to face. */
const cliffDip = (ax, az) => Math.round((vnoise(ax * 0.07, az * 0.07, 301) * 2.4 + ax * 0.02) * 8) / 8;

/**
 * The skin of the cliffs. Every wall face of the terrain is clad in the chalk's picture and cut into relief by its
 * beds: soft beds lie back, hard bands stand out as ledges with a lit top and a shadow under them, buttresses swell
 * out of the wall, scree banks its foot and a sod of turf hangs over its brow. Where fledglings perch the ledge is
 * wider and the rock below is streaked white. One mesh for each third of the den.
 */
function buildCliffSkin(H, seen, material, perches) {
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const hAt = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? null : H[z * W + x]);
  const cache = new Map();
  /** The face the cell (x, z) sees when it looks at its higher neighbour in direction d, or null. */
  const faceOf = (x, z, d) => {
    const key = (z * W + x) * 4 + d;
    if (cache.has(key)) return cache.get(key);
    let f = null;
    const lo = hAt(x, z);
    const [dx, dz] = DIRS[d];
    const hi = hAt(x + dx, z + dz);
    if (lo != null && hi != null && hi - lo > 1.001 && hi > FLOOR - 5 && seen[z * W + x]) {
      const ax = x + dx;
      const az = z + dz;
      const tall = hi - Math.max(lo, FLOOR);
      const p = perches.get(key);
      // The two ends of the border between the cells, where the terrain has welded each top.
      const ex = dx ? 0 : 1;
      const ez = dx ? 1 : 0;
      const vx = dx > 0 ? x + 1 : x;
      const vz = dz > 0 ? z + 1 : z;
      const top = [weldY(H, ax, az, vx, vz), weldY(H, ax, az, vx + ex, vz + ez)];
      const foot = Math.min(weldY(H, x, z, vx, vz), weldY(H, x, z, vx + ex, vz + ez));
      f = {
        lo: Math.max(foot, FLOOR - 13) - 0.12,
        hi: Math.min(top[0], top[1]),
        top,
        dip: cliffDip(ax, az),
        // A buttress: this column of rock stands out from the wall for most of its height.
        butt: tall > 4 && lo > FLOOR - 1 && hash3(ax, 5, az, 931) > 0.88 ? lo + tall * (0.5 + hash3(ax, 6, az, 932) * 0.3) : -99,
        skirt: lo > FLOOR - 1 ? lo + 0.4 : -99,
        reach: lo > FLOOR - 1 ? lo + 2.3 : -99,
        lip: hi > FLOOR + 2.2 ? Math.min(top[0], top[1]) - 0.26 : 99,
        perch: p && p.perch ? p.y : -99,
        guano: p ? p.guano : 0,
        guanoY: p ? p.y : 0,
        seed: vnoise(ax * 0.23 + d * 7, az * 0.23, 933),
      };
    }
    cache.set(key, f);
    return f;
  };
  const proudAt = (f, y) => {
    if (y > f.lip) return 0.2;
    let p = bedAt(y - f.dip).proud;
    if (y < f.butt) p += 0.26;
    if (y < f.skirt) p = Math.max(p, 0.3);
    if (y < f.perch && y > f.perch - 0.4) p = Math.max(p, 0.6);
    // Within a hunter's height of walkable ground nothing stands out further than a hunter's own half-width, so a
    // body pressed to the wall is not swallowed by a ledge. (The walls a hunter is stopped by are untouched.)
    if (y < f.reach) p = Math.min(p, 0.3);
    return p;
  };
  const meshes = [];
  const BANDS = 3;
  const ys = [];
  for (let band = 0; band < BANDS; band++) {
    const pos = [];
    const nor = [];
    const col = [];
    const uv = [];
    const idx = [];
    /** A quad through four points given in any winding; it is turned to face along n. */
    const quad = (P, n, cols, uvs) => {
      const ax = P[1][0] - P[0][0];
      const ay = P[1][1] - P[0][1];
      const az = P[1][2] - P[0][2];
      const bx = P[3][0] - P[0][0];
      const by = P[3][1] - P[0][1];
      const bz = P[3][2] - P[0][2];
      const flip = (ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2] < 0;
      const base = pos.length / 3;
      for (let k = 0; k < 4; k++) {
        pos.push(P[k][0] + OX, P[k][1], P[k][2] + OZ);
        nor.push(n[0], n[1], n[2]);
        col.push(cols[k][0], cols[k][1], cols[k][2]);
        uv.push(uvs[k][0], uvs[k][1]);
      }
      if (flip) idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const z0 = Math.floor((D * band) / BANDS);
    const z1 = Math.floor((D * (band + 1)) / BANDS);
    for (let z = z0; z < z1; z++)
      for (let x = 0; x < W; x++)
        for (let d = 0; d < 4; d++) {
          const f = faceOf(x, z, d);
          if (!f) continue;
          const [dx, dz] = DIRS[d];
          const ex = dx ? 0 : 1;
          const ez = dx ? 1 : 0;
          // The border between the two cells, and how far along the wall this face lies (for the picture).
          const bx = dx > 0 ? x + 1 : x;
          const bz = dz > 0 ? z + 1 : z;
          const along = dx ? z + OZ : x + OX + 5.3;
          const sides = [faceOf(x - ex, z - ez, d), faceOf(x + ex, z + ez, d)];
          // Where the rock turns an outward corner its other flank is a face too: the two skins run on to meet.
          const turn = [null, null];
          for (let s = 0; s < 2; s++) {
            if (sides[s]) continue;
            const sg = s ? 1 : -1;
            turn[s] = faceOf(x + dx + sg * ex, z + dz + sg * ez, DIRS.findIndex(([qx, qz]) => qx === -sg * ex && qz === -sg * ez));
          }
          // Where the face changes: every bed, the buttress top, the scree bank, the perch and the turf lip.
          ys.length = 0;
          ys.push(f.lo, f.hi);
          for (const y of [f.butt, f.skirt, f.reach, f.lip, f.perch, f.perch - 0.4]) if (y > f.lo + 0.05 && y < f.hi - 0.05) ys.push(y);
          for (let y = f.lo; y < f.hi; ) {
            const b = bedAt(y - f.dip + 0.001);
            const top = Math.max(y + 0.03, y + (b.y1 - ((((y - f.dip + 0.001) % CLIFF_V) + CLIFF_V) % CLIFF_V)));
            if (top > f.lo + 0.05 && top < f.hi - 0.05) ys.push(top);
            y = top + 0.002;
          }
          ys.sort((a, b) => a - b);
          const bands = [];
          for (let k = 0; k < ys.length - 1; k++) {
            if (ys[k + 1] - ys[k] < 0.04) continue;
            const p = proudAt(f, (ys[k] + ys[k + 1]) / 2);
            const last = bands[bands.length - 1];
            if (last && Math.abs(last.p - p) < 0.005 && last.lip === ys[k] >= f.lip - 0.01) last.y1 = ys[k + 1];
            else bands.push({ y0: last ? last.y1 : ys[k], y1: ys[k + 1], p, lip: ys[k] >= f.lip - 0.01 });
          }
          const at = (e, y, p) => [bx - dx * p + ex * e, y, bz - dz * p + ez * e];
          const U = (e) => (along + e) / CLIFF_U;
          const Vv = (y) => (y - f.dip) / CLIFF_V;
          const n = [-dx, 0, -dz];
          bands.forEach((b, k) => {
            const above = bands[k + 1];
            const below = bands[k - 1];
            // The last band runs up to the terrain's own (maybe sloping) brow.
            const t0 = above ? b.y1 : f.top[0] + 0.03;
            const t1 = above ? b.y1 : f.top[1] + 0.03;
            const mid = (b.y0 + b.y1) / 2;
            const meets = (q) => q && q.lo < mid && q.hi > mid;
            const e0 = meets(turn[0]) ? -proudAt(turn[0], mid) : 0;
            const e1 = meets(turn[1]) ? 1 + proudAt(turn[1], mid) : 1;
            // Tint: each band its own shade, damp and green-grey at the foot, brighter higher up, white under a roost.
            const shade = (y, edge) => {
              let m = 0.9 + f.seed * 0.1 + (y - FLOOR) * 0.006;
              let r = m;
              let g = m;
              let bl = m;
              const damp = sat(1 - (y - f.lo) / 1.5) * (f.skirt > 0 ? 1 : 0);
              r *= 1 - damp * 0.24;
              g *= 1 - damp * 0.16;
              bl *= 1 - damp * 0.2;
              if (f.guano > 0 && y < f.guanoY + 0.1) {
                const w = f.guano * sat(1 - (f.guanoY - y) / 3.6);
                r += (1.3 - r) * w;
                g += (1.3 - g) * w;
                bl += (1.27 - bl) * w;
              }
              if (b.lip) {
                r = 0.33;
                g = 0.47;
                bl = 0.23;
              }
              if (edge) {
                r *= edge;
                g *= edge;
                bl *= edge;
              }
              return [r, g, bl];
            };
            // Under an overhang the rock is in shadow; a band that stands out catches light along its top.
            const cT = shade(b.y1, above && above.p > b.p + 0.05 ? 0.58 : 1);
            const cB = shade(b.y0, below && below.p > b.p + 0.05 ? 1.04 : 0.94);
            quad([at(e0, b.y0, b.p), at(e1, b.y0, b.p), at(e1, t1, b.p), at(e0, t0, b.p)], n, [cB, cB, cT, cT], [[U(e0), Vv(b.y0)], [U(e1), Vv(b.y0)], [U(e1), Vv(t1)], [U(e0), Vv(t0)]]);
            // The top of a ledge, lit; the underside of an overhang, dark.
            const pa = above ? above.p : b.lip ? 0 : 0.04;
            if (pa < b.p - 0.02) {
              const c = b.lip ? [0.38, 0.54, 0.27] : shade(b.y1, f.guano > 0 && b.y1 > f.guanoY - 0.5 ? 1.35 : 1.16);
              quad([at(e0, t0, pa), at(e1, t1, pa), at(e1, t1, b.p), at(e0, t0, b.p)], [0, 1, 0], [c, c, c, c], [[U(e0), Vv(t0 - b.p + pa)], [U(e1), Vv(t1 - b.p + pa)], [U(e1), Vv(t1)], [U(e0), Vv(t0)]]);
            }
            // (The underside of an overhang is never drawn: the hunter's camera always looks down on the aerie.)
            // Its ends, wherever the wall beside it does not stand out as far.
            for (let s = 0; s < 2; s++) {
              if (s ? e1 > 1 : e0 < 0) continue;
              const nb = sides[s];
              let pn = 0.04;
              if (nb && nb.lo < b.y1 && nb.hi > b.y0) pn = Math.min(proudAt(nb, Math.min(nb.hi - 0.01, Math.max(nb.lo + 0.01, b.y0 + 0.02))), proudAt(nb, Math.max(nb.lo + 0.01, Math.min(nb.hi - 0.01, b.y1 - 0.02))));
              if (nb && (nb.hi < b.y1 - 0.02 || nb.lo > b.y0 + 0.02)) pn = 0.04;
              if (pn >= b.p - 0.05) continue;
              const e = s;
              const sn2 = [s ? ex : -ex, 0, s ? ez : -ez];
              const c0 = shade(b.y0, 0.8);
              const c1 = shade(b.y1, 0.8);
              const te = s ? t1 : t0;
              quad([at(e, b.y0, pn), at(e, b.y0, b.p), at(e, te, b.p), at(e, te, pn)], sn2, [c0, c0, c1, c1], [[U(e) - (b.p - pn) / CLIFF_U, Vv(b.y0)], [U(e), Vv(b.y0)], [U(e), Vv(te)], [U(e) - (b.p - pn) / CLIFF_U, Vv(te)]]);
            }
          });
        }
    if (!idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'skyrend-chalk-strata';
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

/**
 * The painted ground laid over the terrain, a finger above it: one quad for each cell, following the terrain's own
 * welded corners and the way it splits each quad. One mesh for each third of the den.
 */
function buildGroundSkin(H, seen, material) {
  const LIFT = 0.02;
  const hAt = (x, z) => (x >= 0 && z >= 0 && x < W && z < D ? H[z * W + x] : -3);
  const weld = (cx, cz, vx, vz) => weldY(H, cx, cz, vx, vz);
  const CORN = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const BANDS = 3;
  const out = Array.from({ length: BANDS }, () => ({ pos: [], uv: [], idx: [] }));
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const h = H[z * W + x];
      if (h < FLOOR - 6 || !seen[z * W + x]) continue;
      const o = out[Math.min(BANDS - 1, Math.floor((z * BANDS) / D))];
      const ao = CORN.map(([sx, sz]) => {
        const s1 = hAt(x + sx, z) > h + 0.55 ? 1 : 0;
        const s2 = hAt(x, z + sz) > h + 0.55 ? 1 : 0;
        const c = hAt(x + sx, z + sz) > h + 0.55 ? 1 : 0;
        return [0.62, 0.78, 0.9, 1.0][s1 && s2 ? 0 : 3 - (s1 + s2 + c)];
      });
      const P = [[x, weld(x, z, x, z), z], [x, weld(x, z, x, z + 1), z + 1], [x + 1, weld(x, z, x + 1, z + 1), z + 1], [x + 1, weld(x, z, x + 1, z), z]];
      const base = o.pos.length / 3;
      for (const p of P) {
        o.pos.push(p[0] + OX, p[1] + LIFT, p[2] + OZ);
        o.uv.push(p[0] / W, p[2] / D);
      }
      // Split along the same diagonal the terrain chose for this cell.
      if (ao[0] + ao[2] > ao[1] + ao[3]) o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else o.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
  return out.map((o) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    geo.setIndex(o.idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'skyrend-painted-ground';
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    return mesh;
  });
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Thunderhold Aerie. A map of its own, far from the overworld: wind-carved chalk galleries under arches of
 * chalk, scorched by lightning and lit by crackling copper rods, where Stormfledglings roost on ledges of bones,
 * climb north onto the cliff eyrie: an open-roofed arena under a churning storm. Skyrend waits before its nest.
 */
export function buildSkyrendDen(world) {
  const { open, hall, pool } = planSkyrendDen();
  const H = new Float32Array(W * D);
  /** How high the rock stands to a shot or the camera, by cell, where the drawn ground is lower than that. */
  const coverH = new Map();
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const pathDist = (cx, cz) => {
    let d = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) d = Math.min(d, segDist(cx, cz, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]));
    return d;
  };
  const isOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  // The rock that stands right against open ground: here and there it is a bench a fledgling can perch on.
  const ring1 = new Uint8Array(W * D);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) if (!open[z * W + x] && (isOpen(x - 1, z) || isOpen(x + 1, z) || isOpen(x, z - 1) || isOpen(x, z + 1))) ring1[z * W + x] = 1;
  // Niches cut low into the wall where old hunters set their braziers: round the arena, and along the way up to it.
  const niches = [];
  const nicheAt = new Uint8Array(W * D);
  const niche = (x0, z0, dx, dz) => {
    for (let r = 0; r < 10; r += 0.25) {
      const lx = Math.floor(x0 + dx * r);
      const lz = Math.floor(z0 + dz * r);
      if (lx < 3 || lz < 3 || lx >= W - 3 || lz >= D - 3) return;
      const i = lz * W + lx;
      if (open[i]) continue;
      if (!ring1[i] || nicheAt[i] || niches.some((q) => Math.hypot(q.lx - lx, q.lz - lz) < 5)) return;
      nicheAt[i] = 1;
      niches.push({ lx, lz, x: OX + lx + 0.5, z: OZ + lz + 0.5 });
      return;
    }
  };
  for (const a of [-0.78, -1.14, -2.0, -2.36, 0.8, 1.2, 1.94, 2.34]) niche(hx + Math.cos(a) * (V.hall.r - 5), hz + Math.sin(a) * (V.hall.r - 5), Math.cos(a), Math.sin(a));
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const side = k % 2 ? 1 : -1;
    niche((ax + bx) / 2, (az + bz) / 2, ((bz - az) / len) * side, (-(bx - ax) / len) * side);
  }
  for (const sd of [-1, 1]) niche(45.5, 170.5, sd, 0);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 192);
      const patch = vnoise(x * 0.17, z * 0.17, 193) * 0.7 + vnoise(x * 0.5, z * 0.5, 194) * 0.3;
      let h = FLOOR + n * 0.06;
      // A floor of chalk scoured clean by the wind: pale where feet and talons have worn it, greyer in the lee.
      // (The sand tile, tinted from yellow to cream, is the smoothest pale stone in the atlas: it reads as chalk.)
      let tile = TILE.SAND;
      const worn = Math.max(0, 1 - pathDist(x + 0.5, z + 0.5) / 3.2);
      const lum = 0.86 + patch * 0.2 + worn * 0.12;
      let r = 1.16 * lum;
      let g = 1.32 * lum;
      let b = 1.86 * lum;
      if (hall[i]) {
        // The cliff top: bare chalk where Skyrend paces, thin wet turf creeping in from the rim.
        const cd = Math.hypot(x + 0.5 - (V.nest.x - OX), z + 0.5 - (V.nest.z - OZ));
        const rim = Math.hypot(x + 0.5 - hx, z + 0.5 - hz) / V.hall.r;
        const pace = Math.max(0, 1 - cd / 16);
        r *= 1 + pace * 0.14;
        g *= 1 + pace * 0.14;
        b *= 1 + pace * 0.14;
        // Lichen and thin wet turf stain the chalk green-grey toward the rim.
        const turf = Math.max(0, Math.min(1, (rim - 0.6 - patch * 0.3) / 0.12)) * (cd > 17 ? 1 : 0);
        r *= 1 - turf * 0.5;
        g *= 1 - turf * 0.32;
        b *= 1 - turf * 0.62;
      }
      if (pool[i]) {
        h = FLOOR - 0.12;
        tile = TILE.STONE;
        r = 0.5;
        g = 0.6;
        b = 0.8;
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.13, z * 0.11, 196) * 0.65 + vnoise(x * 0.45, z * 0.45, 197) * 0.35;
        h = WALL + n * 0.4 + vnoise(x * 0.3, z * 0.3, 198) * 1.6;
        // Round the arena the cliffs climb in great steps, the first of them broken into shelves. (The spires are
        // sculpted whole: the ground under them is only their footing.)
        const arenaCliff = cd >= V.hall.r - 4 && z < hz + V.hall.r + 6 && beyond < 16;
        if (cd < V.hall.r - 4) h = FLOOR + 0.2 + n * 0.25;
        else if (arenaCliff) h = (beyond < 2 ? 5.8 + Math.round(vnoise(x * 0.15, z * 0.15, 513) * 2) * 1.6 : beyond < 6 ? 14 : 19) + vnoise(x * 0.3, z * 0.3, 199) * (beyond < 2 ? 0.6 : 1.4);
        else if (ring1[i] && vnoise(x * 0.17, z * 0.17, 511) > 0.56) h = FLOOR + 2.3 + Math.round(vnoise(x * 0.11 + 3, z * 0.11, 512) * 2) * 0.9 + n * 0.3;
        if (nicheAt[i]) h = FLOOR + 1.5;
        // East and west the cliff has fallen away: a broken lip of chalk, the stumps of the wall stepping down at
        // either side, and beyond it the long drop into the storm.
        const gap = cliffGap(x + 0.5 - hx, z + 0.5 - hz);
        // What a shot meets is not the drawn shelf, niche or footing but the full rock that stands there: a spire is
        // cover, and nothing flies over a bench into the next gallery. (Past the broken lip there is only air.)
        if (!(gap > 0 && beyond >= 2.2)) {
          let solid = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 198) * 1.6;
          if (cd < V.hall.r) solid = 14 + n * 1.5;
          else if (z < hz + V.hall.r + 6 && beyond < 16) solid = (beyond < 2 ? 9 : beyond < 6 ? 14 : 19) + vnoise(x * 0.3, z * 0.3, 199) * 1.4;
          coverH.set(i, solid);
        }
        if (gap > 0 && cd >= V.hall.r - 4) {
          if (beyond < 2.2) h = Math.min(h, FLOOR + 0.5 + (1 - gap) * 5 + n * 1.3 + (hash3(x, 7, z, 200) > 0.7 ? 0.9 : 0));
          else if (gap > 0.3) h = DROP;
          else h = Math.min(h, FLOOR - 1 + Math.round((1 - gap / 0.3) * 4) * 3.2 + n * 0.5);
        }
        // Chalk cliffs: cream, weathered grey in streaks, turf only on the high tops.
        tile = TILE.SAND;
        const wl = 1.18 + strata * 0.3 - (strata > 0.72 ? 0.3 : 0);
        r = 1.3 * wl;
        g = 1.48 * wl;
        b = 2.08 * wl;
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'skyrend-den';
  group.add(land);
  group.visible = false;
  // What the storm does to the light: one flash, where it came from (in the camera's frame), and World 1's time.
  const storm = { flash: { value: 0 }, dir: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 } };
  // (Also where the picture harness in agent-logs/aerie-art reaches it, to hold a flash for a photograph.)
  group.userData.storm = storm;
  // The chalk's two pictures start as a single texel each: see `paintSome` below for when they are painted.
  const blank = () => dataTexture(new Uint8Array([204, 198, 184, 0]), 1, 1, false);
  const cliffMat = stormLit(toonMaterial({ map: blank(), vertexColors: true }), storm, false);
  // Only rock within sight of open ground is clad and painted.
  const seen = new Uint8Array(W * D);
  {
    let front = [];
    for (let i = 0; i < W * D; i++) if (open[i]) front.push(i);
    for (const i of front) seen[i] = 1;
    for (let step = 0; step < 12; step++) {
      const next = [];
      for (const i of front) {
        const x = i % W;
        const z = (i - x) / W;
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const ax = x + dx;
            const az = z + dz;
            if (ax < 0 || az < 0 || ax >= W || az >= D || seen[az * W + ax]) continue;
            seen[az * W + ax] = 1;
            next.push(az * W + ax);
          }
      }
      front = next;
    }
  }

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  /** Many of one prop in a single draw for each of its parts: list of [x, y, z, rot, scale]. */
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const addMany = (parts, list, name) => {
    if (!list.length) return;
    for (const p of parts) {
      if (!p.geo) continue;
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      const mesh = new THREE.InstancedMesh(p.geo, mat, list.length);
      list.forEach(([x, y, z, rot, scale], k) => {
        q4.setFromAxisAngle(UP, rot);
        m4.compose(new THREE.Vector3(x, y, z), q4, new THREE.Vector3(scale, scale, scale));
        mesh.setMatrixAt(k, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      mesh.name = name;
      group.add(mesh);
    }
  };
  const many = new Map();
  const queue = (parts, x, y, z, rot, scale) => {
    if (!many.has(parts)) many.set(parts, []);
    many.get(parts).push([x, y, z, rot, scale]);
  };

  const lights = [];
  const m = world.models;
  const STORM = 0x8ac8ff;
  const EMBER = 0xffa050;

  /* ------------------------------ the chalk itself ------------------------------ */
  // Roosts on the cliff: here and there, more thickly round the three roost galleries, a ledge is wide enough for a
  // fledgling's nest, and the rock under it is streaked white.
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const perches = new Map();
  const perchNests = [];
  const sites = [];
  for (let z = 3; z < D - 3; z++)
    for (let x = 3; x < W - 3; x++) {
      if (!open[z * W + x]) continue;
      for (let d = 0; d < 4; d++) {
        const [dx, dz] = DIRS[d];
        const ai = (z + dz) * W + x + dx;
        if (open[ai] || nicheAt[ai] || H[ai] - H[z * W + x] < 4.4 || perchNests.length >= 24) continue;
        const roost = V.hollows.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 1.5);
        if (hash3(x, d, z, 941) < (roost ? 0.8 : hall[z * W + x] ? 0.9 : 0.95)) continue;
        const ex = dx ? 0 : 1;
        const ez = dx ? 1 : 0;
        if (perches.has(((z - ez) * W + x - ex) * 4 + d) || perches.has(((z - 2 * ez) * W + x - 2 * ex) * 4 + d)) continue;
        // On the first hard band a few strides up, where there is one.
        const dip = cliffDip(x + dx, z + dz);
        let y = H[z * W + x] + Math.min(3.6, (H[ai] - H[z * W + x]) * 0.62);
        for (let yy = H[z * W + x] + 2.4; yy < H[ai] - 1.1; yy += 0.0625) {
          const bed = bedAt(yy - dip);
          if (!bed.hard) continue;
          const at = (((yy - dip) % CLIFF_V) + CLIFF_V) % CLIFF_V;
          y = yy + bed.y1 - at;
          break;
        }
        perches.set((z * W + x) * 4 + d, { perch: true, y, guano: 1 });
        for (const k of [-1, 1]) {
          const key = ((z + ez * k) * W + x + ex * k) * 4 + d;
          if (!perches.has(key)) perches.set(key, { perch: false, y, guano: 0.45 });
        }
        const bx = dx > 0 ? x + 1 : x;
        const bz = dz > 0 ? z + 1 : z;
        perchNests.push([OX + bx - dx * 0.34 + ex * 0.5, y, OZ + bz - dz * 0.34 + ez * 0.5, hash3(x, 9, z, 942) * 6, 0.9 + hash3(x, 8, z, 943) * 0.35]);
        sites.push({ kind: 'guano', x: x + 0.5 + dx * 0.25, z: z + 0.5 + dz * 0.25, r: 0.5 + hash3(x, 7, z, 944) * 0.3, seed: x + z });
      }
    }
  for (const mesh of buildCliffSkin(H, seen, cliffMat, perches)) group.add(mesh);

  // Rain stands in the hollows of the floor: the four pools of the arena, and smaller puddles all the way up.
  const puddles = V.pools.map(([lx, lz, pr], k) => [lx + 0.5, lz + 0.5, pr, k]);
  const dry = (x, z, r) => {
    for (let a = 0; a < 8; a++) if (!isOpen(Math.floor(x + Math.cos(a * 0.785) * (r + 0.6)), Math.floor(z + Math.sin(a * 0.785) * (r + 0.6)))) return false;
    return isOpen(Math.floor(x), Math.floor(z)) && !puddles.some(([qx, qz, qr]) => Math.hypot(qx - x, qz - z) < qr + r + 1.5);
  };
  for (let k = 0; k < 60; k++) {
    let x;
    let z;
    const r = 0.55 + seedHash(0x9dd1, k, 2) * 0.85;
    if (k < 24) {
      const a = seedHash(0x9dd1, k) * Math.PI * 2;
      const q = 4 + Math.sqrt(seedHash(0x9dd1, k, 1)) * 25;
      x = hx + Math.cos(a) * q;
      z = hz + Math.sin(a) * q;
      if (Math.hypot(x - (V.eyrie.x - OX), z - (V.eyrie.z - OZ)) < 10) continue;
    } else {
      const seg = Math.floor(seedHash(0x9dd1, k) * (V.path.length - 1));
      const t = seedHash(0x9dd1, k, 1);
      const [ax, az] = V.path[seg];
      const [bx, bz] = V.path[seg + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const off = (seedHash(0x9dd1, k, 3) > 0.5 ? 1 : -1) * (1.6 + seedHash(0x9dd1, k, 4) * 5);
      x = ax + (bx - ax) * t + ((bz - az) / len) * off;
      z = az + (bz - az) * t - ((bx - ax) / len) * off;
    }
    if (dry(x, z, r)) puddles.push([x, z, r, k]);
  }
  // What lies about on the ground, painted into it: shed feathers, old bones, the soot of old strikes, the gouges
  // of Skyrend's talons in its ring, droppings under the roosts; and on the cliff tops scrapes, bones and burns.
  const rxl = V.ring.x - OX;
  const rzl = V.ring.z - OZ;
  const exl = V.eyrie.x - OX;
  const ezl = V.eyrie.z - OZ;
  const dice = (k, n) => seedHash(0x9dd7, k, n);
  for (let k = 0; k < 150; k++) {
    let x;
    let z;
    if (k < 44) {
      const a = dice(k, 0) * Math.PI * 2;
      const q = 24.2 + dice(k, 1) * 2.8;
      x = rxl + Math.cos(a) * q;
      z = rzl + Math.sin(a) * q;
    } else if (k < 68) {
      const a = dice(k, 0) * Math.PI * 2;
      const q = 7.6 + dice(k, 1) * 4.5;
      x = exl + Math.cos(a) * q;
      z = ezl + Math.sin(a) * q;
    } else if (k < 84) {
      const a = dice(k, 0) * Math.PI * 2;
      const q = Math.sqrt(dice(k, 1)) * 28;
      x = hx + Math.cos(a) * q;
      z = hz + Math.sin(a) * q;
    } else if (k < 120) {
      const hol = V.hollows[k % V.hollows.length];
      const a = dice(k, 0) * Math.PI * 2;
      const q = Math.sqrt(dice(k, 1)) * (hol[2] - 0.5);
      x = hol[0] + Math.cos(a) * q;
      z = hol[1] + Math.sin(a) * q;
    } else {
      const seg = Math.floor(dice(k, 0) * (V.path.length - 1));
      const t = dice(k, 1);
      x = V.path[seg][0] + (V.path[seg + 1][0] - V.path[seg][0]) * t + (dice(k, 5) - 0.5) * 7;
      z = V.path[seg][1] + (V.path[seg + 1][1] - V.path[seg][1]) * t + (dice(k, 6) - 0.5) * 7;
    }
    const what = dice(k, 2);
    if (what < 0.62) sites.push({ kind: 'feather', x, z, a: dice(k, 3) * Math.PI * 2, len: 6 + Math.floor(dice(k, 4) * 5), seed: k });
    else if (what < 0.9) sites.push({ kind: 'bone', x, z, a: dice(k, 3) * Math.PI * 2, len: 5 + Math.floor(dice(k, 4) * 5), ribs: dice(k, 7) > 0.72, stain: dice(k, 8) > 0.55, seed: k });
    else sites.push({ kind: 'guano', x, z, r: 0.35 + dice(k, 4) * 0.45, seed: k });
  }
  for (let k = 0; k < 16; k++) {
    const arena = k < 10;
    const a = dice(k, 10) * Math.PI * 2;
    const q = arena ? 5 + dice(k, 11) * 24 : dice(k, 11) * 7;
    const hol = V.hollows[k % V.hollows.length];
    sites.push({ kind: 'scorch', x: (arena ? hx : hol[0]) + Math.cos(a) * q, z: (arena ? hz : hol[1]) + Math.sin(a) * q, r: 0.9 + dice(k, 12) * 0.9, strength: 0.38 + dice(k, 13) * 0.2, seed: k });
  }
  for (let k = 0; k < 26; k++) {
    const a = dice(k, 20) * Math.PI * 2;
    const q = 3 + dice(k, 21) * 17;
    sites.push({ kind: 'rake', x: rxl + Math.cos(a) * q, z: rzl + Math.sin(a) * q, a: a + Math.PI / 2 + (dice(k, 22) - 0.5) * 1.4, len: 9 + Math.floor(dice(k, 23) * 7), seed: k });
  }
  for (let z = 3; z < D - 3; z++)
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (open[i] || H[i] < FLOOR + 1 || nicheAt[i]) continue;
      const n = hash3(x, 3, z, 945);
      if (ring1[i] && n > 0.93) {
        sites.push({ kind: 'guano', on: 0, x: x + 0.5, z: z + 0.5, r: 0.6, seed: x * 3 + z });
        sites.push({ kind: 'nest', on: 0, x: x + 0.5, z: z + 0.5, seed: x * 5 + z });
      } else if (n < 0.022) sites.push({ kind: 'burn', on: 0, x: x + 0.5, z: z + 0.5, r: 0.8 + hash3(x, 4, z, 946) * 0.7, seed: x + z * 3 });
      else if (n < 0.05) sites.push({ kind: 'bone', on: 0, x: x + 0.3, z: z + 0.4, a: n * 300, len: 6, ribs: n < 0.03, stain: false, seed: x });
      else if (n < 0.09) sites.push({ kind: 'feather', on: 0, x: x + 0.3, z: z + 0.4, a: n * 200, len: 7, seed: x });
    }

  /* ------------------------------ chalk arches ------------------------------ */
  // A wind-carved arch spans the gallery every dozen strides or so, set square across the way (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside).
  const arches = [buildChalkArch(1), buildChalkArch(2)];
  let archN = 0;
  const archGroups = [];
  const archSight = [];
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 5; s < len - 2; s += 14) {
      const t = s / len;
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      const along = Math.atan2(bx - ax, bz - az);
      const g = add(arches[archN % 2], OX + lx, FLOOR - 0.3, OZ + lz, along, 1);
      g.name = 'skyrend-chalk-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.9);
      lights.push({ x: OX + lx, y: FLOOR + 6, z: OZ + lz, color: archN % 2 ? STORM : SKY.copperHi });
      archN++;
    }
  }

  /* --------------------------- rubble, rods and bones --------------------------- */
  // Chalk boulders fallen from the walls, copper rods driven in along the galleries, bones and feathers.
  const rod = (() => {
    const M = new VoxelModel(7, 50, 7);
    copperRod(M, 3, 0, 3, 44, 5);
    for (let y = 0; y < 3; y++) for (let z = 1; z < 6; z++) for (let x = 1; x < 6; x++) if (Math.hypot(x - 3, z - 3) < 2.6) M.set(x, y, z, chalk(x, y, z, 7));
    return bundle([[M, 0.16, 3, 0, 3]]);
  })();
  const banner = [buildBannerPole(1), buildBannerPole(2)];
  const fallen = buildFallenBlock();
  let rocks = 0;
  let rods = 0;
  let bits = 0;
  let blocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || pool[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 199);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n < 0.05 && rocks < 30) {
        add(m.boulders[rocks % m.boulders.length], wx, sample(wx, wz), wz, n * 80, 0.9 + (rocks % 3) * 0.3);
        world.circle(wx, wz, 0.8);
        rocks++;
      } else if (n > 0.965 && rods < 16) {
        add(rod, wx, FLOOR, wz, 0, 1);
        world.circle(wx, wz, 0.4);
        if (rods % 2 === 0) lights.push({ x: wx, y: FLOOR + 7, z: wz, color: STORM });
        rods++;
      } else if (n < 0.16 && bits < 90) {
        const list = bits % 4 === 0 ? m.orcBones : bits % 4 === 1 ? m.rocks : bits % 4 === 2 ? m.tuftsForest : m.rocks;
        queue(list[bits % list.length], wx, sample(wx, wz), wz, n * 40, 0.9 + (bits % 3) * 0.2);
        bits++;
      } else if (n > 0.5 && n < 0.56 && blocks < 46) {
        // A block fallen from the cliff above, lying hard against its foot.
        const toward = !open[i - 1] ? [-1, 0] : !open[i + 1] ? [1, 0] : !open[i - W] ? [0, -1] : [0, 1];
        queue(fallen, wx + toward[0] * 0.3, FLOOR, wz + toward[1] * 0.3, n * 400, 0.55 + (blocks % 4) * 0.12);
        blocks++;
      }
    }
  }
  // Nest ledges and banners in each roost, and a light in the middle of it.
  const ledges = [buildNestLedge(1), buildNestLedge(2)];
  V.hollows.forEach(([px, pz, pr], h) => {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.6));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.6));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k < 2) {
        add(ledges[(k + h) % 2], x, FLOOR, z, a + Math.PI / 2, 1);
        world.circle(x, z, 1.8);
      } else {
        add(banner[(k + h) % 2], x, FLOOR, z, a, 1);
        world.circle(x, z, 0.4);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 3, z: OZ + pz, color: h % 2 ? STORM : 0xcfe0ff });
  });

  /* ------------------------------ the nest arena ------------------------------ */
  // Chalk spires crowned with copper rods stand round the arena; the lightning seeks them out.
  const spireTips = [];
  V.pillars.forEach(([lx, lz, pr], k) => {
    const s = buildSpire(k % 2, pr);
    add(s.parts, OX + lx, FLOOR - 0.3, OZ + lz, k * 1.3, 1);
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    spireTips.push(new THREE.Vector3(OX + lx, FLOOR - 0.3 + s.tip, OZ + lz));
    lights.push({ x: OX + lx, y: FLOOR + 3, z: OZ + lz + pr + 1, color: STORM });
  });
  // Banners round the arena's rim, torn by the wind, and bones scattered where Skyrend has fed.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.5) continue;
    const r = V.hall.r - 3;
    const lx = Math.floor(V.hall.x - OX + Math.cos(a) * r);
    const lz = Math.floor(V.hall.z - OZ + Math.sin(a) * r);
    if (!cellOpen(lx, lz)) continue;
    add(banner[k % 2], OX + lx + 0.5, FLOOR, OZ + lz + 0.5, -a, 1.2);
    world.circle(OX + lx + 0.5, OZ + lz + 0.5, 0.4);
  }
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    const r = 8 + (k % 4) * 4;
    const x = V.nest.x + Math.cos(a) * r;
    const z = V.nest.z + Math.sin(a) * r;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    queue(m.orcBones[k % m.orcBones.length], x, FLOOR, z, a, 1.1);
  }
  // Where the lightning has struck the cliff top, and the great feathers Skyrend has shed across it.
  const strike = buildStrike(3);
  const STRIKES = [[45, 48, 1.3], [31, 37, 1], [58, 33, 1.1], [38, 59, 0.9], [54, 62, 1], [66, 45, 0.9], [36, 27, 0.8], [29, 143, 0.9], [60, 107, 1], [53, 80, 0.8]];
  STRIKES.forEach(([lx, lz, k], i) => {
    if (!cellOpen(lx, lz) || pool[lz * W + lx]) return;
    queue(strike, OX + lx + 0.5, FLOOR + 0.05, OZ + lz + 0.5, i * 1.7, k);
    sites.push({ kind: 'scorch', x: lx + 0.5, z: lz + 0.5, r: 2.7 * k, strength: 0.5, seed: i + 40 });
  });
  const feather = buildFeather();
  for (let k = 0; k < 34; k++) {
    const inArena = k < 22;
    const hol = V.hollows[k % V.hollows.length];
    const a = seedHash(0x5f1, k) * Math.PI * 2;
    const r = inArena ? 5 + seedHash(0x5f1, k, 1) * 22 : seedHash(0x5f1, k, 1) * (hol[2] - 2);
    const x = (inArena ? V.nest.x : OX + hol[0]) + Math.cos(a) * r;
    const z = (inArena ? V.nest.z + 4 : OZ + hol[1]) + Math.sin(a) * r;
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (!cellOpen(lx, lz) || pool[lz * W + lx]) continue;
    queue(feather, x, FLOOR + 0.07, z, a * 3, 0.55 + (k % 4) * 0.15);
  }
  // Braziers the old hunters left burning in their niches, and the roosts on the ledges.
  const brazier = buildBrazier();
  for (const q of niches) {
    queue(brazier, q.x, FLOOR + 1.5, q.z, q.lx * 1.3, 1.25);
    lights.push({ x: q.x, y: FLOOR + 3.2, z: q.z, color: EMBER });
  }
  const perchNest = buildPerchNest();
  for (const [x, y, z, rot, scale] of perchNests) queue(perchNest, x, y, z, rot, scale);
  // Tufts of grass and thrift along the brows of the cliffs.
  const thrift = buildThrift();
  let tufts = 0;
  for (let z = 3; z < D - 3 && tufts < 84; z++)
    for (let x = 3; x < W - 3 && tufts < 84; x++) {
      const i = z * W + x;
      if (!ring1[i] || nicheAt[i] || H[i] < FLOOR + 2 || hash3(x, 11, z, 947) < 0.82) continue;
      queue(thrift, OX + x + 0.2 + hash3(x, 12, z, 948) * 0.6, H[i], OZ + z + 0.2 + hash3(x, 13, z, 949) * 0.6, x * 1.7, 1 + hash3(x, 14, z, 950) * 0.7);
      tufts++;
    }
  // Off the fallen edges, east and west: stacks and an arch of chalk still standing out of the cloud.
  const stackA = buildStack(1, 62, 8);
  const stackB = buildStack(2, 54, 7);
  const seaArch = buildSeaArch(1);
  const SEA = FLOOR - 14;
  for (const [parts, lx, lz, rot, scale] of [
    [stackA, 6.5, 31, 0.4, 1], [stackB, 9.5, 41.5, 2.1, 0.9], [seaArch, 4.5, 49, 1.25, 1],
    [stackA, 84, 44.5, 3.4, 0.92], [stackB, 80.5, 34, 5, 1], [seaArch, 86, 27, 1.9, 0.9],
  ]) queue(parts, OX + lx, SEA, OZ + lz, rot, scale);
  for (const [parts, list] of many) addMany(parts, list, 'skyrend-scatter');
  // The painted ground, laid over the terrain.
  const groundMat = stormLit(toonMaterial({ map: blank() }), storm, true);
  // The two pictures are painted a little at a time while the browser is idle; whatever is left when the hunter
  // first walks in is finished there and then.
  const paintJob = paintGround(open, hall, H, seen, puddles, sites);
  let painted = false;
  const paintSome = (ms) => {
    const t0 = performance.now();
    if (cliffMat.map.image.width === 1) {
      cliffMat.map.dispose();
      cliffMat.map = paintCliff();
    }
    while (!painted && performance.now() - t0 < ms) {
      const step = paintJob.next();
      if (!step.done) continue;
      painted = true;
      groundMat.map.dispose();
      groundMat.map = step.value;
    }
  };
  if (typeof requestIdleCallback === 'function') {
    const idle = (deadline) => {
      paintSome(Math.max(1, Math.min(6, deadline.timeRemaining() - 2)));
      if (!painted) requestIdleCallback(idle, { timeout: 1500 });
    };
    requestIdleCallback(idle, { timeout: 5000 });
  }
  for (const mesh of buildGroundSkin(H, seen, groundMat)) group.add(mesh);

  /* ------------------------------- the great nest ------------------------------- */
  const nest = add(buildGreatNest(), V.eyrie.x, FLOOR - 0.4, V.eyrie.z, 0, 1);
  nest.name = 'skyrend-great-nest';
  // Its woven wall is solid; the side toward the arena is low enough to see into.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    if (Math.sin(a) > 0.55) continue;
    world.circle(V.eyrie.x + Math.cos(a) * 7, V.eyrie.z + Math.sin(a) * 7, 1.3);
  }
  lights.push({ x: V.eyrie.x, y: FLOOR + 5, z: V.eyrie.z + 3, color: STORM });
  lights.push({ x: V.eyrie.x - 8, y: FLOOR + 3, z: V.eyrie.z + 6, color: SKY.copperHi });
  lights.push({ x: V.eyrie.x + 8, y: FLOOR + 3, z: V.eyrie.z + 6, color: SKY.copperHi });
  lights.push({ x: V.hall.x, y: FLOOR + 8, z: V.hall.z, color: 0xb8d8ff });
  // Storm light comes in where the cliff has fallen away.
  for (const sd of [-1, 1]) lights.push({ x: V.hall.x + sd * (V.hall.r - 3), y: FLOOR + 5, z: V.hall.z - 2, color: 0xc4dcff });

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'skyrend-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  const exitGate = group.getObjectByName('skyrend-den-gate');
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xd8ecff });

  /* ------------------------------ the storm overhead ------------------------------ */
  // A churning dome of storm cloud over the open arena, lit from within by lightning.
  const skyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uFar: { value: 0 }, uFarDir: { value: new THREE.Vector2(1, 0) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform float uFlash; uniform float uFar; uniform vec2 uFarDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0; float w = 0.5; for (int i = 0; i < 5; i++){ a += n(p) * w; p *= 2.03; w *= 0.5; } return a; }
      void main(){
        float up = vDir.y;
        vec2 uv = vDir.xz / (0.35 + max(up, 0.0)) * 1.6;
        float t = uTime * 0.05;
        float c = fbm(uv + vec2(t, t * 0.6) + fbm(uv * 0.7 - t) * 1.4);
        vec3 lo = vec3(0.11, 0.13, 0.20);
        vec3 hi = vec3(0.40, 0.45, 0.58);
        vec3 col = mix(lo, hi, smoothstep(0.35, 0.8, c));
        // Light leaks through the thin places in the cloud when the lightning goes.
        col += vec3(0.55, 0.7, 1.0) * uFlash * smoothstep(0.45, 0.85, c) * 1.6;
        col += vec3(0.05, 0.08, 0.14) * (1.0 - max(up, 0.0));
        // Under the cloud deck a pale band of far weather lies along the horizon, torn by curtains of rain.
        float bandAt = (up - 0.03) / 0.11; float band = exp(-bandAt * bandAt);
        float curtain = 0.55 + 0.45 * n(vec2(atan(vDir.z, vDir.x) * 9.0 + t * 0.6, up * 3.0));
        col = mix(col, vec3(0.56, 0.63, 0.74) * curtain, band * 0.7);
        col += vec3(0.55, 0.7, 1.0) * uFlash * band * 0.5;
        // Far lightning, away in the weather on one side: it lights the cloud from inside, low over the horizon.
        float side = max(dot(normalize(vDir.xz + vec2(0.0001)), uFarDir), 0.0);
        side *= side; side *= side;
        col += vec3(0.5, 0.66, 1.0) * uFar * side * (0.3 + 0.9 * smoothstep(0.35, 0.8, c)) * (1.0 - smoothstep(0.05, 0.75, up));
        // Below it, the sea of cloud the cliff stands in.
        if (up < 0.0) {
          float sea = fbm(vDir.xz / (0.25 - up) * 2.2 + vec2(t * 0.7, -t));
          vec3 deep = vec3(0.40, 0.45, 0.57) * (0.72 + 0.5 * sea) + vec3(0.5, 0.66, 1.0) * uFar * side * 0.4;
          col = mix(col, deep, smoothstep(0.0, 0.1, -up));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), skyMat);
  skyDome.position.set(V.hall.x, FLOOR - 4, V.hall.z);
  skyDome.name = 'skyrend-storm-sky';
  skyDome.renderOrder = -1;
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // The sea of cloud itself, a long way under the floor: it rolls past under the fallen edges and round the stacks.
  const seaMat = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uTime: { value: 0 }, uFlash: storm.flash, uFar: skyMat.uniforms.uFar, uFarDir: skyMat.uniforms.uFarDir, uMid: { value: new THREE.Vector2(V.hall.x, V.hall.z) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime; uniform float uFlash; uniform float uFar; uniform vec2 uFarDir; uniform vec2 uMid;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.0; float w = 0.5; for (int i = 0; i < 4; i++){ a += n(p) * w; p *= 2.03; w *= 0.5; } return a; }
      void main(){
        // Billows in blocks, like everything else here.
        vec2 p = floor(vW.xz * 1.6) / 1.6;
        float t = uTime * 0.035;
        float c = fbm(p * 0.085 + vec2(t, t * 0.45) + fbm(p * 0.04 - vec2(t * 0.6, 0.0)) * 1.3);
        float lv = floor(c * 7.0 + 0.5) / 7.0;
        vec3 col = mix(vec3(0.33, 0.38, 0.50), vec3(0.74, 0.79, 0.88), smoothstep(0.25, 0.8, lv));
        float side = max(dot(normalize(vW.xz - uMid + vec2(0.0001)), uFarDir), 0.0);
        col += vec3(0.5, 0.66, 1.0) * (uFlash * 0.25 + uFar * side * side * 0.6) * smoothstep(0.4, 0.8, c);
        col = mix(col, vec3(0.40, 0.45, 0.57), smoothstep(45.0, 120.0, length(vW.xz - cameraPosition.xz)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), seaMat);
  cloudSea.position.set(V.hall.x, FLOOR - 12.5, V.hall.z);
  cloudSea.name = 'skyrend-cloud-sea';
  cloudSea.frustumCulled = false;
  group.add(cloudSea);

  // Feathers on the wind: a few loose ones tumbling across the arena and the roosts, all on World 1's clock.
  const WIND = 22;
  const windMesh = new THREE.InstancedMesh(buildWindFeather()[0].geo, world.mats.solid, WIND);
  windMesh.name = 'skyrend-wind-feathers';
  windMesh.frustumCulled = false;
  group.add(windMesh);
  const windLen = Array.from({ length: WIND }, (_, k) => 5.5 + seedHash(0x77a1, k) * 5);
  const windOff = Array.from({ length: WIND }, (_, k) => seedHash(0x77a1, k, 1) * 11);
  const windEuler = new THREE.Euler();
  const windPos = new THREE.Vector3();
  const windScale = new THREE.Vector3();
  const blowFeathers = (T) => {
    for (let k = 0; k < WIND; k++) {
      const u = T + windOff[k];
      const c = Math.floor(u / windLen[k]);
      const t = u / windLen[k] - c;
      const r0 = seededRng(0x77a1 ^ Math.imul(k + 1, 0x9e3779b1), c | 0);
      // Two in three cross the arena; the rest blow through the roosts.
      const hol = V.hollows[k % V.hollows.length];
      const wide = k % 3 ? 26 : hol[2];
      const mx = k % 3 ? V.hall.x : OX + hol[0];
      const mz = k % 3 ? V.hall.z : OZ + hol[1];
      const z0 = mz + (r0() - 0.5) * wide * 1.6;
      const lift = 0.5 + r0() * 1.8;
      const ph = r0() * 6.28;
      windPos.set(mx - wide + t * wide * 2, FLOOR + 0.25 + Math.sin(t * Math.PI) * lift + Math.sin(t * 19 + ph) * 0.12, z0 + Math.sin(t * 5 + ph) * 2.2);
      windEuler.set(t * 11 + ph, t * 7 + k, Math.sin(t * 9 + ph) * 1.2);
      q4.setFromEuler(windEuler);
      const sc = 0.34 * Math.min(1, t * 8, (1 - t) * 8);
      m4.compose(windPos, q4, windScale.set(sc, sc, sc));
      windMesh.setMatrixAt(k, m4);
    }
    windMesh.instanceMatrix.needsUpdate = true;
  };
  blowFeathers(0);

  // Lightning that strikes the copper rods on the spires: a few jagged bolts kept ready, flashed now and then.
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xdcefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const bolts = spireTips.map((tip, k) => {
    const path = new THREE.CurvePath();
    let prev = new THREE.Vector3(tip.x + (k % 2 ? 6 : -6), FLOOR + 44, tip.z - 4);
    const segs = 9;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const next = s === segs ? tip.clone() : new THREE.Vector3(
        prev.x + (tip.x - prev.x) / (segs - s + 1) + (hash3(k, s, 1, 881) - 0.5) * 3,
        prev.y + (tip.y - prev.y) / (segs - s + 1),
        prev.z + (tip.z - prev.z) / (segs - s + 1) + (hash3(k, s, 2, 882) - 0.5) * 3,
      );
      path.add(new THREE.LineCurve3(prev, next));
      prev = next;
      void t;
    }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, segs * 2, 0.14, 4, false), boltMat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.name = 'skyrend-sky-bolt';
    group.add(mesh);
    return mesh;
  });
  let boltLife = 0;
  let boltOn = null;

  /* ------------------------------- rain and dust ------------------------------- */
  // Wind-driven rain over the arena, and chalk dust and static sparks drifting down the galleries.
  const RAIN = 520;
  const rainPos = new Float32Array(RAIN * 6);
  const rainState = Array.from({ length: RAIN }, () => ({ x: 0, y: 0, z: 0, v: 0 }));
  // Each drop falls from 24 up on World 1's clock, and starts each fall where fixed dice for that fall say: the same
  // rain on every screen.
  const RAIN_H = 24;
  const rainSpeed = Array.from({ length: RAIN }, (_, k) => 16 + seedHash(0x5a1, k) * 6);
  const rainOff = Array.from({ length: RAIN }, (_, k) => seedHash(0x5a1, k, 1) * 10);
  const placeRain = (k, T) => {
    const s = rainState[k];
    const C = RAIN_H / rainSpeed[k];
    const u = T + rainOff[k];
    const c = Math.floor(u / C);
    const t = u - c * C;
    const r0 = seededRng(0x5a1 ^ Math.imul(k + 1, 0x9e3779b1), c | 0);
    const a = r0() * Math.PI * 2;
    const r = Math.sqrt(r0()) * (V.hall.r + 4);
    s.x = V.hall.x + Math.cos(a) * r + 3 * t;
    s.z = V.hall.z + Math.sin(a) * r;
    s.y = FLOOR + RAIN_H - rainSpeed[k] * t;
  };
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0x9ab8d8, transparent: true, opacity: 0.45, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 6;
  rain.name = 'skyrend-rain';
  group.add(rain);

  const BITS = 220;
  const openCells = [];
  for (let i = 0; i < W * D; i++) if (open[i] && !hall[i]) openCells.push(i);
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e24);
  const R = clock.r;
  // One bit in five is an ember off a brazier; of the rest, one in four a static spark, the others chalk dust.
  const isEmber = (k) => k % 5 === 2 && niches.length > 0;
  const isSpark = (k) => !isEmber(k) && k % 4 === 0;
  const respawn = (k) => {
    const s = state[k];
    s.spark = isSpark(k);
    s.ember = isEmber(k);
    if (s.ember) {
      const q = niches[Math.floor(k / 5) % niches.length];
      s.x = q.x + (R() - 0.5) * 0.5;
      s.z = q.z + (R() - 0.5) * 0.5;
      s.y = FLOOR + 3.1 + R() * 0.4;
      s.vx = 0.5 + R() * 0.9;
      s.vy = 0.8 + R() * 0.9;
      s.max = 1 + R() * 1.4;
      return;
    }
    const i = openCells[Math.floor(R() * openCells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = FLOOR + 0.4 + R() * (s.spark ? 2.5 : 5);
    s.vx = s.spark ? 0 : 0.6 + R() * 0.8;
    s.vy = s.spark ? (R() - 0.5) * 0.6 : -0.15;
    s.max = s.spark ? 0.8 + R() * 1.6 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(isEmber(k) ? [1.0, 0.62, 0.22] : isSpark(k) ? [0.6, 0.85, 1.0] : [0.85, 0.85, 0.8], k * 3);
    size[k] = isEmber(k) ? 0.06 + F() * 0.05 : isSpark(k) ? 0.07 + F() * 0.06 : 0.05 + F() * 0.05;
    state[k].phase = F() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const bitMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = vA * (1.0 - d * 1.6); gl_FragColor = vec4(vCol * a, a); }`,
  });
  const dust = new THREE.Points(geo, bitMat);
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  group.add(dust);

  const minimap = paintAerieMap(open, hall, pool);
  const nearArena = (at) => !at || at.z < V.hall.z + V.hall.r + 30;

  return {
    kind: 'skyrend',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Highreach Downs',
    areaBanner: ['Falenstine Marches', 'Highreach Downs'],
    hint: `The Thunderhold Aerie — the lair of Skyrend, the Tempest Gryphon. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Stormfledglings roost in the chalk. Skyrend, the Tempest Gryphon, waits on the cliff top. When its crest glows, watch the ground: the lightning lands where it is marked.',
    /** What stands where: the Stormfledglings along the chalk galleries, then Skyrend in the nest arena. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'stormfledgling', x, z, delay: 30 })),
      { type: 'skyrend', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    // What is drawn, except in the rock: there the game is told the height of the wall or the spire (see `coverH`).
    heightAt: (x, z) => {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
      return coverH.get(lz * W + lx) ?? H[lz * W + lx];
    },
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return open[lz * W + lx] === 1;
    },
    /**
     * Drives the storm: the rain, the dust and sparks, the clouds and the lightning on the spires. Called every frame
     * while the aerie is on screen. `at` is the hunter: the chalk arch over them (and the next one back, where the
     * follow camera looks down through it) steps aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (!painted) paintSome(Infinity);
      // The aerie's own light: a cold storm light, the same at every hour.
      if (game?.sky) game.sky.denMood = MOOD;
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side (as in the Drowned Fen).
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      if (at && game?.camera) {
        // And one that stands between the camera and the hunter further off.
        stepAside(archSight, game.camera.position, at, 3.6);
      }
      const arena = nearArena(at);
      skyDome.visible = arena;
      rain.visible = arena;
      const Tw = worldSeconds();
      skyMat.uniforms.uTime.value = Tw % 4096;
      seaMat.uniforms.uTime.value = Tw % 4096;
      storm.time.value = Tw % 4096;
      blowFeathers(Tw);
      // Far lightning, off in the weather: most 3.7 s slots hold one stuttering flash, from a side and of a strength
      // fixed by World 1's clock. It only glows in the cloud and washes over the cliffs: nothing on the floor.
      const farSlot = Math.floor(Tw / 3.7);
      let far = 0;
      if (seedHash(0x5b21, farSlot) < 0.74) {
        const t = Tw - (farSlot * 3.7 + seedHash(0x5b21, farSlot, 1) * 2.5);
        if (t >= 0 && t < 1) {
          const beat = (t0, a) => (t >= t0 ? a * Math.exp(-(t - t0) * 10) : 0);
          far = (0.4 + seedHash(0x5b21, farSlot, 2) * 0.6) * Math.max(beat(0, 1), beat(0.17, 0.5), beat(0.36, 0.8));
          const a = seedHash(0x5b21, farSlot, 3) * Math.PI * 2;
          skyMat.uniforms.uFarDir.value.set(Math.cos(a), Math.sin(a));
        }
      }
      skyMat.uniforms.uFar.value = far;
      // Lightning: every few seconds a bolt hits one of the spires' rods, and the clouds light up. When and where come
      // from World 1's clock and fixed dice: one strike every 6 s slot, at a fixed moment in it, on every screen.
      const slot = Math.floor(Tw / 6);
      const strike = slot * 6 + seedHash(0x5b17, slot) * 3;
      const since = Tw - strike;
      if (since >= 0 && since < 0.32 && bolts.length) {
        const rod = bolts[Math.floor(seedHash(0x5b17, slot, 1) * bolts.length)];
        if (boltOn && boltOn !== rod) boltOn.visible = false;
        boltOn = rod;
        boltOn.visible = true;
        boltLife = 0.32 - since + dt;
      }
      if (boltLife > 0) {
        boltLife -= dt;
        const f = Math.max(0, boltLife / 0.32);
        // A double flicker, the way real lightning goes.
        const flick = f > 0.6 || (f > 0.2 && f < 0.42) ? 1 : 0.25;
        boltMat.opacity = f * flick;
        skyMat.uniforms.uFlash.value = f * flick;
        if (boltLife <= 0 && boltOn) {
          boltOn.visible = false;
          boltOn = null;
        }
      } else skyMat.uniforms.uFlash.value *= Math.max(0, 1 - dt * 6);
      // What the cliffs and the puddles see of it: the nearer flash from above, the far one from its own side.
      const near = skyMat.uniforms.uFlash.value;
      storm.flash.value = Math.max(far * 0.5, near * 0.8);
      const fd = skyMat.uniforms.uFarDir.value;
      if (near * 0.8 > far * 0.5) storm.dir.value.set(0.2, 0.96, -0.2);
      else storm.dir.value.set(fd.x * 0.8, 0.6, fd.y * 0.8);
      if (game?.camera) storm.dir.value.transformDirection(game.camera.matrixWorldInverse);
      if (arena) {
        for (let k = 0; k < RAIN; k++) {
          const s = rainState[k];
          placeRain(k, Tw);
          const o = k * 6;
          rainPos[o] = s.x;
          rainPos[o + 1] = s.y;
          rainPos[o + 2] = s.z;
          rainPos[o + 3] = s.x - 0.26;
          rainPos[o + 4] = s.y + 0.7;
          rainPos[o + 5] = s.z;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        s.x += (s.vx + Math.sin(s.age * 1.7 + s.phase) * 0.3) * dt;
        s.y += s.vy * dt;
        s.z += Math.cos(s.age * 1.3 + s.phase) * 0.4 * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Static sparks snap on and off; dust just drifts.
        life[k] = s.ember ? fade * 0.95 : s.spark ? fade * (Math.sin(s.age * 31 + s.phase * 5) > 0.2 ? 1 : 0.1) : fade * 0.35;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintAerieMap(open, hall, pool) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = pool[i] ? [70, 100, 150] : hall[i] ? [150, 170, 140] : open[i] ? [200, 196, 182] : [60, 66, 82];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#8a6e4a';
  ctx.beginPath();
  ctx.arc(V.eyrie.x - OX, V.eyrie.z - OZ, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8ac8ff';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate on the down ------------------------------- */

/** An oak split from crown to root by lightning: two halves leaning apart, the heartwood charred and bare. */
function buildSplitOak(seed) {
  const M = new VoxelModel(60, 80, 40);
  const cx = 30;
  const cz = 20;
  for (const s of [-1, 1]) {
    const lean = s * 0.32;
    const pts = Array.from({ length: 61 }, (_, i) => {
      const t = i / 60;
      return [cx + s * 2 + Math.sin(t * 1.4) * lean * 34, t * 62, cz + Math.sin(t * 2 + seed) * 2];
    });
    tubeM(M, pts, (t) => 5.4 - t * 3.4 + (t < 0.06 ? (0.06 - t) * 50 : 0), (t, d, x, y, z) => {
      // The split face is charred; the outside is grey weathered bark.
      const inner = (x - cx) * s < 1.5;
      if (inner) return d > 0.5 ? J(hash3(x, y, z, 891) > 0.7 ? ROCK.scorchHi : ROCK.scorch, x, y, z, 892, 0.05) : null;
      return d < 0.55 ? null : J(hash3(x >> 1, y >> 2, z, 893) > 0.6 ? 0x6a645c : 0x4e4a44, x, y, z, 894, 0.05);
    });
    // Bare broken branches.
    for (let b = 0; b < 4; b++) {
      const i = 26 + b * 9;
      const [x, y, z] = pts[i];
      const dir = s * (b % 2 ? 1 : 0.6);
      const len = 9 + b * 2;
      tubeM(M, line([x, y, z], [x + dir * len, y + len * 0.7, z + (b - 1.5) * 3], 14), (t) => 1.6 - t, (t, d, xx, yy, zz) => J(0x5a554e, xx, yy, zz, 895, 0.05));
    }
    // A glowing seam where the strike still smoulders, low in the split.
    for (let y = 6; y < 22; y += 2) M.set(cx + s, y, cz + Math.round(Math.sin(y * 0.4) * 1.5), y % 4 ? SKY.bolt : SKY.boltHi, true);
  }
  // Roots.
  for (let r = 0; r < 7; r++) {
    const a = (r / 7) * Math.PI * 2;
    tubeM(M, line([cx, 3, cz], [cx + Math.cos(a) * 14, 0, cz + Math.sin(a) * 12], 12), (t) => 2.4 - t * 1.6, (t, d, x, y, z) => J(0x4e4a44, x, y, z, 896, 0.05));
  }
  return bundle([[M, 0.16, cx, 0, cz]]);
}

/**
 * A cairn of squared chalk blocks, course on course and each turned a little on the one below, with a copper
 * lightning rod driven through it and its crown of prongs crackling. Moss climbs its weather side; the hunters who
 * went up before have hung feathers and a bone from the rod and left a lantern burning at its foot.
 */
function buildCairn(seed) {
  const S = 38;
  const M = new VoxelModel(S, 74, S);
  const c = S / 2;
  // [ring radius, blocks in the ring, course height]: dry-laid, every block its own size, set and tone.
  const COURSES = [[8.6, 7, 5], [7.4, 6, 5], [6, 5, 4], [4.6, 4, 5], [3.2, 3, 4], [1.2, 1, 4]];
  let y0 = 0;
  COURSES.forEach(([ring, n, hgt], layer) => {
    // The heart of the course, hidden behind its blocks.
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) if (Math.hypot(x + 0.5 - c, z + 0.5 - c) < ring - 1.5) for (let y = 0; y < hgt; y++) M.set(x, y0 + y, z, ROCK.chalkLo);
    for (let k = 0; k < n; k++) {
      const a = ((k + (layer % 2) * 0.5) / n) * Math.PI * 2 + seed + (hash3(k, layer, seed, 897) - 0.5) * 0.3;
      const turn = a + (hash3(k, layer, seed, 907) - 0.5) * 0.5;
      const out = ring + (hash3(k, layer, seed, 908) - 0.5) * 1.6;
      const bx = c + Math.cos(a) * out;
      const bz = c + Math.sin(a) * out;
      const half = n === 1 ? 2.6 : ((Math.PI * ring) / n) * (0.84 + hash3(k, layer, seed, 909) * 0.2);
      const deep = n === 1 ? 2.6 : 2.6 + hash3(k, layer, seed, 910) * 1.2;
      const top = hgt + (hash3(k, layer, seed, 901) > 0.6 ? 1 : 0) - (hash3(k, layer, seed, 911) > 0.8 ? 1 : 0);
      const tone = hash3(k, layer, seed, 902);
      const reach = Math.ceil(Math.hypot(half, deep)) + 1;
      for (let z = Math.floor(bz - reach); z <= bz + reach; z++)
        for (let x = Math.floor(bx - reach); x <= bx + reach; x++) {
          // The block's own frame: u along its face, v through it.
          const dx = x + 0.5 - bx;
          const dz = z + 0.5 - bz;
          const u = -dx * Math.sin(turn) + dz * Math.cos(turn);
          const v = dx * Math.cos(turn) + dz * Math.sin(turn);
          if (Math.abs(u) > half || Math.abs(v) > deep) continue;
          const corner = Math.abs(u) > half - 1 && Math.abs(v) > deep - 1;
          for (let y = 0; y < top; y++) {
            // Corners knocked off top and bottom.
            if (corner && (y === top - 1 || y === 0) && hash3(x, y0 + y, z, 912) > 0.35) continue;
            let col = tone > 0.7 ? ROCK.chalkHi : tone > 0.34 ? ROCK.chalkMid : tone > 0.1 ? ROCK.chalk : ROCK.chalkLo;
            if (y === 0) col = ROCK.chalkLo;
            // A seam of flint through some blocks; moss low on the weather side; lichen on the tops.
            if (tone > 0.45 && tone < 0.62 && y === Math.floor(top / 2) && hash3(x, y0, z, 903) > 0.3) col = hash3(x, 1, z, 904) > 0.6 ? ROCK.flintHi : ROCK.flint;
            if (layer < 3 && Math.cos(a - 2.6) > 0.3 && y < 3 - layer + (hash3(x, y, z, 905) > 0.5 ? 2 : 0) && hash3(x, y0 + y, z, 906) > 0.3) col = hash3(x, y, z, 913) > 0.5 ? ROCK.turfLo : ROCK.turf;
            if (y === top - 1 && hash3(x >> 1, layer, z >> 1, 914) > 0.78) col = 0xc9c08a;
            M.set(x, y0 + y, z, J(col, x, y0 + y, z, 898, 0.03));
          }
        }
    }
    y0 += hgt;
  });
  copperRod(M, c, y0 - 4, c, 34, seed);
  // Cords tied to the rod, blown out to one side: flight feathers on two of them, a bone on the third.
  for (let k = 0; k < 3; k++) {
    const yT = y0 + 8 + k * 6;
    const dir = [[1, 0.25], [0.3, 1], [0.9, -0.5]][k];
    const len = 6 + k * 2;
    for (let i = 1; i <= len; i++) {
      const x = Math.round(c + dir[0] * i * 0.8);
      const z = Math.round(c + dir[1] * i * 0.8);
      const y = Math.round(yT - i * 0.55 - (i * i) / 22);
      if (i < len - 3) M.set(x, y, z, ROCK.stickLo);
      else if (k === 2) M.set(x, y, z, i === len ? ROCK.boneLo : ROCK.bone);
      else M.set(x, y, z, i === len - 1 ? SKY.white : i === len ? SKY.slateLo : SKY.slateMid);
    }
  }
  // At its foot: a hunters' lantern, still lit; a clay bowl of offerings; a pair of bones laid crosswise.
  const lx = c + 14;
  const lz = c + 3;
  for (let y = 0; y < 7; y++)
    for (let z = -1; z <= 1; z++)
      for (let x = -1; x <= 1; x++) {
        const corner = x !== 0 && z !== 0;
        if (y === 0 || y === 5) M.set(lx + x, y, lz + z, 0x2c2a30);
        else if (y === 6) {
          if (!corner) M.set(lx + x, y, lz + z, x === 0 && z === 0 ? SKY.copperHi : 0x2c2a30);
        } else if (corner) M.set(lx + x, y, lz + z, 0x3a3840);
        else if (x === 0 && z === 0) M.set(lx, y, lz, y < 4 ? 0xffe890 : 0xffb040, true);
        else M.set(lx + x, y, lz + z, y < 4 ? 0xffb040 : 0xff8a2a, true);
      }
  M.set(lx, 7, lz, 0x2c2a30);
  M.set(lx, 8, lz, 0x2c2a30);
  const bx = c + 9;
  const bz = c + 11;
  for (let z = -2; z <= 2; z++)
    for (let x = -2; x <= 2; x++) {
      const d = Math.hypot(x, z);
      if (d > 2.4) continue;
      M.set(bx + x, 0, bz + z, 0x7a4a34);
      if (d > 1.4) M.set(bx + x, 1, bz + z, 0x935a3e);
      else M.set(bx + x, 1, bz + z, (x + z) % 2 ? SKY.gold : SKY.goldLo);
    }
  for (let i = -3; i <= 3; i++) {
    M.set(c - 13 + i, 0, c + 9, Math.abs(i) === 3 ? ROCK.bone : ROCK.boneLo);
    M.set(c - 13, 0, c + 9 + i, Math.abs(i) === 3 ? ROCK.bone : ROCK.boneLo);
  }
  return bundle([[M, 0.16, c, 0, c]]);
}

/**
 * Where lightning struck the down: a star of burnt ground. Glassy black at the strike, cracked charcoal round it,
 * a ring of pale ash, then singed straw breaking up into the grass along its rays.
 */
function buildScorch(seed) {
  const S = 44;
  const M = new VoxelModel(S, 2, S);
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - S / 2;
      const dz = z + 0.5 - S / 2;
      const d = Math.hypot(dx, dz) / (S / 2);
      const a = Math.atan2(dz, dx);
      // Seven uneven rays.
      const ray = Math.abs(Math.sin(a * 3.5 + seed));
      const reach = 0.4 + ray * ray * ray * (0.42 + 0.18 * Math.sin(a * 2 + seed * 3));
      if (d > reach) continue;
      const h = hash3(x, 0, z, seed);
      const t = d / reach;
      // The edge breaks up into the grass.
      if (t > 0.7 && h < (t - 0.7) * 2.6) continue;
      let col;
      if (d < 0.1) col = h > 0.8 ? 0x3a4452 : 0x141216;
      else if (t < 0.45) col = h > 0.86 ? 0x4a4644 : (x + z * 3) % 7 === 0 ? 0x161416 : 0x262224;
      else if (t < 0.62) col = h > 0.5 ? 0x8a8680 : h > 0.2 ? 0x6c6862 : 0x3a3634;
      else col = h > 0.6 ? 0x7a6238 : h > 0.25 ? 0x5a4428 : 0x33291c;
      M.set(x, 0, z, J(col, x, 0, z, 899, 0.04));
      // Cinders standing proud of the burn, and a few beads of fused glass that still hold the light.
      if (t < 0.5 && h > 0.955) M.set(x, 1, z, 0x1c1a1c);
      else if (d < 0.16 && h < 0.05) M.set(x, 1, z, SKY.bolt, true);
    }
  return bundle([[M, 0.16, S / 2, 0, S / 2]]);
}

/** A great slate-and-white flight feather shed on the grass. */
function buildFeather() {
  const M = new VoxelModel(8, 2, 30);
  for (let z = 0; z < 28; z++) {
    M.set(4, 0, z, z < 6 ? SKY.goldLo : SKY.whiteHi);
    const w = z < 6 ? 0 : Math.min(3, Math.round((28 - z) * 0.3 + 1));
    for (let k = 1; k <= w; k++) {
      M.set(4 - k, 0, z, (z >> 2) % 2 ? SKY.slate : SKY.white);
      M.set(4 + k, 0, z, (z >> 2) % 2 ? SKY.slateMid : SKY.whiteLo);
    }
  }
  return bundle([[M, 0.08, 4, 0, 14]]);
}

/**
 * The rune gate on the open down of Highreach Downs, the way into the Thunderhold Aerie. Behind it stands an oak
 * split by lightning, beside it a chalk cairn with a copper rod, and the turf round it is scorched and strewn with
 * great feathers.
 */
export function placeAerieGate(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'aerie-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  const oak = V.outer.oak;
  world.putAt(buildSplitOak(3), oak.x, oak.z, 0.4, 1.1);
  world.circle(oak.x, oak.z, 1.8);
  const cairn = at(5.5, -6.5);
  world.putAt(buildCairn(2), cairn.x, cairn.z, 0.7, 1);
  world.circle(cairn.x, cairn.z, 1.4);
  const scorch = buildScorch(4);
  for (const [b, s, k] of [[8, 3, 1.1], [-6, -7, 0.8], [2, 9, 0.9]]) {
    const p = at(b, s);
    world.putAt(scorch, p.x, p.z, b, k, { y: world.heightAt(p.x, p.z) + 0.02 });
  }
  // Chalk that has tumbled off the cairn, and tufts of thrift in its lee.
  const block = buildFallenBlock();
  const tuft = buildThrift();
  for (const [b, sd, rot, k] of [[3.2, -8.2, 0.6, 0.9], [7.6, -4.6, 2.2, 0.7], [6.8, -9.4, 4, 0.6]]) {
    const p = at(b, sd);
    world.putAt(block, p.x, p.z, rot, k);
  }
  for (const [b, sd, k] of [[4, -4.4, 1.1], [8.2, -6.4, 0.9], [5.2, -9.6, 1], [2.6, -6, 0.9], [7.4, -8.6, 1.2]]) {
    const p = at(b, sd);
    world.putAt(tuft, p.x, p.z, b * 2, k);
  }
  const feather = buildFeather();
  for (let i = 0; i < 9; i++) {
    const p = at(-4 + (i % 3) * 5 + Math.sin(i * 2.1) * 2, -8 + i * 2);
    world.putAt(feather, p.x, p.z, i * 1.9, 1 + (i % 3) * 0.25, { y: world.heightAt(p.x, p.z) + 0.03 });
  }
  const m = world.models;
  for (const [b, s, k] of [[10, 7, 1.2], [12, -3, 0.9], [-7, 10, 1]]) {
    const p = at(b, s);
    world.putAt(m.boulders[k > 1 ? 0 : 1], p.x, p.z, b + s, k);
    world.circle(p.x, p.z, 0.9 * k);
  }
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: 0x8ac8ff });
  world.lightSpots.push({ x: cairn.x, y: world.heightAt(cairn.x, cairn.z) + 4, z: cairn.z, color: 0xb8e0ff });
}
