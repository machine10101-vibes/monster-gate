import { VoxelModel, hash3, shade, mix } from '../engine/voxel.js';
import { greedyGeometry } from './greedyMesh.js';

/**
 * The chisel the dragons are carved with (the Budge Dragons in budgeModel.js and Volcanum in volcanum.js).
 *
 * A dragon is a set of rigid parts on joints. Each part is drawn as smooth shapes in the units its rig is written in,
 * measured from its joint, then cut into voxels as fine as its kind can afford: `R` voxels to a unit. Only voxels
 * on the surface are painted, and the painter is told which way the surface faces, so hide can be laid as rows of
 * overlapping scales that follow the body. Seams between plates are really cut in, not only drawn.
 *
 * Tones are flat and come from short ramps on purpose: the mesher merges what matches, which is what pays for the
 * finer voxels.
 */

const LIT = 1 << 24;
/** Marks a colour as glowing. */
export const lit = (c) => (c & 0xffffff) | LIT;

export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Math.hypot is many times slower, and this runs for every voxel of a dragon. */
const far = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const step = (a, b, t) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/* ------------------------------ shapes ------------------------------ */
// A shape is a function of a point: how far outside the surface it is, less than nothing when inside. None of them
// ever says more than the true distance, so empty space can be stepped over.

export const ell = (cx, cy, cz, rx, ry, rz) => {
  const rm = Math.min(rx, ry, rz);
  const f = (x, y, z) => (far((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * rm;
  f.bb = [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz];
  return f;
};

/** A limb from a to b, radius ra to rb. sx / sy squash the cross-section on x / y. */
export const limb = (a, b, ra, rb, sx = 1, sy = 1) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const ll = dx * dx + dy * dy + dz * dz || 1;
  const k = Math.min(sx, sy, 1);
  const f = (x, y, z) => {
    const t = clamp01(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / ll);
    return (far((x - a[0] - dx * t) / sx, (y - a[1] - dy * t) / sy, z - a[2] - dz * t) - lerp(ra, rb, t)) * k;
  };
  const r = Math.max(ra, rb);
  f.bb = [0, 1, 2].map((i) => Math.min(a[i], b[i]) - r).concat([0, 1, 2].map((i) => Math.max(a[i], b[i]) + r));
  return f;
};

/** The points of a bent line a -> b -> c. */
export const bend = (a, b, c, n = 9) => {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]));
  }
  return out;
};

/**
 * A horn, claw, finger or spine along a line of points. `radius` is a function of t, 0 at the root to 1 at the tip,
 * or [root, tip]. `at(x, y, z)` tells the painter the t of a point; sx / sy flatten it into a blade.
 */
export const spine = (pts, radius, { sx = 1, sy = 1, pow = 1 } = {}) => {
  const r = typeof radius === 'function' ? radius : (t) => lerp(radius[0], radius[1], t ** pow);
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d) || 1e-6;
    seg.push({ a, d, l, from: total });
    total += l;
  }
  const k = Math.min(sx, sy, 1);
  const hit = { t: 0 };
  const f = (x, y, z) => {
    let best = Infinity;
    for (const s of seg) {
      const q = clamp01(((x - s.a[0]) * s.d[0] + (y - s.a[1]) * s.d[1] + (z - s.a[2]) * s.d[2]) / (s.l * s.l));
      const t = (s.from + q * s.l) / total;
      const e = (far((x - s.a[0] - s.d[0] * q) / sx, (y - s.a[1] - s.d[1] * q) / sy, z - s.a[2] - s.d[2] * q) - r(t)) * k;
      if (e < best) {
        best = e;
        hit.t = t;
      }
    }
    return best;
  };
  f.at = (x, y, z) => {
    f(x, y, z);
    return hit.t;
  };
  const most = Math.max(...Array.from({ length: 9 }, (_, i) => r(i / 8))) + 0.2;
  f.bb = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - most).concat([0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + most));
  return f;
};

/** Shapes melted together: k is how far the fillet between two of them reaches. */
export const blend = (fs, k = 3) => {
  const f = (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < fs.length; i++) {
      const e = fs[i](x, y, z);
      const h = clamp01(0.5 + (0.5 * (e - d)) / k);
      d = lerp(e, d, h) - k * h * (1 - h);
    }
    return d;
  };
  f.bb = [0, 1, 2].map((i) => Math.min(...fs.map((s) => s.bb[i])) - k * 0.5).concat([3, 4, 5].map((i) => Math.max(...fs.map((s) => s.bb[i])) + k * 0.5));
  return f;
};

/** Only the part of f where keep(x, y, z) is below nothing: a half-space, or the outside of a hollow. */
export const cut = (f, keep) => {
  const g = (x, y, z) => Math.max(f(x, y, z), keep(x, y, z));
  g.bb = f.bb;
  return g;
};
/** f with the shape `h` scooped out of it. */
export const scoop = (f, h) => cut(f, (x, y, z) => -h(x, y, z));

/**
 * A membrane: a skin `thick` units thick where inside(p, q) is true. `plane` maps a point to [p, q, off], off being
 * how far it stands off the skin.
 */
export const skin = (bb, plane, inside, thick = 0.9) => {
  const f = (x, y, z) => {
    const [p, q, off] = plane(x, y, z);
    return Math.max(Math.abs(off) - thick * 0.5, inside(p, q));
  };
  f.bb = bb;
  return f;
};

/* ------------------------------- parts ------------------------------- */

/** One rigid part on its grid. Everything is given in rig units from the part's joint. */
export class Sculpt {
  constructor(R, x0, y0, z0, x1, y1, z1) {
    this.R = R;
    this.min = [x0, y0, z0].map((v) => Math.floor(v * R));
    this.max = [x1, y1, z1].map((v) => Math.ceil(v * R));
    [this.sx, this.sy, this.sz] = this.max.map((v, i) => v - this.min[i]);
    this.data = new Int32Array(this.sx * this.sy * this.sz);
  }

  /** The grid cell a point lies in, or -1. */
  cell(x, y, z) {
    const R = this.R;
    const a = Math.floor(x * R) - this.min[0];
    const b = Math.floor(y * R) - this.min[1];
    const c = Math.floor(z * R) - this.min[2];
    return a < 0 || b < 0 || c < 0 || a >= this.sx || b >= this.sy || c >= this.sz ? -1 : a + this.sx * (b + this.sy * c);
  }

  has(x, y, z) {
    const i = this.cell(x, y, z);
    return i >= 0 && this.data[i] !== 0;
  }

  /**
   * Carve the shape f. Voxels on its surface are painted by paint(x, y, z, n), n the way the surface faces; a painter
   * that returns null leaves a hole. `relief(x, y, z, n)` is how deep the surface is cut in at a point, `deep` the
   * most it may say.
   */
  add(f, paint, { relief = null, deep = 0, core = 0x101410 } = {}) {
    const { R, min, max } = this;
    const lo = [0, 1, 2].map((i) => Math.max(min[i], Math.floor(f.bb[i] * R) - 1));
    const hi = [0, 1, 2].map((i) => Math.min(max[i], Math.ceil(f.bb[i + 3] * R) + 1));
    const nx = hi[0] - lo[0];
    const ny = hi[1] - lo[1];
    const nz = hi[2] - lo[2];
    if (nx <= 0 || ny <= 0 || nz <= 0) return this;
    const on = new Uint8Array(nx * ny * nz);
    const n = [0, 0, 0];
    const facing = (x, y, z) => {
      const e = 0.55;
      n[0] = f(x + e, y, z) - f(x - e, y, z);
      n[1] = f(x, y + e, z) - f(x, y - e, z);
      n[2] = f(x, y, z + e) - f(x, y, z - e);
      const l = far(n[0], n[1], n[2]) || 1;
      n[0] /= l;
      n[1] /= l;
      n[2] /= l;
      return n;
    };
    const B = 4;
    const reach = (B * 0.5 * Math.sqrt(3)) / R;
    for (let bz = 0; bz < nz; bz += B)
      for (let by = 0; by < ny; by += B)
        for (let bx = 0; bx < nx; bx += B) {
          if (f((lo[0] + bx + B / 2) / R, (lo[1] + by + B / 2) / R, (lo[2] + bz + B / 2) / R) > reach) continue;
          for (let z = bz; z < Math.min(nz, bz + B); z++)
            for (let y = by; y < Math.min(ny, by + B); y++)
              for (let x = bx; x < Math.min(nx, bx + B); x++) {
                const px = (lo[0] + x + 0.5) / R;
                const py = (lo[1] + y + 0.5) / R;
                const pz = (lo[2] + z + 0.5) / R;
                const d = f(px, py, pz);
                if (d > 0) continue;
                if (relief && d > -deep && d > -relief(px, py, pz, facing(px, py, pz))) continue;
                on[x + nx * (y + ny * z)] = 1;
              }
        }
    const open = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz || !on[x + nx * (y + ny * z)];
    for (let z = 0; z < nz; z++)
      for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++) {
          if (!on[x + nx * (y + ny * z)]) continue;
          const i = lo[0] + x - min[0] + this.sx * (lo[1] + y - min[1] + this.sy * (lo[2] + z - min[2]));
          if (!(open(x + 1, y, z) || open(x - 1, y, z) || open(x, y + 1, z) || open(x, y - 1, z) || open(x, y, z + 1) || open(x, y, z - 1))) {
            this.data[i] = core | (1 << 25);
            continue;
          }
          const px = (lo[0] + x + 0.5) / R;
          const py = (lo[1] + y + 0.5) / R;
          const pz = (lo[2] + z + 0.5) / R;
          const c = paint(px, py, pz, facing(px, py, pz));
          if (c != null) this.data[i] = c | (1 << 25);
        }
    return this;
  }

  /** A horn, claw or spine: `paint(t, x, y, z, n)` colours it root to tip. */
  horn(pts, radius, paint, opts = {}) {
    const f = spine(pts, radius, opts);
    return this.add(f, typeof paint === 'function' ? (x, y, z, n) => paint(f.at(x, y, z), x, y, z, n) : () => paint, opts);
  }

  /** The outermost point of the surface on a line looking in along an axis, or null. */
  surf(axis, sign, a, b) {
    const lo = this.min[axis];
    const hi = this.max[axis] - 1;
    for (let k = sign > 0 ? hi : lo; sign > 0 ? k >= lo : k <= hi; k -= sign) {
      const v = (k + 0.5) / this.R;
      if (axis === 0 ? this.has(v, a, b) : axis === 1 ? this.has(a, v, b) : this.has(a, b, v)) return v + (sign * 0.5) / this.R;
    }
    return null;
  }

  /** { solid, glow } at `unit` metres to a rig unit; the joint, the origin unless said, comes out at the origin. */
  geometry(unit, [jx, jy, jz] = [0, 0, 0]) {
    const { sx, sy, sz, data, min, R } = this;
    const M = new VoxelModel(sx, sy, sz);
    let i = 0;
    for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) if (data[i]) M.set(x, y, z, data[i] & 0xffffff, !!(data[i] & LIT));
    return greedyGeometry(M, unit / R, jx * R - min[0], jy * R - min[1], jz * R - min[2], 1, true);
  }
}

/* ------------------------------- hide -------------------------------- */

/**
 * Where a point lies in rows of overlapping scales, like tiles on a roof. u runs round the body, v along it toward
 * the tail; a scale is w wide and l long. { id, lip, under }: the scale's own number, how near its hanging edge the
 * point is, and how near it is to the edge of the scale hanging over it (both in units, at least 0).
 */
export function scaleRow(u, v, w, l) {
  const r = Math.floor(v / l);
  const b = v / l - r;
  const over = (row) => {
    const a = u / w - (row & 1) * 0.5;
    const c = Math.floor(a + 0.5);
    const k = (a - c) * 2;
    return { edge: 0.78 * (1 - k * k), c };
  };
  // The scale of the row before hangs over the head of this one.
  const up = over(r - 1);
  if (b <= up.edge) return { id: hash3(up.c, r - 1, 3, 71), lip: (up.edge - b) * l, under: 9 };
  const me = over(r);
  return { id: hash3(me.c, r, 3, 71), lip: 9, under: (b - up.edge) * l };
}

/** Cracked plates of rock: { edge, id }, edge being how far (in units) a point is from the nearest crack. */
export function plateAt(x, y, z, size, seed) {
  const cx = Math.floor(x / size);
  const cy = Math.floor(y / size);
  const cz = Math.floor(z / size);
  let d1 = 1e9;
  let d2 = 1e9;
  let id = 0;
  for (let k = -1; k <= 1; k++)
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const ax = cx + i;
        const ay = cy + j;
        const az = cz + k;
        const d = Math.hypot(x - (ax + 0.15 + 0.7 * hash3(ax, ay, az, seed)) * size, y - (ay + 0.15 + 0.7 * hash3(ay, az, ax, seed + 1)) * size, z - (az + 0.15 + 0.7 * hash3(az, ax, ay, seed + 2)) * size);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = hash3(ax, ay, az, seed + 3);
        } else if (d < d2) d2 = d;
      }
  return { edge: (d2 - d1) * 0.5, id };
}

/** A colour from a short ramp, g from 0 to 1, in flat steps (two between each pair of stops). */
export const tone = (ramp, g, steps = 2) => {
  const n = (ramp.length - 1) * steps;
  const k = Math.round(clamp01(g) * n);
  const i = Math.min(ramp.length - 2, Math.floor(k / steps));
  return mix(ramp[i], ramp[i + 1], k / steps - i);
};

/** Horn: dark and ringed at the root, bare and pale at the tip. */
export const hornTone = (ramp, rings) => (t) => {
  const c = tone(ramp, t, 3);
  return t < 0.72 && (t * rings) % 1 < 0.24 ? shade(c, 0.66) : c;
};
/** The rings of that horn, cut in: a radius for `spine`. */
export const ringed = (r0, r1, rings, pow = 1) => (t) => lerp(r0, r1, t ** pow) * (t < 0.72 && (t * rings) % 1 < 0.24 ? 0.88 : 1);
