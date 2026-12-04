/**
 * Sculpting kit for the two-handed swords.
 *
 * Every greatsword shares one hilt layout, so both fists close on the grip (HILT), and cuts its blade and
 * fittings from a silhouette: each cell of an outline learns how deep it sits from open air, and that depth
 * sets the section. An edge, a tip, a notch and a slot all get the same ground bevel that way.
 *
 * Conventions match the other held weapons: grip at the origin, sword along +z, the blade flat in the x-z plane
 * (width on x, thickness on y). A single-edged blade cuts toward +x.
 */
import { shade, mix } from '../engine/voxel.js';
import { J, lerp, clamp01, hash3 } from './monsterKit.js';

/**
 * The hilt, in weapon voxels along z. The right fist closes round the origin and the left a fist's width below
 * it (hunterArms: -0.2 m), so the grip runs under both, a riser sits between them and the guard starts just
 * above the right fist. A sculpt must reach z <= -20 for the left hand to find that spot.
 */
export const HILT = { pommel: -19, grip0: -18, grip1: 7, riser: -7, guard: 8, blade: 13 };

export const put = (c, x, y, z, v) => {
  if (v == null) return;
  if (typeof v === 'object') c.set(x, y, z, v.c, !!v.g);
  else c.set(x, y, z, v);
};

/** Colour through stops [[f, colour], ...] in rising f. */
export function ramp(stops, f) {
  if (f <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (f <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (f - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  }
  return stops[stops.length - 1][1];
}

/**
 * A profile through [t, value] points in rising t. A third number bows the stretch that ends at that point:
 * below 1 it swells early, above 1 it holds back and closes late.
 */
export function prof(...pts) {
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t > pts[i][0]) continue;
      const f = (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      return lerp(pts[i - 1][1], pts[i][1], f ** (pts[i][2] || 1));
    }
    return pts[pts.length - 1][1];
  };
}

/* ------------------------------------------------------------------ */
/* silhouettes                                                        */
/* ------------------------------------------------------------------ */

const key = (x, z) => (x + 512) * 1024 + z + 512;

/**
 * Cells of a blade drawn a row at a time from z0 to z1: right(t) and left(t) are the half-widths on +x and -x,
 * bend(t) moves the centreline. Each cell knows t (0 at z0 -> 1 at z1), its side, u (0 on the centreline -> 1
 * at that edge) and ed (voxels in from that edge).
 */
export function outline(o) {
  const { z0, z1, right, left = right, bend = () => 0 } = o;
  const cells = new Map();
  const span = Math.max(1, z1 - z0);
  for (let z = z0; z <= z1; z++) {
    const t = (z - z0) / span;
    const xc = bend(t);
    const wr = Math.max(0, right(t));
    const wl = Math.max(0, left(t));
    if (wr + wl < 0.5) continue;
    for (let x = Math.floor(xc - wl); x <= Math.ceil(xc + wr) - 1; x++) {
      const dx = x + 0.5 - xc;
      const side = dx >= 0 ? 1 : -1;
      const w = side > 0 ? wr : wl;
      if (Math.abs(dx) > w) continue;
      cells.set(key(x, z), { x, z, t, side, off: dx, u: w > 0.5 ? clamp01(Math.abs(dx) / w) : 0, ed: w - Math.abs(dx), xc, wr, wl });
    }
  }
  return cells;
}

/**
 * Cells of a blade that follows a curved spine through the x-z plane: at(s) gives [x, z] for s in 0..1, and
 * right(s) / left(s) reach out square to the spine (right is +x when the spine heads up +z).
 */
export function ribbon(o) {
  const { at, right, left = right, len, step = 0.3 } = o;
  const cells = new Map();
  const n = Math.ceil(len / step);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [px, pz] = at(t);
    const [qx, qz] = at(Math.min(1, t + 1e-3));
    const [rx, rz] = at(Math.max(0, t - 1e-3));
    const hl = Math.hypot(qx - rx, qz - rz) || 1;
    const nx = (qz - rz) / hl;
    const nz = -(qx - rx) / hl;
    const wr = Math.max(0, right(t));
    const wl = Math.max(0, left(t));
    for (let d = -wl; d <= wr; d += 0.4) {
      const x = Math.floor(px + nx * d);
      const z = Math.floor(pz + nz * d);
      const k = key(x, z);
      const old = cells.get(k);
      if (old && Math.abs(old.off) <= Math.abs(d)) continue;
      const side = d >= 0 ? 1 : -1;
      const w = side > 0 ? wr : wl;
      cells.set(k, { x, z, t, side, off: d, u: w > 0.5 ? clamp01(Math.abs(d) / w) : 0, ed: w - Math.abs(d), wr, wl });
    }
  }
  return cells;
}

/**
 * A spine that walks through the x-z plane for ribbon(): it starts at (x0, z0) heading a0 (0 is +z, positive
 * leans toward +x) and turns by turn(f) radians per unit of f along its length. Returns at(s) for s in 0..1.
 */
export function walk(o) {
  const { x0 = 0, z0, a0 = 0, len, turn } = o;
  const n = Math.ceil(len * 4);
  const pts = [[x0, z0]];
  let a = a0;
  for (let i = 1; i <= n; i++) {
    a += turn((i - 0.5) / n) / n;
    pts.push([pts[i - 1][0] + (Math.sin(a) * len) / n, pts[i - 1][1] + (Math.cos(a) * len) / n]);
  }
  return (s) => {
    const q = clamp01(s) * n;
    const i = Math.min(n - 1, Math.floor(q));
    return [lerp(pts[i][0], pts[i + 1][0], q - i), lerp(pts[i][1], pts[i + 1][1], q - i)];
  };
}

/** Cells inside a flat shape: sdf(px, pz) is negative inside, and gives each cell its depth d directly. */
export function shape(box, sdf, extra = null) {
  const [x0, x1, z0, z1] = box;
  const cells = new Map();
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      const d = -sdf(x + 0.5, z + 0.5);
      if (d > 0) cells.set(key(x, z), { x, z, d, px: x + 0.5, pz: z + 0.5, ...(extra ? extra(x + 0.5, z + 0.5) : null) });
    }
  return cells;
}

/** Drop the cells `test` accepts (slots, notches, bites out of an edge). */
export function carve(cells, test) {
  for (const [k, p] of cells) if (test(p)) cells.delete(k);
  return cells;
}

/** Add a cell at (x, z) unless one is there; `props` ride along to the painter. */
export function grow(cells, x, z, props) {
  const k = key(x, z);
  if (!cells.has(k)) cells.set(k, { x, z, t: 0, side: 1, off: 0, u: 1, ed: 0, ...props });
}

/**
 * A tooth standing out of a silhouette at (x, z): `len` cells long toward dir [dx, dz], `base` cells wide at
 * the root. Its cells carry tag and k (0 at the root -> 1 at the point).
 */
export function tooth(cells, x, z, dir, len, base, tag = 'tooth', props = null) {
  const dl = Math.hypot(dir[0], dir[1]) || 1;
  const ux = dir[0] / dl;
  const uz = dir[1] / dl;
  for (let s = 0; s <= len; s += 0.4) {
    const k = s / len;
    const half = (base * (1 - k) ** 0.8) / 2;
    for (let q = -half; q <= half; q += 0.4) grow(cells, Math.floor(x + ux * s - uz * q), Math.floor(z + uz * s + ux * q), { tag, k, ...props });
  }
}

/** Give every cell d, its distance in voxels from open air: 0.5 on the rim, growing inward up to `reach`. */
export function depth(cells, reach = 5) {
  for (const p of cells.values()) {
    if (p.d !== undefined) continue;
    let best = reach + 1;
    for (let dz = -reach; dz <= reach; dz++)
      for (let dx = -reach; dx <= reach; dx++) {
        if (cells.has(key(p.x + dx, p.z + dz))) continue;
        const d = Math.hypot(dx, dz);
        if (d < best) best = d;
      }
    p.d = best - 0.5;
  }
  return cells;
}

/**
 * Raise cells into a solid centred on the y = 0 plane. layers(p) is the thickness in voxels at a cell and
 * paint(p) the colour of each voxel in it (a colour, { c, g } for glow, or null to leave a hole). p gains
 * y, n, top, bot and skin (0 on either face, 1 just under it, and so on).
 */
export function emboss(c, cells, o) {
  const { layers, paint, y0 = 0 } = o;
  depth(cells, o.reach);
  for (const p of cells.values()) {
    let n = Math.max(1, Math.round(typeof layers === 'function' ? layers(p) : layers));
    if (n > 1 && n % 2) n += 1;
    p.n = n;
    for (let l = 0; l < n; l++) {
      p.y = y0 + l - (n >> 1);
      p.top = l === n - 1;
      p.bot = l === 0;
      p.skin = Math.min(l, n - 1 - l);
      put(c, p.x, p.y, p.z, paint(p));
    }
  }
  return cells;
}

/* ------------------------------------------------------------------ */
/* flat shapes (negative inside)                                      */
/* ------------------------------------------------------------------ */

export const disc = (cx, cz, r) => (x, z) => Math.hypot(x - cx, z - cz) - r;
export const rect = (cx, cz, hx, hz, round = 0) => (x, z) => {
  const dx = Math.abs(x - cx) - hx + round;
  const dz = Math.abs(z - cz) - hz + round;
  return Math.min(Math.max(dx, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) - round;
};
/** A bar from a to b, ra thick at a and rb at b. */
export const bar = (ax, az, bx, bz, ra, rb = ra) => (x, z) => {
  const dx = bx - ax;
  const dz = bz - az;
  const h = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(x - ax - dx * h, z - az - dz * h) - lerp(ra, rb, h);
};
/** A closed polygon of [x, z] points. */
export const poly = (pts) => (x, z) => {
  let best = Infinity;
  let inside = false;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const dx = bx - ax;
    const dz = bz - az;
    const h = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    best = Math.min(best, Math.hypot(x - ax - dx * h, z - az - dz * h));
    if ((az > z) !== (bz > z) && x < ax + ((z - az) * dx) / dz) inside = !inside;
  }
  return inside ? -best : best;
};
export const any = (...fs) => (x, z) => Math.min(...fs.map((f) => f(x, z)));
export const less = (a, ...bs) => (x, z) => Math.max(a(x, z), ...bs.map((b) => -b(x, z)));
/** The same shape on both sides of the blade. */
export const both = (f) => (x, z) => f(Math.abs(x), z);

/* ------------------------------------------------------------------ */
/* turned and wrapped parts                                           */
/* ------------------------------------------------------------------ */

/**
 * A solid turned round the z axis: r(f) is the radius for f 0 -> 1 from z0 to z1, and
 * paint(x, y, z, q, f) colours it (q 0 on the axis -> 1 on the skin). squash flattens it on y.
 */
export function lathe(c, z0, z1, r, paint, squash = 1) {
  const span = Math.max(1, z1 - z0);
  for (let z = z0; z <= z1; z++) {
    const f = (z - z0) / span;
    const rr = typeof r === 'function' ? r(f) : r;
    if (rr <= 0) continue;
    const n = Math.ceil(rr);
    for (let y = -n; y < n; y++)
      for (let x = -n; x < n; x++) {
        const q = Math.hypot(x + 0.5, (y + 0.5) / squash) / rr;
        if (q <= 1) put(c, x, y, z, paint(x, y, z, q, f));
      }
  }
}

/** Grip wraps: colour for a voxel of the core, from its place round the grip (ang) and along it. */
export const wraps = {
  /** Cord wound up the grip in two tones. */
  cord: (a, b, pitch = 0.55, seed = 1) => (x, y, z, ang) => J(Math.floor(z * pitch + ang * 1.05) & 1 ? b : a, x, y, z, seed, 0.05),
  /** Straps crossed over a core, with the core showing in the diamonds between them. */
  cross: (strap, core, period = 6, seed = 2) => (x, y, z, ang) => {
    const k = Math.round((ang / Math.PI) * 6);
    const m = (v) => ((v % period) + period) % period;
    return J(m(z + k) === 0 || m(z - k) === 0 ? strap : core, x, y, z, seed, 0.05);
  },
  /** Fine wire, turn against turn. */
  wire: (a, b, seed = 3) => (x, y, z, ang) => J((z + Math.round(ang * 1.9)) & 1 ? a : b, x, y, z, seed, 0.03),
  /** Bands turned into the grip every `period` voxels. */
  bands: (a, b, period = 4, seed = 4) => (x, y, z) => J(((z % period) + period) % period === 0 ? b : shade(a, x + y > 0 ? 1.06 : 0.94), x, y, z, seed, 0.04),
};

/**
 * The two-hand grip: a wrapped core with a ferrule at each end and a riser between the fists.
 * wrap(x, y, z, ang) colours the core; ferrule and riser are colours.
 */
export function grip(K, c, o) {
  const { r = 2.3, wrap, ferrule, riser = ferrule, z0 = HILT.grip0, z1 = HILT.grip1, seed = 310 } = o;
  K.rod(c, z0, z1, r, (x, y, z) => wrap(x, y, z, Math.atan2(y + 0.5, x + 0.5)));
  if (ferrule != null) {
    K.rod(c, z0, z0, r + 0.45, (x, y, z) => J(ferrule, x, y, z, seed, 0.04));
    K.rod(c, z1, z1, r + 0.45, (x, y, z) => J(ferrule, x, y, z, seed + 1, 0.04));
  }
  if (riser != null) K.rod(c, HILT.riser, HILT.riser + 1, r + 0.45, (x, y, z) => J(z === HILT.riser ? shade(riser, 0.86) : riser, x, y, z, seed + 2, 0.04));
}

/* ------------------------------------------------------------------ */
/* work on the flats                                                  */
/* ------------------------------------------------------------------ */

/** The lowest and highest filled y in the column at (x, z), or null when it is empty. */
export function column(c, x, z, lim = 14) {
  let lo = null;
  let hi = null;
  for (let y = -lim; y <= lim; y++) {
    if (!c.has(x, y, z)) continue;
    if (lo === null) lo = y;
    hi = y;
  }
  return lo === null ? null : [lo, hi];
}

/**
 * Work the skin of both flats at (x, z). By default it recolours the surface voxel; `sink` first cuts that many
 * voxels into each face (an engraved line), `rise` instead stacks that many on top (a stud, a setting).
 */
export function inlay(c, x, z, v, o = {}) {
  const { sink = 0, rise = 0 } = o;
  const s = column(c, x, z);
  if (!s) return;
  let [lo, hi] = s;
  for (let k = 0; k < sink && hi - lo > 1; k++) {
    c.clear(x, hi--, z);
    c.clear(x, lo++, z);
  }
  if (!rise) {
    put(c, x, hi, z, v);
    put(c, x, lo, z, v);
  }
  for (let k = 1; k <= rise; k++) {
    put(c, x, hi + k, z, v);
    put(c, x, lo - k, z, v);
  }
}

/**
 * Inlay a small drawing: rows of text with the top row at the highest z, and `pal` naming a colour (or
 * { c, g }) for each character it should draw.
 */
export function stamp(c, rows, x0, z0, pal, o) {
  rows.forEach((row, r) => {
    for (let i = 0; i < row.length; i++) if (pal[row[i]] != null) inlay(c, x0 + i, z0 + rows.length - 1 - r, pal[row[i]], o);
  });
}

/**
 * A cabochon standing out of both flats at (px, pz): a lit core, a deeper rim and one bright glint.
 * cols: { core, mid, rim, glint }; `bezel` rings it in metal and `pupil` cuts a slit down it for an eye.
 */
export function gem(c, px, pz, r, cols, o = {}) {
  const { h = Math.max(1, Math.round(r * 0.55)), glow = true, bezel = null, pupil = null } = o;
  const R = Math.ceil(r + 1);
  for (let z = Math.floor(pz - R); z <= pz + R; z++)
    for (let x = Math.floor(px - R); x <= px + R; x++) {
      const dx = x + 0.5 - px;
      const dz = z + 0.5 - pz;
      const q = Math.hypot(dx, dz) / r;
      if (q > 1) {
        if (bezel != null && q <= 1 + 1.15 / r) inlay(c, x, z, J(bezel, x, 0, z, 311, 0.04), { rise: 1 });
        continue;
      }
      const s = column(c, x, z);
      if (!s) continue;
      const up = Math.max(1, Math.round(h * Math.sqrt(1 - q * q)));
      const glint = dx < 0 && dz > 0 && q > 0.25 && q < 0.7;
      const slit = pupil != null && Math.abs(dx) < 0.6 && Math.abs(dz) < r * 0.72;
      for (let k = 1; k <= up; k++) {
        const col = slit ? pupil : k === up && glint ? cols.glint : q < 0.5 ? cols.core : q < 0.82 ? cols.mid : cols.rim;
        const lit = glow && !slit && col !== cols.rim;
        c.set(x, s[1] + k, z, col, lit);
        c.set(x, s[0] - k, z, col, lit);
      }
    }
}

/** Polish streaks slanting across a flat: true inside one. */
export const streak = (x, z, at, w = 2, slope = 1) => {
  const q = z + x * slope - at;
  return q >= 0 && q < w;
};

/**
 * Paint for a forged blade: a honed edge, a ground bevel that is lit on one side of the blade and shaded on
 * the other, the flat between, and a dark fuller with a bright lip. tones: { edge, lit, flat, shadow, fuller }.
 * o.edge / o.bevel are the widths in voxels from open air; o.fuller(p) says whether a cell lies in the fuller;
 * o.streaks is a list of z offsets for polish streaks.
 */
export function forged(tones, o = {}) {
  const { edge = 1.1, bevel = 3.1, fuller = null, streaks = [], seed = 320, grain = 0.03 } = o;
  return (p) => {
    const { x, y, z, d, side } = p;
    if (d < edge) return J(tones.edge, x, y, z, seed, 0.02);
    if (fuller) {
      const f = fuller(p);
      if (f === 2) return J(side > 0 ? tones.shadow : tones.lit, x, y, z, seed + 1, 0.02);
      if (f) return J(shade(tones.fuller, 0.94 + 0.12 * hash3(x, 0, z >> 2, seed + 2)), x, y, z, seed + 3, 0.02);
    }
    let col = d < bevel ? (side > 0 ? tones.lit : tones.shadow) : tones.flat;
    for (const at of streaks) if (streak(x, z, at, 2, 1.2)) col = mix(col, tones.edge, d < bevel ? 0.55 : 0.4);
    return J(col, x, y, z, seed + 4, grain);
  };
}
