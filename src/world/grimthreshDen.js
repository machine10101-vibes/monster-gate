import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE, toonMaterial, patchHide } from '../engine/materials.js';
import { VoxelModel, hash3 } from '../engine/voxel.js';
import { greedyGeometry } from '../entities/beastKit.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { markGateDressing } from './gateClearing.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { GRIMTHRESH_DEN as V } from '../data/grimthreshDen.js';
import { GRIM as C } from '../data/grimthresh.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;

/**
 * The cellars' own light, the same at every hour: they are indoors, lit by lanterns and candles, so the way, the
 * hunter and the Strawlings read as well at midnight as at noon. Warm lamplight from above, the brown of the earth
 * thrown back from below, and a dark warm haze far off. Handed to the sky each frame the cellars are on screen.
 */
const MOOD = { fog: 0x1d130b, bg: 0x0e0906, near: 22, far: 84, sky: 0xffd9a6, ground: 0x6b4c2c, hemi: 0.78, sun: 0xffc98e, sunI: 0.5 };

/** Cellar earth, old stone and dead corn. */
const EARTH = { loam: 0x3a2c1e, loamLo: 0x261c12, stone: 0x6a645a, stoneLo: 0x4a4540, stoneHi: 0x8a8478 };
const CORN = { lo: 0x4a3c22, mid: 0x7e6a3a, hi: 0xa48c4e, pale: 0xc8b070, leaf: 0x94804a, leafLo: 0x5e4e2c, cob: 0xd0a040, cobLo: 0x8e6826 };
/** Flat tone ramps, dark to light: one tone in long runs, so a prop reads as wood or straw and its faces fold up. */
const CHAR_R = [0x0c0806, 0x16100c, C.char, 0x2a1f18, C.charHi];
const WOOD_R = [0x24180e, C.woodLo, C.wood, 0x70502e, C.woodHi];
const STRAW_R = [0x6e4e16, 0x9a7426, C.straw, C.strawMid, C.strawHi, C.strawPale];
const STONE_R = [0x36322e, EARTH.stoneLo, 0x5a554c, EARTH.stone, EARTH.stoneHi];
const SACK_R = [0x3e3020, C.sackLo, 0x74603f, C.sack, 0x9e8760, C.sackHi];
const IRON_R = [0x1e1c1c, C.ironLo, C.iron, C.ironMid, C.ironHi];
const BARN_RED = [0x3a1612, 0x53201a, 0x6a2a20, 0x7e3626];
const ramp = (pal, lvl) => pal[Math.max(0, Math.min(pal.length - 1, Math.round(lvl)))];
/** J(c): a colour as it is. Kept so old props read the same; the speckle it used to add is gone. */
const J = (c) => c;

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The cellars' floor plan: open ground (the way down, its threshing floors, the harvest hall and the entry hall),
 * with the charred posts standing in the hall and the effigy pit before the altar left closed. Pure, so tests can
 * check it.
 */
export function planGrimthreshDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const floor = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const px = V.pit.x - OX;
  const pz = V.pit.z - OZ;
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
      for (const [fx, fz, fr] of V.hollows) {
        const d = Math.hypot(cx - fx, cz - fz);
        if (d < fr + n * 0.9) isOpen = true;
        if (d < fr - 2.2) floor[i] = 1;
      }
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [qx, qz, qr] of V.posts) if (Math.hypot(cx - qx, cz - qz) < qr) isOpen = false;
      if (Math.hypot(cx - px, cz - pz) < V.pit.r) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        floor[i] = 0;
      }
    }
  }
  return { open, hall, floor };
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
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * (i / n)));

/** Charred oak: black and split along the grain, the odd crack still glowing deep orange. */
function charred(x, y, z, seed = 1, glowing = 0.012) {
  const r = hash3(x, y, z, seed);
  if (r < glowing) return { c: r < glowing * 0.4 ? C.flame : C.ember, g: true };
  if (hash3(x, y >> 4, z, seed + 1) < 0.14) return CHAR_R[0];
  return ramp(CHAR_R, 2.2 + (hash3(x >> 1, y >> 3, z >> 1, seed + 2) - 0.5) * 3.4);
}
/** Old oak, smoke-darkened but sound. */
function oak(x, y, z, seed = 1) {
  if (hash3(x, y >> 4, z, seed) < 0.14) return WOOD_R[0];
  return ramp(WOOD_R, 2.2 + (hash3(x >> 1, y >> 3, z >> 1, seed + 1) - 0.5) * 3.2);
}
/** Straw for bales and sheaves: `a` across the stalks, `b` along them; each stalk one tone for a long run. */
function strawCol(a, b, seed = 1) {
  return ramp(STRAW_R, 0.7 + hash3(Math.floor(a), Math.floor(b / 6), 0, seed) * 4.5);
}
/** The parts of a voxel prop, greedy-meshed: flat runs of one tone cost two triangles. */
function bundle(entries) {
  const parts = [];
  for (const [m, size, ox, oy, oz] of entries) {
    const g = greedyGeometry(m, size, ox, oy, oz);
    for (const kind of ['solid', 'glow']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

/** An iron candle lantern hanging from (x, y, z): a cap, four glowing panes between black corner bars, a base. */
function lanternAt(M, x, y, z) {
  for (let k = 0; k < 3; k++) M.set(x, y - k, z, C.ironLo);
  M.box(x - 1, y - 4, z - 1, x + 2, y - 3, z + 2, C.ironLo);
  M.box(x - 2, y - 5, z - 2, x + 3, y - 4, z + 3, C.iron);
  for (let yy = y - 10; yy < y - 5; yy++)
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const ex = Math.abs(dx) === 2;
        const ez = Math.abs(dz) === 2;
        if (ex && ez) M.set(x + dx, yy, z + dz, C.ironLo);
        else if (ex || ez) M.set(x + dx, yy, z + dz, yy === y - 8 || yy === y - 7 ? C.flameCore : yy === y - 10 ? C.flame : C.flameHi, true);
      }
  M.box(x - 2, y - 11, z - 2, x + 3, y - 10, z + 3, C.iron);
}

/** A gourd sitting at (x, y, z); `carved` cuts a lit grinning face in its +z side. */
function gourdAt(M, x, y, z, r, pal, carved = false) {
  M.ellipsoid(x, y + r * 0.8, z, r, r * 0.8, r, (xx, yy, zz) => {
    const dx = xx + 0.5 - x;
    const dy = yy + 0.5 - (y + r * 0.8);
    const dz = zz + 0.5 - z;
    if (carved && dz > r * 0.45) {
      const eye = Math.abs(Math.abs(dx) - r * 0.38) < r * 0.2 && dy > r * 0.02 && dy < r * 0.34;
      const mouth = Math.abs(dx) < r * 0.62 && dy < -r * 0.14 + (dx / r) ** 2 * r * 0.5 && dy > -r * 0.46 + (dx / r) ** 2 * r * 0.5 && !(Math.abs(Math.abs(dx) - r * 0.26) < 0.6 && dy > -r * 0.3);
      if (eye || mouth) return null;
    }
    if (Math.cos(Math.atan2(dz, dx) * 6) > 0.72) return pal[0];
    return dy > r * 0.3 ? pal[2] : pal[1];
  });
  if (carved) {
    // The candle inside: glow fills the hollow behind the cuts.
    M.ellipsoid(x, y + r * 0.8, z, r - 1.2, r * 0.8 - 1.2, r - 1.2, (xx, yy) => (yy > y + r * 0.8 ? C.flame : C.flameHi), true);
  }
  for (let k = 0; k < 2; k++) M.set(x, y + Math.round(r * 1.6) + k, z - (k ? 1 : 0), C.stalk);
}
const G_ORANGE = [C.gourdLo, C.gourd, C.gourdHi];
const G_PALE = [0xa89868, 0xd8c890, 0xf0e4b0];
const G_GREEN = [0x3e5226, 0x5e7a3a, 0x86a050];

/** A plump grain sack standing at (x, y, z), tied at the neck. */
function sackAt(M, x, y, z, r, seed, lying = false) {
  const rx = lying ? r * 1.5 : r;
  const ry = lying ? r * 0.75 : r * 1.25;
  M.ellipsoid(x, y + ry, z, rx, ry, r * 0.9, (xx, yy, zz) => {
    if (!lying && Math.abs(xx + 0.5 - x) < 0.6 && zz > z) return SACK_R[1];
    return ramp(SACK_R, 2.6 + (yy - y - ry) / ry * 1.4 + (hash3(xx >> 1, yy >> 1, zz >> 1, seed) - 0.5) * 1.6);
  });
  if (lying) {
    M.box(Math.round(x + rx) - 1, Math.round(y + ry) - 1, Math.round(z) - 1, Math.round(x + rx) + 1, Math.round(y + ry) + 1, Math.round(z) + 1, C.twine);
    return;
  }
  const ty = Math.round(y + ry * 2) - 1;
  M.box(Math.round(x) - 1, ty, Math.round(z) - 1, Math.round(x) + 1, ty + 1, Math.round(z) + 1, C.twine);
  M.box(Math.round(x) - 2, ty + 1, Math.round(z) - 1, Math.round(x) + 2, ty + 3, Math.round(z) + 1, (xx, yy, zz) => ramp(SACK_R, 3 + ((xx + zz) & 1) * 2));
}

/** One drying sheaf hung head-down on twine: a tied bundle of stalks with the grain heads drooping below. */
function hungSheaf(M, x, y, z, len, seed) {
  for (let k = 0; k < len; k++) M.set(x, y - k, z, k % 2 ? C.twine : C.twineLo);
  const top = y - len;
  for (let k = 0; k < 9; k++) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const flare = k > 4 ? 1 : 0;
        if (Math.abs(dx) + Math.abs(dz) > 1 + flare) continue;
        M.set(x + dx * (1 + (k > 6 ? 1 : 0)), top - k, z + dz * (1 + (k > 6 ? 1 : 0)), k === 2 ? C.twine : k > 5 ? (hash3(dx, k, dz, seed) > 0.5 ? C.grainHi : C.grain) : strawCol(dx + k, k, seed));
      }
  }
}

/* ------------------------------- voxel props ------------------------------- */

/**
 * A granary frame across the way down: two charred oak posts with knee braces and a heavy crossbeam, hung with
 * sheaves set to dry head-down and, on some, a corn dolly and a candle lantern; a crow or two on the beam.
 */
function buildTimberArch(seed) {
  const L = 72;
  const H = 60;
  const T = 12;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  // The posts: square, scorched black on the side the fire came from.
  for (const px of [6, L - 7]) {
    for (let y = 0; y < H - 5; y++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const v = charred(px + dx, y, zc + dz, 800 + seed, 0.008);
          if (dx * (px < L / 2 ? 1 : -1) > 0 && hash3(px + dx, y >> 2, dz, 801) > 0.5) M.set(px + dx, y, zc + dz, oak(px + dx, y, zc + dz, 802));
          else if (typeof v === 'object') M.set(px + dx, y, zc + dz, v.c, v.g);
          else M.set(px + dx, y, zc + dz, v);
        }
    // An iron strap and a peg.
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) === 3 || Math.abs(dz) === 3) M.set(px + dx, 20, zc + dz, J(C.rust, dx, 20, dz, 803));
  }
  // The crossbeam, sagging a little, and the knee braces.
  for (let x = 2; x < L - 2; x++) {
    const sag = Math.round(Math.sin(((x - 2) / (L - 4)) * Math.PI) * 1.4);
    for (let y = H - 9 - sag; y < H - 3 - sag; y++)
      for (let dz = -2; dz <= 2; dz++) {
        const v = charred(x, y, zc + dz, 804 + seed, 0.006);
        if (typeof v === 'object') M.set(x, y, zc + dz, v.c, v.g);
        else M.set(x, y, zc + dz, v);
      }
  }
  // Seen from above (the game's camera) the beam is its top: weathered oak under a ridge of thatch, bound with
  // twine every few hands, so it reads as a frame's cap and not a black slab.
  for (let x = 1; x < L - 1; x++) {
    const sag = Math.round(Math.sin(((x - 2) / (L - 4)) * Math.PI) * 1.4);
    const y = H - 3 - sag;
    for (let dz = -3; dz <= 3; dz++) {
      const bind = x % 12 === 6;
      M.set(x, y, zc + dz, bind ? C.twine : Math.abs(dz) === 3 ? STRAW_R[1] : STRAW_R[2 + ((hash3(x >> 2, dz, seed, 809) * 2.99) | 0)]);
      if (Math.abs(dz) < 2) M.set(x, y + 1, zc + dz, bind ? C.twineHi : STRAW_R[3 + ((hash3(x >> 2, dz, seed, 810) * 2.99) | 0)]);
    }
  }
  for (const [ax, bx] of [[8, 20], [L - 9, L - 21]]) tubeM(M, line([ax, H - 24, zc], [bx, H - 9, zc], 30), 1.6, (t, d, x, y, z) => oak(x, y, z, 805));
  // Sheaves drying head-down along the beam.
  const n = 5 + (seed % 2);
  for (let k = 0; k < n; k++) {
    const x = 14 + Math.round((k / (n - 1)) * (L - 28));
    hungSheaf(M, x, H - 10, zc + ((k % 2) * 2 - 1), 3 + Math.round(hash3(k, seed, 1, 806) * 6), seed * 10 + k);
  }
  // A candle lantern hangs from the middle of every frame; on some a corn dolly hangs beside it.
  const mx = Math.round(L / 2);
  lanternAt(M, mx, H - 10, zc);
  if (seed % 2) {
    const dxo = mx + 9;
    for (let k = 0; k < 5; k++) M.set(dxo, H - 10 - k, zc, C.twine);
    for (let y = -10; y <= 0; y++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const w = y > -3 ? 1.3 : y > -6 ? 2 : 2.5 - (y + 10) * 0.1;
          if (Math.hypot(dx, dz) > w) continue;
          M.set(dxo + dx, H - 16 + y, zc + dz, y === -3 || y === -6 ? C.twine : strawCol(dx + dz, y, 807));
        }
  }
  // A sickle and a flail hung on pegs on the posts.
  for (let k = 0; k < 7; k++) M.set(10, 30 - k, zc + 3, k < 2 ? C.twine : WOOD_R[3]);
  for (let k = 0; k < 9; k++) {
    const a2 = (k / 8) * Math.PI;
    M.set(10 + Math.round(Math.sin(a2) * 4), 23 - Math.round((1 - Math.cos(a2)) * 3.5), zc + 3, k > 5 ? C.edge : C.ironMid);
  }
  for (let k = 0; k < 12; k++) M.set(L - 11, 32 - k, zc + 3, k === 0 ? C.twine : WOOD_R[4]);
  for (let k = 0; k < 3; k++) M.set(L - 11 + (k === 1 ? 1 : 0), 20 - k, zc + 3, C.twine);
  for (let k = 0; k < 7; k++) M.set(L - 10, 17 - k, zc + 3, WOOD_R[2]);
  // A crow on the beam.
  const cx = 10 + Math.round(hash3(seed, 2, 3, 808) * (L - 20));
  crowAt(M, cx, H - 1 - Math.round(Math.sin(((cx - 2) / (L - 4)) * Math.PI) * 1.4), zc, seed);
  return bundle([[M, 0.16, L / 2, 0, T / 2]]);
}

/** A small perched crow in a prop: body, head, beak, a glinting eye. */
function crowAt(M, x, y, z, seed, dir = 1) {
  M.box(x - 1, y, z - 2, x + 2, y + 3, z + 2, (xx, yy, zz) => (hash3(xx, yy, zz, seed) > 0.75 ? C.crowHi : C.crow));
  M.box(x - 1, y + 2, z + 2 * dir, x + 2, y + 4, z + 2 * dir + 1, C.crow);
  M.set(x, y + 3, z + 3 * dir, C.beak);
  M.set(x, y + 3, z + 4 * dir, C.beak);
  M.set(x - 1, y + 3, z + 2 * dir, C.crowEye, true);
  M.box(x, y, z - 4 * dir, x + 1, y + 2, z - 2 * dir, C.crowLo);
}

/** A crow for the loft's beams, seen from above: a sheen down its back, pale wing bars, a bone beak, an ember eye. */
function buildLoftCrow(seed) {
  const M = new VoxelModel(9, 7, 14);
  const x = 4;
  const z = 7;
  M.box(x - 1, 1, z - 2, x + 2, 4, z + 3, (xx, yy, zz) => (yy === 3 ? (xx === x ? C.crowSheen : (zz + seed) % 2 ? C.crowHi : C.crow) : C.crowLo));
  // Folded wings, a pale bar across each.
  for (const sx of [x - 2, x + 2]) M.box(sx, 1, z - 3, sx + 1, 3, z + 2, (xx, yy, zz) => (zz === z - 1 ? 0x6a6a8a : yy === 2 ? C.crowHi : C.crow));
  M.box(x - 1, 3, z + 3, x + 2, 5, z + 5, (xx, yy) => (yy === 4 ? C.crowHi : C.crow));
  M.set(x, 4, z + 5, 0xd8c8a0);
  M.set(x, 3, z + 6, 0xb09a70);
  M.set(x - 1, 4, z + 4, C.crowEye, true);
  M.set(x + 1, 4, z + 4, C.crowEye, true);
  // A fanned tail and two feet.
  M.box(x - 1, 1, z - 5, x + 2, 2, z - 2, (xx, yy, zz) => ((xx + zz) & 1 ? C.crowLo : C.crow));
  M.set(x - 1, 0, z, C.beak);
  M.set(x + 1, 0, z, C.beak);
  return bundle([[M, 0.085, 4.5, 0, 7]]);
}

/**
 * Dead corn, higher than a man. Odd seeds are a shock: the stalks cut and stood together, fat at the foot, bound
 * with twine and flaring into their tassels. Even seeds are a stand still rooted: a tight clump of thick stalks.
 * Cut in big voxels (a hand and a half), every stalk one tone for its whole length and every leaf a broad flat
 * blade, so a clump reads as a full bundle up close and from the game's camera, and costs a third of the old lace.
 */
function buildCornClump(seed) {
  const L = 20;
  const H = 27;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  const STALK = [CORN.mid, CORN.hi, 0x8c7848, CORN.leaf];
  /** A broad blade from (x, y, z) out along angle `a`: it rises a little, then folds over and hangs. */
  const blade = (x, y, z, a, len, tone) => {
    const px = -Math.sin(a);
    const pz = Math.cos(a);
    for (let s = 0; s <= len * 2; s++) {
      const t = s / (len * 2);
      const bx = x + Math.cos(a) * t * len;
      const bz = z + Math.sin(a) * t * len;
      const by = Math.round(y + Math.sin(t * Math.PI * 0.9) * 1.6 - t * t * len * 0.8);
      if (by < 0) break;
      for (let w = 0; w <= 1; w++) M.set(bx + px * w, by, bz + pz * w, t > 0.8 ? CORN.leafLo : w ? tone : CORN.pale);
    }
  };
  const cob = (x, y, z) => {
    for (let k = 0; k < 4; k++) for (let dx = 0; dx < 2; dx++) M.set(x + dx, y - k, z, k === 0 ? CORN.leafLo : (k + dx) % 2 ? CORN.cob : CORN.cobLo);
    M.set(x, y - 1, z + 1, CORN.leaf);
    M.set(x + 1, y - 2, z + 1, CORN.leaf);
  };
  if (seed % 2) {
    const tie = 13 + (seed % 3);
    const top = 23 + ((seed >> 1) % 2) * 2;
    const lean = (hash3(seed, 1, 1, 811) - 0.5) * 0.1;
    // Stepped, like a turned post: the same girth for three rows at a time.
    const rad = (y) => {
      const yy = Math.floor(y / 3) * 3 + 1;
      return Math.round((yy < tie ? 5.2 - (yy / tie) * 2.6 : 2.6 + ((yy - tie) / (top - tie)) * 2) * 2) / 2;
    };
    for (let y = 0; y < top; y++) {
      const r = Math.abs(y - tie) <= 1 ? 2.4 : rad(y);
      const ox = c + Math.round(lean * y);
      for (let z = Math.floor(c - r - 1); z <= c + r + 1; z++)
        for (let x = Math.floor(ox - r - 1); x <= ox + r + 1; x++) {
          const dx = x + 0.5 - ox;
          const dz = z + 0.5 - c;
          if (Math.hypot(dx, dz) > r) continue;
          const turn = (Math.atan2(dz, dx) + Math.PI) * 2.2 + seed;
          const stalk = Math.floor(turn);
          let col;
          if (Math.abs(y - tie) <= 1) col = y === tie ? C.twine : C.twineLo;
          else if (y >= top - 4) {
            // The tassels: every stalk ends at its own height.
            if (hash3(stalk, 1, seed, 813) * 4 < y - (top - 4)) continue;
            col = y >= top - 2 ? CORN.pale : STALK[1];
          } else if (y % 7 === 3) col = CORN.lo;
          else col = STALK[(hash3(stalk, 0, seed, 812) * 3.99) | 0];
          M.set(x, y, z, col);
        }
    }
    // Leaves hanging off the bundle, and off the flare above the tie.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + seed * 0.7;
      const y0 = k % 3 === 2 ? tie + 3 + (k % 2) * 2 : 5 + Math.round(hash3(k, seed, 3, 814) * 5);
      const r = rad(y0) - 0.5;
      blade(c + Math.round(lean * y0) + Math.cos(a) * r, y0, c + Math.sin(a) * r, a, 4 + (k % 2), STALK[(k + 1) % 4]);
    }
    cob(Math.round(c + rad(tie - 3)), tie - 2, Math.round(c));
  } else {
    const n = 5 + (seed % 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + seed;
      const r = k === 0 ? 0 : 2 + hash3(k, seed, 2, 812) * 2;
      const bx = Math.round(c + Math.cos(a) * r);
      const bz = Math.round(c + Math.sin(a) * r);
      const h = 17 + Math.round(hash3(k, seed, 3, 813) * 6);
      const tone = STALK[(hash3(k, seed, 7, 816) * 3.99) | 0];
      // Straight for most of its height, then one kink outward.
      const kink = 9 + (k % 3) * 3;
      for (let y = 0; y < h; y++) {
        const x = bx + (k && y > kink ? Math.round(Math.cos(a)) : 0);
        const z = bz + (k && y > kink ? Math.round(Math.sin(a)) : 0);
        const node = y % 7 === 3;
        for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) M.set(x + dx, y, z + dz, node ? CORN.lo : tone);
        // A leaf from every node, turned outward from the clump.
        if (node && y > 4 && y < h - 2) blade(x + 0.5, y, z + 0.5, a + (((y / 7) | 0) % 3 - 1) * 1.1, 4 + ((k + y) % 2), tone);
      }
      // The tassel: a plume, not a twig.
      const tx = bx + (k ? Math.round(Math.cos(a)) : 0);
      const tz = bz + (k ? Math.round(Math.sin(a)) : 0);
      M.box(tx - 1, h, tz, tx + 3, h + 1, tz + 2, CORN.hi);
      M.box(tx, h, tz - 1, tx + 2, h + 1, tz + 3, CORN.hi);
      M.box(tx, h + 1, tz, tx + 2, h + 3, tz + 2, CORN.pale);
      if (hash3(k, seed, 6, 819) > 0.5) cob(bx + 2, Math.round(h * 0.55), bz);
    }
  }
  // Husks and broken stalks trodden flat round the foot.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + seed * 1.3;
    const r0 = 4 + hash3(k, seed, 8, 817) * 2;
    for (let q = 0; q < 4; q++) {
      const x = c + Math.cos(a) * (r0 + q);
      const z = c + Math.sin(a) * (r0 + q);
      if (!M.has(x, 0, z)) M.set(x, 0, z, k % 2 ? CORN.leaf : CORN.mid);
    }
  }
  return bundle([[M, 0.2, c, 0, c]]);
}

/** One hay bale in a prop, lying along x: packed stalks end to end, rounded edges, two turns of twine. */
function baleAt(M, x0, y0, z0, w, h, d, s) {
  M.box(x0, y0, z0, x0 + w, y0 + h, z0 + d, (x, y, z) => {
    const ey = Math.min(y - y0, y0 + h - 1 - y);
    const ez = Math.min(z - z0, z0 + d - 1 - z);
    if (ey === 0 && ez === 0) return null;
    const bx = x - x0;
    if (bx === 3 || bx === w - 4) return C.twine;
    if (bx === 2 || bx === w - 3) return STRAW_R[0];
    if (x === x0 || x === x0 + w - 1) return STRAW_R[1 + ((hash3(y, z, 0, s) * 3) | 0)];
    return ramp(STRAW_R, 0.9 + hash3(y, z, Math.floor((x + hash3(y, z, 1, s) * 8) / 8), s) * 3.6 + (y === y0 + h - 1 ? 1 : 0));
  });
}
/** A round bale lying on its side along z: stalks wound round it, the coil showing on its ends. */
function roundBaleAt(M, cx, cy, cz, r, len, s) {
  for (let z = cz; z < cz + len; z++)
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d > r) continue;
        const end = z === cz || z === cz + len - 1;
        const band = z === cz + 2 || z === cz + len - 3;
        let c;
        if (end) c = Math.floor(d) % 2 ? STRAW_R[1] : STRAW_R[3];
        else if (band) c = C.twine;
        else c = ramp(STRAW_R, 1 + hash3(Math.floor(Math.atan2(y + 0.5 - cy, x + 0.5 - cx) * 5), Math.floor(z / 5), 0, s) * 3.4 + (y > cy + r * 0.5 ? 0.8 : 0));
        M.set(x, y, z, c);
      }
}
/** Loose straw trodden about the foot of a prop. */
function strewAt(M, L, T, seed, n = 40) {
  for (let k = 0; k < n; k++) {
    const x = Math.floor(hash3(k, seed, 1, 821) * (L - 3));
    const z = Math.floor(hash3(k, seed, 2, 822) * (T - 3));
    const c = STRAW_R[2 + ((hash3(k, 3, seed, 823) * 3) | 0)];
    const along = hash3(k, 4, seed, 824) > 0.5;
    for (let q = 0; q < 3; q++) if (!M.has(x + (along ? q : 0), 0, z + (along ? 0 : q))) M.set(x + (along ? q : 0), 0, z + (along ? 0 : q), c);
  }
}

/** Hay bales stacked two or three high, twine round each, a round bale leaned on some, loose straw at the foot. */
function buildBaleStack(seed) {
  const L = 44;
  const H = 26;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  baleAt(M, 2, 0, 3, 13, 8, 16, seed);
  baleAt(M, 15, 0, 2, 13, 8, 16, seed + 1);
  baleAt(M, 28, 0, 4, 13, 8, 15, seed + 2);
  baleAt(M, 8, 8, 3, 13, 8, 16, seed + 3);
  if (seed % 2) baleAt(M, 22, 8, 4, 13, 8, 15, seed + 4);
  else roundBaleAt(M, 28, 13.5, 5, 5.5, 12, seed + 6);
  if (seed % 3 === 0) baleAt(M, 14, 16, 4, 13, 8, 15, seed + 5);
  // A pitchfork stuck in the top bale.
  if (seed % 3 === 1) {
    for (let k = 0; k < 14; k++) M.set(13, 12 + k, 10 - Math.round(k * 0.3), WOOD_R[3]);
    for (const dx of [-1, 0, 1]) for (let k = 0; k < 4; k++) M.set(13 + dx, 12 - k + (dx ? 0 : 1), 10, k === 3 ? C.ironHi : C.ironMid);
  }
  strewAt(M, L, T, seed, 46);
  return bundle([[M, 0.15, L / 2, 0, T / 2]]);
}

/**
 * The tithe cart: two tall spoked wheels, a plank bed between stake sides, its shafts down on the ground, loaded
 * with the tenth of the harvest (sheaves, sacks and gourds) that was never carried off; a lantern on its front post.
 */
function buildTitheCart(seed) {
  const L = 44;
  const H = 34;
  const T = 26;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const ax = 15;
  const ay = 7;
  // The bed, tipped a little forward onto its shafts.
  const bedY = (x) => 9 - Math.round((x - ax) * 0.12);
  for (let x = 4; x < 28; x++) {
    const by = bedY(x);
    for (let z = zc - 6; z <= zc + 6; z++) {
      M.set(x, by, z, WOOD_R[1 + (((z + 30) >> 1) % 3)]);
      if (Math.abs(z - zc) === 4 || x % 8 === 0) M.set(x, by - 1, z, WOOD_R[0]);
    }
    // The sides: a rail on stakes.
    for (const sz of [zc - 6, zc + 6]) {
      M.set(x, by + 5, sz, WOOD_R[3]);
      M.set(x, by + 2, sz, WOOD_R[2]);
      if (x % 5 === 4) for (let y = 1; y <= 6; y++) M.set(x, by + y, sz, WOOD_R[y === 6 ? 4 : 2]);
    }
  }
  for (let z = zc - 6; z <= zc + 6; z++) for (let y = 1; y <= 4; y++) M.set(4, bedY(4) + y, z, WOOD_R[1 + (y & 1)]);
  // The wheels: an iron tyre on a wooden rim, eight spokes and a hub.
  for (const wz of [zc - 8, zc + 8]) {
    for (let y = 0; y <= 14; y++)
      for (let x = ax - 7; x <= ax + 7; x++) {
        const d = Math.hypot(x + 0.5 - ax - 0.5, y + 0.5 - ay - 0.5);
        const a = Math.atan2(y - ay, x - ax);
        if (d > 7.2) continue;
        if (d > 6.2) M.set(x, y, wz, IRON_R[1 + ((Math.floor(a * 3) & 1))]);
        else if (d > 5) M.set(x, y, wz, WOOD_R[2 + (Math.floor(a * 2.5) & 1)]);
        else if (d < 1.8) M.set(x, y, wz, d < 1 ? IRON_R[3] : WOOD_R[1]);
        else if (Math.abs(((a / (Math.PI * 2)) * 8 + 80) % 1 - 0.5) > 0.38) M.set(x, y, wz, WOOD_R[3]);
      }
    M.set(ax, ay, wz + (wz < zc ? -1 : 1), IRON_R[2]);
  }
  for (let z = zc - 7; z <= zc + 7; z++) M.set(ax, ay, z, WOOD_R[1]);
  // The shafts, their ends on the ground.
  for (let x = 28; x < L - 1; x++) for (const sz of [zc - 4, zc + 4]) {
    const y = Math.max(0, Math.round(bedY(27) - (x - 27) * 0.42));
    M.set(x, y, sz, WOOD_R[3]);
    M.set(x, Math.max(0, y - 1), sz, WOOD_R[1]);
  }
  // The load.
  const top = bedY(12) + 1;
  for (let k = 0; k < 5; k++) {
    const z = zc - 4 + k * 2;
    tubeM(M, line([6, top + 1 + (k & 1) * 2, z], [20, top + 3 + (k & 1) * 2, z + (k % 3) - 1], 18), 1.6, (t, d, x, y, zz) => (t > 0.76 ? (hash3(x, y, zz, 831) > 0.5 ? C.grainHi : C.grain) : Math.abs(t - 0.4) < 0.05 ? C.twine : strawCol(y + zz, x, 833 + k)));
  }
  sackAt(M, 23, bedY(23) + 1, zc - 2.5, 3, seed + 1);
  sackAt(M, 23.5, bedY(23) + 1, zc + 3, 2.8, seed + 2);
  gourdAt(M, 9, top + 5, zc + 1, 3, seed % 2 ? G_ORANGE : G_PALE);
  if (seed % 2) gourdAt(M, 16, top + 6, zc - 2, 2.4, G_GREEN);
  // A lantern on a hooked post at the front.
  for (let y = 0; y < 15; y++) M.set(28, bedY(27) + y, zc + 6, y > 12 ? IRON_R[1] : WOOD_R[2]);
  for (let k = 0; k < 4; k++) M.set(28, bedY(27) + 15, zc + 6 + k, IRON_R[1]);
  lanternAt(M, 28, bedY(27) + 15, zc + 9);
  strewAt(M, L, T, seed + 9, 30);
  return bundle([[M, 0.15, 20, 0, T / 2]]);
}

/** Grain sacks heaped against the wall, one slumped over and split, its grain run out on the floor. */
function buildSacks(seed) {
  const L = 32;
  const H = 22;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  sackAt(M, 8, 0, 8, 4, seed);
  sackAt(M, 17, 0, 7, 4.4, seed + 1);
  sackAt(M, 12, 0, 15, 3.8, seed + 2);
  sackAt(M, 12.5, 8, 9, 3.6, seed + 3, true);
  if (seed % 2) sackAt(M, 24, 0, 13, 3.6, seed + 4, true);
  // Spilled grain.
  for (let z = 0; z < T; z++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot(x - 23, (z - 6) * 1.2);
      if (d < 5.5 && !M.has(x, 0, z)) {
        M.set(x, 0, z, hash3(x, 0, z, 835) > 0.5 ? C.grain : C.grainHi);
        if (d < 2.6) M.set(x, 1, z, C.grainHi);
      }
    }
  if (seed % 3 === 0) gourdAt(M, 26, 0, 16, 2.6, G_ORANGE);
  return bundle([[M, 0.15, L / 2, 0, T / 2]]);
}

/** Gourds heaped for the harvest feast: the biggest carved into a grinning lantern with a candle in it. */
function buildGourds(seed) {
  const L = 26;
  const H = 18;
  const M = new VoxelModel(L, H, L);
  gourdAt(M, 12, 0, 13, 5.2, G_ORANGE, true);
  gourdAt(M, 5, 0, 8, 3, seed % 2 ? G_PALE : G_GREEN);
  gourdAt(M, 20, 0, 9, 3.4, seed % 2 ? G_GREEN : G_ORANGE, seed % 3 === 0);
  if (seed % 2) gourdAt(M, 16, 0, 4, 2.4, G_PALE);
  // Ears of corn and a wheat sheaf laid beside them.
  for (let k = 0; k < 5; k++) M.box(3 + k * 2, 0, 17 + (k & 1), 4 + k * 2, 1, 21 + (k & 1), k & 1 ? CORN.cob : CORN.cobLo);
  strewAt(M, L, L, seed + 3, 16);
  return bundle([[M, 0.14, L / 2, 0, L / 2]]);
}

/** A lantern post: a crooked pole with an iron bracket and a candle lantern, a crow on top, a gourd at its foot. */
function buildLanternPost(seed) {
  const L = 22;
  const H = 40;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  tubeM(M, bezier([c, 0, c], [c - 1 + (seed % 3), 16, c], [c, H - 8, c], 40), 1.3, (t, d, x, y, z) => oak(x, y, z, 851));
  for (let k = 0; k < 7; k++) M.set(c + k, H - 9, c, k === 6 ? C.ironLo : C.iron);
  for (let k = 1; k < 4; k++) M.set(c + k, H - 9 - k, c, C.ironLo);
  lanternAt(M, c + 6, H - 10, c);
  if (seed % 2) crowAt(M, c - 1, H - 7, c, seed);
  M.box(c - 2, 0, c - 2, c + 3, 2, c + 3, (x, y, z) => STONE_R[1 + ((x + z + y) % 3)]);
  gourdAt(M, c - 5, 0, c + 4, 2.6, seed % 2 ? G_ORANGE : G_PALE);
  // A twist of wheat tied to the pole.
  for (let k = 0; k < 6; k++) M.set(c - 1 - (k > 3 ? 1 : 0), 18 + k, c + 1, k === 1 ? C.twine : k > 3 ? C.grainHi : C.straw);
  return bundle([[M, 0.15, c, 0, c]]);
}

/** A tool rack: a rail on two posts with the harvest tools leaned and hung on it (scythe, hay rake, pitchfork, flail). */
function buildToolRack(seed) {
  const L = 36;
  const H = 34;
  const T = 16;
  const M = new VoxelModel(L, H, T);
  const zr = 4;
  for (const px of [3, L - 4]) for (let y = 0; y < 22; y++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) M.set(px + dx, y, zr + dz, oak(px + dx, y, zr + dz, 853));
  for (let x = 1; x < L - 1; x++) for (let dy = 0; dy < 2; dy++) M.set(x, 19 + dy, zr + 2, WOOD_R[3 - dy]);
  const lean = (x, len) => line([x, 0, zr + 9], [x, len, zr + 3 - (len - 20) * 0.3], len * 2);
  // A scythe: its long snath, and the blade curving out from the top.
  for (const [x, y, z] of lean(8, 30)) M.set(x, y, z, WOOD_R[3]);
  for (let k = 0; k < 12; k++) {
    const t = k / 11;
    for (let w = 0; w < 3 - Math.round(t * 2); w++) M.set(8 + k, 30 - Math.round(t * t * 6) - w, zr + 1, w === 2 - Math.round(t * 2) || k === 11 ? C.edge : k % 3 ? C.rust : C.ironMid);
  }
  // A hay rake, head up.
  for (const [x, y, z] of lean(16, 27)) M.set(x, y, z, WOOD_R[4]);
  for (let dx = -4; dx <= 4; dx++) {
    M.set(16 + dx, 27, zr + 1, WOOD_R[2]);
    if (dx % 2 === 0) for (let k = 1; k < 4; k++) M.set(16 + dx, 27 + k, zr + 1, WOOD_R[3]);
  }
  // A pitchfork.
  for (const [x, y, z] of lean(23, 25)) M.set(x, y, z, WOOD_R[2]);
  for (const dx of [-2, 0, 2]) for (let k = 0; k < 6; k++) M.set(23 + dx, 25 + k - (dx ? 0 : -1), zr + 1, k > 4 ? C.ironHi : C.ironMid);
  for (let dx = -2; dx <= 2; dx++) M.set(23 + dx, 25, zr + 1, C.iron);
  // A flail hung over the rail, and a coil of rope.
  for (let k = 0; k < 12; k++) M.set(29, 20 - k, zr + 3, WOOD_R[3]);
  for (let k = 0; k < 3; k++) M.set(29 + (k === 1 ? 1 : 0), 21 + (k === 1 ? 1 : 0), zr + 1 + k, C.twine);
  for (let k = 0; k < 8; k++) M.set(30, 19 - k, zr + 1, WOOD_R[1]);
  for (let a = 0; a < 6.3; a += 0.3) M.set(Math.round(12 + Math.cos(a) * 2.4), Math.round(15 + Math.sin(a) * 2.6), zr + 3, a % 0.6 < 0.3 ? C.twine : C.twineLo);
  // A wooden bucket of grain at the foot.
  M.box(28, 0, zr + 8, 33, 5, zr + 13, (x, y, z) => {
    const edge = x === 28 || x === 32 || z === zr + 8 || z === zr + 12;
    if (!edge) return y === 3 ? C.grain : y < 3 ? WOOD_R[1] : null;
    return y === 1 || y === 3 ? IRON_R[2] : WOOD_R[2 + ((x + z) & 1)];
  });
  void seed;
  return bundle([[M, 0.15, L / 2, 0, zr + 1]]);
}

/** A stook: sheaves of grain leaned together heads-up, tied round the middle. */
function buildStook(seed) {
  const L = 22;
  const H = 26;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  const n = 6 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + seed;
    const base = [c + Math.cos(a) * 6, 0, c + Math.sin(a) * 6];
    const tip = [c + Math.cos(a) * 1.5, 22, c + Math.sin(a) * 1.5];
    tubeM(M, line(base, tip, 26), (t) => 2.2 - t * 0.4, (t, d, x, y, z) => (Math.abs(t - 0.45) < 0.04 ? C.twine : t > 0.78 ? (hash3(x, y, z, 831) > 0.5 ? C.grainHi : C.grain) : strawCol(x + z, y, 832)));
    // Grain heads nodding out over the top.
    for (let s = 0; s < 4; s++) M.set(tip[0] + Math.cos(a) * (s + 1), tip[1] + 2 - s * 0.6, tip[2] + Math.sin(a) * (s + 1), s > 1 ? C.grainHi : C.grain);
  }
  return bundle([[M, 0.15, c, 0, c]]);
}

/** Harvest candles: thick tallow stubs on an upturned crate, wax run down its sides, every one alight. */
function buildCandles(seed) {
  const L = 20;
  const H = 18;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  M.box(4, 0, 5, 16, 6, 15, (x, y, z) => (x === 4 || x === 15 || z === 5 || z === 14 || y === 5 ? (y === 5 && (x + z) % 4 === 0 ? C.woodLo : oak(x, y, z, 841)) : null));
  const n = 4 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const x = 6 + Math.round(hash3(k, seed, 1, 842) * 8);
    const z = 7 + Math.round(hash3(k, seed, 2, 843) * 6);
    const h = 3 + Math.round(hash3(k, seed, 3, 844) * 6);
    for (let y = 6; y < 6 + h; y++) {
      M.set(x, y, z, J(C.wax, x, y, z, 845, 0.04));
      if (k % 2 === 0) M.set(x + 1, y, z, J(C.waxLo, x, y, z, 846, 0.04));
    }
    M.set(x, 6 + h, z, C.charHi);
    M.set(x, 7 + h, z, C.flameHi, true);
    M.set(x, 8 + h, z, C.flameCore, true);
    // Wax run down over the crate's edge.
    if (k % 2) for (let y = 2; y < 6; y++) M.set(x, y, 14, C.waxLo);
  }
  // A few on the ground round it.
  for (const [x, z] of [[1, 3], [18, 16], [2, 17]]) {
    for (let y = 0; y < 3; y++) M.set(x, y, z, C.wax);
    M.set(x, 3, z, C.flameHi, true);
  }
  return bundle([[M, 0.12, c, 0, c]]);
}

/** A crow perch: a tall crooked pole with a crossbar, crows along it and a rag of a flag. */
function buildCrowPerch(seed) {
  const L = 30;
  const H = 70;
  const T = 12;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  tubeM(M, bezier([15, 0, zc], [13 + (seed % 3), 32, zc], [15, H - 6, zc], 60), 1.3, (t, d, x, y, z) => oak(x, y, z, 851));
  for (let x = 3; x < L - 3; x++) M.set(x, H - 14 + Math.round(Math.sin(x * 0.3) * 0.6), zc, oak(x, 0, zc, 852));
  for (let x = 3; x < L - 3; x++) M.set(x, H - 15, zc, C.woodLo);
  crowAt(M, 5, H - 13, zc, seed + 1);
  crowAt(M, L - 8, H - 13, zc, seed + 2, -1);
  crowAt(M, 14, H - 5, zc, seed + 3);
  // A strip of sackcloth tied on, hanging.
  for (let y = 0; y < 10; y++) for (let w = 0; w < 3; w++) if (hash3(w, y, seed, 853) > 0.1) M.set(22 + w, H - 16 - y, zc + 1, y > 7 ? C.sackLo : C.sack);
  return bundle([[M, 0.14, L / 2, 0, T / 2]]);
}

/**
 * One of the great charred posts that hold the barn floor up over the hall: a squared trunk of oak with knee braces
 * at the head and the stubs of burned joists, a rusted ring and chain hanging from it.
 */
function buildPost(seed) {
  const L = 44;
  const H = 96;
  const T = 44;
  const M = new VoxelModel(L, H, T);
  const c = L / 2;
  for (let y = 0; y < H - 8; y++)
    for (let z = c - 5; z < c + 5; z++)
      for (let x = c - 5; x < c + 5; x++) {
        // Sound oak in long streaks between the burns, so the post is timber by lamplight and not a black bar.
        const v = hash3(x >> 1, (y + (x >> 1) * 5) >> 4, z >> 1, 866 + seed) > 0.42 ? oak(x, y, z, 867) : charred(x, y, z, 860 + seed, 0.014);
        if (typeof v === 'object') M.set(x, y, z, v.c, v.g);
        else M.set(x, y, z, v);
      }
  // A stone pad at the foot.
  M.box(c - 8, 0, c - 8, c + 8, 4, c + 8, (x, y, z) => J(hash3(x >> 1, y, z >> 1, 861) > 0.5 ? EARTH.stone : EARTH.stoneLo, x, y, z, 862));
  // Knee braces and the burned stubs of joists.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    tubeM(M, line([c + dx * 4, H - 30, c + dz * 4], [c + dx * 17, H - 10, c + dz * 17], 30), 2, (t, d, x, y, z) => charred(x, y, z, 863, 0.01));
    const len = 10 + Math.round(hash3(dx, dz, seed, 864) * 10);
    M.box(Math.min(c, c + dx * len) - (dx ? 0 : 3), H - 10, Math.min(c, c + dz * len) - (dz ? 0 : 3), Math.max(c, c + dx * len) + (dx ? 1 : 3), H - 4, Math.max(c, c + dz * len) + (dz ? 1 : 3), (x, y, z) => {
      const v = charred(x, y, z, 865, 0.02);
      return typeof v === 'object' ? v.c : v;
    });
  }
  // A ring and a length of chain, with a sheaf hung from it.
  for (let k = 0; k < 14; k++) M.set(c + 6, H - 34 - k, c, k % 2 ? C.iron : C.rust);
  hungSheaf(M, c + 6, H - 48, c, 2, seed);
  // An iron bracket low on the post with a candle lantern, and a scythe hung by its blade on the other face.
  for (let k = 0; k < 8; k++) M.set(c, 34, c + 5 + k, C.ironLo);
  for (let k = 1; k < 5; k++) M.set(c, 34 - k, c + 5 + k, C.iron);
  lanternAt(M, c, 33, c + 12);
  for (let k = 0; k < 30; k++) M.set(c - 6, 12 + k, c + (k > 24 ? 1 : 0), WOOD_R[3]);
  for (let k = 0; k < 10; k++) M.set(c - 6, 41 - Math.round((k / 9) ** 2 * 5), c - 1 - k, k > 7 ? C.edge : k % 3 ? C.rust : C.ironMid);
  // Iron straps round the trunk.
  for (const sy of [22, 58]) for (let dz = -6; dz <= 5; dz++) for (let dx = -6; dx <= 5; dx++) if (dx === -6 || dx === 5 || dz === -6 || dz === 5) M.set(c + dx, sy, c + dz, (dx + dz) & 1 ? C.rust : C.iron);
  return bundle([[M, 0.16, c, 0, c]]);
}

/** A corn dolly hung by its head at (x, y, z): a plaited straw figure in a skirt, tied at neck and waist. */
function dollyAt(M, x, y, z, seed) {
  for (let k = 1; k <= 3; k++) M.set(x, y + k, z, C.twine);
  M.box(x - 1, y - 2, z, x + 2, y + 1, z + 2, (xx, yy) => (yy === y - 2 ? C.twine : STRAW_R[3 + ((xx + yy + seed) & 1)]));
  M.box(x - 2, y - 4, z, x + 3, y - 2, z + 2, (xx) => (xx === x - 2 || xx === x + 2 ? STRAW_R[2] : STRAW_R[4]));
  for (let k = 0; k < 5; k++) M.box(x - 1 - (k > 1 ? 1 : 0) - (k > 3 ? 1 : 0), y - 5 - k, z, x + 2 + (k > 1 ? 1 : 0) + (k > 3 ? 1 : 0), y - 4 - k, z + 2, (xx) => (k === 0 ? BARN_RED[3] : STRAW_R[2 + ((xx + seed) % 3)]));
}

/** A tithe banner hung from (x0..x1, top): barn red, a mustard border and a sheaf worked on it, its foot in rags. */
function bannerAt(M, x0, x1, top, len, z, seed) {
  const cx = (x0 + x1 - 1) / 2;
  for (let x = x0 - 2; x < x1 + 2; x++) for (let dz = 0; dz < 2; dz++) M.set(x, top + 1, z + dz, x < x0 - 1 || x >= x1 + 1 ? IRON_R[3] : WOOD_R[3]);
  for (let x = x0; x < x1; x++) {
    const rag = Math.round(hash3(x >> 1, seed, 1, 884) * 7) + ((x - x0) % 4 === 3 ? 4 : 0);
    for (let y = top; y > top - len + rag; y--) {
      const d = top - y;
      const hole = hash3(x >> 1, y >> 2, seed, 885) > 0.955 && d > 6;
      if (hole) continue;
      const border = x === x0 || x === x1 - 1 || d < 2;
      const fold = (x - x0) % 4 === 1;
      let col = border ? MUSTARD : BARN_RED[fold ? 1 : 2 + ((y >> 3) & 1)];
      // The sheaf: a fan of stalks tied at the waist, heads up.
      const ey = d - Math.round(len * 0.42);
      const ex = Math.abs(x - cx);
      if (ey > -7 && ey < 8 && ex <= (ey < 0 ? 0.6 + -ey * 0.45 : 0.6 + ey * 0.35)) col = ey === 0 || ey === 1 ? BARN_RED[0] : ey < -3 ? C.grainHi : MUSTARD;
      if (y <= top - len + rag + 1) col = BARN_RED[0];
      M.set(x, y, z, col);
    }
  }
}
const MUSTARD = 0xc8a030;

/**
 * The harvest altar and the great wheel behind it, the hall's far wall and what every eye in it is drawn to. The
 * wicker sun-wheel hangs flat on the wall, ringed with sheaves, a sunburst of beaten copper behind it lit like a
 * low sun, a tithe banner either side. Before it, on a dais of field stone, a long oak board on stone plinths under
 * a red altar cloth, heaped with the harvest (a great carved gourd with a fire in it, gourds, loaves, a basket of
 * apples, cobs, sheaves) and candles, with an iron candle-tree at each end. Model +z is out into the hall; its back
 * (z = 0) lies on the wall.
 */
function buildAltar() {
  const L = 96;
  const H = 92;
  const T = 16;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  const block = (x, y, z, sx, sy, seed) => {
    const bx = Math.floor((x + (Math.floor(y / sy) & 1) * (sx >> 1)) / sx);
    const edge = (x + (Math.floor(y / sy) & 1) * (sx >> 1)) % sx === 0;
    return edge ? STONE_R[0] : STONE_R[1 + ((hash3(bx, Math.floor(y / sy), z >> 3, seed) * 3.99) | 0)];
  };
  // The dais: one low step out into the hall, a higher one under the board.
  M.box(4, 0, 0, L - 4, 1, T, (x, y, z) => (z % 5 === 4 || (x + (Math.floor(z / 5) & 1) * 4) % 8 === 0 ? STONE_R[0] : STONE_R[1 + ((hash3((x + (Math.floor(z / 5) & 1) * 4) >> 3, 0, Math.floor(z / 5), 871) * 3.99) | 0)]));
  M.box(10, 1, 0, L - 10, 3, 11, (x, y, z) => (z === 10 ? block(x, y, z, 7, 2, 872) : (x + z) % 9 === 0 ? STONE_R[0] : STONE_R[2 + ((hash3(x >> 3, 1, z >> 2, 873) * 2.99) | 0)]));

  // The sunburst behind the wheel: rays of beaten copper, lit as if a low sun stood behind the wall.
  const wy = 50;
  for (let y = 16; y < H; y++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - wy);
      if (d > 27.5) continue;
      const a = Math.atan2(y + 0.5 - wy, x + 0.5 - cx);
      const ray = Math.floor((a / (Math.PI * 2)) * 24 + 24.5) & 1;
      const band = d < 8 ? 0 : d < 15 ? 1 : d < 22 ? 2 : 3;
      const pal = ray ? [0xffc860, 0xf89428, 0xd8601a, 0xa8380e] : [0xffb040, 0xe07a1e, 0xb84a12, 0x86280a];
      M.set(x, y, 0, 0x1a0c06);
      M.set(x, y, 1, pal[band], true);
    }
  // The wheel: a rim, a hub and twelve spokes of woven wicker, dark against the light.
  for (let y = 12; y < H; y++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - wy);
      const a = Math.atan2(y + 0.5 - wy, x + 0.5 - cx);
      const rim = d > 26 && d < 31.5;
      const hub = d < 6.5;
      const spoke = d < 27 && Math.abs(((a / (Math.PI * 2)) * 12 + 120) % 1 - 0.5) > 0.5 - 1.5 / Math.max(6, d * 0.52);
      if (!rim && !hub && !spoke) continue;
      for (let z = 2; z <= 3; z++) {
        let col;
        if (hub) col = d < 2.5 ? C.flameHi : d < 3.5 ? WICKER[0] : (Math.floor(a * 3 + 9) + Math.floor(d / 1.5)) & 1 ? WICKER[3] : WICKER[2];
        else if (rim) col = d < 27 || d > 30.5 ? WICKER[0] : (Math.floor(a * 14 + 60) + Math.floor((d - 27) / 1.75)) & 1 ? WICKER[3] : WICKER[1];
        else col = Math.floor(d / 3) & 1 ? WICKER[2] : WICKER[1];
        M.set(x, y, z, col, hub && d < 2.5);
      }
    }
  // Sheaves round the rim, heads out, bound where they meet it.
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + 0.17;
    if (Math.sin(a) < -0.86) continue;
    const p0 = [cx + Math.cos(a) * 30, wy + Math.sin(a) * 30, 4.5];
    const p1 = [cx + Math.cos(a) * 40.5, wy + Math.sin(a) * 40.5, 5.5];
    tubeM(M, line(p0, p1, 14), (t) => 1.7 + t * 1.1, (t, d, x, y, z) => (t > 0.62 ? ((x + y) & 1 ? C.grainHi : C.grain) : t > 0.2 && t < 0.3 ? C.twine : strawCol(Math.floor(d * 3) + k, 0, 878)));
  }
  // A tithe banner either side, and corn dollies hung from the rim.
  bannerAt(M, 1, 10, 84, 52, 1, 1);
  bannerAt(M, L - 10, L - 1, 82, 50, 1, 2);
  dollyAt(M, cx - 22, 28, 4, 1);
  dollyAt(M, cx + 22, 29, 4, 2);

  // The board: an oak slab on two stone plinths, an altar cloth over its middle.
  for (const px of [16, L - 26]) M.box(px, 3, 3, px + 10, 12, 9, (x, y, z) => (z === 8 || x === px || x === px + 9 ? block(x, y, z, 5, 3, 874) : STONE_R[1]));
  M.box(11, 12, 2, L - 11, 15, 10, (x, y, z) => (y === 14 ? WOOD_R[2 + ((hash3(x >> 3, 0, z >> 1, 875) * 2.99) | 0)] : y === 12 ? WOOD_R[0] : WOOD_R[1 + ((x >> 4) & 1)]));
  for (let x = cx - 14; x < cx + 14; x++) {
    const rag = (x + 20) % 5 === 0 ? 2 : 0;
    for (let y = 4 + rag; y <= 15; y++) {
      const border = x === cx - 14 || x === cx + 13 || y === 5 + rag || y === 4 + rag;
      const ex = Math.abs(x + 0.5 - cx);
      const ey = y - 10;
      // A sun-wheel worked in mustard thread.
      const dd = Math.hypot(ex, ey);
      const wheel = (dd > 3 && dd < 4.2) || dd < 1.2 || (dd < 3 && (ex < 0.6 || Math.abs(ey) < 0.6));
      M.set(x, y, y === 15 ? 9 : 10, border ? MUSTARD : wheel && y < 15 ? MUSTARD : BARN_RED[(x + 40) % 4 === 0 ? 1 : 2 + ((y >> 2) & 1)]);
      if (y === 15) for (let z = 2; z < 10; z++) M.set(x, 15, z, border ? MUSTARD : BARN_RED[2 + ((x >> 2) & 1)]);
    }
  }
  // The harvest heaped on it. In the middle, a great carved gourd with a fire in it, grinning at the hall.
  const gx = cx;
  const gy = 23;
  const gz = 6;
  M.ellipsoid(gx, gy, gz, 8, 7.5, 4.6, (x, y, z) => {
    const dx = x + 0.5 - gx;
    const dy = y + 0.5 - gy;
    const dz = z + 0.5 - gz;
    if (dz > 1.6) {
      const eye = [-3.3, 3.3].some((ex) => Math.abs(dx - ex) < 2.1 - (dy - 1) * 0.55 && dy > 0.2 && dy < 3.6);
      const mouth = Math.abs(dx) < 5.4 && dy < -1.4 + (dx / 5.4) ** 2 * 2 && dy > -4.4 + (dx / 5.4) ** 2 * 2.4 && !(Math.abs(Math.abs(dx) - 2.3) < 0.8 && dy > -2.9);
      if (eye || mouth) return C.flameHi;
    }
    return Math.cos(Math.atan2(dz * 1.6, dx) * 8) > 0.72 ? C.gourdLo : dy > 3 ? C.gourdHi : dy < -3 ? 0x9c4410 : C.gourd;
  });
  // The cuts glow.
  for (let z = gz; z < gz + 6; z++)
    for (let y = gy - 6; y < gy + 6; y++)
      for (let x = gx - 8; x < gx + 8; x++) if ((M.get(x, y, z) & 0xffffff) === C.flameHi) M.set(x, y, z, y > gy ? C.flameHi : C.flame, true);
  for (let y = 0; y < 4; y++) M.set(gx + (y > 2 ? 1 : 0), gy + 7 + y, gz - 1, C.stalk);
  // Gourds, loaves, a basket of apples, cobs.
  for (const [x, z, r, pal] of [[cx - 13, 6, 3.4, G_PALE], [cx - 19, 5, 2.6, G_GREEN], [cx + 13, 6, 3.6, G_GREEN], [cx + 19.5, 5.5, 2.8, G_ORANGE], [cx + 25, 6, 2.2, G_PALE]]) gourdAt(M, x, 15, z, r, pal);
  M.box(cx - 31, 15, 3, cx - 23, 19, 9, (x, y, z) => {
    const rim = x === cx - 31 || x === cx - 24 || z === 3 || z === 8;
    if (y === 18) return rim ? WICKER[3] : (x + z) & 1 ? 0xa82a1e : 0xc23a22;
    return rim ? WICKER[1 + ((x + y + z) & 1) * 2] : null;
  });
  M.set(cx - 28, 19, 5, 0xc8a030);
  M.set(cx - 26, 19, 6, 0xa82a1e);
  for (const [x, z] of [[cx + 29, 5], [cx + 33, 7], [cx - 36, 6]]) M.ellipsoid(x, 16.2, z, 2.6, 1.4, 1.8, (xx, yy) => (yy > 16 ? 0xb8803c : 0x8a5a28));
  for (let k = 0; k < 6; k++) M.box(cx - 20 + k * 2, 15, 9 - (k & 1), cx - 19 + k * 2, 16, 10 - (k & 1) + 1, k & 1 ? CORN.cob : CORN.cobLo);
  // Sheaves leaned against the wall at each end of the board.
  for (const ex of [14, L - 15]) for (let k = 0; k < 3; k++) tubeM(M, line([ex + (k - 1) * 3, 15, 7], [ex + (k - 1) * 2, 34, 3], 20), 1.8, (t, d, x, y, z) => (t > 0.74 ? ((x + y) & 1 ? C.grainHi : C.grain) : Math.abs(t - 0.5) < 0.05 ? C.twine : strawCol(x, y, 881)));
  // Candles the length of the board, fat tallow ones, every wick alight, wax run down the cloth's edge.
  const candle = (x, y, z, h) => {
    M.box(x, y, z, x + 2, y + h, z + 2, (xx, yy) => (xx === x ? C.wax : C.waxLo));
    M.set(x, y + h, z, C.flame, true);
    M.set(x, y + h, z + 1, C.flameHi, true);
    M.set(x + 1, y + h, z, C.flameHi, true);
    M.set(x + 1, y + h, z + 1, C.flame, true);
    M.set(x, y + h + 1, z + 1, C.flameCore, true);
    M.set(x, y + h + 2, z + 1, C.flameHi, true);
  };
  for (let k = 0; k < 12; k++) {
    const x = 13 + Math.round(k * 6.2);
    if (Math.abs(x - cx) < 9) continue;
    candle(x, 15, 8, 3 + Math.round(hash3(k, 7, 7, 882) * 5));
    if (k % 3 === 0) for (let y = 11; y < 15; y++) M.set(x, y, 10, C.waxLo);
  }
  // An iron candle-tree at each end of the dais: a stem, three arms, a fat candle on each.
  for (const [tx, sd] of [[7, 1], [L - 8, -1]]) {
    M.box(tx - 2, 1, 11, tx + 3, 2, 16, IRON_R[1]);
    M.box(tx - 1, 2, 12, tx + 2, 3, 15, IRON_R[2]);
    for (let y = 3; y < 26; y++) M.set(tx, y, 13, y % 6 === 2 ? IRON_R[3] : IRON_R[1]);
    for (const [dx, hgt] of [[-4, 22], [0, 26], [4, 22]]) {
      for (let k = 0; k <= Math.abs(dx); k++) M.set(tx + Math.sign(dx) * k, 20 + (k === Math.abs(dx) ? 1 : 0), 13, IRON_R[2]);
      M.box(tx + dx - 1, hgt - 1, 12, tx + dx + 2, hgt, 15, IRON_R[2]);
      candle(tx + dx - (sd > 0 ? 0 : 1), hgt, 13, 4 + (dx ? 0 : 2));
    }
  }
  return bundle([[M, 0.16, cx, 0, 0]]);
}
const WICKER = [0x2a180a, C.wickerLo, C.wicker, C.wickerMid, C.wickerHi];

/**
 * The effigy pit before the altar: a ring of field stones round a bed of ash, and in it what is left of the great
 * wicker man they burned there: a fallen cage of ribs, a leg, a burst wicker head, all charred and still glowing.
 */
function buildEffigyPit(r) {
  const S = Math.ceil((r * 2 + 1.4) / 0.14) + 6;
  const H = 30;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  const R = r / 0.14;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d < R + 2 && d > R - 3) {
        const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
        const stoneN = Math.floor((a / (Math.PI * 2)) * 22 + 22);
        const sh = 3 + Math.round(hash3(stoneN, 1, 1, 891) * 3);
        for (let y = 0; y < sh; y++) M.set(x, y, z, J(hash3(stoneN, y >> 1, 0, 892) > 0.5 ? EARTH.stone : EARTH.stoneLo, x, y, z, 893, 0.05));
      } else if (d <= R - 3) {
        const e = hash3(x, 0, z, 894);
        M.set(x, 0, z, e > 0.9 ? C.ember : e > 0.82 ? C.emberLo : J(e > 0.4 ? C.ash : 0x3a342e, x, 0, z, 895, 0.05), e > 0.82);
        if (vnoise(x * 0.2, z * 0.2, 896) > 0.55) M.set(x, 1, z, hash3(x, 1, z, 897) > 0.92 ? C.ember : C.ashHi, hash3(x, 1, z, 897) > 0.92);
      }
    }
  // The fallen ribcage of the wicker man, arching out of the ash.
  for (let k = 0; k < 6; k++) {
    const x = c - 10 + k * 3.6;
    tubeM(M, bezier([x, 1, c - 8], [x + 1, 16 - Math.abs(k - 2.5) * 1.5, c], [x, 1, c + 8], 30), 0.9, (t, d, xx, yy, zz) => (hash3(xx, yy, zz, 898) > 0.86 ? { c: C.ember, g: true } : charred(xx, yy, zz, 899, 0.05)));
  }
  tubeM(M, line([c - 12, 7, c], [c + 10, 6, c], 40), 1.4, (t, d, x, y, z) => charred(x, y, z, 900, 0.05));
  // A leg, and the burst cage of its head.
  tubeM(M, bezier([c + 12, 1, c + 6], [c + 15, 6, c + 2], [c + 18, 2, c - 6], 20), 1.6, (t, d, x, y, z) => charred(x, y, z, 901, 0.06));
  const hx = c - 15;
  const hz = c - 6;
  M.ellipsoid(hx, 5, hz, 6, 5, 6, (x, y, z) => {
    const d = Math.hypot(x + 0.5 - hx, y - 5, z + 0.5 - hz);
    if (d < 4.7) return null;
    const lat = Math.floor((y + 40) / 2) % 2 === 0;
    const lon = Math.floor(Math.atan2(z - hz, x - hx) * 3 + 20) % 2 === 0;
    if (!lat && !lon) return null;
    return hash3(x, y, z, 902) > 0.85 ? C.ember : C.char;
  });
  // Embers glowing in the ash heaped against the ribs.
  for (let k = 0; k < 40; k++) {
    const x = c + (hash3(k, 1, 1, 903) - 0.5) * R * 1.4;
    const z = c + (hash3(k, 2, 1, 903) - 0.5) * R * 1.4;
    M.set(x, 1, z, k % 3 ? C.ember : C.flame, true);
  }
  return bundle([[M, 0.14, c, 0, c]]);
}

/** A broken joist leaning down out of the hall's rim, where the barn floor burned through and fell in. */
function buildFallenJoist(seed) {
  const L = 80;
  const H = 66;
  const T = 10;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const pts = line([2, 0, zc], [L - 6, H - 6, zc], 90);
  for (const [x, y, z] of pts)
    for (let dy = -3; dy <= 3; dy++)
      for (let dz = -2; dz <= 2; dz++) {
        const v = charred(Math.round(x), Math.round(y + dy), z + dz, 910 + seed, 0.02);
        if (typeof v === 'object') M.set(x, y + dy, z + dz, v.c, v.g);
        else M.set(x, y + dy, z + dz, v);
      }
  // Splintered end, and straw that fell through with it hanging off.
  for (let k = 0; k < 8; k++) M.set(L - 6 + (k % 4), H - 6 + Math.floor(k / 4) * 2 + (k % 3), zc + (k % 2), C.char);
  for (let k = 0; k < 10; k++) {
    const t = 0.3 + hash3(k, seed, 1, 911) * 0.6;
    const [x, y] = pts[Math.round(t * 90)];
    const len = 3 + Math.round(hash3(k, seed, 2, 912) * 6);
    for (let s = 0; s < len; s++) M.set(x + (k % 3) - 1, y - 4 - s, zc + (k % 2) * 2 - 1, s > len - 2 ? C.strawPale : C.straw);
  }
  return bundle([[M, 0.2, 0, 0, T / 2]]);
}

/* ------------------------------- walls and floor ------------------------------- */

/** Where dusk light falls into the hall through the burned barn floor: [dx, dz from the hall's middle, top and foot radius]. */
const SHAFTS = [[0, -2, 4, 7], [-13, 8, 2, 3.6], [12, 12, 2.4, 4], [9, -14, 1.8, 3]];

/** How brightly the candles and lanterns light a spot, 0 to about 1: what is painted into the walls and props. */
function lampGlow(pools, x, y, z) {
  let e = 0;
  for (const q of pools) {
    const d = Math.hypot(x - q.x, (y - q.y) * 0.8, z - q.z) / (q.r * 1.15);
    if (d < 1) e += q.k * (1 - d) * (1 - d);
  }
  return Math.min(1.1, e);
}

/**
 * The den's own lit material: the world's solid material (it fades between the camera and the hunter the same way)
 * that also glows by `aGlow`, a number on each vertex or each instance saying how much lamplight falls there. So
 * walls and stacks near a lantern stand out of the dark warm, with no lamp of their own.
 */
function lamplitMaterial() {
  const mat = patchHide(toonMaterial({ vertexColors: true }), 'sheaf');
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    base?.(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vSheafGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheafGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSheafGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * (vSheafGlow * 1.5);');
  };
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = function sheafKey() {
    return `${key ? key.call(this) : ''}sheaf-lamplit`;
  };
  mat.side = THREE.FrontSide;
  return mat;
}

/**
 * The cellar walls' lining, as merged boxes with painted corners (one mesh for each stretch of the den): a footing
 * of field stone, upright planks above it burned to ragged heights and black with soot toward the top, a rail
 * along them and a charred post every few strides. Round the harvest hall the footing is three courses of big
 * blocks and the planks stand taller. It stands a hand's breadth in front of the earth; nothing collides with it.
 */
function buildCladding(S, open, hall, H, pools, loft) {
  const { bufs, rgb } = S;
  /**
   * A box standing against a wall face. (ax, az) is the face's start, (ux, uz) runs along it, (nx, nz) points out
   * into the open; it spans u0..u1 along the face, y0..y1 up and `out` thick. cTop/cBot shade it top to bottom.
   */
  const slab = (B, ax, az, ux, uz, nx, nz, u0, u1, y0, y1, out, cBot, cTop) => {
    const b = rgb(cBot);
    const t = rgb(cTop);
    const P = (u, y, o) => [OX + ax + ux * u + nx * o, y, OZ + az + uz * u + nz * o];
    const quad = (v0, v1, v2, v3, n, cols) => {
      const base = B.p.length / 3;
      for (const v of [v0, v1, v2, v3]) {
        B.p.push(...v);
        B.e.push(lampGlow(pools, v[0], v[1], v[2]));
      }
      for (let k = 0; k < 4; k++) B.n.push(...n);
      for (const c of cols) B.c.push(...c);
      B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    // Front, top and the two ends (the back is against the earth).
    quad(P(u1, y0, out), P(u0, y0, out), P(u0, y1, out), P(u1, y1, out), [nx, 0, nz], [b, b, t, t]);
    const lit = t.map((v) => Math.min(1, v * 1.25 + 0.004));
    quad(P(u1, y1, out), P(u0, y1, out), P(u0, y1, 0), P(u1, y1, 0), [0, 1, 0], [lit, lit, lit, lit]);
    const dk = (c) => c.map((v) => v * 0.7);
    quad(P(u0, y0, out), P(u0, y0, 0), P(u0, y1, 0), P(u0, y1, out), [-ux, 0, -uz], [dk(b), dk(b), dk(t), dk(t)]);
    quad(P(u1, y0, 0), P(u1, y0, out), P(u1, y1, out), P(u1, y1, 0), [ux, 0, uz], [dk(b), dk(b), dk(t), dk(t)]);
  };
  const isOpen = (x, z) => x >= 0 && z >= 0 && x < W && z < D && open[z * W + x] === 1;
  const y0 = FLOOR - 0.1;
  // The four faces of a cell: [neighbour dx, dz, face start, along, outward].
  const FACES = [
    [-1, 0, 0, 1, 0, -1, 1, 0],
    [1, 0, 1, 0, 0, 1, -1, 0],
    [0, -1, 1, 0, -1, 0, 0, 1],
    [0, 1, 0, 1, 1, 0, 0, -1],
  ];
  /** Upright planks from `from` up past `to`, burned to ragged ends, sooty toward the top; a rail every few feet. */
  const planks = (B, f, run, seed, from, to, dark) => {
    const [ax, az, ux, uz, nx, nz] = f;
    for (let k = 0; k < 2; k++) {
      const burnt = hash3(run * 2 + k, seed, 2, 946) > 0.9;
      const top = to + 0.15 + hash3(run * 2 + k, seed, 1, 946) * 0.5 - (burnt ? 1.1 : 0);
      if (top < from + 0.3) continue;
      const tone = WOOD_R[(dark ? 0 : 1) + ((hash3(run * 2 + k, seed, 3, 947) * 3.99) | 0)];
      slab(B, ax, az, ux, uz, nx, nz, k * 0.5 + 0.03, k * 0.5 + 0.47, from, top, 0.12, tone, burnt ? CHAR_R[1] : CHAR_R[2 + ((run + k) & 1)]);
    }
    for (let y = from + 1.3; y < to - 0.5; y += 2.4) slab(B, ax, az, ux, uz, nx, nz, 0, 1, y, y + 0.24, 0.22, WOOD_R[dark ? 2 : 3], WOOD_R[dark ? 3 : 4]);
  };
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const B = bufs[Math.min(3, Math.floor(z / 45))];
      FACES.forEach(([dx, dz, sx, sz, ux, uz, nx, nz], fi) => {
        const qx = x + dx;
        const qz = z + dz;
        if (qx < 0 || qz < 0 || qx >= W || qz >= D || isOpen(qx, qz)) return;
        const top = H[qz * W + qx];
        const f = [x + sx, z + sz, ux, uz, nx, nz];
        // A running number along the wall, so planks and stones do not line up face to face.
        const run = ux ? x : z;
        const seed = fi * 131 + (ux ? z : x) * 17;
        if (!open[i]) {
          // A step in the earth behind the wall: boarded too, so no bare rock shows above the lining.
          // (Between two bays of the loft the step is the frame's own timber: see layFloor.)
          if (top - H[i] > 1.2 && !(loft[i] && loft[qz * W + qx])) planks(B, f, run, seed, H[i] - 0.15, top, true);
          return;
        }
        // The pit and the posts are closed ground too, but they are not walls.
        if (V.posts.some(([px, pz, pr]) => Math.hypot(qx + 0.5 - px, qz + 0.5 - pz) < pr + 1.5)) return;
        if (Math.hypot(qx + 0.5 - (V.pit.x - OX), qz + 0.5 - (V.pit.z - OZ)) < V.pit.r + 1.5) return;
        const [ax, az] = f;
        const inHall = hall[i] === 1 || entryHall(x, z);
        let foot;
        if (inHall) {
          // Three courses of field stone, each block its own tone, the courses breaking joint.
          for (let c = 0; c < 3; c++) {
            const wide = hash3(run + c, seed, c, 941) > 0.5;
            const tone = STONE_R[1 + ((hash3(run >> (wide ? 1 : 0), seed, c, 942) * 3.99) | 0)];
            slab(B, ax, az, ux, uz, nx, nz, 0.02, 0.98, y0 + c * 0.82, y0 + c * 0.82 + 0.78, 0.3 - c * 0.05, c ? tone : STONE_R[2], tone);
          }
          foot = y0 + 2.46;
        } else {
          const stoneH = 0.55 + hash3(run, seed, 1, 945) * 0.3;
          slab(B, ax, az, ux, uz, nx, nz, 0.02, 0.98, y0, y0 + stoneH, 0.26, STONE_R[1], STONE_R[2 + ((hash3(run, seed, 2, 945) * 2.99) | 0)]);
          foot = y0 + 0.5;
        }
        planks(B, f, run, seed, foot, top, false);
        // A charred post every fourth stride, a glowing crack in some.
        if (run % 4 === 0) {
          slab(B, ax, az, ux, uz, nx, nz, 0.3, 0.7, y0, top + 0.5 + hash3(run, seed, 5, 948) * 0.4, 0.42, WOOD_R[2], CHAR_R[2]);
          if (hash3(run, seed, 6, 949) > 0.55) slab(B, ax, az, ux, uz, nx, nz, 0.46, 0.54, y0 + 1.1, y0 + 1.9, 0.44, C.ember, C.emberLo);
        }
      });
    }
}

/**
 * The den's merged, lamplit scenery: everything that stands still and is not a copy of a prop goes into one mesh for
 * each stretch of the den (the walls' lining, the loft's beams and lantern strings, the hall's gallery), so dressing
 * the den costs triangles but no draws. `pools` is read when a piece is added, so add the lamps first.
 */
function makeScenery(pools) {
  const bufs = [0, 1, 2, 3].map(() => ({ p: [], n: [], c: [], i: [], e: [] }));
  const col = new THREE.Color();
  const rgb = (hex) => {
    col.setHex(hex);
    return [col.r, col.g, col.b];
  };
  const at = (z) => bufs[Math.max(0, Math.min(3, Math.floor((z - OZ) / 45)))];
  const quad = (B, vs, n, c, glow) => {
    const base = B.p.length / 3;
    for (const v of vs) {
      B.p.push(v[0], v[1], v[2]);
      B.n.push(n[0], n[1], n[2]);
      B.c.push(c[0], c[1], c[2]);
      B.e.push(glow ?? lampGlow(pools, v[0], v[1], v[2]));
    }
    B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  /**
   * A squared timber from a to b (the middle of its underside at each end), `w` across and `hgt` deep: its top in
   * cTop, its sides and ends darker shades of cSide. `glow` makes it shine by that much instead of by the lamps.
   */
  const beam = (a, b, w, hgt, cTop, cSide = cTop, glow = null) => {
    const B = at((a[2] + b[2]) / 2);
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz) || 1;
    dx /= L;
    dy /= L;
    dz /= L;
    let sx = dz;
    let sz = -dx;
    const sl = Math.hypot(sx, sz);
    if (sl < 1e-4) {
      sx = 1;
      sz = 0;
    } else {
      sx /= sl;
      sz /= sl;
    }
    // Up, square to the run and to the side.
    const ux = dy * sz;
    const uy = dz * sx - dx * sz;
    const uz = -dy * sx;
    const hw = w / 2;
    const P = (e, sd, up) => [e[0] + sx * hw * sd + ux * hgt * up, e[1] + uy * hgt * up, e[2] + sz * hw * sd + uz * hgt * up];
    const top = rgb(cTop);
    const side = rgb(cSide).map((v) => v * 0.72);
    const end = rgb(cSide).map((v) => v * 0.5);
    quad(B, [P(a, 1, 1), P(a, -1, 1), P(b, -1, 1), P(b, 1, 1)], [ux, uy, uz], top, glow);
    quad(B, [P(b, 1, 0), P(a, 1, 0), P(a, 1, 1), P(b, 1, 1)], [sx, 0, sz], side, glow);
    quad(B, [P(a, -1, 0), P(b, -1, 0), P(b, -1, 1), P(a, -1, 1)], [-sx, 0, -sz], side, glow);
    quad(B, [P(a, 1, 0), P(a, -1, 0), P(a, -1, 1), P(a, 1, 1)], [-dx, -dy, -dz], end, glow);
    quad(B, [P(b, -1, 0), P(b, 1, 0), P(b, 1, 1), P(b, -1, 1)], [dx, dy, dz], end, glow);
  };
  /** An upright timber standing on (x, y0, z) up to y1. */
  const post = (x, y0, y1, z, w, cTop, cSide = cTop, glow = null) => beam([x, y0, z + w / 2], [x, y1, z + w / 2], w, w, cSide, cTop, glow);
  /** A plain block standing on (x, y0, z) up to y1, `w` square (or w by d), one colour on every face. */
  const block = (x, y0, y1, z, w, c, glow = null, d = w) => {
    const B = at(z);
    const k = rgb(c);
    const dk = k.map((v) => v * 0.78);
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    quad(B, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], k, glow);
    quad(B, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], dk, glow);
    quad(B, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], dk, glow);
    quad(B, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], dk, glow);
    quad(B, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], dk, glow);
  };
  /**
   * One copy of a voxel prop, baked in. Its solid part takes the lamplight where it stands (or at each corner, if
   * `fine`); its glowing part shines on its own.
   */
  const bake = (parts, x, y, z, rot = 0, scale = 1, fine = false) => {
    const B = at(z);
    const cs = Math.cos(rot) * scale;
    const sn = Math.sin(rot) * scale;
    const here = fine ? 0 : lampGlow(pools, x, y + 1.2, z) * 0.8;
    for (const part of parts) {
      if (!part.geo) continue;
      const pos = part.geo.attributes.position.array;
      const nor = part.geo.attributes.normal.array;
      const cl = part.geo.attributes.color.array;
      const base = B.p.length / 3;
      for (let k = 0; k < pos.length; k += 3) {
        const vx = x + pos[k] * cs + pos[k + 2] * sn;
        const vy = y + pos[k + 1] * scale;
        const vz = z - pos[k] * sn + pos[k + 2] * cs;
        B.p.push(vx, vy, vz);
        B.n.push((nor[k] * cs + nor[k + 2] * sn) / scale, nor[k + 1], (-nor[k] * sn + nor[k + 2] * cs) / scale);
        B.c.push(cl[k], cl[k + 1], cl[k + 2]);
        B.e.push(part.kind === 'glow' ? 2.4 : fine ? lampGlow(pools, vx, vy, vz) : here);
      }
      const idx = part.geo.index.array;
      for (let k = 0; k < idx.length; k++) B.i.push(base + idx[k]);
    }
  };
  const finish = () => bufs.filter((B) => B.p.length).map((B) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(B.e, 1));
    g.setIndex(B.i);
    g.computeBoundingSphere();
    return g;
  });
  return { bufs, rgb, beam, post, block, bake, finish };
}

/** Pixels a stride of the laid floor's picture. */
const FLOOR_PX = 6;
const EARTH_F = [0x2a2016, 0x3a2c1d, 0x4b3a26, 0x5c4830, 0x6e573a, 0x80663f];
const PLANK_F = [0x241710, 0x3e2a1a, 0x543a24, 0x6a4c30, 0x80603e, 0x94734c];
const FLAG_F = [0x2c2824, 0x3b3530, 0x4a433c, 0x595148, 0x696054];
const STRAW_F = [0x8a6a26, 0xb08a36, 0xd0a848, 0xe8c868];
const CHAFF_F = [0xc8a850, 0xe0c880, 0xf2e0a4];

/**
 * The colour of the laid floor at a spot (local strides), as [r, g, b], or null where there is no floor. The way
 * down is trodden earth strewn with straw, worn pale along its middle and dark against the walls; each threshing
 * floor is a round of oak boards in a kerb of field stone, chaff and grain trodden into it; the harvest hall is
 * flagged round its rim and boarded inside a stone kerb (the ground Grimthresh keeps to), with a sun-wheel of pale
 * wood inlaid where he stands and the boards scorched black round the pit. Pure, and the same on every screen.
 */
export function sheafFloorAt(wx, wz, open, hall, wallDist) {
  const cx = Math.floor(wx);
  const cz = Math.floor(wz);
  if (cx < 0 || cz < 0 || cx >= W || cz >= D || !open[cz * W + cx]) return null;
  const px = Math.floor(wx * FLOOR_PX);
  const pz = Math.floor(wz * FLOOR_PX);
  const one = 1 / FLOOR_PX;
  const hp = hash3(px, 7, pz, 951);
  const wd = wallDist[cz * W + cx];
  const shade = wd <= 1 ? 1.3 - Math.min(frac1(wx), 1 - frac1(wx), frac1(wz), 1 - frac1(wz)) * 0.6 : wd === 2 ? 0.5 : 0;
  let hex;
  let boards = false;
  const planks = (u, v, seed, lift = 0) => {
    u *= 0.5;
    const b = Math.floor(u / 0.5);
    const along = v + hash3(b, 1, 0, seed) * 3;
    const seg = Math.floor(along / 2.6);
    if (frac1(u / 0.5) < one * 1.05 || frac1(along / 2.6) * 2.6 < one * 1.05) return PLANK_F[1];
    // A nail at each end of a board.
    const fa = frac1(along / 2.6) * 2.6;
    if (fa < 0.34 && fa > 0.17 && Math.abs(frac1(u / 0.5) - 0.5) < 0.09) return PLANK_F[1];
    return ramp(PLANK_F, 2.2 + hash3(b, seg, 0, seed) * 1.5 + lift + (hp - 0.5) * 0.45);
  };
  const flags = (seed) => {
    const row = Math.floor(wz / 1.3);
    const fx = wx + (row & 1) * 0.85 + hash3(row, 0, 0, seed) * 0.5;
    const id = Math.floor(fx / 1.7);
    if (frac1(fx / 1.7) * 1.7 < one * 1.05 || frac1(wz / 1.3) * 1.3 < one * 1.05) return FLAG_F[0];
    return ramp(FLAG_F, 1.2 + hash3(id, row, 0, seed) * 2.6 + (hp - 0.5) * 0.8);
  };
  const kerb = (a, r, seed) => {
    const n = Math.floor((a + Math.PI) * r / 0.8);
    if (frac1((a + Math.PI) * r / 0.8) * 0.8 < one * 1.05) return FLAG_F[0];
    return ramp(FLAG_F, 1.8 + hash3(n, 3, 0, seed) * 2.6);
  };
  let chaff = 0;
  let straw = 0.08;
  const hollow = V.hollows.findIndex(([fx, fz, fr]) => Math.hypot(wx - fx, wz - fz) < fr - 1.9);
  if (hall[cz * W + cx]) {
    const nx = V.nest.x - OX;
    const nz = V.nest.z - OZ;
    const dn = Math.hypot(wx - nx, wz - nz);
    const an = Math.atan2(wz - nz, wx - nx);
    if (dn < 6.2) {
      // The sun-wheel: a hub, twelve spokes and a rim of pale wood let into dark boards.
      const spoke = Math.abs(frac1((an / (Math.PI * 2)) * 12 + 0.5) - 0.5) * dn < 0.2;
      if (dn < 1.3 || (dn > 5.3 && dn < 5.95) || (spoke && dn < 5.4)) hex = hp > 0.5 ? 0xb89456 : 0xa07e44;
      else if (dn >= 5.95) hex = PLANK_F[0];
      else hex = ramp(PLANK_F, 1 + hash3(Math.floor(an * 6), Math.floor(dn / 1.4), 0, 953) * 1.6);
      boards = true;
    } else if (dn < V.ring.r - 0.7) {
      const band = Math.abs(dn - 12) < 0.17 || Math.abs(dn - 18) < 0.17;
      hex = band ? PLANK_F[0] : planks(wx, wz, 954, dn < 12 ? 0.3 : 0);
      boards = true;
      chaff = 0.012;
      straw = 0.035;
    } else if (dn < V.ring.r + 0.3) hex = kerb(an, V.ring.r, 955);
    else {
      hex = flags(956);
      straw = 0.12;
    }
  } else if (hollow >= 0) {
    const [fx, fz, fr] = V.hollows[hollow];
    const d = Math.hypot(wx - fx, wz - fz);
    if (d > fr - 2.5) hex = kerb(Math.atan2(wz - fz, wx - fx), fr - 2.2, 957 + hollow);
    else {
      // The boards of each floor run one way, square to the map, so their seams stay crisp.
      hex = hollow & 1 ? planks(wx, wz, 960 + hollow, (1 - d / fr) * 0.6) : planks(wz, wx, 960 + hollow, (1 - d / fr) * 0.6);
      boards = true;
      chaff = 0.015 + (1 - d / fr) * 0.03;
      straw = 0.04;
      // Heaps of threshed grain.
      if (vnoise(wx * 0.6, wz * 0.6, 963 + hollow) > 0.86) hex = hp > 0.6 ? C.grainHi : hp > 0.25 ? C.grain : C.husk;
    }
  } else if (entryHall(cx, cz)) {
    hex = flags(964);
    straw = 0.06;
  } else {
    let dPath = Infinity;
    for (let k = 0; k < V.path.length - 1; k++) dPath = Math.min(dPath, segDist(wx, wz, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]));
    const trail = Math.max(0, 1 - dPath / 2.6);
    hex = ramp(EARTH_F, 1.7 + (vnoise(wx * 0.4, wz * 0.4, 965) - 0.5) * 2.2 + trail * 2.1 + (hash3(px >> 1, 3, pz >> 1, 966) - 0.5) * 1.1);
    // The ruts the tithe carts wore, either side of the middle.
    if (Math.abs(dPath - 1.15) < 0.14 && vnoise(wx * 0.7, wz * 0.7, 973) > 0.3) hex = EARTH_F[hp > 0.5 ? 0 : 1];
    straw = 0.14 + trail * 0.3 + (vnoise(wx * 0.22, wz * 0.22, 967) - 0.5) * 0.14;
  }
  // Straw trodden in: short stalks lying every way.
  const sx = px >> 2;
  const sz = pz >> 2;
  const sh = hash3(sx, 11, sz, 968);
  if (sh < straw) {
    const dir = Math.floor(hash3(sx, 12, sz, 969) * 4);
    const lx = px & 3;
    const lz = pz & 3;
    if (dir === 0 ? lz === 1 : dir === 1 ? lx === 2 : dir === 2 ? lx === lz : lx === 3 - lz) hex = STRAW_F[Math.floor(hash3(sx, 13, sz, 970) * 4)];
  } else if (hp < chaff) hex = CHAFF_F[Math.floor(hash3(px, 14, pz, 971) * 3)];
  let r = (hex >> 16) & 255;
  let g = (hex >> 8) & 255;
  let b = hex & 255;
  // Scorched black round the pit, embers still alive in the boards.
  if (hall[cz * W + cx]) {
    const pd = Math.hypot(wx - (V.pit.x - OX), wz - (V.pit.z - OZ));
    const sc = Math.max(0, Math.min(1, 1 - (pd - 3.4) / 6.5)) * (0.75 + vnoise(wx * 0.8, wz * 0.8, 972) * 0.5);
    if (sc > 0) {
      const k = Math.min(0.9, sc);
      r = r * (1 - k) + 14 * k;
      g = g * (1 - k) + 10 * k;
      b = b * (1 - k) + 8 * k;
      if (hp < sc * 0.05) [r, g, b] = [242, 82, 14];
    }
    // Paler where the dusk falls through the roof.
    for (const [dx, dz, , r1] of SHAFTS) {
      const sd = Math.hypot(wx - (V.hall.x - OX + dx) - 1.2, wz - (V.hall.z - OZ + dz)) / (r1 * 1.15);
      if (sd < 1) {
        const k = (1 - sd) * 0.22;
        r += (255 - r) * k * 0.9;
        g += (226 - g) * k * 0.8;
        b += (170 - b) * k * 0.5;
      }
    }
  }
  const dim = 1 - shade * (boards ? 0.22 : 0.3);
  return [r * dim, g * dim, b * dim];
}
const frac1 = (v) => v - Math.floor(v);

/** How many cells each open cell is from the nearest wall (1 = against it; capped at 3). */
export function sheafWallDist(open) {
  const dist = new Uint8Array(W * D).fill(3);
  for (let pass = 1; pass <= 2; pass++)
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        if (!open[i] || dist[i] < pass) continue;
        let near = false;
        for (let dz = -1; dz <= 1 && !near; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const qx = x + dx;
            const qz = z + dz;
            const closed = qx < 0 || qz < 0 || qx >= W || qz >= D || !open[qz * W + qx];
            if (pass === 1 ? closed : !closed && dist[qz * W + qx] === 1) {
              near = true;
              break;
            }
          }
        if (near) dist[i] = pass;
      }
  return dist;
}

/** How far back from the open ground the barn's loft is dressed, in cells: beyond it the dark takes over. */
const LOFT_REACH = 11;
/** The loft's frame: a bay is this many strides across (x) and along (z), a timber on each of its edges. */
const BAY_X = 4;
const BAY_Z = 6;

/**
 * How high the loft's deck lies over each wall cell: level across each bay of the frame, at the top of the highest
 * wall under it (so nothing of the wall pokes through), and the wall's own height where there is no loft. Drawn
 * only: heightAt keeps giving the wall under it.
 */
export function sheafDeck(H, loft) {
  const deck = Float32Array.from(H);
  const top = new Map();
  const key = (x, z) => Math.floor(x / BAY_X) * 1000 + Math.floor(z / BAY_Z);
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (loft[i]) top.set(key(x, z), Math.max(top.get(key(x, z)) || 0, H[i]));
    }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (loft[z * W + x]) deck[z * W + x] = top.get(key(x, z)) + 0.04;
  return deck;
}
const LOFT_BOARD = [0x160e08, 0x24170d, 0x322012, 0x422b18, 0x52371f, 0x62442a];
const LOFT_BEAM = [0x1a100a, 0x2a1b10, 0x3c2716, 0x50351e, 0x664628];
const THATCH_F = [0x3c2c10, 0x58421a, 0x775a24, 0x957430, 0xb08e40, 0xc8a654];
const WEB_F = [0x6e6a60, 0x8c887c, 0xaaa699];

/** How many cells each closed cell is from open ground (1 = the wall's own edge; 0 = open, or further than the reach). */
export function sheafLoftDist(open) {
  const dist = new Uint8Array(W * D);
  let ring = [];
  for (let i = 0; i < W * D; i++) if (open[i]) ring.push(i);
  const seen = new Uint8Array(W * D);
  for (const i of ring) seen[i] = 1;
  for (let d = 1; d <= LOFT_REACH && ring.length; d++) {
    const next = [];
    for (const i of ring) {
      const x = i % W;
      const z = (i - x) / W;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const qx = x + dx;
          const qz = z + dz;
          if (qx < 0 || qz < 0 || qx >= W || qz >= D) continue;
          const q = qz * W + qx;
          if (seen[q]) continue;
          seen[q] = 1;
          dist[q] = d;
          next.push(q);
        }
    }
    ring = next;
  }
  return dist;
}

/**
 * The colour of the wall tops at a spot (local strides), as [r, g, b], or null where nothing is laid. The cellar
 * walls end under the barn's loft, and the game's camera looks down on it: a frame of tie beams and purlins, and
 * in its bays loft boards, thatch laid in courses, heaps of loose hay, or a hole into the dark hung with cobwebs. A
 * wall plate runs along every edge over the way, and it all sinks into shadow away from the lanterns. Pure, and
 * the same on every screen.
 */
export function sheafLoftAt(wx, wz, open, loft) {
  const cx = Math.floor(wx);
  const cz = Math.floor(wz);
  if (cx < 0 || cz < 0 || cx >= W || cz >= D) return null;
  const d = loft[cz * W + cx];
  if (!d) return null;
  const px = Math.floor(wx * FLOOR_PX);
  const pz = Math.floor(wz * FLOOR_PX);
  const one = 1 / FLOOR_PX;
  const hp = hash3(px, 9, pz, 981);
  const bx = Math.floor(wx / BAY_X);
  const bz = Math.floor(wz / BAY_Z);
  const fx = wx - bx * BAY_X;
  const fz = wz - bz * BAY_Z;
  let hex;
  let lift = 0;
  if (fx > BAY_X - one || fz > BAY_Z - one) {
    // The far arris of the bay: with the timbers on its other two edges, every step down to the next bay is timber.
    hex = LOFT_BEAM[2];
  } else if (fz < 0.52) {
    // A tie beam: adzed oak, a dark arris either side, a peg where each purlin crosses.
    const peg = fx > 0.06 && fx < 0.28 && fz > 0.16 && fz < 0.36;
    hex = fz < one || fz > 0.52 - one ? LOFT_BEAM[0] : peg ? LOFT_BEAM[1] : ramp(LOFT_BEAM, 2.6 + hash3(Math.floor(wx / 2.2), bz, 0, 982) * 1.6 + (hp - 0.5) * 0.5);
    lift = 0.25;
  } else if (fx < 0.36) {
    hex = fx < one ? LOFT_BEAM[0] : ramp(LOFT_BEAM, 2 + hash3(bx, Math.floor(wz / 2.6), 0, 983) * 1.6 + (hp - 0.5) * 0.5);
    lift = 0.12;
  } else {
    const bay = hash3(bx, 5, bz, 984);
    const u = fx - 0.36;
    const v = fz - 0.52;
    if (bay < 0.44) {
      // Loft boards, laid across the bay, a nail at each end and the odd board gone.
      const across = (bx + bz) & 1;
      const a = across ? u : v;
      const b = across ? v : u;
      const board = Math.floor(a / 0.5);
      const fb = a - board * 0.5;
      const gone = hash3(board, bx * 7 + bz, 1, 985) < 0.07;
      if (gone) hex = 0x090604;
      else if (fb < one) hex = LOFT_BOARD[0];
      else hex = ramp(LOFT_BOARD, 2.3 + hash3(board, bx * 7 + bz, Math.floor((b + hash3(board, bx, bz, 986) * 2) / 2.2), 987) * 2 + (hp - 0.5) * 0.5);
    } else if (bay < 0.7) {
      // Thatch in courses: each course's butts lit, a shadow under the next one up.
      const course = Math.floor(v / 0.67);
      const fc = v - course * 0.67;
      const stalk = hash3(px, course, bx * 5 + bz, 988);
      hex = fc < one ? THATCH_F[0] : ramp(THATCH_F, 1.4 + (fc / 0.67) * 2.4 + (stalk - 0.5) * 1.8);
      // A hole rotted through here and there.
      if (vnoise(wx * 0.9, wz * 0.9, 989) > 0.8) hex = hp > 0.6 ? THATCH_F[0] : 0x0a0705;
    } else if (bay < 0.88) {
      // Loose hay heaped on the boards.
      const heap = vnoise(wx * 0.55, wz * 0.55, 990);
      if (heap > 0.36) {
        const run = hash3(px >> 2, 3, pz >> 1, 991);
        hex = ramp(THATCH_F, 2 + (heap - 0.36) * 5 + (run - 0.5) * 2.2);
      } else hex = ramp(LOFT_BOARD, 1.6 + hash3(Math.floor(u / 0.5), bx, bz, 992) * 1.6);
    } else {
      // Open to the dark below, a cobweb spun out of one corner.
      hex = 0x0a0705;
      const wr = Math.hypot(u, v);
      const wa = Math.atan2(v, u);
      const strand = Math.abs(frac1(wa / (Math.PI / 2) * 5) - 0.5) < 0.07 * (1.2 / Math.max(0.4, wr));
      const hoop = Math.abs(frac1(wr / 0.55 + Math.sin(wa * 5) * 0.08) - 0.5) < 0.09;
      if (wr < 2.9 && wr > 0.2 && (strand || hoop)) hex = WEB_F[hp > 0.66 ? 2 : hp > 0.33 ? 1 : 0];
    }
  }
  // The wall plate along every edge that looks down on the way.
  if (d === 1) {
    const lx = wx - cx;
    const lz = wz - cz;
    const openAt = (qx, qz) => qx >= 0 && qz >= 0 && qx < W && qz < D && open[qz * W + qx] === 1;
    let e = 1;
    if (openAt(cx - 1, cz)) e = Math.min(e, lx);
    if (openAt(cx + 1, cz)) e = Math.min(e, 1 - lx);
    if (openAt(cx, cz - 1)) e = Math.min(e, lz);
    if (openAt(cx, cz + 1)) e = Math.min(e, 1 - lz);
    if (e < 0.4) {
      hex = e > 0.4 - one ? LOFT_BEAM[0] : ramp(LOFT_BEAM, 3 + hash3(cx >> 1, 4, cz >> 1, 993) * 1.2 + (hp - 0.5) * 0.5);
      lift = 0.3;
    }
  }
  // Straw and chaff blown over all of it.
  const sx = px >> 2;
  const sz = pz >> 2;
  if (hex !== 0x0a0705 && hex !== 0x090604 && hash3(sx, 21, sz, 994) < 0.05) {
    const dir = Math.floor(hash3(sx, 22, sz, 995) * 4);
    const qx = px & 3;
    const qz = pz & 3;
    if (dir === 0 ? qz === 1 : dir === 1 ? qx === 2 : dir === 2 ? qx === qz : qx === 3 - qz) hex = STRAW_F[Math.floor(hash3(sx, 23, sz, 996) * 3)];
  }
  // Lamplit near the way, lost in shadow further back.
  const k = (0.3 + 0.7 * (1 - (d - 1) / (LOFT_REACH - 1)) ** 1.5) * (1 + lift);
  return [((hex >> 16) & 255) * k, ((hex >> 8) & 255) * k, (hex & 255) * k];
}

/**
 * Lays the floor: one flat sheet over the whole den carrying the picture sheafFloorAt paints (drawn here, never
 * fetched), cut away wherever the ground is not open, and warmed by a second, small picture of where the candles
 * and lanterns throw their light, so the pools of light need no lamps of their own.
 */
function layFloor(ground, boarded, pools, H, loft) {
  const cw = W * FLOOR_PX;
  const ch = D * FLOOR_PX;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(cw, ch);
  const wallDist = sheafWallDist(ground);
  for (let pz = 0; pz < ch; pz++)
    for (let px = 0; px < cw; px++) {
      const wx = (px + 0.5) / FLOOR_PX;
      const wz = (pz + 0.5) / FLOOR_PX;
      const c = sheafFloorAt(wx, wz, ground, boarded, wallDist) || sheafLoftAt(wx, wz, ground, loft);
      if (!c) continue;
      const o = (pz * cw + px) * 4;
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  // The light: two pixels a stride is plenty for something this soft.
  const lc = document.createElement('canvas');
  lc.width = W * 2;
  lc.height = D * 2;
  const lx = lc.getContext('2d');
  lx.fillStyle = '#000';
  lx.fillRect(0, 0, lc.width, lc.height);
  lx.globalCompositeOperation = 'lighter';
  for (const q of pools) {
    const x = (q.x - OX) * 2;
    const z = (q.z - OZ) * 2;
    const g = lx.createRadialGradient(x, z, 0, x, z, q.r * 2);
    const c = new THREE.Color(q.color);
    const css = (a) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
    g.addColorStop(0, css(q.k));
    g.addColorStop(0.35, css(q.k * 0.5));
    g.addColorStop(1, css(0));
    lx.fillStyle = g;
    lx.fillRect(x - q.r * 2, z - q.r * 2, q.r * 4, q.r * 4);
  }
  const light = new THREE.CanvasTexture(lc);
  light.flipY = false;
  const flicker = { value: 1 };
  const mat = toonMaterial({ map, alphaTest: 0.5 });
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -3;
  mat.polygonOffsetUnits = -3;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSheafLight = { value: light };
    shader.uniforms.uSheafFlicker = flicker;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uSheafLight;\nuniform float uSheafFlicker;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_MAP\n{ vec3 pool = texture2D(uSheafLight, vMapUv).rgb; pool = mix(vec3(dot(pool, vec3(0.45, 0.4, 0.15))) * vec3(1.0, 0.8, 0.55), pool, 0.4); totalEmissiveRadiance += diffuseColor.rgb * pool * pool * (2.4 * uSheafFlicker); }\n#endif');
  };
  mat.customProgramCacheKey = () => 'sheaf-floor';
  const geo = new THREE.BufferGeometry();
  const y = FLOOR + 0.075;
  const P = [OX, y, OZ, OX + W, y, OZ, OX + W, y, OZ + D, OX, y, OZ + D];
  const N = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const U = [0, 0, 1, 0, 1, 1, 0, 1];
  const I = [0, 2, 1, 0, 3, 2];
  // The loft over the walls: the same picture, a piece on the top of every wall cell near the way, and down the
  // step wherever one cell stands higher than the next (the step takes the colours of the edge above it).
  const eu = 0.03 / cw;
  const ev = 0.03 / ch;
  const quad = (v, n, uv) => {
    const b = P.length / 3;
    P.push(...v);
    for (let k = 0; k < 4; k++) N.push(...n);
    U.push(...uv);
    I.push(b, b + 2, b + 1, b, b + 3, b + 2);
  };
  for (let z = 0; z < D; z++)
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (!loft[i]) continue;
      const t = H[i];
      const u0 = x / W + eu;
      const u1 = (x + 1) / W - eu;
      const v0 = z / D + ev;
      const v1 = (z + 1) / D - ev;
      quad([OX + x, t, OZ + z, OX + x + 1, t, OZ + z, OX + x + 1, t, OZ + z + 1, OX + x, t, OZ + z + 1], [0, 1, 0], [u0, v0, u1, v0, u1, v1, u0, v1]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const qx = x + dx;
        const qz = z + dz;
        if (qx < 0 || qz < 0 || qx >= W || qz >= D || !loft[qz * W + qx]) continue;
        const b = H[qz * W + qx];
        if (t - b < 0.05) continue;
        // The edge of this cell on that side, from (ax, az) to (bx, bz), wound to face out.
        const ax = OX + x + (dx > 0 || dz > 0 ? 1 : 0);
        const az = OZ + z + (dz > 0 || dx < 0 ? 1 : 0);
        const bx = OX + x + (dx > 0 || dz < 0 ? 1 : 0);
        const bz = OZ + z + (dz > 0 || dx > 0 ? 1 : 0);
        // Half a pixel in from the edge, so the step shows the last row of this cell's picture.
        const ua = (ax - OX) / W + (ax - OX === x ? 0.5 : -0.5) / cw;
        const ub = (bx - OX) / W + (bx - OX === x ? 0.5 : -0.5) / cw;
        const va = (az - OZ) / D + (az - OZ === z ? 0.5 : -0.5) / ch;
        const vb = (bz - OZ) / D + (bz - OZ === z ? 0.5 : -0.5) / ch;
        quad([bx, t, bz, ax, t, az, ax, b, az, bx, b, bz], [dx, 0, dz], [ub, vb, ua, va, ua, va, ub, vb]);
      }
    }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'grimthresh-floor';
  return { mesh, flicker };
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Last Sheaf. A map of its own, far from the overworld: a way down through the cellars and the granary under the
 * burned tithe barn, walled in dead corn and stacked bales under charred granary frames, lit by harvest candles and
 * the ember-glow of burned timber, with Strawlings standing on its threshing floors. It opens into the harvest hall,
 * its roof held up on charred posts and pierced by shafts of dusk light where the barn floor burned through.
 * Grimthresh, the Wicker Harvester, stands there before the harvest altar and the pit where the wicker man burned.
 */
export function buildGrimthreshDen(world) {
  const { open, hall, floor } = planGrimthreshDen();
  const H = new Float32Array(W * D);
  /** The ground as it is drawn: H, but for the pit and the posts' feet (see below). */
  const Hdraw = new Float32Array(W * D);
  const sunk = new Uint8Array(W * D);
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
      const patch = vnoise(x * 0.17, z * 0.17, 193) * 0.7 + vnoise(x * 0.5, z * 0.5, 194) * 0.3;
      let h = FLOOR + n * 0.06;
      // Beaten earth under the laid floor (see paintFloor): one dark tile, so nothing patchy shows at its edges.
      let tile = TILE.DIRT;
      let r = 0.5 + patch * 0.08;
      let g = 0.4 + patch * 0.06;
      let b = 0.3;
      // The pit and the feet of the hall's posts are closed ground and stay so (heightAt and walkable say what
      // they always said), but they are drawn at floor level, so the effigy pit is a pit and a post is a post.
      const atPost = V.posts.some(([qx, qz, qr]) => Math.hypot(x + 0.5 - qx, z + 0.5 - qz) < qr);
      const atPit = Math.hypot(x + 0.5 - (V.pit.x - OX), z + 0.5 - (V.pit.z - OZ)) < V.pit.r;
      if (!open[i] && (atPost || atPit)) sunk[i] = 1;
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.09, z * 0.07, 195) * 0.8 + vnoise(x * 0.3, z * 0.3, 196) * 0.2;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 197) * 1.4;
        // Round the hall the cellar walls climb in old stone footings to the barn floor.
        let footing = false;
        if (cd < V.hall.r) {
          h = 12 + n * 1.2;
          footing = true;
        } else if (z < hz + V.hall.r + 6 && beyond < 14) {
          h = (beyond < 2 ? 8 : beyond < 5 ? 11 : 14) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
          footing = beyond < 5;
        }
        // Smoke-stained earth in broad bands, darker behind the hall's footings: warm and dim, never speckled grey.
        // (Basalt, because its sides are basalt too: bare earth shows grey stone below its top yard.)
        tile = TILE.BASALT;
        const soot = (footing ? 0.8 : 0.9) + strata * 0.25;
        r = 1.0 * soot;
        g = 0.82 * soot;
        b = 0.7 * soot;
      }
      H[i] = h;
      Hdraw[i] = sunk[i] ? FLOOR + n * 0.06 : h;
      if (sunk[i]) {
        tile = TILE.DIRT;
        r = 0.5;
        g = 0.4;
        b = 0.3;
      }
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H: Hdraw, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'grimthresh-den';
  group.add(land);
  group.visible = false;

  // The ground drawn at floor level: the open ground, and the pit and the posts' feet (boarded like the hall).
  const ground = open.map((v, i) => (v || sunk[i] ? 1 : 0));
  const boarded = hall.map((v, i) => (v || sunk[i] ? 1 : 0));
  /** How far each wall cell is from the open ground: the loft is dressed that far back. */
  const loft = sheafLoftDist(ground);
  const deck = sheafDeck(H, loft);

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  /** One prop on its own, for the few that are named or switched on and off. */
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
  // Everything else is drawn instanced: one draw for every copy of a prop in a stretch of the den (four stretches
  // from the hall to the gate, so the ones far behind the hunter are culled together).
  const batches = new Map();
  const UP = new THREE.Vector3(0, 1, 0);
  const put = (parts, x, y, z, rot = 0, scale = 1) => {
    const stretch = Math.max(0, Math.min(3, Math.floor((z - OZ) / 45)));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rot), new THREE.Vector3(scale, scale, scale));
    for (const p of parts) {
      if (!p.geo) continue;
      const key = `${p.geo.uuid}:${stretch}`;
      if (!batches.has(key)) batches.set(key, { part: p, at: [] });
      batches.get(key).at.push(m);
    }
  };

  const lights = [];
  /** Where candlelight falls: painted into the floor as warm pools and hung in the air as soft halos. */
  const pools = [];
  const lamp = (x, y, z, color, r = 6.5, k = 0.8, light = true, halo = true) => {
    pools.push({ x, y, z, color, r, k, floor: !halo });
    if (light) lights.push({ x, y, z, color });
  };
  /** Scenery to merge into the walls' meshes, added once every lamp is placed (each is given the scenery). */
  const dressing = [];
  /** Strings of harvest lanterns: from a to b (where each is tied), how deep it sags, a lantern every `step`. */
  const strings = [];

  /* ------------------------------ granary frames ------------------------------ */
  // A charred granary frame spans the way down every dozen strides or so, set square across it (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside, see update). A lantern hangs from each.
  const arches = [buildTimberArch(1), buildTimberArch(2)];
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
      g.name = 'grimthresh-granary-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      // The posts stand just inside the walls of the way.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.2, OZ + lz + nz * sd * 5.2, 0.6);
      lamp(OX + lx, FLOOR + 5.5, OZ + lz, 0xffa040, 7, 0.75);
      archN++;
    }
  }

  /* --------------------------- dead corn, bales and candles --------------------------- */
  // Dead corn stands higher than a man along the walls of the way; against them the harvest is stacked (bales, the
  // tithe carts, grain sacks, tool racks), and harvest candles, carved gourds and lantern posts burn among it.
  const corn = [1, 2, 3, 4].map((s) => buildCornClump(s));
  const bales = [buildBaleStack(1), buildBaleStack(2), buildBaleStack(3)];
  const carts = [buildTitheCart(1), buildTitheCart(2)];
  const sacks = [buildSacks(1), buildSacks(2), buildSacks(3)];
  const racks = [buildToolRack(1)];
  const gourds = [buildGourds(1), buildGourds(2), buildGourds(3)];
  const posts1 = [buildLanternPost(1), buildLanternPost(2)];
  const stooks = [buildStook(1), buildStook(2)];
  const candles = [buildCandles(1), buildCandles(2), buildCandles(3)];
  /** Which way is out into the open from a cell by the wall (so a prop there faces the hunter). */
  const outward = (x, z) => {
    let dx = 0;
    let dz = 0;
    for (let b = -2; b <= 2; b++)
      for (let a2 = -2; a2 <= 2; a2++)
        if (x + a2 >= 0 && z + b >= 0 && x + a2 < W && z + b < D && open[(z + b) * W + x + a2]) {
          dx += a2;
          dz += b;
        }
    return Math.atan2(dx, dz);
  };
  // What stands at each stack against the wall, in turn. Every one fills the same ground a bale stack did.
  const STACKS = [bales[0], carts[0], sacks[0], bales[1], racks[0], bales[2], sacks[1], carts[1], bales[0], sacks[2]];
  let cornN = 0;
  let baleN = 0;
  let candleN = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 199);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (entryHall(x, z) && z > D - 8) continue;
      if (n < 0.05 && baleN < 26) {
        const what = STACKS[baleN % STACKS.length];
        // Bales lie as they fell; carts, sacks and racks are set with their backs to the wall.
        put(what, wx, sample(wx, wz), wz, bales.includes(what) ? n * 90 + x : carts.includes(what) ? outward(x, z) + Math.PI / 2 + (n * 40 - 1) * 0.3 : outward(x, z), 1);
        if (carts.includes(what)) lamp(wx, FLOOR + 2.2, wz, 0xffb050, 5, 0.6, false);
        world.circle(wx, wz, 1.3);
        baleN++;
      } else if (n > 0.93 && candleN < 30) {
        // Candles on a crate, a heap of carved gourds or a lantern post, in turn: every one a light.
        const kind = candleN % 3;
        if (kind === 0) put(candles[candleN % 3], wx, sample(wx, wz), wz, n * 60, 1);
        else if (kind === 1) put(gourds[(candleN >> 1) % 3], wx, sample(wx, wz), wz, outward(x, z), 1);
        else put(posts1[(candleN >> 1) % 2], wx, sample(wx, wz), wz, outward(x, z) - Math.PI / 2, 1);
        lamp(wx, FLOOR + (kind === 2 ? 4 : 1.4), wz, kind === 1 ? 0xff8a2a : 0xffb050, kind === 2 ? 7 : 5, kind === 2 ? 0.8 : 0.65, candleN % 2 === 0 || kind === 2);
        candleN++;
      } else if (n < 0.5 && cornN < 170 && (x + z) % 2 === 0 && !(sunk[i - 1] || sunk[i + 1] || sunk[i - W] || sunk[i + W])) {
        // Mostly corn; now and then a stook of sheaves or a few sacks stood among it.
        const pick2 = cornN % 9;
        if (pick2 === 4) put(stooks[cornN % 2], wx, sample(wx, wz), wz, n * 70, 0.9);
        else if (pick2 === 7) put(sacks[cornN % 3], wx, sample(wx, wz), wz, outward(x, z), 0.8);
        else put(corn[cornN % 4], wx, sample(wx, wz) - 0.1, wz, n * 70, 0.95 + (cornN % 3) * 0.12);
        cornN++;
      }
    }
  }
  // The threshing floors: a round of boards in each (painted into the floor), stooks round the edge and a crow perch.
  const perches = [buildCrowPerch(1), buildCrowPerch(2)];
  const perchSight = [];
  V.hollows.forEach(([px, pz, pr], h) => {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + px * 0.2 + 0.6;
      const lx = Math.floor(px + Math.cos(a) * (pr - 1.6));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 1.6));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k === 1) {
        const y = sample(x, z);
        const g = add(perches[h % 2], x, y, z, a, 1);
        perchSight.push({ g, line: [[x, y + 5, z], [x, y + 7.8, z], [x, y + 9.6, z]] });
      } else if (k === 3) {
        put(candles[h % 3], x, sample(x, z), z, a, 1.2);
        lamp(x, FLOOR + 1.6, z, 0xffb050, 5, 0.65, false);
      } else put(stooks[k % 2], x, sample(x, z), z, a, 1);
      world.circle(x, z, 0.7);
    }
    lamp(OX + px, FLOOR + 3, OZ + pz, 0xffc070, 9, 0.5);
  });

  /* ------------------------------ the harvest hall ------------------------------ */
  // Broken joists leaning down out of the rim, where the barn floor burned through and fell in.
  const joists = [buildFallenJoist(1), buildFallenJoist(2)];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.2;
    // Not across the mouth of the way in (south), nor over the altar (north).
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(s - Math.PI / 2) < 0.5 || Math.abs(s + Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    const g = add(joists[k % 2], x, FLOOR + 3, z, 0, 1);
    g.rotation.y = -a + Math.PI;
    g.name = 'grimthresh-joist';
  }
  // The charred posts that hold the floor up, a lantern on each.
  const posts = [buildPost(1), buildPost(2)];
  V.posts.forEach(([lx, lz, pr], k) => {
    const g = add(posts[k % 2], OX + lx, FLOOR - 0.2, OZ + lz, k * 0.4, 1);
    g.name = 'grimthresh-post';
    world.circle(OX + lx, OZ + lz, pr + 0.4);
    put(candles[k % 3], OX + lx + pr + 1, FLOOR, OZ + lz + 1, k, 1.3);
    lamp(OX + lx + Math.sin(k * 0.4) * 1.9, FLOOR + 4.2, OZ + lz + Math.cos(k * 0.4) * 1.9, 0xff9a3a, 9, 0.85);
  });
  // The tithe round the hall's rim, between the joists: carts, bales, sacks, racks of tools and stooks.
  const RIM = [carts[0], bales[1], sacks[0], stooks[0], racks[0], bales[2], sacks[1], carts[1], bales[0], stooks[1], sacks[2], bales[1], racks[0], carts[0]];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.11;
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(s - Math.PI / 2) < 0.4 || Math.abs(s + Math.PI / 2) < 0.5) continue;
    const rr = V.hall.r - 2.6;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    const what = RIM[k];
    // Facing the middle of the hall; a cart stands side on.
    put(what, x, FLOOR, z, bales.includes(what) || stooks.includes(what) ? -a + Math.PI / 2 : carts.includes(what) ? -a + Math.PI : -a - Math.PI / 2, 1);
    if (carts.includes(what)) lamp(x, FLOOR + 2.2, z, 0xffb050, 6, 0.7, false);
    world.circle(x, z, 1.2);
    // Carved gourds grin out of the dark between the stacks.
    const a2 = a + Math.PI / 14;
    const gx = V.hall.x + Math.cos(a2) * (rr + 0.8);
    const gz = V.hall.z + Math.sin(a2) * (rr + 0.8);
    if (k % 2 === 0 && cellOpen(Math.floor(gx - OX), Math.floor(gz - OZ))) {
      put(gourds[k % 3], gx, FLOOR, gz, -a2 - Math.PI / 2, 1.15);
      lamp(gx, FLOOR + 1.2, gz, 0xff8a2a, 4.5, 0.6, false);
    }
  }

  /* ------------------------------- altar and pit ------------------------------- */
  // It stands against the far wall, clear of it: the wall's planks and posts stay behind the wheel.
  const altar = add(buildAltar(), V.altar.x, FLOOR + 0.02, V.altar.z + 0.2, 0, 1);
  altar.name = 'grimthresh-altar';
  for (let dx = -6; dx <= 6; dx += 2) world.circle(V.altar.x + dx, V.altar.z - 0.5, 1.6);
  lamp(V.altar.x, FLOOR + 5, V.altar.z + 3, 0xff8a2a, 11, 0.9);
  lamp(V.altar.x - 6, FLOOR + 3, V.altar.z + 2, 0xffc060, 7, 0.6);
  lamp(V.altar.x + 6, FLOOR + 3, V.altar.z + 2, 0xffc060, 7, 0.6);
  const pit = add(buildEffigyPit(V.pit.r), V.pit.x, FLOOR - 0.05, V.pit.z, 0.3, 1);
  pit.name = 'grimthresh-effigy-pit';
  lamp(V.pit.x, FLOOR + 1.6, V.pit.z, 0xff5a1a, 10, 1);
  // A last warmth in the sun-wheel where Grimthresh stands, so the middle of the hall is never black.
  pools.push({ x: V.nest.x, y: FLOOR + 0.5, z: V.nest.z, color: 0xffa050, r: 13, k: 0.45, floor: true });

  /* ------------------------------ the hall's gallery ------------------------------ */
  // Round the far half of the hall, either side of the wheel, the barn's loft gallery still hangs on the wall: a
  // boarded walk on joists and braces behind a rail, a lantern under every joist, tithe banners and drying sheaves
  // hung from it. All of it is merged into the walls' mesh; the lanterns light the wall and the floor's rim.
  const GALLERY_Y = FLOOR + 6.3;
  const gallery = [];
  {
    const N = 16;
    const a0 = Math.PI + 0.3;
    const a1 = Math.PI * 2 - 0.3;
    const rim = (a, r) => [V.hall.x + Math.cos(a) * r, V.hall.z + (Math.sin(a) * r) / 1.05];
    const R0 = V.hall.r - 0.55;
    for (let k = 0; k < N; k++) {
      const aA = a0 + ((a1 - a0) * k) / N;
      const aB = a0 + ((a1 - a0) * (k + 1)) / N;
      if (Math.abs((aA + aB) / 2 - Math.PI * 1.5) < 0.26) continue;
      gallery.push({ k, A: [rim(aA, R0 + 0.3), rim(aA, R0 - 0.8), rim(aA, R0 - 1.7)], B: [rim(aB, R0 + 0.3), rim(aB, R0 - 0.8), rim(aB, R0 - 1.7)] });
      const [lx, lz] = rim(aA, R0 - 1.9);
      lamp(lx, GALLERY_Y - 1.1, lz, 0xffa848, 7, 0.7, false, false);
    }
  }
  dressing.push((S) => {
    const y = GALLERY_Y;
    for (const { k, A, B } of gallery) {
      const mid = (p, q, t = 0.5) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      // The walk: three runs of board on a joist at each end.
      for (let b = 0; b < 3; b++) {
        const t = 0.17 + b * 0.33;
        const pa = mid(A[0], A[2], t);
        const pb = mid(B[0], B[2], t);
        S.beam([pa[0], y, pa[1]], [pb[0], y, pb[1]], 0.62, 0.12, WOOD_R[2 + ((k + b) % 3 === 0 ? 1 : 0) + (b === 1 ? 1 : 0)], WOOD_R[1]);
      }
      S.beam([A[0][0], y - 0.32, A[0][1]], [A[2][0], y - 0.32, A[2][1]], 0.34, 0.32, WOOD_R[3], WOOD_R[1]);
      // A brace from the wall up under the joist's end.
      S.beam([A[0][0], y - 2.2, A[0][1]], [A[2][0], y - 0.5, A[2][1]], 0.26, 0.24, WOOD_R[2], WOOD_R[1]);
      // The rail: a post at the joist, a hand rail and a mid rail to the next one.
      S.post(A[2][0], y, y + 1.15, A[2][1], 0.2, WOOD_R[3], WOOD_R[2]);
      for (const [ry, rw] of [[1.05, 0.14], [0.55, 0.1]]) S.beam([A[2][0], y + ry, A[2][1]], [B[2][0], y + ry, B[2][1]], rw, rw, WOOD_R[4], WOOD_R[2]);
      // A lantern under the joist's end: an iron hook, a lit box.
      S.block(A[2][0], y - 0.62, y - 0.3, A[2][1], 0.06, IRON_R[1]);
      S.block(A[2][0], y - 1.2, y - 0.62, A[2][1], 0.46, k % 2 ? 0xd07a10 : 0xd89420, 0.5);
      S.block(A[2][0], y - 1.26, y - 1.2, A[2][1], 0.54, IRON_R[1]);
      const p0 = mid(A[2], B[2], 0.2);
      const p1 = mid(A[2], B[2], 0.8);
      if (k % 2 === 0) {
        // A tithe banner over the rail: barn red, a mustard head and a mustard sheaf, its foot torn into tails.
        const fall = 3.1 + (k % 3) * 0.3;
        const q0 = mid(A[2], B[2], 0.28);
        const q1 = mid(A[2], B[2], 0.72);
        const out = [(q0[0] + q1[0]) / 2 - V.hall.x, (q0[1] + q1[1]) / 2 - V.hall.z];
        const ol = Math.hypot(out[0], out[1]);
        const nx = (-out[0] / ol) * 0.1;
        const nz = (-out[1] / ol) * 0.1;
        const Q = (p, t = 0) => [p[0] + nx * (1 + t), 0, p[1] + nz * (1 + t)];
        const slab = (pa, pb, ya, yb, c, t = 0) => {
          const a = Q(pa, t);
          const b = Q(pb, t);
          S.beam([a[0], ya, a[2]], [b[0], ya, b[2]], 0.06, yb - ya, c, c);
        };
        slab(q0, q1, y + 1.1 - fall, y + 1.12, 0xa84430);
        slab(q0, q1, y + 0.7, y + 1.14, 0xe0b440, 0.4);
        // The sheaf: a broad head, a waist tied in, a spread foot.
        slab(mid(q0, q1, 0.24), mid(q0, q1, 0.76), y - 0.35, y + 0.2, 0xf0d470, 0.4);
        slab(mid(q0, q1, 0.32), mid(q0, q1, 0.68), y - 0.6, y - 0.35, 0xe0b440, 0.4);
        slab(mid(q0, q1, 0.42), mid(q0, q1, 0.58), y - 0.8, y - 0.6, 0x5e2218, 0.6);
        slab(mid(q0, q1, 0.3), mid(q0, q1, 0.7), y - 1.35, y - 0.8, 0xe0b440, 0.4);
        for (let tl = 0; tl < 3; tl++) slab(mid(q0, q1, tl / 3 + 0.03), mid(q0, q1, (tl + 1) / 3 - 0.03), y + 1.1 - fall - 0.5 - ((tl + k) % 3) * 0.3, y + 1.1 - fall, 0x8a3626);
      } else {
        // Sheaves hung head-down to dry, and a corn dolly between them.
        for (let q = 0; q < 4; q++) {
          const p = mid(p0, p1, q / 3);
          const drop = 0.5 + ((q + k) % 3) * 0.25;
          S.block(p[0], y - drop, y, p[1], 0.05, 0x8a6c44);
          S.block(p[0], y - drop - 0.85, y - drop, p[1], 0.34, q % 2 ? STRAW_R[3] : STRAW_R[2]);
          S.block(p[0], y - drop - 0.5, y - drop - 0.42, p[1], 0.4, C.twine);
          S.block(p[0], y - drop - 1.25, y - drop - 0.85, p[1], 0.5, q % 2 ? C.grain : C.grainHi);
        }
      }
    }
  });

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'grimthresh-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  const exitGate = group.getObjectByName('grimthresh-den-gate');
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lamp(gateX, FLOOR + 2.5, gateZ - 4, 0xffd8a0, 7, 0.6);

  /* ------------------------------ shafts of light ------------------------------ */
  // Dusk light falls in through the holes the fire burned in the barn floor overhead.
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
        float ray = 0.55 + 0.45 * sin(vUv.x * 30.0 + sin(uTime * 0.3 + vUv.x * 9.0) * 2.0);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.4) * ray * 0.1;
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * a, a);
      }`,
  });
  const shafts = [];
  for (const [dx, dz, r0, r1] of SHAFTS) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 24, 20, 1, true), shaftMat);
    shaft.position.set(V.hall.x + dx, FLOOR + 12, V.hall.z + dz);
    shaft.rotation.z = 0.1;
    shaft.name = 'grimthresh-light-shaft';
    shaft.renderOrder = 5;
    group.add(shaft);
    shafts.push(shaft);
    lights.push({ x: V.hall.x + dx, y: FLOOR + 6, z: V.hall.z + dz, color: 0xffc890 });
    // The dusk it lets in lies on the boards as a pale pool (at night, when the hall is at its darkest, too).
    pools.push({ x: V.hall.x + dx + 1.2, y: FLOOR + 0.5, z: V.hall.z + dz, color: 0xffc890, r: r1 * 2.2, k: 0.5, floor: true });
  }

  /* ------------------------------ the loft over the walls ------------------------------ */
  // The cellar walls end under the barn's loft, and the game's camera looks down on it. Its boards, thatch and
  // frame are painted (sheafLoftAt); what stands on it is here: strings of harvest lanterns slung across the way
  // from wall to wall, tie beams run out over the edge, king-post trusses further back, crows, and the stored
  // harvest (stooks, sacks and bales) stood along the walls' tops.
  const LANTERN = [0xd07a10, 0xc45a0c, 0xd89420];
  /** The wall top to hang a string from, walking out from (lx, lz) along (nx, nz), or null if the way is too wide. */
  const stringEnd = (lx, lz, nx, nz, reach = 12) => {
    for (let t = 1.5; t < reach; t += 0.25) {
      const qx = Math.floor(lx + nx * t);
      const qz = Math.floor(lz + nz * t);
      if (qx < 0 || qz < 0 || qx >= W || qz >= D) return null;
      if (ground[qz * W + qx]) continue;
      const ex = OX + lx + nx * (t + 0.5);
      const ez = OZ + lz + nz * (t + 0.5);
      const q = Math.floor(ez - OZ) * W + Math.floor(ex - OX);
      return [ex, deck[q] ?? sample(ex, ez), ez];
    }
    return null;
  };
  // One string between every two granary frames down the way.
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 12; s < len - 1; s += 14) {
      const lx = ax + (bx - ax) * (s / len);
      const lz = az + (bz - az) * (s / len);
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      const along = Math.atan2(bx - ax, bz - az);
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      const a = stringEnd(lx, lz, nx, nz);
      const b = stringEnd(lx, lz, -nx, -nz);
      if (!a || !b) continue;
      strings.push({ a, b, sag: 1.0, step: 1.2 });
      lamp(OX + lx, FLOOR + 4.6, OZ + lz, 0xffb458, 8, 0.75, true, false);
    }
  }
  // Two strings crossed over each threshing floor.
  V.hollows.forEach(([px, pz], h) => {
    for (const turn of [0.5, 0.5 + Math.PI / 2]) {
      const ang = turn + h * 0.7;
      const a = stringEnd(px, pz, Math.cos(ang), Math.sin(ang), 16);
      const b = stringEnd(px, pz, -Math.cos(ang), -Math.sin(ang), 16);
      if (a && b) strings.push({ a, b, sag: 1.6, step: 1.5 });
    }
  });
  dressing.push((S) => {
    const twineC = 0x4a3a24;
    strings.forEach(({ a, b, sag, step, pole = 1.5 }, sn) => {
      const A = [a[0], a[1] + pole, a[2]];
      const B = [b[0], b[1] + pole, b[2]];
      for (const e of [a, b]) S.post(e[0], e[1] - 0.3, e[1] + pole + 0.1, e[2], 0.18, WOOD_R[3], WOOD_R[2]);
      const n = Math.max(3, Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) / step));
      let prev = A;
      for (let q = 1; q <= n; q++) {
        const t = q / n;
        const pt = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
        S.beam(prev, pt, 0.05, 0.05, twineC);
        prev = pt;
        if (q === n) break;
        // A paper lantern on the cord: a lit box under a dark cap.
        const colr = LANTERN[(q + sn) % 3];
        S.block(pt[0], pt[1] - 0.5, pt[1] - 0.06, pt[2], 0.4, colr, 0.42);
        S.block(pt[0], pt[1] - 0.06, pt[1] + 0.02, pt[2], 0.16, IRON_R[1]);
      }
    });
    // Tie beams run out over the edge of the wall, here and there a truss behind, a crow on some.
    const crow = [buildLoftCrow(1), buildLoftCrow(2)];
    let beamN = 0;
    for (let z = 2; z < D - 2; z++)
      for (let x = 2; x < W - 2; x++) {
        const i = z * W + x;
        if (loft[i] !== 1 || (x + z) % 2 || hash3(x, 3, z, 997) > 0.24) continue;
        const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => ground[(z + dz) * W + x + dx]);
        if (!out) continue;
        const [ox, oz] = out;
        // Back from the edge as far as the wall goes on, up to seven strides.
        let run = 0;
        let top = 0;
        const want = 4 + Math.floor(hash3(x, 4, z, 998) * 4);
        while (run < want) {
          const qx = x - ox * run;
          const qz = z - oz * run;
          if (qx < 1 || qz < 1 || qx >= W - 1 || qz >= D - 1 || !loft[qz * W + qx]) break;
          top = Math.max(top, deck[qz * W + qx]);
          run++;
        }
        if (run < 3) continue;
        const y = top + 0.06;
        const a = [OX + x + 0.5 + ox * 0.85, y, OZ + z + 0.5 + oz * 0.85];
        const b = [OX + x + 0.5 - ox * (run - 0.6), y, OZ + z + 0.5 - oz * (run - 0.6)];
        const tone = beamN % 3;
        S.beam(a, b, 0.46, 0.4, WOOD_R[2 + (tone ? 1 : 0)], tone === 2 ? CHAR_R[3] : WOOD_R[1]);
        // An iron strap near its end, and something hung from the end over the way.
        const e1 = [a[0] - ox * 0.3, y + 0.39, a[2] - oz * 0.3];
        S.beam(e1, [e1[0] - ox * 0.14, y + 0.39, e1[2] - oz * 0.14], 0.5, 0.03, IRON_R[2], IRON_R[1]);
        if (beamN % 2 === 0) {
          // A sheaf tied up by its butt.
          S.post(a[0] - ox * 0.12, y - 0.28, y, a[2] - oz * 0.12, 0.05, twineC);
          S.post(a[0] - ox * 0.12, y - 1.0, y - 0.28, a[2] - oz * 0.12, 0.3, STRAW_R[3], STRAW_R[2]);
          S.post(a[0] - ox * 0.12, y - 1.3, y - 1.0, a[2] - oz * 0.12, 0.42, C.grainHi, C.grain);
        }
        if (run >= 5 && beamN % 3 === 1) {
          // A king-post truss standing on it, two strides back from the edge.
          const m = [OX + x + 0.5 - ox * 3, y + 0.4, OZ + z + 0.5 - oz * 3];
          const px = -oz;
          const pz = ox;
          const peak = [m[0], m[1] + 1.9, m[2]];
          S.post(m[0], m[1], peak[1], m[2], 0.3, WOOD_R[2], WOOD_R[1]);
          for (const sd of [-1, 1]) {
            const foot = [m[0] + px * sd * 2.4, m[1] - 0.25, m[2] + pz * sd * 2.4];
            S.beam(foot, [peak[0], peak[1] - 0.2, peak[2]], 0.28, 0.26, WOOD_R[3], WOOD_R[1]);
          }
          S.beam([m[0] - px * 2.6, m[1] - 0.28, m[2] - pz * 2.6], [m[0] + px * 2.6, m[1] - 0.28, m[2] + pz * 2.6], 0.34, 0.3, WOOD_R[2], WOOD_R[1]);
        }
        if (beamN % 4 === 2) S.bake(crow[beamN % 2], a[0] - ox * 0.9, y + 0.4, a[2] - oz * 0.9, Math.atan2(ox, oz) + (beamN % 3 - 1) * 0.5, 1);
        beamN++;
      }
  });
  // The stored harvest along the walls' tops, one cell back from the edge.
  let storeN = 0;
  for (let z = 3; z < D - 3; z++)
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (loft[i] !== 2 || hash3(x, 6, z, 999) > 0.07 || (x * 3 + z) % 3) continue;
      let lo = Infinity;
      let hi = 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const q = (z + dz) * W + x + dx;
          if (ground[q]) continue;
          lo = Math.min(lo, deck[q]);
          hi = Math.max(hi, deck[q]);
        }
      if (hi - lo > 0.6) continue;
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      const pick = storeN % 5;
      if (pick === 0 || pick === 3) put(stooks[storeN % 2], wx, hi - 0.05, wz, storeN * 1.3, 0.8);
      else if (pick === 1) put(sacks[storeN % 3], wx, hi - 0.05, wz, outward(x, z), 0.8);
      else if (pick === 2) put(bales[storeN % 3], wx, hi - 0.05, wz, storeN * 0.9, 0.62);
      else put(gourds[storeN % 3], wx, hi - 0.05, wz, outward(x, z), 0.9);
      storeN++;
    }

  /* ------------------------------ instanced props ------------------------------ */
  const lamplit = lamplitMaterial();
  const spot = new THREE.Vector3();
  for (const { part, at } of batches.values()) {
    let geo = part.geo;
    if (part.kind !== 'glow') {
      // The same buffers, with each copy's share of the lamplight alongside.
      geo = new THREE.BufferGeometry();
      geo.setIndex(part.geo.index);
      for (const name of Object.keys(part.geo.attributes)) geo.setAttribute(name, part.geo.attributes[name]);
      geo.boundingBox = part.geo.boundingBox;
      geo.boundingSphere = part.geo.boundingSphere;
      geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(at.map((m) => {
        spot.setFromMatrixPosition(m);
        return lampGlow(pools, spot.x, spot.y + 1.2, spot.z) * 0.8;
      })), 1));
    }
    const mesh = new THREE.InstancedMesh(geo, part.kind === 'glow' ? world.mats.glow : lamplit, at.length);
    at.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    mesh.name = 'grimthresh-props';
    group.add(mesh);
  }

  /* ------------------------------ walls and floor ------------------------------ */
  const scenery = makeScenery(pools);
  buildCladding(scenery, open, hall, deck, pools, loft);
  for (const emit of dressing) emit(scenery);
  for (const geo of scenery.finish()) {
    const mesh = new THREE.Mesh(geo, lamplit);
    mesh.name = 'grimthresh-walls';
    group.add(mesh);
  }
  const laid = layFloor(ground, boarded, pools, deck, loft);
  group.add(laid.mesh);

  // Halos: a soft glow in the dusty air round every lantern and candle. One draw; no lights.
  const haloGeo = new THREE.BufferGeometry();
  const glows = pools.filter((q) => !q.floor);
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(glows.flatMap((q) => [q.x, q.y, q.z]), 3));
  haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(glows.flatMap((q) => new THREE.Color(q.color).toArray()), 3));
  haloGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(glows.map((q) => q.r * 0.42), 1));
  haloGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(glows.map((q, k) => hash3(k, 7, 1, 931) * 6.283), 1));
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uScale: { value: 600 }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aPhase; uniform float uScale; uniform float uTime;
      varying vec3 vCol; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(aSize * uScale / -mv.z, 220.0);
        vCol = color;
        vA = (0.86 + 0.14 * sin(uTime * 6.0 + aPhase) * sin(uTime * 2.3 + aPhase * 2.0)) * smoothstep(70.0, 40.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float a = (1.0 - d) * (1.0 - d) * 0.22 * vA; gl_FragColor = vec4(vCol * a, a); }`,
  });
  const halos = new THREE.Points(haloGeo, haloMat);
  halos.frustumCulled = false;
  halos.renderOrder = 4;
  halos.name = 'grimthresh-halos';
  group.add(halos);

  /* ------------------------------- particles ------------------------------- */
  // Chaff and dust drifting in the air down the way, and embers rising from the pit and floating up the shafts.
  const BITS = 300;
  const openCells = [];
  const hallCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (hall[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 16) hallCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e25);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.ember = k % 3 === 0;
    if (s.ember && k % 2 === 0) {
      // From the pit.
      s.x = V.pit.x + (R() - 0.5) * V.pit.r * 1.6;
      s.z = V.pit.z + (R() - 0.5) * V.pit.r * 1.6;
      s.y = FLOOR + 0.3;
    } else {
      const cells = s.ember ? hallCells : openCells;
      const i = cells[Math.floor(R() * cells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = s.ember ? FLOOR + 0.5 + R() * 6 : FLOOR + 0.4 + R() * 4;
    }
    s.vy = s.ember ? 0.6 + R() * 1.1 : (R() - 0.5) * 0.3;
    s.max = s.ember ? 3 + R() * 4 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 3 === 0 ? [1.0, 0.5, 0.15] : k % 3 === 1 ? [1.0, 0.84, 0.46] : [0.9, 0.74, 0.44], k * 3);
    size[k] = k % 3 === 0 ? 0.07 + F() * 0.07 : 0.08 + F() * 0.1;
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
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const minimap = paintSheafMap(open, hall, floor);

  return {
    kind: 'grimthresh',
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
    area: 'Hollin Fields',
    areaBanner: ['Falenstine Marches', 'Hollin Fields'],
    hint: `The Last Sheaf — the lair of Grimthresh, the Wicker Harvester, under the burned tithe barn. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Strawlings stand on the threshing floors. Grimthresh, the Wicker Harvester, waits in the harvest hall. Mind his scythe: it reaps all the way round.',
    /** What stands where: the Strawlings down the way, then Grimthresh in the harvest hall. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'strawling', x, z, delay: 30 })),
      { type: 'grimthresh', x: V.nest.x, z: V.nest.z, delay: 120 },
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
     * Drifts the chaff and the embers. Called every frame while the cellars are on screen. `at` is the hunter: the
     * granary frame over them (and the next one back, where the follow camera looks down through it) steps aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (game?.sky) game.sky.denMood = MOOD;
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side (as in the Drowned Fen).
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      if (at && game?.camera) {
        for (const { g } of perchSight) g.visible = true;
        stepAside(perchSight, game.camera.position, at, 2.4);
        // And one that stands between the camera and the hunter further off.
        stepAside(archSight, game.camera.position, at, 3.6);
      }
      shaftMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      // The candlelight wavers on World 1's clock, the same for everyone.
      haloMat.uniforms.uTime.value = T % 3600;
      laid.flicker.value = 0.93 + 0.07 * Math.sin((T % 3600) * 5.3) * Math.sin((T % 3600) * 1.7);
      const move = (s, dt) => {
        s.age += dt;
        const wob = s.ember ? 0.4 : 0.5;
        s.x += Math.sin(s.age * 1.5 + s.phase) * wob * dt;
        s.y += (s.vy + (s.ember ? 0 : Math.sin(s.age * 1.9 + s.phase) * 0.2)) * dt;
        s.z += Math.cos(s.age * 1.2 + s.phase) * wob * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Embers flicker; chaff just glints as it turns.
        life[k] = s.ember ? fade * (0.5 + 0.5 * Math.max(0, Math.sin(s.age * 9 + s.phase * 3))) : fade * 0.4;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintSheafMap(open, hall, floor) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = floor[i] ? [176, 140, 80] : hall[i] ? [150, 122, 70] : open[i] ? [122, 100, 62] : [36, 28, 20];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(V.altar.x - OX - 4, V.altar.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#ff3a10';
  ctx.fillRect(V.pit.x - OX - 2, V.pit.z - OZ - 2, 4, 4);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate in Hollin Fields ------------------------------- */

const BARN_OUT = [0x5a2219, 0x7c3022, 0x963e2a, 0xac4e34];
const FRAME_R = [0x4a321c, 0x6c4c2c, 0x8a6840, 0xa68656];
const THATCH_R = [0x4e3c18, 0x6e5622, 0x8e722e, 0xaa8c3c, 0xc4a650, 0xd8be6c];

/**
 * The burned tithe barn: a great timber-framed barn, its gable higher than the rune gate that stands in its
 * doorway. The frame still stands: posts, tie beams, braces and rafters of oak, barn-red boards between them. The
 * thatch sags along the ridge and has holes in it down to the rafters; the far corner, where the fire took, is
 * burned to charred ribs and ragged wall stubs. A lantern burns either side of the door and the loft window over it
 * is lit from within, under the hoist beam; crows sit along the ridge. Model +z is out through the doorway; origin
 * at the doorway.
 */
function buildBarnRuin() {
  const L = 68;
  const H = 58;
  const T = 58;
  const M = new VoxelModel(L, H, T);
  const cx = 34;
  const front = 51;
  const back = 4;
  const left = 4;
  const right = 63;
  const door = 15;
  const EAVE = 23;
  const span = front - back;
  /** The roof's height over (x, z): pitched from the eaves to the ridge, the ridge sagging between the gables. */
  const sag = (z) => Math.sin(Math.max(0, Math.min(1, (z - back) / span)) * Math.PI) * 4.2;
  const roofY = (x, z) => {
    const d = Math.abs(x + 0.5 - cx);
    return 21 + (32.5 - d) * 0.9 - sag(z) * (1 - d / 32.5);
  };
  /** How burned (0 sound, 1 gone): the fire took at the back corner on the right and ran up the roof. */
  const burn = (x, y, z) => 1.3 - Math.hypot(x - right, (z - back - 6) * 0.9) / 30 + y * 0.004;
  /** Whether thatch still lies on the roof at (x, z). */
  const thatched = (x, z) => {
    if (z < back - 2 || z > front + 4 || x < 1 || x > L - 2) return false;
    const n = vnoise(x * 0.11, z * 0.11, 941);
    if (burn(x, 30, z) + (n - 0.5) * 0.5 > 0.72) return false;
    // Holes rotted through: one big one in the left slope, smaller ones elsewhere.
    if (Math.hypot(x - (cx - 15), (z - 27) * 0.8) < 5.2 + (vnoise(x * 0.4, z * 0.4, 942) - 0.5) * 3) return false;
    if (Math.hypot(x - (cx + 12), (z - 43) * 0.9) < 3.2 + (vnoise(x * 0.4, z * 0.4, 943) - 0.5) * 2) return false;
    return n < 0.8;
  };
  const setC = (x, y, z, v) => {
    if (typeof v === 'object') M.set(x, y, z, v.c, v.g);
    else M.set(x, y, z, v);
  };
  /** Sound oak, or charred where the fire reached. */
  const timber = (x, y, z, along, seed) => {
    const b = burn(x, y, z);
    if (b > 0.62) return charred(x, y, z, seed, b > 0.8 ? 0.05 : 0.012);
    return FRAME_R[1 + ((hash3(along >> 3, seed, 1, 944) * 2.99) | 0)];
  };
  /** A wall board at (x, y, z): barn red, weathered bare in places, scorched and then charred toward the fire. */
  const board = (x, y, z, along, seed) => {
    const bd = Math.floor(along / 4);
    const b = burn(x, y, z) + (hash3(bd, 0, 0, seed + 3) - 0.5) * 0.2;
    if (b > 0.78) return charred(x, y, z, seed, 0.03);
    if (along % 4 === 0) return b > 0.6 ? CHAR_R[1] : 0x30140e;
    if (b > 0.6) return ramp(CHAR_R, 2.6 + (hash3(bd, y >> 3, 0, seed + 4) - 0.5) * 2.4);
    if (y < 4) return BARN_OUT[0];
    const bare = hash3(bd, 1, 0, seed + 5) > 0.74;
    if (bare) return FRAME_R[(hash3(bd, y >> 4, 2, seed + 6) * 1.99) | 0];
    return BARN_OUT[1 + ((hash3(bd, y >> 3, 1, seed + 5) * 2.99) | 0)];
  };

  // Stone footings all round.
  for (let z = back; z <= front; z++)
    for (let x = left; x <= right; x++) {
      if (x !== left && x !== right && z !== back && z !== front) continue;
      if (z === front && Math.abs(x + 0.5 - cx) < door) continue;
      for (let y = 0; y < 3; y++) M.set(x, y, z, hash3(x >> 2, y, z >> 2, 943) > 0.5 ? EARTH.stone : hash3(x >> 2, y, z >> 2, 945) > 0.5 ? EARTH.stoneHi : EARTH.stoneLo);
    }
  // How high each wall still stands.
  const topFront = (x) => Math.floor(roofY(x, front)) - 2;
  const topBack = (x) => Math.min(Math.floor(roofY(x, back)) - 2, Math.round((x < cx ? 13 : 5) + vnoise(x * 0.16, 2, 946) * (x < cx ? 22 : 9)));
  const topSide = (x, z) => (x === left ? EAVE - (vnoise(z * 0.2, 3, 947) > 0.74 ? 4 : 0) : z > 31 ? EAVE : Math.round(3 + vnoise(z * 0.22, 4, 948) * 3 + Math.max(0, z - 27) * 4.5));
  for (let x = left; x <= right; x++) {
    const dx = Math.abs(x + 0.5 - cx);
    for (let y = 3; y < topFront(x); y++) {
      if (dx < door && y < 31) continue;
      // The loft window.
      if (dx < 4 && y >= 36 && y <= 43) continue;
      // Boards gone from the gable on the burned side: gaps of dark.
      if (x > cx + 8 && y > 27 && hash3(Math.floor(x / 4), 5, 0, 949) > 0.7 && hash3(Math.floor(x / 4), y >> 3, 1, 949) > 0.35) continue;
      setC(x, y, front, board(x, y, front, x, 945));
    }
    for (let y = 3; y < topBack(x); y++) setC(x, y, back, board(x, y, back, x, 946));
  }
  for (let z = back; z <= front; z++)
    for (const x of [left, right]) for (let y = 3; y < topSide(x, z); y++) setC(x, y, z, board(x, y, z, z, 947));

  // The frame. Posts: the corners, the door posts and one under every tie beam.
  const FRAMES = [12, 20, 28, 36, 44];
  const post = (px, pz, top, seed) => {
    for (let y = 0; y < top; y++)
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) setC(px + dx, y, pz + dz, timber(px + dx, y, pz + dz, y, seed));
  };
  post(left, front, EAVE + 1, 951);
  post(right, front, EAVE + 1, 952);
  post(left, back, Math.min(EAVE + 1, topBack(left) + 6), 953);
  post(right, back, 9, 954);
  post(cx - door - 1, front, 33, 955);
  post(cx + door, front, 33, 956);
  for (const z of FRAMES) {
    post(left, z, EAVE + 1, 957 + z);
    post(right, z, z > 31 ? EAVE + 1 : Math.max(5, topSide(right, z) + 4), 958 + z);
  }
  // On the front: the lintel over the door, the tie beam at the eaves, a collar higher up and braces between.
  for (let x = left; x <= right; x++) {
    const dx = Math.abs(x + 0.5 - cx);
    for (let dz = 0; dz <= 1; dz++) {
      if (dx < door + 2) for (let y = 31; y <= 33; y++) setC(x, y, front + dz, timber(x, y, front, x, 959));
      else for (let y = EAVE; y <= EAVE + 1; y++) setC(x, y, front + dz, timber(x, y, front, x, 960));
      if (dx < 11) for (let y = 44; y <= 45; y++) if (y < topFront(x) + 1) setC(x, y, front + dz, timber(x, y, front, x, 961));
    }
  }
  // King post, and a brace from each door post's head out to the eaves post.
  for (let y = 46; y < topFront(cx); y++) for (const x of [cx - 1, cx]) setC(x, y, front + 1, timber(x, y, front, y, 962));
  for (const sd of [-1, 1])
    for (let k = 0; k <= 12; k++) {
      const x = Math.round(cx - 0.5 + sd * (door + 2 + k));
      const y = 21 - Math.round(k * 0.9);
      for (let dy = 0; dy < 2; dy++) setC(x, y + dy, front + 1, timber(x, y, front, k, 963));
    }
  // The gable's own rafters, proud of the boards, and the barge boards under the thatch's edge.
  for (let x = 2; x <= L - 3; x++) {
    const y = Math.floor(roofY(x, front)) - 2;
    for (let dy = 0; dy < 2; dy++) setC(x, y + dy, front + 1, timber(x, y, front, x, 964));
  }

  // The loft window: an oak frame, lit from within, one shutter hanging by a hinge; the hoist beam over it.
  for (let x = cx - 5; x <= cx + 4; x++)
    for (let y = 35; y <= 44; y++) {
      const edge = x === cx - 5 || x === cx + 4 || y === 35 || y === 44;
      if (edge) M.set(x, y, front + 1, FRAME_R[2 + ((x + y) & 1)]);
      else if (x === cx - 1 || x === cx || y === 40) M.set(x, y, front, FRAME_R[0]);
      else M.set(x, y, front - 1, y > 41 ? C.flameCore : y > 38 ? C.flameHi : C.flame, true);
    }
  for (let x = cx - 10; x <= cx - 6; x++) for (let y = 34; y <= 42; y++) M.set(x, y - (cx - 6 - x > 2 ? 1 : 0), front + 1, y === 36 || y === 41 ? IRON_R[2] : BARN_OUT[2 + (x & 1)]);
  for (let z = front - 2; z <= front + 5; z++) for (const x of [cx - 1, cx]) for (let y = 46; y <= 47; y++) M.set(x, y, z, FRAME_R[1 + (z & 1)]);
  for (let y = 43; y < 46; y++) M.set(cx, y, front + 5, C.twine);
  M.set(cx, 42, front + 5, IRON_R[3]);
  M.set(cx - 1, 42, front + 5, IRON_R[3]);
  M.set(cx - 1, 43, front + 5, IRON_R[2]);
  // A lantern on an iron bracket either side of the door.
  for (const sd of [-1, 1]) {
    const x = Math.round(cx - 0.5 + sd * 23);
    for (let k = 0; k < 5; k++) M.set(x, 22, front + 1 + k, IRON_R[1]);
    M.set(x, 21, front + 1, IRON_R[1]);
    M.set(x, 20, front + 1, IRON_R[1]);
    lanternAt(M, x, 22, front + 4);
  }

  // Tie beams across the barn and the rafters on them, a ridge beam and a purlin each side.
  for (const z of FRAMES)
    for (let x = left; x <= right; x++) {
      if (burn(x, EAVE, z) > 0.95 && hash3(x >> 2, z, 0, 965) > 0.3) continue;
      for (let dz = 0; dz < 2; dz++) for (let y = EAVE; y <= EAVE + 1; y++) setC(x, y, z + dz, timber(x, y, z, x, 966));
    }
  for (const z of [back, ...FRAMES, front - 2])
    for (let x = 2; x <= L - 3; x++) {
      const y = Math.floor(roofY(x, z)) - 2;
      const b = burn(x, y, z);
      // Burned through part way up: a rib standing, then nothing.
      if (b > 0.9 && hash3(x >> 3, z, 1, 967) > 0.45) continue;
      if (z === back && y > topBack(Math.max(left, Math.min(right, x))) + 8) continue;
      for (let dz = 0; dz < 2; dz++) for (let dy = -1; dy <= 0; dy++) setC(x, y + dy, z + dz, timber(x, y, z, x, 968));
    }
  for (let z = back; z <= front + 2; z++) {
    for (const x of [cx - 1, cx]) {
      const y = Math.floor(roofY(x, z)) - 2;
      if (burn(x, y, z) < 0.86) for (let dy = -1; dy <= 0; dy++) setC(x, y + dy, z, timber(x, y, z, z, 969));
    }
    for (const x of [cx - 17, cx + 16]) {
      const y = Math.floor(roofY(x, z)) - 3;
      if (burn(x, y, z) < 0.92) setC(x, y, z, timber(x, y, z, z, 970));
    }
  }
  // The thatch: courses of reed with a shadow under each, weathered grey-green toward the eaves, scorched round the
  // holes; a ridge roll bound with hazel on top.
  for (let z = back - 2; z <= front + 4; z++)
    for (let x = 1; x <= L - 2; x++) {
      if (!thatched(x, z)) continue;
      const d = Math.abs(x + 0.5 - cx);
      const y = Math.floor(roofY(x, z));
      const course = Math.floor((32.5 - d) / 3.4);
      const low = (32.5 - d) % 3.4 < 1;
      const edge = !thatched(x - 2, z) || !thatched(x + 2, z) || !thatched(x, z - 2) || !thatched(x, z + 2);
      const scorched = edge && burn(x, y, z) > 0.4;
      let col;
      if (scorched) col = hash3(x, 1, z, 971) > 0.9 ? { c: C.ember, g: true } : CHAR_R[2 + ((x + z) & 1)];
      else if (edge) col = THATCH_R[0];
      else if (low) col = THATCH_R[1];
      else if (d > 22 && hash3(x >> 2, 2, z >> 3, 972) > 0.6) col = (z >> 2) & 1 ? 0x6e6e3a : 0x5a6234;
      else col = THATCH_R[2 + ((course + (hash3(course, 3, z >> 3, 973) > 0.6 ? 1 : 0)) % 3) + (d < 8 ? 1 : 0)];
      setC(x, y, z, col);
      M.set(x, y - 1, z, THATCH_R[1]);
      if (d < 2.6) {
        const tie = (z + 200) % 6 === 0;
        M.set(x, y + 1, z, tie ? FRAME_R[0] : THATCH_R[4 + ((z >> 1) & 1)]);
        if (d < 1.2) M.set(x, y + 2, z, tie ? FRAME_R[0] : THATCH_R[5]);
      }
    }
  // Crows along the ridge, and one on the hoist.
  for (const [z, dir, sd] of [[45, 1, 0], [38, -1, 1], [30, 1, -1]]) crowAt(M, cx + sd, Math.floor(roofY(cx, z)) + 3, z, 974 + z, dir);
  crowAt(M, cx, 48, front + 3, 975, 1);

  // Inside: ash on the floor and burned hay heaped where the roof came down, still smouldering; the loft floor
  // still boarded over the front bay, with the year's sheaves on it.
  for (let z = back + 1; z < front; z++)
    for (let x = left + 1; x < right; x++) {
      const v = vnoise(x * 0.15, z * 0.15, 954);
      const b = burn(x, 0, z);
      // (Not where the cart lies.)
      const hgt = v > 0.5 && b > 0.35 && !(x > 42 && z > 12 && z < 31) ? Math.round((v - 0.5) * 12) : 0;
      M.set(x, 0, z, b > 0.5 ? ((x >> 1) + (z >> 1)) & 1 ? C.ash : 0x4a443e : WOOD_R[1 + ((x >> 2) & 1)]);
      for (let y = 1; y <= hgt; y++) {
        const e = hash3(x, y, z, 957);
        if (y === hgt && e > 0.9) M.set(x, y, z, C.ember, true);
        else M.set(x, y, z, y === hgt && e > 0.5 ? C.ashHi : e > 0.6 ? C.strawLo : C.char);
      }
      if (z > 36) M.set(x, EAVE + 2, z, WOOD_R[1 + ((x >> 2) % 3)]);
    }
  for (let k = 0; k < 7; k++) {
    const x = left + 6 + k * 8;
    tubeM(M, line([x, EAVE + 3, 40], [x + 1, EAVE + 11, 44], 10), 2.3, (t, d, xx, y, z) => (t > 0.7 ? C.grain : Math.abs(t - 0.4) < 0.08 ? C.twine : strawCol(xx + z, y, 958)));
  }
  // The ridge beam of the burned bays, fallen across the floor.
  tubeM(M, line([left + 6, 2, 10], [cx + 6, 13, 34], 50), 1.5, (t, d, x, y, z) => charred(x, y, z, 953, 0.04));
  // The broken floor inside the door, falling away into the dark under the barn: the way down.
  for (let z = front - 14; z < front - 1; z++)
    for (let x = cx - 9; x < cx + 9; x++) {
      if (Math.hypot((x + 0.5 - cx) / 9, (z + 0.5 - (front - 7)) / 6.5) > 1) continue;
      M.set(x, 0, z, 0x0c0806);
      for (let y = 1; y < 6; y++) M.clear(x, y, z);
    }
  return bundle([[M, 0.25, cx, 0, front + 3.5]]);
}

/**
 * A tithe cart tipped back on its tail in the barn's burned bay, its shafts in the air over the wall stub, one
 * wheel still on its axle and the load slid out behind it. Model +x is the way the shafts point.
 */
function buildBrokenCart() {
  const L = 46;
  const H = 34;
  const T = 30;
  const M = new VoxelModel(L, H, T);
  const zc = 14;
  const th = 0.5;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  /** Bed coordinates (u along the bed from its tail, v up off it) to the model's. */
  const P = (u, v) => [3 + u * cs - v * sn, 1.5 + u * sn + v * cs];
  const put = (u, v, z, c, glow = false) => {
    for (const du of [0, 0.5]) for (const dv of [0, 0.5]) {
      const [x, y] = P(u + du, v + dv);
      if (y >= 0) M.set(x, y, z, c, glow);
    }
  };
  // The bed and its stake sides, one side stove in and scorched.
  for (let u = 0; u < 24; u++)
    for (let z = zc - 6; z <= zc + 6; z++) {
      put(u, 0, z, FRAME_R[1 + (((z + 30) >> 1) % 3)]);
      if (Math.abs(z - zc) === 6) {
        const gone = z > zc && u > 6 && u < 15;
        if (!gone) put(u, 5, z, z > zc ? CHAR_R[3] : MUSTARD);
        if (u % 5 === 2) for (let v = 1; v <= (gone ? 2 : 5); v++) put(u, v, z, gone ? CHAR_R[2] : FRAME_R[2]);
        if (!gone) for (let v = 1; v <= 4; v++) put(u, v, z, BARN_OUT[1 + ((u >> 2) & 1) + (v === 3 ? 1 : 0)]);
      }
    }
  for (let z = zc - 6; z <= zc + 6; z++) for (let v = 1; v <= 4; v++) put(23, v, z, BARN_OUT[1 + (v & 1)]);
  // The shafts, up in the air.
  for (let u = 24; u < 42; u++) for (const sz of [zc - 4, zc + 4]) {
    put(u, 0, sz, FRAME_R[3]);
    put(u, -1, sz, FRAME_R[1]);
  }
  for (let z = zc - 4; z <= zc + 4; z++) put(40, 0, z, FRAME_R[2]);
  // The wheel still on its axle: an iron tyre, a wooden rim, eight spokes and a hub.
  const [ax, ay] = P(11, -2);
  for (const wz of [zc - 8]) {
    for (let y = 0; y <= ay + 8; y++)
      for (let x = Math.floor(ax - 8); x <= ax + 8; x++) {
        const d = Math.hypot(x + 0.5 - ax, y + 0.5 - ay);
        const a = Math.atan2(y + 0.5 - ay, x + 0.5 - ax);
        if (d > 7.2) continue;
        if (d > 6.2) M.set(x, y, wz, IRON_R[1 + (Math.floor(a * 3) & 1)]);
        else if (d > 5) M.set(x, y, wz, FRAME_R[2 + (Math.floor(a * 2.5) & 1)]);
        else if (d < 1.8) M.set(x, y, wz, d < 1 ? IRON_R[3] : WOOD_R[1]);
        else if (Math.abs(((a / (Math.PI * 2)) * 8 + 80) % 1 - 0.5) > 0.38) M.set(x, y, wz, FRAME_R[3]);
      }
  }
  for (let z = zc - 8; z <= zc + 7; z++) M.set(ax, ay, z, WOOD_R[1]);
  // The other wheel, off and flat on the ground beside it, half its spokes burned out.
  for (let z = zc + 8; z < T; z++)
    for (let x = 14; x < 30; x++) {
      const d = Math.hypot(x + 0.5 - 22, z + 0.5 - (zc + 15));
      const a = Math.atan2(z - (zc + 15), x - 22);
      if (d > 7.2 || z >= T) continue;
      if (d > 6.2) M.set(x, 0, z, IRON_R[1 + (Math.floor(a * 3) & 1)]);
      else if (d > 5) M.set(x, 0, z, a > 0.4 ? CHAR_R[3] : WOOD_R[2]);
      else if (d < 1.8) M.box(x, 0, z, x + 1, 2, z + 1, WOOD_R[1]);
      else if (a < 0.4 && Math.abs(((a / (Math.PI * 2)) * 8 + 80) % 1 - 0.5) > 0.38) M.set(x, 0, z, WOOD_R[3]);
    }
  // The load slid out over the tail: sheaves, a sack, a gourd.
  for (let k = 0; k < 4; k++) tubeM(M, line([1 + k, 1.5, zc - 5 + k * 3], [13 - k, 3 + (k & 1) * 2, zc - 4 + k * 3], 14), 1.7, (t, d, x, y, z) => (t < 0.24 ? (hash3(x, y, z, 831) > 0.5 ? C.grainHi : C.grain) : Math.abs(t - 0.6) < 0.06 ? C.twine : strawCol(y + z, x, 833 + k)));
  sackAt(M, 3, 0, zc + 9, 2.8, 7, true);
  gourdAt(M, 6, 0, zc - 10, 2.6, G_ORANGE);
  return bundle([[M, 0.15, 20, 0, zc]]);
}

/**
 * A patch of the reaped field: rows of stubble, cut sheaves left lying on it and, on some, a small shock of three
 * leaned together. Low enough to walk through, as stubble is.
 */
function buildStubble(seed) {
  const L = 30;
  const M = new VoxelModel(L, 10, L);
  const STUB = [0x9a8038, 0xb89a48, 0xd0b45c];
  for (let z = 1; z < L; z += 4)
    for (let x = 0; x < L; ) {
      const run = 2 + Math.round(hash3(x, seed, z, 981) * 4);
      const gap = hash3(x, seed, z, 982) > 0.62;
      const tall = hash3(x, seed, z, 983) > 0.6;
      if (!gap) M.box(x, 0, z, Math.min(L, x + run), tall ? 2 : 1, z + 1, STUB[(hash3(x, seed, z, 984) * 2.99) | 0]);
      x += run + (gap ? 1 : 0);
    }
  const sheaf = (a, b, r) => tubeM(M, line(a, b, 14), r, (t, d, x, y, z) => (t > 0.7 ? (hash3(x, y, z, 985) > 0.5 ? C.grainHi : C.grain) : Math.abs(t - 0.42) < 0.07 ? C.twine : strawCol(x + z, y, 986)));
  if (seed % 3 === 0) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + seed;
      sheaf([15 + Math.cos(a) * 4, 0.5, 15 + Math.sin(a) * 4], [15 + Math.cos(a) * 0.8, 8, 15 + Math.sin(a) * 0.8], 1.7);
    }
  } else {
    const a = seed * 1.7;
    sheaf([15 - Math.cos(a) * 6, 1.2, 15 - Math.sin(a) * 6], [15 + Math.cos(a) * 6, 1.2, 15 + Math.sin(a) * 6], 1.7);
    if (seed % 2) sheaf([8 + Math.sin(a) * 5, 1.2, 22 - Math.cos(a) * 5], [8 - Math.sin(a) * 5, 1.2, 22 + Math.cos(a) * 5], 1.5);
  }
  return bundle([[M, 0.12, L / 2, 0, L / 2]]);
}

/**
 * A scarecrow on its pole at the field's edge, arms out, a crow on its hat: a hint of what waits below. It wears
 * what the Strawlings wear: a red coat gone to rags, patched in mustard and sackcloth, a scarf, a pale sack head
 * with button eyes and a stitched grin, bright straw at cuff, collar and hem.
 */
function buildScarecrow() {
  const L = 34;
  const H = 48;
  const T = 14;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const cx = L / 2;
  const RED = BARN_OUT;
  // The pole and the cross-bar, lashed with twine where they meet.
  M.box(cx - 1, 0, zc - 1, cx + 1, 40, zc + 1, (x, y) => FRAME_R[1 + ((y >> 3) & 1)]);
  M.box(2, 27, zc - 1, L - 2, 29, zc + 1, (x) => (Math.abs(x - cx) < 2 ? C.twine : FRAME_R[1 + ((x >> 3) & 1)]));
  // The coat, hanging in pleats, a rope round the waist, the hem in rags.
  for (let y = 12; y < 31; y++) {
    const flare = y < 22 ? (22 - y) * 0.22 : 0;
    const hw = 5 + flare;
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw - 1); x++)
      for (let z = zc - 3; z <= zc + 2; z++) {
        const rag = y < 15 && hash3(x, 0, z, 963) > 0.5 + (y - 12) * 0.15;
        if (rag) continue;
        const pleat = (x + 40) % 3 === 0;
        const front = z === zc + 2;
        const patch = front && x > cx + 1 && x < cx + 5 && y > 22 && y < 27;
        const patch2 = front && x >= cx - 5 && x < cx - 2 && y > 15 && y < 19;
        const lapel = front && y > 25 && Math.abs(x + 0.5 - cx) < (y - 25) * 0.7;
        const button = front && (x === cx || x === cx - 1) && (y === 18 || y === 24) && x === cx;
        let col = pleat ? RED[0] : y > 26 ? RED[3] : y < 16 ? RED[1] : RED[2];
        if (y === 21 || y === 20) col = y === 21 ? C.twine : C.twineLo;
        else if (patch) col = (x + y) & 1 ? MUSTARD : 0xa88428;
        else if (patch2) col = SACK_R[4];
        else if (lapel) col = SACK_R[3];
        else if (button) col = C.button;
        M.set(x, y, z, col);
      }
  }
  // Sleeves along the bar, straw bursting from the cuffs and hanging from the hem.
  for (let x = 3; x < L - 3; x++) {
    const d = Math.abs(x + 0.5 - cx);
    if (d < 5) continue;
    for (let dy = -2; dy <= 1; dy++) for (let dz = -2; dz <= 1; dz++) {
      if (d > 12) {
        if (hash3(x, dy, dz, 964) > 0.3) M.set(x, 28 + dy - (d > 13 ? 1 : 0), zc + dz, STRAW_R[3 + ((hash3(x, dy, dz, 965) * 2.99) | 0)]);
      } else M.set(x, 28 + dy, zc + dz, d > 11 ? C.twine : dy === -2 ? RED[0] : dy === 1 ? RED[3] : RED[2]);
    }
  }
  for (let x = cx - 5; x <= cx + 4; x++) for (let z = zc - 2; z <= zc + 1; z++) {
    const len = 2 + Math.round(hash3(x, 1, z, 966) * 4);
    for (let y = 0; y < len; y++) M.set(x, 12 - y, z, STRAW_R[2 + ((hash3(x, y >> 1, z, 967) * 3.99) | 0)]);
  }
  // A mustard scarf, its ends down the front.
  M.box(cx - 4, 30, zc - 3, cx + 4, 32, zc + 4, (x) => ((x + 40) % 3 === 0 ? 0xa88428 : MUSTARD));
  M.box(cx - 3, 24, zc + 3, cx - 1, 30, zc + 4, (x, y) => (y === 24 ? C.grainHi : (y & 1) ? MUSTARD : 0xa88428));
  // A pale sack head tied at the neck, button eyes and a stitched grin, under a crooked hat with a crow on it.
  M.ellipsoid(cx, 35.5, zc, 4.6, 4.8, 4.2, (x, y, z) => {
    if (z >= zc + 2) {
      if ((y === 37 || y === 36) && (x === cx - 3 || x === cx - 2 || x === cx + 1 || x === cx + 2)) return y === 37 && (x === cx - 3 || x === cx + 2) ? C.buttonLo : 0x1a1210;
      if (y === 33 && Math.abs(x + 0.5 - cx) < 3.6) return (x & 1) ? C.stitch : 0x1a1210;
      if (y === 34 && Math.abs(Math.abs(x + 0.5 - cx) - 3) < 0.6) return C.stitch;
    }
    return SACK_R[3 + ((hash3(x >> 1, y >> 1, z >> 1, 968) * 2.99) | 0)];
  });
  for (let z = zc - 7; z <= zc + 6; z++) for (let x = cx - 7; x <= cx + 6; x++) {
    const d = Math.hypot(x + 0.5 - cx, z + 0.5 - zc);
    if (d < 7) M.set(x, d > 5 ? 39 : 40, z, d > 6 ? 0x2c2018 : d > 5 ? 0x3e2e22 : 0x4a382a);
  }
  for (let y = 41; y < 47; y++) {
    const r = 3.4 - (y - 41) * 0.45;
    const lean = Math.round((y - 41) * 0.5);
    for (let z = zc - 4; z <= zc + 3; z++) for (let x = cx - 4; x <= cx + 6; x++)
      if (Math.hypot(x + 0.5 - cx - lean, z + 0.5 - zc) < r) M.set(x, y, z, y === 41 ? RED[2] : y === 42 ? MUSTARD : (x + y) & 1 ? 0x4a382a : 0x3e2e22);
  }
  for (let k = 0; k < 3; k++) M.set(cx + 3 + k, 41 + k, zc + 2, C.grainHi);
  crowAt(M, cx - 5, 40, zc, 965);
  return bundle([[M, 0.14, cx, 0, zc]]);
}

/**
 * The rune gate in Hollin Fields: it stands in the doorway of the old tithe barn north of the Farm Road, between
 * Hollin Farm and Marrow Farm, facing the lane up from the road. The barn's frame and half its thatch still stand,
 * a lantern either side of the door and a light in the loft; the reaped field runs up to it in rows of stubble and
 * cut sheaves either side of the lane. Burned bales lie in the yard, a scarecrow stands at the field's edge with a
 * crow on its hat, and a tithe cart lies tipped on its tail in the burned bay.
 */
export function placeTitheBarn(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'sheaf-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  // The barn, round and behind the gate; the gate is its doorway. It is the gate's own dressing.
  const barn = at(0, 0);
  world.putAt(buildBarnRuin(), barn.x, barn.z, g.yaw, 1);
  markGateDressing(world, barn.x, barn.z);
  // Its walls: the front wall either side of the door, the sides and the back.
  for (let s = 4.6; s <= 7.6; s += 1) for (const sd of [-1, 1]) {
    const p = at(0.4, sd * s);
    world.circle(p.x, p.z, 0.55);
  }
  for (let b = 0.4; b <= 12; b += 1) for (const sd of [-1, 1]) {
    const p = at(b, sd * 7.6);
    world.circle(p.x, p.z, 0.55);
  }
  for (let s = -7.6; s <= 7.6; s += 1) {
    const p = at(12.5, s);
    world.circle(p.x, p.z, 0.55);
  }
  // The cart, inside the walls (nothing walks there) in the bay the fire opened, on the barn's own floor.
  const cart = at(8.4, 4.4);
  world.putAt(buildBrokenCart(), cart.x, cart.z, g.yaw, 1, { y: world.heightAt(barn.x, barn.z) });
  // Out in the yard: an overturned stack of bales by the wall, a stook, and the scarecrow at the field's edge.
  const bale = at(-1.5, 10.5);
  world.putAt(buildBaleStack(4), bale.x, bale.z, g.yaw + 0.3, 1);
  world.circle(bale.x, bale.z, 1.4);
  // Tithe sacks left against the bales, and gourds at the scarecrow's foot (small things, inside what already blocks).
  const sack = at(-1.9, 9.2);
  world.putAt(buildSacks(2), sack.x, sack.z, g.yaw + 2.6, 0.9);
  const stook = at(-4, -10);
  world.putAt(buildStook(3), stook.x, stook.z, g.yaw, 1.1);
  world.circle(stook.x, stook.z, 0.7);
  const crow = at(-7, 11);
  world.putAt(buildScarecrow(), crow.x, crow.z, g.yaw - 0.5, 1.15);
  world.circle(crow.x, crow.z, 0.4);
  const gourd = at(-7.5, 10.2);
  world.putAt(buildGourds(2), gourd.x, gourd.z, g.yaw + 0.4, 0.9);
  // The reaped field: stubble in rows either side of the lane, running up to the barn. Nothing in it blocks: it is
  // shin-high, and it keeps off the gate's clear ground and the lane.
  const stubble = [0, 1, 2, 3, 4, 5].map((k) => buildStubble(k));
  for (let row = 0; row < 4; row++)
    for (const side of [-9.2, -5.6, 5.6, 9.2]) {
      const k = row * 4 + (side > 0 ? 2 : 0) + (Math.abs(side) > 6 ? 1 : 0);
      const p = at(-3.4 - row * 3.6 + (hash3(k, 1, 1, 987) - 0.5) * 0.5, side + (hash3(k, 2, 1, 987) - 0.5) * 0.5);
      world.putAt(stubble[(k * 5 + row) % 6], p.x, p.z, g.yaw + (k % 2) * Math.PI, 1);
    }
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: 0xff8a3a });
  const inside = at(4, 0);
  world.lightSpots.push({ x: inside.x, y: world.heightAt(inside.x, inside.z) + 1.2, z: inside.z, color: 0xff5a1a });
}
