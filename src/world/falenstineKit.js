import { hash3, shade } from '../engine/voxel.js';
import { SKIN } from './joinery.js';
import { cross, go, lerp3, len3, sub, unit } from './cutKit.js';
import { Wall, fourWalls, plaster, timber } from './houseKit.js';
import { BRASS_C, IRON_C, IRON_DARK, OAK_DARK, anvil, banner, wheel } from './furnish.js';

/**
 * What Falenstine's masons and roofers build with: dressed stone in courses, round and flat, with quoins, string courses,
 * corbels and battlements; arched windows and doors with their voussoirs; tiled cones and spires; flags, banners, devices
 * and hanging signs. Everything is drawn with a Joiner (joinery.js), most of it on a `Wall` (houseKit.js), in metres.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const EDGE = [1, 1, 1, 1];
export const STONE = [0xc4bfb2, 0xb8b3a6, 0xcdc8bb, 0xaea99c];
export const PALE_STONE = [0xe0dccf, 0xd6d1c3, 0xe8e4d8, 0xcdc8bb];
export const MORTAR = 0x7f7a6e;
export const TRIM = 0xd9d4c7;
export const GOLD = 0xe6b73c;
export const WIN = 0xffd88a;
export const SLATE = [0x4a5568, 0x424c5e, 0x525d70, 0x3d4757];
export const ROOFS = {
  red: [0xa8442e, 0x9a3c28, 0xb44c34, 0x8c3524],
  blue: [0x3f6a9a, 0x37608e, 0x4872a4, 0x325680],
  green: [0x3f7a5a, 0x37704f, 0x4a8666, 0x326546],
  brown: [0x7a5230, 0x6e4a2c, 0x865a36, 0x5f3f25],
  slate: SLATE,
};
/** What each roof is laid with. */
export const ROOF_STUFF = { red: SKIN.CLAY, blue: SKIN.STONE, green: SKIN.CLAY, brown: SKIN.WOOD, slate: SKIN.STONE };

const pickTone = (tones, a, b, seed) => typeof tones === 'function' ? tones(a, b) : tones[Math.floor(hash3(a, b, seed, 681) * tones.length)];

/* ------------------------------------ on a wall ------------------------------------ */

/** The turn that brings a frame's +z onto a wall's outside. */
export const yawOf = (wall) => Math.atan2(wall.n[0], wall.n[2]);

/** Build in a frame on a wall: x along it, y up, z out, with its origin at (l, y). */
export const onWall = (K, wall, l, y, d, fn) => K.in(wall.at(l, y, d), yawOf(wall), fn);

/** A block on a wall between two heights and two depths; its back is left out. `slope` weathers its top. */
export function block(K, wall, l0, l1, y0, y1, d0, d1, color, { skip = 'a', slope = 0, stuff = SKIN.STONE, grain = wall.u, taper = 0 } = {}) {
  K.next();
  K.of(stuff, grain);
  const P = (l, y, d) => wall.at(l, y, d);
  K.hexa([P(l0, y0, d0), P(l1, y0, d0), P(l1, y0, d1 - taper), P(l0, y0, d1 - taper), P(l0, y1, d0), P(l1, y1, d0), P(l1, y1 - slope, d1), P(l0, y1 - slope, d1)], color, { skip });
  return K.of();
}

/** A bar lying on a wall from a to b, `w` wide, from depth d0 to d1: three faces and no ends. */
export function strip(K, wall, a, b, w, d0, d1, color, { stuff = SKIN.WOOD } = {}) {
  K.next();
  const d = unit([b[0] - a[0], b[1] - a[1], 0]);
  const s = [-d[1] * (w / 2), d[0] * (w / 2)];
  const [A, B, C, D] = [[a[0] + s[0], a[1] + s[1]], [a[0] - s[0], a[1] - s[1]], [b[0] - s[0], b[1] - s[1]], [b[0] + s[0], b[1] + s[1]]];
  const P = (p, z) => wall.at(p[0], p[1], z);
  K.of(stuff, sub(P(C, 0), P(B, 0)));
  K.face([P(A, d1), P(B, d1), P(C, d1), P(D, d1)], wall.n, color, { rims: [0, 1, 0, 1] });
  const o = sub(P(A, 0), P(B, 0));
  K.face([P(A, d1), P(D, d1), P(D, d0), P(A, d0)], o, shade(color, 0.86), { end: false });
  K.face([P(B, d1), P(C, d1), P(C, d0), P(B, d0)], go([0, 0, 0], o, -1), shade(color, 0.8), { end: false });
  return K.of();
}

/**
 * Dressed stone in courses over a wall from y0 to y1, each block one face standing before its bed of mortar. It keeps to
 * the wall's holes and to `shape(y, side)`, the slopes of a gable.
 */
export function ashlar(K, wall, y0, y1, { row = 0.5, long = 1, tones = STONE, mortar = MORTAR, seed = 1, shape = null, out = 0.03, gap = 0.035, stuff = SKIN.STONE } = {}) {
  plaster(K, wall, y0, y1, mortar, { stuff, out: 0, shape });
  const n = Math.max(1, Math.round((y1 - y0) / row));
  const h = (y1 - y0) / n;
  const g = gap / 2;
  K.of(stuff, wall.u);
  for (let r = 0; r < n; r++) for (const [l0, l1, p, q] of wall.course(y0 + r * h, y0 + (r + 1) * h)) {
    const [a, b] = shape ? [Math.max(l0, shape(p, 0)), Math.min(l1, shape(p, 1))] : [l0, l1];
    const [c, d] = shape ? [Math.max(l0, shape(q, 0)), Math.min(l1, shape(q, 1))] : [l0, l1];
    if (b - a < 0.08) continue;
    const m = Math.max(1, Math.round((b - a) / long));
    const at = (k) => a + (b - a) * (k <= 0 ? 0 : k >= m ? 1 : (k + (r % 2 ? 0.25 : -0.25) + (hash3(r, k, seed, 680) - 0.5) * 0.3) / m);
    for (let k = 0; k < m; k++) {
      const [s, e] = [at(k) + g, at(k + 1) - g];
      const [t, u] = [Math.min(e, Math.max(s, c + g)), Math.max(s, Math.min(e, d - g))];
      K.next();
      // No stone of a plain wall stands proud of the glass and the doors that are let into it (0.055 and up).
      const z = Math.min(out > 0.06 ? out * 1.5 : 0.052, out * (0.7 + hash3(r, k, seed, 682) * 0.8));
      const pts = [wall.at(s, p + g, z), wall.at(e, p + g, z), wall.at(u, q - g, z), wall.at(t, q - g, z)];
      if (u - t < 0.03) K.face(pts.slice(0, 3), wall.n, pickTone(tones, r, k, seed), { rims: [1, 1, 1] });
      else K.face(pts, wall.n, pickTone(tones, r, k, seed), { rims: EDGE });
    }
  }
  return K.of();
}

/** Corner stones, long and short by turns, round the corner at (x, z) whose block lies toward (-sx, -sz). */
export function quoins(K, x, z, sx, sz, y0, y1, { row = 0.5, out = 0.07, long = 0.85, short = 0.48, tones = [TRIM, shade(TRIM, 0.95), shade(TRIM, 1.03)], stuff = SKIN.STONE } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / row));
  const h = (y1 - y0) / n;
  for (let k = 0; k < n; k++) {
    const [a, b] = k % 2 ? [long, short] : [short, long];
    K.box(x + sx * out, y0 + k * h + 0.012, z + sz * out, x - sx * a, y0 + (k + 1) * h - 0.012, z - sz * b, tones[k % tones.length], { stuff, grain: 'y', skip: k ? 'n' : '' });
  }
}

/** Quoins on all four corners of a block. */
export function corners(K, w, d, y0, y1, o = {}) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) quoins(K, (sx * w) / 2, (sz * d) / 2, sx, sz, y0, y1, o);
}

/** A moulding along a wall, turning its corners. */
export function course(K, wall, y, { h = 0.18, out = 0.1, color = TRIM, slope = 0.05, ends = true, stuff = SKIN.STONE } = {}) {
  block(K, wall, ends ? -out : 0, wall.len + (ends ? out : 0), y, y + h, 0, out, color, { slope, stuff });
}

/** Brackets under a cornice or a parapet. */
export function corbels(K, wall, y, { step = 0.75, w = 0.24, h = 0.32, out = 0.22, color = TRIM } = {}) {
  const n = Math.max(2, Math.round(wall.len / step));
  for (let k = 0; k < n; k++) {
    const l = ((k + 0.5) / n) * wall.len;
    block(K, wall, l - w / 2, l + w / 2, y - h, y, 0, out, shade(color, 0.92 + (k % 3) * 0.04), { taper: out * 0.7, skip: 'afn' });
  }
}

/** Merlons with weathered caps along a wall's top at height y. `inset` sets them back from its face. */
export function battlement(K, wall, y, { w = 0.95, gap = 0.75, h = 0.85, thick = 0.42, color = STONE[2], cap = TRIM, inset = 0, out = 0.05 } = {}) {
  const n = Math.max(2, Math.round((wall.len + gap) / (w + gap)));
  const step = (wall.len - w) / (n - 1);
  for (let k = 0; k < n; k++) {
    const l = k * step;
    block(K, wall, l, l + w, y, y + h - 0.12, -inset - thick, -inset, shade(color, 0.94 + hash3(k, 3, K.seed, 683) * 0.1), { skip: 'nf' });
    const e = out;
    K.next();
    K.of(SKIN.STONE, wall.u);
    const P = (a, b, d) => wall.at(a, b, d);
    K.hexa([P(l - e, y + h - 0.12, -inset - thick - e), P(l + w + e, y + h - 0.12, -inset - thick - e), P(l + w + e, y + h - 0.12, -inset + e), P(l - e, y + h - 0.12, -inset + e), P(l, y + h, -inset - thick), P(l + w, y + h, -inset - thick), P(l + w, y + h, -inset), P(l, y + h, -inset)], cap);
    K.of();
  }
}

/** Flagstones over a level field. */
export function paving(K, x0, z0, x1, z1, y, { size = 1.6, tones = STONE, seed = 1, stuff = SKIN.STONE } = {}) {
  const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / size)), Math.max(1, Math.round((z1 - z0) / size))];
  K.of(stuff);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = (k) => (k <= 0 ? 0 : k >= nx ? 1 : (k + (j % 2 ? 0.25 : -0.25)) / nx);
    const [a, b, c, d] = [x0 + (x1 - x0) * q(i), x0 + (x1 - x0) * q(i + 1), z0 + ((z1 - z0) * j) / nz, z0 + ((z1 - z0) * (j + 1)) / nz];
    K.next();
    K.face([[a, y, c], [a, y, d], [b, y, d], [b, y, c]], UP, pickTone(tones, i, j, seed), { rims: [-1, -1, -1, -1] });
  }
  return K.of();
}

/** An arrow loop in its stone frame, its foot centred at (l, y); `cut` gives it a cross slot. */
export function arrowLoop(K, wall, l, y, h = 1.3, { w = 0.16, t = 0.2, out = 0.09, color = TRIM, cut = true } = {}) {
  K.next();
  K.of(SKIN.DARK);
  const dark = (a, b, c, d) => K.face([wall.at(a, b, 0.065), wall.at(c, b, 0.065), wall.at(c, d, 0.065), wall.at(a, d, 0.065)], wall.n, 0x14131a);
  dark(l - w / 2, y, l + w / 2, y + h);
  if (cut) dark(l - w * 1.6, y + h * 0.5, l + w * 1.6, y + h * 0.5 + w * 0.8);
  K.of();
  const e = cut ? w * 1.7 : w / 2;
  block(K, wall, l - e - t, l - e, y - t * 0.5, y + h + t * 0.5, 0, out, color);
  block(K, wall, l + e, l + e + t, y - t * 0.5, y + h + t * 0.5, 0, out, shade(color, 0.96));
  block(K, wall, l - e, l + e, y + h, y + h + t, 0, out + 0.02, shade(color, 1.03));
  block(K, wall, l - e, l + e, y - t, y, 0, out + 0.03, color, { slope: 0.04 });
}

/* ------------------------------------ arches ------------------------------------ */

/** The outline of an opening `w` wide and `h` high whose foot is centred at (l, y): up its left side, over, down its right. */
export function archPts(l, y, w, h, head = 'round', n = 6) {
  const r = w / 2;
  if (head === 'flat') return [[l - r, y], [l - r, y + h], [l + r, y + h], [l + r, y]];
  const out = [[l - r, y]];
  if (head === 'round') {
    const s = y + h - r;
    for (let k = 0; k <= n; k++) {
      const a = Math.PI * (1 - k / n);
      out.push([l + Math.cos(a) * r, s + Math.sin(a) * r]);
    }
  } else {
    const s = y + h - w * 0.866;
    const m = Math.ceil(n / 2);
    for (let k = 0; k <= m; k++) {
      const a = Math.PI - (Math.PI / 3) * (k / m);
      out.push([l + r + Math.cos(a) * w, s + Math.sin(a) * w]);
    }
    for (let k = 1; k <= m; k++) {
      const a = (Math.PI / 3) * (1 - k / m);
      out.push([l - r + Math.cos(a) * w, s + Math.sin(a) * w]);
    }
  }
  out.push([l + r, y]);
  return out;
}

/** How high such an opening is `dx` from its middle. */
export function archTop(y, w, h, head, dx) {
  const r = w / 2;
  const x = Math.min(r, Math.abs(dx));
  if (head === 'flat') return y + h;
  if (head === 'round') return y + h - r + Math.sqrt(Math.max(0, r * r - x * x));
  return y + h - w * 0.866 + Math.sqrt(Math.max(0, w * w - (x + r) ** 2));
}

/** The stones round an opening: `pts` its outline, `t` how broad they are, from depth `back` out to `out`. */
export function archRing(K, wall, pts, { t = 0.2, out = 0.16, back = 0, color = TRIM, foot = false, long = 1, stuff = SKIN.STONE } = {}) {
  // Long jambs are laid of several stones.
  const P = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1], pts[k]];
    const m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / long));
    for (let i = 1; i <= m; i++) P.push([a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m]);
  }
  const n = P.length;
  const dir = (k) => {
    const [a, b] = [P[Math.max(0, Math.min(n - 2, k))], P[Math.max(1, Math.min(n - 1, k + 1))]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  const O = P.map((p, k) => {
    const [a, b] = [dir(k - 1), dir(k)];
    const m = [a[0] + b[0], a[1] + b[1]];
    const q = (2 * t) / Math.max(0.8, m[0] * m[0] + m[1] * m[1]);
    return [p[0] + m[0] * q, p[1] + m[1] * q];
  });
  const at = (p, d) => wall.at(p[0], p[1], d);
  for (let k = 0; k < n - 1; k++) {
    K.next();
    const d = dir(k);
    const side = go(go([0, 0, 0], wall.u, d[0]), UP, d[1]);
    const c = shade(color, 0.95 + (k % 3) * 0.04);
    K.of(stuff, go(go([0, 0, 0], wall.u, d[1]), UP, -d[0]));
    K.face([at(P[k], out), at(P[k + 1], out), at(O[k + 1], out), at(O[k], out)], wall.n, c, { rims: EDGE });
    K.face([at(P[k], out), at(P[k + 1], out), at(P[k + 1], back), at(P[k], back)], go([0, 0, 0], side, -1), shade(c, 0.8), { tones: [1, 1, 0.7, 0.7] });
    K.face([at(O[k], out), at(O[k + 1], out), at(O[k + 1], 0), at(O[k], 0)], side, shade(c, 0.88));
  }
  if (foot) for (const k of [0, n - 1]) K.face([at(P[k], out), at(O[k], out), at(O[k], 0), at(P[k], 0)], [0, -1, 0], shade(color, 0.7));
  return K.of();
}

/** A keystone over an opening whose crown is at (l, y). */
export function keystone(K, wall, l, y, { w = 0.26, h = 0.42, out = 0.24, color = shade(TRIM, 1.05) } = {}) {
  K.next();
  K.of(SKIN.STONE, UP);
  const P = (x, yy, d) => wall.at(l + x, yy, d);
  const [a, b] = [w * 0.36, w * 0.62];
  K.hexa([P(-a, y - h * 0.2, 0), P(a, y - h * 0.2, 0), P(a, y - h * 0.2, out * 0.85), P(-a, y - h * 0.2, out * 0.85), P(-b, y + h, 0), P(b, y + h, 0), P(b, y + h, out), P(-b, y + h, out)], color, { skip: 'a' });
  K.of();
}

/**
 * A window in a stone wall, its foot centred at (l, y): lit glass, leaded or barred, set deep in moulded stones on a sill.
 * `head` is 'round', 'point' or 'flat'; `mull` stone mullions part it, `trans` bars cross it.
 */
export function stoneWindow(K, W, wall, l, y, w, h, { head = 'round', t = 0.2, out = 0.16, color = TRIM, glass = WIN, mull = 1, trans = 2, sill = true, n = 6, lead = 0x4a4238, key = false, iron = false, hood = false, stoneMull = false } = {}) {
  const pts = archPts(l, y, w, h, head, n);
  W.next();
  W.of(SKIN.BARE).face(pts.map((p) => wall.at(p[0], p[1], 0.065)), wall.n, glass);
  archRing(K, wall, pts, { t, out, back: 0.03, color });
  const lead2 = iron ? IRON_DARK : lead;
  const m = stoneMull ? [0.1, 0.13, shade(color, 0.94), { stuff: SKIN.STONE }] : iron ? [0.055, 0.14, lead2, { stuff: SKIN.IRON }] : [0.05, 0.1, lead2, {}];
  for (let k = 1; k <= mull; k++) {
    const dx = -w / 2 + (w * k) / (mull + 1);
    strip(K, wall, [l + dx, y], [l + dx, archTop(y, w, h, head, dx)], m[0], 0.06, m[1], m[2], m[3]);
  }
  for (let k = 1; k <= trans; k++) {
    const yy = y + ((h - (head === 'flat' ? 0 : w * 0.45)) * k) / (trans + (head === 'flat' ? 1 : 0.25));
    strip(K, wall, [l - w / 2, yy], [l + w / 2, yy], iron ? 0.05 : 0.045, 0.06, iron ? 0.12 : 0.095, lead2, { stuff: iron ? SKIN.IRON : SKIN.WOOD });
  }
  if (sill) block(K, wall, l - w / 2 - t * 1.35, l + w / 2 + t * 1.35, y - 0.17, y, 0, out + 0.1, shade(color, 0.98), { slope: 0.05 });
  if (key) keystone(K, wall, l, y + h, { out: out + 0.08 });
  if (hood) archRing(K, wall, archPts(l, y + h * 0.55, w + t * 2, h * 0.45 + t, head, n), { t: 0.1, out: out + 0.1, color: shade(color, 1.04), foot: true, long: 3 });
}

/** Two leaves of planks on iron in an arch of one or more orders, its foot centred at (l, y). */
export function stoneDoor(K, wall, l, y, w, h, { head = 'round', wood = 0x5a3a22, orders = 2, t = 0.24, out = 0.18, color = TRIM, pair = w > 1.5, key = true, plank = 0.28, iron = IRON_DARK, n = 8, ring = BRASS_C, deep = 0.16 } = {}) {
  const m = Math.max(2, Math.round(w / plank / 2) * 2);
  for (let k = 0; k < m; k++) {
    const [a, b] = [-w / 2 + (w * k) / m, -w / 2 + (w * (k + 1)) / m];
    K.next();
    K.of(SKIN.WOOD, UP);
    const g = pair && k === m / 2 ? 0.02 : 0.006;
    const f = pair && k === m / 2 - 1 ? 0.02 : 0.006;
    K.face([wall.at(l + a + g, y, 0.075), wall.at(l + b - f, y, 0.075), wall.at(l + b - f, archTop(y, w, h, head, b), 0.075), wall.at(l + a + g, archTop(y, w, h, head, a), 0.075)], wall.n, shade(wood, 0.9 + hash3(k, 1, K.seed, 684) * 0.2), { rims: EDGE });
  }
  K.next();
  K.of(SKIN.DARK).face(archPts(l, y, w, h, head, n).map((p) => wall.at(p[0], p[1], 0.055)), wall.n, 0x1a110a);
  const strap = (a, b, yy) => {
    strip(K, wall, [l + a, yy], [l + b, yy], 0.1, 0.07, 0.11, iron, { stuff: SKIN.IRON });
    const c = wall.at(l + b, yy, 0.075);
    K.turn(c, wall.n, [[0.1, 0], [0.09, 0.035, iron], [0, 0.045, iron]], { sides: 6, stuff: SKIN.IRON, smooth: false });
  };
  const low = head === 'flat' ? h : h - w * (head === 'round' ? 0.5 : 0.866);
  for (const q of low > 2.6 ? [0.14, 0.5, 0.88] : [0.2, 0.84]) {
    if (pair) {
      strap(-w / 2, -w * 0.12, y + low * q);
      strap(w / 2, w * 0.12, y + low * q);
    } else strap(-w / 2, w * 0.3, y + low * q);
  }
  for (const a of pair ? [-0.16, 0.16] : [w * 0.36]) {
    const c = wall.at(l + a, y + Math.min(1.25, h * 0.45), 0.11);
    const r = 0.11;
    K.turn(c, wall.n, [[r * 0.62, -0.015], [r, -0.015, ring], [r, 0.02, ring], [r * 0.62, 0.02, ring]], { sides: 8, stuff: SKIN.BRASS, smooth: false });
  }
  let [ww, hh, o] = [w, h, out];
  for (let k = 0; k < orders; k++) {
    archRing(K, wall, archPts(l, y, ww, hh, head, n), { t, out: o, back: k ? o - deep * 0.6 : 0.03, color: shade(color, k % 2 ? 0.95 : 1.02) });
    ww += t * 2;
    hh += head === 'point' ? t * 1.9 : t;
    o += deep * 0.55;
  }
  if (key && head !== 'point') keystone(K, wall, l, y + hh - t * 0.7, { out: o + 0.02, w: 0.34 });
  K.of();
  return { w: ww, h: hh, out: o };
}

/* ------------------------------------ round towers ------------------------------------ */

/** Dressed stone round a drum of radius r (r1 at its top). */
export function roundWall(K, c, r, y0, y1, { row = 0.5, long = 1, tones = STONE, mortar = MORTAR, seed = 1, r1 = r, out = 0.03, gap = 0.035, per = Math.max(8, Math.round((TAU * r) / long)) } = {}) {
  K.turn([c[0], 0, c[2]], 'y', [[r, y0], [r1, y1, mortar]], { sides: per, stuff: SKIN.STONE });
  const n = Math.max(1, Math.round((y1 - y0) / row));
  const h = (y1 - y0) / n;
  K.of(SKIN.STONE);
  for (let q = 0; q < n; q++) for (let k = 0; k < per; k++) {
    const w = (i) => ((i + (q % 2) * 0.5 + (hash3(q, (i + per) % per, seed, 685) - 0.5) * 0.24) / per) * TAU;
    const g = gap / 2 / r;
    const [a, b] = [w(k) + g, w(k + 1) - g];
    const [p, s] = [y0 + q * h + gap / 2, y0 + (q + 1) * h - gap / 2];
    const lift = out * (0.7 + hash3(q, k, seed, 686) * 0.8);
    const R = (y) => (r + ((r1 - r) * (y - y0)) / (y1 - y0) + lift) / Math.cos((b - a) / 2);
    const at = (t, y) => [c[0] + Math.cos(t) * R(y), y, c[2] + Math.sin(t) * R(y)];
    K.next();
    K.face([at(a, p), at(b, p), at(b, s), at(a, s)], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], pickTone(tones, q, k, seed), { rims: EDGE, norms: [a, b, b, a].map((t) => [Math.cos(t), 0, Math.sin(t)]) });
  }
  return K.of();
}

/** A flat of a drum to hang a window or a door on: facing angle `a` (0 is +x, a quarter turn is +z), `w` wide. */
export function flat(c, r, a, w) {
  const n = [Math.cos(a), 0, Math.sin(a)];
  const u = [n[2], 0, -n[0]];
  const o = go(go([c[0], 0, c[2]], n, r), u, -w / 2);
  return new Wall(o, u, w);
}

/** Merlons round a drum, `m` of them, standing on y. */
export function roundBattlement(K, c, r, y, { m = 10, h = 0.85, thick = 0.4, share = 0.56, color = STONE[2], cap = TRIM } = {}) {
  for (let k = 0; k < m; k++) {
    const [a, b] = [((k + 0.5 - share / 2) / m) * TAU, ((k + 0.5 + share / 2) / m) * TAU];
    const P = (t, q, yy) => [c[0] + Math.cos(t) * q, yy, c[2] + Math.sin(t) * q];
    const box = (e, y0, y1, col, skip) => {
      K.next();
      K.of(SKIN.STONE, UP);
      const f = e / r;
      K.hexa([P(a - f, r - thick - e, y0), P(b + f, r - thick - e, y0), P(b + f, r + e, y0), P(a - f, r + e, y0), P(a - f, r - thick - e, y1), P(b + f, r - thick - e, y1), P(b + f, r + e, y1), P(a - f, r + e, y1)], col, { skip });
    };
    box(0, y, y + h - 0.13, shade(color, 0.94 + hash3(k, 5, K.seed, 683) * 0.1), 'nf');
    box(0.05, y + h - 0.13, y + h, cap, '');
  }
  K.of();
}

/** Brackets round a drum. */
export function roundCorbels(K, c, r, y, { m = 16, w = 0.26, h = 0.4, out = 0.3, color = TRIM } = {}) {
  for (let k = 0; k < m; k++) {
    const f = flat(c, r - 0.03, ((k + 0.5) / m) * TAU, w);
    block(K, f, 0, w, y - h, y, 0, out + 0.03, shade(color, 0.92 + (k % 3) * 0.04), { taper: out * 0.75, skip: 'afn' });
  }
}

/** A cone of tiles from radius r at y0 to a point at y1, spreading at its eaves; its underside is closed to `inner`. */
export function coneRoof(K, c, y0, r, y1, { tones = ROOFS.blue, stuff = SKIN.STONE, row = 0.5, wide = 0.52, seed = 1, flare = 0.12, thick = 0.07, inner = r * 0.75, wood = OAK_DARK } = {}) {
  const H = y1 - y0;
  const R = (t) => r * ((1 - t) * (1 - flare) + flare * (1 - t) ** 5);
  const n = Math.max(3, Math.round(Math.hypot(r, H) / row));
  K.of(stuff);
  for (let q = 0; q < n; q++) {
    const [t0, t1] = [q / n, Math.min(1, (q + 1.1) / n)];
    const m = Math.max(6, Math.round((TAU * R(t0)) / wide));
    for (let k = 0; k < m; k++) {
      const w = (i) => ((i + (q % 2) * 0.5) / m) * TAU;
      const g = Math.min(0.01, R(t0) * 0.02) / Math.max(0.05, R(t0));
      const [a, b] = [w(k) + g, w(k + 1) - g];
      const up = thick * (0.8 + hash3(q, k, seed, 687) * 0.5);
      const lo = R(t0) + up;
      const hi = R(t1) + 0.012;
      const drop = hash3(q, k, seed, 688) * 0.03;
      const at = (s, rr, y) => [c[0] + Math.cos(s) * rr, y, c[2] + Math.sin(s) * rr];
      const [ya, yb] = [y0 + H * t0 - drop, y0 + H * t1];
      const mm = (a + b) / 2;
      const out = [Math.cos(mm) * H, r, Math.sin(mm) * H];
      const nn = (s) => unit([Math.cos(s) * H, r, Math.sin(s) * H]);
      const col = shade(pickTone(tones, q, k, seed), 0.94 + hash3(k, q, seed, 689) * 0.12);
      K.next();
      const top = q === n - 1;
      if (top) K.face([at(a, lo, ya), at(b, lo, ya), [c[0], y1, c[2]]], out, col, { norms: [nn(a), nn(b), nn(mm)], tones: [1.04, 1.04, 0.86] });
      else K.face([at(a, lo, ya), at(b, lo, ya), at(b, hi, yb), at(a, hi, yb)], out, col, { rims: [1, -1, 0, -1], norms: [nn(a), nn(b), nn(b), nn(a)], tones: [1.05, 1.05, 0.82, 0.82] });
      K.face([at(a, lo, ya), at(b, lo, ya), at(b, lo - up - 0.03, ya + 0.02), at(a, lo - up - 0.03, ya + 0.02)], [0, -1, 0], shade(col, 0.6));
    }
  }
  K.of();
  K.turn([c[0], 0, c[2]], 'y', [[inner, y0 - 0.02], [r, y0 - 0.02, shade(wood, 0.8)]], { sides: Math.max(10, Math.round(TAU * r)), stuff: SKIN.WOOD, smooth: false });
}

/* ------------------------------------ flags, banners, devices ------------------------------------ */

/** A gilt ball and spike from y0 up to y1. */
export function finial(K, c, y0, y1, { r = 0.14, color = GOLD, sides = 7 } = {}) {
  const h = y1 - y0;
  K.turn([c[0], y0, c[2]], 'y', [[r * 1.1, 0], [r * 0.7, h * 0.12, color], [r * 0.5, h * 0.2, color], [r, h * 0.32, color], [r, h * 0.42, color], [r * 0.4, h * 0.54, color], [0, h, color]], { sides, stuff: SKIN.BRASS });
}

const CROWN = ['..........', '..X..X..X.', '..XX.X.XX.', '..XXXXXXX.', '..XXXXXXX.', '..........'];

/** A pole from y0 to y1 with a flag flying to +x from its head, a crown on it. */
export function flag(K, c, y0, y1, { w = 2, h = 1.6, color = 0x1f3a5f, badge = GOLD, pole = 0x6a5a48, r = 0.09, top = 0.3, seed = 1, yaw = 0, sign = CROWN } = {}) {
  K.rod([c[0], y0, c[2]], [c[0], y1 - 0.12, c[2]], [r, r * 0.6], pole, { sides: 6, stuff: SKIN.WOOD, ends: '' });
  K.orb([c[0], y1 - 0.12, c[2]], 0.12, GOLD, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  const [nu, nv] = [sign[0].length, sign.length];
  K.in([c[0], y1 - top, c[2]], yaw, () => {
    const at = (i, j) => {
      const t = i / nu;
      const y = -h * (j / nv);
      return [0.05 + t * w, y - t * t * w * 0.05 + Math.sin(t * 5 + seed) * 0.05 * t, Math.sin(t * 6.2 + seed - y * 0.5) * w * 0.07 * Math.min(1, t * 2.2)];
    };
    K.cloth(nu, nv, at, (i, j) => (badge != null && sign[j][i] === 'X' ? badge : shade(color, j % 2 ? 0.97 : 1.03)), { out: [0, 0, 1], along: 'u' });
  });
}

/** A crown in gilt plates on a cloth: `z(x, y)` is how far the cloth stands out, `s` its width, its middle at (0, -y). */
export function crownOn(K, z, y, s, color = GOLD) {
  const bar = (x0, y0, x1, y1) => {
    const d = z((x0 + x1) / 2, y - (y0 + y1) / 2) + 0.012;
    K.box(x0, -y + y0, d - 0.03, x1, -y + y1, d, color, { stuff: SKIN.BRASS, skip: 'a' });
  };
  const [w, h] = [s / 2, s * 0.32];
  bar(-w, -h, w, -h * 0.5);
  for (let k = 0; k < 5; k++) {
    const x = -w * 0.82 + (k * w * 1.64) / 4;
    const hh = h * (k % 2 ? 0.7 : 1.2);
    const d = z(x, y) + 0.014;
    K.next();
    K.of(SKIN.BRASS).face([[x - w * 0.24, -y - h * 0.5, d], [x + w * 0.24, -y - h * 0.5, d], [x, -y + hh, d]], [0, 0, 1], shade(color, 0.96), { rims: [0, 1, 1] });
    K.of();
    if (!(k % 2)) K.orb([x, -y + hh + s * 0.04, d], s * 0.055, color, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  }
  bar(-w, -h * 1.35, w, -h * 1.15);
}

/** A long banner with a crown, hung on a wall with its top at y. */
export function wallBanner(K, wall, l, y, w, h, { color = 0x1f3a5f, trim = GOLD, hem = 'swallow', d = 0.12, seed = 1, nu = 6, nv = 6, badge = null } = {}) {
  onWall(K, wall, l, y, d, () => banner(K, { w, h, color, trim, hem, seed, nu, nv, wave: 0.035, poleR: 0.045, badge: badge || ((K2, z) => crownOn(K2, z, h * 0.36, w * 0.56)) }));
}

/** Devices for signs and pediments, `s` across, facing +z about the frame's origin. */
export const DEVICE = {
  anchor(K, s, c = GOLD) {
    const r = s * 0.045;
    K.rod([0, -s * 0.38, 0], [0, s * 0.3, 0], r, c, { sides: 6, stuff: SKIN.BRASS });
    K.bar([-s * 0.24, s * 0.2, 0], [s * 0.24, s * 0.2, 0], r * 2.2, r * 1.8, c, { stuff: SKIN.BRASS });
    K.turn([0, s * 0.38, 0], 'z', [[s * 0.05, -r], [s * 0.1, -r, c], [s * 0.1, r, c], [s * 0.05, r, c], [s * 0.05, -r, c]], { sides: 8, stuff: SKIN.BRASS, smooth: false });
    K.line(Array.from({ length: 9 }, (_, k) => {
      const a = Math.PI * (1.08 + (k / 8) * 0.84);
      return [Math.cos(a) * s * 0.36, -s * 0.04 + Math.sin(a) * s * 0.36, 0];
    }), (t) => r * (1.3 - Math.abs(t - 0.5)), c, { stuff: SKIN.BRASS, sides: 5 });
    for (const x of [-1, 1]) K.hexa([[x * s * 0.27, -s * 0.12, -r], [x * s * 0.46, -s * 0.16, -r], [x * s * 0.46, -s * 0.16, r], [x * s * 0.27, -s * 0.12, r], [x * s * 0.385, s * 0.04, -r * 0.4], [x * s * 0.395, s * 0.04, -r * 0.4], [x * s * 0.395, s * 0.04, r * 0.4], [x * s * 0.385, s * 0.04, r * 0.4]], c);
  },
  anvil(K, s) {
    K.in([-s * 0.03, -s * 0.24, 0], { yaw: 0 }, () => anvil(K, { w: s * 0.86, h: s * 0.44 }));
    K.bar([-s * 0.2, s * 0.26, s * 0.02], [s * 0.26, s * 0.4, s * 0.02], s * 0.05, s * 0.05, 0x9a6b3d, { stuff: SKIN.WOOD });
    K.box(-s * 0.3, s * 0.2, -s * 0.05, -s * 0.16, s * 0.36, s * 0.09, 0x8d939e, { stuff: SKIN.IRON });
  },
  bow(K, s, c = 0x8a5a2e) {
    K.line(Array.from({ length: 9 }, (_, k) => {
      const t = k / 4 - 1;
      return [s * (0.2 - t * t * 0.34 + (Math.abs(t) > 0.8 ? 0.05 : 0)), t * s * 0.44, 0];
    }), (t) => s * (0.034 - Math.abs(t - 0.5) * 0.036), c, { stuff: SKIN.WOOD, sides: 5 });
    K.bar([-s * 0.09, -s * 0.43, 0], [-s * 0.09, s * 0.43, 0], s * 0.012, s * 0.012, 0xeae2cc, { stuff: SKIN.ROPE, skip: 'nf' });
    K.bar([-s * 0.32, 0, 0], [s * 0.34, 0, 0], s * 0.028, s * 0.028, 0xc4a46a, { stuff: SKIN.WOOD });
    K.turn([s * 0.32, 0, 0], 'x', [[s * 0.05, 0], [0, s * 0.13, 0xc4cad4]], { sides: 4, stuff: SKIN.IRON, smooth: false });
    for (const z of [-1, 1]) K.bar([-s * 0.33, 0, 0], [-s * 0.2, 0, 0], s * 0.004, s * 0.12, 0xc8402f, { up: [0, 1, z * 0.6], stuff: SKIN.CLOTH });
  },
  flask(K, s, c = 0xb678f0) {
    K.turn([0, -s * 0.38, 0], 'y', [[s * 0.1, 0], [s * 0.27, s * 0.06, c], [s * 0.29, s * 0.2, c], [s * 0.2, s * 0.34, c], [s * 0.08, s * 0.44, 0xd8ecf6], [s * 0.075, s * 0.6, 0xd8ecf6], [s * 0.11, s * 0.62, 0xd8ecf6], [s * 0.1, s * 0.66, 0xd8ecf6], [s * 0.06, s * 0.66, 0x8a5a33, SKIN.WOOD], [s * 0.06, s * 0.76, 0x8a5a33, SKIN.WOOD], [0, s * 0.77, 0xa9774a, SKIN.WOOD]], { sides: 9, stuff: SKIN.ICE });
  },
  coin(K, s, c = GOLD) {
    const r = s / 2;
    K.turn([0, 0, 0], 'z', [[r * 0.98, -s * 0.05], [r, -s * 0.04, c], [r, s * 0.05, c], [r * 0.86, s * 0.07, c], [r * 0.82, s * 0.035, shade(c, 0.8)], [0, s * 0.04, shade(c, 0.94)]], { sides: 18, stuff: SKIN.BRASS });
    crownOn(K, () => s * 0.055, -s * 0.03, s * 0.5, shade(c, 1.12));
  },
  book(K, s) {
    for (const x of [-1, 1]) {
      K.hexa([[0, -s * 0.24, -s * 0.03], [x * s * 0.44, -s * 0.3, s * 0.05], [x * s * 0.44, -s * 0.3, s * 0.09], [0, -s * 0.24, s * 0.01], [0, s * 0.28, -s * 0.03], [x * s * 0.44, s * 0.22, s * 0.05], [x * s * 0.44, s * 0.22, s * 0.09], [0, s * 0.28, s * 0.01]], 0x7a2e34);
      K.hexa([[0, -s * 0.2, 0], [x * s * 0.4, -s * 0.255, s * 0.08], [x * s * 0.4, -s * 0.255, s * 0.13], [0, -s * 0.2, s * 0.07], [0, s * 0.26, 0], [x * s * 0.4, s * 0.205, s * 0.08], [x * s * 0.4, s * 0.205, s * 0.13], [0, s * 0.26, s * 0.07]], 0xf0e6cc);
    }
  },
  tools(K, s) {
    for (const [x, tone] of [[-1, 0x9a6b3d], [1, 0xc4a46a]]) K.bar([x * s * 0.28, -s * 0.38, x * s * 0.02], [-x * s * 0.24, s * 0.3, x * s * 0.02], s * 0.055, s * 0.055, tone, { stuff: SKIN.WOOD });
    K.in([s * 0.24, s * 0.3, -s * 0.02], { roll: 0.65 }, () => K.box(-s * 0.17, -s * 0.07, -s * 0.06, s * 0.13, s * 0.07, s * 0.06, 0x8d939e, { stuff: SKIN.IRON }));
    K.in([-s * 0.24, s * 0.3, s * 0.02], { roll: -0.65 }, () => K.hexa([[-s * 0.05, 0, -s * 0.02], [s * 0.05, 0, -s * 0.02], [s * 0.05, 0, s * 0.02], [-s * 0.05, 0, s * 0.02], [-s * 0.08, s * 0.2, -s * 0.006], [s * 0.08, s * 0.2, -s * 0.006], [s * 0.08, s * 0.2, s * 0.006], [-s * 0.08, s * 0.2, s * 0.006]], 0xb7bdc4));
  },
  shoe(K, s, c = 0x9aa3ab) {
    K.line(Array.from({ length: 11 }, (_, k) => {
      const a = Math.PI * (-0.28 + (k / 10) * 1.56);
      return [Math.cos(a) * s * 0.32, Math.sin(a) * s * 0.4, 0];
    }), s * 0.075, c, { stuff: SKIN.IRON, sides: 5 });
  },
  fish(K, s, c = 0x7fa8c4) {
    K.turn([-s * 0.46, 0, 0], 'x', [[0, 0], [s * 0.13, s * 0.14, c], [s * 0.19, s * 0.34, c], [s * 0.13, s * 0.58, shade(c, 0.94)], [s * 0.04, s * 0.76, shade(c, 0.86)]], { sides: 8, squash: 0.6, stuff: SKIN.LEATHER });
    for (const y of [-1, 1]) K.hexa([[s * 0.26, 0, -0.012], [s * 0.34, 0, -0.012], [s * 0.34, 0, 0.012], [s * 0.26, 0, 0.012], [s * 0.42, y * s * 0.2, -0.006], [s * 0.5, y * s * 0.2, -0.006], [s * 0.5, y * s * 0.2, 0.006], [s * 0.42, y * s * 0.2, 0.006]], shade(c, 0.8));
    for (const z of [-1, 1]) K.orb([-s * 0.3, s * 0.05, z * s * 0.1], s * 0.03, 0x16181c, { rows: 3, sides: 5, stuff: SKIN.DARK });
  },
  key(K, s, c = GOLD) {
    K.rod([-s * 0.05, 0, 0], [s * 0.44, 0, 0], s * 0.045, c, { sides: 7, stuff: SKIN.BRASS });
    K.turn([-s * 0.24, 0, 0], 'z', [[s * 0.1, -s * 0.05], [s * 0.2, -s * 0.05, c], [s * 0.2, s * 0.05, c], [s * 0.1, s * 0.05, c], [s * 0.1, -s * 0.05, c]], { sides: 10, stuff: SKIN.BRASS, smooth: false });
    for (const [x, h] of [[0.36, 0.17], [0.27, 0.12]]) K.box(s * (x - 0.03), -s * h, -s * 0.035, s * (x + 0.03), 0, s * 0.035, c, { stuff: SKIN.BRASS });
  },
  helm(K, s, c = OAK_DARK) {
    wheel(K, { r: s * 0.34, wide: s * 0.09, spokes: 8, wood: c, tyre: BRASS_C });
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.25) / 8) * TAU;
      K.rod([Math.cos(a) * s * 0.33, Math.sin(a) * s * 0.33, 0], [Math.cos(a) * s * 0.48, Math.sin(a) * s * 0.48, 0], [s * 0.022, s * 0.03], shade(c, 1.2), { sides: 5, stuff: SKIN.WOOD, ends: 'b' });
    }
  },
  arms(K, s, c = 0x2f7f5a) {
    for (const x of [-1, 1]) {
      K.bar([-x * s * 0.42, -s * 0.38, 0], [x * s * 0.4, s * 0.4, 0], s * 0.06, s * 0.014, 0xc4cad4, { to: [0.6, 1], stuff: SKIN.IRON });
      K.bar([-x * s * 0.4, -s * 0.24, 0], [-x * s * 0.26, -s * 0.38, 0], s * 0.045, s * 0.035, GOLD, { stuff: SKIN.BRASS });
    }
    const h = s * 0.72;
    const L = [[0, -0.5], [0.3, -0.24], [0.42, 0.1], [0.42, 0.46], [0, 0.52], [-0.42, 0.46], [-0.42, 0.1], [-0.3, -0.24]].map(([a, b]) => [a * s * 0.74, b * h]);
    K.next();
    const m = [0, h * 0.06, s * 0.13];
    L.forEach((p, k) => {
      const q = L[(k + 1) % 8];
      const i = (v, t, z) => [v[0] * t, v[1] * t + h * 0.02 * (1 - t), z];
      const out = [p[0] + q[0], p[1] + q[1], s * 2];
      K.of(SKIN.WOOD).face([i(p, 0.86, s * 0.075), i(q, 0.86, s * 0.075), m], out, shade(c, k < 4 ? 1.06 : 0.92));
      K.of(SKIN.BRASS).face([i(p, 1, s * 0.045), i(q, 1, s * 0.045), i(q, 0.86, s * 0.085), i(p, 0.86, s * 0.085)], out, GOLD, { rims: [1, 0, 1, 0] });
      K.face([i(p, 1, s * 0.045), i(q, 1, s * 0.045), i(q, 1, -0.02), i(p, 1, -0.02)], [p[0] + q[0], p[1] + q[1], 0], shade(GOLD, 0.8));
    });
    K.of();
    K.orb(m, s * 0.07, GOLD, { rows: 4, sides: 8, stuff: SKIN.BRASS });
  },
};

const SIGN_PAINT = { anchor: 0x1f3a5f, anvil: 0x6a5a48, bow: 0x2a6a3a, flask: 0x4a2a5a, tools: 0x7a4a2a, shoe: 0x7a5230, fish: 0x1f3a5f };

/** A board on a wrought bracket, square to the street, its device on both faces. Its bracket is at (l, y). */
export function hangingSign(K, wall, l, y, kind, { out = 1.05, s = 0.86 } = {}) {
  onWall(K, wall, l, y, 0, () => {
    K.box(-0.07, -0.55, 0, 0.07, 0.25, 0.05, IRON_DARK, { stuff: SKIN.IRON, skip: 'a' });
    K.bar([0, 0.12, 0.02], [0, 0.12, out + 0.08], 0.055, 0.055, IRON_DARK, { stuff: SKIN.IRON });
    K.line(Array.from({ length: 7 }, (_, k) => [0, -0.45 + 0.52 * Math.sin((k / 6) * 1.57), 0.03 + (k / 6) ** 1.6 * out * 0.62]), 0.022, IRON_DARK, { stuff: SKIN.IRON, sides: 4 });
    K.orb([0, 0.12, out + 0.1], 0.06, BRASS_C, { rows: 4, sides: 6, stuff: SKIN.BRASS });
    const m = out - s / 2 - 0.02;
    for (const q of [-1, 1]) K.bar([0, 0.1, m + q * s * 0.36], [0, -0.1, m + q * s * 0.36], 0.024, 0.024, IRON_C, { stuff: SKIN.IRON, skip: 'nf' });
    K.in([0, -0.1 - s / 2, m], -Math.PI / 2, () => {
      K.boards([-s / 2, -s / 2, 0.035], [s, 0, 0], [0, s, 0], 3, 0.07, (k) => shade(SIGN_PAINT[kind] ?? 0x7a5230, 0.94 + (k % 2) * 0.1), { warp: 0, gap: 0.004 });
      const t = 0.07;
      for (const e of [-1, 1]) {
        K.box(-s / 2 - t, e * (s / 2 + t / 2) - t / 2, -0.06, s / 2 + t, e * (s / 2 + t / 2) + t / 2, 0.06, 0x3a2617, { stuff: SKIN.WOOD });
        K.box(e * (s / 2 + t / 2) - t / 2, -s / 2, -0.06, e * (s / 2 + t / 2) + t / 2, s / 2, 0.06, 0x3a2617, { stuff: SKIN.WOOD, skip: 'nf' });
      }
      DEVICE[kind]?.(K, s * 0.8);
    });
  });
}

/** Cloth in stripes over a door or a counter, from y on the wall down to y1 at `out`, with a cut hem and iron stays. */
export function awning(K, wall, l0, l1, y, y1, out, colors, { stripe = 0.42, stays = true, drop = 0.26 } = {}) {
  const n = Math.max(3, Math.round((l1 - l0) / stripe / 2) * 2 + 1);
  const at = (i, j) => {
    const l = l0 + ((l1 - l0) * i) / n;
    if (j < 3) {
      const t = j / 2;
      return wall.at(l, y + (y1 - y) * t - Math.sin(t * Math.PI) * 0.06, 0.03 + out * t);
    }
    return wall.at(l, y1 - drop, out + 0.05);
  };
  K.cloth(n, 3, at, (i) => colors[i % 2], { out: go(wall.n, UP, 1), seams: true });
  // The hem, cut in tongues.
  for (let i = 0; i < n; i++) {
    const [a, b] = [l0 + ((l1 - l0) * i) / n, l0 + ((l1 - l0) * (i + 1)) / n];
    K.next();
    K.of(SKIN.CLOTH, UP);
    const P = [wall.at(a, y1 - drop, out + 0.05), wall.at(b, y1 - drop, out + 0.05), wall.at((a + b) / 2, y1 - drop - 0.14, out + 0.055)];
    K.face(P, wall.n, colors[i % 2], { rims: [0, 1, 1] });
    K.face(P, go([0, 0, 0], wall.n, -1), shade(colors[i % 2], 0.72));
  }
  K.of();
  if (stays) {
    for (const l of [l0 + 0.05, l1 - 0.05]) {
      K.bar(wall.at(l, y - 0.02, 0), wall.at(l, y1 - 0.03, out), 0.04, 0.04, IRON_DARK, { stuff: SKIN.IRON });
      K.bar(wall.at(l, y1 - 0.75, 0), wall.at(l, y1 - 0.05, out * 0.9), 0.035, 0.035, IRON_DARK, { stuff: SKIN.IRON });
    }
    K.bar(wall.at(l0, y1 - 0.03, out), wall.at(l1, y1 - 0.03, out), 0.04, 0.04, IRON_DARK, { stuff: SKIN.IRON });
  }
}

/** Water falling in sheets from the lip of a bowl of radius r at height y into the one below. */
export function falls(K, r, y, drop, reach, n = 8, spin = 0) {
  for (let k = 0; k < n; k++) {
    const a = ((k + spin) / n) * TAU;
    const wide = Math.min(0.3, (r * 2.2) / n);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const P = (t, q) => {
      const l = r - 0.03 + reach * Math.sqrt(t);
      const w = wide * (1 - t * 0.35) * q;
      return [c * l - s * w, y - drop * t * t, s * l + c * w];
    };
    K.next();
    K.of(SKIN.ICE);
    for (let j = 0; j < 4; j++) for (const o of [1, -1]) K.face([P(j / 4, -0.5), P(j / 4, 0.5), P((j + 1) / 4, 0.5), P((j + 1) / 4, -0.5)], [c * o, 0.4 * o, s * o], j % 2 ? 0xbfe4f4 : 0x9ad2ec);
  }
  K.of();
}

/** Still water in a round basin of radius r, its surface at height y, deeper in colour toward the rim. */
export function pool(K, r, y, seed = 1, n = 24, tones = [0x8fd0ea, 0x5fb0d8, 0x4a9cc8]) {
  K.next();
  K.of(SKIN.ICE);
  for (let k = 0; k < n; k++) for (const [r0, r1, q] of [[0, 0.45, 0], [0.45, 0.8, 1], [0.8, 1, 2]]) {
    const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
    const p = (t, l) => [Math.cos(t) * r * l, y, Math.sin(t) * r * l];
    const pts = r0 ? [p(a, r0), p(b, r0), p(b, r1), p(a, r1)] : [[0, y, 0], p(b, r1), p(a, r1)];
    K.face(pts, UP, shade(tones[q], 0.97 + hash3(k, q, seed, 700) * 0.06));
  }
  K.of();
}

export { Wall, cross, fourWalls, go, hash3, len3, lerp3, plaster, shade, sub, timber, unit };
