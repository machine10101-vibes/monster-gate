/**
 * The cuts of the armours made or taken from the bosses of Castle Hollowmere and the Loomdeep: breastplates, jerkins,
 * long coats, robes, pauldrons, sleeves, gauntlets, greaves and boots, each drawn once and painted by the house
 * (grandHouse.js) that wears it. src/entities/armorGrand.js puts them together and sculpts what is each suit's own.
 *
 * Frames are regalia.js's: x across, z up, the front at -y, limbs for the right side. A `tex` is a house's surface,
 * fn(u, z, k).
 */
import { hash3 } from '../engine/voxel.js';
import { tone, lerp, prof } from './forgeKit.js';
import { wrapT } from './forgedBeasts.js';
import { trunk, dome, fingers } from './regalia.js';
import { at } from './grandHouse.js';


/**
 * A house's plate in larger, quieter pieces, for the suits whose stuff is all seams up close: broad facets, a line of
 * shadow and a line of light every `pitch`.
 */
export const calm = (H, { pitch = 8, seam = null, drop = 0.1 } = {}) => (u, z, k = 1) => {
  const v = wrapT(z + Math.abs(wrapT(u, 22) - 11) * drop * 3, pitch);
  return v < 0.7 ? at(H.hard, 0.1) : v < 1.5 ? (seam && hash3(Math.floor(u / 7), Math.floor(z / pitch), 3, 95) > 0.45 ? seam : H.M(at(H.hard, 0.86))) : H.M(tone(at(H.hard, hash3(Math.floor(u / 5), Math.floor(z / pitch), 1, 95) > 0.6 ? 0.56 : 0.42), k * (0.94 + (v / pitch) * 0.14)));
};

/* ------------------------------ the trunk ------------------------------ */

/** Hems: how far a cloth's foot stands above its lowest point at `u` along it. */
export const HEM = {
  straight: () => 0,
  torn: (u) => hash3(Math.floor(u / 2.6), 7, 0, 91) * 5 + Math.abs(wrapT(u, 2.6) - 1.3) * 1.2,
  scallop: (u) => (1 - Math.sin((wrapT(u, 6) / 6) * Math.PI)) * 2.6,
  tongues: (u) => 7 - (1 - Math.abs(wrapT(u, 5) / 2.5 - 1)) * (3 + hash3(Math.floor(u / 5), 2, 0, 92) * 4),
  wave: (u) => 2.4 + Math.sin(u * 0.62) * 1.7 + Math.sin(u * 0.27 + 1) * 0.9,
  points: (u) => Math.abs(wrapT(u, 7.4) - 3.7) * 1.5,
};

const beltRow = (H, u, z, top, dark) => (z < 0.9 || z > top - 0.9 ? H.trimT() : wrapT(u + 3, 6) < 0.9 ? dark : Math.hypot(wrapT(u + 3, 6) - 3.4, z - top / 2) < 1.1 ? H.trimT(1.2) : tone(H.extra[1], 0.95));

/** A breastplate over lames, `side` laced under the arms. `belly` paints the lames, `breast` the plate. */
export function cuirass(f, H, { breast = H.plate, belly = null, side = H.soften, rise = 0.2, seam = true, spine = null, full = 0 } = {}) {
  const lame = belly ?? ((u, z) => { const v = wrapT(z, 3.6); return v < 0.7 ? H.trimLo : v > 2.8 ? H.M(at(H.hard, 0.85)) : H.M(at(H.hard, 0.46)); });
  trunk(f, 0, 38, prof([0, 16.9], [11, 16.7], [24, 17.9], [34, 17.6], [38, 13.6]), prof([0, 14.9], [9, 14.9], [12, 13.4], [17, 13.6], [24, 16.4 + full], [31, 15.8 + full], [38, 11.6]), prof([0, 14.9], [12, 14.2], [26, 15.2], [38, 11.6]), (p) => {
    const ax = Math.abs(p.u), z = p.z;
    if (z < 8.8) return beltRow(H, p.u, z, 8.8, H.dark);
    if (ax > 14.5 && ax < 19.5) return Math.abs(ax - 17) > 2 ? H.trimLo : side(p.u, z, 0.85);
    if (z > 35.8) return H.trimT();
    if (!p.front) return ax < 1.4 ? (spine ? spine(z) : H.trimLo) : breast(p.u, z, 0.95);
    const foot = 19.4 + ax * rise - Math.max(0, 4 - ax) * 0.5;
    if (z < foot - 0.7) return ax < 0.5 ? H.trimLo : lame(p.u, z + ax * 0.16);
    if (z < foot + 1.5) return z < foot + 0.4 ? H.dark : H.trimT(1.1);
    if (seam && ax < 0.5) return H.trimLo;
    return breast(p.u, z, 1.02 + Math.max(0, z - 26) * 0.012);
  }, { core: H.dark });
}

/** A jerkin: `tex` all over, laced down the sides, straps crossed on it if `cross`, buttoned down the front if `buttons`. */
export function jerkin(f, H, { tex = H.soften, cross = null, buttons = 0, lace = true, belt = true } = {}) {
  trunk(f, 0, 38, prof([0, 16.9], [11, 16.6], [24, 17.5], [34, 17.4], [38, 13.6]), prof([0, 14.9], [9, 14.9], [12, 13.4], [24, 15.2], [31, 14.8], [38, 11.4]), prof([0, 14.9], [12, 14], [26, 14.8], [38, 11.4]), (p) => {
    const ax = Math.abs(p.u), z = p.z;
    if (belt && z < 7.6) return beltRow(H, p.u, z, 7.6, H.dark);
    if (lace && ax > 14 && ax < 19) { const v = wrapT(z, 4.4) / 4.4, w = (ax - 14) / 5; return Math.abs(ax - 14) < 0.7 || Math.abs(ax - 19) < 0.7 ? H.trimLo : Math.abs(v - w) < 0.11 || Math.abs(v - 1 + w) < 0.11 ? H.trimT() : H.dark; }
    if (cross) { const s = Math.abs(ax - (z - 12) * 0.56); if (z > 9 && s < 2) return s < 0.6 && wrapT(z, 4) < 1.2 ? H.trimT(1.15) : s > 1.4 ? tone(cross, 0.7) : cross; }
    if (buttons && p.front) { if (Math.abs(p.u - 1) < 0.45) return H.dark; for (const b of buttons === 2 ? [-3.6, 5.6] : [3]) if (Math.hypot(p.u - b, wrapT(z, 5) - 2.5) < 1.1) return H.trimT(1.15); }
    return tex(p.u, z, 1);
  }, { core: H.dark });
}

/** A gown: a bodice of `tex`, a girdle, laced or lapped in front. */
export function gown(f, H, { tex = H.soften, lace = false, lap = false, girdle = null, slim = 0 } = {}) {
  trunk(f, 0, 38, prof([0, 16.8], [11, 16.4 - slim], [24, 17.3], [34, 17], [38, 13.4]), prof([0, 14.8], [9, 14.4 - slim], [12, 13.2 - slim], [24, 14.8], [38, 11.2]), prof([0, 14.8], [12, 13.8], [38, 11.2]), (p) => {
    const ax = Math.abs(p.u), z = p.z;
    if (z < 7.4 && z > 0.6) return girdle ? girdle(p.u, z) : z > 6.4 || z < 1.6 ? H.trimT() : wrapT(p.u, 3.4) < 0.7 ? H.dark : H.trimT(0.8);
    if (lace && p.front && ax < 4.4 && z < 30) { const v = wrapT(z, 4) / 4, w = ax / 4.4; return ax > 3.7 ? H.trimT() : Math.abs(v - w) < 0.13 || Math.abs(v - 1 + w) < 0.13 ? H.trimT(1.1) : H.dark; }
    if (lap && p.front && Math.abs(p.u + (z - 24) * 0.44) < 0.9) return H.trimT();
    return tex(p.u, z, 1);
  }, { core: H.dark });
}

/** The collar: iron standing round the neck, higher behind by `back`. */
export function gorget(f, H, { tex = H.plate, h = 38.6, back = 0.34, r = 8, flare = 0.14 } = {}) {
  f.fill(-19, -19, 33, 19, 19, h + 12, (x, y, z) => { const q = Math.hypot(x, y * 1.06), top = h + Math.max(0, y) * back - Math.max(0, -y) * 0.14, i = r + (z - 33) * flare; return q > i && q < Math.max(i + 1.8, 12 - (z - 33) * 0.06) && z < top ? (z > top - 1 ? H.trimT(1.1) : z > top - 1.8 ? H.trimLo : tex(Math.atan2(y, x) * 11, z, 1.05)) : null; });
}
/** A ruff of fur, down or petals standing round the shoulders: `n` locks of length `l`. */
export function ruff(f, { n = 26, l = 9, r = 11, z = 37, w = 2.4, cols, up = 0.3, gap = 0 }) {
  for (const [row, k] of [[0, 1], [1, 0.78]]) for (let i = 0; i < n; i++) {
    const a = ((i + row * 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    if (gap && s < -0.5 && Math.abs(c) < gap) continue;
    const L = l * k * (0.86 + hash3(i, row, 0, 93) * 0.3), c0 = cols[Math.floor(hash3(i, row, 1, 93) * cols.length)];
    f.tube([[c * r, s * r * 0.9, z + row * 1.6], [c * (r + L * 0.62), s * (r + L * 0.62) * 0.9, z + row * 1.6 + L * up], [c * (r + L), s * (r + L) * 0.9, z + row * 1.6 + L * up - L * 0.42]], [w, 0.4], (t) => tone(c0, 0.8 + t * 0.4));
  }
}

/** Tassets: plates hung from the belt, `foot(q, w)` the shape of their lower edge. */
export function tassets(f, H, { tex = H.plate, w = 7.3, z0 = -19, foot = null, gap = true, edge = null } = {}) {
  trunk(f, z0, 1.4, (z) => 17.4 - z * 0.14, (z) => 15.4 - z * 0.12, (z) => 15.4 - z * 0.12, (p) => {
    const k = Math.floor((p.u + w / 2) / w), q = Math.abs(wrapT(p.u + w / 2, w) - w / 2), z = p.z, lo = z0 + 1.4 + (foot ? foot(q, w / 2) : q * 0.9);
    if (gap && k === 0 && p.front) return null;
    if (q > w / 2 - 0.4 || z < lo) return null;
    if (z < lo + 1.2) return edge ? edge(p.u) : H.trimT(1.15);
    if (q > w / 2 - 1.1) return H.trimT();
    if (Math.abs(z + 6.4) < 0.6) return H.trimLo;
    if (Math.hypot(q - 2.1, z + 2.6) < 0.9) return H.trimT(1.2);
    return tex(p.u, z, z > -6.4 ? 1.1 : 1);
  }, { inner: 1.5 });
}
/** A skirt of strips: `tex` and `alt` by turns, a stud in each. */
export function strips(f, H, { tex = H.soften, alt = null, w = 5.6, foot = -11, gap = 0, edge = null } = {}) {
  trunk(f, foot - 7, 1, (z) => 17 - z * 0.1, (z) => 15.2 - z * 0.1, (z) => 15.2 - z * 0.1, (p) => {
    const k = Math.floor(p.u / w), q = Math.abs(wrapT(p.u, w) - w / 2), lo = foot - hash3(k, 3, 0, 94) * 5 + Math.max(0, q - 0.6) * 1.5;
    if (gap && p.front && Math.abs(p.u) < gap) return null;
    if (q > w / 2 - 0.35 || p.z < lo) return null;
    return p.z < lo + 1.1 ? edge ?? H.trimLo : q > w / 2 - 0.95 ? H.dark : Math.hypot(q, p.z - lo - 3.6) < 0.9 ? H.trimT(1.1) : k & 1 && alt ? alt(p.u, p.z, 1) : tex(p.u, p.z, 1);
  }, { inner: 1.4 });
}
/** The fall of a long coat or a robe, from the belt to z0. `open` leaves the front free; `edge(e, u, z)` paints the hem. */
export function fall(f, H, { tex = H.soften, z0 = -36, open = 5.6, spread = 0.24, hem = HEM.straight, edge = null, trim = null, vent = 0, inner = 1.7 } = {}) {
  trunk(f, z0 - 1, 1, (z) => 17 - z * spread, (z) => 15 - z * spread * 0.9, (z) => 15 - z * spread, (p) => {
    const ax = Math.abs(p.u), e = p.z - z0 - hem(p.u), o = open ? open - p.z * 0.06 : 0;
    if (e < 0 || (p.front && ax < o)) return null;
    if (vent && !p.front && Math.abs(p.x) < vent - p.z * 0.05 && p.z < -8) return null;
    if (e < 3 && edge) { const c = edge(e, p.u, p.z); if (c !== null) return c; }
    if (trim !== null && p.front && ax < o + 1.4) return trim;
    return tex(p.u, p.z, 1);
  }, { inner, pow: 2.3 });
}
/** A short mantle over the shoulders, from the neck out to `r`. */
export function mantle(f, H, { tex = H.soften, r = 20.4, z0 = 24, hem = HEM.straight, edge = null, open = 0, inner = 2 } = {}) {
  const w = (a, b) => (z) => lerp(a, b, ((Math.max(z, z0) - z0) / (40 - z0)) ** 1.5);
  trunk(f, z0, 40, w(r, 11), w(r - 3, 10.4), w(r - 3, 10.4), (p) => {
    const e = p.z - z0 - 0.4 - hem(p.u) * 0.7 - (p.front ? Math.max(0, open - Math.abs(p.u) * 0.9) : 0);
    if (e < 0) return null;
    if (edge && e < 2) { const c = edge(e, p.u, p.z); if (c !== null) return c; }
    return tex(p.u, p.z, 1);
  }, { inner, pow: 2.3 });
}
/** A strip of cloth hung down the front from z1 to z0, `paint(x, z, down)`, `w` half wide. */
export function stole(f, { z1 = 24, z0 = -34, w = 5.4, cx = 0, y = 0, spread = 0.22, point = 1.2, paint, thick = 0.85 }) {
  f.fill(cx - w - 1, -28, z0 - 1, cx + w + 1, -11, z1, (x, yy, z) => {
    const u = x - cx, ax = Math.abs(u), s = (z > 9 ? -15.4 : z > 0 ? -15.6 : -15.8 + z * spread) + y + Math.abs(x) * 0.02, foot = z0 + ax * point;
    return ax > w || yy < s - thick || yy > s + thick || z < foot ? null : paint(u, z, z - foot);
  });
}
/** Two flat breast panels meeting at the front, for wings and lapels: fn(x, z) gives a colour or null. */
export const onBreast = (f, fn, z0 = 10, z1 = 38) => f.face(-15, z0, 15, z1, (x, z, y) => (y < 0 ? fn(x, z) : null));

/* ------------------------------ arms ------------------------------ */

/** Lames down the upper arm. */
export const armLames = (f, H, { tex = H.plate, z0 = -13, pitch = 5 } = {}) => f.lathe(z0, 3, (z) => 12.6 + wrapT(z - z0, pitch) * 0.24, (z, ang, q, x) => (x < -7 ? null : wrapT(z - z0, pitch) > pitch - 0.9 ? H.trimT() : wrapT(z - z0, pitch) < 0.7 ? H.trimLo : tex(ang * 12, z, 1)), { cx: 1, cy: 1 });
/** A pauldron: a shell over the shoulder, cut off at `foot(ang)`. */
export function pauldron(f, H, { tex = H.plate, r = [13.4, 13.4, 11.6], z = 4, foot = null, rim = true, pow = 2.2, x: cx = 1.6 } = {}) {
  f.orb(cx, 1, z, r[0], r[1], r[2], (dx, dy, dz, x, y, zz) => {
    const ang = Math.atan2(dy, dx), lo = z - 5.4 + (foot ? foot(ang) : 0);
    if (zz < lo || x < -9) return null;
    if (rim && zz < lo + 1.3) return H.trimT(1.1);
    if (rim && zz < lo + 2) return H.trimLo;
    return tex(ang * 12.6, zz * 1.1, 1 + dz * 0.06);
  }, pow);
}
/** Down the arm in cloth: `foot` the lowest, `hem` its edge. */
export function sleeve(f, H, { tex = H.soften, z0 = -14, hem = HEM.straight, edge = null, puff = 0 } = {}) {
  const r = puff ? prof([z0 - 1, 11.6], [z0 + 3, 12.2 + puff * 0.4], [2, 14 + puff], [8, 12.4 + puff * 0.8], [12, 8.4], [13, 3]) : prof([z0 - 1, 14.6], [2, 14], [8, 12.4], [11.4, 9], [13, 3]);
  f.lathe(z0 - 1, 13, r, (z, ang, q, x) => { const a = ang * 12, e = z - z0 - hem(a) * 0.7; return e < 0 || x < -9 || (q < 0.84 && z < -6) ? null : (edge && e < 2.4 ? edge(e, a, z) : null) ?? tex(a, z, 1); }, { cx: 1, cy: 1 });
}
/** A vambrace of plate; `lit` cuts a slot of the house's fire in the outside of it. */
export const vambrace = (f, H, { tex = H.plate, slot = false, wide = 0 } = {}) => f.lathe(-14, 0, prof([-14, 9.3], [-11.6, 8.8], [-4, 9.5 + wide], [0, 9.9 + wide]), (z, ang) => (slot && Math.abs(ang) < 0.12 && z > -11 && z < -3 ? H.fire(0.9 - Math.abs(ang) * 4) : slot && Math.abs(ang) < 0.24 && z > -11.8 && z < -2.2 ? H.trimLo : z < -13 || z > -1 ? H.trimT() : tex(ang * 8, z, 1)), { cy: 1 });
/** A leather bracer, buckled. */
export const bracer = (f, H, { tex = H.soften, straps = [-10.4, -4] } = {}) => f.lathe(-14, 0, prof([-14, 8.7], [-11, 8.3], [-3, 8.9], [0, 9.5]), (z, ang) => { if (z < -13 || z > -1) return H.trimLo; const s = straps.find((q) => Math.abs(z - q) < 1.4); return s !== undefined ? (Math.abs(ang) < 0.18 ? H.trimT(1.15) : Math.abs(z - s) > 0.9 ? H.dark : H.extra[1]) : tex(ang * 8, z, 1); }, { cy: 1 });
/** A wide cuff falling past the hand. */
export const cuff = (f, H, { tex = H.soften, foot = -18, hem = HEM.straight, edge = null, wide = 14.6 } = {}) => f.lathe(foot - 4, 1, prof([foot - 4, wide], [-12, wide - 3.2], [1, 8.8]), (z, ang, q) => { const a = ang * 11, e = z - foot - hem(a) * 0.6 + Math.max(0, Math.sin(ang)) * 3; return e < 0 || (q < 0.84 && z < -9) ? null : (edge && e < 2.6 ? edge(e, a, z) : null) ?? tex(a, z, 1); }, { cy: 1.4 });
/** Gloves and gauntlets. `finger(t, i, e)` paints a finger, `back` the back of the hand (null for none). */
export function glove(f, H, { finger, back = H.plate, r = 2.3, knuckle = null, band = true } = {}) {
  fingers(f, finger, r);
  if (back) f.lathe(-7.4, 0.6, prof([-7.4, 7.4], [-4, 8.5], [0.6, 8]), (z, ang, q, x) => (x < 1.6 ? null : back(ang * 8, z, 1.1)), { cy: 1 });
  if (band) f.lathe(-1.8, 0.6, 8.7, (z, ang) => (Math.abs(z + 0.6) > 0.8 ? H.trimT() : wrapT(ang * 2.55, 1) < 0.2 ? H.trimT(1.2) : H.trimLo), { cy: 1 });
  if (knuckle) for (const y of [-5.2, -0.9, 3.4, 7.7]) knuckle(y);
}
/** Fingers in lames of plate, a point of light at each knuckle. */
export const plated = (H, light = true) => (t, i, e) => { const j = wrapT(t * 6 + (i & 1) * 0.3, 1); return light && Math.abs(t - 0.4) < 0.035 && e < 0.5 ? H.fire(0.9) : j < 0.2 ? H.trimLo : j < 0.36 ? H.M(at(H.hard, 0.8)) : H.M(at(H.hard, 0.42)); };
/** Fingers in leather, stitched, tipped with `tip`. */
export const gloved = (H, tip = H.dark, ramp = H.soft) => (t, i, e) => (t > 0.86 ? tip : wrapT(t * 5, 1) < 0.16 ? at(ramp, 0.2) : e < 0.24 && wrapT(t * 15, 1) < 0.4 ? H.trimT() : tone(at(ramp, 0.5), 0.94 + (i & 1) * 0.1));
/** Fingers wrapped, a ring on `n` of them. */
export const wrapped = (H, ramp = H.soft, n = 2) => (t, i) => (Math.abs(t - 0.36) < 0.05 ? (i === n ? H.fire(0.85) : H.trimT()) : wrapT(t * 9 + i * 0.4, 1) < 0.22 ? at(ramp, 0.2) : at(ramp, 0.6));

/* ------------------------------ legs ------------------------------ */

export const cuisse = (f, H, { tex = H.plate } = {}) => f.lathe(-26, -6, prof([-26, 9.9], [-6, 10.8]), (z, ang, q, x, y) => (y > 3 || x < -6 ? null : z < -25 || Math.abs(y - 2.4) < 0.6 ? H.trimT() : tex(ang * 9, z, 1)), { cx: 1, cy: 0.6 });
export const legStraps = (f, H, { at: rows = [-11, -19] } = {}) => { for (const z of rows) f.lathe(z - 1.5, z + 1.5, 10.4, (q, ang) => (wrapT(ang * 1.6, 1) < 0.14 ? H.trimT(1.15) : Math.abs(q - z) > 1 ? H.dark : H.extra[1]), { cx: 1, cy: 0.6 }); };
/** A greave with a line of light down the shin, and a cap over the knee. */
export function greave(f, H, { tex = H.plate, slot = true, cap = [7.4, 5.6, 7], round = 2.3 } = {}) {
  f.lathe(-23, -4, prof([-23, 9.8], [-14, 10.4], [-4, 9.6]), (z, ang, q, x, y) => {
    if (y > 4) return null;
    const u = Math.abs(x - 1);
    if (slot && y < 0 && u < 0.8 && z > -21 && z < -8) return H.fire(1 - u * 0.7);
    if (slot && y < 0 && u < 1.6) return H.trimLo;
    if (z < -22 || y > 3.2) return H.trimT();
    return tex(ang * 10, z, 1.04);
  }, { cx: 1, cy: 0.4 });
  if (cap) f.orb(1, -7.4, 0.4, cap[0], cap[1], cap[2], (dx, dy, dz, x, y, z) => (Math.hypot(dx, dz) > 0.84 ? H.trimT(1.05) : tex(x, z, 1.14)), round);
}
/** Leather over the knee, a strap above and below the calf. */
export function kneeGuard(f, H, { tex = H.soften, shin = null } = {}) {
  if (shin) f.lathe(-22, -5, prof([-22, 9.6], [-14, 10.2], [-5, 9.4]), (z, ang, q, x, y) => (y > 4 ? null : y > 3.2 || z < -21 ? H.trimLo : shin(ang * 10, z, 1)), { cx: 1, cy: 0.4 });
  f.orb(1, -5.4, -0.6, 8, 6, 7, (dx, dy, dz, x, y, z) => (Math.abs(Math.hypot(dx, dz) - 0.86) < 0.08 ? H.trimT() : tex(x, z, 1.05)), 2.3);
  for (const z of [-9.6, -17]) f.lathe(z - 1.3, z + 1.3, 10.3, (q, ang) => (wrapT(ang * 1.6 + 0.3, 1) < 0.14 ? H.trimT(1.15) : Math.abs(q - z) > 0.8 ? H.dark : H.extra[1]), { cx: 1, cy: 0.2 });
}
/** Under-skirts in tiers. `paint(i)` gives each tier's surface. */
export function tiers(f, H, { paint = () => H.soften, hem = HEM.scallop, edge = null, rows = [[4, 10], [-6, 11], [-14, 12]] } = {}) {
  rows.forEach(([top, r], i) => f.lathe(top - 11, top, (z) => r + (top - z) * 0.09, (z, ang) => { const a = ang * 11, e = z - top + 11 - hem(a + i * 3) * 0.5; return e < 0 ? null : (edge && e < 1.6 ? edge(e, a, z) : null) ?? paint(i)(a, z, 1); }, { cx: 1, cy: 0.4 }));
}

/* ------------------------------ feet ------------------------------ */

/** A boot: `toe` how it ends ('round', 'point' or 'square'); `top` how high it is turned down (0 for none). */
export function boot(f, H, { tex = H.soften, sole = H.dark, toe = 'round', top = 6, turn = H.soften, straps = true, cap = null } = {}) {
  const l = toe === 'point' ? 9.4 : toe === 'square' ? 7.4 : 5.8, y0 = toe === 'point' ? -9 : -11;
  f.fill(-9, -21, -8.2, 11, 10.6, 1.4, (x, y, z) => {
    const u = x - 1, h = y < -5 ? 0.8 + (y + 5) * 0.36 : 0.8, q = (Math.abs(u) / 8.8) ** (toe === 'point' ? 2.8 : 3.6) + (y < y0 ? ((y - y0) / l) ** (toe === 'square' ? 6 : 2) : y > 5 ? ((y - 5) / 4.8) ** 2 : 0);
    if (q > 1 || z > h) return null;
    if (z < -7) return sole;
    if (cap && y < -10.4) return Math.abs(y + 10.8) < 0.5 ? H.trimT(1.1) : cap(u, y, 1.05);
    if (straps && (Math.abs(y + 6) < 1.4 || Math.abs(y + 1) < 1.4)) return Math.abs(u) < 1.4 ? H.trimT(1.15) : Math.abs(wrapT(y + 7.4, 5) - 1.4) > 0.9 ? H.dark : H.extra[1];
    return z < -5.6 && z > -6.4 ? H.trimLo : tex(u, z + y * 0.6, 1);
  });
  if (top) f.lathe(-0.6, top, prof([-0.6, 11.2], [top * 0.6, 10.6], [top, 9.8]), (z, ang) => (z < 0.4 || z > top - 0.8 ? H.trimLo : turn(ang * 11, z, 1.05)), { cx: 1 });
}
/** A sabaton in lames. */
export function sabaton(f, H, { tex = null, sole = H.dark, ring = true } = {}) {
  f.fill(-9, -18, -8.2, 11, 10.6, 3, (x, y, z) => {
    const u = x - 1, w = y < -10 ? 9.2 : 8.8, h = y < -6 ? 1.4 + (y + 6) * 0.42 : 2.4, q = Math.abs(u) / w;
    if (q > 1 || z > h || q ** 4 + (y > 6 ? ((y - 6) / 4.4) ** 2 : y < -12 ? ((y + 12) / 5.6) ** 2 : 0) > 1) return null;
    if (z < -7.2) return sole;
    if (z > h - 0.9) return H.trimT();
    const v = wrapT(y, 5);
    return tex ? tex(u, y, z < -5 ? 0.82 : 1.05) : v < 0.8 ? H.trimLo : v < 1.7 ? H.M(at(H.hard, 0.85)) : tone(H.M(at(H.hard, 0.46)), z < -5 ? 0.82 : 1.05);
  });
  if (ring) f.lathe(1.6, 3.6, 9, H.trimT(), { cx: 1 });
}

/* ------------------------------ heads ------------------------------ */

/** A hood open at the face, `w` the half width of the opening; hollowed behind it. `rim` paints the lip. */
export function hood(f, H, { tex = H.soften, z0 = -8, top = 30, w = 9.8, zc = 10, up = 9, down = 15, rim = null, crown = 1.7, wide = 14.4, deep = 16.4, back = 15.6, flare = 0.02 } = {}) {
  dome(f, z0, 13, top, wide, deep, back, (p) => {
    const ax = Math.abs(p.u), o = Math.hypot(ax / (w * 1.02), (p.z - zc) / (p.z < zc ? down : up));
    if (p.front && o < 1) return null;
    if (p.front && o < 1.15) return rim ?? H.trimT();
    if (p.z < z0 + 1.2) return H.trimLo;
    return tex(p.u, p.z, 1);
  }, { core: H.dark, crown, flare: (z) => (z < 8 ? (8 - z) * flare : 0) });
  f.fill(-w - 1, -deep - 2, z0, w + 1, -2, zc + up + 1, (x, y, z) => (Math.hypot(x / w, (z - zc) / (z < zc ? down : up) / 0.97) < 1 ? 0 : null));
}
/** A closed helm. `face(ax, z, p)` returns a colour, null or 0 to cut through, or undefined for plain plate. */
export function helm(f, H, { tex = H.plate, z0 = 0, brow = 15, top = 27.6, w = 13.4, front = 14.8, back = 13.8, face = () => undefined, band = true, pow = 2.1, ribs = 5 } = {}) {
  dome(f, z0, brow, top, w, front, back, (p) => {
    if (p.front) { const c = face(Math.abs(p.u), p.z, p); if (c !== undefined) return c; }
    if (band && Math.abs(p.z - brow - 0.4) < 1.5) return Math.abs(p.z - brow - 0.4) > 1 ? H.trimLo : wrapT(p.u, 4.4) < 1.1 ? H.trimT(1.25) : H.trimT(0.9);
    if (ribs && p.z > brow) { const q = wrapT(Math.atan2(p.x, -p.y) * (ribs / 6.283) + 0.5, 1); if (q < 0.05 || q > 0.95) return H.trimT(); }
    if (p.z < z0 + 1.2) return H.trimT();
    return tex(p.u, p.z, p.front ? 1.05 : 0.96);
  }, { core: H.dark, skin: 2.6, pow, flare: (z) => (z < 3 ? -(3 - z) * 0.03 : 0) });
}
/** A slot of the house's fire: how far inside an eye of half width `a`, half height `b` at (x, z), slanted by `s`. */
export const slit = (H, ax, z, cx, cz, a, b, s = 0, deep = false, d = 0) => { const e = Math.hypot((ax - cx) / a, (z - cz - (ax - cx) * s) / b); return e < 1 ? (deep && d < 1.4 ? 0 : H.fire(1.05 - e * 0.65)) : e < 1.3 ? H.trimLo : undefined; };
/** A hat: brim `r` out at z, crown `h` high, `band` round it. */
export function hat(f, { z = 16, r = 22, h = 17, w = 12.4, taper = 0.94, tex, band, brim = tex, droop = 0, wave = 0, top = 0 }) {
  f.fill(-r - 2, -r - 2, z - droop - 3, r + 2, r + 2, z + 4, (x, y, zz) => { const q = Math.hypot(x, y), a = Math.atan2(y, x), at0 = z - droop * Math.max(0, (q - w) / (r - w)) ** 1.6 + Math.sin(a * 2 + 0.6) * wave * (q / r); return q > r + Math.sin(a * 5) * wave * 0.4 || Math.abs(zz - at0 - 0.8) > 0.9 ? null : brim(a * 14, q, q > r - 1.4 ? 0.8 : zz > at0 + 0.8 ? 1.05 : 0.8); });
  f.lathe(z, z + h, (q) => { const t = (q - z) / h; return w * lerp(1, taper, t) * (top && t > 1 - top ? Math.sqrt(Math.max(0.05, 1 - ((t - 1 + top) / top) ** 2 * 0.7)) : 1); }, (q, ang) => (q < z + 4.6 && q > z + 1 ? band(ang * w, q) : tex(ang * w, q, q > z + h - 1 ? 1.12 : 1)));
}
