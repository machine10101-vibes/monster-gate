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

/** Rotten timber: grey-brown boards bleached pale on top (so the walk reads in the dim), black where the water has had them. */
const WOOD = { lo: 0x3a2e20, mid: 0x6a563c, hi: 0x8a7352, pale: 0xb09a74, wet: 0x1e1a14, rope: 0xb8a070, ropeLo: 0x7a6844 };
/** Foxfire: the pale blue-green fungus that glows on the fen's dead wood and wet peat. */
const FOX = { cap: 0x6ef0c8, capHi: 0xd6fff0, gill: 0x2fa890, stem: 0xa8c8a8 };
/** Reeds in the fen's own light: lifted from the shared palette so the beds read against the dark banks. */
const REED = { lo: 0x586828, mid: 0x93a246, hi: 0xd2ce7c, dead: 0xa89858, tail: 0x74441e, tailHi: 0xa06c34 };
/**
 * The fen's own dim light: a dark green haze and a pale green glow from above, the same at every hour (the sky
 * above the peat roof never shows). Handed to the sky each frame the fen is on screen.
 */
const MOOD = { fog: 0x0e221b, bg: 0x08140f, near: 22, far: 84, sky: 0xa6dcc0, ground: 0x4c5c34, hemi: 0.8, sun: 0xcfe8d4, sunI: 0.42 };
/** Props are drawn as instances in bands this deep along the fen, so a band out of sight is skipped whole. */
const BAND = 36;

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
  const M = new VoxelModel(Wd + 8, 24, L);
  const X0 = 4;
  for (const x of [X0 + 3, X0 + Wd - 4]) {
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
        // Each board its own weathered tone, a pale worn strip down the middle of the walk, a dark edge between boards.
        const tone = hash3(b, seed, 7, 811);
        const worn = Math.abs(x - Wd / 2) < 5 && hash3(x, b, dz, seed + 812) > 0.35;
        const c = dz === 2 ? WOOD.lo : worn ? WOOD.pale : tone > 0.6 ? WOOD.hi : hash3(x, b, dz, seed + 806) > 0.8 ? WOOD.lo : WOOD.mid;
        M.set(X0 + x, 8 - (sag && x > Wd / 2 ? 1 : 0), z, J(c, x, 8, z, seed + 807, 0.05));
      }
    }
    // A nail head, or moss creeping in from the edge of some boards.
    if (hash3(b, seed, 4, 808) > 0.45) {
      const side = hash3(b, seed, 5, 809) > 0.5;
      const n = 2 + Math.round(hash3(b, seed, 6, 810) * 4);
      for (let k = 0; k < n; k++) M.set(X0 + (side ? k : Wd - 1 - k), 9, b * 4 + (k % 2), k % 3 ? QUAG.moss : QUAG.mossHi);
    }
  }
  // Mooring stakes at the corners, standing out of the water past the deck: rope wound round their heads and
  // trailing down into the bog, weed on them at the waterline. One of them carries a candle-lantern.
  const stakes = [[X0 - 2, 2], [X0 + Wd + 1, 2], [X0 - 2, L - 3], [X0 + Wd + 1, L - 3]];
  stakes.forEach(([x, z], k) => {
    if (hash3(k, seed, 8, 813) < 0.22) return;
    const top = 15 + Math.round(hash3(k, seed, 9, 814) * 5);
    const lean = hash3(k, seed, 10, 815) > 0.6 ? (x < Wd / 2 ? -1 : 1) : 0;
    for (let y = 0; y < top; y++) {
      const sx = x + (y > 10 ? lean : 0);
      for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) M.set(sx + dx, y, z + dz, y < 5 && hash3(sx + dx, y, z + dz, seed + 816) > 0.5 ? QUAG.weed : J(y < 5 ? WOOD.wet : y > top - 2 ? WOOD.hi : WOOD.mid, sx + dx, y, z + dz, seed + 817, 0.06));
      if (y >= top - 5 && y < top - 2) for (const [dx, dz] of [[-1, 0], [2, 0], [0, -1], [1, -1], [0, 2], [1, 2], [-1, 1], [2, 1]]) M.set(sx + dx, y, z + dz, (y + dx + dz) % 2 ? WOOD.rope : WOOD.ropeLo);
    }
    // The rope's tail hangs down the outside.
    const out = x < Wd / 2 ? -1 : 2;
    for (let y = 2; y < top - 4; y++) M.set(x + lean + out, y, z + (y % 5 === 0 ? 1 : 0), y % 2 ? WOOD.rope : WOOD.ropeLo);
    if (k === seed % 4) {
      // A candle-lantern hung on a nail.
      const lx = x + lean + (x < Wd / 2 ? 2 : -1);
      for (let y = top - 6; y < top - 1; y++) for (let dz = -1; dz <= 0; dz++) {
        const cage = y === top - 6 || y === top - 2;
        M.set(lx, y, z + dz + (lean ? 0 : 0), cage ? QUAG.iron : QUAG.lanternHi, !cage);
      }
      M.set(lx, top - 1, z, QUAG.rust);
    }
  });
  return bundle([[M, 0.1, X0 + Wd / 2, 0, L / 2]]);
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

/**
 * Square-sided sticks as one geometry: each [x, y, z (the middle of its foot), w, h, d, foot colour, top colour, and
 * how far its top leans in x and z]. Ten triangles a stick (no underside), shaded by its vertex colours like the
 * voxel models.
 */
function sticksGeo(list) {
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  const c0 = new THREE.Color();
  const c1 = new THREE.Color();
  for (const [x, y, z, w, h, d, lo, hi, lx = 0, lz = 0] of list) {
    c0.setHex(lo);
    c1.setHex(hi);
    const hw = w / 2;
    const hd = d / 2;
    // Corners: the foot (0..3) and the top (4..7), counter-clockwise seen from above.
    const P = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].flatMap(([dx, dz]) => [[x + dx, y, z + dz]]).concat([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => [x + dx + lx, y + h, z + dz + lz]));
    const face = (a, b, c, e, n, shade) => {
      const base = pos.length / 3;
      for (const k of [a, b, c, e]) {
        pos.push(...P[k]);
        nor.push(...n);
        const cc = k < 4 ? c0 : c1;
        col.push(cc.r * shade, cc.g * shade, cc.b * shade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    face(0, 4, 5, 1, [0, 0, -1], 0.82);
    face(1, 5, 6, 2, [1, 0, 0], 0.92);
    face(2, 6, 7, 3, [0, 0, 1], 1);
    face(3, 7, 4, 0, [-1, 0, 0], 0.86);
    face(4, 7, 6, 5, [0, 1, 0], 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/**
 * A clump of grave reeds and cattails, taller than a hunter: stems that lean out from the middle in three lengths,
 * dark at the waterline and pale gold at the tip, some broken over, some dead and bleached, a few broad blades
 * arching low, and brown cattail heads. (Sticks, not voxels: a reed bed is hundreds of stems.)
 */
function buildReedClump(seed, tall = 1) {
  const list = [];
  const n = 15 + Math.round(hash3(seed, 1, 1, 860) * 8);
  const T = 0.1;
  for (let k = 0; k < n; k++) {
    const a = hash3(k, seed, 2, 861) * Math.PI * 2;
    const r = Math.sqrt(hash3(k, seed, 3, 862)) * 0.62;
    let x = Math.cos(a) * r;
    let z = Math.sin(a) * r;
    const h = (1.25 + hash3(k, seed, 4, 863) * 1.5) * tall;
    const lean = 0.05 + hash3(k, seed, 5, 864) * 0.16;
    const dead = hash3(k, seed, 7, 867) > 0.8;
    const broken = hash3(k, seed, 6, 865) > 0.84;
    const cols = dead ? [REED.lo, REED.dead, REED.dead, REED.hi] : [REED.lo, REED.mid, REED.mid, REED.hi];
    const segs = broken ? 2 : 3;
    let y = 0;
    for (let j = 0; j < segs; j++) {
      const sh = (h / 3) * (j === 0 ? 1.1 : 1);
      const lx = Math.cos(a) * lean * (j + 1) * 0.5;
      const lz = Math.sin(a) * lean * (j + 1) * 0.5;
      list.push([x, y, z, T * (1 - j * 0.18), sh, T * (1 - j * 0.18), J(cols[j], k, j, seed, 866, 0.06), J(cols[j + 1], k, j + 1, seed, 866, 0.06), lx, lz]);
      x += lx;
      z += lz;
      y += sh;
    }
    if (broken) {
      // The top flops over.
      list.push([x, y - 0.05, z, T * 0.7, 0.12, T * 0.7, REED.dead, REED.lo, Math.cos(a) * h * 0.3, Math.sin(a) * h * 0.3]);
    } else if (k % 3 === 0) {
      // A cattail head, and the spike above it.
      list.push([x, y - 0.5, z, 0.2, 0.42, 0.2, REED.tail, REED.tailHi, 0, 0]);
      list.push([x, y - 0.08, z, 0.06, 0.26, 0.06, REED.hi, REED.hi, 0, 0]);
    }
  }
  // Broad blades arching out low round the foot.
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + seed;
    const len = 0.5 + hash3(k, seed, 8, 868) * 0.4;
    list.push([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0.16, 0.55 * tall, 0.07, REED.lo, REED.mid, Math.cos(a) * len, Math.sin(a) * len]);
  }
  return [{ geo: sticksGeo(list), kind: 'solid' }];
}

/**
 * A drowned tree on the bank: a bog oak long dead, its twisted trunk standing on a cage of stilt roots that claw
 * down over the peat into the water, bare crooked limbs above hung with moss, shelves of foxfire glowing on its bark.
 */
function buildDrownedTree(seed) {
  const S = 44;
  const H = 46;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  const tw = seed % 2 ? 1 : -1;
  const foot = 12;
  const trunk = bezier([c, foot, c], [c + tw * 5, foot + 12, c - 3], [c - tw * 2, H - 14, c + 2], 40);
  tubeM(M, trunk, (t) => 3.4 - t * 1.6 + Math.sin(t * 11 + seed) * 0.4, (t, d, x, y, z) => bogOak(x, y, z, 0, 870 + seed));
  // Stilt roots: out from the trunk, then down past the bank.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + seed * 0.9;
    const reach = 9 + hash3(k, seed, 1, 871) * 7;
    const from = trunk[Math.round(hash3(k, seed, 2, 872) * 8)];
    const pts = bezier([from[0], from[1] + 2, from[2]], [c + Math.cos(a) * reach * 0.9, foot + 6, c + Math.sin(a) * reach * 0.9], [c + Math.cos(a) * reach, 0, c + Math.sin(a) * reach], 26);
    tubeM(M, pts, (t) => 1.7 - t * 0.8, (t, d, x, y, z) => bogOak(x, y, z, 5, 873 + k));
  }
  // Bare limbs, crooked, each ending in a fork.
  const top = trunk[trunk.length - 1];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + seed * 1.7;
    const len = 9 + hash3(k, seed, 3, 874) * 6;
    const from = trunk[26 + k * 4];
    const end = [from[0] + Math.cos(a) * len, Math.min(H - 2, from[1] + 5 + hash3(k, seed, 4, 875) * 6), from[2] + Math.sin(a) * len];
    const pts = bezier(from, [from[0] + Math.cos(a) * len * 0.6, from[1] - 1, from[2] + Math.sin(a) * len * 0.6], end, 18);
    tubeM(M, pts, (t) => 1.5 - t * 0.9, (t, d, x, y, z) => bogOak(x, y, z, 0, 876 + k));
    // Moss hanging in strands along the limb.
    for (let j = 5; j < pts.length; j += 4) weedStrand(M, Math.round(pts[j][0]), Math.round(pts[j][1]) - 1, Math.round(pts[j][2]), 4 + Math.round(hash3(j, k, seed, 877) * 9), j + k);
  }
  tubeM(M, [top, [top[0] + tw * 2, H - 4, top[2] - 2], [top[0] + tw * 5, H - 1, top[2] - 3]], 1.1, (t, d, x, y, z) => bogOak(x, y, z, 0, 878));
  // Foxfire shelves up the trunk.
  for (let k = 0; k < 5; k++) {
    const p = trunk[4 + k * 6];
    const a = k * 2.4 + seed;
    const r = 3.6 - (k / 5) * 1.4;
    const fx = Math.round(p[0] + Math.cos(a) * r);
    const fz = Math.round(p[2] + Math.sin(a) * r);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dz) < 2) M.set(fx + dx, Math.round(p[1]), fz + dz, dx || dz ? FOX.cap : FOX.capHi, true);
  }
  return bundle([[M, 0.15, c, foot, c]]);
}

/**
 * A cluster of foxfire on the bank: shelf caps on short pale stems, glowing blue-green, bigger ones behind.
 */
function buildFoxfire(seed) {
  const M = new VoxelModel(16, 12, 16);
  const n = 4 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = k * 2.1 + seed;
    const r = 1.5 + hash3(k, seed, 1, 880) * 4;
    const x = Math.round(8 + Math.cos(a) * r);
    const z = Math.round(8 + Math.sin(a) * r);
    const h = 2 + Math.round(hash3(k, seed, 2, 881) * 6);
    const cap = 1 + Math.round(hash3(k, seed, 3, 882) * 1.4);
    for (let y = 0; y < h; y++) M.set(x, y, z, y > h - 2 ? FOX.gill : FOX.stem);
    for (let dz = -cap; dz <= cap; dz++) for (let dx = -cap; dx <= cap; dx++) {
      if (Math.abs(dx) + Math.abs(dz) > cap + (cap > 1 ? 1 : 0)) continue;
      M.set(x + dx, h, z + dz, dx === 0 && dz === 0 ? FOX.capHi : FOX.cap, true);
    }
    if (cap > 1) M.set(x, h + 1, z, FOX.capHi, true);
  }
  return bundle([[M, 0.11, 8, 0, 8]]);
}

/**
 * A drowned lantern adrift on the cavern's water: its iron cage half under, canted over, still burning (warm, or
 * wisp-green where the marsh gas has got into it), on a raft of weed and lily leaves.
 */
function buildFloatLantern(seed) {
  const M = new VoxelModel(22, 12, 22);
  const wisp = seed % 2 === 0;
  // The raft: a ragged disc of leaves and weed.
  for (let z = 0; z < 22; z++) for (let x = 0; x < 22; x++) {
    const d = Math.hypot(x - 10.5, z - 10.5);
    if (d > 6.5 + vnoise(x * 0.5, z * 0.5, 890 + seed) * 4) continue;
    if (hash3(x, z, seed, 891) > 0.72) continue;
    M.set(x, 0, z, J(hash3(x >> 1, z >> 1, seed, 892) > 0.5 ? QUAG.moss : QUAG.weed, x, 0, z, 893, 0.08));
  }
  // The cage, leaning.
  for (let y = 0; y < 8; y++) {
    const ox = 9 + Math.round(y * 0.3);
    for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
      const corner = (dx === 0 || dx === 3) && (dz === 0 || dz === 3);
      const inner = dx > 0 && dx < 3 && dz > 0 && dz < 3;
      if (y === 7) M.set(ox + dx, y, 9 + dz, QUAG.rust);
      else if (corner) M.set(ox + dx, y, 9 + dz, y % 3 ? QUAG.iron : QUAG.rustHi);
      else if (inner && y > 0) M.set(ox + dx, y, 9 + dz, wisp ? (y > 3 ? QUAG.wispHi : QUAG.wisp) : y > 3 ? QUAG.lanternHi : QUAG.lantern, true);
    }
  }
  for (let y = 8; y < 11; y++) M.set(12 + (y > 9 ? 1 : 0), y, 10, QUAG.ironHi);
  return bundle([[M, 0.1, 11, 0, 11]]);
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

const NOISE_GLSL = `
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const SHEET_VERT = `
  attribute float aEdge; attribute float aDepth; attribute vec3 aGlow; uniform float uLift;
  varying vec2 vP; varying float vEdge; varying float vDepth; varying vec3 vGlow; varying float vDist;
  void main(){
    vec4 w = modelMatrix * vec4(position.x, position.y + uLift, position.z, 1.0);
    vP = w.xz; vEdge = aEdge; vDepth = aDepth; vGlow = aGlow; vDist = distance(cameraPosition, w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/**
 * Bog water, drawn in chunky pixels like everything else here: tea-green and clear over the silt of the shallows,
 * near black in the pools and the mire; rafts of duckweed that gather along the banks and drift; broken glints on a
 * slow swell; rings lapping off the banks, the boardwalk and the roots; a pale line of silt at the water's edge; and
 * the light of every lantern and wisp-pool lying on it (aGlow, worked out once when the fen is built).
 */
function bogWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uRage: { value: 0 }, uLift: { value: 0 }, uFog: { value: new THREE.Color(MOOD.fog) } },
    vertexShader: SHEET_VERT,
    fragmentShader: `
      varying vec2 vP; varying float vEdge; varying float vDepth; varying vec3 vGlow; varying float vDist;
      uniform float uTime; uniform float uRage; uniform vec3 uFog;
      ${NOISE_GLSL}
      void main(){
        vec2 cell = floor(vP * 5.0);
        vec2 q = cell / 5.0;
        float t = uTime;
        float a = n(q * 0.35 + vec2(t * 0.05, t * 0.03));
        float b = n(q * 0.9 - vec2(t * 0.07, -t * 0.04));
        float deep = clamp(vDepth, 0.0, 1.0);
        vec3 col = mix(vec3(0.17, 0.25, 0.12), vec3(0.06, 0.13, 0.10), smoothstep(0.0, 0.5, deep));
        col = mix(col, vec3(0.015, 0.04, 0.05), smoothstep(0.5, 1.0, deep));
        col *= 0.78 + 0.44 * a;
        // Glints: thin crests where the two swells cross, broken into dashes.
        float crest = smoothstep(0.06, 0.0, abs(a - b)) * step(0.45, n(q * 2.6 + vec2(t * 0.2, 0.0)));
        col += vec3(0.22, 0.5, 0.38) * crest * (0.3 - deep * 0.12);
        // Out in the deep, slow pale shoals of murk under the surface, so open water is not one flat dark.
        col += vec3(0.02, 0.075, 0.06) * smoothstep(0.42, 0.8, n(q * 0.22 - vec2(t * 0.02, t * 0.012))) * deep;
        // Duckweed.
        // Duckweed: dull olive rafts in the shallows along the banks, none out on the open water where the
        // fight is (the marks of an attack are bright green, and must not be mistaken).
        float weed = n(q * 0.5 + vec2(-t * 0.015, t * 0.01)) * 0.75 + n(q * 1.7 + 3.1) * 0.25 + smoothstep(0.5, 0.1, deep) * 0.2;
        float raft = smoothstep(0.7, 0.76, weed) * step(0.35, h(cell)) * smoothstep(0.55, 0.3, deep);
        col = mix(col, mix(vec3(0.15, 0.24, 0.08), vec3(0.27, 0.36, 0.13), h(cell + 7.0)), raft * 0.85);
        // Rings lapping off whatever stands in the water.
        float lap = smoothstep(0.6, 0.05, vEdge);
        float ring = smoothstep(0.72, 1.0, sin(vEdge * 24.0 - t * 1.5 + a * 5.0));
        col += vec3(0.30, 0.46, 0.36) * ring * lap * 0.4;
        col = mix(col, vec3(0.36, 0.38, 0.22), smoothstep(0.13, 0.0, vEdge) * 0.75);
        // Lantern and wisp light lying on the water, shimmering.
        col += vGlow * (0.5 + 0.9 * crest + 0.35 * b);
        col += vec3(0.9, 0.35, 0.05) * uRage * (crest * 0.5 + ring * lap * 0.4 + 0.04);
        col = mix(col, uFog, smoothstep(26.0, 84.0, vDist) * 0.9);
        float alpha = mix(0.7, 0.94, deep) + raft * 0.2 - smoothstep(0.3, 0.0, vEdge) * 0.25;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }`,
  });
}

/**
 * Marsh mist lying on the water in a drifting sheet (the water's own mesh, lifted): thin where the fen is narrow,
 * gathering over the open water, and lit warm or wisp-green where a lantern or a pool shines up into it.
 */
function mistMaterial(lift, amount, drift) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uLift: { value: lift }, uAmt: { value: amount }, uDrift: { value: drift } },
    vertexShader: SHEET_VERT,
    fragmentShader: `
      varying vec2 vP; varying float vEdge; varying float vDepth; varying vec3 vGlow; varying float vDist;
      uniform float uTime; uniform float uAmt; uniform float uDrift;
      ${NOISE_GLSL}
      void main(){
        vec2 q = floor(vP * 2.5) / 2.5;
        float t = uTime * uDrift;
        float m = n(q * 0.11 + vec2(t * 0.04, -t * 0.03)) * 0.6 + n(q * 0.29 - vec2(t * 0.06, t * 0.01)) * 0.4;
        float a = smoothstep(0.38, 0.8, m) * smoothstep(0.08, 0.75, vEdge) * uAmt;
        a *= smoothstep(2.0, 7.0, vDist);
        vec3 col = mix(vec3(0.30, 0.44, 0.36), vec3(0.50, 0.80, 0.66), m) + vGlow * 2.2;
        gl_FragColor = vec4(col, a);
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
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  const wetCell = (lx, lz) => cellOpen(lx, lz) && !walk[lz * W + lx] && !dry[lz * W + lx];
  /** For every cell, how many cells it is from the nearest one that `zero` is true of (0 there). */
  const field = (zero) => {
    const f = new Float32Array(W * D);
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) f[z * W + x] = zero(x, z) ? 0 : 99;
    const relax = (x, z, dx, dz, c) => {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= D) return;
      f[z * W + x] = Math.min(f[z * W + x], f[nz * W + nx] + c);
    };
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (const [dx, dz, c] of [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.41], [1, -1, 1.41]]) relax(x, z, dx, dz, c);
    for (let z = D - 1; z >= 0; z--) for (let x = W - 1; x >= 0; x--) for (const [dx, dz, c] of [[1, 0, 1], [0, 1, 1], [1, 1, 1.41], [-1, 1, 1.41]]) relax(x, z, dx, dz, c);
    return f;
  };
  /** How far into the peat a closed cell lies, and how far out from the bank (or the boardwalk) a wet one. */
  const bank = field((x, z) => cellOpen(x, z));
  const shore = field((x, z) => !wetCell(x, z));
  /** 1 and 2 for the two ledges the banks step up in from the water, 3 for the full height behind them. */
  const ledgeOf = (x, z) => {
    const step = bank[z * W + x] + (vnoise(x * 0.4, z * 0.4, 201) - 0.5) * 0.9;
    return step < 1.7 ? 1 : step < 2.8 ? 2 : 3;
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 192);
      const patch = vnoise(x * 0.16, z * 0.16, 193) * 0.7 + vnoise(x * 0.5, z * 0.5, 194) * 0.3;
      let h = FLOOR + n * 0.05;
      // Peat and silt under the water: pale and sandy in the shallows by the banks, darker out in the middle,
      // with drowned weed in patches.
      let tile = patch > 0.6 ? TILE.GRASS : patch < 0.32 ? TILE.DIRT : TILE.MOSS_STONE;
      const out = 1 - Math.min(1, shore[i] / 5) * 0.42;
      let r = (0.56 + patch * 0.1) * out;
      let g = (0.56 + patch * 0.16) * out;
      let b = 0.34 * out;
      if (tile === TILE.DIRT) {
        r = 0.64 * out;
        g = 0.52 * out;
        b = 0.36 * out;
      }
      if (dry[i]) {
        // The peat bank at the landing: dry, mossy, threaded with roots.
        h = FLOOR + 0.3 + n * 0.08;
        tile = patch > 0.5 ? TILE.MOSS_STONE : TILE.DIRT;
        r = tile === TILE.DIRT ? 0.7 : 0.5;
        g = tile === TILE.DIRT ? 0.56 : 0.64 + patch * 0.1;
        b = 0.36;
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
        r *= 0.5;
        g *= 0.55;
        b *= 0.6;
      }
      if (mire[i]) {
        h = FLOOR - 0.12 + n * 0.04;
        tile = TILE.DIRT;
        r = 0.22;
        g = 0.24;
        b = 0.18;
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
        const root = cd < V.hall.r;
        if (root) h = 15 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 8.5 : beyond < 5 ? 12.5 : 16.5) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
        // The banks come up out of the water in two ledges of cut peat, moss and root on them, before the full
        // height behind: lighter and greener low down where the lanterns reach, darker above, so the fen has depth.
        const ledge = root ? 3 : ledgeOf(x, z);
        if (ledge === 1) h = Math.min(h, FLOOR + 1.7 + n * 0.35);
        else if (ledge === 2) h = Math.min(h, FLOOR + 3.3 + n * 0.5);
        // (Peat and mossed stone only: grass has plain green sides, which a bank must not.)
        const mossy = ledge === 1 ? strata > 0.42 : ledge === 2 ? strata > 0.6 : strata > 0.62 || strata < 0.3;
        tile = mossy ? TILE.MOSS_STONE : TILE.DIRT;
        const lit = ledge === 1 ? 1 : ledge === 2 ? 0.82 : 0.6;
        r = (mossy ? 0.44 : 0.62 + strata * 0.1) * lit;
        g = (mossy ? 0.62 + strata * 0.08 : 0.46 + strata * 0.06) * lit;
        b = (mossy ? 0.34 : 0.3) * lit;
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const group = new THREE.Group();
  group.name = 'quagmaw-den';
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };

  const matOf = (p) => (p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid);
  /** One prop of its own (the arches step aside for the camera; the wreck stands alone). */
  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, matOf(p)));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };
  /** Everything that repeats (boards, posts, reeds, lilies, roots, trees) is drawn as instances, a band of the fen at a time. */
  const batches = new Map();
  const put = (parts, x, y, z, rot = 0, scale = 1) => {
    if (!parts) return;
    const band = Math.floor((z - OZ) / BAND);
    let bands = batches.get(parts);
    if (!bands) batches.set(parts, (bands = new Map()));
    let list = bands.get(band);
    if (!list) bands.set(band, (list = []));
    list.push([x, y, z, rot, scale]);
  };
  const flush = () => {
    const o = new THREE.Object3D();
    for (const [parts, bands] of batches) {
      for (const [, list] of bands) {
        for (const p of parts) {
          if (!p.geo) continue;
          const mesh = new THREE.InstancedMesh(p.geo, matOf(p), list.length);
          list.forEach(([x, y, z, rot, scale], k) => {
            o.position.set(x, y, z);
            o.rotation.set(0, rot, 0);
            o.scale.setScalar(scale);
            o.updateMatrix();
            mesh.setMatrixAt(k, o.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
          mesh.computeBoundingBox();
          group.add(mesh);
        }
      }
    }
  };

  const lights = [];
  const m = world.models;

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
      put(walks[nWalk % 3], OX + lx, DECK - 0.9, OZ + lz, along + (hash3(nWalk, 1, 1, 900) - 0.5) * 0.06, 1);
      // The candle-lanterns on the mooring stakes light the way.
      if (nWalk % 3 === 1) lights.push({ x: OX + lx, y: DECK + 1, z: OZ + lz, color: 0xffc860 });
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
      put(posts[nPost % 3], wx, FLOOR - 0.3, wz, along + (side > 0 ? Math.PI : 0) + Math.PI / 2, 1);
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
  // Reed beds crowd the foot of the banks and stand in rafts off them; lilies lie out on the open water in drifts;
  // eel-traps and drowned stumps in the hollows.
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
      // Lilies gather in drifts (a slow noise) rather than lying evenly.
      const drift = vnoise(x * 0.14, z * 0.14, 206);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (edge && n < 0.4 && reeds < 230) {
        put(clumps[reeds % 4], wx + (n - 0.2) * 1.2, FLOOR - 0.1, wz + (hash3(x, z, 1, 207) - 0.5) * 0.6, n * 70, 1 + (reeds % 3) * 0.25);
        reeds++;
      } else if (!edge && drift > 0.56 && n > 0.74 && lilies < 130 && m.lily?.length) {
        put(m.lily[lilies % m.lily.length], wx, WATER + 0.01, wz, n * 30, 1 + (lilies % 3) * 0.3);
        lilies++;
      } else if (edge && n > 0.9 && m.reeds?.length) {
        put(m.reeds[(x + z) % m.reeds.length], wx, FLOOR, wz, n * 40, 1.3);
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
      if (k % 3 === 0) put(traps[k % 2], x, FLOOR - 0.15, z, a, 1);
      else if (k % 3 === 1) {
        put(clumps[k % 4], x, FLOOR - 0.1, z, a, 1.5);
      } else if (m.stumps?.length) {
        put(m.stumps[k % m.stumps.length], x, FLOOR - 0.2, z, a, 1.1);
        world.circle(x, z, 0.6);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 2, z: OZ + pz, color: QUAG.wisp });
  }

  /* ------------------------------ on the banks ------------------------------ */
  // Up on the ledges, out of the hunter's way: drowned trees standing on their stilt roots over the water, reeds
  // and foxfire along the lip of the peat. The foxfire lights the bank it grows on.
  const trees = [buildDrownedTree(1), buildDrownedTree(2), buildDrownedTree(3)];
  const fox = [buildFoxfire(1), buildFoxfire(2), buildFoxfire(3)];
  const stood = [];
  let nFox = 0;
  let bankReeds = 0;
  for (let z = 2; z < 164; z++) {
    for (let x = 2; x < W - 2; x++) {
      const i = z * W + x;
      if (open[i] || bank[i] > 2.5 || Math.hypot(x + 0.5 - hx, z + 0.5 - hz) < V.hall.r) continue;
      const lip = bank[i] < 1.2;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      const n = noise(x, z, 203);
      if (n > 0.93 && stood.length < 30 && stood.every(([tx, tz]) => Math.hypot(tx - x, tz - z) > 5.5)) {
        stood.push([x, z]);
        put(trees[stood.length % 3], wx, H[i] - 0.25, wz, n * 90, 0.95 + (stood.length % 4) * 0.1);
      } else if (lip && noise(x, z, 204) > 0.87 && nFox < 70) {
        put(fox[nFox % 3], wx, H[i], wz, n * 50, 1 + (nFox % 3) * 0.3);
        if (nFox % 3 === 0) lights.push({ x: wx, y: H[i] + 0.7, z: wz, color: FOX.cap, soft: 0.55 });
        nFox++;
      } else if (lip && noise(x, z, 205) < 0.2 && bankReeds < 110) {
        put(clumps[bankReeds % 4], wx, H[i] - 0.05, wz, n * 60, 0.8 + (bankReeds % 3) * 0.2);
        bankReeds++;
      }
    }
  }

  /* ------------------------------ the great cavern ------------------------------ */
  // Roots vault the cavern from its rim, under the peat roof.
  const ribs = [buildVaultRoot(1), buildVaultRoot(2)];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    // Not across the mouth of the fen (south).
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    put(ribs[k % 2], V.hall.x + Math.cos(a) * rr, FLOOR - 0.5, V.hall.z + Math.sin(a) * rr, -a + Math.PI, 1);
  }
  // The great roots that come down to the water, foxfire round their feet.
  const columns = [buildRootColumn(1), buildRootColumn(2)];
  V.pillars.forEach(([lx, lz, pr], k) => {
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    put(columns[k % 2], OX + lx, FLOOR - 0.4, OZ + lz, k * 1.3, 1);
    lights.push({ x: OX + lx, y: FLOOR + 4.6, z: OZ + lz + pr + 1, color: 0xffc860 });
    for (let j = 0; j < 5; j++) {
      const a = j * 1.26 + k;
      put(fox[(j + k) % 3], OX + lx + Math.cos(a) * (pr + 1.1), WATER + 0.25 + (j % 2) * 0.5, OZ + lz + Math.sin(a) * (pr + 1.1), a, 1.3);
    }
  });
  // Drowned lanterns adrift on the open water in two rings round the mire: wherever the fight goes there is light
  // near it, warm and wisp-green by turns. (Small as lilies; nothing stops at them.)
  const floats = [buildFloatLantern(1), buildFloatLantern(2)];
  let nFloat = 0;
  for (const [rr, count, turn] of [[13.5, 6, 0.4], [23.5, 11, 0.1]]) {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + turn;
      const x = V.mire.x + Math.cos(a) * rr;
      const z = V.mire.z + Math.sin(a) * rr * 0.96 + 3;
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (!wetCell(lx, lz) || bank[lz * W + lx] > 0 || shore[lz * W + lx] < 2.5) continue;
      put(floats[nFloat % 2], x, WATER - 0.04, z, a * 2.7, 1.15);
      lights.push({ x, y: WATER + 1.6, z, color: nFloat % 2 ? QUAG.wisp : 0xffc860, soft: 0.8 });
      nFloat++;
    }
  }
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
    put(clumps[k % 4], x, FLOOR - 0.1, z, a * 3, 1.3 + (k % 2) * 0.4);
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
  const exitGate = group.getObjectByName('quagmaw-den-gate');
  flush();

  /* ------------------------------ lamplight on the ground ------------------------------ */
  // Every lantern, wisp-pool and patch of foxfire lays its colour on the peat, the silt and the water round it
  // (worked out once, here), so the fen is lit in pools and falls away into the dark between them.
  const lamps = lights.map((l) => ({ x: l.x, z: l.z, c: new THREE.Color(l.color), k: l.soft || 1, r2: (l.soft ? 6.5 : 9) ** 2 }));
  const lampAt = (wx, wz) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const l of lamps) {
      const d2 = (wx - l.x) ** 2 + (wz - l.z) ** 2;
      if (d2 >= l.r2) continue;
      const w = (1 - d2 / l.r2) ** 2 * l.k;
      r += l.c.r * w;
      g += l.c.g * w;
      b += l.c.b * w;
    }
    return [r, g, b];
  };
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const [r, g, b] = lampAt(OX + x + 0.5, OZ + z + 0.5);
      const k = open[i] ? 0.3 : 0.42;
      tint[i * 3] += r * k;
      tint[i * 3 + 1] += g * k;
      tint[i * 3 + 2] += b * k;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  group.add(buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ }));

  /* ------------------------------ the bog water and the mist ------------------------------ */
  // One sheet over every wet cell, the fen and the cavern: it knows how far it is from the bank (rings, the silt
  // line), how deep it is (the pools and the mire, and the middle of open water) and what light lies on it. The
  // mist is the same sheet again, lifted, in two drifting layers.
  const waterMat = bogWaterMaterial();
  const mistMats = [mistMaterial(0.55, 0.2, 1), mistMaterial(1.5, 0.1, -0.7)];
  {
    const pos = [];
    const edge = [];
    const depth = [];
    const glow = [];
    const idx = [];
    const corner = (cx, cz) => {
      let near = 99;
      let far = 0;
      let deep = 0;
      for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const x = cx + dx;
        const z = cz + dz;
        const wet = wetCell(x, z);
        const sh = wet ? shore[z * W + x] : 0;
        near = Math.min(near, sh);
        far += sh / 4;
        if (wet && (pool[z * W + x] || mire[z * W + x])) deep += 0.25;
      }
      return [Math.min(1, near / 3), Math.min(1, (far / 7) * 0.55 + deep * 0.55)];
    };
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (!wetCell(x, z)) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, WATER, OZ + cz);
          const [e, d] = corner(cx, cz);
          edge.push(e);
          depth.push(d);
          glow.push(...lampAt(OX + cx, OZ + cz).map((v) => v * 0.13));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
    geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 3));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const water = new THREE.Mesh(geo, waterMat);
    water.name = 'quagmaw-water';
    water.renderOrder = 3;
    group.add(water);
    mistMats.forEach((mat, k) => {
      const mist = new THREE.Mesh(geo, mat);
      mist.name = 'quagmaw-mist';
      mist.renderOrder = 4 + k;
      group.add(mist);
    });
  }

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
  bits.renderOrder = 7;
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
     * `game` is given the fen's own light (MOOD) for this frame.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (game?.sky) game.sky.denMood = MOOD;
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side, as the root arches do.
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      const T = worldSeconds();
      // The water and the mist move on World 1's clock, so every hunter sees the same swell and the same drift.
      waterMat.uniforms.uTime.value = T % 4096;
      for (const mat of mistMats) mat.uniforms.uTime.value = T % 4096;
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
