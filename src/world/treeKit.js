import { VoxelModel, hash3, jitter, mix, shade, clamp } from '../engine/voxel.js';
import { Sprout } from './plantKit.js';

/**
 * Shared building blocks for the world's trees: a trunk that tapers and bends, boughs that fork off it,
 * roots, bark with furrows in it, leaf masses hung on the boughs and the whorled tiers of a conifer.
 *
 * Everything here is laid out in world units on a `layer`: a voxel grid with a size and an origin, so a
 * tree can keep a fine grid for its trunk and a coarse one for its crown and still line the two up.
 * Nothing here is random: every choice comes from a seed through `hash3` or the caller's seeded RNG, so
 * each player builds the same tree.
 */

const flo = Math.floor;
/** The mark a voxel that gives light carries (see voxel.js). */
const GLOW = 1 << 25;

/** A voxel grid covering [x0,x1] x [y0,y1] x [z0,z1] world units at `size` units a voxel. */
export function layer(size, x0, x1, y0, y1, z0, z1) {
  const n = (a, b) => Math.max(1, Math.ceil((b - a) / size - 1e-6));
  return { m: new VoxelModel(n(x0, x1), n(y0, y1), n(z0, z1)), s: size, ox: -x0 / size, oy: -y0 / size, oz: -z0 / size };
}

/** The `bundle()` entry for a layer. */
export const entry = (L) => [L.m, L.s, L.ox, L.oy, L.oz];

/** World position of the middle of a voxel. */
export const wx = (L, x) => (x + 0.5 - L.ox) * L.s;
export const wy = (L, y) => (y + 0.5 - L.oy) * L.s;
export const wz = (L, z) => (z + 0.5 - L.oz) * L.s;
/** Voxel holding a world position. */
export const vx = (L, x) => flo(x / L.s + L.ox);
export const vy = (L, y) => flo(y / L.s + L.oy);
export const vz = (L, z) => flo(z / L.s + L.oz);

export function put(L, x, y, z, color, glow = false) {
  L.m.set(vx(L, x), vy(L, y), vz(L, z), color, glow);
}

/** Points along a quadratic curve from `a` through the pull of `b` to `c`. */
export function curve(a, b, c, n = 8) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]);
  }
  return pts;
}

/** The point a fraction `t` of the way along a polyline, by length. */
export function along(pts, t) {
  let total = 0;
  const lens = [];
  for (let i = 1; i < pts.length; i++) {
    lens.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    total += lens[i - 1];
  }
  let want = clamp(t, 0, 1) * total;
  for (let i = 0; i < lens.length; i++) {
    if (want <= lens[i] || i === lens.length - 1) {
      const k = lens[i] > 0 ? Math.min(1, want / lens[i]) : 0;
      return [0, 1, 2].map((a) => pts[i][a] + (pts[i + 1][a] - pts[i][a]) * k);
    }
    want -= lens[i];
  }
  return pts[pts.length - 1].slice();
}

/**
 * A round limb along a polyline. `rad(t)` is its radius in world units (a limb thinner than a voxel is
 * one voxel thick), `col(x, y, z, t, dx, dz)` colours a voxel `dx, dz` out from the limb's axis.
 * `flute` ribs the limb: `{ n, depth, twist, fade }` swells and pinches the radius round the axis, for
 * buttressed and fluted trunks; `fade` is the height over which the ribbing dies away (0 keeps it),
 * `curve` how fast, and `pow` turns the ribs into thin fins.
 */
export function tube(L, pts, rad, col, { glow = false, flute = null, t0 = 0, t1 = 1 } = {}) {
  const s = L.s;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  if (total <= 0) return;
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const steps = Math.max(1, Math.ceil(len / (s * 0.45)));
    for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
      const f = k / steps;
      const t = (run + len * f) / total;
      if (t < t0 || t > t1) continue;
      const px = a[0] + (b[0] - a[0]) * f;
      const py = a[1] + (b[1] - a[1]) * f;
      const pz = a[2] + (b[2] - a[2]) * f;
      const r = typeof rad === 'function' ? rad(t) : rad;
      if (r <= s * 0.56) {
        const x = vx(L, px);
        const y = vy(L, py);
        const z = vz(L, pz);
        const c = typeof col === 'function' ? col(x, y, z, t, 0, 0) : col;
        if (c !== null && c !== undefined) L.m.set(x, y, z, c, glow);
        continue;
      }
      const rr = flute ? r * (1 + flute.depth) : r;
      const x0 = vx(L, px - rr);
      const x1 = vx(L, px + rr);
      const y0 = vy(L, py - r);
      const y1 = vy(L, py + r);
      const z0 = vz(L, pz - rr);
      const z1 = vz(L, pz + rr);
      for (let z = z0; z <= z1; z++)
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const dx = wx(L, x) - px;
            const dy = wy(L, y) - py;
            const dz = wz(L, z) - pz;
            let lim = r;
            if (flute) {
              const yy = wy(L, y);
              const fade = flute.fade ? clamp(1 - yy / flute.fade, 0, 1) ** (flute.curve || 1) : 1;
              const wave = Math.cos(flute.n * Math.atan2(dz, dx) + (flute.twist || 0) * yy + (flute.phase || 0));
              // `pow` sharpens the ribs into separate fins: the buttresses of a rainforest giant.
              lim = r * (1 + flute.depth * fade * (flute.pow ? Math.max(0, wave) ** flute.pow : wave));
            }
            if (dx * dx + dy * dy + dz * dz > lim * lim) continue;
            const c = typeof col === 'function' ? col(x, y, z, t, dx, dz) : col;
            if (c !== null && c !== undefined) L.m.set(x, y, z, c, glow);
          }
    }
    run += len;
  }
}

/**
 * Bark. Furrows run up the trunk in broken vertical lines, with paler ridges between them, broad
 * blotches of weathering, and a darker, damper foot. `o`: `base`, `dark` (furrow), `light` (ridge),
 * `seed`, `run` (voxels a furrow runs before it breaks), `furrow` (how much of the bark is furrow),
 * `foot` (height in voxels of the damp foot), and `mark(c, x, y, z)` for a species' own marks.
 */
export function barkOf(o) {
  const seed = o.seed || 1;
  const run = o.run || 7;
  const furrow = o.furrow ?? 0.34;
  const dark = o.dark ?? shade(o.base, 0.74);
  const light = o.light ?? shade(o.base, 1.14);
  const foot = o.foot ?? 5;
  return (x, y, z) => {
    const phase = flo(hash3(x, 0, z, seed + 11) * run);
    const seg = flo((y + phase) / run);
    const h = hash3(x, seg, z, seed + 12);
    let c = h < furrow ? dark : h > 0.86 ? light : o.base;
    c = shade(c, 0.93 + hash3(x >> 2, y >> 2, z >> 2, seed + 13) * 0.14);
    if (y < foot) c = shade(c, 0.82 + (y / foot) * 0.18);
    if (o.mark) c = o.mark(c, x, y, z);
    return jitter(c, 0.045, hash3(x, y, z, seed + 14));
  };
}

/**
 * Surface roots: `n` of them snaking out from the foot of a trunk of radius `r` to `reach` world units
 * from its middle, sinking into the ground as they go. Returns the angles used.
 */
export function roots(L, rng, { n = 5, r, reach, rise = 0.3, col, cx = 0, cz = 0, a0 = null, thick = 0.5, glow = false }) {
  const start = a0 ?? rng.range(0, Math.PI * 2);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const len = reach * rng.range(0.8, 1.1);
    const bend = rng.range(-0.4, 0.4);
    const p0 = [cx + Math.cos(a) * r * 0.45, rise * rng.range(0.85, 1.2), cz + Math.sin(a) * r * 0.45];
    const p1 = [cx + Math.cos(a + bend * 0.5) * (r + (len - r) * 0.45), rise * 0.5, cz + Math.sin(a + bend * 0.5) * (r + (len - r) * 0.45)];
    const p2 = [cx + Math.cos(a + bend) * len, L.s * 0.3, cz + Math.sin(a + bend) * len];
    tube(L, curve(p0, p1, p2, 6), (t) => Math.max(L.s * 0.5, r * thick * (1 - t * 0.75)), col, { glow });
    out.push(a);
  }
  return out;
}

/**
 * One mass of leaves: an ellipsoid with a flattened underside and a lumpy edge (lumps two voxels
 * across, so it reads as clusters of leaf, not as static). `col(x, y, z, v, d)` gets `v` from -1 at the
 * underside to 1 at the top of this mass, and `d` from 0 at its heart to 1 at its skin.
 */
export function leafMass(L, cx, cy, cz, rx, ry, rz, col, seed, { noise = 0.34, under = 0.62, glow = false } = {}) {
  const s = L.s;
  const x0 = vx(L, cx - rx) - 1;
  const x1 = vx(L, cx + rx) + 1;
  const y0 = vy(L, cy - ry * under) - 1;
  const y1 = vy(L, cy + ry) + 1;
  const z0 = vz(L, cz - rz) - 1;
  const z1 = vz(L, cz + rz) + 1;
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = (wx(L, x) - cx) / rx;
        const yy = wy(L, y) - cy;
        const dy = yy / (yy < 0 ? ry * under : ry);
        const dz = (wz(L, z) - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        const lump = (hash3(x >> 1, y >> 1, z >> 1, seed) - 0.5) * noise + (hash3(x, y, z, seed + 1) - 0.5) * noise * 0.45;
        if (d > 1 + lump) continue;
        const c = typeof col === 'function' ? col(x, y, z, clamp(yy / ry, -1, 1), Math.min(1, d)) : col;
        if (c !== null && c !== undefined) L.m.set(x, y, z, c, glow);
      }
  void s;
}

/** True when a voxel shows: it is filled and at least one of its six neighbours is not. */
export function exposed(m, x, y, z) {
  return m.has(x, y, z) && !(m.has(x + 1, y, z) && m.has(x - 1, y, z) && m.has(x, y + 1, z) && m.has(x, y - 1, z) && m.has(x, y, z + 1) && m.has(x, y, z - 1));
}

/** Re-colour (or light) some of the voxels that show. `pick(x, y, z, v)` returns a colour or null. */
export function dress(L, pick, glow = false) {
  const m = L.m;
  const jobs = [];
  for (let z = 0; z < m.sz; z++)
    for (let y = 0; y < m.sy; y++)
      for (let x = 0; x < m.sx; x++) {
        const v = m.get(x, y, z);
        if (!v || !exposed(m, x, y, z)) continue;
        const c = pick(x, y, z, v);
        if (c !== null && c !== undefined) jobs.push([x, y, z, c]);
      }
  for (const [x, y, z, c] of jobs) m.set(x, y, z, c, glow);
}

/** Lay `col(x, y, z)` on the voxels open to the sky where `where(x, y, z)` says so: snow, moss, ash. */
export function cap(L, col, where, { raise = false } = {}) {
  const m = L.m;
  const jobs = [];
  for (let z = 0; z < m.sz; z++)
    for (let x = 0; x < m.sx; x++)
      for (let y = m.sy - 1; y >= 0; y--) {
        if (!m.has(x, y, z) || m.has(x, y + 1, z)) continue;
        if (where(x, y, z)) jobs.push([x, raise ? y + 1 : y, z]);
      }
  for (const [x, y, z] of jobs) m.set(x, y, z, col(x, y, z));
}

/**
 * The boughs of a conifer: whorled tiers that leave the trunk high and droop to their tips, each tier
 * a star of separate boughs with gaps between them, so the trunk and the dark heart of the tree show
 * between the tiers. `tiers` is a list of `{ y, r, droop }` in world units; `col(x, y, z, k, e, top)`
 * colours a voxel of tier `k`, `e` running 0 at the trunk to 1 at the bough tips, `top` true on the
 * upper face of a bough.
 */
export function whorls(L, tiers, col, { cx = 0, cz = 0, seed = 1, lobes = 6, notch = 0.4, thick = 1.25, rag = 0.7 } = {}) {
  const s = L.s;
  const m = L.m;
  tiers.forEach((T, k) => {
    const n = lobes + ((k + seed) % 2);
    const phase = hash3(k, seed, 3, 77) * Math.PI * 2;
    const y0 = vy(L, T.y - T.droop - s * 2);
    const y1 = vy(L, T.y + s);
    const x0 = vx(L, cx - T.r - s);
    const x1 = vx(L, cx + T.r + s);
    const z0 = vz(L, cz - T.r - s);
    const z1 = vz(L, cz + T.r + s);
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const dx = wx(L, x) - cx;
        const dz = wz(L, z) - cz;
        const d = Math.hypot(dx, dz);
        const ang = Math.atan2(dz, dx);
        // Each bough of the whorl is its own length, so no two tiers make the same star.
        const lobe = 0.5 + 0.5 * Math.cos(n * (ang - phase));
        const which = flo(((ang - phase) / (Math.PI * 2)) * n + 0.5 + n * 4) % n;
        const reach = T.r * (1 - notch + notch * lobe ** 0.7) * (0.86 + 0.2 * hash3(which, k, seed, 78)) + (hash3(x, k, z, seed + 79) - 0.5) * s * rag;
        if (d > reach) continue;
        const e = d / Math.max(reach, 1e-3);
        const top = T.y - T.droop * (d / T.r) ** 1.5;
        const th = s * (thick + (1 - e) * 0.7);
        for (let y = y0; y <= y1; y++) {
          const yy = wy(L, y);
          if (yy > top + s * 0.5 || yy < top + s * 0.5 - th) continue;
          const c = col(x, y, z, k, e, yy > top - s * 0.5);
          if (c !== null && c !== undefined) m.set(x, y, z, c);
        }
      }
  });
}

/**
 * Leaves that stand out of a crown, so its edge is leaves and not cubes. Each lies on one of `masses` where it meets the
 * air, takes the colour of the voxel it grows from (or `color`) and lifts it a little toward the sun, and hangs over the way leaves do.
 * `per` is how many leaves to a square world unit of crown, `len` and `w` their size, `droop` how far they bow over.
 * `keep(color)` refuses a voxel (snow, a light). A leaf costs four triangles, and needs no underside: the crown is behind it.
 */
export function leafSprays(L, masses, { seed = 1, per = 6, len = 0.4, w = 0.23, droop = 1.25, bright = 1.1, keep = null, tip = 0.55, low = -0.55, color = null, out = new Sprout() } = {}) {
  const s = L.s;
  const m = L.m;
  const list = masses.filter((M) => !M.core);
  out.fine = true;
  list.forEach((M, i) => {
    const n = Math.round(per * M.rx * (M.rx + M.ry) * 3.2);
    for (let k = 0; k < n; k++) {
      const h1 = hash3(k, i, seed, 91);
      const h2 = hash3(k, i, seed, 92);
      const a = k * 2.399963 + h1 * 0.5 + i;
      const v = 1 - ((k + 0.5) / n) * (1 - low);
      const q = Math.sqrt(Math.max(0, 1 - v * v));
      const ry = v < 0 ? M.ry * 0.62 : M.ry;
      const dir = [Math.cos(a) * q, v, Math.sin(a) * q];
      // Walk in from outside the mass to the first voxel of it.
      let hit = 0;
      let p = null;
      for (let f = 1.16; f > 0.62; f -= 0.06) {
        p = [M.c[0] + dir[0] * M.rx * f, M.c[1] + dir[1] * ry * f, M.c[2] + dir[2] * M.rx * f];
        if (list.some((O) => O !== M && ((p[0] - O.c[0]) / O.rx) ** 2 + ((p[1] - O.c[1]) / O.ry) ** 2 + ((p[2] - O.c[2]) / O.rx) ** 2 < 0.8)) break;
        hit = m.get(vx(L, p[0]), vy(L, p[1]), vz(L, p[2]));
        if (hit) break;
      }
      if (!hit || hit & GLOW || (keep && !keep(hit & 0xffffff))) continue;
      const c = color ?? shade(hit & 0xffffff, bright * (0.93 + h2 * 0.16));
      const up = v > 0 ? 0.3 + v * 0.32 : 0.3 + v * 0.6;
      const l = len * (0.8 + h2 * 0.45);
      const ww = w * (0.85 + h1 * 0.35);
// A sprig: three leaves from one twig, the middle one longest.
      for (let q = -1; q <= 1; q++) {
        out.leaf({
          at: [p[0] - dir[0] * s * 0.3, p[1], p[2] - dir[2] * s * 0.3], yaw: a + (h1 - 0.5) * 1.3 + q * 0.85, up: up + (q ? 0.12 - h1 * 0.4 : 0.1), down: up - droop, len: l * (q ? 0.78 : 1),
          w: [ww * tip, ww], roll: (h2 - 0.5) * 0.7 + q * 0.35, color: shade(c, q ? 0.94 + h2 * 0.06 : 1.05), point: true,
        });
      }
    }
  });
  out.fine = false;
  return out;
}

/**
 * Leafy strands let down from the underside of a crown: a willow's curtain, moss, tendrils. Each is a thin stem that hangs
 * a little crooked with leaves down both sides of it, facing out from the tree. `len(d)` gives its length in world units
 * from how far out (0..1) it hangs, `col(t, h)` its colour from root to tip. `end(h, S, x, y, z)` may finish the tip.
 */
export function strands(L, rng, { count, rMin = 0, rMax, yMin, len, col, end = null, cx = 0, cz = 0, w = 0.07, leaf = 0.17, step = 0.2, out = new Sprout() } = {}) {
  const m = L.m;
  const used = [];
  let placed = 0;
  for (let tries = 0; tries < count * 14 && placed < count; tries++) {
    const a = rng.range(0, Math.PI * 2);
    const d = Math.sqrt(rng.next());
    const h = rng.next();
    const bend = rng.range(-0.05, 0.05);
    const want = len(d);
    const r = rMin + (rMax - rMin) * d;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < L.s * 0.95)) continue;
    const gx = vx(L, x);
    const gz = vz(L, z);
    let y = 0;
    while (y < m.sy && !m.has(gx, y, gz)) y++;
    if (y >= m.sy || y < 1) continue;
    let py = (y - L.oy) * L.s + L.s * 0.3;
    const real = Math.min(want, py - yMin);
    if (real < step * 1.2) continue;
    used.push([x, z]);
    placed++;
    const n = Math.max(2, Math.round(real / step));
    const dy = real / n;
    let px = x;
    let pz = z;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const c = col(t, h, a);
      const off = Math.sin(t * 5 + h * 6) * bend;
      const nx = x + Math.cos(a) * (0.06 * t + off) - Math.sin(a) * off;
      const nz = z + Math.sin(a) * (0.06 * t + off) + Math.cos(a) * off;
      const side = [-Math.sin(a), 0, Math.cos(a)];
      const face = [Math.cos(a), 0.35, Math.sin(a)];
      const q = (sx, sy, sz, ex, ey, ez, wide, tone) => {
        const hw = wide / 2;
        const A = [sx - side[0] * hw, sy, sz - side[2] * hw];
        const B = [sx + side[0] * hw, sy, sz + side[2] * hw];
        const C = [ex + side[0] * hw * 0.8, ey, ez + side[2] * hw * 0.8];
        const D = [ex - side[0] * hw * 0.8, ey, ez - side[2] * hw * 0.8];
        out.quad(A, B, C, D, face, c, [tone * 0.92, tone * 0.92, tone, tone]);
        out.quad(A, D, C, B, [-face[0], 0.35, -face[2]], c, [tone * 0.7, tone * 0.72, tone * 0.72, tone * 0.7]);
      };
      q(px, py, pz, nx, py - dy, nz, w, 0.9);
      const lw = leaf * (0.75 + 0.35 * Math.sin(Math.PI * Math.min(1, t + 0.15)));
      const sg = (k + (h > 0.5 ? 1 : 0)) % 2 ? 1 : -1;
      const ly = py - dy * 0.25;
      q(px + side[0] * sg * lw * 0.5, ly, pz + side[2] * sg * lw * 0.5, nx + side[0] * sg * lw * 0.62, ly - dy * 0.95, nz + side[2] * sg * lw * 0.62, lw * 0.72, 1.08);
      px = nx;
      pz = nz;
      py -= dy;
    }
    if (end) end(h, px, py, pz, a);
  }
  return out;
}

/**
 * Needles at the ends of a conifer's boughs (see `whorls`, whose arguments these are): each bough draws out to a point
 * with a smaller spray to either side, in the colour of the voxel it grows from.
 */
export function boughTips(L, tiers, { cx = 0, cz = 0, seed = 1, lobes = 6, len = 0.4, w = 0.26, bright = 1.12, min = 0.3, out = new Sprout() } = {}) {
  out.fine = true;
  tiers.forEach((T, k) => {
    if (T.r < min) return;
    const n = lobes + ((k + seed) % 2);
    const phase = hash3(k, seed, 3, 77) * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * Math.PI * 2;
      const which = (i + n * 4) % n;
      const r = T.r * (0.86 + 0.2 * hash3(which, k, seed, 78));
      for (const [f, da, size] of [[1, 0, 1], [0.8, 0.34, 0.72], [0.8, -0.34, 0.72]]) {
        let hit = 0;
        let d = r * f + L.s * 0.6;
        let y = 0;
        for (; d > r * f * 0.6 && !hit; d -= L.s * 0.5) {
          y = T.y - T.droop * (d / T.r) ** 1.5;
          for (const dy of [0, -L.s, L.s]) {
            hit = L.m.get(vx(L, cx + Math.cos(a + da) * d), vy(L, y + dy), vz(L, cz + Math.sin(a + da) * d));
            if (hit) break;
          }
        }
        if (!hit || hit & GLOW) continue;
        const h = hash3(i, k, seed, 93 + da * 10);
        const c = shade(hit & 0xffffff, bright * (0.94 + h * 0.12));
        const slope = -Math.atan((1.5 * T.droop) / T.r) * 0.8;
        const l = len * size * (0.85 + h * 0.3) * Math.min(1.25, 0.6 + T.r * 0.45);
        out.leaf({ at: [cx + Math.cos(a + da) * (d - L.s * 0.1), y + L.s * 0.28, cz + Math.sin(a + da) * (d - L.s * 0.1)], yaw: a + da * 1.9, up: slope + 0.16, down: slope - 0.3, len: l, w: [w * size * 0.7, w * size * 1.05, w * size * 0.7], color: (t) => shade(c, 0.94 + t * 0.14), point: true });
      }
    }
  });
  out.fine = false;
  // The leader: the year's new growth, standing out of the top.
  const T = tiers[tiers.length - 1];
  const top = L.m.sy - 1;
  const tc = L.m.get(vx(L, cx), Math.min(top, vy(L, T.y)), vz(L, cz)) & 0xffffff;
  if (tc) out.prism([cx, T.y, cz], [0, 1, 0], len * 1.15, L.s * 0.36, shade(tc, 1.05), { sides: 4, turn: 0.785, foot: 0.9 });
  return out;
}

/**
 * The fine end of a bare tree's branching: from each of `ends` (see `snag`) a few twigs that fork as they climb. `bud(p, k)`
 * may finish a twig's point.
 */
export function twigs(ends, rng, { len = 0.62, r = 0.035, color, n = 3, fork = true, bud = null, out = new Sprout() } = {}) {
  out.fine = true;
  ends.forEach((E, i) => {
    for (let k = 0; k < n; k++) {
      const a = E.a + (k - (n - 1) / 2) * 1.0 + rng.range(-0.25, 0.25);
      const up = E.up * rng.range(0.55, 1.15);
      const l = len * rng.range(0.7, 1.15) * (k === (n - 1) >> 1 ? 1.15 : 0.85);
      const c = shade(color, 0.92 + ((i + k) % 3) * 0.08);
      const root = [E.p[0] - Math.cos(E.a) * 0.03, E.p[1] - 0.05, E.p[2] - Math.sin(E.a) * 0.03];
      const tip = out.prism(root, [Math.cos(a), up, Math.sin(a)], l, r, c, { sides: 4, shoulder: 0.45, neck: 0.7, tip: c, foot: 0.85 });
      if (bud) bud(tip, i * n + k);
      if (!fork) continue;
      const q = [0, 1, 2].map((j) => root[j] + (tip[j] - root[j]) * 0.48);
      const b = a + (k % 2 ? 0.85 : -0.85);
      const t2 = out.prism(q, [Math.cos(b), up * 1.1, Math.sin(b)], l * 0.5, r * 0.62, c, { sides: 3, shoulder: 0.3, tip: c, foot: 0.9 });
      if (bud) bud(t2, i * n + k + 100);
    }
  });
  out.fine = false;
  return out;
}

/** Icicles let down from the underside of a crown: `count` of them between `rMin` and `rMax` out, in small runs of different lengths. */
export function icicles(L, rng, { count, rMin, rMax, len = [0.18, 0.5], color = 0xcdeeff, out = new Sprout() }) {
  let placed = 0;
  for (let t = 0; t < count * 8 && placed < count; t++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rMin + (rMax - rMin) * Math.sqrt(rng.next());
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const gx = vx(L, x);
    const gz = vz(L, z);
    let y = 0;
    while (y < L.m.sy && !L.m.has(gx, y, gz)) y++;
    if (y >= L.m.sy) continue;
    placed++;
    const y0 = (y - L.oy) * L.s + 0.02;
    for (let k = 0; k < 3; k++) {
      const d = (k - 1) * 0.075;
      out.prism([x - Math.sin(a) * d, y0, z + Math.cos(a) * d], [0, -1, 0], rng.range(len[0], len[1]) * (k === 1 ? 1 : 0.6), 0.035, color, { sides: 4, turn: a + k, shoulder: 0.15, neck: 0.9, tip: 0xffffff, foot: 0.86 });
    }
  }
  return out;
}

/** A light-to-dark value for a leaf voxel: `v` is where it sits in its own mass (-1..1), `g` in the whole crown (0..1). */
export const leafLight = (v, g, local = 0.55) => clamp((v * 0.5 + 0.5) * local + g * (1 - local), 0, 1);

export { mix, shade, jitter, hash3, clamp };

/* ------------------------------------------------------------------ */
/* A broadleaf tree                                                    */
/* ------------------------------------------------------------------ */

/** A crown that spreads: boughs fan out low and wide, a second ring climbs inside them. */
export function spreadPlan(rng, n = 5, { low = 0.3, high = 0.62, reach = 0.66, size = 0.44 } = {}) {
  const a0 = rng.range(0, Math.PI * 2);
  const plan = [];
  for (let i = 0; i < n; i++) {
    const lower = i % 2 === 0;
    plan.push({
      a: a0 + (i / n) * Math.PI * 2 + rng.range(-0.22, 0.22),
      from: lower ? rng.range(0.74, 0.86) : rng.range(0.9, 1.02),
      reach: (lower ? reach : reach * 0.66) * rng.range(0.9, 1.1),
      at: (lower ? low : high) * rng.range(0.85, 1.15),
      size: size * (lower ? 1 : 0.92) * rng.range(0.9, 1.1),
    });
  }
  return plan;
}

/** A crown that climbs: short boughs spiral up a leader, each with its own small mass. */
export function columnPlan(rng, n = 7, { reach = 0.6, size = 0.36, lo = 0.08, hi = 0.8 } = {}) {
  const a0 = rng.range(0, Math.PI * 2);
  const plan = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    plan.push({
      a: a0 + i * 2.4 + rng.range(-0.3, 0.3),
      from: null,
      reach: reach * (1 - f * 0.55) * rng.range(0.85, 1.1),
      at: lo + (hi - lo) * f,
      size: size * (1 - f * 0.3) * rng.range(0.9, 1.1),
    });
  }
  return plan;
}

/**
 * A whole broadleaf tree: a trunk with a flared foot and surface roots, a leader, boughs that leave the
 * trunk and carry a mass of leaves each, and a crown top. Returns its two layers (`T` fine: trunk,
 * roots and the foot of each bough; `F` coarse: the limbs inside the crown and the leaves) and where
 * things ended up (`fork`, `top`, `tips`, `masses`, `stemAt`), for a species to hang its own detail on.
 *
 * `o`: `H` height, `trunkH` where the crown's limbs start, `trunkR` radius at the ground, `crownR`,
 * `crownY` bottom of the crown, `lean`, `plan` (see spreadPlan), `bark(x, y, z)`, `limb(x, y, z)`,
 * `leaf(x, y, z, v, d, g, i)`, `flat` (how squat each mass is), `topR`, `heart`, `rootN`, `rootReach`.
 */
export function broadleaf(rng, o) {
  const { H, trunkH: th, trunkR: tr, crownR: R } = o;
  const cy0 = o.crownY ?? th;
  const ch = H - cy0;
  const fine = o.fine ?? 0.125;
  const cs = o.coarse ?? 0.25;
  const flat = o.flat ?? 0.62;
  const fh = o.fineHalf ?? Math.max(tr * 2.2 + 0.3, 0.75);
  const T = layer(fine, -fh, fh, 0, o.leaderR ? H : th + (o.fineUp ?? 0.5), -fh, fh);
  const pad = cs * 2;
  const fy0 = flo((cy0 - (o.hang ?? 0.6)) / cs) * cs;
  const F = layer(cs, -R - pad, R + pad, fy0, H + cs, -R - pad, R + pad);

  const la = rng.range(0, Math.PI * 2);
  const ln = (o.lean ?? 0.2) * rng.range(0.45, 1);
  const fork = [Math.cos(la) * ln, th, Math.sin(la) * ln];
  const kink = rng.range(-0.6, 0.6) * ln;
  const trunkPts = curve([0, 0, 0], [Math.cos(la + 1.7) * kink, th * 0.5, Math.sin(la + 1.7) * kink], fork, 8);
  const topRy = R * (o.topR ?? 0.55) * flat * 1.1;
  const top = [fork[0] * 0.5, H - topRy, fork[2] * 0.5];
  const stem = trunkPts.concat(curve(fork, [fork[0] * 1.2, (th + top[1]) / 2, fork[2] * 1.2], top, 4).slice(1));
  const stemAt = (y) => {
    for (let i = 1; i < stem.length; i++) {
      if (y <= stem[i][1] || i === stem.length - 1) {
        const a = stem[i - 1];
        const b = stem[i];
        const k = clamp((y - a[1]) / Math.max(1e-6, b[1] - a[1]), 0, 1);
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      }
    }
    return stem[stem.length - 1].slice();
  };

  const flare = o.flare ?? 0.4;
  const taper = o.taper ?? 0.3;
  tube(T, trunkPts, o.trunkRad ?? ((t) => tr * (1 - taper * t) + (Math.max(0, 0.14 - t) / 0.14) * tr * flare), o.bark, { flute: o.flute });
  if (o.rootN !== 0) roots(T, rng, { n: o.rootN ?? 5, r: o.rootR ?? tr, reach: o.rootReach ?? tr * 2.1, rise: o.rootRise ?? tr * 1.1, col: o.rootCol ?? o.bark, glow: !!o.rootGlow });
  const limbCol = o.limb ?? o.bark;
  // The leader, inside the crown.
  const leader = curve(fork, [fork[0] * 1.2, (th + top[1]) / 2, fork[2] * 1.2], top, 4);
  if (o.leaderR) tube(T, leader, (t) => Math.max(fine * 0.5, tr * (1 - taper) * (1 - t) + o.leaderR * t), o.bark);
  else {
    tube(F, leader, cs * 0.5, limbCol);
    tube(T, [stemAt(th - fine), stemAt(th + 0.6)], (t) => tr * (1 - taper) * (1 - t * 0.4), o.bark);
  }

  const tips = [];
  const masses = [];
  if (o.heart !== false) masses.push({ c: [fork[0], cy0 + ch * 0.45, fork[2]], rx: R * (o.heartR ?? 0.5), ry: ch * 0.36, i: -1, core: true });
  const plan = o.plan;
  plan.forEach((b, i) => {
    const tipY = cy0 + ch * b.at;
    const y0 = b.from == null ? Math.max(th * 0.85, tipY - R * b.reach * 0.55) : Math.min(th * b.from, tipY - 0.1);
    const p0 = stemAt(y0);
    const reach = R * b.reach;
    const tip = [p0[0] * 0.6 + Math.cos(b.a) * reach, tipY, p0[2] * 0.6 + Math.sin(b.a) * reach];
    const mid = [p0[0] + (tip[0] - p0[0]) * 0.55, y0 + (tipY - y0) * (b.arch ?? 0.35), p0[2] + (tip[2] - p0[2]) * 0.55];
    const pts = curve(p0, mid, tip, 7);
    const br = tr * (o.boughR ?? 0.48);
    tube(T, pts, (t) => Math.max(fine * 0.5, br * (1 - t * 0.9)), o.bark, { t1: 0.6 });
    tube(F, pts, cs * 0.5, limbCol, { t0: 0.22 });
    const rx = R * b.size;
    tips.push({ tip, pts, a: b.a, rx });
    if (b.size > 0) masses.push({ c: [tip[0], tipY + rx * flat * 0.25, tip[2]], rx, ry: rx * (b.flat ?? flat), i });
    // A twig forking off the bough carries a smaller mass above and beside it.
    if (b.fork !== false && o.forks !== false && b.size > 0) {
      const side = i % 2 ? 1 : -1;
      const q = along(pts, 0.6);
      const fr = rx * 0.72;
      const ft = [q[0] + Math.cos(b.a + side * 1.25) * reach * 0.36, Math.min(H - fr * flat, q[1] + ch * 0.26), q[2] + Math.sin(b.a + side * 1.25) * reach * 0.36];
      tube(F, [q, ft], cs * 0.5, limbCol);
      masses.push({ c: [ft[0], ft[1] + fr * flat * 0.2, ft[2]], rx: fr, ry: fr * flat, i: i + 20 });
    }
  });
  const tr2 = R * (o.topR ?? 0.55);
  if (o.topR !== 0) masses.push({ c: [top[0], top[1], top[2]], rx: tr2, ry: topRy, i: 99 });
  masses.sort((a, b) => (a.core ? -1 : b.core ? 1 : a.c[1] - b.c[1]));
  for (const M of masses) {
    leafMass(F, M.c[0], M.c[1], M.c[2], M.rx, M.ry, M.rx, (x, y, z, v, d) => o.leaf(x, y, z, M.core ? Math.min(v, -0.2) : v, d, clamp((wy(F, y) - cy0) / ch, 0, 1), M.i), (o.seed || 1) + M.i * 7 + 31, { noise: o.noise ?? 0.34, under: o.under ?? 0.62 });
  }
  return { T, F, fork, top, tips, masses, stemAt, trunkPts, cy0, ch };
}

/**
 * Hanging strands (a willow's curtain, weeping twigs, tendrils): `count` single-voxel strands let down
 * from the underside of whatever is in the layer, between `rMin` and `rMax` world units from the
 * middle, never two side by side, never below `yMin`. `col(x, y, z, k, len)` colours voxel `k` of a
 * strand `len` long; `end(x, y, z)` may return `[colour, glow]` for the voxel at its tip.
 * `len(d)` gives a strand's length in voxels from how far out (0..1) it hangs.
 */
export function curtains(L, rng, { count, rMin = 0, rMax, yMin, len, col, end = null, cx = 0, cz = 0 }) {
  const m = L.m;
  const used = new Set();
  let placed = 0;
  for (let tries = 0; tries < count * 14 && placed < count; tries++) {
    const a = rng.range(0, Math.PI * 2);
    const d = Math.sqrt(rng.next());
    const r = rMin + (rMax - rMin) * d;
    const x = vx(L, cx + Math.cos(a) * r);
    const z = vz(L, cz + Math.sin(a) * r);
    const n = Math.max(1, Math.round(len(d)));
    const key = x + z * 4096;
    if (used.has(key) || used.has(key + 1) || used.has(key - 1) || used.has(key + 4096) || used.has(key - 4096)) continue;
    let y = 0;
    while (y < m.sy && !m.has(x, y, z)) y++;
    if (y >= m.sy || y < 2) continue;
    const floor = Math.max(0, vy(L, yMin));
    if (y - 1 < floor) continue;
    used.add(key);
    placed++;
    const real = Math.min(n, y - floor);
    for (let k = 1; k <= real; k++) {
      const yy = y - k;
      const tip = k === real && end ? end(x, yy, z) : null;
      if (tip) m.set(x, yy, z, tip[0], tip[1]);
      else m.set(x, yy, z, col(x, yy, z, k, real));
    }
  }
}

/**
 * A bare tree: a bent, tapering trunk snapped off at the top, with limbs that elbow upward and fork
 * into twigs. One layer. `o`: `H` trunk height, `trunkR`, `half` and `top` (the layer's reach),
 * `limbs`, `len` and `rise` ([min, max] of a limb), `from` and `to` (where up the trunk limbs leave
 * it, 0..1), `limbR`, `lean`, `bark(x, y, z)`, `rootN`, `rootReach`. Returns the layer, the twig
 * `tips` and `stemAt(y)`.
 */
export function snag(rng, o) {
  const size = o.size ?? 0.125;
  const L = layer(size, -o.half, o.half, 0, o.top, -o.half, o.half);
  const tr = o.trunkR;
  const H = o.H;
  const la = rng.range(0, Math.PI * 2);
  const ln = (o.lean ?? 0.3) * rng.range(0.5, 1);
  const head = [Math.cos(la) * ln, H, Math.sin(la) * ln];
  const kink = rng.range(-0.8, 0.8) * ln;
  const stem = curve([0, 0, 0], [Math.cos(la + 1.6) * kink - head[0] * 0.3, H * 0.5, Math.sin(la + 1.6) * kink - head[2] * 0.3], head, 10);
  const stemAt = (y) => {
    for (let i = 1; i < stem.length; i++) {
      if (y <= stem[i][1] || i === stem.length - 1) {
        const a = stem[i - 1];
        const b = stem[i];
        const k = clamp((y - a[1]) / Math.max(1e-6, b[1] - a[1]), 0, 1);
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      }
    }
    return stem[stem.length - 1].slice();
  };
  const taper = o.taper ?? 0.55;
  const radAt = (t) => tr * (1 - taper * t) + (Math.max(0, 0.12 - t) / 0.12) * tr * (o.flare ?? 0.45);
  tube(L, stem, radAt, o.bark, { flute: o.flute });
  if (o.rootN !== 0) roots(L, rng, { n: o.rootN ?? 5, r: tr, reach: o.rootReach ?? tr * 2.2, rise: tr * 1.1, col: o.bark });
  // The snapped top: splinters of different heights.
  const rt = radAt(1);
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, Math.PI * 2);
    const p = [head[0] + Math.cos(a) * rt * 0.5, H - size, head[2] + Math.sin(a) * rt * 0.5];
    tube(L, [p, [p[0] + Math.cos(a) * rt * 0.3, H + rng.range(0.12, 0.5) * (o.splinter ?? 1), p[2] + Math.sin(a) * rt * 0.3]], (t) => Math.max(size * 0.5, rt * 0.55 * (1 - t)), o.bark);
  }
  const tips = [];
  const ends = [];
  const n = o.limbs;
  const a0 = rng.range(0, Math.PI * 2);
  const lr = o.limbR ?? tr * 0.5;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * 2.4 + rng.range(-0.35, 0.35);
    const f = n > 1 ? i / (n - 1) : 0.5;
    const y0 = H * (o.from + (o.to - o.from) * f) + rng.range(-0.06, 0.06);
    const p0 = stemAt(y0);
    const len = rng.range(o.len[0], o.len[1]) * (1 - f * 0.3);
    const rise = rng.range(o.rise[0], o.rise[1]);
    const tip = [p0[0] + Math.cos(a) * len, y0 + rise, p0[2] + Math.sin(a) * len];
    // Out first, then up: the elbow of an old limb.
    const pts = curve(p0, [p0[0] + Math.cos(a) * len * 0.8, y0 + rise * 0.12, p0[2] + Math.sin(a) * len * 0.8], tip, 7);
    const r0 = lr * (1 - f * 0.35);
    tube(L, pts, (t) => Math.max(size * 0.5, r0 * (1 - t * 0.72)), o.bark);
    tips.push(tip);
    ends.push({ p: tip, a, up: 1.15 });
    const twigs = o.twigs ?? 2;
    for (let k = 0; k < twigs; k++) {
      const side = k % 2 ? 1 : -1;
      const q = along(pts, 0.45 + k * 0.22);
      const tl = len * rng.range(0.35, 0.55);
      const ta = a + side * rng.range(0.6, 1.1);
      const tt = [q[0] + Math.cos(ta) * tl, q[1] + tl * rng.range(0.7, 1.2), q[2] + Math.sin(ta) * tl];
      tube(L, curve(q, [q[0] + Math.cos(ta) * tl * 0.7, q[1] + tl * 0.2, q[2] + Math.sin(ta) * tl * 0.7], tt, 4), (t) => Math.max(size * 0.5, r0 * 0.5 * (1 - t)), o.bark);
      tips.push(tt);
      ends.push({ p: tt, a: ta, up: 1.25 });
    }
  }
  return { L, tips, ends, stemAt, head };
}
