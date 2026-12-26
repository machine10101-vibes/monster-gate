import { VoxelModel, VOXEL_GLOW, hash3, mix, shade, clamp } from '../engine/voxel.js';
import { METAL_BIT } from './gearMesh.js';

/**
 * The fine-grained weapon kit. Shapes are described in grip units (one unit is a voxel of the older weapons, 1.5 cm)
 * as curves and solids, and rasterised at `K` voxels to the unit, so a bevel, a tooth or a strand of wire is sharp at
 * a scale the older sculpts could not hold. The grip is at the origin, the weapon runs along +z, a blade lies flat in
 * x and z, and y is its thickness.
 *
 * Painters return a colour, `lit(colour)` for glow or `met(colour)` for coloured metal, or null to leave a gap.
 */
const UNIT = 0.015;
const SOLID = 1 << 24;
export const lit = (c) => (c & 0xffffff) | VOXEL_GLOW;
export const met = (c) => (c & 0xffffff) | METAL_BIT;
const rgb = 0xffffff;

export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Keeps the flags of `c` while its colour is shaded. */
export const tone = (c, f) => (c & ~rgb) | shade(c & rgb, f);
export const blend = (a, b, t) => (a & ~rgb) | mix(a & rgb, b & rgb, clamp(t, 0, 1));
/** A smooth curve through [t, value] points. */
export const prof = (...pts) => (t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], ease(pts[i - 1][0], pts[i][0], t));
  return pts[pts.length - 1][1];
};
/** The same with straight lines between the points. */
export const line = (...pts) => (t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
};
/** Teeth along a length `a`: 0 at the root to 1 at the point, leaning by `lean` (0.5 is upright). */
export const saw = (a, every, lean = 0.75, gap = 0.1) => {
  const k = ((a % every) + every) % every / every;
  if (k > 1 - gap) return 0;
  const q = k / (1 - gap);
  return q < lean ? q / lean : (1 - q) / (1 - lean);
};
/** A curve through points, `n` samples to a span. */
export function smooth(pts, n = 8) {
  const out = [];
  const P = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  out.push(pts[pts.length - 1].slice());
  return out;
}

/** Where a path of [x, z] points is at t (0 to 1): { x, z, dx, dz } with (dx, dz) its heading. Its right is (dz, -dx). */
export function track(path, curve = true) {
  const P = curve && path.length > 2 ? smooth(path, 10) : path;
  const len = [0];
  for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = len[len.length - 1];
  const at = (t) => {
    const a = clamp(t, 0, 1) * total;
    let i = 1;
    while (i < P.length - 1 && len[i] < a) i++;
    const k = (a - len[i - 1]) / (len[i] - len[i - 1] || 1), dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz) || 1;
    return { x: lerp(P[i - 1][0], P[i][0], k), z: lerp(P[i - 1][1], P[i][1], k), dx: dx / l, dz: dz / l };
  };
  return Object.assign(at, { total });
}

export function forge({ K = 2.5, x = 30, y = 12, z = [-22, 112] } = {}) {
  const X = Array.isArray(x) ? x : [-x, x], Y = Array.isArray(y) ? y : [-y, y];
  const i0 = Math.floor(X[0] * K), j0 = Math.floor(Y[0] * K), k0 = Math.floor(z[0] * K);
  const nx = Math.ceil(X[1] * K) - i0, ny = Math.ceil(Y[1] * K) - j0, nz = Math.ceil(z[1] * K) - k0;
  const data = new Int32Array(nx * ny * nz);
  const box = [nx, ny, nz, -1, -1, -1];
  const put = (i, j, k, c) => {
    const at = i + nx * (j + ny * k);
    if (c === undefined || c === null) return;
    if (c === 0) { data[at] = 0; return; }
    data[at] = (c & (rgb | VOXEL_GLOW | METAL_BIT)) | SOLID;
    if (i < box[0]) box[0] = i; if (j < box[1]) box[1] = j; if (k < box[2]) box[2] = k;
    if (i > box[3]) box[3] = i; if (j > box[4]) box[4] = j; if (k > box[5]) box[5] = k;
  };
  /** Runs fn(x, y, z) over a box in units; a colour is set, 0 carves, null or undefined leaves the voxel alone. */
  const fill = (x0, y0, z0, x1, y1, z1, fn) => {
    const a0 = Math.max(0, Math.floor(x0 * K) - i0), a1 = Math.min(nx - 1, Math.ceil(x1 * K) - i0);
    const b0 = Math.max(0, Math.floor(y0 * K) - j0), b1 = Math.min(ny - 1, Math.ceil(y1 * K) - j0);
    const c0 = Math.max(0, Math.floor(z0 * K) - k0), c1 = Math.min(nz - 1, Math.ceil(z1 * K) - k0);
    for (let k = c0; k <= c1; k++) for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      const c = fn((i + i0 + 0.5) / K, (j + j0 + 0.5) / K, (k + k0 + 0.5) / K);
      if (c !== undefined && c !== null) put(i, j, k, c);
    }
  };
  const paintOf = (p) => (typeof p === 'function' ? p : () => p);

  /** Turned round the z axis (or round x = cx, y = cy). paint(z, angle, q, x, y): q is 0 at the axis, 1 at the skin. */
  const lathe = (z0, z1, r, paint, { cx = 0, cy = 0, flat = 1, sides = 0 } = {}) => {
    const R = typeof r === 'function' ? r : () => r, col = paintOf(paint);
    let m = 0;
    for (let q = 0; q <= 20; q++) m = Math.max(m, R(lerp(z0, z1, q / 20)));
    m += 0.5;
    fill(cx - m, cy - m * flat, z0, cx + m, cy + m * flat, z1 - 1e-6, (px, py, pz) => {
      if (pz < z0 || pz > z1) return null;
      const dx = px - cx, dy = (py - cy) / flat;
      const ang = Math.atan2(dy, dx);
      let d = Math.hypot(dx, dy);
      if (sides) { const w = (Math.PI * 2) / sides; d *= Math.cos(((ang % w) + w) % w - w / 2) / Math.cos(w / 2); }
      const rr = R(pz);
      return d <= rr ? col(pz, ang, d / rr, px, py) : null;
    });
  };

  /** A round tube along points [x, y, z]; r is a number, [start, end] or r(t). paint(t, q, x, y, z, side). */
  const tube = (pts, r, paint, { flat = 1, curve = true } = {}) => {
    const P = curve && pts.length > 2 ? smooth(pts) : pts;
    const R = typeof r === 'function' ? r : Array.isArray(r) ? (t) => lerp(r[0], r[1], t) : () => r;
    const col = paintOf(paint);
    const len = [0];
    for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    const total = len[len.length - 1] || 1;
    const min = 0.55 / K;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], vv = vx * vx + vy * vy + vz * vz || 1;
      const m = Math.max(R(len[i - 1] / total), R(len[i] / total), min) + 0.3;
      fill(Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m, (px, py, pz) => {
        const u = ((px - a[0]) * vx + (py - a[1]) * vy + (pz - a[2]) * vz) / vv;
        if ((u < 0 && i > 1) || u > 1.0001 && i < P.length - 1) { if (u < -0.6 || u > 1.6) return null; }
        const k = clamp(u, 0, 1);
        const t = lerp(len[i - 1], len[i], k) / total;
        const dx = px - a[0] - vx * k, dy = (py - a[1] - vy * k) / flat, dz = pz - a[2] - vz * k;
        const rr = Math.max(min, R(t));
        const d = Math.hypot(dx, dy, dz);
        return d <= rr ? col(t, d / rr, px, py, pz, dx * vz - dz * vx) : null;
      });
    }
  };

  /** An egg. paint(dx, dy, dz, x, y, z), offsets from -1 to 1; `pow` above 2 squares it off. */
  const orb = (cx, cy, cz, rx, ry, rz, paint, pow = 2) => {
    const col = paintOf(paint);
    fill(cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz, (px, py, pz) => {
      const dx = (px - cx) / rx, dy = (py - cy) / ry, dz = (pz - cz) / rz;
      return Math.abs(dx) ** pow + Math.abs(dy) ** pow + Math.abs(dz) ** pow <= 1 ? col(dx, dy, dz, px, py, pz) : null;
    });
  };

  /** A block with rounded edges. paint(x, y, z, e): e is the distance in from the nearest edge line. */
  const block = (cx, cy, cz, hx, hy, hz, paint, round = 0.6) => {
    const col = paintOf(paint);
    fill(cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz, (px, py, pz) => {
      const ax = hx - Math.abs(px - cx), ay = hy - Math.abs(py - cy), az = hz - Math.abs(pz - cz);
      if (ax < 0 || ay < 0 || az < 0) return null;
      const s = [ax, ay, az].sort((p, q) => p - q);
      if (s[0] + s[1] < round) return null;
      return col(px, py, pz, s[1]);
    });
  };

  /**
   * A flat shape: `sdf(x, z)` is negative inside. `h` is its half thickness, or h(d, x, z) of the depth in from the rim.
   * paint(d, y, x, z, h).
   */
  const slab = (x0, z0, x1, z1, sdf, h, paint, { cy = 0 } = {}) => {
    const H = typeof h === 'function' ? h : () => h, col = paintOf(paint), min = 0.5 / K + 1e-3;
    const a0 = Math.floor(x0 * K), a1 = Math.ceil(x1 * K), c0 = Math.floor(z0 * K), c1 = Math.ceil(z1 * K);
    for (let c = c0; c <= c1; c++) for (let a = a0; a <= a1; a++) {
      const px = (a + 0.5) / K, pz = (c + 0.5) / K, d = -sdf(px, pz);
      if (d <= 0) continue;
      const hh = Math.max(min, H(d, px, pz));
      const i = a - i0, k = c - k0;
      if (i < 0 || k < 0 || i >= nx || k >= nz) continue;
      const lo = Math.max(0, Math.ceil((cy - hh) * K - 0.5) - j0), hi = Math.min(ny - 1, Math.floor((cy + hh) * K - 0.5) - j0);
      for (let j = lo; j <= hi; j++) put(i, j, k, col(d, (j + j0 + 0.5) / K - cy, px, pz, hh));
    }
  };

  /**
   * A blade along a path of [x, z] points. `l(t)` and `r(t)` are how far its left and right edges stand off the path,
   * `h` its half thickness, `bevel` how far in from the edge it is ground. paint(p) reads
   *   p.t 0 to 1 along the path, p.a the length along it in units, p.s the offset (right is positive), p.u the offset as
   *   a share of the width (-1 to 1), p.d the depth in from the nearer edge, p.y, p.h, p.x, p.z and p.side (the edge).
   */
  const blade = ({ path, l, r, h = 1.6, bevel = 3, grind = 0.9, hollow = null, cy = 0, curve = true }, paint) => {
    const P = curve && path.length > 2 ? smooth(path, 10) : path;
    const len = [0];
    for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const total = len[len.length - 1];
    const L = typeof l === 'function' ? l : () => l, R = typeof r === 'function' ? r : () => r, H = typeof h === 'function' ? h : () => h;
    let m = 0;
    for (let q = 0; q <= 120; q++) m = Math.max(m, L(q / 120, (q / 120) * total), R(q / 120, (q / 120) * total));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [a, b] of P) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, b); z1 = Math.max(z1, b); }
    const p = { t: 0, a: 0, s: 0, u: 0, d: 0, y: 0, h: 0, x: 0, z: 0, side: 1, w: 0, total };
    const col = paintOf(paint), min = 0.5 / K + 1e-3;
    for (let c = Math.floor((z0 - m) * K); c <= Math.ceil((z1 + m) * K); c++) for (let a = Math.floor((x0 - m) * K); a <= Math.ceil((x1 + m) * K); a++) {
      const px = (a + 0.5) / K, pz = (c + 0.5) / K;
      let best = 1e9, bt = 0, bs = 0;
      for (let i = 1; i < P.length; i++) {
        const A = P[i - 1], B = P[i], vx = B[0] - A[0], vz = B[1] - A[1], vv = vx * vx + vz * vz || 1;
        let k = ((px - A[0]) * vx + (pz - A[1]) * vz) / vv;
        if (k < 0) { if (i === 1) continue; k = 0; } else if (k > 1) { if (i === P.length - 1) continue; k = 1; }
        const dx = px - A[0] - vx * k, dz = pz - A[1] - vz * k, dd = dx * dx + dz * dz;
        if (dd < best) { best = dd; bt = lerp(len[i - 1], len[i], k); bs = Math.sign(dx * vz - dz * vx) * Math.sqrt(dd); }
      }
      if (best > m * m) continue;
      const t = bt / total;
      let le = L(t, bt), re = R(t, bt);
      // A point tapers to one voxel and stops there, rather than breaking up into specks.
      if (le + re < 1.3 / K) { if (t > 0.985 || le + re <= 0) continue; const m0 = (re - le) / 2; re = m0 + 0.65 / K; le = 0.65 / K - m0; }
      const d = Math.min(re - bs, bs + le);
      if (d <= 0) continue;
      const w = (le + re) / 2, side = re - bs < bs + le ? 1 : -1;
      const full = H(t, bt);
      const b = Math.min(typeof bevel === 'function' ? bevel(t, side) : bevel, Math.max(0.2, w));
      p.t = t; p.a = bt; p.s = bs; p.d = d; p.w = w; p.side = side; p.x = px; p.z = pz; p.u = (bs - (re - le) / 2) / (w || 1);
      let hh = full * Math.min(1, (d / b) ** grind);
      if (hollow) hh = Math.max(min, hh - hollow(p));
      hh = Math.max(min, hh);
      p.h = hh;
      const i = a - i0, k = c - k0;
      if (i < 0 || k < 0 || i >= nx || k >= nz) continue;
      const lo = Math.max(0, Math.ceil((cy - hh) * K - 0.5) - j0), hi = Math.min(ny - 1, Math.floor((cy + hh) * K - 0.5) - j0);
      for (let j = lo; j <= hi; j++) { p.y = (j + j0 + 0.5) / K - cy; put(i, j, k, col(p)); }
    }
  };

  /** Repaints the outermost voxels on both faces (y) of a region: fn(x, z, y, colour). */
  const face = (x0, z0, x1, z1, fn, deep = 1) => {
    for (let c = Math.floor(z0 * K); c <= Math.ceil(z1 * K); c++) for (let a = Math.floor(x0 * K); a <= Math.ceil(x1 * K); a++) {
      const i = a - i0, k = c - k0;
      if (i < 0 || k < 0 || i >= nx || k >= nz) continue;
      for (const s of [1, -1]) {
        let j = s > 0 ? ny - 1 : 0;
        while (j >= 0 && j < ny && !data[i + nx * (j + ny * k)]) j -= s;
        for (let q = 0; q < deep; q++, j -= s) {
          if (j < 0 || j >= ny || !data[i + nx * (j + ny * k)]) break;
          const v = fn((a + 0.5) / K, (c + 0.5) / K, (j + j0 + 0.5) / K, data[i + nx * (j + ny * k)]);
          if (v !== null && v !== undefined) put(i, j, k, v);
        }
      }
    }
  };
  const has = (px, py, pz) => {
    const i = Math.floor(px * K) - i0, j = Math.floor(py * K) - j0, k = Math.floor(pz * K) - k0;
    return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && data[i + nx * (j + ny * k)] !== 0;
  };
  /** Half thickness of what stands at (x, z). */
  const top = (px, pz) => {
    const i = Math.floor(px * K) - i0, k = Math.floor(pz * K) - k0;
    if (i < 0 || k < 0 || i >= nx || k >= nz) return 0;
    for (let j = ny - 1; j >= 0; j--) if (data[i + nx * (j + ny * k)]) return (j + j0 + 1) / K;
    return 0;
  };
  /** Take away every voxel that no run of touching voxels joins to the grip. */
  const prune = () => {
    const start = -i0 + nx * (-j0 + ny * -k0);
    if (!data[start]) return;
    const joined = new Uint8Array(data.length), queue = [start];
    joined[start] = 1;
    for (const c of queue) for (const step of [-1, 1, -nx, nx, -nx * ny, nx * ny]) if (data[c + step] && !joined[c + step]) { joined[c + step] = 1; queue.push(c + step); }
    for (let c = 0; c < data.length; c++) if (!joined[c]) data[c] = 0;
  };
  /** The finished model. `whole` drops specks that touch nothing. `turn` stands a bow sculpted in the x-z plane upright: its z becomes y, its x becomes z. `across` lays a tool sculpted in the x-z plane on its side: its x becomes y. */
  const done = ({ turn = false, across = false, whole = false, ...extra } = {}) => {
    if (whole) prune();
    const pad = 1;
    const [a, b, c, d, e, g] = box;
    if (turn) {
      const M = new VoxelModel(e - b + 1 + pad * 2, g - c + 1 + pad * 2, d - a + 1 + pad * 2);
      for (let k = c; k <= g; k++) for (let j = b; j <= e; j++) for (let i = a; i <= d; i++) {
        const v = data[i + nx * (j + ny * k)];
        if (v) M.data[M.idx(j - b + pad, k - c + pad, i - a + pad)] = v;
      }
      return { M, ox: -(b + j0) + pad, oy: -(c + k0) + pad, oz: -(a + i0) + pad, size: UNIT / K, fine: true, ...extra };
    }
    if (across) {
      const M = new VoxelModel(e - b + 1 + pad * 2, d - a + 1 + pad * 2, g - c + 1 + pad * 2);
      for (let k = c; k <= g; k++) for (let j = b; j <= e; j++) for (let i = a; i <= d; i++) {
        const v = data[i + nx * (j + ny * k)];
        if (v) M.data[M.idx(j - b + pad, i - a + pad, k - c + pad)] = v;
      }
      return { M, ox: -(b + j0) + pad, oy: -(a + i0) + pad, oz: -(c + k0) + pad, size: UNIT / K, fine: true, ...extra };
    }
    const M = new VoxelModel(d - a + 1 + pad * 2, e - b + 1 + pad * 2, g - c + 1 + pad * 2);
    for (let k = c; k <= g; k++) for (let j = b; j <= e; j++) {
      const from = nx * (j + ny * k);
      M.data.set(data.subarray(from + a, from + d + 1), M.idx(pad, j - b + pad, k - c + pad));
    }
    return { M, ox: -(a + i0) + pad, oy: -(b + j0) + pad, oz: -(c + k0) + pad, size: UNIT / K, fine: true, ...extra };
  };
  return { K, fill, lathe, tube, orb, block, slab, blade, face, has, top, done };
}

/* ------------------------------ flat shapes ------------------------------ */

export const disc = (cx, cz, r) => (x, z) => Math.hypot(x - cx, z - cz) - r;
export const bar = (ax, az, bx, bz, ra, rb = ra) => (x, z) => {
  const vx = bx - ax, vz = bz - az;
  const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  return Math.hypot(x - ax - vx * t, z - az - vz * t) - lerp(ra, rb, t);
};
export const poly = (pts) => (x, z) => {
  let best = 1e9, inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[j], [bx, bz] = pts[i];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return inside ? -best : best;
};
export const any = (...f) => (x, z) => Math.min(...f.map((g) => g(x, z)));
export const less = (a, ...b) => (x, z) => Math.max(a(x, z), ...b.map((g) => -g(x, z)));
export const twin = (f) => (x, z) => f(Math.abs(x), z);

/* ------------------------------- surfaces ------------------------------- */

/**
 * Ground steel, for `blade`. pal { lo, base, hi, edge }: `lo` lies in the fuller, `edge` runs along the bevel.
 * o.bevel the width of the bright bevel; o.fuller { w, from, to, at, col } a groove; o.coat(p, colour) repaints on top.
 */
export function steel(pal, o = {}) {
  const { bevel = 1.6, fuller = null, ridge = true, coat = null, metal = true } = o;
  const F = metal ? met : (c) => c;
  const lo = F(pal.lo), base = F(pal.base), hi = F(pal.hi), edge = F(pal.edge ?? pal.hi);
  return (p) => {
    let c;
    const b = typeof bevel === 'function' ? bevel(p.t, p.side) : bevel;
    const g = fuller && p.t > fuller.from && p.t < fuller.to ? Math.abs(p.s - (fuller.at?.(p.t) ?? 0)) / (fuller.w * Math.min(1, (p.t - fuller.from) * 14, (fuller.to - p.t) * 10)) : 9;
    if (g < 1) c = fuller.col?.(p, g) ?? (g < 0.6 ? lo : tone(lo, 1.18));
    else if (g < 1.35) c = hi;
    else if (p.d < 0.45) c = tone(edge, 1.06);
    else if (p.d < b) c = blend(edge, hi, p.d / b);
    else if (p.d < b + 0.45) c = tone(base, 0.8);
    else if (ridge && !fuller && Math.abs(p.u) < 0.1) c = hi;
    else c = tone(base, p.u < 0 ? 0.94 : 1.05);
    return (coat && coat(p, c)) ?? c;
  };
}
/** The cut of a fuller, to go with `steel`: pass as `hollow` to `blade`. */
export const groove = (f, deep = 0.7) => (p) => {
  if (p.t <= f.from || p.t >= f.to) return 0;
  const g = Math.abs(p.s - (f.at?.(p.t) ?? 0)) / (f.w * Math.min(1, (p.t - f.from) * 14, (f.to - p.t) * 10));
  return g < 1 ? deep * Math.sqrt(1 - g * g * 0.6) : 0;
};

/** Grip bindings, for `lathe`: each returns paint(z, angle, q). */
export const wraps = {
  /** Two straps crossing, with a stud where they meet. */
  cross: (a, b, stud = null, pitch = 5) => (z, ang) => {
    const w = (ang / Math.PI) * pitch;
    const p = (((z + w) % pitch) + pitch) % pitch / pitch, q = (((z - w) % pitch) + pitch) % pitch / pitch;
    const s = p < 0.42, t = q < 0.42;
    if (s && t) return stud ?? tone(a, 1.16);
    if (s) return tone(a, p < 0.09 || p > 0.33 ? 0.82 : 1.06);
    if (t) return tone(a, q < 0.09 || q > 0.33 ? 0.74 : 0.95);
    return b;
  },
  /** One strap wound round and round. */
  wind: (a, b, pitch = 2.6, lap = 0.24) => (z, ang) => {
    const k = (((z + (ang / (Math.PI * 2)) * pitch) % pitch) + pitch) % pitch / pitch;
    return k < lap ? b : tone(a, 0.86 + 0.3 * Math.sin((k - lap) / (1 - lap) * Math.PI));
  },
  /** Twisted wire, every fourth strand bright. */
  wire: (a, b, pitch = 4, n = 4) => (z, ang) => {
    const k = (((z / pitch + ang / (Math.PI * 2)) * n % n) + n) % n;
    const c = Math.floor(k) === 0 ? b : a, f = k % 1;
    return met(shade(c, f < 0.25 ? 0.68 : f < 0.7 ? 1.12 : 0.92));
  },
  /** Overlapping scales. */
  scale: (a, b, hi, s = 2.6) => (z, ang, q, x) => {
    const row = Math.floor(z / s), n = 4;
    const u = ((ang / (Math.PI * 2) + 0.5) * n + (row & 1) * 0.5) % 1, v = z / s - row;
    const d = Math.hypot((u - 0.5) * 1.7, v - 0.15);
    void x;
    return d > 0.82 ? b : d > 0.64 ? hi : tone(a, 1.12 - v * 0.3);
  },
  /** Cloth strips, uneven, laid over each other. */
  rag: (a, b, seed = 1) => (z, ang) => {
    const w = z * 0.62 + Math.sin(ang + z * 0.35) * 0.35, k = Math.floor(w), f = w - k;
    return tone(f < 0.16 ? b : a, 0.9 + hash3(k, seed, 3, 5) * 0.22);
  },
};

/** A tapering horn, claw or tusk for `tube`: ringed at the root, pale at the point. */
export const horn = (lo, mid, hi, rings = 0) => (t, q, x, y, z, side) => {
  const c = t < 0.35 ? blend(lo, mid, t / 0.35) : blend(mid, hi, (t - 0.35) / 0.5);
  if (rings && t < 0.72 && (t * rings) % 1 < 0.22) return tone(c, 0.72);
  return tone(c, side > 0 ? 1.04 : 0.95);
};
/** Fur in locks for `tube` and `orb`. */
export const pelt = (lo, mid, hi) => (a, b, c, x = a, y = b, z = c) => {
  const h = hash3(Math.floor(x * 1.6), Math.floor(y * 1.6), Math.floor(z * 0.5), 9);
  return h < 0.3 ? lo : h < 0.75 ? mid : hi;
};

/** A ring round the grip axis, rounded, with a bright crown. */
export function ring(f, z, r, c, { w = 1.1, cx = 0, cy = 0, flat = 1 } = {}) {
  f.lathe(z - w, z + w, (q) => r + 0.75 * Math.sqrt(Math.max(0, 1 - ((q - z) / w) ** 2)), (q) => tone(met(c), 1.12 - Math.abs(q - z) / w * 0.4), { cx, cy, flat });
}

/** A cut stone standing out of both faces at (x, z): bezel, girdle and table. o.rz stretches it, o.lit makes it glow. */
export function gem(f, x, z, r, c, { rim = null, rz = r, h = null, glow = true, sides = 0, one = 0 } = {}) {
  const base = h ?? f.top(x, z);
  const L = glow ? lit : (v) => v;
  const inR = (dx, dz) => {
    if (!sides) return Math.hypot(dx / r, dz / rz);
    if (sides === 4) return Math.abs(dx / r) + Math.abs(dz / rz);
    const a = Math.atan2(dz / rz, dx / r), w = (Math.PI * 2) / sides, k = ((a % w) + w) % w - w / 2;
    return Math.hypot(dx / r, dz / rz) * Math.cos(k) / Math.cos(w / 2);
  };
  if (rim) {
    const o = (r + 0.8) / r, t = base + 0.35;
    f.fill(x - r - 1, one > 0 ? 0 : -t, z - rz - 1, x + r + 1, one < 0 ? 0 : t, z + rz + 1, (px, py, pz) => {
      const d = inR(px - x, pz - z) / o;
      return d <= 1 ? tone(met(rim), d > 0.93 ? 0.85 : 1.1) : null;
    });
  }
  const t = base + 0.35 + r * 0.42;
  f.fill(x - r, one > 0 ? 0 : -t, z - rz, x + r, one < 0 ? 0 : t, z + rz, (px, py, pz) => {
    const d = inR(px - x, pz - z);
    if (d > 1 || Math.abs(py) > base + 0.35 + r * 0.42 * Math.min(1, (1 - d) * 2.4 + 0.12)) return null;
    // Facets: lit from the upper left, a hot table in the middle.
    const a = Math.atan2(pz - z, px - x);
    if (d < 0.42) return L(px - x < 0 && pz > z ? blend(c[1], 0xffffff, 0.75) : c[1]);
    const k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 8);
    return L([c[0], c[0], c[2] ?? shade(c[0], 0.7), c[0], c[1], c[1], c[0], c[2] ?? shade(c[0], 0.7)][k & 7]);
  });
}

/** Crystal: a six-sided shard from `from` to `to`, its faces cut in different tones. */
export function shard(f, from, to, r, c, { glow = true, root = 0.55 } = {}) {
  const v = to.map((q, i) => q - from[i]), l = Math.hypot(...v), d = v.map((q) => q / l);
  const s = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const e = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
  const el = Math.hypot(...e); for (let i = 0; i < 3; i++) e[i] /= el;
  const g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
  const L = glow ? lit : (q) => q;
  f.fill(Math.min(from[0], to[0]) - r, Math.min(from[1], to[1]) - r, Math.min(from[2], to[2]) - r, Math.max(from[0], to[0]) + r, Math.max(from[1], to[1]) + r, Math.max(from[2], to[2]) + r, (x, y, z) => {
    const q = [x - from[0], y - from[1], z - from[2]];
    const t = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / l;
    if (t < 0 || t > 1) return null;
    const a = q[0] * e[0] + q[1] * e[1] + q[2] * e[2], b = q[0] * g[0] + q[1] * g[1] + q[2] * g[2];
    const ang = Math.atan2(b, a) + Math.PI, w = Math.PI / 3, k = (ang % w) - w / 2;
    const rr = r * (t < 0.2 ? lerp(root, 1, t / 0.2) : t < 0.55 ? 1 : Math.max(0.06, (1 - t) / 0.45));
    const h = Math.hypot(a, b) * Math.cos(k) / rr;
    if (h > 1) return null;
    if (Math.abs(k) > w * 0.42) return L(c[1]);
    return L([c[0], blend(c[0], c[1], 0.45), c[2] ?? shade(c[0], 0.72), c[0], blend(c[0], c[1], 0.7), c[2] ?? shade(c[0], 0.72)][Math.floor(ang / w) % 6]);
  });
}

/** A feather, leaf or petal lying in the blade's plane from (x, z) along `dir` (radians from +z toward +x). */
export function plume(f, x, z, dir, len, w, cols, { y = 0, h = 0.35, bend = 0, notch = 0, vein = true, both = false, tip = null } = {}) {
  const ex = Math.sin(dir), ez = Math.cos(dir);
  const path = [[x, z], [x + ex * len * 0.5 + ez * bend, z + ez * len * 0.5 - ex * bend], [x + ex * len, z + ez * len]];
  const half = (t) => w * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) ** 0.8;
  for (const cy of both && y ? [y, -y] : [y])
    f.blade({ path, l: half, r: half, h, bevel: 0.4, cy }, (p) => {
      if (notch && hash3(Math.floor(p.a / 1.4), p.side, 1, notch) > 0.8 && p.d < w * 0.45) return null;
      if (vein && Math.abs(p.s) < 0.32 && p.t < 0.92) return cols.vein ?? cols.hi;
      const c = tip && p.t > 0.72 ? tip : blend(cols.lo, cols.mid, p.t * 1.6);
      if (p.d < 0.45) return cols.hi;
      return tone(c, ((p.a + Math.abs(p.s) * 0.8) * 1.1) % 1 < 0.3 ? 0.82 : 1.02);
    });
}

/** A tongue of fire: lit, hottest at its foot. c [outer, mid, core]. */
export function flame(f, x, y, z, h, r, c, { lean = 0, seed = 1 } = {}) {
  f.fill(x - r * 1.5 - Math.abs(lean), y - r, z - r * 0.4, x + r * 1.5 + Math.abs(lean), y + r, z + h, (px, py, pz) => {
    const t = (pz - z) / h;
    const w = t < 0.25 ? 0.62 + t * 1.5 : Math.max(0, 1 - ((t - 0.25) / 0.75) ** 0.9);
    const cx = x + lean * t * t + Math.sin(t * 7 + seed) * r * 0.24 * t;
    const d = Math.hypot(px - cx, (py - y) * 1.15) / r + (hash3(Math.floor(px * 1.5), Math.floor(py * 1.5), Math.floor(pz), seed) - 0.5) * 0.14;
    if (d > w || t < -0.1) return null;
    // Hottest up the middle and at the foot, as it is seen from the side.
    const heat = Math.abs(px - cx) / (r * w + 0.01) * 0.62 + t * 0.62 + (hash3(Math.floor(px * 1.2), 0, Math.floor(pz * 0.7), seed + 9) - 0.5) * 0.2;
    return lit(heat < 0.36 ? c[2] : heat < 0.7 ? c[1] : c[0]);
  });
}

/** A chain hanging from a through b: links turned by turns. */
export function chain(f, pts, c, r = 0.9) {
  const P = smooth(pts, 10);
  let acc = 0, n = 0;
  for (let i = 1; i < P.length; i++) {
    acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
    if (acc < r * 1.5) continue;
    acc = 0;
    const [x, y, z] = P[i], k = n++ & 1;
    f.fill(x - r, y - r, z - r * 1.3, x + r, y + r, z + r * 1.3, (px, py, pz) => {
      const u = (k ? py - y : px - x) / (r * 0.62), v = (pz - z) / (r * 0.95), w = (k ? px - x : py - y) / (r * 0.3);
      const d = Math.hypot(u, v);
      return d < 1.15 && d > 0.5 && Math.abs(w) < 1 ? tone(met(c), k ? 0.85 : 1.1) : null;
    });
  }
}

/** A little bell, mouth down (toward -z) unless `up`. */
export function bell(f, x, y, z, r, c, { up = false, clap = null } = {}) {
  const s = up ? -1 : 1;
  const zs = [z - s * r * 1.5, z + s * r * 0.9].sort((a, b) => a - b);
  f.lathe(zs[0], zs[1], (q) => { const t = ((q - z) * s) / r; return r * (t < -1.1 ? 1.12 : t < 0 ? lerp(0.98, 0.72, (t + 1.1) / 1.1) : 0.72 * Math.sqrt(Math.max(0.05, 1 - (t / 0.95) ** 2))); },
    (q, ang, k) => { const t = ((q - z) * s) / r; return t < -0.7 && k < 0.72 ? (clap ?? shade(c, 0.35)) : tone(met(c), t < -1.1 ? 1.25 : Math.abs(t + 0.55) < 0.12 ? 0.7 : 1); }, { cx: x, cy: y });
}

/** An eye on both faces: ball, iris and slit. */
export function eye(f, x, z, r, iris, { pupil = 0x120806, rim = null, h = null } = {}) {
  const y = h ?? f.top(x, z);
  if (rim) f.orb(x, 0, z, r + 0.8, y + r * 0.5, r + 0.8, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.6 ? tone(rim, 1.05) : rim));
  f.orb(x, 0, z, r, y + r * 0.8, r * 0.9, (dx, dy, dz) => (Math.abs(dx) < 0.2 && Math.abs(dz) < 0.8 ? pupil : lit(dx < 0 && dz > 0.25 ? blend(iris, 0xffffff, 0.5) : Math.hypot(dx, dz) > 0.8 ? shade(iris, 0.7) : iris)));
}
