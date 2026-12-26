import { VoxelModel, hash3, jitter } from '../../engine/voxel.js';
import { greedyBuild } from '../../engine/greedyMesh.js';

/**
 * A block to carve from, worked in metres instead of voxels: x and z run from its middle, y from its foot. What is
 * carved at one voxel size can be carved finer by changing `v` alone. Colours are a number or fn(x, y, z, ...) of the
 * voxel; null leaves the voxel as it was.
 */
export function partsOf(M, size, ox = M.sx / 2, oy = 0, oz = M.sz / 2, tol = 7) {
  const g = greedyBuild(M, size, ox, oy, oz, tol);
  return ['solid', 'glow', 'window'].filter((k) => g[k]).map((kind) => ({ kind, geo: g[kind] }));
}

/** Stone, wood or metal of several shades: `patch` voxels share a shade, so it reads as grain and not as noise. */
export const grain = (pal, seed, patch = 2, k = 0.02) => (x, y, z) => {
  const [i, j, l] = [Math.floor(x / patch), Math.floor(y / patch), Math.floor(z / patch)];
  return jitter(pal[Math.floor(hash3(i, j, l, seed) * pal.length)], k, hash3(i, j, l, seed + 1));
};

const TAU = Math.PI * 2;
const at = (c, ...a) => (typeof c === 'function' ? c(...a) : c);

export class Block {
  constructor(w, h, d, v = 0.1) {
    this.v = v;
    this.M = new VoxelModel(Math.ceil(w / v / 2) * 2, Math.ceil(h / v), Math.ceil(d / v / 2) * 2);
    this.cx = this.M.sx / 2;
    this.cz = this.M.sz / 2;
  }

  /** Every voxel whose middle lies in the metres given, asked of `fn(x, y, z, i, j, k)`: a colour, or null for none. */
  fill(x0, y0, z0, x1, y1, z1, fn, glow = false) {
    const { v, M, cx, cz } = this;
    const lo = (m, c) => Math.max(0, Math.floor(m / v + c));
    for (let k = lo(z0, cz); k < Math.min(M.sz, Math.ceil(z1 / v + cz)); k++) for (let j = lo(y0, 0); j < Math.min(M.sy, Math.ceil(y1 / v)); j++) for (let i = lo(x0, cx); i < Math.min(M.sx, Math.ceil(x1 / v + cx)); i++) {
      const c = fn((i + 0.5 - cx) * v, (j + 0.5) * v, (k + 0.5 - cz) * v, i, j, k);
      if (c === null || c === undefined) continue;
      if (c === -1) M.clear(i, j, k);
      else M.set(i, j, k, c, glow);
    }
    return this;
  }

  box(x0, y0, z0, x1, y1, z1, color, glow) {
    const e = 1e-6;
    return this.fill(x0, y0, z0, x1, y1, z1, (x, y, z, i, j, k) => (x < x0 - e || x > x1 + e || y < y0 - e || y > y1 + e || z < z0 - e || z > z1 + e ? null : at(color, i, j, k)), glow);
  }

  carve(x0, y0, z0, x1, y1, z1) { return this.box(x0, y0, z0, x1, y1, z1, -1); }

  /** A box turned about its own middle: `turn` in radians about x, then y, then z. Colour also gets its own metres. */
  beam(cx, cy, cz, hx, hy, hz, [rx = 0, ry = 0, rz = 0], color, glow) {
    const [sx, cX, sy, cY, sz, cZ] = [Math.sin(rx), Math.cos(rx), Math.sin(ry), Math.cos(ry), Math.sin(rz), Math.cos(rz)];
    // Rows of the turn (z after y after x); its inverse is its transpose.
    const m = [[cY * cZ, sx * sy * cZ - cX * sz, cX * sy * cZ + sx * sz], [cY * sz, sx * sy * sz + cX * cZ, cX * sy * sz - sx * cZ], [-sy, sx * cY, cX * cY]];
    const r = Math.hypot(hx, hy, hz);
    return this.fill(cx - r, cy - r, cz - r, cx + r, cy + r, cz + r, (x, y, z, i, j, k) => {
      const d = [x - cx, y - cy, z - cz];
      const p = [0, 1, 2].map((q) => d[0] * m[0][q] + d[1] * m[1][q] + d[2] * m[2][q]);
      return Math.abs(p[0]) > hx || Math.abs(p[1]) > hy || Math.abs(p[2]) > hz ? null : at(color, i, j, k, p);
    }, glow);
  }

  ball(cx, cy, cz, rx, ry, rz, color, glow, rough = 0) {
    return this.fill(cx - rx - 0.1, cy - ry - 0.1, cz - rz - 0.1, cx + rx + 0.1, cy + ry + 0.1, cz + rz + 0.1, (x, y, z, i, j, k) => {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
      return d > 1 + (rough ? (hash3(i >> 1, j >> 1, k >> 1, 77) - 0.5) * rough : 0) ? null : at(color, i, j, k, d);
    }, glow);
  }

  /** A limb from a to b, `r0` thick at a and `r1` at b, rounded at both ends. */
  limb(a, b, r0, r1, color, glow) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const n = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9;
    const r = Math.max(r0, r1, this.v * 0.75);
    return this.fill(Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r, (x, y, z, i, j, k) => {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / n));
      const far = Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t);
      return far > Math.max(this.v * 0.62, r0 + (r1 - r0) * t) ? null : at(color, i, j, k, t, far);
    }, glow);
  }

  /** A limb bent through the pull of `b` on its way from a to c. */
  bend(a, b, c, r0, r1, color, glow, steps = 9) {
    const p = (t) => [0, 1, 2].map((q) => (1 - t) ** 2 * a[q] + 2 * t * (1 - t) * b[q] + t * t * c[q]);
    for (let s = 0; s < steps; s++) {
      const [t0, t1] = [s / steps, (s + 1) / steps];
      this.limb(p(t0), p(t1), r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1, typeof color === 'function' ? (i, j, k, t, far) => color(i, j, k, t0 + t * (t1 - t0), far) : color, glow);
    }
    return this;
  }

  /**
   * Turned on a wheel round (cx, cz): `profile` is [y, radius] from the bottom up, or fn(y, angle) between y0 and y1.
   * Colour gets the voxel, then the angle (0 to 1 round) and how deep under the skin it lies.
   */
  turned(profile, color, { cx = 0, cz = 0, glow = false, from = 0 } = {}) {
    const list = Array.isArray(profile);
    const y0 = list ? profile[0][0] : profile.y0;
    const y1 = list ? profile[profile.length - 1][0] : profile.y1;
    const most = list ? Math.max(...profile.map((p) => p[1])) : profile.most;
    const radius = (y, a) => {
      if (!list) return profile.r(y, a);
      let k = 0;
      while (k < profile.length - 2 && y >= profile[k + 1][0]) k++;
      const [ya, ra] = profile[k];
      const [yb, rb] = profile[k + 1];
      return yb === ya ? rb : ra + ((rb - ra) * (y - ya)) / (yb - ya);
    };
    return this.fill(cx - most, y0, cz - most, cx + most, y1, cz + most, (x, y, z, i, j, k) => {
      if (y < y0 || y > y1) return null;
      const d = Math.hypot(x - cx, z - cz);
      if (d > most || d < from) return null;
      const a = (Math.atan2(z - cz, x - cx) / TAU + 1) % 1;
      const r = radius(y, a);
      return d > r ? null : at(color, i, j, k, a, r - d);
    }, glow);
  }

  /** The highest voxel of a column of the block, or -1. */
  top(i, k) { for (let j = this.M.sy - 1; j >= 0; j--) if (this.M.has(i, j, k)) return j; return -1; }

  /** What is drawn of it, and of `also`: a second block over the same middle, for what is better carved coarser. */
  parts(tol = 8) { return [...partsOf(this.M, this.v, this.cx, 0, this.cz, tol), ...(this.also?.parts(tol) || [])]; }
}
