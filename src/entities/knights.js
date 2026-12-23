import * as THREE from 'three';
import { VoxelModel, RNG, hash3, shade, mix } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { relief } from './humanoid.js';
import { gripRoll } from './weaponModels.js';
import { HOLY, DEMON } from '../data/knights.js';
import { J, pick, frontZ, backZ, topY, spike, tube, skin, AtlasBaker } from './knightKit.js';
import { holyKnightHammerVoxels, demonKnightSwordVoxels, demonKnightShieldVoxels } from './knightWeapons.js';

/**
 * The Holy Knight and the Demon Knight, rigged like the orc and the yeti:
 * torso, head, two-piece arms and legs, plus a tabard and cape or a shard skirt.
 * Everything is sculpted to the two reference paintings in docs/reference.
 *
 * S is the rig unit: every joint, pivot and reach is measured in it. The
 * models are carved K voxels to the unit, so the detail is finer while the
 * skeleton, the size in the world and the animation stay where they were.
 * The pieces of each knight are meshed once into a shared texture atlas
 * (see AtlasBaker) and every knight of a kind shares that geometry.
 */
export const S = 0.03;
const K = 2;
const V = S / K;
const N = (u) => Math.round(u * K);

/** A voxel model painted in rig units that remembers which plate laid each voxel. */
class Sculpt extends VoxelModel {
  constructor(ux, uy, uz) {
    super(Math.ceil(ux * K), Math.ceil(uy * K), Math.ceil(uz * K));
    this.tag = new Uint8Array(this.data.length);
    this.cur = 0;
  }
  set(x, y, z, color, glow = false) {
    x |= 0;
    y |= 0;
    z |= 0;
    if (!this.inside(x, y, z)) return;
    super.set(x, y, z, color, glow);
    this.tag[this.idx(x, y, z)] = this.cur;
  }
  as(tag) {
    this.cur = tag;
    return this;
  }
}
/** Plates tagged DECO or above neither take nor cause edge trim. */
const DECO = 250;

/** Superellipsoid in units: p = 2 is round, higher is boxier. fn(x, y, z) is in voxels. */
function sel(M, cx, cy, cz, rx, ry, rz, fn, p = 2) {
  cx *= K; cy *= K; cz *= K; rx *= K; ry *= K; rz *= K;
  for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = Math.abs(x + 0.5 - cx) / rx;
        const dy = Math.abs(y + 0.5 - cy) / ry;
        const dz = Math.abs(z + 0.5 - cz) / rz;
        if (dx > 1 || dy > 1 || dz > 1) continue;
        if ((p === 2 ? dx * dx + dy * dy + dz * dz : dx ** p + dy ** p + dz ** p) <= 1) M.set(x, y, z, fn(x, y, z));
      }
}

/** Upright elliptical column from y0 to y1 (units); radii may taper to rx1, rz1 at the top. */
function cyl(M, cx, cz, y0, y1, rx, rz, fn, o = {}) {
  const { rx1 = rx, rz1 = rz, p = 2 } = o;
  const Y0 = N(y0);
  const Y1 = N(y1);
  cx *= K; cz *= K;
  for (let y = Y0; y < Y1; y++) {
    const t = (y + 0.5 - Y0) / (Y1 - Y0);
    const ax = (rx + (rx1 - rx) * t) * K;
    const az = (rz + (rz1 - rz) * t) * K;
    for (let z = Math.floor(cz - az); z <= Math.ceil(cz + az); z++)
      for (let x = Math.floor(cx - ax); x <= Math.ceil(cx + ax); x++) {
        const dx = Math.abs(x + 0.5 - cx) / ax;
        const dz = Math.abs(z + 0.5 - cz) / az;
        if (dx ** p + dz ** p <= 1) M.set(x, y, z, fn(x, y, z));
      }
  }
}

const NEAR = [];
for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if ((a || b || c) && !(a && b && c)) NEAR.push([a, b, c]);

/** Edge trim: where a plate's surface meets the surface of a plate laid under it, its rim (w voxels) takes fn. */
function trim(M, fn, w = 1) {
  const { sx, sy, sz, data, tag } = M;
  const open = new Uint8Array(data.length);
  for (let z = 0; z < sz; z++)
    for (let y = 0; y < sy; y++)
      for (let x = 0; x < sx; x++) {
        const i = x + sx * (y + sy * z);
        if (!data[i]) continue;
        if (x === 0 || y === 0 || z === 0 || x === sx - 1 || y === sy - 1 || z === sz - 1 || !data[i + 1] || !data[i - 1] || !data[i + sx] || !data[i - sx] || !data[i + sx * sy] || !data[i - sx * sy]) open[i] = 1;
      }
  const mark = new Uint8Array(data.length);
  let hits = [];
  for (let z = 1; z < sz - 1; z++)
    for (let y = 1; y < sy - 1; y++)
      for (let x = 1; x < sx - 1; x++) {
        const i = x + sx * (y + sy * z);
        const t = tag[i];
        if (!open[i] || t < 2 || t >= DECO) continue;
        for (const [a, b, c] of NEAR) {
          const j = i + a + sx * (b + sy * c);
          if (open[j] && tag[j] < t) {
            mark[i] = 1;
            hits.push(i);
            break;
          }
        }
      }
  const all = hits.slice();
  const step = [1, -1, sx, -sx, sx * sy, -sx * sy];
  for (let pass = 1; pass < w; pass++) {
    const next = [];
    for (const i of hits)
      for (const d of step) {
        const j = i + d;
        if (j < 0 || j >= data.length || mark[j] || !open[j] || tag[j] !== tag[i]) continue;
        mark[j] = 1;
        next.push(j);
      }
    all.push(...next);
    hits = next;
  }
  for (const i of all) {
    const x = i % sx;
    const y = ((i - x) / sx) % sy;
    const z = (i - x - sx * y) / (sx * sy);
    data[i] = (data[i] & ~0xffffff) | (fn(x, y, z) & 0xffffff);
  }
}

/** Outermost voxel seen from one side. Axis 2 looks along z at (x, y); axis 0 along x at (z, y); axis 1 along y at (x, z). */
function surfD(M, ax, sg, a, b) {
  const n = ax === 2 ? M.sz : ax === 0 ? M.sx : M.sy;
  for (let k = 0; k < n; k++) {
    const d = sg > 0 ? n - 1 - k : k;
    if (ax === 2 ? M.has(a, b, d) : ax === 0 ? M.has(d, b, a) : M.has(a, d, b)) return d;
  }
  return -1;
}
const putD = (M, ax, a, b, d, c, glow = false) => (ax === 2 ? M.set(a, b, d, c, glow) : ax === 0 ? M.set(d, b, a, c, glow) : M.set(a, d, b, c, glow));

/** A stripe drawn on the surface seen from one side, from (a0, b0) to (a1, b1) in units, w voxels wide. */
function lineS(M, ax, sg, a0, b0, a1, b1, fn, w = 2, raise = 0, glow = false) {
  a0 *= K; b0 *= K; a1 *= K; b1 *= K;
  const n = Math.ceil(Math.max(Math.abs(a1 - a0), Math.abs(b1 - b0))) || 1;
  const hits = new Map();
  for (let k = 0; k <= n; k++) {
    const a = Math.round(a0 + ((a1 - a0) * k) / n);
    const b = Math.round(b0 + ((b1 - b0) * k) / n);
    for (let da = 0; da < w; da++)
      for (let db = 0; db < w; db++) {
        const d = surfD(M, ax, sg, a + da, b + db);
        if (d >= 0) hits.set(a + da + 4096 * (b + db), [a + da, b + db, d]);
      }
  }
  for (const [a, b, d] of hits.values()) putD(M, ax, a, b, d + sg * raise, fn(a, b, d), glow);
}

/** Trim ring on rows y0 <= y < y1 (units); pred(xu, yu, zu) in units. */
const band = (M, y0, y1, fn, pred = null) => skin(M, N(y0), N(y1) - 1, fn, pred && ((x, y, z) => pred(x / K, y / K, z / K)));

/** Round spike and tube from knightKit, in units. */
const spk = (M, x, y, z, dx, dy, dz, len, r0, fn, r1 = 0.3) => spike(M, x * K, y * K, z * K, dx, dy, dz, len * K, r0 * K, fn, r1 * K);
const tub = (M, pts, r0, r1, fn) => tube(M, pts.map((p) => [p[0] * K, p[1] * K, p[2] * K]), r0 * K, r1 * K, fn);

/** A crystal spike in units, built of a few shrinking blocks: reads as a splintered shard and meshes into few faces. */
function qspike(M, x, y, z, dx, dy, dz, len, r0, fn, r1 = 0.25) {
  const l = Math.hypot(dx, dy, dz) || 1;
  const d = [dx / l, dy / l, dz / l];
  const n = Math.max(3, Math.min(7, Math.round((len * K) / 4)));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const r = Math.max(0.5, Math.round((r0 + (r1 - r0) * (k / (n - 1))) * K * 2) / 2);
    const c = [(x + d[0] * len * t) * K, (y + d[1] * len * t) * K, (z + d[2] * len * t) * K];
    const h = d.map((v) => r + (Math.abs(v) * len * K) / (2 * n));
    for (let iz = Math.round(c[2] - h[2]); iz < Math.round(c[2] + h[2]); iz++)
      for (let iy = Math.round(c[1] - h[1]); iy < Math.round(c[1] + h[1]); iy++)
        for (let ix = Math.round(c[0] - h[0]); ix < Math.round(c[0] + h[0]); ix++) M.set(ix, iy, iz, fn(ix, iy, iz, ((ix / K - x) * d[0] + (iy / K - y) * d[1] + (iz / K - z) * d[2]) / len));
  }
}

/** A flat blade of th voxels: from (x, y, z) along dir, hw wide at the root, tapering to a point. wa is its width axis. */
function shard(M, x, y, z, dir, len, hw, th, fn, wa = [1, 0, 0]) {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const d = [dir[0] / l, dir[1] / l, dir[2] / l];
  let nx = d[1] * wa[2] - d[2] * wa[1];
  let ny = d[2] * wa[0] - d[0] * wa[2];
  let nz = d[0] * wa[1] - d[1] * wa[0];
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  const steps = Math.ceil(len * K * 1.6);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const half = Math.max(0.5, hw * K * (1 - t) ** 0.85);
    const px = (x + d[0] * len * t) * K;
    const py = (y + d[1] * len * t) * K;
    const pz = (z + d[2] * len * t) * K;
    for (let u = -half; u <= half; u += 0.5)
      for (let q = 0; q < th; q++) {
        const vx = Math.floor(px + wa[0] * u + nx * q);
        const vy = Math.floor(py + wa[1] * u + ny * q);
        const vz = Math.floor(pz + wa[2] * u + nz * q);
        M.set(vx, vy, vz, fn(vx, vy, vz, t, Math.abs(u) > half - 1.2));
      }
  }
}

/** Stacked flat-sided slabs [y0, y1, rx, rz, dx, dz] (units): stepped plate that meshes into very few faces. */
function tiers(M, cx, cz, list, fn, p = 2.4) {
  for (const [y0, y1, rx, rz, dx = 0, dz = 0] of list) cyl(M, cx + dx, cz + dz, y0, y1, rx, rz, fn, { p });
}

/** A flat horn: discs of radius r0 -> r1 swept along a path in x/y (units), th voxels thick about z. */
function flatHorn(M, pts, z, th, r0, r1, fn) {
  const Z0 = Math.round(z * K - th / 2);
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const seg = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(seg * K * 2);
    for (let k = 0; k <= n; k++) {
      const u = (run + (seg * k) / n) / total;
      const r = Math.max(0.6, (r0 + (r1 - r0) * u) * K);
      const px = (ax + ((bx - ax) * k) / n) * K;
      const py = (ay + ((by - ay) * k) / n) * K;
      for (let y = Math.floor(py - r); y <= Math.ceil(py + r); y++)
        for (let x = Math.floor(px - r); x <= Math.ceil(px + r); x++) {
          if (Math.hypot(x + 0.5 - px, y + 0.5 - py) > r) continue;
          for (let q = 0; q < th; q++) M.set(x, y, Z0 + q, fn(x, y, Z0 + q, u));
        }
    }
    run += seg;
  }
}

/**
 * A jagged hem hung under a slab: a shell th voxels thick around the ellipse (rx, rz), falling from yTop
 * in saw teeth. lenFn(k) gives tooth k its length in units; teeth are w units wide along the rim.
 */
function fringe(M, cx, cz, yTop, rx, rz, w, lenFn, fn, o = {}) {
  const { th = 2, p = 2.4, base = 0.6, keep = null, seed = 0 } = o;
  const X = cx * K;
  const Z = cz * K;
  const RX = rx * K;
  const RZ = rz * K;
  const Y1 = N(yTop);
  const per = Math.PI * (rx + rz);
  const teeth = Math.max(3, Math.round(per / w));
  for (let z = Math.floor(Z - RZ); z <= Math.ceil(Z + RZ); z++)
    for (let x = Math.floor(X - RX); x <= Math.ceil(X + RX); x++) {
      const dx = x + 0.5 - X;
      const dz = z + 0.5 - Z;
      if ((Math.abs(dx) / RX) ** p + (Math.abs(dz) / RZ) ** p > 1) continue;
      if ((Math.abs(dx) / (RX - th)) ** p + (Math.abs(dz) / (RZ - th)) ** p <= 1) continue;
      if (keep && !keep(dx / K, dz / K)) continue;
      // Teeth of uneven width, each cut in three blunt steps.
      const a0 = (Math.atan2(dx / RX, dz / RZ) / (Math.PI * 2) + 1) % 1;
      const a = (a0 + (Math.sin(a0 * 61.3 + seed) * 0.32) / teeth + 1) % 1;
      const k = Math.floor(a * teeth);
      const f = a * teeth - k;
      const full = lenFn(k) * K;
      const len = Math.round(base * K + (Math.ceil((1 - Math.abs(2 * f - 1)) * 3) / 3) * full);
      for (let q = 0; q < len; q++) M.set(x, Y1 - 1 - q, z, fn(x, Y1 - 1 - q, z, (q + 0.5) / len, f));
    }
}

const shadeAll = (M) => relief(M, EMPTY);
const EMPTY = [];

/* ================================================================== */
/* HOLY KNIGHT                                                         */
/* ================================================================== */

const wh = (tone = 1, s = 3) => (x, y, z) => {
  const h = hash3(x, y, z, s);
  const c = HOLY.plate[h < 0.4 ? 0 : h < 0.68 ? 1 : h < 0.86 ? 2 : h < 0.95 ? 3 : 4];
  return shade(c, tone * (1 + (hash3(x >> 2, y >> 2, z >> 2, s + 9) - 0.5) * 0.08));
};
const gold = (x, y, z, s = 0) => (((x * 3 + y * 5 + z) & 3) === 0 ? J(HOLY.goldHi, x, y, z, 20 + s, 0.03) : J(HOLY.gold, x, y, z, 21 + s, 0.04));
const goldLo = (x, y, z, s = 0) => J(HOLY.goldLo, x, y, z, 22 + s, 0.05);
const goldTrim = (x, y, z) => (hash3(x, y, z, 19) < 0.22 ? goldLo(x, y, z, 1) : gold(x, y, z, 2));
const goldTip = (s = 0) => (x, y, z, t) => (t > 0.62 ? HOLY.goldHi : t < 0.18 ? goldLo(x, y, z, s) : gold(x, y, z, s));
const mailC = (x, y, z) => {
  const ring = ((x + (y >> 1)) & 1) === 0;
  return J(ring ? HOLY.mail : (y & 1) ? HOLY.mailLo : HOLY.mailHi, x, y, z, 23, 0.06);
};
const gauntC = (tone = 1) => (x, y, z) => J(shade(pick([HOLY.mail, HOLY.mailHi, HOLY.mail, HOLY.mailLo], x >> 1, y >> 1, z >> 1, 24), tone), x, y, z, 25, 0.06);

/**
 * A diamond plate set into the surface seen from one side: a raised gold rim, a pale
 * field and a glowing blue cross with a white heart. Sizes in units; (ca, cb) is its centre.
 */
function emblem(M, ax, sg, ca, cb, hw, hh, o = {}) {
  const { big = false, rimW = 2, seed = 0, raise = 0 } = o;
  const CA = N(ca);
  const CB = N(cb);
  const HW = hw * K;
  const HH = hh * K;
  const cells = [];
  for (let b = Math.floor(CB - HH); b <= Math.ceil(CB + HH); b++)
    for (let a = Math.floor(CA - HW); a <= Math.ceil(CA + HW); a++) {
      const da = a + 0.5 - CA;
      const db = b + 0.5 - CB;
      const u = Math.abs(da) / HW + Math.abs(db) / HH;
      if (u > 1) continue;
      const d = surfD(M, ax, sg, a, b);
      if (d >= 0) cells.push([a, b, d, u, da, db]);
    }
  const rimU = 1 - rimW / Math.min(HW, HH);
  const t = big ? 1 : 1;
  const vLen = HH * (big ? 0.6 : 0.58);
  const hLen = HW * (big ? 0.5 : 0.52);
  const hAt = Math.round(HH * 0.12);
  const prev = M.cur;
  M.cur = DECO;
  for (const [a, b, d, u, da, db] of cells) {
    if (u > rimU) {
      const c = ((a + b) & 1) === 0 ? J(HOLY.goldHi, a, b, d, seed + 1, 0.04) : J(HOLY.gold, a, b, d, seed + 2, 0.04);
      putD(M, ax, a, b, d, c);
      for (let q = 1; q <= raise; q++) putD(M, ax, a, b, d + sg * q, c);
      continue;
    }
    const dv = Math.abs(da) <= t && Math.abs(db) <= vLen ? 0 : Math.max(Math.abs(da) - t, Math.abs(db) - vLen);
    const dh = Math.abs(db - hAt) <= t && Math.abs(da) <= hLen ? 0 : Math.max(Math.abs(db - hAt) - t, Math.abs(da) - hLen);
    const dist = Math.min(dv, dh);
    if (dist <= 0) putD(M, ax, a, b, d, big ? HOLY.glowCore : Math.abs(da) <= t && Math.abs(db - hAt) <= t ? HOLY.glowCore : HOLY.glowHi, true);
    else if (dist <= (big ? 2 : 1)) putD(M, ax, a, b, d, dist <= 1 ? HOLY.glow : HOLY.halo, true);
    else putD(M, ax, a, b, d, shade(pick(HOLY.plate, a, b, d, seed + 5), u > rimU - 0.14 ? 0.86 : 1.1));
  }
  M.cur = prev;
}

const H_OY = 10;
function holyTorso() {
  const T = new Sculpt(64, 56, 40);
  const CX = 32;
  const CZ = 20;
  const ty = (y) => y + H_OY;
  // Mail under everything, then plate in flat-sided tiers from the fauld up: each takes a gold edge.
  T.as(0);
  tiers(T, CX, CZ, [[ty(-6), ty(3), 12, 8.4], [ty(3), ty(14), 10.4, 7.6], [ty(35), ty(39.4), 5.6, 5]], mailC);
  T.as(2); tiers(T, CX, CZ, [[ty(-4.6), ty(-1), 13.6, 9.8]], wh(0.97));
  T.as(3); tiers(T, CX, CZ, [[ty(-1), ty(2.4), 13.2, 9.5]], wh(1.01));
  T.as(4); tiers(T, CX, CZ, [[ty(2.4), ty(5.6), 12.6, 9.1]], wh(1.04));
  T.as(3); tiers(T, CX, CZ, [[ty(7.4), ty(10.6), 11.2, 8.3]], wh(1.0));
  T.as(4); tiers(T, CX, CZ, [[ty(10.6), ty(14), 12, 8.8]], wh(1.03));
  T.as(5); tiers(T, CX, CZ, [[ty(14), ty(17.4), 13, 9.3]], wh(1.05));
  T.as(6);
  tiers(T, CX, CZ, [[ty(17.4), ty(21), 14.6, 10, 0, 0.6], [ty(21), ty(25.4), 15.4, 10.6, 0, 1], [ty(25.4), ty(28), 15, 10, 0, 0.6]], wh(1.07));
  for (const s of [-1, 1]) tiers(T, CX + s * 7, CZ + 5.6, [[ty(19.4), ty(21.2), 6.4, 5], [ty(21.2), ty(26.6), 7.4, 5.8]], wh(1.1), 3);
  T.as(7); tiers(T, CX, CZ, [[ty(28), ty(31.2), 17, 9.3]], wh(1.05));
  T.as(8); tiers(T, CX, CZ, [[ty(31.2), ty(33.4), 10.6, 8], [ty(33.4), ty(35.6), 8.2, 7]], wh(1.09));
  for (const s of [-1, 1]) {
    T.as(5); tiers(T, CX + s * 10.8, CZ + 1, [[0, 2.4, 3.2, 7.4], [2.4, ty(1.6), 3.9, 8.5]], wh(1.03), 3);
    T.as(8); tiers(T, CX + s * 12.5, CZ - 1, [[ty(31.2), ty(33.6), 4.6, 6.6]], wh(1.04));
  }
  trim(T, goldTrim, 2);

  T.as(DECO);
  // Belt: a gold band with darker studs and a buckle cross.
  tiers(T, CX, CZ, [[ty(5.6), ty(7.4), 12.2, 8.9]], (x, y, z) => ((x >> 1) % 5 === 0 || (z >> 1) % 5 === 0 ? goldLo(x, y, z, 3) : gold(x, y, z, 4)));
  emblem(T, 2, 1, CX, ty(6.5), 3.4, 3.4, { seed: 3, raise: 1 });
  band(T, ty(34.4), ty(35.6), (x, y, z) => gold(x, y, z, 5));
  for (const s of [-1, 1]) {
    band(T, 0, 1.4, (x, y, z) => gold(x, y, z, 16), (x) => Math.abs(x - (CX + s * 10.8)) < 5);
    emblem(T, 0, s, CZ + 1, ty(-4), 4.6, 4.4, { seed: 18 });
    // The gold V that runs from each shoulder to the heart, and its echo on the belly.
    lineS(T, 2, 1, CX + s * 6.6, ty(26.6), CX + s * 15, ty(31), (x, y, z) => gold(x, y, z, 6), 3);
    lineS(T, 2, 1, CX + s * 9.6, ty(17.6), CX + s * 0.4, ty(12.4), (x, y, z) => gold(x, y, z, 8), 2);
    lineS(T, 2, 1, CX + s * 9.6, ty(16.4), CX + s * 0.4, ty(11.2), (x, y, z) => goldLo(x, y, z, 8), 1);
    lineS(T, 2, 1, CX + s * 10.4, ty(12.4), CX + s * 4, ty(8.4), (x, y, z) => goldLo(x, y, z, 9), 2);
    emblem(T, 2, 1, CX + s * 13.2, ty(29.5), 2.6, 1.7, { seed: 9 });
    // Fauld studs and the gold of the backplate.
    for (let k = 0; k < 4; k++) lineS(T, 2, 1, CX + s * (2.6 + k * 2.8), ty(0.2), CX + s * (2.6 + k * 2.8), ty(1.2), (x, y, z) => goldLo(x, y, z, 10), 2);
    lineS(T, 2, -1, CX + s * 9, ty(27.4), CX + s * 0.6, ty(15), (x, y, z) => gold(x, y, z, 13), 2);
    // Gold prongs on the collar, either side of the neck.
    qspike(T, CX + s * 14.5, ty(31.2), CZ - 1.5, s * 0.3, 1, -0.1, 10.5, 1.5, goldTip(14));
    qspike(T, CX + s * 10.8, ty(33.4), CZ + 2, s * 0.12, 1, 0.1, 6, 1.1, goldTip(15));
  }
  lineS(T, 2, -1, CX - 0.5, ty(7.4), CX - 0.5, ty(31), (x, y, z) => ((y >> 1) % 3 === 0 ? goldLo(x, y, z, 11) : gold(x, y, z, 12)), 2);
  // The great cross over the heart.
  emblem(T, 2, 1, CX, ty(22.4), 8.2, 9.6, { big: true, rimW: 3, seed: 1, raise: 1 });
  shadeAll(T);
  return T;
}

/** `comb` and `wings` false leave off the gold comb along the skull and the swept wings; `dress(H, CX, CZ)` adds a crest of its own. */
function holyHead({ comb = true, wings = true, dress = null } = {}) {
  const H = new Sculpt(48, 56, 42);
  const CX = 24;
  const CZ = 21;
  H.as(0); tiers(H, CX, CZ, [[0.4, 6, 6.2, 5.6]], mailC);
  H.as(2); tiers(H, CX, CZ - 1, [[4.6, 8.4, 9, 8.3]], wh(0.95));
  H.as(3); tiers(H, CX, CZ - 0.5, [[8.4, 15, 8.9, 9.6], [15, 22, 9.3, 10]], wh(1.04), 2.8);
  // The face plate stands proud of the barrel and comes to a keel down the middle.
  H.as(4);
  tiers(H, CX, CZ + 3.2, [[6.6, 22, 7.5, 7.5]], wh(1.08), 3.4);
  tiers(H, CX, CZ + 9.8, [[6.6, 21, 1.5, 2.2]], wh(1.12), 2);
  H.as(5); tiers(H, CX, CZ - 0.5, [[22, 24.4, 9.7, 10.4], [24.4, 26, 9, 9.7], [26, 27.4, 8, 8.7], [27.4, 28.6, 6.6, 7.3], [28.6, 29.6, 4.8, 5.4], [29.6, 30.2, 2.8, 3.2]], wh(1.07));
  trim(H, goldTrim, 2);
  H.as(DECO);

  // Eye slit: a dark band either side of the keel, and in it two burning white eyes.
  for (let y = N(16.4); y < N(19.6); y++)
    for (let x = N(CX - 6.4); x < N(CX + 6.4); x++) {
      const z = frontZ(H, x, y);
      if (z < 0 || z > N(CZ + 10.8)) continue;
      for (let k = 0; k < 3; k++) H.clear(x, y, z - k);
      H.set(x, y, z - 3, J(0x08090c, x, y, z, 31, 0.2));
    }
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const x = s > 0 ? N(CX + 2.2) + k : N(CX - 2.2) - 1 - k;
      const y0 = N(17.4) + (k > 2 ? 1 : 0) + (k > 4 ? 1 : 0);
      for (let dy = 0; dy < (k === 0 || k === 5 ? 1 : 2); dy++) {
        const z = frontZ(H, x, y0 + dy);
        if (z >= 0) H.set(x, y0 + dy, z, k > 0 && k < 5 ? 0xffffff : HOLY.glowHi, true);
      }
    }
  // Gold: brow band, the frame of the slit, the keel and the hem.
  band(H, 22, 24.4, (x, y, z) => ((y & 3) === 0 ? goldLo(x, y, z, 20) : gold(x, y, z, 20)));
  lineS(H, 2, 1, CX - 6.6, 15.6, CX + 6.1, 15.6, (x, y, z) => (Math.abs(x - CX * K) < 3 ? gold(x, y, z, 21) : goldLo(x, y, z, 21)), 2);
  lineS(H, 2, 1, CX - 6.6, 20, CX + 6.1, 20, (x, y, z) => gold(x, y, z, 21), 2);
  band(H, 4.6, 5.8, (x, y, z) => gold(x, y, z, 25));
  for (const s of [-1, 1]) {
    // Breathing slits either side of the keel.
    for (const dx of [2.6, 4.2, 5.8])
      for (let y = N(8.4); y < N(13.6); y++) {
        const x = N(CX + s * dx) - (s < 0 ? 1 : 0);
        const z = frontZ(H, x, y);
        if (z < 0) continue;
        H.clear(x, y, z);
        H.set(x, y, z - 1, 0x191b21);
      }
  }
  band(H, 6.6, 21, (x, y, z) => ((y >> 1) % 4 === 0 ? goldLo(x, y, z, 22) : gold(x, y, z, 23)), (x, y, z) => z > CZ + 9.4 && Math.abs(x - CX) < 1.6 && (y < 15.6 || y > 16.4));
  emblem(H, 2, 1, CX, 24.8, 3, 3.4, { seed: 4 });

  // Crown: a comb along the skull, a tall prong over the brow and swept wings at the temples.
  for (let z = N(CZ - 9.5); z <= N(CZ + 7); z++) {
    const y0 = topY(H, CX * K, z);
    if (y0 < 0 || !comb) continue;
    const h = Math.max(2, Math.round(((4.2 - Math.abs(z / K - (CZ - 1)) * 0.22) * K) / 2) * 2);
    for (let k = 1; k <= h; k++) for (const x of [CX * K - 1, CX * K]) H.set(x, y0 + k, z, k >= h - 1 ? HOLY.goldHi : gold(x, y0 + k, z, 24));
  }
  qspike(H, CX, 27, CZ + 5.6, 0, 1, 0.1, 10, 1.3, goldTip(25));
  if (wings) for (const s of [-1, 1]) {
    const xs = (v) => CX + s * v;
    const wing = (x, y, z, t) => (t > 0.8 ? HOLY.goldHi : (t * 9) % 1 < 0.2 ? goldLo(x, y, z, 26) : gold(x, y, z, 27));
    flatHorn(H, [[xs(9), 21], [xs(12.4), 26], [xs(13.6), 33], [xs(11.8), 39], [xs(8.4), 44]], CZ - 0.5, 4, 2.4, 0.5, wing);
    flatHorn(H, [[xs(9.6), 16.6], [xs(15), 19.5], [xs(17), 26]], CZ + 0.5, 3, 1.6, 0.4, wing);
    flatHorn(H, [[xs(7), 24], [xs(9), 29.5], [xs(7.4), 34]], CZ - 5, 3, 1.3, 0.4, wing);
    qspike(H, xs(5), 22, CZ + 8.2, s * 0.25, 1, 0.1, 7.5, 0.9, goldTip(28));
  }
  dress?.(H, CX, CZ);
  shadeAll(H);
  return H;
}

const CAPE_H = 64;
/**
 * `cloth` is the weave's shades, `edgeC` and `pinC` its hem and the line inside it; `rag` tears the hem deeper; `badge(dx, y, t)`
 * may colour a voxel of its back (units: across, up, 0 top to 1 hem), or cut a hole there by giving null.
 */
function holyCape({ cloth = HOLY.plate, badge = null, edgeC = (x, y, z) => gold(x, y, z, 30), pinC = (x, y, z) => goldLo(x, y, z, 31), rag = 1 } = {}) {
  const C = new Sculpt(92, CAPE_H + 8, 30);
  const CXu = 46;
  const topU = CAPE_H + 3;
  const rng = new RNG(5521);
  const strips = [];
  for (let i = 0; i < 40; i++) strips.push(rng.range(0, 1));
  for (let y = N(topU) + K - 1; y >= N(2); y--) {
    const yu = (y + 0.5) / K;
    const t = Math.max(0, (topU - yu) / (topU - 2));
    const half = 15 + 31 * t ** 0.85;
    for (let x = Math.floor((CXu - half) * K); x <= Math.ceil((CXu + half) * K); x++) {
      const dx = (x + 0.5) / K - CXu;
      const u = dx / half;
      const au = Math.abs(u);
      if (au > 1) continue;
      const xu = Math.floor(x / K);
      const col = Math.floor((xu + 100) / 3) % 40;
      const frayed = Math.round(hash3(x >> 2, 7, 0, 55) * 3) + (((x >> 2) & 3) === 0 ? 2 : 0);
      const hem = 3 + (1 - au ** 1.4) * 15 + (rag > 1 ? strips[(col + 19) % 40] * 9 * (rag - 1) : 0) + (strips[col] > 0.55 ? -2 : strips[col] * 9) + (au > 0.8 ? -5 + strips[(col + 7) % 40] * 5 : 0) + frayed;
      if (yu < hem) continue;
      const tear = au > 0.3 && (col * 13 + 5) % 9 === 0 && yu < hem + 15 + strips[col] * 8;
      if (tear && (x + 200) % 6 >= 2 && (x + 200) % 6 <= 3) continue;
      // Fluted like hanging cloth: the fold depends on where across the cape, never on the height.
      const w0 = dx / 46;
      const z = Math.round((8.5 + w0 * w0 * 9 + Math.round(Math.sin(dx * 0.42) * 1.2) * 0.5) * K);
      const fold = 0.93 + 0.07 * Math.sin(dx * 0.42 + 0.6);
      const side = (1 - au) * half;
      const edge = side < 1.5 || yu < hem + 1.5 || yu > topU - 1.2;
      const pin = !edge && ((side > 3 && side < 3.6) || (yu > hem + 3 && yu < hem + 3.6));
      for (let k = 0; k < 2; k++) {
        const c = edge ? edgeC(x, y, z + k) : pin ? pinC(x, y, z + k) : shade(pick(cloth, x, y, z + k, 32), fold * (k === 0 ? 0.96 : 1) * (0.9 + 0.1 * (1 - t)));
        const mark = badge && !edge ? badge(dx, yu, t, x, y) : undefined;
        if (mark === null) continue;
        C.set(x, y, z + k, (k === 0 && mark) || c);
      }
    }
  }
  return C;
}

function holyTabard({ cloth = HOLY.plate } = {}) {
  const C = new Sculpt(54, 40, 10);
  const CXu = 27;
  const rng = new RNG(3377);
  const jag = [];
  for (let i = 0; i < 60; i++) jag.push(rng.range(0, 1));
  const jg = (xu) => jag[(Math.floor(xu) + 100) % 60];
  /** One hanging panel, th voxels thick with its back at z0 (voxels). All else in units. */
  const panel = (cx, top, halfTop, halfBot, hemFn, z0, th, chevrons) => {
    for (let y = N(top) + K - 1; y >= 0; y--) {
      const yu = (y + 0.5) / K;
      const t = Math.max(0, (top - yu) / top);
      const half = halfTop + (halfBot - halfTop) * t;
      for (let x = Math.floor((cx - half) * K); x < Math.ceil((cx + half) * K); x++) {
        const dx = (x + 0.5) / K - cx;
        if (Math.abs(dx) > half) continue;
        const hem = hemFn(dx, (x + 0.5) / K) + Math.round(hash3(x >> 2, 3, 0, 57) * 2) * 0.5;
        if (yu < hem) continue;
        const side = half - Math.abs(dx);
        const edge = side < 1.3 || yu < hem + 1.3 || yu > top - 0.4;
        const pin = !edge && side > 2.4 && side < 2.9 && yu > hem + 2;
        let chev = 0;
        if (!edge && chevrons)
          for (const y0 of chevrons) {
            const dy = yu - (y0 - Math.abs(dx) * 0.85);
            if (dy >= 0 && dy < 1.1 && side > 2.9) chev = 1;
            else if (dy >= -0.6 && dy < 0 && side > 2.9) chev = 2;
          }
        for (let k = 0; k < th; k++) {
          const front = k === th - 1;
          let c;
          if (edge) c = front ? gold(x, y, z0 + k, 40) : goldLo(x, y, z0 + k, 41);
          else if (front && (pin || chev === 2)) c = goldLo(x, y, z0 + k, 44);
          else if (front && chev === 1) c = gold(x, y, z0 + k, 43);
          else c = shade(pick(cloth, x, y, z0 + k, 42), front ? 1.06 : 0.9);
          C.set(x, y, z0 + k, c);
        }
      }
    }
  };
  panel(CXu, 31, 8, 11.5, (dx, xu) => 1.5 + Math.abs(dx) * 1.35 + jg(xu) * 3.5 + ((Math.floor(xu) & 3) === 0 ? 2.5 : 0), 9, 3, [22, 16.5, 11]);
  for (const s of [-1, 1]) panel(CXu + s * 17, 28, 4.5, 6, (dx, xu) => 9 + Math.abs(dx) * 1.0 + jg(xu + 9) * 5 + (Math.floor(xu) % 5 === 0 ? 3 : 0), 4, 2, [17, 12.5]);
  emblem(C, 2, 1, CXu, 26.6, 3.6, 4, { seed: 6 });
  for (const s of [-1, 1]) emblem(C, 2, 1, CXu + s * 17, 22.6, 3, 3.6, { seed: 7 });
  return C;
}

const HA_PIVOT = 42;
const HA_ELBOW = 24;
function holyArm(s) {
  const A = new Sculpt(44, 64, 44);
  const CX = 22;
  const CZ = 22;
  const PX = CX + s * 2.8;
  // Mail sleeve, dark gauntlet and its knuckles.
  A.as(0);
  tiers(A, CX, CZ, [[25, 41, 6.2, 6]], mailC);
  tiers(A, CX, CZ + 0.5, [[1.6, 7.4, 6.2, 6.6]], gauntC(1), 3);
  for (let i = 0; i < 4; i++) tiers(A, CX - 4.5 + i * 3, CZ + 6.9, [[0.6, 5.6, 1.3, 1.8]], gauntC(i & 1 ? 1.5 : 1.25), 4);
  tiers(A, CX - s * 5.8, CZ + 3.4, [[2, 6.6, 1.5, 2.6]], gauntC(1.3), 4);
  for (const y of [2.6, 4.6]) band(A, y, y + 0.5, gauntC(0.6));
  A.as(1); tiers(A, CX, CZ + 0.3, [[7.4, 8.8, 7.1, 7.3]], gauntC(1.35));
  // Vambrace: a white barrel between two gold cuffs. Elbow cop above it.
  A.as(3); tiers(A, CX, CZ, [[8.8, 20, 7, 6.9]], wh(1.05));
  A.as(4); tiers(A, CX, CZ, [[8.8, 11.2, 7.8, 7.7], [19.6, 22, 8.2, 8.1]], wh(1.08));
  A.as(5); tiers(A, CX, CZ - 1, [[22, 23.4, 6.8, 7], [23.4, 26, 7.6, 7.9], [26, 27.2, 6.4, 6.6]], wh(1.03));
  // Pauldron: tiers stepping up to a dome, a fin and gold prongs toward the neck.
  A.as(3); tiers(A, PX, CZ, [[38.6, 41.6, 11.2, 10.8]], wh(0.97));
  A.as(4); tiers(A, PX, CZ, [[41.6, 45, 12.6, 12]], wh(1.02));
  A.as(5); tiers(A, PX - s * 0.3, CZ, [[45, 47.6, 12.4, 12], [47.6, 50, 11.8, 11.4], [50, 52, 10.6, 10.4], [52, 53.6, 8.8, 8.6], [53.6, 54.8, 6.4, 6.4], [54.8, 55.6, 3.6, 3.6]], wh(1.08));
  A.as(6); tiers(A, CX + s * 6.6, CZ - 1, [[52, 58.4, 1.5, 7], [58.4, 61.4, 1.5, 4.4]], wh(1.05), 4);
  trim(A, goldTrim, 2);
  A.as(DECO);
  const ring = (y0, y1, k) => band(A, y0, y1, (x, y, z) => (k ? gold(x, y, z, 50 + k) : goldLo(x, y, z, 50)), (x, y, z) => Math.hypot(x - CX, z - CZ) > 7.2);
  ring(8.8, 11.2, 1);
  ring(19.6, 22, 2);
  band(A, 38.6, 39.8, (x, y, z) => gold(x, y, z, 53), (x, y, z) => Math.hypot(x - PX, z - CZ) > 9.6);
  band(A, 52, 61.4, (x, y, z) => (y > 60 ? HOLY.goldHi : gold(x, y, z, 56)), (x, y, z) => Math.abs(x - (CX + s * 6.6)) < 2.2 && (Math.abs(z - (CZ - 1)) > 5.6 || y > 60.4 || (y > 57.4 && Math.abs(z - (CZ - 1)) > 3)));
  qspike(A, CX + s * 2.6, 53.8, CZ + 3.6, -s * 0.12, 1, 0.2, 8, 1.1, goldTip(57));
  qspike(A, CX + s * 2.2, 53.8, CZ - 4.8, -s * 0.12, 1, -0.25, 6.5, 1, goldTip(58));
  // Crosses: the pauldron's face and flank, the vambrace's face and flank.
  emblem(A, 2, 1, PX, 48, 5, 5, { seed: 1, raise: 1 });
  emblem(A, 0, s, CZ, 48, 5, 5, { seed: 5, raise: 1 });
  emblem(A, 2, 1, CX, 15.4, 4.2, 4.4, { seed: 2 });
  emblem(A, 0, s, CZ, 15.4, 4.2, 4.4, { seed: 6 });
  shadeAll(A);
  return A;
}

const HL_PIVOT = 38;
const HL_KNEE = 19;
function holyLeg() {
  const L = new Sculpt(40, 46, 46);
  const CX = 20;
  const CZ = 17;
  L.as(0); tiers(L, CX, CZ, [[21, 42, 7.2, 7]], mailC);
  L.as(2); tiers(L, CX, CZ, [[22.6, 26.5, 8.5, 8.2]], wh(0.98));
  L.as(3); tiers(L, CX, CZ + 0.3, [[26.5, 36.4, 9.4, 8.9], [36.4, 40.6, 8.8, 8.4]], wh(1.04), 2.8);
  L.as(2); tiers(L, CX, CZ + 0.5, [[5, 8.6, 6, 6.6]], wh(0.97));
  L.as(3); tiers(L, CX, CZ + 0.5, [[8.6, 13.6, 6.4, 6.8], [13.6, 18.4, 7.1, 7.4]], wh(1.03));
  L.as(4); tiers(L, CX, CZ + 6.6, [[8.6, 18, 2.2, 2]], wh(1.1), 2);
  L.as(5); tiers(L, CX, CZ + 3.2, [[17.2, 19, 6.6, 6], [19, 22.6, 7.6, 6.8], [22.6, 24, 6.2, 5.6]], wh(1.1));
  L.as(3); tiers(L, CX, CZ - 4.4, [[0, 5.6, 6.2, 4.4]], wh(0.95), 2.8);
  L.as(4); tiers(L, CX, CZ + 5.6, [[0, 3.6, 7.5, 10.6], [3.6, 5.8, 6.4, 8.2, 0, -1.4]], wh(1.02), 2.8);
  L.as(5); tiers(L, CX, CZ + 13.2, [[0, 3.8, 5.8, 4.6]], wh(1.07), 2.8);
  trim(L, goldTrim, 2);
  L.as(DECO);
  // Sabaton lames, a gold sole, the shin ridge and the cuffs.
  for (let z = CZ + 1.5; z <= CZ + 8; z += 3) lineS(L, 1, 1, CX - 8, z, CX + 8, z, (x, y, zz) => shade(pick(HOLY.plate, x, y, zz, 61), 0.72), 1);
  band(L, 0, 1.2, (x, y, z) => gold(x, y, z, 62));
  band(L, 8.6, 9.8, (x, y, z) => gold(x, y, z, 64));
  band(L, 39.4, 40.6, (x, y, z) => gold(x, y, z, 70));
  band(L, 8.6, 18, (x, y, z) => ((y >> 1) % 3 === 0 ? goldLo(x, y, z, 66) : gold(x, y, z, 67)), (x, y, z) => z > CZ + 7.6);
  emblem(L, 2, 1, CX, 20.8, 4.4, 3.4, { seed: 8, raise: 1 });
  emblem(L, 2, 1, CX, 31.6, 5.2, 7.4, { big: true, seed: 3, raise: 1 });
  for (const sd of [-1, 1]) emblem(L, 0, sd, CZ + 0.3, 31.6, 4.4, 4.6, { seed: 12 });
  shadeAll(L);
  return L;
}

/* ================================================================== */
/* DEMON KNIGHT                                                        */
/* ================================================================== */

/** Black plate painted as splintered obsidian: uneven hanging shards in several charcoals, ashen along one edge. */
const dk = (tone = 1, s = 5) => (x, y, z) => {
  const a = x + z;
  const row = Math.floor((y + Math.floor(hash3(a >> 3, 0, 0, s + 3) * 6)) / 11);
  const off = Math.floor(hash3(row, 1, 0, s) * 9);
  const col = Math.floor((a + off) / 7);
  const fx = (((a + off) % 7) + 7) % 7;
  const h = hash3(col, row, 0, s + 1);
  const h2 = hash3(col, row, 1, s + 2);
  let c = DEMON.plate[Math.floor(h * 4.99)];
  if (fx === 0) c = DEMON.deep;
  else if (fx === 1 && h2 > 0.45) c = h2 > 0.8 ? DEMON.edge : DEMON.plateHi;
  return shade(c, tone * (0.9 + hash3(x, y, z, 77) * 0.2));
};
const dEdge = (x, y, z) => J(hash3(x, y, z, 78) < 0.5 ? DEMON.plateHi : DEMON.edge, x, y, z, 81, 0.08);
/** Spikes: black at the root, lightening to ash, pale at the very tip. */
const spikeC = (s = 0) => (x, y, z, t) => J(t > 0.86 ? DEMON.spikeTip : t > 0.66 ? DEMON.edge : t > 0.42 ? DEMON.plateHi : pick(DEMON.spike, x >> 1, y >> 1, z >> 1, 70 + s), x, y, z, 71 + s, 0.1);
/** Hanging shards: dark plate, an ashen line down one flank, a pale point. */
const hangC = (s = 0) => (x, y, z, t, f) => {
  if (t > 0.8) return J(DEMON.edge, x, y, z, 72 + s, 0.1);
  if (f > 0.74 && f < 0.9) return J(DEMON.plateHi, x, y, z, 72 + s, 0.12);
  return J(pick(DEMON.plate, x >> 2, y >> 2, z >> 2, 73 + s), x, y, z, 74 + s, 0.14);
};
const steelC = (i) => (x, y, z) => J(DEMON.steel[i], x, y, z, 80 + i, 0.1);
const D_OY = 10;

function demonTorso() {
  const T = new Sculpt(76, 66, 48);
  const CX = 38;
  const CZ = 24;
  const ty = (y) => y + D_OY;
  const rng = new RNG(8801);
  const lens = (a, b) => { const v = []; for (let i = 0; i < 64; i++) v.push(rng.range(a, b)); return (k) => v[k % 64]; };
  T.as(0); tiers(T, CX, CZ, [[ty(36.4), ty(40), 6, 5.4]], steelC(3));
  T.as(2); tiers(T, CX, CZ, [[ty(-6), ty(-1), 13.4, 9.6], [ty(-1), ty(4), 14, 10]], dk(0.9));
  T.as(3); tiers(T, CX, CZ, [[ty(4), ty(8), 12.6, 9.4], [ty(8), ty(11.6), 12.2, 9.2]], dk(0.95));
  T.as(4); tiers(T, CX, CZ, [[ty(11.6), ty(15), 13.6, 9.8], [ty(15), ty(18.4), 14.8, 10.4]], dk(1));
  T.as(5); tiers(T, CX, CZ, [[ty(18.4), ty(22.4), 16.4, 11.4, 0, 1], [ty(22.4), ty(27), 17.2, 12, 0, 1.2]], dk(1.06));
  T.as(6); tiers(T, CX, CZ, [[ty(27), ty(31), 19, 10.4], [ty(31), ty(33.4), 16, 9]], dk(1));
  T.as(7); tiers(T, CX, CZ, [[ty(33.4), ty(36.4), 9.5, 7.6]], dk(0.94));
  for (const s of [-1, 1]) {
    T.as(4); tiers(T, CX + s * 11.5, CZ + 1, [[1.4, 4, 3.4, 7.8], [4, ty(1.7), 4.2, 9.2]], dk(0.94), 3);
  }
  trim(T, dEdge);
  T.as(DECO);
  // Splintered plate: every tier sheds a ragged hem of shards over the one below.
  fringe(T, CX, CZ, ty(27), 19.6, 13.4, 3.4, lens(4.5, 9.5), hangC(0), { seed: 1 });
  fringe(T, CX, CZ + 1, ty(22.4), 17.8, 12.6, 3, lens(3, 6.5), hangC(1));
  fringe(T, CX, CZ, ty(15), 15.4, 11, 3, lens(4, 8), hangC(2));
  fringe(T, CX, CZ, ty(8), 13.2, 10, 2.8, lens(3, 6), hangC(3));
  fringe(T, CX, CZ, ty(-1), 14.6, 10.6, 2.8, lens(3.5, 8.5), hangC(4));
  for (const s of [-1, 1]) fringe(T, CX + s * 11.5, CZ + 1, 4, 4.8, 9.8, 3, lens(2.5, 4), hangC(5), { p: 3 });
  // The mantle: tall spikes fanning up and back from the shoulders, a ruff of them over the chest.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) qspike(T, CX + s * (3.5 + k * 3.6), ty(31 + (k % 2) * 0.5), CZ - 5.5, s * 0.25, 1, -0.75, 17 - k * 1.2 - (k % 2) * 2, 1.9 - k * 0.08, spikeC(k));
    qspike(T, CX + s * 2, ty(33), CZ - 5.5, 0, 1, -0.55, 20, 2, spikeC(9));
    for (let k = 0; k < 3; k++) qspike(T, CX + s * (12 + k * 1.6), ty(30 - k * 5), CZ - 8.5, s * 0.8, 0.2 + k * 0.15, -0.9, 10 - k, 1.4, spikeC(10 + k));
    for (let k = 0; k < 4; k++) qspike(T, CX + s * (4 + k * 3.4), ty(31.5), CZ + 7 - k * 0.8, s * (0.25 + k * 0.12), 0.7, 0.75, 6.5 - (k & 1) * 1.5, 1.1, spikeC(14 + k));
  }
  qspike(T, CX, ty(24), CZ - 5, 0, 1, -0.9, 13, 1.6, spikeC(8));
  shadeAll(T);
  return T;
}

/** `crown` false leaves off the spikes round the skull; `dress(H, CX, CZ)` adds horns or a cowl. */
function demonHead({ crown = true, dress = null } = {}) {
  const H = new Sculpt(56, 62, 48);
  const CX = 28;
  const CZ = 24;
  const rng = new RNG(4407);
  const lens = (a, b) => { const v = []; for (let i = 0; i < 32; i++) v.push(rng.range(a, b)); return (k) => v[k % 32]; };
  H.as(0); tiers(H, CX, CZ, [[0, 5, 6, 5.6]], steelC(3));
  H.as(2); tiers(H, CX, CZ - 1, [[3, 8, 8.8, 7.8]], dk(0.84));
  H.as(3); tiers(H, CX, CZ - 1.5, [[8, 15, 9.6, 10.6], [15, 23, 10, 11]], dk(1.02), 2.8);
  H.as(4);
  tiers(H, CX, CZ + 3, [[5.4, 12, 6.6, 7.4], [12, 23, 8.2, 8.8]], dk(1.08), 3);
  H.as(5); tiers(H, CX, CZ + 10.6, [[6, 15.4, 1.6, 2.2]], dk(1.2), 2);
  H.as(6); tiers(H, CX, CZ - 1.5, [[23, 25.6, 10.4, 11.4], [25.6, 27.6, 8.6, 9.6], [27.6, 29, 6, 7]], dk(1.06));
  trim(H, dEdge);
  H.as(DECO);
  // The visor: a black slot, and in it two slanted eyes burning from white-hot to blood red.
  for (let y = N(15.4); y < N(21); y++)
    for (let x = N(CX - 7); x < N(CX + 7); x++) {
      const dx = Math.abs(x + 0.5 - CX * K) / K;
      const yu = y / K;
      if (!(yu >= 16 + dx * 0.14 && yu < 19.6 + dx * 0.18 && dx <= 6.6)) continue;
      const z = frontZ(H, x, y);
      if (z < 0) continue;
      for (let k = 0; k < 3; k++) H.clear(x, y, z - k);
      H.set(x, y, z - 3, 0x040405);
    }
  for (const s of [-1, 1])
    for (let k = 0; k < 10; k++) {
      const x = s > 0 ? N(CX + 1) + k : N(CX - 1) - 1 - k;
      const y0 = N(16.6) + Math.round(k * 0.42);
      const h = k < 2 ? 2 : k < 7 ? 3 : k < 9 ? 2 : 1;
      for (let dy = 0; dy < h; dy++) {
        const z = frontZ(H, x, y0 + dy);
        if (z < 0) continue;
        const hot = k >= 2 && k <= 5 && dy === 1;
        H.set(x, y0 + dy, z, hot ? DEMON.glowCore : k < 7 && dy > 0 ? DEMON.glowHi : DEMON.glow, true);
      }
    }
  // Grille slits under the eyes.
  for (const dx of [-5, -3.2, 3.2, 5])
    for (let y = N(7); y < N(13.6); y++) {
      const x = N(CX + dx) - (dx < 0 ? 1 : 0);
      const z = frontZ(H, x, y);
      if (z < 0) continue;
      H.clear(x, y, z);
      H.set(x, y, z - 1, 0x09090b);
    }
  // A ragged aventail and jaw.
  fringe(H, CX, CZ - 1, 8, 9.4, 8.4, 2.6, lens(2.5, 5.5), hangC(1));
  fringe(H, CX, CZ + 3, 12, 8.8, 9.4, 2.6, lens(2, 4.5), hangC(2), { p: 3, keep: (dx, dz) => dz > 2 });
  // Crown of spikes: a tall one over the brow, the rest uneven around the skull.
  if (crown) for (let k = 0; k < 9; k++) {
    const a = -1 + k * 0.25;
    const rr = 8.5;
    const x = CX + Math.sin(a * 1.5) * rr;
    const z = CZ - 1 + Math.cos(a * 1.5) * rr * 0.45 - 2;
    const hgt = 10 + (k === 4 ? 8 : k % 2 ? -1 : 3) + rng.range(0, 2);
    qspike(H, x, 25, z, Math.sin(a * 1.5) * 0.9, 1, -0.2 + a * 0.2, hgt, 1.6, spikeC(40 + k));
  }
  if (crown) for (let k = 0; k < 6; k++) {
    const a = (k / 5 - 0.5) * 2.2;
    qspike(H, CX + Math.sin(a) * 7.6, 24, CZ + 3 + Math.cos(a) * 5.4, Math.sin(a) * 0.5, 1, 0.25, 5 + (k % 2) * 3 + rng.range(0, 1.5), 1.1, spikeC(46 + k));
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) qspike(H, CX + s * (9.5 + k * 0.6), 19 + k * 3.2, CZ - 1 - k * 1.2, s * 1, 0.55, -0.15, 6 - k, 1, spikeC(50 + k));
    qspike(H, CX + s * 8.5, 11, CZ + 1.5, s * 0.9, -0.5, 0.2, 5, 0.9, spikeC(56));
  }
  for (let k = 0; k < 5; k++) qspike(H, CX + (k - 2) * 3.4, 22, CZ - 8, 0, 0.7, -1, 8 - Math.abs(k - 2) * 1.4, 1, spikeC(60 + k));
  dress?.(H, CX, CZ);
  shadeAll(H);
  return H;
}

/** `cloth` is the strips' own shades, and `trimC` their torn edges. */
function demonSkirt({ cloth = DEMON.plate, trimC = DEMON.edge, tipC = DEMON.spikeTip } = {}) {
  const C = new Sculpt(64, 44, 16);
  const CX = 32;
  const rng = new RNG(6609);
  for (let layer = 0; layer < 2; layer++) {
    const n = layer === 0 ? 11 : 9;
    for (let i = 0; i < n; i++) {
      const cx = CX + (i - (n - 1) / 2) * (layer === 0 ? 4.6 : 5.4) + rng.range(-0.6, 0.6);
      const len = (layer === 0 ? 24 : 34) + rng.range(0, 8) - Math.abs(i - (n - 1) / 2) * 1.5;
      const w = layer === 0 ? 3.6 : 3.4;
      const z0 = layer === 0 ? 16 : 10;
      const notch = [rng.range(0.25, 0.5), rng.range(0.55, 0.8)];
      for (let y = N(44) - 1; y > N(44 - len); y--) {
        const t = (N(44) - 1 - y) / (len * K);
        // Tattered: the strip narrows in blunt steps and is bitten into along its edges.
        let half = Math.max(0.5, Math.round(w * (1 - Math.floor(t * 9) / 9 * 0.9) * 2) / 2);
        for (const q of notch) if (Math.abs(t - q) < 0.04) half = Math.max(0.5, half - 1);
        for (let x = Math.floor((cx - half) * K); x < Math.ceil((cx + half) * K); x++) {
          const dx = Math.abs((x + 0.5) / K - cx);
          if (dx > half) continue;
          const edge = dx > half - 0.6;
          let c = t > 0.88 ? tipC : edge ? J(trimC, x, y, layer, 92, 0.1) : J(pick(cloth, x >> 2, y >> 2, layer, 90), x, y, layer, 91, 0.16);
          c = shade(c, layer === 0 ? 1.1 : 0.82);
          C.set(x, y, z0, c);
          C.set(x, y, z0 + 1, c);
        }
      }
    }
  }
  for (let x = N(4); x < N(60); x++) for (let y = N(41); y < N(44); y++) for (let z = 13; z < 16; z++) C.set(x, y, z, ((x >> 1) + (y >> 1)) & 1 ? DEMON.plate[2] : DEMON.plate[1]);
  return C;
}

function demonArm(s) {
  const A = new Sculpt(52, 66, 48);
  const CX = 26;
  const CZ = 24;
  const PX = CX + s * 3;
  const rng = new RNG(5113 + s);
  const lens = (a, b) => { const v = []; for (let i = 0; i < 32; i++) v.push(rng.range(a, b)); return (k) => v[k % 32]; };
  A.as(0);
  tiers(A, CX, CZ, [[25, 41, 6.6, 6.4]], dk(0.86));
  // Gauntlet: a blunt fist of stacked plates.
  tiers(A, CX, CZ + 0.6, [[1, 7.4, 7, 7.4]], steelC(0), 3);
  for (let i = 0; i < 4; i++) tiers(A, CX - 5 + i * 3.3, CZ + 7.4, [[0.4, 5.6, 1.5, 1.9]], steelC(i & 1 ? 2 : 4), 4);
  tiers(A, CX - s * 6.6, CZ + 3.6, [[2, 7, 1.6, 2.8]], steelC(2), 4);
  for (const y of [2.6, 4.8]) band(A, y, y + 0.5, (x, yy, z) => shade(DEMON.steel[3], 0.6));
  // Forearm: four heavy lames, each lapping the one below.
  for (let k = 0; k < 4; k++) {
    A.as(2 + k);
    tiers(A, CX, CZ, [[7.4 + k * 3.6, 11.4 + k * 3.6, 7.6 + k * 0.3, 7.4 + k * 0.3]], dk(0.96 + k * 0.05), 2.6);
  }
  A.as(6); tiers(A, CX, CZ - 0.6, [[21.8, 23.4, 7.6, 7.4], [23.4, 26.4, 8.6, 8.4], [26.4, 27.6, 7, 6.8]], dk(1.06));
  A.as(3); tiers(A, PX, CZ, [[38.6, 42, 12.2, 11.6]], dk(0.9));
  A.as(4); tiers(A, PX, CZ, [[42, 46.4, 14.2, 13.4]], dk(0.98));
  A.as(5); tiers(A, PX, CZ, [[46.4, 50.4, 14, 13], [50.4, 53.6, 12.4, 11.6], [53.6, 56, 9.6, 9], [56, 57.6, 6, 6]], dk(1.06));
  trim(A, dEdge);
  A.as(DECO);
  fringe(A, PX, CZ, 46.4, 14.8, 14, 3.2, lens(3, 7), hangC(0));
  fringe(A, PX, CZ, 42, 12.8, 12.2, 3, lens(3, 6.5), hangC(1));
  fringe(A, CX, CZ - 0.6, 23.4, 9.2, 9, 2.6, lens(1.5, 4), hangC(2));
  const at = (cx, y, z, dx, dy, dz, len, r, k) => qspike(A, cx, y, z, dx, dy, dz, len, r, spikeC(k));
  for (let k = 0; k < 7; k++) {
    const a = (k / 6) * Math.PI;
    at(PX + Math.cos(a) * s * 10, 52 + Math.sin(a) * 4, CZ + (k % 2 ? 2 : -3), s * Math.cos(a) * 0.9, 0.5 + Math.sin(a), 0, 15 - Math.abs(k - 3) * 2, 1.8, 100 + k);
  }
  at(PX, 56, CZ, 0, 1, 0, 20, 2, 120);
  at(PX, 54, CZ + 6, 0, 0.8, 0.8, 13, 1.6, 121);
  at(PX, 54, CZ - 6, 0, 0.8, -0.8, 13, 1.6, 122);
  for (let k = 0; k < 5; k += 2) at(CX + s * (8 + k * 1.2), 46 - k * 1.5, CZ + (k - 2) * 3.6, s * 1, -0.1, (k - 2) * 0.2, 9 - k * 0.5, 1.3, 130 + k);
  at(CX, 25, CZ + 6.5, 0, 0.3, 1, 8, 1.4, 140);
  for (const z of [CZ - 4, CZ + 4]) at(CX + s * 6.8, 12, z, s * 1, 0.4, 0, 6, 0.9, 142);
  at(CX + s * 7.2, 18.5, CZ, s * 1, 0.5, 0, 7, 1.1, 143);
  shadeAll(A);
  return A;
}

function demonLeg() {
  const L = new Sculpt(46, 50, 52);
  const CX = 23;
  const CZ = 19;
  const rng = new RNG(2203);
  const lens = (a, b) => { const v = []; for (let i = 0; i < 32; i++) v.push(rng.range(a, b)); return (k) => v[k % 32]; };
  L.as(2); tiers(L, CX, CZ, [[21.4, 26.4, 9.2, 8.8]], dk(0.92));
  L.as(3); tiers(L, CX, CZ, [[26.4, 33, 10.2, 9.6]], dk(0.98), 2.8);
  L.as(4); tiers(L, CX, CZ, [[33, 42, 10.6, 10]], dk(1.02), 2.8);
  L.as(2); tiers(L, CX, CZ + 0.5, [[5, 8.4, 6.8, 7.2]], dk(0.9));
  // Greave: three stacked plates. Sabaton: heel, a broad foot and a toe.
  for (let k = 0; k < 3; k++) {
    L.as(3 + k);
    tiers(L, CX, CZ + 0.5, [[8.4 + k * 3.6, 12.4 + k * 3.6, 7.2 + k * 0.4, 7.5 + k * 0.4]], dk(0.94 + k * 0.05), 2.6);
  }
  L.as(6); tiers(L, CX, CZ + 3.4, [[17.4, 19.2, 7.6, 6.6], [19.2, 23, 8.8, 7.4], [23, 24.4, 7, 6]], dk(1.08));
  L.as(2); tiers(L, CX, CZ - 4.4, [[0, 6, 7, 4.8]], dk(0.86), 2.8);
  L.as(3); tiers(L, CX, CZ + 6, [[0, 4, 8.6, 12], [4, 6.4, 7.4, 8.6, 0, -2]], dk(0.92), 2.8);
  L.as(4); tiers(L, CX, CZ + 14.6, [[0, 4.4, 6.4, 5]], dk(1.02), 2.8);
  trim(L, dEdge);
  L.as(DECO);
  fringe(L, CX, CZ, 33, 11.2, 10.6, 3, lens(3, 7.5), hangC(0), { p: 2.8 });
  fringe(L, CX, CZ, 26.4, 10.8, 10.2, 3, lens(2.5, 5.5), hangC(1), { p: 2.8 });
  fringe(L, CX, CZ + 3.4, 19.2, 9.4, 8, 2.6, lens(1.5, 3.5), hangC(2));
  const at = (x, y, z, dx, dy, dz, len, r, k) => qspike(L, x, y, z, dx, dy, dz, len, r, spikeC(k));
  at(CX, 21, CZ + 9, 0, 0.35, 1, 10, 1.7, 150);
  for (const sd of [-1, 1]) {
    at(CX + sd * 9, 30, CZ, sd, 0.5, 0, 8, 1.3, 153 + sd);
    at(CX + sd * 8.4, 12, CZ, sd, 0.3, 0, 6, 1, 156 + sd);
    at(CX + sd * 7, 4, CZ + 9, sd, 0.2, 1, 5, 0.9, 158 + sd);
  }
  for (let k = 0; k < 3; k++) at(CX + (k - 1) * 3.6, 3.6, CZ + 18.4, 0, 0.1, 1, 4.4 - Math.abs(k - 1), 0.9, 160 + k);
  for (let z = CZ + 1; z <= CZ + 12; z += 3.6) lineS(L, 1, 1, CX - 9, z, CX + 9, z, (x, y, zz) => DEMON.deep, 1);
  shadeAll(L);
  return L;
}

/* ================================================================== */
/* Meshing, rig and poses                                              */
/* ================================================================== */

/** A baked piece as meshes. The geometry belongs to the kit and is shared by every knight of that kind. */
function piece(part, mat, glowMat) {
  const g = new THREE.Group();
  if (part.solid) {
    const m = new THREE.Mesh(part.solid, mat);
    m.castShadow = true;
    m.userData.sharedGeo = true;
    g.add(m);
  }
  if (part.glow) {
    const m = new THREE.Mesh(part.glow, glowMat);
    m.userData.sharedGeo = true;
    g.add(m);
  }
  return g;
}

/** Bakes a knight's models once: { torso, head, armL, armR, leg, cloth, cape?, gear..., tex }. */
function bakeKit(paint) {
  const baker = new AtlasBaker();
  const add = (M, ox, oy, oz, y0, y1) => baker.add(M, V, ox * K, oy * K, oz * K, y0, y1);
  /** A limb split at its joint row: the upper piece hangs from the root, the lower from the joint. */
  const limb = (M, cx, pivot, cz, joint) => ({ upper: add(M, cx, pivot, cz, joint * K, M.sy), lower: add(M, cx, joint, cz, 0, joint * K + K) });
  const gear = (r) => baker.add(r.M, r.size, r.ox, r.oy, r.oz);
  const kit = paint(add, limb, gear);
  kit.tex = baker.bake(THREE);
  return kit;
}

/**
 * Rigged pieces shared by both knights. Returns the meshes and a part table the AI poses. A knight of another order may
 * bring only the pieces that are its own: the rest come from `base`, another knight's kit, and are drawn from its atlas.
 */
function assemble(o, kit, base = null) {
  const gearMat = toonMaterial({ map: kit.tex });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const own = toonMaterial({ map: kit.tex, emissive: new THREE.Color(0x000000) });
  const lent = base ? toonMaterial({ map: base.tex, emissive: new THREE.Color(0x000000) }) : null;
  // One light for both: the flash of a blow (the game sets `mat.emissive`) runs over the whole knight.
  if (lent) lent.emissive = own.emissive;
  const mat = own;
  const part = (k) => (kit[k] ? piece(kit[k], own, glowMat) : piece(base[k], lent, glowMat));
  const limb = (k, half) => (kit[k] ? piece(kit[k][half], own, glowMat) : piece(base[k][half], lent, glowMat));
  const root = new THREE.Group();
  const hip = new THREE.Group();
  hip.position.y = o.hipY * S;
  root.add(hip);
  const upper = new THREE.Group();
  hip.add(upper);
  upper.add(part('torso'));

  const headG = new THREE.Group();
  headG.position.set(...o.headPos.map((v) => v * S));
  headG.add(part('head'));
  upper.add(headG);

  const limbs = {};
  for (const side of [-1, 1]) {
    const a = side < 0 ? 'armL' : 'armR';
    const lower = limb(a, 'lower');
    lower.scale.set(0.975, 1, 0.975);
    const shoulder = new THREE.Group();
    shoulder.position.set(side * o.arm.sx * S, o.arm.sy * S, o.arm.sz * S);
    const elbow = new THREE.Group();
    elbow.position.y = -(o.arm.pivot - o.arm.elbow) * S;
    elbow.add(lower);
    shoulder.add(limb(a, 'upper'), elbow);
    upper.add(shoulder);
    const hand = new THREE.Group();
    hand.position.set(0, (o.arm.handY - o.arm.elbow) * S, 0);
    elbow.add(hand);
    limbs[side < 0 ? 'armL' : 'armR'] = { shoulder, elbow, hand };
  }
  for (const side of [-1, 1]) {
    const lower = limb('leg', 'lower');
    lower.scale.set(0.975, 1, 0.975);
    const thigh = new THREE.Group();
    thigh.position.set(side * o.leg.sx * S, 0, 0);
    thigh.scale.y = o.leg.sy || 1;
    const knee = new THREE.Group();
    knee.position.y = -(o.leg.pivot - o.leg.knee) * S;
    knee.add(lower);
    thigh.add(limb('leg', 'upper'), knee);
    hip.add(thigh);
    limbs[side < 0 ? 'legL' : 'legR'] = { thigh, knee };
  }
  const cloth = new THREE.Group();
  cloth.position.set(...o.clothPos.map((v) => v * S));
  cloth.scale.y = o.leg.sy || 1;
  cloth.add(part('cloth'));
  hip.add(cloth);

  let cape = null;
  if (kit.cape) {
    cape = new THREE.Group();
    cape.position.set(...o.capePos.map((v) => v * S));
    const sheet = piece(kit.cape, mat, glowMat);
    sheet.rotation.x = o.capeLean || 0;
    cape.add(sheet);
    upper.add(cape);
  }
  root.traverse((m) => {
    if (m.isMesh) m.frustumCulled = true;
  });
  return {
    root,
    mat,
    gearMat,
    glowMat,
    parts: {
      hip,
      body: upper,
      head: headG,
      cloth,
      cape,
      armL: limbs.armL.shoulder,
      armR: limbs.armR.shoulder,
      elbowL: limbs.armL.elbow,
      elbowR: limbs.armR.elbow,
      handL: limbs.armL.hand,
      handR: limbs.armR.hand,
      legL: limbs.legL.thigh,
      legR: limbs.legR.thigh,
      kneeL: limbs.legL.knee,
      kneeR: limbs.legR.knee,
    },
  };
}

const _v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOWN = _v(0, -1, 0);

/**
 * Two-bone reach for a rig arm. The target is in the body (upper) frame.
 * Twist-free: only the swing needed to put the hand on the target.
 */
export function reachArm(rig, key, target, pole) {
  const sh = rig.parts[key === 'L' ? 'armL' : 'armR'];
  const el = rig.parts[key === 'L' ? 'elbowL' : 'elbowR'];
  const L1 = rig.dims.upperArm;
  const L2 = rig.dims.foreArm;
  const sp = sh.position;
  const to = target.clone().sub(sp);
  let D = to.length();
  const maxD = (L1 + L2) * 0.995;
  if (D > maxD) { to.multiplyScalar(maxD / D); D = maxD; }
  const dir = to.clone().normalize();
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pl = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const E = dir.clone().multiplyScalar(a).add(pl.multiplyScalar(h));
  const qs = new THREE.Quaternion().setFromUnitVectors(DOWN, E.clone().normalize());
  sh.quaternion.copy(qs);
  const lowerDir = to.clone().sub(E).normalize();
  const ql = new THREE.Quaternion().setFromUnitVectors(DOWN, lowerDir);
  el.quaternion.copy(qs.clone().invert().multiply(ql));
}

/** Weapon grip point in body space: the weapon group's own z axis, scaled. */
export function gripPoint(weapon, zVoxels, unit = 0.015) {
  return _v(0, 0, zVoxels * unit * weapon.scale.x).applyQuaternion(weapon.quaternion).add(weapon.position);
}


let demonKit = null;
const DM_HOLD = { pos: [-0.66, 0.2, 0.74], dir: [-0.12, 1, 0.12] };

/** The Demon Knight's pieces, baked once. */
export const demonKnightKit = () =>
  (demonKit = demonKit || bakeKit((add, limb, gear) => ({
    torso: add(demonTorso(), 38, D_OY, 24),
    head: add(demonHead(), 28, 5, 24),
    armL: limb(demonArm(-1), 26, 42, 24, 24),
    armR: limb(demonArm(1), 26, 42, 24, 24),
    leg: limb(demonLeg(), 23, 38, 19, 19),
    cloth: add(demonSkirt(), 32, 43, 8),
    sword: gear(demonKnightSwordVoxels()),
    shield: gear(demonKnightShieldVoxels()),
  })));
/** Where its joints are (rig units). */
export const DEMON_RIG = {
  hipY: 38 * 1.22,
  headPos: [0, 32, 0.5],
  arm: { pivot: 42, elbow: 24, sx: 21, sy: 27, sz: 0, handY: 4 },
  leg: { pivot: 38, knee: 19, sx: 8.6, sy: 1.22 },
  clothPos: [0, 8, 12.5],
  capePos: [0, 29, -12],
};

export function buildDemonKnight() {
  demonKnightKit();
  const rig = assemble(DEMON_RIG, demonKit);
  rig.dims = { upperArm: 18 * S, foreArm: 20 * S };
  const sword = piece(demonKit.sword, rig.gearMat, rig.glowMat);
  const sw = new THREE.Group();
  sword.scale.setScalar(0.78);
  sw.add(sword);
  rig.parts.body.add(sw);
  rig.parts.weapon = sw;

  const shieldMesh = piece(demonKit.shield, rig.gearMat, rig.glowMat);
  shieldMesh.rotation.x = Math.PI / 2;
  shieldMesh.scale.setScalar(2.05);
  const sh = new THREE.Group();
  sh.add(shieldMesh);
  sh.position.set(1.0, 0.02, 0.5);
  sh.rotation.y = 0.22;
  rig.parts.body.add(sh);
  rig.parts.shield = sh;

  const edge = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), gripRoll('demonsword'));
  rig.holdGear = (p = DM_HOLD) => {
    sw.position.set(...p.pos);
    sw.quaternion.copy(aimHammer(p.dir, p.face || [0, 0, 1])).multiply(edge);
    const grip = _v(0, 0, 8 * 0.015 * 0.78).applyQuaternion(sw.quaternion).add(sw.position);
    reachArm(rig, 'L', grip, _v(-0.8, -0.5, -0.3));
    const back = _v(0.78, 0.18, 0.28);
    reachArm(rig, 'R', back, _v(0.9, -0.6, -0.2));
  };
  rig.holdGear();
  return rig;
}

let holyKit = null;

/** The Holy Knight's pieces, baked once. */
export const holyKnightKit = () =>
  (holyKit = holyKit || bakeKit((add, limb, gear) => ({
    torso: add(holyTorso(), 32, H_OY, 20),
    head: add(holyHead(), 24, 5, 21),
    armL: limb(holyArm(-1), 22, HA_PIVOT, 22, HA_ELBOW),
    armR: limb(holyArm(1), 22, HA_PIVOT, 22, HA_ELBOW),
    leg: limb(holyLeg(), 20, HL_PIVOT, 17, HL_KNEE),
    cloth: add(holyTabard(), 27, 31, 3),
    cape: add(holyCape(), 46, CAPE_H + 3, 9),
    hammer: gear(holyKnightHammerVoxels()),
  })));
/** Where its joints are (rig units). */
export const HOLY_RIG = {
  hipY: 38 * 1.22,
  headPos: [0, 31, 0.5],
  arm: { pivot: HA_PIVOT, elbow: HA_ELBOW, sx: 19.5, sy: 26, sz: 0, handY: 4 },
  leg: { pivot: HL_PIVOT, knee: HL_KNEE, sx: 8, sy: 1.22 },
  clothPos: [0, 3, 10.5],
  capePos: [0, 29, -11],
};

export function buildHolyKnight() {
  holyKnightKit();
  const rig = assemble(HOLY_RIG, holyKit);
  rig.dims = { upperArm: 18 * S, foreArm: 20 * S };
  const hammer = piece(holyKit.hammer, rig.gearMat, rig.glowMat);
  hammer.scale.setScalar(1.55);
  const wp = new THREE.Group();
  wp.add(hammer);
  rig.parts.body.add(wp);
  rig.parts.weapon = wp;
  rig.holdHammer = (p = HOLD_POSE) => {
    wp.position.set(...p.pos);
    wp.quaternion.copy(aimHammer(p.dir, p.face));
    wp.scale.setScalar(1);
    const hi = gripPoint(hammer, 44, 0.015).applyQuaternion(wp.quaternion).add(wp.position);
    const lo = gripPoint(hammer, 6, 0.015).applyQuaternion(wp.quaternion).add(wp.position);
    reachArm(rig, 'L', hi, _v(-0.7, -0.4, -0.5));
    reachArm(rig, 'R', lo, _v(0.9, -0.4, -0.3));
  };
  rig.holdHammer();
  return rig;
}

const HOLD_POSE = { pos: [0.3, 0.4, 0.62], dir: [-0.8, 0.52, 0.3], face: [0, 0, 1] };

/** Orient the hammer's haft along dir and roll it so the big cross faces face the viewer. */
function aimHammer(dir, face) {
  const d = _v(...dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(_v(0, 0, 1), d);
  const y1 = _v(0, 1, 0).applyQuaternion(q);
  const n = _v(...face);
  n.sub(d.clone().multiplyScalar(n.dot(d))).normalize();
  let ang = Math.acos(Math.min(1, Math.max(-1, y1.dot(n))));
  if (y1.clone().cross(n).dot(d) < 0) ang = -ang;
  return new THREE.Quaternion().setFromAxisAngle(d, ang).multiply(q);
}

/** What the knights of the thrones and their lords are carved with (src/entities/throneGuards.js, throneLordModels.js). */
export {
  Sculpt, DECO, K, N, CAPE_H, H_OY, D_OY,
  sel, cyl, trim, tiers, band, lineS, spk, tub, qspike, shard, flatHorn, fringe, emblem, shadeAll, surfD, putD,
  wh, gold, goldLo, goldTrim, goldTip, mailC, gauntC, dk, dEdge, spikeC, hangC, steelC,
  holyTorso, holyHead, holyCape, holyTabard, holyArm, holyLeg, demonTorso, demonHead, demonSkirt, demonArm, demonLeg,
  piece, bakeKit, assemble, aimHammer,
};

export const VIEW = { holyknight: buildHolyKnight, demonknight: buildDemonKnight };
