import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, nearSight, stepAside } from './denSight.js';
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
/** In the great cavern the light lifts a little and the haze stands further off, so the fight reads on the water. */
const MOOD_FEN = { near: MOOD.near, far: MOOD.far, hemi: MOOD.hemi, sunI: MOOD.sunI };
const MOOD_HALL = { near: 30, far: 96, hemi: 1.12, sunI: 0.68 };
/** What grows on the peat banks: moss in cushions, olive sedge-peat, bare peat, roots, hanging vines, bracket fungi. */
const BANK = {
  moss: [0x21421a, 0x2c581f, 0x3e6e28, 0x528232],
  olive: [0x30361a, 0x464c22, 0x5e642e],
  peat: [0x1e150e, 0x2a1e14, 0x3a2c1e],
  root: 0x21180f, rootHi: 0x4a3a28, rootPale: 0x7c6a4c,
  vine: 0x285426, vineTip: 0x6ea23e, lichen: 0x8aa884,
  fungus: 0xcab888, fungusLo: 0x7c5a30, fox: 0x6cc8b2,
  turf: [0x4a3422, 0x7a5c3c, 0x8a6844, 0x9a744c], bone: 0xd6d6b8, boneLo: 0x94967e, drift: 0xb0b294,
};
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

/** Buffers that sticks and beams are written into, and the geometry made of them. */
const newBuf = () => ({ pos: [], nor: [], col: [], idx: [] });
function bufGeo(buf) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  g.setIndex(buf.idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
const _c0 = new THREE.Color();
const _c1 = new THREE.Color();
/** A four-cornered face: corners P[a..e] (their colour: c0 for corners below `split`, c1 from it up), normal n. */
function face(buf, P, a, b, c, e, n, shade, split) {
  const base = buf.pos.length / 3;
  for (const k of [a, b, c, e]) {
    buf.pos.push(P[k][0], P[k][1], P[k][2]);
    buf.nor.push(n[0], n[1], n[2]);
    const cc = k < split ? _c0 : _c1;
    buf.col.push(cc.r * shade, cc.g * shade, cc.b * shade);
  }
  buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
/**
 * A square-sided stick: x, y, z (the middle of its foot), w, h, d, foot colour, top colour, how far its top leans
 * in x and z, and how much smaller its top is than its foot (`taper` under 1: a mound). Ten triangles (no
 * underside), shaded by face like the voxel models.
 */
function stick(buf, x, y, z, w, h, d, lo, hi, lx = 0, lz = 0, taper = 1) {
  _c0.setHex(lo);
  _c1.setHex(hi);
  const hw = w / 2;
  const hd = d / 2;
  const tw = hw * taper;
  const td = hd * taper;
  // Corners: the foot (0..3) and the top (4..7), counter-clockwise seen from above.
  const P = [[x - hw, y, z - hd], [x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - tw + lx, y + h, z - td + lz], [x + tw + lx, y + h, z - td + lz], [x + tw + lx, y + h, z + td + lz], [x - tw + lx, y + h, z + td + lz]];
  face(buf, P, 0, 4, 5, 1, [0, 0, -1], 0.82, 4);
  face(buf, P, 1, 5, 6, 2, [1, 0, 0], 0.92, 4);
  face(buf, P, 2, 6, 7, 3, [0, 0, 1], 1, 4);
  face(buf, P, 3, 7, 4, 0, [-1, 0, 0], 0.86, 4);
  face(buf, P, 4, 7, 6, 5, [0, 1, 0], 1, 4);
}
/**
 * A square beam from a to b (roots, ribs, limbs): w across, t thick, tapering to `taper` of that at b; colour ca at
 * a, cb at b. Its four sides and its far end: ten triangles, or eight lying flat (`flat`: no underside).
 */
function beam(buf, a, b, w, t, ca, cb, taper = 1, flat = false) {
  _c0.setHex(ca);
  _c1.setHex(cb);
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  let dz = b[2] - a[2];
  const L = Math.hypot(dx, dy, dz) || 1;
  dx /= L;
  dy /= L;
  dz /= L;
  // Across (s) and up (u) of the beam.
  let sx = -dz;
  let sz = dx;
  const sl = Math.hypot(sx, sz);
  if (sl < 0.05) {
    sx = 0;
    sz = 1;
  } else {
    sx /= sl;
    sz /= sl;
  }
  const ux = -sz * dy;
  const uy = sz * dx - sx * dz;
  const uz = sx * dy;
  const P = [];
  for (const [p, k] of [[a, 1], [b, taper]]) {
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push([p[0] + (sx * i * w * k) / 2 + (ux * j * t * k) / 2, p[1] + (uy * j * t * k) / 2, p[2] + (sz * i * w * k) / 2 + (uz * j * t * k) / 2]);
  }
  const lit = (n) => 0.86 + 0.14 * n[1] + 0.05 * n[2];
  const up = [ux, uy, uz];
  const down = [-ux, -uy, -uz];
  const side = [sx, 0, sz];
  const off = [-sx, 0, -sz];
  const end = [dx, dy, dz];
  face(buf, P, 3, 2, 6, 7, up, lit(up), 4);
  if (!flat) face(buf, P, 0, 4, 5, 1, down, lit(down), 4);
  face(buf, P, 1, 5, 6, 2, side, lit(side), 4);
  face(buf, P, 0, 3, 7, 4, off, lit(off), 4);
  face(buf, P, 4, 7, 6, 5, end, lit(end), 4);
}
/** Sticks as one geometry: each [x, y, z, w, h, d, foot colour, top colour, lean x, lean z] (see `stick`). */
function sticksGeo(list) {
  const buf = newBuf();
  for (const s of list) stick(buf, ...s);
  return bufGeo(buf);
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

/**
 * A wayside shrine on the bank by the gate: a leaning stone slab with a niche cut in it and a wisp-candle burning
 * there, a little roof of two boards over it, a rope of charms round its waist, moss up its foot and stubs of
 * candle on the sill and the ground before it.
 */
function buildShrine() {
  const M = new VoxelModel(16, 26, 12);
  const stone = [0x6a7068, 0x7c837a, 0x8e958a, 0x596058];
  for (let y = 0; y < 20; y++) {
    const lean = Math.round(y * 0.06);
    const half = y > 16 ? 5 - (y - 16) : 5;
    for (let z = 3; z < 8; z++) for (let x = 8 - half; x < 8 + half; x++) {
      const niche = y >= 9 && y < 15 && Math.abs(x - 7.5) < 2.2 && z >= 6;
      if (niche) continue;
      const mossed = y < 5 && hash3(x, y, z, 951) > 0.35 + y * 0.12;
      M.set(x, y, z - lean, mossed ? J(hash3(x, y, z, 952) > 0.5 ? QUAG.moss : QUAG.mossHi, x, y, z, 953) : J(stone[Math.floor(hash3(x >> 1, y >> 1, z, 954) * 4)], x, y, z, 955, 0.04));
    }
  }
  // The wisp-candle in the niche, and its pale wax.
  for (let y = 9; y < 13; y++) M.set(7, y, 5, y < 11 ? 0xd8d2b0 : QUAG.wispHi, y >= 11);
  M.set(8, 9, 5, 0xd8d2b0);
  M.set(8, 10, 5, QUAG.lanternHi, true);
  // The roof: two boards meeting over the slab.
  for (let x = 0; x < 16; x++) for (let z = 1; z < 10; z++) {
    const y = 20 + Math.round(3 - Math.abs(x - 7.5) * 0.42);
    M.set(x, y, z - 1, J(z === 1 || z === 9 ? WOOD.lo : hash3(x >> 2, 0, z, 956) > 0.6 ? WOOD.pale : WOOD.hi, x, y, z, 957, 0.05));
  }
  // The rope of charms: knots of bone and a rusted bell.
  for (let x = 2; x < 14; x++) M.set(x, 7 + (x % 5 === 0 ? -1 : 0), 8, x % 4 === 1 ? QUAG.bone : x % 2 ? WOOD.rope : WOOD.ropeLo);
  M.set(11, 5, 8, QUAG.rust);
  M.set(4, 5, 8, QUAG.bone);
  // Candle stubs before it, two still lit.
  for (const [x, z, hh, lit] of [[3, 10, 2, 1], [6, 11, 1, 0], [10, 10, 3, 1], [12, 11, 1, 0]]) {
    for (let y = 0; y < hh; y++) M.set(x, y, z, 0xd8d2b0);
    if (lit) M.set(x, hh, z, QUAG.lanternHi, true);
  }
  return bundle([[M, 0.1, 8, 0, 5]]);
}

/**
 * Pale things lying drowned in the cavern, a hand's depth under the water with only their tips out of it: the ribs
 * of a punt, the bones of something the hydra ate, the roots of a bog oak that fell. Beams and sticks written into
 * `buf` at (x, z), turned by `rot`; `T` gives each colour as it stands in the lamplight there.
 */
function sunkenInto(buf, kind, x, z, rot, seed, T) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx, ly, lz) => [x + lx * c + lz * s, FLOOR + ly, z - lx * s + lz * c];
  const r = (k, j = 0) => hash3(k, j, seed, 360);
  if (kind === 'punt') {
    // The keel, and the ribs standing off it; some are gone, some broken short. Two strakes still hold on one side.
    beam(buf, at(-3, 0.05, 0), at(3, 0.07, 0), 0.26, 0.12, T(BANK.drift, 0.8), T(BANK.drift), 0.8, true);
    for (let k = 0; k < 10; k++) {
      const lx = -2.6 + k * 0.58;
      const wide = 1.02 * Math.sin(((k + 0.9) / 10.8) * Math.PI) ** 0.6;
      for (const sd of [1, -1]) {
        if (r(k, sd + 2) > 0.86) continue;
        const p1 = at(lx, 0.1, sd * wide * 0.72);
        beam(buf, at(lx, 0.08, 0), p1, 0.14, 0.1, T(BANK.drift, 0.85), T(BANK.drift), 1, true);
        if (r(k, sd + 5) > 0.3) beam(buf, p1, at(lx + (r(k, 7) - 0.5) * 0.1, 0.24 + r(k, sd + 8) * 0.2, sd * wide), 0.13, 0.1, T(BANK.drift), T(BANK.bone), 0.7);
      }
    }
    beam(buf, at(-2.3, 0.13, 0.74), at(1.9, 0.15, 0.98), 0.22, 0.06, T(BANK.drift, 0.8), T(BANK.drift), 1, true);
    beam(buf, at(-1.2, 0.2, 0.86), at(2.5, 0.18, 0.78), 0.2, 0.06, T(BANK.drift), T(BANK.drift, 0.8), 1, true);
  } else if (kind === 'ribs') {
    // A long spine, ribs arching off it, the skull at one end and the tail bones trailing off the other.
    for (let k = 0; k < 5; k++) beam(buf, at(-2.2 + k * 0.84, 0.1 + (k % 2) * 0.03, 0), at(-2.2 + (k + 1) * 0.84 - 0.08, 0.12, 0), 0.24, 0.16, T(BANK.boneLo), T(BANK.bone), 1, true);
    for (let k = 0; k < 7; k++) {
      const lx = -1.7 + k * 0.52;
      const big = 0.7 + Math.sin(((k + 0.5) / 7) * Math.PI) * 0.5;
      for (const sd of [1, -1]) {
        if (r(k, sd + 2) > 0.9) continue;
        const p1 = at(lx + 0.05, 0.26, sd * big * 0.55);
        beam(buf, at(lx, 0.14, 0), p1, 0.11, 0.1, T(BANK.boneLo), T(BANK.bone), 1);
        beam(buf, p1, at(lx + 0.14, 0.3 + r(k, sd + 6) * 0.14, sd * big), 0.1, 0.09, T(BANK.bone), T(BANK.bone, 1.05), 0.6);
      }
    }
    stick(buf, ...at(2.45, 0.02, 0), 0.74, 0.34, 0.56, T(BANK.boneLo), T(BANK.bone));
    stick(buf, ...at(3.02, 0.02, 0), 0.6, 0.2, 0.36, T(BANK.boneLo), T(BANK.bone));
    for (const sd of [1, -1]) stick(buf, ...at(2.5, 0.3, sd * 0.2), 0.16, 0.08, 0.14, 0x101612, 0x101612);
    for (let k = 0; k < 6; k++) stick(buf, ...at(-2.5 - k * 0.36, 0.03, Math.sin(k * 0.8) * 0.25), 0.24 - k * 0.025, 0.13 - k * 0.012, 0.2 - k * 0.02, T(BANK.boneLo), T(BANK.bone));
  } else {
    // The stump of a fallen bog oak, and its roots spread on the bottom round it.
    stick(buf, ...at(0, 0, 0), 0.8, 0.42, 0.74, T(BANK.root), T(BANK.rootHi));
    stick(buf, ...at(0.05, 0.4, -0.04), 0.5, 0.09, 0.46, T(BANK.moss[1]), T(BANK.moss[3]));
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + r(k, 1) * 0.5;
      const len = 2.1 + r(k, 2) * 1.3;
      const p1 = at(Math.cos(a) * 0.95, 0.16 + r(k, 3) * 0.2, Math.sin(a) * 0.95);
      const p2 = at(Math.cos(a + 0.25) * len * 0.65, 0.11, Math.sin(a + 0.25) * len * 0.65);
      beam(buf, at(Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3), p1, 0.28, 0.2, T(BANK.rootHi), T(BANK.rootPale), 0.85, true);
      beam(buf, p1, p2, 0.22, 0.16, T(BANK.rootPale), T(BANK.rootPale, 0.9), 0.7, true);
      beam(buf, p2, at(Math.cos(a + 0.1) * len, 0.04, Math.sin(a + 0.1) * len), 0.15, 0.1, T(BANK.rootPale, 0.9), T(BANK.rootHi), 0.5, true);
    }
  }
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
  attribute float aEdge; attribute float aDepth; attribute vec3 aGlow; attribute vec2 aMark; uniform float uLift;
  varying vec2 vP; varying float vEdge; varying float vDepth; varying vec3 vGlow; varying float vDist; varying vec2 vMark;
  void main(){
    vec4 w = modelMatrix * vec4(position.x, position.y + uLift, position.z, 1.0);
    vP = w.xz; vEdge = aEdge; vDepth = aDepth; vGlow = aGlow; vMark = aMark; vDist = distance(cameraPosition, w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/**
 * Bog water, drawn in chunky pixels like everything else here: tea-green and clear over the silt of the shallows,
 * jade out on the open water (light enough that a hunter in dark armour and the hydra's dark back stand out on it),
 * near black only in the pools; rafts of duckweed along the banks and thin drifts of it out on the cavern's water;
 * broken glints on a slow swell and sparks that come and go; rings lapping off the banks, the boardwalk and the
 * roots, and rings spreading where gas breaks the surface; a pale line of silt at the water's edge; pools of pale
 * light that fall through the roof and drift; the light of every lantern and wisp-pool lying on it in broken
 * streaks (aGlow); the marsh-light welling up out of the mire where the hydra lies (aMark.x); and clear water over
 * each drowned thing (aMark.y). All worked from World 1's clock.
 */
function bogWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uRage: { value: 0 }, uLift: { value: 0 }, uFog: { value: new THREE.Color(MOOD.fog) } },
    vertexShader: SHEET_VERT,
    fragmentShader: `
      varying vec2 vP; varying float vEdge; varying float vDepth; varying vec3 vGlow; varying float vDist; varying vec2 vMark;
      uniform float uTime; uniform float uRage; uniform vec3 uFog;
      ${NOISE_GLSL}
      void main(){
        vec2 cell = floor(vP * 5.0);
        vec2 q = cell / 5.0;
        float t = uTime;
        float a = n(q * 0.35 + vec2(t * 0.05, t * 0.03));
        float b = n(q * 0.9 - vec2(t * 0.07, -t * 0.04));
        float deep = clamp(vDepth, 0.0, 1.0);
        float lair = vMark.x;
        float clear = vMark.y;
        // How open the water is here: 0 in the shallows and the narrow fen, 1 out on the cavern's water.
        float wide = smoothstep(0.3, 0.52, deep);
        vec3 col = mix(vec3(0.19, 0.28, 0.13), vec3(0.085, 0.19, 0.15), smoothstep(0.0, 0.5, deep));
        col = mix(col, vec3(0.03, 0.085, 0.09), smoothstep(0.62, 1.0, deep));
        col *= 0.8 + 0.4 * a;
        // The shallows stay light a good way out from the bank.
        col = mix(col, vec3(0.2, 0.3, 0.16), smoothstep(1.0, 0.15, vEdge) * 0.3);
        // Pools of pale light that fall through the roof on to the open water and drift, and slow shoals of
        // murk under it between them: lit water and dark water, so the cavern has depth.
        float shaft = smoothstep(0.5, 0.7, n(q * 0.085 + vec2(t * 0.006, -t * 0.004)) * 0.8 + n(q * 0.33 + 2.7) * 0.2);
        col += vec3(0.075, 0.115, 0.08) * shaft * (0.65 + 0.35 * b) * wide;
        col += vec3(0.02, 0.07, 0.055) * smoothstep(0.42, 0.8, n(q * 0.22 - vec2(t * 0.02, t * 0.012))) * deep;
        // Glints: thin crests where the two swells cross, broken into dashes.
        float crest = smoothstep(0.06, 0.0, abs(a - b)) * step(0.45, n(q * 2.6 + vec2(t * 0.2, 0.0)));
        col += vec3(0.22, 0.5, 0.38) * crest * (0.3 - deep * 0.1 + shaft * 0.14);
        // Sparks: single pixels of light that come up and go out, each in its own time.
        float hc = h(cell);
        float spark = step(0.962, h(cell + 31.0)) * pow(max(sin(t * (0.7 + hc * 1.3) + hc * 6.283), 0.0), 6.0);
        col += vec3(0.5, 0.78, 0.62) * spark * (0.22 + 0.3 * shaft + 0.2 * wide);
        // Duckweed: dull olive rafts in the shallows along the banks, and thin drifts of it out on the open
        // water, never thick (the marks of an attack are bright green, and must not be mistaken) and none over
        // the mire.
        float weed = n(q * 0.5 + vec2(-t * 0.015, t * 0.01)) * 0.75 + n(q * 1.7 + 3.1) * 0.25 + smoothstep(0.5, 0.1, deep) * 0.2;
        float raft = smoothstep(0.7, 0.76, weed) * step(0.35, hc) * smoothstep(0.55, 0.3, deep);
        float drift = smoothstep(0.7, 0.75, n(vec2(q.x * 0.15 + t * 0.006, q.y * 0.5 - t * 0.004) + 9.0)) * step(0.5, h(cell + 3.0)) * wide * (1.0 - smoothstep(0.1, 0.45, lair)) * smoothstep(0.9, 0.7, deep);
        col = mix(col, mix(vec3(0.15, 0.24, 0.08), vec3(0.27, 0.36, 0.13), h(cell + 7.0)), max(raft * 0.85, drift * 0.6));
        // Rings lapping off whatever stands in the water.
        float lap = smoothstep(0.6, 0.05, vEdge);
        float ring = smoothstep(0.72, 1.0, sin(vEdge * 24.0 - t * 1.5 + a * 5.0));
        col += vec3(0.30, 0.46, 0.36) * ring * lap * 0.4;
        col = mix(col, vec3(0.36, 0.38, 0.22), smoothstep(0.13, 0.0, vEdge) * 0.75);
        // Rings spreading where a bubble of gas breaks the open water: one to each patch of it, somewhere new
        // each time, growing and fading.
        vec2 g = floor(q / 3.4);
        vec2 f = q / 3.4 - g;
        float gs = h(g + 11.0);
        float turn = t * (0.14 + gs * 0.1) + gs * 7.0;
        float cyc = floor(turn);
        float ph = turn - cyc;
        vec2 mid = 0.32 + 0.36 * vec2(h(g + cyc * 0.37), h(g.yx + cyc * 0.61 + 5.0));
        float gd = distance(f, mid) * 3.4;
        float drop = (smoothstep(0.1, 0.0, abs(gd - ph * 1.05)) + 0.5 * smoothstep(0.08, 0.0, abs(gd - ph * 0.55))) * (1.0 - ph) * step(0.4, h(g + cyc + 2.0));
        col += vec3(0.26, 0.44, 0.36) * drop * 0.55 * smoothstep(0.2, 0.4, deep);
        // Lantern and wisp light lying on the water: a sheen, and streaks of it broken across the swell.
        float streak = step(0.6, n(vec2(q.x * 0.7, q.y * 3.2) + vec2(t * 0.12, 0.0)));
        col += vGlow * (0.45 + 0.9 * crest + 0.3 * b + 0.75 * streak);
        // The marsh-light under the mire: a glow from below, and slow bright veins of gas moving through it.
        float vein = smoothstep(0.07, 0.0, abs(n(q * 0.42 + vec2(t * 0.03, -t * 0.022)) - 0.5)) * (0.6 + 0.4 * sin(t * 0.9 + a * 6.0));
        vec3 gas = mix(vec3(0.07, 0.36, 0.28), vec3(0.9, 0.35, 0.05), uRage);
        col += gas * lair * (0.42 + 0.6 * vein);
        col += vec3(0.9, 0.35, 0.05) * uRage * (crest * 0.5 + ring * lap * 0.4 + 0.04);
        // Over a drowned thing the water is clear, and pale with the silt round it.
        col = mix(col, vec3(0.2, 0.3, 0.24), clear * 0.22);
        col = mix(col, uFog, smoothstep(26.0, 84.0, vDist) * 0.9);
        float alpha = mix(0.7, 0.92, deep) + raft * 0.2 - smoothstep(0.3, 0.0, vEdge) * 0.25 - clear * 0.5;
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
  /** The cells the four great roots stand in, with the height the game takes them to be (H holds what is drawn). */
  const coverH = new Map();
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
  /** The landing's own floor: the boards that run on from the boardwalk to the gate, and the peat cutting east of them. */
  const pillarAt = (x, z) => V.pillars.some(([px, pz, pr]) => Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr);
  const boards = (x, z) => (x === 44 || x === 45) && z >= 163 && z <= 175 && dry[z * W + x] === 1;
  const cutting = (x, z) => x >= 47 && x <= 51 && z >= 166 && z <= 173;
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
        // The peat bank at the landing: firm mossed peat in one calm tone, the boardwalk running on across it to
        // the gate, and to the east a cutting of bare wet peat where turves were dug.
        const soft = vnoise(x * 0.2, z * 0.2, 214);
        h = FLOOR + 0.3 + n * 0.08;
        tile = TILE.DIRT;
        r = 0.4 + soft * 0.08;
        g = 0.54 + soft * 0.14;
        b = 0.3;
        if (cutting(x, z)) {
          r = 0.4;
          g = 0.36;
          b = 0.34;
        }
        if (boards(x, z)) {
          r = 0.36;
          g = 0.3;
          b = 0.24;
        }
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
        // Round the cavern the peat climbs in banks to the roof. Where a great bog-oak root comes down to the
        // water there is only the mound of peat it stands in: the root itself is the pillar.
        const root = cd < V.hall.r;
        const mound = pillarAt(x, z);
        if (mound) {
          // (Only to the eye. To everything that asks how high the ground is here (a shot in flight, most of all)
          // the pillar is still the solid column it always was: see `heightAt` below.)
          coverH.set(i, 15 + n * 1.5);
          h = FLOOR + 0.55 + n * 0.5;
        } else if (root) h = 15 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 8.5 : beyond < 5 ? 12.5 : 16.5) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
        // The banks come up out of the water in two ledges of cut peat, moss and root on them, before the full
        // height behind: lighter and greener low down where the lanterns reach, darker above, so the fen has depth.
        const ledge = root ? 3 : ledgeOf(x, z);
        // (The ledges are to the eye only, like the mounds: a shot stops at the foot of the bank, as it always did.)
        if (ledge === 1 || ledge === 2) coverH.set(i, h);
        if (ledge === 1) h = Math.min(h, FLOOR + 1.7 + n * 0.35);
        else if (ledge === 2) h = Math.min(h, FLOOR + 3.3 + n * 0.5);
        // (Mud, top and sides. The shared mesher gives mossed stone grey stone sides, grass plain green ones and
        // earth stone below its top three metres; the sand tile alone keeps its own face and its full tint all
        // the way down, so the banks are that, tinted to dark wet peat, olive where moss has soaked into it.
        // The moss itself, the roots and the vines are laid over it below.)
        const mossy = mound || (ledge === 1 ? strata > 0.46 : strata > 0.58);
        tile = TILE.SAND;
        const lit = mound ? 0.9 : ledge === 1 ? 1 : ledge === 2 ? 0.84 : 0.66;
        r = (mossy ? 0.17 : 0.22 + strata * 0.04) * lit;
        g = (mossy ? 0.22 + strata * 0.03 : 0.18 + strata * 0.03) * lit;
        b = (mossy ? 0.13 : 0.16) * lit;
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
  const put = (parts, x, y, z, rot = 0, scale = 1, batch = null) => {
    if (!parts) return;
    const band = batch ?? Math.floor((z - OZ) / BAND);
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
      if (!walk[i] && !boards(Math.floor(lx), Math.floor(lz))) continue;
      put(walks[nWalk % 3], OX + lx, DECK - 0.9 + (walk[i] ? 0 : 0.04), OZ + lz, along + (hash3(nWalk, 1, 1, 900) - 0.5) * 0.06, 1);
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
  const archSight = [];
  for (const k of [1, 3, 5, 7]) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const lx = ax + (bx - ax) * 0.5;
    const lz = az + (bz - az) * 0.5;
    if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
    const along = Math.atan2(bx - ax, bz - az);
    const g = add(arches[archGroups.length % 2], OX + lx, FLOOR - 0.4, OZ + lz, along, 1);
    g.name = 'quagmaw-root-arch';
    archGroups.push(g);
    archSight.push({ g, line: archLine(g) });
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
  let hallLilies = 0;
  /** Lily rafts on the cavern's water: a dozen or so drifts, none over the pools. */
  const raftAt = (x, z) => vnoise(x * 0.17, z * 0.17, 212) > 0.69 && !pool[z * W + x];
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
      } else if (!edge && m.lily?.length && (hall[i] ? raftAt(x, z) && n > 0.87 && hallLilies < 64 : drift > 0.56 && n > 0.74 && lilies < 66)) {
        // (In the cavern they lie in rafts all over the open water, not only at its far end.)
        put(m.lily[(lilies + hallLilies) % m.lily.length], wx + (hash3(x, z, 2, 208) - 0.5) * 0.5, WATER + 0.01, wz + (hash3(x, z, 3, 208) - 0.5) * 0.5, n * 30, 1 + ((lilies + hallLilies) % 3) * 0.3, hall[i] ? 'hall' : 'fen');
        if (hall[i]) hallLilies++;
        else lilies++;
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
  const vaultRibs = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    // Not across the mouth of the fen (south).
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const foot = [V.hall.x + Math.cos(a) * rr, FLOOR - 0.5, V.hall.z + Math.sin(a) * rr];
    const rib = add(ribs[k % 2], ...foot, -a + Math.PI, 1);
    // Points along its curve (see `buildVaultRoot`), for `update` to tell when it stands in the camera's way.
    const line = [];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const out = 1 * (1 - t) * (1 - t) + 2 * t * (1 - t) * (2 + ((k % 2) + 1) * 0.75) + t * t * 24;
      const up = 2 * t * (1 - t) * 18.8 + t * t * 17.75;
      line.push([foot[0] - Math.cos(a) * out, foot[1] + up, foot[2] - Math.sin(a) * out]);
    }
    vaultRibs.push({ rib, line });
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
  // A wayside shrine on the lip of the west bank, looking down on the landing.
  for (let z = 171; z > 165; z--) {
    const i = z * W + 37;
    if (open[i] || bank[i] > 1.2) continue;
    put(buildShrine(), OX + 37.45, H[i], OZ + z + 0.5, Math.PI / 2, 1.25);
    lights.push({ x: OX + 38.2, y: H[i] + 1.2, z: OZ + z + 0.5, color: QUAG.wisp, soft: 0.45 });
    break;
  }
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
      const k = open[i] ? 0.3 : 0.2;
      tint[i * 3] += r * k;
      tint[i * 3 + 1] += g * k;
      tint[i * 3 + 2] += b * k;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  group.add(buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ }));

  /* ------------------------------ the banks, root-bound ------------------------------ */
  // The cut peat of the banks is only their bones. Over it, as sticks and beams in one mesh to a band of the fen:
  // cushions of moss and sedge on every top the camera sees, a lip of moss hanging over the edges, vines and
  // strands down the faces, bog-oak roots that come over the lip and down into the water, bracket fungi, dead
  // snags hung with moss on the high ground, a crown of limbs on each of the cavern's great roots, and on the
  // landing the turves cut and stacked by whoever dug here. All fixed (hashes of the cell), all lit by the lamps.
  const bankBufs = new Map();
  const bufAt = (lz) => {
    const band = Math.floor(lz / BAND);
    let b = bankBufs.get(band);
    if (!b) bankBufs.set(band, (b = newBuf()));
    return b;
  };
  const tone = new THREE.Color();
  /** A colour as it stands at (wx, wz): dimmed by `k`, and lit by the lamps near it. */
  const toneAt = (wx, wz, dim = 1) => {
    const [lr, lg, lb] = lampAt(wx, wz);
    return (hex, k = 1) => {
      tone.setHex(hex);
      tone.setRGB(Math.min(1, tone.r * k * dim * (1 + lr * 0.8)), Math.min(1, tone.g * k * dim * (1 + lg * 0.8)), Math.min(1, tone.b * k * dim * (1 + lb * 0.8)));
      return tone.getHex();
    };
  };
  /** Moss hanging in strands from (x, y, z): thin sticks, pale at the tip. */
  const strands = (buf, T, x, y, z, n, maxLen, seed) => {
    for (let k = 0; k < n; k++) {
      const len = Math.min(maxLen, 0.3 + hash3(k, seed, 1, 340) * 1.2);
      const pale = hash3(k, seed, 2, 340) > 0.8;
      stick(buf, x + (hash3(k, seed, 3, 340) - 0.5) * 0.5, y - len, z + (hash3(k, seed, 4, 340) - 0.5) * 0.5, 0.06, len, 0.06, T(pale ? BANK.lichen : BANK.vineTip), T(pale ? BANK.vineTip : BANK.vine, 0.8), 0, 0, 2);
    }
  };
  /** A dead snag: a crooked bog-oak trunk with a few bare limbs, moss lying on them and hanging off them. */
  const snag = (buf, T, x, y, z, tall, seed) => {
    const lean = (hash3(seed, 1, 1, 341) - 0.5) * 0.9;
    const lz = (hash3(seed, 2, 1, 341) - 0.5) * 0.9;
    const pts = [[x, y - 0.25, z], [x + lean * 0.25, y + tall * 0.4, z + lz * 0.2], [x + lean * 0.7, y + tall * 0.75, z + lz * 0.6], [x + lean * 0.55, y + tall, z + lz]];
    const th = [0.5, 0.4, 0.3, 0.18];
    for (let k = 0; k < 3; k++) beam(buf, pts[k], pts[k + 1], th[k], th[k], T(k ? BANK.root : BANK.peat[0]), T(k === 2 ? BANK.rootPale : BANK.rootHi, 0.9), th[k + 1] / th[k]);
    const limbs = 3 + (seed % 2);
    for (let k = 0; k < limbs; k++) {
      const a = (k / limbs) * Math.PI * 2 + seed * 1.3;
      const from = pts[1 + (k % 2)];
      const len = 0.9 + hash3(seed, k, 3, 341) * 1.1;
      const end = [from[0] + Math.cos(a) * len, from[1] + 0.3 + hash3(seed, k, 4, 341) * 0.7, from[2] + Math.sin(a) * len];
      beam(buf, [from[0], from[1] + 0.1, from[2]], end, 0.2, 0.2, T(BANK.root), T(BANK.rootHi), 0.5);
      const mid = [(from[0] + end[0]) / 2, (from[1] + end[1]) / 2, (from[2] + end[2]) / 2];
      stick(buf, mid[0], mid[1] + 0.05, mid[2], 0.5, 0.13, 0.4, T(BANK.moss[1]), T(BANK.moss[2 + (k % 2)]));
      strands(buf, T, mid[0], mid[1], mid[2], 2, 1.3, seed * 7 + k);
      strands(buf, T, end[0], end[1], end[2], 1, 1, seed * 11 + k);
    }
  };
  const snags = [];
  for (let z = 1; z < D - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      if (open[i] || bank[i] > 8) continue;
      const h = H[i];
      const bk = bank[i];
      const buf = bufAt(z);
      const wx = OX + x;
      const wz = OZ + z;
      const mound = pillarAt(x, z);
      // (As the peat itself is: bright on the first ledge, darker on each above.)
      const led = mound ? 1 : Math.hypot(x + 0.5 - hx, z + 0.5 - hz) < V.hall.r ? 3 : ledgeOf(x, z);
      const T = toneAt(wx + 0.5, wz + 0.5, led === 1 ? 1 : led === 2 ? 0.86 : 0.7);
      const R = (k) => hash3(x, z, k, 310);
      // Moss, sedge-peat and bare peat lie in broad patches along the banks.
      const mossy = vnoise(x * 0.21, z * 0.21, 311) * 0.75 + vnoise(x * 0.6, z * 0.6, 312) * 0.25 + (led === 1 ? 0.06 : 0);
      const pal = mossy > 0.5 ? BANK.moss : mossy > 0.38 ? BANK.olive : BANK.peat;
      const cushions = bk <= 2.2 ? 2 : bk <= 6.5 || R(1) > 0.45 ? 1 : 0;
      for (let k = 0; k < cushions; k++) {
        const w = 0.62 + R(2 + k * 7) * 0.62;
        const d = 0.62 + R(3 + k * 7) * 0.62;
        const hh = 0.12 + R(4 + k * 7) * 0.26;
        const ci = Math.min(pal.length - 1, Math.floor(R(7 + k * 7) * pal.length));
        stick(buf, wx + 0.5 + (R(5 + k * 7) - 0.5) * (1.3 - w), h - 0.03, wz + 0.5 + (R(6 + k * 7) - 0.5) * (1.3 - d), w, hh, d, T(pal[Math.max(0, ci - 1)], 0.75), T(pal[ci]), 0, 0, 0.5 + R(8 + k * 7) * 0.22);
      }
      // A tuft of sedge.
      if (bk <= 5.5 && R(40) > 0.9) {
        const cx = wx + 0.2 + R(41) * 0.6;
        const cz = wz + 0.2 + R(42) * 0.6;
        for (let k = 0; k < 4; k++) {
          const a = k * 1.57 + R(43) * 6;
          const len = 0.45 + hash3(x, z, k, 313) * 0.55;
          stick(buf, cx + Math.cos(a) * 0.08, h, cz + Math.sin(a) * 0.08, 0.07, len, 0.07, T(REED.lo), T(k % 3 ? REED.hi : REED.dead), Math.cos(a) * len * 0.45, Math.sin(a) * len * 0.45);
        }
      }
      // A root lying across the top.
      if (bk <= 4.5 && R(50) > 0.74) {
        const a = R(51) * Math.PI * 2;
        const p0 = [wx + 0.5 - Math.cos(a) * 0.55, h + 0.03, wz + 0.5 - Math.sin(a) * 0.55];
        const p1 = [wx + 0.5 + Math.sin(a) * 0.18, h + 0.1, wz + 0.5 - Math.cos(a) * 0.18];
        const p2 = [wx + 0.5 + Math.cos(a) * 0.6, h + 0.02, wz + 0.5 + Math.sin(a) * 0.6];
        beam(buf, p0, p1, 0.17, 0.13, T(BANK.root), T(BANK.rootHi), 1, true);
        beam(buf, p1, p2, 0.17, 0.13, T(BANK.rootHi), T(BANK.root), 0.7, true);
      }
      // A dead snag on the higher ground, well apart.
      if (!mound && led === 3 && bk > 2.6 && bk < 7.5 && z < 163 && noise(x, z, 321) > 0.955 && snags.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 6)) {
        snags.push([x, z]);
        snag(buf, T, wx + 0.5, h, wz + 0.5, 2.6 + R(60) * 1.6, x * 31 + z);
      }
      if (mound) continue;
      // The faces that look out over the water or down on to a lower ledge.
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (z + dz) * W + x + dx;
        const wet = open[j] === 1;
        const nh = wet ? (walk[j] || dry[j] ? H[j] : WATER) : H[j];
        const drop = h - nh;
        if (drop < 0.9) continue;
        // A point on the face: u along its edge, y up, `out` from it.
        const P = (u, y, out) => (dx ? [wx + (dx > 0 ? 1 : 0) + dx * out, y, wz + u] : [wx + u, y, wz + (dz > 0 ? 1 : 0) + dz * out]);
        const F = (k) => hash3(x * 4 + dx + 1, z * 4 + dz + 1, k, 330);
        // A lip of moss hanging over the edge, and a curtain of it trailing down from the lip: thin strands side
        // by side, each its own length.
        if (F(1) < (wet ? 0.62 : 0.36)) {
          const len = 0.45 + F(2) * 0.55;
          const u = len / 2 + F(3) * (1 - len);
          const p = P(u, h - 0.12, 0.03);
          stick(buf, p[0], p[1], p[2], dx ? 0.3 : len, 0.2 + F(4) * 0.08, dx ? len : 0.3, T(BANK.moss[1], 0.8), T(BANK.moss[2 + (F(5) > 0.6 ? 1 : 0)]), 0, 0, 0.75);
          const n = 2 + Math.floor(F(6) * 1.9);
          for (let k = 0; k < n; k++) {
            const sl = Math.min(drop - 0.12, 0.22 + F(7 + k) * 0.75);
            const q = P(u - len / 2 + ((k + 0.5) / n) * len, h - 0.1 - sl, 0.13);
            const pale = F(13 + k) > 0.84;
            stick(buf, q[0], q[1], q[2], dx ? 0.05 : 0.1, sl, dx ? 0.1 : 0.05, T(pale ? BANK.lichen : BANK.vineTip), T(pale ? BANK.vineTip : BANK.vine, 0.8));
          }
        }
        // On a tall face, moss and vine hang from cracks part of the way up it too.
        if (drop > 4) {
          for (let k = 0; k < 2; k++) {
            if (F(40 + k) > 0.6) continue;
            const y = nh + 1.4 + F(43 + k) * Math.min(7, drop - 2.2);
            const u = 0.15 + F(46 + k) * 0.7;
            const p = P(u, y, 0.05);
            stick(buf, p[0], p[1], p[2], dx ? 0.16 : 0.5, 0.14, dx ? 0.5 : 0.16, T(BANK.moss[0]), T(BANK.moss[2]), 0, 0, 0.7);
            for (let m2 = 0; m2 < 2; m2++) {
              const sl = 0.3 + F(49 + k * 3 + m2) * 0.9;
              const q = P(u - 0.12 + m2 * 0.24, y - sl, 0.1);
              stick(buf, q[0], q[1], q[2], dx ? 0.05 : 0.1, sl, dx ? 0.1 : 0.05, T(BANK.vineTip), T(BANK.vine, 0.8));
            }
          }
        }
        // Bog-oak roots: over the lip and down a low bank into the water (or on to the ledge below); out of the
        // face of a tall one, a few metres up. Thick where they leave the peat, forked at the foot.
        const roots = wet ? (F(16) < 0.78 ? 1 + (F(17) > 0.62 ? 1 : 0) : 0) : F(16) < 0.2 ? 1 : 0;
        for (let k = 0; k < roots; k++) {
          const u0 = 0.14 + F(18 + k) * 0.72;
          const u1 = Math.max(0.05, Math.min(0.95, u0 + (F(20 + k) - 0.5) * 0.9));
          const th = 0.2 + F(22 + k) * 0.16;
          const tall = drop > 4.5;
          const y0 = tall ? nh + 2.2 + F(24 + k) * 2.2 : h + 0.04;
          const b1 = P(u0, y0, tall ? -0.1 : 0.1);
          const b2 = P((u0 + u1) / 2, nh + (y0 - nh) * 0.4, 0.2 + F(26 + k) * 0.16);
          const b3 = P(u1, nh - 0.16, wet ? 0.4 + F(28 + k) * 0.5 : 0.16);
          if (!tall) beam(buf, P(u0, h + 0.03, -0.36), b1, th, th * 0.8, T(BANK.root), T(BANK.rootHi), 1, true);
          beam(buf, b1, b2, th, th, T(BANK.rootHi), T(F(30 + k) > 0.75 ? BANK.rootPale : BANK.root), 0.85);
          beam(buf, b2, b3, th * 0.85, th * 0.85, T(BANK.root), T(wet ? WOOD.wet : BANK.root), 0.6);
          if (wet && F(32 + k) > 0.65) beam(buf, b2, P(u1 + (u1 > u0 ? -0.35 : 0.35), nh - 0.16, 0.3 + F(34 + k) * 0.4), th * 0.6, th * 0.6, T(BANK.root), T(WOOD.wet), 0.5);
        }
        // Bracket fungi, in twos and threes; here and there foxfire.
        if (drop > 1.3 && F(36) > 0.83) {
          const foxy = F(37) > 0.78;
          const n = 2 + (F(38) > 0.5 ? 1 : 0);
          for (let k = 0; k < n; k++) {
            const p = P(0.2 + F(39) * 0.5 + k * 0.12, nh + 0.45 + ((F(60) + k * 0.37) % 1) * Math.min(3, drop - 0.8), 0.1);
            stick(buf, p[0], p[1], p[2], dx ? 0.22 : 0.34, 0.06, dx ? 0.34 : 0.22, T(foxy ? FOX.gill : BANK.fungusLo), T(foxy ? BANK.fox : BANK.fungus));
          }
        }
      }
    }
  }
  // Each of the cavern's great roots ends in a crown of bare limbs under the peat roof, moss lying on them and
  // hanging off them; and roots of its own knot over the mound it stands in.
  V.pillars.forEach(([lx, lz, pr], k) => {
    const buf = bufAt(lz);
    const cx = OX + lx;
    const cz = OZ + lz;
    const T = toneAt(cx, cz, 0.85);
    const top = FLOOR + 13.6;
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2 + k * 0.9;
      const len = 1.9 + hash3(j, k, 1, 345) * 1.2;
      const from = [cx + Math.cos(a) * 0.4, top - 1.2 + (j % 3) * 0.5, cz + Math.sin(a) * 0.4];
      const mid = [cx + Math.cos(a) * len * 0.55, from[1] + 1.1, cz + Math.sin(a) * len * 0.55];
      const end = [cx + Math.cos(a + 0.3) * len, mid[1] + 0.35, cz + Math.sin(a + 0.3) * len];
      beam(buf, from, mid, 0.5, 0.5, T(BANK.root), T(BANK.rootHi), 0.7);
      beam(buf, mid, end, 0.35, 0.35, T(BANK.rootHi), T(BANK.rootPale, 0.8), 0.5);
      stick(buf, mid[0], mid[1] + 0.12, mid[2], 0.9, 0.16, 0.7, T(BANK.moss[0]), T(BANK.moss[1 + (j % 3)]));
      strands(buf, T, mid[0], mid[1] - 0.1, mid[2], 3, 2.2, k * 13 + j);
      strands(buf, T, end[0], end[1], end[2], 2, 1.6, k * 17 + j);
    }
    stick(buf, cx, top + 0.6, cz, 1.7, 0.3, 1.7, T(BANK.moss[0]), T(BANK.moss[2]));
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2 + k * 0.5 + 0.2;
      const r0 = 0.9;
      const r1 = pr + 0.5 + hash3(j, k, 2, 345) * 0.9;
      const kn = [cx + Math.cos(a) * (r0 + r1) * 0.5, FLOOR + 1.35 + hash3(j, k, 3, 345) * 0.4, cz + Math.sin(a) * (r0 + r1) * 0.5];
      beam(buf, [cx + Math.cos(a) * r0, FLOOR + 2.3, cz + Math.sin(a) * r0], kn, 0.42, 0.42, T(BANK.root), T(BANK.rootHi), 0.8);
      beam(buf, kn, [cx + Math.cos(a + 0.2) * r1, WATER - 0.2, cz + Math.sin(a + 0.2) * r1], 0.34, 0.34, T(BANK.rootHi), T(WOOD.wet), 0.6);
    }
  });
  // The peat cutting on the landing: turves laid out in rows to dry on the bare peat (low enough to walk over),
  // and stacked in beehives up on the bank beside it, a turf-spade left standing in one.
  {
    const buf = bufAt(170);
    for (let gz = 0; gz < 10; gz++) {
      for (let gx = 0; gx < 5; gx++) {
        if (hash3(gx, gz, 1, 350) > 0.88) continue;
        const x = OX + 47.5 + gx * 0.95 + (gz % 2) * 0.3;
        const z = OZ + 166.6 + gz * 0.72;
        const T = toneAt(x, z);
        const c = 1 + Math.floor(hash3(gx, gz, 2, 350) * 3);
        stick(buf, x, sample(x, z) - 0.01, z, 0.62, 0.1 + hash3(gx, gz, 3, 350) * 0.04, 0.32, T(BANK.turf[0]), T(BANK.turf[c]));
      }
    }
    let stacks = 0;
    for (let z = 166; z < 175 && stacks < 4; z += 2) {
      for (const x of [53, 54]) {
        const i = z * W + x;
        if (open[i] || bank[i] > 1.5) continue;
        const cx = OX + x + 0.5;
        const cz = OZ + z + 0.5;
        const T = toneAt(cx, cz);
        // Five courses of turves, each a ring smaller than the last.
        for (let c = 0; c < 5; c++) {
          const n = 6 - c;
          const rr = 0.34 - c * 0.065;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2 + c * 0.5 + stacks;
            const tx = cx + Math.cos(a) * rr;
            const tz = cz + Math.sin(a) * rr;
            const along = Math.abs(Math.cos(a)) > 0.7;
            stick(buf, tx, H[i] + c * 0.2, tz, along ? 0.2 : 0.36, 0.19, along ? 0.36 : 0.2, T(BANK.turf[0]), T(BANK.turf[1 + ((k + c) % 3)]));
          }
        }
        stick(buf, cx, H[i] + 1, cz, 0.3, 0.14, 0.3, T(BANK.turf[0]), T(BANK.moss[3]));
        if (stacks === 1) {
          // The turf-spade: a long ash handle with a T grip, its iron blade in the stack.
          beam(buf, [cx + 0.5, H[i] + 0.1, cz + 0.2], [cx + 0.72, H[i] + 1.7, cz + 0.3], 0.07, 0.07, QUAG.iron, WOOD.pale);
          beam(buf, [cx + 0.6, H[i] + 1.7, cz + 0.12], [cx + 0.84, H[i] + 1.7, cz + 0.48], 0.07, 0.07, WOOD.pale, WOOD.hi);
        }
        stacks++;
        break;
      }
    }
  }
  /* ------------------------------ on and under the cavern's water ------------------------------ */
  // So the fight is not fought on one dark sheet: pale drowned things lie under the water all round the mire (the
  // water is clearer over them: see `clear` below), and rafts of lily leaves lie on it, a flower here and there.
  // Nothing here stands higher than a hunter's ankle, and nothing stops anyone.
  const sunk = [];
  for (const [kind, lx, lz, rot] of [
    ['punt', 33, 40, 0.5], ['ribs', 57, 43, 2.4], ['roots', 36, 22, 0], ['punt', 56, 21, -0.7], ['ribs', 38, 53, 0.3], ['roots', 52, 56, 1],
    ['roots', 18, 38, 2], ['ribs', 71, 36, 1.2], ['punt', 45.5, 49, 1.8], ['roots', 60, 33, 3], ['roots', 30, 31, 4], ['ribs', 45, 15, 0.2],
  ]) {
    const cell = Math.floor(lz) * W + Math.floor(lx);
    if (!wetCell(Math.floor(lx), Math.floor(lz)) || pool[cell] || mire[cell] || shore[cell] < 3) continue;
    sunkenInto(bufAt(lz), kind, OX + lx, OZ + lz, rot, sunk.length + 1, toneAt(OX + lx, OZ + lz));
    sunk.push([OX + lx, OZ + lz]);
  }
  const PAD = [0x3a7c38, 0x4e9a44, 0x6cb454, 0x5c8438];
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!hall[i] || !wetCell(x, z) || mire[i] || shore[i] < 2 || !raftAt(x, z)) continue;
      const n = noise(x, z, 199);
      if (n < 0.24 || n > 0.87) continue;
      const buf = bufAt(z);
      const R = (k) => hash3(x, z, k, 370);
      const cx = OX + x + 0.2 + R(1) * 0.6;
      const cz = OZ + z + 0.2 + R(2) * 0.6;
      const T = toneAt(cx, cz);
      const w = 0.46 + R(3) * 0.42;
      const col = PAD[Math.floor(R(4) * 4)];
      // A leaf: two flat boxes crossed, so it is not square; one side notched darker.
      stick(buf, cx, WATER + 0.004, cz, w, 0.03, w * 0.62, T(col, 0.7), T(col));
      stick(buf, cx, WATER + 0.006, cz, w * 0.62, 0.03, w, T(col, 0.7), T(col, 1.08));
      if (R(5) > 0.84) {
        // A flower: pale pink petals round a yellow heart.
        stick(buf, cx + 0.05, WATER + 0.03, cz - 0.04, 0.22, 0.1, 0.22, T(0xd87aa0), T(0xf6c0d4));
        stick(buf, cx + 0.05, WATER + 0.12, cz - 0.04, 0.1, 0.06, 0.1, T(0xe8c040), T(0xffe880));
      }
    }
  }
  for (const [, buf] of bankBufs) {
    if (!buf.idx.length) continue;
    const mesh = new THREE.Mesh(bufGeo(buf), world.mats.solid);
    mesh.name = 'quagmaw-banks';
    group.add(mesh);
  }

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
    const mark = [];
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
          glow.push(...lampAt(OX + cx, OZ + cz).map((v) => v * 0.2));
          // The marsh-light that wells up out of the mire where Quagmaw lies, fading out across the cavern; and
          // how clear the water is here (over each drowned thing it is clear to the bottom).
          const lair = Math.max(0, 1 - Math.hypot(OX + cx - V.nest.x, OZ + cz - V.nest.z) / 17);
          let clear = 0;
          for (const [sx, sz] of sunk) clear = Math.max(clear, 1 - Math.hypot(OX + cx - sx, OZ + cz - sz) / 3.8);
          mark.push(lair * lair, Math.min(1, clear * 1.5));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
    geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 3));
    geo.setAttribute('aMark', new THREE.Float32BufferAttribute(mark, 2));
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
  // Will-o'-wisps drifting and bobbing through the fen and the cavern (a company of them always over the mire and
  // the water round it), fireflies blinking along the reeds at the foot of the banks, small gas motes rising off
  // the water, and bubbles of marsh gas breaking out of the mire.
  const BITS = 372;
  const WISPS = 36;
  const LAIR_WISPS = 20;
  const FLIES = 52;
  const openCells = [];
  const mireCells = [];
  const lairCells = [];
  const edgeCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i] || walk[i]) continue;
    openCells.push(i);
    if (mire[i]) mireCells.push(i);
    if (hall[i] && Math.hypot((i % W) + 0.5 - (V.nest.x - OX), Math.floor(i / W) + 0.5 - (V.nest.z - OZ)) < 17) lairCells.push(i);
    if (!dry[i] && shore[i] > 0 && shore[i] < 2.5) edgeCells.push(i);
  }
  /** What bit k is, all its lives. */
  const kindOf = (k) => (k < WISPS + LAIR_WISPS ? 'wisp' : k < WISPS + LAIR_WISPS + FLIES ? 'fly' : k % 3 === 0 && mireCells.length ? 'bubble' : 'mote');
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
    s.kind = kindOf(k);
    const cells = s.kind === 'bubble' ? mireCells : s.kind === 'fly' ? edgeCells : k >= WISPS && k < WISPS + LAIR_WISPS ? lairCells : openCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.kind === 'wisp' ? WATER + 0.8 + R() * 2.6 : s.kind === 'fly' ? WATER + 0.4 + R() * 2 : WATER + 0.05;
    s.vy = s.kind === 'wisp' || s.kind === 'fly' ? 0 : s.kind === 'bubble' ? 0.6 + R() * 0.8 : 0.15 + R() * 0.35;
    s.max = s.kind === 'wisp' ? 7 + R() * 6 : s.kind === 'fly' ? 5 + R() * 5 : s.kind === 'bubble' ? 0.8 + R() * 0.6 : 3 + R() * 4;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    const wisp = kindOf(k) === 'wisp';
    const fly = kindOf(k) === 'fly';
    col.set(wisp ? (k % 4 === 0 ? [1.0, 0.82, 0.4] : [0.45, 1.0, 0.8]) : fly ? [0.95, 1.0, 0.4] : k % 3 === 0 ? [0.5, 0.9, 0.4] : [0.55, 0.95, 0.85], k * 3);
    size[k] = wisp ? 0.45 + F() * 0.3 : fly ? 0.14 + F() * 0.06 : 0.06 + F() * 0.08;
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
    // What is drawn, except in the great roots and the ledges of the banks. There the drawn ground is low, and the game
    // is told the height of the column or the wall that stands there, so no shot flies through a root or over a bank.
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
      if (game?.sky) {
        // The light lifts as the hunter comes out of the narrow fen into the great cavern.
        const lz = at ? at.z - OZ : D;
        const k = Math.max(0, Math.min(1, (hz + V.hall.r + 8 - lz) / 12));
        const e = k * k * (3 - 2 * k);
        for (const f of ['near', 'far', 'hemi', 'sunI']) MOOD[f] = MOOD_FEN[f] + (MOOD_HALL[f] - MOOD_FEN[f]) * e;
        game.sky.denMood = MOOD;
      }
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side, as the root arches do.
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      if (at && game?.camera) {
        // So does an arch, or a rib of the vault, that stands between the camera and the hunter.
        stepAside(archSight, game.camera.position, at, 3.6);
        for (const v of vaultRibs) v.rib.visible = !v.line.some((p) => nearSight(p, game.camera.position, at, 3.4));
      }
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
        } else if (s.kind === 'fly') {
          // A firefly loops about one spot.
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.45 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase * 3) * 0.45 * dt;
          s.y += Math.sin(s.age * 2.3 + s.phase) * 0.3 * dt;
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
        // (A firefly blinks: lit for a moment, dark for longer.)
        life[k] = s.kind === 'wisp' ? fade * (0.55 + 0.45 * Math.sin(s.age * 3 + s.phase)) : s.kind === 'fly' ? fade * Math.max(0, Math.sin(s.age * 2.6 + s.phase)) ** 4 : s.kind === 'bubble' ? fade * 0.7 : fade * 0.4;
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
  // What the fen looks like inside, shown on the way up to it: two black seeps with lilies either side of the
  // path, clear of the way in, and foxfire glowing among the reeds' feet. Flat or ankle-high: nothing stops anyone.
  for (const [back, side, r, seed] of [[-3.4, -5.8, 1.7, 4], [-2.6, 6, 1.5, 5]]) {
    const p = at(back, side);
    const y = world.heightAt(p.x, p.z);
    put(buildMirePool(r, 900 + seed), p, seed, 1, { y: y + 0.04 });
    for (let k = 0; k < 2 && m.lily?.length; k++) {
      const a = k * 2.6 + seed;
      put(m.lily[(k + seed) % m.lily.length], { x: p.x + Math.cos(a) * r * 0.45, z: p.z + Math.sin(a) * r * 0.45 }, a, 1.1, { y: y + 0.1 });
    }
  }
  const fox = [buildFoxfire(1), buildFoxfire(2), buildFoxfire(3)];
  [[2.4, -4.2], [3.6, 4.4], [-1.2, -4.6], [-0.6, 4.8], [6.4, -3.2], [7, 3.4], [-4.6, -4.2]].forEach(([back, side], k) => put(fox[k % 3], at(back, side), k * 1.9, 1.1 + (k % 2) * 0.2));
}
