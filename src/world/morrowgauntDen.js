import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter, mix } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { bundle } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { MORROW_DEN as V } from '../data/morrowgauntDen.js';
import { MORROW as C } from '../data/morrowgaunt.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

/** Barrow stone: grey-green sarsen, darker in the cracks, furred with lichen and moss. */
const ROCK = { stone: 0x6e7068, stoneHi: 0x8e9086, stoneLo: 0x4a4c46, dark: 0x2c2e2a, lichen: 0x8a9a5a, lichenHi: 0xb4bc78, peat: 0x2e2620, peatHi: 0x463a2e, root: 0x4a3626, rootLo: 0x2e2218 };

const entryHall = (x, z) => x >= 38 && x < 50 && z >= 162 && z < D;

/**
 * The barrow's floor plan: open ground (the passage, its hollows, the burial chamber and the entry hall), with
 * the standing stones of the broken ring in the chamber. Pure, so tests can check it.
 */
export function planMorrowDen() {
  const open = new Uint8Array(W * D);
  const vault = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 91);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, cz - hz) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        vault[i] = 1;
      }
      for (const [px, pz, pr] of V.stones) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) vault[i] = 0;
    }
  }
  return { open, vault };
}

/* ------------------------------- voxel props ------------------------------- */

/** Sarsen: grey stone in rough courses, lichen in pale blooms, moss on the tops. */
function sarsen(x, y, z, seed, top = false) {
  const n = hash3(x >> 1, y >> 1, z >> 1, seed);
  if (top && n > 0.35) return J(n > 0.75 ? C.mossHi : C.moss, x, y, z, seed + 1, 0.08);
  if (hash3(x >> 2, y >> 2, z >> 2, seed + 2) > 0.86) return J(n > 0.5 ? ROCK.lichenHi : ROCK.lichen, x, y, z, seed + 3, 0.06);
  return J(n > 0.7 ? ROCK.stoneHi : n < 0.22 ? ROCK.stoneLo : ROCK.stone, x, y, z, seed + 4, 0.05);
}

/** A carved spiral on a stone face, faintly lit with grave-fire. True on the groove. */
function spiral(u, v, r0 = 5) {
  const r = Math.hypot(u, v);
  if (r > r0) return false;
  const a = Math.atan2(v, u);
  const f = (r / 1.6 - a / (Math.PI * 2)) % 1;
  return Math.abs((f + 1) % 1 - 0.5) < 0.12;
}

/**
 * A standing stone of the passage or the ring: a tall slab, rough-sided and leaning a little, with a carved
 * spiral on its face that glows grave-green.
 */
function buildStandingStone(seed, H = 46, Wd = 14, T = 9) {
  const M = new VoxelModel(Wd + 4, H + 2, T + 4);
  const cx = (Wd + 4) / 2;
  const cz = (T + 4) / 2;
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const hw = (Wd / 2) * (1 - t * t * 0.35) + (hash3(y >> 2, 1, seed, 2) - 0.5) * 1.4;
    const ht = (T / 2) * (1 - t * 0.25);
    const lean = t * t * 2.2 * (seed % 2 ? 1 : -1);
    const crown = t > 0.88 ? (1 - (t - 0.88) / 0.12) : 1;
    for (let x = 0; x < Wd + 4; x++)
      for (let z = 0; z < T + 4; z++) {
        const dx = (x + 0.5 - cx - lean) / (hw * Math.max(0.35, crown));
        const dz = (z + 0.5 - cz) / ht;
        if (dx * dx + dz * dz * dz * dz > 1) continue;
        const face = z + 0.5 > cz + ht - 1.4;
        if (face && y > H * 0.28 && y < H * 0.78 && spiral(x + 0.5 - cx - lean, y - H * 0.52, Math.min(hw, H * 0.22) - 0.5)) {
          M.set(x, y, z, hash3(x, y, z, seed + 9) > 0.5 ? C.fire : C.fireLo, true);
          continue;
        }
        M.set(x, y, z, sarsen(x, y, z, seed, y > H - 3 || (dx * dx > 0.7 && hash3(x, y, z, seed + 5) > 0.8)));
      }
  }
  return bundle([[M, 0.16, cx, 0, cz]]);
}

/**
 * A trilithon over the passage: two uprights and a heavy lintel across them, cracked by roots that hang down
 * in curtains, with a bronze grave lantern on a chain from its middle.
 */
function buildTrilithon(seed) {
  const L = 66;
  const H = 46;
  const T = 12;
  const M = new VoxelModel(L, H, T);
  const upright = (x0) => {
    for (let y = 0; y < 34; y++)
      for (let x = x0; x < x0 + 9; x++)
        for (let z = 1; z < T - 1; z++) {
          const edge = (x === x0 || x === x0 + 8) && (z === 1 || z === T - 2);
          if (edge && hash3(x, y >> 2, z, seed) > 0.4) continue;
          M.set(x, y, z, sarsen(x, y, z, seed + 10));
        }
  };
  upright(2);
  upright(L - 11);
  // The lintel: a rough beam of stone, sagging a little, cracked down its middle by a root.
  for (let x = 0; x < L; x++) {
    const sag = Math.round(Math.sin((x / L) * Math.PI) * 1.2);
    for (let y = 34 - sag; y < 42 - sag; y++)
      for (let z = 0; z < T; z++) {
        if ((x < 2 || x > L - 3) && hash3(x, y, z, seed + 11) > 0.5) continue;
        const crack = Math.abs(x - L / 2 - Math.sin(y * 0.9) * 1.5) < 0.8;
        if (crack && z > 2 && z < T - 3) {
          M.set(x, y, z, J(ROCK.root, x, y, z, seed + 12));
          continue;
        }
        M.set(x, y, z, sarsen(x, y, z, seed + 13, y === 41 - sag));
      }
  }
  // Root curtains hanging from the lintel's underside, longest at the crack.
  for (let x = 6; x < L - 6; x += 2) {
    if (hash3(x, 0, seed, 14) < 0.35) continue;
    const z = 2 + Math.floor(hash3(x, 1, seed, 15) * (T - 4));
    const near = 1 - Math.min(1, Math.abs(x - L / 2) / (L / 2));
    const len = 3 + Math.floor(hash3(x, 2, seed, 16) * 8 + near * 10);
    let wx = x;
    for (let k = 0; k < len; k++) {
      if (hash3(x, k, seed, 17) > 0.8) wx += hash3(x, k, seed, 18) > 0.5 ? 1 : -1;
      M.set(wx, 33 - k, z, J(k > len - 3 ? ROCK.rootLo : ROCK.root, wx, k, z, seed + 19));
    }
  }
  // The grave lantern: a chain down from the lintel to a bronze cage with a green flame in it.
  const lx = Math.floor(L / 2) + 3;
  for (let y = 26; y < 34; y++) M.set(lx, y, 6, y % 2 ? C.iron : C.ironHi);
  for (let y = 20; y < 26; y++)
    for (let x = lx - 2; x <= lx + 2; x++)
      for (let z = 4; z <= 8; z++) {
        const rim = y === 20 || y === 25;
        const bar = (x === lx - 2 || x === lx + 2) && (z === 4 || z === 8);
        if (rim || bar) M.set(x, y, z, J(y === 25 ? C.verdigris : C.bronze, x, y, z, seed + 20));
        else if (Math.abs(x - lx) <= 1 && z >= 5 && z <= 7 && y > 20 && y < 25) M.set(x, y, z, y > 22 ? C.fireHi : C.fire, true);
      }
  return bundle([[M, 0.16, L / 2, 0, T / 2]]);
}

/** A bone niche cut into the wall: a stone frame, and in it a heap of skulls and long bones and a corpse-candle. */
function buildBoneNiche(seed) {
  const M = new VoxelModel(22, 26, 10);
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 22; x++)
      for (let z = 0; z < 10; z++) {
        const inside = x > 3 && x < 18 && y > 3 && y < 21 && z > 2;
        if (inside) continue;
        if (z > 5 && !(x < 3 || x > 18 || y < 3 || y > 21)) continue;
        M.set(x, y, z, sarsen(x, y, z, seed + 30, y === 25));
      }
  const skull = (bx, by, bz, r) => {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        for (let z = -r; z <= r; z++) {
          const d = Math.hypot(x, y * 1.1, z);
          if (d > r + 0.3) continue;
          const socket = z === r && y === 0 && Math.abs(x) === Math.max(1, r - 1);
          M.set(bx + x, by + y, bz + z, socket ? C.fireLo : J(d > r - 0.6 ? C.bone : C.boneLo, bx + x, by + y, bz + z, seed + 31, 0.05), socket);
        }
  };
  for (let k = 0; k < 6; k++) {
    const bx = 6 + (k % 3) * 4 + Math.floor(hash3(k, seed, 1, 32) * 2);
    const by = 6 + Math.floor(k / 3) * 5;
    skull(bx, by, 6, 2);
  }
  // Long bones stacked under them like cordwood.
  for (let y = 4; y < 6; y++) for (let x = 5; x < 17; x++) for (let z = 4; z < 9; z++) if ((z + y) % 2 === 0) M.set(x, y, z, J(x === 5 || x === 16 ? C.boneHi : C.bone, x, y, z, seed + 33));
  // A stub of corpse-candle burning green on top.
  for (let y = 16; y < 19; y++) M.set(15, y, 7, C.shroudHi);
  M.set(15, 19, 7, C.fireHi, true);
  M.set(15, 20, 7, C.fire, true);
  return bundle([[M, 0.12, 11, 0, 9]]);
}

/** A heap of skulls, antler tines and grave goods on the floor. */
function buildSkullPile(seed) {
  const M = new VoxelModel(20, 10, 20);
  for (let k = 0; k < 9; k++) {
    const cx = 4 + hash3(k, 1, seed, 40) * 12;
    const cz = 4 + hash3(k, 2, seed, 40) * 12;
    const cy = 2 + (k > 5 ? 3 : 0);
    const r = 2.1;
    for (let y = -2; y <= 2; y++)
      for (let z = -2; z <= 2; z++)
        for (let x = -2; x <= 2; x++) {
          if (Math.hypot(x, y, z) > r) continue;
          const eye = y === 0 && z === 2 && Math.abs(x) === 1;
          M.set(cx + x, cy + y, cz + z, eye ? ROCK.dark : J(C.bone, cx + x, cy + y, cz + z, seed + 41, 0.07));
        }
  }
  // A broken antler tine across the heap.
  for (let k = 0; k < 14; k++) M.set(3 + k, 4 + Math.round(Math.sin(k * 0.3) * 2), 10, J(k > 11 ? C.boneHi : C.boneLo, k, 4, 10, seed + 42));
  for (let x = 0; x < 20; x++) for (let z = 0; z < 20; z++) if (Math.hypot(x - 10, z - 10) < 9 + hash3(x, 0, z, seed) * 1.5) M.set(x, 0, z, J(ROCK.peatHi, x, 0, z, seed + 43));
  return bundle([[M, 0.12, 10, 0, 10]]);
}

/** A curving antler, drawn into a voxel model: a beam with tines off its upper side. */
function antler(M, base, dir, len, r0, seed, fire = false) {
  let [x, y, z] = base;
  let [dx, dy, dz] = dir;
  for (let s = 0; s < len; s++) {
    const t = s / len;
    const r = Math.max(0.6, r0 * (1 - t * 0.7));
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++)
        for (let c = -r; c <= r; c++) {
          if (a * a + b * b + c * c > r * r + 0.3) continue;
          const lit = fire && t > 0.75;
          M.set(x + a, y + b, z + c, lit ? (hash3(s, a, c, seed) > 0.5 ? C.fire : C.fireHi) : J(t > 0.8 ? C.boneHi : hash3(s, a, b, seed) > 0.8 ? C.moss : C.bone, x + a, y + b, z + c, seed, 0.06), lit);
        }
    if (s > 4 && s % 7 === 3 && t < 0.85) {
      // A tine, up and out.
      let tx = x;
      let ty = y;
      let tz = z;
      const tl = Math.round((1 - t) * 8 + 3);
      for (let k = 0; k < tl; k++) {
        tx += dx * 0.3;
        ty += 0.9;
        tz += dz * 0.3;
        M.set(tx, ty, tz, J(k > tl - 2 ? C.boneHi : C.bone, tx, ty, tz, seed + 1, 0.05));
        if (k < tl / 2) M.set(tx + 1, ty, tz, J(C.bone, tx, ty, tz, seed + 2, 0.05));
      }
    }
    x += dx;
    y += dy;
    z += dz;
    dy += 0.06;
    const l = Math.hypot(dx, dy, dz);
    dx /= l;
    dy /= l;
    dz /= l;
  }
}

/**
 * The cairn-throne: a stepped heap of grey stones as high as a house, heaped over with shed antlers, a great
 * arch of antlers behind it hung with grave lanterns and shrouds, and green fire burning in the stone bowls at
 * its foot.
 */
function buildCairnThrone() {
  const S = 80;
  const H = 96;
  const T = 44;
  const M = new VoxelModel(S, H, T);
  const cx = S / 2;
  // The cairn: rough stones in tiers, broadest at the base.
  for (let y = 0; y < 44; y++) {
    const r = 34 - y * 0.62;
    for (let z = 0; z < T; z++)
      for (let x = 0; x < S; x++) {
        const dx = (x + 0.5 - cx) / r;
        const dz = (z + 0.5 - 14) / (r * 0.55);
        if (dx * dx + dz * dz > 1) continue;
        const block = hash3(x >> 2, y >> 2, z >> 2, 50);
        if (block < 0.12 && dx * dx + dz * dz > 0.7) continue;
        const seam = (x & 3) === 0 && (y & 3) === 0;
        M.set(x, y, z, seam ? ROCK.dark : sarsen(x, y, z, 51, hash3(x, y + 1, z, 52) > 0.6 && y % 4 === 3));
      }
  }
  // The seat: a slab cut into the front of the cairn, worn by the bulk of what rests there.
  for (let y = 14; y < 26; y++) for (let x = cx - 12; x < cx + 12; x++) for (let z = 18; z < 30; z++) M.clear(x, y, z);
  for (let x = cx - 13; x < cx + 13; x++) for (let z = 16; z < 31; z++) M.set(x, 13, z, sarsen(x, 13, z, 53, true));
  // The arch of antlers behind it, both sides sweeping up and in, tines everywhere.
  for (const s of [-1, 1]) {
    antler(M, [cx + s * 18, 38, 8], [s * 0.55, 0.8, 0.15], 46, 3.2, 54 + s);
    antler(M, [cx + s * 10, 42, 6], [s * 0.3, 0.95, -0.05], 38, 2.6, 56 + s);
    antler(M, [cx + s * 26, 22, 18], [s * 0.85, 0.4, 0.3], 26, 2.2, 58 + s);
  }
  // Shed antlers heaped over the cairn's flanks.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI - Math.PI / 2 + (hash3(k, 0, 0, 60) - 0.5) * 0.3;
    const bx = cx + Math.sin(a) * (22 + (k % 3) * 4);
    const bz = 14 + Math.cos(a) * 12;
    const by = 6 + (k % 4) * 7;
    antler(M, [bx, by, bz], [Math.sin(a) * 0.7, 0.35, Math.cos(a) * 0.5], 12 + (k % 3) * 4, 1.4, 61 + k);
  }
  // Grave lanterns hanging from the arch, and shrouds draped between the tines.
  for (const [lx, ly, lz] of [[cx - 30, 72, 18], [cx + 30, 72, 18], [cx - 16, 84, 10], [cx + 16, 84, 10], [cx, 70, 8]]) {
    for (let y = ly; y < ly + 6; y++) M.set(lx, y, lz, y % 2 ? C.iron : C.ironHi);
    for (let y = ly - 6; y < ly; y++)
      for (let x = lx - 2; x <= lx + 2; x++)
        for (let z = lz - 2; z <= lz + 2; z++) {
          const frame = y === ly - 6 || y === ly - 1 || ((x === lx - 2 || x === lx + 2) && (z === lz - 2 || z === lz + 2));
          if (frame) M.set(x, y, z, J(y === ly - 1 ? C.verdigris : C.bronze, x, y, z, 70));
          else if (Math.abs(x - lx) <= 1 && Math.abs(z - lz) <= 1) M.set(x, y, z, y > ly - 4 ? C.fireHi : C.fire, true);
        }
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 18; k++) {
      const x0 = cx + s * (8 + k);
      const sag = Math.sin((k / 18) * Math.PI) * 9;
      for (let y = 0; y < 3 + (k % 4); y++) {
        const yy = Math.round(60 - sag - y - k * 0.6);
        M.set(x0, yy, 9, J(y > 2 ? C.shroudLo : k % 3 ? C.shroud : C.shroudHi, x0, yy, 9, 71, 0.05));
      }
    }
  }
  // Stone fire-bowls at its foot, full of green flame.
  for (const s of [-1, 1]) {
    const bx = cx + s * 22;
    const bz = 34;
    for (let y = 0; y < 8; y++) {
      const r = y < 5 ? 2 + y * 0.4 : 4.2;
      for (let x = Math.floor(bx - r); x <= bx + r; x++)
        for (let z = Math.floor(bz - r); z <= bz + r; z++) {
          const d = Math.hypot(x + 0.5 - bx, z + 0.5 - bz);
          if (d > r) continue;
          if (y >= 6 && d < r - 1.2) continue;
          M.set(x, y, z, sarsen(x, y, z, 72));
        }
    }
    for (let y = 6; y < 13; y++) {
      const r = 3.2 - (y - 6) * 0.42;
      for (let x = Math.floor(bx - r); x <= bx + r; x++)
        for (let z = Math.floor(bz - r); z <= bz + r; z++) {
          if (Math.hypot(x + 0.5 - bx, z + 0.5 - bz) > r || hash3(x, y, z, 73) < 0.2) continue;
          M.set(x, y, z, y > 10 ? C.fireHi : y > 8 ? C.fire : C.fireLo, true);
        }
    }
  }
  return bundle([[M, 0.22, cx, 0, 14]]);
}

/** A low grave mound: a hump of peat and turf with a stone at its head. */
function buildGraveMound(seed) {
  const M = new VoxelModel(26, 14, 16);
  for (let x = 0; x < 26; x++)
    for (let z = 0; z < 16; z++) {
      const d = ((x - 13) / 12) ** 2 + ((z - 8) / 7) ** 2;
      if (d > 1) continue;
      const top = Math.round((1 - d) * 5);
      for (let y = 0; y <= top; y++) M.set(x, y, z, y === top ? J(hash3(x, 0, z, seed) > 0.55 ? C.moss : ROCK.peatHi, x, y, z, seed) : J(ROCK.peat, x, y, z, seed + 1));
    }
  for (let y = 0; y < 12; y++) for (let x = 0; x < 3; x++) for (let z = 6; z < 10; z++) if (!(y === 11 && x === 0)) M.set(x, y, z, sarsen(x, y, z, seed + 2, y === 11));
  return bundle([[M, 0.14, 13, 0, 8]]);
}

/**
 * The Antlered Barrow. A map of its own, far from the overworld: a passage grave of standing stones under the
 * moor, lit by green corpse-lights and drifting with fog, where Gloamhounds lie up, opening into a round burial
 * chamber with a broken ring of stones. Morrowgaunt waits there before its cairn-throne of antlers.
 */
export function buildMorrowDen(world) {
  const { open, vault } = planMorrowDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 92);
      const patch = vnoise(x * 0.18, z * 0.18, 93) * 0.7 + vnoise(x * 0.5, z * 0.5, 94) * 0.3;
      let h = FLOOR + n * 0.08;
      // Peat and old flagstones, moss creeping over both.
      let tile = patch < 0.32 ? TILE.MOSS_STONE : patch > 0.7 ? TILE.GRAVEL : TILE.DIRT;
      let r = 0.62 + patch * 0.08;
      let g = 0.66 + patch * 0.1;
      let b = 0.6;
      const dPath = (() => {
        let best = Infinity;
        for (let k = 0; k < V.path.length - 1; k++) best = Math.min(best, segDist(x + 0.5, z + 0.5, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]));
        return best;
      })();
      // A worn way of flagstones down the middle of the passage.
      if (dPath < 1.6 && z > 60) {
        tile = TILE.FLAGSTONE;
        r = 0.66;
        g = 0.68;
        b = 0.64;
      }
      if (vault[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        // The chamber floor: a great disc of laid flagstones round a ring of grave-fire-scorched earth.
        tile = cd < 9 ? TILE.DARK_STONE : cd < 10.5 ? TILE.GRAVEL : TILE.FLAGSTONE;
        const ringGlow = Math.max(0, 1 - Math.abs(cd - 9.8) / 1.2);
        r = 0.64 + ringGlow * 0.05;
        g = 0.68 + ringGlow * 0.4;
        b = 0.62 + ringGlow * 0.18;
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.12, z * 0.14, 96) * 0.65 + vnoise(x * 0.4, z * 0.4, 97) * 0.35;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 98) * 1.4;
        // Round the chamber the wall climbs in turf-topped steps to the dome of the barrow.
        if (cd < V.hall.r) h = 12 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 12) h = (beyond < 2 ? 9 : beyond < 5 ? 12.5 : 16) + vnoise(x * 0.3, z * 0.3, 99);
        // Drystone walling low down, packed earth and roots above, moss on the steps.
        tile = strata > 0.62 ? TILE.MOSS_STONE : strata < 0.36 ? TILE.DIRT : TILE.STONE;
        r = (tile === TILE.DIRT ? 0.62 : 0.7) + strata * 0.08;
        g = (tile === TILE.DIRT ? 0.58 : 0.74) + strata * 0.08;
        b = (tile === TILE.DIRT ? 0.5 : 0.68) + strata * 0.04;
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
  group.name = 'morrowgaunt-den';
  group.add(land);
  group.visible = false;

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

  const lights = [];
  const m = world.models;
  const stoneKinds = [buildStandingStone(1), buildStandingStone(2, 52, 13, 8), buildStandingStone(3, 40, 15, 10)];

  /* ------------------------------ the passage grave ------------------------------ */
  // Trilithons across the passage at intervals, their lanterns the only light between the hollows.
  const trilithon = [buildTrilithon(1), buildTrilithon(2)];
  const archSight = [];
  let arches = 0;
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 5; s < len - 3; s += 11) {
      const t = s / len;
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      if (lz < 62) continue;
      // Turned with the way: the model runs along its own x, so it spans the passage with an upright on each side.
      const along = Math.atan2(bx - ax, bz - az);
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      const x = OX + lx;
      const z = OZ + lz;
      const g = add(trilithon[arches % 2], x, FLOOR - 0.1, z, along, 0.98);
      g.name = 'morrowgaunt-trilithon';
      archSight.push({ g, line: archLine(g) });
      for (const sd of [-1, 1]) world.circle(x + nx * sd * 4.4, z + nz * sd * 4.4, 0.9);
      lights.push({ x: x + nx * 0.5, y: FLOOR + 2.2, z: z + nz * 0.5, color: C.fire });
      arches++;
    }
  }

  // Bone niches and standing stones along the foot of the walls, facing into the passage.
  const niches = [buildBoneNiche(1), buildBoneNiche(2)];
  let placed = 0;
  let stoodUp = 0;
  for (let z = 4; z < D - 4; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (open[i]) continue;
      const toward = open[i - 1] ? [-1, 0] : open[i + 1] ? [1, 0] : open[i - W] ? [0, -1] : open[i + W] ? [0, 1] : null;
      if (!toward) continue;
      const n = noise(x, z, 95);
      const wx = OX + x + 0.5 + toward[0] * 0.6;
      const wz = OZ + z + 0.5 + toward[1] * 0.6;
      const face = Math.atan2(toward[0], toward[1]);
      if (vault[i - 1] || vault[i + 1] || vault[i - W] || vault[i + W]) continue;
      if (n > 0.955 && placed < 26) {
        add(niches[placed % 2], wx, FLOOR - 0.1, wz, face, 1.1);
        world.circle(wx, wz, 0.6);
        if (placed % 3 === 0) lights.push({ x: wx, y: FLOOR + 2.3, z: wz, color: C.fireLo });
        placed++;
      } else if (n < 0.03 && stoodUp < 22) {
        add(stoneKinds[stoodUp % 3], wx, FLOOR - 0.2, wz, face, 0.8 + (stoodUp % 3) * 0.12);
        world.circle(wx, wz, 0.9);
        stoodUp++;
      }
    }
  }

  /* ------------------------------ the burial chamber ------------------------------ */
  // The broken stone ring.
  V.stones.forEach(([lx, lz], k) => {
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    const face = Math.atan2(V.hall.x - x, V.hall.z - z);
    const g = add(stoneKinds[k % 3], x, FLOOR - 0.3, z, face, 1.15 + (k % 2) * 0.15);
    g.name = 'morrowgaunt-ring-stone';
    lights.push({ x: x + Math.sin(face) * 1.8, y: FLOOR + 3.2, z: z + Math.cos(face) * 1.8, color: C.fireLo });
  });
  for (const [lx, lz, yaw] of V.fallen) {
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    const g = add(stoneKinds[0], x, FLOOR + 0.6, z, yaw, 1.1);
    g.rotation.order = 'YXZ';
    g.rotation.x = Math.PI / 2 - 0.08;
    g.name = 'morrowgaunt-fallen-stone';
    for (let s = -2; s <= 2; s++) world.circle(x + Math.sin(yaw) * s * 1.2, z + Math.cos(yaw) * s * 1.2, 1);
  }
  // The cairn-throne.
  const throne = add(buildCairnThrone(), V.throne.x, FLOOR - 0.4, V.throne.z, 0, 1);
  throne.name = 'morrowgaunt-cairn-throne';
  for (let dx = -7; dx <= 7; dx += 2) world.circle(V.throne.x + dx, V.throne.z + 1, 2.2);
  for (const s of [-1, 1]) {
    lights.push({ x: V.throne.x + s * 4.8, y: FLOOR + 3, z: V.throne.z + 4.5, color: C.fire });
    world.circle(V.throne.x + s * 4.8, V.throne.z + 4.4, 1.1);
  }
  lights.push({ x: V.throne.x, y: FLOOR + 14, z: V.throne.z + 3, color: C.fireHi });
  // Grave mounds and skull heaps round the chamber's edge, outside the ring.
  const mounds = [buildGraveMound(1), buildGraveMound(2)];
  const piles = [buildSkullPile(1), buildSkullPile(2), buildSkullPile(3)];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.26;
    const rr = V.hall.r - 3.2;
    const lx = hx + Math.cos(a) * rr;
    const lz = hz + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(lx), Math.floor(lz)) || lz > hz + V.hall.r - 6 && Math.abs(lx - hx) < 7) continue;
    if (Math.hypot(lx - (V.throne.x - OX), lz - (V.throne.z - OZ)) < 10) continue;
    const x = OX + lx;
    const z = OZ + lz;
    if (k % 2) add(mounds[k % 2], x, sample(x, z) - 0.05, z, a + Math.PI / 2, 1.2);
    else add(piles[k % 3], x, sample(x, z), z, a, 1);
    world.circle(x, z, k % 2 ? 1.6 : 0.8);
  }
  // Skull heaps in the hollows, where the hounds have dragged what they found.
  let heaps = 0;
  for (const [px, pz, pr] of V.hollows) {
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.4));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.4));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      add(heaps % 2 ? piles[heaps % 3] : mounds[heaps % 2], x, sample(x, z), z, a, 0.9);
      world.circle(x, z, 0.8);
      if (k === 0) lights.push({ x, y: FLOOR + 1.4, z, color: C.fireLo });
      heaps++;
    }
  }
  // Glowing grave-caps and fallen rock along the walls, never in the walking line.
  let rocks = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || rocks >= 60) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge || noise(x, z, 100) > 0.1) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      const pick = rocks % 4;
      const parts = pick === 0 ? m.boulders[rocks % 2] : pick === 1 ? m.mushGlow?.[rocks % 2] : m.rocks[rocks % 4];
      if (!parts) continue;
      add(parts, wx, sample(wx, wz), wz, x * z, pick === 1 ? 1.1 : 0.7 + (rocks % 3) * 0.3);
      if (pick !== 1) world.circle(wx, wz, 0.5);
      rocks++;
    }
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'morrowgaunt-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0x9affc8 });

  /* ------------------------------ the crack in the dome ------------------------------ */
  // Moonlight comes down through a crack in the barrow's dome in a thin cold shaft.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.5 + 0.5 * sin(vUv.x * 34.0 + sin(uTime * 0.25 + vUv.x * 7.0) * 2.0);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.4) * ray * 0.08;
        gl_FragColor = vec4(vec3(0.7, 0.92, 0.86) * a, a);
      }`,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 8.5, 24, 24, 1, true), shaftMat);
  shaft.position.set(V.hall.x, FLOOR + 12, V.hall.z);
  shaft.name = 'morrowgaunt-moon-shaft';
  shaft.renderOrder = 5;
  group.add(shaft);
  lights.push({ x: V.hall.x, y: FLOOR + 6, z: V.hall.z, color: 0xd4dce8 });

  /* ------------------------------- fog ------------------------------- */
  // Low banks of grave fog that creep along the floor of the passage and pool in the chamber.
  const fogMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec2 vW; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vW * 0.12 + vec2(uTime * 0.05, uTime * 0.03);
        float f = n(p) * 0.6 + n(p * 2.3 - uTime * 0.04) * 0.4;
        float a = smoothstep(0.42, 0.85, f) * 0.32;
        gl_FragColor = vec4(mix(vec3(0.55, 0.66, 0.62), vec3(0.62, 0.9, 0.74), f), a);
      }`,
  });
  const fogLayers = [];
  for (const [y, k] of [[FLOOR + 0.35, 0], [FLOOR + 0.85, 1]]) {
    const fog = new THREE.Mesh(new THREE.PlaneGeometry(W - 4, D - 4), fogMat);
    fog.rotation.x = -Math.PI / 2;
    fog.position.set(OX + W / 2, y, OZ + D / 2 + k * 0.7);
    fog.renderOrder = 4;
    fog.name = 'morrowgaunt-fog';
    group.add(fog);
    fogLayers.push(fog);
  }

  /* ------------------------------- particles ------------------------------- */
  // Corpse-lights: big soft green wisps that drift along the passage; and motes of grave-dust falling from the dome.
  const BITS = 260;
  const openCells = [];
  const vaultCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (vault[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 8) vaultCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e21);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.kind = k % 9 === 0 ? 'wisp' : k % 3 === 0 ? 'dust' : 'mote';
    const cells = s.kind === 'dust' ? vaultCells : openCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.kind === 'dust' ? FLOOR + 9 + R() * 10 : s.kind === 'wisp' ? FLOOR + 1.2 + R() * 2.5 : FLOOR + 0.2 + R() * 2;
    s.vy = s.kind === 'dust' ? -(0.8 + R()) : s.kind === 'wisp' ? (R() - 0.5) * 0.2 : 0.2 + R() * 0.4;
    s.max = s.kind === 'wisp' ? 7 + R() * 5 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    const kind = k % 9 === 0 ? 'wisp' : k % 3 === 0 ? 'dust' : 'mote';
    col.set(kind === 'wisp' ? [0.4, 1.0, 0.62] : kind === 'dust' ? [0.7, 0.78, 0.74] : [0.55, 0.95, 0.7], k * 3);
    size[k] = kind === 'wisp' ? 0.55 + F() * 0.35 : kind === 'dust' ? 0.06 + F() * 0.05 : 0.09 + F() * 0.08;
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
      varying vec3 vCol; varying float vA; varying float vSoft;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; vSoft = step(0.3, aSize); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA; varying float vSoft;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        if (vSoft > 0.5) { float d = length(c) * 2.0; if (d > 1.0) discard; float a = (1.0 - d) * (1.0 - d) * vA * 0.9; gl_FragColor = vec4(vCol * a, a); return; }
        if (abs(c.x) + abs(c.y) > 0.5) discard; gl_FragColor = vec4(vCol * vA, vA); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const minimap = paintBarrowMap(open, vault);

  return {
    kind: 'morrowgaunt',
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
    area: 'Wyndmere Moor',
    areaBanner: ['The Monster Gate', 'Wyndmere Moor'],
    hint: `The Antlered Barrow — the lair of Morrowgaunt, the Barrow Stag. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Gloamhounds lie up along the passage grave. Morrowgaunt, the Barrow Stag, waits in the burial chamber at its end. Watch the ground and the lanterns in its antlers.',
    /** What stands where: the Gloamhounds along the passage, then Morrowgaunt in the chamber. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'gloamhound', x, z, delay: 30 })),
      { type: 'morrowgaunt', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /** Drifts the corpse-lights, the fog and the dust. Called every frame while the barrow is on screen. */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      // A trilithon that stands between the camera and the hunter steps aside.
      for (const { g } of archSight) g.visible = true;
      if (at && game?.camera) stepAside(archSight, game.camera.position, at, 3.6);
      shaftMat.uniforms.uTime.value += dt;
      fogMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        const drift = s.kind === 'wisp' ? 0.6 : 0.25;
        s.x += Math.sin(s.age * (s.kind === 'wisp' ? 0.5 : 1.3) + s.phase) * drift * dt;
        s.y += (s.vy + (s.kind === 'wisp' ? Math.sin(s.age * 1.7 + s.phase) * 0.25 : 0)) * dt;
        s.z += Math.cos(s.age * (s.kind === 'wisp' ? 0.4 : 1.1) + s.phase) * drift * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const flick = s.kind === 'wisp' ? 0.75 + Math.sin(s.age * 9 + s.phase) * 0.15 : 1;
        life[k] = Math.sin(Math.min(1, s.age / s.max) * Math.PI) * (s.kind === 'dust' ? 0.45 : 0.85) * flick;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

/**
 * The Monster Gate on Wyndmere Moor, at the head of the Barrow Track: the rune gate, and behind it an old barrow
 * mound with its broken ring of standing stones, a trilithon over its door and corpse-lights in the heather.
 */
export function placeBarrowMoor(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'barrow-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  const mound = at(11, 0);
  world.putAt(buildGraveMound(7), mound.x, mound.z, g.yaw + Math.PI / 2, 2.6);
  world.circle(mound.x, mound.z, 4.6);
  const door = at(6.4, 0);
  world.putAt(buildTrilithon(3), door.x, door.z, g.yaw, 0.85);
  for (const s of [-1, 1]) {
    const u = at(6.4, s * 3.8);
    world.circle(u.x, u.z, 0.7, door);
  }
  const stones = [buildStandingStone(11), buildStandingStone(12, 52, 13, 8), buildStandingStone(13, 40, 15, 10)];
  const ring = [[-9, 1.05], [-6.6, 0.9], [-1.6, 1], [5.2, 0.95], [8.8, 1.1], [11.6, 0.8]];
  ring.forEach(([a, s], i) => {
    const ang = Math.PI + a * 0.16;
    const r = 13;
    const p = at(11 + Math.cos(ang) * -r * 0.55, Math.sin(ang) * r);
    world.putAt(stones[i % 3], p.x, p.z, g.yaw + a * 0.12, s);
    world.circle(p.x, p.z, 0.9 * s);
  });
  // A stone fallen on the track side, and corpse-lights about the gate.
  const lone = at(-3, 7.5);
  world.putAt(stones[0], lone.x, lone.z, g.yaw + 0.4, 0.9);
  world.circle(lone.x, lone.z, 0.9);
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: C.fire });
  world.lightSpots.push({ x: door.x, y: world.heightAt(door.x, door.z) + 3, z: door.z, color: C.fireHi });
}

function paintBarrowMap(open, vault) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = vault[i] ? [128, 140, 128] : open[i] ? [96, 104, 92] : [30, 32, 30];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#3cff8a';
  ctx.fillRect(V.throne.x - OX - 4, V.throne.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#bcb294';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  void mix;
  return c;
}
