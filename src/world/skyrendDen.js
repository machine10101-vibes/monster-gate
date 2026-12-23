import * as THREE from 'three';
import { ClockBits, seedHash, seededRng } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { bundle } from './models.js';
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

/** How far below the floor the ground lies where the cliff has fallen away. */
const DROP = -46;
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

/** A rain pool in the arena floor: dark slate water with a pale rim and the sky's light caught on it. */
function buildRainPool(r, seed) {
  const S = Math.ceil((r * 2) / 0.2) + 4;
  const M = new VoxelModel(S, 2, S);
  const c = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) * 0.2;
      const edge = r + (vnoise(x * 0.15, z * 0.15, seed) - 0.5) * 0.6;
      if (d > edge) continue;
      const rim = d > edge - 0.3;
      const glint = hash3(x >> 1, 0, z >> 1, seed) > 0.9;
      M.set(x, 0, z, rim ? J(ROCK.chalkLo, x, 0, z, seed) : glint ? 0x6a8ab8 : J(0x34465e, x, 0, z, seed + 1, 0.05), !rim && glint);
    }
  return bundle([[M, 0.2, c, 0, c]]);
}

/**
 * The bedding of the chalk, drawn on every cliff face of the terrain: thin grey seams between the beds, and every
 * third one a course of dark flint nodules. One mesh for each third of the den, a hair proud of the rock.
 */
function buildStrata(H, material) {
  const BED = 1.15;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const flint = new THREE.Color(ROCK.flint);
  const flintHi = new THREE.Color(ROCK.flintHi);
  const seam = new THREE.Color(0x77736a);
  const meshes = [];
  const BANDS = 3;
  for (let band = 0; band < BANDS; band++) {
    const pos = [];
    const nor = [];
    const col = [];
    const idx = [];
    const quad = (x0, z0, x1, z1, y0, y1, nx, nz, c, shade) => {
      const base = pos.length / 3;
      if (nx > 0 || nz < 0) pos.push(x1, y0, z1, x0, y0, z0, x0, y1, z0, x1, y1, z1);
      else pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0);
      for (let k = 0; k < 4; k++) {
        nor.push(nx, 0, nz);
        col.push(c.r * shade, c.g * shade, c.b * shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const z0 = Math.floor((D * band) / BANDS);
    const z1 = Math.floor((D * (band + 1)) / BANDS);
    for (let z = z0; z < z1; z++)
      for (let x = 0; x < W; x++) {
        const lo = H[z * W + x];
        if (lo < FLOOR - 1) continue;
        for (const [dx, dz] of DIRS) {
          const ax = x + dx;
          const az = z + dz;
          if (ax < 0 || az < 0 || ax >= W || az >= D) continue;
          const hi = H[az * W + ax];
          if (hi - lo < 1.3) continue;
          // The face stands on the border between the two cells and looks back at the lower one.
          // (The terrain's own wall stands 0.04 outside the higher cell.)
          const off = 0.075;
          const fx = dx > 0 ? x + 1 - off : dx < 0 ? x + off : x;
          const fz = dz > 0 ? z + 1 - off : dz < 0 ? z + off : z;
          const ex = dx ? 0 : 1;
          const ez = dx ? 1 : 0;
          // The beds dip gently across the den, so the courses run on from one face to the next.
          const dip = Math.round((vnoise(ax * 0.07, az * 0.07, 301) * 2.4 + ax * 0.02) * 8) / 8;
          for (let k = Math.ceil((lo + 0.3 - dip) / BED); k * BED + dip < hi - 0.2; k++) {
            const y = k * BED + dip;
            if (k % 3 === 0) {
              // Flint: nodules, not a ruled line.
              for (let q = 0; q < 3; q++) {
                const hh = hash3(ax * 3 + q, k, az * 3 + q, 302);
                if (hh < 0.36) continue;
                const a = q / 3 + 0.02;
                const b2 = (q + 1) / 3 - 0.02;
                const yy = y + (hh - 0.6) * 0.1;
                quad(OX + fx + ex * a, OZ + fz + ez * a, OX + fx + ex * b2, OZ + fz + ez * b2, yy, yy + 0.1 + hh * 0.1, -dx, -dz, hh > 0.8 ? flintHi : flint, 0.8 + hh * 0.3);
              }
            } else if (hash3(ax, k, az, 303) > 0.45) {
              quad(OX + fx, OZ + fz, OX + fx + ex, OZ + fz + ez, y, y + 0.09, -dx, -dz, seam, 0.85 + hash3(ax, k, az, 304) * 0.25);
            }
          }
        }
      }
    if (!idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'skyrend-chalk-strata';
    mesh.matrixAutoUpdate = false;
    meshes.push(mesh);
  }
  return meshes;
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
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 198) * 1.6;
        // The spires stand tall; round the arena the cliffs climb in great steps.
        if (cd < V.hall.r) h = 14 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 16) h = (beyond < 2 ? 9 : beyond < 6 ? 14 : 19) + vnoise(x * 0.3, z * 0.3, 199) * 1.4;
        // East and west the cliff has fallen away: a broken lip of chalk, and beyond it the long drop into the storm.
        const gap = cliffGap(x + 0.5 - hx, z + 0.5 - hz);
        if (gap > 0 && cd >= V.hall.r) {
          if (beyond < 2.2) h = Math.min(h, FLOOR + 0.5 + (1 - gap) * 7 + n * 1.3 + (hash3(x, 7, z, 200) > 0.7 ? 0.9 : 0));
          else h = gap > 0.5 ? DROP : Math.min(h, FLOOR - 4 + (1 - gap) * 20);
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
  for (const mesh of buildStrata(H, world.mats.solid)) group.add(mesh);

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

  /* ------------------------------ chalk arches ------------------------------ */
  // A wind-carved arch spans the gallery every dozen strides or so, set square across the way (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside).
  const arches = [buildChalkArch(1), buildChalkArch(2)];
  let archN = 0;
  const archGroups = [];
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
      const g = add(arches[archN % 2], OX + lx, FLOOR - 0.3, OZ + lz, along + Math.PI / 2, 1);
      g.name = 'skyrend-chalk-arch';
      archGroups.push(g);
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
  let rocks = 0;
  let rods = 0;
  let bits = 0;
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
  // Rain pools in the floor.
  for (const [lx, lz, pr] of V.pools) {
    add(buildRainPool(pr, Math.round(lx * 7 + lz)), OX + lx + 0.5, FLOOR - 0.08, OZ + lz + 0.5, lx, 1);
  }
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
    if (cellOpen(lx, lz) && !pool[lz * W + lx]) queue(strike, OX + lx + 0.5, FLOOR + 0.05, OZ + lz + 0.5, i * 1.7, k);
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
  for (const [parts, list] of many) addMany(parts, list, 'skyrend-scatter');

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
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform float uFlash;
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
        // Below it, a sea of cloud far under the cliff, sinking into the dark.
        if (up < 0.0) {
          float d = clamp(-up / 0.6, 0.0, 1.0);
          float sea = fbm(vDir.xz / (0.25 - up) * 2.2 + vec2(t * 0.7, -t));
          vec3 deep = mix(vec3(0.30, 0.34, 0.45) * (0.7 + 0.6 * sea), vec3(0.086, 0.063, 0.122), smoothstep(0.1, 1.0, d));
          col = mix(col, deep, smoothstep(0.0, 0.1, -up));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.8), skyMat);
  skyDome.position.set(V.hall.x, FLOOR - 4, V.hall.z);
  skyDome.name = 'skyrend-storm-sky';
  skyDome.renderOrder = -1;
  skyDome.frustumCulled = false;
  group.add(skyDome);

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
  const respawn = (k) => {
    const s = state[k];
    s.spark = k % 4 === 0;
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
    col.set(k % 4 === 0 ? [0.6, 0.85, 1.0] : [0.85, 0.85, 0.8], k * 3);
    size[k] = k % 4 === 0 ? 0.07 + F() * 0.06 : 0.05 + F() * 0.05;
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
    heightAt: sample,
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
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side (as in the Drowned Fen).
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      const arena = nearArena(at);
      skyDome.visible = arena;
      rain.visible = arena;
      skyMat.uniforms.uTime.value += dt;
      // Lightning: every few seconds a bolt hits one of the spires' rods, and the clouds light up. When and where come
      // from World 1's clock and fixed dice: one strike every 6 s slot, at a fixed moment in it, on every screen.
      const Tw = worldSeconds();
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
      if (arena) {
        for (let k = 0; k < RAIN; k++) {
          const s = rainState[k];
          placeRain(k, Tw);
          const o = k * 6;
          rainPos[o] = s.x;
          rainPos[o + 1] = s.y;
          rainPos[o + 2] = s.z;
          rainPos[o + 3] = s.x - 0.12;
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
        life[k] = s.spark ? fade * (Math.sin(s.age * 31 + s.phase * 5) > 0.2 ? 1 : 0.1) : fade * 0.35;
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

/** A cairn of chalk blocks with a copper lightning rod driven through it, its crown of prongs crackling. */
function buildCairn(seed) {
  const M = new VoxelModel(30, 70, 30);
  const c = 15;
  for (let layer = 0; layer < 6; layer++) {
    const r = 12 - layer * 1.8;
    const y0 = layer * 5;
    for (let k = 0; k < 7 - layer; k++) {
      const a = (k / (7 - layer)) * Math.PI * 2 + layer * 0.6 + seed;
      const bx = c + Math.cos(a) * r * 0.55;
      const bz = c + Math.sin(a) * r * 0.55;
      const sx = 4 + hash3(k, layer, seed, 897) * 3;
      for (let y = y0; y < y0 + 5; y++)
        for (let z = Math.floor(bz - sx); z <= bz + sx; z++)
          for (let x = Math.floor(bx - sx); x <= bx + sx; x++) {
            if (Math.hypot((x - bx) / sx, (z - bz) / sx, (y - y0 - 2.5) / 3) > 1.05) continue;
            M.set(x, y, z, chalk(x, y, z, 898));
          }
    }
  }
  copperRod(M, c, 26, c, 32, seed);
  return bundle([[M, 0.16, c, 0, c]]);
}

/** A ring of scorched turf round a strike: a flat dark disc with glassy flecks. */
function buildScorch(seed) {
  const S = 40;
  const M = new VoxelModel(S, 1, S);
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, z + 0.5 - S / 2) / (S / 2);
      const rays = 0.75 + Math.abs(Math.sin(Math.atan2(z - S / 2, x - S / 2) * 5 + seed)) * 0.3;
      if (d > rays) continue;
      // Burnt black only at the strike, browning out through singed turf to a ragged edge that lets the grass through.
      const h = hash3(x, 0, z, seed);
      if (d > rays * 0.62 && h < (d / rays - 0.62) * 2.2) continue;
      M.set(x, 0, z, h > 0.97 ? 0x9ab8d0 : J(d < 0.12 ? 0x2e2a24 : d < 0.45 ? 0x4e4636 : 0x5e6a3c, x, 0, z, 899, 0.06));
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
