import { VoxelModel, RNG, hash3, mix, shade, clamp } from '../engine/voxel.js';
import { greedyBuild } from '../engine/greedyMesh.js';
import { J } from './models.js';
import * as K from './treeKit.js';
import { Sprout, fade, join } from './plantKit.js';
import { buildSculptedRock } from './rockSculpt.js';
import { buildCrab, buildDriftBole, buildShellCluster, buildStarfish as oneStarfish } from './shoreModels.js';
import { buildShips } from './jungleShips.js';
import { buildRowboat } from './windwardModels.js';
import { buildAltar, buildIdols, buildRuinArch, buildRuinPillars } from './ruinProps.js';
import { buildAnchors, buildCannonPile, buildCannons, buildCargoStack, buildLanternPost, buildNetRack, buildPirateFlags, buildPlankPile, buildRopeCoil, buildSkullTotems, buildTikiTorch, buildTreasureChest } from './corsairProps.js';
import { buildTribeModels } from './tribeModels.js';
import { buildElvenModels } from './elvenModels.js';

/**
 * Props for the tropical jungle oasis tiles and the pirate shipyard: palms, canopy giants,
 * undergrowth, mossy ruins, beach clutter, pirate gear, shacks. Ships and piers live in jungleShips.js.
 */

const flo = Math.floor;
const GLOW_F = 1 << 25;
const WIN_F = 1 << 26;

/** Per-key level of detail: k = fine voxels per coarse voxel, thr = min filled fraction, tol = colour merge tolerance. */
export const LODS = {
  palms: { k: 1 },
  palmsLean: { k: 1 },
  palmsShort: { k: 1 },
  // The trees below are modelled at the size they are drawn, so nothing is averaged away.
  jungleGiants: { k: 1 },
  broadleaf: { k: 1 },
  bananas: { k: 1 },
  bamboo: { k: 1 },
  mangrove: { k: 1 },
  hibiscus: { k: 1, tol: 14 },
  tropBush: { k: 1, tol: 14 },
  mossRocks: { k: 2.5, thr: 0.3 },
  mossBoulders: { k: 2, thr: 0.3 },
  beachRocks: { k: 2.5, thr: 0.3 },
  crabs: [{ k: 1.69, thr: 0.2 }, { k: 1.59, thr: 0.2 }],
  shack: { k: 2, thr: 0.3 },
  shipBlack: { k: 2, thr: 0.25 },
  shipBrown: { k: 2, thr: 0.25 },
  shipRoyal: { k: 2, thr: 0.25 },
  shipWreck: { k: 2, thr: 0.25 },
};
export const TIMES = {};
let curLod = null;
let curVariant = 0;

function setLod(key, fn) {
  curLod = LODS[key] || null;
  curVariant = 0;
  const t0 = performance.now();
  const r = fn();
  TIMES[key] = performance.now() - t0;
  curLod = null;
  return r;
}

function lodFor() {
  const l = curLod;
  const v = Array.isArray(l) ? l[Math.min(curVariant, l.length - 1)] : l;
  curVariant++;
  return v || {};
}

function downsample(m, k, thrFrac, ox, oy, oz) {
  const o = [ox, oy, oz];
  const dims = [m.sx, m.sy, m.sz];
  const mn = [0, 0, 0];
  const nn = [0, 0, 0];
  for (let a = 0; a < 3; a++) {
    mn[a] = flo((0.5 - o[a]) / k);
    nn[a] = flo((dims[a] - 0.5 - o[a]) / k) - mn[a] + 1;
  }
  const [nx, ny, nz] = nn;
  const N = nx * ny * nz;
  const cnt = new Uint16Array(N);
  const sr = new Float32Array(N);
  const sg = new Float32Array(N);
  const sb = new Float32Array(N);
  const gc = new Uint16Array(N);
  const gr = new Float32Array(N);
  const gg = new Float32Array(N);
  const gb = new Float32Array(N);
  const win = new Uint8Array(N);
  const { sx, sy, data } = m;
  for (let z = 0; z < m.sz; z++) {
    const cz = flo((z + 0.5 - oz) / k) - mn[2];
    for (let y = 0; y < sy; y++) {
      const cy = flo((y + 0.5 - oy) / k) - mn[1];
      for (let x = 0; x < sx; x++) {
        const v = data[x + sx * (y + sy * z)];
        if (!v) continue;
        const cx = flo((x + 0.5 - ox) / k) - mn[0];
        const i = cx + nx * (cy + ny * cz);
        const r = (v >> 16) & 255;
        const g = (v >> 8) & 255;
        const b = v & 255;
        if (v & GLOW_F) {
          gc[i]++;
          gr[i] += r;
          gg[i] += g;
          gb[i] += b;
          if (v & WIN_F) win[i] = 1;
        } else {
          cnt[i]++;
          sr[i] += r;
          sg[i] += g;
          sb[i] += b;
        }
      }
    }
  }
  const thr = Math.max(1, Math.ceil(thrFrac * k * k * k));
  const out = new VoxelModel(nx, ny, nz);
  for (let i = 0; i < N; i++) {
    let v = 0;
    if (gc[i]) v = (Math.round(gr[i] / gc[i]) << 16) | (Math.round(gg[i] / gc[i]) << 8) | Math.round(gb[i] / gc[i]) | GLOW_F | (win[i] ? WIN_F : 0) | (1 << 24);
    else if (cnt[i] >= thr) v = (Math.round(sr[i] / cnt[i]) << 16) | (Math.round(sg[i] / cnt[i]) << 8) | Math.round(sb[i] / cnt[i]) | (1 << 24);
    out.data[i] = v;
  }
  return { m: out, ox: -mn[0], oy: -mn[1], oz: -mn[2] };
}

function bundle(entries) {
  const lod = lodFor();
  const k = lod.k || 1;
  const parts = [];
  for (const [m0, size, ox0, oy0, oz0] of entries) {
    let m = m0;
    let ox = ox0;
    let oy = oy0;
    let oz = oz0;
    let sz = size;
    if (k > 1) {
      const d = downsample(m0, k, lod.thr ?? 0.25, ox0, oy0, oz0);
      m = d.m;
      ox = d.ox;
      oy = d.oy;
      oz = d.oz;
      sz = size * k;
    }
    const g = greedyBuild(m, sz, ox, oy, oz, lod.tol ?? 10);
    for (const kind of ['solid', 'glow', 'window']) if (g[kind]) parts.push({ geo: g[kind], kind });
  }
  return parts;
}

const lerp = (a, b, t) => a + (b - a) * t;
const pickC = (arr, x, y, z, s) => arr[flo(hash3(x, y, z, s) * arr.length) % arr.length];

const STONE = [0x7d8a78, 0x6f7d6c, 0x8a9684, 0x657260];
const MOSS = [0x4a8a36, 0x5ba03e, 0x3c7a30, 0x78b848];
const ROPE = [0xd6c394, 0xc4ae7a, 0xb59f6e];
const WOOD = [0x9a6c3f, 0x8a5e35, 0xa5774a, 0x7f5530];
const WOOD_DARK = [0x5e3d22, 0x4f3220, 0x6b4627];
const IRON = [0x2c2f36, 0x363a42, 0x24272d];
const SAND = [0xe8d49a, 0xf0dca4, 0xdcc88c, 0xf6e6b4];

export function blob(m, cx, cy, cz, rx, ry, rz, color, seed, noise = 0.35, glow = false) {
  for (let z = flo(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
    for (let y = flo(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = flo(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d <= 1 + (hash3(x, y, z, seed) - 0.5) * noise) {
          const c = typeof color === 'function' ? color(x, y, z, d) : color;
          if (c !== null && c !== undefined) m.set(x, y, z, c, glow);
        }
      }
}

function cyl(m, cx, cz, y0, y1, r, color, glow = false) {
  const R = Math.ceil(r) + 1;
  for (let y = y0; y < y1; y++)
    for (let z = flo(cz - R); z <= Math.ceil(cz + R); z++)
      for (let x = flo(cx - R); x <= Math.ceil(cx + R); x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        if (dx * dx + dz * dz <= r * r) {
          const c = typeof color === 'function' ? color(x, y, z) : color;
          if (c !== null && c !== undefined) m.set(x, y, z, c, glow);
        }
      }
}

const bez = (a, b, c, t) => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]];
};

/** Thick curved tube along a quadratic bezier; colour fn gets (x,y,z,t). */
function tube(m, a, b, c, r0, r1, color, ringFn = null) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
  const steps = Math.ceil(len * 1.6);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [px, py, pz] = bez(a, b, c, t);
    const r = lerp(r0, r1, t) + (ringFn ? ringFn(py, t) : 0);
    const R = Math.ceil(r);
    for (let dz = -R; dz <= R; dz++)
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dz * dz + dy * dy * 0.7 > r * r) continue;
          const x = flo(px + dx + 0.5);
          const y = flo(py + dy + 0.5);
          const z = flo(pz + dz + 0.5);
          const col = typeof color === 'function' ? color(x, y, z, t) : color;
          if (col !== null && col !== undefined) m.set(x, y, z, col);
        }
  }
}

/**
 * Generic leaf: a midrib that arcs (pitch0 rising, curl bending it down) with either a solid blade or
 * feathery leaflets along both sides. col(x,y,z,t,e): t along the leaf, e from midrib to edge.
 */
function leaf(m, bx, by, bz, ang, len, pitch0, curl, o) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const step = 0.5;
  const n = Math.ceil(len / step);
  const hw = o.width ?? 4;
  const shape = o.shape ?? ((t) => Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.12)) ** 0.75);
  const ldroop = o.ldroop ?? 0.6;
  const sweep = o.sweep ?? 0.45;
  const vdepth = o.vdepth ?? 0.35;
  const spacing = (o.spacing ?? 2) * 2;
  const seed = o.seed ?? 1;
  let px = bx;
  let py = by;
  let pz = bz;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const pitch = pitch0 - curl * t;
    px += ca * Math.cos(pitch) * step;
    pz += sa * Math.cos(pitch) * step;
    py += Math.sin(pitch) * step;
    const mx = flo(px);
    const my = flo(py);
    const mz = flo(pz);
    const half = hw * shape(t) * (1 - (o.rag ?? 0) * hash3(i, mx, mz, seed));
    if (o.mid) m.set(mx, my, mz, o.mid(mx, my, mz, t));
    if (o.leaflets) {
      if (i % spacing >= (o.lthick ?? 1)) continue;
      const L = Math.max(1, Math.round(half));
      for (const side of [-1, 1]) {
        const jl = L - (hash3(i, side, mx + mz, seed + 4) > 0.7 ? 1 : 0);
        for (let k = 1; k <= jl; k++) {
          const lx = flo(px - sa * side * k * 0.95 + ca * k * sweep);
          const lz = flo(pz + ca * side * k * 0.95 + sa * k * sweep);
          const ly = flo(py - k * ldroop);
          m.set(lx, ly, lz, o.col(lx, ly, lz, t, k / L));
        }
      }
    } else {
      for (let s = -half; s <= half; s += 0.5) {
        const lx = flo(px - sa * s);
        const lz = flo(pz + ca * s);
        const ly = flo(py - Math.abs(s) * vdepth);
        const e = half > 0 ? Math.abs(s) / half : 0;
        if (o.holes && o.holes(lx, ly, lz, t, e)) continue;
        m.set(lx, ly, lz, o.col(lx, ly, lz, t, e));
      }
    }
  }
}

/** Clump of broad leaves: flat ellipsoid shaded dark underside to bright top. */
function clump(m, cx, cy, cz, rx, ry, rz, pal, seed, noise = 0.55) {
  blob(
    m, cx, cy, cz, rx, ry, rz,
    (x, y, z) => {
      const up = (y + 0.5 - cy) / ry;
      const idx = clamp(flo((up * 0.5 + 0.5) * 3.4 + (hash3(x, y, z, seed + 5) - 0.5) * 1.5), 0, 3);
      return J(pal[idx], x, y, z, seed, 0.05);
    },
    seed, noise
  );
}

const LEAF_PALS = {
  jade: [0x0e5a3e, 0x147a4a, 0x22a050, 0x7ad44a],
  emerald: [0x126b3a, 0x1d8f45, 0x35b84c, 0xa6e05a],
  teal: [0x0a5a56, 0x11807a, 0x1fa890, 0x6adcb0],
  lime: [0x1f7a38, 0x3fa044, 0x78cc48, 0xd0ee68],
  deep: [0x08402c, 0x0d5a3a, 0x167a48, 0x3aa55a],
};

/** Moss on exposed tops (and a bit on sides). Works on stone-like models. */
function mossify(m, seed, top = 0.55, side = 0.12, ymin = 0) {
  const jobs = [];
  for (let z = 0; z < m.sz; z++)
    for (let y = ymin; y < m.sy; y++)
      for (let x = 0; x < m.sx; x++) {
        if (!m.has(x, y, z) || m.get(x, y, z) & (1 << 25)) continue;
        const patch = hash3(x >> 2, y >> 2, z >> 2, seed + 40);
        if (!m.has(x, y + 1, z) && hash3(x, y, z, seed + 41) < top * clamp((patch - 0.3) * 2.4, 0, 1.5)) jobs.push([x, y, z, 1]);
        else if (
          (!m.has(x + 1, y, z) || !m.has(x - 1, y, z) || !m.has(x, y, z + 1) || !m.has(x, y, z - 1)) &&
          patch > 1 - side * 1.6 && hash3(x, y, z, seed + 42) < 0.6
        )
          jobs.push([x, y, z, 0]);
      }
  for (const [x, y, z, t] of jobs) {
    m.set(x, y, z, J(MOSS[flo(hash3(x, y, z, seed + 43) * 4)], x, y, z, seed, 0.06));
    if (t && hash3(x, y, z, seed + 44) > 0.8 && !m.has(x, y + 1, z)) m.set(x, y + 1, z, J(MOSS[3], x, y, z, seed, 0.06));
  }
}

/** Hanging vines from random side edges downward with the odd leaf. */
function vines(m, seed, count, minLen, maxLen, y0 = 0, region = null) {
  const rng = new RNG(seed * 17 + 5);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let placed = 0;
  for (let tries = 0; tries < count * 60 && placed < count; tries++) {
    const x = rng.int(0, m.sx - 1);
    const z = rng.int(0, m.sz - 1);
    let y = m.sy - 1;
    while (y > y0 && !m.has(x, y, z)) y--;
    if (y <= y0 + 3) continue;
    if (region && !region(x, y, z)) continue;
    const [dx, dz] = rng.pick(dirs);
    if (m.has(x + dx, y, z + dz)) continue;
    const len = rng.int(minLen, maxLen);
    const vx = x + dx;
    const vz = z + dz;
    for (let k = 0; k < len; k++) {
      const yy = y - k;
      if (yy < y0 || m.has(vx, yy, vz)) break;
      m.set(vx, yy, vz, J(k % 7 === 6 ? 0x3aa64a : 0x1f6a34, vx, yy, vz, seed, 0.1));
      if (k % 5 === 3) {
        const sd = hash3(vx, yy, vz, seed) > 0.5 ? 1 : -1;
        if (!m.has(vx + sd, yy, vz)) m.set(vx + sd, yy, vz, J(0x4cc050, vx, yy, vz, seed, 0.1));
        if (!m.has(vx, yy, vz + sd)) m.set(vx, yy, vz + sd, J(0x2fa046, vx, yy, vz, seed, 0.1));
      }
    }
    placed++;
  }
}

/* ---------------------------------- palms --------------------------------- */

const PALM_RING = [0x7d6c55, 0xc4a87c, 0xb69a6c, 0xaa8e62];

function palm(seed, { h, dx = 0, dz = 0, vox = 0.29, nf = 8, wobble = 0.07, crownDark = 1, wid = 3.2 }) {
  const rng = new RNG(seed * 41 + 9);
  const H = Math.round(h / vox);
  const fl = Math.round((h * 0.42 + 0.5) / vox);
  const R = 5;
  const ox = Math.round(dx / vox);
  const oz = Math.round(dz / vox);
  const bx = R + Math.max(0, -ox);
  const bz = R + Math.max(0, -oz);
  const M = new VoxelModel(R * 2 + Math.abs(ox) + 2, H + 4, R * 2 + Math.abs(oz) + 2);
  const wx = rng.range(-1, 1) * H * wobble;
  const wz = rng.range(-1, 1) * H * wobble;
  const top = [bx + ox + wx * 0.3, H, bz + oz + wz * 0.3];
  const p0 = [bx, 0, bz];
  const p1 = [bx + ox * 0.14 + wx, H * 0.58, bz + oz * 0.14 + wz];
  const rb = Math.max(1.0, H * 0.04);
  const rt = Math.max(0.75, H * 0.022);
  // The trunk: ringed with the scars of old fronds, swollen at the foot where the roots break out, and
  // wrapped under the crown in the fibrous boots the last fronds left behind.
  tube(
    M, p0, p1, top, rb + 0.7, rt,
    (x, y, z, t) => {
      let c = PALM_RING[y % 3 === 0 ? 0 : 1 + ((y + (hash3(x, 0, z, seed + 1) > 0.5 ? 1 : 0)) % 3)];
      if (t > 0.95) c = 0xa6c04a;
      else if (t > 0.86) c = hash3(x, y, z, seed + 2) > 0.45 ? 0x6e5236 : 0x8a6a44;
      else if (hash3(x, 0, z, seed) > 0.72) c = shade(c, 0.84);
      if (y < 2) c = shade(c, 0.8);
      return J(c, x, y, z, seed, 0.04);
    },
    (y) => Math.max(0, 0.9 - y * 0.4)
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const d = rb + 1.4 + rng.range(0, 0.8);
    M.set(flo(bx + Math.cos(a) * d), 0, flo(bz + Math.sin(a) * d), J(0x7d6c55, i, 0, 0, seed, 0.06));
  }
  const nut = rng.int(4, 6);
  for (let i = 0; i < nut; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rr = rng.range(1.1, 1.8);
    const green = rng.chance(0.35);
    const cx = top[0] + Math.cos(a) * rr;
    const cz = top[2] + Math.sin(a) * rr;
    const cy = top[1] - rng.range(0.8, 1.8);
    blob(M, cx, cy - 0.3, cz, 0.9, 1.0, 0.9, (x, y, z) => J(green ? 0x8a9a32 : 0x6a4426, x, y, z, seed, 0.1), seed + i, 0.1);
  }
  // Each frond is a rib that arches out of the crown and bows over, with leaflets hanging in pairs along it.
  const S = new Sprout();
  const at = [(top[0] - bx) * vox, (top[1] + 0.35) * vox, (top[2] - bz) * vox];
  const L = fl * vox;
  const frond = (a, len, up, down, tone, { lo = 0x1f7f38, hi = 0x86cc48, rib = 0xb4cc5c, steps = 9, width = wid * vox * 0.92, hang = 0.55 } = {}) => {
    let [x, y, z] = [at[0] + Math.cos(a) * 0.1, at[1], at[2] + Math.sin(a) * 0.1];
    const d = len / steps;
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const pitch = up + (down - up) * t;
      const nx = x + Math.cos(a) * Math.cos(pitch) * d;
      const ny = y + Math.sin(pitch) * d;
      const nz = z + Math.sin(a) * Math.cos(pitch) * d;
      S.leaf({ at: [x, y, z], yaw: a, up: pitch, down: pitch, len: d * 1.04, w: [vox * (0.42 - t * 0.26)], color: shade(mix(rib, hi, t), tone * crownDark), dark: 0.7 });
      if (k > 0) {
        const c = shade(mix(lo, hi, 0.15 + t * 0.6), tone * crownDark);
        const l = width * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.17)) ** 0.6;
        // Two pairs to a step near the crown, drawing closer to the rib's own line toward the tip.
        for (let q = 0; q < 2; q++) {
          const f = q / 2;
          for (const sd of [-1, 1]) {
            S.leaf({
              at: [x + (nx - x) * f, y + (ny - y) * f, z + (nz - z) * f], yaw: a + sd * (1.15 - t * 0.55), up: pitch * 0.35 + 0.1, down: -hang - 0.5 - t * 0.3,
              len: l * (0.94 + ((k + q) % 2) * 0.14), w: [d * 0.46, d * 0.3], color: (e) => shade(q ? c : shade(c, 0.93), 0.9 + e * 0.24), dark: 0.66,
            });
          }
        }
      }
      x = nx;
      y = ny;
      z = nz;
    }
    S.leaf({ at: [x, y, z], yaw: a, up: down, down: down - 0.3, len: d * 1.6, w: [d * 0.5, d * 0.22], color: shade(hi, tone * crownDark) });
  };
  for (let i = 0; i < nf; i++) {
    const upper = i % 2 === 0;
    const a = ((i + rng.range(-0.25, 0.25)) / nf) * Math.PI * 2;
    const up = upper ? rng.range(0.95, 1.2) : rng.range(0.35, 0.6);
    frond(a, L * rng.range(1, 1.18), up, up - (upper ? rng.range(1.75, 2.05) : rng.range(1.35, 1.65)), rng.range(0.92, 1.1) * (upper ? 1.08 : 0.92));
  }
  // The spear: next year's frond, still folded, and one half open beside it.
  frond(rng.range(0, 6.28), L * 0.62, 1.4, 0.9, 1.2, { steps: 5, hang: 0.1, width: wid * vox * 0.5 });
  // Dead fronds, brown and folded down against the trunk under the crown.
  for (let i = 0; i < 3; i++) {
    at[1] = (top[1] - 1.4) * vox;
    frond(rng.range(0, 6.28), L * rng.range(0.42, 0.58), -0.55, -1.45, 0.95, { lo: 0x8a6a38, hi: 0xc09a54, rib: 0x9a7a46, steps: 5, width: wid * vox * 0.5, hang: 0.7 });
  }
  return join([...bundle([[M, vox, bx, 0, bz]]), S.part()]);
}

export function buildPalms() {
  return [
    palm(1, { h: 6.2, nf: 9 }),
    palm(2, { h: 7.5, nf: 10, dx: 1.6, dz: 0.8 }),
    palm(3, { h: 5.4, nf: 8, dx: -1.2, dz: 1.5 }),
    palm(4, { h: 6.9, nf: 9, dx: 0.6, dz: -1.8 }),
  ];
}

export function buildPalmsLean() {
  return [
    palm(11, { h: 6.4, dx: 5.2, dz: 0.4, nf: 9, wobble: 0.04 }),
    palm(12, { h: 7, dx: 6.2, dz: -0.8, nf: 9, wobble: 0.04 }),
    palm(13, { h: 5.8, dx: 4.6, dz: 1, nf: 8, wobble: 0.05 }),
  ];
}

export function buildPalmsShort() {
  return [
    palm(21, { h: 2.3, vox: 0.2, nf: 6, wobble: 0.05, wid: 2.4 }),
    palm(22, { h: 2.7, vox: 0.2, nf: 6, dx: 0.5, dz: 0.3, wobble: 0.06, wid: 2.4 }),
  ];
}

/* ------------------------------ canopy trees ------------------------------ */

const BARK = [0x7a6e60, 0x6a5e52, 0x8a7e6e, 0x5e5448];

/** A jungle leaf's colour: `pal` runs dark to bright; `lit` is 0 in shade, 1 in the sun. Leaves gather in clumps of one tone. */
function jLeaf(pal, x, y, z, seed, lit) {
  const idx = clamp(flo(lit * 3.5 + (hash3(x >> 1, y >> 1, z >> 1, seed + 5) - 0.5) * 1.5), 0, 3);
  return J(pal[idx], x, y, z, seed, 0.03);
}

/** A bromeliad sat on a trunk or bough: a rosette of stiff leaves round a bright heart. */
function perch(L, p, a, col, seed) {
  const s = L.s;
  const cx = p[0] + Math.cos(a) * s;
  const cz = p[2] + Math.sin(a) * s;
  for (let i = 0; i < 4; i++) {
    const b = a + (i - 1.5) * 0.9;
    K.put(L, cx + Math.cos(b) * s, p[1] + (i % 2) * s, cz + Math.sin(b) * s, J(i % 2 ? 0x6ad850 : 0x239a46, i, 1, 2, seed, 0.08));
  }
  K.put(L, cx, p[1] + s, cz, col);
  K.put(L, cx + Math.cos(a) * s, p[1] + s * 2, cz + Math.sin(a) * s, 0xffe070);
}

/**
 * A rainforest emergent: a grey column standing on thin buttress fins taller than a hunter, mossed and
 * hung with bromeliads, that carries a wide, flat-topped crown on heavy boughs far above the rest of
 * the canopy, each bough with its own pad of leaves, and lianas let down from the crown.
 */
function giant(seed, total) {
  const rng = new RNG(seed * 61 + 5);
  const cb = total - 4.9;
  const tiers = [LEAF_PALS.deep, LEAF_PALS.jade, LEAF_PALS.emerald, LEAF_PALS.teal, LEAF_PALS.lime];
  const bark = (x, y, z) => {
    let c = pickC(BARK, x >> 1, y >> 1, z >> 1, seed);
    if (hash3(x, flo((y + flo(hash3(x, 0, z, seed + 2) * 5)) / 5), z, seed + 3) > 0.72) c = shade(c, 0.76);
    if (y < 3) c = shade(c, 0.84);
    const moss = hash3(x >> 1, y >> 1, z >> 1, seed + 9) > 0.7 - (y < 14 ? 0.1 : 0);
    return J(moss ? MOSS[flo(hash3(x, y, z, seed) * 3)] : c, x, y, z, seed, 0.05);
  };
  const leaf = (x, y, z, v, d, g, i) => jLeaf(tiers[clamp(flo(g * 4.4 + hash3(i, seed, 1, 3) * 1.1), 0, 4)], x, y, z, seed, K.leafLight(v, g, 0.85));
  const nb = rng.int(5, 7);
  const tree = K.broadleaf(rng, {
    H: total, trunkH: cb + 0.5, trunkR: 0.78, crownR: 5.6, crownY: cb + 0.2, lean: 0.5, flat: 0.7, topR: 0.56, heartR: 0.62, under: 0.6,
    fine: 0.3, coarse: 0.42, fineHalf: 5.4, taper: 0.2, flare: 0, rootN: 0, boughR: 0.5, leaderR: 0.3, hang: 0.5, noise: 0.4,
    flute: { n: nb, depth: 2.9, pow: 3.2, fade: 4.4, curve: 1.5, phase: rng.range(0, 6) },
    plan: K.spreadPlan(rng, 8, { low: 0.22, high: 0.6, reach: 0.74, size: 0.42 }),
    seed, bark, limb: (x, y, z) => J(pickC(BARK, x, y, z, seed + 20), x, y, z, seed, 0.05), leaf,
  });
  const { T, F } = tree;
  const orchCols = [0xff5fa8, 0xff8a2a, 0xb050ee, 0xff6a50, 0xffd04a];
  for (let i = 0; i < 6; i++) {
    const a = rng.range(0, Math.PI * 2);
    const p = tree.stemAt(rng.range(4.4, cb - 0.6));
    perch(T, [p[0] + Math.cos(a) * 0.62, p[1], p[2] + Math.sin(a) * 0.62], a, orchCols[i % 5], seed + i);
  }
  tree.tips.forEach((tp, i) => {
    if (i % 2 === 0) perch(T, K.along(tp.pts, 0.3), tp.a + 1.5, orchCols[(i + 2) % 5], seed + 30 + i);
  });
  // Lianas, from the underside of the crown toward the ground.
  const vr = new RNG(seed * 5);
  for (let i = 0; i < 16; i++) {
    const a = vr.range(0, Math.PI * 2);
    const d = 5.2 * vr.range(0.35, 1);
    const px = Math.cos(a) * d;
    const pz = Math.sin(a) * d;
    const fx = K.vx(F, px);
    const fz = K.vz(F, pz);
    let fy = 0;
    while (fy < F.m.sy && !F.m.has(fx, fy, fz)) fy++;
    if (fy >= F.m.sy) continue;
    const y0 = K.wy(F, fy);
    const len = vr.range(1.6, Math.min(7, y0 - 0.6));
    for (let k = 0; k * T.s < len; k++) {
      const y = y0 - k * T.s;
      K.put(T, px, y, pz, J(k % 7 === 6 ? 0x3eaa4c : 0x1b5a2e, k, i, 0, seed, 0.1));
      if (k % 6 === 4) K.put(T, px + (vr.chance(0.5) ? T.s : -T.s), y, pz, J(0x4cc050, k, i, 1, seed, 0.1));
    }
  }
  const S = K.leafSprays(F, tree.masses, { seed, per: 2.2, len: 0.75, w: 0.42, droop: 1.3 });
  return join([...bundle([K.entry(T), K.entry(F)]), S.part()]);
}

export function buildJungleGiants() {
  return [giant(1, 12), giant(2, 13.4), giant(3, 11.4)];
}

/** A canopy tree: a buttressed, vine-wound trunk that forks into boughs under a deep, layered crown, shaded below and bright where it meets the sun. */
function broadleaf(seed) {
  const rng = new RNG(seed * 71 + 3);
  const H = 6.6 + rng.int(0, 8) * 0.125;
  const g1 = [LEAF_PALS.jade, LEAF_PALS.teal, LEAF_PALS.emerald, LEAF_PALS.deep][seed % 4];
  const g2 = [LEAF_PALS.lime, LEAF_PALS.emerald, LEAF_PALS.lime, LEAF_PALS.jade][seed % 4];
  const wood = [0x6a5a48, 0x5c4e3e, 0x76664f];
  const bark = (x, y, z) => {
    let c = pickC(wood, x >> 1, y >> 1, z >> 1, seed);
    if (hash3(x, flo((y + flo(hash3(x, 0, z, seed + 2) * 4)) / 4), z, seed + 3) > 0.74) c = shade(c, 0.78);
    if (hash3(x >> 1, y >> 1, z >> 1, seed + 9) > 0.8) c = MOSS[flo(hash3(x, y, z, seed) * 3)];
    return J(c, x, y, z, seed, 0.05);
  };
  const th = H * 0.5;
  const leaf = (x, y, z, v, d, g, i) => jLeaf(g + hash3(i, seed, 1, 3) * 0.5 > 0.62 ? g2 : g1, x, y, z, seed, K.leafLight(v, g, 0.7));
  const tree = K.broadleaf(rng, {
    H, trunkH: th, trunkR: 0.5, crownR: 2.85, crownY: th + 0.1, lean: 0.4, flat: 0.66, topR: 0.56, heartR: 0.56,
    fine: 0.25, coarse: 0.32, fineHalf: 1.8, taper: 0.24, flare: 0, rootN: 0, boughR: 0.46, hang: 0.9, noise: 0.42,
    flute: { n: 5, depth: 1.6, pow: 3, fade: 1.8, curve: 1.4, phase: rng.range(0, 6) },
    plan: K.spreadPlan(rng, 5, { low: 0.28, high: 0.62, reach: 0.68, size: 0.46 }),
    seed, bark, limb: (x, y, z) => J(0x5c4e3e, x, y, z, seed, 0.05), leaf,
  });
  const { T, F } = tree;
  // A liana wound round the trunk, in leaf here and there.
  for (let y = 0.4; y < th; y += T.s * 0.5) {
    const p = tree.stemAt(y);
    const a = y * 2.8 + seed;
    const r = 0.5 * (1 - 0.24 * (y / th)) + (y < 1.2 ? 0.25 * (1 - y / 1.2) : 0) + 0.1;
    K.put(T, p[0] + Math.cos(a) * r, y, p[2] + Math.sin(a) * r, J(Math.floor(y * 8) % 7 === 0 ? 0x4cc050 : 0x1f6a34, Math.round(y * 16), 0, 0, seed, 0.1));
  }
  const S = K.leafSprays(F, tree.masses, { seed, per: 5.5, len: 0.5, w: 0.28, droop: 1.35 });
  K.strands(F, rng, { count: 16, rMin: 0.9, rMax: 2.6, yMin: th - 1.4, len: () => rng.range(0.5, 1.7), leaf: 0.2, step: 0.28, out: S, col: (t, h) => shade(mix(0x1f7a3c, 0x62c04a, t), 0.9 + h * 0.2) });
  return join([...bundle([K.entry(T), K.entry(F)]), S.part()]);
}

export function buildBroadleaf() {
  return [broadleaf(1), broadleaf(2), broadleaf(3), broadleaf(4)];
}

/* --------------------------------- bananas -------------------------------- */

/**
 * One broad blade of a plant whose leaves the wind tears: a rib that arches over, and strips of leaf down both sides of it,
 * close enough to read as one blade and separate enough to show the rips. `prof(t)` is its half width along its length.
 */
function tornLeaf(S, at, a, len, up, down, prof, { lo, hi, rib, steps = 8, ribW = 0.05, seed = 1, gap = 0.94, tone = 1, sag = 0.5, slant = 1.28 }) {
  let [x, y, z] = at;
  const d = len / steps;
  for (let k = 0; k < steps; k++) {
    const t = (k + 0.5) / steps;
    const pitch = up + (down - up) * t;
    const nx = x + Math.cos(a) * Math.cos(pitch) * d;
    const ny = y + Math.sin(pitch) * d;
    const nz = z + Math.sin(a) * Math.cos(pitch) * d;
    S.leaf({ at: [x, y + 0.012, z], yaw: a, up: pitch, down: pitch, len: d * 1.03, w: [ribW * (1.15 - t * 0.7)], color: shade(rib, tone), dark: 0.75 });
    const half = prof(t);
    if (half > 0.03) {
      for (const sd of [-1, 1]) {
        const h = hash3(k, sd, seed, 61);
        const c = shade(mix(lo, hi, 0.15 + t * 0.45 + h * 0.25), tone * (0.94 + h * 0.1));
        S.leaf({
          at: [x, y, z], yaw: a + sd * (slant - t * 0.42), up: 0.28 + pitch * 0.2, down: -sag - h * 0.35,
          len: half * (0.92 + h * 0.18), w: [d * gap * (1.02 - (h > 0.7 ? 0.12 : 0)), d * gap * (h > 0.55 ? 0.72 : 0.9)], color: (e) => shade(c, 0.88 + e * 0.2), dark: 0.66,
        });
      }
    }
    x = nx;
    y = ny;
    z = nz;
  }
  return [x, y, z];
}

/** A banana plant: a sheathed stem, great blades that the wind has torn to strips, one new leaf still rolled, and a hand-over-hand bunch hung from its own stalk. */
function banana(seed, purple) {
  const rng = new RNG(seed * 33 + 1);
  const vox = 0.115;
  const H = Math.round((2.2 + seed * 0.2) / vox);
  const M = new VoxelModel(12, H + 1, 12);
  for (let y = 0; y < H; y++) {
    const rr = lerp(3.1, 1.9, y / H);
    cyl(M, 6, 6, y, y + 1, rr, (x, yy, z) => {
      const side = flo(Math.atan2(z - 5.5, x - 5.5) * 1.3 + 9);
      const sheath = (yy + side * 5) % 17;
      const c = y < 4 ? 0x6a7a36 : mix(0x7fae48, 0xa4cc58, y / H);
      if (sheath === 0) return shade(0x8a6a3a, 1);
      return J(shade(c, sheath < 3 ? 0.86 : side % 2 ? 0.95 : 1.03), x, yy, z, seed, 0.03);
    });
  }
  const S = new Sprout();
  const top = H * vox;
  const nl = 8;
  for (let i = 0; i < nl; i++) {
    const a = (i / nl) * Math.PI * 2 + rng.range(-0.2, 0.2);
    const len = rng.range(2.4, 3.1);
    const up = i % 2 === 0;
    const old = i === nl - 1;
    tornLeaf(S, [Math.cos(a) * 0.1, top - 0.1 - (old ? 0.3 : 0), Math.sin(a) * 0.1], a, old ? len * 0.8 : len, up ? 1.2 : old ? 0.2 : 0.75, up ? -0.55 : old ? -1.35 : -1.0,
      (t) => (t < 0.1 ? 0 : 0.56 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) ** 0.55), {
        lo: old ? 0x9a8a3a : 0x2f8f3a, hi: old ? 0xd0b850 : 0x8ad050, rib: old ? 0xb09850 : 0xd4e682, steps: 9, ribW: 0.09, seed: seed * 10 + i, tone: 0.92 + (i % 3) * 0.07, sag: 0.35,
      });
  }
  // The new leaf, still rolled.
  S.prism([0, top - 0.2, 0], [Math.cos(seed) * 0.12, 1, Math.sin(seed) * 0.12], 1.35, 0.075, 0x9ad85a, { sides: 5, shoulder: 0.5, tip: 0xd6f090 });
  // The bunch.
  const ba = rng.range(0, 6.28);
  const out = [Math.cos(ba), Math.sin(ba)];
  const bx = out[0] * 0.52;
  const bz = out[1] * 0.52;
  S.stem([[out[0] * 0.1, top - 0.15, out[1] * 0.1], [out[0] * 0.34, top + 0.16, out[1] * 0.34]], 0.1, 0x6a9a3c, { w1: 0.09 });
  S.stem([[bx, top - 1.55, bz], [bx * 0.98, top - 0.6, bz * 0.98], [out[0] * 0.33, top + 0.14, out[1] * 0.33]], 0.07, 0x6a9a3c, { w1: 0.09, foot: 0.9 });
  for (let k = 0; k < 5; k++) {
    const y = top - 0.42 - k * 0.2;
    const n = 7;
    const rr = 0.2 - k * 0.022;
    for (let f = 0; f < n; f++) {
      const fa = k * 0.45 + (f / n) * Math.PI * 2;
      const c = shade(k > 3 ? 0xc4d84a : mix(0xf8d838, 0xf0c22c, (f % 3) / 2), 0.95 + (f % 2) * 0.08);
      // A finger that leaves the stalk downward and curls up at its end.
      const p = [bx + Math.cos(fa) * rr * 0.7, y, bz + Math.sin(fa) * rr * 0.7];
      S.add(p[0], p[2], y - 0.06, y + 0.14, 0.075, 0.075, c, { yaw: -fa, lx: Math.cos(fa) * 0.09, lz: Math.sin(fa) * 0.09, foot: 0.8, cap: false });
      S.add(p[0] + Math.cos(fa) * 0.09, p[2] + Math.sin(fa) * 0.09, y + 0.13, y + 0.2, 0.06, 0.06, 0x7a7a34, { yaw: -fa, foot: 0.95 });
    }
  }
  if (purple) {
    S.prism([bx, top - 1.5, bz], [0, -1, 0], 0.46, 0.13, 0x7a2a8e, { sides: 6, shoulder: 0.45, tip: 0x4a1660, foot: 1.1 });
    for (let k = 0; k < 3; k++) S.leaf({ at: [bx, top - 1.52, bz], yaw: ba + k * 2.1, up: 0.2, down: -0.7, len: 0.24, w: [0.17, 0.12], color: k ? 0x9a3aa8 : 0xb04a7a, dark: 0.8 });
  }
  return join([...bundle([[M, vox, 6, 0, 6]]), S.part()]);
}

export function buildBananas() {
  return [banana(1, true), banana(2, false), banana(3, true)];
}

/* ------------------------------ ground cover ------------------------------ */

/**
 * Elephant ears and split-leaf monstera: stalks rising from one crown, each with a great heart-shaped blade folded about a
 * pale rib. A monstera's blade is cut into fingers.
 */
function bigLeaves(seed, kind) {
  const rng = new RNG(seed * 19 + 4);
  const S = new Sprout();
  const n = 5 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const len = rng.range(1.05, 1.42) * (kind === 0 ? 1.15 : 1);
    const stalk = rng.range(0.6, 1.3);
    const s1 = [Math.cos(a) * 0.2, stalk * 0.6, Math.sin(a) * 0.2];
    const e = [Math.cos(a) * (0.24 + stalk * 0.4), stalk, Math.sin(a) * (0.24 + stalk * 0.4)];
    S.stem([[Math.cos(a) * 0.05, -0.05, Math.sin(a) * 0.05], s1, e], 0.075, fade(0x3f8f3c, 0x74b84a), { w1: 0.05, yaw: a });
    const mons = kind === 1 || (kind === 3 && i % 2 === 0);
    const tone = 0.92 + (i % 3) * 0.08;
    const from = [e[0] - Math.cos(a) * len * 0.1, e[1] - 0.02, e[2] - Math.sin(a) * len * 0.1];
    if (mons) {
      tornLeaf(S, from, a, len, 0.6, -0.55, (t) => len * 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) ** 0.6, { lo: 0x1f7f3c, hi: 0x5cc04e, rib: 0xb4e07a, steps: 7, ribW: 0.045, seed: seed * 7 + i, gap: 0.8, tone, sag: 0.2, slant: 1.15 });
    } else {
      const W = len * 0.92;
      const c = (t) => shade(mix(0x238340, 0x7ace58, 0.15 + t * 0.6), tone);
      S.leaf({ at: from, yaw: a, up: 0.55, down: -0.75, len, w: [W * 0.72, W, W * 0.94, W * 0.72, W * 0.42, W * 0.14], color: c, fold: 0.3, rib: 1.18, dark: 0.62 });
      // The two lobes of the heart, behind the stalk, and the ribs that show pale on the blade.
      for (const sd of [-1, 1]) S.leaf({ at: [from[0], from[1] + 0.015, from[2]], yaw: a + sd * 2.45, up: -0.1, down: -0.5, len: len * 0.32, w: [W * 0.4, W * 0.26], color: shade(0x2b8c44, tone), dark: 0.62 });
      S.leaf({ at: [from[0], from[1] + 0.02, from[2]], yaw: a, up: 0.55, down: -0.7, len: len * 0.94, w: [0.05, 0.045, 0.035, 0.02], color: 0xbce48a, under: false });
    }
  }
  // A young leaf still rolled, in the heart of it.
  S.prism([0, 0, 0], [Math.cos(seed * 2) * 0.2, 1, Math.sin(seed * 2) * 0.2], 0.8, 0.055, 0x86d05c, { sides: 5, shoulder: 0.5, tip: 0xc6f090 });
  return [S.part()];
}

export function buildBigLeaves() {
  return [bigLeaves(1, 0), bigLeaves(2, 1), bigLeaves(3, 0), bigLeaves(4, 3)];
}

/** A tree fern's young crown: long fronds that spring up and bow right over, feathered down both sides, with fiddleheads in the middle. */
function fern(seed) {
  const rng = new RNG(seed * 23 + 1);
  const S = new Sprout();
  const n = 11 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const high = i % 2 === 0;
    const len = rng.range(1.35, 1.95) * (high ? 0.86 : 1);
    const up = high ? rng.range(1.15, 1.35) : rng.range(0.7, 0.95);
    const down = high ? -0.35 : -0.6;
    const tone = 0.93 + (i % 3) * 0.07;
    const steps = 8;
    let [x, y, z] = [Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06];
    const d = len / steps;
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const pitch = up + (down - up) * t;
      const nx = x + Math.cos(a) * Math.cos(pitch) * d;
      const ny = y + Math.sin(pitch) * d;
      const nz = z + Math.sin(a) * Math.cos(pitch) * d;
      const c = shade(mix(0x1f9440, 0x84dc4c, t * 0.85), tone);
      S.leaf({ at: [x, y, z], yaw: a, up: pitch, down: pitch, len: d * 1.04, w: [0.05 - t * 0.026], color: shade(mix(0x8ab04a, c, t), tone), dark: 0.7 });
      if (k > 0) {
        const l = 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.14)) ** 0.8;
        for (const sd of [-1, 1]) S.leaf({ at: [x, y, z], yaw: a + sd * (1.2 - t * 0.4), up: 0.14 + pitch * 0.25, down: -0.45, len: l, w: [d * 0.8, d * 0.46], color: (e) => shade(c, 0.9 + e * 0.2), dark: 0.64 });
      }
      x = nx;
      y = ny;
      z = nz;
    }
    S.leaf({ at: [x, y, z], yaw: a, up: down, down: down - 0.3, len: d * 1.1, w: [d * 0.4, d * 0.16], color: shade(0xa4e060, tone) });
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + seed;
    const h = 0.4 + i * 0.14;
    S.stem([[Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], [Math.cos(a) * 0.1, h, Math.sin(a) * 0.1]], 0.05, 0x8ab04a);
    S.add(Math.cos(a) * 0.15, Math.sin(a) * 0.15, h - 0.05, h + 0.08, 0.12, 0.07, 0xa6cc5c, { yaw: -a, foot: 0.82 });
  }
  return [S.part()];
}

export function buildFerns() {
  return [fern(1), fern(2), fern(3)];
}

/* --------------------------------- bamboo --------------------------------- */

/** A stand of bamboo: jointed culms leaning out of one clump, a dark ring at every node, thin side shoots with drooping blades of leaf high up, and each culm bowing over at its tip. */
function bambooCluster(seed) {
  const rng = new RNG(seed * 29 + 8);
  const vox = 0.2;
  const L = K.layer(vox, -2.6, 2.6, 0, 9.2, -2.6, 2.6);
  const S = new Sprout();
  const n = seed === 1 ? 6 : 7;
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, 6.28);
    const d = i === 0 ? 0 : rng.range(0.25, 1);
    const x0 = Math.cos(a) * d;
    const z0 = Math.sin(a) * d;
    const h = rng.range(5, 8) * (i === 0 ? 1 : 0.85);
    const la = rng.range(0, 6.28);
    const lean = rng.range(0.15, 0.7);
    const yellow = rng.chance(0.35);
    const seg = rng.range(0.7, 0.95);
    const seam = rng.range(0, seg);
    const r0 = i === 0 ? 0.17 : rng.range(0.09, 0.14);
    const tip = [x0 + Math.cos(la) * lean, h, z0 + Math.sin(la) * lean];
    const pts = K.curve([x0, 0, z0], [x0 + Math.cos(la) * lean * 0.1, h * 0.6, z0 + Math.sin(la) * lean * 0.1], tip, 12);
    const tone = rng.range(0.92, 1.08);
    K.tube(L, pts, (t) => (t > 0.72 ? 0.09 : r0), (x, y) => {
      const wy = K.wy(L, y);
      const k = flo(((wy + seam) % seg) / vox);
      const base = yellow ? 0xd6bc46 : wy > h * 0.7 ? 0x62b440 : 0x4aa23e;
      if (k === 0) return yellow ? 0x8a7a2c : 0x2a5f28;
      return shade(base, tone);
    });
    // Side shoots from the upper nodes, each ending in a spray of blades that hangs from it.
    const spray = (p, ba, g) => {
      for (let q = 0; q < 6; q++) {
        const b = ba + (q - 2.5) * 0.52;
        const c = shade(g, 0.88 + (q % 3) * 0.13);
        S.leaf({ at: [p[0], p[1] + (q % 2) * 0.05, p[2]], yaw: b, up: 0.55 - (q % 2) * 0.4, down: -1.15, len: 0.52 + (q % 3) * 0.1, w: [0.1, 0.13, 0.07], color: (t) => shade(c, 0.9 + t * 0.2), dark: 0.68 });
      }
    };
    let node = 0;
    for (let y = seg - seam + seg * 2; y < h - 0.3; y += seg) {
      if (y < h * 0.5) continue;
      const p = K.along(pts, y / h);
      const ba = la + node * 2.4 + rng.range(-0.4, 0.4);
      const bl = rng.range(0.4, 0.75);
      const end = [p[0] + Math.cos(ba) * bl, p[1] + bl * 0.5, p[2] + Math.sin(ba) * bl];
      S.stem([p, end], 0.055, 0x4a8a3a, { w1: 0.04 });
      spray(end, ba, node % 3 === 0 ? 0x8ad04c : node % 3 === 1 ? 0x3aa644 : 0x5cba46);
      node++;
      if (i > 2) y += seg;
    }
    // The bowed tip and its plume.
    const end = [tip[0] + Math.cos(la) * 0.6, h - 0.2, tip[2] + Math.sin(la) * 0.6];
    K.tube(L, K.curve(tip, [tip[0] + Math.cos(la) * 0.4, h + 0.2, tip[2] + Math.sin(la) * 0.4], end, 4), 0.05, 0x6ab83e);
    spray(K.along(pts, 0.88), la + 1.2, 0x7ac848);
    spray(end, la, 0x9ad850);
    spray([tip[0], h + 0.1, tip[2]], la + 2.6, 0x62b440);
  }
  // Dry sheaths and leaf litter round the foot of the clump.
  for (let i = 0; i < 10; i++) {
    const a = rng.range(0, 6.28);
    const d = rng.range(0.3, 1.3);
    S.leaf({ at: [Math.cos(a) * d, 0.03, Math.sin(a) * d], yaw: a * 3, up: 0.12, down: -0.05, len: 0.34, w: [0.12, 0.08], color: rng.chance(0.5) ? 0xc8b06c : 0x9a8848 });
  }
  // New shoots, sheathed and pointed, at the edge of the clump.
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + seed;
    S.prism([Math.cos(a) * 1.15, -0.04, Math.sin(a) * 1.15], [Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12], rng.range(0.35, 0.8), 0.09, 0x9a8a4c, { sides: 5, shoulder: 0.35, tip: 0x8ac050 });
  }
  return join([...bundle([K.entry(L)]), S.part()]);
}

export function buildBamboo() {
  return [bambooCluster(1), bambooCluster(2), bambooCluster(3)];
}

/* -------------------------------- flowers --------------------------------- */

const HELI = [
  { bract: [0xe02a2a, 0xff5a2a], tip: 0xf2d43a },
  { bract: [0xf2c42a, 0xffdf55], tip: 0x8ac040 },
  { bract: [0xff5aa0, 0xff8ac0], tip: 0xe03a7a },
];

/** Heliconia: paddle leaves on long stalks, and flower spikes of boat-shaped bracts set one above another to either side. */
function heliconia(seed) {
  const rng = new RNG(seed * 47 + 6);
  const pal = HELI[(seed - 1) % 3];
  const S = new Sprout();
  const nl = 6;
  for (let i = 0; i < nl; i++) {
    const a = (i / nl) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const h = rng.range(0.34, 0.66);
    const e = [Math.cos(a) * 0.16, h, Math.sin(a) * 0.16];
    S.stem([[Math.cos(a) * 0.05, -0.03, Math.sin(a) * 0.05], e], 0.05, 0x5aa044, { w1: 0.035, yaw: a });
    const len = rng.range(0.72, 0.98);
    const tone = 0.93 + (i % 3) * 0.08;
    S.leaf({ at: e, yaw: a, up: 1.0, down: -0.5, len, w: [0.18, 0.28, 0.29, 0.22, 0.1], color: (t) => shade(mix(0x26863e, 0x7ccc54, 0.1 + t * 0.7), tone), fold: 0.38, rib: 1.35, dark: 0.64 });
  }
  for (let q = 0; q < 2; q++) {
    const a = seed * 1.3 + q * 2.4;
    const H = (q ? 0.86 : 1.2) + seed * 0.06;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const at = (t) => [dx * (0.05 + t * t * 0.26), H * t, dz * (0.05 + t * t * 0.26)];
    S.stem([at(0), at(0.35), at(0.7), at(1)], 0.05, fade(0x4a9a3e, pal.bract[0], 1.1), { w1: 0.035, yaw: a });
    const nb = q ? 4 : 6;
    for (let k = 0; k < nb; k++) {
      const t = 0.5 + (k / nb) * 0.48;
      const p = at(t);
      const side = k % 2 ? 1 : -1;
      const yaw = a + side * 1.35;
      const size = 0.44 - k * 0.04;
      const c = (e) => mix(mix(pal.bract[0], pal.bract[1], k / nb), pal.tip, Math.max(0, e - 0.55) * 1.7);
      // A bract: a stiff keeled boat, open to the sky, with the small flowers showing in it.
      S.leaf({ at: p, yaw, up: 0.35, down: 0.75, len: size, w: [0.15, 0.17, 0.07], color: c, fold: 0.85, rib: 0.86, dark: 0.82, soft: 0.45 });
      if (k < 4) S.add(p[0] + Math.cos(yaw) * size * 0.34, p[2] + Math.sin(yaw) * size * 0.34, p[1] + size * 0.14, p[1] + size * 0.44, 0.03, 0.03, 0xfff0b0, { yaw, foot: 0.85 });
    }
    const top = at(1);
    S.leaf({ at: top, yaw: a, up: 1.2, down: 0.9, len: 0.16, w: [0.07, 0.04], color: pal.bract[1], dark: 0.85 });
  }
  return [S.part()];
}

export function buildHeliconia() {
  return [heliconia(1), heliconia(2), heliconia(3)];
}

/** Orchids: strap leaves from a mossy knot of root, and arching sprays of wide-winged flowers, open below and in bud at the tip. */
function orchidPlant(seed) {
  const rng = new RNG(seed * 13 + 6);
  const S = new Sprout();
  const cols = [[0xff6aae, 0xffa8d2, 0xc02a6e], [0xa05aee, 0xd0a4ff, 0x5a1fa8], [0xfffdf8, 0xf0f2ff, 0xd84a94]][(seed - 1) % 3];
  S.add(0, 0, -0.05, 0.08, 0.2, 0.18, 0x6a5a3c, { yaw: seed, foot: 0.7 });
  S.add(0.04, 0.03, 0.05, 0.12, 0.13, 0.12, 0x5f9a40, { yaw: seed + 0.7, foot: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.28 + rng.range(-0.2, 0.2);
    S.leaf({ at: [Math.cos(a) * 0.04, 0.06, Math.sin(a) * 0.04], yaw: a, up: rng.range(0.6, 1.0), down: -0.5, len: rng.range(0.4, 0.6), w: [0.1, 0.13, 0.12, 0.06], color: (t) => mix(0x237f3c, 0x62bc4c, t), fold: 0.3, rib: 0.86, dark: 0.64 });
  }
  const spikes = 2 + (seed % 2);
  for (let s = 0; s < spikes; s++) {
    const a = (s / spikes) * 6.28 + 0.6 + seed;
    const H = rng.range(0.74, 0.98);
    const reach = rng.range(0.3, 0.42);
    const at = (t) => [Math.cos(a) * reach * t * t, H * (1 - (1 - t) ** 1.7) - Math.max(0, t - 0.8) * 0.5, Math.sin(a) * reach * t * t];
    S.stem([at(0), at(0.3), at(0.6), at(0.85), at(1)], 0.032, 0x5a9a3e, { w1: 0.02 });
    for (let b = 0; b < 5; b++) {
      const t = 0.46 + b * 0.125;
      const p = at(Math.min(1, t));
      const face = a + (b % 2 ? 0.75 : -0.75);
      if (b === 4) {
        S.add(p[0], p[2], p[1] - 0.05, p[1] + 0.04, 0.05, 0.05, mix(cols[0], 0x9ac060, 0.4), { yaw: a, foot: 0.85 });
        continue;
      }
      const l = 0.135 - b * 0.012;
      const fx = Math.cos(face);
      const fz = Math.sin(face);
      const c = [p[0] + fx * 0.04, p[1], p[2] + fz * 0.04];
      // Two wide petals, three narrow sepals behind them, and the lip hung out in front.
      for (const sd of [-1, 1]) S.leaf({ at: c, yaw: face + sd * 1.5, up: 0.35, down: 0.05, len: l * 1.1, w: [l * 1.1, l * 0.8], roll: sd * -1.1, color: (e) => shade(mix(cols[0], cols[1], e), 1.04), dark: 0.9, soft: 0.8 });
      S.leaf({ at: c, yaw: face, up: 1.35, down: 1.2, len: l * 1.15, w: [l * 0.62, l * 0.4], color: cols[1], dark: 0.92, soft: 0.8 });
      for (const sd of [-1, 1]) S.leaf({ at: c, yaw: face + sd * 1.1, up: -0.95, down: -1.1, len: l * 1.05, w: [l * 0.55, l * 0.34], color: cols[1], dark: 0.92, soft: 0.8 });
      S.leaf({ at: [c[0] + fx * 0.015, c[1] - 0.005, c[2] + fz * 0.015], yaw: face, up: -0.1, down: -0.9, len: l * 0.75, w: [l * 0.45, l * 0.62], color: (e) => mix(0xffd84a, cols[2], e * 1.4), dark: 0.85, soft: 0.8 });
    }
  }
  return [S.part()];
}

export function buildOrchids() {
  return [orchidPlant(1), orchidPlant(2), orchidPlant(3)];
}

/** A tropical shrub: woody feet, heaped leaf masses with separate glossy leaves standing out of them. Returns the grid, the leaves and the masses. */
function shrub(seed, rng, { lumps, size, pal, bright = 1.12, per = 13, len = 0.24, w = 0.15 }) {
  const L = K.layer(size, -1.3, 1.3, 0, 1.6, -1.3, 1.3);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + seed;
    K.tube(L, [[Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], [Math.cos(a) * 0.36, 0.5, Math.sin(a) * 0.36]], 0.05, 0x6a4a30);
  }
  const masses = lumps.map(([x, y, z, rx, ry], i) => ({ c: [x, y, z], rx, ry, i }));
  masses.forEach((M, i) => K.leafMass(L, M.c[0], M.c[1], M.c[2], M.rx, M.ry, M.rx, (x, y, z, v) => jLeaf(pal, x, y, z, seed + i, K.leafLight(v, K.wy(L, y) / 1.3, 0.6)), seed * 7 + i, { noise: 0.3, under: 0.8 }));
  return { L, masses, S: K.leafSprays(L, masses, { seed, per, len, w, droop: 1.2, bright, tip: 0.6 }) };
}

/** A point on the outside of a shrub and the way it faces: the `k`th of a set spread evenly over it, or null where another mass covers it. */
function bloomSpot(masses, k) {
  const M = masses[k % masses.length];
  const a = k * 2.399;
  const v = 0.92 - ((k * 0.618) % 1) * 0.8;
  const q = Math.sqrt(1 - v * v);
  const p = [M.c[0] + Math.cos(a) * q * M.rx * 1.03, M.c[1] + v * M.ry * 1.06, M.c[2] + Math.sin(a) * q * M.rx * 1.03];
  if (masses.some((O) => O !== M && ((p[0] - O.c[0]) / O.rx) ** 2 + ((p[1] - O.c[1]) / O.ry) ** 2 + ((p[2] - O.c[2]) / O.rx) ** 2 < 1)) return null;
  return { p, a, v };
}

/** Hibiscus: a rounded bush hung with wide trumpet flowers, each with a dark throat and a long stamen standing out of it. */
function hibiscus(seed) {
  const rng = new RNG(seed * 9 + 2);
  const R = 0.5 + seed * 0.05;
  const lumps = [[0, 0.58, 0, R, 0.42]];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + rng.range(-0.3, 0.3);
    lumps.push([Math.cos(a) * 0.42, rng.range(0.34, 0.5), Math.sin(a) * 0.42, rng.range(0.34, 0.44), rng.range(0.28, 0.34)]);
  }
  const { L, masses, S } = shrub(seed, rng, { lumps, size: 0.14, pal: [0x1d6a3a, 0x2f8e46, 0x45a84c, 0x6ac858], per: 11 });
  const cols = [[0xe02838, 0xff6a70, 0x8a0f24], [0xffce28, 0xfff08a, 0xc8401c], [0xff7a58, 0xffb498, 0xb02a3c]][(seed - 1) % 3];
  let n = 0;
  for (let k = 0; k < 40 && n < 9; k++) {
    const s = bloomSpot(masses, k);
    if (!s) continue;
    n++;
    const l = n % 4 === 3 ? 0.12 : 0.185;
    const tilt = Math.acos(clamp(s.v, -1, 1)) * 0.55;
    for (let q = 0; q < 5; q++) {
      const b = s.a + q * 1.257;
      const lean = Math.cos(b - s.a) * tilt;
      S.leaf({ at: s.p, yaw: b, up: 0.75 - lean, down: 0.1 - lean, len: l * 1.2, w: [l * 0.62, l * 1.05, l * 0.8], color: (t) => (t < 0.34 ? cols[2] : mix(cols[0], cols[1], t - 0.3)), dark: 0.82 });
    }
    const d = [Math.cos(s.a) * Math.sin(tilt), Math.cos(tilt), Math.sin(s.a) * Math.sin(tilt)];
    S.add(s.p[0], s.p[2], s.p[1], s.p[1] + l * 1.2 * d[1], 0.026, 0.026, 0xffe9a0, { yaw: s.a, lx: d[0] * l * 1.2, lz: d[2] * l * 1.2, foot: 0.9, cap: false });
    S.add(s.p[0] + d[0] * l * 1.2, s.p[2] + d[2] * l * 1.2, s.p[1] + l * 1.05 * d[1], s.p[1] + l * 1.45 * d[1], 0.05, 0.05, 0xffc030, { yaw: s.a + 0.6, foot: 0.9 });
  }
  return join([...bundle([K.entry(L)]), S.part()]);
}

export function buildHibiscus() {
  return [hibiscus(1), hibiscus(2), hibiscus(3)];
}

/** A jungle thicket: a wide, uneven bush in deep greens, starred all over with clusters of small flowers in two colours. */
function tropBush(seed) {
  const rng = new RNG(seed * 5 + 11);
  const pal = [LEAF_PALS.deep, LEAF_PALS.jade, LEAF_PALS.teal][seed - 1];
  const lumps = [[0, 0.72, 0, 0.62, 0.46]];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + rng.range(-0.25, 0.25);
    const d = rng.range(0.45, 0.62);
    lumps.push([Math.cos(a) * d, rng.range(0.4, 0.72), Math.sin(a) * d, rng.range(0.4, 0.52), rng.range(0.3, 0.42)]);
  }
  const { L, masses, S } = shrub(seed, rng, { lumps, size: 0.16, pal, per: 9, len: 0.32, w: 0.19 });
  const fc = [[0xff4a8a, 0xffd23a], [0xff7a2a, 0xff3a5a], [0xffffff, 0xff9ad0]][seed - 1];
  let n = 0;
  for (let k = 0; k < 70 && n < 17; k++) {
    const s = bloomSpot(masses, k);
    if (!s) continue;
    n++;
    const c = fc[n % 2];
    const l = 0.1;
    // Four or five little stars in a cluster.
    for (let q = 0; q < 3; q++) {
      const b = s.a + q * 2.09;
      const p = [s.p[0] + Math.cos(b) * 0.055, s.p[1] + 0.02 + (q % 2) * 0.025, s.p[2] + Math.sin(b) * 0.055];
      S.bloom(p[0], p[1], p[2], { petals: 4, len: l, w: [l * 0.8], color: shade(c, 0.94 + q * 0.06), heart: q === 0 ? 0xfff0a0 : null, up: 0.35, down: 0.35, yaw: b, hw: 0.035, hh: 0.03 });
    }
  }
  return join([...bundle([K.entry(L)]), S.part()]);
}

export function buildTropBush() {
  return [tropBush(1), tropBush(2), tropBush(3)];
}

/* ------------------------------ water / shore ------------------------------ */

/** A mangrove: a short trunk held clear of the water on arching prop roots, wet and dark where the tide reaches, a low spreading crown, and aerial roots let down from the boughs. */
function mangrove(seed) {
  const rng = new RNG(seed * 37 + 2);
  // How far the roots go under the trunk's foot: as far as a beach can fall across their spread, or the tips on the
  // low side hang in the air.
  const gy = 1.1;
  const th = 2.4 + seed * 0.4;
  const T = K.layer(0.2, -3, 3, -gy, th + 0.8, -3, 3);
  const F = K.layer(0.27, -3, 3, th - 1.4, th + 1.5, -3, 3);
  const wood = [0x6b3f26, 0x7a4a2e, 0x5a3420];
  const bark = (x, y, z) => {
    const wy = K.wy(T, y);
    if (wy < 0.3) return J(wy < 0 ? 0x2c3a22 : 0x3c4a2a, x, y, z, seed, 0.08);
    let c = pickC(wood, x, y >> 1, z, seed);
    if (hash3(x, y >> 2, z, seed + 3) > 0.78) c = shade(c, 0.8);
    // A tide line of pale barnacles.
    if (wy < 0.55 && hash3(x, y, z, seed + 4) > 0.7) c = 0xb8b4a0;
    return J(c, x, y, z, seed, 0.07);
  };
  const lean = [rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3)];
  const base = [0, 0.95, 0];
  const fork = [lean[0], th, lean[2]];
  K.tube(T, K.curve(base, [lean[0] * -0.5, (th + 0.95) / 2, lean[2] * -0.5], fork, 6), (t) => 0.36 - t * 0.1, bark);
  const n = 7 + seed;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const d = rng.range(1.35, 2.35);
    const hy = rng.range(1.0, 2.2);
    const p0 = [Math.cos(a) * 0.2, hy, Math.sin(a) * 0.2];
    const pts = K.curve(p0, [Math.cos(a) * d * 0.75, hy + 0.55, Math.sin(a) * d * 0.75], [Math.cos(a) * d, -gy, Math.sin(a) * d], 8);
    // No thinner than its voxels: a finer tip broke into loose blocks that hovered over the sand.
    K.tube(T, pts, (t) => 0.22 - t * 0.04, bark);
    // A root off the root, as they branch on their way down.
    if (i % 2 === 0) {
      const q = K.along(pts, 0.45);
      const a2 = a + (i % 4 ? 0.7 : -0.7);
      K.tube(T, K.curve(q, [q[0] + Math.cos(a2) * 0.5, q[1], q[2] + Math.sin(a2) * 0.5], [q[0] + Math.cos(a2) * 0.8, -gy, q[2] + Math.sin(a2) * 0.8], 5), 0.1, bark);
    }
  }
  // Breathing roots standing out of the mud.
  for (let i = 0; i < 9; i++) {
    const a = rng.range(0, 6.28);
    const d = rng.range(0.9, 2.6);
    K.tube(T, [[Math.cos(a) * d, -gy, Math.sin(a) * d], [Math.cos(a) * d, rng.range(0.1, 0.45), Math.sin(a) * d]], 0.1, bark);
  }
  const pal = [LEAF_PALS.emerald, LEAF_PALS.jade, LEAF_PALS.lime][seed - 1] || LEAF_PALS.emerald;
  const limb = (x, y, z) => J(0x5a3a28, x, y, z, seed, 0.06);
  const masses = [{ c: [fork[0], th + 0.5, fork[2]], r: 1.15 }];
  const nbough = 5;
  const a0 = rng.range(0, 6.28);
  for (let i = 0; i < nbough; i++) {
    const a = a0 + (i / nbough) * Math.PI * 2 + rng.range(-0.25, 0.25);
    const reach = rng.range(1.15, 1.75);
    const tip = [fork[0] + Math.cos(a) * reach, th + rng.range(-0.2, 0.3), fork[2] + Math.sin(a) * reach];
    const pts = K.curve([fork[0], th - 0.3, fork[2]], [fork[0] + Math.cos(a) * reach * 0.5, th - 0.2, fork[2] + Math.sin(a) * reach * 0.5], tip, 6);
    K.tube(T, pts, (t) => 0.16 - t * 0.08, bark, { t1: 0.7 });
    K.tube(F, pts, 0.1, limb, { t0: 0.4 });
    masses.push({ c: [tip[0], tip[1] + 0.2, tip[2]], r: rng.range(0.85, 1.15) });
    // An aerial root dropping from the bough toward the water.
    if (i % 2 === 0) {
      const q = K.along(pts, 0.7);
      K.tube(T, [q, [q[0] + rng.range(-0.1, 0.1), rng.range(-0.5, 0.6), q[2] + rng.range(-0.1, 0.1)]], 0.05, 0x5a3a28);
    }
  }
  masses.sort((p, q) => p.c[1] - q.c[1]);
  masses.forEach((M, i) => {
    K.leafMass(F, M.c[0], M.c[1], M.c[2], M.r, M.r * 0.6, M.r, (x, y, z, v) => jLeaf(pal, x, y, z, seed + i, K.leafLight(v, (K.wy(F, y) - th + 0.3) / 1.9, 0.7)), seed + i * 3, { noise: 0.42, under: 0.6 });
  });
  const S = K.leafSprays(F, masses.map((M, i) => ({ c: M.c, rx: M.r, ry: M.r * 0.6, i })), { seed, per: 5.5, len: 0.42, w: 0.24, droop: 1.1 });
  return join([...bundle([K.entry(T), K.entry(F)]), S.part()]);
}

export function buildMangrove() {
  return [mangrove(1), mangrove(2), mangrove(3)];
}

/** A flat round pad afloat: a disc of wedges with a slit cut to the middle, its rim turned up, veined from the centre. */
function pad(S, x, y, z, r, a0, lo, hi, { sides = 10, rim = 0.05, vein = 0x7cc865 } = {}) {
  const slit = 0.3;
  for (let k = 0; k < sides; k++) {
    const q0 = a0 + slit / 2 + (k / sides) * (Math.PI * 2 - slit);
    const q1 = a0 + slit / 2 + ((k + 1) / sides) * (Math.PI * 2 - slit);
    const P = (q, rr, h) => [x + Math.cos(q) * rr, y + h, z + Math.sin(q) * rr];
    const c = shade(k % 2 ? lo : mix(lo, hi, 0.35), 1);
    S.quad(P(q1, r * 0.08, 0), P(q1, r * 0.93, 0.004), P(q0, r * 0.93, 0.004), P(q0, r * 0.08, 0), [0, 1, 0], c, [0.86, 1.04, 1.04, 0.86]);
    const n = [-Math.cos((q0 + q1) / 2) * 0.4, 0.9, -Math.sin((q0 + q1) / 2) * 0.4];
    S.quad(P(q1, r * 0.93, 0.004), P(q1, r, rim), P(q0, r, rim), P(q0, r * 0.93, 0.004), n, hi, [0.95, 1.1, 1.1, 0.95]);
    S.quad(P(q0, r * 0.93, -0.03), P(q0, r, rim), P(q1, r, rim), P(q1, r * 0.93, -0.03), [Math.cos(q0), 0.1, Math.sin(q0)], 0x7a4a4e, [0.6, 0.9, 0.9, 0.6]);
    if (k % 2 === 0) {
      const u = [Math.cos(q0) * 0.012, Math.sin(q0) * 0.012];
      S.quad([x - u[1], y + 0.008, z + u[0]], [x + Math.cos(q0) * r * 0.88 - u[1] * 0.4, y + 0.011, z + Math.sin(q0) * r * 0.88 + u[0] * 0.4], [x + Math.cos(q0) * r * 0.88 + u[1] * 0.4, y + 0.011, z + Math.sin(q0) * r * 0.88 - u[0] * 0.4], [x + u[1], y + 0.008, z - u[0]], [0, 1, 0], vein, [1, 1, 1, 1]);
    }
  }
}

/** Lotus: pads that crowd without covering each other, a leaf or two held clear of the water, and many-petalled flowers about a golden heart. */
function lotus(seed) {
  const rng = new RNG(seed * 7 + 3);
  const S = new Sprout();
  const pads = 4 + seed;
  const placed = [];
  for (let i = 0; i < pads; i++) {
    let px = 0;
    let pz = 0;
    const r = rng.range(0.38, 0.62);
    for (let t = 0; t < 30; t++) {
      const a = rng.range(0, 6.28);
      const d = i === 0 ? 0 : rng.range(0.3, 1.3);
      px = Math.cos(a) * d;
      pz = Math.sin(a) * d;
      if (placed.every((q) => Math.hypot(q[0] - px, q[1] - pz) > q[2] + r - 0.06)) break;
    }
    placed.push([px, pz, r]);
    const raised = i === pads - 1;
    const y = raised ? 0.34 : 0.05 + i * 0.004;
    if (raised) S.stem([[px, -0.1, pz], [px + 0.03, 0.34, pz]], 0.045, 0x5a9a4a);
    pad(S, px, y, pz, raised ? r * 0.8 : r, rng.range(0, 6.28), 0x379a4c, 0x68c05a);
  }
  const fl = seed === 2 ? 1 : 2;
  for (let f = 0; f < fl; f++) {
    const q = placed[1 + f] || placed[0];
    const x = q[0] + rng.range(-0.1, 0.1);
    const z = q[1] + rng.range(-0.1, 0.1);
    const pink = (f + seed) % 2 === 0;
    const [lo, hi] = pink ? [0xffd6e6, 0xf4609e] : [0xfff6e0, 0xffffff];
    const y = 0.09;
    for (const [n, l, up, down, off] of [[8, 0.3, 0.15, 0.55, 0], [7, 0.25, 0.7, 1.05, 0.4], [5, 0.17, 1.15, 1.5, 0.2]]) {
      S.bloom(x, y, z, { petals: n, len: l, w: [l * 0.36, l * 0.46, l * 0.2], color: (t) => mix(lo, hi, t * 0.95), heart: null, up, down, yaw: off + f });
    }
    S.add(x, z, y, y + 0.12, 0.09, 0.09, 0xffd03c, { yaw: 0.4, foot: 0.85 });
    S.add(x, z, y + 0.1, y + 0.145, 0.06, 0.06, 0xb8d05a, { yaw: 1.1 });
  }
  // A bud on its stalk, still shut.
  const b = placed[placed.length - 2];
  S.stem([[b[0] + 0.1, 0, b[1]], [b[0] + 0.14, 0.4, b[1] + 0.03]], 0.035, 0x6aa050);
  S.prism([b[0] + 0.14, 0.38, b[1] + 0.03], [0.1, 1, 0], 0.24, 0.065, seed % 2 ? 0xf6a0c2 : 0xf4f0e0, { sides: 6, shoulder: 0.45, neck: 1.1, tip: 0xe8558f });
  return [S.part()];
}

export function buildLotus() {
  return [lotus(1), lotus(2), lotus(3)];
}

/** A curtain of vines: a mossy liana slung across the top, and strands of leaf let down from it at every length, some ending in a flower. */
function vineCurtain(seed) {
  const rng = new RNG(seed * 71 + 9);
  const S = new Sprout();
  const W = 4;
  const top = 3.95;
  const at = (x) => top + Math.sin(x * 2 + seed) * 0.07 - Math.cos((x / W) * Math.PI) * 0.06;
  const n = 12;
  for (let k = 0; k < n; k++) {
    const x0 = -W / 2 - 0.1 + (k / n) * (W + 0.2);
    const x1 = -W / 2 - 0.1 + ((k + 1) / n) * (W + 0.2);
    for (const [dy, dz, th, c] of [[0, 0, 0.14, 0x5a4a30], [0.07, 0.09, 0.09, 0x2f7a3c]]) {
      S.prism([x0, at(x0) + dy, Math.sin(k + dy * 20) * 0.04 + dz], [x1 - x0, at(x1) - at(x0), 0.03 * Math.cos(k * 2)], (x1 - x0) * 1.22, th, shade(c, 0.9 + (k % 3) * 0.09), { sides: 5, shoulder: 0.9, neck: 1, turn: k, foot: 0.95 });
    }
    for (let q = 0; q < 3; q++) {
      const a = 1.57 + (q - 1) * 1.1 + k;
      S.leaf({ at: [x0 + rng.range(0, 0.3), at(x0) + 0.08, 0.02], yaw: a, up: 0.7, down: -0.6, len: rng.range(0.22, 0.32), w: [0.13, 0.16, 0.08], color: fade(0x2f8a3e, 0x74cc52) });
    }
  }
  const greens = [[0x1f6f38, 0x4cb84a], [0x2a8040, 0x74cc50], [0x24763c, 0x5cc060]];
  let x = -W / 2;
  let i = 0;
  while (x < W / 2) {
    const len = rng.range(0.9, 3.7) * (0.62 + 0.38 * Math.sin(((x + W / 2) / W) * Math.PI));
    const z = rng.range(-0.08, 0.1);
    const [lo, hi] = greens[i % 3];
    const steps = Math.max(3, Math.round(len / 0.4));
    const d = len / steps;
    const sway = rng.range(-0.06, 0.06);
    const ph = rng.range(0, 6);
    const px = (t) => x + Math.sin(t * 5 + ph) * 0.05 + sway * t;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps;
      const t1 = (k + 1) / steps;
      const y1 = at(x) - t0 * len;
      const c = mix(lo, hi, t0);
      S.add(px(t1), z, y1 - d, y1, 0.034, 0.034, shade(0x3f7a38, 0.95), { yaw: k, lx: px(t0) - px(t1), foot: 1, cap: false });
      for (const sd of k % 2 ? [1, -1] : [-1, 1]) {
        S.leaf({ at: [px(t0), y1 - (sd > 0 ? d * 0.45 : 0), z], yaw: (sd > 0 ? 0 : Math.PI) + sd * 0.5 * (i % 2 ? 1 : -1), up: 0.1, down: -1.15, len: 0.3 - t0 * 0.08, w: [0.18, 0.1], color: shade(c, 0.92 + ((k + i) % 3) * 0.08), dark: 0.8 });
      }
    }
    if (len > 1.4 && i % 2 === 0) {
      const fc = [0xff6aa8, 0xffd84a, 0xffffff, 0xff8a3a][i % 4];
      S.bloom(px(1), at(x) - len, z, { petals: 5, len: 0.12, w: [0.08, 0.1, 0.05], color: fc, heart: 0xffe070, up: -0.5, down: 0.2, yaw: ph, hw: 0.05, hh: 0.03 });
    }
    x += rng.range(0.14, 0.24);
    i++;
  }
  return [S.part()];
}

export function buildVineCurtain() {
  return [vineCurtain(1), vineCurtain(2)];
}

/* ---------------------------------- stone --------------------------------- */

export function skullPix(u, v) {
  const inCross = (Math.abs(v - u) < 0.12 || Math.abs(v + u) < 0.12) && Math.abs(u) < 0.95 && Math.abs(v) < 0.95;
  const knob = [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].some(([kx, ky]) => Math.hypot(u - kx, v - ky) < 0.16);
  const head = ((u / 0.5) ** 2 + ((v - 0.15) / 0.5) ** 2 <= 1) || (Math.abs(u) < 0.3 && v > -0.42 && v < 0.0);
  if (head) {
    if (Math.hypot(u - 0.2, v - 0.12) < 0.13 || Math.hypot(u + 0.2, v - 0.12) < 0.13) return 2;
    if (v < 0.02 && v > -0.1 && Math.abs(u) < 0.07 + (0.02 - v) * 0.4) return 2;
    if (v < -0.22 && v > -0.4 && (Math.abs(u) < 0.02 || Math.abs(Math.abs(u) - 0.14) < 0.02)) return 2;
    return 1;
  }
  return inCross || knob ? 3 : 0;
}

/** A jungle rock: faceted green-grey stone half under moss, sized as the old round ones were. */
function mossRock(seed, size, vox, shape) {
  const rng = new RNG(seed * 9 + 1);
  const w = size * rng.range(0.55, 0.75) * 2;
  const d = size * rng.range(0.5, 0.7) * 2;
  const h = size * rng.range(0.35, 0.5) * 1.9;
  return buildSculptedRock({ seed, shape, w, d, h, vox, look: 'jungle' });
}

export function buildMossRocks() {
  return [0.9, 1.1, 1.3, 0.85].map((size, i) => mossRock(i + 1, size, 1 / 12, ['boulder', 'split', 'cluster', 'slab'][i]));
}

export function buildMossBoulders() {
  return [2.4, 2.9].map((size, i) => mossRock(10 + i, size, 0.125, ['outcrop', 'ledges'][i]));
}

/* ---------------------------------- beach --------------------------------- */


export function buildDriftwood() {
  return [1, 2, 3].map(buildDriftBole);
}

export function buildShells() {
  return [1, 2, 3].map(buildShellCluster);
}

export function buildStarfish() {
  return [1, 2].map(oneStarfish);
}

/** A shore rock: dark sea-worn stone with a tide line, barnacles and weed at its foot. */
function beachRock(seed, size, shape) {
  const rng = new RNG(seed * 13 + 5);
  const h = size * rng.range(0.28, 0.4) * 1.8;
  const d = size * rng.range(0.38, 0.48) * 2;
  return buildSculptedRock({ seed, shape, w: size + 0.1, d, h, vox: 1 / 12, look: 'beach' });
}

export function buildBeachRocks() {
  return [beachRock(1, 1.4, 'boulder'), beachRock(2, 1.9, 'slab'), beachRock(3, 1.1, 'cluster')];
}

export function buildCrabs() {
  return [1, 2].map(buildCrab);
}

export function buildRowboats() {
  // Hauled up on the sand: one upright, settled a little into it, and a blue one turned keel-up for the season.
  return [buildRowboat({ seed: 11, lift: 0.2 }), buildRowboat({ seed: 12, scheme: 'sky', upturned: true })];
}

export { buildAltar, buildIdols, buildRuinArch, buildRuinPillars };
export { buildAnchors, buildCannonPile, buildCannons, buildCargoStack, buildLanternPost, buildNetRack, buildPirateFlags, buildPlankPile, buildRopeCoil, buildSkullTotems, buildTikiTorch, buildTreasureChest };
export { mossify, vines, tube, leaf, clump, cyl, pickC, lerp, flo, WOOD, WOOD_DARK, IRON, SAND, STONE, MOSS, ROPE, LEAF_PALS };

export function buildJungleModels() {
  return {
    palms: setLod('palms', buildPalms),
    palmsLean: setLod('palmsLean', buildPalmsLean),
    palmsShort: setLod('palmsShort', buildPalmsShort),
    jungleGiants: setLod('jungleGiants', buildJungleGiants),
    broadleaf: setLod('broadleaf', buildBroadleaf),
    bananas: setLod('bananas', buildBananas),
    bigLeaves: setLod('bigLeaves', buildBigLeaves),
    ferns: setLod('ferns', buildFerns),
    bamboo: setLod('bamboo', buildBamboo),
    heliconia: setLod('heliconia', buildHeliconia),
    orchids: setLod('orchids', buildOrchids),
    hibiscus: setLod('hibiscus', buildHibiscus),
    tropBush: setLod('tropBush', buildTropBush),
    mangrove: setLod('mangrove', buildMangrove),
    lotus: setLod('lotus', buildLotus),
    vineCurtain: setLod('vineCurtain', buildVineCurtain),
    ruinPillars: setLod('ruinPillars', buildRuinPillars),
    ruinArch: setLod('ruinArch', buildRuinArch),
    idols: setLod('idols', buildIdols),
    altar: setLod('altar', buildAltar),
    mossRocks: setLod('mossRocks', buildMossRocks),
    mossBoulders: setLod('mossBoulders', buildMossBoulders),
    driftwood: setLod('driftwood', buildDriftwood),
    shells: setLod('shells', buildShells),
    starfish: setLod('starfish', buildStarfish),
    beachRocks: setLod('beachRocks', buildBeachRocks),
    crabs: setLod('crabs', buildCrabs),
    cannon: setLod('cannon', buildCannons),
    cannonPile: setLod('cannonPile', buildCannonPile),
    ropeCoil: setLod('ropeCoil', buildRopeCoil),
    anchor: setLod('anchor', buildAnchors),
    netRack: setLod('netRack', buildNetRack),
    rowboat: buildRowboats(),
    tikiTorch: setLod('tikiTorch', buildTikiTorch),
    lanternPost: setLod('lanternPost', buildLanternPost),
    pirateFlag: setLod('pirateFlag', buildPirateFlags),
    cargoStack: setLod('cargoStack', buildCargoStack),
    plankPile: setLod('plankPile', buildPlankPile),
    treasureChest: setLod('treasureChest', buildTreasureChest),
    skullTotems: setLod('skullTotems', buildSkullTotems),
    ...buildTribeModels({ setLod }),
    ...buildElvenModels({ setLod }),
    ...Object.fromEntries(
      Object.entries(buildShips({ blob, cyl, leaf, mossify, vines, skullPix, bundle, setLod })).map(([k, v]) => [k, Array.isArray(v[0]) ? v : [v]])
    ),
  };
}
