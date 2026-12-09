import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { markGateDressing } from './gateClearing.js';
import { bundle } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { QUAGMAW_DEN as V } from '../data/quagmawDen.js';
import { QUAG } from '../data/quagmaw.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const WATER = V.water;
/** The boardwalk planks stand this high. */
const DECK = FLOOR + 0.36;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

/** Rotten timber: grey-brown boards, black where the water has had them. */
const WOOD = { lo: 0x2a2219, mid: 0x46392a, hi: 0x63523b, pale: 0x7e6c52, wet: 0x1e1a14 };

/** The peat bank the hunter lands on, in front of the exit gate. */
const landing = (x, z) => x >= 38 && x < 53 && z >= 165 && z < D;

/**
 * The fen's floor plan: open ground (the boardwalk, the flooded hollows, the great cavern and the landing), the bog-oak
 * roots standing in the cavern, the deeper pools and the mire, and which cells carry boardwalk. Pure, so tests can check it.
 */
export function planQuagmawDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const pool = new Uint8Array(W * D);
  const mire = new Uint8Array(W * D);
  const walk = new Uint8Array(W * D);
  const dry = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const mx = V.mire.x - OX;
  const mz = V.mire.z - OZ;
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
      if (landing(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !landing(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        continue;
      }
      if (landing(x, z) || z >= 163) dry[i] = 1;
      // The boardwalk runs the length of the fen and stops where the cavern opens out.
      if (dPath < 1.35 && !hall[i] && !dry[i]) walk[i] = 1;
      for (const [px, pz, pr] of V.pools) if (Math.hypot(cx - px, cz - pz) < pr) pool[i] = 1;
      if (Math.hypot(cx - mx, cz - mz) < V.mire.r + (n - 0.5) * 1.2) mire[i] = 1;
    }
  }
  return { open, hall, pool, mire, walk, dry };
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

const bezier = (a, b, c, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  const u = 1 - t;
  return [0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]);
});

/** Bog oak: wood gone black in the peat, twisted grain, silvered where it stands out of the water, weed lower down. */
function bogOak(x, y, z, wetBelow = 6, seed = 1) {
  const grain = Math.abs(Math.sin(x * 0.8 + Math.sin(y * 0.25 + z * 0.4) * 2.6 + z * 0.6)) < 0.2;
  if (y < wetBelow && hash3(x >> 1, y, z >> 1, seed) > 0.55) return J(hash3(x, y, z, seed + 1) > 0.5 ? QUAG.weed : QUAG.mossLo, x, y, z, seed + 2, 0.06);
  if (grain) return J(QUAG.peatLo, x, y, z, seed + 3, 0.05);
  const h = hash3(x >> 1, y >> 2, z >> 1, seed + 4);
  return J(h > 0.88 ? WOOD.pale : h > 0.6 ? QUAG.peatHi : h > 0.25 ? QUAG.peatMid : QUAG.peat, x, y, z, seed + 5, 0.05);
}

/** A strand of weed and moss hanging from (x, y, z), swinging a little as it falls. */
function weedStrand(M, x, y, z, len, seed) {
  for (let k = 0; k < len; k++) M.set(x + Math.round(Math.sin(k * 0.5 + seed) * 0.8), y - k, z, k % 4 === 3 ? QUAG.mossHi : k > len - 3 ? QUAG.weed : QUAG.moss);
}

/** A drowned lantern hanging from (x, y, z): an iron cage, rusted, round a candle of wisp-light that will not go out. */
function hangLantern(M, x, y, z, chain = 3, s = 1) {
  for (let k = 0; k < chain; k++) M.set(x, y - k, z, k % 2 ? QUAG.iron : QUAG.ironHi);
  const top = y - chain;
  const h = Math.round(6 * s);
  const r = Math.round(2 * s);
  for (let dy = 0; dy < h; dy++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const edge = Math.abs(dx) === r || Math.abs(dz) === r;
        const cap = dy === 0 || dy === h - 1;
        if (cap) {
          if (Math.abs(dx) + Math.abs(dz) <= r + (dy === 0 ? 0 : 1)) M.set(x + dx, top - dy, z + dz, dy === 0 ? QUAG.rust : QUAG.iron);
        } else if (edge && Math.abs(dx) === r && Math.abs(dz) === r) M.set(x + dx, top - dy, z + dz, hash3(dx, dy, dz, 31) > 0.5 ? QUAG.rustHi : QUAG.iron);
        else if (!edge && Math.abs(dx) < r && Math.abs(dz) < r) M.set(x + dx, top - dy, z + dz, dy < h / 2 ? QUAG.lanternHi : QUAG.lantern, true);
      }
}

/* ------------------------------- voxel props ------------------------------- */

/**
 * A length of rotten boardwalk: boards laid across two stringers on posts driven into the bog. Some boards are gone,
 * some are broken short, some sag. Local z runs along the walk; the deck's top is 0.9 m above the model's base.
 */
function buildBoardwalk(seed) {
  const L = 36;
  const Wd = 26;
  const M = new VoxelModel(Wd, 10, L);
  for (const x of [3, Wd - 4]) {
    for (let z = 0; z < L; z++) for (const y of [6, 7]) M.set(x, y, z, J(WOOD.lo, x, y, z, seed, 0.05));
    for (const z of [2, L - 3]) for (let y = 0; y < 8; y++) M.set(x, y, z, J(y < 4 ? WOOD.wet : WOOD.lo, x, y, z, seed + 1, 0.05));
  }
  for (let b = 0; b < L / 4; b++) {
    const r = hash3(b, seed, 1, 801);
    if (r < 0.1) continue;
    const short = r < 0.22 ? Math.round(hash3(b, seed, 2, 802) * 10) + 6 : Wd;
    const left = hash3(b, seed, 3, 803) > 0.5;
    const sag = r > 0.9 ? 1 : 0;
    for (let x = 0; x < Wd; x++) {
      if (left ? x >= short : x < Wd - short) continue;
      if ((x === 0 || x === Wd - 1) && hash3(x, b, seed, 804) > 0.5) continue;
      for (let dz = 0; dz < 3; dz++) {
        const z = b * 4 + dz;
        const c = dz === 0 ? WOOD.hi : hash3(x >> 2, b, dz, seed + 805) > 0.8 ? WOOD.pale : hash3(x, b, dz, seed + 806) > 0.7 ? WOOD.lo : WOOD.mid;
        M.set(x, 8 - (sag && x > Wd / 2 ? 1 : 0), z, J(c, x, 8, z, seed + 807, 0.05));
      }
    }
    // A nail head or a patch of moss on some boards.
    if (hash3(b, seed, 4, 808) > 0.6) M.set(Math.round(hash3(b, seed, 5, 809) * (Wd - 1)), 9, b * 4 + 1, hash3(b, seed, 6, 810) > 0.5 ? QUAG.moss : QUAG.rust);
  }
  return bundle([[M, 0.1, Wd / 2, 0, L / 2]]);
}

/**
 * A drowned lantern post: a crooked bog-oak stake driven into the fen, a hooked iron arm at the top with a lantern
 * hanging from it, barnacles and snail shells at the waterline and weed trailing from the hook.
 */
function buildLanternPost(seed) {
  const M = new VoxelModel(22, 40, 14);
  const lean = (hash3(seed, 1, 1, 820) - 0.5) * 3;
  const pts = bezier([6, 0, 7], [6 + lean, 18, 7], [7 + lean * 1.6, 34, 7], 34);
  tubeM(M, pts, (t) => 2.1 - t * 0.6, (t, d, x, y, z) => bogOak(x, y, z, 8, 821 + seed));
  for (let k = 0; k < 10; k++) {
    const a = k * 2.3 + seed;
    const y = 3 + Math.round(hash3(k, seed, 2, 822) * 5);
    M.set(6 + Math.round(Math.cos(a) * 2.2), y, 7 + Math.round(Math.sin(a) * 2.2), hash3(k, seed, 3, 823) > 0.5 ? QUAG.barnacleHi : QUAG.barnacle);
  }
  // The iron arm, hooked at the end.
  const top = pts[pts.length - 1];
  for (let x = 0; x <= 10; x++) M.set(top[0] + x, top[1] - (x > 8 ? x - 8 : 0), top[2], x % 3 ? QUAG.iron : QUAG.rust);
  hangLantern(M, Math.round(top[0] + 10), Math.round(top[1]) - 2, Math.round(top[2]), 2, 1);
  weedStrand(M, Math.round(top[0] + 7), Math.round(top[1]) - 1, Math.round(top[2]) + 1, 9, seed);
  return bundle([[M, 0.1, 6, 0, 7]]);
}

/**
 * A root arch of bog oak over the boardwalk: two black roots climb from the water either side, cross overhead and
 * knot together, hung with weed and a drowned lantern, an old eel-trap caught in the knot.
 */
function buildRootArch(seed) {
  const L = 76;
  const H = 50;
  const T = 16;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const sides = [
    bezier([6, 0, zc - 2], [3 + seed, H * 0.92, zc + 1], [L * 0.64, H - 8, zc], 70),
    bezier([L - 6, 0, zc + 2], [L - 3 - seed, H * 0.9, zc - 1], [L * 0.36, H - 7, zc], 70),
  ];
  sides.forEach((pts, s) => {
    tubeM(M, pts, (t) => 5 - t * 2.4 + (t < 0.07 ? (0.07 - t) * 40 : 0), (t, d, x, y, z) => (d < 0.6 ? null : bogOak(x, y, z, 9, 830 + s)));
    // Gnarls: knots bulging out of the root.
    for (let i = 10; i < pts.length - 10; i += 19) {
      const [x, y, z] = pts[i];
      tubeM(M, [[x, y, z + 3]], 2.6, (t, d, xx, yy, zz) => bogOak(xx, yy, zz, 0, 832));
    }
  });
  // Weed and moss hanging from the crown, and a lantern on a chain.
  for (let k = 0; k < 12; k++) {
    const x = 14 + k * 4.2 + hash3(k, seed, 1, 833) * 2;
    const top = H - 9 - Math.abs(x - L / 2) * 0.28;
    weedStrand(M, Math.round(x), Math.round(top), Math.round(zc + (hash3(k, seed, 2, 834) - 0.5) * 8), 4 + Math.round(hash3(k, seed, 3, 835) * 10), k + seed);
  }
  hangLantern(M, Math.round(L / 2 + (seed % 2 ? 6 : -6)), H - 10, zc, 6, 1.1);
  // A broken eel-trap wedged in the knot.
  for (let y = 0; y < 8; y++)
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const r = 3.4 - y * 0.25;
      if (a % 2 && y % 3) continue;
      if (a > 11 && y > 3) continue;
      M.set(L / 2 + 4 + Math.round(Math.cos(ang) * r), H - 6 + y, zc + Math.round(Math.sin(ang) * r), y % 3 === 0 ? QUAG.wickerHi : QUAG.wicker);
    }
  return bundle([[M, 0.16, L / 2, 0, T / 2]]);
}

/**
 * A great bog-oak root that comes down out of the cavern's peat roof to the water: a twisted black trunk flaring into
 * claw-like buttress roots, crusted with barnacles at the waterline, weed hanging off it and lanterns drowned among
 * the roots.
 */
function buildRootColumn(seed) {
  const S = 64;
  const H = 120;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  const trunk = bezier([c, 0, c], [c + (seed % 2 ? 4 : -4), H * 0.5, c + 3], [c + (seed % 2 ? -2 : 2), H - 1, c - 2], 100);
  tubeM(M, trunk, (t) => 9 - t * 3 + Math.sin(t * 17 + seed) * 0.8, (t, d, x, y, z) => (d < 0.62 ? null : bogOak(x, y, z, 10, 840 + seed)));
  // Buttress roots clawing out into the water.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + seed * 0.7;
    const reach = 18 + hash3(k, seed, 1, 841) * 8;
    const pts = bezier([c + Math.cos(a) * 5, 16, c + Math.sin(a) * 5], [c + Math.cos(a) * reach * 0.7, 8, c + Math.sin(a) * reach * 0.7], [c + Math.cos(a) * reach, -1, c + Math.sin(a) * reach], 30);
    tubeM(M, pts, (t) => 4.4 - t * 3, (t, d, x, y, z) => bogOak(x, y, z, 8, 842 + k));
  }
  // Barnacles round the waterline.
  for (let k = 0; k < 60; k++) {
    const a = hash3(k, seed, 2, 843) * Math.PI * 2;
    const y = 2 + Math.round(hash3(k, seed, 3, 844) * 7);
    const r = 9.4 - y * 0.05;
    M.set(c + Math.round(Math.cos(a) * r), y, c + Math.round(Math.sin(a) * r), hash3(k, seed, 4, 845) > 0.6 ? QUAG.barnacleHi : QUAG.barnacle);
  }
  // Weed hanging off the trunk higher up, and two lanterns caught in it.
  for (let k = 0; k < 14; k++) {
    const t = 0.25 + hash3(k, seed, 5, 846) * 0.6;
    const p = trunk[Math.round(t * 100)];
    const a = hash3(k, seed, 6, 847) * Math.PI * 2;
    const r = 9 - t * 3 + 0.6;
    weedStrand(M, Math.round(p[0] + Math.cos(a) * r), Math.round(p[1]), Math.round(p[2] + Math.sin(a) * r), 6 + Math.round(hash3(k, seed, 7, 848) * 12), k);
  }
  hangLantern(M, c + 10, 46, c + 2, 5, 1.2);
  hangLantern(M, c - 9, 64, c - 4, 7, 1);
  return bundle([[M, 0.12, c, 0, c]]);
}

/**
 * One of the bog-oak roots that vault the cavern: it climbs out of the wall, arches up and in under the peat roof,
 * thinning as it goes, weed hanging off its belly and here and there a drowned lantern.
 */
function buildVaultRoot(seed) {
  const L = 100;
  const H = 80;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const pts = bezier([4, 0, zc], [8 + seed * 3, H * 0.94, zc + (seed % 2 ? 3 : -3)], [L - 4, H - 9, zc], 120);
  tubeM(M, pts, (t) => 7 - t * 4.2 + (t < 0.05 ? (0.05 - t) * 70 : 0), (t, d, x, y, z) => (d < 0.55 ? null : bogOak(x, y, z, 10, 850 + seed)));
  for (let i = 28; i < pts.length - 6; i += 11) {
    const [x, y, z] = pts[i];
    const r = 7 - (i / 120) * 4.2;
    if (i % 3 === 0) hangLantern(M, Math.round(x), Math.round(y - r), Math.round(z), 3 + (i % 5), 1);
    else weedStrand(M, Math.round(x), Math.round(y - r), Math.round(z + (hash3(i, seed, 2, 851) - 0.5) * 6), 5 + Math.round(hash3(i, seed, 3, 852) * 12), i + seed);
  }
  return bundle([[M, 0.25, 0, 0, T / 2]]);
}

/** A clump of grave reeds and cattails, taller than a hunter, some stems broken over. */
function buildReedClump(seed, tall = 1) {
  const M = new VoxelModel(24, 48, 24);
  const n = 22 + Math.round(hash3(seed, 1, 1, 860) * 10);
  for (let k = 0; k < n; k++) {
    const a = hash3(k, seed, 2, 861) * Math.PI * 2;
    const r = hash3(k, seed, 3, 862) * 8;
    const x0 = 12 + Math.cos(a) * r;
    const z0 = 12 + Math.sin(a) * r;
    const h = Math.round((22 + hash3(k, seed, 4, 863) * 22) * tall);
    const lean = (hash3(k, seed, 5, 864) - 0.5) * 0.25;
    const broken = hash3(k, seed, 6, 865) > 0.85 ? Math.round(h * 0.6) : h;
    for (let y = 0; y < broken; y++) {
      const x = x0 + Math.cos(a) * y * lean;
      const z = z0 + Math.sin(a) * y * lean;
      M.set(x, y, z, J(y < 4 ? QUAG.reedLo : y > h * 0.8 ? QUAG.reedHi : QUAG.reed, Math.round(x), y, Math.round(z), seed + 866, 0.06));
    }
    if (broken < h) {
      // The top flops over.
      for (let k2 = 0; k2 < h - broken; k2++) M.set(x0 + Math.cos(a) * (broken * lean + k2), broken - k2 * 0.4, z0 + Math.sin(a) * (broken * lean + k2), QUAG.reedLo);
    } else if (k % 3 === 0) {
      // A cattail head.
      for (let y = h - 6; y < h - 1; y++) {
        const x = x0 + Math.cos(a) * y * lean;
        const z = z0 + Math.sin(a) * y * lean;
        for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) M.set(x + dx * 0.6, y, z + dz * 0.6, y === h - 6 ? QUAG.cattailHi : QUAG.cattail);
      }
    }
  }
  return bundle([[M, 0.06, 12, 0, 12]]);
}

/** A broken eel-trap of rotten wicker lying on its side, its funnel mouth staved in. */
function buildEelTrap(seed) {
  const M = new VoxelModel(16, 12, 26);
  for (let z = 0; z < 24; z++) {
    const r = z < 4 ? 2 + z : z > 18 ? 6 - (z - 18) * 0.6 : 5.6;
    for (let a = 0; a < 28; a++) {
      const ang = (a / 28) * Math.PI * 2;
      if (z % 3 && a % 3) continue;
      if (z > 10 && z < 16 && ang > 0.4 && ang < 2 + seed * 0.1) continue;
      const x = 8 + Math.cos(ang) * r;
      const y = 6 + Math.sin(ang) * r * 0.9;
      if (y < 0) continue;
      M.set(x, y, z, z % 3 === 0 ? J(QUAG.wickerHi, a, z, 0, 870 + seed, 0.06) : J(QUAG.wicker, a, z, 0, 871, 0.06));
    }
  }
  for (const z of [0, 12, 23]) for (let a = 0; a < 28; a++) {
    const ang = (a / 28) * Math.PI * 2;
    const r = z === 0 ? 2 : z === 23 ? 2.4 : 5.6;
    M.set(8 + Math.cos(ang) * r, 6 + Math.sin(ang) * r * 0.9, z, QUAG.wickerLo);
  }
  return bundle([[M, 0.07, 8, 0, 12]]);
}

/**
 * The wreck against the cavern's far wall: a rotted punt staved in on a heap of peat, drowned lanterns and grave
 * markers half sunk round it, reeds through everything and a broken eel-trap on top. The hydra's own midden.
 */
function buildWreck() {
  const L = 110;
  const H = 70;
  const T = 60;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  // The heap of peat and drowned things.
  for (let z = 0; z < T; z++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot((x + 0.5 - cx) / 52, (z + 0.5 - 26) / 26);
      if (d > 1) continue;
      const top = Math.round((1 - d * d) * 16 + vnoise(x * 0.18, z * 0.18, 880) * 5);
      for (let y = 0; y < top; y++) M.set(x, y, z, y === top - 1 && hash3(x, y, z, 881) > 0.5 ? J(QUAG.moss, x, y, z, 882) : J(hash3(x >> 1, y, z >> 1, 883) > 0.7 ? QUAG.peatMid : QUAG.peat, x, y, z, 884, 0.05));
    }
  // The punt, keel up, on top of the heap: long and flat, ribs showing through the staved-in hull.
  for (let z = 14; z < 46; z++)
    for (let x = 22; x < 92; x++) {
      const t = (x - 22) / 70;
      const half = 10 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.4;
      const dz = Math.abs(z + 0.5 - 30);
      if (dz > half) continue;
      const y = 22 + Math.round((1 - (dz / Math.max(1, half)) ** 2) * 6);
      const hole = Math.hypot(x - 60, z - 26) < 7;
      if (hole && (x + z) % 4) continue;
      M.set(x, y, z, J((x % 9 === 0) ? WOOD.lo : hash3(x >> 2, 0, z, 885) > 0.7 ? WOOD.pale : WOOD.mid, x, y, z, 886, 0.05));
      M.set(x, y - 1, z, WOOD.wet);
    }
  // Grave markers sunk at angles round the heap.
  for (let k = 0; k < 7; k++) {
    const x = 10 + k * 15 + Math.round(hash3(k, 1, 1, 887) * 4);
    const z = 46 + Math.round(hash3(k, 2, 1, 888) * 8);
    const lean = (hash3(k, 3, 1, 889) - 0.5) * 0.5;
    for (let y = 0; y < 18; y++) for (let dx = -2; dx <= 2; dx++) M.set(x + dx + Math.round(y * lean), y + 4, z, J(y > 15 && Math.abs(dx) === 2 ? QUAG.mossHi : QUAG.bone, x, y, dx, 890, 0.05));
    for (let dx = -5; dx <= 5; dx++) M.set(x + dx + Math.round(13 * lean), 17, z, QUAG.bone);
  }
  // Lanterns drowned in the heap, still burning.
  for (const [x, y, z] of [[18, 16, 30], [40, 14, 44], [76, 15, 42], [94, 12, 28], [58, 34, 30]]) hangLantern(M, x, y, z, 1, 1.2);
  // Reeds through it all.
  for (let k = 0; k < 80; k++) {
    const x = Math.round(hash3(k, 4, 1, 891) * (L - 1));
    const z = Math.round(hash3(k, 5, 1, 892) * (T - 1));
    const d = Math.hypot((x + 0.5 - cx) / 52, (z + 0.5 - 26) / 26);
    if (d > 0.98) continue;
    const base = Math.round((1 - d * d) * 16);
    const h = 8 + Math.round(hash3(k, 6, 1, 893) * 22);
    for (let y = 0; y < h; y++) M.set(x, base + y, z, y > h - 4 && k % 3 === 0 ? QUAG.cattail : y > h * 0.7 ? QUAG.reedHi : QUAG.reed);
  }
  return bundle([[M, 0.14, cx, 0, 26]]);
}

/** A flat pool of bog water for the glade outside: black, with an oily green sheen and a muddy rim. */
function buildMirePool(r, seed) {
  const S = Math.ceil((r * 2) / 0.2) + 4;
  const M = new VoxelModel(S, 2, S);
  const c = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) * 0.2;
      const edge = r + (vnoise(x * 0.15, z * 0.15, seed) - 0.5) * 0.9;
      if (d > edge) continue;
      const rim = d > edge - 0.35;
      const sheen = !rim && vnoise(x * 0.3, z * 0.3, seed + 3) > 0.68;
      M.set(x, 0, z, rim ? J(QUAG.peatMid, x, 0, z, seed) : sheen ? J(QUAG.muckHi, x, 0, z, seed + 1, 0.08) : J(QUAG.muck, x, 0, z, seed + 2, 0.04));
      if (!rim && hash3(x, 1, z, seed) > 0.992) M.set(x, 1, z, QUAG.wisp, true);
    }
  return bundle([[M, 0.2, c, 0, c]]);
}

/* ------------------------------- shaders ------------------------------- */

/** Black bog water: peat-dark and still, an oily green sheen, slow ripples and the wisp-light caught in it. */
function bogWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uRage: { value: 0 } },
    vertexShader: `
      attribute float aEdge; varying vec2 vP; varying float vEdge;
      void main(){ vP = position.xz; vEdge = aEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vP; varying float vEdge; uniform float uTime; uniform float uRage;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vP * 0.35;
        float a = n(p + vec2(uTime * 0.05, uTime * 0.03));
        float b = n(p * 2.3 - vec2(uTime * 0.07, -uTime * 0.04));
        float oil = smoothstep(0.62, 0.8, n(p * 0.7 + vec2(-uTime * 0.02, uTime * 0.015)));
        float ripple = smoothstep(0.08, 0.0, abs(a - b));
        vec3 col = mix(vec3(0.035, 0.04, 0.025), vec3(0.08, 0.075, 0.045), a);
        col += vec3(0.12, 0.42, 0.34) * ripple * 0.35;
        col = mix(col, vec3(0.16, 0.3, 0.12) + vec3(0.2, 0.05, 0.25) * b, oil * 0.45);
        col += vec3(0.9, 0.35, 0.05) * uRage * ripple * 0.25;
        float edge = smoothstep(0.5, 0.0, vEdge);
        col = mix(col, vec3(0.16, 0.14, 0.08), edge * 0.5);
        float alpha = 0.78 - edge * 0.3 + ripple * 0.08;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Drowned Fen. A map of its own, far from the overworld: a rotting boardwalk winds north over black water,
 * between reed beds, drowned lantern posts and the roots of bog oaks, past flooded hollows where Boglings lie in the
 * reeds, into a vast flooded cavern round the mire where Quagmaw, the Mire Hydra, lies.
 */
export function buildQuagmawDen(world) {
  const { open, hall, pool, mire, walk, dry } = planQuagmawDen();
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
      const n = noise(x, z, 192);
      const patch = vnoise(x * 0.16, z * 0.16, 193) * 0.7 + vnoise(x * 0.5, z * 0.5, 194) * 0.3;
      let h = FLOOR + n * 0.05;
      // Peat and silt under the water, black and soft, with drowned weed in patches.
      let tile = patch > 0.6 ? TILE.GRASS : patch < 0.32 ? TILE.DIRT : TILE.MOSS_STONE;
      let r = 0.42 + patch * 0.1;
      let g = 0.44 + patch * 0.14;
      let b = 0.3;
      if (tile === TILE.DIRT) {
        r = 0.5;
        g = 0.42;
        b = 0.32;
      }
      if (dry[i]) {
        // The peat bank at the landing: dry, mossy, threaded with roots.
        h = FLOOR + 0.3 + n * 0.08;
        tile = patch > 0.5 ? TILE.GRASS : TILE.DIRT;
        r = 0.62;
        g = 0.62 + patch * 0.12;
        b = 0.42;
      }
      if (walk[i]) {
        // Under the boardwalk: the deck itself is the floor.
        h = DECK;
        tile = TILE.DIRT;
        r = 0.36;
        g = 0.3;
        b = 0.24;
      }
      if (pool[i]) {
        h = FLOOR - 0.22;
        r *= 0.6;
        g *= 0.6;
        b *= 0.6;
      }
      if (mire[i]) {
        h = FLOOR - 0.12 + n * 0.04;
        tile = TILE.DIRT;
        r = 0.3;
        g = 0.3;
        b = 0.2;
      }
      if (hall[i] && !mire[i]) {
        // Round the mire the silt is pale with drowned reed.
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const lit = Math.max(0, 1 - cd / 14);
        g += lit * 0.08;
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.13, z * 0.11, 195) * 0.65 + vnoise(x * 0.45, z * 0.45, 196) * 0.35;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 197) * 1.4;
        // Round the cavern the peat climbs in banks to the roof; the bog-oak roots stand as tall.
        if (cd < V.hall.r) h = 15 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 8.5 : beyond < 5 ? 12.5 : 16.5) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
        // Peat banks, root-threaded, moss on the ledges.
        tile = strata > 0.62 ? TILE.MOSS_STONE : strata < 0.34 ? TILE.GRASS : TILE.DIRT;
        r = tile === TILE.DIRT ? 0.42 + strata * 0.08 : 0.38;
        g = tile === TILE.DIRT ? 0.34 + strata * 0.06 : 0.46 + strata * 0.08;
        b = tile === TILE.DIRT ? 0.26 : 0.28;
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
  group.name = 'quagmaw-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  const wetCell = (lx, lz) => cellOpen(lx, lz) && !walk[lz * W + lx] && !dry[lz * W + lx];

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

  /* ------------------------------ the black water ------------------------------ */
  // One sheet over every wet cell, the fen and the cavern; it pales a little where it laps the boardwalk and the banks.
  const waterMat = bogWaterMaterial();
  {
    const pos = [];
    const edge = [];
    const idx = [];
    const edgeAt = (x, z) => {
      let best = 3;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (!wetCell(x + dx, z + dz)) best = Math.min(best, Math.hypot(dx, dz));
      return best / 3;
    };
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (!wetCell(x, z)) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, WATER, OZ + cz);
          edge.push(edgeAt(cx, cz));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const water = new THREE.Mesh(geo, waterMat);
    water.name = 'quagmaw-water';
    water.renderOrder = 3;
    group.add(water);
  }

  /* ------------------------------ the boardwalk ------------------------------ */
  // Lengths of rotten boardwalk laid end to end down the middle of the fen, a lantern post every so often beside it.
  const walks = [buildBoardwalk(1), buildBoardwalk(2), buildBoardwalk(3)];
  const posts = [buildLanternPost(1), buildLanternPost(2), buildLanternPost(3)];
  let nWalk = 0;
  let nPost = 0;
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const along = Math.atan2(bx - ax, bz - az);
    for (let s = 1.8; s < len + 1; s += 3.5) {
      const t = Math.min(1, s / len);
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      const i = Math.floor(lz) * W + Math.floor(lx);
      if (!walk[i]) continue;
      add(walks[nWalk % 3], OX + lx, DECK - 0.9, OZ + lz, along + (hash3(nWalk, 1, 1, 900) - 0.5) * 0.06, 1);
      nWalk++;
    }
    // A drowned lantern post beside the walk, swapping sides as it goes.
    for (let s = 4; s < len - 1; s += 9) {
      const t = s / len;
      const side = nPost % 2 ? 1 : -1;
      const lx = ax + (bx - ax) * t + Math.cos(along) * side * 2.6;
      const lz = az + (bz - az) * t - Math.sin(along) * side * 2.6;
      if (!wetCell(Math.floor(lx), Math.floor(lz))) continue;
      const wx = OX + lx;
      const wz = OZ + lz;
      add(posts[nPost % 3], wx, FLOOR - 0.3, wz, along + (side > 0 ? Math.PI : 0) + Math.PI / 2, 1);
      world.circle(wx, wz, 0.35);
      if (nPost % 2 === 0) lights.push({ x: wx, y: FLOOR + 3, z: wz, color: 0xffc860 });
      nPost++;
    }
  }

  /* ------------------------------ root arches ------------------------------ */
  // Arches of bog-oak root stand over the walk at its bends (spaced out so the follow camera is seldom behind one).
  const arches = [buildRootArch(1), buildRootArch(2)];
  const archGroups = [];
  for (const k of [1, 3, 5, 7]) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const lx = ax + (bx - ax) * 0.5;
    const lz = az + (bz - az) * 0.5;
    if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
    const along = Math.atan2(bx - ax, bz - az);
    const g = add(arches[archGroups.length % 2], OX + lx, FLOOR - 0.4, OZ + lz, along + Math.PI / 2, 1);
    g.name = 'quagmaw-root-arch';
    archGroups.push(g);
    const nx = Math.cos(along);
    const nz = -Math.sin(along);
    for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.9);
    lights.push({ x: OX + lx, y: FLOOR + 5, z: OZ + lz, color: 0xffc860 });
  }

  /* ------------------------------ reeds, lilies and roots ------------------------------ */
  // Reed beds crowd the foot of the banks; lilies and drowned stumps lie out on the water; eel-traps in the hollows.
  const clumps = [buildReedClump(1), buildReedClump(2, 1.2), buildReedClump(3, 0.8), buildReedClump(4, 1.1)];
  const traps = [buildEelTrap(1), buildEelTrap(2)];
  let reeds = 0;
  let lilies = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!wetCell(x, z) || mire[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W] || !open[i - 2] || !open[i + 2];
      const n = noise(x, z, 199);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (edge && n < 0.32 && reeds < 150) {
        add(clumps[reeds % 4], wx, FLOOR - 0.1, wz, n * 70, 1 + (reeds % 3) * 0.25);
        reeds++;
      } else if (!edge && n > 0.93 && lilies < 70 && m.lily?.length) {
        add(m.lily[lilies % m.lily.length], wx, WATER + 0.01, wz, n * 30, 1 + (lilies % 3) * 0.3);
        lilies++;
      } else if (edge && n > 0.9 && m.reeds?.length) {
        add(m.reeds[(x + z) % m.reeds.length], wx, FLOOR, wz, n * 40, 1.3);
      }
    }
  }
  for (const [px, pz, pr] of V.hollows) {
    for (let k = 0; k < 6; k++) {
      const a = k * 1.13 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.2));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.2));
      if (!wetCell(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k % 3 === 0) add(traps[k % 2], x, FLOOR - 0.15, z, a, 1);
      else if (k % 3 === 1) {
        add(clumps[k % 4], x, FLOOR - 0.1, z, a, 1.5);
      } else if (m.stumps?.length) {
        add(m.stumps[k % m.stumps.length], x, FLOOR - 0.2, z, a, 1.1);
        world.circle(x, z, 0.6);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 2, z: OZ + pz, color: QUAG.wisp });
  }

  /* ------------------------------ the great cavern ------------------------------ */
  // Roots vault the cavern from its rim, under the peat roof.
  const ribs = [buildVaultRoot(1), buildVaultRoot(2)];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    // Not across the mouth of the fen (south).
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const g = add(ribs[k % 2], V.hall.x + Math.cos(a) * rr, FLOOR - 0.5, V.hall.z + Math.sin(a) * rr, 0, 1);
    g.rotation.y = -a + Math.PI;
    g.name = 'quagmaw-vault-root';
  }
  // The great roots that come down to the water.
  const columns = [buildRootColumn(1), buildRootColumn(2)];
  V.pillars.forEach(([lx, lz, pr], k) => {
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    add(columns[k % 2], OX + lx, FLOOR - 0.4, OZ + lz, k * 1.3, 1);
    lights.push({ x: OX + lx, y: FLOOR + 4.6, z: OZ + lz + pr + 1, color: 0xffc860 });
  });
  // Wisp-lit pools.
  for (const [lx, lz] of V.pools) lights.push({ x: OX + lx, y: FLOOR + 1, z: OZ + lz, color: QUAG.wisp });
  // Reed beds round the cavern's edge.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.35) continue;
    const rr = V.hall.r - 2.5 - (k % 3) * 0.8;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    add(clumps[k % 4], x, FLOOR - 0.1, z, a * 3, 1.3 + (k % 2) * 0.4);
  }

  /* ------------------------------- the wreck ------------------------------- */
  const wreck = add(buildWreck(), V.wreck.x, FLOOR - 0.7, V.wreck.z, 0, 1);
  wreck.name = 'quagmaw-wreck';
  for (let dx = -6; dx <= 6; dx += 2) world.circle(V.wreck.x + dx, V.wreck.z + 0.6, 1.8);
  lights.push({ x: V.wreck.x, y: FLOOR + 4, z: V.wreck.z + 5, color: 0xffc860 });
  lights.push({ x: V.wreck.x - 7, y: FLOOR + 2, z: V.wreck.z + 5, color: QUAG.wisp });
  lights.push({ x: V.wreck.x + 7, y: FLOOR + 2, z: V.wreck.z + 5, color: QUAG.wisp });
  lights.push({ x: V.mire.x, y: FLOOR + 2.5, z: V.mire.z, color: QUAG.wisp });

  // The way out is a rune gate across the peat bank. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'quagmaw-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR + 0.3, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xc8ffe8 });

  /* ------------------------------ marsh mist ------------------------------ */
  // A low mist over the cavern's water, drifting, pale green where the wisps light it.
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec2 vP; void main(){ vUv = uv; vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; varying vec2 vP; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float fade = smoothstep(1.0, 0.6, r);
        float m = n(vP * 0.12 + vec2(uTime * 0.04, -uTime * 0.03)) * 0.6 + n(vP * 0.3 - vec2(uTime * 0.06, 0.0)) * 0.4;
        float a = smoothstep(0.35, 0.85, m) * fade * 0.16;
        gl_FragColor = vec4(mix(vec3(0.55, 0.7, 0.6), vec3(0.6, 1.0, 0.85), m), a);
      }`,
  });
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(V.hall.r * 2.2, V.hall.r * 2.2), mistMat);
  mist.rotation.x = -Math.PI / 2;
  mist.position.set(V.hall.x, WATER + 0.75, V.hall.z);
  mist.renderOrder = 4;
  mist.name = 'quagmaw-mist';
  group.add(mist);

  /* ------------------------------- particles ------------------------------- */
  // Will-o'-wisps drifting and bobbing through the fen and the cavern, small gas motes rising off the water, and
  // bubbles of marsh gas breaking out of the mire.
  const BITS = 300;
  const openCells = [];
  const mireCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i] || walk[i]) continue;
    openCells.push(i);
    if (mire[i]) mireCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e22);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.kind = k < 36 ? 'wisp' : k % 3 === 0 && mireCells.length ? 'bubble' : 'mote';
    const cells = s.kind === 'bubble' ? mireCells : openCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.kind === 'wisp' ? WATER + 0.8 + R() * 2.6 : WATER + 0.05;
    s.vy = s.kind === 'wisp' ? 0 : s.kind === 'bubble' ? 0.6 + R() * 0.8 : 0.15 + R() * 0.35;
    s.max = s.kind === 'wisp' ? 7 + R() * 6 : s.kind === 'bubble' ? 0.8 + R() * 0.6 : 3 + R() * 4;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    const wisp = k < 36;
    col.set(wisp ? (k % 4 === 0 ? [1.0, 0.82, 0.4] : [0.45, 1.0, 0.8]) : k % 3 === 0 ? [0.5, 0.9, 0.4] : [0.55, 0.95, 0.85], k * 3);
    size[k] = wisp ? 0.45 + F() * 0.3 : 0.06 + F() * 0.08;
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
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float core = smoothstep(0.18, 0.0, d); float a = vA * (pow(max(1.0 - d * 2.0, 0.0), 2.0) * 0.7 + core * 0.6); gl_FragColor = vec4((vCol + core * 0.5) * a, a); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const minimap = paintFenMap(open, hall, walk, mire);

  return {
    kind: 'quagmaw',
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
    area: 'Saltmarch Hollow',
    areaBanner: ['Falenstine Marches', 'Saltmarch Hollow'],
    hint: `The Drowned Fen — the lair of Quagmaw, the Mire Hydra. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Boglings lie in the reeds along the boardwalk. Quagmaw, the Mire Hydra, waits in the mire. Watch all three heads, and stay out of her spit.',
    /** What stands where: the Boglings along the fen, then Quagmaw in the mire. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'bogling', x, z, delay: 30 })),
      { type: 'quagmaw', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /** True over the black water (for splashes). */
    wetAt(x, z) {
      return wetCell(Math.floor(x - OX), Math.floor(z - OZ));
    },
    /**
     * Drifts the wisps, the motes and the bubbles, and moves the water and the mist. Called every frame while the fen
     * is on screen. `at` is the hunter: the root arch over them steps aside so the follow camera keeps them in view.
     */
    update(dt, at = null) {
      if (!group.visible) return;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      waterMat.uniforms.uTime.value += dt;
      mistMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 'wisp') {
          // A wisp wanders, bobs, and now and then darts.
          s.x += Math.sin(s.age * 0.7 + s.phase) * 0.6 * dt;
          s.z += Math.cos(s.age * 0.5 + s.phase * 2) * 0.6 * dt;
          s.y += Math.sin(s.age * 1.9 + s.phase) * 0.25 * dt;
        } else {
          s.x += Math.sin(s.age * 1.5 + s.phase) * 0.15 * dt;
          s.y += s.vy * dt;
          s.z += Math.cos(s.age * 1.3 + s.phase) * 0.15 * dt;
        }
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        life[k] = s.kind === 'wisp' ? fade * (0.55 + 0.45 * Math.sin(s.age * 3 + s.phase)) : s.kind === 'bubble' ? fade * 0.7 : fade * 0.4;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
    /** Tints the water toward fire while Quagmaw's gas burns (0..1). */
    setRage(k) {
      waterMat.uniforms.uRage.value = k;
    },
  };
}

function paintFenMap(open, hall, walk, mire) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = walk[i] ? [120, 96, 66] : mire[i] ? [26, 40, 30] : hall[i] ? [44, 62, 50] : open[i] ? [40, 56, 44] : [30, 24, 18];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(V.wreck.x - OX - 4, V.wreck.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#4af0c4';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------ the outer gate ------------------------------ */

/**
 * The rune gate in the reedy glade of Saltmarch Hollow, the way down into the Drowned Fen. Behind it a sunken mire of
 * black water stands in the grass, ringed with reeds and cattails, lilies on it; two drowned lantern posts lean over it
 * and a broken eel-trap lies at the water's edge.
 */
export function placeFenGate(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'fen-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  const m = world.models;
  const put = (parts, p, rot, scale, opts) => {
    world.putAt(parts, p.x, p.z, rot, scale, opts);
    markGateDressing(world, p.x, p.z);
  };
  // The mire: a broad black pool behind the gate, and two smaller ones beside it.
  for (const [back, side, r, seed] of [[10, 0, 4.6, 1], [7.5, -6.5, 2.4, 2], [8, 6.8, 2, 3]]) {
    const p = at(back, side);
    put(buildMirePool(r, 900 + seed), p, seed, 1, { y: world.heightAt(p.x, p.z) + 0.04 });
    // Lilies on the water.
    for (let k = 0; k < 3 && m.lily?.length; k++) {
      const a = k * 2.1 + seed;
      const q = { x: p.x + Math.cos(a) * r * 0.5, z: p.z + Math.sin(a) * r * 0.5 };
      put(m.lily[k % m.lily.length], q, a, 1.2, { y: world.heightAt(p.x, p.z) + 0.1 });
    }
  }
  // Reeds and cattails in an arc round the back of the glade.
  const clumps = [buildReedClump(5, 1.2), buildReedClump(6), buildReedClump(7, 1.3)];
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i - 5) * 0.3;
    const reach = 6.2 + (i % 3) * 1.4;
    const p = { x: g.x + Math.sin(g.yaw + a) * reach, z: g.z + Math.cos(g.yaw + a) * reach };
    put(clumps[i % 3], p, a * 2.3, 1.4 + (i % 2) * 0.3);
  }
  // Drowned lantern posts leaning over the mire, one each side of the way in.
  const post = buildLanternPost(4);
  for (const s of [-1, 1]) {
    const p = at(4.6, s * 4.6);
    put(post, p, g.yaw + (s > 0 ? Math.PI : 0), 1.15);
    world.circle(p.x, p.z, 0.35);
    world.lightSpots.push({ x: p.x, y: world.heightAt(p.x, p.z) + 3.2, z: p.z, color: 0xffc860 });
  }
  // A broken eel-trap at the water's edge, and a bog-oak stump.
  put(buildEelTrap(3), at(5.2, -2.6), 0.6, 1.2);
  if (m.stumps?.length) {
    const p = at(12.5, 5);
    put(m.stumps[0], p, 1.1, 1.3);
    world.circle(p.x, p.z, 0.7);
  }
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: QUAG.wisp });
}
