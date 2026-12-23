import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE, toonMaterial, patchHide } from '../engine/materials.js';
import { VoxelModel, hash3 } from '../engine/voxel.js';
import { greedyGeometry } from '../entities/beastKit.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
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

/** Cellar earth, old stone and dead corn. */
const EARTH = { loam: 0x3a2c1e, loamLo: 0x261c12, stone: 0x6a645a, stoneLo: 0x4a4540, stoneHi: 0x8a8478 };
const CORN = { lo: 0x4e4230, mid: 0x7a6844, hi: 0x9c8a5e, pale: 0xb8a878, leaf: 0x8a7a52, leafLo: 0x5e5238, cob: 0xc8a050, cobLo: 0x8a6a30 };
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
  crowAt(M, cx, H - 2 - Math.round(Math.sin(((cx - 2) / (L - 4)) * Math.PI) * 1.4), zc, seed);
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

/** A clump of dead corn standing higher than a man: grey-gold stalks, drooping ragged leaves, a few blighted cobs. */
function buildCornClump(seed) {
  const L = 26;
  const H = 34;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  const n = 5 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = hash3(k, seed, 1, 811) * Math.PI * 2;
    const r = 1.5 + hash3(k, seed, 2, 812) * 6.5;
    const bx = c + Math.cos(a) * r;
    const bz = c + Math.sin(a) * r;
    const h = 20 + Math.round(hash3(k, seed, 3, 813) * 12);
    const lean = (hash3(k, seed, 4, 814) - 0.5) * 0.22;
    const lz = (hash3(k, seed, 5, 815) - 0.5) * 0.22;
    for (let y = 0; y < h; y++) {
      const x = Math.round(bx + lean * y);
      const z = Math.round(bz + lz * y);
      // A stalk two fingers thick, dark at the foot and bleached toward the tassel, a dark ring at every node.
      const col = y % 6 === 0 ? CORN.lo : y < h * 0.3 ? CORN.mid : y > h - 5 ? CORN.pale : CORN.hi;
      M.set(x, y, z, col);
      if (y < h * 0.7) {
        M.set(x + 1, y, z, y % 6 === 0 ? CORN.lo : CORN.mid);
        M.set(x, y, z + 1, col);
        M.set(x + 1, y, z + 1, CORN.lo);
      }
      // Leaves from the nodes: broad blades that arch out and hang like rags, pale along the rib.
      if (y % 6 === 0 && y > 3 && y < h - 3) {
        const la = a + y * 1.3 + k;
        const len = 6 + Math.round(hash3(k, y, 3, 817) * 4);
        const px = -Math.sin(la);
        const pz = Math.cos(la);
        for (let s = 1; s <= len; s++) {
          const droop = (s / len) ** 2 * 6 - Math.sin((s / len) * Math.PI) * 1.5;
          const lx = x + Math.cos(la) * s;
          const lzz = z + Math.sin(la) * s;
          M.set(lx, y + 1 - droop, lzz, s > len - 2 ? CORN.leafLo : CORN.pale);
          if (s < len - 1) M.set(lx + px, y + 1 - droop, lzz + pz, CORN.leaf);
          if (s > 1 && s < len - 2) M.set(lx - px, y - droop, lzz - pz, CORN.leafLo);
        }
      }
    }
    // A tassel, and a cob for some.
    const tx = Math.round(bx + lean * h);
    const tz = Math.round(bz + lz * h);
    for (let s = 0; s < 5; s++) {
      M.set(tx + (s - 2), h + 1 - Math.abs(s - 2), tz, CORN.pale);
      M.set(tx, h + 1 - Math.abs(s - 2), tz + (s - 2), CORN.hi);
    }
    if (hash3(k, seed, 6, 819) > 0.4) {
      const cy = Math.round(h * 0.5);
      const kx = Math.round(bx + lean * cy);
      const kz = Math.round(bz + lz * cy);
      for (let y = 0; y < 6; y++) {
        M.set(kx + 2, cy - y, kz, y === 0 ? CORN.leafLo : y % 2 ? CORN.cob : CORN.cobLo);
        M.set(kx + 2, cy - y, kz + 1, y === 0 ? CORN.leafLo : y % 2 ? CORN.cobLo : CORN.cob);
        M.set(kx + 3, cy - y, kz, y < 2 ? CORN.leaf : CORN.cobLo);
        if (y > 1) M.set(kx + 3, cy - y, kz + 1, CORN.leaf);
      }
    }
  }
  return bundle([[M, 0.15, c, 0, c]]);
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
        const v = charred(x, y, z, 860 + seed, 0.014);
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

/**
 * The harvest altar against the far wall of the hall: steps of old field stone up to a long oak board heaped with
 * the harvest (gourds, sheaves, corn, apples, loaves) and candles, a carved gourd glowing in the middle, and behind it
 * a great wheel of woven wicker ringed with sheaves, like the sun.
 */
function buildAltar() {
  const L = 96;
  const H = 96;
  const T = 44;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  const stone = (x, y, z) => J(hash3(x >> 2, y >> 1, z >> 2, 871) > 0.6 ? EARTH.stoneHi : hash3(x >> 2, y >> 1, z >> 2, 872) > 0.3 ? EARTH.stone : EARTH.stoneLo, x, y, z, 873, 0.05);
  // Three stone steps.
  for (let s = 0; s < 3; s++) M.box(8 + s * 4, s * 3, 4 + s * 3, L - 8 - s * 4, s * 3 + 3, T - 4, stone);
  // The board, on trestles.
  M.box(14, 9, 14, L - 14, 20, 32, (x, y, z) => (y > 17 ? oak(x, y, z, 874) : (x < 18 || x > L - 19 || (x > cx - 2 && x < cx + 2)) ? oak(x, y, z, 875) : null));
  M.box(12, 20, 12, L - 12, 22, 34, (x, y, z) => oak(x, y, z, 876));
  // The wicker sun-wheel behind it.
  const wy = 58;
  const wz = 8;
  for (let y = 20; y < H; y++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - wy);
      const a = Math.atan2(y + 0.5 - wy, x + 0.5 - cx);
      const rim = d > 30 && d < 36;
      const hub = d < 7;
      const spoke = d < 31 && Math.abs(((a / (Math.PI * 2)) * 12 + 120) % 1 - 0.5) > 0.42;
      if (!rim && !hub && !spoke) continue;
      for (let z = wz - 2; z <= wz + 2; z++) {
        const u = rim ? a * 30 : d;
        const row = Math.floor((rim ? d : a * 8) * 0.9);
        const over = (Math.floor(u / 3) + row) % 2 === 0;
        M.set(x, y, z, hub ? (d < 3.5 ? C.flameHi : C.wickerMid) : over ? C.wickerHi : C.wicker, hub && d < 3.5);
      }
    }
  // Sheaves round the rim, heads out.
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const p0 = [cx + Math.cos(a) * 34, wy + Math.sin(a) * 34, wz + 3];
    const p1 = [cx + Math.cos(a) * 44, wy + Math.sin(a) * 44, wz + 4];
    tubeM(M, line(p0, p1, 12), (t) => 1.8 + t * 0.8, (t, d, x, y, z) => (t > 0.65 ? (hash3(x, y, z, 877) > 0.5 ? C.grainHi : C.grain) : t > 0.25 && t < 0.33 ? C.twine : strawCol(x, y, 878)));
  }
  // The harvest heaped on the board.
  const gourd = (x, y, z, r, col) => M.ellipsoid(x, y, z, r, r * 0.8, r, (xx, yy, zz) => {
    const a = Math.atan2(zz + 0.5 - z, xx + 0.5 - x);
    return Math.cos(a * 6) > 0.7 ? C.gourdLo : yy > y + r * 0.3 ? col.hi : col.c;
  });
  const ORANGE = { c: C.gourd, hi: C.gourdHi };
  const PALE = { c: 0xd8c890, hi: 0xf0e4b0 };
  const GREEN = { c: 0x5e7a3a, hi: 0x86a050 };
  for (const [x, z, r, col] of [[22, 22, 4, ORANGE], [30, 26, 3, GREEN], [36, 20, 3.4, PALE], [60, 21, 3.4, ORANGE], [66, 26, 3, PALE], [74, 22, 4.2, GREEN], [44, 28, 2.6, ORANGE], [53, 28, 2.4, GREEN]]) gourd(x, 22 + r * 0.8, z, r, col);
  // Apples and loaves.
  for (let k = 0; k < 16; k++) {
    const x = 18 + Math.round(hash3(k, 1, 2, 879) * 60);
    const z = 16 + Math.round(hash3(k, 2, 2, 879) * 16);
    if (k % 3) M.ellipsoid(x, 23.5, z, 1.4, 1.3, 1.4, hash3(k, 3, 3, 880) > 0.4 ? 0xa82a1e : 0xc8a030);
    else M.ellipsoid(x, 23.5, z, 3, 1.6, 2, (xx, yy) => (yy > 23 ? 0xb07a3a : 0x8a5a28));
  }
  // Sheaves leaning at the ends and corn cobs piled.
  for (const ex of [16, L - 17]) for (let k = 0; k < 3; k++) tubeM(M, line([ex + (k - 1) * 3, 22, 30], [ex + (k - 1) * 2, 42, 22], 20), 1.8, (t, d, x, y, z) => (t > 0.75 ? C.grainHi : Math.abs(t - 0.5) < 0.05 ? C.twine : strawCol(x, y, 881)));
  for (let k = 0; k < 10; k++) M.box(40 + k * 2, 22, 30 + (k % 2), 41 + k * 2, 23, 34 + (k % 2), k % 2 ? CORN.cob : CORN.cobLo);
  // Candles all along the front of the board.
  for (let k = 0; k < 13; k++) {
    const x = 16 + k * 5.4;
    const h = 3 + Math.round(hash3(k, 7, 7, 882) * 5);
    for (let y = 22; y < 22 + h; y++) M.set(x, y, 33, C.wax);
    M.set(x, 22 + h, 33, C.flameHi, true);
    M.set(x, 23 + h, 33, C.flameCore, true);
    for (let y = 14; y < 21; y++) if (k % 3 === 0 && y > 21 - (k % 5) - 2) M.set(x, y, 34, C.waxLo);
  }
  // In the middle, a great carved gourd with a fire in it, grinning at the hall.
  const gx = cx;
  const gy = 32;
  const gz = 22;
  M.ellipsoid(gx, gy, gz, 9, 8, 8, (x, y, z) => {
    const dx = x + 0.5 - gx;
    const dy = y + 0.5 - gy;
    const dz = z + 0.5 - gz;
    const d = Math.hypot(dx / 9, dy / 8, dz / 8);
    if (d < 0.78) return d < 0.6 ? C.flame : null;
    if (dz > 4) {
      const eye = [-3.6, 3.6].some((ex) => Math.abs(dx - ex) < 2.2 - (dy - 1) * 0.5 && dy > 0 && dy < 3.5);
      const mouth = Math.abs(dx) < 5.5 && dy < -1.5 + (dx / 5.5) ** 2 * 2 && dy > -4.5 + (dx / 5.5) ** 2 * 2.5 && !(Math.abs(Math.abs(dx) - 2.4) < 0.8 && dy > -3);
      if (eye || mouth) return C.flameHi;
    }
    return Math.cos(Math.atan2(dz, dx) * 8) > 0.75 ? C.gourdLo : dy > 3 ? C.gourdHi : C.gourd;
  });
  for (let y = 0; y < 5; y++) M.set(gx, gy + 7 + y, gz - y * 0.4, C.stalk);
  // Glow inside the eyes and mouth.
  for (let z = gz + 4; z < gz + 9; z++)
    for (let y = gy - 5; y < gy + 4; y++)
      for (let x = gx - 6; x < gx + 6; x++) {
        const cur = M.get(x, y, z);
        if (cur && (cur & 0xffffff) === C.flameHi) M.set(x, y, z, C.flameHi, true);
      }
  return bundle([[M, 0.16, cx, 0, T / 2]]);
}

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
function buildCladding(open, hall, H, pools) {
  const bufs = [0, 1, 2, 3].map(() => ({ p: [], n: [], c: [], i: [], e: [] }));
  const col = new THREE.Color();
  const rgb = (hex) => {
    col.setHex(hex);
    return [col.r, col.g, col.b];
  };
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
          if (top - H[i] > 1.2) planks(B, f, run, seed, H[i] - 0.15, top, true);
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
  return bufs.filter((B) => B.p.length).map((B) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(B.e, 1));
    g.setIndex(B.i);
    g.computeBoundingSphere();
    return g;
  });
}

/** Pixels a stride of the laid floor's picture. */
const FLOOR_PX = 6;
const EARTH_F = [0x1e1811, 0x2a2118, 0x372c1f, 0x453827, 0x544530];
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
    const trail = Math.max(0, 1 - dPath / 2.4);
    hex = ramp(EARTH_F, 1.6 + (vnoise(wx * 0.4, wz * 0.4, 965) - 0.5) * 2.4 + trail * 1.2 + (hash3(px >> 1, 3, pz >> 1, 966) - 0.5) * 1.1);
    straw = 0.1 + trail * 0.22 + (vnoise(wx * 0.22, wz * 0.22, 967) - 0.5) * 0.14;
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

/**
 * Lays the floor: one flat sheet over the whole den carrying the picture sheafFloorAt paints (drawn here, never
 * fetched), cut away wherever the ground is not open, and warmed by a second, small picture of where the candles
 * and lanterns throw their light, so the pools of light need no lamps of their own.
 */
function layFloor(open, hall, pools) {
  const cw = W * FLOOR_PX;
  const ch = D * FLOOR_PX;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(cw, ch);
  const wallDist = sheafWallDist(open);
  for (let pz = 0; pz < ch; pz++)
    for (let px = 0; px < cw; px++) {
      const c = sheafFloorAt((px + 0.5) / FLOOR_PX, (pz + 0.5) / FLOOR_PX, open, hall, wallDist);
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
  geo.setAttribute('position', new THREE.Float32BufferAttribute([OX, y, OZ, OX + W, y, OZ, OX + W, y, OZ + D, OX, y, OZ + D], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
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
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'grimthresh-den';
  group.add(land);
  group.visible = false;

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
  const lamp = (x, y, z, color, r = 6.5, k = 0.8, light = true) => {
    pools.push({ x, y, z, color, r, k });
    if (light) lights.push({ x, y, z, color });
  };

  /* ------------------------------ granary frames ------------------------------ */
  // A charred granary frame spans the way down every dozen strides or so, set square across it (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside, see update). A lantern hangs from each.
  const arches = [buildTimberArch(1), buildTimberArch(2)];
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
      g.name = 'grimthresh-granary-arch';
      archGroups.push(g);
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
      } else if (n < 0.5 && cornN < 170 && (x + z) % 2 === 0) {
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
  V.hollows.forEach(([px, pz, pr], h) => {
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + px * 0.2 + 0.6;
      const lx = Math.floor(px + Math.cos(a) * (pr - 1.6));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 1.6));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k === 1) put(perches[h % 2], x, sample(x, z), z, a, 1);
      else if (k === 3) {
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
  const altar = add(buildAltar(), V.altar.x, FLOOR - 0.4, V.altar.z - 1.5, 0, 1);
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
  for (const geo of buildCladding(open, hall, H, pools)) {
    const mesh = new THREE.Mesh(geo, lamplit);
    mesh.name = 'grimthresh-walls';
    group.add(mesh);
  }
  const laid = layFloor(open, hall, pools);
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
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side (as in the Drowned Fen).
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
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

/**
 * The burned tithe barn: a frame of charred oak posts and wall planks burned to ragged heights, a ridge beam fallen
 * across it, a few rafters standing like ribs and burned hay heaped inside, still smouldering. The doorway in its
 * front wall is left open: the rune gate stands in it. Model +z is out through the doorway; origin at the doorway.
 */
function buildBarnRuin() {
  const L = 64;
  const H = 30;
  const T = 52;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  const front = T - 3;
  const back = 2;
  const left = 2;
  const right = L - 3;
  const door = 15;
  const ruin = (x, z, base) => base - Math.round(vnoise(x * 0.18 + z * 0.18, 0, 941) * base * 0.75 + hash3(x, 0, z, 942) * 2);
  const wallAt = (x, y, z, hgt, seed) => {
    if (y >= hgt) return;
    // Boards four fingers wide with a dark seam between: barn red still on the lowest of them, weathered oak
    // above, and burned black toward the ragged top where embers still sit in the grain.
    const along = x + z;
    const board = Math.floor(along / 4);
    const burn = y / Math.max(1, hgt) + (hash3(board, 0, 0, seed + 3) - 0.5) * 0.3;
    const v = charred(x, y, z, seed, y > hgt - 3 ? 0.06 : 0.004);
    if (typeof v === 'object') M.set(x, y, z, v.c, v.g);
    else if (along % 4 === 0) M.set(x, y, z, CHAR_R[1]);
    else if (burn > 0.84) M.set(x, y, z, ramp(CHAR_R, 2.6 + (hash3(board, y >> 3, 0, seed + 4) - 0.5) * 2.4));
    else if (burn > 0.62) M.set(x, y, z, WOOD_R[(board + (y >> 3)) % 2]);
    else if (y === 9 || y === 10) M.set(x, y, z, WOOD_R[3]);
    else M.set(x, y, z, burn < 0.45 && board % 3 !== 1 ? BARN_RED[1 + ((hash3(board, y >> 3, 1, seed + 5) * 2.99) | 0)] : WOOD_R[1 + ((hash3(board, y >> 3, 2, seed + 6) * 2.99) | 0)]);
  };
  // Stone footings all round.
  for (let z = back; z <= front; z++)
    for (let x = left; x <= right; x++) {
      const edge = x === left || x === right || z === back || z === front;
      if (!edge) continue;
      if (z === front && Math.abs(x + 0.5 - cx) < door) continue;
      for (let y = 0; y < 2; y++) M.set(x, y, z, J(hash3(x >> 1, y, z >> 1, 943) > 0.5 ? EARTH.stone : EARTH.stoneLo, x, y, z, 944));
    }
  // The walls: planks burned to ragged heights, the front wall highest beside the door.
  for (let x = left; x <= right; x++) {
    const nearDoor = Math.abs(x + 0.5 - cx) - door;
    if (nearDoor >= 0) for (let y = 2; y < H; y++) wallAt(x, y, front, ruin(x, front, nearDoor < 6 ? 26 : 18), 945);
    for (let y = 2; y < H; y++) wallAt(x, y, back, ruin(x, back, 14), 946);
  }
  for (let z = back; z <= front; z++)
    for (const x of [left, right]) for (let y = 2; y < H; y++) wallAt(x, y, z, ruin(x, z, 16 - (z < 20 ? 6 : 0)), 947);
  // The corner posts and the door posts stand tallest.
  for (const [px, pz, ph] of [[left, back, 22], [right, back, 18], [left, front, 26], [right, front, 24], [cx - door - 1, front, 29], [cx + door, front, 28], [left, 26, 24], [right, 26, 20]])
    for (let y = 0; y < ph; y++)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          // Sound oak at the foot, charred above.
          const v = y < ph * 0.6 - (dx + dz) * 2 ? oak(px + dx, y, pz + dz, 948) : charred(px + dx, y, pz + dz, 948, 0.015);
          if (typeof v === 'object') M.set(px + dx, y, pz + dz, v.c, v.g);
          else M.set(px + dx, y, pz + dz, v);
        }
  // A lintel beam over the door, burned through and hanging down on one side.
  tubeM(M, line([cx - door - 1, 28, front], [cx + 4, 27, front], 30), 1.2, (t, d, x, y, z) => charred(x, y, z, 949, 0.03));
  tubeM(M, line([cx + 4, 27, front], [cx + 9, 17, front + 1], 20), 1.1, (t, d, x, y, z) => charred(x, y, z, 950, 0.05));
  // Rafters standing like ribs, and the ridge beam fallen across inside.
  for (const z of [12, 22, 34]) {
    tubeM(M, line([left, 16, z], [cx, 29, z], 30), 1, (t, d, x, y, zz) => (t > 0.7 && z === 22 ? null : charred(x, y, zz, 951, 0.02)));
    if (z !== 34) tubeM(M, line([right, 14, z], [cx + 6, 25, z], 24), 1, (t, d, x, y, zz) => charred(x, y, zz, 952, 0.02));
  }
  tubeM(M, line([cx - 18, 2, 8], [cx + 14, 13, 38], 60), 1.6, (t, d, x, y, z) => charred(x, y, z, 953, 0.03));
  // Burned hay heaped inside, smouldering, and ash.
  for (let z = back + 1; z < front; z++)
    for (let x = left + 1; x < right; x++) {
      const v = vnoise(x * 0.15, z * 0.15, 954);
      const hgt = v > 0.5 ? Math.round((v - 0.5) * 12) : 0;
      M.set(x, 0, z, J(hash3(x, 0, z, 955) > 0.5 ? C.ash : 0x4a443e, x, 0, z, 956, 0.05));
      for (let y = 1; y <= hgt; y++) {
        const e = hash3(x, y, z, 957);
        if (y === hgt && e > 0.93) M.set(x, y, z, C.ember, true);
        else M.set(x, y, z, y === hgt && e > 0.5 ? C.ashHi : e > 0.6 ? C.strawLo : C.char);
      }
    }
  // The broken floor inside the door, falling away into the dark under the barn: the way down.
  for (let z = front - 14; z < front - 1; z++)
    for (let x = cx - 9; x < cx + 9; x++) {
      if (Math.hypot((x + 0.5 - cx) / 9, (z + 0.5 - (front - 7)) / 6.5) > 1) continue;
      M.set(x, 0, z, 0x0c0806);
      for (let y = 1; y < 6; y++) M.clear(x, y, z);
    }
  return bundle([[M, 0.25, cx, 0, front + 3.5]]);
}

/** A scarecrow on its pole at the field's edge, arms out, a crow on its hat: a hint of what waits below. */
function buildScarecrow() {
  const L = 34;
  const H = 48;
  const T = 14;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const cx = L / 2;
  // The pole and the cross-bar, lashed with twine where they meet.
  M.box(cx - 1, 0, zc - 1, cx + 1, 40, zc + 1, (x, y, z) => oak(x, y, z, 961));
  M.box(2, 27, zc - 1, L - 2, 29, zc + 1, (x, y, z) => (Math.abs(x - cx) < 2 ? C.twine : oak(y, x, z, 962)));
  // A canvas coat, hanging in pleats, patched, a rope round the waist, the hem in rags.
  for (let y = 12; y < 31; y++) {
    const flare = y < 22 ? (22 - y) * 0.22 : 0;
    const hw = 5 + flare;
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw - 1); x++)
      for (let z = zc - 3; z <= zc + 2; z++) {
        const rag = y < 15 && hash3(x, 0, z, 963) > 0.5 + (y - 12) * 0.15;
        if (rag) continue;
        const pleat = (x + 40) % 3 === 0;
        const patch = x > cx + 1 && x < cx + 5 && y > 22 && y < 27 && z === zc + 2;
        M.set(x, y, z, y === 21 ? C.twine : patch ? C.patch : pleat ? C.coatLo : y > 27 ? C.coatMid : C.coat);
      }
  }
  // Sleeves along the bar, straw bursting from the cuffs and hanging from the hem.
  for (let x = 3; x < L - 3; x++) {
    const d = Math.abs(x + 0.5 - cx);
    if (d < 5) continue;
    for (let dy = -2; dy <= 1; dy++) for (let dz = -2; dz <= 1; dz++) {
      if (d > 12) {
        if (hash3(x, dy, dz, 964) > 0.35) M.set(x, 28 + dy - (d > 13 ? 1 : 0), zc + dz, STRAW_R[2 + ((hash3(x, dy, dz, 965) * 3.99) | 0)]);
      } else M.set(x, 28 + dy, zc + dz, d > 11 ? C.twine : dy === -2 ? C.coatLo : C.coatMid);
    }
  }
  for (let x = cx - 5; x <= cx + 4; x++) for (let z = zc - 2; z <= zc + 1; z++) {
    const len = 2 + Math.round(hash3(x, 1, z, 966) * 4);
    for (let y = 0; y < len; y++) M.set(x, 12 - y, z, STRAW_R[1 + ((hash3(x, y >> 1, z, 967) * 3.99) | 0)]);
  }
  // A sack head tied at the neck, button eyes and a stitched grin, under a crooked hat with a crow on it.
  M.ellipsoid(cx, 35, zc, 4.4, 4.6, 4, (x, y, z) => {
    if (y < 32) return C.twine;
    if (z >= zc + 2) {
      if (y === 36 && (x === cx - 2 || x === cx + 1)) return C.button;
      if (y === 33 && Math.abs(x + 0.5 - cx) < 3) return (x & 1) ? SACK_R[0] : C.sackLo;
    }
    return SACK_R[2 + ((hash3(x >> 1, y >> 1, z >> 1, 968) * 2.99) | 0)];
  });
  for (let z = zc - 7; z <= zc + 6; z++) for (let x = cx - 7; x <= cx + 6; x++) {
    const d = Math.hypot(x + 0.5 - cx, z + 0.5 - zc);
    if (d < 7) M.set(x, d > 5 ? 38 : 39, z, d > 6 ? C.hatLo : C.hat);
  }
  for (let y = 40; y < 46; y++) {
    const r = 3.2 - (y - 40) * 0.45;
    const lean = Math.round((y - 40) * 0.5);
    for (let z = zc - 4; z <= zc + 3; z++) for (let x = cx - 4; x <= cx + 6; x++)
      if (Math.hypot(x + 0.5 - cx - lean, z + 0.5 - zc) < r) M.set(x, y, z, y === 40 ? C.patch : C.hat);
  }
  crowAt(M, cx - 5, 39, zc, 965);
  return bundle([[M, 0.14, cx, 0, zc]]);
}

/**
 * The rune gate in Hollin Fields: it stands in the burned doorway of the old tithe barn north of the Farm Road,
 * between Hollin Farm and Marrow Farm, facing the lane up from the road. Burned hay and bales lie in the yard, a
 * scarecrow stands at the field's edge with a crow on its hat, and an overturned hay cart lies by the barn wall.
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
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: 0xff8a3a });
  const inside = at(4, 0);
  world.lightSpots.push({ x: inside.x, y: world.heightAt(inside.x, inside.z) + 1.2, z: inside.z, color: 0xff5a1a });
}
