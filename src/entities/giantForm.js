import { VoxelModel, hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';

/**
 * A sculpting kit for the big fighting bodies (the giants of the Titan's Fold, the cinderkin of the Emberdeep).
 *
 * A part is a handful of simple shapes (muscles, plates, horns) blended where they meet, asked how far each point is
 * from their skin. The painter is then asked for a colour at every voxel within `shell` units outside that skin and a
 * voxel or so inside it, and is told which shape it is on, which way the surface faces and how deep a crease it sits
 * in. So a belt, a wrap or a plate of rock stands proud of the body by simply being painted outside it, and every
 * muscle is lit and shadowed by its own form. Colours are flat tones in broad patches: the greedy mesher folds those
 * into few triangles, which is what pays for the finer grain.
 */

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
const fade = (t) => t * t * (3 - 2 * t);
export const ramp01 = (a, b, v) => fade(clamp01((v - a) / (b - a)));

/** Smooth noise through space, 0 to 1; one swing every unit of its arguments. */
export function vnoise(x, y, z, s = 0) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  const fx = fade(x - X);
  const fy = fade(y - Y);
  const fz = fade(z - Z);
  const at = (a, b, c) => hash3(X + a, Y + b, Z + c, s);
  return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), fx), lerp(at(0, 1, 0), at(1, 1, 0), fx), fy), lerp(lerp(at(0, 0, 1), at(1, 0, 1), fx), lerp(at(0, 1, 1), at(1, 1, 1), fx), fy), fz);
}

/** One flat tone from a ramp, dark to light: `lvl` 0 to 1. */
export const toneAt = (ramp, lvl) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(lvl * ramp.length)))];

/* ------------------------------------------------------------ shapes ------------------------------------------------------------ */

const OPTS = {};

/** A ball squashed to the radii `r` about `c`; `o.rot` = [x, y, z] turns it. */
export function ell(tag, c, r, o = OPTS) {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  const turn = o.rot ? turner(o.rot) : null;
  const [ix, iy, iz] = [1 / rx, 1 / ry, 1 / rz];
  return {
    tag,
    hard: !!o.hard,
    d(x, y, z) {
      let a = x - cx;
      let b = y - cy;
      let c2 = z - cz;
      if (turn) {
        turn(a, b, c2);
        a = P[0];
        b = P[1];
        c2 = P[2];
      }
      a *= ix;
      b *= iy;
      c2 *= iz;
      const k0 = Math.sqrt(a * a + b * b + c2 * c2);
      a *= ix;
      b *= iy;
      c2 *= iz;
      const k1 = Math.sqrt(a * a + b * b + c2 * c2);
      return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    },
  };
}

// Where a turned point is left: these are asked for millions of times, so nothing is allocated, and roots are taken
// with Math.sqrt (Math.hypot is many times slower).
const P = [0, 0, 0];
function turner([ax, ay, az]) {
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(-ax), Math.cos(ax), Math.sin(-ay), Math.cos(ay), Math.sin(-az), Math.cos(az)];
  return (x, y, z) => {
    const a = x * cz - y * sz;
    const b = x * sz + y * cz;
    const c = -a * sy + z * cy;
    P[0] = a * cy + z * sy;
    P[1] = b * cx - c * sx;
    P[2] = b * sx + c * cx;
  };
}

/** A tapering limb through `pts`, `r0` thick at the first and `r1` at the last. `along(x, y, z)` is how far down it a point lies, 0 to 1. */
export function path(tag, pts, r0, r1, o = OPTS) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...v) || 1e-6;
    seg.push({ ax: a[0], ay: a[1], az: a[2], vx: v[0], vy: v[1], vz: v[2], len, inv: 1 / (len * len), from: total });
    total += len;
  }
  const pow = o.pow ?? 1;
  const flat = o.flat ?? 1;
  const near = { d: 0, t: 0 };
  const find = (x, y, z) => {
    near.d = 1e9;
    for (let i = 0; i < seg.length; i++) {
      const s = seg[i];
      let px = x - s.ax;
      let py = y - s.ay;
      let pz = z - s.az;
      let k = (px * s.vx + py * s.vy + pz * s.vz) * s.inv;
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const t = (s.from + k * s.len) / total;
      px = (px - s.vx * k) / flat;
      py -= s.vy * k;
      pz -= s.vz * k;
      const d = Math.sqrt(px * px + py * py + pz * pz) - r0 - (r1 - r0) * (pow === 1 ? t : t ** pow);
      if (d < near.d) {
        near.d = d;
        near.t = t;
      }
    }
    return near;
  };
  return { tag, hard: !!o.hard, d: (x, y, z) => find(x, y, z).d, along: (x, y, z) => find(x, y, z).t };
}

/** A box with its edges rounded off by `round`. */
export function slab(tag, c, h, round = 0.6, o = OPTS) {
  const turn = o.rot ? turner(o.rot) : null;
  return {
    tag,
    hard: o.hard ?? true,
    d(x, y, z) {
      P[0] = x - c[0];
      P[1] = y - c[1];
      P[2] = z - c[2];
      if (turn) turn(P[0], P[1], P[2]);
      const a = Math.abs(P[0]) - h[0] + round;
      const b = Math.abs(P[1]) - h[1] + round;
      const e = Math.abs(P[2]) - h[2] + round;
      const u = Math.max(a, 0);
      const v = Math.max(b, 0);
      const w = Math.max(e, 0);
      return Math.sqrt(u * u + v * v + w * w) + Math.min(0, Math.max(a, b, e)) - round;
    },
  };
}

/**
 * A shape turned about an axis: `prof` lists [distance along it from `c`, radius]. `axis` 'y' runs down from `c` (a bell
 * hung by its crown), 'x' and 'z' run up them. With `wall` it is hollow from its far end, that thick.
 */
export function lathe(tag, c, prof, axis = 'y', { wall = 0, hard = true } = {}) {
  const end = prof[prof.length - 1][0];
  const at = (v) => {
    if (v <= prof[0][0]) return prof[0][1];
    for (let i = 1; i < prof.length; i++) if (v <= prof[i][0]) return prof[i - 1][1] + ((prof[i][1] - prof[i - 1][1]) * (v - prof[i - 1][0])) / (prof[i][0] - prof[i - 1][0]);
    return prof[prof.length - 1][1];
  };
  const along = (x, y, z) => (axis === 'y' ? c[1] - y : axis === 'x' ? x - c[0] : z - c[2]);
  return {
    tag,
    hard,
    d(x, y, z) {
      const v = along(x, y, z);
      const r = axis === 'y' ? Math.hypot(x - c[0], z - c[2]) : axis === 'x' ? Math.hypot(y - c[1], z - c[2]) : Math.hypot(x - c[0], y - c[1]);
      const R = at(v);
      let d = Math.max((r - R) * 0.86, prof[0][0] - v, v - end);
      if (wall) d = Math.max(d, Math.min(R - wall - r > 0 && v > wall * 2 ? R - wall - r : -1, v - wall * 2));
      return d;
    },
    along: (x, y, z) => (along(x, y, z) - prof[0][0]) / (end - prof[0][0]),
  };
}

/** A ring round the axis `axis` ('x', 'y' or 'z') through `c`: `R` across, `r` thick, `h` stretches it along the axis. */
export function hoop(tag, c, R, r, axis = 'y', o = OPTS) {
  const sq = o.sq ?? 1;
  const h = o.h ?? 1;
  return {
    tag,
    hard: o.hard ?? true,
    d(x, y, z) {
      const a = x - c[0];
      const b = y - c[1];
      const e = z - c[2];
      const u = axis === 'x' ? b : a;
      const v = (axis === 'z' ? b : e) / sq;
      const w = (axis === 'y' ? b : axis === 'z' ? e : a) / h;
      const o2 = Math.sqrt(u * u + v * v) - R;
      return Math.sqrt(o2 * o2 + w * w) - r;
    },
  };
}

/** Both sides of a pair: `make(side)` for the left (-1) and the right (1). */
export const both = (make) => [make(-1), make(1)].flat();

/* ------------------------------------------------------------ carving ------------------------------------------------------------ */

/**
 * Carves a part. `shapes` are the forms above, `paint(q)` the colour of a voxel near their skin (0 leaves it empty):
 *   q.x q.y q.z     units from the part's pivot          q.d    distance outside the skin (negative inside it)
 *   q.nx q.ny q.nz  which way the skin faces             q.tag  the shape it is on (q.shape the shape itself)
 *   q.crease        0 on open skin to 1 in a fold between two shapes
 * `blend` is how softly the shapes run into each other, `shell` how far outside the skin the painter may build,
 * `K` the voxels carved per unit, `core` the colour inside, `pivot` the point the finished part hangs from.
 */
export function carveForm({ K, box: [x0, x1, y0, y1, z0, z1], shapes, paint, blend = 1.2, shell = 0, core = 0x201814, pivot = [0, 0, 0] }) {
  const M = new VoxelModel(Math.ceil((x1 - x0) * K), Math.ceil((y1 - y0) * K), Math.ceil((z1 - z0) * K));
  const B = 3;
  const reach = ((B / K) * Math.sqrt(3)) / 2;
  const skin = 1.5 / K;
  let near = shapes;
  const hit = { d: 0, shape: null, gap: 0 };
  /** The distance to the blended body, the shape nearest, and how much nearer it is than the next. */
  const field = (x, y, z) => {
    let soft = 1e9;
    let best = 1e9;
    let next = 1e9;
    let shape = null;
    let hard = 1e9;
    for (let i = 0; i < near.length; i++) {
      const s = near[i];
      const d = s.d(x, y, z);
      if (d < best) {
        next = best;
        best = d;
        shape = s;
      } else if (d < next) next = d;
      if (s.hard) hard = Math.min(hard, d);
      else if (soft > 1e8) soft = d;
      else {
        const h = Math.max(0, blend - Math.abs(soft - d)) / blend;
        soft = Math.min(soft, d) - h * h * blend * 0.25;
      }
    }
    hit.d = Math.min(soft, hard);
    hit.shape = shape;
    hit.gap = next - best;
    return hit.d;
  };
  // Which way the skin faces is worked out only for the voxels whose painter asks.
  let fresh = false;
  const n = [0, 1, 0];
  const facing = () => {
    const { x, y, z, d } = q;
    const { shape, gap } = hit;
    n[0] = field(x + e, y, z) - d;
    n[1] = field(x, y + e, z) - d;
    n[2] = field(x, y, z + e) - d;
    hit.shape = shape;
    hit.gap = gap;
    const l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
    n[0] /= l;
    n[1] /= l;
    n[2] /= l;
    fresh = true;
    return n;
  };
  const q = {
    x: 0, y: 0, z: 0, d: 0, tag: '', shape: null, crease: 0, W: 0,
    get nx() { return (fresh ? n : facing())[0]; },
    get ny() { return (fresh ? n : facing())[1]; },
    get nz() { return (fresh ? n : facing())[2]; },
  };
  const e = 0.35;
  for (let bz = 0; bz < M.sz; bz += B) for (let by = 0; by < M.sy; by += B) for (let bx = 0; bx < M.sx; bx += B) {
    const cx = x0 + (bx + B / 2) / K;
    const cy = y0 + (by + B / 2) / K;
    const cz = z0 + (bz + B / 2) / K;
    near = shapes;
    const mid = field(cx, cy, cz);
    if (mid > shell + reach * 1.7 + 0.5) continue;
    const solid = mid < -(reach * 1.7 + skin);
    if (!solid) near = shapes.filter((s) => s.d(cx, cy, cz) < Math.max(mid, 0) + shell + reach * 2.4 + blend);
    for (let z = bz; z < Math.min(M.sz, bz + B); z++) for (let y = by; y < Math.min(M.sy, by + B); y++) for (let x = bx; x < Math.min(M.sx, bx + B); x++) {
      if (solid) {
        M.set(x, y, z, core);
        continue;
      }
      const ux = x0 + (x + 0.5) / K;
      const uy = y0 + (y + 0.5) / K;
      const uz = z0 + (z + 0.5) / K;
      const d = field(ux, uy, uz);
      if (d > shell) continue;
      if (d < -skin) {
        M.set(x, y, z, core);
        continue;
      }
      q.x = ux;
      q.y = uy;
      q.z = uz;
      q.d = d;
      q.shape = hit.shape;
      q.tag = hit.shape.tag;
      q.crease = 1 - clamp01(hit.gap / 1.3);
      fresh = false;
      const c = paint(q);
      if (c) M.set(x, y, z, c & 0xffffff, (c & GLOW) !== 0);
    }
  }
  return { M, ox: (pivot[0] - x0) * K, oy: (pivot[1] - y0) * K, oz: (pivot[2] - z0) * K, res: K, flat: true };
}

/**
 * How brightly painted a bit of surface is, 0 to 1: lit from above and a little from the front, dark in the folds,
 * with broad soft blotches so no two muscles are quite the same tone.
 */
export const shine = (q, { base = 0.52, top = 0.24, front = 0.06, fold = 0.34, mottle = 0.22, size = 3.4, seed = 0 } = OPTS) => base + q.ny * top + q.nz * front - q.crease * fold + (vnoise(q.x / size, q.y / size, q.z / size, seed) - 0.5) * mottle;

/* ------------------------------------------------------------ plates ------------------------------------------------------------ */

/**
 * Broken plates over a surface: which plate a point belongs to, and how far it is from the crack round it.
 * `size` is a plate's breadth; `sy` stretches the plates along the limb.
 */
export function plates(size, seed, sy = 1) {
  const cache = new Map();
  const at = (i, j, k) => {
    const key = (i + 64) * 16384 + (j + 64) * 128 + (k + 64);
    let p = cache.get(key);
    if (!p) cache.set(key, (p = [i + 0.12 + hash3(i, j, k, seed) * 0.76, j + 0.12 + hash3(i, j, k, seed + 1) * 0.76, k + 0.12 + hash3(i, j, k, seed + 2) * 0.76, hash3(i, j, k, seed + 3)]));
    return p;
  };
  const out = { edge: 0, id: 0 };
  return (x, y, z) => {
    const px = x / size;
    const py = y / (size * sy);
    const pz = z / size;
    const [I, J, L] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    let d1 = 1e9;
    let d2 = 1e9;
    let id = 0;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = at(I + i, J + j, L + k);
      const d = (px - c[0]) ** 2 + (py - c[1]) ** 2 + (pz - c[2]) ** 2;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = c[3];
      } else if (d < d2) d2 = d;
    }
    out.edge = (Math.sqrt(d2) - Math.sqrt(d1)) * size * 0.5;
    out.id = id;
    return out;
  };
}
