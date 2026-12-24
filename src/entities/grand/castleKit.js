import { hash3 } from '../../engine/voxel.js';
import { BLOOD } from '../../data/grandBosses.js';
import { lit, met, tone, blend, lerp, smooth, horn } from '../forgeKit.js';
import { wrapT } from '../forgedBeasts.js';

/**
 * What Castle Sangrave's armour and weapons are made of (src/data/sangraveGear.js has the brief of each): fluted
 * silver, black iron, crimson velvet, black cloth, roses and thorn. The shapes are forgeKit.js's and the frames
 * regalia.js's; armour paints in broad steps, so that a whole suit stays light.
 */
export const C = {
  silverLo: 0x4a4f64, silverDim: 0x737990, silver: 0x8b91a8, silverMid: 0xa5abc0, silverHi: 0xd0d5e6,
  ironLo: 0x211d28, iron: 0x3a3642, ironMid: 0x55505f, ironHi: 0x8c8798, edge: 0xdcdae6,
  velvetLo: 0x4a0a18, velvet: 0x8c1628, velvetMid: 0xae1e32, velvetHi: 0xd8405a,
  clothLo: 0x19151d, cloth: 0x2a2430, clothHi: 0x443a4a,
  oxLo: 0x3a0c14, ox: 0x6a1a22, oxHi: 0x9a3036,
  linenLo: 0xb0a698, linen: 0xe0d6c8, linenHi: 0xfaf4ea,
  boneLo: 0x8a7a60, bone: 0xd0c0a0, boneHi: 0xf2e8d0,
  thornLo: 0x1a2416, thorn: 0x34482a, thornHi: 0x5c7844, briar: 0x2a2024, briarHi: 0x5a4640,
  roseLo: 0x7a0c1c, rose: 0xc81c34, roseHi: 0xff6a74,
  bloodDeep: BLOOD.bloodDeep, blood: BLOOD.blood, bloodHi: BLOOD.bloodHi, white: BLOOD.white,
  candle: BLOOD.candle, candleHi: BLOOD.candleHi, wax: 0xf2e6cc, waxLo: 0xcbb894,
  stoneLo: 0x47434e, stone: 0x716c78, stoneHi: 0x9a95a0, lichen: 0x8a9a5a, moss: 0x55663a, bronzeLo: 0x2c5648, bronze: 0x4f8a72, bronzeHi: 0xb08a4a,
};
const TAU = Math.PI * 2;
export const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);
/** A shade in steps, so that neighbours fall in with each other and mesh into few faces. */
export const step = (v, by = 0.08) => Math.round(v / by) * by;
/** Blood that is still running, by heat: 0 at the edge of it, 1 in the middle. */
export const wet = (h) => lit(h > 0.8 ? 0xff8a7a : h > 0.45 ? C.blood : h > 0.15 ? 0xa00c20 : C.bloodDeep);

/* ------------------------------ metal ------------------------------ */

/** Plain silver, in broad facets of two tones. */
export const silver = (x, y, z, k = 1) => met(tone(noise(x, y, z, 4, 11) > 0.72 ? C.silverMid : C.silver, k));
/** Silver in flutes that run up a piece, `every` apart; `u` is the way across them. The grooves are shallow: a suit is mostly plain metal. */
export const fluted = (u, every = 4.6, k = 1) => {
  const v = wrapT(u, every);
  return met(v < 0.85 ? tone(C.silverDim, k) : v > every - 0.85 ? tone(C.silverMid, k) : tone(C.silver, k));
};
/** Silver lames `every` tall, each lapped over the next, with a bright lip; `u` breaks them into flutes. */
export const lames = (z, u, every, k = 1) => {
  const v = wrapT(z, every) / every;
  return v > 0.84 ? met(tone(C.silverHi, k)) : v < 0.14 ? met(C.silverLo) : fluted(u, 5, (v > 0.5 ? 1.04 : 0.96) * k);
};
/** Black iron, beaten. */
export const iron = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.4, 12); return met(tone(n > 0.76 ? C.ironMid : n < 0.16 ? C.ironLo : C.iron, k)); };
export const ironLames = (z, u, every, k = 1) => {
  const v = wrapT(z, every) / every;
  return v > 0.86 ? met(C.ironHi) : v < 0.14 ? met(C.ironLo) : iron(u, Math.floor(z / every) * 3.4, 0, (v > 0.5 ? 1.08 : 0.95) * k);
};
export const rivet = (f, x, y, z, r = 1.1, hi = C.silverHi, lo = C.silverMid) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => met(dx + dz < -0.2 ? lo : hi));

/* ------------------------------ cloth ------------------------------ */

/** Velvet hanging in folds: `u` across it, `t` 0 at the top to 1 at the hem. */
export const velvet = (u, t = 0.4, k = 1, folds = 0.95) => {
  const f = Math.sin(u * folds + Math.sin(t * 5) * 0.8);
  return tone(f > 0.55 ? C.velvetMid : f < -0.6 ? C.velvetLo : C.velvet, step((1.06 - t * 0.22) * k));
};
export const black = (u, t = 0.4, k = 1, folds = 0.95) => {
  const f = Math.sin(u * folds + Math.sin(t * 5 + 1) * 0.8);
  return tone(f > 0.6 ? C.clothHi : f < -0.55 ? C.clothLo : C.cloth, step((1.1 - t * 0.2) * k));
};
/** Oxblood leather: supple, a crease here and there. */
export const oxblood = (u, z, seed = 0, k = 1) => {
  const crease = Math.abs(wrapT(z + Math.sin(u * 0.5 + seed) * 1.3, 9) - 4.5) < 0.3 && noise(u, z, seed, 5, 14) > 0.6;
  const n = noise(u, z, seed, 4, 15);
  return tone(crease ? C.oxLo : n > 0.8 ? blend(C.ox, C.oxHi, 0.45) : C.ox, step(k));
};
/** How ragged a torn hem is at `u`: units short of its full length. */
export const torn = (u, w = 4.6, deep = 6, seed = 1) => { const k = Math.floor(u / w), q = Math.abs(wrapT(u, w) / w - 0.5) * 2; return hash3(k, seed, 0, 16) * deep + q * 2.4; };

/* ------------------------------ roses and thorns ------------------------------ */

/**
 * A cane along `pts` with a thorn every so often, each leaning on along it. `out` is the way they stand off; without
 * one they stand all round. `r` may be a function of 0..1 along it. Returns nothing: it is drawn.
 */
export function vine(f, pts, r = 0.9, { every = 5, thorn = 2.6, lo = C.silverLo, mid = C.silverMid, hi = C.silverHi, metal = true, out = null, seed = 1 } = {}) {
  const M = metal ? met : (c) => c;
  f.tube(pts, r, (t, q, x, y, z, side) => M(tone(side > 0 ? hi : mid, wrapT(t * pts.length * 5, 1) < 0.2 ? 0.8 : 1)));
  const P = smooth(pts, 8);
  let acc = every * 0.5, n = 0;
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]];
    const wide = typeof r === 'function' ? r(i / (P.length - 1)) : r;
    const d = b.map((v, k) => v - a[k]);
    const l = Math.hypot(...d) || 1;
    acc += l;
    if (acc < every) continue;
    acc = 0;
    n++;
    const e = d.map((v) => v / l);
    let s = out;
    if (!s) {
      // Round the cane, a third of a turn on from the last.
      const ref = Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const u = [e[1] * ref[2] - e[2] * ref[1], e[2] * ref[0] - e[0] * ref[2], e[0] * ref[1] - e[1] * ref[0]];
      const ul = Math.hypot(...u) || 1;
      const v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
      const w = n * 2.1 + seed;
      s = [0, 1, 2].map((k) => (u[k] * Math.cos(w) + v[k] * Math.sin(w)) / ul);
    }
    const root = b.map((v, k) => v + s[k] * wide * 0.5);
    const tip = b.map((v, k) => v + s[k] * (wide + thorn) + e[k] * thorn * 0.7);
    f.tube([root, root.map((v, k) => lerp(v, tip[k], 0.5) + s[k] * thorn * 0.1), tip], [Math.max(0.7, wide * 0.85), 0.25], (t) => M(t > 0.62 ? hi : t > 0.25 ? mid : lo));
  }
}

/**
 * A rose, open toward (nx, ny, nz) (one of the axes): a tight heart, then rings of petals, each lighter at its lip.
 * `cols` [deep, petal, lip]; `glow` lights the heart.
 */
export function bloom(f, x, y, z, r, { to = [0, -1, 0], cols = [C.roseLo, C.rose, C.roseHi], glow = false, metal = false, leaves = 0 } = {}) {
  const [nx, ny, nz] = to;
  const M = metal ? met : (c) => c;
  // Two directions in the rose's face.
  const a = Math.abs(nz) > 0.5 ? [1, 0, 0] : [0, 0, 1];
  const b = [ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]];
  const at = (u, v, n) => [x + a[0] * u + b[0] * v + nx * n, y + a[1] * u + b[1] * v + ny * n, z + a[2] * u + b[2] * v + nz * n];
  const petal = (ang, d, w, n, k) => {
    const c = at(Math.cos(ang) * d, Math.sin(ang) * d, n);
    const flat = [0, 1, 2].map((i) => Math.max(0.35, Math.abs(a[i]) + Math.abs(b[i]) + Math.abs(to[i]) * 0.42) * w);
    f.orb(...c, flat[0], flat[1], flat[2], (dx, dy, dz, px, py, pz) => {
      const u = (px - x) * a[0] + (py - y) * a[1] + (pz - z) * a[2];
      const v = (px - x) * b[0] + (py - y) * b[1] + (pz - z) * b[2];
      const e = Math.hypot(u - Math.cos(ang) * d, v - Math.sin(ang) * d) / w;
      const o = (u * Math.cos(ang) + v * Math.sin(ang) - d) / w;
      return M(tone(e > 0.72 && o > -0.2 ? cols[2] : e > 0.52 ? blend(cols[1], cols[2], 0.25) : blend(cols[0], cols[1], 0.35 + e), k));
    });
  };
  for (let i = 0; i < leaves; i++) {
    const w = (i / leaves) * TAU + 0.5;
    f.tube([at(Math.cos(w) * r * 0.7, Math.sin(w) * r * 0.7, -r * 0.1), at(Math.cos(w) * r * 1.2, Math.sin(w) * r * 1.2, 0), at(Math.cos(w) * r * 1.62, Math.sin(w) * r * 1.62, -r * 0.1)], (t) => r * 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)), (t, q) => M(metal ? cols[1] : q < 0.3 ? C.thornHi : C.thorn), { flat: 1 });
  }
  for (let i = 0; i < 6; i++) petal((i / 6) * TAU + 0.2, r * 0.56, r * 0.5, 0, 0.94 + (i & 1) * 0.08);
  for (let i = 0; i < 5; i++) petal((i / 5) * TAU + 0.7, r * 0.3, r * 0.4, r * 0.24, 1.02 + (i & 1) * 0.06);
  const h = at(0, 0, r * 0.42);
  f.orb(...h, r * 0.3, r * 0.3, r * 0.3, (dx, dy, dz) => {
    const u = dx * a[0] + dy * a[1] + dz * a[2];
    const v = dx * b[0] + dy * b[1] + dz * b[2];
    const k = wrapT(Math.hypot(u, v) * 1.7 - Math.atan2(v, u) / TAU, 1);
    return glow && k > 0.3 && k < 0.7 ? wet(0.7) : M(k < 0.3 ? cols[0] : k > 0.8 ? cols[2] : cols[1]);
  });
}

/** A run of blood down a line of points: it narrows as it goes and ends in a drop. */
export function weep(f, pts, r = 0.7, drop = 1.1) {
  f.tube(pts, (t) => r * (1 - t * 0.35), (t, q) => wet(1 - q * 0.6));
  const e = pts[pts.length - 1];
  if (drop) f.orb(e[0], e[1], e[2], drop, drop, drop * 1.5, (dx, dy, dz) => wet(dz > 0.4 ? 0.3 : 0.6 - dx * 0.3));
}

/** A bat with its wings spread `s` to each side, flat in x and z at depth `y`, facing out of -y (or both ways). */
export function bat(f, x, y, z, s, { hi = C.silverHi, mid = C.silver, lo = C.silverLo, thick = 0.9, droop = 0, both = false, eyes = true } = {}) {
  const wing = (px, pz) => {
    const u = Math.abs(px - x) / s;
    const v = (pz - z) / s;
    if (u > 1) return null;
    const top = 0.34 * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.62) - Math.max(0, u - 0.62) * 0.5 - droop * u;
    const w = wrapT(u * 3.2, 1);
    const bot = -0.2 - 0.12 * Math.sin(w * Math.PI) * -1 - 0.1 * (1 - u) + u * 0.24 - droop * u - (w < 0.14 || w > 0.9 ? 0.09 : 0);
    if (v > top || v < bot) return null;
    return { bone: v > top - 0.075 || w < 0.09 || w > 0.95, u };
  };
  const put = (cy) => f.fill(x - s, cy - thick, z - s * 0.8, x + s, cy + thick, z + s * 0.7, (px, py, pz) => {
    const w = wing(px, pz);
    if (!w) return null;
    if (Math.abs(py - cy) > thick * (w.bone ? 1 : 0.55)) return null;
    return met(w.bone ? hi : w.u % 0.3 < 0.05 ? lo : mid);
  });
  put(y);
  if (both) put(-y);
  for (const cy of both ? [y, -y] : [y]) {
    f.orb(x, cy, z - s * 0.02, s * 0.11, thick + s * 0.07, s * 0.22, (dx, dy, dz) => met(dz > 0.3 ? hi : mid));
    f.orb(x, cy, z + s * 0.24, s * 0.1, thick + s * 0.07, s * 0.1, met(hi));
    for (const k of [-1, 1]) f.tube([[x + k * s * 0.05, cy, z + s * 0.28], [x + k * s * 0.09, cy, z + s * 0.44]], [s * 0.045, 0.2], met(hi), { curve: false });
    if (eyes) for (const k of [-1, 1]) f.orb(x + k * s * 0.045, cy - Math.sign(cy || -1) * -1 * (thick + s * 0.05), z + s * 0.25, 0.55, 0.6, 0.55, wet(0.9));
  }
}

/** Prayer beads or a cord along a curve: a bead every `every` units. */
export function beads(f, pts, r, col, { every = 2.6, cord = C.clothLo, nth = 0, big = null } = {}) {
  f.tube(pts, r * 0.36, cord);
  const P = smooth(pts, 10);
  let acc = every, n = 0;
  for (let i = 1; i < P.length; i++) {
    acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
    if (acc < every) continue;
    acc = 0;
    n++;
    const own = nth && n % nth === 0;
    const s = own ? r * 1.35 : r;
    f.orb(...P[i], s, s, s, (dx, dy, dz) => (own && big ? big(dx, dy, dz) : tone(col, dz > 0.2 ? 1.12 : 0.92)));
  }
}

/**
 * A cloak, hung from the shoulders: the top centre is the origin, x across, y down, the cloth behind the body (z below
 * 0). `len(x, u)` is how far down it reaches at x; paint(p) reads p.u (-1 to 1 across), p.t (0 at the collar to 1 at the
 * full length), p.x, p.d down, p.fold, p.edge (units in from its side or hem) and p.inner for the side toward the back.
 */
export function drape(f, { top = 13, bot = 19, length = 58, len = () => length, folds = 0.62, deep = 1.5, thick = 1.1, curve = 3.4, flow = 0, paint }) {
  const half = (t) => top + (bot - top) * t ** 0.8;
  f.fill(-bot - 1, -length, -curve - deep * 2 - flow - 4, bot + 1, 0.5, 4, (x, y, z) => {
    const d = -y;
    const t = Math.max(0, d / length);
    const w = half(t);
    const u = x / w;
    if (Math.abs(u) > 1) return null;
    const foot = len(x, u);
    if (d > foot) return null;
    const fold = Math.sin(x * folds + Math.sin(t * 3 + 0.6) * 0.7);
    const at = -2.6 - (1 - u * u) * curve - fold * deep * (0.24 + t * 0.9) - flow * t * t;
    const o = z - at;
    if (Math.abs(o) > thick) return null;
    return paint({ x, u, t, d, fold, z: o, inner: o > thick * 0.2, edge: Math.min(w - Math.abs(x), foot - d), foot });
  });
}
export { wrapT, horn };
