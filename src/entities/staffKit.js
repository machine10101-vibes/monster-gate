/**
 * Sculpting kit for the war staffs.
 *
 * Every war staff shares one shaft layout (SHAFT), so the right fist closes on the origin and the left a forearm
 * above it, and builds its head as a solid in the round: skulls and sockets are carved from distance fields, the
 * focus is a painted orb or a faceted crystal, and rings, coils and charms dress the shaft.
 *
 * Conventions match the other held weapons: grip at the origin, staff along +z. A head that has a face looks
 * out along +y; one that is flat (horns, sickles, crossed bones) lies in the x-z plane.
 */
import { shade, mix } from '../engine/voxel.js';
import { J, lerp, clamp01, hash3, vnoise, ridge, curve, tube } from './monsterKit.js';
import { put, ramp } from './greatswordKit.js';

/**
 * The shaft, in weapon voxels along z. The right fist closes round the origin and the left round `hand`
 * (hunterArms: 0.36 m up the shaft), so one wrap runs under both with a riser between them. Fittings start
 * above `grip1`, the socket of the head sits at `collar` and the head is built from `head` up.
 */
export const SHAFT = { foot: -21, grip0: -7, grip1: 31, riser: 11, hand: 24, collar: 84, head: 92 };

/** The two stretches of shaft a fist closes on. */
export const FISTS = [[-4, 4], [SHAFT.hand - 4, SHAFT.hand + 4]];

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* the shaft                                                          */
/* ------------------------------------------------------------------ */

/**
 * A length of shaft turned round the z axis. r is a radius or r(f) for f 0 -> 1 up the stretch;
 * paint(x, y, z, ang, f) colours it.
 */
export function shaft(c, z0, z1, r, paint) {
  const span = Math.max(1, z1 - z0);
  for (let z = z0; z <= z1; z++) {
    const f = (z - z0) / span;
    const rr = typeof r === 'function' ? r(f) : r;
    if (rr <= 0) continue;
    const n = Math.ceil(rr);
    for (let y = -n; y < n; y++)
      for (let x = -n; x < n; x++) {
        if (Math.hypot(x + 0.5, y + 0.5) > rr) continue;
        put(c, x, y, z, paint(x, y, z, Math.atan2(y + 0.5, x + 0.5), f));
      }
  }
}

/** Wood for a shaft: long grain, a lit and a shaded side, the odd knot. */
export const wood = (col, seed = 800) => (x, y, z) => {
  const grain = hash3(x, y, z >> 3, seed) < 0.22 ? 0.86 : 1;
  const knot = hash3(0, 0, Math.floor(z / 9), seed + 1) < 0.2 && ((z % 9) + 9) % 9 === 4 && x >= 0 ? 0.7 : 1;
  return J(shade(col, (x + y > 0 ? 1.07 : 0.92) * grain * knot), x, y, z, seed + 2, 0.045);
};

/**
 * The two-hand wrap: a wrapped core from grip0 to grip1 with a ferrule at each end and a riser between the
 * fists. wrap(x, y, z, ang) colours the core.
 */
export function staffGrip(c, o) {
  const { r = 2.3, wrap, ferrule, riser = ferrule, z0 = SHAFT.grip0, z1 = SHAFT.grip1, seed = 810 } = o;
  shaft(c, z0, z1, r, wrap);
  if (ferrule != null) for (const z of [z0, z1]) band(c, z, r, ferrule, { seed: seed + z });
  if (riser != null) {
    band(c, SHAFT.riser, r, shade(riser, 0.86), { seed: seed + 1 });
    band(c, SHAFT.riser + 1, r, riser, { seed: seed + 2 });
  }
}

/**
 * A band round the shaft at z: `h` rows tall, standing 0.5 proud of radius r. `studs` sets that many raised
 * studs round its middle row, in `stud` colour (which may be { c, g } to glow).
 */
export function band(c, z, r, col, o = {}) {
  const { h = 1, lift = 0.5, studs = 0, stud = col, seed = 820 } = o;
  for (let k = 0; k < h; k++) {
    const tone = h > 2 && (k === 0 || k === h - 1) ? shade(col, 0.82) : col;
    shaft(c, z + k, z + k, r + lift, (x, y, zz) => J(tone, x, y, zz, seed, 0.04));
  }
  const zm = z + ((h - 1) >> 1);
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * TAU + 0.4;
    put(c, Math.floor(Math.cos(a) * (r + lift + 0.6)), Math.floor(Math.sin(a) * (r + lift + 0.6)), zm, stud);
  }
}

/**
 * A coil winding up the shaft: `turns` times round between z0 and z1 at distance rad(f) from the axis,
 * r(f) thick. paint(f, x, y, z, d) colours it (d 0 at its core -> 1 at its skin).
 */
export function coil(c, z0, z1, o) {
  const { rad, r, turns = 2, phase = 0, paint } = o;
  const R = (f) => (typeof rad === 'function' ? rad(f) : rad);
  const len = Math.hypot(z1 - z0, turns * TAU * R(0.5));
  tube(c, curve((f) => [Math.cos(phase + f * turns * TAU) * R(f), Math.sin(phase + f * turns * TAU) * R(f), lerp(z0, z1, f)], len), r, (f, d, x, y, z) => paint(f, x, y, z, d));
}

/* ------------------------------------------------------------------ */
/* solids in the round                                                */
/* ------------------------------------------------------------------ */

/**
 * Fill everything inside a distance field. box is [x0, x1, y0, y1, z0, z1]; sdf(px, py, pz) is negative
 * inside; paint(p) colours a voxel from p = { x, y, z, px, py, pz, d } with d its depth under the surface.
 */
export function sculpt(c, box, sdf, paint) {
  const [x0, x1, y0, y1, z0, z1] = box;
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d = -sdf(x + 0.5, y + 0.5, z + 0.5);
        if (d > 0) put(c, x, y, z, paint({ x, y, z, px: x + 0.5, py: y + 0.5, pz: z + 0.5, d }));
      }
}

/** An ellipsoid (a ball when one radius is given). */
export const ball3 = (cx, cy, cz, rx, ry = rx, rz = rx) => (x, y, z) => {
  const k = Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz);
  return (k - 1) * Math.min(rx, ry, rz);
};
/** A capsule from a to b, ra thick at a and rb at b. */
export const limb3 = (a, b, ra, rb = ra) => (x, y, z) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const h = clamp01(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1));
  return Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h, z - a[2] - dz * h) - lerp(ra, rb, h);
};
/** A box of half-sizes h round c, its corners rounded by `round`. */
export const box3 = (cx, cy, cz, hx, hy, hz, round = 0) => (x, y, z) => {
  const dx = Math.abs(x - cx) - hx + round;
  const dy = Math.abs(y - cy) - hy + round;
  const dz = Math.abs(z - cz) - hz + round;
  return Math.min(Math.max(dx, dy, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) - round;
};
export const join3 = (...fs) => (x, y, z) => Math.min(...fs.map((f) => f(x, y, z)));
/** Join with the seams melted over k voxels, as bone and flesh meet. */
export const melt3 = (k, ...fs) => (x, y, z) => {
  let d = fs[0](x, y, z);
  for (let i = 1; i < fs.length; i++) {
    const e = fs[i](x, y, z);
    const h = clamp01(0.5 + (0.5 * (e - d)) / k);
    d = lerp(e, d, h) - k * h * (1 - h);
  }
  return d;
};
export const cut3 = (a, ...bs) => (x, y, z) => Math.max(a(x, y, z), ...bs.map((b) => -b(x, y, z)));
/** The same solid mirrored across the y-z plane. */
export const pair3 = (f) => (x, y, z) => f(Math.abs(x), y, z);
/** A solid squeezed to 1 / k of its width across x. */
export const narrow3 = (f, k) => (x, y, z) => f(x * k, y, z) / Math.max(1, k);

/**
 * A ring: a circle of radius R round p, square to `axis`, r thick. paint(ang, x, y, z, q) colours it
 * (ang round the ring, q 0 at its core -> 1 at its skin). arc = [a0, a1] keeps only part of it.
 */
export function ring(c, p, axis, R, r, paint, arc = null) {
  const al = Math.hypot(...axis) || 1;
  const ax = axis.map((v) => v / al);
  const ref = Math.abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = [ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]];
  const ul = Math.hypot(...u);
  for (let i = 0; i < 3; i++) u[i] /= ul;
  const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
  const m = Math.ceil(R + r) + 1;
  for (let z = Math.floor(p[2] - m); z <= p[2] + m; z++)
    for (let y = Math.floor(p[1] - m); y <= p[1] + m; y++)
      for (let x = Math.floor(p[0] - m); x <= p[0] + m; x++) {
        const d = [x + 0.5 - p[0], y + 0.5 - p[1], z + 0.5 - p[2]];
        const w = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2];
        const a = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
        const b = d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
        const q = Math.hypot(Math.hypot(a, b) - R, w) / r;
        if (q > 1) continue;
        const ang = Math.atan2(b, a);
        if (arc && (ang < arc[0] || ang > arc[1])) continue;
        put(c, x, y, z, paint(ang, x, y, z, q));
      }
}

/* ------------------------------------------------------------------ */
/* the focus                                                          */
/* ------------------------------------------------------------------ */

/**
 * A glowing orb, painted so it reads as a living thing rather than a flat disc. cols is a list of colours
 * from its hottest to its deepest. o.kind:
 *   'swirl'  bands that wind round the z axis (`arms` of them, twisted by `twist`)
 *   'flame'  tongues that rise through it
 *   'crust'  dark plates of `crust` colour adrift on the glow, bright in the cracks between them
 * A glint of `glint` colour sits high on each face.
 */
export function orb(c, p, r, cols, o = {}) {
  const { kind = 'swirl', arms = 3, twist = 2.4, seed = 830, glint = 0xffffff, crust = 0x1a1a20, cover = 0.5, squash = 1 } = o;
  const stops = cols.map((col, i) => [i / (cols.length - 1), col]);
  const n = Math.ceil(r) + 1;
  for (let z = Math.floor(p[2] - n * squash); z <= p[2] + n * squash; z++)
    for (let y = Math.floor(p[1] - n); y <= p[1] + n; y++)
      for (let x = Math.floor(p[0] - n); x <= p[0] + n; x++) {
        const dx = x + 0.5 - p[0];
        const dy = y + 0.5 - p[1];
        const dz = (z + 0.5 - p[2]) / squash;
        const q = Math.hypot(dx, dy, dz) / r;
        if (q > 1) continue;
        const ang = Math.atan2(dy, dx);
        const lat = dz / r;
        const nz = vnoise(x * 0.3, y * 0.3, z * 0.3, seed);
        let f;
        if (kind === 'flame') f = clamp01(0.5 + 0.5 * Math.sin(ang * arms + nz * 5 - lat * 1.2) * 0.9 + (0.5 - lat) * 0.42 - 0.3 + (nz - 0.5) * 0.5);
        else f = clamp01(0.5 + 0.5 * Math.sin(ang * arms + lat * twist + nz * 2.2) + (nz - 0.5) * 0.35);
        if (kind === 'crust') {
          const rd = ridge(x, y, z, 0.2, seed + 3);
          const plate = vnoise(x * 0.16, y * 0.16, z * 0.16, seed + 5) < cover;
          if (plate && rd > 0.06) {
            c.set(x, y, z, J(shade(crust, 0.8 + 0.5 * hash3(x >> 1, y >> 1, z >> 1, seed + 6)), x, y, z, seed + 7, 0.05));
            continue;
          }
          // Bright in the cracks, a duller melt where the crust has not closed over.
          f = plate ? 0.12 : clamp01(0.5 + (nz - 0.5) * 1.5);
        }
        c.set(x, y, z, ramp(stops, f), true);
      }
  if (glint != null) {
    const g = Math.max(1, Math.round(r * 0.2));
    for (const sy of [-1, 1])
      for (let k = 0; k < g; k++)
        for (let i = 0; i < g; i++) {
          const gx = Math.floor(p[0] - r * 0.36) + i;
          const gz = Math.floor(p[2] + r * 0.4 * squash) + k;
          for (let y = n; y >= 0; y--) {
            if (!c.has(gx, Math.floor(p[1]) + sy * y - (sy < 0 ? 1 : 0), gz)) continue;
            c.set(gx, Math.floor(p[1]) + sy * y - (sy < 0 ? 1 : 0), gz, glint, true);
            break;
          }
        }
  }
}

/** Tone of each face round a cut crystal, so it reads as faceted even where it glows unlit. */
const FACE_TONE = [1.14, 0.84, 0.66, 0.96, 1.06, 0.74, 0.9, 0.6];

/**
 * A cut crystal along `axis`, centred on p: a girdle `waist` of the way up (0 = at the foot, 1 = at the point),
 * `sides` faces round it, pointed at both ends (`blunt` leaves the foot that much of the girdle wide).
 * cols: { hi, mid, lo, edge } - each face takes its own tone between them and the arrises catch the light.
 * Returns nothing; o.glow false makes it a dull stone.
 */
export function cutGem(c, p, axis, len, r, cols, o = {}) {
  const { sides = 6, waist = 0.4, blunt = 0, glow = true, seed = 840, turn = 0.2, band = 0, girdle: belt = false, edges = r >= 3.5 } = o;
  const al = Math.hypot(...axis) || 1;
  const ax = axis.map((v) => v / al);
  const ref = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = [ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]];
  const ul = Math.hypot(...u);
  for (let i = 0; i < 3; i++) u[i] /= ul;
  const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
  const R = Math.ceil(Math.max(len, r)) + 1;
  const step = TAU / sides;
  const half = len / 2;
  for (let z = Math.floor(p[2] - R); z <= p[2] + R; z++)
    for (let y = Math.floor(p[1] - R); y <= p[1] + R; y++)
      for (let x = Math.floor(p[0] - R); x <= p[0] + R; x++) {
        const d = [x + 0.5 - p[0], y + 0.5 - p[1], z + 0.5 - p[2]];
        const w = (d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2] + half) / len;
        if (w < 0 || w > 1) continue;
        const a = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
        const b = d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
        // Width of the stone at this height: out to the girdle, then in to the point.
        const wide = w < waist ? lerp(blunt, 1, w / Math.max(1e-3, waist)) : 1 - (w - waist) / (1 - waist);
        const lim = r * wide;
        if (lim <= 0.2) continue;
        const ang = Math.atan2(b, a) + turn + TAU;
        const face = Math.floor(ang / step) % sides;
        const within = (ang % step) - step / 2;
        const rad = Math.hypot(a, b) * Math.cos(within);
        if (rad > lim) continue;
        const skin = lim - rad;
        const arris = edges && Math.abs(Math.abs(within) - step / 2) * Math.hypot(a, b) < 0.5;
        const girdle = belt && Math.abs(w - waist) * len < 0.6;
        const upper = w >= waist;
        let col;
        if (skin < 1 && (arris || girdle)) col = cols.edge;
        else {
          const tone = FACE_TONE[(face * 2 + (upper ? 0 : 3)) % FACE_TONE.length];
          const base = tone > 1 ? mix(cols.mid, cols.hi, clamp01((tone - 1) * 5)) : mix(cols.lo, cols.mid, clamp01((tone - 0.6) / 0.4));
          col = band && Math.floor(w * len) % band === 0 ? shade(base, 0.85) : base;
          col = J(col, x, y, z, seed, 0.025);
        }
        c.set(x, y, z, col, glow);
      }
}

/* ------------------------------------------------------------------ */
/* dress                                                              */
/* ------------------------------------------------------------------ */

/**
 * A charm on a cord: the cord hangs from p down the shaft for `len` voxels, then `charm(c, x, y, z)` draws
 * whatever swings on the end of it.
 */
export function dangle(c, p, len, cord, charm = null) {
  const [x, y, z] = p.map(Math.floor);
  for (let k = 0; k < len; k++) put(c, x, y, z - k, typeof cord === 'function' ? cord(k) : cord);
  if (charm) charm(c, x, y, z - len);
}

/** A bead of radius r. */
export function bead(c, x, y, z, r, col, glow = false) {
  const n = Math.ceil(r);
  for (let k = -n; k <= n; k++)
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) if (Math.hypot(i, j, k) <= r) put(c, x + i, y + j, z + k, glow ? { c: col, g: true } : col);
}

/** Motes adrift round a focus: `count` single glowing voxels scattered between r0 and r1 from p. */
export function motes(c, p, r0, r1, count, cols, seed = 850, rise = 0.5) {
  for (let i = 0; i < count; i++) {
    const a = hash3(i, 1, 0, seed) * TAU;
    const up = hash3(i, 2, 0, seed) * 2 - 1 + rise;
    const rr = lerp(r0, r1, hash3(i, 3, 0, seed));
    const x = Math.floor(p[0] + Math.cos(a) * rr * Math.sqrt(Math.max(0, 1 - Math.min(1, up * up) * 0.6)));
    const y = Math.floor(p[1] + Math.sin(a) * rr * Math.sqrt(Math.max(0, 1 - Math.min(1, up * up) * 0.6)));
    const z = Math.floor(p[2] + up * rr);
    if (c.has(x, y, z)) continue;
    const col = cols[i % cols.length];
    c.set(x, y, z, col, true);
    if (hash3(i, 4, 0, seed) < 0.4) c.set(x, y, z + 1, col, true);
  }
}
